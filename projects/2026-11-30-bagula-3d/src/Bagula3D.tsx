import * as THREE from "three";
import { useMemo } from "react";
import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { Branch, MLook, MPose, Monkey, SkyEnv, SkyPreset, barkTex, canvasTex, clamp, dirtTex, lerp, mRest, mudTex, plainMat, rng, seg, sunDir, useGrass, useLeaves } from "./Real";
import { CPose, Croc, cRest } from "./Animals";
import { Bone, Crane, FPose, Fox, KPose, fRest, kRest } from "./Beasts";

// "बगुले ने लोमड़ी के गले से हड्डी खींच ली…" (ReelAudio-54950): the fox's harsh words saved the crane from a crocodile.
// Fast render: no shadow maps (soft contact blobs instead).
export const DURATION = 1440; // 48 s (narration ends 46.2 s)
const FPS = 30;
const END = DURATION / FPS;
type V = [number, number, number];

const SUBS: [number, number, string][] = [
  [0.0, 2.85, "बगुले ने लोमड़ी के गले से हड्डी खींच ली और इनाम मांगा।"],
  [2.85, 5.75, "लोमड़ी गुर्राई, \"भाग यहाँ से, शुक्र मना जिंदा है।\""],
  [5.75, 6.95, "बगुला दुखी होकर उड़ गया।"],
  [6.95, 9.05, "सबने सोचा लोमड़ी एहसान फरामोश है"],
  [9.05, 12.2, "पर उस पल लोमड़ी ने कुछ ऐसा देखा था, जो बगुले ने नहीं देखा।"],
  [12.2, 16.3, "बगुले के ठीक पीछे पानी में एक मगरमच्छ धीरे-धीरे सरक रहा था।"],
  [16.3, 17.65, "लोमड़ी का गला जख्मी था।"],
  [17.65, 18.95, "समझाने की आवाज़ नहीं बची थी।"],
  [18.95, 21.6, "बस इतना बोल पाई, जितने में बगुला डर कर रुक गया।"],
  [21.6, 24.55, "बगुला उड़ा और मगरमच्छ का जबड़ा खाली हवा में बंद पड़ा।"],
  [24.55, 26.3, "गुस्से में उसने लोमड़ी का पैर पकड़ लिया।"],
  [26.35, 27.95, "लोमड़ी किसी तरह छूटी और भाग गई।"],
  [28.0, 29.95, "पेड़ पर बैठा एक बंदर ये सब देख रहा था।"],
  [30.0, 30.9, "वो नीचे उतरा,"],
  [30.9, 33.45, "जड़ी-बूटी के पत्ते लाया और लोमड़ी के पैर पर बांध दिए।"],
  [33.6, 35.3, "फिर डाल-डाल कूदता हुआ"],
  [35.3, 37.1, "बगुले तक पहुंचा और उसे सच बताया।"],
  [37.1, 37.9, "बगुला लौटा।"],
  [37.9, 39.75, "इस बार इनाम मांगने नहीं, शुक्रिया कहने।"],
  [39.85, 41.4, "उस दिन तीनों ने एक बात समझी।"],
  [41.4, 42.8, "हर कड़वी बात बुरी नहीं होती।"],
  [42.8, 46.3, "कभी-कभी वो किसी की जान बचाने का सबसे तेज़ तरीका होती है।"],
];
const T = { growl: 2.85, flyC: 5.75, think: 6.95, saw: 9.05, rewindEnd: 9.9, croc: 12.2, wound: 16.3, voice: 17.65, spoke: 18.95, flew: 21.6, leg: 24.55, free: 26.35,
  monkey: 28.0, down: 30.0, herbs: 30.9, jump: 33.6, told: 35.3, back: 37.1, thanks: 37.9, three: 39.85, bitter: 41.4, save: 42.8 };

type Mode = "classic" | "story" | "sunset";
const modeAt = (t: number): Mode => t < T.saw ? "classic" : t >= T.three ? "sunset" : "story";

// ------------------------------------------------------------------ places: river along x (water z < -0.4), near bank z > -0.4
const WY = -0.12;
const CRANE_A: V = [0.0, 0, -0.2];
const FOX_A: V = [0.0, 0, 0.85];
const C_FAR: V = [0.7, -0.3, -4.6], C_NEAR: V = [0.05, -0.27, -2.2], C_LUNGE: V = [0.0, -0.17, -1.3], C_GRAB: V = [0.02, -0.12, -0.95];
const FOX_REST: V = [2.1, 0, 2.0];
const TREE1: V = [2.95, 0, 1.25], TREE2: V = [-0.9, 0, 2.7], TREE3: V = [-3.3, 0, 1.5];
const M1: V = [2.5, 2.08, 1.3], M2: V = [-0.5, 2.25, 2.65], M3: V = [-2.95, 2.12, 1.45];
const CRANE2: V = [-4.0, 0, -0.1];
const CRANE_B: V = [1.45, 0, 2.55];
const MONK_END: V = [2.6, 0, 2.45];
const lerp3 = (a: V, b: V, k: number): V => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const yawTo = (a: V, b: V) => Math.atan2(b[0] - a[0], b[2] - a[2]);
const rotY = (v: V, y: number): V => [v[0] * Math.cos(y) + v[2] * Math.sin(y), v[1], -v[0] * Math.sin(y) + v[2] * Math.cos(y)];
const arc = (a: V, b: V, k: number, h: number): V => add(lerp3(a, b, k), [0, Math.sin(Math.PI * k) * h, 0]);

// ------------------------------------------------------------------ actors
function foxAt(t: number, mode: Mode): { pos: V; yaw: number; p: FPose } {
  const p = fRest(); p.phase = t * 9; p.wound = mode === "story" ? 1 : 0.6;
  if (mode === "classic") {
    if (t < T.growl) { p.mouth = t < 2.0 ? 0.9 : 0.2; p.headPitch = t < 2.0 ? -0.5 : 0; p.eyes = 0.6; return { pos: FOX_A, yaw: Math.PI, p }; }
    if (t < T.flyC) { p.snarl = 1; p.mouth = 0.5 + 0.3 * Math.abs(Math.sin(t * 8)); p.ears = 1; p.headPitch = 0.1; p.eyes = 0.9; return { pos: FOX_A, yaw: Math.PI, p }; }
    p.eyes = 0.9; p.headYaw = 0.3 * Math.sin(t); return { pos: FOX_A, yaw: Math.PI, p };
  }
  if (mode === "sunset") { p.lie = 0.55; p.bandage = 1; p.eyes = 0.75; p.headPitch = -0.1; p.headYaw = 0.4 * seg(t, 40, 41) - 0.2; p.tail = Math.sin(t * 2); return { pos: FOX_REST, yaw: yawTo(FOX_REST, CRANE_B) - 0.4, p }; }
  // story
  if (t < T.wound) { p.eyes = t < T.croc ? lerp(0.85, 1.25, seg(t, 10.2, 11.5)) : 1.25; p.brow = 1; p.headPitch = -0.05; p.ears = 0.3; return { pos: FOX_A, yaw: Math.PI, p }; }
  if (t < T.spoke) { p.eyes = 0.95; p.brow = 1; p.headPitch = -0.35 + 0.2 * Math.max(0, Math.sin(t * 7)); p.mouth = 0.4 * Math.max(0, Math.sin(t * 7)); return { pos: FOX_A, yaw: Math.PI, p }; }
  if (t < T.leg - 0.6) { p.snarl = 1; p.ears = 1; p.mouth = t < T.flew ? 0.6 + 0.3 * Math.abs(Math.sin(t * 9)) : 0.3; p.eyes = 1.1; p.headPitch = 0.1; return { pos: FOX_A, yaw: Math.PI, p }; }
  if (t < T.free) {   // steps to the edge, the crocodile snaps its leg
    const k = seg(t, T.leg - 0.6, T.leg); p.lift = 0; p.snarl = 1; p.ears = 1; p.mouth = 0.7; p.eyes = 1.15; p.headPitch = -0.2 + 0.15 * Math.sin(t * 15);
    return { pos: add(lerp3(FOX_A, [0.03, 0, 0.62], k), t > T.leg ? [0.04 * Math.sin(t * 25), 0, 0.03 * Math.sin(t * 19)] : [0, 0, 0]), yaw: Math.PI + (t > T.leg ? 0.25 * Math.sin(t * 13) : 0), p };
  }
  if (t < T.monkey + 0.6) {   // limps away to the tree
    const k = seg(t, T.free, 28.4); p.walk = 1; p.lift = 0.8; p.phase = t * 12; p.ears = 0.6; p.eyes = 1.0; p.brow = 1; p.mouth = 0.3;
    return { pos: lerp3([0.03, 0, 0.62], FOX_REST, k), yaw: yawTo([0.03, 0, 0.62], FOX_REST), p };
  }
  // lies down by the tree; the monkey binds herbs on the leg
  p.lie = seg(t, 28.4, 29.2); p.lift = 0.3; p.bandage = t > 32.4 ? 1 : 0; p.eyes = t > 32.6 ? 0.7 : 0.55; p.brow = t > 32.6 ? 0.2 : 0.8;
  if (t > T.back) { p.lie = 0.55; p.headYaw = -0.3; p.eyes = 0.9; }
  return { pos: FOX_REST, yaw: yawTo(FOX_REST, CRANE_B) - 0.4, p };
}
function craneAt(t: number, mode: Mode): { pos: V; yaw: number; p: KPose; bone: boolean } {
  const p = kRest(); p.phase = t * 9;
  if (mode === "classic") {
    if (t < T.growl) { p.reach = t < 1.9 ? 1 : 1 - seg(t, 1.9, 2.4); p.beak = t > 2.4 ? -0.2 : 0; return { pos: CRANE_A, yaw: 0, p, bone: t > 1.9 }; }
    if (t < T.flyC) { p.sad = seg(t, 3.6, 4.6); p.eyes = 0.8; return { pos: CRANE_A, yaw: 0, p, bone: false }; }
    const k = seg(t, T.flyC, 7.2); p.flap = 1; p.fly = k; p.sad = 1 - k;
    return { pos: arc(CRANE_A, [-3.5, 3.5, -2.5], k, 0.5), yaw: yawTo(CRANE_A, [-3.5, 0, -2.5]) * k, p, bone: false };
  }
  if (mode === "sunset") { p.bow = 0.3 + 0.2 * Math.sin(t * 0.8); p.eyes = 0.85; return { pos: CRANE_B, yaw: yawTo(CRANE_B, FOX_REST), p, bone: false }; }
  // story
  if (t < T.spoke) { p.beak = -0.25 + 0.1 * Math.sin(t * 1.5); p.headYaw = 0.15 * Math.sin(t * 0.9); return { pos: CRANE_A, yaw: 0, p, bone: false }; }
  if (t < T.flew) { p.eyes = 1.2; p.flap = 0.25 + 0.1 * Math.sin(t * 20); p.beak = -0.4; p.phase = t * 3; return { pos: add(CRANE_A, [0, 0, 0.04 * seg(t, T.spoke, 19.4)]), yaw: 0, p, bone: false }; }   // freezes, startled
  if (t < 26.0) { const k = seg(t, T.flew, 25.6); p.flap = 1; p.fly = Math.min(1, k * 3); p.phase = t * 14;
    return { pos: arc(CRANE_A, [-3.6, 3.2, -1.2], k, 0.6), yaw: lerp(0, yawTo(CRANE_A, [-3.6, 0, -1.2]), Math.min(1, k * 2)), p, bone: false }; }
  if (t < T.back) { p.sad = 1; p.eyes = 0.75; if (t > T.told) { p.sad = 1 - seg(t, 35.8, 36.6); p.eyes = 1.1; p.headYaw = -0.3; } return { pos: CRANE2, yaw: yawTo(CRANE2, [-3.6, 0, 0.6]), p, bone: false }; }
  if (t < T.thanks) { const k = seg(t, T.back, 37.85); p.flap = 1; p.fly = Math.sin(k * Math.PI); p.phase = t * 14; return { pos: arc(CRANE2, CRANE_B, k, 1.4), yaw: yawTo(CRANE2, CRANE_B), p, bone: false }; }
  p.bow = Math.abs(Math.sin((t - T.thanks) * 2.2)) * 0.9 + 0.1; p.eyes = 0.6; return { pos: CRANE_B, yaw: yawTo(CRANE_B, FOX_REST), p, bone: false };
}
function crocAt(t: number, mode: Mode): { pos: V; yaw: number; p: CPose; show: boolean } {
  const p = cRest(); p.phase = t * 1.6; p.eyes = 0.8;
  if (mode !== "story" || t < T.croc - 1.5 || t > 29.0) return { pos: C_FAR, yaw: 0, p, show: false };
  if (t < T.flew) { const k = seg(t, T.croc - 1.5, T.flew); p.swim = 0.6; p.phase = t * 2.5; p.eyes = 0.75; return { pos: lerp3(C_FAR, C_NEAR, k), yaw: yawTo(C_FAR, C_NEAR) * (1 - k), p, show: true }; }
  if (t < T.leg - 0.4) {   // the lunge: jaws wide, snapping shut on empty air
    const k = seg(t, T.flew + 0.3, 22.8); p.jaw = t < 23.1 ? seg(t, T.flew + 0.2, 22.6) : 1 - seg(t, 23.1, 23.25); p.eyes = 1; p.headPitch = -0.25 * p.jaw;
    return { pos: lerp3(C_NEAR, C_LUNGE, k), yaw: 0, p, show: true };
  }
  if (t < T.free + 0.2) { const k = seg(t, T.leg - 0.4, T.leg); p.jaw = t < T.leg ? 0.8 * k : 0.12; p.eyes = 1; p.headYaw = t > T.leg ? 0.15 * Math.sin(t * 13) : 0; return { pos: lerp3(C_LUNGE, C_GRAB, k), yaw: 0, p, show: true }; }
  const k = seg(t, T.free + 0.2, 28.8); p.jaw = 0.5 * (1 - seg(t, T.free + 0.2, 27.0)); p.swim = 0.8;
  return { pos: add(lerp3(C_GRAB, add(C_NEAR, [0, -0.5, -0.6]), k), [0, 0, 0]), yaw: 0, p, show: true };
}
const BONNET: MLook = { fur: "#7a5a3a", furLow: "#6a4c30", chest: "#c8a880", face: "#c8907a" };
function monkeyAt(t: number, mode: Mode): { pos: V; yaw: number; pitch: number; p: MPose; show: boolean } {
  const p = mRest(); p.tail = t * 1.3;
  const sit = (pos: V, yaw: number) => ({ pos, yaw, pitch: 0, p, show: true });
  if (mode === "classic") return { ...sit(M1, -1.2), show: false };
  if (mode === "sunset") { p.grin = 0.4; p.eyes = 0.8; p.headPitch = 0.1; p.headYaw = 0.3 * Math.sin(t * 0.7); return sit(MONK_END, yawTo(MONK_END, FOX_REST)); }
  if (t < T.down) { p.headPitch = 0.3; p.brow = 0.8; p.eyes = t > 22 ? 1.1 : 0.9; p.headYaw = 0.2 * Math.sin(t); if (t > T.monkey) { p.armR = [-0.35, 0.1]; p.elbowR = -2.45; } return sit(M1, yawTo(M1, [0, 0, -0.3])); }
  if (t < T.herbs + 0.4) {   // climbs down, grabs herb leaves
    const k = seg(t, T.down, T.herbs + 0.3); const bot: V = [2.7, 0, 1.55];
    const pos = k < 0.6 ? lerp3(M1, [2.75, 0.1, 1.35], k / 0.6) : lerp3([2.75, 0, 1.35], add(FOX_REST, [0.38, 0, 0.12]), (k - 0.6) / 0.4);
    p.armL = [-2.8, -0.3]; p.armR = [-2.8, 0.3]; p.brow = 0.8; void bot;
    return { pos, yaw: k < 0.6 ? yawTo(M1, TREE1) : yawTo([2.75, 0, 1.35], FOX_REST), pitch: k < 0.6 ? 0.1 : 0.9, p, show: true };
  }
  if (t < T.jump) {   // binds the leaves on the fox's leg
    const w = Math.sin(t * 9); p.lean = 0.7; p.headPitch = 0.6; p.armL = [-1.0 + 0.3 * w, 0.3]; p.armR = [-1.0 - 0.3 * w, -0.3]; p.elbowL = -0.8; p.elbowR = -0.8; p.brow = 0.5; p.eyes = 0.9;
    return sit(add(FOX_REST, [0.38, 0, 0.12]), yawTo(add(FOX_REST, [0.38, 0, 0.12]), FOX_REST) + 0.4);
  }
  if (t < T.told) {   // leaps from branch to branch toward the crane
    const legs: [V, V, number, number][] = [[add(FOX_REST, [0.38, 0, 0.12]), M2, 33.6, 34.3], [M2, M3, 34.3, 34.9], [M3, add(CRANE2, [0.55, 0, 0.55]), 34.9, 35.3]];
    const leg = legs.find(([, , a, b]) => t >= a && t < b) ?? legs[2];
    const k = clamp((t - leg[2]) / (leg[3] - leg[2]));
    p.armL = [-2.6, -0.5]; p.armR = [-2.6, 0.5]; p.elbowL = -0.2; p.elbowR = -0.2; p.mouth = 0.3; p.brow = 0.6;
    return { pos: arc(leg[0], leg[1], k, 0.9), yaw: yawTo(leg[0], leg[1]), pitch: 0.4 * Math.sin(k * Math.PI), p, show: true };
  }
  // tells the crane the truth, then follows back
  if (t < T.back) { const g = Math.sin(t * 6); p.armR = [-1.4 + 0.3 * g, -0.2]; p.elbowR = -0.4; p.armL = [-0.9, 0.5]; p.mouth = 0.3 + 0.3 * Math.abs(Math.sin(t * 9)); p.brow = 0.6; p.headPitch = -0.3;
    return sit(add(CRANE2, [0.55, 0, 0.55]), yawTo(add(CRANE2, [0.55, 0, 0.55]), CRANE2)); }
  p.grin = 0.6; p.eyes = 0.8; return sit(MONK_END, yawTo(MONK_END, CRANE_B));
}

// ------------------------------------------------------------------ light and world
const NOON: SkyPreset = { sunElev: 45, sunAz: 140, turbidity: 3, rayleigh: 2.0, exposure: 0.48, env: 0.95 };
const MORN: SkyPreset = { sunElev: 22, sunAz: 110, turbidity: 4, rayleigh: 1.6, exposure: 0.52, env: 0.95 };
const SUNSET: SkyPreset = { sunElev: 4, sunAz: 200, turbidity: 9, rayleigh: 3.2, exposure: 0.6, env: 0.8 };
const presetAt = (m: Mode) => m === "classic" ? NOON : m === "sunset" ? SUNSET : MORN;
const pname = (p: SkyPreset) => p === NOON ? "noon" : p === MORN ? "morn" : "sunset";
const waveBump = () => canvasTex("riverbump", 512, (x, n, r) => {
  const img = x.createImageData(n, n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const u = (i / n) * Math.PI * 2, v = (j / n) * Math.PI * 2;
    const h = 0.5 + 0.18 * Math.sin(u * 3 + Math.sin(v * 2) * 1.5) + 0.14 * Math.sin(v * 5 + u * 2) + 0.08 * Math.sin(u * 11 - v * 7) + 0.05 * (r() - 0.5);
    const c = Math.max(0, Math.min(255, h * 255)); const o = (j * n + i) * 4; img.data[o] = img.data[o + 1] = img.data[o + 2] = c; img.data[o + 3] = 255; }
  x.putImageData(img, 0, 0);
}, [60, 16], false);
let SHADOW_TEX: THREE.Texture | null = null;
const shadowTex = () => { if (SHADOW_TEX) return SHADOW_TEX; const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d")!; const g = x.createRadialGradient(64, 64, 4, 64, 64, 62); g.addColorStop(0, "rgba(0,0,0,0.55)"); g.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = g; x.fillRect(0, 0, 128, 128); SHADOW_TEX = new THREE.CanvasTexture(c); return SHADOW_TEX; };
const Blob: React.FC<{ at: V; s: number; sz?: number; o?: number }> = ({ at, s, sz, o = 0.6 }) => (
  <mesh position={[at[0], 0.008, at[2]]} rotation={[-Math.PI / 2, 0, 0]} scale={[s, sz ?? s, 1]} renderOrder={1}><planeGeometry args={[1, 1]} /><meshBasicMaterial map={shadowTex()} transparent opacity={o} depthWrite={false} /></mesh>
);

const World: React.FC<{ t: number; mode: Mode }> = ({ t, mode }) => {
  const { gl } = useThree();
  gl.shadowMap.enabled = false;
  const preset = presetAt(mode);
  const uni = useMemo(() => ({ uTime: { value: 0 } }), []);
  uni.uTime.value = t;
  const water = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ color: "#1e3a34", roughness: 0.12, metalness: 0.3, bumpMap: waveBump(), bumpScale: 0.5 });
    m.onBeforeCompile = (sh) => { sh.uniforms.uTime = uni.uTime; sh.vertexShader = "uniform float uTime;\n" + sh.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
        float wx = position.x; float wz = -position.y; transformed.z += 0.018 * sin(0.9 * wx + 0.9 * uTime) + 0.012 * sin(1.3 * wz - 0.7 * uTime + 1.3);`); };
    return m;
  }, [uni]);
  const bm = water.bumpMap; if (bm) bm.offset.set(t * 0.006, t * 0.002);
  const ground = useMemo(() => new THREE.MeshStandardMaterial({ map: dirtTex(40, "#7a6c46"), roughness: 1, color: "#ffffff" }), []);
  const mud = useMemo(() => new THREE.MeshStandardMaterial({ map: dirtTex(60, "#5a4e34"), roughness: 0.8, color: "#ffffff" }), []);
  const bark = useMemo(() => new THREE.MeshStandardMaterial({ map: barkTex(1, 3), roughness: 0.95, color: "#ffffff" }), []);
  const rockM = useMemo(() => new THREE.MeshStandardMaterial({ map: mudTex(2, "#8a8478"), roughness: 0.9, color: "#ffffff" }), []);
  const leaves = useLeaves([{ c: [3.1, 3.6, 1.2], r: 1.3, n: 380 }, { c: [-0.9, 3.8, 2.8], r: 1.2, n: 340 }, { c: [-3.4, 3.7, 1.4], r: 1.2, n: 340 }, { c: [6, 3.8, 3], r: 1.5, n: 260 }, { c: [-5.5, 4.2, -13], r: 2.2, n: 260 }, { c: [2.8, 4.8, -14.5], r: 2.6, n: 300 }, { c: [9.5, 4.0, -12.5], r: 2.1, n: 240 }], 95, 0.3);
  const grass = useGrass(1700, 61, (r) => { const x = -8 + r() * 16, z = 0.1 + r() * 8; if (Math.hypot(x - FOX_REST[0], z - FOX_REST[2]) < 0.7) return null; return [x, z]; }, 0.3, "#7a9040");
  const farGrass = useGrass(600, 62, (r) => [-9 + r() * 18, -9.2 - r() * 5], 0.32, "#86983e");
  const sd = sunDir(preset);
  const sway = Math.sin(t * 0.9) * 0.01;
  return (
    <group>
      <SkyEnv preset={preset} name={pname(preset)} />
      <fog attach="fog" args={[mode === "sunset" ? "#d89a80" : "#c8d4d8", 18, 110]} />
      <ambientLight intensity={0.3} />
      <hemisphereLight args={[mode === "sunset" ? "#f0b0a0" : "#c8d8f0", "#4a4a30", 0.7]} />
      <directionalLight position={[sd.x * 20, Math.max(3, sd.y * 20), sd.z * 20]} intensity={mode === "sunset" ? 2.0 : 2.8} color={mode === "sunset" ? "#ff9a66" : "#fff4e6"} />
      <directionalLight position={[2, 4, -12]} intensity={0.8} color="#fff0e0" />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 29.6]} material={ground}><planeGeometry args={[160, 60]} /></mesh>
      <mesh rotation={[-Math.PI / 2 + 0.45, 0, 0]} position={[0, -0.24, -0.85]} material={mud}><planeGeometry args={[160, 1.1]} /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -39.5]} material={ground}><planeGeometry args={[160, 61]} /></mesh>
      <mesh rotation={[-Math.PI / 2 - 0.45, 0, 0]} position={[0, -0.24, -8.55]} material={mud}><planeGeometry args={[160, 1.1]} /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, WY, -4.7]} material={water}><planeGeometry args={[160, 9.6, 220, 40]} /></mesh>
      <primitive object={grass} /><primitive object={farGrass} />
      {Array.from({ length: 40 }, (_, k) => { const r = rng(400 + k); const x = -8 + r() * 16, z = r() < 0.5 ? -0.45 + r() * 0.2 : -9.0 - r() * 0.3; if (Math.abs(x) < 0.9 || Math.abs(x - CRANE2[0]) < 0.7) return null;
        return <group key={"rd" + k} position={[x, -0.05, z]} rotation={[0.08 * Math.sin(t * 1.3 + k), r() * 6, 0.08 * Math.cos(t * 1.1 + k)]}>{[0, 1, 2].map((j) => <mesh key={j} position={[(j - 1) * 0.04, 0.35, 0]} rotation={[0, 0, (j - 1) * 0.15]}><coneGeometry args={[0.012, 0.75 + j * 0.1, 4]} /><meshStandardMaterial color="#6a8238" roughness={0.9} /></mesh>)}</group>; })}
      {/* three trees the monkey uses, each with a branch toward the river */}
      {[[TREE1, M1], [TREE2, M2], [TREE3, M3]].map(([tr, m], k) => <group key={"t" + k}>
        <Branch a={[tr[0], -0.1, tr[2]]} b={[tr[0] + 0.05, 3.4, tr[2]]} r0={0.24} r1={0.14} m={bark} />
        <Branch a={[tr[0], m[1] - 0.15, tr[2]]} b={[m[0] + (m[0] - tr[0]) * 0.8, m[1] + 0.25, m[2] + (m[2] - tr[2]) * 0.8]} r0={0.09} r1={0.045} m={bark} />
      </group>)}
      <mesh position={[6, 1.6, 3]} material={bark}><cylinderGeometry args={[0.2, 0.32, 3.4, 10]} /></mesh>
      {[[-5.5, -13], [2.8, -14.5], [9.5, -12.5]].map(([x, z], k) => <mesh key={"ft" + k} position={[x, 1.6, z]} material={bark}><cylinderGeometry args={[0.2, 0.32, 3.4, 10]} /></mesh>)}
      <group rotation={[sway, 0, sway]}><primitive object={leaves} /></group>
      {/* herb bush near the tree */}
      {Array.from({ length: 6 }, (_, k) => <mesh key={"hb" + k} position={[3.3 + Math.cos(k) * 0.2, 0.15 + (k % 2) * 0.08, 1.8 + Math.sin(k) * 0.2]} scale={[0.18, 0.14, 0.18]}><icosahedronGeometry args={[1, 1]} /><meshStandardMaterial color="#4a8a3a" roughness={0.8} /></mesh>)}
      <mesh position={[-4.6, 0.05, 0.6]} scale={[0.4, 0.2, 0.32]} material={rockM}><dodecahedronGeometry args={[1, 1]} /></mesh>
      {[[-60, -90, 30], [10, -110, 42], [70, -85, 30], [-90, 20, 36], [90, 30, 34]].map(([x, z, r], k) => <mesh key={"hill" + k} position={[x, -r * 0.72, z]} scale={[r * 1.6, r, r]} material={plainMat("#5a6e40", 1)}><sphereGeometry args={[1, 24, 12]} /></mesh>)}
    </group>
  );
};

// ------------------------------------------------------------------ camera
type Cam = { pos: V; target: V; fov: number; roll?: number };
const foxHead = (f: { pos: V; yaw: number; p: FPose }): V => add(f.pos, rotY([0, lerp(0.58, 0.3, f.p.lie), 0.42], f.yaw));
const crocHead = (c: { pos: V; yaw: number }): V => add(c.pos, rotY([0, 0.42 * 0.8, 1.15 * 0.8], c.yaw));
function camAt(t: number, mode: Mode, fox: ReturnType<typeof foxAt>, crane: ReturnType<typeof craneAt>, croc: ReturnType<typeof crocAt>, mk: ReturnType<typeof monkeyAt>): Cam {
  const fh = foxHead(fox), ch = crocHead(croc);
  const mh = add(mk.pos, [0, 0.55, 0]);
  if (mode === "classic") {
    if (t < T.growl) return { pos: [-2.8, 1.4, 1.6], target: [0, 0.75, 0.25], fov: 42 };
    if (t < T.flyC) return { pos: add(fh, [0.55, 0.05, -0.75]), target: add(fh, [0, -0.04, 0]), fov: 34 };
    if (t < T.think) return { pos: [1.8, 1.0, 2.2], target: add(crane.pos, [0, 0.7, 0]), fov: 46 };
    return { pos: [3.4, 1.3, 4.2], target: [0, 0.4, 0.7], fov: 28 };
  }
  if (mode === "sunset") { if (t < T.save) return { pos: [2.5, 0.9, 4.0], target: [2.0, 0.5, 2.2], fov: 44 }; const k = seg(t, T.save, END); return { pos: lerp3([2.4, 1.0, 4.2], [4.0, 4.0, 6.5], k), target: [2.0, 0.4, 2.1], fov: 44 }; }
  if (t < T.rewindEnd) return { pos: [3.4, 1.3, 4.2], target: [0, 0.4, 0.7], fov: 28 };
  if (t < T.croc) { const k = seg(t, T.rewindEnd, T.croc); return { pos: lerp3(add(fh, [0.6, 0.04, -0.8]), add(fh, [0.45, 0.03, -0.6]), k), target: add(fh, [0, -0.02, 0]), fov: 32 }; }
  if (t < 14.6) return { pos: [0.25, 0.62, 1.55], target: [0.05, 0.25, -1.6], fov: 40 };
  if (t < T.wound) return { pos: add(ch, [0.7, 0.18, 0.9]), target: add(ch, [0, -0.02, 0]), fov: 32 };
  if (t < T.spoke) return { pos: add(fh, [0.55, -0.02, -0.6]), target: add(fh, [0, -0.06, 0.0]), fov: 32 };
  if (t < 20.3) return { pos: add(fh, [0.35, 0.04, -0.8]), target: add(fh, [0, -0.03, 0]), fov: 32 };
  if (t < T.flew) return { pos: [0.5, 0.7, 1.6], target: [0, 0.75, -0.3], fov: 40 };
  if (t < T.leg) return { pos: [2.5, 1.0, 1.0], target: [0, 0.7, -0.6], fov: 54 };
  if (t < T.free) return { pos: [1.4, 0.75, 0.6], target: [0.02, 0.22, 0.3], fov: 44, roll: 0.05 * Math.sin(t * 9) };
  if (t < T.monkey) return { pos: [3.4, 0.8, 0.0], target: add(fox.pos, [0, 0.3, 0]), fov: 46 };
  if (t < T.down) return { pos: add(mh, rotY([0.15, 0.05, 1.0], mk.yaw)), target: mh, fov: 34 };
  if (t < T.jump) return { pos: [3.2, 1.2, 3.9], target: [2.4, 0.5, 1.8], fov: 46 };
  if (t < T.told) return { pos: [-1.6, 1.7, -1.4], target: add(mk.pos, [0, 0.3, 0]), fov: 54 };
  if (t < T.back) return { pos: [-4.7, 0.85, 1.5], target: [-3.75, 0.55, 0.2], fov: 42 };
  if (t < T.thanks) return { pos: [0.0, 1.6, 5.4], target: add(crane.pos, [0, 0.6, 0]), fov: 50 };
  return { pos: [2.6, 0.75, 3.9], target: [1.85, 0.5, 2.25], fov: 40 };
}
const CameraRig: React.FC<{ cam: Cam }> = ({ cam }) => {
  const { camera } = useThree(); const c = camera as THREE.PerspectiveCamera;
  c.position.set(...cam.pos); c.fov = cam.fov; c.near = 0.02; c.far = 2000; c.up.set(Math.sin(cam.roll ?? 0), Math.cos(cam.roll ?? 0), 0); c.lookAt(new THREE.Vector3(...cam.target)); c.updateProjectionMatrix();
  return null;
};

const Scene: React.FC<{ t: number }> = ({ t }) => {
  const mode = modeAt(t);
  const st = t >= T.saw && t < T.rewindEnd ? Math.max(0.5, T.rewindEnd - (t - T.saw) * 9) : t;
  const fm: Mode = t >= T.saw && t < T.rewindEnd ? "classic" : mode;
  const fox = foxAt(st, fm), crane = craneAt(st, fm), croc = crocAt(st, fm), mk = monkeyAt(st, fm);
  const cam = camAt(t, mode, fox, crane, croc, mk);
  const splash = mode === "story" && t > 23.1 && t < 24.4 ? (t - 23.1) / 1.3 : -1;
  return (
    <>
      <CameraRig cam={cam} />
      <World t={t} mode={mode} />
      <group position={fox.pos} rotation={[0, fox.yaw, 0]}><Fox p={fox.p} /></group>
      <Blob at={fox.pos} s={0.4} sz={0.7} />
      <group position={crane.pos} rotation={[0, crane.yaw, 0]}><Crane p={crane.p} />{crane.bone ? <group position={[0, 0.66, 0.66]} rotation={[0.9, 0, 0.3]}><Bone /></group> : null}</group>
      {crane.pos[1] < 0.2 ? <Blob at={crane.pos} s={0.4} /> : null}
      {croc.show ? <group position={croc.pos} rotation={[0, croc.yaw, 0]} scale={0.8}><Croc p={croc.p} /></group> : null}
      {mk.show ? <group position={mk.pos} rotation={[0, mk.yaw, 0]}><group rotation={[mk.pitch, 0, 0]} scale={1.25}><Monkey look={BONNET} p={mk.p} /></group></group> : null}
      {mk.show && mk.pos[1] < 0.2 ? <Blob at={mk.pos} s={0.4} /> : null}
      {splash >= 0 ? Array.from({ length: 12 }, (_, k) => { const a = k * 0.52; const u = splash; return <mesh key={"sp" + k} position={[Math.cos(a) * 0.3 * u, WY + Math.sin(u * Math.PI) * 0.35 * (0.6 + (k % 3) * 0.2), -0.45 + Math.sin(a) * 0.2 * u]} scale={0.02}><sphereGeometry args={[1, 6, 4]} /><meshBasicMaterial color="#e8f4f8" transparent opacity={0.85 * (1 - u)} /></mesh>; }) : null}
      {croc.show ? [0, 1, 2].map((k) => { const a = (t * 0.8 + k / 3) % 1; const hp = crocHead(croc); return <mesh key={"rp" + k} position={[hp[0], WY + 0.02, hp[2] - 0.1]} rotation={[-Math.PI / 2, 0, 0]} scale={0.15 + a * 0.9}><ringGeometry args={[0.92, 1, 40]} /><meshBasicMaterial color="#e8f0f0" transparent opacity={0.4 * (1 - a)} depthWrite={false} /></mesh>; }) : null}
    </>
  );
};

// ------------------------------------------------------------------ overlays
const CUTS = [T.growl, T.flyC, T.think, 14.6, T.wound, T.spoke, 20.3, T.flew, T.leg, T.free, T.monkey, T.down, T.jump, T.told, T.back, T.thanks, T.save];
export const Bagula3D: React.FC = () => {
  const frame = useCurrentFrame(); const t = frame / FPS; const mode = modeAt(t);
  const sub = SUBS.find(([x, y]) => t >= x && t < y);
  const old = mode === "classic";
  const rewinding = t >= T.saw && t < T.rewindEnd;
  const flick = old ? 0.94 + 0.06 * Math.sin(frame * 2.7) * Math.sin(frame * 1.3) : 1;
  const filter = old ? `sepia(0.6) saturate(0.7) contrast(1.12) brightness(${flick})` : "saturate(1.06) contrast(1.05)";
  let dip = 0; for (const c of CUTS) dip = Math.max(dip, 1 - Math.abs(t - c) / 0.08);
  const whiteFlash = Math.max(0, 1 - Math.abs(t - T.rewindEnd) / 0.12, 1 - Math.abs(t - T.three) / 0.15);
  const snap = t > 23.1 && t < 23.4 ? 1 - (t - 23.1) / 0.3 : 0;
  const fade = Math.min(clamp(t / 0.4), clamp((END - t) / 1.4));
  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <AbsoluteFill style={{ filter, transform: old ? `translate(${(Math.sin(frame * 7.1) * 2) | 0}px, ${(Math.sin(frame * 3.3) * 2) | 0}px)` : rewinding ? `translateX(${(Math.sin(frame * 11) * 8) | 0}px)` : snap > 0 ? `translate(${(Math.sin(frame * 13) * 14 * snap) | 0}px, ${(Math.sin(frame * 17) * 10 * snap) | 0}px)` : "none" }}>
        <ThreeCanvas width={1080} height={1920} camera={{ fov: 40, position: [0, 2, 6] }}><Scene t={t} /></ThreeCanvas>
      </AbsoluteFill>
      {old ? <><AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(0,0,0,0) 40%, rgba(30,18,8,0.7) 100%)" }} />{Array.from({ length: 3 }, (_, k) => { const r = rng(frame * 7 + k); return r() < 0.5 ? <div key={k} style={{ position: "absolute", left: r() * 1080, top: 0, width: 2, height: 1920, background: "rgba(40,30,20,0.35)" }} /> : null; })}</> : null}
      {rewinding ? <div style={{ position: "absolute", top: 140, left: 80, fontSize: 70, color: "rgba(255,255,255,0.9)", fontFamily: "sans-serif", fontWeight: 900, letterSpacing: -8 }}>◀◀</div> : null}
      {mode === "story" && t > 12.2 && t < 16.3 ? <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(0,0,0,0) 50%, rgba(40,0,0,0.45) 100%)" }} /> : null}
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(0,0,0,0) 58%, rgba(0,0,0,0.4) 100%)" }} />
      {sub ? <div style={{ position: "absolute", top: 1300, left: 60, right: 60, textAlign: "center", fontFamily: "'Noto Serif Devanagari', serif", fontWeight: 700, fontSize: 54, lineHeight: 1.4, color: "#faf6ee", WebkitTextStroke: "3px #0c0e18", paintOrder: "stroke fill", textShadow: "0 4px 14px rgba(0,0,0,0.75)" }}>{sub[2]}</div> : null}
      <AbsoluteFill style={{ backgroundColor: "#fff", opacity: Math.max(whiteFlash * 0.85, snap * 0.5) }} />
      <AbsoluteFill style={{ backgroundColor: "#000", opacity: Math.max(1 - fade, dip * 0.35) }} />
    </AbsoluteFill>
  );
};
