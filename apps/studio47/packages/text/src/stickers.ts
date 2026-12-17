// Vector "die-cut" stickers for the sign dictionary (no image assets needed, crisp at any size).
// Known ids are drawn as paths; any other id/emoji is drawn as an emoji glyph on a white disc.
import { signById } from './signs.ts';

type Ctx = OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D;

/** Sticker ids drawn as vector paths. */
export const VECTOR_STICKERS = ['heart', 'heart-break', 'eye', 'dream-bubble', 'tear', 'moon', 'sun', 'rain', 'fire', 'money', 'house', 'star', 'sparkle', 'clock', 'music'] as const;

export interface StickerOptions {
  /** Seconds since the sticker appeared (drives idle motion: flicker, rays, falling drops). */
  t?: number;
  /** Outline colour of the die-cut border. Default white. */
  outline?: string;
  /** Disable the drop shadow. */
  noShadow?: boolean;
}

function heartPath(ctx: Ctx, s: number): void {
  // unit heart centred at 0,0 spanning about [-0.5,0.5]
  ctx.beginPath();
  ctx.moveTo(0, 0.38 * s);
  ctx.bezierCurveTo(-0.62 * s, -0.02 * s, -0.42 * s, -0.56 * s, 0, -0.24 * s);
  ctx.bezierCurveTo(0.42 * s, -0.56 * s, 0.62 * s, -0.02 * s, 0, 0.38 * s);
  ctx.closePath();
}

function cloudPath(ctx: Ctx, s: number): void {
  ctx.beginPath();
  const bumps: [number, number, number][] = [[-0.28, 0.05, 0.2], [-0.08, -0.12, 0.26], [0.2, -0.05, 0.22], [0.32, 0.1, 0.16], [0.02, 0.14, 0.2], [-0.36, 0.14, 0.13]];
  for (const [x, y, r] of bumps) { ctx.moveTo((x + r) * s, y * s); ctx.arc(x * s, y * s, r * s, 0, Math.PI * 2); }
}

function shadowOn(ctx: Ctx, s: number, opt: StickerOptions): void {
  if (opt.noShadow) return;
  ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 0.12 * s; ctx.shadowOffsetY = 0.04 * s;
}
function shadowOff(ctx: Ctx): void { ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0; }

/** Stroke the current path as a die-cut border, then fill it. */
function dieCut(ctx: Ctx, s: number, fill: string | CanvasGradient, opt: StickerOptions, outlineScale = 1): void {
  shadowOn(ctx, s, opt);
  ctx.lineJoin = 'round';
  ctx.strokeStyle = opt.outline ?? '#ffffff';
  ctx.lineWidth = 0.12 * s * outlineScale;
  ctx.stroke();
  shadowOff(ctx);
  ctx.fillStyle = fill;
  ctx.fill('nonzero');
}

/**
 * Draw sticker `id` centred at (x, y) with nominal size `size` (px). The caller applies pop/scale
 * animation with ctx transforms; this function draws the resting sticker plus subtle idle motion.
 */
export function drawSticker(ctx: Ctx, id: string, x: number, y: number, size: number, opt: StickerOptions = {}): void {
  const s = size, t = opt.t ?? 0;
  ctx.save();
  ctx.translate(x, y);
  switch (id) {
    case 'heart': {
      const beat = 1 + 0.06 * Math.max(0, Math.sin(t * 7.5)) ** 4;
      ctx.scale(beat, beat);
      heartPath(ctx, s);
      const g = ctx.createLinearGradient(0, -0.5 * s, 0, 0.4 * s); g.addColorStop(0, '#ff5a7a'); g.addColorStop(1, '#d4002f');
      dieCut(ctx, s, g, opt);
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath(); ctx.ellipse(-0.2 * s, -0.22 * s, 0.09 * s, 0.05 * s, -0.6, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'heart-break': {
      const split = Math.min(1, t / 0.35) * 0.07 * s;
      const crack: [number, number][] = [[0, -0.24], [-0.06, -0.08], [0.05, 0.02], [-0.04, 0.16], [0.02, 0.26], [0, 0.38]];
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(side * split, Math.abs(split) * 0.3);
        ctx.rotate(side * split * 0.004);
        ctx.beginPath();
        ctx.rect(side < 0 ? -s : 0, -s, s, 2 * s);
        ctx.clip();
        // clip along the crack: build the half-heart path then cut with polygon
        ctx.beginPath();
        ctx.moveTo(crack[0][0] * s, crack[0][1] * s);
        for (const [cx, cy] of crack) ctx.lineTo(cx * s, cy * s);
        ctx.lineTo(side * s, 0.5 * s); ctx.lineTo(side * s, -0.6 * s); ctx.closePath();
        ctx.clip();
        heartPath(ctx, s);
        const g = ctx.createLinearGradient(0, -0.5 * s, 0, 0.4 * s); g.addColorStop(0, '#ff6b81'); g.addColorStop(1, '#b3002a');
        dieCut(ctx, s, g, opt);
        ctx.restore();
      }
      ctx.strokeStyle = 'rgba(60,0,10,0.55)'; ctx.lineWidth = 0.025 * s;
      ctx.beginPath(); crack.forEach(([cx, cy], i) => (i ? ctx.lineTo(cx * s, cy * s) : ctx.moveTo(cx * s, cy * s))); ctx.stroke();
      break;
    }
    case 'eye': {
      const blink = (t % 2.6) > 2.45 ? 0.15 : 1;
      ctx.beginPath();
      ctx.moveTo(-0.5 * s, 0);
      ctx.quadraticCurveTo(0, -0.5 * s * blink, 0.5 * s, 0);
      ctx.quadraticCurveTo(0, 0.5 * s * blink, -0.5 * s, 0);
      ctx.closePath();
      dieCut(ctx, s, '#ffffff', { ...opt, outline: opt.outline ?? '#1b1b28' }, 0.45);
      ctx.save(); ctx.clip();
      const look = Math.sin(t * 1.7) * 0.06 * s;
      const g = ctx.createRadialGradient(look, 0, 0, look, 0, 0.2 * s); g.addColorStop(0, '#4cc9ff'); g.addColorStop(1, '#1257b8');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(look, 0, 0.19 * s, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0b0b0f'; ctx.beginPath(); ctx.arc(look, 0, 0.085 * s, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(look + 0.06 * s, -0.06 * s, 0.035 * s, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      break;
    }
    case 'dream-bubble': {
      const bob = Math.sin(t * 2.2) * 0.03 * s;
      ctx.translate(0, bob);
      cloudPath(ctx, s);
      dieCut(ctx, s, '#f4f7ff', { ...opt, outline: opt.outline ?? '#9fb6ff' }, 0.5);
      ctx.fillStyle = '#f4f7ff'; ctx.strokeStyle = '#9fb6ff'; ctx.lineWidth = 0.04 * s;
      for (const [bx, by, r] of [[-0.38, 0.4, 0.07], [-0.5, 0.55, 0.045]] as const) { ctx.beginPath(); ctx.arc(bx * s, by * s, r * s, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
      ctx.fillStyle = '#ffd23f';
      starPath(ctx, 0.0, 0.0, 0.11 * s, 0.05 * s); ctx.fill();
      starPath(ctx, 0.17 * s, -0.08 * s, 0.06 * s, 0.025 * s); ctx.fill();
      break;
    }
    case 'tear': {
      const fall = ((t * 0.6) % 1) * 0.08 * s;
      ctx.translate(0, fall);
      ctx.beginPath();
      ctx.moveTo(0, -0.48 * s);
      ctx.bezierCurveTo(0.1 * s, -0.22 * s, 0.34 * s, 0.0, 0.3 * s, 0.18 * s);
      ctx.arc(0, 0.18 * s, 0.3 * s, 0, Math.PI, false);
      ctx.bezierCurveTo(-0.34 * s, 0.0, -0.1 * s, -0.22 * s, 0, -0.48 * s);
      ctx.closePath();
      const g = ctx.createLinearGradient(0, -0.5 * s, 0, 0.5 * s); g.addColorStop(0, '#9be7ff'); g.addColorStop(1, '#1e88e5');
      dieCut(ctx, s, g, opt);
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.beginPath(); ctx.ellipse(-0.1 * s, 0.12 * s, 0.05 * s, 0.1 * s, 0.3, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'moon': {
      ctx.rotate(-0.35 + Math.sin(t * 1.3) * 0.05);
      ctx.beginPath();
      ctx.arc(0, 0, 0.42 * s, Math.PI * 0.32, Math.PI * 1.68, false);
      ctx.arc(0.2 * s, -0.04 * s, 0.34 * s, Math.PI * 1.45, Math.PI * 0.55, true);
      ctx.closePath();
      const g = ctx.createLinearGradient(-0.4 * s, 0, 0.2 * s, 0); g.addColorStop(0, '#ffe680'); g.addColorStop(1, '#f5b800');
      dieCut(ctx, s, g, opt);
      break;
    }
    case 'sun': {
      ctx.rotate(t * 0.8);
      ctx.beginPath();
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2;
        ctx.moveTo(Math.cos(a - 0.12) * 0.3 * s, Math.sin(a - 0.12) * 0.3 * s);
        ctx.lineTo(Math.cos(a) * 0.5 * s, Math.sin(a) * 0.5 * s);
        ctx.lineTo(Math.cos(a + 0.12) * 0.3 * s, Math.sin(a + 0.12) * 0.3 * s);
      }
      ctx.closePath();
      dieCut(ctx, s, '#ffb300', opt, 0.5);
      ctx.beginPath(); ctx.arc(0, 0, 0.3 * s, 0, Math.PI * 2);
      const g = ctx.createRadialGradient(-0.08 * s, -0.08 * s, 0, 0, 0, 0.3 * s); g.addColorStop(0, '#fff3a0'); g.addColorStop(1, '#ffc400');
      dieCut(ctx, s, g, opt, 0.5);
      break;
    }
    case 'rain': {
      ctx.fillStyle = '#4fc3f7';
      for (let k = 0; k < 4; k++) {
        const ph = ((t * 1.6 + k * 0.27) % 1);
        const dx = (-0.24 + k * 0.16) * s, dy = (0.12 + ph * 0.38) * s;
        ctx.globalAlpha = 1 - ph;
        ctx.beginPath(); ctx.ellipse(dx, dy, 0.025 * s, 0.07 * s, 0.2, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.translate(0, -0.12 * s);
      cloudPath(ctx, s * 0.95);
      dieCut(ctx, s, '#cfd8e6', opt, 0.6);
      break;
    }
    case 'fire': {
      const f = 1 + Math.sin(t * 13) * 0.04 + Math.sin(t * 7.3) * 0.03;
      ctx.scale(1, f);
      const flame = (w: number, h: number) => {
        ctx.beginPath();
        ctx.moveTo(0, -h * s);
        ctx.bezierCurveTo(w * 0.5 * s, -h * 0.5 * s, w * s, -0.05 * s, w * 0.8 * s, 0.22 * s);
        ctx.bezierCurveTo(w * 0.6 * s, 0.5 * s, -w * 0.6 * s, 0.5 * s, -w * 0.8 * s, 0.22 * s);
        ctx.bezierCurveTo(-w * s, -0.05 * s, -w * 0.2 * s, -h * 0.3 * s, 0, -h * s);
        ctx.closePath();
      };
      flame(0.4, 0.5);
      const g = ctx.createLinearGradient(0, -0.5 * s, 0, 0.45 * s); g.addColorStop(0, '#ff3d00'); g.addColorStop(1, '#ff9100');
      dieCut(ctx, s, g, opt);
      flame(0.22, 0.22); ctx.fillStyle = '#ffd740'; ctx.fill();
      break;
    }
    case 'money': {
      ctx.rotate(Math.sin(t * 2) * 0.08);
      ctx.beginPath(); ctx.arc(0, 0, 0.42 * s, 0, Math.PI * 2);
      const g = ctx.createRadialGradient(-0.12 * s, -0.14 * s, 0, 0, 0, 0.42 * s); g.addColorStop(0, '#fff176'); g.addColorStop(1, '#f9a825');
      dieCut(ctx, s, g, opt);
      ctx.strokeStyle = '#c17900'; ctx.lineWidth = 0.03 * s; ctx.beginPath(); ctx.arc(0, 0, 0.33 * s, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#a15c00'; ctx.font = `800 ${0.5 * s}px "Noto Sans Devanagari", "Inter", sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('₹', 0, 0.02 * s);
      break;
    }
    case 'house': {
      ctx.beginPath();
      ctx.moveTo(0, -0.46 * s); ctx.lineTo(0.46 * s, -0.04 * s); ctx.lineTo(0.34 * s, -0.04 * s); ctx.lineTo(0.34 * s, 0.4 * s);
      ctx.lineTo(-0.34 * s, 0.4 * s); ctx.lineTo(-0.34 * s, -0.04 * s); ctx.lineTo(-0.46 * s, -0.04 * s); ctx.closePath();
      dieCut(ctx, s, '#ff8a65', opt);
      ctx.fillStyle = '#6d4c41'; ctx.fillRect(-0.08 * s, 0.12 * s, 0.16 * s, 0.28 * s);
      ctx.fillStyle = '#fff59d'; ctx.fillRect(0.12 * s, 0.04 * s, 0.13 * s, 0.12 * s); ctx.fillRect(-0.25 * s, 0.04 * s, 0.13 * s, 0.12 * s);
      break;
    }
    case 'star': {
      ctx.rotate(Math.sin(t * 2.5) * 0.15);
      starPath(ctx, 0, 0, 0.48 * s, 0.21 * s);
      const g = ctx.createLinearGradient(0, -0.5 * s, 0, 0.5 * s); g.addColorStop(0, '#fff176'); g.addColorStop(1, '#ffb300');
      dieCut(ctx, s, g, opt);
      break;
    }
    case 'sparkle': {
      for (const [sx, sy, r, ph] of [[0, 0, 0.42, 0], [0.32, -0.3, 0.16, 1.3], [-0.3, 0.28, 0.12, 2.1]] as const) {
        const k = 0.75 + 0.25 * Math.sin(t * 6 + ph);
        sparklePath(ctx, sx * s, sy * s, r * s * k);
        dieCut(ctx, s, '#fff8c4', { ...opt, outline: opt.outline ?? '#ffcc00' }, 0.35);
      }
      break;
    }
    case 'clock': {
      ctx.beginPath(); ctx.arc(0, 0, 0.42 * s, 0, Math.PI * 2);
      dieCut(ctx, s, '#fafafa', { ...opt, outline: opt.outline ?? '#ff5252' }, 0.6);
      ctx.strokeStyle = '#212121'; ctx.lineCap = 'round';
      const a1 = t * 2 - Math.PI / 2, a2 = t * 0.25 - Math.PI / 2;
      ctx.lineWidth = 0.05 * s; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a1) * 0.3 * s, Math.sin(a1) * 0.3 * s); ctx.stroke();
      ctx.lineWidth = 0.07 * s; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a2) * 0.2 * s, Math.sin(a2) * 0.2 * s); ctx.stroke();
      break;
    }
    case 'music': {
      ctx.rotate(Math.sin(t * 3) * 0.12);
      ctx.beginPath();
      ctx.ellipse(-0.2 * s, 0.26 * s, 0.14 * s, 0.1 * s, -0.4, 0, Math.PI * 2);
      ctx.moveTo(0.38 * s, 0.16 * s); ctx.ellipse(0.24 * s, 0.16 * s, 0.14 * s, 0.1 * s, -0.4, 0, Math.PI * 2);
      ctx.rect(-0.08 * s, -0.36 * s, 0.06 * s, 0.62 * s);
      ctx.rect(0.36 * s, -0.46 * s, 0.06 * s, 0.62 * s);
      ctx.moveTo(-0.08 * s, -0.36 * s); ctx.lineTo(0.42 * s, -0.46 * s); ctx.lineTo(0.42 * s, -0.32 * s); ctx.lineTo(-0.08 * s, -0.22 * s); ctx.closePath();
      dieCut(ctx, s, '#7c4dff', opt);
      break;
    }
    default: {
      const emoji = signById(id)?.emoji ?? id;
      ctx.beginPath(); ctx.arc(0, 0, 0.46 * s, 0, Math.PI * 2);
      shadowOn(ctx, s, opt); ctx.fillStyle = opt.outline ?? '#ffffff'; ctx.fill(); shadowOff(ctx);
      ctx.font = `${0.6 * s}px "Noto Color Emoji", "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#000';
      ctx.fillText(emoji, 0, 0.04 * s);
    }
  }
  ctx.restore();
}

function starPath(ctx: Ctx, x: number, y: number, R: number, r: number): void {
  ctx.beginPath();
  for (let k = 0; k < 10; k++) {
    const a = -Math.PI / 2 + (k * Math.PI) / 5;
    const rad = k % 2 === 0 ? R : r;
    const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
    if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
}
function sparklePath(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r, y);
  ctx.quadraticCurveTo(x, y, x, y - r);
  ctx.closePath();
}
