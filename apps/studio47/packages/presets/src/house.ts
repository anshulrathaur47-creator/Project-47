// House style (the user's CLAUDE.md rules, BRIEF intro): handle on every export, safe zones,
// caption placement per style, the lyric-story camera cycle and the keyword→sign dictionary hookup.
import type { Hex, Param, Sec, Transform, Word, Keyframe, Easing } from '@s47/core';
import { HOUSE_HANDLE } from '@s47/core';
import type { CaptionStyleId } from './ids.ts';

export { HOUSE_HANDLE };

/** Frame the templates are authored for (BRIEF §1.9: coordinates are for 1080x1920). */
export const FRAME = { width: 1080, height: 1920, fps: 30 } as const;

/** Instagram Reels UI safe zone in px (BRIEF §1.3): top 220, bottom 420, right 12% (130 px). */
export const SAFE_ZONE = { top: 220, bottom: 420, right: 130 } as const;

/** Normalised y (0 = top) of a pixel row on the 1920 px frame. */
export const yOf = (px: number): number => px / FRAME.height;
/** Normalised x of a pixel column on the 1080 px frame. */
export const xOf = (px: number): number => px / FRAME.width;

/** Lowest normalised y a caption centre may sit at so a ~2-line block clears the IG bottom 420 px. */
export const CAPTION_MAX_Y = yOf(FRAME.height - SAFE_ZONE.bottom - 70);
/** Highest normalised y for text (below the top 220 px of IG UI). */
export const CAPTION_MIN_Y = yOf(SAFE_ZONE.top + 60);

/** Clamp a normalised caption y into the safe band. */
export function safeY(y: number): number { return Math.min(CAPTION_MAX_Y, Math.max(CAPTION_MIN_Y, y)); }

/** Default caption-centre y per caption style (BRIEF §1.9 "y" column), clamped into the safe band. */
export const CAPTION_Y: Readonly<Record<CaptionStyleId, number>> = {
  'lyric-devanagari': 0.74, 'halo-cut': 0.7, 'bold-bounce': 0.62, 'chaos-stack': 0.55, 'minimal-mono': 0.76,
  'stacked-lowercase': 0.6, 'dual-subs': 0.64, highlighter: 0.74, terminal: 0.72, 'comic-panel': 0.68, 'paper-cut': 0.7,
  'sticker-pop': 0.72, 'news-desk': 0.7, 'editorial-cards': 0.74, 'neon-marquee': 0.72, 'glass-ribbon': 0.72,
  'glow-cutout': 0.76, 'y2k-chrome': 0.74, 'swiss-poster': 0.76, 'grid-stage': 0.76, 'depth-type': 0.76, 'doc-real': 0.76,
  'cinematic-phone': 0.76, kids: 0.45, clean: 0.76,
};

/** Words per caption page per style (upper bound; BRIEF §1.9 "words/page"). */
export const CAPTION_MAX_WORDS: Readonly<Record<CaptionStyleId, number>> = {
  'lyric-devanagari': 4, 'halo-cut': 3, 'bold-bounce': 2, 'chaos-stack': 3, 'minimal-mono': 6, 'stacked-lowercase': 3,
  'dual-subs': 4, highlighter: 4, terminal: 5, 'comic-panel': 3, 'paper-cut': 4, 'sticker-pop': 3, 'news-desk': 7,
  'editorial-cards': 3, 'neon-marquee': 3, 'glass-ribbon': 3, 'glow-cutout': 3, 'y2k-chrome': 3, 'swiss-poster': 4,
  'grid-stage': 3, 'depth-type': 4, 'doc-real': 7, 'cinematic-phone': 6, kids: 4, clean: 8,
};

/** Handle watermark placement: top right, just under the IG top bar (matches @s47/text `handle-watermark` y 13.5%). */
export const HANDLE_TRANSFORM: Transform = { x: xOf(FRAME.width - SAFE_ZONE.right - 150), y: 0.135, scale: 1, rotation: 0 };

/** House palette (BRIEF + brand kit): yellow key, pink, violet, white. */
export const HOUSE_COLORS = { key: '#FFD23F' as Hex, pink: '#FF3D7F' as Hex, violet: '#7C4DFF' as Hex, white: '#FFFFFF' as Hex, ink: '#0B0B0F' as Hex };

/** Song reels: lyric default style (BRIEF §1.9). Talking head default: halo-cut. */
export const DEFAULT_SONG_STYLE: CaptionStyleId = 'lyric-devanagari';
export const DEFAULT_TALK_STYLE: CaptionStyleId = 'halo-cut';

/** House audio: 30 ms fades at every cut (BRIEF §1.7). */
export const CUT_FADE: Sec = 0.03;

// ------------------------------------------------------------------------------------------------
// Camera angles (lyric-story): wide → close-up → low → dutch 8° → feet, as MediaClip transforms.
// ------------------------------------------------------------------------------------------------

export type CameraAngle = 'wide' | 'close-up' | 'low' | 'dutch' | 'feet';
/** The user's camera cycle (CLAUDE.md "different camera angles per line"). */
export const CAMERA_CYCLE: readonly CameraAngle[] = ['wide', 'close-up', 'low', 'dutch', 'feet'];

/** Hinglish label for each angle (UI / undo labels). */
export const CAMERA_LABEL: Readonly<Record<CameraAngle, string>> = {
  wide: 'Wide shot', 'close-up': 'Close-up (chehra)', low: 'Low angle (neeche se)', dutch: 'Dutch tilt 8°', feet: 'Feet shot (pairon pe)',
};

/**
 * Position a cover-fitted layer so the layer-normalised point (u, v) lands at the frame centre at
 * scale `s`, clamped so the layer still covers the whole frame (no black edges). The transform
 * contract (core DEFAULT_TRANSFORM): x/y = anchor position in normalised frame units, scale 1 = cover.
 */
export function framePoint(u: number, v: number, s: number): { x: number; y: number } {
  const lo = 1 - s / 2, hi = s / 2;
  const c = (val: number) => (lo > hi ? 0.5 : Math.min(hi, Math.max(lo, val)));
  return { x: c(0.5 - (u - 0.5) * s), y: c(0.5 - (v - 0.5) * s) };
}

/** Minimum scale that still covers a 9:16 frame when the layer is rotated by `deg` degrees. */
export function coverScaleForRotation(deg: number, aspect = FRAME.width / FRAME.height): number {
  const r = (Math.abs(deg) * Math.PI) / 180;
  // a W×H frame rotated by r needs a cover layer of size (W cos + H sin, W sin + H cos)
  const sx = Math.cos(r) + Math.sin(r) / aspect;
  const sy = Math.cos(r) + Math.sin(r) * aspect;
  return Math.max(sx, sy);
}

export interface CameraMove {
  /** Keyframes (clip-local) per transform param. */
  x: Keyframe<number>[]; y: Keyframe<number>[]; scale: Keyframe<number>[]; rotation: Keyframe<number>[]; rotX?: Keyframe<number>[];
}

/**
 * Keyframed camera move for one shot. `face` (layer-normalised centre, from the face track) aims the
 * close-up; otherwise the upper third is used. Every move drifts slowly (never a static frame) and
 * starts with a small settle so cuts feel alive (CLAUDE.md "movement, not standing still").
 */
export function cameraMove(angle: CameraAngle, dur: Sec, face?: { x: number; y: number }, drift = 1): CameraMove {
  const ease: Easing = 'easeInOut';
  const fx = face?.x ?? 0.5, fy = face?.y ?? 0.36;
  const k = (a: number, b: number): Keyframe<number>[] => [{ t: 0, v: a, ease }, { t: dur, v: b, ease: 'linear' }];
  const d = 0.04 * drift;
  switch (angle) {
    case 'wide': {
      const a = framePoint(0.5, 0.5, 1.02), b = framePoint(0.5, 0.48, 1.02 + d * 2);
      return { x: k(a.x, b.x), y: k(a.y, b.y), scale: k(1.02, 1.02 + d * 2), rotation: k(0, 0) };
    }
    case 'close-up': {
      const s0 = 1.55, s1 = 1.55 + d * 3;
      const a = framePoint(fx, fy, s0), b = framePoint(fx, fy, s1);
      return { x: k(a.x, b.x), y: k(a.y, b.y), scale: k(s0, s1), rotation: k(0, 0) };
    }
    case 'low': {
      // camera low, looking up: frame the lower-middle, tilt the plane back and rise slowly.
      const s = 1.3, a = framePoint(0.5, 0.62, s), b = framePoint(0.5, 0.56, s + d);
      return { x: k(a.x, b.x), y: k(a.y, b.y), scale: k(s, s + d), rotation: k(0, 0), rotX: k(-10, -6) };
    }
    case 'dutch': {
      const s = coverScaleForRotation(8) + 0.04, a = framePoint(0.5, 0.48, s);
      return { x: k(a.x, a.x), y: k(a.y, a.y), scale: k(s, s + d), rotation: k(8, 8 + 1.5 * drift) };
    }
    case 'feet': {
      const s = 1.75, a = framePoint(0.5, 0.86, s), b = framePoint(0.47, 0.86, s + d);
      return { x: k(a.x, b.x), y: k(a.y, b.y), scale: k(s, s + d), rotation: k(0, 0) };
    }
  }
}

/** Static transform from the first key of each channel (for clip.add). */
export function moveToTransform(m: CameraMove): Transform {
  const t: Transform = { x: m.x[0].v, y: m.y[0].v, scale: m.scale[0].v, rotation: m.rotation[0].v };
  if (m.rotX) t.rotX = m.rotX[0].v;
  return t;
}
/** Keyframed transform (every channel animated) for clip.add. */
export function moveToKeyframedTransform(m: CameraMove): Transform {
  const kf = (a: Keyframe<number>[]): Param<number> => ({ kf: a.map((x) => ({ ...x })) });
  const t: Transform = { x: kf(m.x), y: kf(m.y), scale: kf(m.scale), rotation: kf(m.rotation) };
  if (m.rotX) t.rotX = kf(m.rotX);
  return t;
}

// ------------------------------------------------------------------------------------------------
// Sign dictionary (local copy of the house core of @s47/text SIGNS; a richer one can be injected).
// ------------------------------------------------------------------------------------------------

export interface SignHit { id: string; emoji: string }
interface LocalSign { id: string; emoji: string; deva: string[]; roman: string[] }

/**
 * Compact keyword→sign table: the four house signs (दिल→heart, दर्द→breaking heart, देख→eye,
 * ख्वाब→dream bubble) plus the most common lyric nouns. Ids match the @s47/text sticker ids.
 */
export const LOCAL_SIGNS: readonly LocalSign[] = [
  { id: 'heart', emoji: '❤️', deva: ['दिल', 'प्यार', 'इश्क', 'मोहब्बत', 'प्रेम'], roman: ['dil', 'pyaar', 'pyar', 'ishq', 'mohabbat', 'love', 'heart'] },
  { id: 'heart-break', emoji: '💔', deva: ['दर्द', 'टूट', 'ग़म', 'गम', 'ज़ख्म'], roman: ['dard', 'toot', 'tuta', 'gham', 'pain', 'broken'] },
  { id: 'eye', emoji: '👁️', deva: ['देख', 'नज़र', 'नजर', 'आँख', 'आंख', 'निगाह'], roman: ['dekh', 'nazar', 'aankh', 'nigah', 'eye', 'look', 'see'] },
  { id: 'dream-bubble', emoji: '💭', deva: ['ख्वाब', 'ख़्वाब', 'सपना', 'सपने'], roman: ['khwab', 'khwaab', 'sapna', 'sapne', 'dream'] },
  { id: 'tear', emoji: '💧', deva: ['आँसू', 'आंसू', 'अश्क'], roman: ['aansu', 'ansu', 'ashk', 'tears'] },
  { id: 'laugh', emoji: '😂', deva: ['हँसी', 'हंसी', 'हँस', 'हंस', 'हसी'], roman: ['hansi', 'hasi', 'hans', 'laugh'] },
  { id: 'smile', emoji: '😊', deva: ['मुस्कान', 'मुस्कुरा'], roman: ['muskaan', 'muskura', 'smile'] },
  { id: 'moon', emoji: '🌙', deva: ['चाँद', 'चांद', 'चंदा'], roman: ['chand', 'chaand', 'moon'] },
  { id: 'sun', emoji: '☀️', deva: ['सूरज', 'धूप'], roman: ['suraj', 'dhoop', 'sun'] },
  { id: 'rain', emoji: '🌧️', deva: ['बारिश', 'बरसात', 'सावन'], roman: ['barish', 'baarish', 'barsaat', 'sawan', 'rain'] },
  { id: 'fire', emoji: '🔥', deva: ['आग', 'शोला'], roman: ['aag', 'shola', 'fire'] },
  { id: 'house', emoji: '🏠', deva: ['घर'], roman: ['ghar', 'home'] },
  { id: 'mother', emoji: '🤱', deva: ['माँ', 'मां'], roman: ['maa', 'mother'] },
  { id: 'friends', emoji: '👫', deva: ['दोस्त', 'यार'], roman: ['dost', 'yaar', 'friend'] },
  { id: 'road', emoji: '🛣️', deva: ['रास्ता', 'रास्ते', 'राह', 'सफ़र', 'सफर', 'मंज़िल', 'मंजिल'], roman: ['raasta', 'rasta', 'raah', 'safar', 'manzil'] },
  { id: 'star', emoji: '⭐', deva: ['तारा', 'तारे', 'सितारा', 'सितारे'], roman: ['taara', 'tare', 'sitara', 'sitare', 'star'] },
  { id: 'flower', emoji: '🌹', deva: ['फूल', 'गुलाब'], roman: ['phool', 'gulab', 'flower', 'rose'] },
  { id: 'music', emoji: '🎵', deva: ['गाना', 'गीत', 'धुन'], roman: ['gaana', 'geet', 'dhun', 'song'] },
  { id: 'clock', emoji: '⏰', deva: ['वक्त', 'वक़्त', 'वक', 'समय', 'पल', 'लम्हा'], roman: ['waqt', 'samay', 'pal', 'lamha', 'time'] },
  { id: 'night', emoji: '🌃', deva: ['रात'], roman: ['raat', 'night'] },
  { id: 'morning', emoji: '🌅', deva: ['सुबह', 'सुभा', 'सवेरा'], roman: ['subah', 'savera', 'morning'] },
  { id: 'sky', emoji: '🌌', deva: ['आसमान', 'आसमां', 'आसमाँ'], roman: ['aasmaan', 'asmaan', 'sky'] },
  { id: 'world', emoji: '🌍', deva: ['दुनिया', 'जहान'], roman: ['duniya', 'jahan', 'world'] },
  { id: 'pray', emoji: '🙏', deva: ['भगवान', 'ख़ुदा', 'खुदा', 'रब', 'दुआ'], roman: ['bhagwan', 'khuda', 'rab', 'dua', 'god'] },
  { id: 'lonely', emoji: '🥀', deva: ['अकेला', 'अकेले', 'तन्हा', 'तन्हाई'], roman: ['akela', 'akele', 'tanha', 'alone'] },
  { id: 'crown', emoji: '👑', deva: ['राजा', 'रानी', 'बादशाह'], roman: ['raja', 'rani', 'badshah', 'king', 'queen'] },
  { id: 'scared', emoji: '😱', deva: ['डर', 'ख़ौफ़'], roman: ['darr', 'dar', 'khauf', 'fear'] },
  { id: 'secret', emoji: '🤫', deva: ['छुपा', 'छिपा', 'राज़'], roman: ['chhupa', 'chupa', 'raaz', 'secret'] },
  { id: 'anger', emoji: '😡', deva: ['गुस्सा', 'डाँट', 'डांट', 'दाध'], roman: ['gussa', 'daant', 'angry'] },
  { id: 'cry', emoji: '😢', deva: ['रो', 'रोना', 'रुला'], roman: ['rona', 'roya', 'rula', 'cry'] },
];

/** Hindi inflection endings accepted after a Devanagari stem (दिल → दिलों, देख → देखकर ...). */
const DEVA_SUFFIX = /^(ों|ें|े|ी|ा|ो|ाँ|ां|कर|ते|ती|ता|ना|नी|ने|ाओ|ि|ीं|ियाँ|ियां|या|ये|ए)?$/u;

function cleanToken(w: string): string {
  return w.normalize('NFC').replace(/[\s.,!?;:"'“”‘’()\[\]{}…।॥\-–—*]/gu, '').toLowerCase();
}

/**
 * Look a word up in the local sign table. Devanagari stems match exactly or with a Hindi suffix;
 * single-letter stems (रो, डर ...) must match the whole token. Roman stems match the token start
 * with up to 3 extra letters (dil → dilon, dekh → dekhkar).
 */
export function localSignFor(word: string): SignHit | undefined {
  const tok = cleanToken(word);
  if (!tok) return undefined;
  const isDeva = /[ऀ-ॿ]/u.test(tok);
  for (const s of LOCAL_SIGNS) {
    if (isDeva) {
      for (const stem of s.deva) {
        if (tok === stem) return { id: s.id, emoji: s.emoji };
        if (stem.length >= 2 && tok.startsWith(stem) && DEVA_SUFFIX.test(tok.slice(stem.length)) && [...stem].length >= 2) return { id: s.id, emoji: s.emoji };
      }
    } else {
      for (const stem of s.roman) {
        if (tok === stem) return { id: s.id, emoji: s.emoji };
        if (stem.length >= 4 && tok.startsWith(stem) && tok.length - stem.length <= 3) return { id: s.id, emoji: s.emoji };
      }
    }
  }
  return undefined;
}
