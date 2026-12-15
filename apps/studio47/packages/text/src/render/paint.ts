// Canvas 2D painting primitives shared by caption styles: rounded boxes and pills, torn paper strips,
// speech bubbles, comic bursts, halftone dots, hand-drawn circles, glass cards, marker swipes and
// colour helpers. All deterministic (seeded by the caller), no allocation-heavy work per frame.
import { mulberry32 } from '@s47/core';
import type { Ctx2D } from '../layout.ts';

// ------------------------------------------------------------------ colour
/** Parse #rgb / #rrggbb / #rrggbbaa to [r,g,b,a] (a 0..1). Unknown strings give white. */
export function parseHex(hex: string): [number, number, number, number] {
  const h = (hex || '').trim().replace(/^#/, '');
  if (/^[0-9a-f]{3}$/i.test(h)) return [parseInt(h[0] + h[0], 16), parseInt(h[1] + h[1], 16), parseInt(h[2] + h[2], 16), 1];
  if (/^[0-9a-f]{6}([0-9a-f]{2})?$/i.test(h)) {
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1];
  }
  return [255, 255, 255, 1];
}
/** CSS rgba() of a hex colour with an alpha multiplier. Non-hex CSS colours are returned unchanged. */
export function rgba(color: string, alpha = 1): string {
  if (!/^#/.test(color)) return color;
  const [r, g, b, a] = parseHex(color);
  return `rgba(${r},${g},${b},${Math.round(Math.max(0, Math.min(1, a * alpha)) * 1000) / 1000})`;
}
/** Linear mix of two hex colours (t = 0 → a, 1 → b). */
export function mixHex(a: string, b: string, t: number): string {
  const A = parseHex(a), B = parseHex(b);
  const c = (k: number) => Math.round(A[k] + (B[k] - A[k]) * t).toString(16).padStart(2, '0');
  return `#${c(0)}${c(1)}${c(2)}`;
}
/** Relative luminance 0..1 (sRGB approximation) used to pick readable text on a box. */
export function luminance(hex: string): number {
  const [r, g, b] = parseHex(hex);
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

// ------------------------------------------------------------------ shapes
/** Rounded-rectangle path (radius clamped to half the shorter side). */
export function roundRectPath(ctx: Ctx2D, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.arcTo(x + w, y, x + w, y + rr, rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.arcTo(x + w, y + h, x + w - rr, y + h, rr);
  ctx.lineTo(x + rr, y + h);
  ctx.arcTo(x, y + h, x, y + h - rr, rr);
  ctx.lineTo(x, y + rr);
  ctx.arcTo(x, y, x + rr, y, rr);
  ctx.closePath();
}

/** Fill a rounded box with an optional soft drop shadow. */
export function fillBox(ctx: Ctx2D, x: number, y: number, w: number, h: number, r: number, fill: string | CanvasGradient,
  shadow?: { blur: number; color: string; dy?: number }): void {
  ctx.save();
  if (shadow) { ctx.shadowColor = shadow.color; ctx.shadowBlur = shadow.blur; ctx.shadowOffsetY = shadow.dy ?? 0; }
  roundRectPath(ctx, x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.restore();
}

/**
 * Torn paper strip: a rectangle whose top and bottom edges are jagged (seeded), with a paper
 * gradient and a soft shadow. Used by `paper-cut`.
 */
export function paperStrip(ctx: Ctx2D, x: number, y: number, w: number, h: number, seed: number, fill = '#FFF8EA'): void {
  const rnd = mulberry32(seed);
  const step = Math.max(6, h * 0.16);
  const jag = h * 0.07;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x, y + rnd() * jag);
  for (let px = x + step; px < x + w; px += step) ctx.lineTo(px, y + rnd() * jag);
  ctx.lineTo(x + w, y + rnd() * jag);
  ctx.lineTo(x + w - rnd() * jag * 0.6, y + h * 0.5);
  ctx.lineTo(x + w, y + h - rnd() * jag);
  for (let px = x + w - step; px > x; px -= step) ctx.lineTo(px, y + h - rnd() * jag);
  ctx.lineTo(x, y + h - rnd() * jag);
  ctx.lineTo(x + rnd() * jag * 0.6, y + h * 0.5);
  ctx.closePath();
  ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = h * 0.18; ctx.shadowOffsetY = h * 0.06;
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, fill); g.addColorStop(1, mixHex(fill, '#d9cdb4', 0.35));
  ctx.fillStyle = g;
  ctx.fill();
  ctx.shadowColor = 'transparent';
  // paper fibres
  ctx.globalAlpha *= 0.08;
  ctx.strokeStyle = '#7a6a4a';
  ctx.lineWidth = Math.max(1, h * 0.01);
  for (let k = 0; k < 6; k++) {
    const fy = y + h * (0.2 + 0.6 * rnd());
    ctx.beginPath(); ctx.moveTo(x + w * rnd() * 0.3, fy); ctx.lineTo(x + w * (0.7 + rnd() * 0.3), fy + (rnd() - 0.5) * h * 0.1); ctx.stroke();
  }
  ctx.restore();
}

/** Comic speech bubble with a tail pointing down-left; outline width `ow`. */
export function speechBubble(ctx: Ctx2D, x: number, y: number, w: number, h: number, ow: number, fill = '#ffffff', outline = '#111111', tailSide: 1 | -1 = -1): void {
  const r = Math.min(h * 0.45, w * 0.2);
  const tx = x + w / 2 + tailSide * w * 0.22;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y); ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r); ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(tx + w * 0.07, y + h);
  ctx.lineTo(tx + tailSide * w * 0.1, y + h + h * 0.38);
  ctx.lineTo(tx - w * 0.04, y + h);
  ctx.lineTo(x + r, y + h); ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r); ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
  ctx.lineJoin = 'round';
  ctx.lineWidth = ow * 2;
  ctx.strokeStyle = outline;
  ctx.stroke();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.restore();
}

/** Spiky comic burst ("POW") centred at (cx, cy). */
export function burstPath(ctx: Ctx2D, cx: number, cy: number, rOuter: number, rInner: number, spikes: number, seed: number, rot = 0): void {
  const rnd = mulberry32(seed);
  ctx.beginPath();
  for (let k = 0; k < spikes * 2; k++) {
    const a = rot + (k * Math.PI) / spikes;
    const r = k % 2 === 0 ? rOuter * (0.85 + 0.3 * rnd()) : rInner * (0.9 + 0.2 * rnd());
    const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r * 0.8;
    if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

/** Halftone dot field clipped to the current clip region (call inside save/clip). */
export function halftone(ctx: Ctx2D, x: number, y: number, w: number, h: number, spacing: number, color: string, fade: 'down' | 'up' | 'none' = 'down'): void {
  ctx.save();
  ctx.fillStyle = color;
  for (let py = y; py < y + h; py += spacing) {
    const row = Math.round((py - y) / spacing);
    const f = fade === 'none' ? 1 : fade === 'down' ? (py - y) / h : 1 - (py - y) / h;
    const r = spacing * 0.42 * Math.max(0.08, f);
    for (let px = x + (row % 2 ? spacing / 2 : 0); px < x + w; px += spacing) {
      ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}

/**
 * Hand-drawn ellipse around a box, drawn on progressively (p 0..1) with a slight overshoot loop,
 * like a marker circle on paper (editorial-cards key word).
 */
export function scribbleCircle(ctx: Ctx2D, x: number, y: number, w: number, h: number, p: number, color: string, lw: number, seed: number): void {
  if (p <= 0) return;
  const rnd = mulberry32(seed);
  const cx = x + w / 2, cy = y + h / 2, rx = w / 2 + lw * 2.2, ry = h / 2 + lw * 1.6;
  const start = -Math.PI * 0.75 + rnd() * 0.4;
  const total = Math.PI * 2.18 * Math.min(1, p);
  const steps = Math.max(8, Math.ceil(64 * Math.min(1, p)));
  ctx.save();
  ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let k = 0; k <= steps; k++) {
    const a = start + (total * k) / steps;
    const wob = 1 + 0.04 * Math.sin(a * 3 + seed) + (a - start > Math.PI * 2 ? 0.06 : 0);
    const px = cx + Math.cos(a) * rx * wob, py = cy + Math.sin(a) * ry * wob;
    if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.restore();
}

/**
 * Frosted glass card: translucent fill, top highlight gradient, 1px inner border and a soft shadow.
 * (A real backdrop blur needs the frame below; the compositor can add `blur` behind the layer.)
 */
export function glassCard(ctx: Ctx2D, x: number, y: number, w: number, h: number, r: number, tint = '#ffffff', alpha = 0.16): void {
  ctx.save();
  ctx.shadowColor = 'rgba(10,0,40,0.35)'; ctx.shadowBlur = h * 0.25; ctx.shadowOffsetY = h * 0.08;
  roundRectPath(ctx, x, y, w, h, r);
  ctx.fillStyle = rgba(tint, alpha);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, 'rgba(255,255,255,0.28)'); g.addColorStop(0.45, 'rgba(255,255,255,0.04)'); g.addColorStop(1, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = g; ctx.fill();
  ctx.lineWidth = Math.max(1, h * 0.012);
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  roundRectPath(ctx, x + ctx.lineWidth / 2, y + ctx.lineWidth / 2, w - ctx.lineWidth, h - ctx.lineWidth, r);
  ctx.stroke();
  ctx.restore();
}

/**
 * Highlighter marker swipe behind text: a slightly skewed, rough-edged band that grows left→right
 * with progress p (0..1).
 */
export function markerSwipe(ctx: Ctx2D, x: number, y: number, w: number, h: number, p: number, color: string, seed: number): void {
  if (p <= 0) return;
  const rnd = mulberry32(seed);
  const ww = w * Math.min(1, p);
  const sk = h * 0.12;
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x - h * 0.08, y + sk + rnd() * sk);
  ctx.lineTo(x + ww + h * 0.08, y + rnd() * sk);
  ctx.lineTo(x + ww + h * 0.05 * rnd(), y + h - sk * rnd());
  ctx.lineTo(x - h * 0.05, y + h - rnd() * sk * 0.5);
  ctx.closePath();
  ctx.globalCompositeOperation = 'source-over';
  ctx.fill();
  ctx.restore();
}

/** Typing caret (block or bar), blinking at 2 Hz using clip time (deterministic). */
export function caret(ctx: Ctx2D, x: number, baseline: number, size: number, color: string, t: number, block = false): void {
  if (Math.floor(t * 2) % 2 === 1) return;
  ctx.save();
  ctx.fillStyle = color;
  if (block) ctx.fillRect(x + size * 0.06, baseline - size * 0.78, size * 0.5, size * 0.92);
  else ctx.fillRect(x + size * 0.06, baseline - size * 0.8, Math.max(2, size * 0.08), size * 0.95);
  ctx.restore();
}

/** Red "X" strike over a box (stacked-lowercase negatives), drawn on with progress p. */
export function strikeX(ctx: Ctx2D, x: number, y: number, w: number, h: number, p: number, color = '#FF2D2D', lw = 8): void {
  if (p <= 0) return;
  ctx.save();
  ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.lineCap = 'round';
  const p1 = Math.min(1, p * 2), p2 = Math.max(0, p * 2 - 1);
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w * p1, y + h * p1); ctx.stroke();
  if (p2 > 0) { ctx.beginPath(); ctx.moveTo(x + w, y); ctx.lineTo(x + w - w * p2, y + h * p2); ctx.stroke(); }
  ctx.restore();
}
