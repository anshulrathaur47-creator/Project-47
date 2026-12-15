// Builds fixtures/project.fixture.json with @s47/core commands (deterministic ids and clock).
// Run: node fixtures/build-project-fixture.ts   (Node 22 strips the types)
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createProject, sequentialIds } from '../packages/core/src/project.ts';
import { applyCommands } from '../packages/core/src/apply.ts';
import { cmd, type S47Command } from '../packages/core/src/commands/types.ts';
import { serializeProject } from '../packages/core/src/migrate.ts';
import type { Caption, Word } from '../packages/core/src/model.ts';

const here = dirname(fileURLToPath(import.meta.url));
const read = (f: string) => JSON.parse(readFileSync(join(here, f), 'utf-8'));
const words: Word[] = read('toba_vo_20s.words.json');
const cuts = read('cuts.json');
const face = read('face.json');
const beat = read('beat120.json');

const NOW = Date.UTC(2026, 11, 15, 12, 0, 0);
const ids = sequentialIds('fx');
let p = createProject({ name: 'Toba demo', newId: ids, now: NOW, withTracks: false, id: 'fixtureP' });

// Captions: one cue per Whisper line (gap > 0.35 s or > 8 words starts a new cue), clip-local ms.
const cues: Caption[] = [];
let cur: Word[] = [];
const flush = () => {
  if (!cur.length) return;
  cues.push({ text: cur.map((w) => w.w).join(' '), startMs: Math.round(cur[0].t * 1000), endMs: Math.round(cur[cur.length - 1].e * 1000), words: cur });
  cur = [];
};
for (const w of words) {
  if (cur.length && (w.t - cur[cur.length - 1].e > 0.35 || cur.length >= 8)) flush();
  cur.push(w);
}
flush();

const keyWords = ['तोबा', 'परी', 'दर'];
const c: S47Command[] = [
  cmd('track.add', { kind: 'video', name: 'Main', id: 'trkMain0', props: { magnetic: true } }),
  cmd('track.add', { kind: 'text', name: 'Lyrics', id: 'trkText0' }),
  cmd('track.add', { kind: 'audio', name: 'VO', id: 'trkAudio' }),
  cmd('asset.add', { asset: { id: 'astVo000', kind: 'audio', name: 'toba_vo_20s.wav', uri: { scheme: 'bundled', path: 'fixtures/toba_vo_20s.wav' }, duration: 20, hasAudio: true, fingerprint: 'toba_vo_20s.wav:20' } }),
  cmd('asset.add', { asset: { id: 'astCuts0', kind: 'video', name: 'cuts.mp4', uri: { scheme: 'bundled', path: 'fixtures/cuts.mp4' }, duration: 5, width: 640, height: 360, fps: 30, hasAudio: true, fingerprint: 'cuts.mp4:5' } }),
  cmd('asset.add', { asset: { id: 'astFace0', kind: 'video', name: 'face_16x9.mp4', uri: { scheme: 'bundled', path: 'fixtures/face_16x9.mp4' }, duration: 5, width: 640, height: 360, fps: 30, hasAudio: false, fingerprint: 'face_16x9.mp4:5' } }),
  cmd('asset.add', { asset: { id: 'astBeat0', kind: 'audio', name: 'beat120.wav', uri: { scheme: 'bundled', path: 'fixtures/beat120.wav' }, duration: 8, hasAudio: true, fingerprint: 'beat120.wav:8' } }),
  cmd('analysis.set', { assetId: 'astVo000', analysis: { words, lang: 'hi' } }),
  cmd('analysis.set', { assetId: 'astCuts0', analysis: { cuts: cuts.cuts } }),
  cmd('analysis.set', { assetId: 'astFace0', analysis: { faceTrack: face.faceTrack } }),
  cmd('analysis.set', { assetId: 'astBeat0', analysis: { bpm: beat.bpm, beats: beat.beats, downbeats: beat.downbeats } }),
  // Main track (magnetic): 5 shots (with source handles for the transitions) and varied transitions.
  cmd('clip.add', { trackId: 'trkMain0', clip: { id: 'clpShot1', type: 'media', assetId: 'astCuts0', in: 0, speed: 1, duration: 4.75 } }),
  cmd('clip.add', { trackId: 'trkMain0', clip: { id: 'clpShot2', type: 'media', assetId: 'astFace0', in: 0.25, speed: 1, duration: 4.5 } }),
  cmd('clip.add', { trackId: 'trkMain0', clip: { id: 'clpShot3', type: 'media', assetId: 'astCuts0', in: 1, speed: 0.8, duration: 4.5 } }),
  cmd('clip.add', { trackId: 'trkMain0', clip: { id: 'clpShot4', type: 'media', assetId: 'astFace0', in: 0.25, speed: 1, duration: 4.5, reverse: true } }),
  cmd('clip.add', { trackId: 'trkMain0', clip: { id: 'clpShot5', type: 'media', assetId: 'astCuts0', in: 0.5, speed: 1, duration: 1.75 } }),
  cmd('transition.set', { clipId: 'clpShot2', transition: { transitionId: 'whip', duration: 0.4 } }),
  cmd('transition.set', { clipId: 'clpShot3', transition: { transitionId: 'zoom-through', duration: 0.5 } }),
  cmd('transition.set', { clipId: 'clpShot4', transition: { transitionId: 'iris', duration: 0.4 } }),
  cmd('keyframe.add', { clipId: 'clpShot1', path: 'transform.scale', t: 0, v: 1, ease: 'easeOut' }),
  cmd('keyframe.add', { clipId: 'clpShot1', path: 'transform.scale', t: 4.7, v: 1.15, ease: 'linear' }),
  cmd('effect.add', { clipId: 'clpShot2', effect: { id: 'fxGrade1', effectId: 'grade', params: { exposure: 0, saturation: 1.1, temperature: 0.1 } } }),
  cmd('keyframe.add', { clipId: 'clpShot2', path: 'effects.fxGrade1.params.exposure', t: 0, v: -0.3, ease: 'easeInOut' }),
  cmd('keyframe.add', { clipId: 'clpShot2', path: 'effects.fxGrade1.params.exposure', t: 1, v: 0, ease: 'linear' }),
  cmd('effect.add', { clipId: 'clpShot4', effect: { id: 'fxVign01', effectId: 'vignette', params: { amount: 0.35 } } }),
  // Lyrics: word-by-word Devanagari captions, lower third.
  cmd('clip.add', { trackId: 'trkText0', start: 0, clip: { id: 'clpCapt1', type: 'captions', sourceAssetId: 'astVo000', styleId: 'lyric-devanagari', mode: 'word', cues, duration: 20, transform: { x: 0.5, y: 0.72, scale: 1, rotation: 0 } } }),
  // VO.
  cmd('clip.add', { trackId: 'trkAudio', start: 0, clip: { id: 'clpVo001', type: 'media', assetId: 'astVo000', in: 0, speed: 1, duration: 20, fadeOut: 0.3 } }),
  cmd('marker.add', { id: 'mkIntro0', t: 0, kind: 'chapter', label: 'Intro' }),
  cmd('marker.add', { id: 'mkPari00', t: 9.28, kind: 'chapter', label: 'Bhayankar Pari' }),
  cmd('marker.addMany', { markers: cuts.cuts.map((t: number) => ({ t, kind: 'cut' as const })) }),
];
// keyWords on the cue words
for (const q of cues) for (const w of q.words ?? []) if (keyWords.some((k) => w.w.includes(k))) w.key = true;

const out = applyCommands(p, c, { now: NOW, newId: ids });
if (!out.result.ok) { console.error(out.result.error); process.exit(1); }
if (out.result.warnings?.length) console.log('warnings:', out.result.warnings.join('; '));
p = out.project;
writeFileSync(join(here, 'project.fixture.json'), serializeProject(p, 1) + '\n');
console.log(`   project.fixture.json: ${p.tracks.length} tracks, ${p.tracks.reduce((n, t) => n + t.clips.length, 0)} clips, ${cues.length} cues`);
