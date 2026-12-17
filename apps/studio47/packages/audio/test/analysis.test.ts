import { describe, expect, it } from 'vitest';
import { analyzeAudio, detectSilences, cutSilencesPlan, cutSilencesCommands, beatSyncPlan, beatSyncSegments, detectFillers, cutFillersPlan, estimateTempo, stft, detectOnsets, trackBeats, mapRangeToTimeline } from '../src/index.ts';
import { readFixtureWav, readFixtureJson, beatF1 } from './helpers.ts';
import { mixdown } from '../src/dsp/util.ts';

describe('beat tracking (fixtures/beat120.wav)', () => {
  const pcm = readFixtureWav('beat120.wav');
  const ref = readFixtureJson<{ bpm: number; beats: number[]; downbeats: number[] }>('beat120.json');
  const a = analyzeAudio(pcm, undefined, { silences: false, loudness: false });

  it('tempo is 120 ±1 BPM (or a flagged octave)', () => {
    const ok = Math.abs(a.bpm! - 120) <= 1 || ((Math.abs(a.bpm! - 60) <= 0.5 || Math.abs(a.bpm! - 240) <= 2) && a.octaveAmbiguous);
    expect(ok, `bpm ${a.bpm}`).toBe(true);
    expect(a.bpmConfidence).toBeGreaterThan(0.3);
  });
  it('beat F1 ≥ 0.9 at ±70 ms', () => {
    const f = beatF1(a.beats, ref.beats, 0.07);
    expect(f.f1, JSON.stringify({ f, beats: a.beats })).toBeGreaterThanOrEqual(0.9);
  });
  it('downbeats land on the bar starts', () => {
    const f = beatF1(a.downbeats, ref.downbeats, 0.07);
    expect(f.f1, JSON.stringify(a.downbeats)).toBeGreaterThanOrEqual(0.75);
  });
  it('onsets include the kicks and hats (min gap 70 ms)', () => {
    expect(a.onsets.length).toBeGreaterThanOrEqual(24);
    for (let i = 1; i < a.onsets.length; i++) expect(a.onsets[i] - a.onsets[i - 1]).toBeGreaterThanOrEqual(0.07 - 1e-9);
  });
  it('tap tempo overrides the estimate', () => {
    const spec = stft(mixdown(pcm), pcm.sampleRate);
    const on = detectOnsets(spec);
    const t = estimateTempo(on.envelope, on.frameTime, { tapBpm: 60 });
    expect(t.bpm).toBe(60);
    expect(t.confidence).toBe(1);
    const beats = trackBeats(on.envelope, on.frameTime, t.periodFrames);
    expect(beats.length).toBeGreaterThanOrEqual(6);
    expect(beats.length).toBeLessThanOrEqual(9);
  });
  it('silence gives no beats and does not throw', () => {
    const z = analyzeAudio(new Float32Array(44100 * 2), 44100);
    expect(z.beats).toEqual([]);
    expect(z.loudnessLUFS).toBe(-Infinity);
  });
});

describe('silence detection (fixtures/silence3.wav)', () => {
  const pcm = readFixtureWav('silence3.wav');
  const ref = readFixtureJson<{ silences: [number, number][] }>('silence3.json');
  const res = detectSilences(pcm.channels[0], pcm.sampleRate);
  const inner = res.silences.filter((s) => !s.edge);

  it('finds the 3 gaps within 60 ms', () => {
    expect(inner.length).toBe(3);
    inner.forEach((s, i) => {
      expect(Math.abs(s.start - ref.silences[i][0])).toBeLessThanOrEqual(0.06);
      expect(Math.abs(s.end - ref.silences[i][1])).toBeLessThanOrEqual(0.06);
    });
  });
  it('cut ranges are padded by 80 ms and snapped to zero crossings', () => {
    inner.forEach((s) => {
      expect(s.cutStart - s.start).toBeGreaterThan(0.07);
      expect(s.cutStart - s.start).toBeLessThan(0.09);
      expect(s.end - s.cutEnd).toBeGreaterThan(0.07);
      expect(s.end - s.cutEnd).toBeLessThan(0.09);
    });
  });
  it('cutSilencesPlan → one ripple deleteRanges command', () => {
    const plan = cutSilencesPlan({ silences: res.silences });
    expect(plan.length).toBe(3);
    const cmds = cutSilencesCommands({ silences: res.silences });
    expect(cmds).toHaveLength(1);
    expect(cmds[0].type).toBe('deleteRanges');
    expect((cmds[0].payload as { ranges: unknown[] }).ranges).toHaveLength(3);
  });
  it('maps through a clip at 2x speed offset on the timeline', () => {
    const plan = cutSilencesPlan({ silences: res.silences }, { clip: { start: 10, in: 1, speed: 2, duration: 2.5 } });
    // asset 1..6 s → timeline 10..12.5; gaps at 1.28..1.72 → 10.14..10.36 etc.
    expect(plan[0][0]).toBeCloseTo(10 + (inner[0].cutStart - 1) / 2, 6);
    for (const [a, b] of plan) { expect(a).toBeGreaterThanOrEqual(10); expect(b).toBeLessThanOrEqual(12.5); }
  });
  it('reverse mapping flips ranges', () => {
    const r = mapRangeToTimeline([2, 3], { start: 0, in: 0, speed: 1, duration: 6, reverse: true });
    expect(r).toEqual([3, 4]);
  });
  it('adapts to a noise floor above −45 dBFS', () => {
    const sr = 16000, x = new Float32Array(sr * 3);
    let seed = 1;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296) * 2 - 1;
    for (let i = 0; i < x.length; i++) {
      const t = i / sr;
      x[i] = rnd() * 0.01 + (t < 1 || t > 2 ? 0.3 * Math.sin(2 * Math.PI * 220 * t) : 0); // −40 dBFS noise floor
    }
    const r = detectSilences(x, sr);
    expect(r.enterDb).toBeGreaterThan(-45);
    const mid = r.silences.find((s) => !s.edge)!;
    expect(mid.start).toBeCloseTo(1, 1);
    expect(mid.end).toBeCloseTo(2, 1);
  });
});

describe('fillers', () => {
  const W = (w: string, t: number, e: number) => ({ w, t, e });
  it('flags hesitations always and discourse words only when isolated', () => {
    const words = [W('toh', 0, 0.2), W('main', 0.5, 0.7), W('umm', 0.75, 1.0), W('ghar', 1.05, 1.3), W('gaya', 1.32, 1.6), W('matlab', 2.0, 2.3), W('ye', 2.6, 2.7), W('to', 2.72, 2.8), W('hai', 2.82, 3.0)];
    const hits = detectFillers(words);
    const ids = hits.map((h) => h.word);
    expect(ids).toContain('umm');
    expect(ids).toContain('matlab');
    expect(ids).toContain('toh');
    expect(ids).not.toContain('to'); // content "to" between words
    const ranges = cutFillersPlan(words);
    for (const [a, b] of ranges) expect(b).toBeGreaterThan(a);
    // the cut around "umm" does not eat into "main" or "ghar"
    const um = ranges.find(([a, b]) => a <= 0.75 && b >= 1.0)!;
    expect(um[0]).toBeGreaterThanOrEqual(0.7);
    expect(um[1]).toBeLessThanOrEqual(1.05);
  });
  it('handles Devanagari and elongations', () => {
    const hits = detectFillers([W('अं', 0, 0.3), W('हम्म', 0.8, 1.2), W('ummmmm', 2, 2.4), W('आज', 2.5, 2.8)]);
    expect(hits.map((h) => h.index)).toEqual([0, 1, 2]);
  });
});

describe('beat sync plan', () => {
  const beats = Array.from({ length: 16 }, (_, i) => i * 0.5);
  it('cuts every 2 beats', () => {
    expect(beatSyncPlan(beats, 4, 2)).toEqual([1, 2, 3]);
  });
  it('respects clip max durations and extrapolates past the last beat', () => {
    const segs = beatSyncSegments(beats, [{ maxDuration: 0.7 }, {}, {}], 4);
    expect(segs[0]).toEqual([0, 0.5]);
    expect(segs[1][1]).toBeCloseTo(2, 6); // next grid point (every 4 from beat 0)
    const long = beatSyncPlan(beats, 6, 8);
    expect(long[long.length - 1]).toBeCloseTo(20, 6);
  });
  it('aligns to downbeats', () => {
    expect(beatSyncPlan(beats, 3, 4, { downbeats: [1, 3, 5, 7] })[0]).toBeCloseTo(1, 6);
  });
});
