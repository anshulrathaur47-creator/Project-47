// Full-frame overlay elements drawn with Canvas2D: lightleak, grain, vignette, letterbox.
// They are the "overlay layer" twins of the GPU effects of the same names: use the element when the
// look should sit on its own track above everything (and be trimmed/faded like a clip), the effect
// when it should be applied to one clip's pixels.
import { valueNoise1D } from '@s47/core';
import { bool, css, num, oneOf, sBool, sColor, sEnum, sNum } from '../util/params.ts';
import { defineElement } from './define.ts';
import { clamp01, outro, rgba, rng, type Ctx } from './kit.ts';
import type { DrawCtx } from '@s47/core';

/** Fade-in multiplier over `fadeIn` seconds × outro fade, for full-frame elements. */
function frameAlpha(t: number, p: Record<string, unknown>): number {
  const fi = num(p.fadeIn, 0.3, 0, 10);
  return (fi > 0 ? clamp01(t / fi) : 1) * outro(t, p);
}
const frameProps = {
  duration: sNum('Clip length (s)', 0, 0, 600, 0.1, 'Set to fade out at the end; 0 = stay'),
  outro: sNum('Fade-out (s)', 0.35, 0, 3, 0.05),
  fadeIn: sNum('Fade-in (s)', 0.3, 0, 3, 0.05),
};
function full(c: DrawCtx, t: number, p: Record<string, unknown>, fn: (ctx: Ctx, W: number, H: number, k: number) => void): void {
  const a = frameAlpha(t, p);
  if (a <= 0) return;
  const ctx = c.ctx2d as Ctx;
  const W = c.width || 1080, H = c.height || 1920;
  ctx.save();
  ctx.globalAlpha *= a;
  try { fn(ctx, W, H, W / 1080); } finally { ctx.restore(); }
}

// ------------------------------------------------------------------ lightleak
const LEAK_PALETTES: Record<string, string[]> = {
  warm: ['#ff7a18', '#ffb347', '#ff3d6e'],
  golden: ['#ffcf5c', '#ff9f1c', '#fff1b8'],
  pink: ['#ff5fa2', '#ff9ad5', '#b45cff'],
  cool: ['#5ad1ff', '#7a5cff', '#c4f1ff'],
  rainbow: ['#ff3d6e', '#ffcf5c', '#5ad1ff', '#b45cff'],
};
const LEAK_KEYS = Object.keys(LEAK_PALETTES) as ['warm', 'golden', 'pink', 'cool', 'rainbow'];

export const lightleakElement = defineElement({
  id: 'lightleak', name: 'Light leak', hi: 'Film light leak', fonts: [],
  description: 'Drifting film light leaks: soft coloured blobs blended with screen, slowly breathing across the frame.',
  tags: ['light leak', 'film', 'dreamy', 'transition', 'glow', 'wedding'],
  props: {
    ...frameProps,
    palette: sEnum('Colours', LEAK_KEYS, 'warm', undefined, ['Warm', 'Golden', 'Pink', 'Cool', 'Rainbow']),
    amount: sNum('Strength', 0.7, 0, 1),
    speed: sNum('Speed', 0.6, 0, 3),
    side: sEnum('Side', ['left', 'right', 'top', 'both'] as const, 'both'),
    blobs: sNum('Blobs', 4, 1, 8, 1),
    flash: sBool('Flash on enter', false, 'A bright burst at the start (as a transition)'),
    seed: sNum('Variation', 3, 0, 9999, 1),
  },
  draw(c, t, p) {
    full(c, t, p, (ctx, W, H) => {
      const pal = LEAK_PALETTES[oneOf(p.palette, LEAK_KEYS, 'warm')];
      const amt = num(p.amount, 0.7, 0, 1), sp = num(p.speed, 0.6, 0, 5);
      const side = oneOf(p.side, ['left', 'right', 'top', 'both'] as const, 'both');
      const seed = `leak:${num(p.seed, 3)}:${c.seed ?? 0}`;
      const r = rng(seed);
      const n = Math.round(num(p.blobs, 4, 1, 8));
      ctx.globalCompositeOperation = 'screen';
      for (let i = 0; i < n; i++) {
        const k = i * 31.7;
        const home = side === 'left' ? 0 : side === 'right' ? 1 : side === 'top' ? r() : (i % 2 ? 1 : 0);
        const bx = (side === 'top' ? home : home + (home < 0.5 ? 0.12 : -0.12) * r()) * W + valueNoise1D(t * sp * 0.35 + k, seed) * W * 0.22;
        const by = (side === 'top' ? 0.05 : 0.15 + 0.7 * r()) * H + valueNoise1D(t * sp * 0.3 + k + 100, seed) * H * 0.18;
        const rad = (0.35 + 0.3 * r()) * W * (1 + 0.2 * valueNoise1D(t * sp * 0.5 + k + 200, seed));
        const breathe = 0.55 + 0.45 * (0.5 + 0.5 * valueNoise1D(t * sp * 0.8 + k + 300, seed));
        const col = pal[i % pal.length];
        const g = ctx.createRadialGradient(bx, by, 0, bx, by, rad);
        g.addColorStop(0, rgba(col, 0.85 * amt * breathe));
        g.addColorStop(0.45, rgba(col, 0.35 * amt * breathe));
        g.addColorStop(1, rgba(col, 0));
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
      }
      if (bool(p.flash, false)) {
        const f = Math.exp(-t * 6) * clamp01(t / 0.05);
        if (f > 0.002) { ctx.fillStyle = rgba(pal[1] ?? '#fff', f * amt); ctx.fillRect(0, 0, W, H); }
      }
    });
  },
  cues: (p) => (bool(p.flash, false) ? [{ t: 0, sfxId: 'whoosh-soft', gain: 0.35 }] : []),
});

// ------------------------------------------------------------------ grain
/** Tile size of the cached noise pattern (px). */
export const GRAIN_TILE = 256;
const grainTiles = new Map<string, OffscreenCanvas>();
/** Deterministic noise tile for (frame, seed, size): cached, max 8 entries. */
function grainTile(frame: number, seed: string, mono: boolean): OffscreenCanvas | null {
  const key = `${seed}|${frame}|${mono ? 1 : 0}`;
  const hit = grainTiles.get(key);
  if (hit) return hit;
  if (typeof OffscreenCanvas === 'undefined') return null;
  const cv = new OffscreenCanvas(GRAIN_TILE, GRAIN_TILE);
  const g = cv.getContext('2d');
  if (!g) return null;
  const img = g.createImageData(GRAIN_TILE, GRAIN_TILE);
  const r = rng('grain', seed, frame);
  for (let i = 0; i < img.data.length; i += 4) {
    // Triangular noise centred on mid-grey: overlay blending makes 128 neutral.
    const v = (r() + r()) * 127.5;
    img.data[i] = v; img.data[i + 1] = mono ? v : (r() + r()) * 127.5; img.data[i + 2] = mono ? v : (r() + r()) * 127.5; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  grainTiles.set(key, cv);
  if (grainTiles.size > 8) grainTiles.delete(grainTiles.keys().next().value as string);
  return cv;
}

export const grainElement = defineElement({
  id: 'grain', name: 'Grain overlay', hi: 'Grain / noise', fonts: [],
  description: 'Animated film grain overlay (overlay blend), deterministic per frame so preview and export match.',
  tags: ['grain', 'film', 'texture', 'noise', 'vintage'],
  props: {
    ...frameProps,
    amount: sNum('Strength', 0.18, 0, 1),
    size: sNum('Grain size', 1.5, 1, 6, 0.1),
    fps: sNum('Grain speed (fps)', 24, 0, 60, 1, '0 = frozen'),
    color: sBool('Colour grain', false),
    seed: sNum('Variation', 7, 0, 9999, 1),
  },
  draw(c, t, p) {
    full(c, t, p, (ctx, W, H, k) => {
      const fps = num(p.fps, 24, 0, 120);
      const frame = fps > 0 ? Math.floor(t * fps + 1e-4) % 64 : 0; // 64 distinct frames loop invisibly
      const tile = grainTile(frame, `${num(p.seed, 7)}:${c.seed ?? 0}`, !bool(p.color, false));
      if (!tile) return;
      ctx.globalCompositeOperation = 'overlay';
      ctx.globalAlpha *= num(p.amount, 0.18, 0, 1);
      // Never draw grain cells smaller than one output pixel (aliasing turns them into harsh noise).
      ctx.imageSmoothingEnabled = false;
      const s = Math.max(1, num(p.size, 1.5, 1, 16) * k);
      // Offset the tile per frame so the tiling grid never sits still.
      const r = rng('grain-off', frame);
      ctx.translate(-r() * GRAIN_TILE * s, -r() * GRAIN_TILE * s);
      ctx.scale(s, s);
      const pat = ctx.createPattern(tile as unknown as CanvasImageSource, 'repeat');
      if (!pat) return;
      ctx.fillStyle = pat;
      ctx.fillRect(0, 0, W / s + GRAIN_TILE * 2, H / s + GRAIN_TILE * 2);
    });
  },
});

// ------------------------------------------------------------------ vignette
export const vignetteElement = defineElement({
  id: 'vignette', name: 'Vignette overlay', hi: 'Kinare dark', fonts: [],
  description: 'Soft dark (or coloured) edges on its own layer; optional slow breathing.',
  tags: ['vignette', 'cinematic', 'focus', 'mood'],
  props: {
    ...frameProps,
    amount: sNum('Strength', 0.55, 0, 1),
    size: sNum('Clear centre', 0.45, 0, 1, 0.01),
    softness: sNum('Softness', 0.55, 0.05, 1),
    color: sColor('Colour', '#000000'),
    breathe: sNum('Breathing', 0, 0, 1, 0.01, 'Slow pulse for tense moments'),
  },
  draw(c, t, p) {
    full(c, t, p, (ctx, W, H) => {
      const pulse = 1 - num(p.breathe, 0, 0, 1) * 0.12 * (0.5 + 0.5 * Math.sin(t * Math.PI * 2 * 0.5));
      // Elliptical falloff that follows the tall frame: draw a circle in a y-stretched space.
      const sy = (H / W) * 0.75 + 0.25;
      ctx.translate(W / 2, H / 2);
      ctx.scale(1, sy);
      const R = Math.hypot(W / 2, H / 2 / sy);
      const inner = R * num(p.size, 0.45, 0, 1) * pulse;
      const outer = Math.max(inner + 1, inner + R * num(p.softness, 0.55, 0.05, 2));
      const col = css(p.color, '#000000');
      const g = ctx.createRadialGradient(0, 0, inner, 0, 0, outer);
      const a = num(p.amount, 0.55, 0, 1);
      // Eased stops (smoothstep-like) avoid the visible ring of a 2-stop linear gradient.
      for (let i = 0; i <= 8; i++) { const u = i / 8; g.addColorStop(u, rgba(col.startsWith('#') ? col : '#000000', a * u * u * (3 - 2 * u))); }
      ctx.fillStyle = g;
      ctx.fillRect(-W / 2 - 2, -H / 2 / sy - 2, W + 4, H / sy + 4);
    });
  },
});

// ------------------------------------------------------------------ letterbox
export const LETTERBOX_RATIOS = { '2.39': 2.39, '2.0': 2.0, '1.85': 1.85, '1:1': 1, '4:5': 0.8, '10%': -0.1 } as const;
type Lb = keyof typeof LETTERBOX_RATIOS;
const LB_KEYS = Object.keys(LETTERBOX_RATIOS) as Lb[];
/** Height (px) of each bar for a frame W×H and ratio key ('10%' = 10% of H per bar). */
export function letterboxBarPx(W: number, H: number, ratio: string): number {
  const r = LETTERBOX_RATIOS[(LB_KEYS as string[]).includes(ratio) ? (ratio as Lb) : '2.39'];
  if (r < 0) return H * -r;
  return Math.max(0, (H - W / r) / 2);
}

export const letterboxElement = defineElement({
  id: 'letterbox', name: 'Letterbox bars', hi: 'Cinema patti', fonts: [],
  description: 'Black cinema bars that slide in (2.39:1, 1.85:1, square, or 10% bars).',
  tags: ['letterbox', 'cinematic', 'bars', 'film'],
  props: {
    duration: frameProps.duration, outro: frameProps.outro,
    ratio: sEnum('Ratio', LB_KEYS, '10%', undefined, ['2.39:1 scope', '2:1', '1.85:1', 'Square', '4:5', '10% bars']),
    slideTime: sNum('Slide-in (s)', 0.6, 0, 3, 0.05),
    color: sColor('Colour', '#000000'),
    line: sBool('Thin accent line', false),
    lineColor: sColor('Line colour', '#ffd43d'),
  },
  draw(c, t, p) {
    const ctx = c.ctx2d as Ctx;
    const W = c.width || 1080, H = c.height || 1920;
    const bar = letterboxBarPx(W, H, String(p.ratio));
    const st = num(p.slideTime, 0.6, 0, 10);
    const inP = st > 0 ? 1 - Math.pow(1 - clamp01(t / st), 3) : 1;
    // Bars slide back out at the end instead of fading.
    const d = num(p.duration, 0, 0), o = num(p.outro, 0.35, 0, 10);
    const outP = d > 0 && o > 0 ? 1 - Math.pow(clamp01((t - (d - o)) / o), 3) : 1;
    const h = bar * inP * outP;
    if (h <= 0) return;
    ctx.save();
    ctx.fillStyle = css(p.color, '#000');
    ctx.fillRect(0, 0, W, h); ctx.fillRect(0, H - h, W, h);
    if (bool(p.line, false)) {
      ctx.fillStyle = css(p.lineColor, '#ffd43d');
      const lw = Math.max(1, 3 * W / 1080);
      ctx.fillRect(0, h - lw, W * inP, lw); ctx.fillRect(W * (1 - inP), H - h, W * inP, lw);
    }
    ctx.restore();
  },
});
