import * as THREE from "three";
import { useMemo } from "react";
import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import { AbsoluteFill, Audio, staticFile, useCurrentFrame } from "remotion";
import { HLook, HPose, Human, clamp, hRest, lerp, mudTex, rng, seg, woodTex } from "./Real";
import { Mosquito, Palm, QPose, qRest } from "./Mosquito";

// "Machhar ki lori" (reel DgmFSrxp9jO): the buzz we hate was a lullaby; she takes our tiredness in one drop and dies so we can sleep.
// Night room with full shadows (moon through window bars, lantern spot, dawn sun), reused from the earlier machhar reel; new sleeper.
export const DURATION = 1962; // 65.4 s (narration ends 63.7 s)
const FPS = 30;
const END = DURATION / FPS;
type V = [number, number, number];

const SUBS: [number, number, string][] = [
  [0.0, 2.88, "लोग मच्छर की आवाज़ सुनते ही चिढ़ जाते हैं,"],
  [2.88, 7.04, "और उसे खून पीने वाला दुश्मन समझकर एक ताली में मसल देते हैं।"],
  [7.04, 11.72, "पर क्या कभी किसी ने आँखें बंद करके उसकी आवाज़ को ध्यान से सुना है?"],
  [11.72, 16.44, "ज़रा सोचो — रात के अँधेरे में, जब पूरी दुनिया सो रही होती है,"],
  [16.44, 20.38, "और तुम दिन भर की थकान और टेंशन लेकर करवटें बदल रहे होते हो,"],
  [20.38, 25.82, "तब वो नन्ही सी जान तुम्हारे कान के पास आकर धीमी सी आवाज़ सुनाती है।"],
  [25.82, 27.7, "वो तुम्हें परेशान करने नहीं आती,"],
  [27.7, 31.06, "वो तुम्हें सुलाने के लिए प्यारी सी लोरी सुनाती है।"],
  [31.06, 33.48, "तुम उसकी भाषा समझ नहीं पाते हो।"],
  [33.48, 36.12, "और वो जो एक बूँद खून लेती है,"],
  [36.12, 37.56, "वो लालच में नहीं लेती —"],
  [37.56, 42.94, "वो तुम्हारे अंदर भरी सारी थकान और दर्द अपने साथ ले जाना चाहती है।"],
  [42.94, 46.34, "वो अपनी जान हथेली पर रखकर तुम्हारे पास आती है,"],
  [46.34, 49.46, "बस इसलिए, ताकि तुम चैन की नींद सो सको।"],
  [49.46, 51.34, "तुम नींद में हाथ चलाते हो,"],
  [51.34, 54.16, "और वो बिना आवाज़ किए दम तोड़ देती है,"],
  [54.16, 55.68, "तुम्हें सुलाते सुलाते"],
  [55.68, 57.86, "खुद हमेशा के लिए सो जाती है।"],
  [57.86, 61.4, "क्योंकि कभी कभी किसी और को सुकून देने की कीमत"],
  [61.4, 63.9, "अपनी जान देकर चुकानी पड़ती है।"],
];
const T = { clap: 2.88, truth: 7.04, rewindEnd: 7.9, night: 11.72, toss: 16.44, ear: 20.38, notHere: 25.82, lori: 27.7, lang: 31.06, drop: 33.48, greed: 36.12,
  tired: 37.56, palm: 42.94, chain: 46.34, hand: 49.46, slap: 51.34, soul: 54.16, forever: 55.68, moral: 57.86, price: 61.4 };
const HIT = 51.3;

type Mode = "classic" | "night" | "memory" | "slowmo" | "dawn";
const modeAt = (t: number): Mode => t < T.truth ? "classic" : t >= T.lori && t < T.lang ? "memory" : t >= T.slap && t < T.soul ? "slowmo" : t >= T.moral ? "dawn" : "night";

const MAN: V = [0.3, 0.6, 0.35];
const EAR: V = [0.41, 0.74, -1.25];
const LAND: V = [-0.025, 0.773, -0.63];
const PERCH: V = [-0.14, 0.616, -0.7];
const POT: V = [1.6, 0, -1.65];
const FLOWER: V = [-2.02, 1.2, -0.35];
const MQ = 0.012;
const lerp3 = (a: V, b: V, k: number): V => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const yawTo = (a: V, b: V) => Math.atan2(b[0] - a[0], b[2] - a[2]);

// ------------------------------------------------------------------ the sleeper: a tired young office worker (new look this reel)
const LOOK: HLook = { skin: "#c48a62", hair: "#1c120c", hairStyle: "bob", top: "#c8608a", topStyle: "kurta", bottom: "#3a3f6a", bottomStyle: "pants", bindi: true, lip: "#a8404a" };
type Act = { pos: V; yaw: number; p: HPose; lie: number };
function herAt(t: number, mode: Mode): Act {
  const p = hRest(); p.smile = 0;
  if (mode === "classic") {   // sitting up on the bed, irritated by the buzz, then the clap
    p.sit = 1; p.anger = 0.8; p.eyes = 0.8; p.headPitch = 0.1; p.mouth = 0.2;
    if (t < T.clap) { const w = Math.sin(t * 3) * 0.15; p.armL = [-0.9, -0.55]; p.armR = [-0.9, 0.55]; p.elbowL = -2.2; p.elbowR = -2.2; p.headYaw = w; p.eyes = 0.5; }
    else { const k = seg(t, 3.6, 4.55); const open = lerp(0.75, 0.02, k); p.armL = [-1.45, -open]; p.armR = [-1.45, open]; p.elbowL = -0.25; p.elbowR = -0.25; p.headPitch = -0.15; p.lookY = 0.4; p.mouth = k > 0.95 ? 0.35 : 0.1; }
    return { pos: [0.3, 0.4, 0.62], yaw: 0, p, lie: 0 };
  }
  p.eyes = 0; p.armL = [0, -0.35]; p.armR = [0, -0.14]; p.mouth = 0.05; p.headYaw = 0.25;
  if (t >= T.toss && t < T.ear) {   // tossing and turning, tense
    const w = Math.sin((t - T.toss) * 2.4); p.headYaw = 0.25 + 0.5 * w; p.anger = 0.45; p.mouth = 0.2; p.headRoll = 0.15 * w;
    p.armR = [-0.9 * Math.max(0, w), -0.14 - 0.5 * Math.max(0, w)]; p.elbowR = -1.6 * Math.max(0, w);
  }
  if (t >= T.ear && t < T.lori) { p.anger = 0.2 * (1 - seg(t, 23, 27)); }
  if (t >= T.lori && t < T.slap) p.smile = 0.35 * seg(t, T.lori, T.lori + 1.5);
  if (t >= T.lang && t < T.drop) { const k = Math.sin(seg(t, 31.4, 32.6) * Math.PI); p.armR = [-0.6 * k, -0.14 - 0.5 * k]; p.elbowR = -0.8 * k; p.smile = 0.1; }
  if (t >= T.tired && t < T.hand) p.smile = 0.35 * seg(t, 40, 43) + 0.1;
  if (t >= T.hand && t < T.slap) { const k = seg(t, 49.9, HIT); p.armR = [lerp(0, -0.9, k), lerp(-0.14, 0.75, k)]; p.elbowR = -0.4 * k; p.smile = 0.1; }
  if (t >= T.slap && t < T.moral) { p.smile = 0.3; p.headYaw = lerp(0.25, -0.3, seg(t, 54.5, 56)); }
  if (mode === "dawn") { p.headYaw = -0.3; p.smile = 0.45; if (t > 60.5) { const k = seg(t, 60.5, 62.5); p.eyes = 0.8 * k; p.armR = [-2.6 * k, -0.14 + 0.2 * k]; p.armL = [-2.6 * seg(t, 61, 63), -0.35]; } }
  return { pos: MAN, yaw: 0, p, lie: 1 };
}

// ------------------------------------------------------------------ the mosquito
type QAct = { pos: V; yaw: number; p: QPose; show: boolean };
function qAt(t: number, mode: Mode): QAct {
  const p = qRest(); p.phase = t * 30; p.sad = 0.4; p.eyes = 0.95;
  const fly = (pos: V, yaw: number): QAct => { p.fly = 1; return { pos: add(pos, [0, 0.004 * Math.sin(t * 9), 0]), yaw, p, show: true }; };
  const NEAR = add(EAR, [0.05, 0.13, 0.38]);
  if (mode === "classic") { p.squash = t > 4.55 ? 1 : 0; p.eyes = t > 4.55 ? 0 : 1; p.sad = 0; return { pos: PERCH, yaw: Math.PI + 0.3, p, show: true }; }
  if (t < T.night) { const k = seg(t, T.truth, T.night); return fly(lerp3([-1.55, 1.45, -0.35], [-1.25, 1.38, -0.45], k), 1.5 + 0.3 * Math.sin(t * 0.7)); }
  if (t < T.toss) { const k = seg(t, T.night, T.toss); const a: V = [-1.25, 1.38, -0.45]; return fly(add(lerp3(a, NEAR, k), [0, Math.sin(k * Math.PI) * 0.25, 0]), yawTo(a, NEAR)); }
  if (t < T.lang) {   // circling the ear, humming
    if (t >= T.notHere && t < T.lori) { p.sad = 0.7; p.eyes = 1.05; return fly(NEAR, Math.PI + 0.3); }
    const a = t * 1.1; p.sad = 0.3; p.eyes = 0.85; return fly(add(EAR, [0.12 * Math.cos(a), 0.07 + 0.03 * Math.sin(a * 2), 0.12 * Math.sin(a)]), -a);
  }
  if (t < T.drop) { const dodge = seg(t, 31.6, 32.0) * (1 - seg(t, 32.4, 33.0)); p.eyes = 1.15; p.sad = 1; const k = seg(t, 32.6, 33.4);
    return fly(lerp3(add(NEAR, [0.25 * dodge, 0.15 * dodge, 0]), add(PERCH, [0, 0.02, 0]), k), Math.PI + 0.3); }
  if (t < T.tired) { p.fly = 0; p.sad = 0.8; p.eyes = 0.85; p.headPitch = -0.2; p.tremble = 0.3; return { pos: PERCH, yaw: 1.2, p, show: true }; }
  if (t < T.slap) {   // on her arm: one drop, taking the tiredness away
    const k = seg(t, T.tired, 38.5); p.fly = 1 - k; p.sad = t > T.palm ? 0.9 : 0.5; p.eyes = t > T.palm ? 1.1 : 0.75; p.sip = t < T.palm ? seg(t, 38.6, 39.2) : 0.3; p.tremble = t > T.palm ? 0.8 : 0.1;
    if (t > HIT) { p.squash = 1; p.eyes = 0; p.tremble = 0; }
    return { pos: add(LAND, [0, 0.05 * (1 - k), 0.12 * (1 - k)]), yaw: Math.PI + 0.3 + 0.3 * (1 - k), p, show: true };
  }
  p.squash = 1; p.eyes = 0; p.sad = 0.2;
  return { pos: LAND, yaw: Math.PI + 0.3, p, show: mode !== "dawn" };
}

// a little glowing music note (the lullaby)
const Note: React.FC<{ at: V; s: number; o: number; c?: string }> = ({ at, s, o, c = "#ffd070" }) => (
  <group position={at} scale={s}>
    <mesh scale={[1.2, 0.85, 0.6]} rotation={[0, 0, 0.4]}><sphereGeometry args={[1, 12, 8]} /><meshBasicMaterial color={c} transparent opacity={o} toneMapped={false} /></mesh>
    <mesh position={[0.95, 1.9, 0]}><boxGeometry args={[0.28, 3.8, 0.28]} /><meshBasicMaterial color={c} transparent opacity={o} toneMapped={false} /></mesh>
    <mesh position={[1.5, 3.4, 0]} rotation={[0, 0, -0.6]}><boxGeometry args={[1.3, 0.35, 0.28]} /><meshBasicMaterial color={c} transparent opacity={o} toneMapped={false} /></mesh>
    <mesh><sphereGeometry args={[2.6, 10, 8]} /><meshBasicMaterial color={c} transparent opacity={o * 0.12} depthWrite={false} /></mesh>
  </group>
);
const Notes: React.FC<{ from: V; t: number; size: number; spread: number; n?: number; o?: number }> = ({ from, t, size, spread, n = 6, o = 1 }) => (
  <>{Array.from({ length: n }, (_, k) => { const u = (t * 0.35 + k / n) % 1; const a = k * 2.1 + u * 2.5;
    return <Note key={k} at={add(from, [Math.cos(a) * spread * (0.3 + u), u * spread * 2.2, Math.sin(a) * spread * (0.3 + u)])} s={size * (0.7 + 0.3 * Math.sin(k))} o={o * Math.sin(u * Math.PI)} />; })}</>
);
const Glow: React.FC<{ at: V; r: number; c: string; o: number }> = ({ at, r, c, o }) => (
  <group position={at}><mesh><sphereGeometry args={[r * 0.25, 14, 10]} /><meshBasicMaterial color={c} transparent opacity={Math.min(1, o * 1.5)} toneMapped={false} /></mesh>
    <mesh><sphereGeometry args={[r, 14, 10]} /><meshBasicMaterial color={c} transparent opacity={o * 0.18} depthWrite={false} /></mesh></group>
);
const HeartM: React.FC<{ at: V; s: number; o: number }> = ({ at, s, o }) => (
  <group position={at} scale={s}>
    {[-1, 1].map((sd) => <mesh key={sd} position={[sd * 0.5, 0.3, 0]}><sphereGeometry args={[0.62, 14, 10]} /><meshStandardMaterial color="#ff3050" emissive="#ff2040" emissiveIntensity={1} transparent opacity={o} /></mesh>)}
    <mesh position={[0, -0.35, 0]} rotation={[0, 0, Math.PI / 4]}><boxGeometry args={[1.05, 1.05, 0.9]} /><meshStandardMaterial color="#ff3050" emissive="#ff2040" emissiveIntensity={1} transparent opacity={o} /></mesh>
    <mesh><sphereGeometry args={[2.2, 12, 8]} /><meshBasicMaterial color="#ff5070" transparent opacity={o * 0.12} depthWrite={false} /></mesh>
  </group>
);

// ------------------------------------------------------------------ world
const World: React.FC<{ t: number; mode: Mode }> = ({ t, mode }) => {
  const { gl, scene } = useThree();
  gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap;
  const dawn = mode === "dawn";
  const night = !dawn;
  scene.environment = null; gl.toneMappingExposure = dawn ? 1.0 : 1.35;
  const wall = useMemo(() => new THREE.MeshStandardMaterial({ map: mudTex(3, "#c8b898"), roughness: 0.95, color: "#ffffff" }), []);
  const floor = useMemo(() => new THREE.MeshStandardMaterial({ map: woodTex(), color: "#8a6a4a", roughness: 0.8 }), []);
  const wood = useMemo(() => new THREE.MeshStandardMaterial({ map: woodTex(), color: "#6a4a30", roughness: 0.75 }), []);
  const sky = useMemo(() => {
    const c = document.createElement("canvas"); c.width = 256; c.height = 256; const x = c.getContext("2d")!;
    const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, "#0a1430"); g.addColorStop(1, "#24345a"); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
    const r = rng(3); for (let i = 0; i < 90; i++) { x.fillStyle = `rgba(255,255,255,${0.4 + r() * 0.6})`; x.fillRect(r() * 256, r() * 200, 1.5, 1.5); }
    x.fillStyle = "#f4f0dc"; x.beginPath(); x.arc(170, 70, 18, 0, Math.PI * 2); x.fill();
    return new THREE.CanvasTexture(c);
  }, []);
  const dawnSky = useMemo(() => {
    const c = document.createElement("canvas"); c.width = 256; c.height = 256; const x = c.getContext("2d")!;
    const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, "#8ab0d8"); g.addColorStop(0.55, "#f8c890"); g.addColorStop(1, "#f08a50"); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
    x.fillStyle = "#fff4d0"; x.beginPath(); x.arc(110, 190, 26, 0, Math.PI * 2); x.fill();
    return new THREE.CanvasTexture(c);
  }, []);
  // light through the window: moon at night, sun at dawn
  const sun = useMemo(() => { const l = new THREE.DirectionalLight(); l.castShadow = true; l.shadow.mapSize.set(2048, 2048); const c = l.shadow.camera; c.left = -3; c.right = 3; c.top = 3; c.bottom = -3; c.near = 1; c.far = 14; l.shadow.bias = -0.0004; l.shadow.normalBias = 0.02; return l; }, []);
  sun.position.set(-6.5, dawn ? 2.4 : 3.6, -0.4); sun.target.position.set(0.3, 0.5, -0.5); sun.target.updateMatrixWorld();
  sun.intensity = dawn ? 3.4 : 2.8; sun.color.set(dawn ? "#ffc88a" : "#a8bce8");
  const lamp = useMemo(() => { const l = new THREE.SpotLight(); l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -0.0006; l.angle = 1.05; l.penumbra = 0.7; l.decay = 2; l.distance = 7; return l; }, []);
  lamp.position.set(1.25, 0.82, -1.4); lamp.target.position.set(0.2, 0.5, -0.4); lamp.target.updateMatrixWorld();
  lamp.intensity = night ? 11 * (1 + 0.04 * Math.sin(t * 13) + 0.03 * Math.sin(t * 7.3)) : 0; lamp.color.set("#ffb060");
  return (
    <group>
      <primitive object={sun} /><primitive object={sun.target} />
      <primitive object={lamp} /><primitive object={lamp.target} />
      <ambientLight intensity={dawn ? 0.35 : 0.5} color={dawn ? "#ffe8d0" : "#6a7ab8"} />
      <hemisphereLight args={[dawn ? "#ffe0c0" : "#6a7ab0", "#3a2a20", dawn ? 0.35 : 0.45]} />
      {/* soft fill from the room so faces never go black */}
      <directionalLight position={[1.5, 2.2, 3.5]} intensity={dawn ? 0.4 : 0.75} color={dawn ? "#ffe8d0" : "#8090c8"} />
      {mode === "memory" ? <pointLight position={add(POT, [0.1, 0.9, 0.2])} intensity={2.5} distance={2.5} decay={2} color="#ffc070" /> : null}
      {/* floor, walls, ceiling */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} material={floor} receiveShadow><planeGeometry args={[4.6, 4.6]} /></mesh>
      <mesh position={[0, 1.4, -2.25]} material={wall} receiveShadow><boxGeometry args={[4.6, 2.8, 0.1]} /></mesh>
      <mesh position={[2.25, 1.4, 0]} material={wall} receiveShadow><boxGeometry args={[0.1, 2.8, 4.6]} /></mesh>
      <mesh position={[0, 2.85, 0]} material={wall} receiveShadow castShadow><boxGeometry args={[4.6, 0.1, 4.6]} /></mesh>
      {/* left wall with the window opening (z -0.9..0.1, y 1.0..2.0) */}
      <mesh position={[-2.25, 0.5, 0]} material={wall} castShadow receiveShadow><boxGeometry args={[0.1, 1.0, 4.6]} /></mesh>
      <mesh position={[-2.25, 2.4, 0]} material={wall} castShadow receiveShadow><boxGeometry args={[0.1, 0.8, 4.6]} /></mesh>
      <mesh position={[-2.25, 1.5, -1.575]} material={wall} castShadow receiveShadow><boxGeometry args={[0.1, 1.0, 1.35]} /></mesh>
      <mesh position={[-2.25, 1.5, 1.15]} material={wall} castShadow receiveShadow><boxGeometry args={[0.1, 1.0, 2.1]} /></mesh>
      {[-0.75, -0.55, -0.35, -0.15, 0.0].map((z, k) => <mesh key={"bar" + k} position={[-2.22, 1.5, z]} castShadow><cylinderGeometry args={[0.012, 0.012, 1.0, 6]} /><meshStandardMaterial color="#2a2a2a" metalness={0.6} roughness={0.5} /></mesh>)}
      <mesh position={[-2.2, 1.0, -0.4]} material={wood} castShadow receiveShadow><boxGeometry args={[0.16, 0.04, 1.06]} /></mesh>
      <mesh position={[-2.6, 1.5, -0.4]} rotation={[0, Math.PI / 2, 0]}><planeGeometry args={[2.4, 1.8]} /><meshBasicMaterial map={dawn ? dawnSky : sky} toneMapped={false} /></mesh>
      {/* the bed: frame, mattress, sheet, pillow, a blanket over the legs */}
      <mesh position={[0.3, 0.24, -0.5]} material={wood} castShadow receiveShadow><boxGeometry args={[1.12, 0.36, 2.14]} /></mesh>
      {[[-0.52, -1.52], [1.12, -1.52], [-0.52, 0.52], [1.12, 0.52]].map(([x, z], k) => <mesh key={"lg" + k} position={[x - 0.0, 0.2, z]} material={wood} castShadow><boxGeometry args={[0.07, 0.4, 0.07]} /></mesh>)}
      <mesh position={[0.3, 0.52, -0.5]} castShadow receiveShadow><boxGeometry args={[1.04, 0.18, 2.04]} /><meshStandardMaterial color="#e8eef4" roughness={0.9} /></mesh>
      <mesh position={[0.3, 0.67, -1.32]} castShadow receiveShadow scale={[0.3, 0.06, 0.18]}><sphereGeometry args={[1, 20, 12]} /><meshStandardMaterial color="#f4f0e8" roughness={0.9} /></mesh>
      <mesh position={[0.3, 0.7, 0.07]} castShadow receiveShadow><boxGeometry args={[1.06, 0.12, 0.92]} /><meshStandardMaterial map={null} color="#8a3a4a" roughness={0.95} /></mesh>
      {/* bedside table with a lantern */}
      <mesh position={[1.25, 0.27, -1.4]} material={wood} castShadow receiveShadow><boxGeometry args={[0.45, 0.54, 0.4]} /></mesh>
      <group position={[1.25, 0.54, -1.4]}>
        <mesh castShadow position={[0, 0.02, 0]}><cylinderGeometry args={[0.07, 0.08, 0.04, 14]} /><meshStandardMaterial color="#5a4a30" metalness={0.5} roughness={0.5} /></mesh>
        <mesh position={[0, 0.13, 0]}><cylinderGeometry args={[0.055, 0.055, 0.18, 14]} /><meshStandardMaterial color="#fff0d0" transparent opacity={0.35} emissive="#ffb050" emissiveIntensity={night ? 0.8 : 0} /></mesh>
        {night ? <mesh position={[0, 0.12, 0]} scale={[0.018, 0.035 + 0.004 * Math.sin(t * 15), 0.018]}><sphereGeometry args={[1, 10, 8]} /><meshBasicMaterial color="#ffd070" /></mesh> : null}
        <mesh castShadow position={[0, 0.25, 0]}><coneGeometry args={[0.07, 0.07, 14]} /><meshStandardMaterial color="#5a4a30" metalness={0.5} roughness={0.5} /></mesh>
      </group>
      {/* a clay pot of water in the corner, and a flower pot on the sill */}
      <mesh position={add(POT, [0, 0.24, 0])} castShadow receiveShadow scale={[1, 0.9, 1]}><sphereGeometry args={[0.26, 22, 14, 0, Math.PI * 2, 0.55, Math.PI - 0.55]} /><meshStandardMaterial color="#9a5432" roughness={0.85} /></mesh>
      <mesh position={add(POT, [0, 0.44, 0])} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.13, 20]} /><meshStandardMaterial color="#1a2a2a" roughness={0.1} metalness={0.4} /></mesh>
      <mesh position={add(POT, [0, 0.45, 0])} castShadow><torusGeometry args={[0.13, 0.025, 8, 20]} /><meshStandardMaterial color="#8a4a2a" roughness={0.85} /></mesh>
      <mesh position={[-2.1, 1.07, -0.35]} castShadow><cylinderGeometry args={[0.05, 0.04, 0.09, 12]} /><meshStandardMaterial color="#a85a3a" roughness={0.85} /></mesh>
      <mesh position={[-2.1, 1.16, -0.35]} castShadow><cylinderGeometry args={[0.004, 0.004, 0.12, 4]} /><meshStandardMaterial color="#3a6a2a" /></mesh>
      {Array.from({ length: 6 }, (_, k) => <mesh key={"pt" + k} position={[FLOWER[0] - 0.08 + Math.cos(k) * 0.022, FLOWER[1] + 0.02, FLOWER[2] + Math.sin(k) * 0.022]} castShadow scale={[0.018, 0.006, 0.012]} rotation={[0, k, 0]}><sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial color="#f0d040" roughness={0.6} /></mesh>)}
      <mesh position={[FLOWER[0] - 0.08, FLOWER[1] + 0.024, FLOWER[2]]}><sphereGeometry args={[0.01, 8, 6]} /><meshStandardMaterial color="#c86a10" /></mesh>
      {/* a hanging mosquito net, tied up, and a clothes peg with a towel */}
      <mesh position={[0.3, 2.3, -0.5]} castShadow><coneGeometry args={[0.18, 1.0, 14, 1, true]} /><meshStandardMaterial color="#f0f0f0" transparent opacity={0.45} side={THREE.DoubleSide} /></mesh>
      <mesh position={[2.18, 1.5, 0.9]} castShadow><boxGeometry args={[0.04, 0.6, 0.3]} /><meshStandardMaterial map={null} color="#c84a3a" roughness={0.95} /></mesh>
      {/* dust motes in the light beam */}
      {Array.from({ length: 50 }, (_, k) => { const r = rng(700 + k); const u = (r() + t * 0.02) % 1; const p: V = [lerp(-2.1, 0.6, u), lerp(1.6, 0.7, u) + (r() - 0.5) * 0.6, -0.4 + (r() - 0.5) * 0.9];
        return <mesh key={"dm" + k} position={p}><sphereGeometry args={[0.003, 4, 3]} /><meshBasicMaterial color={dawn ? "#fff0c0" : "#c8d8ff"} transparent opacity={0.6} /></mesh>; })}
      {/* the light shaft itself (soft volumetric fake) */}
      <mesh position={[-1.0, 1.15, -0.45]} rotation={[0, 0, -0.42]} scale={[2.6, 1.0, 1.0]}><boxGeometry args={[1, 0.9, 0.95]} /><meshBasicMaterial color={dawn ? "#ffd8a0" : "#9ab0e0"} transparent opacity={dawn ? 0.07 : 0.045} depthWrite={false} /></mesh>
    </group>
  );
};

// ------------------------------------------------------------------ camera
type Cam = { pos: V; target: V; fov: number; macro?: boolean; up?: V };
function camAt(t: number, mode: Mode, q: QAct): Cam {
  const qp = q.pos;
  const macro = (d: number, side: number, up: number, at: V = LAND, fov = 34): Cam => ({ pos: add(at, [side - 0.01, up, d]), target: add(at, [0, 0.003, 0]), fov, macro: true });
  if (mode === "classic") {
    if (t < T.clap) return { pos: [1.5, 1.25, 2.3], target: [0.3, 1.05, 0.65], fov: lerp(42, 36, t / T.clap) };
    if (t < 4.7) return { pos: [0.9, 1.3, 1.7], target: [0.3, 1.2, 0.75], fov: 38 };
    return macro(0.07, 0.05, 0.035, PERCH);
  }
  if (t < T.rewindEnd) return { pos: [1.5, 1.25, 2.3], target: [0.3, 1.05, 0.65], fov: 40 };
  if (t < T.night) return { pos: add(qp, [-0.02, 0.0, 0.085]), target: add(qp, [0, -0.003, -0.004]), fov: 28 };
  if (t < T.toss) { const k = seg(t, T.night, T.toss); return { pos: lerp3([1.9, 1.4, 1.9], [1.6, 1.6, 1.3], k), target: [-0.2, 0.9, -0.6], fov: 46 }; }
  if (t < T.ear) return { pos: add(EAR, [-0.12, 0.55, 0.08]), target: add(EAR, [-0.09, 0, 0.05]), fov: 38, up: [0, 0, -1] };
  if (t < T.notHere) { const k = seg(t, T.ear, T.notHere); return { pos: add(EAR, [lerp(0.2, 0.14, k), 0.58, 0.14]), target: add(EAR, [-0.04, 0.02, 0.07]), fov: 40, up: [0, 0, -1] }; }
  if (t < T.lori) return { pos: add(qp, [-0.03, 0.006, -0.07]), target: qp, fov: 30 };
  if (t < T.lang) { const k = seg(t, T.lori, T.lang); return { pos: add(EAR, [0.12, lerp(0.62, 0.5, k), 0.12]), target: add(EAR, [-0.06, 0.02, 0.06]), fov: 40, up: [0, 0, -1] }; }
  if (t < T.drop) return { pos: [1.3, 1.25, -0.2], target: [0.3, 0.8, -0.8], fov: 40 };
  if (t < T.tired) return { pos: add(PERCH, [0.07, 0.05, 0.06]), target: add(PERCH, [0, 0.016, 0]), fov: 32 };
  if (t < T.palm) return macro(0.05, 0.03, 0.024);
  if (t < T.chain) return { pos: add(LAND, [0.05, 0.035, 0.07]), target: add(LAND, [0, 0.012, 0]), fov: 36, macro: true };
  if (t < T.hand) { const k = seg(t, T.chain, T.hand); return { pos: lerp3([0.75, 1.2, -1.75], [0.7, 1.15, -1.7], k), target: add(EAR, [-0.08, -0.03, 0.1]), fov: 38 }; }
  if (t < 50.8) return { pos: [1.4, 1.35, 0.5], target: [0.25, 0.75, -0.6], fov: 40 };
  if (t < T.soul) { const k = seg(t, T.slap, T.soul); return { pos: add(LAND, [0.05 - 0.01 * k, 0.03 + 0.015 * k, 0.075]), target: add(LAND, [0, 0.003, 0]), fov: 34, macro: true }; }
  if (t < T.forever) { const k = seg(t, T.soul, T.forever); return { pos: add(LAND, [0.06, 0.05 + 0.25 * k, 0.09 + 0.2 * k]), target: add(LAND, [0, 0.03 + 0.1 * k, 0]), fov: 36, macro: true }; }
  if (t < T.moral) return { pos: add(EAR, [-0.12, 0.55, 0.08]), target: add(EAR, [-0.09, 0, 0.05]), fov: 38, up: [0, 0, -1] };
  if (t < T.price) { const k = seg(t, T.moral, T.price); return { pos: lerp3([1.9, 1.7, 1.9], [1.6, 1.5, 1.4], k), target: [0.0, 0.75, -0.6], fov: 46 }; }
  const k = seg(t, T.price, END); return { pos: lerp3([1.4, 1.1, 1.3], [1.9, 2.3, 2.1], k), target: [-0.4, 0.9, -0.5], fov: 48 };
}
const CameraRig: React.FC<{ cam: Cam }> = ({ cam }) => {
  const { camera } = useThree(); const c = camera as THREE.PerspectiveCamera;
  c.position.set(...cam.pos); c.fov = cam.fov; c.near = cam.macro || cam.fov <= 32 ? 0.002 : 0.02; c.far = 60; c.up.set(...(cam.up ?? [0, 1, 0])); c.lookAt(new THREE.Vector3(...cam.target)); c.updateProjectionMatrix();
  return null;
};

const Scene: React.FC<{ t: number }> = ({ t }) => {
  const mode = modeAt(t);
  const rew = t >= T.truth && t < T.rewindEnd;
  const st = rew ? lerp(6.9, 3.0, seg(t, T.truth, T.rewindEnd)) : t;
  const m = herAt(st, rew ? "classic" : mode);
  const q = qAt(st, rew ? "classic" : mode);
  const cam = camAt(t, mode, q);
  const palmK = mode === "classic" ? (t > 4.7 ? 1 - seg(t, 5.3, 6.3) : 0) : t >= 50.8 && t < T.soul ? (t < HIT ? seg(t, 50.8, HIT) : 1 - seg(t, 52.6, 53.8)) : t >= T.palm && t < T.chain ? 0.62 + 0.04 * Math.sin(t * 2) : 0;
  const humming = mode !== "classic" && t >= T.ear && t < T.lang && !(t >= T.notHere && t < T.lori);
  return (
    <>
      <CameraRig cam={cam} />
      <World t={t} mode={mode} />
      <group position={m.pos} rotation={[0, m.yaw, 0]}><group position={[0, m.lie * 0.12, 0]} rotation={[-m.lie * Math.PI / 2, 0, 0]}><Human look={LOOK} p={m.p} /></group></group>
      {q.show ? <group position={q.pos} rotation={[0, q.yaw, 0]} scale={MQ}><Mosquito p={q.p} /></group> : null}
      {palmK > 0 && cam.macro ? <group position={add(mode === "classic" ? PERCH : LAND, [0.0, 0.012 + 0.4 * (1 - palmK), 0.0])} rotation={[0, 0.25, 0.1 * (1 - palmK)]}><Palm skin={LOOK.skin} /></group> : null}
      {/* the lullaby: notes rising from her */}
      {humming ? <Notes from={q.pos} t={t} size={0.006} spread={0.06} n={5} /> : null}
      {mode === "memory" ? <><Notes from={add(EAR, [0.02, 0.06, 0.12])} t={t} size={0.009} spread={0.12} n={9} /><Glow at={add(EAR, [0, 0.04, 0.1])} r={0.25} c="#ffd890" o={0.35} /></> : null}
      {/* "one drop": a glowing red drop */}
      {t >= T.drop && t < T.tired && !rew ? <group position={add(PERCH, [0, 0.03 + 0.002 * Math.sin(t * 4), 0])} scale={0.004 * (0.6 + 0.4 * seg(t, T.drop, T.drop + 0.5))}>
        <mesh position={[0, -0.3, 0]}><sphereGeometry args={[1, 16, 12]} /><meshStandardMaterial color="#c01020" emissive="#ff2030" emissiveIntensity={0.8} roughness={0.15} /></mesh>
        <mesh position={[0, 0.55, 0]}><coneGeometry args={[0.87, 1.4, 16]} /><meshStandardMaterial color="#c01020" emissive="#ff2030" emissiveIntensity={0.8} roughness={0.15} /></mesh>
        <mesh><sphereGeometry args={[2.4, 12, 10]} /><meshBasicMaterial color="#ff4050" transparent opacity={0.12} depthWrite={false} /></mesh>
      </group> : null}
      {/* "not greed": the drop shrinks to almost nothing */}
      {/* the tiredness and pain: dark smoke leaves her arm and flows into her, turning to light */}
      {t >= 39.4 && t < T.palm ? Array.from({ length: 26 }, (_, k) => { const r = rng(900 + k); const u = ((t - 39.4) * 0.45 + r()) % 1;
        const from: V = add(LAND, [(r() - 0.5) * 0.12, -0.005, 0.03 + r() * 0.22]); const p = add(lerp3(from, add(LAND, [0, 0.008, 0]), u), [0, Math.sin(u * Math.PI) * 0.03, 0]);
        const c = new THREE.Color("#2a2030").lerp(new THREE.Color("#ffd890"), u);
        return <mesh key={"w" + k} position={p}><sphereGeometry args={[0.0025 + 0.002 * (1 - u), 6, 5]} /><meshBasicMaterial color={c} transparent opacity={0.85 * Math.sin(u * Math.PI)} toneMapped={false} /></mesh>; }) : null}
      {t >= 40.5 && t < T.palm ? <Glow at={add(LAND, [0, 0.008, 0])} r={0.007} c="#ffd890" o={0.35 * seg(t, 40.5, 41.5)} /> : null}
      {/* "life on her palm": a beating heart above her while the hand looms */}
      {t >= T.palm && t < T.chain ? <HeartM at={add(LAND, [0, 0.024 + 0.002 * Math.sin(t * 3), 0])} s={0.0032 * (0.6 + 0.4 * seg(t, T.palm, T.palm + 0.5)) * (1 + 0.12 * Math.max(0, Math.sin(t * 7)))} o={0.95} /> : null}
      {/* she sleeps peacefully: soft warm glow */}
      {t >= T.chain && t < T.hand ? <Glow at={add(EAR, [0, 0.05, 0.12])} r={0.3} c="#ffd890" o={0.25} /> : null}
      {/* forever asleep: a small light rises from her, the last notes fade */}
      {t >= T.soul && t < T.moral ? <><Glow at={add(LAND, [0, 0.01 + 0.25 * seg(t, T.soul + 0.3, T.moral), 0])} r={0.018} c="#fff0c8" o={0.8 * (1 - seg(t, 57, T.moral))} />
        <Notes from={add(LAND, [0, 0.01, 0])} t={t} size={0.005} spread={0.05} n={4} o={1 - seg(t, 55, 57)} /></> : null}
    </>
  );
};

// ------------------------------------------------------------------ overlays
const CUTS = [T.clap, 4.7, T.night, T.toss, T.ear, T.notHere, T.lori, T.lang, T.drop, T.tired, T.palm, T.chain, T.hand, 50.8, T.forever, T.price];
export const MachharLori: React.FC = () => {
  const frame = useCurrentFrame(); const t = frame / FPS; const mode = modeAt(t);
  const sub = SUBS.find(([x, y]) => t >= x && t < y);
  const old = mode === "classic";
  const rewinding = t >= T.truth && t < T.rewindEnd;
  const flick = old ? 0.94 + 0.06 * Math.sin(frame * 2.7) * Math.sin(frame * 1.3) : 1;
  const filter = old || rewinding ? `sepia(0.6) saturate(0.7) contrast(1.12) brightness(${flick})` : mode === "memory" ? "sepia(0.3) saturate(1.2) brightness(1.08)" : mode === "dawn" ? "saturate(1.1) contrast(1.04) sepia(0.12)" : mode === "slowmo" ? "saturate(0.75) contrast(1.12)" : "saturate(0.95) contrast(1.08)";
  let dip = 0; for (const c of CUTS) dip = Math.max(dip, 1 - Math.abs(t - c) / 0.08);
  const whiteFlash = Math.max(0, 1 - Math.abs(t - T.rewindEnd) / 0.12, 1 - Math.abs(t - T.lori) / 0.15, 1 - Math.abs(t - T.moral) / 0.25);
  const hitK = (h: number) => (t > h && t < h + 0.35 ? 1 - (t - h) / 0.35 : 0);
  const hit = Math.max(hitK(4.55), hitK(HIT));
  const fade = Math.min(clamp(t / 0.4), clamp((END - t) / 1.6));
  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <AbsoluteFill style={{ filter, transform: old ? `translate(${(Math.sin(frame * 7.1) * 2) | 0}px, ${(Math.sin(frame * 3.3) * 2) | 0}px)` : rewinding ? `translateX(${(Math.sin(frame * 11) * 8) | 0}px)` : hit > 0 ? `translate(${(Math.sin(frame * 13) * 18 * hit) | 0}px, ${(Math.sin(frame * 17) * 12 * hit) | 0}px)` : "none" }}>
        <ThreeCanvas width={1080} height={1920} shadows camera={{ fov: 40, position: [0, 2, 6] }}><Scene t={t} /></ThreeCanvas>
      </AbsoluteFill>
      {old || rewinding ? <><AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(0,0,0,0) 40%, rgba(30,18,8,0.7) 100%)" }} />{Array.from({ length: 3 }, (_, k) => { const r = rng(frame * 7 + k); return r() < 0.5 ? <div key={k} style={{ position: "absolute", left: r() * 1080, top: 0, width: 2, height: 1920, background: "rgba(40,30,20,0.35)" }} /> : null; })}</> : null}
      {rewinding ? <><div style={{ position: "absolute", top: 160, left: 80, fontSize: 70, color: "rgba(255,255,255,0.9)", fontFamily: "sans-serif", fontWeight: 900, letterSpacing: -8 }}>◀◀</div>{Array.from({ length: 48 }, (_, k) => <div key={k} style={{ position: "absolute", left: 0, right: 0, top: k * 40, height: 10, background: "rgba(0,0,0,0.15)" }} />)}</> : null}
      {mode === "memory" ? <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(255,220,160,0.12) 30%, rgba(120,70,20,0.45) 100%)" }} /> : null}
      {mode === "slowmo" ? <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(0,0,0,0) 40%, rgba(60,0,0,0.55) 100%)", opacity: 0.6 + 0.4 * Math.abs(Math.sin(t * 2.5)) }} /> : null}
      {mode === "dawn" ? <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(255,180,90,0.12), rgba(255,120,80,0.1))" }} /> : null}
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(0,0,0,0) 55%, rgba(0,0,0,0.45) 100%)" }} />
      {sub ? <div style={{ position: "absolute", top: 1300, left: 60, right: 60, textAlign: "center", fontFamily: "'Noto Serif Devanagari', serif", fontWeight: 700, fontSize: 54, lineHeight: 1.4, color: "#faf6ee", WebkitTextStroke: "3px #0c0e18", paintOrder: "stroke fill", textShadow: "0 4px 14px rgba(0,0,0,0.75)" }}>{sub[2]}</div> : null}
      <div style={{ position: "absolute", top: 96, width: "100%", textAlign: "center", fontFamily: "Poppins, Arial, sans-serif", fontSize: 30, fontWeight: 600, color: "rgba(255,255,255,0.78)", textShadow: "0 2px 8px rgba(0,0,0,0.6)" }}>@anshul_rathaur47</div>
      <AbsoluteFill style={{ backgroundColor: "#fff", opacity: Math.max(whiteFlash * 0.85, hit * 0.7) }} />
      <AbsoluteFill style={{ backgroundColor: "#000", opacity: Math.max(1 - fade, dip * 0.35) }} />
      <Audio src={staticFile("audio.mp3")} />
    </AbsoluteFill>
  );
};
