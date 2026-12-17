import * as THREE from "three";
import { useMemo } from "react";
import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { HLook, HPose, Human, hRest, seg, clamp, lerp, canvasTex, mudTex, plainMat, useGrass, useLeaves, nightSkyMat } from "./Real";
import { Cam, CameraRig, Grade, OutdoorLight, Overlay, Sub, V, add, faceCam, gradeFilter, headOf, layerTransform, lerp3, rotY, yawTo, Tree, Blob } from "./Stage";
import { Heart } from "./Croc";

// "Nobita ka future kisi gadget se nahi, uske dil ne badla" — twist story. Our own original character designs
// (glasses boy, white-teal robot friend, bride, bully, father), not copies of the cartoon. 2K (1440x2560).
export const DURATION = 1656;
const FPS = 30;
const END = DURATION / FPS;
const PI = Math.PI;
const RES = 4 / 3;

const SUBS: Sub[] = [
  [0.0, 2.6, "नोबिता याद है? हर टेस्ट में ज़ीरो लाने वाला"],
  [2.62, 6.02, "पर कभी सोचा, फ्यूचर में शिज़ुका ने नोबिता को ही क्यों चुना?"],
  [6.02, 8.92, "जबकि असली फ्यूचर में, शिज़ुका उसकी थी ही नहीं"],
  [8.95, 11.72, "शादी जायको से हुई थी, बिज़नेस बर्बाद हुआ था"],
  [11.75, 14.76, "और क़र्ज़ पहुँच गया उसके पोते के पोते, सेवाशी तक"],
  [14.78, 16.82, "तो सेवाशी ने डोरेमोन को भेजा"],
  [16.84, 19.72, "पर गैजेट्स के बाद भी, नोबिता हारता रहा"],
  [19.76, 23.6, "फिर एक रात डोरेमोन ने कहा, मुझे वापस फ्यूचर जाना होगा"],
  [23.8, 26.1, "जो लड़का एक टेस्ट नहीं जीत पाता था"],
  [26.2, 29.72, "वो उसी रात, बिना गैजेट के, जियान से अकेले लड़ गया"],
  [29.76, 31.72, "हर बार गिरा, फिर उठा"],
  [31.8, 33.52, "हर बार गिरा, फिर उठा"],
  [33.54, 35.62, "आख़िर जियान ने हार मान ली"],
  [35.7, 38.45, "ज़ख़्मी नोबिता बोला, \"मैं जीत गया डोरेमोन\""],
  [38.5, 40.45, "\"अब तुम बिना फ़िक्र के जा सकते हो\""],
  [40.55, 44.42, "सालों बाद, शादी से पहले, शिज़ुका के पापा ने जवाब दिया"],
  [44.55, 46.86, "\"वो लड़का दूसरों की ख़ुशी में ख़ुश होता है\""],
  [46.88, 48.75, "\"और दूसरों के दुख में दुखी\""],
  [48.9, 51.95, "नोबिता का फ्यूचर किसी गैजेट से नहीं बदला"],
  [52.0, 55.0, "उसके दिल ने बदला"],
];

const T = {
  zero: 1.76, wed: 2.62, garland: 3.7, heart: 4.6, why: 5.5, rewind: 6.02, truth: 6.55, walk: 6.9, nahi: 8.5,
  jai: 8.98, biz: 10.38, head: 10.9, karz: 11.78, sewa: 13.9, bheja: 14.78, portal: 15.0, jump: 15.95,
  gadg: 16.84, shove0: 18.05, fall0: 18.25, raat: 19.78, robo: 21.9, jaana: 22.92, jo: 23.6, test: 24.74, fist: 25.4,
  usi: 26.26, gian: 27.92, charge: 28.6, round1: 29.8, shove1: 30.15, fall1: 30.35, up1: 30.95, round2: 31.8, shove2: 32.12, fall2: 32.3, up2: 32.9,
  aakhir: 33.54, haar: 34.68, zakhmi: 35.7, jeet: 37.4, ab: 38.5, hug: 39.2, saal: 40.55, papa: 43.2, khushi: 45.74, shizu: 46.8, dukh: 47.84,
  future: 48.9, gadget: 50.6, dilCam: 51.9, dil: 52.56, out: 53.7,
};

// ------------------------------------------------------------------ grades and light
const gradeAt = (t: number): Grade => t < T.truth ? "sepia" : t < T.raat ? "normal" : t < T.usi ? "night" : t < T.zakhmi ? "slowmo" : t < T.saal ? "memory" : "golden";
type SetId = "class" | "garden" | "future" | "park";
const setAt = (t: number): SetId => t < T.wed ? "class" : t < T.karz ? "garden" : t < T.gadg ? "future" : t < T.saal ? "park" : "garden";
const lightAt = (t: number) => t < T.truth ? "noon" : t < T.karz ? "gloom" : t < T.gadg ? "inside" : t < T.raat ? "day" : t < T.saal ? "night" : t < T.future ? "golden" : "sunset";

// ------------------------------------------------------------------ cast (our own designs, new looks for this reel)
type Cast = { look: HLook; scale: [number, number, number] };
const NOBI: Cast = { look: { skin: "#e6b892", hair: "#15110e", hairStyle: "kid", glasses: "#1c1c22", top: "#2a9d8f", topStyle: "shirt", bottom: "#e9e1cf", bottomStyle: "shorts", chappal: "plain" }, scale: [0.7, 0.7, 0.7] };
const NOBI_HURT: Cast = { look: { ...NOBI.look, worn: 1 }, scale: NOBI.scale };
const GROOM: Cast = { look: { skin: "#e2b48e", hair: "#15110e", hairStyle: "short", glasses: "#1c1c22", top: "#f2e2b4", topStyle: "kurta", bottom: "#f6efe0", bottomStyle: "pants", turban: "#d89a1a", chappal: "plain" }, scale: [1, 1, 1] };
const BRIDE: Cast = { look: { skin: "#f0c8a6", hair: "#2a1610", hairStyle: "bun", top: "#b8102a", topStyle: "blouse", bottom: "#c8142e", bottomStyle: "saree", pallu: "#e8b830", bindi: true, lip: "#b8404a" }, scale: [0.95, 0.95, 0.95] };
const SHIZU_EVE: Cast = { look: { skin: "#f0c8a6", hair: "#2a1610", hairStyle: "bob", top: "#f4e6f0", topStyle: "blouse", bottom: "#7a5ab8", bottomStyle: "saree", pallu: "#c8a8e8", bindi: true, lip: "#b8404a" }, scale: [0.95, 0.95, 0.95] };
const JAI: Cast = { look: { skin: "#c48a66", hair: "#1a0e08", hairStyle: "bun", top: "#7a2a8a", topStyle: "blouse", bottom: "#e8701a", bottomStyle: "saree", pallu: "#7a2a8a", bindi: true, lip: "#9a3a40" }, scale: [1.18, 0.96, 1.18] };
const SEWA: Cast = { look: { skin: "#ecbe9a", hair: "#3a2414", hairStyle: "kid", top: "#cfd6e2", topStyle: "shirt", bottom: "#33415e", bottomStyle: "pants", chappal: "plain" }, scale: [0.62, 0.62, 0.62] };
const GIAN: Cast = { look: { skin: "#b07c58", hair: "#120c08", hairStyle: "kid", top: "#6a3a9a", topStyle: "shirt", bottom: "#3a3a40", bottomStyle: "shorts", vest: "#2a2a30", chappal: "plain" }, scale: [0.95, 0.84, 0.95] };
const PAPA: Cast = { look: { skin: "#e0b090", hair: "#a8a29a", hairStyle: "short", glasses: "#4a3020", moustache: "#8a847c", top: "#ece4d2", topStyle: "kurta", bottom: "#ece4d2", bottomStyle: "pants", vest: "#7a5230", chappal: "plain" }, scale: [1.02, 1, 1.02] };
const KIDS: Cast[] = [
  { look: { skin: "#c08a60", hair: "#1a100a", hairStyle: "kid", top: "#d8a030", topStyle: "shirt", bottom: "#4a5a8a", bottomStyle: "shorts" }, scale: [0.68, 0.68, 0.68] },
  { look: { skin: "#d8a47a", hair: "#2a1a10", hairStyle: "kidgirl", top: "#e05a8a", topStyle: "frock", bottom: "#e05a8a", bottomStyle: "shorts" }, scale: [0.66, 0.66, 0.66] },
  { look: { skin: "#a8744a", hair: "#120a06", hairStyle: "kid", top: "#4a8ad0", topStyle: "shirt", bottom: "#5a4a3a", bottomStyle: "shorts" }, scale: [0.69, 0.69, 0.69] },
];

// ------------------------------------------------------------------ poses
const breathe = (p: HPose, t: number, k = 0) => { p.spine += 0.025 * Math.sin(t * 2 + k); p.headYaw += 0.05 * Math.sin(t * 0.7 + k); p.eyes = (t * 0.37 + k * 0.13) % 1 < 0.04 ? 0.1 : p.eyes; };
const laugh = (p: HPose, t: number, k = 0) => { const w = Math.sin(t * 13 + k); p.smile = 1; p.mouth = 0.55 + 0.25 * w; p.eyes = 0.25; p.spine = 0.12 + 0.08 * w; p.headPitch = -0.12 + 0.1 * w; };
const point = (p: HPose) => { p.armR = [-1.45, 0.05]; p.elbowR = -0.1; };
const hips = (p: HPose) => { p.armL = [0.15, -0.55]; p.armR = [0.15, 0.55]; p.elbowL = p.elbowR = -1.9; };
const angry = (p: HPose, k = 1) => { p.anger = 0.9 * k; p.brow = -0.3 * k; p.smile = -0.5 * k; p.eyes = 0.8; };
const sad = (p: HPose, k = 1) => { p.brow = 0.7 * k; p.smile = -0.6 * k; p.eyes = 0.72; p.headPitch = 0.22 * k; p.anger = 0; };
const talk = (p: HPose, t: number, k = 1) => { p.mouth = k * (0.15 + 0.3 * Math.abs(Math.sin(t * 13)) * (0.6 + 0.4 * Math.sin(t * 3.1))); };
const holdPaper = (p: HPose) => { p.armL = [-1.0, -0.12]; p.armR = [-1.0, 0.12]; p.elbowL = p.elbowR = -0.95; };
const headHold = (p: HPose) => { p.armL = [-2.75, -0.45]; p.armR = [-2.75, 0.45]; p.elbowL = p.elbowR = -1.7; };
const shove = (p: HPose, k: number) => { p.armL = [-1.45 * k, -0.15]; p.armR = [-1.45 * k, 0.15]; p.elbowL = p.elbowR = lerp(-1.6, -0.15, k); };
const guard = (p: HPose) => { p.armL = [-1.0, -0.25]; p.armR = [-1.0, 0.25]; p.elbowL = p.elbowR = -1.9; };
const fistUp = (p: HPose, k = 1) => { p.armR = [lerp(0, -2.6, k), 0.2]; p.elbowR = lerp(-0.2, -0.5, k); };
const wipe = (p: HPose) => { p.armR = [-0.85, 0.12]; p.elbowR = -2.45; p.eyes = 0.3; };
const handsUp = (p: HPose) => { p.armL = [-2.4, -0.5]; p.armR = [-2.4, 0.5]; p.elbowL = p.elbowR = -0.9; };
const walkP = (p: HPose, t: number, sp = 9, amt = 1) => { p.walk = amt; p.phase = t * sp; };

// ------------------------------------------------------------------ robot friend (our own design: pearl-white + teal, visor face with LED eyes)
type RPose = { bob: number; armL: [number, number]; armR: [number, number]; headYaw: number; headPitch: number; eyes: number; mood: number; tear: number; walk: number; phase: number; glow: number };
const rRest = (): RPose => ({ bob: 0, armL: [0, -0.22], armR: [0, 0.22], headYaw: 0, headPitch: 0, eyes: 1, mood: 0.6, tear: 0, walk: 0, phase: 0, glow: 0.8 });
type RA = { pos: V; yaw: number; p: RPose; s: number; show?: boolean; spin?: number };
const RHEAD = 0.78; // head centre height at s = 1
const Robo: React.FC<{ p: RPose; t: number }> = ({ p, t }) => {
  const white = plainMat("#f4f6f8", 0.3, 0.05), teal = plainMat("#16b3ad", 0.35, 0.25), dark = plainMat("#0b1220", 0.12, 0.5);
  const sw = p.walk * Math.sin(p.phase);
  const y0 = 0.1 + p.bob + p.walk * 0.03 * Math.abs(Math.sin(p.phase));
  const eye = (s: number) => {
    const happy = p.mood > 0.75, sadE = p.mood < 0.25;
    const col = p.mood < 0.25 ? "#7ab8ff" : "#5ff4ff";
    if (happy) return <mesh key={s} position={[s * 0.062, 0.012, 0.211]} rotation={[0, 0, 0]}><torusGeometry args={[0.026, 0.008, 8, 18, PI]} /><meshBasicMaterial color={col} /></mesh>;
    return <mesh key={s} position={[s * 0.062, sadE ? 0.0 : 0.008, 0.212]} rotation={[0, 0, sadE ? -s * 0.4 : 0]} scale={[0.024, 0.036 * Math.max(0.08, p.eyes) * (sadE ? 0.62 : 1), 0.004]}><sphereGeometry args={[1, 16, 12]} /><meshBasicMaterial color={col} /></mesh>;
  };
  const arm = (side: number, a: [number, number]) => (
    <group key={side} position={[side * 0.235, 0.4, 0]} rotation={[a[0], 0, -a[1]]}>
      <mesh position={[0, -0.09, 0]} material={white} scale={[0.05, 0.1, 0.05]}><sphereGeometry args={[1, 14, 10]} /></mesh>
      <mesh position={[0, -0.2, 0]} material={teal} scale={0.055}><sphereGeometry args={[1, 14, 10]} /></mesh>
    </group>
  );
  return (
    <group>
      {[-1, 1].map((s) => <mesh key={s} position={[s * 0.095, 0.045, 0.02 + s * sw * 0.07]} material={teal} scale={[0.075, 0.045, 0.105]}><sphereGeometry args={[1, 16, 12]} /></mesh>)}
      {[-1, 1].map((s) => <mesh key={"l" + s} position={[s * 0.095, 0.1, 0.0 + s * sw * 0.05]} material={white}><cylinderGeometry args={[0.045, 0.05, 0.12, 12]} /></mesh>)}
      <group position={[0, y0, 0]}>
        <mesh position={[0, 0.27, 0]} material={white} scale={[0.25, 0.27, 0.23]}><sphereGeometry args={[1, 32, 24]} /></mesh>
        <mesh position={[0, 0.25, 0.212]} rotation={[PI / 2 - 0.12, 0, 0]}><cylinderGeometry args={[0.105, 0.105, 0.02, 32]} /><meshStandardMaterial color="#0e5f5c" emissive="#22e0d8" emissiveIntensity={p.glow} roughness={0.3} /></mesh>
        <mesh position={[0, 0.25, 0.224]} rotation={[PI / 2 - 0.12, 0, 0]}><torusGeometry args={[0.105, 0.012, 8, 32]} /><meshStandardMaterial color="#16b3ad" metalness={0.4} roughness={0.3} /></mesh>
        <mesh position={[0, 0.52, 0]} rotation={[PI / 2, 0, 0]} material={teal}><torusGeometry args={[0.13, 0.025, 10, 28]} /></mesh>
        {arm(1, p.armL)}{arm(-1, p.armR)}
        <group position={[0, RHEAD - 0.1, 0]} rotation={[p.headPitch, p.headYaw, 0]}>
          <mesh material={white} scale={[0.215, 0.195, 0.205]}><sphereGeometry args={[1, 32, 24]} /></mesh>
          <mesh position={[0, -0.005, 0.13]} material={dark} scale={[0.165, 0.112, 0.082]}><sphereGeometry args={[1, 28, 20]} /></mesh>
          {eye(1)}{eye(-1)}
          <mesh position={[0, -0.05, 0.205]} rotation={[0, 0, p.mood < 0.4 ? 0 : PI]}><torusGeometry args={[0.022, 0.005, 6, 14, PI]} /><meshBasicMaterial color={p.mood < 0.25 ? "#7ab8ff" : "#5ff4ff"} /></mesh>
          {[-1, 1].map((s) => <mesh key={"e" + s} position={[s * 0.205, 0, 0]} rotation={[0, 0, PI / 2]} material={teal}><cylinderGeometry args={[0.055, 0.055, 0.05, 20]} /></mesh>)}
          <mesh position={[0, 0.22, 0]} material={white}><cylinderGeometry args={[0.008, 0.008, 0.08, 8]} /></mesh>
          <mesh position={[0, 0.27, 0]}><sphereGeometry args={[0.022, 12, 10]} /><meshStandardMaterial color="#ffd23a" emissive="#ffb000" emissiveIntensity={0.6 + 0.6 * Math.abs(Math.sin(t * 3))} /></mesh>
          {p.tear > 0.02 ? [-1, 1].map((s) => { const u = (t * 0.9 + (s > 0 ? 0.5 : 0)) % 1; const ty = -0.02 - u * 0.08; return <mesh key={"t" + s} position={[s * 0.07, ty, 0.142 + 0.082 * Math.sqrt(Math.max(0, 1 - ((ty + 0.005) / 0.112) ** 2))]} scale={0.02 * p.tear}><sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color="#aee8ff" emissive="#5ac8ff" emissiveIntensity={0.6} transparent opacity={0.9 * (1 - u * 0.5)} /></mesh>; }) : null}
        </group>
      </group>
    </group>
  );
};
const RoboActor: React.FC<{ a: RA; t: number }> = ({ a, t }) => a.show === false ? null : (
  <group position={a.pos} rotation={[0, a.yaw + (a.spin ?? 0), 0]} scale={a.s}>
    <Robo p={a.p} t={t} />
    <Blob at={[0, 0, 0]} sx={0.6} o={0.55} />
  </group>
);
const roboHead = (a: RA): V => add(a.pos, [0, (0.1 + RHEAD) * a.s, 0]);

// ------------------------------------------------------------------ humans
type HA = { c: Cast; pos: V; yaw: number; p: HPose; fall?: number; show?: boolean };
const Person: React.FC<{ a: HA }> = ({ a }) => {
  if (a.show === false) return null;
  const f = a.fall ?? 0;
  return (
    <group position={a.pos} rotation={[0, a.yaw, 0]}>
      <group position={[0, 0.07 * f, 0.1 * f * a.c.scale[1]]} rotation={[-f * 1.48, 0, 0]}>
        <group scale={a.c.scale}><Human look={a.c.look} p={a.p} /></group>
      </group>
      <Blob at={[0, 0, -0.6 * f * a.c.scale[1]]} sx={0.6 * a.c.scale[0] * (1 + f)} sz={0.6 * a.c.scale[0] * (1 + 2.2 * f)} o={0.5} />
    </group>
  );
};
const H = (a: HA): V => (a.fall ?? 0) > 0.5 ? add(a.pos, rotY([0, 0.16, -1.45 * a.c.scale[1]], a.yaw)) : headOf({ pos: a.pos, yaw: a.yaw, p: a.p, s: a.c.scale[1] });
const chestOf = (a: HA): V => add(a.pos, rotY([0, 1.18 * a.c.scale[1], 0.15 * a.c.scale[2]], a.yaw));

// ------------------------------------------------------------------ textures and signs
const glowTex = () => canvasTex("glowdot", 128, (x, n) => { x.clearRect(0, 0, n, n); const g = x.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.25, "rgba(255,255,255,0.55)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(0, 0, n, n); });
const glyphTex = (txt: string, col: string) => canvasTex("g" + txt + col, 256, (x, n) => { x.clearRect(0, 0, n, n); x.font = "900 190px sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.lineJoin = "round"; x.lineWidth = 20; x.strokeStyle = "#1a1008"; x.strokeText(txt, n / 2, n / 2 + 10); x.fillStyle = col; x.fillText(txt, n / 2, n / 2 + 10); });
const heartPath = (x: CanvasRenderingContext2D, n: number) => { x.beginPath(); x.moveTo(n / 2, n * 0.86); x.bezierCurveTo(n * 0.1, n * 0.58, n * 0.02, n * 0.3, n * 0.26, n * 0.18); x.bezierCurveTo(n * 0.4, n * 0.1, n * 0.5, n * 0.2, n / 2, n * 0.3); x.bezierCurveTo(n * 0.5, n * 0.2, n * 0.6, n * 0.1, n * 0.74, n * 0.18); x.bezierCurveTo(n * 0.98, n * 0.3, n * 0.9, n * 0.58, n / 2, n * 0.86); x.closePath(); };
const CRACK: [number, number][] = [[0.5, 0.3], [0.44, 0.42], [0.55, 0.52], [0.45, 0.64], [0.53, 0.74], [0.5, 0.86]];
const halfHeartTex = (side: number) => canvasTex("hh" + side, 256, (x, n) => {
  x.clearRect(0, 0, n, n); x.save(); x.beginPath(); x.moveTo(side < 0 ? 0 : n, 0); x.lineTo(n / 2, 0); CRACK.forEach(([a, b]) => x.lineTo(a * n, b * n)); x.lineTo(n / 2, n); x.lineTo(side < 0 ? 0 : n, n); x.closePath(); x.clip();
  heartPath(x, n); x.fillStyle = "#e0202a"; x.fill(); x.lineWidth = 12; x.strokeStyle = "#2a0808"; x.stroke();
  x.beginPath(); x.moveTo(CRACK[0][0] * n, CRACK[0][1] * n); CRACK.forEach(([a, b]) => x.lineTo(a * n, b * n)); x.lineWidth = 10; x.stroke(); x.restore();
});
const chartTex = () => canvasTex("chart", 256, (x, n) => {
  x.clearRect(0, 0, n, n); x.fillStyle = "#fbf6ea"; x.strokeStyle = "#1a1008"; x.lineWidth = 10; x.beginPath(); x.roundRect(14, 14, n - 28, n - 28, 26); x.fill(); x.stroke();
  x.strokeStyle = "#e01a1a"; x.lineWidth = 16; x.lineJoin = "round"; x.beginPath(); x.moveTo(40, 70); x.lineTo(95, 110); x.lineTo(125, 90); x.lineTo(205, 190); x.stroke();
  x.fillStyle = "#e01a1a"; x.beginPath(); x.moveTo(222, 212); x.lineTo(175, 200); x.lineTo(212, 165); x.closePath(); x.fill();
  x.font = "900 70px sans-serif"; x.fillStyle = "#1a1008"; x.fillText("₹", 50, 210);
});
const smileTex = () => canvasTex("smile", 256, (x, n) => { x.clearRect(0, 0, n, n); x.fillStyle = "#ffd23a"; x.strokeStyle = "#1a1008"; x.lineWidth = 12; x.beginPath(); x.arc(n / 2, n / 2, 100, 0, 7); x.fill(); x.stroke(); x.fillStyle = "#1a1008"; [-1, 1].forEach((s) => { x.beginPath(); x.ellipse(n / 2 + s * 36, 104, 12, 18, 0, 0, 7); x.fill(); }); x.lineWidth = 14; x.lineCap = "round"; x.beginPath(); x.arc(n / 2, 128, 56, 0.2 * PI, 0.8 * PI); x.stroke(); });
const dropTex = () => canvasTex("drop", 256, (x, n) => { x.clearRect(0, 0, n, n); x.fillStyle = "#5ab4ff"; x.strokeStyle = "#0a1a2a"; x.lineWidth = 12; x.beginPath(); x.moveTo(n / 2, 22); x.bezierCurveTo(n / 2 + 20, 80, n / 2 + 86, 130, n / 2 + 80, 170); x.arc(n / 2, 166, 80, 0.05 * PI, 0.95 * PI); x.bezierCurveTo(n / 2 - 86, 130, n / 2 - 20, 80, n / 2, 22); x.fill(); x.stroke(); x.fillStyle = "rgba(255,255,255,0.7)"; x.beginPath(); x.ellipse(n / 2 - 34, 160, 14, 26, 0.4, 0, 7); x.fill(); });
const paperTex = () => canvasTex("testpaper", 256, (x, n) => {
  x.fillStyle = "#fbf8f0"; x.fillRect(0, 0, n, n); x.strokeStyle = "rgba(60,90,160,0.45)"; x.lineWidth = 2;
  for (let y = 40; y < n; y += 18) { x.beginPath(); x.moveTo(16, y); x.lineTo(n - 16, y); x.stroke(); }
  x.strokeStyle = "rgba(20,20,40,0.6)"; x.lineWidth = 3; for (let y = 58; y < 240; y += 18) { x.beginPath(); x.moveTo(24, y - 4); x.lineTo(24 + 60 + ((y * 37) % 90), y - 4); x.stroke(); }
  x.strokeStyle = "#d81a1a"; x.lineWidth = 9; x.beginPath(); x.ellipse(170, 96, 56, 64, 0, 0, 7); x.stroke();
  x.font = "900 110px sans-serif"; x.fillStyle = "#d81a1a"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("0", 170, 100);
  x.font = "700 26px sans-serif"; x.fillText("/100", 196, 170);
});
const Sign: React.FC<{ tex: THREE.Texture; at: V; s: number; o?: number; rot?: number }> = ({ tex, at, s, o = 1, rot = 0 }) => o <= 0.01 || s <= 0.001 ? null : (
  <sprite position={at} scale={[s, s, 1]} renderOrder={8}><spriteMaterial map={tex} transparent opacity={o} depthTest={false} rotation={rot} /></sprite>
);
const pop = (t: number, a: number, d = 0.25) => { const k = clamp((t - a) / d); return k <= 0 ? 0 : k < 1 ? 1 + 0.25 * Math.sin(k * PI) - 0.25 * (1 - k) * 0 : 1; };
const Dust: React.FC<{ at: V; age: number }> = ({ at, age }) => age < 0 || age > 1.2 ? null : (
  <group position={at}>{Array.from({ length: 9 }, (_, k) => { const a = (k / 9) * PI * 2; const r = 0.15 + age * 0.7; return (
    <mesh key={k} position={[Math.cos(a) * r, 0.06 + age * 0.2, Math.sin(a) * r]} scale={0.09 + age * 0.2}><sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color="#b8a080" transparent opacity={0.45 * (1 - age / 1.2)} depthWrite={false} roughness={1} /></mesh>); })}</group>
);
const Paper: React.FC<{ a: HA }> = ({ a }) => (
  <mesh position={add(a.pos, rotY([0, 0.7, 0.28], a.yaw))} rotation={[-0.5, a.yaw, 0]}><planeGeometry args={[0.2, 0.26]} /><meshStandardMaterial map={paperTex()} side={THREE.DoubleSide} roughness={0.9} /></mesh>
);
const Garland: React.FC<{ at: V; s?: number; tilt?: number }> = ({ at, s = 1, tilt = 0.45 }) => (
  <group position={at} rotation={[tilt, 0, 0]} scale={s}>
    {Array.from({ length: 22 }, (_, k) => { const a = (k / 22) * PI * 2; return <mesh key={k} position={[Math.cos(a) * 0.16, 0, Math.sin(a) * 0.14]}><sphereGeometry args={[0.03, 10, 8]} /><meshStandardMaterial color={k % 3 === 0 ? "#e8361a" : "#ff9a10"} roughness={0.8} /></mesh>; })}
  </group>
);
const Orb: React.FC<{ at: V; t: number; k?: number; col?: string }> = ({ at, t, k = 1, col = "#5ff4ff" }) => k <= 0.01 ? null : (
  <group position={at} scale={k}>
    <mesh><icosahedronGeometry args={[0.055, 1]} /><meshStandardMaterial color={col} emissive={col} emissiveIntensity={1.2 * k} roughness={0.2} metalness={0.3} /></mesh>
    <mesh rotation={[t * 2, t * 3, 0]}><torusGeometry args={[0.085, 0.008, 8, 28]} /><meshStandardMaterial color="#ffd23a" emissive="#ffb000" emissiveIntensity={0.8} /></mesh>
    <sprite scale={[0.34, 0.34, 1]}><spriteMaterial map={glowTex()} color={col} transparent opacity={0.6 * k} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>
  </group>
);
const StrikeX: React.FC<{ at: V; k: number }> = ({ at, k }) => k <= 0.01 ? null : (
  <group position={at}>{[-0.75, 0.75].map((r, i) => <mesh key={i} rotation={[0, 0, r]} scale={[0.5 * k, 0.05, 0.03]}><boxGeometry /><meshStandardMaterial color="#e01818" emissive="#c00000" emissiveIntensity={0.9} /></mesh>)}</group>
);

// ------------------------------------------------------------------ sets
const planksTex = () => canvasTex("planks", 256, (x, n, r) => { for (let i = 0; i < 8; i++) { x.fillStyle = ["#9a6a40", "#8a5c36", "#a8784a"][i % 3]; x.fillRect(0, i * 32, n, 32); x.fillStyle = "rgba(40,24,12,0.35)"; x.fillRect(0, i * 32, n, 2); for (let j = 0; j < 30; j++) { x.fillStyle = `rgba(50,30,14,${0.05 + r() * 0.08})`; x.fillRect(r() * n, i * 32 + r() * 30, 20 + r() * 60, 1.5); } } }, [5, 5]);
const boardTex = () => canvasTex("board", 512, (x, n) => { x.fillStyle = "#1d3b2c"; x.fillRect(0, 0, n, n); x.strokeStyle = "rgba(240,240,230,0.85)"; x.fillStyle = "rgba(240,240,230,0.85)"; x.font = "700 64px sans-serif"; x.fillText("TEST", 40, 120); x.font = "500 44px sans-serif"; x.fillText("12 × 8 = ?", 40, 220); x.fillText("√144 = ?", 40, 300); x.fillText("x + 7 = 15", 260, 220); x.lineWidth = 4; x.beginPath(); x.moveTo(40, 140); x.lineTo(220, 140); x.stroke(); });
const Classroom: React.FC = () => {
  const floor = useMemo(() => new THREE.MeshStandardMaterial({ map: planksTex(), roughness: 0.8 }), []);
  const wall = plainMat("#e8dcc0", 0.95), side = plainMat("#dccfb2", 0.95), wood = plainMat("#8a5a34", 0.7), metal = plainMat("#5a6470", 0.5, 0.5);
  const desk = (at: V, k: number) => (
    <group key={k} position={at}>
      <mesh position={[0, 0.52, 0]} material={wood}><boxGeometry args={[0.7, 0.04, 0.45]} /></mesh>
      {[[-0.31, -0.19], [0.31, -0.19], [-0.31, 0.19], [0.31, 0.19]].map(([x, z], j) => <mesh key={j} position={[x, 0.26, z]} material={metal}><cylinderGeometry args={[0.015, 0.015, 0.52, 8]} /></mesh>)}
    </group>
  );
  return (
    <group>
      <mesh rotation={[-PI / 2, 0, 0]} material={floor}><planeGeometry args={[12, 10]} /></mesh>
      <mesh position={[0, 1.7, -3.1]} material={wall}><boxGeometry args={[12, 3.4, 0.1]} /></mesh>
      <mesh position={[0, 1.55, -3.04]}><boxGeometry args={[3.4, 1.4, 0.04]} /><meshStandardMaterial map={boardTex()} roughness={0.9} /></mesh>
      <mesh position={[0, 0.82, -3.0]} material={wood}><boxGeometry args={[3.5, 0.05, 0.12]} /></mesh>
      {[-1, 1].map((s) => <mesh key={s} position={[s * 4.2, 1.7, 0.5]} material={side}><boxGeometry args={[0.1, 3.4, 8]} /></mesh>)}
      <mesh position={[-4.14, 1.75, -0.6]}><planeGeometry args={[1.6, 1.2]} /><meshBasicMaterial color="#bfe2ff" side={THREE.DoubleSide} /></mesh>
      <mesh position={[0, 3.4, 0.5]} rotation={[PI / 2, 0, 0]} material={plainMat("#f0ead8", 1)}><planeGeometry args={[12, 8]} /></mesh>
      {([[-1.5, 0, -1.6], [0, 0, -1.9], [1.5, 0, -1.6], [-2.4, 0, 0.6], [2.2, 0, 0.5], [0.75, 0, 0.75]] as V[]).map((v, k) => desk(v, k))}
      <pointLight position={[0, 3.0, 1.5]} intensity={6} distance={12} decay={1.2} color="#fff0d8" />
    </group>
  );
};

const Garden: React.FC<{ t: number; lights: number }> = ({ t, lights }) => {
  const ground = useMemo(() => new THREE.MeshStandardMaterial({ map: mudTex(30, "#5e8a3c"), roughness: 1, color: "#ffffff" }), []);
  const grass = useGrass(1500, 53, (r) => { const x = -12 + r() * 24, z = -10 + r() * 18; if (Math.abs(x) < 1.8 && z > -2.5 && z < 6) return null; return [x, z]; }, 0.22, "#6a9a3a");
  const leaves = useLeaves([{ c: [-4.2, 3.6, -4.5], r: 2.0, n: 240 }, { c: [4.6, 3.4, -4.0], r: 1.9, n: 220 }, { c: [-6.5, 3.0, 1.0], r: 1.6, n: 160 }], 91, 0.45);
  const pillar = plainMat("#f4ead6", 0.7), gold = plainMat("#d8a838", 0.35, 0.6), red = plainMat("#a8142a", 0.9);
  const flowers: [V, string][] = useMemo(() => {
    const out: [V, string][] = [];
    for (let k = 0; k <= 26; k++) { const a = PI * k / 26; out.push([[Math.cos(a) * 1.25, 2.45 + Math.sin(a) * 1.0, -1.5], k % 2 ? "#ff9a10" : "#e8361a"]); }
    for (let k = 0; k < 12; k++) [-1, 1].forEach((s) => out.push([[s * 1.25, 0.25 + k * 0.19, -1.42], k % 2 ? "#ffcf3a" : "#ff8a10"]));
    return out;
  }, []);
  const bulbs: V[] = useMemo(() => { const out: V[] = []; [-1, 1].forEach((s) => { for (let k = 0; k <= 14; k++) { const u = k / 14; out.push([s * lerp(1.3, 4.6, u), 3.3 - Math.sin(u * PI) * 0.5 - u * 0.4, lerp(-1.5, -2.6, u)]); } }); return out; }, []);
  return (
    <group>
      <mesh rotation={[-PI / 2, 0, 0]} material={ground}><planeGeometry args={[200, 200]} /></mesh>
      <primitive object={grass} /><primitive object={leaves} />
      <Tree at={[-4.0, 0, -4.8]} h={3.6} branches={[[2.3, [-4.8, 3.4, -4.6]], [2.6, [-3.4, 3.5, -4.2]]]} />
      <Tree at={[4.4, 0, -4.4]} h={3.4} branches={[[2.2, [5.2, 3.3, -4.0]], [2.5, [3.9, 3.4, -4.2]]]} />
      <Tree at={[-6.4, 0, 1.0]} h={3.0} branches={[[2.0, [-6.9, 2.9, 1.2]]]} />
      <mesh position={[0, 0.06, -0.8]} material={plainMat("#efe2c8", 0.8)}><boxGeometry args={[3.4, 0.12, 2.0]} /></mesh>
      <mesh position={[0, 0.125, 1.8]} rotation={[-PI / 2, 0, 0]} material={red}><planeGeometry args={[1.1, 4.4]} /></mesh>
      {[-1, 1].map((s) => <mesh key={s} position={[s * 1.25, 1.25, -1.5]} material={pillar}><cylinderGeometry args={[0.07, 0.09, 2.5, 14]} /></mesh>)}
      <mesh position={[0, 2.45, -1.5]} material={gold}><torusGeometry args={[1.25, 0.06, 10, 48, PI]} /></mesh>
      {flowers.map(([at, c], k) => <mesh key={k} position={at}><sphereGeometry args={[0.075, 10, 8]} /><meshStandardMaterial color={c} roughness={0.8} /></mesh>)}
      {[-1, 1].map((s) => <mesh key={"d" + s} position={[s * 0.85, 2.2, -1.55]} rotation={[0, 0, s * 0.12]}><planeGeometry args={[0.7, 2.2]} /><meshStandardMaterial color="#fff4e8" transparent opacity={0.75} side={THREE.DoubleSide} roughness={1} /></mesh>)}
      {[-1, 1].map((s) => <mesh key={"p" + s} position={[s * 4.6, 1.45, -2.6]} material={plainMat("#3a2a1a", 0.8)}><cylinderGeometry args={[0.04, 0.05, 2.9, 8]} /></mesh>)}
      {bulbs.map((b, k) => <mesh key={"b" + k} position={b}><sphereGeometry args={[0.04, 8, 6]} /><meshStandardMaterial color="#fff2c0" emissive="#ffc860" emissiveIntensity={lights * (0.8 + 0.4 * Math.sin(t * 4 + k))} /></mesh>)}
      {lights > 0.3 ? <pointLight position={[0, 2.8, -0.4]} intensity={4 * lights} distance={8} decay={1.4} color="#ffc070" /> : null}
      {[-1, 1].map((s) => [0, 1, 2].map((r) => <group key={s + "c" + r} position={[s * 2.8, 0, 1.0 + r * 1.1]} rotation={[0, -s * 0.5, 0]}>
        <mesh position={[0, 0.45, 0]} material={plainMat("#f4ead6", 0.6)}><boxGeometry args={[0.45, 0.06, 0.45]} /></mesh>
        <mesh position={[0, 0.75, -0.2]} material={plainMat("#f4ead6", 0.6)}><boxGeometry args={[0.45, 0.6, 0.05]} /></mesh>
        <mesh position={[0, 0.22, 0]} material={gold}><cylinderGeometry args={[0.02, 0.02, 0.44, 6]} /></mesh>
      </group>))}
    </group>
  );
};

const cityTex = () => canvasTex("city", 512, (x, n, r) => {
  const g = x.createLinearGradient(0, 0, 0, n); g.addColorStop(0, "#0a0828"); g.addColorStop(1, "#3a1a5a"); x.fillStyle = g; x.fillRect(0, 0, n, n);
  for (let i = 0; i < 26; i++) { const w = 20 + r() * 40, h = 120 + r() * 300, px = r() * n; x.fillStyle = "#120c2a"; x.fillRect(px, n - h, w, h); for (let k = 0; k < 30; k++) { x.fillStyle = r() < 0.5 ? "#5ff4ff" : "#ff5ad8"; x.globalAlpha = 0.7; x.fillRect(px + 3 + r() * (w - 8), n - h + 6 + r() * (h - 10), 3, 4); } x.globalAlpha = 1; }
});
const swirlTex = () => canvasTex("swirl", 256, (x, n) => {
  x.clearRect(0, 0, n, n); x.translate(n / 2, n / 2);
  for (let k = 0; k < 220; k++) { const a = k * 0.32, rr = 4 + k * 0.52; x.fillStyle = k % 2 ? "rgba(95,244,255,0.5)" : "rgba(180,90,255,0.45)"; x.beginPath(); x.arc(Math.cos(a) * rr, Math.sin(a) * rr, 3 + k * 0.05, 0, 7); x.fill(); }
  x.setTransform(1, 0, 0, 1, 0, 0);
});
const karzTex = () => canvasTex("karz", 128, (x, n) => { x.fillStyle = "#f4efe2"; x.fillRect(0, 0, n, n); x.fillStyle = "#c81818"; x.fillRect(0, n * 0.42, n, n * 0.16); x.font = "900 40px sans-serif"; x.fillStyle = "#fff"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("₹", n / 2, n / 2); });
const PILE: V = [-0.95, 0, -0.45], PORTAL: V = [1.25, 1.0, -1.1];
const FutureRoom: React.FC<{ t: number }> = ({ t }) => {
  const { gl, scene } = useThree(); scene.environment = null; gl.toneMappingExposure = 1.0;
  const floor = plainMat("#1a2030", 0.35, 0.5), wall = plainMat("#151b2c", 0.6, 0.2);
  const bundles = Math.floor(lerp(3, 34, seg(t, T.karz, T.karz + 1.5)));
  const op = seg(t, T.portal, T.portal + 0.45) * (1 - seg(t, T.jump + 0.35, T.jump + 0.8));
  return (
    <group>
      <color attach="background" args={["#05060e"]} />
      <ambientLight intensity={0.55} color="#8a9ad0" />
      <hemisphereLight args={["#9ab0ff", "#20142a", 0.7]} />
      <directionalLight position={[2, 4, 5]} intensity={1.6} color="#ffffff" />
      <pointLight position={[-1.2, 2.4, 0.8]} intensity={5} distance={8} decay={1.3} color="#ffd8a0" />
      <mesh rotation={[-PI / 2, 0, 0]} material={floor}><planeGeometry args={[14, 12]} /></mesh>
      <mesh position={[0, 1.8, -2.6]} material={wall}><boxGeometry args={[12, 3.6, 0.1]} /></mesh>
      <mesh position={[-0.2, 1.8, -2.54]}><circleGeometry args={[0.95, 40]} /><meshBasicMaterial map={cityTex()} /></mesh>
      <mesh position={[-0.2, 1.8, -2.53]}><torusGeometry args={[0.96, 0.04, 8, 48]} /><meshStandardMaterial color="#5ff4ff" emissive="#5ff4ff" emissiveIntensity={1.2} /></mesh>
      {[-2.4, 2.0].map((x, k) => <mesh key={k} position={[x, 1.8, -2.54]}><boxGeometry args={[0.06, 3.0, 0.02]} /><meshStandardMaterial color={k ? "#ff5ad8" : "#5ff4ff"} emissive={k ? "#ff5ad8" : "#5ff4ff"} emissiveIntensity={1.4} /></mesh>)}
      {[-1, 1].map((s) => <mesh key={s} position={[s * 4, 1.8, 0.4]} material={wall}><boxGeometry args={[0.1, 3.6, 7]} /></mesh>)}
      {Array.from({ length: bundles }, (_, k) => { const yaw = Math.sin(k * 12.9) * 0.4; const dx = Math.sin(k * 7.3) * 0.05; return (
        <mesh key={k} position={[PILE[0] + dx, 0.035 + k * 0.062, PILE[2] + Math.cos(k * 5.1) * 0.04]} rotation={[0, yaw, 0]}><boxGeometry args={[0.46, 0.058, 0.32]} /><meshStandardMaterial map={karzTex()} roughness={0.9} /></mesh>); })}
      {op > 0.01 ? <group position={PORTAL} scale={op}>
        <mesh><torusGeometry args={[0.62, 0.05, 12, 56]} /><meshStandardMaterial color="#5ff4ff" emissive="#5ff4ff" emissiveIntensity={2} /></mesh>
        <mesh rotation={[0, 0, -t * 3]}><circleGeometry args={[0.6, 48]} /><meshBasicMaterial map={swirlTex()} transparent opacity={0.95} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} /></mesh>
        <mesh rotation={[0, 0, t * 2]} scale={0.6}><circleGeometry args={[0.6, 48]} /><meshBasicMaterial map={swirlTex()} transparent opacity={0.8} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} /></mesh>
        <pointLight intensity={6} distance={5} decay={1.4} color="#7af0ff" />
      </group> : null}
    </group>
  );
};

const brickTex = () => canvasTex("brick", 256, (x, n, r) => { x.fillStyle = "#8a4a34"; x.fillRect(0, 0, n, n); for (let y = 0; y < 16; y++) for (let k = 0; k < 9; k++) { const o = y % 2 ? 16 : 0; x.fillStyle = ["#a2563a", "#94503a", "#ac6244"][(y * 7 + k) % 3]; x.fillRect(k * 32 - o + 1, y * 16 + 1, 30, 14); x.fillStyle = `rgba(0,0,0,${r() * 0.12})`; x.fillRect(k * 32 - o + 1, y * 16 + 1, 30, 14); } }, [8, 2]);
const LAMP: V = [0.9, 2.7, -0.9], MOON: V = [-3, 10.5, -32];
const NightSky: React.FC = () => {
  const { gl, scene } = useThree(); scene.environment = null; gl.toneMappingExposure = 1.0;
  const sky = useMemo(() => nightSkyMat(), []);
  return (
    <>
      <mesh material={sky} scale={300}><sphereGeometry args={[1, 32, 16]} /></mesh>
      <fog attach="fog" args={["#0a1228", 14, 70]} />
      <ambientLight intensity={0.35} color="#8aa0d8" />
      <hemisphereLight args={["#5a78c0", "#141820", 0.6]} />
      <directionalLight position={[-6, 9, -8]} intensity={1.1} color="#a8c0ff" />
      <directionalLight position={[3, 4, 8]} intensity={0.45} color="#9ab0e8" />
      <pointLight position={LAMP} intensity={14} distance={10} decay={1.5} color="#ffc070" />
      <mesh position={MOON}><sphereGeometry args={[1.6, 32, 24]} /><meshBasicMaterial color="#fff6dc" fog={false} /></mesh>
      <sprite position={MOON} scale={[9, 9, 1]}><spriteMaterial map={glowTex()} color="#c8d8ff" transparent opacity={0.55} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} /></sprite>
    </>
  );
};
const Park: React.FC<{ night: boolean }> = ({ night }) => {
  const ground = useMemo(() => new THREE.MeshStandardMaterial({ map: mudTex(30, "#5a7e38"), roughness: 1, color: "#ffffff" }), []);
  const path = useMemo(() => new THREE.MeshStandardMaterial({ map: mudTex(4, "#b09a78"), roughness: 1, color: "#ffffff" }), []);
  const brick = useMemo(() => new THREE.MeshStandardMaterial({ map: brickTex(), roughness: 0.95 }), []);
  const grass = useGrass(1400, 77, (r) => { const x = -12 + r() * 24, z = -4.8 + r() * 14; if (Math.abs(z - 0.1) < 1.5 && Math.abs(x) < 4) return null; return [x, z]; }, 0.25, "#6a8a3a");
  const leaves = useLeaves([{ c: [-2.7, 3.3, -2.4], r: 1.9, n: 260 }, { c: [-1.8, 3.0, -2.0], r: 1.2, n: 120 }, { c: [4.6, 3.1, -3.2], r: 1.6, n: 180 }], 31, 0.45);
  const wood = plainMat("#7a5230", 0.8), iron = plainMat("#2a2e36", 0.5, 0.6);
  const houses: [number, number, number, string][] = [[-6.5, 3.4, 3.0, "#d8c8a8"], [-2.6, 4.2, 3.6, "#c8b090"], [1.8, 3.6, 3.2, "#e0d0b0"], [5.8, 4.4, 3.4, "#c0a888"]];
  return (
    <group>
      <mesh rotation={[-PI / 2, 0, 0]} material={ground}><planeGeometry args={[200, 200]} /></mesh>
      <mesh position={[0, 0.005, 0.1]} rotation={[-PI / 2, 0, 0]} material={path}><planeGeometry args={[9, 2.6]} /></mesh>
      <primitive object={grass} /><primitive object={leaves} />
      <Tree at={[-2.6, 0, -2.6]} h={3.4} branches={[[2.1, [-3.4, 3.2, -2.6]], [2.4, [-1.8, 3.0, -2.0]], [2.7, [-2.6, 3.6, -3.0]]]} />
      <Tree at={[4.6, 0, -3.4]} h={3.0} branches={[[2.0, [5.2, 3.0, -3.0]], [2.2, [4.0, 3.0, -3.4]]]} />
      <mesh position={[0, 0.75, -5]} material={brick}><boxGeometry args={[24, 1.5, 0.25]} /></mesh>
      {houses.map(([x, h, w, c], k) => <group key={k} position={[x, 0, -7.2]}>
        <mesh position={[0, h / 2, 0]} material={plainMat(c, 0.9)}><boxGeometry args={[w, h, 2.4]} /></mesh>
        <mesh position={[0, h + 0.5, 0]} rotation={[0, PI / 4, 0]} material={plainMat("#7a3a2a", 0.9)}><coneGeometry args={[w * 0.78, 1.0, 4]} /></mesh>
        {[-0.6, 0.6].map((dx, j) => <mesh key={j} position={[dx * w * 0.45, h * 0.62, 1.21]}><planeGeometry args={[0.55, 0.6]} /><meshStandardMaterial color={night ? "#ffd890" : "#8ab0c8"} emissive={night ? "#ffb850" : "#000000"} emissiveIntensity={night ? 1.1 : 0} /></mesh>)}
      </group>)}
      <group position={[1.7, 0, -1.6]} rotation={[0, -0.25, 0]}>
        <mesh position={[0, 0.42, 0]} material={wood}><boxGeometry args={[1.5, 0.05, 0.42]} /></mesh>
        <mesh position={[0, 0.72, -0.2]} material={wood}><boxGeometry args={[1.5, 0.3, 0.04]} /></mesh>
        {[-0.65, 0.65].map((x, k) => <mesh key={k} position={[x, 0.21, 0]} material={iron}><boxGeometry args={[0.05, 0.42, 0.4]} /></mesh>)}
      </group>
      <mesh position={[LAMP[0], 1.35, LAMP[2]]} material={iron}><cylinderGeometry args={[0.04, 0.06, 2.7, 10]} /></mesh>
      <mesh position={LAMP}><sphereGeometry args={[0.13, 16, 12]} /><meshStandardMaterial color="#fff0c8" emissive="#ffc060" emissiveIntensity={night ? 2.2 : 0.2} /></mesh>
      {night ? <sprite position={LAMP} scale={[1.4, 1.4, 1]}><spriteMaterial map={glowTex()} color="#ffc070" transparent opacity={0.6} blending={THREE.AdditiveBlending} depthWrite={false} /></sprite> : null}
    </group>
  );
};

// ------------------------------------------------------------------ the story: who is where, doing what
type World = { set: SetId; people: HA[]; robo: RA; props: React.ReactNode[]; signs: React.ReactNode[] };
const P = (f?: (p: HPose) => void) => { const p = hRest(); if (f) f(p); return p; };
const GN: V = [-0.4, 0.12, -0.7], GS: V = [0.4, 0.12, -0.7];
const RN = (a: RA) => a; // identity helper for readability

function story(t: number): World {
  const props: React.ReactNode[] = [], signs: React.ReactNode[] = [];
  const robo: RA = { pos: [9, 0, 9], yaw: 0, p: rRest(), s: 1.05, show: false };
  const people: HA[] = [];
  const set = setAt(t);

  if (set === "class") {
    const nobi: HA = { c: NOBI, pos: [0, 0, 0.9], yaw: 0, p: P((p) => { holdPaper(p); sad(p, seg(t, 1.2, 1.8)); p.headPitch = 0.35; p.tear = seg(t, 1.9, 2.5); breathe(p, t); }) };
    people.push(nobi);
    props.push(<Paper key="pp" a={nobi} />);
    const ks: [V, number][] = [[[-0.8, 0, 0.15], 0], [[0.85, 0, 0.25], 1], [[0.3, 0, -0.85], 2]];
    ks.forEach(([pos, k]) => people.push({ c: KIDS[k], pos, yaw: yawTo(pos, nobi.pos), p: P((p) => { laugh(p, t, k * 2); if (k !== 1) point(p); }) }));
    signs.push(<Sign key="zero" tex={glyphTex("0", "#e8201a")} at={[0.32, 1.3, 1.0]} s={0.3 * pop(t, T.zero)} />);
  }

  if (set === "garden" && t < T.karz) {
    if (t < T.rewind + 0.55) {
      // the story everyone tells: the happy wedding (sepia), then rewound
      const tc = t < T.rewind ? t : Math.max(T.wed, T.rewind - (t - T.rewind) * 6);
      const g = seg(tc, T.garland, T.garland + 0.7);
      const nobi: HA = { c: GROOM, pos: GN, yaw: 0.6, p: P((p) => { p.smile = 0.7 + 0.3 * g; p.headPitch = -0.05; breathe(p, tc); }) };
      const shizu: HA = { c: BRIDE, pos: GS, yaw: -0.6, p: P((p) => { p.smile = 0.8; const up = seg(tc, T.garland - 0.5, T.garland) * (1 - seg(tc, T.garland + 0.6, T.garland + 0.9)); p.armL = [-2.2 * up - 0.4, -0.15]; p.armR = [-2.2 * up - 0.4, 0.15]; p.elbowL = p.elbowR = -0.6; breathe(p, tc, 1); }) };
      people.push(nobi, shizu);
      const from = add(GS, rotY([0, 1.55, 0.32], -0.6)), to = add(GN, [0, 1.36, 0.02]);
      const gp = g <= 0 ? add(GS, rotY([0, lerp(1.0, 1.55, seg(tc, T.garland - 0.5, T.garland)), 0.32], -0.6)) : lerp3(from, to, g);
      props.push(<Garland key="g1" at={add(gp, [0, Math.sin(g * PI) * 0.25, 0])} tilt={lerp(1.2, 0.45, g)} />);
      props.push(<Garland key="g2" at={add(GS, [0, 1.3, 0.02])} />);
      signs.push(<group key="hrt" position={[0, 2.15, -0.6]} scale={0.16 * pop(tc, T.heart) * (1 - seg(tc, T.why - 0.1, T.why + 0.2))}><Heart glow={0.6 + 0.3 * Math.sin(tc * 6)} /></group>);
      signs.push(<Sign key="why" tex={glyphTex("?", "#ffd23a")} at={[0, 2.2, -0.6]} s={0.5 * pop(tc, T.why)} rot={0.12 * Math.sin(tc * 5)} />);
    } else if (t < T.jai) {
      // the real future: she was never his
      const wk = seg(t, T.walk, T.nahi + 0.3);
      const sPos: V = lerp3(GS, [3.4, 0, 1.4], wk); sPos[1] = wk > 0.15 ? 0 : 0.12;
      const nobi: HA = { c: GROOM, pos: GN, yaw: 0.6 + 0.4 * wk, p: P((p) => { const reach = seg(t, 7.0, 7.4) * (1 - seg(t, 8.0, 8.5)); p.armL = [-1.3 * reach, -0.1]; p.elbowL = -0.2; sad(p, seg(t, 7.2, 8.0)); p.tear = seg(t, 8.0, 8.8); breathe(p, t); }) };
      const shizu: HA = { c: BRIDE, pos: sPos, yaw: wk > 0.02 ? yawTo(GS, [3.4, 0, 1.4]) : lerp(-0.6, 0.9, seg(t, T.truth, T.walk)), p: P((p) => { if (wk > 0.02 && wk < 0.99) walkP(p, t, 7); p.smile = -0.1; }) };
      people.push(nobi, shizu);
      const k = seg(t, T.nahi, T.nahi + 0.5);
      const at = add(H(nobi), [0.0, 0.3, 0]);
      [-1, 1].forEach((sd) => signs.push(<Sign key={"hh" + sd} tex={halfHeartTex(sd)} at={add(at, [sd * 0.09 * k, -0.18 * k * k, 0])} s={0.3 * pop(t, 7.55)} rot={-sd * 0.4 * k} />));
    } else {
      // married to the bossy one, business gone
      const nobi: HA = { c: GROOM, pos: [-0.38, 0.12, -0.6], yaw: 0.35, p: P((p) => { sad(p, 0.7); p.spine = 0.08; if (t > T.head) headHold(p); p.headPitch = t > T.head ? 0.3 : 0.15; breathe(p, t); }) };
      const jai: HA = { c: JAI, pos: [0.46, 0.12, -0.55], yaw: -0.55, p: P((p) => { angry(p, 1); hips(p); talk(p, t); if (Math.sin(t * 3) > 0.3) point(p); p.headYaw = 0.08 * Math.sin(t * 6); }) };
      people.push(nobi, jai);
      props.push(<Garland key="gj1" at={add(nobi.pos, rotY([0, 1.34, 0.03], nobi.yaw))} />, <Garland key="gj2" at={add(jai.pos, rotY([0, 1.24, 0.06], jai.yaw))} s={1.15} />);
      signs.push(<Sign key="chart" tex={chartTex()} at={[-0.25, 2.25 - 0.15 * seg(t, T.biz, T.biz + 1), -0.4]} s={0.6 * pop(t, T.biz)} rot={-0.1 * seg(t, T.biz, T.biz + 0.6)} />);
      for (let k = 0; k < 7; k++) { const t0 = T.biz + 0.15 + k * 0.17; const u = t - t0; if (u > 0 && u < 1.3) props.push(<mesh key={"coin" + k} position={[-0.38 + Math.sin(k * 4.1) * 0.45, Math.max(0.14, 2.6 - 4.9 * u * u), -0.6 + Math.cos(k * 2.7) * 0.35]} rotation={[u * 9 + k, k, 0]}><cylinderGeometry args={[0.05, 0.05, 0.012, 18]} /><meshStandardMaterial color="#f0c030" metalness={0.9} roughness={0.25} /></mesh>); }
    }
  }

  if (set === "future") {
    const sewa: HA = { c: SEWA, pos: [-0.25, 0, 0.45], yaw: t < T.bheja ? 0.15 : 0.75, p: P((p) => {
      if (t < T.bheja) { sad(p, 1); p.headPitch = 0.3; p.tear = seg(t, 13.6, 14.3); p.armL = [-0.3, -0.1]; }
      else { p.smile = 0.5; p.brow = 0.2; const pt = seg(t, T.bheja + 0.2, T.bheja + 0.5) * (1 - seg(t, T.jump, T.jump + 0.3)); p.armR = [-1.4 * pt, 0.2]; p.elbowR = -0.1; if (t > T.jump + 0.2) { p.armL = [-2.6, -0.4]; p.armR = [-2.6, 0.4]; p.smile = 1; p.mouth = 0.4; } }
      breathe(p, t); }) };
    people.push(sewa);
    robo.show = t < T.jump + 0.25;
    const toP = seg(t, T.portal + 0.3, T.jump);
    robo.pos = lerp3([0.55, 0, 0.3], [PORTAL[0] - 0.1, 0, PORTAL[2] + 0.35], toP);
    if (t > T.jump - 0.25) { const u = seg(t, T.jump - 0.25, T.jump + 0.25); robo.pos = add(robo.pos, [0.1 * u, Math.sin(u * PI) * 0.5 + u * 0.4, -0.3 * u]); robo.s = 1.05 * (1 - u * 0.85); }
    robo.yaw = toP > 0.02 && toP < 0.98 ? yawTo([0.55, 0, 0.3], [PORTAL[0], 0, PORTAL[2]]) : t < T.bheja ? -0.4 : -0.6;
    robo.p.mood = t < T.bheja ? 0.5 : 0.9; robo.p.walk = toP > 0.02 && toP < 0.98 ? 1 : 0; robo.p.phase = t * 10;
    if (t > T.bheja && t < T.portal + 0.3) { robo.p.armR = [-2.5, 0.3]; robo.p.armL = [0.0, -0.3]; }
    robo.p.headYaw = t < T.bheja ? 0.3 : 0;
    signs.push(<Sign key="r1" tex={glyphTex("₹", "#e8201a")} at={add(PILE, [0.5, 1.9, 0.2])} s={0.4 * pop(t, 12.2) * (1 - seg(t, 14.6, 14.8))} rot={0.15} />);
    signs.push(<Sign key="r2" tex={glyphTex("₹", "#e8201a")} at={add(PILE, [-0.45, 2.5, 0.1])} s={0.32 * pop(t, 12.7) * (1 - seg(t, 14.6, 14.8))} rot={-0.2} />);
  }

  if (set === "park") {
    const night = t >= T.raat;
    if (!night) {
      const fall = seg(t, T.fall0, T.fall0 + 0.35);
      const nobi: HA = { c: NOBI, pos: [0.15, 0, 0.45], yaw: -0.35, fall, p: P((p) => { if (t < T.shove0) { p.smile = 0.9; p.armR = [-1.0, 0.1]; p.elbowR = -0.9; p.armL = [-0.2, -0.3]; } else { p.brow = 0.8; p.eyes = 1.15; p.mouth = 0.5; p.armL = [-2.4, -0.6]; p.armR = [-2.4, 0.6]; } breathe(p, t); }) };
      const gian: HA = { c: GIAN, pos: [-0.55, 0, 0.05], yaw: yawTo([-0.55, 0, 0.05], [0.15, 0, 0.45]), p: P((p) => { if (t < T.shove0) { hips(p); p.smile = 0.6; p.brow = -0.2; } else if (t < T.shove0 + 0.3) shove(p, seg(t, T.shove0, T.shove0 + 0.15)); else { laugh(p, t); hips(p); } }) };
      people.push(nobi, gian);
      robo.show = true; robo.pos = [0.85, 0, 0.2]; robo.yaw = -0.6; robo.s = 1.05;
      robo.p.mood = t < T.fall0 ? 0.6 : 0.2; robo.p.eyes = 1;
      if (t > T.fall0 + 0.35) { robo.p.armR = [-2.45, -0.25]; robo.p.headPitch = 0.25; }
      const hand = add(nobi.pos, rotY([-0.08, 0.66, 0.3], nobi.yaw));
      const orbAt: V = t < T.shove0 ? hand : add(lerp3(hand, [0.95, 0.05, 1.3], seg(t, T.shove0, T.shove0 + 0.5)), [0, Math.sin(seg(t, T.shove0, T.shove0 + 0.5) * PI) * 0.5, 0]);
      props.push(<Orb key="orb" at={orbAt} t={t} k={1 - 0.7 * seg(t, T.fall0 + 0.3, T.fall0 + 0.8)} />);
      props.push(<Dust key="d0" at={[0.15, 0, 0.0]} age={t - T.fall0 - 0.3} />);
    } else if (t < T.usi) {
      // night: the robot has to go back; the boy's tears turn into resolve
      const nobi: HA = { c: NOBI, pos: [0.05, 0, 0.3], yaw: 0.95, p: P((p) => {
        if (t < T.jaana) { p.smile = 0.4; p.brow = 0.2; }
        else if (t < T.test + 0.3) { p.eyes = 1.15; p.brow = 0.9; p.mouth = 0.3; p.smile = -0.4; p.tear = seg(t, T.jaana + 0.2, T.jaana + 1.0); }
        else if (t < T.fist) { sad(p, 0.8); p.headPitch = 0.1; wipe(p); p.tear = 1; }
        else { p.tear = 0.6; angry(p, 0.6); p.smile = -0.1; p.armL = [-0.15, -0.3]; p.armR = [-0.15, 0.3]; p.elbowL = p.elbowR = -0.6; p.headPitch = -0.05; }
        breathe(p, t); }) };
      people.push(nobi);
      robo.show = true; robo.pos = [0.95, 0, 0.12]; robo.yaw = -1.0; robo.s = 1.05;
      robo.p.mood = t < T.robo ? 0.5 : 0.12; robo.p.tear = seg(t, T.jaana, T.jaana + 0.6); robo.p.headPitch = t > T.robo ? 0.15 : 0;
      if (t > T.robo + 0.3 && t < T.jo) { robo.p.armL = [-0.5, -0.1]; robo.p.armR = [-0.5, 0.1]; }
      signs.push(<Sign key="z2" tex={glyphTex("0", "#e8201a")} at={add(H(nobi), rotY([-0.02, 0.19, 0.2], nobi.yaw))} s={0.11 * pop(t, T.test - 0.15) * (1 - seg(t, T.fist - 0.1, T.fist + 0.1))} rot={0.1} />);
    } else {
      // the fight, alone, without gadgets
      const gx = t < T.gian ? lerp(-3.6, -0.75, seg(t, T.usi + 0.1, T.gian - 0.1)) : -0.75;
      const gWalk = t > T.usi + 0.1 && t < T.gian - 0.1;
      const retreat = seg(t, T.haar, T.zakhmi);
      const G: V = [gx - 1.6 * retreat, 0, 0.0 - 0.6 * retreat];
      const fall = Math.max(seg(t, T.fall1, T.fall1 + 0.3) * (1 - seg(t, T.up1, T.up1 + 0.55)), seg(t, T.fall2, T.fall2 + 0.3) * (1 - seg(t, T.up2, T.up2 + 0.55)));
      const nx = t < T.charge ? 1.6 : lerp(1.6, 0.15, seg(t, T.charge + 0.05, T.charge + 0.6));
      const hurt = t > T.fall1 + 0.2;
      const nobi: HA = { c: hurt ? NOBI_HURT : NOBI, pos: [nx + (fall > 0 ? 0.05 : 0), 0, 0.1], yaw: -PI / 2, fall, p: P((p) => {
        angry(p, t < T.aakhir ? 0.9 : 0.4); guard(p);
        if (t > T.charge && t < T.charge + 0.65) { walkP(p, t, 15, 0.7); p.spine = 0.25; }
        if (fall > 0.05) { p.eyes = 0.3; p.mouth = 0.5; p.armL = [-1.6, -0.6]; p.armR = [-1.6, 0.6]; }
        if (t > T.aakhir) { p.spine = 0.12; p.headPitch = 0.05; p.armL = [0, -0.2]; p.armR = [0, 0.2]; p.elbowL = p.elbowR = -0.3; p.mouth = 0.25 + 0.15 * Math.abs(Math.sin(t * 5)); }
        breathe(p, t); }) };
      const gian: HA = { c: GIAN, pos: G, yaw: retreat > 0.3 ? yawTo([0, 0, 0], [-3, 0, -1]) : PI / 2, p: P((p) => {
        if (gWalk) walkP(p, t, 8);
        angry(p, 1);
        if (t > T.gian - 0.1 && t < T.charge + 0.6) { p.armL = [-1.1, 0.25]; p.armR = [-1.1, -0.25]; p.elbowL = p.elbowR = -1.9; p.mouth = 0.4; }
        const sh = Math.max(seg(t, T.shove1 - 0.15, T.shove1) * (1 - seg(t, T.shove1 + 0.3, T.shove1 + 0.6)), seg(t, T.shove2 - 0.15, T.shove2) * (1 - seg(t, T.shove2 + 0.3, T.shove2 + 0.6)));
        if (sh > 0) shove(p, sh); else if (t > T.charge + 0.6 && t < T.aakhir) guard(p);
        if (t > T.aakhir) { p.anger = 0.2; p.brow = 0.6; p.mouth = 0.45; p.eyes = 0.9; p.spine = 0.2; handsUp(p); }
        if (retreat > 0.3) { walkP(p, t, 8); p.armL = [0, -0.1]; p.armR = [0, 0.1]; }
      }) };
      people.push(nobi, gian);
      props.push(<Dust key="f1" at={[0.7, 0, 0.1]} age={t - T.fall1 - 0.25} />, <Dust key="f2" at={[0.7, 0, 0.1]} age={t - T.fall2 - 0.25} />);
    }
    if (t >= T.zakhmi) {
      // after the win: hurt, smiling through tears; the robot walks out from behind the tree
      const nobi: HA = { c: NOBI_HURT, pos: [0.45, 0, 0.15], yaw: -0.85, p: P((p) => { p.smile = 0.75; p.tear = 1; p.eyes = 0.8; p.brow = 0.5; p.spine = 0.08; p.headPitch = 0.05; if (t > T.jeet - 0.1 && t < T.ab) fistUp(p, 0.8 * seg(t, T.jeet - 0.1, T.jeet + 0.2)); if (t > 36.0 && t < T.ab) talk(p, t, 0.8); if (t > T.ab + 0.1 && t < 40.3) talk(p, t, 0.7); if (t > T.hug) { p.armL = [-1.3, -0.35]; p.armR = [-1.3, 0.35]; p.elbowL = p.elbowR = -0.9; } breathe(p, t); }) };
      people.length = 0; people.push(nobi);
      const rw = seg(t, T.zakhmi, T.zakhmi + 1.4);
      robo.show = true; robo.s = 1.05;
      robo.pos = lerp3([-2.3, 0, -1.9], [-0.25, 0, 0.45], rw);
      robo.pos = lerp3(robo.pos, [0.05, 0, 0.35], seg(t, T.hug - 0.4, T.hug));
      robo.yaw = rw < 0.98 ? yawTo([-2.3, 0, -1.9], [-0.25, 0, 0.45]) : yawTo(robo.pos, nobi.pos);
      robo.p.walk = rw > 0.02 && rw < 0.98 ? 1 : 0; robo.p.phase = t * 9;
      robo.p.mood = t < T.hug ? 0.15 : 0.85; robo.p.tear = 1;
      if (t > T.hug) { robo.p.armL = [-1.5, -0.4]; robo.p.armR = [-1.5, 0.4]; }
      signs.push(<group key="h2" position={add(lerp3(H(nobi), roboHead(robo), 0.5), [0, 0.42, 0])} scale={0.11 * pop(t, T.hug + 0.15)}><Heart glow={0.7} /></group>);
    }
  }

  if (set === "garden" && t >= T.saal) {
    if (t < T.future) {
      const papa: HA = { c: PAPA, pos: [0.42, 0.12, -0.4], yaw: -0.55, p: P((p) => { p.smile = 0.45; p.brow = 0.25; if (t > T.papa - 0.4) talk(p, t, 0.8); if (t > T.khushi - 0.2 && t < T.dukh - 0.3) { p.armR = [-0.9, 0.25]; p.elbowR = -1.3; p.smile = 0.8; } if (t > T.dukh - 0.3) { p.armR = [0.5, 0.1]; p.elbowR = -2.35; p.smile = 0.1; p.brow = 0.6; } breathe(p, t); }) };
      const shizu: HA = { c: SHIZU_EVE, pos: [-0.45, 0.12, -0.3], yaw: 0.65, p: P((p) => { p.smile = 0.5 + 0.3 * seg(t, T.shizu, T.shizu + 0.6); p.tear = seg(t, T.dukh, T.dukh + 0.6); p.headYaw = 0.1; breathe(p, t, 2); }) };
      people.push(papa, shizu);
      signs.push(<Sign key="sm" tex={smileTex()} at={add(H(papa), rotY([0.26, 0.2, 0.15], papa.yaw))} s={0.22 * pop(t, T.khushi) * (1 - seg(t, T.shizu - 0.1, T.shizu + 0.1))} rot={0.1 * Math.sin(t * 4)} />);
      signs.push(<Sign key="dr" tex={dropTex()} at={add(H(shizu), rotY([-0.26, 0.2, 0.15], shizu.yaw))} s={0.2 * pop(t, T.dukh)} />);
    } else {
      // the moral: the wedding, his heart lights up
      const nobi: HA = { c: GROOM, pos: [-0.38, 0.12, -0.6], yaw: 0.22, p: P((p) => { p.smile = 0.9; p.eyes = 0.85; breathe(p, t); }) };
      const shizu: HA = { c: BRIDE, pos: [0.38, 0.12, -0.6], yaw: -0.25, p: P((p) => { p.smile = 0.9; p.headYaw = -0.15; breathe(p, t, 1); }) };
      people.push(nobi, shizu);
      props.push(<Garland key="gf1" at={add(nobi.pos, rotY([0, 1.36, 0.03], nobi.yaw))} />, <Garland key="gf2" at={add(shizu.pos, rotY([0, 1.3, 0.03], shizu.yaw))} />);
      const fade = seg(t, T.gadget + 0.2, T.gadget + 1.2);
      for (let k = 0; k < 4; k++) { const a = t * 0.8 + k * PI / 2; const c: V = [Math.cos(a) * 0.62, 1.85 + 0.12 * Math.sin(t * 2 + k) - fade * 1.4, -0.45 + Math.sin(a) * 0.35]; props.push(<Orb key={"o" + k} at={c} t={t + k} k={1.7 * (1 - fade) * pop(t, T.future + 0.2 + k * 0.12)} col={["#5ff4ff", "#ff5ad8", "#ffd23a", "#7aff8a"][k]} />); }
      props.push(<StrikeX key="x" at={[0, 1.85, -0.1]} k={seg(t, T.gadget, T.gadget + 0.15) * (1 - seg(t, T.gadget + 1.0, T.gadget + 1.3))} />);
      const hk = seg(t, T.dil - 0.1, T.dil + 0.35);
      const chest = chestOf(nobi);
      if (hk > 0) props.push(<group key="dil" position={add(chest, rotY([0, 0, 0.06], nobi.yaw))} rotation={[0, nobi.yaw, 0]} scale={0.075 * hk * (1 + 0.08 * Math.sin(t * 7))}><Heart glow={1.2} /><pointLight intensity={3 * hk} distance={3} decay={1.5} color="#ff5060" /></group>);
      if (hk > 0) props.push(<sprite key="dilg" position={add(chest, rotY([0, 0, 0.1], nobi.yaw))} scale={[0.7 * hk, 0.7 * hk, 1]}><spriteMaterial map={glowTex()} color="#ff7080" transparent opacity={0.42 * hk} blending={THREE.AdditiveBlending} depthWrite={false} /></sprite>);
    }
  }
  return { set, people, robo: RN(robo), props, signs };
}

// ------------------------------------------------------------------ cameras (one framing per line)
const C = (pos: V, target: V, fov = 40, roll = 0): Cam => ({ pos, target, fov, roll });
function camAt(t: number, w: World): Cam {
  const [a, b] = [w.people[0], w.people[1]];
  if (w.set === "class") {
    if (t < 1.25) return C(lerp3([0.5, 1.85, 4.6], [0.25, 1.3, 3.3], seg(t, 0, 1.25)), [0, 0.8, 0.3], 42);
    return C(lerp3([0.3, 1.12, 2.45], [0.22, 1.1, 2.2], seg(t, 1.25, 2.6)), [0, 0.96, 0.9], 38);
  }
  if (w.set === "garden" && t < T.karz) {
    if (t < T.rewind) {
      if (t < 4.0) return C(lerp3([0.0, 1.6, 5.4], [0.0, 1.5, 4.3], seg(t, T.wed, 4.0)), [0, 1.3, -0.7], 40);
      return C(lerp3([0.95, 1.55, 2.1], [0.8, 1.55, 1.8], seg(t, 4.0, T.rewind)), [-0.1, 1.5, -0.7], 38);
    }
    if (t < T.truth) return C([0.0, 1.6, 5.0], [0, 1.3, -0.7], 40);
    if (t < 7.6) return C([0.2, 1.5, 3.6], [0.35, 1.1, -0.2], 48);
    if (t < T.jai) return faceCam(H(a), a.yaw, 1.6, 0.15, 0.12, 36);
    if (t < T.biz - 0.08) return C(lerp3([0.15, 1.55, 2.8], [0.1, 1.5, 2.4], seg(t, T.jai, T.biz)), [0.0, 1.3, -0.6], 40);
    return C(lerp3([0.25, 1.0, 1.55], [0.2, 0.95, 1.35], seg(t, T.biz, T.karz)), [-0.3, 1.65, -0.6], 44, 0.05);
  }
  if (w.set === "future") {
    if (t < T.sewa) { const e = seg(t, T.karz, T.sewa - 0.2); return C(lerp3([-0.2, 3.3, 1.5], [0.25, 1.15, 2.4], e), lerp3([-0.95, 2.7, -0.45], [-0.45, 0.75, 0.1], e), 44); }
    if (t < T.bheja) return faceCam(H(a), a.yaw, 1.15, 0.1, 0.05, 36);
    return C(lerp3([0.5, 1.3, 4.4], [0.5, 1.25, 4.0], seg(t, T.bheja, T.gadg)), [0.5, 0.85, -0.3], 42);
  }
  if (w.set === "park") {
    if (t < T.shove0) return C(lerp3([0.3, 1.2, 3.6], [0.25, 1.15, 3.3], seg(t, T.gadg, T.shove0)), [0.15, 0.75, 0.2], 46);
    if (t < T.raat) return C([0.9, 2.1, 2.2], [0.1, 0.35, -0.1], 50, 0.05);
    if (t < T.robo) return C(lerp3([0.6, 2.3, 6.2], [0.55, 1.6, 4.6], seg(t, T.raat, T.robo)), [0.4, 1.4, -1.5], 42);
    if (t < T.jo) { const r = w.robo; return C(add(roboHead(r), rotY([0.15, 0.05, 1.7], r.yaw)), add(roboHead(r), [0, -0.1, 0]), 36); }
    if (t < T.usi) return faceCam(H(a), a.yaw, 1.05, 0.12, 0.02, 34);
    if (t < T.gian) return C(lerp3([3.3, 1.0, 0.6], [3.1, 1.0, 0.55], seg(t, T.usi, T.gian)), [-1.5, 0.7, -0.05], 42);
    if (t < T.charge) return faceCam(H(b), b.yaw, 1.3, -0.25, -0.25, 36);
    if (t < T.round1) return C(lerp3([1.8, 0.55, 2.2], [0.9, 0.5, 2.0], seg(t, T.charge, T.round1)), [0.3, 0.75, 0], 48);
    if (t < T.round2) return C([0.4, 2.6, 2.9], [0.25, 0.35, 0], 48);
    if (t < T.aakhir) return C([2.5, 0.22, 0.95], [0.3, 0.85, 0], 46, -0.08);
    if (t < T.zakhmi) return C(lerp3([1.65, 1.05, 0.85], [1.75, 1.05, 1.0], seg(t, T.aakhir, T.zakhmi)), [-0.9, 0.85, -0.1], 40);
    if (t < T.jeet - 0.2) return faceCam(H(a), a.yaw, 1.25, 0.12, 0.02, 36);
    if (t < T.ab) { const r = w.robo; return C(add(roboHead(r), [1.6, 0.12, 0.65]), add(roboHead(r), [0, -0.1, 0]), 34); }
    return C(lerp3([0.45, 1.05, 2.3], [0.5, 1.35, 3.4], seg(t, T.ab, T.saal)), [0.2, 0.75, 0.3], 42);
  }
  // garden, years later
  if (t < T.papa) return C(lerp3([0.0, 3.4, 6.8], [0.0, 1.65, 3.6], seg(t, T.saal, T.papa)), [0, 1.3, -0.6], 42);
  if (t < T.shizu) return faceCam(H(a), a.yaw, 1.5, 0.22, 0.05, 36);
  if (t < T.future) return faceCam(H(b), b.yaw, 1.45, -0.2, 0.05, 36);
  if (t < T.dilCam) return C(lerp3([0.25, 1.65, 3.3], [0.2, 1.6, 2.8], seg(t, T.future, T.dilCam)), [0, 1.35, -0.6], 40);
  if (t < T.out) return C(lerp3(add(a.pos, [0.4, 1.5, 2.1]), add(a.pos, [0.25, 1.42, 1.4]), seg(t, T.dilCam, T.dil + 0.4)), add(a.pos, [0.05, 1.4, 0]), 40);
  return C(lerp3(add(a.pos, [0.25, 1.42, 1.4]), [0.3, 2.2, 5.6], seg(t, T.out, END - 0.2)), lerp3(add(a.pos, [0.05, 1.4, 0]), [0, 1.6, -1.0], seg(t, T.out, END - 0.2)), 40);
}

// ------------------------------------------------------------------ scene and composition
const Scene: React.FC<{ t: number }> = ({ t }) => {
  const w = story(t);
  const cam = camAt(t, w);
  const light = lightAt(t);
  return (
    <>
      <CameraRig cam={cam} />
      {light === "night" ? <NightSky /> : light === "inside" ? null : <OutdoorLight name={light} />}
      {w.set === "class" ? <Classroom /> : null}
      {w.set === "garden" ? <Garden t={t} lights={t >= T.saal ? 1 : t < T.truth ? 0.6 : 0.15} /> : null}
      {w.set === "future" ? <FutureRoom t={t} /> : null}
      {w.set === "park" ? <Park night={t >= T.raat} /> : null}
      {w.people.map((a, i) => <Person key={i} a={a} />)}
      <RoboActor a={w.robo} t={t} />
      {w.props}
      {w.signs}
    </>
  );
};

const CUTS = [1.25, T.wed, 4.0, 7.6, T.jai, T.biz, T.karz, T.sewa, T.bheja, T.gadg, T.shove0, T.robo, T.jo, T.usi, T.gian, T.charge, T.round1, T.round2, T.aakhir, T.zakhmi, T.jeet - 0.2, T.ab, T.papa, T.shizu, T.future, T.dilCam];
const shakeAt = (t: number) => Math.max(0, ...[T.fall0 + 0.3, T.fall1 + 0.25, T.fall2 + 0.25, T.biz].map((x) => 1 - Math.abs(t - x) / 0.22));

export const Nobita: React.FC = () => {
  const frame = useCurrentFrame(); const t = frame / FPS; const grade = gradeAt(t);
  const rewind = t >= T.rewind && t < T.truth; const shake = shakeAt(t);
  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <AbsoluteFill style={{ filter: gradeFilter(grade, frame), transform: layerTransform(frame, grade, rewind, shake) }}>
        <ThreeCanvas width={1080 * RES} height={1920 * RES} camera={{ fov: 40, position: [0, 2, 6] }}><Scene t={t} /></ThreeCanvas>
      </AbsoluteFill>
      <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 1920, transform: `scale(${RES})`, transformOrigin: "0 0" }}>
        <Overlay t={t} frame={frame} subs={SUBS} grade={grade} cuts={CUTS} flashes={[T.rewind, T.jump, T.dil]} blackDips={[T.raat, T.saal]} end={END} rewind={rewind} shake={shake * 0.4} />
        <div style={{ position: "absolute", top: 96, right: 54, fontFamily: "'Poppins', 'Noto Sans', sans-serif", fontWeight: 800, fontSize: 34, color: "rgba(255,255,255,0.88)", textShadow: "0 2px 10px rgba(0,0,0,0.7)", letterSpacing: 0.5 }}>@anshul_rathaur47</div>
      </div>
    </AbsoluteFill>
  );
};
