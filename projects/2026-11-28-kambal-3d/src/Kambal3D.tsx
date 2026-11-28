import * as THREE from "three";
import { useMemo } from "react";
import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { HLook, HPose, Human, SkyEnv, SkyPreset, basicMat, clamp, clothMat, dirtTex, hRest, lerp, mat, mudTex, nightSkyMat, plainMat, rng, seg, sunDir, woodTex } from "./Real";

// "बहुत कड़ाके की ठंड थी…" (ReelAudio-87676): the beggar who waited all night for a blanket.
export const DURATION = 2520; // 84 s (narration ends 82.4 s)
const FPS = 30;
const END = DURATION / FPS;
type V = [number, number, number];

const SUBS: [number, number, string][] = [
  [0.0, 1.5, "बहुत कड़ाके की ठंड थी।"],
  [1.5, 5.48, "एक गरीब भिखारी सड़क के किनारे फुटपाथ पर बैठा था।"],
  [5.5, 7.9, "सुबह से शाम हो गई,"],
  [8.0, 10.66, "लेकिन उसे एक भी रुपया या खाना नहीं मिला।"],
  [10.68, 13.66, "शाम के समय एक लड़का अपने घर लौट रहा था।"],
  [13.68, 16.42, "उसकी नजर उस भिखारी पर पड़ी।"],
  [16.44, 19.5, "भिखारी को ठंड से कांपते देखकर लड़के ने कहा,"],
  [19.52, 22.88, "\"तुम यहीं रुको, मैं तुम्हारे लिए एक कंबल लेकर आता हूँ।\""],
  [22.9, 26.36, "इतना कहकर लड़का अपने घर के अंदर चला गया।"],
  [26.38, 29.78, "भिखारी वहीं बैठकर उसका इंतजार करने लगा।"],
  [29.8, 33.84, "उसे भरोसा था कि लड़का वापस आएगा और उसे कंबल देगा।"],
  [33.86, 37.44, "लेकिन घर के अंदर अपने काम में व्यस्त होते-होते"],
  [37.46, 39.66, "लड़का कंबल देने की बात भूल गया।"],
  [39.68, 43.54, "उधर पूरी रात भिखारी उसी जगह बैठा रहा।"],
  [43.56, 46.32, "उसे उम्मीद थी कि लड़का आएगा।"],
  [46.34, 48.82, "सुबह लड़के को अचानक याद आया,"],
  [48.84, 51.22, "\"मुझे तो उस भिखारी को कंबल देना था।\""],
  [51.24, 52.82, "वह तुरंत बाहर आया,"],
  [52.84, 55.74, "लेकिन तब तक बहुत देर हो चुकी थी।"],
  [55.76, 58.32, "वह भिखारी ठंड से मर चुका था।"],
  [58.34, 61.9, "लेकिन उसकी मौत सिर्फ ठंड की वजह से नहीं हुई थी।"],
  [61.92, 65.76, "वह उस उम्मीद के सहारे पूरी रात वहीं बैठा रहा,"],
  [65.78, 70.18, "क्योंकि उसे विश्वास था कि कोई उसके लिए कंबल लेकर जरूर आएगा।"],
  [70.2, 74.52, "कभी-कभी किसी को उम्मीद देकर उसे इंतजार में मत छोड़ना,"],
  [74.54, 77.9, "क्योंकि तुम्हारे लिए वह सिर्फ एक वादा हो सकता है,"],
  [77.92, 82.6, "लेकिन किसी के लिए वही उसकी आखिरी उम्मीद हो सकती है।"],
];
const T = { sits: 1.5, face: 3.6, lapse: 5.5, bowl: 8.0, boy: 10.68, sees: 13.68, shiver: 16.44, says: 19.52, goes: 22.9, waits: 26.38, trust: 29.8,
  inside: 33.86, forgot: 37.46, night: 39.68, hope: 43.56, morning: 46.34, remember: 48.84, out: 51.24, late: 52.84, dead: 55.76, notCold: 58.34, hopeRe: 64.0,
  moral: 70.2, promise: 74.54, last: 77.92 };

// ------------------------------------------------------------------ the people (new faces)
const BEGGAR: HLook = { skin: "#6e4a34", hair: "#d0ccc4", hairStyle: "short", top: "#8a7a60", topStyle: "kurta", bottom: "#9a8a70", bottomStyle: "dhoti", pallu: "#6a5a4a", stubble: "#c8c4bc", moustache: "#d0ccc4", worn: 1 };
const BOY_EVE: HLook = { skin: "#a06a48", hair: "#141010", hairStyle: "kid", top: "#2a3a5a", topStyle: "shirt", bottom: "#5a5a62", bottomStyle: "pants", pallu: "#c83a3a", chappal: "plain" };
const BOY_HOME: HLook = { skin: "#a06a48", hair: "#141010", hairStyle: "kid", top: "#6a8aa0", topStyle: "shirt", bottom: "#3a4a6a", bottomStyle: "pants", chappal: "plain" };
const P1: HLook = { skin: "#8a5a3c", hair: "#1a1612", hairStyle: "short", top: "#4a4a50", topStyle: "shirt", bottom: "#2a2a30", bottomStyle: "pants", pallu: "#7a6a5a", chappal: "plain" };
const P2: HLook = { skin: "#9a6a48", hair: "#151010", hairStyle: "bun", top: "#7a2a3a", topStyle: "blouse", bottom: "#5a3a6a", bottomStyle: "saree", pallu: "#3a2a4a", chappal: "plain" };
const S_BEG = 0.92, S_BOY = 0.82;

// ------------------------------------------------------------------ places
const FOOT = 0.12;                       // footpath height
const BEG: V = [0.3, FOOT, 0.45];
const BOWL: V = [0.35, FOOT, 1.0];
const GATE: V = [3.5, FOOT, 0.55];
const DOOR: V = [3.5, 0, -1.0];
const STOP: V = [-0.6, FOOT, 1.4];
const LAMP: V = [-1.3, FOOT, 1.85];
const CHAIR: V = [0.9, 0, 0.2];          // interior
const yawTo = (a: V, b: V) => Math.atan2(b[0] - a[0], b[2] - a[2]);
const lerp3 = (a: V, b: V, k: number): V => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const along = (pts: V[], k: number): { pos: V; yaw: number } => {
  const n = pts.length - 1; const x = clamp(k) * n; const i = Math.min(n - 1, Math.floor(x)); const u = x - i;
  return { pos: lerp3(pts[i], pts[i + 1], u), yaw: yawTo(pts[i], pts[i + 1]) };
};

type Mode = "street" | "room" | "memory";
const modeAt = (t: number): Mode => (t >= T.inside && t < T.night) || (t >= T.morning && t < T.out) ? "room" : t >= T.notCold && t < T.moral ? "memory" : "street";
const storyTime = (t: number) => t >= T.notCold && t < T.hopeRe ? 27.0 + (t - T.notCold) * 0.9 : t >= T.hopeRe && t < T.moral ? 40.0 + (t - T.hopeRe) * 0.9 : t;

// ------------------------------------------------------------------ who does what
type Act = { look: HLook; pos: V; yaw: number; p: HPose; s: number; lying?: boolean };
const hug = (p: HPose, t: number, k = 1) => { p.sit = 1; p.spine = 0.38 + 0.03 * Math.sin(t * 31) * k; p.armL = [-1.0, 0.28]; p.armR = [-1.0, -0.28]; p.elbowL = 0.95; p.elbowR = 0.95; p.headRoll = 0.025 * Math.sin(t * 27) * k; };
function beggarAt(t: number, st: number): Act {
  const p = hRest(); hug(p, st);
  p.brow = 1; p.eyes = 0.6; p.smile = -0.45; p.headPitch = 0.15;
  if (st >= T.late) { p.spine = 0.68; p.headPitch = 0.62; p.headRoll = 0.3; p.eyes = 0; p.brow = 0.2; p.smile = -0.2; p.armL = [-0.7, 0.25]; p.armR = [-0.6, -0.2]; p.elbowL = 0.5; p.elbowR = 0.4; }
  else if (st >= T.night) { hug(p, st, 1.8); p.headYaw = 0.75; p.headPitch = -0.05; p.eyes = lerp(0.65, 0.18, seg(st, 42, 46)); p.smile = -0.2; }
  else if (st >= T.waits) { p.headYaw = 0.9; p.headPitch = -0.08; p.eyes = 0.95; p.brow = 0.35; p.smile = 0.35; }
  else if (st >= T.shiver && st < T.goes) { p.headPitch = -0.15; p.eyes = 0.9; p.brow = 0.6; if (st > T.says) { p.eyes = 1.05; p.smile = 0.15; p.headYaw = st > 21.6 ? 0.6 : -0.3; } else p.headYaw = -0.35; }
  else if (st >= T.goes) { p.headYaw = 0.75; p.smile = 0.25; p.eyes = 0.95; }
  else if (st >= T.bowl && st < T.boy) { p.headPitch = 0.4; p.eyes = 0.5; }
  return { look: BEGGAR, pos: BEG, yaw: 0, p, s: S_BEG };
}
function boyAt(t: number, st: number, mode: Mode): Act | null {
  const p = hRest();
  if (mode === "room") {
    if (t < T.forgot) { p.sit = 1; p.spine = 0.15; p.armR = [-1.3, -0.2]; p.elbowR = -1.2; p.armL = [-0.9, 0.2]; p.elbowL = -0.6; p.headPitch = 0.35; p.smile = 0.8 * Math.max(0, Math.sin(t * 1.3)) + 0.2; p.mouth = 0.25 * Math.max(0, Math.sin(t * 7)); p.eyes = 0.8;
      p.handR = <mesh material={plainMat("#111", 0.3, 0.4)} position={[0, -0.02, 0.05]} rotation={[1.1, 0, 0]}><boxGeometry args={[0.07, 0.14, 0.01]} /></mesh>;
      return { look: BOY_HOME, pos: [-0.75, 0.48 - 0.2 * S_BOY, 0.15], yaw: 0.25, p, s: S_BOY }; }
    if (t < T.night) { p.eyes = 0; p.smile = 0.2; p.armL = [-0.3, 0.1]; p.armR = [-0.3, -0.1]; return { look: BOY_HOME, pos: [-0.85, 0.74, 0.25], yaw: 0, p, s: S_BOY, lying: true }; }
    if (t < T.remember) { const k = seg(t, 46.9, 47.2); p.eyes = lerp(0, 1.15, k); p.brow = k; p.mouth = 0.3 * k; p.armL = [-0.3, 0.1]; p.armR = [-0.3, -0.1]; return { look: BOY_HOME, pos: [-0.85, 0.74, 0.25], yaw: 0, p, s: S_BOY, lying: true }; }
    const k = seg(t, T.remember, 49.6); p.spine = 0.4 * (1 - k); p.armL = [-0.8, 0.4]; p.armR = [-0.8, -0.4]; p.elbowL = -1.2; p.elbowR = -1.2; p.brow = 1; p.eyes = 1.1; p.mouth = 0.25 + 0.25 * Math.abs(Math.sin(t * 9));
    return { look: BOY_HOME, pos: add(CHAIR, [0, 0, 0.55]), yaw: Math.PI, p, s: S_BOY };
  }
  if (st < T.boy || (st >= T.inside && st < T.out)) return null;
  if (st < T.sees) { const k = seg(st, T.boy, T.sees - 0.2); p.walk = k < 1 ? 1 : 0; p.phase = st * 6.5; p.armL = [-0.2, 0.1]; p.elbowL = -1.4; return { look: BOY_EVE, pos: lerp3([-6, FOOT, 1.3], STOP, k), yaw: Math.PI / 2, p, s: S_BOY }; }
  if (st < T.says) { p.headYaw = st < 14.5 ? 0.3 : 0; p.brow = 0.7; p.smile = -0.3; const turn = seg(st, 14.2, 14.8); return { look: BOY_EVE, pos: STOP, yaw: lerp(Math.PI / 2, yawTo(STOP, BEG) + 0.3, turn), p, s: S_BOY }; }
  if (st < T.goes) { p.mouth = 0.2 + 0.25 * Math.abs(Math.sin(st * 9)); p.smile = 0.3; p.brow = 0.5; if (st > 21.2) { p.armR = [-1.3, -1.1]; p.elbowR = -0.1; } else { p.armL = [-0.9, 0.5]; p.elbowL = -0.6; }
    return { look: BOY_EVE, pos: STOP, yaw: yawTo(STOP, BEG) + 0.3, p, s: S_BOY }; }
  if (st < T.inside) { const k = seg(st, T.goes, 26.0); if (k >= 1) return null; const r = along([STOP, GATE, [3.5, 0, -0.4], DOOR], k); p.walk = 1; p.phase = st * 7; return { look: BOY_EVE, pos: r.pos, yaw: r.yaw, p, s: S_BOY }; }
  // morning: runs out with the blanket, stops, drops it, kneels and covers him
  const blanket = <mesh material={clothMat("#4a5a7a", 0.2)} position={[0, -0.02, 0.12]} castShadow><boxGeometry args={[0.42, 0.14, 0.3]} /></mesh>;
  const NEAR: V = [1.05, FOOT, 0.95];
  if (st < T.late) { const k = seg(st, T.out, T.late); const r = along([DOOR, [3.5, 0, -0.4], GATE, NEAR], k); p.walk = 1; p.phase = st * 11; p.spine = 0.2; p.armL = [-0.8, 0.4]; p.armR = [-0.8, -0.4]; p.elbowL = -1.2; p.elbowR = -1.2; p.handR = blanket; p.mouth = 0.3; return { look: BOY_HOME, pos: r.pos, yaw: r.yaw, p, s: S_BOY }; }
  const face = yawTo(NEAR, BEG);
  if (st < T.moral) { const drop = st > 56.4; p.armL = [drop ? -0.2 : -0.8, 0.4]; p.armR = [drop ? -0.2 : -0.8, -0.4]; p.elbowL = drop ? -0.2 : -1.2; p.elbowR = p.elbowL; p.handR = drop ? null : blanket; p.brow = 1; p.eyes = 1.15; p.mouth = 0.45; p.smile = -0.6; p.tear = seg(st, 57, 58.5); return { look: BOY_HOME, pos: NEAR, yaw: face, p, s: S_BOY }; }
  const k = seg(st, T.moral, 71.4); p.sit = 0.55 * k; p.spine = 0.35 * k; p.armL = [-1.1, 0.3]; p.armR = [-1.1, -0.3]; p.elbowL = -0.4; p.elbowR = -0.4; p.brow = 1; p.eyes = 0.6; p.smile = -0.7; p.tear = 1; p.mouth = 0.15 * Math.abs(Math.sin(st * 4));
  if (st > 74) { p.armL = [-0.6, 0.2]; p.armR = [-0.6, -0.2]; p.elbowL = -0.9; p.elbowR = -0.9; p.headPitch = 0.3; }
  return { look: BOY_HOME, pos: lerp3(NEAR, [0.85, FOOT, 0.95], k), yaw: face, p, s: S_BOY };
}
function passersAt(st: number): Act[] {
  if (st < T.lapse || st >= T.bowl) return [];
  return [[P1, -7, 7, 1.55, 0], [P2, 7, -7, 1.75, 0.4]].map(([look, a, b, z, d]) => {
    const p = hRest(); p.walk = 1; p.phase = st * 14; const k = clamp((st - T.lapse - (d as number)) / 2.2);
    return { look: look as HLook, pos: [lerp(a as number, b as number, k), FOOT, z as number] as V, yaw: (b as number) > (a as number) ? Math.PI / 2 : -Math.PI / 2, p, s: 0.95 };
  });
}

// ------------------------------------------------------------------ light
const DAWNFOG: SkyPreset = { sunElev: 4, sunAz: 120, turbidity: 12, rayleigh: 1.0, exposure: 0.55, env: 0.7 };
const DAY: SkyPreset = { sunElev: 32, sunAz: 160, turbidity: 6, rayleigh: 1.5, exposure: 0.5, env: 0.85 };
const EVE: SkyPreset = { sunElev: 3, sunAz: 260, turbidity: 10, rayleigh: 2.8, exposure: 0.75, env: 0.6 };
type L = SkyPreset | "night";
const lightAt = (st: number): L => st < 6.3 ? DAWNFOG : st < 7.1 ? DAY : st < T.trust ? EVE : st < T.out ? "night" : DAWNFOG;
const pname = (p: SkyPreset) => p === DAWNFOG ? "dawnfog" : p === DAY ? "day" : "eve";
const isColdOut = (st: number) => true;

// breath: little puffs that rise and fade
const Breath: React.FC<{ at: V; yaw: number; t: number; seed: number; strong?: boolean }> = ({ at, yaw, t, seed, strong }) => (
  <group>{Array.from({ length: 4 }, (_, k) => { const ph = ((t + seed) / 1.7 + k * 0.08) % 1; if (ph > 0.6) return null; const u = ph / 0.6;
    const f = 0.1 + u * 0.28; return <mesh key={k} position={[at[0] + Math.sin(yaw) * f + k * 0.01, at[1] - 0.04 + u * 0.12, at[2] + Math.cos(yaw) * f]} scale={0.025 + u * 0.07}><sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color="#f4f6f8" transparent opacity={(strong ? 0.4 : 0.28) * (1 - u)} depthWrite={false} /></mesh>; })}</group>
);

// ------------------------------------------------------------------ the street
const Street: React.FC<{ t: number; st: number }> = ({ t, st }) => {
  const { scene, gl } = useThree();
  const Lt = lightAt(st); const night = Lt === "night"; const preset = night ? DAY : (Lt as SkyPreset);
  const road = useMemo(() => new THREE.MeshStandardMaterial({ map: dirtTex(30, "#3e3e42"), roughness: 0.9, color: "#ffffff" }), []);
  const path = useMemo(() => new THREE.MeshStandardMaterial({ map: dirtTex(24, "#8a8478"), roughness: 0.95, color: "#ffffff" }), []);
  const wall = useMemo(() => new THREE.MeshStandardMaterial({ map: mudTex(3, "#b8ac98"), roughness: 1 }), []);
  const houseM = useMemo(() => new THREE.MeshStandardMaterial({ map: mudTex(2, "#d8c4a0"), roughness: 1 }), []);
  const house2 = useMemo(() => new THREE.MeshStandardMaterial({ map: mudTex(2, "#a8b8b0"), roughness: 1 }), []);
  const nightSky = useMemo(() => nightSkyMat(), []);
  const light = useMemo(() => { const l = new THREE.DirectionalLight(); l.castShadow = true; l.shadow.mapSize.set(2048, 2048); const c = l.shadow.camera; c.left = -8; c.right = 8; c.top = 8; c.bottom = -8; c.near = 1; c.far = 80; l.shadow.bias = -0.0004; l.shadow.normalBias = 0.02; return l; }, []);
  const sd = night ? new THREE.Vector3(0.3, 0.8, 0.5).normalize() : sunDir(preset);
  light.position.set(1 + sd.x * 30, sd.y * 30, sd.z * 30); light.target.position.set(1, 0, 0); light.target.updateMatrixWorld();
  light.intensity = night ? 0.9 : Lt === DAWNFOG ? 1.3 : Lt === EVE ? 2.2 : 2.8; light.color.set(night ? "#8aa0d8" : Lt === DAWNFOG ? "#d8dce8" : Lt === EVE ? "#ff9a60" : "#fff4e6");
  if (night) { scene.environment = null; gl.toneMappingExposure = 1.15; }
  const windowLit = st >= 24 && st < 41.2;
  const lampOn = st >= 9.5 && st < 79.5 && !(st > 79 && Math.sin(t * 60) > 0);
  const fogC = night ? "#141a2a" : Lt === DAWNFOG ? "#c8ced6" : Lt === EVE ? "#b88a78" : "#c8ccd0";
  return (
    <group>
      {night ? (<><mesh material={nightSky} scale={500}><sphereGeometry args={[1, 32, 16]} /></mesh><ambientLight intensity={0.7} color="#6a7aaa" /><hemisphereLight args={["#5a6a9a", "#20180c", 0.5]} /></>)
        : (<><SkyEnv preset={preset} name={pname(preset)} /><hemisphereLight args={[Lt === EVE ? "#c87a6a" : "#c0c8d8", "#4a4038", 0.55]} /></>)}
      <fog attach="fog" args={[fogC, Lt === DAWNFOG ? 4 : night ? 6 : 10, Lt === DAWNFOG ? 26 : night ? 34 : 60]} />
      <primitive object={light} /><primitive object={light.target} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 4]} material={road} receiveShadow><planeGeometry args={[200, 4]} /></mesh>
      <mesh position={[0, FOOT / 2, 1.0]} material={path} receiveShadow castShadow><boxGeometry args={[200, FOOT, 2.0]} /></mesh>
      <mesh position={[0, 0.07, 2.02]} material={plainMat("#c8c4bc", 0.9)} castShadow><boxGeometry args={[200, 0.16, 0.08]} /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, -10]} material={path} receiveShadow><planeGeometry args={[200, 20]} /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.005, 16]} material={path} receiveShadow><planeGeometry args={[200, 20]} /></mesh>
      <mesh position={[-4.5, 0.7, -0.15]} material={wall} castShadow receiveShadow><boxGeometry args={[15.0, 1.4, 0.2]} /></mesh>
      <mesh position={[8.0, 0.7, -0.15]} material={wall} castShadow receiveShadow><boxGeometry args={[8.0, 1.4, 0.2]} /></mesh>
      {/* the boy's house, with its door and window */}
      <mesh position={[3.5, 1.6, -3.2]} material={houseM} castShadow receiveShadow><boxGeometry args={[5, 3.2, 4]} /></mesh>
      <mesh position={[3.5, 3.3, -3.2]} material={plainMat("#7a5a4a", 0.9)} castShadow><boxGeometry args={[5.3, 0.2, 4.3]} /></mesh>
      <mesh position={[3.5, 1.0, -1.19]} material={mat("door", () => new THREE.MeshStandardMaterial({ map: woodTex(), color: "#8a5a3a", roughness: 0.8 }))}><boxGeometry args={[1.0, 2.0, 0.04]} /></mesh>
      <mesh position={[1.9, 1.75, -1.19]} material={basicMat(windowLit ? "#f0b860" : night ? "#10141c" : "#4a5a6a")}><planeGeometry args={[1.0, 0.8]} /></mesh>
      {windowLit ? <pointLight position={[1.9, 1.7, -0.6]} intensity={1.6} distance={5} decay={1.6} color="#ffb060" /> : null}
      {[[-3.6, house2, 3.0], [10.0, houseM, 3.6], [-10, houseM, 2.8]].map(([x, m, h], k) => <mesh key={"h" + k} position={[x as number, (h as number) / 2, -3.4]} material={m as THREE.Material} castShadow receiveShadow><boxGeometry args={[5.2, h as number, 4]} /></mesh>)}
      {[-14, -6, 2, 10, 18].map((x, k) => <mesh key={"far" + k} position={[x, 3, 12]} material={plainMat(night ? "#141820" : "#6a6e74", 1)}><boxGeometry args={[6, 6 + (k % 3), 3]} /></mesh>)}
      {/* street lamp */}
      <mesh position={[LAMP[0], 2.2, LAMP[2]]} material={plainMat("#3a3e44", 0.5, 0.6)} castShadow><cylinderGeometry args={[0.06, 0.08, 4.4, 10]} /></mesh>
      <mesh position={[LAMP[0] + 0.4, 4.35, LAMP[2]]} material={plainMat("#3a3e44", 0.5, 0.6)}><boxGeometry args={[0.9, 0.08, 0.12]} /></mesh>
      <mesh position={[LAMP[0] + 0.75, 4.28, LAMP[2]]}><boxGeometry args={[0.3, 0.06, 0.18]} /><meshBasicMaterial color={lampOn ? "#ffc070" : "#4a4a44"} /></mesh>
      {lampOn ? <pointLight position={[LAMP[0] + 0.75, 4.1, LAMP[2]]} intensity={night ? 9 : 4} distance={12} decay={1.6} color="#ffaa50" castShadow={night} /> : null}
      {lampOn && night ? <mesh position={[LAMP[0] + 0.75, 2.2, LAMP[2]]}><coneGeometry args={[1.8, 3.8, 24, 1, true]} /><meshBasicMaterial color="#ffb060" transparent opacity={0.05} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} /></mesh> : null}
      {/* the empty steel bowl */}
      <group position={BOWL}><mesh material={plainMat("#c8ccd0", 0.25, 0.9)} position={[0, 0.04, 0]} castShadow><sphereGeometry args={[0.1, 18, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} /></mesh></group>
      {/* drifting fog sheets near the ground */}
      {Array.from({ length: 8 }, (_, k) => { const r = rng(50 + k); const x = -6 + ((r() * 12 + t * 0.15 * (0.5 + r())) % 12); return <mesh key={"fg" + k} position={[x, 0.4 + r() * 0.8, -1 + r() * 6]} rotation={[0, r() * 3, 0]}><planeGeometry args={[3 + r() * 3, 1.2]} /><meshBasicMaterial color={night ? "#5a6a8a" : "#e8ecf0"} transparent opacity={night ? 0.05 : 0.09} depthWrite={false} side={THREE.DoubleSide} /></mesh>; })}
      {void isColdOut}
    </group>
  );
};

// ------------------------------------------------------------------ the boy's room
const Room: React.FC<{ t: number }> = ({ t }) => {
  const { scene, gl } = useThree();
  scene.environment = null; gl.toneMappingExposure = 1.05;
  const morning = t >= T.morning;
  const walls = useMemo(() => new THREE.MeshStandardMaterial({ map: mudTex(2, "#e0c8a0"), roughness: 1, side: THREE.BackSide }), []);
  const floor = useMemo(() => new THREE.MeshStandardMaterial({ map: woodTex(), color: "#b08860", roughness: 0.8 }), []);
  const wood = mat("rwood", () => new THREE.MeshStandardMaterial({ map: woodTex(), color: "#7a5236", roughness: 0.7 }));
  const lampOn = !morning && t < T.forgot + 1.2;
  const folded = t < T.remember + 0.6;
  return (
    <group>
      <ambientLight intensity={morning ? 0.9 : 0.55} color={morning ? "#d8e0ec" : "#8a7a9a"} />
      {!morning ? <directionalLight position={[0.3, 2.2, -3]} intensity={0.9} color="#8aa0e0" /> : null}
      <hemisphereLight args={[morning ? "#e8eef8" : "#4a4a6a", "#3a2a1a", 0.4]} />
      {morning ? <directionalLight position={[0.5, 2.5, -3]} intensity={1.6} color="#e8eef8" castShadow /> : null}
      <mesh position={[0, 1.5, -0.3]} material={walls} receiveShadow><boxGeometry args={[4.4, 3, 4.4]} /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.001, -0.3]} material={floor} receiveShadow><planeGeometry args={[4.4, 4.4]} /></mesh>
      <mesh position={[0.2, 1.7, -2.48]} material={basicMat(morning ? "#e8eef4" : "#0e1424")}><planeGeometry args={[1.1, 1.0]} /></mesh>
      {/* bed */}
      <mesh position={[-0.85, 0.25, -0.3]} material={wood} castShadow receiveShadow><boxGeometry args={[1.1, 0.5, 2.1]} /></mesh>
      <mesh position={[-0.85, 0.55, -0.3]} material={clothMat("#ece6dc", 0)} castShadow receiveShadow><boxGeometry args={[1.0, 0.12, 2.0]} /></mesh>
      <mesh position={[-0.85, 0.66, -1.1]} material={clothMat("#f4f0e8", 0)} castShadow><boxGeometry args={[0.6, 0.1, 0.35]} /></mesh>
      {t >= T.forgot && t < T.remember ? <mesh position={[-0.85, 0.7, 0.05]} material={clothMat("#a83a3a", 0)} castShadow receiveShadow><boxGeometry args={[1.05, 0.12, 1.3]} /></mesh> : null}
      {/* chair with the folded blanket meant for the beggar */}
      <group position={CHAIR}>
        <mesh material={wood} position={[0, 0.45, 0]} castShadow><boxGeometry args={[0.5, 0.05, 0.5]} /></mesh>
        <mesh material={wood} position={[0, 0.85, -0.23]} castShadow><boxGeometry args={[0.5, 0.75, 0.05]} /></mesh>
        {[[-0.22, -0.22], [0.22, -0.22], [-0.22, 0.22], [0.22, 0.22]].map(([x, z], k) => <mesh key={k} material={wood} position={[x, 0.22, z]} castShadow><cylinderGeometry args={[0.025, 0.025, 0.45, 6]} /></mesh>)}
        {folded ? <mesh material={clothMat("#4a5a7a", 0.2)} position={[0, 0.54, 0.02]} castShadow><boxGeometry args={[0.42, 0.14, 0.32]} /></mesh> : null}
      </group>
      {/* desk, lamp */}
      <mesh position={[1.4, 0.38, -1.6]} material={wood} castShadow receiveShadow><boxGeometry args={[1.1, 0.76, 0.6]} /></mesh>
      <mesh position={[1.6, 0.95, -1.7]}><coneGeometry args={[0.12, 0.16, 16, 1, true]} /><meshStandardMaterial color="#e8d8a0" emissive={lampOn ? "#ffb050" : "#000"} emissiveIntensity={1} side={THREE.DoubleSide} /></mesh>
      {lampOn ? <pointLight position={[1.5, 1.0, -1.5]} intensity={3.2} distance={6} decay={1.5} color="#ffb060" castShadow /> : null}
    </group>
  );
};

// ------------------------------------------------------------------ camera
type Cam = { pos: V; target: V; fov: number; roll?: number };
const headOf = (a: Act): V => { const hip = lerp(0.88, 0.2, a.p.sit); const f = 0.72 * Math.sin(a.p.spine + a.p.headPitch * 0.15) * a.s; const up = (hip + 0.72 * Math.cos(a.p.spine)) * a.s;
  return [a.pos[0] + Math.sin(a.yaw) * f, a.pos[1] + up, a.pos[2] + Math.cos(a.yaw) * f]; };
function camAt(t: number, st: number, mode: Mode): Cam {
  const bg = beggarAt(t, st); const bh = headOf(bg); const boy = boyAt(t, st, mode);
  if (mode === "room") {
    if (t < T.forgot) return { pos: [0.7, 1.35, 1.9], target: [-0.65, 0.85, 0.0], fov: 40 };
    if (t < T.night) { const k = seg(t, T.forgot, T.night); return { pos: lerp3([0.1, 1.65, 0.6], [0.0, 1.55, 0.35], k), target: [-0.85, 0.75, -0.75], fov: 40 }; }
    if (t < T.remember) return { pos: [-0.45, 1.35, -0.2], target: [-0.85, 0.72, -1.0], fov: 36 };
    return { pos: [1.9, 1.35, 1.7], target: [0.9, 0.9, 0.4], fov: 40 };
  }
  if (mode === "memory") {
    if (t < T.hopeRe) { const k = seg(t, T.notCold, T.hopeRe); return { pos: add(bh, [0.6, 0.02, lerp(1.05, 0.85, k)]), target: add(bh, [0, -0.04, 0]), fov: 30 }; }
    return { pos: [1.6, 0.85, 1.9], target: add(bh, [0, -0.05, 0]), fov: 34 };
  }
  if (st < T.sits) { const k = seg(st, 0, T.sits); return { pos: lerp3([2.6, 3.2, 7.6], [2.1, 2.1, 6.3], k), target: [0.3, 0.8, 0.6], fov: 42 }; }
  if (st < T.face) return { pos: [1.4, 1.1, 2.6], target: [0.3, 0.65, 0.5], fov: 38 };
  if (st < T.lapse) return { pos: add(bh, [0.45, 0.02, 1.0]), target: add(bh, [0, -0.06, 0]), fov: 30 };
  if (st < T.bowl) return { pos: [-2.5, 1.4, 4.6], target: [0.6, 0.6, 0.7], fov: 42 };
  if (st < T.boy) return { pos: [0.4, 0.6, 1.8], target: [0.35, 0.1, 1.0], fov: 36 };
  if (st < T.sees) return { pos: [0.6, 1.15, 3.1], target: boy ? add(boy.pos, [0, 1.0, 0]) : [-2, 1, 1.3], fov: 38 };
  if (st < T.shiver) return { pos: [0.95, 1.2, 2.6], target: [-0.45, 0.85, 1.25], fov: 42 };
  if (st < T.says) return { pos: [-0.35, 1.0, 1.45], target: bh, fov: 32 };
  if (st < T.goes) return { pos: [-0.2, 1.05, 4.1], target: [-0.15, 0.85, 1.0], fov: 42 };
  if (st < T.waits) return { pos: [0.9, 1.6, 4.9], target: [2.9, 1.0, -0.6], fov: 42 };
  if (st < T.trust) return { pos: [-1.2, 0.9, 2.0], target: [1.6, 0.8, 0.0], fov: 40 };
  if (st < T.inside) return { pos: add(bh, [0.7, 0.04, 0.85]), target: add(bh, [0, -0.04, 0]), fov: 30 };
  if (st < T.hope) { const k = seg(st, T.night, T.hope); return { pos: lerp3([2.8, 1.9, 4.4], [2.3, 1.7, 3.8], k), target: [0.0, 0.8, 0.5], fov: 40 }; }
  if (st < T.morning) return { pos: add(bh, [0.65, 0.0, 0.9]), target: add(bh, [0, -0.04, 0]), fov: 30 };
  if (st < T.late) return { pos: [1.6, 1.0, 3.3], target: boy ? add(boy.pos, [0, 0.9, 0]) : [3, 1, 0], fov: 40 };
  if (st < T.dead) return { pos: [2.3, 1.6, 2.7], target: [0.3, 0.5, 0.5], fov: 38 };
  if (st < T.notCold) return { pos: [-1.6, 1.0, 3.2], target: [0.6, 0.6, 0.8], fov: 40 };
  if (st < T.promise) return { pos: [1.35, 0.9, 2.25], target: [0.45, 0.55, 0.6], fov: 38 };
  if (st < T.last) { const bb = boy ? headOf(boy) : ([0.9, 0.9, 0.9] as V); const y = boy ? boy.yaw : 0; return { pos: [bb[0] + Math.sin(y) * 0.6 + Math.cos(y) * 0.5, bb[1] + 0.02, bb[2] + Math.cos(y) * 0.6 - Math.sin(y) * 0.5], target: add(bb, [0, -0.04, 0]), fov: 32 }; }
  const k = seg(st, T.last, END); return { pos: lerp3([1.5, 1.5, 5.0], [1.9, 4.6, 8.6], k), target: [0.4, 0.5, 0.6], fov: 44 };
}
const CameraRig: React.FC<{ cam: Cam }> = ({ cam }) => {
  const { camera } = useThree(); const c = camera as THREE.PerspectiveCamera;
  c.position.set(...cam.pos); c.fov = cam.fov; c.near = 0.03; c.far = 2000; c.up.set(Math.sin(cam.roll ?? 0), Math.cos(cam.roll ?? 0), 0); c.lookAt(new THREE.Vector3(...cam.target)); c.updateProjectionMatrix();
  return null;
};
const Person: React.FC<{ a: Act }> = ({ a }) => a.lying
  ? <group position={a.pos} rotation={[0, a.yaw, 0]} scale={a.s}><group rotation={[-Math.PI / 2, 0, 0]}><Human look={a.look} p={a.p} /></group></group>
  : <group position={a.pos} rotation={[0, a.yaw, 0]} scale={a.s}><Human look={a.look} p={a.p} /></group>;

const Scene: React.FC<{ t: number }> = ({ t }) => {
  const mode = modeAt(t); const st = storyTime(t); const cam = camAt(t, st, mode);
  if (mode === "room") { const boy = boyAt(t, st, mode); return (<><CameraRig cam={cam} /><Room t={t} />{boy ? <Person a={boy} /> : null}</>); }
  const bg = beggarAt(t, st); const boy = boyAt(t, st, mode); const bh = headOf(bg);
  return (
    <>
      <CameraRig cam={cam} />
      <Street t={t} st={st} />
      <Person a={bg} />
      {st < T.late ? <Breath at={[bh[0], bh[1] - 0.06, bh[2] + 0.08]} yaw={bg.p.headYaw} t={t} seed={0} strong={st >= T.night} /> : null}
      {boy ? <Person a={boy} /> : null}
      {boy ? (() => { const h = headOf(boy); return <Breath at={[h[0], h[1] - 0.06, h[2]]} yaw={boy.yaw} t={t} seed={0.7} />; })() : null}
      {boy && boy.look === BOY_EVE ? <mesh position={[boy.pos[0] - Math.sin(boy.yaw) * 0.15, boy.pos[1] + 1.05, boy.pos[2] - Math.cos(boy.yaw) * 0.15]} rotation={[0, boy.yaw, 0]} material={clothMat("#3a5a3a", 0.2)} castShadow><boxGeometry args={[0.28, 0.36, 0.14]} /></mesh> : null}
      {passersAt(st).map((p, k) => <Person key={k} a={p} />)}
      {st > 56.4 && st < 72.6 ? <mesh position={[0.95, FOOT + 0.05, 1.25]} rotation={[0, 0.4, 0]} material={clothMat("#4a5a7a", 0.2)} castShadow receiveShadow><boxGeometry args={[0.45, 0.1, 0.34]} /></mesh> : null}
      {st >= 72.6 && mode === "street" ? <group position={[BEG[0], BEG[1], BEG[2]]}><mesh position={[0, 0.48, 0.12]} rotation={[0.35, 0, 0]} scale={[1, seg(st, 72.6, 74) * 0.9 + 0.1, 1]} material={clothMat("#4a5a7a", 0.2)} castShadow receiveShadow><boxGeometry args={[0.72, 0.62, 0.5]} /></mesh></group> : null}
    </>
  );
};

// ------------------------------------------------------------------ overlays
const Grain: React.FC<{ frame: number; amount: number }> = ({ frame, amount }) => (
  <AbsoluteFill style={{ mixBlendMode: "overlay", opacity: amount }}><svg width="1080" height="1920"><filter id={"g" + frame}><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves={2} seed={frame} /><feColorMatrix type="saturate" values="0" /></filter><rect width="1080" height="1920" filter={`url(#g${frame})`} /></svg></AbsoluteFill>
);
const CUTS = [T.sits, T.face, T.lapse, T.bowl, T.boy, T.sees, T.shiver, T.says, T.goes, T.waits, T.trust, T.inside, T.forgot, T.night, T.hope, T.morning, T.remember, T.out, T.late, T.dead, T.hopeRe, T.promise];
export const Kambal3D: React.FC = () => {
  const frame = useCurrentFrame(); const t = frame / FPS; const mode = modeAt(t);
  const sub = SUBS.find(([a, b]) => t >= a && t < b);
  const memory = mode === "memory";
  const cold = mode === "street" && (t < 6.3 || t >= T.night);
  const filter = memory ? "sepia(0.3) saturate(0.8) brightness(1.03)" : cold ? "saturate(0.8) contrast(1.05) hue-rotate(-6deg)" : "saturate(1.04) contrast(1.05)";
  let dip = 0; for (const c of CUTS) dip = Math.max(dip, 1 - Math.abs(t - c) / 0.08);
  const dream = Math.max(0, 1 - Math.abs(t - T.notCold) / 0.35, 1 - Math.abs(t - T.moral) / 0.3);
  const blackDip = Math.max(0, 1 - Math.abs(t - T.inside) / 0.25, 1 - Math.abs(t - T.night) / 0.25, 1 - Math.abs(t - T.morning) / 0.25, 1 - Math.abs(t - T.dead) / 0.2);
  const fade = Math.min(clamp(t / 0.5), clamp((END - t) / 1.4));
  const lapse = t >= T.lapse && t < T.bowl;
  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <AbsoluteFill style={{ filter: `${filter} blur(${(dream * 6).toFixed(2)}px)` }}>
        <ThreeCanvas width={1080} height={1920} shadows camera={{ fov: 40, position: [0, 2, 6] }}><Scene t={t} /></ThreeCanvas>
      </AbsoluteFill>
      {memory ? <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(255,220,160,0) 45%, rgba(120,70,20,0.45) 100%)" }} /> : null}
      {cold ? <AbsoluteFill style={{ background: "rgba(140,170,210,0.10)", mixBlendMode: "multiply" }} /> : null}
      {lapse ? <div style={{ position: "absolute", top: 150, right: 70, width: 120, height: 120, borderRadius: 60, border: "6px solid rgba(255,255,255,0.85)" }}><div style={{ position: "absolute", left: 54, top: 12, width: 6, height: 48, background: "#fff", transformOrigin: "3px 48px", transform: `rotate(${(t - T.lapse) * 260}deg)` }} /></div> : null}
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(0,0,0,0) 58%, rgba(0,0,0,0.45) 100%)" }} />
      <Grain frame={frame} amount={0.08} />
      {sub ? <div style={{ position: "absolute", top: 1300, left: 60, right: 60, textAlign: "center", fontFamily: "'Noto Serif Devanagari', serif", fontWeight: 700, fontSize: 54, lineHeight: 1.4, color: "#faf6ee", WebkitTextStroke: "3px #0c0e18", paintOrder: "stroke fill", textShadow: "0 4px 14px rgba(0,0,0,0.75)" }}>{sub[2]}</div> : null}
      <AbsoluteFill style={{ backgroundColor: "#000", opacity: Math.max(1 - fade, dip * 0.35, blackDip) }} />
    </AbsoluteFill>
  );
};
