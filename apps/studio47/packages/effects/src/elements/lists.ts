// List elements: checklist, steps.
import type { SfxCue } from '@s47/core';
import { css, num, str, sColor, sEnum, sNum, sStr } from '../util/params.ts';
import { defineElement } from './define.ts';
import { clamp01, fitText, inPlace, lines, placementSchema, prog, rrect, setFont, shadow, springAt } from './kit.ts';

const CHECK_DEFAULT = ['Script likho', 'Shoot karo', 'Studio47 mein edit', 'Post + share 🚀'];
export const checklistElement = defineElement({
  id: 'checklist', name: 'Checklist', hi: 'Checklist ✓', fonts: ['Poppins'],
  description: 'Checklist whose items slide in and get ticked one by one.',
  tags: ['list', 'checklist', 'todo', 'steps'],
  props: {
    ...placementSchema(0.5, 0.45),
    title: sStr('Title', 'Aaj ka plan'), items: { type: 'array', title: 'Items', default: CHECK_DEFAULT, items: { type: 'string' } },
    interval: sNum('Time per item (s)', 0.7, 0.1, 10, 0.05), strike: { type: 'boolean', title: 'Strike through done items', default: false },
    color: sColor('Tick colour', '#3dff8f'), text: sColor('Text', '#ffffff'), panel: sColor('Panel', '#0b0f1acc'), font: sStr('Font', 'Poppins'),
  },
  draw(c, t, p) {
    inPlace(c, t, p, (ctx) => {
      const items = lines(p.items, CHECK_DEFAULT).slice(0, 10), fam = str(p.font, 'Poppins'), iv = num(p.interval, 0.7, 0.05);
      const rowH = 120, W = 900, title = str(p.title, ''), H = (title ? 140 : 40) + items.length * rowH + 30;
      const enter = springAt(t, 0);
      ctx.globalAlpha *= clamp01(enter * 1.4);
      shadow(ctx, 40, 'rgba(0,0,0,0.4)', 12);
      ctx.fillStyle = css(p.panel, 'rgba(11,15,26,0.8)'); rrect(ctx, -W / 2, -H / 2, W, H, 44); ctx.fill(); shadow(ctx, 0);
      ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
      if (title) { ctx.fillStyle = css(p.text, '#fff'); fitText(ctx, title, W - 100, 60, 800, fam); ctx.fillText(title, -W / 2 + 50, -H / 2 + 80); }
      const base = ctx.globalAlpha;
      items.forEach((it, i) => {
        const y = -H / 2 + (title ? 140 : 40) + i * rowH + rowH / 2;
        const tin = 0.2 + i * iv;
        const a = prog(t, tin, 0.35);
        ctx.globalAlpha = base * a;
        const x = -W / 2 + 60 + (1 - a) * 40;
        ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 5;
        rrect(ctx, x, y - 32, 64, 64, 16); ctx.stroke();
        const tick = prog(t, tin + iv * 0.55, 0.3, 'easeOut');
        if (tick > 0) {
          ctx.fillStyle = css(p.color, '#3dff8f'); rrect(ctx, x, y - 32, 64, 64, 16); ctx.globalAlpha = base * a * tick; ctx.fill(); ctx.globalAlpha = base * a;
          ctx.strokeStyle = '#0b0f1a'; ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
          const pts: [number, number][] = [[x + 15, y + 2], [x + 28, y + 15], [x + 50, y - 13]];
          const l1 = Math.hypot(13, 13), l2 = Math.hypot(22, 28), d = tick * (l1 + l2);
          ctx.beginPath(); ctx.moveTo(...pts[0]);
          if (d <= l1) ctx.lineTo(pts[0][0] + 13 * d / l1, pts[0][1] + 13 * d / l1);
          else { ctx.lineTo(...pts[1]); const f = (d - l1) / l2; ctx.lineTo(pts[1][0] + 22 * f, pts[1][1] - 28 * f); }
          ctx.stroke();
        }
        ctx.fillStyle = css(p.text, '#fff');
        fitText(ctx, it, W - 230, 48, 600, fam, 18);
        ctx.fillText(it, x + 100, y + 2);
        if (p.strike === true && tick > 0) {
          const w = ctx.measureText(it).width * tick;
          ctx.strokeStyle = css(p.text, '#fff'); ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x + 100, y + 2); ctx.lineTo(x + 100 + w, y + 2); ctx.stroke();
        }
      });
    });
  },
  cues(p) {
    const iv = num(p.interval, 0.7, 0.05);
    return lines(p.items, CHECK_DEFAULT).slice(0, 10).map((_, i): SfxCue => ({ t: 0.2 + i * iv + iv * 0.55, sfxId: 'ui-confirmation-1', gain: 0.35 }));
  },
});

const STEPS_DEFAULT = ['Idea', 'Shoot', 'Edit', 'Viral'];
export const stepsElement = defineElement({
  id: 'steps', name: 'Steps', hi: 'Step by step', fonts: ['Poppins'],
  description: 'Numbered steps joined by a line that fills as each step becomes active.',
  tags: ['steps', 'process', 'how to', 'timeline'],
  props: {
    ...placementSchema(0.5, 0.5),
    items: { type: 'array', title: 'Steps', default: STEPS_DEFAULT, items: { type: 'string' } },
    layout: sEnum('Layout', ['vertical', 'horizontal'] as const, 'vertical'),
    interval: sNum('Time per step (s)', 0.8, 0.1, 10, 0.05), color: sColor('Active colour', '#ffd43d'), idle: sColor('Idle colour', '#ffffff40'),
    text: sColor('Text', '#ffffff'), font: sStr('Font', 'Poppins'),
  },
  draw(c, t, p) {
    inPlace(c, t, p, (ctx) => {
      const items = lines(p.items, STEPS_DEFAULT).slice(0, 8), n = items.length, iv = num(p.interval, 0.8, 0.05), fam = str(p.font, 'Poppins');
      const vert = p.layout !== 'horizontal';
      const span = vert ? Math.min(1100, (n - 1) * 230) : 860;
      const pos = (i: number): [number, number] => (n <= 1 ? [0, 0] : vert ? [-280, -span / 2 + (i * span) / (n - 1)] : [-span / 2 + (i * span) / (n - 1), -60]);
      const active = (t - 0.3) / iv; // fractional active index
      ctx.lineCap = 'round';
      if (n > 1) {
        const [x0, y0] = pos(0), [x1, y1] = pos(n - 1);
        ctx.strokeStyle = css(p.idle, 'rgba(255,255,255,0.25)'); ctx.lineWidth = 12;
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
        const f = clamp01(active / (n - 1));
        ctx.strokeStyle = css(p.color, '#ffd43d');
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + (x1 - x0) * f, y0 + (y1 - y0) * f); ctx.stroke();
      }
      items.forEach((it, i) => {
        const [x, y] = pos(i);
        const on = springAt(t, 0.3 + i * iv, { damping: 10, stiffness: 200, mass: 0.9 });
        const appear = prog(t, i * 0.08, 0.3);
        ctx.save(); ctx.globalAlpha *= appear;
        const r = 58 * (1 + 0.15 * Math.max(0, on - 1 < 0 ? Math.sin(Math.PI * clamp01(on)) : 0));
        ctx.fillStyle = on > 0.5 ? css(p.color, '#ffd43d') : '#1a1f2b';
        ctx.strokeStyle = css(p.color, '#ffd43d'); ctx.lineWidth = 6;
        shadow(ctx, on > 0.5 ? 26 : 0, 'rgba(255,212,61,0.6)');
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); shadow(ctx, 0);
        ctx.fillStyle = on > 0.5 ? '#111' : css(p.text, '#fff');
        setFont(ctx, 900, 54, fam); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(String(i + 1), x, y + 3);
        ctx.fillStyle = css(p.text, '#fff');
        if (vert) { ctx.textAlign = 'left'; fitText(ctx, it, 560, 60, on > 0.5 ? 800 : 600, fam, 18); ctx.fillText(it, x + 100, y + 2); }
        else { fitText(ctx, it, span / Math.max(1, n - 1) - 10, 44, on > 0.5 ? 800 : 600, fam, 16); ctx.fillText(it, x, y + 110); }
        ctx.restore();
      });
    });
  },
  cues: (p) => lines(p.items, STEPS_DEFAULT).slice(0, 8).map((_, i) => ({ t: 0.3 + i * num(p.interval, 0.8, 0.05), sfxId: 'ui-select-1', gain: 0.35 })),
});
