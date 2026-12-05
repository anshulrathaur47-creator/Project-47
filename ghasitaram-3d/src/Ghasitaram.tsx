import { ThreeCanvas } from "@remotion/three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { HLook, HPose, Human, clamp, hRest, lerp, seg } from "./Real";
import { Blob, Cam, CameraRig, Grade, OutdoorLight, Overlay, Sub, V, add, arc, faceCam, gradeFilter, headOf, layerTransform, lerp3, rotY, yawTo } from "./Stage";
import { Book, Bubble, Bulb, Cart, Crescent, Flame, HeartSign, HAVELI_Z, Matka, Medal, QMark, Rope, Town } from "./Town";

// "Ghasitaram ke 20 saal ke tajurbe ka asli sach": the town laughs at the show-off (sepia), ◀◀ the truth: he pretends to know
// so his scared friends keep their courage, and he always takes the first step (memory / night), moral at sunset (golden).
// All characters are our own designs.
export const DURATION = 2888;
const FPS = 30;
const END = DURATION / FPS;

const SUBS: Sub[] = [
  [0.0, 4.92, "बचपन में जिस घसीटाराम के बीस साल के तजुर्बे पर हम हमेशा हँसते थे,"],
  [4.94, 10.4, "क्या आपने कभी सोचा कि वो हर बार खुद को इतना बड़ा ज्ञानी क्यों दिखाता था?"],
  [10.9, 14.45, "हमने हमेशा देखा कि फुरफुरी नगर में कोई भी मुश्किल आती,"],
  [14.5, 17.95, "तो घसीटाराम अपनी मूँछों पर ताव देते हुए कहता,"],
  [18.2, 21.1, "“इस काम में तो मुझे बीस साल का तजुर्बा है।”"],
  [21.68, 24.4, "और हर बार उसका प्लान उल्टा पड़ जाता।"],
  [24.42, 26.78, "हमें लगा वो बस एक फेकू चंद है,"],
  [26.8, 30.5, "या शायद उसे अपनी गलतियों से कोई शर्म ही नहीं आती।"],
  [31.02, 32.9, "पर सच कुछ और था।"],
  [32.92, 36.48, "जब भी मोटू पतलू किसी बड़ी मुसीबत में फँस जाते,"],
  [36.5, 39.36, "या जॉन के डर से पूरा शहर घबरा जाता,"],
  [39.38, 42.88, "तो किसी को समझ नहीं आता था कि शुरुआत कहाँ से करें।"],
  [42.9, 46.56, "घसीटाराम जानता था कि अगर सब डरकर बैठ गए,"],
  [46.58, 48.56, "तो रास्ता कभी नहीं निकलेगा।"],
  [48.58, 52.18, "इसलिए घसीटाराम ने झूठे तजुर्बे का नाटक किया,"],
  [52.2, 54.2, "जान बूझकर आगे आया,"],
  [54.22, 56.26, "और खुद को सबसे होशियार बताया,"],
  [56.28, 58.36, "ताकि दोस्तों की हिम्मत बनी रहे।"],
  [58.38, 61.48, "हर बार मुश्किल में सबसे पहले खुद को झोंका,"],
  [61.5, 64.6, "ताकि मोटू पतलू को सोचने का वक्त मिल सके।"],
  [64.72, 67.2, "याद है, जब भी कोई ऐसा काम होता"],
  [67.22, 69.3, "जिसे करने से सब डरते थे,"],
  [69.44, 71.3, "बिना नतीजे की परवाह किए"],
  [71.32, 75.1, "सबसे पहले कदम बढ़ाने वाला हमेशा घसीटाराम ही था।"],
  [75.42, 77.98, "ज़िंदगी में भी कुछ लोग बिना पूरी तैयारी के"],
  [78.0, 80.2, "हर मुश्किल में आगे खड़े हो जाते हैं,"],
  [80.26, 82.25, "बेवकूफ़ी की वजह से नहीं,"],
  [82.32, 83.78, "बल्कि इसलिए क्योंकि"],
  [83.8, 86.9, "वो अपनों को अकेला घबराते हुए नहीं देख सकते।"],
  [86.98, 89.2, "अगर आपको ये कहानी अच्छी लगी हो,"],
  [89.22, 91.18, "तो लाइक और फ़ॉलो ज़रूर करें,"],
  [91.2, 94.66, "और कमेंट में बताएँ कि अगला वीडियो किस टॉपिक पर चाहिए।"],
];

// shot starts (s), from the Whisper word times
const T = {
  haste: 4.36, socha: 4.94, gyani: 8.92, nagar: 10.9, walkIn: 14.5, taav: 16.52, quote: 18.2, bees: 19.38, plan: 21.68, ulta: 23.52,
  laugh: 24.42, feku: 25.88, sharam: 26.8, sharamW: 29.14, rewind: 31.02, truth: 32.0, phas: 35.92, john: 36.5, shehar: 38.26, slam: 38.66,
  samajh: 39.38, jaanta: 42.9, baith: 44.76, sit: 45.6, rasta: 47.1, isliye: 48.58, natak: 51.58, aage: 52.2, hoshiyar: 54.22, tap: 55.36,
  himmat: 56.28, flame: 57.48, harBaar: 58.38, sochne: 61.5, waqt: 63.84, yaad: 64.72, darte: 68.44, bina: 69.44, kadam: 71.32, step: 72.12,
  hamesha: 73.18, moral: 75.42, front: 78.0, aageKhade: 78.96, bewakoofi: 80.26, nahi: 81.68, balki: 82.32, akela: 84.78, cta: 86.98,
  like: 89.6, comment: 91.62, end: END,
};

type Mode = "sepia" | "rewind" | "memory" | "john" | "night" | "day" | "memory2" | "moral";
const modeAt = (t: number): Mode => t < T.rewind ? "sepia" : t < T.truth ? "rewind" : t < T.john ? "memory" : t < T.samajh ? "john" : t < T.harBaar ? "night"
  : t < T.yaad ? "day" : t < T.moral ? "memory2" : "moral";
const gradeAt = (m: Mode): Grade => m === "sepia" || m === "rewind" ? "sepia" : m === "memory" || m === "memory2" ? "memory" : m === "john" ? "slowmo"
  : m === "night" ? "night" : m === "moral" ? "golden" : "normal";

// ------------------------------------------------------------------ cast (our own designs)
type Cast = { look: HLook; scale: [number, number, number] };
const GHASI: Cast = { look: { skin: "#b98058", hair: "#1a120c", hairStyle: "short", top: "#2e7d86", topStyle: "kurta", vest: "#8a3a1c", bottom: "#ece2cc", bottomStyle: "pants", handlebar: "#141010", chappal: "plain" }, scale: [0.94, 1.06, 0.94] };
const ROUND: Cast = { look: { skin: "#c99068", hair: "#1a120c", hairStyle: "short", top: "#3f8f4f", topStyle: "shirt", bottom: "#c8a46a", bottomStyle: "pants", moustache: "#1a120c", chappal: "plain" }, scale: [1.34, 0.9, 1.34] };
const THIN: Cast = { look: { skin: "#c8946c", hair: "#1a120c", hairStyle: "short", top: "#5a8fd0", topStyle: "shirt", bottom: "#5a4030", bottomStyle: "pants", glasses: "#2a2a2a", chappal: "plain" }, scale: [0.82, 1.0, 0.82] };
const BOSS: Cast = { look: { skin: "#9a6a48", hair: "#120a06", hairStyle: "bald", top: "#1c1c22", topStyle: "shirt", vest: "#0b0b0f", bottom: "#1c1c22", bottomStyle: "pants", shades: true, chain: "#e0b040", stubble: "#2a1a10", moustache: "#120a06" }, scale: [1.22, 1.08, 1.22] };
const GOON1: Cast = { look: { skin: "#8a5a3a", hair: "#1a120c", hairStyle: "short", top: "#7a1e1e", topStyle: "shirt", bottom: "#2a2a30", bottomStyle: "pants", cap: "#222226", stubble: "#2a1a10" }, scale: [1.08, 1.0, 1.08] };
const GOON2: Cast = { look: { skin: "#a07050", hair: "#1a120c", hairStyle: "short", top: "#3a3a42", topStyle: "shirt", bottom: "#2a2a30", bottomStyle: "pants", beard: "#1a120c" }, scale: [1.05, 1.02, 1.05] };
const SHOP: Cast = { look: { skin: "#a8724a", hair: "#1a120c", hairStyle: "short", top: "#f2ecdc", topStyle: "kurta", bottom: "#f2ecdc", bottomStyle: "dhoti", turban: "#d88a1a", moustache: "#1a120c", chappal: "plain" }, scale: [1.05, 1.0, 1.05] };
const LADY: Cast = { look: { skin: "#c08a62", hair: "#120a06", hairStyle: "bun", top: "#c0306a", topStyle: "blouse", bottom: "#c0306a", bottomStyle: "saree", pallu: "#e0a020", bindi: true }, scale: [0.95, 0.95, 0.95] };
const OLD: Cast = { look: { skin: "#b07a52", hair: "#d8d4cc", hairStyle: "short", top: "#e8e0d0", topStyle: "kurta", bottom: "#e8e0d0", bottomStyle: "pants", beard: "#eceae4", moustache: "#eceae4", glasses: "#8a7a5a" }, scale: [0.98, 0.96, 0.98] };
const KID: Cast = { look: { skin: "#b07a52", hair: "#1a100a", hairStyle: "kid", top: "#e8c030", topStyle: "shirt", bottom: "#3a5a8a", bottomStyle: "shorts" }, scale: [0.62, 0.62, 0.62] };

// ------------------------------------------------------------------ poses
const P = () => hRest();
const twirl = (p: HPose, t: number) => { p.armR = [-1.45 + 0.05 * Math.sin(t * 9), -0.35]; p.elbowR = -2.1 + 0.08 * Math.sin(t * 9); };
const proud = (p: HPose) => { p.headPitch = -0.14; p.smile = 0.65; p.eyes = 0.72; p.brow = 0.25; };
const akimbo = (p: HPose) => { p.armL = [0.08, -0.62]; p.elbowL = -1.55; p.armR = [0.08, 0.62]; p.elbowR = -1.55; };
const laugh = (p: HPose, t: number, k: number, point = false) => {
  p.smile = lerp(p.smile, 1, k); p.mouth = k * (0.45 + 0.3 * Math.abs(Math.sin(t * 10))); p.eyes = lerp(1, 0.3, k); p.headPitch = -0.12 * k; p.spine = k * (-0.06 + 0.05 * Math.sin(t * 10));
  if (point) { p.armR = [lerp(0, -1.45, k), 0.05]; p.elbowR = -0.1; p.armL = [lerp(0, 0.4, k), lerp(0.1, -0.3, k)]; p.elbowL = lerp(-0.15, -1.8, k); }
  else { p.armL = [lerp(0, 0.4, k), lerp(0.1, -0.3, k)]; p.elbowL = lerp(-0.15, -1.8, k); p.armR = [lerp(0, 0.4, k), lerp(-0.1, 0.3, k)]; p.elbowR = lerp(-0.15, -1.8, k); }
};
const scratch = (p: HPose, t: number) => { p.armR = [-2.45, 0.38]; p.elbowR = -2.15 + 0.15 * Math.sin(t * 12); p.headRoll = 0.12; p.brow = -0.3; p.mouth = 0.12; p.lookY = 0.4; };
const scared = (p: HPose, t: number) => { p.armL = [-0.95, -0.25]; p.elbowL = -1.95; p.armR = [-0.95, 0.25]; p.elbowR = -1.95; p.brow = -0.9; p.mouth = 0.35; p.eyes = 1.1; p.headRoll = 0.03 * Math.sin(t * 30); p.smile = -0.4; };
const think = (p: HPose) => { p.armR = [-1.3, -0.5]; p.elbowR = -2.0; p.eyes = 0.82; p.lookY = 0.5; p.lookX = 0.3; p.brow = 0.2; };
const wave = (p: HPose, t: number) => { p.armR = [-2.7, 0.45 + 0.25 * Math.sin(t * 8)]; p.elbowR = -0.3; p.smile = 0.9; };
const talk = (p: HPose, t: number) => { p.mouth = Math.max(p.mouth, 0.2 + 0.25 * Math.abs(Math.sin(t * 11))); };
const walkP = (p: HPose, t: number, speed = 7) => { p.walk = 1; p.phase = t * speed; };

// ------------------------------------------------------------------ actors and stage
type HA = { pos: V; yaw: number; p: HPose; c: Cast; twirl?: number; hide?: boolean };
type SignKind = "medal" | "moon" | "q" | "bulb" | "book" | "heart" | "bubble" | "flame";
type Sign = { kind: SignKind; pos: V; s: number };
type Stage = {
  cam: Cam; light: string; night: boolean; shut: number; people: HA[]; signs: Sign[];
  pot?: { pos: V; spin: number }; key?: V; cart?: { pos: V; yaw: number; tip: number; broken: number }; rope?: { pos: V; r: number };
};
const empty = (cam: Cam, light: string, night = false, shut = 0): Stage => ({ cam, light, night, shut, people: [], signs: [] });
const hd = (a: HA): V => headOf({ pos: a.pos, yaw: a.yaw, p: a.p, s: a.c.scale[1] });
const pop = (t: number, t0: number, t1 = 99) => { if (t < t0 || t > t1 + 0.25) return 0; const u = clamp((t - t0) / 0.35); const out = t > t1 ? 1 - (t - t1) / 0.25 : 1; return (1 + Math.sin(u * Math.PI) * 0.35 * (1 - u)) * Math.min(1, u * 3) * out; };
const walkTo = (a: V, b: V, t: number, t0: number, t1: number): V => lerp3(a, b, seg(t, t0, t1));
const sign = (st: Stage, kind: SignKind, pos: V, s: number) => { if (s > 0.01) st.signs.push({ kind, pos, s }); };

const POT_UP = 0.36; // the upside-down pot sits with its mouth on the crown
const CART: V = [0.6, 0, -1.2], HANDLE: V = [2.15, 0, -1.2];
const CROWD: { c: Cast; pos: V }[] = [{ c: LADY, pos: [-2.2, 0, 0.6] }, { c: SHOP, pos: [2.6, 0, 0.7] }, { c: OLD, pos: [-1.6, 0, -2.7] }, { c: KID, pos: [-0.5, 0, -2.5] }];
const CROWD_C: V[] = [[-0.6, 0, 0.1], [1.9, 0, 0.25], [0.95, 0, -2.5], [-0.4, 0, -2.2]];
const CROWD_L: V[] = [[-1.28, 0, 0.45], [-0.75, 0, -0.27], [-1.51, 0, -0.56], [-0.16, 0, 0.77]];
const crowd = (st: Stage, t: number, look: V, mood0: "watch" | "laugh" | "puzzled" | "laughC") => {
  const mood = mood0 === "laughC" ? "laugh" : mood0;
  CROWD.forEach(({ c, pos: p0 }, k) => { const pos = mood === "puzzled" ? CROWD_C[k] : mood0 === "laughC" ? CROWD_L[k] : p0;
    const p = P(); p.smile = 0.3; p.headYaw = 0.1 * Math.sin(t * 1.3 + k);
    if (mood === "laugh") laugh(p, t + k * 0.3, 1, k % 2 === 0);
    if (mood === "puzzled") { if (k === 0) { p.armL = [-1.0, -0.2]; p.elbowL = -2.2; p.armR = [-1.0, 0.2]; p.elbowR = -2.2; p.brow = -0.6; p.mouth = 0.3; } else if (k === 3) { p.armR = [-1.45, 0.05]; p.elbowR = -0.1; p.mouth = 0.3; } else scratch(p, t + k); }
    st.people.push({ pos, yaw: yawTo(pos, mood0 === "laughC" ? [1.6, 0, 0.6] : look), p, c });
  });
};

// ------------------------------------------------------------------ the shots
function stageAt(t: number): Stage {
  // ======== SEPIA: the story everyone tells
  // ---- A: the town and its "20 years" man; everyone laughs
  if (t < T.socha) {
    const k = seg(t, 0, T.socha), p = P(); proud(p); if (t > 1.0) twirl(p, t);
    const gh: HA = { pos: [0, 0, 0.4], yaw: 0, p, c: GHASI, twirl: 0.5 + 0.5 * Math.sin(t * 3) };
    const st = empty({ pos: lerp3([0, 7.5, 13.5], [0.5, 1.9, 6.0], k), target: lerp3([0, 1.0, -3], [0, 1.3, 0.4], k), fov: 46 }, "day");
    st.people.push(gh); crowd(st, t, gh.pos, t > T.haste ? "laugh" : "watch"); return st;
  }
  // ---- B: close on his smug face ("itna bada gyani")
  if (t < T.nagar) {
    const p = P(); think(p); p.eyes = t < 9.3 ? 0.5 : 0.85; p.smile = 0.45; p.headPitch = -0.12 - 0.08 * seg(t, 9.3, 9.8); p.headYaw = 0.12 * Math.sin(t * 0.8); p.brow = t < 9.3 ? 0.2 : 0.7; p.lookY = 0;
    const gh: HA = { pos: [0, 0, 0.4], yaw: 0, p, c: GHASI, twirl: 0.3 };
    const h = hd(gh); const st = empty(faceCam(h, 0, lerp(1.6, 1.4, seg(t, T.socha, T.nagar)), 0.22, 0.02, 36), "day");
    st.people.push(gh); sign(st, "book", add(h, [0.2, 0.3, 0.02]), pop(t, T.gyani) * 0.42); return st;
  }
  // ---- C: trouble in the town: the fruit cart breaks; nobody knows what to do
  if (t < T.walkIn) {
    const k = seg(t, T.nagar, T.walkIn);
    const st = empty({ pos: lerp3([-1.8, 1.9, 5.0], [-1.4, 1.7, 4.2], k), target: [0.5, 0.7, -1.2], fov: 44 }, "day");
    st.cart = { pos: CART, yaw: 0, tip: 0, broken: 1 }; crowd(st, t, CART, "puzzled");
    st.people.forEach((a, i) => { if (i === 1 || i === 2) sign(st, "q", add(hd(a), [0, 0.42, 0]), pop(t, 12.4 + i * 0.3) * 0.9); });
    return st;
  }
  // ---- D: in he walks and twirls his moustache
  if (t < T.quote) {
    const a: V = [-0.9, 0, 4.2], b: V = [-0.4, 0, 1.3], pos = walkTo(a, b, t, T.walkIn, 16.2), p = P(); proud(p);
    if (t < 16.2) walkP(p, t); else twirl(p, t);
    const gh: HA = { pos, yaw: yawTo(a, b), p, c: GHASI, twirl: seg(t, 16.3, T.taav + 0.2) };
    const h = hd(gh), push = seg(t, 16.2, 17.4);
    const st = empty({ pos: lerp3([-1.5, 0.5, -0.7], [-1.15, 1.05, 0.0], push), target: add(h, [0, -0.25 * (1 - push), 0]), fov: lerp(40, 34, push) }, "day");
    st.people.push(gh); st.cart = { pos: CART, yaw: 0, tip: 0, broken: 1 }; crowd(st, t, pos, "watch"); return st;
  }
  // ---- E: "is kaam mein to mujhe bees saal ka tajurba hai" (a gold "20" medal)
  if (t < T.plan) {
    const p = P(); proud(p); talk(p, t);
    if (t < 19.3) { p.armR = [0.5, -0.1]; p.elbowR = -2.35; } else { p.armR = [-1.15, 0.55]; p.elbowR = -0.6; }
    const gh: HA = { pos: [-0.4, 0, 1.3], yaw: 0.35, p, c: GHASI, twirl: 1 };
    const h = hd(gh); const st = empty({ pos: add(h, rotY([0.3, -0.38, 2.4], gh.yaw)), target: add(h, [0, -0.18, 0]), fov: 36 }, "day");
    st.people.push(gh); st.cart = { pos: CART, yaw: 0, tip: 0, broken: 1 }; crowd(st, t, gh.pos, "watch");
    sign(st, "medal", add(h, rotY([-0.28, 0.25, 0.25], gh.yaw)), pop(t, T.bees) * 1.2); return st;
  }
  // ---- F: the plan backfires: he heaves the cart and a clay pot lands on his head
  if (t < T.laugh) {
    const p = P(); const lift = seg(t, 22.9, 23.35);
    p.spine = lerp(0.28, 0.02, lift); p.armL = [lerp(-0.55, -1.15, lift), -0.05]; p.armR = [lerp(-0.55, -1.15, lift), 0.05]; p.elbowL = p.elbowR = -0.35; p.smile = 0.6 * (1 - lift); p.brow = lerp(0.3, 0.6, lift);
    if (t < 22.9) { p.armL = [-0.5 + 0.08 * Math.sin(t * 14), -0.2]; p.armR = [-0.5 - 0.08 * Math.sin(t * 14), 0.2]; p.elbowL = p.elbowR = -1.6; p.spine = 0.1; }
    const hit = t >= 23.92; if (hit) { p.eyes = 0.45; p.mouth = 0.5; p.headRoll = 0.15 * Math.sin((t - 23.92) * 9) * Math.exp(-(t - 23.92) * 1.5); p.brow = -0.5; p.smile = -0.2; }
    const gh: HA = { pos: HANDLE, yaw: -Math.PI / 2, p, c: GHASI, twirl: 0.6 };
    const st = empty({ pos: [-1.5, 1.45, 2.0], target: [1.15, 1.2, -1.2], fov: 48 }, "day");
    st.people.push(gh); st.cart = { pos: CART, yaw: 0, tip: lift, broken: 1 }; crowd(st, t, HANDLE, "watch");
    const top = add(hd(gh), [0, POT_UP, 0]);
    st.pot = { pos: t < 23.2 ? [0.1, 0.92, -1.2] : arc([0.1, 0.92, -1.2], top, seg(t, 23.2, 23.92), 1.3), spin: t < 23.2 ? 0 : (hit ? 0 : (t - 23.2) * 9) };
    return st;
  }
  // ---- G: everyone laughs: "feku chand" (a grinning crescent moon)
  if (t < T.sharam) {
    const p = P(); p.smile = 0.5; p.eyes = 0.8; p.brow = 0.2;
    const gh: HA = { pos: HANDLE, yaw: lerp(-Math.PI / 2, 0.45, seg(t, T.laugh, 25.0)), p, c: GHASI, twirl: 0.6 };
    const early = t < T.feku - 0.12;
    const st = empty(early ? { pos: [0.9, 1.45, 3.6], target: [-0.92, 1.2, 0.04], fov: 46 } : { pos: [0.3, 1.5, 4.4], target: [1.4, 1.35, -0.8], fov: 42 }, "day");
    st.people.push(gh); st.cart = { pos: CART, yaw: 0, tip: 1, broken: 1 }; crowd(st, t, HANDLE, early ? "laughC" : "laugh");
    const h = hd(gh); st.pot = { pos: add(h, [0, POT_UP, 0]), spin: 0 };
    sign(st, "moon", add(h, [-0.05, 0.5, 0.1]), pop(t, T.feku) * 1.3); return st;
  }
  // ---- H: no shame at all: pot on his head, he grins and twirls
  if (t < T.rewind) {
    const p = P(); akimbo(p); proud(p); p.smile = 0.85; p.headRoll = 0.06 * Math.sin(t * 3.2); if (t > T.sharamW && t < T.sharamW + 0.7) { p.eyes = 0.12; p.headRoll = 0.12; p.smile = 1; }
    const gh: HA = { pos: HANDLE, yaw: 0.45, p, c: GHASI, twirl: 0.5 + 0.5 * Math.sin(t * 4) };
    const h = hd(gh); const st = empty(faceCam(h, gh.yaw, lerp(1.7, 1.45, seg(t, T.sharam, T.rewind)), 0.2, 0.08, 36), "day");
    st.people.push(gh); st.cart = { pos: CART, yaw: 0, tip: 1, broken: 1 }; st.pot = { pos: add(h, [0, POT_UP, 0]), spin: 0 }; return st;
  }
  // ======== THE TRUTH
  // ---- I: whenever his friends got into big trouble (tied up by the goons)
  if (t < T.john) {
    const k = seg(t, T.truth, T.john), shake = t > T.phas ? 2.2 : 1;
    const ctr: V = [-0.4, 0, -4.2];
    const r = P(), th = P();
    [r, th].forEach((p, i) => { p.armL = [0.05, 0.02]; p.armR = [0.05, -0.02]; p.elbowL = p.elbowR = -0.2; p.brow = -0.8; p.mouth = 0.35 + 0.25 * Math.abs(Math.sin(t * 7 + i)); p.eyes = 1.05; p.headYaw = 0.25 * shake * Math.sin(t * 5 + i * 2); p.headRoll = 0.05 * Math.sin(t * 8 + i); p.tear = 0.4; });
    const st = empty({ pos: lerp3([1.6, 1.25, -0.9], [1.25, 1.15, -1.7], k), target: [-0.4, 1.0, -4.2], fov: 40 }, "eve");
    const jig = 0.02 * shake * Math.sin(t * 13);
    st.people.push({ pos: [ctr[0] + 0.3 + jig, 0, ctr[2]], yaw: Math.PI / 2, p: r, c: ROUND }, { pos: [ctr[0] - 0.24 - jig, 0, ctr[2]], yaw: -Math.PI / 2, p: th, c: THIN });
    st.rope = { pos: [ctr[0] + 0.05, 0, ctr[2]], r: 0.5 };
    const g1 = P(); laugh(g1, t, 1, true); const g2 = P(); akimbo(g2); g2.smile = 0.5; g2.brow = 0.5; g2.anger = 0.4;
    st.people.push({ pos: [1.1, 0, -3.1], yaw: yawTo([1.1, 0, -3.1], ctr), p: g1, c: GOON1 }, { pos: [-1.9, 0, -5.6], yaw: yawTo([-1.9, 0, -5.6], ctr), p: g2, c: GOON2 });
    return st;
  }
  // ---- J: the goon boss walks in at night; the town runs and slams its doors
  if (t < T.samajh) {
    if (t < T.shehar) {
      const z = lerp(-9.6, -6.8, seg(t, T.john, T.shehar)), p = P(); walkP(p, t, 5.5); p.brow = 0.6; p.anger = 0.6; p.smile = 0.3; p.armL = [0.05, -0.25]; p.armR = [0.05, 0.25];
      const boss: HA = { pos: [0, 0, z], yaw: 0, p, c: BOSS };
      const st = empty({ pos: [0.35, 0.32, -3.7], target: add(hd(boss), [0, -0.25, 0]), fov: 42 }, "night");
      st.key = [0.9, 2.4, z + 2.2]; st.people.push(boss);
      [-1, 1].forEach((s, i) => { const q = P(); walkP(q, t + i, 5.5); q.brow = 0.5; q.anger = 0.5; st.people.push({ pos: [s * 1.1, 0, z - 1.0], yaw: 0, p: q, c: i ? GOON2 : GOON1 }); });
      return st;
    }
    const st = empty({ pos: [0.5, 3.0, 7.6], target: [0, 1.2, -1.0], fov: 46 }, "night", false, seg(t, T.slam, T.slam + 0.22));
    st.night = true;
    const runs: [Cast, V, V][] = [[LADY, [-1.0, 0, 1.8], [-3.2, 0, 1.3]], [SHOP, [1.4, 0, 2.0], [3.2, 0, 1.3]], [OLD, [-1.2, 0, -1.6], [-3.2, 0, -2.6]], [KID, [0.8, 0, -1.8], [3.2, 0, -2.6]]];
    runs.forEach(([c, a, b], i) => { const p = P(); scared(p, t); walkP(p, t + i, 13); const k = seg(t, T.shehar, T.slam - 0.02); st.people.push({ pos: lerp3(a, b, k), yaw: yawTo(a, b), p, c, hide: k >= 1 }); });
    return st;
  }
  // ---- K: nobody knows where to begin (puzzled huddle, "?")
  const HUD: { c: Cast; pos: V; yaw: number }[] = [{ c: ROUND, pos: [-0.45, 0, 0.3], yaw: 0.45 }, { c: THIN, pos: [0.45, 0, 0.35], yaw: -0.45 }, { c: OLD, pos: [-0.95, 0, -0.25], yaw: 0.7 }];
  const GH_WATCH: V = [2.1, 0, 1.8];
  const huddle = (st: Stage, t: number, mode: "puzzled" | "sit" | "up" | "think") => HUD.forEach(({ c, pos, yaw }, i) => {
    const p = P();
    if (mode === "puzzled") scratch(p, t + i);
    if (mode === "sit") { scared(p, t + i); p.sit = seg(t, T.sit + i * 0.15, T.sit + 0.6 + i * 0.15); p.headPitch = 0.25 * p.sit; }
    if (mode === "up") { const u = 1 - seg(t, 56.6 + i * 0.12, 57.3 + i * 0.12); p.sit = u; p.smile = lerp(-0.2, 0.85, 1 - u); p.brow = lerp(-0.7, 0.3, 1 - u); p.eyes = 1; if (u < 0.5) { p.armR = [-1.5, 0.35]; p.elbowR = -0.4; } else scared(p, t + i); }
    st.people.push({ pos, yaw, p, c });
  });
  if (t < T.jaanta) {
    const st = empty({ pos: [0.4, 1.5, 3.6], target: [-0.2, 1.3, 0.1], fov: 42 }, "night", true, 1);
    huddle(st, t, "puzzled");
    st.people.forEach((a, i) => sign(st, "q", add(hd(a), [0, 0.42, 0]), pop(t, 40.1 + i * 0.4) * 0.9));
    return st;
  }
  // ---- L: Ghasitaram watches them, worried
  if (t < T.baith) {
    const p = P(); p.brow = -0.45; p.eyes = 0.95; p.headYaw = 0.1 * Math.sin(t * 0.9); p.smile = -0.15;
    const gh: HA = { pos: GH_WATCH, yaw: yawTo(GH_WATCH, [0, 0, 0.2]), p, c: GHASI, twirl: 0 };
    const st = empty(faceCam(hd(gh), gh.yaw, 1.45, 0.25, 0.02, 36), "night", true, 1); st.people.push(gh); return st;
  }
  // ---- M: they sit down in fear; the way ahead stays dark
  if (t < T.isliye) {
    if (t < T.rasta) {
      const p = P(); p.brow = -0.45;
      const gh: HA = { pos: GH_WATCH, yaw: yawTo(GH_WATCH, [0, 0, 0.2]), p, c: GHASI, twirl: 0 };
      const st = empty({ pos: [2.8, 1.85, 2.75], target: [-0.1, 0.7, 0.1], fov: 40 }, "night", true, 1); st.people.push(gh); huddle(st, t, "sit"); return st;
    }
    const st = empty({ pos: [0.4, 0.6, -2.0], target: [0, 1.4, -14], fov: 40 }, "night", true, 1); st.key = [0.6, 2.6, -9.2];
    const b = P(); akimbo(b); b.brow = 0.6; b.anger = 0.5;
    st.people.push({ pos: [0, 0, -11.0], yaw: 0, p: b, c: BOSS });
    [-1, 1].forEach((s, i) => { const q = P(); akimbo(q); st.people.push({ pos: [s * 1.15, 0, -11.7], yaw: 0, p: q, c: i ? GOON2 : GOON1 }); });
    return st;
  }
  // ---- N: so he puts on the show: twirl, chest out, hands on hips
  if (t < T.aage) {
    const p = P(); const turn = seg(t, 48.7, 49.5);
    p.brow = lerp(-0.4, 0.4, seg(t, 49.4, 50.0)); p.smile = lerp(-0.1, 0.6, seg(t, 50.6, 51.4));
    if (t > 49.6 && t < 50.2) { p.armL = [-0.6, -0.1]; p.armR = [-0.6, 0.1]; p.elbowL = p.elbowR = -2.0; }
    else if (t >= 50.2 && t < T.natak) twirl(p, t);
    else if (t >= T.natak) { akimbo(p); proud(p); p.spine = -0.08; }
    const gh: HA = { pos: GH_WATCH, yaw: lerp(yawTo(GH_WATCH, [0, 0, 0.2]), Math.PI, turn), p, c: GHASI, twirl: seg(t, 50.3, 51.2) };
    const st = empty({ pos: [1.65, 0.72, -0.15], target: add(hd(gh), [0, -0.2, 0]), fov: 40 }, "night", true, 1);
    st.people.push(gh); huddle(st, 47.5, "sit"); return st;
  }
  // ---- O: on purpose he steps out in front of them
  const GH_FRONT: V = [0.2, 0, -1.3];
  if (t < T.hoshiyar) {
    const pos = walkTo(GH_WATCH, GH_FRONT, t, T.aage, 53.9), p = P(); proud(p); if (t < 53.9) walkP(p, t, 6.5); else akimbo(p);
    const gh: HA = { pos, yaw: t < 53.9 ? yawTo(GH_WATCH, GH_FRONT) : lerp(yawTo(GH_WATCH, GH_FRONT), 0, seg(t, 53.9, 54.2)), p, c: GHASI, twirl: 1 };
    const st = empty({ pos: [-0.4, 1.2, 4.2], target: lerp3(add(pos, [0, 1.2, 0]), [0.2, 1.2, -1.3], 0.2 + 0.8 * seg(t, T.aage, 53.9)), fov: 48 }, "night", true, 1);
    st.people.push(gh); huddle(st, 47.5, "sit"); return st;
  }
  // ---- P: "main sabse hoshiyar hoon": taps his head, the medal again
  if (t < T.himmat) {
    const p = P(); proud(p); talk(p, t); if (t > T.tap - 0.3) { p.armR = [-1.25, 0.42]; p.elbowR = -2.35; } else akimbo(p);
    const gh: HA = { pos: GH_FRONT, yaw: 0, p, c: GHASI, twirl: 1 };
    const st = empty({ pos: [0.1, 1.05, 1.6], target: [0.2, 1.5, -1.3], fov: 42 }, "night", true, 1);
    st.people.push(gh); huddle(st, 47.5, "sit");
    sign(st, "medal", add(hd(gh), [-0.32, 0.22, 0.1]), pop(t, T.tap) * 1.1); return st;
  }
  // ---- Q: his friends get up, smiling: courage (a flame)
  if (t < T.harBaar) {
    const p = P(); proud(p); p.smile = 0.8;
    const gh: HA = { pos: GH_FRONT, yaw: 0, p, c: GHASI, twirl: 0.8 };
    const st = empty({ pos: [-1.3, 1.7, -4.2], target: [-0.2, 1.3, 0.2], fov: 40 }, "night", true, 1);
    st.people.push(gh); huddle(st, t, "up");
    sign(st, "flame", [-0.25, 2.05, 0.3], pop(t, T.flame) * 1.4); return st;
  }
  // ======== day: he always jumps in first so the boys can think
  const GANG: V = [0.6, 0, -6.2];
  if (t < T.sochne) {
    const a: V = [0.4, 0, -0.6], m: V = [-0.5, 0, -4.4], b: V = [-2.0, 0, -9.0];
    const pos = t < 59.95 ? walkTo(a, m, t, T.harBaar, 59.95) : walkTo(m, b, t, 59.95, 61.5);
    const p = P(); walkP(p, t, 13); p.armL = [-2.6, -0.4 + 0.3 * Math.sin(t * 13)]; p.armR = [-2.6, 0.4 - 0.3 * Math.sin(t * 13)]; p.elbowL = p.elbowR = -0.3; p.mouth = 0.7; p.brow = 0.5;
    const gh: HA = { pos, yaw: t < 59.95 ? yawTo(a, m) : yawTo(m, b), p, c: GHASI, twirl: 1 };
    const st = empty({ pos: lerp3([2.5, 2.1, 1.0], [1.9, 2.3, -2.6], seg(t, T.harBaar, T.sochne)), target: lerp3(add(pos, [0, 1.0, 0]), add(GANG, [0, 1.0, 0]), 0.45), fov: 46 }, "day");
    st.people.push(gh);
    const gangers: [Cast, V][] = [[BOSS, GANG], [GOON1, [-0.6, 0, -6.6]], [GOON2, [1.8, 0, -6.7]]];
    gangers.forEach(([c, at], i) => { const q = P(); const chase = seg(t, 60.1 + i * 0.12, 60.6 + i * 0.12); q.brow = 0.6; q.anger = 0.6; q.mouth = 0.4 * chase;
      const cp = chase > 0 ? lerp3(at, add(b, [0.5 * (i - 1), 0, 1.4 + i * 0.4]), seg(t, 60.2, 61.9)) : at; if (chase > 0.3) walkP(q, t + i, 13); else akimbo(q);
      st.people.push({ pos: cp, yaw: chase > 0.3 ? yawTo(at, b) : yawTo(at, pos), p: q, c }); });
    return st;
  }
  // ---- S: meanwhile the boys think, and get the idea (a bulb)
  if (t < T.yaad) {
    const st = empty({ pos: [0.2, 1.4, 3.3], target: [0, 1.4, 0.4], fov: 42 }, "day");
    [[ROUND, [-0.42, 0, 0.6], 0.2], [THIN, [0.42, 0, 0.6], -0.2]].forEach(([c, pos, yaw], i) => { const p = P(); think(p); if (t > T.waqt) { p.armR = [-1.7, 0.2]; p.elbowR = -0.9; p.smile = 0.9; p.eyes = 1; p.lookY = 0; p.brow = 0.6; p.mouth = 0.3; }
      st.people.push({ pos: pos as V, yaw: yaw as number, p, c: c as Cast }); });
    sign(st, "bulb", [0, 2.0, 0.6], pop(t, T.waqt) * 1.4);
    // far behind, the chase goes on
    const cp = P(); walkP(cp, t, 13); cp.armL = [-2.6, -0.4]; cp.armR = [-2.6, 0.4];
    st.people.push({ pos: [lerp(-5, 5, seg(t, T.sochne, T.yaad)), 0, -9.0], yaw: Math.PI / 2, p: cp, c: GHASI });
    return st;
  }
  // ======== memory: the scary door everyone fears; he takes the first step
  const GRP: { c: Cast; pos: V }[] = [{ c: ROUND, pos: [-0.5, 0, -11.8] }, { c: THIN, pos: [0.3, 0, -11.5] }, { c: OLD, pos: [-1.3, 0, -11.4] }, { c: SHOP, pos: [2.1, 0, -11.3] }];
  const GH_DOOR: V = [1.2, 0, -12.0], STEP: V = [1.0, 0, -12.9], DOOR: V = [0.2, 0, HAVELI_Z + 0.8];
  const group = (st: Stage, t: number) => GRP.forEach(({ c, pos }, i) => {
    const back = seg(t, T.darte + i * 0.08, T.darte + 0.6 + i * 0.08), p = P(); p.brow = -0.6; p.eyes = 1.05;
    if (back > 0 && back < 1) { p.walk = 1; p.phase = -t * 6; }
    if (t > T.darte) scared(p, t + i);
    const follow = seg(t, 74.4 + i * 0.15, 75.6);
    if (follow > 0 && follow < 1) { p.walk = 1; p.phase = t * 6; p.brow = 0.1; }
    st.people.push({ pos: add(pos, [0, 0, back * 0.55 - follow * 1.2]), yaw: Math.PI, p, c });
  });
  if (t < T.bina) {
    const st = empty({ pos: lerp3([0.4, 1.75, -7.4], [0.4, 1.6, -8.3], seg(t, T.yaad, T.bina)), target: [0.1, 1.45, HAVELI_Z], fov: 44 }, "eveN");
    const p = P(); p.brow = -0.3; st.people.push({ pos: GH_DOOR, yaw: Math.PI, p, c: GHASI, twirl: 0 }); group(st, t); return st;
  }
  if (t < T.kadam) {
    const p = P(); p.brow = lerp(-0.6, 0.35, seg(t, 70.2, 70.7)); p.anger = 0.4 * seg(t, 70.2, 70.7); p.mouth = t > 69.6 && t < 70.0 ? 0.2 : 0; if (t > 70.8) twirl(p, t);
    const gh: HA = { pos: GH_DOOR, yaw: Math.PI, p, c: GHASI, twirl: seg(t, 70.8, 71.3) };
    const st = empty(faceCam(hd(gh), Math.PI, 1.45, -0.2, 0.0, 36), "eveN"); st.people.push(gh); group(st, t); return st;
  }
  if (t < T.hamesha) {
    const pos = walkTo(GH_DOOR, STEP, t, 71.95, 73.18), p = P(); if (t > 71.95) walkP(p, t, 6);
    const st = empty({ pos: [1.2, 0.17, -14.5], target: [0.95, 0.2, -12.4], fov: 46 }, "eveN");
    st.people.push({ pos, yaw: Math.PI, p, c: GHASI, twirl: 1 }); group(st, t); return st;
  }
  if (t < T.moral) {
    const pos = walkTo(STEP, DOOR, t, T.hamesha, T.moral), p = P(); walkP(p, t, 6); p.brow = 0.4;
    const st = empty({ pos: [0.8, 1.9, -8.6], target: [0.3, 1.4, -15.2], fov: 42 }, "eveN");
    st.people.push({ pos, yaw: yawTo(STEP, DOOR), p, c: GHASI, twirl: 1 }); group(st, t); return st;
  }
  // ======== golden: the moral at sunset, the town gate
  const G0: V = [0, 0, 13.0], FR: { c: Cast; pos: V }[] = [{ c: ROUND, pos: [-0.75, 0, 12.0] }, { c: THIN, pos: [0.75, 0, 12.1] }];
  if (t < T.balki) {
    const p = P();
    if (t < T.bewakoofi) { p.brow = 0.4; proud(p); const spread = seg(t, T.aageKhade - 0.3, T.aageKhade + 0.3); p.armL = [-1.35 * spread, -1.1 * spread]; p.armR = [-1.35 * spread, 1.1 * spread]; p.elbowL = p.elbowR = -0.2; }
    else { p.smile = 1; p.eyes = 0.6; p.mouth = t < T.nahi ? 0.45 : 0; p.headRoll = t < T.nahi ? 0.18 : 0; if (t > T.nahi) { p.headYaw = 0.35 * Math.sin((t - T.nahi) * 14) * (1 - seg(t, 82.0, 82.3)); p.smile = 0.5; p.eyes = 0.9; } }
    const gh: HA = { pos: G0, yaw: 0, p, c: GHASI, twirl: 0.7 };
    let cam: Cam;
    if (t < T.front) cam = { pos: lerp3([0.05, 1.2, 7.6], [0, 1.25, 8.3], seg(t, T.moral, T.front)), target: [0, 1.5, 17], fov: 46 };
    else if (t < T.bewakoofi) cam = { pos: lerp3([0.6, 0.7, 15.8], [0.5, 0.8, 15.3], seg(t, T.front, T.bewakoofi)), target: [0, 1.45, 12.6], fov: 44 };
    else cam = faceCam(hd(gh), 0, 1.45, 0.18, 0.03, 36);
    const st = empty(cam, "sunsetN"); st.people.push(gh);
    FR.forEach(({ c, pos }, i) => { const q = P(); scared(q, t + i); if (t > T.aageKhade + 0.4) { q.brow = -0.2; q.mouth = 0; q.smile = 0.3; q.armL = [0, 0.1]; q.armR = [0, -0.1]; q.elbowL = q.elbowR = -0.15; } st.people.push({ pos, yaw: 0, p: q, c }); });
    return st;
  }
  if (t < T.cta) {
    const turn = seg(t, T.balki, 83.0), reach = seg(t, 83.6, 84.4);
    const p = P(); p.smile = 0.7; p.eyes = 0.9; p.brow = -0.2;
    p.armL = [-1.25 * reach, -0.55 * reach]; p.armR = [-1.25 * reach, 0.55 * reach]; p.elbowL = p.elbowR = -0.3;
    const gh: HA = { pos: lerp3(G0, [0, 0, 12.6], seg(t, 83.0, 83.6)), yaw: lerp(0, Math.PI, turn), p, c: GHASI, twirl: 0.5 };
    const st = empty({ pos: [2.7, 1.5, 13.4], target: [0, 1.3, 12.4], fov: 42 }, "sunsetN"); st.people.push(gh);
    FR.forEach(({ c, pos }, i) => { const q = P(); if (t < 84.3) scared(q, t + i); else { q.smile = 0.85; q.eyes = 0.8; q.brow = 0.2; } st.people.push({ pos, yaw: lerp(0, yawTo(pos, gh.pos), seg(t, 83.2, 83.8)), p: q, c }); });
    sign(st, "heart", [0, 2.15, 12.3], pop(t, T.akela) * 1.2); return st;
  }
  // ---- CTA: the three wave; like (heart) and comment (bubble)
  const st = empty({ pos: lerp3([0.3, 1.45, 17.4], [0.2, 1.45, 16.6], seg(t, T.cta, END)), target: [0, 1.35, 12.6], fov: 40 }, "sunsetN");
  [[GHASI, [0, 0, 12.8]], [ROUND, [-0.9, 0, 12.6]], [THIN, [0.9, 0, 12.6]]].forEach(([c, pos], i) => { const p = P(); p.smile = 0.9; p.eyes = 0.85; if (t > T.cta + 0.3 + i * 0.15) wave(p, t + i); st.people.push({ pos: pos as V, yaw: 0, p, c: c as Cast, twirl: 1 }); });
  sign(st, "heart", [-0.55, 2.35, 12.8], pop(t, T.like) * 0.9);
  sign(st, "bubble", [0.6, 2.35, 12.8], pop(t, T.comment) * 1.1);
  return st;
}

// ------------------------------------------------------------------ scene
const SignM: React.FC<{ s: Sign; cam: V; t: number }> = ({ s, cam, t }) => (
  <group position={s.pos} rotation={[0, yawTo(s.pos, cam), 0]} scale={s.s}>
    <group position={[0, 0.03 * Math.sin(t * 3), 0]} rotation={[0, 0, 0.08 * Math.sin(t * 2.2)]}>
      {s.kind === "medal" ? <Medal /> : s.kind === "moon" ? <Crescent /> : s.kind === "q" ? <QMark /> : s.kind === "bulb" ? <Bulb t={t} /> : s.kind === "book" ? <Book /> : s.kind === "heart" ? <group scale={0.25}><HeartSign /></group> : s.kind === "bubble" ? <Bubble /> : <Flame t={t} />}
    </group>
  </group>
);
const Scene: React.FC<{ t: number; st: Stage }> = ({ t, st }) => (
  <>
    <CameraRig cam={st.cam} />
    <OutdoorLight name={st.light} />
    {st.night ? <pointLight position={add(st.cam.pos, [0.3, 0.4, 0])} intensity={2.2} distance={7} decay={1.4} color="#a8b8ff" /> : null}
    {st.key ? <pointLight position={st.key} intensity={9} distance={8} decay={1.5} color="#ffc27a" /> : null}
    <Town t={t} shut={st.shut} night={st.night} />
    {st.people.filter((a) => !a.hide).map((a, k) => (
      <group key={"h" + k}>
        <group position={a.pos} rotation={[0, a.yaw, 0]} scale={a.c.scale}><Human look={a.twirl !== undefined ? { ...a.c.look, twirl: a.twirl } : a.c.look} p={a.p} /></group>
        <Blob at={a.pos} sx={0.62 * a.c.scale[0]} o={st.night ? 0.35 : 0.55} />
      </group>
    ))}
    {st.cart ? <group position={st.cart.pos} rotation={[0, st.cart.yaw, 0]}><Cart tip={st.cart.tip} broken={st.cart.broken} /><Blob at={[0, 0, 0]} sx={1.8} sz={1.1} o={0.4} /></group> : null}
    {st.pot ? <group position={st.pot.pos} rotation={[st.pot.spin, 0, st.pot.spin * 0.6]}><group position={[0, -0.04, 0]} rotation={[Math.PI, 0, 0]}><Matka s={0.8} /></group></group> : null}
    {st.rope ? <group position={st.rope.pos}><Rope r={st.rope.r} /></group> : null}
    {st.signs.map((s, k) => <SignM key={"s" + k} s={s} cam={st.cam.pos} t={t} />)}
  </>
);

export const Ghasitaram: React.FC = () => {
  const frame = useCurrentFrame(); const t = frame / FPS; const mode = modeAt(t); const grade = gradeAt(mode);
  const rewind = mode === "rewind";
  const tt = rewind ? Math.max(0.3, T.rewind - (t - T.rewind) * 22) : t;      // ◀◀ the sepia story runs backwards
  const st = stageAt(tt);
  const shake = Math.max(Math.max(0, 1 - Math.abs(t - 23.95) / 0.22) * 0.6, Math.max(0, 1 - Math.abs(t - (T.slam + 0.2)) / 0.18) * 0.4);
  const cuts = [T.socha, T.nagar, T.walkIn, T.quote, T.plan, T.laugh, T.sharam, T.john, T.shehar, T.samajh, T.jaanta, T.baith, T.rasta, T.isliye, T.aage, T.hoshiyar, T.himmat, T.sochne, T.bina, T.kadam, T.hamesha, T.front, T.bewakoofi, T.balki, T.cta];
  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <AbsoluteFill style={{ filter: gradeFilter(grade, frame), transform: layerTransform(frame, grade, rewind, shake) }}>
        <ThreeCanvas width={1080} height={1920} camera={{ fov: 40, position: [0, 2, 6] }}><Scene t={tt} st={st} /></ThreeCanvas>
      </AbsoluteFill>
      <Overlay t={t} frame={frame} subs={SUBS} grade={grade} cuts={cuts} flashes={[T.truth, T.harBaar, T.yaad, T.moral]} blackDips={[T.john]} end={END} rewind={rewind} shake={shake * 0.3} />
      <div style={{ position: "absolute", top: 96, left: 0, right: 0, textAlign: "center", fontFamily: "sans-serif", fontWeight: 700, fontSize: 30, color: "rgba(255,255,255,0.78)", textShadow: "0 2px 8px rgba(0,0,0,0.7)", letterSpacing: 1 }}>@anshul_rathaur47</div>
    </AbsoluteFill>
  );
};
