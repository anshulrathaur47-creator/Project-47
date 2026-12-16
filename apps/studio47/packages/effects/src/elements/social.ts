// Social / phone UI elements: chat, notification, socialpost. Generic designs (no platform logos).
import type { SfxCue } from '@s47/core';
import { bool, css, num, str, sBool, sColor, sNum, sStr } from '../util/params.ts';
import { defineElement } from './define.ts';
import { clamp01, fitText, formatNumber, inPlace, lerp, placementSchema, prog, rrect, setFont, shadow, springAt, wrap, type Ctx } from './kit.ts';

interface ChatMsg { from: 'me' | 'them'; text: string }
function chatMessages(v: unknown): ChatMsg[] {
  if (!Array.isArray(v)) return [];
  return v.map((m) => {
    if (typeof m === 'string') return { from: 'them' as const, text: m };
    const o = (m ?? {}) as Record<string, unknown>;
    return { from: o.from === 'me' ? 'me' as const : 'them' as const, text: str(o.text, '') };
  }).filter((m) => m.text).slice(0, 12);
}
const CHAT_DEFAULT: ChatMsg[] = [
  { from: 'them', text: 'Bhai reel kab aa rahi hai? 👀' },
  { from: 'me', text: 'Aaj shaam 7 baje 🔥' },
  { from: 'them', text: 'Done! Notification on kar diya ✅' },
];
/** Time (s) each message appears: typing indicator for 'them' messages first. */
export function chatTimes(msgs: ChatMsg[], gap: number, typing: number): number[] {
  const out: number[] = [];
  let t = 0.3;
  for (const m of msgs) { if (m.from === 'them') t += typing; out.push(t); t += gap; }
  return out;
}
export const chatElement = defineElement({
  id: 'chat', name: 'Chat conversation', hi: 'Chat messages', fonts: ['Inter'],
  description: 'Phone chat: bubbles pop in one by one, with a typing indicator before replies.',
  tags: ['chat', 'message', 'dm', 'conversation', 'phone'],
  props: {
    ...placementSchema(0.5, 0.45),
    contact: sStr('Contact name', 'Rahul'), status: sStr('Status', 'online'),
    messages: { type: 'array', title: 'Messages', default: CHAT_DEFAULT, items: { type: 'object', properties: { from: { type: 'string', enum: ['me', 'them'] }, text: { type: 'string' } } } },
    gap: sNum('Gap between messages (s)', 0.9, 0.1, 10, 0.05), typing: sNum('Typing time (s)', 0.7, 0, 5, 0.05),
    me: sColor('My bubble', '#1f8f5f'), them: sColor('Their bubble', '#2a2f3a'), bg: sColor('Background', '#0f141c'),
    accent: sColor('Header accent', '#25d366'), font: sStr('Font', 'Inter'), header: sBool('Show header', true),
  },
  draw(c, t, p) {
    inPlace(c, t, p, (ctx) => {
      const msgs = chatMessages(p.messages).length ? chatMessages(p.messages) : CHAT_DEFAULT;
      const fam = str(p.font, 'Inter');
      const times = chatTimes(msgs, num(p.gap, 0.9, 0.05), num(p.typing, 0.7, 0));
      const W = 900, pad = 34, maxB = 620, fs = 40, lh = 52;
      setFont(ctx, 500, fs, fam);
      const layout = msgs.map((m) => { const ls = wrap(ctx, m.text, maxB - 2 * pad, 6); const w = Math.max(...ls.map((l) => ctx.measureText(l).width)) + 2 * pad; return { ls, w, h: ls.length * lh + 34 }; });
      const header = bool(p.header, true) ? 120 : 0;
      const bodyH = layout.reduce((a, l) => a + l.h + 22, 0) + 120;
      const H = header + bodyH;
      const enter = springAt(t, 0);
      ctx.globalAlpha *= clamp01(enter * 1.5);
      ctx.translate(0, (1 - enter) * 80);
      shadow(ctx, 50, 'rgba(0,0,0,0.5)', 16);
      ctx.fillStyle = css(p.bg, '#0f141c');
      rrect(ctx, -W / 2, -H / 2, W, H, 48); ctx.fill(); shadow(ctx, 0);
      ctx.textBaseline = 'middle';
      if (header) {
        ctx.fillStyle = 'rgba(255,255,255,0.06)';
        ctx.save(); rrect(ctx, -W / 2, -H / 2, W, header, 48); ctx.clip(); ctx.fillRect(-W / 2, -H / 2, W, header); ctx.restore();
        const name = str(p.contact, 'Rahul');
        ctx.fillStyle = css(p.accent, '#25d366');
        ctx.beginPath(); ctx.arc(-W / 2 + 80, -H / 2 + header / 2, 36, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff'; setFont(ctx, 800, 36, fam); ctx.textAlign = 'center';
        ctx.fillText([...name][0]?.toUpperCase() ?? '?', -W / 2 + 80, -H / 2 + header / 2 + 2);
        ctx.textAlign = 'left'; setFont(ctx, 700, 40, fam); ctx.fillText(name, -W / 2 + 140, -H / 2 + header / 2 - 16);
        ctx.fillStyle = css(p.accent, '#25d366'); setFont(ctx, 500, 28, fam);
        const typingNow = msgs.some((m, i) => m.from === 'them' && t >= times[i] - num(p.typing, 0.7) && t < times[i]);
        ctx.fillText(typingNow ? 'typing…' : str(p.status, 'online'), -W / 2 + 140, -H / 2 + header / 2 + 24);
      }
      let y = -H / 2 + header + 40;
      setFont(ctx, 500, fs, fam);
      msgs.forEach((m, i) => {
        const L = layout[i];
        const me = m.from === 'me';
        const x = me ? W / 2 - 40 - L.w : -W / 2 + 40;
        const tStart = times[i];
        if (!me && t >= tStart - num(p.typing, 0.7) && t < tStart) {
          // Typing indicator bubble with 3 bouncing dots.
          ctx.fillStyle = css(p.them, '#2a2f3a'); rrect(ctx, x, y, 150, 76, 38); ctx.fill();
          for (let k = 0; k < 3; k++) {
            const b = Math.max(0, Math.sin((t * 6 - k * 0.7) % (Math.PI * 2)));
            ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.beginPath(); ctx.arc(x + 45 + k * 30, y + 38 - b * 10, 9, 0, Math.PI * 2); ctx.fill();
          }
        }
        const s = springAt(t, tStart, { damping: 12, stiffness: 220, mass: 0.8 });
        if (s > 0) {
          ctx.save();
          ctx.translate(me ? x + L.w : x, y + L.h);
          ctx.scale(s, s);
          ctx.translate(me ? -L.w : 0, -L.h);
          ctx.fillStyle = me ? css(p.me, '#1f8f5f') : css(p.them, '#2a2f3a');
          rrect(ctx, 0, 0, L.w, L.h, 30); ctx.fill();
          ctx.fillStyle = '#fff'; ctx.textAlign = 'left';
          L.ls.forEach((l, li) => ctx.fillText(l, pad, 17 + lh / 2 + li * lh));
          ctx.restore();
        }
        y += L.h + 22;
      });
    });
  },
  cues(p) {
    const msgs = chatMessages(p.messages).length ? chatMessages(p.messages) : CHAT_DEFAULT;
    return chatTimes(msgs, num(p.gap, 0.9, 0.05), num(p.typing, 0.7, 0)).map((t, i): SfxCue => ({ t, sfxId: msgs[i].from === 'me' ? 'ui-pluck-1' : 'pop', gain: 0.4 }));
  },
});

export const notificationElement = defineElement({
  id: 'notification', name: 'Phone notification', hi: 'Notification banner', fonts: ['Inter'],
  description: 'Phone push notification sliding down from the top, with app icon, title and message.',
  tags: ['notification', 'phone', 'alert', 'ios'],
  props: {
    ...placementSchema(0.5, 0.12),
    app: sStr('App name', 'Studio47'), title: sStr('Title', 'Naya follower! 🎉'), body: sStr('Message', 'Priya ne aapko follow kiya. Wapas follow karo?', undefined, true),
    time: sStr('Time', 'abhi'), icon: sColor('Icon colour', '#ff2d55'), iconText: sStr('Icon letter', 'S'),
    panel: sColor('Panel', '#f2f2f7f0'), text: sColor('Text', '#111111'), font: sStr('Font', 'Inter'), hold: sNum('Auto-hide after (s)', 0, 0, 60, 0.1, '0 = stay'),
  },
  draw(c, t, p) {
    inPlace(c, t, p, (ctx) => {
      const fam = str(p.font, 'Inter');
      const W = 960;
      setFont(ctx, 400, 36, fam);
      const ls = wrap(ctx, str(p.body, ''), W - 200, 3);
      const H = 150 + ls.length * 46;
      const s = springAt(t, 0, { damping: 15, stiffness: 170, mass: 1 });
      const hold = num(p.hold, 0, 0, 1e5);
      const out = hold > 0 ? prog(t, hold, 0.35, 'easeIn') : 0;
      ctx.translate(0, lerp(-H - 260, 0, s) - out * (H + 260));
      shadow(ctx, 40, 'rgba(0,0,0,0.3)', 12);
      ctx.fillStyle = css(p.panel, 'rgba(242,242,247,0.94)');
      rrect(ctx, -W / 2, 0, W, H, 44); ctx.fill(); shadow(ctx, 0);
      ctx.fillStyle = css(p.icon, '#ff2d55');
      rrect(ctx, -W / 2 + 36, 36, 84, 84, 22); ctx.fill();
      ctx.fillStyle = '#fff'; setFont(ctx, 800, 48, fam); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(str(p.iconText, 'S').slice(0, 2), -W / 2 + 78, 80);
      ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(60,60,67,0.75)'; setFont(ctx, 600, 30, fam);
      ctx.fillText(str(p.app, '').toUpperCase(), -W / 2 + 144, 52);
      ctx.textAlign = 'right'; ctx.fillText(str(p.time, ''), W / 2 - 36, 52);
      ctx.textAlign = 'left'; ctx.fillStyle = css(p.text, '#111');
      fitText(ctx, str(p.title, ''), W - 200, 40, 700, fam, 20); ctx.fillText(str(p.title, ''), -W / 2 + 144, 100);
      setFont(ctx, 400, 36, fam);
      ls.forEach((l, i) => ctx.fillText(l, -W / 2 + 144, 148 + i * 46));
    });
  },
  cues: () => [{ t: 0.05, sfxId: 'ding', gain: 0.55 }],
});

function heart(ctx: Ctx, x: number, y: number, s: number): void {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.3);
  ctx.bezierCurveTo(x - s * 0.1, y - s * 0.15, x - s * 0.62, y - s * 0.05, x - s * 0.5, y + s * 0.3);
  ctx.bezierCurveTo(x - s * 0.42, y + s * 0.55, x - s * 0.1, y + s * 0.72, x, y + s * 0.88);
  ctx.bezierCurveTo(x + s * 0.1, y + s * 0.72, x + s * 0.42, y + s * 0.55, x + s * 0.5, y + s * 0.3);
  ctx.bezierCurveTo(x + s * 0.62, y - s * 0.05, x + s * 0.1, y - s * 0.15, x, y + s * 0.3);
  ctx.closePath();
}
export const socialpostElement = defineElement({
  id: 'socialpost', name: 'Social post card', hi: 'Post card', fonts: ['Inter'],
  description: 'Generic social post card: avatar + handle, image (asset or gradient), caption, likes counting up, heart pop.',
  tags: ['social', 'post', 'instagram style', 'card', 'likes'],
  props: {
    ...placementSchema(0.5, 0.47),
    handle: sStr('Handle', '@anshul_rathaur47'), name: sStr('Name', 'Anshul Rathaur'), verified: sBool('Verified tick', true),
    image: sStr('Image asset id', ''), caption: sStr('Caption', 'Ye reel bana li sirf phone pe 😎 #studio47', undefined, true),
    likes: sNum('Likes', 125000, 0, 1e10, 1), likeAt: sNum('Like at (s)', 0.9, 0, 30, 0.05),
    grad1: sColor('Placeholder colour 1', '#ff7a18'), grad2: sColor('Placeholder colour 2', '#af002d'),
    panel: sColor('Card', '#ffffff'), text: sColor('Text', '#111111'), font: sStr('Font', 'Inter'),
  },
  draw(c, t, p) {
    inPlace(c, t, p, (ctx) => {
      const fam = str(p.font, 'Inter'), W = 880, img = 880, H = 140 + img + 230;
      const s = springAt(t, 0, { damping: 15, stiffness: 150, mass: 1 });
      ctx.globalAlpha *= clamp01(s * 1.4);
      ctx.scale(lerp(0.85, 1, s), lerp(0.85, 1, s));
      shadow(ctx, 60, 'rgba(0,0,0,0.45)', 20);
      ctx.fillStyle = css(p.panel, '#fff'); rrect(ctx, -W / 2, -H / 2, W, H, 36); ctx.fill(); shadow(ctx, 0);
      // Header.
      const top = -H / 2;
      const ag = ctx.createLinearGradient(-W / 2 + 40, top + 30, -W / 2 + 120, top + 110);
      ag.addColorStop(0, '#feda75'); ag.addColorStop(0.5, '#d62976'); ag.addColorStop(1, '#4f5bd5');
      ctx.fillStyle = ag; ctx.beginPath(); ctx.arc(-W / 2 + 80, top + 70, 42, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = css(p.panel, '#fff'); ctx.beginPath(); ctx.arc(-W / 2 + 80, top + 70, 35, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#444'; setFont(ctx, 800, 34, fam); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText([...str(p.name, 'A')][0] ?? 'A', -W / 2 + 80, top + 72);
      ctx.textAlign = 'left'; ctx.fillStyle = css(p.text, '#111'); setFont(ctx, 700, 36, fam);
      const handle = str(p.handle, '');
      ctx.fillText(handle, -W / 2 + 145, top + 70);
      if (bool(p.verified, true)) {
        const hx = -W / 2 + 145 + ctx.measureText(handle).width + 26;
        ctx.fillStyle = '#3897f0'; ctx.beginPath(); ctx.arc(hx, top + 70, 15, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(hx - 7, top + 70); ctx.lineTo(hx - 2, top + 76); ctx.lineTo(hx + 8, top + 63); ctx.stroke();
      }
      // Image.
      const iy = top + 140;
      ctx.save(); ctx.beginPath(); ctx.rect(-W / 2, iy, W, img); ctx.clip();
      const src = str(p.image, '') ? c.assets?.image(str(p.image, '')) : undefined;
      if (src) {
        const sw = (src as { width?: number }).width ?? img, sh = (src as { height?: number }).height ?? img;
        const k = Math.max(W / sw, img / sh);
        ctx.drawImage(src, -sw * k / 2, iy + img / 2 - sh * k / 2, sw * k, sh * k);
      } else {
        const g = ctx.createLinearGradient(-W / 2, iy, W / 2, iy + img);
        g.addColorStop(0, css(p.grad1, '#ff7a18')); g.addColorStop(1, css(p.grad2, '#af002d'));
        ctx.fillStyle = g; ctx.fillRect(-W / 2, iy, W, img);
        ctx.fillStyle = 'rgba(255,255,255,0.18)';
        for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(-W / 2 + (i * 233 + 90) % W, iy + (i * 377 + 160) % img, 90 + i * 30, 0, Math.PI * 2); ctx.fill(); }
      }
      // Double-tap heart burst on the image.
      const likeAt = num(p.likeAt, 0.9, 0, 1e4);
      const hb = springAt(t, likeAt, { damping: 7, stiffness: 260, mass: 0.7 });
      const hf = 1 - prog(t, likeAt + 0.6, 0.3);
      if (hb > 0 && hf > 0) {
        ctx.save(); ctx.globalAlpha *= hf; ctx.translate(0, iy + img / 2 - 90); ctx.scale(hb * 2.2, hb * 2.2);
        shadow(ctx, 20, 'rgba(0,0,0,0.3)', 4); ctx.fillStyle = '#fff'; heart(ctx, 0, 0, 100); ctx.fill(); ctx.restore();
      }
      ctx.restore();
      // Actions + likes.
      const ay = iy + img + 60;
      const liked = t >= likeAt;
      const hs = liked ? 1 + 0.35 * Math.sin(Math.PI * clamp01((t - likeAt) / 0.3)) : 1;
      ctx.save(); ctx.translate(-W / 2 + 64, ay - 24); ctx.scale(hs, hs);
      heart(ctx, 0, 0, 56);
      if (liked) { ctx.fillStyle = '#ff3040'; ctx.fill(); } else { ctx.strokeStyle = css(p.text, '#111'); ctx.lineWidth = 5; ctx.stroke(); }
      ctx.restore();
      ctx.strokeStyle = css(p.text, '#111'); ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(-W / 2 + 160, ay, 26, Math.PI * 0.7, Math.PI * 2.55); ctx.lineTo(-W / 2 + 140, ay + 30); ctx.closePath(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-W / 2 + 225, ay - 22); ctx.lineTo(-W / 2 + 280, ay - 22); ctx.lineTo(-W / 2 + 245, ay + 26); ctx.lineTo(-W / 2 + 240, ay - 4); ctx.closePath(); ctx.stroke();
      const likes = num(p.likes, 125000, 0) * (0.86 + 0.14 * prog(t, likeAt, 1.4, 'easeOut'));
      ctx.fillStyle = css(p.text, '#111'); setFont(ctx, 700, 34, fam); ctx.textAlign = 'left';
      ctx.fillText(`${formatNumber(likes, 'compact', 0)} likes`, -W / 2 + 40, ay + 70);
      setFont(ctx, 400, 32, fam);
      const cap = wrap(ctx, `${handle} ${str(p.caption, '')}`, W - 80, 2);
      cap.forEach((l, i) => ctx.fillText(l, -W / 2 + 40, ay + 118 + i * 40));
    });
  },
  cues: (p) => [{ t: num(p.likeAt, 0.9), sfxId: 'pop', gain: 0.5 }],
});
