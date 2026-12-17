// The 39 creative looks as parameter sets for ONE look shader (0 bytes of LUT data).
// Written fresh for Studio47 from the colour recipes in Viprasol's MIT `luts.py` (same names and
// intent; the math here is our own parametric pipeline, see math.ts).
//
// Pipeline order (CPU math.ts and GPU shader.ts are identical):
//   channel mix → white balance → bleach → mono → levels (black/white/gamma per channel) →
//   shoulder → S-curve (per channel, pivot) → split tone (shadows/mids/highs) → hue qualifiers →
//   selective colour → saturation → output gain/offset → [halation] → blend by intensity with the
//   skin-protect mask → [grain].

export type V3 = [number, number, number];
/** Hue qualifier: [centre°, width°, hue shift°, saturation ×, value ×]. */
export type HueQ = [number, number, number, number, number];

export interface LookDef {
  id: string;
  /** English name. */
  name: string;
  /** Short Hinglish label for the UI. */
  hi: string;
  /** One line for thumbnails/tooltips: what it looks like and when to use it. */
  description: string;
  tags: string[];
  /** Built-in skin protection 0..1 (how much of the look is kept OFF skin tones). */
  protect: number;
  /** Built-in film grain at intensity 1 (0..1). */
  grain?: number;
  /** Built-in highlight halation glow at intensity 1 (0..1). */
  halation?: number;
  /** 3x3 channel mixer, row-major (out.r = row0 · in). */
  mix?: number[];
  /** White balance: warm > 0 = warmer, tint > 0 = greener. */
  warm?: number;
  tint?: number;
  /** Bleach-bypass overlay strength 0..1. */
  bleach?: number;
  /** Mix to monochrome 0..1 (before levels/curves). */
  mono?: number;
  /** Output levels and power gamma (> 1 darker), per channel or one number. */
  black?: number | V3;
  white?: number | V3;
  gamma?: number | V3;
  /** Highlight roll-off: [start, k]. */
  shoulder?: [number, number];
  /** S-curve strength per channel (k > 0 more contrast, < 0 flatter; |k| < 1) and its pivot. */
  curve?: number | V3;
  pivot?: number;
  /** Split-tone RGB offsets weighted to shadows / mids / highlights. */
  shadows?: V3;
  mids?: V3;
  highs?: V3;
  /** Up to 4 hue qualifiers applied in order. */
  hue?: HueQ[];
  /** Selective colour: keep only hues within [centre°, width°], the rest goes grey. */
  keep?: [number, number];
  /** Global saturation multiplier. */
  sat?: number;
  /** Final per-channel gain and offset. */
  mul?: number | V3;
  add?: V3;
}

export const LOOK_DEFS: readonly LookDef[] = [
  { id: 'portra', name: 'Portra', hi: 'Film portrait, garam', description: 'Warm, soft-contrast film portrait look for lifestyle and interviews.', tags: ['film', 'warm', 'portrait'],
    protect: 0.3, grain: 0.12, black: 0.03, white: 0.97, shoulder: [0.75, 0.6], curve: -0.08, shadows: [-0.012, 0.008, 0.016], highs: [0.03, 0.015, -0.02], sat: 0.9 },
  { id: 'kodak-2383', name: 'Kodak 2383', hi: 'Cinema print film', description: 'Cinematic print-film contrast with teal shadows and warm highlights.', tags: ['film', 'cinematic'],
    protect: 0.25, grain: 0.08, halation: 0.1, curve: 0.38, pivot: 0.45, shadows: [-0.025, 0.004, 0.022], highs: [0.035, 0.012, -0.035], shoulder: [0.8, 0.6], sat: 1.02, black: 0.012, white: 0.98 },
  { id: 'ektachrome', name: 'Ektachrome', hi: 'Slide film, thanda punchy', description: 'Punchy, cool slide film for travel, outdoors and product.', tags: ['film', 'cool', 'vivid'],
    protect: 0.35, grain: 0.06, curve: 0.3, warm: -0.03, shadows: [-0.01, 0, 0.03], sat: 1.25, hue: [[220, 40, -6, 1.15, 1]] },
  { id: 'fuji-eterna', name: 'Fuji Eterna', hi: 'Muted cinema film', description: 'Muted cinema negative for drama, documentary and moody brand films.', tags: ['film', 'muted', 'cinematic'],
    protect: 0.3, grain: 0.1, black: 0.04, white: 0.95, curve: -0.05, hue: [[110, 50, 18, 0.85, 1]], shadows: [-0.01, 0.01, 0.02], highs: [0.01, 0.005, -0.008], sat: 0.72 },
  { id: 'fuji-velvia', name: 'Fuji Velvia', hi: 'Gehre rang, nature', description: 'Vivid landscapes: deep greens and blues for nature and travel B-roll.', tags: ['film', 'vivid', 'nature'],
    protect: 0.5, curve: 0.35, sat: 1.45, hue: [[120, 50, 0, 1.15, 0.95]], shadows: [0.01, -0.01, 0.02] },
  { id: 'cinestill-800t', name: 'CineStill 800T', hi: 'Raat ki neon city', description: 'Tungsten night film with red halation around lights: neon streets, night city.', tags: ['film', 'night', 'neon'],
    protect: 0.3, grain: 0.15, halation: 0.55, warm: -0.06, curve: 0.22, shadows: [-0.03, 0.01, 0.03], highs: [0.04, 0.01, -0.01], hue: [[0, 30, 0, 1.2, 1]], sat: 1.05 },
  { id: 'kodachrome', name: 'Kodachrome', hi: 'Purani yaadein, rich', description: 'Rich retro colour with deep reds and blues for nostalgia and travel.', tags: ['film', 'retro'],
    protect: 0.35, grain: 0.08, curve: 0.35, pivot: 0.47, warm: 0.02, sat: 1.2, hue: [[0, 25, 0, 1.15, 1], [220, 40, 0, 1.15, 0.92], [110, 40, -8, 0.95, 0.9]] },
  { id: 'bleach-bypass', name: 'Bleach Bypass', hi: 'Gritty action', description: 'Gritty, high-contrast, desaturated look for action, war and sport.', tags: ['gritty', 'contrast', 'desaturated'],
    protect: 0, grain: 0.12, bleach: 1, curve: 0.3, sat: 0.45 },
  { id: 'cross-process', name: 'Cross Process', hi: 'Fashion lo-fi', description: 'Lo-fi fashion/music look: yellow highlights, blue shadows, punchy reds.', tags: ['retro', 'fashion'],
    protect: 0.2, grain: 0.1, curve: [0.5, 0.35, 0], black: [0, 0, 0.12], white: [1, 1, 0.85], sat: 1.1 },
  { id: 'golden-hour', name: 'Golden Hour', hi: 'Sunehri shaam', description: 'Warm sunset feel on daylight footage.', tags: ['warm', 'sunset'],
    protect: 0.3, halation: 0.15, warm: 0.07, shadows: [0.01, 0, -0.01], highs: [0.06, 0.03, -0.04], curve: 0.1, sat: 1.1 },
  { id: 'blue-hour', name: 'Blue Hour', hi: 'Neeli shaam, udaas', description: 'Cool dusk: calm, melancholy evenings.', tags: ['cool', 'dusk', 'sad'],
    protect: 0.3, warm: -0.08, shadows: [-0.01, 0, 0.05], highs: [0.02, 0, 0.03], gamma: 1.08, sat: 0.95 },
  { id: 'moody', name: 'Moody', hi: 'Dark aur gehra', description: 'Dark, desaturated storytelling for reflective talking heads.', tags: ['dark', 'desaturated', 'story'],
    protect: 0.4, grain: 0.1, black: 0.03, white: 0.97, gamma: 1.18, curve: 0.25, shadows: [-0.02, 0.01, 0.025], sat: 0.7 },
  { id: 'high-key', name: 'High Key', hi: 'Bright aur airy', description: 'Bright, airy beauty and wellness look.', tags: ['bright', 'soft'],
    protect: 0.2, black: 0.05, gamma: 0.72, curve: -0.15, sat: 0.9 },
  { id: 'low-key', name: 'Low Key', hi: 'Dramatic andhera', description: 'Dramatic darkness for thrillers and premium product shots.', tags: ['dark', 'dramatic'],
    protect: 0.2, white: 0.97, gamma: 1.35, curve: 0.35, sat: 0.9 },
  { id: 'desert', name: 'Desert', hi: 'Garam registan', description: 'Hot, dusty western and adventure look.', tags: ['warm', 'dusty'],
    protect: 0.3, grain: 0.08, warm: 0.07, shadows: [0.03, 0.015, -0.01], highs: [0.03, 0.02, -0.03], curve: 0.2, hue: [[210, 40, -20, 0.9, 1]] },
  { id: 'nordic', name: 'Nordic', hi: 'Saaf thanda minimal', description: 'Cool, clean, minimal Scandinavian lifestyle look.', tags: ['cool', 'minimal', 'muted'],
    protect: 0.4, warm: -0.04, black: 0.05, white: 0.97, shadows: [-0.01, 0.005, 0.02], sat: 0.65 },
  { id: 'horror-green', name: 'Horror Green', hi: 'Darr wala hara', description: 'Sickly green-cyan unease for horror and suspense.', tags: ['horror', 'green', 'dark'],
    protect: 0.15, grain: 0.15, sat: 0.55, shadows: [-0.02, 0.03, 0.01], highs: [-0.01, 0.03, 0], white: 0.95, gamma: 1.25, curve: 0.3 },
  { id: 'dreamy', name: 'Dreamy', hi: 'Sapno jaisa soft', description: 'Soft romantic glow for memories and flashbacks.', tags: ['soft', 'romantic', 'glow'],
    protect: 0.3, halation: 0.3, black: 0.06, white: 0.98, curve: -0.12, highs: [0.03, 0, 0.02], sat: 0.85 },
  { id: 'finance-navy', name: 'Finance Navy', hi: 'Bharosemand navy', description: 'Trustworthy navy shadows for finance, trading and B2B explainers.', tags: ['corporate', 'cool'],
    protect: 0.6, shadows: [-0.012, 0, 0.035], highs: [0, 0, 0.005], curve: 0.15, sat: 0.95 },
  { id: 'indian-wedding', name: 'Indian Wedding', hi: 'Shaadi gold aur laal', description: 'Warm gold and rich reds with natural skin for Indian weddings.', tags: ['wedding', 'warm', 'india'],
    protect: 0.65, halation: 0.1, warm: 0.05, shadows: [0.01, 0, -0.01], highs: [0.05, 0.035, -0.03], hue: [[0, 30, 0, 1.25, 1], [45, 25, 0, 1.25, 1]], curve: 0.15, sat: 1.05 },
  { id: 'wedding-pastel', name: 'Wedding Pastel', hi: 'Halke pastel rang', description: 'Soft pastel western wedding look with lifted blacks.', tags: ['wedding', 'pastel', 'soft'],
    protect: 0.5, black: 0.06, white: 0.96, curve: -0.1, highs: [0.02, 0.01, 0], sat: 0.8 },
  { id: 'day-for-night', name: 'Day for Night', hi: 'Din ko raat banao', description: 'Fakes night from daylight footage: dark, blue, desaturated.', tags: ['night', 'blue'],
    protect: 0, grain: 0.1, white: 0.62, gamma: 1.6, sat: 0.45, shadows: [-0.01, 0.005, 0.05], highs: [-0.02, 0, 0.03], curve: 0.15 },
  { id: 'infrared', name: 'Infrared', hi: 'Ulte rang, surreal', description: 'Aerochrome-style false colour: red foliage, surreal music videos.', tags: ['surreal', 'false colour'],
    protect: 0, grain: 0.08, mix: [0.15, 1.0, -0.15, 0.9, 0.1, 0.0, 0.0, 0.1, 0.9], curve: 0.15, sat: 1.15 },
  { id: 'selective-red', name: 'Selective Red', hi: 'Sirf laal rang', description: 'Black and white with reds kept for emphasis.', tags: ['bw', 'selective'],
    protect: 0, keep: [0, 25], curve: 0.2 },
  { id: 'matrix', name: 'Matrix', hi: 'Hacker green', description: 'Green tech, hacker and sci-fi tint.', tags: ['green', 'tech'],
    protect: 0.2, mix: [0.8, 0.1, 0.0, 0.05, 1.0, 0.05, 0.0, 0.15, 0.7], shadows: [-0.01, 0.025, 0], curve: 0.3, sat: 0.7 },
  { id: 'teal-orange-pro', name: 'Teal & Orange Pro', hi: 'Blockbuster teal-orange', description: 'Blockbuster teal and orange with skin kept natural.', tags: ['cinematic', 'blockbuster'],
    protect: 0.95, hue: [[200, 70, -15, 1.1, 1], [120, 45, 45, 0.7, 1], [30, 30, 0, 1.15, 1]], shadows: [-0.03, 0.01, 0.03], highs: [0.04, 0.01, -0.03], curve: 0.2 },
  { id: 'clean-commercial', name: 'Clean Commercial', hi: 'Saaf ad look', description: 'Clean, bright, neutral look for ads and products.', tags: ['clean', 'bright', 'ads'],
    protect: 0.3, gamma: 0.95, curve: 0.15, sat: 1.08 },
  { id: 'documentary-natural', name: 'Documentary Natural', hi: 'Asli jaisa', description: 'True-to-life minimal grade for documentary and news.', tags: ['natural', 'news'],
    protect: 0.3, curve: 0.08, warm: 0.01, sat: 0.95 },
  { id: 'music-video-neon', name: 'Music Video Neon', hi: 'Gaane wala neon', description: 'Magenta/cyan neon for music videos and nightlife.', tags: ['neon', 'music', 'night'],
    protect: 0.4, halation: 0.2, shadows: [0.03, -0.02, 0.06], highs: [0, 0.03, 0.05], hue: [[60, 30, -20, 1, 1]], curve: 0.3, sat: 1.4 },
  { id: 'sepia', name: 'Sepia', hi: 'Purani photo', description: 'Old photo brown tone for history and flashbacks.', tags: ['retro', 'mono', 'history'],
    protect: 0, grain: 0.18, mono: 1, curve: 0.1, black: 0.03, white: 0.97, mul: [1.0, 0.86, 0.66], add: [0.02, 0.01, 0] },
  { id: 'two-strip', name: 'Two-Strip', hi: '1930s Technicolor', description: '1930s two-strip Technicolor red/cyan.', tags: ['retro', 'vintage'],
    protect: 0, grain: 0.12, mix: [1, 0, 0, 0, 0.85, 0.15, 0, 0.6, 0.4], warm: 0.02, curve: 0.15 },
  { id: 'cyberpunk', name: 'Cyberpunk', hi: 'Future magenta-teal', description: 'Futuristic magenta/teal night for gaming and tech.', tags: ['neon', 'night', 'tech'],
    protect: 0.4, halation: 0.2, hue: [[120, 50, 50, 1.1, 1]], shadows: [0.04, -0.02, 0.08], highs: [-0.03, 0.03, 0.04], curve: 0.3, sat: 1.3 },
  { id: 'vintage-70s', name: 'Vintage 70s', hi: '70s ka faded look', description: 'Faded warm olive 70s retro.', tags: ['retro', 'warm', 'faded'],
    protect: 0.3, grain: 0.2, warm: 0.05, hue: [[110, 50, -18, 0.8, 1]], black: 0.05, white: 0.95, shadows: [0.02, 0.01, -0.01], highs: [0.02, 0.015, -0.02], sat: 0.85 },
  { id: '90s-camcorder', name: '90s Camcorder', hi: 'Ghar ka purana video', description: 'Home-video / VHS-C nostalgia.', tags: ['retro', 'vhs', 'home video'],
    protect: 0.2, grain: 0.14, black: 0.04, mul: 1.06, warm: -0.015, tint: 0.01, curve: -0.05, sat: 1.15 },
  { id: 'sunset', name: 'Sunset', hi: 'Dhalta suraj', description: 'Strong warm/magenta sky for romance and travel.', tags: ['warm', 'sunset', 'romantic'],
    protect: 0.3, halation: 0.12, shadows: [0.03, -0.01, 0.04], highs: [0.08, 0.02, -0.04], curve: 0.15, sat: 1.2 },
  { id: 'cool-corporate', name: 'Cool Corporate', hi: 'Office thanda neutral', description: 'Cool neutral look for SaaS, tech and corporate interviews.', tags: ['corporate', 'cool'],
    protect: 0.5, warm: -0.03, curve: 0.1, sat: 0.9 },
  { id: 'food-pop', name: 'Food Pop', hi: 'Khana chamkao', description: 'Rich warm reds, oranges and yellows for food.', tags: ['food', 'warm', 'vivid'],
    protect: 0.3, hue: [[25, 40, 0, 1.3, 1], [55, 25, 0, 1.2, 1]], warm: 0.02, gamma: 0.95, curve: 0.2, sat: 1.12 },
  { id: 'real-estate-bright', name: 'Real Estate Bright', hi: 'Ghar roshan, neela aasmaan', description: 'Bright interiors, open shadows and blue sky for real estate.', tags: ['bright', 'interior'],
    protect: 0.2, black: 0.02, gamma: 0.8, hue: [[210, 35, 0, 1.2, 1]], curve: 0.08, sat: 1.08 },
  { id: 'gaming-vivid', name: 'Gaming Vivid', hi: 'Gaming full rang', description: 'High-energy vivid colour for gaming and esports.', tags: ['vivid', 'gaming'],
    protect: 0.3, curve: 0.3, warm: -0.01, sat: 1.45 },
];
