// 2D motion graphics for the documentary, drawn on top of the 3D frame in 1920x1080 space.
// Everything is a function of t: k = visibility (0..1) computed from start/end times.
import { clamp, lerp, seg, ease } from './kit.js';

export const W = 1920, H = 1080;
export const C = {
  ice: '#8fd3ff', iceDeep: '#3d8fd6', warm: '#ffb057', hot: '#ff5f3d', text: '#f4f7fb', muted: 'rgba(222,232,244,0.72)',
  panel: 'rgba(9,16,28,0.66)', line: 'rgba(255,255,255,0.16)', green: '#6fd08c',
};
export const font = (w, px) => `${w} ${px}px Doc, sans-serif`;
// visibility: fades in over inD after a, out over outD before b
export const vis = (t, a, b, inD = 0.45, outD = 0.45) => clamp(Math.min(seg(t, a, a + inD), 1 - seg(t, b - outD, b)));

function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
export function panel(g, x, y, w, h, k = 1, r = 18) {
  g.save(); g.globalAlpha *= k;
  g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowBlur = 30; g.shadowOffsetY = 8;
  rr(g, x, y, w, h, r); g.fillStyle = C.panel; g.fill(); g.shadowColor = 'transparent';
  g.lineWidth = 1.5; g.strokeStyle = C.line; g.stroke();
  g.restore();
}
function text(g, s, x, y, { w = 600, px = 40, color = C.text, align = 'left', base = 'alphabetic', alpha = 1, shadow = true, maxW } = {}) {
  g.save(); g.globalAlpha *= alpha; g.font = font(w, px); g.textAlign = align; g.textBaseline = base; g.fillStyle = color;
  if (shadow) { g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = 14; g.shadowOffsetY = 3; }
  g.fillText(s, x, y, maxW); g.restore();
}
function wrapLines(g, s, maxW) {
  const words = s.split(' '), lines = []; let cur = '';
  for (const w of words) { const n = cur ? cur + ' ' + w : w; if (g.measureText(n).width > maxW && cur) { lines.push(cur); cur = w; } else cur = n; }
  if (cur) lines.push(cur); return lines;
}

// ---------------------------------------------------------------- subtitles (the narration, until a voice is recorded)
export function subtitles(g, t, subs) {
  const s = subs.find(s => t >= s.a && t < s.b + 0.05); if (!s) return;
  const k = vis(t, s.a, s.b + 0.05, 0.12, 0.12);
  g.save(); g.font = font(600, 44);
  const lines = wrapLines(g, s.text, 1380), lh = 58;
  const wMax = Math.max(...lines.map(l => g.measureText(l).width));
  const bh = lines.length * lh + 26, by = H - 70 - bh;
  g.globalAlpha = k; rr(g, W / 2 - wMax / 2 - 30, by, wMax + 60, bh, 14); g.fillStyle = 'rgba(6,10,18,0.58)'; g.fill();
  lines.forEach((l, i) => text(g, l, W / 2, by + 13 + lh * (i + 0.5) + 2, { w: 600, px: 44, align: 'center', base: 'middle', shadow: false }));
  g.restore();
}

// ---------------------------------------------------------------- chapter card: kicker + big title, left aligned
export function chapterCard(g, t, at, kicker, title, dur = 3.4) {
  const k = vis(t, at, at + dur, 0.6, 0.7); if (k <= 0) return;
  const e = ease.out(seg(t, at, at + 0.9));
  g.save();
  const grd = g.createLinearGradient(0, 0, W * 0.75, 0); grd.addColorStop(0, `rgba(4,8,16,${0.72 * k})`); grd.addColorStop(1, 'rgba(4,8,16,0)');
  g.fillStyle = grd; g.fillRect(0, 0, W, H);
  const x = 150, y = H * 0.5;
  g.globalAlpha = k;
  g.fillStyle = C.ice; g.fillRect(x, y - 86, 240 * e, 4);
  text(g, kicker, x, y - 104, { w: 600, px: 34, color: C.ice });
  text(g, title, x + (1 - e) * -30, y + 20, { w: 800, px: 92 });
  g.restore();
}

// ---------------------------------------------------------------- main title
export function mainTitle(g, t, at, dur) {
  const k = vis(t, at, at + dur, 1.0, 1.0); if (k <= 0) return;
  g.save();
  g.fillStyle = `rgba(3,6,12,${0.55 * k})`; g.fillRect(0, 0, W, H);
  const e1 = ease.out(seg(t, at + 0.2, at + 1.4)), e2 = ease.out(seg(t, at + 0.7, at + 1.9)), e3 = ease.out(seg(t, at + 1.4, at + 2.6));
  text(g, 'आख़िर 20 साल पहले', W / 2, H * 0.42 + (1 - e1) * 30, { w: 600, px: 70, align: 'center', alpha: k * e1, color: C.ice });
  text(g, 'इतनी सर्दी क्यों पड़ती थी?', W / 2, H * 0.55 + (1 - e2) * 30, { w: 800, px: 118, align: 'center', alpha: k * e2 });
  g.globalAlpha = k * e3; g.fillStyle = C.ice; g.fillRect(W / 2 - 160 * e3, H * 0.62, 320 * e3, 3);
  text(g, 'एक Data Documentary', W / 2, H * 0.68, { w: 400, px: 34, align: 'center', alpha: k * e3, color: C.muted });
  g.restore();
}

// ---------------------------------------------------------------- lower third: date / place stamp
export function lowerThird(g, t, a, b, main, sub) {
  const k = vis(t, a, b, 0.5, 0.5); if (k <= 0) return;
  const e = ease.out(seg(t, a, a + 0.8));
  g.save(); g.globalAlpha = k;
  const x = 110, y = 175;
  g.fillStyle = C.ice; g.fillRect(x, y - 52, 5, 92 * e);
  text(g, main, x + 26, y, { w: 800, px: 54 });
  if (sub) text(g, sub, x + 28, y + 38, { w: 400, px: 30, color: C.muted });
  g.restore();
}

// ---------------------------------------------------------------- source tag, bottom left
export function source(g, t, a, b, s) {
  const k = vis(t, a, b, 0.4, 0.4); if (k <= 0) return;
  text(g, 'स्रोत: ' + s, 60, H - 26, { w: 400, px: 22, color: 'rgba(230,238,248,0.7)', alpha: k });
}

// ---------------------------------------------------------------- stat card with a counting number
export function stat(g, t, a, b, o) {
  const k = vis(t, a, b, 0.5, 0.5); if (k <= 0) return;
  const e = ease.out(seg(t, a, a + 0.7)), c = ease.io(seg(t, a + 0.2, a + 1.6));
  const x = o.x, y = o.y + (1 - e) * 24, w = o.w || 560, h = o.h || 250;
  panel(g, x, y, w, h, k);
  g.save(); g.globalAlpha = k;
  g.fillStyle = o.color || C.warm; g.fillRect(x, y + 26, 6, h - 52);
  const v = lerp(o.from ?? 0, o.to, c);
  const num = o.textNum ?? ((o.prefix || '') + v.toFixed(o.dec ?? 1) + (o.suffix || ''));
  text(g, o.kicker || '', x + 40, y + 62, { w: 600, px: 28, color: C.muted, maxW: w - 70 });
  text(g, num, x + 38, y + 160, { w: 800, px: o.px || 104, color: o.color || C.warm });
  const lines = (() => { g.font = font(600, 30); return wrapLines(g, o.label || '', w - 80); })();
  lines.forEach((l, i) => text(g, l, x + 40, y + 210 + i * 38, { w: 600, px: 30 }));
  g.restore();
}

// ---------------------------------------------------------------- vertical bar chart
export function bars(g, t, a, b, o) {
  const k = vis(t, a, b, 0.5, 0.5); if (k <= 0) return;
  const { x, y, w, h } = o, n = o.items.length, bw = Math.min(150, (w - 120) / n * 0.6), gap = (w - 120) / n;
  panel(g, x, y, w, h, k);
  g.save(); g.globalAlpha = k;
  text(g, o.title, x + 40, y + 60, { w: 700, px: 34 });
  if (o.sub) text(g, o.sub, x + 40, y + 98, { w: 400, px: 24, color: C.muted });
  const base = y + h - 80, top = y + 150, max = o.max;
  g.strokeStyle = C.line; g.lineWidth = 2; g.beginPath(); g.moveTo(x + 40, base); g.lineTo(x + w - 40, base); g.stroke();
  o.items.forEach((it, i) => {
    const gk = ease.out(seg(t, a + 0.4 + i * 0.35, a + 1.4 + i * 0.35));
    const bh = (base - top) * it.value / max * gk, cx = x + 60 + gap * (i + 0.5);
    const grd = g.createLinearGradient(0, base - bh, 0, base); grd.addColorStop(0, it.color); grd.addColorStop(1, it.color + '66');
    g.fillStyle = grd; rr(g, cx - bw / 2, base - bh, bw, bh, 8); g.fill();
    text(g, it.valueText, cx, base - bh - 16, { w: 800, px: 40, align: 'center', alpha: gk, color: it.color });
    text(g, it.label, cx, base + 46, { w: 600, px: 30, align: 'center' });
  });
  g.restore();
}

// ---------------------------------------------------------------- diverging horizontal bars (negative = blue left, positive = warm right)
export function diverging(g, t, a, b, o) {
  const k = vis(t, a, b, 0.5, 0.5); if (k <= 0) return;
  const { x, y, w, h } = o, n = o.items.length, cx = x + w * 0.62, rowH = (h - 170) / n, scale = (w * 0.30) / o.max;
  panel(g, x, y, w, h, k);
  g.save(); g.globalAlpha = k;
  text(g, o.title, x + 40, y + 60, { w: 700, px: 34 });
  if (o.sub) text(g, o.sub, x + 40, y + 98, { w: 400, px: 24, color: C.muted });
  g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 2; g.beginPath(); g.moveTo(cx, y + 130); g.lineTo(cx, y + h - 30); g.stroke();
  o.items.forEach((it, i) => {
    const gk = ease.out(seg(t, (it.at ?? a) + 0.3 + i * 0.25, (it.at ?? a) + 1.2 + i * 0.25));
    const ry = y + 150 + rowH * (i + 0.5), len = it.value * scale * gk, col = it.value < 0 ? C.iceDeep : C.hot;
    g.fillStyle = col; rr(g, Math.min(cx, cx + len), ry - 20, Math.abs(len), 40, 6); g.fill();
    text(g, it.label, x + 40, ry + 11, { w: 600, px: 30, alpha: Math.max(0.25, gk) });
    const vt = (it.value > 0 ? '+' : '') + it.value.toFixed(it.dec ?? 2);
    text(g, vt, cx + len + (it.value < 0 ? -14 : 14), ry + 12, { w: 800, px: 32, align: it.value < 0 ? 'right' : 'left', alpha: gk, color: col === C.iceDeep ? C.ice : C.hot });
  });
  text(g, o.unit, x + w - 40, y + 60, { w: 400, px: 24, align: 'right', color: C.muted });
  g.restore();
}

// ---------------------------------------------------------------- thermometer whose reading moves between two values
export function thermo(g, t, a, b, o) {
  const k = vis(t, a, b, 0.6, 0.6); if (k <= 0) return;
  const { x, y, h } = o, p = ease.io(seg(t, o.ta, o.tb)), v = lerp(o.from, o.to, p);
  const frac = v2 => (v2 - o.min) / (o.max - o.min);
  g.save(); g.globalAlpha = k;
  panel(g, x - 70, y - 40, 300, h + 170, 1, 24);
  const tx = x + 10, tw = 34;
  rr(g, tx, y, tw, h, 17); g.fillStyle = 'rgba(255,255,255,0.12)'; g.fill(); g.strokeStyle = 'rgba(255,255,255,0.4)'; g.lineWidth = 2; g.stroke();
  g.beginPath(); g.arc(tx + tw / 2, y + h + 34, 40, 0, Math.PI * 2); g.fillStyle = o.color || C.ice; g.fill();
  const lh = h * clamp(frac(v)); g.fillStyle = o.color || C.ice; rr(g, tx + 8, y + h - lh, tw - 16, lh + 20, 9); g.fill();
  for (let s = o.min; s <= o.max; s += o.step) { const yy = y + h - h * frac(s); g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(tx + tw + 8, yy - 1, 16, 2); text(g, s + '°', tx + tw + 32, yy + 9, { w: 400, px: 24, color: C.muted, shadow: false }); }
  text(g, v.toFixed(1) + '°C', x + 80, y + h + 120, { w: 800, px: 58, align: 'center', color: o.color || C.ice });
  g.restore();
}

// ---------------------------------------------------------------- label pinned to a screen point (from a 3D projection)
export function pin(g, k, x, y, s, { dx = 60, dy = -70, color = C.text, px = 30 } = {}) {
  if (k <= 0) return;
  g.save(); g.globalAlpha = k;
  g.beginPath(); g.arc(x, y, 7, 0, Math.PI * 2); g.fillStyle = color; g.fill();
  g.beginPath(); g.arc(x, y, 14 + 6 * Math.sin(k * 6), 0, Math.PI * 2); g.strokeStyle = color; g.lineWidth = 2; g.globalAlpha = k * 0.5; g.stroke(); g.globalAlpha = k;
  g.beginPath(); g.moveTo(x, y); g.lineTo(x + dx * 0.6, y + dy); g.lineTo(x + dx, y + dy); g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 2; g.stroke();
  g.font = font(700, px); const tw = g.measureText(s).width;
  const bx = dx >= 0 ? x + dx + 8 : x + dx - tw - 28;
  rr(g, bx, y + dy - px * 0.85, tw + 20, px * 1.5, 8); g.fillStyle = 'rgba(8,14,24,0.7)'; g.fill();
  text(g, s, bx + 10, y + dy + px * 0.35, { w: 700, px, color, shadow: false });
  g.restore();
}

// ---------------------------------------------------------------- fog day/night diagram
export function fogDiagram(g, t, a, b, tNight) {
  const k = vis(t, a, b, 0.6, 0.6); if (k <= 0) return;
  g.save(); g.globalAlpha = k;
  const pw = 760, ph = 520, py = 150;
  [[180, 'दिन', a], [W - 180 - pw, 'रात', tNight]].forEach(([px, name, at], idx) => {
    const kk = ease.out(seg(t, at, at + 0.8)); if (kk <= 0) return;
    g.save(); g.globalAlpha = k * kk;
    panel(g, px, py, pw, ph, 1, 22);
    text(g, name, px + 36, py + 64, { w: 800, px: 44, color: idx ? C.ice : C.warm });
    const ground = py + ph - 70, fogY = py + 250;
    g.fillStyle = '#3c4a3f'; g.fillRect(px + 30, ground, pw - 60, 40);
    const fg = g.createLinearGradient(0, fogY - 40, 0, fogY + 70); fg.addColorStop(0, 'rgba(220,228,236,0)'); fg.addColorStop(0.4, 'rgba(220,228,236,0.75)'); fg.addColorStop(1, 'rgba(220,228,236,0.35)');
    g.fillStyle = fg; g.fillRect(px + 30, fogY - 40, pw - 60, 160);
    text(g, 'कोहरे की परत', px + pw - 50, fogY + 10, { w: 600, px: 26, align: 'right', color: '#1d2733', shadow: false });
    const ph2 = (t * 0.9) % 1;
    if (!idx) { // sun rays come down and bounce off the fog
      g.beginPath(); g.arc(px + 150, py + 130, 38, 0, Math.PI * 2); g.fillStyle = C.warm; g.fill();
      for (let i = 0; i < 4; i++) {
        const sx = px + 210 + i * 120, ex = sx + 70; g.strokeStyle = C.warm; g.lineWidth = 5; g.globalAlpha = k * kk;
        g.beginPath(); g.moveTo(sx, py + 150); g.lineTo(ex, fogY - 30); g.lineTo(ex + 70, py + 150 + 30); g.stroke();
        g.beginPath(); g.arc(lerp(sx, ex, ph2), lerp(py + 150, fogY - 30, ph2), 7, 0, Math.PI * 2); g.fillStyle = '#fff3c4'; g.fill();
      }
      text(g, 'धूप ऊपर ही लौट जाती है → ठंडा दिन', px + pw / 2, ground + 30, { w: 600, px: 30, align: 'center', base: 'middle', color: C.text });
    } else { // heat from the ground goes up and is sent back down
      g.beginPath(); g.arc(px + 150, py + 130, 30, 0, Math.PI * 2); g.fillStyle = '#dfe7f0'; g.fill();
      g.beginPath(); g.arc(px + 164, py + 122, 28, 0, Math.PI * 2); g.fillStyle = 'rgba(20,28,40,1)'; g.fill();
      for (let i = 0; i < 4; i++) {
        const sx = px + 200 + i * 130; g.strokeStyle = C.hot; g.lineWidth = 5;
        g.beginPath(); for (let s = 0; s <= 1; s += 0.05) { const yy = lerp(ground - 6, fogY + 40, s); const xx = sx + Math.sin(s * 14 + t * 4) * 8; s ? g.lineTo(xx, yy) : g.moveTo(xx, yy); } g.stroke();
        g.beginPath(); g.moveTo(sx + 16, fogY + 50); g.lineTo(sx + 40, ground - 30); g.stroke();
        g.beginPath(); g.moveTo(sx + 40, ground - 30); g.lineTo(sx + 30, ground - 52); g.moveTo(sx + 40, ground - 30); g.lineTo(sx + 50, ground - 50); g.stroke();
      }
      text(g, 'ज़मीन की गर्मी वापस आती है → कम ठंडी रात', px + pw / 2, ground + 30, { w: 600, px: 30, align: 'center', base: 'middle', color: C.text });
    }
    g.restore();
  });
  g.restore();
}

// ---------------------------------------------------------------- recap checklist
export function checklist(g, t, a, b, items, step = 0.9) {
  const k = vis(t, a, b, 0.5, 0.6); if (k <= 0) return;
  g.save(); g.globalAlpha = k;
  const x = 140, y = 250, w = 820, rowH = 112;
  panel(g, x - 40, y - 90, w, rowH * items.length + 130, 1, 22);
  text(g, 'तो सर्दी कम क्यों लगती है?', x, y - 22, { w: 800, px: 44, color: C.ice });
  items.forEach((s, i) => {
    const e = ease.back(seg(t, a + 0.5 + i * step, a + 0.9 + i * step)); if (e <= 0) return;
    const yy = y + 70 + i * rowH;
    g.save(); g.globalAlpha = k * clamp(e);
    g.beginPath(); g.arc(x + 26, yy - 14, 26 * e, 0, Math.PI * 2); g.fillStyle = C.warm; g.fill();
    g.strokeStyle = '#1b1208'; g.lineWidth = 6; g.beginPath(); g.moveTo(x + 13, yy - 14); g.lineTo(x + 23, yy - 4); g.lineTo(x + 40, yy - 26); g.stroke();
    text(g, s, x + 76, yy, { w: 700, px: 44 });
    g.restore();
  });
  g.restore();
}

// ---------------------------------------------------------------- call to action: comment + subscribe
export function cta(g, t, aComment, aSub, b) {
  const k1 = vis(t, aComment, b, 0.5, 0.8), k2 = vis(t, aSub, b, 0.5, 0.8);
  g.save();
  if (k1 > 0) {
    const e = ease.back(seg(t, aComment, aComment + 0.6)); g.globalAlpha = k1;
    const x = W - 760, y = 230;
    g.save(); g.translate(x + 300, y + 90); g.scale(e, e); g.translate(-(x + 300), -(y + 90));
    rr(g, x, y, 600, 180, 30); g.fillStyle = 'rgba(248,250,253,0.96)'; g.fill();
    g.beginPath(); g.moveTo(x + 90, y + 178); g.lineTo(x + 70, y + 240); g.lineTo(x + 150, y + 178); g.fill();
    text(g, 'आपकी सबसे ठंडी सर्दी?', x + 300, y + 80, { w: 800, px: 46, align: 'center', color: '#121a26', shadow: false });
    text(g, 'Comment में बताइए', x + 300, y + 132, { w: 600, px: 32, align: 'center', color: '#3a4656', shadow: false });
    g.restore();
  }
  if (k2 > 0) {
    const e = ease.back(seg(t, aSub, aSub + 0.6)); g.globalAlpha = k2;
    const x = W - 690, y = 560, pulse = 1 + 0.03 * Math.sin(t * 6) * seg(t, aSub + 0.8, aSub + 1.2);
    g.save(); g.translate(x + 230, y + 50); g.scale(e * pulse, e * pulse); g.translate(-(x + 230), -(y + 50));
    rr(g, x, y, 460, 100, 50); g.fillStyle = '#e62117'; g.fill();
    text(g, 'SUBSCRIBE', x + 230, y + 66, { w: 800, px: 46, align: 'center', shadow: false });
    g.restore();
  }
  g.restore();
}

// ---------------------------------------------------------------- old-photo memory frame
export function memoryFrame(g, t, a, b, stamp) {
  const k = vis(t, a, b, 0.9, 0.9); if (k <= 0) return;
  g.save(); g.globalAlpha = k;
  const v = g.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, W * 0.62);
  v.addColorStop(0, 'rgba(60,35,10,0)'); v.addColorStop(1, 'rgba(40,22,6,0.65)'); g.fillStyle = v; g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(250,240,220,0.85)'; g.lineWidth = 26; g.strokeRect(13, 13, W - 26, H - 26);
  // light leak that drifts
  const lx = W * (0.15 + 0.1 * Math.sin(t * 0.3));
  const lg = g.createRadialGradient(lx, H * 0.2, 10, lx, H * 0.2, 520); lg.addColorStop(0, 'rgba(255,170,90,0.28)'); lg.addColorStop(1, 'rgba(255,170,90,0)');
  g.fillStyle = lg; g.fillRect(0, 0, W, H);
  // scratches (fixed per 2-frame step so they flicker like film)
  const f = Math.floor(t * 12); g.strokeStyle = 'rgba(255,250,235,0.25)'; g.lineWidth = 1.5;
  for (let i = 0; i < 3; i++) { const sx = ((f * 73 + i * 541) % 1700) + 110; g.beginPath(); g.moveTo(sx, 40); g.lineTo(sx + ((f + i) % 7) - 3, H - 40); g.stroke(); }
  text(g, stamp, W - 90, H - 80, { w: 700, px: 40, align: 'right', color: 'rgba(255,190,110,0.9)', shadow: false });
  g.restore();
}

// ---------------------------------------------------------------- then / now comparison chips
export function thenNow(g, t, a, b, then, now, nowAt) {
  const k = vis(t, a, b, 0.5, 0.5); if (k <= 0) return;
  g.save(); g.globalAlpha = k;
  [[then, 'तब', C.warm, 0], [now, 'अब', C.ice, 1]].forEach(([items, head, col, i]) => {
    const at = i ? nowAt : a, e = ease.out(seg(t, at, at + 0.8)); if (e <= 0) return;
    const x = i ? W - 660 : 120, y = 180;
    g.save(); g.globalAlpha = k * e;
    panel(g, x, y, 540, 110 + items.length * 70, 1, 20);
    text(g, head, x + 36, y + 70, { w: 800, px: 50, color: col });
    items.forEach((s, j) => text(g, '• ' + s, x + 40, y + 140 + j * 70, { w: 600, px: 36 }));
    g.restore();
  });
  g.restore();
}

// ---------------------------------------------------------------- a big centred word or question
export function bigText(g, t, a, b, s, { y = H * 0.45, px = 120, color = C.text, sub, scrim = 0 } = {}) {
  const k = vis(t, a, b, 0.5, 0.5); if (k <= 0) return;
  const e = ease.out(seg(t, a, a + 0.9));
  g.save(); g.globalAlpha = k;
  if (scrim) { // soft dark pool behind the words, for bright backgrounds
    g.save(); g.translate(W / 2, y); g.scale(1, 0.42); const rg = g.createRadialGradient(0, 0, 0, 0, 0, 760);
    rg.addColorStop(0, `rgba(6,14,24,${scrim})`); rg.addColorStop(0.55, `rgba(6,14,24,${scrim * 0.6})`); rg.addColorStop(1, 'rgba(6,14,24,0)');
    g.fillStyle = rg; g.fillRect(-760, -760, 1520, 1520); g.restore();
  }
  text(g, s, W / 2, y + (1 - e) * 30, { w: 800, px, align: 'center', color });
  if (sub) text(g, sub, W / 2, y + px * 0.75, { w: 500, px: 36, align: 'center', color: C.muted });
  g.restore();
}
// ---------------------------------------------------------------- row of chips (e.g. data sources)
export function chips(g, t, a, b, items, y = H * 0.36) {
  const k = vis(t, a, b, 0.5, 0.5); if (k <= 0) return;
  g.save(); g.font = font(700, 40);
  const ws = items.map(s => g.measureText(s).width + 70), total = ws.reduce((x, w) => x + w, 0) + 30 * (items.length - 1);
  let x = W / 2 - total / 2;
  items.forEach((s, i) => {
    const e = ease.back(seg(t, a + i * 0.35, a + 0.5 + i * 0.35)); if (e <= 0) { x += ws[i] + 30; return; }
    g.save(); g.globalAlpha = k * clamp(e); g.translate(x + ws[i] / 2, y); g.scale(e, e);
    rr(g, -ws[i] / 2, -42, ws[i], 84, 42); g.fillStyle = 'rgba(12,24,40,0.8)'; g.fill(); g.strokeStyle = C.ice; g.lineWidth = 2; g.stroke();
    text(g, s, 0, 14, { w: 700, px: 40, align: 'center', shadow: false });
    g.restore(); x += ws[i] + 30;
  });
  g.restore();
}

// ---------------------------------------------------------------- cinematic letterbox for the story scenes (as in the user's GPS documentary)
export function letterbox(g, k, bar = 84) {
  if (k <= 0) return;
  const h = bar * ease.io(k);
  g.save(); g.fillStyle = '#000'; g.fillRect(0, 0, W, h); g.fillRect(0, H - h, W, h); g.restore();
}

// ---------------------------------------------------------------- YouTube end screen: two 16:9 video slots + a round subscribe slot
// The empty frames mark where YouTube's end-screen elements go (add them in YouTube Studio for the last 14 s).
export function endScreen(g, t, a, b, handle) {
  const k = vis(t, a, b + 1, 1.0, 0.1); if (k <= 0) return;
  g.save(); g.globalAlpha = k;
  const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, 'rgba(4,8,16,0.72)'); bg.addColorStop(1, 'rgba(4,8,16,0.86)');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  const e = i => ease.back(seg(t, a + 0.3 + i * 0.18, a + 0.9 + i * 0.18));
  text(g, 'देखते रहिए', W / 2, 170, { w: 800, px: 64, align: 'center', alpha: e(0) });
  text(g, 'सर्दी, मौसम और विज्ञान की और कहानियाँ', W / 2, 228, { w: 600, px: 32, align: 'center', color: C.muted, alpha: e(0) });
  const vw = 620, vh = 349, vy = 330;
  [[W / 2 - vw - 60, 'अगला वीडियो'], [W / 2 + 60, 'आपके लिए']].forEach(([x, label], i) => {
    const s = e(i + 1); if (s <= 0) return;
    g.save(); g.translate(x + vw / 2, vy + vh / 2); g.scale(s, s); g.translate(-(x + vw / 2), -(vy + vh / 2));
    rr(g, x, vy, vw, vh, 22); g.fillStyle = 'rgba(255,255,255,0.06)'; g.fill();
    g.setLineDash([14, 10]); g.lineWidth = 3; g.strokeStyle = 'rgba(143,211,255,0.75)'; g.stroke(); g.setLineDash([]);
    g.beginPath(); g.moveTo(x + vw / 2 - 26, vy + vh / 2 - 34); g.lineTo(x + vw / 2 + 36, vy + vh / 2); g.lineTo(x + vw / 2 - 26, vy + vh / 2 + 34); g.closePath();
    g.fillStyle = 'rgba(255,255,255,0.8)'; g.fill();
    text(g, label, x + vw / 2, vy + vh + 52, { w: 700, px: 36, align: 'center' });
    g.restore();
  });
  const s = e(3), cx = W / 2, cy = 860, r = 92, pulse = 1 + 0.035 * Math.sin(t * 5);
  if (s > 0) {
    g.save(); g.translate(cx, cy); g.scale(s * pulse, s * pulse);
    g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fillStyle = 'rgba(255,255,255,0.08)'; g.fill(); g.lineWidth = 4; g.strokeStyle = '#e62117'; g.stroke();
    rr(g, -88, r + 22, 176, 50, 25); g.fillStyle = '#e62117'; g.fill();
    text(g, 'SUBSCRIBE', 0, r + 57, { w: 800, px: 26, align: 'center', shadow: false });
    g.strokeStyle = C.text; g.lineWidth = 6; g.lineCap = 'round'; // snowflake
    for (let i = 0; i < 6; i++) { g.save(); g.rotate(i * Math.PI / 3); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -48); g.moveTo(0, -30); g.lineTo(-13, -42); g.moveTo(0, -30); g.lineTo(13, -42); g.stroke(); g.restore(); }
    g.restore();
  }
  if (handle) text(g, handle, W - 60, H - 46, { w: 600, px: 28, align: 'right', color: C.muted, alpha: e(4) });
  g.restore();
}
