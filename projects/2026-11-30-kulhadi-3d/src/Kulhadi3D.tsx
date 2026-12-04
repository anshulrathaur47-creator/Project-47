import * as THREE from "three";
import { useMemo } from "react";
import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { Branch, HLook, HPose, Human, SkyEnv, SkyPreset, barkTex, canvasTex, clamp, dirtTex, hRest, lerp, mudTex, plainMat, rng, seg, sunDir, useGrass, useLeaves, woodTex } from "./Real";

// "सोने की कुल्हाड़ी के लालच में…" (ReelAudio-93871): the second woodcutter took a risk instead of waiting for luck.
// Fast render: no shadow maps (soft contact blobs instead).
export const DURATION = 2160; // 72 s (narration ends 70 s)
const FPS = 30;
const END = DURATION / FPS;
type V = [number, number, number];

const SUBS: [number, number, string][] = [
  [0.0, 3.9, "सोने की कुल्हाड़ी के लालच में एक लड़के ने अपनी लोहे की कुल्हाड़ी भी खो दी।"],
  [3.9, 5.7, "सबने कहा कि वो लालची था,"],
  [5.7, 9.7, "पर शायद वो अपनी किस्मत बस एक गलती के भरोसे छोड़ना नहीं चाहता था।"],
  [9.7, 12.15, "पहले लकड़हारे की कुल्हाड़ी गलती से नदी में गिर गई थी"],
  [12.15, 14.05, "और उसकी ईमानदारी के बदले"],
  [14.05, 16.5, "उसको सोने और चांदी की कुल्हाड़ी मिल गई।"],
  [16.5, 20.2, "दूसरे ने सोचा कि मैं कब तक इंतजार करूँगा कि मेरे साथ भी कुछ अच्छा हो।"],
  [20.2, 22.9, "क्यों ना मैं खुद अपने लिए वो मौका बनाऊँ,"],
  [22.9, 25.5, "जो किसी और को किस्मत या गलती से मिला था।"],
  [25.9, 27.7, "इसलिए उसने risk लिया।"],
  [27.7, 29.7, "अपनी कुल्हाड़ी मर्जी से नदी में फेंक दी,"],
  [29.7, 31.0, "पर खो बैठा।"],
  [31.1, 33.6, "हम सबके जीवन में ऐसे ही मौके आते हैं।"],
  [33.8, 35.85, "दोस्तों, फेंको अपनी कुल्हाड़ी नदी में।"],
  [35.85, 37.8, "एक नहीं तो 100, 100 नहीं तो 1000."],
  [37.8, 39.7, "क्या पता सोने की खोज में"],
  [39.7, 42.2, "अपनी कोशिश से आप नदी का रुख ही मोड़ दो।"],
  [42.3, 44.65, "कोई अपनी नौकरी छोड़कर business शुरू करता है,"],
  [44.65, 46.45, "तो कोई अपना career बदलता है।"],
  [46.45, 49.2, "कोई सबके खिलाफ जाकर अपने सपने चुनते हैं।"],
  [49.4, 52.6, "अगर वो कामयाब हो जाए, तो दुनिया उसे बहादुर कहती है"],
  [52.6, 57.0, "और अगर वो हार जाए, तो वही दुनिया उसे बेवकूफ या लालची कह देती है।"],
  [57.0, 61.6, "वो लकड़हारा खुश था कि वो दूसरे की तरह किस्मत के भरोसे नहीं था।"],
  [61.6, 64.45, "उसने जो भी किया, सोच समझकर खुद किया।"],
  [64.45, 66.65, "हर कोशिश तुम्हें कामयाब नहीं बनाएगी,"],
  [66.65, 70.2, "लेकिन बिना कोशिश किए तुम कभी जीत नहीं पाओगे।"],
];
const T = { greedy: 3.9, maybe: 5.7, first: 9.7, honest: 12.15, gifts: 14.05, think: 16.5, why: 20.2, luck: 22.9, risk: 25.9, throwIt: 27.7, lost: 29.7,
  chances: 31.1, fenko: 33.8, hundred: 35.85, gold: 37.8, river: 39.7, job: 42.3, career: 44.65, dreams: 46.45, brave: 49.4, fool: 52.6, happy: 57.0,
  himself: 61.6, every: 64.45, without: 66.65 };

type Mode = "classic" | "day" | "memory" | "golden" | "sunset";
const modeAt = (t: number): Mode => t < T.maybe || (t >= T.fool && t < T.happy) ? "classic" : t >= T.first && t < T.think ? "memory" : t >= T.brave && t < T.fool ? "golden" : t >= T.happy ? "sunset" : "day";
// the sepia opening replays the throw and the mocking villagers
const storyTime = (t: number) => t < 2.0 ? 27.7 + t : t < T.greedy ? 30.4 : t < T.maybe ? 53.2 + (t - T.greedy) : t;

// ------------------------------------------------------------------ places: river along x (water between z -0.4 and -9), near bank z > -0.4
const WY = -0.12;
const ROCK: V = [-0.9, 0, -0.1];
const EDGE: V = [-0.55, 0, -0.32];
const SPLASH: V = [-0.35, WY, -2.6];
const TREE: V = [1.9, 0, 0.5];
const OLD: V = [1.35, 0, 0.05];
const OLD_SPLASH: V = [1.0, WY, -1.4];
const GOD: V = [0.9, 0, -2.6];
const VILL: V[] = [[0.1, 0, 2.3], [0.9, 0, 2.7], [1.6, 0, 2.2]];
const lerp3 = (a: V, b: V, k: number): V => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const yawTo = (a: V, b: V) => Math.atan2(b[0] - a[0], b[2] - a[2]);
const rotY = (v: V, y: number): V => [v[0] * Math.cos(y) + v[2] * Math.sin(y), v[1], -v[0] * Math.sin(y) + v[2] * Math.cos(y)];

// ------------------------------------------------------------------ axes: handle along +y from the grip (0) to the head (~0.75)
type Metal = "iron" | "gold" | "silver";
const metalMat = (m: Metal) => m === "gold" ? plainMat("#e8b030", 0.22, 0.95) : m === "silver" ? plainMat("#d8dce4", 0.18, 0.95) : plainMat("#5a5e64", 0.45, 0.7);
const Axe: React.FC<{ metal: Metal; glow?: number }> = ({ metal, glow = 0 }) => {
  const handle = metal === "iron" ? plainMat("#8a5a30", 0.8) : metalMat(metal);
  return (
    <group>
      <mesh material={handle} position={[0, 0.36, 0]}><cylinderGeometry args={[0.018, 0.022, 0.8, 8]} /></mesh>
      <group position={[0, 0.7, 0]}>
        <mesh material={metalMat(metal)} position={[0.06, 0, 0]}><boxGeometry args={[0.14, 0.07, 0.035]} /></mesh>
        <mesh material={metalMat(metal)} position={[0.15, 0, 0]} rotation={[0, 0, 0]} scale={[0.06, 0.13, 0.02]}><cylinderGeometry args={[1, 1, 1, 3]} /></mesh>
        <mesh material={metalMat(metal)} position={[-0.04, 0, 0]}><boxGeometry args={[0.05, 0.05, 0.04]} /></mesh>
      </group>
      {glow > 0 ? <mesh position={[0.08, 0.7, 0]}><sphereGeometry args={[0.22, 16, 12]} /><meshBasicMaterial color={metal === "gold" ? "#ffd060" : "#e8f0ff"} transparent opacity={0.22 * glow} depthWrite={false} /></mesh> : null}
    </group>
  );
};
// an axe held in the hand: the handle points forward from the fist
const Held: React.FC<{ metal: Metal; glow?: number }> = ({ metal, glow }) => <group rotation={[Math.PI / 2, 0, 0]} position={[0, -0.02, -0.12]}><Axe metal={metal} glow={glow} /></group>;

// ------------------------------------------------------------------ people
const BOY: HLook = { skin: "#b07a50", hair: "#1a100a", hairStyle: "short", top: "#7a2a5a", topStyle: "kurta", bottom: "#ece2c8", bottomStyle: "dhoti", chappal: "plain" };
const OLDM: HLook = { skin: "#a8724c", hair: "#d8d4cc", hairStyle: "short", top: "#d8c8a0", topStyle: "kurta", bottom: "#f2ece0", bottomStyle: "dhoti", moustache: "#e8e4dc", turban: "#e07a20", chappal: "torn", worn: 0.5 };
const DEVI: HLook = { skin: "#e8c4a4", hair: "#120a06", hairStyle: "bun", top: "#e8b030", topStyle: "blouse", bottom: "#f6f0e6", bottomStyle: "saree", pallu: "#e8b030", bindi: true, lip: "#b04a4a" };
const VLOOK: HLook[] = [
  { skin: "#9a6a44", hair: "#1a120c", hairStyle: "short", top: "#3a6a3a", topStyle: "kurta", bottom: "#e8e0cc", bottomStyle: "dhoti", moustache: "#1a120c", chappal: "plain" },
  { skin: "#c08a64", hair: "#1a120c", hairStyle: "bun", top: "#c83a4a", topStyle: "blouse", bottom: "#d87a2a", bottomStyle: "saree", pallu: "#d87a2a", bindi: true },
  { skin: "#8a5a3a", hair: "#3a3a3a", hairStyle: "short", top: "#4a5a8a", topStyle: "shirt", bottom: "#5a4a3a", bottomStyle: "pants", stubble: "#3a3a3a", cap: "#e8e4d8", chappal: "plain" },
];
type Act = { pos: V; yaw: number; p: HPose; show: boolean; s?: number };
const headOf = (a: Act): V => { const s = a.s ?? 1; const hip = lerp(0.88, 0.2, a.p.sit); const f = 0.72 * Math.sin(a.p.spine + a.p.headPitch * 0.15) * s; const up = (hip + 0.72 * Math.cos(a.p.spine)) * s; return add(a.pos, rotY([0, up, f], a.yaw)); };

// throws: the boy's axe flies on an arc into the river
type Throw = { t0: number; dur: number; from: V; to: V; metal: Metal };
const BOY_THROWS: Throw[] = [{ t0: 28.15, dur: 0.75, from: add(EDGE, [-0.1, 1.9, -0.1]), to: SPLASH, metal: "iron" },
  ...[34.2, 35.1, 36.0, 36.8, 37.6].map((t0, k) => ({ t0, dur: 0.7, from: add(EDGE, [-0.1, 1.9, -0.1]), to: add(SPLASH, [(k - 2) * 0.5, 0, -0.4 * (k % 2)]), metal: "iron" as Metal })),
  { t0: 67.0, dur: 0.85, from: add(EDGE, [-0.1, 1.9, -0.1]), to: SPLASH, metal: "iron" }];
// "a hundred, a thousand": axes rain into the river from all along the bank
const RAIN: Throw[] = Array.from({ length: 40 }, (_, i) => { const r = rng(500 + i); const x = -6 + r() * 12; return { t0: 35.9 + r() * 5.6, dur: 0.8 + r() * 0.3, from: [x, 2.2 + r(), 0.6] as V, to: [x + (r() - 0.5) * 1.5, WY, -2 - r() * 4] as V, metal: "iron" as Metal }; });

function boyAt(st: number, mode: Mode): Act {
  const p = hRest(); p.phase = st * 7; p.smile = 0.1;
  const act = (pos: V, yaw: number): Act => ({ pos, yaw, p, show: true });
  const holdIron = () => { p.handR = <Held metal="iron" />; };
  if (mode === "memory") return { pos: EDGE, yaw: 0, p, show: false };
  if (st < T.first) { holdIron(); p.armR = [-0.2, -0.1]; p.anger = 0.3; p.headPitch = 0.1; p.eyes = 0.9; p.smile = 0; return act(EDGE, Math.PI + 0.2); }
  if (st < T.why) { p.sit = 1; p.spine = 0.3; p.armL = [-1.9, 0.45]; p.elbowL = -2.2; p.armR = [-0.9, -0.2]; p.elbowR = -0.6; p.headPitch = 0.25; p.eyes = 0.8; p.brow = 0.6; p.smile = -0.1; p.headYaw = 0.25 * Math.sin(st * 0.6);
    return act(add(ROCK, [0, 0.12, 0]), Math.PI - 0.3); }
  if (st < T.risk) { const k = seg(st, T.why, T.why + 0.8); holdIron(); p.sit = 1 - k; p.armR = [-0.9 - 0.3 * k, -0.2]; p.elbowR = -0.6; p.armL = [-0.9, 0.3]; p.elbowL = -0.9; p.anger = 0.4 * k; p.eyes = 0.95; p.smile = 0.25 * k; p.headPitch = 0.15;
    return act(lerp3(add(ROCK, [0, 0.12, 0]), EDGE, k), Math.PI - 0.3 * (1 - k)); }
  if (st < T.chances) {    // the throw
    const wind = seg(st, T.risk + 0.4, 28.0), rel = seg(st, 28.0, 28.25);
    if (st < 28.15) holdIron();
    p.armR = [lerp(lerp(-0.3, -3.3, wind), -1.1, rel), -0.2]; p.elbowR = lerp(-0.2, -0.9, wind) * (1 - rel); p.spine = lerp(-0.18 * wind, 0.35, rel); p.anger = 0.6; p.mouth = rel > 0 && rel < 1 ? 0.6 : 0;
    if (st > 28.9) { p.spine = 0.3; p.headPitch = 0.45; p.eyes = 1.05; p.armR = [-0.3, -0.2]; p.anger = 0; p.brow = 0.4; }
    if (st > T.lost) { const k = seg(st, T.lost, 30.4); p.sit = 0.75 * k; p.spine = 0.45; p.headPitch = 0.55; p.eyes = 0.5; p.brow = 1; p.smile = -0.4; p.armL = [-0.6, 0.2]; p.armR = [-0.6, -0.2]; p.elbowL = -1; p.elbowR = -1; }
    return act(EDGE, Math.PI);
  }
  if (st < T.fenko) { const k = seg(st, 32.0, 33.4); p.sit = 0.75 * (1 - k); p.spine = 0.45 * (1 - k); p.headPitch = 0.55 - 0.5 * k; p.eyes = 0.6 + 0.35 * k; p.brow = 1 - 0.6 * k; p.anger = 0.4 * k; return act(EDGE, Math.PI); }
  if (st < T.job) {   // again and again
    const c = st < 38.2 ? ((st - 33.8) / 0.88) % 1 : 0.9;
    if (c < 0.5) holdIron();
    p.armR = c < 0.45 ? [lerp(-0.3, -3.3, c / 0.45), -0.2] : [lerp(-3.3, -1.1, clamp((c - 0.45) * 8)), -0.2]; p.elbowR = c < 0.45 ? -0.6 : 0; p.spine = c < 0.45 ? -0.15 : 0.3; p.anger = 0.7; p.smile = 0.2;
    if (st >= 38.2) { p.armR = [-0.3, -0.2]; p.spine = 0; p.headPitch = 0.3; p.eyes = 1.1; p.smile = 0.5; p.anger = 0; }
    return act(EDGE, Math.PI);
  }
  if (st < T.career) {   // a new road: leaves the village with his tools on his shoulder
    const k = seg(st, T.job, T.career); p.walk = 1; p.phase = st * 6.5; p.armR = [-2.6, -0.4]; p.elbowR = -2.0; p.handR = <group rotation={[0, 0, 1.4]}><Held metal="iron" /></group>; p.smile = 0.4; p.anger = 0.2;
    return act(lerp3([1.0, 0, 3.4], [-2.2, 0, 6.2], k), yawTo([1.0, 0, 3.4], [-2.2, 0, 6.2]));
  }
  if (st < T.dreams) {   // shapes a new handle on a log
    p.sit = 1; p.spine = 0.4; p.headPitch = 0.5; p.armL = [-1.0, 0.3]; p.elbowL = -0.8; p.armR = [-1.0 + 0.35 * Math.sin(st * 9), -0.2]; p.elbowR = -0.9; p.smile = 0.3; p.eyes = 0.85;
    p.handL = <group rotation={[Math.PI / 2, 0, 0.3]}><mesh position={[0, 0.3, 0]} material={plainMat("#a87a4a", 0.8)}><cylinderGeometry args={[0.02, 0.025, 0.6, 8]} /></mesh></group>;
    return act([-1.6, 0.18, 1.2], 0.6);
  }
  if (st < T.brave) {   // walks on while the village shakes its head
    const k = seg(st, T.dreams, T.brave); p.walk = 1; p.phase = st * 6.5; holdIron(); p.armR = [-0.3, -0.1]; p.anger = 0.5; p.smile = 0;
    return act(lerp3([3.0, 0, 1.6], [0.6, 0, 0.6], k), yawTo([3.0, 0, 1.6], [0.6, 0, 0.6]));
  }
  if (st < T.fool) { p.handR = <Held metal="gold" glow={1} />; p.armR = [-2.9, -0.25]; p.elbowR = -0.2; p.smile = 1; p.mouth = 0.4; p.eyes = 0.9; p.armL = [-0.4, 0.3]; return act([0.6, 0, 0.6], Math.PI + 0.2); }
  if (st < T.happy) { p.armL = [-0.9, 0.5]; p.armR = [-0.9, -0.5]; p.elbowL = -0.3; p.elbowR = -0.3; p.brow = 0.8; p.eyes = 0.8; p.smile = -0.2; p.headPitch = 0.2; return act([0.6, 0, 0.6], Math.PI + 0.2); }
  if (st < T.every) {   // content at sunset, carving a new axe by the river
    p.sit = 1; p.spine = 0.3; p.headPitch = st < T.himself ? 0.45 : 0.1; p.smile = 0.75; p.eyes = 0.8; p.armL = [-1.0, 0.3]; p.elbowL = -0.8; p.armR = [-1.0 + 0.3 * Math.sin(st * 7), -0.2]; p.elbowR = -0.9;
    p.handL = <group rotation={[Math.PI / 2, 0, 0.3]}><Axe metal="iron" /></group>;
    return act(add(ROCK, [0, 0.12, 0]), Math.PI - 0.5);
  }
  // tries again
  const k = seg(st, T.every, T.every + 1.0);
  const wind = seg(st, 66.2, 66.9), rel = seg(st, 66.9, 67.1);
  if (st < 67.0) holdIron();
  p.armR = [lerp(lerp(-0.3, -3.3, wind), -1.1, rel), -0.2]; p.elbowR = lerp(-0.2, -0.9, wind) * (1 - rel); p.spine = lerp(-0.18 * wind, 0.35, rel); p.smile = 0.6; p.anger = 0.3;
  if (st > 67.6) { p.spine = 0.1; p.smile = 0.8; p.armR = [-0.3, -0.2]; p.headPitch = 0.1; }
  return act(lerp3(add(ROCK, [0, 0.12, 0]), EDGE, k), Math.PI);
}
function oldAt(st: number, mode: Mode): Act {
  const p = hRest(); p.phase = st * 7; p.smile = 0.3;
  if (mode !== "memory") return { pos: OLD, yaw: 0, p, show: false };
  const yaw = yawTo(OLD, TREE);
  if (st < 11.35) { const c = (st * 1.4) % 1; const sw = c < 0.6 ? c / 0.6 : 1 - (c - 0.6) / 0.4; p.handR = <Held metal="iron" />; p.armR = [lerp(-2.8, -1.2, sw), -0.3]; p.armL = [lerp(-2.6, -1.1, sw), 0.2]; p.elbowR = -0.3; p.elbowL = -0.4; p.spine = 0.25 * sw; p.smile = 0.2;
    return { pos: OLD, yaw, p, show: true }; }
  if (st < T.honest + 0.3) { p.armR = [-1.4, -0.3]; p.armL = [-1.2, 0.3]; p.mouth = 0.6; p.eyes = 1.1; p.brow = 1; p.spine = 0.2; return { pos: OLD, yaw: lerp(yaw, Math.PI, seg(st, 11.4, 12.0)), p, show: true }; }
  if (st < T.gifts + 0.4) { p.eyes = 1.15; p.mouth = 0.4; p.brow = 0.8; p.armL = [-0.6, 0.3]; p.armR = [-0.6, -0.3]; p.headPitch = -0.1; return { pos: OLD, yaw: Math.PI, p, show: true }; }
  // receives all three, bows with joy
  p.handR = <Held metal="gold" glow={0.6} />; p.handL = <Held metal="silver" glow={0.4} />; p.armR = [-1.0, -0.2]; p.armL = [-1.0, 0.2]; p.elbowR = -0.6; p.elbowL = -0.6; p.smile = 1; p.eyes = 0.6;
  p.spine = 0.35 * Math.abs(Math.sin((st - 14.5) * 2.4)); p.headPitch = 0.2;
  return { pos: OLD, yaw: Math.PI, p, show: true };
}
function deviAt(st: number, mode: Mode): Act & { k: number } {
  const p = hRest(); p.smile = 0.6; p.eyes = 0.85;
  if (mode !== "memory" || st < 12.2) return { pos: GOD, yaw: 0, p, show: false, k: 0 };
  const k = seg(st, 12.2, 13.3) * (1 - seg(st, 15.9, 16.5));
  p.handR = <Held metal="gold" glow={1} />; p.handL = st < 14.6 ? <Held metal="silver" glow={1} /> : undefined;
  p.armR = [-1.25, 0.15]; p.armL = [-1.25, -0.15]; p.elbowR = -0.4; p.elbowL = -0.4;
  if (st >= 14.6) { p.armR = [-0.4, -0.1]; p.handR = undefined; p.armL = [-0.9, 0.5]; p.elbowL = -1.2; }
  return { pos: add(GOD, [0, lerp(-1.9, -0.55, k) + 0.03 * Math.sin(st * 2), 0]), yaw: yawTo(GOD, OLD), p, show: k > 0.01, k };
}
function villAt(st: number, mode: Mode, k: number): Act {
  const p = hRest(); p.phase = st * 7 + k;
  const pos = VILL[k];
  const show = mode === "classic" ? st >= 53 : (st >= T.dreams && st < T.happy);
  const face = yawTo(pos, [0.6, 0, 0.6]);
  if (st >= T.dreams && st < T.brave) { p.headYaw = 0.35 * Math.sin(st * 6 + k); p.armL = [-0.7, -0.5]; p.armR = [-0.7, 0.5]; p.elbowL = -1.6; p.elbowR = -1.6; p.smile = -0.3; p.brow = -0.3; p.anger = 0.5; }   // arms crossed, shaking heads
  else if (st >= T.brave && st < T.fool) { const c = Math.sin(st * 13 + k); p.armL = [-1.25, 0.55 + 0.25 * c]; p.armR = [-1.25, -0.55 - 0.25 * c]; p.elbowL = -0.9; p.elbowR = -0.9; p.smile = 1; p.mouth = 0.5; p.eyes = 0.8; }   // cheering
  else { p.armR = [-1.5, -0.1]; p.elbowR = 0; p.smile = 1; p.mouth = 0.4 + 0.3 * Math.abs(Math.sin(st * 9 + k)); p.eyes = 0.3; p.headPitch = -0.15 + 0.08 * Math.sin(st * 9 + k); p.anger = 0.2; }   // pointing, laughing
  return { pos, yaw: face, p, show };
}

// ------------------------------------------------------------------ light
const DAY: SkyPreset = { sunElev: 32, sunAz: 120, turbidity: 4, rayleigh: 1.8, exposure: 0.5, env: 0.95 };
const GOLDEN: SkyPreset = { sunElev: 18, sunAz: 200, turbidity: 6, rayleigh: 2.2, exposure: 0.56, env: 0.9 };
const SUNSET: SkyPreset = { sunElev: 3, sunAz: 195, turbidity: 9, rayleigh: 3.2, exposure: 0.6, env: 0.8 };
const presetAt = (mode: Mode) => mode === "sunset" ? SUNSET : mode === "golden" ? GOLDEN : DAY;
const pname = (p: SkyPreset) => p === DAY ? "day" : p === GOLDEN ? "golden" : "sunset";

const waveBump = () => canvasTex("riverbump", 512, (x, n, r) => {
  const img = x.createImageData(n, n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const u = (i / n) * Math.PI * 2, v = (j / n) * Math.PI * 2;
    const h = 0.5 + 0.18 * Math.sin(u * 3 + Math.sin(v * 2) * 1.5) + 0.14 * Math.sin(v * 5 + u * 2) + 0.08 * Math.sin(u * 11 - v * 7) + 0.05 * (r() - 0.5);
    const c = Math.max(0, Math.min(255, h * 255)); const o = (j * n + i) * 4; img.data[o] = img.data[o + 1] = img.data[o + 2] = c; img.data[o + 3] = 255;
  }
  x.putImageData(img, 0, 0);
}, [60, 16], false);

let SHADOW_TEX: THREE.Texture | null = null;
const shadowTex = () => { if (SHADOW_TEX) return SHADOW_TEX; const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d")!; const g = x.createRadialGradient(64, 64, 4, 64, 64, 62); g.addColorStop(0, "rgba(0,0,0,0.55)"); g.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = g; x.fillRect(0, 0, 128, 128); SHADOW_TEX = new THREE.CanvasTexture(c); return SHADOW_TEX; };
const Blob: React.FC<{ at: V; s: number; o?: number }> = ({ at, s, o = 0.6 }) => (
  <mesh position={[at[0], at[1] + 0.008, at[2]]} rotation={[-Math.PI / 2, 0, 0]} scale={[s, s, 1]} renderOrder={1}><planeGeometry args={[1, 1]} /><meshBasicMaterial map={shadowTex()} transparent opacity={o} depthWrite={false} /></mesh>
);

const World: React.FC<{ t: number; st: number; mode: Mode }> = ({ t, st, mode }) => {
  const { gl } = useThree();
  gl.shadowMap.enabled = false;
  const preset = presetAt(mode);
  const uni = useMemo(() => ({ uTime: { value: 0 } }), []);
  uni.uTime.value = t;
  const water = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ color: "#1e3a34", roughness: 0.12, metalness: 0.3, bumpMap: waveBump(), bumpScale: 0.5, emissive: new THREE.Color("#ffb020"), emissiveIntensity: 0 });
    m.onBeforeCompile = (sh) => { sh.uniforms.uTime = uni.uTime; sh.vertexShader = "uniform float uTime;\n" + sh.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
        float wx = position.x; float wz = -position.y; transformed.z += 0.018 * sin(0.9 * wx + 0.9 * uTime) + 0.012 * sin(1.3 * wz - 0.7 * uTime + 1.3);`); };
    return m;
  }, [uni]);
  const bm = water.bumpMap; if (bm) bm.offset.set(t * 0.006, t * 0.002);
  // "turn the river": the water fills with golden light
  water.emissiveIntensity = mode === "day" ? 0.95 * seg(st, T.river - 0.4, T.river + 1.0) * (1 - seg(st, T.job - 0.3, T.job)) : mode === "memory" ? 0.18 * seg(st, 12.2, 13.0) * (1 - seg(st, 15.9, 16.5)) : 0;
  const ground = useMemo(() => new THREE.MeshStandardMaterial({ map: dirtTex(40, "#7a6c46"), roughness: 1, color: "#ffffff" }), []);
  const mud = useMemo(() => new THREE.MeshStandardMaterial({ map: dirtTex(60, "#5a4e34"), roughness: 0.8, color: "#ffffff" }), []);
  const bark = useMemo(() => new THREE.MeshStandardMaterial({ map: barkTex(1, 3), roughness: 0.95, color: "#ffffff" }), []);
  const rockM = useMemo(() => new THREE.MeshStandardMaterial({ map: mudTex(2, "#8a8478"), roughness: 0.9, color: "#ffffff" }), []);
  const logM = useMemo(() => new THREE.MeshStandardMaterial({ map: woodTex(), color: "#8a6a48", roughness: 0.9 }), []);
  const leaves = useLeaves([{ c: [2.1, 4.4, 0.6], r: 1.5, n: 520 }, { c: [-4.5, 3.6, 3.2], r: 1.6, n: 300 }, { c: [5.5, 3.8, 2.4], r: 1.5, n: 280 }, { c: [-5.5, 4.2, -13], r: 2.2, n: 260 }, { c: [2.8, 4.8, -14.5], r: 2.6, n: 300 }, { c: [9.5, 4.0, -12.5], r: 2.1, n: 240 }], 91, 0.32);
  const grass = useGrass(1500, 51, (r) => { const x = -8 + r() * 16, z = 0.1 + r() * 8; if (Math.hypot(x - ROCK[0], z - ROCK[2]) < 0.6) return null; return [x, z]; }, 0.3, "#7a9040");
  const farGrass = useGrass(600, 52, (r) => [-9 + r() * 18, -9.2 - r() * 5], 0.32, "#86983e");
  const sd = sunDir(preset);
  const sway = Math.sin(t * 0.9) * 0.01;
  return (
    <group>
      <SkyEnv preset={preset} name={pname(preset)} />
      <fog attach="fog" args={[mode === "sunset" ? "#d89a80" : mode === "golden" ? "#e0c090" : "#c8d4d8", 18, 110]} />
      <ambientLight intensity={0.3} />
      <hemisphereLight args={[mode === "sunset" ? "#f0b0a0" : "#c8d8f0", "#4a4a30", 0.7]} />
      <directionalLight position={[sd.x * 20, Math.max(3, sd.y * 20), sd.z * 20]} intensity={mode === "sunset" ? 2.0 : mode === "golden" ? 2.5 : 2.8} color={mode === "sunset" ? "#ff9a66" : mode === "golden" ? "#ffd090" : "#fff4e6"} />
      <directionalLight position={[2, 4, -12]} intensity={0.8} color="#fff0e0" />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 29.6]} material={ground}><planeGeometry args={[160, 60]} /></mesh>
      <mesh rotation={[-Math.PI / 2 + 0.45, 0, 0]} position={[0, -0.24, -0.85]} material={mud}><planeGeometry args={[160, 1.1]} /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -39.5]} material={ground}><planeGeometry args={[160, 61]} /></mesh>
      <mesh rotation={[-Math.PI / 2 - 0.45, 0, 0]} position={[0, -0.24, -8.55]} material={mud}><planeGeometry args={[160, 1.1]} /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, WY, -4.7]} material={water}><planeGeometry args={[160, 9.6, 220, 40]} /></mesh>
      <primitive object={grass} /><primitive object={farGrass} />
      {/* reeds */}
      {Array.from({ length: 36 }, (_, k) => { const r = rng(400 + k); const x = -8 + r() * 16, z = r() < 0.5 ? -0.45 + r() * 0.2 : -9.0 - r() * 0.3; if (Math.abs(x - ROCK[0]) < 0.9 || Math.abs(x - 1.1) < 0.7) return null;
        return <group key={"rd" + k} position={[x, -0.05, z]} rotation={[0.08 * Math.sin(t * 1.3 + k), r() * 6, 0.08 * Math.cos(t * 1.1 + k)]}>{[0, 1, 2].map((j) => <mesh key={j} position={[(j - 1) * 0.04, 0.35, 0]} rotation={[0, 0, (j - 1) * 0.15]}><coneGeometry args={[0.012, 0.75 + j * 0.1, 4]} /><meshStandardMaterial color="#6a8238" roughness={0.9} /></mesh>)}</group>; })}
      {/* the woodcutters' tree, with a chopped notch; a few others */}
      <Branch a={[TREE[0], -0.1, TREE[2]]} b={[TREE[0] + 0.1, 3.6, TREE[2]]} r0={0.3} r1={0.18} m={bark} />
      <Branch a={[TREE[0], 2.8, TREE[2]]} b={[TREE[0] + 1.0, 4.0, TREE[2] + 0.3]} r0={0.11} r1={0.05} m={bark} />
      <Branch a={[TREE[0], 2.6, TREE[2]]} b={[TREE[0] - 0.9, 3.8, TREE[2] + 0.2]} r0={0.1} r1={0.05} m={bark} />
      <mesh position={[TREE[0] - 0.22, 0.9, TREE[2] - 0.16]} rotation={[0, 0.6, 0]}><boxGeometry args={[0.16, 0.12, 0.1]} /><meshStandardMaterial color="#e0c090" roughness={0.9} /></mesh>
      {[[-4.5, 3.2], [5.5, 2.4], [-5.5, -13], [2.8, -14.5], [9.5, -12.5]].map(([x, z], k) => <mesh key={"tr" + k} position={[x, 1.6, z]} material={bark}><cylinderGeometry args={[0.2, 0.32, 3.4, 10]} /></mesh>)}
      <group rotation={[sway, 0, sway]}><primitive object={leaves} /></group>
      {/* chopped logs and a woodpile */}
      {[0, 1, 2, 3].map((k) => <mesh key={"lg" + k} material={logM} position={[2.8 + (k % 2) * 0.05, 0.12 + Math.floor(k / 2) * 0.22, 0.9 + (k % 2) * 0.24]} rotation={[Math.PI / 2, 0, 0.15]}><cylinderGeometry args={[0.11, 0.11, 0.9, 12]} /></mesh>)}
      <mesh material={logM} position={[-1.6, 0.09, 1.2]} rotation={[0, 0.6, Math.PI / 2]}><cylinderGeometry args={[0.18, 0.18, 0.8, 14]} /></mesh>
      <mesh position={add(ROCK, [0, 0.03, 0])} scale={[0.42, 0.24, 0.36]} material={rockM}><dodecahedronGeometry args={[1, 1]} /></mesh>
      {[[-60, -90, 30], [10, -110, 42], [70, -85, 30], [-90, 20, 36], [90, 30, 34]].map(([x, z, r], k) => <mesh key={"hill" + k} position={[x, -r * 0.72, z]} scale={[r * 1.6, r, r]} material={plainMat("#5a6e40", 1)}><sphereGeometry args={[1, 24, 12]} /></mesh>)}
    </group>
  );
};

// ------------------------------------------------------------------ flying axes, splashes, rings
const Flying: React.FC<{ th: Throw; st: number }> = ({ th, st }) => {
  const u = (st - th.t0) / th.dur;
  if (u < 0 || u > 1) return null;
  const pos: V = [lerp(th.from[0], th.to[0], u), lerp(th.from[1], th.to[1], u) + Math.sin(u * Math.PI) * 1.0, lerp(th.from[2], th.to[2], u)];
  return <group position={pos} rotation={[u * 14, 0.3, 0]}><group position={[0, -0.36, 0]}><Axe metal={th.metal} /></group></group>;
};
const Splash: React.FC<{ at: V; st: number; t0: number; big?: number }> = ({ at, st, t0, big = 1 }) => {
  const a = st - t0; if (a < 0 || a > 2.4) return null;
  return (
    <group>
      {[0, 1, 2].map((k) => { const b = a - k * 0.3; if (b < 0 || b > 2.0) return null; const u = b / 2.0; return <mesh key={k} position={[at[0], WY + 0.02, at[2]]} rotation={[-Math.PI / 2, 0, 0]} scale={(0.12 + u * 1.1) * big}><ringGeometry args={[0.9, 1, 40]} /><meshBasicMaterial color="#e8f0f0" transparent opacity={0.5 * (1 - u)} depthWrite={false} /></mesh>; })}
      {a < 0.7 ? Array.from({ length: 10 }, (_, k) => { const u = a / 0.7; const th = k * 0.63; return <mesh key={"d" + k} position={[at[0] + Math.cos(th) * 0.18 * u * big, WY + Math.sin(u * Math.PI) * 0.35 * big * (0.7 + (k % 3) * 0.2), at[2] + Math.sin(th) * 0.18 * u * big]} scale={0.018 * big}><sphereGeometry args={[1, 6, 4]} /><meshBasicMaterial color="#e8f4f8" transparent opacity={0.85 * (1 - u)} /></mesh>; }) : null}
    </group>
  );
};

// ------------------------------------------------------------------ camera
type Cam = { pos: V; target: V; fov: number; roll?: number };
function camAt(t: number, st: number, mode: Mode, boy: Act, old: Act, devi: Act): Cam {
  const bh = headOf(boy), oh = headOf(old), dh = headOf(devi);
  const front = (h: V, yaw: number, d: number, side: number, up: number): V => add(h, rotY([side, up, d], yaw));
  if (mode === "classic") {
    if (t < 2.0) return { pos: [1.3, 1.4, 1.2], target: [-0.5, 1.0, -1.3], fov: 50 };
    if (t < T.greedy) return { pos: front(bh, boy.yaw, 1.6, 0.4, 0.1), target: add(bh, [0, -0.15, 0]), fov: 38 };
    if (t < T.maybe) return { pos: [0.5, 1.45, -1.5], target: [0.8, 1.25, 1.5], fov: 50 };
    if (st < 54.8) return { pos: [0.5, 1.45, -1.5], target: [0.8, 1.25, 1.5], fov: 50 };
    return { pos: front(bh, boy.yaw, 1.5, -0.3, 0.0), target: add(bh, [0, -0.1, 0]), fov: 36 };
  }
  if (mode === "memory") {
    if (st < 11.35) return { pos: [0.2, 1.3, -2.2], target: [1.5, 1.2, 0.2], fov: 44 };
    if (st < T.honest) return { pos: [2.3, 0.9, -2.3], target: [1.0, 0.4, -1.2], fov: 44 };
    if (st < T.gifts) { const k = seg(st, T.honest, T.gifts); return { pos: lerp3([2.8, 0.6, -4.6], [2.5, 0.8, -4.2], k), target: add(GOD, [0, 0.8, 0]), fov: 40 }; }
    if (st < 15.3) return { pos: front(dh, devi.yaw, 1.4, 0.4, 0.0), target: add(dh, [0, -0.2, 0]), fov: 38 };
    return { pos: front(oh, old.yaw, 1.6, -0.5, -0.1), target: add(oh, [0, -0.25, 0]), fov: 40 };
  }
  if (mode === "golden") return { pos: [0.5, 1.45, -1.5], target: [0.8, 1.25, 1.5], fov: 50 };
  if (mode === "sunset") {
    if (st < T.himself) return { pos: front(bh, boy.yaw, 1.8, 0.6, -0.1), target: add(bh, [0, -0.25, 0]), fov: 38 };
    if (st < T.every) return { pos: front(bh, boy.yaw, 1.0, 0.25, 0.0), target: add(bh, [0, -0.05, 0]), fov: 34 };
    if (st < T.without) return { pos: [0.8, 1.2, 1.8], target: [-0.6, 1.1, -0.6], fov: 42 };
    const k = seg(st, T.without, END); return { pos: lerp3([0.6, 1.2, 1.6], [2.2, 4.6, 4.2], k), target: lerp3([-0.5, 0.8, -1.8], [-0.5, 0.0, -3.0], k), fov: 44 };
  }
  // day
  if (st < T.first) { const k = seg(st, T.maybe, T.first); return { pos: lerp3(front(bh, boy.yaw, 1.7, 0.3, 0.0), front(bh, boy.yaw, 1.2, 0.2, 0.0), k), target: add(bh, [0, -0.08, 0]), fov: 34 }; }
  if (st < T.why) return { pos: front(bh, boy.yaw, 1.9, 0.6, -0.2), target: add(bh, [0, -0.25, 0]), fov: 38 };
  if (st < T.luck) return { pos: front(bh, boy.yaw, 1.6, -0.3, -0.25), target: add(bh, [0, -0.1, 0]), fov: 38 };
  if (st < T.risk) return { pos: add(bh, [0.5, 0.3, 1.4]), target: [-0.4, 0.0, -3.0], fov: 46 };
  if (st < 28.15) return { pos: [0.9, 0.9, -1.4], target: add(EDGE, [0, 1.3, 0]), fov: 42, roll: 0.04 };
  if (st < T.lost) return { pos: [1.6, 1.2, 0.2], target: [-0.6, 0.8, -1.3], fov: 54 };
  if (st < T.chances) return { pos: front(bh, boy.yaw, 1.2, 0.3, -0.1), target: add(bh, [0, -0.1, 0]), fov: 36 };
  if (st < T.fenko) return { pos: [1.6, 2.4, 3.2], target: [-0.6, 0.4, -1.8], fov: 46 };
  if (st < T.hundred) return { pos: [1.3, 1.4, 1.2], target: [-0.5, 1.0, -1.3], fov: 50 };
  if (st < T.gold) return { pos: [0.5, 3.0, 3.6], target: [0.0, 0.2, -3.0], fov: 52 };
  const k = seg(st, T.gold, T.job); return { pos: lerp3([-1.5, 2.4, 1.8], [-2.5, 5.5, 2.5], k), target: [0.0, 0.0, -3.5], fov: 50 };
}
const CameraRig: React.FC<{ cam: Cam }> = ({ cam }) => {
  const { camera } = useThree(); const c = camera as THREE.PerspectiveCamera;
  c.position.set(...cam.pos); c.fov = cam.fov; c.near = 0.02; c.far = 2000; c.up.set(Math.sin(cam.roll ?? 0), Math.cos(cam.roll ?? 0), 0); c.lookAt(new THREE.Vector3(...cam.target)); c.updateProjectionMatrix();
  return null;
};
// story time for the "job / career / dreams" cut-aways (they use their own staging)
function camExtra(st: number, boy: Act): Cam | null {
  const bh = headOf(boy);
  if (st >= T.job && st < T.career) return { pos: add(bh, rotY([0.6, -0.1, 2.0], boy.yaw)), target: add(bh, [0, -0.2, 0]), fov: 40 };
  if (st >= T.career && st < T.dreams) return { pos: add(bh, rotY([0.7, 0.0, 1.5], boy.yaw)), target: add(bh, [0, -0.35, 0]), fov: 40 };
  if (st >= T.dreams && st < T.brave) return { pos: [0.5, 1.45, -1.5], target: [1.2, 1.2, 1.4], fov: 52 };
  return null;
}

const Person: React.FC<{ a: Act; look: HLook }> = ({ a, look }) => a.show ? <group position={a.pos} rotation={[0, a.yaw, 0]} scale={a.s ?? 1}><Human look={look} p={a.p} /></group> : null;

const Scene: React.FC<{ t: number }> = ({ t }) => {
  const mode = modeAt(t); const st = storyTime(t);
  const boy = boyAt(st, mode); const old = oldAt(st, mode); const devi = deviAt(st, mode);
  const vill = [0, 1, 2].map((k) => villAt(st, mode, k));
  const cam = camExtra(st, boy) ?? camAt(t, st, mode, boy, old, devi);
  const oldAxe: Throw = { t0: 11.35, dur: 0.6, from: add(OLD, [-0.1, 1.5, -0.2]), to: OLD_SPLASH, metal: "iron" };
  return (
    <>
      <CameraRig cam={cam} />
      <World t={t} st={st} mode={mode} />
      <Person a={boy} look={BOY} />
      <Person a={old} look={OLDM} />
      {vill.map((v, k) => <Person key={k} a={v} look={VLOOK[k]} />)}
      {devi.show ? <group>
        <Person a={devi} look={DEVI} />
        <mesh position={add(devi.pos, rotY([0, 1.66, -0.2], devi.yaw))} rotation={[0, devi.yaw, 0]}><ringGeometry args={[0.2, 0.235, 40]} /><meshBasicMaterial color="#ffd860" transparent opacity={0.9 * devi.k} side={THREE.DoubleSide} /></mesh>
        <mesh position={add(devi.pos, [0, 1.2, 0])}><sphereGeometry args={[1.1, 20, 14]} /><meshBasicMaterial color="#ffe0a0" transparent opacity={0.05 * devi.k} depthWrite={false} /></mesh>
        <pointLight position={add(devi.pos, [0, 1.4, 0.6])} intensity={1.6 * devi.k} distance={5} color="#ffd890" />
      </group> : null}
      {[boy, old, ...vill].map((a, k) => a.show && a.pos[1] < 0.3 ? <Blob key={"b" + k} at={[a.pos[0], 0, a.pos[2]]} s={0.6} /> : null)}
      {mode === "day" && st >= T.think && st < T.why ? <group position={add(ROCK, [0.35, 0.22, 0.2])} rotation={[0, 0.4, -1.45]}><Axe metal="iron" /></group> : null}
      {mode === "memory" ? <><Flying th={oldAxe} st={st} /><Splash at={OLD_SPLASH} st={st} t0={11.95} /><Splash at={GOD} st={st} t0={12.2} big={1.8} /></> : null}
      {mode === "day" || mode === "classic" || mode === "sunset" ? BOY_THROWS.map((th, k) => <group key={"th" + k}><Flying th={th} st={st} /><Splash at={th.to} st={st} t0={th.t0 + th.dur} /></group>) : null}
      {mode === "day" ? RAIN.map((th, k) => <group key={"rn" + k}><Flying th={th} st={st} /><Splash at={th.to} st={st} t0={th.t0 + th.dur} big={0.8} /></group>) : null}
      {/* a faint golden glimmer under the water when he imagines it, and at the very end */}
      {(mode === "day" && st >= T.luck && st < T.risk) || (mode === "sunset" && st > 68.2) ? <mesh position={[SPLASH[0], WY + 0.01, SPLASH[2]]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.55, 32]} /><meshBasicMaterial color="#ffd060" transparent opacity={0.35 * (0.6 + 0.4 * Math.sin(t * 5)) * (mode === "sunset" ? seg(st, 68.2, 69.2) : seg(st, T.luck, T.luck + 0.8))} depthWrite={false} /></mesh> : null}
    </>
  );
};

// ------------------------------------------------------------------ overlays
const CUTS = [2.0, T.greedy, T.first, 11.35, T.honest, T.gifts, 15.3, T.why, T.luck, T.risk, 28.15, T.lost, T.chances, T.fenko, T.hundred, T.gold, T.job, T.career, T.dreams, T.brave, 54.8, T.himself, T.every, T.without];
export const Kulhadi3D: React.FC = () => {
  const frame = useCurrentFrame(); const t = frame / FPS; const mode = modeAt(t);
  const sub = SUBS.find(([x, y]) => t >= x && t < y);
  const old = mode === "classic";
  const flick = old ? 0.94 + 0.06 * Math.sin(frame * 2.7) * Math.sin(frame * 1.3) : 1;
  const filter = old ? `sepia(0.6) saturate(0.7) contrast(1.12) brightness(${flick})` : mode === "memory" ? "sepia(0.25) saturate(1.2) brightness(1.06)" : mode === "golden" ? "sepia(0.2) saturate(1.35) brightness(1.08)" : "saturate(1.06) contrast(1.05)";
  let dip = 0; for (const c of CUTS) dip = Math.max(dip, 1 - Math.abs(t - c) / 0.08);
  const whiteFlash = Math.max(0, 1 - Math.abs(t - T.maybe) / 0.12, 1 - Math.abs(t - T.first) / 0.12, 1 - Math.abs(t - T.think) / 0.12, 1 - Math.abs(t - T.brave) / 0.12, 1 - Math.abs(t - T.fool) / 0.12, 1 - Math.abs(t - T.happy) / 0.15);
  const fade = Math.min(clamp(t / 0.4), clamp((END - t) / 1.6));
  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <AbsoluteFill style={{ filter, transform: old ? `translate(${(Math.sin(frame * 7.1) * 2) | 0}px, ${(Math.sin(frame * 3.3) * 2) | 0}px)` : "none" }}>
        <ThreeCanvas width={1080} height={1920} camera={{ fov: 40, position: [0, 2, 6] }}><Scene t={t} /></ThreeCanvas>
      </AbsoluteFill>
      {old ? <><AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(0,0,0,0) 40%, rgba(30,18,8,0.7) 100%)" }} />{Array.from({ length: 3 }, (_, k) => { const r = rng(frame * 7 + k); return r() < 0.5 ? <div key={k} style={{ position: "absolute", left: r() * 1080, top: 0, width: 2, height: 1920, background: "rgba(40,30,20,0.35)" }} /> : null; })}</> : null}
      {mode === "memory" ? <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(255,220,160,0.12) 30%, rgba(120,70,20,0.45) 100%)" }} /> : null}
      {mode === "golden" ? <><AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 35%, rgba(255,210,120,0.28) 0%, rgba(255,180,60,0) 60%)", mixBlendMode: "screen" }} />
        {Array.from({ length: 24 }, (_, k) => { const r = rng(k + 3); const x = r() * 1080, y = (r() * 1700 + frame * (2 + r() * 3)) % 1700; return <div key={k} style={{ position: "absolute", left: x, top: 1700 - y, width: 8, height: 8, borderRadius: 4, background: "#ffe08a", boxShadow: "0 0 12px #ffcf40", opacity: 0.5 + 0.5 * Math.sin(frame * 0.3 + k) }} />; })}</> : null}
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(0,0,0,0) 58%, rgba(0,0,0,0.4) 100%)" }} />
      {sub ? <div style={{ position: "absolute", top: 1300, left: 60, right: 60, textAlign: "center", fontFamily: "'Noto Serif Devanagari', serif", fontWeight: 700, fontSize: 54, lineHeight: 1.4, color: "#faf6ee", WebkitTextStroke: "3px #0c0e18", paintOrder: "stroke fill", textShadow: "0 4px 14px rgba(0,0,0,0.75)" }}>{sub[2]}</div> : null}
      <AbsoluteFill style={{ backgroundColor: "#fff", opacity: whiteFlash * 0.85 }} />
      <AbsoluteFill style={{ backgroundColor: "#000", opacity: Math.max(1 - fade, dip * 0.35) }} />
    </AbsoluteFill>
  );
};
