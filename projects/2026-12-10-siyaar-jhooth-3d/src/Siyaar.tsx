import * as THREE from "three";
import { useMemo } from "react";
import { ThreeCanvas } from "@remotion/three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { Branch, HLook, Human, MLook, MPose, Monkey, clamp, dirtTex, flameTex, hRest, lerp, mRest, mat, plainMat, rng, seg, useLeaves } from "./Real";
import { Act, Blob, Cam, CameraRig, Grade, OutdoorLight, Overlay, Ripples, River, Sub, Tree, V, WY, add, arc, faceCam, gradeFilter, headOf, layerTransform, lerp3, rotY, yawTo } from "./Stage";
import { CPose, Croc, Heart, cRest } from "./Croc";
import { Bush } from "./Bear";
import { JLook, JPose, Jackal, jHead, jRest } from "./Jackal";

// "Sher ka Jhooth" (in the audio: the old jackal vaid): the wife's cure (a monkey's heart) was a lie.
// The son runs to the jackal's cave; the jackal laughs, admits he lied out of envy of the croc-monkey friendship,
// and that the real medicine was the monkey's jamun. The old croc collapses: he threw the jamuns in the river.
// The son lunges, the jackal shouts for the hunter, and the son is caught in the net.

export const DURATION = 1735;
const FPS = 30;
const END = DURATION / FPS;

const SUBS: Sub[] = [
  [0.0, 2.38, "मगरमच्छ की बीवी का इलाज एक झूठ था।"],
  [2.38, 3.92, "बूढ़े मगरमच्छ ने बताया —"],
  [3.92, 6.18, "जब वो बीमार पड़ी, तो मैं जंगल के वैद्य"],
  [6.18, 7.8, "एक सियार के पास गया था।"],
  [7.8, 10.92, "उसी ने कहा था कि उसे सिर्फ़ बंदर का दिल बचा सकता है।"],
  [10.92, 13.88, "ये सुनते ही बेटा सियार की गुफा की तरफ़ भागा,"],
  [13.88, 15.72, "और बाक़ी दोनों भी उसके पीछे गए।"],
  [15.72, 18.66, "गुफा में सियार बूढ़ा और अकेला था।"],
  [18.66, 20.6, "उन्हें देखकर वो हँसा।"],
  [20.92, 22.68, "“वो झूठ मैंने ही बोला था।”"],
  [22.68, 24.9, "बेटा चिल्लाया — “पर क्यों?”"],
  [24.9, 25.7, "सियार बोला —"],
  [25.7, 29.88, "“एक मगरमच्छ और बंदर दोस्त बन जाएँ, ये मुझसे देखा नहीं गया।”"],
  [29.88, 31.4, "“और एक बात सुन लो —"],
  [31.4, 34.36, "तुम्हारी माँ की असली दवा तो बंदर के जामुन थे।”"],
  [34.36, 37.98, "“इसीलिए मैंने तुम्हारे पापा से कहा था, उसे जामुन मत खिलाना,"],
  [37.98, 39.6, "बीमारी बढ़ जाएगी।”"],
  [39.98, 42.58, "ये सुनकर बूढ़ा मगरमच्छ वहीं बैठ गया,"],
  [42.58, 46.24, "क्योंकि दोस्त के भेजे जामुन वो रोज़ नदी में फेंक देता था।"],
  [46.24, 48.46, "ग़ुस्से में बेटा सियार पर झपटा,"],
  [48.46, 50.4, "पर सियार ज़ोर से चिल्लाया —"],
  [50.6, 52.22, "“शिकारी! यहाँ मगरमच्छ है!”"],
  [52.22, 55.95, "अगले ही पल बेटा शिकारी के जाल में फँस गया।"],
];

// shot starts (s), from the Whisper word times
const T = {
  now: 2.38, mem1: 3.92, siyaar: 6.18, dil0: 7.8, dil: 10.04, run: 10.92, follow: 13.88, gufa: 15.72, hansa: 18.66, jhooth: 20.92,
  kyun: 22.68, bola: 24.9, dost: 27.0, ekbaat: 29.88, jamun: 33.6, mem3: 34.36, matK: 37.0, bimari: 37.98, baith: 39.98,
  phenk: 42.58, toss: 45.5, jhapta: 46.24, chilla: 48.46, shikari: 50.6, jaal: 52.22, throw: 54.15, land: 54.85, trap: 55.25, end: END,
};

type Mode = "sepia" | "now" | "memory" | "danger";
const modeAt = (t: number): Mode => t < T.now ? "sepia" : t < T.mem1 ? "now" : t < T.run ? "memory" : t < T.dost ? "now" : t < T.ekbaat ? "memory"
  : t < T.mem3 ? "now" : t < T.baith ? "memory" : t < T.phenk ? "now" : t < T.jhapta ? "memory" : "danger";
const gradeAt = (m: Mode): Grade => m === "sepia" ? "sepia" : m === "memory" ? "memory" : m === "danger" ? "slowmo" : "normal";
const lightAt = (m: Mode) => m === "memory" ? "morn" : m === "danger" ? "eve" : m === "sepia" ? "day" : "golden";

// ------------------------------------------------------------------ cast (new looks for this reel)
const PAPA_SKIN: [number, number, number] = [48, 9, 33];      // old, grey-olive
const PAPA_YOUNG: [number, number, number] = [60, 16, 27];    // in the memories
const SON_SKIN: [number, number, number] = [98, 30, 25];      // bright green
const MAA_SKIN: [number, number, number] = [32, 22, 30];      // brown
const RAJU: MLook = { fur: "#b07a44", furLow: "#8c5a30", chest: "#ecd2a6", face: "#e89a86" };
const VAID: JLook = { coat: "#948d80", saddle: "#4c4740", cream: "#dcd4c4", leg: "#7a7266", eye: "#d8b020", nick: true };
const HUNTER: HLook = { skin: "#7e5234", hair: "#140c08", hairStyle: "short", top: "#4e4a2e", topStyle: "kurta", bottom: "#d8ceb4", bottomStyle: "dhoti",
  turban: "#a8341e", moustache: "#140c08", stubble: "#2a1a10", vest: "#2e2418", chappal: "torn", worn: 0.5 };

type CA = { pos: V; yaw: number; p: CPose; s: number; skin: [number, number, number]; water?: boolean; low?: number };
type JA = { pos: V; yaw: number; p: JPose; s: number };
type MA = { pos: V; yaw: number; p: MPose; s: number; pitch?: number };
type HA = Act & { look: HLook };
type Sign = { kind: "heart" | "heartX" | "jamun" | "jamunX" | "warn"; pos: V; s: number; o: number };
type Thread = { a: V; b: V; k: number; glow: number; cut?: number };
type Net = { c: V; yaw: number; k: number; from: V; wig: number };
type Stage = { cam: Cam; light: string; crocs: CA[]; jackals: JA[]; monkeys: MA[]; humans: HA[]; signs: Sign[]; threads: Thread[];
  jamuns: V[]; rings: [number, number, number][]; net: Net | null };
const empty = (cam: Cam, light: string): Stage => ({ cam, light, crocs: [], jackals: [], monkeys: [], humans: [], signs: [], threads: [], jamuns: [], rings: [], net: null });

const look = (pos: V, target: V, fov = 40): Cam => ({ pos, target, fov });
const croc = (pos: V, yaw: number, skin: [number, number, number], s: number): CA => ({ pos, yaw, p: cRest(), s, skin });
const jackal = (pos: V, yaw: number, s = 1.12): JA => ({ pos, yaw, p: jRest(), s });
const monkey = (pos: V, yaw: number, s = 1.3): MA => ({ pos, yaw, p: mRest(), s });
const cBase = (a: CA): V => [a.pos[0], a.pos[1] + (a.water ? 0 : 0.12 * a.s) - (a.low ?? 0) * 0.07 * a.s, a.pos[2]];
const cHead = (a: CA): V => add(cBase(a), rotY([0, 0.42 * a.s, 1.12 * a.s], a.yaw));
const jH = (a: JA): V => jHead(a.pos, a.yaw, a.s, a.p);
const mH = (a: MA): V => add(a.pos, [0, 0.5 * a.s * (a.pitch ? 0.6 : 1), 0]);
const walkTo = (a: V, b: V, t: number, t0: number, t1: number): V => lerp3(a, b, clamp((t - t0) / (t1 - t0)));
const talk = (t: number, a: number) => a * (0.25 + 0.75 * Math.abs(Math.sin(t * 11) * Math.sin(t * 4.3)));

// ------------------------------------------------------------------ places
const CAVE: V = [11, 0, 3.5];
const CAVE_R = 3.0, CAVE_H = 0.62;
const DEN: V = [11.9, 0, 3.6];                       // the old jackal's spot, facing the entrance (-x)
const MOUTH_J: V = [8.35, 0, 3.55];                  // the vaid sat outside the cave mouth, in the memories
const FIRE: V = [11.15, 0, 4.55];
const TREE_AT: V = [-2.6, 0, 1.9], BR_TIP: V = [-2.2, 2.15, 0.35];
const ONBR: V = [-2.33, 2.15, 0.78];
const HUNT: V = [5.0, 0, 6.9];
const EXIT_C: V = [7.15, 0, 3.75];                   // where the son is netted

// ------------------------------------------------------------------ shots
function stageAt(t: number): Stage {
  // ---- A (sepia): the story everyone knows: the monkey rides the croc for his heart... it was a lie
  if (t < T.now) {
    const c = croc([-1.4 + 0.55 * t, WY - 0.07, -3.4], Math.PI / 2, PAPA_YOUNG, 0.85); c.water = true; c.p.swim = 1; c.p.phase = t * 4; c.p.eyes = 0.8;
    const m = monkey(add(c.pos, [-0.12, 0.36, 0]), Math.PI / 2 + 0.3, 1.0); m.p.grin = 0.6; m.p.armL = [-0.3, 0.6]; m.p.armR = [-0.3, -0.6];
    const st = empty(look([c.pos[0] + 0.9, 1.25, -0.6], [c.pos[0] - 0.2, 0.35, -3.4], 42), "day");
    st.crocs.push(c); st.monkeys.push(m);
    const k = seg(t, 0.35, 0.75), x = seg(t, 1.75, 1.95);
    st.signs.push({ kind: x > 0 ? "heartX" : "heart", pos: add(mH(m), [0, 0.45, 0.1]), s: 0.22 * k * (1 + 0.1 * x), o: k });
    st.rings.push([c.pos[0] - 1.6, c.pos[2], (t * 0.6) % 1], [c.pos[0] - 2.4, c.pos[2] + 0.2, (t * 0.6 + 0.5) % 1]);
    return st;
  }
  // ---- B (now): the old croc tells his son and the monkey friend
  if (t < T.mem1) {
    const papa = croc([0.4, 0, 0.6], 0.15, PAPA_SKIN, 0.85); papa.p.eyes = 0.55; papa.p.sad = 0.8; papa.p.jaw = talk(t, 0.35); papa.p.headPitch = 0.05;
    const son = croc([-0.9, 0, 2.6], 2.7, SON_SKIN, 0.72); son.p.eyes = 1; son.p.headYaw = 0.1;
    const m = monkey([1.35, 0, 2.5], yawTo([1.35, 0, 2.5], [0.5, 0, 1.4])); m.p.brow = 0.4; m.p.eyes = 1.05;
    const h = cHead(papa);
    const st = empty(look(lerp3(add(h, [1.2, 0.55, 2.4]), add(h, [1.0, 0.48, 2.05]), seg(t, T.now, T.mem1)), add(h, [-0.3, -0.12, 0.2]), 40), "golden");
    st.crocs.push(papa, son); st.monkeys.push(m); return st;
  }
  // ---- C1 (memory): the mother croc lay sick on the bank; papa beside her
  if (t < T.siyaar) {
    const maa = croc([0.5, 0, 1.0], -0.35, MAA_SKIN, 0.78); maa.low = 1; maa.p.eyes = 0.3 + 0.1 * Math.sin(t * 2); maa.p.sad = 1; maa.p.headPitch = 0.15; maa.p.tear = seg(t, 4.6, 5.6);
    const papa = croc([-1.1, 0, 0.55], 0.75, PAPA_YOUNG, 0.85); papa.p.sad = 0.9; papa.p.eyes = 0.8; papa.p.headYaw = 0.25;
    const st = empty(look(lerp3([1.55, 0.62, 2.85], [1.3, 0.56, 2.5], seg(t, T.mem1, T.siyaar)), [0.0, 0.28, 1.05], 42), "morn");
    st.crocs.push(maa, papa); return st;
  }
  // ---- C2 (memory): he went to the jungle's vaid, a jackal at his cave
  if (t < T.dil0) {
    const papa = croc(walkTo([4.4, 0, 2.6], [6.55, 0, 3.45], t, T.siyaar, 7.4), yawTo([4.4, 0, 2.6], [6.55, 0, 3.45]), PAPA_YOUNG, 0.85);
    papa.p.phase = t * 9; papa.p.sad = 0.6;
    const j = jackal(MOUTH_J, -Math.PI / 2); j.p.sit = 1; j.p.eyes = 0.75; j.p.headPitch = 0.05; j.p.tail = 0.2;
    const st = empty(look([4.0, 1.45, 1.2], [8.1, 0.6, 3.7], 44), "morn");
    st.crocs.push(papa); st.jackals.push(j); return st;
  }
  // ---- D (memory): "only a monkey's heart can save her" (over the croc's shoulder; the heart appears)
  if (t < T.run) {
    const papa = croc([6.55, 0, 3.45], yawTo([6.55, 0, 3.45], MOUTH_J), PAPA_YOUNG, 0.85); papa.p.sad = 0.7; papa.p.eyes = 0.95;
    const j = jackal(MOUTH_J, -Math.PI / 2); j.p.sit = 1; j.p.mouth = talk(t, 0.55); j.p.eyes = 0.6; j.p.brow = 0.35; j.p.headPitch = -0.05 + 0.08 * Math.sin(t * 2); j.p.headYaw = 0.15; j.p.lookX = -0.6;
    const jh = jH(j), ch = cHead(papa);
    const st = empty(look(lerp3(add(ch, [-0.55, 0.42, -0.85]), add(ch, [-0.45, 0.38, -0.7]), seg(t, T.dil0, T.run)), add(jh, [0, -0.02, 0]), 38), "morn");
    st.crocs.push(papa); st.jackals.push(j);
    const k = seg(t, T.dil, T.dil + 0.35);
    if (k > 0) st.signs.push({ kind: "heart", pos: add(lerp3(jh, ch, 0.45), [0, 0.38, 0]), s: 0.13 * k * (1 + 0.08 * Math.sin(t * 9)), o: k });
    return st;
  }
  // ---- E (now): the son runs along the bank toward the cave, eyes red with anger
  if (t < T.follow) {
    const a: V = [0.8, 0, 1.7], b: V = [5.6, 0, 2.7];
    const son = croc(walkTo(a, b, t, T.run, T.follow), yawTo(a, b), SON_SKIN, 0.72); son.p.phase = t * 15; son.p.red = 0.9; son.p.jaw = 0.15;
    const h = cHead(son);
    const st = empty(look(add(son.pos, [0.9, 0.62, 2.35]), add(h, [-0.25, -0.12, 0]), 44), "golden");
    st.crocs.push(son); return st;
  }
  // ---- F (now): the other two follow: the old croc and the monkey
  if (t < T.gufa) {
    const a: V = [0.1, 0, 1.2], b: V = [3.3, 0, 2.1], ma: V = [0.4, 0, 3.0], mb: V = [3.5, 0, 3.45];
    const papa = croc(walkTo(a, b, t, T.follow - 0.6, T.gufa), yawTo(a, b), PAPA_SKIN, 0.85); papa.p.phase = t * 10; papa.p.sad = 0.5; papa.p.eyes = 0.8;
    const m = monkey(walkTo(ma, mb, t, T.follow - 0.6, T.gufa), yawTo(ma, mb), 1.2); m.pitch = 0.95; m.pos = add(m.pos, [0, Math.abs(Math.sin(t * 8)) * 0.1, 0]);
    m.p.armL = [-1.2 + Math.sin(t * 15) * 0.8, 0.2]; m.p.armR = [-1.2 - Math.sin(t * 15) * 0.8, -0.2]; m.p.brow = 0.5; m.p.mouth = 0.3;
    const k = seg(t, T.follow, T.gufa);
    const st = empty(look(lerp3([-1.6, 1.35, 4.6], [-0.4, 1.2, 4.9], k), lerp3([1.0, 0.25, 2.5], [2.6, 0.25, 2.9], k), 46), "golden");
    st.crocs.push(papa); st.monkeys.push(m); return st;
  }
  // ---- G (now): inside the cave the jackal is old and alone by a small fire
  if (t < T.hansa) {
    const j = jackal(DEN, -Math.PI / 2); j.p.lie = 1; j.p.eyes = 0.55 + 0.4 * seg(t, 17.6, 18.0); j.p.ears = 0.4 - 0.4 * seg(t, 17.6, 18.0); j.p.tail = 0.05; j.p.headPitch = 0.1; j.p.brow = -0.3;
    const st = empty(look(lerp3([8.7, 1.05, 3.05], [9.9, 0.8, 3.25], seg(t, T.gufa, T.hansa)), add(jH(j), [-0.2, -0.05, 0]), 42), "golden");
    st.jackals.push(j);
    // the son's silhouette enters
    const son = croc(walkTo([7.2, 0, 3.4], [9.9, 0, 3.4], t, 17.4, 18.6), Math.PI / 2, SON_SKIN, 0.72); son.p.phase = t * 10; son.p.red = 0.8;
    if (t > 17.4) st.crocs.push(son);
    return st;
  }
  // ---- H: he sees them and laughs (behind the son)
  if (t < T.jhooth) {
    const j = jackal(DEN, -Math.PI / 2); const up = seg(t, T.hansa, 19.2); j.p.lie = 1 - up; j.p.sit = up;
    const lau = seg(t, 19.3, 19.5); j.p.mouth = lau * (0.45 + 0.5 * Math.abs(Math.sin(t * 10))); j.p.headPitch = -0.35 * lau; j.p.eyes = lerp(1, 0.3, lau); j.p.brow = 0.2; j.p.ears = 0; j.p.tail = 0.5;
    const son = croc([9.95, 0, 3.4], Math.PI / 2, SON_SKIN, 0.72); son.p.red = 0.85; son.p.headPitch = -0.05;
    const papa = croc([9.15, 0, 4.7], Math.PI / 2 - 0.3, PAPA_SKIN, 0.85); papa.p.eyes = 0.8; papa.p.sad = 0.4;
    const m = monkey([9.55, 0, 2.35], yawTo([9.55, 0, 2.35], DEN)); m.p.brow = 0.6; m.p.eyes = 1.1;
    const st = empty(look([8.55, 1.15, 2.75], add(jH(j), [0, -0.1, 0]), 40), "golden");
    st.jackals.push(j); st.crocs.push(son, papa); st.monkeys.push(m); return st;
  }
  // ---- I: "the lie was mine": close on the jackal's sly face
  if (t < T.kyun) {
    const j = jackal(DEN, -Math.PI / 2); j.p.sit = 1; j.p.mouth = talk(t, 0.45); j.p.snarl = 0.35; j.p.eyes = 0.55; j.p.brow = 0.5; j.p.headYaw = -0.1; j.p.headPitch = -0.05;
    const h = jH(j);
    const st = empty(look(lerp3(add(h, [-1.15, 0.12, -0.45]), add(h, [-0.85, 0.08, -0.35]), seg(t, T.jhooth, T.kyun)), add(h, [0, -0.02, 0]), 34), "golden");
    st.jackals.push(j);
    const son = croc([9.95, 0, 3.4], Math.PI / 2, SON_SKIN, 0.72); son.p.red = 0.85; st.crocs.push(son);
    return st;
  }
  // ---- J: the son roars "but why?"
  if (t < T.bola) {
    const son = croc([9.95, 0, 3.4], Math.PI / 2, SON_SKIN, 0.72); const r = seg(t, 23.3, 23.5) * (1 - seg(t, 24.5, 24.8));
    son.p.red = 1; son.p.jaw = 0.25 + 0.75 * r; son.p.headPitch = -0.2 * r; son.p.turn = 0.3 * Math.sin(t * 6) * r;
    const h = cHead(son);
    const st = empty(look(add(h, [1.25, 0.28, 1.0]), add(h, [-0.1, -0.02, 0]), 38), "golden");
    st.crocs.push(son);
    const j = jackal(DEN, -Math.PI / 2); j.p.sit = 1; j.p.eyes = 0.7; j.p.snarl = 0.2; st.jackals.push(j);
    return st;
  }
  // ---- K1: the jackal answers, bitter
  if (t < T.dost) {
    const j = jackal(DEN, -Math.PI / 2); j.p.sit = 1; j.p.mouth = talk(t, 0.5) * seg(t, 25.6, 25.8); j.p.snarl = 0.55; j.p.eyes = 0.7; j.p.brow = 0.7; j.p.ears = 0.5; j.p.headPitch = 0.05;
    const h = jH(j);
    const st = empty(look(add(h, [-1.0, 0.0, 0.55]), add(h, [0, -0.02, 0]), 34), "golden");
    st.jackals.push(j); return st;
  }
  // ---- K2 (memory): the croc and the monkey, friends: a golden thread... that the jackal could not bear (it snaps)
  if (t < T.ekbaat) {
    const papa = croc([-1.7, WY - 0.16, -1.15], 0.25, PAPA_YOUNG, 0.85); papa.water = true; papa.p.swim = 0.3; papa.p.phase = t * 2; papa.p.eyes = 0.75; papa.p.jaw = 0.2 + 0.1 * Math.sin(t * 5);
    const m = monkey([-1.2, 0, 0.35], yawTo([-1.2, 0, 0.35], [-1.7, 0, -1.0])); m.p.grin = 0.9; m.p.mouth = 0.3 + 0.3 * Math.abs(Math.sin(t * 7)); m.p.eyes = 0.4; m.p.armR = [-1.2, -0.1]; m.p.elbowR = -0.4;
    const st = empty(look(lerp3([-0.2, 0.85, -2.35], [-0.35, 0.8, -2.1], seg(t, T.dost, T.ekbaat)), [-1.4, 0.4, -0.15], 44), "morn");
    st.crocs.push(papa); st.monkeys.push(m);
    const k = seg(t, 27.3, 28.1), cut = seg(t, 28.85, 29.6);
    st.threads.push({ a: add(mH(m), [0, -0.05, 0]), b: add(cHead(papa), [0, 0.05, 0]), k, glow: 0.8 + 0.2 * Math.sin(t * 6), cut });
    return st;
  }
  // ---- L (now): "the real medicine was the monkey's jamun" (two-shot, a glowing bunch between them)
  if (t < T.mem3) {
    const j = jackal(DEN, -Math.PI / 2); j.p.sit = 1; j.p.mouth = talk(t, 0.45); j.p.snarl = 0.2; j.p.eyes = 0.6; j.p.brow = 0.45; j.p.headYaw = -0.15;
    const son = croc([9.95, 0, 3.4], Math.PI / 2, SON_SKIN, 0.72); son.p.red = 0.6 * (1 - seg(t, 32, 33.5)); son.p.eyes = 1 + 0.1 * seg(t, 33.6, 34); son.p.headPitch = 0.05;
    const papa = croc([9.15, 0, 4.7], Math.PI / 2 - 0.3, PAPA_SKIN, 0.85); papa.p.eyes = 0.9; papa.p.sad = 0.6 + 0.4 * seg(t, 33.6, 34.3);
    const st = empty(look(lerp3([12.75, 0.95, 3.0], [12.6, 0.92, 3.1], seg(t, T.ekbaat, T.mem3)), [10.4, 0.42, 3.85], 46), "golden");
    st.jackals.push(j); st.crocs.push(son, papa);
    const k = seg(t, T.jamun, T.jamun + 0.35);
    if (k > 0) st.signs.push({ kind: "jamun", pos: [11.25, 0.88 + 0.03 * Math.sin(t * 3), 3.6], s: 0.75 * k, o: k });
    return st;
  }
  // ---- M1 (memory): "don't feed her jamun" (the vaid at the cave mouth, the croc listens)
  if (t < T.bimari) {
    const papa = croc([6.55, 0, 3.45], yawTo([6.55, 0, 3.45], MOUTH_J), PAPA_YOUNG, 0.85); papa.p.sad = 0.6; papa.p.eyes = 1; papa.p.headPitch = 0.05 * Math.sin(t * 3);
    const j = jackal(MOUTH_J, -Math.PI / 2); j.p.sit = 1; j.p.mouth = talk(t, 0.5); j.p.eyes = 0.65; j.p.brow = 0.3; j.p.headYaw = 0.35 * Math.sin(t * 5) * seg(t, 36.9, 37.2) * (1 - seg(t, 37.7, 37.9));
    const ch = cHead(papa);
    const st = empty(look([8.95, 0.85, 2.15], add(lerp3(ch, jH(j), 0.3), [0, -0.02, 0]), 40), "morn");
    st.crocs.push(papa); st.jackals.push(j);
    const k = seg(t, T.matK, T.matK + 0.3);
    if (k > 0) st.signs.push({ kind: "jamunX", pos: add(lerp3(ch, jH(j), 0.5), [0, 0.4, 0]), s: 0.62 * k, o: k });
    return st;
  }
  // ---- M2 (memory): "the illness will grow": the mother's eyes close
  if (t < T.baith) {
    const maa = croc([0.5, 0, 1.0], -0.35, MAA_SKIN, 0.78); maa.low = 1; maa.p.eyes = lerp(0.3, 0.0, seg(t, 38.6, 39.4)); maa.p.sad = 1; maa.p.headPitch = 0.15 + 0.1 * seg(t, 38.6, 39.4); maa.p.tear = 1;
    const h = cHead(maa);
    const st = empty(look(lerp3(add(h, [1.35, 0.35, 0.9]), add(h, [1.0, 0.3, 0.75]), seg(t, T.bimari, T.baith)), add(h, [0, -0.06, 0]), 38), "morn");
    st.crocs.push(maa); return st;
  }
  // ---- N (now): the old croc sinks down where he stands; a tear
  if (t < T.phenk) {
    const papa = croc([9.15, 0, 4.7], Math.PI / 2 - 0.3, PAPA_SKIN, 0.85); const d = seg(t, 40.3, 41.6);
    papa.low = d; papa.p.headPitch = 0.28 * d; papa.p.eyes = lerp(0.9, 0.25, d); papa.p.sad = 1; papa.p.tear = seg(t, 41.2, 42.4);
    const h = cHead(papa);
    const st = empty(look(lerp3(add(h, [2.0, 0.42, 1.2]), add(h, [1.65, 0.32, 1.0]), seg(t, T.baith, T.phenk)), add(h, [-0.25, -0.1, 0]), 38), "golden");
    st.crocs.push(papa);
    const m = monkey([9.55, 0, 2.35], yawTo([9.55, 0, 2.35], [9.15, 0, 4.7])); m.p.brow = -0.4; m.p.eyes = 0.9; st.monkeys.push(m);
    return st;
  }
  // ---- O (memory): every day the monkey sent jamuns... and the croc threw them in the river
  if (t < T.jhapta) {
    const papa = croc([-2.05, WY - 0.06, -1.05], 0.05, PAPA_YOUNG, 0.85); papa.water = true; papa.p.swim = 0.2; papa.p.phase = t * 2;
    const flick = seg(t, T.toss, T.toss + 0.25) * (1 - seg(t, T.toss + 0.7, T.toss + 1.0));
    papa.p.headYaw = -0.6 * flick; papa.p.jaw = 0.5 * seg(t, 43.2, 43.4) * (1 - seg(t, 44.3, 44.5)) + 0.6 * flick; papa.p.eyes = 0.7; papa.p.headPitch = -0.15;
    const m = monkey(ONBR, yawTo(ONBR, [-2.05, 0, -0.4])); m.p.grin = 0.9; m.p.eyes = 0.45; const thr = seg(t, 42.9, 43.15) * (1 - seg(t, 43.5, 43.8));
    m.p.armR = [lerp(-0.6, -1.6, thr), -0.15]; m.p.elbowR = -0.3; m.p.lean = 0.35;
    const st = empty(look([0.7, 1.0, 2.7], [-2.1, 1.2, -0.2], 60), "morn");
    st.crocs.push(papa); st.monkeys.push(m);
    const hand = add(ONBR, [0.05, 0.35, -0.2]), snout = add(cHead(papa), rotY([0, -0.1, 0.25], papa.yaw)), sea: V = [-3.0, WY, -2.2];
    for (let k = 0; k < 4; k++) {
      const f = clamp((t - 43.15 - k * 0.07) / 0.55);
      if (f <= 0) continue;
      if (t < T.toss + 0.25) st.jamuns.push(add(arc(hand, snout, f, 0.15), [k * 0.03 - 0.045, 0, (k % 2) * 0.03]));
      else { const g = clamp((t - T.toss - 0.25 - k * 0.04) / 0.5); if (g < 1) st.jamuns.push(add(arc(snout, sea, g, 0.45), [k * 0.12, 0, k * 0.08])); else st.rings.push([sea[0] + k * 0.12, sea[2] + k * 0.08, clamp((t - T.toss - 0.75 - k * 0.04) / 0.8)]); }
    }
    return st;
  }
  // ---- P (danger): the son lunges at the jackal; the jackal leaps aside
  if (t < T.chilla) {
    const k = seg(t, 46.6, 47.2);
    const son = croc(lerp3([9.95, 0, 3.4], [10.85, 0, 3.45], k), Math.PI / 2, SON_SKIN, 0.72); son.p.red = 1; son.p.jaw = 0.9 * seg(t, 46.4, 46.7); son.p.phase = t * 14; son.p.headPitch = -0.15;
    const jumpK = seg(t, 46.75, 47.35);
    const j = jackal(arc(DEN, [11.3, 0, 2.3], jumpK, 0.45), lerp(-Math.PI / 2, -Math.PI * 0.85, jumpK)); j.p.sit = 1 - seg(t, 46.6, 46.8); j.p.run = jumpK > 0 && jumpK < 1 ? 1 : 0; j.p.phase = t * 16; j.p.ears = 0.8; j.p.eyes = 1.15; j.p.mouth = 0.4;
    const st = empty(look([12.35, 0.9, 1.95], [10.7, 0.32, 3.25], 48), "eve");
    st.crocs.push(son); st.jackals.push(j);
    const papa = croc([9.15, 0, 4.7], Math.PI / 2 - 0.3, PAPA_SKIN, 0.85); papa.low = 1; papa.p.eyes = 0.6; papa.p.sad = 1; st.crocs.push(papa);
    return st;
  }
  // ---- Q (danger): the jackal bolts out of the cave and yells
  if (t < T.shikari) {
    const a: V = [11.3, 0, 2.3], b: V = [7.5, 0, 4.85];
    const k = clamp((t - T.chilla) / 1.05);
    const j = jackal(lerp3(a, b, k), yawTo(a, b)); j.p.run = k < 1 ? 1 : 0; j.p.phase = t * 16; j.p.pant = 0.5;
    if (k >= 1) { j.yaw = yawTo(b, HUNT); const y = seg(t, 49.6, 49.75); j.p.mouth = y * (0.5 + 0.5 * Math.abs(Math.sin(t * 9))); j.p.headPitch = -0.35 * y; j.p.ears = 0.1; j.p.brow = 0.4; }
    const st = empty(look([6.0, 0.95, 2.3], [7.75, 0.45, 4.45], 48), "eve");
    st.jackals.push(j);
    const w = seg(t, 49.65, 49.85); if (w > 0) st.signs.push({ kind: "warn", pos: add(jH(j), [0, 0.38, 0]), s: 0.55 * w * (1 + 0.08 * Math.sin(t * 14)), o: w });
    return st;
  }
  // ---- R (danger): "Hunter! A crocodile here!" the hunter hears, turns and grins, net ready
  if (t < T.jaal) {
    const j = jackal([7.5, 0, 4.85], yawTo([7.5, 0, 4.85], HUNT)); j.p.mouth = 0.5 + 0.5 * Math.abs(Math.sin(t * 9)); j.p.headPitch = -0.35;
    const p = hRest(); const turn = seg(t, 50.8, 51.3);
    const yaw = yawTo(HUNT, [7.5, 0, 4.85]);
    p.headYaw = 1.0 * (1 - turn); p.smile = 0.6 * seg(t, 51.3, 51.8); p.brow = 0.25; p.eyes = 0.85; p.anger = 0.2;
    p.armR = [-0.6, -0.2]; p.elbowR = -1.3; p.armL = [-0.5, 0.2]; p.elbowL = -1.3; p.handR = <NetCoil />;
    const h: HA = { pos: HUNT, yaw, p, look: HUNTER };
    const st = empty(faceCam(headOf(h), yaw, 1.75, 0.35, -0.05, 36), "eve");
    st.humans.push(h); st.jackals.push(j); return st;
  }
  // ---- S1 (danger): the son bursts out of the cave... the net flies and drops on him
  if (t < T.trap) {
    const a: V = [9.7, 0, 3.6];
    const son = croc(walkTo(a, EXIT_C, t, 52.7, 54.2), -Math.PI / 2, SON_SKIN, 0.72); son.p.phase = t * 15; son.p.red = 1; son.p.jaw = 0.4;
    const p = hRest(); const thr = seg(t, 53.75, T.throw);
    const yaw = yawTo(HUNT, EXIT_C);
    p.armR = [lerp(-0.6, -2.4, thr), -0.2]; p.armL = [lerp(-0.5, -2.2, thr), 0.2]; p.elbowR = lerp(-1.3, -0.2, thr); p.elbowL = lerp(-1.3, -0.2, thr); p.smile = 0.5; p.spine = 0.15 * thr;
    if (thr < 1) p.handR = <NetCoil />;
    const h: HA = { pos: HUNT, yaw, p, look: HUNTER };
    const st = empty(look([4.15, 2.05, 0.85], [7.0, 0.45, 4.3], 48), "eve");
    st.crocs.push(son); st.humans.push(h);
    const nk = clamp((t - T.throw) / (T.land - T.throw));
    if (t > T.throw) st.net = { c: cBase(son), yaw: son.yaw, k: nk, from: add(HUNT, rotY([0, 1.55, 0.45], yaw)), wig: 0 };
    const j = jackal(walkTo([7.5, 0, 4.85], [3.2, 0, 8.0], t, 53.2, 56), yawTo([7.5, 0, 4.85], [3.2, 0, 8.0])); j.p.run = 1; j.p.phase = t * 16; st.jackals.push(j);
    return st;
  }
  // ---- S2 (danger): trapped. The son thrashes under the net; the old croc and the monkey at the cave mouth, too late
  {
    const son = croc(EXIT_C, -Math.PI / 2, SON_SKIN, 0.72); const w = Math.sin(t * 9);
    son.p.red = 1 - 0.6 * seg(t, 56.2, 57.0); son.p.jaw = 0.25 + 0.35 * Math.abs(w) * (1 - seg(t, 56.4, 57.2)); son.p.turn = 0.4 * w * (1 - seg(t, 56.4, 57.2)); son.p.sad = seg(t, 56.2, 57.0); son.p.tear = seg(t, 56.6, 57.6); son.p.eyes = lerp(1.1, 0.75, seg(t, 56.4, 57.0));
    const h = cHead(son);
    const k = seg(t, T.trap, END);
    const st = empty(look(lerp3(add(h, [-1.45, 0.4, -0.95]), add(h, [-2.1, 0.75, -1.3]), k), add(h, [0.75, -0.02, 0.25]), 40), "eve");
    st.crocs.push(son);
    st.net = { c: cBase(son), yaw: son.yaw, k: 1, from: HUNT, wig: Math.sin(t * 9) * (1 - seg(t, 56.4, 57.2)) };
    const papa = croc([9.35, 0, 4.85], -Math.PI / 2 + 0.3, PAPA_SKIN, 0.85); papa.p.eyes = 1.1; papa.p.sad = 1; papa.p.tear = seg(t, 56.0, 57.0); papa.p.jaw = 0.3; st.crocs.push(papa);
    const m = monkey([8.85, 0, 2.45], yawTo([8.85, 0, 2.45], EXIT_C)); m.p.armL = [-2.6, 0.3]; m.p.armR = [-2.6, -0.3]; m.p.elbowL = -1.9; m.p.elbowR = -1.9; m.p.mouth = 0.7; m.p.eyes = 1.15; m.p.brow = 0.8; st.monkeys.push(m);
    const hp = hRest(); hp.walk = 1 - seg(t, 56.6, 57.0); hp.phase = t * 6; hp.smile = 0.7; hp.armR = [-0.3, -0.1];
    const hpos = walkTo(HUNT, [5.9, 0, 5.4], t, T.trap, 57.0);
    st.humans.push({ pos: hpos, yaw: yawTo(hpos, EXIT_C), p: hp, look: HUNTER });
    return st;
  }
}

// ------------------------------------------------------------------ props and signs
const NetCoil: React.FC = () => (
  <group position={[0, -0.04, 0.06]} rotation={[0.3, 0, 0.2]}>
    <mesh material={plainMat("#a88a5a", 0.95)}><torusGeometry args={[0.13, 0.045, 8, 18]} /></mesh>
    <mesh material={plainMat("#8a6e44", 0.95)} position={[0, -0.08, 0.02]} scale={[0.12, 0.1, 0.06]}><sphereGeometry args={[1, 10, 8]} /></mesh>
  </group>
);
const JAMUN_OFFS: V[] = [[0, 0, 0], [0.05, 0.02, 0.02], [-0.05, 0.015, 0.01], [0.02, -0.05, 0.02], [-0.03, -0.045, -0.01], [0.0, 0.055, -0.02], [0.06, -0.03, -0.02], [-0.065, -0.01, -0.02], [0.01, -0.095, 0]];
const jamunMat = () => mat("jamun", () => new THREE.MeshStandardMaterial({ color: "#3a123a", roughness: 0.18, metalness: 0.1 }));
const JamunBunch: React.FC<{ glow: number }> = ({ glow }) => (
  <group>
    {JAMUN_OFFS.map((o, k) => <mesh key={k} position={o} scale={[0.03, 0.036, 0.03]} material={jamunMat()}><sphereGeometry args={[1, 12, 10]} /></mesh>)}
    <mesh position={[0.01, 0.1, 0]} rotation={[0, 0, 0.5]} scale={[0.05, 0.012, 0.025]}><sphereGeometry args={[1, 10, 6]} /><meshStandardMaterial color="#3e7a2a" roughness={0.6} /></mesh>
    <mesh position={[0, 0.07, 0]}><cylinderGeometry args={[0.004, 0.004, 0.06, 5]} /><meshStandardMaterial color="#4a3a20" /></mesh>
    <mesh scale={0.16}><sphereGeometry args={[1, 16, 12]} /><meshBasicMaterial color="#ffd070" transparent opacity={0.22 * glow} depthWrite={false} /></mesh>
  </group>
);
const SignMesh: React.FC<{ s: Sign; cam: V }> = ({ s, cam }) => {
  const yaw = yawTo(s.pos, cam);
  const red = mat("signRed", () => new THREE.MeshStandardMaterial({ color: "#e0202a", emissive: "#ff2a2a", emissiveIntensity: 0.9, roughness: 0.3, transparent: true }));
  red.opacity = s.o;
  const cross = (w: number) => [-1, 1].map((k) => <mesh key={k} material={red} position={[0, 0, 0.12]} rotation={[0, 0, k * Math.PI / 4]}><boxGeometry args={[w, w * 0.12, 0.03]} /></mesh>);
  return (
    <group position={s.pos} rotation={[0, yaw, 0]} scale={s.s}>
      {s.kind === "heart" || s.kind === "heartX" ? <Heart glow={s.kind === "heart" ? 0.9 : 0.2} /> : null}
      {s.kind === "heartX" ? <>
        {[[-0.05, 0.2, 0.5], [0.04, 0.0, -0.6], [-0.03, -0.2, 0.5]].map(([x, y, r], k) => <mesh key={k} position={[x, y, 0.16]} rotation={[0, 0, r]}><boxGeometry args={[0.05, 0.24, 0.02]} /><meshBasicMaterial color="#120808" /></mesh>)}
        {cross(1.3)}
      </> : null}
      {s.kind === "jamun" || s.kind === "jamunX" ? <group scale={1.6}><JamunBunch glow={s.kind === "jamun" ? 1 : 0.4} /></group> : null}
      {s.kind === "jamunX" ? <group scale={0.42}>{cross(0.9)}</group> : null}
      {s.kind === "warn" ? <>
        <mesh material={red} position={[0, 0.06, 0]}><boxGeometry args={[0.05, 0.16, 0.04]} /></mesh>
        <mesh material={red} position={[0, -0.07, 0]}><sphereGeometry args={[0.032, 12, 10]} /></mesh>
        <mesh scale={0.2}><sphereGeometry args={[1, 16, 12]} /><meshBasicMaterial color="#ff3030" transparent opacity={0.18 * s.o} depthWrite={false} /></mesh>
      </> : null}
    </group>
  );
};
const tube = (pts: THREE.Vector3[]) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 30, 0.014, 6, false);
const ThreadMesh: React.FC<{ th: Thread }> = ({ th }) => {
  const mid: V = add(lerp3(th.a, th.b, 0.5), [0, -0.12, 0]);
  const pts = new THREE.CatmullRomCurve3([new THREE.Vector3(...th.a), new THREE.Vector3(...mid), new THREE.Vector3(...th.b)]).getPoints(40);
  const cut = th.cut ?? 0;
  const col = cut > 0 ? "#ff5040" : "#ffd070", em = cut > 0 ? "#ff2010" : "#ffb030";
  const parts: THREE.Vector3[][] = cut > 0
    ? [pts.slice(0, Math.max(2, Math.round(20 * (1 - cut)))), pts.slice(Math.min(39, 41 - Math.max(2, Math.round(20 * (1 - cut)))))]
    : [pts.slice(0, Math.max(2, Math.round(41 * th.k)))];
  return <>{parts.map((p, k) => p.length > 1 ? <mesh key={k} geometry={tube(p)}><meshStandardMaterial color={col} emissive={em} emissiveIntensity={1.4 * th.glow} roughness={0.3} transparent opacity={1 - 0.5 * cut} /></mesh> : null)}</>;
};
/** the hunter's rope net: flies flat from his hands, then drapes over the croc as a dome */
const NetMesh: React.FC<{ n: Net }> = ({ n }) => {
  const rope = plainMat("#b89a68", 0.95), stone = plainMat("#4a4440", 0.9);
  const NU = 9, NV = 13, hx = 0.72, hz = 1.45, cz = 0.25;
  const land = n.k >= 1;
  const centre: V = land ? n.c : arc(n.from, n.c, n.k, 1.3);
  const spread = land ? 1 : lerp(0.35, 1.1, n.k);
  const P = (i: number, j: number): V => {
    const u = i / (NU - 1) * 2 - 1, v = j / (NV - 1) * 2 - 1;
    const dome = 0.05 + 0.46 * Math.pow(Math.max(0, 1 - u * u), 0.55) * Math.pow(Math.max(0, 1 - v * v), 0.35) + 0.03 * n.wig * Math.sin(u * 3 + v * 2);
    const sag = -0.15 * (1 - u * u) * (1 - v * v);
    const local: V = land ? [u * hx * (1 + 0.04 * n.wig * v), dome, cz + v * hz] : [u * hx * spread, sag, cz * 0 + v * hz * spread * 0.8];
    return add(centre, rotY(local, n.yaw + (land ? 0 : n.k * 1.2)));
  };
  const segs: React.ReactElement[] = [];
  for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) {
    if (i < NU - 1) segs.push(<Branch key={`u${i}_${j}`} a={P(i, j)} b={P(i + 1, j)} r0={0.008} r1={0.008} m={rope} />);
    if (j < NV - 1) segs.push(<Branch key={`v${i}_${j}`} a={P(i, j)} b={P(i, j + 1)} r0={0.008} r1={0.008} m={rope} />);
  }
  const rim: V[] = [];
  for (let i = 0; i < NU; i += 2) rim.push(P(i, 0), P(i, NV - 1));
  for (let j = 2; j < NV - 1; j += 2) rim.push(P(0, j), P(NU - 1, j));
  return <group>{segs}{rim.map((p, k) => <mesh key={"st" + k} position={p} material={stone}><sphereGeometry args={[0.035, 8, 6]} /></mesh>)}</group>;
};

// ------------------------------------------------------------------ sets: the river bank, the jamun tree, the jackal's cave
const Cave: React.FC<{ t: number }> = ({ t }) => {
  const rock = useMemo(() => new THREE.MeshStandardMaterial({ map: dirtTex(5, "#5e564c"), roughness: 0.95, color: "#ffffff", side: THREE.DoubleSide, flatShading: true }), []);
  const lump = useMemo(() => new THREE.MeshStandardMaterial({ map: dirtTex(4, "#6e665a"), roughness: 0.95, color: "#ffffff", flatShading: true }), []);
  const floor = useMemo(() => new THREE.MeshStandardMaterial({ map: dirtTex(6, "#4a4034"), roughness: 1, color: "#ffffff" }), []);
  const flame = useMemo(() => new THREE.MeshBasicMaterial({ map: flameTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), []);
  const fl = 1 + 0.12 * Math.sin(t * 17) + 0.08 * Math.sin(t * 29);
  return (
    <group>
      <mesh position={CAVE} scale={[1, CAVE_H, 1]} material={rock}><sphereGeometry args={[CAVE_R, 40, 16, 0.72, Math.PI * 2 - 1.44, 0, Math.PI / 2]} /></mesh>
      <mesh position={[CAVE[0], 0.012, CAVE[2]]} rotation={[-Math.PI / 2, 0, 0]} material={floor}><circleGeometry args={[CAVE_R - 0.02, 40]} /></mesh>
      {[[2.2, 3.4, 1.2, 0.9], [-0.4, 3.5, 1.0, 0.8], [1.6, -3.3, 1.1, 0.8], [3.4, 0.4, 1.4, 1.1], [-2.3, 2.9, 0.8, 0.6], [-2.4, -2.8, 0.8, 0.6], [0.6, 0.2, 1.4, 0.3]].map(([x, z, r, h], k) =>
        <mesh key={"lp" + k} material={lump} position={[CAVE[0] + x, k === 6 ? CAVE_R * CAVE_H + 0.05 : h * 0.4, CAVE[2] + z]} scale={[r, h, r * 0.9]} rotation={[0, k, 0]}><icosahedronGeometry args={[1, 1]} /></mesh>)}
      {/* small fire */}
      <group position={FIRE}>
        {[0, 1, 2, 3, 4].map((k) => <mesh key={k} material={plainMat("#5a5048", 0.9)} position={[Math.cos(k * 1.26) * 0.2, 0.04, Math.sin(k * 1.26) * 0.2]} scale={[0.07, 0.05, 0.07]}><icosahedronGeometry args={[1, 0]} /></mesh>)}
        {[0, 1].map((k) => <mesh key={"w" + k} material={plainMat("#3a2a1a", 0.9)} position={[0, 0.05, 0]} rotation={[0, k * 1.3, Math.PI / 2]}><cylinderGeometry args={[0.025, 0.025, 0.3, 6]} /></mesh>)}
        <mesh material={flame} position={[0, 0.2 * fl, 0]} scale={[0.22, 0.36 * fl, 1]}><planeGeometry args={[1, 1]} /></mesh>
        <mesh material={flame} position={[0, 0.17 * fl, 0]} rotation={[0, Math.PI / 2, 0]} scale={[0.2, 0.32 * fl, 1]}><planeGeometry args={[1, 1]} /></mesh>
        <pointLight position={[0, 0.45, 0]} intensity={3.2 * fl} distance={5} decay={1.6} color="#ffa040" />
      </group>
      {/* the vaid's herb pots and leaf bundles */}
      {[[12.55, 4.85, 0.11], [12.75, 2.55, 0.09], [12.35, 2.3, 0.07], [8.0, 2.75, 0.09], [7.95, 4.35, 0.08]].map(([x, z, r], k) => <group key={"pt" + k} position={[x, 0, z]}>
        <mesh material={plainMat("#9a5a32", 0.8)} position={[0, r * 1.1, 0]} scale={[1, 1.15, 1]}><sphereGeometry args={[r, 14, 10]} /></mesh>
        <mesh material={plainMat("#8a4e2a", 0.8)} position={[0, r * 2.2, 0]}><cylinderGeometry args={[r * 0.55, r * 0.6, r * 0.4, 12]} /></mesh>
        <mesh material={plainMat("#4e7a2e", 0.7)} position={[0, r * 2.5, 0]} scale={[r * 0.8, r * 0.5, r * 0.8]}><sphereGeometry args={[1, 8, 6]} /></mesh>
      </group>)}
    </group>
  );
};
const BUSHES: [number, number, number, number][] = [[4.2, 7.6, 1.0, 1], [6.6, 7.8, 0.9, 2], [3.2, 5.0, 0.8, 3], [13.6, 7.4, 1.1, 4], [14.2, 0.6, 1.0, 5], [5.6, 0.6, 0.7, 6], [-4.4, 4.6, 1.0, 2], [1.8, 6.2, 0.9, 4]];
const World: React.FC<{ t: number }> = ({ t }) => {
  const leaves = useLeaves([{ c: [-2.6, 3.6, 1.7], r: 1.6, n: 340 }, { c: [-1.9, 3.0, 0.9], r: 1.0, n: 160 }, { c: [15.5, 4.2, 6.5], r: 1.9, n: 260 }, { c: [6.0, 4.4, 10.5], r: 1.8, n: 240 }], 51, 0.3);
  const berries = useMemo(() => { const r = rng(7); return Array.from({ length: 60 }, () => { const a = r() * 6.28, b = r() * 1.2 + 0.2, d = 1.0 + r() * 0.55; return [-2.4 + Math.cos(a) * Math.sin(b) * d, 3.3 + Math.cos(b) * d * 0.7 - 0.4, 1.5 + Math.sin(a) * Math.sin(b) * d] as V; }); }, []);
  return (
    <group>
      <River t={t} clear={[[0, 1.5], [0.6, 1.0], [-0.9, 2.6], [1.35, 2.5]]} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[20, 0.001, 10]} material={useMemo(() => new THREE.MeshStandardMaterial({ map: dirtTex(30, "#76683e"), roughness: 1, color: "#ffffff" }), [])}><planeGeometry args={[24, 24]} /></mesh>
      <Tree at={TREE_AT} h={3.4} branches={[[1.9, BR_TIP], [2.6, [-3.6, 3.3, 2.4]]]} />
      <primitive object={leaves} />
      {berries.map((p, k) => <mesh key={"b" + k} position={p} scale={0.035} material={jamunMat()}><sphereGeometry args={[1, 8, 6]} /></mesh>)}
      {[[15.5, 6.5], [6.0, 10.5]].map(([x, z], k) => <Tree key={"tr" + k} at={[x, 0, z]} h={3.6} />)}
      {BUSHES.map(([x, z, s, sd], k) => <group key={"bu" + k} position={[x, 0, z]}><Bush s={s} seed={sd} /></group>)}
      <Cave t={t} />
    </group>
  );
};

// ------------------------------------------------------------------ scene
const Scene: React.FC<{ t: number; st: Stage }> = ({ t, st }) => (
  <>
    <CameraRig cam={st.cam} />
    <OutdoorLight name={st.light} />
    <World t={t} />
    {st.crocs.map((a, k) => { const b = cBase(a); return (
      <group key={"cr" + k}>
        <group position={b} rotation={[0, a.yaw, 0]} scale={a.s}><Croc p={a.p} skin={a.skin} /></group>
        {a.water ? null : <Blob at={a.pos} sx={0.9 * a.s} sz={2.4 * a.s} yaw={a.yaw} o={0.5} />}
      </group>); })}
    {st.jackals.map((a, k) => <group key={"jk" + k}><group position={a.pos} rotation={[0, a.yaw, 0]} scale={a.s}><Jackal p={a.p} look={VAID} /></group><Blob at={a.pos} sx={0.32 * a.s} sz={0.8 * a.s} yaw={a.yaw} /></group>)}
    {st.monkeys.map((a, k) => <group key={"mk" + k}><group position={a.pos} rotation={[0, a.yaw, 0]}><group rotation={[a.pitch ?? 0, 0, 0]} scale={a.s}><Monkey look={RAJU} p={{ ...a.p, scarf: "#2a6ab8" }} /></group></group>{a.pos[1] < 0.3 ? <Blob at={a.pos} sx={0.35 * a.s} /> : null}</group>)}
    {st.humans.map((a, k) => <group key={"hu" + k}><group position={a.pos} rotation={[0, a.yaw, 0]} scale={a.s ?? 1}><Human look={a.look} p={a.p} /></group><Blob at={a.pos} sx={0.5} /></group>)}
    {st.signs.map((s, k) => <SignMesh key={"sg" + k} s={s} cam={st.cam.pos} />)}
    {st.threads.map((th, k) => <ThreadMesh key={"th" + k} th={th} />)}
    {st.jamuns.map((p, k) => <mesh key={"jm" + k} position={p} scale={[0.03, 0.036, 0.03]} material={jamunMat()}><sphereGeometry args={[1, 10, 8]} /></mesh>)}
    {st.rings.length ? <Ripples rings={st.rings} /> : null}
    {st.net ? <NetMesh n={st.net} /> : null}
  </>
);

export const Siyaar: React.FC = () => {
  const frame = useCurrentFrame(); const t = frame / FPS; const mode = modeAt(t); const grade = gradeAt(mode);
  const st = stageAt(t); st.light = st.light ?? lightAt(mode);
  const bump = (c: number, w: number, a: number) => Math.max(0, 1 - Math.abs(t - c) / w) * a;
  const shake = Math.max(bump(23.4, 0.3, 0.5), bump(46.9, 0.3, 0.6), bump(49.7, 0.3, 0.35), bump(T.land + 0.05, 0.3, 0.8));
  const cuts = [T.siyaar, T.dil0, T.follow, T.gufa, T.hansa, T.kyun, T.bola, T.bimari, T.chilla, T.shikari, T.jaal, T.trap];
  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <AbsoluteFill style={{ filter: gradeFilter(grade, frame), transform: layerTransform(frame, grade, false, shake) }}>
        <ThreeCanvas width={1080} height={1920} camera={{ fov: 40, position: [0, 2, 6] }}><Scene t={t} st={st} /></ThreeCanvas>
      </AbsoluteFill>
      <Overlay t={t} frame={frame} subs={SUBS} grade={grade} cuts={cuts} flashes={[T.now, T.mem1, T.run, T.jhooth, T.dost, T.ekbaat, T.mem3, T.baith, T.phenk, T.jhapta, T.land]} end={END} shake={shake * 0.4} />
      <div style={{ position: "absolute", top: 96, left: 0, right: 0, textAlign: "center", fontFamily: "sans-serif", fontWeight: 700, fontSize: 30, color: "rgba(255,255,255,0.78)", textShadow: "0 2px 8px rgba(0,0,0,0.7)", letterSpacing: 1 }}>@anshul_rathaur47</div>
    </AbsoluteFill>
  );
};
