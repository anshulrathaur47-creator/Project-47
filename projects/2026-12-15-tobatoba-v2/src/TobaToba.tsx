import * as THREE from "three";
import React, { useMemo } from "react";
import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { HLook, HPose, Human, canvasTex, clamp, hRest, lerp, rng, seg } from "./Real";
import { Act, Blob, Cam, CameraRig, Grade, Overlay, Sub, V, add, faceCam, gradeFilter, headOf, layerTransform, lerp3, rotY, yawTo } from "./Stage";
import { Heart, heartGeo } from "./Croc";
import { HeldBroom } from "./Lizard";

// "तोबा तोबा और भयंकर परी": the odd little servant everyone calls shameless smiles through the fairy queen's slaps,
// is thrown out when her mirror breaks, and that night she learns he only served her to see her face every day.
export const DURATION = 3349; // 111.6 s (v2 narration, 110.0 s)
const FPS = 30;
const END = DURATION / FPS;
const OLD_END = 76.5;

const SUBS: Sub[] = [
  [0.0, 3.95, "एक वक़्त था जब हम सब बचपन में तोबा तोबा को देखकर सिर्फ़ हँस देते थे।"],
  [4.18, 8.7, "पर क्या आपने कभी सोचा है, कि उस हँसी के पीछे कितना गहरा दर्द छुपा था?"],
  [9.28, 14.1, "हर सुबह भयंकर परी की डाँट, कभी सबके सामने थप्पड़, और कभी बेइज़्ज़ती।"],
  [14.18, 18.6, "फिर भी तोबा तोबा बिना कुछ कहे, बस मुस्कुराकर उसके पीछे चलता रहता।"],
  [19.1, 22.4, "लोग उसे बेशर्म कहते, उसका मज़ाक उड़ाते,"],
  [22.45, 24.7, "पर उसने कभी पलटकर जवाब नहीं दिया।"],
  [24.82, 30.95, "फिर एक रात, अनजाने में भयंकर परी का सबसे क़ीमती आईना उसके हाथ से गिरकर टूट गया।"],
  [31.28, 37.0, "गुस्से से लाल भयंकर परी ने उसे ज़ोर से थप्पड़ मारा, और हमेशा के लिए महल से निकाल दिया।"],
  [38.08, 40.7, "जो तोबा तोबा हर ज़िल्लत हँसकर सह जाता था,"],
  [41.0, 44.6, "उस रात पहली बार बच्चों की तरह फूट-फूटकर रो पड़ा।"],
  [45.28, 48.6, "हाथ जोड़कर बोला, “चाहे जितनी सज़ा दे दीजिए,"],
  [49.0, 51.0, "पर मुझे ख़ुद से दूर मत कीजिए।”"],
  [51.4, 52.9, "भयंकर परी हैरान रह गई।"],
  [53.1, 56.4, "उस रात वो चुपचाप तोबा तोबा के पीछे गई,"],
  [56.5, 63.0, "और दूर खड़े होकर जो उसने सुना, उसने उसका पत्थर जैसा दिल भी पिघला दिया।"],
  [63.6, 67.4, "अँधेरे में अकेला बैठा तोबा तोबा ख़ुद से कह रहा था —"],
  [67.95, 70.8, "“मैं किसी डर से उसका ग़ुलाम नहीं बना,"],
  [71.1, 74.25, "मैं तो उससे बेइंतहा मोहब्बत करता हूँ।"],
  [74.3, 78.2, "कहाँ वो इतनी शक्तिशाली परी, और कहाँ मैं।"],
  [78.3, 80.5, "हमारा मिलन कभी नहीं हो सकता।"],
  [80.85, 83.0, "इसलिए उसका नौकर बनकर रह गया,"],
  [83.05, 87.0, "ताकि हर रोज़ बस दूर से ही उसका चेहरा देख सकूँ।”"],
  [89.0, 93.1, "ये सुनते ही भयंकर परी की आँखों से आँसू छलक पड़े।"],
  [93.6, 96.95, "जिसे वो ज़िंदगी भर पैरों की धूल समझती रही,"],
  [97.15, 100.1, "वही उसे दुनिया में सबसे ज़्यादा चाहता था।"],
  [100.4, 101.9, "इसलिए याद रखना,"],
  [102.05, 104.9, "हर ख़ामोश रहने वाला इंसान कमज़ोर नहीं होता,"],
  [104.92, 108.1, "कुछ लोग सिर्फ़ किसी को खो देने के डर से,"],
  [108.15, 110.4, "हर दर्द चुपचाप पी जाते हैं।"],
];
// v2 re-uses the v1 choreography: each new-time span plays a span of the v1 timeline ([newA, newB, oldA, oldB])
const WARP: [number, number, number, number][] = [
  [0, 4.18, 0, 3.96], [4.18, 9.28, 9.2, 11.9], [9.28, 11.4, 13.2, 15.3], [11.4, 13.28, 4.46, 6.34], [13.28, 14.18, 16.95, 17.85],
  [14.18, 19.1, 6.4, 9.2], [19.1, 22.48, 15.0, 18.29], [22.48, 24.82, 18.3, 20.05], [24.82, 25.78, 20.05, 21.0], [25.78, 30.28, 21.0, 23.3],
  [30.28, 31.28, 23.3, 24.3], [31.28, 33.7, 24.3, 26.15], [33.7, 38.08, 26.15, 28.2], [38.08, 41.5, 28.2, 29.76], [41.5, 45.28, 29.76, 32.5],
  [45.28, 51.4, 32.5, 37.1], [51.4, 53.14, 37.1, 38.85], [53.14, 56.5, 38.9, 41.9], [56.5, 63.68, 57.5, 60.7], [63.68, 67.99, 41.95, 44.35],
  [67.99, 71.18, 44.4, 46.35], [71.18, 74.3, 46.35, 48.55], [74.3, 76.76, 48.55, 50.5], [76.76, 78.34, 50.5, 52.2], [78.34, 80.88, 52.2, 54.2],
  [80.88, 83.08, 54.2, 55.8], [83.08, 86.5, 55.8, 57.5], [86.5, 89.06, 54.2, 55.8], [89.06, 93.68, 57.5, 60.75], [93.68, 97.2, 60.75, 63.15],
  [97.2, 100.44, 63.15, 65.5], [100.44, 112, 65.5, OLD_END],
];
const warp = (tn: number) => { for (const [a, b, oa, ob] of WARP) if (tn < b) return oa + (ob - oa) * clamp((tn - a) / (b - a)); return OLD_END; };
const unwarp = (to: number) => { for (const [a, b, oa, ob] of WARP) if (to >= oa && to <= ob) return a + (b - a) * (to - oa) / (ob - oa); return -1; };
let TN = 0; // current new-time, for the few v2-only overrides
const T = {
  slap1: 5.56, follow: 6.4, face: 9.2, naukar: 11.9, galti: 13.2, scold: 14.8, log: 16.95, chup: 18.3, ekdin: 20.05, aaina: 21.0, tuta: 23.3,
  gussa: 24.3, slap2: 26.15, nikal: 27.0, beizz: 28.2, ro: 29.76, bola: 32.5, maar: 34.4, hairan: 37.1, raat: 38.9, baat: 41.95, ghulam: 44.4,
  mohabbat: 46.35, kahan: 48.55, main: 50.5, milan: 52.2, isliye: 54.2, chehra: 55.8, sunkar: 57.5, dhool: 60.75, wahi: 63.15, moral: 65.5, dil: 69.2, apmaan: 71.0,
};

type Mode = "classic" | "day" | "night" | "memory" | "golden";
const modeAt = (t: number): Mode => t < T.ekdin ? "classic" : t < T.raat ? "day" : t < T.isliye ? "night" : t < T.sunkar ? "memory" : t < T.dhool ? "night" : t < T.wahi ? "memory" : t < T.moral ? "night" : "golden";
const gradeAt = (t: number, m: Mode): Grade => m === "classic" ? "sepia" : m === "memory" ? "memory" : m === "golden" ? "golden" : m === "night" ? "night" : t > 25.85 && t < 27.0 ? "slowmo" : "normal";
type Loc = "hall" | "yard";
const locAt = (t: number): Loc => (t >= T.raat && t < T.isliye) || (t >= T.sunkar && t < T.dhool) || t >= T.wahi ? "yard" : "hall";

// ------------------------------------------------------------------ cast (new looks)
const PARI: HLook = { skin: "#f0cab4", hair: "#2a0a34", hairStyle: "bob", lip: "#b01848", top: "#4a1066", topStyle: "blouse", bottom: "#2a0838", bottomStyle: "saree", pallu: "#c8a030", bindi: true };
const TOBA: HLook = { skin: "#9a6646", hair: "#1a1008", hairStyle: "bald", moustache: "#1a1008", stubble: "#3a2a1a", top: "#d0761a", topStyle: "kurta", vest: "#2a7a4a", bottom: "#e8dcc0", bottomStyle: "dhoti", cap: "#b02a2a", chappal: "torn", worn: 0.5 };
const COURT: HLook[] = [
  { skin: "#c08a60", hair: "#1a120a", hairStyle: "short", moustache: "#1a120a", top: "#1a5a8a", topStyle: "kurta", bottom: "#f0e8d8", bottomStyle: "pants", turban: "#e0a020" },
  { skin: "#d8a880", hair: "#140c06", hairStyle: "bun", top: "#a02060", topStyle: "blouse", bottom: "#e07a30", bottomStyle: "saree", pallu: "#e07a30", bindi: true },
  { skin: "#a87048", hair: "#d8d4cc", hairStyle: "short", beard: "#d8d4cc", top: "#5a2a7a", topStyle: "kurta", bottom: "#ece2c8", bottomStyle: "dhoti", turban: "#f0f0f0" },
];
const TS: [number, number, number] = [0.92, 0.66, 0.92]; // Toba Toba: a short, stocky man
const TSY = TS[1];

// ------------------------------------------------------------------ places
const DAIS = 0.3, SEAT = DAIS + 0.48;
const THRONE: V = [0, 0, -4.2];
const PARI_SIT: V = [0, SEAT - 0.2, -4.05];
const MIRROR: V = [2.7, 0, -1.6];
const MIRROR_YAW = -1.15;
const YX = 40; // the night yard sits at x = 40
const LOG: V = [YX + 0.3, 0.15, -1.2];
const TREE: V = [YX - 2.2, 0, 0.6];
const LANTERN: V = [YX + 1.05, 0.0, -1.45];

type Sign = { heart: number; heartAt: V; crack: number; crown: number; shards: number; dust: number };
type State = { loc: Loc; pari: Act & { wings: number }; toba: Act; court: (Act | null)[]; mirror: { fall: number; broken: boolean }; sign: Sign; slapHit: number };

const sitAct = (pos: V, yaw: number, p: HPose): Act => { p.sit = 1; return { pos, yaw, p }; };
const walkTo = (a: V, b: V, t: number, t0: number, t1: number, speed = 7) => {
  const k = clamp((t - t0) / (t1 - t0)); const p = hRest(); p.walk = k > 0 && k < 1 ? 1 : 0; p.phase = t * speed;
  return { pos: lerp3(a, b, k), yaw: yawTo(a, b), p };
};
const slapArm = (p: HPose, t: number, t0: number) => {
  // wind up outward, then swing across
  const up = seg(t, t0 - 0.55, t0 - 0.15), sw = seg(t, t0 - 0.12, t0 + 0.04), back = seg(t, t0 + 0.5, t0 + 0.9);
  p.armR = [lerp(lerp(0, -0.9, up), -0.7, sw) * (1 - back), lerp(lerp(-0.1, 1.4, up), -0.5, sw) * (1 - back) - 0.1 * back];
  p.elbowR = lerp(-0.6 * up, -0.2, sw) * (1 - back) - 0.15 * back;
  p.spine = 0.08 * sw * (1 - back);
};
const hitHead = (p: HPose, t: number, t0: number) => {
  const k = seg(t, t0, t0 + 0.12) * (1 - seg(t, t0 + 0.9, t0 + 1.4));
  p.headYaw += 0.75 * k; p.headRoll -= 0.25 * k; p.eyes = lerp(p.eyes, 0.2, k);
};

function stateAt(t: number, mode: Mode): State {
  const loc = locAt(t);
  const sign: Sign = { heart: 0, heartAt: [0, 0, 0], crack: 0, crown: 0, shards: 0, dust: 0 };
  let court: (Act | null)[] = [null, null, null];
  const mirror = { fall: 0, broken: t >= T.tuta };
  let slapHit = 0;
  const P = hRest(), Tp = hRest();
  P.anger = 0.55; P.smile = -0.1; Tp.smile = 0.8;
  let pari: State["pari"] = { ...sitAct(PARI_SIT, 0, P), wings: 1 };
  let toba: Act = { pos: [0.95, DAIS, -3.75], yaw: -0.9, p: Tp, s: TSY };
  const fan = (p: HPose, k: number) => { p.armR = [-1.5 + 0.25 * Math.sin(k * 5), -0.2]; p.elbowR = -0.5; p.handR = <Fan />; };
  const courtIdle = (laugh: number) => {
    const spots: [V, number][] = [[[-2.2, 0, -1.1], 1.25], [[-2.5, 0, 0.3], 1.4], [[2.3, 0, 0.6], -1.5]];
    court = spots.map(([pos, yaw], k) => { const p = hRest(); p.smile = 0.2 + 0.8 * laugh; p.mouth = 0.6 * laugh * (0.6 + 0.4 * Math.abs(Math.sin(t * 9 + k))); p.headPitch = -0.15 * laugh * Math.abs(Math.sin(t * 8 + k));
      p.spine = 0.12 * laugh * Math.abs(Math.sin(t * 7 + k)); p.eyes = 1 - 0.6 * laugh; if (k === 0) { p.armR = [-1.2 * laugh, 0.1]; p.elbowR = -0.1; } if (k === 1) { p.armL = [0.4 * laugh, -0.1]; p.elbowL = -2.3 * laugh; }
      return { pos, yaw, p }; });
  };

  if (t < T.slap1 - 1.6) { // wide: queen on her throne, the little servant fanning her
    fan(Tp, t); Tp.headYaw = -0.3; Tp.lookX = -0.3;
    courtIdle(0);
  } else if (t < T.follow) { // she stands and slaps him
    const up = seg(t, T.slap1 - 1.6, T.slap1 - 1.0);
    P.sit = 1 - up; pari.pos = lerp3(PARI_SIT, [0.25, DAIS, -3.9], up); pari.yaw = lerp(0, yawTo([0.25, DAIS, -3.9], [0.95, DAIS, -3.75]), up);
    slapArm(P, t, T.slap1); P.anger = 1; P.mouth = 0.3;
    toba = { pos: [0.95, DAIS, -3.75], yaw: yawTo([0.95, DAIS, -3.75], [0.25, DAIS, -3.9]), p: Tp, s: TSY };
    Tp.smile = t < T.slap1 ? 0.6 : 0.2 + 0.6 * seg(t, T.slap1 + 0.4, T.slap1 + 0.8); hitHead(Tp, t, T.slap1);
    slapHit = t > T.slap1 && t < T.slap1 + 0.35 ? 1 - (t - T.slap1) / 0.35 : 0;
    courtIdle(seg(t, T.slap1 + 0.2, T.slap1 + 0.5));
  } else if (t < T.face) { // she walks the hall, he trails her grinning, holding the fan over her
    const a: V = [-1.6, 0, -1.4], b: V = [1.4, 0, 1.6];
    const w = walkTo(a, b, t, T.follow, T.face + 0.3, 6); pari = { ...w, p: { ...w.p, anger: 0.5, headPitch: -0.12, smile: -0.1 }, wings: 1 };
    const wb = walkTo(add(a, [-0.9, 0, -0.9]), add(b, [-0.9, 0, -0.9]), t, T.follow + 0.15, T.face + 0.45, 9);
    toba = { ...wb, p: { ...wb.p, smile: 1, armR: [-2.6, -0.1], elbowR: -0.2, handR: <Fan />, headPitch: -0.1 }, s: TSY };
    courtIdle(0.3);
  } else if (t < T.naukar) { // his odd face, close
    pari = { pos: [1.4, 0, 1.6], yaw: yawTo([-1.6, 0, -1.4], [1.4, 0, 1.6]), p: P, wings: 1 };
    toba = { pos: [0.5, 0, 0.7], yaw: 0.6, p: Tp, s: TSY }; Tp.smile = 1; Tp.headRoll = 0.15 * Math.sin(t * 3); Tp.eyes = 0.75; Tp.armR = [-2.6, -0.1]; Tp.elbowR = -0.2; Tp.handR = <Fan />;
  } else if (t < T.galti) { // just a servant: sweeping below the throne
    toba = { pos: [0.6, 0, -1.6], yaw: 2.6, p: Tp, s: TSY }; Tp.spine = 0.45; Tp.armR = [-0.6, 0.1]; Tp.elbowR = -0.4; Tp.handR = <HeldBroom />; Tp.armR[0] += 0.25 * Math.sin(t * 9); Tp.headPitch = 0.3; Tp.smile = 0.5;
    courtIdle(0);
  } else if (t < T.ekdin) { // scolded in front of the court, everyone laughs, he goes back to work
    const sc = t < T.chup;
    pari = { pos: [0, DAIS, -3.3], yaw: 0.15, p: P, wings: 1 };
    P.anger = 1; P.mouth = sc ? 0.4 + 0.4 * Math.abs(Math.sin(t * 11)) : 0; P.armR = sc ? [-1.45, -0.1] : [0, -0.1]; P.elbowR = -0.05; P.headPitch = 0.12;
    toba = { pos: [0.45, 0, -1.7], yaw: Math.PI + 0.1, p: Tp, s: TSY };
    if (sc) { Tp.smile = 0.3; Tp.headPitch = -0.25; Tp.armL = [0.2, -0.1]; Tp.armR = [0.2, 0.1]; Tp.elbowL = -1.9; Tp.elbowR = -1.9; }
    else { toba.yaw = 2.2; Tp.spine = 0.45; Tp.armR = [-0.6 + 0.25 * Math.sin(t * 9), 0.1]; Tp.elbowR = -0.4; Tp.handR = <HeldBroom />; Tp.headPitch = 0.35; Tp.smile = 0; }
    courtIdle(t > T.log ? 1 : 0.2);
  } else if (t < T.gussa) { // the mirror: he dusts it, it topples and shatters
    pari = { pos: [-0.4, 0, -2.6], yaw: 0.9, p: P, wings: 1 };
    const tb: V = add(MIRROR, rotY([0, 0, 0.95], MIRROR_YAW));
    toba = { pos: tb, yaw: yawTo(tb, MIRROR), p: Tp, s: TSY }; Tp.smile = 0.6;
    if (t < T.tuta - 0.6) { Tp.armR = [-1.9, 0.0]; Tp.elbowR = -0.5; Tp.armR[1] += 0.35 * Math.sin(t * 8); Tp.handR = <Cloth />; Tp.headPitch = -0.3; }
    else { const k = seg(t, T.tuta - 0.6, T.tuta - 0.3); Tp.armL = [-0.75 * k, 0.1]; Tp.armR = [-0.75 * k, -0.1]; Tp.elbowL = -2.45 * k; Tp.elbowR = -2.45 * k; Tp.eyes = 1.2; Tp.mouth = 0.9 * k; Tp.smile = -0.6 * k; Tp.brow = 1; }
    mirror.fall = seg(t, T.tuta - 0.55, T.tuta);
    sign.shards = t >= T.tuta ? t - T.tuta : 0;
    if (t > T.tuta + 0.2) { pari.yaw = yawTo(pari.pos, MIRROR); P.anger = 0; P.brow = 1; P.eyes = 1.2; P.mouth = 0.6; }
  } else if (t < T.beizz) { // she storms over, slaps him, and points to the door
    const a: V = [-0.4, 0, -2.6], b: V = add(MIRROR, rotY([-0.75, 0, 1.55], MIRROR_YAW));
    const tb: V = add(MIRROR, rotY([0, 0, 0.95], MIRROR_YAW));
    const w = walkTo(a, b, t, T.gussa, T.gussa + 1.2, 8);
    pari = { pos: w.pos, yaw: t < T.gussa + 1.2 ? w.yaw : yawTo(b, tb), p: { ...w.p, anger: 1, mouth: 0.3, smile: -0.3 }, wings: 1.4 };
    slapArm(pari.p, t, T.slap2);
    toba = { pos: tb, yaw: yawTo(tb, b), p: Tp, s: TSY }; Tp.smile = -0.3; Tp.brow = 1; Tp.eyes = 1.1; hitHead(Tp, t, T.slap2);
    slapHit = t > T.slap2 && t < T.slap2 + 0.45 ? 1 - (t - T.slap2) / 0.45 : 0;
    if (t > T.nikal) { pari.p.armR = [-1.5, 0.6]; pari.p.elbowR = -0.05; pari.p.mouth = 0.5 + 0.3 * Math.abs(Math.sin(t * 10)); pari.yaw = yawTo(b, [2.0, 0, 4.5]) + 0.2;
      const ww = walkTo(tb, [2.2, 0, 3.4], t, T.nikal + 0.3, T.beizz + 1.0, 6); toba = { ...ww, p: { ...ww.p, headPitch: 0.4, smile: -0.4, eyes: 0.6 }, s: TSY }; }
  } else if (t < T.hairan) { // at the door he turns, cries for the first time, and begs on his knees
    pari = { pos: add(MIRROR, rotY([-0.75, 0, 1.55], MIRROR_YAW)), yaw: 0.6, p: P, wings: 1.2 }; P.anger = 0.8; P.armL = [0.4, -0.1]; P.elbowL = -2.0; P.armR = [0.4, 0.1]; P.elbowR = -2.0;
    const door: V = [1.8, 0, 2.8];
    const turn = seg(t, T.beizz + 0.8, T.beizz + 1.6);
    toba = { pos: door, yaw: lerp(yawTo(add(door, [-0.3, 0, -1]), door), yawTo(door, pari.pos), turn), p: Tp, s: TSY };
    pari.yaw = yawTo(pari.pos, door);
    Tp.smile = lerp(0.5, -0.9, seg(t, T.ro, T.ro + 1.2)); Tp.brow = 1; Tp.tear = seg(t, T.ro + 0.8, T.ro + 2.4); Tp.eyes = lerp(1, 0.5, seg(t, T.ro + 0.6, T.ro + 1.4)); Tp.headPitch = 0.15;
    if (t > T.bola) {
      const kn = seg(t, T.bola, T.bola + 0.6); Tp.sit = 0.55 * kn; Tp.spine = 0.15 * kn;
      Tp.armL = [-0.95 * kn, -0.3 * kn]; Tp.armR = [-0.95 * kn, 0.3 * kn]; Tp.elbowL = -1.55 * kn; Tp.elbowR = -1.55 * kn; Tp.headPitch = -0.35 * kn; Tp.mouth = 0.35 + 0.35 * Math.abs(Math.sin(t * 9)); Tp.eyes = 0.6;
      toba.pos = lerp3(door, [1.6, 0, 1.9], seg(t, T.bola, T.bola + 0.6)); toba.yaw = yawTo(toba.pos, pari.pos);
    }
  } else if (t < T.raat) { // she is stunned
    pari = { pos: add(MIRROR, rotY([-0.75, 0, 1.55], MIRROR_YAW)), yaw: 0, p: P, wings: 0.8 };
    toba = { pos: [1.6, 0, 1.9], yaw: 0, p: Tp, s: TSY }; toba.yaw = yawTo(toba.pos, pari.pos); pari.yaw = yawTo(pari.pos, toba.pos);
    Tp.sit = 0.55; Tp.spine = 0.15; Tp.armL = [-0.95, -0.3]; Tp.armR = [-0.95, 0.3]; Tp.elbowL = -1.55; Tp.elbowR = -1.55; Tp.headPitch = -0.35; Tp.tear = 1; Tp.eyes = 0.6; Tp.smile = -0.8; Tp.brow = 1;
    P.anger = lerp(0.8, 0, seg(t, T.hairan, T.hairan + 0.4)); P.brow = seg(t, T.hairan, T.hairan + 0.4); P.eyes = 1.2; P.mouth = 0.45; P.smile = -0.2; P.armL = [-0.6, 0.1]; P.elbowL = -2.4;
  } else if (loc === "yard") {
    // ------------------------------------------------------------ the night yard: he goes to his hut, she follows and hides behind the tree
    const hide: V = add(TREE, [-0.15, 0, -0.55]);
    if (t < T.baat) {
      const w = walkTo([YX - 3.0, 0, 5.5], add(LOG, [0, -0.15, 0.4]), t, T.raat, T.baat - 0.2, 6);
      toba = { ...w, p: { ...w.p, headPitch: 0.35, smile: -0.4, eyes: 0.7 }, s: TSY };
      const wp = walkTo([YX - 4.8, 0, 6.6], hide, t, T.raat + 0.8, T.baat - 0.1, 5);
      pari = { ...wp, p: { ...wp.p, anger: 0, brow: 0.6, spine: 0.15, headPitch: 0.1 }, wings: 0.6 };
    } else {
      const sitting = t < T.wahi;
      toba = sitting ? sitAct(LOG, 0.35, Tp) : { pos: add(LOG, [0, -0.15, 0.25]), yaw: 0, p: Tp, s: TSY }; toba.s = TSY;
      Tp.smile = 0; Tp.eyes = 0.8; Tp.headPitch = 0.1; Tp.mouth = 0.25 + 0.3 * Math.abs(Math.sin(t * 8)) * (t < T.isliye ? 1 : 0);
      pari = { pos: hide, yaw: yawTo(hide, LOG), p: P, wings: 0.6 }; P.anger = 0; P.brow = 0.6; P.spine = 0.1; P.armL = [-0.9, 0.3]; P.elbowL = -1.2; P.headYaw = 0.25;
      if (t >= T.ghulam && t < T.mohabbat) { Tp.headYaw = 0.35 * Math.sin(t * 6); Tp.smile = -0.3; }
      if (t >= T.mohabbat && t < T.kahan) { Tp.armL = [0.5, 0.1]; Tp.elbowL = -2.35; Tp.armR = [0.5, -0.1]; Tp.elbowR = -2.35; Tp.eyes = 0.15; Tp.smile = 0.9; Tp.headPitch = -0.15;
        sign.heart = seg(t, T.mohabbat + 0.2, T.mohabbat + 0.7); sign.heartAt = add(headOf(toba), rotY([0, -0.18, 0.4], toba.yaw)); }
      if (t >= T.kahan && t < T.main) { Tp.headPitch = -0.55; Tp.lookY = 0.5; Tp.smile = 0.3; Tp.armR = [-1.3, -0.2]; Tp.elbowR = -0.2; sign.crown = seg(t, T.kahan + 0.2, T.kahan + 0.7); }
      if (t >= T.main && t < T.milan) { Tp.headPitch = 0.45; Tp.armL = [-0.3, -0.5]; Tp.armR = [-0.3, 0.5]; Tp.elbowL = -0.8; Tp.elbowR = -0.8; Tp.smile = -0.6; Tp.brow = 1; }
      if (t >= T.milan && t < T.isliye) { Tp.headPitch = 0.5; Tp.smile = -0.9; Tp.brow = 1; Tp.tear = 1; Tp.eyes = 0.4;
        sign.heart = 1; sign.crack = seg(t, T.milan + 0.3, T.milan + 1.3); sign.heartAt = add(headOf(toba), rotY([0, 0.05, 0.55], toba.yaw)); }
      if (t >= T.sunkar && t < T.dhool) { // she cries behind the tree
        P.brow = 1; P.tear = seg(t, T.sunkar + 0.4, T.sunkar + 1.8); P.eyes = 0.7; P.smile = -0.6; P.armL = [-0.75, 0.1]; P.elbowL = -2.45; P.headPitch = 0.1; Tp.mouth = 0; Tp.headPitch = 0.4; }
      if (t >= T.wahi && t < T.moral) { // she steps out; he rises, startled
        const w = walkTo(hide, add(LOG, [-0.25, 0, 1.25]), t, T.wahi, T.wahi + 1.6, 5);
        pari = { ...w, yaw: w.p.walk ? w.yaw : yawTo(w.pos, toba.pos), p: { ...w.p, brow: 1, tear: 1, eyes: 0.8, smile: 0.2 }, wings: 0.8 };
        toba.yaw = lerp(0.35, yawTo(toba.pos, pari.pos), seg(t, T.wahi + 0.4, T.wahi + 1.0)); Tp.eyes = 1.15; Tp.brow = 1; Tp.mouth = 0.5; Tp.smile = 0;
        sign.heart = seg(t, T.wahi + 1.4, T.wahi + 1.9); sign.heartAt = [LOG[0] - 0.12, 1.55, LOG[2] + 0.65];
      }
      if (t >= T.moral) { // golden morning: she kneels to his height and holds his face
        const tp: V = add(LOG, [0, -0.15, 0.25]); toba = { pos: tp, yaw: 0, p: Tp, s: TSY };
        const pp: V = [tp[0] - 0.15, 0, tp[2] + 0.75]; toba.yaw = yawTo(tp, pp);
        const kn = seg(t, T.moral, T.moral + 1.0);
        pari = { pos: pp, yaw: yawTo(pp, tp), p: P, wings: 1 };
        P.sit = 0.5 * kn; P.spine = 0.1 * kn; P.brow = 0.5; P.tear = 0.6; P.smile = 0.8; P.eyes = 0.85; P.armR = [-1.15 * kn, -0.25 * kn]; P.armL = [-1.15 * kn, 0.25 * kn]; P.elbowR = -0.9 * kn; P.elbowL = -0.9 * kn;
        Tp.smile = 1; Tp.tear = 0.6; Tp.eyes = 0.8; Tp.brow = 0.4; Tp.headPitch = -0.3;
        sign.heart = seg(t, T.dil, T.dil + 0.6); sign.heartAt = [lerp(tp[0], pp[0], 0.5), 1.75, lerp(tp[2], pp[2], 0.5)];
      }
    }
  } else if (t >= T.isliye && t < T.sunkar) { // memory: fanning her on the throne, gazing at her face
    fan(Tp, t); Tp.headYaw = -0.35; Tp.smile = 1; Tp.eyes = 0.75; Tp.headRoll = 0.12; Tp.lookX = -0.4;
    P.anger = 0.2; P.eyes = 0.9; courtIdle(0); court = [null, null, null];
  } else { // memory: he sweeps the dust at her feet
    pari = { ...sitAct(PARI_SIT, 0, P), wings: 1 }; P.anger = 0.7; P.headPitch = 0.25;
    toba = { pos: [0.55, DAIS, -3.35], yaw: -2.4, p: Tp, s: TSY }; Tp.sit = 0.55; Tp.spine = 0.45; Tp.armR = [-0.55 + 0.3 * Math.sin(t * 10), 0.15]; Tp.elbowR = -0.4; Tp.handR = <HeldBroom />; Tp.headPitch = 0.3; Tp.smile = 0.6;
    sign.dust = 1;
  }
  // v2: "us hansi ke peeche dard": the smile fades into pain
  if (TN >= 4.18 && TN < 9.28) { const k = seg(TN, 5.6, 6.6); Tp.smile = lerp(1, -0.7, k); Tp.brow = k; Tp.eyes = lerp(0.75, 0.6, k); Tp.tear = seg(TN, 7.0, 8.4); Tp.headRoll = 0; }
  // v2: she listens from afar and her stone heart melts (no tears yet)
  if (TN >= 56.5 && TN < 63.68) { P.tear = 0; P.armL = [0, 0.1]; P.elbowL = -0.15; P.brow = seg(TN, 58.5, 62.0); P.eyes = lerp(1, 0.85, seg(TN, 60, 62)); P.smile = lerp(-0.1, -0.3, seg(TN, 60, 62)); P.anger = lerp(0.4, 0, seg(TN, 57, 60)); }
  return { loc, pari, toba, court, mirror, sign, slapHit };
}

// ------------------------------------------------------------------ cameras: a new angle per line
function camAt(t: number, s: State): Cam {
  const th = headOf(s.toba), ph = headOf(s.pari);
  const two = (d: number, up = 0.1, side = 1, fov = 40, k = 0.5): Cam => { const c = lerp3(th, ph, k); const dx = ph[0] - th[0], dz = ph[2] - th[2]; const n = Math.hypot(dx, dz) || 1; const C: V = s.loc === "hall" ? [0, 0, 1] : [YX, 0, 5]; const cand = (sd: number): V => [c[0] - sd * dz / n * d, c[1] + up, c[2] + sd * dx / n * d]; const a = cand(side), b = cand(-side); const da = Math.hypot(a[0] - C[0], a[2] - C[2]), db = Math.hypot(b[0] - C[0], b[2] - C[2]); return { pos: da <= db ? a : b, target: add(c, [0, -0.05, 0]), fov }; };
  const mid = (a: V, b: V, k = 0.5): V => lerp3(a, b, k);
  if (t < 3.0) { const k = seg(t, 0, 3.0); return { pos: [lerp(-0.6, 0.4, k), lerp(1.2, 1.6, k), lerp(4.6, 3.2, k)], target: [0.2, 1.4, -4.0], fov: 40 }; }
  if (t < T.slap1 - 0.3) return two(3.6, 0.25, 1, 42);
  if (t < T.follow) return { ...two(2.6, -0.1, 1, 40, 0.4), roll: 0.06 };
  if (t < T.face) { const c = mid(s.pari.pos, s.toba.pos); return { pos: [c[0] + 3.6, 1.2, c[2] - 3.2], target: add(c, [0, 0.95, 0]), fov: 42 }; }
  if (t < T.naukar) return faceCam(th, s.toba.yaw, 0.9 - 0.15 * seg(t, T.face, T.naukar), 0.15, 0.03, 34);
  if (t < T.galti) return { pos: [2.0, 0.45, 0.6], target: [0.2, 0.9, -3.4], fov: 44, roll: -0.05 };
  if (t < T.scold) return { pos: add(th, [0.45, -0.15, 0.85]), target: add(ph, [0, -0.1, 0]), fov: 42, roll: 0.1 };
  if (t < T.log) return { pos: add(ph, rotY([-0.35, 0.05, 1.3], s.pari.yaw)), target: add(ph, [0, -0.05, 0]), fov: 36 };
  if (t < T.chup) return { pos: [0.4, 2.3, 3.6], target: [-0.6, 0.8, -1.0], fov: 46 };
  if (t < T.ekdin) return { pos: add(s.toba.pos, [2.0, 0.7, 1.6]), target: add(s.toba.pos, [0, 0.55, 0]), fov: 40 };
  if (t < T.aaina) { const k = seg(t, T.ekdin, T.aaina); return { pos: [lerp(-2.5, -1.6, k), 2.6, lerp(3.6, 3.0, k)], target: [1.6, 1.0, -1.8], fov: 44 }; }
  if (t < T.tuta - 0.2) return { pos: add(MIRROR, rotY([-2.2, 1.1, 2.6], MIRROR_YAW)), target: add(MIRROR, rotY([0, 0.85, 0.5], MIRROR_YAW)), fov: 42 };
  if (t < T.gussa) return { pos: add(MIRROR, rotY([0.9, 1.4, -0.2], MIRROR_YAW)), target: add(MIRROR, rotY([0, 0.45, 1.0], MIRROR_YAW)), fov: 50, roll: -0.08 };
  if (t < T.slap2 - 0.6) return faceCam(ph, s.pari.yaw, 1.15, -0.25, -0.05, 36);
  if (t < T.nikal) return two(3.4, 0.1, 1, 42);
  if (t < T.beizz) return { pos: [-0.2, 1.0, -2.4], target: [2.0, 0.8, 2.6], fov: 42 };
  if (t < T.ro) return { pos: [1.0, 0.6, 5.2], target: [1.8, 0.8, 2.6], fov: 34 };
  if (t < T.bola) return faceCam(th, s.toba.yaw, 0.85, 0.1, 0.02, 34);
  if (t < T.maar) { const c = mid(ph, th, 0.25); return { pos: add(ph, rotY([0.4, 0.3, -0.9], s.pari.yaw)), target: add(c, [0, -0.6, 0]), fov: 44 }; }
  if (t < T.hairan) return faceCam(th, s.toba.yaw, 0.9, -0.12, 0.12, 34);
  if (t < T.raat) return faceCam(ph, s.pari.yaw, 1.05 - 0.25 * seg(t, T.hairan, T.raat), 0.12, 0, 34);
  // night yard
  if (t < T.baat) { const k = seg(t, T.raat, T.baat); return { pos: [YX + 1.2, 1.5, 8.6], target: [lerp(YX - 2.4, YX - 0.9, k), 0.75, lerp(3.8, 1.0, k)], fov: 46 }; }
  if (t < T.ghulam) return { pos: add(s.pari.pos, rotY([-1.2, 1.55, -0.9], s.pari.yaw)), target: [LOG[0] - 0.3, 0.7, LOG[2]], fov: 42 };
  if (t < T.mohabbat) return faceCam(th, s.toba.yaw, 0.9, 0.2, 0.05, 34);
  if (t < T.kahan) return faceCam(th, s.toba.yaw, 1.25, -0.25, 0.05, 36);
  if (t < T.main) return { pos: add(s.toba.pos, [0.35, 0.3, 1.4]), target: [YX - 3, 5.5, -30], fov: 46 };
  if (t < T.milan) return { pos: add(s.toba.pos, [0.9, 2.6, 2.6]), target: add(s.toba.pos, [0, 0.4, 0]), fov: 40 };
  if (t < T.isliye) return faceCam(th, s.toba.yaw, 1.3, 0.15, 0.1, 38);
  if (t < T.chehra) return faceCam(th, s.toba.yaw, 0.85, -0.2, 0.0, 34);
  if (t < T.sunkar) return { pos: add(th, [0.25, 0.05, 0.45]), target: ph, fov: 32 };
  if (t < T.dhool) return faceCam(ph, s.pari.yaw, 0.95 - 0.15 * seg(t, T.sunkar, T.dhool), 0.15, 0.0, 34);
  if (t < T.wahi) return { pos: [-1.2, DAIS + 0.35, -2.4], target: [0.3, DAIS + 0.3, -3.75], fov: 46 };
  if (t < T.moral) return { pos: add(LOG, [0.9, 1.25, 4.6]), target: add(LOG, [-1.0, 0.7, 0.8]), fov: 46 };
  if (t < T.dil) return two(2.6, 0.1, 1, 40);
  const k = seg(t, T.dil, OLD_END); const c = mid(th, ph);
  const b = two(lerp(2.8, 4.4, k), lerp(0.15, 1.0, k), 1, 40); return { ...b, target: add(c, [0, lerp(-0.05, 0.1, k), 0]) };
}

// ------------------------------------------------------------------ props
const Fan: React.FC = () => ( // a peacock-feather pankha on a long stick
  <group rotation={[Math.PI / 2, 0, 0]} position={[0, -0.02, -0.04]}>
    <mesh position={[0, 0.25, 0]}><cylinderGeometry args={[0.012, 0.014, 0.8, 8]} /><meshStandardMaterial color="#c89030" metalness={0.5} roughness={0.35} /></mesh>
    {Array.from({ length: 9 }, (_, k) => { const a = (k - 4) * 0.2; return (
      <group key={k} position={[0, 0.62, 0]} rotation={[0, 0, a]}>
        <mesh position={[0, 0.16, 0]} scale={[0.06, 0.18, 0.01]}><sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color="#1a6a5a" roughness={0.5} /></mesh>
        <mesh position={[0, 0.26, 0.008]} scale={[0.035, 0.045, 0.01]}><sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color="#1a3a9a" emissive="#102060" roughness={0.4} /></mesh>
      </group>); })}
  </group>
);
const Cloth: React.FC = () => <mesh position={[0, -0.04, 0.02]} rotation={[0.3, 0.2, 0]}><boxGeometry args={[0.16, 0.02, 0.12]} /><meshStandardMaterial color="#c03030" roughness={0.95} /></mesh>;

const wingGeo = (() => { const s = new THREE.Shape(); s.moveTo(0, 0); s.bezierCurveTo(0.15, 0.35, 0.55, 0.62, 0.7, 0.5); s.bezierCurveTo(0.8, 0.3, 0.45, 0.08, 0, 0); return new THREE.ShapeGeometry(s, 16); })();
const wingGeo2 = (() => { const s = new THREE.Shape(); s.moveTo(0, 0); s.bezierCurveTo(0.2, -0.05, 0.45, -0.3, 0.42, -0.45); s.bezierCurveTo(0.3, -0.5, 0.1, -0.25, 0, 0); return new THREE.ShapeGeometry(s, 16); })();
const Wings: React.FC<{ y: number; t: number; spread: number }> = ({ y, t, spread }) => {
  const f = 0.15 * Math.sin(t * 3.2) * spread;
  const W = (side: number) => (
    <group rotation={[0, side * (0.55 - f) + (side > 0 ? 0 : Math.PI), 0]}>
      <group scale={[1, 1, 1]}>
        <mesh geometry={wingGeo}><meshStandardMaterial color="#9a40d0" emissive="#5a10a0" emissiveIntensity={0.6} transparent opacity={0.5} side={THREE.DoubleSide} depthWrite={false} /></mesh>
        <mesh geometry={wingGeo2}><meshStandardMaterial color="#c050c0" emissive="#6a1070" emissiveIntensity={0.6} transparent opacity={0.5} side={THREE.DoubleSide} depthWrite={false} /></mesh>
      </group>
    </group>
  );
  return <group position={[0, y, -0.13]} scale={0.95 + 0.15 * spread}>{W(1)}{W(-1)}</group>;
};
const Crown: React.FC<{ glow?: number }> = ({ glow = 0.25 }) => (
  <group>
    <mesh rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.075, 0.012, 8, 24]} /><meshStandardMaterial color="#e8b830" emissive="#a07010" emissiveIntensity={glow} metalness={0.8} roughness={0.25} /></mesh>
    {Array.from({ length: 7 }, (_, k) => { const a = (k / 7) * Math.PI * 2; return <mesh key={k} position={[Math.sin(a) * 0.075, 0.035, Math.cos(a) * 0.075]}><coneGeometry args={[0.014, 0.06, 6]} /><meshStandardMaterial color="#e8b830" emissive="#a07010" emissiveIntensity={glow} metalness={0.8} roughness={0.25} /></mesh>; })}
    <mesh position={[0, 0.0, 0.08]}><sphereGeometry args={[0.014, 10, 8]} /><meshStandardMaterial color="#d01040" emissive="#900020" emissiveIntensity={0.6} /></mesh>
  </group>
);

const PariAt: React.FC<{ a: State["pari"]; t: number }> = ({ a, t }) => {
  const hip = lerp(0.88, 0.2, a.p.sit);
  return (
    <group position={a.pos} rotation={[0, a.yaw, 0]}>
      <Human look={PARI} p={a.p} />
      <Wings y={hip + 0.46} t={t} spread={a.wings} />
      <group position={[0, hip + 0.72 * Math.cos(a.p.spine), 0.72 * Math.sin(a.p.spine)]} rotation={[a.p.spine + a.p.headPitch, a.p.headYaw, a.p.headRoll]}><group position={[0, 0.14, -0.015]}><Crown /></group></group>
      {/* faint fairy sparkle around her */}
      {Array.from({ length: 10 }, (_, k) => { const r = rng(300 + k); const u = (r() + t * 0.25) % 1; return <mesh key={k} position={[(r() - 0.5) * 0.9, hip - 0.5 + u * 1.6, -0.2 + (r() - 0.5) * 0.5]}><sphereGeometry args={[0.008, 5, 4]} /><meshBasicMaterial color="#e8b0ff" transparent opacity={0.8 * Math.sin(u * Math.PI)} /></mesh>; })}
    </group>
  );
};
const TobaAt: React.FC<{ a: Act }> = ({ a }) => <group position={a.pos} rotation={[0, a.yaw, 0]} scale={TS}><Human look={TOBA} p={a.p} /></group>;

// ------------------------------------------------------------------ worlds
const marbleTex = () => canvasTex("marble-checker", 512, (x) => {
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { x.fillStyle = (i + j) % 2 ? "#e8e0d0" : "#3a2a40"; x.fillRect(i * 64, j * 64, 64, 64); }
  x.strokeStyle = "rgba(200,160,60,0.6)"; x.lineWidth = 2; for (let i = 0; i <= 8; i++) { x.beginPath(); x.moveTo(i * 64, 0); x.lineTo(i * 64, 512); x.stroke(); x.beginPath(); x.moveTo(0, i * 64); x.lineTo(512, i * 64); x.stroke(); }
}, [3, 3]);
const wallTex = () => canvasTex("palace-wall", 512, (x) => {
  x.fillStyle = "#5a1a3a"; x.fillRect(0, 0, 512, 512);
  x.strokeStyle = "rgba(220,170,60,0.55)"; x.lineWidth = 3;
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const cx = i * 128 + 64, cy = j * 128 + 64; x.beginPath(); for (let a = 0; a < 8; a++) { const r = a % 2 ? 22 : 46; x.lineTo(cx + Math.cos(a * Math.PI / 4) * r, cy + Math.sin(a * Math.PI / 4) * r); } x.closePath(); x.stroke(); }
}, [4, 2]);
const skyTex = (kind: "night" | "golden") => canvasTex("sky-" + kind, 512, (x, n) => {
  const g = x.createLinearGradient(0, 0, 0, n);
  if (kind === "night") { g.addColorStop(0, "#050a22"); g.addColorStop(0.6, "#122050"); g.addColorStop(1, "#24305a"); }
  else { g.addColorStop(0, "#7a80c0"); g.addColorStop(0.5, "#f8b070"); g.addColorStop(0.75, "#ffcf8a"); g.addColorStop(1, "#e88a50"); }
  x.fillStyle = g; x.fillRect(0, 0, n, n);
  if (kind === "night") { const r = rng(9); for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.7})`; x.fillRect(r() * n, r() * n * 0.6, 1.4, 1.4); } }
});

const Hall: React.FC<{ t: number; s: State; mode: Mode }> = ({ t, s, mode }) => {
  const floor = useMemo(() => new THREE.MeshStandardMaterial({ map: marbleTex(), roughness: 0.25, metalness: 0.1 }), []);
  const wall = useMemo(() => new THREE.MeshStandardMaterial({ map: wallTex(), roughness: 0.8 }), []);
  const gold = useMemo(() => new THREE.MeshStandardMaterial({ color: "#d8a830", metalness: 0.8, roughness: 0.3 }), []);
  const stone = useMemo(() => new THREE.MeshStandardMaterial({ color: "#efe6d6", roughness: 0.5 }), []);
  const velvet = useMemo(() => new THREE.MeshStandardMaterial({ color: "#7a0a2a", roughness: 0.9 }), []);
  const memory = mode === "memory"; const nh = TN >= 24.82 && TN < 38.08;
  return (
    <group>
      <ambientLight intensity={nh ? 0.35 : 0.55} color={nh ? "#7080c0" : memory ? "#ffd8b0" : "#fff0e0"} />
      <hemisphereLight args={[nh ? "#6070b0" : "#ffe8c8", "#2a1a2a", nh ? 0.45 : 0.7]} />
      <directionalLight position={[3, 6, 4]} intensity={nh ? 0.5 : 1.6} color={nh ? "#9ab0ff" : "#fff0d8"} />
      {nh ? <pointLight position={[2.0, 1.6, -0.6]} intensity={5} distance={6} decay={2} color="#ffb060" /> : null}
      <directionalLight position={[-4, 3, -2]} intensity={0.5} color="#c8a0ff" />
      <pointLight position={[0, 3.4, -3.2]} intensity={6} distance={9} decay={2} color="#ffcf8a" />
      <pointLight position={[1.5, 2.6, 1.0]} intensity={4} distance={8} decay={2} color="#ffd8a0" />
      <mesh rotation={[-Math.PI / 2, 0, 0]} material={floor}><planeGeometry args={[12, 14]} /></mesh>
      <mesh position={[0, 3, -5.5]} material={wall}><boxGeometry args={[12, 6, 0.2]} /></mesh>
      <mesh position={[-5.5, 3, 0]} rotation={[0, Math.PI / 2, 0]} material={wall}><boxGeometry args={[14, 6, 0.2]} /></mesh>
      <mesh position={[5.5, 3, 0]} rotation={[0, -Math.PI / 2, 0]} material={wall}><boxGeometry args={[14, 6, 0.2]} /></mesh>
      <mesh position={[0, 3, 6.8]} material={wall}><boxGeometry args={[12, 6, 0.2]} /></mesh>
      <mesh position={[0, 6, 0]} rotation={[Math.PI / 2, 0, 0]}><planeGeometry args={[12, 14]} /><meshStandardMaterial color="#3a1028" side={THREE.DoubleSide} /></mesh>
      {/* arched windows with a bright sky behind the throne */}
      {[-3.2, 3.2].map((x) => <group key={x} position={[x, 2.4, -5.38]}>
        <mesh><planeGeometry args={[1.2, 2.4]} /><meshBasicMaterial color={nh ? "#1a2a5a" : "#bfe0ff"} /></mesh>
        <mesh position={[0, 1.2, 0]}><circleGeometry args={[0.6, 24, 0, Math.PI]} /><meshBasicMaterial color={nh ? "#1a2a5a" : "#bfe0ff"} /></mesh>
        <mesh position={[0, 0, 0.02]} material={gold}><boxGeometry args={[0.05, 2.4, 0.04]} /></mesh>
      </group>)}
      {/* pillars */}
      {([] as [number, number][]).concat(...[-3.6, 3.6].map((x: number) => [-3.8, -1.0, 1.8, 4.6].map((z) => [x, z] as [number, number]))).map(([x, z]) => <group key={x + "," + z} position={[x, 0, z]}>
        <mesh position={[0, 3, 0]} material={stone}><cylinderGeometry args={[0.28, 0.32, 6, 18]} /></mesh>
        <mesh position={[0, 0.12, 0]} material={gold}><cylinderGeometry args={[0.42, 0.45, 0.24, 18]} /></mesh>
        <mesh position={[0, 5.85, 0]} material={gold}><cylinderGeometry args={[0.45, 0.32, 0.3, 18]} /></mesh>
      </group>)}
      {/* red carpet to the throne */}
      <mesh position={[0, 0.006, 0.5]} rotation={[-Math.PI / 2, 0, 0]} material={velvet}><planeGeometry args={[1.6, 9.5]} /></mesh>
      {/* dais and throne */}
      <mesh position={[0, DAIS / 2, -4.25]} material={stone}><boxGeometry args={[3.4, DAIS, 2.2]} /></mesh>
      <mesh position={[0, DAIS + 0.004, -4.25]} rotation={[-Math.PI / 2, 0, 0]} material={velvet}><planeGeometry args={[3.0, 1.9]} /></mesh>
      <group position={[THRONE[0], DAIS, THRONE[2]]}>
        <mesh position={[0, 0.24, 0.05]} material={gold}><boxGeometry args={[0.9, 0.48, 0.7]} /></mesh>
        <mesh position={[0, 0.5, 0.08]} material={velvet}><boxGeometry args={[0.78, 0.06, 0.6]} /></mesh>
        <mesh position={[0, 1.15, -0.28]} material={gold}><boxGeometry args={[0.95, 1.4, 0.12]} /></mesh>
        <mesh position={[0, 1.15, -0.21]} material={velvet}><boxGeometry args={[0.7, 1.15, 0.03]} /></mesh>
        <mesh position={[0, 1.95, -0.28]} material={gold}><sphereGeometry args={[0.16, 16, 12]} /></mesh>
        {[-0.48, 0.48].map((x) => <mesh key={x} position={[x, 0.62, 0.05]} material={gold}><boxGeometry args={[0.1, 0.22, 0.7]} /></mesh>)}
      </group>
      {/* the precious mirror */}
      <Mirror s={s} t={t} gold={gold} />
      {/* chandelier */}
      <group position={[0, 4.6, -1.0]}>
        <mesh material={gold} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.8, 0.04, 8, 32]} /></mesh>
        {Array.from({ length: 10 }, (_, k) => { const a = k / 10 * Math.PI * 2; return <mesh key={k} position={[Math.cos(a) * 0.8, 0.1, Math.sin(a) * 0.8]}><sphereGeometry args={[0.06, 8, 6]} /><meshBasicMaterial color="#ffe0a0" /></mesh>; })}
      </group>
      {/* dust at her feet (memory) */}
      {s.sign.dust > 0 ? Array.from({ length: 50 }, (_, k) => { const r = rng(900 + k); const u = (r() + t * 0.3) % 1;
        return <mesh key={"d" + k} position={[0.25 + (r() - 0.5) * 0.9, DAIS + 0.02 + u * 0.5, -3.6 + (r() - 0.5) * 0.6]}><sphereGeometry args={[0.006, 4, 3]} /><meshBasicMaterial color="#f0d8a0" transparent opacity={0.8 * Math.sin(u * Math.PI)} /></mesh>; }) : null}
    </group>
  );
};

const Mirror: React.FC<{ s: State; t: number; gold: THREE.Material }> = ({ s, t, gold }) => {
  const glass = useMemo(() => new THREE.MeshStandardMaterial({ map: canvasTex("mirror-glass", 256, (x, n) => { const g = x.createLinearGradient(0, 0, n, n); g.addColorStop(0, "#d8e4f0"); g.addColorStop(0.45, "#8aa0b8"); g.addColorStop(0.55, "#f4f8ff"); g.addColorStop(1, "#6a7e98"); x.fillStyle = g; x.fillRect(0, 0, n, n); }),
    metalness: 0.6, roughness: 0.08, emissive: "#405060", emissiveIntensity: 0.3 }), []);
  const fall = s.mirror.fall, broken = s.mirror.broken;
  const shards = useMemo(() => Array.from({ length: 26 }, (_, k) => { const r = rng(40 + k); return { d: [(r() - 0.5) * 2.2, 0.4 + r() * 1.2, (r() - 0.2) * 2.0] as V, s: 0.04 + r() * 0.08, rot: r() * 6, end: [(r() - 0.5) * 1.8, 0.012, 0.6 + r() * 1.4] as V }; }), []);
  return (
    <group position={MIRROR} rotation={[0, MIRROR_YAW, 0]}>
      {/* stand */}
      {[-0.42, 0.42].map((x) => <mesh key={x} position={[x, 0.55, -0.05]} material={gold}><boxGeometry args={[0.06, 1.1, 0.06]} /></mesh>)}
      <mesh position={[0, 0.03, -0.05]} material={gold}><boxGeometry args={[1.0, 0.06, 0.4]} /></mesh>
      <group position={[0, 0.05, 0]} rotation={[fall * 1.48, 0, 0]}>
        <group position={[0, 1.25, 0]}>
          <mesh scale={[0.42, 0.72, 1]} material={gold}><torusGeometry args={[1, 0.07, 10, 40]} /></mesh>
          {!broken ? <mesh scale={[0.4, 0.7, 1]} position={[0, 0, 0.01]} material={glass}><circleGeometry args={[1, 40]} /></mesh> : null}
          <mesh position={[0, 0.82, 0]} material={gold}><sphereGeometry args={[0.08, 12, 10]} /></mesh>
        </group>
      </group>
      {broken ? shards.map((sh, k) => { const age = s.sign.shards; const fly = clamp(age / 0.6); const p: V = age < 0.6 ? [sh.d[0] * fly, 0.2 + sh.d[1] * Math.sin(fly * Math.PI) * 0.6, 0.6 + sh.d[2] * fly] : sh.end;
        return <mesh key={k} position={age < 0.6 ? p : sh.end} rotation={age < 0.6 ? [sh.rot + age * 9, sh.rot, age * 7] : [-Math.PI / 2, 0, sh.rot]} scale={sh.s} material={glass}><circleGeometry args={[1, 3]} /></mesh>; }) : null}
    </group>
  );
};

const Yard: React.FC<{ t: number; s: State; mode: Mode }> = ({ t, s, mode }) => {
  const golden = mode === "golden";
  const sky = useMemo(() => ({ night: skyTex("night"), golden: skyTex("golden") }), []);
  const grass = useMemo(() => new THREE.MeshStandardMaterial({ map: canvasTex("yard-grass", 256, (x, n) => { x.fillStyle = "#3a5a2a"; x.fillRect(0, 0, n, n); const r = rng(5); for (let i = 0; i < 1800; i++) { x.fillStyle = `hsl(${90 + r() * 30},${35 + r() * 20}%,${18 + r() * 18}%)`; x.fillRect(r() * n, r() * n, 2, 4); } }, [8, 8]), roughness: 0.95 }), []);
  const mud = useMemo(() => new THREE.MeshStandardMaterial({ color: "#a07a52", roughness: 0.95 }), []);
  const straw = useMemo(() => new THREE.MeshStandardMaterial({ color: "#b08a4a", roughness: 1 }), []);
  const bark = useMemo(() => new THREE.MeshStandardMaterial({ color: "#4a3222", roughness: 1 }), []);
  const leaf = useMemo(() => new THREE.MeshStandardMaterial({ color: golden ? "#4a7a2a" : "#1e3a22", roughness: 0.9 }), [golden]);
  const flick = 1 + 0.06 * Math.sin(t * 13) * Math.sin(t * 7);
  return (
    <group>
      <mesh><sphereGeometry args={[160, 32, 16]} /><meshBasicMaterial map={golden ? sky.golden : sky.night} side={THREE.BackSide} /></mesh>
      <ambientLight intensity={golden ? 0.6 : 0.7} color={golden ? "#ffd8b0" : "#6a7ac8"} />
      <hemisphereLight args={[golden ? "#ffe0b0" : "#5a70b8", "#1a1a10", golden ? 0.8 : 1.0]} />
      <directionalLight position={golden ? [YX + 8, 4, -10] : [YX - 10, 14, -12]} intensity={golden ? 2.6 : 1.8} color={golden ? "#ffb070" : "#9ab0ff"} />
      <directionalLight position={[YX + 4, 3, 8]} intensity={golden ? 0.6 : 0.35} color={golden ? "#ffd8b0" : "#8090d0"} />
      {!golden ? <pointLight position={add(LANTERN, [0, 0.45, 0])} intensity={9 * flick} distance={8} decay={2} color="#ffa850" /> : null}
      {/* moon or rising sun */}
      <mesh position={golden ? [YX - 18, 9, -70] : [YX + 14, 26, -70]}><sphereGeometry args={[golden ? 5 : 3.5, 24, 16]} /><meshBasicMaterial color={golden ? "#fff0b0" : "#f4f0dc"} /></mesh>
      <mesh position={[YX, 0, -10]} rotation={[-Math.PI / 2, 0, 0]} material={grass}><circleGeometry args={[60, 48]} /></mesh>
      {/* the far palace with lit windows */}
      <group position={[YX - 3, 0, -32]}>
        <mesh position={[0, 4, 0]}><boxGeometry args={[18, 8, 4]} /><meshStandardMaterial color={golden ? "#d8c0a8" : "#2a2040"} /></mesh>
        {[-6, 0, 6].map((x) => <mesh key={x} position={[x, 9.5 + (x === 0 ? 1.5 : 0), 0]}><sphereGeometry args={[x === 0 ? 3.2 : 2.2, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color={golden ? "#f0e0c8" : "#30264a"} /></mesh>)}
        {Array.from({ length: 12 }, (_, k) => <mesh key={k} position={[-7.5 + (k % 6) * 3, 2.5 + Math.floor(k / 6) * 3, 2.02]}><planeGeometry args={[0.8, 1.4]} /><meshBasicMaterial color={golden ? "#c8a070" : "#ffc060"} /></mesh>)}
      </group>
      {/* the servant's hut */}
      <group position={[YX + 0.4, 0, -3.4]}>
        <mesh position={[0, 0.9, 0]} material={mud}><boxGeometry args={[3, 1.8, 2.4]} /></mesh>
        <mesh position={[0, 2.25, 0]} material={straw} rotation={[0, Math.PI / 4, 0]}><coneGeometry args={[2.4, 1.3, 4]} /></mesh>
        <mesh position={[-0.6, 0.7, 1.21]}><planeGeometry args={[0.7, 1.4]} /><meshBasicMaterial color={golden ? "#3a2a1a" : "#ffb060"} /></mesh>
      </group>
      {/* log seat, lantern, the tree she hides behind */}
      <mesh position={[LOG[0], 0.14, LOG[2]]} rotation={[0, 0.35, Math.PI / 2]} material={bark}><cylinderGeometry args={[0.14, 0.14, 0.9, 12]} /></mesh>
      <group position={LANTERN}>
        <mesh position={[0, 0.15, 0]}><cylinderGeometry args={[0.08, 0.1, 0.3, 8]} /><meshStandardMaterial color="#3a3a3a" metalness={0.6} roughness={0.5} /></mesh>
        <mesh position={[0, 0.2, 0]}><sphereGeometry args={[0.06, 10, 8]} /><meshBasicMaterial color={golden ? "#806040" : "#ffcf70"} /></mesh>
      </group>
      <group position={TREE}>
        <mesh position={[0, 1.5, 0]} material={bark}><cylinderGeometry args={[0.22, 0.34, 3, 12]} /></mesh>
        {[[0, 3.4, 0, 1.5], [0.9, 3.0, 0.3, 1.1], [-0.8, 3.1, -0.2, 1.2], [0.2, 4.1, -0.3, 1.1]].map(([x, y, z, r], k) => <mesh key={k} position={[x, y, z]} material={leaf}><sphereGeometry args={[r, 14, 10]} /></mesh>)}
      </group>
      {[[YX + 4.5, -6], [YX - 6, -8], [YX + 7, -2], [YX - 7.5, 2]].map(([x, z], k) => <group key={k} position={[x, 0, z]}>
        <mesh position={[0, 1.2, 0]} material={bark}><cylinderGeometry args={[0.18, 0.26, 2.4, 10]} /></mesh>
        <mesh position={[0, 2.9, 0]} material={leaf}><sphereGeometry args={[1.3, 12, 10]} /></mesh>
      </group>)}
      {/* fireflies at night */}
      {!golden ? Array.from({ length: 24 }, (_, k) => { const r = rng(500 + k); const p: V = [YX - 4 + r() * 8 + 0.3 * Math.sin(t * 0.7 + k), 0.4 + r() * 1.6 + 0.2 * Math.sin(t * 1.1 + k * 2), -4 + r() * 7];
        return <mesh key={k} position={p}><sphereGeometry args={[0.018, 6, 4]} /><meshBasicMaterial color="#e0ff80" transparent opacity={0.5 + 0.5 * Math.sin(t * 3 + k)} /></mesh>; }) : null}
    </group>
  );
};

// ------------------------------------------------------------------ signs
// a heart that cracks down the middle and splits in two (two clipped copies)
const BrokenHeart: React.FC<{ crack: number }> = ({ crack }) => {
  const geo = useMemo(() => heartGeo(), []);
  const mk = (n: THREE.Vector3) => new THREE.MeshStandardMaterial({ color: "#e0202a", emissive: "#ff2030", emissiveIntensity: 0.9, roughness: 0.3, clippingPlanes: [new THREE.Plane(n, 0)] });
  const L = useMemo(() => mk(new THREE.Vector3(-1, 0, 0)), []), R = useMemo(() => mk(new THREE.Vector3(1, 0, 0)), []);
  const { gl } = useThree(); gl.localClippingEnabled = true;
  const off = 0.25 * seg(crack, 0.35, 1);
  // clip planes live in world space: re-aim them every frame at the group's current origin and orientation
  const ref = React.useRef<THREE.Group>(null);
  const upd = () => { const g = ref.current; if (!g) return; g.updateMatrixWorld(true); const o = new THREE.Vector3().setFromMatrixPosition(g.matrixWorld); const ax = new THREE.Vector3(1, 0, 0).transformDirection(g.matrixWorld);
    L.clippingPlanes![0].setFromNormalAndCoplanarPoint(ax.clone().negate(), o); R.clippingPlanes![0].setFromNormalAndCoplanarPoint(ax, o); };
  upd();
  return (
    <group ref={ref} onUpdate={upd}>
      <group position={[-off, -off * 0.5, 0]} rotation={[0, 0, off * 1.2]}><mesh geometry={geo} material={L} onBeforeRender={upd} /></group>
      <group position={[off, -off * 0.5, 0]} rotation={[0, 0, -off * 1.2]}><mesh geometry={geo} material={R} onBeforeRender={upd} /></group>
      {crack > 0.05 && crack < 0.5 ? <mesh position={[0, 0.0, 0.32]}><boxGeometry args={[0.04, 0.9 * clamp(crack / 0.35), 0.02]} /><meshBasicMaterial color="#1a0004" /></mesh> : null}
    </group>
  );
};

const Scene: React.FC<{ t: number; tn: number }> = ({ t, tn }) => {
  TN = tn;
  const mode = modeAt(t);
  const s = stateAt(t, mode);
  const { gl, scene } = useThree();
  gl.shadowMap.enabled = false; scene.environment = null; scene.background = new THREE.Color(s.loc === "hall" ? "#1a0a14" : "#050a1e");
  gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = s.loc === "yard" && mode !== "golden" ? 1.5 : 1.1;
  const heartPos = s.sign.heartAt;
  return (
    <>
      <CameraRig cam={camAt(t, s)} />
      {s.loc === "hall" ? <Hall t={t} s={s} mode={mode} /> : <Yard t={t} s={s} mode={mode} />}
      <PariAt a={s.pari} t={t} />
      <Blob at={s.pari.pos} sx={0.75} y={s.pari.pos[1]} />
      <TobaAt a={s.toba} />
      <Blob at={s.toba.pos} sx={0.55} y={s.toba.pos[1]} />
      {s.loc === "hall" ? s.court.map((c, k) => c ? <group key={k}><group position={c.pos} rotation={[0, c.yaw, 0]}><Human look={COURT[k]} p={c.p} /></group><Blob at={c.pos} sx={0.7} /></group> : null) : null}
      {s.sign.heart > 0 && s.sign.crack <= 0 ? <group position={add(heartPos, [0, 0.02 * Math.sin(t * 3), 0])} rotation={[0, Math.sin(t * 1.5) * 0.3 + yawTo(heartPos, camAt(t, s).pos), 0]} scale={0.1 * s.sign.heart * (1 + 0.06 * Math.sin(t * 7))}><Heart glow={0.8} /></group> : null}
      {s.sign.crack > 0 ? <group position={heartPos} rotation={[0, yawTo(heartPos, camAt(t, s).pos), 0]} scale={0.11}><BrokenHeart crack={s.sign.crack} /></group> : null}
      {s.sign.crown > 0 ? <group position={[YX - 3, 7.5 + 0.3 * Math.sin(t * 2), -26]} rotation={[0.2, t * 0.8, 0]} scale={18 * s.sign.crown}><Crown glow={1.2} /></group> : null}
    </>
  );
};

const OLD_CUTS = [3.0, T.slap1 - 0.3, T.follow, T.face, T.naukar, T.galti, T.scold, T.log, T.chup, T.aaina, T.tuta - 0.2, T.gussa, T.slap2 - 0.6, T.nikal, T.beizz, T.ro, T.bola, T.maar, T.hairan,
  T.baat, T.ghulam, T.mohabbat, T.kahan, T.main, T.milan, T.chehra, T.dhool, T.wahi, T.dil];
// cuts: every jump in the warp, plus the v1 cuts that fall inside a span
const CUTS = WARP.slice(1).filter((w, i) => Math.abs(w[2] - WARP[i][3]) > 0.01).map((w) => w[0]).concat(OLD_CUTS.map(unwarp).filter((x) => x > 0));
const nightHall = (tn: number) => tn >= 24.82 && tn < 38.08;
export const TobaToba: React.FC = () => {
  const frame = useCurrentFrame(); const tn = frame / FPS; const t = warp(tn); TN = tn; const mode = modeAt(t);
  const g0 = gradeAt(t, mode); const grade: Grade = nightHall(tn) && g0 !== "slowmo" ? "night" : g0;
  const s = stateAt(t, mode);
  const shard = t > T.tuta && t < T.tuta + 0.4 ? 1 - (t - T.tuta) / 0.4 : 0;
  const hit = Math.max(s.slapHit, shard * 0.7);
  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <AbsoluteFill style={{ filter: gradeFilter(grade, frame), transform: layerTransform(frame, grade, false, hit) }}>
        <ThreeCanvas width={1080} height={1920} camera={{ fov: 40, position: [0, 2, 6] }}><Scene t={t} tn={tn} /></ThreeCanvas>
      </AbsoluteFill>
      <Overlay t={tn} frame={frame} subs={SUBS} grade={grade} cuts={CUTS} flashes={[12.66, 24.82, 30.28, 33.7, 53.14, 80.88, 89.06, 93.68, 97.2, 100.44]} end={END} shake={hit * 0.5} />
      <div style={{ position: "absolute", right: 60, top: 1700, fontFamily: "sans-serif", fontWeight: 700, fontSize: 30, color: "rgba(255,255,255,0.8)", textShadow: "0 2px 8px rgba(0,0,0,0.6)" }}>@anshul_rathaur47</div>
    </AbsoluteFill>
  );
};
