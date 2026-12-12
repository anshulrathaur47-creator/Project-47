// Film manager: shared background, scenes back to back with transitions, persistent overlay.
import { W, H, FPS, background, vignette, setEnv, seg, ease, clamp, buffer, text, C, pill, rr, hexA } from './kit.js';
import { SCENES, CHAPTERS, DURATION } from './scenes.js';
import ENVDATA from '../build/env.json';

setEnv(ENVDATA);
// springy easings can dip a hair below zero; never let a radius go negative
{
  const P = CanvasRenderingContext2D.prototype, arc = P.arc, ell = P.ellipse, rr = P.roundRect;
  P.arc = function (x, y, r, a, b, c) { return arc.call(this, x, y, Math.max(0, r), a, b, c); };
  P.ellipse = function (x, y, rx, ry, rot, a, b, c) { return ell.call(this, x, y, Math.max(0, rx), Math.max(0, ry), rot, a, b, c); };
  P.roundRect = function (x, y, w, h, r) { if (w < 0) { x += w; w = -w; } if (h < 0) { y += h; h = -h; } return rr.call(this, x, y, w, h, typeof r === 'number' ? Math.max(0, Math.min(r, w / 2, h / 2)) : r); };
}
const out = document.getElementById('c'), g = out.getContext('2d');
const Q = new URLSearchParams(location.search);
window.VIDEO = { width: W, height: H, fps: FPS, duration: DURATION };

function drawScene(sc, t, ctx) { ctx.save(); sc.draw(ctx, t, t - sc.a, sc); ctx.restore(); }

function renderAt(t) {
  t = clamp(t, 0, DURATION - 1e-4);
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.filter = 'none';
  background(g, t);
  let i = SCENES.findIndex(s => t >= s.a && t < s.b); if (i < 0) i = SCENES.length - 1;
  const sc = SCENES[i], prev = SCENES[i - 1], tr = sc.tr || {};
  const dur = tr.dur ?? 0.55, k = prev && tr.type !== 'cut' ? seg(t, sc.a, sc.a + dur) : 1;
  if (k >= 1) drawScene(sc, t, g);
  else {
    const [ba, ga] = buffer('A'), [bb, gb] = buffer('B');
    drawScene(prev, t, ga); drawScene(sc, t, gb);
    const e = ease.io(k), type = tr.type || 'zoom', sm = Math.sin(Math.PI * k);
    g.save();
    if (type === 'slide' || type === 'up') {
      const dx = type === 'slide' ? W : 0, dy = type === 'up' ? H : 0, dir = tr.dir || 1;
      g.filter = `blur(${(sm * 14).toFixed(1)}px)`;
      g.globalAlpha = 1 - e; g.drawImage(ba, -dir * e * dx * 0.45, -e * dy * 0.45);
      g.globalAlpha = e; g.drawImage(bb, dir * (1 - e) * dx * 0.45, (1 - e) * dy * 0.45);
    } else if (type === 'zoom') {
      const s1 = 1 + e * 0.35, s2 = 0.82 + e * 0.18;
      g.filter = `blur(${(sm * 10).toFixed(1)}px)`;
      g.globalAlpha = 1 - e; g.drawImage(ba, W / 2 - (W * s1) / 2, H / 2 - (H * s1) / 2, W * s1, H * s1);
      g.globalAlpha = e; g.drawImage(bb, W / 2 - (W * s2) / 2, H / 2 - (H * s2) / 2, W * s2, H * s2);
    } else if (type === 'wipe') { // accent bar sweeps across and reveals the next scene
      const x = lerpX(k);
      g.save(); g.beginPath(); g.rect(x, 0, W - x + 200, H); g.clip(); g.drawImage(ba, 0, 0); g.restore();
      g.save(); g.beginPath(); g.rect(-200, 0, x + 200, H); g.clip(); g.drawImage(bb, 0, 0); g.restore();
      const gr = g.createLinearGradient(x - 120, 0, x + 40, 0);
      gr.addColorStop(0, hexA(C.claude, 0)); gr.addColorStop(0.8, hexA(C.claude, 0.9)); gr.addColorStop(1, hexA(C.claude2, 1));
      g.fillStyle = gr; g.fillRect(x - 120, 0, 160, H);
    } else { g.globalAlpha = 1 - e; g.drawImage(ba, 0, 0); g.globalAlpha = e; g.drawImage(bb, 0, 0); }
    g.restore();
  }
  overlay(g, t);
  vignette(g, 0.5);
  const fi = 1 - seg(t, 0, 0.5), fo = seg(t, DURATION - 1.2, DURATION);
  if (fi > 0 || fo > 0) { g.fillStyle = `rgba(0,0,0,${Math.max(fi, fo)})`; g.fillRect(0, 0, W, H); }
}
const lerpX = k => -200 + ease.io(k) * (W + 400);

// chapter tag (top left) + handle (bottom right)
function overlay(g, t) {
  const ch = [...CHAPTERS].reverse().find(c => t >= c.a);
  if (ch && ch.label && t < ch.b) {
    const a = seg(t, ch.a + 0.3, ch.a + 0.9) * (1 - seg(t, ch.b - 0.5, ch.b));
    if (a > 0) {
      g.save(); g.globalAlpha = a;
      const x = 56 - (1 - ease.out(seg(t, ch.a + 0.3, ch.a + 0.9))) * 30;
      rr(g, x, 40, 54, 40, 12); g.fillStyle = C.claude; g.fill();
      text(g, ch.num, x + 27, 61, { w: 800, size: 20, fam: 'title', color: '#1a0f0a', align: 'center' });
      text(g, ch.label, x + 70, 61, { w: 700, size: 21, fam: 'ui', color: C.ink, ls: 2 });
      g.restore();
    }
  }
  if (t > 4 && t < DURATION - 14) { g.save(); g.globalAlpha = 0.55; text(g, '@anshul_rathaur47', W - 48, H - 40, { w: 600, size: 20, color: C.ink, align: 'right' }); g.restore(); }
}

window.renderAt = renderAt;
(async () => {
  try { await document.fonts.ready; for (const f of ['800 40px Poppins', '900 40px Poppins', '600 40px Inter', '700 40px Inter', '500 30px JBMono']) await document.fonts.load(f); } catch (e) {}
  renderAt(0); window.__ready = true;
  if (navigator.webdriver || Q.has('render')) return;
  if (Q.has('t')) { renderAt(+Q.get('t')); return; }
  const audio = document.getElementById('snd'), ui = document.getElementById('ui');
  let playing = false, t = 0, t0 = 0, base = 0;
  const play = () => { playing = true; base = t; t0 = performance.now(); if (audio) { audio.currentTime = t; audio.play(); } };
  const pause = () => { playing = false; audio && audio.pause(); };
  out.onclick = () => (playing ? pause() : play());
  addEventListener('keydown', e => { if (e.code === 'Space') playing ? pause() : play(); if (e.code === 'ArrowRight') { t += 5; playing ? play() : renderAt(t); } if (e.code === 'ArrowLeft') { t = Math.max(0, t - 5); playing ? play() : renderAt(t); } });
  (function loop() { if (playing) { t = audio ? audio.currentTime : base + (performance.now() - t0) / 1000; renderAt(t); } ui.textContent = t.toFixed(1) + ' s'; requestAnimationFrame(loop); })();
})();
