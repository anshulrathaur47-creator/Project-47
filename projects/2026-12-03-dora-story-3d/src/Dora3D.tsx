import * as THREE from "three";
import React, { useMemo } from "react";
import { ThreeCanvas } from "@remotion/three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { HLook, Human, MLook, Monkey, barkTex, canvasTex, dirtTex, hRest, lerp, mRest, nightSkyMat, plainMat, rng, seg, useGrass, useLeaves, woodTex } from "./Real";
import { Act, Blob, Cam, CameraRig, Grade, OutdoorLight, Overlay, Sub, V, add, arc, faceCam, gradeFilter, headOf, layerTransform, lerp3, rotY, yawTo } from "./Stage";
import { Bush } from "./Bear";

// "Dora andhi nahi thi, wo pagal thi" (reel DgeyVv-tx9O audio, 79 s): the cartoon-explorer fan theory, told with our own
// explorer girl (not the cartoon's design): a talking bag, a singing map, a monkey friend, a night escape, 25 years of
// wandering and a mad "humne kiya" dance at the end.
export const DURATION = 2422;
const FPS = 30;
const END = DURATION / FPS;

const SUBS: Sub[] = [
  [0.0, 1.84, "हम सबको लगता था कि डोरा अंधी थी"],
  [1.86, 5.86, "बहुत कुछ सामने होता था, पर फिर भी उसे कुछ नहीं दिखता था"],
  [5.92, 7.26, "लेकिन डोरा अंधी नहीं थी"],
  [7.3, 8.9, "वो पागल थी"],
  [9.28, 12.74, "हमने कभी नहीं सोचा कि डोरा एक बैग से बात करती थी"],
  [12.78, 15.06, "एक मैप उसके लिए गाना गाता था"],
  [15.08, 17.4, "और एक बंदर उसका बेस्ट फ्रेंड था"],
  [17.5, 19.82, "अब बंदर तक तो फिर भी मान सकते हैं"],
  [19.86, 22.12, "लेकिन एक बैग कैसे बात करने लगा?"],
  [22.16, 24.18, "और सबसे अजीब बात"],
  [24.22, 28.2, "ये सारी आवाज़ें सिर्फ़ डोरा को ही क्यों सुनाई देती थीं?"],
  [28.24, 31.94, "क्योंकि शायद वो बैग, मैप, बंदर कभी बोलते ही नहीं थे"],
  [32.0, 34.4, "ये सब डोरा की इमेजिनेशन थी"],
  [34.78, 36.86, "डोरा असल में कोई एक्सप्लोरर नहीं थी"],
  [36.9, 40.0, "वो एक मेंटल हॉस्पिटल से भागकर जंगल में भटक रही थी"],
  [40.04, 43.6, "तभी तो हर एपिसोड में बस रास्ता ढूँढती रहती थी"],
  [44.12, 46.5, "लेकिन एक बात तो माननी पड़ेगी"],
  [46.54, 49.22, "जिस लड़की को खुद घर का रास्ता नहीं मिल रहा था"],
  [49.26, 52.6, "उसने पूरी जनरेशन को रास्ता ढूँढना सिखा दिया"],
  [53.0, 53.86, "लेफ़्ट जाना है"],
  [53.88, 54.9, "राइट जाना है"],
  [54.92, 56.24, "मैप कैसे यूज़ करना है"],
  [56.28, 58.78, "और ज़रूरत पड़ने पर मदद कैसे माँगनी है"],
  [58.82, 61.36, "चाहे ज़िन्दगी में कितनी भी परेशानियाँ हों"],
  [61.4, 63.28, "अपनी मंज़िल की तरफ़ बढ़ते रहो"],
  [63.32, 65.34, "और अगर मंज़िल ना मिले"],
  [65.38, 68.06, "तो पच्चीस साल तक जंगल में घूमते रहो"],
  [68.1, 70.22, "जैसे ही मंज़िल मिल जाए"],
  [70.26, 72.8, "फिर पागल की तरह ये गाना गाओ"],
  [75.48, 79.4, "हमने किया! किया! हमने किया! ये!"],
];
const T = {
  saamne: 1.86, nahi: 5.92, pagal: 7.3, bag: 9.0, map: 12.78, monkey: 15.08, maan: 17.5, kaise: 19.86, ajeeb: 22.16, aawaz: 24.22, real: 28.24, imag: 32.0,
  explorer: 34.78, escape: 36.9, run: 38.3, loop: 40.04, maan2: 44.12, ghar: 46.54, teach: 49.26, left: 53.0, right: 53.88, mapUse: 54.92, help: 56.28,
  rain: 58.82, aage: 61.4, naMile: 63.32, years: 65.38, mila: 68.1, gaana: 70.26, party: 72.46,
};
const CUTS = [T.saamne, T.nahi, T.pagal, T.bag, T.map, T.monkey, T.maan, T.kaise, T.ajeeb, T.aawaz, T.real, T.imag, T.escape, T.run, T.loop, T.maan2, T.ghar, T.teach, T.help, T.rain, T.aage, T.naMile, T.years, T.mila, T.gaana, T.party];

type Mode = "classic" | "day" | "crazy" | "tense" | "reality" | "dream" | "night" | "warm" | "rain" | "lapse" | "golden";
const modeAt = (t: number): Mode =>
  t < T.nahi ? "classic" : t < T.pagal ? "day" : t < T.bag ? "crazy" : t < T.ajeeb ? "day" : t < T.real ? "tense" : t < T.imag ? "reality" : t < T.explorer ? "dream" :
  t < T.loop ? "night" : t < T.maan2 ? "day" : t < T.rain ? "warm" : t < T.aage ? "rain" : t < T.years ? "day" : t < T.mila ? "lapse" : "golden";
const gradeAt = (m: Mode): Grade => m === "classic" ? "sepia" : m === "crazy" || m === "tense" ? "slowmo" : m === "dream" || m === "warm" ? "memory" : m === "night" ? "night" : m === "golden" ? "golden" : "normal";
const LAPSE = ["morn", "noon", "eve", "sunset", "gloom"];
const presetAt = (m: Mode, t: number) => m === "classic" ? "noon" : m === "warm" ? "golden" : m === "rain" ? "gloom" : m === "golden" ? "golden" : m === "lapse" ? LAPSE[Math.floor(t / 0.22) % LAPSE.length] : m === "reality" ? "day" : "morn";

// ------------------------------------------------------------------ cast (our designs)
const GIRL: HLook = { skin: "#c8865a", hair: "#2a160c", hairStyle: "kidgirl", top: "#f0c020", topStyle: "shirt", bottom: "#2e6a5a", bottomStyle: "shorts", chappal: "plain" };
const GOWN: HLook = { skin: "#c8865a", hair: "#2a160c", hairStyle: "kidgirl", top: "#a8c8dc", topStyle: "frock", bottom: "#a8c8dc", bottomStyle: "shorts" };
const DS = 0.66;
const KIDS: HLook[] = [
  { skin: "#a87048", hair: "#160c06", hairStyle: "kid", top: "#d84a4a", topStyle: "shirt", bottom: "#2a3a6a", bottomStyle: "shorts" },
  { skin: "#d09a70", hair: "#3a2010", hairStyle: "kidgirl", top: "#8a5ad0", topStyle: "frock", bottom: "#8a5ad0", bottomStyle: "shorts" },
  { skin: "#8a5a38", hair: "#120a04", hairStyle: "kid", top: "#3aa060", topStyle: "shirt", bottom: "#c8a060", bottomStyle: "shorts" },
];
const KS = 0.56;
const VILLAGER: HLook = { skin: "#9a6440", hair: "#d8d8d8", hairStyle: "short", top: "#e8e0cc", topStyle: "kurta", bottom: "#e8e0cc", bottomStyle: "dhoti", turban: "#d8a020", moustache: "#e0e0e0", chappal: "plain" };
const GUARD: HLook = { skin: "#b07a50", hair: "#1a100a", hairStyle: "short", top: "#4a5a7a", topStyle: "shirt", bottom: "#2a3040", bottomStyle: "pants", cap: "#2a3040", moustache: "#1a100a" };
const CHIMP: MLook = { fur: "#7a5a42", furLow: "#5e4432", chest: "#e8d0a8", face: "#e8b8a0" };
const MS = 1.15;

// grey hair over 25 years
const hexLerp = (a: string, b: string, k: number) => { const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16); const c = [16, 8, 0].map((s) => Math.round(lerp((pa >> s) & 255, (pb >> s) & 255, k))); return "#" + c.map((x) => ("0" + x.toString(16)).slice(-2)).join(""); };
const ageAt = (t: number) => seg(t, T.years + 0.3, T.mila - 0.3);
const lookAt = (t: number): HLook => {
  if (t >= T.explorer && t < T.loop) return GOWN;
  const a = t >= T.mila ? 1 : t >= T.years ? Math.round(ageAt(t) * 6) / 6 : 0;
  if (a <= 0) return GIRL;
  return { ...GIRL, hair: hexLerp("#2a160c", "#dcdcdc", a), glasses: a > 0.5 ? "#2a2a2a" : undefined, worn: 0.5 * a };
};

// ------------------------------------------------------------------ places
const START: V = [0, 0, 0.6];
const LOG: V = [1.6, 0, 1.2];
const BAGSPOT: V = [1.55, 0, 1.78];
const MAPSPOT: V = [1.95, 0.72, 1.7];
const SIGN: V = [0, 0, -1.6];
const TEACH: V = [-1.8, 0, -0.3];
const KIDSPOTS: V[] = [[-2.65, 0, 1.05], [-1.8, 0, 1.3], [-0.95, 0, 1.05]];
const HOME: V = [5.6, 0, -7.6];
const DANCE: V = [4.6, 0, -5.9];
const HOSP: V = [-30, 0, -3.5];
const GATE: V = [-30, 0, 1.2];
const CHAIR: V = [-28.5, 0, 1.6];
const TREES: [number, number, number][] = [[-4.5, -3.5, 1.1], [-2.6, -6.0, 1.2], [1.6, -5.6, 1.1], [6.6, -3.0, 1.1], [-6.5, 0.5, 1.0], [-5.6, 4.6, 1.1], [5.2, 2.6, 1.15], [8.5, -8.5, 1.2], [-8.5, -6, 1.25], [2.4, -11.5, 1.3], [-4.5, -10.5, 1.2], [0.8, 9.0, 1.1], [-3.5, 9.5, 1.2], [4.5, 8.0, 1.1], [9.5, -1.5, 1.2], [3.6, -8.6, 0.95], [8.6, -5.0, 1.05], [-1.0, -8.6, 1.15],
  [-34, -7, 1.2], [-26, -7.5, 1.1], [-36, -1, 1.1], [-24, -2, 1.15], [-25.5, 5.5, 1.1], [-27, 7.5, 1.2], [-34.5, 4.5, 1.1]];
const BUSHES: [number, number, number, number][] = [[3.8, 3.8, 1.0, 1], [-3.4, 2.4, 0.9, 2], [2.6, -2.6, 0.9, 3], [-2.8, -2.2, 1.0, 4], [6.6, -6.4, 1.0, 5], [3.4, -6.8, 0.8, 6], [-25.8, 3.2, 1.0, 1], [-23.6, 4.8, 1.1, 2]];

// ------------------------------------------------------------------ props: talking bag, singing map
const mapTex = () => canvasTex("treasuremap", 256, (x, n, r) => {
  x.fillStyle = "#e8d4a0"; x.fillRect(0, 0, n, n);
  for (let i = 0; i < 400; i++) { x.fillStyle = `rgba(150,110,60,${r() * 0.12})`; x.fillRect(r() * n, r() * n, 6, 6); }
  x.strokeStyle = "#8a5a2a"; x.lineWidth = 5; x.setLineDash([12, 10]); x.beginPath(); x.moveTo(30, 220); x.bezierCurveTo(90, 120, 150, 230, 200, 70); x.stroke(); x.setLineDash([]);
  x.fillStyle = "#4a8a3a"; [[50, 60], [80, 40], [190, 190], [210, 160]].forEach(([a, b]) => { x.beginPath(); x.arc(a, b, 16, 0, 7); x.fill(); });
  x.strokeStyle = "#c8282a"; x.lineWidth = 9; x.beginPath(); x.moveTo(186, 56); x.lineTo(214, 84); x.moveTo(214, 56); x.lineTo(186, 84); x.stroke();
  x.fillStyle = "#3a6ac8"; x.beginPath(); x.moveTo(0, 120); x.bezierCurveTo(60, 100, 90, 150, 140, 130); x.lineTo(140, 145); x.bezierCurveTo(90, 165, 60, 115, 0, 135); x.fill();
});
const Eyes: React.FC<{ y: number; z: number; gap: number; r: number; open: number; look?: number }> = ({ y, z, gap, r, open, look = 0 }) => (
  <>{[-1, 1].map((s) => <group key={s} position={[s * gap, y, z]} scale={[1, Math.max(0.08, open), 1]}>
    <mesh><sphereGeometry args={[r, 16, 12]} /><meshStandardMaterial color="#ffffff" roughness={0.3} /></mesh>
    <mesh position={[look * r * 0.3, 0, r * 0.75]}><sphereGeometry args={[r * 0.45, 12, 10]} /><meshBasicMaterial color="#141010" /></mesh>
    <mesh position={[look * r * 0.3 - r * 0.12, r * 0.15, r * 1.02]}><sphereGeometry args={[r * 0.12, 8, 6]} /><meshBasicMaterial color="#ffffff" /></mesh>
  </group>)}</>
);
const Bag: React.FC<{ face: number; talk: number; blink?: number }> = ({ face, talk, blink = 1 }) => {
  const body = plainMat("#d8442a", 0.7), dark = plainMat("#a8301e", 0.7), strap = plainMat("#5a3020", 0.8);
  return (
    <group>
      <mesh material={body} position={[0, 0.24, 0]} scale={[0.2, 0.24, 0.12]}><sphereGeometry args={[1, 24, 18]} /></mesh>
      <mesh material={dark} position={[0, 0.36, 0.06]} rotation={[0.3, 0, 0]} scale={[0.19, 0.1, 0.08]}><sphereGeometry args={[1, 20, 12]} /></mesh>
      <mesh material={dark} position={[0, 0.13, 0.1]} scale={[0.12, 0.07, 0.04]}><sphereGeometry args={[1, 16, 10]} /></mesh>
      {[-1, 1].map((s) => <mesh key={s} material={strap} position={[s * 0.11, 0.25, -0.12]} rotation={[0, 0, 0]}><torusGeometry args={[0.12, 0.018, 6, 16, Math.PI]} /></mesh>)}
      <mesh material={strap} position={[0, 0.5, -0.02]} rotation={[0, 0, 0]}><torusGeometry args={[0.05, 0.012, 6, 12, Math.PI]} /></mesh>
      {face > 0 ? <group scale={face}>
        <Eyes y={0.29} z={0.105} gap={0.065} r={0.045} open={blink} />
        <mesh position={[0, 0.18, 0.118]} scale={[0.055, 0.012 + 0.05 * talk, 0.02]}><sphereGeometry args={[1, 16, 10]} /><meshBasicMaterial color="#3a0a0a" /></mesh>
      </group> : null}
    </group>
  );
};
const MapProp: React.FC<{ face: number; sing: number; t: number }> = ({ face, sing, t }) => {
  const tex = useMemo(() => mapTex(), []);
  const roll = plainMat("#c8a868", 0.8);
  return (
    <group>
      <mesh><planeGeometry args={[0.5, 0.36, 8, 2]} /><meshStandardMaterial map={tex} side={THREE.DoubleSide} roughness={0.9} /></mesh>
      {[-1, 1].map((s) => <mesh key={s} position={[s * 0.26, 0, 0.01]} material={roll}><cylinderGeometry args={[0.025, 0.025, 0.38, 12]} /></mesh>)}
      {face > 0 ? <group scale={face} position={[0, 0, 0.01]}>
        <Eyes y={0.05} z={0.02} gap={0.07} r={0.04} open={1} look={Math.sin(t * 2) * 0.5} />
        <mesh position={[0, -0.07, 0.03]} scale={[0.05, 0.01 + 0.045 * sing, 0.01]}><sphereGeometry args={[1, 16, 10]} /><meshBasicMaterial color="#3a0a0a" /></mesh>
      </group> : null}
    </group>
  );
};
const handMap = (up = false) => <group position={[0, -0.05, 0.08]} rotation={[up ? Math.PI : 0, 0, 0]} scale={0.55}><MapProp face={0} sing={0} t={0} /></group>;
const stick = <group position={[0, -0.02, 0]} rotation={[Math.PI / 2, 0, 0]}><mesh position={[0, -0.25, 0]}><cylinderGeometry args={[0.018, 0.02, 0.95, 8]} /><meshStandardMaterial color="#6a4a2a" roughness={0.9} /></mesh></group>;

// ------------------------------------------------------------------ actors
const hide = (p = hRest(), s = DS): Act => ({ pos: [0, -50, 0], yaw: 0, p, show: false, s });
const talkMouth = (t: number, sp = 13) => 0.2 + 0.5 * Math.abs(Math.sin(t * sp));
function girlAt(t: number): Act {
  const p = hRest(); p.phase = t * 8; p.smile = 0.5;
  const act = (pos: V, yaw: number): Act => ({ pos, yaw, p, s: DS });
  if (t < T.nahi) {    // "blind": hand over the eyes, searching, with everything right in front of her
    p.armR = [-1.55, -0.15]; p.elbowR = -2.3; p.headYaw = 0.65 * Math.sin(t * 1.6); p.eyes = 1.05; p.mouth = 0.3; p.smile = 0.3; p.brow = 1; p.lookY = 0.3;
    return act(START, 0);
  }
  if (t < T.pagal) { p.eyes = 1.15; p.brow = 0.6; p.smile = 0.6; return act(START, 0); }
  if (t < T.bag) {     // the crazy grin
    p.eyes = 1.25; p.smile = 1; p.mouth = 0.55; p.headRoll = 0.3 * Math.sin(t * 6); p.headYaw = 0.2 * Math.sin(t * 9); p.brow = -0.2; p.armR = [-0.6, 0.9]; p.armL = [-0.6, -0.9]; p.elbowR = -1.4; p.elbowL = -1.4;
    return act(START, 0);
  }
  if (t < T.explorer) {   // sitting on the log, chatting with her bag and map
    p.sit = 0.54; p.armL = [-0.5, 0.1]; p.elbowL = -0.9;
    const chat = (t > 9.28 && t < T.monkey) || (t > T.kaise && t < T.imag + 1.2);
    p.mouth = chat ? talkMouth(t) : 0.1; p.armR = chat ? [-0.9 + 0.3 * Math.sin(t * 4), 0.2 + 0.3 * Math.sin(t * 3)] : [-0.5, -0.1]; p.elbowR = -0.9; p.headPitch = 0.25; p.smile = 0.8; p.eyes = 0.95;
    if (t >= T.map && t < T.monkey) { p.headPitch = -0.1; p.headYaw = -0.3; p.smile = 1; p.eyes = 0.6; p.headRoll = 0.15 * Math.sin(t * 5); p.mouth = 0.3 + 0.3 * Math.abs(Math.sin(t * 6)); }
    if (t >= T.monkey && t < T.kaise) { p.armR = [-0.35, 1.25]; p.elbowR = -1.3; p.headYaw = -0.45; p.smile = 1; p.eyes = 0.5; p.headPitch = 0; }
    if (t >= T.real && t < T.imag) { p.armL = [-1.0 + 0.4 * Math.sin(t * 5), -0.4]; p.elbowL = -1.0; p.eyes = 1.0; p.smile = 0.9; }
    return act(LOG, 0);
  }
  if (t < T.escape) return hide(p);
  if (t < T.loop) {     // tiptoe out of the gate, then run into the dark trees
    const look = lookAt(t);
    if (t < T.run) { const k = seg(t, T.escape, T.run); p.walk = 0.6; p.phase = t * 5; p.armR = [-0.9, 0.3]; p.armL = [-0.9, -0.3]; p.elbowR = -1.5; p.elbowL = -1.5; p.headYaw = -0.5 * Math.sin(t * 2); p.eyes = 1.15; p.smile = 0.3; p.spine = 0.2;
      void look; return act(lerp3([-30, 0, -1.4], GATE, k), 0); }
    const k = (t - T.run) / (T.loop - T.run); const to: V = [-28.4, 0, 5.8]; p.walk = 1; p.phase = t * 13; p.armR = [-1.2, 0.2]; p.armL = [-1.2, -0.2]; p.smile = 1; p.mouth = 0.6; p.eyes = 1.1; p.spine = 0.15;
    return act(lerp3(GATE, to, k), yawTo(GATE, to));
  }
  if (t < T.maan2) {   // walks in circles around the signpost with the map
    const a = (t - T.loop) * 1.5; const pos: V = [SIGN[0] + Math.sin(a) * 1.25, 0, SIGN[2] + Math.cos(a) * 1.25];
    p.walk = 1; p.phase = t * 8; p.handR = handMap(); p.armR = [-1.1, -0.1]; p.elbowR = -0.8; p.headYaw = 0.5 * Math.sin(t * 2.2); p.brow = 1; p.smile = 0.2; p.mouth = 0.2;
    return act(pos, a + Math.PI / 2);
  }
  if (t < T.ghar) { p.smile = 0.9; p.eyes = 0.75; p.armL = [-0.2, 0.1]; return act([0, 0, -0.35], lerp(0.6, 0, seg(t, T.maan2, 44.8))); }
  if (t < T.teach) { p.sit = 1; p.armR = [-0.55, -0.1]; p.armL = [-0.55, 0.1]; p.elbowR = -2.3; p.elbowL = -2.3; p.smile = -0.4; p.brow = 1; p.eyes = 0.7; p.headPitch = 0.15; return act([0, 0, -0.9], 0.2); }
  if (t < T.rain) {     // the teacher
    p.handR = t < T.left || (t >= T.mapUse && t < T.help) ? handMap() : undefined; p.smile = 1; p.mouth = talkMouth(t, 10) * 0.8; p.eyes = 0.85;
    if (t < T.left) { p.armR = [-1.2 + 0.25 * Math.sin(t * 3), -0.1]; p.elbowR = -0.7; p.armL = [-0.3, 0.3]; }
    else if (t < T.right) { p.armL = [-0.2, -1.45]; p.elbowL = -0.1; p.headYaw = 0.5; }
    else if (t < T.mapUse) { p.armR = [-0.2, 1.45]; p.elbowR = -0.1; p.headYaw = -0.5; }
    else if (t < T.help) { p.armR = [-2.5, -0.1]; p.elbowR = -0.4; p.headPitch = -0.15; }
    else { p.armR = [-3.0, -0.1]; p.elbowR = -0.1; p.mouth = 0.4; }
    return act(TEACH, 0);
  }
  if (t < T.aage) {    // trudging through the rain
    const k = (t - T.rain) / (T.aage - T.rain); p.walk = 1; p.phase = t * 6.5; p.armR = [-2.6, -0.5]; p.armL = [-2.6, 0.5]; p.elbowR = -1.9; p.elbowL = -1.9; p.smile = -0.2; p.eyes = 0.6; p.brow = 1; p.spine = 0.2;
    return act(lerp3([0, 0, 4.4], [0, 0, 2.2], k), Math.PI);
  }
  if (t < T.naMile) {  // forward, determined
    const k = (t - T.aage) / (T.naMile - T.aage); const from: V = [0.5, 0, -0.9], to: V = [2.1, 0, -2.6]; p.walk = 1; p.phase = t * 8; p.smile = 0.8; p.eyes = 0.9; p.armR = [-0.2, -0.1];
    return act(lerp3(from, to, k), yawTo(from, to));
  }
  if (t < T.years) {   // map upside down at the fork
    p.handL = handMap(true); p.armL = [-0.95, 0.15]; p.elbowL = -0.5; p.armR = [-1.4, -0.2]; p.elbowR = -2.4; p.headRoll = 0.3; p.brow = 1; p.mouth = 0.3; p.smile = 0; p.eyes = 1.05;
    return act([0.2, 0, -0.75], 0.25);
  }
  if (t < T.mila) {    // 25 years of circles: greying, glasses, a stick, a bent back
    const age = ageAt(t); const a = (t - T.years) * 2.2; const pos: V = [SIGN[0] + Math.sin(a) * 1.25, 0, SIGN[2] + Math.cos(a) * 1.25];
    p.walk = 1; p.phase = t * lerp(9, 5, age); p.spine = 0.3 * age; p.handR = age > 0.35 ? stick : undefined; p.armR = age > 0.35 ? [-0.5, -0.1] : [0, -0.1]; p.elbowR = -0.4; p.smile = 0.2; p.eyes = 0.8; p.brow = 1;
    return act(pos, a + Math.PI / 2);
  }
  if (t < T.gaana) {   // there it is: the home on the hill
    const k = seg(t, T.mila, 69.6); const from: V = [3.4, 0, -4.2], to: V = [4.3, 0, -5.4]; p.walk = 1 - seg(t, 69.3, 69.6); p.phase = t * 5; p.spine = 0.3 * (1 - seg(t, 69.6, 70.0)); p.handR = stick; p.armR = [-0.5, -0.1]; p.elbowR = -0.4;
    if (t > 69.6) { p.armL = [-2.8, 0.4]; p.elbowL = -0.2; p.mouth = 0.8; p.smile = 1; p.eyes = 1.15; }
    return act(lerp3(from, to, k), yawTo(from, HOME));
  }
  // the mad victory dance
  const beat = Math.sin(t * Math.PI * 2 * 1.05); const hop = Math.max(0, beat) * 0.12;
  p.armR = [-2.7 + 0.4 * beat, 0.6 + 0.3 * beat]; p.armL = [-2.7 - 0.4 * beat, -0.6 - 0.3 * beat]; p.elbowR = -0.4; p.elbowL = -0.4; p.headRoll = 0.35 * beat; p.headYaw = 0.3 * Math.sin(t * 3.3);
  p.smile = 1; p.mouth = 0.4 + 0.4 * Math.abs(beat); p.eyes = 1.2; p.spine = -0.1;
  const spin = t > 76.5 && t < 77.6 ? (t - 76.5) / 1.1 * Math.PI * 2 : 0;
  return act(add(DANCE, [0.2 * Math.sin(t * 2.1), hop, 0]), yawTo(DANCE, [3.0, 0, -3.0]) + spin);
}

type Mon = { pos: V; yaw: number; pitch: number; p: ReturnType<typeof mRest>; show: boolean };
function monkeyAt(t: number, G: Act): Mon {
  const p = mRest(); p.scarf = "#2a9a5a"; const off: Mon = { pos: [0, -50, 0], yaw: 0, pitch: 0, p, show: false };
  if (t < T.nahi) { p.armR = [-2.8, 0.5 + 0.4 * Math.sin(t * 12)]; p.elbowR = -0.5; p.grin = 1; p.mouth = 0.5; p.headTilt = 0.3 * Math.sin(t * 4); return { pos: [0.5, 0, 1.25], yaw: -0.6, pitch: 0, p, show: true }; }
  if (t >= T.monkey && t < T.explorer) {
    const seat: V = [2.12, 0.34, 1.2];
    if (t < 15.9) { const k = seg(t, T.monkey, 15.9); return { pos: arc([3.1, 0, 1.7], seat, k, 0.55), yaw: -1.2, pitch: k < 1 ? 0.5 * Math.sin(Math.PI * k) : 0, p, show: true }; }
    p.grin = 1; p.eyes = 0.6;
    if (t >= T.maan && t < T.kaise) { p.fruit = true; p.armR = [-1.9, -0.2]; p.elbowR = -1.9; p.mouth = 0.4 + 0.3 * Math.sin(t * 9); p.headPitch = 0.12 * Math.sin(t * 5); }
    if (t >= T.real && t < T.imag) { p.grin = 0; p.eyes = 0.8; p.armL = [-2.6, 0.2]; p.elbowL = -2.2 + 0.4 * Math.sin(t * 14); p.headYaw = 0.9; return { pos: seat, yaw: 1.4, pitch: 0, p, show: true }; }   // just a monkey, scratching, looking away
    return { pos: seat, yaw: -0.25, pitch: 0, p, show: true };
  }
  if (t >= T.teach && t < T.rain) { p.grin = 0.8; p.headYaw = 0.3 * Math.sin(t * 2); if (t >= T.help) { p.armR = [-3.0, -0.1]; p.elbowR = -0.1; } return { pos: [-1.15, 0, -0.45], yaw: 0.2, pitch: 0, p, show: true }; }
  if (t >= T.rain && t < T.aage) { const ph = ((t - T.rain) * 2.2) % 1; const b = add(G.pos, [0.45, 0, 0.7]); p.armR = [-2.8, -0.3]; p.armL = [-2.8, 0.3]; p.elbowR = -1.6; p.elbowL = -1.6; return { pos: add(b, [0, Math.sin(Math.PI * ph) * 0.18, 0]), yaw: Math.PI, pitch: 0.3, p, show: true }; }
  if (t >= T.naMile && t < T.mila) { p.armR = [-1.6, 0.9]; p.armL = [-1.6, -0.9]; p.elbowR = -1.2; p.elbowL = -1.2; p.brow = 1; p.mouth = 0.3;
    if (t >= T.years) { const age = ageAt(t); p.headPitch = 0.3 * age; p.eyes = 1 - 0.4 * age; return { pos: [0.9, 0, -1.6], yaw: -0.8, pitch: 0, p, show: true }; }
    return { pos: [0.75, 0, -0.55], yaw: -0.6, pitch: 0, p, show: true }; }
  if (t >= T.gaana) { const beat = Math.sin(t * Math.PI * 2 * 1.05 + 1); const a = t * 1.6; p.grin = 1; p.mouth = 0.6; p.armR = [-2.8, 0.5 * beat]; p.armL = [-2.8, -0.5 * beat]; p.elbowR = -0.4; p.elbowL = -0.4;
    return { pos: add(DANCE, [Math.cos(a) * 0.95, Math.max(0, beat) * 0.3, Math.sin(a) * 0.95]), yaw: -a, pitch: 0, p, show: true }; }
  return off;
}

type Prop = { pos: V; yaw: number; face: number; talk: number; show: boolean; rx?: number };
function bagAt(t: number, G: Act): Prop {
  const onBack = (): Prop => ({ pos: add(G.pos, rotY([0, 0.52 * DS + (G.p.sit > 0.5 ? -0.3 : 0), -0.2 * DS], G.yaw)), yaw: G.yaw + Math.PI, face: 0, talk: 0, show: true });
  if (t < T.bag) return { ...onBack(), face: t < T.nahi ? 0.8 : 0 };
  if (t < T.explorer) {
    const talking = (t > 9.6 && t < T.map) || (t >= T.kaise && t < T.ajeeb) || (t >= T.aawaz && t < T.real - 0.8);
    const face = t >= T.real && t < T.imag ? 0 : t >= T.imag ? seg(t, T.imag + 0.3, T.imag + 0.8) : 1;
    return { pos: BAGSPOT, yaw: t >= T.kaise && t < T.ajeeb ? 0.35 : t < T.map ? 2.0 : Math.PI, face, talk: talking && face > 0 ? Math.abs(Math.sin(t * 11)) : 0, show: true };
  }
  if (t < T.loop) return { ...onBack(), show: false };
  if (t >= T.teach && t < T.rain) return { pos: [-2.25, 0, -0.55], yaw: 0.4, face: 0, talk: 0, show: true };
  if (t >= T.gaana) { const beat = Math.sin(t * Math.PI * 2 * 1.05 + 2); const a = t * 1.6 + 2.1; return { pos: add(DANCE, [Math.cos(a) * 1.15, Math.max(0, beat) * 0.35, Math.sin(a) * 1.15]), yaw: -a + Math.PI / 2, face: 1, talk: 0.4 + 0.6 * Math.abs(beat), show: true }; }
  return onBack();
}
function mapAt(t: number): Prop {
  if (t < T.nahi) return { pos: [0.12, 0.012, 1.05], yaw: 0, face: 0.9, talk: 0.3 * Math.abs(Math.sin(t * 6)), show: true, rx: -Math.PI / 2 };
  if (t >= T.map && t < T.explorer) {
    if (t >= T.real && t < T.imag) return { pos: [1.95, 0.012, 1.75], yaw: 0.3, face: 0, talk: 0, show: true, rx: -Math.PI / 2 };   // just paper on the ground
    const k = seg(t, T.map, T.map + 0.6); const face = t >= T.imag ? seg(t, T.imag + 0.3, T.imag + 0.8) : 1;
    const sing = t < T.monkey || t >= T.imag + 0.8 ? Math.abs(Math.sin(t * 7)) : 0.1;
    const spot = t < T.monkey ? MAPSPOT : lerp3(MAPSPOT, [1.05, 0.95, 1.55], seg(t, T.monkey, T.monkey + 0.6)); return { pos: add(lerp3(add(BAGSPOT, [0, 0.4, 0]), spot, k), [0, 0.04 * Math.sin(t * 3), 0]), yaw: yawTo(spot, [LOG[0], 0, LOG[2]]) + 0.1 * Math.sin(t * 2), face: t >= T.imag ? face : 1, talk: sing, show: true, rx: 0.15 * Math.sin(t * 4) };
  }
  if (t >= T.gaana) { const a = t * 1.6 + 4.2; return { pos: add(DANCE, [Math.cos(a) * 1.2, 1.1 + 0.15 * Math.sin(t * 5), Math.sin(a) * 1.2]), yaw: -a + Math.PI / 2, face: 1, talk: Math.abs(Math.sin(t * 7)), show: true, rx: 0.3 * Math.sin(t * 3) }; }
  return { pos: [0, -50, 0], yaw: 0, face: 0, talk: 0, show: false };
}
function othersAt(t: number, G: Act): Act[] {
  const out: Act[] = [];
  // the villager who sees a girl chatting with a bag
  if (t >= T.aawaz && t < T.real) {
    const p = hRest(); p.phase = t * 6.5; const from: V = [-0.2, 0, 4.6], stop: V = [0.0, 0, 2.5], to: V = [0.1, 0, -1.6];
    let pos: V, yaw = Math.PI; const k1 = seg(t, T.aawaz, 25.7), k2 = seg(t, 27.4, T.real + 0.6);
    if (t < 25.7) { pos = lerp3(from, stop, k1); p.walk = 1; } else if (t < 27.4) { pos = stop; p.headYaw = -0.9; p.armR = [-2.4, -0.2]; p.elbowR = -2.2 + 0.3 * Math.sin(t * 12); p.brow = 1; p.mouth = 0.4; p.eyes = 1.15; } else { pos = lerp3(stop, to, k2); p.walk = 1; p.headYaw = -0.5; }
    p.armL = t < 25.7 || t > 27.4 ? [-2.8, -0.35] : [-2.8, -0.35]; p.elbowL = -2.0;   // steadies the basket on his head
    out.push({ pos, yaw, p, s: 1 });
  }
  // the sleeping guard at the gate
  if (t >= T.explorer && t < T.loop) { const p = hRest(); p.sit = 0.55; p.eyes = 0.05; p.headPitch = 0.45 + 0.04 * Math.sin(t * 2); p.headRoll = 0.15; p.mouth = 0.3; p.armR = [-0.4, -0.1]; p.armL = [-0.4, 0.1]; p.elbowR = -1.2; p.elbowL = -1.2; out.push({ pos: CHAIR, yaw: -0.5, p, s: 1 }); }
  // the class
  if (t >= T.teach && t < T.rain) {
    KIDSPOTS.forEach((pos, i) => {
      const p = hRest(); p.sit = 1; p.armR = [-0.4, -0.1]; p.armL = [-0.4, 0.1]; p.elbowR = -0.9; p.elbowL = -0.9; p.smile = 0.8; p.eyes = 0.9; p.headPitch = -0.15;
      if (t >= T.left && t < T.right) p.headYaw = -0.7; if (t >= T.right && t < T.mapUse) p.headYaw = 0.7;
      if (t >= T.help + 0.4 + i * 0.15) { p.armR = [-3.0, -0.1]; p.elbowR = -0.1; p.mouth = 0.4; p.smile = 1; }
      out.push({ pos, yaw: yawTo(pos, TEACH), p, s: KS });
    });
  }
  void G;
  return out;
}
const otherLook = (t: number, i: number) => (t >= T.aawaz && t < T.real ? VILLAGER : t >= T.explorer && t < T.loop ? GUARD : KIDS[i % 3]);

// ------------------------------------------------------------------ camera
function camAt(t: number, G: Act): Cam {
  const h = headOf(G);
  if (t < T.saamne) return { pos: lerp3([0.6, 0.8, 3.6], [0.5, 0.8, 3.2], seg(t, 0, T.saamne)), target: [0.15, 0.6, 0.8], fov: 44 };
  if (t < T.nahi) return { pos: lerp3([1.5, 1.7, 2.7], [1.3, 1.5, 2.4], seg(t, T.saamne, T.nahi)), target: [0.15, 0.3, 0.9], fov: 44 };
  if (t < T.pagal) return faceCam(h, 0, lerp(1.1, 0.9, seg(t, T.nahi, T.pagal)), 0.1, 0, 34);
  if (t < T.bag) return { ...faceCam(h, 0, lerp(1.0, 0.7, seg(t, T.pagal, T.bag)), -0.15, -0.05, 40), roll: 0.28 };
  if (t < T.map) return { pos: [2.9, 0.8, 3.0], target: [1.6, 0.42, 1.5], fov: 44 };
  if (t < T.monkey) return { pos: lerp3([1.95, 0.95, 0.35], [1.95, 0.9, 0.55], seg(t, T.map, T.monkey)), target: MAPSPOT, fov: 40 };     // over her shoulder at the singing map
  if (t < T.maan) return { pos: [1.85, 0.85, 3.5], target: [1.8, 0.55, 1.2], fov: 40 };
  if (t < T.kaise) return { pos: [2.55, 0.62, 2.1], target: [2.12, 0.62, 1.2], fov: 38 };
  if (t < T.ajeeb) return { pos: lerp3([1.85, 0.4, 2.75], [1.75, 0.36, 2.5], seg(t, T.kaise, T.ajeeb)), target: add(BAGSPOT, [0, 0.22, 0]), fov: 40, roll: -0.15 };
  if (t < T.aawaz) return faceCam(h, 0, lerp(1.2, 0.85, seg(t, T.ajeeb, T.aawaz)), 0.15, 0, 34);
  if (t < T.real) return { pos: [-3.0, 1.5, 4.2], target: [0.9, 0.7, 1.6], fov: 50 };
  if (t < T.imag) return { pos: [3.3, 1.0, 2.7], target: [1.8, 0.45, 1.4], fov: 42 };
  if (t < T.explorer) return { pos: lerp3([3.0, 1.0, 2.6], [3.9, 1.6, 3.6], seg(t, T.imag, T.explorer)), target: [1.8, 0.5, 1.4], fov: 42 };
  if (t < T.escape) return { pos: lerp3([-27.6, 1.3, 7.5], [-28.6, 1.6, 5.0], seg(t, T.explorer, T.escape)), target: [-30, 1.9, -2.5], fov: 44 };
  if (t < T.run) return { pos: [-28.9, 0.55, 3.4], target: [-29.9, 0.6, 0.2], fov: 46 };
  if (t < T.loop) return { pos: [-26.6, 1.0, 7.4], target: lerp3([-29.6, 0.6, 2.2], [-27.9, 0.55, 5.0], seg(t, T.run, T.loop)), fov: 48, roll: 0.15 };
  if (t < T.maan2) return { pos: [0.6, 6.2, 0.9], target: [0, 0, -1.5], fov: 48 };
  if (t < T.ghar) return faceCam(h, G.yaw, 1.2, 0.2, 0, 36);
  if (t < T.teach) return { pos: [1.2, 0.9, 1.0], target: [0, 0.5, -1.2], fov: 42 };
  if (t < T.help) return { pos: lerp3([-1.8, 1.3, 3.5], [-1.8, 1.25, 3.2], seg(t, T.teach, T.help)), target: [-1.8, 0.55, -0.1], fov: 46 };
  if (t < T.rain) return { pos: [0.3, 1.1, -1.1], target: [-1.8, 0.6, 0.6], fov: 50 };
  if (t < T.aage) return { pos: add(G.pos, [0.6, 0.5, -2.6]), target: add(G.pos, [0, 0.55, 0]), fov: 48 };
  if (t < T.naMile) return { pos: add(G.pos, rotY([0.3, 0.2, 1.4], G.yaw)), target: add(G.pos, [0, 0.75, 0]), fov: 48 };
  if (t < T.years) return faceCam(h, 0.25, 1.15, -0.2, 0, 38);
  if (t < T.mila) return { pos: [2.6, 1.8, 2.6], target: [0, 0.5, -1.5], fov: 44 };
  if (t < T.gaana) { const k = seg(t, T.mila, T.gaana); return { pos: lerp3([2.4, 0.8, -2.7], [3.0, 0.9, -3.4], k), target: [5.4, 1.0, -7.4], fov: 44 }; }
  if (t < T.party) return { pos: [3.3, 0.85, -3.4], target: [4.7, 0.6, -6.1], fov: 44 };
  const a = 0.95 + (t - T.party) * 0.16; const r = lerp(2.6, 3.6, seg(t, 77, END));
  return { pos: [DANCE[0] + Math.sin(a) * -r * 0.6 - 0.6, lerp(0.9, 2.2, seg(t, 77, END)), DANCE[2] + Math.cos(a) * r], target: add(DANCE, [0, 0.6, 0]), fov: 44 };
}

// ------------------------------------------------------------------ world
const Night: React.FC = () => {
  const sky = useMemo(() => nightSkyMat(), []);
  return (
    <>
      <mesh material={sky}><sphereGeometry args={[150, 32, 16]} /></mesh>
      <fog attach="fog" args={["#0a1020", 8, 60]} />
      <ambientLight intensity={0.45} color="#8090c0" />
      <hemisphereLight args={["#4a5a90", "#101018", 0.5]} />
      <directionalLight position={[-20, 30, 10]} intensity={1.3} color="#9ab0ff" />
      <directionalLight position={[10, 6, 20]} intensity={0.6} color="#8aa0e0" />
      <mesh position={[-60, 40, -90]}><sphereGeometry args={[4, 24, 16]} /><meshBasicMaterial color="#f0f0e0" fog={false} /></mesh>
      <pointLight position={[-27.6, 2.6, 5.2]} intensity={2.5} distance={9} color="#b8c8ff" />
    </>
  );
};
const World: React.FC<{ t: number; mode: Mode }> = ({ t, mode }) => {
  const ground = useMemo(() => new THREE.MeshStandardMaterial({ map: dirtTex(50, "#6e6a40"), roughness: 1, color: "#ffffff" }), []);
  const bark = useMemo(() => new THREE.MeshStandardMaterial({ map: barkTex(1, 3), roughness: 0.95, color: "#ffffff" }), []);
  const logM = useMemo(() => new THREE.MeshStandardMaterial({ map: woodTex(), color: "#9a7650", roughness: 0.9 }), []);
  const leaves = useLeaves(TREES.map(([x, z, s]) => ({ c: [x, 4.4 * s, z] as V, r: 1.7 * s, n: 220 })), 71, 0.3);
  const onPath = (x: number, z: number) => (Math.abs(x) < 0.5 && z > -1.4) || (z < -1.2 && Math.abs(Math.abs(x) - (-z - 1.2) * 0.75) < 0.45 && z > -9);
  const grass = useGrass(2600, 29, (r) => {
    const x = -11 + r() * 22, z = -11 + r() * 22;
    const near = (c: V, rad: number) => Math.hypot(x - c[0], z - c[2]) < rad;
    if (onPath(x, z) || near(LOG, 0.9) || near(TEACH, 1.0) || near(SIGN, 1.7) || near(HOME, 1.8) || near(DANCE, 1.6) || near([-1.8, 0, 1.2], 1.2)) return null;
    return [x, z];
  }, 0.3, "#7a9040");
  const night = mode === "night";
  const flag = Math.sin(t * 6) * 0.15;
  return (
    <group>
      {night ? <Night /> : <OutdoorLight name={presetAt(mode, t)} focus={[1, 0, -1]} />}
      {!night ? <directionalLight position={[-3, 4, 8]} intensity={mode === "rain" ? 0.4 : 0.7} color="#ffe8d0" /> : null}
      <mesh rotation={[-Math.PI / 2, 0, 0]} material={ground}><planeGeometry args={[200, 200]} /></mesh>
      <primitive object={grass} />
      {/* paths: the trail and its fork */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, 3.0]}><planeGeometry args={[0.9, 9]} /><meshStandardMaterial color="#8a7454" roughness={1} transparent opacity={0.75} /></mesh>
      {[-1, 1].map((s) => <mesh key={"fk" + s} rotation={[-Math.PI / 2, 0, -s * 0.64]} position={[s * 2.6, 0.005, -4.6]}><planeGeometry args={[0.85, 9]} /><meshStandardMaterial color="#8a7454" roughness={1} transparent opacity={0.75} /></mesh>)}
      {/* signpost with two arrows */}
      <group position={SIGN}>
        <mesh material={logM} position={[0, 0.75, 0]}><cylinderGeometry args={[0.05, 0.06, 1.5, 8]} /></mesh>
        {[-1, 1].map((s) => <group key={"ar" + s} position={[s * 0.28, 1.25 - (s > 0 ? 0.2 : 0), 0.04]} rotation={[0, 0, s * 0.08]}>
          <mesh material={plainMat("#c89858", 0.8)}><boxGeometry args={[0.5, 0.14, 0.03]} /></mesh>
          <mesh position={[s * 0.3, 0, 0]} rotation={[0, 0, -s * Math.PI / 2]} material={plainMat("#c89858", 0.8)}><coneGeometry args={[0.1, 0.12, 3]} /></mesh>
        </group>)}
      </group>
      {/* fallen log seat */}
      <mesh position={[LOG[0] + 0.1, 0.17, LOG[2] - 0.05]} rotation={[0, 0, Math.PI / 2]} material={logM}><cylinderGeometry args={[0.17, 0.19, 1.6, 14]} /></mesh>
      {TREES.map(([x, z, s], k) => <mesh key={"tr" + k} position={[x, 2.0 * s, z]} material={bark}><cylinderGeometry args={[0.18 * s, 0.3 * s, 4.0 * s, 10]} /></mesh>)}
      <primitive object={leaves} />
      {BUSHES.map(([x, z, s, sd], k) => <group key={"bu" + k} position={[x, 0, z]}><Bush s={s} seed={sd} /></group>)}
      {[[-60, -90, 30], [10, -110, 42], [70, -85, 30], [-90, 20, 36], [90, 30, 34], [-20, 100, 40]].map(([x, z, r], k) => <mesh key={"hill" + k} position={[x, -r * 0.72, z]} scale={[r * 1.6, r, r]} material={plainMat("#4e6238", 1)}><sphereGeometry args={[1, 24, 12]} /></mesh>)}
      {/* home on the hill: hut, thatch, flag */}
      <group position={HOME}>
        <mesh position={[0, -1.4, 0]} scale={[3.2, 1.6, 3.2]} material={plainMat("#5e7a3a", 1)}><sphereGeometry args={[1, 24, 12]} /></mesh>
        <mesh position={[0, 0.65, 0]} material={plainMat("#e8d8b8", 0.9)}><cylinderGeometry args={[0.95, 1.0, 1.3, 20]} /></mesh>
        <mesh position={[0, 1.75, 0]} material={plainMat("#b8903a", 1)}><coneGeometry args={[1.35, 1.1, 20]} /></mesh>
        <mesh position={[0, 0.5, 0.97]} rotation={[0, 0, 0]}><planeGeometry args={[0.5, 0.95]} /><meshStandardMaterial color="#6a3a1a" /></mesh>
        <mesh position={[0, 2.8, 0]} material={logM}><cylinderGeometry args={[0.025, 0.025, 1.4, 6]} /></mesh>
        <mesh position={[0.25, 3.25, 0]} rotation={[0, flag, 0]}><planeGeometry args={[0.5, 0.32]} /><meshBasicMaterial color="#e83a3a" side={THREE.DoubleSide} /></mesh>
      </group>
      {/* the hospital, far to the west */}
      <group position={HOSP}>
        <mesh position={[0, 1.7, 0]} material={plainMat("#d8dce0", 0.8)}><boxGeometry args={[8, 3.4, 4]} /></mesh>
        <mesh position={[0, 3.5, 0]} material={plainMat("#8a9098", 0.8)}><boxGeometry args={[8.3, 0.2, 4.3]} /></mesh>
        {[-3, -1.6, 1.6, 3].map((x, k) => [1.1, 2.5].map((y, j) => <group key={k + "_" + j} position={[x, y, 2.01]}>
          <mesh><planeGeometry args={[0.8, 0.8]} /><meshBasicMaterial color={(k + j) % 3 === 0 ? "#ffe8a0" : "#28384a"} toneMapped={false} /></mesh>
          {[-0.25, 0, 0.25].map((bx) => <mesh key={bx} position={[bx, 0, 0.03]}><boxGeometry args={[0.04, 0.82, 0.04]} /><meshStandardMaterial color="#3a3a40" metalness={0.6} /></mesh>)}
        </group>))}
        <mesh position={[0, 1.0, 2.02]}><planeGeometry args={[1.2, 2.0]} /><meshBasicMaterial color="#ffe0a0" toneMapped={false} /></mesh>
        <group position={[0, 3.0, 2.06]}><mesh><planeGeometry args={[1.6, 0.7]} /><meshBasicMaterial color="#f8f8f8" toneMapped={false} /></mesh>
          <mesh position={[0, 0, 0.01]}><planeGeometry args={[0.42, 0.12]} /><meshBasicMaterial color="#e02020" toneMapped={false} /></mesh><mesh position={[0, 0, 0.01]}><planeGeometry args={[0.12, 0.42]} /><meshBasicMaterial color="#e02020" toneMapped={false} /></mesh></group>
        <pointLight position={[0, 2.2, 3.4]} intensity={3} distance={9} color="#ffd8a0" />
      </group>
      {/* boundary wall and gate */}
      {[-1, 1].map((s) => <group key={"wall" + s}>
        <mesh position={[GATE[0] + s * 3.0, 0.6, GATE[2]]} material={plainMat("#b8b0a4", 0.9)}><boxGeometry args={[4.6, 1.2, 0.25]} /></mesh>
        <mesh position={[GATE[0] + s * 0.75, 0.85, GATE[2]]} material={plainMat("#a8a094", 0.9)}><boxGeometry args={[0.35, 1.7, 0.35]} /></mesh>
        <group position={[GATE[0] + s * 0.52, 0, GATE[2] + 0.05]} rotation={[0, s * 0.9, 0]}>{[0, 1, 2, 3].map((b) => <mesh key={b} position={[-s * (0.08 + b * 0.12), 0.65, 0]}><boxGeometry args={[0.03, 1.3, 0.03]} /><meshStandardMaterial color="#2a2a30" metalness={0.7} /></mesh>)}</group>
      </group>)}
      <mesh position={[CHAIR[0], 0.22, CHAIR[2] - 0.05]} material={plainMat("#6a4a2a", 0.8)}><boxGeometry args={[0.5, 0.06, 0.5]} /></mesh>
      <group position={[GATE[0] + 1.6, 0, GATE[2] + 0.6]}><mesh position={[0, 1.5, 0]}><cylinderGeometry args={[0.04, 0.05, 3, 8]} /><meshStandardMaterial color="#2a2a30" /></mesh><mesh position={[0, 3.0, 0]}><sphereGeometry args={[0.16, 12, 8]} /><meshBasicMaterial color="#fff0c0" toneMapped={false} /></mesh>{night ? <pointLight position={[0, 2.8, 0]} intensity={4} distance={7} color="#ffd890" /> : null}</group>
    </group>
  );
};

// confetti for the party
const CONF = Array.from({ length: 70 }, (_, i) => { const r = rng(900 + i); return { x: (r() - 0.5) * 3.4, z: (r() - 0.5) * 3.4, sp: 0.5 + r() * 0.6, ph: r() * 3, c: ["#ff4a6a", "#ffd020", "#3ad0ff", "#6aff6a", "#ff8a20", "#c060ff"][i % 6], rot: r() * 6 }; });
const Confetti: React.FC<{ t: number }> = ({ t }) => {
  if (t < T.party + 3.0) return null;
  const a = t - (T.party + 3.0);
  return <>{CONF.map((c, i) => { const y = 3.2 - ((a * c.sp + c.ph) % 3.2); return <mesh key={i} position={[DANCE[0] + c.x + 0.1 * Math.sin(a * 3 + i), y, DANCE[2] + c.z]} rotation={[a * 4 + c.rot, a * 3 + i, 0]}><planeGeometry args={[0.06, 0.035]} /><meshBasicMaterial color={c.c} side={THREE.DoubleSide} toneMapped={false} /></mesh>; })}</>;
};

const Scene: React.FC<{ t: number }> = ({ t }) => {
  const mode = modeAt(t);
  const G = girlAt(t);
  const M = monkeyAt(t, G);
  const bag = bagAt(t, G);
  const map = mapAt(t);
  const others = othersAt(t, G);
  const human = (a: Act, look: HLook, key: string) => a.show === false ? null : (
    <group key={key}><group position={a.pos} rotation={[0, a.yaw, 0]} scale={a.s ?? 1}><Human look={look} p={a.p} /></group><Blob at={[a.pos[0], 0, a.pos[2]]} sx={0.6 * (a.s ?? 1)} /></group>
  );
  return (
    <>
      <CameraRig cam={camAt(t, G)} />
      <World t={t} mode={mode} />
      {human(G, lookAt(t), "girl")}
      {others.map((o, i) => <React.Fragment key={"o" + i}>{human(o, otherLook(t, i), "o" + i)}
        {t >= T.aawaz && t < T.real ? <group position={add(headOf(o), [0, 0.2, 0])}><mesh><cylinderGeometry args={[0.24, 0.16, 0.16, 14]} /><meshStandardMaterial color="#b8904a" roughness={0.9} /></mesh></group> : null}</React.Fragment>)}
      {M.show ? <group position={M.pos} rotation={[0, M.yaw, 0]}><group rotation={[M.pitch, 0, 0]} scale={MS}><Monkey look={CHIMP} p={M.p} /></group></group> : null}
      {M.show && M.pos[1] < 0.05 ? <Blob at={M.pos} sx={0.4} /> : null}
      {bag.show ? <group position={bag.pos} rotation={[0, bag.yaw, 0]} scale={DS * 1.15}><Bag face={bag.face} talk={bag.talk} blink={Math.sin(t * 2.3) > 0.97 ? 0.1 : 1} /></group> : null}
      {map.show ? <group position={map.pos} rotation={[map.rx ?? 0, map.yaw, 0]}><MapProp face={map.face} sing={map.talk} t={t} /></group> : null}
      <Confetti t={t} />
    </>
  );
};

// ------------------------------------------------------------------ 2D: emoji signs, rain, TV frame
type Sg = { t: number; e: string; x: number; y: number; s?: number; d?: number; over?: string };
const SIGNS: Sg[] = [
  { t: 1.46, e: "👁️", x: 760, y: 420, s: 150, d: 1.3, over: "🚫" },
  { t: 2.66, e: "👇", x: 560, y: 760, s: 150, d: 1.6 },
  { t: 6.68, e: "👀", x: 780, y: 430, s: 150, d: 1.0 },
  { t: 7.96, e: "🤪", x: 790, y: 420, s: 170, d: 1.0 }, { t: 8.3, e: "🌀", x: 290, y: 470, s: 150, d: 0.8 },
  { t: 12.08, e: "💬", x: 760, y: 560, s: 150, d: 0.9 },
  { t: 14.3, e: "🎶", x: 780, y: 520, s: 150, d: 1.0 },
  { t: 16.3, e: "💛", x: 700, y: 560, s: 150, d: 1.1 },
  { t: 19.16, e: "👍", x: 300, y: 560, s: 150, d: 0.8 },
  { t: 21.08, e: "🤔", x: 780, y: 460, s: 160, d: 1.0 },
  { t: 25.1, e: "👂", x: 780, y: 520, s: 140, d: 0.9 }, { t: 27.0, e: "❓", x: 300, y: 430, s: 170, d: 1.1 },
  { t: 30.96, e: "💬", x: 760, y: 520, s: 150, d: 1.0, over: "🚫" },
  { t: 32.6, e: "💭", x: 720, y: 440, s: 190, d: 1.6 },
  { t: 35.86, e: "🧭", x: 760, y: 460, s: 150, d: 1.0, over: "🚫" },
  { t: 37.58, e: "🏥", x: 540, y: 380, s: 170, d: 0.8 },
  { t: 38.3, e: "🏃‍♀️", x: 780, y: 560, s: 150, d: 1.0 },
  { t: 41.38, e: "📺", x: 800, y: 380, s: 140, d: 0.9 }, { t: 42.6, e: "❓", x: 280, y: 420, s: 150, d: 0.9 },
  { t: 45.0, e: "🙌", x: 780, y: 460, s: 150, d: 1.2 },
  { t: 47.82, e: "🏠", x: 780, y: 470, s: 150, d: 1.2, over: "❓" },
  { t: 51.86, e: "🎓", x: 780, y: 430, s: 150, d: 1.0 },
  { t: 53.04, e: "⬅️", x: 230, y: 640, s: 170, d: 0.8 },
  { t: 53.88, e: "➡️", x: 850, y: 640, s: 170, d: 0.9 },
  { t: 54.92, e: "🗺️", x: 780, y: 420, s: 160, d: 1.1 },
  { t: 57.6, e: "🙋", x: 780, y: 440, s: 150, d: 1.1 },
  { t: 60.8, e: "⛈️", x: 760, y: 380, s: 160, d: 0.9 },
  { t: 62.0, e: "🏁", x: 780, y: 430, s: 150, d: 1.1 },
  { t: 64.94, e: "🤷", x: 790, y: 470, s: 150, d: 0.9 },
  { t: 66.12, e: "⏳", x: 780, y: 420, s: 150, d: 1.6 },
  { t: 69.46, e: "🏡", x: 760, y: 360, s: 170, d: 0.9 },
  { t: 70.74, e: "🤪", x: 300, y: 420, s: 160, d: 0.8 }, { t: 71.84, e: "🎤", x: 790, y: 460, s: 150, d: 0.9 },
  { t: 75.5, e: "🎉", x: 260, y: 400, s: 160, d: 1.2 }, { t: 76.7, e: "🎊", x: 820, y: 420, s: 160, d: 1.0 }, { t: 77.8, e: "🎉", x: 540, y: 330, s: 180, d: 1.4 },
];
const Signs: React.FC<{ t: number }> = ({ t }) => (
  <>
    {SIGNS.map((g, i) => {
      const d = g.d ?? 1.2; const a = t - g.t; if (a < 0 || a > d) return null;
      const pop = a < 0.25 ? (() => { const x = a / 0.25 - 1; return 1 + 2.6 * x ** 3 + 1.6 * x ** 2; })() : 1;
      const op = Math.min(1, (d - a) / 0.25); const s = g.s ?? 140;
      return (
        <div key={i} style={{ position: "absolute", left: g.x - s / 2, top: g.y - s / 2 - a * 30, width: s, height: s, fontSize: s * 0.82, lineHeight: `${s}px`, textAlign: "center", transform: `scale(${pop})`, opacity: op, fontFamily: "'Noto Color Emoji'", filter: "drop-shadow(0 6px 10px rgba(0,0,0,0.45))" }}>
          {g.e}{g.over ? <span style={{ position: "absolute", left: 0, top: 0, width: s, height: s }}>{g.over}</span> : null}
        </div>
      );
    })}
  </>
);
const Rain: React.FC<{ t: number; frame: number }> = ({ t, frame }) => {
  const o = seg(t, T.rain - 0.2, T.rain + 0.3) * (1 - seg(t, T.aage - 0.3, T.aage + 0.1)); if (o <= 0) return null;
  return (
    <AbsoluteFill style={{ opacity: o }}>
      <AbsoluteFill style={{ background: "rgba(30,40,60,0.25)" }} />
      {[0, 1, 2].map((k) => <AbsoluteFill key={k} style={{ backgroundImage: `repeating-linear-gradient(103deg, rgba(220,230,255,0) 0px, rgba(220,230,255,0) ${18 + k * 9}px, rgba(220,230,255,${0.32 - k * 0.07}) ${19 + k * 9}px, rgba(220,230,255,0) ${21 + k * 9}px)`, backgroundSize: `${140 + k * 60}px ${220 + k * 90}px`, backgroundPosition: `${(frame * (7 - k * 2)) % 1000}px ${(frame * (64 - k * 14)) % 2000}px` }} />)}
      {Math.abs(t - 59.9) < 0.08 || Math.abs(t - 60.25) < 0.05 ? <AbsoluteFill style={{ background: "rgba(220,230,255,0.55)" }} /> : null}
    </AbsoluteFill>
  );
};
const TVFrame: React.FC<{ t: number }> = ({ t }) => {
  const o = 1 - seg(t, T.nahi - 0.25, T.nahi); if (o <= 0) return null;
  return (
    <AbsoluteFill style={{ opacity: o }}>
      <div style={{ position: "absolute", left: 36, top: 150, right: 36, bottom: 470, borderRadius: 70, boxShadow: "0 0 0 900px #17110b, inset 0 0 90px rgba(0,0,0,0.75)", border: "10px solid #3a2a1a" }} />
      <AbsoluteFill style={{ background: "repeating-linear-gradient(0deg, rgba(0,0,0,0.12) 0px, rgba(0,0,0,0.12) 2px, transparent 2px, transparent 6px)" }} />
    </AbsoluteFill>
  );
};

export const Dora3D: React.FC = () => {
  const frame = useCurrentFrame(); const t = frame / FPS; const mode = modeAt(t); const grade = gradeAt(mode);
  const rewind = t > 34.3 && t < T.explorer + 0.3;
  const shake = Math.max(0, 1 - Math.abs(t - 59.9) / 0.25) * 0.5;
  const filter = mode === "reality" ? "grayscale(0.9) contrast(1.05) brightness(0.95)" : mode === "lapse" ? `${gradeFilter("normal", frame)} hue-rotate(${Math.sin(t * 9) * 12}deg)` : gradeFilter(grade, frame);
  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <AbsoluteFill style={{ filter, transform: layerTransform(frame, grade, rewind, shake) }}>
        <ThreeCanvas width={1080} height={1920} camera={{ fov: 40, position: [0, 2, 6] }}><Scene t={t} /></ThreeCanvas>
      </AbsoluteFill>
      <Rain t={t} frame={frame} />
      <TVFrame t={t} />
      <Signs t={t} />
      <Overlay t={t} frame={frame} subs={SUBS} grade={grade} cuts={CUTS} flashes={[T.nahi, T.imag, T.loop, T.mila]} blackDips={[T.explorer]} end={END} rewind={rewind} shake={shake} />
      <div style={{ position: "absolute", left: 0, right: 0, top: 1560, textAlign: "center", fontFamily: "sans-serif", fontWeight: 700, fontSize: 28, color: "rgba(255,255,255,0.45)" }}>@anshul_rathaur47</div>
    </AbsoluteFill>
  );
};
