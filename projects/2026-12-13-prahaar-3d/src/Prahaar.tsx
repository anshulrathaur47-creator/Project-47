import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import { AbsoluteFill, interpolate, Easing, useCurrentFrame } from "remotion";
import { HLook, HPose, Human, canvasTex, clamp, clothMat, hRest, lerp, mat, mudTex, plainMat, rng, seg, woodTex } from "./Real";
import { Act, Blob, Cam, CameraRig, Grade, OutdoorLight, Overlay, Sub, V, add, faceCam, gradeFilter, headOf, layerTransform, lerp3, yawTo } from "./Stage";

// Prahaar reel 2 told as a 3D character story: the 26/11 trial inside the courtroom. See notes.md.
export const DURATION = 1782;
const FPS = 30;
const END = 57.8;
const PI = Math.PI;

const SUBS: Sub[] = [
  [0.0, 2.63, "कसाब का नाम तो हर हिंदुस्तानी ने सुना है,"],
  [3.21, 7.82, "लेकिन उसकी गिरफ्तारी से लेकर ट्रायल तक अदालत के अंदर क्या-क्या हुआ,"],
  [8.42, 9.8, "यह बहुत कम लोग जानते हैं।"],
  [11.11, 16.03, "26/11 के बाद जब कोर्टरूम प्रोसीडिंग्स शुरू हुईं, तो केस बिल्कुल आसान नहीं था।"],
  [16.9, 20.5, "ट्रायल के दौरान कोर्ट में दावा किया गया कि आरोपी नाबालिग है,"],
  [20.88, 23.22, "और बयान ज़बरदस्ती लिया गया है।"],
  [24.23, 28.87, "लेकिन मेडिकल जाँच और पक्के सबूतों ने इस दावे को कोर्ट के सामने खारिज कर दिया।"],
  [29.86, 32.3, "अदालत में चश्मदीद गवाहों की गवाही,"],
  [32.3, 34.16, "प्रेस फोटोग्राफर की खींची तस्वीरें,"],
  [34.16, 38.41, "और पुलिस अफसरों के बयान केस के सबसे बड़े टर्निंग पॉइंट बने।"],
  [39.38, 41.43, "हर एक सवाल,"],
  [41.85, 43.9, "हर जिरह, और हर सबूत के साथ"],
  [43.9, 46.05, "पूरे देश की नज़रें बस एक ही चीज़ पर थीं —"],
  [46.6, 47.9, "इंसाफ़।"],
  [48.66, 50.86, "गिरफ्तारी से लेकर अदालत के फैसले तक,"],
  [51.23, 55.73, "26/11 केस के हर अहम मोड़ की पूरी कहानी देखिए प्रहार में,"],
  [56.08, 57.7, "अब स्ट्रीमिंग ऑन Netflix."],
];
const T = {
  court: 3.21, rewindEnd: 3.9, inside: 6.0, few: 8.42, gavel: 11.11, hard: 13.7, claim: 16.9, minor: 18.6, bayan: 20.88, medical: 24.23,
  saboot: 26.0, kharij: 27.82, witness: 29.86, photo: 32.3, police: 34.16, turning: 36.2, sawal: 39.38, jirah: 41.85, saboot2: 42.9, desh: 43.9,
  insaaf: 46.55, outside: 48.4, kahani: 51.23, prahaar: 53.4, netflix: 56.08,
};
type Scene = "city" | "court" | "street" | "steps";
const sceneAt = (t: number): Scene => t < T.court ? "city" : t >= T.photo && t < T.police ? "street" : t >= T.outside ? "steps" : "court";
const gradeAt = (t: number): Grade => t < T.court ? "sepia" : t >= T.photo && t < T.police ? "memory" : t >= T.desh && t < T.insaaf ? "slowmo" : t >= T.insaaf && t < T.outside ? "golden" : t >= T.outside ? "golden" : "normal";

// ---------------------------------------------------------------- the cast (new looks for this reel)
const JUDGE: HLook = { skin: "#a8744e", hair: "#e4e0d8", hairStyle: "short", top: "#f2f0ea", topStyle: "shirt", bottom: "#1a1a20", bottomStyle: "pants", vest: "#141418", glasses: "#2a2a2a", moustache: "#dcd8d0" };
const PROS: HLook = { skin: "#9a6440", hair: "#18100a", hairStyle: "short", top: "#f4f4f2", topStyle: "shirt", bottom: "#202028", bottomStyle: "pants", vest: "#101014", moustache: "#18100a", glasses: "#6a4a20" };
const DEF: HLook = { skin: "#c08a64", hair: "#2a1810", hairStyle: "bob", top: "#f4f2ee", topStyle: "blouse", bottom: "#18181e", bottomStyle: "pants", vest: "#111116", lip: "#9a3a3a" };
const ACCUSED: HLook = { skin: "#b07a56", hair: "#140e0a", hairStyle: "short", top: "#6a6a5a", topStyle: "shirt", bottom: "#3a3a40", bottomStyle: "pants", stubble: "#1a120c" };
const DOCTOR: HLook = { skin: "#8a5a3c", hair: "#2a1a10", hairStyle: "bun", top: "#f8f8f8", topStyle: "kurta", bottom: "#3a4a6a", bottomStyle: "pants", glasses: "#3a3a3a", bindi: true };
const EYEWIT: HLook = { skin: "#7a4e32", hair: "#9a9690", hairStyle: "short", top: "#2a5a8a", topStyle: "shirt", bottom: "#4a3a2a", bottomStyle: "pants", moustache: "#9a9690", cap: "#8a2a2a" };
const PHOTOG: HLook = { skin: "#b88058", hair: "#1a120c", hairStyle: "short", top: "#3a6a3a", topStyle: "shirt", bottom: "#2a2a30", bottomStyle: "pants", vest: "#8a6a3a", beard: "#1a120c" };
const COP: HLook = { skin: "#946040", hair: "#120c08", hairStyle: "short", top: "#b89a62", topStyle: "shirt", bottom: "#b89a62", bottomStyle: "pants", moustache: "#120c08", cap: "#a88a52" };
const COP2: HLook = { ...COP, skin: "#a06a48", moustache: undefined, stubble: "#120c08" };
const PUBLIC: HLook[] = [
  { skin: "#a87350", hair: "#1c1410", hairStyle: "bun", top: "#d84a6a", topStyle: "blouse", bottom: "#d84a6a", bottomStyle: "saree", pallu: "#d84a6a", bindi: true },
  { skin: "#8c5a3a", hair: "#120c08", hairStyle: "short", top: "#e8e0cc", topStyle: "kurta", bottom: "#e8e0cc", bottomStyle: "pants", beard: "#5a5a5a" },
  { skin: "#b88a60", hair: "#2a1a10", hairStyle: "short", top: "#3a8ad8", topStyle: "shirt", bottom: "#2a2a3a", bottomStyle: "pants" },
  { skin: "#9a6848", hair: "#d8d4cc", hairStyle: "bald", top: "#f0d060", topStyle: "kurta", bottom: "#f0f0e8", bottomStyle: "dhoti", glasses: "#333" },
  { skin: "#c49068", hair: "#1a120c", hairStyle: "bob", top: "#5ab88a", topStyle: "blouse", bottom: "#3a3a4a", bottomStyle: "pants" },
  { skin: "#865838", hair: "#120c08", hairStyle: "short", top: "#e86a3a", topStyle: "shirt", bottom: "#3a3a40", bottomStyle: "pants", turban: "#e8a020", beard: "#120c08" },
  { skin: "#a87048", hair: "#1c1410", hairStyle: "bun", top: "#7a3a9a", topStyle: "blouse", bottom: "#7a3a9a", bottomStyle: "saree", pallu: "#e8c040" },
  { skin: "#9c6a46", hair: "#1a120c", hairStyle: "short", top: "#f4f4f4", topStyle: "shirt", bottom: "#2a3248", bottomStyle: "pants", stubble: "#2a1a10" },
];

// ---------------------------------------------------------------- courtroom layout (judge at the back, facing +z)
const JUDGE_AT: V = [0, 0.95, -3.35];
const GAVEL_AT: V = [0.5, 1.52, -2.72];
const DOCK: V = [-2.35, 0, -0.9];
const WBOX: V = [2.35, 0, -1.2];
const DEF_AT: V = [-0.9, 0, 1.0], PROS_AT: V = [0.9, 0, 1.0];
const SEATS: V[] = [[-2.0, 0.3, 2.4], [-1.3, 0.3, 2.4], [1.3, 0.3, 2.4], [2.0, 0.3, 2.4], [-1.7, 0.3, 3.3], [-1.0, 0.3, 3.3], [1.0, 0.3, 3.3], [1.7, 0.3, 3.3]];
const accusedAct = (t: number): Act => {
  const p = hRest(); p.eyes = Math.sin(t * 1.1) > 0.985 ? 0.1 : 0.85; p.headPitch = 0.25; p.smile = -0.15; p.brow = 0.2; p.armL = [-0.3, 0.05]; p.armR = [-0.3, -0.05]; p.elbowL = -1.2; p.elbowR = -1.2;
  if (t >= T.minor && t < T.bayan + 2) { p.headPitch = 0.05; p.headYaw = -0.3; p.eyes = 1; }
  if (t >= T.kharij) { p.headPitch = 0.4; p.eyes = 0.6; }
  return { pos: add(DOCK, [0, 0.3, 0]), yaw: PI / 2 + 0.25, p, s: 0.95 };
};
const judgeAct = (t: number): Act => {
  const p = hRest(); p.sit = 1; p.spine = 0.12; p.eyes = Math.sin(t * 1.3) > 0.985 ? 0.1 : 1; p.armL = [-1.1, 0.12]; p.armR = [-1.1, -0.12]; p.elbowL = -0.9; p.elbowR = -0.9; p.smile = 0; p.headPitch = 0.1;
  const bang = (at: number) => { const d = t - at; if (d > -0.35 && d < 0.6) { const up = d < 0 ? seg(t, at - 0.35, at - 0.05) : 1 - seg(t, at, at + 0.06); p.armR = [lerp(-1.1, -2.2, up), -0.12]; p.elbowR = lerp(-0.9, -1.5, up); p.brow = -0.5; p.anger = 0.3; } };
  if (t < T.gavel - 0.6) { p.headPitch = 0.3; p.brow = 0.3; }
  bang(T.gavel + 0.2); bang(T.kharij); bang(T.sawal - 0.2);
  if (t >= T.claim && t < T.medical) { p.headYaw = -0.35; p.brow = 0.5; }
  if (t >= T.witness && t < T.photo) { p.headYaw = 0.4; }
  if (t >= T.insaaf) { p.headPitch = -0.05; p.brow = -0.2; p.smile = 0.2; }
  return { pos: JUDGE_AT, yaw: 0, p, s: 0.95 };
};
const lawyerAct = (who: "pros" | "def", t: number): Act => {
  const p = hRest(); const base = who === "pros" ? PROS_AT : DEF_AT; let pos = base; let yaw = PI;
  p.eyes = Math.sin(t * 1.2 + (who === "pros" ? 0 : 2)) > 0.985 ? 0.1 : 1;
  const point = (k: number, side: "R" | "L" = "R") => { if (side === "R") { p.armR = [lerp(0, -1.5, k), lerp(-0.1, 0.05, k)]; p.elbowR = lerp(-0.15, -0.05, k); } else { p.armL = [lerp(0, -1.5, k), lerp(0.1, -0.05, k)]; p.elbowL = lerp(-0.15, -0.05, k); } };
  if (who === "pros") {
    if (t >= T.hard && t < T.claim) { p.brow = 0.7; p.smile = -0.4; p.eyes = 1.1; p.armL = [-0.45, 0.1]; p.armR = [-0.45, -0.1]; p.elbowL = -1.25; p.elbowR = -1.25; p.headPitch = 0.3; p.spine = 0.08; }
    if (t >= T.saboot && t < T.kharij + 1.5) { const k = seg(t, T.saboot, T.saboot + 1.2); pos = lerp3(base, [0.55, 0, -2.25], k); yaw = PI; p.walk = k < 1 ? 1 : 0; p.phase = t * 9; p.armR = [-1.0, -0.1]; p.elbowR = -1.1; p.armL = [-1.0, 0.1]; p.elbowL = -1.1; p.smile = 0.3; p.brow = -0.3; }
    if (t >= T.kharij + 1.5 && t < T.witness) { pos = [0.55, 0, -2.25]; p.smile = 0.6; }
    if (t >= T.sawal && t < T.jirah) { const k = seg(t, T.sawal, T.sawal + 0.3); pos = [-1.2, 0, -0.2]; yaw = yawTo(pos, DOCK); point(k); p.brow = -0.8; p.anger = 0.7; p.mouth = 0.35 + 0.25 * Math.sin(t * 14); p.spine = 0.12 * k; }
    if (t >= T.jirah && t < T.desh) { pos = [-1.2, 0, -0.2]; yaw = yawTo(pos, DOCK); p.brow = -0.5; p.mouth = 0.2 + 0.2 * Math.sin(t * 12); point(1, "L"); }
    if (t >= T.outside) { p.smile = 0.8; }
  } else {
    if (t >= T.claim && t < T.bayan) { const k = seg(t, T.claim, T.claim + 0.35); point(k); yaw = PI + 0.6 * k; p.mouth = 0.3 + 0.25 * Math.sin(t * 13); p.brow = -0.4; p.spine = 0.05; }
    if (t >= T.bayan && t < T.kharij) { const k = seg(t, T.bayan, T.bayan + 0.4); p.armR = [lerp(0, -2.2, k), -0.15]; p.elbowR = -0.6; p.mouth = 0.3 + 0.2 * Math.sin(t * 12); p.brow = -0.5; p.anger = 0.4; yaw = PI - 0.15; }
    if (t >= T.medical && t < T.kharij) { p.armR = [-0.8, -0.1]; p.elbowR = -1.4; p.mouth = 0; p.brow = 0.4; yaw = PI - 0.5; }
    if (t >= T.kharij && t < T.witness) { const k = seg(t, T.kharij + 0.2, T.kharij + 1.0); p.sit = k; pos = [base[0], 0.32 * k, base[2] + 0.15 * k]; p.headPitch = 0.4 * k; p.eyes = 0.7; p.smile = -0.5; p.brow = 0.6; p.armL = [-0.6, 0.1]; p.elbowL = -1.4; }
    if (t >= T.jirah && t < T.saboot2) { const k = seg(t, T.jirah, T.jirah + 0.25); p.armR = [lerp(0, -2.5, k), -0.25]; p.elbowR = -0.3; p.mouth = 0.5; p.brow = -0.6; p.anger = 0.5; yaw = PI - 0.25; }
  }
  return { pos, yaw, p, s: who === "def" ? 0.92 : 0.97 };
};
/** who stands in the witness box */
const witnessAt = (t: number): { look: HLook; a: Act } | null => {
  const p = hRest(); p.eyes = Math.sin(t * 1.4) > 0.985 ? 0.1 : 1; const pos = add(WBOX, [0, 0.3, 0]); const yaw = -PI / 2 + 0.35;
  if (t >= T.medical && t < T.witness) { p.armR = [-1.5, 0.25]; p.elbowR = -0.1; p.smile = 0.1; p.brow = -0.1; p.headYaw = -0.2; return { look: DOCTOR, a: { pos, yaw, p, s: 0.92 } }; }
  if (t >= T.witness && t < T.photo) {
    const oath = seg(t, T.witness, T.witness + 0.3) * (1 - seg(t, T.witness + 1.3, T.witness + 1.5));
    const pt = seg(t, T.witness + 1.4, T.witness + 1.7);
    p.armR = oath > 0.01 ? [lerp(0, -2.6, oath), -0.35] : [lerp(0, -1.5, pt), 0.05]; p.elbowR = oath > 0.01 ? -0.6 : -0.05;
    p.brow = -0.6; p.anger = 0.6; p.mouth = 0.2 + 0.2 * Math.sin(t * 11); p.headYaw = pt > 0 ? -0.35 : 0.2;
    return { look: EYEWIT, a: { pos, yaw: pt > 0 ? yawTo(pos, DOCK) + 0.15 : yaw, p, s: 0.93 } };
  }
  if (t >= T.police && t < T.sawal) {
    const sal = seg(t, T.police, T.police + 0.3) * (1 - seg(t, T.police + 1.4, T.police + 1.7));
    p.armR = [lerp(0, -2.0, sal), lerp(-0.1, -1.0, sal)]; p.elbowR = lerp(-0.15, -2.4, sal); p.brow = -0.3; p.smile = 0; p.mouth = sal < 0.5 ? 0.2 + 0.15 * Math.sin(t * 11) : 0; p.spine = -0.04;
    return { look: COP, a: { pos, yaw, p, s: 0.97 } };
  }
  return null;
};
const publicAct = (i: number, t: number): Act => {
  const p = hRest(); p.sit = 1; p.spine = 0.08; p.eyes = Math.sin(t * 1.2 + i * 1.7) > 0.985 ? 0.1 : 1; p.armL = [-0.6, 0.1]; p.armR = [-0.6, -0.1]; p.elbowL = -1.1; p.elbowR = -1.1;
  p.headYaw = 0.25 * Math.sin(i * 2.3); p.smile = 0;
  if (t >= T.inside && t < T.few + 1.5 && i % 2 === 0) { p.headYaw = i % 4 === 0 ? 0.7 : -0.7; p.mouth = 0.2 + 0.2 * Math.sin(t * 12 + i); }
  if (t >= T.kharij && t < T.witness) { p.smile = 0.5; }
  if (t >= T.desh && t < T.outside) { p.headYaw = 0; p.headPitch = -0.12; p.eyes = 1.15; p.brow = 0.5; p.smile = -0.1; p.spine = 0.2; p.armL = [-1.0, 0.0]; p.armR = [-1.0, 0.0]; p.elbowL = -1.6; p.elbowR = -1.6; }
  if (t >= T.insaaf && t < T.outside) { p.smile = 0.9; p.eyes = 0.6; p.armL = [-2.5, 0.3]; p.armR = [-2.5, -0.3]; p.elbowL = -0.4; p.elbowR = -0.4; p.headPitch = -0.2; }
  return { pos: SEATS[i], yaw: PI, p, s: 0.93 };
};

// ---------------------------------------------------------------- props and signs
const Gavel: React.FC = () => (
  <group>
    <mesh rotation={[0, 0, PI / 2]} position={[0, 0, 0]} material={plainMat("#5a2a12", 0.45)}><cylinderGeometry args={[0.035, 0.035, 0.13, 16]} /></mesh>
    {[-1, 1].map((s) => <mesh key={s} rotation={[0, 0, PI / 2]} position={[s * 0.05, 0, 0]} material={plainMat("#d8a830", 0.3, 0.8)}><cylinderGeometry args={[0.037, 0.037, 0.012, 16]} /></mesh>)}
    <mesh position={[0, -0.13, 0]} material={plainMat("#6a3418", 0.5)}><cylinderGeometry args={[0.011, 0.013, 0.24, 8]} /></mesh>
  </group>
);
const Files: React.FC<{ n: number }> = ({ n }) => (
  <group>{Array.from({ length: n }, (_, k) => <mesh key={k} position={[Math.sin(k * 2.3) * 0.015, k * 0.045, Math.cos(k * 1.7) * 0.01]} rotation={[0, Math.sin(k) * 0.12, 0]} material={plainMat(["#c8a060", "#e8d8b0", "#a8c0d8", "#d87850"][k % 4], 0.9)}><boxGeometry args={[0.32, 0.04, 0.24]} /></mesh>)}</group>
);
const xrayTex = () => canvasTex("xray", 256, (x, n) => {
  x.fillStyle = "#06121c"; x.fillRect(0, 0, n, n); x.strokeStyle = "rgba(200,240,255,0.9)"; x.fillStyle = "rgba(200,240,255,0.85)"; x.lineCap = "round";
  x.lineWidth = 22; x.beginPath(); x.moveTo(128, 250); x.lineTo(128, 150); x.stroke();
  for (let k = 0; k < 5; k++) { const a = -0.9 + k * 0.42; x.lineWidth = 12 - Math.abs(k - 2) * 1.5; x.beginPath(); x.moveTo(128 + Math.sin(a) * 30, 150); x.lineTo(128 + Math.sin(a) * 85, 150 - Math.cos(a) * 110); x.stroke();
    for (let j = 1; j < 3; j++) { x.beginPath(); x.arc(128 + Math.sin(a) * (30 + j * 22), 150 - Math.cos(a) * j * 36, 5, 0, PI * 2); x.fill(); } }
  x.font = "bold 22px monospace"; x.fillStyle = "#9ef"; x.fillText("AGE TEST", 12, 28);
});
const XRay: React.FC<{ glow: number }> = ({ glow }) => (
  <group>
    <mesh material={plainMat("#d8d8d8", 0.4, 0.3)}><boxGeometry args={[0.36, 0.42, 0.012]} /></mesh>
    <mesh position={[0, 0, 0.008]}><planeGeometry args={[0.33, 0.39]} /><meshBasicMaterial map={xrayTex()} toneMapped={false} color={new THREE.Color(0.6 + 0.6 * glow, 0.6 + 0.6 * glow, 0.6 + 0.6 * glow)} /></mesh>
  </group>
);
const PressCam: React.FC<{ flash: number }> = ({ flash }) => (
  <group>
    <mesh material={plainMat("#1a1a1e", 0.4, 0.3)}><boxGeometry args={[0.16, 0.1, 0.08]} /></mesh>
    <mesh position={[0, 0, 0.07]} rotation={[PI / 2, 0, 0]} material={plainMat("#0c0c0e", 0.2, 0.5)}><cylinderGeometry args={[0.035, 0.04, 0.08, 16]} /></mesh>
    <mesh position={[0.04, 0.09, 0.01]} material={plainMat("#2a2a2e", 0.4)}><boxGeometry args={[0.06, 0.05, 0.05]} /></mesh>
    {flash > 0.01 ? <><mesh position={[0.04, 0.09, 0.04]}><sphereGeometry args={[0.03 + 0.08 * flash, 12, 8]} /><meshBasicMaterial color="#ffffff" transparent opacity={flash} toneMapped={false} /></mesh><pointLight position={[0.04, 0.09, 0.2]} intensity={25 * flash} distance={6} decay={1.5} color="#f0f4ff" /></> : null}
  </group>
);
const EvidenceBag: React.FC<{ c: string }> = ({ c }) => (
  <group>
    <mesh material={mat("bag", () => new THREE.MeshStandardMaterial({ color: "#e8eef4", transparent: true, opacity: 0.55, roughness: 0.15 }))}><boxGeometry args={[0.24, 0.03, 0.3]} /></mesh>
    <mesh position={[0, 0.005, 0.02]} material={plainMat(c, 0.5, 0.3)}><boxGeometry args={[0.1, 0.02, 0.12]} /></mesh>
    <mesh position={[0, 0.017, -0.12]} material={plainMat("#d82a2a", 0.6)}><boxGeometry args={[0.22, 0.004, 0.04]} /></mesh>
  </group>
);
const DEVF = "'Noto Sans Devanagari', sans-serif";
const signTex = (kind: string) => canvasTex("psign" + kind, 512, (x, n) => {
  x.clearRect(0, 0, n, n); x.textAlign = "center"; x.textBaseline = "middle"; x.lineJoin = "round";
  const word = (s: string, c: string, size: number, y = n / 2, stroke = "#200808") => { x.font = `900 ${size}px ${DEVF}`; x.lineWidth = size * 0.14; x.strokeStyle = stroke; x.strokeText(s, n / 2, y); x.fillStyle = c; x.fillText(s, n / 2, y); };
  if (kind === "paper") { x.fillStyle = "#f4ecd8"; x.fillRect(90, 60, 332, 400); x.fillStyle = "#b8302a"; x.fillRect(90, 60, 332, 70); word("26/11", "#fff", 70, 96, "#6a1010"); x.fillStyle = "#3a3a3a"; for (let i = 0; i < 9; i++) x.fillRect(115, 160 + i * 30, 280 - (i % 3) * 40, 12); }
  if (kind === "q") word("?", "#ffe14a", 380, n / 2 + 20);
  if (kind === "age") { x.fillStyle = "rgba(20,20,30,0.85)"; x.beginPath(); x.roundRect(40, 110, 432, 290, 40); x.fill(); word("उम्र ?", "#ffe14a", 150, n / 2 - 30); word("नाबालिग?", "#fff", 70, n / 2 + 90); }
  if (kind === "bayan") { x.fillStyle = "#f4ecd8"; x.fillRect(110, 50, 292, 380); word("बयान", "#2a2a2a", 90, 130, "#f4ecd8"); x.fillStyle = "#555"; for (let i = 0; i < 6; i++) x.fillRect(140, 200 + i * 32, 230 - (i % 2) * 50, 12); word("?", "#e81818", 200, 380, "#fff"); }
  if (kind === "kharij") { x.save(); x.translate(n / 2, n / 2); x.rotate(-0.22); x.strokeStyle = "#e01818"; x.lineWidth = 22; x.beginPath(); x.roundRect(-230, -105, 460, 210, 28); x.stroke(); x.font = `900 150px ${DEVF}`; x.fillStyle = "#e01818"; x.fillText("खारिज", 0, 10); x.restore(); }
  if (kind === "eye") { x.fillStyle = "#fff"; x.strokeStyle = "#1a1a2a"; x.lineWidth = 18; x.beginPath(); x.moveTo(40, 256); x.quadraticCurveTo(256, 60, 472, 256); x.quadraticCurveTo(256, 452, 40, 256); x.fill(); x.stroke(); x.fillStyle = "#3a8ad8"; x.beginPath(); x.arc(256, 256, 95, 0, PI * 2); x.fill(); x.fillStyle = "#111"; x.beginPath(); x.arc(256, 256, 48, 0, PI * 2); x.fill(); x.fillStyle = "#fff"; x.beginPath(); x.arc(225, 225, 20, 0, PI * 2); x.fill(); }
  if (kind === "tick") { x.fillStyle = "#1aa84a"; x.beginPath(); x.arc(256, 256, 200, 0, PI * 2); x.fill(); x.strokeStyle = "#fff"; x.lineWidth = 60; x.lineCap = "round"; x.beginPath(); x.moveTo(150, 265); x.lineTo(225, 340); x.lineTo(365, 180); x.stroke(); }
  if (kind === "photo") { x.fillStyle = "#fafafa"; x.fillRect(70, 70, 372, 372); const g = x.createLinearGradient(0, 90, 0, 360); g.addColorStop(0, "#3a4a6a"); g.addColorStop(1, "#1a1a22"); x.fillStyle = g; x.fillRect(95, 95, 322, 270); x.fillStyle = "#e8c060"; for (let i = 0; i < 7; i++) x.fillRect(120 + i * 42, 250 - (i % 3) * 40, 30, 115 + (i % 3) * 40); word("SAAKSHYA", "#333", 34, 405, "#fafafa"); }
  if (kind === "file") { x.fillStyle = "#d8b878"; x.fillRect(80, 120, 352, 300); x.fillStyle = "#c8a060"; x.fillRect(80, 90, 150, 50); word("CASE 26/11", "#6a1010", 52, 270, "#d8b878"); }
});
const Sign: React.FC<{ kind: string; at: V; s: number }> = ({ kind, at, s }) => s > 0.01 ? <sprite position={at} scale={[s, s, 1]} renderOrder={10}><spriteMaterial map={signTex(kind)} transparent depthTest={false} toneMapped={false} /></sprite> : null;
const pop = (t: number, a: number, b: number) => { const k = seg(t, a, a + 0.25); const o = 1 + 0.18 * Math.sin(Math.min(1, (t - a) / 0.35) * PI) ; return k * (1 - seg(t, b - 0.2, b)) * (t < a + 0.35 ? o : 1); };

/** golden scales of justice (emblem on the wall, glows at "insaaf") */
const Scales: React.FC<{ glow: number; t: number }> = ({ glow, t }) => {
  const g = mat("gold" + Math.round(glow * 10), () => new THREE.MeshStandardMaterial({ color: "#e8b840", metalness: 0.9, roughness: 0.25, emissive: "#ffb020", emissiveIntensity: 0.15 + 1.6 * Math.round(glow * 10) / 10 }));
  const tilt = 0.12 * Math.sin(t * 1.5) * (1 - glow);
  return (
    <group>
      <mesh material={g} position={[0, 0.3, 0]}><cylinderGeometry args={[0.02, 0.03, 0.6, 12]} /></mesh>
      <mesh material={g} position={[0, 0.02, 0]}><cylinderGeometry args={[0.16, 0.2, 0.04, 24]} /></mesh>
      <mesh material={g} position={[0, 0.63, 0]}><sphereGeometry args={[0.04, 16, 12]} /></mesh>
      <group position={[0, 0.58, 0]} rotation={[0, 0, tilt]}>
        <mesh material={g} rotation={[0, 0, PI / 2]}><cylinderGeometry args={[0.012, 0.012, 0.7, 8]} /></mesh>
        {[-1, 1].map((s) => <group key={s} position={[s * 0.34, 0, 0]} rotation={[0, 0, -tilt]}>
          {[0, 1, 2].map((k) => <mesh key={k} material={g} position={[Math.cos(k * 2.1) * 0.05, -0.12, Math.sin(k * 2.1) * 0.05]} rotation={[Math.sin(k * 2.1) * 0.4, 0, -Math.cos(k * 2.1) * 0.4]}><cylinderGeometry args={[0.003, 0.003, 0.26, 4]} /></mesh>)}
          <mesh material={g} position={[0, -0.25, 0]}><sphereGeometry args={[0.1, 20, 10, 0, PI * 2, PI * 0.55, PI * 0.45]} /></mesh>
        </group>)}
      </group>
      {glow > 0.05 ? <pointLight position={[0, 0.4, 0.3]} intensity={6 * glow} distance={5} decay={1.4} color="#ffc040" /> : null}
    </group>
  );
};

// ---------------------------------------------------------------- courtroom set
const panelTex = () => canvasTex("panel", 256, (x, n, r) => {
  x.fillStyle = "#6a3a1c"; x.fillRect(0, 0, n, n);
  for (let i = 0; i < 40; i++) { x.strokeStyle = `rgba(${40 + r() * 30},${20 + r() * 12},8,0.35)`; x.lineWidth = 1 + r() * 2; x.beginPath(); const y = r() * n; x.moveTo(0, y); x.bezierCurveTo(n / 3, y + (r() - 0.5) * 12, 2 * n / 3, y + (r() - 0.5) * 12, n, y); x.stroke(); }
  x.strokeStyle = "rgba(30,14,4,0.8)"; x.lineWidth = 6; x.strokeRect(14, 14, n - 28, n - 28); x.strokeStyle = "rgba(160,100,50,0.5)"; x.lineWidth = 2; x.strokeRect(22, 22, n - 44, n - 44);
}, [6, 2]);
const floorTex = () => canvasTex("cfloor", 256, (x, n) => { for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { x.fillStyle = (i + j) % 2 ? "#c8b898" : "#7a5a3a"; x.fillRect(i * 32, j * 32, 32, 32); } }, [10, 10]);
const wallTex = () => canvasTex("cwall", 128, (x, n, r) => { x.fillStyle = "#e8dcc4"; x.fillRect(0, 0, n, n); for (let i = 0; i < 300; i++) { x.fillStyle = `rgba(150,120,80,${r() * 0.06})`; x.fillRect(r() * n, r() * n, 3, 3); } }, [4, 2]);
const Box: React.FC<{ p: V; s: V; m: THREE.Material }> = ({ p, s, m }) => <mesh position={p} material={m}><boxGeometry args={s} /></mesh>;
const Railing: React.FC<{ at: V; w: number; d: number; h: number; open?: boolean }> = ({ at, w, d, h }) => {
  const wood = mat("railw", () => new THREE.MeshStandardMaterial({ map: woodTex(), color: "#a8683a", roughness: 0.55 }));
  const posts: V[] = [];
  for (let i = 0; i <= 6; i++) { posts.push([-w / 2 + (w * i) / 6, 0, d / 2]); posts.push([-w / 2 + (w * i) / 6, 0, -d / 2]); }
  for (let i = 1; i < 4; i++) { posts.push([w / 2, 0, -d / 2 + (d * i) / 4]); posts.push([-w / 2, 0, -d / 2 + (d * i) / 4]); }
  return (
    <group position={at}>
      <Box p={[0, 0.15, 0]} s={[w, 0.3, d]} m={wood} />
      {posts.map((q, i) => <mesh key={i} position={[q[0], 0.3 + h / 2, q[2]]} material={wood}><cylinderGeometry args={[0.022, 0.022, h, 8]} /></mesh>)}
      <Box p={[0, 0.3 + h, d / 2]} s={[w + 0.08, 0.07, 0.09]} m={wood} />
      <Box p={[0, 0.3 + h, -d / 2]} s={[w + 0.08, 0.07, 0.09]} m={wood} />
      <Box p={[w / 2, 0.3 + h, 0]} s={[0.09, 0.07, d]} m={wood} />
      <Box p={[-w / 2, 0.3 + h, 0]} s={[0.09, 0.07, d]} m={wood} />
      <Box p={[0, 0.3 + h * 0.45, d / 2]} s={[w, h * 0.9, 0.03]} m={wood} />
    </group>
  );
};
const Fan: React.FC<{ at: V; t: number; k: number }> = ({ at, t, k }) => (
  <group position={at}>
    <mesh position={[0, 0.3, 0]} material={plainMat("#3a3a3a", 0.5, 0.5)}><cylinderGeometry args={[0.012, 0.012, 0.6, 6]} /></mesh>
    <mesh material={plainMat("#4a4a48", 0.4, 0.6)}><cylinderGeometry args={[0.1, 0.12, 0.08, 16]} /></mesh>
    <group rotation={[0, t * 7 + k, 0]}>{[0, 1, 2].map((i) => <mesh key={i} rotation={[0.08, (i * 2 * PI) / 3, 0]} position={[Math.cos((i * 2 * PI) / 3) * 0.4, -0.01, -Math.sin((i * 2 * PI) / 3) * 0.4]} material={plainMat("#5a5a58", 0.5, 0.5)}><boxGeometry args={[0.65, 0.01, 0.1]} /></mesh>)}</group>
  </group>
);
const Courtroom: React.FC<{ t: number }> = ({ t }) => {
  const panel = mat("panelm", () => new THREE.MeshStandardMaterial({ map: panelTex(), roughness: 0.6 }));
  const wood = mat("cwood", () => new THREE.MeshStandardMaterial({ map: woodTex(), color: "#8a5028", roughness: 0.5 }));
  const dark = mat("cwoodd", () => new THREE.MeshStandardMaterial({ map: woodTex(), color: "#5a2e14", roughness: 0.45 }));
  const wall = mat("cwallm", () => new THREE.MeshStandardMaterial({ map: wallTex(), roughness: 0.95 }));
  const floor = mat("cfloorm", () => new THREE.MeshStandardMaterial({ map: floorTex(), roughness: 0.55 }));
  const green = plainMat("#2a5a3a", 0.9);
  return (
    <group>
      <mesh rotation={[-PI / 2, 0, 0]} position={[0, 0, 0.5]} material={floor}><planeGeometry args={[8, 10]} /></mesh>
      <mesh rotation={[PI / 2, 0, 0]} position={[0, 4.3, 0.5]} material={plainMat("#d8ccb4", 1)}><planeGeometry args={[8, 10]} /></mesh>
      {/* back wall: panelling below, cream above, emblem */}
      <Box p={[0, 0.9, -4.0]} s={[7.4, 1.8, 0.1]} m={panel} />
      <Box p={[0, 3.05, -4.02]} s={[7.4, 2.5, 0.1]} m={wall} />
      <Box p={[0, 2.55, -3.93]} s={[2.2, 1.7, 0.04]} m={plainMat("#7a1a1a", 0.9)} />
      <group position={[0, 2.0, -3.85]} scale={1.3}><Scales glow={t >= T.insaaf && t < T.outside ? seg(t, T.insaaf, T.insaaf + 0.4) : 0} t={t} /></group>
      {/* side walls with tall windows on the right */}
      {[-1, 1].map((s) => <group key={s}>
        <Box p={[s * 3.7, 0.9, 0.5]} s={[0.1, 1.8, 10]} m={panel} />
        <Box p={[s * 3.72, 3.05, 0.5]} s={[0.1, 2.5, 10]} m={wall} />
      </group>)}
      {[-2.4, -0.2, 2.0].map((z, i) => <group key={"w" + i}>
        <mesh position={[3.64, 2.6, z]} rotation={[0, -PI / 2, 0]}><planeGeometry args={[1.0, 2.0]} /><meshBasicMaterial color="#fff2d0" toneMapped={false} /></mesh>
        <Box p={[3.62, 2.6, z]} s={[0.04, 2.0, 0.06]} m={dark} /><Box p={[3.62, 2.6, z]} s={[0.04, 0.06, 1.0]} m={dark} />
        <mesh position={[2.5, 2.0, z - 0.4]} rotation={[0, -PI / 2, -0.55]}><planeGeometry args={[1.0, 4.0]} /><meshBasicMaterial color="#ffe8b0" transparent opacity={0.07} depthWrite={false} blending={THREE.AdditiveBlending} /></mesh>
      </group>)}
      {/* judge's platform and bench */}
      <Box p={[0, 0.3, -3.25]} s={[3.6, 0.6, 1.5]} m={dark} />
      <Box p={[0, 1.05, -2.78]} s={[3.0, 0.9, 0.12]} m={wood} />
      <Box p={[0, 1.5, -2.85]} s={[3.2, 0.06, 0.5]} m={dark} />
      <Box p={[0, 1.4, -3.7]} s={[0.9, 1.6, 0.12]} m={mat("chair", () => new THREE.MeshStandardMaterial({ color: "#5a1a1a", roughness: 0.7 }))} />
      <mesh position={[-0.6, 1.62, -2.85]} material={plainMat("#e8e0cc", 0.9)}><boxGeometry args={[0.4, 0.18, 0.3]} /></mesh>
      <group position={[0.95, 1.53, -2.85]}><Files n={4} /></group>
      <mesh position={[0.5, 1.535, -2.72]} material={dark}><cylinderGeometry args={[0.07, 0.08, 0.03, 20]} /></mesh>
      {/* steno desk below the judge */}
      <Box p={[0, 0.4, -2.1]} s={[1.4, 0.8, 0.5]} m={wood} />
      {/* lawyers' tables */}
      {[-0.95, 0.95].map((x, i) => <group key={"tb" + i} position={[x, 0, 0.3]}>
        <Box p={[0, 0.74, 0]} s={[1.3, 0.05, 0.7]} m={dark} />
        <Box p={[0, 0.74 - 0.38, -0.3]} s={[1.25, 0.7, 0.04]} m={wood} />
        {[[-0.6, -0.3], [0.6, -0.3], [-0.6, 0.3], [0.6, 0.3]].map(([a, b], k) => <Box key={k} p={[a, 0.37, b]} s={[0.05, 0.74, 0.05]} m={wood} />)}
        <group position={[i ? 0.3 : -0.3, 0.77, 0]}><Files n={i ? 3 : 2} /></group>
        <mesh position={[i ? -0.3 : 0.25, 0.775, 0.05]} material={green}><boxGeometry args={[0.35, 0.02, 0.26]} /></mesh>
      </group>)}
      {/* evidence on the prosecution table */}
      <group position={[0.75, 0.78, 0.32]} rotation={[0, 0.3, 0]}><EvidenceBag c="#3a3a3a" /></group>
      <group position={[1.15, 0.78, 0.4]} rotation={[0, -0.2, 0]}><EvidenceBag c="#8a6a3a" /></group>
      {/* dock and witness box */}
      <Railing at={DOCK} w={1.1} d={1.0} h={1.0} />
      <Railing at={WBOX} w={1.0} d={0.9} h={0.85} />
      {/* public benches */}
      {[2.4, 3.3].map((z, r) => [-1.65, 1.65].map((x, c) => <group key={`b${r}${c}`} position={[x, 0, z]}>
        <Box p={[0, 0.42, 0]} s={[1.7, 0.06, 0.45]} m={wood} />
        <Box p={[0, 0.8, 0.22]} s={[1.7, 0.6, 0.05]} m={dark} />
        {[-0.8, 0.8].map((a, k) => <Box key={k} p={[a, 0.21, 0]} s={[0.06, 0.42, 0.4]} m={dark} />)}
      </group>))}
      {/* bar rail between public and court */}
      <Box p={[-1.8, 0.5, 1.75]} s={[2.6, 0.06, 0.08]} m={dark} /><Box p={[1.8, 0.5, 1.75]} s={[2.6, 0.06, 0.08]} m={dark} />
      {/* door at the back of the hall */}
      <Box p={[0, 1.3, 5.45]} s={[1.6, 2.6, 0.1]} m={dark} />
      <Box p={[0, 2.2, 5.5]} s={[7.4, 4.4, 0.05]} m={wall} />
      {[[-1.4, -0.8], [1.4, -0.8], [0, 2.6]].map(([x, z], k) => <Fan key={k} at={[x, 3.7, z]} t={t} k={k} />)}
      {/* hanging tube lights */}
      {[-1.5, 1.5].map((x, k) => <mesh key={"tl" + k} position={[x, 3.9, 0.8]}><boxGeometry args={[0.05, 0.04, 1.2]} /><meshBasicMaterial color="#f8fbff" toneMapped={false} /></mesh>)}
    </group>
  );
};
const IndoorLight: React.FC<{ t: number }> = ({ t }) => {
  const { gl, scene } = useThree(); gl.toneMappingExposure = 1.0; scene.environment = null; scene.fog = null;
  const gold = t >= T.insaaf && t < T.outside;
  const tense = t >= T.desh && t < T.insaaf;
  return (
    <>
      <color attach="background" args={["#2a1a10"]} />
      <ambientLight intensity={tense ? 0.35 : 0.55} color="#fff0dc" />
      <hemisphereLight args={["#fff2dc", "#4a3020", tense ? 0.45 : 0.7]} />
      <directionalLight position={[5, 5, -1]} intensity={gold ? 2.6 : 1.9} color={gold ? "#ffc070" : "#ffe6c0"} />
      <directionalLight position={[-2, 3.5, 5]} intensity={0.8} color="#e8f0ff" />
      <pointLight position={[0, 2.6, -1.6]} intensity={tense ? 9 : 6} distance={5} decay={1.6} color="#ffe8c8" />
      <pointLight position={[0, 3.2, 1.5]} intensity={6} distance={8} decay={1.6} color="#fff0e0" />
    </>
  );
};

// ---------------------------------------------------------------- outdoor sets
const winTex = () => canvasTex("citywin", 256, (x, n, r) => {
  x.fillStyle = "#0c1020"; x.fillRect(0, 0, n, n);
  for (let i = 0; i < 16; i++) for (let j = 0; j < 24; j++) if (r() < 0.45) { x.fillStyle = r() < 0.7 ? "#ffd890" : "#9ad0ff"; x.fillRect(8 + i * 15, 6 + j * 10.4, 8, 5); }
}, [1, 1]);
const City: React.FC<{ t: number }> = ({ t }) => {
  const { gl, scene } = useThree(); gl.toneMappingExposure = 1.0; scene.environment = null;
  const win = mat("cwin", () => new THREE.MeshStandardMaterial({ color: "#1a2030", emissive: "#ffffff", emissiveMap: winTex(), emissiveIntensity: 1.2, roughness: 0.8 }));
  const r = rng(11);
  const towers = Array.from({ length: 34 }, (_, i) => ({ x: -26 + i * 1.6 + (r() - 0.5), z: -34 - r() * 10, w: 1.2 + r() * 1.6, h: 3 + r() * 14 }));
  return (
    <group>
      <color attach="background" args={["#0a1230"]} />
      <fog attach="fog" args={["#0e1838", 20, 70]} />
      <ambientLight intensity={0.25} color="#8aa0d8" />
      <hemisphereLight args={["#3a4a8a", "#0a0a18", 0.6]} />
      <directionalLight position={[-6, 8, -20]} intensity={0.9} color="#a8c0ff" />
      <mesh rotation={[-PI / 2, 0, 0]} position={[0, 0, -15]}><planeGeometry args={[120, 60]} /><meshStandardMaterial color="#1c3a6a" roughness={0.25} metalness={0.3} emissive="#0a1a3a" /></mesh>
      {Array.from({ length: 40 }, (_, k) => { const q = rng(200 + k); return <mesh key={k} position={[(q() - 0.5) * 40, 0.01, -30 + q() * 28]} rotation={[-PI / 2, 0, 0]}><planeGeometry args={[0.05 + q() * 0.3, 1.5 + q() * 4]} /><meshBasicMaterial color={q() < 0.6 ? "#ffd890" : "#9ad0ff"} transparent opacity={0.25 + 0.2 * Math.sin(t * 3 + k)} depthWrite={false} /></mesh>; })}
      {towers.map((b, i) => <mesh key={i} position={[b.x, b.h / 2, b.z]} material={win}><boxGeometry args={[b.w, b.h, b.w]} /></mesh>)}
      {/* heritage hotel with red domes (generic) */}
      <group position={[-5, 0, -24]}>
        <mesh position={[0, 3, 0]} material={mat("hotel", () => new THREE.MeshStandardMaterial({ color: "#8a7a6a", emissive: "#ffffff", emissiveMap: winTex(), emissiveIntensity: 0.9, roughness: 0.9 }))}><boxGeometry args={[9, 6, 3]} /></mesh>
        {[-3.5, 0, 3.5].map((x, k) => <mesh key={k} position={[x, 6 + (k === 1 ? 1.4 : 0.9), 0]} scale={k === 1 ? 1.5 : 1}><sphereGeometry args={[1, 24, 16, 0, PI * 2, 0, PI / 2]} /><meshStandardMaterial color="#b83a2a" roughness={0.6} emissive="#401008" /></mesh>)}
        <mesh position={[0, 6.4, 0]}><boxGeometry args={[2.8, 0.8, 2.8]} /><meshStandardMaterial color="#8a7a6a" /></mesh>
      </group>
      {/* moon */}
      <mesh position={[9, 14, -60]}><sphereGeometry args={[2.2, 24, 16]} /><meshBasicMaterial color="#fff4d8" toneMapped={false} /></mesh>
    </group>
  );
};
const facadeTex = (night: boolean) => canvasTex("facade" + night, 512, (x, n, r) => {
  x.fillStyle = night ? "#4a4038" : "#c8b08a"; x.fillRect(0, 0, n, n);
  for (let i = 0; i < 400; i++) { x.fillStyle = `rgba(80,60,40,${r() * 0.12})`; x.fillRect(r() * n, r() * n, 6, 3); }
  for (let row = 0; row < 3; row++) for (let i = 0; i < 6; i++) {
    const cx = 45 + i * 84, top = 50 + row * 160; x.fillStyle = night ? (r() < 0.6 ? "#ffcf80" : "#2a2420") : "#3a3a48";
    x.beginPath(); x.moveTo(cx - 24, top + 120); x.lineTo(cx - 24, top + 40); x.quadraticCurveTo(cx - 24, top, cx, top - 10); x.quadraticCurveTo(cx + 24, top, cx + 24, top + 40); x.lineTo(cx + 24, top + 120); x.fill();
    x.strokeStyle = night ? "#2a2018" : "#8a6a4a"; x.lineWidth = 6; x.stroke();
  }
  x.fillStyle = night ? "#3a3028" : "#a89070"; for (let row = 1; row < 3; row++) x.fillRect(0, row * 160 + 30, n, 10);
}, [2, 1]);
const flagTex = () => canvasTex("tiranga", 256, (x, n) => {
  x.fillStyle = "#ff9933"; x.fillRect(0, 0, n, n / 3); x.fillStyle = "#ffffff"; x.fillRect(0, n / 3, n, n / 3); x.fillStyle = "#138808"; x.fillRect(0, (2 * n) / 3, n, n / 3);
  x.strokeStyle = "#000080"; x.lineWidth = 3; x.beginPath(); x.arc(n / 2, n / 2, 34, 0, PI * 2); x.stroke(); for (let k = 0; k < 24; k++) { x.beginPath(); x.moveTo(n / 2, n / 2); x.lineTo(n / 2 + Math.cos((k * PI) / 12) * 34, n / 2 + Math.sin((k * PI) / 12) * 34); x.lineWidth = 1.5; x.stroke(); }
});
// fix flag strip UVs: each strip shows its slice of the flag
const FlagStrips: React.FC<{ at: V; t: number }> = ({ at, t }) => {
  const tex = flagTex();
  return (
    <group position={at}>
      <mesh position={[0, 3, 0]} material={plainMat("#e8e8e8", 0.3, 0.7)}><cylinderGeometry args={[0.03, 0.04, 6, 10]} /></mesh>
      {Array.from({ length: 10 }, (_, k) => {
        const geo = mat("flaggeo" + k, () => { const g = new THREE.PlaneGeometry(0.13, 0.8); const uv = g.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < uv.count; i++) uv.setX(i, (k + uv.getX(i)) / 10); return g as unknown as THREE.Material; }) as unknown as THREE.PlaneGeometry;
        const z = Math.sin(t * 5 - k * 0.7) * 0.07 * (k / 10);
        return <mesh key={k} geometry={geo} position={[0.07 + k * 0.13, 5.5, z]} rotation={[0, Math.cos(t * 5 - k * 0.7) * 0.35 * (k / 10), 0]}><meshStandardMaterial map={tex} side={THREE.DoubleSide} roughness={0.8} /></mesh>;
      })}
    </group>
  );
};
const Steps: React.FC<{ t: number; night: boolean }> = ({ t, night }) => {
  const stone = mat("stone" + night, () => new THREE.MeshStandardMaterial({ map: mudTex(2, night ? "#5a5248" : "#b8aa94"), roughness: 0.9 }));
  const fac = mat("fac" + night, () => new THREE.MeshStandardMaterial({ map: facadeTex(night), roughness: 0.9, emissive: night ? "#ffffff" : "#000000", emissiveMap: night ? facadeTex(true) : null, emissiveIntensity: night ? 0.35 : 0 }));
  return (
    <group>
      <mesh rotation={[-PI / 2, 0, 0]} position={[0, 0, 2]} material={stone}><planeGeometry args={[40, 30]} /></mesh>
      <mesh position={[0, 4.0, -7.0]} material={fac}><boxGeometry args={[16, 8, 2]} /></mesh>
      <mesh position={[0, 9.5, -7.0]} material={fac}><boxGeometry args={[3, 3, 2.2]} /></mesh>
      <mesh position={[0, 12.0, -7.0]}><coneGeometry args={[1.8, 2.4, 4]} /><meshStandardMaterial color={night ? "#3a3a44" : "#6a6a74"} roughness={0.7} /></mesh>
      {Array.from({ length: 5 }, (_, k) => <mesh key={k} position={[0, 0.1 + k * 0.2, -3.5 - k * 0.45]} material={stone}><boxGeometry args={[7, 0.2 + k * 0.4, 0.45]} /></mesh>)}
      {[-2.6, 2.6].map((x, k) => <mesh key={k} position={[x, 2.2, -5.4]} material={stone}><cylinderGeometry args={[0.22, 0.26, 4.4, 16]} /></mesh>)}
      {night ? [[-4.5, -1], [4.5, -1]].map(([x, z], k) => <group key={"lamp" + k} position={[x, 0, z]}>
        <mesh position={[0, 1.6, 0]} material={plainMat("#1a1a1a", 0.5, 0.5)}><cylinderGeometry args={[0.04, 0.06, 3.2, 8]} /></mesh>
        <mesh position={[0, 3.25, 0]}><sphereGeometry args={[0.18, 12, 10]} /><meshBasicMaterial color="#ffd890" toneMapped={false} /></mesh>
        <pointLight position={[0, 3.1, 0]} intensity={10} distance={9} decay={1.5} color="#ffc070" />
      </group>) : <FlagStrips at={[3.6, 0, -2.4]} t={t} />}
      {Array.from({ length: 6 }, (_, k) => { const q = rng(300 + k); return <mesh key={"tr" + k} position={[(k < 3 ? -1 : 1) * (8 + q() * 3), 2.4, -3 + q() * 6]}><sphereGeometry args={[1.6 + q(), 12, 10]} /><meshStandardMaterial color={night ? "#1a2a1a" : "#4a7a3a"} roughness={1} /></mesh>; })}
    </group>
  );
};

// ---------------------------------------------------------------- outdoor actors
const flashAt = (t: number, seed: number, rate = 1) => { const ph = (t * 1.3 * rate + seed * 0.37) % 1; return ph < 0.06 ? 1 - ph / 0.06 : 0; };
const press = (t: number, i: number, at: V, yaw: number, look: HLook, rate = 1): { look: HLook; a: Act; flash: number } => {
  const p = hRest(); p.armR = [-1.45, -0.35]; p.elbowR = -1.55; p.armL = [-1.3, 0.4]; p.elbowL = -1.6; p.headPitch = 0.05; p.eyes = 0.6; p.brow = 0.2;
  p.spine = 0.05 + 0.03 * Math.sin(t * 3 + i);
  const flash = flashAt(t, i, rate);
  p.handR = <group position={[-0.02, -0.05, 0.08]} rotation={[0, 0.4, 0]}><PressCam flash={flash} /></group>;
  return { look, a: { pos: at, yaw, p, s: 0.95 }, flash };
};
const PRESSLOOKS: HLook[] = [PHOTOG,
  { skin: "#c08a64", hair: "#2a1810", hairStyle: "bob", top: "#d84a3a", topStyle: "blouse", bottom: "#2a2a3a", bottomStyle: "pants" },
  { skin: "#8a5a3a", hair: "#120c08", hairStyle: "short", top: "#e8e0cc", topStyle: "shirt", bottom: "#3a3a42", bottomStyle: "pants", glasses: "#222" },
  { skin: "#a87048", hair: "#1a120c", hairStyle: "short", top: "#3a5a9a", topStyle: "shirt", bottom: "#2a2a30", bottomStyle: "pants", cap: "#e8e8e8" }];

// ---------------------------------------------------------------- camera
const deskCam = (t: number, a: number): Cam => ({ pos: lerp3([1.35, 1.8, -1.55], [1.2, 1.75, -1.75], seg(t, a, a + 1.5)), target: [0.35, 1.65, -2.9], fov: 42 });
function camAt(t: number): Cam {
  const J = headOf(judgeAct(t));
  if (t < T.court) { const k = seg(t, 0, T.court); return { pos: lerp3([0, 3.0, 12], [0, 2.4, 4], k), target: lerp3([0, 2.2, -20], [0, 2.6, -30], k), fov: 50 }; }
  if (t < T.inside) { const k = seg(t, T.court, T.inside); return { pos: lerp3([0, 2.3, 5.2], [0, 1.9, 3.6], k), target: [0, 1.5, -2.5], fov: 50 }; }
  if (t < T.few) { const k = seg(t, T.inside, T.few); return { pos: lerp3([-3.2, 3.9, 4.6], [-3.0, 3.7, 3.8], k), target: [0.3, 0.9, -1.0], fov: 52 }; }
  if (t < T.gavel) { const k = seg(t, T.few, T.gavel); return { pos: lerp3([0.2, 1.25, -1.2], [0.15, 1.3, -1.5], k), target: add(J, [0, 0.05, 0]), fov: 34 }; }
  if (t < T.hard) return deskCam(t, T.gavel);
  if (t < T.claim) { const pa = headOf(lawyerAct("pros", t)); return faceCam(pa, PI, lerp(1.7, 1.3, seg(t, T.hard, T.claim)), 0.7, 0.1, 38); }
  if (t < T.minor) { const d = headOf(lawyerAct("def", t)); return { pos: add(d, [0.55, 0.05, -1.4]), target: add(d, [-0.1, -0.05, 0]), fov: 38 }; }
  if (t < T.bayan) { const h = headOf(accusedAct(t)); return { pos: add(h, [2.0, 0.1, 0.75]), target: add(h, [0, 0.12, 0]), fov: 40 }; }
  if (t < T.medical) { const d = headOf(lawyerAct("def", t)); return { pos: add(d, [-0.4, -0.55, -1.3]), target: add(d, [0, 0.15, 0]), fov: 42, roll: 0.12 }; }
  if (t < T.saboot) { const w = witnessAt(t)!; const h = headOf(w.a); return { pos: add(h, [-2.0, -0.1, 1.0]), target: add(h, [-0.3, -0.25, -0.3]), fov: 40 }; }
  if (t < T.kharij) { const k = seg(t, T.saboot, T.kharij); return { pos: lerp3([1.8, 1.7, 0.8], [1.5, 1.8, -0.6], k), target: [0.4, 1.2, -2.6], fov: 44 }; }
  if (t < T.witness) { const k = seg(t, T.kharij, T.witness); return { pos: lerp3([-0.4, 1.4, 2.6], [-0.5, 1.5, 2.2], k), target: [-0.5, 1.2, -0.5], fov: 46 }; }
  if (t < T.photo) { const w = witnessAt(t)!; const h = headOf(w.a); const k = seg(t, T.witness, T.photo); return { pos: lerp3([0.9, 1.6, 0.4], [1.05, 1.65, 0.2], k), target: add(h, [0, -0.15, 0]), fov: 42 }; }
  if (t < T.police) { const k = seg(t, T.photo, T.police); return { pos: lerp3([1.0, 1.55, 2.6], [0.8, 1.6, 2.1], k), target: [-0.3, 1.6, 0.4], fov: 46 }; }
  if (t < T.turning) { const w = witnessAt(t)!; const h = headOf(w.a); return faceCam(h, w.a.yaw, 1.5, 0.2, 0.0, 38); }
  if (t < T.sawal) { const k = seg(t, T.turning, T.sawal); return { pos: lerp3([0, 3.4, 3.0], [0.4, 3.0, 2.2], k), target: [0.6, 1.0, -1.0], fov: 52 }; }
  if (t < T.jirah) { const h = headOf(accusedAct(t)); return { pos: add(h, [0.2, 0.0, 0.25]), target: headOf(lawyerAct("pros", t)), fov: 44, roll: -0.14 }; }
  if (t < T.saboot2) { const d = headOf(lawyerAct("def", t)); return { pos: add(d, [0.9, -0.4, -1.4]), target: add(d, [0, 0.1, 0]), fov: 40 }; }
  if (t < T.desh) { const k = seg(t, T.saboot2, T.desh); return { pos: lerp3([0.55, 1.35, 1.25], [0.6, 1.3, 1.1], k), target: [0.95, 0.8, 0.35], fov: 40 }; }
  if (t < T.insaaf) { const k = seg(t, T.desh, T.insaaf); return { pos: lerp3([2.9, 2.0, 0.4], [2.6, 1.85, 0.8], k), target: [-0.9, 1.0, 3.0], fov: 46 }; }
  if (t < T.outside) { const k = seg(t, T.insaaf, T.outside); return { pos: lerp3([0, 1.1, 0.2], [0, 1.3, -0.6], k), target: [0, 2.4, -3.8], fov: 50 }; }
  if (t < T.kahani) { const k = seg(t, T.outside, T.kahani + 1.5); const w: V = [lerp(-0.2, 2.6, k), 1.2, lerp(-2.5, 1.6, k)]; return { pos: lerp3([2.8, 1.7, 5.4], [3.0, 1.6, 4.8], seg(t, T.outside, T.kahani)), target: w, fov: 40 }; }
  if (t < T.prahaar) { const k = seg(t, T.kahani, T.prahaar); return { pos: lerp3([2.0, 1.2, 3.2], [1.8, 3.8, 4.2], k), target: lerp3([3.0, 3.0, -2.4], [3.2, 5.0, -2.4], k), fov: 46 }; }
  { const k = seg(t, T.prahaar, END); return { pos: lerp3([0, 3.0, 12], [0, 3.2, 10.5], k), target: [0, 5.5, -7], fov: 50 }; }
}

// ---------------------------------------------------------------- scenes
const H: React.FC<{ a: Act; look: HLook }> = ({ a, look }) => <group position={a.pos} rotation={[0, a.yaw, 0]} scale={a.s ?? 1}><Human look={look} p={a.p} /></group>;
const CourtScene: React.FC<{ t: number }> = ({ t }) => {
  const j = judgeAct(t); const jh = headOf(j);
  const banging = [T.gavel + 0.2, T.kharij, T.sawal - 0.2].some((b) => t > b - 0.4 && t < b + 0.6);
  if (banging) j.p.handR = <group position={[0.0, -0.06, 0.05]} rotation={[PI / 2, 0, 0]}><group position={[0, 0.12, 0]}><Gavel /></group></group>;
  const pros = lawyerAct("pros", t); const def = lawyerAct("def", t); const acc = accusedAct(t); const wit = witnessAt(t);
  if (t >= T.hard && t < T.claim) pros.p.handL = <group position={[0.1, -0.08, 0.12]}><Files n={7} /></group>;
  if (t >= T.saboot && t < T.kharij + 1.5) { pros.p.handR = <group position={[0, -0.06, 0.08]}><EvidenceBag c="#3a3a3a" /></group>; }
  if (t >= T.bayan && t < T.medical) def.p.handR = <group position={[0, -0.08, 0.02]} rotation={[0.2, 0, 0]}><mesh material={plainMat("#f4ecd8", 0.9)}><boxGeometry args={[0.2, 0.28, 0.005]} /></mesh></group>;
  const shake = 0;
  void shake;
  return (
    <>
      <IndoorLight t={t} />
      <Courtroom t={t} />
      <H a={j} look={JUDGE} />
      {!banging ? <group position={GAVEL_AT} rotation={[0, 0.6, PI / 2]}><Gavel /></group> : null}
      <H a={acc} look={ACCUSED} />
      {/* two constables beside the dock */}
      <H a={{ pos: add(DOCK, [0.15, 0, 0.85]), yaw: PI / 2, p: { ...hRest(), armL: [0, 0.05], armR: [0, -0.05], headYaw: -0.2 }, s: 0.97 }} look={COP2} />
      <Blob at={add(DOCK, [0.15, 0, 0.85])} sx={0.5} />
      <H a={pros} look={PROS} /><Blob at={pros.pos} sx={0.5} />
      <H a={def} look={DEF} /><Blob at={def.pos} sx={0.5} />
      {wit ? <H a={wit.a} look={wit.look} /> : null}
      {t >= T.medical && t < T.witness ? <group position={add(WBOX, [-0.6, 1.6, -0.55])} rotation={[0, -1.1, 0]} scale={1.2}><XRay glow={seg(t, T.medical + 0.4, T.medical + 0.8)} /></group> : null}
      {SEATS.map((_, i) => <H key={i} a={publicAct(i, t)} look={PUBLIC[i]} />)}
      {/* signs for words */}
      <Sign kind="q" at={add(jh, [0, 0.42, 0])} s={0.4 * pop(t, T.few + 0.1, T.gavel)} />
      <Sign kind="file" at={add(headOf(pros), [0.05, 0.45, 0])} s={0.45 * pop(t, T.hard + 0.3, T.claim)} />
      <Sign kind="age" at={add(headOf(acc), [0.1, 0.42, 0.15])} s={0.5 * pop(t, T.minor + 0.1, T.bayan)} />
      <Sign kind="bayan" at={add(headOf(def), [-0.1, 0.5, 0.1])} s={0.5 * pop(t, T.bayan + 0.6, T.medical)} />
      <Sign kind="kharij" at={[-0.45, 1.75, 0.9]} s={0.95 * pop(t, T.kharij, T.witness)} />
      <Sign kind="eye" at={wit ? add(headOf(wit.a), [0, 0.42, 0]) : [0, 0, 0]} s={wit && t >= T.witness && t < T.photo ? 0.35 * pop(t, T.witness + 0.2, T.photo) : 0} />
      {[0, 1, 2].map((k) => <Sign key={"tk" + k} kind={k === 1 ? "photo" : "tick"} at={[[2.3, 2.6, -1.2], [0.9, 2.4, -0.6], [-0.5, 2.6, -0.9]][k] as V} s={0.55 * pop(t, T.turning + 0.25 + k * 0.4, T.sawal)} />)}
      {[0, 1, 2].map((k) => <Sign key={"qq" + k} kind="q" at={add(headOf(acc), [-0.25 + 0.25 * k, 0.4 + 0.08 * Math.sin(t * 5 + k), 0])} s={0.22 * pop(t, T.sawal + 0.3 + k * 0.25, T.jirah)} />)}
      {SEATS.map((s, i) => <Sign key={"ey" + i} kind="eye" at={add(headOf(publicAct(i, t)), [0, 0.32, 0])} s={0.3 * pop(t, T.desh + 0.3 + i * 0.08, T.insaaf)} />)}
    </>
  );
};
const CityScene: React.FC<{ t: number }> = ({ t }) => (
  <>
    <City t={t} />
    <Sign kind="paper" at={lerp3([0.5, 3.0, 2.0], [0.2, 2.6, -1.0], seg(t, 0, T.court))} s={2.2 * seg(t, 0.15, 0.6)} />
  </>
);
const StreetScene: React.FC<{ t: number }> = ({ t }) => {
  const pr = press(t, 0, [-0.3, 0, 0.4], 0.45, PHOTOG, 2.2);
  const { gl } = useThree(); void gl;
  return (
    <>
      <OutdoorLight name="eve" />
      <color attach="background" args={["#1a1a30"]} />
      <Steps t={t} night />
      <H a={pr.a} look={pr.look} />
      <Blob at={pr.a.pos} sx={0.5} />
      {[0, 1, 2].map((k) => <Sign key={k} kind="photo" at={[-1.2 + k * 1.0, 2.3 + 0.1 * k, -0.6]} s={0.7 * pop(t, T.photo + 0.4 + k * 0.4, T.police)} />)}
    </>
  );
};
const StepsScene: React.FC<{ t: number }> = ({ t }) => {
  const k = seg(t, T.outside, T.kahani + 1.5);
  const walkPos = (dx: number): V => [dx + lerp(-0.2, 2.6, k), 0, lerp(-2.5, 1.6, k)];
  const walker = (dx: number, look: HLook, s = 0.97): { a: Act; look: HLook } => { const p = hRest(); p.walk = k < 1 ? 1 : 0; p.phase = t * 9 + dx * 3; p.armL = [Math.sin(t * 9) * 0.5, 0.12]; p.armR = [-Math.sin(t * 9) * 0.5, -0.12]; p.brow = -0.3; return { a: { pos: walkPos(dx), yaw: yawTo([0, 0, -2.5], [2.6, 0, 1.6]), p, s }, look }; };
  const acc = walker(0.0, ACCUSED, 0.95); acc.a.p.armL = [-0.4, 0.05]; acc.a.p.armR = [-0.4, -0.05]; acc.a.p.elbowL = -1.2; acc.a.p.elbowR = -1.2; acc.a.p.headPitch = 0.35;
  const c1 = walker(-0.55, COP), c2 = walker(0.55, COP2);
  const prs = lawyerAct("pros", t); prs.pos = [-1.8, 0.6, -4.4]; prs.yaw = 0.2; prs.p.armR = [-0.2, -0.4]; prs.p.armL = [-0.2, 0.4]; prs.p.smile = 0.7;
  const pr = [press(t, 1, [4.2, 0, 3.6], -2.4, PRESSLOOKS[0], 1.6), press(t, 2, [5.0, 0, 2.6], -2.1, PRESSLOOKS[1], 1.9), press(t, 3, [1.4, 0, 4.2], PI - 0.2, PRESSLOOKS[2], 1.4), press(t, 4, [0.4, 0, 3.4], PI - 0.4, PRESSLOOKS[3], 2.1)];
  return (
    <>
      <OutdoorLight name={t < T.prahaar ? "golden" : "sunset"} />
      <Steps t={t} night={false} />
      {t < T.prahaar ? <>
        {[acc, c1, c2].map((w, i) => <group key={i}><H a={w.a} look={w.look} /><Blob at={w.a.pos} sx={0.5} /></group>)}
        <H a={prs} look={PROS} />
        {pr.map((q, i) => <group key={"pr" + i}><H a={q.a} look={q.look} /><Blob at={q.a.pos} sx={0.5} /></group>)}
      </> : null}
    </>
  );
};

const SceneRoot: React.FC<{ t: number }> = ({ t }) => {
  const sc = sceneAt(t);
  return (
    <>
      <CameraRig cam={camAt(t)} />
      {sc === "city" ? <CityScene t={t} /> : sc === "street" ? <StreetScene t={t} /> : sc === "steps" ? <StepsScene t={t} /> : <CourtScene t={t} />}
    </>
  );
};

// ---------------------------------------------------------------- 2D end card + handle
const EndCard: React.FC<{ t: number; frame: number }> = ({ t, frame }) => {
  const d = t - T.prahaar; if (d < 0) return null;
  const k = interpolate(d, [0, 0.6], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
  const n = t - T.netflix;
  const flick = 0.88 + 0.12 * Math.sin(frame * 1.7) * Math.sin(frame * 0.37);
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 40%, rgba(60,0,6,0.55) 0%, rgba(10,0,0,0.85) 75%)", opacity: k }} />
      <div style={{ position: "absolute", top: 560, left: 0, right: 0, textAlign: "center", opacity: k, transform: `scale(${1.5 - 0.5 * k})` }}>
        <div style={{ fontFamily: "'Noto Serif Devanagari', serif", fontWeight: 900, fontSize: 240, color: "#e50914", opacity: flick, textShadow: "0 0 40px rgba(229,9,20,0.9), 0 0 120px rgba(229,9,20,0.5), 0 10px 0 #300" }}>प्रहार</div>
        <div style={{ fontFamily: "'Noto Sans', sans-serif", fontWeight: 900, fontSize: 60, color: "#fff", letterSpacing: 36, marginLeft: 36 }}>PRAHAAR</div>
        <div style={{ width: interpolate(d, [0.4, 1.2], [0, 600], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }), height: 4, background: "#e50914", margin: "30px auto" }} />
      </div>
      {n >= 0 ? <div style={{ position: "absolute", top: 1070, left: 0, right: 0, textAlign: "center", opacity: interpolate(n, [0, 0.12], [0, 1], { extrapolateRight: "clamp" }), transform: `scale(${interpolate(n, [0, 0.2], [1.5, 1], { extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) })})` }}>
        <div style={{ fontFamily: "'Noto Sans', sans-serif", fontWeight: 800, fontSize: 40, color: "#fff", letterSpacing: 10 }}>NOW STREAMING ON</div>
        <div style={{ fontFamily: "'Noto Sans', sans-serif", fontWeight: 900, fontSize: 118, color: "#e50914", letterSpacing: 6, textShadow: "0 0 30px rgba(229,9,20,0.7)" }}>NETFLIX</div>
      </div> : null}
    </AbsoluteFill>
  );
};

export const Prahaar: React.FC = () => {
  const frame = useCurrentFrame(); const t = frame / FPS; const grade = gradeAt(t);
  const rewind = t >= T.court && t < T.rewindEnd;
  const shake = Math.max(0, ...[T.gavel + 0.2, T.kharij, T.sawal - 0.2, T.insaaf].map((b) => (t > b && t < b + 0.3 ? 1 - (t - b) / 0.3 : 0)));
  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <AbsoluteFill style={{ filter: gradeFilter(grade, frame), transform: layerTransform(frame, grade, rewind, shake * 0.6) }}>
        <ThreeCanvas width={1080} height={1920} camera={{ fov: 40, position: [0, 2, 6] }}><SceneRoot t={t} /></ThreeCanvas>
      </AbsoluteFill>
      <EndCard t={t} frame={frame} />
      <Overlay t={t} frame={frame} subs={SUBS} grade={grade} rewind={rewind}
        cuts={[T.inside, T.few, T.gavel, T.hard, T.claim, T.minor, T.bayan, T.medical, T.saboot, T.witness, T.turning, T.jirah, T.saboot2, T.kahani]}
        flashes={[T.court, T.kharij, T.photo, T.police, T.sawal, T.insaaf, T.outside]} end={DURATION / FPS} />
      <div style={{ position: "absolute", top: 150, right: 60, fontFamily: "'Noto Sans', sans-serif", fontWeight: 700, fontSize: 30, color: "rgba(255,255,255,0.9)", textShadow: "0 2px 8px rgba(0,0,0,0.8)" }}>@anshul_rathaur47</div>
    </AbsoluteFill>
  );
};
void clamp; void clothMat; void (null as unknown as HPose);
