import * as THREE from "three";
import { useMemo } from "react";
import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { HLook, HPose, Human, SkyEnv, canvasTex, clamp, dirtTex, hRest, lerp, mudTex, rng, seg, woodTex, ropeTex } from "./Real";
import { Act, Cam, CameraRig, OutdoorLight, PRESETS, Sub, V, add, faceCam, headOf, lerp3, rotY } from "./Stage";

// Sheru Bhai before he was rich (reel DgagO-FhWIS). Full shadows, emotional. A white-lion-headed man (from the user's reference picture).
export const DURATION = 2285;
const FPS = 30;
const END = DURATION / FPS;

const SUBS: Sub[] = [
  [0.0, 3.9, "आप लोग जानते हो कि अदबन-तदबन, गोप-गोप मिलियन डॉलर"],
  [3.9, 5.15, "शेरू भाई गरीब थे?"],
  [5.18, 8.9, "ये कहानी है अमीर बनने से पहले के शेरू भाई की।"],
  [8.94, 12.45, "जब जेब खाली थी, पर सपने बहुत बड़े थे।"],
  [12.48, 16.0, "और हर दिन सिर्फ गुज़ारा करने की जंग चलती थी।"],
  [16.7, 19.4, "सबने देखा कि वो हालात के आगे झुकता नहीं था।"],
  [19.42, 21.75, "पर किसी ने ये महसूस नहीं किया,"],
  [21.78, 24.0, "कि जब अपने ही दूर होने लगें"],
  [24.0, 27.05, "और भूख या मजबूरी दरवाज़े पर खड़ी हो,"],
  [27.06, 29.95, "तो अंदर से इंसान कितना टूट जाता है।"],
  [29.96, 32.5, "जब बाकी लोग आगे निकल रहे थे,"],
  [32.5, 35.75, "तब शेरू भाई खामोशी से अपनी रातें काट रहा था।"],
  [35.76, 39.1, "ये सोचते हुए कि काश एक मौका मिले,"],
  [39.14, 42.2, "जिससे वो अपने अपनों का सर ऊँचा कर सके।"],
  [42.2, 44.95, "उसने अपने दर्द को कमज़ोरी नहीं बनने दिया।"],
  [44.98, 47.45, "हर ठोकर को अपनी ज़िद बनाया।"],
  [47.48, 50.85, "और ये दिखा दिया कि असली संघर्ष वही होता है,"],
  [50.88, 52.8, "जहाँ कोई साथ न हो,"],
  [52.84, 56.1, "फिर भी इंसान खुद पर भरोसा रखकर खड़ा रहे।"],
  [56.1, 59.7, "तुम्हारा संघर्ष तुम्हें अंदर से तोड़ भी सकता है,"],
  [59.72, 62.0, "और तुम्हें इस काबिल भी बना सकता है,"],
  [62.04, 64.6, "कि कल वही दुनिया तुम्हारा नाम ले।"],
  [64.64, 70.1, "अब बताओ, उस मुश्किल दौर में तुम होते, तो क्या खुद को टूटने से बचा पाते?"],
  [70.38, 74.2, "कमेंट में ज़रूर बताना, और Cutout Sach को फॉलो करो।"],
];
const T = { poor: 3.9, story: 5.18, pocket: 8.94, dream: 10.54, labour: 12.48, tall: 16.7, nobody: 19.42, apne: 21.78, hunger: 24.0, breaks: 27.06, others: 29.96, nights: 32.5,
  kaash: 35.76, proud: 39.14, pain: 42.2, thokar: 44.98, show: 47.48, alone: 50.88, trust: 52.84, tod: 56.1, kabil: 59.72, naam: 62.04, ask: 64.64, follow: 70.38 };

type Set = "palace" | "street" | "room";
type Sc = { set: Set; light: string; grade: "rich" | "past" | "night" | "sunrise" | "cold" };
function sceneAt(t: number): Sc {
  if (t < T.poor + 0.45) return { set: "palace", light: "golden", grade: "rich" };
  if (t < T.story) return { set: "street", light: "eve", grade: "past" };
  if (t < T.labour) return { set: "street", light: "eve", grade: "past" };
  if (t < T.tall) return { set: "street", light: "noon", grade: "past" };
  if (t < T.hunger) return { set: "street", light: "gloom", grade: "cold" };
  if (t < T.breaks) return { set: "street", light: "night", grade: "night" };
  if (t < T.others) return { set: "room", light: "night", grade: "night" };
  if (t < T.nights) return { set: "street", light: "day", grade: "cold" };
  if (t < T.pain) return { set: "room", light: "night", grade: "night" };
  if (t < T.tod) return { set: "street", light: "morn", grade: "sunrise" };
  if (t < T.kabil) return { set: "room", light: "night", grade: "night" };
  if (t < T.naam) return { set: "street", light: "golden", grade: "sunrise" };
  return { set: "palace", light: "golden", grade: "rich" };
}

// ------------------------------------------------------------------ sets (far apart in the world)
const PAL: V = [0, 0, 0], STR: V = [40, 0, 0], ROOM: V = [80, 0, 0];
const THRONE: V = add(PAL, [0, 0, -2.2]);
const DOOR: V = add(STR, [-1.22, 0, 0.0]);
const PLATE: V = add(STR, [-0.98, 0.13, 0.25]);
const COT: V = add(ROOM, [0.3, 0, -0.9]);
const BULB: V = add(ROOM, [0, 2.15, 0]);

// ------------------------------------------------------------------ characters
const SHERU_POOR: HLook = { skin: "#e2c8a8", hair: "#000", hairStyle: "bald", lion: "lion", mane: "#e6d6b0", fur: "#efe4cc", top: "#6a5e50", topStyle: "kurta", bottom: "#5e5448", bottomStyle: "pants", worn: 0.9, pallu: "#8a3a2a", chappal: "torn" };
const SHERU_RICH: HLook = { ...SHERU_POOR, top: "#f6f4ee", topStyle: "shirt", bottom: "#f6f4ee", bottomStyle: "pants", worn: 0, pallu: undefined, vest: "#ffffff", chain: "#e0b030", shades: true, chappal: "plain" };
const AMMA: HLook = { skin: "#d8b890", hair: "#000", hairStyle: "bald", lion: "lioness", fur: "#d8b888", top: "#7a3a5a", topStyle: "blouse", bottom: "#9a4a6a", bottomStyle: "saree", pallu: "#9a4a6a", chappal: "plain" };
const CHACHA: HLook = { skin: "#c8a070", hair: "#000", hairStyle: "bald", lion: "lion", mane: "#8a6a40", fur: "#c8a070", top: "#3a5a6a", topStyle: "kurta", bottom: "#e8e0cc", bottomStyle: "dhoti", chappal: "plain" };
const PASSERS: HLook[] = [
  { skin: "#b07a52", hair: "#1a120c", hairStyle: "short", top: "#2a3a5a", topStyle: "shirt", bottom: "#2a2a30", bottomStyle: "pants", chappal: "plain" },
  { skin: "#c08a64", hair: "#1a120c", hairStyle: "bun", top: "#c84a3a", topStyle: "blouse", bottom: "#d8a040", bottomStyle: "saree", pallu: "#d8a040", chappal: "plain" },
  { skin: "#9a6a44", hair: "#2a2a2a", hairStyle: "short", top: "#e8e4d8", topStyle: "shirt", bottom: "#4a4a50", bottomStyle: "pants", stubble: "#2a2a2a", chappal: "plain" },
];
type P = Act & { look: HLook; lie?: number; show?: boolean };

const GoldPhone = () => <group rotation={[Math.PI / 2 - 0.4, 0, 0]} position={[0, -0.02, 0.02]}><mesh castShadow><boxGeometry args={[0.075, 0.15, 0.01]} /><meshStandardMaterial color="#e0b030" metalness={0.9} roughness={0.2} /></mesh></group>;
const photoTex = (() => { let tx: THREE.Texture | null = null; return () => { if (tx) return tx; const c = document.createElement("canvas"); c.width = 128; c.height = 160; const x = c.getContext("2d")!;
  x.fillStyle = "#3a2a1a"; x.fillRect(0, 0, 128, 160); x.fillStyle = "#c8b898"; x.fillRect(10, 10, 108, 140);
  x.fillStyle = "#d8b888"; x.beginPath(); x.arc(64, 64, 28, 0, 7); x.fill(); x.fillStyle = "#9a4a6a"; x.fillRect(30, 96, 68, 54);
  x.fillStyle = "#2a1a10"; x.beginPath(); x.arc(54, 60, 3, 0, 7); x.arc(74, 60, 3, 0, 7); x.fill(); x.fillStyle = "#c08070"; x.beginPath(); x.arc(64, 72, 4, 0, 7); x.fill();
  tx = new THREE.CanvasTexture(c); return tx; }; })();
const Photo: React.FC = () => <group><mesh castShadow><boxGeometry args={[0.2, 0.25, 0.02]} /><meshStandardMaterial color="#5a3a1a" /></mesh><mesh position={[0, 0, 0.011]}><planeGeometry args={[0.18, 0.23]} /><meshStandardMaterial map={photoTex()} /></mesh></group>;

function sheruAt(t: number, sc: Sc): P {
  const p = hRest(); p.phase = t * 6; p.smile = -0.2; p.eyes = 0.75; p.brow = 0.6;
  const poor = (pos: V, yaw: number, lie = 0): P => ({ pos, yaw, p, look: SHERU_POOR, lie });
  const rich = (pos: V, yaw: number): P => ({ pos, yaw, p, look: SHERU_RICH });
  if (sc.set === "palace") {   // on the golden throne with his gold phone; at the end he takes off his shades
    p.sit = 1; p.smile = 0.5; p.eyes = 0.8; p.brow = 0; p.armL = [-0.75, -0.35]; p.elbowL = -0.6; p.armR = [-0.9, 0.15]; p.elbowR = -1.9; p.handR = <GoldPhone />;
    if (t >= T.naam) { const up = seg(t, T.naam, T.naam + 1.2) * (1 - seg(t, T.ask - 0.4, T.ask + 0.6)); p.sit = 1 - up; p.handR = undefined; p.armR = [-2.6 * up - 0.3 * (1 - up), 0.4]; p.elbowR = -0.3; p.smile = 0.8; }
    if (t >= T.ask) { p.sit = 1; p.handR = undefined; const off = seg(t, 66.0, 66.8); p.armR = [lerp(-0.3, -1.0, seg(t, 65.2, 66.0)) * (1 - seg(t, 67.2, 68.0)) - 0.4, 0.1]; p.elbowR = lerp(-0.3, -2.5, seg(t, 65.2, 66.0)) * (1 - seg(t, 67.2, 68.0));
      p.eyes = off > 0.5 ? 0.85 : 0.8; p.tear = t > 68 ? 0.5 : 0; p.smile = 0.5; p.brow = 0.5; const r = rich(add(THRONE, [0, 0.12, 0.05]), 0); if (off > 0.5) r.look = { ...SHERU_RICH, shades: false }; if (t >= T.follow) { p.smile = 0.9; p.eyes = 0.7; } return r; }
    return rich(t >= T.naam ? lerp3(add(THRONE, [0, 0.12, 0.05]), add(THRONE, [0, 0, 0.5]), seg(t, T.naam, T.naam + 1.2) * (1 - seg(t, T.ask - 0.4, T.ask + 0.6))) : add(THRONE, [0, 0.12, 0.05]), 0);
  }
  if (sc.set === "street") {
    if (t < T.pocket) { const k = seg(t, T.poor, T.pocket); p.walk = 0.7; p.phase = t * 5; p.headPitch = 0.3; return poor(lerp3(add(STR, [0.1, 0, -6]), add(STR, [0.15, 0, -1.2]), k), 0); }
    if (t < T.labour) {   // empty pockets, then looks up at the dream
      p.armL = [-0.15, -0.25]; p.armR = [-0.15, 0.25]; p.headPitch = t < T.dream ? 0.45 : -0.5; p.eyes = t < T.dream ? 0.6 : 0.95; p.brow = t < T.dream ? 1 : 0.3; p.smile = t < T.dream ? -0.4 : 0.35;
      return poor(add(STR, [0.15, 0, -1.2]), 0);
    }
    if (t < T.tall) { const k = seg(t, T.labour, T.tall); p.walk = 0.55; p.phase = t * 4.5; p.spine = 0.3; p.armR = [-2.8, 0.25]; p.elbowR = -2.2; p.armL = [-0.3, -0.1]; p.brow = 1; p.eyes = 0.6; p.mouth = 0.15; p.headPitch = 0.2;
      return poor(lerp3(add(STR, [0.4, 0, -4]), add(STR, [0.3, 0, 1.5]), k), 0); }
    if (t < T.apne) { p.spine = -0.1; p.headPitch = -0.12; p.eyes = 0.8; p.brow = 0.2; p.anger = 0.3; p.smile = 0; return poor(add(STR, [0.1, 0, 0.6]), 0.3); }   // stands tall in the wind
    if (t < T.hunger) { p.armR = [-1.4 * seg(t, 22.4, 23.0), 0.1]; p.elbowR = -0.1; p.brow = 1; p.eyes = 0.95; p.mouth = 0.2; p.headYaw = 0; return poor(add(STR, [0.1, 0, 0.6]), Math.PI); }   // reaches after his family
    if (t < T.breaks) { p.sit = 1; p.spine = 0.3; p.headPitch = 0.5; p.eyes = 0.5; p.brow = 1; p.armL = [-0.9, 0.3]; p.armR = [-0.9, -0.3]; p.elbowL = -1.0; p.elbowR = -1.0; return poor(add(DOOR, [0.45, 0.12, 0.6]), Math.PI / 2 + 0.3); }   // on the doorstep beside the empty plate
    if (t < T.nights) { p.brow = 1; p.eyes = 0.55; p.headPitch = 0.4; return poor(add(STR, [0.2, 0, 0.2]), 0.2); }   // stands still while others hurry past
    if (t < T.thokar) { const k = seg(t, T.pain, 43.8); p.armR = [lerp(-0.75, -2.0, seg(t, 43.6, 44.4)), lerp(0.1, 0.3, seg(t, 43.6, 44.4))]; p.elbowR = lerp(-2.4, -1.5, seg(t, 43.6, 44.4)); p.eyes = 0.7 + 0.2 * k; p.anger = 0.6 * k; p.brow = 0.4; p.tear = 0.6 * (1 - k); p.headPitch = 0.1;
      return poor(add(STR, [0.1, 0, 0.4]), 0.15); }
    if (t < T.show) {   // stumbles under the sack, goes down on a knee, gets up
      const fall = Math.sin(seg(t, 45.4, 46.8) * Math.PI); p.sit = 0.55 * fall; p.spine = 0.3 + 0.3 * fall; p.walk = fall > 0.1 ? 0 : 0.5; p.armR = [-2.8, 0.25]; p.elbowR = -2.2; p.armL = [-0.9 * fall, -0.2]; p.anger = 0.8; p.mouth = 0.3 * fall; p.eyes = 0.7;
      return poor(lerp3(add(STR, [0.3, 0, -1.5]), add(STR, [0.3, 0, 0.3]), seg(t, T.thokar, T.show)), 0);
    }
    if (t < T.tod) { p.headPitch = t < T.trust ? 0 : -0.15; p.eyes = 0.8; p.anger = 0.3; p.brow = 0.1; p.smile = t > 54 ? 0.25 : 0; return poor(add(STR, [0.1, 0, -4.5]), Math.PI); }   // alone, facing the sunrise
    // becoming capable: a flash of gold and the suit appears
    const k = seg(t, 60.6, 61.0); p.armL = [-2.6 * k, -0.5]; p.armR = [-2.6 * k, 0.5]; p.smile = 0.3 + 0.5 * k; p.eyes = 0.85; p.brow = 0;
    const r = poor(add(STR, [0.1, 0, -4.5]), lerp(Math.PI, 0.2, seg(t, T.kabil, 60.5))); if (k > 0.5) r.look = SHERU_RICH; return r;
  }
  // the room at night
  if (t < T.others) { p.sit = 1; p.spine = 0.55; p.headPitch = 0.65; p.eyes = 0.2; p.brow = 1; p.tear = 1; p.armL = [-1.2, 0.45]; p.armR = [-1.2, -0.45]; p.elbowL = -1.9; p.elbowR = -1.9; return poor(add(COT, [0, 0.25, 0.3]), 0); }
  if (t < T.kaash) { p.eyes = 0.95; p.brow = 0.8; p.headYaw = -0.6; p.armL = [0, -0.1]; p.armR = [0, 0.1]; return poor(add(COT, [0, 0.47, 0.85]), Math.PI, 1); }   // lies awake
  if (t < T.pain) { p.sit = 1; p.spine = 0.25; p.headPitch = 0.45; p.eyes = 0.75; p.brow = 1; p.tear = t > 37 ? 0.8 : 0.3; p.armL = [-1.0, 0.35]; p.armR = [-1.0, -0.35]; p.elbowL = -1.0; p.elbowR = -1.0;
    p.handR = <group rotation={[-1.2, 0, 0]} position={[0.06, 0, 0.04]}><Photo /></group>; if (t > T.proud) { p.smile = 0.3; p.eyes = 0.65; } return poor(add(COT, [0, 0.25, 0.3]), 0); }
  p.sit = 1; p.spine = 0.6; p.headPitch = 0.7; p.eyes = 0.1; p.tear = 1; p.brow = 1; p.armL = [-1.2, 0.45]; p.armR = [-1.2, -0.45]; p.elbowL = -1.9; p.elbowR = -1.9;
  return poor(add(COT, [0, 0.25, 0.3]), 0);
}
function othersAt(t: number, sc: Sc): P[] {
  const out: P[] = [];
  if (sc.set === "street" && t >= T.apne && t < T.hunger) {   // his own people turn and walk away
    const k = seg(t, T.apne, T.hunger); [AMMA, CHACHA].forEach((look, i) => { const p = hRest(); p.walk = k > 0.1 ? 1 : 0; p.phase = t * 6 + i; p.headPitch = 0.2; p.smile = -0.2;
      out.push({ pos: lerp3(add(STR, [-0.2 + i * 0.6, 0, -0.6]), add(STR, [-0.2 + i * 0.6, 0, -6.5]), Math.max(0, k - 0.1)), yaw: Math.PI, p, look }); });
  }
  if (sc.set === "street" && t >= T.others && t < T.nights) {   // others hurry ahead
    PASSERS.forEach((look, i) => { const p = hRest(); p.walk = 1; p.phase = t * 9 + i; p.smile = 0.2; const u = ((t - T.others) / 2.2 + i * 0.33) % 1;
      out.push({ pos: add(STR, [-0.6 + i * 0.5, 0, lerp(4, -7, u)]), yaw: Math.PI, p, look }); });
  }
  return out;
}

// ------------------------------------------------------------------ sets
const marbleTex = () => canvasTex("marble", 512, (x, n, r) => {
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { x.fillStyle = (i + j) % 2 ? "#f2ece0" : "#2a2420"; x.fillRect(i * n / 4, j * n / 4, n / 4, n / 4); }
  x.strokeStyle = "rgba(200,170,110,0.9)"; x.lineWidth = 3; for (let k = 0; k <= 4; k++) { x.beginPath(); x.moveTo(k * n / 4, 0); x.lineTo(k * n / 4, n); x.stroke(); x.beginPath(); x.moveTo(0, k * n / 4); x.lineTo(n, k * n / 4); x.stroke(); }
  for (let k = 0; k < 40; k++) { x.strokeStyle = `rgba(150,140,130,${0.15 + r() * 0.2})`; x.lineWidth = 1; x.beginPath(); const sx = r() * n, sy = r() * n; x.moveTo(sx, sy); x.bezierCurveTo(sx + r() * 60, sy + r() * 30, sx + r() * 90, sy - r() * 30, sx + r() * 120, sy + r() * 40); x.stroke(); }
}, [5, 5]);
const signTex = () => canvasTex("sherusign", 512, (x) => {
  x.clearRect(0, 0, 512, 512); const g = x.createLinearGradient(0, 160, 0, 340); g.addColorStop(0, "#fff0a0"); g.addColorStop(0.5, "#e0a820"); g.addColorStop(1, "#a06a10");
  x.fillStyle = "#2a1a08"; x.fillRect(16, 170, 480, 170); x.strokeStyle = "#e0b030"; x.lineWidth = 10; x.strokeRect(22, 176, 468, 158);
  x.fillStyle = g; x.font = "bold 110px 'Noto Sans Devanagari', sans-serif"; x.textAlign = "center"; x.fillText("शेरू भाई", 256, 296);
}, [1, 1]);
const lionArtTex = () => canvasTex("lionart", 256, (x) => {
  x.fillStyle = "#3a2410"; x.fillRect(0, 0, 256, 256); const g = x.createRadialGradient(128, 120, 10, 128, 120, 110); g.addColorStop(0, "#f0c060"); g.addColorStop(1, "#7a4a10");
  x.fillStyle = g; x.beginPath(); x.arc(128, 120, 100, 0, 7); x.fill(); x.fillStyle = "#e8b860"; x.beginPath(); x.arc(128, 130, 52, 0, 7); x.fill();
  x.fillStyle = "#2a1408"; x.beginPath(); x.arc(108, 120, 6, 0, 7); x.arc(148, 120, 6, 0, 7); x.fill(); x.beginPath(); x.moveTo(118, 145); x.lineTo(138, 145); x.lineTo(128, 158); x.fill();
}, [1, 1]);

const Palace: React.FC<{ t: number }> = ({ t }) => {
  const { gl } = useThree(); gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap;
  const floor = useMemo(() => new THREE.MeshStandardMaterial({ map: marbleTex(), roughness: 0.12, metalness: 0.15, color: "#ffffff" }), []);
  const gold = useMemo(() => new THREE.MeshStandardMaterial({ color: "#e0b040", metalness: 0.9, roughness: 0.25 }), []);
  const wall = useMemo(() => new THREE.MeshStandardMaterial({ color: "#efe4cc", roughness: 0.6 }), []);
  const cream = useMemo(() => new THREE.MeshStandardMaterial({ color: "#f4ecd8", roughness: 0.5 }), []);
  const sun = useMemo(() => { const l = new THREE.DirectionalLight(); l.castShadow = true; l.shadow.mapSize.set(2048, 2048); const c = l.shadow.camera; c.left = -6; c.right = 6; c.top = 6; c.bottom = -6; c.near = 1; c.far = 40; l.shadow.bias = -0.0004; l.shadow.normalBias = 0.02; return l; }, []);
  sun.position.set(-7, 6, 5); sun.target.position.set(...THRONE); sun.target.updateMatrixWorld(); sun.intensity = 2.6; sun.color.set("#ffe0b0");
  const spot = useMemo(() => { const l = new THREE.SpotLight(); l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.angle = 0.9; l.penumbra = 0.6; l.decay = 2; l.distance = 10; l.shadow.bias = -0.0005; return l; }, []);
  spot.position.set(0, 3.6, -1.2); spot.target.position.set(...THRONE); spot.target.updateMatrixWorld(); spot.intensity = 18; spot.color.set("#ffd890");
  const glow = seg(t, T.naam, T.naam + 0.8);
  return (
    <group>
      <SkyEnv preset={PRESETS.golden} name="golden" />
      <ambientLight intensity={0.35} color="#ffe8c8" /><hemisphereLight args={["#fff0d8", "#5a4020", 0.4]} />
      <primitive object={sun} /><primitive object={sun.target} /><primitive object={spot} /><primitive object={spot.target} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} material={floor} receiveShadow><planeGeometry args={[14, 14]} /></mesh>
      <mesh position={[0, 2.5, -4.2]} material={wall} receiveShadow><boxGeometry args={[14, 5, 0.2]} /></mesh>
      <mesh position={[6.5, 2.5, 0]} material={wall} receiveShadow><boxGeometry args={[0.2, 5, 14]} /></mesh>
      {[-3, -1.6, 1.6, 3].map((x) => <group key={x}><mesh position={[x, 2.2, -3.6]} material={gold} castShadow receiveShadow><cylinderGeometry args={[0.2, 0.24, 4.4, 20]} /></mesh><mesh position={[x, 0.15, -3.6]} material={gold}><boxGeometry args={[0.6, 0.3, 0.6]} /></mesh><mesh position={[x, 4.45, -3.6]} material={gold}><boxGeometry args={[0.6, 0.2, 0.6]} /></mesh></group>)}
      {[-1, 1].map((s) => <mesh key={"panel" + s} position={[s * 4.6, 2.3, -4.08]}><planeGeometry args={[1.6, 3]} /><meshStandardMaterial color="#d8b060" metalness={0.7} roughness={0.35} /></mesh>)}
      {/* lion painting and the name sign above the throne */}
      <mesh position={[0, 3.0, -4.08]} material={gold}><boxGeometry args={[1.5, 1.5, 0.06]} /></mesh>
      <mesh position={[0, 3.0, -4.04]}><planeGeometry args={[1.3, 1.3]} /><meshStandardMaterial map={lionArtTex()} roughness={0.6} /></mesh>
      <mesh position={[0, 4.15, -4.02]}><planeGeometry args={[2.0, 2.0]} /><meshStandardMaterial map={signTex()} transparent emissive="#ffc040" emissiveIntensity={0.2 + 1.4 * glow} emissiveMap={signTex()} /></mesh>
      {/* the golden throne */}
      <group position={THRONE}>
        <mesh position={[0, 0.45, 0]} material={cream} castShadow receiveShadow><boxGeometry args={[0.95, 0.18, 0.8]} /></mesh>
        <mesh position={[0, 1.1, -0.38]} material={cream} castShadow><boxGeometry args={[0.95, 1.2, 0.14]} /></mesh>
        <mesh position={[0, 1.78, -0.4]} material={gold} castShadow><sphereGeometry args={[0.32, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2]} /></mesh>
        {[-1, 1].map((s) => <group key={s}><mesh position={[s * 0.52, 0.72, 0]} material={gold} castShadow><boxGeometry args={[0.12, 0.12, 0.82]} /></mesh><mesh position={[s * 0.52, 0.42, 0.36]} material={gold} castShadow><cylinderGeometry args={[0.06, 0.05, 0.6, 12]} /></mesh><mesh position={[s * 0.52, 0.8, 0.42]} material={gold}><sphereGeometry args={[0.09, 14, 10]} /></mesh></group>)}
        <mesh position={[0, 0.18, 0]} material={gold} castShadow><boxGeometry args={[1.05, 0.36, 0.88]} /></mesh>
      </group>
      {/* chandelier */}
      <group position={[0, 3.9, -1.2]}>
        <mesh material={gold}><torusGeometry args={[0.6, 0.03, 8, 30]} /></mesh>
        {Array.from({ length: 14 }, (_, k) => { const a = (k / 14) * Math.PI * 2; return <mesh key={k} position={[Math.cos(a) * 0.6, -0.12 - (k % 3) * 0.05, Math.sin(a) * 0.6]}><octahedronGeometry args={[0.05, 0]} /><meshStandardMaterial color="#ffffff" emissive="#fff0c0" emissiveIntensity={1.2} metalness={0.2} roughness={0.05} /></mesh>; })}
        <mesh position={[0, 0.4, 0]} material={gold}><cylinderGeometry args={[0.02, 0.02, 0.8, 6]} /></mesh>
      </group>
      {/* gold sparkles drifting in the light */}
      {Array.from({ length: 40 }, (_, k) => { const r = rng(900 + k); const u = (r() + t * 0.05) % 1; return <mesh key={"sp" + k} position={[-3 + r() * 6, 0.4 + u * 3.4, -3 + r() * 4]}><sphereGeometry args={[0.012, 4, 3]} /><meshBasicMaterial color="#ffe08a" transparent opacity={0.8} /></mesh>; })}
    </group>
  );
};

const Street: React.FC<{ t: number; light: string }> = ({ t, light }) => {
  const { scene, gl } = useThree();
  const night = light === "night";
  const mud = useMemo(() => new THREE.MeshStandardMaterial({ map: dirtTex(30, "#6e5e44"), roughness: 1, color: "#ffffff" }), []);
  const wallMats = useMemo(() => ["#8a7a6a", "#7a8a9a", "#a87a5a", "#6a7a5a", "#9a6a6a", "#8a8070"].map((c) => new THREE.MeshStandardMaterial({ map: mudTex(1, c), roughness: 0.95, color: "#ffffff" })), []);
  const tin = useMemo(() => new THREE.MeshStandardMaterial({ color: "#8a8e94", metalness: 0.6, roughness: 0.45, side: THREE.DoubleSide }), []);
  const sack = useMemo(() => new THREE.MeshStandardMaterial({ map: ropeTex(2), color: "#c8b088", roughness: 1 }), []);
  if (night) { scene.environment = null; gl.toneMappingExposure = 1.2; gl.shadowMap.enabled = true; }
  const moon = useMemo(() => { const l = new THREE.DirectionalLight(); l.castShadow = true; l.shadow.mapSize.set(2048, 2048); const c = l.shadow.camera; c.left = -7; c.right = 7; c.top = 7; c.bottom = -7; c.near = 1; c.far = 50; l.shadow.bias = -0.0004; return l; }, []);
  moon.position.set(STR[0] - 6, 9, 4); moon.target.position.set(...STR); moon.target.updateMatrixWorld(); moon.intensity = 1.6; moon.color.set("#9ab0e0");
  return (
    <group>
      {night ? <>
        <mesh scale={300}><sphereGeometry args={[1, 24, 12]} /><meshBasicMaterial color="#0a1226" side={THREE.BackSide} /></mesh>
        <ambientLight intensity={1.0} color="#6a7aa8" /><primitive object={moon} /><primitive object={moon.target} />
        <pointLight position={add(DOOR, [0.5, 1.9, 0.6])} intensity={7} distance={5} decay={2} color="#ffb060" castShadow />
      </> : <OutdoorLight name={light} shadows focus={STR} />}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={STR} material={mud} receiveShadow><planeGeometry args={[40, 40]} /></mesh>
      {/* shanties on both sides of the lane */}
      {[-1, 1].map((side) => Array.from({ length: 9 }, (_, k) => { const z = -12 + k * 2.1; const r = rng(30 + k + (side + 1) * 20); const h = 2.0 + r() * 0.8;
        return <group key={`h${side}${k}`} position={add(STR, [side * (1.25 + 0.9), 0, z])}>
          <mesh position={[0, h / 2, 0]} material={wallMats[Math.floor(r() * 6)]} castShadow receiveShadow><boxGeometry args={[1.8, h, 2.0]} /></mesh>
          <mesh position={[-side * 0.15, h + 0.08, 0]} rotation={[0, 0, side * 0.18]} material={tin} castShadow receiveShadow><boxGeometry args={[2.2, 0.03, 2.2]} /></mesh>
          {r() < 0.6 ? <mesh position={[-side * 0.905, 0.85, 0.2]} rotation={[0, side * Math.PI / 2, 0]}><planeGeometry args={[0.7, 1.6]} /><meshStandardMaterial color={["#3a2a1a", "#2a4a6a", "#6a2a2a"][k % 3]} /></mesh> : null}
        </group>; }))}
      {/* his door, the empty plate, sacks, wires, a clothesline */}
      <mesh position={add(DOOR, [0.005, 0.85, 0])} rotation={[0, Math.PI / 2, 0]}><planeGeometry args={[0.8, 1.7]} /><meshStandardMaterial color="#4a3020" /></mesh>
      <mesh position={add(DOOR, [0.2, 0.06, 0.25])} castShadow receiveShadow><boxGeometry args={[0.45, 0.12, 0.9]} /><meshStandardMaterial color="#8a8070" roughness={1} /></mesh>
      <group position={PLATE}><mesh castShadow receiveShadow rotation={[0, 0, 0]}><cylinderGeometry args={[0.13, 0.12, 0.015, 24]} /><meshStandardMaterial color="#c8ccd2" metalness={0.85} roughness={0.25} /></mesh><mesh position={[0, 0.01, 0]}><torusGeometry args={[0.125, 0.008, 6, 24]} /><meshStandardMaterial color="#d8dce2" metalness={0.85} roughness={0.25} /></mesh></group>
      {[[0.9, -3.2], [1.0, -2.8], [0.85, -2.4]].map(([x, z], k) => <mesh key={"sk" + k} position={add(STR, [x, 0.25 + (k === 1 ? 0.3 : 0), z])} material={sack} castShadow receiveShadow scale={[0.3, 0.22, 0.42]}><sphereGeometry args={[1, 12, 8]} /></mesh>)}
      {[-6, 0, 6].map((z) => <mesh key={"pole" + z} position={add(STR, [1.05, 2.6, z])} castShadow><cylinderGeometry args={[0.05, 0.07, 5.2, 8]} /><meshStandardMaterial color="#5a5048" /></mesh>)}
      {[0, 1, 2].map((k) => <mesh key={"wire" + k} position={add(STR, [lerp(1.05, -1.2, k / 2) * 0.4 + 0.3, 4.6 - k * 0.15, 0])} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.006, 0.006, 24, 4]} /><meshStandardMaterial color="#1a1a1a" /></mesh>)}
      <mesh position={add(STR, [0, 2.3, 2.5])} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.004, 0.004, 3.4, 4]} /><meshStandardMaterial color="#e8e0d0" /></mesh>
      {[-0.9, -0.3, 0.4].map((x, k) => <mesh key={"cl" + k} position={add(STR, [x, 2.0, 2.5])} rotation={[0, 0, 0.04 * Math.sin(t * 2 + k)]} castShadow><planeGeometry args={[0.4, 0.55]} /><meshStandardMaterial color={["#c84a4a", "#4a7ab0", "#e8c040"][k]} side={THREE.DoubleSide} /></mesh>)}
      {/* the dream: a golden palace glowing in the sky */}
      {t >= T.dream && t < T.labour ? <group position={add(STR, [0, 4.6, -9])} scale={1.2 * seg(t, T.dream, T.dream + 0.6)}>
        <mesh><boxGeometry args={[4, 1.6, 0.4]} /><meshBasicMaterial color="#ffd060" transparent opacity={0.35} /></mesh>
        {[-1.6, 0, 1.6].map((x) => <mesh key={x} position={[x, 1.3, 0]}><sphereGeometry args={[x === 0 ? 0.75 : 0.45, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshBasicMaterial color="#ffe080" transparent opacity={0.4} /></mesh>)}
        <mesh position={[0, 0, -0.3]}><circleGeometry args={[3.4, 32]} /><meshBasicMaterial color="#fff0b0" transparent opacity={0.12} /></mesh>
      </group> : null}
      {/* golden particles when he becomes "capable" */}
      {t >= 60.2 && t < T.naam ? Array.from({ length: 70 }, (_, k) => { const r = rng(k + 3); const a = r() * Math.PI * 2 + t * 2.5; const rad = 0.3 + r() * 0.6 * (1 + seg(t, 60.6, 61.5)); return <mesh key={"gp" + k} position={add(STR, [0.1 + Math.cos(a) * rad, 0.2 + r() * 2.2, -4.5 + Math.sin(a) * rad])}><sphereGeometry args={[0.015, 4, 3]} /><meshBasicMaterial color="#ffd860" /></mesh>; }) : null}
    </group>
  );
};

const Room: React.FC<{ t: number }> = ({ t }) => {
  const { gl, scene } = useThree(); gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap; scene.environment = null; gl.toneMappingExposure = 1.3;
  const wall = useMemo(() => new THREE.MeshStandardMaterial({ map: mudTex(2, "#9a8a70"), roughness: 0.95, color: "#ffffff" }), []);
  const wood = useMemo(() => new THREE.MeshStandardMaterial({ map: woodTex(), color: "#6a4a30", roughness: 0.8 }), []);
  const rope = useMemo(() => new THREE.MeshStandardMaterial({ map: ropeTex(6), color: "#ffffff", roughness: 1 }), []);
  const moon = useMemo(() => { const l = new THREE.DirectionalLight(); l.castShadow = true; l.shadow.mapSize.set(2048, 2048); const c = l.shadow.camera; c.left = -3; c.right = 3; c.top = 3; c.bottom = -3; c.near = 1; c.far = 16; l.shadow.bias = -0.0004; l.shadow.normalBias = 0.02; return l; }, []);
  moon.position.set(ROOM[0] - 6, 3.4, -0.2); moon.target.position.set(ROOM[0] + 0.2, 0.4, -0.4); moon.target.updateMatrixWorld(); moon.intensity = 2.4; moon.color.set("#a8bce8");
  const swing = 0.18 * Math.sin(t * 1.7);   // the bare bulb swings; its shadows sway
  const bulbPos: V = add(BULB, [Math.sin(swing) * 0.5, -0.5 * (1 - Math.cos(swing)), 0]);
  const bulb = useMemo(() => { const l = new THREE.SpotLight(); l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.angle = 1.25; l.penumbra = 0.8; l.decay = 2; l.distance = 7; l.shadow.bias = -0.0006; return l; }, []);
  bulb.position.set(...bulbPos); bulb.target.position.set(bulbPos[0], 0, bulbPos[2]); bulb.target.updateMatrixWorld(); bulb.intensity = 9 * (1 + 0.05 * Math.sin(t * 23)); bulb.color.set("#ffb868");
  return (
    <group>
      <primitive object={moon} /><primitive object={moon.target} /><primitive object={bulb} /><primitive object={bulb.target} />
      <ambientLight intensity={0.45} color="#5a6aa0" /><hemisphereLight args={["#4a5a8a", "#2a2018", 0.3]} />
      <directionalLight position={add(ROOM, [1.5, 2.2, 4])} intensity={0.5} color="#8090c8" />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={ROOM} material={wall} receiveShadow><planeGeometry args={[4, 4]} /></mesh>
      <mesh position={add(ROOM, [0, 1.4, -1.75])} material={wall} receiveShadow><boxGeometry args={[4, 2.8, 0.1]} /></mesh>
      <mesh position={add(ROOM, [1.75, 1.4, 0])} material={wall} receiveShadow><boxGeometry args={[0.1, 2.8, 4]} /></mesh>
      <mesh position={add(ROOM, [0, 2.85, 0])} material={wall} receiveShadow castShadow><boxGeometry args={[4, 0.1, 4]} /></mesh>
      {/* left wall with a barred window */}
      <mesh position={add(ROOM, [-1.75, 0.55, 0])} material={wall} castShadow receiveShadow><boxGeometry args={[0.1, 1.1, 4]} /></mesh>
      <mesh position={add(ROOM, [-1.75, 2.35, 0])} material={wall} castShadow receiveShadow><boxGeometry args={[0.1, 1.0, 4]} /></mesh>
      <mesh position={add(ROOM, [-1.75, 1.45, -1.25])} material={wall} castShadow receiveShadow><boxGeometry args={[0.1, 0.8, 1.5]} /></mesh>
      <mesh position={add(ROOM, [-1.75, 1.45, 1.05])} material={wall} castShadow receiveShadow><boxGeometry args={[0.1, 0.8, 1.9]} /></mesh>
      {[-0.4, -0.2, 0.0].map((z) => <mesh key={z} position={add(ROOM, [-1.72, 1.45, z])} castShadow><cylinderGeometry args={[0.012, 0.012, 0.8, 6]} /><meshStandardMaterial color="#2a2a2a" metalness={0.6} /></mesh>)}
      <mesh position={add(ROOM, [-2.2, 1.45, -0.2])} rotation={[0, Math.PI / 2, 0]}><planeGeometry args={[1.6, 1.2]} /><meshBasicMaterial color="#14204a" /></mesh>
      {/* the bare bulb on its wire */}
      <mesh position={add(BULB, [Math.sin(swing) * 0.25, 0.36, 0])} rotation={[0, 0, swing]}><cylinderGeometry args={[0.004, 0.004, 0.7, 4]} /><meshStandardMaterial color="#1a1a1a" /></mesh>
      <mesh position={bulbPos}><sphereGeometry args={[0.045, 12, 8]} /><meshBasicMaterial color="#fff0c0" toneMapped={false} /></mesh>
      {/* the cot, Amma's photo, an empty plate */}
      <group position={COT}>
        <mesh position={[0, 0.42, 0]} material={rope} castShadow receiveShadow><boxGeometry args={[1.9, 0.04, 0.9]} /></mesh>
        {[-0.45, 0.45].map((z) => <mesh key={z} position={[0, 0.42, z]} material={wood} castShadow><boxGeometry args={[2.0, 0.07, 0.06]} /></mesh>)}
        {[[-0.95, -0.45], [0.95, -0.45], [-0.95, 0.45], [0.95, 0.45]].map(([x, z], k) => <mesh key={k} position={[x, 0.2, z]} material={wood} castShadow><cylinderGeometry args={[0.04, 0.035, 0.42, 8]} /></mesh>)}
      </group>
      <group position={add(ROOM, [0.6, 1.65, -1.68])}><Photo /></group>
      <group position={add(ROOM, [-0.6, 0.01, 0.4])}><mesh castShadow receiveShadow><cylinderGeometry args={[0.13, 0.12, 0.015, 24]} /><meshStandardMaterial color="#c8ccd2" metalness={0.85} roughness={0.25} /></mesh></group>
    </group>
  );
};

// ------------------------------------------------------------------ camera
function camAt(t: number, sc: Sc, s: P): Cam {
  const h = headOf({ pos: s.pos, yaw: s.yaw, p: s.p, lie: s.lie });
  if (sc.set === "palace") {
    if (t < 2.0) { const k = seg(t, 0, 2.0); return { pos: lerp3(add(THRONE, [0.8, 0.5, 4.4]), add(THRONE, [0.5, 0.6, 3.4]), k), target: add(THRONE, [0, 1.15, 0]), fov: 44 }; }
    if (t < T.poor + 0.45) return { pos: add(h, [0.3, -0.45, 1.8]), target: add(h, [0, -0.25, 0]), fov: 40 };   // low angle: the boss
    if (t < T.ask) { const k = seg(t, T.naam, T.ask); return { pos: lerp3(add(THRONE, [0, 1.2, 6.0]), add(THRONE, [0, 1.6, 6.8]), k), target: add(THRONE, [0, 2.0, -1.0]), fov: 50 }; }
    if (t < T.follow) return { pos: add(h, [0.25, 0.0, 1.45]), target: add(h, [0, -0.1, 0]), fov: 36 };
    const k = seg(t, T.follow, END); return { pos: lerp3(add(h, [0.2, 0.0, 1.2]), add(THRONE, [0.4, 1.4, 4.8]), k), target: lerp3(add(h, [0, -0.06, 0]), add(THRONE, [0, 1.6, -0.5]), k), fov: 38 };
  }
  if (sc.set === "street") {
    if (t < T.pocket) return { pos: add(s.pos, [0.6, 1.2, 3.2]), target: add(s.pos, [0, 1.1, -1]), fov: 44 };
    if (t < T.dream) return { pos: add(s.pos, [0.35, 1.1, 2.1]), target: add(s.pos, [0, 0.95, 0]), fov: 42 };   // empty pockets
    if (t < T.labour) return { pos: add(s.pos, [0.3, 0.7, 1.6]), target: add(s.pos, [0, 4.5, -10]), fov: 50 };     // the dream in the sky
    if (t < T.tall) return { pos: add(s.pos, [0.55, 1.1, 2.7]), target: add(s.pos, [0, 1.2, 0]), fov: 44 };
    if (t < T.nobody) return { pos: add(h, [0.3, -0.5, 1.6]), target: add(h, [0, -0.2, 0]), fov: 40 };
    if (t < T.apne) return faceCam(h, s.yaw, 1.3, 0.25, 0.0);
    if (t < T.hunger) return { pos: add(h, rotY([0.35, 0.1, -1.2], s.yaw)), target: add(STR, [0.1, 1.0, -4]), fov: 42 };   // over his shoulder as they walk away
    if (t < 25.5) return { pos: add(PLATE, [0.3, 0.5, -0.45]), target: add(PLATE, [0, 0, 0.05]), fov: 40 };   // the empty plate at the door
    if (t < T.breaks) return { pos: add(DOOR, [1.8, 1.1, 2.4]), target: add(DOOR, [0.3, 0.6, 0.4]), fov: 42 };
    if (t < T.nights) return { pos: add(STR, [0.3, 1.4, 4.4]), target: add(STR, [0.2, 1.0, 0]), fov: 46 };
    if (t < T.thokar) return faceCam(h, s.yaw, 1.4, 0.3, 0.0);
    if (t < T.show) return { pos: add(s.pos, [0.6, 0.8, 2.4]), target: add(s.pos, [0, 0.8, 0]), fov: 46 };
    if (t < T.alone) return { pos: add(STR, [0.5, 1.0, 2.0]), target: add(STR, [0, 1.4, -10]), fov: 46 };      // his long shadow toward us
    if (t < T.trust) { const k = seg(t, T.alone, T.trust); return { pos: lerp3(add(STR, [0.6, 2.2, 1.0]), add(STR, [0.6, 4.5, 3.5]), k), target: add(STR, [0.1, 0.8, -4.5]), fov: 46 }; }
    if (t < T.tod) return { pos: add(h, rotY([0.35, 0.0, 1.3], s.yaw)), target: add(h, [0, -0.06, 0]), fov: 36 };
    return { pos: add(s.pos, [0.4, 1.3, 2.6 + seg(t, T.kabil, T.naam) * 0.6]), target: add(s.pos, [0, 1.15, 0]), fov: 44 };
  }
  // room
  if (t < T.others) return { pos: add(COT, [1.1, 1.3, 2.3]), target: add(COT, [0, 0.6, 0.3]), fov: 44 };
  if (t < T.kaash) return { pos: add(h, [0.2, 0.75, 0.3]), target: h, fov: 40 };
  if (t < T.proud) return { pos: add(COT, [-0.9, 1.05, 1.7]), target: add(COT, [0, 0.75, 0.3]), fov: 42 };
  if (t < T.pain) return faceCam(h, s.yaw, 1.2, 0.2, 0.0);
  return { pos: add(COT, [1.0, 1.25, 2.2]), target: add(COT, [0, 0.75, 0.3]), fov: 42 };
}

const Person: React.FC<{ a: P }> = ({ a }) => (
  <group position={a.pos} rotation={[0, a.yaw, 0]}>
    <group position={[0, (a.lie ?? 0) * 0.12, 0]} rotation={[-(a.lie ?? 0) * Math.PI / 2, 0, 0]}><Human look={a.look} p={a.p as HPose} /></group>
  </group>
);

const Scene: React.FC<{ t: number }> = ({ t }) => {
  const sc = sceneAt(t);
  const s = sheruAt(t, sc);
  const others = othersAt(t, sc);
  const sackOn = sc.set === "street" && ((t >= T.labour && t < T.tall) || (t >= T.thokar && t < T.show));
  return (
    <>
      <CameraRig cam={camAt(t, sc, s)} />
      {sc.set === "palace" ? <Palace t={t} /> : sc.set === "street" ? <Street t={t} light={sc.light} /> : <Room t={t} />}
      <Person a={s} />
      {others.map((a, k) => <Person key={k} a={a} />)}
      {sackOn ? <mesh position={add(s.pos, rotY([0.16, 1.68 - 0.25 * s.p.sit, -0.05 + 0.25 * s.p.spine], s.yaw))} castShadow scale={[0.26, 0.2, 0.42]} rotation={[0, s.yaw, 0.3]}><sphereGeometry args={[1, 12, 8]} /><meshStandardMaterial color="#c8b088" roughness={1} /></mesh> : null}
      {/* empty pocket linings pulled out */}
      {sc.set === "street" && t >= T.pocket && t < T.dream ? [-1, 1].map((sd) => <mesh key={sd} position={add(s.pos, rotY([sd * 0.2, 0.82, 0.04], s.yaw))} rotation={[0, s.yaw, sd * 0.3]} castShadow><boxGeometry args={[0.06, 0.1, 0.012]} /><meshStandardMaterial color="#e8e0d0" roughness={1} /></mesh>) : null}
      {/* sunglasses in his hand after he takes them off */}
      {sc.set === "palace" && t > 66.6 && t < 67.6 ? <mesh position={add(headOf({ pos: s.pos, yaw: s.yaw, p: s.p }), [0.12, -0.25, 0.2])}><boxGeometry args={[0.12, 0.03, 0.01]} /><meshStandardMaterial color="#0a0a0c" metalness={0.6} roughness={0.1} /></mesh> : null}
    </>
  );
};

// ------------------------------------------------------------------ overlays
const gradeCSS = (g: Sc["grade"], frame: number) => g === "rich" ? "saturate(1.15) contrast(1.06) brightness(1.04)" : g === "past" ? "sepia(0.25) saturate(0.85) contrast(1.06)" : g === "night" ? "saturate(0.8) contrast(1.1)" : g === "sunrise" ? "saturate(1.1) contrast(1.05)" : `saturate(0.6) contrast(1.06) brightness(${0.95 + 0 * frame})`;
export const SheruBhai3D: React.FC = () => {
  const frame = useCurrentFrame(); const t = frame / FPS; const sc = sceneAt(t);
  const sub = SUBS.find(([a, b]) => t >= a && t < b);
  const scratch = t >= T.poor && t < T.poor + 0.45;   // record-scratch freeze into the past
  const rewind = t >= T.poor + 0.45 && t < T.story;
  const cuts = [2.0, T.pocket, T.dream, T.labour, T.tall, T.nobody, T.apne, T.hunger, 25.5, T.breaks, T.others, T.nights, T.kaash, T.proud, T.pain, T.thokar, T.show, T.alone, T.trust, T.tod, T.kabil, T.naam, T.ask, T.follow];
  let dip = 0; for (const c of cuts) dip = Math.max(dip, 1 - Math.abs(t - c) / 0.08);
  const white = Math.max(0, 1 - Math.abs(t - 60.8) / 0.25, 1 - Math.abs(t - T.naam) / 0.15);
  const fade = Math.min(clamp(t / 0.3), clamp((END - t) / 1.5));
  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <AbsoluteFill style={{ filter: scratch ? "grayscale(1) contrast(1.3)" : gradeCSS(sc.grade, frame), transform: rewind ? `translateX(${(Math.sin(frame * 11) * 10) | 0}px)` : scratch ? `scale(${1 + 0.06 * seg(t, T.poor, T.poor + 0.2)})` : "none" }}>
        <ThreeCanvas width={1080} height={1920} shadows camera={{ fov: 40, position: [0, 2, 6] }}><Scene t={t} /></ThreeCanvas>
      </AbsoluteFill>
      {sc.grade === "night" ? <AbsoluteFill style={{ background: "rgba(20,30,70,0.18)", mixBlendMode: "multiply" }} /> : null}
      {sc.grade === "rich" ? <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 30%, rgba(255,210,120,0.18), rgba(0,0,0,0) 65%)", mixBlendMode: "screen" }} /> : null}
      {rewind ? <div style={{ position: "absolute", top: 140, left: 80, fontSize: 70, color: "rgba(255,255,255,0.9)", fontFamily: "sans-serif", fontWeight: 900, letterSpacing: -8 }}>◀◀</div> : null}
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(0,0,0,0) 52%, rgba(0,0,0,0.5) 100%)" }} />
      {sub ? <div style={{ position: "absolute", top: 1300, left: 60, right: 60, textAlign: "center", fontFamily: "'Noto Serif Devanagari', serif", fontWeight: 700, fontSize: 54, lineHeight: 1.4, color: "#faf6ee", WebkitTextStroke: "3px #0c0e18", paintOrder: "stroke fill", textShadow: "0 4px 14px rgba(0,0,0,0.75)" }}>{sub[2]}</div> : null}
      <AbsoluteFill style={{ backgroundColor: "#fff", opacity: white * 0.85 }} />
      <AbsoluteFill style={{ backgroundColor: "#000", opacity: Math.max(1 - fade, dip * 0.35) }} />
    </AbsoluteFill>
  );
};
