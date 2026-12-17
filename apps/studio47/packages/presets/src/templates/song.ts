// Song reels (BRIEF §1.9): spotify-lyrics, lyric-story (the user's main format), lyric-card, devotional.
// House rules: lyrics only (Devanagari, word by word, lower third, key words coloured), varied
// transitions on beats, signs for lyric nouns, the handle on every export.
import type { Hex, Sec } from '@s47/core';
import { ReelBuilder, S, commonInputs, vColor, vNum, vStr, look, snapToBeat, r3 } from '../builder.ts';
import { addShots, defineTemplate, lineCuts, shotsFromCuts, songContext, TR, type SongCtx, type PresetTemplate } from '../define.ts';
import { CAMERA_CYCLE, yOf } from '../house.ts';
import { KNOWN_LOOKS, type LookId } from '../ids.ts';

const songInputs = (extra: Record<string, ReturnType<typeof S.text>> = {}, accent = '#FFD23F') => commonInputs({
  lyrics: S.area('Lyrics (ek line = ek beat)', '', 'Paste karo. *word* = key word. Khaali chhodo to ASR words use honge.'),
  keyWords: S.text('Key words (comma)', '', 'Inko rang milega'),
  songStart: S.num('Song start (s)', 0, 0, 600, 0.1),
  ...extra,
}, { accent, maxDuration: 45 });

/** Common tail of every song template: lyric captions, signs, the song itself and the handle. */
function songFinish(b: ReelBuilder, s: SongCtx, o: { signs?: boolean; mode?: 'word' | 'karaoke' | 'line'; overrides?: Record<string, unknown>; signY?: number } = {}): void {
  const capTrack = b.track('text', 'Lyrics');
  if (s.words.length) {
    const cues = b.paginate('lyric-devanagari', s.words, s.breaks);
    b.addCaptions(capTrack, 0, s.dur, cues, 'lyric-devanagari', { mode: o.mode ?? 'word', sourceAssetId: s.audioId, overrides: { keyColor: b.accent, ...o.overrides } });
  }
  if (o.signs !== false && s.words.some((w) => w.sign)) b.signStickers(b.track('text', 'Signs'), s.words, s.dur, { y: o.signY ?? 0.5 });
  if (s.audioId) b.addMainAudio(b.track('audio', 'Song'), s.audioId, s.dur, s.songStart);
  if (s.downbeats.length) b.push({ type: 'marker.addMany', payload: { markers: s.downbeats.map((t) => ({ t, kind: 'downbeat' as const })), replaceKind: 'downbeat' }, label: 'Beat markers' });
  b.addHandle(s.dur);
}

const lookOf = (v: Record<string, unknown>, d: LookId): LookId => {
  const x = vStr(v, 'look', d);
  return (KNOWN_LOOKS as readonly string[]).includes(x) ? (x as LookId) : d;
};

// ------------------------------------------------------------------------------------------------
export const lyricStory: PresetTemplate = defineTemplate({
  id: 'lyric-story', name: 'Lyric Story', hinglish: 'Gaane se kahani', category: 'song',
  oneLiner: 'Har line pe naya scene, camera angle badle, signs aur beat pe transitions.',
  tags: ['song', 'lyrics', 'story', 'camera', 'signs', 'devanagari', 'main'], aspect: ['9:16'], requires: ['words', 'beats'],
  emoji: '🎬', thumb: ['#1A0B2E', '#FFD23F'], skills: ['lyric-video', 'music-video', 'storytelling', 'music-mv', 'vocaloid-style-mv', 'cinematography-director'],
  captionStyle: 'lyric-devanagari', transitions: ['whip', 'zoom-through', 'cube-flip', 'swipe-up', 'iris', 'glitch', 'push', 'light-leak'], look: 'teal-orange-pro', needsMedia: true,
}, songInputs({ look: S.pick('Look', 'teal-orange-pro', KNOWN_LOOKS) }), (b) => {
  b.setup({ captionStyle: 'lyric-devanagari' });
  const s = songContext(b);
  const cuts = lineCuts(s);
  const main = b.track('video', 'Story', { magnetic: true });
  const shots = shotsFromCuts(cuts, s.dur).map((sh, i) => ({ ...sh, angle: CAMERA_CYCLE[i % CAMERA_CYCLE.length] }));
  const ids = addShots(b, main, shots, { camera: 'cycle', effects: [look(lookOf(b.values, 'teal-orange-pro'), 0.6), { effectId: 'vignette', params: { amount: 0.25 } }] });
  b.applyTransitions(ids, cuts, TR(['whip', 'zoom-through', 'cube-flip', 'swipe-up', 'iris', 'glitch', 'push', 'light-leak'], undefined, { beats: s.beats }));
  songFinish(b, s, { signY: 0.5 });
});

// ------------------------------------------------------------------------------------------------
export const spotifyLyrics: PresetTemplate = defineTemplate({
  id: 'spotify-lyrics', name: 'Spotify Lyrics', hinglish: 'Music player wali lyric reel', category: 'song',
  oneLiner: 'Now-playing card, glow karti lyrics aur beat pe naachti bars.',
  tags: ['song', 'lyrics', 'spotify', 'player', 'karaoke', 'beat-bars'], aspect: ['9:16'], requires: ['words', 'beats'],
  emoji: '🎧', thumb: ['#121212', '#FF4F9A'], skills: ['spotify-lyric-reel', 'lyric-video', 'dancing-notes', 'remotion-motion-designer', 'neon-orbit'],
  captionStyle: 'lyric-devanagari', transitions: ['crossfade', 'light-leak', 'zoom-blur', 'swipe-up'], needsMedia: false,
}, songInputs({ title: S.text('Song title', 'Song'), artist: S.text('Artist', ''), cover: S.text('Cover asset id (optional)', '') }, '#FF4F9A'), (b) => {
  b.setup({ captionStyle: 'lyric-devanagari' });
  const s = songContext(b);
  const coverId = vStr(b.values, 'cover', '') || b.media('image')[0]?.id;
  const palette = coverId ? b.api.analysis(coverId)?.palette : undefined;
  const accent: Hex = b.values.accent ? b.accent : (palette?.[0] ?? '#FF4F9A');
  // background: the cover / footage, blurred and darkened, one move per lyric line
  const cuts = lineCuts(s, { splitOver: 5 });
  const bg = b.track('video', 'Background', { magnetic: true });
  const ids = addShots(b, bg, shotsFromCuts(cuts, s.dur), { camera: 'ken-burns', effects: [{ effectId: 'blur', params: { radius: 28 } }, { effectId: 'grade', params: { exposure: -0.45, saturation: 1.15 } }] });
  b.applyTransitions(ids, cuts, TR(['crossfade', 'light-leak', 'zoom-blur', 'swipe-up'], 4, { beats: s.beats }));
  // player chrome
  const ui = b.track('overlay', 'Player');
  b.addElement(ui, 'titlecard', 0, s.dur, {
    variant: 'now-playing', title: vStr(b.values, 'title', 'Song'), artist: vStr(b.values, 'artist', ''), coverAssetId: coverId ?? '',
    accent, radius: 36, top: 300, height: 760,
  }, { transform: { x: 0.5, y: yOf(680), scale: 1, rotation: 0 } });
  const bars = b.track('overlay', 'Beat bars');
  b.addElement(bars, 'equalizer', 0, s.dur, { top: 1480, bottom: 1590, bars: 32, color: accent, glow: 0.8, audioAssetId: s.audioId ?? '', beats: s.beats }, { transform: { x: 0.5, y: yOf(1535), scale: 1, rotation: 0 } });
  const prog = b.track('overlay', 'Progress');
  b.addElement(prog, 'progress', 0, s.dur, { color: accent, track: '#FFFFFF33', y: 1080, showTime: true, total: s.dur }, { transform: { x: 0.5, y: yOf(1100), scale: 1, rotation: 0 } });
  const leak = b.track('overlay', 'Light leak');
  b.addElement(leak, 'lightleak', 0, s.dur, { color: accent, intensity: 0.35, speed: 0.4 }, { blend: 'screen', opacity: 0.6 });
  songFinish(b, s, { mode: 'karaoke', overrides: { activeColor: accent, glow: true, scroll: true }, signY: 0.44 });
});

// ------------------------------------------------------------------------------------------------
export const lyricCard: PresetTemplate = defineTemplate({
  id: 'lyric-card', name: 'Lyric Card', hinglish: 'Har line ek card pe', category: 'song',
  oneLiner: 'Soft background pe glass card, line by line lyrics, dreamy feel.',
  tags: ['song', 'lyrics', 'card', 'soft', 'aesthetic'], aspect: ['9:16', '4:5', '1:1'], requires: ['words'],
  emoji: '🃏', thumb: ['#2B2238', '#F5E6FF'], skills: ['lyric-video', 'quote-card-reel', 'painted-animation', 'loop-ambient'],
  captionStyle: 'lyric-devanagari', transitions: ['crossfade', 'light-leak', 'dip-black'], look: 'dreamy', needsMedia: false,
}, songInputs({ card: S.color('Card colour', '#FFFFFF'), look: S.pick('Look', 'dreamy', KNOWN_LOOKS) }), (b) => {
  b.setup({ captionStyle: 'lyric-devanagari' });
  const s = songContext(b);
  const cuts = lineCuts(s, { splitOver: 6, minShot: 1.2 });
  const bg = b.track('video', 'Background', { magnetic: true });
  const ids = addShots(b, bg, shotsFromCuts(cuts, s.dur), { camera: 'ken-burns', effects: [look(lookOf(b.values, 'dreamy'), 0.7), { effectId: 'vignette', params: { amount: 0.3 } }] });
  b.applyTransitions(ids, cuts, TR(['crossfade', 'light-leak', 'dip-black'], 3, { beats: s.beats, durationScale: 1.2 }));
  const cards = b.track('overlay', 'Cards');
  const card = vColor(b.values, 'card', '#FFFFFF');
  for (const l of s.lines) {
    const st = Math.max(0, l.start - 0.25), en = Math.min(s.dur, l.end + 0.5);
    if (en - st < 0.4) continue;
    b.addElement(cards, 'titlecard', st, r3(en - st), { variant: 'glass-card', background: card, backgroundOpacity: 0.16, radius: 44, blur: 24, width: 940, height: 330 }, {
      transform: { x: 0.5, y: 0.74, scale: { kf: [{ t: 0, v: 0.94, ease: 'back' }, { t: 0.3, v: 1, ease: 'linear' }] }, rotation: 0 },
      opacity: { kf: [{ t: 0, v: 0, ease: 'easeOut' }, { t: 0.25, v: 1, ease: 'hold' }, { t: Math.max(0.3, en - st - 0.25), v: 1, ease: 'easeIn' }, { t: en - st, v: 0, ease: 'linear' }] },
      mode: 'auto',
    });
  }
  songFinish(b, s, { mode: 'word', signY: 0.48 });
});

// ------------------------------------------------------------------------------------------------
/** Devotional cuts: average shot length 6–20 s, one cut per lyric phrase once ≥ 6 s have passed. */
function devotionalCuts(s: SongCtx): Sec[] {
  const cuts: Sec[] = [0];
  for (const l of s.lines) {
    const t = snapToBeat(l.start, s.beats, 0.2);
    if (t - cuts[cuts.length - 1] >= 6 && s.dur - t >= 6) cuts.push(r3(t));
  }
  const out: Sec[] = [];
  cuts.forEach((c, i) => {
    out.push(c);
    const next = cuts[i + 1] ?? s.dur;
    let t = c;
    while (next - t > 20) { t = r3(snapToBeat(t + 12, s.beats, 0.5)); if (next - t >= 6) out.push(t); else break; }
  });
  return out;
}

export const devotional: PresetTemplate = defineTemplate({
  id: 'devotional', name: 'Devotional', hinglish: 'Bhakti geet, diya frame', category: 'song',
  oneLiner: 'Lambe shots, dheemi dissolves, sunehri roshni aur diya frame.',
  tags: ['song', 'bhajan', 'devotional', 'aarti', 'golden', 'slow'], aspect: ['9:16'], requires: ['words'],
  emoji: '🪔', thumb: ['#3A1C05', '#FFB300'], skills: ['regional-devotional', 'memorial-tribute', 'lyric-video'],
  captionStyle: 'lyric-devanagari', transitions: ['crossfade'], look: 'golden-hour', needsMedia: true,
}, songInputs({ dissolve: S.num('Dissolve (s)', 1.25, 1, 1.5, 0.05) }, '#FFC24A'), (b) => {
  b.setup({ captionStyle: 'lyric-devanagari', cycle: ['crossfade'] });
  const s = songContext(b, 30);
  const cuts = devotionalCuts(s);
  const main = b.track('video', 'Darshan', { magnetic: true });
  const ids = addShots(b, main, shotsFromCuts(cuts, s.dur), {
    camera: 'ken-burns',
    effects: [look('golden-hour', 0.8), { effectId: 'grade', params: { temperature: 0.15, saturation: 1.05 } }, { effectId: 'halation', params: { amount: 0.3 } }, { effectId: 'vignette', params: { amount: 0.35, color: '#2A1300' } }],
  });
  const d = Math.min(1.5, Math.max(1, vNum(b.values, 'dissolve', 1.25)));
  b.planTransitions(cuts.slice(1, ids.length), { cycle: ['crossfade'], maxKinds: 1 })
    .forEach((inst, i) => b.transition(ids[i + 1], { ...inst, transitionId: 'crossfade', duration: d }));
  // diya frame: warm vignette ring, slow sparkles and two diyas in the lower corners
  const frame = b.track('overlay', 'Diya frame');
  b.addElement(frame, 'vignette', 0, s.dur, { color: '#3A1C05', amount: 0.55, feather: 0.5 });
  const sp = b.track('overlay', 'Sparkles');
  b.addElement(sp, 'stars', 0, s.dur, { color: '#FFD27A', count: 26, twinkle: 0.6, drift: 0.2 }, { blend: 'screen' });
  const diya = b.track('text', 'Diya');
  for (const [x, rot] of [[0.12, -4], [0.88, 4]] as const) {
    const t = b.track('text', 'Diya');
    b.addText(t === diya ? diya : t, 0, s.dur, '🪔', 'sticker-emoji', { styleOverrides: { sticker: '🪔', x: x * 100, y: 68, size: 150, rotate: rot, wobble: true }, transform: { x, y: 0.68, scale: 1, rotation: 0 }, lang: 'hi' });
  }
  songFinish(b, s, { mode: 'line', signs: false });
});

export const SONG_TEMPLATES = [spotifyLyrics, lyricStory, lyricCard, devotional];
