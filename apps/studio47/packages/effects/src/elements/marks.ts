// Attention marks: rec (camera REC badge), burst (comic/impact starburst), arrow (self-drawing
// pointer), scribble (hand-drawn circle / underline / strike). All deterministic: wobble and jitter
// come from core's seeded value noise keyed by the element's own seed prop + DrawCtx.seed.
import type { SfxCue } from '@s47/core';
import { valueNoise1D } from '@s47/core';
import { bool, css, num, oneOf, str, sBool, sColor, sEnum, sNum, sStr } from '../util/params.ts';
import { defineElement } from './define.ts';
import { clamp01, fitText, inPlace, placementSchema, prog, rng, rrect, setFont, shadow, springAt, type Ctx } from './kit.ts';

// ------------------------------------------------------------------ rec
/** Format seconds as HH:MM:SS:FF timecode (fps frames). */
export function timecode(sec: number, fps = 30): string {
  const s = Math.max(0, sec);
  const f = Math.floor((s * fps) % fps + 1e-6);
  const tot = Math.floor(s + 1e-9);
  const p2 = (x: number) => String(x).padStart(2, '0');
  return `${p2(Math.floor(tot / 3600))}:${p2(Math.floor(tot / 60) % 60)}:${p2(tot % 60)}:${p2(f)}`;
}

export const recElement = defineElement({
  id: 'rec', name: 'REC badge', hi: 'Recording ● REC', fonts: ['JetBrains Mono', 'Inter'],
  description: 'Camcorder REC dot that blinks once per second, running timecode and optional viewfinder corners.',
  tags: ['rec', 'camera', 'vlog', 'retro', 'camcorder'],
  props: {
    ...placementSchema(0.16, 0.075),
    label: sStr('Label', 'REC'),
    startTime: sNum('Timecode start (s)', 0, 0, 86400, 1),
    showTimecode: sBool('Show timecode', true),
    corners: sBool('Viewfinder corners', false, 'Draw camera frame corners around the whole screen'),
    battery: sBool('Battery icon', true),
    color: sColor('Dot colour', '#ff2d2d'), textColor: sColor('Text colour', '#ffffff'),
  },
  draw(c, t, p) {
    const fps = c.fps || 30;
    if (bool(p.corners, false)) {
      const ctx = c.ctx2d as Ctx;
      const W = c.width || 1080, H = c.height || 1920, k = W / 1080;
      const m = 60 * k, L = 110 * k;
      ctx.save();
      ctx.globalAlpha *= clamp01(t / 0.25);
      ctx.strokeStyle = css(p.textColor, '#fff'); ctx.lineWidth = 6 * k; ctx.lineCap = 'square';
      shadow(ctx, 8 * k, 'rgba(0,0,0,0.5)');
      for (const [x, y, dx, dy] of [[m, m, 1, 1], [W - m, m, -1, 1], [m, H - m, 1, -1], [W - m, H - m, -1, -1]] as const) {
        ctx.beginPath(); ctx.moveTo(x, y + dy * L); ctx.lineTo(x, y); ctx.lineTo(x + dx * L, y); ctx.stroke();
      }
      // Centre cross.
      ctx.lineWidth = 3 * k; ctx.beginPath();
      ctx.moveTo(W / 2 - 26 * k, H / 2); ctx.lineTo(W / 2 + 26 * k, H / 2); ctx.moveTo(W / 2, H / 2 - 26 * k); ctx.lineTo(W / 2, H / 2 + 26 * k); ctx.stroke();
      ctx.restore();
    }
    inPlace(c, t, p, (ctx) => {
      const enter = clamp01(t / 0.2);
      ctx.globalAlpha *= enter;
      // Blink: on for the first 0.6 s of each second, with a 60 ms fade so it never pops harshly.
      const ph = t % 1;
      const on = ph < 0.6 ? clamp01(ph / 0.06) : 1 - clamp01((ph - 0.6) / 0.06);
      shadow(ctx, 12, 'rgba(0,0,0,0.5)', 2);
      ctx.fillStyle = css(p.color, '#ff2d2d');
      ctx.save(); ctx.globalAlpha *= 0.25 + 0.75 * on;
      ctx.beginPath(); ctx.arc(-70, 0, 22, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      ctx.fillStyle = css(p.textColor, '#fff');
      setFont(ctx, 800, 50, 'Inter');
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText(str(p.label, 'REC'), -30, 3);
      let x = -30 + ctx.measureText(str(p.label, 'REC')).width + 28;
      if (bool(p.showTimecode, true)) {
        setFont(ctx, 600, 40, 'JetBrains Mono');
        const tc = timecode(num(p.startTime, 0, 0) + t, fps);
        ctx.fillText(tc, x, 3);
        x += ctx.measureText(tc).width + 28;
      }
      if (bool(p.battery, true)) {
        ctx.strokeStyle = css(p.textColor, '#fff'); ctx.lineWidth = 4;
        rrect(ctx, x, -14, 54, 28, 5); ctx.stroke();
        ctx.fillRect(x + 54, -6, 6, 12);
        const lvl = 0.25 + 0.75 * (1 - clamp01(t / 600));
        ctx.fillRect(x + 6, -8, 42 * lvl, 16);
      }
    });
  },
});

// ------------------------------------------------------------------ burst
/** Points of a jittered starburst polygon (outer/inner radii alternate). Deterministic per seed. */
export function burstPoints(spikes: number, rOut: number, rIn: number, jitter: number, seed: string | number): [number, number][] {
  const n = Math.max(3, Math.min(48, Math.round(spikes)));
  const r = rng('burst', seed);
  const pts: [number, number][] = [];
  for (let i = 0; i < n * 2; i++) {
    const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2 + (r() - 0.5) * jitter * (Math.PI / n);
    const rad = (i % 2 === 0 ? rOut : rIn) * (1 + (r() - 0.5) * jitter * 0.5);
    pts.push([Math.cos(a) * rad, Math.sin(a) * rad]);
  }
  return pts;
}

export const burstElement = defineElement({
  id: 'burst', name: 'Burst', hi: 'Dhamaka sticker', fonts: ['Anton', 'Poppins'],
  description: 'Comic impact starburst that slams in with a spring, radiating speed lines and a bold word.',
  tags: ['burst', 'impact', 'comic', 'sticker', 'sale', 'wow'],
  props: {
    ...placementSchema(0.5, 0.35),
    text: sStr('Text', 'WOW!'),
    spikes: sNum('Spikes', 14, 5, 32, 1),
    radius: sNum('Radius (px)', 260, 60, 700, 1),
    jitter: sNum('Roughness', 0.5, 0, 1),
    spin: sNum('Spin (deg/s)', 8, -120, 120, 1),
    lines: sBool('Speed lines', true),
    fill: sColor('Fill', '#ffd43d'), stroke: sColor('Outline', '#111111'), textColor: sColor('Text colour', '#ff2d55'),
    font: sStr('Font', 'Anton'),
    seed: sNum('Variation', 1, 0, 9999, 1),
  },
  draw(c, t, p) {
    inPlace(c, t, p, (ctx) => {
      const R = num(p.radius, 260, 10, 2000);
      const s = springAt(t, 0, { damping: 8, stiffness: 260, mass: 1 });
      if (s <= 0) return;
      const seed = `${num(p.seed, 1)}:${c.seed ?? 0}`;
      // Speed lines flash out once.
      if (bool(p.lines, true)) {
        const lp = prog(t, 0.02, 0.45, 'expoOut');
        const fade = 1 - clamp01((t - 0.25) / 0.35);
        if (fade > 0) {
          const r = rng('burst-lines', seed);
          ctx.save(); ctx.globalAlpha *= fade; ctx.strokeStyle = css(p.stroke, '#111'); ctx.lineCap = 'round';
          for (let i = 0; i < 18; i++) {
            const a = (i / 18) * Math.PI * 2 + r() * 0.2;
            const r0 = R * (1.05 + 0.3 * lp), r1 = R * (1.15 + 0.75 * lp) * (0.85 + 0.3 * r());
            ctx.lineWidth = 6 + 8 * r();
            ctx.beginPath(); ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1); ctx.stroke();
          }
          ctx.restore();
        }
      }
      ctx.save();
      ctx.rotate(((num(p.spin, 8) * t) * Math.PI) / 180 + (1 - s) * -0.4);
      ctx.scale(s, s);
      const pts = burstPoints(num(p.spikes, 14), R, R * 0.72, num(p.jitter, 0.5, 0, 1), seed);
      const path = () => { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); };
      shadow(ctx, 0);
      ctx.fillStyle = css(p.stroke, '#111'); ctx.save(); ctx.translate(10, 14); path(); ctx.fill(); ctx.restore(); // offset hard shadow
      path(); ctx.fillStyle = css(p.fill, '#ffd43d'); ctx.fill();
      ctx.lineJoin = 'round'; ctx.lineWidth = 10; ctx.strokeStyle = css(p.stroke, '#111'); ctx.stroke();
      ctx.restore();
      const text = str(p.text, '');
      if (text) {
        const ts = springAt(t, 0.08, { damping: 9, stiffness: 300, mass: 1 });
        ctx.save(); ctx.rotate(-0.08); ctx.scale(ts, ts);
        const fs = fitText(ctx, text, R * 1.25, R * 0.5, 400, str(p.font, 'Anton'), 16);
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineJoin = 'round'; ctx.lineWidth = fs * 0.14; ctx.strokeStyle = css(p.stroke, '#111');
        ctx.strokeText(text, 0, fs * 0.05);
        ctx.fillStyle = css(p.textColor, '#ff2d55'); ctx.fillText(text, 0, fs * 0.05);
        ctx.restore();
      }
    });
  },
  cues: () => [{ t: 0, sfxId: 'boom', gain: 0.55 }, { t: 0.08, sfxId: 'pop', gain: 0.5 }],
});

// ------------------------------------------------------------------ arrow
/** Point and tangent along a quadratic bezier at u. */
function quad(p0: number[], p1: number[], p2: number[], u: number): [number, number, number, number] {
  const a = 1 - u;
  const x = a * a * p0[0] + 2 * a * u * p1[0] + u * u * p2[0];
  const y = a * a * p0[1] + 2 * a * u * p1[1] + u * u * p2[1];
  const dx = 2 * a * (p1[0] - p0[0]) + 2 * u * (p2[0] - p1[0]);
  const dy = 2 * a * (p1[1] - p0[1]) + 2 * u * (p2[1] - p1[1]);
  return [x, y, dx, dy];
}

export const arrowElement = defineElement({
  id: 'arrow', name: 'Arrow', hi: 'Teer (yahan dekho)', fonts: ['Poppins'],
  description: 'Hand-feel curved arrow that draws itself from a label to a target, head snaps in at the end.',
  tags: ['arrow', 'pointer', 'annotate', 'tutorial'],
  props: {
    ...placementSchema(0.5, 0.5),
    toX: sNum('Target X (px from element)', 260, -1200, 1200, 1),
    toY: sNum('Target Y (px from element)', -320, -2000, 2000, 1),
    bend: sNum('Bend', 0.35, -1, 1, 0.01, 'Curve amount; negative bends the other way'),
    width: sNum('Line width (px)', 14, 2, 60, 1),
    drawTime: sNum('Draw time (s)', 0.55, 0.05, 5, 0.05),
    delay: sNum('Delay (s)', 0, 0, 10, 0.05),
    style: sEnum('Line', ['solid', 'dashed'] as const, 'solid'),
    label: sStr('Label', 'Yahan dekho 👇'),
    color: sColor('Colour', '#ffd43d'), outline: sColor('Outline', '#111111'),
    wobble: sNum('Hand wobble', 0.4, 0, 1),
  },
  draw(c, t, p) {
    inPlace(c, t, p, (ctx) => {
      const delay = num(p.delay, 0, 0);
      const d = prog(t, delay, num(p.drawTime, 0.55, 0.05), 'easeInOut');
      const tx = num(p.toX, 260), ty = num(p.toY, -320);
      const len = Math.hypot(tx, ty) || 1;
      const nx = -ty / len, ny = tx / len;
      const b = num(p.bend, 0.35, -1, 1) * len * 0.5;
      const p0 = [0, 0], p1 = [tx / 2 + nx * b, ty / 2 + ny * b], p2 = [tx, ty];
      const w = num(p.width, 14, 1, 100);
      const wob = num(p.wobble, 0.4, 0, 1) * w * 0.35;
      const N = 48;
      const pts: [number, number][] = [];
      let ang = 0;
      for (let i = 0; i <= N * d; i++) {
        const u = i / N;
        const [x, y, dx, dy] = quad(p0, p1, p2, u);
        const n = valueNoise1D(u * 6, 'arrow' + (c.seed ?? 0)) * wob;
        const dl = Math.hypot(dx, dy) || 1;
        pts.push([x - (dy / dl) * n, y + (dx / dl) * n]);
        ang = Math.atan2(dy, dx);
      }
      const label = str(p.label, '');
      if (label) {
        const la = springAt(t, delay, { damping: 12, stiffness: 200, mass: 1 });
        ctx.save(); ctx.globalAlpha *= clamp01(la);
        const fs = fitText(ctx, label, 700, 54, 800, 'Poppins', 18);
        ctx.textAlign = 'center'; ctx.textBaseline = 'top';
        ctx.lineJoin = 'round'; ctx.lineWidth = fs * 0.18; ctx.strokeStyle = css(p.outline, '#111');
        const ly = ty > 0 ? -fs - 24 : 24;
        ctx.strokeText(label, 0, ly); ctx.fillStyle = css(p.color, '#ffd43d'); ctx.fillText(label, 0, ly);
        ctx.restore();
      }
      if (pts.length < 2) return;
      const stroke = (col: string, lw: number) => {
        ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.setLineDash(oneOf(p.style, ['solid', 'dashed'] as const, 'solid') === 'dashed' ? [w * 1.6, w * 1.4] : []);
        ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
        ctx.setLineDash([]);
      };
      stroke(css(p.outline, '#111'), w + 8);
      stroke(css(p.color, '#ffd43d'), w);
      // Head pops in when the line arrives.
      const hs = springAt(t, delay + num(p.drawTime, 0.55, 0.05) * 0.92, { damping: 10, stiffness: 320, mass: 1 });
      if (hs > 0) {
        const [hx, hy] = pts[pts.length - 1];
        ctx.save(); ctx.translate(hx, hy); ctx.rotate(ang); ctx.scale(hs, hs);
        const H = w * 3.2;
        ctx.beginPath(); ctx.moveTo(H * 0.35, 0); ctx.lineTo(-H * 0.75, -H * 0.62); ctx.lineTo(-H * 0.45, 0); ctx.lineTo(-H * 0.75, H * 0.62); ctx.closePath();
        ctx.lineJoin = 'round'; ctx.lineWidth = 8; ctx.strokeStyle = css(p.outline, '#111'); ctx.stroke();
        ctx.fillStyle = css(p.color, '#ffd43d'); ctx.fill();
        ctx.restore();
      }
    });
  },
  cues: (p) => [{ t: num(p.delay, 0), sfxId: 'whoosh-fast', gain: 0.35 }],
});

// ------------------------------------------------------------------ scribble
const SCRIBBLE_KINDS = ['circle', 'underline', 'strike', 'cross', 'box'] as const;

/**
 * Hand-drawn path for a scribble of size w×h centred on 0,0, as polyline points. Circles overshoot
 * (~1.15 turns) like a real marker loop; lines get a slight arc. Deterministic per seed.
 */
export function scribblePath(kind: (typeof SCRIBBLE_KINDS)[number], w: number, h: number, rough: number, seed: string): [number, number][] {
  const pts: [number, number][] = [];
  const jit = (u: number, k: number) => valueNoise1D(u * 7 + k * 13.7, seed) * rough;
  if (kind === 'circle') {
    const N = 90, turns = 1.15;
    for (let i = 0; i <= N; i++) {
      const u = i / N, a = -Math.PI * 0.75 + u * turns * Math.PI * 2;
      const r = 1 + jit(u, 0) * 0.08 + (u - 0.5) * 0.06;
      pts.push([Math.cos(a) * w / 2 * r, Math.sin(a) * h / 2 * r]);
    }
  } else if (kind === 'underline' || kind === 'strike') {
    const N = 40, y0 = kind === 'underline' ? h / 2 : 0;
    for (let i = 0; i <= N; i++) {
      const u = i / N;
      pts.push([-w / 2 + u * w, y0 + Math.sin(u * Math.PI) * h * 0.06 * (kind === 'underline' ? 1 : -1) + jit(u, 1) * h * 0.05 - u * h * 0.04]);
    }
  } else if (kind === 'cross') {
    const N = 24;
    for (let i = 0; i <= N; i++) { const u = i / N; pts.push([-w / 2 + u * w + jit(u, 2) * 6, -h / 2 + u * h + jit(u, 3) * 6]); }
    for (let i = 0; i <= N; i++) { const u = i / N; pts.push([w / 2 - u * w + jit(u, 4) * 6, -h / 2 + u * h + jit(u, 5) * 6]); }
  } else {
    const corners: [number, number][] = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2], [-w / 2 + 12, -h / 2 - 8]];
    for (let s = 0; s < 4; s++) {
      const [ax, ay] = corners[s], [bx, by] = corners[s + 1];
      for (let i = 0; i < 16; i++) { const u = i / 16; pts.push([ax + (bx - ax) * u + jit(u + s, 6) * 7, ay + (by - ay) * u + jit(u + s, 7) * 7]); }
    }
    pts.push(corners[4]);
  }
  return pts;
}

export const scribbleElement = defineElement({
  id: 'scribble', name: 'Scribble', hi: 'Marker se gol', fonts: [],
  description: 'Marker-style circle, underline, strike, cross or box that draws itself around a word or face.',
  tags: ['scribble', 'circle', 'underline', 'highlight', 'annotate', 'marker'],
  props: {
    ...placementSchema(0.5, 0.5),
    kind: sEnum('Shape', SCRIBBLE_KINDS, 'circle', undefined, ['Gol (circle)', 'Underline', 'Kaat do (strike)', 'Cross ✗', 'Box']),
    w: sNum('Width (px)', 520, 20, 1600, 1), h: sNum('Height (px)', 260, 10, 1600, 1),
    width: sNum('Marker width (px)', 14, 2, 60, 1),
    roughness: sNum('Roughness', 0.6, 0, 1),
    drawTime: sNum('Draw time (s)', 0.5, 0.05, 5, 0.05), delay: sNum('Delay (s)', 0, 0, 10, 0.05),
    color: sColor('Colour', '#ff2d2d'),
    glow: sBool('Glow', false),
    seed: sNum('Variation', 1, 0, 9999, 1),
  },
  draw(c, t, p) {
    inPlace(c, t, p, (ctx) => {
      const kind = oneOf(p.kind, SCRIBBLE_KINDS, 'circle');
      const pts = scribblePath(kind, num(p.w, 520, 1), num(p.h, 260, 1), num(p.roughness, 0.6, 0, 1), `scr:${num(p.seed, 1)}:${c.seed ?? 0}`);
      const d = prog(t, num(p.delay, 0, 0), num(p.drawTime, 0.5, 0.05), 'easeInOut');
      const n = Math.floor(d * (pts.length - 1));
      if (n < 1 && d <= 0) return;
      const lw = num(p.width, 14, 1, 100);
      ctx.strokeStyle = css(p.color, '#ff2d2d'); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      if (bool(p.glow, false)) shadow(ctx, lw * 1.6, css(p.color, '#ff2d2d'));
      // Marker taper: draw segments with width rising from 55% to 100% and back at the end.
      for (let i = 1; i <= n + 1 && i < pts.length; i++) {
        const u = i / (pts.length - 1);
        const frac = i === n + 1 ? d * (pts.length - 1) - n : 1;
        if (frac <= 0) break;
        const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
        ctx.lineWidth = lw * (0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, u * 1.1)));
        ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ax + (bx - ax) * frac, ay + (by - ay) * frac); ctx.stroke();
      }
    });
  },
  cues: (p): SfxCue[] => [{ t: num(p.delay, 0), sfxId: 'whoosh-soft', gain: 0.25 }],
});
