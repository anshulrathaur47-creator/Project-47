import { ThreeCanvas } from "@remotion/three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { MLook, MPose, Monkey, clamp, lerp, mRest, seg } from "./Real";
import { CPose, Croc, Heart, TPose, Turtle, cRest, tRest } from "./Croc";
import { FPose, Fox, fRest } from "./FoxCrane";
import { Cam, CameraRig, OutdoorLight, Ripples, River, Sub, Tree, V, WY, add, arc, lerp3, rotY } from "./Stage";

// "Badla ya Maafi?" (reel DgcNJMgSSo5): sequel to the monkey and crocodile. The crocodile's son comes for revenge; the monkey
// rides anyway and brings his heart; the old crocodile tells what the mother said; twist: whoever said only a monkey's heart
// could save her had lied (a jackal-like fox). Full shadows, plus 2D graphics: title, flashback film frames, glitch twist.
export const DURATION = 1703;
const FPS = 30;
const END = DURATION / FPS;

const SUBS: Sub[] = [
  [0.0, 1.95, "“मेरी माँ तुम्हारी वजह से मरी थी।”"],
  [1.98, 4.4, "मगरमच्छ का बेटा बंदर से बदला लेने आया था।"],
  [4.44, 6.0, "बंदर झूठ बोल सकता था,"],
  [6.02, 8.85, "पर जब बेटे ने कहा, “मेरी पीठ पर बैठो”,"],
  [8.88, 9.88, "सबने रोका,"],
  [9.9, 11.1, "पर बंदर बैठ गया।"],
  [11.14, 14.4, "बीच नदी में बेटा बोला, “मुझे तुम्हारा दिल चाहिए।”"],
  [14.68, 18.8, "सालों पहले यहीं बंदर ने झूठ बोला था कि दिल पेड़ पर है,"],
  [18.84, 22.4, "पर इस बार उसने कहा, “दिल साथ लाया हूँ, ले लो।”"],
  [22.58, 25.5, "बेटे ने पूछा, “तुम जानते थे, फिर भी आए?”"],
  [25.6, 28.8, "बंदर बोला, “तुम्हारे पापा भी मेरा झूठ जानते थे,"],
  [28.82, 30.65, "फिर भी उन्होंने मुझे जाने दिया।”"],
  [30.68, 32.8, "तभी बूढ़ा मगरमच्छ आया और बोला,"],
  [32.84, 37.0, "“जब मैं खाली हाथ लौटा, तो तेरी माँ को सब पता चल गया था।"],
  [37.0, 41.5, "उसने बस इतना कहा, अच्छा हुआ तुमने अपने दोस्त को नहीं मारा।”"],
  [41.56, 45.2, "ये सुनकर बेटा रो पड़ा, और दोनों दोस्त गले लगे।"],
  [45.26, 48.65, "पर तभी बूढ़े मगरमच्छ ने एक और राज़ खोला,"],
  [48.68, 52.84, "जिसने कहा था कि सिर्फ़ बंदर का दिल माँ को बचा सकता है…"],
  [52.86, 55.6, "उसने झूठ बोला था।"],
];

type G = "revenge" | "normal" | "sepia" | "memory" | "golden" | "twist";
type Sh = { id: string; t: number; light: string; grade: G; label?: string };
const SHOTS: Sh[] = [
  { id: "eyes", t: 0, light: "eve", grade: "revenge" },
  { id: "swim", t: 1.98, light: "eve", grade: "revenge" },
  { id: "monkey", t: 4.44, light: "eve", grade: "normal" },
  { id: "invite", t: 6.02, light: "eve", grade: "normal" },
  { id: "roka", t: 8.88, light: "eve", grade: "normal" },
  { id: "baith", t: 9.9, light: "eve", grade: "normal" },
  { id: "beech", t: 11.14, light: "eve", grade: "revenge" },
  { id: "flash1", t: 14.68, light: "day", grade: "sepia", label: "◀◀ सालों पहले" },
  { id: "dil", t: 18.84, light: "golden", grade: "golden" },
  { id: "shock", t: 22.58, light: "golden", grade: "golden" },
  { id: "papa", t: 25.6, light: "golden", grade: "golden" },
  { id: "jaane", t: 28.82, light: "day", grade: "sepia", label: "◀◀ सालों पहले" },
  { id: "old", t: 30.68, light: "golden", grade: "golden" },
  { id: "lauta", t: 32.84, light: "morn", grade: "memory", label: "◀◀ उस दिन" },
  { id: "achha", t: 37.0, light: "morn", grade: "memory", label: "◀◀ उस दिन" },
  { id: "gale", t: 41.56, light: "sunset", grade: "golden" },
  { id: "raaz", t: 45.26, light: "eve", grade: "twist" },
  { id: "fox", t: 48.68, light: "eve", grade: "twist", label: "असली सच" },
  { id: "jhooth", t: 52.86, light: "eve", grade: "twist" },
];
const shotAt = (t: number) => { let s = SHOTS[0]; for (const x of SHOTS) if (t >= x.t) s = x; return s; };

// ------------------------------------------------------------------ places (river runs along x; near bank z > -0.4, water at WY)
const TREE: V = [1.5, 0, 1.0];
const BRANCH: V = [0.62, 2.18, 0.35];          // where the old monkey sits
const KIDS: V = [2.05, 2.55, 0.55];            // two young monkeys on another branch
const TURTLE: V = [-0.75, 0, -0.15];
const BANK: V = [0.55, WY - 0.12, -0.85];      // the son waits at the bank
const MID: V = [0.0, WY - 0.12, -4.4];         // the middle of the river
const MOM: V = [-6.2, 0.02, 0.35];              // the mother on the bank (memories)
const FOXAT: V = [6.0, 0, 0.05];                // where the fox whispered (memories)

// ------------------------------------------------------------------ characters
const SON: [number, number, number] = [104, 34, 30], SON_S = 0.66;   // a young bright-green crocodile
const OLD: [number, number, number] = [52, 8, 23], OLD_S = 0.86;     // the father, now grey
const YOUNG_DAD: [number, number, number] = [62, 18, 24];            // the father years ago
const MOTHER: [number, number, number] = [38, 30, 33], MOM_S = 0.74;   // a lighter, brown-gold mother
const OLDMONK: MLook = { fur: "#9c8e80", furLow: "#8a7c6e", chest: "#ddd2c0", face: "#c89a8c", scar: true };
const YOUNGMONK: MLook = { fur: "#b4723e", furLow: "#9c5e32", chest: "#e2c49a", face: "#d48a7a" };
const KIDMONK: MLook = { fur: "#a8683a", furLow: "#8e5630", chest: "#dcbc94", face: "#d29080" };
const MS = 1.3;

type C = { pos: V; yaw: number; p: CPose; skin: [number, number, number]; s: number };
type Mk = { pos: V; yaw: number; pitch: number; p: MPose; look: MLook; s: number; heart?: number };
const onBack = (c: C): V => add(c.pos, rotY([0, 0.44 * c.s, -0.1 * c.s], c.yaw));
const talk = (t: number, a = 0.18) => 0.05 + a * Math.abs(Math.sin(t * 9));

function castAt(t: number, sh: Sh): { crocs: C[]; monks: Mk[]; fox?: { pos: V; yaw: number; p: FPose }; turtle?: { pos: V; yaw: number; p: TPose } } {
  const crocs: C[] = [], monks: Mk[] = [];
  const L = (a: number, b: number) => seg(t, a, b);
  const id = sh.id;
  const sonP = () => { const p = cRest(); p.phase = t * 2; return p; };
  const oldMonk = (pos: V, yaw: number, f: (p: MPose) => void = () => {}, pitch = 0) => { const p = mRest(); p.tail = t * 1.2; f(p); monks.push({ pos, yaw, pitch, p, look: OLDMONK, s: MS }); };
  if (id === "eyes") {   // red eyes rise out of the dark water
    const p = sonP(); p.red = 0.9; p.eyes = 0.75; p.headPitch = -0.1;
    crocs.push({ pos: add(MID, [0.3, -0.28 + 0.2 * L(0, 1.4), 1.0]), yaw: 0.25, p, skin: SON, s: SON_S });
  } else if (id === "swim") {   // races to the bank
    const p = sonP(); p.swim = 1; p.phase = t * 7; p.red = 0.8;
    crocs.push({ pos: lerp3(add(MID, [-2.5, 0, 1.0]), BANK, L(1.98, 4.4)), yaw: lerp(0.9, 0, L(3.4, 4.4)), p, skin: SON, s: SON_S });
    oldMonk(BRANCH, Math.PI, (q) => { q.headPitch = 0.35; q.eyes = 0.8; });
  } else if (["monkey", "invite", "roka", "baith"].indexOf(id) >= 0) {
    const p = sonP(); p.headPitch = -0.35; p.red = 0.35; p.jaw = id === "invite" && t > 6.9 && t < 8.85 ? talk(t, 0.14) : 0.03;
    const c: C = { pos: BANK, yaw: id === "baith" ? lerp(0, Math.PI, L(10.8, 11.14)) : 0, p, skin: SON, s: SON_S };
    crocs.push(c);
    if (id === "baith") {   // jumps down onto the son's back
      const k = L(9.95, 10.75); const to = onBack({ ...c, yaw: 0 });
      oldMonk(k < 1 ? arc(BRANCH, to, k, 0.5) : onBack(c), k < 1 ? Math.PI : c.yaw, (q) => { q.lean = 0.25; q.armL = [-1.6 * (1 - k), 0.5]; q.armR = [-1.6 * (1 - k), -0.5]; q.eyes = 0.85; }, k < 1 ? 0.5 * Math.sin(k * Math.PI) : 0);
    } else oldMonk(BRANCH, Math.PI, (q) => { q.headPitch = 0.4; q.eyes = id === "monkey" ? 0.55 : 0.8; q.brow = id === "monkey" ? 0.3 : 0; q.grin = id === "monkey" ? 0.15 : 0; });
    if (id === "roka") {   // the young monkeys wave "no"
      [0, 1].forEach((i) => { const p2 = mRest(); p2.armL = [-2.2, 0.6 + 0.5 * Math.sin(t * 14 + i)]; p2.armR = [-2.2, -0.6 - 0.5 * Math.sin(t * 14 + i)]; p2.mouth = 0.4; p2.brow = 0.8; p2.headYaw = 0.5 * Math.sin(t * 10 + i);
        monks.push({ pos: add(KIDS, [i * 0.42 - 0.2, 0, i * 0.1]), yaw: Math.PI + 0.4, pitch: 0, p: p2, look: KIDMONK, s: 1.0 }); });
    }
  } else if (["beech", "dil", "shock", "papa", "old", "gale", "raaz"].indexOf(id) >= 0) {   // the middle of the river
    const p = sonP(); const c: C = { pos: MID, yaw: Math.PI, p, skin: SON, s: SON_S };
    if (id === "beech") { p.swim = L(11.14, 11.8) < 1 ? 0.6 : 0; p.headYaw = -1.15 * L(11.6, 12.2); p.red = 0.9; p.jaw = t > 12.4 ? talk(t, 0.22) : 0.04; c.pos = lerp3(add(MID, [0, 0, 1.6]), MID, L(11.14, 11.9)); }
    else if (id === "dil") { p.headYaw = -1.15; p.red = 0.6 * (1 - L(20.5, 22.0)); p.eyes = 0.9 + 0.2 * L(20.5, 21.2); }
    else if (id === "shock") { p.headYaw = -1.15; p.red = 0; p.eyes = 1.15; p.jaw = t > 23.2 ? talk(t, 0.1) : 0.12; p.sad = 0.3; }
    else if (id === "papa" || id === "old") { p.headYaw = -1.0; p.eyes = 0.9; p.sad = 0.5; if (id === "old") p.headYaw = lerp(-1.0, 0.9, L(31.0, 31.8)); }
    else if (id === "gale") { p.headYaw = -0.9 * (1 - L(41.8, 42.4)); p.sad = 1; p.tear = 1; p.eyes = 0.45; }
    else { p.headYaw = 0.9; p.eyes = 1.05; }
    crocs.push(c);
    const seat = onBack(c);
    if (id === "gale") {   // the monkey climbs to the snout and hugs him
      const k = L(42.3, 43.2); const snout = add(c.pos, rotY([0, 0.33 * c.s, 1.05 * c.s], c.yaw));
      oldMonk(k < 1 ? arc(seat, snout, k, 0.2) : snout, c.yaw + Math.PI, (q) => { q.lean = 0.45; q.armL = [-1.4, 0.95]; q.armR = [-1.4, -0.95]; q.elbowL = -1.2; q.elbowR = -1.2; q.eyes = 0.3; q.grin = 0.5; q.tear = 0.6; }, 0.2 * k);
    } else oldMonk(seat, c.yaw + (id === "beech" || id === "dil" || id === "shock" || id === "papa" ? -0.5 : 0), (q) => {
      q.eyes = 0.8; q.headYaw = 0.4;
      if (id === "dil") { const o = L(19.6, 20.4); q.armL = [-1.5 * o - 0.4, 0.05]; q.armR = [-1.5 * o - 0.4, -0.05]; q.elbowL = -0.9; q.elbowR = -0.9; q.grin = 0.3; q.eyes = 0.65; }
      if (id === "papa") { q.mouth = 0.25 * Math.abs(Math.sin(t * 9)); q.grin = 0.25; q.eyes = 0.7; }
      if (id === "raaz" || id === "old") { q.headYaw = 1.0; q.brow = 0.6; }
    });
    if (id === "dil") monks[monks.length - 1].heart = L(19.8, 20.5);
    if (id === "old" || id === "raaz") {   // the old father swims in
      const o = cRest(); o.phase = t * 1.4; o.swim = id === "old" ? 0.5 : 0; o.eyes = 0.7; o.sad = 0.6; o.jaw = id === "raaz" && t > 46.0 ? talk(t, 0.12) : 0.02; o.headYaw = id === "raaz" ? 0.4 : -0.2;
      crocs.push({ pos: id === "old" ? lerp3(add(MID, [-4.5, 0, 0.6]), add(MID, [-1.7, -0.02, 0.4]), L(30.68, 32.8)) : add(MID, [-1.7, -0.02, 0.4]), yaw: Math.PI / 2 + 0.2, p: o, skin: OLD, s: OLD_S });
    }
  } else if (id === "flash1" || id === "jaane") {   // years ago: the young monkey and the young father
    const p = cRest(); p.phase = t * 2;
    if (id === "flash1") {
      const leap = L(17.4, 18.2); p.headYaw = -1.0 * L(15.2, 15.8); p.jaw = t > 15.8 && t < 17.0 ? talk(t, 0.12) : 0.03;
      const c: C = { pos: lerp3(add(MID, [0, 0, 1.6]), add(BANK, [0, 0, -0.5]), L(15.6, 17.2)), yaw: Math.PI + lerp(0, Math.PI, L(15.6, 16.6)), p, skin: YOUNG_DAD, s: 0.8 };
      crocs.push(c);
      const q = mRest(); q.armR = [-2.4 * L(14.9, 15.3), -0.6]; q.elbowR = -0.1; q.mouth = t > 15.0 && t < 16.6 ? 0.25 * Math.abs(Math.sin(t * 9)) : 0; q.grin = 0.4; q.eyes = 0.85; q.headYaw = 0.8;
      monks.push({ pos: leap > 0 ? arc(onBack(c), BRANCH, leap, 0.8) : onBack(c), yaw: c.yaw, pitch: 0, p: q, look: YOUNGMONK, s: 1.2 });
    } else {
      p.headYaw = 0; p.sad = 0.7; p.eyes = 0.6; p.swim = L(29.6, 30.6) > 0 ? 0.6 : 0;
      crocs.push({ pos: lerp3(add(BANK, [0, 0, -0.3]), add(BANK, [-1.5, 0, -2.6]), L(29.6, 30.68)), yaw: lerp(0, Math.PI + 0.6, L(29.4, 29.9)), p, skin: YOUNG_DAD, s: 0.8 });
      const q = mRest(); q.headPitch = 0.45; q.eyes = 0.8; q.brow = 0.6; monks.push({ pos: BRANCH, yaw: Math.PI, pitch: 0, p: q, look: YOUNGMONK, s: 1.2 });
    }
  } else if (id === "lauta" || id === "achha") {   // the father comes back empty-handed to the sick mother
    const m = cRest(); m.eyes = id === "achha" ? 0.65 : 0.5; m.sad = id === "achha" ? 0.1 : 0.6; m.jaw = id === "achha" && t > 37.4 && t < 40.4 ? talk(t, 0.06) : 0; m.headYaw = id === "achha" ? 0 : 0.3; m.headPitch = 0.05;
    crocs.push({ pos: MOM, yaw: 2.24, p: m, skin: MOTHER, s: MOM_S });
    const d = cRest(); d.phase = t * 2; d.swim = L(32.84, 34.6) < 1 ? 0.6 : 0; d.sad = 0.8; d.eyes = 0.55; d.headPitch = id === "achha" ? 0.15 : 0.05;
    crocs.push({ pos: lerp3(add(MOM, [2.2, WY - 0.14, -1.6]), add(MOM, [1.05, -0.02, -0.85]), L(32.84, 34.6)), yaw: -0.9, p: d, skin: YOUNG_DAD, s: 0.8 });
  } else {   // the fox who lied, whispering to the father beside the sick mother
    const f = fRest(); f.snarl = id === "jhooth" ? 0.5 : 0.25; f.eyes = 0.55; f.brow = -0.4; f.mouth = id === "fox" ? 0.15 * Math.abs(Math.sin(t * 8)) : 0.1; f.tail = t * 2; f.headPitch = 0.2; f.ears = 0;
    const d = cRest(); d.eyes = 0.8; d.sad = 0.6; d.headPitch = -0.2;
    crocs.push({ pos: add(FOXAT, [-1.0, WY - 0.12, -0.55]), yaw: 1.25, p: d, skin: YOUNG_DAD, s: 0.8 });
    crocs.push({ pos: add(FOXAT, [-1.6, 0.02, 0.9]), yaw: Math.PI / 2, p: (() => { const m = cRest(); m.eyes = 0.3; m.sad = 0.8; return m; })(), skin: MOTHER, s: MOM_S });
    return { crocs, monks, fox: { pos: add(FOXAT, [0.35, 0, 0.15]), yaw: -2.5, p: f } };
  }
  const turtle = id === "roka" || id === "invite" ? { pos: TURTLE, yaw: 0.6, p: (() => { const q = tRest(); q.neck = id === "roka" ? 1 : 0.6; q.headYaw = id === "roka" ? 0.6 * Math.sin(t * 9) : 0.3; q.mouth = id === "roka" ? 0.4 : 0; return q; })() } : undefined;
  return { crocs, monks, turtle };
}

// ------------------------------------------------------------------ camera per shot
function camAt(t: number, sh: Sh, k: ReturnType<typeof castAt>): Cam {
  const L = (a: number, b: number) => seg(t, a, b);
  const son = k.crocs[0];
  const snoutOf = (c: C): V => add(c.pos, rotY([0, 0.3 * c.s, 1.1 * c.s], c.yaw));
  const m = k.monks[0];
  switch (sh.id) {
    case "eyes": { const h = snoutOf(son); return { pos: add(h, [0.25, 0.12, 0.95 - 0.25 * L(0, 1.98)]), target: add(son.pos, [0, 0.3 * son.s + 0.06, 0.75 * son.s]), fov: 34 }; }
    case "swim": return { pos: [-1.3, 1.25, 1.3], target: add(son.pos, [0, 0.1, 0]), fov: 46 };
    case "monkey": return { pos: add(BRANCH, [0.25, 0.32, -0.95]), target: add(BRANCH, [0, 0.42, 0]), fov: 38 };
    case "invite": return t < 7.4 ? { pos: add(BANK, [1.1, 0.42, -1.1]), target: add(BANK, [0, 0.35, 0.35]), fov: 42 } : { pos: [-0.9, 0.9, -2.2], target: [0.6, 1.2, 0.0], fov: 46 };
    case "roka": return { pos: add(KIDS, [-0.4, -0.3, -1.6]), target: add(KIDS, [0, 0.2, 0]), fov: 42 };
    case "baith": return { pos: [1.9, 1.4, -2.0], target: [0.6, 1.2, -0.3], fov: 48 };
    case "beech": return t < 12.4 ? { pos: add(MID, [1.6, 0.6, 1.9]), target: add(MID, [0, 0.2, 0.4]), fov: 44 } : { pos: add(MID, [-1.6, 0.6, -0.2]), target: add(MID, [0, 0.35, -0.2]), fov: 42 };
    case "flash1": return t < 17.3 ? { pos: add(son.pos, [1.6, 0.7, 1.4]), target: add(son.pos, [0, 0.3, 0]), fov: 44 } : { pos: [-1.2, 1.4, -2.6], target: [0.5, 1.5, -0.3], fov: 48 };
    case "dil": { const h = add(m.pos, [0, 0.42, 0]); return t < 19.6 ? { pos: add(MID, [1.5, 0.6, 1.2]), target: add(MID, [0, 0.35, 0]), fov: 42 } : { pos: add(h, rotY([0.12, 0.05, 0.95], m.yaw)), target: add(h, [0, -0.08, 0]), fov: 36 }; }
    case "shock": { const hp = add(son.pos, rotY([0, 0.24 * son.s, 0.92 * son.s], son.yaw)); return { pos: add(hp, rotY([0.25, 0.22, 0.95], son.yaw + son.p.headYaw)), target: add(hp, [0, 0.06, 0]), fov: 36 }; }
    case "papa": { const h = add(m.pos, [0, 0.42, 0]); return { pos: add(h, rotY([0.2, 0.0, 0.8], m.yaw)), target: add(h, [0, -0.04, 0]), fov: 36 }; }
    case "jaane": return { pos: [-1.0, 1.1, -2.2], target: lerp3([0.6, 1.6, 0.2], add(BANK, [-1.0, 0.2, -1.8]), L(29.5, 30.6)), fov: 48 };
    case "old": return { pos: add(MID, [0.6, 0.85, 2.6]), target: add(MID, [-1.0, 0.25, 0.3]), fov: 46 };
    case "lauta": return t < 35.0 ? { pos: add(MOM, [0.9, 0.9, 1.7]), target: add(MOM, [0.6, 0.2, -0.4]), fov: 46 } : { pos: add(MOM, [0.55, 0.6, 1.0]), target: add(MOM, [0.6, 0.25, -0.45]), fov: 40 };
    case "achha": { const hp = add(MOM, rotY([0, 0.18, 0.75], 2.24)); return { pos: lerp3(add(hp, rotY([1.05, 0.2, 0.75], 2.24)), add(hp, rotY([0.85, 0.16, 0.6], 2.24)), L(37, 41.5)), target: add(hp, [0, 0.05, 0]), fov: 38 }; }
    case "gale": { const hp = add(son.pos, rotY([0, 0.3 * son.s, 1.0 * son.s], son.yaw)); return t < 43.3 ? { pos: add(MID, [1.6, 0.75, 1.0]), target: add(MID, [0, 0.3, -0.3]), fov: 44 } : { pos: add(hp, rotY([1.7, 0.3, 0.7], son.yaw)), target: add(hp, [0, 0.22, -0.1]), fov: 42 }; }
    case "raaz": { const o = k.crocs[1]; const hp = add(o.pos, rotY([0, 0.24 * o.s, 0.92 * o.s], o.yaw)); return { pos: add(hp, rotY([0.3, 0.25, 1.15], o.yaw + o.p.headYaw)), target: add(hp, [0, 0.06, 0]), fov: 38 }; }
    case "fox": { const f = k.fox!; return t < 50.8 ? { pos: add(FOXAT, [-0.75, 0.75, -1.45]), target: add(FOXAT, [-0.2, 0.25, -0.1]), fov: 46 } : { pos: add(f.pos, rotY([0.22, 0.62, 1.2], f.yaw)), target: add(f.pos, rotY([0, 0.56, 0.32], f.yaw)), fov: 38 }; }
    case "jhooth": { const f = k.fox!; return { pos: lerp3(add(f.pos, rotY([-0.12, 0.62, 1.1], f.yaw)), add(f.pos, rotY([-0.05, 0.6, 0.85], f.yaw)), L(52.86, 55.5)), target: add(f.pos, rotY([0, 0.57, 0.34], f.yaw)), fov: 36 }; }
  }
  return { pos: [0, 2, 5], target: [0, 1, 0], fov: 44 };
}

// ------------------------------------------------------------------ scene
const Scene: React.FC<{ t: number }> = ({ t }) => {
  const sh = shotAt(t);
  const k = castAt(t, sh);
  const focus: V = sh.id === "lauta" || sh.id === "achha" ? MOM : sh.id === "fox" || sh.id === "jhooth" ? FOXAT : k.crocs[0]?.pos ?? [0, 0, 0];
  const rings: [number, number, number][] = []; k.crocs.filter((c) => c.pos[1] < 0).forEach((c, i) => [0, 1, 2].forEach((j) => rings.push([c.pos[0], c.pos[2], (t * 0.6 + j / 3 + i * 0.17) % 1])));
  return (
    <>
      <CameraRig cam={camAt(t, sh, k)} />
      <OutdoorLight name={sh.light} shadows focus={focus} />
      <River t={t} glow={sh.id === "gale" ? 0.6 : sh.grade === "golden" ? 0.3 : 0} clear={[[TREE[0], TREE[2]], [MOM[0], MOM[2]], [FOXAT[0], FOXAT[2]], [TURTLE[0], TURTLE[2]]]} />
      <Ripples rings={rings} />
      <Tree at={TREE} h={3.4} branches={[[1.9, [0.2, 2.3, 0.2]], [2.4, [2.7, 2.7, 0.7]], [2.8, [1.2, 3.4, 2.2]], [1.5, [2.6, 2.0, 1.8]]]} />
      {/* leaves: a few dark canopy blobs */}
      {[[1.5, 4.1, 1.3, 1.15], [0.5, 3.6, 1.1, 0.65], [2.8, 3.7, 1.4, 0.75], [1.7, 3.8, 2.3, 0.8]].map(([x, y, z, r], i) => <mesh key={i} position={[x, y, z]} castShadow><icosahedronGeometry args={[r, 1]} /><meshStandardMaterial color={["#3e6a2a", "#4a7a30", "#36602a", "#447230"][i]} roughness={0.9} flatShading /></mesh>)}
      {/* the heart on the tree in the old story */}
      {sh.id === "flash1" && t > 15.0 ? <group position={[0.75, 2.75, 0.4]} scale={0.1 + 0.02 * Math.sin(t * 6)}><Heart glow={0.8} /></group> : null}
      {k.crocs.map((c, i) => <group key={"c" + i} position={c.pos} rotation={[0, c.yaw, 0]} scale={c.s}><Croc p={c.p} skin={c.skin} /></group>)}
      {k.monks.map((m, i) => <group key={"m" + i} position={m.pos} rotation={[0, m.yaw, 0]}><group rotation={[m.pitch, 0, 0]} scale={m.s}><Monkey look={m.look} p={m.p} /></group>
        {m.heart ? <group position={[0, 0.3 * m.s, 0.2 * m.s]} scale={0.075 * m.heart * (1 + 0.06 * Math.sin(t * 8))}><Heart glow={1.2} /></group> : null}</group>)}
      {k.fox ? <group position={k.fox.pos} rotation={[0, k.fox.yaw, 0]}><Fox p={k.fox.p} /></group> : null}
      {k.turtle ? <group position={k.turtle.pos} rotation={[0, k.turtle.yaw, 0]} scale={0.5}><Turtle p={k.turtle.p} /></group> : null}
      {/* the mother's memory: a soft warm heart above her when she forgives */}
      {sh.id === "achha" && t > 38.0 ? <group position={add(MOM, [0.3, 0.75 + 0.05 * Math.sin(t * 3), 0.1])} scale={0.09 * seg(t, 38.0, 38.6)}><Heart glow={0.9} /></group> : null}
      {/* hearts floating up while they hug */}
      {sh.id === "gale" && t > 43.0 ? [0, 1, 2, 3, 4].map((j) => { const u = ((t - 43 + j * 0.4) % 2) / 2; return <group key={"hh" + j} position={add(MID, [-0.4 + (j - 2) * 0.18, 0.5 + u * 1.2, -0.5])} scale={0.035 * Math.sin(u * Math.PI)}><Heart glow={1} /></group>; }) : null}
      {/* the angry red heart sign in the middle of the river */}
      {sh.id === "beech" && t > 12.6 ? <group position={add(MID, [-0.35, 0.95, -0.1])} rotation={[0, 0.6, 0]} scale={0.08 * seg(t, 12.6, 13.0)}><Heart glow={1.5} /></group> : null}
    </>
  );
};

// ------------------------------------------------------------------ 2D layer: grades and graphics
const GRADE: Record<G, string> = {
  revenge: "saturate(0.95) contrast(1.18) brightness(0.82)", normal: "saturate(1.05) contrast(1.04)", sepia: "sepia(0.75) saturate(0.7) contrast(1.06) brightness(0.95)",
  memory: "sepia(0.3) saturate(1.0) contrast(1.04) brightness(1.02)", golden: "saturate(1.18) contrast(1.06) brightness(1.03)", twist: "saturate(0.55) contrast(1.18) brightness(0.98)",
};
export const BadlaMaafi3D: React.FC = () => {
  const frame = useCurrentFrame(); const t = frame / FPS; const sh = shotAt(t);
  const sub = SUBS.find(([a, b]) => t >= a && t < b);
  const cuts = SHOTS.slice(1).map((s) => s.t).concat([7.4, 12.4, 17.3, 19.6, 35.0, 43.3, 50.8]);
  let dip = 0; for (const c of cuts) dip = Math.max(dip, 1 - Math.abs(t - c) / 0.08);
  const flash = Math.max(0, 1 - Math.abs(t - 14.68) / 0.1, 1 - Math.abs(t - 18.84) / 0.1, 1 - Math.abs(t - 32.84) / 0.1, 1 - Math.abs(t - 41.56) / 0.12);
  const glitch = Math.max(0, 1 - Math.abs(t - 45.3) / 0.25, 1 - Math.abs(t - 48.7) / 0.18, 1 - Math.abs(t - 52.9) / 0.3);
  const gx = glitch > 0 ? Math.round(Math.sin(frame * 13) * 18 * glitch) : 0;
  const fade = Math.min(clamp(t / 0.3), clamp((END - t) / 1.4));
  const title = clamp(t / 0.35) * (1 - clamp((t - 4.1) / 0.35));
  const filmFrame = sh.grade === "sepia" || sh.grade === "memory";
  const q = clamp((t - 54.0) / 0.5);
  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <AbsoluteFill style={{ filter: GRADE[sh.grade], transform: gx ? `translateX(${gx}px)` : "none" }}>
        <ThreeCanvas width={1080} height={1920} shadows camera={{ fov: 40, position: [0, 2, 6] }}><Scene t={t} /></ThreeCanvas>
      </AbsoluteFill>
      {/* colour washes */}
      {sh.grade === "revenge" ? <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 35%, rgba(150,10,10,0.55) 100%)" }} /> : null}
      {sh.grade === "golden" ? <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 30%, rgba(255,190,100,0.25), rgba(0,0,0,0) 70%)", mixBlendMode: "screen" }} /> : null}
      {sh.grade === "twist" ? <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(20,30,80,0.35), rgba(120,10,20,0.3))", mixBlendMode: "multiply" }} /> : null}
      {glitch > 0 ? <>
        <AbsoluteFill style={{ background: `rgba(255,0,40,${0.18 * glitch})`, transform: `translateX(${gx * 1.5}px)`, mixBlendMode: "screen" }} />
        {[0, 1, 2].map((i) => <div key={i} style={{ position: "absolute", left: 0, right: 0, top: ((frame * 97 + i * 613) % 1800), height: 18 + i * 10, background: `rgba(255,255,255,${0.25 * glitch})`, transform: `translateX(${-gx * 2}px)` }} />)}
      </> : null}
      {/* flashback film frame */}
      {filmFrame ? <>
        <AbsoluteFill style={{ boxShadow: "inset 0 0 0 26px rgba(20,14,8,0.85), inset 0 0 120px rgba(0,0,0,0.6)" }} />
        {[0, 1].map((i) => <div key={i} style={{ position: "absolute", top: 0, bottom: 0, [i ? "right" : "left"]: 4, width: 18, backgroundImage: "repeating-linear-gradient(180deg, rgba(240,230,200,0.5) 0 14px, transparent 14px 34px)" }} />)}
        <AbsoluteFill style={{ background: `repeating-linear-gradient(0deg, rgba(0,0,0,0.04) 0 2px, transparent 2px 4px)`, opacity: 0.8 }} />
        {((frame * 7) % 11) < 2 ? <div style={{ position: "absolute", top: 0, bottom: 0, left: (frame * 131) % 1000 + 40, width: 2, background: "rgba(255,250,230,0.35)" }} /> : null}
      </> : null}
      {sh.label ? <div style={{ position: "absolute", top: 150, left: 70, padding: "10px 26px", borderRadius: 14, background: sh.grade === "twist" ? "rgba(140,10,20,0.85)" : "rgba(30,20,10,0.75)", color: "#fff6e0", fontFamily: "'Noto Sans Devanagari', sans-serif", fontWeight: 800, fontSize: 46, letterSpacing: 1, opacity: clamp((t - sh.t) / 0.2) }}>{sh.label}</div> : null}
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(0,0,0,0) 55%, rgba(0,0,0,0.5) 100%)" }} />
      {/* title card */}
      {title > 0 ? <div style={{ position: "absolute", top: 210, left: 0, right: 0, textAlign: "center", opacity: title, transform: `scale(${1.25 - 0.25 * clamp(t / 0.35)}) translateX(${t < 0.5 ? Math.sin(frame * 9) * 8 : 0}px)` }}>
        <div style={{ fontFamily: "'Noto Sans Devanagari', sans-serif", fontWeight: 900, fontSize: 132, lineHeight: 1.1, color: "#fff", textShadow: "0 0 30px rgba(255,30,30,0.9), 0 8px 0 #7a0a0a", WebkitTextStroke: "3px #2a0000" }}>बदला <span style={{ color: "#ffd860", fontSize: 96 }}>या</span> माफ़ी?</div>
        <svg width={900} height={40} style={{ marginTop: -10 }}><polyline points="40,20 220,8 300,30 470,10 560,28 720,12 860,24" fill="none" stroke="#ff3a3a" strokeWidth={5} strokeLinecap="round" opacity={0.9} /></svg>
      </div> : null}
      {/* the final question mark */}
      {q > 0 ? <div style={{ position: "absolute", top: 380, left: 0, right: 0, textAlign: "center", fontFamily: "sans-serif", fontWeight: 900, fontSize: 420, color: "#ff2a2a", opacity: q * 0.9, textShadow: "0 0 60px rgba(255,0,0,0.9)", transform: `scale(${0.6 + 0.4 * q})` }}>?</div> : null}
      {sub ? <div style={{ position: "absolute", top: 1300, left: 60, right: 60, textAlign: "center", fontFamily: "'Noto Serif Devanagari', serif", fontWeight: 700, fontSize: 54, lineHeight: 1.4, color: "#faf6ee", WebkitTextStroke: "3px #0c0e18", paintOrder: "stroke fill",
        textShadow: glitch > 0 ? `${gx * 0.4}px 0 0 rgba(255,0,60,0.8), ${-gx * 0.4}px 0 0 rgba(0,220,255,0.8)` : "0 4px 14px rgba(0,0,0,0.75)" }}>{sub[2]}</div> : null}
      <div style={{ position: "absolute", left: 0, right: 0, top: 1560, textAlign: "center", fontFamily: "sans-serif", fontWeight: 700, fontSize: 28, color: "rgba(255,255,255,0.45)" }}>@anshul_rathaur47</div>
      <AbsoluteFill style={{ backgroundColor: "#fff", opacity: flash * 0.75 }} />
      <AbsoluteFill style={{ backgroundColor: "#000", opacity: Math.max(1 - fade, dip * 0.35) }} />
    </AbsoluteFill>
  );
};
