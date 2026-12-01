import * as THREE from "three";
import { useMemo } from "react";
import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { HLook, HPose, Human, clamp, dirtTex, hRest, lerp, nightSkyMat, ropeTex, seg, strawTex, useGrass, useLeaves, woodTex } from "./Real";
import { Act, Blob, Cam, CameraRig, Grade, OutdoorLight, Overlay, Sub, Tree, V, add, faceCam, gradeFilter, headOf, layerTransform, lerp3, rotY, yawTo } from "./Stage";

// Kaliya's truth (reel-DgZUZAtusgX): his "ghamand" was his late father's unfinished dream.
// Characters are our own designs in the spirit of the cartoon (a chubby wrestler boy with a hair tuft, a lean boy in a saffron dhoti), not copies.
export const DURATION = 2315;
const FPS = 30;
const END = DURATION / FPS;

const SUBS: Sub[] = [
  [0.0, 3.9, "कालिया खुद को ढोलकपुर का सबसे बड़ा पहलवान इसलिए कहता था,"],
  [3.9, 9.15, "क्योंकि ये उसका घमंड नहीं, अपने पिता के अधूरे सपने को जिंदा रखने की कोशिश थी।"],
  [9.15, 11.8, "ढोलकपुर में सब कालिया पर हंसते थे।"],
  [11.8, 15.15, "वो भीम के सामने हर बार हारता, मिट्टी में गिरता।"],
  [15.15, 19.5, "फिर भी सीना तानकर कहता, \"मैं हूँ यहाँ का सबसे बड़ा पहलवान।\""],
  [19.5, 22.6, "सब कहते, \"इसमें तो बिना बात का घमंड भरा है।\""],
  [22.6, 28.1, "पर किसी ने कभी ये नहीं सोचा कि वो हारकर भी रोज अखाड़े क्यों लौट आता है।"],
  [28.1, 32.15, "कई साल पहले कालिया के पिता इसी गांव के नामी पहलवान थे।"],
  [32.15, 35.2, "रात को वे बेटे के सिर पर हाथ रखकर कहते,"],
  [35.2, 41.2, "\"बेटा, एक दिन तू ऐसा पहलवान बनना कि ढोलकपुर का नाम दूर-दूर तक रोशन हो।\""],
  [41.2, 44.2, "लेकिन वो दिन आने से पहले ही वे दुनिया छोड़ गए।"],
  [44.25, 47.8, "तभी से कालिया के लिए पहलवानी सिर्फ खेल नहीं रही,"],
  [47.8, 50.0, "वो पिता की आखिरी इच्छा बन गई।"],
  [50.1, 54.6, "एक शाम भीम ने उसे अकेले अखाड़े की मिट्टी माथे से लगाते देखा।"],
  [54.65, 56.1, "कालिया धीमे से बोला,"],
  [56.1, 59.4, "\"बाबा, आज भी हार गया, पर कल फिर आऊंगा।\""],
  [59.4, 61.9, "छोटा भीम चुपचाप खड़ा रह गया।"],
  [61.9, 65.5, "उस दिन के बाद भीम ने कभी कालिया का मजाक नहीं उड़ाया।"],
  [65.6, 69.0, "हर घमंड सा दिखने वाला इंसान घमंडी नहीं होता।"],
  [69.1, 73.4, "कई बार वो किसी अपने के सपने का बोझ उठाकर चल रहा होता है।"],
];
const T = { why: 3.9, laugh: 9.15, lose: 11.8, chest: 15.15, ghamand: 19.5, returns: 22.6, father: 28.1, night: 32.15, beta: 35.2, gone: 41.2, since: 44.25, wish: 47.8,
  evening: 50.1, said: 54.65, baba: 56.1, silent: 59.4, never: 61.9, moral: 65.6, burden: 69.1 };

type Scene = "boast" | "photo" | "day" | "fatherDay" | "night" | "empty" | "train" | "eve" | "friends" | "end";
const sceneAt = (t: number): Scene => t < T.why ? "boast" : t < T.laugh ? "photo" : t < T.father ? "day" : t < T.night ? "fatherDay" : t < T.gone ? "night" : t < T.since ? "empty"
  : t < T.evening ? "train" : t < T.never ? "eve" : t < T.moral ? "friends" : "end";
const gradeAt = (s: Scene): Grade => s === "boast" ? "sepia" : s === "fatherDay" || s === "empty" ? "memory" : s === "night" ? "night" : "normal";
const lightAt = (s: Scene, t: number) => s === "boast" ? "noon" : s === "photo" ? "eve" : s === "day" ? (t >= T.returns ? "morn" : "day") : s === "fatherDay" ? "golden" : s === "empty" ? "eve" : s === "train" ? "morn" : s === "eve" ? "sunset" : s === "friends" ? "day" : "sunset";

// ------------------------------------------------------------------ the village: an akhada (mud pit) under a big tree, huts, a saffron flag
const AK: V = [0, 0, 0];
const KA0: V = [0.38, 0, 0.05], BH0: V = [-0.38, 0, 0.05];
const COT: V = [4.4, 0, 2.6];
const TREE: V = [-2.9, 0, -1.6];
const KIDS: V[] = [[1.7, 0, 1.6], [2.2, 0, 1.0], [1.1, 0, 2.0]];

// ------------------------------------------------------------------ characters (our designs)
const KALIYA: HLook = { skin: "#7a4e30", hair: "#120a06", hairStyle: "kid", top: "#7a4e30", topStyle: "shirt", bottom: "#6a2e22", bottomStyle: "dhoti", vest: "#e8b830", chappal: "plain" };
const BHEEM: HLook = { skin: "#a8724a", hair: "#120a06", hairStyle: "kid", top: "#a8724a", topStyle: "shirt", bottom: "#ee7a1a", bottomStyle: "dhoti" };
const BABA: HLook = { skin: "#6e4428", hair: "#1a120c", hairStyle: "short", top: "#6e4428", topStyle: "shirt", bottom: "#a8201e", bottomStyle: "dhoti", moustache: "#120a06", stubble: "#2a1a10" };
const KID_LOOKS: HLook[] = [
  { skin: "#b07a52", hair: "#1a100a", hairStyle: "kidgirl", top: "#d83a7a", topStyle: "frock", bottom: "#d83a7a", bottomStyle: "shorts", bindi: true },
  { skin: "#9a6a44", hair: "#1a100a", hairStyle: "kid", top: "#3a8a5a", topStyle: "shirt", bottom: "#e8e0cc", bottomStyle: "shorts" },
  { skin: "#c08a60", hair: "#1a100a", hairStyle: "kid", top: "#4a6ab0", topStyle: "shirt", bottom: "#5a4a3a", bottomStyle: "shorts" },
];
const KA_SCALE: V = [0.84, 0.7, 0.84];       // chubby
const KA_KID: V = [0.66, 0.52, 0.66];        // young Kaliya in the memory
type P = Act & { sc: V; lie?: number; show?: boolean };

// props
const Gada: React.FC<{ s?: number }> = ({ s = 1 }) => (
  <group scale={s} rotation={[Math.PI / 2, 0, 0]} position={[0, -0.02, -0.05]}>
    <mesh position={[0, 0.25, 0]}><cylinderGeometry args={[0.02, 0.025, 0.5, 8]} /><meshStandardMaterial color="#8a6a2a" metalness={0.5} roughness={0.4} /></mesh>
    <mesh position={[0, 0.58, 0]}><sphereGeometry args={[0.13, 18, 14]} /><meshStandardMaterial color="#d8a830" metalness={0.75} roughness={0.3} /></mesh>
    <mesh position={[0, 0.58, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.13, 0.012, 6, 24]} /><meshStandardMaterial color="#a87a20" metalness={0.75} roughness={0.3} /></mesh>
    <mesh position={[0, 0.73, 0]}><coneGeometry args={[0.04, 0.08, 10]} /><meshStandardMaterial color="#d8a830" metalness={0.75} roughness={0.3} /></mesh>
  </group>
);
const photoTex = (() => { let tx: THREE.Texture | null = null; return () => { if (tx) return tx; const c = document.createElement("canvas"); c.width = 128; c.height = 160; const x = c.getContext("2d")!;
  x.fillStyle = "#5a3a1a"; x.fillRect(0, 0, 128, 160); x.fillStyle = "#c8b898"; x.fillRect(10, 10, 108, 140);
  x.fillStyle = "#6e4428"; x.beginPath(); x.arc(64, 62, 26, 0, 7); x.fill(); x.fillRect(30, 92, 68, 58);
  x.fillStyle = "#120a06"; x.beginPath(); x.arc(64, 50, 26, Math.PI, 0); x.fill(); x.fillRect(46, 70, 36, 6); x.fillStyle = "#a8201e"; x.fillRect(30, 135, 68, 15);
  tx = new THREE.CanvasTexture(c); return tx; }; })();
const Photo: React.FC<{ garland?: boolean }> = ({ garland = true }) => (
  <group>
    <mesh><boxGeometry args={[0.2, 0.25, 0.02]} /><meshStandardMaterial color="#5a3a1a" /></mesh>
    <mesh position={[0, 0, 0.011]}><planeGeometry args={[0.18, 0.23]} /><meshStandardMaterial map={photoTex()} /></mesh>
    {garland ? Array.from({ length: 16 }, (_, k) => { const a = Math.PI * 0.05 + (k / 15) * Math.PI * 0.9; return <mesh key={k} position={[Math.cos(a) * 0.11, 0.1 - Math.sin(a) * 0.17, 0.02]}><sphereGeometry args={[0.014, 8, 6]} /><meshStandardMaterial color={k % 2 ? "#f0a020" : "#e86a10"} /></mesh>; }) : null}
  </group>
);

function kaliyaAt(t: number, s: Scene): P {
  const p = hRest(); p.phase = t * 7; p.smile = 0.2;
  const act = (pos: V, yaw: number, lie = 0, sc: V = KA_SCALE): P => ({ pos, yaw, p, lie, sc, s: sc[1] });
  if (s === "boast" || (s === "day" && t >= T.chest && t < T.returns)) {   // chest out, fists up: "the biggest wrestler here!"
    p.armL = [-2.75, -0.45]; p.armR = [-2.75, 0.45]; p.elbowL = -0.3; p.elbowR = -0.3; p.spine = -0.15; p.headPitch = -0.2; p.smile = 1; p.mouth = 0.5 + 0.3 * Math.abs(Math.sin(t * 8)); p.eyes = 0.7; p.anger = 0.2;
    if (s === "day" && t >= T.ghamand) { p.mouth = 0.2; p.armL = [-0.4, -0.5]; p.armR = [-0.4, 0.5]; p.spine = -0.1; p.smile = 0.6; }
    return act(s === "boast" ? KA0 : add(KA0, [0.15, 0, 0.35]), s === "boast" ? -0.3 : 0.5);
  }
  if (s === "photo") { p.sit = 1; p.spine = 0.3; p.headPitch = 0.45; p.eyes = 0.6; p.brow = 1; p.smile = -0.3; p.tear = 0.5; p.armL = [-1.0, 0.35]; p.armR = [-1.0, -0.35]; p.elbowL = -1.0; p.elbowR = -1.0;
    p.handR = <group rotation={[-1.2, 0, 0]} position={[0.06, 0, 0.04]}><Photo /></group>; return act([1.95, 0.2, 0.2], -0.9); }
  if (s === "day") {
    if (t < T.lose) { p.armL = [-1.2, -0.3]; p.armR = [-1.2, 0.3]; p.elbowL = -0.6; p.elbowR = -0.6; p.spine = 0.35; p.anger = 0.8; p.eyes = 0.9; p.smile = 0; return act(KA0, -Math.PI / 2); }   // wrestling stance
    if (t < T.chest) {   // grapples, gets thrown, falls in the mud
      const thr = seg(t, 13.3, 14.3); p.armL = [-1.4, -0.2]; p.armR = [-1.4, 0.2]; p.elbowL = -0.4; p.elbowR = -0.4; p.spine = 0.4 * (1 - thr); p.anger = 1; p.mouth = thr > 0 ? 0.7 : 0.2; p.eyes = thr > 0.5 ? 1.15 : 0.9;
      const pos = lerp3(add(KA0, [-0.1 * Math.sin(t * 6), 0, 0]), add(KA0, [0.55, 0, 0.05]), thr);
      return act(add(pos, [0, Math.sin(thr * Math.PI) * 0.3, 0]), -Math.PI / 2, thr);
    }
    // the next morning he walks back to the akhada, a little sore
    const k = seg(t, T.returns, T.father - 0.4); p.walk = 0.8; p.phase = t * 5; p.smile = 0.3; p.brow = 0.3; p.headPitch = 0.1; p.handR = <Gada s={0.8} />; p.armR = [-0.35, -0.1];
    return act(lerp3([3.6, 0, 3.2], add(AK, [0.6, 0, 0.9]), k), yawTo([3.6, 0, 3.2], [0.6, 0, 0.9]));
  }
  if (s === "fatherDay") { p.smile = 1; p.mouth = 0.4 * Math.abs(Math.sin(t * 9)); p.eyes = 0.7; p.armL = [-2.6, -0.4]; p.armR = [-2.6, 0.4]; return act([1.5, 0, 1.4], -2.4, 0, KA_KID); }   // little Kaliya cheering his father
  if (s === "night") { p.eyes = t < T.beta + 3 ? 0.9 : 0.4; p.smile = 0.6; p.armL = [0, -0.2]; p.armR = [0, 0.2]; p.headYaw = 0.6; return act(add(COT, [0.15, 0.48, 0.55]), 0, 1, KA_KID); }   // lying on the cot
  if (s === "empty") { p.sit = 1; p.spine = 0.5; p.headPitch = 0.5; p.eyes = 0.3; p.brow = 1; p.tear = 1; p.smile = -0.5; p.armL = [-1.2, 0.5]; p.armR = [-1.2, -0.5]; p.elbowL = -1.4; p.elbowR = -1.4; p.handR = <Gada s={0.7} />;
    return act(add(COT, [-0.75, 0, 0.0]), Math.PI / 2, 0, KA_KID); }
  if (s === "train") {   // trains alone at dawn: swings his father's gada
    const c = Math.sin(t * 3.2); p.handR = <Gada />; p.handL = undefined; p.armR = [-2.4 + 0.9 * c, 0.2]; p.armL = [-2.2 + 0.9 * c, -0.2]; p.elbowR = -0.4; p.elbowL = -0.4; p.anger = 0.7; p.mouth = 0.3; p.spine = 0.1 * c; p.eyes = 0.85;
    return act(add(AK, [0.2, 0, 0.2]), 0.3);
  }
  if (s === "eve") {   // alone at dusk: kneels, puts the akhada soil to his forehead, whispers to his Baba
    const k = seg(t, T.evening, 51.6); p.sit = 0.65 * k; p.spine = 0.25 + 0.25 * k; p.headPitch = 0.3; p.eyes = 0.5; p.brow = 1; p.smile = -0.2;
    p.armR = [lerp(-0.4, -1.0, seg(t, 52.0, 53.2)), 0.1]; p.elbowR = lerp(-0.3, -2.5, seg(t, 52.0, 53.2)); p.handR = <mesh position={[0, 0, 0.02]}><sphereGeometry args={[0.035, 8, 6]} /><meshStandardMaterial color="#8a5030" roughness={1} /></mesh>;
    if (t > T.said) { p.armR = [-0.4, 0.1]; p.elbowR = -0.3; p.handR = undefined; p.headPitch = -0.45; p.eyes = 0.7; p.tear = clamp((t - T.said) / 1.5); p.mouth = t > T.baba && t < T.silent ? 0.2 + 0.2 * Math.abs(Math.sin(t * 7)) : 0; p.smile = t > 58.3 ? 0.4 : -0.2; }
    return act(add(AK, [0.1, 0, 0.1]), 0.6);
  }
  if (s === "friends") { const k = seg(t, T.never + 0.3, 63.2); p.sit = 0.7 * (1 - k); p.armR = [-1.4 + 0.4 * (1 - k), 0.1]; p.elbowR = -0.1; p.smile = 0.3 + 0.7 * k; p.eyes = 0.8; return act(add(KA0, [0.25, 0, 0.1]), -Math.PI / 2); }
  // walks home at sunset with the gada on his shoulder
  const k = seg(t, T.moral, END - 1); p.walk = 1; p.phase = t * 5.5; p.armR = [-2.7, -0.2]; p.elbowR = -2.0; p.handR = <group rotation={[0, 0, 1.3]}><Gada s={0.8} /></group>; p.smile = 0.5; p.headPitch = -0.1;
  return act(lerp3(add(AK, [0.6, 0, 0.9]), [-3.5, 0, 6.5], k), yawTo([0.6, 0, 0.9], [-3.5, 0, 6.5]));
}
function bheemAt(t: number, s: Scene): P {
  const p = hRest(); p.phase = t * 7; p.smile = 0.5;
  const sc: V = [0.72, 0.72, 0.72];
  const act = (pos: V, yaw: number, show = true): P => ({ pos, yaw, p, sc, s: 0.72, show });
  if (s === "day" && t < T.chest) {
    if (t < T.lose) { p.armL = [-1.2, -0.3]; p.armR = [-1.2, 0.3]; p.elbowL = -0.6; p.elbowR = -0.6; p.spine = 0.3; p.smile = 0.4; p.eyes = 0.9; return act(BH0, Math.PI / 2); }
    const thr = seg(t, 13.3, 14.0); p.armL = [-1.4 - 1.2 * thr, -0.2]; p.armR = [-1.4 - 1.2 * thr, 0.2]; p.spine = 0.4 - 0.5 * thr; p.smile = 0.6; p.mouth = thr > 0 ? 0.4 : 0;
    return act(add(BH0, [0.15 * Math.sin(t * 6) * (1 - thr), 0, 0]), Math.PI / 2);
  }
  if (s === "day" && t < T.returns) { p.smile = 0.7; p.armL = [-0.3, -0.2]; p.armR = [-0.3, 0.2]; return act(add(BH0, [-0.3, 0, 0.3]), 1.0); }
  if (s === "eve") {   // watches from behind the tree, silent
    const k = seg(t, T.silent, 60.6); p.headPitch = 0.1; p.brow = 0.8 * k + 0.3; p.eyes = 0.95; p.smile = 0.1 - 0.3 * k; p.armL = [-0.3, 0.3]; p.armR = [-0.4, -0.1];
    return act(add(TREE, [0.5, 0, 0.6]), yawTo(add(TREE, [0.5, 0, 0.6]), AK));
  }
  if (s === "friends") { const k = seg(t, T.never + 0.3, 63.2); p.armR = [-1.4 + 0.3 * k, 0.1]; p.elbowR = -0.1; p.smile = 1; p.eyes = 0.8; p.spine = 0.3 * (1 - k); return act(add(BH0, [-0.1, 0, 0.1]), Math.PI / 2); }
  return act(BH0, 0, false);
}
function babaAt(t: number, s: Scene): P {
  const p = hRest(); p.phase = t * 7; p.smile = 0.6;
  const sc: V = [1.12, 1.06, 1.12];
  const act = (pos: V, yaw: number, show = true): P => ({ pos, yaw, p, sc, s: 1.06, show });
  if (s === "fatherDay") {   // the famous wrestler lifts his gada to cheers
    const c = Math.sin(t * 2.6); p.handR = <Gada s={1.2} />; p.armR = [-2.9 + 0.3 * c, 0.15]; p.armL = [-0.6, -0.6]; p.elbowR = -0.2; p.smile = 1; p.eyes = 0.75; p.headPitch = -0.15;
    return act(add(AK, [0, 0, 0.1]), 0.4);
  }
  if (s === "night") { p.sit = 1; p.spine = 0.35; p.headPitch = 0.4; p.headYaw = -0.5; p.smile = 0.7; p.eyes = 0.75; p.armR = [-1.25, 0.6]; p.elbowR = -0.4; p.mouth = t > T.beta ? 0.15 + 0.15 * Math.abs(Math.sin(t * 7)) : 0; p.armL = [-0.8, -0.2]; p.elbowL = -0.9;
    return act(add(COT, [-0.35, 0.18, 0.75]), Math.PI / 2 + 0.3); }
  return act(AK, 0, false);
}
function kidsAt(t: number, s: Scene, k: number): P {
  const p = hRest(); p.phase = t * 7 + k; p.smile = 1;
  const sc: V = [0.66, 0.66, 0.66];
  const show = s === "boast" || (s === "day" && t < T.returns) || s === "fatherDay" || s === "friends";
  const pos = KIDS[k];
  if (s === "friends") { p.smile = 0.8; p.armL = [-1.2, -0.5 - 0.25 * Math.sin(t * 12 + k)]; p.armR = [-1.2, 0.5 + 0.25 * Math.sin(t * 12 + k)]; p.elbowL = -0.9; p.elbowR = -0.9; }   // clap for both
  else if (s === "fatherDay") { p.armL = [-2.6, -0.4]; p.armR = [-2.6, 0.4]; p.mouth = 0.5; }
  else { p.armR = [-1.5, -0.1]; p.elbowR = 0; p.mouth = 0.4 + 0.3 * Math.abs(Math.sin(t * 9 + k)); p.eyes = 0.3; p.headPitch = -0.2 + 0.08 * Math.sin(t * 9 + k); p.armL = [-0.4, 0.4]; p.elbowL = -1.6; }   // point and laugh
  return { pos, yaw: yawTo(pos, AK), p, sc, s: 0.66, show };
}

// ------------------------------------------------------------------ world
const Village: React.FC<{ t: number; s: Scene }> = ({ t, s }) => {
  const { gl, scene } = useThree();
  const night = s === "night";
  const ground = useMemo(() => new THREE.MeshStandardMaterial({ map: dirtTex(40, "#8a7448"), roughness: 1, color: "#ffffff" }), []);
  const pit = useMemo(() => new THREE.MeshStandardMaterial({ map: dirtTex(8, "#a05a34"), roughness: 1, color: "#ffffff" }), []);
  const straw = useMemo(() => new THREE.MeshStandardMaterial({ map: strawTex(2), roughness: 1, color: "#ffffff" }), []);
  const wall = useMemo(() => new THREE.MeshStandardMaterial({ color: "#c8a878", roughness: 0.95 }), []);
  const wood = useMemo(() => new THREE.MeshStandardMaterial({ map: woodTex(), color: "#7a5a3a", roughness: 0.85 }), []);
  const rope = useMemo(() => new THREE.MeshStandardMaterial({ map: ropeTex(6), color: "#ffffff", roughness: 1 }), []);
  const sky = useMemo(() => nightSkyMat(), []);
  const leaves = useLeaves([{ c: [TREE[0], 4.3, TREE[2]], r: 2.2, n: 700 }, { c: [TREE[0] + 1.4, 3.9, TREE[2] + 0.5], r: 1.2, n: 260 }, { c: [6.5, 3.6, -4], r: 1.6, n: 260 }, { c: [-6.5, 3.8, 3], r: 1.6, n: 260 }], 33, 0.3);
  const grass = useGrass(1400, 44, (r) => { const x = -10 + r() * 20, z = -9 + r() * 20; if (Math.abs(x) < 2.3 && Math.abs(z) < 2.3) return null; if (Math.hypot(x - COT[0], z - COT[2]) < 1.3) return null; return [x, z]; }, 0.28, "#8a9a46");
  if (night) { scene.environment = null; gl.toneMappingExposure = 1.2; }
  return (
    <group>
      {night ? <>
        <mesh material={sky} scale={500}><sphereGeometry args={[1, 32, 16]} /></mesh>
        <mesh position={[-60, 90, -200]}><sphereGeometry args={[6, 20, 14]} /><meshBasicMaterial color="#f4f0de" fog={false} /></mesh>
        <ambientLight intensity={1.5} color="#6a7aa8" /><hemisphereLight args={["#6a7ab0", "#2a2418", 0.8]} />
        <directionalLight position={[-6, 10, -8]} intensity={2.6} color="#a8bce8" /><directionalLight position={[3, 3, 8]} intensity={0.8} color="#8090c0" />
        <pointLight position={add(COT, [0.9, 0.9, 0.4])} intensity={7} distance={5} decay={2} color="#ffb060" />
      </> : <OutdoorLight name={lightAt(s, t)} />}
      <mesh rotation={[-Math.PI / 2, 0, 0]} material={ground}><planeGeometry args={[200, 200]} /></mesh>
      <primitive object={grass} />
      {/* the akhada: a soft red mud pit with a low border and a saffron flag */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.006, 0]} material={pit}><planeGeometry args={[3.6, 3.6]} /></mesh>
      {[[0, 1.85, 3.9, 0.3], [0, -1.85, 3.9, 0.3], [1.85, 0, 0.3, 3.9], [-1.85, 0, 0.3, 3.9]].map(([x, z, w, d], k) => <mesh key={"bd" + k} position={[x, 0.08, z]} material={wall}><boxGeometry args={[w, 0.16, d]} /></mesh>)}
      <mesh position={[1.9, 1.5, -1.9]}><cylinderGeometry args={[0.03, 0.04, 3, 8]} /><meshStandardMaterial color="#6a4a2a" /></mesh>
      <mesh position={[2.15, 2.75, -1.9]} rotation={[0, 0, -0.05 * Math.sin(t * 3)]}><planeGeometry args={[0.5, 0.32]} /><meshStandardMaterial color="#ff8a20" side={THREE.DoubleSide} roughness={0.8} /></mesh>
      {/* the big tree, huts, a well */}
      <Tree at={TREE} h={3.6} branches={[[2.4, [TREE[0] + 1.6, 3.6, TREE[2] + 0.6]], [2.6, [TREE[0] - 1.4, 3.8, TREE[2] - 0.4]], [2.8, [TREE[0] + 0.3, 4.2, TREE[2] + 1.2]]]} />
      <primitive object={leaves} />
      {[[3.8, -3.4, 0.3], [-4.6, -3.0, -0.4], [6.2, 1.6, 1.2]].map(([x, z, r], k) => <group key={"hut" + k} position={[x, 0, z]} rotation={[0, r, 0]}>
        <mesh position={[0, 0.8, 0]} material={wall}><boxGeometry args={[2.2, 1.6, 1.8]} /></mesh>
        <mesh position={[0, 2.0, 0]} rotation={[0, Math.PI / 4, 0]} material={straw}><coneGeometry args={[1.85, 1.1, 4]} /></mesh>
        <mesh position={[0, 0.6, 0.91]}><boxGeometry args={[0.6, 1.2, 0.03]} /><meshStandardMaterial color="#5a3a20" /></mesh>
      </group>)}
      {[[-6.5, 3], [6.5, -4]].map(([x, z], k) => <mesh key={"tr" + k} position={[x, 1.6, z]}><cylinderGeometry args={[0.18, 0.28, 3.2, 10]} /><meshStandardMaterial color="#5a4030" /></mesh>)}
      {/* the cot outside the house (memory) with a lantern; later the garlanded photo and the gada */}
      <group position={COT}>
        <mesh position={[0, 0.42, 0]} material={rope}><boxGeometry args={[0.9, 0.04, 1.9]} /></mesh>
        {[[-0.47, 0], [0.47, 0]].map(([x], k) => <mesh key={"rl" + k} position={[x, 0.42, 0]} material={wood}><boxGeometry args={[0.06, 0.07, 2.0]} /></mesh>)}
        {[[-0.45, -0.95], [0.45, -0.95], [-0.45, 0.95], [0.45, 0.95]].map(([x, z], k) => <mesh key={"cl" + k} position={[x, 0.2, z]} material={wood}><cylinderGeometry args={[0.04, 0.035, 0.42, 8]} /></mesh>)}
        {s === "night" ? <group position={[0.85, 0.0, 0.4]}><mesh position={[0, 0.25, 0]} material={wood}><boxGeometry args={[0.3, 0.5, 0.3]} /></mesh><mesh position={[0, 0.62, 0]}><cylinderGeometry args={[0.05, 0.06, 0.18, 12]} /><meshStandardMaterial color="#fff0c0" emissive="#ffa040" emissiveIntensity={1.4} transparent opacity={0.8} /></mesh></group> : null}
        {s === "empty" ? <><group position={[0, 0.62, -0.75]} rotation={[-0.2, 0, 0]}><Photo /></group><mesh position={[0, 0.47, 0.2]} rotation={[0, 0, 0]}><boxGeometry args={[0.85, 0.02, 0.5]} /><meshStandardMaterial color="#f0ece0" /></mesh></> : null}
      </group>
      {s === "photo" ? <mesh position={[1.95, 0.1, 0.2]}><boxGeometry args={[0.5, 0.2, 0.4]} /><meshStandardMaterial color="#9a8a78" roughness={0.9} /></mesh> : null}
    </group>
  );
};

// ------------------------------------------------------------------ camera
function camAt(t: number, s: Scene, ka: P, bh: P, ba: P): Cam {
  const kh = headOf(ka), bhh = headOf(bh), bah = headOf(ba);
  if (s === "boast") return { pos: add(kh, rotY([0.2, -0.45, 2.1], ka.yaw)), target: add(kh, [0, -0.3, 0]), fov: 42 };   // low angle, chest out
  if (s === "photo") { const k = seg(t, T.why, T.laugh); return { pos: add(kh, rotY([0.35, 0.05, lerp(1.4, 1.0, k)], ka.yaw)), target: add(kh, [0, -0.15, 0]), fov: 36 }; }
  if (s === "day") {
    if (t < T.lose) return { pos: [2.6, 1.3, 3.4], target: [0.6, 0.6, 0.8], fov: 46 };
    if (t < T.chest) return { pos: [0.4, 1.8, 5.8], target: [0.7, 0.4, -0.1], fov: 44, roll: t > 14.2 && t < 14.6 ? 0.06 * Math.sin(t * 40) : 0 };
    if (t < T.ghamand) return { pos: add(kh, rotY([0.1, -0.3, 1.35], ka.yaw)), target: add(kh, [0, -0.1, 0]), fov: 40 };
    if (t < T.returns) return { pos: [2.9, 1.2, 3.3], target: [0.8, 0.6, 0.9], fov: 46 };
    return { pos: [-1.4, 1.2, 4.2], target: add(ka.pos, [0, 0.6, 0]), fov: 42 };
  }
  if (s === "fatherDay") { if (t < 30.0) return { pos: add(bah, rotY([0.1, -0.5, 2.4], ba.yaw)), target: add(bah, [0, -0.2, 0]), fov: 42 }; return { pos: [3.2, 1.4, 3.4], target: [0.7, 1.0, 0.8], fov: 44 }; }
  if (s === "night") {
    if (t < T.beta) return { pos: add(COT, [1.6, 1.3, 2.0]), target: add(COT, [-0.1, 0.6, 0.3]), fov: 40 };
    if (t < 38.5) return faceCam(bah, ba.yaw, 1.3, 0.25, 0.0);
    return { pos: add(kh, [0.25, 0.6, 0.2]), target: kh, fov: 36 };
  }
  if (s === "empty") return { pos: add(COT, [0.5, 1.05, 2.8]), target: add(COT, [-0.45, 0.5, -0.1]), fov: 44 };
  if (s === "train") { if (t < T.wish) return { pos: [2.4, 0.6, 2.6], target: add(ka.pos, [0, 0.9, 0]), fov: 42 }; return faceCam(kh, ka.yaw, 1.4, 0.3, 0.05); }
  if (s === "eve") {
    if (t < 52.0) return { pos: add(bhh, rotY([0.35, 0.1, -0.9], bh.yaw)), target: add(ka.pos, [0, 0.4, 0]), fov: 40 };   // over Bheem's shoulder
    if (t < T.said) return { pos: add(kh, rotY([1.05, 0.05, 0.85], ka.yaw)), target: add(kh, [0, -0.15, 0]), fov: 40 };
    if (t < T.silent) return faceCam(kh, ka.yaw, 1.0, 0.15, 0.1);
    return faceCam(bhh, bh.yaw, 1.1, 0.2, 0.0);
  }
  if (s === "friends") return { pos: [0.15, 1.0, 2.3], target: [0.15, 0.5, 0.05], fov: 52 };
  const k = seg(t, T.moral, END); return { pos: lerp3([2.2, 1.0, 3.6], [3.5, 4.5, 7.5], k), target: add(ka.pos, [0, 0.6, 0]), fov: 44 };
}

const Person: React.FC<{ a: P; look: HLook }> = ({ a, look }) => a.show === false ? null : (
  <group position={a.pos} rotation={[0, a.yaw, 0]}>
    <group scale={a.sc}><group position={[0, (a.lie ?? 0) * 0.12, 0]} rotation={[-(a.lie ?? 0) * Math.PI / 2, 0, 0]}><Human look={look} p={a.p as HPose} /></group></group>
  </group>
);

const SceneR: React.FC<{ t: number }> = ({ t }) => {
  const s = sceneAt(t);
  const ka = kaliyaAt(t, s), bh = bheemAt(t, s), ba = babaAt(t, s);
  const kids = [0, 1, 2].map((k) => kidsAt(t, s, k));
  const dust = s === "day" && t > 14.2 && t < 15.2 ? (t - 14.2) : -1;
  return (
    <>
      <CameraRig cam={camAt(t, s, ka, bh, ba)} />
      <Village t={t} s={s} />
      <Person a={ka} look={KALIYA} /><Person a={bh} look={BHEEM} /><Person a={ba} look={BABA} />
      {kids.map((a, k) => <Person key={k} a={a} look={KID_LOOKS[k]} />)}
      {[ka, bh, ba, ...kids].map((a, k) => a.show === false || a.pos[1] > 0.1 ? null : <Blob key={"b" + k} at={a.pos} sx={0.55 * a.sc[0]} />)}
      {dust >= 0 ? Array.from({ length: 12 }, (_, k) => { const a = k * 0.52; const r = 0.15 + dust * 0.8; return <mesh key={"d" + k} position={[KA0[0] + 0.55 + Math.cos(a) * r, 0.08 + dust * 0.35, KA0[2] + Math.sin(a) * r]} scale={0.08 + dust * 0.25}><sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial color="#b07a50" transparent opacity={0.45 * (1 - dust)} depthWrite={false} /></mesh>; }) : null}
      {/* one bright star over the akhada when he talks to his Baba */}
      {s === "eve" && t > T.baba ? <mesh position={[-3, 9, -14]}><sphereGeometry args={[0.12 + 0.03 * Math.sin(t * 4), 12, 8]} /><meshBasicMaterial color="#fff8e0" toneMapped={false} /></mesh> : null}
    </>
  );
};

export const Kaliya3D: React.FC = () => {
  const frame = useCurrentFrame(); const t = frame / FPS; const s = sceneAt(t); const grade = gradeAt(s);
  const thud = t > 14.25 && t < 14.6 ? 1 - (t - 14.25) / 0.35 : 0;
  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <AbsoluteFill style={{ filter: gradeFilter(grade, frame), transform: layerTransform(frame, grade, false, thud) }}>
        <ThreeCanvas width={1080} height={1920} camera={{ fov: 40, position: [0, 2, 6] }}><SceneR t={t} /></ThreeCanvas>
      </AbsoluteFill>
      <Overlay t={t} frame={frame} subs={SUBS} grade={grade} end={END} shake={thud * 0.4}
        cuts={[T.laugh, T.lose, T.chest, T.ghamand, T.returns, 30.0, T.beta, 38.5, T.wish, 52.0, T.said, T.silent, T.never, T.moral]}
        flashes={[T.why, T.father, T.since]} blackDips={[T.night, T.gone, T.evening]} />
    </AbsoluteFill>
  );
};
