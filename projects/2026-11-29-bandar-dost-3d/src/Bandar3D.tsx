import * as THREE from "three";
import { useMemo } from "react";
import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { Branch, MLook, MPose, Monkey, SkyEnv, SkyPreset, barkTex, canvasTex, clamp, dirtTex, lerp, mRest, mudTex, nightSkyMat, plainMat, rng, seg, sunDir, useGrass, useLeaves } from "./Real";
import { CPose, Croc, Heart, TPose, Turtle, cRest, tRest } from "./Animals";

// "मेरा दिल पेड़ पर है, झूठ था…" (ReelAudio-14106): the monkey learns the crocodile let him live.
// Fast render: no shadow maps (soft contact blobs instead).
export const DURATION = 3600; // 120 s (narration ends 118.4 s)
const FPS = 30;
const END = DURATION / FPS;
type V = [number, number, number];

const SUBS: [number, number, string][] = [
  [0.0, 2.5, "मेरा दिल पेड़ पर है, झूठ था।"],
  [2.5, 6.2, "दिल सीने में ही होता है और आज वो तेरे सामने है।"],
  [6.2, 6.86, "ले ले।"],
  [6.86, 11.1, "जिस बंदर ने मगरमच्छ को बेवकूफ बनाकर जश्न मनाया था,"],
  [11.1, 14.8, "उसे अगली सुबह पता चला कि उसने असल में क्या खोया है।"],
  [14.8, 17.5, "अगले दिन बंदर जामुन के पेड़ पर बैठा रहा।"],
  [17.5, 19.2, "नदी शांत थी।"],
  [19.2, 20.4, "मगरमच्छ नहीं आया।"],
  [20.4, 22.2, "दूसरे दिन भी नहीं।"],
  [22.2, 26.05, "तीसरे दिन बंदर ने सबसे मीठे जामुन तोड़कर अलग रख लिए,"],
  [26.05, 28.6, "क्योंकि पाँच साल से यही उनका नियम था।"],
  [28.6, 31.9, "तभी किनारे पर बैठे कछुए ने धीमे से कहा,"],
  [31.9, 33.6, "\"अब वो नहीं आएगा।\""],
  [33.6, 35.6, "\"उसकी बीवी चल बसी।\""],
  [35.6, 37.6, "बंदर के हाथ से जामुन छूट गया।"],
  [37.6, 39.1, "उसे वो रात याद आई।"],
  [39.1, 41.95, "बीच नदी में मगरमच्छ की कांपती आवाज़,"],
  [41.95, 45.4, "उसका धीमे-धीमे किनारे की तरफ मुड़ना"],
  [45.7, 47.2, "और सबसे बड़ी बात,"],
  [47.2, 50.3, "वो चाहता तो एक पल में उसे निगल सकता था,"],
  [50.3, 53.2, "पर उसने एक बार भी जबड़ा नहीं खोला।"],
  [53.2, 55.1, "बंदर को पहली बार समझ आया"],
  [55.1, 56.7, "कि वो चालाकी से नहीं बचा था,"],
  [56.7, 58.45, "उसे बचाया गया था।"],
  [58.45, 59.8, "वो पेड़ से उतरा,"],
  [59.8, 62.15, "भागता हुआ नदी पर पहुंचा और चिल्लाया,"],
  [62.15, 63.8, "\"दोस्त, बाहर आ।\""],
  [63.8, 66.0, "घंटों बाद पानी हिला।"],
  [66.0, 68.7, "मगरमच्छ की आंखें लाल थीं।"],
  [69.1, 70.65, "बंदर रोते हुए बोला,"],
  [70.65, 72.65, "\"तूने मुझे क्यों जाने दिया?\""],
  [72.65, 74.9, "\"तू तो मुझे मार सकता था।\""],
  [74.9, 76.65, "मगरमच्छ ने बस इतना कहा,"],
  [76.65, 78.35, "\"तू मेरा दोस्त था।\""],
  [78.35, 80.75, "बंदर ने अपना सीना थपथपाया।"],
  [80.75, 82.05, "\"मैंने कहा था ना,"],
  [82.05, 83.5, "मेरा दिल पेड़ पर है,"],
  [83.5, 84.5, "झूठ था।"],
  [84.5, 86.3, "दिल सीने में ही होता है"],
  [86.3, 88.1, "और आज वो तेरे सामने है।"],
  [88.1, 89.6, "ले ले।\""],
  [90.0, 92.05, "मगरमच्छ की आंखों में आंसू आ गए।"],
  [92.05, 93.0, "वो बोला,"],
  [93.0, 95.65, "\"तेरा दिल लेने से वो वापस नहीं आएगी।"],
  [95.65, 98.2, "बस मुझे मेरा दोस्त लौटा दे।\""],
  [98.2, 100.6, "उस दिन बंदर उसकी पीठ पर बैठा,"],
  [100.6, 103.1, "पर इस बार हंसते हुए नहीं।"],
  [103.1, 105.3, "दोनों चुपचाप उस किनारे तक गए,"],
  [105.3, 107.55, "जहां मगरमच्छ की बीवी सोई थी।"],
  [107.55, 111.4, "कभी-कभी हम सबसे बड़ी जीत उसी पल हार जाते हैं,"],
  [111.4, 113.1, "जब हम हंसकर कह देते हैं,"],
  [113.1, 115.9, "\"देखा, मैंने उसे बेवकूफ बना दिया।\""],
  [115.9, 118.6, "सोचना, तुम्हारी जिंदगी में कौन है?"],
];
const T = { hook2: 2.5, hookLe: 6.2, sepia: 6.86, sepia2: 9.0, morning: 11.1, wait: 14.8, calm: 17.5, noCroc: 19.2, day2: 20.4, day3: 22.2, rule: 26.05,
  turtle: 28.6, notCome: 31.9, wife: 33.6, drop: 35.6, fall: 36.4, night: 37.6, voice: 39.1, turnBack: 41.95, bigThing: 45.4, could: 47.2, jaw: 50.3,
  realise: 53.2, clever: 55.1, saved: 56.7, down: 58.45, run: 59.8, shout: 62.15, hours: 63.8, red: 66.0, cry: 69.1, why: 70.65, kill: 72.65, said: 74.9,
  friend: 76.65, pat: 78.35, told: 80.75, tree: 82.05, lie: 83.5, chest: 84.5, front: 86.3, take: 88.1, tears: 90.0, spoke: 92.05, notBack: 93.0,
  giveBack: 95.65, ride: 98.2, notLaugh: 100.6, went: 103.1, slept: 105.3, moral: 107.55, laughSay: 111.4, dekha: 113.1, think: 115.9 };

// ------------------------------------------------------------------ modes and light
type Mode = "hook" | "sepia" | "day" | "memory" | "night" | "eve" | "sunset";
const modeAt = (t: number): Mode => {
  if (t < T.sepia) return "hook";
  if (t < T.morning || (t >= T.dekha && t < T.think)) return "sepia";
  if (t >= T.rule && t < T.turtle) return "memory";
  if ((t >= T.night && t < T.realise) || (t >= T.saved && t < T.down)) return "night";
  if (t < T.hours) return "day";
  if (t < T.ride) return "eve";
  return "sunset";
};
// the night insert at 56.7 replays the gentle turn
const nightTime = (t: number) => t >= T.saved && t < T.down ? 42.6 + (t - T.saved) * 1.5 : t;

const MORN: SkyPreset = { sunElev: 20, sunAz: 110, turbidity: 4, rayleigh: 1.5, exposure: 0.52, env: 0.95 };
const NOON: SkyPreset = { sunElev: 55, sunAz: 150, turbidity: 3, rayleigh: 2.0, exposure: 0.48, env: 0.95 };
const EVE: SkyPreset = { sunElev: 8, sunAz: 245, turbidity: 7, rayleigh: 2.6, exposure: 0.55, env: 0.85 };
const SUNSET: SkyPreset = { sunElev: 3, sunAz: 195, turbidity: 9, rayleigh: 3.2, exposure: 0.6, env: 0.8 };
const presetAt = (t: number, mode: Mode): SkyPreset | null => mode === "night" ? null : mode === "hook" || mode === "eve" ? EVE : mode === "sunset" ? SUNSET :
  mode === "sepia" ? NOON : t >= T.day2 && t < T.day3 ? NOON : MORN;
const pname = (p: SkyPreset) => p === MORN ? "morn" : p === NOON ? "noon" : p === EVE ? "eve" : "sunset";

// ------------------------------------------------------------------ places (ground y = 0, river water at WY; river runs along x between z -0.4 and -9)
const WY = -0.12;
const BR_A: V = [1.7, 2.1, 0.6], BR_B: V = [0.4, 2.55, -1.5];           // the jamun branch over the water
const lerp3 = (a: V, b: V, k: number): V => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const MSEAT: V = add(lerp3(BR_A, BR_B, 0.62), [0, 0.085, 0]);           // where the monkey sits
const PILE: V = add(lerp3(BR_A, BR_B, 0.5), [0.02, 0.09, 0]);            // the jamuns he keeps aside, on a leaf
const ROCK: V = [-0.6, 0, -0.3];
const MROCK: V = [-0.6, 0.2, -0.38];                                      // the monkey on the rock at the water's edge
const CTALK: V = [-0.6, -0.26, -2.25];                                    // the crocodile in front of him
const TSTONE: V = [-1.55, 0, -0.42];                                      // the turtle's stone
const GRAVE: V = [0.0, 0, -9.85];                                         // where the crocodile's wife sleeps (far bank)
const CFAR: V = [0.0, -0.22, -8.15];
const MGRAVE: V = [0.48, 0.02, -9.6];
const SPLASH: V = [MSEAT[0] - 0.05, WY, MSEAT[2] - 0.22];
const MS = 1.3, CS = 0.8, TS = 1.7;
const yawTo = (a: V, b: V) => Math.atan2(b[0] - a[0], b[2] - a[2]);
const rotY = (v: V, y: number): V => [v[0] * Math.cos(y) + v[2] * Math.sin(y), v[1], -v[0] * Math.sin(y) + v[2] * Math.cos(y)];

// ------------------------------------------------------------------ the crocodile
type CAct = { pos: V; yaw: number; p: CPose; show: boolean };
function crocAt(t: number, mode: Mode): CAct {
  const p = cRest(); p.phase = t * 1.6;
  const hide = { pos: CTALK, yaw: 0, p, show: false };
  if (mode === "hook") { p.red = 0.55; p.sad = 0.9; p.eyes = 0.92; p.tear = 0.4 + 0.3 * ((t * 0.5) % 1); return { pos: CTALK, yaw: 0, p, show: true }; }
  if (mode === "sepia") { if (t >= T.dekha) return hide; const k = seg(t, T.sepia, T.morning); p.swim = 1; p.phase = t * 4; p.eyes = 0.88; p.sad = 0.6;
    return { pos: lerp3([0.3, -0.26, -2.2], [0.1, -0.26, -6.0], k), yaw: Math.PI + 0.05, p, show: true }; }
  if (mode === "memory") { p.headPitch = -0.38; p.jaw = 0.25 + 0.75 * clamp(Math.sin((t - T.rule) * 2.6) * 1.6); p.eyes = 0.9; return { pos: [0.55, -0.26, -2.95], yaw: 0.05, p, show: true }; }
  if (mode === "night") {
    const nt = nightTime(t);
    const turn = seg(nt, 42.2, 45.2);
    p.swim = 0.4 + 0.6 * turn * (1 - seg(nt, 45.2, 46.5)); p.phase = t * 2.2; p.turn = Math.sin(turn * Math.PI) * 0.8;
    p.sad = 1; p.eyes = 0.9;
    if (nt >= T.voice && nt < T.turnBack) { p.jaw = 0.04 + 0.04 * Math.sin(t * 34); p.headPitch = 0.04 * Math.sin(t * 20); p.eyes = 0.85; }
    if (nt >= T.jaw) { p.eyes = 0.8; p.tear = 0.3 * seg(nt, 51, 53); }
    const z = -4.6 + seg(nt, 44, 53.2) * 1.0;
    return { pos: [0.0, -0.21, z], yaw: Math.PI + turn * Math.PI, p, show: true };
  }
  if (mode === "day") return hide;
  if (mode === "eve") {
    if (t < T.red) { const k = seg(t, 64.6, 66.0); p.eyes = 0.4 + 0.3 * k; p.red = 0.7; p.sad = 1; return { pos: add(CTALK, [0, -0.6 + 0.6 * k, 0]), yaw: 0, p, show: k > 0.01 }; }
    p.red = t < T.tears ? 0.85 : 0.75; p.sad = 1; p.eyes = 0.92;
    if (t >= T.cry && t < T.said) { p.eyes = 0.88; p.headPitch = 0.05; }
    if (t >= T.friend && t < T.pat) { p.jaw = 0.06 + 0.06 * Math.abs(Math.sin(t * 9)); p.eyes = 0.85; }
    if (t >= T.chest && t < T.tears) { p.eyes = 0.85; p.sad = 0.7; }
    if (t >= T.tears) { p.tear = clamp((t - T.tears) / 1.6) * 0.9; p.eyes = 0.85; }
    if (t >= T.notBack && t < T.ride) { p.jaw = 0.05 + 0.07 * Math.abs(Math.sin(t * 8)); }
    if (t >= T.giveBack) { p.eyes = 0.8; p.headPitch = -0.12; }
    return { pos: CTALK, yaw: 0, p, show: true };
  }
  // sunset: carries him across to the far bank
  const k = seg(t, T.ride, T.slept - 0.4);
  p.swim = k < 1 ? 0.6 : 0; p.phase = t * 2.4; p.sad = 0.9; p.eyes = t > T.slept ? 0.25 : 0.6;
  if (t > T.moral) { p.eyes = 0.12; p.tear = 0.6; }
  return { pos: lerp3([-0.3, -0.21, -1.9], CFAR, k), yaw: Math.PI + 0.25 * Math.sin(k * Math.PI) * (1 - k), p, show: true };
}
// the monkey's seat on the crocodile's back
const onBack = (c: CAct): V => add(c.pos, rotY([0, 0.44 * CS, -0.1 * CS], c.yaw));

// ------------------------------------------------------------------ the monkey
const RHESUS: MLook = { fur: "#b4723e", furLow: "#9c5e32", chest: "#e2c49a", face: "#d48a7a" };
type MAct = { pos: V; yaw: number; pitch: number; p: MPose; show: boolean };
function monkeyAt(t: number, mode: Mode, c: CAct): MAct {
  const p = mRest(); p.tail = t * 1.2; p.scarf = "#c8282e";
  const sit = (pos: V, yaw: number): MAct => ({ pos, yaw, pitch: 0, p, show: true });
  const sadFace = (k = 1) => { p.brow = 0.9 * k; p.eyes = 0.88; p.grin = 0; };
  if (mode === "sepia") {   // the famous celebration: laughing, waving on the branch
    const b = Math.abs(Math.sin(t * 8));
    p.grin = 1; p.mouth = 0.5 + 0.3 * b; p.eyes = 0.22; p.brow = -0.3; p.headPitch = -0.25 + 0.1 * Math.sin(t * 10); p.headTilt = 0.15 * Math.sin(t * 5);
    p.armL = [-2.3 + 0.35 * Math.sin(t * 9), -0.75]; p.armR = [-2.3 + 0.35 * Math.sin(t * 9 + 1.3), 0.75]; p.elbowL = -0.5; p.elbowR = -0.5;
    return { pos: add(MSEAT, [0, 0.03 * b, 0]), yaw: Math.PI - 0.35, pitch: -0.1, p, show: true };
  }
  if (mode === "night") {
    const nt = nightTime(t);
    p.lean = 0.1; p.armL = [-0.9, 0.35]; p.armR = [-0.9, -0.35]; p.elbowL = -0.4; p.elbowR = -0.4;
    if (nt < T.turnBack) { p.brow = 0.6; p.eyes = 1; p.headPitch = 0.35; p.headYaw = 0.2 * Math.sin(t * 2); }
    else if (nt < T.bigThing) { p.brow = -0.2; p.grin = 0.6; p.eyes = 0.6; p.headYaw = 0.5; }       // the smug "trick worked" look
    else { p.grin = 0.3; p.eyes = 0.75; p.headYaw = -0.4 + 0.2 * Math.sin(t * 0.8); p.headPitch = -0.15; }
    return { pos: onBack(c), yaw: c.yaw, pitch: 0, p, show: true };
  }
  if (mode === "memory") { const k = ((t - T.rule) * 1.3) % 1; p.grin = 0.9; p.eyes = 0.45; p.mouth = 0.3; p.armR = [-1.6 - 1.2 * Math.sin(k * Math.PI), -0.3]; p.elbowR = -0.3; p.headPitch = 0.4;
    return sit(MSEAT, Math.PI + 0.25); }
  if (mode === "day") {
    if (t < T.down) {
      const pos = MSEAT; let yaw = Math.PI;
      p.headPitch = 0.45; p.eyes = 0.85;
      if (t < T.wait) { const k = seg(t, T.morning, T.morning + 2.5); p.grin = 0.8 * (1 - k); p.mouth = 0.2 * (1 - k); p.brow = 0.6 * k; }
      else if (t < T.day2) { sadFace(0.7); p.headPitch = 0.5; p.headYaw = 0.25 * Math.sin(t * 0.7); if (t >= T.noCroc) { p.headYaw = -0.5 + 0.5 * seg(t, T.noCroc, T.day2); } }
      else if (t < T.day3) { sadFace(1); p.lean = 0.3; p.armR = [-0.35, 0.1]; p.elbowR = -2.45; p.headPitch = 0.35; p.eyes = 0.55; }   // chin in hand, day 2
      else if (t < T.turtle) { const k = ((t - T.day3) / 1.25) % 1; p.brow = 0.3; p.grin = 0.35; p.eyes = 0.9; p.headPitch = -0.5 + 0.9 * k;   // plucks the sweetest jamuns
        const q = clamp((k - 0.35) * 3); p.armR = [lerp(-2.75, -1.0, q), lerp(0.1, 0.3, q)]; p.elbowR = lerp(0, -0.6, q); p.fruit = k > 0.2 && k < 0.85; yaw = Math.PI + 0.4; }
      else if (t < T.wife) { p.fruit = true; p.armL = [-0.7, 0.35]; p.armR = [-0.7, -0.35]; p.elbowL = -0.9; p.elbowR = -0.9; p.headPitch = 0.6; p.headYaw = 0.55; p.brow = 0.4; yaw = Math.PI + 0.35; }
      else if (t < T.fall + 0.15) { p.fruit = true; p.armL = [-0.7, 0.35]; p.armR = [-0.7, -0.35]; p.elbowL = -0.9; p.elbowR = -0.9; p.eyes = 1.15; p.brow = 1; p.mouth = 0.5; p.headPitch = 0.5; p.headYaw = 0.45; yaw = Math.PI + 0.35; }
      else if (t < T.realise) { const k = seg(t, T.fall, T.fall + 0.5); p.armL = [lerp(-0.7, -0.4, k), 0.35]; p.armR = [lerp(-0.7, -0.4, k), -0.35]; p.elbowL = -0.8; p.elbowR = -0.8; p.eyes = 1.1; p.brow = 1; p.mouth = 0.45; p.headPitch = 0.55; yaw = Math.PI + 0.35; }
      else { // the realisation
        p.headPitch = 0.1; p.brow = 1; p.armL = [-0.4, 0.3]; p.armR = [-0.4, -0.3];
        if (t < T.clever) { p.eyes = 1.15; p.mouth = 0.35; }
        else { p.eyes = 0.1; p.tear = clamp((t - T.clever) / 1.0); p.headPitch = 0.35; }
      }
      return sit(pos, yaw);
    }
    if (t < T.run) {   // climbs down the trunk
      const k = seg(t, T.down, T.run - 0.1);
      const top = MSEAT, mid: V = [1.62, 1.9, 0.42], bot: V = [1.5, 0.0, 0.18];
      const pos = k < 0.3 ? lerp3(top, mid, k / 0.3) : lerp3(mid, bot, (k - 0.3) / 0.7);
      p.armL = [-2.8 + 0.4 * Math.sin(t * 12), 0.3]; p.armR = [-2.8 - 0.4 * Math.sin(t * 12), -0.3]; p.elbowL = -0.5; p.elbowR = -0.5; p.brow = 1; p.eyes = 1;
      return { pos, yaw: yawTo(pos, [1.75, pos[1], 0.75]), pitch: 0.2, p, show: true };
    }
    if (t < T.shout) {  // runs along the bank on all fours
      const k = seg(t, T.run, T.shout - 0.25);
      const a: V = [1.5, 0, 0.18], b: V = [0.2, 0, 0.15], cc: V = add(MROCK, [0.25, 0, 0.1]);
      const pos = k < 0.6 ? lerp3(a, b, k / 0.6) : lerp3(b, cc, (k - 0.6) / 0.4);
      const g = Math.abs(Math.sin(t * 13)); const dir = k < 0.6 ? yawTo(a, b) : yawTo(b, cc);
      p.lean = 0.3; p.armL = [-1.2 + 0.7 * Math.sin(t * 13), 0.1]; p.armR = [-1.2 - 0.7 * Math.sin(t * 13), -0.1]; p.elbowL = 0; p.elbowR = 0; p.headPitch = -0.7; p.brow = 1; p.mouth = 0.4;
      return { pos: add(pos, [0, 0.05 * g + (k > 0.6 ? 0.2 * (k - 0.6) / 0.4 : 0), 0]), yaw: dir, pitch: 0.95, p, show: true };
    }
    // shouts at the river
    p.mouth = 0.9 + 0.1 * Math.sin(t * 20); p.eyes = 1.1; p.brow = 1; p.headPitch = -0.25; p.armL = [-0.75, -0.1]; p.armR = [-0.75, 0.1]; p.elbowL = -2.4; p.elbowR = -2.4; p.lean = 0.3;
    return sit(MROCK, Math.PI);
  }
  if (mode === "hook" || mode === "eve") {
    const tt = mode === "hook" ? t + (T.tree - 0.0) : t;   // the hook previews the chest-pat lines
    sadFace(1); p.headPitch = 0.3;
    if (tt < T.red) { p.eyes = 0.6; p.lean = 0.3; p.headPitch = 0.6; p.armL = [-0.5, 0.4]; p.armR = [-0.5, -0.4]; }
    else if (tt < T.cry) { p.eyes = 1.1; p.brow = 1; p.headPitch = 0.45; }
    else if (tt < T.said) { p.tear = 0.4 + 0.6 * ((tt * 0.7) % 1); p.eyes = 0.5; p.mouth = 0.35 + 0.35 * Math.abs(Math.sin(tt * 8)); p.lean = 0.4; p.headPitch = 0.4 + 0.08 * Math.sin(tt * 3);
      p.armL = [-1.2, 0.5]; p.armR = [-1.2, -0.5]; p.elbowL = -0.8; p.elbowR = -0.8; }
    else if (tt < T.pat) { p.tear = 0.8; p.eyes = 0.8; p.brow = 1; p.headPitch = 0.4; }
    else if (tt < T.take) { // pats his chest, then says it
      p.tear = 0.7; p.eyes = 0.75; p.headPitch = 0.3; const pat = Math.abs(Math.sin(tt * 7));
      p.armR = [0.5 + 0.12 * pat, 0.1]; p.elbowR = -2.35 + 0.3 * pat;
      if (tt >= T.told) p.mouth = 0.3 + 0.3 * Math.abs(Math.sin(tt * 8));
      if (tt >= T.chest) { p.armL = [0.5, -0.1]; p.elbowL = -2.35; }
    }
    else if (tt < T.tears) { p.tear = 0.8; p.eyes = 0.5; p.armL = [-1.2, -0.9]; p.armR = [-1.2, 0.9]; p.elbowL = -0.2; p.elbowR = -0.2; p.headPitch = 0.2; p.mouth = 0.4; p.lean = 0.25; }   // "ले ले": arms open
    else if (tt < T.giveBack) { p.tear = 0.9; p.eyes = 0.6; p.brow = 1; p.headPitch = 0.4; }
    else { p.tear = 1; p.eyes = 0.4; p.lean = 0.6; p.armR = [-1.4, -0.05]; p.elbowR = -0.1; p.headPitch = 0.55; p.brow = 1; }   // reaches out to his friend's snout
    return sit(MROCK, Math.PI);
  }
  // sunset: on his back, not laughing; then beside the grave
  if (t < 104.6) { p.lean = 0.12; p.eyes = 0.55; p.brow = 0.9; p.headPitch = 0.15; p.armL = [-0.9, 0.35]; p.armR = [-0.9, -0.35]; p.elbowL = -0.5; p.elbowR = -0.5; return { pos: onBack(c), yaw: c.yaw, pitch: 0, p, show: true }; }
  const k = seg(t, 104.6, 105.6);
  const pos = lerp3(onBack(c), MGRAVE, k);
  p.brow = 1; p.eyes = 0.45; p.headPitch = 0.35; p.tear = t > T.moral ? 0.8 : 0;
  if (t >= T.slept && t < T.moral) { const q = clamp((t - T.slept) / 1.2); p.lean = 0.5 * Math.sin(q * Math.PI); p.armR = [-1.3, -0.2]; p.armL = [-1.3, 0.2]; p.elbowL = -0.3; p.elbowR = -0.3; p.fruit = q < 0.5; }
  return { pos: add(pos, [0, 0.25 * Math.sin(k * Math.PI), 0]), yaw: lerp(Math.PI, yawTo(MGRAVE, GRAVE), k), pitch: 0, p, show: true };
}

// ------------------------------------------------------------------ the turtle
function turtleAt(t: number, mode: Mode): { show: boolean; yaw: number; p: TPose } {
  const p = tRest();
  const show = mode === "day" && t >= T.day3 && t < T.down;
  p.headYaw = 0; p.neck = 0.8; p.eyes = 0.6;
  if (t >= T.notCome && t < T.drop) { p.mouth = Math.abs(Math.sin(t * 6)) * 0.8; p.eyes = 0.45; }
  return { show, yaw: yawTo(TSTONE, [MSEAT[0], 0, MSEAT[2] + 0.3]), p };
}
const turtleHead = (): V => { const y = yawTo(TSTONE, [MSEAT[0], 0, MSEAT[2] + 0.3]); return add(add(TSTONE, [0, 0.1, 0]), rotY([0, 0.12 * TS, 0.3 * TS], y)); };

// ------------------------------------------------------------------ water
const waveBump = () => canvasTex("riverbump", 512, (x, n, r) => {
  const img = x.createImageData(n, n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const u = (i / n) * Math.PI * 2, v = (j / n) * Math.PI * 2;
    const h = 0.5 + 0.18 * Math.sin(u * 3 + Math.sin(v * 2) * 1.5) + 0.14 * Math.sin(v * 5 + u * 2) + 0.08 * Math.sin(u * 11 - v * 7) + 0.05 * (r() - 0.5);
    const c = Math.max(0, Math.min(255, h * 255)); const o = (j * n + i) * 4; img.data[o] = img.data[o + 1] = img.data[o + 2] = c; img.data[o + 3] = 255;
  }
  x.putImageData(img, 0, 0);
}, [60, 16], false);

// ripples: [start time, x, z, strength]
function ripplesAt(t: number, mode: Mode, c: CAct): [number, number, number][] {
  const out: [number, number, number][] = [];
  const ring = (t0: number, x: number, z: number, life = 2.4) => { const a = t - t0; if (a >= 0 && a < life) out.push([x, z, a / life]); };
  if (mode === "day") { for (let k = 0; k < 3; k++) ring(36.95 + k * 0.35, SPLASH[0], SPLASH[2]); }
  if (mode === "eve") { for (let k = 0; k < 5; k++) ring(63.9 + k * 0.45, CTALK[0], CTALK[2] + 0.7); }
  if (c.show && (mode === "sepia" || mode === "night" || mode === "sunset" || mode === "memory")) {
    const head = add(c.pos, rotY([0, 0, 1.2 * CS], c.yaw));
    for (let k = 0; k < 4; k++) { const t0 = Math.floor(t * 2 - k) / 2; ring(t0, head[0], head[2], 2.0); }
  }
  return out;
}

// soft contact shadow (no shadow maps)
let SHADOW_TEX: THREE.Texture | null = null;
const shadowTex = () => { if (SHADOW_TEX) return SHADOW_TEX; const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d")!; const g = x.createRadialGradient(64, 64, 4, 64, 64, 62); g.addColorStop(0, "rgba(0,0,0,0.55)"); g.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = g; x.fillRect(0, 0, 128, 128); SHADOW_TEX = new THREE.CanvasTexture(c); return SHADOW_TEX; };
const Blob: React.FC<{ at: V; sx: number; sz: number; yaw?: number; o?: number }> = ({ at, sx, sz, yaw = 0, o = 1 }) => (
  <mesh position={[at[0], at[1] + 0.006, at[2]]} rotation={[-Math.PI / 2, 0, yaw]} scale={[sx, sz, 1]} renderOrder={1}><planeGeometry args={[1, 1]} /><meshBasicMaterial map={shadowTex()} transparent opacity={o} depthWrite={false} /></mesh>
);

const World: React.FC<{ t: number; mode: Mode; c: CAct }> = ({ t, mode, c }) => {
  const { gl, scene } = useThree();
  gl.shadowMap.enabled = false;
  const preset = presetAt(t, mode);
  const night = mode === "night";
  const uni = useMemo(() => ({ uTime: { value: 0 } }), []);
  uni.uTime.value = t;
  const water = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ color: "#1e3a34", roughness: 0.12, metalness: 0.3, bumpMap: waveBump(), bumpScale: 0.5 });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = uni.uTime;
      sh.vertexShader = "uniform float uTime;\n" + sh.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
        float wx = position.x; float wz = -position.y;
        transformed.z += 0.018 * sin(0.9 * wx + 0.9 * uTime) + 0.012 * sin(1.3 * wz - 0.7 * uTime + 1.3);`);
    };
    return m;
  }, [uni]);
  const bm = water.bumpMap; if (bm) bm.offset.set(t * 0.006, t * 0.002);
  const ground = useMemo(() => new THREE.MeshStandardMaterial({ map: dirtTex(40, "#7a6c46"), roughness: 1, color: "#ffffff" }), []);
  const mud = useMemo(() => new THREE.MeshStandardMaterial({ map: dirtTex(60, "#5a4e34"), roughness: 0.8, color: "#ffffff" }), []);
  const bark = useMemo(() => new THREE.MeshStandardMaterial({ map: barkTex(1, 3), roughness: 0.95, color: "#ffffff" }), []);
  const rockM = useMemo(() => new THREE.MeshStandardMaterial({ map: mudTex(2, "#8a8478"), roughness: 0.9, color: "#ffffff" }), []);
  const nightSky = useMemo(() => nightSkyMat(), []);
  const leaves = useLeaves([{ c: [1.95, 3.75, 0.55], r: 1.45, n: 560 }, { c: [0.75, 3.95, -0.75], r: 0.72, n: 200 }, { c: [2.7, 3.2, 1.3], r: 1.0, n: 260 }, { c: [-4.5, 3.4, 3.0], r: 1.6, n: 300 }], 71, 0.22);
  const farLeaves = useLeaves([{ c: [-5.5, 4.2, -13], r: 2.2, n: 260 }, { c: [2.8, 4.8, -14.5], r: 2.6, n: 300 }, { c: [9.5, 4.0, -12.5], r: 2.1, n: 240 }, { c: [-12, 4.4, -14], r: 2.4, n: 240 }, { c: [-2.2, 3.4, -11.6], r: 1.4, n: 160 }], 72, 0.5);
  const grass = useGrass(1300, 31, (r) => { const x = -8 + r() * 16, z = 0.1 + r() * 7; if (Math.hypot(x - ROCK[0], z - ROCK[2]) < 0.6) return null; return [x, z]; }, 0.3, "#7a9040");
  const farGrass = useGrass(700, 32, (r) => { const x = -9 + r() * 18, z = -9.2 - r() * 5; if (Math.hypot(x - GRAVE[0], z - GRAVE[2]) < 0.7) return null; return [x, z]; }, 0.32, "#86983e");
  const fruits = useMemo(() => {
    const r = rng(9); const n = 170; const im = new THREE.InstancedMesh(new THREE.SphereGeometry(0.028, 8, 6), new THREE.MeshStandardMaterial({ color: "#2e1030", roughness: 0.25 }), n); const o = new THREE.Object3D();
    const blobs: [V, number, number][] = [[[1.95, 3.75, 0.55], 1.3, 110], [[0.75, 3.95, -0.75], 0.68, 40], [[0.52, 2.98, -0.62], 0.13, 18]];
    let i = 0; for (const [cc, rad, cnt] of blobs) for (let k = 0; k < cnt; k++) { const u = r() * 2 - 1, th = r() * Math.PI * 2; const d = rad * (0.75 + 0.25 * r());
      o.position.set(cc[0] + Math.sqrt(1 - u * u) * Math.cos(th) * d, cc[1] + u * 0.7 * d - 0.05, cc[2] + Math.sqrt(1 - u * u) * Math.sin(th) * d); o.scale.set(1, 1.25, 1); o.updateMatrix(); im.setMatrixAt(i++, o.matrix); }
    im.instanceMatrix.needsUpdate = true; return im;
  }, []);
  const sway = Math.sin(t * 0.9) * 0.01;
  const pileN = mode === "day" ? (t < T.day3 ? 0 : t < T.turtle ? Math.floor(clamp((t - T.day3) / 3.8) * 7) : 7) : mode === "memory" ? 3 : 0;
  const ripples = ripplesAt(t, mode, c);
  if (night) { scene.environment = null; gl.toneMappingExposure = 1.1; }
  const sd = preset ? sunDir(preset) : new THREE.Vector3(-0.3, 0.45, -0.85).normalize();
  const sunCol = preset === EVE ? "#ffc088" : preset === SUNSET ? "#ff9a66" : preset === NOON ? "#fff6ea" : "#ffeedd";
  const fogCol = night ? "#0c1424" : preset === SUNSET ? "#d89a80" : preset === EVE ? "#d8b498" : "#c8d4d8";
  return (
    <group>
      {preset ? <SkyEnv preset={preset} name={pname(preset)} /> : (
        <>
          <mesh material={nightSky} scale={500}><sphereGeometry args={[1, 32, 16]} /></mesh>
          <mesh position={[-110, 120, -300]}><sphereGeometry args={[7, 24, 16]} /><meshBasicMaterial color="#f4f0de" fog={false} /></mesh>
          <mesh position={[-110, 120, -301]}><sphereGeometry args={[20, 24, 16]} /><meshBasicMaterial color="#6a7aaa" transparent opacity={0.18} fog={false} depthWrite={false} /></mesh>
          <mesh position={[-1.6, WY + 0.012, -14]} rotation={[-Math.PI / 2, 0, -0.12]}><planeGeometry args={[1.6, 26]} /><meshBasicMaterial color="#b8c4e8" transparent opacity={0.14} depthWrite={false} /></mesh>
        </>
      )}
      <fog attach="fog" args={[fogCol, night ? 12 : 18, night ? 60 : 110]} />
      <ambientLight intensity={night ? 1.5 : 0.3} color={night ? "#5a6a9a" : "#ffffff"} />
      <hemisphereLight args={[night ? "#5a6a9a" : preset === SUNSET ? "#f0b0a0" : "#c8d8f0", night ? "#0a1018" : "#4a4a30", night ? 0.6 : 0.7]} />
      <directionalLight position={[sd.x * 20, Math.max(3, sd.y * 20), sd.z * 20]} intensity={night ? 2.8 : preset === SUNSET ? 2.0 : preset === EVE ? 2.4 : 2.8} color={night ? "#a8bce8" : sunCol} />
      {/* fill from the camera side so faces never go black */}
      <directionalLight position={[2, 4, -12]} intensity={night ? 1.0 : 0.8} color={night ? "#8090c0" : "#fff0e0"} />
      {/* banks and water */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 29.6]} material={ground}><planeGeometry args={[160, 60]} /></mesh>
      <mesh rotation={[-Math.PI / 2 + 0.45, 0, 0]} position={[0, -0.24, -0.85]} material={mud}><planeGeometry args={[160, 1.1]} /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -39.5]} material={ground}><planeGeometry args={[160, 61]} /></mesh>
      <mesh rotation={[-Math.PI / 2 - 0.45, 0, 0]} position={[0, -0.24, -8.55]} material={mud}><planeGeometry args={[160, 1.1]} /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, WY, -4.7]} material={water}><planeGeometry args={[160, 9.6, 220, 40]} /></mesh>
      <primitive object={grass} /><primitive object={farGrass} />
      {/* lily pads */}
      {Array.from({ length: 14 }, (_, k) => { const r = rng(300 + k); const x = -6 + r() * 12, z = r() < 0.5 ? -0.9 - r() * 0.8 : -7.6 - r() * 0.9; if (Math.abs(x - CTALK[0]) < 1.0 && z > -2) return null;
        return <mesh key={"lp" + k} position={[x, WY + 0.01, z]} rotation={[-Math.PI / 2, 0, r() * 6]}><circleGeometry args={[0.1 + r() * 0.08, 14, 0.3, Math.PI * 1.8]} /><meshStandardMaterial color="#3e6a2a" roughness={0.6} /></mesh>; })}
      {/* reeds */}
      {Array.from({ length: 40 }, (_, k) => { const r = rng(400 + k); const x = -8 + r() * 16, z = r() < 0.5 ? -0.45 + r() * 0.2 : -9.0 - r() * 0.3; if (Math.abs(x - ROCK[0]) < 0.8 || Math.abs(x - GRAVE[0]) < 0.9 || Math.abs(x - 0.9) < 0.6) return null;
        return <group key={"rd" + k} position={[x, -0.05, z]} rotation={[0.08 * Math.sin(t * 1.3 + k), r() * 6, 0.08 * Math.cos(t * 1.1 + k)]}>
          {[0, 1, 2].map((j) => <mesh key={j} position={[(j - 1) * 0.04, 0.35, 0]} rotation={[0, 0, (j - 1) * 0.15]}><coneGeometry args={[0.012, 0.75 + j * 0.1, 4]} /><meshStandardMaterial color="#6a8238" roughness={0.9} /></mesh>)}
        </group>; })}
      {/* the jamun tree */}
      <Branch a={[1.78, -0.1, 0.78]} b={[1.72, 2.2, 0.62]} r0={0.24} r1={0.17} m={bark} />
      <Branch a={BR_A} b={BR_B} r0={0.11} r1={0.05} m={bark} />
      <Branch a={[1.72, 2.1, 0.62]} b={[1.95, 3.4, 0.55]} r0={0.15} r1={0.07} m={bark} />
      <Branch a={[1.72, 2.0, 0.62]} b={[2.6, 2.9, 1.3]} r0={0.1} r1={0.05} m={bark} />
      <Branch a={lerp3(BR_A, BR_B, 0.55)} b={[0.75, 3.6, -0.75]} r0={0.05} r1={0.025} m={bark} />
      {[0, 1, 2, 3].map((k) => <mesh key={"root" + k} position={[1.78 + Math.cos(k * 1.6) * 0.25, 0.08, 0.78 + Math.sin(k * 1.6) * 0.25]} rotation={[Math.sin(k * 1.6) * 0.9, 0, -Math.cos(k * 1.6) * 0.9]} material={bark}><coneGeometry args={[0.09, 0.5, 6]} /></mesh>)}
      <group rotation={[sway, 0, sway]}><primitive object={leaves} /><primitive object={fruits} /></group>
      <primitive object={farLeaves} />
      {[[-5.5, -13], [2.8, -14.5], [9.5, -12.5], [-12, -14], [-2.2, -11.6], [-4.5, 3.0]].map(([x, z], k) => <mesh key={"tr" + k} position={[x, 1.6, z]} material={bark}><cylinderGeometry args={[0.2, 0.32, 3.6, 10]} /></mesh>)}
      {[[-60, -90, 30], [10, -110, 42], [70, -85, 30], [-90, 20, 36], [90, 30, 34]].map(([x, z, r], k) => <mesh key={"hill" + k} position={[x, -r * 0.72, z]} scale={[r * 1.6, r, r]} material={plainMat("#5a6e40", 1)}><sphereGeometry args={[1, 24, 12]} /></mesh>)}
      {/* the jamuns he keeps aside, on a big leaf */}
      <mesh position={PILE} rotation={[-Math.PI / 2 + 0.1, 0, 0.6]} scale={[0.09, 0.16, 1]}><circleGeometry args={[1, 16]} /><meshStandardMaterial color="#4a7a2c" roughness={0.7} side={THREE.DoubleSide} /></mesh>
      {Array.from({ length: pileN }, (_, k) => <mesh key={"pl" + k} position={add(PILE, [Math.cos(k * 2.4) * 0.035 * (k > 0 ? 1 : 0), 0.025 + (k > 4 ? 0.03 : 0), Math.sin(k * 2.4) * 0.05 * (k > 0 ? 1 : 0)])} scale={[0.024, 0.03, 0.024]}><sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color="#2e1030" roughness={0.22} /></mesh>)}
      {/* rocks */}
      <mesh position={add(ROCK, [0, 0.03, 0])} scale={[0.42, 0.2, 0.36]} material={rockM}><dodecahedronGeometry args={[1, 1]} /></mesh>
      <mesh position={add(TSTONE, [0, 0.0, 0])} scale={[0.3, 0.1, 0.26]} material={rockM}><dodecahedronGeometry args={[1, 1]} /></mesh>
      {/* the far bank: where she sleeps */}
      <mesh position={GRAVE} scale={[0.5, 0.2, 0.34]}><sphereGeometry args={[1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#9a8058" roughness={1} /></mesh>
      {Array.from({ length: 16 }, (_, k) => { const a = (k / 16) * Math.PI * 2; return <mesh key={"fl" + k} position={add(GRAVE, [Math.cos(a) * 0.38, 0.06 + 0.04 * (k % 2), Math.sin(a) * 0.26])} scale={0.04}><sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial color={k % 3 === 0 ? "#f4f0e0" : k % 3 === 1 ? "#f0a020" : "#e87018"} roughness={0.8} /></mesh>; })}
      {mode === "sunset" && t > T.slept + 0.6 ? Array.from({ length: 5 }, (_, k) => <mesh key={"gj" + k} position={add(GRAVE, [(k - 2) * 0.06, 0.205, 0.02 * (k % 2)])} scale={[0.024, 0.03, 0.024]}><sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color="#2e1030" roughness={0.22} /></mesh>) : null}
      {/* ripples */}
      {ripples.map(([x, z, a], k) => <mesh key={"rp" + k} position={[x, WY + 0.02, z]} rotation={[-Math.PI / 2, 0, 0]} scale={0.12 + a * 1.1}><ringGeometry args={[0.92, 1, 40]} /><meshBasicMaterial color={night ? "#a8b8d8" : "#e8f0f0"} transparent opacity={0.45 * (1 - a)} depthWrite={false} /></mesh>)}
    </group>
  );
};

// ------------------------------------------------------------------ camera
type Cam = { pos: V; target: V; fov: number; roll?: number };
const headOf = (m: MAct): V => add(m.pos, rotY([0, (0.07 + 0.3 * Math.cos(m.p.lean)) * MS, (0.3 * Math.sin(m.p.lean)) * MS], m.yaw));
const chestOf = (m: MAct): V => add(m.pos, rotY([0, 0.2 * MS, 0.06 * MS], m.yaw));
const crocEye = (c: CAct): V => add(c.pos, rotY([0, 0.45 * CS, 1.1 * CS], c.yaw));
const crocSnout = (c: CAct): V => add(c.pos, rotY([0, 0.25 * CS, 1.5 * CS], c.yaw));
function camAt(t: number, mode: Mode, m: MAct, c: CAct): Cam {
  const mh = headOf(m), ce = crocEye(c);
  const crocClose = (side: number, d = 1.0, up = 0.22): Cam => ({ pos: add(ce, rotY([side * 1.4 * d, (0.4 + up) * d, 1.3 * d], c.yaw)), target: add(ce, rotY([0, -0.06, 0.12], c.yaw)), fov: 30 });
  const front = (d: number, side: number, up: number): V => add(mh, rotY([side, up, d], m.yaw));
  if (mode === "hook") {
    if (t < T.hook2) return { pos: front(1.5, 0.2, -0.02), target: add(mh, [0, -0.08, 0]), fov: 34 };
    if (t < T.hookLe) { const k = seg(t, T.hook2, T.hookLe); return { pos: lerp3(front(1.9, -0.45, -0.15), front(1.5, -0.35, -0.12), k), target: lerp3(chestOf(m), add(mh, [0, -0.12, 0]), k), fov: 36 }; }
    return crocClose(1, 0.9);
  }
  if (mode === "sepia") {
    if (t < T.sepia2) return { pos: [-3.0, 1.5, -4.4], target: [0.4, 1.35, -1.7], fov: 52 };
    return { pos: front(1.6, 0.3, -0.05), target: add(mh, [0, -0.05, 0]), fov: 36, roll: t >= T.dekha ? 0.12 : 0 };
  }
  if (mode === "memory") return { pos: [3.5, 1.4, -3.9], target: [0.7, 1.35, -1.7], fov: 56 };
  if (mode === "night") {
    const nt = nightTime(t);
    if (t >= T.saved) return { pos: [0.4, 7.0, -3.2], target: [0, 0, -4.4], fov: 40 };
    if (nt < T.voice) return { pos: [3.0, 1.1, -3.0], target: add(c.pos, [0, 0.35, 0]), fov: 42 };
    if (nt < T.turnBack) return crocClose(1, 1.0, 0.15);
    if (nt < T.bigThing) return { pos: [0.4, 6.5, -2.9], target: [0, 0, -4.4], fov: 42 };
    if (nt < T.could) return { pos: [-2.6, 0.5, -3.4], target: add(c.pos, [0, 0.35, 0.3]), fov: 34 };
    if (nt < T.jaw) return { pos: add(crocSnout(c), [1.0, 0.18, 0.1]), target: add(c.pos, [0, 0.4, 0.2]), fov: 38, roll: -0.1 };
    return crocClose(-1, 0.8, 0.12);
  }
  if (mode === "day") {
    if (t < T.wait) { const k = seg(t, T.morning, T.wait); return { pos: lerp3(front(2.1, 0.35, 0.1), front(1.6, 0.25, 0.05), k), target: add(mh, [0, -0.06, 0]), fov: 34 }; }
    if (t < T.calm) return { pos: [-2.4, 1.2, -4.6], target: [0.9, 1.9, -0.5], fov: 50 };
    if (t < T.noCroc) return { pos: [2.4, 0.18, -1.6], target: [-3, -0.05, -5.5], fov: 50 };
    if (t < T.day2) return { pos: front(1.3, -0.25, -0.6), target: mh, fov: 38 };
    if (t < T.day3) return { pos: [3.2, 3.8, -3.6], target: [1.0, 2.2, -0.6], fov: 46 };
    if (t < T.turtle) return { pos: front(1.8, 0.5, 0.15), target: add(mh, [0.05, 0.0, 0]), fov: 38 };
    if (t < T.notCome) return { pos: [-2.7, 0.8, -3.3], target: [-0.45, 1.25, -0.5], fov: 52 };
    const th = turtleHead();
    if (t < T.wife) return { pos: add(th, rotY([0.3, 0.1, 1.2], yawTo(TSTONE, [MSEAT[0], 0, MSEAT[2] + 0.3]))), target: add(th, [0, -0.04, 0]), fov: 34 };
    if (t < T.drop) return { pos: front(1.4, 0.1, -0.05), target: add(mh, [0, -0.04, 0]), fov: 34 };
    if (t < T.fall) return { pos: front(1.1, 0.2, -0.35), target: chestOf(m), fov: 34 };
    if (t < T.night) { const k = seg(t, T.fall, 37.0); return { pos: [SPLASH[0] + 0.9, 0.25, SPLASH[2] - 1.0], target: [SPLASH[0], lerp(1.6, 0.0, k), SPLASH[2]], fov: 44 }; }
    if (t < T.clever) { const k = seg(t, T.realise, T.clever); return { pos: lerp3(front(1.8, 0.0, 0.0), front(1.3, 0.0, 0.0), k), target: add(mh, [0, -0.04, 0]), fov: 32 }; }
    if (t < T.down) return { pos: front(1.1, 0.1, 0.0), target: mh, fov: 32 };
    if (t < T.run) return { pos: [3.4, 1.4, -1.6], target: add(m.pos, [0, 0.3, 0]), fov: 40 };
    if (t < T.shout) return { pos: add(m.pos, [-0.3, 0.9, -3.3]), target: add(m.pos, [0, 0.3, 0]), fov: 40 };
    return { pos: add(MROCK, [0.15, 0.25, -1.4]), target: add(mh, [0, -0.05, 0]), fov: 40 };
  }
  if (mode === "eve") {
    if (t < T.red) return { pos: [1.5, 0.7, -1.5], target: [-0.6, 0.15, -1.3], fov: 42 };
    if (t < T.cry) { const k = seg(t, T.red, T.cry); return crocClose(1, lerp(1.1, 0.8, k), 0.18); }
    if (t < T.kill) return { pos: front(1.5, 0.15, -0.05), target: add(mh, [0, -0.06, 0]), fov: 34 };
    if (t < T.said) return { pos: [-0.15, 0.75, -3.6], target: [-0.6, 0.35, -0.6], fov: 34 };
    if (t < T.pat) return crocClose(-1, 1.0, 0.2);
    if (t < T.told) return { pos: front(1.6, 0.7, -0.15), target: chestOf(m), fov: 38 };
    if (t < T.chest) return { pos: front(1.5, 0.15, -0.05), target: add(mh, [0, -0.06, 0]), fov: 34 };
    if (t < T.take) return { pos: front(1.6, -0.3, -0.22), target: add(chestOf(m), [0, 0.08, 0]), fov: 36 };
    if (t < T.tears) return { pos: [1.4, 0.75, -1.2], target: [-0.6, 0.35, -1.0], fov: 42 };
    if (t < T.notBack) return crocClose(1, 0.75, 0.14);
    if (t < T.giveBack) return crocClose(-1, 1.1, 0.25);
    return { pos: [0.9, 0.55, -1.0], target: [-0.6, 0.3, -0.85], fov: 40 };
  }
  // sunset
  if (t < T.notLaugh) return { pos: [1.8, 1.4, 0.4], target: add(c.pos, [0, 0.3, -0.8]), fov: 42 };
  if (t < T.went) return { pos: add(mh, rotY([0.4, 0.05, 1.6], m.yaw)), target: add(mh, [0, -0.1, 0]), fov: 36 };
  if (t < T.slept) return { pos: [2.6, 1.0, -6.6], target: [0, 0.3, -9.0], fov: 44 };
  if (t < T.moral) return { pos: add(GRAVE, [0.9, 0.5, 0.9]), target: add(GRAVE, [0.15, 0.15, 0]), fov: 38 };
  if (t < T.dekha) { const k = seg(t, T.moral, T.dekha); return { pos: lerp3([1.0, 0.55, -7.1], [0.8, 0.5, -7.5], k), target: [0.15, 0.3, -9.6], fov: 36 }; }
  const k = seg(t, T.think, END); return { pos: lerp3([1.0, 0.7, -6.9], [2.6, 4.6, -2.6], k), target: [0.1, 0.3, -9.5], fov: 42 };
}
const CameraRig: React.FC<{ cam: Cam }> = ({ cam }) => {
  const { camera } = useThree(); const c = camera as THREE.PerspectiveCamera;
  c.position.set(...cam.pos); c.fov = cam.fov; c.near = 0.01; c.far = 2000; c.up.set(Math.sin(cam.roll ?? 0), Math.cos(cam.roll ?? 0), 0); c.lookAt(new THREE.Vector3(...cam.target)); c.updateProjectionMatrix();
  return null;
};

const Scene: React.FC<{ t: number }> = ({ t }) => {
  const mode = modeAt(t);
  const c = crocAt(t, mode); const m = monkeyAt(t, mode, c); const tu = turtleAt(t, mode); const cam = camAt(t, mode, m, c);
  // the jamun that slips: falls from his hands into the river
  const fk = mode === "day" && t >= T.fall && t < 37.0 ? clamp((t - T.fall) / 0.55) : -1;
  const ch = chestOf(m);
  // the memory toss: a jamun arcs from his hand into the open jaws
  const tk = mode === "memory" ? ((t - T.rule) * 1.3) % 1 : -1;
  const heartK = (mode === "eve" && t >= T.chest && t < T.tears) ? seg(t, T.chest, T.chest + 0.6) : mode === "hook" && t >= T.hook2 && t < T.hookLe ? seg(t, T.hook2, T.hook2 + 0.6) : 0;
  return (
    <>
      <CameraRig cam={cam} />
      <World t={t} mode={mode} c={c} />
      {c.show ? <group position={c.pos} rotation={[0, c.yaw, 0]} scale={CS}><Croc p={c.p} /></group> : null}
      {m.show ? <group position={m.pos} rotation={[0, m.yaw, 0]}><group rotation={[m.pitch, 0, 0]} scale={MS}><Monkey look={RHESUS} p={m.p} /></group></group> : null}
      {m.show && m.pos[1] < 0.3 && mode !== "night" && !(mode === "sunset" && t < 104.6) ? <Blob at={[m.pos[0], m.pos[1] > 0.1 ? 0.21 : 0, m.pos[2]]} sx={0.45} sz={0.45} o={0.7} /> : null}
      {tu.show ? <group position={add(TSTONE, [0, 0.09, 0])} rotation={[0, tu.yaw, 0]} scale={TS}><Turtle p={tu.p} /></group> : null}
      {fk >= 0 ? <mesh position={[lerp(ch[0], SPLASH[0], fk), lerp(ch[1], WY, fk * fk), lerp(ch[2], SPLASH[2], fk)]} scale={[0.026, 0.032, 0.026]}><sphereGeometry args={[1, 12, 8]} /><meshStandardMaterial color="#2e1030" roughness={0.22} /></mesh> : null}
      {mode === "day" && t >= 36.9 && t < 37.6 ? Array.from({ length: 10 }, (_, k) => { const a = clamp((t - 36.95) / 0.5); const th = k * 0.63; return <mesh key={"sp" + k} position={[SPLASH[0] + Math.cos(th) * 0.08 * a * 2, WY + Math.sin(a * Math.PI) * 0.18 * (0.7 + (k % 3) * 0.2), SPLASH[2] + Math.sin(th) * 0.08 * a * 2]} scale={0.012 * (1 - a * 0.5)}><sphereGeometry args={[1, 6, 4]} /><meshBasicMaterial color="#e8f4f8" transparent opacity={0.8 * (1 - a)} /></mesh>; }) : null}
      {tk >= 0 && tk > 0.45 ? (() => { const u = (tk - 0.45) / 0.55; const a = add(MSEAT, [0, 0.55, -0.1]); const b = add(crocSnout(c), [0, 0.15, -0.35]); return <mesh position={[lerp(a[0], b[0], u), lerp(a[1], b[1], u) + Math.sin(u * Math.PI) * 0.5, lerp(a[2], b[2], u)]} scale={[0.026, 0.032, 0.026]}><sphereGeometry args={[1, 12, 8]} /><meshStandardMaterial color="#2e1030" roughness={0.22} /></mesh>; })() : null}
      {heartK > 0 ? <group position={add(ch, rotY([0, 0.05 + 0.02 * Math.sin(t * 4), 0.17], m.yaw))} rotation={[0, m.yaw, 0]} scale={0.1 * heartK * (1 + 0.08 * Math.sin(t * 7))}><Heart glow={0.5 + 0.5 * Math.abs(Math.sin(t * 3.5))} /></group> : null}
    </>
  );
};

// ------------------------------------------------------------------ overlays
const CUTS = [T.hook2, T.hookLe, T.sepia2, T.wait, T.calm, T.noCroc, T.day2, T.day3, T.turtle, T.notCome, T.wife, T.drop, T.fall, T.voice, T.turnBack, T.bigThing, T.could, T.jaw,
  T.clever, T.run, T.shout, T.red, T.cry, T.kill, T.said, T.pat, T.told, T.chest, T.take, T.tears, T.notBack, T.giveBack, T.notLaugh, T.went, T.slept, T.moral];
export const Bandar3D: React.FC = () => {
  const frame = useCurrentFrame(); const t = frame / FPS; const mode = modeAt(t);
  const sub = SUBS.find(([a, b]) => t >= a && t < b);
  const old = mode === "sepia";
  const flick = old ? 0.94 + 0.06 * Math.sin(frame * 2.7) * Math.sin(frame * 1.3) : 1;
  const filter = old ? `sepia(0.6) saturate(0.7) contrast(1.12) brightness(${flick})` : mode === "night" ? "saturate(0.85) contrast(1.06)" : mode === "memory" ? "sepia(0.25) saturate(1.25) brightness(1.06) contrast(0.96)" : "saturate(1.06) contrast(1.05)";
  let dip = 0; for (const c of CUTS) dip = Math.max(dip, 1 - Math.abs(t - c) / 0.08);
  // white flash into/out of memories, dip to black into the night and for the "hours later"
  const whiteFlash = Math.max(0, 1 - Math.abs(t - T.sepia) / 0.12, 1 - Math.abs(t - T.morning) / 0.15, 1 - Math.abs(t - T.rule) / 0.12, 1 - Math.abs(t - T.turtle) / 0.12, 1 - Math.abs(t - T.saved) / 0.12, 1 - Math.abs(t - T.down) / 0.12, 1 - Math.abs(t - T.dekha) / 0.12, 1 - Math.abs(t - T.think) / 0.12);
  const blackDip = Math.max(0, 1 - Math.abs(t - T.night) / 0.3, 1 - Math.abs(t - T.realise) / 0.3, 1 - Math.abs(t - T.hours) / 0.35, 1 - Math.abs(t - T.day2) / 0.2, 1 - Math.abs(t - T.day3) / 0.2, 1 - Math.abs(t - T.ride) / 0.3);
  const fade = Math.min(clamp(t / 0.4), clamp((END - t) / 1.6));
  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <AbsoluteFill style={{ filter, transform: old ? `translate(${(Math.sin(frame * 7.1) * 2) | 0}px, ${(Math.sin(frame * 3.3) * 2) | 0}px)` : "none" }}>
        <ThreeCanvas width={1080} height={1920} camera={{ fov: 40, position: [0, 2, 6] }}><Scene t={t} /></ThreeCanvas>
      </AbsoluteFill>
      {old ? <><AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(0,0,0,0) 40%, rgba(30,18,8,0.7) 100%)" }} />{Array.from({ length: 3 }, (_, k) => { const r = rng(frame * 7 + k); return r() < 0.5 ? <div key={k} style={{ position: "absolute", left: r() * 1080, top: 0, width: 2, height: 1920, background: "rgba(40,30,20,0.35)" }} /> : null; })}</> : null}
      {mode === "night" ? <AbsoluteFill style={{ background: "rgba(20,40,90,0.16)", mixBlendMode: "multiply" }} /> : null}
      {mode === "memory" ? <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(255,220,160,0.12) 30%, rgba(120,70,20,0.45) 100%)" }} /> : null}
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(0,0,0,0) 58%, rgba(0,0,0,0.4) 100%)" }} />
      {sub ? <div style={{ position: "absolute", top: 1300, left: 60, right: 60, textAlign: "center", fontFamily: "'Noto Serif Devanagari', serif", fontWeight: 700, fontSize: 54, lineHeight: 1.4, color: "#faf6ee", WebkitTextStroke: "3px #0c0e18", paintOrder: "stroke fill", textShadow: "0 4px 14px rgba(0,0,0,0.75)" }}>{sub[2]}</div> : null}
      <AbsoluteFill style={{ backgroundColor: "#fff", opacity: whiteFlash * 0.85 }} />
      <AbsoluteFill style={{ backgroundColor: "#000", opacity: Math.max(1 - fade, dip * 0.35, blackDip) }} />
    </AbsoluteFill>
  );
};
