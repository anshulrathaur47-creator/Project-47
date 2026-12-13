import * as THREE from "three";
import React, { useMemo } from "react";
import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { HLook, HPose, Human, clamp, hRest, lerp, mudTex, rng, seg, woodTex } from "./Real";
import { Act, Cam, CameraRig, Grade, Overlay, Sub, V, add, faceCam, gradeFilter, headOf, layerTransform, lerp3 } from "./Stage";
import { Mosquito, qRest } from "./Mosquito";
import { Heart } from "./Croc";
import { HeldBroom, LPose, Lizard, LooseTail, Roach, lRest } from "./Lizard";

// "जिस छिपकली को देखकर तुम डर जाते हो…": the girl chases the house gecko with a broom, but every night it eats the mosquitoes around her.
export const DURATION = 2006; // 66.9 s (narration ends 63.6 s)
const FPS = 30;
const END = DURATION / FPS;

const SUBS: Sub[] = [
  [0.0, 4.5, "जिस छिपकली को देखकर तुम डर जाते हो और झाड़ू से भगाते हो,"],
  [4.5, 7.34, "वही पूरी रात तुम्हारी रखवाली करती है।"],
  [7.34, 10.74, "एक घर की दीवार पर एक छोटी सी छिपकली रहती थी।"],
  [10.74, 13.48, "उस घर की लड़की उसे देखते ही चीख पड़ती"],
  [13.48, 15.14, "और झाड़ू लेकर पीछे दौड़ती।"],
  [15.14, 18.12, "बेचारी छिपकली डर कर घड़ी के पीछे छिप जाती।"],
  [18.12, 21.62, "लेकिन रात होते ही, जब सब चैन से सो जाते,"],
  [21.62, 23.36, "उसका पहरा शुरू होता।"],
  [23.36, 26.4, "लड़की के आस-पास भिनभिनाते मच्छर हों"],
  [26.4, 28.2, "या रसोई की तरफ बढ़ते कीड़े,"],
  [28.2, 30.64, "वो एक-एक करके उन्हें खा जाती।"],
  [30.64, 33.1, "एक दिन लड़की ने जब झाड़ू चलाया,"],
  [33.1, 35.0, "तो छिपकली की पूँछ टूटकर गिर गई"],
  [35.0, 37.8, "और छिपकली घबरा कर खिड़की से बाहर भाग गई।"],
  [37.8, 39.4, "लड़की बहुत खुश हुई।"],
  [39.4, 42.82, "लेकिन कुछ ही रातों में घर में मच्छर और कीड़े बढ़ने लगे,"],
  [42.82, 44.64, "लड़की की नींद खराब होने लगी।"],
  [44.64, 48.04, "तब माँ ने कहा, “जिसे तू दुश्मन समझती थी,"],
  [48.04, 50.84, "वही चुपचाप तेरी नींद की पहरेदार थी।”"],
  [50.84, 53.62, "कुछ दिन बाद वही छिपकली खिड़की पर दिखी।"],
  [53.62, 55.94, "लड़की ने धीरे से खिड़की खोल दी।"],
  [55.94, 60.16, "याद रखो, कुछ लोग बिना शुक्रिया माँगे हमारा भला करते रहते हैं।"],
  [60.16, 63.7, "उन्हें उनकी शक्ल से नहीं, उनके काम से पहचानिए।"],
];
const T = { rakh: 4.5, wall: 7.34, scream: 10.74, scream2: 12.2, chase: 13.48, hide: 15.14, hide2: 16.4, night: 18.12, guard: 21.62, mosq: 23.36, keede: 26.4, eat: 28.2, eat2: 29.4,
  oneday: 30.64, tail: 33.1, tail2: 34.1, run: 35.0, happy: 37.8, later: 39.4, nosleep: 42.82, maa: 44.64, maa2: 46.3, pehre: 48.04, ret: 50.84, ret2: 52.3, open: 53.62, moral: 55.94, shakal: 60.16, wide: 61.9 };

type Mode = "classic" | "day" | "night" | "memory" | "golden";
const modeAt = (t: number): Mode => t < T.rakh ? "classic" : t < T.wall ? "night" : t < T.night ? "day" : t < T.oneday ? "night" : t < T.later ? "day" : t < T.pehre ? "night" : t < T.ret ? "memory" : t < T.moral ? "day" : "golden";
const gradeAt = (t: number, m: Mode): Grade => m === "classic" ? "sepia" : m === "memory" ? "memory" : m === "golden" ? "golden" : m === "night" ? "night" : t >= T.tail && t < T.run ? "slowmo" : "normal";

// ------------------------------------------------------------------ cast
const GIRL: HLook = { skin: "#c89068", hair: "#1e120a", hairStyle: "bob", lip: "#b8484a", top: "#1f9a8e", topStyle: "frock", bottom: "#f2e6cc", bottomStyle: "pants" };
const MOM: HLook = { skin: "#a87650", hair: "#160e08", hairStyle: "bun", top: "#8a1a3a", topStyle: "blouse", bottom: "#d8a020", bottomStyle: "saree", pallu: "#d8a020", bindi: true };
const GS = 0.82;
const BED_FEET: V = [0.3, 0.6, 0.1];
const LS = 0.13, MQ = 0.02;

// ------------------------------------------------------------------ walls: u along the wall, v height; heading (du, dv) on the wall
type Wall = "back" | "right" | "left";
const WALLD = 2.197;
const wallPos = (w: Wall, u: number, v: number, off = 0): V => w === "back" ? [u, v, -WALLD + off] : w === "right" ? [WALLD - off, v, u] : [-WALLD + off, v, -u];
const wallRot = (w: Wall) => (w === "back" ? 0 : w === "right" ? -Math.PI / 2 : Math.PI / 2);
type LizPlace = { kind: "wall"; w: Wall; u: number; v: number; du: number; dv: number } | { kind: "flat"; pos: V; yaw: number } | { kind: "none" };
const ahead = (w: Wall, u: number, v: number, du: number, dv: number, d: number): V => { const n = Math.hypot(du, dv) || 1; return wallPos(w, u + (du / n) * d, v + (dv / n) * d, 0.01); };

// a strike: lunge, tongue, gulp around time t0
const strike = (p: LPose, t: number, t0: number) => {
  p.lunge = seg(t, t0 - 0.3, t0) * (1 - seg(t, t0 + 0.2, t0 + 0.55));
  p.tongue = t >= t0 && t < t0 + 0.28 ? Math.sin(((t - t0) / 0.28) * Math.PI) : 0;
  p.mouth = Math.max(p.lunge * 0.5, p.tongue);
  p.gulp = t > t0 + 0.3 && t < t0 + 0.8 ? (t - t0 - 0.3) / 0.5 : 0;
  if (t > t0 + 0.6) p.happy = Math.min(1, (t - t0 - 0.6) * 2);
};

type Bug = { pos: V; yaw: number; s: number };
type State = { girl: Act & { show: boolean }; mom: Act | null; liz: LizPlace; lp: LPose; mosq: V[]; roaches: Bug[]; tail: { pos: V; life: number } | null; open: number; heart: number; shield: number; shieldAt: V };

function stateAt(t: number, mode: Mode): State {
  const g = hRest(); g.smile = 0.15; g.phase = t * 8;
  const lp = lRest(); lp.phase = t * 9;
  let girl: Act & { show: boolean } = { pos: BED_FEET, yaw: 0, p: g, lie: 1, s: GS, show: true };
  const stand = (pos: V, yaw: number) => { girl = { pos, yaw, p: g, s: GS, show: true }; };
  let mom: Act | null = null; let liz: LizPlace = { kind: "none" }; const mosq: V[] = []; const roaches: Bug[] = [];
  let tail: State["tail"] = null; let open = 1; let heart = 0; let shield = 0; let shieldAt: V = [0, 0, 0];
  const asleep = () => { g.eyes = 0; g.armL = [0, -0.35]; g.armR = [0, -0.14]; g.mouth = 0.05; g.headYaw = 0.25; g.smile = 0.25; };
  const NIGHT_SPOT = { u: 0.25, v: 1.15 };
  const hover = (c: V, k: number, r = 0.12): V => add(c, [Math.cos(t * 2.3 + k * 2.1) * r, Math.sin(t * 3.1 + k) * r * 0.5, Math.sin(t * 1.9 + k * 1.7) * r]);
  // a mosquito that hovers then lands at prey point and vanishes at the strike
  const prey = (land: V, t0: number, k = 0) => { if (t < t0 + 0.08) { const a = seg(t, t0 - 1.2, t0 - 0.4); mosq.push(lerp3(hover(add(land, [0.05, 0.08, 0.12]), k, 0.06), land, a)); } };

  if (t < T.rakh) { // sepia: the usual story, girl swings the broom, gecko flees
    stand([-1.0, 0, -1.1], Math.PI); g.armR = [-2.5 + 0.7 * Math.sin(t * 5), 0.1]; g.elbowR = -0.3; g.handR = <HeldBroom />; g.anger = 0.8; g.headPitch = -0.45; g.mouth = 0.5; g.armL = [-0.6, 0.2];
    const k = clamp(t / T.rakh); lp.walk = 1; lp.phase = t * 16; lp.scared = 1;
    liz = { kind: "wall", w: "back", u: lerp(-0.3, -0.85, k), v: lerp(1.7, 1.9, k), du: -1, dv: 0.3 };
  } else if (t < T.wall) { // night: it guards her
    asleep(); liz = { kind: "wall", w: "back", ...NIGHT_SPOT, du: 0.4, dv: 1 }; strike(lp, t, 6.3); lp.eyes = 1.05;
    prey(ahead("back", NIGHT_SPOT.u, NIGHT_SPOT.v, 0.4, 1, 0.075), 6.3);
  } else if (t < T.scream) { // day: the gecko on the wall near the clock
    girl.show = false; const k = seg(t, T.wall, T.scream); lp.walk = 0.4; lp.phase = t * 5; lp.happy = 0.3;
    liz = { kind: "wall", w: "back", u: lerp(-0.35, -0.6, k), v: lerp(1.55, 1.75, k), du: -0.8, dv: 0.6 }; lp.headYaw = 0.2 * Math.sin(t * 1.5);
  } else if (t < T.chase) { // she sees it and screams
    stand([-1.0, 0, 0.6], Math.PI); g.headPitch = -0.5; g.eyes = 1.2; g.brow = 1; g.mouth = seg(t, 11.6, 12.0) * 1.0; g.smile = 0;
    const r = seg(t, 11.6, 12.0); g.armL = [-0.75 * r, 0.1]; g.elbowL = -2.45 * r; g.armR = [-0.75 * r, -0.1]; g.elbowR = -2.45 * r;
    liz = { kind: "wall", w: "back", u: -0.6, v: 1.75, du: 0, dv: -1 }; lp.scared = seg(t, 11.8, 12.3); lp.headYaw = 0.15;
  } else if (t < T.hide) { // grabs the broom and runs at the wall
    const k = seg(t, T.chase, T.hide); stand([-1.0, 0, lerp(0.6, -1.25, k)], Math.PI); g.walk = 1 - seg(t, 14.7, 15.1); g.phase = t * 11; g.handR = <HeldBroom />;
    g.armR = [-2.6, 0.15]; g.elbowR = -0.4; g.anger = 1; g.mouth = 0.4; g.headPitch = -0.4; g.armL = [-0.3 * Math.sin(t * 11), 0.15];
    liz = { kind: "wall", w: "back", u: -0.6, v: 1.75, du: 0, dv: -1 }; lp.scared = 1;
  } else if (t < T.night) { // scared, it runs behind the clock
    stand([-1.0, 0, -1.25], Math.PI); g.handR = <HeldBroom />; g.armR = [-2.4 + 0.8 * Math.max(0, Math.sin(t * 6)), 0.15]; g.elbowR = -0.3; g.anger = 1; g.headPitch = -0.5;
    lp.scared = 1; lp.tear = t < T.hide2 ? seg(t, 15.4, 16.0) : 0.4;
    if (t < T.hide2) liz = { kind: "wall", w: "back", u: -0.6, v: 1.75, du: 0.2, dv: -1 };
    else { const k = seg(t, T.hide2, 17.7); lp.walk = 1; lp.phase = t * 18; liz = { kind: "wall", w: "back", u: lerp(-0.6, -0.9, k), v: lerp(1.75, 1.92, k), du: -1, dv: 0.6 }; if (t > 17.9) liz = { kind: "none" }; }
  } else if (t < T.guard) { asleep(); }
  else if (t < T.mosq) { // the watch begins: it comes out from behind the clock
    asleep(); const k = seg(t, T.guard, 23.2); lp.walk = 0.6 * (1 - seg(t, 22.9, 23.3)); lp.phase = t * 9; lp.eyes = 1.1;
    liz = { kind: "wall", w: "back", u: lerp(-0.9, -0.66, k), v: lerp(1.9, 1.62, k), du: 0.7, dv: -1 }; lp.headYaw = 0.3 * Math.sin(t * 2);
  } else if (t < T.keede) { // mosquitoes around her
    asleep(); g.headYaw = 0.25 + 0.15 * Math.sin(t * 3); g.eyes = 0.05;
    const H = headOf(girl); for (let k = 0; k < 3; k++) mosq.push(hover(add(H, [0.05, 0.12, 0.05]), k, 0.13));
  } else if (t < T.eat) { // a cockroach heads for the kitchen
    girl.show = false; const k = seg(t, T.keede, T.eat); roaches.push({ pos: lerp3([1.5, 0, 0.1], [1.95, 0, 0.75], k), yaw: Math.atan2(0.45, 0.65), s: 0.045 });
  } else if (t < T.eat2) { // gulp: the mosquito
    asleep(); liz = { kind: "wall", w: "back", ...NIGHT_SPOT, du: 0.4, dv: 1 }; strike(lp, t, 28.8); lp.eyes = 1.05;
    prey(ahead("back", NIGHT_SPOT.u, NIGHT_SPOT.v, 0.4, 1, 0.075), 28.8);
  } else if (t < T.oneday) { // and the cockroach
    girl.show = false; liz = { kind: "wall", w: "right", u: 0.3, v: 0.13, du: 0, dv: -1 }; strike(lp, t, 29.85);
    if (t < 29.9) roaches.push({ pos: lerp3([1.75, 0, 0.55], [2.14, 0, 0.32], seg(t, T.eat2, 29.6)), yaw: Math.atan2(0.4, -0.23), s: 0.035 });
  } else if (t < T.tail) { // one day: the broom swing
    stand([-1.55, 0, -1.25], -Math.PI / 2); g.handR = <HeldBroom />; g.anger = 1; g.mouth = 0.3; g.headPitch = 0.1;
    const k = seg(t, 32.3, 33.25); g.armR = [lerp(-2.7, -1.05, k), 0.05]; g.elbowR = lerp(-0.6, -0.05, k); g.spine = 0.25 * k;
    liz = { kind: "wall", w: "left", u: 1.3, v: 0.9, du: 0.3, dv: 1 }; lp.scared = seg(t, 32.0, 32.6);
  } else if (t < T.run) { // slow motion: the tail breaks off
    stand([-1.55, 0, -1.25], -Math.PI / 2); g.handR = <HeldBroom />; g.armR = [-1.05, 0.05]; g.elbowR = -0.05; g.spine = 0.25; g.anger = 0.3; g.mouth = 0.3; g.eyes = 1.15;
    liz = { kind: "wall", w: "left", u: 1.3, v: 0.9, du: 0.3, dv: 1 }; lp.tail = 0; lp.scared = 1; lp.tear = seg(t, 33.5, 34.2); lp.mouth = 0.4;
    const fall = seg(t, 33.25, 33.75); tail = { pos: lerp3(wallPos("left", 1.38, 0.86, 0.02), [-2.08, 0.005, -1.32], fall), life: t - 33.25 };
  } else if (t < T.happy) { // runs out of the window
    stand([-1.15, 0, -1.6], -Math.PI / 2); g.smile = 0.5; g.headYaw = 0.3;
    lp.tail = 0; lp.scared = 1; lp.walk = 1; lp.phase = t * 20; lp.tear = 0.5;
    tail = { pos: [-2.08, 0.005, -1.32], life: t - 33.25 };
    if (t < 36.0) { const k = seg(t, T.run, 36.0); liz = { kind: "wall", w: "left", u: lerp(1.3, 0.98, k), v: lerp(0.9, 1.0, k), du: -0.6, dv: 0.3 }; }
    else if (t < 36.8) { const k = seg(t, 36.0, 36.8); liz = { kind: "flat", pos: [-2.17, 1.022, lerp(-0.87, -0.45, k)], yaw: 0 }; }
    else if (t < 37.5) { const k = seg(t, 36.8, 37.5); liz = { kind: "flat", pos: [lerp(-2.17, -2.6, k), 1.022, -0.45], yaw: -Math.PI / 2 }; }
  } else if (t < T.later) { // she is happy
    stand([-1.45, 0, -1.0], 0.6); g.smile = 1; g.eyes = 0.8; g.armR = [-1.2 + 0.3 * Math.sin(t * 9), -0.3]; g.elbowR = -1.6; g.armL = [-1.2 + 0.3 * Math.sin(t * 9 + 1), 0.3]; g.elbowL = -1.6; g.headRoll = 0.1 * Math.sin(t * 4);
    open = 1 - seg(t, 38.6, 39.3);
  } else if (t < T.maa) { // nights later: the mosquitoes multiply, sleep is gone
    open = 0; const H = headOf(girl);
    for (let k = 0; k < 12; k++) mosq.push(hover(add(H, [0.1, 0.25, 0.25]), k, 0.4));
    roaches.push({ pos: [1.2 + 0.2 * (t - 39.4), 0, 0.3], yaw: 1.2, s: 0.04 }, { pos: [-0.9, 0, 0.9 - 0.15 * (t - 39.4)], yaw: Math.PI, s: 0.035 });
    if (t < T.nosleep) asleep(); else { g.eyes = 1; g.anger = 0.7; g.brow = -0.4; g.smile = 0; g.mouth = 0.2; g.headYaw = 0.5 * Math.sin(t * 3.2); g.armR = [-1.2, -0.3]; g.elbowR = -1.6 - 0.3 * Math.abs(Math.sin(t * 11)); g.armL = [0, -0.35]; }
  } else if (t < T.pehre) { // mother with the lantern
    open = 0; girl = { pos: [0.3, 0.42, -0.9], yaw: Math.PI / 2, p: g, s: GS, show: true }; g.sit = 1; g.eyes = 0.75; g.smile = 0; g.mouth = 0; g.headPitch = -0.15; g.armL = [-0.2, -0.1]; g.armR = [-0.2, 0.1];
    const H = headOf(girl); for (let k = 0; k < 6; k++) mosq.push(hover(add(H, [0.1, 0.25, 0.1]), k, 0.35));
    const mp = hRest(); mp.handL = <Lantern lit />; mp.armL = [-0.25, -0.15]; mp.elbowL = -0.9; mp.mouth = 0.25 + 0.25 * Math.abs(Math.sin(t * 9)); mp.smile = 0.3; mp.headYaw = t > 46.0 ? -0.35 : 0; mp.headPitch = 0.05;
    if (t > 46.0) { const r = seg(t, 46.0, 46.6); mp.armR = [-1.9 * r, 0.25 * r]; mp.elbowR = -0.1; }
    mom = { pos: [1.35, 0, -0.85], yaw: -Math.PI / 2, p: mp };
  } else if (t < T.ret) { // memory: it was her night guard all along
    asleep(); g.smile = 0.5; liz = { kind: "wall", w: "back", ...NIGHT_SPOT, du: 0.4, dv: 1 }; strike(lp, t, 49.0); lp.eyes = 1.05;
    prey(ahead("back", NIGHT_SPOT.u, NIGHT_SPOT.v, 0.4, 1, 0.075), 49.0, 1);
    for (let k = 0; k < 2; k++) if (t < 49.0) mosq.push(hover(add(headOf(girl), [0.1, 0.2, 0.1]), k + 3, 0.15));
    shield = seg(t, 49.4, 49.9); shieldAt = wallPos("back", NIGHT_SPOT.u, NIGHT_SPOT.v + 0.18, 0.05);
  } else if (t < T.moral) { // back at the window; she opens it
    stand([-1.55, 0, -0.42], -Math.PI / 2); open = seg(t, 53.9, 55.4); g.smile = t > T.open ? 0.7 : 0.2; g.eyes = 1; g.headPitch = 0.15;
    if (t < T.open) { const k = seg(t, T.ret, 51.9); girl.pos = [lerp(-0.9, -1.55, k), 0, -0.42]; g.walk = 1 - seg(t, 51.5, 51.9); }
    else { const r = seg(t, 53.7, 54.2); g.armL = [-1.35 * r, 0.25]; g.armR = [-1.35 * r, -0.25]; g.elbowL = -0.3; g.elbowR = -0.3; }
    lp.tail = 0.45; lp.happy = t > 54.6 ? 0.6 : 0.1; lp.headPitch = -0.25; lp.eyes = 1.05; liz = { kind: "flat", pos: [-2.36, 1.022, -0.42], yaw: Math.PI / 2 }; lp.tailWag = 0.3;
  } else if (t < T.shakal) { // golden: it is home again; a thank-you heart
    stand([-0.95, 0, -1.2], Math.PI); g.headPitch = -0.55; g.smile = 1; g.eyes = 0.9; const w = seg(t, 56.4, 56.9); g.armR = [-2.3 * w, -0.35]; g.elbowR = -0.6 + 0.3 * Math.sin(t * 9) * w;
    const k = seg(t, T.moral, 58.5); lp.walk = 0.6 * (1 - seg(t, 58.2, 58.6)); lp.phase = t * 9; lp.tail = 0.6; lp.happy = 1;
    liz = { kind: "wall", w: "back", u: lerp(-0.45, -0.75, k), v: lerp(1.6, 1.72, k), du: -0.8, dv: 0.3 }; lp.headYaw = t > 58.6 ? 0.5 : 0;
    heart = seg(t, 57.4, 58.0) * (1 - seg(t, 59.7, 60.1));
  } else { // by its deeds: one more catch, then she sleeps in peace
    lp.tail = 0.6; lp.eyes = 1.05;
    if (t < T.wide) { girl.show = false; liz = { kind: "wall", w: "back", u: -0.75, v: 1.72, du: 1, dv: 0.45 }; strike(lp, t, 61.15); prey(ahead("back", -0.75, 1.72, 1, 0.45, 0.075), 61.15, 2); }
    else { asleep(); g.smile = 0.6; liz = { kind: "wall", w: "back", u: -0.72, v: 1.68, du: 0.6, dv: -1 }; lp.headYaw = 0.25 * Math.sin(t * 1.2); }
  }
  return { girl, mom, liz, lp, mosq, roaches, tail, open, heart, shield, shieldAt };
}

// ------------------------------------------------------------------ cameras
function camAt(t: number, s: State): Cam {
  const lzPos = (): V => s.liz.kind === "wall" ? wallPos(s.liz.w, s.liz.u, s.liz.v) : s.liz.kind === "flat" ? s.liz.pos : [0, 1, -2];
  const near = 0.005;
  if (t < T.rakh) { const k = seg(t, 0, T.rakh); return { pos: lerp3([0.0, 1.0, 0.7], [-0.05, 1.05, 0.45], k), target: [-0.9, 1.45, -1.6], fov: 50 }; }
  if (t < T.wall) { if (t < 5.7) return { pos: [1.65, 1.5, 1.55], target: [0.15, 0.9, -1.2], fov: 44 }; const L = lzPos(); return { pos: add(L, [0.14, 0.02, 0.38]), target: add(L, [0.02, 0.05, 0]), fov: 40, near }; }
  if (t < T.scream) { const k = seg(t, T.wall, T.scream); const L = lzPos(); return { pos: add(L, [-0.1, 0.05, lerp(0.75, 0.6, k)]), target: add(L, [-0.06, 0.1, 0]), fov: 46, near }; }
  if (t < T.scream2) return { pos: [-0.66, 1.92, -2.06], target: headOf(s.girl), fov: 48, near };
  if (t < T.chase) { const h = headOf(s.girl); return { pos: add(h, [0.12, -0.18, -0.85]), target: add(h, [0, 0.02, 0]), fov: 36 }; }
  if (t < T.hide) { const h = headOf(s.girl); return { pos: [0.15, 1.2, h[2] + 1.1], target: [-1.0, 1.35, h[2] - 0.6], fov: 44 }; }
  if (t < T.hide2) { const L = lzPos(); return { pos: add(L, [0.04, -0.06, 0.24]), target: add(L, [0, -0.02, 0]), fov: 38, near }; }
  if (t < T.night) return { pos: [-0.55, 1.7, -0.6], target: [-0.78, 1.8, -2.2], fov: 40, near };
  if (t < T.guard) { const k = seg(t, T.night, T.guard); return { pos: lerp3([1.75, 1.65, 1.85], [1.4, 1.45, 1.3], k), target: [-0.2, 0.95, -1.2], fov: 44 }; }
  if (t < T.mosq) return { pos: [-0.5, 1.65, -0.65], target: [-0.74, 1.72, -2.2], fov: 40, near };
  if (t < T.keede) { const h = headOf(s.girl); return { pos: add(h, [0.42, 0.32, 0.36]), target: add(h, [0, 0.04, 0]), fov: 38, near }; }
  if (t < T.eat) { const r = s.roaches[0]?.pos ?? [1.6, 0, 0.2]; return { pos: add(r, [-0.38, 0.14, -0.12]), target: add(r, [0.08, 0.02, 0.08]), fov: 40, near }; }
  if (t < T.eat2) { const L = lzPos(); return { pos: add(L, [0.1, 0.06, 0.34]), target: add(L, [0.03, 0.07, 0]), fov: 40, near }; }
  if (t < T.oneday) return { pos: [1.72, 0.32, 0.62], target: [2.16, 0.07, 0.31], fov: 40, near };
  if (t < 32.0) return { pos: [-0.2, 1.25, 0.9], target: [-1.8, 0.95, -1.2], fov: 46 };
  if (t < T.tail) return { pos: [-1.2, 1.4, -0.75], target: [-2.2, 0.95, -1.3], fov: 44 };
  if (t < T.tail2) { const L = lzPos(); return { pos: add(L, [0.32, 0.05, 0.06]), target: add(L, [0, 0.02, 0.0]), fov: 40, near }; }
  if (t < T.run) return { pos: [-1.82, 0.2, -1.02], target: [-2.1, 0.02, -1.3], fov: 40, near };
  if (t < T.happy) { const L = lzPos(); return { pos: add(L, [0.35, 0.15, 0.45]), target: L, fov: 42, near }; }
  if (t < T.later) { const h = headOf(s.girl); return { ...faceCam(h, s.girl.yaw, 1.25, 0.15, 0.0, 36) }; }
  if (t < T.nosleep) return { pos: [1.55, 1.55, 1.4], target: [0.15, 0.8, -1.0], fov: 44 };
  if (t < T.maa) { const h = headOf(s.girl); return { pos: add(h, [0.06, 0.62, 0.38]), target: add(h, [0, 0, 0.02]), fov: 40, near }; }
  if (t < T.maa2) return { pos: [-0.4, 1.45, 1.9], target: [0.83, 0.95, -0.87], fov: 46 };
  if (t < T.pehre) { const m = s.mom!; return faceCam(headOf(m), m.yaw, 1.15, -0.35, 0, 38); }
  if (t < T.ret) { const k = seg(t, T.pehre, T.ret); return { pos: lerp3([0.55, 1.22, -1.5], [0.48, 1.2, -1.62], k), target: [0.27, 1.13, -2.15], fov: 42, near }; }
  if (t < T.ret2) return { pos: [-0.85, 1.48, 0.15], target: [-2.3, 1.1, -0.45], fov: 42 };
  if (t < T.open) return { pos: [-1.88, 1.12, -0.35], target: [-2.36, 1.06, -0.42], fov: 40, near };
  if (t < T.moral) return { pos: [-0.4, 1.45, 0.9], target: [-1.85, 1.15, -0.45], fov: 44 };
  if (t < T.shakal) { const k = seg(t, T.moral, T.shakal); return { pos: lerp3([-1.2, 0.85, 0.3], [-1.15, 0.9, 0.05], k), target: [-0.82, 1.62, -2.1], fov: 48 }; }
  if (t < T.wide) { const L = lzPos(); return { pos: add(L, [0.12, 0.04, 0.34]), target: add(L, [0.05, 0.03, 0]), fov: 40, near }; }
  const k = seg(t, T.wide, END - 0.5); return { pos: lerp3([0.7, 1.35, 0.3], [1.7, 1.95, 1.9], k), target: [-0.35, 1.05, -1.35], fov: 46 };
}

// ------------------------------------------------------------------ props
const Lantern: React.FC<{ lit?: boolean }> = ({ lit }) => (
  <group position={[0, -0.2, 0]}>
    <mesh position={[0, 0.17, 0]}><torusGeometry args={[0.04, 0.004, 6, 14, Math.PI]} /><meshStandardMaterial color="#3a3a3a" metalness={0.6} /></mesh>
    <mesh castShadow position={[0, -0.04, 0]}><cylinderGeometry args={[0.06, 0.07, 0.04, 14]} /><meshStandardMaterial color="#5a4a30" metalness={0.5} roughness={0.5} /></mesh>
    <mesh position={[0, 0.06, 0]}><cylinderGeometry args={[0.048, 0.048, 0.15, 14]} /><meshStandardMaterial color="#fff0d0" transparent opacity={0.4} emissive="#ffb050" emissiveIntensity={lit ? 0.9 : 0} /></mesh>
    {lit ? <mesh position={[0, 0.05, 0]} scale={[0.016, 0.03, 0.016]}><sphereGeometry args={[1, 10, 8]} /><meshBasicMaterial color="#ffd070" /></mesh> : null}
    {lit ? <pointLight position={[0, 0.06, 0]} intensity={2.2} distance={3} decay={2} color="#ffb060" /> : null}
    <mesh castShadow position={[0, 0.15, 0]}><coneGeometry args={[0.06, 0.06, 14]} /><meshStandardMaterial color="#5a4a30" metalness={0.5} roughness={0.5} /></mesh>
  </group>
);
const Clock: React.FC<{ t: number }> = ({ t }) => {
  const face = useMemo(() => { const c = document.createElement("canvas"); c.width = c.height = 256; const x = c.getContext("2d")!; x.fillStyle = "#f6f0e2"; x.beginPath(); x.arc(128, 128, 124, 0, 7); x.fill();
    x.fillStyle = "#2a2018"; x.font = "bold 30px serif"; x.textAlign = "center"; x.textBaseline = "middle"; for (let i = 1; i <= 12; i++) { const a = (i / 12) * Math.PI * 2; x.fillText(String(i), 128 + Math.sin(a) * 96, 128 - Math.cos(a) * 96); }
    const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; return tx; }, []);
  const hr = -(t * 0.05 + 2.1), mn = -(t * 0.6);
  return (
    <group position={wallPos("back", -0.9, 1.95, 0.04)}>
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow><cylinderGeometry args={[0.19, 0.19, 0.05, 40]} /><meshStandardMaterial color="#7a3a1a" roughness={0.5} /></mesh>
      <mesh position={[0, 0, 0.026]}><circleGeometry args={[0.165, 40]} /><meshStandardMaterial map={face} roughness={0.6} /></mesh>
      <mesh position={[0, 0, 0.03]} rotation={[0, 0, hr]}><boxGeometry args={[0.012, 0.18, 0.004]} /><meshStandardMaterial color="#1a1410" /></mesh>
      <mesh position={[0, 0, 0.032]} rotation={[0, 0, mn]}><boxGeometry args={[0.008, 0.26, 0.004]} /><meshStandardMaterial color="#1a1410" /></mesh>
    </group>
  );
};
const skyTex = (kind: "day" | "night" | "golden") => {
  const c = document.createElement("canvas"); c.width = 256; c.height = 256; const x = c.getContext("2d")!;
  const gr = x.createLinearGradient(0, 0, 0, 256);
  if (kind === "night") { gr.addColorStop(0, "#0a1430"); gr.addColorStop(1, "#24345a"); } else if (kind === "day") { gr.addColorStop(0, "#6aa6e0"); gr.addColorStop(1, "#cfe4f2"); } else { gr.addColorStop(0, "#8a90c8"); gr.addColorStop(0.55, "#f8b070"); gr.addColorStop(1, "#e86a3a"); }
  x.fillStyle = gr; x.fillRect(0, 0, 256, 256);
  if (kind === "night") { const r = rng(3); for (let i = 0; i < 90; i++) { x.fillStyle = `rgba(255,255,255,${0.4 + r() * 0.6})`; x.fillRect(r() * 256, r() * 200, 1.5, 1.5); } x.fillStyle = "#f4f0dc"; x.beginPath(); x.arc(170, 70, 18, 0, 7); x.fill(); }
  // trees outside
  x.fillStyle = kind === "night" ? "#0c1a18" : kind === "day" ? "#4a7a3a" : "#5a3a2a"; for (let i = 0; i < 9; i++) { x.beginPath(); x.arc(i * 32 + 10, 230 - (i % 3) * 12, 34, 0, 7); x.fill(); }
  if (kind === "golden") { x.fillStyle = "#fff0c0"; x.beginPath(); x.arc(110, 165, 24, 0, 7); x.fill(); }
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; return tx;
};
const kitchenTex = () => {
  const c = document.createElement("canvas"); c.width = 256; c.height = 320; const x = c.getContext("2d")!; x.fillStyle = "#8a5a32"; x.fillRect(0, 0, 256, 320);
  x.fillStyle = "#6a4022"; x.fillRect(0, 150, 256, 10); x.fillRect(0, 230, 256, 90);
  const cols = ["#c0c0c8", "#b06a3a", "#d0b060", "#a0a0aa"]; for (let i = 0; i < 6; i++) { x.fillStyle = cols[i % 4]; x.beginPath(); x.ellipse(28 + i * 40, 128, 16, 22, 0, 0, 7); x.fill(); }
  x.fillStyle = "#3a3a3a"; x.fillRect(60, 200, 90, 30);
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; return tx;
};

// ------------------------------------------------------------------ the room (walls ±2.25, ceiling 2.85; window in left wall z -0.9..0.1, y 1..2; kitchen door in right wall z 0.6..1.4)
const World: React.FC<{ t: number; mode: Mode; open: number }> = ({ t, mode, open }) => {
  const { gl, scene } = useThree();
  gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap;
  const night = mode === "night" || mode === "memory"; const golden = mode === "golden"; const day = !night && !golden;
  scene.environment = null; gl.toneMappingExposure = night ? 1.35 : 1.05;
  const wall = useMemo(() => new THREE.MeshStandardMaterial({ map: mudTex(3, "#d8cdb2"), roughness: 0.95 }), []);
  const floor = useMemo(() => new THREE.MeshStandardMaterial({ map: woodTex(), color: "#9a7a5a", roughness: 0.8 }), []);
  const wood = useMemo(() => new THREE.MeshStandardMaterial({ map: woodTex(), color: "#6a4a30", roughness: 0.75 }), []);
  const skies = useMemo(() => ({ day: skyTex("day"), night: skyTex("night"), golden: skyTex("golden") }), []);
  const kitchen = useMemo(() => kitchenTex(), []);
  const sun = useMemo(() => { const l = new THREE.DirectionalLight(); l.castShadow = true; l.shadow.mapSize.set(2048, 2048); const c = l.shadow.camera; c.left = -3; c.right = 3; c.top = 3; c.bottom = -3; c.near = 1; c.far = 14; c.updateProjectionMatrix(); l.shadow.bias = -0.0004; l.shadow.normalBias = 0.02; return l; }, []);
  sun.position.set(-6.5, golden ? 1.9 : night ? 3.6 : 4.2, -0.4); sun.target.position.set(0.3, 0.5, -0.5); sun.target.updateMatrixWorld();
  sun.intensity = night ? 2.4 : golden ? 3.6 : 3.2; sun.color.set(night ? "#a8bce8" : golden ? "#ffa860" : "#fff0d8");
  const lamp = useMemo(() => { const l = new THREE.SpotLight(); l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -0.0006; l.angle = 1.1; l.penumbra = 0.7; l.decay = 2; l.distance = 7; return l; }, []);
  lamp.position.set(1.25, 0.82, -1.4); lamp.target.position.set(0.0, 0.9, -1.2); lamp.target.updateMatrixWorld();
  lamp.intensity = night ? 9 * (1 + 0.04 * Math.sin(t * 13)) : 0; lamp.color.set("#ffb060");
  const amb = night ? "#6a7ab8" : golden ? "#ffd0a0" : "#fff4e4";
  // shutters with glass panes, hinged on the window edges
  const shA = lerp(0, 1.55, open);
  const Shutter: React.FC<{ z: number; dir: number }> = ({ z, dir }) => (
    <group position={[-2.17, 1.5, z]} rotation={[0, dir * shA, 0]}>
      <group position={[0, 0, -dir * 0.25]}>
        {[[0, 0.48, 0.5, 0.04], [0, -0.48, 0.5, 0.04], [0, 0, 0.5, 0.03]].map(([, y, w, h], k) => <mesh key={"h" + k} position={[0, y, 0]} material={wood} castShadow><boxGeometry args={[0.035, h, w]} /></mesh>)}
        {[-0.23, 0.23].map((zz, k) => <mesh key={"v" + k} position={[0, 0, zz]} material={wood} castShadow><boxGeometry args={[0.035, 1.0, 0.04]} /></mesh>)}
        <mesh><boxGeometry args={[0.006, 0.94, 0.44]} /><meshStandardMaterial color="#cfe6f0" transparent opacity={0.16} roughness={0.05} metalness={0.3} /></mesh>
      </group>
    </group>
  );
  return (
    <group>
      <primitive object={sun} /><primitive object={sun.target} />
      <primitive object={lamp} /><primitive object={lamp.target} />
      <ambientLight intensity={night ? 0.6 : 0.55} color={amb} />
      {night ? <pointLight position={[2.6, 1.3, 1.0]} intensity={1.6} distance={4} decay={2} color="#ffb070" /> : null}
      <hemisphereLight args={[night ? "#6a7ab0" : golden ? "#ffd8b0" : "#f0f4ff", "#3a2a20", night ? 0.45 : 0.45]} />
      <directionalLight position={[1.5, 2.2, 3.5]} intensity={night ? 0.75 : 0.55} color={night ? "#8090c8" : golden ? "#ffd8b0" : "#fff4e4"} />
      {/* floor, walls, ceiling */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} material={floor} receiveShadow><planeGeometry args={[4.6, 4.6]} /></mesh>
      <mesh position={[0, 1.4, -2.25]} material={wall} receiveShadow><boxGeometry args={[4.6, 2.8, 0.1]} /></mesh>
      <mesh position={[0, 2.85, 0]} material={wall} receiveShadow castShadow><boxGeometry args={[4.6, 0.1, 4.6]} /></mesh>
      <mesh position={[0, 1.4, 2.25]} material={wall} receiveShadow><boxGeometry args={[4.6, 2.8, 0.1]} /></mesh>
      {/* right wall with the kitchen doorway */}
      <mesh position={[2.25, 1.4, -0.85]} material={wall} receiveShadow castShadow><boxGeometry args={[0.1, 2.8, 2.9]} /></mesh>
      <mesh position={[2.25, 1.4, 1.85]} material={wall} receiveShadow castShadow><boxGeometry args={[0.1, 2.8, 0.9]} /></mesh>
      <mesh position={[2.25, 2.4, 1.0]} material={wall} receiveShadow castShadow><boxGeometry args={[0.1, 0.8, 0.8]} /></mesh>
      <mesh position={[2.7, 1.0, 1.0]} rotation={[0, -Math.PI / 2, 0]}><planeGeometry args={[1.0, 2.0]} /><meshStandardMaterial map={kitchen} emissive="#ffb070" emissiveIntensity={night ? 0.05 : 0.25} emissiveMap={kitchen} /></mesh>
      <mesh position={[2.45, 0.001, 1.0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[0.5, 0.8]} /><meshStandardMaterial color="#6a5040" /></mesh>
      {/* left wall with the window opening */}
      <mesh position={[-2.25, 0.5, 0]} material={wall} castShadow receiveShadow><boxGeometry args={[0.1, 1.0, 4.6]} /></mesh>
      <mesh position={[-2.25, 2.4, 0]} material={wall} castShadow receiveShadow><boxGeometry args={[0.1, 0.8, 4.6]} /></mesh>
      <mesh position={[-2.25, 1.5, -1.575]} material={wall} castShadow receiveShadow><boxGeometry args={[0.1, 1.0, 1.35]} /></mesh>
      <mesh position={[-2.25, 1.5, 1.15]} material={wall} castShadow receiveShadow><boxGeometry args={[0.1, 1.0, 2.1]} /></mesh>
      {[-0.75, -0.55, -0.35, -0.15, 0.0].map((z, k) => <mesh key={"bar" + k} position={[-2.27, 1.5, z]} castShadow><cylinderGeometry args={[0.012, 0.012, 1.0, 6]} /><meshStandardMaterial color="#2a2a2a" metalness={0.6} roughness={0.5} /></mesh>)}
      <mesh position={[-2.29, 1.0, -0.4]} material={wood} castShadow receiveShadow><boxGeometry args={[0.34, 0.04, 1.06]} /></mesh>
      <Shutter z={-0.9} dir={1} /><Shutter z={0.1} dir={-1} />
      <mesh position={[-2.75, 1.5, -0.4]} rotation={[0, Math.PI / 2, 0]}><planeGeometry args={[2.6, 2.0]} /><meshBasicMaterial map={night ? skies.night : golden ? skies.golden : skies.day} toneMapped={false} /></mesh>
      <Clock t={t} />
      {/* a framed picture and a calendar for life */}
      <mesh position={wallPos("back", 1.25, 1.75, 0.02)} castShadow><boxGeometry args={[0.42, 0.32, 0.03]} /><meshStandardMaterial color="#5a3a20" /></mesh>
      <mesh position={wallPos("back", 1.25, 1.75, 0.036)}><planeGeometry args={[0.36, 0.26]} /><meshStandardMaterial color="#7aa0b8" /></mesh>
      <mesh position={wallPos("right", -1.4, 1.55, 0.012)} rotation={[0, -Math.PI / 2, 0]}><planeGeometry args={[0.3, 0.42]} /><meshStandardMaterial color="#f2ece0" /></mesh>
      {/* bed */}
      <mesh position={[0.3, 0.24, -0.5]} material={wood} castShadow receiveShadow><boxGeometry args={[1.12, 0.36, 2.14]} /></mesh>
      {[[-0.22, -1.52], [0.82, -1.52], [-0.22, 0.52], [0.82, 0.52]].map(([x, z], k) => <mesh key={"lg" + k} position={[x, 0.2, z]} material={wood} castShadow><boxGeometry args={[0.07, 0.4, 0.07]} /></mesh>)}
      <mesh position={[0.3, 0.52, -0.5]} castShadow receiveShadow><boxGeometry args={[1.04, 0.18, 2.04]} /><meshStandardMaterial color="#f0e6ea" roughness={0.9} /></mesh>
      <mesh position={[0.3, 0.67, -1.32]} castShadow receiveShadow scale={[0.3, 0.06, 0.18]}><sphereGeometry args={[1, 20, 12]} /><meshStandardMaterial color="#f6c8d4" roughness={0.9} /></mesh>
      <mesh position={[0.3, 0.68, -0.05]} castShadow receiveShadow><boxGeometry args={[1.06, 0.1, 0.9]} /><meshStandardMaterial color="#5a6ab0" roughness={0.95} /></mesh>
      {/* bedside table with lantern */}
      <mesh position={[1.25, 0.27, -1.4]} material={wood} castShadow receiveShadow><boxGeometry args={[0.45, 0.54, 0.4]} /></mesh>
      {mode === "night" || mode === "memory" ? <group position={[1.25, 0.74, -1.4]}><Lantern lit /></group> : <group position={[1.25, 0.74, -1.4]}><Lantern /></group>}
      {/* a broom leaning in the corner when not in her hand */}
      {/* dust motes in the light */}
      {Array.from({ length: 40 }, (_, k) => { const r = rng(700 + k); const u = (r() + t * 0.02) % 1; const p: V = [lerp(-2.1, 0.6, u), lerp(1.6, 0.7, u) + (r() - 0.5) * 0.6, -0.4 + (r() - 0.5) * 0.9];
        return <mesh key={"dm" + k} position={p}><sphereGeometry args={[0.003, 4, 3]} /><meshBasicMaterial color={night ? "#c8d8ff" : "#fff0c0"} transparent opacity={0.6} /></mesh>; })}
      <mesh position={[-1.0, 1.15, -0.45]} rotation={[0, 0, golden ? -0.25 : -0.42]} scale={[2.6, 1.0, 1.0]}><boxGeometry args={[1, 0.9, 0.95]} /><meshBasicMaterial color={night ? "#9ab0e0" : golden ? "#ffb070" : "#fff0d0"} transparent opacity={day ? 0.05 : golden ? 0.08 : 0.04} depthWrite={false} /></mesh>
    </group>
  );
};

// golden shield sign (पहरेदार)
const shieldGeo = (() => { const s = new THREE.Shape(); s.moveTo(0, 0.5); s.quadraticCurveTo(0.35, 0.45, 0.45, 0.4); s.quadraticCurveTo(0.45, -0.2, 0, -0.55); s.quadraticCurveTo(-0.45, -0.2, -0.45, 0.4); s.quadraticCurveTo(-0.35, 0.45, 0, 0.5);
  return new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 }); })();

const LizardAt: React.FC<{ place: LizPlace; p: LPose }> = ({ place, p }) => {
  if (place.kind === "none") return null;
  if (place.kind === "flat") return <group position={place.pos} rotation={[0, place.yaw, 0]} scale={LS}><Lizard p={p} /></group>;
  const ang = Math.atan2(-place.du, place.dv);
  return <group position={wallPos(place.w, place.u, place.v, 0.0)} rotation={[0, wallRot(place.w), 0]}><group rotation={[0, 0, ang]}><group rotation={[Math.PI / 2, Math.PI, 0]} scale={LS}><Lizard p={p} /></group></group></group>;
};

const HumanAt: React.FC<{ a: Act; look: HLook }> = ({ a, look }) => {
  const s = a.s ?? 1;
  if ((a.lie ?? 0) > 0.5) return <group position={a.pos} rotation={[0, a.yaw, 0]}><group position={[0, 0.12 * s, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={s}><Human look={look} p={a.p as HPose} /></group></group>;
  return <group position={a.pos} rotation={[0, a.yaw, 0]} scale={s}><Human look={look} p={a.p as HPose} /></group>;
};

const Scene: React.FC<{ t: number }> = ({ t }) => {
  const mode = modeAt(t);
  const s = stateAt(t, mode);
  const cam = camAt(t, s);
  return (
    <>
      <CameraRig cam={cam} />
      <World t={t} mode={mode} open={s.open} />
      {s.girl.show ? <HumanAt a={s.girl} look={GIRL} /> : null}
      {s.mom ? <HumanAt a={s.mom} look={MOM} /> : null}
      <LizardAt place={s.liz} p={s.lp} />
      {s.tail ? <group position={s.tail.pos} rotation={s.tail.life < 0.5 ? [Math.PI / 2, Math.PI / 2, 0] : [0, 0.6, 0]} scale={LS}><LooseTail t={t} life={s.tail.life} /></group> : null}
      {s.mosq.map((m, k) => <group key={"mq" + k} position={m} rotation={[0, t * 2 + k, 0]} scale={MQ}><Mosquito p={{ ...qRest(), fly: 1, phase: t * 30 + k * 3, eyes: 1 }} /></group>)}
      {s.roaches.map((r, k) => <group key={"rc" + k} position={r.pos} rotation={[0, r.yaw, 0]} scale={r.s}><Roach phase={t * 25 + k} /></group>)}
      {s.heart > 0 ? <group position={[-0.8, 1.78 + 0.03 * Math.sin(t * 3), -1.9]} scale={0.08 * s.heart}><Heart glow={0.6} /></group> : null}
      {s.shield > 0 ? <group position={add(s.shieldAt, [0, 0.01 * Math.sin(t * 4), 0])} scale={0.09 * s.shield} rotation={[0, Math.sin(t * 2) * 0.3, 0]}>
        <mesh geometry={shieldGeo}><meshStandardMaterial color="#e8b030" emissive="#ffb020" emissiveIntensity={0.7} metalness={0.7} roughness={0.25} /></mesh>
        <mesh scale={1.7}><sphereGeometry args={[0.45, 16, 12]} /><meshBasicMaterial color="#ffd060" transparent opacity={0.15} depthWrite={false} /></mesh>
      </group> : null}
    </>
  );
};

const CUTS = [T.rakh, 5.7, T.wall, T.scream, T.scream2, T.chase, T.hide, T.hide2, T.night, T.guard, T.mosq, T.keede, T.eat, T.eat2, T.oneday, T.tail, T.tail2, T.run, T.happy, T.later, T.nosleep, T.maa, T.maa2, T.ret, T.ret2, T.open, T.shakal, T.wide];
export const Chhipkali: React.FC = () => {
  const frame = useCurrentFrame(); const t = frame / FPS; const mode = modeAt(t); const grade = gradeAt(t, mode);
  const hit = t > 33.25 && t < 33.6 ? 1 - (t - 33.25) / 0.35 : 0;
  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <AbsoluteFill style={{ filter: gradeFilter(grade, frame), transform: layerTransform(frame, grade, false, hit) }}>
        <ThreeCanvas width={1080} height={1920} shadows camera={{ fov: 40, position: [0, 2, 6] }}><Scene t={t} /></ThreeCanvas>
      </AbsoluteFill>
      <Overlay t={t} frame={frame} subs={SUBS} grade={grade} cuts={CUTS} flashes={[T.rakh, T.pehre, T.ret, T.moral]} end={END} shake={hit * 0.5} />
      <div style={{ position: "absolute", right: 60, top: 1700, fontFamily: "sans-serif", fontWeight: 700, fontSize: 30, color: "rgba(255,255,255,0.8)", textShadow: "0 2px 8px rgba(0,0,0,0.6)" }}>@anshul_rathaur47</div>
    </AbsoluteFill>
  );
};
