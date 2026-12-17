// Every plugin id a preset may reference, copied from BRIEF §1.5 (transitions), §1.6 (effects, looks,
// elements) and §1.9 (caption styles, templates). Other work packages register plugins under exactly
// these ids, so templates (pure data builders) never import them. Tests assert every command a
// template emits only uses ids from these lists.
import type { Sec } from '@s47/core';

/** Caption styles from BRIEF §1.9 (v1 and L). */
export const KNOWN_CAPTION_STYLES = [
  'lyric-devanagari', 'halo-cut', 'bold-bounce', 'chaos-stack', 'minimal-mono', 'stacked-lowercase', 'dual-subs',
  'highlighter', 'terminal', 'comic-panel', 'paper-cut', 'sticker-pop', 'news-desk', 'editorial-cards', 'neon-marquee',
  'glass-ribbon', 'glow-cutout', 'y2k-chrome', 'swiss-poster', 'grid-stage', 'depth-type', 'doc-real', 'cinematic-phone',
  'kids', 'clean',
] as const;
export type CaptionStyleId = (typeof KNOWN_CAPTION_STYLES)[number];

/**
 * TextClip styles registered by @s47/text next to the caption styles (`TEXT_STYLE_IDS` there):
 * titles, lower third, the house handle pill and the sign/emoji sticker.
 */
export const KNOWN_TEXT_STYLES = ['title-bold', 'title-serif', 'lower-third', 'handle-watermark', 'sticker-emoji'] as const;
export type TextStyleId = (typeof KNOWN_TEXT_STYLES)[number];

/** The 14 v1 transitions (BRIEF §1.5). */
export const KNOWN_TRANSITIONS = [
  'whip', 'zoom-through', 'cube-flip', 'swipe-up', 'push', 'iris', 'shutter', 'flash-white', 'dip-black', 'crossfade',
  'glitch', 'light-leak', 'luma-wipe', 'zoom-blur',
] as const;
export type TransitionId = (typeof KNOWN_TRANSITIONS)[number];

/** Default lengths (s) from the BRIEF §1.5 table; used by the internal planner fallback. */
export const TRANSITION_LENGTHS: Readonly<Record<TransitionId, Sec>> = {
  whip: 0.42, 'zoom-through': 0.55, 'cube-flip': 0.62, 'swipe-up': 0.45, push: 0.45, iris: 0.5, shutter: 0.35,
  'flash-white': 0.2, 'dip-black': 0.6, crossfade: 0.5, glitch: 0.3, 'light-leak': 0.6, 'luma-wipe': 0.5, 'zoom-blur': 0.4,
};

/** House transition cycle (core HOUSE_DEFAULTS.transitionCycle, the ui-explainer `TR_CYCLE` order). */
export const HOUSE_TR_CYCLE: readonly TransitionId[] = ['whip', 'zoom-through', 'cube-flip', 'swipe-up', 'iris', 'glitch', 'push', 'light-leak'];

/**
 * Effect plugin ids (BRIEF §1.6 / WP07 file list): colour, the `look` effect (one shader, `params.look`
 * picks one of {@link KNOWN_LOOKS}), `.cube` LUT and the finishing FX.
 */
export const KNOWN_EFFECTS = [
  'grade', 'color', 'curves', 'hsl', 'log-to-709', 'look', 'lut',
  'vignette', 'grain', 'sharpen', 'letterbox', 'blur', 'directional-blur', 'radial-blur', 'chroma-key', 'pixelate',
  'duotone', 'crt', 'halation', 'glitch', 'shake', 'ken-burns', 'zoom-punch',
] as const;
export type EffectId = (typeof KNOWN_EFFECTS)[number];

/** The 39 looks of the look library (BRIEF §1.6), used as `look` effect `params.look`. */
export const KNOWN_LOOKS = [
  'portra', 'kodak-2383', 'ektachrome', 'fuji-eterna', 'fuji-velvia', 'cinestill-800t', 'kodachrome', 'bleach-bypass',
  'cross-process', 'golden-hour', 'blue-hour', 'moody', 'high-key', 'low-key', 'desert', 'nordic', 'horror-green', 'dreamy',
  'finance-navy', 'indian-wedding', 'wedding-pastel', 'day-for-night', 'infrared', 'selective-red', 'matrix', 'teal-orange-pro',
  'clean-commercial', 'documentary-natural', 'music-video-neon', 'sepia', 'two-strip', 'cyberpunk', 'vintage-70s',
  '90s-camcorder', 'sunset', 'cool-corporate', 'food-pop', 'real-estate-bright', 'gaming-vivid',
] as const;
export type LookId = (typeof KNOWN_LOOKS)[number];

/** Overlay elements ported from the Viprasol engine (BRIEF §1.6). */
export const KNOWN_ELEMENTS = [
  'counter', 'bars', 'lowerthird', 'titlecard', 'progress', 'ticker', 'rec', 'burst', 'stars', 'timer', 'chat',
  'notification', 'callout', 'arrow', 'scribble', 'equalizer', 'socialpost', 'checklist', 'steps', 'quote', 'lightleak',
  'grain', 'vignette', 'letterbox',
] as const;
export type ElementId = (typeof KNOWN_ELEMENTS)[number];

/** Offline AI tools (BRIEF WP09 registrations). */
export const KNOWN_AI_TOOLS = ['asr', 'captions', 'reframe', 'bg-remove', 'scene-detect', 'clip-miner', 'director'] as const;
export type AiToolId = (typeof KNOWN_AI_TOOLS)[number];

/**
 * App features that are not registry plugins but realise a skill (audio analysis, export pack,
 * assistant, lyric aligner ...). Used by `skillToPreset.json`.
 */
export const KNOWN_FEATURES = [
  'beat-detect', 'silence-cut', 'filler-cut', 'ducking', 'loudness', 'denoise', 'sfx-synth', 'sfx-library', 'music-library',
  'lyric-align', 'sign-dictionary', 'srt-export', 'lrc-import', 'export-presets', 'export-qc', 'project-snapshots',
  'assistant', 'skill-search', 'command-palette', 'keyframes', 'transcript-edit', 'brand-kit', 'safe-zones', 'speed-ramp',
] as const;
export type FeatureId = (typeof KNOWN_FEATURES)[number];

/** Procedural / 3D scene ids a SceneClip may use (only the optional story-3d-lite template uses one). */
export const KNOWN_SCENES = ['story3d-lite'] as const;

/** SFX ids templates cue directly (all present in the @s47/assets SFX library). */
export const TEMPLATE_SFX = ['boom', 'pop', 'ding', 'riser', 'whoosh-soft', 'camera-shutter', 'sparkle', 'heartbeat', 'downlifter'] as const;

/** Music beds bundled with @s47/assets (BRIEF §1.1). */
export const KNOWN_MUSIC_BEDS = ['sad-piano', 'lofi-chill', 'masti-upbeat'] as const;

export const isKnown = <T extends string>(list: readonly T[], id: string): id is T => (list as readonly string[]).includes(id);
