// Shared bits for the scene files: cue times (from the Whisper transcript), the SFX cue list, small helpers.
import CUES from './cues.json';
import { C, E, seg, ease, clamp, lerp, text, font, rr, hexA, icon, glass, pill, W, H } from './kit.js';

export const T = new Proxy(CUES, { get: (o, k) => { if (!(k in o)) throw new Error('missing cue ' + String(k)); return o[k]; } });
export const SFX = [];
export const fx = (t, s, g = 0.5, pan = 0) => { SFX.push({ t: +t.toFixed(3), s, g, pan }); };
export const MUSIC = [];

// pop-in scale for an element appearing at `at`
export const pop = (t, at, d = 0.45) => ease.back(seg(t, at, at + d));
export function withPop(g, t, at, cx, cy, draw, o = {}) {
  const k = pop(t, at, o.d || 0.45);
  if (k <= 0) return;
  const out = o.out != null ? 1 - E(t, o.out, 0.3, 'in') : 1;
  if (out <= 0) return;
  g.save(); g.globalAlpha *= clamp(k) * out; g.translate(cx, cy); const s = (o.from ?? 0.6) + (1 - (o.from ?? 0.6)) * k; g.scale(s, s); g.translate(-cx, -cy);
  draw(); g.restore();
}
// slide + fade in from a direction
export function slideIn(g, t, at, dx, dy, draw, o = {}) {
  const k = E(t, at, o.d || 0.55, o.e || 'out5');
  if (k <= 0) return;
  const out = o.out != null ? 1 - E(t, o.out, 0.35, 'in') : 1;
  if (out <= 0) return;
  g.save(); g.globalAlpha *= k * out; g.translate((1 - k) * dx, (1 - k) * dy); draw(k); g.restore();
}
// fade helper: 0..1..0 over [a, b]
export const life = (t, a, b, fi = 0.4, fo = 0.4) => Math.min(seg(t, a, a + fi), 1 - seg(t, b - fo, b));

// big numbered chapter card (used at the start of each step)
export function chapterCard(g, t, at, num, title, sub, o = {}) {
  const k = E(t, at, 0.7, 'out5');
  const col = o.color || C.claude;
  // giant outlined number behind
  g.save(); g.globalAlpha = 0.10 * k; font(g, 900, 520, 'title'); g.textAlign = 'center'; g.textBaseline = 'middle';
  g.strokeStyle = col; g.lineWidth = 3; g.strokeText(num, W / 2 + 420, H / 2 + 40 - (1 - k) * 80); g.restore();
  // kicker line
  const lk = E(t, at + 0.1, 0.6);
  g.fillStyle = col; g.fillRect(W / 2 - 560, 410, 120 * lk, 6);
  text(g, o.kicker || 'STEP ' + num, W / 2 - 420 + (1 - lk) * -30, 414, { w: 800, size: 34, fam: 'title', color: col, ls: 8 });
  g.save(); g.globalAlpha = E(t, at + 0.25, 0.6);
  font(g, 800, o.size || 92, 'title');
  text(g, title, W / 2 - 560, 520 + (1 - E(t, at + 0.25, 0.6)) * 40, { w: 800, size: o.size || 92, fam: 'title', color: C.ink });
  g.restore();
  g.save(); g.globalAlpha = E(t, at + 0.5, 0.6);
  text(g, sub, W / 2 - 556, 615, { w: 500, size: 36, color: C.dim });
  g.restore();
}
// fake cursor
export function cursor(g, x, y, click = 0) {
  g.save(); g.translate(x, y);
  if (click > 0) { g.strokeStyle = hexA(C.ink, 0.6 * (1 - click)); g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 10 + click * 30, 0, Math.PI * 2); g.stroke(); }
  g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 30); g.lineTo(8, 23); g.lineTo(14, 36); g.lineTo(19, 34); g.lineTo(13, 21); g.lineTo(23, 21); g.closePath(); g.fill(); g.stroke();
  g.restore();
}
// a checklist row
export function checkRow(g, t, at, x, y, label, o = {}) {
  const k = E(t, at, 0.4, 'out');
  if (k <= 0) return;
  const done = o.done != null ? t >= o.done : true;
  g.save(); g.globalAlpha *= k; g.translate((1 - k) * 30, 0);
  rr(g, x, y - 22, 44, 44, 12); g.fillStyle = done ? hexA(o.color || C.green, 0.2) : 'rgba(255,255,255,0.06)'; g.fill();
  if (done) icon(g, 'check', x + 22, y, 26, o.color || C.green, 3.2);
  text(g, label, x + 66, y, { w: o.w || 600, size: o.size || 32, color: C.ink });
  g.restore();
}
