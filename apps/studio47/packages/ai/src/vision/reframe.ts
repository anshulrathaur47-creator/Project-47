// Auto-reframe planner: face samples → smooth crop keyframes (normalised source Rects) for
// MediaClip.crop. Pure maths, no MediaPipe: runs anywhere and is unit tested with synthetic tracks.
//
// Camera model (per axis):
//  - subject = weighted centre of the faces (weight = area × score); when faces are spread wider
//    than the crop, only the dominant face is followed;
//  - dead zone: while the subject stays within ±deadZone (5% of the source) of the camera, the
//    camera holds still; leaving it switches to "follow" until the camera has caught up again;
//  - the followed target is smoothed with a One-Euro filter and clamped so the crop stays inside;
//  - at scene cuts the filter and state reset, and the crop jumps (hold keyframe) instead of panning;
//  - samples without a face keep the last position (after `lostHold` s the camera eases to the
//    centre of the frame).
import type { Command, Easing, MediaClip, Project, Rect, Sec } from '@s47/core';
import { cmd } from '@s47/core';
import { OneEuroFilter, REFRAME_EURO, type OneEuroParams } from './oneEuro.ts';
import type { FaceBox, FaceSample } from './faceTrack.ts';

export type TargetAspect = '9:16' | '1:1' | '4:5' | '16:9' | number;

/** width / height of an aspect id. */
export function aspectRatio(a: TargetAspect): number {
  if (typeof a === 'number') return a;
  const [w, h] = a.split(':').map(Number);
  return w / h;
}

/** Normalised crop size of `target` inside a source of aspect `srcAspect` (W/H), scaled by `zoom` ≤ 1. */
export function cropSize(srcAspect: number, target: TargetAspect, zoom = 1): { w: number; h: number } {
  const t = aspectRatio(target);
  let w = 1, h = 1;
  if (t < srcAspect) w = t / srcAspect; else h = srcAspect / t;
  const z = Math.min(1, Math.max(0.1, zoom));
  return { w: w * z, h: h * z };
}

/** Weighted subject centre. Returns null without faces. */
export function subjectCentre(faces: readonly FaceBox[], cropW = 1): { x: number; y: number; h: number } | null {
  if (!faces.length) return null;
  const ws = faces.map((f) => Math.max(1e-6, f.box.w * f.box.h * Math.max(0.05, f.score)));
  const maxW = Math.max(...ws);
  // Only faces carrying at least 25% of the dominant weight count; if they don't fit in the crop,
  // follow the dominant face alone.
  let pick = faces.map((f, i) => ({ f, w: ws[i] })).filter((p) => p.w >= 0.25 * maxW);
  const xs = pick.flatMap((p) => [p.f.box.x, p.f.box.x + p.f.box.w]);
  if (Math.max(...xs) - Math.min(...xs) > cropW * 0.9) pick = [pick.reduce((a, b) => (b.w > a.w ? b : a))];
  let sx = 0, sy = 0, sh = 0, sw = 0;
  for (const p of pick) {
    sx += p.w * (p.f.box.x + p.f.box.w / 2); sy += p.w * (p.f.box.y + p.f.box.h / 2); sh += p.w * p.f.box.h; sw += p.w;
  }
  return { x: sx / sw, y: sy / sw, h: sh / sw };
}

export interface ReframeOptions {
  /** Source width / height. */
  srcAspect: number;
  target: TargetAspect;
  /** Dead zone as a fraction of the source size (default 0.05). */
  deadZone?: number;
  /** Scene cuts (source seconds): the camera resets and jumps there. */
  cuts?: readonly Sec[];
  euro?: OneEuroParams;
  /** Crop zoom ≤ 1 (1 = largest crop of the target aspect). */
  zoom?: number;
  /** Where the face centre sits vertically inside the crop when the crop is shorter than the source (0..1, default 0.4). */
  faceY?: number;
  /** Seconds without a face before the camera drifts back to centre (default 1.5). */
  lostHold?: Sec;
}

/** One planned crop at a source time. `cut` marks the first key after a scene cut. */
export interface CropKey { t: Sec; rect: Rect; cut?: boolean }

const clamp = (x: number, lo: number, hi: number) => (x < lo ? lo : x > hi ? hi : x);

/** Plan one crop per face sample. Samples must be in time order. */
export function planReframe(samples: readonly FaceSample[], o: ReframeOptions): CropKey[] {
  const { w, h } = cropSize(o.srcAspect, o.target, o.zoom);
  const dz = o.deadZone ?? 0.05;
  const faceY = o.faceY ?? 0.4;
  const lostHold = o.lostHold ?? 1.5;
  const cuts = [...(o.cuts ?? [])].sort((a, b) => a - b);
  const fx = new OneEuroFilter(o.euro ?? REFRAME_EURO), fy = new OneEuroFilter(o.euro ?? REFRAME_EURO);
  const axes = [
    { f: fx, size: w, cam: 0.5, mode: 'hold' as 'hold' | 'follow' },
    { f: fy, size: h, cam: 0.5, mode: 'hold' as 'hold' | 'follow' },
  ];
  const out: CropKey[] = [];
  let prevT = -Infinity, lastSeen = -Infinity, ci = 0, started = false;
  for (const s of samples) {
    let isCut = false;
    while (ci < cuts.length && cuts[ci] <= s.t + 1e-6) { if (cuts[ci] > prevT + 1e-6) isCut = true; ci++; }
    const subj = subjectCentre(s.faces, w);
    if (subj) lastSeen = s.t;
    const targetX = subj ? subj.x : null;
    const targetY = subj ? subj.y + (0.5 - faceY) * h : null;
    const lost = !subj && s.t - lastSeen > lostHold;
    const targets = [targetX, targetY];
    axes.forEach((a, k) => {
      const lo = a.size / 2, hi = 1 - a.size / 2;
      if (a.size >= 1 - 1e-9) { a.cam = 0.5; return; }
      const tgt = targets[k];
      if (!started || isCut) {
        const p = clamp(tgt ?? 0.5, lo, hi);
        a.f.reset(s.t, p); a.cam = p; a.mode = 'hold';
        return;
      }
      let desired = a.cam;
      if (tgt !== null) {
        const off = tgt - a.cam;
        if (a.mode === 'hold' && Math.abs(off) > dz) a.mode = 'follow';
        if (a.mode === 'follow') {
          desired = tgt;
          if (Math.abs(off) < dz * 0.2) a.mode = 'hold';
        }
      } else if (lost) desired = 0.5;
      a.cam = clamp(a.f.filter(s.t, clamp(desired, lo, hi)), lo, hi);
    });
    started = true;
    const r3 = (x: number) => Math.round(x * 1e5) / 1e5;
    out.push({ t: s.t, rect: { x: r3(axes[0].cam - w / 2), y: r3(axes[1].cam - h / 2), w: r3(w), h: r3(h) }, ...(isCut ? { cut: true } : {}) });
    prevT = s.t;
  }
  return out;
}

/** Ramer–Douglas–Peucker on crop centres (x and y): drop keys that linear interpolation reproduces within `tol`. Cut keys are always kept. */
export function simplifyKeys(keys: readonly CropKey[], tol = 0.0015): CropKey[] {
  if (keys.length <= 2) return keys.slice();
  // split into runs between cuts, simplify each run
  const runs: CropKey[][] = [];
  for (const k of keys) { if (k.cut || !runs.length) runs.push([k]); else runs[runs.length - 1].push(k); }
  const rdp = (pts: CropKey[]): CropKey[] => {
    if (pts.length <= 2) return pts;
    const a = pts[0], b = pts[pts.length - 1];
    let worst = -1, wi = -1;
    for (let i = 1; i < pts.length - 1; i++) {
      const u = (pts[i].t - a.t) / (b.t - a.t || 1);
      const ex = Math.abs(pts[i].rect.x - (a.rect.x + u * (b.rect.x - a.rect.x)));
      const ey = Math.abs(pts[i].rect.y - (a.rect.y + u * (b.rect.y - a.rect.y)));
      const e = Math.max(ex, ey);
      if (e > worst) { worst = e; wi = i; }
    }
    if (worst <= tol) return [a, b];
    return [...rdp(pts.slice(0, wi + 1)).slice(0, -1), ...rdp(pts.slice(wi))];
  };
  return runs.flatMap(rdp);
}

/** Linear crop at source time `t` from planned keys (holds across cuts). */
export function cropAt(keys: readonly CropKey[], t: Sec): Rect {
  if (!keys.length) return { x: 0, y: 0, w: 1, h: 1 };
  if (t <= keys[0].t) return keys[0].rect;
  for (let i = 1; i < keys.length; i++) {
    const b = keys[i];
    if (t < b.t) {
      const a = keys[i - 1];
      if (b.cut) return a.rect;
      const u = (t - a.t) / (b.t - a.t);
      return { x: a.rect.x + u * (b.rect.x - a.rect.x), y: a.rect.y + u * (b.rect.y - a.rect.y), w: a.rect.w, h: a.rect.h };
    }
  }
  return keys[keys.length - 1].rect;
}

/**
 * Turn planned keys (source time) into core commands on a media clip's `crop` param:
 * `param.set` (drops old keys) + `keyframe.add` per key at clip-local time. A key just before each
 * cut gets ease 'hold' so the crop jumps on the cut.
 */
export function reframeCommands(clip: Pick<MediaClip, 'id' | 'in' | 'speed' | 'duration' | 'reverse'>, keys: readonly CropKey[]): Command[] {
  const sp = clip.speed || 1;
  const srcEnd = clip.in + clip.duration * sp;
  const local = (t: Sec) => (clip.reverse ? (srcEnd - t) / sp : (t - clip.in) / sp);
  const inClip = keys.filter((k) => k.t >= clip.in - 1e-6 && k.t <= srcEnd + 1e-6);
  if (!inClip.length) {
    const r = cropAt(keys, clip.reverse ? srcEnd : clip.in);
    return [cmd('param.set', { clipId: clip.id, path: 'crop', value: r }, 'Auto reframe')];
  }
  type K = { t: number; v: Rect; ease: Easing; cut?: boolean };
  let ks: K[] = inClip.map((k) => ({ t: Math.round(local(k.t) * 1e6) / 1e6, v: k.rect, ease: 'linear', cut: k.cut }));
  if (clip.reverse) {
    // reversed playback: a cut key starts a segment in source order, i.e. ends one in clip order
    ks.reverse();
    for (let i = 0; i < ks.length - 1; i++) if (ks[i].cut) { ks[i].cut = false; ks[i + 1].cut = true; }
  }
  // the clip start and end get exact keys so the crop is defined over the whole clip
  if (ks[0].t > 1e-6) ks.unshift({ t: 0, v: cropAt(keys, clip.reverse ? srcEnd : clip.in), ease: 'linear' });
  for (let i = 1; i < ks.length; i++) if (ks[i].cut) ks[i - 1].ease = 'hold';
  ks = ks.filter((k, i) => i === 0 || k.t > ks[i - 1].t + 1e-6);
  const cmds: Command[] = [cmd('param.set', { clipId: clip.id, path: 'crop', value: ks[0].v }, 'Auto reframe')];
  for (const k of ks) cmds.push(cmd('keyframe.add', { clipId: clip.id, path: 'crop', t: k.t, v: k.v, ease: k.ease }, 'Auto reframe'));
  return cmds;
}

/** Media clips that use `assetId`, for applying a reframe to every placement of an asset. */
export function clipsOfAsset(p: Project, assetId: string): MediaClip[] {
  const out: MediaClip[] = [];
  for (const t of p.tracks) for (const c of t.clips) if (c.type === 'media' && c.assetId === assetId) out.push(c);
  return out;
}
