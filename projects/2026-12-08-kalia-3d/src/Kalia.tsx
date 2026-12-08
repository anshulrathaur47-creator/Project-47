import * as THREE from "three";
import { useMemo } from "react";
import { ThreeCanvas } from "@remotion/three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { HLook, HPose, Human, hRest, seg, clamp, lerp, canvasTex, dirtTex, mudTex, strawTex, plainMat, useGrass, useLeaves } from "./Real";
import { Act, Blob, Cam, CameraRig, Grade, OutdoorLight, Overlay, Sub, V, add, arc, faceCam, gradeFilter, headOf, layerTransform, lerp3, rotY, yawTo, Tree } from "./Stage";
import { Heart } from "./Croc";

// "Kalia Bheem se jalta nahi tha" — Dholakpur twist story. Our own original look-alike designs, 4K (2160x3840).
export const DURATION = 2434;
const FPS = 30;
const END = DURATION / FPS;
const PI = Math.PI;

const SUBS: Sub[] = [
  [0.0, 2.3, "हम सबको लगता था, कालिया भीम से जलता है"],
  [2.3, 5.85, "हर बार उसे हराने की कोशिश करता… और हर बार खुद हार जाता"],
  [5.88, 8.02, "लेकिन कालिया भीम से जलता नहीं था"],
  [8.02, 10.9, "वो तो पूरे ढोलकपुर से ही परेशान था"],
  [10.98, 12.5, "सोचो, एक ऐसा गाँव"],
  [12.5, 16.2, "जहाँ कोई कॉम्पिटिशन होने से पहले ही भीम को विनर मान लेते"],
  [16.5, 19.3, "भीम हारने लगता, तो छुटकी लड्डू लेकर पहुँच जाती"],
  [19.3, 22.7, "और लड्डू खाते ही भीम में पता नहीं कहाँ से ताक़त आ जाती"],
  [22.7, 25.8, "एक लड्डू खाकर पहाड़ तक उठा लेते"],
  [25.9, 28.6, "लेकिन कालिया फिर भी हार नहीं मानता"],
  [28.6, 31.9, "वो हर बार लौटकर आता, भीम को चैलेंज करने"],
  [32.5, 35.6, "और पूरा ढोलकपुर हर बार उसकी हार पे हँसता"],
  [36.0, 38.9, "लेकिन इन सब में, एक बात किसी ने नोटिस नहीं की"],
  [39.0, 41.6, "भीम के पास पूरे ढोलकपुर का साथ था"],
  [41.6, 45.7, "राजा, राजकुमारी, छुटकी… सब उसके साथ थे"],
  [45.7, 48.45, "लेकिन कालिया के पास बस दो लोग थे"],
  [48.45, 50.1, "ढोलू और भोलू"],
  [50.1, 52.1, "जो हर बार उसके साथ हारते थे"],
  [52.1, 55.2, "पर फिर भी अगले दिन, उसके साथ खड़े हो जाते"],
  [55.2, 57.65, "पूरा ढोलकपुर भीम के लिए खेलता था"],
  [57.65, 62.15, "लेकिन ढोलू-भोलू, कालिया के हारने के बाद भी उसका साथ देते थे"],
  [62.2, 65.85, "हम पूरा बचपन ढोलू-भोलू को बेवकूफ़ समझते रहे"],
  [65.85, 70.85, "जो एक ऐसे इंसान को उस्ताद मानते रहे, जो कभी जीतता ही नहीं था"],
  [70.85, 74.4, "लेकिन शायद वो उस्ताद इसलिए नहीं था, क्योंकि वो जीतता था"],
  [74.45, 79.2, "वो उस्ताद था… क्योंकि वो हारने के बाद भी लौटकर आता था"],
];

const T = {
  charge: 2.32, throw: 3.76, land: 4.36, rewind: 5.88, truth: 6.7, pareshan: 8.06, sigh: 9.7,
  gaon: 10.98, comp: 12.54, winner: 14.68, losing: 16.6, chutki: 18.0, eat: 19.44, power: 20.76, lift: 22.8,
  up: 25.98, back: 28.6, challenge: 30.64, laugh: 31.8, laughK: 34.4, notice: 36.1, noticeB: 37.4,
  bheemSide: 39.06, raja: 41.7, rani: 43.06, chutkiN: 43.98, sab: 44.4,
  kaliaSide: 45.74, doLog: 47.54, dholu: 48.62, bholu: 49.82, loseTog: 50.12, nextDay: 52.16, khade: 53.92,
  compare: 55.28, twinsC: 57.7, kaliaC: 59.08, bachpan: 62.24, ustaadM: 65.88, kabhi: 68.58,
  moral: 70.86, jeet: 73.28, ustaad: 74.52, laut: 75.96, hold: 78.5,
};

// ------------------------------------------------------------------ grades and light
const gradeAt = (t: number): Grade => t < T.truth ? "sepia" : t < T.notice ? "normal" : t < T.bheemSide ? "slowmo" : t < T.kaliaSide ? "normal" : t < T.bachpan ? "memory" : "golden";
const lightAt = (t: number) => t < T.truth ? "noon" : t < T.notice ? "day" : t < T.bheemSide ? "gloom" : t < T.kaliaSide ? "day" : t < T.loseTog ? "golden" : t < T.nextDay ? "eve" : t < T.compare ? "morn" : t < T.bachpan ? "day" : t < T.moral ? "golden" : "sunset";

// ------------------------------------------------------------------ cast (our own designs, new looks for this reel)
type Cast = { look: HLook; scale: [number, number, number] };
const KALIA: Cast = { look: { skin: "#6a4428", hair: "#0e0806", hairStyle: "kid", top: "#6a4428", topStyle: "shirt", bottom: "#1f5a44", bottomStyle: "dhoti", vest: "#a82626", chappal: "plain" }, scale: [0.9, 0.72, 0.9] };
const BHEEM: Cast = { look: { skin: "#9c6a40", hair: "#120a06", hairStyle: "kid", top: "#9c6a40", topStyle: "shirt", bottom: "#f27a16", bottomStyle: "dhoti" }, scale: [0.72, 0.72, 0.72] };
const CHUTKI: Cast = { look: { skin: "#b88054", hair: "#140c08", hairStyle: "kidgirl", top: "#22a090", topStyle: "frock", bottom: "#22a090", bottomStyle: "shorts", bindi: true }, scale: [0.64, 0.64, 0.64] };
const TWIN: Cast = { look: { skin: "#b48252", hair: "#120a06", hairStyle: "bald", top: "#e8b420", topStyle: "shirt", bottom: "#3a4a9a", bottomStyle: "shorts", chappal: "plain" }, scale: [0.68, 0.62, 0.68] };
const RAJA: Cast = { look: { skin: "#c48c5c", hair: "#ece8e0", hairStyle: "short", top: "#8a1c4e", topStyle: "kurta", bottom: "#f2ead6", bottomStyle: "pants", turban: "#e0a820", moustache: "#f0ece4", beard: "#f0ece4", vest: "#d8b048", chappal: "plain" }, scale: [1.2, 1.0, 1.2] };
const RANI: Cast = { look: { skin: "#d8a47a", hair: "#1a100a", hairStyle: "kidgirl", top: "#8a3ab8", topStyle: "frock", bottom: "#8a3ab8", bottomStyle: "shorts", bindi: true, lip: "#c05060" }, scale: [0.68, 0.68, 0.68] };
const SKINS = ["#a8744a", "#8a5a38", "#c08a5e", "#7a4e30", "#b58258"];
const TOPS = ["#c84a2a", "#2a6a8a", "#d8a030", "#6a3a8a", "#3a7a4a", "#b83a5a", "#4a5aa8"];
const VILL: Cast[] = Array.from({ length: 11 }, (_, k) => {
  const skin = SKINS[k % 5], top = TOPS[k % 7], top2 = TOPS[(k + 3) % 7];
  if (k % 4 === 3) return { look: { skin, hair: "#140c08", hairStyle: k % 8 === 3 ? "kidgirl" : "kid", top, topStyle: k % 8 === 3 ? "frock" : "shirt", bottom: k % 8 === 3 ? top : "#5a4a3a", bottomStyle: "shorts" }, scale: [0.64, 0.64, 0.64] } as Cast;
  if (k % 3 === 1) return { look: { skin, hair: "#140c08", hairStyle: "bun", top: top2, topStyle: "blouse", bottom: top, bottomStyle: "saree", pallu: top, bindi: true }, scale: [0.95, 0.93, 0.95] } as Cast;
  return { look: { skin, hair: k % 5 === 0 ? "#d8d4cc" : "#140c08", hairStyle: "short", top, topStyle: "kurta", bottom: "#ece4d0", bottomStyle: "dhoti", turban: k % 2 === 0 ? TOPS[(k + 2) % 7] : undefined, moustache: "#1a120c", chappal: "plain" }, scale: [1, 1, 1] } as Cast;
});

// set positions (akhada ring at the origin, village crowd behind it on Bheem's side)
const KH: V = [-1.0, 0, 0], BH: V = [1.0, 0, 0];
const RAJA0: V = [1.8, 0, -2.8], RANI0: V = [0.6, 0, -3.1], CHUT0: V = [2.6, 0, -1.6], DHOLU0: V = [-2.3, 0, -2.2], BHOLU0: V = [-2.75, 0, -1.8];
const CROWD: V[] = [[3.5, 0, -0.6], [3.1, 0, -2.4], [2.5, 0, -3.6], [1.1, 0, -4.0], [-0.3, 0, -4.1], [4.1, 0, 0.6], [4.2, 0, -2.0], [3.3, 0, -4.5], [1.8, 0, -5.0], [-1.3, 0, -4.0], [0.3, 0, -5.2]];
const ROCK0: V = [1.9, 0, -2.0];

// ------------------------------------------------------------------ poses
type A = Act & { spin?: number; roll?: number; c: Cast };
const mk = (c: Cast, pos: V, yaw: number, p: HPose = hRest(), extra: Partial<A> = {}): A => ({ c, pos, yaw, p, s: c.scale[1], ...extra });
const breathe = (p: HPose, t: number, k = 0) => { p.spine += 0.025 * Math.sin(t * 2 + k); p.headYaw += 0.06 * Math.sin(t * 0.7 + k); p.eyes = (t * 0.37 + k * 0.13) % 1 < 0.04 ? 0.1 : p.eyes; };
const cheer = (p: HPose, t: number, k = 0) => { const w = Math.sin(t * 9 + k); p.armL = [-2.5 + 0.3 * w, -0.35]; p.armR = [-2.5 - 0.3 * w, 0.35]; p.elbowL = p.elbowR = -0.35; p.smile = 1; p.mouth = 0.45 + 0.3 * Math.abs(w); p.eyes = 0.85; };
const laugh = (p: HPose, t: number, k = 0) => { const w = Math.sin(t * 13 + k); p.smile = 1; p.mouth = 0.55 + 0.25 * w; p.eyes = 0.25; p.spine = 0.12 + 0.08 * w; p.headPitch = -0.12 + 0.1 * w; p.armR = [-1.45, 0.05]; p.elbowR = -0.1; p.armL = [0.35, -0.15]; p.elbowL = -1.7; };
const clap = (p: HPose, t: number, k = 0) => { const c = Math.abs(Math.sin(t * 9 + k)); p.armL = [-1.15, -0.06 - 0.28 * c]; p.armR = [-1.15, 0.06 + 0.28 * c]; p.elbowL = p.elbowR = -1.0; p.smile = 0.9; p.mouth = 0.35; };
const hips = (p: HPose) => { p.armL = [0.15, -0.55]; p.armR = [0.15, 0.55]; p.elbowL = p.elbowR = -1.9; };
const guard = (p: HPose) => { p.armL = [-1.0, -0.25]; p.armR = [-1.0, 0.25]; p.elbowL = p.elbowR = -1.9; };
const angry = (p: HPose, k = 1) => { p.anger = 0.9 * k; p.brow = -0.3 * k; p.smile = -0.5 * k; p.eyes = 0.8; };
const sad = (p: HPose, k = 1) => { p.brow = 0.7 * k; p.smile = -0.6 * k; p.eyes = 0.72; p.headPitch = 0.22 * k; p.anger = 0; };
const scared = (p: HPose) => { p.brow = 0.9; p.eyes = 1.2; p.mouth = 0.7; p.smile = -0.3; p.anger = 0; p.armL = [-1.3, -0.3]; p.armR = [-1.3, 0.3]; p.elbowL = p.elbowR = -1.4; };
const overhead = (p: HPose) => { p.armL = [-2.95, -0.22]; p.armR = [-2.95, 0.22]; p.elbowL = p.elbowR = -0.25; };
const flex = (p: HPose, t: number) => { p.armL = [-0.15, -1.35]; p.armR = [-0.15, 1.35]; p.elbowL = p.elbowR = -2.1 - 0.15 * Math.sin(t * 8); };
const namaste = (p: HPose) => { p.armL = [-0.9, 0.3]; p.armR = [-0.9, -0.3]; p.elbowL = p.elbowR = -1.7; };
const walkP = (p: HPose, t: number, sp = 9, amt = 1) => { p.walk = amt; p.phase = t * sp; };
const fistUp = (p: HPose) => { p.armR = [-2.85, 0.2]; p.elbowR = -0.25; };

// ------------------------------------------------------------------ props
const ladduTex = () => canvasTex("laddu", 128, (x, n, r) => { x.fillStyle = "#f2a020"; x.fillRect(0, 0, n, n); for (let i = 0; i < 900; i++) { x.fillStyle = r() < 0.5 ? "#ffcf5a" : "#c8701a"; x.globalAlpha = 0.7; const s = 2 + r() * 4; x.beginPath(); x.arc(r() * n, r() * n, s, 0, 7); x.fill(); } x.globalAlpha = 1; });
const Laddu: React.FC<{ s?: number; glow?: number }> = ({ s = 1, glow = 0 }) => (
  <group scale={s}>
    <mesh><sphereGeometry args={[0.05, 24, 16]} /><meshStandardMaterial color="#ffffff" map={ladduTex()} roughness={0.75} emissive="#ffa020" emissiveIntensity={glow} /></mesh>
    {glow > 0 ? <mesh scale={1.7}><sphereGeometry args={[0.05, 16, 12]} /><meshBasicMaterial color="#ffd060" transparent opacity={0.25 * glow} depthWrite={false} blending={THREE.AdditiveBlending} /></mesh> : null}
  </group>
);
const glyphTex = (txt: string, col: string) => canvasTex("g" + txt + col, 256, (x, n) => { x.clearRect(0, 0, n, n); x.font = "900 190px sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.lineJoin = "round"; x.lineWidth = 20; x.strokeStyle = "#1a1008"; x.strokeText(txt, n / 2, n / 2 + 10); x.fillStyle = col; x.fillText(txt, n / 2, n / 2 + 10); });
const eyeTex = () => canvasTex("eyeSign", 256, (x, n) => { x.clearRect(0, 0, n, n); x.lineWidth = 14; x.strokeStyle = "#1a1008"; x.fillStyle = "#ffffff"; x.beginPath(); x.moveTo(20, 128); x.quadraticCurveTo(128, 20, 236, 128); x.quadraticCurveTo(128, 236, 20, 128); x.closePath(); x.fill(); x.stroke(); x.fillStyle = "#3a7ad8"; x.beginPath(); x.arc(128, 128, 46, 0, 7); x.fill(); x.fillStyle = "#0a0a10"; x.beginPath(); x.arc(128, 128, 22, 0, 7); x.fill(); x.fillStyle = "#fff"; x.beginPath(); x.arc(142, 112, 10, 0, 7); x.fill(); });
const Sign: React.FC<{ tex: THREE.Texture; at: V; s: number; o?: number }> = ({ tex, at, s, o = 1 }) => o <= 0.01 ? null : (
  <sprite position={at} scale={[s, s, 1]} renderOrder={5}><spriteMaterial map={tex} transparent opacity={o} depthTest={false} /></sprite>
);
const Cloud: React.FC<{ at: V; s: number; struck?: number }> = ({ at, s, struck = 0 }) => s <= 0.01 ? null : (
  <group position={at} scale={s}>
    {[[0, 0, 0, 0.22], [0.21, 0.02, 0, 0.17], [-0.21, 0.02, 0, 0.17], [0.1, 0.14, 0, 0.15], [-0.1, 0.13, 0, 0.14], [0, -0.06, 0.08, 0.15]].map(([x, y, z, r], k) => (
      <mesh key={k} position={[x, y, z]} scale={r}><sphereGeometry args={[1, 18, 12]} /><meshStandardMaterial color="#6cc04a" emissive="#2a7a18" emissiveIntensity={0.55} roughness={0.6} /></mesh>))}
    {[-0.62, 0.62].map((y, k) => <mesh key={"x" + k} position={[0, 0.03, 0.24]} rotation={[0, 0, y]} scale={[0.8 * struck, 0.075, 0.05]}><boxGeometry /><meshStandardMaterial color="#e01818" emissive="#c00000" emissiveIntensity={0.8} /></mesh>)}
  </group>
);
let CUP: THREE.LatheGeometry | null = null;
const cupGeo = () => CUP ?? (CUP = new THREE.LatheGeometry([[0, 0], [0.1, 0], [0.1, 0.025], [0.03, 0.045], [0.024, 0.13], [0.06, 0.16], [0.12, 0.25], [0.13, 0.35], [0.118, 0.35], [0.106, 0.26], [0.05, 0.18], [0, 0.175]].map(([a, b]) => new THREE.Vector2(a, b)), 40));
const Trophy: React.FC<{ at: V; s: number; spin: number; struck?: number }> = ({ at, s, spin, struck = 0 }) => s <= 0.01 ? null : (
  <group position={at} scale={s} rotation={[0, spin, 0]}>
    <mesh geometry={cupGeo()}><meshStandardMaterial color="#f0c030" metalness={0.9} roughness={0.22} emissive="#6a4800" emissiveIntensity={0.5} side={THREE.DoubleSide} /></mesh>
    {[-1, 1].map((sd) => <mesh key={sd} position={[sd * 0.13, 0.27, 0]} rotation={[0, 0, sd * 0.3]}><torusGeometry args={[0.055, 0.013, 8, 20, PI * 1.2]} /><meshStandardMaterial color="#f0c030" metalness={0.9} roughness={0.22} emissive="#6a4800" emissiveIntensity={0.5} /></mesh>)}
    {struck > 0 ? [-0.7, 0.7].map((y, k) => <mesh key={"x" + k} position={[0, 0.2, 0.16]} rotation={[0, -spin, y]} scale={[0.5 * struck, 0.05, 0.03]}><boxGeometry /><meshStandardMaterial color="#e01818" emissive="#c00000" emissiveIntensity={0.9} /></mesh>) : null}
  </group>
);
const Aura: React.FC<{ at: V; k: number; t: number }> = ({ at, k, t }) => k <= 0.01 ? null : (
  <group position={at}>
    <mesh position={[0, 0.62, 0]} scale={[0.62 * (1 + 0.06 * Math.sin(t * 14)), 0.9, 0.62]}><sphereGeometry args={[1, 24, 16]} /><meshBasicMaterial color="#ff9a10" transparent opacity={0.13 * k} depthWrite={false} blending={THREE.AdditiveBlending} /></mesh>
    {Array.from({ length: 16 }, (_, j) => { const a = j * 2.4 + t * 3; const y = ((j * 0.37 + t * 0.9) % 1.4); return <mesh key={j} position={[Math.cos(a) * 0.55, y, Math.sin(a) * 0.55]} scale={0.025 * k}><sphereGeometry args={[1, 8, 6]} /><meshBasicMaterial color="#fff2a0" /></mesh>; })}
  </group>
);
const Dust: React.FC<{ at: V; age: number }> = ({ at, age }) => age < 0 || age > 1.3 ? null : (
  <group position={at}>{Array.from({ length: 9 }, (_, k) => { const a = (k / 9) * PI * 2; const r = 0.2 + age * 0.9; return (
    <mesh key={k} position={[Math.cos(a) * r, 0.08 + age * 0.25, Math.sin(a) * r]} scale={0.12 + age * 0.25}><sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color="#c8a678" transparent opacity={0.5 * (1 - age / 1.3)} depthWrite={false} roughness={1} /></mesh>); })}</group>
);
const rockGeo = () => { const g = new THREE.IcosahedronGeometry(1, 3); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const f = 1 + 0.12 * Math.sin(3 * x + 1) * Math.sin(4 * y) + 0.1 * Math.sin(5 * z + 2) + 0.05 * Math.sin(9 * x + 7 * z); p.setXYZ(i, x * f, y * f, z * f); } g.computeVertexNormals(); return g; };
const Boulder: React.FC<{ at: V; spin: number }> = ({ at, spin }) => {
  const g = useMemo(rockGeo, []); const m = useMemo(() => new THREE.MeshStandardMaterial({ map: mudTex(2, "#8a8072"), color: "#ffffff", roughness: 0.95 }), []);
  return <mesh geometry={g} material={m} position={at} rotation={[0.2, spin, 0.1]} scale={[0.75, 0.58, 0.66]} />;
};

// ------------------------------------------------------------------ village set
const Hut: React.FC<{ at: V; s?: number; wall: THREE.Material; roof: THREE.Material }> = ({ at, s = 1, wall, roof }) => (
  <group position={at} rotation={[0, yawTo(at, [0, 0, 0]), 0]} scale={s}>
    <mesh position={[0, 0.85, 0]} material={wall}><cylinderGeometry args={[1.4, 1.45, 1.7, 24]} /></mesh>
    <mesh position={[0, 2.35, 0]} material={roof}><coneGeometry args={[1.95, 1.5, 24]} /></mesh>
    <mesh position={[0, 0.65, 1.4]}><boxGeometry args={[0.6, 1.2, 0.12]} /><meshStandardMaterial color="#2a1a10" roughness={1} /></mesh>
    <mesh position={[0, 1.32, 1.43]}><boxGeometry args={[0.8, 0.12, 0.1]} /><meshStandardMaterial color="#6a4020" roughness={0.9} /></mesh>
  </group>
);
const HUTS: [V, number][] = [[[-7.5, 0, -8], 1], [[-2.6, 0, -10.5], 1.1], [[3.6, 0, -10], 1], [[8.8, 0, -6.2], 1.05], [[-10.5, 0, -2.6], 1], [[11, 0, -0.5], 1], [[-9.5, 0, 8.5], 1], [[9.5, 0, 9], 1.1], [[-12.5, 0, 3.5], 0.95], [[13, 0, 5], 1]];
const Village: React.FC<{ t: number }> = () => {
  const ground = useMemo(() => new THREE.MeshStandardMaterial({ map: dirtTex(40, "#9a7a52"), roughness: 1, color: "#ffffff" }), []);
  const ring = useMemo(() => new THREE.MeshStandardMaterial({ map: mudTex(4, "#b0603c"), roughness: 0.95, color: "#ffffff" }), []);
  const wall = useMemo(() => new THREE.MeshStandardMaterial({ map: mudTex(2, "#c8986a"), roughness: 0.95, color: "#ffffff" }), []);
  const roof = useMemo(() => new THREE.MeshStandardMaterial({ map: strawTex(3), roughness: 1, color: "#ffffff" }), []);
  const rim = useMemo(() => new THREE.MeshStandardMaterial({ map: strawTex(8), roughness: 1, color: "#e8d8a0" }), []);
  const grass = useGrass(1800, 41, (r) => { const x = -16 + r() * 32, z = -13 + r() * 26; if (Math.hypot(x, z) < 5.6) return null; return [x, z]; }, 0.3, "#7a9040");
  const leaves = useLeaves([{ c: [-6.5, 4.6, -5.5], r: 2.6, n: 340 }, { c: [-4.6, 4.0, -4.6], r: 1.8, n: 200 }, { c: [7.2, 4.3, -7.6], r: 2.3, n: 280 }, { c: [-8, 4.2, 6], r: 2.2, n: 240 }], 77, 0.5);
  return (
    <group>
      <mesh rotation={[-PI / 2, 0, 0]} material={ground}><planeGeometry args={[220, 220]} /></mesh>
      <mesh position={[0, 0.03, 0]} material={ring}><cylinderGeometry args={[2.5, 2.55, 0.06, 64]} /></mesh>
      <mesh position={[0, 0.07, 0]} rotation={[PI / 2, 0, 0]} material={rim}><torusGeometry args={[2.55, 0.09, 8, 64]} /></mesh>
      {Array.from({ length: 0 }, (_, k) => { const a = PI * (1.2 + 0.2 * k); const x = Math.cos(a) * 2.9, z = Math.sin(a) * 2.9; return (
        <group key={"post" + k} position={[x, 0, z]}>
          <mesh position={[0, 0.7, 0]}><cylinderGeometry args={[0.045, 0.055, 1.4, 10]} /><meshStandardMaterial color="#8a6a3a" roughness={0.8} /></mesh>
          <mesh position={[0.17, 1.25, 0]}><planeGeometry args={[0.32, 0.22]} /><meshStandardMaterial color="#f07a18" side={THREE.DoubleSide} roughness={0.9} /></mesh>
        </group>); })}
      {HUTS.map(([at, s], k) => <Hut key={"h" + k} at={at} s={s} wall={wall} roof={roof} />)}
      <Tree at={[-6, 0, -5.2]} h={4.2} branches={[[2.6, [-7.2, 4.0, -5.8]], [2.9, [-4.6, 4.0, -4.6]], [3.2, [-6.2, 4.8, -6.6]]]} />
      <Tree at={[7.4, 0, -7.4]} h={4} branches={[[2.8, [8.2, 4.0, -7.0]], [3.0, [6.6, 4.2, -8.0]]]} />
      <Tree at={[-8, 0, 6]} h={3.8} branches={[[2.6, [-8.6, 3.9, 6.5]], [2.8, [-7.2, 4.0, 5.6]]]} />
      <primitive object={grass} /><primitive object={leaves} />
      {/* palace of the kingdom on the far hill */}
      <group position={[4, 0, -34]}>
        <mesh position={[0, 3, 0]}><boxGeometry args={[16, 6, 4]} /><meshStandardMaterial color="#e8d2a8" roughness={0.85} /></mesh>
        {[-6, 0, 6].map((x, k) => <group key={k} position={[x, 0, 0]}><mesh position={[0, 7.2, 0]}><cylinderGeometry args={[1.5, 1.6, 2.4, 20]} /><meshStandardMaterial color="#f0dcb4" roughness={0.85} /></mesh><mesh position={[0, 9.2, 0]}><sphereGeometry args={[1.7, 24, 14, 0, PI * 2, 0, PI / 2]} /><meshStandardMaterial color="#f2e6cc" roughness={0.6} /></mesh><mesh position={[0, 11.1, 0]}><coneGeometry args={[0.2, 0.9, 8]} /><meshStandardMaterial color="#d8a020" metalness={0.6} roughness={0.3} /></mesh></group>)}
      </group>
      {[[-60, -90, 30], [10, -110, 42], [70, -85, 30], [-90, 20, 36], [90, 30, 34], [0, 90, 40]].map(([x, z, r], k) => <mesh key={"hill" + k} position={[x, -r * 0.72, z]} scale={[r * 1.6, r, r]} material={plainMat("#5a6e40", 1)}><sphereGeometry args={[1, 24, 12]} /></mesh>)}
    </group>
  );
};

// ------------------------------------------------------------------ story: who is where, doing what
type World = { kalia: A; bheem: A; chutki: A; dholu: A; bholu: A; raja: A; rani: A; crowd: A[]; rock: V; rockSpin: number; laddu?: { at: V; s: number; glow: number }; ladduHand?: "chutki" | "bheem";
  cloud?: { at: V; s: number; struck: number }; trophy?: { at: V; s: number; struck: number }; aura: number; heart: number; eye: number; q: { at: V; o: number }[]; dust: { at: V; age: number }[] };

const crowdAct = (t: number, mode: "cheer" | "laugh" | "idle" | "hide" | "sad", focus: V, laughAt: V = focus): A[] => CROWD.map((pos, k) => {
  const p = hRest(); breathe(p, t, k);
  if (mode === "cheer") cheer(p, t, k * 1.7); else if (mode === "laugh") laugh(p, t, k * 1.3); else if (mode === "sad") sad(p, 0.5);
  const hop = mode === "cheer" ? 0.05 * Math.abs(Math.sin(t * 9 + k * 1.7)) : 0;
  return mk(VILL[k], [pos[0], hop, pos[2]], yawTo(pos, mode === "laugh" ? laughAt : focus), p, { show: mode !== "hide" });
});

function classic(t: number): World {
  // the story everyone tells: Kalia jealous, charges, gets thrown, everyone laughs
  const kp = hRest(), bp = hRest();
  let kpos: V = KH, kyaw = PI / 2, spin = 0; const bpos: V = BH; let byaw = -PI / 2;
  guard(kp); angry(kp, 0.7); kp.eyes = 0.6; breathe(kp, t);
  guard(bp); bp.smile = 0.6; breathe(bp, t, 2);
  const dust: World["dust"] = [];
  if (t >= T.charge && t < T.throw) { const k = seg(t, T.charge, 3.6); kpos = lerp3(KH, [0.32, 0, 0], k); walkP(kp, t, 16, 1); kp.armL = [-1.35, -0.2]; kp.armR = [-1.35, 0.2]; kp.elbowL = kp.elbowR = -0.4; angry(kp, 1); kp.mouth = 0.7; }
  if (t >= 3.5 && t < T.land) { const k = clamp((t - 3.5) / 0.86); bp.armL = [lerp(-1.6, -2.9, k), -0.2]; bp.armR = [lerp(-1.6, -2.9, k), 0.2]; bp.elbowL = bp.elbowR = -0.3; bp.mouth = 0.5; bp.smile = 0.4; }
  if (t >= T.throw && t < T.land) { const k = clamp((t - T.throw) / 0.6); kpos = arc([0.32, 0, 0], [2.6, 0, 0.7], k, 1.4); spin = -k * PI * 2; kp.armL = [-2.6, -0.8]; kp.armR = [-2.6, 0.8]; kp.mouth = 0.9; kp.eyes = 1.2; kp.brow = 0.8; kp.anger = 0; }
  if (t >= T.land) { kpos = [2.6, 0, 0.7]; kyaw = -0.5; kp.sit = 1; kp.spine = -0.25; kp.headRoll = 0.25 * Math.sin(t * 6); kp.eyes = 0.3; kp.mouth = 0.3; kp.anger = 0; kp.brow = 0.6; kp.smile = -0.4; kp.armL = [0.3, -0.5]; kp.armR = [0.3, 0.5]; kp.elbowL = kp.elbowR = -0.3; dust.push({ at: [2.6, 0, 0.7], age: t - T.land });
    byaw = lerp(-PI / 2, 0.2, seg(t, 4.5, 5.0)); hips(bp); bp.smile = 1; bp.mouth = 0.3; }
  const twinP = (k: number) => { const p = hRest(); clap(p, t, k); p.smile = 0.8; if (t >= T.land) { sad(p, 0.7); p.armL = [0, 0.1]; p.armR = [0, -0.1]; } return p; };
  const cmode = t < T.throw ? "cheer" : "laugh";
  const side = (c: Cast, pos: V, k: number) => { const p = hRest(); if (cmode === "cheer") cheer(p, t, k); else laugh(p, t, k); return mk(c, pos, yawTo(pos, cmode === "cheer" ? bpos : kpos), p); };
  return {
    kalia: mk(KALIA, kpos, kyaw, kp, { spin }), bheem: mk(BHEEM, bpos, byaw, bp),
    chutki: side(CHUTKI, CHUT0, 1), raja: side(RAJA, RAJA0, 2), rani: side(RANI, RANI0, 3),
    dholu: mk(TWIN, DHOLU0, yawTo(DHOLU0, kpos), twinP(0)), bholu: mk(TWIN, BHOLU0, yawTo(BHOLU0, kpos), twinP(0.4)),
    crowd: crowdAct(t, cmode, bpos, kpos), rock: ROCK0, rockSpin: 0.4, aura: 0, heart: 0, eye: 0, q: [], dust,
    cloud: t > 1.1 && t < T.charge ? { at: add(headOf(mk(KALIA, kpos, kyaw, kp)), [0, 0.3, 0]), s: 0.55 * seg(t, 1.1, 1.4), struck: 0 } : undefined,
  };
}

function story(t: number): World {
  if (t < T.truth) return classic(t < T.rewind ? t : Math.max(0, T.rewind - (t - T.rewind) * 7));
  const kp = hRest(), bp = hRest(); breathe(kp, t); breathe(bp, t, 2);
  let kpos: V = [0, 0, 0.5], kyaw = 0, spin = 0, bpos: V = BH, byaw = -PI / 2;
  let rock: V = ROCK0, rockSpin = 0.4; let crowdMode: "cheer" | "laugh" | "idle" | "hide" | "sad" = "idle";
  let focus: V = BH; let laughAt: V = kpos;
  const w: Partial<World> = { aura: 0, heart: 0, eye: 0, q: [], dust: [] };
  let chut: A | null = null, raja: A | null = null, rani: A | null = null, dholu: A | null = null, bholu: A | null = null;
  const twin = (pos: V, yaw: number, k: number, f?: (p: HPose) => void) => { const p = hRest(); breathe(p, t, k * 3); f?.(p); return mk(TWIN, pos, yaw, p); };

  if (t < T.gaon) {
    // the truth: Kalia frustrated with all of Dholakpur
    hips(kp); angry(kp, 0.6); kp.smile = -0.6;
    bpos = [1.7, 0, -1.3]; byaw = 0.3; flex(bp, t); bp.smile = 1;
    if (t < T.pareshan) w.cloud = { at: add(headOf(mk(KALIA, kpos, kyaw, kp)), [0, 0.3, 0]), s: 0.55, struck: seg(t, 7.0, 7.4) };
    if (t >= T.pareshan && t < T.sigh) { kp.headYaw = 0.65 * Math.sin((t - T.pareshan) * 2.6); crowdMode = "laugh"; laughAt = kpos; }
    else crowdMode = "cheer";
    if (t >= T.sigh) { kp.eyes = 0.15; kp.headPitch = 0.3; kp.armL = [0, 0.1]; kp.armR = [0, -0.1]; kp.elbowL = kp.elbowR = -0.15; kp.anger = 0.2; kp.mouth = 0.25; kp.spine = 0.12; crowdMode = "idle"; }
  } else if (t < T.losing) {
    // a village where Bheem is the winner before the match even starts
    kpos = KH; kyaw = PI / 2; guard(kp); angry(kp, 0.5);
    const k = seg(t, T.gaon, 13.2); bpos = lerp3([3.0, 0, 1.6], BH, k); byaw = k < 1 ? yawTo([3.0, 0, 1.6], BH) : -PI / 2; if (k < 1) walkP(bp, t, 8, 1);
    if (k >= 1) { byaw = lerp(yawTo([3, 0, 1.6], BH), -PI / 2, seg(t, 13.2, 13.6)); guard(bp); bp.smile = 0.7; }
    crowdMode = "cheer"; focus = bpos;
    if (t >= T.winner) { cheer(bp, t); byaw = lerp(-PI / 2, -0.2, seg(t, T.winner, 15.0)); w.trophy = { at: add(headOf(mk(BHEEM, bpos, byaw, bp)), [0, 0.24 + 0.03 * Math.sin(t * 4), 0]), s: 0.9 * seg(t, T.winner, 15.0), struck: 0 }; kp.smile = -0.7; kp.anger = 1; }
  } else if (t < T.up) {
    crowdMode = "cheer";
    if (t < T.chutki + 0.3 || t < T.eat) {
      // Kalia is winning... until the laddu arrives
      const push = seg(t, T.losing, T.chutki);
      kpos = [-0.25 + 0.55 * push, 0, 0]; kyaw = PI / 2; kp.armL = [-1.45, -0.15]; kp.armR = [-1.45, 0.15]; kp.elbowL = kp.elbowR = -0.6; angry(kp, 0.8); kp.smile = 0.4; kp.spine = 0.25; walkP(kp, t, 6, 0.4);
      bpos = [0.3 + 0.55 * push, 0, 0]; byaw = -PI / 2; bp.sit = 0.3; bp.spine = -0.15; bp.armL = [-1.3, -0.15]; bp.armR = [-1.3, 0.15]; bp.elbowL = bp.elbowR = -0.9; bp.anger = 0.4; bp.brow = 0.5; bp.mouth = 0.5; bp.smile = -0.4;
      crowdMode = t < T.chutki ? "sad" : "cheer";
    }
    if (t >= T.chutki && t < T.power) {
      const from: V = [3.6, 0, 2.4], to: V = [1.45, 0, 0.75]; const k = seg(t, T.chutki, 19.1);
      const cp = hRest(); walkP(cp, t, 15, k < 1 ? 1 : 0); cp.armR = [-2.4, 0.25]; cp.elbowR = -0.3; cp.mouth = 0.6; cp.smile = 0.8;
      if (t < 19.3) { cp.handR = <Laddu glow={0.4} />; w.ladduHand = "chutki"; }
      else { cp.armR = [0, -0.1]; cp.elbowR = -0.15; clap(cp, t); }
      chut = mk(CHUTKI, lerp3(from, to, k), k < 1 ? yawTo(from, to) : yawTo(to, bpos), cp);
    }
    if (t >= T.eat && t < T.lift) {
      kpos = [0.15, 0, 0]; kyaw = PI / 2; bpos = [0.85, 0, 0];
      byaw = lerp(-PI / 2, 0.5, seg(t, 19.0, 19.5));
      if (t < T.power) { bp.sit = 0.3 * (1 - seg(t, 19.4, 19.8)); bp.armR = [-0.75, -0.1]; bp.elbowR = -2.45; bp.eyes = 0.3; bp.smile = 0.6; bp.mouth = 0.4 + 0.3 * Math.abs(Math.sin(t * 12)); bp.anger = 0; bp.brow = 0;
        if (t < 20.3) bp.handR = <group scale={1 - seg(t, 20.0, 20.3)}><Laddu glow={0.6} /></group>;
        w.laddu = { at: add(headOf(mk(BHEEM, bpos, byaw, bp)), [0, 0.34, 0]), s: 3 * seg(t, T.eat, 19.8) * (1 - seg(t, 20.5, 20.75)), glow: 0.8 };
        kp.armL = [0, 0.1]; kp.armR = [0, -0.1]; kp.mouth = 0.4; kp.brow = 0.4; kp.anger = 0; kp.smile = -0.2;
      } else { flex(bp, t); bp.smile = 0.9; bp.anger = 0.3; w.aura = seg(t, T.power, 21.2); kpos = lerp3([0.15, 0, 0], [-0.5, 0, 0.1], seg(t, 21.0, 21.8)); scared(kp); }
    }
    if (t >= T.lift) {
      bpos = [1.7, 0, -1.25]; byaw = -0.55; overhead(bp); bp.smile = 1; bp.mouth = 0.4; bp.anger = 0.3; w.aura = 0.7;
      const lk = seg(t, T.lift, 23.8); const top = add(headOf(mk(BHEEM, bpos, byaw, bp)), [0, 0.62, 0]);
      rock = lerp3([ROCK0[0], 0.45, ROCK0[2]], top, lk); rockSpin = 0.4 + lk * 0.6; bp.sit = 0.25 * (1 - lk);
      kpos = [-0.7, 0, 0.6]; kyaw = yawTo(kpos, bpos); scared(kp); kp.headPitch = -0.35; kp.lookY = 0.4;
      if (t > 24.5) { kp.sit = seg(t, 24.5, 24.9); kp.spine = -0.3; w.dust!.push({ at: kpos, age: t - 24.8 }); }
    }
  } else if (t < T.laugh) {
    // never gives up: gets up, comes back, challenges again
    crowdMode = "idle"; focus = BH;
    if (t < T.back) {
      kpos = [-0.7, 0, 0.6]; kyaw = 0.35; kp.sit = 1 - seg(t, 26.4, 27.6); kp.spine = lerp(-0.3, 0, seg(t, 26.4, 27.6));
      angry(kp, 0.35); kp.brow = -0.5; kp.smile = -0.1; kp.mouth = 0.1; kp.headPitch = -0.05;
      if (t > 27.6) { kp.armL = [-0.6, -0.2]; kp.armR = [-0.2, 0.2]; kp.elbowL = -1.6 - 0.4 * Math.sin(t * 16); }
      bpos = BH; byaw = -0.4; hips(bp); bp.smile = 0.8;
    } else {
      const from: V = [-3.8, 0, 1.9], to: V = [-1.0, 0, 0.15]; const k = seg(t, T.back, 30.4);
      kpos = lerp3(from, to, k); kyaw = k < 1 ? yawTo(from, to) : PI / 2; if (k < 1) walkP(kp, t, 9, 1);
      angry(kp, 0.6); kp.brow = -0.6;
      if (t >= T.challenge) { kp.armR = [-1.55, 0.05]; kp.elbowR = -0.05; kp.mouth = 0.75; angry(kp, 1); kp.mouth = 0.75; }
      bpos = BH; byaw = -PI / 2; hips(bp); bp.smile = 0.7; if (t > T.challenge) { bp.smile = 1; bp.brow = 0.3; }
    }
  } else if (t < T.bheemSide) {
    // the whole village laughs; only two don't
    const tt = t < T.notice ? t : T.notice + (t - T.notice) * 0.15;
    kpos = [-1.0, 0, 0.15]; kyaw = lerp(PI / 2, 0.3, seg(t, T.laughK - 0.3, T.laughK + 0.2)); sad(kp, 0.9); kp.tear = t > T.laughK ? seg(t, T.laughK, 35.4) : 0;
    bpos = BH; byaw = -PI / 2; laugh(bp, tt, 1);
    crowdMode = "laugh"; laughAt = kpos;
    const tw = (p: HPose) => { sad(p, 0.8); p.headPitch = 0.1; };
    dholu = twin(DHOLU0, yawTo(DHOLU0, kpos), 0, tw); bholu = twin(BHOLU0, yawTo(BHOLU0, kpos), 1, tw);
    if (t >= T.notice) {
      w.eye = seg(t, T.noticeB, 37.9);
      w.q = [{ at: [1.6, 2.4, -3.0], o: seg(t, 36.7, 37.0) }, { at: [3.0, 2.3, -1.8], o: seg(t, 36.9, 37.2) }, { at: [0.4, 2.4, -3.8], o: seg(t, 37.1, 37.4) }];
      const lp = (a: A) => a; void lp;
      // frozen slow-motion world
      return { ...(w as World), kalia: mk(KALIA, kpos, kyaw, kp), bheem: mk(BHEEM, bpos, byaw, bp),
        chutki: sideAct(CHUTKI, CHUT0, tt, "laugh", kpos, 1), raja: sideAct(RAJA, RAJA0, tt, "laugh", kpos, 2), rani: sideAct(RANI, RANI0, tt, "laugh", kpos, 3),
        dholu, bholu, crowd: crowdAct(tt, "laugh", BH, kpos), rock, rockSpin };
    }
  } else if (t < T.kaliaSide) {
    // Bheem had everyone
    bpos = [1.2, 0, 0.3]; byaw = -0.1; hips(bp); bp.smile = 1; breathe(bp, t);
    raja = mk(RAJA, [2.35, 0, -0.35], -0.35, (() => { const p = hRest(); breathe(p, t, 4); p.smile = 0.9; if (t >= T.raja) { p.armR = [-2.4, 0.3]; p.elbowR = -0.3; p.mouth = 0.4; } return p; })());
    rani = mk(RANI, [0.25, 0, -0.2], 0.25, (() => { const p = hRest(); breathe(p, t, 5); p.smile = 0.9; if (t >= T.rani) clap(p, t); return p; })());
    chut = mk(CHUTKI, [1.9, 0, 0.95], -0.25, (() => { const p = hRest(); breathe(p, t, 6); p.smile = 1; if (t >= T.chutkiN) cheer(p, t); p.handR = <Laddu />; return p; })());
    crowdMode = t >= T.sab ? "cheer" : "idle"; focus = bpos;
    kpos = [-3.2, 0, 1.0]; kyaw = 0.9; sad(kp, 0.5);
    dholu = twin([-3.9, 0, 0.6], 0.8, 0); bholu = twin([-2.6, 0, 0.4], 1.1, 1);
    if (t >= T.sab) { cheer(bp, t); }
  } else if (t < T.compare) {
    // Kalia had just two: Dholu and Bholu
    kpos = [-1.6, 0, 0.4]; kyaw = 0.15;
    if (t < T.loseTog) {
      sad(kp, 0.6); kp.headPitch = 0.1;
      if (t > 48.4) { kp.headYaw = t < 49.4 ? -0.6 : 0.6; kp.smile = 0.3; kp.brow = 0.2; }
      const dk = seg(t, 47.9, T.dholu + 0.2), bk = seg(t, 48.9, T.bholu + 0.15);
      const df: V = [-4.4, 0, 1.6], dt: V = [-2.1, 0, 0.62], bf: V = [-0.9, 0, -3.4], bt: V = [-1.1, 0, 0.62];
      dholu = twin(lerp3(df, dt, dk), dk < 1 ? yawTo(df, dt) : 0.3, 0, (p) => { if (dk > 0 && dk < 1) walkP(p, t, 15); p.smile = 0.9; p.mouth = 0.3; if (dk >= 1) { p.armR = [-0.9, -0.45]; p.elbowR = -0.4; } });
      bholu = twin(lerp3(bf, bt, bk), bk < 1 ? yawTo(bf, bt) : -0.3, 1, (p) => { if (bk > 0 && bk < 1) walkP(p, t, 15); p.smile = 0.9; p.mouth = 0.3; if (bk >= 1) { p.armL = [-0.9, 0.45]; p.elbowL = -0.4; } });
      dholu.show = dk > 0; bholu.show = bk > 0;
      w.heart = seg(t, T.bholu, 50.3);
      bpos = [2.4, 0, -1.4]; byaw = -0.4; crowdMode = "idle"; focus = bpos;
      if (t < T.dholu) cheer(bp, t);
    } else if (t < T.nextDay) {
      // they lose together
      kp.sit = 1; sad(kp, 1); kp.tear = 0.6; kp.headPitch = 0.4; kp.armL = [-0.5, -0.2]; kp.armR = [-0.5, 0.2]; kp.elbowL = kp.elbowR = -0.5;
      dholu = twin([-2.1, 0, 0.62], 0.6, 0, (p) => { p.sit = 1; sad(p, 0.8); p.armR = [-1.25, -0.55]; p.elbowR = -0.3; });
      bholu = twin([-1.1, 0, 0.62], -0.6, 1, (p) => { p.sit = 1; sad(p, 0.8); p.armL = [-1.25, 0.55]; p.elbowL = -0.3; });
      w.heart = 1 - seg(t, 50.6, 51.1); crowdMode = "hide"; bpos = [9, 0, 9];
      w.dust!.push({ at: [-1.6, 0, 0.5], age: (t - T.loseTog) * 0.6 });
    } else {
      // next morning they stand with him again
      const up = seg(t, 52.4, 53.6);
      kp.sit = 1 - up; kp.spine = 0.05; kp.headPitch = lerp(0.3, -0.05, up); angry(kp, 0.3 * up); kp.brow = -0.4 * up; kp.smile = 0.2 * up;
      if (t > T.khade) { guard(kp); kp.smile = 0.4; }
      dholu = twin([-2.1, 0, 0.62], 0.25, 0, (p) => { p.sit = 1 - seg(t, 52.2, 53.2); p.smile = 0.8; if (t > T.khade) { fistUp(p); p.mouth = 0.5; } });
      bholu = twin([-1.1, 0, 0.62], -0.25, 1, (p) => { p.sit = 1 - seg(t, 52.3, 53.3); p.smile = 0.8; if (t > T.khade) { p.armL = [-2.85, -0.2]; p.elbowL = -0.25; p.mouth = 0.5; } });
      crowdMode = "hide"; bpos = [9, 0, 9];
    }
  } else if (t < T.bachpan) {
    // the village plays for Bheem; the twins stay with Kalia even after he loses
    bpos = [1.3, 0, -0.4]; byaw = -0.6; cheer(bp, t); crowdMode = "cheer"; focus = bpos;
    kpos = [-1.6, 0, 0.4]; kyaw = 0.2;
    if (t < T.kaliaC) { guard(kp); angry(kp, 0.4); dholu = twin([-2.1, 0, 0.62], 0.5, 0, (p) => clap(p, t)); bholu = twin([-1.1, 0, 0.62], -0.5, 1, (p) => clap(p, t, 1)); }
    else {
      const up = seg(t, 59.6, 61.2); kp.sit = 1 - up; kp.spine = lerp(-0.2, 0, up); sad(kp, 1 - up); kp.smile = lerp(-0.5, 0.9, seg(t, 60.6, 61.4)); kp.brow = lerp(0.6, 0.1, up);
      kp.armL = [lerp(-1.3, 0, up), -0.5]; kp.armR = [lerp(-1.3, 0, up), 0.5]; kp.elbowL = kp.elbowR = -0.3;
      kp.headYaw = t > 61.4 ? 0.5 * Math.sin((t - 61.4) * 3) : 0;
      dholu = twin([-2.1, 0, 0.62], 0.9, 0, (p) => { p.armR = [-1.3, -0.3]; p.elbowR = -0.3; p.armL = [-1.3, -0.1]; p.elbowL = -0.3; p.spine = 0.25 * (1 - up); p.smile = 0.7; });
      bholu = twin([-1.1, 0, 0.62], -0.9, 1, (p) => { p.armL = [-1.3, 0.3]; p.elbowL = -0.3; p.armR = [-1.3, 0.1]; p.elbowR = -0.3; p.spine = 0.25 * (1 - up); p.smile = 0.7; });
      w.dust!.push({ at: kpos, age: t - T.kaliaC });
    }
  } else if (t < T.moral) {
    // we called the twins fools... they called him ustaad
    crowdMode = "hide"; bpos = [9, 0, 9];
    kpos = [-1.6, 0, 0.4]; kyaw = 0.1; hips(kp); kp.smile = 0.5; kp.headPitch = -0.12; kp.spine = -0.08;
    if (t < T.ustaadM) {
      dholu = twin([-2.1, 0, 0.62], 0.3, 0, (p) => { cheer(p, t); p.eyes = 0.3; p.smile = 1; p.mouth = 0.8; p.headRoll = 0.2 * Math.sin(t * 7); });
      bholu = twin([-1.1, 0, 0.62], -0.3, 1, (p) => { cheer(p, t, 2); p.eyes = 0.3; p.smile = 1; p.mouth = 0.8; p.headRoll = -0.2 * Math.sin(t * 7); });
      dholu.pos = [-2.1, 0.08 * Math.abs(Math.sin(t * 8)), 0.62]; bholu.pos = [-1.1, 0.08 * Math.abs(Math.sin(t * 8 + 1.5)), 0.62];
      w.q = [{ at: [-2.1, 1.35, 0.62], o: seg(t, 63.1, 63.5) }, { at: [-1.1, 1.35, 0.62], o: seg(t, 63.3, 63.7) }];
    } else {
      const bow = 0.55 * Math.max(0, Math.sin((t - T.ustaadM) * 2.2));
      dholu = twin([-2.1, 0, 0.62], yawTo([-2.1, 0, 0.62], kpos), 0, (p) => { namaste(p); p.spine = bow; p.eyes = 0.3; p.smile = 0.8; });
      bholu = twin([-1.1, 0, 0.62], yawTo([-1.1, 0, 0.62], kpos), 1, (p) => { namaste(p); p.spine = bow; p.eyes = 0.3; p.smile = 0.8; });
      if (t >= T.kabhi) { const k = seg(t, T.kabhi, 69.2); w.trophy = { at: add(headOf(mk(KALIA, kpos, kyaw, kp)), [0, 0.35 + 0.15 * seg(t, 69.6, 70.6) * -1, 0]), s: k * 1.1, struck: seg(t, 69.3, 69.6) }; kp.headPitch = -0.4; kp.lookY = 0.4; kp.smile = -0.1; kp.brow = 0.4; }
    }
  } else {
    // the moral at sunset: he is ustaad because he always gets back up
    crowdMode = "hide"; bpos = [9, 0, 9];
    const land = 71.5; const from: V = [1.3, 0, -0.3], to: V = [0, 0, 0.3];
    if (t < land) { const k = clamp((t - T.moral) / (land - T.moral)); kpos = arc(from, to, k, 1.0); spin = k * PI * 1.6; kyaw = -PI / 2; kp.armL = [-2.6, -0.8]; kp.armR = [-2.6, 0.8]; kp.mouth = 0.8; kp.eyes = 1.1; }
    else {
      kpos = to; kyaw = 0.15; spin = 0;
      const up1 = seg(t, T.ustaad, 75.6), up2 = seg(t, T.laut, 77.2);
      kp.sit = 1 - 0.55 * up1 - 0.45 * up2; kp.spine = lerp(-0.3, 0.1, up1) - 0.1 * up2; sad(kp, 1 - up1); kp.eyes = lerp(0.4, 0.9, up1);
      kp.armL = [lerp(0.2, -0.6, up1), -0.4]; kp.armR = [lerp(0.2, -0.6, up1), 0.4]; kp.elbowL = kp.elbowR = -0.6;
      if (up2 > 0.6) { fistUp(kp); kp.armL = [0.1, -0.3]; kp.elbowL = -1.6; kp.brow = -0.5; kp.anger = 0.3; kp.smile = 0.7; kp.mouth = 0.3; kp.headPitch = -0.15; }
      w.dust!.push({ at: to, age: t - land });
      if (t >= T.jeet && t < 74.4) w.trophy = { at: [0, 1.75, -0.3], s: 1.0 * seg(t, T.jeet, 73.6) * (1 - seg(t, 74.0, 74.4)), struck: 0 };
    }
    const dk = seg(t, 74.6, 75.9);
    dholu = twin(lerp3([-3.4, 0, 1.0], [-0.52, 0, 0.55], dk), dk < 1 ? PI / 2 : 0.45, 0, (p) => { if (dk > 0 && dk < 1) walkP(p, t, 15); p.smile = 0.9; if (t > 77) cheer(p, t); });
    bholu = twin(lerp3([3.0, 0, 1.0], [0.52, 0, 0.55], dk), dk < 1 ? -PI / 2 : -0.45, 1, (p) => { if (dk > 0 && dk < 1) walkP(p, t, 15); p.smile = 0.9; if (t > 77) cheer(p, t, 1.5); });
  }

  const kal = mk(KALIA, kpos, kyaw, kp, { spin });
  return {
    ...(w as World), kalia: kal, bheem: mk(BHEEM, bpos, byaw, bp, { show: bpos[0] < 8 }),
    chutki: chut ?? sideAct(CHUTKI, CHUT0, t, crowdMode, crowdMode === "laugh" ? laughAt : focus, 1),
    raja: raja ?? sideAct(RAJA, RAJA0, t, crowdMode, crowdMode === "laugh" ? laughAt : focus, 2),
    rani: rani ?? sideAct(RANI, RANI0, t, crowdMode, crowdMode === "laugh" ? laughAt : focus, 3),
    dholu: dholu ?? twin(DHOLU0, yawTo(DHOLU0, kpos), 0), bholu: bholu ?? twin(BHOLU0, yawTo(BHOLU0, kpos), 1),
    crowd: crowdAct(t, crowdMode, focus, laughAt), rock, rockSpin,
  };
}
function sideAct(c: Cast, pos: V, t: number, mode: string, focus: V, k: number): A {
  const p = hRest(); breathe(p, t, k * 2);
  if (mode === "cheer") cheer(p, t, k); else if (mode === "laugh") laugh(p, t, k); else if (mode === "sad") sad(p, 0.4);
  return mk(c, pos, yawTo(pos, focus), p, { show: mode !== "hide" });
}

// ------------------------------------------------------------------ cameras
const C = (pos: V, target: V, fov = 40, roll = 0): Cam => ({ pos, target, fov, roll });
const H = (a: A) => headOf(a);
const ease = (t: number, a: number, b: number) => seg(t, a, b);
function camAt(t: number, w: World): Cam {
  const k = w.kalia, b = w.bheem;
  if (t < T.truth) {
    const tc = t < T.rewind ? t : Math.max(0, T.rewind - (t - T.rewind) * 7);
    if (t >= T.rewind) return C([0, 1.7, 6.2], [0.4, 0.7, -0.4], 42);
    if (tc < 1.16) return C(lerp3([0.6, 2.4, 7.4], [0.3, 1.6, 6.0], ease(tc, 0, 1.16)), [0, 0.7, -0.6], 40);
    if (tc < T.charge) return C(add(H(k), rotY([0.35, 0.1, 1.6], k.yaw)), add(H(k), [0, 0.1, 0]), 38);
    if (tc < T.throw) return C([-0.4, 0.45, 2.9], [0.1, 0.75, 0], 46, -0.12);
    if (tc < T.land) return C([1.2, 0.8, 3.6], [1.6, 1.0, 0.2], 46);
    return C(lerp3([2.2, 0.85, 2.6], [2.3, 0.75, 2.2], ease(tc, T.land, 5.88)), [2.6, 0.45, 0.7], 40, 0.1);
  }
  if (t < T.gaon) {
    if (t < T.pareshan) return C(add(H(k), rotY([0.15, 0.1, lerp(1.8, 1.5, ease(t, T.truth, 8))], k.yaw)), add(H(k), [0, 0.1, 0]), 38);
    if (t < T.sigh) { const e = ease(t, T.pareshan, 9.6); return C(lerp3([0.3, 1.2, 2.2], [0.6, 4.6, 7.0], e), [0.2, lerp(0.85, 0.4, e), lerp(0.4, -1.2, e)], lerp(40, 48, e)); }
    return C(add(H(k), [0.3, -0.18, 1.3]), add(H(k), [0, -0.05, 0]), 36);
  }
  if (t < T.losing) {
    if (t < T.comp) { const e = ease(t, T.gaon, T.comp); return C(lerp3([10, 7.5, 13], [5.5, 3.4, 7.8], e), [0.4, lerp(1.4, 0.7, e), -1.5], 42); }
    if (t < T.winner) return C(lerp3([0, 1.25, 4.0], [0, 1.15, 3.4], ease(t, T.comp, T.winner)), [0, 0.75, 0], 40);
    return C(add(H(k), rotY([-0.35, 0.12, -0.75], k.yaw)), add(H(b), [0, 0.15, 0]), 38);
  }
  if (t < T.up) {
    if (t < T.chutki) return C([0.4, 0.62, 2.3], [0.4, 0.68, 0], 44, 0.08);
    if (t < T.eat) { const c = w.chutki; return C(add(c.pos, [0.5, 0.85, 2.3]), add(H(c), [-0.35, -0.25, 0]), 44); }
    if (t < T.power) return faceCam(H(b), b.yaw, 1.4, -0.2, 0.12, 38);
    if (t < T.lift) return C(add(b.pos, rotY([0.25, 0.3, 1.45], b.yaw)), add(H(b), [0, -0.05, 0]), 44, -0.08);
    return C(lerp3([0.6, 0.22, 2.5], [0.75, 0.25, 2.2], ease(t, T.lift, T.up)), [1.55, 1.2, -1.1], 52);
  }
  if (t < T.laugh) {
    if (t < T.back) return C(add(k.pos, rotY([0.15, 0.55 + 0.25 * (1 - k.p.sit), 1.25], 0.35)), add(H(k), [0, -0.1, 0]), 38);
    if (t < T.challenge) return C(add(k.pos, [1.3, 0.95, 3.3]), add(H(k), [0, -0.3, 0]), 44);
    return C(add(H(b), rotY([0.32, 0.08, -0.8], b.yaw)), add(H(k), [0, -0.05, 0]), 36);
  }
  if (t < T.bheemSide) {
    if (t < T.laughK) return C(lerp3([-1.5, 1.2, 1.7], [-1.3, 1.25, 1.4], ease(t, T.laugh, T.laughK)), [1.6, 1.0, -2.6], 50);
    if (t < T.notice) return faceCam(H(k), k.yaw, 1.35, 0.12, 0.06, 36);
    if (t < T.noticeB) { const e = ease(t, T.notice, T.noticeB); return C(lerp3([0.2, 2.6, 5.6], [-0.6, 2.0, 4.2], e), [-0.6, 0.9, -0.8], 44); }
    const tw = lerp3(w.dholu.pos, w.bholu.pos, 0.5); const e = ease(t, T.noticeB, 39.0);
    return C(lerp3(add(tw, [1.0, 1.3, 3.4]), add(tw, [0.7, 0.9, 2.4]), e), add(tw, [0, 0.85, 0]), 42);
  }
  if (t < T.kaliaSide) {
    if (t < T.raja) { const e = ease(t, T.bheemSide, T.raja); return C(lerp3([1.2, 1.5, 4.8], [1.2, 1.7, 5.6], e), [1.2, 0.95, -0.4], 42); }
    if (t < T.rani) return faceCam(H(w.raja), w.raja.yaw, 1.6, 0.2, 0.05, 36);
    if (t < T.chutkiN) return faceCam(H(w.rani), w.rani.yaw, 1.4, 0.15, 0.08, 36);
    if (t < T.sab) return faceCam(H(w.chutki), w.chutki.yaw, 1.4, -0.15, 0.08, 36);
    { const e = ease(t, T.sab, T.kaliaSide); return C(lerp3([1.0, 1.8, 5.2], [0.0, 3.0, 7.6], e), [0.8, 0.9, -1.0], 46); }
  }
  if (t < T.compare) {
    if (t < T.doLog) { const e = ease(t, T.kaliaSide, T.doLog); return C(lerp3([0.6, 1.4, 4.6], [-0.2, 1.2, 4.0], e), [-0.5, 0.75, 0], 46); }
    if (t < 48.4) return faceCam(H(k), k.yaw, 1.8, 0.1, 0.05, 38);
    if (t < T.loseTog) return C(lerp3([-1.6, 1.05, 4.2], [-1.6, 1.0, 3.7], ease(t, 48.4, T.loseTog)), [-1.6, 0.72, 0.45], 44);
    if (t < T.nextDay) return C(lerp3([-1.6, 0.85, 3.4], [-1.6, 0.8, 3.0], ease(t, T.loseTog, T.nextDay)), [-1.6, 0.45, 0.5], 44);
    return C(lerp3([-1.3, 0.22, 3.5], [-1.5, 0.25, 3.0], ease(t, T.nextDay, T.compare)), [-1.6, 0.85, 0.4], 50);
  }
  if (t < T.bachpan) {
    if (t < T.twinsC) { const e = ease(t, T.compare, T.twinsC); return C(lerp3([-0.2, 4.4, 7.6], [-0.5, 3.6, 6.6], e), [0.0, 0.5, -0.6], 46); }
    if (t < T.kaliaC) return C([-1.6, 0.95, 3.7], [-1.6, 0.7, 0.45], 44);
    if (t < 60.9) return C([-1.3, 0.75, 3.2], [-1.6, 0.55, 0.45], 44);
    return faceCam(H(k), k.yaw, 1.5, 0.12, 0.05, 36);
  }
  if (t < T.moral) {
    if (t < T.ustaadM) return C(lerp3([-1.6, 1.1, 4.0], [-1.6, 1.0, 3.5], ease(t, T.bachpan, T.ustaadM)), [-1.6, 0.8, 0.5], 44);
    if (t < T.kabhi) return C(lerp3([-0.9, 0.5, 3.2], [-1.0, 0.5, 2.9], ease(t, T.ustaadM, T.kabhi)), add(H(k), [0, -0.3, 0]), 46);
    return C(add(H(k), [0.25, -0.1, 1.9]), add(H(k), [0, 0.25, 0]), 42);
  }
  if (t < T.ustaad) return C(lerp3([0.5, 0.95, 4.6], [0.3, 0.9, 4.0], ease(t, T.moral, T.ustaad)), [0.2, 0.7, 0.1], 46);
  if (t < T.hold) { const e = ease(t, T.ustaad, T.hold); return C(lerp3([0.1, 0.4, 2.9], [0.05, 0.2, 2.4], e), add(k.pos, [0, lerp(0.5, 0.9, e), 0]), 50); }
  { const e = ease(t, T.hold, END); return C(lerp3([0.05, 0.2, 2.4], [0.4, 1.1, 5.0], e), add(k.pos, [0, 0.8, 0]), 50); }
}

// ------------------------------------------------------------------ render
const Person: React.FC<{ a: A }> = ({ a }) => a.show === false ? null : (
  <>
    <group position={a.pos} rotation={[0, a.yaw, 0]}>
      <group position={[0, 0.5 * a.c.scale[1], 0]} rotation={[a.spin ?? 0, 0, a.roll ?? 0]}>
        <group position={[0, -0.5 * a.c.scale[1], 0]} scale={a.c.scale}><Human look={a.c.look} p={a.p} /></group>
      </group>
    </group>
    <Blob at={[a.pos[0], 0, a.pos[2]]} sx={0.62 * a.c.scale[0]} o={a.pos[1] > 0.2 ? 0.25 : 0.6} />
  </>
);

const Scene: React.FC<{ t: number }> = ({ t }) => {
  const w = story(t);
  const cam = camAt(t, w);
  const people = [w.kalia, w.bheem, w.chutki, w.raja, w.rani, w.dholu, w.bholu, ...w.crowd];
  return (
    <>
      <CameraRig cam={cam} />
      <OutdoorLight name={lightAt(t)} />
      <Village t={t} />
      {people.map((a, i) => <Person key={i} a={a} />)}
      <Boulder at={w.rock} spin={w.rockSpin} />
      {w.rock[1] < 0.5 ? <Blob at={[w.rock[0], 0, w.rock[2]]} sx={1.5} /> : null}
      <Aura at={w.bheem.pos} k={w.aura} t={t} />
      {w.cloud ? <Cloud at={w.cloud.at} s={w.cloud.s} struck={w.cloud.struck} /> : null}
      {w.trophy ? <Trophy at={w.trophy.at} s={w.trophy.s} spin={t * 1.6} struck={w.trophy.struck} /> : null}
      {w.laddu ? <group position={w.laddu.at} rotation={[0, t * 2, 0]}><Laddu s={w.laddu.s} glow={w.laddu.glow} /></group> : null}
      {w.heart > 0.01 ? <group position={add(lerp3(w.dholu.pos, w.bholu.pos, 0.5), [0, 1.55 + 0.04 * Math.sin(t * 5), 0])} scale={0.42 * w.heart * (1 + 0.08 * Math.sin(t * 9))} rotation={[0, 0.3 * Math.sin(t * 2), 0]}><Heart glow={0.6} /></group> : null}
      {w.eye > 0.01 ? <Sign tex={eyeTex()} at={add(lerp3(w.dholu.pos, w.bholu.pos, 0.5), [0, 1.5, 0])} s={0.55 * w.eye} /> : null}
      {w.q.map((q, i) => <Sign key={"q" + i} tex={glyphTex("?", "#ffd23a")} at={q.at} s={0.45} o={q.o} />)}
      {w.dust.map((d, i) => <Dust key={"d" + i} at={d.at} age={d.age} />)}
    </>
  );
};

const CUTS = [T.charge, T.throw, T.land, T.pareshan, T.sigh, T.comp, T.winner, T.losing, T.chutki, T.eat, T.lift, T.up, T.back, T.challenge, T.laugh, T.laughK, T.raja, T.rani, T.chutkiN, T.sab, T.doLog, 48.4, T.loseTog, T.twinsC, T.kaliaC, 60.9, T.ustaadM, T.kabhi, T.ustaad];
const shakeAt = (t: number) => Math.max(0, ...[T.land, 23.8, 24.85, 71.5].map((x) => 1 - Math.abs(t - x) / 0.22));

export const Kalia: React.FC = () => {
  const frame = useCurrentFrame(); const t = frame / FPS; const grade = gradeAt(t);
  const rewind = t >= T.rewind && t < T.truth; const shake = shakeAt(t);
  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <AbsoluteFill style={{ filter: gradeFilter(grade, frame), transform: layerTransform(frame, grade, rewind, shake) }}>
        <ThreeCanvas width={2160} height={3840} camera={{ fov: 40, position: [0, 2, 6] }}><Scene t={t} /></ThreeCanvas>
      </AbsoluteFill>
      <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 1920, transform: "scale(2)", transformOrigin: "0 0" }}>
        <Overlay t={t} frame={frame} subs={SUBS} grade={grade} cuts={CUTS} flashes={[T.truth, T.winner, T.power, T.bachpan]} blackDips={[T.notice, T.kaliaSide, T.moral]} end={END} rewind={rewind} shake={shake * 0.4} />
        <div style={{ position: "absolute", top: 96, right: 54, fontFamily: "'Poppins', 'Noto Sans', sans-serif", fontWeight: 800, fontSize: 34, color: "rgba(255,255,255,0.88)", textShadow: "0 2px 10px rgba(0,0,0,0.7)", letterSpacing: 0.5 }}>@anshul_rathaur47</div>
      </div>
    </AbsoluteFill>
  );
};
