// Part C: Step 1 (clean-up), Step 2 (motion graphics), Step 3 (audio + skill), Step 4 (render + mistakes), outro.
import { W, H, TAU, C, clamp, lerp, seg, ease, E, text, font, wrap, typed, rr, glass, win, pill, icon, spark, room, drawWave, wavePath, hexA, env, terminal, rng } from './kit.js';
import { headline, kicker, claudeCode, timelineUI, files, card, player, captions, lowerThird, words, arrow, stamp, counter, browser, remotionStudio, meter } from './ui.js';
import { T, fx, pop, withPop, slideIn, life, cursor, checkRow, chapterCard } from './common.js';

const RAWW = wavePath(21, 260, [[0.08, 0.12], [0.22, 0.25], [0.37, 0.43], [0.56, 0.58], [0.71, 0.76], [0.9, 0.93]]);
const PROMPT1 = 'public/ folder mein maujood raw.mp4 ko analyze karo. Pehle Whisper se word-level timestamps nikalo aur FFmpeg se audio waveform check karo. 0.4 second se lambi saari silence hata do. Jahan maine koi line repeat ki hai ya atak gaya hoon, wahan sirf aakhiri aur sabse clean take rakho. Har cut ke aage aur peeche 50 millisecond ka buffer aur smooth audio crossfade lagao taaki awaaz kate nahi. Aur final clean video ko public/clean.mp4 mein save kar do.';
const PROMPT2 = 'Ek nayi Remotion composition banao jiska resolution 1920x1080 aur frame rate 30 fps ho. Base video public/clean.mp4 rakho. Shuru ke 3 second mein ek modern dark-theme title card animate karo. Poori video mein center-bottom par bold Hinglish word-by-word captions lagao, jisme bola ja raha shabd bright yellow color mein highlight ho. Har 5 second par halka smooth zoom in aur zoom out effect daalo. Aur timestamp 1:10 par public/demo.png ko split screen mein 4 second ke liye dikhao.';
const loopWords = (s, a, b, per = 0.42) => { const out = []; const ws = s.split(' '); let t = a, i = 0; while (t < b) { out.push({ w: ws[i % ws.length], a: t, b: t + per }); t += per; i++; if (i % ws.length === 0) t += 0.5; } return out; };

// ------------------------------------------------------------------ step 1 card
export const step1Card = {
  a: T.s1, b: T.maan, tr: { type: 'zoom', dur: 0.6 },
  draw(g, t) {
    const hk = 1 - seg(t, T.s1_card - 0.6, T.s1_card - 0.2);
    if (hk > 0) { g.save(); g.globalAlpha = hk; headline(g, 'Setup done — ab *asli editing*', W / 2, 560, t, T.s1 + 0.1, { size: 92 }); g.restore(); }
    if (t > T.s1_card - 0.4) chapterCard(g, t, T.s1_card - 0.3, '1', 'Raw footage ki safai', 'Silence removal  +  bad takes kaatna');
  },
};
fx(T.s1_card - 0.35, 'whoosh-deep', 0.55); fx(T.s1_card - 0.1, 'boom-hit', 0.5);

// ------------------------------------------------------------------ raw footage problems + drop into public/
export const rawFootage = {
  a: T.maan, b: T.tip, tr: { type: 'slide', dir: 1 },
  draw(g, t) {
    const marks = [];
    if (t > T.r_atak) marks.push([0.22, 0.25, C.yellow]);
    if (t > T.r_repeat) marks.push([0.44, 0.56, C.yellow]);
    if (t > T.r_dead) marks.push([0.08, 0.12, C.red], [0.37, 0.43, C.red], [0.71, 0.76, C.red], [0.9, 0.93, C.red]);
    timelineUI(g, 100, 150, 1720, 420, t, {
      title: 'raw.mp4 — talking head · 10:02', ticks: 10, tc: p => `${Math.floor(p * 10)}:00`, playhead: seg(t, T.maan, T.tip) * 0.95, marks,
      tracks: [{ label: 'V1', color: C.blue, clips: [[0, 1, 'raw.mp4 — 1 lambi recording']] }, { label: 'A1', color: C.cyan, wave: RAWW, clips: [[0, 1]] }],
    });
    const rx = 184, rw = 1616, ly = 245;
    withPop(g, t, T.r_atak, rx + 0.235 * rw, ly, () => pill(g, 'atak gaye', rx + 0.235 * rw, ly, { size: 20, w: 800, align: 'center', color: '#1a1400', fill: C.yellow, stroke: C.yellow }));
    ['Take 1', 'Take 2', 'Take 3'].forEach((s, k) => withPop(g, t, T.r_repeat + 0.3 + k * 0.3, rx + (0.46 + k * 0.04) * rw, ly + 52 * (k % 2), () => pill(g, s, rx + (0.46 + k * 0.04) * rw, ly + 52 * (k % 2), { size: 17, w: 800, align: 'center', color: '#1a1400', fill: C.yellow, stroke: C.yellow })));
    withPop(g, t, T.r_dead + 0.2, rx + 0.73 * rw, ly, () => pill(g, 'dead air = sannata', rx + 0.73 * rw, ly, { size: 20, w: 800, align: 'center', fill: C.red, stroke: C.red }));
    // drop raw.mp4 into public/
    const fk = E(t, T.raw - 0.2, 0.6);
    if (fk > 0) {
      g.save(); g.globalAlpha = fk;
      text(g, 'Desktop', 160, 640, { w: 700, size: 22, color: C.mute, ls: 3 });
      files(g, 1000, 610, 820, 380, t, [
        { name: 'my-video', icon: 'folder', depth: 0, color: C.yellow }, { name: 'public', icon: 'folder', depth: 1, color: C.yellow, hi: C.yellow, hiAt: T.raw + 1.5 },
        { name: 'raw.mp4', icon: 'film', depth: 2, color: C.blue, at: T.raw_drop, hi: C.blue, hiAt: T.raw_drop },
        { name: 'src', icon: 'folder', depth: 1, color: C.yellow },
      ], { title: 'my-video', size: 24, row: 62 });
      const mv = E(t, T.raw + 1.4, Math.max(0.6, T.raw_drop - T.raw - 1.6), 'io');
      const fx0 = 300, fy0 = 800, fx1 = 1190, fy1 = 730;
      const x = lerp(fx0, fx1, mv), y = lerp(fy0, fy1, mv) - Math.sin(mv * Math.PI) * 90;
      if (t < T.raw_drop) {
        g.save(); g.translate(x, y); g.scale(1 - 0.3 * mv, 1 - 0.3 * mv);
        glass(g, -70, -80, 140, 160, { r: 18, fill: 'rgba(20,23,36,0.95)' }); icon(g, 'film', 0, -15, 64, C.blue);
        text(g, 'raw.mp4', 0, 55, { w: 700, size: 22, color: C.ink, align: 'center' });
        g.restore();
        if (mv > 0) cursor(g, x + 30, y + 30);
      }
      g.restore();
    }
  },
};
fx(T.r_atak, 'pop', 0.4, -0.4); [0, 1, 2].forEach(k => fx(T.r_repeat + 0.3 + k * 0.3, 'pop', 0.35)); fx(T.r_dead + 0.2, 'error_002', 0.35, 0.4);
fx(T.raw - 0.2, 'whoosh-soft', 0.35); fx(T.raw_drop, 'drop_002', 0.6, 0.4);

// ------------------------------------------------------------------ pro tip: transcript vs transcript + waveform
function wordWave(g, x, y, w, h, cutAt, o = {}) {
  // three words: bars with syllables, the last one has a soft decaying tail
  const n = 120, r = rng(3);
  for (let i = 0; i < n; i++) {
    const p = i / n; let v;
    if (p < 0.25) v = 0.5 + 0.45 * Math.abs(Math.sin(p * 40));
    else if (p < 0.3) v = 0.04;
    else if (p < 0.55) v = 0.55 + 0.4 * Math.abs(Math.sin(p * 33));
    else if (p < 0.6) v = 0.05;
    else if (p < 0.78) v = 0.6 + 0.35 * Math.abs(Math.sin(p * 29));
    else if (p < 0.9) v = 0.6 * Math.exp(-(p - 0.78) * 22) + 0.03;
    else v = 0.03;
    v *= 0.85 + 0.15 * r();
    const bx = x + p * w, bh = Math.max(3, v * h);
    const kept = p < cutAt;
    g.fillStyle = kept ? (o.col || C.cyan) : hexA(C.red, 0.45);
    g.fillRect(bx, y + h / 2 - bh / 2, w / n * 0.62, bh);
  }
  ['aaj', 'hum', 'seekhenge'].forEach((s, k) => text(g, s, x + [0.12, 0.42, 0.72][k] * w, y + h + 26, { w: 700, size: 22, color: C.dim, align: 'center' }));
  const cx = x + cutAt * w;
  g.save(); g.strokeStyle = o.cutCol || C.claude; g.lineWidth = 4; g.setLineDash([10, 8]); g.beginPath(); g.moveTo(cx, y - 18); g.lineTo(cx, y + h + 8); g.stroke(); g.setLineDash([]);
  g.fillStyle = o.cutCol || C.claude; g.beginPath(); g.moveTo(cx - 12, y - 30); g.lineTo(cx + 12, y - 30); g.lineTo(cx, y - 14); g.fill(); g.restore();
}
export const proTip = {
  a: T.tip, b: T.p1, tr: { type: 'wipe', dur: 0.6 },
  draw(g, t) {
    withPop(g, t, T.tip, 220, 130, () => pill(g, 'PRO TIP', 220, 130, { size: 28, w: 900, align: 'center', icon: 'bolt', iconColor: '#1a1400', color: '#1a1400', fill: C.yellow, stroke: C.yellow }));
    kicker(g, 'JO ZYADA TAR TUTORIALS NAHI BATATE', 360, 131, t, T.tip + 0.8, { color: C.dim, size: 22 });
    const rows = [
      { at: T.t_only, y: 220, title: 'Sirf transcript se cut', cut: 0.81, res: T.t_jerky, good: false },
      { at: T.t_wave, y: 590, title: 'Transcript + Waveform', cut: 0.91, res: T.t_match, good: true },
    ];
    rows.forEach(R => slideIn(g, t, R.at, 0, 40, () => {
      glass(g, 100, R.y, 1720, 330, { r: 26, fill: 'rgba(16,19,29,0.92)', glow: t > R.res ? hexA(R.good ? C.green : C.red, 0.8) : null, glowA: seg(t, R.res, R.res + 0.4) });
      text(g, R.title, 150, R.y + 60, { w: 800, size: 38, fam: 'title', color: C.ink });
      if (R.good) { icon(g, 'wave', 640, R.y + 60, 34, C.cyan); text(g, '+  word timings', 670, R.y + 61, { w: 600, size: 24, color: C.dim }); }
      else { icon(g, 'type', 600, R.y + 60, 30, C.dim); text(g, 'words ke hisaab se', 630, R.y + 61, { w: 600, size: 24, color: C.dim }); }
      const ck = E(t, R.at + 0.8, 0.8, 'io');
      wordWave(g, 150, R.y + 120, 1100, 130, lerp(1, R.cut, ck), { col: C.cyan, cutCol: R.good ? C.green : C.red });
      if (t > R.res) withPop(g, t, R.res, 1560, R.y + 185, () => {
        pill(g, R.good ? 'Natural cut' : 'Jerky audio', 1560, R.y + 185, { size: 40, w: 900, align: 'center', icon: R.good ? 'check' : 'cross', iconColor: R.good ? '#06210f' : '#fff', color: R.good ? '#06210f' : '#fff', fill: R.good ? C.green : C.red, stroke: R.good ? C.green : C.red });
        text(g, R.good ? 'aawaz poori, cut silence par' : 'aakhiri shabd beech mein kata', 1560, R.y + 265, { w: 600, size: 24, color: C.dim, align: 'center' });
      });
    }, { d: 0.6 }));
  },
};
fx(T.tip, 'sparkle', 0.45, -0.5); fx(T.t_only, 'whoosh-soft', 0.35); fx(T.t_only + 1.6, 'snip', 0.5); fx(T.t_jerky, 'glitch', 0.4); fx(T.t_jerky + 0.05, 'error_004', 0.35);
fx(T.t_wave, 'whoosh-soft', 0.35); fx(T.t_wave + 1.6, 'snip', 0.45); fx(T.t_match, 'confirmation_002', 0.45);

// ------------------------------------------------------------------ exact prompt window (used for both prompts)
function promptScene(g, t, o) {
  withPop(g, t, o.a + 0.1, 260, 120, () => pill(g, o.label, 260, 120, { size: 26, w: 900, align: 'center', icon: 'chat', iconColor: '#1a0f0a', color: '#1a0f0a', fill: C.claude, stroke: C.claude }));
  withPop(g, t, o.a + 0.6, 640, 120, () => pill(g, 'Screenshot le lo', 640, 120, { size: 22, w: 700, align: 'center', icon: 'image', iconColor: C.claude2, color: C.dim }));
  const cps = o.text.length / Math.max(1, o.q1 - o.q0 - 0.3);
  claudeCode(g, 120, 180, 1680, 580, t, { welcome: false, glow: hexA(C.claude, 0.7), glowA: 0.6, prompt: o.text, pAt: o.q0, pCps: cps, pSize: 29, title: 'claude  ~/my-video' });
  o.chips.forEach(([s, ic, at], k) => {
    const x = 120 + (k % 3) * 565, y = 810 + Math.floor(k / 3) * 92;
    slideIn(g, t, at, 0, 26, () => {
      const on = t < at + 1.4;
      glass(g, x, y, 545, 74, { r: 37, fill: on ? 'rgba(40,26,20,0.95)' : 'rgba(20,23,36,0.92)', glow: on ? hexA(C.claude, 0.9) : null, glowA: 1 - seg(t, at + 0.6, at + 1.4) });
      icon(g, ic, x + 42, y + 37, 28, C.claude);
      text(g, s, x + 76, y + 38, { w: 700, size: 26, color: C.ink });
    }, { d: 0.45 });
  });
}
export const prompt1 = {
  a: T.p1, b: T.work, tr: { type: 'zoom' },
  draw(g, t) {
    promptScene(g, t, {
      a: T.p1, label: 'EXACT PROMPT #1', text: PROMPT1, q0: T.p1_q, q1: T.p1_end,
      chips: [['Whisper word timestamps', 'mic', T.p1_whisper], ['FFmpeg waveform check', 'wave', T.p1_wave], ['Silence > 0.4 s hatao', 'cross', T.p1_04],
        ['Sirf last clean take', 'check', T.p1_take], ['50 ms buffer + crossfade', 'layers', T.p1_50], ['public/clean.mp4', 'film', T.p1_save]],
    });
  },
};
fx(T.p1 + 0.1, 'pop', 0.45, -0.5); fx(T.p1_q, 'typing', 0.22); fx(T.p1_q + 9, 'typing', 0.2); fx(T.p1_q + 18, 'typing', 0.2);
[T.p1_whisper, T.p1_wave, T.p1_04, T.p1_take, T.p1_50, T.p1_save].forEach((at, k) => fx(at, 'select_002', 0.35, -0.5 + (k % 3) * 0.5));

// ------------------------------------------------------------------ Claude does the cut
export const work = {
  a: T.work, b: T.prem, tr: { type: 'slide', dir: 1 },
  draw(g, t) {
    claudeCode(g, 100, 150, 1000, 800, t, {
      welcome: false, prompt: 'Prompt #1 → raw.mp4 ko clean karo (silence, bad takes, crossfade)', pSize: 22, title: 'claude  ~/my-video',
      steps: [
        { at: T.w_script, text: 'Write(cut_silence.py)', sub: 'script ready', done: T.w_script + 0.9 },
        { at: T.w_trans, text: 'Bash(whisper raw.mp4 --word-timestamps)', sub: '1,842 words · waveform checked', done: T.w_trans + 1.6 },
        { at: T.w_takes, text: 'Bad takes + silences list', sub: '14 repeats · 61 silences > 0.4 s', done: T.w_takes + 1.3 },
        { at: T.w_ff, text: 'Bash(ffmpeg … acrossfade=d=0.05)', sub: '75 cuts applied', done: T.w_ff + 1.6 },
        { at: T.w_crisp, text: 'Saved public/clean.mp4  ✓', kind: 'say', size: 24 },
      ],
    });
    // before / after bars
    const X = 1160, Wd = 660;
    slideIn(g, t, T.work + 0.4, 40, 0, () => {
      glass(g, X - 20, 150, Wd + 40, 800, { r: 24, fill: 'rgba(16,19,29,0.9)' });
      text(g, 'raw.mp4', X + 20, 230, { w: 700, size: 28, color: C.dim });
      text(g, '10:02', X + Wd, 230, { fam: 'mono', w: 700, size: 28, color: C.dim, align: 'right' });
      g.save(); rr(g, X + 20, 260, Wd - 40, 90, 12); g.fillStyle = hexA(C.cyan, 0.12); g.fill(); g.clip();
      drawWave(g, X + 24, 264, Wd - 48, 82, RAWW, { color: (p) => [[0.08, 0.12], [0.22, 0.25], [0.37, 0.43], [0.56, 0.58], [0.71, 0.76], [0.9, 0.93]].some(([a, b]) => p >= a && p <= b) && t > T.w_takes ? C.red : C.cyan });
      g.restore();
      const sk = E(t, T.w_ff, 1.8, 'io');
      const dur = lerp(602, 401, sk), mm = Math.floor(dur / 60), ss = Math.floor(dur % 60);
      text(g, 'clean.mp4', X + 20, 440, { w: 700, size: 28, color: t > T.w_ff ? C.ink : C.mute });
      text(g, `${mm}:${String(ss).padStart(2, '0')}`, X + Wd, 440, { fam: 'mono', w: 700, size: 28, color: t > T.w_ff ? C.green : C.mute, align: 'right' });
      const bw = (Wd - 40) * lerp(1, 0.667, sk) * (t > T.w_ff ? 1 : 0);
      if (bw > 0) { g.save(); rr(g, X + 20, 470, bw, 90, 12); g.fillStyle = hexA(C.green, 0.14); g.fill(); g.clip(); drawWave(g, X + 24, 474, Wd - 48, 82, RAWW.filter((_, i) => ![[0.08, 0.12], [0.22, 0.25], [0.37, 0.43], [0.56, 0.58], [0.71, 0.76], [0.9, 0.93]].some(([a, b]) => i / 260 >= a && i / 260 <= b)), { color: C.green }); g.restore(); }
      if (t > T.w_crisp) {
        withPop(g, t, T.w_crisp, X + Wd / 2, 680, () => { counter(g, 3.3, X + Wd / 2, 680, { fmt: () => '−3:21', size: 110, color: C.green, glow: hexA(C.green, 0.5) }); });
        withPop(g, t, T.w_crisp + 0.4, X + Wd / 2, 800, () => pill(g, 'Crisp rough cut ready', X + Wd / 2, 800, { size: 30, w: 800, align: 'center', icon: 'check', iconColor: '#06210f', color: '#06210f', fill: C.green, stroke: C.green }));
      }
    });
  },
};
[T.w_script, T.w_trans, T.w_takes, T.w_ff].forEach((a, k) => fx(a, 'tick_002', 0.35, -0.4));
fx(T.w_ff + 0.2, 'snip', 0.45, 0.4); fx(T.w_ff + 0.8, 'snip', 0.4, 0.4); fx(T.w_crisp, 'ding', 0.45, 0.3);

// ------------------------------------------------------------------ Premiere alternative: disable, not delete
export const premiere = {
  a: T.prem, b: T.s2, tr: { type: 'up' },
  draw(g, t) {
    headline(g, 'Premiere Pro user ho?', 100, 140, t, T.prem + 0.1, { size: 64, align: 'left' });
    withPop(g, t, T.prem_ae, 1240, 135, () => pill(g, 'AutoEdit Creator Mode', 1240, 135, { size: 26, w: 700, align: 'center', icon: 'layers', iconColor: C.violet }));
    withPop(g, t, T.prem_vu, 1640, 135, () => pill(g, 'video-use', 1640, 135, { size: 26, w: 700, align: 'center', icon: 'terminal', iconColor: C.green }));
    const off = k => t > T.disable_w + k * 0.25 && !(k === 1 && t > T.review + 1.6);
    const st = k => (off(k) ? 'off' : '');
    timelineUI(g, 100, 220, 1720, 440, t, {
      title: 'Premiere Pro — Sequence 01 (Claude rough cut)', ticks: 10, playhead: seg(t, T.prem, T.s2),
      tracks: [
        { label: 'V1', color: C.violet, clips: [[0, 0.14, 'take A'], [0.14, 0.22, 'retake', st(0)], [0.22, 0.43, 'take B'], [0.43, 0.5, 'atka', st(1)], [0.5, 0.74, 'take C'], [0.74, 0.8, 'silence', st(2)], [0.8, 1, 'take D']] },
        { label: 'A1', color: C.green, wave: RAWW, clips: [[0, 0.14], [0.14, 0.22, '', st(0)], [0.22, 0.43], [0.43, 0.5, '', st(1)], [0.5, 0.74], [0.74, 0.8, '', st(2)], [0.8, 1]] },
      ],
    });
    // cursor re-enables one clip
    if (t > T.review) {
      const mv = E(t, T.review, 1.4, 'io'), cx = lerp(1500, 184 + 0.465 * 1616, mv), cy = lerp(900, 360, mv);
      cursor(g, cx, cy, seg(t, T.review + 1.5, T.review + 1.9));
    }
    slideIn(g, t, T.disable_w, 0, 30, () => {
      glass(g, 100, 720, 1720, 220, { r: 26, fill: 'rgba(16,19,29,0.92)' });
      icon(g, 'eye-off', 200, 830, 70, C.violet);
      headline(g, 'Delete nahi — *Disable*', 290, 805, t, T.disable_w + 0.1, { size: 64, align: 'left', acc: C.violet });
      const rk = E(t, T.review, 0.5); g.save(); g.globalAlpha = rk; text(g, 'Baad mein har cut khud review karke ON / OFF kar sakte ho', 292, 880, { w: 500, size: 30, color: C.dim }); g.restore();
    });
  },
};
fx(T.prem_ae, 'pop', 0.4, 0.3); fx(T.prem_vu, 'pop', 0.4, 0.6); [0, 1, 2].forEach(k => fx(T.disable_w + k * 0.25, 'toggle_002', 0.45, -0.3 + k * 0.3)); fx(T.review + 1.5, 'click', 0.5);

// ------------------------------------------------------------------ step 2 card + rough → high retention
export const step2Card = {
  a: T.s2, b: T.remo, tr: { type: 'zoom', dur: 0.6 },
  draw(g, t) {
    const up = E(t, T.s2_hr, 0.8, 'io');
    g.save(); g.translate(0, -up * 230);
    chapterCard(g, t, T.s2_card - 0.3, '2', 'Motion graphics + captions', 'Zooms, lower thirds aur B-roll overlays');
    g.restore();
    if (up > 0) {
      g.save(); g.globalAlpha = up;
      player(g, 300, 560, 560, 315, t, { controls: false, talk: true });
      text(g, 'Rough cut', 580, 920, { w: 700, size: 30, color: C.dim, align: 'center' });
      arrow(g, 900, 717, 1040, 717, E(t, T.s2_hr + 0.5, 0.5), C.claude, { lw: 6 });
      player(g, 1080, 560, 560, 315, t, { controls: false, zoom: 1.05 + 0.03 * Math.sin(t * 1.4), captions: loopWords('high retention edit ready', T.s2_hr + 0.8, T.remo, 0.38), lower: { at: T.s2_hr + 1.2, name: 'CLAUDE EDIT', sub: '@anshul_rathaur47' }, glow: hexA(C.claude, 0.8), glowA: 0.7 });
      text(g, 'High-retention edit', 1360, 920, { w: 800, size: 30, color: C.ink, align: 'center' });
      g.restore();
      [['Motion graphics', T.s2_mg], ['Dynamic captions', T.s2_mg + 1.65], ['Zooms', T.s2_mg + 3.0], ['B-roll overlays', T.s2_mg + 3.8]].forEach(([s, at], k) =>
        withPop(g, t, at, 340 + k * 410, 1000, () => pill(g, s, 340 + k * 410, 1000, { size: 26, w: 700, align: 'center', icon: 'check', iconColor: C.claude })));
    }
  },
};
fx(T.s2_card - 0.35, 'whoosh-deep', 0.55); fx(T.s2_card - 0.1, 'boom-hit', 0.5); fx(T.s2_hr, 'whoosh-soft', 0.4);
[0, 1.65, 3.0, 3.8].forEach(d => fx(T.s2_mg + d, 'pop', 0.35));

// ------------------------------------------------------------------ Remotion: 30 fps = 30 frames
export const fpsScene = {
  a: T.remo, b: T.list, tr: { type: 'slide', dir: 1 },
  draw(g, t) {
    // react-ish atom
    const ak = E(t, T.remo, 0.7, 'back');
    g.save(); g.translate(210, 175); g.scale(ak, ak); g.strokeStyle = C.cyan; g.lineWidth = 4;
    for (let k = 0; k < 3; k++) { g.save(); g.rotate(k * Math.PI / 3 + t * 0.3); g.beginPath(); g.ellipse(0, 0, 70, 26, 0, 0, TAU); g.stroke(); g.restore(); }
    g.fillStyle = C.cyan; g.beginPath(); g.arc(0, 0, 10, 0, TAU); g.fill(); g.restore();
    headline(g, 'Remotion = *code se video*', 320, 175, t, T.remo + 0.1, { size: 74, align: 'left', acc: C.cyan });
    kicker(g, 'CONCEPT BAHUT SIMPLE HAI', 324, 250, t, T.concept, { color: C.dim });
    // film strip of 30 frames
    const fk = E(t, T.fps, 0.6);
    if (fk > 0) {
      g.save(); g.globalAlpha = fk;
      const x0 = 150, y0 = 380, tw = 50, th = 160, gap = 4;
      g.fillStyle = '#0b0c12'; rr(g, x0 - 20, y0 - 40, 30 * (tw + gap) + 36, th + 80, 16); g.fill();
      for (let i = 0; i < 64; i++) { g.fillStyle = 'rgba(255,255,255,0.18)'; rr(g, x0 - 12 + i * 25.4, y0 - 28, 12, 14, 3); g.fill(); rr(g, x0 - 12 + i * 25.4, y0 + th + 14, 12, 14, 3); g.fill(); }
      const cur = Math.floor(((t - T.fps) % 1.0) * 30);
      for (let i = 0; i < 30; i++) {
        const x = x0 + i * (tw + gap), on = i === cur, k = pop(t, T.fps + i * 0.03, 0.3);
        if (k <= 0) continue;
        g.save(); g.globalAlpha *= clamp(k);
        rr(g, x, y0, tw, th, 6); g.fillStyle = on ? hexA(C.claude, 0.55) : 'rgba(40,46,70,0.9)'; g.fill();
        if (t > T.r_design) { // each frame is a little design
          g.fillStyle = hexA([C.blue, C.violet, C.pink][i % 3], 0.6); g.fillRect(x + 8, y0 + 20 + (i % 5) * 4, tw - 16, 30);
          g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(x + 8, y0 + 100, (tw - 16) * (0.4 + 0.6 * ((i * 7) % 10) / 10), 6); g.fillRect(x + 8, y0 + 114, (tw - 16) * 0.5, 6);
        }
        text(g, String(i + 1), x + tw / 2, y0 + th - 16, { fam: 'mono', w: 600, size: 14, color: on ? C.ink : C.mute, align: 'center' });
        g.restore();
      }
      // bracket
      g.strokeStyle = C.claude; g.lineWidth = 3; g.beginPath(); g.moveTo(x0, y0 + th + 60); g.lineTo(x0, y0 + th + 75); g.lineTo(x0 + 30 * (tw + gap) - gap, y0 + th + 75); g.lineTo(x0 + 30 * (tw + gap) - gap, y0 + th + 60); g.stroke();
      text(g, '1 second', x0 + 15 * (tw + gap), y0 + th + 105, { w: 700, size: 30, color: C.claude2, align: 'center' });
      g.restore();
    }
    withPop(g, t, T.fr30, 480, 790, () => {
      glass(g, 150, 720, 660, 140, { r: 24, fill: 'rgba(20,23,36,0.95)' });
      text(g, '30 FPS', 200, 790, { w: 900, size: 64, fam: 'title', color: C.claude });
      text(g, '= 30 frames / sec', 450, 792, { w: 700, size: 34, color: C.ink });
    });
    withPop(g, t, T.r_design, 480, 920, () => pill(g, 'Har frame = ek design', 480, 920, { size: 30, w: 700, align: 'center', icon: 'layers', iconColor: C.violet }));
    slideIn(g, t, T.math, 0, 30, () => {
      glass(g, 1300, 700, 520, 300, { r: 24, fill: 'rgba(14,16,26,0.95)' });
      text(g, 'frame = second × 30', 1340, 760, { fam: 'mono', w: 600, size: 28, color: C.ink });
      text(g, '1:10  →  frame 2100', 1340, 810, { fam: 'mono', w: 600, size: 28, color: C.dim });
      const mk = E(t, T.math_claude, 0.5);
      g.save(); g.globalAlpha = mk; spark(g, 1360, 920, 22, C.claude, t); text(g, 'Ye math Claude karega', 1400, 921, { w: 800, size: 30, color: C.green }); g.restore();
    });
  },
};
fx(T.remo, 'whoosh-soft', 0.4); fx(T.fps, 'camera-shutter', 0.45); fx(T.fr30, 'pop', 0.45); fx(T.r_design, 'pop', 0.35); fx(T.math, 'whoosh-soft', 0.3); fx(T.math_claude, 'sparkle', 0.4);

// ------------------------------------------------------------------ the four things to build
const GF = [['Word-by-word captions', 'cc', 'g1', C.yellow], ['Punch-in zoom 1.08x', 'zoom', 'g2', C.blue], ['Lower thirds + chapter cards', 'type', 'g3', C.violet], ['B-roll / screen overlays', 'image', 'g4', C.pink]];
function screenshot(g, x, y, w, h, t) {
  g.save(); rr(g, x, y, w, h, 10); g.clip(); g.fillStyle = '#0d1117'; g.fillRect(x, y, w, h);
  g.fillStyle = '#161b22'; g.fillRect(x, y, w, 30);
  ['#FF5F57', '#FEBC2E', '#28C840'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(x + 16 + i * 16, y + 15, 5, 0, TAU); g.fill(); });
  const L = [['$ npx create-video --yes --blank my-video', C.ink], ['✓ Created my-video', C.green], ['$ npx remotion skills add', C.ink], ['✓ remotion-best-practices', C.green], ['$ npm run dev', C.ink]];
  L.forEach(([s, c], i) => text(g, s, x + 16, y + 56 + i * 30, { fam: 'mono', w: 500, size: 16, color: c }));
  g.restore();
  text(g, 'demo.png', x + w - 12, y + h - 16, { w: 700, size: 16, color: C.mute, align: 'right' });
}
export const fourFeatures = {
  a: T.list, b: T.p2, tr: { type: 'zoom' },
  draw(g, t) {
    kicker(g, 'EK HI PROMPT MEIN YE SAB', 100, 140, t, T.list + 0.1);
    let act = -1; GF.forEach((f, i) => { if (t >= T[f[2]]) act = i; });
    const X = 100, Y = 190, Wd = 1080, Hd = 608;
    let zoom = 1, caps = null, lower = null, inset = null, cover = null;
    if (act === 0) caps = loopWords('ek ek shabd bolne ke saath yellow highlight aur halka bounce', T.g1 + 0.3, T.g2, 0.36);
    if (act >= 1) caps = loopWords('viewer ka dhyan screen par bana rahe', T.g2, T.p2, 0.38);
    if (act === 1) zoom = 1 + 0.08 * (0.5 - 0.5 * Math.cos((t - T.g2) * TAU / 4.5));
    if (act >= 1) zoom = act === 1 ? zoom : 1 + 0.04 * (0.5 - 0.5 * Math.cos((t - T.g2) * TAU / 5));
    if (act === 2) {
      lower = { at: T.g3 + 5.5, name: 'Anshul Rathaur', sub: '@anshul_rathaur47' };
      const ck = life(t, T.g3 + 0.4, T.g3 + 4.4, 0.4, 0.4);
      if (ck > 0) cover = (x, y, w, h) => {
        g.save(); g.globalAlpha = ck; const sx = (1 - ease.out(seg(t, T.g3 + 0.4, T.g3 + 0.9))) * w;
        g.fillStyle = 'rgba(8,9,16,0.92)'; g.fillRect(x + sx, y, w, h); g.fillStyle = C.violet; g.fillRect(x + sx, y, 10, h);
        text(g, 'CHAPTER 2', x + sx + 80, y + h / 2 - 50, { w: 800, size: 26, color: C.violet, ls: 6 });
        text(g, 'Setup kaise karein', x + sx + 80, y + h / 2 + 15, { w: 900, size: 60, fam: 'title', color: C.ink });
        g.restore();
      };
    }
    if (act === 3) {
      const bk = E(t, T.g4 + 2.6, 0.7, 'out5');
      if (bk > 0) inset = (x, y, w, h) => { const sx = x + w / 2 + (1 - bk) * w / 2; g.fillStyle = '#05060a'; g.fillRect(sx, y, w / 2, h); screenshot(g, sx + 16, y + 60, w / 2 - 32, h - 140, t); };
    }
    player(g, X, Y, Wd, Hd, t, { zoom, captions: caps, lower, inset, cover, px: act === 3 && t > T.g4 + 2.6 ? 0.3 : 0.5, tc: '01:10 / 06:41', progress: seg(t, T.list, T.p2), glow: act >= 0 ? hexA(GF[act][3], 0.7) : null, glowA: 0.6 });
    if (act === 1) withPop(g, t, T.g2 + 0.3, X + Wd - 90, Y + 50, () => pill(g, `${zoom.toFixed(2)}x`, X + Wd - 90, Y + 50, { size: 24, fam: 'mono', w: 700, align: 'center', fill: hexA(C.blue, 0.85) }));
    GF.forEach(([s, ic, c, col], i) => {
      const y = 260 + i * 160, at = T[c], on = act === i, done = act > i;
      slideIn(g, t, at, 50, 0, () => {
        glass(g, 1240, y - 60, 580, 120, { r: 22, fill: on ? 'rgba(28,26,34,0.96)' : 'rgba(20,23,36,0.9)', glow: on ? hexA(col, 0.9) : null, glowA: 1 });
        rr(g, 1262, y - 38, 76, 76, 18); g.fillStyle = hexA(col, on ? 0.3 : 0.14); g.fill(); icon(g, ic, 1300, y, 38, col);
        text(g, String(i + 1), 1800, y - 30, { w: 800, size: 22, fam: 'mono', color: C.mute, align: 'right' });
        font(g, 700, 30); wrap(g, s, 400).forEach((ln, k, arr) => text(g, ln, 1362, y + (k - (arr.length - 1) / 2) * 36, { w: 700, size: 30, color: on || done ? C.ink : C.dim }));
      });
    });
  },
};
GF.forEach(([, , c], i) => fx(T[c], 'whoosh-soft', 0.4, 0.5)); fx(T.g3 + 0.4, 'whoosh-fast', 0.4, -0.3); fx(T.g3 + 5.5, 'swoosh-reverse', 0.35, -0.3); fx(T.g4 + 2.6, 'whoosh-fast', 0.45, -0.2);

// ------------------------------------------------------------------ prompt 2
export const prompt2 = {
  a: T.p2, b: T.code, tr: { type: 'wipe', dur: 0.6 },
  draw(g, t) {
    promptScene(g, t, {
      a: T.p2, label: 'EXACT PROMPT #2', text: PROMPT2, q0: T.p2_q, q1: T.p2_end,
      chips: [['1920x1080 · 30 fps', 'film', T.p2_res], ['Base: public/clean.mp4', 'folder', T.p2_base], ['3 s dark title card', 'type', T.p2_title],
        ['Yellow word captions', 'cc', T.p2_cap], ['Zoom har 5 second', 'zoom', T.p2_zoom], ['demo.png @ 1:10 · 4 s', 'image', T.p2_demo]],
    });
  },
};
fx(T.p2 + 0.1, 'pop', 0.45, -0.5); fx(T.p2_q, 'typing', 0.22); fx(T.p2_q + 10, 'typing', 0.2); fx(T.p2_q + 20, 'typing', 0.2);
[T.p2_res, T.p2_base, T.p2_title, T.p2_cap, T.p2_zoom, T.p2_demo].forEach((at, k) => fx(at, 'select_002', 0.35, -0.5 + (k % 3) * 0.5));

// ------------------------------------------------------------------ Remotion Studio live feedback
export const liveStudio = {
  a: T.code, b: T.aud, tr: { type: 'slide', dir: 1 },
  draw(g, t) {
    const fbk = E(t, T.fb_done, 0.9, 'io');
    const playing = t > T.play_btn;
    remotionStudio(g, 70, 140, 1240, 820, t, {
      playhead: playing ? 0.18 + (t - T.play_btn) * 0.012 : 0.18, frameLabel: undefined,
      preview: (x, y, w, h) => {
        room(g, x, y, w, h, t, { r: 0, ps: 1.25, zoom: 1 + 0.03 * Math.sin(t * 1.2) });
        if (playing) captions(g, x, y, w, h, t, loopWords('aaj hum seekhenge claude se video editing', T.play_btn + 0.2, T.aud, 0.36), { lift: lerp(60, 140, fbk), size: lerp(30, 40, fbk), shadow: fbk > 0.5 });
        const s = h / 600;
        if (t > T.fb_problem && t < T.fb_done) { g.save(); g.strokeStyle = C.red; g.lineWidth = 3; g.setLineDash([10, 8]); g.strokeRect(x + w * 0.18, y + h - 100 * s, w * 0.64, 80 * s); g.restore(); text(g, 'thode neeche · font chhota', x + w / 2, y + h - 120 * s, { w: 700, size: 18, color: C.red, align: 'center' }); }
        if (t > T.fb_done && t < T.fb_done + 3) { g.save(); g.globalAlpha = 1 - seg(t, T.fb_done + 2.2, T.fb_done + 3); g.strokeStyle = C.green; g.lineWidth = 3; g.setLineDash([10, 8]); g.strokeRect(x + w * 0.15, y + h - 180 * s, w * 0.7, 90 * s); g.setLineDash([]); arrow(g, x + w * 0.88, y + h - 50 * s, x + w * 0.88, y + h - 140 * s, 1, C.green, { lw: 4 }); text(g, '80 px ↑', x + w * 0.88 + 14, y + h - 90 * s, { w: 800, size: 20, color: C.green }); g.restore(); }
        if (t > T.live) { const pk = 0.5 + 0.5 * Math.sin(t * 6); rr(g, x + 16, y + 16, 104, 36, 18); g.fillStyle = 'rgba(0,0,0,0.6)'; g.fill(); g.fillStyle = hexA(C.red, 0.6 + 0.4 * pk); g.beginPath(); g.arc(x + 38, y + 34, 8, 0, TAU); g.fill(); text(g, 'LIVE', x + 54, y + 35, { w: 800, size: 20, color: C.ink }); }
        if (!playing) { g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x, y, w, h); g.beginPath(); g.arc(x + w / 2, y + h / 2, 50, 0, TAU); g.fillStyle = 'rgba(255,255,255,0.9)'; g.fill(); icon(g, 'play', x + w / 2 + 4, y + h / 2, 44, '#111'); }
      },
    });
    if (t > T.play_btn - 0.6 && t < T.play_btn + 0.6) cursor(g, 650, 640, seg(t, T.play_btn, T.play_btn + 0.4));
    claudeCode(g, 1340, 140, 510, 820, t, {
      welcome: false, title: 'claude', pSize: 20,
      prompt: t > T.fb_q - 0.5 ? 'captions ko 80 pixel upar shift karo, font size badhao aur halka black shadow daal do' : '', pAt: T.fb_q, pCps: 84 / Math.max(1, T.fb_end - T.fb_q),
      steps: [
        { at: T.code + 0.2, text: 'Write(MainVideo.tsx)', sub: 'composition ready', done: T.code + 1.2, size: 19 },
        { at: T.code + 0.8, text: 'Write(Captions.tsx)', sub: 'yellow highlight', done: T.code + 1.8, size: 19 },
        { at: T.fb_done, text: 'Edit(Captions.tsx)', sub: 'bottom +80 · size ↑ · shadow', done: T.fb_done + 0.9, size: 19 },
      ],
    });
  },
};
fx(T.code + 1.2, 'confirmation_001', 0.35, 0.5); fx(T.play_btn, 'click', 0.5); fx(T.live, 'pop', 0.4); fx(T.fb_problem, 'error_002', 0.3);
fx(T.fb_q, 'typing', 0.22, 0.5); fx(T.fb_done, 'whoosh-soft', 0.35); fx(T.fb_done + 0.9, 'ding', 0.4, 0.3);

// ------------------------------------------------------------------ audio matters
export const audioWhy = {
  a: T.aud, b: T.s3_card, tr: { type: 'zoom' },
  draw(g, t) {
    withPop(g, t, T.aud + 0.1, W / 2, 200, () => pill(g, 'Visuals: kamaal', W / 2, 200, { size: 34, w: 800, align: 'center', icon: 'check', iconColor: C.green }));
    const flat = E(t, T.aud_feeka + 0.5, 1.0, 'io');
    const cx = W / 2, cy = 480, sk = E(t, T.aud_but, 0.6, 'back');
    if (sk > 0) {
      g.save(); g.globalAlpha = clamp(sk);
      for (let k = 0; k < 4; k++) { const ph = ((t * 0.8 + k * 0.25) % 1); g.strokeStyle = hexA(flat > 0.5 ? C.mute : C.claude, (1 - ph) * 0.6 * (1 - flat * 0.8)); g.lineWidth = 5; g.beginPath(); g.arc(cx, cy, 90 + ph * 200, -0.7, 0.7); g.stroke(); g.beginPath(); g.arc(cx, cy, 90 + ph * 200, Math.PI - 0.7, Math.PI + 0.7); g.stroke(); }
      g.beginPath(); g.arc(cx, cy, 95, 0, TAU); g.fillStyle = '#12141f'; g.fill(); g.strokeStyle = hexA(flat > 0.5 ? C.red : C.claude, 0.9); g.lineWidth = 4; g.stroke();
      icon(g, 'speaker', cx, cy, 90, flat > 0.5 ? C.mute : C.ink);
      if (flat > 0.5) { g.strokeStyle = C.red; g.lineWidth = 8; g.lineCap = 'round'; const k = seg(flat, 0.5, 1); g.beginPath(); g.moveTo(cx - 70, cy - 70); g.lineTo(cx - 70 + 140 * k, cy - 70 + 140 * k); g.stroke(); }
      g.restore();
    }
    headline(g, 'Audio feeka = video *amateur*', W / 2, 800, t, T.aud_feeka, { size: 84, acc: C.red });
    const k2 = E(t, T.aud_feeka + 1.5, 0.6); g.save(); g.globalAlpha = k2; text(g, 'Sound design hi video ko professional banata hai', W / 2, 890, { w: 500, size: 34, color: C.dim, align: 'center' }); g.restore();
  },
};
fx(T.aud + 0.1, 'pop', 0.4); fx(T.aud_but, 'whoosh-deep', 0.4); fx(T.aud_feeka + 0.6, 'downlifter', 0.5);

export const step3Card = {
  a: T.s3_card, b: T.opt, tr: { type: 'zoom', dur: 0.6 },
  draw(g, t) {
    chapterCard(g, t, T.s3_card, '3', 'SFX, music + custom skill', 'Sound design ka poora system');
    withPop(g, t, T.s3_skill, W / 2 - 160, 760, () => pill(g, 'Game-changer: apna Claude editing skill', W / 2 - 160, 760, { size: 32, w: 800, align: 'center', icon: 'spark', iconColor: C.claude, fill: hexA(C.claude, 0.14), stroke: hexA(C.claude, 0.7) }));
  },
};
fx(T.s3_card - 0.05, 'whoosh-deep', 0.55); fx(T.s3_card + 0.2, 'boom-hit', 0.5); fx(T.s3_skill, 'sparkle', 0.45);

// ------------------------------------------------------------------ two SFX options
export const sfxOptions = {
  a: T.opt, b: T.place, tr: { type: 'slide', dir: 1 },
  draw(g, t) {
    headline(g, 'Sound design: *2 options*', W / 2, 120, t, T.opt + 0.1, { size: 60 });
    slideIn(g, t, T.o1, -40, 0, () => {
      glass(g, 100, 190, 830, 780, { r: 28, fill: 'rgba(16,19,29,0.92)', glow: t < T.opt2 ? hexA(C.green, 0.7) : null, glowA: 0.6 });
      text(g, 'OPTION 1', 150, 250, { w: 800, size: 24, color: C.green, ls: 5 });
      text(g, 'Free SFX + music folder', 150, 305, { w: 800, size: 44, fam: 'title', color: C.ink });
      files(g, 150, 360, 730, 560, t, [
        { name: 'public', icon: 'folder', depth: 0, color: C.yellow },
        { name: 'audio', icon: 'folder', depth: 1, color: C.yellow, at: T.o1_folder - 2, hi: C.green, hiAt: T.o1_folder },
        { name: 'whoosh.mp3', icon: 'music', depth: 2, color: C.cyan, at: T.o1_files + 0.2 },
        { name: 'pop.mp3', icon: 'music', depth: 2, color: C.pink, at: T.o1_files + 0.9 },
        { name: 'click.mp3', icon: 'music', depth: 2, color: C.yellow, at: T.o1_files + 1.3 },
        { name: 'bgm_no_copyright.mp3', icon: 'music', depth: 2, color: C.violet, at: T.o1_files + 2.8 },
      ], { title: 'my-video', size: 26, row: 76 });
    });
    slideIn(g, t, T.opt2, 40, 0, () => {
      glass(g, 990, 190, 830, 780, { r: 28, fill: 'rgba(16,19,29,0.92)', glow: hexA(C.violet, 0.7), glowA: 0.6 });
      text(g, 'OPTION 2', 1040, 250, { w: 800, size: 24, color: C.violet, ls: 5 });
      text(g, 'ElevenLabs MCP server', 1040, 305, { w: 800, size: 44, fam: 'title', color: C.ink });
      const ax = 1170, bx = 1640, y = 480;
      g.beginPath(); g.arc(ax, y, 80, 0, TAU); g.fillStyle = '#12141f'; g.fill(); g.strokeStyle = hexA(C.claude, 0.8); g.lineWidth = 3; g.stroke();
      spark(g, ax, y, 38, C.claude, t * 0.5); text(g, 'Claude Code', ax, y + 120, { w: 700, size: 26, color: C.ink, align: 'center' });
      const ck = E(t, T.o2_eleven, 0.8, 'io');
      g.strokeStyle = hexA(C.violet, 0.9); g.lineWidth = 5; g.setLineDash([14, 10]); g.lineDashOffset = -t * 40; g.beginPath(); g.moveTo(ax + 85, y); g.lineTo(ax + 85 + (bx - ax - 170) * ck, y); g.stroke(); g.setLineDash([]);
      if (ck > 0.9) text(g, 'MCP', (ax + bx) / 2, y - 26, { w: 800, size: 22, fam: 'mono', color: C.violet, align: 'center' });
      withPop(g, t, T.o2_eleven, bx, y, () => {
        rr(g, bx - 85, y - 85, 170, 170, 34); g.fillStyle = '#0d0d0f'; g.fill(); g.strokeStyle = hexA(C.violet, 0.8); g.lineWidth = 3; g.stroke();
        g.fillStyle = C.ink; g.fillRect(bx - 22, y - 45, 14, 90); g.fillRect(bx + 8, y - 45, 14, 90);
        text(g, 'ElevenLabs', bx, y + 120, { w: 700, size: 26, color: C.ink, align: 'center' });
      });
      [['riser_custom.mp3', C.cyan], ['whoosh_soft.mp3', C.pink], ['lofi_bgm.mp3', C.violet]].forEach(([s, col], k) => withPop(g, t, T.o2_gen + 0.8 + k * 0.6, 1405, 700 + k * 80, () => {
        pill(g, s, 1405, 700 + k * 80, { size: 26, w: 700, align: 'center', icon: 'music', iconColor: col, fill: 'rgba(30,30,44,0.95)' });
        spark(g, 1405 + 190, 685 + k * 80, 10, C.yellow, t * 2);
      }));
    });
  },
};
fx(T.o1, 'whoosh-soft', 0.35, -0.5); [0.2, 0.9, 1.3, 2.8].forEach((d, k) => fx(T.o1_files + d, ['whoosh-fast', 'pop', 'click', 'tick_001'][k], 0.4, -0.5));
fx(T.opt2, 'whoosh-soft', 0.35, 0.5); fx(T.o2_eleven + 0.6, 'switch_002', 0.45, 0.5); [0, 1, 2].forEach(k => fx(T.o2_gen + 0.8 + k * 0.6, 'sparkle', 0.3, 0.5));

// ------------------------------------------------------------------ SFX placement + ducking
export const placement = {
  a: T.place, b: T.hack, tr: { type: 'up' },
  draw(g, t) {
    const gfx = [[0.02, 0.12, 'Title card'], [0.38, 0.5, 'Screenshot'], [0.7, 0.8, 'Title card']];
    const txt = [[0.2, 0.25, 'highlight'], [0.56, 0.61, 'highlight'], [0.86, 0.9, 'highlight']];
    const sfxClips = [];
    if (t > T.pl_whoosh + 2.8) gfx.forEach(([a]) => sfxClips.push([a, a + 0.035, 'whoosh']));
    if (t > T.pl_pop + 2.2) txt.forEach(([a]) => sfxClips.push([a, a + 0.03, 'pop']));
    const vo = wavePath(31, 260, [[0.13, 0.16], [0.33, 0.36], [0.52, 0.55], [0.66, 0.69], [0.93, 0.96]]);
    timelineUI(g, 100, 140, 1720, 560, t, {
      title: 'MainVideo — audio', ticks: 10, playhead: seg(t, T.place, T.hack),
      tracks: [
        { label: 'V1', color: C.blue, clips: [[0, 1, 'clean.mp4']] },
        { label: 'GFX', color: C.violet, clips: gfx },
        { label: 'TXT', color: C.yellow, clips: txt },
        { label: 'SFX', color: C.green, clips: sfxClips },
        { label: 'VO', color: C.cyan, wave: vo, clips: [[0, 1]] },
        { label: 'BGM', color: C.pink, clips: t > T.pl_bgm + 0.5 ? [[0, 1, 'bgm_no_copyright.mp3']] : [] },
      ],
    });
    // duck envelope on the BGM lane
    const dk = E(t, T.duck, 1.2, 'io');
    if (dk > 0) {
      const rx = 184, rw = 1616, ty = 140 + 47 + 44 + 5 * ((560 - 47 - 60) / 6), th = (560 - 47 - 60) / 6;
      g.save(); g.beginPath(); g.rect(rx, ty, rw * dk, th); g.clip(); g.strokeStyle = C.ink; g.lineWidth = 3; g.beginPath();
      for (let i = 0; i <= 200; i++) { const p = i / 200, quiet = [[0.13, 0.16], [0.33, 0.36], [0.52, 0.55], [0.66, 0.69], [0.93, 0.96]].some(([a, b]) => p >= a - 0.01 && p <= b + 0.01); const yy = ty + (quiet ? 12 : th - 14); i ? g.lineTo(rx + p * rw, yy) : g.moveTo(rx + p * rw, yy); }
      g.stroke(); g.restore();
    }
    [['whoosh', 'title card / screenshot slide-in par', C.green, T.pl_whoosh + 2.8], ['pop', 'highlighted text par', C.yellow, T.pl_pop + 2.2], ['BGM', 'poori video mein, voice ke neeche', C.pink, T.pl_bgm + 0.5]].forEach(([a, b, col, at], k) => slideIn(g, t, at, 0, 24, () => {
      rr(g, 100, 740 + k * 82, 140, 60, 30); g.fillStyle = hexA(col, 0.2); g.fill(); g.strokeStyle = hexA(col, 0.8); g.lineWidth = 2; g.stroke();
      text(g, a, 170, 771 + k * 82, { w: 800, size: 26, color: col, align: 'center' });
      text(g, '→  ' + b, 262, 771 + k * 82, { w: 600, size: 28, color: C.ink });
    }));
    slideIn(g, t, T.duck - 0.4, 40, 0, () => {
      glass(g, 1240, 730, 580, 260, { r: 24, fill: 'rgba(16,19,29,0.95)' });
      const vl = 0.55 + 0.35 * env(t), ml = lerp(0.6, 0.18, dk) + 0.04 * Math.sin(t * 3);
      meter(g, 1290, 760, 46, 200, vl); text(g, 'Voice', 1313, 975, { w: 700, size: 18, color: C.dim, align: 'center' });
      meter(g, 1380, 760, 46, 200, ml, { color: C.pink }); text(g, 'Music', 1403, 975, { w: 700, size: 18, color: C.dim, align: 'center' });
      text(g, `${Math.round(lerp(-8, -22, dk))} dB`, 1470, 830, { w: 900, size: 74, fam: 'title', color: dk > 0.9 ? C.green : C.ink });
      text(g, 'auto-duck', 1474, 900, { w: 700, size: 28, color: C.dim });
    });
  },
};
fx(T.pl_whoosh + 2.8, 'whoosh-fast', 0.5); fx(T.pl_pop + 2.2, 'pop', 0.5); fx(T.pl_bgm + 0.5, 'whoosh-soft', 0.3); fx(T.duck, 'downlifter', 0.35);

// ------------------------------------------------------------------ the custom editing skill hack
const MD = [
  ['# editing-skill.md', C.claude2, 0], ['', C.ink, 0], ['## Brand', C.violet, 1.0], ['- Colors: #E3794F · #10131D', C.ink, 1.8], ['- Caption font: Poppins Black, yellow', C.ink, 2.8],
  ['## Motion', C.violet, 3.4], ['- Punch-in zoom 1.08x every 5 s', C.ink, 3.9], ['## Audio', C.violet, 4.6], ['- BGM auto-duck -22 dB', C.ink, 5.0], ['## Cuts', C.violet, 5.7], ['- Silence > 0.4 s, last clean take', C.ink, 6.2],
];
export const skillHack = {
  a: T.hack, b: T.s4, tr: { type: 'zoom' },
  draw(g, t) {
    const p1 = 1 - seg(t, T.sk2_md - 0.8, T.sk2_md - 0.2);
    if (p1 > 0) {
      g.save(); g.globalAlpha = p1;
      withPop(g, t, T.hack + 1.6, W / 2, 200, () => pill(g, 'IS VIDEO KA SABSE POWERFUL HACK', W / 2, 200, { size: 32, w: 900, align: 'center', icon: 'bolt', iconColor: '#1a0f0a', color: '#1a0f0a', fill: C.claude, stroke: C.claude }));
      headline(g, 'Har video mein ye sab *baar-baar?*', W / 2, 360, t, T.hack_q, { size: 72 });
      ['Prompts', 'Fonts', 'Colors', 'Volume settings'].forEach((s, k) => withPop(g, t, T.hack_q + 1.6 + k * 0.6, 420 + k * 360, 520, () => pill(g, s, 420 + k * 360, 520, { size: 32, w: 700, align: 'center', icon: ['chat', 'type', 'image', 'speaker'][k], iconColor: C.claude2 })));
      stamp(g, 'BILKUL NAHI', W / 2, 700, t, T.bilkul, C.red, -0.06);
      headline(g, 'Apna *reusable editing skill* banao', W / 2, 900, t, T.sk2, { size: 64 });
      g.restore();
    }
    const p2 = E(t, T.sk2_md - 0.4, 0.6);
    if (p2 > 0) {
      g.save(); g.globalAlpha = p2;
      win(g, 100, 150, 900, 810, '.claude/skills/editing-skill.md', { icon: 'file', glow: t > T.sk2_save ? hexA(C.green, 0.8) : null, glowA: 1 - seg(t, T.sk2_save + 1, T.sk2_save + 2) }, (bx, by) => {
        MD.forEach(([s, col, d], k) => { const at = T.sk2_md + d * 1.05; if (t < at) return; text(g, typed(s, t, at, 45), bx + 40, by + 46 + k * 58, { fam: 'mono', w: s.startsWith('#') ? 700 : 500, size: s.startsWith('# ') ? 30 : 26, color: col }); });
      });
      if (t > T.sk2_save) withPop(g, t, T.sk2_save, 550, 920, () => pill(g, 'Saved  ·  skill ready', 550, 920, { size: 28, w: 800, align: 'center', icon: 'check', iconColor: '#06210f', color: '#06210f', fill: C.green, stroke: C.green }));
      slideIn(g, t, T.next, 40, 0, () => claudeCode(g, 1060, 150, 760, 470, t, {
        welcome: false, title: 'claude  ~/new-video', pSize: 22, prompt: 'mere custom editing skill ka use karke is video ka final edit taiyaar kar do', pAt: T.next_q, pCps: 72 / Math.max(1, (T.hours - 1.2) - T.next_q),
        steps: [{ at: T.hours - 0.6, text: 'Skill(editing-skill)', sub: 'final.mp4 ready', done: T.hours + 0.6, size: 20 }],
      }));
      slideIn(g, t, T.hours, 40, 0, () => {
        glass(g, 1060, 660, 760, 300, { r: 24, fill: 'rgba(16,19,29,0.95)' });
        icon(g, 'clock', 1140, 750, 64, C.mute);
        text(g, '5–6 ghante', 1200, 752, { w: 800, size: 52, fam: 'title', color: C.dim });
        const sk = E(t, T.hours + 1.2, 0.4); g.strokeStyle = C.red; g.lineWidth = 6; g.beginPath(); g.moveTo(1195, 752); g.lineTo(1195 + 300 * sk, 752); g.stroke();
        const rk = E(t, T.repeat, 0.5);
        g.save(); g.globalAlpha = rk; icon(g, 'bolt', 1140, 870, 56, C.claude);
        text(g, 'Repeatable system', 1200, 872, { w: 800, size: 52, fam: 'title', color: C.ink }); g.restore();
      });
      g.restore();
    }
  },
};
fx(T.hack + 1.6, 'boom-hit', 0.5); fx(T.hack + 1.6, 'riser', 0.0); [0, 1, 2, 3].forEach(k => fx(T.hack_q + 1.6 + k * 0.6, 'pop', 0.35, -0.6 + k * 0.4));
fx(T.bilkul, 'punch-hit', 0.6); fx(T.sk2, 'whoosh-soft', 0.35); fx(T.sk2_md, 'typing', 0.22); fx(T.sk2_md + 3, 'typing', 0.2); fx(T.sk2_save, 'confirmation_002', 0.45);
fx(T.next_q, 'typing', 0.22, 0.5); fx(T.hours + 0.6, 'ding', 0.4, 0.5); fx(T.hours + 1.2, 'snip', 0.4, 0.5); fx(T.repeat, 'sparkle', 0.4, 0.5);

// ------------------------------------------------------------------ step 4 card + render
export const step4Card = {
  a: T.s4, b: T.render_cmd - 1.2, tr: { type: 'zoom', dur: 0.6 },
  draw(g, t) { chapterCard(g, t, T.s4 + 0.3, '4', 'Render + export', 'Aur 4 common mistakes'); },
};
fx(T.s4 + 0.2, 'whoosh-deep', 0.55); fx(T.s4 + 0.45, 'boom-hit', 0.5);

export const render = {
  a: T.render_cmd - 1.2, b: T.mist, tr: { type: 'slide', dir: 1 },
  draw(g, t) {
    const r0 = T.render_cmd + 2.6, r1 = T.r_done - 0.4, p = seg(t, r0, r1);
    terminal(g, 100, 150, 1100, 520, t, [
      { at: T.render_cmd, text: 'npx remotion render MainVideo out/final.mp4', kind: 'cmd', cps: 26 },
      { at: T.render_cmd + 2.0, text: 'Bundling… done', kind: 'dim' },
      { at: r0, text: 'Rendering frames (headless Chrome)…', kind: 'out' },
      { at: r1, text: 'Encoding… done', kind: 'dim' },
      { at: r1 + 0.4, text: '✓ out/final.mp4   1920x1080 · 30 fps', kind: 'ok' },
    ], { title: 'Terminal — ~/my-video', size: 26 });
    slideIn(g, t, r0, 0, 30, () => {
      glass(g, 100, 710, 1100, 130, { r: 24, fill: 'rgba(16,19,29,0.95)' });
      rr(g, 140, 760, 1020, 34, 17); g.fillStyle = 'rgba(255,255,255,0.07)'; g.fill();
      const gr = g.createLinearGradient(140, 0, 1160, 0); gr.addColorStop(0, C.claude); gr.addColorStop(1, C.claude2);
      rr(g, 140, 760, Math.max(34, 1020 * p), 34, 17); g.fillStyle = p >= 1 ? C.green : gr; g.fill();
      text(g, `${Math.round(p * 12030).toLocaleString('en-IN')} / 12,030 frames`, 140, 735, { fam: 'mono', w: 600, size: 22, color: C.dim });
      text(g, `${Math.round(p * 100)}%`, 1160, 735, { fam: 'mono', w: 700, size: 22, color: C.ink, align: 'right' });
    });
    slideIn(g, t, T.r_alt, 40, 0, () => {
      text(g, 'ya fir seedha Claude ko bolo', 1260, 200, { w: 600, size: 26, color: C.dim });
      glass(g, 1260, 230, 560, 120, { r: 24, fill: hexA(C.claude, 0.2), stroke: hexA(C.claude, 0.6) });
      text(g, 'high quality 1080p MP4', 1290, 272, { w: 700, size: 30, color: C.ink }); text(g, 'render kar do', 1290, 312, { w: 700, size: 30, color: C.ink });
    });
    if (t > T.r_done - 0.4) files(g, 1260, 420, 560, 330, t, [
      { name: 'my-video', icon: 'folder', depth: 0, color: C.yellow }, { name: 'out', icon: 'folder', depth: 1, color: C.yellow },
      { name: 'final.mp4', icon: 'film', depth: 2, color: C.green, at: T.r_done, hi: C.green, hiAt: T.r_done },
    ], { title: 'Finder', size: 24, row: 66 });
    withPop(g, t, T.r_done + 0.6, 650, 910, () => pill(g, 'Edited video ready!', 650, 910, { size: 34, w: 800, align: 'center', icon: 'check', iconColor: '#06210f', color: '#06210f', fill: C.green, stroke: C.green }));
  },
};
fx(T.render_cmd, 'typing', 0.25); fx(T.render_cmd + 2.6, 'riser', 0.25); fx(T.r_alt, 'pop', 0.4, 0.5); fx(T.r_done, 'ding', 0.5); fx(T.r_done + 0.6, 'confirmation_001', 0.35);

// ------------------------------------------------------------------ 4 common mistakes
const MK = [['mk1', 'Seedha 4K / lambi video local render'], ['mk2', 'AI par aankh band karke bharosa'], ['mk3', 'Licensing ignore karna'], ['mk4', 'Har video mein AI ghusana']];
function mistake(g, i, t) {
  const at = T[MK[i][0]];
  if (i === 0) {
    browser(g, 120, 300, 760, 500, 'headless Chrome — screenshot per frame', {}, (bx, by, bw, bh) => {
      g.fillStyle = '#0a0b10'; g.fillRect(bx, by, bw, bh);
      const n = Math.floor(Math.max(0, t - T.k_chrome) * 9);
      for (let k = 0; k < Math.min(n, 40); k++) { const col = k % 8, row = Math.floor(k / 8); const x = bx + 30 + col * 86, y = by + 30 + row * 80; rr(g, x, y, 76, 64, 6); g.fillStyle = hexA([C.blue, C.violet, C.pink, C.claude][k % 4], 0.35); g.fill(); text(g, String(n - Math.min(n, 40) + k + 1), x + 38, y + 34, { fam: 'mono', w: 600, size: 14, color: C.ink, align: 'center' }); }
      if (t > T.k_chrome) { const fl = (t * 9) % 1; g.fillStyle = `rgba(255,255,255,${0.12 * (1 - fl)})`; g.fillRect(bx, by, bw, bh); }
    });
    withPop(g, t, T.k_900, 1340, 380, () => { glass(g, 960, 320, 860, 130, { r: 22 }); text(g, '30 sec', 1010, 386, { w: 700, size: 40, color: C.dim }); text(g, '=', 1200, 386, { w: 700, size: 40, color: C.dim }); counter(g, lerp(0, 900, E(t, T.k_900, 0.8)), 1250, 386, { size: 64, align: 'left' }); text(g, 'frames', 1560, 390, { w: 600, size: 32, color: C.dim }); });
    withPop(g, t, T.k_18k + 1.2, 1340, 540, () => { glass(g, 960, 480, 860, 130, { r: 22, glow: hexA(C.red, 0.7), glowA: 0.7 }); text(g, '10 min', 1010, 546, { w: 700, size: 40, color: C.dim }); text(g, '=', 1200, 546, { w: 700, size: 40, color: C.dim }); counter(g, lerp(0, 18000, E(t, T.k_18k + 1.2, 1.2)), 1250, 546, { size: 64, align: 'left', color: C.red }); text(g, 'frames', 1620, 550, { w: 600, size: 32, color: C.dim }); });
    slideIn(g, t, T.k_fix, 0, 30, () => {
      icon(g, 'warn', 1000, 690, 44, C.yellow); text(g, 'CPU / RAM kam?', 1040, 692, { w: 700, size: 32, color: C.ink });
      const cpu = lerp(0.3, 0.97, E(t, T.k_fix, 1.5)); rr(g, 1350, 674, 420, 36, 18); g.fillStyle = 'rgba(255,255,255,0.07)'; g.fill(); rr(g, 1350, 674, 420 * cpu, 36, 18); g.fillStyle = cpu > 0.8 ? C.red : C.yellow; g.fill();
      text(g, `${Math.round(cpu * 100)}%`, 1560, 693, { fam: 'mono', w: 700, size: 20, color: '#111', align: 'center' });
    });
    withPop(g, t, T.k_test, 1190, 810, () => pill(g, 'Pehle chhota / 1080p test render', 1190, 810, { size: 30, w: 700, align: 'center', icon: 'check', iconColor: C.green }));
    withPop(g, t, T.k_lambda, 1190, 900, () => pill(g, 'Bade projects: Remotion Lambda (cloud)', 1190, 900, { size: 30, w: 800, align: 'center', icon: 'cloud', iconColor: C.cyan, fill: hexA(C.cyan, 0.12), stroke: hexA(C.cyan, 0.6) }));
  } else if (i === 1) {
    slideIn(g, t, Math.min(T.k_80, T.mk2 + 1.2), 0, 30, () => {
      glass(g, 120, 300, 1680, 200, { r: 24 });
      spark(g, 200, 400, 40, C.claude, t * 0.4); text(g, 'Claude karega', 260, 360, { w: 700, size: 30, color: C.dim });
      text(g, '80–90% boring + repetitive kaam', 260, 420, { w: 800, size: 44, fam: 'title', color: C.ink });
      const p = E(t, T.k_80 + 0.4, 2.2, 'io'); rr(g, 1150, 380, 600, 40, 20); g.fillStyle = 'rgba(255,255,255,0.07)'; g.fill(); rr(g, 1150, 380, 600 * 0.88 * p, 40, 20); g.fillStyle = C.claude; g.fill();
      rr(g, 1150 + 600 * 0.88, 380, 600 * 0.12, 40, 20); g.strokeStyle = C.yellow; g.lineWidth = 2; g.setLineDash([6, 6]); g.stroke(); g.setLineDash([]); text(g, 'aap', 1150 + 600 * 0.94, 445, { w: 700, size: 20, color: C.yellow, align: 'center' });
    });
    slideIn(g, t, T.k_check, 0, 30, () => {
      glass(g, 120, 540, 1680, 420, { r: 24, glow: hexA(C.yellow, 0.6), glowA: 0.6 });
      icon(g, 'search', 200, 620, 50, C.yellow); text(g, 'Upload se pehle khud check karo', 260, 622, { w: 800, size: 40, fam: 'title', color: C.ink });
      checkRow(g, t, T.k_spell, 200, 730, 'Hinglish captions ki spelling', { size: 34 });
      checkRow(g, t, T.k_timing, 200, 830, 'Comedy / emotional timing', { size: 34 });
      withPop(g, t, T.k_spell + 0.5, 1450, 740, () => {
        rr(g, 1250, 700, 400, 80, 14); g.fillStyle = 'rgba(0,0,0,0.6)'; g.fill();
        const fixd = t > T.k_spell + 2;
        text(g, fixd ? 'EDITING' : 'EDITTING', 1450, 742, { w: 900, size: 40, fam: 'title', color: fixd ? C.yellow : C.red, align: 'center' });
        if (!fixd) { g.strokeStyle = C.red; g.lineWidth = 3; g.beginPath(); for (let x = 1330; x < 1570; x += 10) g.lineTo(x, 770 + (x % 20 ? 4 : -4)); g.stroke(); }
      });
    });
  } else if (i === 2) {
    slideIn(g, t, T.k_free, -40, 0, () => {
      glass(g, 120, 330, 800, 560, { r: 28, glow: hexA(C.green, 0.8), glowA: 0.6 });
      icon(g, 'user', 230, 440, 70, C.green); icon(g, 'user', 300, 440, 70, C.green); icon(g, 'user', 370, 440, 70, C.green);
      text(g, 'Individual creator', 180, 560, { w: 800, size: 40, fam: 'title', color: C.ink });
      text(g, 'ya company mein ≤ 3 log', 180, 615, { w: 600, size: 32, color: C.dim });
      withPop(g, t, T.k_free + 4.5, 400, 760, () => pill(g, 'Remotion FREE', 400, 760, { size: 40, w: 900, align: 'center', icon: 'check', iconColor: '#06210f', color: '#06210f', fill: C.green, stroke: C.green }));
    });
    slideIn(g, t, T.k_company, 40, 0, () => {
      glass(g, 1000, 330, 800, 560, { r: 28, glow: hexA(C.yellow, 0.8), glowA: 0.6 });
      icon(g, 'layers', 1110, 440, 70, C.yellow);
      text(g, 'Badi agency / company', 1060, 560, { w: 800, size: 40, fam: 'title', color: C.ink });
      text(g, 'ke liye client work', 1060, 615, { w: 600, size: 32, color: C.dim });
      withPop(g, t, T.k_company + 3.2, 1400, 760, () => pill(g, 'Company license check karo', 1400, 760, { size: 34, w: 800, align: 'center', icon: 'scale', iconColor: '#1a1400', color: '#1a1400', fill: C.yellow, stroke: C.yellow }));
    });
  } else {
    slideIn(g, t, T.k_unbeat, -40, 0, () => {
      glass(g, 120, 300, 800, 660, { r: 28, glow: hexA(C.green, 0.7), glowA: 0.6 });
      text(g, 'Claude workflow', 170, 370, { w: 800, size: 30, color: C.green, ls: 2 }); text(g, 'UNBEATABLE', 170, 425, { w: 900, size: 54, fam: 'title', color: C.ink });
      [['Talking-head YouTube', 0], ['Tech tutorials', 1.38], ['Podcast clips', 2.32], ['Shorts + Reels', 3.32]].forEach(([s, d], k) => checkRow(g, t, T.k_unbeat + d, 170, 540 + k * 100, s, { size: 36 }));
    });
    slideIn(g, t, T.k_hybrid, 40, 0, () => {
      glass(g, 1000, 300, 800, 660, { r: 28, glow: hexA(C.violet, 0.7), glowA: 0.6 });
      text(g, 'Yahan', 1050, 370, { w: 800, size: 30, color: C.violet, ls: 2 }); text(g, 'HYBRID BEST', 1050, 425, { w: 900, size: 54, fam: 'title', color: C.ink });
      checkRow(g, t, T.k_hybrid + 1.0, 1050, 540, 'Cinematic travel film', { size: 36, color: C.violet });
      checkRow(g, t, T.k_hybrid + 2.7, 1050, 640, 'Heavy multi-cam documentary', { size: 36, color: C.violet });
      withPop(g, t, T.k_hybrid + 4.9, 1400, 820, () => pill(g, 'Premiere / DaVinci  +  AI', 1400, 820, { size: 34, w: 800, align: 'center', icon: 'layers', iconColor: C.violet }));
    });
  }
}
export const mistakes = {
  a: T.mist, b: T.outro, tr: { type: 'wipe', dur: 0.6 },
  draw(g, t) {
    if (t < T.mk1) {
      headline(g, 'Video khatam karne se pehle…', W / 2, 300, t, T.mist + 0.2, { size: 64 });
      headline(g, '*4 common* mistakes', W / 2, 460, t, T.mist_4, { size: 110, acc: C.yellow });
      MK.forEach(([, s], k) => withPop(g, t, T.mist_4 + 0.8 + k * 0.3, 300 + k * 440, 720, () => {
        glass(g, 120 + k * 440, 620, 400, 200, { r: 24, glow: hexA(C.yellow, 0.6), glowA: 0.5 });
        icon(g, 'warn', 190 + k * 440, 680, 46, C.yellow); text(g, String(k + 1), 480 + k * 440, 680, { w: 900, size: 40, fam: 'title', color: C.mute, align: 'right' });
        font(g, 700, 26); wrap(g, s, 340).forEach((ln, j) => text(g, ln, 150 + k * 440, 740 + j * 34, { w: 700, size: 26, color: C.ink }));
      }));
      return;
    }
    let act = 0; MK.forEach(([c], i) => { if (t >= T[c]) act = i; });
    // tabs
    MK.forEach(([c], i) => {
      const x = 1380 + i * 110, on = i === act;
      rr(g, x, 36, 90, 50, 14); g.fillStyle = on ? C.yellow : i < act ? hexA(C.yellow, 0.25) : 'rgba(255,255,255,0.06)'; g.fill();
      text(g, String(i + 1), x + 45, 62, { w: 900, size: 26, fam: 'title', color: on ? '#1a1400' : C.dim, align: 'center' });
    });
    const at = T[MK[act][0]], k = E(t, at, 0.5);
    g.save(); g.globalAlpha = k; g.translate((1 - k) * 60, 0);
    rr(g, 120, 140, 130, 110, 22); g.fillStyle = hexA(C.yellow, 0.18); g.fill();
    text(g, '#' + (act + 1), 185, 197, { w: 900, size: 56, fam: 'title', color: C.yellow, align: 'center' });
    text(g, 'MISTAKE', 285, 165, { w: 800, size: 22, color: C.yellow, ls: 5 });
    text(g, MK[act][1], 285, 218, { w: 800, size: 54, fam: 'title', color: C.ink });
    mistake(g, act, t);
    g.restore();
  },
};
fx(T.mist_4, 'boom-hit', 0.5); MK.forEach((_, k) => fx(T.mist_4 + 0.8 + k * 0.3, 'error_002', 0.3, -0.6 + k * 0.4));
MK.forEach(([c]) => fx(T[c] - 0.05, 'whoosh-fast', 0.45));
fx(T.k_900, 'pop', 0.4, 0.4); fx(T.k_18k + 1.2, 'punch-hit', 0.45, 0.4); fx(T.k_test, 'pop', 0.35); fx(T.k_lambda, 'pop', 0.4);
fx(T.k_check, 'whoosh-soft', 0.3); fx(T.k_spell, 'tick_002', 0.4); fx(T.k_spell + 2, 'confirmation_001', 0.3); fx(T.k_timing, 'tick_002', 0.4);
fx(T.k_free + 4.5, 'ding', 0.4, -0.4); fx(T.k_company + 3.2, 'error_002', 0.35, 0.4);
[0, 1.38, 2.32, 3.32].forEach(d => fx(T.k_unbeat + d, 'tick_002', 0.35, -0.4)); [1.0, 2.7].forEach(d => fx(T.k_hybrid + d, 'tick_002', 0.35, 0.4)); fx(T.k_hybrid + 4.9, 'pop', 0.4, 0.4);

// ------------------------------------------------------------------ outro + CTA + end screen
export const outro = {
  a: T.outro, b: T.vo_end + 12, tr: { type: 'zoom' },
  draw(g, t) {
    // A: recap
    const pa = 1 - seg(t, T.cta - 0.4, T.cta + 0.2);
    if (pa > 0) {
      g.save(); g.globalAlpha = pa;
      spark(g, W / 2, 230, 70 * E(t, T.outro, 0.8, 'back'), C.claude, t * 0.4);
      headline(g, 'A-to-Z guide *complete*', W / 2, 420, t, T.outro + 0.2, { size: 96 });
      ['Setup', 'Silence + bad takes', 'Motion graphics', 'Audio + skill', 'Render'].forEach((s, k) => withPop(g, t, T.outro + 1.4 + k * 0.4, 200 + k * 380, 600, () => pill(g, s, 200 + k * 380, 600, { size: 28, w: 700, align: 'center', icon: 'check', iconColor: C.green })));
      g.restore();
    }
    // B: free stuff + comment + like + subscribe
    const pb = seg(t, T.cta - 0.2, T.cta + 0.4) * (1 - seg(t, T.bye - 0.3, T.bye + 0.3));
    if (pb > 0) {
      g.save(); g.globalAlpha = pb;
      text(g, 'FREE mein milega', 120, 190, { w: 800, size: 28, color: C.claude2, ls: 4 });
      [['Saare exact prompts', 'chat', 2.8], ['Terminal commands', 'terminal', 4.1], ['Ready-to-use editing skill template', 'file', 6.3]].forEach(([s, ic, d], k) => slideIn(g, t, T.cta + d, -30, 0, () => {
        glass(g, 120, 240 + k * 120, 760, 96, { r: 20 }); icon(g, ic, 180, 288 + k * 120, 34, C.claude);
        font(g, 700, 30); text(g, s, 225, 289 + k * 120, { w: 700, size: 30, color: C.ink });
      }));
      // youtube comment box
      win(g, 960, 150, 860, 520, 'Comments', { icon: 'chat' }, (bx, by, bw) => {
        g.beginPath(); g.arc(bx + 60, by + 70, 28, 0, TAU); g.fillStyle = C.blue; g.fill(); icon(g, 'user', bx + 60, by + 70, 30, C.ink);
        const typedS = typed('CLAUDE EDIT', t, T.cta_word + 0.6, 9);
        rr(g, bx + 110, by + 44, bw - 150, 56, 10); g.fillStyle = 'rgba(255,255,255,0.05)'; g.fill();
        text(g, typedS || 'Add a comment…', bx + 130, by + 73, { w: typedS ? 800 : 500, size: 28, color: typedS ? C.ink : C.mute });
        if (typedS && typedS.length < 11) { font(g, 800, 28); g.fillStyle = C.ink; g.fillRect(bx + 132 + g.measureText(typedS).width, by + 58, 3, 30); }
        const posted = t > T.cta_word + 2.2;
        if (posted) slideIn(g, t, T.cta_word + 2.2, 0, 20, () => {
          text(g, 'PINNED', bx + 110, by + 150, { w: 700, size: 16, color: C.dim, ls: 2 });
          g.beginPath(); g.arc(bx + 60, by + 205, 28, 0, TAU); g.fillStyle = C.green; g.fill(); icon(g, 'user', bx + 60, by + 205, 30, '#06210f');
          text(g, '@you', bx + 110, by + 185, { w: 700, size: 20, color: C.dim });
          text(g, 'CLAUDE EDIT', bx + 110, by + 222, { w: 900, size: 40, fam: 'title', color: C.yellow });
        });
        const n = 1240 + Math.floor(seg(t, T.cta_word + 2.4, T.like + 2) * 380);
        text(g, `${n.toLocaleString('en-IN')} comments`, bx + 40, by + 330, { w: 600, size: 22, color: C.dim });
        for (let k = 0; k < 3; k++) { rr(g, bx + 110, by + 380 + k * 34, (bw - 200) * (0.9 - k * 0.2), 16, 8); g.fillStyle = 'rgba(255,255,255,0.06)'; g.fill(); }
      });
      // like + subscribe
      const lk = seg(t, T.like + 1.6, T.like + 1.9), liked = t > T.like + 1.6;
      withPop(g, t, T.like, 560, 720 + 110, () => {
        const s = 1 + 0.25 * Math.sin(lk * Math.PI);
        g.save(); g.translate(260, 830); g.scale(s, s);
        rr(g, -140, -50, 280, 100, 50); g.fillStyle = liked ? '#ffffff' : 'rgba(255,255,255,0.1)'; g.fill();
        icon(g, 'like', -60, 0, 50, liked ? '#111' : C.ink); text(g, liked ? '24K' : 'Like', 0, 2, { w: 800, size: 34, color: liked ? '#111' : C.ink });
        g.restore();
        if (liked) for (let k = 0; k < 10; k++) { const p = seg(t, T.like + 1.6, T.like + 2.5); if (p >= 1) break; const a = k * TAU / 10; g.fillStyle = [C.claude, C.yellow, C.blue][k % 3]; g.globalAlpha = (1 - p) * pb; g.beginPath(); g.arc(200 + Math.cos(a) * 160 * p, 830 + Math.sin(a) * 100 * p, 6, 0, TAU); g.fill(); g.globalAlpha = pb; }
      });
      const subbed = t > T.sub + 0.9;
      withPop(g, t, T.sub - 0.2, 760, 830, () => {
        rr(g, 520, 780, subbed ? 380 : 340, 100, 50); g.fillStyle = subbed ? 'rgba(255,255,255,0.14)' : '#FF0033'; g.fill();
        text(g, subbed ? 'Subscribed' : 'SUBSCRIBE', subbed ? 680 : 690, 832, { w: 800, size: 34, color: C.ink, align: 'center' });
        if (subbed) { const r = Math.sin((t - T.sub - 0.9) * 18) * 0.35 * (1 - seg(t, T.sub + 0.9, T.sub + 2.2)); g.save(); g.translate(860, 830); g.rotate(r); icon(g, 'bell', 0, 0, 40, C.ink); g.restore(); }
      });
      if (t > T.sub - 0.6 && t < T.sub + 1.4) cursor(g, lerp(1100, 720, E(t, T.sub - 0.6, 1.2, 'io')), lerp(1000, 845, E(t, T.sub - 0.6, 1.2, 'io')), seg(t, T.sub + 0.8, T.sub + 1.2));
      text(g, '@anshul_rathaur47', 1390, 760, { w: 800, size: 40, fam: 'title', color: C.ink, align: 'center' });
      text(g, 'Aise hi practical AI workflows', 1390, 820, { w: 600, size: 28, color: C.dim, align: 'center' });
      g.restore();
    }
    // C: sign-off + end screen
    const pc = seg(t, T.bye - 0.3, T.bye + 0.4);
    if (pc > 0) {
      g.save(); g.globalAlpha = pc;
      const up = E(t, T.vo_end - 0.2, 1.0, 'io');
      g.translate(0, -up * 300);
      headline(g, 'Milte hain agli video mein', W / 2, 470, t, T.bye, { size: 72, color: C.dim });
      headline(g, 'Keep creating, keep *growing!*', W / 2, 600, t, T.kc, { size: 96 });
      g.restore();
      const ek = E(t, T.vo_end + 0.3, 0.8, 'out5');
      if (ek > 0) {
        g.save(); g.globalAlpha = ek;
        // YouTube end-screen element slots (videos left, subscribe right)
        [[150, 520], [150, 790]].forEach(([x, y], k) => {
          glass(g, x, y - 30, 620, 240, { r: 20, fill: 'rgba(20,23,36,0.7)', stroke: 'rgba(255,255,255,0.25)' });
          g.save(); g.setLineDash([10, 8]); g.strokeStyle = 'rgba(255,255,255,0.25)'; rr(g, x + 14, y - 16, 592, 212, 14); g.stroke(); g.restore();
          icon(g, 'play', x + 310, y + 70, 64, C.dim); text(g, k ? 'Best for viewer' : 'Next video', x + 310, y + 150, { w: 700, size: 26, color: C.dim, align: 'center' });
        });
        g.beginPath(); g.arc(1420, 700, 160, 0, TAU); g.fillStyle = '#12141f'; g.fill(); g.strokeStyle = hexA(C.claude, 0.9); g.lineWidth = 4; g.stroke();
        spark(g, 1420, 690, 70, C.claude, t * 0.3);
        text(g, '@anshul_rathaur47', 1420, 920, { w: 800, size: 40, fam: 'title', color: C.ink, align: 'center' });
        text(g, 'Subscribe for more', 1420, 970, { w: 600, size: 26, color: C.dim, align: 'center' });
        g.restore();
      }
    }
  },
};
fx(T.outro + 0.2, 'sparkle', 0.4); [0, 1, 2, 3, 4].forEach(k => fx(T.outro + 1.4 + k * 0.4, 'tick_002', 0.3, -0.6 + k * 0.3));
fx(T.cta - 0.2, 'whoosh-soft', 0.4); [2.8, 4.1, 6.3].forEach(d => fx(T.cta + d, 'pop', 0.35, -0.5));
fx(T.cta_word + 0.6, 'typing', 0.3, 0.4); fx(T.cta_word + 2.2, 'confirmation_002', 0.4, 0.4);
fx(T.like, 'pop', 0.4, -0.5); fx(T.like + 1.6, 'click', 0.6, -0.5); fx(T.sub - 0.2, 'pop', 0.4, -0.2); fx(T.sub + 0.8, 'click', 0.6, -0.2); fx(T.sub + 0.95, 'ding', 0.45, -0.2);
fx(T.kc, 'sparkle', 0.4); fx(T.vo_end + 0.3, 'whoosh-deep', 0.5);
