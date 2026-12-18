import * as THREE from "three";
import { useMemo } from "react";
import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { Branch, HLook, HPose, Human, SkyEnv, SkyPreset, barkTex, clamp, dirtTex, hRest, lerp, plainMat, rng, seg, sunDir, useGrass, useLeaves } from "./Real";
import { BPose, Bear, Bush, bRest } from "./Bear";

// "सबने उस दोस्त को मतलबी कहा…" (ReelAudio-19355): the friend who climbed the tree wasn't selfish, only helpless.
// Fast render: no shadow maps (soft contact blobs instead).
export const DURATION = 2640; // 88 s (narration ends 86.3 s)
const FPS = 30;
const END = DURATION / FPS;
type V = [number, number, number];

const SUBS: [number, number, string][] = [
  [0.0, 1.9, "सबने उस दोस्त को मतलबी कहा,"],
  [1.9, 4.95, "जो भालू को देखकर अकेले पेड़ पर चढ़ गया"],
  [4.95, 7.0, "और अपने दोस्त को नीचे छोड़ दिया।"],
  [7.6, 10.1, "पर सच ये है कि वो मतलबी नहीं था।"],
  [10.1, 12.6, "वो बस बेबस था।"],
  [12.85, 14.2, "जब सामने भालू आया,"],
  [14.2, 16.8, "तो किसी ने वो पहले पाँच सेकंड नहीं देखे।"],
  [16.8, 19.2, "उसने पहले अपने दोस्त का हाथ पकड़ा"],
  [19.2, 21.5, "और ऊपर खींचने की पूरी कोशिश की,"],
  [21.5, 24.2, "लेकिन दोस्त घबराहट में फिसल गया।"],
  [24.2, 26.25, "भालू बस कुछ कदम दूर था।"],
  [26.25, 29.5, "अगर दोनों नीचे रहते, तो कोई नहीं बचता।"],
  [30.8, 32.9, "काँपते हाथों से वो ऊपर चढ़ा,"],
  [32.9, 35.5, "पर ऊपर बैठकर वो चैन से नहीं था।"],
  [35.5, 37.9, "उसकी आँखें आँसुओं से भरी थीं"],
  [37.9, 41.6, "और वो हर पल बस अपने दोस्त के बचने की दुआ माँग रहा था।"],
  [42.0, 44.5, "भालू के जाते ही वो भागकर नीचे उतरा,"],
  [44.5, 48.1, "पर दोस्त ने नज़रें फेरकर उसे धोखेबाज़ कह दिया।"],
  [48.1, 50.65, "उसने एक शब्द भी सफाई में नहीं कहा,"],
  [50.65, 53.95, "क्योंकि मुश्किल वक्त में लोग सिर्फ ये देखते हैं"],
  [53.95, 55.4, "कि कौन ऊपर चढ़ गया।"],
  [55.4, 56.8, "ये कोई नहीं देखता"],
  [56.8, 59.85, "कि मदद करते वक्त किसके हाथ काँप रहे थे।"],
  [59.85, 64.25, "हमारी जिंदगी में भी कई बार जो लोग हमें सच में चाहते हैं,"],
  [64.25, 67.1, "वो हमारे बुरे वक्त में चाहकर भी कुछ नहीं कर पाते"],
  [67.1, 71.4, "और हम उन्हें मतलबी या fake समझकर उनसे दूर हो जाते हैं।"],
  [71.6, 74.45, "हर बार किसी का पीछे हट जाना धोखा नहीं होता।"],
  [74.45, 77.2, "कभी-कभी वो उसकी मजबूरी होती है।"],
  [77.2, 80.0, "इसलिए किसी को गलत समझने से पहले"],
  [80.0, 81.3, "एक बार सोचना,"],
  [81.3, 83.25, "कहीं वो दूर खड़े होकर भी"],
  [83.25, 86.4, "सिर्फ तुम्हारी सलामती की दुआ तो नहीं माँग रहा था।"],
];
const T = { climbC: 1.9, leftC: 4.95, truth: 7.6, rewindEnd: 8.6, helpless: 10.1, bear: 12.85, five: 14.2, grab: 16.8, pull: 19.2, slip: 21.5, steps: 24.2, both: 26.25,
  shaky: 30.8, restless: 32.9, tears: 35.5, pray: 37.9, gone: 42.0, traitor: 44.5, silent: 48.1, people: 50.65, whoUp: 53.95, noOne: 55.4, hands: 56.8,
  life: 59.85, cant: 64.25, away: 67.1, retreat: 71.6, majboori: 74.45, before: 77.2, think: 80.0, far: 81.3, dua: 83.25 };

type Mode = "classic" | "story" | "memory" | "eve" | "dusk";
const modeAt = (t: number): Mode => t < T.truth || (t >= T.people && t < T.noOne) ? "classic" : t >= T.noOne && t < T.life ? "memory" : t >= T.before ? "dusk" : t >= T.life ? "eve" : "story";

// ------------------------------------------------------------------ places (tree trunk at the origin; branches reach toward +x)
const LOW_Y = 2.0, HIGH_Y = 3.5;
const LOW: V = [0.62, LOW_Y + 0.07, 0.05];     // where he sits on the low branch (hip height = this - 0.2 when seated)
const HIGH: V = [0.6, HIGH_Y + 0.06, 0.0];
const B_STAND: V = [0.68, 0, 0.62];            // the friend below the low branch
const B_LIE: V = [1.05, 0, 1.25];              // where he lies still (feet here, head toward -z after the turn)
const BEAR0: V = [4.5, 0, 3.4];
const BEAR_NEAR: V = [2.1, 0, 2.35];
const BEAR_SNIFF: V = [1.55, 0, 1.15];
const BEAR_EXIT: V = [6.5, 0, -3.0];
const lerp3 = (a: V, b: V, k: number): V => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const yawTo = (a: V, b: V) => Math.atan2(b[0] - a[0], b[2] - a[2]);
const rotY = (v: V, y: number): V => [v[0] * Math.cos(y) + v[2] * Math.sin(y), v[1], -v[0] * Math.sin(y) + v[2] * Math.cos(y)];
// the classic opening and the "far" view replay the story at these moments
const storyTime = (t: number) => {
  if (t < T.climbC) return 39.0;                                  // he's up the tree, the bear sniffs the friend below
  if (t < T.leftC) return 31.0 + (t - T.climbC) * 0.55;           // climbing (alone, as everyone remembers it)
  if (t < T.truth) return 34.0;                                   // the friend below looks up
  if (t < T.rewindEnd) return Math.max(26.5, 34 - (t - T.truth) * 8);
  if (t < T.bear) return 36.5;                                    // the truth: tears up the tree
  if (t >= T.people && t < T.noOne) return 38.5;
  if (t >= T.noOne && t < T.life) return 17.6 + (t - T.noOne) * 0.5;   // replay: the hand reaching down, shaking
  return t;
};

// ------------------------------------------------------------------ the two friends
const A_LOOK: HLook = { skin: "#b07a52", hair: "#1a120c", hairStyle: "short", top: "#2a7a7a", topStyle: "shirt", bottom: "#3a4258", bottomStyle: "pants", stubble: "#2a1c14", chappal: "plain" };
const B_LOOK: HLook = { skin: "#c08a60", hair: "#2a1a10", hairStyle: "short", top: "#d8902a", topStyle: "shirt", bottom: "#6a4a32", bottomStyle: "pants", moustache: "#1a120c", chappal: "plain" };
type Act = { pos: V; yaw: number; p: HPose; lie: number; show: boolean };
const headOf = (a: Act): V => {
  if (a.lie > 0.5) return add(a.pos, rotY([0, 0.2, -1.62], a.yaw));
  const hip = lerp(0.88, 0.2, a.p.sit); const f = 0.72 * Math.sin(a.p.spine + a.p.headPitch * 0.15); const up = hip + 0.72 * Math.cos(a.p.spine);
  return add(a.pos, rotY([0, up, f], a.yaw));
};
const seatPos = (s: V): V => [s[0], s[1] - 0.2, s[2]];

function aAt(st: number, mode: Mode): Act {
  const p = hRest(); p.phase = st * 7; p.smile = 0;
  const act = (pos: V, yaw: number): Act => ({ pos, yaw, p, lie: 0, show: true });
  const onLow = () => { p.sit = 1; return act(seatPos(LOW), 0); };
  const onHigh = () => { p.sit = 1; p.armL = [-0.4, 0.5]; p.armR = [-0.4, -0.5]; return act(seatPos(HIGH), 0.25); };
  if (mode === "eve" || mode === "dusk") {
    const t = st;
    if (t < T.retreat) { p.brow = 1; p.eyes = 0.75; p.headPitch = 0.2; p.smile = -0.4;
      if (t < T.away) { p.armR = [-0.9 * seg(t, T.life, T.life + 1.5), -0.1]; p.elbowR = -0.4; } return act([0.4, 0, 1.6], 0.75); }
    if (t < T.before) { p.sit = 0.9; p.spine = 0.45; p.headPitch = 0.5; p.eyes = 0.4; p.brow = 1; p.armL = [-0.9, 0.3]; p.armR = [-0.9, -0.3]; p.elbowL = -1.3; p.elbowR = -1.3; return act([0.3, 0, 0.55], 0.6); }
    // standing far, praying for his friend
    p.brow = 0.8; p.eyes = t > T.dua ? 0.1 : 0.4; p.headPitch = 0.15; p.armL = [-1.0, -0.45]; p.armR = [-1.0, 0.45]; p.elbowL = -1.3; p.elbowR = -1.3; p.tear = 0.6;
    return act([0.4, 0, 1.6], 0.75);
  }
  if (st < T.bear) { p.walk = 0; return act([0.25, 0, 1.0], 0.5); }
  if (st < T.five) { p.eyes = 1.15; p.brow = 1; p.mouth = 0.5; p.armL = [-0.6, 0.4]; p.armR = [-0.6, -0.4]; return act([0.25, 0, 1.0], 0.9); }
  if (st < T.grab) {   // jumps for the low branch
    const k = seg(st, 14.8, 16.5);
    p.armL = [-2.9, 0.15]; p.armR = [-2.9, -0.15]; p.elbowL = -0.2; p.elbowR = -0.2; p.walk = k > 0 && k < 1 ? 0.6 : 0; p.eyes = 1.1; p.brow = 1;
    if (k < 0.4) return act(lerp3([0.25, 0, 1.0], [0.42, 0, 0.22], k / 0.4), yawTo([0.25, 0, 1.0], [0, 0, 0]));
    if (k < 1) { const u = (k - 0.4) / 0.6; p.sit = u; return act(lerp3([0.42, 0, 0.22], seatPos(LOW), u), lerp(-2.3, 0, u)); }
    return onLow();
  }
  if (st < T.shaky) {  // reaches down for his friend, pulls, loses him, freezes
    onLow(); p.spine = 0.55; p.headPitch = 0.5; p.brow = 1; p.eyes = 1.05; p.armL = [0.2, -0.1]; p.elbowL = -1.2;
    p.armR = [-0.55, -0.15]; p.elbowR = -0.1;
    if (st >= T.pull && st < T.slip + 0.9) { p.spine = 0.35 + 0.08 * Math.sin(st * 14); p.armR = [-0.9 - 0.4 * seg(st, T.pull, 20.6), -0.15]; p.mouth = 0.4; p.armL = [-0.6, 0.1]; p.elbowL = -0.4; }
    if (st >= T.slip + 0.9) { p.mouth = 0.6; p.eyes = 1.15; p.armR = [-0.9 + 0.12 * Math.sin(st * 30), -0.2]; }
    if (st >= T.steps) { p.headYaw = st < T.both ? 0.7 : 0.7 * Math.sin(st * 1.8); p.mouth = 0.2; }
    return act(seatPos(LOW), 0);
  }
  if (st < T.restless) {  // climbs on, hands shaking
    const k = seg(st, T.shaky, 32.6);
    p.armL = [-2.9 + 0.15 * Math.sin(st * 31), 0.2]; p.armR = [-2.7 + 0.15 * Math.sin(st * 27), -0.2]; p.elbowL = -0.3; p.elbowR = -0.4; p.walk = 0.5; p.phase = st * 5; p.brow = 1; p.eyes = 1;
    const a: V = [0.3, LOW_Y - 0.6, 0.05], b: V = [0.3, HIGH_Y - 0.9, 0.05];
    if (k < 0.85) return act(lerp3(a, b, k / 0.85), -Math.PI / 2);
    p.sit = (k - 0.85) / 0.15; return act(lerp3(b, seatPos(HIGH), (k - 0.85) / 0.15), lerp(-Math.PI / 2, 0.25, (k - 0.85) / 0.15));
  }
  if (st < T.gone + 0.6) {
    const r = onHigh(); p.headPitch = 0.55; p.brow = 1; p.eyes = 0.85; p.headYaw = 0.25 + 0.2 * Math.sin(st * 1.3);
    if (st < T.tears) { p.headYaw = 0.5 * Math.sin(st * 2.2); p.armL = [-0.3, 0.6]; p.armR = [-0.5 + 0.2 * Math.sin(st * 3), -0.6]; }
    else if (st < T.pray) { p.tear = clamp((st - T.tears) / 1.2); p.eyes = 0.7; p.mouth = 0.15; }
    else { p.tear = 1; p.eyes = 0.1; p.headPitch = 0.2; p.armL = [-1.05, -0.45]; p.armR = [-1.05, 0.45]; p.elbowL = -1.4; p.elbowR = -1.4; p.mouth = 0.12 * Math.abs(Math.sin(st * 6)); }
    return r;
  }
  if (st < T.traitor) {   // scrambles down and runs to his friend
    const k = seg(st, T.gone + 0.6, 44.3);
    p.armL = [-2.6, 0.2]; p.armR = [-2.6, -0.2]; p.walk = 0.8; p.brow = 1; p.eyes = 1.05;
    if (k < 0.6) return act(lerp3([0.3, HIGH_Y - 0.9, 0.05], [0.3, 0, 0.1], k / 0.6), -Math.PI / 2);
    p.armL = [0, 0.1]; p.armR = [0, -0.1]; p.walk = 1; p.phase = st * 10;
    return act(lerp3([0.3, 0, 0.1], [0.55, 0, 1.0], (k - 0.6) / 0.4), yawTo([0.3, 0, 0.1], [0.55, 0, 1.0]));
  }
  // accused: says nothing
  p.brow = 1; p.eyes = 0.8; p.armR = [-0.7 * (1 - seg(st, T.silent, 49)), -0.2]; p.elbowR = -0.3;
  if (st >= T.silent) { p.headPitch = 0.45; p.eyes = 0.45; }
  return act([0.55, 0, 1.0], 0.75);
}
function bAt(st: number, mode: Mode): Act {
  const p = hRest(); p.phase = st * 7; p.smile = 0;
  const act = (pos: V, yaw: number, lie = 0): Act => ({ pos, yaw, p, lie, show: true });
  if (mode === "eve" || mode === "dusk") {   // walks away, never looks back
    const k = seg(st, T.life + 0.5, END - 2);
    p.walk = k < 1 ? 1 : 0; p.phase = st * 6; p.headPitch = 0.15; p.brow = 0.4; p.anger = 0.3;
    return act(lerp3([1.5, 0, 2.0], [-5.5, 0, 12.0], k), yawTo([1.5, 0, 2.0], [-5.5, 0, 12.0]));
  }
  if (st < T.bear) return act([0.85, 0, 1.1], -0.4);
  if (st < T.five) { p.eyes = 1.15; p.brow = 1; p.mouth = 0.6; p.armL = [-0.7, 0.4]; p.armR = [-0.7, -0.4]; return act([0.85, 0, 1.1], 0.9); }
  if (st < T.grab) { const k = seg(st, 15.2, 16.4); p.walk = k > 0 && k < 1 ? 1 : 0; p.eyes = 1.15; p.brow = 1; p.mouth = 0.5; return act(lerp3([0.85, 0, 1.1], B_STAND, k), lerp(0.9, Math.PI, k)); }
  if (st < T.slip) {   // reaches up, gets lifted
    p.armR = [-2.95, 0.15]; p.armL = [-2.6, -0.3]; p.elbowR = -0.05; p.elbowL = -0.3; p.headPitch = -0.5; p.eyes = 1.1; p.brow = 1; p.mouth = 0.5;
    const lift = st >= T.pull ? 0.42 * seg(st, T.pull, 20.4) + 0.03 * Math.sin(st * 12) : 0;
    if (st >= T.pull) { p.walk = 0.6; p.phase = st * 14; }
    return act(add(B_STAND, [0, lift, 0]), Math.PI);
  }
  if (st < T.slip + 1.6) {  // slips and falls on his back
    const k = seg(st, T.slip + 0.3, T.slip + 1.3);
    p.armR = [-2.8 + 1.5 * k, 0.3]; p.armL = [-2.0, -0.5]; p.eyes = 1.15; p.mouth = 0.8; p.brow = 1;
    return act(lerp3(add(B_STAND, [0, 0.42, 0]), B_LIE, k), lerp(Math.PI, Math.PI + 0.4, k), k);
  }
  // lies still and plays dead
  p.eyes = st < T.steps ? 1.1 : 0.05; p.brow = 1; p.mouth = st < T.steps ? 0.4 : 0; p.armL = [0, 0.15]; p.armR = [0, -0.15];
  if (st >= T.gone + 0.8) {   // gets up, turns away, calls him a traitor
    const k = seg(st, T.gone + 0.8, 44.6);
    if (k < 1) { p.eyes = 1; return act(B_LIE, Math.PI + 0.4, 1 - k); }
    p.anger = 1; p.eyes = 0.9; p.brow = -0.2;
    if (st < T.silent) { const pt = seg(st, 45.6, 46.2); p.armR = [-1.4 * pt, -0.25]; p.elbowR = -0.05; p.headYaw = -0.9 * (1 - seg(st, 46.6, 47.2)); p.mouth = st > 46.6 ? 0.3 + 0.3 * Math.abs(Math.sin(st * 9)) : 0; }
    return act([1.3, 0, 1.5], yawTo([1.3, 0, 1.5], [0.55, 0, 1.0]) + (st > 46.0 ? 0 : 2.4));
  }
  return act(B_LIE, Math.PI + 0.4, 1);
}
function bearAt(st: number, mode: Mode): { pos: V; yaw: number; p: BPose; show: boolean } {
  const p = bRest(); p.phase = st * 5;
  if (mode === "eve" || mode === "dusk") return { pos: BEAR_EXIT, yaw: 0, p, show: false };
  if (st < T.bear - 0.3) return { pos: BEAR0, yaw: 0, p, show: false };
  if (st < T.five + 1.0) { const k = seg(st, T.bear - 0.3, 13.6); p.walk = k < 1 ? 1 : 0; p.rear = seg(st, 13.6, 14.1) * (1 - seg(st, 14.9, 15.3)); p.jaw = p.rear;
    return { pos: lerp3(add(BEAR0, [1.2, 0, 1.0]), BEAR0, k), yaw: yawTo(BEAR0, [0.5, 0, 0.9]), p, show: true }; }
  if (st < T.both) { const k = seg(st, 16.0, T.both); p.walk = 1; p.headPitch = 0.05; p.jaw = st > T.steps ? 0.3 + 0.2 * Math.sin(st * 4) : 0;
    return { pos: lerp3(BEAR0, BEAR_NEAR, k), yaw: yawTo(BEAR0, BEAR_NEAR), p, show: true }; }
  if (st < T.pray) { const k = seg(st, T.both + 1.0, 36.5); p.walk = k > 0 && k < 1 ? 0.7 : 0; p.sniff = st > 35.5 ? 1 : 0.3;
    return { pos: lerp3(BEAR_NEAR, BEAR_SNIFF, k), yaw: yawTo(BEAR_NEAR, B_LIE) + 0.3, p, show: true }; }
  if (st < T.gone) { p.sniff = 1; p.headYaw = 0.4 * Math.sin(st * 1.4); return { pos: BEAR_SNIFF, yaw: yawTo(BEAR_SNIFF, add(B_LIE, [-0.3, 0, -1.2])), p, show: true }; }
  const k = seg(st, T.gone, 45.5); p.walk = 1;
  return { pos: lerp3(BEAR_SNIFF, BEAR_EXIT, k), yaw: yawTo(BEAR_SNIFF, BEAR_EXIT), p, show: k < 0.98 };
}

// ------------------------------------------------------------------ light
const DAY: SkyPreset = { sunElev: 35, sunAz: 140, turbidity: 4, rayleigh: 1.8, exposure: 0.5, env: 0.95 };
const EVE: SkyPreset = { sunElev: 10, sunAz: 235, turbidity: 7, rayleigh: 2.6, exposure: 0.55, env: 0.85 };
const DUSK: SkyPreset = { sunElev: 2, sunAz: 215, turbidity: 9, rayleigh: 3.4, exposure: 0.62, env: 0.75 };
const presetAt = (mode: Mode) => mode === "eve" ? EVE : mode === "dusk" ? DUSK : DAY;
const pname = (p: SkyPreset) => p === DAY ? "day" : p === EVE ? "eve" : "dusk";

let SHADOW_TEX: THREE.Texture | null = null;
const shadowTex = () => { if (SHADOW_TEX) return SHADOW_TEX; const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d")!; const g = x.createRadialGradient(64, 64, 4, 64, 64, 62); g.addColorStop(0, "rgba(0,0,0,0.55)"); g.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = g; x.fillRect(0, 0, 128, 128); SHADOW_TEX = new THREE.CanvasTexture(c); return SHADOW_TEX; };
const Blob: React.FC<{ at: V; sx: number; sz: number; yaw?: number; o?: number }> = ({ at, sx, sz, yaw = 0, o = 1 }) => (
  <mesh position={[at[0], 0.008, at[2]]} rotation={[-Math.PI / 2, 0, yaw]} scale={[sx, sz, 1]} renderOrder={1}><planeGeometry args={[1, 1]} /><meshBasicMaterial map={shadowTex()} transparent opacity={o} depthWrite={false} /></mesh>
);

const TREES: [number, number, number][] = [[-3.2, -3.5, 1.1], [3.4, -4.2, 1.2], [-5.5, 1.5, 1.0], [6.0, 0.5, 1.15], [-2.0, -7.5, 1.3], [7.5, -6, 1.2], [-8, -4, 1.25], [1.5, -9, 1.3], [-6.5, 7, 1.1], [8, 6.5, 1.1]];
const World: React.FC<{ t: number; mode: Mode }> = ({ t, mode }) => {
  const { gl } = useThree();
  gl.shadowMap.enabled = false;
  const preset = presetAt(mode);
  const ground = useMemo(() => new THREE.MeshStandardMaterial({ map: dirtTex(50, "#6e6440"), roughness: 1, color: "#ffffff" }), []);
  const bark = useMemo(() => new THREE.MeshStandardMaterial({ map: barkTex(1, 3), roughness: 0.95, color: "#ffffff" }), []);
  const leaves = useLeaves([{ c: [0.0, 6.1, -0.5], r: 1.7, n: 560 }, { c: [1.7, 5.6, -0.9], r: 1.0, n: 200 }, ...TREES.map(([x, z, s]) => ({ c: [x, 4.4 * s, z] as V, r: 1.7 * s, n: 220 }))], 81, 0.3);
  const grass = useGrass(2200, 41, (r) => { const x = -10 + r() * 20, z = -9 + r() * 20; if (Math.hypot(x - 0.8, z - 1.0) < 1.4) return null; return [x, z]; }, 0.32, "#7a9040");
  const sd = sunDir(preset);
  const sway = Math.sin(t * 0.8) * 0.01;
  return (
    <group>
      <SkyEnv preset={preset} name={pname(preset)} />
      <fog attach="fog" args={[mode === "dusk" ? "#c8907a" : mode === "eve" ? "#d0b090" : "#b8c8b0", 10, 60]} />
      <ambientLight intensity={0.3} />
      <hemisphereLight args={[mode === "dusk" ? "#e8a898" : "#c8d8f0", "#4a4a2a", 0.75]} />
      <directionalLight position={[sd.x * 20, Math.max(3, sd.y * 20), sd.z * 20]} intensity={mode === "dusk" ? 1.8 : mode === "eve" ? 2.3 : 2.7} color={mode === "dusk" ? "#ff9a6a" : mode === "eve" ? "#ffc088" : "#fff4e6"} />
      <directionalLight position={[3, 5, 12]} intensity={0.7} color="#fff0e0" />
      <mesh rotation={[-Math.PI / 2, 0, 0]} material={ground}><planeGeometry args={[200, 200]} /></mesh>
      <primitive object={grass} />
      {/* the climbing tree */}
      <Branch a={[0, -0.1, 0]} b={[0.05, 6.0, -0.3]} r0={0.3} r1={0.12} m={bark} />
      <Branch a={[0.05, 4.6, -0.2]} b={[1.6, 5.5, -0.8]} r0={0.08} r1={0.04} m={bark} />
      <Branch a={[0.15, LOW_Y - 0.1, 0.02]} b={[1.6, LOW_Y + 0.35, 0.25]} r0={0.11} r1={0.05} m={bark} />
      <Branch a={[0.12, HIGH_Y - 0.1, 0]} b={[1.5, HIGH_Y + 0.4, -0.15]} r0={0.1} r1={0.045} m={bark} />
      <Branch a={[0.05, 2.8, -0.05]} b={[-1.1, 3.6, -0.4]} r0={0.09} r1={0.04} m={bark} />
      {[0, 1, 2, 3, 4].map((k) => <mesh key={"root" + k} position={[Math.cos(k * 1.3) * 0.3, 0.08, Math.sin(k * 1.3) * 0.3]} rotation={[Math.sin(k * 1.3) * 0.9, 0, -Math.cos(k * 1.3) * 0.9]} material={bark}><coneGeometry args={[0.11, 0.6, 6]} /></mesh>)}
      {TREES.map(([x, z, s], k) => <mesh key={"tr" + k} position={[x, 2.0 * s, z]} material={bark}><cylinderGeometry args={[0.18 * s, 0.3 * s, 4.0 * s, 10]} /></mesh>)}
      <group rotation={[sway, 0, sway]}><primitive object={leaves} /></group>
      {/* bushes the bear comes out of */}
      {[[5.6, 4.8, 1.2, 1], [4.2, 5.6, 1.0, 2], [6.8, 3.4, 1.1, 3], [-2.8, 3.8, 0.9, 4], [-4.2, -1.5, 1.0, 5], [2.8, -2.8, 0.9, 6]].map(([x, z, s, sd2], k) => <group key={"bu" + k} position={[x, 0, z]}><Bush s={s} seed={sd2} /></group>)}
      {[[-60, -90, 30], [10, -110, 42], [70, -85, 30], [-90, 20, 36], [90, 30, 34], [-20, 100, 40]].map(([x, z, r], k) => <mesh key={"hill" + k} position={[x, -r * 0.72, z]} scale={[r * 1.6, r, r]} material={plainMat("#4e6238", 1)}><sphereGeometry args={[1, 24, 12]} /></mesh>)}
      {/* a forest path */}
      <mesh rotation={[-Math.PI / 2, 0, 0.55]} position={[-1.5, 0.004, 6.0]}><planeGeometry args={[1.3, 16]} /><meshStandardMaterial color="#8a7454" roughness={1} transparent opacity={0.7} /></mesh>
    </group>
  );
};

// ------------------------------------------------------------------ camera
type Cam = { pos: V; target: V; fov: number; roll?: number };
function camAt(t: number, st: number, mode: Mode, a: Act, b: Act, bear: ReturnType<typeof bearAt>): Cam {
  const ah = headOf(a), bh = headOf(b);
  const shake = (amp: number) => [amp * Math.sin(t * 23), amp * Math.sin(t * 19 + 1), 0] as V;
  if (mode === "classic") {
    if (t >= T.people) { const k = seg(t, T.people, T.noOne); return { pos: lerp3([2.6, 2.3, 11.0], [2.8, 2.4, 11.6], k), target: [0.6, 2.9, 0.2], fov: 24 }; }
    if (t < T.climbC) return { pos: [-2.2, 2.0, 5.2], target: [0.9, 2.0, 0.8], fov: 50 };
    if (t < T.leftC) return { pos: add(ah, [1.6, -0.2, 2.4]), target: add(ah, [0, -0.4, 0]), fov: 36 };
    return { pos: add(bh, [0.6, 0.5, 1.2]), target: [0.4, 3.0, 0.0], fov: 46 };
  }
  if (mode === "memory") return { pos: [2.7, 2.0, 0.9], target: [0.66, 1.95, 0.4], fov: 38, roll: 0.04 * Math.sin(t * 2) };
  if (mode === "eve") {
    if (t < T.away) return { pos: add(ah, [0.9, -0.1, 1.6]), target: add(ah, [0, -0.1, 0]), fov: 36 };
    if (t < T.retreat) return { pos: [-0.8, 1.5, -2.8], target: [0.0, 1.0, 5.0], fov: 46 };
    if (t < T.majboori) return { pos: [2.6, 1.1, 2.9], target: [0.3, 0.8, 0.5], fov: 42 };
    return { pos: add(ah, [0.7, 0.05, 1.2]), target: add(ah, [0, -0.08, 0]), fov: 36 };
  }
  if (mode === "dusk") {
    if (t < T.far) return { pos: add(ah, [0.5, 0.0, 1.3]), target: add(ah, [0, -0.15, 0]), fov: 36 };
    const k = seg(t, T.far, END); return { pos: lerp3([2.2, 1.6, -1.2], [4.0, 5.5, -5.0], k), target: lerp3([0.2, 1.2, 2.5], [-1.5, 0.5, 5.0], k), fov: 44 };
  }
  // story
  if (t < T.rewindEnd) return { pos: [3.6, 2.4, 4.8], target: [0.8, 1.6, 0.6], fov: 46 };
  if (t < T.bear) { const k = seg(t, T.rewindEnd, T.bear); return { pos: lerp3(add(ah, [0.8, 0.0, 1.5]), add(ah, [0.55, 0.0, 1.05]), k), target: add(ah, [0, -0.06, 0]), fov: 34 }; }
  if (st < T.five) { if (st < 13.7) return { pos: [-0.6, 1.4, 2.8], target: [3.5, 0.9, 3.5], fov: 44 }; return { pos: [2.0, 0.9, 2.2], target: add(BEAR0, [0, 1.5, 0]), fov: 38 }; }
  if (st < T.grab) return { pos: [2.6, 1.5, 3.4], target: [0.4, 1.2, 0.5], fov: 46 };
  if (st < T.pull) return { pos: [2.7, 2.0, 0.9], target: [0.66, 1.95, 0.4], fov: 40 };
  if (st < T.slip) return { pos: [-1.6, 1.6, 2.6], target: [0.65, 1.6, 0.5], fov: 46 };
  if (st < T.steps) return { pos: [-1.6, 1.8, 3.4], target: [0.8, 1.0, 0.9], fov: 48, roll: 0.06 };
  if (st < T.both) return { pos: add(bear.pos, rotY([0.4, 0.35, 2.6], bear.yaw)), target: add(bear.pos, rotY([0, 1.0, 0.7], bear.yaw)), fov: 40, roll: -0.05 };
  if (st < 29.6) return { pos: [-1.9, 2.5, 3.8], target: [1.0, 1.3, 1.0], fov: 50 };
  if (st < T.restless) return { pos: [2.8, 2.9, 2.6], target: [0.3, 2.9, 0.05], fov: 44 };
  if (st < T.tears) return { pos: add(ah, [1.0, 0.0, 2.0]), target: add(ah, [0, -0.15, 0]), fov: 38 };
  if (st < T.pray) return { pos: add(ah, [0.45, -0.02, 0.95]), target: add(ah, [0, -0.04, 0]), fov: 34 };
  if (st < 39.8) return { pos: add(ah, [0.6, 0.05, 1.2]), target: add(ah, [0, -0.08, 0]), fov: 36 };
  if (st < T.gone) return { pos: [-1.4, 1.1, 3.4], target: [1.2, 1.0, 0.9], fov: 50 };
  if (st < T.traitor) return { pos: [3.0, 1.8, 3.6], target: [0.6, 1.2, 0.6], fov: 48 };
  if (st < 46.4) return { pos: add(bh, [-0.9, -0.1, 1.2]), target: add(bh, [0, -0.1, 0]), fov: 38 };
  if (st < T.silent) return { pos: [-0.4, 1.4, 3.4], target: [0.9, 1.2, 1.2], fov: 40 };
  return { pos: add(add(ah, [0.55, -0.02, 1.0]), shake(0)), target: add(ah, [0, -0.08, 0]), fov: 34 };
}
const CameraRig: React.FC<{ cam: Cam }> = ({ cam }) => {
  const { camera } = useThree(); const c = camera as THREE.PerspectiveCamera;
  c.position.set(...cam.pos); c.fov = cam.fov; c.near = 0.02; c.far = 2000; c.up.set(Math.sin(cam.roll ?? 0), Math.cos(cam.roll ?? 0), 0); c.lookAt(new THREE.Vector3(...cam.target)); c.updateProjectionMatrix();
  return null;
};

const Person: React.FC<{ a: Act; look: HLook }> = ({ a, look }) => (
  <group position={a.pos} rotation={[0, a.yaw, 0]}>
    <group position={[0, a.lie * 0.12, 0]} rotation={[-a.lie * Math.PI / 2, 0, 0]}><Human look={look} p={a.p} /></group>
  </group>
);

const Scene: React.FC<{ t: number }> = ({ t }) => {
  const mode = modeAt(t); const st = storyTime(t);
  const smode: Mode = mode === "classic" || mode === "memory" ? "story" : mode;
  const a = aAt(st, smode); const b = bAt(st, smode); const bear = bearAt(st, smode);
  const cam = camAt(t, st, mode, a, b, bear);
  return (
    <>
      <CameraRig cam={cam} />
      <World t={t} mode={mode} />
      <Person a={a} look={A_LOOK} />
      <Person a={b} look={B_LOOK} />
      {a.pos[1] < 0.2 ? <Blob at={a.pos} sx={0.6} sz={0.6} o={0.6} /> : null}
      {b.pos[1] < 0.2 ? <Blob at={b.lie > 0.5 ? add(b.pos, rotY([0, 0, -0.8], b.yaw)) : b.pos} sx={b.lie > 0.5 ? 0.7 : 0.6} sz={b.lie > 0.5 ? 1.9 : 0.6} yaw={-b.yaw} o={0.6} /> : null}
      {bear.show ? <group position={bear.pos} rotation={[0, bear.yaw, 0]} scale={1.1}><Bear p={bear.p} /></group> : null}
      {bear.show ? <Blob at={bear.pos} sx={1.1} sz={2.0} yaw={-bear.yaw} o={0.7} /> : null}
    </>
  );
};

// ------------------------------------------------------------------ overlays
const CUTS = [T.climbC, T.leftC, T.bear, 13.7, T.five, T.grab, T.pull, T.slip, T.steps, T.both, 29.6, T.restless, T.tears, T.pray, 39.8, T.gone, T.traitor, 46.4, T.silent, T.away, T.retreat, T.majboori, T.before, T.far];
export const Bhalu3D: React.FC = () => {
  const frame = useCurrentFrame(); const t = frame / FPS; const mode = modeAt(t);
  const sub = SUBS.find(([x, y]) => t >= x && t < y);
  const old = mode === "classic";
  const rewinding = t >= T.truth && t < T.rewindEnd;
  const slowmo = t >= T.five && t < T.grab;     // "the first five seconds"
  const flick = old ? 0.94 + 0.06 * Math.sin(frame * 2.7) * Math.sin(frame * 1.3) : 1;
  const filter = old ? `sepia(0.6) saturate(0.7) contrast(1.12) brightness(${flick})` : mode === "memory" ? "sepia(0.3) saturate(1.2) brightness(1.05)" : slowmo ? "saturate(0.75) contrast(1.1)" : "saturate(1.06) contrast(1.05)";
  let dip = 0; for (const c of CUTS) dip = Math.max(dip, 1 - Math.abs(t - c) / 0.08);
  const whiteFlash = Math.max(0, 1 - Math.abs(t - T.truth) / 0.12, 1 - Math.abs(t - T.people) / 0.12, 1 - Math.abs(t - T.noOne) / 0.12, 1 - Math.abs(t - T.life) / 0.15);
  const blackDip = Math.max(0, 1 - Math.abs(t - T.bear) / 0.25, 1 - Math.abs(t - T.shaky) / 0.25);
  const fade = Math.min(clamp(t / 0.4), clamp((END - t) / 1.6));
  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <AbsoluteFill style={{ filter, transform: old ? `translate(${(Math.sin(frame * 7.1) * 2) | 0}px, ${(Math.sin(frame * 3.3) * 2) | 0}px)` : rewinding ? `translateX(${(Math.sin(frame * 11) * 8) | 0}px)` : "none" }}>
        <ThreeCanvas width={1080} height={1920} camera={{ fov: 40, position: [0, 2, 6] }}><Scene t={t} /></ThreeCanvas>
      </AbsoluteFill>
      {old ? <><AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(0,0,0,0) 40%, rgba(30,18,8,0.7) 100%)" }} />{Array.from({ length: 3 }, (_, k) => { const r = rng(frame * 7 + k); return r() < 0.5 ? <div key={k} style={{ position: "absolute", left: r() * 1080, top: 0, width: 2, height: 1920, background: "rgba(40,30,20,0.35)" }} /> : null; })}</> : null}
      {rewinding ? <div style={{ position: "absolute", top: 140, left: 80, fontSize: 70, color: "rgba(255,255,255,0.9)", fontFamily: "sans-serif", fontWeight: 900, letterSpacing: -8 }}>◀◀</div> : null}
      {mode === "memory" ? <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(255,220,160,0.12) 30%, rgba(120,70,20,0.45) 100%)" }} /> : null}
      {slowmo ? <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(0,0,0,0) 45%, rgba(60,0,0,0.45) 100%)", opacity: 0.6 + 0.4 * Math.abs(Math.sin(t * 4.5)) }} /> : null}
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(0,0,0,0) 58%, rgba(0,0,0,0.4) 100%)" }} />
      {sub ? <div style={{ position: "absolute", top: 1300, left: 60, right: 60, textAlign: "center", fontFamily: "'Noto Serif Devanagari', serif", fontWeight: 700, fontSize: 54, lineHeight: 1.4, color: "#faf6ee", WebkitTextStroke: "3px #0c0e18", paintOrder: "stroke fill", textShadow: "0 4px 14px rgba(0,0,0,0.75)" }}>{sub[2]}</div> : null}
      <AbsoluteFill style={{ backgroundColor: "#fff", opacity: whiteFlash * 0.85 }} />
      <AbsoluteFill style={{ backgroundColor: "#000", opacity: Math.max(1 - fade, dip * 0.35, blackDip) }} />
    </AbsoluteFill>
  );
};
