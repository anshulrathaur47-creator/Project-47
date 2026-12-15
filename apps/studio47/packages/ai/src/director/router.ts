// Director: analyse → recommend a template (BRIEF §1.8 / §1.9). A transparent rule router: every
// decision appends a human-readable reason (Hinglish-friendly) so the UI can show "kyun ye template".
// Ids are the §1.9 template / caption-style ids and the §1.6 look ids.
import type { Project, Sec } from '@s47/core';
import type { PixelFrame } from '../frames.ts';

/** What the director knows about the user's media. Every field is optional except duration. */
export interface MediaProfile {
  /** Main media length (s). */
  duration: Sec;
  /** Source orientation of the footage (width / height); undefined = no footage. */
  aspect?: number;
  /** Number of video clips / images picked. */
  videoCount?: number;
  imageCount?: number;
  hasAudio?: boolean;
  /** Words from ASR (count) and the share of time covered by speech (0..1). */
  words?: number;
  speechRatio?: number;
  lang?: string;
  /** Share of sampled frames with a face (0..1) and mean face height (normalised). */
  faceRatio?: number;
  faceSize?: number;
  bpm?: number;
  /** Lyrics text provided by the user (song reel). */
  hasLyrics?: boolean;
  /** Screen-recording likelihood 0..1 (see {@link screenRecordingScore}) or a hint from the file name. */
  screenScore?: number;
  /** Scene cuts per minute in the footage. */
  cutsPerMin?: number;
  /** Free text (title, lyrics, transcript) for genre keywords (devotional, wedding, travel...). */
  text?: string;
}

export interface DirectorPick {
  templateId: string;
  captionStyle: string;
  look: string;
  aspect: '9:16' | '1:1' | '4:5' | '16:9';
  /** Runner-up templates the UI can offer. */
  alternatives: string[];
  reasons: string[];
  /** Other AI tools worth running first (e.g. clip-miner for long talks, reframe for 16:9 footage). */
  suggestTools: string[];
}

const DEVOTIONAL = /\b(bhajan|aarti|bhagwan|bhagvan|ram|shyam|krishna|krishn|shiv|shiva|mahadev|mata|maa durga|hanuman|ganesh|ganpati|radhe|jai shri|om|prabhu|satsang|gurbani|waheguru)\b|(?<![\p{L}\p{M}])(भजन|आरती|भगवान|राम|श्याम|कृष्ण|शिव|महादेव|माता|दुर्गा|हनुमान|गणेश|गणपति|राधे|प्रभु|ॐ)(?![\p{L}\p{M}])/iu;
const TRAVEL = /\b(travel|trip|yatra|safar|mountains?|pahad|beach|manali|goa|ladakh|kashmir|trek)\b|(?<![\p{L}\p{M}])(सफ़र|सफर|यात्रा|पहाड़)(?![\p{L}\p{M}])/iu;
const FITNESS = /\b(gym|workout|fitness|exercise|reps|cardio|abs)\b/i;

const has = (x: number | undefined, min: number) => x !== undefined && x >= min;

/**
 * Route a media profile to a template. Order of rules:
 * 1. screen recording → `explainer-panel`;
 * 2. no footage + song → `spotify-lyrics` (a single cover image) or `lyric-story` (the house format);
 *    devotional words → `devotional`;
 * 3. speech with a face on camera → talking-head templates (`hook-lab` < 20 s, `retention-edit`);
 * 4. speech without a face (voice-over on b-roll) → `story-cards`;
 * 5. music only on footage → `devotional` / `travel-cinematic` / `fitness` / `beat-montage`;
 * 6. nothing usable → `kinetic-type`.
 * The aspect is always the house 9:16 unless `targetAspect` is given.
 */
export function routeTemplate(p: MediaProfile, targetAspect: DirectorPick['aspect'] = '9:16'): DirectorPick {
  const reasons: string[] = [];
  const suggest: string[] = [];
  const footage = (p.videoCount ?? 0) > 0;
  const images = (p.imageCount ?? 0) > 0;
  const speech = has(p.words, 12) && has(p.speechRatio, 0.25);
  const faces = has(p.faceRatio, 0.45);
  const music = (p.bpm ?? 0) > 0 && !speech;
  const text = p.text ?? '';
  const devanagari = p.lang === 'hi' || p.lang === 'ur';
  const landscape = p.aspect !== undefined && p.aspect > 1.2;
  const pick = (templateId: string, captionStyle: string, look: string, alternatives: string[]): DirectorPick => {
    if (landscape && footage && targetAspect !== '16:9' && !suggest.includes('reframe')) {
      suggest.push('reframe'); reasons.push('Footage 16:9 hai: auto-reframe se 9:16 crop banega');
    }
    return { templateId, captionStyle, look, aspect: targetAspect, alternatives, reasons, suggestTools: suggest };
  };

  // 1. screen recording
  if (has(p.screenScore, 0.6) && footage) {
    reasons.push(`Screen recording jaisa dikh raha hai (score ${p.screenScore!.toFixed(2)})`);
    if (speech) reasons.push('Saath mein voice-over hai: explainer format');
    return pick('explainer-panel', speech ? 'highlighter' : 'clean', 'clean-commercial', ['split-proof', 'story-cards']);
  }

  // 2. song with no footage of a speaker
  if ((p.hasLyrics || music) && !speech && (!footage || images)) {
    if (DEVOTIONAL.test(text)) {
      reasons.push('Bhakti / devotional shabd mile: slow dissolves, golden grade');
      return pick('devotional', 'lyric-devanagari', 'golden-hour', ['lyric-story', 'lyric-card']);
    }
    if (!footage && (p.imageCount ?? 0) === 1) {
      reasons.push('Gaana + ek cover image: Spotify-style now-playing card');
      return pick('spotify-lyrics', 'lyric-devanagari', 'moody', ['lyric-card', 'lyric-story']);
    }
    reasons.push(p.hasLyrics ? 'Lyrics diye hain aur koi speaker nahi: story-wala lyric reel (house format)' : 'Sirf music hai, footage nahi: lyric reel');
    if (p.bpm) reasons.push(`Tempo ${Math.round(p.bpm)} BPM: transitions beats par`);
    return pick('lyric-story', 'lyric-devanagari', 'dreamy', ['spotify-lyrics', 'lyric-card']);
  }

  // 3/4. speech
  if (speech) {
    const style = devanagari ? 'neon-marquee' : 'halo-cut';
    if (devanagari) reasons.push('Transcript Devanagari mein hai: Devanagari fallback wala caption style');
    if (faces) {
      reasons.push(`Chehra ${Math.round((p.faceRatio ?? 0) * 100)}% frames mein + speech: talking head`);
      if (p.duration > 75) {
        suggest.push('clip-miner');
        reasons.push(`Video ${Math.round(p.duration)} s lamba hai: pehle Clip Miner se 20–60 s highlights nikalo`);
      }
      if (p.duration < 20) {
        reasons.push('20 s se chhota: tez hook wala format');
        return pick('hook-lab', style, 'clean-commercial', ['retention-edit', 'split-screen']);
      }
      return pick('retention-edit', style, 'clean-commercial', ['hook-lab', 'behind-me', 'split-screen']);
    }
    reasons.push('Awaaz hai par camera par chehra nahi: voice-over + b-roll cards');
    return pick('story-cards', style, 'documentary-natural', ['explainer-panel', 'kinetic-type']);
  }

  // 5. music on footage
  if (footage && (music || p.hasAudio)) {
    if (DEVOTIONAL.test(text)) { reasons.push('Devotional footage: slow dissolves'); return pick('devotional', 'lyric-devanagari', 'golden-hour', ['travel-cinematic']); }
    if (FITNESS.test(text) || has(p.bpm, 135)) {
      reasons.push(FITNESS.test(text) ? 'Fitness keywords mile' : `Tez tempo ${Math.round(p.bpm!)} BPM`);
      if (FITNESS.test(text)) return pick('fitness', 'bold-bounce', 'gaming-vivid', ['beat-montage']);
    }
    if (TRAVEL.test(text) || (landscape && (p.bpm ?? 100) < 110 && (p.cutsPerMin ?? 0) < 20)) {
      reasons.push(TRAVEL.test(text) ? 'Travel keywords mile' : 'Landscape footage, dheema tempo: cinematic travel look');
      return pick('travel-cinematic', 'minimal-mono', 'teal-orange-pro', ['beat-montage', 'event-recap']);
    }
    reasons.push(p.bpm ? `Music ${Math.round(p.bpm)} BPM par footage: cuts beats par` : 'Music par footage: beat montage');
    return pick('beat-montage', 'minimal-mono', 'music-video-neon', ['event-recap', 'travel-cinematic']);
  }

  // 6. fallback
  reasons.push('Kaafi signal nahi mila: text-based kinetic reel');
  return pick('kinetic-type', 'clean', 'clean-commercial', ['quote-card', 'lyric-card']);
}

// ---------------------------------------------------------------- screen-recording heuristic

/** Per-frame cues: share of flat pixels, share of very sharp edges, mean saturation. */
export interface ScreenCues { flatFrac: number; sharpFrac: number; satMean: number }

/** Compute screen cues on a (downscaled) frame. */
export function screenCues(f: Pick<PixelFrame, 'data' | 'width' | 'height' | 'channels'>): ScreenCues {
  const { data, width: w, height: h, channels: ch } = f;
  let flat = 0, sharp = 0, n = 0, sat = 0;
  const luma = (i: number) => 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
  for (let y = 0; y < h - 1; y++) {
    for (let x = 0; x < w - 1; x++) {
      const i = (y * w + x) * ch;
      const l = luma(i);
      const g = Math.max(Math.abs(l - luma(i + ch)), Math.abs(l - luma(i + w * ch)));
      if (g < 2.5) flat++;
      if (g > 70) sharp++;
      const mx = Math.max(data[i], data[i + 1], data[i + 2]), mn = Math.min(data[i], data[i + 1], data[i + 2]);
      sat += mx ? (mx - mn) / mx : 0;
      n++;
    }
  }
  return n ? { flatFrac: flat / n, sharpFrac: sharp / n, satMean: sat / n } : { flatFrac: 0, sharpFrac: 0, satMean: 0 };
}

const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/**
 * Screen-recording likelihood 0..1 from sampled frames: UI frames are mostly perfectly flat areas
 * cut by razor-sharp edges (text, borders) with low saturation; camera footage has noise and
 * soft edges. `name` adds a strong hint for files called "Screen Recording…", "screenrec", "Record_…".
 */
export function screenRecordingScore(frames: readonly Pick<PixelFrame, 'data' | 'width' | 'height' | 'channels'>[], name = ''): number {
  const nameHint = /screen[\s_-]*(rec|record|cap|shot)|screenrecord|^record_|scrnrec|ScreenRecorder/i.test(name) ? 0.5 : 0;
  if (!frames.length) return Math.min(1, nameHint);
  let s = 0;
  for (const f of frames) {
    const c = screenCues(f);
    s += smooth(0.45, 0.75, c.flatFrac) * smooth(0.004, 0.03, c.sharpFrac) * (1 - 0.4 * smooth(0.35, 0.7, c.satMean));
  }
  return Math.min(1, s / frames.length + nameHint);
}

// ---------------------------------------------------------------- profile from a project

/** Build a profile from what the project already knows (analysis of the picked assets). */
export function profileFromProject(project: Project, assetIds?: readonly string[], extra: Partial<MediaProfile> = {}): MediaProfile {
  const ids = assetIds?.length ? [...assetIds] : Object.keys(project.assets);
  const assets = ids.map((id) => project.assets[id]).filter(Boolean);
  const videos = assets.filter((a) => a.kind === 'video');
  const images = assets.filter((a) => a.kind === 'image');
  const audio = assets.filter((a) => a.kind === 'audio');
  const main = videos[0] ?? audio[0] ?? images[0];
  const duration = Math.max(0, ...videos.map((a) => a.duration ?? 0), ...audio.map((a) => a.duration ?? 0));
  let words = 0, speech = 0, bpm: number | undefined, lang: string | undefined, faceHits = 0, faceDur = 0, faceH = 0, cuts = 0, cutDur = 0;
  const text: string[] = [];
  for (const a of assets) {
    const an = project.analysis[a.id];
    if (!an) continue;
    if (an.words?.length) {
      words += an.words.length;
      for (const w of an.words) speech += Math.min(1.2, Math.max(0, w.e - w.t));
      lang ??= an.lang;
      text.push(an.words.map((w) => w.w).join(' '));
    }
    if (an.bpm) bpm ??= an.bpm;
    if (an.faceTrack && a.kind === 'video') {
      faceHits += an.faceTrack.length; faceDur += a.duration ?? 0;
      for (const f of an.faceTrack) faceH += f.box.h;
    }
    if (an.cuts && a.kind === 'video') { cuts += an.cuts.length; cutDur += a.duration ?? 0; }
  }
  const speechBase = audio[0]?.duration ?? videos[0]?.duration ?? duration;
  return {
    duration,
    aspect: videos[0]?.width && videos[0]?.height ? videos[0].width / videos[0].height : undefined,
    videoCount: videos.length, imageCount: images.length,
    hasAudio: audio.length > 0 || videos.some((v) => v.hasAudio),
    words, speechRatio: speechBase ? Math.min(1, speech / speechBase) : 0, lang,
    // face tracks sample every 3rd frame at 30 fps → 10 samples per second
    faceRatio: faceDur ? Math.min(1, faceHits / (faceDur * 10)) : undefined,
    faceSize: faceHits ? faceH / faceHits : undefined,
    bpm, cutsPerMin: cutDur ? (cuts / cutDur) * 60 : undefined,
    screenScore: main ? screenRecordingScore([], main.name) : undefined,
    text: text.join(' ') + ' ' + assets.map((a) => a.name).join(' '),
    ...extra,
  };
}
