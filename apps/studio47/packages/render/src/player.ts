// Preview player: transport (play/pause/seek/loop/rate/step), audio-clock-mastered timing,
// requestAnimationFrame pacing with frame dropping, adaptive resolution and the safe-zone overlay.
import { evaluate as coreEvaluate, projectDuration, toFrame } from '@s47/core';
import type { Project, RenderGraph, Sec } from '@s47/core';

/** What the player drives: a Compositor (main thread or worker client) or anything shaped like one. */
export interface PlayerRenderer {
  readonly width: number; readonly height: number;
  render(graph: RenderGraph): Promise<void>;
  resize(width: number, height: number): void;
}

/**
 * Master clock in seconds. Pass the app's AudioContext so video follows audio:
 * `{ now: () => audioCtx.currentTime }`. Without one, performance.now() is used.
 */
export interface ClockSource { now(): number }

export interface TransportEvent { playing: boolean; t: Sec; rate: number; reason: 'play' | 'pause' | 'seek' | 'rate' | 'loop' | 'end' }

export interface PlayerStats {
  /** Last render duration (ms) and its moving average. */
  frameMs: number; avgMs: number; budgetMs: number;
  /** Frames skipped because the previous render was still running. */
  dropped: number; rendered: number;
  /** Index into `scales` and the scale in use (render px / project px). */
  level: number; scale: number;
}

export interface PlayerOptions {
  renderer: PlayerRenderer;
  /** Current project (e.g. `() => store.get()`). Read every frame, so edits show immediately. */
  project: () => Project;
  /** Graph builder. Default: core `evaluate`. */
  evaluate?: (p: Project, t: Sec) => RenderGraph;
  clock?: ClockSource;
  /** Seconds of audio output latency to compensate (e.g. `() => ctx.outputLatency`). */
  latency?: () => number;
  /** Resolution ladder as fractions of the project size. Default [0.5, 0.25] (540×960 → 270×480). */
  scales?: number[];
  /** Frame-time budget in ms. Default 1000 / fps. */
  budgetMs?: number;
  /** Consecutive over-budget frames before dropping a level. Default 6. */
  dropAfter?: number;
  /** Consecutive frames under half the budget before climbing back a level. Default 120. */
  recoverAfter?: number;
  /** 2D canvas the safe-zone overlay is drawn on (sized by the app to the displayed player). */
  overlay?: HTMLCanvasElement | OffscreenCanvas;
  /** Injected for tests / workers. Default: global requestAnimationFrame. */
  raf?: (cb: (ts: number) => void) => number;
  cancelRaf?: (id: number) => void;
  onTime?: (t: Sec) => void;
  onTransport?: (e: TransportEvent) => void;
  onStats?: (s: PlayerStats) => void;
  onError?: (e: unknown) => void;
}

const defaultClock: ClockSource = { now: () => (typeof performance !== 'undefined' ? performance.now() : 0) / 1000 };

/**
 * Preview player. While playing, time = anchorTime + (clock.now() − anchorClock − latency) · rate,
 * so the picture follows the audio clock exactly; renders run on requestAnimationFrame, at most
 * one in flight (late frames are dropped, never queued). When frame time exceeds the budget the
 * render resolution steps down the `scales` ladder and climbs back once there is headroom; when
 * paused, frames are always rendered at the top level.
 */
export class Player {
  private o: PlayerOptions;
  private clock: ClockSource;
  private evalFn: (p: Project, t: Sec) => RenderGraph;
  private scales: number[];
  private _t = 0;
  private _playing = false;
  private _rate = 1;
  private anchorT = 0;
  private anchorClock = 0;
  private loop: [Sec, Sec] | null = null;
  private loopAll = false;
  private rafId: number | null = null;
  private inFlight = false;
  private lastKey = '';
  private lastProject: Project | null = null;
  private dirty = true;
  private _level = 0;
  private playLevel = 0;
  private over = 0; private under = 0;
  private stats: PlayerStats;
  private _safe = false;
  private disposed = false;

  constructor(opts: PlayerOptions) {
    this.o = opts;
    this.clock = opts.clock ?? defaultClock;
    this.evalFn = opts.evaluate ?? coreEvaluate;
    this.scales = (opts.scales?.length ? opts.scales : [0.5, 0.25]).slice();
    this.stats = { frameMs: 0, avgMs: 0, budgetMs: this.budget, dropped: 0, rendered: 0, level: 0, scale: this.scales[0] };
    this.applyLevel(0);
    this.request();
  }

  // ---------------------------------------------------------------- state
  get time(): Sec { return this._t; }
  get playing() { return this._playing; }
  get rate() { return this._rate; }
  get level() { return this._level; }
  get scale() { return this.scales[this._level]; }
  get safeZones() { return this._safe; }
  get loopRange(): [Sec, Sec] | null { return this.loop; }
  get fps() { return this.o.project().format.fps || 30; }
  get duration(): Sec { return projectDuration(this.o.project()); }
  get budget() { return this.o.budgetMs ?? 1000 / (this.safeFps()); }
  getStats(): PlayerStats { return { ...this.stats }; }

  private safeFps() { try { return this.o.project().format.fps || 30; } catch { return 30; } }

  // ---------------------------------------------------------------- transport
  play() {
    if (this._playing || this.disposed) return;
    const [a, b] = this.range();
    if (this._rate > 0 && this._t >= b - 1e-6) this._t = a;
    if (this._rate < 0 && this._t <= a + 1e-6) this._t = b - 1 / this.fps;
    this._playing = true;
    this.reanchor();
    this.setLevel(this.playLevel);
    this.emit('play');
    this.request();
  }
  pause() {
    if (!this._playing) return;
    this._t = this.clockTime();
    this._playing = false;
    this.playLevel = this._level;
    this.setLevel(0);
    this.dirty = true;
    this.emit('pause');
    this.request();
  }
  toggle() { if (this._playing) this.pause(); else this.play(); }
  /** Jump to time t (clamped to the project). */
  seek(t: Sec) {
    const d = this.duration;
    this._t = Math.min(Math.max(0, Number.isFinite(t) ? t : 0), Math.max(0, d));
    this.reanchor();
    this.dirty = true;
    this.emit('seek');
    this.o.onTime?.(this._t);
    this.request();
  }
  /** Step n frames (pauses first). */
  step(n = 1) {
    if (this._playing) this.pause();
    const f = this.fps;
    this.seek((toFrame(this._t, f) + n) / f);
  }
  /** Playback rate; negative plays backwards (JKL shuttle). 0 is treated as pause. */
  setRate(rate: number) {
    if (!Number.isFinite(rate)) return;
    if (rate === 0) { this.pause(); return; }
    if (this._playing) this._t = this.clockTime();
    this._rate = Math.max(-16, Math.min(16, rate));
    this.reanchor();
    this.emit('rate');
  }
  /** JKL shuttle: 'j' backwards (doubling), 'k' pause, 'l' forwards (doubling). */
  shuttle(key: 'j' | 'k' | 'l') {
    if (key === 'k') { this.pause(); this.setRate(1); this.pause(); return; }
    const dir = key === 'l' ? 1 : -1;
    const cur = this._playing ? this._rate : 0;
    const next = Math.sign(cur) === dir ? Math.min(8, Math.abs(cur) * 2) * dir : dir;
    this.setRate(next);
    this.play();
  }
  /** Loop a region [a, b), or the whole project with `'all'`, or nothing with null. */
  setLoop(range: [Sec, Sec] | 'all' | null) {
    if (range === 'all') { this.loop = null; this.loopAll = true; return; }
    this.loopAll = false;
    if (!range || !(range[1] > range[0])) { this.loop = null; return; }
    this.loop = [Math.max(0, range[0]), range[1]];
  }
  /** Swap the master clock (e.g. once the AudioContext exists). Keeps the current time. */
  setClock(c: ClockSource) {
    if (this._playing) this._t = this.clockTime();
    this.clock = c;
    this.reanchor();
  }
  /** Re-render the current frame on the next tick (call after project edits while paused). */
  invalidate() { this.dirty = true; this.request(); }
  /** Toggle the safe-zone overlay (top 220 / bottom 420 / right 130 px at 1080×1920, scaled). */
  showSafeZones(on: boolean) { this._safe = on; this.drawOverlay(); }

  dispose() {
    this.disposed = true;
    this._playing = false;
    if (this.rafId !== null) (this.o.cancelRaf ?? globalThis.cancelAnimationFrame)?.(this.rafId);
    this.rafId = null;
  }

  // ---------------------------------------------------------------- internals
  private range(): [Sec, Sec] {
    const d = Math.max(0, this.duration);
    if (this.loop) return [Math.min(this.loop[0], d), Math.min(this.loop[1], d)];
    return [0, d];
  }
  private clockTime(): Sec {
    if (!this._playing) return this._t;
    const lat = this.o.latency?.() ?? 0;
    return this.anchorT + (this.clock.now() - this.anchorClock - lat) * this._rate;
  }
  private reanchor() {
    this.anchorT = this._t;
    this.anchorClock = this.clock.now() - (this._playing ? (this.o.latency?.() ?? 0) : 0);
  }
  private emit(reason: TransportEvent['reason']) {
    this.o.onTransport?.({ playing: this._playing, t: this._t, rate: this._rate, reason });
  }
  private request() {
    if (this.disposed || this.rafId !== null) return;
    const raf = this.o.raf ?? globalThis.requestAnimationFrame?.bind(globalThis);
    if (!raf) return;
    this.rafId = raf((ts) => { this.rafId = null; this.tick(ts); });
  }

  /** One animation frame. Public for tests that drive time manually. */
  tick(_ts?: number) {
    if (this.disposed) return;
    if (this._playing) {
      let t = this.clockTime();
      const [a, b] = this.range();
      const looping = !!this.loop || this.loopAll;
      if (this._rate > 0 && t >= b) {
        if (looping && b > a) { t = a + ((t - a) % (b - a)); this._t = t; this.reanchor(); this.emit('loop'); }
        else { this._t = b; this._playing = false; this.playLevel = this._level; this.setLevel(0); this.dirty = true; this.emit('end'); }
      } else if (this._rate < 0 && t <= a) {
        if (looping && b > a) { t = b - ((a - t) % (b - a)); this._t = t; this.reanchor(); this.emit('loop'); }
        else { this._t = a; this._playing = false; this.playLevel = this._level; this.setLevel(0); this.dirty = true; this.emit('end'); }
      } else this._t = t;
      this.o.onTime?.(this._t);
    }
    this.maybeRender();
    if (this._playing || this.dirty || this.inFlight) this.request();
  }

  private maybeRender() {
    const p = this.o.project();
    const fps = p.format.fps || 30;
    const frame = Math.max(0, Math.min(toFrame(this._t, fps), Math.max(0, Math.ceil(projectDuration(p) * fps) - 1)));
    const key = frame + '@' + this._level;
    if (!this.dirty && key === this.lastKey && p === this.lastProject) return;
    if (this.inFlight) { if (this._playing) this.stats.dropped++; return; }
    this.inFlight = true;
    this.dirty = false;
    this.lastKey = key; this.lastProject = p;
    const graph = this.evalFn(p, frame / fps);
    const start = perfNow();
    this.o.renderer.render(graph).then(() => {
      this.inFlight = false;
      this.measure(perfNow() - start);
    }, (e) => {
      this.inFlight = false;
      this.o.onError?.(e);
    });
  }

  /** Feed one render time into the adaptive-resolution controller. */
  measure(ms: number) {
    const s = this.stats;
    s.frameMs = ms; s.rendered++;
    s.avgMs = s.rendered === 1 ? ms : s.avgMs * 0.8 + ms * 0.2;
    s.budgetMs = this.budget;
    if (this._playing) {
      if (ms > s.budgetMs) { this.over++; this.under = 0; } else { this.over = 0; this.under = s.avgMs < s.budgetMs * 0.5 ? this.under + 1 : 0; }
      if (this.over >= (this.o.dropAfter ?? 6) && this._level < this.scales.length - 1) { this.setLevel(this._level + 1); this.over = 0; }
      else if (this.under >= (this.o.recoverAfter ?? 120) && this._level > 0) { this.setLevel(this._level - 1); this.under = 0; }
    }
    this.o.onStats?.({ ...s });
  }

  private setLevel(level: number) {
    level = Math.max(0, Math.min(this.scales.length - 1, level));
    if (level === this._level && this.stats.level === level) return;
    this.applyLevel(level);
    this.dirty = true;
  }
  private applyLevel(level: number) {
    this._level = level;
    const p = this.o.project();
    const s = this.scales[level];
    this.o.renderer.resize(Math.max(1, Math.round(p.format.width * s)), Math.max(1, Math.round(p.format.height * s)));
    this.stats.level = level; this.stats.scale = s;
  }

  /** Redraw the safe-zone overlay on `overlay` (clears it when hidden). */
  drawOverlay() {
    const c = this.o.overlay;
    if (!c) return;
    const ctx = c.getContext('2d') as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
    if (!ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
    if (!this._safe) return;
    const p = this.o.project();
    drawSafeZones(ctx, c.width, c.height, { projectW: p.format.width, projectH: p.format.height, zone: p.defaults?.safeZone });
  }
}

function perfNow() { return typeof performance !== 'undefined' ? performance.now() : 0; }

/** The default Instagram Reels UI zones in px at 1080×1920. */
export const REELS_SAFE_ZONE = { top: 220, bottom: 420, right: 130 } as const;

/** Safe-zone rectangles in overlay px for a w×h overlay (zone given in project px). */
export function safeZoneRects(w: number, h: number, opts: { projectW?: number; projectH?: number; zone?: { top: number; bottom: number; right: number } } = {}) {
  const pw = opts.projectW ?? 1080, ph = opts.projectH ?? 1920;
  const z = opts.zone ?? REELS_SAFE_ZONE;
  // Zones are defined at 1080×1920; scale them to the project, then to the overlay.
  const kx = (pw / 1080) * (w / pw), ky = (ph / 1920) * (h / ph);
  const top = z.top * ky, bottom = z.bottom * ky, right = z.right * kx;
  return {
    top: { x: 0, y: 0, w, h: top },
    bottom: { x: 0, y: h - bottom, w, h: bottom },
    right: { x: w - right, y: top, w: right, h: Math.max(0, h - top - bottom) },
  };
}

/** Draw the IG Reels safe zones: tinted bands with dashed inner edges and small labels. */
export function drawSafeZones(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, w: number, h: number,
  opts: { projectW?: number; projectH?: number; zone?: { top: number; bottom: number; right: number } } = {}) {
  const r = safeZoneRects(w, h, opts);
  ctx.save();
  ctx.fillStyle = 'rgba(255, 61, 127, 0.16)';
  for (const b of [r.top, r.bottom, r.right]) ctx.fillRect(b.x, b.y, b.w, b.h);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
  ctx.lineWidth = Math.max(1, w / 540);
  ctx.setLineDash([6 * ctx.lineWidth, 4 * ctx.lineWidth]);
  ctx.beginPath();
  ctx.moveTo(0, r.top.h); ctx.lineTo(r.right.x, r.top.h); ctx.lineTo(r.right.x, r.bottom.y); ctx.lineTo(0, r.bottom.y);
  ctx.stroke();
  ctx.setLineDash([]);
  const fs = Math.max(9, Math.round(w / 40));
  ctx.font = `600 ${fs}px system-ui, sans-serif`;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.textBaseline = 'middle';
  ctx.fillText('IG top UI', fs * 0.6, r.top.h / 2);
  ctx.fillText('Caption + buttons', fs * 0.6, r.bottom.y + r.bottom.h / 2);
  ctx.restore();
}
