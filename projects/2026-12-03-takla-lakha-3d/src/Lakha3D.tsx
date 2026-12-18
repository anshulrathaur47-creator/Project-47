import * as THREE from "three";
import React, { useMemo } from "react";
import { ThreeCanvas } from "@remotion/three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { Branch, HLook, Human, barkTex, clamp, dirtTex, hRest, lerp, plainMat, rng, seg, useGrass, useLeaves, woodTex } from "./Real";
import { Act, Blob, Cam, CameraRig, Grade, OutdoorLight, Overlay, Sub, V, add, faceCam, gradeFilter, headOf, layerTransform, lerp3, rotY, yawTo } from "./Stage";
import { BPose, Bear, Bush, bRest } from "./Bear";
import { Held } from "./Axe";
import { Heart } from "./Croc";

// "Takla Lakha — kya sach mein villain tha?" (reel DgeFR3PvCPb audio): the bald woodcutter everyone called the villain
// only cut wood to build a home for a poor family; the two bear cubs kept ruining it. Our own designs, not the cartoon's.
export const DURATION = 1245;
const FPS = 30;
const END = DURATION / FPS;

const SUBS: Sub[] = [
  [0.0, 2.7, "बचपन में आप सबने बबलू डबलू तो देखा होगा"],
  [2.76, 5.5, "उसमें एक विलेन था… तकला लक्खा"],
  [5.76, 7.66, "तकला लक्खा… क्या सच में विलेन था?"],
  [7.7, 11.0, "लक्खा जंगल से लकड़ी काटकर बेचता था"],
  [11.06, 12.58, "ना किसी से लड़ता था"],
  [12.62, 14.06, "अपनी ज़िन्दगी अच्छे से जीता था"],
  [14.1, 17.6, "लेकिन दो भालू उसको हमेशा परेशान करते थे"],
  [17.86, 21.4, "लक्खा सीधा-सादा था, आराम से अपना काम करता था"],
  [21.46, 23.5, "लेकिन भालू बहुत ख़राब थे"],
  [23.56, 25.8, "हमेशा लक्खा के साथ बुरा करते थे"],
  [25.84, 28.68, "लक्खा तो इसलिए जंगल की लकड़ी काटता था"],
  [28.72, 31.2, "कि उस जगह उनके लिए घर बना सके"],
  [31.3, 34.0, "बबलू डबलू हर बार उसको रोकते थे"],
  [34.16, 37.9, "कुछ लोग अपना ना सोचकर दूसरों के बारे में सोचते हैं"],
  [37.98, 40.6, "लक्खा उनमें से एक है"],
];
const T = { villain: 2.76, ask: 5.76, rew: 6.7, truth: 7.7, close: 8.8, sell: 9.9, fight: 11.06, life: 12.62, bears: 14.1, run: 15.9, simple: 17.86, place: 19.6, bad: 21.46, topple: 22.0, fall: 22.4, sad: 23.9, why: 25.84, hammer: 28.72, stop: 31.3, slump: 32.6, moral: 34.16, hug: 36.0, last: 37.98, crane: 39.2 };
const CUTS = [T.villain, T.ask, T.close, T.sell, T.fight, T.life, T.run, T.simple, 18.9, T.place, 20.4, 22.9, T.sad, T.hammer, T.slump, T.hug, T.last];

type Mode = "classic" | "day" | "tense" | "memory" | "gloom" | "golden";
const modeAt = (t: number): Mode => t < T.truth ? "classic" : t < T.bears ? "day" : t < T.simple ? "tense" : t < T.bad ? "day" : t < T.why ? "tense" : t < T.stop ? "memory" : t < T.moral ? "gloom" : "golden";
const gradeAt = (m: Mode): Grade => (m === "classic" ? "sepia" : m === "tense" ? "slowmo" : m === "memory" ? "memory" : m === "golden" ? "golden" : "normal");
const presetAt = (m: Mode) => (m === "classic" ? "noon" : m === "memory" ? "golden" : m === "gloom" ? "gloom" : m === "golden" ? "sunset" : "morn");

// ------------------------------------------------------------------ cast (new looks)
const LAKHA: HLook = { skin: "#c68a58", hair: "#1a120c", hairStyle: "bald", top: "#3a6ea5", topStyle: "shirt", bottom: "#4a4434", bottomStyle: "pants", vest: "#8a4f24", moustache: "#1a120c", stubble: "#2a1d14", chappal: "plain" };
const MOM: HLook = { skin: "#9a6440", hair: "#120a06", hairStyle: "bun", top: "#d0a030", topStyle: "blouse", bottom: "#b8325a", bottomStyle: "saree", pallu: "#b8325a", bindi: true, worn: 0.4 };
const KID: HLook = { skin: "#a87048", hair: "#160c06", hairStyle: "kidgirl", top: "#3aa0a0", topStyle: "frock", bottom: "#3aa0a0", bottomStyle: "shorts" };
const KS = 0.58;
const BABLU = { fur: "#6b4226", hi: "#7d5032", snout: "#c8a27a", scarf: "#d8342a" };
const DABLU = { fur: "#a0672f", hi: "#b47838", snout: "#e6c898", scarf: "#2a7ad8" };
const BS = 0.8;

// ------------------------------------------------------------------ set
const TREE: V = [-1.6, 0, -1.6];
const CHOP: V = [-1.15, 0, -0.95];
const NOTCH_DIR: V = (() => { const d = [CHOP[0] - TREE[0], 0, CHOP[2] - TREE[2]]; const l = Math.hypot(d[0], d[2]); return [d[0] / l, 0, d[2] / l] as V; })();
const NOTCH: V = [TREE[0] + NOTCH_DIR[0] * 0.3, 0.95, TREE[2] + NOTCH_DIR[2] * 0.3];
const PILE: V = [1.5, 0, -0.9];
const CART: V = [-2.8, 0, 0.9];
const CARTSPOT: V = [-2.35, 0, 1.75];
const BENCH: V = [0.2, 0, 1.6];
const HOUSE: V = [3.4, 0, -3.4];
const HW = 2.2, HD = 1.8, LR = 0.1;
const TREES: [number, number, number][] = [[-5.5, -4.5, 1.1], [-2.5, -6.5, 1.2], [1.0, -7.5, 1.3], [5.8, -6.8, 1.2], [7.2, -2.2, 1.1], [-7, 0.5, 1.0], [-6.5, 4.8, 1.1], [7.0, 3.8, 1.15], [8.5, -6.5, 1.2], [-9, -5, 1.25], [3.2, -10.5, 1.3], [-4.5, -9.5, 1.2], [0.5, 9.0, 1.1], [-3.5, 9.5, 1.2], [4.5, 8.5, 1.1], [-8.5, -9, 1.3], [9.5, 0.5, 1.2]];
const BUSHES: [number, number, number, number][] = [[4.2, 2.2, 1.1, 1], [4.6, 1.2, 1.0, 2], [-4.4, -1.8, 1.0, 3], [5.6, -0.9, 1.1, 4], [-3.6, 4.6, 0.9, 5], [0.6, -4.6, 1.0, 6]];

// pile logs: rows 3,2,1 along x; they roll toward +z when the bears push
const PILE_LOGS = [[-0.27, 0], [0, 0], [0.27, 0], [-0.135, 1], [0.135, 1], [0, 2]].map(([z, row], i) => ({ z: z as number, y: 0.13 + (row as number) * 0.235, roll: 0.7 + ((i * 37) % 9) / 9, i }));
const houseRows = (t: number) => (t >= T.moral ? 9 : t < T.why ? 2 : 2 + seg(t, T.why, T.stop - 0.4) * 5);

// ------------------------------------------------------------------ actors
const hide = (p = hRest()): Act => ({ pos: [0, -50, 0], yaw: 0, p, show: false });
const hammer = (
  <group rotation={[Math.PI / 2, 0, 0]} position={[0, -0.02, -0.06]}>
    <mesh position={[0, 0.17, 0]}><cylinderGeometry args={[0.016, 0.018, 0.36, 8]} /><meshStandardMaterial color="#8a5a30" roughness={0.8} /></mesh>
    <mesh position={[0, 0.35, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.035, 0.035, 0.13, 10]} /><meshStandardMaterial color="#4a4e54" metalness={0.8} roughness={0.35} /></mesh>
  </group>
);
const cup = <group position={[0, -0.03, 0.03]}><mesh><cylinderGeometry args={[0.035, 0.03, 0.08, 12]} /><meshStandardMaterial color="#f0ece4" roughness={0.4} /></mesh><mesh position={[0, 0.035, 0]}><cylinderGeometry args={[0.03, 0.03, 0.01, 12]} /><meshStandardMaterial color="#8a4a20" roughness={0.3} /></mesh></group>;
const chopCycle = (t: number, rate = 1.6) => { const c = (t * rate) % 1; return c < 0.6 ? c / 0.6 : 1 - (c - 0.6) / 0.4; };

function lakhaAt(t: number): Act {
  const p = hRest(); p.phase = t * 7; p.smile = 0.3;
  if (t < T.villain) return hide(p);
  if (t < T.truth) {   // the "villain" everyone remembers: axe up, glaring; then rewind lowers it
    const up = seg(t, 2.85, 3.5) * (1 - seg(t, T.rew, T.truth - 0.1));
    p.handR = <Held metal="iron" />; p.armR = [lerp(-0.3, -2.9, up), -0.2]; p.elbowR = lerp(-0.4, -0.3, up); p.armL = [lerp(0, -0.5, up), 0.35];
    const ev = 1 - seg(t, T.rew, T.truth - 0.2);
    p.anger = ev; p.brow = ev > 0.5 ? -0.6 : 1; p.smile = 0.7 * ev; p.eyes = lerp(1.15, 0.85, ev); p.headPitch = 0.12 * ev; p.mouth = t > T.rew ? 0.35 : 0;
    return { pos: [0, 0, lerp(-0.1, 0.15, seg(t, 4.2, 5.4))], yaw: 0, p };
  }
  if (t < T.sell) {    // chopping
    const sw = chopCycle(t); p.handR = <Held metal="iron" />; p.armR = [lerp(-2.8, -1.2, sw), -0.3]; p.armL = [lerp(-2.6, -1.1, sw), 0.2]; p.elbowR = -0.3; p.elbowL = -0.4; p.spine = 0.25 * sw; p.smile = 0.35;
    return { pos: CHOP, yaw: yawTo(CHOP, TREE), p };
  }
  if (t < T.fight) {   // loads a log on the cart, gets paid
    const k = seg(t, T.sell, 10.5); p.armR = [lerp(-1.3, -1.6, k), -0.1]; p.armL = [lerp(-1.3, -1.6, k), 0.1]; p.elbowR = -0.6; p.elbowL = -0.6; p.spine = 0.15;
    if (t > 10.5) { p.armR = [-0.6, -0.15]; p.elbowR = -1.6; p.armL = [0, 0.1]; p.smile = 1; p.eyes = 0.7; p.spine = 0; }
    return { pos: CARTSPOT, yaw: yawTo(CARTSPOT, CART), p };
  }
  if (t < T.life) {    // waves at the passing family
    const w = Math.sin(t * 11); p.armR = [-0.2, 2.5]; p.elbowR = -0.35 + 0.35 * w; p.smile = 1; p.eyes = 0.7; p.headYaw = 0.25; p.mouth = 0.3;
    return { pos: CARTSPOT, yaw: lerp(yawTo(CARTSPOT, CART), 0.3, seg(t, T.fight, T.fight + 0.4)), p };
  }
  if (t < T.bears + 0.9) {   // tea on the bench, eyes closed, happy
    const sip = seg(t, 12.9, 13.3) * (1 - seg(t, 13.7, 14.1)); p.sit = 0.68; p.handR = cup; p.armR = [lerp(-0.6, -0.75, sip), -0.1]; p.elbowR = lerp(-1.4, -2.45, sip); p.armL = [-0.4, 0.15]; p.elbowL = -0.9;
    p.eyes = 0.15; p.smile = 1; p.headPitch = -0.15 * sip;
    return { pos: BENCH, yaw: 0, p };
  }
  if (t < T.run) {     // startled by the roar
    const st = seg(t, 15.05, 15.75); p.sit = 0.68 * (1 - st); p.eyes = 1.2; p.mouth = 1; p.brow = 1; p.headYaw = 0.7 * (1 - st);
    p.armR = [-1.6 * st - 0.4, 0.5 * st]; p.armL = [-1.6 * st - 0.4, -0.5 * st]; p.elbowR = -0.8; p.elbowL = -0.8; p.handR = t < 15.1 ? cup : undefined;
    return { pos: BENCH, yaw: lerp(0, -1.2, st), p };
  }
  if (t < T.simple) {  // runs away screaming
    const k = (t - T.run) / (T.simple - T.run); const from = BENCH, to: V = [-4.4, 0, 2.9];
    p.walk = 1; p.phase = t * 13; p.armR = [-2.6, 0.7]; p.armL = [-2.6, -0.7]; p.elbowR = -0.5; p.elbowL = -0.5; p.mouth = 1; p.eyes = 1.2; p.brow = 1; p.spine = 0.15; p.headYaw = 0.5 * Math.sin(t * 3);
    return { pos: lerp3(from, to, k), yaw: yawTo(from, to), p };
  }
  if (t < T.place) {   // carries a log, calm and simple
    const from: V = [-0.6, 0, -0.2], to: V = [1.5, 0, -0.25]; const k = seg(t, T.simple, T.place);
    p.walk = 1 - seg(t, T.place - 0.25, T.place); p.phase = t * 6.5; p.armR = [-2.6, -0.25]; p.elbowR = -2.0; p.armL = [-0.2, 0.1]; p.smile = 0.6; p.eyes = 0.8;
    return { pos: lerp3(from, to, k), yaw: Math.PI / 2, p };
  }
  if (t < T.bad) {     // sets it down, wipes his forehead
    const turn = seg(t, T.place, 19.9); const wipe = seg(t, 20.2, 20.5) * (1 - seg(t, 21.0, 21.3));
    p.armR = [lerp(-1.4, -1.3, wipe), -0.1]; p.elbowR = lerp(-0.5, -2.4, wipe); p.armL = [lerp(-1.4, -0.1, turn), 0.1]; p.elbowL = lerp(-0.5, -0.2, turn);
    p.smile = 0.8; p.eyes = 0.55; p.headPitch = -0.1 * wipe; p.spine = 0.2 * (1 - turn);
    return { pos: [1.5, 0, -0.25], yaw: lerp(Math.PI / 2, Math.PI, turn), p };
  }
  if (t < T.sad) {     // the pile rolls into him, he falls on his back
    p.eyes = t > 21.9 ? 1.2 : 0.8; p.mouth = t > 21.95 ? 1 : 0; p.brow = t > 21.9 ? 1 : 0; p.armR = [-1.2, 0.4]; p.armL = [-1.2, -0.4];
    const f = seg(t, T.fall, 22.85);
    return { pos: [1.5, 0, -0.25], yaw: Math.PI, p, lie: f, };
  }
  if (t < T.why) {     // sits up, crying
    p.sit = 1; p.tear = seg(t, 24.2, 24.8); p.brow = 1; p.smile = -0.4; p.eyes = 0.75; p.headPitch = 0.25; p.mouth = 0.15; p.armR = [-0.9, -0.1]; p.armL = [-0.9, 0.1]; p.elbowR = -0.8; p.elbowL = -0.8;
    return { pos: [1.5, 0, 1.15], yaw: 0.35, p };
  }
  if (t < T.hammer) {  // carries logs to the house he is building
    const from: V = [0.6, 0, -0.9], to: V = [2.75, 0, -1.95]; const k = seg(t, T.why, 27.6);
    if (t < 27.6) { p.walk = 1 - seg(t, 27.3, 27.6); p.phase = t * 6.5; p.armR = [-2.6, -0.25]; p.elbowR = -2.0; p.armL = [-0.2, 0.1]; p.smile = 0.7; return { pos: lerp3(from, to, k), yaw: yawTo(from, to), p }; }
    const lift = seg(t, 27.6, 28.2); p.armR = [lerp(-2.6, -2.2, lift), -0.1]; p.armL = [lerp(-0.2, -2.2, lift), 0.1]; p.elbowR = -0.6; p.elbowL = -0.6; p.smile = 0.8;
    return { pos: to, yaw: Math.PI, p };
  }
  if (t < T.stop) {    // hammering the wall, smiling
    const sw = chopCycle(t, 2.4); p.handR = hammer; p.armR = [lerp(-2.4, -1.4, sw), -0.15]; p.elbowR = -0.4; p.armL = [-1.5, 0.1]; p.elbowL = -0.5; p.smile = 0.9; p.eyes = 0.8;
    return { pos: [2.75, 0, -1.95], yaw: Math.PI, p };
  }
  if (t < T.moral) {   // the bears block him; the log drops, he slumps
    const from: V = [0.9, 0, -0.5], to: V = [1.55, 0, -1.0]; const k = seg(t, T.stop, 32.3); const drop = seg(t, 33.2, 33.5);
    p.walk = 1 - seg(t, 32.0, 32.3); p.phase = t * 6.5; p.armR = [lerp(-2.6, -0.1, drop), -0.25]; p.elbowR = lerp(-2.0, -0.2, drop); p.armL = [-0.1, 0.1];
    p.eyes = t > 32.3 ? 0.65 : 0.9; p.brow = t > 32.3 ? 1 : 0; p.smile = t > 32.3 ? -0.4 : 0.4; p.tear = seg(t, 33.4, 34.0) * 0.8; p.headPitch = 0.3 * drop; p.spine = 0.15 * drop;
    return { pos: lerp3(from, to, k), yaw: yawTo(from, to), p };
  }
  // the house is done: the family thanks him; the girl hugs him; hand on heart
  const pos: V = [2.7, 0, -1.2];
  if (t < T.hug) { p.smile = 1; p.eyes = 0.8; p.armR = [-0.2, -0.1]; return { pos, yaw: lerp(yawTo(pos, [3.4, 0, -2.2]), 0.5, seg(t, 35.2, 35.8)), p }; }
  p.smile = 1; p.eyes = t > 36.4 ? 0.12 : 0.7; p.armL = [0.5, 0.1]; p.elbowL = -2.35; p.armR = [-0.55, 0.1]; p.elbowR = -0.5; p.headPitch = t < T.last ? 0.2 : -0.05;
  return { pos, yaw: 0.5, p };
}

type Bact = { pos: V; yaw: number; p: BPose; show: boolean };
function bearsAt(t: number, L: Act): [Bact, Bact] {
  const a = bRest(), b = bRest(); a.phase = t * 8; b.phase = t * 8 + 1;
  const off: Bact = { pos: [0, -50, 0], yaw: 0, p: a, show: false };
  const off2: Bact = { pos: [0, -50, 0], yaw: 0, p: b, show: false };
  if (t < T.villain) {   // the "heroes" in the classic telling: playful, laughing
    a.rear = 0.45 + 0.45 * Math.sin(t * 4.5); b.rear = 0.45 + 0.45 * Math.sin(t * 4.5 + Math.PI); a.jaw = 0.6 + 0.4 * Math.sin(t * 9); b.jaw = 0.6 + 0.4 * Math.sin(t * 9 + 1); a.headYaw = 0.25; b.headYaw = -0.25;
    return [{ pos: [-0.55, 0, 0.7], yaw: 0.2, p: a, show: true }, { pos: [0.65, 0, 0.8], yaw: -0.2, p: b, show: true }];
  }
  if (t >= 14.45 && t < T.simple) {   // burst out of the bushes, roar, chase
    const A0: V = [4.3, 0, 2.3], B0: V = [4.7, 0, 1.2], A1: V = [1.55, 0, 2.2], B1: V = [1.75, 0, 1.25];
    if (t < 15.15) { const k = seg(t, 14.45, 15.15); a.walk = 1; b.walk = 1; a.phase = t * 12; b.phase = t * 12 + 1; return [{ pos: lerp3(A0, A1, k), yaw: yawTo(A0, A1), p: a, show: true }, { pos: lerp3(B0, B1, k), yaw: yawTo(B0, B1), p: b, show: true }]; }
    if (t < T.run + 0.2) { const r = seg(t, 15.15, 15.45); a.rear = 0.85 * r; b.rear = 0.8 * r; a.jaw = r; b.jaw = r; a.headPitch = -0.2; return [{ pos: A1, yaw: yawTo(A1, BENCH), p: a, show: true }, { pos: B1, yaw: yawTo(B1, BENCH), p: b, show: true }]; }
    const k = (t - T.run - 0.2) / (T.simple - T.run - 0.2); const A2: V = [-3.0, 0, 2.6], B2: V = [-2.8, 0, 1.9];
    a.walk = 1; b.walk = 1; a.phase = t * 13; b.phase = t * 13 + 1; a.jaw = 0.5; b.jaw = 0.4;
    return [{ pos: lerp3(A1, A2, k), yaw: yawTo(A1, A2), p: a, show: true }, { pos: lerp3(B1, B2, k), yaw: yawTo(B1, B2), p: b, show: true }];
  }
  if (t >= 20.3 && t < T.why) {     // sneak behind the pile, push it over, laugh
    const A: V = [1.1, 0, -1.75], B: V = [1.95, 0, -1.8];
    if (t < T.bad) { const k = seg(t, 20.3, 21.2); a.walk = 1 - k; b.walk = 1 - k; a.phase = t * 6; b.phase = t * 6; a.headPitch = 0.35; b.headPitch = 0.35; a.eyes = 0.55; b.eyes = 0.55;
      return [{ pos: add(A, [-1.4 * (1 - k), 0, -0.4 * (1 - k)]), yaw: Math.PI * 0.05, p: a, show: true }, { pos: add(B, [1.4 * (1 - k), 0, -0.4 * (1 - k)]), yaw: -Math.PI * 0.05, p: b, show: true }]; }
    const up = seg(t, T.bad, 21.8) * (1 - seg(t, 21.85, 22.1)); const push = seg(t, 21.85, 22.15);
    a.rear = 0.9 * up; b.rear = 0.9 * up; a.eyes = 0.6; b.eyes = 0.6;
    if (t > 22.3) { a.rear = 0.55 + 0.25 * Math.sin(t * 7); b.rear = 0.55 + 0.25 * Math.sin(t * 7 + 2); a.jaw = 0.6 + 0.4 * Math.sin(t * 14); b.jaw = 0.6 + 0.4 * Math.sin(t * 14 + 1); a.eyes = 0.3; b.eyes = 0.3; }
    return [{ pos: add(A, [0, 0, 0.35 * push]), yaw: 0.15, p: a, show: true }, { pos: add(B, [0, 0, 0.35 * push]), yaw: -0.15, p: b, show: true }];
  }
  if (t >= T.stop && t < T.moral) {  // block the way to the house
    const A: V = [2.25, 0, -1.95], B: V = [2.95, 0, -1.65]; const up = seg(t, 31.6, 32.2);
    a.rear = 0.85 * up; b.rear = 0.85 * up; a.jaw = t > 32.3 ? 0.7 + 0.3 * Math.sin(t * 10) : 0; b.jaw = t > 32.4 ? 0.7 + 0.3 * Math.sin(t * 10 + 1) : 0;
    return [{ pos: A, yaw: yawTo(A, L.pos), p: a, show: true }, { pos: B, yaw: yawTo(B, L.pos), p: b, show: true }];
  }
  if (t >= T.moral) {    // at the end they watch from the bushes, ashamed
    a.headPitch = 0.4; b.headPitch = 0.45; a.eyes = 0.45; b.eyes = 0.45;
    const A: V = [4.75, 0, -0.75], B: V = [5.05, 0, -1.4];
    return [{ pos: A, yaw: yawTo(A, HOUSE) - 0.3, p: a, show: true }, { pos: B, yaw: yawTo(B, HOUSE) - 0.3, p: b, show: true }];
  }
  return [off, off2];
}

function familyAt(t: number, L: Act): [Act, Act] {
  const m = hRest(), k = hRest(); m.phase = t * 6; k.phase = t * 8; m.smile = 0.4; k.smile = 0.6;
  if (t >= T.fight && t < T.life) {    // walking past on the path; the girl waves back
    const kk = (t - T.fight) / (T.life - T.fight); m.walk = 1; k.walk = 1;
    if (t > 11.7) { k.armR = [-0.2, 2.5]; k.elbowR = -0.35 + 0.35 * Math.sin(t * 12); k.walk = 0.6; k.headYaw = -0.6; m.headYaw = -0.4; }
    return [{ pos: lerp3([-4.6, 0, 4.2], [-1.4, 0, 4.4], kk), yaw: Math.PI / 2, p: m }, { pos: lerp3([-4.2, 0, 3.75], [-1.0, 0, 3.85], kk), yaw: Math.PI / 2, p: k, s: KS }];
  }
  if (t >= T.why && t < T.moral) {    // they watch the house rise (and then the bears)
    const sad = t >= T.stop; const clap = !sad && t > 29.0 ? Math.sin(t * 14) : 0;
    if (!sad && t > 29.0) { k.armR = [-1.3, 0.1 + 0.25 * clap]; k.armL = [-1.3, -0.1 - 0.25 * clap]; k.elbowR = -0.4; k.elbowL = -0.4; k.smile = 1; k.eyes = 0.6; k.mouth = 0.4; }
    m.armR = [-0.8, -0.1]; m.armL = [-0.8, 0.1]; m.elbowR = -1.6; m.elbowL = -1.6; m.smile = sad ? -0.3 : 0.7; k.smile = sad ? -0.4 : k.smile; m.brow = sad ? 1 : 0; k.brow = sad ? 1 : 0;
    const M: V = [4.15, 0, -1.25], K: V = [4.5, 0, -0.85];
    return [{ pos: M, yaw: yawTo(M, L.pos), p: m }, { pos: K, yaw: yawTo(K, L.pos), p: k, s: KS }];
  }
  if (t >= T.moral) {    // at the door; the girl runs to hug him
    const M: V = [3.4, 0, -2.15]; m.armR = [-0.75, -0.1]; m.armL = [-0.75, 0.1]; m.elbowR = -2.3; m.elbowL = -2.3; m.smile = 1; m.eyes = 0.6;   // namaste
    const K0: V = [3.0, 0, -2.0], K1: V = [2.98, 0, -0.92]; const kk = seg(t, 34.8, 35.8);
    k.walk = kk > 0 && kk < 1 ? 1 : 0; k.phase = t * 10; k.smile = 1; k.eyes = 0.5;
    if (kk >= 1) { k.armR = [-1.2, -0.4]; k.armL = [-1.2, 0.4]; k.elbowR = -1.2; k.elbowL = -1.2; k.headPitch = -0.3; }
    return [{ pos: M, yaw: yawTo(M, L.pos), p: m }, { pos: lerp3(K0, K1, kk), yaw: kk >= 1 ? yawTo(K1, L.pos) : yawTo(K0, K1), p: k, s: KS }];
  }
  return [hide(m), { ...hide(k), s: KS }];
}

// ------------------------------------------------------------------ camera
const shakeV = (t: number, amp: number): V => [amp * Math.sin(t * 31), amp * Math.sin(t * 27 + 1), 0];
function camAt(t: number, L: Act): Cam {
  const h = headOf(L);
  if (t < T.villain) { const k = seg(t, 0, T.villain); return { pos: lerp3([0.2, 0.8, 5.8], [0.45, 0.9, 5.1], k), target: [0.1, 0.85, 0.7], fov: 42 }; }
  if (t < T.ask) { const k = seg(t, T.villain, T.ask); return { pos: lerp3([0.35, 0.32, 1.75], [0.22, 0.45, 1.3], k), target: [0, 1.42, 0], fov: 54, roll: 0.12 }; }
  if (t < T.truth) return { ...faceCam(h, 0, lerp(1.45, 1.1, seg(t, T.ask, T.truth)), -0.35), roll: -0.08 };
  if (t < T.close) { const k = seg(t, T.truth, T.close); return { pos: lerp3([0.45, 1.35, -2.4], [0.25, 1.25, -2.2], k), target: [-1.2, 1.15, -1.05], fov: 44 }; }
  if (t < T.sell) return { pos: [-0.2, 0.35, -1.9], target: [-1.15, 1.35, -0.95], fov: 52 };
  if (t < T.fight) return { pos: [-4.4, 1.45, 2.9], target: [-2.5, 1.0, 1.3], fov: 42 };
  if (t < T.life) return { pos: [-2.2, 1.4, 7.6], target: [-2.6, 1.1, 2.4], fov: 50 };
  if (t < T.bears) return { ...faceCam(h, 0, lerp(1.7, 1.45, seg(t, T.life, T.bears)), 0.45, -0.12, 38) };
  if (t < T.run) return { pos: add([-1.3, 1.05, 4.5], shakeV(t, t > 15.2 && t < 15.7 ? 0.05 : 0)), target: [0.9, 0.85, 1.5], fov: 48 };
  if (t < T.simple) return { pos: add(L.pos, [-2.4, 1.0, 2.0]), target: add(L.pos, [0.7, 0.85, -0.2]), fov: 52, roll: 0.18 };
  if (t < 18.9) return { pos: add(L.pos, [0.25, 0.22, 1.35]), target: add(L.pos, [0.05, 0.3, 0]), fov: 52 };
  if (t < T.place) return { pos: [0.9, 1.45, 2.3], target: [1.0, 1.3, -0.2], fov: 44 };
  if (t < 20.4) return { pos: [1.15, 1.6, -2.15], target: add(h, [0, -0.1, 0]), fov: 40 };
  if (t < 22.9) return { pos: add([4.4, 1.5, 1.2], shakeV(t, t > 22.0 && t < 22.6 ? 0.05 : 0)), target: [1.5, 0.55, -0.6], fov: 46 };
  if (t < T.sad) return { pos: [3.3, 2.1, 0.9], target: [1.5, 0.15, 0.6], fov: 46 };
  if (t < T.why) return { ...faceCam(h, 0.35, 1.5, -0.2), roll: 0.06 };
  if (t < T.hammer) { const k = seg(t, T.why, T.hammer); return { pos: lerp3([-0.2, 2.7, 1.8], [0.3, 2.2, 0.9], k), target: [2.9, 0.9, -2.5], fov: 44 }; }
  if (t < T.stop) return { pos: [0.9, 1.5, 1.6], target: [3.05, 1.05, -1.16], fov: 50 };
  if (t < T.slump) return { pos: add(L.pos, rotY([-0.55, 1.2, -2.1], L.yaw)), target: [2.6, 0.85, -1.85], fov: 46 };
  if (t < T.moral) return { ...faceCam(h, L.yaw, 1.5, -0.3), roll: 0.1 };
  if (t < T.hug) return { pos: [-0.2, 1.4, -0.4], target: [3.1, 1.0, -1.9], fov: 40 };
  if (t < T.last) return { pos: [2.1, 1.25, 1.2], target: [3.0, 1.2, -1.4], fov: 40 };
  if (t < T.crane) return { ...faceCam(h, 0.5, 1.35, 0.2), fov: 36 };
  const k = seg(t, T.crane, END); return { pos: lerp3(add(h, rotY([0.2, 0, 1.35], 0.5)), [1.6, 3.4, 5.0], k), target: lerp3(h, [3.9, 1.0, -1.6], k), fov: lerp(36, 46, k) };
}

// ------------------------------------------------------------------ world
const World: React.FC<{ t: number; mode: Mode; L: Act }> = ({ t, mode, L }) => {
  const ground = useMemo(() => new THREE.MeshStandardMaterial({ map: dirtTex(50, "#6e6a40"), roughness: 1, color: "#ffffff" }), []);
  const bark = useMemo(() => new THREE.MeshStandardMaterial({ map: barkTex(1, 3), roughness: 0.95, color: "#ffffff" }), []);
  const logM = useMemo(() => new THREE.MeshStandardMaterial({ map: woodTex(), color: "#9a7650", roughness: 0.9 }), []);
  const endM = useMemo(() => new THREE.MeshStandardMaterial({ color: "#c89a68", roughness: 0.85 }), []);
  const roofM = useMemo(() => plainMat("#7a5a32", 0.95), []);
  const leaves = useLeaves([{ c: [TREE[0] + 0.05, 5.0, TREE[2] - 0.2], r: 1.6, n: 520 }, ...TREES.map(([x, z, s]) => ({ c: [x, 4.4 * s, z] as V, r: 1.7 * s, n: 220 }))], 61, 0.3);
  const grass = useGrass(2600, 23, (r) => {
    const x = -11 + r() * 22, z = -10 + r() * 21;
    const near = (c: V, rad: number) => Math.hypot(x - c[0], z - c[2]) < rad;
    if (near(BENCH, 0.9) || near(PILE, 1.6) || near(CART, 1.1) || near(CARTSPOT, 0.6) || near(TREE, 0.6) || near(CHOP, 0.6)) return null;
    if (Math.abs(x - HOUSE[0]) < HW / 2 + 0.6 && Math.abs(z - HOUSE[2]) < HD / 2 + 0.6) return null;
    if (Math.abs(z - 3.4) < 0.5 && x < -1.5) return null;    // the path
    return [x, z];
  }, 0.3, "#7a9040");
  const notch = mode === "classic" ? 0 : t < T.truth ? 0 : clamp((t - T.truth) / 2.2) * 0.12 + 0.04;
  const rows = houseRows(t);
  const done = t >= T.moral;
  // wood chips from the last two axe hits
  const chips: React.ReactNode[] = [];
  if (t >= T.truth && t < T.sell) {
    const rate = 1.6; const n = Math.floor(t * rate - 0.6);
    for (let h = n; h > n - 2; h--) {
      const hitT = (h + 0.6) / rate; const age = t - hitT; if (age < 0 || age > 0.7) continue;
      const r = rng(h * 13 + 5);
      for (let c = 0; c < 7; c++) {
        const side = rotY(NOTCH_DIR, (r() - 0.5) * 2.2); const v = 1.2 + r() * 1.4; const up = 1.0 + r() * 1.6;
        chips.push(<mesh key={h + "_" + c} position={add(NOTCH, [side[0] * v * age, up * age - 4.9 * age * age, side[2] * v * age])} rotation={[age * 9 + c, age * 7, c]} material={endM}><boxGeometry args={[0.035, 0.01, 0.022]} /></mesh>);
      }
    }
  }
  // the pile: rolls after the push; intact again later (rebuilt)
  const rolled = t >= T.topple && t < T.why ? seg(t, T.topple + 0.1, T.topple + 0.9) : 0;
  const carried = (t >= T.simple && t < T.place) || (t >= T.why && t < 27.9) || (t >= T.stop && t < 33.35);
  const shoulder = add(L.pos, rotY([0.2, 1.52, 0.0], L.yaw));
  const dropT = seg(t, 33.2, 33.5);
  return (
    <group>
      <OutdoorLight name={presetAt(mode)} focus={[1, 0, 0]} />
      <directionalLight position={[-3, 4, 8]} intensity={mode === "gloom" ? 0.5 : 0.7} color="#ffe8d0" />
      <mesh rotation={[-Math.PI / 2, 0, 0]} material={ground}><planeGeometry args={[200, 200]} /></mesh>
      <primitive object={grass} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-6, 0.004, 3.4]}><planeGeometry args={[9, 0.9]} /><meshStandardMaterial color="#8a7454" roughness={1} transparent opacity={0.75} /></mesh>
      {/* the tree he chops, with a growing notch */}
      <Branch a={[TREE[0], -0.1, TREE[2]]} b={[TREE[0] + 0.05, 5.2, TREE[2] - 0.2]} r0={0.32} r1={0.12} m={bark} />
      <Branch a={[TREE[0] + 0.03, 3.6, TREE[2] - 0.1]} b={[TREE[0] + 1.2, 4.6, TREE[2] - 0.5]} r0={0.09} r1={0.04} m={bark} />
      {notch > 0 ? <mesh position={add(NOTCH, [NOTCH_DIR[0] * 0.02, 0, NOTCH_DIR[2] * 0.02])} rotation={[0, Math.atan2(NOTCH_DIR[0], NOTCH_DIR[2]), Math.PI / 4]} material={endM}><boxGeometry args={[notch, notch, 0.08]} /></mesh> : null}
      {chips}
      {TREES.map(([x, z, s], k) => <mesh key={"tr" + k} position={[x, 2.0 * s, z]} material={bark}><cylinderGeometry args={[0.18 * s, 0.3 * s, 4.0 * s, 10]} /></mesh>)}
      <primitive object={leaves} />
      {BUSHES.map(([x, z, s, sd], k) => <group key={"bu" + k} position={[x, 0, z]}><Bush s={s} seed={sd} /></group>)}
      {[[-60, -90, 30], [10, -110, 42], [70, -85, 30], [-90, 20, 36], [90, 30, 34], [-20, 100, 40]].map(([x, z, r], k) => <mesh key={"hill" + k} position={[x, -r * 0.72, z]} scale={[r * 1.6, r, r]} material={plainMat("#4e6238", 1)}><sphereGeometry args={[1, 24, 12]} /></mesh>)}
      {/* bench log */}
      <mesh position={[BENCH[0], 0.2, BENCH[2] - 0.05]} rotation={[0, 0, Math.PI / 2]} material={logM}><cylinderGeometry args={[0.2, 0.2, 1.3, 16]} /></mesh>
      {/* cart with logs */}
      <group position={CART} rotation={[0, 0.4, 0]}>
        <mesh position={[0, 0.55, 0]} material={logM}><boxGeometry args={[1.0, 0.08, 1.4]} /></mesh>
        {[-1, 1].map((s) => <mesh key={"w" + s} position={[s * 0.56, 0.32, 0]} rotation={[0, 0, Math.PI / 2]} material={plainMat("#5a3a20", 0.8)}><cylinderGeometry args={[0.32, 0.32, 0.06, 18]} /></mesh>)}
        {[-1, 1].map((s) => <mesh key={"h" + s} position={[s * 0.4, 0.5, 1.15]} rotation={[0.25, 0, 0]} material={logM}><boxGeometry args={[0.05, 0.05, 1.0]} /></mesh>)}
        {[-0.25, 0, 0.25, -0.12, 0.12].map((x, k) => <mesh key={"cl" + k} position={[x, 0.7 + (k > 2 ? 0.2 : 0), 0]} rotation={[Math.PI / 2, 0, 0]} material={logM}><cylinderGeometry args={[0.11, 0.11, 1.3, 12]} /></mesh>)}
        {t > 10.4 && t < T.fight + 3 ? <mesh position={[0, 1.08, 0]} rotation={[Math.PI / 2, 0, 0]} material={logM}><cylinderGeometry args={[0.11, 0.11, 1.3, 12]} /></mesh> : null}
      </group>
      {t >= T.sell && t < 10.45 ? <mesh position={add(CARTSPOT, rotY([0, lerp(0.95, 1.1, seg(t, T.sell, 10.4)), lerp(0.42, 0.55, seg(t, T.sell, 10.4))], yawTo(CARTSPOT, CART)))} rotation={[0, yawTo(CARTSPOT, CART), Math.PI / 2]} material={logM}><cylinderGeometry args={[0.11, 0.11, 1.2, 12]} /></mesh> : null}
      {/* the woodpile */}
      {PILE_LOGS.map((lg) => {
        const d = rolled * (0.3 + lg.roll * 0.5 + lg.y * 0.6); const y = lerp(lg.y, 0.13, clamp(rolled * 1.6));
        return <mesh key={"pl" + lg.i} position={[PILE[0], y, PILE[2] + lg.z + d]} rotation={[d / 0.13, 0, Math.PI / 2]} material={logM}><cylinderGeometry args={[0.13, 0.13, 1.4, 14]} /></mesh>;
      })}
      {/* the log he carries */}
      {carried ? <group position={t >= T.stop && dropT > 0 ? lerp3(shoulder, add(L.pos, rotY([0.1, 0.12, 0.4], L.yaw)), dropT) : shoulder} rotation={[0, L.yaw + (dropT > 0 && t >= T.stop ? Math.PI / 2 * dropT : 0), 0]}><mesh rotation={[Math.PI / 2, 0, 0]} material={logM}><cylinderGeometry args={[0.1, 0.1, 1.2, 12]} /></mesh></group> : null}
      {t >= 33.5 && t < T.moral ? <mesh position={add(L.pos, rotY([0.1, 0.1, 0.4], L.yaw))} rotation={[0, L.yaw, Math.PI / 2]} material={logM}><cylinderGeometry args={[0.1, 0.1, 1.2, 12]} /></mesh> : null}
      {/* the log house: rows rise as he builds */}
      <group position={HOUSE}>
        {Array.from({ length: Math.ceil(rows) }, (_, r) => {
          const frac = clamp(rows - r); if (frac <= 0) return null; const y = LR + r * 0.2 + (1 - frac) * 0.6;
          const front = r < 7 ? [[-HW / 2, -0.35], [0.35, HW / 2]] : [[-HW / 2, HW / 2]];
          return (
            <group key={"row" + r}>
              <mesh position={[0, y, -HD / 2]} rotation={[0, 0, Math.PI / 2]} material={logM}><cylinderGeometry args={[LR, LR, HW + 0.25, 12]} /></mesh>
              {front.map(([a, b], k) => <mesh key={k} position={[(a + b) / 2, y, HD / 2]} rotation={[0, 0, Math.PI / 2]} material={logM}><cylinderGeometry args={[LR, LR, b - a + (k === 0 ? 0.12 : 0.12), 12]} /></mesh>)}
              {[-1, 1].map((s) => <mesh key={"s" + s} position={[s * HW / 2, y + 0.1, 0]} rotation={[Math.PI / 2, 0, 0]} material={logM}><cylinderGeometry args={[LR, LR, HD + 0.25, 12]} /></mesh>)}
            </group>
          );
        })}
        {done ? <>
          {[-1, 1].map((s) => <mesh key={"roof" + s} position={[0, 2.25, s * 0.55]} rotation={[s * 0.62, 0, 0]} material={roofM}><boxGeometry args={[HW + 0.6, 0.08, 1.45]} /></mesh>)}
          {[-1, 1].map((s) => <mesh key={"gab" + s} position={[s * HW / 2, 2.0, 0]} rotation={[0, Math.PI / 2, 0]} material={logM}><circleGeometry args={[0.95, 3, Math.PI / 2]} /></mesh>)}
          <mesh position={[0, 0.75, HD / 2 - 0.25]}><planeGeometry args={[0.7, 1.4]} /><meshBasicMaterial color="#ffb860" toneMapped={false} /></mesh>
          <pointLight position={[0, 1.0, HD / 2 + 0.6]} intensity={2.2} distance={4} color="#ffb070" />
        </> : null}
      </group>
      {/* halo when he is called simple and honest */}
      {t > 18.5 && t < T.bad ? <mesh position={add(headOf(L), [0, 0.32, 0])} rotation={[Math.PI / 2, 0, 0]} scale={seg(t, 18.5, 18.85)}><torusGeometry args={[0.17, 0.022, 10, 32]} /><meshBasicMaterial color="#ffe070" toneMapped={false} /></mesh> : null}
      {/* glowing heart over him at the moral */}
      {t > 36.1 ? <group position={add(headOf(L), [0, 0.36 + 0.03 * Math.sin(t * 4), 0])} rotation={[0, 0.5, 0]} scale={0.09 * seg(t, 36.1, 36.5)}><Heart glow={0.9} /></group> : null}
    </group>
  );
};

const Scene: React.FC<{ t: number }> = ({ t }) => {
  const mode = modeAt(t);
  const L = lakhaAt(t);
  const [A, B] = bearsAt(t, L);
  const [M, K] = familyAt(t, L);
  const human = (a: Act, look: HLook, key: string) => a.show === false ? null : (
    <group key={key}>
      <group position={a.pos} rotation={[0, a.yaw, 0]} scale={a.s ?? 1}>
        <group position={[0, 0.12 * (a.lie ?? 0), 0]} rotation={[-Math.PI / 2 * (a.lie ?? 0), 0, 0]}><Human look={look} p={a.p} /></group>
      </group>
      <Blob at={a.pos} sx={0.6 * (a.s ?? 1)} />
    </group>
  );
  const bear = (b: Bact, c: typeof BABLU, key: string) => !b.show ? null : (
    <group key={key}><group position={b.pos} rotation={[0, b.yaw, 0]} scale={BS}><Bear p={b.p} fur={c.fur} hi={c.hi} snout={c.snout} chest={null} scarf={c.scarf} /></group><Blob at={b.pos} sx={0.9} sz={1.3} yaw={b.yaw} /></group>
  );
  return (
    <>
      <CameraRig cam={camAt(t, L)} />
      <World t={t} mode={mode} L={L} />
      {human(L, LAKHA, "lakha")}
      {human(M, MOM, "mom")}
      {human(K, KID, "kid")}
      {bear(A, BABLU, "bablu")}
      {bear(B, DABLU, "dablu")}
    </>
  );
};

// ------------------------------------------------------------------ 2D signs for key words (emoji pops)
type Sg = { t: number; e: string; x: number; y: number; s?: number; d?: number; over?: string };
const SIGNS: Sg[] = [
  { t: 1.3, e: "🐻", x: 360, y: 560, s: 130, d: 1.4 }, { t: 1.82, e: "🐻", x: 720, y: 540, s: 130, d: 0.9 },
  { t: 3.76, e: "😈", x: 540, y: 300, s: 170, d: 1.6 },
  { t: 4.9, e: "✨", x: 610, y: 470, s: 110, d: 0.8 },
  { t: 6.54, e: "❓", x: 800, y: 560, s: 200, d: 1.1 },
  { t: 10.04, e: "💰", x: 760, y: 620, s: 150, d: 1.0 },
  { t: 11.32, e: "👊", x: 820, y: 520, s: 140, d: 1.2, over: "🚫" },
  { t: 12.82, e: "☀️", x: 820, y: 360, s: 150, d: 1.2 },
  { t: 15.4, e: "🐾", x: 760, y: 560, s: 140, d: 0.9 },
  { t: 16.66, e: "💢", x: 640, y: 520, s: 140, d: 1.0 },
  { t: 22.2, e: "👿", x: 760, y: 470, s: 140, d: 1.2 },
  { t: 25.14, e: "💔", x: 760, y: 480, s: 160, d: 0.7 },
  { t: 30.22, e: "🏠", x: 760, y: 420, s: 160, d: 1.0 },
  { t: 33.38, e: "✋", x: 300, y: 520, s: 160, d: 0.8 },
  { t: 38.62, e: "🙏", x: 780, y: 520, s: 130, d: 1.3 },
];
const Signs: React.FC<{ t: number }> = ({ t }) => (
  <>
    {SIGNS.map((g, i) => {
      const d = g.d ?? 1.2; const a = t - g.t; if (a < 0 || a > d) return null;
      const pop = a < 0.25 ? (() => { const x = a / 0.25 - 1; return 1 + 2.6 * x ** 3 + 1.6 * x ** 2; })() : 1;
      const op = Math.min(1, (d - a) / 0.25); const s = g.s ?? 140;
      return (
        <div key={i} style={{ position: "absolute", left: g.x - s / 2, top: g.y - s / 2 - a * 30, width: s, height: s, fontSize: s * 0.82, lineHeight: `${s}px`, textAlign: "center", transform: `scale(${pop})`, opacity: op, fontFamily: "'Noto Color Emoji'", filter: "drop-shadow(0 6px 10px rgba(0,0,0,0.45))" }}>
          {g.e}{g.over ? <span style={{ position: "absolute", left: 0, top: 0, width: s, height: s }}>{g.over}</span> : null}
        </div>
      );
    })}
  </>
);
// old-TV frame for the "cartoon everyone watched" opening
const TVFrame: React.FC<{ t: number }> = ({ t }) => {
  const o = 1 - seg(t, T.rew, T.truth);
  if (o <= 0) return null;
  return (
    <AbsoluteFill style={{ opacity: o }}>
      <div style={{ position: "absolute", left: 36, top: 150, right: 36, bottom: 470, borderRadius: 70, boxShadow: "0 0 0 900px #17110b, inset 0 0 90px rgba(0,0,0,0.75)", border: "10px solid #3a2a1a" }} />
      <AbsoluteFill style={{ background: "repeating-linear-gradient(0deg, rgba(0,0,0,0.12) 0px, rgba(0,0,0,0.12) 2px, transparent 2px, transparent 6px)" }} />
    </AbsoluteFill>
  );
};

export const Lakha3D: React.FC = () => {
  const frame = useCurrentFrame(); const t = frame / FPS; const mode = modeAt(t); const grade = gradeAt(mode);
  const shake = Math.max(0, 1 - Math.abs(t - 15.3) / 0.25) * 0.7 + Math.max(0, 1 - Math.abs(t - 22.25) / 0.3) * 0.8;
  const rewind = t > T.rew && t < T.truth;
  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <AbsoluteFill style={{ filter: gradeFilter(grade, frame), transform: layerTransform(frame, grade, rewind, shake) }}>
        <ThreeCanvas width={1080} height={1920} camera={{ fov: 40, position: [0, 2, 6] }}><Scene t={t} /></ThreeCanvas>
      </AbsoluteFill>
      <TVFrame t={t} />
      <Signs t={t} />
      <Overlay t={t} frame={frame} subs={SUBS} grade={grade} cuts={CUTS} flashes={[T.truth, T.moral]} end={END} rewind={rewind} shake={shake} />
      <div style={{ position: "absolute", left: 0, right: 0, top: 1560, textAlign: "center", fontFamily: "sans-serif", fontWeight: 700, fontSize: 28, color: "rgba(255,255,255,0.45)" }}>@anshul_rathaur47</div>
    </AbsoluteFill>
  );
};
