import * as THREE from "three";
import { ThreeCanvas } from "@remotion/three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { HLook, Human, Sheep, canvasTex, clamp, clothMat, dirtTex, hRest, lerp, mat, mudTex, plainMat, rng, sRest, seg } from "./Real";
import { Act, Blob, Cam, CameraRig, Grade, OutdoorLight, Overlay, Sub, V, add, faceCam, gradeFilter, headOf, layerTransform, lerp3, yawTo } from "./Stage";
import { Heart } from "./Croc";
import { Mosquito, qRest } from "./Mosquito";

// "Tu to sardiyon mein nahata hi nahi hai" — the satire twist reel: he skips winter baths to save water. See notes.md.
export const DURATION = 1719;
const FPS = 30;
const END = DURATION / FPS;
const PI = Math.PI;

const SUBS: Sub[] = [
  [0.0, 2.25, "तू तो सर्दियों में नहाता ही नहीं है —"],
  [2.32, 5.25, "हर कोई बस यही ताना मारकर रख देता है।"],
  [5.33, 8.4, "पर क्या कभी किसी को पता है कि वो ऐसा क्यों करता है?"],
  [8.56, 10.1, "ज़रा ध्यान से सोचो।"],
  [10.19, 12.2, "वो ठंड से डरकर नहाना नहीं छोड़ता,"],
  [12.24, 18.1, "वो तो बस इस प्यासी पृथ्वी और गिरते हुए पानी को बचाने के लिए अपनी ये कुर्बानी देता है।"],
  [18.24, 21.12, "उसे पता है कि दुनिया में बूँद-बूँद पानी ख़त्म हो रहा है,"],
  [21.16, 24.15, "और आने वाली पीढ़ियों के लिए एक-एक बाल्टी कीमती है।"],
  [24.18, 26.98, "वो आलस की वजह से रज़ाई में नहीं छिपा रहता,"],
  [27.0, 30.14, "वो तो अपने हिस्से का पानी बचाकर किसी प्यासे इंसान"],
  [30.16, 32.7, "या बेज़ुबान जानवर की प्यास बुझाना चाहता है।"],
  [32.82, 34.94, "लोग उसे गंदा कह कर मज़ाक उड़ाते हैं,"],
  [34.96, 37.4, "पर वो चुपचाप सब कुछ सह लेता है,"],
  [37.42, 40.3, "ताकि धरती माँ की कोख सूखी ना रह जाए।"],
  [40.42, 42.9, "उसका ना नहाना उसकी लापरवाही नहीं,"],
  [42.94, 45.24, "इस प्रकृति के प्रति उसका वो सच्चा प्यार है,"],
  [45.26, 46.98, "जिसे कोई समझ नहीं पाता।"],
  [47.0, 51.1, "क्योंकि कभी-कभी पानी और इस पृथ्वी को बचाने के लिए"],
  [51.12, 55.7, "ख़ुद दुनिया की नज़र में गंदा बनना पड़ता है।"],
];
const T = {
  taunt: 2.32, why: 5.33, think: 8.56, rewindEnd: 9.5, brave: 10.19, save: 12.24, atPump: 13.5, earth: 15.3, drop: 18.24, bucketUp: 21.16,
  razai: 24.18, give: 27.0, pour1: 28.4, animal: 30.16, pour2: 31.0, mock: 32.82, silent: 34.96, dharti: 37.42, love: 40.42, prakriti: 42.94,
  noOne: 45.26, moral: 47.0, ganda: 51.12,
};

// ---------------------------------------------------------------- the courtyard
const CHARPAI: V = [-0.7, 0, -0.2];
const SEAT_Y = 0.27;
const PUMP: V = [1.15, 0, -0.75];
const BUCKET0: V = [1.15, 0, -0.42];
const PATCH: V = [2.3, 0, 0.75];
const OLD: V = [-2.05, 0, 0.9];
const SHEEP: V = [-1.35, 0, 1.95];
const BOWL: V = [-1.35, 0, 2.38];
const MOM: V = [0.75, 0, 0.5], FRIEND: V = [1.3, 0, 0.95], SIS: V = [1.6, 0, 0.3];

const crackTex = (wet: boolean) => canvasTex("crack" + wet, 512, (x, n, r) => {
  const g = x.createRadialGradient(n / 2, n / 2, 20, n / 2, n / 2, n / 2); g.addColorStop(0, wet ? "#4a3220" : "#c8a070"); g.addColorStop(0.85, wet ? "#5a3e28" : "#b89060"); g.addColorStop(1, "rgba(0,0,0,0)");
  x.fillStyle = g; x.fillRect(0, 0, n, n);
  if (!wet) { x.strokeStyle = "#6a4a2a"; x.lineWidth = 3; for (let i = 0; i < 60; i++) { let px = n / 2 + (r() - 0.5) * n * 0.8, py = n / 2 + (r() - 0.5) * n * 0.8; x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 5; k++) { px += (r() - 0.5) * 70; py += (r() - 0.5) * 70; x.lineTo(px, py); } x.stroke(); } }
  else { x.fillStyle = "rgba(120,170,220,0.35)"; for (let i = 0; i < 14; i++) { x.beginPath(); x.ellipse(n / 2 + (r() - 0.5) * 260, n / 2 + (r() - 0.5) * 260, 30 + r() * 40, 18 + r() * 20, r() * 3, 0, PI * 2); x.fill(); } }
});
const quiltTex = () => canvasTex("quilt", 256, (x, n, r) => {
  x.fillStyle = "#c2304a"; x.fillRect(0, 0, n, n);
  for (let i = 0; i < 40; i++) { const cx = r() * n, cy = r() * n; x.fillStyle = ["#f4c040", "#f8f0e0", "#3a8a5a"][i % 3]; for (let k = 0; k < 5; k++) { x.beginPath(); x.ellipse(cx + Math.cos(k * 1.26) * 7, cy + Math.sin(k * 1.26) * 7, 5, 3, k * 1.26, 0, PI * 2); x.fill(); } }
  x.strokeStyle = "rgba(255,240,220,0.5)"; x.lineWidth = 2; for (let i = 0; i < 8; i++) { x.beginPath(); x.moveTo(0, i * 32); x.lineTo(n, i * 32 + 16); x.stroke(); }
}, [2, 2]);
const signTex = (kind: string) => canvasTex("sign" + kind, 256, (x, n) => {
  x.clearRect(0, 0, n, n); x.textAlign = "center"; x.textBaseline = "middle";
  if (kind === "q") { x.fillStyle = "#ffe14a"; x.strokeStyle = "#3a1a00"; x.lineWidth = 14; x.font = "bold 220px sans-serif"; x.strokeText("?", n / 2, n / 2 + 10); x.fillText("?", n / 2, n / 2 + 10); }
  if (kind === "x") { x.strokeStyle = "#e01818"; x.lineWidth = 34; x.lineCap = "round"; x.beginPath(); x.moveTo(50, 50); x.lineTo(n - 50, n - 50); x.moveTo(n - 50, 50); x.lineTo(50, n - 50); x.stroke(); }
  if (kind === "stink") { x.strokeStyle = "#7ab830"; x.lineWidth = 14; x.lineCap = "round"; for (let k = 0; k < 3; k++) { x.beginPath(); for (let i = 0; i <= 30; i++) { const y = 230 - i * 7, xx = 60 + k * 68 + Math.sin(i * 0.6 + k) * 14; i ? x.lineTo(xx, y) : x.moveTo(xx, y); } x.stroke(); } }
  if (kind === "drop") { x.fillStyle = "#3aa8ff"; x.beginPath(); x.moveTo(n / 2, 20); x.bezierCurveTo(n / 2 + 20, 90, n - 40, 130, n - 40, 170); x.arc(n / 2, 170, n / 2 - 40, 0, PI); x.bezierCurveTo(40, 130, n / 2 - 20, 90, n / 2, 20); x.fill(); x.fillStyle = "rgba(255,255,255,0.7)"; x.beginPath(); x.ellipse(n / 2 - 30, 160, 14, 26, 0.3, 0, PI * 2); x.fill(); }
  if (kind === "bubble") { x.fillStyle = "#ffffff"; x.strokeStyle = "#3a3a3a"; x.lineWidth = 6; x.beginPath(); x.ellipse(n / 2, n / 2 - 20, 110, 80, 0, 0, PI * 2); x.fill(); x.stroke(); for (const [cx, cy, rr] of [[60, 210, 16], [32, 238, 9]]) { x.beginPath(); x.arc(cx, cy, rr, 0, PI * 2); x.fill(); x.stroke(); }
    x.fillStyle = "#3aa8ff"; x.beginPath(); x.moveTo(n / 2, 50); x.bezierCurveTo(n / 2 + 12, 90, n / 2 + 45, 115, n / 2 + 45, 140); x.arc(n / 2, 140, 45, 0, PI); x.bezierCurveTo(n / 2 - 45, 115, n / 2 - 12, 90, n / 2, 50); x.fill(); }
  if (kind === "laugh") { x.fillStyle = "#ffe14a"; x.strokeStyle = "#3a1a00"; x.lineWidth = 8; x.font = "bold 92px sans-serif"; x.strokeText("HA HA", n / 2, n / 2); x.fillText("HA HA", n / 2, n / 2); }
});
const Sign: React.FC<{ kind: string; at: V; s: number }> = ({ kind, at, s }) => s > 0.01 ? <sprite position={at} scale={[s, s, 1]}><spriteMaterial map={signTex(kind)} transparent depthTest={false} /></sprite> : null;

const Bucket: React.FC<{ water?: number; tilt?: number }> = ({ water = 0.8, tilt = 0 }) => (
  <group rotation={[tilt, 0, 0]}>
    <mesh position={[0, 0.13, 0]}><cylinderGeometry args={[0.13, 0.1, 0.26, 24, 1, true]} /><meshStandardMaterial color="#2a7ad0" roughness={0.4} side={THREE.DoubleSide} /></mesh>
    <mesh position={[0, 0.005, 0]}><cylinderGeometry args={[0.1, 0.1, 0.01, 24]} /><meshStandardMaterial color="#2a6ab8" /></mesh>
    {water > 0.02 ? <mesh position={[0, 0.02 + 0.22 * water, 0]} rotation={[-PI / 2, 0, 0]}><circleGeometry args={[0.1 + 0.028 * water, 24]} /><meshStandardMaterial color="#5ab8f0" roughness={0.05} metalness={0.1} emissive="#1a5a90" emissiveIntensity={0.25} /></mesh> : null}
    <mesh position={[0, 0.26, 0]} rotation={[0, 0, 0]}><torusGeometry args={[0.13, 0.006, 6, 24, PI]} /><meshStandardMaterial color="#c8c8c8" metalness={0.8} roughness={0.3} /></mesh>
  </group>
);
const HandPump: React.FC<{ handle: number; drip: number; t: number }> = ({ handle, drip, t }) => {
  const iron = plainMat("#2f6a4a", 0.45, 0.5);
  return (
    <group position={PUMP}>
      <mesh position={[0, 0.04, 0]} material={plainMat("#9a9488", 0.9)}><boxGeometry args={[0.7, 0.08, 0.7]} /></mesh>
      <mesh position={[0, 0.5, 0]} material={iron}><cylinderGeometry args={[0.06, 0.07, 0.9, 16]} /></mesh>
      <mesh position={[0, 0.98, 0]} material={iron}><cylinderGeometry args={[0.08, 0.06, 0.12, 16]} /></mesh>
      <mesh position={[0, 0.78, 0.12]} rotation={[PI / 2 - 0.35, 0, 0]} material={iron}><cylinderGeometry args={[0.028, 0.034, 0.24, 12]} /></mesh>
      <group position={[0, 1.02, -0.05]} rotation={[0.45 - 0.7 * handle, 0, 0]}>
        <mesh position={[0, 0, -0.32]} rotation={[PI / 2, 0, 0]} material={iron}><cylinderGeometry args={[0.018, 0.018, 0.64, 10]} /></mesh>
      </group>
      {drip > 0 ? Array.from({ length: 4 }, (_, k) => { const ph = (t * 1.6 + k / 4) % 1; return <mesh key={k} position={[0, 0.66 - ph * 0.55, 0.22]} scale={[0.012, 0.018, 0.012]}><sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial color="#7ac8ff" transparent opacity={0.85 * drip} /></mesh>; }) : null}
      {drip > 0 ? <mesh position={[0, 0.087, 0.22]} rotation={[-PI / 2, 0, 0]} scale={0.6 + 0.4 * drip}><circleGeometry args={[0.12, 20]} /><meshStandardMaterial color="#6a90a8" transparent opacity={0.6} roughness={0.1} /></mesh> : null}
    </group>
  );
};
const Charpai: React.FC = () => {
  const wood = plainMat("#7a4a22", 0.7);
  return (
    <group position={CHARPAI}>
      {[[-0.9, -0.42], [0.9, -0.42], [-0.9, 0.42], [0.9, 0.42]].map(([x, z], k) => <mesh key={k} position={[x, 0.2, z]} material={wood}><cylinderGeometry args={[0.04, 0.035, 0.4, 10]} /></mesh>)}
      {[-0.42, 0.42].map((z, k) => <mesh key={"r" + k} position={[0, 0.4, z]} material={wood}><boxGeometry args={[1.9, 0.06, 0.06]} /></mesh>)}
      {[-0.9, 0.9].map((x, k) => <mesh key={"s" + k} position={[x, 0.4, 0]} material={wood}><boxGeometry args={[0.06, 0.06, 0.9]} /></mesh>)}
      <mesh position={[0, 0.41, 0]} material={mat("niwar", () => new THREE.MeshStandardMaterial({ map: canvasTex("niwar", 128, (x, n) => { x.fillStyle = "#e8dcc0"; x.fillRect(0, 0, n, n); x.fillStyle = "#b8a888"; for (let i = 0; i < n; i += 16) { x.fillRect(i, 0, 6, n); x.fillRect(0, i, n, 6); } }, [8, 4]), roughness: 1 }))}><boxGeometry args={[1.78, 0.02, 0.8]} /></mesh>
    </group>
  );
};
const Sapling: React.FC<{ k: number; t: number }> = ({ k, t }) => k < 0.02 ? null : (
  <group position={add(PATCH, [0, 0, 0])} scale={k}>
    <mesh position={[0, 0.12, 0]}><cylinderGeometry args={[0.008, 0.012, 0.24, 6]} /><meshStandardMaterial color="#4a7a2a" /></mesh>
    {Array.from({ length: 6 }, (_, i) => <mesh key={i} position={[Math.cos(i * 2.1) * 0.05, 0.12 + i * 0.022, Math.sin(i * 2.1) * 0.05]} rotation={[Math.cos(i) * 0.6, i * 2.1, 0.5 + 0.05 * Math.sin(t * 3 + i)]} scale={[0.045, 0.012, 0.025]}><sphereGeometry args={[1, 10, 6]} /><meshStandardMaterial color="#3ab84a" roughness={0.6} /></mesh>)}
  </group>
);

// ---------------------------------------------------------------- people
const HERO: HLook = { skin: "#9c6a46", hair: "#1a120c", hairStyle: "short", top: "#2f7a64", topStyle: "shirt", bottom: "#2a3248", bottomStyle: "pants", vest: "#e0a830", cap: "#c8302a", stubble: "#2a1a10", chappal: "plain" };
const MOMLOOK: HLook = { skin: "#a87350", hair: "#1c1410", hairStyle: "bun", top: "#e8a020", topStyle: "blouse", bottom: "#6a2a8a", bottomStyle: "saree", pallu: "#6a2a8a", bindi: true };
const FRIENDLOOK: HLook = { skin: "#8c5a3a", hair: "#120c08", hairStyle: "short", top: "#d84a3a", topStyle: "shirt", bottom: "#3a3a42", bottomStyle: "pants", moustache: "#120c08" };
const SISLOOK: HLook = { skin: "#b07850", hair: "#140c08", hairStyle: "kidgirl", top: "#3a9ad8", topStyle: "frock", bottom: "#3a9ad8", bottomStyle: "shorts" };
const OLDLOOK: HLook = { skin: "#7a5038", hair: "#e0dcd4", hairStyle: "short", top: "#e8e0cc", topStyle: "kurta", bottom: "#e8e0cc", bottomStyle: "dhoti", beard: "#e0dcd4", turban: "#e8c040" };
const HS = 0.95;

const along = (pts: V[], k: number): { pos: V; yaw: number } => {
  const n = pts.length - 1, f = clamp(k) * n, i = Math.min(n - 1, Math.floor(f)), u = f - i;
  return { pos: lerp3(pts[i], pts[i + 1], u), yaw: yawTo(pts[i], pts[i + 1]) };
};
type Hero = Act & { quilt: number; cape: number; bucket: number; bucketW: number; tilt: number };
function heroAt(t: number): Hero {
  const p = hRest(); p.eyes = Math.sin(t * 1.3) > 0.985 ? 0.1 : 1;
  const seatP: V = [CHARPAI[0] + 0.1, SEAT_Y, CHARPAI[2] + 0.18];
  let pos: V = seatP, yaw = 0.15, quilt = 0, cape = 0, bucket = 0, bucketW = 0.85, tilt = 0;
  const shiver = (k = 1) => { p.sit = 1; p.spine = 0.3 + 0.02 * Math.sin(t * 40) * k; p.armL = [-1.0, 0.28]; p.armR = [-1.0, -0.28]; p.elbowL = -2.0; p.elbowR = -2.0; p.headPitch = 0.1; };
  if (t < T.brave) {
    shiver(); quilt = 1; p.smile = -0.2; p.brow = 0.3;
    if (t > T.taunt) { p.smile = -0.4; p.headYaw = 0.35; p.brow = -0.3; p.mouth = 0.1; }
    if (t > T.why) { p.headYaw = 0; p.smile = 0.1; p.eyes = 1.1; p.brow = 0.6; }
    if (t > T.think) { p.smile = 0.6; p.eyes = 0.7; }
  } else if (t < T.save) {
    pos = [CHARPAI[0] + 0.25, 0, 0.45]; yaw = 0.25;
    const k = seg(t, T.brave, T.brave + 0.6);
    p.armL = [lerp(0, 0.25, k), lerp(0.1, 0.55, k)]; p.armR = [lerp(0, 0.25, k), lerp(-0.1, -0.55, k)]; p.elbowL = -1.9 * k; p.elbowR = -1.9 * k; p.spine = -0.08 * k;
    p.smile = 0.8; p.headPitch = -0.15 * k; p.brow = -0.4;
  } else if (t < T.drop) {
    const k = seg(t, T.save, T.atPump);
    const r = along([[CHARPAI[0] + 0.25, 0, 0.45], [0.4, 0, 0.1], [PUMP[0] - 0.1, 0, PUMP[2] + 0.62]], k);
    pos = r.pos; yaw = k < 1 ? r.yaw : PI + 0.05;
    if (k < 1) { p.walk = 1; p.phase = t * 11; p.spine = 0.18; p.brow = 0.8; p.eyes = 1.15; p.mouth = 0.3; p.armL = [Math.sin(t * 11) * 0.7, 0.15]; p.armR = [-Math.sin(t * 11) * 0.7, -0.15]; }
    else if (t < T.earth) { const g = seg(t, T.atPump, T.atPump + 0.5); p.armR = [lerp(0, -1.5, g), -0.15]; p.elbowR = -0.3; p.spine = 0.2; p.smile = 0.5; p.headPitch = 0.3; }
    else { const g = seg(t, T.earth, T.earth + 0.5); p.armR = [0.5 * g, -0.1]; p.elbowR = -2.35 * g; p.eyes = lerp(1, 0.1, g); p.smile = 0.6; p.headPitch = -0.15 * g; yaw = PI * 0.15 + (1 - g) * PI * 0.85; }
  } else if (t < T.razai) {
    pos = [0.75, 0, 0.0]; yaw = 0.35; bucket = 1;
    p.armR = [-0.2, -0.12]; p.elbowR = -0.25; p.smile = 0.5; p.headPitch = 0.2;
    if (t > T.bucketUp) { const k = seg(t, T.bucketUp, T.bucketUp + 0.6); p.armR = [lerp(-0.2, -2.7, k), lerp(-0.12, 0.1, k)]; p.elbowR = lerp(-0.25, -0.1, k); p.smile = 1; p.headPitch = -0.35 * k; p.mouth = 0.4; p.armL = [0, 0.6 * k]; }
  } else if (t < T.give) {
    shiver(0.3); quilt = 1; p.eyes = 1.1; p.lookX = 0.4; p.smile = 0.3; p.headYaw = 0.3; p.headPitch = -0.1;
  } else if (t < T.mock) {
    bucket = 1; bucketW = t < T.pour1 + 0.9 ? 0.85 : t < T.pour2 ? 0.5 : 0.5 - 0.3 * seg(t, T.pour2, T.pour2 + 0.9);
    if (t < T.pour1) { const r = along([[CHARPAI[0] + 0.3, 0, 0.5], [OLD[0] + 0.62, 0, OLD[2] + 0.1]], seg(t, T.give, T.pour1)); pos = r.pos; yaw = r.yaw; p.walk = 1; p.phase = t * 10; p.armR = [-0.2, -0.14]; p.elbowR = -0.2; p.armL = [Math.sin(t * 10) * 0.5, 0.15]; p.smile = 0.6; }
    else if (t < T.animal) { pos = [OLD[0] + 0.62, 0, OLD[2] + 0.1]; yaw = -PI / 2; const k = seg(t, T.pour1, T.pour1 + 0.5); p.armR = [lerp(-0.2, -1.0, k), -0.1]; p.elbowR = -0.3; p.spine = 0.25 * k; tilt = 1.3 * k * (1 - seg(t, T.pour1 + 1.2, T.pour1 + 1.5)); p.smile = 0.8; p.headPitch = 0.35; }
    else if (t < T.pour2) { const r = along([[OLD[0] + 0.62, 0, OLD[2] + 0.1], [BOWL[0] + 0.45, 0, BOWL[2] - 0.05]], seg(t, T.animal, T.pour2)); pos = r.pos; yaw = r.yaw; p.walk = 1; p.phase = t * 10; p.armR = [-0.2, -0.14]; p.elbowR = -0.2; p.smile = 0.6; }
    else { pos = [BOWL[0] + 0.45, 0, BOWL[2] - 0.05]; yaw = -PI / 2; const k = seg(t, T.pour2, T.pour2 + 0.5); p.armR = [lerp(-0.2, -0.9, k), -0.1]; p.elbowR = -0.3; p.spine = 0.35 * k; tilt = 1.4 * k; p.smile = 0.9; p.headPitch = 0.4; }
  } else if (t < T.dharti) {
    pos = [0.2, 0, 0.35]; yaw = 0.0;
    const k = seg(t, T.silent, T.silent + 0.6);
    p.smile = lerp(-0.1, 0.35, k); p.eyes = lerp(1, 0.35, k); p.headPitch = 0.15; p.armR = [0.5 * k, -0.1]; p.elbowR = -2.35 * k; p.brow = 0.2;
  } else if (t < T.love) {
    pos = [PATCH[0] - 0.45, 0, PATCH[2] - 0.1]; yaw = PI / 2 - 0.1; bucket = 1; bucketW = 0.8 - 0.7 * seg(t, T.dharti + 0.3, T.dharti + 1.8);
    const k = seg(t, T.dharti, T.dharti + 0.5); p.armR = [lerp(-0.2, -1.0, k), -0.1]; p.elbowR = -0.3; p.spine = 0.3 * k; tilt = 1.4 * k * (1 - seg(t, T.dharti + 2.0, T.dharti + 2.4)); p.smile = 0.8; p.headPitch = 0.45;
  } else if (t < T.moral) {
    pos = [PATCH[0] - 0.42, 0, PATCH[2] + 0.12]; yaw = PI / 2 - 0.3; p.sit = 1; p.spine = 0.2; p.armL = [-0.5, 0.2]; p.elbowL = -0.9; p.armR = [-0.7, -0.15]; p.elbowR = -0.6;
    p.smile = 1; p.eyes = 0.45; p.headPitch = 0.3; if (t > T.noOne) { p.headYaw = -0.4; p.headPitch = 0.05; p.eyes = 0.8; p.smile = 0.6; }
  } else {
    pos = [0.6, 0, 0.6]; yaw = 0.2; cape = 1;
    const k = seg(t, T.moral, T.moral + 0.6);
    p.armL = [0.25 * k, 0.55 * k]; p.armR = [0.25 * k, -0.55 * k]; p.elbowL = -1.9 * k; p.elbowR = -1.9 * k; p.spine = -0.1 * k; p.headPitch = -0.2; p.smile = 0.9; p.brow = -0.3;
    if (t > T.ganda) { p.headYaw = 0.25 * Math.sin((t - T.ganda) * 2.2); p.smile = 1; p.eyes = 0.5; }
  }
  return { pos, yaw, p, s: HS, quilt, cape, bucket, bucketW, tilt };
}
const tauntersOn = (t: number) => t < T.think || (t >= T.mock && t < T.dharti);
function tauntersAt(t: number): { a: Act; look: HLook }[] {
  const hh: V = [CHARPAI[0] + 0.1, 1.0, CHARPAI[2] + 0.2];
  const mk = (pos: V, look: HLook, s: number, i: number) => {
    const p = hRest(); p.eyes = Math.sin(t * 1.2 + i) > 0.985 ? 0.1 : 1;
    const laugh = Math.abs(Math.sin(t * 8 + i));
    const point = t > 0.4 + i * 0.3;
    if (point) { p.armR = [-1.45, 0.05]; p.elbowR = -0.05; }
    if (i === 0) { p.armL = [0.3, 0.55]; p.elbowL = -1.9; p.brow = -0.8; p.anger = 0.6; p.mouth = 0.4 + 0.2 * Math.sin(t * 9); p.smile = -0.2; }
    else { p.smile = 1; p.mouth = 0.5 + 0.3 * laugh; p.eyes = 0.25; p.spine = 0.05 + 0.06 * laugh; p.armL = [-0.4, 0.2]; p.elbowL = -1.8; }
    if (t >= T.mock) { const tx = hero(t).pos; const yy = yawTo(pos, tx); return { a: { pos, yaw: yy, p, s }, look }; }
    return { a: { pos, yaw: yawTo(pos, hh), p, s }, look };
  };
  return [mk(MOM, MOMLOOK, 0.95, 0), mk(FRIEND, FRIENDLOOK, 0.98, 1), mk(SIS, SISLOOK, 0.66, 2)];
}
const hero = heroAt;
function oldAt(t: number): Act {
  const p = hRest(); p.sit = 1; p.spine = 0.25; p.eyes = 0.8; p.smile = -0.1; p.headPitch = 0.1; p.brow = 0.5;
  if (t > T.pour1) { const k = seg(t, T.pour1, T.pour1 + 0.4); p.armL = [-1.0 * k, -0.05]; p.armR = [-1.0 * k, 0.05]; p.elbowL = -1.3 * k; p.elbowR = -1.3 * k; p.smile = 0.9 * k; p.eyes = 0.4; p.headPitch = 0.3; }
  if (t > T.pour1 + 1.4) { p.armL = [-1.6, -0.05]; p.armR = [-1.6, 0.05]; p.elbowL = -1.9; p.elbowR = -1.9; p.headPitch = 0; p.smile = 1; }
  return { pos: OLD, yaw: PI / 2, p, s: 0.92 };
}

// ---------------------------------------------------------------- modes and camera
const gradeAt = (t: number): Grade => t < T.think ? "sepia" : t < T.mock ? "memory" : t < T.dharti ? "slowmo" : "golden";
const lightAt = (t: number) => t < T.think ? "gloom" : t < T.mock ? "morn" : t < T.dharti ? "day" : "golden";

function camAt(t: number, h: Hero): Cam {
  const hh = headOf(h);
  if (t < T.taunt) { const k = seg(t, 0, T.taunt); return { pos: lerp3([0.2, 1.6, 4.6], [0.25, 1.45, 4.0], k), target: [0.4, 0.75, 0.3], fov: 56 }; }
  if (t < T.why) return { pos: [-1.2, 1.15, 0.55], target: [1.1, 1.05, 0.65], fov: 46 };
  if (t < T.brave) return faceCam(hh, h.yaw, lerp(1.4, 0.95, seg(t, T.why, T.think)), 0.15, 0.0, 34);
  if (t < T.save) { const k = seg(t, T.brave, T.save); return { pos: [CHARPAI[0] + 0.7, 0.75, 2.7 - 0.3 * k], target: [CHARPAI[0] + 0.25, 0.95, 0.45], fov: 44 }; }
  if (t < T.atPump) return { pos: add(h.pos, [1.3, 1.3, 2.3]), target: add(h.pos, [0, 0.8, 0]), fov: 44 };
  if (t < T.earth) return { pos: [PUMP[0] + 0.55, 0.7, PUMP[2] + 0.9], target: [PUMP[0], 0.55, PUMP[2] + 0.2], fov: 44 };
  if (t < T.drop) return { pos: add(hh, [0.3, 0.1, 1.6]), target: add(hh, [0, 0.15, 0]), fov: 42 };
  if (t < T.bucketUp) return { pos: [1.9, 1.05, 1.8], target: [0.75, 0.85, 0.0], fov: 46 };
  if (t < T.razai) return { pos: [0.95, 0.6, 2.1], target: [0.75, 1.15, 0.0], fov: 46 };
  if (t < T.give) return faceCam(hh, h.yaw, 1.0, -0.2, 0.05, 34);
  if (t < T.animal) return { pos: [OLD[0] + 0.35, 0.85, OLD[2] + 1.7], target: [OLD[0] + 0.3, 0.6, OLD[2]], fov: 44 };
  if (t < T.mock) return { pos: [BOWL[0] + 0.5, 0.7, BOWL[2] + 1.3], target: [BOWL[0] + 0.15, 0.4, BOWL[2] - 0.15], fov: 44 };
  if (t < T.silent) { const a = (t - T.mock) * 0.35; return { pos: [0.2 + Math.sin(a) * 2.6, 1.4, 0.35 + Math.cos(a) * 2.6], target: [0.15, 0.9, 0.7], fov: 46 }; }
  if (t < T.dharti) return faceCam(hh, h.yaw, lerp(1.2, 0.85, seg(t, T.silent, T.dharti)), 0.1, 0, 34);
  if (t < T.love) return { pos: [PATCH[0] + 0.7, 0.6, PATCH[2] + 0.9], target: [PATCH[0], 0.15, PATCH[2]], fov: 44 };
  if (t < T.noOne) { const k = seg(t, T.love, T.noOne); return { pos: lerp3([PATCH[0] + 0.3, 0.9, PATCH[2] + 1.9], [PATCH[0] + 0.1, 0.7, PATCH[2] + 1.4], k), target: [PATCH[0] - 0.2, 0.45, PATCH[2]], fov: 44 }; }
  if (t < T.moral) return faceCam(hh, h.yaw + h.p.headYaw, 1.0, 0.15, 0.05, 34);
  { const k = seg(t, T.moral, END); return { pos: lerp3([1.4, 0.75, 3.0], [1.1, 0.8, 2.3], k), target: [0.6, 1.15, 0.6], fov: 46 }; }
}

// ---------------------------------------------------------------- set
const Courtyard: React.FC<{ t: number; wet: number }> = ({ t, wet }) => {
  const ground = mat("cy-ground", () => new THREE.MeshStandardMaterial({ map: dirtTex(14, "#a8865e"), roughness: 0.95 }));
  const houseA = mat("cy-hA", () => new THREE.MeshStandardMaterial({ map: mudTex(2, "#e0c89a"), roughness: 1 }));
  const houseB = mat("cy-hB", () => new THREE.MeshStandardMaterial({ map: mudTex(2, "#9ac0c0"), roughness: 1 }));
  const dry = mat("cy-dry", () => new THREE.MeshStandardMaterial({ map: crackTex(false), transparent: true, roughness: 1 }));
  const wetM = mat("cy-wet", () => new THREE.MeshStandardMaterial({ map: crackTex(true), transparent: true, roughness: 0.4 }));
  return (
    <group>
      <mesh rotation={[-PI / 2, 0, 0]} material={ground}><planeGeometry args={[40, 40]} /></mesh>
      <mesh position={[0, 1.5, -3.2]} material={houseA}><boxGeometry args={[7, 3.0, 1.6]} /></mesh>
      <mesh position={[0, 3.05, -3.1]} material={plainMat("#8a4a2a", 0.9)}><boxGeometry args={[7.3, 0.14, 1.9]} /></mesh>
      <mesh position={[-0.6, 0.95, -2.39]} material={plainMat("#3a5aa8", 0.7)}><boxGeometry args={[0.9, 1.9, 0.04]} /></mesh>
      <mesh position={[1.3, 1.6, -2.39]} material={plainMat("#2a3a4a", 0.5)}><boxGeometry args={[0.8, 0.7, 0.04]} /></mesh>
      <mesh position={[-4.0, 1.4, 0.2]} material={houseB}><boxGeometry args={[1.6, 2.8, 6]} /></mesh>
      <mesh position={[4.2, 0.6, 0.5]} material={mat("cy-wall", () => new THREE.MeshStandardMaterial({ map: mudTex(3, "#c8b090"), roughness: 1 }))}><boxGeometry args={[0.2, 1.2, 6]} /></mesh>
      {/* clothesline with colourful clothes */}
      <mesh position={[0.2, 1.9, -1.6]} rotation={[0, 0, PI / 2]}><cylinderGeometry args={[0.005, 0.005, 5, 4]} /><meshStandardMaterial color="#444" /></mesh>
      {[["#e83a4a", -1.5], ["#f0c030", -0.8], ["#3a8ad8", 0.4], ["#5ab84a", 1.6]].map(([c, x], i) => <mesh key={i} position={[x as number, 1.68, -1.6]} rotation={[0, 0, 0.04 * Math.sin(t * 2 + i)]} material={clothMat(c as string)}><boxGeometry args={[0.45, 0.42, 0.01]} /></mesh>)}
      {/* tulsi pot and a few flower pots */}
      <group position={[3.2, 0, -1.6]}><mesh position={[0, 0.35, 0]} material={plainMat("#c86a3a", 0.8)}><boxGeometry args={[0.4, 0.7, 0.4]} /></mesh>{Array.from({ length: 7 }, (_, i) => <mesh key={i} position={[Math.cos(i) * 0.08, 0.8 + (i % 3) * 0.05, Math.sin(i) * 0.08]} scale={[0.04, 0.07, 0.04]}><sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial color="#3a7a2a" /></mesh>)}</group>
      <mesh position={[PATCH[0], 0.006, PATCH[2]]} rotation={[-PI / 2, 0, 0]} material={dry}><circleGeometry args={[0.7, 32]} /></mesh>
      {wet > 0.01 ? <mesh position={[PATCH[0], 0.008, PATCH[2]]} rotation={[-PI / 2, 0, 0]} scale={0.2 + 0.8 * wet} material={wetM}><circleGeometry args={[0.7, 32]} /></mesh> : null}
      {/* clay bowl for the animal */}
      <mesh position={add(BOWL, [0, 0.05, 0])} material={plainMat("#a8582a", 0.85)}><cylinderGeometry args={[0.16, 0.11, 0.1, 20]} /></mesh>
      {/* fog sheets */}
      {Array.from({ length: 6 }, (_, k) => { const r = rng(60 + k); const x = -5 + ((r() * 10 + t * 0.12 * (0.5 + r())) % 10); return <mesh key={"fg" + k} position={[x, 0.3 + r() * 0.8, -1.5 + r() * 4]} rotation={[0, r() * 0.4, 0]}><planeGeometry args={[3 + r() * 2, 1.0]} /><meshBasicMaterial color="#eef2f6" transparent opacity={0.12} depthWrite={false} /></mesh>; })}
    </group>
  );
};
const Breath: React.FC<{ at: V; yaw: number; t: number; seed: number }> = ({ at, yaw, t, seed }) => (
  <group>{Array.from({ length: 4 }, (_, k) => { const ph = ((t + seed) / 1.7 + k * 0.08) % 1; if (ph > 0.6) return null; const u = ph / 0.6;
    const f = 0.1 + u * 0.28; return <mesh key={k} position={[at[0] + Math.sin(yaw) * f + k * 0.01, at[1] - 0.04 + u * 0.12, at[2] + Math.cos(yaw) * f]} scale={0.025 + u * 0.07}><sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color="#f4f6f8" transparent opacity={0.3 * (1 - u)} depthWrite={false} /></mesh>; })}</group>
);

// quilt wrapped around the seated hero, or worn as a cape
const Quilt: React.FC<{ h: Hero; t: number }> = ({ h, t }) => {
  const m = mat("quiltm", () => new THREE.MeshStandardMaterial({ map: quiltTex(), roughness: 0.95, side: THREE.DoubleSide }));
  if (h.quilt > 0) {
    const s = h.s ?? 1;
    return (
      <group position={h.pos} rotation={[0, h.yaw, 0]} scale={s}>
        <mesh material={m} position={[0, 0.55, 0.06]} scale={[0.3, 0.42, 0.27]}><sphereGeometry args={[1, 24, 18]} /></mesh>
        <mesh material={m} position={[0, 0.93, -0.03]} rotation={[-0.2, 0, 0]} scale={[0.17, 0.2, 0.17]}><sphereGeometry args={[1, 20, 14, 0, PI * 2, 0, PI * 0.62]} /></mesh>
        <mesh material={m} position={[0, 0.3, 0.3]} scale={[0.3, 0.12, 0.28]}><sphereGeometry args={[1, 18, 12]} /></mesh>
      </group>
    );
  }
  if (h.cape > 0) {
    const wave = Math.sin(t * 5) * 0.12;
    return (
      <group position={h.pos} rotation={[0, h.yaw, 0]} scale={h.s}>
        <mesh material={m} position={[0, 0.95, -0.2]} rotation={[0.22 + wave * 0.5, 0, 0]}><planeGeometry args={[0.6, 0.95, 4, 6]} /></mesh>
        <mesh material={m} position={[0, 0.48, -0.36]} rotation={[0.55 + wave, 0, 0]}><planeGeometry args={[0.66, 0.4]} /></mesh>
      </group>
    );
  }
  return null;
};

const Scene: React.FC<{ t: number }> = ({ t }) => {
  const h = heroAt(t);
  const hh = headOf(h);
  const wet = seg(t, T.dharti + 0.5, T.dharti + 2.2);
  const sapling = seg(t, T.dharti + 1.6, T.dharti + 2.8) * 0.6 + 0.9 * seg(t, T.love, T.moral);
  const handPumpHandle = t >= T.atPump && t < T.earth ? seg(t, T.atPump + 0.2, T.atPump + 0.6) : 0;
  const drip = t >= T.brave && t < T.atPump + 0.5 ? 1 - seg(t, T.atPump + 0.3, T.atPump + 0.6) : 0;
  const sp = sRest(); sp.graze = t > T.pour2 + 0.5 ? 0.9 : 0.3; sp.headYaw = t > T.pour2 + 0.5 ? 0 : -0.3; sp.eyes = t > T.pour2 + 0.5 ? 0.5 : 1;
  const sheepThirsty = t < T.pour2 + 0.5;
  const heroBucketNode = h.bucket ? <group position={[0, -0.28, 0.02]} rotation={[0, 0, 0]}><Bucket water={h.bucketW} tilt={h.tilt} /></group> : null;
  h.p.handR = heroBucketNode;
  const fly = qRest(); fly.fly = 1; fly.phase = t * 60;
  const flyPos: V = add(hh, [Math.cos(t * 3.1) * 0.3, 0.12 + Math.sin(t * 4.7) * 0.08, Math.sin(t * 3.1) * 0.3]);
  return (
    <>
      <CameraRig cam={camAt(t, h)} />
      <OutdoorLight name={lightAt(t)} />
      {t < T.think ? <fog attach="fog" args={["#c8ccd2", 3, 22]} /> : null}
      <Courtyard t={t} wet={wet} />
      <Charpai />
      <HandPump handle={handPumpHandle} drip={drip} t={t} />
      {(h.bucket === 0) ? <group position={BUCKET0}><Bucket water={t < T.think ? 0.9 : 0.85} /></group> : null}
      <Sapling k={sapling} t={t} />
      {/* hero */}
      <group position={h.pos} rotation={[0, h.yaw, 0]} scale={h.s}><Human look={HERO} p={h.p} /></group>
      <Quilt h={h} t={t} />
      <Blob at={h.pos} sx={0.6} />
      {t < T.think || (t >= T.razai && t < T.give) ? <Breath at={add(hh, [0, -0.06, 0])} yaw={h.yaw + h.p.headYaw} t={t} seed={1} /> : null}
      {/* taunters */}
      {tauntersOn(t) ? tauntersAt(t).map(({ a, look }, i) => (
        <group key={i}><group position={a.pos} rotation={[0, a.yaw, 0]} scale={a.s}><Human look={look} p={a.p} /></group><Blob at={a.pos} sx={0.55} /></group>
      )) : null}
      {/* thirsty old man and the sheep */}
      {t >= T.razai && t < T.mock ? <><group position={OLD} rotation={[0, PI / 2, 0]} scale={0.92}><Human look={OLDLOOK} p={oldAt(t).p} /></group><Blob at={OLD} sx={0.6} /></> : null}
      {t >= T.razai && t < T.mock ? <group position={SHEEP} rotation={[0, sheepThirsty ? 0.3 : 0, 0]}><Sheep p={sp} /></group> : null}
      {t >= T.pour1 + 0.3 && t < T.pour1 + 1.3 ? Array.from({ length: 6 }, (_, k) => { const ph = (t * 3 + k / 6) % 1; const from: V = add(OLD, [0.45, 0.72, 0.1]); return <mesh key={"wa" + k} position={add(from, [-0.12 * ph, -0.3 * ph, 0])} scale={0.012}><sphereGeometry args={[1, 6, 5]} /><meshStandardMaterial color="#7ac8ff" transparent opacity={0.85} /></mesh>; }) : null}
      {t >= T.pour2 + 0.3 && t < T.pour2 + 1.3 ? Array.from({ length: 6 }, (_, k) => { const ph = (t * 3 + k / 6) % 1; const from: V = add(BOWL, [0.28, 0.6, 0]); return <mesh key={"wb" + k} position={add(from, [-0.15 * ph, -0.5 * ph, 0])} scale={0.012}><sphereGeometry args={[1, 6, 5]} /><meshStandardMaterial color="#7ac8ff" transparent opacity={0.85} /></mesh>; }) : null}
      {t >= T.pour2 + 0.4 && t < T.mock ? <mesh position={add(BOWL, [0, 0.095, 0])} rotation={[-PI / 2, 0, 0]}><circleGeometry args={[0.14, 20]} /><meshStandardMaterial color="#5ab8f0" roughness={0.05} /></mesh> : null}
      {t >= T.dharti + 0.4 && t < T.dharti + 2.0 ? Array.from({ length: 8 }, (_, k) => { const ph = (t * 3 + k / 8) % 1; const from: V = add(PATCH, [-0.15, 0.55, -0.05]); return <mesh key={"wc" + k} position={add(from, [0.12 * ph, -0.5 * ph, 0])} scale={0.013}><sphereGeometry args={[1, 6, 5]} /><meshStandardMaterial color="#7ac8ff" transparent opacity={0.85} /></mesh>; }) : null}
      {/* signs for words */}
      <Sign kind="x" at={add(BUCKET0, [0, 0.45, 0.05])} s={0.3 * seg(t, 0.7, 1.0) * (1 - seg(t, T.taunt + 0.6, T.taunt + 0.8))} />
      <Sign kind="stink" at={add(hh, [0.05, 0.28, 0])} s={0.38 * (t < T.think ? seg(t, T.taunt, T.taunt + 0.3) : seg(t, T.mock, T.mock + 0.3) * (1 - seg(t, T.dharti - 0.2, T.dharti)))} />
      <Sign kind="laugh" at={add(FRIEND, [0, 1.95, 0])} s={0.45 * (t < T.think ? seg(t, T.taunt + 0.2, T.taunt + 0.5) * (1 - seg(t, T.why, T.why + 0.2)) : seg(t, T.mock + 0.2, T.mock + 0.5) * (1 - seg(t, T.silent, T.silent + 0.2)))} />
      <Sign kind="q" at={add(hh, [0, 0.32 + 0.02 * Math.sin(t * 4), 0])} s={0.3 * seg(t, T.why + 0.8, T.why + 1.1) * (1 - seg(t, T.think, T.think + 0.2))} />
      <Sign kind="drop" at={add(hh, [0.2, 0.32, 0])} s={0.32 * seg(t, T.drop + 0.2, T.drop + 0.5) * (1 - 0.6 * seg(t, T.drop + 1.0, T.bucketUp)) * (1 - seg(t, T.bucketUp, T.bucketUp + 0.2))} />
      <Sign kind="bubble" at={add(hh, [0.22, 0.35, 0])} s={0.42 * seg(t, T.razai + 0.6, T.razai + 0.9) * (1 - seg(t, T.give - 0.2, T.give))} />
      {/* the thirsty earth as a globe sign during "pyaasi prithvi" */}
      {t > T.earth - 0.1 && t < T.drop ? <group position={add(hh, [0, 0.42, 0])} scale={0.17 * seg(t, T.earth, T.earth + 0.4)} rotation={[0.3, t * 0.8, 0]}>
        <mesh><sphereGeometry args={[1, 32, 20]} /><meshStandardMaterial map={canvasTex("earth", 256, (x, n, r) => { x.fillStyle = "#2a7ad0"; x.fillRect(0, 0, n, n); x.fillStyle = "#4aa84a"; for (let i = 0; i < 14; i++) { x.beginPath(); x.ellipse(r() * n, 40 + r() * (n - 80), 20 + r() * 30, 12 + r() * 20, r() * 3, 0, PI * 2); x.fill(); } })} roughness={0.6} /></mesh>
      </group> : null}
      {/* hearts and the fly */}
      {t >= T.prakriti && t < T.moral ? <group position={add(PATCH, [-0.2, 0.75 + 0.04 * Math.sin(t * 3), 0])} scale={0.09 * seg(t, T.prakriti, T.prakriti + 0.5)}><Heart glow={0.9} /></group> : null}
      {t >= T.ganda ? <group position={flyPos} rotation={[0, t * 3.1 + PI, 0]} scale={0.07}><Mosquito p={fly} male /></group> : null}
    </>
  );
};

export const Nahana: React.FC = () => {
  const frame = useCurrentFrame(); const t = frame / FPS; const grade = gradeAt(t);
  const rewind = t >= T.think && t < T.rewindEnd;
  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <AbsoluteFill style={{ filter: gradeFilter(grade, frame), transform: layerTransform(frame, grade, rewind) }}>
        <ThreeCanvas width={1080} height={1920} camera={{ fov: 40, position: [0, 2, 6] }}><Scene t={t} /></ThreeCanvas>
      </AbsoluteFill>
      <Overlay t={t} frame={frame} subs={SUBS} grade={grade} rewind={rewind}
        cuts={[T.taunt, T.why, T.brave, T.save, T.atPump, T.earth, T.drop, T.bucketUp, T.razai, T.give, T.animal, T.silent, T.love, T.noOne]}
        flashes={[T.think, T.mock, T.dharti, T.moral]} end={END} />
    </AbsoluteFill>
  );
};
