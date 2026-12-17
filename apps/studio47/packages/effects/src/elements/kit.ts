// Drawing + animation kit shared by the overlay elements. Everything is deterministic: animation
// comes from core easing/spring of the clip-local time, randomness from core's seeded hash.
import { Easings, spring, createRandom, type SpringConfig, type DrawCtx } from '@s47/core';
import type { JSONSchema } from '@s47/core';
import { num, sNum } from '../util/params.ts';

export type Ctx = OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D;

/** Font stack with Devanagari fallback so Hindi words inside Hinglish text always render. */
export function fontStack(family: string): string {
  return `"${family.replace(/"/g, '')}", "Noto Sans Devanagari", "Mukta", "Inter", sans-serif`;
}
/** Set ctx.font. */
export function setFont(ctx: Ctx, weight: number | string, size: number, family = 'Poppins', italic = false): void {
  ctx.font = `${italic ? 'italic ' : ''}${weight} ${Math.max(1, size).toFixed(2)}px ${fontStack(family)}`;
}
export const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** 0..1 progress of an animation that starts at `delay` and lasts `dur`, through a named easing. */
export function prog(t: number, delay: number, dur: number, ease: keyof typeof Easings = 'easeOut'): number {
  if (dur <= 0) return t >= delay ? 1 : 0;
  return Easings[ease](clamp01((t - delay) / dur));
}
/** Remotion-style spring 0→1 starting at `delay` seconds. */
export function springAt(t: number, delay = 0, config: Partial<SpringConfig> = { damping: 14, stiffness: 160, mass: 1 }, fps = 60): number {
  if (t < delay) return 0;
  return spring({ frame: (t - delay) * fps, fps, config });
}
/** Fade-out multiplier for the last `outDur` seconds of an element with a known `duration` (0 = never). */
export function outro(t: number, props: Record<string, unknown>): number {
  const d = num(props.duration, 0, 0, 1e5), o = num(props.outro, 0.35, 0, 10);
  if (!(d > 0) || o <= 0) return 1;
  return 1 - Easings.easeIn(clamp01((t - (d - o)) / o));
}
/** Seeded random generator (same sequence for the same key). */
export function rng(...key: (string | number)[]): () => number { return createRandom(key.join('|')); }

/** CSS rgba() of a hex colour with alpha. */
export function rgba(hex: string, a: number): string {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(hex.trim());
  if (!m) return hex;
  let h = m[1];
  if (h.length === 3) h = h.split('').map((x) => x + x).join('');
  const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
  const a0 = h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1;
  return `rgba(${r},${g},${b},${+(a * a0).toFixed(4)})`;
}

/** Rounded-rectangle path (radius clamped). */
export function rrect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}
/** Soft drop shadow on (call with blur 0 to clear). */
export function shadow(ctx: Ctx, blur: number, color = 'rgba(0,0,0,0.35)', oy = 0): void {
  ctx.shadowBlur = blur; ctx.shadowColor = blur > 0 ? color : 'transparent'; ctx.shadowOffsetX = 0; ctx.shadowOffsetY = oy;
}
/** Largest font size ≤ size (≥ min) at which text fits maxW. Leaves ctx.font set. */
export function fitText(ctx: Ctx, text: string, maxW: number, size: number, weight: number | string, family: string, min = 12): number {
  let s = size;
  setFont(ctx, weight, s, family);
  const w = ctx.measureText(text).width;
  if (w > maxW && w > 0) { s = Math.max(min, Math.floor(size * maxW / w)); setFont(ctx, weight, s, family); }
  return s;
}
/** Greedy word wrap with ctx's current font. Explicit '\n' breaks are kept. */
export function wrap(ctx: Ctx, text: string, maxW: number, maxLines = 99): string[] {
  const out: string[] = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > maxW && line) { out.push(line); line = word; } else line = test;
    }
    out.push(line);
  }
  if (out.length > maxLines) { const cut = out.slice(0, maxLines); cut[maxLines - 1] = cut[maxLines - 1].replace(/\s*\S*$/, '') + '…'; return cut; }
  return out;
}

/** Common placement props: centre (x, y as 0..1 of the frame), scale, duration, outro. */
export function placementSchema(x = 0.5, y = 0.5): Record<string, JSONSchema> {
  return {
    x: sNum('X position', x, -0.5, 1.5, 0.005, '0 = left, 1 = right'),
    y: sNum('Y position', y, -0.5, 1.5, 0.005, '0 = top, 1 = bottom'),
    scale: sNum('Size', 1, 0.1, 4, 0.01),
    duration: sNum('Clip length (s)', 0, 0, 600, 0.1, 'Set to fade out at the end; 0 = stay'),
    outro: sNum('Fade-out (s)', 0.35, 0, 3, 0.05),
  };
}
/**
 * Run `fn` in element space: origin at (x·W, y·H), scaled by `scale`, alpha × outro. Units are
 * project pixels at 1080-wide; frames of other sizes scale by W/1080.
 */
export function inPlace(c: DrawCtx, t: number, p: Record<string, unknown>, fn: (ctx: Ctx) => void): void {
  const ctx = c.ctx2d as Ctx;
  const a = outro(t, p);
  if (a <= 0) return;
  const W = c.width || 1080, H = c.height || 1920;
  ctx.save();
  ctx.translate(num(p.x, 0.5) * W, num(p.y, 0.5) * H);
  const s = num(p.scale, 1, 0.01, 20) * (W / 1080);
  ctx.scale(s, s);
  ctx.globalAlpha *= a;
  try { fn(ctx); } finally { ctx.restore(); }
}

/** Indian / international / compact number formatting. */
export function formatNumber(v: number, style: string, decimals = 0): string {
  const neg = v < 0; v = Math.abs(v);
  let s: string;
  if (style === 'compact-in') {
    s = v >= 1e7 ? `${trim(v / 1e7)} Cr` : v >= 1e5 ? `${trim(v / 1e5)} L` : v >= 1e3 ? `${trim(v / 1e3)}K` : v.toFixed(decimals);
  } else if (style === 'compact') {
    s = v >= 1e9 ? `${trim(v / 1e9)}B` : v >= 1e6 ? `${trim(v / 1e6)}M` : v >= 1e3 ? `${trim(v / 1e3)}K` : v.toFixed(decimals);
  } else {
    const [int, frac] = v.toFixed(decimals).split('.');
    let g: string;
    if (style === 'indian' && int.length > 3) {
      const head = int.slice(0, -3), tail = int.slice(-3);
      g = head.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + tail;
    } else if (style === 'plain') g = int;
    else g = int.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    s = frac ? `${g}.${frac}` : g;
  }
  return (neg ? '-' : '') + s;
}
const trim = (x: number) => (x >= 100 ? x.toFixed(0) : x >= 10 ? x.toFixed(1) : x.toFixed(2)).replace(/\.?0+$/, '');

/** Parse a list prop that may be an array of strings or a newline-separated string. */
export function lines(v: unknown, fallback: string[]): string[] {
  if (Array.isArray(v)) return v.map((x) => (typeof x === 'string' ? x : typeof x === 'object' && x && 'text' in x ? String((x as { text: unknown }).text) : String(x)));
  if (typeof v === 'string') return v.split('\n').map((s) => s.trim()).filter(Boolean);
  return fallback;
}
