// Bigger UI mockups built on kit.js: Claude Code session, NLE timeline, browser/Remotion Studio,
// file explorer, step cards, kinetic headlines.
import { W, H, TAU, C, clamp, lerp, seg, ease, E, text, font, wrap, typed, rr, glass, win, pill, icon, spark, room, drawWave, wavePath, hexA, env } from './kit.js';

// ---------------------------------------------------------------- kinetic headline
// words rise in one by one; words wrapped in *stars* get the accent colour.
export function headline(g, s, x, y, t, at, o = {}) {
  const size = o.size || 96, gap = o.stagger ?? 0.09, words = s.split(' ');
  font(g, o.w || 800, size, o.fam || 'title');
  const clean = words.map(w => w.replace(/\*/g, ''));
  const sp = g.measureText(' ').width, widths = clean.map(w => g.measureText(w).width);
  const total = widths.reduce((a, b) => a + b, 0) + sp * (words.length - 1);
  let xx = o.align === 'left' ? x : x - total / 2;
  const out = o.out != null ? 1 - seg(t, o.out, o.out + 0.35) : 1;
  words.forEach((w, i) => {
    const k = E(t, at + i * gap, 0.55, 'out');
    if (k > 0 && out > 0) {
      g.save(); g.globalAlpha = k * out;
      const acc = w.includes('*');
      if (k < 1) g.filter = `blur(${((1 - k) * 8).toFixed(1)}px)`;
      text(g, clean[i], xx, y + (1 - k) * size * 0.45, { w: o.w || 800, size, fam: o.fam || 'title', color: acc ? (o.acc || C.claude) : (o.color || C.ink), base: 'alphabetic', shadow: acc && o.glow !== false ? hexA(o.acc || C.claude, 0.55) : null, blur: 30 });
      g.restore();
    }
    xx += widths[i] + sp;
  });
  return total;
}
export function kicker(g, s, x, y, t, at, o = {}) { // small caps label above a headline
  const k = E(t, at, 0.5);
  if (k <= 0) return;
  g.save(); g.globalAlpha = k;
  text(g, s, x + (o.align === 'center' ? 0 : (1 - k) * -20), y, { w: 700, size: o.size || 24, color: o.color || C.claude2, align: o.align || 'left', ls: 5 });
  g.restore();
}

// ---------------------------------------------------------------- Claude Code session
// prompt typed into the input box, then the agent's steps tick off.
// steps: [{at, text, done}] ; o.prompt, o.pAt, o.pCps, o.reply
export function claudeCode(g, x, y, w, h, t, o = {}) {
  win(g, x, y, w, h, o.title || 'claude  ~/my-video', { glow: o.glow, glowA: o.glowA, icon: 'terminal' }, (bx, by, bw, bh) => {
    const pad = 30; let cy = by + 26;
    // welcome box
    if (o.welcome !== false) {
      g.save(); rr(g, bx + pad, cy, bw - pad * 2, 86, 12); g.strokeStyle = hexA(C.claude, 0.85); g.lineWidth = 2; g.stroke(); g.restore();
      spark(g, bx + pad + 40, cy + 43, 17, C.claude, t * 0.4);
      text(g, 'Welcome to Claude Code', bx + pad + 76, cy + 32, { fam: 'mono', w: 700, size: 22, color: C.ink });
      text(g, o.cwd || 'cwd: ~/my-video', bx + pad + 76, cy + 60, { fam: 'mono', w: 500, size: 18, color: C.mute });
      cy += 116;
    }
    // prompt box
    const size = o.pSize || 22, lh = size * 1.5;
    font(g, 500, size, 'mono');
    const full = o.prompt || '', shown = o.pAt != null ? typed(full, t, o.pAt, o.pCps || 30) : full;
    const lines = wrap(g, full, bw - pad * 2 - 70);
    const boxH = Math.max(1, lines.length) * lh + 30;
    g.save(); rr(g, bx + pad, cy, bw - pad * 2, boxH, 10); g.fillStyle = 'rgba(255,255,255,0.03)'; g.fill(); g.strokeStyle = 'rgba(255,255,255,0.18)'; g.lineWidth = 1.5; g.stroke(); g.restore();
    text(g, '>', bx + pad + 20, cy + 15 + lh / 2, { fam: 'mono', w: 700, size, color: C.claude });
    let left = shown.length, last = null;
    lines.forEach((ln, i) => {
      const s = ln.slice(0, Math.max(0, left)); left -= ln.length + 1;
      if (!s) return;
      text(g, s, bx + pad + 52, cy + 15 + lh / 2 + i * lh, { fam: 'mono', w: 500, size, color: C.ink });
      font(g, 500, size, 'mono'); last = { x: bx + pad + 52 + g.measureText(s).width, y: cy + 15 + lh / 2 + i * lh };
    });
    if (!last) last = { x: bx + pad + 52, y: cy + 15 + lh / 2 };
    if (shown.length < full.length || Math.floor(t * 2) % 2 === 0) { g.fillStyle = C.ink; g.fillRect(last.x + 2, last.y - size * 0.55, size * 0.55, size * 1.1); }
    cy += boxH + 26;
    // agent steps
    (o.steps || []).forEach(st => {
      if (t < st.at) return;
      const k = E(t, st.at, 0.35);
      g.save(); g.globalAlpha = k;
      const done = st.done != null && t >= st.done;
      const sz = st.size || 21;
      if (st.kind === 'say') {
        g.fillStyle = C.ink; g.beginPath(); g.arc(bx + pad + 10, cy + 12, 5.5, 0, TAU); g.fill();
        text(g, st.text, bx + pad + 30, cy + 12, { fam: 'mono', w: 500, size: sz, color: C.ink });
      } else {
        const col = done ? C.green : C.claude;
        g.fillStyle = col; g.beginPath(); g.arc(bx + pad + 10, cy + 12, 5.5, 0, TAU); g.fill();
        text(g, st.text, bx + pad + 30, cy + 12, { fam: 'mono', w: 600, size: sz, color: C.ink });
        if (st.sub) text(g, '└ ' + (done ? st.sub : 'running…'), bx + pad + 30, cy + 12 + sz * 1.35, { fam: 'mono', w: 500, size: sz - 3, color: done ? C.dim : C.mute });
        if (!done) { // spinner
          const a = t * 6; g.strokeStyle = C.claude; g.lineWidth = 3; g.beginPath(); g.arc(bx + bw - pad - 20, cy + 12, 9, a, a + 4.2); g.stroke();
        } else icon(g, 'check', bx + bw - pad - 20, cy + 12, 22, C.green, 3);
      }
      g.restore();
      cy += st.sub ? sz * 2.9 : sz * 2.0;
    });
  });
}

// ---------------------------------------------------------------- NLE timeline
// tracks: [{label, color, clips: [[a, b, label?, state?]]}] in 0..1 of the visible range; wave: bars
export function timelineUI(g, x, y, w, h, t, o = {}) {
  win(g, x, y, w, h, o.title || 'Timeline — Sequence 01', { glow: o.glow, glowA: o.glowA, icon: 'film' }, (bx, by, bw, bh) => {
    const lw = 84, rx = bx + lw, rw = bw - lw - 20;
    g.fillStyle = 'rgba(255,255,255,0.03)'; g.fillRect(bx, by, lw, bh);
    // ruler
    g.fillStyle = 'rgba(255,255,255,0.04)'; g.fillRect(rx, by, rw, 34);
    const ticks = o.ticks || 10;
    for (let i = 0; i <= ticks * 4; i++) {
      const xx = rx + (i / (ticks * 4)) * rw, major = i % 4 === 0;
      g.fillStyle = major ? 'rgba(255,255,255,0.35)' : 'rgba(255,255,255,0.14)'; g.fillRect(xx, by + (major ? 12 : 22), 1.5, major ? 22 : 12);
      if (major && o.tc) text(g, o.tc(i / (ticks * 4)), xx + 6, by + 14, { fam: 'mono', w: 500, size: 13, color: C.mute });
    }
    const tracks = o.tracks || [], th = (bh - 60) / Math.max(1, tracks.length);
    tracks.forEach((tr, k) => {
      const ty = by + 44 + k * th;
      text(g, tr.label, bx + lw / 2, ty + th / 2, { fam: 'mono', w: 700, size: 16, color: C.dim, align: 'center' });
      g.fillStyle = 'rgba(255,255,255,0.025)'; g.fillRect(rx, ty + 4, rw, th - 8);
      (tr.clips || []).forEach(([a, b, lab, st]) => {
        const cx = rx + a * rw, cw = Math.max(2, (b - a) * rw);
        const col = st === 'cut' ? C.red : st === 'off' ? '#3a3f50' : (tr.color || C.blue);
        g.save(); rr(g, cx + 1, ty + 6, cw - 2, th - 12, 6);
        g.fillStyle = hexA(col, st === 'off' ? 0.55 : 0.32); g.fill(); g.strokeStyle = hexA(col, st === 'off' ? 0.5 : 0.95); g.lineWidth = 1.5; g.stroke();
        g.clip();
        if (tr.wave) drawWave(g, cx + 4, ty + 10, cw - 8, th - 20, tr.wave.slice(Math.floor(a * tr.wave.length), Math.ceil(b * tr.wave.length)), { color: hexA(st === 'off' ? '#8890a4' : col, 0.95) });
        if (lab && cw > 60) text(g, lab, cx + 10, ty + 20, { w: 600, size: 14, color: st === 'off' ? C.mute : C.ink });
        if (st === 'off') icon(g, 'eye-off', cx + cw - 18, ty + 20, 16, C.mute);
        g.restore();
      });
    });
    if (o.marks) o.marks.forEach(([a, b, col]) => { g.fillStyle = hexA(col || C.red, 0.18); g.fillRect(rx + a * rw, by + 40, (b - a) * rw, bh - 50); });
    if (o.playhead != null) {
      const px = rx + o.playhead * rw;
      g.fillStyle = C.claude; g.fillRect(px - 1, by + 4, 2.5, bh - 8);
      g.beginPath(); g.moveTo(px - 9, by + 4); g.lineTo(px + 10, by + 4); g.lineTo(px, by + 16); g.fill();
    }
  });
}

// ---------------------------------------------------------------- browser + Remotion Studio
export function browser(g, x, y, w, h, url, o = {}, body) {
  win(g, x, y, w, h, '', { glow: o.glow, glowA: o.glowA }, (bx, by, bw, bh) => {
    rr(g, bx + 140, by - 38, bw - 280, 30, 15); g.fillStyle = 'rgba(255,255,255,0.06)'; g.fill();
    icon(g, 'lock', bx + 166, by - 23, 14, C.mute);
    text(g, url, bx + 186, by - 23, { w: 500, size: 16, color: C.dim });
    body && body(bx, by, bw, bh);
  });
}
export function remotionStudio(g, x, y, w, h, t, o = {}) {
  browser(g, x, y, w, h, 'localhost:3000  —  Remotion Studio', o, (bx, by, bw, bh) => {
    // left: compositions; centre: preview; bottom: timeline
    g.fillStyle = 'rgba(255,255,255,0.03)'; g.fillRect(bx, by, 240, bh);
    text(g, 'COMPOSITIONS', bx + 22, by + 30, { w: 700, size: 13, color: C.mute, ls: 2 });
    ['MainVideo', 'TitleCard', 'Captions'].forEach((n, i) => {
      if (i === 0) { rr(g, bx + 12, by + 48 + i * 40, 216, 34, 8); g.fillStyle = hexA(C.blue, 0.25); g.fill(); }
      icon(g, 'film', bx + 32, by + 65 + i * 40, 16, i === 0 ? C.ink : C.dim);
      text(g, n, bx + 50, by + 65 + i * 40, { w: 600, size: 16, color: i === 0 ? C.ink : C.dim });
    });
    const tlH = 120, pw = bw - 280, ph = bh - tlH - 40;
    const vw = Math.min(pw - 20, ph * 16 / 9), vh = vw * 9 / 16, vx = bx + 260 + (pw - vw) / 2, vy = by + 16 + (ph - vh) / 2;
    g.fillStyle = '#000'; g.fillRect(vx - 2, vy - 2, vw + 4, vh + 4);
    if (o.preview) o.preview(vx, vy, vw, vh);
    // timeline
    const ty = by + bh - tlH;
    g.fillStyle = 'rgba(255,255,255,0.035)'; g.fillRect(bx + 240, ty, bw - 240, tlH);
    const p = o.playhead ?? ((t * 0.08) % 1);
    icon(g, 'play', bx + 270, ty + 26, 18, C.ink);
    text(g, o.frameLabel || `${String(Math.floor(p * 1800)).padStart(4, '0')} / 1800  ·  30 fps`, bx + 300, ty + 26, { fam: 'mono', w: 600, size: 15, color: C.dim });
    [[0, 0.2, C.violet, 'TitleCard'], [0.18, 1, C.blue, 'clean.mp4'], [0.05, 0.97, C.yellow, 'Captions']].forEach(([a, b, col, lab], i) => {
      const xx = bx + 270 + a * (bw - 300), ww = (b - a) * (bw - 300), yy = ty + 48 + i * 22;
      rr(g, xx, yy, ww, 18, 5); g.fillStyle = hexA(col, 0.35); g.fill();
      text(g, lab, xx + 8, yy + 9, { w: 600, size: 12, color: C.ink });
    });
    g.fillStyle = C.claude; g.fillRect(bx + 270 + p * (bw - 300), ty + 40, 2, tlH - 44);
  });
}

// ---------------------------------------------------------------- file explorer
// items: [{name, icon, depth, at, hi}]
export function files(g, x, y, w, h, t, items, o = {}) {
  win(g, x, y, w, h, o.title || 'my-video', { icon: 'folder', glow: o.glow }, (bx, by, bw, bh) => {
    let cy = by + 34;
    items.forEach(it => {
      if (it.at != null && t < it.at) return;
      const k = it.at != null ? E(t, it.at, 0.4, 'back') : 1;
      const xx = bx + 30 + (it.depth || 0) * 34;
      g.save(); g.globalAlpha = clamp(k);
      if (it.hi && t >= (it.hiAt ?? 0)) { rr(g, bx + 14, cy - 22, bw - 28, 44, 10); g.fillStyle = hexA(it.hi, 0.18); g.fill(); g.strokeStyle = hexA(it.hi, 0.6); g.lineWidth = 1.5; g.stroke(); }
      g.translate(xx, cy); g.scale(0.85 + 0.15 * k, 0.85 + 0.15 * k);
      icon(g, it.icon || 'file', 12, 0, 24, it.color || (it.icon === 'folder' ? C.yellow : C.dim));
      text(g, it.name, 40, 0, { fam: 'mono', w: 600, size: o.size || 22, color: C.ink });
      g.restore();
      cy += o.row || 52;
    });
  });
}

// ---------------------------------------------------------------- cards
export function card(g, x, y, w, h, o = {}) {
  const act = o.active ?? 1;
  glass(g, x, y, w, h, { r: 24, fill: 'rgba(20,23,36,0.9)', glow: act > 0.01 ? hexA(o.accent || C.claude, 0.9) : null, glowA: act, stroke: o.stroke });
  g.save(); g.globalAlpha = o.dimmed ? 0.45 : 1;
  if (o.num != null) {
    rr(g, x + 28, y + 28, 64, 64, 18); g.fillStyle = hexA(o.accent || C.claude, 0.18); g.fill();
    text(g, String(o.num), x + 60, y + 61, { w: 800, size: 32, fam: 'title', color: o.accent || C.claude, align: 'center' });
  }
  if (o.icon) icon(g, o.icon, x + w - 58, y + 60, 34, o.accent || C.claude);
  const tx = x + 30;
  if (o.title) {
    font(g, 700, o.tSize || 34, 'title');
    wrap(g, o.title, w - 60).forEach((ln, i) => text(g, ln, tx, y + (o.num != null ? 140 : 60) + i * (o.tSize || 34) * 1.18, { w: 700, size: o.tSize || 34, fam: 'title', color: C.ink }));
  }
  if (o.sub) {
    font(g, 500, o.sSize || 22);
    const base = y + (o.num != null ? 140 : 60) + (o.titleLines || 1) * (o.tSize || 34) * 1.18 + 14;
    wrap(g, o.sub, w - 60).forEach((ln, i) => text(g, ln, tx, base + i * (o.sSize || 22) * 1.45, { w: 500, size: o.sSize || 22, color: C.dim }));
  }
  g.restore();
}

// ---------------------------------------------------------------- video player with the creator
// o.captions: [{w, a, b}] words, o.zoom, o.lower: {at, name, sub}, o.inset: fn, o.title
export function player(g, x, y, w, h, t, o = {}) {
  glass(g, x - 8, y - 8, w + 16, h + 16 + (o.controls === false ? 0 : 46), { r: 22, fill: '#0b0d14', glow: o.glow, glowA: o.glowA });
  room(g, x, y, w, h, t, { zoom: o.zoom || 1, mood: o.mood, talk: o.talk, neon: o.neon, px: o.px, ps: o.ps });
  g.save(); rr(g, x, y, w, h, 14); g.clip();
  if (o.inset) o.inset(x, y, w, h);
  if (o.lower) lowerThird(g, x, y, w, h, t, o.lower);
  if (o.captions) captions(g, x, y, w, h, t, o.captions, o.capStyle || {});
  if (o.cover) o.cover(x, y, w, h);
  g.restore();
  if (o.controls !== false) {
    const cy = y + h + 26, p = o.progress ?? ((t * 0.05) % 1);
    icon(g, o.paused ? 'play' : 'pause', x + 22, cy, 18, C.ink);
    rr(g, x + 50, cy - 3, w - 180, 6, 3); g.fillStyle = 'rgba(255,255,255,0.15)'; g.fill();
    rr(g, x + 50, cy - 3, (w - 180) * p, 6, 3); g.fillStyle = C.red; g.fill();
    text(g, o.tc || '00:42 / 10:00', x + w - 12, cy, { fam: 'mono', w: 500, size: 15, color: C.dim, align: 'right' });
  }
}
export function lowerThird(g, x, y, w, h, t, L) {
  const k = E(t, L.at, 0.6), out = L.out ? 1 - E(t, L.out, 0.4) : 1;
  if (k <= 0 || out <= 0) return;
  const s = h / 600, bw = 360 * s, bx = x + 30 * s - (1 - k) * 60 * s, by = y + h - 140 * s;
  g.save(); g.globalAlpha = out;
  g.beginPath(); g.rect(x + 30 * s, by - 10 * s, bw * k + 10, 100 * s); g.clip();
  rr(g, bx, by, bw, 64 * s, 8 * s); g.fillStyle = 'rgba(10,12,20,0.88)'; g.fill();
  g.fillStyle = C.claude; g.fillRect(bx, by, 7 * s, 64 * s);
  text(g, L.name, bx + 22 * s, by + 22 * s, { w: 800, size: 22 * s, fam: 'title', color: C.ink });
  text(g, L.sub, bx + 22 * s, by + 46 * s, { w: 600, size: 15 * s, color: C.claude2 });
  g.restore();
}
// word-by-word captions, current word highlighted + bounce
export function captions(g, x, y, w, h, t, words, st = {}) {
  const s = h / 600, size = (st.size || 34) * s, yy = y + h - (st.lift ?? 96) * s;
  const cur = words.findIndex(wd => t >= wd.a && t < wd.b);
  const groupStart = Math.max(0, cur < 0 ? -1 : cur - (cur % 3));
  if (cur < 0) return;
  const grp = words.slice(groupStart, groupStart + 3);
  font(g, 900, size, 'title');
  const widths = grp.map(wd => g.measureText(wd.w.toUpperCase()).width), sp = size * 0.55;
  const tot = widths.reduce((a, b) => a + b, 0) + sp * (grp.length - 1);
  let xx = x + w / 2 - tot / 2;
  grp.forEach((wd, i) => {
    const on = groupStart + i === cur, k = on ? ease.back(seg(t, wd.a, wd.a + 0.18)) : 0;
    g.save(); g.translate(xx + widths[i] / 2, yy); g.scale(1 + 0.08 * k, 1 + 0.08 * k);
    if (st.shadow) { g.shadowColor = 'rgba(0,0,0,0.85)'; g.shadowBlur = 14 * s; g.shadowOffsetY = 4 * s; }
    g.lineWidth = 7 * s; g.strokeStyle = 'rgba(0,0,0,0.85)'; g.lineJoin = 'round'; font(g, 900, size, 'title'); g.textAlign = 'center'; g.textBaseline = 'middle';
    g.strokeText(wd.w.toUpperCase(), 0, 0);
    g.fillStyle = on ? (st.hi || C.yellow) : '#ffffff'; g.fillText(wd.w.toUpperCase(), 0, 0);
    g.restore();
    xx += widths[i] + sp;
  });
}
// split a phrase into timed words between a and b
export function words(s, a, b) {
  const ws = s.split(' '), d = (b - a) / ws.length;
  return ws.map((w, i) => ({ w, a: a + i * d, b: a + (i + 1) * d }));
}

// ---------------------------------------------------------------- misc
export function arrow(g, x1, y1, x2, y2, k = 1, col = C.claude, o = {}) {
  if (k <= 0) return;
  const x = lerp(x1, x2, k), y = lerp(y1, y2, k);
  g.save(); g.strokeStyle = col; g.fillStyle = col; g.lineWidth = o.lw || 4; g.lineCap = 'round';
  if (o.dash) g.setLineDash(o.dash);
  g.beginPath(); g.moveTo(x1, y1); g.lineTo(x, y); g.stroke(); g.setLineDash([]);
  const a = Math.atan2(y2 - y1, x2 - x1);
  g.beginPath(); g.moveTo(x + Math.cos(a) * 6, y + Math.sin(a) * 6); g.lineTo(x - Math.cos(a - 0.5) * 18, y - Math.sin(a - 0.5) * 18); g.lineTo(x - Math.cos(a + 0.5) * 18, y - Math.sin(a + 0.5) * 18); g.fill();
  g.restore();
}
export function stamp(g, s, x, y, t, at, col = C.red, rot = -0.12) {
  const k = seg(t, at, at + 0.25);
  if (k <= 0) return;
  const sc = lerp(2.2, 1, ease.out(k));
  g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc); g.globalAlpha = k;
  font(g, 900, 64, 'title'); const tw = g.measureText(s).width;
  rr(g, -tw / 2 - 30, -50, tw + 60, 100, 14); g.lineWidth = 7; g.strokeStyle = col; g.stroke();
  text(g, s, 0, 4, { w: 900, size: 64, fam: 'title', color: col, align: 'center' });
  g.restore();
}
export function meter(g, x, y, w, h, v, o = {}) { // vertical level meter, v 0..1
  rr(g, x, y, w, h, w / 2); g.fillStyle = 'rgba(255,255,255,0.07)'; g.fill();
  const n = 18;
  for (let i = 0; i < n; i++) {
    const on = i / n < v, yy = y + h - (i + 1) * (h / n);
    g.fillStyle = on ? (i > n * 0.8 ? C.red : i > n * 0.6 ? C.yellow : (o.color || C.green)) : 'rgba(255,255,255,0.06)';
    rr(g, x + 4, yy + 2, w - 8, h / n - 4, 3); g.fill();
  }
}
export function counter(g, v, x, y, o = {}) {
  text(g, o.fmt ? o.fmt(v) : Math.round(v).toLocaleString('en-IN'), x, y, { w: o.w || 800, size: o.size || 120, fam: 'title', color: o.color || C.ink, align: o.align || 'center', shadow: o.glow, blur: 40 });
}
