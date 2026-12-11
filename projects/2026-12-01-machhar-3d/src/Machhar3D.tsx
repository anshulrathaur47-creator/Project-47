import * as THREE from "three";
import { useMemo } from "react";
import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { HLook, HPose, Human, clamp, hRest, lerp, mudTex, rng, seg, woodTex } from "./Real";
import { Mosquito, Palm, QPose, qRest } from "./Mosquito";

// "सबने उस मच्छर को देखते ही एक सेकंड में मार दिया…" (ReelAudio-28594): she was a mother fighting for her eggs.
// Full shadows this time (the user asked for proper shadows): moonlight through the window bars, a lantern spot, dawn sun.
export const DURATION = 2790; // 93 s (narration ends 91 s)
const FPS = 30;
const END = DURATION / FPS;
type V = [number, number, number];

const SUBS: [number, number, string][] = [
  [0.0, 3.2, "सबने उस मच्छर को देखते ही एक सेकंड में मार दिया।"],
  [3.2, 6.6, "ये कहकर कि वो सिर्फ खून चूसने वाला कीड़ा है।"],
  [7.3, 10.4, "पर सच ये है कि वो तुम्हें तंग करने नहीं आई थी।"],
  [10.4, 14.3, "वो एक माँ थी, जो अपने बच्चों के लिए लड़ रही थी।"],
  [14.7, 18.2, "जब वो रात के अंधेरे में तुम्हारे कान के पास भिनभिना रही थी,"],
  [18.2, 21.1, "तो किसी ने वो पहले पाँच सेकंड नहीं देखे।"],
  [21.6, 24.3, "नर मच्छर कभी इंसान के करीब नहीं आता।"],
  [24.3, 29.4, "सिर्फ एक माँ अपने पेट में पल रहे बच्चों को जिंदा रखने के लिए ये खतरा उठाती है।"],
  [29.4, 33.2, "उसे पता था कि सामने एक विशाल इंसान सो रहा है।"],
  [33.2, 38.5, "एक छोटा सा हाथ हिला और उसकी पूरी जिंदगी एक पल में खत्म हो जाएगी।"],
  [38.5, 41.5, "उसके छोटे-छोटे पंख डर से कांप रहे थे।"],
  [41.5, 43.9, "वो तुम्हें दर्द देना नहीं चाहती थी।"],
  [43.9, 46.3, "उसे बस एक बूंद चाहिए थी,"],
  [46.3, 48.8, "ताकि उसके बच्चे इस दुनिया में आ सकें।"],
  [48.8, 51.1, "जैसे ही वो तुम्हारे हाथ पर बैठी,"],
  [51.1, 52.7, "एक तेज थप्पड़ पड़ा"],
  [52.7, 54.4, "और वो वहीं शांत हो गई।"],
  [54.4, 57.4, "तुमने हाथ झाड़ा और चैन से सो गए।"],
  [57.4, 60.9, "क्योंकि दुनिया सिर्फ ये देखती है कि किसने तुम्हें काटा।"],
  [60.9, 64.2, "ये कोई नहीं देखता कि अपने बच्चों को बचाने के लिए"],
  [64.2, 66.1, "वो किस मौत के सामने खड़ी थी।"],
  [66.1, 70.3, "हमारी जिंदगी में भी कई बार कुछ लोग हमें परेशान करते हैं"],
  [70.3, 71.6, "या स्वार्थी लगते हैं"],
  [71.6, 74.6, "और हम बिना सोचे उन्हें अपनी जिंदगी से हटा देते हैं।"],
  [74.8, 76.8, "हर कोई जो तुम्हें तकलीफ देता है,"],
  [76.8, 78.1, "वो बुरा नहीं होता।"],
  [78.1, 81.85, "कभी-कभी वो अपनी किसी बड़ी मजबूरी से लड़ रहा होता है।"],
  [81.85, 85.8, "इसलिए किसी को गलत कहने से पहले एक बार सोचना,"],
  [85.8, 91.0, "कहीं वो भी सिर्फ अपने अपनों को बचाने के लिए ये खतरा तो नहीं उठा रहा था।"],
];
const T = { scratch: 3.2, truth: 7.3, rewindEnd: 8.2, mother: 10.4, ear: 14.7, five: 18.2, male: 21.6, only: 24.3, giant: 29.4, hand: 33.2, wings: 38.5, pain: 41.5,
  drop: 43.9, babies: 46.3, land: 48.8, slap: 51.1, still: 52.7, sleep: 54.4, world: 57.4, noOne: 60.9, death: 64.2, life: 66.1, selfish: 70.3, remove: 71.6,
  everyone: 74.8, bad: 76.8, majboori: 78.1, before: 81.85, save: 85.8 };

type Mode = "classic" | "night" | "memory" | "dawn";
const modeAt = (t: number): Mode => t < T.truth || (t >= T.world && t < T.noOne) ? "classic" : t >= T.babies && t < T.land ? "memory" : t >= T.noOne && t < T.life ? "memory" : t >= T.life ? "dawn" : "night";

// ------------------------------------------------------------------ the room (metres): window in the left wall, bed in the middle
const MAN: V = [0.3, 0.6, 0.35];                 // feet of the sleeping man (he lies head toward -z)
const EAR: V = [0.41, 0.74, -1.25];
const LAND: V = [-0.025, 0.773, -0.63];          // on top of his left forearm
const PERCH: V = [-0.14, 0.616, -0.7];          // on the sheet beside his arm
const FLOWER: V = [-2.02, 1.2, -0.35];
const POT: V = [1.6, 0, -1.65];
const MQ = 0.012;                                 // mosquito scale (1.2 cm)
const lerp3 = (a: V, b: V, k: number): V => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const yawTo = (a: V, b: V) => Math.atan2(b[0] - a[0], b[2] - a[2]);

// ------------------------------------------------------------------ the man
const MAN_LOOK: HLook = { skin: "#a8744e", hair: "#1a120c", hairStyle: "short", top: "#ece8e0", topStyle: "shirt", bottom: "#3a5a8a", bottomStyle: "dhoti", moustache: "#1a120c", stubble: "#2a1c14" };
type Act = { pos: V; yaw: number; p: HPose; lie: number };
function manAt(t: number, mode: Mode): Act {
  const p = hRest(); p.smile = 0;
  if (mode === "classic") {   // awake on the bed's edge: the slap, then scratching, annoyed
    p.sit = 1; p.armL = [-1.25, 0.3]; p.elbowL = -0.5; p.anger = 0.7; p.eyes = 0.85; p.headPitch = 0.4;
    const tt = t < T.truth ? t : t - T.world + T.scratch;
    if (tt < 1.9) { const k = seg(tt, 0.6, 1.1); p.armR = [lerp(-2.6, -1.1, k), lerp(-0.2, 0.55, k)]; p.elbowR = -0.3; p.mouth = k > 0.9 ? 0.3 : 0; }
    else { p.armR = [-1.0, 0.5]; p.elbowR = -0.9 - 0.25 * Math.abs(Math.sin(tt * 12)); p.headPitch = 0.45; p.mouth = 0.15; }
    return { pos: [0.3, 0.4, 0.62], yaw: 0, p, lie: 0 };
  }
  // asleep
  p.eyes = 0; p.armL = [0, -0.35]; p.armR = [0, -0.14]; p.mouth = 0.1; p.headYaw = 0.25;
  if (t >= T.hand && t < 34.6) { const k = Math.sin(seg(t, 33.4, 34.4) * Math.PI); p.armR = [-0.5 * k, -0.14 - 0.4 * k]; p.elbowR = -0.6 * k; }     // a twitch
  if (t >= T.sleep && t < T.world) { const k = seg(t, 54.6, 55.6); p.armL = [-0.3 * Math.sin(k * Math.PI), -0.35 + 0.2 * Math.sin(k * Math.PI)]; p.headYaw = lerp(0.25, -0.35, seg(t, 55.8, 56.8)); p.smile = 0.3; }
  if (mode === "dawn") { p.headYaw = -0.35; p.smile = 0.3; }
  return { pos: MAN, yaw: 0, p, lie: 1 };
}

// ------------------------------------------------------------------ the mother mosquito
type QAct = { pos: V; yaw: number; pitch: number; p: QPose; macro: boolean; show: boolean };
function motherAt(t: number, mode: Mode): QAct {
  const p = qRest(); p.phase = t * 30; p.eggs = 1; p.sad = 0.6; p.eyes = 0.95;
  const fly = (pos: V, yaw: number): QAct => { p.fly = 1; return { pos: add(pos, [0, 0.004 * Math.sin(t * 9), 0]), yaw, pitch: 0, p, macro: false, show: true }; };
  if (mode === "classic") {   // squashed on the arm (macro set)
    const tt = t < T.truth ? t : 1.95;
    p.eggs = 0; p.squash = tt > 1.1 ? 1 : 0; p.eyes = tt > 1.1 ? 0 : 1; p.sad = 0;
    return { pos: PERCH, yaw: Math.PI + 0.3, pitch: 0, p, macro: true, show: tt < T.scratch };
  }
  if (mode === "memory" && t >= T.noOne) { p.tremble = 1; p.sad = 1; p.eyes = 1.05; return fly(add(EAR, [0.05, 0.13, 0.36]), Math.PI + 0.3); }   // facing the giant again
  if (mode === "memory") return { pos: POT, yaw: 0, pitch: 0, p, macro: false, show: false };
  if (t < T.ear) { const k = seg(t, T.truth, T.ear); return fly(lerp3([-1.55, 1.45, -0.35], [-1.2, 1.35, -0.5], k), 1.5 + 0.3 * Math.sin(t * 0.7)); }
  if (t < T.male) { const a = t * 1.3; return fly(add(EAR, [0.09 * Math.cos(a), 0.05 + 0.025 * Math.sin(a * 2), 0.09 * Math.sin(a)]), -a); }
  if (t < T.only) return { pos: EAR, yaw: 0, pitch: 0, p, macro: false, show: false };
  if (t < T.giant) { const k = seg(t, T.only, T.giant - 0.4); const a: V = [-1.6, 1.4, -0.4], b: V = add(EAR, [0.05, 0.12, 0.38]); return fly(add(lerp3(a, b, k), [0, Math.sin(k * Math.PI) * 0.2, 0]), yawTo(a, b)); }
  if (t < T.hand) { p.sad = 0.8; p.eyes = 1.1; return fly(add(EAR, [0.05, 0.13, 0.38]), Math.PI + 0.3); }
  if (t < T.wings) { const dodge = seg(t, 33.6, 34.0) * (1 - seg(t, 35.4, 36.4)); p.eyes = 1.15; p.sad = 1;
    const k = seg(t, 36.4, 38.2); return fly(lerp3(add(EAR, [0.05 + 0.25 * dodge, 0.13 + 0.15 * dodge, 0.38]), add(PERCH, [0, 0.02, 0]), k), Math.PI + 0.3); }
  if (t < T.land) {   // perched on the sheet, trembling, gentle
    p.fly = 0; p.tremble = t < T.pain ? 1 : 0.4; p.sad = 1; p.eyes = t < T.pain ? 1.05 : 0.8; p.tear = t > T.drop ? 0.6 : 0; p.headPitch = -0.2;
    return { pos: PERCH, yaw: 1.2, pitch: 0, p, macro: false, show: true };
  }
  if (t < T.slap) {   // lands on the arm (macro set)
    const k = seg(t, T.land, 49.9); p.fly = 1 - k; p.sad = 0.9; p.eyes = 0.9; p.sip = seg(t, 50.2, 50.8); p.tremble = 0.6;
    return { pos: add(LAND, [0, 0.05 * (1 - k), 0.12 * (1 - k)]), yaw: Math.PI + 0.3 + 0.3 * (1 - k), pitch: 0, p, macro: true, show: true };
  }
  if (t < T.world) { const hit = t > 51.75; p.squash = hit ? 1 : 0; p.eyes = hit ? 0 : 1.2; p.eggs = hit ? 1 - seg(t, 52.8, 54.3) : 1; p.sad = 1; p.tremble = hit ? 0 : 1;
    return { pos: LAND, yaw: Math.PI + 0.3, pitch: 0, p, macro: true, show: true }; }
  // dawn: gone; only the still spot remains (macro set)
  p.squash = 1; p.eyes = 0; p.eggs = 0;
  return { pos: LAND, yaw: Math.PI + 0.3, pitch: 0, p, macro: true, show: false };
}
function maleAt(t: number): QPose { const p = qRest(); p.phase = t * 30; p.sip = 0.8; p.eyes = 0.8; p.headPitch = 0.6 + 0.08 * Math.sin(t * 3); return p; }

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
type Cam = { pos: V; target: V; fov: number; roll?: number; macro?: boolean };
function camAt(t: number, mode: Mode, q: QAct): Cam {
  const qp = q.pos;
  const macroCam = (d: number, side: number, up: number, at: V = LAND): Cam => ({ pos: add(at, [side - 0.01, up, d]), target: add(at, [0, 0.003, 0]), fov: 34, macro: true });
  if (mode === "classic") {
    const tt = t < T.truth ? t : t - T.world + T.scratch;
    if (tt < 1.9) return { pos: [1.6, 1.25, 2.4], target: [0.3, 1.0, 0.7], fov: 40 };
    if (tt < T.scratch) return macroCam(0.07, 0.05, 0.035, PERCH);
    return { pos: [0.75, 1.35, 1.45], target: [0.3, 1.2, 0.68], fov: 36 };
  }
  if (mode === "memory") {
    if (t < T.land) { const k = seg(t, T.babies, T.land); return { pos: add(POT, [0.12, lerp(0.62, 0.75, k), 0.16]), target: add(POT, [0, 0.45 + 0.15 * k, 0]), fov: 40 }; }
    return { pos: add(qp, [0.02, -0.03, -0.06]), target: add(EAR, [0, 0.03, 0]), fov: 46 };
  }
  if (mode === "dawn") {
    if (t < T.remove) { const k = seg(t, T.life, T.remove); return { pos: lerp3([1.9, 1.7, 1.9], [1.6, 1.5, 1.5], k), target: [0.0, 0.7, -0.6], fov: 46 }; }
    if (t < T.everyone) return macroCam(0.08, 0.04, 0.04);
    if (t < T.before) return { pos: [-1.6, 1.25, 0.2], target: [-2.1, 1.25, -0.4], fov: 40 };
    const k = seg(t, T.before, END); return { pos: lerp3([1.4, 1.1, 1.3], [1.9, 2.3, 2.1], k), target: [-0.4, 0.9, -0.5], fov: 48 };
  }
  // night
  if (t < T.rewindEnd) return { pos: [1.6, 1.25, 2.4], target: [0.3, 1.0, 0.7], fov: 40 };
  if (t < T.mother) return { pos: add(qp, [0.07, 0.01, 0.05]), target: qp, fov: 30 };
  if (t < T.ear) return { pos: add(qp, [-0.02, 0.0, 0.08]), target: add(qp, [0, -0.003, -0.004]), fov: 28 };
  if (t < T.five) return { pos: add(EAR, [0.75, 0.45, 0.75]), target: add(EAR, [-0.05, 0.0, 0.1]), fov: 38 };
  if (t < T.male) return { pos: add(qp, [0.08, 0.01, 0.06]), target: add(qp, [-0.02, -0.005, -0.01]), fov: 32 };
  if (t < T.only) return { pos: add(FLOWER, [0.12, 0.05, 0.1]), target: add(FLOWER, [-0.06, 0.02, 0]), fov: 30 };
  if (t < T.giant) return { pos: add(qp, [0.14, 0.04, 0.12]), target: qp, fov: 34 };
  if (t < T.hand) return { pos: add(qp, [0.02, -0.02, 0.07]), target: add(EAR, [-0.05, 0.02, 0.1]), fov: 50 };
  if (t < T.wings) return { pos: [1.3, 1.25, -0.2], target: [0.3, 0.8, -0.8], fov: 40 };
  if (t < T.land) return { pos: add(PERCH, [0.05, 0.022, 0.035]), target: add(PERCH, [0, 0.006, 0]), fov: 32 };
  if (t < T.sleep) { const k = seg(t, T.slap, T.still); return { pos: add(LAND, [0.05 - 0.01 * k, 0.03 + 0.02 * k, 0.075]), target: add(LAND, [0, 0.003, 0]), fov: 34, macro: true }; }
  return { pos: [1.5, 1.3, 1.0], target: [0.3, 0.7, -0.6], fov: 42 };
}
const CameraRig: React.FC<{ cam: Cam }> = ({ cam }) => {
  const { camera } = useThree(); const c = camera as THREE.PerspectiveCamera;
  c.position.set(...cam.pos); c.fov = cam.fov; c.near = cam.macro || cam.fov <= 32 ? 0.002 : 0.02; c.far = 60; c.up.set(Math.sin(cam.roll ?? 0), Math.cos(cam.roll ?? 0), 0); c.lookAt(new THREE.Vector3(...cam.target)); c.updateProjectionMatrix();
  return null;
};

const Scene: React.FC<{ t: number }> = ({ t }) => {
  const mode = modeAt(t);
  const st = t >= T.truth && t < T.rewindEnd ? 0.3 : t;
  const m = manAt(st, t >= T.truth && t < T.rewindEnd ? "classic" : mode);
  const q = motherAt(st, mode);
  const cam = camAt(t, mode, q);
  const showMale = mode === "night" && t >= T.male && t < T.only;
  // the slapping palm over the macro arm (story and the classic opening)
  const classicT = t < T.truth ? t : -1;
  const palmK = mode === "classic" && classicT >= 0 ? (classicT < 1.1 ? seg(classicT, 0.4, 1.1) : 1 - seg(classicT, 1.9, 2.6)) : t >= T.slap - 0.1 && t < T.sleep ? (t < 51.75 ? seg(t, 51.0, 51.75) : 1 - seg(t, 52.4, 53.4)) : 0;
  return (
    <>
      <CameraRig cam={cam} />
      <World t={t} mode={mode} />
      <group position={m.pos} rotation={[0, m.yaw, 0]}><group position={[0, m.lie * 0.12, 0]} rotation={[-m.lie * Math.PI / 2, 0, 0]}><Human look={MAN_LOOK} p={m.p} /></group></group>
      {q.show ? <group position={q.pos} rotation={[q.pitch, q.yaw, 0]} scale={MQ}><Mosquito p={q.p} /></group> : null}
      {showMale ? <group position={[FLOWER[0] - 0.05, FLOWER[1] + 0.032, FLOWER[2]]} rotation={[0, -Math.PI / 2, 0]} scale={MQ * 0.9}><Mosquito p={maleAt(t)} male /></group> : null}
      {/* the macro set: a forearm-sized patch of skin, a hand's shadow and the palm */}
      {cam.macro ? <group>
        {palmK > 0 ? <group position={add(mode === "classic" ? PERCH : LAND, [0.0, 0.012 + 0.4 * (1 - palmK), 0.0])} rotation={[0, 0.25, 0.1 * (1 - palmK)]}><Palm skin={MAN_LOOK.skin} /></group> : null}
        {(mode === "dawn") ? <mesh position={add(LAND, [0, 0.0005, 0])} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.004, 12]} /><meshBasicMaterial color="#5a2a24" transparent opacity={0.6} /></mesh> : null}
      </group> : null}
      {/* "just one drop": a glowing red drop above her */}
      {mode === "night" && t >= T.drop && t < T.babies ? <group position={add(PERCH, [0, 0.03 + 0.002 * Math.sin(t * 4), 0])} scale={0.004 * (0.6 + 0.4 * seg(t, T.drop, T.drop + 0.5))}>
        <mesh position={[0, -0.3, 0]}><sphereGeometry args={[1, 16, 12]} /><meshStandardMaterial color="#c01020" emissive="#ff2030" emissiveIntensity={0.8} roughness={0.15} /></mesh>
        <mesh position={[0, 0.55, 0]}><coneGeometry args={[0.87, 1.4, 16]} /><meshStandardMaterial color="#c01020" emissive="#ff2030" emissiveIntensity={0.8} roughness={0.15} /></mesh>
        <mesh><sphereGeometry args={[2.4, 12, 10]} /><meshBasicMaterial color="#ff4050" transparent opacity={0.12} depthWrite={false} /></mesh>
      </group> : null}
      {/* imagined future: eggs on the water hatch and tiny ones fly up */}
      {mode === "memory" && t < T.land ? <group>
        {Array.from({ length: 30 }, (_, k) => <mesh key={"eg" + k} position={add(POT, [Math.cos(k * 2.4) * 0.03 * Math.sqrt(k / 30) * 2, 0.442, Math.sin(k * 2.4) * 0.03 * Math.sqrt(k / 30) * 2])} scale={[0.0025, 0.0025, 0.004]}><sphereGeometry args={[1, 6, 4]} /><meshStandardMaterial color="#2a2018" roughness={0.4} /></mesh>)}
        {Array.from({ length: 7 }, (_, k) => { const u = clamp((t - T.babies - 0.4 - k * 0.2) / 1.6); if (u <= 0) return null; const a = k * 0.9 + u * 3;
          return <group key={"bb" + k} position={add(POT, [Math.cos(a) * 0.08 * u, 0.46 + u * 0.32, Math.sin(a) * 0.08 * u])} scale={MQ * 0.6}><Mosquito p={{ ...qRest(), fly: 1, phase: t * 30 + k, eyes: 1 }} /></group>; })}
      </group> : null}
    </>
  );
};

// ------------------------------------------------------------------ overlays
const CUTS = [1.9, T.scratch, T.mother, T.ear, T.five, T.male, T.only, T.giant, T.hand, T.wings, T.land, T.slap, T.sleep, T.remove, T.everyone, T.before];
export const Machhar3D: React.FC = () => {
  const frame = useCurrentFrame(); const t = frame / FPS; const mode = modeAt(t);
  const sub = SUBS.find(([x, y]) => t >= x && t < y);
  const old = mode === "classic";
  const rewinding = t >= T.truth && t < T.rewindEnd;
  const slowmo = t >= T.five && t < T.male;
  const flick = old ? 0.94 + 0.06 * Math.sin(frame * 2.7) * Math.sin(frame * 1.3) : 1;
  const filter = old ? `sepia(0.6) saturate(0.7) contrast(1.12) brightness(${flick})` : mode === "memory" ? "sepia(0.3) saturate(1.2) brightness(1.08)" : mode === "dawn" ? "saturate(1.08) contrast(1.04)" : "saturate(0.95) contrast(1.08)";
  let dip = 0; for (const c of CUTS) dip = Math.max(dip, 1 - Math.abs(t - c) / 0.08);
  const whiteFlash = Math.max(0, 1 - Math.abs(t - T.rewindEnd) / 0.12, 1 - Math.abs(t - T.babies) / 0.12, 1 - Math.abs(t - T.noOne) / 0.12, 1 - Math.abs(t - T.life) / 0.2);
  const hit = t > 51.75 && t < 52.1 ? 1 - (t - 51.75) / 0.35 : 0;
  const fade = Math.min(clamp(t / 0.4), clamp((END - t) / 1.8));
  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <AbsoluteFill style={{ filter, transform: old ? `translate(${(Math.sin(frame * 7.1) * 2) | 0}px, ${(Math.sin(frame * 3.3) * 2) | 0}px)` : rewinding ? `translateX(${(Math.sin(frame * 11) * 8) | 0}px)` : hit > 0 ? `translate(${(Math.sin(frame * 13) * 18 * hit) | 0}px, ${(Math.sin(frame * 17) * 12 * hit) | 0}px)` : "none" }}>
        <ThreeCanvas width={1080} height={1920} shadows camera={{ fov: 40, position: [0, 2, 6] }}><Scene t={t} /></ThreeCanvas>
      </AbsoluteFill>
      {old ? <><AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(0,0,0,0) 40%, rgba(30,18,8,0.7) 100%)" }} />{Array.from({ length: 3 }, (_, k) => { const r = rng(frame * 7 + k); return r() < 0.5 ? <div key={k} style={{ position: "absolute", left: r() * 1080, top: 0, width: 2, height: 1920, background: "rgba(40,30,20,0.35)" }} /> : null; })}</> : null}
      {rewinding ? <div style={{ position: "absolute", top: 140, left: 80, fontSize: 70, color: "rgba(255,255,255,0.9)", fontFamily: "sans-serif", fontWeight: 900, letterSpacing: -8 }}>◀◀</div> : null}
      {mode === "memory" ? <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(255,220,160,0.12) 30%, rgba(120,70,20,0.45) 100%)" }} /> : null}
      {slowmo ? <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(0,0,0,0) 45%, rgba(60,0,0,0.5) 100%)", opacity: 0.6 + 0.4 * Math.abs(Math.sin(t * 4.5)) }} /> : null}
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(0,0,0,0) 55%, rgba(0,0,0,0.45) 100%)" }} />
      {sub ? <div style={{ position: "absolute", top: 1300, left: 60, right: 60, textAlign: "center", fontFamily: "'Noto Serif Devanagari', serif", fontWeight: 700, fontSize: 54, lineHeight: 1.4, color: "#faf6ee", WebkitTextStroke: "3px #0c0e18", paintOrder: "stroke fill", textShadow: "0 4px 14px rgba(0,0,0,0.75)" }}>{sub[2]}</div> : null}
      <AbsoluteFill style={{ backgroundColor: "#fff", opacity: Math.max(whiteFlash * 0.85, hit * 0.7) }} />
      <AbsoluteFill style={{ backgroundColor: "#000", opacity: Math.max(1 - fade, dip * 0.35) }} />
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ debug view: markers at the key spots
export const DebugView: React.FC = () => {
  const frame = useCurrentFrame();
  const views: Cam[] = [{ pos: [0.0, 1.9, -0.62], target: [0.0, 0.6, -0.63], fov: 40 }, { pos: [-0.9, 0.95, -0.63], target: [0.1, 0.72, -0.63], fov: 40 }, { pos: [0.0, 0.95, 0.4], target: [0.0, 0.72, -0.63], fov: 40 }];
  const cam = views[frame % 3];
  const marks: [V, string][] = [[EAR, "#ff0000"], [LAND, "#00ff00"], [PERCH, "#0000ff"]];
  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <ThreeCanvas width={1080} height={1920} shadows camera={{ fov: 40, position: [0, 2, 6] }}>
        <CameraRig cam={cam} />
        <World t={20} mode="dawn" />
        <group position={MAN} ><group position={[0, 0.12, 0]} rotation={[-Math.PI / 2, 0, 0]}><Human look={MAN_LOOK} p={manAt(20, "night").p} /></group></group>
        {Array.from({ length: 9 }, (_, k) => <mesh key={"gx" + k} position={[-0.2 + k * 0.05, 0.62, -0.63]}><boxGeometry args={[0.004, 0.004, 0.3]} /><meshBasicMaterial color={k === 4 ? "#ffffff" : "#ff00ff"} /></mesh>)}
        {marks.map(([p, c], k) => <mesh key={k} position={p}><sphereGeometry args={[0.02, 10, 8]} /><meshBasicMaterial color={c} /></mesh>)}
      </ThreeCanvas>
    </AbsoluteFill>
  );
};
