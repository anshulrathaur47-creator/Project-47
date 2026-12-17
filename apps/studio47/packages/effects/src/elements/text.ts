// Text elements: lowerthird, titlecard, ticker, quote, callout.
import { bool, css, num, str, sBool, sColor, sEnum, sNum, sStr } from '../util/params.ts';
import { defineElement } from './define.ts';
import { clamp01, fitText, inPlace, lerp, placementSchema, prog, rgba, rrect, setFont, shadow, springAt, wrap } from './kit.ts';

export const lowerthirdElement = defineElement({
  id: 'lowerthird', name: 'Lower third', hi: 'Naam patti', fonts: ['Poppins', 'Inter'],
  description: 'Name + title strap: accent bar wipes in, panel slides, text reveals. Brand handle by default.',
  tags: ['lower third', 'name', 'title', 'intro'],
  props: {
    ...placementSchema(0.06, 0.7),
    name: sStr('Name', 'Anshul Rathaur'), title: sStr('Title', '@anshul_rathaur47'),
    accent: sColor('Accent', '#ffd43d'), panel: sColor('Panel', '#0b0f1ae6'), text: sColor('Name colour', '#ffffff'), sub: sColor('Title colour', '#ffd43d'),
    font: sStr('Font', 'Poppins'), align: sEnum('Align', ['left', 'right'] as const, 'left'),
  },
  draw(c, t, p) {
    inPlace(c, t, p, (ctx) => {
      const fam = str(p.font, 'Poppins');
      const name = str(p.name, ''), title = str(p.title, '');
      setFont(ctx, 800, 64, fam);
      const nw = Math.min(860, ctx.measureText(name).width);
      setFont(ctx, 600, 40, fam);
      const tw = Math.min(860, ctx.measureText(title).width);
      const W = Math.max(nw, tw) + 110, H = title ? 190 : 120;
      const right = p.align === 'right';
      if (right) ctx.scale(-1, 1);
      const bar = prog(t, 0, 0.35, 'easeOut');
      const panel = springAt(t, 0.12, { damping: 18, stiffness: 140, mass: 1 });
      const txt = prog(t, 0.3, 0.45, 'easeOut');
      // Accent bar.
      ctx.fillStyle = css(p.accent, '#ffd43d');
      rrect(ctx, 0, -H / 2 + (1 - bar) * H / 2, 16, H * bar, 8); ctx.fill();
      // Panel slides out from behind the bar (clip).
      ctx.save();
      ctx.beginPath(); ctx.rect(22, -H / 2 - 40, W + 40, H + 80); ctx.clip();
      ctx.translate(-(1 - panel) * (W + 30), 0);
      shadow(ctx, 30, 'rgba(0,0,0,0.35)', 10);
      ctx.fillStyle = css(p.panel, 'rgba(11,15,26,0.9)');
      rrect(ctx, 22, -H / 2, W, H, 22); ctx.fill();
      shadow(ctx, 0);
      ctx.restore();
      // Text reveals upwards through masks.
      ctx.save();
      if (right) ctx.scale(-1, 1);
      const tx = right ? -(22 + 50) : 22 + 50;
      ctx.textAlign = right ? 'right' : 'left'; ctx.textBaseline = 'alphabetic';
      ctx.beginPath(); ctx.rect(right ? -(W + 30) : 22, -H / 2, W + 10, H); ctx.clip();
      const baseA = ctx.globalAlpha;
      ctx.globalAlpha = baseA * txt;
      fitText(ctx, name, 860, 64, 800, fam, 24);
      ctx.fillStyle = css(p.text, '#fff');
      ctx.fillText(name, tx, (title ? -2 : 22) + (1 - txt) * 60);
      if (title) {
        const t2 = prog(t, 0.42, 0.45, 'easeOut');
        ctx.globalAlpha = baseA * t2;
        fitText(ctx, title, 860, 40, 600, fam, 18);
        ctx.fillStyle = css(p.sub, '#ffd43d');
        ctx.fillText(title, tx, 58 + (1 - t2) * 50);
      }
      ctx.restore();
    });
  },
  cues: () => [{ t: 0.05, sfxId: 'whoosh-soft', gain: 0.4 }],
});

export const titlecardElement = defineElement({
  id: 'titlecard', name: 'Title card', hi: 'Bada title', fonts: ['Anton', 'Poppins'],
  description: 'Big title with letters springing in, a subtitle and rule lines; optional backdrop.',
  tags: ['title', 'intro', 'chapter', 'heading'],
  props: {
    ...placementSchema(0.5, 0.45),
    title: sStr('Title', 'EPISODE 1'), subtitle: sStr('Subtitle', 'Kahani shuru hoti hai…'),
    font: sStr('Title font', 'Anton'), subFont: sStr('Subtitle font', 'Poppins'), size: sNum('Title size (px)', 170, 30, 400, 1),
    color: sColor('Title colour', '#ffffff'), accent: sColor('Accent', '#ff2d55'), backdrop: sBool('Backdrop', true),
    backdropColor: sColor('Backdrop colour', '#000000b3'), stagger: sNum('Letter stagger (s)', 0.04, 0, 0.3, 0.005),
  },
  draw(c, t, p) {
    inPlace(c, t, p, (ctx) => {
      const title = str(p.title, ''), sub = str(p.subtitle, ''), fam = str(p.font, 'Anton');
      const size = fitText(ctx, title, 960, num(p.size, 170, 10, 800), 400, fam, 30);
      const chars = [...title];
      const widths = chars.map((ch) => ctx.measureText(ch).width);
      const total = widths.reduce((a, b) => a + b, 0);
      if (bool(p.backdrop, true)) {
        const b = prog(t, 0, 0.5, 'easeOut');
        ctx.fillStyle = css(p.backdropColor, 'rgba(0,0,0,0.7)');
        const bw = (total + 160) * b;
        rrect(ctx, -bw / 2, -size * 0.85, bw, size * 1.7 + (sub ? 90 : 0), 26); ctx.fill();
      }
      ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
      let x = -total / 2;
      const st = num(p.stagger, 0.04, 0, 1);
      chars.forEach((ch, i) => {
        const s = springAt(t, 0.1 + i * st, { damping: 11, stiffness: 180, mass: 0.9 });
        if (s > 0) {
          ctx.save();
          ctx.translate(x + widths[i] / 2, size * 0.35);
          ctx.scale(1, lerp(0.2, 1, Math.min(1.2, s)));
          ctx.translate(0, (1 - s) * size * 0.4);
          ctx.globalAlpha *= clamp01(s * 2);
          ctx.fillStyle = css(p.color, '#fff');
          shadow(ctx, 18, 'rgba(0,0,0,0.5)', 6);
          ctx.fillText(ch, -widths[i] / 2, 0);
          ctx.restore();
        }
        x += widths[i];
      });
      const rule = prog(t, 0.2 + chars.length * st, 0.5, 'easeInOut');
      ctx.fillStyle = css(p.accent, '#ff2d55');
      const rw = total * 0.5 * rule;
      ctx.fillRect(-rw, -size * 0.62, rw * 2, 8);
      if (sub) {
        const a = prog(t, 0.35 + chars.length * st, 0.5);
        ctx.globalAlpha *= a;
        ctx.textAlign = 'center';
        fitText(ctx, sub, 900, 50, 600, str(p.subFont, 'Poppins'), 18);
        ctx.fillStyle = css(p.color, '#fff');
        ctx.fillText(sub, 0, size * 0.35 + 85 + (1 - a) * 20);
      }
    });
  },
  cues: () => [{ t: 0.1, sfxId: 'whoosh-deep', gain: 0.5 }, { t: 0.4, sfxId: 'boom', gain: 0.35 }],
});

/** Ticker scroll offset in px at time t (deterministic, wraps every text+gap width). */
export function tickerOffset(t: number, speed: number, loopW: number): number {
  return loopW > 0 ? (t * speed) % loopW : 0;
}
export const tickerElement = defineElement({
  id: 'ticker', name: 'News ticker', hi: 'Breaking news patti', fonts: ['Roboto Condensed', 'Poppins'],
  description: 'Scrolling news ticker with a label box (BREAKING / LIVE), seamless loop.',
  tags: ['news', 'ticker', 'breaking', 'crawl'],
  props: {
    ...placementSchema(0.5, 0.78),
    label: sStr('Label', 'BREAKING'), text: sStr('Text', 'Sensex 800 points upar • Mumbai mein baarish ka alert • Naya iPhone launch, kya hai daam?', undefined, true),
    speed: sNum('Speed (px/s)', 220, 20, 1200, 5), separator: sStr('Separator', '   ◆   '),
    labelColor: sColor('Label box', '#e10600'), bar: sColor('Bar', '#ffffff'), textColor: sColor('Text colour', '#111111'),
    font: sStr('Font', 'Roboto Condensed'), height: sNum('Height (px)', 96, 40, 200, 1), width: sNum('Width (px)', 1080, 200, 1080, 1),
  },
  draw(c, t, p) {
    inPlace(c, t, p, (ctx) => {
      const W = num(p.width, 1080, 50, 4000), H = num(p.height, 96, 20, 400), fam = str(p.font, 'Roboto Condensed');
      const open = prog(t, 0, 0.4, 'easeOut');
      ctx.save();
      ctx.beginPath(); ctx.rect(-W / 2, -H / 2, W * open, H); ctx.clip();
      ctx.fillStyle = css(p.bar, '#fff');
      ctx.fillRect(-W / 2, -H / 2, W, H);
      setFont(ctx, 800, H * 0.46, fam);
      const label = str(p.label, '');
      const lw = label ? ctx.measureText(label).width + H * 0.8 : 0;
      // Scrolling text (clipped right of the label).
      const body = str(p.text, '') + str(p.separator, '   ◆   ');
      setFont(ctx, 600, H * 0.46, fam);
      const bw = ctx.measureText(body).width;
      ctx.save();
      ctx.beginPath(); ctx.rect(-W / 2 + lw, -H / 2, W - lw, H); ctx.clip();
      ctx.fillStyle = css(p.textColor, '#111');
      ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
      const off = tickerOffset(t, num(p.speed, 220, 1, 5000), bw);
      for (let x = -W / 2 + lw + 20 - off; x < W / 2; x += Math.max(bw, 10)) ctx.fillText(body, x, 2);
      ctx.restore();
      if (label) {
        ctx.fillStyle = css(p.labelColor, '#e10600');
        ctx.fillRect(-W / 2, -H / 2, lw, H);
        ctx.beginPath(); ctx.moveTo(-W / 2 + lw, -H / 2); ctx.lineTo(-W / 2 + lw + H * 0.3, 0); ctx.lineTo(-W / 2 + lw, H / 2); ctx.fill();
        // Live pulse dot.
        const pulse = 0.55 + 0.45 * Math.cos(t * Math.PI * 2);
        ctx.fillStyle = `rgba(255,255,255,${pulse.toFixed(3)})`;
        ctx.beginPath(); ctx.arc(-W / 2 + H * 0.3, 0, H * 0.09, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff'; setFont(ctx, 800, H * 0.46, fam); ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
        ctx.fillText(label, -W / 2 + H * 0.5, 2);
      }
      ctx.restore();
    });
  },
  cues: () => [{ t: 0, sfxId: 'whoosh-fast', gain: 0.35 }],
});

export const quoteElement = defineElement({
  id: 'quote', name: 'Quote card', hi: 'Quote / vichar', fonts: ['Fraunces', 'Poppins'],
  description: 'Big quote marks, the quote revealed word by word, and the author.',
  tags: ['quote', 'text', 'motivation'],
  props: {
    ...placementSchema(0.5, 0.45),
    quote: sStr('Quote', 'Mehnat itni khamoshi se karo ki safalta shor macha de.', undefined, true), author: sStr('Author', '— Unknown'),
    font: sStr('Quote font', 'Fraunces'), authorFont: sStr('Author font', 'Poppins'), size: sNum('Text size (px)', 72, 24, 160, 1),
    color: sColor('Text colour', '#ffffff'), accent: sColor('Accent', '#ffd43d'), panel: sColor('Panel', '#00000099'), wordRate: sNum('Words per second', 6, 1, 40, 0.5),
  },
  draw(c, t, p) {
    inPlace(c, t, p, (ctx) => {
      const fam = str(p.font, 'Fraunces'), size = num(p.size, 72, 8, 400);
      setFont(ctx, 600, size, fam, true);
      const ls = wrap(ctx, str(p.quote, ''), 860, 8);
      const lh = size * 1.3, H = ls.length * lh + 280;
      const enter = springAt(t, 0);
      ctx.globalAlpha *= clamp01(enter * 1.4);
      ctx.fillStyle = css(p.panel, 'rgba(0,0,0,0.6)');
      rrect(ctx, -500, -H / 2, 1000, H, 40); ctx.fill();
      ctx.fillStyle = css(p.accent, '#ffd43d');
      setFont(ctx, 900, 260, fam);
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      const qs = springAt(t, 0.05, { damping: 9, stiffness: 200, mass: 1 });
      ctx.save(); ctx.translate(-440, -H / 2 + 200); ctx.scale(qs, qs); ctx.fillText('“', -30, 0); ctx.restore();
      setFont(ctx, 600, size, fam, true);
      ctx.textAlign = 'center';
      const rate = num(p.wordRate, 6, 0.1, 100);
      let wi = 0;
      ls.forEach((line, li) => {
        const words = line.split(' ');
        const lineW = ctx.measureText(line).width;
        let x = -lineW / 2;
        ctx.textAlign = 'left';
        for (const w of words) {
          const a = prog(t, 0.3 + wi / rate, 0.25);
          const ww = ctx.measureText(w + ' ').width;
          if (a > 0) {
            ctx.save(); ctx.globalAlpha *= a; ctx.fillStyle = css(p.color, '#fff');
            ctx.fillText(w, x, -H / 2 + 170 + li * lh + size * 0.8 + (1 - a) * 18); ctx.restore();
          }
          x += ww; wi++;
        }
      });
      const author = str(p.author, '');
      if (author) {
        const a = prog(t, 0.4 + wi / rate, 0.4);
        ctx.globalAlpha *= a;
        ctx.textAlign = 'right'; ctx.fillStyle = css(p.accent, '#ffd43d');
        fitText(ctx, author, 800, 42, 700, str(p.authorFont, 'Poppins'));
        ctx.fillText(author, 440, H / 2 - 60);
      }
    });
  },
});

export const calloutElement = defineElement({
  id: 'callout', name: 'Callout', hi: 'Yahan dekho label', fonts: ['Poppins'],
  description: 'Pulsing ring on a point with a leader line drawing out to a label.',
  tags: ['callout', 'pointer', 'label', 'annotate'],
  props: {
    targetX: sNum('Target X', 0.35, 0, 1), targetY: sNum('Target Y', 0.42, 0, 1),
    x: sNum('Label X', 0.68, 0, 1), y: sNum('Label Y', 0.3, 0, 1), scale: sNum('Size', 1, 0.2, 4),
    duration: sNum('Clip length (s)', 0, 0, 600, 0.1), outro: sNum('Fade-out (s)', 0.35, 0, 3, 0.05),
    text: sStr('Label', 'Yahi hai asli secret!'), color: sColor('Colour', '#ffd43d'), textColor: sColor('Text colour', '#111111'),
    font: sStr('Font', 'Poppins'),
  },
  draw(c, t, p) {
    const W = c.width || 1080, H = c.height || 1920;
    const ox = num(p.x, 0.68) * W, oy = num(p.y, 0.3) * H;
    const tx = (num(p.targetX, 0.35) * W - ox), ty = (num(p.targetY, 0.42) * H - oy);
    inPlace(c, t, p, (ctx) => {
      const s = num(p.scale, 1, 0.01, 20) * (W / 1080);
      const px = tx / s, py = ty / s;
      const col = css(p.color, '#ffd43d');
      // Ring at the target.
      const ring = springAt(t, 0, { damping: 9, stiffness: 180, mass: 1 });
      const pulse = (t * 1.2) % 1;
      ctx.strokeStyle = col; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.arc(px, py, 34 * ring, 0, Math.PI * 2); ctx.stroke();
      ctx.save(); ctx.globalAlpha *= (1 - pulse) * ring; ctx.beginPath(); ctx.arc(px, py, 34 + pulse * 60, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(px, py, 10 * ring, 0, Math.PI * 2); ctx.fill();
      // Leader: target → elbow → label.
      const d = prog(t, 0.2, 0.45, 'easeInOut');
      const ex = 0, ey = py; // elbow: horizontal from the target, then up/down into the label
      const segs: [number, number, number, number][] = [[px, py, ex, ey], [ex, ey, 0, 0]];
      const lens = segs.map(([a, b, c2, d2]) => Math.hypot(c2 - a, d2 - b));
      let left = d * (lens[0] + lens[1]);
      ctx.lineWidth = 6; ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = 0; i < 2; i++) {
        const [a, b, c2, d2] = segs[i];
        const f = lens[i] > 0 ? clamp01(left / lens[i]) : 1;
        ctx.moveTo(a, b); ctx.lineTo(a + (c2 - a) * f, b + (d2 - b) * f);
        left -= lens[i];
      }
      ctx.stroke();
      // Label pops at the end of the line.
      const lab = springAt(t, 0.55, { damping: 10, stiffness: 200, mass: 1 });
      if (lab > 0) {
        const text = str(p.text, '');
        const fs = fitText(ctx, text, 620, 50, 800, str(p.font, 'Poppins'), 18);
        const w = ctx.measureText(text).width + 60, h = fs + 46;
        ctx.save(); ctx.scale(lab, lab);
        shadow(ctx, 24, 'rgba(0,0,0,0.35)', 8);
        ctx.fillStyle = col; rrect(ctx, -w / 2, -h / 2, w, h, h / 2); ctx.fill(); shadow(ctx, 0);
        ctx.fillStyle = css(p.textColor, '#111'); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(text, 0, 2);
        ctx.restore();
      }
    });
  },
  cues: () => [{ t: 0.55, sfxId: 'pop', gain: 0.45 }],
});
