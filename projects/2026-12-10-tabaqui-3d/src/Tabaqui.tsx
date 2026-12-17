import * as THREE from "three";
import { useMemo } from "react";
import { ThreeCanvas } from "@remotion/three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { Branch, MLook, MPose, Monkey, WPose, Wolf, barkTex, clamp, dirtTex, lerp, mRest, mat, plainMat, rng, seg, useGrass, useLeaves, wRest } from "./Real";
import { Blob, Cam, CameraRig, Grade, OutdoorLight, Overlay, Sub, V, add, arc, gradeFilter, layerTransform, lerp3, rotY, yawTo } from "./Stage";
import { BPose, Bear, Bush, bRest } from "./Bear";
import { EPose, Elephant, eRest } from "./ElephantAnt";
import { GPose, SHERKHAN_OLD, SHERKHAN_YOUNG, Tiger, TigerLook, gRest } from "./Tiger";
import { JLook, JPose, Jackal, MeatBone, PUP, TABAQUI, jHead, jRest } from "./Jackal";

// "Tabaqui aur Sher Khan": the jungle calls the jackal a flatterer (sepia); he follows the tiger to repay an old debt;
// the wild dogs come and he alone runs to warn him (slowmo); ◀◀ years ago the tiger saved him as a pup (memory);
// the moral at sunset on the rock (golden).

export const DURATION = 2175;
const FPS = 30;
const END = DURATION / FPS;

const SUBS: Sub[] = [
  [0.0, 4.44, "जंगल के सब जानवर तबाकी को शेरखान का चापलूस गीदड़ कहते थे,"],
  [4.48, 6.56, "पर वो मुफ़्त के टुकड़ों के लिए नहीं,"],
  [6.6, 9.9, "एक पुराना कर्ज़ उतारने के लिए शेरखान के पीछे घूमता था।"],
  [9.94, 13.94, "हर शिकार के बाद तबाकी चुपचाप शेरखान के पास बैठ जाता"],
  [13.96, 15.98, "और बची हुई हड्डियाँ उठा लेता।"],
  [16.04, 19.98, "जानवर हँसते थे कि इस गीदड़ में ना शर्म है, ना इज़्ज़त।"],
  [20.02, 23.38, "शेरखान कभी उसे डाँट देता, कभी अनदेखा कर देता,"],
  [23.42, 26.46, "पर तबाकी उसका साथ कभी नहीं छोड़ता था।"],
  [26.5, 30.46, "एक दिन ख़बर आई कि जंगली कुत्तों का झुंड इलाके में घुस आया है।"],
  [30.5, 32.62, "सब जानवर जान बचाकर भागे,"],
  [32.66, 36.22, "पर तबाकी सबसे पहले दौड़कर शेरखान के पास पहुँचा"],
  [36.26, 38.32, "और उसे समय रहते वॉर्निंग दी।"],
  [38.36, 40.78, "शेरखान ने उसकी हाँफती आँखों में देखा"],
  [40.82, 42.5, "और उसे सब याद आ गया।"],
  [42.54, 47.6, "बरसों पहले एक नन्हे गीदड़ को इन्हीं कुत्तों ने चारों तरफ़ से घेर लिया था।"],
  [47.64, 50.24, "तब शेरखान अकेला उनसे भिड़ गया था"],
  [50.28, 51.6, "और उसकी जान बचाई थी।"],
  [51.64, 53.68, "तबाकी वो दिन नहीं भूला था।"],
  [53.72, 58.16, "असल में तबाकी पूरी ज़िंदगी उसी एक एहसान का कर्ज़ चुकाता रहा।"],
  [58.2, 61.7, "याद रखो, लोग हमारे साथ रहने की वजह नहीं,"],
  [61.74, 63.28, "सिर्फ़ हमारी हालत देखते हैं।"],
  [63.32, 65.44, "और सच्चा एहसानमंद वही है,"],
  [65.48, 67.64, "जो किसी के भूल जाने के बाद भी"],
  [67.68, 70.4, "उसका साथ निभाता है।"],
];

// shot starts (s), from the Whisper word times
const T = {
  laugh: 2.25, twist: 4.48, karz: 6.6, karzSign: 7.25, shikar: 9.94, haddi: 13.96, hanste: 16.04, hanste2: 18.1,
  daant: 20.02, andekha: 21.9, saath: 23.42, khabar: 26.5, kutte: 28.0, bhage: 30.5, daud: 32.66, pahuncha: 34.5,
  warn: 36.26, aankh: 38.36, aankh2: 39.6, yaad: 40.82, rewind: 41.9, barson: 42.54, gher2: 45.2, bhid: 47.64, land: 48.35,
  jaan: 50.28, bhula: 51.64, asal: 53.72, karz2: 56.0, moral: 58.2, haalat: 61.74, sachcha: 63.32, end: END,
};

type Mode = "sepia" | "now" | "danger" | "rewind" | "memory" | "eve" | "moral";
const modeAt = (t: number): Mode => t < T.twist ? "sepia" : t < T.kutte ? "now" : t < T.rewind ? "danger" : t < T.barson ? "rewind"
  : t < T.bhula ? "memory" : t < T.asal ? "eve" : "moral";
const gradeAt = (m: Mode): Grade => m === "sepia" || m === "rewind" ? "sepia" : m === "danger" ? "slowmo" : m === "memory" ? "memory" : m === "moral" ? "golden" : "normal";

// ------------------------------------------------------------------ cast (our own designs)
const LANGUR: MLook = { fur: "#a8a298", furLow: "#88827a", chest: "#dcd4c6", face: "#1e1916" };
const DHOLE: [string, string, string] = ["#a8481a", "#3a1c0e", "#e6cfb2"];

type TA = { pos: V; yaw: number; p: GPose; s: number; look: TigerLook };
type JA = { pos: V; yaw: number; p: JPose; s: number; look?: JLook; pup?: boolean; bone?: boolean };
type DA = { pos: V; yaw: number; p: WPose; s: number; glow: number };
type MA = { pos: V; yaw: number; p: MPose; s: number; pitch?: number };
type BA = { pos: V; yaw: number; p: BPose; s: number };
type EA = { pos: V; yaw: number; p: EPose; s: number };
type Sign = { kind: "boneNo" | "warn" | "heart"; pos: V; s: number; o: number };
type Thread = { a: V; b: V; k: number; glow: number };
type Stage = { cam: Cam; light: string; tigers: TA[]; jackals: JA[]; dholes: DA[]; monkeys: MA[]; bears: BA[]; elephants: EA[];
  signs: Sign[]; threads: Thread[]; birds: number; stoneBone: boolean };
const empty = (cam: Cam, light: string): Stage => ({ cam, light, tigers: [], jackals: [], dholes: [], monkeys: [], bears: [], elephants: [], signs: [], threads: [], birds: 0, stoneBone: false });

/** world position of a tiger's eyes */
const tHead = (a: TA): V => {
  const p = a.p, s = a.s, low = Math.max(p.lie, p.fall);
  const bodyY = lerp(lerp(0.8 - p.crouch * 0.22, 0.34, low), 0.5, p.sit * (1 - low)), pitch = -0.55 * p.sit * (1 - low);
  const oy = 0.33 - p.crouch * 0.08, oz = 0.8 + p.crouch * 0.03;
  const y = oy * Math.cos(pitch) - oz * Math.sin(pitch), z = oy * Math.sin(pitch) + oz * Math.cos(pitch);
  return add(a.pos, rotY([0, (bodyY + y + 0.05) * s, (z + 0.12) * s], a.yaw));
};
const jH = (a: JA): V => jHead(a.pos, a.yaw, a.s, a.p, a.pup);
const look = (pos: V, target: V, fov = 40): Cam => ({ pos, target, fov });
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const scl = (a: V, k: number): V => [a[0] * k, a[1] * k, a[2] * k];
const norm = (a: V): V => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return scl(a, 1 / l); };
const walkTo = (a: V, b: V, t: number, t0: number, t1: number): V => lerp3(a, b, clamp((t - t0) / (t1 - t0)));
const lerpAng = (a: number, b: number, k: number) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * k; };

// ------------------------------------------------------------------ places
const ROCK: V = [0, 1.02, -8.25];
/** ground height on the rock ridge (matches the icosahedrons in Jungle) */
const rockY = (x: number, z: number) => {
  const e = (cx: number, cz: number, rx: number, rz: number, y0: number, h: number) => { const q = 1 - ((x - cx) / rx) ** 2 - ((z - cz) / rz) ** 2; return q > 0 ? y0 + h * 0.96 * Math.sqrt(q) : 0; };
  return Math.max(0, e(ROCK[0], ROCK[2], 1.9, 1.5, 0.32, 0.72), e(ROCK[0] - 1.4, ROCK[2] + 0.4, 0.9, 0.8, 0.2, 0.5));
};
const onRock = (x: number, z: number): V => [x, rockY(x, z), z];
// the langurs' branch: from the trunk of the tree at (-3.4, 3.4) toward the clearing
const BR_A: V = [-3.3, 1.5, 3.4], BR_B: V = [-1.25, 1.62, 3.02];
const onBranch = (x: number): V => { const k = (x - BR_A[0]) / (BR_B[0] - BR_A[0]); const p = lerp3(BR_A, BR_B, k); return [p[0], p[1] + lerp(0.11, 0.05, k) - 0.01, p[2]]; };
const L1 = onBranch(-2.5), L2 = onBranch(-1.95);
const SK_ROCK = onRock(0.35, -8.55), SK_YAW = -0.9;   // lying on the rock, facing the jackal
const TAB_ROCK = onRock(-0.95, -7.5);
const STONE: V = [-0.5, 0, 0.62];                  // flat stone with the leftover bone (shot F)

/** tiger head, jackal head, unit axis jackal->tiger (flat), its perpendicular toward the open clearing, and the midpoint */
const axisOf = (sk: TA, tb: JA) => {
  const sh = tHead(sk), jh = jH(tb), d = sub(sh, jh), axis = norm([d[0], 0, d[2]]);
  let perp = rotY(axis, Math.PI / 2); if (perp[2] < 0) perp = scl(perp, -1);
  return { sh, jh, axis, perp, mid: lerp3(sh, jh, 0.5) };
};

// ------------------------------------------------------------------ poses
const tiger = (pos: V, yaw: number, look: TigerLook = SHERKHAN_OLD, s = 1) => ({ pos, yaw, p: gRest(), s, look } as TA);
const jackal = (pos: V, yaw: number, s = 1.08) => ({ pos, yaw, p: jRest(), s } as JA);
const langurs = (st: Stage, t: number, mood: "laugh" | "alarm" | "gossip", face: V) => {
  [L1, L2].forEach((pos, k) => {
    const p = mRest(), yaw = yawTo(pos, face);
    if (mood === "laugh") {
      const h = Math.abs(Math.sin(t * 9 + k * 1.3));
      p.grin = 1; p.mouth = 0.4 + 0.5 * h; p.eyes = 0.25; p.brow = -0.2; p.lean = 0.1 + 0.15 * h; p.headTilt = 0.15 * Math.sin(t * 5 + k);
      if (k === 0) { p.armR = [-1.35, -0.1]; p.elbowR = -0.15; p.armL = [0.2, 0.35]; p.elbowL = -1.6; }
      else { p.armL = [-0.8, 0.15]; p.elbowL = -2.3; p.armR = [0.25, -0.35]; p.elbowR = -1.5; p.headYaw = -0.35; }
    } else if (mood === "alarm") {
      p.mouth = 0.6 + 0.4 * Math.abs(Math.sin(t * 7)); p.brow = 0.8; p.eyes = 1.15; p.grin = 0; p.armL = [-2.6, 0.35]; p.armR = [-2.6, -0.35]; p.elbowL = -0.3; p.elbowR = -0.3; p.headPitch = -0.35; p.lean = -0.05;
    } else {
      p.grin = 0.55; p.mouth = 0.2 + 0.2 * Math.abs(Math.sin(t * 6 + k)); p.eyes = 0.6; p.headYaw = k === 0 ? 0.55 : -0.55; p.lean = 0.25;
      if (k === 1) { p.armL = [-0.7, 0.1]; p.elbowL = -2.4; }
    }
    st.monkeys.push({ pos, yaw, p, s: 1.3 });
  });
};

// ------------------------------------------------------------------ shots
function stageAt(t: number): Stage {
  // ---- A: the tiger walks, the jackal trots behind (sepia: what the jungle says)
  if (t < T.laugh) {
    const sk = tiger([-0.6 + 0.9 * t, 0, -0.3], Math.PI / 2); sk.p.walk = 1; sk.p.phase = t * 5; sk.p.tail = 0.45; sk.p.eyes = 0.85; sk.p.brow = 0.3;
    const tb = jackal([sk.pos[0] - 1.75, 0, -0.05], Math.PI / 2); tb.p.walk = 1; tb.p.phase = t * 9; tb.p.ears = 0.15; tb.p.tail = 0.35; tb.p.headPitch = 0.1;
    const st = empty(look([sk.pos[0] + 3.9, 0.9, 1.8], [sk.pos[0] - 0.45, 0.55, -0.2], 46), "day");
    st.tigers.push(sk); st.jackals.push(tb); return st;
  }
  // ---- B: langurs on a branch point and laugh: "chaploos geedad"
  if (t < T.twist) {
    const st = empty(look(lerp3([-1.2, 1.55, 0.75], [-1.35, 1.6, 1.05], seg(t, T.laugh, T.twist)), [-2.2, 1.85, 3.2], 40), "day");
    langurs(st, t, "laugh", [0.5, 0, -0.3]); return st;
  }
  // ---- C: close on Tabaqui walking; not for free scraps (a bone, crossed out)
  if (t < T.karz) {
    const tb = jackal([-2.0 + 0.75 * (t - T.twist), 0, 0], Math.PI / 2); tb.p.walk = 1; tb.p.phase = t * 9; tb.p.brow = -0.15; tb.p.eyes = 0.9; tb.p.tail = 0.35; tb.p.headPitch = 0.05;
    const h = jH(tb), st = empty(look(add(h, [1.0, 0.05, 0.5]), add(h, [0.1, -0.02, 0.05]), 38), "day");
    st.jackals.push(tb);
    const k = seg(t, 5.4, 5.75);
    if (k > 0) st.signs.push({ kind: "boneNo", pos: add(h, [0.2, 0.21, -0.02]), s: 0.42 * k, o: k });
    // Sher Khan ahead, out of focus
    const sk = tiger([tb.pos[0] + 1.9, 0, -0.45], Math.PI / 2); sk.p.walk = 1; sk.p.phase = t * 5; st.tigers.push(sk);
    return st;
  }
  // ---- D: he follows to repay an old debt: a golden thread ties him to the tiger
  if (t < T.shikar) {
    const sk = tiger([-1.0 + 0.85 * (t - T.karz), 0, -0.45], Math.PI / 2); sk.p.walk = 1; sk.p.phase = t * 5; sk.p.tail = 0.4;
    const tb = jackal([sk.pos[0] - 2.4, 0, -0.15], Math.PI / 2); tb.p.walk = 1; tb.p.phase = t * 9; tb.p.tail = 0.45; tb.p.eyes = 0.95;
    const st = empty(look(add(tb.pos, [-1.5, 0.85, 1.1]), [tb.pos[0] + 1.25, 0.5, -0.3], 46), "day");
    st.tigers.push(sk); st.jackals.push(tb);
    const k = seg(t, T.karzSign, T.karzSign + 0.8);
    if (k > 0) st.threads.push({ a: add(tb.pos, [0.28, 0.5, 0]), b: add(sk.pos, [-0.78, 0.92, 0]), k, glow: 0.7 + 0.3 * Math.sin(t * 6) });
    return st;
  }
  // ---- E: after every hunt the jackal sits quietly near the tiger
  if (t < T.haddi) {
    const sk = tiger([0.55, 0, -1.3], -0.55); sk.p.lie = 1; sk.p.eyes = 0.7; sk.p.mouth = 0.12 * Math.max(0, Math.sin(t * 3)); sk.p.headPitch = 0.12; sk.p.tail = 0.2;
    const a: V = [-1.75, 0, 0.75], b: V = [-0.55, 0, 0.15];
    const tb = jackal(walkTo(a, b, t, T.shikar, 11.6), 0); const sitK = seg(t, 11.7, 12.4);
    tb.yaw = lerp(yawTo(a, b), yawTo(b, sk.pos), seg(t, 11.3, 11.9)); tb.p.walk = 1 - seg(t, 11.3, 11.7); tb.p.phase = t * 9; tb.p.sit = sitK;
    tb.p.headPitch = 0.25 * sitK; tb.p.eyes = 0.85; tb.p.ears = 0.4; tb.p.tail = 0.2;
    const st = empty(look(lerp3([0.45, 0.95, 3.3], [0.3, 0.82, 2.85], seg(t, T.shikar, T.haddi)), [-0.05, 0.38, -0.5], 46), "day");
    st.tigers.push(sk); st.jackals.push(tb); return st;
  }
  // ---- F: ...and picks up the leftover bone
  if (t < T.hanste) {
    const base: V = [-0.55, 0, 0.15], yaw0 = yawTo(base, [0.55, 0, -1.3]);
    const tb = jackal(base, yaw0); const up = seg(t, 13.98, 14.4), down = seg(t, 14.45, 14.95) * (1 - seg(t, 15.15, 15.55));
    tb.p.sit = 1 - up; tb.p.lie = 0.5 * down; tb.p.headPitch = 1.05 * down; tb.p.ears = 0.45; tb.p.tail = 0.15; tb.p.eyes = 0.8;
    const turn = seg(t, 15.45, 16.0); tb.yaw = yaw0 + 2.3 * turn; tb.p.walk = turn; tb.p.phase = t * 9;
    const got = t > 15.05; tb.bone = got;
    const st = empty(look(add(base, rotY([1.35, 0.45, 1.2], yaw0)), add(base, rotY([0, 0.28, 0.3], yaw0)), 40), "day");
    st.jackals.push(tb); st.stoneBone = !got;
    const sk = tiger([0.55, 0, -1.3], -0.55); sk.p.lie = 1; sk.p.eyes = 0.6; st.tigers.push(sk);
    return st;
  }
  // ---- G1: the langurs laugh at him
  if (t < T.hanste2) {
    const st = empty(look(lerp3([-2.05, 1.25, 1.05], [-1.95, 1.3, 1.3], seg(t, T.hanste, T.hanste2)), [-2.2, 1.85, 3.2], 42), "day");
    langurs(st, t, "laugh", [-0.4, 0, 0.6]); return st;
  }
  // ---- G2: from behind the langurs: the jackal passes below with the bone, head low
  if (t < T.daant) {
    const a: V = [-1.0, 0, 2.35], b: V = [-2.6, 0, 2.45];
    const tb = jackal(walkTo(a, b, t, T.hanste2, T.daant), yawTo(a, b)); tb.p.walk = 1; tb.p.phase = t * 9; tb.p.headPitch = 0.3; tb.p.ears = 0.8; tb.p.tail = 0.05; tb.p.eyes = 0.7; tb.p.brow = -0.4; tb.bone = true;
    const st = empty(look([-1.75, 1.05, -0.7], [-2.0, 1.05, 3.0], 48), "day");
    st.jackals.push(tb); langurs(st, t, "laugh", tb.pos); return st;
  }
  // ---- H: the tiger snarls at him; he cowers
  if (t < T.andekha) {
    const tb = jackal([-0.15, 0, 0.75], 0), skPos: V = [0.6, 0, -0.5]; tb.yaw = yawTo(tb.pos, skPos);
    const c = seg(t, 20.25, 20.5); tb.p.lie = 0.6 * c; tb.p.ears = c; tb.p.tail = 0; tb.p.eyes = lerp(1, 0.45, c); tb.p.brow = -0.6 * c; tb.p.headPitch = 0.2 * c;
    const sk = tiger(skPos, yawTo(skPos, tb.pos)); const r = seg(t, 20.25, 20.45) * (1 - seg(t, 21.4, 21.8));
    sk.p.mouth = r; sk.p.brow = 0.4 + 0.6 * r; sk.p.ears = 0.7 * r; sk.p.headPitch = 0.15; sk.p.crouch = 0.15 * r;
    const st = empty(look(add(tb.pos, rotY([0.55, 0.36, -1.05], tb.yaw)), add(tHead(sk), [0, -0.15, 0]), 44), "day");
    st.tigers.push(sk); st.jackals.push(tb); return st;
  }
  // ---- I: ...or ignores him and walks away
  if (t < T.saath) {
    const tb = jackal([-0.15, 0, 0.75], 0), skPos: V = [0.6, 0, -0.5]; tb.yaw = yawTo(tb.pos, skPos);
    const rise = seg(t, 22.3, 22.9); tb.p.lie = 0.6 * (1 - rise); tb.p.sit = rise; tb.p.ears = 1 - 0.7 * rise; tb.p.eyes = 0.8; tb.p.brow = -0.5; tb.p.tail = 0.1; tb.p.headPitch = -0.1 * rise;
    const turn = seg(t, T.andekha, 22.45), away: V = [1.6, 0, -3.6];
    const sk = tiger(walkTo(skPos, away, t, 22.35, T.saath + 0.6), lerpAng(yawTo(skPos, tb.pos), yawTo(skPos, away), turn));
    sk.p.walk = seg(t, 22.2, 22.5); sk.p.phase = t * 5; sk.p.tail = 0.35; sk.p.brow = 0.3;
    const st = empty(look([-0.8, 0.48, 1.75], [0.8, 0.65, -2.0], 40), "day");
    st.tigers.push(sk); st.jackals.push(tb); return st;
  }
  // ---- J: but he never leaves him: low tracking shot behind the jackal
  if (t < T.khabar) {
    const a: V = [-0.15, 0, 0.75], b: V = [1.2, 0, -2.6];
    const tb = jackal(walkTo(a, b, t, T.saath, T.khabar), yawTo(a, b)); tb.p.walk = 1; tb.p.phase = t * 9; tb.p.tail = 0.6; tb.p.ears = 0.1;
    const sk = tiger(walkTo([1.75, 0, -3.9], [2.6, 0, -6.4], t, T.saath, T.khabar), yawTo([1.75, 0, -3.9], [2.6, 0, -6.4])); sk.p.walk = 1; sk.p.phase = t * 5;
    const st = empty(look(add(tb.pos, rotY([0.45, 0.3, -1.55], tb.yaw)), add(tb.pos, rotY([0, 0.42, 2.6], tb.yaw)), 46), "day");
    st.tigers.push(sk); st.jackals.push(tb); return st;
  }
  // ---- K: one day the news came: a langur shrieks the alarm
  if (t < T.kutte) {
    const st = empty(look([-2.15, 0.95, 2.05], [-2.35, 2.05, 3.25], 44), "day");
    langurs(st, t, "alarm", [0.5, 0, -2]); st.birds = seg(t, 26.7, 28.0); return st;
  }
  // ---- L: the wild dog pack pours through the grass (slowmo red)
  if (t < T.bhage) {
    const st = empty(look(lerp3([0.6, 0.32, 2.6], [0.5, 0.3, 2.3], seg(t, T.kutte, T.bhage)), [0, 0.45, -1.5], 44), "day");
    const offs: [number, number][] = [[-0.9, 0], [-0.25, 0.7], [0.45, -0.3], [1.05, 0.5], [-0.55, 1.4], [0.75, 1.6]];
    offs.forEach(([x, dz], k) => { const p = wRest(); p.run = 1; p.phase = t * 13 + k * 1.7; p.mouth = 0.6; p.ears = 0.3; p.tail = 0.2; p.headPitch = 0.1;
      st.dholes.push({ pos: [x, 0, -7.0 - dz + 3.0 * (t - T.kutte)], yaw: 0.05 * Math.sin(k), p, s: 0.82, glow: 1.4 }); });
    return st;
  }
  // ---- M: every animal runs for its life
  if (t < T.daud) {
    const u = t - T.bhage;
    const st = empty(look([0.7, 1.35, 4.3], [0, 0.85, -1.0], 50), "day");
    const bp = bRest(); bp.walk = 1; bp.phase = t * 11; bp.jaw = 0.3;
    st.bears.push({ pos: [2.2 - 2.2 * u, 0, -0.5], yaw: -Math.PI / 2, p: bp, s: 1.0 });
    const ep = eRest(); ep.walk = 1; ep.phase = t * 4; ep.trunk = 1; ep.mouth = 0.8; ep.ears = 0.6; ep.smile = 0;
    st.elephants.push({ pos: [1.2 - 1.3 * u, 0, -3.4], yaw: -Math.PI / 2, p: ep, s: 0.85 });
    [0, 1].forEach((k) => { const p = mRest(); p.armL = [-1.2 + Math.sin(t * 14 + k) * 0.8, 0.2]; p.armR = [-1.2 - Math.sin(t * 14 + k) * 0.8, -0.2]; p.mouth = 0.6; p.eyes = 1.15; p.brow = 0.6;
      st.monkeys.push({ pos: [1.8 - 2.8 * u - k * 0.7, Math.abs(Math.sin(t * 7 + k)) * 0.12, 0.6 + k * 0.4], yaw: -Math.PI / 2, p, s: 1.2, pitch: 0.95 }); });
    st.birds = 0.5 + 0.4 * seg(t, T.bhage, T.daud); return st;
  }
  // ---- N1: but Tabaqui runs the other way, toward the tiger
  if (t < T.pahuncha) {
    const tb = jackal([-2.6 + 3.3 * (t - T.daud), 0, 0.2], Math.PI / 2); tb.p.run = 1; tb.p.phase = t * 16; tb.p.ears = 0.55; tb.p.tail = 0.5; tb.p.pant = 0.6; tb.p.brow = 0.3;
    const st = empty(look([tb.pos[0] + 0.6, 0.55, 2.9], [tb.pos[0] + 0.25, 0.4, 0.2], 44), "day");
    const bp = bRest(); bp.walk = 1; bp.phase = t * 11; st.bears.push({ pos: [tb.pos[0] + 2.6 - 4.0 * (t - T.daud), 0, -3.8], yaw: -Math.PI / 2, p: bp, s: 1.0 });
    st.jackals.push(tb); return st;
  }
  // ---- N2: he reaches the rock where Sher Khan sleeps
  if (t < T.warn) {
    const a: V = [-2.7, 0, -4.9], b: V = [TAB_ROCK[0], 0, TAB_ROCK[2]];
    const k = clamp((t - T.pahuncha) / (36.05 - T.pahuncha)); const x = lerp(a[0], b[0], k), z = lerp(a[2], b[2], k);
    const tb = jackal([x, rockY(x, z), z], yawTo(a, b)); tb.p.run = 1 - seg(t, 35.8, 36.1); tb.p.phase = t * 16; tb.p.pant = 0.7; tb.p.ears = 0.4;
    const sk = tiger(SK_ROCK, SK_YAW); sk.p.lie = 1; sk.p.eyes = 0; sk.p.headPitch = 0.25; sk.p.tail = 0.15;
    const st = empty(look([-0.55, 1.35, -2.3], [-0.45, 0.95, -7.0], 46), "day");
    st.tigers.push(sk); st.jackals.push(tb); return st;
  }
  // ---- O: he yelps the warning; the tiger wakes
  if (t < T.aankh) {
    const sk = tiger(SK_ROCK, SK_YAW); const wake = seg(t, 36.85, 37.2);
    const tb = jackal(TAB_ROCK, 0); tb.yaw = yawTo(TAB_ROCK, tHead(sk)); const yelp = seg(t, 36.3, 36.4) * (1 - seg(t, 37.7, 37.9));
    tb.p.mouth = yelp * (0.45 + 0.55 * Math.abs(Math.sin(t * 9))); tb.p.headPitch = -0.25 * yelp; tb.p.ears = 0.1; tb.p.tail = 0.5; tb.p.pant = 0.6 * (1 - yelp); tb.p.brow = 0.4;
    sk.p.lie = 1; sk.p.eyes = wake; sk.p.headPitch = lerp(0.25, -0.05, wake); sk.p.ears = 0.3 * wake; sk.p.brow = 0.35 * wake;
    const { mid, perp } = axisOf(sk, tb);
    const st = empty(look(add(mid, add(scl(perp, 2.3), [0, 0.22, 0])), mid, 42), "day");
    st.tigers.push(sk); st.jackals.push(tb);
    const w = seg(t, 36.4, 36.6); if (w > 0) st.signs.push({ kind: "warn", pos: add(jH(tb), [0, 0.32, 0]), s: 0.5 * w * (1 + 0.08 * Math.sin(t * 14)), o: w });
    return st;
  }
  // ---- P: he looks into the panting jackal's eyes (over the tiger's shoulder, then the reverse)
  if (t < T.yaad) {
    const sk = tiger(SK_ROCK, SK_YAW); sk.p.lie = 1; sk.p.eyes = 0.95; sk.p.headPitch = -0.05;
    const tb = jackal(TAB_ROCK, 0); tb.yaw = yawTo(TAB_ROCK, tHead(sk)); tb.p.pant = 1; tb.p.phase = t * 9; tb.p.eyes = 1.1; tb.p.brow = -0.45; tb.p.ears = 0.1; tb.p.headPitch = -0.2;
    const { sh, jh, axis, perp } = axisOf(sk, tb);
    const st = empty(t < T.aankh2
      ? look(add(jh, add(scl(norm(add(scl(axis, Math.cos(1.0)), scl(perp, Math.sin(1.0)))), 1.2), [0, 0.1, 0])), add(jh, [0, 0.01, 0]), 34)
      : look(add(jh, add(add(scl(axis, -0.6), scl(perp, 0.26)), [0, 0.2, 0])), add(sh, [0, -0.03, 0]), 34), "day");
    sk.p.brow = t < T.aankh2 ? 0.25 : lerp(0.25, -0.35, seg(t, 39.9, 40.6));
    st.tigers.push(sk); st.jackals.push(tb); return st;
  }
  // ---- Q: and he remembered everything: push into the tiger's eye
  if (t < T.barson) {
    const sk = tiger(SK_ROCK, SK_YAW); sk.p.lie = 1; sk.p.eyes = 0.9; sk.p.brow = -0.35; sk.p.headPitch = -0.05;
    const tb = jackal(TAB_ROCK, 0); tb.yaw = yawTo(TAB_ROCK, tHead(sk)); tb.p.pant = 0.6; tb.p.phase = t * 9;
    const { sh, axis, perp } = axisOf(sk, tb), d = lerp(1.3, 0.6, seg(t, T.yaad, 41.9));
    const dir = norm(add(scl(axis, -Math.cos(0.55)), scl(perp, Math.sin(0.55))));
    const st = empty(look(add(sh, add(scl(dir, d), [0, 0.05, 0])), sh, 30), "day");
    st.tigers.push(sk); st.jackals.push(tb); return st;
  }
  // ---- R: years ago (memory): a jackal pup surrounded by the same wild dogs
  if (t < T.bhid) {
    const pup = jackal([0, 0, 0], 0.25, 0.62); pup.pup = true; pup.look = PUP;
    pup.p.lie = 0.85; pup.p.ears = 1; pup.p.tail = 0; pup.p.eyes = 0.75; pup.p.brow = -0.75; pup.p.tear = seg(t, 44.6, 46.0); pup.p.headYaw = 0.35 * Math.sin(t * 2.3); pup.p.lookX = Math.sin(t * 2.3);
    const st = empty(t < T.gher2 ? look(lerp3([0.35, 3.7, 2.6], [0.4, 2.3, 2.5], seg(t, T.barson, T.gher2)), [0, 0.15, 0], 46)
      : look(lerp3([0.35, 0.38, 1.45], [0.3, 0.34, 1.25], seg(t, T.gher2, T.bhid)), add(jH(pup), [0, -0.02, 0]), 40), "morn");
    st.jackals.push(pup);
    for (let k = 0; k < 5; k++) { const th = k * 2 * Math.PI / 5 + 0.25 * (t - T.barson) + 0.4, r = 1.2;
      const p = wRest(); p.walk = 0.6; p.phase = t * 6 + k; p.crouch = 0.35; p.mouth = 0.45 + 0.3 * Math.abs(Math.sin(t * 4 + k)); p.ears = 0.6; p.tail = 0.1; p.headPitch = 0.15;
      st.dholes.push({ pos: [r * Math.sin(th), 0, r * Math.cos(th)], yaw: th + Math.PI + 0.35, p, s: 0.8, glow: 0.9 }); }
    return st;
  }
  // ---- S: young Sher Khan leaps in alone and roars; the dogs scatter
  if (t < T.jaan) {
    const pup = jackal([0, 0, 0], 0.25, 0.62); pup.pup = true; pup.look = PUP; pup.p.lie = 0.85; pup.p.ears = 1; pup.p.tail = 0; pup.p.eyes = 0.9; pup.p.brow = -0.6; pup.p.tear = 1; pup.p.headYaw = -0.4 * seg(t, 48.3, 48.6);
    const from: V = [2.7, 0, -2.4], to: V = [1.0, 0, -0.85], j = seg(t, 47.7, T.land);
    const sk = tiger(arc(from, to, j, 0.95), yawTo(from, to), SHERKHAN_YOUNG, 0.92);
    const roar = seg(t, 48.45, 48.65) * (1 - seg(t, 49.7, 50.0)), face: V = [-1.2, 0, 0.6];
    sk.yaw = lerp(yawTo(from, to), yawTo(to, face), seg(t, T.land, 48.6));
    sk.p.run = j < 1 ? 1 : 0; sk.p.phase = t * 9; sk.p.crouch = j < 1 ? 0.25 : 0.2 * roar; sk.p.mouth = roar; sk.p.brow = 0.7 + 0.3 * roar; sk.p.ears = 0.7 * roar; sk.p.tail = 0.7;
    const st = empty(look([0.4, 1.25, 4.1], [0.3, 0.5, -0.4], 50), "morn");
    st.tigers.push(sk); st.jackals.push(pup);
    const flee = seg(t, 48.6, 50.2);
    for (let k = 0; k < 5; k++) { const th = k * 2 * Math.PI / 5 + 0.25 * (T.bhid - T.barson) + 0.4, r = 1.2 + 4.5 * flee * flee;
      const p = wRest(); const sc = seg(t, T.land, 48.7); p.walk = 0.6 * (1 - sc); p.run = flee > 0 ? 1 : 0; p.phase = t * (flee > 0 ? 13 : 6) + k; p.crouch = 0.35 + 0.3 * sc * (1 - flee); p.ears = 0.6 + 0.4 * sc; p.tail = 0.1 - 0.1 * sc; p.mouth = 0.4 * (1 - sc);
      st.dholes.push({ pos: [r * Math.sin(th), 0, r * Math.cos(th)], yaw: flee > 0 ? th : th + Math.PI + 0.35, p, s: 0.8, glow: 0.9 }); }
    return st;
  }
  // ---- T: and saved his life: the tiger bends over the pup, a glowing heart
  if (t < T.bhula) {
    const pup = jackal([0, 0, 0], 0.25, 0.62); pup.pup = true; pup.look = PUP;
    const upK = seg(t, 50.4, 50.9); pup.p.lie = 0.85 * (1 - upK); pup.p.sit = upK; pup.p.ears = 1 - 0.8 * upK; pup.p.tail = 0.4 * upK; pup.p.eyes = 1.05; pup.p.brow = -0.3; pup.p.tear = 1 - 0.5 * upK; pup.p.headPitch = -0.45 * upK;
    const skPos: V = [1.2, 0, -0.95];
    pup.yaw = lerp(0.25, yawTo([0, 0, 0], skPos), upK);
    const sk = tiger(skPos, yawTo(skPos, [0, 0, 0]), SHERKHAN_YOUNG, 0.92); sk.p.headPitch = 0.45 * seg(t, 50.5, 51.1); sk.p.eyes = 0.8; sk.p.brow = -0.3; sk.p.tail = 0.5;
    const st = empty(look([2.25, 0.7, 1.55], [0.5, 0.45, -0.4], 44), "morn");
    st.tigers.push(sk); st.jackals.push(pup);
    const h = seg(t, 50.85, 51.2); if (h > 0) st.signs.push({ kind: "heart", pos: [0.4, 0.85 + 0.08 * h, -0.25], s: 0.16 * h, o: h });
    return st;
  }
  // ---- U: Tabaqui had never forgotten that day: close, a tear
  if (t < T.asal) {
    const tb = jackal(TAB_ROCK, 0); tb.p.sit = seg(t, T.bhula, 52.1); tb.p.tear = seg(t, 52.0, 53.2); tb.p.eyes = 0.8; tb.p.brow = -0.55; tb.p.ears = 0.2; tb.p.headPitch = -0.25;
    const sk = tiger(SK_ROCK, SK_YAW); sk.p.lie = 1; sk.p.eyes = 0.85; sk.p.brow = -0.35; tb.yaw = yawTo(TAB_ROCK, tHead(sk));
    const { jh: h, axis, perp } = axisOf(sk, tb), cdir = norm(add(scl(axis, Math.cos(0.65)), scl(perp, Math.sin(0.65))));
    const st = empty(look(add(h, add(scl(cdir, 1.3), [0, 0.06, 0])), add(h, [0, -0.01, 0]), 34), "eve");
    st.tigers.push(sk); st.jackals.push(tb); return st;
  }
  // ---- V1: (sunset) the tiger rises and stands guard, the jackal at his side
  if (t < T.karz2) {
    const sk = tiger(SK_ROCK, 0.15); const up = seg(t, 53.8, 54.6); sk.p.lie = 1 - up; const roar = seg(t, 54.85, 55.05) * (1 - seg(t, 55.7, 55.95));
    sk.p.mouth = roar; sk.p.brow = 0.5 + 0.4 * roar; sk.p.ears = 0.6 * roar; sk.p.tail = 0.6; sk.p.headPitch = -0.08;
    const tbPos = onRock(-0.75, -7.7), tb = jackal(tbPos, 0.15); tb.p.sit = 1 - seg(t, 53.9, 54.4); tb.p.ears = 0; tb.p.tail = 0.7; tb.p.headPitch = -0.1; tb.p.brow = 0.3;
    const st = empty(look(lerp3([0.35, 0.8, -3.9], [0.3, 0.85, -4.3], seg(t, T.asal, T.karz2)), [-0.15, 1.55, -8.1], 50), "sunset");
    st.tigers.push(sk); st.jackals.push(tb); return st;
  }
  // ---- V2: his whole life, repaying one kindness: the golden thread between them
  if (t < T.moral) {
    const sk = tiger(SK_ROCK, 0.15); sk.p.headYaw = -0.5 * seg(t, 56.2, 56.8); sk.p.headPitch = 0.2 * seg(t, 56.2, 56.8); sk.p.eyes = 0.85; sk.p.brow = -0.3; sk.p.tail = 0.5;
    const tbPos = onRock(-0.75, -7.7), tb = jackal(tbPos, 0.15); tb.yaw = lerp(0.15, 0.9, seg(t, 56.1, 56.6)); tb.p.headPitch = -0.35; tb.p.tail = 0.75; tb.p.eyes = 0.9; tb.p.brow = -0.2;
    const st = empty(look(lerp3([-0.3, 2.0, -5.0], [-0.35, 1.95, -5.35], seg(t, T.karz2, T.moral)), [-0.1, 1.5, -8.1], 46), "sunset");
    st.tigers.push(sk); st.jackals.push(tb);
    const k = seg(t, 56.3, 57.1); if (k > 0) st.threads.push({ a: add(tbPos, [0, 0.45, 0.05]), b: add(SK_ROCK, [-0.15, 0.95, 0.35]), k, glow: 0.8 + 0.2 * Math.sin(t * 5) });
    return st;
  }
  // ---- W1: the langurs still gossip about the pair on the rock
  if (t < T.haalat) {
    const st = empty(look(lerp3([-1.25, 1.62, 0.85], [-1.4, 1.66, 1.2], seg(t, T.moral, T.haalat)), [-2.2, 1.85, 3.2], 40), "sunset");
    langurs(st, t, "gossip", [0, 0, -8.25]); return st;
  }
  // ---- W2: what they see: just a jackal at a tiger's side (telephoto from the branch)
  if (t < T.sachcha) {
    const st = empty(look(lerp3([-2.1, 1.95, 2.6], [-2.0, 1.9, 2.2], seg(t, T.haalat, T.sachcha)), [-0.3, 1.45, -7.9], 16), "sunset");
    const sk = tiger(SK_ROCK, 0.15); sk.p.tail = 0.5; sk.p.eyes = 0.8; const tb = jackal(onRock(-0.75, -7.7), 0.15); tb.p.sit = 1; tb.p.headPitch = -0.2;
    st.tigers.push(sk); st.jackals.push(tb); return st;
  }
  // ---- X: the true grateful one stays even when forgotten: they rest together; crane up into the sunset
  {
    const sk = tiger(SK_ROCK, 0.15); const down = seg(t, 63.4, 64.2); sk.p.lie = down; sk.p.eyes = lerp(0.85, 0.55, seg(t, 66, 68)); sk.p.headYaw = -0.3 * down; sk.p.brow = -0.3; sk.p.tail = 0.3;
    const a = onRock(-0.75, -7.7), b = onRock(-0.62, -7.75);
    const tb = jackal(lerp3(a, b, seg(t, 63.8, 64.5)), lerp(0.15, 0.6, seg(t, 63.8, 64.5))); tb.p.sit = 1 - 0.0; tb.p.lie = seg(t, 64.6, 65.4); tb.p.headPitch = 0.1; tb.p.eyes = lerp(0.9, 0.5, seg(t, 66, 68)); tb.p.tail = 0.4;
    const k = seg(t, T.sachcha, END);
    const st = empty(look(lerp3([0.45, 2.05, -4.5], [1.0, 4.8, -1.4], k * k * (3 - 2 * k)), [-0.15, 1.4, -8.0], lerp(40, 48, k)), "sunset");
    st.tigers.push(sk); st.jackals.push(tb);
    const h = seg(t, 64.1, 64.6); if (h > 0) st.signs.push({ kind: "heart", pos: [-0.25, 2.35 + 0.25 * seg(t, 64.1, 70), -7.85], s: 0.2 * h, o: h * (1 - 0.6 * seg(t, 69, 72)) });
    return st;
  }
}

// ------------------------------------------------------------------ signs and props
const heartShape = () => {
  const s = new THREE.Shape(); s.moveTo(0, -0.5);
  s.bezierCurveTo(0.15, -0.3, 0.55, -0.05, 0.5, 0.2); s.bezierCurveTo(0.45, 0.48, 0.08, 0.5, 0, 0.25);
  s.bezierCurveTo(-0.08, 0.5, -0.45, 0.48, -0.5, 0.2); s.bezierCurveTo(-0.55, -0.05, -0.15, -0.3, 0, -0.5);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.03, bevelSegments: 3, curveSegments: 16 }); g.translate(0, 0, -0.08); return g;
};
const SignMesh: React.FC<{ s: Sign; cam: V }> = ({ s, cam }) => {
  const heart = useMemo(heartShape, []);
  const yaw = yawTo(s.pos, cam);
  const red = mat("signRed", () => new THREE.MeshStandardMaterial({ color: "#e0202a", emissive: "#ff2a2a", emissiveIntensity: 0.9, roughness: 0.3, transparent: true }));
  const gold = mat("signGold", () => new THREE.MeshStandardMaterial({ color: "#ffc040", emissive: "#ffb020", emissiveIntensity: 1.1, roughness: 0.3, transparent: true }));
  red.opacity = s.o; gold.opacity = s.o;
  return (
    <group position={s.pos} rotation={[0, yaw, 0]} scale={s.s}>
      {s.kind === "boneNo" ? <>
        <group rotation={[0, 0, 0.35]}><MeatBone s={1.4} /></group>
        {[-1, 1].map((k) => <mesh key={k} material={red} position={[0, 0, 0.04]} rotation={[0, 0, k * Math.PI / 4]}><boxGeometry args={[0.3, 0.035, 0.02]} /></mesh>)}
      </> : null}
      {s.kind === "warn" ? <>
        <mesh material={red} position={[0, 0.06, 0]}><boxGeometry args={[0.05, 0.16, 0.04]} /></mesh>
        <mesh material={red} position={[0, -0.07, 0]}><sphereGeometry args={[0.032, 12, 10]} /></mesh>
        <mesh scale={0.2}><sphereGeometry args={[1, 16, 12]} /><meshBasicMaterial color="#ff3030" transparent opacity={0.18 * s.o} depthWrite={false} /></mesh>
      </> : null}
      {s.kind === "heart" ? <>
        <mesh geometry={heart} material={gold} />
        <mesh scale={0.85}><sphereGeometry args={[1, 16, 12]} /><meshBasicMaterial color="#ffc860" transparent opacity={0.16 * s.o} depthWrite={false} /></mesh>
      </> : null}
    </group>
  );
};
const ThreadMesh: React.FC<{ th: Thread }> = ({ th }) => {
  const mid: V = add(lerp3(th.a, th.b, 0.5), [0, -0.12, 0]);
  const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(...th.a), new THREE.Vector3(...mid), new THREE.Vector3(...th.b)]);
  const pts = curve.getPoints(40).slice(0, Math.max(2, Math.round(41 * th.k)));
  const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.014, 6, false);
  return (
    <>
      <mesh geometry={geo}><meshStandardMaterial color="#ffd070" emissive="#ffb030" emissiveIntensity={1.4 * th.glow} roughness={0.3} /></mesh>
      <mesh position={pts[pts.length - 1]}><sphereGeometry args={[0.03, 10, 8]} /><meshBasicMaterial color="#ffe0a0" transparent opacity={0.5 * th.glow} depthWrite={false} /></mesh>
    </>
  );
};
const Birds: React.FC<{ u: number }> = ({ u }) => (
  <>{Array.from({ length: 9 }, (_, j) => { const r = rng(90 + j); const x0 = -4 + r() * 6, z0 = 1 + r() * 4, y = 3.0 + r() * 1.5 + u * (2.2 + r()), x = x0 + u * (2 + r() * 2), z = z0 - u * 3; const f = Math.sin(u * 30 + j) * 0.7;
    return <group key={j} position={[x, y, z]} rotation={[0, 0.8, 0]}>{[-1, 1].map((s) => <mesh key={s} position={[s * 0.09, 0, 0]} rotation={[0, 0, s * f]} material={plainMat("#141210", 0.9)}><boxGeometry args={[0.18, 0.012, 0.06]} /></mesh>)}</group>; })}</>
);

// ------------------------------------------------------------------ the jungle
const TREES: [number, number, number][] = [[-4.6, -3.0, 1.1], [6.4, -5.4, 1.15], [-5.8, 1.0, 1.2], [5.8, 2.6, 1.0], [-7.6, -6.2, 1.3], [8.4, -1.8, 1.2], [-9.2, 3.2, 1.1],
  [10.2, 3.2, 1.2], [-6.2, 10.4, 1.2], [3.0, 11.6, 1.1], [10.6, 11.0, 1.3], [-10.5, -10.5, 1.3], [-12.5, -5.5, 1.4], [12.5, -7.5, 1.4], [-6.5, -15.5, 1.5], [8.5, -16.0, 1.5],
  [14.5, 5.2, 1.4], [13.5, 9.6, 1.3], [16.5, 1.8, 1.5], [-3.4, 3.4, 0.9], [-13, 8, 1.4], [0.5, 15, 1.4], [-3.0, -4.4, 0.85]];
const BUSHES: [number, number, number, number][] = [[4.3, -3.4, 0.95, 1], [-2.2, -6.0, 1.0, 2], [6.6, 0.4, 1.1, 3], [-6.2, 4.2, 1.0, 4], [3.2, 4.3, 0.9, 5], [-7.6, 8.4, 1.1, 6],
  [8.6, 9.6, 1.0, 1], [-4.6, -0.8, 0.8, 2], [4.6, -1.6, 0.7, 3], [3.2, -9.0, 0.9, 4], [-3.4, -9.4, 0.9, 5]];
const Jungle: React.FC<{ t: number; stoneBone: boolean }> = ({ t, stoneBone }) => {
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
      {/* the langurs' branch */}
      <Branch a={[BR_A[0] - 0.1, BR_A[1] - 0.05, BR_A[2] + 0.02]} b={BR_B} r0={0.11} r1={0.05} m={bark} />
      {/* flat stone with the leftover bone */}
      <mesh material={rock} position={[STONE[0], 0.08, STONE[2]]} scale={[0.26, 0.12, 0.2]}><icosahedronGeometry args={[1, 1]} /></mesh>
      {stoneBone ? <group position={[STONE[0], 0.2, STONE[2]]} rotation={[0, 0.6, 0]}><MeatBone s={0.8} /></group> : null}
      {/* the rock ridge where Sher Khan rests */}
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
    <Jungle t={t} stoneBone={st.stoneBone} />
    {st.tigers.map((a, k) => (
      <group key={"tg" + k}>
        <group position={a.pos} rotation={[0, a.yaw, 0]} scale={a.s}><Tiger p={a.p} look={a.look} /></group>
        <Blob at={a.pos} sx={0.9 * a.s} sz={1.9 * a.s} yaw={a.yaw} o={0.5} y={a.pos[1]} />
      </group>
    ))}
    {st.jackals.map((a, k) => <group key={"jk" + k}><group position={a.pos} rotation={[0, a.yaw, 0]} scale={a.s}><Jackal p={a.p} look={a.look ?? TABAQUI} pup={a.pup} bone={a.bone} /></group><Blob at={a.pos} sx={0.32 * a.s} sz={0.8 * a.s} yaw={a.yaw} y={a.pos[1]} /></group>)}
    {st.dholes.map((a, k) => <group key={"dh" + k}><group position={a.pos} rotation={[0, a.yaw, 0]} scale={a.s}><Wolf p={a.p} glow={a.glow} colors={DHOLE} /></group><Blob at={a.pos} sx={0.42 * a.s} sz={1.0 * a.s} yaw={a.yaw} /></group>)}
    {st.bears.map((a, k) => <group key={"br" + k}><group position={a.pos} rotation={[0, a.yaw, 0]} scale={a.s}><Bear p={a.p} /></group><Blob at={a.pos} sx={0.9 * a.s} sz={1.6 * a.s} yaw={a.yaw} /></group>)}
    {st.elephants.map((a, k) => <group key={"el" + k}><group position={a.pos} rotation={[0, a.yaw, 0]} scale={a.s}><Elephant p={a.p} /></group><Blob at={a.pos} sx={1.6 * a.s} sz={2.6 * a.s} yaw={a.yaw} /></group>)}
    {st.monkeys.map((a, k) => <group key={"mk" + k}><group position={a.pos} rotation={[0, a.yaw, 0]}><group rotation={[a.pitch ?? 0, 0, 0]} scale={a.s}><Monkey look={LANGUR} p={a.p} /></group></group>{a.pos[1] < 0.3 ? <Blob at={a.pos} sx={0.35 * a.s} /> : null}</group>)}
    {st.signs.map((s, k) => <SignMesh key={"sg" + k} s={s} cam={st.cam.pos} />)}
    {st.threads.map((th, k) => <ThreadMesh key={"th" + k} th={th} />)}
    {st.birds > 0 ? <Birds u={st.birds} /> : null}
  </>
);

export const Tabaqui: React.FC = () => {
  const frame = useCurrentFrame(); const t = frame / FPS; const mode = modeAt(t); const grade = gradeAt(mode);
  const rewind = mode === "rewind";
  const tt = rewind ? Math.max(0.3, T.rewind - (t - T.rewind) * 22) : t;      // ◀◀ the story runs backwards into the memory
  const st = stageAt(tt);
  const bump = (c: number, w: number, a: number) => Math.max(0, 1 - Math.abs(t - c) / w) * a;
  const shake = Math.max(bump(20.4, 0.25, 0.45), bump(T.land + 0.05, 0.25, 0.8), bump(48.7, 0.35, 0.5), bump(55.0, 0.3, 0.35));
  const cuts = [T.laugh, T.karz, T.shikar, T.haddi, T.hanste, T.hanste2, T.daant, T.andekha, T.saath, T.bhage, T.daud, T.pahuncha, T.warn, T.aankh, T.aankh2,
    T.gher2, T.bhid, T.jaan, T.asal, T.karz2, T.moral, T.haalat, T.sachcha];
  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <AbsoluteFill style={{ filter: gradeFilter(grade, frame), transform: layerTransform(frame, grade, rewind, shake) }}>
        <ThreeCanvas width={1080} height={1920} camera={{ fov: 40, position: [0, 2, 6] }}><Scene t={tt} st={st} /></ThreeCanvas>
      </AbsoluteFill>
      <Overlay t={t} frame={frame} subs={SUBS} grade={grade} cuts={cuts} flashes={[T.twist, T.kutte, T.barson, T.land, T.bhula]} blackDips={[T.khabar]} end={END} rewind={rewind} shake={shake * 0.4} />
      <div style={{ position: "absolute", top: 96, left: 0, right: 0, textAlign: "center", fontFamily: "sans-serif", fontWeight: 700, fontSize: 30, color: "rgba(255,255,255,0.78)", textShadow: "0 2px 8px rgba(0,0,0,0.7)", letterSpacing: 1 }}>@anshul_rathaur47</div>
    </AbsoluteFill>
  );
};
