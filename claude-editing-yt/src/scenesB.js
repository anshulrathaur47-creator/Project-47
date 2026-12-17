// Part B: the setup (5 requirements, project, Remotion skills, dev studio).
import { W, H, TAU, C, clamp, lerp, seg, ease, E, text, font, wrap, typed, rr, glass, win, pill, icon, spark, room, drawWave, wavePath, hexA, env, terminal } from './kit.js';
import { headline, kicker, claudeCode, files, card, player, captions, words, arrow, stamp, counter, browser, remotionStudio } from './ui.js';
import { T, fx, pop, withPop, slideIn, life, cursor, checkRow } from './common.js';

const REQ = [
  ['Claude paid plan', 'card', 'n1', C.claude], ['Node.js (LTS)', 'node', 'n2', C.green], ['FFmpeg', 'film', 'n3', C.cyan],
  ['Local Whisper', 'mic', 'n4', C.violet], ['Claude Code', 'terminal', 'n5', C.yellow],
];
const WV = wavePath(5, 120, [[0.18, 0.22], [0.4, 0.43], [0.63, 0.66], [0.82, 0.85]]);

function reqDetail(g, i, t, at) {
  const X = 700, Y = 190, Wd = 1120, Hd = 760;
  if (i === 0) {
    const plans = [['Free', false], ['Pro', true], ['Max', true], ['API', true]];
    plans.forEach(([s, ok], k) => {
      const x = X + 40 + (k % 2) * 540, y = Y + 60 + Math.floor(k / 2) * 330;
      withPop(g, t, at + 0.3 + k * 0.3, x + 250, y + 140, () => {
        glass(g, x, y, 500, 280, { r: 24, fill: 'rgba(20,23,36,0.95)', glow: ok ? hexA(C.green, 0.6) : null, glowA: 0.5 });
        text(g, 'Claude', x + 40, y + 60, { w: 600, size: 26, color: C.dim });
        text(g, s, x + 40, y + 130, { w: 900, size: 78, fam: 'title', color: C.ink });
        icon(g, ok ? 'check' : 'cross', x + 420, y + 80, 64, ok ? C.green : C.red, 4);
        text(g, ok ? 'Claude Code ✓' : 'Claude Code nahi chalta', x + 40, y + 220, { w: 700, size: 28, color: ok ? C.green : C.red });
      });
    });
    if (t > T.n1_free) { const k = E(t, T.n1_free, 0.35); g.save(); g.strokeStyle = C.red; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(X + 60, Y + 90); g.lineTo(X + 60 + 460 * k, Y + 90 + 220 * k); g.stroke(); g.restore(); }
  } else if (i === 1) {
    browser(g, X + 40, Y + 40, Wd - 80, Hd - 120, 'nodejs.org/en/download', {}, (bx, by, bw, bh) => {
      g.fillStyle = '#0b1a10'; g.fillRect(bx, by, bw, bh);
      // node hexagon
      g.save(); g.translate(bx + bw / 2, by + 170); g.beginPath(); for (let k = 0; k < 6; k++) { const a = k * TAU / 6 - Math.PI / 2; g.lineTo(Math.cos(a) * 80, Math.sin(a) * 80); } g.closePath();
      g.fillStyle = C.green; g.fill(); g.restore();
      text(g, 'node', bx + bw / 2, by + 172, { w: 800, size: 42, fam: 'title', color: '#0b1a10', align: 'center' });
      text(g, 'Run JavaScript Everywhere', bx + bw / 2, by + 310, { w: 800, size: 40, fam: 'title', color: C.ink, align: 'center' });
      const hov = t > T.n2_lts - 0.3, clk = seg(t, T.n2_lts, T.n2_lts + 0.4);
      rr(g, bx + bw / 2 - 230, by + 380, 460, 84, 42); g.fillStyle = hov ? '#5fe39a' : C.green; g.fill();
      text(g, 'Download Node.js (LTS)', bx + bw / 2, by + 423, { w: 800, size: 30, color: '#06210f', align: 'center' });
      const cx = lerp(bx + bw - 120, bx + bw / 2 + 120, E(t, at + 0.6, Math.max(0.5, T.n2_lts - at - 0.6), 'io')), cy = lerp(by + bh - 60, by + 440, E(t, at + 0.6, Math.max(0.5, T.n2_lts - at - 0.6), 'io'));
      cursor(g, cx, cy, clk > 0 && clk < 1 ? clk : 0);
      if (t > T.n2_lts + 0.4) withPop(g, t, T.n2_lts + 0.4, bx + bw / 2, by + 530, () => pill(g, 'node-lts.pkg  ✓ installed', bx + bw / 2, by + 530, { size: 26, w: 700, align: 'center', icon: 'download', iconColor: C.green }));
    });
  } else if (i === 2) {
    ['kaatna', 'jodna', 'audio process'].forEach((s, k) => withPop(g, t, T.n3_engine + 0.4 + k * 0.35, X + 190 + k * 330, Y + 80, () => pill(g, s, X + 190 + k * 330, Y + 80, { size: 28, w: 700, align: 'center', icon: ['cross', 'plus', 'wave'][k], iconColor: C.cyan })));
    slideIn(g, t, T.n3_win - 0.2, 0, 30, () => terminal(g, X + 20, Y + 170, 540, 380, t, [
      { at: T.n3_win, text: 'winget install Gyan.FFmpeg', kind: 'cmd', cps: 24 },
      { at: T.n3_win + 1.6, text: 'Downloading… ████████ 100%', kind: 'dim' },
      { at: T.n3_win + 2.2, text: '✓ Successfully installed', kind: 'ok' },
    ], { title: 'Windows — PowerShell', size: 21, prompt: '>' }));
    slideIn(g, t, T.n3_mac - 0.2, 0, 30, () => terminal(g, X + 580, Y + 170, 520, 380, t, [
      { at: T.n3_mac, text: 'brew install ffmpeg', kind: 'cmd', cps: 22 },
      { at: T.n3_mac + 1.3, text: '==> Pouring ffmpeg…', kind: 'dim' },
      { at: T.n3_mac + 2.0, text: '✓ ffmpeg installed', kind: 'ok' },
    ], { title: 'Mac — Terminal', size: 21 }));
    withPop(g, t, T.n3_mac + 2.4, X + Wd / 2, Y + 640, () => pill(g, 'Sirf 1 minute', X + Wd / 2, Y + 640, { size: 30, w: 800, align: 'center', icon: 'clock', iconColor: C.yellow }));
  } else if (i === 3) {
    glass(g, X + 40, Y + 120, Wd - 80, 330, { r: 24, fill: 'rgba(14,16,26,0.95)' });
    drawWave(g, X + 80, Y + 180, Wd - 160, 160, WV, { color: (p) => p < seg(t, at + 0.5, at + 4) ? C.violet : hexA(C.violet, 0.3) });
    const ws = [['hello', 0.0], ['dosto', 0.38], ['aaj', 0.91], ['hum', 1.12], ['seekhenge', 1.4], ['editing', 2.05]];
    ws.forEach(([w, ts], k) => {
      const x = X + 110 + k * 175, at2 = T.n4_ts + k * 0.25;
      withPop(g, t, at2, x + 60, Y + 400, () => {
        rr(g, x, Y + 370, 150, 64, 12); g.fillStyle = hexA(C.violet, 0.2); g.fill(); g.strokeStyle = hexA(C.violet, 0.7); g.lineWidth = 1.5; g.stroke();
        text(g, w, x + 75, Y + 392, { w: 700, size: 22, color: C.ink, align: 'center' });
        text(g, ts.toFixed(2) + 's', x + 75, Y + 418, { fam: 'mono', w: 500, size: 16, color: C.claude2, align: 'center' });
      });
    });
    withPop(g, t, at + 0.6, X + Wd / 2, Y + 560, () => pill(g, 'Har shabd ka exact timestamp', X + Wd / 2, Y + 560, { size: 32, w: 800, align: 'center', icon: 'clock', iconColor: C.violet }));
    withPop(g, t, at + 1.2, X + Wd / 2, Y + 650, () => pill(g, 'faster-whisper · local · free', X + Wd / 2, Y + 650, { size: 24, w: 600, align: 'center', color: C.dim }));
  } else {
    terminal(g, X + 20, Y + 20, Wd - 40, Hd - 60, t, [
      { at: T.n5_npm, text: 'npm install -g @anthropic-ai/claude-code', kind: 'cmd', cps: 26 },
      { at: T.n5_npm + 2.0, text: 'added 1 package in 9s', kind: 'dim' },
      { at: T.n5_claude, text: 'claude', kind: 'cmd', cps: 10 },
      { at: T.n5_claude + 0.9, text: '✻ Welcome to Claude Code!', kind: 'acc' },
      { at: T.n5_claude + 1.4, text: 'Select login method: › Claude account (Pro / Max)', kind: 'out' },
      { at: T.n5_login + 0.3, text: '✓ Login successful. Ready!', kind: 'ok' },
    ], { title: 'Terminal', size: 26 });
  }
}
export const setup = {
  a: T.setup, b: T.proj, tr: { type: 'wipe', dur: 0.6 },
  draw(g, t) {
    headline(g, 'Setup: sirf *5 cheezein*', 100, 135, t, T.setup + 0.2, { size: 60, align: 'left' });
    let act = -1; REQ.forEach((r, i) => { if (t >= T[r[2]]) act = i; });
    REQ.forEach(([s, ic, c, col], i) => {
      const y = 260 + i * 140, at = T.s_five + i * 0.22, on = act === i, done = act > i;
      slideIn(g, t, at, -50, 0, () => {
        g.save(); if (act >= 0 && !on) g.globalAlpha *= done ? 0.75 : 0.45;
        glass(g, 100, y - 55, 540, 110, { r: 20, fill: on ? 'rgba(30,26,30,0.95)' : 'rgba(20,23,36,0.9)', glow: on ? hexA(col, 0.9) : null, glowA: on ? E(t, T[c], 0.4) : 0 });
        rr(g, 122, y - 34, 68, 68, 16); g.fillStyle = hexA(col, on ? 0.3 : 0.14); g.fill();
        text(g, String(i + 1), 156, y + 2, { w: 900, size: 34, fam: 'title', color: col, align: 'center' });
        text(g, s, 215, y + 2, { w: 700, size: 32, color: C.ink });
        if (done) icon(g, 'check', 600, y, 30, C.green, 3.4); else icon(g, ic, 600, y, 30, on ? col : C.mute);
        g.restore();
      });
    });
    if (act >= 0) {
      const at = T[REQ[act][2]], k = E(t, at, 0.5);
      g.save(); g.globalAlpha = k; g.translate((1 - k) * 40, 0);
      reqDetail(g, act, t, at);
      g.restore();
    }
  },
};
REQ.forEach(([, , c], i) => { fx(T.s_five + i * 0.22, 'tick_002', 0.35, -0.6); fx(T[c] - 0.05, 'whoosh-soft', 0.4, 0.3); });
fx(T.n1_free, 'error_004', 0.4); fx(T.n2_lts, 'click', 0.6, 0.3); fx(T.n3_win, 'typing', 0.25, -0.2); fx(T.n3_mac, 'typing', 0.25, 0.3);
fx(T.n3_win + 2.2, 'confirmation_001', 0.35, -0.2); fx(T.n3_mac + 2.0, 'confirmation_001', 0.35, 0.3);
fx(T.n4_ts, 'pop', 0.3); fx(T.n5_npm, 'typing', 0.3); fx(T.n5_claude, 'typing', 0.2); fx(T.n5_login + 0.3, 'ding', 0.4);

// ------------------------------------------------------------------ S8 project
const TREE = [
  ['my-video', 'folder', 0, C.yellow], ['public', 'folder', 1, C.yellow], ['src', 'folder', 1, C.yellow], ['Root.tsx', 'code', 2, C.blue],
  ['Composition.tsx', 'code', 2, C.blue], ['package.json', 'file', 1, C.green], ['remotion.config.ts', 'file', 1, C.blue],
];
export const project = {
  a: T.proj, b: T.skills, tr: { type: 'slide', dir: 1 },
  draw(g, t) {
    kicker(g, 'PROJECT BANAO', 100, 125, t, T.proj);
    terminal(g, 100, 170, 1060, 640, t, [
      { at: T.proj + 1.0, text: 'mkdir videos && cd videos', kind: 'cmd', cps: 30 },
      { at: T.cv, text: 'npx create-video --yes --blank my-video', kind: 'cmd', cps: 22 },
      { at: T.cv + 2.2, text: 'Creating a new Remotion video…', kind: 'dim' },
      { at: T.cv + 2.8, text: 'Template: Blank', kind: 'out' },
      { at: T.cv_done - 0.2, text: '✓ Created my-video', kind: 'ok' },
      { at: T.cd, text: 'cd my-video', kind: 'cmd', cps: 16 },
    ], { title: 'Terminal — ~/videos', size: 28 });
    files(g, 1210, 170, 610, 640, t, TREE.map(([name, ic, depth, col], k) => ({ name, icon: ic, depth, color: col, at: T.cv_done + k * 0.15, hi: k === 1 ? C.yellow : null, hiAt: T.cv_done + 2 })), { title: 'Finder', size: 24, row: 64 });
    withPop(g, t, T.cv_done + 0.3, 640, 900, () => pill(g, 'Remotion project ready', 640, 900, { size: 32, w: 800, align: 'center', icon: 'check', iconColor: '#06210f', color: '#06210f', fill: C.green, stroke: C.green }));
  },
};
fx(T.proj + 1.0, 'typing', 0.25); fx(T.cv, 'typing', 0.3); fx(T.cv_done - 0.2, 'confirmation_002', 0.4); fx(T.cd, 'typing', 0.2);
TREE.forEach((_, k) => fx(T.cv_done + k * 0.15, 'tick_001', 0.2, 0.5));

// ------------------------------------------------------------------ S9 remotion skills
const KN = [['Remotion rules', 'code', C.blue], ['Animation math', 'zoom', C.pink], ['Captions', 'cc', C.yellow], ['Rendering', 'film', C.green]];
export const skills = {
  a: T.skills, b: T.dev, tr: { type: 'zoom' },
  draw(g, t) {
    withPop(g, t, T.skills + 0.2, 330, 130, () => pill(g, 'SABSE IMPORTANT STEP', 330, 130, { size: 26, w: 800, align: 'center', icon: 'warn', iconColor: '#1a0f0a', color: '#1a0f0a', fill: C.yellow, stroke: C.yellow }));
    withPop(g, t, T.sk_miss, 820, 130, () => pill(g, 'Zyada tar log miss karte hain', 820, 130, { size: 24, w: 600, align: 'center', color: C.dim }));
    terminal(g, 100, 210, 900, 380, t, [
      { at: T.sk_cmd, text: 'npx remotion skills add', kind: 'cmd', cps: 20 },
      { at: T.sk_cmd + 1.6, text: 'Adding Remotion agent skills…', kind: 'dim' },
      { at: T.sk_cmd + 2.4, text: '✓ remotion-best-practices', kind: 'ok' },
      { at: T.sk_cmd + 2.8, text: '  → .claude/skills/remotion', kind: 'out' },
    ], { title: 'my-video — zsh', size: 26 });
    // brain
    const cx = 1430, cy = 420, bk = E(t, T.sk_why - 0.3, 0.6, 'back');
    g.save(); g.globalAlpha = clamp(bk);
    const gl = g.createRadialGradient(cx, cy, 0, cx, cy, 260); gl.addColorStop(0, hexA(C.claude, 0.3 + 0.2 * seg(t, T.sk_rules, T.sk_rules + 3))); gl.addColorStop(1, hexA(C.claude, 0));
    g.fillStyle = gl; g.fillRect(cx - 300, cy - 300, 600, 600);
    g.beginPath(); g.arc(cx, cy, 130 * bk, 0, TAU); g.fillStyle = '#12141f'; g.fill(); g.strokeStyle = hexA(C.claude, 0.8); g.lineWidth = 3; g.stroke();
    spark(g, cx, cy - 10, 64 * bk, C.claude, t * 0.4);
    text(g, 'Claude Code', cx, cy + 250, { w: 800, size: 30, fam: 'title', color: C.ink, align: 'center' });
    g.restore();
    KN.forEach(([s, ic, col], k) => {
      const at = T.sk_rules + k * 0.7, fly = E(t, at, 0.9, 'io');
      if (t < at) return;
      const sx = [1080, 1780, 1080, 1780][k], sy = [250, 250, 620, 620][k];
      const ang = k * TAU / 4 + Math.PI / 4 + t * 0.12;
      const ex = cx + Math.cos(ang) * 290, ey = cy - 10 + Math.sin(ang) * 175;
      const x = lerp(sx, ex, fly), y = lerp(sy, ey, fly);
      g.save(); g.globalAlpha = E(t, at, 0.3); pill(g, s, x, y, { size: 24, w: 700, align: 'center', icon: ic, iconColor: col, fill: 'rgba(20,23,36,0.95)', stroke: hexA(col, 0.6) }); g.restore();
    });
    // andaza vs sateek
    slideIn(g, t, T.sk_exact, 0, 30, () => {
      glass(g, 100, 650, 900, 280, { r: 24, fill: 'rgba(16,19,29,0.92)' });
      icon(g, 'cross', 170, 730, 44, C.red, 4); text(g, 'Andaza lagana', 220, 730, { w: 700, size: 36, color: C.dim });
      g.save(); g.strokeStyle = hexA(C.red, 0.8); g.lineWidth = 4; g.beginPath(); g.moveTo(215, 732); g.lineTo(215 + 260 * E(t, T.sk_exact + 0.4, 0.3), 732); g.stroke(); g.restore();
      icon(g, 'check', 170, 850, 44, C.green, 4); text(g, 'Ekdam sateek code', 220, 850, { w: 800, size: 40, fam: 'title', color: C.ink });
    });
  },
};
fx(T.skills + 0.2, 'glitch', 0.3); fx(T.sk_cmd, 'typing', 0.25); fx(T.sk_cmd + 2.4, 'confirmation_001', 0.4);
fx(T.sk_why - 0.3, 'whoosh-deep', 0.45, 0.4); KN.forEach((_, k) => fx(T.sk_rules + k * 0.7 + 0.8, 'pop', 0.35, 0.5)); fx(T.sk_exact, 'swoosh-reverse', 0.35, -0.3);

// ------------------------------------------------------------------ S10 two terminals + Remotion Studio
export const studio = {
  a: T.dev, b: T.s1, tr: { type: 'slide', dir: 1 },
  draw(g, t) {
    terminal(g, 80, 150, 650, 300, t, [
      { at: T.dev_cmd, text: 'npm run dev', kind: 'cmd', cps: 16 },
      { at: T.dev_cmd + 1.2, text: 'Remotion Studio', kind: 'acc' },
      { at: T.dev_cmd + 1.6, text: 'Server ready → localhost:3000', kind: 'ok' },
    ], { title: 'Terminal 1', size: 24 });
    slideIn(g, t, T.dev_claude - 0.3, 0, 40, () => claudeCode(g, 80, 490, 650, 440, t, { prompt: '', title: 'Terminal 2 — claude', cwd: 'cwd: ~/videos/my-video' }));
    const bk = E(t, T.dev_preview - 0.2, 0.7, 'out5');
    if (bk > 0) {
      g.save(); g.globalAlpha = bk; const s = 0.9 + 0.1 * bk; g.translate(1300, 520); g.scale(s, s); g.translate(-1300, -520);
      remotionStudio(g, 770, 140, 1080, 780, t, {
        playhead: seg(t, T.dev_preview, T.s1),
        preview: (x, y, w, h) => {
          room(g, x, y, w, h, t, { r: 0, ps: 1.2 });
          const tk = 1 - seg(t, T.dev_preview + 1.5, T.dev_preview + 2.2);
          if (tk > 0) { g.fillStyle = `rgba(8,9,16,${0.9 * tk})`; g.fillRect(x, y, w, h); g.save(); g.globalAlpha = tk; text(g, 'MainVideo', x + w / 2, y + h / 2, { w: 900, size: 46, fam: 'title', color: C.ink, align: 'center' }); g.restore(); }
        },
      });
      g.restore();
    }
    const rk = E(t, T.ready, 0.6, 'back');
    if (rk > 0) {
      g.save(); g.globalAlpha = clamp(rk);
      glass(g, W / 2 - 520, 950 - 60 * rk, 1040, 100, { r: 50, fill: 'rgba(12,30,20,0.95)', glow: hexA(C.green, 0.9), stroke: hexA(C.green, 0.7) });
      icon(g, 'check', W / 2 - 440, 1000 - 60 * rk, 40, C.green, 4);
      text(g, 'Aapka AI editing studio READY', W / 2 + 30, 1002 - 60 * rk, { w: 800, size: 42, fam: 'title', color: C.ink, align: 'center' });
      g.restore();
      for (let k = 0; k < 16; k++) { const p = seg(t, T.ready, T.ready + 1.4); if (p <= 0 || p >= 1) continue; const a = k * TAU / 16; g.fillStyle = [C.claude, C.green, C.yellow, C.blue][k % 4]; g.globalAlpha = 1 - p; g.beginPath(); g.arc(W / 2 + Math.cos(a) * 600 * ease.out(p), 940 + Math.sin(a) * 200 * ease.out(p), 7, 0, TAU); g.fill(); g.globalAlpha = 1; }
    }
  },
};
fx(T.dev_cmd, 'typing', 0.2, -0.5); fx(T.dev_preview - 0.2, 'whoosh-fast', 0.45, 0.4); fx(T.dev_claude - 0.3, 'swoosh-reverse', 0.3, -0.5);
fx(T.ready, 'sparkle', 0.5); fx(T.ready + 0.05, 'boom-hit', 0.4);
