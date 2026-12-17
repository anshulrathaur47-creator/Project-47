import * as THREE from "three";
import { useMemo } from "react";
import { ThreeCanvas } from "@remotion/three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { Monkey, MLook, MPose, mRest, seg, lerp, clamp, canvasTex, dirtTex, mudTex, strawTex, woodTex, plainMat, useGrass, useLeaves } from "./Real";
import { Blob, Cam, CameraRig, Grade, OutdoorLight, Overlay, Sub, V, add, gradeFilter, layerTransform, lerp3, rotY, yawTo, Tree } from "./Stage";
import { Heart } from "./Croc";
import { Bear, bRest } from "./Bear";
import { Fox, fRest, Crane, kRest } from "./FoxCrane";
import { Elephant, eRest } from "./ElephantAnt";
import { Rabbit, RPose, rRest, Tortoise, KPose2, tRest, KACHHUA, MAA, Trophy, Bottle, Pouch } from "./Bunny";

// "Khargosh aur Kachhua" — the rabbit lost on purpose. Our own original cartoon designs, 2K 1440x2560.
export const DURATION = 2989;
const FPS = 30;
const END = DURATION / FPS;
const PI = Math.PI;
const RES = 4 / 3;

const SUBS: Sub[] = [
  [0.0, 2.55, "जिस खरगोश को कछुए ने दौड़ में हराया"],
  [2.6, 5.6, "वो सोया इसलिए नहीं था कि थक गया था"],
  [5.65, 7.4, "वो हारा इसलिए था"],
  [7.42, 9.7, "क्योंकि उसने हारना चुना था"],
  [10.2, 11.62, "दौड़ से एक रात पहले"],
  [11.66, 15.2, "उसने कछुए की झोपड़ी के बाहर से आवाज़ सुनी थी"],
  [15.4, 17.7, "कछुए की बूढ़ी माँ खाँस रही थी"],
  [17.72, 20.9, "और कछुआ धीमी आवाज़ में कह रहा था"],
  [21.2, 25.6, "\"माँ, जो कल की दौड़ का इनाम जीत गया, तो आपकी दवा आ जाएगी\""],
  [25.95, 30.5, "खरगोश जानता था कि वो एक छलाँग में पूरा रास्ता पार कर सकता है"],
  [30.75, 34.1, "कछुए को तो वहाँ तक पहुँचने में सुबह से शाम लग जाती"],
  [34.4, 36.8, "उस रात खरगोश को नींद नहीं आई"],
  [37.0, 39.4, "एक तरफ़ उसकी जीत की आदत थी"],
  [39.6, 42.0, "दूसरी तरफ़ एक बूढ़ी माँ की दवा"],
  [42.3, 43.9, "सुबह दौड़ शुरू हुई"],
  [44.15, 46.3, "खरगोश बिजली की तरह भागा"],
  [46.5, 49.9, "और आधे रास्ते में पहुँचकर एक पेड़ के नीचे रुक गया"],
  [50.1, 51.6, "उसने पीछे देखा"],
  [51.75, 54.5, "कछुआ दूर से रेंगता हुआ आ रहा था"],
  [54.7, 59.3, "पसीने में भीगा, काँपते पैरों से, फिर भी रुकने का नाम नहीं ले रहा था"],
  [59.5, 61.4, "खरगोश ने आँखें बंद कर लीं"],
  [61.45, 63.6, "और सोने का नाटक करने लगा"],
  [63.75, 66.6, "कछुआ पास से गुज़रा और एक पल ठिठका"],
  [66.65, 69.4, "उसने खरगोश की काँपती मूँछ देखी"],
  [69.45, 72.9, "पर कुछ नहीं बोला और आगे बढ़ गया"],
  [73.15, 75.4, "शाम को कछुआ जीत गया"],
  [75.55, 77.4, "पूरा जंगल खरगोश पर हँसा"],
  [77.45, 79.45, "\"घमंडी सो गया\""],
  [79.5, 83.45, "खरगोश सिर झुकाए चुपचाप घर लौट गया"],
  [83.6, 86.85, "दूर झोपड़ी से उसे एक आवाज़ सुनाई दी"],
  [86.9, 89.15, "बूढ़ी माँ की हल्की हँसी"],
  [89.25, 92.1, "हर बार हारने वाला कमज़ोर नहीं होता"],
  [92.25, 95.0, "कुछ लोग जान-बूझकर पीछे रह जाते हैं"],
  [95.05, 98.4, "ताकि किसी और की उम्मीद आगे बढ़ सके"],
];

const T = {
  sleep: 2.6, haara: 5.68, chuna: 7.44, open: 8.72, raat: 10.0, suni: 11.68, aawaz: 13.96, maa: 15.46, kaha: 17.74, line: 21.24, inaam: 22.92, rabSad: 23.44, dawa: 24.56,
  jaanta: 25.98, leap: 27.6, slow: 30.78, subah: 32.58, shaam: 33.04, neend: 34.46, jeet: 37.06, dusri: 39.66, race: 42.34, shuru: 43.14, bhaaga: 44.18, aadhe: 46.56,
  peeche: 50.14, door: 51.8, paseena: 54.76, feetEnd: 56.0, phir: 57.26, aankh: 59.54, naatak: 61.5, guzra: 63.78, thitka: 65.66, moonchh: 66.68, bola: 69.48, aage: 71.78,
  win: 73.18, hansa: 75.58, ghamandi: 77.46, ghar: 79.56, jhopdi: 83.66, ots: 85.3, hansi: 86.92, smile: 88.4, moral: 89.3, kuch: 92.28, taaki: 95.06,
};

// ------------------------------------------------------------------ grades, light, sets
const gradeAt = (t: number): Grade => t < T.raat ? "sepia" : t < T.leap ? "night" : t < T.neend ? "memory" : t < T.race ? "night" : t < T.guzra ? "normal" : t < T.aage ? "slowmo" : t < T.moral ? "normal" : "golden";
type SetN = "M" | "N" | "S";
const setAt = (t: number): SetN => t < T.raat ? "M" : t < T.leap ? "N" : t < T.neend ? "M" : t < T.race ? "N" : t < T.ghar ? "M" : "S";
const lightAt = (t: number) => t < T.raat ? "day" : t < T.slow ? "day" : t < T.subah ? "morn" : t < T.shaam ? "noon" : t < T.neend ? "eve" : t < T.win ? "morn" : t < T.ghar ? "eve" : "sunset";

// ------------------------------------------------------------------ places
const NX = 200;
const HUT: V = [NX, 0, -2.0];
const MAAP: V = [NX - 0.3, 0, -2.25];
const KID: V = [NX + 0.42, 0, -2.0];
const DIYA: V = [NX - 0.58, 0, -1.9];
const RE: V = [NX + 0.66, 0, -0.62]; // rabbit eavesdropping beside the door
const BED: V = [NX + 5, 0, 0.35];
const RS: V = [12.0, 0, -0.55]; // rabbit's rest spot under the tree
const TREE: V = [12.9, 0, -2.25];
const FINX = 24.6;
const PATHZ = 1.6; // sunset path in front of the hut

// ------------------------------------------------------------------ helpers
type RAct = { pos: V; yaw: number; p: RPose; show?: boolean };
type KAct = { pos: V; yaw: number; p: KPose2; show?: boolean };
const rHead = (r: RAct): V => {
  const l = r.p.lean + r.p.run * 0.75, hop = r.p.hop + r.p.run * 0.07 * Math.abs(Math.sin(r.p.phase));
  const y = 0.15 + hop + 0.36 * Math.cos(l) - 0.02 * Math.sin(l), z = 0.36 * Math.sin(l) + 0.02 * Math.cos(l);
  const a = (-PI / 2) * r.p.lie; const y2 = y * Math.cos(a) - z * Math.sin(a) + 0.15 * r.p.lie, z2 = y * Math.sin(a) + z * Math.cos(a) - 0.1 * r.p.lie;
  return add(r.pos, rotY([0, y2, z2], r.yaw));
};
const kHead = (k: KAct): V => { const nk = clamp(k.p.neck - k.p.cough * 0.25); const L = 0.1 + 0.1 * nk, na = 1.05 - 0.25 * nk; return add(k.pos, rotY([0, 0.19 + (L + 0.04) * Math.cos(na), 0.3 + (L + 0.04) * Math.sin(na) + 0.03], k.yaw)); };
const C = (pos: V, target: V, fov = 40, roll = 0): Cam => ({ pos, target, fov, roll });
const pulse = (t: number, at: number, w = 0.25) => Math.max(0, 1 - Math.abs(t - at) / w);
const talk = (t: number) => 0.25 + 0.35 * Math.abs(Math.sin(t * 13)) * Math.abs(Math.sin(t * 5.3));

// ------------------------------------------------------------------ rabbit
const sleepBack = (p: RPose) => { p.lie = 1; p.cross = 1; p.armL = [-2.75, -0.35]; p.armR = [-2.75, 0.35]; p.eyes = 0; p.smile = 0.35; p.lean = 0; };
const rabbitAt = (t: number): RAct => {
  const p = rRest(t);
  const blink = (t * 0.41) % 1 < 0.035 ? 0.1 : 1;
  p.eyes = blink;
  if (t < T.raat) { // sepia: "the lazy rabbit napping"
    sleepBack(p);
    if (t > T.open - 0.1) { p.eyeL = clamp(seg(t, T.open - 0.1, T.open + 0.3)); p.brow = 0.6 * seg(t, T.open, T.open + 0.6); p.smile = lerp(0.35, -0.2, seg(t, T.open, T.open + 0.6)); p.lookX = 0.4; }
    return { pos: RS, yaw: 0, p };
  }
  if (t < T.leap) { // night, at the tortoise's hut
    if (t < T.suni) { const k = seg(t, T.raat, T.suni - 0.1); const pos = lerp3([NX - 2.8, 0, 0.35], RE, k); p.run = 0.45 * (1 - seg(t, T.suni - 0.5, T.suni)); p.phase = t * 9; p.lean = 0.3; return { pos, yaw: yawTo([NX - 2.8, 0, 0.35], RE), p }; }
    const yaw = lerp(yawTo([NX - 2.8, 0, 0.35], RE), yawTo(RE, [NX - 0.1, 0, -1.4]), seg(t, T.suni, T.suni + 0.6));
    p.lean = 0.28; p.ears = 1; p.whisk = 0.25; p.headRoll = 0.12 * Math.sin(t * 1.3); p.armL = [-0.6, -0.1]; p.armR = [-0.9, 0.2];
    if (t > T.aawaz) p.headRoll += 0.08 * Math.sin(t * 8) * pulse(t, T.aawaz + 0.4, 0.6);
    if (t > T.maa) { p.brow = 0.5 * seg(t, T.maa, T.maa + 1); p.smile = -0.15; }
    if (t > T.rabSad - 0.3) { p.brow = 0.85; p.ears = 0.6; p.tear = 0.4 * seg(t, T.rabSad, T.rabSad + 0.6); p.smile = -0.35; }
    if (t > T.jaanta) { p.headPitch = -0.25; p.lookX = -0.3; p.ears = 0.8; p.tear = 0.25; }
    return { pos: RE, yaw: lerp(yaw, 0.3, seg(t, T.jaanta - 0.2, T.jaanta + 0.5)), p };
  }
  if (t < T.neend) { // imagination: one leap across the whole track
    const k = seg(t, T.leap + 0.25, T.leap + 2.3);
    const x = lerp(0.2, FINX + 0.6, k), y = 2.6 * Math.sin(PI * clamp((t - T.leap - 0.25) / 2.05));
    p.run = k > 0 && k < 1 ? 0.8 : 0; p.phase = PI * 0.5; p.lean = k > 0 && k < 1 ? 0.6 : 0.25; p.ears = 0.55; p.smile = 1; p.mouth = 0.4; p.armL = [-2.2, -0.3]; p.armR = [-2.2, 0.3];
    return { pos: [x, y, 0.1], yaw: PI / 2, p, show: t < T.slow };
  }
  if (t < T.race) { // sleepless night on his leaf bed
    p.lie = 1; p.lean = 0; p.armL = [-0.8, -0.3]; p.armR = [-0.6, 0.4]; p.eyes = blink; p.brow = 0.7; p.smile = -0.2; p.ears = 0.7;
    p.headYaw = t < T.jeet ? 0.35 * Math.sin(t * 0.9) : t < T.dusri ? lerp(0, 0.55, seg(t, T.jeet, T.jeet + 0.6)) : lerp(0.55, -0.55, seg(t, T.dusri, T.dusri + 0.7));
    p.lookX = p.headYaw > 0 ? 0.5 : -0.5;
    return { pos: BED, yaw: 0, p };
  }
  if (t < T.ghar) { // race day
    if (t < T.bhaaga + 0.1) { p.lean = 0.55; p.ears = 1; p.brow = 0.35; p.smile = 0; p.armL = [-0.2, -0.1]; p.armR = [-0.2, 0.1]; return { pos: [0.3, 0, 0.38], yaw: PI / 2, p }; }
    if (t < T.peeche) {
      let x: number, z: number;
      if (t < 46.8) { const k = seg(t, T.bhaaga + 0.1, 46.8); x = lerp(0.3, 10.0, k); z = 0.38; p.run = 1; p.phase = t * 24; }
      else { const k = seg(t, 46.8, 48.9); x = lerp(10.0, RS[0], k); z = lerp(0.38, RS[2], k); p.run = lerp(0.8, 0, seg(t, 46.8, 48.9)); p.phase = t * 14; }
      p.ears = t < 46.8 ? 0.45 : 0.9; p.smile = 0.4; p.mouth = 0.15;
      return { pos: [x, 0, z], yaw: PI / 2, p };
    }
    if (t < T.naatak) {
      const yaw = lerp(PI / 2, -1.75, seg(t, T.peeche - 0.1, T.peeche + 0.8));
      p.lean = 0.1; p.brow = lerp(0.2, 0.75, seg(t, T.peeche, T.door)); p.ears = 0.8; p.smile = -0.15; p.whisk = 0.2; p.armL = [-0.5, -0.05]; p.armR = [-0.5, 0.05];
      if (t > T.aankh) { p.eyes = lerp(1, 0, seg(t, T.aankh + 0.1, T.aankh + 0.9)); p.tear = 0.3 * seg(t, T.aankh + 0.6, T.naatak); }
      return { pos: RS, yaw, p };
    }
    if (t < T.win) { // pretend nap
      const k = seg(t, T.naatak, T.naatak + 1.3);
      const yaw = lerp(-1.75, 0, seg(t, T.naatak, T.naatak + 0.5));
      p.lie = k; p.cross = k; p.armL = [lerp(-0.5, -2.75, k), -0.35]; p.armR = [lerp(-0.5, -2.75, k), 0.35]; p.eyes = 0; p.lean = 0.1 * (1 - k); p.smile = 0.1;
      p.whisk = t > T.guzra + 0.6 ? 1 : 0.15; p.brow = t > T.guzra ? 0.4 : 0.2;
      return { pos: RS, yaw, p };
    }
    if (t < T.hansa) return { pos: RS, yaw: 0, p: (() => { sleepBack(p); return p; })(), show: false };
    // walks up to the finish, head down
    const k = seg(t, T.hansa - 0.2, T.ghar); p.run = 0.22; p.phase = t * 8; p.headPitch = 0.4; p.ears = 0.15; p.brow = 0.75; p.smile = -0.35; p.lean = 0.2;
    return { pos: [lerp(21.4, 23.0, k), 0, 0.75], yaw: PI / 2 - 0.2, p };
  }
  // sunset: walking home past the hut, hears the laugh, the moral
  if (t < T.jhopdi) { const k = seg(t, T.ghar, T.jhopdi); p.run = 0.2; p.phase = t * 7; p.headPitch = 0.42; p.ears = 0.12; p.brow = 0.8; p.smile = -0.35; p.tear = 0.3; p.lean = 0.2; return { pos: [lerp(NX - 5.0, NX + 0.8, k), 0, PATHZ], yaw: PI / 2, p }; }
  const RP: V = [NX + 0.8, 0, PATHZ];
  const yaw = lerp(PI / 2, yawTo(RP, HUT), seg(t, T.jhopdi + 0.5, T.jhopdi + 1.4));
  p.ears = lerp(0.15, 1, seg(t, T.jhopdi + 0.2, T.jhopdi + 0.8)); p.headPitch = lerp(0.4, -0.05, seg(t, T.jhopdi + 0.2, T.jhopdi + 0.9)); p.brow = 0.6; p.smile = -0.1; p.lean = 0.12;
  if (t > T.smile - 0.2) { p.smile = lerp(-0.1, 0.8, seg(t, T.smile - 0.2, T.smile + 0.4)); p.brow = 0.45; p.tear = 0.5; p.eyes = 0.8 * blink; }
  if (t > T.moral) { p.smile = 0.7; p.tear = 0.35; p.brow = 0.35; p.eyes = 0.75 * blink; p.ears = 0.9; }
  return { pos: RP, yaw, p };
};

// ------------------------------------------------------------------ tortoise + mother
const coughAt = (t: number) => Math.max(0, ...[16.7, 17.08, 17.4, 19.2, 19.5].map((c) => Math.exp(-Math.pow((t - c) / 0.09, 2))));
const tortoiseAt = (t: number): KAct => {
  const p = tRest(t);
  p.eyes = (t * 0.33 + 0.4) % 1 < 0.04 ? 0.1 : 1;
  if (t < T.raat) { const x = 23.5 + 0.55 * t; p.walk = 1; p.phase = t * 7; p.smile = 1; p.mouth = 0.35; p.neck = 0.8; return { pos: [x, 0, 0.05], yaw: PI / 2 + 0.25, p, show: t < T.sleep }; }
  if (t < T.leap) { // inside the hut, by his mother
    p.neck = 0.55; p.brow = 0.5; p.smile = -0.1; p.headPitch = 0.1;
    p.headYaw = -0.45;
    if (t > T.kaha) { p.armR = 0.55 * seg(t, T.kaha, T.kaha + 0.8); }
    if (t > T.line - 0.1 && t < 25.5) { p.mouth = talk(t); p.tear = 0.5; p.smile = 0.15; p.brow = 0.6; p.headYaw = -0.3; }
    return { pos: KID, yaw: -0.35, p };
  }
  if (t < T.neend) { const x = 2.0 + 0.22 * Math.max(0, t - T.slow); p.walk = 1; p.phase = t * 5; p.sweat = 0.5; p.brow = -0.4; p.neck = 0.7; return { pos: [x, 0, 0.05], yaw: PI / 2, p, show: t >= T.slow }; }
  if (t < T.race) return { pos: KID, yaw: 0, p, show: false };
  if (t < T.ghar) {
    if (t < T.win) {
      const v = 0.561; let x: number;
      if (t < T.bhaaga + 0.1) x = 0.3; else if (t < 65.5) x = 0.3 + v * (t - T.bhaaga - 0.1); else if (t < T.aage) x = 0.3 + v * (65.5 - T.bhaaga - 0.1); else x = 0.3 + v * (65.5 - T.bhaaga - 0.1) + v * (t - T.aage);
      const z = lerp(-0.35, 0.18, seg(t, T.bhaaga, 52));
      const moving = t > T.bhaaga + 0.1 && (t < 65.5 || t > T.aage);
      p.walk = moving ? 1 : 0; p.phase = t * 6.2; p.neck = 0.75; p.brow = t > T.bhaaga ? -0.45 : 0.1; p.smile = t < T.bhaaga ? 0.4 : 0;
      if (t > 54.0) { p.sweat = 1; p.tremble = 1; p.mouth = 0.25 + 0.1 * Math.sin(t * 9); }
      if (t > 65.5 && t < T.aage) {
        p.tremble = 0.4; p.mouth = 0;
        p.headYaw = lerp(0, 1.0, seg(t, 65.7, 66.4)) * (1 - seg(t, T.aage - 0.5, T.aage));
        p.brow = lerp(-0.45, 0.45, seg(t, T.moonchh, T.moonchh + 0.8)); p.smile = lerp(0, 0.35, seg(t, T.bola, T.bola + 0.8));
        p.headPitch = 0.2 * pulse(t, 70.4, 0.35) + 0.2 * pulse(t, 70.9, 0.3);
        p.eyes = t > T.bola + 0.3 && t < T.bola + 0.7 ? 0.2 : p.eyes;
      }
      return { pos: [x, 0, z], yaw: PI / 2, p };
    }
    // evening finish
    const x = Math.min(25.3, 23.6 + 0.6 * (t - T.win)); p.walk = x < 25.3 ? 1 : 0; p.phase = t * 6; p.sweat = 0.5; p.smile = 0.9; p.mouth = 0.3; p.neck = 0.85;
    if (t > T.hansa) { p.smile = 0.2; p.headYaw = -0.9; p.brow = 0.4; p.mouth = 0; }
    return { pos: [x, 0, 0.18], yaw: PI / 2, p };
  }
  p.neck = 0.6; p.smile = 1; p.mouth = 0.2; p.armR = 0.4; p.headYaw = -0.4;
  return { pos: KID, yaw: -0.35, p };
};
const maaAt = (t: number): KAct => {
  const p = tRest(t);
  p.neck = 0.15; p.headPitch = 0.15; p.eyes = 0.6; p.brow = 0.5; p.smile = -0.1;
  p.cough = coughAt(t); if (p.cough > 0.2) { p.eyes = 0.1; p.mouth = 0.6 * p.cough; }
  if (t > T.line && t < T.leap) { p.eyes = 0.75; p.smile = 0.2; p.headYaw = 0.35; }
  if (t > T.ghar) { p.neck = 0.45; p.headPitch = -0.15; p.smile = 1; p.mouth = 0.3 + 0.35 * Math.abs(Math.sin(t * 9)); p.eyes = 0.25; p.brow = -0.1; p.headYaw = 0.2; }
  return { pos: MAAP, yaw: 0.25, p };
};

// ------------------------------------------------------------------ crowd
type Crowd = { kind: "monkey" | "bear" | "fox" | "crane" | "elephant"; pos: V; look?: MLook; s: number };
const M1: MLook = { fur: "#8a6440", furLow: "#6a4a2e", chest: "#c8a47e", face: "#e8b49a" };
const M2: MLook = { fur: "#5e4a3a", furLow: "#463628", chest: "#a08a70", face: "#d8a090" };
const FIN: Crowd[] = [
  { kind: "monkey", pos: [23.0, 0, -1.55], look: M1, s: 1.3 }, { kind: "monkey", pos: [26.0, 0, -1.45], look: M2, s: 1.3 }, { kind: "fox", pos: [21.9, 0, -1.9], s: 1.4 },
  { kind: "bear", pos: [27.0, 0, -2.6], s: 0.8 }, { kind: "crane", pos: [24.4, 0, -2.85], s: 1 }, { kind: "elephant", pos: [28.8, 0, -4.8], s: 0.75 }, { kind: "monkey", pos: [20.9, 0, -2.7], look: M2, s: 1.2 },
];
const START: Crowd[] = [{ kind: "monkey", pos: [1.0, 0, -1.3], look: M1, s: 1.3 }, { kind: "fox", pos: [-0.7, 0, -1.9], s: 1.4 }, { kind: "crane", pos: [2.4, 0, -2.3], s: 1 }];
type CMode = "cheer" | "laugh" | "idle";
const crowdMode = (t: number): CMode => (t < T.raat || (t > T.win && t < T.hansa)) ? "cheer" : t >= T.hansa && t < T.ghar ? "laugh" : "idle";
const CrowdMember: React.FC<{ c: Crowd; t: number; mode: CMode; k: number; focus: V }> = ({ c, t, mode, k, focus }) => {
  const yaw = yawTo(c.pos, focus);
  const w = Math.sin(t * 11 + k * 1.7);
  let node: React.ReactNode = null;
  if (c.kind === "monkey") {
    const p: MPose = mRest(); p.headYaw = 0.1 * Math.sin(t + k);
    if (mode === "cheer") { p.armL = [-2.7 + 0.25 * w, 0.35]; p.armR = [-2.7 - 0.25 * w, -0.35]; p.elbowL = p.elbowR = -0.3; p.grin = 1; p.mouth = 0.5 + 0.3 * Math.abs(w); }
    else if (mode === "laugh") { p.grin = 1; p.mouth = 0.6 + 0.3 * w; p.eyes = 0.2; p.lean = 0.3 + 0.12 * w; p.armL = [-0.9, 0.25]; p.armR = [-1.5, -0.1]; p.elbowL = -1.6; p.elbowR = -0.2; p.headPitch = -0.15 + 0.1 * w; }
    node = <group scale={c.s}><Monkey look={c.look!} p={p} /></group>;
  } else if (c.kind === "bear") {
    const p = bRest(); if (mode !== "idle") { p.rear = 0.35; p.jaw = 0.4 + 0.4 * Math.abs(w); p.headPitch = -0.2; }
    node = <group scale={c.s}><Bear p={p} fur="#6a4428" hi="#7a5434" snout="#c8a882" chest={null} /></group>;
  } else if (c.kind === "fox") {
    const p = fRest(); if (mode !== "idle") { p.mouth = 0.5 + 0.4 * Math.abs(w); p.headPitch = -0.25; p.tail = w; p.eyes = mode === "laugh" ? 0.2 : 1; }
    node = <group scale={c.s}><Fox p={p} /></group>;
  } else if (c.kind === "crane") {
    const p = kRest(); if (mode !== "idle") { p.flap = 0.5 + 0.5 * w; p.beak = 0.5 + 0.4 * Math.abs(w); p.phase = t * 9; }
    node = <group scale={c.s}><Crane p={p} /></group>;
  } else {
    const p = eRest(); if (mode !== "idle") { p.trunk = 0.8; p.mouth = 0.5 + 0.3 * Math.abs(w); p.smile = 1; p.ears = 0.4 + 0.3 * w; p.eyes = mode === "laugh" ? 0.3 : 1; }
    node = <group scale={c.s}><Elephant p={p} /></group>;
  }
  return <><group position={c.pos} rotation={[0, yaw, 0]}>{node}</group><Blob at={c.pos} sx={0.35 * c.s * (c.kind === "elephant" ? 3 : 1)} o={0.5} /></>;
};

// ------------------------------------------------------------------ signs & small props
const glyphTex = (txt: string, col: string) => canvasTex("g" + txt + col, 256, (x, n) => { x.clearRect(0, 0, n, n); x.font = "900 190px sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.lineJoin = "round"; x.lineWidth = 20; x.strokeStyle = "#1a1008"; x.strokeText(txt, n / 2, n / 2 + 10); x.fillStyle = col; x.fillText(txt, n / 2, n / 2 + 10); });
const boltTex = () => canvasTex("bolt", 256, (x, n) => { x.clearRect(0, 0, n, n); x.beginPath(); const P = [[150, 10], [60, 140], [120, 140], [90, 246], [200, 100], [135, 100], [175, 10]]; P.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.closePath(); x.lineWidth = 14; x.strokeStyle = "#1a1008"; x.lineJoin = "round"; x.stroke(); x.fillStyle = "#ffe23a"; x.fill(); });
const eyeTex = () => canvasTex("eyeSign", 256, (x, n) => { x.clearRect(0, 0, n, n); x.lineWidth = 14; x.strokeStyle = "#1a1008"; x.fillStyle = "#ffffff"; x.beginPath(); x.moveTo(20, 128); x.quadraticCurveTo(128, 20, 236, 128); x.quadraticCurveTo(128, 236, 20, 128); x.closePath(); x.fill(); x.stroke(); x.fillStyle = "#3a7ad8"; x.beginPath(); x.arc(128, 128, 46, 0, 7); x.fill(); x.fillStyle = "#0a0a10"; x.beginPath(); x.arc(128, 128, 22, 0, 7); x.fill(); x.fillStyle = "#fff"; x.beginPath(); x.arc(142, 112, 10, 0, 7); x.fill(); });
const glowTex = () => canvasTex("glowR", 128, (x, n) => { x.clearRect(0, 0, n, n); const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.35, "rgba(255,255,255,0.45)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(0, 0, n, n); });
const bannerTex = (txt: string, bg: string) => canvasTex("ban" + txt + bg, 512, (x, n) => { x.fillStyle = bg; x.fillRect(0, 0, n, n); x.fillStyle = "#fff8e0"; x.fillRect(0, n * 0.08, n, 10); x.fillRect(0, n * 0.9, n, 10); x.font = "bold 300px 'Noto Sans Devanagari', sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.lineWidth = 16; x.strokeStyle = "#3a1a08"; x.strokeText(txt, n / 2, n / 2 + 20); x.fillStyle = "#ffe9a8"; x.fillText(txt, n / 2, n / 2 + 20); });
const checkTex = () => canvasTex("checker", 128, (x, n) => { for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) { x.fillStyle = (i + j) % 2 ? "#111" : "#fafafa"; x.fillRect(i * 16, j * 64, 16, 64); } });
const Sign: React.FC<{ tex: THREE.Texture; at: V; s: number; o?: number }> = ({ tex, at, s, o = 1 }) => o <= 0.01 || s <= 0.001 ? null : (
  <sprite position={at} scale={[s, s, 1]} renderOrder={5}><spriteMaterial map={tex} transparent opacity={o} depthTest={false} /></sprite>
);
const Glow: React.FC<{ at: V; s: number; c: string; o?: number }> = ({ at, s, c, o = 1 }) => o <= 0.01 ? null : (
  <sprite position={at} scale={[s, s, 1]}><spriteMaterial map={glowTex()} color={c} transparent opacity={o} blending={THREE.AdditiveBlending} depthWrite={false} /></sprite>
);
const Zzz: React.FC<{ at: V; t: number; o?: number }> = ({ at, t, o = 1 }) => <group>{[0, 1, 2].map((k) => { const a = (t * 0.45 + k / 3) % 1; return <Sign key={k} tex={glyphTex("Z", "#ffffff")} at={add(at, [0.05 + a * 0.18, a * 0.45, 0])} s={0.08 + a * 0.1} o={o * Math.sin(a * PI)} />; })}</group>;
const pop = (t: number, a: number, b: number) => (t < a || t > b ? 0 : Math.min(1, (t - a) / 0.2) * Math.min(1, (b - t) / 0.25) * (1 + 0.15 * Math.max(0, 1 - (t - a) / 0.35)));
const Diya: React.FC<{ at: V; t: number; i?: number }> = ({ at, t, i = 1 }) => {
  const f = 0.85 + 0.15 * Math.sin(t * 13) * Math.sin(t * 7.7);
  return <group position={at}>
    <mesh position={[0, 0.02, 0]}><cylinderGeometry args={[0.06, 0.035, 0.04, 14]} /><meshStandardMaterial color="#a8522a" roughness={0.9} /></mesh>
    <Glow at={[0, 0.09, 0]} s={0.22 * f} c="#ffb040" /><Glow at={[0, 0.08, 0]} s={0.07} c="#fff0c0" />
    <pointLight position={[0, 0.3, 0.1]} intensity={9 * f * i} distance={4} decay={1.5} color="#ffa040" />
  </group>;
};

// ------------------------------------------------------------------ sets
const useMats = () => ({
  wall: useMemo(() => new THREE.MeshStandardMaterial({ map: mudTex(2, "#c8986a"), roughness: 0.95, color: "#ffffff", side: THREE.DoubleSide }), []),
  roof: useMemo(() => new THREE.MeshStandardMaterial({ map: strawTex(3), roughness: 1, color: "#ffffff", side: THREE.DoubleSide }), []),
});
// round mud hut with an open doorway facing +z (camera can go inside)
const Jhopdi: React.FC<{ at: V; t: number; glow: number }> = ({ at, t, glow }) => {
  const { wall, roof } = useMats();
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ map: canvasTex("chatai", 128, (x, n) => { x.fillStyle = "#c8a060"; x.fillRect(0, 0, n, n); x.strokeStyle = "#8a6a32"; x.lineWidth = 3; for (let i = 0; i < n; i += 10) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, n); x.stroke(); } }), roughness: 1 }), []);
  return <group position={at}>
    <mesh position={[0, 0.66, 0]} material={wall}><cylinderGeometry args={[1.08, 1.12, 1.32, 36, 1, true, 0.36, PI * 2 - 0.72]} /></mesh>
    <mesh position={[0, 1.72, 0]} material={roof}><coneGeometry args={[1.5, 1.05, 30, 1, true]} /></mesh>
    <mesh position={[0, 1.24, 1.04]}><boxGeometry args={[0.86, 0.1, 0.12]} /><meshStandardMaterial color="#6a4020" roughness={0.9} /></mesh>
    <mesh rotation={[-PI / 2, 0, 0]} position={[0, 0.006, 0]}><circleGeometry args={[1.07, 36]} /><meshStandardMaterial map={mudTex(2, "#8a6a48")} roughness={1} /></mesh>
    <mesh rotation={[-PI / 2, 0, 0.3]} position={[-0.12, 0.012, -0.32]} material={mat}><planeGeometry args={[0.95, 0.6]} /></mesh>
    <mesh position={[-0.25, 0.06, -0.62]}><boxGeometry args={[0.3, 0.1, 0.16]} /><meshStandardMaterial color="#e8dcc8" roughness={1} /></mesh>
    <Diya at={[DIYA[0] - at[0], 0, DIYA[2] - at[2]]} t={t} i={glow} />
    <Glow at={[0, 0.7, 1.05]} s={0.7} c="#ffb050" o={0.12 * glow} />
    <pointLight position={[0.2, 0.9, 0.4]} intensity={4} distance={3} decay={1.4} color="#ffc890" />
    {/* pots */}
    {[[0.7, -0.55], [0.82, -0.2]].map(([x, z], k) => <mesh key={k} position={[x, 0.12, z]}><sphereGeometry args={[0.13, 14, 10]} /><meshStandardMaterial color="#9a4a24" roughness={0.9} /></mesh>)}
  </group>;
};
const Burrow: React.FC<{ at: V }> = ({ at }) => (
  <group position={at}>
    <mesh position={[0, -0.25, -0.9]} scale={[1.4, 0.75, 1.0]}><sphereGeometry args={[1, 24, 14]} /><meshStandardMaterial map={dirtTex(3, "#7a6040")} roughness={1} /></mesh>
    <mesh position={[0, 0.2, -0.05]} rotation={[-0.25, 0, 0]}><circleGeometry args={[0.24, 24]} /><meshBasicMaterial color="#0c0806" /></mesh>
    <mesh rotation={[-PI / 2, 0, 0]} position={[0, 0.01, 0.45]}><circleGeometry args={[0.55, 24]} /><meshStandardMaterial color="#8a6a2a" roughness={1} /></mesh>
    {Array.from({ length: 26 }, (_, k) => { const a = k * 2.39, r = 0.1 + (k % 7) * 0.06; return <mesh key={k} position={[Math.cos(a) * r, 0.02, 0.45 + Math.sin(a) * r]} rotation={[-PI / 2, 0, a]}><planeGeometry args={[0.12, 0.06]} /><meshStandardMaterial color={["#b8862a", "#a0602a", "#c8a040"][k % 3]} roughness={1} side={THREE.DoubleSide} /></mesh>; })}
  </group>
);
const Meadow: React.FC<{ t: number }> = ({ t }) => {
  const ground = useMemo(() => new THREE.MeshStandardMaterial({ map: dirtTex(40, "#6a8a3a"), roughness: 1, color: "#ffffff" }), []);
  const path = useMemo(() => new THREE.MeshStandardMaterial({ map: dirtTex(14, "#a8865a"), roughness: 1, color: "#ffffff" }), []);
  const grass = useGrass(3200, 21, (r) => { const x = -10 + r() * 46, z = -9 + r() * 16; if (Math.abs(z) < 0.95) return null; return [x, z]; }, 0.32, "#6a9a34");
  const TR: [number, number, number][] = [[-6, -6, 5], [3, -7.5, 5.6], [8, -6.5, 5], [17, -7, 5.8], [22, -8, 5.2], [31, -6, 5.6], [36, -3, 5], [-8, 3, 5]];
  const leaves = useLeaves(([] as { c: V; r: number; n: number }[]).concat(...TR.map(([x, z, h]) => [{ c: [x, h, z] as V, r: 2.2, n: 260 }]), [{ c: [TREE[0] - 0.2, 3.4, TREE[2]], r: 1.9, n: 380 }, { c: [TREE[0] + 1.0, 2.9, TREE[2] + 0.5], r: 1.3, n: 200 }, { c: [TREE[0] - 1.2, 3.0, TREE[2] + 0.2], r: 1.3, n: 200 }]), 51, 0.5);
  const ribbonCut = clamp(Math.max(seg(t, 1.0, 1.6), seg(t, 74.1, 74.7)));
  const flowers = useMemo(() => Array.from({ length: 90 }, (_, k) => { const r1 = Math.sin(k * 12.9898) * 43758.5453, r2 = Math.sin(k * 78.233) * 12543.1; const x = -6 + (r1 - Math.floor(r1)) * 38, z = ((r2 - Math.floor(r2)) - 0.5) * 12; return Math.abs(z) < 1.1 ? null : [x, z, k] as [number, number, number]; }).filter(Boolean) as [number, number, number][], []);
  return (
    <group>
      <mesh rotation={[-PI / 2, 0, 0]} material={ground}><planeGeometry args={[220, 220]} /></mesh>
      <mesh rotation={[-PI / 2, 0, 0]} position={[12, 0.01, 0]} material={path}><planeGeometry args={[60, 1.9]} /></mesh>
      <primitive object={grass} /><primitive object={leaves} />
      {TR.map(([x, z, h], k) => <Tree key={k} at={[x, 0, z]} h={h - 1} branches={[[h * 0.55, [x + 1.1, h - 0.6, z + 0.4]], [h * 0.6, [x - 1.0, h - 0.4, z - 0.3]]]} />)}
      <Tree at={TREE} h={2.8} branches={[[1.9, [TREE[0] + 1.0, 2.9, TREE[2] + 0.5]], [2.1, [TREE[0] - 1.2, 3.0, TREE[2] + 0.2]], [2.3, [TREE[0] - 0.2, 3.6, TREE[2] - 0.3]]]} />
      {flowers.map(([x, z, k]) => <mesh key={k} position={[x, 0.28, z]}><sphereGeometry args={[0.05, 8, 6]} /><meshStandardMaterial color={["#ffd23a", "#ff6aa0", "#ffffff", "#c86aff"][k % 4]} roughness={0.7} /></mesh>)}
      {/* start banner */}
      {[-1.15, 1.15].map((z) => <mesh key={"sp" + z} position={[0, 0.8, z]}><cylinderGeometry args={[0.04, 0.04, 1.6, 10]} /><meshStandardMaterial map={woodTex()} roughness={0.9} /></mesh>)}
      <mesh position={[0, 1.42, 0]} rotation={[0, PI / 2, 0]}><planeGeometry args={[2.3, 0.42]} /><meshStandardMaterial map={bannerTex("दौड़", "#c8301e")} roughness={0.9} side={THREE.DoubleSide} /></mesh>
      <mesh position={[0, 0.012, 0]} rotation={[-PI / 2, 0, 0]}><planeGeometry args={[0.08, 1.9]} /><meshBasicMaterial color="#ffffff" /></mesh>
      {/* finish */}
      {[-1.15, 1.15].map((z) => <mesh key={"fp" + z} position={[FINX, 0.8, z]}><cylinderGeometry args={[0.04, 0.04, 1.6, 10]} /><meshStandardMaterial map={woodTex()} roughness={0.9} /></mesh>)}
      <mesh position={[FINX, 1.42, 0]} rotation={[0, PI / 2, 0]}><planeGeometry args={[2.3, 0.42]} /><meshStandardMaterial map={bannerTex("जीत", "#1e6ac8")} roughness={0.9} side={THREE.DoubleSide} /></mesh>
      <mesh position={[FINX, 0.012, 0]} rotation={[-PI / 2, 0, PI / 2]}><planeGeometry args={[1.9, 0.18]} /><meshBasicMaterial map={checkTex()} /></mesh>
      {[-1, 1].map((s) => <mesh key={"rb" + s} position={[FINX + ribbonCut * 0.1, 0.36 - ribbonCut * 0.3, s * (0.55 + ribbonCut * 0.2)]} rotation={[s * ribbonCut * 1.0, 0, 0]}><boxGeometry args={[0.01, 0.05, 1.1 - ribbonCut * 0.3]} /><meshStandardMaterial color="#e81e2a" roughness={0.6} /></mesh>)}
      {/* prize stump with the pouch */}
      <mesh position={[FINX + 1.3, 0.22, 1.0]}><cylinderGeometry args={[0.22, 0.25, 0.44, 14]} /><meshStandardMaterial map={woodTex()} roughness={0.9} /></mesh>
      <group position={[FINX + 1.3, 0.44, 1.0]}><Pouch /></group>
      {[[-40, -70, 26], [20, -90, 34], [70, -60, 30], [-60, 40, 28], [60, 50, 30]].map(([x, z, r], k) => <mesh key={"hill" + k} position={[x, -r * 0.7, z]} scale={[r * 1.6, r, r]} material={plainMat("#4e6e34", 1)}><sphereGeometry args={[1, 24, 12]} /></mesh>)}
    </group>
  );
};
const HutLand: React.FC<{ t: number; night: boolean }> = ({ t, night }) => {
  const ground = useMemo(() => new THREE.MeshStandardMaterial({ map: dirtTex(30, "#6a7a42"), roughness: 1, color: "#ffffff" }), []);
  const path = useMemo(() => new THREE.MeshStandardMaterial({ map: dirtTex(12, "#9a7a52"), roughness: 1, color: "#ffffff" }), []);
  const grass = useGrass(1800, 77, (r) => { const x = -10 + r() * 22, z = -8 + r() * 13; if (Math.abs(z - PATHZ) < 0.7 || Math.hypot(x, z + 2) < 1.4 || Math.hypot(x - 5, z + 0.6) < 1.1) return null; return [x, z]; }, 0.32, "#6a8a34");
  const leaves = useLeaves([{ c: [-4.5, 3.6, -4.5], r: 2.0, n: 260 }, { c: [3.2, 3.8, -5.6], r: 2.2, n: 280 }, { c: [8.5, 3.6, -3.4], r: 2.0, n: 240 }], 13, 0.5);
  const stars = useMemo(() => { const g = new THREE.BufferGeometry(); const a: number[] = []; let s = 7; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; for (let i = 0; i < 600; i++) { const th = r() * PI * 2, ph = 0.15 + r() * 1.2; a.push(Math.cos(th) * Math.cos(ph) * 120, Math.sin(ph) * 120, Math.sin(th) * Math.cos(ph) * 120); } g.setAttribute("position", new THREE.Float32BufferAttribute(a, 3)); return g; }, []);
  return (
    <group position={[NX, 0, 0]}>
      {night ? <>
        <color attach="background" args={["#0a1430"]} />
        <fog attach="fog" args={["#0a1430", 10, 55]} />
        <ambientLight intensity={0.9} color="#6a7ab8" />
        <hemisphereLight args={["#6a7ac8", "#1a1a20", 0.35]} />
        <directionalLight position={[-6, 10, 6]} intensity={1.3} color="#a8bcff" />
        <pointLight position={[5.3, 1.5, 1.2]} intensity={7} distance={5} decay={1.3} color="#a8bcff" />
        <points geometry={stars}><pointsMaterial color="#ffffff" size={0.35} sizeAttenuation /></points>
        <Glow at={[-12, 15, -40]} s={9} c="#dfe8ff" /><mesh position={[-12, 15, -41]}><sphereGeometry args={[2.2, 24, 16]} /><meshBasicMaterial color="#f4f2e6" /></mesh>
      </> : null}
      <mesh rotation={[-PI / 2, 0, 0]} material={ground}><planeGeometry args={[200, 200]} /></mesh>
      <mesh rotation={[-PI / 2, 0, 0]} position={[0, 0.01, PATHZ]} material={path}><planeGeometry args={[40, 1.2]} /></mesh>
      <group position={[-NX, 0, 0]}><Jhopdi at={HUT} t={t} glow={night ? 1 : 0.8} /><Burrow at={[NX + 5, 0, -0.6]} /></group>
      <primitive object={grass} /><primitive object={leaves} />
      <Tree at={[-4.5, 0, -4.8]} h={3.2} branches={[[2.2, [-5.5, 3.4, -4.4]], [2.4, [-3.6, 3.6, -5.0]]]} />
      <Tree at={[3.2, 0, -5.8]} h={3.4} branches={[[2.3, [4.2, 3.6, -5.4]], [2.5, [2.2, 3.8, -6.2]]]} />
      <Tree at={[8.5, 0, -3.6]} h={3.2} branches={[[2.2, [9.5, 3.4, -3.2]], [2.4, [7.6, 3.6, -4.0]]]} />
      {[[-50, -60, 26], [10, -80, 34], [60, -50, 30]].map(([x, z, r], k) => <mesh key={"hill" + k} position={[x, -r * 0.7, z]} scale={[r * 1.6, r, r]} material={plainMat("#3e5a2e", 1)}><sphereGeometry args={[1, 24, 12]} /></mesh>)}
    </group>
  );
};

// ------------------------------------------------------------------ cameras
function camAt(t: number, r: RAct, k: KAct, m: KAct): Cam {
  const rh = rHead(r), kh = kHead(k), mh = kHead(m);
  if (t < T.raat) {
    if (t < T.sleep) { const e = seg(t, 0, T.sleep); return C([lerp(26.2, 25.9, e), 0.65, lerp(2.4, 2.0, e)], [24.6, 0.4, -0.4], 46); }
    if (t < T.haara) { const e = seg(t, T.sleep, T.haara); return C([lerp(13.3, 13.0, e), lerp(0.85, 0.75, e), lerp(1.1, 0.9, e)], [12.1, 0.3, -0.75], 44); }
    if (t < T.chuna) return C(add(rh, [0.25, 0.95, 0.45]), rh, 40);
    return C(add(rh, [0.05, lerp(0.78, 0.66, seg(t, T.chuna, T.raat)), 0.25]), rh, 36);
  }
  if (t < T.leap) {
    if (t < T.suni) return C([NX + 1.7, 0.75, 2.4], add(rh, [-0.3, -0.05, 0]), 46);
    if (t < T.aawaz) return C([NX + 1.6, 0.55, 0.7], [NX + 0.25, 0.45, -1.05], 44);
    if (t < T.maa) return C(add(rh, rotY([0.42, 0.12, 0.25], r.yaw)), add(rh, [0, 0.08, 0]), 38);
    if (t < T.kaha) { const e = seg(t, T.maa, T.kaha); return C([NX - 0.05, lerp(0.55, 0.5, e), lerp(-1.12, -1.3, e)], add(mh, [0.05, -0.04, 0]), 46); }
    if (t < T.line) return C([NX + 0.08, 0.58, -1.1], add(lerp3(kh, mh, 0.5), [0, -0.05, 0]), 54);
    if (t < T.rabSad) return C(add(kh, [-0.25, 0.04, 0.42]), add(kh, [0, -0.02, 0]), 38);
    if (t < T.dawa - 0.1) return C(add(rh, rotY([0.12, 0.04, 0.55], r.yaw)), rh, 36);
    if (t < T.jaanta) return C([NX + 0.05, 0.62, -1.08], [NX + 0.02, 0.42, -1.85], 54);
    return C(add(rh, rotY([-0.1, -0.02, lerp(0.6, 0.48, seg(t, T.jaanta, T.leap))], r.yaw)), add(rh, [0, 0.03, 0]), 36);
  }
  if (t < T.neend) {
    if (t < T.slow) { const x = clamp(r.pos[0], 0, FINX); return C([x - 1.0, 1.0 + r.pos[1] * 0.6, 4.6], [x + 0.5, 0.5 + r.pos[1] * 0.95, 0], 56); }
    if (t < T.subah) return C(add(k.pos, [1.5, 0.35, 1.5]), add(k.pos, [0.1, 0.2, 0]), 40);
    return C([k.pos[0] - 1.6, 1.6, 0.9], [k.pos[0] + 3, 0.0, 0], 50);
  }
  if (t < T.race) {
    if (t < T.jeet) return C(add(rh, [0.06, 0.75, 0.28]), rh, 38);
    return C(add(rh, [0.0, 1.05, 0.3]), add(rh, [0, 0.18, -0.16]), 50);
  }
  if (t < T.win) {
    if (t < T.bhaaga) return C([1.7, 0.5, 2.5], [0.4, 0.35, -0.1], 44);
    if (t < T.aadhe) { const x = r.pos[0]; return C([x - 1.0, 0.38, 2.0], [x + 0.6, 0.3, 0.1], 50); }
    if (t < T.peeche) return C(add(r.pos, [0.9, 0.38, 1.7]), add(r.pos, [0, 0.3, 0]), 44);
    if (t < T.door) return C(add(rh, rotY([0.15, 0.02, 0.62], r.yaw)), rh, 38);
    if (t < T.paseena) return C([12.65, 0.55, 0.65], add(k.pos, [0, 0.25, 0]), 28);
    if (t < T.feetEnd) return C(add(k.pos, rotY([-0.85, 0.24, 0.95], k.yaw)), add(k.pos, [0, 0.12, 0]), 40);
    if (t < T.phir) return C(add(kh, rotY([0.12, 0.05, 0.5], k.yaw)), add(kh, [0, 0.03, 0]), 38);
    if (t < T.aankh) return C(add(k.pos, rotY([0.25, 0.06, 1.0], k.yaw)), add(kh, [0, 0.05, 0]), 40);
    if (t < T.naatak) return C(add(rh, rotY([0.08, 0.03, 0.55], r.yaw)), rh, 36);
    if (t < T.guzra) return C([12.9, 0.75, 1.2], [12.0, 0.25, -0.55], 42);
    if (t < T.thitka) return C([12.3, 0.45, 2.3], [12.0, 0.25, -0.2], 44);
    if (t < T.moonchh) return C(add(kh, rotY([0.42, 0.05, 0.25], k.yaw)), add(kh, [0, -0.02, 0]), 38);
    if (t < T.bola) return C(add(rh, [0.07, lerp(0.58, 0.48, seg(t, T.moonchh, T.bola)), 0.24]), add(rh, [0, 0, 0.02]), 34);
    if (t < T.aage) return C(add(kh, rotY([0.35, 0.04, 0.4], k.yaw)), add(kh, [0, -0.02, 0]), 38);
    return C([11.2, 0.6, 1.5], [13.3, 0.25, 0], 44);
  }
  if (t < T.ghar) {
    if (t < T.hansa) { const e = seg(t, T.win, T.hansa); return C([lerp(26.3, 25.9, e), 0.62, 2.1], [24.8, 0.38, -0.3], 44); }
    if (t < T.ghamandi) return C([r.pos[0] - 0.2, 0.75, 2.9], [r.pos[0] + 0.9, 0.45, -1.2], 50);
    return C([23.8, 0.8, 0.35], [22.6, 0.5, -1.9], 48);
  }
  if (t < T.jhopdi) { const x = r.pos[0]; return C([x + 0.9, 0.5, PATHZ + 2.2], [x - 0.1, 0.35, PATHZ - 0.5], 46); }
  if (t < T.ots) return C(add(rh, rotY([0.15, 0.03, 0.6], r.yaw)), rh, 38);
  if (t < T.hansi) return C(add(rh, rotY([0.2, 0.12, -0.55], r.yaw)), [NX, 0.55, -1.6], 36);
  if (t < T.smile) return C([NX + 0.1, 0.58, -1.1], add(lerp3(mh, kh, 0.35), [0, -0.05, 0]), 54);
  if (t < T.moral) return C(add(rh, rotY([0.1, 0.03, 0.52], r.yaw)), rh, 36);
  if (t < T.kuch) return C(add(rh, rotY([-0.12, 0.02, lerp(0.62, 0.5, seg(t, T.moral, T.kuch))], r.yaw)), rh, 36);
  if (t < T.taaki) return C(add(rh, rotY([0.3, 0.2, -0.9], r.yaw)), [NX, 0.5, -1.8], 42);
  { const e = seg(t, T.taaki, END); return C([NX + lerp(2.2, 3.0, e), lerp(0.9, 4.5, e), lerp(3.4, 7.5, e)], [NX + 0.3, lerp(0.5, 0.8, e), -0.6], 46); }
}

// ------------------------------------------------------------------ render
const SpeedLines: React.FC<{ at: V; t: number; o: number }> = ({ at, t, o }) => o <= 0.01 ? null : (
  <group position={at}>{Array.from({ length: 8 }, (_, k) => { const a = (t * 3 + k * 0.37) % 1; return <mesh key={k} position={[-0.4 - a * 1.2, 0.12 + (k % 4) * 0.1, ((k * 0.29) % 0.5) - 0.25]} rotation={[0, PI / 2, 0]}><planeGeometry args={[0.6, 0.012]} /><meshBasicMaterial color="#ffffff" transparent opacity={o * (1 - a) * 0.8} side={THREE.DoubleSide} /></mesh>; })}</group>
);
const Scene: React.FC<{ t: number }> = ({ t }) => {
  const r = rabbitAt(t), k = tortoiseAt(t), m = maaAt(t);
  const cam = camAt(t, r, k, m);
  const set = setAt(t);
  const mode = crowdMode(t);
  const rh = rHead(r), kh = kHead(k);
  const focus: V = mode === "laugh" ? r.pos : [FINX, 0, 0.2];
  const night = set === "N";
  return (
    <>
      <CameraRig cam={cam} />
      {!night ? <OutdoorLight name={lightAt(t)} /> : null}
      {set === "M" ? <Meadow t={t} /> : <HutLand t={t} night={night} />}
      {set === "M" ? <>{FIN.map((c, i) => <CrowdMember key={"f" + i} c={c} t={t} mode={mode} k={i} focus={focus} />)}{START.map((c, i) => <CrowdMember key={"s" + i} c={c} t={t} mode={t > T.race && t < T.aadhe ? "cheer" : "idle"} k={i + 9} focus={[0.3, 0, 0]} />)}</> : null}
      {set === "M" ? <group position={[START[0].pos[0] + 0.12, 0.62 + 0.25 * (1 - seg(t, T.shuru, T.shuru + 0.25)), START[0].pos[2] + 0.18]} rotation={[0, 0, -1.2 * seg(t, T.shuru, T.shuru + 0.25)]}>
        <mesh position={[0, 0.2, 0]}><cylinderGeometry args={[0.008, 0.008, 0.42, 6]} /><meshStandardMaterial color="#5a3a1a" /></mesh>
        <mesh position={[0.09, 0.34, 0]}><planeGeometry args={[0.17, 0.12]} /><meshStandardMaterial color="#e8241a" side={THREE.DoubleSide} /></mesh>
      </group> : null}
      {r.show !== false ? <><group position={r.pos} rotation={[0, r.yaw, 0]}><Rabbit p={r.p} /></group>{r.pos[1] < 0.3 ? <Blob at={[r.pos[0], 0, r.pos[2]]} sx={0.32} o={0.55} /> : null}</> : null}
      {k.show !== false ? <><group position={k.pos} rotation={[0, k.yaw, 0]}><Tortoise p={k.p} look={KACHHUA} /></group><Blob at={k.pos} sx={0.5} o={0.6} /></> : null}
      {set !== "M" ? <><group position={m.pos} rotation={[0, m.yaw, 0]}><Tortoise p={m.p} look={MAA} /></group><Blob at={m.pos} sx={0.5} o={0.6} /></> : null}
      {/* medicine bottle by the mother at sunset */}
      {set === "S" ? <><group position={add(MAAP, [-0.42, 0, 0.3])}><Bottle /></group><group position={add(MAAP, [-0.5, 0, -0.1])} scale={0.8}><Pouch /></group></> : null}
      {/* signs */}
      {(t > T.sleep && t < T.raat) || (t > T.naatak + 1.0 && t < T.thitka) ? <Zzz at={add(rh, [0.1, 0.12, 0])} t={t} o={t < T.raat ? 1 : 0.8} /> : null}
      {set === "N" && t < T.leap ? <>
        {pop(t, T.inaam, T.dawa) > 0 ? <group position={add(lerp3(kh, kHead(m), 0.5), [0, 0.32 + 0.02 * Math.sin(t * 4), 0])} scale={0.9 * pop(t, T.inaam, T.dawa)} rotation={[0, t * 1.2, 0]}><Pouch /><Glow at={[0, 0.1, 0]} s={0.6} c="#ffd040" o={0.5} /></group> : null}
        {pop(t, T.dawa, T.jaanta) > 0 ? <group position={add(lerp3(kh, kHead(m), 0.5), [0, 0.28 + 0.02 * Math.sin(t * 4), 0])} scale={1.0 * pop(t, T.dawa, T.jaanta)} rotation={[0, 0.4 + 0.3 * Math.sin(t * 2), 0]}><Bottle /><Glow at={[0, 0.12, 0]} s={0.6} c="#9affc0" o={0.4} /></group> : null}
      </> : null}
      {pop(t, T.jeet, T.race) > 0 ? <group position={add(rh, [-0.16, 0.3 + 0.02 * Math.sin(t * 3), -0.24])} scale={0.8 * pop(t, T.jeet, T.race)} rotation={[0, t, 0]}><Trophy glow={1} /><Glow at={[0, 0.2, 0]} s={0.7} c="#ffd040" o={0.6} /></group> : null}
      {pop(t, T.dusri, T.race) > 0 ? <group position={add(rh, [0.16, 0.3 + 0.02 * Math.sin(t * 3.3), -0.24])} scale={0.8 * pop(t, T.dusri, T.race)} rotation={[0, 0.5 * Math.sin(t * 1.5), 0]}><Bottle /><Glow at={[0, 0.12, 0]} s={0.6} c="#9affc0" o={0.5} /></group> : null}
      {pop(t, 44.5, 46.4) > 0 ? <Sign tex={boltTex()} at={add(r.pos, [0.0, 0.85, 0])} s={0.42 * pop(t, 44.5, 46.4)} /> : null}
      <SpeedLines at={add(r.pos, [0, 0, 0])} t={t} o={t > T.bhaaga && t < 46.8 ? 1 : t > T.leap && t < T.slow ? 0.8 : 0} />
      {pop(t, T.peeche + 0.3, T.door) > 0 ? <Sign tex={eyeTex()} at={add(rh, rotY([0.2, 0.18, 0], r.yaw))} s={0.16 * pop(t, T.peeche + 0.3, T.door)} /> : null}
      {pop(t, T.moonchh + 0.2, T.bola) > 0 && t > T.thitka ? <Sign tex={eyeTex()} at={add(kh, [0, 0.2, 0])} s={0.14 * pop(t, T.moonchh + 0.2, T.bola)} /> : null}
      {pop(t, T.smile + 0.1, T.moral + 0.5) > 0 ? <group position={add(rh, [0, 0.24 + 0.02 * Math.sin(t * 5), 0])} scale={0.13 * pop(t, T.smile + 0.1, T.moral + 0.5) * (1 + 0.08 * Math.sin(t * 9))}><Heart glow={0.6} /></group> : null}
      {set === "S" && t > T.moral ? Array.from({ length: 10 }, (_, i) => { const a = (t * 0.12 + i * 0.1) % 1; return <Glow key={"ff" + i} at={[NX + Math.sin(i * 2.3) * 2.2, 0.3 + a * 1.4, Math.cos(i * 1.7) * 1.4 - 0.4]} s={0.08} c="#ffe08a" o={Math.sin(a * PI) * 0.9} />; }) : null}
    </>
  );
};

const CUTS = [T.sleep, T.haara, T.chuna, T.suni, T.aawaz, T.maa, T.kaha, T.line, T.rabSad, T.dawa - 0.1, T.jaanta, T.subah, T.jeet, T.bhaaga, T.aadhe, T.peeche, T.door, T.paseena, T.feetEnd, T.phir, T.aankh, T.naatak, T.guzra, T.thitka, T.moonchh, T.bola, T.aage, T.win, T.hansa, T.ghamandi, T.jhopdi, T.ots, T.hansi, T.smile, T.kuch, T.taaki];
export const Khargosh: React.FC = () => {
  const frame = useCurrentFrame(); const t = frame / FPS; const grade = gradeAt(t);
  const rewind = t >= T.raat && t < T.raat + 0.9;
  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <AbsoluteFill style={{ filter: gradeFilter(grade, frame), transform: layerTransform(frame, grade, rewind, 0) }}>
        <ThreeCanvas width={1440} height={2560} camera={{ fov: 40, position: [0, 2, 6] }}><Scene t={t} /></ThreeCanvas>
      </AbsoluteFill>
      <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 1920, transform: `scale(${RES})`, transformOrigin: "0 0" }}>
        <Overlay t={t} frame={frame} subs={SUBS} grade={grade} cuts={CUTS} flashes={[T.leap, T.race, T.win]} blackDips={[T.neend, T.ghar, T.moral]} end={END} rewind={rewind} />
        <div style={{ position: "absolute", top: 96, right: 54, fontFamily: "'Poppins', 'Noto Sans', sans-serif", fontWeight: 800, fontSize: 34, color: "rgba(255,255,255,0.88)", textShadow: "0 2px 10px rgba(0,0,0,0.7)", letterSpacing: 0.5 }}>@anshul_rathaur47</div>
      </div>
    </AbsoluteFill>
  );
};
