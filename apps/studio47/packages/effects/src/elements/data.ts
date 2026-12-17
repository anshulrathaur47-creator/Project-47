// Data / number elements: counter, bars, progress, timer, stars, equalizer.
import type { SfxCue } from '@s47/core';
import { valueNoise1D } from '@s47/core';
import { bool, css, num, oneOf, str, sBool, sColor, sEnum, sNum, sStr } from '../util/params.ts';
import { defineElement } from './define.ts';
import { clamp01, fitText, formatNumber, inPlace, lerp, placementSchema, prog, rgba, rrect, setFont, shadow, springAt, type Ctx } from './kit.ts';

const NUM_STYLES = ['indian', 'intl', 'compact-in', 'compact', 'plain'] as const;

/** Counter value at time t (count-up with expo ease-out). */
export function counterValue(t: number, p: Record<string, unknown>): number {
  const from = num(p.from, 0), to = num(p.to, 100000), d = num(p.countDuration, 1.6, 0.01, 60), delay = num(p.delay, 0.15, 0, 60);
  return lerp(from, to, prog(t, delay, d, 'expoOut'));
}

export const counterElement = defineElement({
  id: 'counter', name: 'Counter', hi: 'Number ginti', fonts: ['Poppins', 'Inter'],
  description: 'Big number that counts up (₹, %, followers) with Indian lakh/crore formatting.',
  tags: ['number', 'stat', 'count', 'data'],
  props: {
    ...placementSchema(0.5, 0.42),
    from: sNum('From', 0, -1e12, 1e12, 1), to: sNum('To', 100000, -1e12, 1e12, 1),
    decimals: sNum('Decimals', 0, 0, 3, 1),
    format: sEnum('Format', NUM_STYLES, 'indian', undefined, ['1,00,000', '100,000', '1 L', '100K', '100000']),
    prefix: sStr('Prefix', '₹'), suffix: sStr('Suffix', '+'),
    label: sStr('Label', 'Total kamai'),
    countDuration: sNum('Count time (s)', 1.6, 0.1, 20, 0.1), delay: sNum('Delay (s)', 0.15, 0, 10, 0.05),
    color: sColor('Number colour', '#ffffff'), accent: sColor('Accent', '#ffd43d'), font: sStr('Font', 'Poppins'),
    size: sNum('Number size (px)', 190, 40, 400, 1),
  },
  draw(c, t, p) {
    inPlace(c, t, p, (ctx) => {
      const v = counterValue(t, p);
      const text = `${str(p.prefix, '')}${formatNumber(v, oneOf(p.format, NUM_STYLES, 'indian'), num(p.decimals, 0, 0, 3))}${str(p.suffix, '')}`;
      const fam = str(p.font, 'Poppins');
      const settle = springAt(t, num(p.delay, 0.15) + num(p.countDuration, 1.6), { damping: 9, stiffness: 220, mass: 1 });
      const pop = 1 + 0.08 * Math.sin(Math.PI * clamp01(settle));
      const enter = springAt(t, 0, { damping: 13, stiffness: 170, mass: 1 });
      ctx.save();
      ctx.scale(pop * (0.6 + 0.4 * enter), pop * (0.6 + 0.4 * enter));
      ctx.globalAlpha *= clamp01(enter * 1.5);
      const size = fitText(ctx, text, 980, num(p.size, 190, 10, 800), 900, fam, 40);
      ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
      shadow(ctx, 30, 'rgba(0,0,0,0.45)', 8);
      ctx.fillStyle = css(p.color, '#fff');
      ctx.fillText(text, 0, size * 0.35);
      shadow(ctx, 0);
      // Accent underline grows with the count.
      const w = Math.min(ctx.measureText(text).width, 980) * prog(t, num(p.delay, 0.15), num(p.countDuration, 1.6), 'easeOut');
      ctx.fillStyle = css(p.accent, '#ffd43d');
      rrect(ctx, -w / 2, size * 0.5, w, Math.max(8, size * 0.07), 6); ctx.fill();
      const label = str(p.label, '');
      if (label) {
        const la = prog(t, 0.25, 0.5);
        ctx.globalAlpha *= la;
        fitText(ctx, label.toUpperCase(), 900, size * 0.26, 700, fam, 18);
        ctx.fillStyle = css(p.color, '#fff');
        ctx.fillText(label.toUpperCase(), 0, size * 0.5 + size * 0.4 + (1 - la) * 20);
      }
      ctx.restore();
    });
  },
  cues: (p) => [{ t: num(p.delay, 0.15) + num(p.countDuration, 1.6), sfxId: 'ding', gain: 0.6 }],
});

interface BarItem { label: string; value: number; color?: string }
function barItems(v: unknown): BarItem[] {
  if (!Array.isArray(v)) return [];
  return v.map((x, i) => {
    if (x && typeof x === 'object') { const o = x as Record<string, unknown>; return { label: str(o.label, `#${i + 1}`), value: num(o.value, 0), color: typeof o.color === 'string' ? o.color : undefined }; }
    return { label: `#${i + 1}`, value: num(x, 0) };
  }).slice(0, 12);
}
const BAR_DEFAULT = [
  { label: 'Mumbai', value: 92 }, { label: 'Delhi', value: 78 }, { label: 'Bengaluru', value: 64 }, { label: 'Jaipur', value: 41 },
];

export const barsElement = defineElement({
  id: 'bars', name: 'Bar chart', hi: 'Bar chart', fonts: ['Poppins'],
  description: 'Horizontal bar chart: bars grow one by one and values count up.',
  tags: ['chart', 'data', 'ranking', 'compare'],
  props: {
    ...placementSchema(0.5, 0.45),
    title: sStr('Title', 'Kaun sabse aage?'),
    items: { type: 'array', title: 'Bars', default: BAR_DEFAULT, items: { type: 'object', properties: { label: { type: 'string' }, value: { type: 'number' }, color: { type: 'string', format: 'color' } } } },
    suffix: sStr('Value suffix', '%'), max: sNum('Max value (0 = auto)', 0, 0, 1e12, 1),
    stagger: sNum('Stagger (s)', 0.18, 0, 2, 0.01), color: sColor('Bar colour', '#3dff8f'), highlight: sColor('Top bar colour', '#ffd43d'),
    text: sColor('Text colour', '#ffffff'), panel: sColor('Panel', '#0b0f1acc'), font: sStr('Font', 'Poppins'),
  },
  draw(c, t, p) {
    inPlace(c, t, p, (ctx) => {
      const items = barItems(p.items);
      const list = items.length ? items : barItems(BAR_DEFAULT);
      const fam = str(p.font, 'Poppins');
      const max = num(p.max, 0) > 0 ? num(p.max, 0) : Math.max(1e-9, ...list.map((b) => Math.abs(b.value)));
      const W = 920, rowH = 118, top = 150, H = top + list.length * rowH + 40;
      const enter = springAt(t, 0);
      ctx.globalAlpha *= clamp01(enter * 1.4);
      ctx.translate(0, (1 - enter) * 60);
      shadow(ctx, 40, 'rgba(0,0,0,0.4)', 12);
      ctx.fillStyle = css(p.panel, 'rgba(11,15,26,0.8)');
      rrect(ctx, -W / 2, -H / 2, W, H, 44); ctx.fill();
      shadow(ctx, 0);
      ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
      ctx.fillStyle = css(p.text, '#fff');
      fitText(ctx, str(p.title, ''), W - 100, 60, 800, fam, 24);
      ctx.fillText(str(p.title, ''), -W / 2 + 50, -H / 2 + 85);
      const st = num(p.stagger, 0.18, 0, 5);
      const baseA = ctx.globalAlpha;
      list.forEach((b, i) => {
        const y = -H / 2 + top + i * rowH + rowH / 2;
        const g = springAt(t, 0.3 + i * st, { damping: 16, stiffness: 120, mass: 1 });
        const frac = clamp01(Math.abs(b.value) / max);
        const track = W - 450; // leaves room for the value label on the right
        const bw = Math.max(0, track * frac * g);
        ctx.globalAlpha = baseA * clamp01(g * 2);
        setFont(ctx, 600, 40, fam);
        ctx.fillStyle = css(p.text, '#fff');
        ctx.textAlign = 'left';
        ctx.fillText(fitLabel(ctx, b.label, 230), -W / 2 + 50, y);
        const x0 = -W / 2 + 290;
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        rrect(ctx, x0, y - 30, track, 60, 30); ctx.fill();
        const col = b.color ?? (i === 0 ? css(p.highlight, '#ffd43d') : css(p.color, '#3dff8f'));
        const grad = ctx.createLinearGradient(x0, 0, x0 + bw, 0);
        grad.addColorStop(0, rgba(col.startsWith('#') ? col : '#3dff8f', 0.75)); grad.addColorStop(1, col);
        ctx.fillStyle = grad;
        if (bw > 1) { rrect(ctx, x0, y - 30, Math.max(bw, 60 * g), 60, 30); ctx.fill(); }
        setFont(ctx, 800, 38, fam);
        ctx.textAlign = 'right';
        ctx.fillStyle = css(p.text, '#fff');
        ctx.fillText(`${formatNumber(b.value * g, 'intl', Number.isInteger(b.value) ? 0 : 1)}${str(p.suffix, '')}`, W / 2 - 40, y);
      });
    });
  },
  cues: (p) => barItems(p.items).map((_, i) => ({ t: 0.3 + i * num(p.stagger, 0.18), sfxId: 'pop', gain: 0.35 })),
});
function fitLabel(ctx: Ctx, s: string, w: number): string {
  if (ctx.measureText(s).width <= w) return s;
  let out = s;
  while (out.length > 1 && ctx.measureText(out + '…').width > w) out = out.slice(0, -1);
  return out + '…';
}

export const progressElement = defineElement({
  id: 'progress', name: 'Progress bar', hi: 'Progress bar', fonts: ['Poppins'],
  description: 'Progress bar or ring with a percentage; follows time or a fixed/keyframed value.',
  tags: ['progress', 'loading', 'percent'],
  props: {
    ...placementSchema(0.5, 0.5),
    style: sEnum('Style', ['bar', 'ring'] as const, 'bar'),
    value: sNum('Value (-1 = follow time)', -1, -1, 1, 0.01, 'Keyframe for manual control'),
    fillTime: sNum('Fill time (s)', 3, 0.1, 120, 0.1),
    label: sStr('Label', 'Loading…'), showPercent: sBool('Show %', true),
    color: sColor('Fill', '#3dff8f'), track: sColor('Track', '#ffffff33'), text: sColor('Text', '#ffffff'), font: sStr('Font', 'Poppins'),
    width: sNum('Width (px)', 820, 100, 1080, 1),
  },
  draw(c, t, p) {
    inPlace(c, t, p, (ctx) => {
      const v = num(p.value, -1) >= 0 ? clamp01(num(p.value, 0)) : prog(t, 0.2, num(p.fillTime, 3, 0.1), 'easeInOut');
      const fam = str(p.font, 'Poppins');
      const enter = springAt(t, 0);
      ctx.globalAlpha *= clamp01(enter * 1.5);
      ctx.textBaseline = 'middle';
      if (p.style === 'ring') {
        const R = 170;
        ctx.lineWidth = 34; ctx.lineCap = 'round';
        ctx.strokeStyle = css(p.track, 'rgba(255,255,255,0.2)');
        ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = css(p.color, '#3dff8f');
        shadow(ctx, 24, rgba(str(p.color, '#3dff8f'), 0.6));
        if (v > 0.001) { ctx.beginPath(); ctx.arc(0, 0, R, -Math.PI / 2, -Math.PI / 2 + v * Math.PI * 2); ctx.stroke(); }
        shadow(ctx, 0);
        ctx.fillStyle = css(p.text, '#fff'); ctx.textAlign = 'center';
        setFont(ctx, 900, 96, fam); ctx.fillText(`${Math.round(v * 100)}%`, 0, 0);
        if (str(p.label, '')) { fitText(ctx, str(p.label, ''), 700, 44, 600, fam); ctx.fillText(str(p.label, ''), 0, R + 80); }
        return;
      }
      const W = num(p.width, 820, 50, 2000), H = 46;
      ctx.fillStyle = css(p.track, 'rgba(255,255,255,0.2)');
      rrect(ctx, -W / 2, -H / 2, W, H, H / 2); ctx.fill();
      const grad = ctx.createLinearGradient(-W / 2, 0, W / 2, 0);
      grad.addColorStop(0, rgba(str(p.color, '#3dff8f'), 0.7)); grad.addColorStop(1, css(p.color, '#3dff8f'));
      ctx.fillStyle = grad;
      shadow(ctx, 20, rgba(str(p.color, '#3dff8f'), 0.5));
      if (v > 0.001) { rrect(ctx, -W / 2, -H / 2, Math.max(H, W * v), H, H / 2); ctx.fill(); }
      shadow(ctx, 0);
      // Moving sheen.
      if (v > 0.02 && v < 1) {
        const sx = -W / 2 + W * v * ((t * 0.8) % 1);
        const sg = ctx.createLinearGradient(sx - 60, 0, sx + 60, 0);
        sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, 'rgba(255,255,255,0.45)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.save(); rrect(ctx, -W / 2, -H / 2, Math.max(H, W * v), H, H / 2); ctx.clip(); ctx.fillStyle = sg; ctx.fillRect(sx - 60, -H / 2, 120, H); ctx.restore();
      }
      ctx.fillStyle = css(p.text, '#fff');
      setFont(ctx, 700, 44, fam);
      ctx.textAlign = 'left'; ctx.fillText(str(p.label, ''), -W / 2, -H / 2 - 44);
      if (bool(p.showPercent, true)) { ctx.textAlign = 'right'; setFont(ctx, 900, 48, fam); ctx.fillText(`${Math.round(v * 100)}%`, W / 2, -H / 2 - 44); }
    });
  },
});

export const timerElement = defineElement({
  id: 'timer', name: 'Countdown timer', hi: 'Countdown', fonts: ['Poppins', 'JetBrains Mono'],
  description: 'Countdown with a depleting ring (or digital clock) and a tick every second.',
  tags: ['timer', 'countdown', 'clock'],
  props: {
    ...placementSchema(0.5, 0.45),
    seconds: sNum('Count from (s)', 10, 1, 3600, 1), style: sEnum('Style', ['ring', 'digital'] as const, 'ring'),
    label: sStr('Label', 'Jaldi karo!'), color: sColor('Colour', '#ffd43d'), urgent: sColor('Last 3 s colour', '#ff3b3b'),
    text: sColor('Text', '#ffffff'), font: sStr('Font', 'Poppins'), ticks: sBool('Tick sound', true),
  },
  draw(c, t, p) {
    inPlace(c, t, p, (ctx) => {
      const total = num(p.seconds, 10, 1, 36000);
      const left = Math.max(0, total - t);
      const shown = Math.ceil(left - 1e-6);
      const urgent = shown <= 3 && left > 0;
      const col = urgent ? css(p.urgent, '#ff3b3b') : css(p.color, '#ffd43d');
      const fam = str(p.font, 'Poppins');
      const frac = t % 1; // pulse at each second boundary
      const pulse = 1 + (urgent ? 0.12 : 0.05) * Math.exp(-frac * 8);
      const enter = springAt(t, 0);
      ctx.scale(pulse * (0.7 + 0.3 * enter), pulse * (0.7 + 0.3 * enter));
      ctx.globalAlpha *= clamp01(enter * 1.5);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const mm = Math.floor(shown / 60), ss = shown % 60;
      const label = total >= 60 ? `${mm}:${String(ss).padStart(2, '0')}` : String(shown);
      if (p.style === 'digital') {
        ctx.fillStyle = 'rgba(10,10,14,0.85)';
        rrect(ctx, -330, -140, 660, 280, 40); ctx.fill();
        ctx.fillStyle = col; shadow(ctx, 30, col);
        setFont(ctx, 700, 170, 'JetBrains Mono');
        ctx.fillText(`${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`, 0, 8);
        shadow(ctx, 0);
      } else {
        const R = 190;
        ctx.fillStyle = 'rgba(10,10,14,0.6)';
        ctx.beginPath(); ctx.arc(0, 0, R + 40, 0, Math.PI * 2); ctx.fill();
        ctx.lineWidth = 26; ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgba(255,255,255,0.15)'; ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = col; shadow(ctx, 26, col);
        const f = left / total;
        if (f > 0.001) { ctx.beginPath(); ctx.arc(0, 0, R, -Math.PI / 2, -Math.PI / 2 + f * Math.PI * 2); ctx.stroke(); }
        shadow(ctx, 0);
        ctx.fillStyle = css(p.text, '#fff');
        fitText(ctx, label, R * 1.6, 180, 900, fam, 40);
        ctx.fillText(label, 0, 6);
      }
      const lab = str(p.label, '');
      if (lab) { ctx.fillStyle = css(p.text, '#fff'); fitText(ctx, lab, 900, 56, 800, fam, 20); ctx.fillText(lab, 0, 300); }
    });
  },
  cues(p) {
    const total = Math.min(600, Math.round(num(p.seconds, 10, 1, 3600)));
    const out: SfxCue[] = [];
    if (bool(p.ticks, true)) for (let i = 0; i < total; i++) out.push({ t: i, sfxId: total - i <= 3 ? 'ui-tick-2' : 'ui-tick-1', gain: total - i <= 3 ? 0.6 : 0.35 });
    out.push({ t: total, sfxId: 'ding', gain: 0.8 });
    return out;
  },
});

/** Star path (5 points) centred at 0,0. */
function starPath(ctx: Ctx, R: number, r: number): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, rad = i % 2 ? r : R;
    if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad); else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath();
}
export const starsElement = defineElement({
  id: 'stars', name: 'Star rating', hi: 'Rating stars', fonts: ['Poppins'],
  description: 'Rating stars that pop in one by one (supports half stars) with a score label.',
  tags: ['rating', 'review', 'stars'],
  props: {
    ...placementSchema(0.5, 0.5),
    rating: sNum('Rating', 4.5, 0, 10, 0.1), count: sNum('Stars', 5, 1, 10, 1),
    label: sStr('Label', '4.5/5 • Must try!'), color: sColor('Star colour', '#ffc53d'), empty: sColor('Empty colour', '#ffffff40'),
    text: sColor('Text', '#ffffff'), stagger: sNum('Stagger (s)', 0.12, 0, 1, 0.01), font: sStr('Font', 'Poppins'),
  },
  draw(c, t, p) {
    inPlace(c, t, p, (ctx) => {
      const n = Math.round(num(p.count, 5, 1, 10)), rating = num(p.rating, 4.5, 0, n);
      const R = 70, gap = 170, x0 = -((n - 1) * gap) / 2;
      for (let i = 0; i < n; i++) {
        const s = springAt(t, 0.1 + i * num(p.stagger, 0.12), { damping: 8, stiffness: 200, mass: 0.8 });
        if (s <= 0) continue;
        ctx.save();
        ctx.translate(x0 + i * gap, 0);
        ctx.rotate((1 - s) * -0.8);
        ctx.scale(s, s);
        starPath(ctx, R, R * 0.45);
        ctx.fillStyle = css(p.empty, 'rgba(255,255,255,0.25)'); ctx.fill();
        const fill = clamp01(rating - i);
        if (fill > 0) {
          ctx.save(); ctx.clip();
          ctx.fillStyle = css(p.color, '#ffc53d'); shadow(ctx, 20, rgba(str(p.color, '#ffc53d'), 0.7));
          ctx.fillRect(-R, -R, 2 * R * fill, 2 * R);
          ctx.restore();
        }
        ctx.restore();
      }
      const lab = str(p.label, '');
      if (lab) {
        const a = prog(t, 0.2 + n * num(p.stagger, 0.12), 0.4);
        ctx.globalAlpha *= a;
        ctx.fillStyle = css(p.text, '#fff'); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        fitText(ctx, lab, 950, 58, 800, str(p.font, 'Poppins'), 20);
        ctx.fillText(lab, 0, 150 + (1 - a) * 20);
      }
    });
  },
  cues: (p) => Array.from({ length: Math.round(num(p.count, 5, 1, 10)) }, (_, i) => ({ t: 0.1 + i * num(p.stagger, 0.12), sfxId: 'pop', gain: 0.3 })),
});

/** Equalizer bar heights 0..1 at time t: from asset analysis peaks/beats when available, else a bpm groove. */
export function eqLevels(t: number, n: number, seed: number, p: Record<string, unknown>, analysis?: { peaks?: Float32Array; beats?: number[]; bpm?: number }): number[] {
  const at = t + num(p.audioOffset, 0);
  const bpm = analysis?.bpm ?? num(p.bpm, 120, 30, 300);
  let energy = 0.6;
  let beat = 0;
  if (analysis?.peaks && analysis.peaks.length > 1) {
    const rate = num(p.peaksPerSecond, 100, 1, 1000);
    const i = Math.min(analysis.peaks.length - 1, Math.max(0, Math.floor(at * rate)));
    energy = clamp01(analysis.peaks[i] * 1.4);
  }
  if (analysis?.beats && analysis.beats.length) {
    let last = -1e9;
    for (const b of analysis.beats) { if (b <= at) last = b; else break; }
    beat = Math.exp(-(at - last) * 7);
  } else {
    const ph = (at * bpm) / 60;
    beat = Math.exp(-(ph - Math.floor(ph)) * 4);
  }
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    const f = i / Math.max(1, n - 1);
    const tilt = 1 - 0.45 * f; // more energy in the lows
    const wob = 0.5 + 0.5 * valueNoise1D(at * (3 + f * 9) + i * 7.31, seed + i);
    out.push(clamp01(0.08 + tilt * (0.35 * wob + 0.55 * beat * (0.6 + 0.4 * valueNoise1D(i * 1.7, seed))) * energy / 0.6));
  }
  return out;
}
export const equalizerElement = defineElement({
  id: 'equalizer', name: 'Equalizer', hi: 'Music bars', fonts: [],
  description: 'Bouncing music bars that follow the song (beats/levels from analysis) or a bpm groove.',
  tags: ['music', 'audio', 'equalizer', 'visualizer'],
  props: {
    ...placementSchema(0.5, 0.8),
    audio: sStr('Song asset id', '', 'Uses its beats/levels when analysed'), audioOffset: sNum('Audio offset (s)', 0, -600, 600, 0.01),
    bpm: sNum('BPM (no analysis)', 120, 30, 300, 1), bars: sNum('Bars', 24, 4, 96, 1), width: sNum('Width (px)', 820, 100, 1080, 1),
    height: sNum('Max height (px)', 260, 20, 1000, 1), mirror: sBool('Mirror (up + down)', true),
    color: sColor('Colour', '#3dff8f'), color2: sColor('Top colour', '#00c2ff'), glow: sNum('Glow', 0.6, 0, 1),
  },
  draw(c, t, p) {
    inPlace(c, t, p, (ctx) => {
      const n = Math.round(num(p.bars, 24, 2, 128)), W = num(p.width, 820, 10, 4000), H = num(p.height, 260, 5, 3000);
      const id = str(p.audio, '');
      const lv = eqLevels(t, n, c.seed ?? 0, p, id ? c.analysis?.(id) : undefined);
      const gap = W / n, bw = gap * 0.62;
      const g = ctx.createLinearGradient(0, H / 2, 0, -H / 2);
      g.addColorStop(0, css(p.color, '#3dff8f')); g.addColorStop(1, css(p.color2, '#00c2ff'));
      ctx.fillStyle = g;
      shadow(ctx, 30 * num(p.glow, 0.6, 0, 1), rgba(str(p.color, '#3dff8f'), 0.8));
      const enter = prog(t, 0, 0.4);
      const mirror = bool(p.mirror, true);
      for (let i = 0; i < n; i++) {
        const h = Math.max(bw, lv[i] * H * enter);
        const x = -W / 2 + i * gap + (gap - bw) / 2;
        if (mirror) rrect(ctx, x, -h / 2, bw, h, bw / 2); else rrect(ctx, x, H / 2 - h, bw, h, bw / 2);
        ctx.fill();
      }
      shadow(ctx, 0);
    });
  },
});
