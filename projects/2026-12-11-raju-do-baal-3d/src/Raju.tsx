import * as THREE from "three";
import { useMemo } from "react";
import { ThreeCanvas } from "@remotion/three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { HLook, HPose, Human, hRest, seg, lerp, canvasTex, dirtTex, mudTex, strawTex, woodTex, plainMat, useGrass, useLeaves } from "./Real";
import { Act, Blob, Cam, CameraRig, Grade, OutdoorLight, Overlay, Sub, V, add, arc, faceCam, gradeFilter, headOf, layerTransform, lerp3, rotY, yawTo, Tree } from "./Stage";
import { Heart } from "./Croc";
import { Bush } from "./Bear";

// "Raju ke do baal" — friendship story. Our own original cartoon designs (not copies), 2K 1440x2560.
export const DURATION = 2178;
const FPS = 30;
const END = DURATION / FPS;
const PI = Math.PI;
const RES = 4 / 3;

const SUBS: Sub[] = [
  [0.0, 5.55, "दौलतपुर का राजू, जो नंगे पैर, नीली चड्डी में भीम के पीछे घूमता रहता था"],
  [5.6, 8.5, "लोग उसके सिर के सिर्फ़ दो बालों पर हँसते थे"],
  [8.6, 13.4, "पर किसी को नहीं पता था कि ये दो बाल भीम की जान बचाने की निशानी हैं"],
  [13.46, 16.6, "गाँव में सब भीम की ताक़त की तारीफ़ करते थे"],
  [16.7, 21.45, "राजू उसके पीछे चुपचाप खड़ा रहता, और लोग उसके दो बालों का मज़ाक उड़ाते"],
  [21.5, 23.1, "राजू हँसकर टाल देता"],
  [23.15, 26.25, "क्योंकि भीम उसका सबसे प्यारा दोस्त था"],
  [26.3, 29.95, "कई साल पहले की बात है, भीम जंगल से लौट रहा था"],
  [30.0, 34.25, "तभी झाड़ियों से मंगल सिंह ने उस पर ज़हर से बुझा तीर चला दिया"],
  [34.3, 37.4, "भीम को कुछ दिखा ही नहीं… पर राजू ने देख लिया था"],
  [37.5, 40.62, "उसने एक पल भी नहीं सोचा और भीम के आगे कूद पड़ा"],
  [40.62, 43.5, "तीर का ज़हर उसके शरीर में फैल गया"],
  [43.6, 47.5, "वैद्य जी ने रात भर इलाज किया, और राजू की जान तो बच गई"],
  [47.55, 52.05, "पर उस ज़हर के असर से उसके सिर के बाल हमेशा के लिए झड़ गए"],
  [52.1, 53.7, "बस दो बाल बचे रह गए"],
  [53.72, 56.05, "राजू ने ये बात किसी को नहीं बताई"],
  [56.1, 59.45, "उसे डर था कि भीम अपने आप को दोषी मानेगा"],
  [59.5, 63.5, "असल में वही दो बाल उसकी सच्ची दोस्ती की गवाही थे"],
  [63.55, 66.25, "दोस्ती का असली मतलब शोहरत नहीं होता"],
  [66.3, 71.4, "बल्कि वो होता है, जो कोई बिना कुछ कहे आपके लिए खो देता है"],
];

const T = {
  laugh: 5.74, kisi: 8.7, bheemJ: 11.0, nishani: 12.84, gaon: 13.46, chup: 16.76, mazaak: 19.38, hans: 21.56, dost: 23.22, pyara: 25.0,
  saal: 26.36, jungle: 27.68, jhaadi: 30.1, mangal: 31.14, teer: 33.6, dikha: 34.38, dekh: 35.94, socha: 37.58, kood: 39.52, hit: 40.68, zeher: 41.48,
  vaid: 43.68, bach: 45.64, jhad: 47.6, sir: 49.04, baal: 49.9, hamesha: 50.3, doB: 52.14, bataya: 53.74, darr: 56.16, doshi: 58.4,
  asal: 59.56, gawahi: 61.3, moral: 63.62, balki: 66.32, kho: 69.96,
};

// ------------------------------------------------------------------ grades and light
const gradeAt = (t: number): Grade => t < T.kisi ? "normal" : t < T.gaon ? "slowmo" : t < T.saal ? "normal" : t < T.jhaadi ? "memory" : t < T.vaid ? "slowmo" : t < T.bataya ? "night" : t < T.asal ? "normal" : "golden";
const lightAt = (t: number) => t < T.saal ? "day" : t < T.jhaadi ? "golden" : t < T.vaid ? "gloom" : t < T.bataya ? "night" : t < T.moral ? "golden" : "sunset";

// ------------------------------------------------------------------ cast (our own designs, new looks for this reel)
type Cast = { look: HLook; scale: [number, number, number] };
const RAJU: Cast = { look: { skin: "#c48c5e", hair: "#120a06", hairStyle: "bald", twoHairs: "#120a06", top: "#c48c5e", topStyle: "shirt", vest: "#f2b21c", bottom: "#2a5ad8", bottomStyle: "shorts" }, scale: [0.64, 0.6, 0.64] };
const RAJU_KID: Cast = { look: { ...RAJU.look, hairStyle: "kid", twoHairs: undefined }, scale: RAJU.scale };
const BHEEM: Cast = { look: { skin: "#9a663c", hair: "#120a06", hairStyle: "kid", top: "#9a663c", topStyle: "shirt", bottom: "#ff7a12", bottomStyle: "dhoti", vest: "#c0301e" }, scale: [0.76, 0.74, 0.76] };
const MANGAL: Cast = { look: { skin: "#7a4a2a", hair: "#0a0606", hairStyle: "short", top: "#3a2a4a", topStyle: "kurta", bottom: "#222226", bottomStyle: "pants", turban: "#18181c", moustache: "#0a0606", beard: "#0a0606", vest: "#6a1010", chappal: "plain" }, scale: [1.06, 1.04, 1.06] };
const VAID: Cast = { look: { skin: "#b88058", hair: "#ece8e0", hairStyle: "short", top: "#e8861a", topStyle: "kurta", bottom: "#f2ead6", bottomStyle: "dhoti", beard: "#f0ece4", moustache: "#f0ece4", chappal: "plain" }, scale: [1, 0.98, 1] };
const SKINS = ["#a8744a", "#8a5a38", "#c08a5e", "#7a4e30", "#b58258"];
const TOPS = ["#c84a2a", "#2a6a8a", "#d8a030", "#6a3a8a", "#3a7a4a", "#b83a5a", "#4a5aa8"];
const VILL: Cast[] = Array.from({ length: 10 }, (_, k) => {
  const skin = SKINS[(k + 2) % 5], top = TOPS[(k + 1) % 7], top2 = TOPS[(k + 4) % 7];
  if (k % 4 === 3) return { look: { skin, hair: "#140c08", hairStyle: k % 8 === 3 ? "kidgirl" : "kid", top, topStyle: k % 8 === 3 ? "frock" : "shirt", bottom: k % 8 === 3 ? top : "#5a4a3a", bottomStyle: "shorts" }, scale: [0.64, 0.64, 0.64] } as Cast;
  if (k % 3 === 1) return { look: { skin, hair: "#140c08", hairStyle: "bun", top: top2, topStyle: "blouse", bottom: top, bottomStyle: "saree", pallu: top, bindi: true }, scale: [0.95, 0.93, 0.95] } as Cast;
  return { look: { skin, hair: k % 5 === 0 ? "#d8d4cc" : "#140c08", hairStyle: "short", top, topStyle: "kurta", bottom: "#ece4d0", bottomStyle: "dhoti", turban: k % 2 === 0 ? TOPS[(k + 3) % 7] : undefined, moustache: "#1a120c", chappal: "plain" }, scale: [1, 1, 1] } as Cast;
});
const CROWD: V[] = [[2.6, 0, -0.4], [2.4, 0, -2.0], [1.4, 0, -3.0], [0.0, 0, -3.3], [-1.5, 0, -3.0], [3.3, 0, 0.9], [3.4, 0, -1.4], [2.4, 0, -3.8], [-2.6, 0, -2.2], [0.9, 0, -4.2]];

// ------------------------------------------------------------------ poses
type A = Act & { c: Cast; spin?: number; roll?: number; hairGlow?: number };
const mk = (c: Cast, pos: V, yaw: number, p: HPose = hRest(), extra: Partial<A> = {}): A => ({ c, pos, yaw, p, s: c.scale[1], ...extra });
const breathe = (p: HPose, t: number, k = 0) => { p.spine += 0.025 * Math.sin(t * 2 + k); p.headYaw += 0.06 * Math.sin(t * 0.7 + k); p.eyes = (t * 0.37 + k * 0.13) % 1 < 0.04 ? 0.1 : p.eyes; };
const cheer = (p: HPose, t: number, k = 0) => { const w = Math.sin(t * 9 + k); p.armL = [-2.5 + 0.3 * w, -0.35]; p.armR = [-2.5 - 0.3 * w, 0.35]; p.elbowL = p.elbowR = -0.35; p.smile = 1; p.mouth = 0.45 + 0.3 * Math.abs(w); p.eyes = 0.85; };
const laughPoint = (p: HPose, t: number, k = 0) => { const w = Math.sin(t * 13 + k); p.smile = 1; p.mouth = 0.55 + 0.25 * w; p.eyes = 0.25; p.spine = 0.1 + 0.06 * w; p.headPitch = -0.12 + 0.08 * w; p.armR = [-1.45, 0.05]; p.elbowR = -0.1; p.armL = [0.35, -0.15]; p.elbowL = -1.7; };
const overhead = (p: HPose) => { p.armL = [-2.95, -0.22]; p.armR = [-2.95, 0.22]; p.elbowL = p.elbowR = -0.25; };
const walkP = (p: HPose, phase: number, amt = 1) => { p.walk = amt; p.phase = phase; };
const shh = (p: HPose) => { p.armR = [0.5, -0.1]; p.elbowR = -2.35; p.headPitch = 0.15; };
const wave = (p: HPose, t: number) => { p.armL = [-2.2, -0.5]; p.elbowL = -0.6 - 0.35 * Math.sin(t * 10); };

// ------------------------------------------------------------------ props and signs
const glyphTex = (txt: string, col: string) => canvasTex("g" + txt + col, 256, (x, n) => { x.clearRect(0, 0, n, n); x.font = "900 190px sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.lineJoin = "round"; x.lineWidth = 20; x.strokeStyle = "#1a1008"; x.strokeText(txt, n / 2, n / 2 + 10); x.fillStyle = col; x.fillText(txt, n / 2, n / 2 + 10); });
const eyeTex = () => canvasTex("eyeSign", 256, (x, n) => { x.clearRect(0, 0, n, n); x.lineWidth = 14; x.strokeStyle = "#1a1008"; x.fillStyle = "#ffffff"; x.beginPath(); x.moveTo(20, 128); x.quadraticCurveTo(128, 20, 236, 128); x.quadraticCurveTo(128, 236, 20, 128); x.closePath(); x.fill(); x.stroke(); x.fillStyle = "#3a7ad8"; x.beginPath(); x.arc(128, 128, 46, 0, 7); x.fill(); x.fillStyle = "#0a0a10"; x.beginPath(); x.arc(128, 128, 22, 0, 7); x.fill(); x.fillStyle = "#fff"; x.beginPath(); x.arc(142, 112, 10, 0, 7); x.fill(); });
const glowTex = () => canvasTex("glowR", 128, (x, n) => { x.clearRect(0, 0, n, n); const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.35, "rgba(255,255,255,0.45)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(0, 0, n, n); });
const Sign: React.FC<{ tex: THREE.Texture; at: V; s: number; o?: number }> = ({ tex, at, s, o = 1 }) => o <= 0.01 ? null : (
  <sprite position={at} scale={[s, s, 1]} renderOrder={5}><spriteMaterial map={tex} transparent opacity={o} depthTest={false} /></sprite>
);
const Glow: React.FC<{ at: V; s: number; c: string; o?: number }> = ({ at, s, c, o = 1 }) => o <= 0.01 ? null : (
  <sprite position={at} scale={[s, s, 1]}><spriteMaterial map={glowTex()} color={c} transparent opacity={o} blending={THREE.AdditiveBlending} depthWrite={false} /></sprite>
);
const rockGeo = () => { const g = new THREE.IcosahedronGeometry(1, 3); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const f = 1 + 0.12 * Math.sin(3 * x + 1) * Math.sin(4 * y) + 0.1 * Math.sin(5 * z + 2); p.setXYZ(i, x * f, y * f, z * f); } g.computeVertexNormals(); return g; };
const Boulder: React.FC<{ at: V; spin: number }> = ({ at, spin }) => {
  const g = useMemo(rockGeo, []); const m = useMemo(() => new THREE.MeshStandardMaterial({ map: mudTex(2, "#8a8072"), color: "#ffffff", roughness: 0.95 }), []);
  return <mesh geometry={g} material={m} position={at} rotation={[0.2, spin, 0.1]} scale={[0.5, 0.4, 0.45]} />;
};
// poisoned arrow: built along +z, tip at z = +0.36
const Arrow: React.FC<{ at: V; dir: V; glow: number }> = ({ at, dir, glow }) => {
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...dir).normalize());
  return <group position={at} quaternion={q}>
    <mesh rotation={[PI / 2, 0, 0]}><cylinderGeometry args={[0.008, 0.008, 0.72, 8]} /><meshStandardMaterial color="#6a4422" roughness={0.8} /></mesh>
    <mesh position={[0, 0, 0.38]} rotation={[PI / 2, 0, 0]}><coneGeometry args={[0.022, 0.08, 10]} /><meshStandardMaterial color="#2a3a2a" metalness={0.6} roughness={0.3} emissive="#40ff60" emissiveIntensity={0.8 * glow} /></mesh>
    {[0, 1, 2].map((k) => <mesh key={k} position={[0, 0, -0.32]} rotation={[0, 0, (k * 2 * PI) / 3]}><boxGeometry args={[0.002, 0.045, 0.1]} /><meshStandardMaterial color="#d8d0c0" roughness={0.9} /></mesh>)}
    <Glow at={[0, 0, 0.38]} s={0.22 * glow} c="#40ff60" o={glow} />
  </group>;
};
const Bow: React.FC<{ at: V; yaw: number; draw: number }> = ({ at, yaw, draw }) => (
  <group position={at} rotation={[0, yaw, 0]}>
    <mesh rotation={[0, PI / 2, 0]}><torusGeometry args={[0.42, 0.014, 6, 24, PI * 0.9]} /><meshStandardMaterial color="#4a2a14" roughness={0.7} /></mesh>
    {[-1, 1].map((s) => { const top: V = [0, s * 0.415, Math.cos(PI * 0.45) * 0.42 * 0 + 0.06]; const mid: V = [0, 0, -0.05 - 0.28 * draw]; const len = Math.hypot(top[1] - mid[1], top[2] - mid[2]); const ang = Math.atan2(top[2] - mid[2], top[1] - mid[1]);
      return <mesh key={s} position={[0, (top[1] + mid[1]) / 2, (top[2] + mid[2]) / 2]} rotation={[ang, 0, 0]}><cylinderGeometry args={[0.002, 0.002, len, 4]} /><meshBasicMaterial color="#e8e0d0" /></mesh>; })}
  </group>
);
// charpai (string cot)
const Cot: React.FC<{ at: V }> = ({ at }) => {
  const rope = useMemo(() => new THREE.MeshStandardMaterial({ map: canvasTex("cotweave", 128, (x, n) => { x.fillStyle = "#c8a870"; x.fillRect(0, 0, n, n); x.strokeStyle = "#8a6a3a"; x.lineWidth = 3; for (let i = -n; i < n * 2; i += 12) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + n, n); x.stroke(); x.beginPath(); x.moveTo(i + n, 0); x.lineTo(i, n); x.stroke(); } }), roughness: 1 }), []);
  const wood = plainMat("#5a3a1e", 0.8);
  return <group position={at}>
    <mesh position={[0, 0.44, 0]} material={rope}><boxGeometry args={[1.7, 0.03, 0.8]} /></mesh>
    {[[-0.85, 0], [0.85, 0]].map(([x], k) => <mesh key={"r" + k} position={[x, 0.44, 0]} material={wood}><boxGeometry args={[0.06, 0.07, 0.86]} /></mesh>)}
    {[-0.4, 0.4].map((z, k) => <mesh key={"s" + k} position={[0, 0.44, z]} material={wood}><boxGeometry args={[1.76, 0.07, 0.06]} /></mesh>)}
    {[[-0.82, -0.37], [0.82, -0.37], [-0.82, 0.37], [0.82, 0.37]].map(([x, z], k) => <mesh key={"l" + k} position={[x, 0.22, z]} material={wood}><cylinderGeometry args={[0.04, 0.035, 0.44, 8]} /></mesh>)}
  </group>;
};
const Diya: React.FC<{ at: V; t: number }> = ({ at, t }) => {
  const f = 0.85 + 0.15 * Math.sin(t * 13) * Math.sin(t * 7.7);
  return <group position={at}>
    <mesh><cylinderGeometry args={[0.06, 0.035, 0.04, 14]} /><meshStandardMaterial color="#a8522a" roughness={0.9} /></mesh>
    <Glow at={[0, 0.07, 0]} s={0.22 * f} c="#ffb040" /><Glow at={[0, 0.06, 0]} s={0.07} c="#fff0c0" />
    <pointLight position={[0, 0.2, 0]} intensity={22 * f} distance={8} decay={1.6} color="#ffa040" />
  </group>;
};

// ------------------------------------------------------------------ sets
const Hut: React.FC<{ at: V; s?: number; yaw: number; wall: THREE.Material; roof: THREE.Material }> = ({ at, s = 1, yaw, wall, roof }) => (
  <group position={at} rotation={[0, yaw, 0]} scale={s}>
    <mesh position={[0, 0.85, 0]} material={wall}><cylinderGeometry args={[1.4, 1.45, 1.7, 24]} /></mesh>
    <mesh position={[0, 2.35, 0]} material={roof}><coneGeometry args={[1.95, 1.5, 24]} /></mesh>
    <mesh position={[0, 0.65, 1.4]}><boxGeometry args={[0.6, 1.2, 0.12]} /><meshStandardMaterial color="#2a1a10" roughness={1} /></mesh>
    <mesh position={[0, 1.32, 1.43]}><boxGeometry args={[0.8, 0.12, 0.1]} /><meshStandardMaterial color="#6a4020" roughness={0.9} /></mesh>
  </group>
);
const useMats = () => ({
  wall: useMemo(() => new THREE.MeshStandardMaterial({ map: mudTex(2, "#c8986a"), roughness: 0.95, color: "#ffffff" }), []),
  roof: useMemo(() => new THREE.MeshStandardMaterial({ map: strawTex(3), roughness: 1, color: "#ffffff" }), []),
  ground: useMemo(() => new THREE.MeshStandardMaterial({ map: dirtTex(40, "#9a7a52"), roughness: 1, color: "#ffffff" }), []),
});
const HUTS: [V, number][] = [[[-7.5, 0, -8], 1], [[-2.6, 0, -10.5], 1.1], [[3.6, 0, -10], 1], [[8.8, 0, -6.2], 1.05], [[-10.5, 0, -2.6], 1], [[11, 0, -0.5], 1], [[-9.5, 0, 8.5], 1], [[9.5, 0, 9], 1.1], [[-12.5, 0, 3.5], 0.95], [[13, 0, 5], 1]];
const Village: React.FC = () => {
  const { wall, roof, ground } = useMats();
  const ring = useMemo(() => new THREE.MeshStandardMaterial({ map: mudTex(4, "#b0603c"), roughness: 0.95, color: "#ffffff" }), []);
  const rim = useMemo(() => new THREE.MeshStandardMaterial({ map: strawTex(8), roughness: 1, color: "#e8d8a0" }), []);
  const grass = useGrass(1600, 41, (r) => { const x = -16 + r() * 32, z = -13 + r() * 26; if (Math.hypot(x, z) < 5.6) return null; return [x, z]; }, 0.3, "#7a9040");
  const leaves = useLeaves([{ c: [-6.5, 4.6, -5.5], r: 2.6, n: 340 }, { c: [-4.6, 4.0, -4.6], r: 1.8, n: 200 }, { c: [7.2, 4.3, -7.6], r: 2.3, n: 280 }, { c: [-8, 4.2, 6], r: 2.2, n: 240 }], 77, 0.5);
  return (
    <group>
      <mesh rotation={[-PI / 2, 0, 0]} material={ground}><planeGeometry args={[220, 220]} /></mesh>
      <mesh position={[0, 0.03, -0.6]} material={ring}><cylinderGeometry args={[2.5, 2.55, 0.06, 64]} /></mesh>
      <mesh position={[0, 0.07, -0.6]} rotation={[PI / 2, 0, 0]} material={rim}><torusGeometry args={[2.55, 0.09, 8, 64]} /></mesh>
      {HUTS.map(([at, s], k) => <Hut key={"h" + k} at={at} s={s} yaw={yawTo(at, [0, 0, 0])} wall={wall} roof={roof} />)}
      <Tree at={[-6, 0, -5.2]} h={4.2} branches={[[2.6, [-7.2, 4.0, -5.8]], [2.9, [-4.6, 4.0, -4.6]], [3.2, [-6.2, 4.8, -6.6]]]} />
      <Tree at={[7.4, 0, -7.4]} h={4} branches={[[2.8, [8.2, 4.0, -7.0]], [3.0, [6.6, 4.2, -8.0]]]} />
      <Tree at={[-8, 0, 6]} h={3.8} branches={[[2.6, [-8.6, 3.9, 6.5]], [2.8, [-7.2, 4.0, 5.6]]]} />
      <primitive object={grass} /><primitive object={leaves} />
      {[[-60, -90, 30], [10, -110, 42], [70, -85, 30], [-90, 20, 36], [90, 30, 34], [0, 90, 40]].map(([x, z, r], k) => <mesh key={"hill" + k} position={[x, -r * 0.72, z]} scale={[r * 1.6, r, r]} material={plainMat("#5a6e40", 1)}><sphereGeometry args={[1, 24, 12]} /></mesh>)}
    </group>
  );
};
// jungle path (x = JX), path along x at z = 0, Mangal's bushes at z = -2.4
const JX = 200;
const JTREES: [number, number, number][] = [[-7, -5, 5.2], [-3.5, -6.5, 5.8], [0.5, -7, 6.2], [4, -5.8, 5.4], [7.5, -6.8, 6], [-6, 4.5, 5.4], [-2, 5.5, 6], [2.5, 4.8, 5.6], [6.5, 5.2, 5.8], [10, -4, 5], [-10, -3.5, 5.4], [11, 3.5, 5.4], [-10.5, 3, 5]];
const Jungle: React.FC = () => {
  const ground = useMemo(() => new THREE.MeshStandardMaterial({ map: dirtTex(30, "#5a6a34"), roughness: 1, color: "#ffffff" }), []);
  const path = useMemo(() => new THREE.MeshStandardMaterial({ map: dirtTex(12, "#9a7a52"), roughness: 1, color: "#ffffff" }), []);
  const grass = useGrass(2600, 9, (r) => { const x = -14 + r() * 28, z = -10 + r() * 18; if (Math.abs(z) < 0.9) return null; return [x, z]; }, 0.45, "#5a8a2a");
  const leaves = useLeaves(([] as { c: V; r: number; n: number }[]).concat(...JTREES.map(([x, z, h], k) => [{ c: [x, h, z] as V, r: 2.4, n: 300 }, { c: [x + (k % 2 ? 1.2 : -1.2), h - 0.8, z + 0.6] as V, r: 1.6, n: 160 }])), 33, 0.5);
  return (
    <group position={[JX, 0, 0]}>
      <mesh rotation={[-PI / 2, 0, 0]} material={ground}><planeGeometry args={[200, 200]} /></mesh>
      <mesh rotation={[-PI / 2, 0, 0]} position={[0, 0.01, 0]} material={path}><planeGeometry args={[60, 1.8]} /></mesh>
      <group position={[-JX, 0, 0]}>{JTREES.map(([x, z, h], k) => <Tree key={k} at={[JX + x, 0, z]} h={h - 1} branches={[[h * 0.55, [JX + x + 1.2, h - 0.6, z + 0.4]], [h * 0.6, [JX + x - 1.1, h - 0.4, z - 0.3]]]} />)}</group>
      <primitive object={grass} position={[0, 0, 0]} />
      <group position={[-JX, 0, 0]}><primitive object={leaves} /></group>
      {[-1.6, -0.6, 0.6, 1.5, 2.6, -2.8, 3.8].map((x, k) => <group key={"b" + k} position={[x, 0, -2.3 - (k % 2) * 0.3]}><Bush s={1.0 + (k % 3) * 0.12} seed={k} /></group>)}
      {[[-60, -70, 26], [20, -90, 34], [60, 40, 30], [-50, 50, 28]].map(([x, z, r], k) => <mesh key={"hill" + k} position={[x, -r * 0.7, z]} scale={[r * 1.6, r, r]} material={plainMat("#3e5a2e", 1)}><sphereGeometry args={[1, 24, 12]} /></mesh>)}
    </group>
  );
};
// vaid's hut at night (x = NX)
const NX = 400;
const Night: React.FC<{ t: number }> = ({ t }) => {
  const { wall, roof } = useMats();
  const ground = useMemo(() => new THREE.MeshStandardMaterial({ map: dirtTex(30, "#6a5a42"), roughness: 1, color: "#ffffff" }), []);
  const stars = useMemo(() => { const g = new THREE.BufferGeometry(); const a: number[] = []; for (let i = 0; i < 600; i++) { const th = Math.random() * PI * 2, ph = 0.15 + Math.random() * 1.2; a.push(Math.cos(th) * Math.cos(ph) * 120, Math.sin(ph) * 120, Math.sin(th) * Math.cos(ph) * 120); } g.setAttribute("position", new THREE.Float32BufferAttribute(a, 3)); return g; }, []);
  return (
    <group position={[NX, 0, 0]}>
      <color attach="background" args={["#0a1228"]} />
      <fog attach="fog" args={["#0a1228", 12, 60]} />
      <ambientLight intensity={0.35} color="#4a5a9a" />
      <directionalLight position={[-6, 10, 4]} intensity={0.55} color="#9ab0ff" />
      <points geometry={stars}><pointsMaterial color="#ffffff" size={0.35} sizeAttenuation /></points>
      <Glow at={[-14, 16, -40]} s={9} c="#dfe8ff" /><mesh position={[-14, 16, -41]}><sphereGeometry args={[2.2, 24, 16]} /><meshBasicMaterial color="#f4f2e6" /></mesh>
      <mesh rotation={[-PI / 2, 0, 0]} material={ground}><planeGeometry args={[200, 200]} /></mesh>
      <Hut at={[0.2, 0, -3.6]} yaw={0} wall={wall} roof={roof} />
      <Hut at={[-5.5, 0, -5]} yaw={0.5} s={0.9} wall={wall} roof={roof} />
      <Cot at={[0, 0, 0]} />
      <pointLight position={[0.3, 1.4, 1.2]} intensity={6} distance={4} decay={1.5} color="#ffb870" />
      <mesh position={[1.25, 0.2, 0.25]}><cylinderGeometry args={[0.18, 0.2, 0.4, 12]} /><meshStandardMaterial map={woodTex()} roughness={0.9} /></mesh>
      <Diya at={[1.25, 0.42, 0.25]} t={t} />
      {/* herb pots */}
      {[[1.6, -0.4], [1.85, -0.1], [1.55, 0.7]].map(([x, z], k) => <group key={k} position={[x, 0, z]}><mesh position={[0, 0.1, 0]}><sphereGeometry args={[0.13, 14, 10]} /><meshStandardMaterial color="#9a4a24" roughness={0.9} /></mesh><mesh position={[0, 0.22, 0]}><sphereGeometry args={[0.09, 10, 8]} /><meshStandardMaterial color="#3a7a2a" roughness={1} /></mesh></group>)}
      <Tree at={[4.5, 0, -4]} h={4} branches={[[2.6, [5.5, 3.8, -4.5]], [2.8, [3.6, 4.0, -3.6]]]} />
    </group>
  );
};

// ------------------------------------------------------------------ story
type World = { raju: A; bheem: A; mangal?: A; vaid?: A; crowd: A[]; rock?: { at: V; spin: number }; arrow?: { at: V; dir: V; glow: number }; bow?: { at: V; yaw: number; draw: number };
  heart: number; heartAt?: V; eye: number; q: number; poison: number; hairFall: number; hairGlow: number };
const crowdAct = (t: number, mode: "cheer" | "laugh" | "idle" | "q" | "hide", focus: V): A[] => CROWD.map((pos, k) => {
  const p = hRest(); breathe(p, t, k);
  if (mode === "cheer") cheer(p, t, k * 1.7); else if (mode === "laugh") laughPoint(p, t, k * 1.3); else if (mode === "q") { p.brow = 0.6; p.headRoll = 0.15 * Math.sin(k); }
  const hop = mode === "cheer" ? 0.05 * Math.abs(Math.sin(t * 9 + k * 1.7)) : 0;
  return mk(VILL[k], [pos[0], hop, pos[2]], yawTo(pos, focus), p, { show: mode !== "hide" });
});
// village path walk
const W0: V = [-5.5, 0, 3.0], W1: V = [0.3, 0, 0.9];
const WD = (() => { const d = [W1[0] - W0[0], 0, W1[2] - W0[2]]; const l = Math.hypot(d[0], d[2]); return [d[0] / l, 0, d[2] / l] as V; })();
const WYAW = Math.atan2(WD[0], WD[2]);
const RAJ1: V = add(W1, [-WD[0] * 1.25, 0, -WD[2] * 1.25]);
const RAJB: V = [-0.9, 0, -1.9]; // behind Bheem at the akhada
const BH: V = [0.4, 0, -0.5];

function present(t: number): World {
  const bp = hRest(), rp = hRest(); breathe(bp, t, 1); breathe(rp, t, 3);
  let bpos: V = W1, byaw = WYAW, rpos: V = RAJ1, ryaw = WYAW;
  let crowdMode: "cheer" | "laugh" | "idle" | "q" = "idle"; let rock: World["rock"] | undefined; let heart = 0; let q = 0; let hairGlow = 0; let heartAt: V | undefined;
  rp.smile = 0.5; bp.smile = 0.5;
  if (t < 5.6) {
    const k = seg(t, 0, 5.6) * 0.999;
    bpos = lerp3(W0, W1, k); rpos = add(bpos, [-WD[0] * 1.25, 0, -WD[2] * 1.25]);
    walkP(bp, t * 8, k < 0.995 ? 1 : 0); walkP(rp, t * 10 + 1, k < 0.995 ? 1 : 0); rp.smile = 0.8; bp.smile = 0.6; rp.headYaw = 0.2 * Math.sin(t * 1.5);
  } else if (t < T.gaon) {
    ryaw = WYAW + 0.6; byaw = WYAW - 0.4;
    if (t < T.kisi) { crowdMode = "laugh"; rp.smile = 0.3; rp.brow = 0.3; rp.headYaw = 0.4 * Math.sin(t * 2); }
    else { crowdMode = "q"; q = seg(t, T.kisi, T.kisi + 0.4); rp.smile = 0.4; rp.eyes = 0.8; hairGlow = seg(t, T.kisi + 0.5, T.kisi + 1.5); byaw = yawTo(bpos, rpos); bp.smile = 0.7; heart = seg(t, T.nishani - 0.2, T.nishani + 0.4); heartAt = add(lerp3(bpos, rpos, 0.5), [0, 1.35, 0]); }
  } else if (t < T.saal) {
    bpos = BH; byaw = 0.25; rpos = RAJB; ryaw = 0.35;
    const lift = seg(t, T.gaon, T.gaon + 0.9);
    rock = { at: [BH[0] + lerp(0.55, 0, lift), lerp(0.4, 1.75, lift), BH[2] + lerp(0.5, 0.05, lift)], spin: 0.3 };
    if (lift > 0 && t < T.dost - 0.4) { overhead(bp); bp.smile = 1; bp.mouth = 0.3; }
    crowdMode = t < T.chup ? "cheer" : t < T.mazaak ? "idle" : t < T.dost ? "laugh" : "idle";
    rp.smile = t < T.hans ? 0.15 : 0.9; rp.brow = t < T.hans ? 0.25 : 0;
    if (t >= T.chup && t < T.hans) { rp.headYaw = 0.25; rp.eyes = 0.7; rp.headPitch = 0.1; }
    if (t >= T.hans && t < T.dost) { wave(rp, t); rp.mouth = 0.4; rp.eyes = 0.35; }
    if (t >= T.dost - 0.4) {
      const down = seg(t, T.dost - 0.4, T.dost + 0.2); const walk = seg(t, T.dost + 0.2, T.dost + 1.3);
      rock = { at: [BH[0] + 0.7 * down, lerp(1.75, 0.4, down), BH[2] + 0.4 * down], spin: 0.3 };
      if (down < 1) overhead(bp);
      const target: V = add(RAJB, [0.48, 0, 0.05]);
      bpos = lerp3(BH, target, walk); byaw = walk > 0 && walk < 1 ? yawTo(BH, target) : walk >= 1 ? lerp(-0.5, 0.2, seg(t, T.dost + 1.3, T.dost + 1.7)) : 0.25;
      if (walk > 0 && walk < 1) walkP(bp, t * 10);
      if (walk >= 1) { bp.armR = [0.0, 0.5]; bp.elbowR = -0.3; bp.smile = 1; bp.headRoll = 0.15; bp.headYaw = 0.25; rp.smile = 1; rp.eyes = 0.4; rp.mouth = 0.3; ryaw = 0.1; rp.headRoll = -0.12; }
      heart = seg(t, T.pyara - 0.3, T.pyara + 0.3); heartAt = add(RAJB, [0.25, 1.3, 0.1]);
    }
  } else {
    bpos = BH; byaw = 0.25; rpos = RAJB; ryaw = 0.35; crowdMode = "idle";
  }
  const focus = crowdMode === "cheer" ? bpos : rpos;
  return { raju: mk(RAJU, rpos, ryaw, rp, { hairGlow }), bheem: mk(BHEEM, bpos, byaw, bp), crowd: crowdAct(t, crowdMode, focus), rock, heart, heartAt, eye: 0, q, poison: 0, hairFall: 0, hairGlow };
}

// jungle (memory): Bheem walks along x, slow motion while the arrow flies
const bheemX = (t: number) => -4.2 + 0.55 * (Math.min(t, 33.84) - T.jungle) + 0.14 * Math.max(0, Math.min(t, 41.2) - 33.84) + 0.55 * Math.max(0, t - 41.2);
const MP: V = [JX + 0.0, 0, -3.1];
const rajuJ = (t: number): { pos: V; jump: number; run: number } => {
  const xs = bheemX(Math.min(t, T.dekh)) - 1.7;
  if (t < T.dekh) return { pos: [JX + bheemX(t) - 1.7, 0, 0.05], jump: 0, run: 0 };
  if (t < T.socha) return { pos: [JX + xs, 0, 0.05], jump: 0, run: 0 };
  const stand: V = [JX + bheemX(T.kood) - 0.75, 0, -0.25];
  if (t < T.kood) { const k = seg(t, T.socha, T.kood); return { pos: lerp3([JX + xs, 0, 0.05], stand, k), jump: 0, run: 1 }; }
  const land: V = [JX + bheemX(41.2) - 0.15, 0, -0.95];
  const k = seg(t, T.kood, 41.2);
  return { pos: arc(stand, land, Math.min(k, 1), 0.55), jump: k, run: 0 };
};
const HIT = (() => { const r = rajuJ(T.hit); return add(r.pos, [0.04, 0.5, 0.05]) as V; })();
const BOW: V = add(MP, [0.25, 1.3, 0.35]);
function jungle(t: number): World {
  const bp = hRest(), rp = hRest(), mp = hRest(); breathe(bp, t, 1); breathe(rp, t, 2);
  const slow = t >= 33.84 && t < 41.2;
  const bpos: V = [JX + bheemX(t), 0, 0]; walkP(bp, bheemX(t) * 7.5); bp.smile = 0.6; bp.headYaw = 0.15 * Math.sin(t * 0.8); bp.mouth = t >= T.dikha && t < T.dekh ? 0.15 + 0.1 * Math.sin(t * 6) : 0;
  const r = rajuJ(t); let rpos = r.pos; let ryaw = PI / 2; let lie = 0; let poison = 0; let eye = 0;
  if (t < T.dekh) { walkP(rp, (bheemX(t) - 1.7) * 9 + 1); rp.smile = 0.7; }
  else if (t < T.socha) { rp.eyes = 1.25; rp.brow = 0.9; rp.mouth = 0.6; rp.smile = -0.2; ryaw = yawTo(rpos, BOW) * 0.6 + (PI / 2) * 0.4; rp.headYaw = 0.5; eye = seg(t, T.dekh, T.dekh + 0.3) * (1 - seg(t, T.socha - 0.3, T.socha)); }
  else if (t < T.kood) { walkP(rp, t * 9, 1.4); rp.anger = 0.4; rp.brow = 0.6; rp.mouth = 0.4; rp.armL = [-1.0, -0.2]; rp.armR = [0.6, 0.2]; ryaw = yawTo(rpos, [rpos[0] + 1, 0, rpos[2] - 0.3]); }
  else if (t < T.hit) { ryaw = yawTo(rpos, BOW) + 0.4; rp.armL = [-2.4, -0.9]; rp.armR = [-2.4, 0.9]; rp.elbowL = rp.elbowR = -0.2; rp.mouth = 0.7; rp.brow = 0.7; rp.eyes = 1.1; }
  else {
    // hit: lands and falls, poison spreads
    const fall = seg(t, T.hit + 0.3, T.hit + 0.9);
    ryaw = yawTo(rpos, BOW) + 0.4; rp.eyes = lerp(1.2, 0.15, fall); rp.mouth = 0.6; rp.brow = 0.9; rp.smile = -0.5; rp.armR = [-0.5, -0.1]; rp.elbowR = -2.0;
    if (fall >= 1) { lie = 1; ryaw = PI * 0.9; rp.armL = [0.1, -0.5]; rp.armR = [-0.6, 0.2]; rp.elbowR = -1.6; }
    poison = seg(t, T.hit, T.zeher + 0.6);
  }
  // Mangal crouched behind the bushes with a bow
  const aimYaw = yawTo(MP, [JX + bheemX(Math.min(t, T.teer)) + 0.4, 0, 0]);
  const draw = t < T.mangal ? 0 : t < T.teer ? seg(t, T.mangal, T.teer - 0.2) : 0;
  mp.spine = 0.15; mp.anger = 0.7; mp.brow = -0.4; mp.smile = t < T.teer ? 0.6 : 0.9; mp.eyes = 0.75; mp.armL = [-1.45, 0.05]; mp.elbowL = -0.05; mp.armR = [-1.4, -0.05]; mp.elbowR = lerp(-0.4, -2.3, draw); mp.headYaw = 0.1;
  if (t > T.hit + 1) { mp.armL = [0, 0.1]; mp.armR = [0, -0.1]; }
  const mangal = mk(MANGAL, t > T.hit + 1 ? lerp3(MP, add(MP, [-3, 0, -3]), seg(t, T.hit + 1, T.hit + 2.5)) : MP, t > T.hit + 1 ? PI + 0.8 : aimYaw, mp);
  if (t > T.hit + 1) walkP(mp, t * 12, 1);
  // arrow: released at "teer", crawls in slow motion to Raju's chest
  let arrow: World["arrow"];
  const dir: V = [HIT[0] - BOW[0], HIT[1] - BOW[1], HIT[2] - BOW[2]];
  if (t >= T.mangal && t < T.teer + 0.24) { const back = 0.28 * draw; arrow = { at: add(BOW, [Math.sin(aimYaw) * (0.2 - back), 0, Math.cos(aimYaw) * (0.2 - back)]), dir: [Math.sin(aimYaw), 0, Math.cos(aimYaw)], glow: 0.6 }; }
  if (t >= T.teer + 0.24 && t < T.hit) { const k = seg(t, T.teer + 0.24, T.hit); arrow = { at: lerp3(add(BOW, [0, 0, 0.15]), HIT, k), dir, glow: 1 }; }
  if (t >= T.hit && t < T.hit + 0.6) arrow = { at: add(rajuJ(t).pos, [0.04, 0.5, 0.05]), dir, glow: 1 };
  if (t >= T.hit + 0.6) { const hp = add(rpos, rotY([0.12, 0.28, -0.45], ryaw)); arrow = { at: hp, dir: [0.3, 1, 0.2], glow: 0.8 }; }
  void slow;
  return { raju: mk(RAJU_KID, rpos, ryaw, rp, { lie }), bheem: mk(BHEEM, bpos, PI / 2, bp, { show: bheemX(t) < 9 }), mangal, crowd: [], heart: 0, eye, q: 0, poison, hairFall: 0, hairGlow: 0, arrow, bow: { at: add(BOW, [0, 0, 0]), yaw: aimYaw, draw } };
}
// night at the vaid's hut: Raju on the cot, hair falls, two hairs remain
const RCOT: V = [NX + 0.55, 0, 0];
function night(t: number): World {
  const rp = hRest(), vp = hRest(); breathe(vp, t, 1);
  const sitUp = seg(t, T.jhad - 0.2, T.jhad + 0.8);
  let rpos: V = [RCOT[0], 0.45 + 0.02, RCOT[2]]; let lie = 1; let ryaw = PI / 2;
  rp.eyes = t < T.bach ? 0.05 : lerp(0.2, 0.9, seg(t, T.bach, T.bach + 1)); rp.smile = t < T.bach ? -0.2 : 0.35; rp.armL = [0.1, -0.15]; rp.armR = [0.1, 0.15];
  if (sitUp > 0.5) { lie = 0; rpos = [NX - 0.1, 0.45 - 0.2 * RAJU.scale[1] + 0.03, 0]; ryaw = 0.25; rp.sit = 1; rp.eyes = 0.9; rp.smile = 0.1; rp.brow = 0.5; rp.headPitch = -0.05; }
  if (t > T.sir) { rp.brow = 0.9; rp.eyes = 1.15; rp.mouth = 0.5; rp.smile = -0.3; rp.armL = [-2.2, -0.5]; rp.armR = [-2.2, 0.5]; rp.elbowL = rp.elbowR = -1.6; rp.headPitch = 0.1; }
  if (t > T.doB) { rp.armL = [0.1, -0.15]; rp.armR = [-0.2, 0.15]; rp.elbowR = -0.3; rp.mouth = 0.1; rp.smile = 0.2; rp.eyes = 0.9; rp.brow = 0.5; rp.headPitch = 0.05; }
  const bald = t >= T.baal;
  // vaid kneels beside the cot, grinding herbs then applying them
  const vpos: V = [NX + 0.1, 0, -0.95]; vp.sit = 1; vp.spine = 0.25; vp.headPitch = 0.3; vp.brow = 0.6; vp.smile = t < T.bach ? -0.1 : 0.6;
  const grind = Math.sin(t * 6); vp.armR = [-0.9 + 0.15 * grind, 0.1]; vp.elbowR = -1.2; vp.armL = [-0.8, -0.15]; vp.elbowL = -1.1;
  if (t > T.bach) { vp.armR = [0.1, -0.1]; vp.armL = [0.1, 0.1]; vp.spine = 0.05; vp.headPitch = 0; }
  if (sitUp > 0.5) { vp.headPitch = -0.15; vp.brow = 0.9; vp.smile = -0.3; }
  const cast: Cast = bald ? RAJU : RAJU_KID;
  return { raju: mk(cast, rpos, ryaw, rp, { lie }), bheem: mk(BHEEM, [0, -50, 0], 0, hRest(), { show: false }), vaid: mk(VAID, vpos, 0, vp), crowd: [], heart: 0, eye: 0, q: 0, poison: t < T.bach ? 0.35 + 0.15 * Math.sin(t * 3) : 0, hairFall: t >= T.sir - 0.2 ? t - (T.sir - 0.2) : 0, hairGlow: t >= T.doB ? seg(t, T.doB, T.doB + 0.6) : 0 };
}
// present again: secret kept, fear, the two hairs as witness, sunset walk
function after(t: number): World {
  const bp = hRest(), rp = hRest(); breathe(bp, t, 1); breathe(rp, t, 2);
  let rpos: V = [-1.2, 0, 1.6], ryaw = 0.5, bpos: V = BH, byaw = 0.2; let crowdMode: "cheer" | "laugh" | "idle" | "q" | "hide" = "cheer"; let heart = 0; let heartAt: V | undefined; let hairGlow = 0;
  rp.smile = 0.3;
  if (t < T.darr) { shh(rp); rp.smile = 0.4; rp.eyes = 0.8; rp.headRoll = 0.1; }
  else if (t < T.asal) { ryaw = yawTo(rpos, BH) ; rp.brow = 0.75; rp.smile = -0.25; rp.eyes = 0.85; rp.headPitch = 0.08; cheer(bp, t, 0.4); bp.smile = 1; }
  else if (t < T.moral) { ryaw = yawTo(rpos, BH) - 0.3; rp.smile = 0.7; rp.eyes = 0.45; hairGlow = seg(t, T.asal, T.asal + 0.8); heart = seg(t, T.gawahi - 0.2, T.gawahi + 0.4); heartAt = add(rpos, [0, 1.5, 0]); bp.smile = 1; cheer(bp, t, 0.4); }
  else {
    crowdMode = "hide";
    const k = seg(t, T.moral, END);
    const r0: V = [-1.2, 0, 1.6], goal: V = [-3.4, 0, -6.5];
    const meet = seg(t, T.moral, T.moral + 1.4);
    bpos = lerp3(BH, add(r0, [0.48, 0, 0.05]), meet); byaw = meet < 1 ? yawTo(BH, r0) : yawTo(r0, goal);
    if (meet < 1) walkP(bp, t * 10);
    const go = seg(t, T.moral + 1.6, END);
    if (go > 0) { const off = lerp3([0, 0, 0], [goal[0] - r0[0], 0, goal[2] - r0[2]], go); rpos = add(r0, off); bpos = add(add(r0, [0.48, 0, 0.05]), off); ryaw = byaw = yawTo(r0, goal); walkP(rp, t * 9); walkP(bp, t * 8); }
    else ryaw = meet >= 1 ? yawTo(r0, goal) : 0.5;
    if (meet >= 1) { bp.armR = [0.0, 0.5]; bp.elbowR = -0.3; bp.smile = 1; rp.smile = 1; }
    hairGlow = 0.6; void k;
  }
  return { raju: mk(RAJU, rpos, ryaw, rp, { hairGlow }), bheem: mk(BHEEM, bpos, byaw, bp), crowd: crowdAct(t, crowdMode, BH), heart, heartAt, eye: 0, q: 0, poison: 0, hairFall: 0, hairGlow };
}
const story = (t: number): World => t < T.jungle ? present(t) : t < T.vaid ? jungle(t) : t < T.bataya ? night(t) : after(t);

// ------------------------------------------------------------------ cameras
const C = (pos: V, target: V, fov = 40, roll = 0): Cam => ({ pos, target, fov, roll });
const H = (a: A) => headOf(a);
function camAt(t: number, w: World): Cam {
  const r = w.raju, b = w.bheem;
  if (t < T.jungle) {
    if (t < 2.6) { const e = seg(t, 0, 2.6); return C(add(lerp3(W0, W1, seg(t, 0, 5.6)), [lerp(2.2, 1.6, e), lerp(2.2, 1.3, e), lerp(3.6, 3.0, e)]), add(lerp3(r.pos, b.pos, 0.5), [0, 0.6, 0]), 44); }
    if (t < 4.0) return C(add(r.pos, rotY([0.75, 0.3, 1.35], r.yaw)), add(r.pos, [0, 0.12, 0]), 46, -0.06); // feet: barefoot
    if (t < T.laugh) return C(add(r.pos, rotY([-0.4, 0.75, -1.7], r.yaw)), add(lerp3(r.pos, b.pos, 0.5), [0, 0.65, 0]), 46);
    if (t < 7.1) return C(add(H(r), rotY([0.1, 0.35, 0.75], r.yaw)), add(H(r), [0, 0.1, 0]), 38); // the two hairs
    if (t < T.kisi) { const e = seg(t, 7.1, T.kisi); return C(lerp3([-1.4, 1.1, 2.6], [-1.6, 1.2, 2.3], e), [2.0, 1.2, -2.0], 48); }
    if (t < T.bheemJ) return faceCam(H(r), r.yaw, lerp(1.25, 0.85, seg(t, T.kisi, T.bheemJ)), 0.1, 0.06, 36);
    if (t < T.gaon) return C([-0.25, 1.25, 5.4], [-0.28, 0.75, 1.1], 48);
    if (t < T.chup) { const e = seg(t, T.gaon, T.chup); return C(lerp3([0.8, 0.5, 4.6], [0.6, 0.6, 3.6], e), [0.4, 1.35, -0.6], 50); }
    if (t < T.mazaak) return C(add(H(r), [0.35, -0.1, 1.5]), add(H(r), [0, -0.12, 0]), 40);
    if (t < T.hans) { const e = seg(t, T.mazaak, T.hans); return C(lerp3([-2.6, 1.0, 0.4], [-2.8, 1.1, 0.0], e), [1.6, 1.1, -2.6], 50); }
    if (t < T.dost) return faceCam(H(r), r.yaw, 0.95, 0.3, 0.05, 36);
    if (t < T.saal) { const m = lerp3(r.pos, add(RAJB, [0.48, 0, 0.05]), 0.5); return C(add(m, [0.2, 0.85, lerp(2.4, 2.0, seg(t, T.dost, T.saal))]), add(m, [0, 0.65, 0]), 42); }
    const e = seg(t, T.saal, T.jungle); return C(lerp3([0.2, 1.6, 2.4], [0.0, 7.5, 6.0], e), [-0.3, lerp(0.7, 0.2, e), -1.4], 46);
  }
  if (t < T.vaid) {
    const bx = JX + bheemX(t);
    if (t < T.jhaadi) { const e = seg(t, T.jungle, T.jhaadi); return C([bx - 0.8 + 1.2 * e, 1.35, 5.6], [bx - 0.8, 0.65, 0], 46); }
    if (t < T.mangal) { const e = seg(t, T.jhaadi, T.mangal); return C(lerp3([JX + 0.9, 1.75, -0.9], [JX + 0.7, 1.65, -1.2], e), [JX + 0.0, 1.4, -3.1], 40); }
    if (t < T.teer + 0.24) { const h = H(w.mangal!); return C(add(h, rotY([-0.45, 0.12, -0.75], w.mangal!.yaw)), add(H(b), [0, -0.2, 0]), 40); }
    if (t < T.dikha) { const a = w.arrow!; return C(add(a.at, [0.5, 0.15, 0.55]), a.at, 40); }
    if (t < T.dekh) return faceCam(H(b), b.yaw, 1.3, -0.2, 0.05, 38);
    if (t < T.socha) return faceCam(H(r), r.yaw, 0.85, 0.08, 0.05, 36);
    if (t < T.kood) { const e = seg(t, T.socha, T.kood); return C([JX + bheemX(t) + lerp(0.4, 0.8, e), 0.9, 3.2], [JX + bheemX(t) - 1.0, 0.55, -0.3], 46); }
    if (t < T.hit + 0.4) { const e = seg(t, T.kood, T.hit + 0.4); return C(lerp3(add(HIT, [1.2, 0.2, 1.9]), add(HIT, [0.9, 0.15, 1.5]), e), add(HIT, [-0.2, 0, -0.2]), 44, 0.08); }
    { const e = seg(t, T.hit + 0.4, T.vaid); const hp = H(r); return C(lerp3(add(r.pos, [0.9, 1.2, 1.4]), add(r.pos, [0.4, 1.9, 1.0]), e), add(hp, [0, -0.2, 0]), 44); }
  }
  if (t < T.bataya) {
    if (t < T.bach) { const e = seg(t, T.vaid, T.bach); return C(lerp3([NX + 2.6, 1.6, 3.4], [NX + 2.0, 1.4, 2.8], e), [NX + 0.3, 0.6, 0], 44); }
    if (t < T.jhad) return C(add(H(r), [0.15, 0.75, 0.35]), add(H(r), [0, 0, 0]), 38);
    if (t < T.sir) return C([NX + 0.1, 1.0, 2.6], [NX - 0.1, 0.8, 0], 42);
    if (t < T.doB) return faceCam(H(r), r.yaw, lerp(1.3, 1.0, seg(t, T.sir, T.doB)), 0.1, 0.12, 38);
    return C(add(H(r), rotY([0.05, 0.4, 0.7], r.yaw)), add(H(r), [0, 0.12, 0]), 38);
  }
  if (t < T.darr) return faceCam(H(r), r.yaw, 0.95, 0.1, 0.04, 36);
  if (t < T.doshi) return C(add(H(r), rotY([0.25, 0.05, -0.6], r.yaw)), add(H(b), [0, -0.1, 0]), 40);
  if (t < T.asal) return faceCam(H(r), r.yaw, 1.0, -0.12, 0.05, 36);
  if (t < T.moral) return C(add(H(r), rotY([0.08, 0.38, lerp(0.95, 0.7, seg(t, T.asal, T.moral))], r.yaw)), add(H(r), [0, 0.08, 0]), 38);
  { const e = seg(t, T.moral, END); const m = lerp3(r.pos, b.pos, 0.5); return C(add(m, [lerp(1.2, 0.5, e), lerp(0.7, 2.6, e), lerp(2.6, 4.5, e)]), add(m, [0, 0.55, 0]), 44); }
}

// ------------------------------------------------------------------ render
const Person: React.FC<{ a: A }> = ({ a }) => a.show === false ? null : (
  <>
    <group position={a.pos} rotation={[0, a.yaw, 0]}>
      {(a.lie ?? 0) > 0.5 ? (
        <group position={[0, 0.12 * a.c.scale[1], 0]} rotation={[-PI / 2, 0, 0]}><group scale={a.c.scale}><Human look={{ ...a.c.look, hairGlow: a.hairGlow }} p={a.p} /></group></group>
      ) : (
        <group scale={a.c.scale}><Human look={{ ...a.c.look, hairGlow: a.hairGlow }} p={a.p} /></group>
      )}
    </group>
    {a.pos[1] < 0.3 ? <Blob at={[a.pos[0], 0, a.pos[2]]} sx={0.62 * a.c.scale[0]} o={0.6} /> : null}
  </>
);
const HairFall: React.FC<{ head: V; age: number }> = ({ head, age }) => (
  <group>{Array.from({ length: 34 }, (_, k) => {
    const d = (k * 0.037) % 1.1; const a = age - d; if (a < 0) return null;
    const ang = k * 2.39; const r0 = 0.05 + (k % 5) * 0.012;
    const floor = (k % 3 === 0 ? 0.0 : 0.47); const y = Math.max(floor + 0.005, head[1] + 0.06 - 0.5 * 2.2 * a * a);
    const drift = Math.min(a, 1.2) * 0.25;
    return <mesh key={k} position={[head[0] + Math.cos(ang) * (r0 + drift), y, head[2] + Math.sin(ang) * (r0 + drift)]} rotation={[a * 5 + k, k, a * 3]}><cylinderGeometry args={[0.003, 0.003, 0.05, 4]} /><meshStandardMaterial color="#120a06" /></mesh>;
  })}</group>
);
const Scene: React.FC<{ t: number }> = ({ t }) => {
  const w = story(t);
  const cam = camAt(t, w);
  const set = t < T.jungle ? "v" : t < T.vaid ? "j" : t < T.bataya ? "n" : "v";
  const people = [w.raju, w.bheem, ...(w.mangal ? [w.mangal] : []), ...(w.vaid ? [w.vaid] : []), ...w.crowd];
  const rh = headOf(w.raju);
  return (
    <>
      <CameraRig cam={cam} />
      {set !== "n" ? <OutdoorLight name={lightAt(t)} /> : null}
      {set === "v" ? <Village /> : set === "j" ? <Jungle /> : <Night t={t} />}
      {people.map((a, i) => <Person key={i} a={a} />)}
      {w.rock ? <Boulder at={w.rock.at} spin={w.rock.spin} /> : null}
      {w.arrow ? <Arrow at={w.arrow.at} dir={w.arrow.dir} glow={w.arrow.glow} /> : null}
      {w.bow && t < T.hit + 1 ? <Bow at={w.bow.at} yaw={w.bow.yaw} draw={w.bow.draw} /> : null}
      {w.poison > 0.01 ? <group>
        <Glow at={add(w.raju.pos, (w.raju.lie ?? 0) > 0.5 ? rotY([0, 0.2, -0.35], w.raju.yaw) : [0, 0.5, 0])} s={1.1 * w.poison} c="#30ff50" o={0.55 * w.poison} />
        {Array.from({ length: 14 }, (_, k) => { const a = (t * 0.6 + k * 0.071) % 1; const ang = k * 2.4; const base = add(w.raju.pos, (w.raju.lie ?? 0) > 0.5 ? rotY([0, 0.15, -0.35], w.raju.yaw) : [0, 0.45, 0]); return <Glow key={k} at={add(base, [Math.cos(ang) * 0.25, a * 0.6, Math.sin(ang) * 0.25])} s={0.07} c="#60ff70" o={w.poison * (1 - a)} />; })}
      </group> : null}
      {w.hairFall > 0 ? <HairFall head={rh} age={w.hairFall} /> : null}
      {w.hairGlow > 0.01 ? <Glow at={add(rh, [0, 0.16, 0])} s={0.22 * w.hairGlow} c="#ffc040" o={0.45 * w.hairGlow} /> : null}
      {w.heart > 0.01 && w.heartAt ? <group position={add(w.heartAt, [0, 0.04 * Math.sin(t * 5), 0])} scale={0.3 * w.heart * (1 + 0.08 * Math.sin(t * 9))} rotation={[0, 0.3 * Math.sin(t * 2), 0]}><Heart glow={0.6} /></group> : null}
      {w.eye > 0.01 ? <Sign tex={eyeTex()} at={add(rh, [0.2, 0.16, 0.1])} s={0.18 * w.eye} /> : null}
      {w.q > 0.01 ? w.crowd.slice(0, 6).map((c, i) => <Sign key={"q" + i} tex={glyphTex("?", "#ffd23a")} at={add(headOf(c), [0, 0.42 + 0.03 * Math.sin(t * 4 + i), 0])} s={0.38} o={w.q} />) : null}
    </>
  );
};

const CUTS = [2.6, 4.0, T.laugh, 7.1, T.kisi, T.bheemJ, T.gaon, T.chup, T.mazaak, T.hans, T.dost, T.jhaadi, T.mangal, T.teer + 0.24, T.dikha, T.dekh, T.socha, T.kood, T.bach, T.jhad, T.sir, T.doB, T.darr, T.doshi, T.asal];
const shakeAt = (t: number) => Math.max(0, ...[T.hit].map((x) => 1 - Math.abs(t - x) / 0.25));

export const Raju: React.FC = () => {
  const frame = useCurrentFrame(); const t = frame / FPS; const grade = gradeAt(t);
  const rewind = t >= T.saal && t < T.jungle; const shake = shakeAt(t);
  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <AbsoluteFill style={{ filter: gradeFilter(grade, frame), transform: layerTransform(frame, grade, rewind, shake) }}>
        <ThreeCanvas width={1440} height={2560} camera={{ fov: 40, position: [0, 2, 6] }}><Scene t={t} /></ThreeCanvas>
      </AbsoluteFill>
      <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 1920, transform: `scale(${RES})`, transformOrigin: "0 0" }}>
        <Overlay t={t} frame={frame} subs={SUBS} grade={grade} cuts={CUTS} flashes={[T.jungle, T.hit, T.bataya]} blackDips={[T.vaid, T.moral]} end={END} rewind={rewind} shake={shake * 0.4} />
        <div style={{ position: "absolute", top: 96, right: 54, fontFamily: "'Poppins', 'Noto Sans', sans-serif", fontWeight: 800, fontSize: 34, color: "rgba(255,255,255,0.88)", textShadow: "0 2px 10px rgba(0,0,0,0.7)", letterSpacing: 0.5 }}>@anshul_rathaur47</div>
      </div>
    </AbsoluteFill>
  );
};
