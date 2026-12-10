import * as THREE from "three";
import { useMemo } from "react";
import { ThreeCanvas } from "@remotion/three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { HLook, HPose, Human, hRest, seg, clamp, lerp, mudTex, strawTex, woodTex, ropeTex, clothTex, plainMat } from "./Real";
import { Act, Blob, Cam, CameraRig, Grade, OutdoorLight, Overlay, River, Ripples, Sub, V, WY, add, faceCam, gradeFilter, headOf, layerTransform, lerp3, rotY, yawTo } from "./Stage";
import { DPose, Donkey, SackKind, Sacks, dRest } from "./Donkey";

// "Kisi ne gadhe ki thakan nahi dekhi" — twist retelling of the salt-carrying donkey. Sepia "story everyone tells",
// ◀◀ rewind into the truth (years of loads, sun and rain, the salt day, the cotton punishment), a golden family moral.
// Our own designs: grey donkey, mustard-kurta merchant with a red pagdi, villagers, a tired father and his phone-glued son.
export const DURATION = 3681;
const FPS = 30;
const END = DURATION / FPS;
const PI = Math.PI;
const RES = 4 / 3;

const SUBS: Sub[] = [
  [0.0, 2.35, "सब कहते हैं, गधा चालाक था"],
  [2.4, 5.3, "जो नदी में बैठकर अपना बोझ हल्का करना सीख गया"],
  [5.38, 7.0, "पर किसी ने ये नहीं पूछा"],
  [7.04, 9.8, "कि सालों तक ईमानदारी से बोझ ढोने वाला गधा"],
  [9.84, 11.72, "अचानक ऐसा क्यों करने लगा"],
  [11.74, 14.5, "सालों से वो व्यापारी का बोझ ढो रहा था"],
  [14.62, 16.45, "व्यापारी का कारोबार बढ़ता गया"],
  [16.52, 19.12, "लेकिन गधे के हिस्से में सिर्फ़ बोरियाँ बढ़ीं"],
  [19.18, 22.1, "कभी तपती धूप, कभी मूसलाधार बारिश"],
  [22.22, 24.24, "मगर आराम का एक भी दिन नहीं"],
  [24.26, 28.6, "उस सुबह भी व्यापारी ने उसकी पीठ पर नमक की भारी बोरियाँ लादीं"],
  [28.68, 30.72, "नदी पार करते वक़्त थकान से"],
  [30.74, 33.0, "उसके पैर लड़खड़ाए और वो पानी में बैठ गया"],
  [33.2, 35.55, "जब उठा तो बोझ हल्का हो चुका था"],
  [35.7, 38.4, "पहली बार मंज़िल वही थी"],
  [39.3, 41.85, "अगले दिन वो जान-बूझकर नदी में बैठ गया"],
  [41.98, 44.65, "व्यापारी समझ गया कि गधा चालाकी कर रहा है"],
  [44.78, 48.62, "पर सोचो, जिस गधे ने सालों तक बिना शिकायत बोझ उठाया"],
  [48.64, 51.35, "उसे अचानक चालाक बनने की क्या पड़ी"],
  [51.44, 52.88, "उसे काम से भागना नहीं था"],
  [52.9, 57.05, "वो तो बस चाहता था कि कभी उसका मालिक भी उसकी थकान समझे"],
  [57.2, 60.55, "अगली सुबह व्यापारी ने नमक की जगह रूई की बोरियाँ लादीं"],
  [60.68, 63.84, "पीठ पर हल्का बोझ महसूस करके गधा ख़ुश हो गया"],
  [63.86, 68.35, "उसे लगा, शायद इतने सालों बाद मालिक को उसकी थकान दिखाई दी है"],
  [68.46, 71.85, "लेकिन जैसे ही वो नदी में बैठा, रूई ने पानी सोख लिया"],
  [72.04, 74.9, "देखते ही देखते बोझ पहले से भी भारी हो गया"],
  [75.0, 78.94, "जिस नदी ने कल उसे राहत दी थी, आज उसी से निकलना मुश्किल हो गया"],
  [78.96, 80.75, "किसी तरह वो किनारे पहुँचा"],
  [80.86, 83.85, "उसने उम्मीद भरी नज़रों से अपने मालिक की तरफ़ देखा"],
  [84.0, 85.9, "मगर व्यापारी मुस्कुरा रहा था"],
  [86.02, 89.85, "तब उसे समझ आया कि जिसे वो मालिक की दयालुता समझ बैठा था"],
  [90.0, 91.66, "वो असल में उसकी सज़ा थी"],
  [91.68, 94.7, "उस दिन के बाद गधा कभी नदी में नहीं बैठा"],
  [94.88, 96.25, "बोझ कम नहीं हुआ था"],
  [96.38, 98.75, "बस आराम की उम्मीद ख़त्म हो गई थी"],
  [98.88, 102.0, "पूरी दुनिया ने व्यापारी की बुद्धिमानी की तारीफ़ की"],
  [102.08, 104.0, "किसी ने गधे की थकान नहीं देखी"],
  [104.02, 108.35, "हमारे घरों में भी कुछ लोग चुपचाप ज़िम्मेदारियों का बोझ उठाते रहते हैं"],
  [108.48, 111.0, "हम उनकी मेहनत को उनका फ़र्ज़ समझ लेते हैं"],
  [111.14, 112.85, "और उनकी थकान को बहाना"],
  [112.96, 115.28, "कहीं तुम्हारी ज़िंदगी आसान बनाते-बनाते"],
  [115.3, 118.0, "किसी अपने की ज़िंदगी भारी तो नहीं हो गई?"],
  [118.1, 120.95, "ऐसी ही अनसुनी कहानियों के लिए मुझे फ़ॉलो करें"],
];

const T = {
  chalaak: 1.34, halka0: 4.16, par: 5.38, rew2: 6.6, kyun: 10.86, truth: 11.74, karobaar: 14.62, coins: 15.22, boriyan: 16.52, badhin: 18.1,
  dhoop: 19.18, baarish: 20.54, aaram: 22.22, subah: 24.26, bhaari: 27.22, nadi1: 28.68, ladkha: 31.02, baith1: 32.48, utha: 33.38, halka1: 34.68,
  manzil: 35.7, agle: 39.3, baith2: 41.34, samajh: 41.98, chalaaki: 43.5, socho: 44.78, yaad: 48.64, kyaPadi: 50.36, bhaagna: 51.44, chahta: 52.9, thakan2: 56.14,
  rooi: 57.2, smirk: 59.1, khush: 60.68, hop: 63.1, laga: 63.86, thakan3: 67.18, lekin: 68.46, baith3: 69.78, sokh: 70.08, dekhte: 72.04, bhaari2: 74.08,
  jis: 75.0, kinaare: 78.96, ummeed: 80.86, magar: 84.0, muskura: 84.82, tab: 86.02, dayaluta: 88.36, saza: 91.1, usDin: 91.68, bojhKam: 94.88,
  aaram2: 96.38, khatm: 97.86, duniya: 98.88, kisiNe: 102.08, nahiDekhi: 103.54, moral: 104.02, farz: 108.48, bahaana: 111.14, aasaan: 112.96,
  bhaari3: 115.3, follow: 118.1,
};

// the ◀◀ rewind plays the sepia scene backwards
const storyTime = (t: number) => (t >= T.par && t < T.rew2 ? lerp(4.95, 0.3, (t - T.par) / (T.rew2 - T.par)) : t);

// ------------------------------------------------------------------ grades and light
const gradeAt = (t: number): Grade => t < T.rew2 ? "sepia" : t < T.socho ? "normal" : t < T.bhaagna ? "memory" : t < T.laga ? "normal" : t < T.lekin ? "memory"
  : t < T.dekhte ? "normal" : t < T.kinaare ? "slowmo" : t < T.moral ? "normal" : "golden";
const lightAt = (t: number) => t < T.par ? "noon" : t < T.truth ? "day" : t < T.karobaar ? "morn" : t < T.dhoop ? "day" : t < T.baarish ? "noon" : t < T.aaram ? "gloom"
  : t < T.subah ? "eve" : t < T.agle ? "morn" : t < T.rooi ? "day" : t < T.lekin ? "morn" : t < T.usDin ? "day" : t < T.duniya ? "eve" : t < T.moral ? "day" : "sunset";

// ------------------------------------------------------------------ cast (our own designs)
type Cast = { look: HLook; scale: [number, number, number] };
const SETH: Cast = { look: { skin: "#c48a5c", hair: "#1a120c", hairStyle: "short", top: "#e8b830", topStyle: "kurta", bottom: "#f2ead8", bottomStyle: "dhoti", vest: "#6a2418", turban: "#d23a1e", moustache: "#140e0a", chappal: "plain" }, scale: [1.12, 1.0, 1.12] };
const VIL1: Cast = { look: { skin: "#a87048", hair: "#2a1a10", hairStyle: "short", top: "#4a7a9a", topStyle: "kurta", bottom: "#e8e0cc", bottomStyle: "dhoti", stubble: "#2a1a10", chappal: "plain" }, scale: [1, 1, 1] };
const VIL2: Cast = { look: { skin: "#c88e64", hair: "#1a100a", hairStyle: "bun", top: "#c8487a", topStyle: "blouse", bottom: "#e88a2a", bottomStyle: "saree", pallu: "#f0a848", bindi: true }, scale: [0.95, 0.95, 0.95] };
const VIL3: Cast = { look: { skin: "#9a6a44", hair: "#d8d4cc", hairStyle: "bald", beard: "#e0dcd4", top: "#f0ead8", topStyle: "kurta", bottom: "#f0ead8", bottomStyle: "dhoti", glasses: "#2a2a2a", chappal: "plain" }, scale: [0.97, 0.97, 0.97] };
const PAPA: Cast = { look: { skin: "#b07850", hair: "#2c2622", hairStyle: "short", stubble: "#3a302a", top: "#5a7088", topStyle: "shirt", bottom: "#4a4238", bottomStyle: "pants", worn: 0.7, chappal: "torn" }, scale: [1, 1, 1] };
const BETA: Cast = { look: { skin: "#c89068", hair: "#1a1410", hairStyle: "kid", top: "#ff6a3a", topStyle: "shirt", bottom: "#2a3a5a", bottomStyle: "shorts", chappal: "plain" }, scale: [0.82, 0.82, 0.82] };

// ------------------------------------------------------------------ places
const PATH_Z = 3.0;
const STALL: V = [-4.6, 0, 5.6];
const LOAD_AT: V = [-2.6, 0, 4.2];          // donkey stands here (facing -x) while being loaded
const SIT_Z = -6.2;                          // where the donkey sits in the river
const BANK_FAR: V = [1.5, 0, -10.4];         // merchant waits on the far bank
const POST: V = [-1.7, 0, 4.9];
const COT: V = [6.6, 0, 5.8];
const groundY = (z: number) => z > -0.45 ? 0 : z > -1.4 ? lerp(0, -0.38, (-0.45 - z) / 0.95) : z > -8.7 ? -0.38 : z > -9.4 ? lerp(-0.38, 0, (-8.7 - z) / 0.7) : 0;

// ------------------------------------------------------------------ actors
type Load = { kind: SackKind; n: number; dissolve: number; soak: number; drip: number; label?: string };
type DA = { pos: V; yaw: number; p: DPose; load: Load; wet: number; show: boolean };
const dHead = (d: DA): V => {
  const nk = clamp(d.p.neck); const sit = clamp(d.p.sit);
  return add(d.pos, rotY([0, lerp(1.42, 1.03, nk) - 0.5 * sit - 0.02, lerp(0.66, 0.86, nk) + 0.12], d.yaw));
};
const dFace = (d: DA) => d.yaw + d.p.headYaw;
const salt = (n: number, dissolve = 0): Load => ({ kind: "salt", n, dissolve, soak: 0, drip: 0, label: "नमक" });
const grain = (n: number): Load => ({ kind: "grain", n, dissolve: 0, soak: 0, drip: 0 });
const cotton = (n: number, soak = 0, drip = 0): Load => ({ kind: "cotton", n, dissolve: 0, soak, drip, label: "रूई" });
const onPath = (x: number, yaw = PI / 2): { pos: V; yaw: number } => ({ pos: [x, 0, PATH_Z], yaw });
const inRiver = (z: number, x = 0): V => [x, groundY(z), z];

function donkeyAt(t: number): DA {
  const p = dRest(); p.phase = t * 5.2; p.breathe = 0.3;
  const base = (pos: V, yaw: number, load: Load, wet = 0): DA => ({ pos, yaw, p, load, wet, show: true });
  if (t < T.par) { // sepia: the "clever" donkey sits in the river, salt melting away
    p.sit = 1 - seg(t, 4.5, 5.1); p.ears = 0.8; p.eyes = 0.75; p.brow = -0.25; p.smile = 0.75; p.neck = 0.25; p.tail = 1;
    p.wink = seg(t, 1.15, 1.32) * (1 - seg(t, 1.9, 2.05)); p.phase = t * 3;
    return base(inRiver(SIT_Z), PI, salt(5, seg(t, 2.5, 4.4)));
  }
  if (t < T.truth) { // years of honest loads on the village path
    const x = -6.4 + (t - T.rew2) * 0.62;
    p.walk = 1; p.phase = t * 5.0; p.neck = 0.78; p.ears = -0.3; p.eyes = 0.7; p.brow = 0.6; p.sweat = 0.6;
    if (t > T.kyun - 0.3) { p.headYaw = 0.25 * seg(t, T.kyun - 0.3, T.kyun + 0.2); p.lookX = 0.8; }
    const o = onPath(x); return base(o.pos, o.yaw, grain(6));
  }
  if (t < T.karobaar) { const o = onPath(-7.6 + (t - T.truth) * 0.85); p.walk = 1; p.neck = 0.55; p.ears = 0.1; p.eyes = 0.85; p.brow = 0.3; return base(o.pos, o.yaw, grain(4)); }
  if (t < T.dhoop) { // loads only grow
    const n = t < T.boriyan ? 2 : 2 + 5 * clamp((t - 17.1) / 1.8);
    p.neck = lerp(0.4, 0.9, seg(t, 17.2, 18.9)); p.ears = lerp(0.4, -0.8, seg(t, 17.4, 18.8)); p.wobble = 0.6 * seg(t, 18.3, 18.8); p.brow = lerp(0.1, 0.8, seg(t, 17.4, 18.6));
    p.eyes = lerp(1, 0.65, seg(t, 17.6, 18.6)); p.phase = t * 4; return base(LOAD_AT, -PI / 2, grain(n));
  }
  if (t < T.subah) { // sun, rain, no rest
    const x = -1.2 + (t - T.dhoop) * 0.72;
    p.walk = t < T.aaram ? 1 : 0.75; p.phase = t * (t < T.aaram ? 5.0 : 3.8); p.neck = t < T.baarish ? 0.8 : 0.95;
    p.sweat = t < T.baarish ? 1 : 0; p.mouth = t < T.baarish ? 0.45 * (0.5 + 0.5 * Math.sin(t * 9)) : 0; p.eyes = t < T.aaram ? 0.62 : 0.42; p.brow = 0.75;
    p.ears = t < T.baarish ? -0.2 : -1; p.wobble = t > T.aaram ? 0.25 : 0;
    const o = onPath(x); return base(o.pos, o.yaw, grain(7), t >= T.baarish && t < T.aaram ? 1 : 0);
  }
  if (t < T.nadi1) { // the salt morning
    const n = 5 * clamp((t - 24.9) / 2.3);
    p.neck = lerp(0.5, 0.95, seg(t, T.bhaari - 0.2, T.bhaari + 0.4)); p.wobble = 0.7 * seg(t, T.bhaari - 0.1, T.bhaari + 0.3); p.eyes = lerp(0.85, 0.35, seg(t, T.bhaari - 0.1, T.bhaari + 0.4));
    p.brow = lerp(0.3, 1, seg(t, T.bhaari - 0.2, T.bhaari + 0.3)); p.sweat = seg(t, T.bhaari, T.bhaari + 0.5); p.ears = lerp(0.2, -0.9, seg(t, T.bhaari - 0.2, T.bhaari + 0.4)); p.mouth = 0.4 * seg(t, T.bhaari, T.bhaari + 0.3);
    return base(LOAD_AT, -PI / 2, salt(n));
  }
  if (t < T.utha) { // crossing: legs give way, it sits
    const z = lerp(-3.0, SIT_Z, seg(t, T.nadi1, 32.2));
    p.walk = 1 - seg(t, 31.6, 32.3); p.phase = t * 4.6; p.wobble = seg(t, 30.6, 31.1) * (1 - 0.6 * seg(t, 32.4, 32.9)); p.sit = seg(t, 32.25, 32.85);
    p.neck = 0.9; p.eyes = lerp(0.55, 0.3, seg(t, 32.2, 32.8)); p.brow = 0.9; p.sweat = 1; p.ears = -0.9; p.mouth = 0.35;
    return base(inRiver(z), PI, salt(5));
  }
  if (t < T.agle) { // gets up: the load is light, first time
    const dis = seg(t, 33.0, 35.1);
    p.sit = 1 - seg(t, T.utha, 34.0); p.ears = lerp(-0.6, 1, seg(t, 34.3, 34.9)); p.eyes = 1; p.brow = lerp(0.6, -0.1, seg(t, 34.3, 35.0)); p.neck = lerp(0.8, 0.25, seg(t, 34.2, 35.2));
    p.smile = 0.85 * seg(t, 35.0, 35.8); p.sparkle = seg(t, 35.0, 35.6); p.tail = 1;
    const z = lerp(SIT_Z, -10.1, seg(t, T.manzil, 39.2));
    p.walk = seg(t, 35.6, 36.0) * 0.6; p.trot = seg(t, 35.8, 36.2) * 0.6; p.phase = t * 4.2;
    return base(inRiver(z, lerp(0, -0.3, seg(t, 36, 39))), PI, salt(5, dis));
  }
  if (t < T.socho) { // day 2: on purpose
    const z = lerp(-4.6, SIT_Z, seg(t, T.agle, 40.9));
    p.walk = 1 - seg(t, 40.6, 41.0); p.phase = t * 4.6; p.sit = seg(t, 41.0, 41.6); p.eyes = 1 - 0.85 * seg(t, 41.5, 42.0); p.smile = 0.45 * seg(t, 41.6, 42.2);
    p.neck = 0.5; p.ears = 0.2; p.brow = 0.35;
    return base(inRiver(z), PI, salt(5, seg(t, 42.0, 44.6)));
  }
  if (t < T.yaad) { // memory: all those years
    const x = 1.6 + (t - T.socho) * 0.66; const o = onPath(x);
    p.walk = 1; p.phase = t * 4.8; p.neck = 0.92; p.ears = -0.7; p.eyes = 0.55; p.brow = 0.8; p.sweat = 0.8; p.wobble = 0.15;
    return base(o.pos, o.yaw, grain(7));
  }
  if (t < T.rooi) { // back in the river: it only wanted the master to see
    p.sit = 1; p.neck = lerp(0.6, 0.85, seg(t, T.bhaagna, 52.4)); p.ears = t < T.bhaagna ? 0 : lerp(-0.7, 0.2, seg(t, T.chahta + 0.4, 54.2));
    p.eyes = t < T.bhaagna ? 0.85 : lerp(0.55, 0.9, seg(t, T.chahta, 54)); p.brow = 0.8; p.phase = t * 3;
    p.headYaw = -0.4 * seg(t, T.chahta, 53.8); p.lookX = -0.8 * seg(t, T.chahta, 53.8); p.sparkle = 0.6 * seg(t, 53.8, 54.6); p.sweat = seg(t, T.thakan2 - 0.2, T.thakan2 + 0.3);
    p.tear = 0.35 * seg(t, 55.0, 56.5);
    return base(inRiver(SIT_Z), PI, salt(5, 1));
  }
  if (t < T.lekin) { // the cotton morning: it feels light, it is happy
    const n = 5 * clamp((t - 57.5) / 2.0);
    const happy = seg(t, T.khush, T.khush + 0.6);
    p.ears = lerp(-0.4, 1, happy); p.smile = 0.9 * happy; p.sparkle = happy; p.eyes = lerp(0.7, 1, happy); p.brow = lerp(0.5, -0.1, happy); p.neck = lerp(0.6, 0.2, happy); p.tail = happy;
    const hop = t > 62.9 && t < 63.85 ? Math.abs(Math.sin((t - 62.9) * PI * 2.1)) * 0.12 : 0;
    if (t > T.laga) { p.headYaw = 0.55 * seg(t, T.laga, 64.5); p.lookX = 0.8 * seg(t, T.laga, 64.5); p.headPitch = -0.15 * seg(t, T.laga, 64.5); p.eyes = 1 - 0.4 * seg(t, 65.0, 65.6) * (1 - seg(t, 66.8, 67.2)); }
    p.phase = t * 4;
    return base(add(LOAD_AT, [0, hop, 0]), -PI / 2, cotton(n));
  }
  if (t < T.kinaare) { // the cotton drinks the river
    const z = lerp(-3.4, SIT_Z, seg(t, T.lekin, 69.6));
    const soak = seg(t, T.sokh, 71.6);
    p.walk = 1 - seg(t, 69.3, 69.7); p.trot = 0.5 * (1 - seg(t, 69.0, 69.5)); p.phase = t * 4.6; p.sit = seg(t, 69.5, 69.95);
    p.smile = 0.8 * (1 - seg(t, 70.4, 71.0)); p.ears = lerp(0.9, -0.9, seg(t, 70.6, 72.0)); p.eyes = 1; p.brow = lerp(-0.1, 1, seg(t, 70.8, 71.8)); p.mouth = 0.6 * seg(t, 71.6, 72.2);
    p.neck = lerp(0.3, 0.8, seg(t, 71.4, 73.5)); p.struggle = seg(t, 74.6, 75.2) * (1 - seg(t, 78.6, 79.0)); p.sweat = seg(t, 73.0, 74.0); p.tear = seg(t, 76.5, 78.5) * 0.6;
    if (t > 75.2) p.sit = 1 - 0.35 * Math.max(0, Math.sin((t - 75.2) * 2.6));
    const sink = -0.13 * seg(t, 72.4, 74.3);
    return base(add(inRiver(z), [0, sink, 0]), PI, cotton(5, soak, seg(t, 71.0, 72.0)), soak);
  }
  if (t < T.usDin) { // out on the bank; hope, the smile, the truth
    const z = lerp(SIT_Z, -9.45, seg(t, T.kinaare, 80.4));
    p.walk = 0.7 * (1 - seg(t, 80.2, 80.6)); p.phase = t * 3.6; p.wobble = 0.8 * (1 - seg(t, 80.5, 81.2)) + 0.2; p.sit = 0.25 * (1 - seg(t, 79.0, 79.6));
    const look = seg(t, 80.5, 81.3);
    p.headYaw = -0.85 * look; p.lookX = -0.9 * look;
    p.neck = lerp(0.95, 0.35, seg(t, T.ummeed, 81.6)); p.headPitch = -0.2 * seg(t, T.ummeed, 81.6); p.ears = lerp(-0.8, 0.3, seg(t, T.ummeed, 81.8)); p.sparkle = seg(t, 81.0, 81.8) * (1 - seg(t, T.tab, 87));
    p.eyes = 1; p.brow = lerp(0.6, 0.2, seg(t, T.ummeed, 81.6));
    if (t > T.tab) { const k = seg(t, T.tab, 87.2); p.brow = lerp(0.2, 1, k); p.ears = lerp(0.3, -1, seg(t, 87, 89)); p.neck = lerp(0.35, 0.8, seg(t, 89.5, 91.3)); p.headPitch = -0.2 * (1 - seg(t, 89.5, 91)); p.eyes = 1 - 0.35 * seg(t, 90.2, 91.2); }
    p.tear = 0.25 * seg(t, 81.6, 82.6) + 0.75 * seg(t, 87.5, 90.0); p.sweat = 0.4 * (1 - seg(t, 81, 82));
    return base(inRiver(z), PI, cotton(5, 1, 1 - seg(t, 84, 90) * 0.6), 1);
  }
  if (t < T.duniya) { // never sat in the river again
    const z = lerp(-2.6, -8.2, clamp((t - T.usDin) / 7.2));
    p.walk = 1; p.phase = t * 4.2; p.neck = 0.95; p.ears = -0.85; p.eyes = t < T.khatm ? 0.55 : lerp(0.55, 0.3, seg(t, T.khatm, 98.4)); p.brow = 0.8;
    return base(inRiver(z), PI, salt(6));
  }
  if (t < T.moral) { // alone at the post while the village praises the merchant
    p.neck = 1; p.ears = -1; p.eyes = 0.3; p.brow = 0.9; p.tear = 0.4; p.phase = t * 2;
    return base([-1.0, 0, 4.3], -PI / 2 - 0.25, grain(6));
  }
  // final shot: walking beside the father at sunset
  const x = -0.8 + (t - T.bhaari3) * 0.5;
  p.walk = 1; p.phase = t * 4.4; p.neck = 0.8; p.ears = -0.4; p.eyes = 0.7; p.brow = 0.5;
  return { ...base([x, 0, 1.15], PI / 2, grain(5)), show: t >= T.bhaari3 };
}

type HA = Act & { cast: Cast; show: boolean; umbrella?: boolean };
const hBase = (cast: Cast, pos: V, yaw: number, p: HPose, show = true): HA => ({ pos, yaw, p, s: cast.scale[1], cast, show });
const handsOnHips = (p: HPose) => { p.armL = [0.25, -0.6]; p.armR = [0.25, 0.6]; p.elbowL = -1.7; p.elbowR = -1.7; };
const lifting = (p: HPose, t: number, k: number) => { const c = 0.5 + 0.5 * Math.sin(t * 7.5); p.armL = [lerp(-0.6, -2.5, c * k), 0.25]; p.armR = [lerp(-0.6, -2.5, c * k), -0.25]; p.elbowL = -0.6; p.elbowR = -0.6; p.spine = 0.15 * (1 - c); };

function sethAt(t: number, d: DA): HA {
  const p = hRest(); p.phase = t * 5.5;
  const watch = (pos: V) => { const y = yawTo(pos, d.pos); return hBase(SETH, pos, y, p); };
  if (t < T.par) { handsOnHips(p); p.anger = 0.5; p.brow = -0.5; p.smile = -0.4; p.headRoll = 0.1 * Math.sin(t * 2); return watch(BANK_FAR); }
  if (t < T.karobaar) {
    if (t < T.truth) return { ...hBase(SETH, [0, 0, 0], 0, p), show: false };
    p.walk = 1; const o = onPath(d.pos[0] + 2.0); p.smile = 0.3; return hBase(SETH, o.pos, o.yaw, p);
  }
  if (t < T.boriyan) { // counting coins
    p.armL = [-0.75, 0.18]; p.armR = [-0.75, -0.18]; p.elbowL = -1.25; p.elbowR = -1.25 + 0.2 * Math.sin(t * 9); p.headPitch = 0.35 * (1 - seg(t, 15.7, 16.1)); p.smile = 0.9; p.eyes = 0.9;
    return hBase(SETH, add(STALL, [0, 0, 0.45]), PI, p);
  }
  if (t < T.dhoop) { lifting(p, t, seg(t, 16.9, 17.2) * (1 - seg(t, 18.9, 19.1))); p.smile = 0.5; return hBase(SETH, [-2.6, 0, 5.15], PI, p); }
  if (t < T.subah) {
    p.walk = 1; const o = onPath(d.pos[0] + 2.1); p.smile = 0.2;
    if (t >= T.baarish && t < T.aaram) { p.armR = [-1.25, -0.15]; p.elbowR = -1.4; return { ...hBase(SETH, o.pos, o.yaw, p), umbrella: true }; }
    return hBase(SETH, o.pos, o.yaw, p);
  }
  if (t < T.nadi1) { lifting(p, t, seg(t, 24.8, 25.1) * (1 - seg(t, 27.4, 27.7))); p.smile = 0.3; return hBase(SETH, [-2.6, 0, 5.15], PI, p); }
  if (t < T.socho) { // far bank, watching; day 2 he catches on
    handsOnHips(p); p.smile = 0.1;
    if (t > T.samajh) { const k = seg(t, T.samajh, 42.6); p.anger = 0.8 * k; p.brow = -0.9 * k; p.eyes = 1 - 0.35 * k; p.smile = -0.4 * k;
      if (t > T.chalaaki - 0.3) { p.armR = [-1.5, -0.15]; p.elbowR = -0.1; } }
    return watch(BANK_FAR);
  }
  if (t < T.yaad) { p.walk = 1; const o = onPath(d.pos[0] + 2.2); return hBase(SETH, o.pos, o.yaw, p); }
  if (t < T.rooi) { handsOnHips(p); p.anger = 0.5; p.brow = -0.6; return watch(BANK_FAR); }
  if (t < T.lekin) { // loads cotton with a sly smile, then pats the donkey
    if (t < 60.2) lifting(p, t, seg(t, 57.5, 57.8) * (1 - seg(t, 59.6, 60.0)));
    p.smile = 0.75 * seg(t, 58.6, 59.3); p.brow = -0.45 * seg(t, 58.6, 59.3); p.eyes = 1 - 0.25 * seg(t, 58.6, 59.3);
    if (t > T.laga) { const k = seg(t, T.laga + 0.2, 64.6) * (1 - seg(t, 67.6, 68.2)); p.armR = [lerp(0, -1.75, k), lerp(-0.1, 0.35, k)]; p.elbowR = lerp(-0.15, -0.35 + 0.25 * Math.sin(t * 8), k); p.headYaw = 0.5 * seg(t, 65.2, 65.8); p.headPitch = -0.08; }
    return hBase(SETH, [-2.75, 0, 5.15], PI - 0.35, p);
  }
  if (t < T.duniya) { // smug on the far bank
    handsOnHips(p); const k = seg(t, 72.5, 74.5); p.smile = 0.5 * k; p.brow = -0.3 * k;
    if (t > T.kinaare) { p.armL = [0.5, -0.25]; p.armR = [0.5, 0.25]; p.elbowL = -2.2; p.elbowR = -2.2; }
    if (t > T.magar) { const m = seg(t, T.magar, T.muskura + 0.2); p.smile = lerp(0.5, 1, m); p.brow = lerp(-0.3, -0.6, m); p.eyes = lerp(1, 0.7, m); p.headPitch = -0.12 * m; }
    return watch([1.5, 0, -10.6]);
  }
  if (t < T.moral) { // the village praises his cleverness
    p.smile = 1; p.spine = -0.1; p.headPitch = -0.12; p.armL = [-0.5, -0.7]; p.armR = [-0.5, 0.7]; p.elbowL = -0.6; p.elbowR = -0.6;
    return hBase(SETH, [-4.5, 0, 4.55], PI + 0.15, p);
  }
  return { ...hBase(SETH, [0, 0, 0], 0, p), show: false };
}

function villagersAt(t: number): HA[] {
  if (t < T.duniya || t >= T.moral) return [];
  const clap = (k: number) => { const p = hRest(); const c = Math.sin(t * 15 + k) * 0.22; p.armL = [-1.25, -0.28 + c]; p.armR = [-1.25, 0.28 - c]; p.elbowL = -1.35; p.elbowR = -1.35; p.smile = 0.9; p.eyes = 0.9; return p; };
  const at = (c: Cast, pos: V, k: number) => hBase(c, pos, yawTo(pos, [-4.5, 0, 4.55]), clap(k));
  return [at(VIL1, [-5.7, 0, 3.55], 0), at(VIL2, [-3.4, 0, 3.4], 1.3), at(VIL3, [-4.75, 0, 2.95], 2.1)];
}

function papaAt(t: number): HA {
  const p = hRest(); p.phase = t * 5.0;
  if (t < T.moral) return { ...hBase(PAPA, [0, 0, 0], 0, p), show: false };
  const carry = () => { p.armL = [-2.45, -0.35]; p.armR = [-2.45, 0.35]; p.elbowL = -1.95; p.elbowR = -1.95; p.spine = 0.3; p.eyes = 0.65; p.brow = 0.6; p.smile = -0.2; };
  if (t < T.farz) { const a: V = [2.4, 0, 3.0], b: V = [5.75, 0, 4.75]; const k = clamp((t - T.moral) / 4.3); carry(); p.walk = 1; return hBase(PAPA, lerp3(a, b, k), yawTo(a, b), p); }
  if (t < T.bahaana) { const k = seg(t, T.farz, 109.6); p.armL = [lerp(-2.45, -0.3, k), -0.2]; p.armR = [lerp(-2.45, -0.3, k), 0.2]; p.elbowL = lerp(-1.95, -0.3, k); p.elbowR = lerp(-1.95, -0.3, k); p.spine = lerp(0.3, 0.1, k);
    p.headYaw = 0.5 * seg(t, 109.8, 110.4); p.eyes = 0.75; p.brow = 0.5; p.smile = 0.15 * seg(t, 110, 110.6); return hBase(PAPA, [5.75, 0, 4.75], 0.6, p); }
  if (t < T.bhaari3) { // sits on the cot, wipes the sweat
    const k = seg(t, T.bahaana, 111.8); p.sit = 0.62 * k; p.spine = 0.18;
    const w = seg(t, 111.9, 112.3) * (1 - seg(t, 113.6, 114.1)); p.armR = [lerp(-0.2, -2.35, w), lerp(-0.1, -0.35, w)]; p.elbowR = lerp(-0.4, -2.2, w) + 0.15 * Math.sin(t * 7) * w;
    p.armL = [-0.15, 0.15]; p.elbowL = -0.9; p.eyes = lerp(0.7, 0.35, seg(t, T.aasaan, 114.2)); p.brow = 0.7; p.headPitch = 0.15 * seg(t, 113, 114.4); p.smile = -0.15;
    return hBase(PAPA, lerp3([5.75, 0, 4.75], [6.05, 0, 5.72], k), lerp(0.6, PI, k), p);
  }
  carry(); p.walk = 1; const x = 0.1 + (t - T.bhaari3) * 0.5; return hBase(PAPA, [x, 0, 1.75], PI / 2, p);
}

function betaAt(t: number): HA {
  const p = hRest();
  if (t < T.moral || t >= T.bhaari3) return { ...hBase(BETA, [0, 0, 0], 0, p), show: false };
  p.sit = 0.62; p.headPitch = 0.38; p.armL = [-0.95, 0.12]; p.armR = [-0.95, -0.12]; p.elbowL = -1.55; p.elbowR = -1.55; p.eyes = 0.8; p.lookY = -0.6; p.smile = 0.35 * Math.max(0, Math.sin(t * 1.7));
  if (t > T.bahaana) { const k = seg(t, 111.4, 111.9) * (1 - seg(t, 112.9, 113.3)); p.lookY = lerp(-0.6, 1, k); p.headRoll = 0.22 * k; p.headPitch = lerp(0.38, 0.1, k); p.smile = -0.35 * k; p.brow = -0.3 * k; p.headYaw = -0.3 * k; }
  return hBase(BETA, [7.15, 0, 5.85], PI, p);
}

type World = { t: number; d: DA; seth: HA; vil: HA[]; papa: HA; beta: HA };
const worldAt = (t: number): World => { const d = donkeyAt(t); return { t, d, seth: sethAt(t, d), vil: villagersAt(t), papa: papaAt(t), beta: betaAt(t) }; };

// ------------------------------------------------------------------ cameras
type Shot = [number, (t: number, w: World) => Cam];
const C = (pos: V, target: V, fov = 40, roll = 0): Cam => ({ pos, target, fov, roll });
const SHOTS: Shot[] = [
  [0, (t, w) => C(lerp3([0.9, 0.95, -9.0], [0.7, 0.9, -8.5], seg(t, 0, 2.4)), add(dHead(w.d), [0, -0.3, 0]), 40)],
  [2.4, (t) => C(lerp3([3.6, 1.5, -3.8], [3.2, 1.3, -4.2], seg(t, 2.4, 5.4)), [0.2, 0.5, -6.6], 46)],
  [T.rew2, (t, w) => C([w.d.pos[0] + 3.0, 1.05, 4.7], [w.d.pos[0] + 0.35, 1.0, PATH_Z], 42)],
  [9.84, (t, w) => { const h = dHead(w.d); return C(add(h, rotY([0.35, 0.18, 1.5 - 0.15 * seg(t, 9.84, 11.7)], w.d.yaw)), add(h, [0, 0.12, 0]), 38); }],
  [T.truth, (t, w) => C([w.d.pos[0] + 1.0, 1.55, -0.35], [w.d.pos[0] + 1.0, 1.0, PATH_Z], 50)],
  [T.karobaar, (t) => C(lerp3([-4.1, 1.55, 3.85], [-4.2, 1.5, 4.15], seg(t, 14.6, 16.5)), [-4.55, 1.2, 5.6], 40)],
  [T.boriyan, (t) => C(lerp3([-1.8, 1.35, 0.6], [-2.0, 1.4, 0.9], seg(t, 16.5, 19.1)), [-2.65, 1.05, 4.3], 50)],
  [T.dhoop, (t, w) => C([w.d.pos[0] + 2.6, 0.5, PATH_Z + 0.75], [w.d.pos[0], 1.15, PATH_Z], 44)],
  [T.baarish, (t, w) => C([w.d.pos[0] + 1.3, 1.65, -0.45], [w.d.pos[0] + 1.0, 1.0, PATH_Z], 50, 0.04)],
  [T.aaram, (t, w) => { const h = dHead(w.d); return C(add(h, rotY([0.75, 0.1, 1.7], w.d.yaw)), add(h, [0, -0.2, 0]), 42); }],
  [T.subah, (t) => C(lerp3([-0.9, 1.5, 1.25], [-1.1, 1.45, 1.6], seg(t, 24.3, 27.1)), [-2.6, 1.1, 4.45], 46)],
  [27.05, (t, w) => { const h = dHead(w.d); return C(add(h, rotY([0.25, 0.05, 1.3], w.d.yaw)), add(h, [0, -0.05, 0]), 38); }],
  [T.nadi1, (t, w) => C([3.6, 1.15, w.d.pos[2] + 1.2], [0, 0.55, w.d.pos[2]], 46)],
  [30.74, (t, w) => C([1.0, 0.22, w.d.pos[2] + 0.95], [0, 0.12, w.d.pos[2] + 0.05], 42)],
  [31.9, (t) => C(lerp3([0.75, 0.85, -8.6], [0.7, 0.8, -8.4], seg(t, 31.9, 33.2)), [0, 0.45, SIT_Z], 42)],
  [T.utha - 0.18, (t, w) => C(lerp3([0.55, 0.95, -8.0], [1.4, 1.75, -9.0], seg(t, 34.4, 35.6)), lerp3(add(dHead(w.d), [0, -0.2, 0]), [0, 0.2, SIT_Z], seg(t, 34.4, 35.6)), 40)],
  [T.manzil, (t, w) => C([1.9, 1.15, -12.3], [w.d.pos[0], 0.75, w.d.pos[2]], 44)],
  [T.agle, (t) => C(lerp3([3.4, 1.2, -5.1], [3.1, 1.1, -5.4], seg(t, 39.3, 42)), [0.2, 0.45, -6.0], 46)],
  [T.samajh, (t, w) => faceCam(headOf(w.seth), w.seth.yaw, 1.6 - 0.15 * seg(t, 42, 44.6), 0.2, 0.05, 36)],
  [T.socho, (t, w) => C([w.d.pos[0] + 2.4, 1.2, 1.55], [w.d.pos[0], 1.0, PATH_Z], 44)],
  [T.yaad, (t, w) => { const h = dHead(w.d); return C(add(h, rotY([0.3, 0.22, 1.45], dFace(w.d))), add(h, [0, 0.1, 0]), 38); }],
  [T.bhaagna, (t, w) => { const h = dHead(w.d); return C(add(h, rotY([-0.3, 0.0, 1.2], dFace(w.d))), add(h, [0, -0.02, 0]), 38); }],
  [T.chahta, (t, w) => { const h = dHead(w.d); return C(add(h, [0.45, 0.3, 0.95]), [1.4, 1.2, -10.2], 40); }],
  [T.rooi, (t) => C(lerp3([-0.6, 1.45, 1.6], [-0.85, 1.4, 1.9], seg(t, 57.2, 59.1)), [-2.65, 1.1, 4.45], 46)],
  [T.smirk, (t, w) => faceCam(headOf(w.seth), w.seth.yaw, 1.3, -0.4, 0.05, 34)],
  [T.khush, (t, w) => { const h = dHead(w.d); return C(add(h, rotY([0.45, 0.12, 1.7], w.d.yaw)), add(h, [0, -0.08, 0]), 40); }],
  [T.laga, (t) => C(lerp3([-1.4, 1.45, 2.15], [-1.6, 1.5, 2.5], seg(t, 63.9, 68.4)), [-2.95, 1.25, 4.6], 44)],
  [T.lekin, (t, w) => C([3.3, 1.2, w.d.pos[2] + 0.8], [0, 0.5, w.d.pos[2]], 46)],
  [69.9, (t) => C(lerp3([1.3, 0.8, -5.5], [1.15, 0.72, -5.7], seg(t, 69.9, 72)), [0.1, 0.42, SIT_Z], 42)],
  [T.dekhte, (t, w) => C(lerp3([0.6, 0.78, -7.95], [0.45, 0.7, -7.6], seg(t, 72, 74.9)), add(dHead(w.d), [0, -0.18, 0]), 40)],
  [T.jis, (t) => C(lerp3([2.2, 4.4, -3.6], [1.6, 3.6, -4.2], seg(t, 75, 79)), [0, 0, -6.4], 46)],
  [T.kinaare, (t, w) => C([1.6, 0.55, -11.9], [w.d.pos[0], 0.65, w.d.pos[2]], 44)],
  [T.ummeed, (t, w) => { const h = dHead(w.d); return C(add(h, rotY([0.3, -0.04, 1.35], dFace(w.d))), add(h, [0, 0.02, 0]), 36); }],
  [T.magar, (t, w) => { const h = headOf(w.seth); return C(add(h, rotY([0.3, -0.55, 1.05 - 0.15 * seg(t, 84, 86)], w.seth.yaw)), add(h, [0, 0.05, 0]), 36); }],
  [T.tab, (t, w) => { const h = dHead(w.d); return C(add(h, rotY([-0.25, 0.05, 1.55 - 0.4 * seg(t, 86, 91.6)], dFace(w.d))), add(h, [0, 0.02, 0]), 38); }],
  [T.usDin, (t, w) => C([3.9, 0.95, w.d.pos[2] + 1.0], [0, 0.6, w.d.pos[2]], 46)],
  [T.bojhKam, (t, w) => C([1.15, 1.8, w.d.pos[2] + 0.35], [0, 1.15, w.d.pos[2] + 0.05], 42)],
  [T.aaram2, (t, w) => { const h = dHead(w.d); return C(add(h, rotY([0.25, 0.08, 1.35], w.d.yaw)), add(h, [0, 0.05, 0]), 38); }],
  [T.duniya, (t) => C(lerp3([-3.55, 1.55, 0.6], [-3.75, 1.5, 0.9], seg(t, 98.9, 102)), [-4.45, 1.25, 4.1], 46)],
  [T.kisiNe, (t, w) => C(lerp3([-3.7, 1.5, 0.9], [-0.4, 1.3, 1.9], seg(t, 102.1, 103.3)), lerp3([-4.4, 1.25, 4.1], add(dHead(w.d), [0, -0.1, 0]), seg(t, 102.1, 103.3)), 44)],
  [T.moral, (t, w) => C([w.papa.pos[0] - 0.4, 1.35, w.papa.pos[2] + 3.1], [w.papa.pos[0], 1.15, w.papa.pos[2]], 44)],
  [T.farz, (t, w) => { const h = headOf(w.beta); return C(add(h, rotY([-0.32, 0.2, -0.78], w.beta.yaw)), [5.9, 0.95, 4.8], 40); }],
  [T.bahaana, (t) => C(lerp3([6.65, 1.05, 3.7], [6.65, 1.0, 3.95], seg(t, 111, 113)), [6.65, 0.92, 5.8], 44)],
  [T.aasaan, (t, w) => faceCam(headOf(w.papa), w.papa.yaw, 1.3 - 0.15 * seg(t, 113, 115.3), 0.2, 0.0, 36)],
  [T.bhaari3, (t) => C(lerp3([0.6, 0.95, 5.4], [1.4, 2.5, 6.6], seg(t, 115.5, 121)), [lerp(-0.2, 1.6, seg(t, 115.3, 121)), 0.95, 1.4], 46)],
];
const camAt = (t: number, w: World): Cam => { let s = SHOTS[0]; for (const x of SHOTS) if (t >= x[0]) s = x; return s[1](t, w); };
const CUTS = SHOTS.map((s) => s[0]).filter((x) => x > 0.1 && x !== T.rew2);
const shakeAt = (t: number) => Math.max(0, 1 - Math.abs(t - T.bhaari2) / 0.35) + 0.5 * Math.max(0, 1 - Math.abs(t - T.baith1) / 0.3) + 0.4 * Math.max(0, 1 - Math.abs(t - T.bhaari) / 0.3);

// ------------------------------------------------------------------ props and sets
const Hut: React.FC<{ at: V; yaw?: number; s?: number }> = ({ at, yaw = 0, s = 1 }) => {
  const wall = useMemo(() => new THREE.MeshStandardMaterial({ map: mudTex(2, "#b88a5c"), roughness: 0.95, color: "#ffffff" }), []);
  const roof = useMemo(() => new THREE.MeshStandardMaterial({ map: strawTex(3), roughness: 1, color: "#ffffff" }), []);
  return (
    <group position={at} rotation={[0, yaw, 0]} scale={s}>
      <mesh material={wall} position={[0, 0.85, 0]}><cylinderGeometry args={[1.3, 1.35, 1.7, 24]} /></mesh>
      <mesh material={roof} position={[0, 2.25, 0]}><coneGeometry args={[1.8, 1.35, 24]} /></mesh>
      <mesh position={[0, 0.7, -1.31]}><boxGeometry args={[0.62, 1.3, 0.06]} /><meshStandardMaterial color="#2a1a10" roughness={0.9} /></mesh>
      <mesh position={[0, 1.38, -1.33]}><boxGeometry args={[0.74, 0.08, 0.06]} /><meshStandardMaterial color="#6a4a2a" roughness={0.9} /></mesh>
    </group>
  );
};
const Stall: React.FC = () => {
  const wood = useMemo(() => new THREE.MeshStandardMaterial({ map: woodTex(), roughness: 0.85, color: "#ffffff" }), []);
  return (
    <group position={STALL}>
      {[[-1, -0.55], [1, -0.55], [-1, 0.65], [1, 0.65]].map(([x, z], k) => <mesh key={k} material={wood} position={[x, 1.1, z]}><cylinderGeometry args={[0.05, 0.06, 2.2, 8]} /></mesh>)}
      <mesh position={[0, 2.22, 0.05]} rotation={[0.18, 0, 0]}><boxGeometry args={[2.35, 0.05, 1.6]} /><meshStandardMaterial map={clothTex("#c8402a", 0)} color="#ffffff" roughness={0.9} /></mesh>
      {[-0.8, -0.27, 0.27, 0.8].map((x, k) => <mesh key={"st" + k} position={[x, 2.25, 0.05]} rotation={[0.18, 0, 0]}><boxGeometry args={[0.16, 0.055, 1.62]} /><meshStandardMaterial color="#f0e4c8" roughness={0.9} /></mesh>)}
      <mesh material={wood} position={[0, 0.46, -0.4]}><boxGeometry args={[2.1, 0.92, 0.55]} /></mesh>
      <mesh position={[0, 0.94, -0.4]}><boxGeometry args={[2.15, 0.04, 0.6]} /><meshStandardMaterial color="#7a4a24" roughness={0.7} /></mesh>
      {[[-0.75, 0.3], [-0.35, 0.35], [0.6, 0.3]].map(([x, z], k) => <group key={"sk" + k} position={[x, 0.25, z]}><mesh scale={[0.22, 0.27, 0.2]}><sphereGeometry args={[1, 16, 12]} /><meshStandardMaterial map={clothTex("#c8a878", 0.6)} color="#ffffff" roughness={1} /></mesh></group>)}
    </group>
  );
};
const Coins: React.FC<{ t: number }> = ({ t }) => {
  const gold = plainMat("#e8b030", 0.25, 0.9);
  const g = seg(t, T.coins, 16.4);
  return (
    <group position={[STALL[0] + 0.15, 0.97, STALL[2] - 0.45]}>
      {[[-0.18, 0.02, 3, 9], [0.02, -0.04, 2, 12], [0.22, 0.03, 1, 7]].map(([x, z, a, b], k) => { const n = Math.round(lerp(a, b, g)); return <group key={k} position={[x, 0, z]}>{Array.from({ length: n }, (_, j) => <mesh key={j} material={gold} position={[0.004 * Math.sin(j * 2.1), 0.012 + j * 0.016, 0]}><cylinderGeometry args={[0.045, 0.045, 0.014, 18]} /></mesh>)}</group>; })}
    </group>
  );
};
const Post: React.FC = () => <group position={POST}><mesh position={[0, 0.6, 0]}><cylinderGeometry args={[0.06, 0.07, 1.2, 8]} /><meshStandardMaterial map={woodTex()} color="#ffffff" roughness={0.9} /></mesh></group>;
const Cot: React.FC = () => {
  const wood = useMemo(() => new THREE.MeshStandardMaterial({ map: woodTex(), roughness: 0.85, color: "#ffffff" }), []);
  return (
    <group position={COT}>
      {[[-0.92, -0.42], [0.92, -0.42], [-0.92, 0.42], [0.92, 0.42]].map(([x, z], k) => <mesh key={k} material={wood} position={[x, 0.2, z]}><cylinderGeometry args={[0.04, 0.035, 0.42, 8]} /></mesh>)}
      {[-0.42, 0.42].map((z, k) => <mesh key={"r" + k} material={wood} position={[0, 0.4, z]}><boxGeometry args={[1.95, 0.06, 0.06]} /></mesh>)}
      {[-0.92, 0.92].map((x, k) => <mesh key={"c" + k} material={wood} position={[x, 0.4, 0]}><boxGeometry args={[0.06, 0.06, 0.9]} /></mesh>)}
      <mesh position={[0, 0.41, 0]}><boxGeometry args={[1.8, 0.02, 0.8]} /><meshStandardMaterial map={ropeTex(6)} color="#ffffff" roughness={1} /></mesh>
    </group>
  );
};
const Umbrella: React.FC<{ at: V; yaw: number }> = ({ at, yaw }) => {
  const o = add(at, rotY([0.2, 0, 0.12], yaw));
  return (
    <group position={o}>
      <mesh position={[0, 1.55, 0]}><cylinderGeometry args={[0.012, 0.012, 1.0, 6]} /><meshStandardMaterial color="#3a2a1a" /></mesh>
      <mesh position={[0, 2.1, 0]}><coneGeometry args={[0.62, 0.3, 16, 1, true]} /><meshStandardMaterial color="#1e2230" roughness={0.6} side={THREE.DoubleSide} /></mesh>
    </group>
  );
};
const PapaSack: React.FC<{ a: HA; t: number }> = ({ a, t }) => {
  const off = t >= T.farz && t < T.bhaari3 ? null : rotY([0, 1.42, -0.3], a.yaw);
  const on = off ? add(a.pos, off) : ([5.7, 0.28, 5.15] as V);
  return (
    <group position={on} rotation={[0, a.yaw, 0]}>
      <mesh scale={[0.3, 0.26, 0.2]}><sphereGeometry args={[1, 18, 14]} /><meshStandardMaterial map={clothTex("#b8946a", 0.6)} color="#ffffff" roughness={1} /></mesh>
      <mesh position={[0.18, 0.2, 0.05]} scale={[0.16, 0.13, 0.13]}><sphereGeometry args={[1, 14, 10]} /><meshStandardMaterial map={clothTex("#5a7a9a", 0.4)} color="#ffffff" roughness={1} /></mesh>
      <mesh position={[-0.17, 0.18, 0.02]} scale={[0.15, 0.12, 0.13]}><sphereGeometry args={[1, 14, 10]} /><meshStandardMaterial map={clothTex("#9a4a3a", 0.4)} color="#ffffff" roughness={1} /></mesh>
    </group>
  );
};
const Phone: React.FC<{ a: HA }> = ({ a }) => {
  const p = add(a.pos, rotY([0, 0.74, 0.27], a.yaw));
  return (
    <group position={p} rotation={[0, a.yaw, 0]}>
      <group rotation={[-0.95, 0, 0]}>
        <mesh><boxGeometry args={[0.075, 0.14, 0.01]} /><meshStandardMaterial color="#14161c" roughness={0.3} /></mesh>
        <mesh position={[0, 0, 0.006]}><planeGeometry args={[0.066, 0.128]} /><meshBasicMaterial color="#9fd8ff" /></mesh>
        <mesh position={[0, 0, 0.09]}><sphereGeometry args={[0.12, 12, 8]} /><meshBasicMaterial color="#8fd0ff" transparent opacity={0.12} depthWrite={false} /></mesh>
      </group>
    </group>
  );
};
const SaltCloud: React.FC<{ d: DA }> = ({ d }) => {
  const k = d.load.kind === "salt" ? d.load.dissolve : 0;
  if (k <= 0.01 || k >= 0.999 || d.pos[2] > -1.4) return null;
  return (
    <group position={[d.pos[0], WY + 0.012, d.pos[2]]}>
      <mesh rotation={[-PI / 2, 0, 0]} scale={0.4 + 1.6 * k}><circleGeometry args={[1, 40]} /><meshBasicMaterial color="#f4f8f6" transparent opacity={0.42 * (1 - k * 0.7)} depthWrite={false} /></mesh>
      {Array.from({ length: 10 }, (_, j) => { const a = j * 2.4, r = 0.35 + (j % 3) * 0.2; const f = (k * 3 + j * 0.13) % 1; return <mesh key={j} position={[Math.cos(a) * r, f * 0.18, Math.sin(a) * r]} scale={0.02 + 0.015 * (j % 2)}><sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial color="#ffffff" transparent opacity={0.8 * (1 - f)} roughness={0.1} /></mesh>; })}
    </group>
  );
};
const ripplesFor = (t: number, d: DA): [number, number, number][] => {
  if (d.pos[2] > -1.4 || d.pos[2] < -8.7) return [];
  const out: [number, number, number][] = [];
  const add3 = (t0: number, n: number, gap: number, dur: number) => { for (let k = 0; k < n; k++) { const a = (t - t0 - k * gap) / dur; if (a > 0 && a < 1) out.push([d.pos[0], d.pos[2], a]); } };
  for (const t0 of [T.baith1 - 0.1, T.utha, T.baith2 + 0.1, T.baith3, 72.4]) add3(t0, 3, 0.3, 1.6);
  if (t > 75 && t < 80) for (let k = 0; k < 4; k++) { const a = ((t - 75) * 0.9 + k * 0.25) % 1; out.push([d.pos[0] + 0.3 * Math.sin(k * 2), d.pos[2] + 0.3 * Math.cos(k * 2), a]); }
  if (d.p.walk > 0.2) { const a = (t * 0.8) % 1; out.push([d.pos[0], d.pos[2] + 0.4, a]); }
  return out;
};
const CLEAR: [number, number][] = [
  ...Array.from({ length: 22 }, (_, k) => [-8 + k * 0.78, PATH_Z] as [number, number]),
  ...Array.from({ length: 8 }, (_, k) => [-0.5 + (k % 2), 0.2 + Math.floor(k / 2) * 0.6] as [number, number]),
  [-2.6, 4.2], [-3.3, 4.2], [-2.0, 4.2], [-2.6, 5.1], [-1.0, 4.3], [-1.6, 4.4], [-4.5, 4.5], [-5.6, 3.6], [-3.4, 3.4], [-4.7, 3.0], [-4.6, 5.6], [-3.9, 5.4],
  [5.75, 4.75], [6.0, 5.6], [6.6, 5.8], [7.2, 5.8], [5.7, 5.15], [4.6, 4.2], [3.6, 3.6],
  ...Array.from({ length: 10 }, (_, k) => [-1 + k * 0.6, 1.2] as [number, number]), ...Array.from({ length: 10 }, (_, k) => [-1 + k * 0.6, 1.8] as [number, number]),
];

const HumanAt: React.FC<{ a: HA }> = ({ a }) => !a.show ? null : (
  <>
    <group position={a.pos} rotation={[0, a.yaw, 0]}><group scale={a.cast.scale}><Human look={a.cast.look} p={a.p} /></group></group>
    {a.pos[2] > -0.45 || a.pos[2] < -9.3 ? <Blob at={a.pos} sx={0.75 * a.cast.scale[0]} /> : null}
  </>
);

const Scene: React.FC<{ t: number }> = ({ t }) => {
  const w = worldAt(t); const d = w.d;
  const cam = camAt(t, w);
  return (
    <>
      <CameraRig cam={cam} />
      <OutdoorLight name={lightAt(t)} />
      <River t={t} clear={CLEAR} />
      <mesh rotation={[-PI / 2, 0, 0]} position={[0, 0.004, PATH_Z]}><planeGeometry args={[22, 1.5]} /><meshStandardMaterial map={mudTex(8, "#a88a62")} color="#ffffff" roughness={1} /></mesh>
      <Hut at={[-7.8, 0, 8.2]} yaw={0.2} /><Hut at={[-1.6, 0, 9.6]} yaw={-0.1} s={1.1} /><Hut at={[2.9, 0, 8.8]} yaw={0.15} /><Hut at={[8.1, 0, 8.6]} yaw={-0.3} s={1.05} />
      <Hut at={[-6.5, 0, -14.5]} yaw={PI} s={0.9} /><Hut at={[6.0, 0, -15.0]} yaw={PI + 0.2} />
      <Stall /><Coins t={t} /><Post /><Cot />
      {d.show ? <>
        <group position={d.pos} rotation={[0, d.yaw, 0]}>
          <Donkey p={d.p} wet={d.wet} load={<Sacks kind={d.load.kind} n={d.load.n} dissolve={d.load.dissolve} soak={d.load.soak} drip={d.load.drip} label={d.load.label} phase={t} />} />
        </group>
        {d.pos[2] > -0.45 || d.pos[2] < -9.3 ? <Blob at={d.pos} sx={0.8} sz={1.7} yaw={d.yaw} /> : null}
        <SaltCloud d={d} />
      </> : null}
      <Ripples rings={ripplesFor(t, d)} />
      <HumanAt a={w.seth} />{w.seth.show && w.seth.umbrella ? <Umbrella at={w.seth.pos} yaw={w.seth.yaw} /> : null}
      {w.vil.map((v, k) => <HumanAt key={k} a={v} />)}
      <HumanAt a={w.papa} />{w.papa.show ? <PapaSack a={w.papa} t={t} /> : null}
      <HumanAt a={w.beta} />{w.beta.show ? <Phone a={w.beta} /> : null}
    </>
  );
};

// ------------------------------------------------------------------ 2D signs over the 3D (projected from the scene)
const projCam = new THREE.PerspectiveCamera(40, 1080 / 1920, 0.01, 1000);
const project = (c: Cam, p: V): [number, number, boolean] => {
  projCam.fov = c.fov; projCam.position.set(...c.pos); projCam.up.set(Math.sin(c.roll ?? 0), Math.cos(c.roll ?? 0), 0); projCam.lookAt(...c.target); projCam.updateMatrixWorld(); projCam.updateProjectionMatrix();
  const v = new THREE.Vector3(...p).project(projCam); return [(v.x + 1) / 2 * 1080, (1 - v.y) / 2 * 1920, v.z < 1];
};
const pop = (t: number, a: number, b: number) => { if (t < a || t > b) return 0; const i = clamp((t - a) / 0.25); const o = 1 - clamp((t - (b - 0.25)) / 0.25); const back = 1 + 2.4 * Math.pow(i - 1, 3) + 1.4 * Math.pow(i - 1, 2); return Math.min(back, 1.2) * o; };
const At: React.FC<{ x: number; y: number; s: number; children: React.ReactNode; rot?: number }> = ({ x, y, s, children, rot = 0 }) => s <= 0.01 ? null : (
  <div style={{ position: "absolute", left: x, top: y, transform: `translate(-50%,-50%) scale(${s}) rotate(${rot}deg)`, opacity: Math.min(1, s * 1.5) }}>{children}</div>
);
const Bulb = () => <svg width={170} height={210} viewBox="0 0 170 210"><circle cx={85} cy={80} r={78} fill="#ffe680" opacity={0.35} /><path d="M85 20 C40 20 30 70 50 95 C62 110 62 125 62 140 L108 140 C108 125 108 110 120 95 C140 70 130 20 85 20 Z" fill="#ffe24a" stroke="#3a2a10" strokeWidth={6} /><rect x={62} y={146} width={46} height={14} rx={4} fill="#8a8a8a" stroke="#3a2a10" strokeWidth={5} /><rect x={66} y={164} width={38} height={12} rx={4} fill="#8a8a8a" stroke="#3a2a10" strokeWidth={5} /><path d="M70 100 L78 70 L92 70 L100 100" fill="none" stroke="#c08a10" strokeWidth={5} /></svg>;
const Q = ({ c = "#ffffff" }: { c?: string }) => <div style={{ fontFamily: "'Noto Sans', 'DejaVu Sans', sans-serif", fontWeight: 900, fontSize: 210, color: c, WebkitTextStroke: "10px #10131c", paintOrder: "stroke fill", textShadow: "0 8px 24px rgba(0,0,0,0.55)", lineHeight: 1 }}>?</div>;
const Excl = () => <div style={{ fontFamily: "'Noto Sans', 'DejaVu Sans', sans-serif", fontWeight: 900, fontSize: 200, color: "#ff3a2a", WebkitTextStroke: "10px #1a0a08", paintOrder: "stroke fill", textShadow: "0 0 30px rgba(255,60,40,0.7)", lineHeight: 1 }}>!</div>;
const Rupee = ({ o }: { o: number }) => <div style={{ width: 92, height: 92, borderRadius: 46, background: "radial-gradient(circle at 35% 30%, #fff3a0, #e8a820 70%)", border: "6px solid #8a5a10", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "'Noto Sans', sans-serif", fontWeight: 900, fontSize: 60, color: "#7a4a08", opacity: o }}>₹</div>;
const Heart = ({ crack, split, glow }: { crack: number; split: number; glow: number }) => (
  <svg width={260} height={240} viewBox="-130 -120 260 240" style={{ overflow: "visible" }}>
    <circle r={110} fill="#ff6a7a" opacity={0.28 * glow} />
    {[-1, 1].map((s) => (
      <g key={s} transform={`translate(${s * split * 34},${split * 26}) rotate(${s * split * 16})`}>
        <clipPath id={"hc" + s}><path d={s < 0 ? "M-140 -140 L4 -140 L-12 -40 L10 -5 L-8 40 L4 140 L-140 140 Z" : "M140 -140 L4 -140 L-12 -40 L10 -5 L-8 40 L4 140 L140 140 Z"} /></clipPath>
        <path clipPath={`url(#hc${s})`} d="M0 95 C-70 45 -112 10 -112 -38 C-112 -78 -80 -100 -50 -100 C-26 -100 -8 -86 0 -66 C8 -86 26 -100 50 -100 C80 -100 112 -78 112 -38 C112 10 70 45 0 95 Z" fill="#e8223a" stroke="#4a0810" strokeWidth={7} />
      </g>
    ))}
    {crack > 0 && split < 0.05 ? <path d="M4 -66 L-12 -40 L10 -5 L-8 40 L2 95" fill="none" stroke="#2a0408" strokeWidth={7} strokeDasharray="300" strokeDashoffset={300 * (1 - crack)} /> : null}
  </svg>
);
const Bubble = ({ k }: { k: number }) => (
  <svg width={420} height={380} viewBox="0 0 420 380" style={{ overflow: "visible" }}>
    <circle cx={330} cy={350} r={14 * k} fill="#fff" stroke="#2a2a3a" strokeWidth={4} />
    <circle cx={300} cy={300} r={24 * k} fill="#fff" stroke="#2a2a3a" strokeWidth={4} />
    <path d="M80 200 C30 200 20 130 70 115 C60 60 130 40 160 75 C185 30 260 35 275 85 C330 70 370 120 340 165 C380 200 340 250 295 235 C280 275 200 280 180 245 C140 275 70 260 80 200 Z" fill="#ffffff" stroke="#2a2a3a" strokeWidth={6} opacity={clamp(k * 1.4)} />
    <g transform={`translate(200 160) scale(${0.62 * k})`}>
      <path d="M0 95 C-70 45 -112 10 -112 -38 C-112 -78 -80 -100 -50 -100 C-26 -100 -8 -86 0 -66 C8 -86 26 -100 50 -100 C80 -100 112 -78 112 -38 C112 10 70 45 0 95 Z" fill="#ff4a64" stroke="#5a0a18" strokeWidth={8} />
      <path d="M-150 -10 C-120 -40 -90 -40 -70 -20" fill="none" stroke="#c8a070" strokeWidth={16} strokeLinecap="round" />
    </g>
  </svg>
);
const Feather = () => <svg width={140} height={220} viewBox="0 0 140 220"><path d="M70 210 C68 150 60 90 95 20 C120 70 110 140 70 210 Z" fill="#fffdf4" stroke="#8a8a7a" strokeWidth={4} /><path d="M70 210 C78 150 86 90 95 20" fill="none" stroke="#9a9a8a" strokeWidth={4} />{[50, 80, 110, 140].map((y, k) => <path key={k} d={`M${88 - k * 4} ${y} L${108 - k * 4} ${y - 18}`} stroke="#c8c8b8" strokeWidth={3} />)}</svg>;
const Zz = ({ x }: { x: number }) => <div style={{ position: "relative", fontFamily: "'Noto Sans', sans-serif", fontWeight: 900, color: "#dfe8ff", WebkitTextStroke: "6px #1a2038", paintOrder: "stroke fill", lineHeight: 1 }}><span style={{ fontSize: 120 }}>Z</span><span style={{ fontSize: 80 }}>z</span><span style={{ fontSize: 56 }}>z</span>
  <svg width={260} height={160} style={{ position: "absolute", left: -20, top: 0 }}><path d={`M20 20 L${20 + 220 * x} ${20 + 120 * x}`} stroke="#ff2a2a" strokeWidth={16} strokeLinecap="round" /><path d={`M240 20 L${240 - 220 * x} ${20 + 120 * x}`} stroke="#ff2a2a" strokeWidth={16} strokeLinecap="round" /></svg></div>;
const Diya = ({ f }: { f: number }) => <svg width={180} height={200} viewBox="0 0 180 200" style={{ overflow: "visible" }}>
  {f > 0.02 ? <><circle cx={90} cy={70} r={70 * f} fill="#ffc84a" opacity={0.3} /><path d={`M90 ${110 - 80 * f} C${70} ${100 - 30 * f} 74 110 90 120 C106 110 110 ${100 - 30 * f} 90 ${110 - 80 * f} Z`} fill="#ffb020" /><path d={`M90 ${114 - 50 * f} C80 105 82 114 90 120 C98 114 100 105 90 ${114 - 50 * f} Z`} fill="#fff2a0" /></> : null}
  {f < 0.6 && f > 0 ? <path d={`M90 115 C80 ${90 - (1 - f) * 40} 100 ${70 - (1 - f) * 40} 88 ${40 - (1 - f) * 50}`} fill="none" stroke="#8a8a8a" strokeWidth={5} opacity={0.6 * (1 - f)} /> : null}
  {f <= 0 ? <path d="M90 115 C80 90 100 70 88 40" fill="none" stroke="#9a9a9a" strokeWidth={5} opacity={0.5} /> : null}
  <path d="M30 125 C40 170 140 170 150 125 Z" fill="#b8642a" stroke="#4a2408" strokeWidth={6} /><path d="M86 120 L90 128 L94 120" fill="#3a2a1a" />
</svg>;
const EyeX = () => <svg width={240} height={160} viewBox="0 0 240 160"><path d="M10 80 C60 10 180 10 230 80 C180 150 60 150 10 80 Z" fill="#ffffff" stroke="#1a1a24" strokeWidth={8} /><circle cx={120} cy={80} r={34} fill="#3a2a1a" /><circle cx={108} cy={68} r={10} fill="#fff" /><path d="M30 145 L210 15" stroke="#ff2a2a" strokeWidth={16} strokeLinecap="round" /></svg>;
const Sparkle = ({ s }: { s: number }) => <svg width={80} height={80} viewBox="-40 -40 80 80"><path d="M0 -36 L8 -8 L36 0 L8 8 L0 36 L-8 8 L-36 0 L-8 -8 Z" fill="#fff6b0" opacity={s} /></svg>;

const Signs: React.FC<{ t: number; w: World; cam: Cam }> = ({ t, w, cam }) => {
  const out: React.ReactNode[] = [];
  const over = (p: V, key: string, s: number, node: React.ReactNode, dx = 0, dy = 0, rot = 0) => { if (s <= 0.01) return; const [x, y, ok] = project(cam, p); if (ok) out.push(<At key={key} x={x + dx} y={y + dy} s={s} rot={rot}>{node}</At>); };
  const h = dHead(w.d);
  const ts = storyTime(t);
  if (ts < 3.4) over(add(h, [0, 0.42, 0]), "bulb", pop(ts, 1.2, 3.3), <Bulb />, 0, 0, 6 * Math.sin(t * 6));
  over(add(h, [0, 0.42, 0]), "q1", pop(t, 10.6, T.truth), <Q />, 0, -20, 8 * Math.sin(t * 5));
  if (t > T.coins && t < T.boriyan) for (let k = 0; k < 3; k++) { const f = ((t - T.coins) * 0.8 + k * 0.33) % 1; over([STALL[0] + 0.15 + (k - 1) * 0.2, 1.2 + f * 0.6, STALL[2] - 0.45], "rp" + k, 0.8 * Math.min(1, f * 4) * (1 - f), <Rupee o={1} />); }
  if (t >= T.dhoop && t < T.baarish + 0.1) { const s = pop(t, T.dhoop, T.baarish + 0.1); out.push(<div key="sun" style={{ position: "absolute", right: -60, top: 90, width: 420, height: 420, borderRadius: 210, background: "radial-gradient(circle, #fffbe0 0%, #ffd040 35%, rgba(255,150,30,0.5) 55%, rgba(255,120,0,0) 72%)", transform: `scale(${s}) rotate(${t * 20}deg)`, opacity: Math.min(1, s) }} />);
    out.push(<AbsoluteFill key="heat" style={{ background: "rgba(255,140,40,0.13)", mixBlendMode: "multiply" }} />); }
  if (t >= T.baarish - 0.1 && t < T.aaram + 0.2) { const o = seg(t, T.baarish - 0.1, T.baarish + 0.2) * (1 - seg(t, T.aaram - 0.1, T.aaram + 0.2));
    out.push(<svg key="rain" width={1080} height={1920} style={{ position: "absolute", left: 0, top: 0, opacity: o }}>{Array.from({ length: 140 }, (_, k) => { const x0 = (k * 97.3) % 1180 - 50; const sp = 2200 + (k % 7) * 260; const y = ((t * sp + k * 331) % 2200) - 200; return <line key={k} x1={x0} y1={y} x2={x0 - 22} y2={y + 70 + (k % 4) * 18} stroke="#d8e4f0" strokeWidth={2.4} opacity={0.55} />; })}</svg>);
    out.push(<AbsoluteFill key="wet" style={{ background: "rgba(40,60,90,0.18)", opacity: o }} />); }
  over(add(h, [0.05, 0.45, 0]), "zz", pop(t, 22.6, T.subah), <Zz x={seg(t, 23.6, 23.95)} />);
  if (t > 34.6 && t < 38.6) { const f = (t - 34.6) / 4; over(add(w.d.pos, [0.35 + 0.25 * Math.sin(t * 2), 1.6 + f * 0.8, 0]), "fe", 0.75 * Math.min(1, f * 6) * (1 - seg(t, 38.1, 38.6)), <Feather />, 0, 0, 25 * Math.sin(t * 2.2)); }
  over(add(headOf(w.seth), [0, 0.4, 0]), "ex", pop(t, T.chalaaki - 0.15, T.socho), <Excl />, 0, 0, 6 * Math.sin(t * 7));
  over(add(h, [0, 0.45, 0]), "q2", pop(t, T.kyaPadi - 0.2, T.bhaagna), <Q c="#ffe9a8" />, 0, -20, 8 * Math.sin(t * 5));
  if (t > 53.4 && t < T.rooi) { const k = seg(t, 53.5, 54.3) * (1 - seg(t, 56.7, 57.1)); out.push(<div key="bub" style={{ position: "absolute", left: 120, top: 200, opacity: k }}><Bubble k={k} /></div>); }
  if (t > T.khush && t < T.laga) for (let k = 0; k < 5; k++) { const a = t * 1.6 + k * 1.26; over(add(h, [Math.cos(a) * 0.32, 0.1 + Math.sin(a * 1.3) * 0.18, Math.sin(a) * 0.32]), "sp" + k, pop(t, T.khush + 0.2 + k * 0.1, T.laga) * (0.6 + 0.4 * Math.sin(t * 9 + k)), <Sparkle s={1} />); }
  over(add(h, [0, 0.5, 0]), "h1", pop(t, 66.8, T.lekin) * (1 + 0.06 * Math.sin(t * 8)), <Heart crack={0} split={0} glow={1} />);
  if (t > 87.6 && t < T.usDin) over(add(h, [0, 0.5, 0]), "h2", pop(t, 87.6, T.usDin + 0.3), <Heart crack={seg(t, T.dayaluta + 0.3, 89.6)} split={seg(t, T.saza - 0.05, T.saza + 0.35)} glow={1 - seg(t, T.saza, 91.4)} />);
  over(add(h, [0, 0.42, 0]), "diya", pop(t, 96.6, T.duniya), <Diya f={1 - seg(t, T.khatm - 0.1, T.khatm + 0.4)} />);
  over(add(h, [0, 0.5, 0]), "eye", pop(t, 103.1, T.moral), <EyeX />);
  return <>{out}</>;
};

export const Gadha: React.FC = () => {
  const frame = useCurrentFrame(); const t = frame / FPS; const grade = gradeAt(t);
  const rewind = t >= T.par && t < T.rew2; const shake = shakeAt(t);
  const ts = storyTime(t); const w = worldAt(ts); const cam = camAt(ts, w);
  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <AbsoluteFill style={{ filter: gradeFilter(grade, frame), transform: layerTransform(frame, grade, rewind, shake) }}>
        <ThreeCanvas width={1080 * RES} height={1920 * RES} camera={{ fov: 40, position: [0, 2, 6] }}><Scene t={ts} /></ThreeCanvas>
      </AbsoluteFill>
      <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 1920, transform: `scale(${RES})`, transformOrigin: "0 0" }}>
        <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 1920, filter: grade === "sepia" ? "sepia(0.6)" : undefined }}><Signs t={t} w={w} cam={cam} /></div>
        <Overlay t={t} frame={frame} subs={SUBS} grade={grade} cuts={CUTS} flashes={[T.par, T.rew2]} blackDips={[T.agle, T.rooi, T.usDin, T.moral]} end={END} rewind={rewind} shake={shake * 0.4} />
        <div style={{ position: "absolute", top: 96, right: 54, fontFamily: "'Poppins', 'Noto Sans', sans-serif", fontWeight: 800, fontSize: 34, color: "rgba(255,255,255,0.88)", textShadow: "0 2px 10px rgba(0,0,0,0.7)", letterSpacing: 0.5 }}>@anshul_rathaur47</div>
      </div>
    </AbsoluteFill>
  );
};
