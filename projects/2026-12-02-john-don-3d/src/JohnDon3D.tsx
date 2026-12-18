import * as THREE from "three";
import { useMemo } from "react";
import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { HLook, HPose, Human, canvasTex, clamp, dirtTex, hRest, lerp, mudTex, rng, seg, woodTex, ropeTex } from "./Real";
import { Act, Cam, CameraRig, OutdoorLight, Sub, V, add, faceCam, headOf, lerp3, rotY, yawTo } from "./Stage";

// "John nahi tha Don" (reel Dgb1iMGBopX). Full shadows. Our own cartoon-style designs (a lanky goofy thief, a chubby friend,
// a thin friend with glasses, a moustached inspector), not copies of any show's characters.
// Twist told with grades: sepia "story everyone tells" -> rewind -> the truth -> night decision -> warm montage -> golden moral.
export const DURATION = 2489;
const FPS = 30;
const END = DURATION / FPS;

const SUBS: Sub[] = [
  [0.0, 2.25, "जॉन हर हफ़्ते चोरी करता,"],
  [2.28, 4.3, "मोटू-पतलू के सामने बेवकूफ़ी करता"],
  [4.34, 6.4, "और ख़ुद जेल चला जाता था।"],
  [6.48, 8.2, "पर वो कभी हारा ही नहीं था।"],
  [8.26, 10.78, "वो तो किसी और का घर चलाने के लिए जेल जाता था।"],
  [10.8, 14.6, "फुरफुरी नगर में जॉन का नाम सुनते ही लोग हँस पड़ते थे।"],
  [14.68, 16.4, "बड़े-बड़े प्लान बनाता,"],
  [16.5, 18.5, "और हर बार ऐसी गलती करता,"],
  [18.54, 21.9, "कि मोटू और इंस्पेक्टर चिंगम उसे आसानी से पकड़ लेते।"],
  [21.98, 24.9, "सबको लगता था कि जॉन बस एक नाकाम चोर है।"],
  [24.94, 27.6, "और सच ये था कि फुरफुरी नगर में"],
  [27.66, 30.1, "पहले कोई असली क्राइम होता ही नहीं था।"],
  [30.2, 31.9, "शहर शांत हो चुका था।"],
  [31.96, 33.95, "और जिस शहर में चोरी नहीं होती,"],
  [34.02, 36.4, "वहाँ पुलिस की ज़रूरत भी कम समझी जाती है।"],
  [36.5, 41.4, "एक दिन जॉन ने सुना कि बड़े अफ़सर चिंगम की नौकरी छीनने की बात कर रहे हैं।"],
  [41.46, 43.45, "चिंगम पर पूरे घर की ज़िम्मेदारी थी।"],
  [43.5, 47.1, "अगर वर्दी जाती, तो घर का चूल्हा भी नहीं जलता।"],
  [47.18, 50.1, "उसी रात जॉन ने चुपचाप फ़ैसला कर लिया।"],
  [50.18, 53.75, "अगले दिन उसने चोरी की और जान-बूझकर निशान छोड़े।"],
  [53.82, 55.38, "और ख़ुद को पकड़वा दिया।"],
  [55.42, 57.6, "चिंगम की फ़ाइल में एक केस दर्ज हो गया।"],
  [57.62, 60.2, "और अफ़सरों ने उसकी नौकरी नहीं छीनी।"],
  [60.3, 63.0, "उसके बाद जॉन हर हफ़्ते यही करता रहा।"],
  [63.1, 64.68, "लोग उस पर हँसते रहे,"],
  [64.72, 66.32, "उसे बेवकूफ़ कहते रहे।"],
  [66.36, 68.8, "और उसने कभी किसी को सच नहीं बताया।"],
  [68.88, 71.78, "सच ये है कि जो हर बार हारता दिखता है,"],
  [71.82, 73.78, "ज़रूरी नहीं कि वो कमज़ोर हो।"],
  [73.82, 79.3, "कभी-कभी कोई अपनी इज़्ज़त दाँव पर लगाकर भी किसी और की इज़्ज़त बचा रहा होता है।"],
];

type Set = "town" | "jail" | "station" | "home" | "shack";
type G = "past" | "tease" | "truth" | "night" | "memory" | "golden";
type Sh = { id: string; t: number; set: Set; light: string; grade: G };
const SHOTS: Sh[] = [
  { id: "rob", t: 0, set: "town", light: "day", grade: "past" },
  { id: "slip", t: 2.28, set: "town", light: "day", grade: "past" },
  { id: "jail1", t: 4.34, set: "jail", light: "day", grade: "past" },
  { id: "smirk", t: 6.48, set: "jail", light: "dim", grade: "tease" },
  { id: "glimpse", t: 8.26, set: "home", light: "warm", grade: "tease" },
  { id: "poster", t: 10.8, set: "town", light: "day", grade: "past" },
  { id: "laugh", t: 12.6, set: "town", light: "day", grade: "past" },
  { id: "plan", t: 14.68, set: "town", light: "day", grade: "past" },
  { id: "galti", t: 16.5, set: "town", light: "day", grade: "past" },
  { id: "nakam", t: 21.98, set: "town", light: "day", grade: "past" },
  { id: "calm", t: 25.44, set: "town", light: "morn", grade: "truth" },
  { id: "idle", t: 27.66, set: "station", light: "day", grade: "truth" },
  { id: "shaant", t: 30.2, set: "town", light: "noon", grade: "truth" },
  { id: "police", t: 31.96, set: "station", light: "day", grade: "truth" },
  { id: "suna", t: 36.5, set: "station", light: "day", grade: "truth" },
  { id: "afsar", t: 38.5, set: "station", light: "day", grade: "truth" },
  { id: "zimm", t: 41.46, set: "home", light: "warm", grade: "truth" },
  { id: "vardi", t: 43.5, set: "home", light: "night", grade: "night" },
  { id: "raat", t: 47.18, set: "shack", light: "night", grade: "night" },
  { id: "chori2", t: 50.18, set: "town", light: "morn", grade: "truth" },
  { id: "pakadwa", t: 53.82, set: "town", light: "morn", grade: "truth" },
  { id: "file", t: 55.42, set: "station", light: "day", grade: "truth" },
  { id: "weekly", t: 60.3, set: "jail", light: "day", grade: "memory" },
  { id: "haste", t: 63.1, set: "town", light: "day", grade: "memory" },
  { id: "secret", t: 66.36, set: "jail", light: "night", grade: "night" },
  { id: "moral1", t: 68.88, set: "home", light: "warm", grade: "golden" },
  { id: "moral2", t: 71.82, set: "jail", light: "golden", grade: "golden" },
  { id: "moral3", t: 73.82, set: "town", light: "sunset", grade: "golden" },
];
const REWIND: [number, number] = [24.94, 25.44];
const shotAt = (t: number) => { let s = SHOTS[0]; for (const x of SHOTS) if (t >= x.t) s = x; return s; };

// ------------------------------------------------------------------ sets (far apart)
const TOWN: V = [0, 0, 0], JAIL: V = [40, 0, 0], STN: V = [80, 0, 0], HOME: V = [120, 0, 0], SHACK: V = [160, 0, 0];
const HDOOR: V = add(TOWN, [-1.25, 0, -2.0]);
const PEEL: V = add(TOWN, [-0.15, 0.006, 0.9]);
const TABLE: V = add(TOWN, [0.55, 0, -4.2]);
const STALL: V = add(TOWN, [0.75, 0, -1.2]);
const BUCKET: V = add(TOWN, [-0.35, 0, -0.4]);
const DESK: V = add(STN, [0.4, 0, -0.8]);
const CHULHA: V = add(HOME, [-0.55, 0, -1.05]);
const COT: V = add(SHACK, [0.3, 0, -0.9]);

// ------------------------------------------------------------------ characters (our own designs)
const JOHN: HLook = { skin: "#d9b48c", hair: "#16110c", hairStyle: "short", top: "#2b2b36", topStyle: "shirt", vest: "#6c2c7c", bottom: "#1d1d26", bottomStyle: "pants", cap: "#151519", moustache: "#16110c", stubble: "#3a2a1c", chappal: "plain" };
const MOTU: HLook = { skin: "#e3bb92", hair: "#1a120c", hairStyle: "short", top: "#e89a2c", topStyle: "kurta", bottom: "#f2ecdc", bottomStyle: "dhoti", moustache: "#1a120c", chappal: "plain" };
const PATLU: HLook = { skin: "#d6ae86", hair: "#1a120c", hairStyle: "short", top: "#4a8ac8", topStyle: "shirt", bottom: "#6a5038", bottomStyle: "pants", glasses: "#1a1a1a", chappal: "plain" };
const CHINGAM: HLook = { skin: "#a87048", hair: "#0a0a0a", hairStyle: "short", top: "#b9a274", topStyle: "shirt", bottom: "#a8925e", bottomStyle: "pants", moustache: "#0a0a0a", cap: "#8a7a52", chappal: "plain" };
const AFSAR: HLook[] = [
  { skin: "#c49068", hair: "#8a8a8a", hairStyle: "short", top: "#6a6a42", topStyle: "shirt", bottom: "#5a5a38", bottomStyle: "pants", moustache: "#9a9a9a", cap: "#3a3a28", chappal: "plain" },
  { skin: "#9a6a44", hair: "#2a2a2a", hairStyle: "bald", top: "#6a6a42", topStyle: "shirt", bottom: "#5a5a38", bottomStyle: "pants", stubble: "#5a5a5a", cap: "#3a3a28", glasses: "#2a2a2a", chappal: "plain" },
];
const WIFE: HLook = { skin: "#b88058", hair: "#120c08", hairStyle: "bun", top: "#7a2a4a", topStyle: "blouse", bottom: "#c84a6a", bottomStyle: "saree", pallu: "#c84a6a", bindi: true, chappal: "plain" };
const KID: HLook = { skin: "#b07a52", hair: "#120c08", hairStyle: "kid", top: "#3aa06a", topStyle: "shirt", bottom: "#2a3a6a", bottomStyle: "shorts", chappal: "plain" };
const FOLK: HLook[] = [
  { skin: "#b07a52", hair: "#1a120c", hairStyle: "short", top: "#c84a3a", topStyle: "kurta", bottom: "#ece2c8", bottomStyle: "dhoti", chappal: "plain" },
  { skin: "#c08a64", hair: "#1a120c", hairStyle: "bun", top: "#2a7a8a", topStyle: "blouse", bottom: "#e8b040", bottomStyle: "saree", pallu: "#e8b040", chappal: "plain" },
  { skin: "#9a6a44", hair: "#e8e8e8", hairStyle: "short", top: "#e8e4d8", topStyle: "kurta", bottom: "#e8e4d8", bottomStyle: "dhoti", beard: "#e8e8e8", turban: "#d86a2a", chappal: "plain" },
  { skin: "#c49a70", hair: "#1a120c", hairStyle: "kidgirl", top: "#e86aa0", topStyle: "frock", bottom: "#e86aa0", bottomStyle: "shorts", chappal: "plain" },
  { skin: "#a87a50", hair: "#2a1a10", hairStyle: "short", top: "#6a4aa0", topStyle: "shirt", bottom: "#3a3a3a", bottomStyle: "pants", stubble: "#2a2a2a", chappal: "plain" },
];
const SC: Record<string, [number, number, number]> = { john: [0.88, 1.08, 0.88], motu: [1.32, 0.94, 1.32], patlu: [0.8, 1.03, 0.8], chingam: [1.06, 1.03, 1.06], afsar0: [1.1, 1.0, 1.1], afsar1: [1.0, 1.02, 1.0], wife: [0.95, 0.95, 0.95], kid: [0.6, 0.6, 0.6], folk3: [0.62, 0.62, 0.62] };
type P = Act & { look: HLook; who: string; sc?: [number, number, number] };
const mk = (who: string, look: HLook, pos: V, yaw: number, p: HPose, extra: Partial<P> = {}): P => ({ who, look, pos, yaw, p, sc: SC[who], s: (SC[who] ?? [1, 1, 1])[1], ...extra });
const laughP = (t: number, k = 0) => { const p = hRest(); p.smile = 1; p.mouth = 0.55 + 0.25 * Math.abs(Math.sin(t * 14 + k)); p.eyes = 0.35; p.brow = -0.2; p.spine = 0.12 + 0.06 * Math.sin(t * 14 + k); p.headPitch = -0.15; return p; };

// props held in hands
const Pot: React.FC = () => <mesh position={[0, -0.08, 0.04]} castShadow><sphereGeometry args={[0.1, 14, 10]} /><meshStandardMaterial color="#b8682e" roughness={0.8} /></mesh>;
const Pen: React.FC = () => <mesh rotation={[0.6, 0, 0]} position={[0, -0.04, 0.03]}><cylinderGeometry args={[0.006, 0.006, 0.13, 6]} /><meshStandardMaterial color="#1a3a8a" /></mesh>;
const Plate: React.FC = () => <group position={[0, -0.05, 0.06]} rotation={[0.2, 0, 0]}><mesh castShadow><cylinderGeometry args={[0.12, 0.11, 0.015, 20]} /><meshStandardMaterial color="#c8ccd2" metalness={0.85} roughness={0.25} /></mesh><mesh position={[0, 0.02, 0]}><sphereGeometry args={[0.07, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#f2e8c8" roughness={0.9} /></mesh></group>;

// ------------------------------------------------------------------ the cast per shot
function castAt(t: number, sh: Sh): P[] {
  const out: P[] = [];
  const L = (a: number, b: number) => seg(t, a, b);
  const id = sh.id;
  if (id === "rob") {   // tiptoes out of a house with a sack
    const p = hRest(); p.walk = 0.6; p.phase = t * 5; p.spine = 0.18; p.armR = [-2.6, 0.25]; p.elbowR = -2.3; p.armL = [-0.6, -0.25]; p.elbowL = -1.2; p.smile = 0.5; p.eyes = 0.6; p.lookX = Math.sin(t * 3) * 0.6; p.headYaw = Math.sin(t * 2.4) * 0.5;
    out.push(mk("john", JOHN, lerp3(add(HDOOR, [0.35, 0, 0]), add(TOWN, [-0.25, 0, 0.3]), L(0.1, 2.25)), 0.3, p));
  } else if (id === "slip") {   // slips on the banana peel in front of the two friends
    const k = L(2.9, 3.35), p = hRest();
    p.armR = [lerp(-2.7, -2.9, k), lerp(0.3, 0.9, k)]; p.elbowR = lerp(-2.3, -0.3, k); p.armL = [-2.6 * k, -0.9 * k]; p.mouth = 0.6 * k; p.eyes = 1.1; p.brow = 0.8;
    if (t < 2.9) { p.walk = 0.6; p.phase = t * 5; p.smile = 0.5; }
    out.push(mk("john", JOHN, k < 1 ? lerp3(add(TOWN, [-0.2, 0, 0.35]), add(TOWN, [-0.15, 0, 0.95]), L(2.28, 2.95)) : add(TOWN, [-0.15, 0, 0.95]), 0, p, { lie: k }));
    const m = laughP(t), q = laughP(t, 1.5); if (t < 3.0) { m.smile = 0.2; m.mouth = 0; q.smile = 0.2; q.mouth = 0; m.eyes = q.eyes = 1; }
    m.armR = [-0.4, 0.2]; m.elbowR = -2.0; q.armL = [-1.3, -0.1]; q.elbowL = -0.1;
    out.push(mk("motu", MOTU, add(TOWN, [0.75, 0, 2.0]), yawTo(add(TOWN, [0.75, 0, 2.0]), add(TOWN, [-0.15, 0, 1.4])), m));
    out.push(mk("patlu", PATLU, add(TOWN, [0.95, 0, 1.2]), yawTo(add(TOWN, [0.95, 0, 1.2]), add(TOWN, [-0.15, 0, 1.4])), q));
  } else if (id === "jail1" || id === "smirk") {   // behind bars; then the knowing smirk
    const p = hRest(); p.armL = [-1.75, -0.3]; p.armR = [-1.75, 0.3]; p.elbowL = -0.7; p.elbowR = -0.7;
    if (id === "jail1") { p.smile = 0.45; p.brow = 0.6; p.eyes = 0.95; p.headRoll = 0.12; p.headYaw = 0.15 * Math.sin(t * 2); }
    else { p.smile = 0.35 + 0.25 * L(7.0, 7.8); p.eyes = 0.55; p.brow = -0.3; p.lookX = 0.3; p.headRoll = -0.06; }
    out.push(mk("john", JOHN, add(JAIL, [0, 0, 0.92]), 0, p));
  } else if (id === "glimpse") {   // somebody's home: a wife cooking on a lit chulha
    const p = hRest(); p.sit = 1; p.spine = 0.25; p.armR = [-1.1, 0.1]; p.elbowR = -0.9 - 0.3 * Math.sin(t * 5); p.armL = [-0.5, -0.1]; p.elbowL = -1.2; p.headPitch = 0.35; p.smile = 0.3;
    out.push(mk("wife", WIFE, add(CHULHA, [0.0, 0.0, 0.7]), Math.PI, p));
  } else if (id === "poster" || id === "laugh") {   // the whole town laughs at his name
    const spots: [number, number][] = id === "poster" ? [[-0.8, 1.55], [-0.75, 3.05], [-0.3, 1.95], [-0.25, 2.75], [0.35, 1.5]] : [[-0.95, -0.2], [0.95, 0.3], [-0.9, 1.0], [0.9, 1.3], [0.45, -0.9]];
    FOLK.forEach((look, i) => { const pos = add(TOWN, [spots[i][0], 0, spots[i][1]]); const target = id === "poster" ? add(TOWN, [0.9, 1.4, 3.6]) : add(TOWN, [0, 1, 0.3]); const p = laughP(t, i);
      if (i % 2 === 0) { p.armR = [-1.45, 0.15]; p.elbowR = -0.1; } else { p.armL = [-0.4, -0.2]; p.elbowL = -2.1; }
      out.push(mk(i === 3 ? "folk3" : `folk${i}`, look, pos, yawTo(pos, target), p)); });
    if (id === "laugh") { const p = hRest(); p.walk = 0.5; p.phase = t * 4.5; p.headPitch = 0.35; p.smile = -0.1; p.brow = 0.7; p.eyes = 0.7; p.armL = [0, -0.05]; p.armR = [0, 0.05];
      out.push(mk("john", JOHN, lerp3(add(TOWN, [0.05, 0, -1.6]), add(TOWN, [0.05, 0, 0.4]), L(12.6, 14.6)), 0, p)); }
  } else if (id === "plan") {   // big plans over a map
    const p = hRest(); p.spine = 0.35; p.armR = [-1.25, 0.1]; p.elbowR = -0.2 - 0.15 * Math.sin(t * 6); p.armL = [-0.9, -0.3]; p.elbowL = -1.0; p.smile = 0.7; p.eyes = 0.65; p.brow = -0.3; p.headPitch = t < 15.4 ? 0.5 : -0.1;
    out.push(mk("john", JOHN, add(TABLE, [0, 0, -0.62]), 0, p));
  } else if (id === "galti") {   // trips over a bucket; the two catch him easily
    const trip = L(17.55, 17.95), p = hRest();
    if (t < 17.55) { p.walk = 0.7; p.phase = t * 5; p.spine = 0.2; p.armR = [-2.6, 0.25]; p.elbowR = -2.3; p.smile = 0.5; p.eyes = 0.6; }
    else if (t < 18.54) { p.sit = 0.6 * trip; p.spine = 0.6 * trip; p.armL = [-1.6, -0.3]; p.armR = [-1.6, 0.3]; p.mouth = 0.6; p.eyes = 1.15; p.brow = 1; }
    else { const g = L(19.4, 19.9); p.sit = 0.6 * (1 - g); p.spine = 0.6 * (1 - g); p.armL = [-0.3, -0.7 * g - 0.1]; p.armR = [-0.3, 0.7 * g + 0.1]; p.mouth = 0.4; p.eyes = 1.1; p.brow = 1; p.smile = -0.3; }
    const jp = lerp3(add(TOWN, [-0.5, 0, -2.6]), add(BUCKET, [0.05, 0, -0.35]), L(16.5, 17.55));
    out.push(mk("john", JOHN, jp, 0.1, p));
    if (t > 18.3) {   // Motu from the front, Chingam from the side, both grab an arm
      const m = hRest(); const k = L(18.54, 19.5); m.walk = k < 1 ? 1 : 0; m.phase = t * 8; m.armL = [-1.2 * k, -0.3]; m.elbowL = -0.3; m.anger = 0.4; m.smile = 0.3; m.mouth = 0.2;
      out.push(mk("motu", MOTU, lerp3(add(TOWN, [0.3, 0, 2.2]), add(jp, [0.42, 0, 0.32]), k), yawTo(add(jp, [0.42, 0, 0.32]), jp), m));
      const c = hRest(); const k2 = L(18.9, 19.7); c.walk = k2 < 1 ? 1 : 0; c.phase = t * 8 + 1; c.armR = [-1.2 * k2, 0.3]; c.elbowR = -0.3; c.anger = 0.6; c.brow = -0.5;
      out.push(mk("chingam", CHINGAM, lerp3(add(TOWN, [-1.0, 0, 1.6]), add(jp, [-0.42, 0, 0.32]), k2), yawTo(add(jp, [-0.42, 0, 0.32]), jp), c));
    }
  } else if (id === "nakam" || id === "haste") {   // marched away between them while the crowd laughs
    const base = id === "nakam" ? 21.98 : 63.1, z = lerp(-1.6, 1.4, seg(t, base, base + 3.2));
    const p = hRest(); p.walk = 0.6; p.phase = t * 5; p.headPitch = 0.4; p.brow = 0.8; p.eyes = 0.6; p.smile = id === "haste" ? 0.15 : -0.2; p.armL = [-0.4, 0.15]; p.armR = [-0.4, -0.15]; p.elbowL = -0.9; p.elbowR = -0.9;
    out.push(mk("john", JOHN, add(TOWN, [0, 0, z]), 0, p));
    const c = hRest(); c.walk = 0.6; c.phase = t * 5 + 2; c.armL = [-0.6, 0.3]; c.elbowL = -0.4; c.smile = 0.3; c.headYaw = -0.3;
    out.push(mk("chingam", CHINGAM, add(TOWN, [0.5, 0, z - 0.1]), 0, c));
    const m = laughP(t, 3); m.walk = 0.6; m.phase = t * 5 + 1; m.spine = 0.05;
    out.push(mk(id === "nakam" ? "motu" : "patlu", id === "nakam" ? MOTU : PATLU, add(TOWN, [-0.55, 0, z - 0.15]), 0, m));
    const spots: [number, number][] = [[-1.0, 2.6], [1.0, 2.9], [-0.95, 0.4], [0.95, 0.9]];
    spots.forEach(([x, zz], i) => { const pos = add(TOWN, [x, 0, zz]); const p2 = laughP(t, i * 1.3); p2.armR = [-1.45, 0.15]; p2.elbowR = -0.1; out.push(mk(i === 3 ? "folk3" : `folk${i}`, FOLK[i], pos, yawTo(pos, add(TOWN, [0, 0, z])), p2)); });
  } else if (id === "calm" || id === "shaant") {   // the town is peaceful: people chat, a kid plays, an old man naps
    const a = hRest(); a.smile = 0.5; a.armR = [-0.5, 0.2]; a.elbowR = -1.2 - 0.3 * Math.sin(t * 3); a.mouth = 0.15 * Math.abs(Math.sin(t * 7));
    out.push(mk("folk0", FOLK[0], add(TOWN, [-0.7, 0, 1.6]), 1.2, a));
    const b = hRest(); b.smile = 0.6; b.headYaw = -0.2; out.push(mk("folk1", FOLK[1], add(TOWN, [-0.05, 0, 1.75]), -1.4, b));
    const c = hRest(); c.walk = 1; c.phase = t * 9; c.smile = 0.9; c.armL = [-2.4, -0.4]; c.armR = [-2.4, 0.4];
    out.push(mk("folk3", FOLK[3], add(TOWN, [0.55 + 0.3 * Math.sin(t * 1.4), 0, 0.2 + 0.6 * Math.cos(t * 1.4)]), t * 1.4 + Math.PI, c));
    const o = hRest(); o.sit = 1; o.spine = -0.25; o.eyes = 0.0; o.smile = 0.3; o.headPitch = -0.25; o.armL = [-0.2, 0.3]; o.armR = [-0.2, -0.3];
    out.push(mk("folk2", FOLK[2], add(TOWN, [-0.95, 0.22, -3.5]), Math.PI / 2, o));
  } else if (id === "idle" || id === "police" || id === "suna" || id === "afsar" || id === "file") {   // inside the police station
    const c = hRest(); c.sit = 1;
    if (id === "idle") { const y = Math.max(0, Math.sin((t - 27.9) * 2.2)); c.armL = [-2.8 * y, -0.4]; c.elbowL = -1.6; c.armR = [-2.8 * y, 0.4]; c.elbowR = -1.6; c.mouth = 0.7 * y; c.eyes = 0.3 + 0.4 * (1 - y); c.spine = -0.25; c.headPitch = -0.1; }
    else if (id === "police") { c.spine = 0.35; c.headPitch = 0.4; c.armL = [-1.0, -0.3]; c.elbowL = -1.2; c.armR = [-0.9, 0.25]; c.elbowR = -1.0 - 0.3 * Math.sin(t * 4); c.eyes = 0.55; c.brow = 0.6; c.smile = -0.1; }
    else if (id === "suna" || id === "afsar") { c.spine = 0.3; c.headPitch = 0.55; c.eyes = 0.45; c.brow = 1; c.smile = -0.4; c.armL = [-0.6, -0.2]; c.armR = [-0.6, 0.2]; c.elbowL = -1.4; c.elbowR = -1.4; }
    else { const w = t < 57.62; c.spine = w ? 0.4 : 0; c.headPitch = w ? 0.45 : -0.05; c.armR = w ? [-1.0, 0.15] : [-0.3, 0.1]; c.elbowR = w ? -0.9 - 0.25 * Math.sin(t * 9) : -0.3; c.handR = w ? <Pen /> : undefined; c.smile = w ? 0.35 : 0.9; c.eyes = w ? 0.6 : 0.75; c.brow = w ? 0 : -0.2; if (!w) c.sit = 1 - L(57.62, 58.2); }
    out.push(mk("chingam", CHINGAM, add(DESK, [0, 0.25 * (1 - (id === "file" ? L(57.62, 58.2) : 0)), -0.65]), 0, c));
    if (id === "police" && t > 33.9 || id === "suna" || id === "afsar" || (id === "file" && t > 57.4)) {
      AFSAR.forEach((look, i) => { const a = hRest(); const pos = add(DESK, [-0.55 + i * 1.05, 0, 0.75]);
        if (id === "police") { a.walk = L(33.9, 34.9) < 1 ? 1 : 0; a.phase = t * 6 + i; a.headPitch = 0.3; a.brow = 0.6; a.smile = -0.2; a.headYaw = Math.sin(t * 3 + i) * 0.4; }
        else if (id === "file") { a.smile = 0.7; a.eyes = 0.8; if (i === 0) { a.armR = [-1.3, 0.1]; a.elbowR = -0.4; } }
        else { a.anger = 0.7; a.brow = -0.6; a.mouth = 0.3 * Math.abs(Math.sin(t * 8 + i)); if (i === 0) { a.armR = [-1.5, 0.05]; a.elbowR = -0.1; } else { a.armL = [-0.6, -0.1]; a.elbowL = -2.0; } }
        const from = add(STN, [1.8, 0, 1.4]);
        out.push(mk(`afsar${i}`, look, id === "police" ? lerp3(add(from, [i * 0.5, 0, 0]), pos, L(33.9, 34.9)) : pos, id === "file" && i === 0 ? yawTo(pos, add(DESK, [0, 0, -0.2])) : Math.PI + (i ? -0.3 : 0.3), a)); });
    }
    if (id === "suna") {   // John outside the window, hand to his ear
      const j = hRest(); j.armR = [-0.75, 0.1]; j.elbowR = -2.4; j.headYaw = 0.25; j.eyes = 1.05; j.brow = 0.7; j.spine = 0.15; j.mouth = 0.15;
      out.push(mk("john", JOHN, add(STN, [-2.95, 0, 0.05]), Math.PI / 2, j));
    }
  } else if (id === "zimm" || id === "vardi" || id === "moral1") {   // Chingam's home
    const w = hRest(); w.sit = 1;
    if (id === "vardi") { w.spine = 0.45; w.headPitch = 0.6; w.eyes = 0.5; w.brow = 1; w.smile = -0.3; w.armL = [-0.9, -0.1]; w.armR = [-0.9, 0.1]; w.elbowL = -1.0; w.elbowR = -1.0; }
    else { w.spine = 0.2; w.armR = [-1.1, 0.1]; w.elbowR = -0.9 - 0.3 * Math.sin(t * 5); w.headPitch = 0.3; w.smile = id === "moral1" ? 0.8 : 0.3; }
    out.push(mk("wife", WIFE, add(CHULHA, [0.05, 0, 0.7]), Math.PI + 0.3, w));
    const k = hRest();
    if (id === "zimm") { k.armL = [-1.6, -0.5]; k.armR = [-1.6, 0.5]; k.elbowL = -1.0; k.elbowR = -1.0; k.smile = 0.9; k.headPitch = -0.4; }
    else if (id === "vardi") { k.sit = 1; k.headPitch = 0.4; k.eyes = 0.6; k.smile = -0.2; k.brow = 0.8; }
    else { k.sit = 1; k.smile = 1; k.mouth = 0.4; k.armR = [-1.2, 0.1]; k.elbowR = -1.6; k.handR = <Plate />; }
    out.push(mk("kid", KID, id === "zimm" ? add(HOME, [0.32, 0, 0.2]) : add(HOME, [0.75, 0.0, -0.25]), id === "zimm" ? Math.PI : -1.8, k));
    const c = hRest();
    if (id === "zimm") { c.armL = [-0.5, -0.2]; c.elbowL = -1.0; c.armR = [-0.6, 0.2]; c.elbowR = -1.0; c.headPitch = 0.4; c.smile = 0.2; c.brow = 0.9; c.eyes = 0.75; }
    else if (id === "vardi") { c.sit = 1; c.spine = 0.6; c.headPitch = 0.7; c.eyes = 0.2; c.brow = 1; c.armL = [-1.2, 0.45]; c.armR = [-1.2, -0.45]; c.elbowL = -1.9; c.elbowR = -1.9; c.capOnHead = false; }
    else { c.sit = 1; c.smile = 0.9; c.mouth = 0.35 * Math.abs(Math.sin(t * 6)); c.armR = [-1.1, 0.1]; c.elbowR = -1.7; c.handR = <Plate />; c.eyes = 0.65; c.capOnHead = false; }
    out.push(mk("chingam", CHINGAM, id === "zimm" ? add(HOME, [0.3, 0, -0.22]) : add(HOME, [0.65, 0, 0.55]), id === "zimm" ? 0 : -2.25, c));
  } else if (id === "raat") {   // alone at night, he decides
    const p = hRest(); p.sit = 1; p.spine = 0.3; p.headPitch = t < 48.6 ? 0.45 : -0.05; p.eyes = t < 48.6 ? 0.6 : 0.85; p.brow = t < 48.6 ? 0.8 : -0.4; p.anger = 0.5 * L(48.6, 49.2); p.smile = 0;
    const f = L(48.7, 49.2); p.armR = [lerp(-1.0, -1.9, f), 0.25]; p.elbowR = lerp(-1.0, -2.1, f); p.armL = [-1.0, -0.35]; p.elbowL = -1.0;
    out.push(mk("john", JOHN, add(COT, [0, 0.25, 0.3]), 0, p));
  } else if (id === "chori2" || id === "pakadwa") {   // steals on purpose, leaves footprints and his cap, then gives himself up
    const p = hRest();
    if (id === "chori2") {
      if (t < 51.0) { p.armR = [-1.3 * L(50.3, 50.8), 0.1]; p.elbowR = -0.3; p.headYaw = Math.sin(t * 3) * 0.4; p.eyes = 0.8; }
      else { p.walk = 0.55; p.phase = t * 4.2; p.armR = [-0.9, 0.15]; p.elbowR = -1.3; p.handR = <Pot />; p.headPitch = 0.45; p.eyes = 0.75; p.smile = 0.2; p.headYaw = -0.3; }
      if (t > 52.6) { const d = L(52.6, 53.0); p.walk = 0; p.armL = [-0.8 * d, -0.1]; p.elbowL = -0.2; }
      out.push(mk("john", JOHN, t < 51.0 ? add(STALL, [-0.55, 0, 0.1]) : lerp3(add(STALL, [-0.55, 0, 0.3]), add(TOWN, [-0.1, 0, 1.6]), L(51.0, 52.6)), t < 51.0 ? Math.PI / 2 : 0.25, p));
    } else {
      p.armL = [-1.25 * L(54.3, 54.8), 0.05]; p.armR = [-1.25 * L(54.3, 54.8), -0.05]; p.elbowL = -0.3; p.elbowR = -0.3; p.smile = 0.3; p.eyes = 0.75; p.brow = 0.3; p.handR = undefined;
      out.push(mk("john", JOHN, add(TOWN, [-0.1, 0, 1.6]), Math.PI, p, { look: { ...JOHN, cap: undefined } }));
      const c = hRest(); const k = L(53.82, 54.9); c.walk = k < 1 ? 1 : 0; c.phase = t * 7; c.anger = 0.3 + 0.3 * (1 - k); c.brow = 0.6 * k; c.eyes = 1.05; c.mouth = 0.2; c.armR = [-1.2 * L(54.8, 55.2), 0.2]; c.elbowR = -0.3;
      out.push(mk("chingam", CHINGAM, lerp3(add(TOWN, [0.2, 0, -2.2]), add(TOWN, [-0.05, 0, 0.88]), k), 0, c));
    }
  } else if (id === "weekly" || id === "secret" || id === "moral2") {   // in the cell, week after week; the secret; peace
    const p = hRest(); p.sit = 1;
    if (id === "weekly") { p.spine = 0.1; p.smile = 0.35; p.eyes = 0.8; p.headYaw = -0.4 + 0.3 * Math.sin(t * 2); p.armL = [-0.9, 0.3]; p.armR = [-0.9, -0.3]; p.elbowL = -1.0; p.elbowR = -1.0; }
    else if (id === "secret") { p.headYaw = 0.55; p.headPitch = -0.35; p.eyes = 0.7; p.smile = 0.35; p.armR = [-0.75, 0.1]; p.elbowR = -2.45 * L(67.4, 67.9); p.brow = 0.2; }
    else { p.spine = -0.1; p.headPitch = -0.2; p.eyes = 0.0; p.smile = 0.55; p.armL = [-0.6, 0.25]; p.armR = [-0.6, -0.25]; p.elbowL = -1.2; p.elbowR = -1.2; }
    out.push(mk("john", JOHN, add(JAIL, [0, 0.25, -0.9]), 0, p));
  } else if (id === "moral3") {   // sunset: Chingam walks proud in his uniform; John, free again, watches and smiles
    const c = hRest(); c.walk = 0.8; c.phase = t * 5.5; c.smile = 0.6; c.spine = -0.08; c.headPitch = -0.1;
    out.push(mk("chingam", CHINGAM, lerp3(add(TOWN, [0.4, 0, 1.2]), add(TOWN, [0.4, 0, -6]), L(73.8, 79.0)), Math.PI, c));
    const j = hRest(); j.smile = 0.55; j.eyes = 0.7; j.brow = 0.2;
    if (t > 77.2) { j.walk = 0.6; j.phase = t * 4.5; }
    out.push(mk("john", JOHN, t > 77.2 ? lerp3(add(TOWN, [-0.55, 0, 2.2]), add(TOWN, [-0.4, 0, -4]), L(77.2, END)) : add(TOWN, [-0.55, 0, 2.2]), Math.PI - 0.15, j));
  }
  return out;
}
const find = (c: P[], who: string) => c.find((a) => a.who === who) ?? c[0];
const head = (a: P) => headOf(a);

// ------------------------------------------------------------------ textures
const posterTex = () => canvasTex("jdposter", 256, (x) => {
  x.fillStyle = "#efe2c0"; x.fillRect(0, 0, 256, 320 > 256 ? 256 : 256); x.fillStyle = "#3a2a1a"; x.font = "bold 40px sans-serif"; x.textAlign = "center"; x.fillText("WANTED", 128, 44);
  x.fillStyle = "#d9b48c"; x.beginPath(); x.ellipse(128, 128, 46, 56, 0, 0, 7); x.fill(); x.fillStyle = "#151519"; x.fillRect(80, 66, 96, 22); x.fillRect(70, 84, 116, 8);
  x.fillStyle = "#16110c"; x.fillRect(108, 146, 40, 6); x.beginPath(); x.arc(112, 122, 5, 0, 7); x.arc(144, 122, 5, 0, 7); x.fill();
  x.strokeStyle = "#16110c"; x.lineWidth = 4; x.beginPath(); x.arc(128, 160, 14, 0.2, Math.PI - 0.2); x.stroke();
  x.fillStyle = "#8a1a1a"; x.font = "bold 46px sans-serif"; x.fillText("JOHN", 128, 228);
}, [1, 1]);
const mapTex = () => canvasTex("jdmap", 256, (x) => {
  x.fillStyle = "#e8d8a8"; x.fillRect(0, 0, 256, 256); x.strokeStyle = "#8a6a3a"; x.lineWidth = 3; x.strokeRect(6, 6, 244, 244);
  x.fillStyle = "#a88a5a"; [[30, 40], [150, 30], [40, 160], [170, 170], [100, 100]].forEach(([a, b]) => x.fillRect(a, b, 50, 36));
  x.setLineDash([8, 8]); x.strokeStyle = "#2a4a8a"; x.lineWidth = 4; x.beginPath(); x.moveTo(40, 230); x.bezierCurveTo(90, 160, 140, 220, 200, 60); x.stroke(); x.setLineDash([]);
  x.strokeStyle = "#c81a1a"; x.lineWidth = 9; x.beginPath(); x.moveTo(185, 45); x.lineTo(215, 75); x.moveTo(215, 45); x.lineTo(185, 75); x.stroke();
}, [1, 1]);
const signTex = () => canvasTex("jdsign", 512, (x) => {
  x.fillStyle = "#1a2a5a"; x.fillRect(0, 150, 512, 200); x.strokeStyle = "#e8c860"; x.lineWidth = 8; x.strokeRect(10, 158, 492, 184);
  x.fillStyle = "#ffffff"; x.font = "bold 92px 'Noto Sans Devanagari', sans-serif"; x.textAlign = "center"; x.fillText("पुलिस थाना", 256, 262);
  x.fillStyle = "#e8c860"; x.font = "bold 40px 'Noto Sans Devanagari', sans-serif"; x.fillText("फुरफुरी नगर", 256, 322);
}, [1, 1]);
const fileTex = () => canvasTex("jdfile", 256, (x) => {
  x.fillStyle = "#f4ecd8"; x.fillRect(0, 0, 256, 256); x.fillStyle = "#3a3a5a"; for (let i = 0; i < 9; i++) x.fillRect(24, 30 + i * 22, 140 + ((i * 37) % 60), 5);
}, [1, 1]);
const stampTex = () => canvasTex("jdstamp", 256, (x) => {
  x.clearRect(0, 0, 256, 256); x.strokeStyle = "#c81a1a"; x.lineWidth = 12; x.strokeRect(20, 70, 216, 116); x.fillStyle = "#c81a1a"; x.font = "bold 70px sans-serif"; x.textAlign = "center"; x.fillText("CASE", 128, 152);
}, [1, 1]);
const calTex = (n: number) => canvasTex(`jdcal${n}`, 128, (x) => {
  x.fillStyle = "#fbf7ee"; x.fillRect(0, 0, 128, 128); x.fillStyle = "#c81a1a"; x.fillRect(0, 0, 128, 30); x.fillStyle = "#fff"; x.font = "bold 20px sans-serif"; x.textAlign = "center"; x.fillText("हफ़्ता", 64, 22);
  x.fillStyle = "#1a1a1a"; x.font = "bold 76px sans-serif"; x.fillText(String(n), 64, 108);
}, [1, 1]);

// ------------------------------------------------------------------ set pieces
const useShadowGL = (exposure = 1.1, env = false) => { const { gl, scene } = useThree(); gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap; if (!env) scene.environment = null; gl.toneMappingExposure = exposure; };
const dirLight = (size: number, far = 30) => { const l = new THREE.DirectionalLight(); l.castShadow = true; l.shadow.mapSize.set(2048, 2048); const c = l.shadow.camera; c.left = -size; c.right = size; c.top = size; c.bottom = -size; c.near = 0.5; c.far = far; l.shadow.bias = -0.0004; l.shadow.normalBias = 0.02; return l; };

const Town: React.FC<{ t: number; light: string; sh: Sh }> = ({ t, light, sh }) => {
  const mud = useMemo(() => new THREE.MeshStandardMaterial({ map: dirtTex(30, "#9a8460"), roughness: 1, color: "#ffffff" }), []);
  const walls = useMemo(() => ["#e8b86a", "#8ac0c8", "#e89a8a", "#b8d08a", "#d8a8d0", "#f0d890"].map((c) => new THREE.MeshStandardMaterial({ map: mudTex(1, c), roughness: 0.9, color: "#ffffff" })), []);
  const trim = useMemo(() => new THREE.MeshStandardMaterial({ color: "#f6efe0", roughness: 0.8 }), []);
  const wood = useMemo(() => new THREE.MeshStandardMaterial({ map: woodTex(), color: "#8a5a34", roughness: 0.8 }), []);
  const steps = [...Array(10)].map((_, k) => k);
  const fp = sh.id === "chori2" || sh.id === "pakadwa";
  return (
    <group>
      <OutdoorLight name={light} shadows focus={add(TOWN, [0, 0, 0.5])} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={TOWN} material={mud} receiveShadow><planeGeometry args={[40, 40]} /></mesh>
      {[-1, 1].map((side) => Array.from({ length: 9 }, (_, k) => { const z = -12 + k * 2.1; const r = rng(70 + k + (side + 1) * 20); const h = 2.3 + r() * 0.9;
        return <group key={`h${side}${k}`} position={add(TOWN, [side * 2.15, 0, z])}>
          <mesh position={[0, h / 2, 0]} material={walls[Math.floor(r() * 6)]} castShadow receiveShadow><boxGeometry args={[1.8, h, 2.0]} /></mesh>
          <mesh position={[0, h + 0.06, 0]} material={trim} castShadow><boxGeometry args={[1.9, 0.12, 2.1]} /></mesh>
          <mesh position={[-side * 0.905, 0.9, 0.25]} rotation={[0, -side * Math.PI / 2, 0]}><planeGeometry args={[0.72, 1.75]} /><meshStandardMaterial color={["#5a3a1a", "#2a5a7a", "#7a2a2a", "#3a6a3a"][k % 4]} /></mesh>
          <mesh position={[-side * 0.905, 1.75, -0.55]} rotation={[0, -side * Math.PI / 2, 0]}><planeGeometry args={[0.45, 0.45]} /><meshStandardMaterial color="#2a3a4a" /></mesh>
          {r() < 0.5 ? <mesh position={[-side * 1.1, 2.05, 0]} rotation={[0, 0, side * 0.35]} castShadow><boxGeometry args={[0.55, 0.03, 1.6]} /><meshStandardMaterial color={["#c83a3a", "#3a7ac8", "#e8b030"][k % 3]} side={THREE.DoubleSide} /></mesh> : null}
        </group>; }))}
      {/* wanted poster on the left wall */}
      <mesh position={add(TOWN, [-1.24, 1.45, 2.3])} rotation={[0, Math.PI / 2, 0]}><planeGeometry args={[0.55, 0.55]} /><meshStandardMaterial map={posterTex()} roughness={0.9} /></mesh>
      {/* banana peel */}
      {(sh.id === "rob" || sh.id === "slip") ? <group position={PEEL} rotation={[0, 0.6, 0]}>{[0, 1, 2].map((k) => <mesh key={k} rotation={[-Math.PI / 2, 0, (k - 1) * 0.9]} position={[0, 0.004, 0]}><planeGeometry args={[0.06, 0.2]} /><meshStandardMaterial color="#f0d040" side={THREE.DoubleSide} /></mesh>)}</group> : null}
      {/* spilled loot after the slip */}
      {sh.id === "slip" && t > 3.1 ? [...Array(7)].map((_, k) => { const r = rng(200 + k); const s = seg(t, 3.1, 3.6); return <mesh key={k} position={add(TOWN, [-0.15 + (r() - 0.5) * 1.2 * s, 0.03, 0.9 + 0.4 + r() * 0.6 * s])} castShadow><sphereGeometry args={[0.035 + r() * 0.03, 8, 6]} /><meshStandardMaterial color={k % 2 ? "#e0b030" : "#b8682e"} metalness={k % 2 ? 0.8 : 0} roughness={0.4} /></mesh>; }) : null}
      {/* map table */}
      <group position={TABLE}>
        <mesh position={[0, 0.74, 0]} material={wood} castShadow receiveShadow><boxGeometry args={[1.1, 0.05, 0.7]} /></mesh>
        {[[-0.48, -0.28], [0.48, -0.28], [-0.48, 0.28], [0.48, 0.28]].map(([x, z], k) => <mesh key={k} position={[x, 0.37, z]} material={wood} castShadow><boxGeometry args={[0.05, 0.74, 0.05]} /></mesh>)}
        <mesh position={[0, 0.768, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[0.9, 0.6]} /><meshStandardMaterial map={mapTex()} roughness={0.9} /></mesh>
      </group>
      {/* bucket he trips over */}
      <group position={BUCKET} rotation={sh.id === "galti" && t > 17.6 ? [0, 0, 1.4 * seg(t, 17.6, 17.9)] : [0, 0, 0]}><mesh position={[0, 0.16, 0]} castShadow><cylinderGeometry args={[0.15, 0.12, 0.3, 16, 1, true]} /><meshStandardMaterial color="#7a8a94" metalness={0.7} roughness={0.4} side={THREE.DoubleSide} /></mesh></group>
      {/* fruit/pot stall */}
      <group position={STALL}>
        <mesh position={[0, 0.7, 0]} material={wood} castShadow receiveShadow><boxGeometry args={[0.6, 0.06, 1.2]} /></mesh>
        <mesh position={[0, 0.35, 0]} material={wood} castShadow><boxGeometry args={[0.55, 0.7, 1.1]} /></mesh>
        {[-0.35, 0, 0.35].map((z, k) => (sh.id === "chori2" && t > 50.7 && k === 1) || sh.id === "pakadwa" && k === 1 ? null : <mesh key={k} position={[0, 0.82, z]} castShadow><sphereGeometry args={[0.1, 14, 10]} /><meshStandardMaterial color="#b8682e" roughness={0.8} /></mesh>)}
        <mesh position={[0.25, 1.7, 0]} rotation={[0, 0, 0.25]} castShadow><boxGeometry args={[0.9, 0.03, 1.4]} /><meshStandardMaterial color="#e8b030" side={THREE.DoubleSide} /></mesh>
        <mesh position={[-0.27, 1.2, -0.55]} castShadow><cylinderGeometry args={[0.025, 0.025, 1.0, 6]} /><meshStandardMaterial color="#6a4a2a" /></mesh>
      </group>
      {/* footprints he leaves on purpose, and the cap he drops */}
      {fp ? steps.map((k) => { const u = k / 9; const pos = lerp3(add(STALL, [-0.55, 0.004, 0.3]), add(TOWN, [-0.1, 0.004, 1.5]), u); const show = sh.id === "pakadwa" || t > 51.0 + u * 1.6;
        return show ? <group key={k} position={add(pos, [k % 2 ? 0.07 : -0.07, 0, 0])} rotation={[-Math.PI / 2, 0, -0.25]}>
          <mesh><circleGeometry args={[0.055, 14]} /><meshStandardMaterial color="#3a2a1a" transparent opacity={0.85} /></mesh>
          <mesh position={[0, 0, 0.001]}><ringGeometry args={[0.06, 0.075, 18]} /><meshBasicMaterial color="#ffd040" transparent opacity={0.5 + 0.3 * Math.sin(t * 6 + k)} /></mesh>
        </group> : null; }) : null}
      {fp && (sh.id === "pakadwa" || t > 52.85) ? <group position={add(TOWN, [0.05, 0.03, 1.2])} rotation={[0.2, 0.6, 0]}><mesh castShadow><cylinderGeometry args={[0.1, 0.1, 0.06, 16]} /><meshStandardMaterial color="#151519" /></mesh><mesh position={[0, -0.025, 0.1]}><boxGeometry args={[0.16, 0.01, 0.1]} /><meshStandardMaterial color="#151519" /></mesh></group> : null}
      {/* a cot outside one house (the old man naps) */}
      <group position={add(TOWN, [-0.95, 0, -3.5])}>
        <mesh position={[0, 0.42, 0]} castShadow receiveShadow><boxGeometry args={[0.8, 0.04, 1.6]} /><meshStandardMaterial map={ropeTex(4)} color="#ffffff" roughness={1} /></mesh>
        {[[-0.38, -0.78], [0.38, -0.78], [-0.38, 0.78], [0.38, 0.78]].map(([x, z], k) => <mesh key={k} position={[x, 0.2, z]} material={wood} castShadow><cylinderGeometry args={[0.035, 0.03, 0.42, 8]} /></mesh>)}
      </group>
      {/* birds over the quiet town */}
      {sh.grade === "truth" || sh.grade === "golden" ? [...Array(6)].map((_, k) => { const r = rng(400 + k); const u = ((t * 0.12 + r()) % 1); return <group key={"b" + k} position={add(TOWN, [-6 + 12 * u, 5 + r() * 2, -6 - r() * 4])} rotation={[0, 0, 0.4 * Math.sin(t * 12 + k)]}><mesh><boxGeometry args={[0.28, 0.015, 0.06]} /><meshBasicMaterial color="#2a2a2a" /></mesh></group>; }) : null}
    </group>
  );
};

const Jail: React.FC<{ t: number; light: string; sh: Sh }> = ({ t, light, sh }) => {
  useShadowGL(light === "night" ? 1.25 : 1.1);
  const stone = useMemo(() => new THREE.MeshStandardMaterial({ map: mudTex(2, "#8a8478"), roughness: 0.95, color: "#ffffff" }), []);
  const iron = useMemo(() => new THREE.MeshStandardMaterial({ color: "#2a2c30", metalness: 0.7, roughness: 0.45 }), []);
  const sun = useMemo(() => dirLight(3.5, 20), []);
  const night = light === "night", gold = light === "golden";
  sun.position.set(JAIL[0] + 1.2, 5.2, -6); sun.target.position.set(JAIL[0], 0.4, 0.2); sun.target.updateMatrixWorld();
  sun.intensity = night ? 2.8 : gold ? 3.6 : 2.6; sun.color.set(night ? "#9ab0e8" : gold ? "#ffb860" : "#fff0d0");
  const week = sh.id === "weekly" ? 1 + Math.min(3, Math.floor((t - 60.3) / 0.62)) : 1;
  return (
    <group>
      <mesh scale={200}><sphereGeometry args={[1, 16, 8]} /><meshBasicMaterial color={night ? "#0a1226" : "#c8d8e8"} side={THREE.BackSide} /></mesh>
      <primitive object={sun} /><primitive object={sun.target} />
      <ambientLight intensity={night ? 0.75 : gold ? 0.7 : 0.55} color={night ? "#6a7ab0" : gold ? "#ffd8a8" : "#d8d0c0"} />
      <pointLight position={add(JAIL, [0, 2.3, 2.6])} intensity={night ? 3.5 : 4} distance={6} decay={2} color={night ? "#8090c0" : "#ffe0b0"} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={JAIL} material={stone} receiveShadow><planeGeometry args={[8, 8]} /></mesh>
      {/* back wall with a barred window */}
      <mesh position={add(JAIL, [0, 0.8, -1.45])} material={stone} castShadow receiveShadow><boxGeometry args={[3.2, 1.6, 0.15]} /></mesh>
      <mesh position={add(JAIL, [0, 2.6, -1.45])} material={stone} castShadow receiveShadow><boxGeometry args={[3.2, 1.0, 0.15]} /></mesh>
      <mesh position={add(JAIL, [-0.95, 1.85, -1.45])} material={stone} castShadow receiveShadow><boxGeometry args={[1.3, 0.5, 0.15]} /></mesh>
      <mesh position={add(JAIL, [0.95, 1.85, -1.45])} material={stone} castShadow receiveShadow><boxGeometry args={[1.3, 0.5, 0.15]} /></mesh>
      {[-0.2, 0, 0.2].map((x) => <mesh key={x} position={add(JAIL, [x, 1.85, -1.45])} material={iron} castShadow><cylinderGeometry args={[0.015, 0.015, 0.5, 6]} /></mesh>)}
      {[-1, 1].map((s) => <mesh key={s} position={add(JAIL, [s * 1.55, 1.55, -0.1])} material={stone} castShadow receiveShadow><boxGeometry args={[0.12, 3.1, 2.8]} /></mesh>)}
      <mesh position={add(JAIL, [0, 3.1, -0.1])} material={stone} receiveShadow><boxGeometry args={[3.2, 0.1, 2.8]} /></mesh>
      {/* front bars */}
      {[...Array(19)].map((_, k) => <mesh key={k} position={add(JAIL, [-1.44 + k * 0.16, 1.5, 1.25])} material={iron} castShadow><cylinderGeometry args={[0.018, 0.018, 3.0, 6]} /></mesh>)}
      {[0.12, 1.1, 2.95].map((y) => <mesh key={y} position={add(JAIL, [0, y, 1.25])} material={iron} castShadow><boxGeometry args={[3.0, 0.05, 0.04]} /></mesh>)}
      {/* bench and a wall calendar */}
      <mesh position={add(JAIL, [0, 0.45, -1.15])} castShadow receiveShadow><boxGeometry args={[1.6, 0.06, 0.4]} /><meshStandardMaterial map={woodTex()} color="#7a5a3a" /></mesh>
      {[-0.7, 0.7].map((x) => <mesh key={x} position={add(JAIL, [x, 0.22, -1.15])} castShadow><boxGeometry args={[0.06, 0.44, 0.35]} /><meshStandardMaterial color="#5a4a3a" /></mesh>)}
      <mesh position={add(JAIL, [1.48, 1.6, -0.6])} rotation={[0, -Math.PI / 2, 0]}><planeGeometry args={[0.36, 0.36]} /><meshStandardMaterial map={calTex(week)} roughness={0.9} /></mesh>
      {/* the sun beam through the window */}
      {!night ? <mesh position={add(JAIL, [0.15, 1.1, -0.6])} rotation={[0.85, 0, 0]}><planeGeometry args={[0.6, 2.4]} /><meshBasicMaterial color={gold ? "#ffc070" : "#fff6dc"} transparent opacity={0.07} depthWrite={false} side={THREE.DoubleSide} /></mesh> : null}
    </group>
  );
};

const Station: React.FC<{ t: number; sh: Sh }> = ({ t, sh }) => {
  useShadowGL(1.1);
  const wall = useMemo(() => new THREE.MeshStandardMaterial({ map: mudTex(2, "#c8c0a8"), roughness: 0.95, color: "#ffffff" }), []);
  const floor = useMemo(() => new THREE.MeshStandardMaterial({ map: dirtTex(6, "#8a7a64"), roughness: 1, color: "#ffffff" }), []);
  const wood = useMemo(() => new THREE.MeshStandardMaterial({ map: woodTex(), color: "#6a4a2c", roughness: 0.75 }), []);
  const sun = useMemo(() => dirLight(4, 30), []);
  sun.position.set(STN[0] - 7, 4.5, 1.5); sun.target.position.set(STN[0], 0.5, -0.5); sun.target.updateMatrixWorld(); sun.intensity = 2.8; sun.color.set("#fff0d0");
  const fanA = t * 7;
  const stamp = sh.id === "file" ? seg(t, 56.5, 56.75) : 0;
  return (
    <group>
      <mesh scale={200}><sphereGeometry args={[1, 16, 8]} /><meshBasicMaterial color="#bcd4ea" side={THREE.BackSide} /></mesh>
      <primitive object={sun} /><primitive object={sun.target} />
      <ambientLight intensity={0.6} color="#e8e0d0" /><hemisphereLight args={["#f0f0ff", "#6a5a40", 0.35]} />
      <pointLight position={add(STN, [0.3, 2.6, 0.2])} intensity={5} distance={7} decay={2} color="#ffe8c0" castShadow />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={STN} material={floor} receiveShadow><planeGeometry args={[12, 12]} /></mesh>
      <mesh position={add(STN, [0, 1.5, -2.05])} material={wall} receiveShadow><boxGeometry args={[5.2, 3, 0.12]} /></mesh>
      <mesh position={add(STN, [2.6, 1.5, 0])} material={wall} receiveShadow><boxGeometry args={[0.12, 3, 4.2]} /></mesh>
      {/* left wall with a window John listens at */}
      <mesh position={add(STN, [-2.55, 0.5, 0])} material={wall} castShadow receiveShadow><boxGeometry args={[0.12, 1.0, 4.2]} /></mesh>
      <mesh position={add(STN, [-2.55, 2.5, 0])} material={wall} castShadow receiveShadow><boxGeometry args={[0.12, 1.0, 4.2]} /></mesh>
      <mesh position={add(STN, [-2.55, 1.5, -1.35])} material={wall} castShadow receiveShadow><boxGeometry args={[0.12, 1.0, 1.5]} /></mesh>
      <mesh position={add(STN, [-2.55, 1.5, 1.35])} material={wall} castShadow receiveShadow><boxGeometry args={[0.12, 1.0, 1.5]} /></mesh>
      <mesh position={add(STN, [-3.5, 0.002, 0])} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[2, 6]} /><meshStandardMaterial map={dirtTex(4, "#9a8a60")} /></mesh>
      <mesh position={add(STN, [0, 3.0, 0])} material={wall}><boxGeometry args={[5.2, 0.1, 4.2]} /></mesh>
      <mesh position={add(STN, [0.1, 2.35, -1.98])}><planeGeometry args={[1.8, 1.8]} /><meshStandardMaterial map={signTex()} transparent /></mesh>
      {/* desk, chair, files */}
      <group position={DESK}>
        <mesh position={[0, 0.74, 0]} material={wood} castShadow receiveShadow><boxGeometry args={[1.5, 0.06, 0.75]} /></mesh>
        <mesh position={[0, 0.37, 0.3]} material={wood} castShadow><boxGeometry args={[1.45, 0.72, 0.06]} /></mesh>
        {[-0.7, 0.7].map((x) => <mesh key={x} position={[x, 0.37, 0]} material={wood} castShadow><boxGeometry args={[0.06, 0.72, 0.7]} /></mesh>)}
        <mesh position={[0, 0.45, -0.65]} material={wood} castShadow receiveShadow><boxGeometry args={[0.5, 0.05, 0.45]} /></mesh>
        <mesh position={[0, 0.8, -0.86]} material={wood} castShadow><boxGeometry args={[0.5, 0.7, 0.05]} /></mesh>
        {[...Array(sh.id === "idle" || sh.id === "police" ? 1 : 4)].map((_, k) => <mesh key={k} position={[0.5, 0.79 + k * 0.03, -0.05]} castShadow><boxGeometry args={[0.3, 0.025, 0.4]} /><meshStandardMaterial color={["#d8c890", "#a8c8e8", "#e8a8a8", "#c8e0b0"][k]} /></mesh>)}
        {sh.id === "file" || sh.id === "police" ? <mesh position={[-0.05, 0.775, -0.12]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[0.42, 0.32]} /><meshStandardMaterial map={fileTex()} /></mesh> : null}
        {stamp > 0 ? <mesh position={[-0.05, 0.78, -0.12]} rotation={[-Math.PI / 2, 0, 0.15]} scale={1.6 - 0.6 * stamp}><planeGeometry args={[0.3, 0.3]} /><meshBasicMaterial map={stampTex()} transparent opacity={stamp} /></mesh> : null}
      </group>
      {/* ceiling fan */}
      <group position={add(STN, [0.3, 2.8, 0.3])} rotation={[0, fanA, 0]}>
        <mesh><cylinderGeometry args={[0.08, 0.08, 0.1, 12]} /><meshStandardMaterial color="#5a5a5a" /></mesh>
        {[0, 1, 2].map((k) => <mesh key={k} rotation={[0, (k * Math.PI * 2) / 3, 0]} position={[0, -0.02, 0]} castShadow><boxGeometry args={[1.1, 0.01, 0.12]} /><meshStandardMaterial color="#6a5a4a" /></mesh>)}
      </group>
      {/* a fly circling the idle inspector */}
      {sh.id === "idle" ? <mesh position={add(DESK, [0.3 * Math.cos(t * 9), 1.55 + 0.1 * Math.sin(t * 13), -0.5 + 0.3 * Math.sin(t * 9)])}><sphereGeometry args={[0.012, 6, 4]} /><meshBasicMaterial color="#111" /></mesh> : null}
    </group>
  );
};

const Home: React.FC<{ t: number; light: string; sh: Sh }> = ({ t, light, sh }) => {
  useShadowGL(light === "night" ? 1.3 : 1.15);
  const wall = useMemo(() => new THREE.MeshStandardMaterial({ map: mudTex(2, "#c89a6a"), roughness: 0.95, color: "#ffffff" }), []);
  const clay = useMemo(() => new THREE.MeshStandardMaterial({ map: mudTex(1, "#a86a3a"), roughness: 1, color: "#ffffff" }), []);
  const night = light === "night";
  const fire = sh.id === "vardi" ? 1 - seg(t, 44.2, 46.4) : 1;   // the chulha goes out
  const fl = fire * (0.85 + 0.15 * Math.sin(t * 17) * Math.sin(t * 7.3));
  const fireL = useMemo(() => { const l = new THREE.PointLight(); l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.decay = 2; l.distance = 6; l.shadow.bias = -0.002; return l; }, []);
  fireL.position.set(...add(CHULHA, [0.0, 0.35, 0.35])); fireL.intensity = 6 * fl; fireL.color.set("#ff9a40");
  const moon = useMemo(() => dirLight(3, 20), []);
  moon.position.set(HOME[0] + 4, 4, 3); moon.target.position.set(HOME[0], 0.3, -0.5); moon.target.updateMatrixWorld(); moon.intensity = night ? 1.5 : 1.8; moon.color.set(night ? "#8aa0e0" : "#ffd8a0");
  return (
    <group>
      <mesh scale={200}><sphereGeometry args={[1, 16, 8]} /><meshBasicMaterial color={night ? "#0a1226" : "#f0c890"} side={THREE.BackSide} /></mesh>
      <primitive object={fireL} /><primitive object={moon} /><primitive object={moon.target} />
      <ambientLight intensity={night ? 0.65 : 0.5} color={night ? "#5a6aa0" : "#ffd8b0"} />
      {night ? <pointLight position={add(HOME, [-0.5, 1.5, -0.3])} intensity={2.2} distance={4} decay={2} color="#7a8ad0" /> : null}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={HOME} receiveShadow><planeGeometry args={[6, 6]} /><meshStandardMaterial map={mudTex(3, "#b08a5a")} roughness={1} /></mesh>
      <mesh position={add(HOME, [0, 1.4, -1.55])} material={wall} receiveShadow><boxGeometry args={[4, 2.8, 0.12]} /></mesh>
      <mesh position={add(HOME, [-1.7, 1.4, 0])} material={wall} receiveShadow castShadow><boxGeometry args={[0.12, 2.8, 3.2]} /></mesh>
      {/* the chulha with a pot */}
      <group position={CHULHA}>
        <mesh position={[0, 0.15, 0]} material={clay} castShadow receiveShadow><boxGeometry args={[0.6, 0.3, 0.5]} /></mesh>
        <mesh position={[0, 0.12, 0.251]}><planeGeometry args={[0.26, 0.18]} /><meshBasicMaterial color={fire > 0.05 ? "#ff8a2a" : "#1a1410"} /></mesh>
        <mesh position={[0, 0.42, 0]} castShadow><cylinderGeometry args={[0.17, 0.13, 0.24, 18]} /><meshStandardMaterial color="#5a5e64" metalness={0.7} roughness={0.35} /></mesh>
        {fire > 0.02 ? [0, 1, 2, 3].map((k) => <mesh key={k} position={[(k - 1.5) * 0.06, 0.32, 0.18]} scale={[1, fl * (0.8 + 0.3 * Math.sin(t * 20 + k * 2)), 1]}><coneGeometry args={[0.04, 0.16, 8]} /><meshBasicMaterial color={k % 2 ? "#ffcf4a" : "#ff7a1a"} toneMapped={false} /></mesh>) : null}
        {/* smoke rising when it dies */}
        {sh.id === "vardi" && t > 45.0 ? [0, 1, 2, 3, 4].map((k) => { const u = ((t - 45 + k * 0.35) % 1.75) / 1.75; return <mesh key={"sm" + k} position={[0.03 * Math.sin(t * 2 + k), 0.4 + u * 1.2, 0.2]}><sphereGeometry args={[0.05 + u * 0.12, 8, 6]} /><meshBasicMaterial color="#9a9aa2" transparent opacity={0.35 * (1 - u)} depthWrite={false} /></mesh>; }) : null}
      </group>
      {/* stools, a peg with the uniform cap at night */}
      <mesh position={add(CHULHA, [0.05, 0.1, 0.7])} castShadow><boxGeometry args={[0.35, 0.2, 0.3]} /><meshStandardMaterial map={woodTex()} color="#7a5a3a" /></mesh>
      <mesh position={add(HOME, [0.65, 0.1, 0.55])} castShadow><boxGeometry args={[0.35, 0.2, 0.3]} /><meshStandardMaterial map={woodTex()} color="#7a5a3a" /></mesh>
      <mesh position={add(HOME, [0.75, 0.1, -0.25])} castShadow><boxGeometry args={[0.3, 0.2, 0.26]} /><meshStandardMaterial map={woodTex()} color="#7a5a3a" /></mesh>
      {sh.id === "vardi" ? <group position={add(HOME, [0.95, 0.03, 0.9])} rotation={[0.25, 0.4, 0]}><mesh castShadow><cylinderGeometry args={[0.11, 0.1, 0.07, 16]} /><meshStandardMaterial color="#8a7a52" /></mesh></group> : null}
      {/* shelf with pots */}
      <mesh position={add(HOME, [0.3, 1.5, -1.45])} castShadow><boxGeometry args={[1.2, 0.04, 0.2]} /><meshStandardMaterial color="#6a4a2a" /></mesh>
      {[0, 0.3, 0.6].map((x, k) => <mesh key={k} position={add(HOME, [x, 1.6, -1.45])} castShadow><cylinderGeometry args={[0.07, 0.06, 0.16, 12]} /><meshStandardMaterial color={["#c8ccd2", "#b8682e", "#c8ccd2"][k]} metalness={k === 1 ? 0 : 0.8} roughness={0.3} /></mesh>)}
    </group>
  );
};

const Shack: React.FC<{ t: number }> = ({ t }) => {
  useShadowGL(1.3);
  const wall = useMemo(() => new THREE.MeshStandardMaterial({ map: mudTex(2, "#7a6a5a"), roughness: 0.95, color: "#ffffff" }), []);
  const wood = useMemo(() => new THREE.MeshStandardMaterial({ map: woodTex(), color: "#5a3a24", roughness: 0.8 }), []);
  const moon = useMemo(() => dirLight(3, 16), []);
  moon.position.set(SHACK[0] - 6, 3.4, -0.2); moon.target.position.set(SHACK[0] + 0.2, 0.4, -0.4); moon.target.updateMatrixWorld(); moon.intensity = 2.6; moon.color.set("#a8bce8");
  return (
    <group>
      <primitive object={moon} /><primitive object={moon.target} />
      <ambientLight intensity={0.8} color="#5a6aa0" />
      <pointLight position={add(SHACK, [0.9, 0.9, 0.2])} intensity={3.2 * (0.9 + 0.1 * Math.sin(t * 15))} distance={3.5} decay={2} color="#ffa040" />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={SHACK} material={wall} receiveShadow><planeGeometry args={[4, 4]} /></mesh>
      <mesh position={add(SHACK, [0, 1.4, -1.75])} material={wall} receiveShadow><boxGeometry args={[4, 2.8, 0.1]} /></mesh>
      <mesh position={add(SHACK, [1.75, 1.4, 0])} material={wall} receiveShadow><boxGeometry args={[0.1, 2.8, 4]} /></mesh>
      <mesh position={add(SHACK, [-1.75, 0.55, 0])} material={wall} castShadow receiveShadow><boxGeometry args={[0.1, 1.1, 4]} /></mesh>
      <mesh position={add(SHACK, [-1.75, 2.35, 0])} material={wall} castShadow receiveShadow><boxGeometry args={[0.1, 1.0, 4]} /></mesh>
      <mesh position={add(SHACK, [-1.75, 1.45, -1.25])} material={wall} castShadow receiveShadow><boxGeometry args={[0.1, 0.8, 1.5]} /></mesh>
      <mesh position={add(SHACK, [-1.75, 1.45, 1.05])} material={wall} castShadow receiveShadow><boxGeometry args={[0.1, 0.8, 1.9]} /></mesh>
      {[-0.4, -0.2, 0.0].map((z) => <mesh key={z} position={add(SHACK, [-1.72, 1.45, z])} castShadow><cylinderGeometry args={[0.012, 0.012, 0.8, 6]} /><meshStandardMaterial color="#2a2a2a" metalness={0.6} /></mesh>)}
      <mesh position={add(SHACK, [-2.2, 1.45, -0.2])} rotation={[0, Math.PI / 2, 0]}><planeGeometry args={[1.6, 1.2]} /><meshBasicMaterial color="#14204a" /></mesh>
      <group position={COT}>
        <mesh position={[0, 0.42, 0]} castShadow receiveShadow><boxGeometry args={[1.9, 0.04, 0.9]} /><meshStandardMaterial map={ropeTex(6)} color="#ffffff" roughness={1} /></mesh>
        {[[-0.95, -0.45], [0.95, -0.45], [-0.95, 0.45], [0.95, 0.45]].map(([x, z], k) => <mesh key={k} position={[x, 0.2, z]} material={wood} castShadow><cylinderGeometry args={[0.04, 0.035, 0.42, 8]} /></mesh>)}
      </group>
      {/* a small oil lamp */}
      <group position={add(SHACK, [0.9, 0.45, 0.2])}><mesh castShadow><cylinderGeometry args={[0.05, 0.04, 0.04, 12]} /><meshStandardMaterial color="#8a5a2a" /></mesh><mesh position={[0, 0.05, 0]}><coneGeometry args={[0.015, 0.05, 6]} /><meshBasicMaterial color="#ffc040" toneMapped={false} /></mesh></group>
      <mesh position={add(SHACK, [0.9, 0.22, 0.2])} castShadow><boxGeometry args={[0.3, 0.44, 0.3]} /><meshStandardMaterial color="#5a4030" /></mesh>
    </group>
  );
};

// ------------------------------------------------------------------ camera per shot
function camAt(t: number, sh: Sh, c: P[]): Cam {
  const j = find(c, "john"), L = (a: number, b: number) => seg(t, a, b);
  switch (sh.id) {
    case "rob": return { pos: lerp3(add(TOWN, [0.9, 1.35, 3.4]), add(TOWN, [0.7, 1.25, 2.9]), L(0, 2.28)), target: add(j.pos, [0, 1.0, -0.4]), fov: 44 };
    case "slip": return { pos: add(TOWN, [0.15, 1.45, 5.0]), target: add(TOWN, [0.35, 0.7, 1.3]), fov: 48 };
    case "jail1": return { pos: add(JAIL, [0.45, 1.5, 3.3]), target: add(JAIL, [0, 1.35, 0.6]), fov: 42 };
    case "smirk": { const h = head(j); return { pos: lerp3(add(h, [0.25, -0.02, 1.75]), add(h, [0.18, -0.02, 1.35]), L(6.48, 8.26)), target: add(h, [0, -0.06, 0]), fov: 34 }; }
    case "glimpse": return { pos: lerp3(add(CHULHA, [1.05, 0.75, 0.75]), add(CHULHA, [0.85, 0.6, 0.55]), L(8.26, 10.8)), target: add(CHULHA, [0, 0.38, 0.2]), fov: 42 };
    case "poster": return { pos: lerp3(add(TOWN, [0.95, 1.5, 3.9]), add(TOWN, [0.85, 1.45, 3.5]), L(10.8, 12.6)), target: add(TOWN, [-0.8, 1.25, 2.3]), fov: 44 };
    case "laugh": return { pos: add(TOWN, [0.25, 1.3, 3.1]), target: add(TOWN, [0, 1.05, -0.3]), fov: 46 };
    case "plan": { const h = head(j); return t < 15.4 ? { pos: add(TABLE, [0.55, 1.6, 0.75]), target: add(TABLE, [0, 0.78, -0.05]), fov: 42 } : { pos: add(h, [0.35, -0.25, 1.45]), target: add(h, [0, -0.1, 0]), fov: 38 }; }
    case "galti": return t < 18.54 ? { pos: add(TOWN, [1.0, 1.1, 2.4]), target: add(j.pos, [0, 0.7, 0]), fov: 46 } : { pos: add(TOWN, [0.4, 1.5, 3.6]), target: add(BUCKET, [0, 0.9, 0]), fov: 46 };
    case "nakam": case "haste": { const base = sh.t; return t < base + 1.6 ? { pos: add(j.pos, [0.15, 1.2, 2.6]), target: add(j.pos, [0, 1.1, 0]), fov: 46 } : { pos: add(TOWN, [-0.95, 1.55, 2.0]), target: add(TOWN, [0.6, 1.4, 2.9]), fov: 44 }; }
    case "calm": return { pos: lerp3(add(TOWN, [0.4, 2.4, 5.6]), add(TOWN, [0.2, 1.9, 4.6]), L(25.44, 27.66)), target: add(TOWN, [0, 0.9, 0.5]), fov: 46 };
    case "shaant": return { pos: lerp3(add(TOWN, [0.25, 1.25, -0.6]), add(TOWN, [0.15, 1.15, -1.2]), L(30.2, 31.96)), target: add(TOWN, [-0.9, 0.5, -3.5]), fov: 44 };
    case "idle": return { pos: add(DESK, [0.35, 1.45, 1.9]), target: add(DESK, [0, 1.0, -0.5]), fov: 42 };
    case "police": return t < 33.9 ? { pos: add(DESK, [-0.4, 1.0, 1.0]), target: add(DESK, [0.1, 0.9, -0.4]), fov: 40 } : { pos: add(STN, [1.1, 1.7, 2.8]), target: add(DESK, [0, 1.0, 0.1]), fov: 46 };
    case "suna": return { pos: add(STN, [-4.1, 1.62, 0.5]), target: add(DESK, [0, 1.1, 0]), fov: 40 };
    case "afsar": { const ch = find(c, "chingam"); return t < 40.1 ? { pos: add(DESK, [0.15, 1.45, 2.3]), target: add(DESK, [0, 1.2, 0.2]), fov: 44 } : faceCam(head(ch), 0, 1.35, 0.25, 0.05); }
    case "zimm": return { pos: add(HOME, [1.2, 1.35, 1.9]), target: add(HOME, [0.3, 1.0, -0.2]), fov: 44 };
    case "vardi": return t < 45.4 ? { pos: add(CHULHA, [0.85, 0.5, 0.4]), target: add(CHULHA, [0, 0.3, 0.15]), fov: 42 } : { pos: add(HOME, [-1.2, 1.2, -0.6]), target: add(HOME, [0.6, 0.5, 0.5]), fov: 46 };
    case "raat": { const h = head(j); return t < 48.6 ? { pos: add(COT, [1.0, 1.45, 2.2]), target: add(COT, [0, 1.05, 0.3]), fov: 44 } : { pos: add(h, [0.25, -0.12, 1.25]), target: add(h, [0, -0.15, 0]), fov: 38 }; }
    case "chori2": return t < 51.96 ? { pos: add(STALL, [0.15, 1.75, 2.0]), target: add(STALL, [-0.5, 1.45, 0.1]), fov: 44 } : { pos: add(TOWN, [0.6, 0.55, 2.6]), target: add(TOWN, [0.1, 0.1, 0.6]), fov: 46 };
    case "pakadwa": return t < 54.6 ? { pos: add(TOWN, [0.6, 1.5, -0.6]), target: add(TOWN, [-0.1, 1.35, 1.6]), fov: 44 } : { pos: add(TOWN, [1.0, 1.55, -0.45]), target: add(TOWN, [-0.08, 1.25, 1.25]), fov: 44 };
    case "file": return t < 57.62 ? { pos: add(DESK, [0.1, 1.55, 0.55]), target: add(DESK, [-0.05, 0.85, -0.2]), fov: 40 } : { pos: add(STN, [0.9, 1.6, 2.9]), target: add(DESK, [0, 1.1, -0.1]), fov: 46 };
    case "weekly": { const k = Math.floor((t - 60.3) / 0.62) % 2; return k === 0 ? { pos: add(JAIL, [0.35, 1.45, 3.1]), target: add(JAIL, [0, 0.9, -0.6]), fov: 44 } : { pos: add(JAIL, [0.2, 1.55, 0.6]), target: add(JAIL, [1.48, 1.6, -0.6]), fov: 38 }; }
    case "secret": { const h = head(j); return { pos: add(h, [0.35, 0.05, 1.4]), target: add(h, [0.05, -0.08, 0]), fov: 36 }; }
    case "moral1": return { pos: lerp3(add(HOME, [-1.25, 1.3, -0.7]), add(HOME, [-1.05, 1.15, -0.5]), L(68.88, 71.82)), target: add(HOME, [0.5, 0.6, 0.35]), fov: 46 };
    case "moral2": { const h = head(j); return { pos: lerp3(add(JAIL, [0.4, 1.5, 3.3]), add(h, [0.2, -0.1, 1.6]), L(71.82, 73.6)), target: add(h, [0, -0.2, 0]), fov: 40 }; }
    case "moral3": return t < 75.6 ? { pos: add(TOWN, [-0.15, 1.5, 3.9]), target: add(TOWN, [0.1, 1.2, -0.8]), fov: 46 } : t < 77.2 ? { pos: add(TOWN, [0.1, 1.55, 1.1]), target: add(TOWN, [-0.55, 1.6, 2.2]), fov: 40 } : { pos: lerp3(add(TOWN, [-0.6, 1.4, 3.0]), add(TOWN, [-0.6, 2.2, 4.4]), L(77.2, END)), target: add(TOWN, [-0.5, 1.0, -2.5]), fov: 46 };
  }
  return { pos: [0, 2, 6], target: [0, 1, 0], fov: 44 };
}

const Person: React.FC<{ a: P }> = ({ a }) => (
  <group position={a.pos} rotation={[0, a.yaw, 0]}>
    <group scale={a.sc ?? [1, 1, 1]}>
      <group position={[0, (a.lie ?? 0) * 0.12, 0]} rotation={[-(a.lie ?? 0) * Math.PI / 2, 0, 0]}><Human look={a.look} p={a.p as HPose} /></group>
    </group>
  </group>
);

const Scene: React.FC<{ t: number }> = ({ t }) => {
  // during the rewind, the last "story" shots play backwards fast
  const tt = t >= REWIND[0] && t < REWIND[1] ? REWIND[0] - (t - REWIND[0]) * 7 : t;
  const sh = shotAt(tt);
  const cast = castAt(tt, sh);
  return (
    <>
      <CameraRig cam={camAt(tt, sh, cast)} />
      {sh.set === "town" ? <Town t={tt} light={sh.light} sh={sh} /> : sh.set === "jail" ? <Jail t={tt} light={sh.light} sh={sh} /> : sh.set === "station" ? <Station t={tt} sh={sh} /> : sh.set === "home" ? <Home t={tt} light={sh.light} sh={sh} /> : <Shack t={tt} />}
      {cast.map((a, k) => <Person key={k} a={a} />)}
      {/* the loot sack over John's right shoulder */}
      {(() => { const j = cast.find((a) => a.who === "john"); const on = j && ((sh.id === "rob") || (sh.id === "slip" && tt < 2.95) || (sh.id === "galti" && tt < 17.55)); if (!j || !on) return null;
        return <mesh position={add(j.pos, rotY([0.17, 1.62, -0.1 + 0.3 * j.p.spine], j.yaw))} rotation={[0, j.yaw, 0.35]} scale={[0.22, 0.2, 0.3]} castShadow><sphereGeometry args={[1, 12, 8]} /><meshStandardMaterial color="#c8b088" roughness={1} /></mesh>; })()}
    </>
  );
};

// ------------------------------------------------------------------ 2D layer
const GRADE: Record<G, string> = {
  past: "sepia(0.55) saturate(0.8) contrast(1.12) brightness(0.86)", tease: "saturate(0.8) contrast(1.15) brightness(0.95)", truth: "saturate(1.06) contrast(1.04)",
  night: "saturate(0.78) contrast(1.1)", memory: "sepia(0.2) saturate(1.05) contrast(1.04)", golden: "saturate(1.15) contrast(1.06) brightness(1.03)",
};
export const JohnDon3D: React.FC = () => {
  const frame = useCurrentFrame(); const t = frame / FPS;
  const rewind = t >= REWIND[0] && t < REWIND[1];
  const sh = shotAt(rewind ? 24.0 : t);
  const sub = SUBS.find(([a, b]) => t >= a && t < b);
  let dip = 0; for (const s of SHOTS.slice(1)) if (s.t !== REWIND[1]) dip = Math.max(dip, 1 - Math.abs(t - s.t) / 0.08);
  for (const c of [15.4, 18.54, 23.58, 33.9, 40.1, 45.4, 48.6, 51.96, 54.6, 57.62, 64.7, 75.6, 77.2]) dip = Math.max(dip, 1 - Math.abs(t - c) / 0.07);
  const white = Math.max(0, 1 - Math.abs(t - REWIND[1]) / 0.12, 1 - Math.abs(t - 3.0) / 0.06, sh.id === "file" ? 1 - Math.abs(t - 56.6) / 0.08 : 0);
  const fade = Math.min(clamp(t / 0.3), clamp((END - t) / 1.6));
  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <AbsoluteFill style={{ filter: rewind ? "grayscale(0.6) contrast(1.25) blur(0.6px)" : GRADE[sh.grade], transform: rewind ? `translateX(${(Math.sin(frame * 11) * 12) | 0}px) skewX(${Math.sin(frame * 7) * 2}deg)` : "none" }}>
        <ThreeCanvas width={1080} height={1920} shadows camera={{ fov: 40, position: [0, 2, 6] }}><Scene t={t} /></ThreeCanvas>
      </AbsoluteFill>
      {sh.grade === "night" ? <AbsoluteFill style={{ background: "rgba(20,30,70,0.2)", mixBlendMode: "multiply" }} /> : null}
      {sh.grade === "golden" || sh.grade === "memory" ? <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 30%, rgba(255,190,100,0.22), rgba(0,0,0,0) 70%)", mixBlendMode: "screen" }} /> : null}
      {sh.grade === "past" ? <AbsoluteFill style={{ background: "repeating-linear-gradient(0deg, rgba(0,0,0,0.035) 0 2px, transparent 2px 4px)", opacity: 0.7 }} /> : null}
      {rewind ? <div style={{ position: "absolute", top: 140, left: 80, fontSize: 80, color: "rgba(255,255,255,0.92)", fontFamily: "sans-serif", fontWeight: 900, letterSpacing: -8 }}>◀◀</div> : null}
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(0,0,0,0) 52%, rgba(0,0,0,0.5) 100%)" }} />
      {sub ? <div style={{ position: "absolute", top: 1300, left: 60, right: 60, textAlign: "center", fontFamily: "'Noto Serif Devanagari', serif", fontWeight: 700, fontSize: 54, lineHeight: 1.4, color: "#faf6ee", WebkitTextStroke: "3px #0c0e18", paintOrder: "stroke fill", textShadow: "0 4px 14px rgba(0,0,0,0.75)" }}>{sub[2]}</div> : null}
      <div style={{ position: "absolute", left: 0, right: 0, top: 1560, textAlign: "center", fontFamily: "sans-serif", fontWeight: 700, fontSize: 28, color: "rgba(255,255,255,0.45)" }}>@anshul_rathaur47</div>
      <AbsoluteFill style={{ backgroundColor: "#fff", opacity: white * 0.8 }} />
      <AbsoluteFill style={{ backgroundColor: "#000", opacity: Math.max(1 - fade, dip * 0.35) }} />
    </AbsoluteFill>
  );
};
