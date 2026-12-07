import * as THREE from "three";
import React, { useMemo } from "react";
import { ThreeCanvas } from "@remotion/three";
import { AbsoluteFill, Audio, staticFile, useCurrentFrame } from "remotion";
import { MLook, MPose, Monkey, clamp, lerp, mRest, mudTex, nightSkyMat, rng, seg, woodTex } from "./Real";
import { Blob, Cam, CameraRig, Grade, OutdoorLight, V, add, gradeFilter, groundMat, layerTransform, lerp3, rotY } from "./Stage";
import { Heart } from "./Croc";
import { CPose, Cat, CatLook, Roti, Taraazu, catRest } from "./Cat";

// "Bandar aur do billiyan" retold (reel DgjdcTApIs-): two cat sisters who shared half a roti since childhood fight over a whole one;
// a monkey "weighs it fairly" and eats it all; at night the elder brings a tiny piece and shares it like old times.
export const DURATION = 2778; // 92.6 s (narration 91.0 s)
const FPS = 30;
const END = DURATION / FPS;

const SUBS: [number, number, string][] = [
  [0.0, 4.32, "बिल्लियों की पूरी रोटी खा जाने वाले बंदर को सब चालाक कहते हैं,"],
  [4.32, 5.8, "और बिल्लियों को लालची।"],
  [5.8, 10.38, "पर किसी ने ये नहीं पूछा, कि बचपन से रोटी बाँटकर खाने वाली दो बहनें"],
  [10.38, 12.52, "उस दिन एक रोटी के लिए लड़ क्यों पड़ीं?"],
  [12.52, 17.08, "बचपन में जब भी एक को खाना मिलता, वो आधा अपनी बहन के लिए बचा लेती थी।"],
  [17.08, 20.22, "आधी रोटी खाकर भी दोनों ख़ुशी से सो जाती थीं।"],
  [20.22, 24.94, "पर बड़े होते-होते छोटी को शक होने लगा, कि बड़ी हमेशा ज़्यादा लेती है,"],
  [24.94, 27.18, "जबकि बड़ी हमेशा कम ही लेती थी।"],
  [27.3, 29.26, "एक दिन उन्हें एक रोटी मिली।"],
  [29.26, 31.76, "बड़ी ने आधा-आधा किया, तो छोटी बोली,"],
  [31.76, 33.9, "\"तुम हमेशा अपने लिए ज़्यादा रखती हो।\""],
  [33.9, 35.54, "बड़ी का दिल टूट गया।"],
  [35.54, 38.62, "पर सोचो, जो बहनें आधी रोटी में भी ख़ुश थीं,"],
  [38.62, 40.96, "आज पूरी रोटी में भी भूखी क्यों थीं?"],
  [40.96, 43.94, "क्योंकि पेट नहीं, मन में हिसाब भर गया था।"],
  [43.94, 45.62, "तभी एक बंदर आया,"],
  [45.62, 48.54, "बराबर बाँटने के बहाने वो पूरी रोटी खा गया।"],
  [48.54, 49.68, "दोनों भूखी रह गईं।"],
  [49.68, 53.18, "रात को बड़ी बहन कहीं से रोटी का एक छोटा टुकड़ा लाई"],
  [53.18, 55.84, "और बोली, \"आधी तुम खा लो, आधी मैं,"],
  [55.84, 57.12, "जैसे बचपन में खाते थे।\""],
  [57.12, 58.78, "छोटी की आँखें भर आईं,"],
  [58.78, 60.6, "उसने बहन को गले लगा लिया।"],
  [60.6, 64.26, "पूरी दुनिया ने सीखा, कि लड़ाई में किसी तीसरे को मत लाओ।"],
  [64.26, 68.0, "पर किसी ने ये नहीं देखा, कि जिन्हें आधी रोटी भी कम नहीं लगती थी,"],
  [68.0, 70.6, "उन्हें आज पूरी रोटी भी कम पड़ गई।"],
  [70.6, 73.6, "हमारे घरों में भी जो भाई-बहन एक थाली में खाते थे,"],
  [73.6, 78.6, "वो भी बड़े होकर ज़मीन और पैसों के लिए दूर हो जाते हैं।"],
  [78.6, 81.26, "रिश्ते खो जाएँ, तो कोई दौलत उन्हें वापस नहीं ला सकती।"],
  [81.26, 87.72, "ये रील अपने उस भाई या बहन को भेजो, जिसके साथ तुमने आधी रोटी बाँटकर भी पूरी ख़ुशी महसूस की थी।"],
  [87.98, 90.9, "ऐसी ही अनसुनी कहानियों के लिए मुझे फ़ॉलो करें।"],
];
const T = { greedy: 4.32, truth: 5.8, rewindEnd: 6.7, fight: 10.38, kid: 12.52, sleep: 17.08, doubt: 20.22, less: 24.94, found: 27.18, split: 29.26, accuse: 31.76,
  broke: 33.9, think: 35.54, hungry: 38.62, hisaab: 40.96, monkey: 43.94, scale: 45.62, empty: 48.54, night: 49.68, offer: 53.18, likeKids: 55.84, tears: 57.12,
  hug: 58.78, world: 60.6, noOne: 64.26, wasLess: 68.0, home: 70.6, apart: 73.6, lost: 78.6, send: 81.26, follow: 87.98 };

// ------------------------------------------------------------------ cast (our own designs)
const BADI: CatLook = { fur: "#d98a3a", belly: "#f6e2c2", stripe: "#a2561c", eye: "#5aa84a", nose: "#e88a8a", inner: "#f2b0b0", scarf: "#3a6ac8" };
const CHHOTI: CatLook = { fur: "#9a9aa8", belly: "#f4f2ee", eye: "#4a8ad8", nose: "#f0a0b0", inner: "#f6c0c8", bow: "#ff4a86" };
const MONKEY: MLook = { fur: "#8a6440", furLow: "#74522f", chest: "#d8bc94", face: "#d6967e" };
const CS = 1.0, KS = 0.62, MS = 1.2;

type Mode = "classic" | "day" | "memory" | "night" | "golden" | "gloom";
const modeAt = (t: number): Mode => {
  if (t < T.truth) return "classic";
  if (t >= T.kid && t < T.doubt) return "memory";
  if (t >= T.night && t < T.world) return "night";
  if (t >= T.world && t < T.noOne) return "classic";
  if (t >= T.home && t < T.apart) return "memory";
  if (t >= T.apart && t < T.lost) return "gloom";
  if (t >= T.noOne) return "golden";
  return "day";
};
const gradeOf = (m: Mode): Grade => m === "classic" ? "sepia" : m === "memory" ? "memory" : m === "night" ? "night" : m === "golden" ? "golden" : m === "gloom" ? "slowmo" : "normal";

// positions (metres): the two sisters face each other across the roti, the monkey sits behind it
const A: V = [-0.14, 0, 0.03], B: V = [0.14, 0, 0.03], R: V = [0, 0.005, 0.16], MP: V = [0, 0, -0.2];
type CatAct = { pos: V; yaw: number; p: CPose; s: number; show: boolean; look: CatLook };
type MonAct = { pos: V; yaw: number; p: MPose; pitch: number; show: boolean };
type RotiState = { show: boolean; pos: V; left: number; right: number; gap: number; glow: number; small?: boolean };

function badiAt(t: number, mode: Mode): CatAct {
  const p = catRest(); p.phase = t * 9;
  const kid = mode === "memory" && t < T.doubt || (t >= T.home && t < T.apart);
  const s = kid ? KS : CS;
  const base = { pos: A, yaw: 1.0, p, s, show: true, look: kid ? { ...BADI, kitten: true, scarf: undefined } : BADI };
  if (mode === "classic") {   // the famous fable: both pulling at the roti, crying "mine!"
    p.angry = 0.8; p.mouth = 0.6 * Math.abs(Math.sin(t * 5)); p.pawR = 0.6; p.lean = 0.15; p.smile = 0; p.ears = 0.6;
    if (t >= T.greedy && t < T.truth || t >= T.world) { p.angry = 0; p.sad = 1; p.mouth = 0.4; p.tear = 0.6; p.pawR = 0; }
    return { ...base, pos: [-0.26, 0, 0.12], yaw: 1.2 };
  }
  if (t < T.kid) { p.sad = 0.7; p.smile = 0; return { ...base, pos: [-0.15, 0, 0.0], yaw: t < T.fight ? -2.4 : 0.9 }; }   // sulking back to back
  if (t < T.sleep) { p.smile = 0.6; p.eyes = 1.05; p.pawR = seg(t, 14.2, 14.8) * (1 - seg(t, 16.3, 16.8)) * 0.8; p.chew = t > 16.5 ? 1 : 0; return { ...base, pos: [-0.12, 0, 0.05] }; }
  if (t < T.doubt) { p.lie = 1; p.eyes = 0; p.smile = 0.6; p.headRoll = 0.3; return { ...base, pos: [-0.06, 0, 0.0], yaw: 0.6 }; }
  if (t < T.found) { p.chew = 0.8; p.smile = 0.4; return { ...base }; }
  if (t < T.split) { const k = seg(t, T.found, 28.6); p.walk = 1 - k; p.sit = k; p.smile = 0.6; return { ...base, pos: lerp3([-0.75, 0, 0.0], A, k), yaw: 1.4 - 0.4 * k }; }
  if (t < T.accuse) { p.pawR = 0.7 * seg(t, 29.4, 30.0); p.smile = 0.5; p.lookY = -0.6; p.headPitch = 0.3; return base; }
  if (t < T.broke) { p.smile = 0; p.eyes = 1.15; p.sad = 0.4; p.lookX = 0.6; return base; }
  if (t < T.think) { p.sad = 1; p.tear = seg(t, 34, 35.2); p.ears = 0.8; p.headPitch = 0.35; p.eyes = 0.7; p.smile = 0; return base; }
  if (t < T.monkey) { p.sad = 0.8; p.smile = 0; p.ears = 0.5; return { ...base, pos: [-0.15, 0, 0.0], yaw: -2.3 }; }
  if (t < T.empty) { p.eyes = 1.15; p.mouth = 0.4; p.smile = 0; p.lookX = 0.2; p.sad = 0.3; return base; }
  if (t < T.night) { p.sad = 1; p.smile = 0; p.ears = 0.7; p.headPitch = 0.3; return base; }
  // night: she brings a small piece and offers half
  if (t < T.offer) { const k = seg(t, T.night, 52.4); p.walk = 1 - k; p.sit = k; p.smile = 0.3; p.handR = t < 52.6 ? <group rotation={[Math.PI / 2, 0, 0]}><Roti r={0.035} /></group> : undefined; p.pawR = 0.4;
    return { ...base, pos: lerp3([-1.0, 0, -0.2], A, k), yaw: 1.6 - 0.6 * k }; }
  if (t < T.tears) { p.smile = 0.7; p.pawR = 0.75; p.tear = 0.4; p.handR = <group rotation={[Math.PI / 2, 0, 0]}><Roti r={0.035} part={0.5} /></group>; p.mouth = t < T.likeKids ? 0.3 * Math.abs(Math.sin(t * 7)) : 0; return base; }
  if (t < T.hug) { p.smile = 0.7; p.pawR = 0.75; p.tear = 0.5; p.handR = <group rotation={[Math.PI / 2, 0, 0]}><Roti r={0.035} part={0.5} /></group>; return base; }
  if (t < T.world) { const k = seg(t, T.hug, 59.6); p.hug = k; p.smile = 0.8; p.eyes = 0.2; p.tear = 0.6; return { ...base, pos: lerp3(A, [-0.08, 0, 0.05], k), yaw: lerp(1.0, 1.3, k) }; }
  if (t < T.apart) { p.smile = 0.7; p.chew = t > 66 && t < 69 ? 1 : 0; p.eyes = 1; return { ...base, pos: [-0.1, 0, 0.05], yaw: 0.5 }; }
  if (t < T.lost) { const k = seg(t, T.apart, 77.5); p.walk = k > 0 && k < 1 ? 1 : 0; p.sit = 1; p.sad = 1; p.smile = 0; return { ...base, pos: lerp3([-0.1, 0, 0.05], [-0.36, 0, -0.35], k), yaw: k < 1 ? -2.2 : 0.6 }; }
  if (t < T.send) { const k = seg(t, T.lost, 80.4); p.walk = k > 0 && k < 1 ? 1 : 0; p.hug = seg(t, 80.2, 80.8); p.smile = 0.6; p.tear = 0.4; return { ...base, pos: lerp3([-0.36, 0, -0.35], [-0.09, 0, 0.05], k), yaw: 1.3 }; }
  p.smile = 0.8; p.hug = 0.7; p.eyes = 0.2 + 0.8 * seg(t, 84, 85); return { ...base, pos: [-0.09, 0, 0.05], yaw: 1.2 };
}
function chhotiAt(t: number, mode: Mode): CatAct {
  const p = catRest(); p.phase = t * 9 + 1.3;
  const kid = mode === "memory" && t < T.doubt || (t >= T.home && t < T.apart);
  const s = kid ? KS : CS;
  const base = { pos: B, yaw: -1.0, p, s, show: true, look: kid ? { ...CHHOTI, kitten: true } : CHHOTI };
  if (mode === "classic") {
    p.angry = 0.9; p.mouth = 0.6 * Math.abs(Math.sin(t * 5 + 1)); p.pawR = 0.6; p.lean = 0.15; p.smile = 0; p.ears = 0.6;
    if (t >= T.greedy && t < T.truth || t >= T.world) { p.angry = 0; p.sad = 1; p.mouth = 0.4; p.tear = 0.6; p.pawR = 0; }
    return { ...base, pos: [0.26, 0, 0.12], yaw: -1.2 };
  }
  if (t < T.kid) { p.angry = 0.5; p.smile = 0; return { ...base, pos: [0.15, 0, 0.0], yaw: t < T.fight ? 2.4 : -0.9 }; }
  if (t < T.sleep) { p.smile = 0.7; p.eyes = 1.05; p.chew = t > 15.5 ? 1 : 0; p.lookX = -0.5; return { ...base, pos: [0.12, 0, 0.05] }; }
  if (t < T.doubt) { p.lie = 1; p.eyes = 0; p.smile = 0.6; p.headRoll = -0.3; return { ...base, pos: [0.06, 0, 0.0], yaw: -0.6 }; }
  if (t < T.found) { p.chew = t < 23 ? 0.6 : 0; p.angry = 0.45; p.smile = 0; p.lookX = -0.8; p.headYaw = 0.25; return base; }
  if (t < T.split) { const k = seg(t, T.found, 28.4); p.walk = 1 - k; p.sit = k; p.smile = 0.5; return { ...base, pos: lerp3([0.75, 0, 0.0], B, k), yaw: -1.4 + 0.4 * k }; }
  if (t < T.accuse) { p.angry = 0.3 * seg(t, 30.5, 31.5); p.lookY = -0.6; p.headPitch = 0.3; p.smile = 0; return base; }
  if (t < T.broke) { p.angry = 1; p.mouth = 0.5 + 0.4 * Math.abs(Math.sin(t * 9)); p.pawR = 0.9; p.smile = 0; p.ears = 0.7; p.lean = 0.1; return base; }
  if (t < T.think) { p.angry = 0.6; p.smile = 0; p.headYaw = 0.6; return base; }
  if (t < T.monkey) { p.angry = 0.5; p.sad = 0.4; p.smile = 0; return { ...base, pos: [0.15, 0, 0.0], yaw: 2.3 }; }
  if (t < T.empty) { p.eyes = 1.15; p.mouth = 0.4; p.smile = 0; p.lookX = -0.2; return base; }
  if (t < T.night) { p.sad = 1; p.smile = 0; p.ears = 0.7; p.headPitch = 0.3; return base; }
  if (t < T.offer) { p.sad = 1; p.smile = 0; p.ears = 0.6; p.headPitch = 0.3 - 0.4 * seg(t, 51.5, 52.5); return base; }
  if (t < T.tears) { p.sad = 0.6; p.smile = 0; p.eyes = 1.1; return base; }
  if (t < T.hug) { p.sad = 0.8; p.tear = seg(t, T.tears, 58.2) * 1.2; p.smile = 0.2; p.eyes = 0.9; return base; }
  if (t < T.world) { const k = seg(t, T.hug, 59.6); p.hug = k; p.smile = 0.6; p.eyes = 0.2; p.tear = 1; return { ...base, pos: lerp3(B, [0.08, 0, 0.05], k), yaw: lerp(-1.0, -1.3, k) }; }
  if (t < T.apart) { p.smile = 0.8; p.chew = t > 66 && t < 69 ? 1 : 0; return { ...base, pos: [0.1, 0, 0.05], yaw: -0.5 }; }
  if (t < T.lost) { const k = seg(t, T.apart, 77.5); p.walk = k > 0 && k < 1 ? 1 : 0; p.sad = 1; p.smile = 0; return { ...base, pos: lerp3([0.1, 0, 0.05], [0.36, 0, -0.35], k), yaw: k < 1 ? 2.2 : -0.6 }; }
  if (t < T.send) { const k = seg(t, T.lost, 80.4); p.walk = k > 0 && k < 1 ? 1 : 0; p.hug = seg(t, 80.2, 80.8); p.smile = 0.6; p.tear = 0.4; return { ...base, pos: lerp3([0.36, 0, -0.35], [0.09, 0, 0.05], k), yaw: -1.3 }; }
  p.smile = 0.8; p.hug = 0.7; p.eyes = 0.2 + 0.8 * seg(t, 84, 85); return { ...base, pos: [0.09, 0, 0.05], yaw: -1.2 };
}
function monkeyAt(t: number, mode: Mode): MonAct {
  const p = mRest(); p.grin = 0.8; p.eyes = 1;
  const eat = (k: number) => { p.armR = [-1.3 - 0.3 * Math.sin(t * 6), -0.3]; p.elbowR = -1.6; p.mouth = 0.5 * Math.abs(Math.sin(t * 10)); p.headPitch = 0.1 * Math.sin(t * 6) + k * 0; };
  if (mode === "classic") { eat(0); p.armL = [-1.1, 0.4]; p.headTilt = 0.15 * Math.sin(t * 2); return { pos: MP, yaw: 0, p, pitch: 0, show: true }; }
  if (t >= T.monkey && t < T.scale) { const k = seg(t, T.monkey, 45.3); p.armL = [-2.6, 0.3]; p.armR = [-2.6, -0.3]; p.grin = 1;
    return { pos: add(lerp3([1.6, 0.9, -1.25], MP, k), [0, Math.sin(k * Math.PI) * 0.4, 0]), yaw: lerp(-0.8, 0, k), p, pitch: (1 - k) * 0.6, show: true }; }
  if (t >= T.scale && t < T.empty) { eat(0); p.armL = [-1.2, 0.3]; p.elbowL = -0.4; p.headYaw = 0.3 * Math.sin(t * 2.2); return { pos: MP, yaw: 0, p, pitch: 0, show: true }; }
  if (t >= T.empty && t < T.night) { const k = seg(t, 48.7, 49.6); p.grin = 1; p.armR = [-2.4, -0.4]; return { pos: add(lerp3(MP, [-1.4, 0.9, -1.25], k), [0, Math.sin(k * Math.PI) * 0.4, 0]), yaw: -1.2 * k, p, pitch: k * 0.5, show: true }; }
  return { pos: MP, yaw: 0, p, pitch: 0, show: false };
}
function rotiAt(t: number, mode: Mode): RotiState {
  const hidden: RotiState = { show: false, pos: R, left: 1, right: 1, gap: 0, glow: 0 };
  if (mode === "classic") return hidden;              // in the classic shot it sits on the taraazu
  if (t < T.kid) return { show: true, pos: [0, 0.005, 0.1], left: 1, right: 1, gap: 0, glow: 0 };
  if (t < T.sleep) { const g = seg(t, 13.6, 14.2) * 0.05; return { show: true, pos: [0, 0.005, 0.1], left: t > 16.5 ? 0.7 : 1, right: t > 15.5 ? 0.7 : 1, gap: g, glow: 0.2 }; }
  if (t < T.doubt) return hidden;
  if (t < T.found) return { show: true, pos: [0, 0.005, 0.12], left: 0.55, right: 1, gap: 0.08, glow: 0 };   // badi always took less
  if (t < T.split) return { show: true, pos: R, left: 1, right: 1, gap: 0, glow: 0.7 * seg(t, T.found, 27.8) };
  if (t < T.monkey) return { show: true, pos: R, left: 1, right: 1, gap: seg(t, 29.6, 30.4) * 0.05, glow: 0 };
  return hidden;
}
const taraazuAt = (t: number, mode: Mode) => {
  if (mode === "classic") { const tilt = 0.25 * Math.sin(t * 2.2); return { show: true, tilt, left: 0.8 - 0.05 * Math.floor(t), right: 0.7 - 0.05 * Math.floor(t) }; }
  if (t >= 45.0 && t < T.empty) { const n = Math.floor((t - 45.6) / 0.55); const k = clamp((t - 45.6) / 2.6); const l = Math.max(0, 1 - k * 1.05 - (n % 2 ? 0.06 : 0)), r = Math.max(0, 1 - k * 1.05 - (n % 2 ? 0 : 0.06));
    return { show: true, tilt: (l - r) * 2.5 + 0.05 * Math.sin(t * 9), left: l, right: r }; }
  return { show: false, tilt: 0, left: 0, right: 0 };
};

// ------------------------------------------------------------------ the courtyard
const Courtyard: React.FC<{ t: number; mode: Mode }> = ({ t, mode }) => {
  const ground = useMemo(() => groundMat(), []);
  const wall = useMemo(() => new THREE.MeshStandardMaterial({ map: mudTex(3, "#c8a878"), roughness: 0.95, color: "#ffffff" }), []);
  const wood = useMemo(() => new THREE.MeshStandardMaterial({ map: woodTex(), color: "#7a5434", roughness: 0.8 }), []);
  const sky = useMemo(() => nightSkyMat(), []);
  const night = mode === "night";
  return (
    <group>
      {night ? <>
        <mesh material={sky}><sphereGeometry args={[60, 24, 16]} /></mesh>
        <ambientLight intensity={0.35} color="#7088c8" />
        <hemisphereLight args={["#5a70b0", "#2a2018", 0.5]} />
        <directionalLight position={[-3, 5, 3]} intensity={1.2} color="#b8c8f0" />
        <mesh position={[-6, 9, -30]}><sphereGeometry args={[1.6, 20, 14]} /><meshBasicMaterial color="#f8f2d8" /></mesh>
        <pointLight position={[0.5, 0.45, 0.6]} intensity={1.8} distance={3} decay={2} color="#ffb060" />
        <fog attach="fog" args={["#141c34", 6, 40]} />
      </> : <OutdoorLight name={mode === "golden" ? "sunset" : mode === "memory" ? "golden" : mode === "gloom" ? "eve" : "day"} focus={[0, 0, 0]} />}
      <mesh rotation={[-Math.PI / 2, 0, 0]} material={ground} receiveShadow><planeGeometry args={[40, 40]} /></mesh>
      {/* back wall with a doorway and a niche, front of a village house */}
      <mesh position={[-1.9, 0.75, -1.4]} material={wall}><boxGeometry args={[2.6, 1.5, 0.2]} /></mesh>
      <mesh position={[1.9, 0.75, -1.4]} material={wall}><boxGeometry args={[2.6, 1.5, 0.2]} /></mesh>
      <mesh position={[0, 1.35, -1.4]} material={wall}><boxGeometry args={[1.2, 0.3, 0.2]} /></mesh>
      <mesh position={[0, 0.6, -1.52]} material={wood}><boxGeometry args={[1.2, 1.2, 0.05]} /></mesh>
      {[-0.3, 0.3].map((x) => <mesh key={x} position={[x, 0.6, -1.49]}><boxGeometry args={[0.02, 1.1, 0.02]} /><meshStandardMaterial color="#4a2e1a" /></mesh>)}
      {/* clay pots, a chulha and a charpai */}
      {[[-1.1, -1.05, 0.16], [-0.85, -1.15, 0.12], [1.15, -1.0, 0.18]].map(([x, z, r], k) => <group key={k} position={[x, r * 0.9, z]}><mesh scale={[1, 0.9, 1]}><sphereGeometry args={[r, 20, 14]} /><meshStandardMaterial color={k === 1 ? "#b06a3a" : "#9a5432"} roughness={0.85} /></mesh><mesh position={[0, r * 0.85, 0]}><torusGeometry args={[r * 0.45, r * 0.1, 8, 20]} /><meshStandardMaterial color="#8a4a2a" /></mesh></group>)}
      <group position={[0.9, 0, -0.75]}>
        <mesh position={[0, 0.12, 0]}><boxGeometry args={[0.36, 0.24, 0.3]} /><meshStandardMaterial map={mudTex(1, "#9a6a48")} roughness={0.95} /></mesh>
        {!night ? <mesh position={[0, 0.06, 0.16]}><sphereGeometry args={[0.05, 10, 8]} /><meshBasicMaterial color="#ff8a30" /></mesh> : null}
      </group>
      <group position={[-1.2, 0, -0.4]} rotation={[0, 0.3, 0]}>
        {[[-0.4, -0.25], [0.4, -0.25], [-0.4, 0.25], [0.4, 0.25]].map(([x, z], k) => <mesh key={k} position={[x, 0.18, z]} material={wood}><boxGeometry args={[0.05, 0.36, 0.05]} /></mesh>)}
        <mesh position={[0, 0.36, 0]}><boxGeometry args={[0.86, 0.04, 0.56]} /><meshStandardMaterial color="#d8c8a0" roughness={0.95} /></mesh>
      </group>
      {/* a neem branch hanging over the wall (the monkey jumps from here) */}
      <mesh position={[1.6, 1.6, -1.3]}><sphereGeometry args={[0.6, 14, 10]} /><meshStandardMaterial color={night ? "#1e3020" : "#4a7a34"} roughness={0.9} /></mesh>
      <mesh position={[2.1, 1.7, -1.5]}><sphereGeometry args={[0.7, 14, 10]} /><meshStandardMaterial color={night ? "#1a2a1c" : "#3e6a2c"} roughness={0.9} /></mesh>
      {/* night: a diya near the sisters */}
      {night ? <group position={[0.45, 0, 0.5]}>
        <mesh position={[0, 0.015, 0]}><cylinderGeometry args={[0.035, 0.02, 0.03, 16]} /><meshStandardMaterial color="#a8582a" /></mesh>
        <mesh position={[0, 0.05 + 0.003 * Math.sin(t * 14), 0]} scale={[0.008, 0.02, 0.008]}><sphereGeometry args={[1, 8, 6]} /><meshBasicMaterial color="#ffd070" /></mesh>
        <mesh position={[0, 0.05, 0]}><sphereGeometry args={[0.08, 10, 8]} /><meshBasicMaterial color="#ffb050" transparent opacity={0.15} depthWrite={false} /></mesh>
      </group> : null}
      {/* a brass thaali for the kittens' shared meal */}
      {t >= T.home && t < T.apart ? <mesh position={[0, 0.006, 0.1]}><cylinderGeometry args={[0.12, 0.11, 0.012, 32]} /><meshStandardMaterial color="#d0a040" metalness={0.6} roughness={0.3} /></mesh> : null}
    </group>
  );
};

// ------------------------------------------------------------------ camera
const headOfCat = (c: CatAct): V => add(c.pos, rotY([0, (c.p.lie > 0.5 ? 0.11 : 0.235) * c.s, 0.05 * c.s], c.yaw));
const face = (c: CatAct, d: number, side = 0.06, up = 0.02, fov = 34): Cam => { const h = headOfCat(c); return { pos: add(h, rotY([side, up, d], c.yaw)), target: add(h, [0, -0.015, 0]), fov, near: 0.01 }; };
function camAt(t: number, mode: Mode, a: CatAct, b: CatAct, m: MonAct): Cam {
  const two = (d: number, y: number, fov = 38, x = 0, ty = 0.19): Cam => ({ pos: [x, y, d], target: [0, ty, 0.02], fov, near: 0.01 });
  if (mode === "classic" && t < T.truth) { const k = seg(t, 0, T.truth); return two(lerp(1.35, 1.1, k), 0.42, 40, 0, 0.22); }
  if (t < T.rewindEnd) return two(1.1, 0.42, 40, 0, 0.22);
  if (t < T.fight) return { pos: [0.25, 0.34, 1.05], target: [0, 0.14, 0], fov: 38, near: 0.01 };
  if (t < T.kid) return two(0.85, 0.28, 36);
  if (t < 14.6) return { pos: [0.05, 0.3, 0.75], target: [0, 0.1, 0.03], fov: 36, near: 0.01 };
  if (t < T.sleep) return { pos: [0.02, 0.09, 0.42], target: [0, 0.05, 0.08], fov: 38, near: 0.005 };
  if (t < T.doubt) { const k = seg(t, T.sleep, T.doubt); return { pos: lerp3([0.25, 0.35, 0.65], [0.15, 0.25, 0.45], k), target: [0, 0.05, 0], fov: 38, near: 0.01 }; }
  if (t < 22.6) return two(0.95, 0.3, 38);
  if (t < T.less) return face(b, 0.32, -0.04);
  if (t < T.found) return { pos: [0.02, 0.22, 0.42], target: [0, 0.0, 0.12], fov: 36, near: 0.005 };
  if (t < T.split) return two(1.2, 0.35, 42);
  if (t < T.accuse) return two(0.78, 0.32, 38, 0, 0.12);
  if (t < T.broke) return face(b, 0.36, -0.08, 0.0);
  if (t < T.think) return face(a, 0.32, 0.06);
  if (t < T.hungry) return { pos: [0, 0.55, 1.15], target: [0, 0.1, 0], fov: 38, near: 0.01 };
  if (t < T.hisaab) return two(0.95, 0.32, 38);
  if (t < T.monkey) return { pos: [0, 0.75, 0.6], target: [0, 0.05, 0.0], fov: 40, near: 0.01 };
  if (t < T.scale) return { pos: [0.6, 0.55, 1.6], target: lerp3([1.2, 0.8, -1.2], [0, 0.25, -0.2], seg(t, T.monkey, 45.3)), fov: 44, near: 0.01 };
  if (t < 47.2) return { pos: [0, 0.42, 0.95], target: [0, 0.3, -0.1], fov: 40, near: 0.01 };
  if (t < T.empty) return { pos: [0.12, 0.42, 0.55], target: [0, 0.32, -0.15], fov: 36, near: 0.01 };
  if (t < T.night) return two(0.9, 0.3, 38);
  if (t < 51.6) return { pos: [-0.2, 0.3, 1.2], target: [-0.4, 0.12, -0.05], fov: 40, near: 0.01 };
  if (t < T.offer) return two(0.85, 0.28, 38);
  if (t < T.tears) return face(a, 0.42, 0.12, 0.0, 36);
  if (t < T.hug) return face(b, 0.3, -0.05);
  if (t < T.world) { const k = seg(t, T.hug, T.world); return two(lerp(0.7, 0.85, k), 0.25, 36); }
  if (t < T.noOne) return two(1.1, 0.42, 40, 0, 0.22);
  if (t < T.home) { const k = seg(t, T.noOne, T.home); return { pos: lerp3([0.0, 0.25, 0.8], [0.0, 0.32, 1.05], k), target: [0, 0.14, 0], fov: 38, near: 0.01 }; }
  if (t < T.apart) return { pos: [0.03, 0.32, 0.72], target: [0, 0.1, 0.02], fov: 38, near: 0.01 };
  if (t < T.lost) { const k = seg(t, T.apart, T.lost); return { pos: [0, lerp(0.4, 0.6, k), lerp(1.1, 1.5, k)], target: [0, 0.14, -0.15], fov: 40, near: 0.01 }; }
  if (t < T.send) return two(1.2, 0.35, 40);
  const k = seg(t, T.send, END); return { pos: lerp3([0.0, 0.26, 0.72], [0.0, 0.9, 2.2], k), target: [0, lerp(0.15, 0.3, k), 0], fov: 40, near: 0.01 };
}

const CatG: React.FC<{ c: CatAct }> = ({ c }) => c.show ? <group position={c.pos} rotation={[0, c.yaw, 0]} scale={c.s}><Cat look={c.look} p={c.p} /></group> : null;
const Scene: React.FC<{ t: number }> = ({ t }) => {
  const rew = t >= T.truth && t < T.rewindEnd;
  const st = rew ? lerp(5.5, 1.0, seg(t, T.truth, T.rewindEnd)) : t;
  const mode = rew ? "classic" : modeAt(t);
  const a = badiAt(st, mode), b = chhotiAt(st, mode), m = monkeyAt(st, mode), r = rotiAt(st, mode), tz = taraazuAt(st, mode);
  const cam = camAt(t, mode, a, b, m);
  return (
    <>
      <CameraRig cam={cam} />
      <Courtyard t={t} mode={mode} />
      <CatG c={a} /><CatG c={b} />
      {[a, b].map((c, k) => c.show ? <Blob key={k} at={c.pos} sx={0.22 * c.s} sz={0.3 * c.s} yaw={c.yaw} o={0.45} /> : null)}
      {m.show ? <><group position={m.pos} rotation={[m.pitch, m.yaw, 0]} scale={MS}><Monkey look={MONKEY} p={m.p} /></group><Blob at={m.pos} sx={0.35} o={0.4} /></> : null}
      {tz.show ? <group position={[0, 0, 0.1]}><Taraazu tilt={tz.tilt} left={tz.left} right={tz.right} /></group> : null}
      {r.show ? <group position={r.pos}>
        <group position={[-r.gap, 0, 0]} rotation={[0, Math.PI / 2, 0]}><Roti r={0.07} part={0.5 * r.left} glow={r.glow} /></group>
        <group position={[r.gap, 0, 0]} rotation={[0, -Math.PI / 2, 0]}><Roti r={0.07} part={0.5 * r.right} glow={r.glow} /></group>
        {r.glow > 0.3 ? <mesh position={[0, 0.02, 0]}><sphereGeometry args={[0.14, 12, 8]} /><meshBasicMaterial color="#ffd080" transparent opacity={0.12 * r.glow} depthWrite={false} /></mesh> : null}
      </group> : null}
      {/* love signs */}
      {(t >= 15.2 && t < T.doubt) || (t >= T.hug && t < T.world) || t >= T.send ? <group position={[0, (t >= T.send ? 0.42 : 0.36) + 0.01 * Math.sin(t * 3), 0.05]} scale={0.035 * (1 + 0.1 * Math.max(0, Math.sin(t * 6)))}><Heart glow={0.8} /></group> : null}
    </>
  );
};

// ------------------------------------------------------------------ 2D signs (question marks, broken heart, the "hisaab" in their minds, ◀◀)
const Signs: React.FC<{ t: number }> = ({ t }) => {
  const q = (t >= T.truth + 0.9 && t < T.kid) || (t >= T.think && t < T.hisaab);
  const broken = t >= T.broke && t < T.think;
  const math = t >= T.hisaab && t < T.monkey;
  const k = (a: number) => Math.min(1, Math.max(0, (t - a) / 0.3));
  return (
    <>
      {q ? [0, 1, 2].map((i) => <div key={i} style={{ position: "absolute", left: 300 + i * 200, top: 420 + Math.sin(t * 2 + i) * 30 - i * 40, fontSize: 130 * k((t >= T.think ? T.think : T.truth + 0.9) + i * 0.2), fontWeight: 900, color: "#ffd23a", WebkitTextStroke: "5px #1d1b2b", fontFamily: "Arial Black, sans-serif" }}>?</div>) : null}
      {broken ? <svg width={1080} height={1920} style={{ position: "absolute" }}><g transform={`translate(540 470) scale(${3 * k(T.broke)})`}>
        <g transform={`translate(${-14 * k(T.broke + 0.5)} 0) rotate(${-14 * k(T.broke + 0.5)})`}><path d="M0 30 C-40 0 -50 -20 -30 -36 C-16 -46 -4 -40 0 -28 L6 -10 L-4 4 L6 18 Z" fill="#ff3d6e" stroke="#1d1b2b" strokeWidth={3} /></g>
        <g transform={`translate(${14 * k(T.broke + 0.5)} 0) rotate(${14 * k(T.broke + 0.5)})`}><path d="M0 30 C40 0 50 -20 30 -36 C16 -46 4 -40 0 -28 L6 -10 L-4 4 L6 18 Z" fill="#ff3d6e" stroke="#1d1b2b" strokeWidth={3} /></g></g></svg> : null}
      {math ? ["½", "≠", "½", "+", "−", "?"].map((s, i) => <div key={i} style={{ position: "absolute", left: 180 + (i % 3) * 270, top: 330 + Math.floor(i / 3) * 190 + Math.sin(t * 3 + i) * 20, fontSize: 120 * k(T.hisaab + i * 0.15), fontWeight: 900, color: i === 1 || i === 5 ? "#ff4a4a" : "#fff", WebkitTextStroke: "4px #1d1b2b", fontFamily: "Arial Black, sans-serif", opacity: 0.92 }}>{s}</div>) : null}
    </>
  );
};

export const BilliBandar: React.FC = () => {
  const frame = useCurrentFrame(); const t = frame / FPS;
  const rew = t >= T.truth && t < T.rewindEnd;
  const mode = rew ? "classic" : modeAt(t);
  const g = gradeOf(mode);
  const sub = SUBS.find(([x, y]) => t >= x && t < y);
  const cuts = [T.fight, T.kid, 14.6, T.sleep, T.doubt, 22.6, T.less, T.found, T.split, T.accuse, T.broke, T.think, T.hungry, T.hisaab, T.monkey, T.scale, 47.2, T.empty, T.night, 51.6, T.offer, T.tears, T.hug, T.noOne, T.home, T.apart, T.lost, T.send];
  let dip = 0; for (const c of cuts) dip = Math.max(dip, 1 - Math.abs(t - c) / 0.08);
  const white = Math.max(0, ...[T.rewindEnd, T.kid, T.world, T.noOne].map((f) => 1 - Math.abs(t - f) / 0.14));
  const black = Math.max(0, ...[T.night].map((f) => 1 - Math.abs(t - f) / 0.3));
  const fade = Math.min(clamp(t / 0.4), clamp((END - t) / 1.6));
  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <AbsoluteFill style={{ filter: gradeFilter(g, frame), transform: layerTransform(frame, g, rew) }}>
        <ThreeCanvas width={1080} height={1920} camera={{ fov: 40, position: [0, 1, 2] }}><Scene t={t} /></ThreeCanvas>
      </AbsoluteFill>
      {g === "sepia" ? <><AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(0,0,0,0) 40%, rgba(30,18,8,0.7) 100%)" }} />{Array.from({ length: 3 }, (_, k) => { const r = rng(frame * 7 + k); return r() < 0.5 ? <div key={k} style={{ position: "absolute", left: r() * 1080, top: 0, width: 2, height: 1920, background: "rgba(40,30,20,0.35)" }} /> : null; })}</> : null}
      {g === "memory" ? <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(255,220,160,0.12) 30%, rgba(120,70,20,0.45) 100%)" }} /> : null}
      {g === "night" ? <AbsoluteFill style={{ background: "rgba(20,40,90,0.16)", mixBlendMode: "multiply" }} /> : null}
      {g === "slowmo" ? <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(0,0,0,0) 40%, rgba(20,20,40,0.6) 100%)" }} /> : null}
      {g === "golden" ? <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(255,170,60,0.12), rgba(255,110,140,0.1))" }} /> : null}
      {rew ? <><div style={{ position: "absolute", top: 160, left: 80, fontSize: 70, color: "rgba(255,255,255,0.9)", fontFamily: "sans-serif", fontWeight: 900, letterSpacing: -8 }}>◀◀</div>{Array.from({ length: 48 }, (_, k) => <div key={k} style={{ position: "absolute", left: 0, right: 0, top: k * 40, height: 10, background: "rgba(0,0,0,0.15)" }} />)}</> : null}
      <Signs t={t} />
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(0,0,0,0) 58%, rgba(0,0,0,0.4) 100%)" }} />
      {sub ? <div style={{ position: "absolute", top: 1300, left: 60, right: 60, textAlign: "center", fontFamily: "'Noto Serif Devanagari', serif", fontWeight: 700, fontSize: 54, lineHeight: 1.4, color: "#faf6ee", WebkitTextStroke: "3px #0c0e18", paintOrder: "stroke fill", textShadow: "0 4px 14px rgba(0,0,0,0.75)" }}>{sub[2]}</div> : null}
      <div style={{ position: "absolute", top: 96, width: "100%", textAlign: "center", fontFamily: "Poppins, Arial, sans-serif", fontSize: 30, fontWeight: 600, color: "rgba(255,255,255,0.78)", textShadow: "0 2px 8px rgba(0,0,0,0.6)" }}>@anshul_rathaur47</div>
      <AbsoluteFill style={{ backgroundColor: "#fff", opacity: white * 0.85 }} />
      <AbsoluteFill style={{ backgroundColor: "#000", opacity: Math.max(1 - fade, dip * 0.35, black) }} />
      <Audio src={staticFile("audio.mp3")} />
    </AbsoluteFill>
  );
};
