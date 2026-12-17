// Scene list, chapters, music sections and the SFX cue list for the whole film.
import { T, SFX, fx, MUSIC } from './common.js';
import { hook, features, title, agenda, myth, fourWays, workflow } from './scenesA.js';
import { setup, project, skills, studio } from './scenesB.js';
import { step1Card, rawFootage, proTip, prompt1, work, premiere, step2Card, fpsScene, fourFeatures, prompt2, liveStudio, audioWhy, step3Card, sfxOptions, placement, skillHack, step4Card, render, mistakes, outro } from './scenesC.js';

export const DURATION = T.vo_end + 12;
export const SCENES = [
  hook, features, title, agenda, myth, fourWays, workflow,
  setup, project, skills, studio,
  step1Card, rawFootage, proTip, prompt1, work, premiere,
  step2Card, fpsScene, fourFeatures, prompt2, liveStudio,
  audioWhy, step3Card, sfxOptions, placement, skillHack,
  step4Card, render, mistakes, outro,
];
// sanity: scenes must tile the timeline
for (let i = 1; i < SCENES.length; i++) if (Math.abs(SCENES[i].a - SCENES[i - 1].b) > 1e-6) throw new Error(`scene ${i} starts at ${SCENES[i].a}, previous ends ${SCENES[i - 1].b}`);
SCENES[SCENES.length - 1].b = DURATION;

export const CHAPTERS = [
  { a: T.myth, b: T.setup, num: '01', label: '4 REAL TARIKE' },
  { a: T.setup, b: T.s1, num: '02', label: 'SETUP' },
  { a: T.maan, b: T.s2, num: '03', label: 'STEP 1 · SAFAI' },
  { a: T.remo, b: T.aud, num: '04', label: 'STEP 2 · MOTION GRAPHICS' },
  { a: T.opt, b: T.s4, num: '05', label: 'STEP 3 · AUDIO + SKILL' },
  { a: T.render_cmd - 1.2, b: T.outro, num: '06', label: 'STEP 4 · RENDER + MISTAKES' },
];

// a whoosh on every scene change, picked by transition type
const TR_SFX = { slide: 'whoosh-fast', up: 'swoosh-reverse', zoom: 'whoosh-deep', wipe: 'whip-pan', fade: 'whoosh-soft' };
SCENES.forEach((s, i) => { if (i && s.tr && s.tr.type !== 'cut') fx(s.a - 0.12, TR_SFX[s.tr.type] || 'whoosh-soft', 0.42, (i % 2 ? 0.25 : -0.25)); });

MUSIC.push(
  { a: 0, b: T.h_badal, prog: 'intro', drums: 0 },
  { a: T.h_badal, b: T.hello, prog: 'intro' },
  { a: T.hello, b: T.setup, prog: 'cards' },
  { a: T.setup, b: T.s1, prog: 'setup' },
  { a: T.s1, b: T.s2, prog: 'step' },
  { a: T.s2, b: T.aud, prog: 'cards' },
  { a: T.aud, b: T.s4, prog: 'setup' },
  { a: T.s4, b: T.outro, prog: 'warn' },
  { a: T.outro, b: DURATION, prog: 'outro' },
);
export { SFX, MUSIC };
