// 2D motion-graphics kit for a 16:9 tech explainer. Rule: every pixel is a function of t (no clocks,
// no Math.random, no state between frames), so any frame can be rendered alone, in any order.
export const W = 1920, H = 1080, FPS = 30;
export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const seg = (t, a, b) => clamp((t - a) / (b - a));
export const ease = {
  lin: t => t,
  in: t => t * t * t,
  out: t => 1 - Math.pow(1 - t, 3),
  out5: t => 1 - Math.pow(1 - t, 5),
  io: t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  back: t => { const c = 1.7; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },
  spring: t => 1 - Math.exp(-6 * t) * Math.cos(t * 12),
};
export const E = (t, a, d = 0.5, e = 'out') => ease[e](seg(t, a, a + d)); // eased 0..1 starting at a, lasting d
export function rng(seed = 1) { let s = (Math.floor(Math.abs(seed)) % 2147483646) + 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
const hash = (i, k = 0) => { const s = Math.sin(i * 127.1 + k * 311.7 + 13.13) * 43758.5453; return s - Math.floor(s); };
export function wobble(x, seed = 0) { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return lerp(hash(i, seed), hash(i + 1, seed), u) * 2 - 1; }

// ---------------------------------------------------------------- palette + type
export const C = {
  bg: '#06070c', ink: '#eef1f8', dim: '#a3abc0', mute: '#5f687e', line: 'rgba(255,255,255,0.10)',
  panel: '#10131d', panel2: '#151927',
  claude: '#E3794F', claude2: '#F6A884', blue: '#5B8CFF', violet: '#9C7BFF', green: '#3DDC84',
  yellow: '#FFD43B', red: '#FF5A5F', cyan: '#3CD5F2', pink: '#FF6FB1',
};
const FAM = { title: 'Poppins', ui: 'Inter', mono: 'JBMono' };
export function font(g, w, size, fam = 'ui') { g.font = `${w} ${size}px ${FAM[fam]}, sans-serif`; }
export function text(g, s, x, y, o = {}) {
  font(g, o.w || 600, o.size || 32, o.fam || 'ui');
  g.textAlign = o.align || 'left'; g.textBaseline = o.base || 'middle';
  if (o.ls) g.letterSpacing = o.ls + 'px';
  if (o.shadow) { g.shadowColor = o.shadow; g.shadowBlur = o.blur ?? 24; }
  g.fillStyle = o.color || C.ink; g.fillText(s, x, y);
  g.shadowColor = 'transparent'; g.shadowBlur = 0; if (o.ls) g.letterSpacing = '0px';
}
export const typed = (s, t, at, cps = 24) => s.slice(0, Math.max(0, Math.floor((t - at) * cps)));
export function wrap(g, s, maxW) {
  const out = []; let line = '';
  for (const w of s.split(' ')) {
    const test = line ? line + ' ' + w : w;
    if (g.measureText(test).width > maxW && line) { out.push(line); line = w; } else line = test;
  }
  if (line) out.push(line);
  return out;
}

// ---------------------------------------------------------------- shapes
export function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
export function glass(g, x, y, w, h, o = {}) {
  const r = o.r ?? 22;
  g.save();
  if (o.shadow !== false) { g.shadowColor = 'rgba(0,0,0,0.6)'; g.shadowBlur = 60; g.shadowOffsetY = 26; }
  rr(g, x, y, w, h, r); g.fillStyle = o.fill || 'rgba(20,23,36,0.86)'; g.fill();
  g.shadowColor = 'transparent';
  const gr = g.createLinearGradient(0, y, 0, y + h);
  gr.addColorStop(0, 'rgba(255,255,255,0.075)'); gr.addColorStop(0.35, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fill();
  g.lineWidth = o.lw || 1.5; g.strokeStyle = o.stroke || 'rgba(255,255,255,0.12)'; g.stroke();
  if (o.glow) { g.shadowColor = o.glow; g.shadowBlur = o.glowBlur || 34; g.strokeStyle = o.glow; g.lineWidth = 2.5; g.globalAlpha = o.glowA ?? 1; g.stroke(); }
  g.restore();
}
export function pill(g, s, x, y, o = {}) {
  font(g, o.w || 600, o.size || 22, o.fam || 'ui');
  const tw = g.measureText(s).width, ph = (o.size || 22) * 1.9, pw = tw + (o.size || 22) * 1.6 + (o.icon ? ph * 0.75 : 0);
  const X = o.align === 'center' ? x - pw / 2 : o.align === 'right' ? x - pw : x;
  g.save(); g.globalAlpha *= o.a ?? 1;
  rr(g, X, y - ph / 2, pw, ph, ph / 2);
  g.fillStyle = o.fill || 'rgba(255,255,255,0.07)'; g.fill();
  g.lineWidth = 1.5; g.strokeStyle = o.stroke || 'rgba(255,255,255,0.14)'; g.stroke();
  let tx = X + (o.size || 22) * 0.8;
  if (o.icon) { icon(g, o.icon, tx + ph * 0.28, y, ph * 0.5, o.iconColor || o.color || C.ink); tx += ph * 0.75; }
  text(g, s, tx, y + 1, { w: o.w || 600, size: o.size || 22, fam: o.fam, color: o.color || C.ink });
  g.restore();
  return pw;
}

// ---------------------------------------------------------------- background (shared by every scene)
let DOTS = null;
export function background(g, t, o = {}) {
  g.fillStyle = C.bg; g.fillRect(0, 0, W, H);
  const blobs = o.blobs || [[C.claude, 0.20], [C.violet, 0.16], [C.blue, 0.14]];
  g.save(); g.globalCompositeOperation = 'lighter';
  blobs.forEach(([col, a], i) => {
    const x = W * (0.5 + 0.42 * Math.sin(t * 0.05 + i * 2.1)), y = H * (0.5 + 0.38 * Math.cos(t * 0.04 + i * 1.7));
    const r = 700 + 120 * Math.sin(t * 0.07 + i);
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, hexA(col, a)); gr.addColorStop(1, hexA(col, 0));
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
  });
  g.restore();
  if (!DOTS) {
    DOTS = document.createElement('canvas'); DOTS.width = DOTS.height = 48;
    const d = DOTS.getContext('2d'); d.fillStyle = 'rgba(255,255,255,0.09)'; d.beginPath(); d.arc(24, 24, 1.6, 0, TAU); d.fill();
  }
  g.save(); g.translate(-((t * 6) % 48), -((t * 3) % 48)); g.fillStyle = g.createPattern(DOTS, 'repeat'); g.fillRect(0, 0, W + 96, H + 96); g.restore();
}
export function vignette(g, a = 0.55) {
  const v = g.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, W * 0.72);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, `rgba(0,0,0,${a})`);
  g.fillStyle = v; g.fillRect(0, 0, W, H);
}
export function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

// ---------------------------------------------------------------- windows
export function win(g, x, y, w, h, title, o = {}, body) {
  glass(g, x, y, w, h, { fill: o.fill || C.panel, r: o.r ?? 16, glow: o.glow, glowA: o.glowA });
  g.save(); rr(g, x, y, w, h, o.r ?? 16); g.clip();
  g.fillStyle = 'rgba(255,255,255,0.045)'; g.fillRect(x, y, w, 46);
  g.fillStyle = 'rgba(255,255,255,0.07)'; g.fillRect(x, y + 46, w, 1);
  ['#FF5F57', '#FEBC2E', '#28C840'].forEach((c, i) => { g.beginPath(); g.arc(x + 26 + i * 22, y + 23, 7, 0, TAU); g.fillStyle = c; g.fill(); });
  if (o.icon) { font(g, 500, 17); icon(g, o.icon, x + w / 2 - g.measureText(title).width / 2 - 26, y + 23, 18, C.dim); }
  text(g, title, x + w / 2, y + 24, { w: 500, size: 17, color: C.dim, align: 'center' });
  if (body) { g.save(); g.beginPath(); g.rect(x, y + 47, w, h - 47); g.clip(); body(x, y + 47, w, h - 47); g.restore(); }
  g.restore();
}

// Terminal. lines: [{at, text, kind: cmd|out|ok|err|dim|acc, cps}]; cmd lines are typed after a prompt.
export function terminal(g, x, y, w, h, t, lines, o = {}) {
  win(g, x, y, w, h, o.title || 'Terminal', { ...o, icon: o.icon ?? 'terminal' }, (bx, by, bw, bh) => {
    const size = o.size || 24, lh = size * 1.6, px = bx + 28;
    font(g, 500, size, 'mono');
    const vis = lines.filter(L => t >= L.at);
    const maxRows = Math.floor((bh - 30) / lh), off = Math.max(0, vis.length - maxRows);
    let cy = by + 22 + lh / 2, cur = null;
    vis.slice(off).forEach(L => {
      let xx = px, s = L.text;
      if (L.kind === 'cmd') {
        text(g, o.prompt || '$', xx, cy, { fam: 'mono', w: 700, size, color: C.green }); xx += size * 1.2;
        if (o.cwd) { text(g, o.cwd, xx, cy, { fam: 'mono', w: 600, size, color: C.blue }); font(g, 600, size, 'mono'); xx += g.measureText(o.cwd + ' ').width; }
        s = typed(L.text, t, L.at, L.cps || 26);
      }
      const col = { cmd: C.ink, out: C.dim, ok: C.green, err: C.red, dim: C.mute, acc: C.claude2, yel: C.yellow }[L.kind || 'out'];
      text(g, s, xx, cy, { fam: 'mono', w: L.kind === 'cmd' ? 600 : 500, size, color: col });
      font(g, L.kind === 'cmd' ? 600 : 500, size, 'mono');
      cur = { x: xx + g.measureText(s).width + 4, y: cy, typing: L.kind === 'cmd' && s.length < L.text.length };
      cy += lh;
    });
    if (o.cursor !== false && cur && (cur.typing || Math.floor(t * 2) % 2 === 0)) { g.fillStyle = C.ink; g.fillRect(cur.x, cur.y - size * 0.55, size * 0.55, size * 1.1); }
  });
}

// ---------------------------------------------------------------- icons (vector, centred on x,y, size s)
export function icon(g, name, x, y, s, col = C.ink, lw) {
  g.save(); g.translate(x, y); g.scale(s / 24, s / 24);
  g.strokeStyle = col; g.fillStyle = col; g.lineWidth = lw || 2.2; g.lineCap = 'round'; g.lineJoin = 'round';
  const P = d => g.stroke(new Path2D(d));
  const F_ = d => g.fill(new Path2D(d));
  switch (name) {
    case 'check': P('M-8 0 L-2.5 6 L9 -7'); break;
    case 'cross': P('M-7 -7 L7 7 M7 -7 L-7 7'); break;
    case 'warn': P('M0 -10 L11 9 L-11 9 Z'); P('M0 -3 L0 3'); g.beginPath(); g.arc(0, 6, 1.2, 0, TAU); g.fill(); break;
    case 'folder': P('M-11 -7 L-3 -7 L-1 -4 L11 -4 L11 9 L-11 9 Z'); break;
    case 'file': P('M-7 -10 L3 -10 L8 -5 L8 10 L-7 10 Z M3 -10 L3 -5 L8 -5'); break;
    case 'film': P('M-10 -8 h20 v16 h-20 Z M-6 -8 v16 M6 -8 v16 M-10 -3 h4 M-10 3 h4 M6 -3 h4 M6 3 h4'); break;
    case 'play': F_('M-6 -9 L10 0 L-6 9 Z'); break;
    case 'pause': F_('M-7 -8 h4.5 v16 h-4.5 Z M2.5 -8 h4.5 v16 h-4.5 Z'); break;
    case 'music': P('M-5 7 L-5 -8 L9 -10 L9 5'); g.beginPath(); g.arc(-8, 7, 3.2, 0, TAU); g.arc(6, 5, 3.2, 0, TAU); g.fill(); break;
    case 'mic': P('M-4 -4 a4 4 0 0 1 8 0 v4 a4 4 0 0 1 -8 0 Z M-8 0 a8 8 0 0 0 16 0 M0 8 v4 M-4 12 h8'); break;
    case 'terminal': P('M-11 -8 h22 v16 h-22 Z M-6 -3 L-2 0 L-6 3 M1 4 h5'); break;
    case 'code': P('M-4 -8 L-10 0 L-4 8 M4 -8 L10 0 L4 8'); break;
    case 'bolt': F_('M2 -11 L-7 2 L0 2 L-2 11 L7 -2 L0 -2 Z'); break;
    case 'clock': g.beginPath(); g.arc(0, 0, 10, 0, TAU); g.stroke(); P('M0 -5 L0 0 L4 3'); break;
    case 'cloud': P('M-8 7 a5 5 0 0 1 0 -10 a7 7 0 0 1 13 -2 a5 5 0 0 1 3 12 Z'); break;
    case 'scale': P('M0 -10 v20 M-6 10 h12 M-10 -6 h20 M-10 -6 l-3 8 a3 3 0 0 0 6 0 Z M10 -6 l-3 8 a3 3 0 0 0 6 0 Z'); break;
    case 'eye-off': P('M-11 0 Q0 -11 11 0 Q0 11 -11 0 Z'); g.beginPath(); g.arc(0, 0, 3, 0, TAU); g.stroke(); P('M-10 -9 L10 9'); break;
    case 'cc': P('M-11 -8 h22 v16 h-22 Z'); g.lineWidth = 2; P('M-2 -3 a3.5 3.5 0 1 0 0 6 M8 -3 a3.5 3.5 0 1 0 0 6'); break;
    case 'zoom': g.beginPath(); g.arc(-2, -2, 7, 0, TAU); g.stroke(); P('M3 3 L10 10 M-2 -5 v6 M-5 -2 h6'); break;
    case 'layers': P('M0 -9 L11 -3 L0 3 L-11 -3 Z M-11 2 L0 8 L11 2'); break;
    case 'download': P('M0 -10 v13 M-6 -3 L0 3 L6 -3 M-10 9 h20'); break;
    case 'gear': g.beginPath(); g.arc(0, 0, 4, 0, TAU); g.stroke(); for (let i = 0; i < 8; i++) { const a = i * TAU / 8; g.beginPath(); g.moveTo(Math.cos(a) * 7, Math.sin(a) * 7); g.lineTo(Math.cos(a) * 10, Math.sin(a) * 10); g.stroke(); } g.beginPath(); g.arc(0, 0, 7.5, 0, TAU); g.stroke(); break;
    case 'chat': P('M-10 -8 h20 v13 h-12 l-5 5 v-5 h-3 Z'); break;
    case 'user': g.beginPath(); g.arc(0, -4, 4.5, 0, TAU); g.stroke(); P('M-9 10 a9 8 0 0 1 18 0'); break;
    case 'heart': F_('M0 9 C-14 0 -9 -11 0 -4 C9 -11 14 0 0 9 Z'); break;
    case 'like': P('M-10 -1 h4 v11 h-4 Z M-6 -1 L-1 -10 a2.5 2.5 0 0 1 4 2 L2 -3 h7 a2 2 0 0 1 2 2 l-2 9 a2 2 0 0 1 -2 2 h-13'); break;
    case 'bell': P('M-7 5 v-6 a7 7 0 0 1 14 0 v6 l2 3 h-18 Z M-2 10 a2 2 0 0 0 4 0'); break;
    case 'node': P('M0 -11 L10 -5.5 L10 5.5 L0 11 L-10 5.5 L-10 -5.5 Z'); break;
    case 'wave': for (let i = -4; i <= 4; i++) { const h = [3, 6, 10, 7, 11, 5, 9, 4, 2][i + 4]; P(`M${i * 2.6} ${-h} V${h}`); } break;
    case 'card': P('M-11 -7 h22 v14 h-22 Z M-11 -2 h22'); break;
    case 'lock': P('M-7 -1 h14 v10 h-14 Z M-4 -1 v-4 a4 4 0 0 1 8 0 v4'); break;
    case 'brain': P('M-2 -9 a5 5 0 0 0 -8 4 a5 5 0 0 0 0 8 a5 5 0 0 0 8 5 Z M2 -9 a5 5 0 0 1 8 4 a5 5 0 0 1 0 8 a5 5 0 0 1 -8 5 Z M-2 -9 v22 M2 -9 v22'); break;
    case 'spark': spark(g, 0, 0, 11, col); break;
    case 'rocket': P('M0 -11 C6 -6 6 3 3 7 h-6 C-6 3 -6 -6 0 -11 Z M-3 7 l-2 4 M3 7 l2 4'); g.beginPath(); g.arc(0, -3, 2, 0, TAU); g.stroke(); break;
    case 'speaker': P('M-10 -4 h5 l6 -5 v18 l-6 -5 h-5 Z M5 -4 a6 6 0 0 1 0 8 M8 -8 a11 11 0 0 1 0 16'); break;
    case 'image': P('M-11 -8 h22 v16 h-22 Z M-11 5 L-3 -2 L3 4 L6 1 L11 6'); g.beginPath(); g.arc(5, -3, 2, 0, TAU); g.fill(); break;
    case 'type': P('M-9 -8 h18 M0 -8 v17 M-4 9 h8'); break;
    case 'search': g.beginPath(); g.arc(-2, -2, 7, 0, TAU); g.stroke(); P('M3 3 L10 10'); break;
    case 'plus': P('M0 -9 V9 M-9 0 H9'); break;
    case 'dot': g.beginPath(); g.arc(0, 0, 6, 0, TAU); g.fill(); break;
  }
  g.restore();
}
// Claude-style starburst mark (generic, drawn): rays of uneven length
export function spark(g, x, y, r, col = C.claude, rot = 0) {
  g.save(); g.translate(x, y); g.rotate(rot); g.fillStyle = col;
  const n = 12;
  for (let i = 0; i < n; i++) {
    const a = i * TAU / n, L = r * (i % 2 ? 0.78 : 1), wd = r * 0.17;
    g.save(); g.rotate(a); rr(g, -wd / 2, -L, wd, L, wd / 2); g.fill(); g.restore();
  }
  g.beginPath(); g.arc(0, 0, r * 0.22, 0, TAU); g.fill();
  g.restore();
}

// ---------------------------------------------------------------- perspective tilt
// Draw canvas `src` as a card rotated around its vertical (ry) axis, centred at cx,cy, w x h on screen.
export function tilt(g, src, cx, cy, w, h, ry = 0, o = {}) {
  if (Math.abs(ry) < 0.002) { g.drawImage(src, cx - w / 2, cy - h / 2, w, h); return; }
  const f = o.f || 2400, n = o.strips || 160, sw = src.width / n;
  const X = x => { const z = x * Math.sin(ry); return { x: (x * Math.cos(ry)) * f / (f + z), s: f / (f + z) }; };
  for (let i = 0; i < n; i++) {
    const x0 = -w / 2 + (i / n) * w, x1 = -w / 2 + ((i + 1) / n) * w;
    const a = X(x0), b = X(x1), s = (a.s + b.s) / 2;
    g.drawImage(src, i * sw, 0, sw + 0.5, src.height, cx + a.x, cy - (h / 2) * s, b.x - a.x + 0.6, h * s);
  }
}
const BUFS = {};
export function buffer(name, w = W, h = H) {
  let c = BUFS[name];
  if (!c) { c = BUFS[name] = document.createElement('canvas'); c.width = w; c.height = h; }
  const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height);
  return [c, g];
}

// ---------------------------------------------------------------- VO envelope (lip-sync, meters)
export let ENV = [];
export function setEnv(a) { ENV = a; }
export const env = t => { const i = t * FPS, k = Math.floor(i); const a = ENV[k] || 0, b = ENV[k + 1] || 0; return lerp(a, b, i - k); };

// ---------------------------------------------------------------- the creator (flat illustrated presenter)
// Talks with the narration (mouth from the VO envelope), blinks, nods. mood: 'happy' | 'stressed'.
export function presenter(g, cx, cy, s, t, o = {}) {
  const talk = o.talk === false ? 0 : clamp(env(t) * 1.6);
  const nod = Math.sin(t * 2.1) * 2 + wobble(t * 1.3, 4) * 3;
  g.save(); g.translate(cx, cy + nod * s * 0.2); g.scale(s, s);
  // mic arm + mic
  g.strokeStyle = '#2b2f3d'; g.lineWidth = 7; g.lineCap = 'round';
  g.beginPath(); g.moveTo(-260, 220); g.lineTo(-170, 60); g.lineTo(-95, 85); g.stroke();
  // body (hoodie)
  const hood = o.shirt || '#2a3350';
  g.fillStyle = hood; g.beginPath(); g.moveTo(-190, 260); g.quadraticCurveTo(-175, 95, -60, 80); g.lineTo(60, 80); g.quadraticCurveTo(175, 95, 190, 260); g.closePath(); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.08)'; g.beginPath(); g.moveTo(-60, 80); g.quadraticCurveTo(0, 150, 60, 80); g.quadraticCurveTo(0, 118, -60, 80); g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 3; g.beginPath(); g.moveTo(-20, 105); g.lineTo(-24, 170); g.moveTo(20, 105); g.lineTo(24, 170); g.stroke();
  // neck + head
  const skin = o.skin || '#c98d66', skinD = '#ad7552';
  g.fillStyle = skinD; rr(g, -26, 30, 52, 60, 18); g.fill();
  g.fillStyle = skin; g.beginPath(); g.ellipse(0, -30, 78, 92, 0, 0, TAU); g.fill();
  g.beginPath(); g.ellipse(-78, -22, 13, 20, 0, 0, TAU); g.ellipse(78, -22, 13, 20, 0, 0, TAU); g.fill();
  // beard shadow + hair
  g.fillStyle = '#1d1a1f';
  g.beginPath(); g.moveTo(-80, -50); g.quadraticCurveTo(-88, -130, -20, -128); g.quadraticCurveTo(40, -140, 75, -100); g.quadraticCurveTo(92, -70, 80, -48);
  g.quadraticCurveTo(60, -95, 0, -92); g.quadraticCurveTo(-55, -96, -80, -50); g.fill();
  g.fillStyle = 'rgba(29,26,31,0.35)'; g.beginPath(); g.ellipse(0, 18, 60, 40, 0, 0, Math.PI); g.fill();
  // brows + eyes
  const stressed = o.mood === 'stressed';
  g.strokeStyle = '#1d1a1f'; g.lineWidth = 7;
  for (const sx of [-1, 1]) {
    g.beginPath(); g.moveTo(sx * 18, -52 + (stressed ? -6 : 0)); g.lineTo(sx * 50, -56 + (stressed ? 6 : 0)); g.stroke();
  }
  const bl = (((t + (o.seed || 0)) % 3.8) < 0.12) ? 0.15 : 1;
  g.fillStyle = '#1d1a1f';
  for (const sx of [-1, 1]) { g.beginPath(); g.ellipse(sx * 33, -30, 8, 10 * bl, 0, 0, TAU); g.fill(); }
  // mouth
  const mo = 4 + 22 * talk;
  g.fillStyle = '#5a2a2a'; g.beginPath();
  if (stressed && talk < 0.1) { g.strokeStyle = '#5a2a2a'; g.lineWidth = 5; g.arc(0, 28, 16, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); }
  else { g.ellipse(0, 14 + mo * 0.3, 22 - talk * 4, mo * 0.5 + 3, 0, 0, TAU); g.fill(); }
  if (stressed) { // sweat drop
    g.fillStyle = 'rgba(140,200,255,0.9)'; g.beginPath(); g.moveTo(82, -80); g.quadraticCurveTo(96, -56, 82, -50); g.quadraticCurveTo(68, -56, 82, -80); g.fill();
  }
  // mic capsule in front
  g.fillStyle = '#1a1d27'; rr(g, -128, 70, 50, 92, 22); g.fill();
  g.fillStyle = '#3a4052'; for (let i = 0; i < 5; i++) { g.fillRect(-122, 84 + i * 14, 38, 4); }
  g.restore();
}

// A "video" frame showing the creator in a cosy room (used for every edit demo).
export function room(g, x, y, w, h, t, o = {}) {
  g.save(); rr(g, x, y, w, h, o.r ?? 14); g.clip();
  const z = o.zoom || 1;
  g.translate(x + w / 2, y + h / 2); g.scale(z, z); g.translate(-(x + w / 2), -(y + h / 2));
  const gr = g.createLinearGradient(0, y, 0, y + h);
  gr.addColorStop(0, o.wall1 || '#1d2236'); gr.addColorStop(1, o.wall2 || '#2c2440'); g.fillStyle = gr; g.fillRect(x, y, w, h);
  // window light + neon strip + shelf + plant + bokeh
  g.fillStyle = 'rgba(255,190,140,0.10)'; g.beginPath(); g.moveTo(x + w * 0.62, y); g.lineTo(x + w * 0.86, y); g.lineTo(x + w * 0.70, y + h); g.lineTo(x + w * 0.40, y + h); g.fill();
  g.save(); g.shadowColor = o.neon || C.claude; g.shadowBlur = 30 * (w / 1000); g.fillStyle = o.neon || C.claude;
  rr(g, x + w * 0.08, y + h * 0.16, w * 0.22, h * 0.012, 4); g.fill(); g.restore();
  g.fillStyle = '#3b3047'; g.fillRect(x + w * 0.68, y + h * 0.34, w * 0.26, h * 0.025);
  const books = ['#E3794F', '#5B8CFF', '#3DDC84', '#FFD43B', '#9C7BFF'];
  books.forEach((c, i) => { g.fillStyle = c; g.globalAlpha = 0.7; g.fillRect(x + w * (0.70 + i * 0.03), y + h * (0.24 + (i % 2) * 0.02), w * 0.022, h * (0.10 - (i % 2) * 0.02)); });
  g.globalAlpha = 1;
  g.fillStyle = '#2f6b4a'; for (let i = 0; i < 5; i++) { g.beginPath(); g.ellipse(x + w * 0.12 + i * w * 0.012, y + h * 0.62, w * 0.012, h * 0.08, (i - 2) * 0.35, 0, TAU); g.fill(); }
  g.fillStyle = '#4a3a33'; g.fillRect(x + w * 0.10, y + h * 0.68, w * 0.07, h * 0.1);
  for (let i = 0; i < 7; i++) {
    const bx = x + w * hash(i, 3), by = y + h * (0.1 + 0.5 * hash(i, 5)), br = w * (0.02 + 0.03 * hash(i, 7));
    const b = g.createRadialGradient(bx, by, 0, bx, by, br); b.addColorStop(0, hexA(i % 2 ? C.claude : C.blue, 0.22)); b.addColorStop(1, hexA(C.blue, 0));
    g.fillStyle = b; g.fillRect(bx - br, by - br, br * 2, br * 2);
  }
  presenter(g, x + w * (o.px ?? 0.5), y + h * 0.62, (h / 1000) * (o.ps ?? 1.25), t, o);
  g.restore();
}

// ---------------------------------------------------------------- waveforms
export function wavePath(seed, n, quiet = []) { // fake speech waveform: n bars in [0,1], gaps where quiet
  const r = rng(seed), out = [];
  for (let i = 0; i < n; i++) {
    const p = i / n, q = quiet.some(([a, b]) => p >= a && p <= b);
    const syl = 0.35 + 0.65 * Math.abs(Math.sin(i * 0.55 + r() * 0.8));
    out.push(q ? 0.03 + r() * 0.03 : clamp(syl * (0.5 + 0.5 * r())));
  }
  return out;
}
export function drawWave(g, x, y, w, h, bars, o = {}) {
  const n = bars.length, bw = w / n;
  for (let i = 0; i < n; i++) {
    const v = bars[i], bh = Math.max(2, v * h * 0.95);
    g.fillStyle = typeof o.color === 'function' ? o.color(i / n, v) : (o.color || C.cyan);
    g.fillRect(x + i * bw, y + h / 2 - bh / 2, Math.max(1, bw * (o.fill ?? 0.62)), bh);
  }
}
