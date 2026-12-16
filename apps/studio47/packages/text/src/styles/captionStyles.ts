// Every v1 CaptionStyle from BRIEF §1.9 (ids exactly as listed). Each one is a StyleSpec run by the
// shared engine (render/engine.ts) plus small paint hooks for its signature look.
import type { Caption, SfxCue } from '@s47/core';
import { clamp, Easings, mulberry32 } from '@s47/core';
import { brand } from '@s47/assets';
import { devanagariToRoman } from '../align/romanize.ts';
import { fontString } from '../fonts.ts';
import { drawSpaced, measure } from '../layout.ts';
import { applyTransform, clusters, hasDevanagari, normalizeToken, stripPunct } from '../script.ts';
import { drawSticker } from '../stickers.ts';
import { findSign } from '../signs.ts';
import { pageWords } from '../captionEngine.ts';
import {
  bool, defineStyle, easeOut, inFrame, num, S, springIn, str, paintText,
  type Props, type Scene, type StyleSpec, type StyleColors,
} from '../render/engine.ts';
import {
  burstPath, caret, fillBox, glassCard, halftone, markerSwipe, mixHex, paperStrip, rgba, roundRectPath, scribbleCircle, speechBubble, strikeX,
} from '../render/paint.ts';

const EMOJI_FONT = '"Noto Color Emoji", "Apple Color Emoji", "Segoe UI Emoji", sans-serif';

// ------------------------------------------------------------------ shared helpers
const pageStartCue = (sfxId: string, gain: number) => (page: Caption): SfxCue[] => [{ t: page.startMs / 1000, sfxId, gain }];
const wordCues = (sfxId: string, gain: number) => (page: Caption): SfxCue[] => pageWords(page).map((w) => ({ t: w.t, sfxId, gain }));

/** Pick the "hero" word of a page: first key word, else the longest word. */
function heroWord(sc: Scene, mode: 'key' | 'active' = 'key'): string {
  if (mode === 'active' && sc.active >= 0) return stripPunct(sc.words[sc.active].w);
  const k = sc.keys.findIndex(Boolean);
  if (k >= 0) return stripPunct(sc.words[k].w);
  let best = '';
  for (const w of sc.words) { const b = stripPunct(w.w); if (clusters(b).length > clusters(best).length) best = b; }
  return best;
}

/** Giant display word "behind the head": auto-fit to the safe width, never above the top safe line. */
function giantWord(sc: Scene, word: string, family: string, sizeAt1080: number, yFrac: number, color: string, alpha: number, weight = 400): void {
  if (!word) return;
  const { ctx, s, box } = sc;
  const text = applyTransform(word, 'upper');
  let size = sizeAt1080 * s;
  const spec = { family, weight, size: sizeAt1080 };
  let m = measure(ctx, text, fontString(spec, size));
  const maxW = box.safe.width * 0.96;
  if (m.w > maxW) { size *= maxW / m.w; m = measure(ctx, text, fontString(spec, size)); }
  const cy = Math.max(box.safe.top + m.ascent * 0.9, yFrac * sc.H);
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.font = fontString(spec, size);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = color;
  ctx.fillText(text, box.safe.cx, cy + (m.ascent - m.descent) / 2);
  ctx.restore();
}

/** Lines of a laid-out block in absolute canvas px. */
function lineRects(sc: Scene, padX: number, padY: number) {
  return sc.layout.lines.map((l) => ({ x: sc.ox + l.x - padX, y: sc.oy + l.top - padY, w: l.w + 2 * padX, h: l.bottom - l.top + 2 * padY, line: l }));
}

const NEGATIVES = new Set(['nahi', 'nahin', 'nai', 'no', 'not', 'never', 'mat', 'na', 'galat', 'wrong', 'dont', "don't", 'cant', "can't", 'stop', 'nope',
  'नहीं', 'नही', 'मत', 'ना', 'गलत', 'ग़लत', 'कभी-नहीं'].map(normalizeToken));

// ------------------------------------------------------------------ 1. lyric-devanagari (song reels default)
const normLine = (x: string) => x.replace(/[^\p{L}\p{M}\p{N}]+/gu, '');
const lineCountCache = new WeakMap<readonly Caption[], Map<string, number>>();
/** How often each (normalised) line occurs in a cue list: repeated lines are the chorus. Cached per list. */
function lineCounts(cues: readonly Caption[]): Map<string, number> {
  let m = lineCountCache.get(cues);
  if (!m) {
    m = new Map();
    for (const q of cues) { const k = normLine(q.text); m.set(k, (m.get(k) ?? 0) + 1); }
    lineCountCache.set(cues, m);
  }
  return m;
}

const lyricDevanagari: StyleSpec = {
  id: 'lyric-devanagari', name: 'Lyric Devanagari', tags: ['song', 'lyrics', 'hindi', 'default'],
  fonts: ['Noto Sans Devanagari'],
  font: { family: 'Noto Sans Devanagari', weight: 800, size: 72 },
  lineHeight: 1.22, maxLines: 2, widthFrac: 0.92,
  schema: {
    upcomingOpacity: S.num('Next line opacity', 0.4, 0, 1, 0.05),
    nextLine: S.bool('Show next line', true),
    beatPulse: S.num('Beat pulse on chorus', 1.04, 1, 1.15, 0.01),
    shadow: S.num('Shadow blur', 18, 0, 60, 1),
  },
  paginate: { minWords: 1, maxWords: 4, byLine: true, maxChars: 34, pauseBreak: 0.35 },
  reveal: 'word', wordAnim: 'maskUp', animDur: 0.12, colorActive: false, signsAreKeys: true, stickers: true,
  pageScale(sc) {
    const pulse = num(sc.props, 'beatPulse', 1.04);
    if (pulse <= 1) return 1;
    const cues = Array.isArray(sc.props.cues) ? (sc.props.cues as Caption[]) : [];
    const chorus = sc.props.chorus === true || (lineCounts(cues).get(normLine(sc.page.text)) ?? 0) >= 2;
    if (!chorus) return 1;
    const beats = Array.isArray(sc.props.beats) ? (sc.props.beats as number[]) : [];
    let last = -Infinity;
    for (const b of beats) if (b <= sc.t) last = b; else break;
    const dt = sc.t - last;
    return dt >= 0 && dt < 0.5 ? 1 + (pulse - 1) * Math.exp(-dt * 9) : 1;
  },
  foreground(sc) {
    if (!bool(sc.props, 'nextLine', true)) return;
    const cues = Array.isArray(sc.props.cues) ? (sc.props.cues as Caption[]) : [];
    const next = cues[sc.pageIndex + 1];
    if (!next || next.startMs - sc.page.endMs > 1500) return;
    const { ctx, s } = sc;
    const f = { ...sc.font, weight: 600, size: sc.font.size * 0.62 };
    const font = fontString(f, sc.size * 0.62);
    const m = measure(ctx, next.text, font);
    const y = sc.box.y + sc.box.h + m.ascent + 14 * s;
    if (y + m.descent > sc.box.safe.bottom) return;
    ctx.save();
    ctx.globalAlpha *= num(sc.props, 'upcomingOpacity', 0.4);
    ctx.font = font; ctx.textAlign = 'center'; ctx.fillStyle = sc.color;
    ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 10 * s;
    const maxW = sc.box.safe.width * 0.92;
    ctx.fillText(next.text, sc.box.safe.cx, y, maxW);
    ctx.restore();
  },
};

// ------------------------------------------------------------------ 2. halo-cut (talking-head default)
const haloCut: StyleSpec = {
  id: 'halo-cut', name: 'Halo Cut', tags: ['talking-head', 'default', 'bold'],
  fonts: ['Montserrat', 'Noto Sans Devanagari'],
  font: { family: 'Montserrat', weight: 900, size: 84 },
  transform: 'upper', letterSpacing: -0.01, lineHeight: 1.08, maxLines: 2, pad: [36, 22],
  schema: { halo: S.num('Halo strength', 0.55, 0, 1, 0.05), shadow: S.num('Shadow blur', 16, 0, 60, 1) },
  paginate: { minWords: 2, maxWords: 3, maxChars: 22, pauseBreak: 0.35 },
  reveal: 'page', wordAnim: 'pop', animDur: 0.16, stagger: 0.04, activeScale: 1.08,
  background(sc) {
    const a = num(sc.props, 'halo', 0.55);
    if (a <= 0) return;
    const { ctx, box } = sc;
    const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
    const r = Math.max(box.w, box.h) * 0.62;
    ctx.save();
    ctx.translate(cx, cy); ctx.scale(1, box.h / box.w * 1.5);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(0.55, `rgba(0,0,0,${a * 0.55})`); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  },
  cues: pageStartCue('pop', 0.35),
};

// ------------------------------------------------------------------ 3. bold-bounce
const boldBounce: StyleSpec = {
  id: 'bold-bounce', name: 'Bold Bounce', tags: ['talking-head', 'energetic', 'emoji'],
  fonts: ['Montserrat', 'Noto Sans Devanagari'],
  font: { family: 'Montserrat', weight: 900, size: 112 },
  transform: 'upper', lineHeight: 1.02, maxLines: 2,
  schema: {
    bandTop: S.num('Band top (%)', 18, 10, 85, 1), bandBottom: S.num('Band bottom (%)', 74, 10, 85, 1),
    moveInBand: S.bool('Move through the band', true), snapZoom: S.num('Snap zoom', 1.12, 1, 1.3, 0.01),
  },
  paginate: { minWords: 1, maxWords: 2, maxChars: 16, pauseBreak: 0.35 },
  reveal: 'word', wordAnim: 'overshoot', animDur: 0.18, activeScale: 1.06, stickers: true,
  pageY(page, props, seed) {
    if (!bool(props, 'moveInBand', true)) return num(props, 'y', 62) / 100;
    const a = num(props, 'bandTop', 18) / 100, b = num(props, 'bandBottom', 74) / 100;
    const r = mulberry32(seed)();
    return a + (b - a) * r;
  },
  pageScale(sc) { const z = num(sc.props, 'snapZoom', 1.12); return Math.floor(sc.t / 2) % 2 === 1 ? z : 1; },
};

// ------------------------------------------------------------------ 4. chaos-stack
const CHAOS_COLORS = ['#B6FF00', '#FF3DCB', '#FFFFFF'];
const chaosStack: StyleSpec = {
  id: 'chaos-stack', name: 'Chaos Stack', tags: ['energetic', 'meme', 'stacked'],
  fonts: ['Lilita One', 'Baloo 2'],
  font: { family: 'Lilita One', weight: 400, size: 130, deva: 'Baloo 2' },
  transform: 'upper', lineHeight: 0.98, stack: true, widthFrac: 0.92,
  schema: {
    flash: S.bool('White flash on page', true), burst: S.bool('Emoji burst', true), snapZoom: S.num('Snap zoom', 1.25, 1, 1.4, 0.01),
    accent2: S.color('Second colour', '#FF3DCB'),
  },
  paginate: { minWords: 1, maxWords: 3, maxChars: 24, pauseBreak: 0.3 },
  reveal: 'word', wordAnim: 'bounce', animDur: 0.25,
  wordRot(sc, i) { return ((i % 2 ? 1 : -1) * (2 + (sc.seed >> (i + 2) & 3))) * (Math.PI / 180); },
  paintWord(sc, wp, draw) {
    const { ctx, s } = sc;
    const palette = [sc.color, str(sc.props, 'accent2', '#FF3DCB'), '#FFFFFF'];
    const fill = wp.key ? str(sc.props, 'accent2', '#FF3DCB') : palette[wp.pw.i % 3];
    ctx.lineJoin = 'round';
    ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 0; ctx.shadowOffsetX = 7 * s; ctx.shadowOffsetY = 9 * s;
    ctx.lineWidth = num(sc.props, 'strokeWidth', 7) * 2 * s; ctx.strokeStyle = str(sc.props, 'strokeColor', '#000000');
    draw('stroke');
    ctx.shadowColor = 'transparent'; ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0;
    ctx.fillStyle = fill; draw('fill');
  },
  pageScale(sc) {
    const z = num(sc.props, 'snapZoom', 1.25);
    const ph = sc.t % 1.2;
    return ph < 0.7 ? 1 + (z - 1) * 0.35 : 1; // text follows the footage snap zoom at a third of its strength
  },
  foreground(sc) {
    const { ctx, s, pt } = sc;
    if (bool(sc.props, 'flash', true) && pt < 0.22) {
      // white flash burst centred on the words, kept inside the caption-safe area
      inFrame(sc, () => {
        const cx = sc.box.x + sc.box.w / 2, cy = sc.box.y + sc.box.h / 2;
        const r = Math.max(sc.box.w, sc.box.h) * (0.9 + pt * 2);
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
        const a = 0.7 * (1 - pt / 0.22);
        g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(0.5, `rgba(255,255,255,${a * 0.45})`); g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g; ctx.fillRect(cx - r, cy - r, 2 * r, 2 * r);
      });
    }
    if (!bool(sc.props, 'burst', true) || pt > 0.9) return;
    const em = ['🔥', '💀', '😂'];
    const rnd = mulberry32(sc.seed);
    const cx = sc.box.x + sc.box.w / 2, cy = sc.box.y + sc.box.h / 2;
    const p = Easings.easeOut(clamp(pt / 0.6, 0, 1));
    inFrame(sc, () => {
    ctx.globalAlpha *= clamp((0.9 - pt) / 0.3, 0, 1);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    // Emojis fly out of the block centre onto an ellipse just OUTSIDE the stacked words (left, top
    // corner, right), so they frame the text instead of covering it.
    const rx = sc.box.w / 2 + 70 * s, ry = sc.box.h / 2 + 40 * s;
    for (let k = 0; k < 3; k++) {
      const ang = [Math.PI + 0.3, Math.PI * 1.5, Math.PI * 2 - 0.3][k] + (rnd() - 0.5) * 0.3;
      const x = clamp(cx + Math.cos(ang) * rx * p, sc.box.safe.left + 50 * s, sc.box.safe.right - 50 * s);
      const y = clamp(cy + Math.sin(ang) * ry * p, sc.box.safe.top + 50 * s, sc.box.safe.bottom - 50 * s);
      ctx.font = `${Math.round(90 * s * (0.6 + 0.4 * p))}px ${EMOJI_FONT}`;
      ctx.fillText(em[k], x, y);
    }
    });
  },
  cues: pageStartCue('boom', 0.35),
};

// ------------------------------------------------------------------ 5. minimal-mono
const minimalMono: StyleSpec = {
  id: 'minimal-mono', name: 'Minimal Mono', tags: ['calm', 'minimal', 'aesthetic'],
  fonts: ['Inter', 'Noto Sans Devanagari'],
  font: { family: 'Inter', weight: 500, size: 50 },
  transform: 'lower', letterSpacing: -0.005, lineHeight: 1.25, maxLines: 2,
  schema: { upcomingOpacity: S.num('Upcoming words opacity', 0.35, 0, 1, 0.05), shadow: S.num('Shadow blur', 14, 0, 60, 1) },
  paginate: { minWords: 4, maxWords: 6, maxChars: 40, pauseBreak: 0.45 },
  reveal: 'upcoming', wordAnim: 'fade', animDur: 0.18, colorActive: false, pageAnim: 'fade', pageAnimDur: 0.25, exitFade: 0.15,
};

// ------------------------------------------------------------------ 6. stacked-lowercase (reel-editor)
const stackedLowercase: StyleSpec = {
  id: 'stacked-lowercase', name: 'Stacked Lowercase', tags: ['talking-head', 'reel-editor', 'stacked'],
  fonts: ['Inter Tight', 'Instrument Serif', 'Noto Sans Devanagari', 'Noto Serif Devanagari'],
  font: { family: 'Inter Tight', weight: 700, size: 66 },
  keyFont: (p) => ({ family: 'Instrument Serif', weight: 400, size: num(p, 'size', 66) * 1.3, italic: true, deva: 'Noto Serif Devanagari' }),
  transform: 'lower', letterSpacing: -0.02, lineHeight: 1.04, maxLines: 3, widthFrac: 0.62,
  schema: { strikeNegatives: S.bool('Red X on negatives', true), shadow: S.num('Shadow blur', 16, 0, 60, 1), strikeColor: S.color('Strike colour', '#FF2D2D') },
  paginate: { minWords: 2, maxWords: 5, maxChars: 30, pauseBreak: 0.35 },
  reveal: 'word', wordAnim: 'fadeRise', animDur: 0.2,
  wordFront(sc, wp) {
    if (!bool(sc.props, 'strikeNegatives', true)) return;
    if (!NEGATIVES.has(normalizeToken(sc.words[wp.pw.i].w))) return;
    const p = clamp((wp.st.since - 0.12) / 0.25, 0, 1);
    const { pw } = wp;
    strikeX(sc.ctx, wp.x - 6 * sc.s, wp.y - pw.ascent * 0.8, pw.w + 12 * sc.s, pw.ascent * 0.95, p, str(sc.props, 'strikeColor', '#FF2D2D'), 9 * sc.s);
  },
};

// ------------------------------------------------------------------ 7. dual-subs
const dualSubs: StyleSpec = {
  id: 'dual-subs', name: 'Dual Subs', tags: ['subtitles', 'translation', 'hinglish'],
  fonts: ['Noto Sans Devanagari', 'Inter'],
  font: { family: 'Noto Sans Devanagari', weight: 700, size: 66 },
  lineHeight: 1.18, maxLines: 2,
  schema: {
    y2: S.num('Second line Y (%)', 74, 5, 95, 0.5), size2: S.num('Second line size', 44, 16, 120, 1),
    color2: S.color('Second line colour', '#E9E9EF'),
    translation: S.text('Second line (all pages)', ''),
    autoRoman: S.bool('Auto Hinglish line when empty', true),
    shadow: S.num('Shadow blur', 14, 0, 60, 1), strokeWidth: S.num('Outline (px)', 3, 0, 24, 0.5),
  },
  paginate: { minWords: 2, maxWords: 4, maxChars: 30, pauseBreak: 0.35 },
  reveal: 'page', wordAnim: 'fade', animDur: 0.12, karaoke: true, colorActive: false, pageAnim: 'fade', pageAnimDur: 0.12,
  foreground(sc) {
    const p = sc.props;
    const per = Array.isArray(p.translations) ? (p.translations as unknown[])[sc.pageIndex] : undefined;
    let second = typeof per === 'string' && per ? per : str(p, 'translation', '');
    if (!second && bool(p, 'autoRoman', true) && hasDevanagari(sc.page.text)) second = devanagariToRoman(sc.page.text);
    if (!second) return;
    const { ctx, s } = sc;
    const size = num(p, 'size2', 44) * s;
    const font = fontString({ family: 'Inter', weight: 500, size: num(p, 'size2', 44), deva: 'Noto Sans Devanagari' }, size);
    const m = measure(ctx, second, font);
    const maxW = sc.box.safe.width * 0.9;
    const w = Math.min(maxW, m.w);
    let y = (num(p, 'y2', 74) / 100) * sc.H;
    y = Math.max(y, sc.box.y + sc.box.h + size * 0.9);
    y = Math.min(y, sc.box.safe.bottom - m.descent - 14 * s);
    const cx = sc.box.x + sc.box.w / 2;
    fillBox(ctx, cx - w / 2 - 22 * s, y - m.ascent - 10 * s, w + 44 * s, m.ascent + m.descent + 20 * s, 14 * s, 'rgba(0,0,0,0.45)');
    ctx.save();
    ctx.font = font; ctx.textAlign = 'center'; ctx.fillStyle = str(p, 'color2', '#E9E9EF');
    ctx.fillText(second, cx, y, maxW);
    ctx.restore();
  },
};

// ------------------------------------------------------------------ 8. highlighter
const highlighter: StyleSpec = {
  id: 'highlighter', name: 'Highlighter Study', tags: ['study', 'explainer', 'notes'],
  fonts: ['Lexend', 'Noto Sans Devanagari'],
  font: { family: 'Lexend', weight: 700, size: 54 },
  lineHeight: 1.3, maxLines: 2, pad: [40, 30], widthFrac: 0.88, bleed: 48,
  schema: {
    marker: S.color('Marker', '#F5E663'), card: S.color('Note card', '#FFFDF4'),
    cardTilt: S.num('Card tilt (deg)', -1.2, -6, 6, 0.1),
  },
  paginate: { minWords: 2, maxWords: 4, maxChars: 30, pauseBreak: 0.35 },
  reveal: 'page', wordAnim: 'fade', karaoke: true, keepSpoken: true, colorActive: false, pageAnim: 'rise',
  pageRot(sc) { return (num(sc.props, 'cardTilt', -1.2) * Math.PI) / 180; },
  background(sc) {
    const { ctx, box, s } = sc;
    fillBox(ctx, box.x, box.y, box.w, box.h, 18 * s, str(sc.props, 'card', '#FFFDF4'), { blur: 28 * s, color: 'rgba(0,0,0,0.35)', dy: 10 * s });
    // ruled lines + margin like a notebook card
    ctx.save();
    ctx.strokeStyle = 'rgba(80,120,200,0.16)'; ctx.lineWidth = Math.max(1, 2 * s);
    for (const l of sc.layout.lines) { const y = sc.oy + l.y + l.words[0].descent * 0.6; ctx.beginPath(); ctx.moveTo(box.x + 16 * s, y); ctx.lineTo(box.x + box.w - 16 * s, y); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(220,60,60,0.25)';
    ctx.beginPath(); ctx.moveTo(box.x + 22 * s, box.y + 8 * s); ctx.lineTo(box.x + 22 * s, box.y + box.h - 8 * s); ctx.stroke();
    ctx.restore();
  },
  wordBehind(sc, wp) {
    const active = wp.st.active && !wp.st.done;
    if (!wp.key && !active) return;
    if (!wp.st.started) return;
    const p = clamp(wp.st.since / 0.25, 0, 1);
    const { pw } = wp;
    markerSwipe(sc.ctx, wp.x - 6 * sc.s, wp.y - pw.ascent * 0.72, pw.w + 12 * sc.s, pw.ascent * 0.95, p, rgba(str(sc.props, 'marker', '#F5E663'), wp.key ? 0.95 : 0.7), sc.seed + pw.i);
  },
};

// ------------------------------------------------------------------ 9. terminal
const terminal: StyleSpec = {
  id: 'terminal', name: 'Terminal Tech', tags: ['tech', 'ai', 'typewriter'],
  fonts: ['JetBrains Mono', 'Noto Sans Devanagari'],
  font: { family: 'JetBrains Mono', weight: 700, size: 52 },
  lineHeight: 1.3, maxLines: 3, pad: [44, 40], align: 'left', widthFrac: 0.92, bleed: 48,
  schema: {
    chip: S.color('Key chip', '#00E1FF'), window: S.color('Window', '#0B0F0C'), title: S.text('Window title', '~/reel — zsh'),
    prompt: S.text('Prompt', '$'),
  },
  paginate: { minWords: 2, maxWords: 5, maxChars: 34, pauseBreak: 0.4 },
  reveal: 'type', wordAnim: 'none', colorActive: false, exitFade: 0.06, pageAnim: 'fade', pageAnimDur: 0.1,
  background(sc) {
    const { ctx, box, s } = sc;
    const bar = 46 * s;
    const x = box.x - 8 * s, y = box.y - bar, w = box.w + 16 * s, h = box.h + bar;
    fillBox(ctx, x, y, w, h, 18 * s, rgba(str(sc.props, 'window', '#0B0F0C'), 0.9), { blur: 34 * s, color: 'rgba(0,0,0,0.5)', dy: 12 * s });
    ctx.save();
    roundRectPath(ctx, x, y, w, h, 18 * s); ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fillRect(x, y, w, bar);
    ['#FF5F57', '#FEBC2E', '#28C840'].forEach((c, k) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x + (26 + k * 30) * s, y + bar / 2, 9 * s, 0, Math.PI * 2); ctx.fill(); });
    ctx.font = fontString({ family: 'JetBrains Mono', weight: 500, size: 24 }, 24 * s);
    ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.textAlign = 'center';
    ctx.fillText(str(sc.props, 'title', '~/reel — zsh'), x + w / 2, y + bar / 2 + 8 * s);
    // scanlines
    ctx.fillStyle = 'rgba(57,255,20,0.035)';
    for (let yy = y + bar; yy < y + h; yy += 6 * s) ctx.fillRect(x, yy, w, 2 * s);
    ctx.restore();
    // prompt
    const pr = str(sc.props, 'prompt', '$');
    if (pr) {
      ctx.save();
      ctx.font = fontString(sc.font, sc.size * 0.8);
      ctx.fillStyle = 'rgba(57,255,20,0.55)'; ctx.textAlign = 'right';
      ctx.fillText(pr, sc.ox - 10 * s, sc.oy + sc.layout.lines[0].y);
      ctx.restore();
    }
  },
  paintWord(sc, wp, draw) {
    const { ctx, s } = sc;
    if (wp.key) {
      const { pw } = wp;
      fillBox(ctx, wp.x - 8 * s, wp.y - pw.ascent * 0.85, pw.w + 16 * s, pw.ascent * 1.1, 8 * s, str(sc.props, 'chip', '#00E1FF'));
      ctx.fillStyle = '#04141a'; draw('fill');
      return;
    }
    ctx.shadowColor = rgba(sc.color, 0.6); ctx.shadowBlur = 12 * s;
    ctx.fillStyle = sc.color; draw('fill');
    ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0;
  },
  foreground(sc) {
    // caret after the last typed cluster
    const k = sc.active;
    let x = sc.ox, y = sc.oy + sc.layout.lines[0].y;
    if (k >= 0) {
      const pw = sc.layout.words.filter((p) => p.i === k).pop();
      if (pw) {
        const w = sc.words[k];
        const cl = clusters(pw.text);
        const n = Math.min(cl.length, Math.max(1, Math.ceil(cl.length * clamp((sc.t - w.t) / Math.max(0.05, Math.min(0.45, w.e - w.t)), 0, 1))));
        sc.ctx.font = pw.font;
        x = sc.ox + pw.x + sc.ctx.measureText(cl.slice(0, n).join('')).width;
        y = sc.oy + pw.y;
      }
    }
    caret(sc.ctx, x, y, sc.size, sc.color, sc.t, true);
  },
  cues: wordCues('key-click', 0.25),
};

// ------------------------------------------------------------------ 10. comic-panel
const comicPanel: StyleSpec = {
  id: 'comic-panel', name: 'Comic Panel', tags: ['fun', 'comic', 'kids'],
  fonts: ['Bangers', 'Baloo 2'],
  font: { family: 'Bangers', weight: 400, size: 76, deva: 'Baloo 2' },
  transform: 'upper', letterSpacing: 0.03, lineHeight: 1.1, maxLines: 2, pad: [46, 30], widthFrac: 0.82, bleed: 70,
  schema: {
    bubble: S.color('Bubble', '#FFFFFF'), outline: S.num('Bubble outline (px)', 6, 0, 16, 0.5),
    pow: S.color('POW burst', '#FFE400'), powText: S.text('Burst word', 'POW!'), halftone: S.bool('Halftone shadow', true),
  },
  paginate: { minWords: 1, maxWords: 3, maxChars: 22, pauseBreak: 0.35 },
  reveal: 'page', wordAnim: 'spring', animDur: 0.2, stagger: 0.05, pageAnim: 'pop', activeScale: 1.06,
  background(sc) {
    const { ctx, box, s } = sc;
    const ow = num(sc.props, 'outline', 6) * s;
    const hasKey = sc.keys.some(Boolean) || sc.pageIndex === 0;
    if (hasKey) {
      const bx = box.x + box.w - 30 * s, by = box.y - 6 * s;
      const r = Math.min(150 * s, box.h * 1.05);
      ctx.save();
      ctx.translate(bx, by); ctx.rotate(0.18);
      burstPath(ctx, 0, 0, r, r * 0.62, 12, sc.seed);
      ctx.lineWidth = ow * 1.6; ctx.strokeStyle = '#111'; ctx.lineJoin = 'miter'; ctx.stroke();
      ctx.fillStyle = str(sc.props, 'pow', '#FFE400'); ctx.fill();
      ctx.font = fontString({ family: 'Bangers', weight: 400, size: 40, deva: 'Baloo 2' }, r * 0.42);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 5 * s; ctx.strokeStyle = '#111'; ctx.strokeText(str(sc.props, 'powText', 'POW!'), 0, r * 0.04);
      ctx.fillStyle = sc.keyColor; ctx.fillText(str(sc.props, 'powText', 'POW!'), 0, r * 0.04);
      ctx.restore();
    }
    if (bool(sc.props, 'halftone', true)) {
      ctx.save();
      roundRectPath(ctx, box.x + 14 * s, box.y + 16 * s, box.w, box.h, Math.min(box.h * 0.45, box.w * 0.2));
      ctx.clip();
      halftone(ctx, box.x, box.y, box.w + 30 * s, box.h + 30 * s, 12 * s, 'rgba(20,20,20,0.55)', 'none');
      ctx.restore();
    }
    speechBubble(ctx, box.x, box.y, box.w, box.h, ow, str(sc.props, 'bubble', '#FFFFFF'), '#111111', (sc.seed & 1) ? 1 : -1);
  },
  cues(page) {
    const key = pageWords(page).some((w) => w.key || findSign(w.w));
    return [{ t: page.startMs / 1000, sfxId: key ? 'boom' : 'pop', gain: key ? 0.4 : 0.3 }];
  },
};

// ------------------------------------------------------------------ 11. paper-cut
const STICKER_CYCLE = ['star', 'heart', 'sparkle', 'sun', 'music', 'fire', 'moon'];
function cycledSticker(sc: Scene, period: number, hold: number, size: number): void {
  const idx = Math.floor(sc.t / period);
  const local = sc.t - idx * period;
  if (local > hold) return;
  const { ctx, box } = sc;
  const fromPage = sc.signs.find(Boolean);
  const id = fromPage ?? STICKER_CYCLE[(idx + (sc.seed & 7)) % STICKER_CYCLE.length];
  const k = springIn(local, 300, 11) * clamp((hold - local) / 0.15, 0, 1);
  if (k <= 0) return;
  const side = idx % 2 ? 1 : -1;
  const px = side > 0 ? Math.min(box.x + box.w + size * 0.1, box.safe.right - size * 0.55) : Math.max(box.x - size * 0.1, box.safe.left + size * 0.55);
  const py = Math.max(box.safe.top + size * 0.55, box.y - size * 0.35);
  ctx.save();
  ctx.translate(px, py); ctx.rotate(side * 0.2 + Math.sin(local * 4) * 0.05); ctx.scale(k, k);
  drawSticker(ctx, id, 0, 0, size, { t: local });
  ctx.restore();
}

const paperCut: StyleSpec = {
  id: 'paper-cut', name: 'Paper Cut', tags: ['craft', 'handmade', 'fun'],
  fonts: ['Gochi Hand', 'Kalam'],
  font: { family: 'Gochi Hand', weight: 400, size: 76, deva: 'Kalam' },
  lineHeight: 1.25, maxLines: 2, pad: [0, 0], widthFrac: 0.84, bleed: 40,
  schema: { paper: S.color('Paper', '#FFF8EA'), stickerEvery: S.num('Sticker every (s)', 2.8, 0, 10, 0.1) },
  paginate: { minWords: 2, maxWords: 4, maxChars: 28, pauseBreak: 0.35 },
  reveal: 'page', wordAnim: 'fade', karaoke: true, colorActive: false, pageAnim: 'pop',
  pageRot(sc) { return ((((sc.seed >>> 4) % 7) - 3) * Math.PI) / 180; },
  background(sc) {
    const { s } = sc;
    lineRects(sc, 26 * s, 10 * s).forEach((r, k) => paperStrip(sc.ctx, r.x, r.y, r.w, r.h, sc.seed + k * 31, str(sc.props, 'paper', '#FFF8EA')));
  },
  foreground(sc) { const every = num(sc.props, 'stickerEvery', 2.8); if (every > 0) cycledSticker(sc, every, Math.min(every * 0.7, 1.9), 120 * sc.s); },
};

// ------------------------------------------------------------------ 12. sticker-pop
const stickerPop: StyleSpec = {
  id: 'sticker-pop', name: 'Sticker Pop', tags: ['fun', 'stickers', 'colourful'],
  fonts: ['Fredoka', 'Baloo 2'],
  font: { family: 'Fredoka', weight: 700, size: 72, deva: 'Baloo 2' },
  lineHeight: 1.12, maxLines: 2,
  schema: { stickerEvery: S.num('Sticker every (s)', 2.4, 0, 10, 0.1), stickerHold: S.num('Sticker hold (s)', 1.6, 0.2, 5, 0.1), shadow: S.num('Shadow blur', 14, 0, 60, 1) },
  paginate: { minWords: 1, maxWords: 3, maxChars: 22, pauseBreak: 0.35 },
  reveal: 'word', wordAnim: 'spring', animDur: 0.2, activeScale: 1.07,
  foreground(sc) {
    const every = num(sc.props, 'stickerEvery', 2.4);
    if (every > 0) cycledSticker(sc, every, num(sc.props, 'stickerHold', 1.6), 130 * sc.s);
  },
  cues: wordCues('pop', 0.22),
};

// ------------------------------------------------------------------ 13. news-desk
const TICKER_H = 66;
const newsDesk: StyleSpec = {
  id: 'news-desk', name: 'News Desk', tags: ['news', 'media-times', 'boxed'],
  fonts: ['Roboto Condensed', 'Noto Sans Devanagari'],
  font: { family: 'Roboto Condensed', weight: 800, size: 50 },
  lineHeight: 1.22, maxLines: 2, pad: [34, 18], anchor: 'left', align: 'left', widthFrac: 0.94, reserveBottom: TICKER_H + 18, bleed: 26,
  schema: {
    box: S.color('Box', '#0E1B2E'), ticker: S.text('Ticker text', 'Breaking updates every hour • Follow for more'),
    tickerSpeed: S.num('Ticker speed (px/s)', 120, 20, 400, 5), live: S.bool('LIVE chip', true),
    channel: S.text('Channel', brand.news.name),
  },
  paginate: { minWords: 2, maxWords: 8, maxChars: 48, pauseBreak: 0.5 },
  reveal: 'page', wordAnim: 'none', colorActive: false, pageAnim: 'slideLeft', pageAnimDur: 0.25, exitFade: 0.1,
  background(sc) {
    const { ctx, box, s } = sc;
    fillBox(ctx, box.x, box.y, box.w, box.h, 4 * s, rgba(str(sc.props, 'box', '#0E1B2E'), 0.94), { blur: 20 * s, color: 'rgba(0,0,0,0.4)', dy: 6 * s });
    ctx.fillStyle = sc.keyColor; ctx.fillRect(box.x, box.y, 10 * s, box.h);
    if (bool(sc.props, 'live', true)) {
      const chH = 40 * s, y = box.y - chH - 8 * s;
      ctx.save();
      ctx.font = fontString({ family: 'Roboto Condensed', weight: 800, size: 26 }, 26 * s);
      const lw = measure(ctx, 'LIVE', ctx.font).w + 52 * s;
      fillBox(ctx, box.x, y, lw, chH, 6 * s, sc.keyColor);
      ctx.fillStyle = '#fff';
      if (Math.floor(sc.t * 1.6) % 2 === 0) { ctx.beginPath(); ctx.arc(box.x + 18 * s, y + chH / 2, 7 * s, 0, Math.PI * 2); ctx.fill(); }
      ctx.textBaseline = 'middle'; ctx.fillText('LIVE', box.x + 32 * s, y + chH / 2 + 1 * s);
      const ch = str(sc.props, 'channel', brand.news.name);
      ctx.font = fontString({ family: 'Roboto Condensed', weight: 700, size: 24 }, 24 * s);
      const cw = measure(ctx, ch, ctx.font).w + 28 * s;
      fillBox(ctx, box.x + lw + 6 * s, y, cw, chH, 6 * s, 'rgba(255,255,255,0.92)');
      ctx.fillStyle = '#0E1B2E'; ctx.fillText(ch, box.x + lw + 20 * s, y + chH / 2 + 1 * s);
      ctx.restore();
    }
  },
  foreground(sc) {
    // ticker strip sits right above Instagram's caption area
    const { ctx, s } = sc;
    const h = (TICKER_H * sc.H) / 1920;
    const y = sc.box.safe.bottom + (18 * sc.H) / 1920;
    ctx.save();
    // The ticker is a fixed strip: undo the page's slide-in and keep it opaque during page fades.
    if (sc.base) ctx.setTransform(sc.base);
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#160A0C'; ctx.fillRect(0, y, sc.W, h);
    const label = brand.news.ticker;
    ctx.font = fontString({ family: 'Roboto Condensed', weight: 800, size: 30, deva: 'Noto Sans Devanagari' }, 30 * s);
    const lw = measure(ctx, label, ctx.font).w + 36 * s;
    const text = str(sc.props, 'ticker', '');
    ctx.font = fontString({ family: 'Roboto Condensed', weight: 600, size: 30, deva: 'Noto Sans Devanagari' }, 30 * s);
    const tw = measure(ctx, text + '   •   ', ctx.font).w;
    if (text && tw > 0) {
      ctx.save();
      ctx.beginPath(); ctx.rect(lw, y, sc.box.safe.right - lw, h); ctx.clip();
      const off = (sc.t * num(sc.props, 'tickerSpeed', 120) * (sc.W / 1080)) % tw;
      ctx.fillStyle = '#ffffff'; ctx.textBaseline = 'middle';
      for (let x = lw + 16 * s - off; x < sc.W; x += tw) ctx.fillText(text + '   •   ', x, y + h / 2 + 1 * s);
      ctx.restore();
    }
    ctx.fillStyle = sc.keyColor; ctx.fillRect(0, y, lw, h);
    ctx.font = fontString({ family: 'Roboto Condensed', weight: 800, size: 30, deva: 'Noto Sans Devanagari' }, 30 * s);
    ctx.fillStyle = '#ffffff'; ctx.textBaseline = 'middle'; ctx.fillText(label, 18 * s, y + h / 2 + 1 * s);
    ctx.restore();
  },
};

// ------------------------------------------------------------------ 14. editorial-cards
const editorialCards: StyleSpec = {
  id: 'editorial-cards', name: 'Editorial Cards', tags: ['editorial', 'magazine', 'clean'],
  fonts: ['Inter Tight', 'Noto Sans Devanagari'],
  font: { family: 'Inter Tight', weight: 800, size: 74 },
  letterSpacing: -0.025, lineHeight: 1.08, maxLines: 3, pad: [48, 36], widthFrac: 0.86, bleed: 80,
  schema: { card: S.color('Card', '#F4EFE6'), circle: S.color('Key circle', '#E4572E') },
  paginate: { minWords: 2, maxWords: 4, maxChars: 26, pauseBreak: 0.35 },
  reveal: 'word', wordAnim: 'land', animDur: 0.3, colorActive: false, pageAnim: 'pop',
  pageRot(sc) { return ((((sc.seed >>> 3) % 7) - 3) * Math.PI) / 180; },
  background(sc) {
    const { ctx, box, s } = sc;
    fillBox(ctx, box.x, box.y, box.w, box.h, 6 * s, str(sc.props, 'card', '#F4EFE6'), { blur: 40 * s, color: 'rgba(0,0,0,0.4)', dy: 16 * s });
    ctx.save();
    ctx.globalAlpha *= 0.06; ctx.fillStyle = '#5a4a2a';
    const rnd = mulberry32(sc.seed);
    for (let k = 0; k < 90; k++) ctx.fillRect(box.x + rnd() * box.w, box.y + rnd() * box.h, 2 * s, 2 * s);
    ctx.restore();
  },
  wordFront(sc, wp) {
    if (!wp.key) return;
    const p = clamp((wp.st.since - 0.15) / 0.4, 0, 1);
    const { pw } = wp;
    scribbleCircle(sc.ctx, wp.x, wp.y - pw.ascent * 0.8, pw.w, pw.ascent * 1.05, Easings.easeInOut(p), str(sc.props, 'circle', '#E4572E'), 6 * sc.s, sc.seed + pw.i);
  },
};

// ------------------------------------------------------------------ 15. neon-marquee
const neonMarquee: StyleSpec = {
  id: 'neon-marquee', name: 'Neon Marquee', tags: ['neon', 'chip', 'night'],
  fonts: ['Inter', 'Instrument Serif', 'Baloo 2'],
  font: { family: 'Inter', weight: 800, size: 54, deva: 'Baloo 2' },
  keyFont: (p) => ({ family: 'Instrument Serif', weight: 400, size: num(p, 'size', 54) * 1.22, italic: true, deva: 'Baloo 2' }),
  letterSpacing: -0.01, lineHeight: 1.15, maxLines: 2, pad: [44, 24], bleed: 50,
  schema: { chip: S.color('Marquee chip', '#3D6BFF'), bar: S.color('Bar', '#D4FF3A'), bulbs: S.bool('Marquee bulbs', true) },
  paginate: { minWords: 2, maxWords: 3, maxChars: 24, pauseBreak: 0.35 },
  reveal: 'word', wordAnim: 'blurIn', animDur: 0.22, colorActive: false,
  background(sc) {
    const { ctx, box, s } = sc;
    const chip = str(sc.props, 'chip', '#3D6BFF');
    const r = box.h / 2;
    ctx.save();
    ctx.shadowColor = rgba(chip, 0.85); ctx.shadowBlur = 40 * s;
    roundRectPath(ctx, box.x, box.y, box.w, box.h, r);
    const g = ctx.createLinearGradient(box.x, box.y, box.x, box.y + box.h);
    g.addColorStop(0, mixHex(chip, '#ffffff', 0.18)); g.addColorStop(1, mixHex(chip, '#000000', 0.18));
    ctx.fillStyle = g; ctx.fill();
    ctx.restore();
    if (bool(sc.props, 'bulbs', true)) {
      // bulbs chase around the pill outline
      const per = 2 * (box.w - 2 * r) + 2 * Math.PI * r;
      const n = Math.max(12, Math.floor(per / (26 * s)));
      ctx.save();
      for (let k = 0; k < n; k++) {
        let d = (k / n) * per;
        let x: number, y: number;
        const top = box.w - 2 * r;
        if (d < top) { x = box.x + r + d; y = box.y + 7 * s; }
        else if ((d -= top) < Math.PI * r) { const a = -Math.PI / 2 + d / r; x = box.x + box.w - r + Math.cos(a) * (r - 7 * s); y = box.y + r + Math.sin(a) * (r - 7 * s); }
        else if ((d -= Math.PI * r) < top) { x = box.x + box.w - r - d; y = box.y + box.h - 7 * s; }
        else { d -= top; const a = Math.PI / 2 + d / r; x = box.x + r + Math.cos(a) * (r - 7 * s); y = box.y + r + Math.sin(a) * (r - 7 * s); }
        const on = (k + Math.floor(sc.t * 8)) % 3 === 0;
        ctx.fillStyle = on ? 'rgba(255,255,240,0.95)' : 'rgba(255,255,255,0.25)';
        ctx.beginPath(); ctx.arc(x, y, (on ? 3.6 : 2.6) * s, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
    // progress bar under the chip
    const p = clamp(sc.pt / Math.max(0.1, (sc.page.endMs - sc.page.startMs) / 1000), 0, 1);
    fillBox(ctx, box.x + r * 0.6, box.y + box.h + 14 * s, (box.w - r * 1.2) * p, 10 * s, 5 * s, str(sc.props, 'bar', '#D4FF3A'));
  },
  paintWord(sc, wp, draw) {
    const { ctx, s } = sc;
    if (wp.key) { ctx.shadowColor = rgba(str(sc.props, 'bar', '#D4FF3A'), 0.9); ctx.shadowBlur = 18 * s; ctx.fillStyle = str(sc.props, 'bar', '#D4FF3A'); }
    else { ctx.shadowColor = 'rgba(255,255,255,0.6)'; ctx.shadowBlur = 10 * s; ctx.fillStyle = sc.color; }
    draw('fill');
    ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0;
  },
};

// ------------------------------------------------------------------ 16. glass-ribbon
const glassRibbon: StyleSpec = {
  id: 'glass-ribbon', name: 'Glass Ribbon', tags: ['glass', 'premium', 'gradient'],
  fonts: ['Inter', 'Instrument Serif', 'Noto Sans Devanagari', 'Noto Serif Devanagari'],
  font: { family: 'Inter', weight: 600, size: 58 },
  keyFont: (p) => ({ family: 'Instrument Serif', weight: 400, size: num(p, 'size', 58) * 1.2, italic: true, deva: 'Noto Serif Devanagari' }),
  letterSpacing: -0.015, lineHeight: 1.18, maxLines: 2, pad: [46, 30], bleed: 50,
  schema: { ribbonFrom: S.color('Ribbon from', '#B78CFF'), ribbonTo: S.color('Ribbon to', '#6B3BFF'), glass: S.num('Glass opacity', 0.16, 0, 0.6, 0.01) },
  paginate: { minWords: 2, maxWords: 3, maxChars: 26, pauseBreak: 0.35 },
  reveal: 'word', wordAnim: 'fadeRise', animDur: 0.24, colorActive: false, pageAnim: 'rise',
  background(sc) {
    const { ctx, box, s } = sc;
    const p = easeOut(sc.pt, 0.35);
    ctx.save();
    const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
    ctx.translate(cx, cy); ctx.rotate(-0.06);
    const rw = (box.w + 120 * s) * p, rh = box.h * 0.62;
    const g = ctx.createLinearGradient(-rw / 2, 0, rw / 2, 0);
    g.addColorStop(0, str(sc.props, 'ribbonFrom', '#B78CFF')); g.addColorStop(1, str(sc.props, 'ribbonTo', '#6B3BFF'));
    ctx.shadowColor = rgba(str(sc.props, 'ribbonTo', '#6B3BFF'), 0.7); ctx.shadowBlur = 40 * s;
    roundRectPath(ctx, -rw / 2, -rh / 2 + box.h * 0.18, rw, rh, rh / 2);
    ctx.fillStyle = g; ctx.fill();
    ctx.restore();
    glassCard(ctx, box.x, box.y, box.w, box.h, 28 * s, '#ffffff', num(sc.props, 'glass', 0.16));
  },
  paintWord(sc, wp, draw) {
    const { ctx, s } = sc;
    ctx.shadowColor = 'rgba(30,0,80,0.45)'; ctx.shadowBlur = 12 * s; ctx.shadowOffsetY = 3 * s;
    ctx.fillStyle = wp.key ? sc.keyColor : sc.color; draw('fill');
    ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  },
};

// ------------------------------------------------------------------ 17. glow-cutout
const glowCutout: StyleSpec = {
  id: 'glow-cutout', name: 'Glow Cutout', tags: ['glow', 'pill', 'cutout'],
  fonts: ['Inter', 'Mukta'],
  font: { family: 'Inter', weight: 700, size: 48, deva: 'Mukta' },
  lineHeight: 1.2, maxLines: 2, pad: [38, 20], bleed: 44,
  schema: { pill: S.color('Pill', '#121216'), glowColor: S.color('Glow', '#F5B942') },
  paginate: { minWords: 2, maxWords: 3, maxChars: 24, pauseBreak: 0.35 },
  reveal: 'page', wordAnim: 'fade', karaoke: true, keepSpoken: false, colorActive: false, pageAnim: 'pop',
  background(sc) {
    const { ctx, box, s } = sc;
    const glow = str(sc.props, 'glowColor', '#F5B942');
    ctx.save();
    ctx.shadowColor = rgba(glow, 0.55); ctx.shadowBlur = 36 * s;
    fillBox(ctx, box.x, box.y, box.w, box.h, box.h / 2, rgba(str(sc.props, 'pill', '#121216'), 0.82));
    ctx.restore();
    ctx.save();
    roundRectPath(ctx, box.x + 1.5 * s, box.y + 1.5 * s, box.w - 3 * s, box.h - 3 * s, box.h / 2);
    ctx.lineWidth = 3 * s; ctx.strokeStyle = rgba(glow, 0.7); ctx.stroke();
    ctx.restore();
  },
};

// ------------------------------------------------------------------ 18. swiss-poster
const swissPoster: StyleSpec = {
  id: 'swiss-poster', name: 'Swiss Poster', tags: ['poster', 'typographic', 'minimal'],
  fonts: ['IBM Plex Mono', 'Archivo', 'Noto Sans Devanagari'],
  font: { family: 'IBM Plex Mono', weight: 400, size: 40 },
  lineHeight: 1.3, maxLines: 3, pad: [28, 10], anchor: 'left', align: 'left', widthFrac: 0.8,
  schema: {
    bar: S.color('Bar', '#E30613'), headline: S.text('Headline (empty = key word)', ''),
    headlineY: S.num('Headline Y (%)', 33, 12, 70, 0.5), headlineSize: S.num('Headline size', 230, 60, 420, 1),
    headlineColor: S.color('Headline colour', '#FFFFFF'),
  },
  paginate: { minWords: 3, maxWords: 4, maxChars: 34, pauseBreak: 0.4 },
  reveal: 'upcoming', wordAnim: 'fade', animDur: 0.2, colorActive: false, pageAnim: 'fade', pageAnimDur: 0.3,
  background(sc) {
    const { ctx, box, s } = sc;
    const head = str(sc.props, 'headline', '') || heroWord(sc);
    ctx.save();
    ctx.globalAlpha *= easeOut(sc.pt, 0.4);
    giantWord(sc, head, 'Archivo', num(sc.props, 'headlineSize', 230), num(sc.props, 'headlineY', 33) / 100, str(sc.props, 'headlineColor', '#FFFFFF'), 0.95, 900);
    ctx.restore();
    ctx.fillStyle = str(sc.props, 'bar', '#E30613');
    ctx.fillRect(Math.max(box.safe.left - 20 * s, (40 * sc.W) / 1080), box.y, 12 * s, box.h);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
  },
  paintWord(sc, wp, draw) {
    const { ctx, s } = sc;
    ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 8 * s;
    ctx.fillStyle = wp.key ? str(sc.props, 'bar', '#E30613') : sc.color; draw('fill');
    ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0;
  },
};

// ------------------------------------------------------------------ 19. grid-stage
const gridStage: StyleSpec = {
  id: 'grid-stage', name: 'Grid Stage', tags: ['stage', 'typographic', 'bold'],
  fonts: ['Inter', 'Anton', 'Noto Sans Devanagari'],
  font: { family: 'Inter', weight: 800, size: 40 },
  transform: 'upper', letterSpacing: 0.04, lineHeight: 1.2, maxLines: 2, pad: [56, 12],
  schema: {
    dot: S.color('Dot', '#D4FF3A'), giant: S.bool('Giant word behind head', true), giantSize: S.num('Giant size', 360, 100, 500, 1),
    giantY: S.num('Giant Y (%)', 30, 12, 70, 0.5), grid: S.num('Grid opacity', 0.12, 0, 0.5, 0.01),
  },
  paginate: { minWords: 2, maxWords: 3, maxChars: 24, pauseBreak: 0.35 },
  reveal: 'page', wordAnim: 'pop', animDur: 0.16, stagger: 0.05, colorActive: true, activeScale: 1.05,
  background(sc) {
    const { ctx, box, s } = sc;
    if (bool(sc.props, 'giant', true)) {
      const gy = num(sc.props, 'giantY', 30) / 100;
      const ga = num(sc.props, 'grid', 0.12);
      if (ga > 0) {
        ctx.save();
        ctx.strokeStyle = `rgba(255,255,255,${ga})`; ctx.lineWidth = Math.max(1, 1.5 * s);
        const top = Math.max(box.safe.top, gy * sc.H - 230 * s), bot = Math.min(box.safe.bottom, gy * sc.H + 230 * s);
        const step = 90 * s;
        for (let x = box.safe.left; x <= box.safe.right; x += step) { ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, bot); ctx.stroke(); }
        for (let y = top; y <= bot; y += step) { ctx.beginPath(); ctx.moveTo(box.safe.left, y); ctx.lineTo(box.safe.right, y); ctx.stroke(); }
        ctx.restore();
      }
      const k = 0.92 + 0.08 * springIn(sc.pt, 200, 14);
      ctx.save();
      ctx.translate(box.safe.cx, gy * sc.H); ctx.scale(k, k); ctx.translate(-box.safe.cx, -gy * sc.H);
      giantWord(sc, heroWord(sc), 'Anton', num(sc.props, 'giantSize', 360), gy, '#FFFFFF', 0.9);
      ctx.restore();
    }
    const dot = str(sc.props, 'dot', '#D4FF3A');
    ctx.save();
    ctx.shadowColor = rgba(dot, 0.9); ctx.shadowBlur = 14 * s;
    ctx.fillStyle = dot;
    const l0 = sc.layout.lines[0];
    ctx.beginPath(); ctx.arc(sc.ox + l0.x - 30 * s, sc.oy + l0.y - sc.size * 0.36, 11 * s, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  },
};

// ------------------------------------------------------------------ 20. depth-type
const depthType: StyleSpec = {
  id: 'depth-type', name: 'Depth Type', tags: ['depth', 'matte', 'cinematic'],
  fonts: ['Inter', 'Anton', 'Noto Sans Devanagari'],
  font: { family: 'Inter', weight: 800, size: 58 },
  letterSpacing: -0.01, lineHeight: 1.15, maxLines: 2,
  schema: {
    upcomingOpacity: S.num('Unspoken opacity', 0.4, 0, 1, 0.05), giantSize: S.num('Giant size', 420, 100, 520, 1),
    giantY: S.num('Giant Y (%)', 32, 12, 70, 0.5), giantColor: S.color('Giant colour', '#F3E9D2'), shadow: S.num('Shadow blur', 14, 0, 60, 1),
  },
  paginate: { minWords: 3, maxWords: 4, maxChars: 30, pauseBreak: 0.35 },
  reveal: 'upcoming', wordAnim: 'fade', animDur: 0.12, colorActive: true,
  background(sc) {
    const word = heroWord(sc, 'active');
    const since = sc.active >= 0 ? sc.states[sc.active].since : sc.pt;
    const k = 0.94 + 0.06 * springIn(since, 260, 15);
    const gy = num(sc.props, 'giantY', 32) / 100;
    const { ctx } = sc;
    ctx.save();
    ctx.translate(sc.box.safe.cx, gy * sc.H); ctx.scale(k, k); ctx.translate(-sc.box.safe.cx, -gy * sc.H);
    giantWord(sc, word, 'Anton', num(sc.props, 'giantSize', 420), gy, str(sc.props, 'giantColor', '#F3E9D2'), 0.88 * clamp(since / 0.12, 0.25, 1));
    ctx.restore();
  },
};

// ------------------------------------------------------------------ 21. doc-real
const docReal: StyleSpec = {
  id: 'doc-real', name: 'Doc Real', tags: ['documentary', 'interview', 'subtle'],
  fonts: ['IBM Plex Sans', 'IBM Plex Mono', 'Noto Sans Devanagari'],
  font: { family: 'IBM Plex Sans', weight: 500, size: 42 },
  transform: 'lower', lineHeight: 1.3, maxLines: 2, widthFrac: 0.88,
  schema: {
    location: S.text('Location tag', ''), date: S.text('Date / sub tag', ''), shadow: S.num('Shadow blur', 16, 0, 60, 1),
  },
  paginate: { minWords: 3, maxWords: 7, maxChars: 40, pauseBreak: 0.4 },
  reveal: 'page', wordAnim: 'fade', karaoke: true, keepSpoken: true, colorActive: false, pageAnim: 'fade', pageAnimDur: 0.2,
  foreground(sc) {
    const loc = str(sc.props, 'location', '');
    if (!loc) return;
    const { ctx, s, box } = sc;
    const x = box.safe.left + 6 * s, y = box.safe.top + 40 * s;
    ctx.save();
    ctx.globalAlpha *= easeOut(sc.t, 0.6);
    ctx.fillStyle = '#FF3B30'; ctx.beginPath(); ctx.arc(x + 8 * s, y - 10 * s, 8 * s, 0, Math.PI * 2); ctx.fill();
    ctx.font = fontString({ family: 'IBM Plex Mono', weight: 700, size: 30 }, 30 * s);
    ctx.fillStyle = '#ffffff'; ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 10 * s;
    drawSpaced(ctx, applyTransform(loc, 'upper'), x + 26 * s, y, 3 * s, 'fill');
    const date = str(sc.props, 'date', '');
    if (date) {
      ctx.font = fontString({ family: 'IBM Plex Mono', weight: 400, size: 24 }, 24 * s);
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      drawSpaced(ctx, date, x + 26 * s, y + 36 * s, 2 * s, 'fill');
    }
    ctx.restore();
  },
};

// ------------------------------------------------------------------ 22. cinematic-phone
const cinematicPhone: StyleSpec = {
  id: 'cinematic-phone', name: 'Cinematic Phone', tags: ['cinematic', 'film', 'letterbox'],
  fonts: ['Cormorant Garamond', 'Noto Serif Devanagari'],
  // Quiet italic serif subtitles (the reference theme's `.cph-cap` is italic Cormorant 500 48 px).
  font: { family: 'Cormorant Garamond', weight: 500, size: 48, deva: 'Noto Serif Devanagari', italic: true },
  letterSpacing: 0.02, lineHeight: 1.3, maxLines: 2, widthFrac: 0.86,
  schema: {
    // Same convention as the reference finish: a value > 1 is a window aspect ratio (2.39 → bars of
    // (H − W/2.39)/2), a value < 1 is the bar height as a fraction of the frame (0.14 = the
    // reference theme). Off by default: a caption layer only paints while a cue is on screen, so
    // bars drawn here would vanish in every silence. Use the `letterbox` finishing effect for
    // permanent bars and turn this on only for continuous captions.
    letterbox: S.num('Letterbox (ratio > 1 or bar fraction < 1; 0 = off)', 0, 0, 3, 0.01),
    shadow: S.num('Shadow blur', 10, 0, 60, 1),
  },
  paginate: { minWords: 1, maxWords: 9, maxChars: 48, byLine: true, pauseBreak: 0.6 },
  reveal: 'page', wordAnim: 'none', colorActive: false, pageAnim: 'fade', pageAnimDur: 0.35, exitFade: 0.25,
  background(sc) {
    const bar = letterboxBar(num(sc.props, 'letterbox', 0), sc.W, sc.H);
    if (bar <= 0) return;
    const { ctx } = sc;
    ctx.save();
    if (sc.base) ctx.setTransform(sc.base);
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, sc.W, bar); ctx.fillRect(0, sc.H - bar, sc.W, bar);
    ctx.restore();
  },
};

/** Letterbox bar height (px): `v` > 1 is a window ratio, 0 < `v` < 1 a fraction of the height. */
export function letterboxBar(v: number, W: number, H: number): number {
  if (!(v > 0)) return 0;
  const bar = v < 1 ? H * v : (H - W / v) / 2;
  return Math.max(0, Math.min(H * 0.45, bar));
}

// ------------------------------------------------------------------ 23. clean (SRT parity)
const clean: StyleSpec = {
  id: 'clean', name: 'Clean Subtitles', tags: ['subtitles', 'srt', 'accessible'],
  fonts: ['Inter', 'Noto Sans Devanagari'],
  font: { family: 'Inter', weight: 600, size: 44 },
  transform: 'sentence', lineHeight: 1.32, maxLines: 2, widthFrac: 0.92,
  schema: { box: S.color('Box', '#000000'), boxOpacity: S.num('Box opacity', 0.6, 0, 1, 0.05), maxCps: S.num('Max chars/sec', 17, 8, 30, 0.5) },
  paginate: { minWords: 3, maxWords: 8, maxChars: 64, charsPerLine: 32, maxLines: 2, maxCps: 17, pauseBreak: 0.6, minDuration: 0.833, tail: 0.3, maxLag: 0.4 },
  reveal: 'page', wordAnim: 'none', colorActive: false, exitFade: 0,
  background(sc) {
    const { s } = sc;
    const a = num(sc.props, 'boxOpacity', 0.6);
    if (a <= 0) return;
    for (const r of lineRects(sc, 16 * s, 0)) fillBox(sc.ctx, r.x, r.y, r.w, r.h, 8 * s, rgba(str(sc.props, 'box', '#000000'), a));
  },
};

// ------------------------------------------------------------------ registry
/** [spec, default colours/position] per style, in BRIEF table order. */
export const CAPTION_STYLE_SPECS: readonly [StyleSpec, StyleColors][] = [
  [lyricDevanagari, { color: '#FFFFFF', activeColor: '#FFFFFF', keyColor: '#FFD23F', strokeColor: '#0B0B0F', strokeWidth: 3, y: 74 }],
  [haloCut, { color: '#FFFFFF', activeColor: '#FFE14D', keyColor: '#7CF7FF', y: 70 }],
  [boldBounce, { color: '#FFFFFF', activeColor: '#3CFF5A', keyColor: '#FFE600', strokeColor: '#000000', strokeWidth: 8, y: 62 }],
  [chaosStack, { color: '#B6FF00', activeColor: '#B6FF00', keyColor: '#FF3DCB', strokeColor: '#000000', strokeWidth: 7, y: 55 }],
  [minimalMono, { color: '#FFFFFF', activeColor: '#FFFFFF', keyColor: '#FFFFFF', y: 80 }],
  [stackedLowercase, { color: '#FFFFFF', activeColor: '#9AFFD4', keyColor: '#2EE59D', y: 60 }],
  [dualSubs, { color: '#FFFFFF', activeColor: '#FFD23F', keyColor: '#FFD23F', strokeColor: '#000000', strokeWidth: 3, y: 64 }],
  [highlighter, { color: '#8A8A8A', activeColor: '#141414', keyColor: '#141414', y: 74 }],
  [terminal, { color: '#39FF14', activeColor: '#39FF14', keyColor: '#00E1FF', y: 72 }],
  [comicPanel, { color: '#111111', activeColor: '#111111', keyColor: '#E8202A', y: 68 }],
  [paperCut, { color: '#1A1A1A', activeColor: '#FF4D2E', keyColor: '#2E7DFF', y: 70 }],
  [stickerPop, { color: '#4D96FF', activeColor: '#FF6B6B', keyColor: '#FF6B6B', strokeColor: '#FFFFFF', strokeWidth: 9, y: 72 }],
  [newsDesk, { color: '#FFFFFF', activeColor: '#FFFFFF', keyColor: '#D7141A', y: 72 }],
  [editorialCards, { color: '#111111', activeColor: '#111111', keyColor: '#E4572E', y: 74 }],
  [neonMarquee, { color: '#FFFFFF', activeColor: '#FFFFFF', keyColor: '#D4FF3A', y: 72 }],
  [glassRibbon, { color: '#FFFFFF', activeColor: '#FFFFFF', keyColor: '#F3E8FF', y: 72 }],
  [glowCutout, { color: '#FFFFFF', activeColor: '#F5B942', keyColor: '#F5B942', y: 76 }],
  [swissPoster, { color: '#FFFFFF', activeColor: '#FFFFFF', keyColor: '#E30613', y: 80 }],
  [gridStage, { color: '#FFFFFF', activeColor: '#D4FF3A', keyColor: '#D4FF3A', y: 83 }],
  [depthType, { color: '#F3E9D2', activeColor: '#FFB800', keyColor: '#FFB800', y: 82 }],
  [docReal, { color: '#D0D0D0', activeColor: '#FFFFFF', keyColor: '#FFFFFF', y: 80 }],
  [cinematicPhone, { color: '#FFFFFF', activeColor: '#FFFFFF', keyColor: '#FFFFFF', y: 82 }],
  [clean, { color: '#FFFFFF', activeColor: '#FFFFFF', keyColor: '#FFFFFF', y: 85 }],
];

/** Build all v1 caption styles. */
export function captionStyles() { return CAPTION_STYLE_SPECS.map(([spec, colors]) => defineStyle(spec, colors)); }

export type { Props };
export { paintText };
