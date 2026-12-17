import * as THREE from "three";
import { useMemo } from "react";
import { ThreeCanvas } from "@remotion/three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { HLook, HPose, Human, hRest, seg, clamp, lerp, canvasTex, ropeTex, mudTex, useGrass, useLeaves, Monkey, MLook, MPose, mRest } from "./Real";
import { Blob, Cam, CameraRig, Grade, OutdoorLight, Overlay, Sub, V, add, gradeFilter, layerTransform, lerp3, rotY, yawTo, Tree } from "./Stage";
import { Fox, FPose, fRest, Crane, KPose, kRest } from "./FoxCrane";
import { Bear, BPose, bRest, Bush } from "./Bear";
import { Heart } from "./Croc";

// "Angoor khatte hain" — the twist: the fox saw a trap and a hunter behind the grapes, and lied to save her three cubs.
// 2K (1440x2560). Our own characters.
export const DURATION = 1472;
const FPS = 30;
const END = DURATION / FPS;
const PI = Math.PI;
const RES = 4 / 3;

const SUBS: Sub[] = [
  [0.0, 3.85, "एक छलांग, दो छलांग, तीसरी छलांग पर भी लोमड़ी अंगूरों तक नहीं पहुँची"],
  [3.85, 5.8, "फिर मुँह फेरकर बोली — अंगूर खट्टे हैं"],
  [5.8, 7.3, "पेड़ पर बैठे बंदर हँस पड़े"],
  [7.3, 9.25, "जो मिला नहीं, वो खट्टा हो गया"],
  [9.25, 11.75, "और उस दिन से जंगल ने उसे बहानेबाज़ लोमड़ी कहा"],
  [11.8, 13.65, "पर लोमड़ी ने चौथी छलांग क्यों नहीं लगाई?"],
  [13.65, 14.6, "ये किसी ने नहीं पूछा"],
  [14.65, 17.0, "तीसरी छलांग पर उसकी नज़र गुच्छे के पीछे पड़ी"],
  [17.0, 19.75, "पत्तों में छुपा एक फंदा, और झाड़ी में बैठा शिकारी"],
  [19.8, 22.45, "वो अंगूर खाने के लिए नहीं, फँसाने के लिए लटकाए गए थे"],
  [22.45, 25.75, "पीछे उसके तीन भूखे बच्चे खड़े थे, अगली छलांग के लिए तैयार"],
  [25.75, 27.5, "‘ऊँचे हैं’ कहती, तो बच्चे कूद पड़ते"],
  [27.5, 30.25, "‘जाल है’ कहती, तो नन्हे बच्चे उसे देखने चल पड़ते"],
  [30.3, 32.9, "इसलिए उसने वो कहा, जिससे भूखा बच्चा भी मुँह फेर ले"],
  [32.9, 34.2, "अंगूर खट्टे हैं"],
  [34.2, 35.65, "वो बहाना नहीं था, माँ की ढाल थी"],
  [35.7, 39.75, "अगली सुबह, सबसे ज़ोर से हँसने वाला बंदर उसी फंदे में फँसा था"],
  [39.8, 42.05, "जंगल को लोमड़ी के खट्टे अंगूर याद रहे"],
  [42.1, 43.7, "शिकारी का फंदा किसी को नहीं दिखा"],
  [43.75, 47.4, "सीख यही है — किसी के ऊपर हँसने से पहले, उसकी वजह जान लेना"],
];

const T = {
  j1: 0.0, j2: 0.8, j3: 1.46, miss: 3.5, turn: 3.9, khatte: 5.0, mLaugh: 5.84, jo: 7.4, jungle: 9.3,
  rewind: 11.84, truth: 12.6, notAsked: 13.72, replay: 14.7, nazar: 15.74, noose: 17.14, hunter: 18.52, tied: 19.86,
  cubs: 22.52, ready: 24.46, unche: 25.82, jaal: 27.6, isliye: 30.34, khatte2: 32.98, dhaal: 33.6, dhaalSign: 34.9,
  morning: 35.72, trapped: 38.28, yaad: 39.84, phanda: 42.12, moral: 43.76, wajah: 44.64,
};
const gradeAt = (t: number): Grade => t < T.truth ? "sepia" : t < T.replay ? "normal" : t < T.cubs ? "slowmo" : t < T.unche ? "normal" : t < T.isliye ? "night"
  : t < T.dhaal ? "normal" : t < T.morning ? "memory" : t < T.yaad ? "normal" : t < T.phanda ? "sepia" : t < T.moral ? "slowmo" : "golden";
const lightAt = (t: number) => t < T.truth ? "day" : t < T.replay ? "day" : t < T.cubs ? "gloom" : t < T.unche ? "golden" : t < T.isliye ? "gloom" : t < T.morning ? "eve"
  : t < T.yaad ? "morn" : t < T.phanda ? "day" : t < T.moral ? "gloom" : "sunset";

// ------------------------------------------------------------------ set
const F0: V = [0, 0, 0.95];                  // where the fox jumps from (facing the grapes, yaw PI)
const GB: V = [0, 1.36, 0.02];               // top of the grape bunch
const NZ: V = [0.24, 1.2, -0.22];            // the hidden noose, behind the bunch
const TR: V = [-1.5, 0, -0.1];               // the tree whose long branch holds the grapes
const BRANCH_Y = (x: number) => lerp(1.5, 1.62, (x - TR[0]) / (1.2 - TR[0]));
const HUNT: V = [0.38, 0, -2.35];
const CUB0: V[] = [[-0.42, 0, 2.0], [0, 0, 2.22], [0.42, 0, 2.0]];
const MON0: V = [-0.78, BRANCH_Y(-0.78) + 0.03, -0.06];
const BEAR0: V = [0.95, 0, 1.55], CRANE0: V = [-0.85, 0, 2.15];
const MOCK_M: V[] = [[0.75, 0, 2.7], [-0.9, 0, 1.15]];
const FOX = { fur: "#8f7f70", white: "#efe8dc", dark: "#2a2220" };          // a grey Indian fox this time
const CUB = { fur: "#b0927a", white: "#f4eee4", dark: "#3a2c24" };
const LANGUR: MLook = { fur: "#9a948a", furLow: "#7a746a", chest: "#d2cabc", face: "#221c18" };
const MOCKM: MLook = { fur: "#8a6a48", furLow: "#6e5236", chest: "#c8a87e", face: "#d8a888" };
const HUNTER: HLook = { skin: "#7a5032", hair: "#141010", hairStyle: "short", top: "#3c4a2a", topStyle: "shirt", bottom: "#4a4030", bottomStyle: "pants", cap: "#2c3a20", moustache: "#141010", stubble: "#2a1e18" };

// ------------------------------------------------------------------ signs
const glyphTex = (txt: string, col: string) => canvasTex("g" + txt + col, 256, (x, n) => { x.clearRect(0, 0, n, n); x.font = "900 190px sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.lineJoin = "round"; x.lineWidth = 20; x.strokeStyle = "#1a1008"; x.strokeText(txt, n / 2, n / 2 + 10); x.fillStyle = col; x.fillText(txt, n / 2, n / 2 + 10); });
const wordTex = (txt: string, col: string, size = 120) => canvasTex("w" + txt + col, 512, (x, n) => { x.clearRect(0, 0, n, n); x.font = `900 ${size}px 'Noto Sans Devanagari', sans-serif`; x.textAlign = "center"; x.textBaseline = "middle"; x.lineJoin = "round"; x.lineWidth = 22; x.strokeStyle = "#1a1008"; x.strokeText(txt, n / 2, n / 2); x.fillStyle = col; x.fillText(txt, n / 2, n / 2); });
const eyeTex = () => canvasTex("eyeSign", 256, (x, n) => { x.clearRect(0, 0, n, n); x.lineWidth = 14; x.strokeStyle = "#1a1008"; x.fillStyle = "#ffffff"; x.beginPath(); x.moveTo(20, 128); x.quadraticCurveTo(128, 20, 236, 128); x.quadraticCurveTo(128, 236, 20, 128); x.closePath(); x.fill(); x.stroke(); x.fillStyle = "#c07a20"; x.beginPath(); x.arc(128, 128, 46, 0, 7); x.fill(); x.fillStyle = "#0a0a10"; x.beginPath(); x.arc(128, 128, 22, 0, 7); x.fill(); x.fillStyle = "#fff"; x.beginPath(); x.arc(142, 112, 10, 0, 7); x.fill(); });
const shieldTex = () => canvasTex("shield", 512, (x, n) => {
  x.clearRect(0, 0, n, n);
  const path = () => { x.beginPath(); x.moveTo(256, 40); x.quadraticCurveTo(360, 92, 440, 92); x.quadraticCurveTo(450, 330, 256, 470); x.quadraticCurveTo(62, 330, 72, 92); x.quadraticCurveTo(152, 92, 256, 40); x.closePath(); };
  path(); x.lineWidth = 34; x.strokeStyle = "#1a1008"; x.stroke();
  const g = x.createLinearGradient(0, 40, 0, 470); g.addColorStop(0, "#ffe27a"); g.addColorStop(1, "#d8901a"); x.fillStyle = g; path(); x.fill();
  x.lineWidth = 12; x.strokeStyle = "#fff4c8"; path(); x.stroke();
  x.fillStyle = "#e0242c"; x.beginPath(); x.moveTo(256, 380); x.bezierCurveTo(120, 290, 140, 170, 210, 170); x.bezierCurveTo(240, 170, 256, 195, 256, 215); x.bezierCurveTo(256, 195, 272, 170, 302, 170); x.bezierCurveTo(372, 170, 392, 290, 256, 380); x.fill();
});
type SignT = { tex: THREE.Texture; at: V; s: number; o: number };
const Sign: React.FC<SignT> = ({ tex, at, s, o }) => o <= 0.01 ? null : (
  <sprite position={at} scale={[s * 0.8, s * 0.8, 1]} renderOrder={5}><spriteMaterial map={tex} transparent opacity={o} depthTest={false} /></sprite>
);
const pop = (t: number, a: number, b: number) => clamp((t - a) / 0.18) * (1 - clamp((t - b) / 0.2));

// ------------------------------------------------------------------ props
const Grapes: React.FC<{ at: V; sway: number; tied?: number }> = ({ at, sway, tied = 0 }) => {
  const berries = useMemo(() => { const out: [number, number, number][] = []; for (let row = 0; row < 7; row++) { const r = 0.085 - row * 0.011; const n = Math.max(1, Math.round(7 - row * 0.8)); for (let k = 0; k < n; k++) { const a = k / n * PI * 2 + row * 0.7; out.push([Math.cos(a) * r, -0.05 - row * 0.036, Math.sin(a) * r]); } } out.push([0, -0.3, 0]); return out; }, []);
  return (
    <group position={at} rotation={[0, 0, sway]}>
      <mesh position={[0, 0.13, 0]}><cylinderGeometry args={[0.006, 0.008, 0.26, 6]} /><meshStandardMaterial color="#5a4a26" roughness={0.9} /></mesh>
      {tied > 0 ? <group>
        <mesh position={[0, 0.02, 0]} rotation={[PI / 2, 0, 0]}><torusGeometry args={[0.02, 0.006, 6, 14]} /><meshStandardMaterial color="#f4f0e0" emissive="#ff3020" emissiveIntensity={tied} /></mesh>
        <mesh position={[0, 0.14, 0]}><cylinderGeometry args={[0.003, 0.003, 0.26, 5]} /><meshStandardMaterial color="#f4f0e0" emissive="#ff3020" emissiveIntensity={tied} /></mesh>
      </group> : null}
      {berries.map(([x, y, z], k) => <mesh key={k} position={[x, y, z]}><sphereGeometry args={[0.03, 14, 10]} /><meshPhysicalMaterial color={k % 3 ? "#5a1e5e" : "#6e2a72"} roughness={0.25} clearcoat={0.6} clearcoatRoughness={0.3} /></mesh>)}
      {[-1, 1].map((s) => <mesh key={s} position={[s * 0.07, 0.04, 0.02]} rotation={[0.3, 0, s * 0.8]} scale={[0.09, 0.012, 0.08]}><sphereGeometry args={[1, 10, 6]} /><meshStandardMaterial color="#4e7a2a" roughness={0.7} /></mesh>)}
    </group>
  );
};
const Noose: React.FC<{ at: V; glow: number; top: number; r?: number; flat?: boolean }> = ({ at, glow, top, r = 0.13, flat }) => {
  const m = useMemo(() => { const tx = ropeTex(2); return new THREE.MeshStandardMaterial({ map: tx, roughness: 0.9, color: "#ffffff" }); }, []);
  m.emissive = new THREE.Color("#ff1a10"); m.emissiveIntensity = glow;
  const len = top - (at[1] + r);
  return (
    <group position={at}>
      <mesh material={m} position={[0, r + len / 2, 0]}><cylinderGeometry args={[0.009, 0.009, len, 6]} /></mesh>
      <mesh material={m} rotation={flat ? [PI / 2, 0, 0] : [0, 0, 0]}><torusGeometry args={[r, 0.011, 8, 28]} /></mesh>
      <mesh material={m} position={flat ? [0, 0, r] : [0, r, 0]}><sphereGeometry args={[0.022, 10, 8]} /></mesh>
      {glow > 0.05 ? <mesh rotation={flat ? [PI / 2, 0, 0] : [0, 0, 0]}><torusGeometry args={[r, 0.04, 8, 28]} /><meshBasicMaterial color="#ff3020" transparent opacity={0.22 * glow} depthWrite={false} blending={THREE.AdditiveBlending} /></mesh> : null}
    </group>
  );
};

const Forest: React.FC = () => {
  const ground = useMemo(() => new THREE.MeshStandardMaterial({ map: mudTex(6, "#7a7a50"), roughness: 0.95, color: "#c8c8a8" }), []);
  const grass = useGrass(2200, 23, (r) => { const x = -10 + r() * 20, z = -9 + r() * 18; if (Math.hypot(x, z - 0.9) < 0.75) return null; return [x, z]; }, 0.32, "#6e8a38");
  const leaves = useLeaves([
    { c: [-1.6, 3.3, -0.2], r: 1.4, n: 320 }, { c: [-2.4, 2.8, 0.5], r: 0.8, n: 110 }, { c: [-0.7, 3.0, -0.8], r: 0.8, n: 110 },
    { c: [-0.6, 1.75, -0.05], r: 0.32, n: 55 }, { c: [0.1, 1.74, -0.02], r: 0.34, n: 60 }, { c: [0.75, 1.72, -0.06], r: 0.3, n: 50 },
    { c: [0.3, 1.38, -0.28], r: 0.26, n: 55 },
    { c: [-4.2, 3.6, -5.2], r: 1.8, n: 220 }, { c: [3.6, 3.4, -4.8], r: 1.7, n: 220 }, { c: [5.2, 3.2, 1.2], r: 1.6, n: 190 }, { c: [-5.2, 3.3, 2.4], r: 1.7, n: 200 }, { c: [1.6, 3.8, -7.4], r: 2.0, n: 230 },
  ], 31, 0.17);
  return (
    <group>
      <mesh rotation={[-PI / 2, 0, 0]} material={ground}><planeGeometry args={[120, 120]} /></mesh>
      <primitive object={grass} />
      <Tree at={TR} h={3.2} branches={[[1.48, [1.25, 1.64, -0.06]], [2.2, [-0.6, 2.9, -0.8]], [1.9, [-2.5, 2.6, 0.5]]]} />
      <Tree at={[-4.2, 0, -5.2]} h={3.6} /><Tree at={[3.6, 0, -4.8]} h={3.4} /><Tree at={[5.2, 0, 1.2]} h={3.2} /><Tree at={[-5.2, 0, 2.4]} h={3.3} /><Tree at={[1.6, 0, -7.4]} h={3.8} />
      <primitive object={leaves} />
      {[[-2.7, -1.3, 1.1, 1], [2.5, -1.9, 1.2, 2], [-1.2, -3.1, 1.3, 3], [2.9, 3.6, 1.1, 4], [-3.1, 3.9, 1.2, 5]].map(([x, z, s, sd], k) => <group key={k} position={[x, 0, z]}><Bush s={s} seed={sd} /></group>)}
      <group position={[HUNT[0] - 0.05, 0, HUNT[2] + 0.28]}><Bush s={1.55} seed={1} /></group>
      <group position={[HUNT[0] + 0.55, 0, HUNT[2] + 0.05]}><Bush s={1.2} seed={2} /></group>
      <group position={[HUNT[0] - 0.6, 0, HUNT[2] + 0.1]}><Bush s={1.25} seed={0} /></group>
      {[[-9, -14, 7], [0, -18, 9], [10, -15, 8], [16, -6, 6], [-16, -5, 6]].map(([x, z, r], k) => <mesh key={"h" + k} position={[x, -r * 0.55, z]} scale={[1.6, 1, 1]}><sphereGeometry args={[r, 24, 12]} /><meshStandardMaterial color="#4e6a3a" roughness={1} /></mesh>)}
    </group>
  );
};

// ------------------------------------------------------------------ actors
type FoxA = { pos: V; yaw: number; p: FPose; pitch: number; s: number; show: boolean };
type MonA = { pos: V; yaw: number; p: MPose; hang: number; show: boolean };
const foxHead = (f: FoxA): V => add(f.pos, rotY([0, 0.6 * f.s, 0.38 * f.s], f.yaw));
const sour = (p: FPose, k = 1) => { p.eyes = lerp(1, 0.35, k); p.brow = 0.7 * k; p.ears = 0.4 * k; p.mouth = 0.15 * k; p.headYaw += 0.15 * k; };
const breatheF = (p: FPose, t: number, k = 0) => { p.tail = 0.4 * Math.sin(t * 2 + k); p.eyes = (t * 0.41 + k * 0.17) % 1 < 0.05 ? 0.15 : p.eyes; p.headYaw += 0.08 * Math.sin(t * 0.9 + k); };
const jump = (t: number, t0: number, dur: number, h: number) => { const k = clamp((t - t0) / dur); return k <= 0 || k >= 1 ? 0 : Math.sin(PI * k) * h; };

type World = {
  fox: FoxA; cubs: FoxA[]; mon: MonA; mocks: { bear: BPose; crane: KPose; monks: MPose[]; show: boolean };
  hunter: { show: boolean; rise: number; p: HPose; walk: V };
  grapeSway: number; tied: number; nooseGlow: number; nooseOnMonkey: boolean; signs: SignT[]; heart: number;
};
const mockPoses = (t: number) => {
  const bear = bRest(); const w = Math.sin(t * 12); bear.jaw = 0.5 + 0.3 * w; bear.headPitch = -0.2 + 0.1 * w; bear.rear = 0.6; bear.eyes = 0.3;
  const crane = kRest(); crane.beak = 0.6 + 0.3 * Math.sin(t * 14); crane.flap = 0.3 + 0.3 * Math.sin(t * 9); crane.eyes = 0.4;
  const monks = [0, 1].map((k) => { const m = mRest(); const w2 = Math.sin(t * 13 + k); m.grin = 1; m.mouth = 0.6 + 0.3 * w2; m.eyes = 0.2; m.lean = 0.3 + 0.1 * w2; m.armR = [-1.5, -0.2]; m.elbowR = -0.1; m.armL = [0.2, 0.4]; m.elbowL = -1.8; return m; });
  return { bear, crane, monks };
};
const monkeyLaugh = (p: MPose, t: number) => { const w = Math.sin(t * 13); p.grin = 1; p.mouth = 0.6 + 0.3 * w; p.eyes = 0.2; p.lean = 0.35 + 0.12 * w; p.headPitch = -0.15 + 0.1 * w; p.armL = [0.3, 0.5]; p.elbowL = -1.9; p.armR = [-1.4, -0.3]; p.elbowR = -0.1; };

function base(t: number): World {
  const fp = fRest(); breatheF(fp, t);
  const mp = mRest(); mp.headYaw = 0.4; mp.eyes = (t * 0.4) % 1 < 0.05 ? 0.1 : 1;
  const hp = hRest(); hp.eyes = 0.55; hp.anger = 0.4; hp.brow = -0.2; hp.smile = 0.2; hp.armL = [-0.9, -0.2]; hp.armR = [-0.9, 0.2]; hp.elbowL = hp.elbowR = -1.6;
  return {
    fox: { pos: F0, yaw: PI, p: fp, pitch: 0, s: 1.0, show: true },
    cubs: CUB0.map((c, k) => { const p = fRest(); breatheF(p, t, k * 1.7); p.headPitch = -0.35; return { pos: c, yaw: PI, p, pitch: 0, s: 0.5, show: false }; }),
    mon: { pos: MON0, yaw: 0.35, p: mp, hang: 0, show: true },
    mocks: { ...mockPoses(t), show: false },
    hunter: { show: true, rise: 0, p: hp, walk: HUNT },
    grapeSway: 0.04 * Math.sin(t * 1.3), tied: 0, nooseGlow: 0, nooseOnMonkey: false, signs: [], heart: 0,
  };
}
// the story everyone tells (sepia): three jumps, "khatte hain", the monkey laughs, the jungle mocks
function classic(t: number): World {
  const w = base(t); const f = w.fox;
  const h = jump(t, T.j1, 0.6, 0.3) + jump(t, T.j2, 0.6, 0.36) + jump(t, T.j3, 0.95, 0.44);
  f.pos = [0, h, lerp(0.95, 0.68, h / 0.44)]; f.pitch = h > 0 ? -0.45 : 0; f.p.headPitch = -0.55 - (h > 0 ? 0.2 : 0); f.p.mouth = h > 0.2 ? 0.6 : 0.1;
  if (t >= T.miss) { f.p.headPitch = lerp(-0.5, -0.1, seg(t, T.miss, T.turn)); f.p.brow = 0.4; }
  if (t >= T.turn) {
    f.yaw = lerp(PI, 0.15, seg(t, T.turn, T.turn + 0.6)); f.pos = [0, 0, lerp(0.95, 1.35, seg(t, T.turn + 0.3, T.mLaugh))];
    f.p.walk = t < T.mLaugh ? 0.6 : 0; f.p.phase = t * 11; f.p.headPitch = -0.25; sour(f.p, seg(t, T.khatte - 0.3, T.khatte));
    f.p.headYaw = 0.25; f.p.tail = 0.6;
  }
  if (t >= T.jo) { const k = seg(t, T.jo, T.rewind); f.pos = [lerp(0, 0.12, k), 0, lerp(1.35, 3.2, k)]; f.yaw = 0.05; f.p.walk = 1; f.p.phase = t * 10; f.p.headPitch = 0.25; f.p.ears = 0.7; f.p.eyes = 0.75; f.p.brow = 0.6; f.p.tail = -0.6; }
  if (t >= T.mLaugh && t < T.jungle + 0.6) { monkeyLaugh(w.mon.p, t); w.mon.yaw = 0.55; }
  if (t >= T.jungle) { w.mocks.show = true; monkeyLaugh(w.mon.p, t); }
  w.hunter.show = false;
  w.signs.push({ tex: wordTex("खट्टे!", "#9be04a"), at: add(foxHead(f), [0.05, 0.42, 0]), s: 0.62, o: pop(t, T.khatte, T.mLaugh - 0.1) });
  w.signs.push({ tex: wordTex("हा हा!", "#ffd23a"), at: add(MON0, [0.25, 0.75, 0.1]), s: 0.62, o: pop(t, T.mLaugh + 0.4, T.jo) });
  w.signs.push({ tex: wordTex("बहानेबाज़!", "#ff5a3a", 96), at: add(f.pos, [0, 1.15, 0]), s: 1.1, o: pop(t, T.jungle + 0.6, T.rewind + 2) });
  for (let k = 0; k < 3; k++) w.signs.push({ tex: glyphTex(String(k + 1), "#ffffff"), at: [0.32, 1.35, 0.7], s: 0.32, o: pop(t, [T.j1, T.j2, T.j3][k] + 0.1, [T.j2, T.j3, T.miss][k]) });
  return w;
}

function story(t: number): World {
  if (t < T.rewind) return classic(t);
  if (t < T.truth) return classic(T.rewind - (t - T.rewind) * 12.6);
  const w = base(t); const f = w.fox;
  w.cubs.forEach((c) => (c.show = true));
  // ---------- truth: she stands under the grapes after the third jump, thinking
  if (t < T.replay) {
    f.p.headPitch = -0.5; f.p.brow = 0.3; f.p.headYaw = 0.25 * Math.sin(t * 1.5);
    w.signs.push({ tex: glyphTex("?", "#ffd23a"), at: add(foxHead(f), [0.15, 0.4, 0]), s: 0.4, o: pop(t, T.truth + 0.1, T.replay) });
    w.signs.push({ tex: glyphTex("4", "#ffffff"), at: add(foxHead(f), [-0.2, 0.42, 0]), s: 0.34, o: pop(t, T.truth + 0.1, T.notAsked) });
  } else if (t < T.cubs) {
    // ---------- slow replay of the third jump: hang at the top while she sees the trap
    const up = seg(t, T.replay, T.replay + 0.9), down = seg(t, 20.9, 21.5);
    const h = 0.44 * up * (1 - down) + 0.03 * Math.sin(t * 2) * up * (1 - down);
    f.pos = [0, h, lerp(0.95, 0.68, h / 0.44)]; f.pitch = -0.45 * (h / 0.44); f.p.mouth = 0.3 * up * (1 - down); f.p.headPitch = -0.6;
    if (t > T.nazar) { f.p.eyes = 1.15; f.p.brow = 0.8; f.p.ears = 0.6; f.p.headYaw = 0.35; f.p.mouth = 0.5; }
    w.signs.push({ tex: eyeTex(), at: add(foxHead(f), [0.28, 0.3, 0]), s: 0.34, o: pop(t, T.nazar, T.noose) });
    w.nooseGlow = seg(t, T.noose, T.noose + 0.4) * (0.7 + 0.3 * Math.sin(t * 10));
    w.signs.push({ tex: glyphTex("!", "#ff2a2a"), at: add(NZ, [0.12, 0.35, 0.05]), s: 0.36, o: pop(t, T.noose + 0.3, T.hunter) });
    if (t >= T.hunter) { w.hunter.rise = seg(t, T.hunter, T.hunter + 0.5) * 0.3; w.hunter.p.smile = 0.45; w.hunter.p.eyes = 0.45; }
    w.signs.push({ tex: glyphTex("!", "#ff2a2a"), at: add(HUNT, [0.3, 1.75, 0]), s: 0.4, o: pop(t, T.hunter + 0.4, T.tied) });
    w.tied = seg(t, T.tied, T.tied + 0.4) * (0.6 + 0.4 * Math.sin(t * 9));
    w.grapeSway = 0.1 * Math.sin(t * 3) * seg(t, T.tied, T.tied + 0.5);
  } else {
    f.p.headPitch = -0.2;
    // ---------- the three hungry cubs behind her, ready for the next jump
    w.cubs.forEach((c, k) => { c.p.headPitch = -0.45; c.p.mouth = 0.2 + 0.1 * Math.sin(t * 6 + k); c.p.brow = 0.5; c.p.ears = -0.2; c.p.tail = 0.6 * Math.sin(t * 8 + k);
      if (t >= T.ready) { c.p.lie = 0.35 + 0.05 * Math.sin(t * 9 + k); c.p.eyes = 1.1; c.p.brow = 0; } });
    if (t < T.unche) { f.p.headYaw = lerp(0, 1.1, seg(t, T.cubs + 0.3, T.cubs + 0.9)); f.p.brow = 0.5; }
    // imagined 1: "unche hain" -> the cubs leap straight into the noose
    if (t >= T.unche && t < T.jaal) {
      f.p.headYaw = 1.1; f.p.eyes = 1.15; f.p.brow = 0.9;
      const k = seg(t, T.unche + 0.3, T.unche + 1.0); const c = w.cubs[1];
      c.pos = add(lerp3(CUB0[1], [0.18, 0, 0.1], k), [0, Math.sin(PI * Math.min(k, 0.999) * 0.75) * 1.0, 0]); c.pitch = -0.5 * (k > 0 && k < 1 ? 1 : 0); c.p.lie = 0; c.p.mouth = 0.6;
      w.nooseGlow = 0.8 + 0.2 * Math.sin(t * 12);
      w.signs.push({ tex: glyphTex("X", "#ff2a2a"), at: add(NZ, [0, 0.05, 0.25]), s: 0.6, o: pop(t, T.unche + 1.1, T.jaal) });
    }
    // imagined 2: "jaal hai" -> the curious cubs trot off to look at it, and the hunter is waiting
    if (t >= T.jaal && t < T.isliye) {
      f.p.headYaw = 0.9; f.p.eyes = 1.15; f.p.brow = 0.9;
      w.cubs.forEach((c, k) => { const kk = seg(t, T.jaal + 0.2 + k * 0.15, T.jaal + 2.2 + k * 0.15); const to: V = [HUNT[0] - 0.35 + k * 0.35, 0, -1.05]; const mid: V = [0.9 + k * 0.25, 0, 0.9];
        c.pos = kk < 0.5 ? lerp3(CUB0[k], mid, kk * 2) : lerp3(mid, to, (kk - 0.5) * 2); c.yaw = kk < 0.5 ? yawTo(CUB0[k], mid) : yawTo(mid, to); c.p.walk = kk > 0 && kk < 1 ? 1 : 0; c.p.phase = t * 14 + k; c.p.lie = 0; c.p.headPitch = 0; c.p.eyes = 1.1; c.p.ears = -0.3; });
      w.hunter.rise = seg(t, 29.0, 29.5) * 0.75; w.hunter.p.armL = [-2.6, -0.4]; w.hunter.p.armR = [-2.6, 0.4]; w.hunter.p.elbowL = w.hunter.p.elbowR = -0.5; w.hunter.p.smile = 0.7; w.hunter.p.mouth = 0.4; w.hunter.p.eyes = 0.5;
      w.signs.push({ tex: glyphTex("!", "#ff2a2a"), at: add(HUNT, [0, 2.4, 0.3]), s: 0.6, o: pop(t, 29.3, T.isliye) });
    }
    // back to now: she turns to the cubs with a sour face — "angoor khatte hain"
    if (t >= T.isliye) {
      f.yaw = lerp(PI, 0, seg(t, T.isliye, T.isliye + 0.6)); f.p.headYaw = 0; sour(f.p, seg(t, T.isliye + 0.5, T.isliye + 1.0)); f.p.headPitch = 0.1;
      if (t >= T.khatte2) { f.p.mouth = 0.45; f.p.headYaw = 0.3 * Math.sin(t * 8) * (1 - seg(t, T.khatte2 + 0.6, T.dhaal)); }
      w.cubs.forEach((c, k) => { c.p.lie = lerp(0.35, 0, seg(t, T.isliye, T.isliye + 0.5)); c.p.headPitch = 0;
        if (t >= T.khatte2) { const turn = seg(t, T.khatte2 + 0.15 + k * 0.1, T.khatte2 + 0.6 + k * 0.1); c.yaw = lerp(PI, (k - 1) * 0.6, turn * 0.5); c.p.eyes = 0.35; c.p.brow = 0.6; c.p.ears = 0.5; c.p.headYaw = (k - 1) * 0.5 * turn; } });
      w.signs.push({ tex: wordTex("खट्टे!", "#9be04a"), at: add(foxHead(f), [0, 0.45, 0]), s: 0.62, o: pop(t, T.khatte2, T.dhaal + 0.3) });
      if (t >= T.dhaal) {
        const k = seg(t, T.dhaal, T.dhaal + 1.0); f.pos = lerp3(F0, [0, 0, 1.62], k); f.p.walk = k > 0 && k < 1 ? 0.8 : 0; f.p.phase = t * 11;
        f.p.eyes = lerp(f.p.eyes, 0.6, k); f.p.brow = lerp(0.7, 0.2, k); f.p.headPitch = 0.3 * k; f.p.ears = 0;
        w.cubs.forEach((c, k2) => { c.yaw = lerp(c.yaw, PI + (k2 - 1) * 0.4, k); c.p.eyes = lerp(0.35, 0.7, k); c.p.headYaw = 0; c.p.tail = 0.7 * Math.sin(t * 7 + k2); });
        w.heart = seg(t, T.dhaalSign, T.dhaalSign + 0.3) * (1 - seg(t, T.morning - 0.2, T.morning));
        w.signs.push({ tex: shieldTex(), at: add(f.pos, [0, 1.15, 0.2]), s: 0.75, o: pop(t, T.dhaalSign, T.morning) });
      }
    }
  }
  // ---------- next morning: the laughing monkey hangs in that same noose
  if (t >= T.morning) {
    f.show = false; w.cubs.forEach((c) => (c.show = false));
    const m = w.mon; m.hang = 1; m.pos = [NZ[0], 1.22, NZ[2]]; m.yaw = 0.2 * Math.sin(t * 1.4);
    const fl = Math.sin(t * 9); m.p.armL = [-2.6 + 0.5 * fl, 0.6]; m.p.armR = [-2.6 - 0.5 * fl, -0.6]; m.p.elbowL = m.p.elbowR = -0.4; m.p.mouth = 0.7 + 0.2 * fl; m.p.grin = 0; m.p.eyes = 1.15; m.p.brow = 0.9; m.p.tear = 1; m.p.tail = 0.8 * fl;
    w.nooseOnMonkey = true; w.nooseGlow = 0;
    if (t >= T.trapped && t < T.yaad) { const k = seg(t, T.trapped, T.yaad + 0.5); w.hunter.walk = lerp3(HUNT, [0.55, 0, -0.9], k); w.hunter.rise = 1; w.hunter.p.walk = 1; w.hunter.p.phase = t * 7; w.hunter.p.armL = [0, 0.1]; w.hunter.p.armR = [0, -0.1]; w.hunter.p.elbowL = w.hunter.p.elbowR = -0.2; w.hunter.p.smile = 0.8; }
  }
  // ---------- the jungle remembers only the sour grapes (sepia), nobody sees the trap
  if (t >= T.yaad && t < T.moral) {
    w.mocks.show = t < T.phanda; f.show = t < T.phanda; w.cubs.forEach((c) => (c.show = t < T.phanda)); w.hunter.show = false;
    const k = seg(t, T.yaad, T.phanda); f.pos = [lerp(0, 0.12, k), 0, lerp(1.4, 3.0, k)]; f.yaw = 0.05; f.p = fRest(); f.p.walk = 1; f.p.phase = t * 10; f.p.headPitch = 0.1; f.p.eyes = 0.8;
    w.cubs.forEach((c, j) => { c.pos = add(f.pos, rotY([(j - 1) * 0.32, 0, -0.7 - Math.abs(j - 1) * 0.15], 0.18)); c.yaw = 0.18; c.p.walk = 1; c.p.phase = t * 14 + j; c.p.lie = 0; c.p.headPitch = 0; });
    w.signs.push({ tex: wordTex("खट्टे!", "#9be04a"), at: add(f.pos, [0, 1.15, 0]), s: 0.8, o: pop(t, T.yaad + 0.3, T.phanda) });
    if (t >= T.phanda) { w.nooseOnMonkey = false; w.mon.show = false; w.nooseGlow = 0.75 + 0.25 * Math.sin(t * 9); w.grapeSway = 0.06 * Math.sin(t * 2); }
  }
  // ---------- moral: the mother and her three cubs walk home in the sunset
  if (t >= T.moral) {
    w.mon.show = false; w.nooseOnMonkey = false; w.hunter.show = false; w.mocks.show = false; f.show = true;
    const k = (t - T.moral) / (END - T.moral); const P: V = [lerp(-0.4, -1.6, k), 0, lerp(2.0, 5.2, k)];
    f.pos = P; f.yaw = yawTo([-0.4, 0, 2.0], [-1.6, 0, 5.2]); f.p = fRest(); f.p.walk = 0.8; f.p.phase = t * 9; f.p.headPitch = 0; f.p.eyes = 0.9; f.p.tail = 0.3;
    if (t > T.wajah + 1.3) { f.p.headYaw = -0.9 * seg(t, T.wajah + 1.3, T.wajah + 1.9); }
    w.cubs.forEach((c, j) => { c.show = true; c.pos = add(P, rotY([(j - 1) * 0.3, 0, -0.65 - Math.abs(j - 1) * 0.18 + 0.05 * Math.sin(t * 4 + j)], f.yaw)); c.yaw = f.yaw; c.p.walk = 1; c.p.phase = t * 13 + j * 1.3; c.p.lie = 0; c.p.headPitch = -0.15; c.p.eyes = 0.95; c.p.tail = 0.6 * Math.sin(t * 6 + j); });
    w.heart = 0;
  }
  return w;
}

// ------------------------------------------------------------------ cameras
const C = (pos: V, target: V, fov = 40, roll = 0, k = 1.9): Cam => ({ pos: add(target, [(pos[0] - target[0]) * k, (pos[1] - target[1]) * k, (pos[2] - target[2]) * k]), target, fov, roll });
function camAt(t: number, w: World): Cam {
  const f = w.fox, fh = foxHead(f);
  const tc = t < T.rewind ? t : t < T.truth ? T.rewind - (t - T.rewind) * 12.6 : -1;
  if (tc >= 0) {
    if (tc < T.j3) return C([2.4, 0.85, 1.5 - tc * 0.1], [0, 0.85, 0.55], 40);
    if (tc < T.turn) return C([1.1, 0.35, 1.9], [0, 0.85, 0.75], 44, -0.04, 1.5);
    if (tc < T.mLaugh) { const d = lerp(1.3, 1.0, seg(tc, T.turn, T.mLaugh)); return C(add(fh, [0.25, 0.08, d]), add(fh, [0, 0.05, 0]), 38); }
    if (tc < T.jo) { const mh = add(MON0, [0, 0.45, 0]); return C(add(mh, [0.85 - (tc - T.mLaugh) * 0.08, 0.05, 1.15]), mh, 38, 0.04); }
    if (tc < T.jungle) return C([1.0, 0.8, 3.6], [-0.35, 1.0, 0.7], 44);
    return C([0.3, 2.0 + (tc - T.jungle) * 0.1, 5.0], [0.05, 0.45, 1.9], 46, 0, 1.35);
  }
  if (t < T.replay) return C(add(fh, [0.9, 0.1, 0.55]), add(fh, [0, 0.12, -0.25]), 38);
  if (t < T.noose) { const k = seg(t, T.replay, T.noose); return C([lerp(1.3, 0.6, k), lerp(0.9, 1.35, k), lerp(1.7, 1.2, k)], [0.05, lerp(0.95, 1.25, k), lerp(0.4, 0.1, k)], 40); }
  if (t < T.hunter) return C([0.78, 1.34, 0.42], [0.2, 1.2, -0.2], 38, 0, 1.4);
  if (t < T.tied) return C([0.6, 1.75, -0.6], [HUNT[0], 1.35, HUNT[2]], 38, 0, 1.0);
  if (t < T.cubs) { const k = seg(t, T.tied, T.cubs - 0.3); return C([lerp(0.4, 1.4, k), lerp(1.38, 1.2, k), lerp(0.55, 1.6, k)], [0.08, lerp(1.28, 1.0, k), -0.05], lerp(30, 42, k)); }
  if (t < T.ready) return C([1.3, 0.7, 1.15], [0, 0.35, 1.6], 42, 0, 1.6);
  if (t < T.unche) return C([1.25, 0.35, 2.5], [0, 0.2, 2.1], 40, 0, 1.6);
  if (t < T.jaal) return C([2.6, 0.95, 1.6], [0, 0.85, 1.0], 44);
  if (t < T.isliye) return C([0.6, 0.5, 2.6], [0.3, 0.55, -1.4], 42);
  if (t < T.khatte2) return C(add(fh, [0.15, 0.02, 1.0]), add(fh, [0, 0.0, 0]), 38);
  if (t < T.dhaal) return C([1.3, 0.7, 3.4], [0, 0.35, 1.8], 40, 0, 1.25);
  if (t < T.morning) { const k = seg(t, T.dhaal, T.morning); return C([lerp(1.5, 1.0, k), 0.85, lerp(3.6, 3.1, k)], [0, 0.5, 1.75], 38, 0, 1.3); }
  if (t < 36.78) return C([1.1, 1.0, 1.3], [0.2, 0.95, -0.2], 40, 0, 2.4);
  if (t < T.trapped) return C([0.62, 0.85, 0.55], [0.24, 0.85, -0.22], 38, 0.05, 2.3);
  if (t < T.yaad) return C([1.8, 1.1, 1.9], [0.25, 0.9, -0.9], 44, 0, 1.4);
  if (t < T.phanda) return C([0.3, 2.0, 5.0], [0.05, 0.45, 1.9], 46, 0, 1.35);
  if (t < T.moral) return C([0.78, 1.34, 0.42], [0.2, 1.2, -0.2], 38, 0, 1.4);
  const k = seg(t, T.moral, END); return C([lerp(1.0, 1.9, k), lerp(0.55, 1.7, k), lerp(4.6, 7.4, k)], add(f.pos, [0, 0.35, -0.3]), 40, 0, 1.2);
}

// ------------------------------------------------------------------ rendering
const FoxM: React.FC<{ a: FoxA; cub?: boolean }> = ({ a, cub }) => !a.show ? null : (
  <>
    <group position={a.pos} rotation={[0, a.yaw, 0]} scale={a.s}>
      <group position={[0, 0.4, 0]} rotation={[a.pitch, 0, 0]}><group position={[0, -0.4, 0]}><Fox p={a.p} {...(cub ? CUB : FOX)} /></group></group>
    </group>
    <Blob at={[a.pos[0], 0, a.pos[2]]} sx={0.42 * a.s} sz={0.8 * a.s} yaw={a.yaw} o={a.pos[1] > 0.15 ? 0.25 : 0.55} />
  </>
);
const Scene: React.FC<{ t: number }> = ({ t }) => {
  const w = story(t);
  const cam = camAt(t, w);
  const m = w.mon;
  const hp = w.hunter;
  return (
    <>
      <CameraRig cam={cam} />
      <OutdoorLight name={lightAt(t)} />
      <Forest />
      <Grapes at={GB} sway={w.grapeSway} tied={w.tied} />
      {w.nooseOnMonkey ? <Noose at={[NZ[0], 1.3, NZ[2]]} glow={0} top={BRANCH_Y(NZ[0])} r={0.09} flat /> : <Noose at={NZ} glow={w.nooseGlow} top={BRANCH_Y(NZ[0])} />}
      <FoxM a={w.fox} />
      {w.cubs.map((c, k) => <FoxM key={k} a={c} cub />)}
      {m.show ? <group position={m.pos} rotation={[m.hang ? PI : 0, (m.hang ? PI : 0) + m.yaw, 0]} scale={1.3}><Monkey look={LANGUR} p={m.p} /></group> : null}
      {hp.show ? <group position={[hp.walk[0], lerp(-0.45, 0, hp.rise), hp.walk[2]]} rotation={[0, hp.rise >= 1 ? yawTo(HUNT, [0.55, 0, -0.9]) : 0, 0]}><Human look={HUNTER} p={hp.p} /></group> : null}
      {w.mocks.show ? <>
        <group position={BEAR0} rotation={[0, yawTo(BEAR0, w.fox.pos), 0]} scale={0.9}><Bear p={w.mocks.bear} fur="#3a2a20" hi="#4a3828" /></group>
        <Blob at={BEAR0} sx={1.0} sz={1.4} />
        <group position={CRANE0} rotation={[0, yawTo(CRANE0, w.fox.pos), 0]}><Crane p={w.mocks.crane} /></group>
        {MOCK_M.map((p, k) => <group key={k} position={p} rotation={[0, yawTo(p, w.fox.pos), 0]} scale={1.25}><Monkey look={MOCKM} p={w.mocks.monks[k]} /></group>)}
      </> : null}
      {w.heart > 0.01 ? <group position={add(w.fox.pos, [0.42, 0.95 + 0.04 * Math.sin(t * 5), 0.2])} scale={0.3 * w.heart * (1 + 0.08 * Math.sin(t * 9))}><Heart glow={0.7} /></group> : null}
      {w.signs.map((s, i) => <Sign key={i} {...s} />)}
    </>
  );
};

const CUTS = [T.j3, T.turn, T.mLaugh, T.jo, T.jungle, T.noose, T.hunter, T.tied, T.cubs, T.ready, T.jaal, T.khatte2, T.dhaal, 36.78, T.trapped, T.yaad, T.phanda];
const shakeAt = (t: number) => Math.max(0, ...[T.noose, T.hunter, 26.9, 29.2].map((x) => 1 - Math.abs(t - x) / 0.22));

export const Angoor: React.FC = () => {
  const frame = useCurrentFrame(); const t = frame / FPS; const grade = gradeAt(t);
  const rewind = t >= T.rewind && t < T.truth; const shake = shakeAt(t);
  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <AbsoluteFill style={{ filter: gradeFilter(grade, frame), transform: layerTransform(frame, grade, rewind, shake) }}>
        <ThreeCanvas width={1080 * RES} height={1920 * RES} camera={{ fov: 40, position: [0, 2, 6] }}><Scene t={t} /></ThreeCanvas>
      </AbsoluteFill>
      <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 1920, transform: `scale(${RES})`, transformOrigin: "0 0" }}>
        <Overlay t={t} frame={frame} subs={SUBS} grade={grade} cuts={CUTS} flashes={[T.truth, T.noose, T.dhaalSign]} blackDips={[T.unche, T.isliye, T.morning, T.moral]} end={END} rewind={rewind} shake={shake * 0.4} />
        <div style={{ position: "absolute", top: 96, right: 54, fontFamily: "'Poppins', 'Noto Sans', sans-serif", fontWeight: 800, fontSize: 34, color: "rgba(255,255,255,0.88)", textShadow: "0 2px 10px rgba(0,0,0,0.7)", letterSpacing: 0.5 }}>@anshul_rathaur47</div>
      </div>
    </AbsoluteFill>
  );
};
