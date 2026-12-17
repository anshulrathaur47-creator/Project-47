import * as THREE from "three";
import { useMemo } from "react";
import { ThreeCanvas } from "@remotion/three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { HLook, HPose, Human, MLook, MPose, Monkey, WPose, Wolf, barkTex, clamp, dirtTex, hRest, lerp, mRest, mat, plainMat, rng, seg, useGrass, useLeaves, wRest } from "./Real";
import { Blob, Cam, CameraRig, Grade, OutdoorLight, Overlay, Sub, V, add, faceCam, gradeFilter, headOf, layerTransform, lerp3, rotY, yawTo } from "./Stage";
import { BPose, Bear, Bush, bRest } from "./Bear";
import { EPose, Elephant, eRest } from "./ElephantAnt";
import { Held } from "./Axe";
import { GPose, MOTHER, RifleHeld, SHERKHAN, Tiger, TigerLook, gRest } from "./Tiger";

// "Sherkhan Asli Villain Nahi Tha": the jungle calls the tiger cruel (sepia), ◀◀ his childhood (memory), hunters take his mother (slowmo),
// his fear of the future (vision), and the moral at sunset with Mowgli beside him (golden).
export const DURATION = 2540;
const FPS = 30;
const END = DURATION / FPS;

const SUBS: Sub[] = [
  [0.0, 2.62, "शेरखान को पूरे जंगल ने ज़ालिम कहा,"],
  [2.7, 6.08, "क्योंकि वो एक छोटे से इंसान के बच्चे मोगली के पीछे पड़ा था।"],
  [6.1, 9.45, "लेकिन उसकी नफ़रत के पीछे एक ऐसा दर्द छुपा था"],
  [9.5, 11.28, "जो किसी को दिखा ही नहीं।"],
  [11.3, 14.38, "जंगल के सारे जानवर मोगली को प्यार से पालते थे,"],
  [14.4, 18.0, "बस शेरखान उसे देखते ही गुस्से में आ जाता था।"],
  [18.1, 21.0, "सब कहते थे, ये इतना बेरहम कैसे है?"],
  [21.05, 23.0, "एक मासूम बच्चे को भी नहीं छोड़ता।"],
  [23.1, 25.6, "बहुत साल पहले जब शेरखान छोटा था,"],
  [25.62, 28.42, "तब उसकी माँ उसे पूरे जंगल में घुमाती थी।"],
  [28.44, 30.94, "एक दिन कुछ इंसान उस जंगल में आए।"],
  [30.96, 33.96, "उनके हाथों में कुल्हाड़ियाँ थीं और बंदूकें थीं।"],
  [33.98, 36.64, "देखते ही देखते उन्होंने पेड़ काट डाले,"],
  [36.66, 38.28, "जानवरों का शिकार किया,"],
  [38.3, 42.2, "और उसी शिकार में शेरखान की माँ भी मारी गई।"],
  [44.14, 47.46, "तभी से उसके दिल में डर बैठ गया।"],
  [47.48, 49.92, "उसने सोचा, आज मोगली बच्चा है,"],
  [49.94, 52.24, "वो कल बड़ा होकर शिकारी ही बनेगा।"],
  [52.26, 53.62, "और जब वो बड़ा होगा,"],
  [53.64, 56.02, "तो फिर इसी जंगल पर कुल्हाड़ी चलेगी,"],
  [56.04, 57.64, "फिर किसी की माँ मारी जाएगी।"],
  [57.66, 61.78, "इसीलिए वो मोगली से नहीं, उस आने वाले कल से लड़ रहा था।"],
  [61.8, 64.4, "वो जंगल के बाकी जानवरों को"],
  [64.42, 67.2, "उसी दर्द से बचाना चाहता था जो उसने खुद झेला था।"],
  [67.3, 70.95, "पर किसी ने उससे कभी पूछा ही नहीं कि वो ऐसा क्यों करता है।"],
  [71.0, 73.16, "सब ने बस उसे बुरा मान लिया।"],
  [73.18, 74.32, "याद रखना,"],
  [74.34, 76.82, "हर गुस्से के पीछे एक कहानी होती है।"],
  [76.84, 78.72, "किसी को बुरा कहने से पहले,"],
  [78.74, 81.6, "उसका दर्द ज़रूर समझो।"],
];

// shot starts (s), from the Whisper word times
const T = {
  chase: 2.7, face: 6.1, dard: 8.6, love: 11.3, bush: 14.4, gussa: 16.9, say: 18.16, masoom: 21.12,
  rewind: 23.14, memory: 24.1, maa: 26.38, humans: 28.44, tools: 30.96, bandook: 32.7, chop: 33.98, fall1: 35.75,
  hunt: 36.66, shot1: 37.56, mom: 38.3, shot2: 40.05, grief: 41.28, dil: 44.14, dilSign: 46.2, now: 46.9,
  socha: 47.48, vision: 49.94, morph: 51.0, chop2: 52.26, fall2: 55.15, maaMari: 56.04, shot3: 56.95,
  kal: 57.66, protect: 61.8, ask: 67.0, bura: 71.06, moral: 73.18, kahani: 75.96, samjho: 76.84, end: END,
};

type Mode = "sepia" | "rewind" | "memory" | "hunt" | "grief" | "now" | "vision" | "moral";
const modeAt = (t: number): Mode => t < T.rewind ? "sepia" : t < T.memory ? "rewind" : t < T.humans ? "memory" : t < T.grief ? "hunt"
  : t < T.now ? "grief" : t < T.vision ? "now" : t < T.kal ? "vision" : t < T.moral ? "now" : "moral";
const gradeAt = (m: Mode): Grade => m === "sepia" || m === "rewind" ? "sepia" : m === "memory" ? "memory" : m === "hunt" || m === "vision" ? "slowmo"
  : m === "grief" ? "night" : m === "moral" ? "golden" : "normal";

// ------------------------------------------------------------------ cast (all our own designs)
export const MOWGLI: HLook = { skin: "#9a5e36", hair: "#120a06", hairStyle: "kid", top: "#9a5e36", topStyle: "shirt", bottom: "#5e6a2a", bottomStyle: "shorts", worn: 0.5 };
const MOWGLI_MAN: HLook = { skin: "#9a5e36", hair: "#120a06", hairStyle: "short", top: "#6a5a3a", topStyle: "shirt", bottom: "#3e3424", bottomStyle: "pants", stubble: "#1a100a", moustache: "#120a06", cap: "#4a3a24", chappal: "plain" };
const HUNTERS: HLook[] = [
  { skin: "#c08a62", hair: "#2a1a10", hairStyle: "short", top: "#7a6a44", topStyle: "shirt", bottom: "#4a3e2a", bottomStyle: "pants", moustache: "#2a1a10", cap: "#5a4a2a", chappal: "plain" },
  { skin: "#8a5634", hair: "#120a06", hairStyle: "short", top: "#3a3a44", topStyle: "kurta", bottom: "#d8d0bc", bottomStyle: "dhoti", beard: "#1a120c", turban: "#7a2020", chappal: "plain" },
  { skin: "#a06a44", hair: "#1a120c", hairStyle: "short", top: "#4a5a3a", topStyle: "shirt", bottom: "#3a3a30", bottomStyle: "pants", stubble: "#1a120c", chappal: "plain" },
];
const RHESUS: MLook = { fur: "#b4723e", furLow: "#9c5e32", chest: "#e2c49a", face: "#d48a7a" };
const KID_S = 0.62;

// ------------------------------------------------------------------ actors
type TA = { pos: V; yaw: number; p: GPose; s: number; look?: TigerLook; cub?: boolean; ghost?: number };
type HA = { pos: V; yaw: number; p: HPose; look: HLook; s: number };
type WA = { pos: V; yaw: number; p: WPose };
type BA = { pos: V; yaw: number; p: BPose; s: number; cub?: boolean };
type EA = { pos: V; yaw: number; p: EPose; s: number };
type MA = { pos: V; yaw: number; p: MPose; s: number; pitch?: number };
type HeartA = { pos: V; s: number; crack: number; o: number; yaw: number };
type Stage = { cam: Cam; light: string; tigers: TA[]; humans: HA[]; wolves: WA[]; bears: BA[]; elephants: EA[]; monkeys: MA[]; hearts: HeartA[];
  chop1: number; chop2: number; birds: number; rain: number; love: number };
const empty = (cam: Cam, light: string): Stage => ({ cam, light, tigers: [], humans: [], wolves: [], bears: [], elephants: [], monkeys: [], hearts: [], chop1: 0, chop2: 0, birds: 0, rain: 0, love: 0 });

/** world position of a tiger's eyes */
const tHead = (a: TA): V => {
  const p = a.p, s = a.s * (a.cub ? 1.12 : 1), low = Math.max(p.lie, p.fall);
  if (p.fall > 0.5) return add(a.pos, rotY([-0.35 * s, 0.32 * s, 0.85 * s], a.yaw));
  const bodyY = lerp(lerp(0.8 - p.crouch * 0.22, 0.34, low), 0.5, p.sit * (1 - low)), pitch = -0.55 * p.sit * (1 - low);
  const oy = 0.33 - p.crouch * 0.08, oz = 0.8 + p.crouch * 0.03;
  const y = oy * Math.cos(pitch) - oz * Math.sin(pitch), z = oy * Math.sin(pitch) + oz * Math.cos(pitch);
  return add(a.pos, rotY([0, (bodyY + y + 0.05) * s, (z + 0.12) * s], a.yaw));
};
const tCam = (a: TA, d: number, side = 0.25, up = 0.05, fov = 34, yawOff = 0): Cam => faceCam(tHead(a), a.yaw + yawOff, d, side, up, fov);
const flash = (t: number, t0: number) => (t >= t0 && t < t0 + 0.12 ? 1 - (t - t0) / 0.12 : 0);
const walkTo = (a: V, b: V, t: number, t0: number, t1: number): V => lerp3(a, b, clamp((t - t0) / (t1 - t0)));

// places
const BUSH_T: V = [4.8, 0, -4.0];                 // where Sherkhan watches from
const HIDE: V = [4.15, 0, -3.25];                  // the bush in front of him
const ROCK_TOP = 1.02, ROCK: V = [0, ROCK_TOP, -8.25];
const CHOP1: V = [6.0, 0, 8.6], CHOP2: V = [-2.9, 0, -1.7];
/** ground height on the rock ridge (matches the three icosahedrons in Jungle) */
const rockY = (x: number, z: number) => {
  const e = (cx: number, cz: number, rx: number, rz: number, y0: number, h: number) => { const q = 1 - ((x - cx) / rx) ** 2 - ((z - cz) / rz) ** 2; return q > 0 ? y0 + h * 0.96 * Math.sqrt(q) : 0; };
  return Math.max(0, e(ROCK[0], ROCK[2], 1.9, 1.5, 0.32, 0.72), e(ROCK[0] - 1.4, ROCK[2] + 0.4, 0.9, 0.8, 0.2, 0.5));
};

// --------------- the jungle animals around Mowgli
function friends(t: number, st: Stage, look: "love" | "watch" | "play" | "guard" | "leave", u = 0) {
  const toT = (from: V) => yawTo(from, BUSH_T);
  const w = wRest(), b = bRest(), e = eRest(), m = mRest();
  w.tail = 0.6; w.eyes = 1; b.eyes = 1; e.smile = 0.5; e.ears = 0.2 + 0.2 * Math.sin(t * 2); m.grin = 0.5; m.tail = 0.5;
  if (look === "love") {
    st.wolves.push({ pos: [-0.72, 0, 0.2], yaw: 0.5, p: { ...w, headYaw: 0.3 * Math.sin(t * 1.4), mouth: 0.25 } });
    st.bears.push({ pos: [1.05, 0, -0.45], yaw: -0.5, p: { ...b, headYaw: 0.25 * Math.sin(t * 1.1), headPitch: 0.1 }, s: 0.95 });
    st.elephants.push({ pos: [0.2, 0, -2.8], yaw: 0.1, p: { ...e, trunk: 0.4 + 0.3 * Math.sin(t * 1.5), smile: 0.7 }, s: 0.72 });
    st.monkeys.push({ pos: [0.55, 0, 0.75], yaw: -0.25, p: { ...m, armR: [-2.4, -0.4], grin: 0.8 }, s: 1.25 });
  } else if (look === "watch") {
    const shake = Math.sin(t * 7) * 0.35 * seg(t, T.say + 0.8, T.say + 1.2);
    st.wolves.push({ pos: [0.3, 0, -1.4], yaw: toT([0.3, 0, -1.4]), p: { ...w, ears: 0.6, tail: 0.15, mouth: 0 } });
    st.bears.push({ pos: [1.5, 0, 0.5], yaw: toT([1.5, 0, 0.5]), p: { ...b, headYaw: shake }, s: 0.95 });
    st.elephants.push({ pos: [-1.3, 0, -2.2], yaw: toT([-1.3, 0, -2.2]), p: { ...e, headYaw: shake * 0.8, ears: 0.8, smile: 0 }, s: 0.72 });
    st.monkeys.push({ pos: [-0.4, 0, 0.6], yaw: toT([-0.4, 0, 0.6]), p: { ...m, grin: 0, brow: 0.6, mouth: 0.4 }, s: 1.25 });
  } else if (look === "guard" || look === "leave") {
    // behind Sherkhan (who stands at z 1.2 facing +z); "leave": they turn away and walk off to -z
    const k = look === "leave" ? seg(u, 0.4, 1.6) : 0, go = look === "leave" ? Math.max(0, u - 1.2) * 0.9 : 0;
    const off = (pos: V): V => [pos[0], 0, pos[2] - go];
    const wl = { ...w, walk: look === "leave" && u > 1.2 ? 1 : 0, phase: t * 6, tail: look === "leave" ? 0.1 : 0.5 };
    st.wolves.push({ pos: off([-1.0, 0, 0.15]), yaw: lerp(0.15, Math.PI, k), p: wl });
    st.bears.push({ pos: off([0.9, 0, 0.0]), yaw: lerp(-0.15, Math.PI, k), p: { ...bRest(), walk: wl.walk, phase: t * 5 }, s: 0.55, cub: true });
    st.bears.push({ pos: off([1.45, 0, -0.5]), yaw: lerp(-0.3, Math.PI, k), p: { ...bRest(), walk: wl.walk, phase: t * 5 + 1, headPitch: 0.1 }, s: 0.5, cub: true });
    st.elephants.push({ pos: off([0.1, 0, -2.6]), yaw: lerp(0.05, Math.PI, k), p: { ...e, walk: wl.walk, phase: t * 3, smile: 0.1 }, s: 0.72 });
    st.monkeys.push({ pos: off([-0.45, 0, -0.55]), yaw: lerp(0.1, Math.PI, k), p: { ...m, grin: 0.2 }, s: 1.25 });
  }
}

// ------------------------------------------------------------------ the shots
function stageAt(t: number): Stage {
  // ---- A: the "cruel" tiger roars (sepia)
  if (t < T.chase) {
    const k = seg(t, 0, T.chase), p = gRest(); const roar = seg(t, 0.9, 1.3) * (1 - seg(t, 2.15, 2.6));
    p.mouth = roar; p.brow = 0.6 + 0.4 * roar; p.ears = 0.7 * roar; p.headPitch = -0.12 * roar; p.tail = 0.6; p.eyes = 0.85;
    const tg: TA = { pos: [0, 0, 0], yaw: 0.25, p, s: 1 };
    const st = empty({ pos: lerp3([0.85, 0.42, 3.3], [0.7, 0.5, 2.55], k), target: [0.2, 1.1, 0.9], fov: 40 }, "day"); st.tigers.push(tg); return st;
  }
  // ---- B: Mowgli runs, the tiger stalks behind
  if (t < T.face) {
    const mpos = walkTo([-3.0, 0, -3.6], [1.5, 0, 2.5], t, T.chase, T.face), mp = hRest();
    mp.walk = 1; mp.phase = t * 13; mp.mouth = 0.5; mp.brow = -0.6; mp.smile = 0; mp.headYaw = 0.6 * seg(t, 4.0, 4.4) * (1 - seg(t, 4.9, 5.3)); mp.armL = [-0.9, -0.15]; mp.armR = [-0.9, 0.15];
    const tpos = walkTo([-6.6, 0, -7.2], [-2.0, 0, -1.2], t, T.chase, T.face + 0.4), tp = gRest();
    tp.walk = 1; tp.phase = t * 5.5; tp.crouch = 0.55; tp.brow = 1; tp.ears = 0.5; tp.mouth = 0.25; tp.tail = 0.4;
    const st = empty({ pos: [4.6, 1.55, 4.6], target: lerp3([-2.2, 0.7, -2.6], [-0.4, 0.7, 0.4], seg(t, T.chase, T.face)), fov: 46 }, "day");
    st.humans.push({ pos: mpos, yaw: yawTo([-3.0, 0, -3.6], [1.5, 0, 2.5]), p: mp, look: MOWGLI, s: KID_S });
    st.tigers.push({ pos: tpos, yaw: yawTo([-6.6, 0, -7.2], [-2.0, 0, -1.2]), p: tp, s: 1 }); return st;
  }
  // ---- C: close on his eyes; the hidden pain (a cracked heart, faint)
  if (t < T.love) {
    const p = gRest(); const k = seg(t, T.dard - 0.3, T.dard + 0.8);
    p.brow = lerp(0.7, -0.5, k); p.eyes = lerp(0.8, 0.7, k); p.headYaw = -0.1 + 0.05 * Math.sin(t); p.tail = 0.3;
    const tg: TA = { pos: [0, 0, 0], yaw: 0.35, p, s: 1 };
    const st = empty(tCam(tg, lerp(1.7, 1.15, seg(t, T.face, T.love)), 0.18, 0.0, 34), "day"); st.tigers.push(tg);
    const hk = seg(t, T.dard, T.dard + 0.7);
    if (hk > 0) st.hearts.push({ pos: add(tHead(tg), rotY([0.1, -0.2, 0.3], tg.yaw)), s: 0.06 * hk, crack: seg(t, 9.3, 10.2), o: 0.75 * hk, yaw: tg.yaw });
    return st;
  }
  // ---- D: the animals raise Mowgli with love
  if (t < T.bush) {
    const mp = hRest(); mp.smile = 0.9; mp.armL = [-0.3, -0.75]; mp.elbowL = -0.5; mp.armR = [-0.4, 0.5]; mp.headYaw = 0.25 * Math.sin(t * 1.6); mp.headRoll = 0.08 * Math.sin(t * 2.2);
    const st = empty({ pos: lerp3([0.5, 1.15, 4.8], [0.4, 1.05, 4.0], seg(t, T.love, T.bush)), target: [0.05, 0.75, -0.5], fov: 46 }, "day");
    st.humans.push({ pos: [0, Math.abs(Math.sin(t * 4.5)) * 0.05, 0], yaw: 0.1, p: mp, look: MOWGLI, s: KID_S });
    friends(t, st, "love"); st.love = seg(t, 13.0, 13.6); return st;
  }
  // ---- E: Sherkhan in the bushes; anger at the sight of him
  if (t < T.say) {
    const p = gRest(); const g = seg(t, T.gussa - 0.2, T.gussa + 0.3);
    p.crouch = 0.6; p.brow = lerp(0.5, 1, g); p.mouth = 0.75 * g; p.ears = lerp(0.3, 1, g); p.eyes = lerp(0.95, 0.75, g); p.tail = 0.5 + 0.2 * Math.sin(t * 3);
    const tg: TA = { pos: BUSH_T, yaw: yawTo(BUSH_T, [0, 0, 0]), p, s: 1 };
    const st = empty(tCam(tg, lerp(2.3, 1.7, seg(t, T.bush, T.say)), 0.95, 0.12, 36), "day"); st.tigers.push(tg); return st;
  }
  // ---- F: "how can he be so cruel?" the animals stare; Mowgli hides behind the bear
  if (t < T.rewind) {
    const mp = hRest(); mp.brow = -0.8; mp.smile = 0; mp.mouth = 0.35; mp.armL = [-0.6, -0.2]; mp.armR = [-0.7, 0.2]; mp.elbowL = mp.elbowR = -1.6;
    const mpos: V = lerp3([0.3, 0, 0.55], [0.84, 0, 0.16], seg(t, T.masoom - 0.6, T.masoom));
    const myaw = yawTo(mpos, BUSH_T); mp.headYaw = 0;
    const st = empty({ pos: lerp3([5.8, 1.65, -1.75], [5.3, 1.5, -1.55], seg(t, T.say, T.masoom)), target: [0.4, 0.75, -0.4], fov: 48 }, "day");
    if (t >= T.masoom) { const h = headOf({ pos: mpos, yaw: myaw, p: mp, s: KID_S }); st.cam = { ...faceCam(h, myaw, 1.15, -0.25, 0.02, 36) }; }
    st.humans.push({ pos: mpos, yaw: myaw, p: mp, look: MOWGLI, s: KID_S });
    friends(t, st, "watch"); return st;
  }
  // ---- G: memory: the cub and his mother walk the jungle
  if (t < T.humans) {
    const u = t - T.memory, x = -5.0 + u * 0.85;
    const mp = gRest(); mp.walk = 1; mp.phase = t * 4.6; mp.tail = 0.5; mp.eyes = 0.95;
    const nuzzle = seg(t, T.maa - 0.3, T.maa + 0.4) * (1 - seg(t, 27.6, 28.2));
    mp.headYaw = 0.5 * nuzzle; mp.headPitch = 0.35 * nuzzle; mp.eyes = lerp(0.95, 0.5, nuzzle);
    const cp = gRest(); cp.walk = 1; cp.phase = t * 9; cp.tail = 0.8; cp.eyes = 1; cp.headPitch = -0.3 * nuzzle; cp.headYaw = -0.4 * nuzzle; cp.mouth = 0.3 * Math.max(0, Math.sin(t * 3));
    const mom: TA = { pos: [x, 0, 6.0], yaw: Math.PI / 2, p: mp, s: 1, look: MOTHER };
    const cub: TA = { pos: [x + 0.45, Math.abs(Math.sin(t * 9)) * 0.03, 6.75], yaw: Math.PI / 2 - 0.08, p: cp, s: 0.42, cub: true };
    const st = empty({ pos: [x + 0.9, 0.85, 10.4], target: [x + 0.4, 0.55, 6.2], fov: 38 }, "morn");
    st.tigers.push(mom, cub); return st;
  }
  // mother and cub stand still from here on
  const MOM_AT: V = [-1.0, 0, 6.0], CUB_AT: V = [-1.6, 0, 6.6];
  // ---- H, I, J, K, L: the hunters
  if (t < T.grief) {
    const hunters: HA[] = [];
    const hx = (k: number) => lerp(10.8, 5.2, seg(t, T.humans, T.chop)) + k * 0.6;
    for (let k = 0; k < 3; k++) {
      const p = hRest(); p.walk = t < T.chop ? 1 : 0; p.phase = t * 6 + k; p.brow = 0.6; p.anger = 0.5; p.smile = 0;
      if (k === 0) { p.handR = <RifleHeld flash={flash(t, T.shot1) + flash(t, T.shot2)} />; p.armR = [-0.55, -0.05]; p.elbowR = -1.1; }
      else { p.handR = <Held metal="iron" />; p.armR = [-0.3, -0.1]; p.elbowR = -0.5; }
      hunters.push({ pos: [hx(k), 0, 6.3 + k * 0.7], yaw: -Math.PI / 2, p, look: HUNTERS[k], s: 1 });
    }
    // J: hunter 2 chops the tree
    if (t >= T.chop) {
      const h = hunters[1]; h.pos = [CHOP1[0] - 0.75, 0, CHOP1[2] - 0.1]; h.yaw = Math.PI / 2;
      const sw = 0.5 + 0.5 * Math.sin((t - T.chop) * Math.PI * 2 * 1.1 + 1.6), stop = seg(t, T.fall1, T.fall1 + 0.2);
      h.p.armR = [lerp(lerp(-2.7, -0.6, sw), -0.4, stop), -0.05]; h.p.armL = [lerp(lerp(-2.6, -0.7, sw), -0.4, stop), 0.05]; h.p.elbowR = h.p.elbowL = -0.25; h.p.spine = 0.15 * sw;
      const g = hunters[2]; g.pos = [CHOP1[0] - 1.4, 0, CHOP1[2] + 1.1]; g.yaw = 2.2;
    }
    // K, L: hunter 1 aims and fires
    if (t >= T.hunt) {
      const h = hunters[0]; h.pos = [5.2, 0, 6.3]; h.yaw = -Math.PI / 2 + (t < T.mom ? 0.5 : 0.06);
      h.p.armR = [-1.5, 0.05]; h.p.elbowR = -0.45; h.p.armL = [-1.42, 0.32]; h.p.elbowL = -0.35; h.p.headPitch = 0.08; h.p.eyes = 0.7;
    }
    const mp = gRest(), cp = gRest(); mp.eyes = 1; mp.ears = t > T.humans + 0.8 ? 0.3 : 0; cp.eyes = 1; cp.brow = -0.3;
    const mom: TA = { pos: MOM_AT, yaw: Math.PI / 2 - 0.15, p: mp, s: 1, look: MOTHER }, cub: TA = { pos: CUB_AT, yaw: Math.PI / 2 - 0.2, p: cp, s: 0.42, cub: true };
    let cam: Cam;
    if (t < T.tools) cam = { pos: [CUB_AT[0] - 1.3, 0.42, CUB_AT[2] + 0.55], target: [7.0, 1.1, 6.6], fov: 34 };            // H: from the cub, low in the grass
    else if (t < T.chop) {                                                                                                      // I: axes, then the rifle
      const k = seg(t, t < T.bandook ? T.tools : T.bandook, t < T.bandook ? T.bandook : T.chop);
      if (t < T.bandook) { const x = hunters[1].pos[0]; cam = { pos: [x - lerp(2.5, 1.95, k), 0.6, 7.05], target: [x + 0.2, 0.95, 7.15], fov: 50 }; }
      else {
        // the rifle man stops and raises his gun; chest-up so his feet don't show
        const hu = hunters[0], h = hu.pos, a = seg(t, T.bandook, T.bandook + 0.55);
        hu.p.walk = 0; hu.p.armR = [lerp(-0.55, -0.35, a), -0.05]; hu.p.elbowR = lerp(-1.1, -2.2, a);
        hu.p.headPitch = -0.05 * a; hu.p.eyes = 0.8; hu.p.anger = 0.7; hu.yaw = -Math.PI / 2 - 0.3 * a;
        cam = { pos: [h[0] - lerp(1.9, 1.6, k), 1.15, 5.75], target: [h[0] - 0.1, 1.45, 6.25], fov: 42 };
      }
    } else if (t < T.hunt) cam = { pos: [2.6, 1.8, 13.4], target: [5.8, 2.4, 8.2], fov: 52 };                                   // J: wide on the tree
    else if (t < T.mom) cam = { pos: [6.3, 1.75, 7.6], target: [1.5, 1.6, 3.5], fov: 44 };                                     // K: over the shooter's shoulder
    else cam = { pos: [-3.3, 0.6, 7.6], target: [1.2, 0.85, 6.0], fov: 40 };                                                     // L: behind the cub
    if (t >= T.mom) {
      // L: the mother steps in front of her cub and roars; the shot; she falls
      const k = seg(t, T.mom, T.mom + 0.8); mom.pos = lerp3(MOM_AT, [-0.3, 0, 6.1], k); mom.yaw = Math.PI / 2;
      mp.walk = k < 1 ? 1 : 0; mp.phase = t * 5; const roar = seg(t, 38.7, 39.0) * (1 - seg(t, T.shot2, T.shot2 + 0.2));
      mp.mouth = roar; mp.brow = roar; mp.ears = roar * 0.8; mp.headPitch = -0.1 * roar;
      const f = seg(t, T.shot2 + 0.2, T.shot2 + 1.1); mp.fall = f; mp.eyes = lerp(1, 0, seg(t, T.shot2 + 0.3, T.shot2 + 1.4)); mp.brow = lerp(mp.brow, -0.6, f);
      cp.brow = -0.8; cp.ears = 0.6; cp.eyes = 1; cp.headPitch = -0.15;
    }
    const st = empty(cam, "gloom"); st.humans.push(...hunters); st.tigers.push(mom, cub);
    st.chop1 = seg(t, T.fall1, T.fall1 + 0.95) ** 1.6;
    if (t >= T.hunt && t < T.mom) { st.birds = Math.max(0, t - T.shot1); const wp = wRest(); wp.run = 1; wp.phase = t * 9; st.wolves.push({ pos: walkTo([2.8, 0, 4.4], [-1.5, 0, 1.0], t, T.shot1, T.mom + 0.2), yaw: yawTo([2.8, 0, 4.4], [-1.5, 0, 1.0]), p: wp }); }
    return st;
  }
  // ---- M, N: grief in the rain; the cub's heart breaks; match-cut to the grown tiger
  if (t < T.now) {
    const mp = gRest(); mp.fall = 1; mp.eyes = 0; mp.brow = -0.4;
    const mom: TA = { pos: [-0.3, 0, 6.1], yaw: Math.PI / 2, p: mp, s: 1, look: MOTHER };
    const cp = gRest(); cp.brow = -1; cp.eyes = 0.6; cp.tear = seg(t, T.grief + 0.6, T.grief + 2.2); cp.ears = 0.7; cp.tail = 0;
    const nudge = Math.max(0, Math.sin((t - T.grief) * 2.4)) * (t < T.dil ? 1 : 0);
    cp.headPitch = 0.4 + 0.15 * nudge; cp.mouth = 0.25 * nudge;
    const momHead = tHead(mom);
    const cub: TA = { pos: add(momHead, [-0.05, -momHead[1], 0.72]), yaw: Math.PI + 0.15, p: cp, s: 0.42, cub: true };
    let cam: Cam;
    if (t < T.dil) cam = { pos: lerp3([1.6, 0.58, 5.95], [1.32, 0.46, 6.2], seg(t, T.grief, T.dil)), target: add(momHead, [-0.04, -0.05, 0.26]), fov: 40 };
    else { cp.headPitch = 0.05; cp.headYaw = 0; cp.eyes = 0.7; cp.tear = 1; cam = tCam(cub, lerp(0.85, 0.65, seg(t, T.dil, T.now)), 0.05, 0.0, 34); }
    const st = empty(cam, "gloom"); st.tigers.push(mom, cub); st.rain = 1;
    const hk = seg(t, T.dilSign, T.dilSign + 0.4);
    if (hk > 0) st.hearts.push({ pos: add(tHead(cub), rotY([0.0, -0.17, 0.2], cub.yaw)), s: 0.065 * hk, crack: seg(t, 46.55, 46.85), o: 0.95, yaw: cub.yaw });
    return st;
  }
  // ---- N2, O: the grown Sherkhan; "today Mowgli is a child"
  if (t < T.vision) {
    const p = gRest(); p.crouch = t < T.socha ? 0 : 0.55; p.brow = 0.45; p.eyes = 0.8; p.tail = 0.3;
    if (t < T.socha) {
      const tg: TA = { pos: [0, 0, 0], yaw: 0, p, s: 1 };
      const st = empty(tCam(tg, 1.25, 0.05, 0.0, 34), "eve"); st.tigers.push(tg); return st;
    }
    const tg: TA = { pos: BUSH_T, yaw: yawTo(BUSH_T, [0, 0, 0]), p, s: 1 };
    const h = tHead(tg), mp = hRest(); const hop = Math.abs(Math.sin(t * 5.5));
    mp.smile = 0.9; mp.armL = [-2.5 + 0.3 * Math.sin(t * 5.5), -0.35]; mp.armR = [-2.5 - 0.3 * Math.sin(t * 5.5), 0.35]; mp.mouth = 0.4;
    const st = empty({ pos: add(h, rotY([0.42, 0.22, -1.05], tg.yaw)), target: [0, 0.65, 0], fov: 30 }, "eve");
    st.tigers.push(tg); st.humans.push({ pos: [0, hop * 0.18, 0], yaw: yawTo([0, 0, 0], BUSH_T) + 0.4, p: mp, look: MOWGLI, s: KID_S });
    const mk = mRest(); mk.grin = 0.9; mk.armR = [-2.6, -0.3]; mk.armL = [-2.6, 0.3]; st.monkeys.push({ pos: [0.75, Math.abs(Math.sin(t * 5.5 + 1.5)) * 0.15, 0.2], yaw: -1.2, p: mk, s: 1.25 });
    return st;
  }
  // ---- P, Q, R: the fear of tomorrow (vision)
  if (t < T.kal) {
    if (t < T.chop2) {
      // P: the boy grows into a hunter
      const g = seg(t, 50.3, T.morph), man = t >= T.morph;
      const mp = hRest(); mp.smile = man ? 0 : 0.5; mp.brow = man ? 0.7 : 0; mp.anger = man ? 0.5 : 0; mp.eyes = man ? 0.8 : 1;
      if (man) { mp.handR = <RifleHeld />; mp.armR = [-0.5, -0.05]; mp.elbowR = -1.15; }
      const s = man ? 1 : lerp(KID_S, 0.85, g);
      const st = empty({ pos: [0.35, 0.55, lerp(3.4, 3.0, seg(t, T.vision, T.chop2))], target: [0, lerp(0.75, 1.2, seg(t, 50.3, 51.3)), 0], fov: 46 }, "gloom");
      st.humans.push({ pos: [0, 0, 0], yaw: 0.05, p: mp, look: man ? MOWGLI_MAN : MOWGLI, s }); return st;
    }
    if (t < T.maaMari) {
      // Q: he swings an axe at the jungle
      const mp = hRest(); mp.handR = <Held metal="iron" />; mp.brow = 0.6; mp.anger = 0.6; mp.smile = 0;
      const sw = 0.5 + 0.5 * Math.sin((t - T.chop2) * Math.PI * 2 * 1.15 + 1.6), stop = seg(t, T.fall2, T.fall2 + 0.2);
      mp.armR = [lerp(lerp(-2.7, -0.6, sw), -0.4, stop), -0.05]; mp.armL = [lerp(lerp(-2.6, -0.7, sw), -0.4, stop), 0.05]; mp.elbowR = mp.elbowL = -0.25; mp.spine = 0.15 * sw;
      const st = empty({ pos: [1.6, 1.5, 5.2], target: [-2.4, 2.0, -1.6], fov: 52 }, "gloom");
      st.humans.push({ pos: [CHOP2[0] + 0.72, 0, CHOP2[2] + 0.15], yaw: -Math.PI / 2, p: mp, look: MOWGLI_MAN, s: 1 });
      st.chop2 = seg(t, T.fall2, T.fall2 + 0.95) ** 1.6; return st;
    }
    // R: a mother monkey and her baby; the shot; the baby cries
    const shot = t >= T.shot3, k = seg(t, T.shot3, T.shot3 + 0.5);
    const mm = mRest(); mm.armL = [-1.1, 0.35]; mm.armR = [-1.1, -0.35]; mm.elbowL = mm.elbowR = -1.4; mm.eyes = shot ? lerp(1, 0, k) : 1; mm.brow = shot ? -0.5 : 0; mm.lean = shot ? lerp(0.15, -0.9, k) : 0.15; mm.headPitch = shot ? 0.5 * k : 0.1;
    const bb = mRest(); bb.armL = [-1.6, -0.2]; bb.armR = [-1.6, 0.2]; bb.headPitch = -0.4; bb.eyes = shot ? 0.6 : 1; bb.brow = shot ? -1 : 0; bb.tear = shot ? seg(t, T.shot3 + 0.2, T.shot3 + 0.6) : 0; bb.mouth = shot ? 0.5 : 0;
    const st = empty({ pos: [2.9, 0.75, 3.25], target: [1.5, 0.45, 2.2], fov: 40 }, "gloom");
    st.monkeys.push({ pos: [1.5, 0, 2.0], yaw: 0.42, p: mm, s: 1.3 }, { pos: [1.5, 0, 2.38], yaw: 2.1, p: bb, s: 0.62 });
    return st;
  }
  // ---- S: on the rock, facing tomorrow
  if (t < T.protect) {
    const p = gRest(); p.brow = 0.4; p.tail = 0.4; p.headYaw = 0.1 * Math.sin(t * 0.6);
    const tg: TA = { pos: [ROCK[0], ROCK_TOP, ROCK[2]], yaw: Math.PI, p, s: 1 };
    const k = seg(t, T.kal, T.protect);
    const st = empty({ pos: lerp3([0.9, 1.25, -4.4], [1.3, 2.1, -3.6], k), target: [0, 2.0, -10], fov: 46 }, "eve"); st.tigers.push(tg); return st;
  }
  // ---- T, U, V: he stands guard; nobody asks why; they leave him alone
  if (t < T.moral) {
    const p = gRest(); const tg: TA = { pos: [0, 0, 1.2], yaw: 0, p, s: 1 };
    const st = empty({ pos: [0, 0, 0], target: [0, 0, 0], fov: 40 }, "eve"); st.tigers.push(tg);
    if (t < T.ask) {
      p.brow = 0.55; p.ears = 0.2; p.tail = 0.55; const sn = seg(t, 63.0, 63.4) * (1 - seg(t, 64.6, 65.2)); p.mouth = 0.55 * sn; p.headYaw = 0.25 * Math.sin(t * 0.7);
      st.cam = { pos: lerp3([0.45, 0.55, 5.6], [0.35, 0.65, 4.6], seg(t, T.protect, T.ask)), target: [0, 1.0, 0.2], fov: 44 };
      friends(t, st, "guard"); return st;
    }
    if (t < T.bura) {
      const u = t - T.ask; tg.yaw = lerp(0, Math.PI, seg(t, 67.4, 68.6)); p.walk = t > 67.4 && t < 68.6 ? 0.6 : 0; p.phase = t * 5;
      p.brow = lerp(0.3, -0.5, seg(t, 68.6, 69.6)); p.ears = 0.2; p.tail = 0.3; p.headPitch = -0.05;
      st.cam = { pos: [4.6, 1.45, 2.4], target: [0, 0.85, 0.2], fov: 44 };
      friends(t, st, "leave", u); return st;
    }
    // V: alone, sitting, a tear
    p.sit = seg(t, T.bura - 0.1, T.bura + 0.6); p.brow = -0.9; p.eyes = 0.72; p.tear = seg(t, 71.6, 72.8); p.ears = 0.5; p.tail = 0; p.headPitch = 0.12;
    tg.yaw = 0;
    st.cam = tCam(tg, lerp(1.6, 1.3, seg(t, T.bura, T.moral)), 0.15, 0.03, 34);
    friends(t, st, "leave", t - T.ask); return st;
  }
  // ---- W, X: sunset; his mother's memory beside him; Mowgli comes and sits with him
  const p = gRest(); p.sit = 1; p.brow = -0.3; p.eyes = 0.85; p.tail = 0.1;
  const tg: TA = { pos: [ROCK[0] + 0.15, ROCK_TOP, ROCK[2]], yaw: Math.PI, p, s: 1 };
  const gp = gRest(); gp.sit = 1; gp.eyes = 0.8; gp.headYaw = -0.6 * seg(t, T.kahani - 0.4, T.kahani + 0.4);
  const ghostO = seg(t, T.moral + 0.2, T.moral + 1.4) * (1 - seg(t, 79.0, 80.4));
  const st = empty({ pos: [0, 0, 0], target: [0, 0, 0], fov: 40 }, "sunset"); st.tigers.push(tg);
  if (ghostO > 0.02) st.tigers.push({ pos: [ROCK[0] + 1.2, ROCK_TOP, ROCK[2] - 0.1], yaw: Math.PI, p: gp, s: 1, look: MOTHER, ghost: ghostO });
  if (t < T.samjho) {
    st.cam = { pos: lerp3([1.0, 1.45, -4.6], [1.15, 1.6, -4.1], seg(t, T.moral, T.samjho)), target: [0.6, 1.75, -10], fov: 44 };
    return st;
  }
  // X: Mowgli walks up and sits beside him; Sherkhan turns to the boy
  const arrive = seg(t, T.samjho, 78.9), sit = seg(t, 78.6, 79.3);
  const mp = hRest(); mp.walk = arrive < 1 ? 1 : 0; mp.phase = t * 9; mp.sit = sit; mp.smile = 0.5; mp.brow = -0.2;
  if (t > 79.6) { mp.armR = [-0.9, 0.55]; mp.elbowR = -0.4; }
  const xz = lerp3([-1.95, 0, -6.35], [ROCK[0] - 0.72, 0, ROCK[2] + 0.05], arrive), mpos: V = [xz[0], rockY(xz[0], xz[2]), xz[2]];
  st.humans.push({ pos: mpos, yaw: arrive < 1 ? yawTo([-1.95, 0, -6.35], [ROCK[0] - 0.72, 0, ROCK[2]]) : Math.PI, p: mp, look: MOWGLI, s: KID_S });
  p.headYaw = 0.75 * seg(t, 79.6, 80.4) * (1 - 0.4 * seg(t, 81.5, 82.5)); p.brow = lerp(-0.3, 0, seg(t, 79.6, 80.6)); p.eyes = lerp(0.85, 0.95, seg(t, 79.6, 80.6));
  const c = seg(t, 79.4, END - 0.4);
  st.cam = { pos: lerp3([3.0, 2.2, -2.2], [3.5, 3.5, -0.5], c), target: lerp3(lerp3([-0.9, 1.0, -7.3], [-0.3, 1.25, -8.2], seg(t, T.samjho, 79.2)), [0, 1.7, -9.4], c), fov: lerp(lerp(56, 48, seg(t, T.samjho, 79.2)), 46, c) };
  return st;
}

// ------------------------------------------------------------------ props
const halfHeart = (side: -1 | 1) => {
  const s = new THREE.Shape(); s.moveTo(0, -0.5);
  s.bezierCurveTo(side * 0.15, -0.3, side * 0.55, -0.05, side * 0.5, 0.2); s.bezierCurveTo(side * 0.45, 0.48, side * 0.08, 0.5, 0, 0.25);
  [[-0.05, 0.1], [0.05, -0.05], [-0.04, -0.2], [0.03, -0.34], [0, -0.5]].forEach(([x, y]) => s.lineTo(x, y));
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.03, bevelSegments: 3, curveSegments: 16 }); g.translate(0, 0, -0.08); return g;
};
const BrokenHeart: React.FC<{ h: HeartA }> = ({ h }) => {
  const geo = useMemo(() => [halfHeart(-1), halfHeart(1)], []);
  const m = useMemo(() => new THREE.MeshStandardMaterial({ color: "#d81e2a", emissive: "#ff2030", emissiveIntensity: 0.6, roughness: 0.3, transparent: true }), []);
  m.opacity = h.o;
  return (
    <group position={h.pos} rotation={[0, h.yaw, 0]} scale={h.s}>
      {[-1, 1].map((s, k) => <mesh key={k} geometry={geo[k]} material={m} position={[s * 0.12 * h.crack, -0.05 * h.crack, 0]} rotation={[0, 0, -s * 0.28 * h.crack]} />)}
      <mesh scale={1.5}><sphereGeometry args={[0.5, 16, 12]} /><meshBasicMaterial color="#ff4050" transparent opacity={0.15 * h.o} depthWrite={false} /></mesh>
    </group>
  );
};
const LoveHearts: React.FC<{ k: number; t: number }> = ({ k, t }) => (
  <>{[[-0.6, 1.0, 0.4], [0.2, 1.15, 0.3], [0.8, 0.95, 0.1]].map(([x, y, z], j) => { const u = (t * 0.5 + j * 0.33) % 1; return (
    <group key={j} position={[x + 0.08 * Math.sin(t * 2 + j), y + u * 0.9, z]} scale={0.09 * k * (1 - u * 0.4)}>
      <mesh geometry={halfHeart(-1)}><meshStandardMaterial color="#ff3a5a" emissive="#ff3050" emissiveIntensity={0.7} transparent opacity={1 - u} /></mesh>
      <mesh geometry={halfHeart(1)}><meshStandardMaterial color="#ff3a5a" emissive="#ff3050" emissiveIntensity={0.7} transparent opacity={1 - u} /></mesh>
    </group>); })}</>
);
// a tree that can be felled: k 0..1 tips it over about its base toward `dir`
const FellTree: React.FC<{ at: V; k: number; dir: number; seed: number }> = ({ at, k, dir, seed }) => {
  const bark = useMemo(() => new THREE.MeshStandardMaterial({ map: barkTex(1, 3), roughness: 0.95, color: "#ffffff" }), []);
  const crown = useLeaves([{ c: [0, 5.0, 0], r: 1.6, n: 300 }, { c: [0.8, 4.4, 0.3], r: 0.9, n: 120 }], seed, 0.3);
  return (
    <group position={at} rotation={[0, dir, 0]}>
      <mesh material={bark} position={[0, 0.25, 0]}><cylinderGeometry args={[0.24, 0.3, 0.5, 10]} /></mesh>
      <group position={[0, 0.5, 0]} rotation={[k * 1.48, 0, 0]}>
        <mesh material={bark} position={[0, 2.0, 0]}><cylinderGeometry args={[0.16, 0.24, 4.0, 10]} /></mesh>
        <group position={[0, -0.5, 0]}><primitive object={crown} /></group>
      </group>
    </group>
  );
};
const Birds: React.FC<{ u: number }> = ({ u }) => (
  <>{Array.from({ length: 7 }, (_, j) => { const r = rng(90 + j); const x0 = 1 + r() * 6, z0 = 1 + r() * 5, y = 3.5 + r() * 1.5 + u * (2.2 + r()), x = x0 - u * (2 + r() * 2), z = z0 - u * 3; const f = Math.sin(u * 30 + j) * 0.7;
    return <group key={j} position={[x, y, z]} rotation={[0, 0.8, 0]}>{[-1, 1].map((s) => <mesh key={s} position={[s * 0.09, 0, 0]} rotation={[0, 0, s * f]} material={plainMat("#141210", 0.9)}><boxGeometry args={[0.18, 0.012, 0.06]} /></mesh>)}</group>; })}</>
);
const Rain: React.FC<{ t: number; at: V }> = ({ t, at }) => {
  const m = mat("rain", () => new THREE.MeshBasicMaterial({ color: "#b8c8e0", transparent: true, opacity: 0.35, depthWrite: false }));
  return <>{Array.from({ length: 160 }, (_, j) => { const r = rng(300 + j); const x = at[0] + (r() - 0.5) * 6, z = at[2] + (r() - 0.5) * 6, y = 4.2 - ((t * 7 + r() * 4.2) % 4.2);
    return <mesh key={j} material={m} position={[x, y, z]} rotation={[0, 0, 0.12]}><boxGeometry args={[0.006, 0.28, 0.006]} /></mesh>; })}</>;
};

// ------------------------------------------------------------------ the jungle
const TREES: [number, number, number][] = [[-4.6, -3.0, 1.1], [6.4, -5.4, 1.15], [-5.8, 1.0, 1.2], [5.8, 2.6, 1.0], [-7.6, -6.2, 1.3], [8.4, -1.8, 1.2], [-9.2, 3.2, 1.1],
  [10.2, 3.2, 1.2], [-6.2, 10.4, 1.2], [3.0, 11.6, 1.1], [10.6, 11.0, 1.3], [-10.5, -10.5, 1.3], [-12.5, -5.5, 1.4], [12.5, -7.5, 1.4], [-6.5, -15.5, 1.5], [8.5, -16.0, 1.5],
  [14.5, 5.2, 1.4], [13.5, 9.6, 1.3], [16.5, 1.8, 1.5], [-3.4, 3.4, 0.9], [-13, 8, 1.4], [0.5, 15, 1.4], [-2.5, -3.8, 0.85]];
const BUSHES: [number, number, number, number][] = [[HIDE[0], HIDE[2], 0.95, 1], [-2.0, -5.0, 1.0, 2], [6.6, 0.4, 1.1, 3], [-6.2, 4.2, 1.0, 4], [2.9, 4.0, 0.9, 5], [-7.6, 8.4, 1.1, 6],
  [8.6, 9.6, 1.0, 1], [-4.4, -1.2, 0.8, 2], [3.2, -2.0, 0.7, 3], [5.6, -3.2, 0.9, 4]];
const Jungle: React.FC<{ t: number; chop1: number; chop2: number }> = ({ t, chop1, chop2 }) => {
  const ground = useMemo(() => new THREE.MeshStandardMaterial({ map: dirtTex(50, "#6a6038"), roughness: 1, color: "#ffffff" }), []);
  const bark = useMemo(() => new THREE.MeshStandardMaterial({ map: barkTex(1, 3), roughness: 0.95, color: "#ffffff" }), []);
  const rock = useMemo(() => new THREE.MeshStandardMaterial({ map: dirtTex(6, "#7a7468"), roughness: 0.95, color: "#ffffff", flatShading: true }), []);
  const leaves = useLeaves(TREES.map(([x, z, s]) => ({ c: [x, 4.5 * s, z] as V, r: 1.75 * s, n: 230 })), 81, 0.32);
  const grass = useGrass(2600, 41, (r) => { const x = -14 + r() * 28, z = -14 + r() * 28; if (Math.hypot(x, z) < 1.7 || Math.hypot(x - ROCK[0], z - ROCK[2]) < 2.2) return null; return [x, z]; }, 0.34, "#7a9040");
  const sway = Math.sin(t * 0.8) * 0.008;
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} material={ground}><planeGeometry args={[220, 220]} /></mesh>
      <primitive object={grass} />
      {TREES.map(([x, z, s], k) => <mesh key={"tr" + k} position={[x, 2.1 * s, z]} material={bark}><cylinderGeometry args={[0.18 * s, 0.3 * s, 4.2 * s, 10]} /></mesh>)}
      <group rotation={[sway, 0, sway]}><primitive object={leaves} /></group>
      {BUSHES.map(([x, z, s, sd], k) => <group key={"bu" + k} position={[x, 0, z]}><Bush s={s} seed={sd} /></group>)}
      <FellTree at={CHOP1} k={chop1} dir={0} seed={11} />
      <FellTree at={CHOP2} k={chop2} dir={-Math.PI / 2} seed={12} />
      {/* the rock ridge where he watches the horizon */}
      <group position={[ROCK[0], 0, ROCK[2]]}>
        <mesh material={rock} position={[0, 0.32, 0]} scale={[1.9, 0.72, 1.5]}><icosahedronGeometry args={[1, 1]} /></mesh>
        <mesh material={rock} position={[-1.4, 0.2, 0.4]} scale={[0.9, 0.5, 0.8]} rotation={[0, 0.6, 0]}><icosahedronGeometry args={[1, 1]} /></mesh>
        <mesh material={rock} position={[1.5, 0.18, -0.3]} scale={[0.8, 0.45, 0.9]} rotation={[0, 1.1, 0]}><icosahedronGeometry args={[1, 1]} /></mesh>
      </group>
      {[[-60, -95, 32], [10, -115, 44], [70, -88, 30], [-95, 20, 36], [95, 30, 34], [-25, 100, 40], [40, 95, 36]].map(([x, z, r], k) => <mesh key={"hill" + k} position={[x, -r * 0.72, z]} scale={[r * 1.6, r, r]} material={plainMat("#4e6238", 1)}><sphereGeometry args={[1, 24, 12]} /></mesh>)}
    </group>
  );
};

// ------------------------------------------------------------------ scene
const Scene: React.FC<{ t: number; st: Stage }> = ({ t, st }) => (
  <>
    <CameraRig cam={st.cam} />
    <OutdoorLight name={st.light} />
    <Jungle t={t} chop1={st.chop1} chop2={st.chop2} />
    {st.tigers.map((a, k) => (
      <group key={"tg" + k}>
        <group position={a.pos} rotation={[0, a.yaw, 0]} scale={a.s}><Tiger p={a.p} look={a.look ?? SHERKHAN} cub={a.cub} ghost={a.ghost} /></group>
        {a.ghost ? null : <Blob at={a.pos} sx={0.9 * a.s} sz={1.9 * a.s} yaw={a.yaw} o={0.5} y={a.pos[1]} />}
      </group>
    ))}
    {st.humans.map((a, k) => <group key={"hm" + k}><group position={a.pos} rotation={[0, a.yaw, 0]} scale={a.s}><Human look={a.look} p={a.p} /></group><Blob at={a.pos} sx={0.6 * a.s} y={a.pos[1]} /></group>)}
    {st.wolves.map((a, k) => <group key={"wf" + k}><group position={a.pos} rotation={[0, a.yaw, 0]}><Wolf p={a.p} /></group><Blob at={a.pos} sx={0.5} sz={1.1} yaw={a.yaw} /></group>)}
    {st.bears.map((a, k) => <group key={"br" + k}><group position={a.pos} rotation={[0, a.yaw, 0]} scale={a.s}>{a.cub ? <Bear p={a.p} fur="#5a3a24" hi="#6a4a30" snout="#b89a78" chest={null} /> : <Bear p={a.p} />}</group><Blob at={a.pos} sx={0.9 * a.s} sz={1.6 * a.s} yaw={a.yaw} /></group>)}
    {st.elephants.map((a, k) => <group key={"el" + k}><group position={a.pos} rotation={[0, a.yaw, 0]} scale={a.s}><Elephant p={a.p} /></group><Blob at={a.pos} sx={1.6 * a.s} sz={2.6 * a.s} yaw={a.yaw} /></group>)}
    {st.monkeys.map((a, k) => <group key={"mk" + k}><group position={a.pos} rotation={[0, a.yaw, 0]}><group rotation={[a.pitch ?? 0, 0, 0]} scale={a.s}><Monkey look={RHESUS} p={a.p} /></group></group><Blob at={a.pos} sx={0.35 * a.s} y={a.pos[1]} /></group>)}
    {st.hearts.map((h, k) => <BrokenHeart key={"ht" + k} h={h} />)}
    {st.love > 0 ? <LoveHearts k={st.love} t={t} /> : null}
    {st.birds > 0 ? <Birds u={st.birds} /> : null}
    {st.rain > 0 ? <Rain t={t} at={st.cam.target} /> : null}
  </>
);

export const Sherkhan: React.FC = () => {
  const frame = useCurrentFrame(); const t = frame / FPS; const mode = modeAt(t); const grade = gradeAt(mode);
  const rewind = mode === "rewind";
  const tt = rewind ? Math.max(0.3, T.rewind - (t - T.rewind) * 22) : t;      // ◀◀ the sepia story runs backwards
  const st = stageAt(tt);
  const shake = Math.max(seg(t, 1.25, 1.4) * (1 - seg(t, 1.9, 2.4)) * 0.35, Math.max(0, 1 - Math.abs(t - (T.fall1 + 0.95)) / 0.25) * 0.8, Math.max(0, 1 - Math.abs(t - (T.fall2 + 0.95)) / 0.25) * 0.8);
  const cuts = [T.chase, T.face, T.love, T.bush, T.say, T.masoom, T.humans, T.tools, T.bandook, T.chop, T.hunt, T.mom, T.grief, T.dil, T.socha, T.chop2, T.maaMari, T.kal, T.protect, T.ask, T.bura, T.moral, T.samjho];
  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <AbsoluteFill style={{ filter: gradeFilter(grade, frame), transform: layerTransform(frame, grade, rewind, shake) }}>
        <ThreeCanvas width={1080} height={1920} camera={{ fov: 40, position: [0, 2, 6] }}><Scene t={tt} st={st} /></ThreeCanvas>
      </AbsoluteFill>
      <Overlay t={t} frame={frame} subs={SUBS} grade={grade} cuts={cuts} flashes={[T.memory, T.shot1, T.shot2, T.now, T.morph, T.shot3]} blackDips={[T.grief]} end={END} rewind={rewind} shake={shake * 0.4} />
      <div style={{ position: "absolute", top: 96, left: 0, right: 0, textAlign: "center", fontFamily: "sans-serif", fontWeight: 700, fontSize: 30, color: "rgba(255,255,255,0.78)", textShadow: "0 2px 8px rgba(0,0,0,0.7)", letterSpacing: 1 }}>@anshul_rathaur47</div>
    </AbsoluteFill>
  );
};
