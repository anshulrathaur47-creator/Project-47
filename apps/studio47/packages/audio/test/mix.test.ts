import { describe, expect, it } from 'vitest';
import { planMix, renderPlanPcm, classifyTracks, speechActivity, duckEnvelope, applyDucking, canDuck, envelopeAt, fadeEnvelope, simplifyEnvelope, multiplyEnvelopes, AUTO_FADE, defaultCues, SFX_TRACK_ID, voiceSourceTime, panGainsMono } from '../src/index.ts';
import type { PcmAudio } from '../src/types.ts';
import { makeProject, addAsset, addTrack } from './project.ts';
import { sine, rmsDb } from './helpers.ts';

const SR = 8000;
const dc = (dur: number, v = 0.5): PcmAudio => ({ sampleRate: SR, channels: [new Float32Array(Math.round(dur * SR)).fill(v)] });
const ramp = (dur: number): PcmAudio => { const n = Math.round(dur * SR), x = new Float32Array(n); for (let i = 0; i < n; i++) x[i] = i / SR; return { sampleRate: SR, channels: [x] }; };

describe('envelopes', () => {
  it('interpolates, clamps and multiplies', () => {
    const e: [number, number][] = [[0, 0], [1, 1], [2, 1]];
    expect(envelopeAt(e, -1)).toBe(0);
    expect(envelopeAt(e, 0.25)).toBeCloseTo(0.25);
    expect(envelopeAt(e, 5)).toBe(1);
    expect(envelopeAt([], 3)).toBe(1);
    const m = multiplyEnvelopes([e, [[0, 0.5]]], 0, 2);
    expect(envelopeAt(m, 0.5)).toBeCloseTo(0.25);
    expect(simplifyEnvelope([[0, 0], [0.5, 0.5], [1, 1]])).toEqual([[0, 0], [1, 1]]);
  });
  it('scales fades down on short clips', () => {
    const f = fadeEnvelope({ start: 0, end: 0.04, fadeIn: 0.03, fadeOut: 0.03 });
    expect(envelopeAt(f, 0.02)).toBeCloseTo(1, 5);
    expect(envelopeAt(f, 0)).toBe(0);
    expect(envelopeAt(f, 0.04)).toBe(0);
  });
});

describe('planMix', () => {
  it('adds 30 ms fades at cuts only (not at an untrimmed file start/end)', () => {
    const p = makeProject();
    addAsset(p, 'a', 4);
    addTrack(p, 't1', 'Audio', [{ assetId: 'a', start: 0, duration: 4, in: 0 }, { assetId: 'a', start: 4, duration: 2, in: 1 }]);
    const plan = planMix(p);
    const [v0, v1] = plan.voices;
    expect(envelopeAt(v0.envelope, 0)).toBe(1);          // file start: no fade
    expect(envelopeAt(v0.envelope, 4)).toBe(0);          // butts against the next clip: fade out
    expect(envelopeAt(v0.envelope, 4 - AUTO_FADE / 2)).toBeCloseTo(0.5, 5);
    expect(envelopeAt(v1.envelope, 4)).toBe(0);          // trimmed in-point: fade in
    expect(envelopeAt(v1.envelope, 4 + AUTO_FADE)).toBeCloseTo(1, 6);
    expect(envelopeAt(v1.envelope, 6)).toBe(0);          // trimmed out-point (src 3 < 4)
  });

  it('maps speed and reverse to source time', () => {
    const p = makeProject();
    addAsset(p, 'a', 10);
    addTrack(p, 't1', 'Audio', [{ assetId: 'a', start: 1, duration: 2, in: 2, speed: 2 }, { assetId: 'a', start: 3, duration: 2, in: 4, speed: 1, reverse: true }]);
    const [f, r] = planMix(p, { autoFade: 0 }).voices;
    expect(voiceSourceTime(f, 1)).toBe(2);
    expect(voiceSourceTime(f, 2)).toBe(4);
    expect(voiceSourceTime(r, 3)).toBe(6);  // reversed: starts at the source out-point
    expect(voiceSourceTime(r, 5)).toBe(4);
    // PCM render reads a ramp (value = source seconds)
    const out = renderPlanPcm(planMix(p, { autoFade: 0 }), { a: ramp(10) }, { sampleRate: SR, channels: 1 }).mix.channels[0];
    expect(out[Math.round(1.5 * SR)]).toBeCloseTo(3, 2);
    expect(out[Math.round(3.5 * SR)]).toBeCloseTo(5.5, 2);
    expect(out[Math.round(4.5 * SR)]).toBeCloseTo(4.5, 2);
  });

  it('equal-power crossfade under a video transition, using source handles', () => {
    const p = makeProject();
    addAsset(p, 'a', 10); addAsset(p, 'b', 10);
    const t = addTrack(p, 't1', 'Audio', [{ assetId: 'a', start: 0, duration: 3, in: 1 }, { assetId: 'b', start: 3, duration: 3, in: 2 }]);
    t.clips[1].transitionIn = { transitionId: 'whip', duration: 0.4, params: {}, sfx: 'none' };
    const [A, B] = planMix(p).voices;
    expect(A.end).toBeCloseTo(3.2, 9);
    expect(B.start).toBeCloseTo(2.8, 9);
    expect(voiceSourceTime(B, 2.8)).toBeCloseTo(1.8, 9);
    for (const x of [2.85, 3, 3.1]) {
      const ga = envelopeAt(A.envelope, x), gb = envelopeAt(B.envelope, x);
      expect(ga * ga + gb * gb).toBeCloseTo(1, 2); // constant power
    }
    // no handle before b's in-point → plain cut fades
    t.clips[1] = { ...t.clips[1], in: 0 } as typeof t.clips[1];
    const [A2, B2] = planMix(p).voices;
    expect(B2.start).toBe(3);
    expect(A2.end).toBeCloseTo(3.2, 9);
    expect(envelopeAt(B2.envelope, 3)).toBe(0);
  });

  it('keyframed clip gain and track gain', () => {
    const p = makeProject();
    addAsset(p, 'a', 4);
    addTrack(p, 't1', 'Audio', [{ assetId: 'a', start: 0, duration: 4, gainDb: { kf: [{ t: 0, v: 0, ease: 'linear' }, { t: 2, v: -20, ease: 'linear' }] } }], { gainDb: -6 });
    const out = renderPlanPcm(planMix(p), { a: dc(4, 0.5) }, { sampleRate: SR, channels: 1 }).mix.channels[0];
    const db = (i: number) => 20 * Math.log10(out[i] / 0.5);
    expect(db(Math.round(0.5 * SR))).toBeCloseTo(-11, 1);  // −5 dB clip + −6 dB track
    expect(db(Math.round(1 * SR))).toBeCloseTo(-16, 1);   // −10 dB clip + −6 dB track (dB-linear keyframes)
    expect(db(Math.round(3 * SR))).toBeCloseTo(-26, 1);
  });

  it('mute and solo', () => {
    const p = makeProject();
    addAsset(p, 'a', 2); addAsset(p, 'b', 2);
    addTrack(p, 't1', 'A', [{ assetId: 'a', duration: 2 }]);
    addTrack(p, 't2', 'B', [{ assetId: 'b', duration: 2 }], { solo: true });
    expect(planMix(p).voices.map((v) => v.trackId)).toEqual(['t2']);
    expect(planMix(p, { includeInaudible: true }).voices).toHaveLength(2);
    p.tracks[1].solo = false; p.tracks[1].muted = true;
    expect(planMix(p).voices.map((v) => v.trackId)).toEqual(['t1']);
  });

  it('SFX cues play on the SFX track with their gain', () => {
    const p = makeProject();
    const plan = planMix(p, { cues: [{ t: 0.5, sfxId: 'pop', gain: 0.25 }], sfxDurations: { pop: 0.2 } });
    expect(plan.voices).toHaveLength(1);
    expect(plan.voices[0].trackId).toBe(SFX_TRACK_ID);
    expect(plan.range[1]).toBeCloseTo(0.7);
    const out = renderPlanPcm(plan, { 'sfx:pop': dc(0.2, 1) }, { sampleRate: SR, channels: 2 }).mix;
    expect(out.channels[0][Math.round(0.6 * SR)]).toBeCloseTo(0.25, 5);
    expect(out.channels[1][Math.round(0.6 * SR)]).toBeCloseTo(0.25, 5);
    expect(out.channels[0][Math.round(0.4 * SR)]).toBe(0);
  });

  it('defaultCues maps auto transition SFX', () => {
    const p = makeProject();
    addAsset(p, 'v', 10, { kind: 'video' });
    const t = addTrack(p, 'main', 'Main', [{ assetId: 'v', start: 0, duration: 2 }, { assetId: 'v', start: 2, duration: 2, in: 3 }], {});
    t.kind = 'video';
    t.clips[1].transitionIn = { transitionId: 'zoom-through', duration: 0.5, params: {}, sfx: 'auto' };
    const cues = defaultCues(p);
    expect(cues.map((c) => c.sfxId)).toEqual(['whoosh-deep', 'boom']);
    expect(cues[0].t).toBeCloseTo(1.75);
  });

  it('pans mono sources with the equal-power law', () => {
    const [l, r] = panGainsMono(0.5);
    expect(l * l + r * r).toBeCloseTo(1, 6);
    expect(r).toBeGreaterThan(l);
  });
});

describe('ducking', () => {
  function duckProject(): ReturnType<typeof makeProject> {
    const p = makeProject();
    addAsset(p, 'music', 6);
    addAsset(p, 'vo', 6);
    addTrack(p, 'tm', 'Music', [{ assetId: 'music', duration: 6 }]);
    addTrack(p, 'tv', 'VO', [{ assetId: 'vo', duration: 6 }]);
    return p;
  }

  it('classifies tracks by name and by analysis', () => {
    const p = duckProject();
    expect(classifyTracks(p)).toEqual({ tm: 'music', tv: 'speech' });
    p.tracks[0].name = 'A1'; p.tracks[1].name = 'A2';
    p.analysis.music = { bpm: 120, beats: [0, 0.5] };
    p.analysis.vo = { words: [{ w: 'namaste', t: 1, e: 1.5 }] };
    expect(classifyTracks(p)).toEqual({ tm: 'music', tv: 'speech' });
  });

  it('lowers music 12 ±1 dB during speech (ASR words sidechain, 80/300 ms ramps)', () => {
    const p = duckProject();
    p.analysis.vo = { words: [{ w: 'ek', t: 2, e: 2.4 }, { w: 'do', t: 2.5, e: 3 }, { w: 'teen', t: 3.05, e: 3.5 }] };
    let plan = planMix(p, { roles: classifyTracks(p) });
    expect(canDuck(plan)).toBe(true);
    const speech = speechActivity(p, plan, () => undefined);
    expect(speech).toEqual([[2, 3.5]]);
    plan = applyDucking(plan, duckEnvelope(speech), speech);
    // VO is digital silence here, so the mix is the music alone
    const music = sine(440, 6, SR, 0.5);
    const out = renderPlanPcm(plan, { music: { sampleRate: SR, channels: [music] }, vo: dc(6, 0) }, { sampleRate: SR, channels: 1 }).mix.channels[0];
    const before = rmsDb(out, SR, 0.5, 1.5), during = rmsDb(out, SR, 2.1, 3.4), after = rmsDb(out, SR, 4.5, 5.5);
    expect(during - before).toBeGreaterThan(-13);
    expect(during - before).toBeLessThan(-11);
    expect(Math.abs(after - before)).toBeLessThan(0.1);
    // ramps: fully ducked at speech start (look-ahead attack), back up 300 ms after speech ends
    const env = plan.duck;
    expect(20 * Math.log10(envelopeAt(env, 2))).toBeCloseTo(-12, 1);
    expect(20 * Math.log10(envelopeAt(env, 1.92))).toBeCloseTo(0, 1);
    expect(20 * Math.log10(envelopeAt(env, 3.65))).toBeCloseTo(-6, 1);
    expect(20 * Math.log10(envelopeAt(env, 3.8))).toBeCloseTo(0, 1);
  });

  it('falls back to an RMS VAD of the speech audio', () => {
    const p = duckProject();
    const vo = new Float32Array(6 * SR);
    vo.set(sine(180, 1.5, SR, 0.4), 2 * SR);
    let plan = planMix(p, { roles: classifyTracks(p) });
    const speech = speechActivity(p, plan, (id) => (id === 'vo' ? { sampleRate: SR, channels: [vo] } : undefined));
    expect(speech).toHaveLength(1);
    expect(speech[0][0]).toBeCloseTo(2, 1);
    expect(speech[0][1]).toBeCloseTo(3.5, 1);
    plan = applyDucking(plan, duckEnvelope(speech), speech);
    const { stems } = renderPlanPcm(plan, { music: { sampleRate: SR, channels: [sine(440, 6, SR, 0.5)] }, vo: { sampleRate: SR, channels: [vo] } }, { sampleRate: SR, channels: 1, stems: true });
    const m = stems!.tm.channels[0];
    expect(rmsDb(m, SR, 2.2, 3.3) - rmsDb(m, SR, 0.5, 1.5)).toBeCloseTo(-12, 0);
  });
});
