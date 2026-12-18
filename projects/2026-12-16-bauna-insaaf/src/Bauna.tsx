import * as THREE from "three";
import { useMemo } from "react";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { AbsoluteFill, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";
import { HLook, HPose, Human, canvasTex, hRest, rng } from "./Real";
import { Act, V, add, headOf, yawTo } from "./Stage";
import { Cap, Captions, Grain, Shot, TransitionLayer, Vignette, back, clamp, eio, eout, seg } from "./ProKit";

// "Bauna Insaaf" — a short man's story reel. Street → bus → door → crowd → stadium → sunset hill.
export const DURATION = 1732;
const FPS = 30;
const END = DURATION / FPS;
const PI = Math.PI;
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const L3 = (a: V, b: V, k: number): V => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
type Cam = { pos: V; target: V; fov: number; roll?: number };

const fh = delayRender("fonts");
Promise.all([["Anton", "Anton-Regular.ttf"], ["PoppinsB", "Poppins-Black.ttf"], ["PoppinsM", "Poppins-Bold.ttf"]].map(([n, f]) => new FontFace(n, `url(${staticFile(f)})`).load().then((ff) => { document.fonts.add(ff); })))
  .then(() => continueRender(fh)).catch(() => continueRender(fh));

// ------------------------------------------------------------------ cast (new hero: short bearded man, mustard shirt, teal pants)
const HS = 0.72;
const HERO: HLook = { skin: "#c48a5e", hair: "#16100a", hairStyle: "short", top: "#f2b632", topStyle: "shirt", bottom: "#1f6f78", bottomStyle: "pants", beard: "#16100a", chappal: "plain" };
const T1: HLook = { skin: "#d09a70", hair: "#3a2414", hairStyle: "short", top: "#e0453a", topStyle: "shirt", bottom: "#2a2a38", bottomStyle: "pants", cap: "#1a3a8a" };
const T2: HLook = { skin: "#a8704a", hair: "#0e0a08", hairStyle: "short", top: "#3a8a4a", topStyle: "kurta", bottom: "#e8e0cc", bottomStyle: "pants", moustache: "#0e0a08" };
const T3: HLook = { skin: "#b88058", hair: "#1a120c", hairStyle: "short", top: "#6a4ab8", topStyle: "shirt", bottom: "#2a2a30", bottomStyle: "pants", glasses: "#222" };
const F1: HLook = { skin: "#c08a64", hair: "#2a1810", hairStyle: "bob", top: "#ff7ab0", topStyle: "blouse", bottom: "#2a3a6a", bottomStyle: "pants" };
const CROWD: HLook[] = Array.from({ length: 16 }, (_, i) => {
  const r = rng(40 + i); const tops = ["#e0453a", "#3a8adf", "#f2a03a", "#8a4ab8", "#2a9a7a", "#df4a8a", "#4a4a5a", "#c8c8c0"];
  const fem = r() < 0.35;
  return { skin: ["#c08a64", "#a8704a", "#8a5a3a", "#d09a70"][i % 4], hair: "#120c08", hairStyle: fem ? "bob" : "short", top: tops[i % 8], topStyle: fem ? "blouse" : r() < 0.5 ? "shirt" : "kurta", bottom: ["#2a2a38", "#3a4a6a", "#e8e0cc"][i % 3], bottomStyle: "pants", moustache: !fem && r() < 0.4 ? "#120c08" : undefined } as HLook;
});

// ------------------------------------------------------------------ timeline
const S = [0, 2.4, 3.8, 6.75, 10.0, 11.62, 14.02, 16.4, 20.04, 22.72, 25.0, 27.05, 29.42, 31.55, 33.94, 37.7, 40.2, 42.7, 46.0, 48.1, 50.2, 53.4, 99];
const TR: Shot["tr"][] = ["cut", "cut", "whipR", "dip", "cut", "up", "cut", "cut", "whipL", "whipR", "cut", "zoom", "up", "cut", "whipL", "cut", "whipR", "cut", "dip", "cut", "zoom", "up"];
const SHOTS: Shot[] = S.slice(1, -1).map((t, i) => ({ t, tr: TR[i + 1] }));
const shotAt = (t: number) => { let i = 0; while (i < S.length - 2 && t >= S[i + 1]) i++; return i; };
type Place = "street" | "bus" | "stadium" | "hill";
const placeOf = (i: number): Place => (i === 9 || i === 10 ? "bus" : i >= 14 && i <= 17 ? "stadium" : i === 21 ? "hill" : "street");
const skyOf = (i: number) => (i === 3 || i === 4 ? "sad" : i >= 5 && i <= 8 ? "warm" : i >= 14 && i <= 17 ? "night" : i >= 18 && i <= 20 ? "golden" : i === 21 ? "sunset" : "day");
const BUSO: V = [60, 0, 0], STO: V = [-90, 0, 0], HILLO: V = [0, 0, 250];
const P = (o: V, v: V): V => add(o, v);

// ------------------------------------------------------------------ poses
const laugh = (p: HPose, t: number, ph = 0, point = true) => {
  p.mouth = 0.65 + 0.25 * Math.sin(t * 15 + ph); p.smile = 1; p.eyes = 0.35; p.spine = -0.06 + 0.05 * Math.sin(t * 15 + ph); p.brow = 0.1;
  if (point) { p.armR = [-1.35, -0.1]; p.elbowR = -0.1; p.armL = [0.45, 0.25]; p.elbowL = -1.6; } else { p.armL = [0.45, 0.25]; p.armR = [0.45, -0.25]; p.elbowL = p.elbowR = -1.7; }
  return p;
};
const walkP = (t: number, spd = 9) => { const p = hRest(); p.walk = 1; p.phase = t * spd; return p; };
type Who = { look: HLook; a: Act };
const W = (look: HLook, pos: V, yaw: number, p: HPose, s = 1): Who => ({ look, a: { pos, yaw, p, s } });

function cast(t: number, i: number): Who[] {
  const out: Who[] = [];
  const hero = (pos: V, yaw: number, p: HPose) => out.push(W(HERO, pos, yaw, p, HS));
  switch (i) {
    case 0: {
      hero([0, 0, -4 + 0.9 * t], 0, walkP(t, 8.5));
      out.push(W(T1, [-1.3, 0, -6], 0.5, laugh(hRest(), t, 0), 1.06), W(T2, [1.5, 0, -6.6], -0.45, laugh(hRest(), t, 2), 1.04), W(F1, [2.3, 0, -8.5], -0.6, laugh(hRest(), t, 4, false), 1.0));
      break;
    }
    case 1: {
      const h = hRest(); h.headYaw = 0.9; h.headPitch = -0.35; h.anger = 0.55; h.brow = -0.2; h.mouth = 0.15; h.smile = -0.3; hero([0, 0, -1.9], 0, h);
      const p = laugh(hRest(), t); p.spine = 0.32; p.armR = [-0.95, 0.15]; p.elbowR = -0.45 + 0.15 * Math.sin(t * 12); p.headPitch = 0.35;
      out.push(W(T1, [0.62, 0, -2.15], -1.75, p, 1.06), W(T2, [-1.1, 0, -3.3], 0.8, laugh(hRest(), t, 2, false), 1.04));
      break;
    }
    case 2: {
      const tt = Math.min(t, 5.62);
      const row: [HLook, number, number][] = [[F1, -1.2, 1.0], [T1, -0.42, 1.06], [T2, 0.42, 1.04], [T3, 1.2, 1.1]];
      row.forEach(([lk, x, s], k) => { const p = hRest(); p.smile = 0.9; p.mouth = 0.25; p.armL = [0, -0.35]; p.armR = [0, 0.35]; p.elbowL = p.elbowR = -0.4;
        if (k === 2 && tt < 4.6) { p.armR = [-1.1, 0.4]; p.elbowR = -0.3; p.spine = 0.15; }
        p.headRoll = (k - 1.5) * 0.06; out.push(W(lk, [x, 0, -6.2], 0, p, s)); });
      const h = hRest(); const k2 = eout(seg(tt, 3.95, 4.5)); h.smile = 0.25 + 0.2 * k2; h.brow = 0.35; h.eyes = 1.1; h.mouth = 0.1; h.headPitch = -0.08; h.spine = 0.1 * (1 - k2);
      hero([lerp(0.15, 0, k2), 0, lerp(-6.0, -5.35, k2)], 0, h);
      break;
    }
    case 3: case 4: {
      const h = hRest(); h.headPitch = i === 3 ? 0.28 : 0.35; h.eyes = 0.45; h.brow = 0.55; h.smile = -0.45; h.mouth = 0.05; h.tear = seg(t, 7.8, 8.8) + (i === 4 ? 1 : 0); h.spine = 0.08;
      h.armL = [0.05, -0.05]; h.armR = [0.05, 0.05];
      hero([0, 0, -2], 0, h);
      if (i === 3) out.push(W(T1, [-1.6, 0, -8], 0.3, laugh(hRest(), t, 0), 1.06), W(T2, [1.4, 0, -8.6], -0.3, laugh(hRest(), t, 2), 1.04));
      else [T1, T2, T3, F1].forEach((lk, k) => { const an = (k / 4) * PI * 2 + 0.6; const pos: V = [Math.sin(an) * 1.7, 0, -2 + Math.cos(an) * 1.7]; out.push(W(lk, pos, yawTo(pos, [0, 0, -2]), laugh(hRest(), t, k * 1.3), 1.05)); });
      break;
    }
    case 5: { const h = hRest(); h.headPitch = -0.55; h.eyes = 1.05; h.mouth = 0.3; h.smile = 0.3; h.brow = 0.3; h.armL = [-0.2, -0.3]; h.armR = [-0.2, 0.3]; hero([0, 0, -2], 0, h); break; }
    case 6: { const h = hRest(); h.headPitch = 0.3; h.smile = 0.6; hero([0, 0, -2], 0, h); break; }
    case 7: { const h = hRest(); h.armR = [0.5, -0.1]; h.elbowR = -2.35; h.eyes = t > 17.0 ? 0.05 : 1; h.smile = 0.85; h.headPitch = -0.05; h.headRoll = 0.08; hero([0, 0, -2], 0, h); break; }
    case 8: { const h = hRest(); h.smile = 1; h.mouth = 0.35; h.eyes = 0.8; h.armR = [-2.6, 0.5]; h.elbowR = -0.5 - 0.35 * Math.sin(t * 9); h.headRoll = 0.08 * Math.sin(t * 4); hero([0, 0, -2], 0, h); break; }
    case 9: case 10: {
      const h = hRest(); h.sit = 0.75; h.thigh = -1.55; h.knee = 0.04; h.eyes = 0.05; h.smile = 0.9; h.armL = [-2.75, -0.55]; h.armR = [-2.75, 0.55]; h.elbowL = h.elbowR = -2.1; h.headRoll = 0.12; h.spine = -0.12;
      hero(P(BUSO, [-0.75, 0.235, -0.15]), 0, h);
      const g = hRest(); g.sit = 0.85; g.thigh = -2.05; g.knee = 2.55; g.anger = 0.5; g.brow = -0.2; g.headYaw = -0.6; g.smile = -0.3; g.armL = [-0.6, 0.15]; g.armR = [-0.6, -0.15]; g.elbowL = g.elbowR = -1.4; g.spine = 0.15;
      out.push(W(T3, P(BUSO, [0.75, 0.17, -0.2]), 0, g, 1.1));
      break;
    }
    case 11: {
      // tall man bumps the low door frame, hero walks through
      const bump = 28.05; const z3 = t < bump ? lerp(-22.6, -20.3, seg(t, 27.05, bump)) : lerp(-20.3, -20.9, eout(seg(t, bump, bump + 0.4)));
      const g = t < bump ? walkP(t, 8) : hRest(); if (t >= bump) { g.armR = [-2.5, 0.2]; g.elbowR = -2.2; g.eyes = 0.2; g.mouth = 0.6; g.anger = 0.4; g.headPitch = -0.2; g.spine = -0.12; }
      out.push(W(T3, [t < bump ? 0 : lerp(0, 0.55, seg(t, bump + 0.3, bump + 0.9)), 0, z3], 0, g, 1.1));
      const hz = lerp(-24.2, -18.4, seg(t, 27.05, 29.42)); const h = walkP(t, 10); h.smile = 1; h.mouth = 0.3; h.headYaw = t > 28.9 ? 0.9 : 0; h.eyes = 0.8; hero([t > 28.0 ? -0.15 : 0, 0, hz], 0, h);
      break;
    }
    case 12: case 13: {
      CROWD.forEach((lk, k) => { const r = rng(90 + k); const cx = -1.05 + (k % 4) * 0.7 + (r() - 0.5) * 0.1, cz = -11.6 + Math.floor(k / 4) * 0.62 + (r() - 0.5) * 0.12; if (Math.abs(cx) < 0.3) return;
        const p = hRest(); p.headYaw = (r() - 0.5) * 0.8; p.phase = t * 2 + k; p.spine = 0.03 * Math.sin(t * 2 + k); if (i === 13 && r() < 0.5) { p.anger = 0.4; p.headPitch = 0.1; }
        out.push(W(lk, [cx, 0, cz], (r() - 0.5) * 0.4, p, 1.02 + r() * 0.08)); });
      if (i === 12) { const hz = lerp(-12.9, -9.1, seg(t, 29.42, 31.55)); const h = walkP(t, 12); h.smile = 0.8; h.spine = 0.12; hero([0.04 * Math.sin(t * 9), 0, hz], 0, h); }
      else { const k = seg(t, 31.55, 32.5); const h = k < 1 ? walkP(t, 12) : hRest(); h.smile = 1; h.mouth = 0.4;
        if (k >= 1) { h.armL = [-2.8, -0.45]; h.armR = [-2.8, 0.45]; h.elbowL = h.elbowR = -0.2 - 0.25 * Math.abs(Math.sin(t * 8)); h.eyes = 0.3; h.mouth = 0.6; }
        hero([0, Math.max(0, Math.sin((t - 32.5) * 8)) * 0.1 * (k >= 1 ? 1 : 0), lerp(-8.7, -7.2, eout(k))], 0, h); }
      break;
    }
    case 14: { const h = walkP(t, 8); h.smile = 0.7; h.headPitch = -0.1; hero(P(STO, [0, 0, -4.5 + 0.75 * (t - 33.94)]), 0, h); break; }
    case 15: {
      const hit = 38.75; const sw = t < hit ? -2.3 + 0.2 * Math.sin(t * 3) : lerp(-2.3, 1.2, eout(seg(t, hit - 0.12, hit + 0.2)));
      const h = hRest(); h.armR = [-0.7, 0.2]; h.armL = [-0.7, -0.3]; h.elbowR = h.elbowL = -0.6; h.spine = 0.18; h.headYaw = -0.4; h.smile = t > hit ? 1 : 0.4; h.mouth = t > hit ? 0.5 : 0;
      h.handR = <group rotation={[sw, 0, 0]}><Bat /></group>;
      hero(P(STO, [0, 0, 0]), PI / 2, h);
      break;
    }
    case 16: { const run = seg(t, 40.2, 40.85); const h = run < 1 ? walkP(t, 13) : hRest(); h.smile = 1; h.mouth = 0.3; h.spine = 0.15; if (run >= 1) { h.armL = [-0.5, -0.6]; h.armR = [-0.5, 0.6]; h.headPitch = -0.1; }
      hero(P(STO, [0.25, 0, lerp(-1.6, -2.7, run)]), PI, h); break; }
    case 17: { const k = seg(t, 42.7, 43.25); const h = k < 1 ? walkP(t, 13) : hRest(); h.smile = 1; h.mouth = 0.4;
      if (t > 43.9) { h.armL = [-2.8, -0.4]; h.armR = [-2.8, 0.4]; h.elbowL = h.elbowR = -0.2; h.mouth = 0.7; h.eyes = 0.3; }
      hero(P(STO, [0.15, t > 43.9 ? Math.max(0, Math.sin((t - 43.9) * 7)) * 0.12 : 0, lerp(-1.0, -1.9, k)]), PI, h); break; }
    case 18: case 19: {
      const g = hRest(); g.headPitch = 0.38; g.eyes = 0.55; g.brow = 0.55; g.smile = -0.2; g.armR = [-2.25, -0.15]; g.elbowR = -2.3 + 0.1 * Math.sin(t * 3); g.spine = 0.08;
      if (t > 49.2) { g.armR = [-1.0, -0.1]; g.elbowR = -0.3; g.smile = 0.5; g.headPitch = 0.3; g.eyes = 0.9; }
      out.push(W(T1, [0, 0, -4.1], 0, g, 1.06));
      const h = hRest(); h.smile = 0.75; h.headPitch = -0.3; h.eyes = 1; if (t > 48.6) { h.armR = [-1.0, 0.1]; h.elbowR = -0.3; }
      hero([0.05, 0, -3.2], PI, h);
      break;
    }
    case 20: { const h = hRest(); h.smile = 0.6; h.headPitch = -0.05; h.armL = [0.05, -0.08]; h.armR = [0.05, 0.08]; hero([0, 0, -5.55], 0, h); break; }
    default: { const k = eio(seg(t, 53.5, 54.6)); const h = hRest(); h.armL = [lerp(0, -0.5, k), lerp(-0.1, -1.25, k)]; h.armR = [lerp(0, -0.5, k), lerp(0.1, 1.25, k)]; h.elbowL = h.elbowR = -0.15; h.smile = 1; h.headPitch = -0.2; h.eyes = 0.9; hero(P(HILLO, [0, 0, 0]), 0, h); }
  }
  return out;
}
const heroOf = (ws: Who[]) => ws.find((w) => w.look === HERO)!.a;

// ------------------------------------------------------------------ camera
function camAt(t: number, ws: Who[]): Cam {
  const i = shotAt(t), k = seg(t, S[i], S[i + 1]), e = eio(k);
  const h = headOf(heroOf(ws));
  switch (i) {
    case 0: return { pos: [lerp(0.7, 0.4, e), 0.42, 1.9], target: [0, 1.05, -4], fov: lerp(60, 48, eout(seg(t, 0, 0.18))) - 3 * e };
    case 1: return { pos: [lerp(-1.5, -1.3, e), 0.95, 0.5], target: [0.2, 1.15, -2.0], fov: 42 };
    case 2: return { pos: [0, 1.35, lerp(-2.0, -2.25, e)], target: [0, 1.2, -6], fov: 44 };
    case 3: return { pos: add(h, [0.18, -0.06, lerp(1.0, 0.72, e)]), target: add(h, [0, -0.02, 0]), fov: 34, roll: 0.1 };
    case 4: return { pos: [lerp(0.9, 0.5, e), 3.4, 0.2], target: [0, 0.3, -2], fov: 56 };
    case 5: return { pos: [0.4, 0.45, -0.75], target: [0, lerp(2.2, 4.5, e), -6], fov: 56 };
    case 6: return { pos: [lerp(0.8, 0.7, e), 0.24, lerp(-0.3, -0.45, e)], target: [0, 0.22, -2], fov: 40 };
    case 7: return { pos: add(h, [lerp(-0.4, -0.2, e), -0.25, lerp(1.6, 1.25, e)]), target: add(h, [0, -0.22, 0]), fov: 38 };
    case 8: { const an = lerp(-0.6, 0.35, e); return { pos: [Math.sin(an) * 2.6, 1.05, -2 + Math.cos(an) * 2.6], target: add(h, [0, -0.25, 0]), fov: 40 }; }
    case 9: return { pos: P(BUSO, [lerp(0.15, 0.0, e), 1.65, lerp(3.4, 3.1, e)]), target: P(BUSO, [0, 0.55, -0.2]), fov: 56 };
    case 10: return { pos: P(BUSO, [0.1, 0.7, lerp(1.0, 0.8, e)]), target: P(BUSO, [-0.75, 0.55, -0.1]), fov: 50, roll: -0.05 };
    case 11: return { pos: [3.6, 1.15, lerp(-20.6, -20.2, e)], target: [0, 1.1, -20.4], fov: 54 };
    case 12: return { pos: [0.9, 7.6, -7.6], target: [0, 0, lerp(-11.3, -10.2, e)], fov: 44 };
    case 13: return { pos: [0.45, 0.8, lerp(-4.7, -4.9, e)], target: [0, 1.0, -7.4], fov: 50 };
    case 14: return { pos: P(STO, [0.6, 0.45, 1.2]), target: P(STO, [0, 2.0, -8]), fov: 52 };
    case 15: return { pos: P(STO, [lerp(2.2, 1.9, e), 0.95, 2.0]), target: P(STO, [0.5, 0.75, 0]), fov: 48 };
    case 16: return { pos: P(STO, [1.1, 0.65, lerp(-0.2, -0.6, e)]), target: P(STO, [-0.2, 0.8, -8]), fov: 50 };
    case 17: return { pos: P(STO, [1.6, 1.0, lerp(0.9, 0.6, e)]), target: P(STO, [-0.3, 1.1, -4.5]), fov: 48 };
    case 18: return { pos: [0.42, 0.85, -2.45], target: add(headOf(ws.find((w) => w.look === T1)!.a), [0, -0.05, 0]), fov: 40 };
    case 19: return { pos: [0.95, 0.5, lerp(-4.25, -4.35, e)], target: add(h, [0, -0.1, 0]), fov: 40 };
    case 20: return { pos: [0, 1.0, lerp(-2.5, -2.9, e)], target: [0, 0.9, -5.9], fov: 46 };
    default: return { pos: P(HILLO, [lerp(0.7, 0.2, e), lerp(0.3, 0.22, e), lerp(2.4, 4.0, e)]), target: P(HILLO, [0, lerp(0.95, 1.5, e), 0]), fov: 50 };
  }
}

// ------------------------------------------------------------------ sky
const SKY: Record<string, { top: string; mid: string; hor: string; fog: string; sun: string; exp: number; sunI: number }> = {
  day: { top: "#2f5fe8", mid: "#8ec2ff", hor: "#ffd2e6", fog: "#c8b8e8", sun: "#fff2e0", exp: 1.0, sunI: 2.6 },
  sad: { top: "#1a1a6a", mid: "#5a4ab0", hor: "#c88ad8", fog: "#7a6aa8", sun: "#c8c8ff", exp: 0.95, sunI: 1.8 },
  warm: { top: "#5a3ac8", mid: "#ff8ac0", hor: "#ffd890", fog: "#f0b8c8", sun: "#ffe0a0", exp: 1.05, sunI: 2.8 },
  night: { top: "#120838", mid: "#5a1f8a", hor: "#ff5ab0", fog: "#4a2a7a", sun: "#c8d8ff", exp: 1.0, sunI: 1.6 },
  golden: { top: "#3a2a9a", mid: "#ff6a8a", hor: "#ffb04a", fog: "#e89a80", sun: "#ffb070", exp: 1.05, sunI: 2.6 },
  sunset: { top: "#2a1a7a", mid: "#e0508a", hor: "#ffa040", fog: "#e08870", sun: "#ff9a50", exp: 1.08, sunI: 2.4 },
};
const skyMat = (p: (typeof SKY)[string]) => new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: new THREE.Color(p.top) }, mid: { value: new THREE.Color(p.mid) }, hor: { value: new THREE.Color(p.hor) } },
  vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);} ",
  fragmentShader: "uniform vec3 top; uniform vec3 mid; uniform vec3 hor; varying vec3 vP; void main(){ float h = vP.y; vec3 c = h < 0.0 ? hor : (h < 0.22 ? mix(hor, mid, h/0.22) : mix(mid, top, clamp((h-0.22)/0.55,0.0,1.0))); gl_FragColor = vec4(c,1.0);} " });
const Sky: React.FC<{ name: string; at: V }> = ({ name, at }) => {
  const { gl, scene } = useThree(); const p = SKY[name];
  const [sky, env] = useMemo(() => { const m = new THREE.Mesh(new THREE.SphereGeometry(600, 32, 16), skyMat(p)); const sc = new THREE.Scene(); sc.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), skyMat(p)));
    const pm = new THREE.PMREMGenerator(gl); const rt = pm.fromScene(sc, 0.02); pm.dispose(); return [m, rt.texture]; }, [name]); // eslint-disable-line react-hooks/exhaustive-deps
  sky.position.set(...at);
  scene.environment = env; scene.environmentIntensity = 0.75; gl.toneMappingExposure = p.exp;
  return <>
    <primitive object={sky} />
    <fog attach="fog" args={[p.fog, 25, 160]} />
    <ambientLight intensity={0.3} />
    <hemisphereLight args={[p.mid, "#5a4a3a", 0.75]} />
    <directionalLight position={add(at, [6, 10, 8])} intensity={p.sunI} color={p.sun} />
    <directionalLight position={add(at, [-8, 5, -6])} intensity={0.8} color={p.top} />
  </>;
};

// ------------------------------------------------------------------ props & sets
const BOX = new THREE.BoxGeometry(1, 1, 1);
const std = (c: string, r = 0.8, m = 0, e?: string, ei = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, emissive: e ?? "#000000", emissiveIntensity: ei });
const MC = new Map<string, THREE.Material>(); const mm = (k: string, f: () => THREE.Material) => { let m = MC.get(k); if (!m) { m = f(); MC.set(k, m); } return m; };
const B: React.FC<{ p: V; s: V; m: THREE.Material; r?: V }> = ({ p, s, m, r }) => <mesh geometry={BOX} material={m} position={p} scale={s} rotation={r} />;

const Bat: React.FC = () => <group position={[0, -0.03, 0.03]}>
  <mesh position={[0, -0.12, 0]} material={mm("grip", () => std("#1a1a1a", 0.9))}><cylinderGeometry args={[0.018, 0.018, 0.24, 10]} /></mesh>
  <B p={[0, -0.5, 0.01]} s={[0.1, 0.55, 0.035]} m={mm("willow", () => std("#e8c890", 0.6))} />
</group>;
const roadTex = () => canvasTex("road", 512, (x, n) => { x.fillStyle = "#5a5464"; x.fillRect(0, 0, n, n); for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(255,255,255,${Math.random() * 0.05})`; x.fillRect(Math.random() * n, Math.random() * n, 3, 3); } x.fillStyle = "#ffd24a"; for (let j = 0; j < 8; j++) x.fillRect(n / 2 - 5, j * 64 + 10, 10, 36); }, [1, 8]);
const awnTex = (a: string, b: string) => canvasTex("awn" + a + b, 128, (x, n) => { for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? a : b; x.fillRect((i * n) / 8, 0, n / 8, n); } });
const PAL = ["#ff6b6b", "#ffd166", "#06d6a0", "#4cc9f0", "#f72585", "#b388ff", "#ff9f1c", "#7bdff2"];
const Street: React.FC<{ t: number; i: number }> = ({ t, i }) => {
  const road = mm("road", () => new THREE.MeshStandardMaterial({ map: roadTex(), roughness: 0.85 }));
  const walk = mm("side", () => std("#d8c8b8", 0.9));
  const shops = useMemo(() => { const out: { x: number; z: number; h: number; c: string; a: string; s: number }[] = []; for (let k = 0; k < 14; k++) for (const s of [-1, 1]) { const r = rng(k * 7 + (s > 0 ? 3 : 0)); out.push({ x: s * 6.4, z: 6 - k * 4.1, h: 3.6 + r() * 3, c: PAL[(k * 3 + (s > 0 ? 1 : 0)) % 8], a: PAL[(k * 5 + 2 + (s > 0 ? 3 : 0)) % 8], s }); } return out; }, []);
  return <group>
    <mesh rotation={[-PI / 2, 0, 0]} position={[0, 0, -20]} material={road}><planeGeometry args={[6.4, 70]} /></mesh>
    {[-1, 1].map((s) => <B key={s} p={[s * 3.6, 0.08, -20]} s={[1.2, 0.16, 70]} m={walk} />)}
    <mesh rotation={[-PI / 2, 0, 0]} position={[0, -0.02, -20]} material={mm("gnd", () => std("#9a8a7a"))}><planeGeometry args={[200, 200]} /></mesh>
    {shops.map((sh, k) => <group key={k} position={[sh.x, 0, sh.z]}>
      <B p={[0, sh.h / 2, 0]} s={[4, sh.h, 3.9]} m={mm("shop" + sh.c, () => std(sh.c, 0.85))} />
      <B p={[-sh.s * 2.02, 1.05, 0]} s={[0.05, 2.0, 1.3]} m={mm("door", () => std("#2a1e2a", 0.6))} />
      <B p={[-sh.s * 2.02, 1.3, sh.s * 1.2]} s={[0.05, 0.9, 0.8]} m={mm("win", () => std("#ffe8b0", 0.3, 0, "#ffd890", 0.6))} />
      <mesh geometry={BOX} position={[-sh.s * 2.45, 2.45, 0]} rotation={[0, 0, sh.s * 0.35]} scale={[1.0, 0.06, 3.7]} material={mm("awn" + sh.a, () => new THREE.MeshStandardMaterial({ map: awnTex(sh.a, "#fff4e8"), roughness: 0.8 }))} />
      <B p={[-sh.s * 2.04, 3.1, 0]} s={[0.06, 0.55, 2.8]} m={mm("sign" + sh.a, () => std(sh.a, 0.5, 0, sh.a, 0.35))} />
    </group>)}
    {[-3, -9, -15, -27].map((z, k) => <group key={k} position={[0, 0, z]}>
      {Array.from({ length: 14 }, (_, j) => { const x = -3.9 + j * 0.6; const y = 4.4 - 0.5 * Math.sin((j / 13) * PI) + 0.04 * Math.sin(t * 4 + j); return <mesh key={j} position={[x, y - 0.15, 0]} rotation={[0, 0, PI]} material={mm("flag" + (j % 6), () => new THREE.MeshStandardMaterial({ color: PAL[j % 6], side: THREE.DoubleSide, roughness: 0.7 }))}><coneGeometry args={[0.2, 0.36, 3]} /></mesh>; })}
    </group>)}
    {/* low door frame (shot 11) */}
    <group position={[0, 0, -20]}>
      {[-0.8, 0.8].map((x) => <B key={x} p={[x, 0.95, 0]} s={[0.18, 1.9, 0.25]} m={mm("wood", () => std("#7a4a2a", 0.7))} />)}
      <B p={[0, 1.88, 0]} s={[1.9, 0.2, 0.3]} m={mm("wood", () => std("#7a4a2a", 0.7))} />
      <B p={[0, 2.2, 0]} s={[1.4, 0.4, 0.06]} m={mm("dsign", () => std("#ff9f1c", 0.5, 0, "#ff9f1c", 0.3))} />
    </group>
    {i === 20 ? <HeightChart /> : null}
  </group>;
};
const chartTex = () => canvasTex("chart", 512, (x, n) => {
  const g = x.createLinearGradient(0, 0, 0, n); g.addColorStop(0, "#7bdff2"); g.addColorStop(1, "#b388ff"); x.fillStyle = g; x.fillRect(0, 0, n, n);
  x.fillStyle = "#fff"; x.font = "bold 26px sans-serif"; for (let cm = 0; cm <= 200; cm += 10) { const y = n - (cm / 200) * n; x.fillRect(n * 0.35, y - 2, cm % 50 ? n * 0.12 : n * 0.3, 4); if (cm % 50 === 0 && cm > 0) x.fillText(cm + " cm", n * 0.68, y + 10); }
});
const HeightChart: React.FC = () => <mesh position={[0, 1.2, -6.1]} material={mm("chart", () => new THREE.MeshStandardMaterial({ map: chartTex(), roughness: 0.8 }))}><planeGeometry args={[1.6, 2.4]} /></mesh>;

const Grass: React.FC<{ at: V; k: number }> = ({ at, k }) => {
  const blades = useMemo(() => { const r = rng(5); return Array.from({ length: 140 }, () => { const a = r() * PI * 2, d = 0.18 + Math.sqrt(r()) * 1.0; return { x: Math.sin(a) * d, z: Math.cos(a) * d, d, h: 0.05 + r() * 0.08, c: r() }; }); }, []);
  if (k <= 0) return null;
  return <group position={at}>
    <mesh rotation={[-PI / 2, 0, 0]} position={[0, 0.005, 0]} material={mm("lawn", () => std("#4caf50", 0.9))} scale={1.25 * eout(k)}><circleGeometry args={[1, 40]} /></mesh>
    {blades.map((b, j) => { const g = clamp((k * 1.6 - b.d / 1.5)); if (g <= 0) return null; return b.c < 0.82
      ? <mesh key={j} position={[b.x, (b.h * g) / 2, b.z]} material={mm("blade", () => std("#3fae3a", 0.8))} scale={[1, g, 1]}><coneGeometry args={[0.025, b.h, 4]} /></mesh>
      : <mesh key={j} position={[b.x, 0.08 * g + 0.02, b.z]} scale={0.045 * back(g)} material={mm("flw" + Math.floor(b.c * 50), () => std(PAL[Math.floor(b.c * 50) % 8], 0.6, 0, PAL[Math.floor(b.c * 50) % 8], 0.3))}><sphereGeometry args={[1, 10, 8]} /></mesh>; })}
  </group>;
};
const GodRays: React.FC<{ t: number; k: number }> = ({ t, k }) => k <= 0 ? null : <group position={[0, 0, -2]}>
  {[0, 1, 2, 3, 4].map((j) => <mesh key={j} position={[Math.sin(j * 1.3) * 0.6, 6, -1 + Math.cos(j * 1.3) * 0.6]} rotation={[0.1 * Math.sin(j), 0, 0.12 * Math.cos(j * 2)]} material={mm("ray", () => new THREE.MeshBasicMaterial({ color: "#ffe6a0", transparent: true, opacity: 0.035, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }))} scale={[1, k, 1]}><coneGeometry args={[0.9 + j * 0.25, 12, 24, 1, true]} /></mesh>)}
  {Array.from({ length: 36 }, (_, j) => { const r = rng(300 + j); const y = 6 - (((t * 1.2 + r() * 6) % 6)); return <mesh key={"s" + j} position={[(r() - 0.5) * 2.4, y, (r() - 0.5) * 2.4]} material={mm("spk", () => new THREE.MeshBasicMaterial({ color: "#fff6c8", toneMapped: false }))} scale={0.025 + r() * 0.02}><sphereGeometry args={[1, 6, 6]} /></mesh>; })}
</group>;

const Bus: React.FC<{ t: number }> = ({ t }) => {
  const winT = useMemo(() => { const tx = canvasTex("buswin", 256, (x, n) => { const g = x.createLinearGradient(0, 0, 0, n); g.addColorStop(0, "#8ec2ff"); g.addColorStop(0.6, "#ffd2e6"); g.addColorStop(1, "#7ad07a"); x.fillStyle = g; x.fillRect(0, 0, n, n); for (let i = 0; i < 9; i++) { x.fillStyle = PAL[i % 8]; x.fillRect(i * 30, n * 0.55, 20, n * 0.3); } }, [1, 1]); tx.wrapS = THREE.RepeatWrapping; return tx; }, []);
  winT.offset.x = t * 0.6;
  const seat = mm("seat", () => std("#d8344a", 0.6)); const frame = mm("frame", () => std("#c8c8d0", 0.3, 0.7));
  return <group position={BUSO}>
    <B p={[0, -0.05, -1]} s={[3, 0.1, 10]} m={mm("bfloor", () => std("#4a4a58", 0.8))} />
    <B p={[0, 2.35, -1]} s={[3, 0.1, 10]} m={mm("bceil", () => std("#f0ece4", 0.8))} />
    {[-1, 1].map((s) => <group key={s}>
      <B p={[s * 1.5, 0.45, -1]} s={[0.08, 0.9, 10]} m={mm("bwall", () => std("#2a8ab8", 0.7))} />
      <B p={[s * 1.5, 2.15, -1]} s={[0.08, 0.4, 10]} m={mm("bwall", () => std("#2a8ab8", 0.7))} />
      <mesh position={[s * 1.52, 1.35, -1]} rotation={[0, -s * PI / 2, 0]}><planeGeometry args={[10, 0.9]} /><meshBasicMaterial map={winT} toneMapped={false} /></mesh>
      {[-4, -3.05, -2.1, -1.15, -0.2].map((z) => <group key={z} position={[s * 0.75, 0, z]}>
        <B p={[0, 0.45, 0]} s={[1.1, 0.1, 0.48]} m={seat} />
        <B p={[0, 0.85, -0.26]} s={[1.1, 0.75, 0.1]} m={seat} />
        <B p={[0, 0.22, 0]} s={[0.06, 0.44, 0.06]} m={frame} />
      </group>)}
    </group>)}
    {[-3.5, -1.6, 0.3].map((z) => <mesh key={z} position={[0.35, 1.2, z]} material={mm("pole", () => std("#ffd166", 0.3, 0.6))}><cylinderGeometry args={[0.025, 0.025, 2.4, 10]} /></mesh>)}
    <pointLight position={[0, 2.1, 0]} intensity={6} distance={8} color="#fff0e0" />
  </group>;
};

const fieldTex = () => canvasTex("field", 512, (x, n) => { for (let i = 0; i < 16; i++) { x.fillStyle = i % 2 ? "#2f9e44" : "#37b24d"; x.fillRect(0, (i * n) / 16, n, n / 16); } }, [3, 3]);
const crowdTex = () => canvasTex("crowd", 512, (x, n, r) => { x.fillStyle = "#2a1a4a"; x.fillRect(0, 0, n, n); for (let i = 0; i < 2600; i++) { x.fillStyle = PAL[Math.floor(r() * 8)]; x.fillRect(r() * n, r() * n, 4, 4); } }, [8, 1]);
const boardTex = (txt: string) => canvasTex("board" + txt, 512, (x, n) => { x.fillStyle = "#0a0a18"; x.fillRect(0, 0, n, n); x.strokeStyle = "#ffd24a"; x.lineWidth = 14; x.strokeRect(10, 10, n - 20, n - 20); x.fillStyle = "#ffd24a"; x.font = "bold 92px sans-serif"; x.textAlign = "center"; x.fillText(txt, n / 2, n / 2 + 32); });
const ballTex = () => canvasTex("fball", 256, (x, n) => { x.fillStyle = "#f8f8f8"; x.fillRect(0, 0, n, n); x.fillStyle = "#111"; for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { x.beginPath(); x.arc(i * 64 + (j % 2) * 32 + 16, j * 90 + 40, 16, 0, PI * 2); x.fill(); } });
const recTex = () => canvasTex("rec", 512, (x, n) => { x.fillStyle = "rgba(140,210,255,0.35)"; x.fillRect(0, 0, n, n); x.fillStyle = "#ffffff"; x.font = "bold 110px sans-serif"; x.textAlign = "center"; x.fillText("RECORD", n / 2, n / 2 + 40); x.strokeStyle = "#ffffff"; x.lineWidth = 10; x.strokeRect(8, 8, n - 16, n - 16); });

const Stadium: React.FC<{ t: number; i: number }> = ({ t, i }) => {
  const glow = mm("flood", () => new THREE.MeshBasicMaterial({ color: "#fffbe8", toneMapped: false }));
  const board = i <= 14 ? "ITIHAAS" : i === 15 ? "CRICKET" : i === 16 ? "FOOTBALL" : "RECORDS";
  // cricket ball
  const hit = 38.75; const ballP: V = t < hit ? L3([9, 0.9, 0.3], [0.45, 0.55, 0.15], seg(t, 37.7, hit)) : L3([0.45, 0.55, 0.15], [12, 14, -10], eout(seg(t, hit, hit + 1.4)));
  // football
  const kick = 40.9; const fk = seg(t, kick, kick + 1.0); const fb: V = t < kick ? [0.15, 0.11, -3.0] : [0.15 + Math.sin(fk * PI) * 2.2, 0.11 + Math.sin(fk * PI) * 1.4, lerp(-3.0, -10.4, fk)];
  // record glass
  const rk = 43.6; const rb: V = t < rk ? L3([0.15, 0.11, -2.1], [0.05, 1.3, -6], eio(seg(t, 43.15, rk))) : [0, -5, 0];
  const shards = useMemo(() => Array.from({ length: 44 }, (_, j) => { const r = rng(700 + j); return { x: (r() - 0.5) * 3, y: 0.4 + r() * 2, vx: (r() - 0.5) * 4, vy: 1 + r() * 3, vz: -1 - r() * 4, rot: r() * 10, s: 0.08 + r() * 0.18 }; }), []);
  return <group position={STO}>
    <mesh rotation={[-PI / 2, 0, 0]} material={mm("field", () => new THREE.MeshStandardMaterial({ map: fieldTex(), roughness: 0.9 }))}><circleGeometry args={[34, 64]} /></mesh>
    {[0, 1, 2].map((k) => <mesh key={k} position={[0, 2 + k * 3, 0]} material={mm("stand" + k, () => new THREE.MeshStandardMaterial({ map: crowdTex(), side: THREE.BackSide, roughness: 0.9, emissive: "#ffffff", emissiveMap: crowdTex(), emissiveIntensity: 0.25 }))}><cylinderGeometry args={[36 + k * 4, 34 + k * 4, 3.2, 64, 1, true]} /></mesh>)}
    {[45, 135, 225, 315].map((d) => { const a = (d * PI) / 180; return <group key={d} position={[Math.sin(a) * 40, 0, Math.cos(a) * 40]}>
      <mesh position={[0, 11, 0]} material={mm("pole2", () => std("#c8c8d0", 0.4, 0.6))}><cylinderGeometry args={[0.3, 0.4, 22, 8]} /></mesh>
      <mesh position={[0, 22, 0]} rotation={[0, a + PI, 0]} material={glow}><boxGeometry args={[5, 3, 0.3]} /></mesh>
      <mesh position={[0, 22, 0]} material={mm("halo", () => new THREE.MeshBasicMaterial({ color: "#fff2c0", transparent: true, opacity: 0.18, depthWrite: false, toneMapped: false }))}><sphereGeometry args={[6, 16, 12]} /></mesh>
    </group>; })}
    <mesh position={[0, 9, -33]} material={mm("board" + board, () => new THREE.MeshBasicMaterial({ map: boardTex(board), toneMapped: false }))}><planeGeometry args={[12, 6]} /></mesh>
    {i === 15 ? <>
      <B p={[3, 0.01, 0]} s={[20, 0.02, 2.6]} m={mm("pitch", () => std("#d8c08a", 0.9))} />
      {[0.12, 0, -0.12].map((z) => <B key={z} p={[-0.6, 0.36, z]} s={[0.03, 0.72, 0.03]} m={mm("stump", () => std("#f0e8d8", 0.6))} />)}
      <mesh position={ballP} material={mm("cball", () => std("#c81e1e", 0.4))}><sphereGeometry args={[0.07, 16, 12]} /></mesh>
      {t > hit ? Array.from({ length: 10 }, (_, j) => <mesh key={j} position={L3([0.45, 0.55, 0.15], [12, 14, -10], eout(seg(t - j * 0.03, hit, hit + 1.4)))} material={mm("trail", () => new THREE.MeshBasicMaterial({ color: "#ffd24a", transparent: true, opacity: 0.6, toneMapped: false }))} scale={0.06 * (1 - j / 10)}><sphereGeometry args={[1, 8, 6]} /></mesh>) : null}
    </> : null}
    {i === 16 ? <>
      <group position={[0, 0, -10.6]}>
        {[-1.9, 1.9].map((x) => <B key={x} p={[x, 0.75, 0]} s={[0.1, 1.5, 0.1]} m={mm("post", () => std("#ffffff", 0.4))} />)}
        <B p={[0, 1.5, 0]} s={[3.9, 0.1, 0.1]} m={mm("post", () => std("#ffffff", 0.4))} />
        <mesh position={[0, 0.75, -0.6 - (t > 41.9 ? 0.25 * Math.exp(-(t - 41.9) * 3) : 0)]} material={mm("net", () => new THREE.MeshBasicMaterial({ color: "#ffffff", wireframe: true, transparent: true, opacity: 0.5 }))}><planeGeometry args={[3.8, 1.5, 24, 10]} /></mesh>
      </group>
      <mesh position={fb} rotation={[t * 12, t * 5, 0]} material={mm("fball", () => new THREE.MeshStandardMaterial({ map: ballTex(), roughness: 0.5 }))}><sphereGeometry args={[0.11, 20, 14]} /></mesh>
      {t > kick ? Array.from({ length: 24 }, (_, j) => { const kk = seg(t - j * 0.035, kick, kick + 1.0); return kk > 0 ? <mesh key={j} position={[0.15 + Math.sin(kk * PI) * 2.2, 0.11 + Math.sin(kk * PI) * 1.4, lerp(-3.0, -10.4, kk)]} material={mm("magic" + (j % 3), () => new THREE.MeshBasicMaterial({ color: ["#7bdff2", "#f72585", "#ffd24a"][j % 3], toneMapped: false }))} scale={0.05 * (1 - j / 24)}><sphereGeometry args={[1, 8, 6]} /></mesh> : null; }) : null}
    </> : null}
    {i === 17 ? <>
      {t < rk ? <mesh position={[0, 1.3, -6]} material={mm("glass", () => new THREE.MeshBasicMaterial({ map: recTex(), transparent: true, toneMapped: false, side: THREE.DoubleSide }))}><planeGeometry args={[3, 2]} /></mesh>
        : shards.map((s, j) => { const d = t - rk; return <mesh key={j} position={[s.x + s.vx * d, s.y + s.vy * d - 4.9 * d * d, -6 + s.vz * d]} rotation={[s.rot * d, s.rot * d * 0.7, 0]} material={mm("shard", () => new THREE.MeshBasicMaterial({ color: "#bfe8ff", transparent: true, opacity: 0.75, toneMapped: false, side: THREE.DoubleSide }))} scale={s.s}><planeGeometry args={[1, 1.4]} /></mesh>; })}
      <mesh position={rb} rotation={[t * 12, 0, 0]} material={mm("fball", () => new THREE.MeshStandardMaterial({ map: ballTex(), roughness: 0.5 }))}><sphereGeometry args={[0.11, 20, 14]} /></mesh>
    </> : null}
  </group>;
};

const Hill: React.FC<{ t: number }> = ({ t }) => {
  const fl = useMemo(() => Array.from({ length: 160 }, (_, j) => { const r = rng(900 + j); const a = r() * PI * 2, d = 0.6 + r() * 9; return { a, d, c: PAL[j % 8], s: 0.04 + r() * 0.05 }; }), []);
  const hy = (d: number) => Math.sqrt(40 * 40 - d * d) - 40;
  return <group position={HILLO}>
    <mesh position={[0, -40, 0]} material={mm("hill", () => std("#5cbf4a", 0.95))}><sphereGeometry args={[40, 64, 32]} /></mesh>
    {[[-30, -55, -60, 30], [35, -50, -80, 35], [0, -70, -140, 60]].map(([x, y, z, r], k) => <mesh key={k} position={[x, y, z]} material={mm("hill2" + k, () => std(["#7a4ab8", "#b84a8a", "#5a3a9a"][k], 0.95))}><sphereGeometry args={[r, 32, 16]} /></mesh>)}
    {fl.map((f, j) => <mesh key={j} position={[Math.sin(f.a) * f.d, hy(f.d) + 0.03, Math.cos(f.a) * f.d]} material={mm("hf" + f.c, () => std(f.c, 0.6, 0, f.c, 0.35))} scale={f.s}><sphereGeometry args={[1, 8, 6]} /></mesh>)}
    <mesh position={[0, 26, -300]} material={mm("sun", () => new THREE.MeshBasicMaterial({ color: "#ffe2a0", toneMapped: false, fog: false }))}><circleGeometry args={[26, 48]} /></mesh>
    <mesh position={[0, 26, -301]} material={mm("sunh", () => new THREE.MeshBasicMaterial({ color: "#ffb070", transparent: true, opacity: 0.35, toneMapped: false, fog: false }))} scale={1 + 0.04 * Math.sin(t * 2)}><circleGeometry args={[48, 48]} /></mesh>
  </group>;
};

const CameraRig: React.FC<{ cam: Cam }> = ({ cam }) => {
  const { camera } = useThree(); const c = camera as THREE.PerspectiveCamera;
  c.position.set(...cam.pos); c.fov = cam.fov; c.near = 0.03; c.far = 1500;
  c.up.set(Math.sin(cam.roll ?? 0), Math.cos(cam.roll ?? 0), 0); c.lookAt(new THREE.Vector3(...cam.target)); c.updateProjectionMatrix();
  return null;
};
const PC = new THREE.PerspectiveCamera(40, 1080 / 1920, 0.03, 1500);
function proj(cam: Cam, p: V): [number, number] {
  PC.fov = cam.fov; PC.position.set(...cam.pos); PC.up.set(Math.sin(cam.roll ?? 0), Math.cos(cam.roll ?? 0), 0); PC.lookAt(new THREE.Vector3(...cam.target)); PC.updateProjectionMatrix(); PC.updateMatrixWorld();
  const v = new THREE.Vector3(...p).project(PC); return [((v.x + 1) / 2) * 1080, ((1 - v.y) / 2) * 1920];
}

const Scene: React.FC<{ t: number; cam: Cam; ws: Who[] }> = ({ t, cam, ws }) => {
  const i = shotAt(t); const place = placeOf(i);
  const at: V = place === "bus" ? BUSO : place === "stadium" ? STO : place === "hill" ? HILLO : [0, 0, -10];
  const grass = i === 6 ? seg(t, 14.2, 15.9) : i === 7 || i === 8 ? 1 : 0;
  return <>
    <CameraRig cam={cam} />
    <Sky name={skyOf(i)} at={at} />
    {place === "street" ? <Street t={t} i={i} /> : null}
    {place === "bus" ? <Bus t={t} /> : null}
    {place === "stadium" ? <Stadium t={t} i={i} /> : null}
    {place === "hill" ? <Hill t={t} /> : null}
    {grass > 0 ? <Grass at={[0, 0.0, -2]} k={grass} /> : null}
    <GodRays t={t} k={i === 5 ? eout(seg(t, 11.8, 12.8)) : i === 6 || i === 7 ? 0.7 : 0} />
    {i === 12 ? <mesh rotation={[-PI / 2, 0, 0]} position={[heroOf(ws).pos[0], 0.03, heroOf(ws).pos[2]]} material={mm("ring", () => new THREE.MeshBasicMaterial({ color: "#ffd24a", toneMapped: false, transparent: true, opacity: 0.9 }))}><ringGeometry args={[0.32, 0.42, 40]} /></mesh> : null}
    {ws.map((w, k) => <group key={k} position={w.a.pos} rotation={[0, w.a.yaw, 0]} scale={w.a.s ?? 1}><Human look={w.look} p={w.a.p} /></group>)}
  </>;
};

// ------------------------------------------------------------------ 2D overlays
const HEART = "M12 21s-7.5-4.6-9.6-9.3C.9 8.2 3 4.5 6.6 4.5c2.1 0 3.6 1.2 4.4 2.6l1 1.6 1-1.6c.8-1.4 2.3-2.6 4.4-2.6 3.6 0 5.7 3.7 4.2 7.2C19.5 16.4 12 21 12 21z";
const Icon: React.FC<{ at: [number, number]; k: number; size: number; children: React.ReactNode; rot?: number }> = ({ at, k, size, children, rot = 0 }) => {
  if (k <= 0) return null; const e = back(clamp(k));
  return <div style={{ position: "absolute", left: at[0] - size / 2, top: at[1] - size / 2, width: size, height: size, transform: `scale(${e}) rotate(${rot}deg)`, opacity: clamp(k * 2) }}>{children}</div>;
};
const XMark: React.FC = () => <svg viewBox="0 0 24 24" style={{ position: "absolute", inset: 0 }}><path d="M4 4L20 20M20 4L4 20" stroke="#ff2e2e" strokeWidth={3.2} strokeLinecap="round" style={{ filter: "drop-shadow(0 0 4px #ff2e2e)" }} /></svg>;
const Bubble: React.FC<{ at: [number, number]; k: number; text: string; color?: string }> = ({ at, k, text, color = "#fff" }) => {
  if (k <= 0) return null; const e = back(clamp(k));
  return <div style={{ position: "absolute", left: at[0], top: at[1], transform: `translate(-50%,-100%) scale(${e}) rotate(-4deg)`, transformOrigin: "50% 100%", opacity: clamp(k * 2) }}>
    <div style={{ background: color, color: "#111", fontFamily: "Anton", fontSize: 92, padding: "6px 34px", borderRadius: 40, border: "6px solid #111", boxShadow: "8px 8px 0 #111", whiteSpace: "nowrap" }}>{text}</div>
    <div style={{ width: 0, height: 0, margin: "-4px 0 0 60px", borderLeft: "26px solid transparent", borderRight: "8px solid transparent", borderTop: "46px solid #111" }} />
  </div>;
};
const pop = (t: number, a: number, b: number) => clamp(seg(t, a, a + 0.3)) * (1 - seg(t, b - 0.2, b));

const PicOverlays: React.FC<{ t: number; cam: Cam; ws: Who[] }> = ({ t, cam, ws }) => {
  const i = shotAt(t); const Pj = (p: V) => proj(cam, p); const hero = heroOf(ws); const h = headOf(hero);
  const t1 = ws.find((w) => w.look === T1)?.a; const t3 = ws.find((w) => w.look === T3)?.a;
  const chest: V = add(hero.pos, [0, 1.22 * HS, 0.12]);
  return <>
    {i === 1 && t1 ? <Bubble at={Pj(add(headOf(t1), [0, 0.25, 0]))} k={pop(t, 2.6, 3.8)} text="CHHOTU!" color="#ffd24a" /> : null}
    {i === 3 ? <Icon at={Pj(add(chest, [0.05, 0.05, 0.1]))} k={pop(t, 8.45, 10.0)} size={200}><svg viewBox="0 0 24 24" style={{ width: "100%", height: "100%", filter: "drop-shadow(0 0 16px #ff4a7a)" }}><path d={HEART} fill="#ff3a6a" /><text x="12" y="15" textAnchor="middle" fontFamily="Anton" fontSize="9" fill="#fff">?</text></svg></Icon> : null}
    {i === 4 ? ["HA HA", "HA!", "HAHA"].map((s, k) => <div key={k} style={{ position: "absolute", left: [180, 690, 420][k], top: [560, 640, 900][k] - (t - 10) * 40, fontFamily: "Anton", fontSize: 80, color: "#ffd24a", transform: `rotate(${[-12, 10, -5][k]}deg)`, opacity: 0.9 * seg(t, 10.1 + k * 0.2, 10.3 + k * 0.2), textShadow: "4px 4px 0 #111" }}>{s}</div>) : null}
    {i === 7 ? <Icon at={Pj(add(chest, [0.02, 0.06, 0.15]))} k={seg(t, 17.2, 17.6)} size={240 + 20 * Math.sin(t * 6)}><svg viewBox="0 0 24 24" style={{ width: "100%", height: "100%", filter: "drop-shadow(0 0 26px #ffd24a)" }}><path d={HEART} fill="#ff5a7a" /></svg></Icon> : null}
    {i === 8 ? <>
      <Icon at={[260, 520]} k={pop(t, 20.1, 22.7)} size={190} rot={-8}><svg viewBox="0 0 24 24" style={{ width: "100%", height: "100%" }}><path d="M2 18 L4 7 L9 12 L12 4 L15 12 L20 7 L22 18 Z" fill="#ffd24a" stroke="#8a5a00" strokeWidth={0.8} /></svg><div style={{ opacity: seg(t, 20.5, 20.7) }}><XMark /></div></Icon>
      <Icon at={[820, 560]} k={pop(t, 21.1, 22.7)} size={180} rot={8}><svg viewBox="0 0 24 24" style={{ width: "100%", height: "100%" }}><ellipse cx="12" cy="10" rx="7" ry="8" fill="#bfe8ff" stroke="#c8a040" strokeWidth={1.4} /><path d="M12 18v4M8 22h8" stroke="#c8a040" strokeWidth={1.4} /><path d="M9 7l2 2M14 6l1 1" stroke="#fff" strokeWidth={1} /></svg><div style={{ opacity: seg(t, 21.6, 21.8) }}><XMark /></div></Icon>
      <div style={{ position: "absolute", left: 140, top: 660, fontFamily: "PoppinsB", fontSize: 40, color: "#fff", opacity: pop(t, 20.2, 22.7), textShadow: "0 3px 8px #000" }}>GHAMAND</div>
      <div style={{ position: "absolute", left: 700, top: 690, fontFamily: "PoppinsB", fontSize: 40, color: "#fff", opacity: pop(t, 21.2, 22.7), textShadow: "0 3px 8px #000" }}>DIKHAWA</div>
    </> : null}
    {i === 9 ? <Icon at={Pj(add(h, [0.2, 0.3, 0]))} k={pop(t, 23.3, 25.0)} size={150}><div style={{ fontFamily: "Anton", fontSize: 110, color: "#fff", textShadow: "0 0 20px #7bdff2" }}>Zz</div></Icon> : null}
    {i === 11 && t3 && t > 28.05 ? <Icon at={Pj(add(headOf(t3), [0, 0.12, 0]))} k={pop(t, 28.05, 29.4)} size={220} rot={t * 200}><svg viewBox="0 0 24 24" style={{ width: "100%", height: "100%" }}>{[0, 1, 2, 3, 4].map((k) => { const a = (k / 5) * PI * 2; return <path key={k} transform={`translate(${12 + Math.cos(a) * 8} ${12 + Math.sin(a) * 8}) scale(0.22)`} d="M0-10L3-3 10-3 4 2 6 10 0 5-6 10-4 2-10-3-3-3Z" fill="#ffd24a" />; })}</svg></Icon> : null}
    {i === 13 ? <Icon at={Pj(add(h, [0, 0.35, 0]))} k={seg(t, 32.6, 32.9)} size={170}><div style={{ width: 170, height: 170, borderRadius: 85, background: "#ffd24a", border: "8px solid #fff", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "Anton", fontSize: 76, color: "#111", boxShadow: "0 0 30px #ffd24a" }}>1st</div></Icon> : null}
    {i === 20 ? <>
      <Icon at={Pj(add(hero.pos, [0, 0.06, 0.1]))} k={pop(t, 52.0, 53.4)} size={260}><XMark /></Icon>
      <Icon at={Pj(add(h, [0.55, 0.1, 0]))} k={pop(t, 50.4, 53.4)} size={240}><div style={{ fontFamily: "Anton", fontSize: 64, color: "#fff", textShadow: "0 4px 0 #000", whiteSpace: "nowrap" }}>KAD = ?</div></Icon>
    </> : null}
    {i === 21 ? <>
      <Icon at={Pj(add(h, [0.5, 0.55, 0]))} k={seg(t, 53.75, 54.2) * (1 - seg(t, 55.2, 55.6))} size={300}><svg viewBox="0 0 40 30" style={{ width: "100%", height: "100%", filter: "drop-shadow(0 0 18px #b388ff)" }}>
        {[[10, 16, 8], [18, 11, 10], [28, 15, 9], [20, 19, 9]].map(([x, y, r], k) => <circle key={k} cx={x} cy={y} r={r} fill="#fff" opacity={0.92} />)}
        {[[13, 15], [20, 11], [27, 16], [21, 19]].map(([x, y], k) => <path key={"s" + k} transform={`translate(${x} ${y}) scale(${0.25 + 0.05 * Math.sin(t * 5 + k)})`} d="M0-10L3-3 10-3 4 2 6 10 0 5-6 10-4 2-10-3-3-3Z" fill="#ffc83a" />)}
        <circle cx="12" cy="28" r="2" fill="#fff" /><circle cx="9" cy="31" r="1.2" fill="#fff" /></svg></Icon>
      <Icon at={Pj(add(hero.pos, [0, 1.22 * HS, 0.25]))} k={seg(t, 54.8, 55.3)} size={260 + 90 * eout(seg(t, 54.8, 56.2)) + 14 * Math.sin(t * 7)}><svg viewBox="0 0 24 24" style={{ width: "100%", height: "100%", filter: "drop-shadow(0 0 30px #ff4a7a)" }}><path d={HEART} fill="#ff3a6a" /></svg></Icon>
    </> : null}
  </>;
};

const CAPS: Cap[] = [
  [0.0, "Baune logon ka sab *mazak* udate hain."], [2.39, "Koi *chhotu* keh kar chidhata hai,"], [3.8, "toh koi *group photo* mein"], [5.0, "sabse aage khada kar deta hai."],
  [6.83, "Par kya kisi ne kabhi"], [7.9, "unke *dil* ki baat samjhi?"], [10.0, "Log unki height par *hans* dete hain,"], [11.64, "par yeh bhool jaate hain ki"],
  [13.0, "*uparwale* ne unhe kam height"], [14.5, "isliye di taaki woh *zameen* se jude rahein."], [16.42, "Unka *dil* aur mizaaj dono"], [18.6, "zameen ke bilkul kareeb hote hain,"],
  [20.06, "na *ghamand*,"], [21.1, "na *dikhawa*."], [22.76, "Socho, *bus* ho ya *train*,"], [24.2, "pair failane ki jagah"], [25.3, "unhe hamesha *aaram* se mil jaati hai."],
  [27.06, "Darwaze par *sir takrane* ka"], [28.5, "kabhi dar nahi."], [29.42, "Aur *bheed* mein bhi"], [30.5, "sabse pehle nikalne ka *hunar*"], [32.2, "sirf unhi ke paas hota hai."],
  [33.96, "Duniya unhe bauna keh kar"], [35.6, "mazak udati hai,"], [36.32, "par *itihaas* gawah hai,"], [37.72, "chahe *cricket* ke bhagwan"], [39.2, "*Sachin Tendulkar* hon,"],
  [40.25, "ya *football* ke jaadugar"], [41.7, "*Lionel Messi*,"], [42.72, "bade-bade *records*"], [43.98, "aksar kam height wale logon ne hi tode hain."],
  [46.0, "Isliye agli baar kisi ko"], [47.7, "bauna keh kar chidhane se pehle"], [49.5, "*yaad* rakhna,"], [50.24, "insaan ka *kad*"], [51.7, "uske *pairon* se nahi,"],
  [53.4, "uske *sapnon*"], [54.34, "aur uske *dil* se naapa jaata hai."],
];

const Screen: React.FC<{ t: number }> = ({ t }) => {
  const i = shotAt(t);
  const polar = t >= 5.62 && t < 6.75;
  return <>
    {polar ? <AbsoluteFill style={{ border: "46px solid #fbf7ee", borderBottomWidth: 230, boxShadow: "inset 0 0 0 4px rgba(0,0,0,0.15)", transform: `rotate(${-2 * eout(seg(t, 5.62, 5.9))}deg) scale(${1 - 0.04 * eout(seg(t, 5.62, 5.9))})` }}>
      <div style={{ position: "absolute", bottom: -190, left: 0, right: 0, textAlign: "center", fontFamily: "PoppinsB", fontSize: 54, color: "#333" }}>Group photo 📸</div>
    </AbsoluteFill> : null}
    {i === 15 ? <div style={{ position: "absolute", left: 0, width: 1080, top: 430, textAlign: "center", opacity: pop(t, 38.0, 40.2), transform: `scale(${0.8 + 0.2 * back(seg(t, 38.0, 38.3))})` }}><span style={{ background: "#1e64c8", color: "#fff", fontFamily: "PoppinsB", fontSize: 48, padding: "12px 30px", borderRadius: 18 }}>CRICKET KE BHAGWAN</span></div> : null}
    {i === 16 ? <div style={{ position: "absolute", left: 0, width: 1080, top: 430, textAlign: "center", opacity: pop(t, 40.4, 42.7), transform: `scale(${0.8 + 0.2 * back(seg(t, 40.4, 40.7))})` }}><span style={{ background: "#7a3ac8", color: "#fff", fontFamily: "PoppinsB", fontSize: 48, padding: "12px 30px", borderRadius: 18 }}>FOOTBALL KE JAADUGAR</span></div> : null}
    {i === 21 ? <div style={{ position: "absolute", left: 0, width: 1080, top: 330, textAlign: "center", opacity: seg(t, 55.6, 56.0) }}>
      <div style={{ fontFamily: "Anton", fontSize: 96, color: "#fff", lineHeight: 1.05, textShadow: "0 6px 0 rgba(0,0,0,0.4)" }}>KAD <span style={{ color: "#ffd24a" }}>DIL</span> SE</div>
      <div style={{ fontFamily: "PoppinsB", fontSize: 38, color: "#fff", marginTop: 8 }}>Share karo un dosto ke saath 💛</div>
    </div> : null}
    <div style={{ position: "absolute", left: 70, top: 290, color: "#fff", fontFamily: "PoppinsM", fontSize: 30, textShadow: "0 2px 8px rgba(0,0,0,0.8)", opacity: polar ? 0 : 0.95 }}>@anshul_rathaur47</div>
    <Captions caps={CAPS} t={t} end={56.4} y={1150} accent="#ffd24a" size={68} />
    <AbsoluteFill style={{ background: "#fff", opacity: Math.max(0, 1 - Math.abs(t - 5.6) / 0.12) * 0.95 + Math.max(0, 1 - Math.abs(t - 43.6) / 0.1) * 0.7 }} />
    <AbsoluteFill style={{ background: "#000", opacity: seg(t, END - 1.0, END) }} />
  </>;
};

export const Bauna: React.FC = () => {
  const frame = useCurrentFrame(); const t = frame / FPS; const i = shotAt(t);
  const ws = cast(t, i); const cam = camAt(t, ws);
  const grade = i === 3 || i === 4 ? "saturate(0.8) contrast(1.06) brightness(0.95) hue-rotate(-8deg)" : i >= 18 ? "contrast(1.08) saturate(1.3) brightness(1.04) sepia(0.12)" : "contrast(1.08) saturate(1.22) brightness(1.03)";
  return <AbsoluteFill style={{ backgroundColor: "#2a1a5a" }}>
    <TransitionLayer shots={SHOTS} t={t} grade={grade}>
      <ThreeCanvas width={1080} height={1920} camera={{ fov: 40, position: [0, 1.5, 3] }}><Scene t={t} cam={cam} ws={ws} /></ThreeCanvas>
      <PicOverlays t={t} cam={cam} ws={ws} />
    </TransitionLayer>
    <Vignette />
    <Grain frame={frame} amount={0.03} />
    <Screen t={t} />
  </AbsoluteFill>;
};
