// Part A: hook, features, title, agenda, myth, the 4 ways, the chosen workflow.
import { W, H, TAU, C, clamp, lerp, seg, ease, E, text, font, wrap, typed, rr, glass, win, pill, icon, spark, room, drawWave, wavePath, hexA, env, terminal } from './kit.js';
import { headline, kicker, claudeCode, timelineUI, files, card, player, captions, lowerThird, words, arrow, stamp, counter } from './ui.js';
import { T, fx, pop, withPop, slideIn, life, cursor, checkRow } from './common.js';

const RAWWAVE = wavePath(11, 220, [[0.12, 0.17], [0.31, 0.36], [0.52, 0.55], [0.7, 0.76], [0.88, 0.9]]);
const CAPWORDS = (a, b) => words('aaj hum seekhenge video editing claude ke saath', a, b);

// ------------------------------------------------------------------ S0 hook: old way vs Claude
function messyTimeline(g, x, y, w, h, t, o = {}) {
  const tracks = [
    { label: 'V3', color: C.violet, clips: [[0.05, 0.12], [0.2, 0.26], [0.41, 0.47], [0.66, 0.72], [0.8, 0.86]] },
    { label: 'V2', color: C.pink, clips: [[0.0, 0.09], [0.14, 0.3], [0.36, 0.44], [0.5, 0.63], [0.7, 0.9]] },
    { label: 'V1', color: C.blue, clips: [[0, 0.11], [0.11, 0.19], [0.19, 0.33], [0.33, 0.38], [0.38, 0.56], [0.56, 0.61], [0.61, 0.8], [0.8, 1]] },
    { label: 'A1', color: C.green, wave: RAWWAVE, clips: [[0, 0.33], [0.33, 0.61], [0.61, 1]] },
    { label: 'A2', color: C.cyan, clips: [[0.02, 0.3], [0.45, 0.9]] },
  ];
  timelineUI(g, x, y, w, h, t, { title: o.title || 'Sequence 01 — FINAL_final_v7', tracks, playhead: (0.3 + 0.25 * Math.sin(t * 0.9) + 0.05 * Math.sin(t * 7)) % 1, marks: o.marks, ticks: 8 });
}
export const hook = {
  a: 0, b: T.feat, tr: { type: 'cut' },
  draw(g, t) {
    const sw = seg(t, T.h_badal - 0.2, T.h_badal + 0.6);  // switch to the Claude side
    // ---- left: the old way
    g.save(); g.globalAlpha = 1 - 0.55 * sw;
    if (sw > 0) g.filter = `grayscale(${(sw * 0.8).toFixed(2)})`;
    slideIn(g, t, 0.1, -60, 0, () => {
      pill(g, 'PURANA TARIKA', 90, 100, { size: 22, w: 800, color: C.red, fill: hexA(C.red, 0.12), stroke: hexA(C.red, 0.5), icon: 'clock', iconColor: C.red });
      player(g, 100, 160, 800, 420, t, { mood: 'stressed', zoom: 1, tc: '03:47:12 / 10:00', progress: 0.38, controls: false });
      messyTimeline(g, 80, 610, 840, 330, t, { marks: t > T.h_cut ? [[0.12, 0.17, C.red], [0.31, 0.36, C.red], [0.7, 0.76, C.red]] : null });
    }, { d: 0.6 });
    // app chips
    [['Premiere Pro', T.h_pr, C.violet], ['After Effects', T.h_ae, C.blue], ['DaVinci Resolve', T.h_dv, C.red]].forEach(([s, at, col], i) => {
      withPop(g, t, at, 250 + i * 245, 205, () => pill(g, s, 250 + i * 245, 205, { size: 22, w: 700, align: 'center', fill: hexA(col, 0.85), stroke: hexA('#ffffff', 0.4) }));
    });
    // "ghanto" clock
    if (t > T.h_ghanto) {
      withPop(g, t, T.h_ghanto, 780, 510, () => {
        glass(g, 690, 470, 190, 80, { r: 18, fill: 'rgba(30,10,14,0.92)', stroke: hexA(C.red, 0.6) });
        icon(g, 'clock', 728, 510, 34, C.red);
        const hrs = 1 + Math.min(5, Math.floor((t - T.h_ghanto) * 1.6));
        text(g, `${hrs} ghante`, 760, 511, { w: 800, size: 26, color: C.ink });
      });
    }
    // typing captions one by one
    if (t > T.h_cap) {
      withPop(g, t, T.h_cap, 330, 520, () => {
        glass(g, 120, 488, 420, 64, { r: 12, fill: 'rgba(10,12,20,0.92)' });
        const s = typed('ek-ek caption type…', t, T.h_cap + 0.2, 8);
        text(g, s + (Math.floor(t * 3) % 2 ? '|' : ''), 142, 521, { fam: 'mono', w: 600, size: 22, color: C.yellow });
      });
    }
    g.restore();
    // ---- divider
    const vk = E(t, 0.4, 0.6, 'back');
    g.save(); g.globalAlpha = vk;
    const gr = g.createLinearGradient(0, 120, 0, 960); gr.addColorStop(0, hexA(C.ink, 0)); gr.addColorStop(0.5, hexA(C.ink, 0.25)); gr.addColorStop(1, hexA(C.ink, 0));
    g.fillStyle = gr; g.fillRect(958, 120, 3, 840);
    g.beginPath(); g.arc(960, 530, 44 * vk, 0, TAU); g.fillStyle = '#0b0d14'; g.fill(); g.strokeStyle = hexA(C.ink, 0.3); g.lineWidth = 2; g.stroke();
    text(g, 'VS', 960, 532, { w: 900, size: 30, fam: 'title', color: C.ink, align: 'center' });
    g.restore();
    // ---- right: the Claude way
    g.save(); g.globalAlpha = 0.35 + 0.65 * sw;
    slideIn(g, t, 0.3, 60, 0, () => {
      pill(g, 'CLAUDE KE SAATH', 1020, 100, { size: 22, w: 800, color: C.green, fill: hexA(C.green, 0.12), stroke: hexA(C.green, 0.5), icon: 'spark', iconColor: C.claude });
      claudeCode(g, 1020, 160, 820, 380, t, {
        welcome: false, glow: sw > 0.5 ? hexA(C.claude, 0.8) : null, glowA: sw,
        prompt: 'raw.mp4 edit karo: silence hatao, captions + zoom lagao, final MP4 export karo', pAt: T.h_text, pCps: 34, pSize: 21,
        steps: [
          { at: T.h_text + 2.6, text: 'Transcribe + cut silence', sub: '38 cuts · 3:18 saved', done: T.h_text + 3.6 },
          { at: T.h_text + 3.4, text: 'Captions + zoom + title', sub: 'Remotion render', done: T.h_text + 4.6 },
        ],
      });
      const vOn = E(t, T.h_text + 4.4, 0.6, 'out5');
      if (vOn > 0) {
        g.save(); g.globalAlpha *= vOn;
        player(g, 1040, 570, 780, 360, t, { zoom: 1.04 + 0.04 * Math.sin(t * 1.3), captions: CAPWORDS(T.h_text + 4.6, T.h_text + 8.6), glow: hexA(C.green, 0.7), glowA: 0.6, tc: '06:42 / 06:42', progress: seg(t, T.h_text + 4.6, T.feat), controls: false });
        pill(g, 'final.mp4  ✓', 1830, 600, { size: 20, w: 700, align: 'right', color: '#06210f', fill: C.green, stroke: C.green });
        g.restore();
      } else {
        g.save(); g.globalAlpha *= 0.5; glass(g, 1040, 570, 780, 360, { r: 18, fill: 'rgba(16,19,29,0.7)' });
        icon(g, 'film', 1430, 750, 70, C.mute); g.restore();
      }
    }, { d: 0.6 });
    g.restore();
    // "ab wo zamana badalne wala hai" headline flash
    const hk = life(t, T.h_badal, T.h_text + 0.3, 0.3, 0.4);
    if (hk > 0) {
      g.save(); g.globalAlpha = hk;
      g.fillStyle = 'rgba(6,7,12,0.55)'; g.fillRect(0, 0, W, H);
      headline(g, 'Ab wo *zamana* badalne wala hai', W / 2, 560, t, T.h_badal, { size: 96, stagger: 0.08 });
      g.restore();
    }
  },
};
fx(0.15, 'riser', 0.35); fx(T.h_pr, 'pop', 0.5, -0.5); fx(T.h_ae, 'pop', 0.5, -0.3); fx(T.h_dv, 'pop', 0.5, -0.1);
fx(T.h_ghanto, 'tick_002', 0.5, -0.4); fx(T.h_cap + 0.2, 'typing', 0.25, -0.3);
fx(T.h_badal - 0.25, 'whoosh-deep', 0.7); fx(T.h_badal + 0.2, 'boom-hit', 0.5);
fx(T.h_text, 'typing', 0.3, 0.4); fx(T.h_text + 3.6, 'confirmation_001', 0.4, 0.4); fx(T.h_text + 4.4, 'whoosh-soft', 0.5, 0.4); fx(T.h_text + 4.6, 'ding', 0.4, 0.5);

// ------------------------------------------------------------------ S1 everything Claude can do
const FEATS = [
  ['Silence hatana', 'wave', 'f_sil', C.cyan], ['Galat takes kaatna', 'cross', 'f_takes', C.red], ['Word-by-word captions', 'cc', 'f_cap', C.yellow],
  ['Smooth zoom effects', 'zoom', 'f_zoom', C.blue], ['Animated title cards', 'type', 'f_title', C.violet], ['Final MP4 export', 'download', 'f_mp4', C.green],
];
export const features = {
  a: T.feat, b: T.hello, tr: { type: 'zoom', dur: 0.6 },
  draw(g, t) {
    kicker(g, 'JI HAAN — YE SAB KUCH', 110, 120, t, T.feat + 0.2);
    // player with the edits switching on
    const zOn = seg(t, T.f_zoom, T.f_zoom + 0.3);
    const z = 1 + zOn * (0.04 + 0.04 * Math.sin((t - T.f_zoom) * 1.7));
    player(g, 110, 170, 1000, 560, t, {
      zoom: z, controls: false, glow: hexA(C.claude, 0.6), glowA: 0.5,
      captions: t > T.f_cap ? CAPWORDS(T.f_cap + 0.1, T.f_cap + 4.2).concat(words('silence gaya takes gaye bas kaam', T.f_cap + 4.2, T.hello)) : null,
      lower: { at: T.f_title + 0.2, name: 'CLAUDE SE EDITING', sub: '@anshul_rathaur47' },
    });
    if (zOn > 0) withPop(g, t, T.f_zoom, 1030, 210, () => pill(g, `${z.toFixed(2)}x`, 1030, 210, { size: 22, fam: 'mono', w: 700, align: 'center', color: C.ink, fill: hexA(C.blue, 0.8) }));
    // title card sweep over the player
    const tk = life(t, T.f_title, T.f_title + 1.6, 0.35, 0.35);
    if (tk > 0) {
      g.save(); g.beginPath(); g.rect(110, 170, 1000, 560); g.clip();
      g.globalAlpha = tk; g.fillStyle = 'rgba(8,9,16,0.88)'; g.fillRect(110 + (1 - tk) * -1000, 170, 1000, 560);
      text(g, 'EPISODE 01', 610, 390, { w: 800, size: 26, color: C.claude2, align: 'center', ls: 8 });
      text(g, 'Claude Editing', 610, 460, { w: 900, size: 76, fam: 'title', color: C.ink, align: 'center' });
      g.restore();
    }
    // edit strip under the player: gaps + bad take collapse
    const sy = 760, sx = 110, swd = 1000, sh = 70;
    glass(g, sx, sy, swd, sh + 24, { r: 14, fill: 'rgba(16,19,29,0.9)' });
    const collapse = E(t, T.f_sil + 0.4, 0.9, 'io'), takeCut = E(t, T.f_takes + 0.4, 0.8, 'io');
    const segs = [[0, 0.12], [0.17, 0.31], [0.36, 0.52], [0.55, 0.7], [0.76, 0.88], [0.9, 1]];
    let xx = sx + 14; const unit = (swd - 28);
    const gapW = (a, b) => (b - a) * unit * (1 - collapse);
    segs.forEach(([a, b], i) => {
      let w = (b - a) * unit;
      const bad = i === 3; if (bad) w *= 1 - takeCut;
      if (w > 1) {
        g.save(); rr(g, xx, sy + 12, w, sh, 8); g.fillStyle = bad ? hexA(C.yellow, 0.25) : hexA(C.cyan, 0.18); g.fill(); g.clip();
        drawWave(g, xx + 3, sy + 14, w - 6, sh - 4, RAWWAVE.slice(Math.floor(a * 220), Math.ceil(b * 220)), { color: bad ? C.yellow : C.cyan });
        if (bad && takeCut < 0.3) text(g, 'TAKE 2 ✗', xx + 10, sy + 30, { w: 800, size: 16, color: C.yellow });
        g.restore();
      }
      xx += w;
      const nx = segs[i + 1];
      if (nx) { const gw = gapW(b, nx[0]); if (gw > 1 && t > T.f_sil) { g.fillStyle = hexA(C.red, 0.35); rr(g, xx, sy + 12, gw, sh, 6); g.fill(); } xx += gw; }
    });
    // export bar
    if (t > T.f_mp4) {
      const p = E(t, T.f_mp4 + 0.2, 1.6, 'io');
      withPop(g, t, T.f_mp4, 610, 900, () => {
        glass(g, 260, 870, 700, 64, { r: 32, fill: 'rgba(16,19,29,0.95)' });
        rr(g, 280, 890, 660 * p, 24, 12); g.fillStyle = p >= 1 ? C.green : C.claude; g.fill();
        text(g, p >= 1 ? 'final.mp4  ✓  ready' : `Exporting final.mp4 … ${Math.round(p * 100)}%`, 610, 903, { w: 700, size: 18, color: p > 0.5 ? '#0b0d14' : C.ink, align: 'center' });
      });
    }
    // checklist
    FEATS.forEach(([s, ic, cue, col], i) => {
      const at = T[cue], y = 230 + i * 100;
      slideIn(g, t, at, 60, 0, () => {
        glass(g, 1170, y - 40, 650, 80, { r: 18, fill: 'rgba(20,23,36,0.92)', glow: t < at + 1.2 ? hexA(col, 0.8) : null, glowA: 1 - seg(t, at + 0.6, at + 1.2) });
        rr(g, 1188, y - 26, 52, 52, 14); g.fillStyle = hexA(col, 0.18); g.fill();
        icon(g, ic, 1214, y, 28, col);
        text(g, s, 1262, y + 1, { w: 700, size: 30, color: C.ink });
        icon(g, 'check', 1780, y, 30 * pop(t, at + 0.3), C.green, 3.4);
      });
    });
    // "ye sab kuch Claude kar sakta hai"
    const fk = E(t, T.f_all, 0.5);
    if (fk > 0) {
      g.save(); g.globalAlpha = fk;
      rr(g, 1170, 830, 650, 110, 22); g.fillStyle = hexA(C.claude, 0.16); g.fill(); g.strokeStyle = hexA(C.claude, 0.8); g.lineWidth = 2; g.stroke();
      spark(g, 1230, 885, 30, C.claude, t * 0.8);
      text(g, 'Sab kuch — Claude karega', 1285, 887, { w: 800, size: 36, fam: 'title', color: C.ink });
      g.restore();
    }
  },
};
FEATS.forEach(([, , cue], i) => fx(T[cue], 'pop', 0.45, 0.4));
fx(T.f_sil + 0.4, 'snip', 0.5, -0.3); fx(T.f_takes + 0.4, 'snip', 0.5, -0.3); fx(T.f_zoom, 'whoosh-soft', 0.35, -0.2);
fx(T.f_title - 0.1, 'whoosh-fast', 0.45, -0.3); fx(T.f_mp4 + 1.8, 'ding', 0.45, -0.2); fx(T.f_all, 'sparkle', 0.45);

// ------------------------------------------------------------------ S2 title
export const title = {
  a: T.hello, b: T.agenda, tr: { type: 'zoom', dur: 0.7 },
  draw(g, t) {
    const a = T.hello;
    // orbit of icons around the Claude spark
    const ok = E(t, a + 0.1, 0.9, 'out5');
    const cx = W / 2, cy = 300;
    g.save(); g.globalAlpha = ok;
    const glow = g.createRadialGradient(cx, cy, 0, cx, cy, 260); glow.addColorStop(0, hexA(C.claude, 0.35)); glow.addColorStop(1, hexA(C.claude, 0));
    g.fillStyle = glow; g.fillRect(cx - 300, cy - 300, 600, 600);
    spark(g, cx, cy, 78 * ease.back(seg(t, a, a + 0.8)), C.claude, t * 0.35);
    ['film', 'terminal', 'cc', 'music', 'zoom', 'type'].forEach((ic, i) => {
      const ang = t * 0.45 + i * TAU / 6, rx = 250, ry = 70;
      const x = cx + Math.cos(ang) * rx * ok, y = cy + Math.sin(ang) * ry * ok, s = 0.8 + 0.25 * Math.sin(ang);
      g.save(); g.globalAlpha = ok * (0.55 + 0.45 * Math.sin(ang) ** 2);
      glass(g, x - 30 * s, y - 30 * s, 60 * s, 60 * s, { r: 16 * s, fill: 'rgba(20,23,36,0.9)', shadow: false });
      icon(g, ic, x, y, 30 * s, [C.blue, C.green, C.yellow, C.pink, C.cyan, C.violet][i]); g.restore();
    });
    g.restore();
    kicker(g, '2026  ·  COMPLETE A-TO-Z GUIDE', W / 2, 470, t, a + 0.4, { align: 'center', size: 26 });
    headline(g, 'Claude se *Video* *Editing*', W / 2, 600, t, a + 0.55, { size: 128, stagger: 0.1 });
    const sk = E(t, a + 1.2, 0.6);
    g.save(); g.globalAlpha = sk; text(g, 'kaise kare? — poora setup, tools, prompts aur galtiyan', W / 2, 690, { w: 500, size: 36, color: C.dim, align: 'center' }); g.restore();
    withPop(g, t, T.t_nahi, W / 2 - 230, 830, () => pill(g, 'Upar-upar se', W / 2 - 230, 830, { size: 30, w: 700, align: 'center', icon: 'cross', iconColor: C.red, color: C.dim }));
    withPop(g, t, T.t_detail, W / 2 + 230, 830, () => pill(g, 'Har chhoti-badi detail', W / 2 + 230, 830, { size: 30, w: 700, align: 'center', icon: 'check', iconColor: C.green, fill: hexA(C.green, 0.12), stroke: hexA(C.green, 0.6) }));
    if (t > T.t_nahi + 0.3) { g.save(); g.strokeStyle = C.red; g.lineWidth = 4; const k = E(t, T.t_nahi + 0.3, 0.3); g.beginPath(); g.moveTo(W / 2 - 370, 830); g.lineTo(W / 2 - 370 + 280 * k, 830); g.stroke(); g.restore(); }
  },
};
fx(T.hello - 0.15, 'whoosh-deep', 0.6); fx(T.hello + 0.3, 'boom-hit', 0.55); fx(T.hello + 0.7, 'sparkle', 0.4);
fx(T.t_nahi, 'pop', 0.4, -0.3); fx(T.t_detail, 'pop', 0.45, 0.3);

// ------------------------------------------------------------------ S3 agenda roadmap
const AG = [['Poora setup', 'gear', 'a1'], ['Tools + commands', 'terminal', 'a2'], ['Exact prompts', 'chat', 'a3'], ['Sound design', 'music', 'a4'], ['Galtiyan', 'warn', 'a5']];
export const agenda = {
  a: T.agenda, b: T.myth, tr: { type: 'slide', dir: 1 },
  draw(g, t) {
    kicker(g, 'IS VIDEO MEIN', 160, 220, t, T.agenda);
    headline(g, 'Sab kuch *step-by-step*', 160, 310, t, T.agenda + 0.1, { size: 76, align: 'left' });
    const y = 600, x0 = 230, x1 = 1690;
    g.strokeStyle = 'rgba(255,255,255,0.12)'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke();
    // progress follows the last node said
    let last = -1; AG.forEach(([, , c], i) => { if (t >= T[c]) last = i; });
    const px = last < 0 ? x0 : lerp(x0 + (x1 - x0) * Math.max(0, last - 1) / 4, x0 + (x1 - x0) * last / 4, E(t, T[AG[last][2]], 0.5, 'io'));
    const gr = g.createLinearGradient(x0, 0, x1, 0); gr.addColorStop(0, C.claude); gr.addColorStop(1, C.claude2);
    g.strokeStyle = gr; g.beginPath(); g.moveTo(x0, y); g.lineTo(px, y); g.stroke();
    AG.forEach(([s, ic, c], i) => {
      const x = x0 + (x1 - x0) * i / 4, at = T[c], on = t >= at;
      const k = pop(t, at);
      g.save(); g.translate(x, y); const sc = 0.8 + 0.2 * clamp(k); g.scale(sc, sc);
      g.beginPath(); g.arc(0, 0, 58, 0, TAU); g.fillStyle = on ? hexA(C.claude, 0.2) : '#10131d'; g.fill();
      g.lineWidth = 3; g.strokeStyle = on ? C.claude : 'rgba(255,255,255,0.15)'; g.stroke();
      if (on) { g.shadowColor = C.claude; g.shadowBlur = 30 * (1 - seg(t, at, at + 1)); g.stroke(); g.shadowBlur = 0; }
      icon(g, ic, 0, 0, 44, on ? C.ink : C.mute);
      g.restore();
      text(g, String(i + 1).padStart(2, '0'), x, y - 100, { w: 800, size: 22, fam: 'mono', color: on ? C.claude2 : C.mute, align: 'center' });
      g.save(); g.globalAlpha = on ? 1 : 0.4; text(g, s, x, y + 100 + (1 - clamp(k)) * 16, { w: 700, size: 32, color: C.ink, align: 'center' }); g.restore();
    });
    // chaliye
    if (t > T.go) {
      const k = E(t, T.go, 1.2, 'io');
      g.save(); g.translate(lerp(x0 - 100, x1 + 140, k), y - 4 - Math.sin(k * Math.PI) * 30); g.rotate(Math.PI / 4);
      icon(g, 'rocket', 0, 0, 64, C.claude); g.restore();
      withPop(g, t, T.go + 0.4, W / 2, 870, () => pill(g, 'Chaliye, seedha shuru karte hain', W / 2, 870, { size: 34, w: 800, align: 'center', color: '#1a0f0a', fill: C.claude, stroke: C.claude, icon: 'bolt', iconColor: '#1a0f0a' }));
    }
  },
};
AG.forEach(([, , c], i) => fx(T[c], 'select_002', 0.5, -0.6 + i * 0.3));
fx(T.go, 'whoosh-fast', 0.5); fx(T.go + 0.4, 'pop', 0.4);

// ------------------------------------------------------------------ S4 myth: "upload in chat"
export const myth = {
  a: T.myth, b: T.four, tr: { type: 'wipe', dur: 0.6 },
  draw(g, t) {
    kicker(g, 'SABSE BADI GALATFEHMI', 140, 140, t, T.myth, { color: C.red });
    headline(g, 'Chat mein video upload = *editing?*', 140, 225, t, T.myth + 0.15, { size: 62, align: 'left', acc: C.red });
    const shake = t > T.m_nahi ? Math.sin((t - T.m_nahi) * 60) * 12 * (1 - seg(t, T.m_nahi, T.m_nahi + 0.4)) : 0;
    g.save(); g.translate(shake, 0);
    win(g, 460, 300, 1000, 640, 'Claude', { icon: 'chat' }, (bx, by, bw, bh) => {
      // user bubble with attachment
      slideIn(g, t, T.m_log + 0.3, 0, 30, () => {
        glass(g, bx + bw - 560, by + 40, 520, 110, { r: 18, fill: '#1d2233', shadow: false });
        rr(g, bx + bw - 540, by + 58, 74, 74, 12); g.fillStyle = hexA(C.blue, 0.25); g.fill(); icon(g, 'film', bx + bw - 503, by + 95, 36, C.blue);
        text(g, 'my_vlog_raw.mp4', bx + bw - 446, by + 82, { w: 700, size: 24, color: C.ink });
        text(g, '2.4 GB · 10:02', bx + bw - 446, by + 114, { w: 500, size: 20, color: C.mute });
      });
      slideIn(g, t, T.m_log + 1.2, 0, 30, () => {
        glass(g, bx + bw - 560, by + 170, 520, 70, { r: 18, fill: hexA(C.claude, 0.22), shadow: false });
        text(g, 'isko edit karke de do bhai', bx + bw - 536, by + 206, { w: 600, size: 26, color: C.ink });
      });
      // assistant "typing"
      if (t > T.m_log + 2) {
        spark(g, bx + 60, by + 300, 18, C.claude, t);
        for (let i = 0; i < 3; i++) { g.fillStyle = hexA(C.dim, 0.4 + 0.6 * Math.max(0, Math.sin(t * 6 - i))); g.beginPath(); g.arc(bx + 100 + i * 22, by + 300, 6, 0, TAU); g.fill(); }
      }
      // input bar
      rr(g, bx + 40, by + bh - 100, bw - 80, 64, 32); g.fillStyle = 'rgba(255,255,255,0.05)'; g.fill();
      icon(g, 'plus', bx + 80, by + bh - 68, 24, C.dim);
      text(g, 'Reply to Claude…', bx + 115, by + bh - 67, { w: 500, size: 22, color: C.mute });
    });
    g.restore();
    stamp(g, 'AISE NAHI HOTA', W / 2, 640, t, T.m_nahi, C.red, -0.1);
  },
};
fx(T.m_log + 0.3, 'drop_002', 0.5, 0.3); fx(T.m_log + 1.2, 'pop', 0.35, 0.3); fx(T.m_nahi, 'punch-hit', 0.7); fx(T.m_nahi + 0.05, 'error_004', 0.4);

// ------------------------------------------------------------------ S5 the four ways
const WAYS = [
  { t: 'Claude Code + FFmpeg / video-use', ic: 'terminal', col: C.green, cue: 'm1' },
  { t: 'Claude Code + Remotion', ic: 'code', col: C.blue, cue: 'm2' },
  { t: 'Premiere Pro / MCP plugins', ic: 'layers', col: C.violet, cue: 'm3' },
  { t: 'Claude Motion', ic: 'spark', col: C.pink, cue: 'm4' },
];
function wayDetail(g, i, t, at) {
  const X = 140, Y = 540;
  if (i === 0) {
    terminal(g, X, Y, 900, 400, t, [
      { at: at + 0.2, text: 'claude "raw.mp4 se silence kaato, intro jodo"', kind: 'cmd', cps: 40 },
      { at: at + 1.6, text: '● Bash(ffmpeg -i raw.mp4 -af silenceremove … )', kind: 'acc' },
      { at: at + 2.4, text: '● Bash(ffmpeg -f concat -i list.txt -c copy … )', kind: 'acc' },
      { at: at + 3.2, text: '✓ clean.mp4 ready  (10:02 → 6:41)', kind: 'ok' },
    ], { title: 'my-video — zsh', size: 22 });
    const fy = 740;
    [['folder', 'raw.mp4', C.yellow], ['spark', 'Claude', C.claude], ['film', 'clean.mp4', C.green]].forEach(([ic, s, col], k) => {
      const x = 1180 + k * 230;
      withPop(g, t, at + 0.4 + k * 0.5, x, fy, () => {
        glass(g, x - 70, fy - 70, 140, 140, { r: 28, fill: 'rgba(20,23,36,0.95)' });
        if (ic === 'spark') spark(g, x, fy, 40, col, t); else icon(g, ic, x, fy, 56, col);
        text(g, s, x, fy + 110, { w: 700, size: 24, color: C.ink, align: 'center' });
      });
      if (k < 2) arrow(g, x + 80, fy, x + 150, fy, E(t, at + 0.7 + k * 0.5, 0.4), C.dim, { lw: 3 });
    });
    withPop(g, t, at + 2, 1410, 620, () => pill(g, 'Open-source · Free', 1410, 620, { size: 24, w: 700, align: 'center', icon: 'check', iconColor: C.green }));
  } else if (i === 1) {
    win(g, X, Y, 900, 400, 'src/MainVideo.tsx', { icon: 'code' }, (bx, by) => {
      const L = [
        ['<Composition', C.blue], ['  id="MainVideo" fps={30}', C.ink], ['  width={1920} height={1080} />', C.ink],
        ['<Captions highlight="yellow" bounce />', C.yellow], ['<LowerThird name="@anshul_rathaur47" />', C.green], ['<BRoll src="demo.png" at="1:10" />', C.pink],
      ];
      L.forEach(([s, col], k) => { const sh = typed(s, t, at + 0.3 + k * 0.55, 60); text(g, String(k + 1).padStart(2), bx + 26, by + 40 + k * 50, { fam: 'mono', w: 500, size: 20, color: C.mute }); text(g, sh, bx + 70, by + 40 + k * 50, { fam: 'mono', w: 500, size: 23, color: col }); });
    });
    ['Motion graphics', 'Lower thirds', 'Viral captions', 'B-roll overlays'].forEach((s, k) => {
      withPop(g, t, at + 0.8 + k * 0.4, 1090, 590 + k * 68, () => pill(g, s, 1090, 590 + k * 68, { size: 26, w: 700, icon: ['layers', 'type', 'cc', 'image'][k], iconColor: C.blue }));
    });
    withPop(g, t, T.m2_code, 1440, 880, () => pill(g, 'Coding aana zaroori nahi', 1440, 880, { size: 28, w: 800, align: 'center', icon: 'check', iconColor: '#06210f', color: '#06210f', fill: C.green, stroke: C.green }));
  } else if (i === 2) {
    timelineUI(g, X, Y, 900, 400, t, {
      title: 'Premiere Pro — Rough cut by Claude', ticks: 8, playhead: seg(t, at, at + 8),
      tracks: [
        { label: 'V1', color: C.violet, clips: [[0, 0.18], [0.18, 0.3, '', t > at + 1.5 ? 'off' : ''], [0.3, 0.55], [0.55, 0.62, '', t > at + 2 ? 'off' : ''], [0.62, 1]] },
        { label: 'A1', color: C.green, wave: RAWWAVE, clips: [[0, 0.18], [0.18, 0.3, '', t > at + 1.5 ? 'off' : ''], [0.3, 0.55], [0.55, 0.62, '', t > at + 2 ? 'off' : ''], [0.62, 1]] },
        { label: 'TX', color: C.yellow, clips: [[0, 0.3, 'transcript…'], [0.3, 0.7, 'transcript…'], [0.7, 1, 'transcript…']] },
      ],
    });
    ['AutoEdit Creator Mode', 'ChatCut', 'MCP connectors'].forEach((s, k) => {
      withPop(g, t, at + 0.6 + k * 0.45, 1090, 600 + k * 72, () => pill(g, s, 1090, 600 + k * 72, { size: 26, w: 700, icon: 'layers', iconColor: C.violet }));
    });
    slideIn(g, t, at + 2.2, 0, 20, () => { text(g, 'Claude timeline ke andar', 1090, 850, { w: 700, size: 28, color: C.ink }); text(g, 'transcript padh ke rough cut', 1090, 892, { w: 500, size: 26, color: C.dim }); });
  } else {
    const ins = [['type', 'Text', C.ink], ['card', 'Charts', C.yellow], ['image', 'Images', C.cyan]];
    ins.forEach(([ic, s, col], k) => withPop(g, t, at + 0.2 + k * 0.35, 260, 600 + k * 120, () => {
      glass(g, 180, 560 + k * 120, 300, 90, { r: 18 }); icon(g, ic, 230, 605 + k * 120, 34, col); text(g, s, 275, 606 + k * 120, { w: 700, size: 30 });
    }));
    arrow(g, 520, 725, 680, 725, E(t, at + 1.3, 0.5), C.pink, { lw: 5 });
    withPop(g, t, at + 1.6, 940, 725, () => {
      glass(g, 720, 580, 440, 290, { r: 20, fill: '#0e1018', glow: hexA(C.pink, 0.6) });
      [0.45, 0.7, 0.55, 0.9].forEach((v, k) => { const hh = 180 * v * E(t, at + 1.9 + k * 0.15, 0.6, 'back'); rr(g, 790 + k * 80, 830 - hh, 52, hh, 8); g.fillStyle = [C.blue, C.violet, C.pink, C.claude][k]; g.fill(); });
      text(g, 'explainer.mp4', 940, 610, { w: 600, size: 18, color: C.dim, align: 'center' });
    });
    withPop(g, t, T.m4_not, 1500, 660, () => pill(g, 'Real footage edit nahi karta', 1500, 660, { size: 26, w: 700, align: 'center', icon: 'warn', iconColor: C.yellow, fill: hexA(C.yellow, 0.1), stroke: hexA(C.yellow, 0.5) }));
    withPop(g, t, T.m4_not + 1.2, 1500, 760, () => pill(g, 'Short animated explainer → MP4', 1500, 760, { size: 26, w: 700, align: 'center', icon: 'download', iconColor: C.green }));
  }
}
export const fourWays = {
  a: T.four, b: T.pick, tr: { type: 'zoom' },
  draw(g, t) {
    headline(g, 'Claude se video editing ke *4 REAL* tarike', W / 2, 115, t, T.four - 0.6, { size: 60, stagger: 0.06 });
    let act = -1; WAYS.forEach((w, i) => { if (t >= T[w.cue]) act = i; });
    WAYS.forEach((w, i) => {
      const x = 110 + i * 440, y = 190, at = T.four_n + i * 0.3, on = act === i;
      const lift = on ? E(t, T[w.cue], 0.4, 'back') : 0;
      withPop(g, t, at, x + 200, y + 140, () => {
        g.save(); g.globalAlpha *= act >= 0 && !on ? 0.45 : 1; g.translate(0, -lift * 12);
        card(g, x, y, 400, 290, { num: i + 1, title: w.t, icon: w.ic, accent: w.col, active: on ? 1 : 0, tSize: 30 });
        g.restore();
      });
    });
    if (act >= 0) {
      const at = T[WAYS[act].cue], k = E(t, at, 0.5);
      g.save(); g.globalAlpha = k; g.translate(0, (1 - k) * 30);
      glass(g, 110, 510, 1700, 460, { r: 26, fill: 'rgba(14,16,26,0.75)', stroke: hexA(WAYS[act].col, 0.35) });
      wayDetail(g, act, t, at);
      g.restore();
    } else {
      const k = E(t, T.four_n + 1.6, 0.5);
      g.save(); g.globalAlpha = k * 0.8; text(g, 'Ek-ek karke samjhte hain  ↓', W / 2, 720, { w: 600, size: 34, color: C.dim, align: 'center' }); g.restore();
    }
  },
};
WAYS.forEach((w, i) => { fx(T.four_n + i * 0.3, 'pop', 0.4, -0.6 + i * 0.4); fx(T[w.cue] - 0.05, 'whoosh-soft', 0.45, -0.6 + i * 0.4); });
fx(T.m1 + 0.2, 'typing', 0.25); fx(T.m2 + 0.3, 'typing', 0.25); fx(T.m2_code, 'confirmation_002', 0.45); fx(T.m4_not, 'error_002', 0.35);

// ------------------------------------------------------------------ S6 the chosen workflow
export const workflow = {
  a: T.pick, b: T.setup, tr: { type: 'up' },
  draw(g, t) {
    kicker(g, 'IS VIDEO KA WORKFLOW', W / 2, 190, t, T.pick, { align: 'center', size: 26 });
    const items = [['terminal', 'Claude Code', C.claude], ['film', 'FFmpeg', C.green], ['play', 'Remotion', C.blue]];
    const up = E(t, T.p_5x - 0.3, 0.7, 'io');
    items.forEach(([ic, s, col], i) => {
      const x = W / 2 + (i - 1) * 420, y = 400 - up * 60, at = T.p_combo + i * 0.45;
      withPop(g, t, at, x, y, () => {
        glass(g, x - 150, y - 130, 300, 260, { r: 30, fill: 'rgba(20,23,36,0.95)', glow: hexA(col, 0.7), glowA: 0.6 });
        if (i === 0) spark(g, x, y - 30, 48, col, t * 0.5); else icon(g, ic, x, y - 30, 80, col);
        text(g, s, x, y + 75, { w: 800, size: 36, fam: 'title', color: C.ink, align: 'center' });
      });
      if (i < 2) withPop(g, t, at + 0.25, x + 210, y, () => text(g, '+', x + 210, y, { w: 800, size: 80, fam: 'title', color: C.dim, align: 'center' }));
    });
    [['Sabse zyada control', 'p_ctrl'], ['YouTube long + Reels', 'p_yt'], ['Ek baar setup', 'p_once']].forEach(([s, c], i) => {
      withPop(g, t, T[c], W / 2 + (i - 1) * 500, 660 - up * 60, () => pill(g, s, W / 2 + (i - 1) * 500, 660 - up * 60, { size: 30, w: 700, align: 'center', icon: 'check', iconColor: C.green }));
    });
    if (up > 0) {
      const v = lerp(1, 5, E(t, T.p_5x, 1.4, 'out'));
      g.save(); g.globalAlpha = up;
      counter(g, v, W / 2 - 40, 840, { fmt: x => x.toFixed(x >= 4.95 ? 0 : 1) + 'x', size: 150, color: C.claude, glow: hexA(C.claude, 0.6) });
      text(g, 'editing speed', W / 2 + 150, 860, { w: 700, size: 40, color: C.ink });
      // speed lines
      for (let i = 0; i < 9; i++) { const yy = 790 + i * 14, ln = 80 + 60 * Math.sin(i * 2.3 + t * 9); g.fillStyle = hexA(C.claude2, 0.35); g.fillRect(W / 2 - 360 - ln - ((t * 900 + i * 70) % 160), yy, ln, 3); }
      g.restore();
    }
  },
};
[0, 1, 2].forEach(i => fx(T.p_combo + i * 0.45, 'pop', 0.5, -0.5 + i * 0.5));
fx(T.p_ctrl, 'select_001', 0.4, -0.5); fx(T.p_yt, 'select_001', 0.4); fx(T.p_once, 'select_001', 0.4, 0.5);
fx(T.p_5x - 0.3, 'riser', 0.35); fx(T.p_5x + 1.3, 'boom-hit', 0.5);
