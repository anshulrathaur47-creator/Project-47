import * as THREE from "three";
import { useMemo } from "react";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { AbsoluteFill, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";
import { HLook, HPose, Human, canvasTex, hRest, rng } from "./Real";
import { Act, V, add, headOf } from "./Stage";
import { Cap, Captions, Grain, Shot, TransitionLayer, Vignette, back, clamp, eio, eout, seg } from "./ProKit";

// "Titli aur Driver" — the nursery rhyme as the book tells it, then the real story: a storm outside.
export const DURATION = 1043;
const FPS = 30;
const END = DURATION / FPS;
const PI = Math.PI;
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const L3 = (a: V, b: V, k: number): V => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
type Cam = { pos: V; target: V; fov: number; roll?: number };

const fh = delayRender("fonts");
Promise.all([["Anton", "Anton-Regular.ttf"], ["PoppinsB", "Poppins-Black.ttf"], ["PoppinsM", "Poppins-Bold.ttf"]].map(([n, f]) => new FontFace(n, `url(${staticFile(f)})`).load().then((ff) => { document.fonts.add(ff); })))
  .then(() => continueRender(fh)).catch(() => continueRender(fh));

// ------------------------------------------------------------------ cast
const DRIVER: HLook = { skin: "#a8704a", hair: "#e8e6e0", hairStyle: "short", top: "#c8b078", topStyle: "shirt", bottom: "#6a5a3a", bottomStyle: "pants", beard: "#eceae4", moustache: "#eceae4", turban: "#e0782a" };
const PASS: HLook[] = Array.from({ length: 20 }, (_, i) => {
  const r = rng(140 + i); const tops = ["#3a8adf", "#e0453a", "#2a9a7a", "#f2a03a", "#8a4ab8", "#df4a8a", "#4a6a8a", "#c8c8c0", "#7a9a2a", "#ff7a5a"];
  const fem = r() < 0.45;
  return { skin: ["#c08a64", "#a8704a", "#8a5a3a", "#d09a70", "#b88058"][i % 5], hair: fem && r() < 0.3 ? "#4a2a18" : "#120c08", hairStyle: fem ? (r() < 0.5 ? "bob" : "bun") : "short", top: tops[i % 10], topStyle: fem ? "blouse" : r() < 0.5 ? "shirt" : "kurta",
    bottom: ["#2a2a38", "#3a4a6a", "#e8e0cc", "#5a3a2a"][i % 4], bottomStyle: "pants", moustache: !fem && r() < 0.4 ? "#120c08" : undefined, glasses: r() < 0.15 ? "#222" : undefined, bindi: fem && r() < 0.5 } as HLook;
});

// ------------------------------------------------------------------ timeline
const S = [0, 2.56, 4.9, 6.86, 8.94, 11.44, 12.78, 16.1, 18.8, 21.2, 24.32, 26.64, 28.4, 29.6, 99];
const TR: Shot["tr"][] = ["cut", "flash", "whipR", "cut", "whipL", "zoom", "dip", "up", "cut", "flash", "whipL", "cut", "zoom", "dip"];
const SHOTS: Shot[] = S.slice(1, -1).map((t, i) => ({ t, tr: TR[i + 1] }));
const shotAt = (t: number) => { let i = 0; while (i < S.length - 2 && t >= S[i + 1]) i++; return i; };
const isBook = (i: number) => i >= 1 && i <= 5;
const stormy = (i: number) => !isBook(i);
const BUS: V = [0, 0.5, 0], GARDEN: V = [0, 0, 160];
const B = (v: V): V => add(BUS, v);

// ------------------------------------------------------------------ Titli (anime butterfly girl)
type TP = { flap: number; open: number; eyes: number; brow: number; anger: number; mouth: number; smile: number; tear: number; wet: number; tilt: number; look: number };
const tRest = (): TP => ({ flap: 1, open: 0, eyes: 1, brow: 0, anger: 0, mouth: 0, smile: 0.6, tear: 0, wet: 0, tilt: 0, look: 0 });
const wingTex = (k: "up" | "lo") => canvasTex("wing" + k, 256, (x, n) => {
  x.clearRect(0, 0, n, n); x.save(); x.beginPath();
  if (k === "up") x.ellipse(n * 0.52, n * 0.42, n * 0.45, n * 0.36, -0.4, 0, PI * 2); else x.ellipse(n * 0.42, n * 0.56, n * 0.36, n * 0.3, 0.55, 0, PI * 2);
  const g = x.createRadialGradient(n * 0.05, n * 0.5, 6, n * 0.05, n * 0.5, n * 0.95);
  if (k === "up") { g.addColorStop(0, "#ffe14a"); g.addColorStop(0.45, "#ff5aa0"); g.addColorStop(0.9, "#7a3ae0"); } else { g.addColorStop(0, "#ffb04a"); g.addColorStop(0.5, "#ff4a8a"); g.addColorStop(0.95, "#4a5ae0"); }
  x.fillStyle = g; x.fill(); x.lineWidth = 12; x.strokeStyle = "#2a1040"; x.stroke(); x.clip();
  x.fillStyle = "#ffffff"; const sp = k === "up" ? [[0.82, 0.3], [0.88, 0.48], [0.74, 0.18], [0.7, 0.62]] : [[0.68, 0.78], [0.56, 0.84]];
  sp.forEach(([a, b]) => { x.beginPath(); x.arc(a * n, b * n, n * 0.04, 0, PI * 2); x.fill(); });
  x.restore();
});
const MC = new Map<string, THREE.Material>(); const mm = (k: string, f: () => THREE.Material) => { let m = MC.get(k); if (!m) { m = f(); MC.set(k, m); } return m; };
const std = (c: string, r = 0.8, m = 0, e?: string, ei = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, emissive: e ?? "#000000", emissiveIntensity: ei });
const wingMat = (k: "up" | "lo", wet: boolean) => mm("wing" + k + wet, () => new THREE.MeshStandardMaterial({ map: wingTex(k), transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, roughness: 0.5, color: wet ? "#9a9ac0" : "#ffffff", emissive: "#ff4a9a", emissiveIntensity: wet ? 0.05 : 0.18, emissiveMap: wingTex(k) }));
const SPH = new THREE.SphereGeometry(1, 20, 14);
const Sp: React.FC<{ p: V; s: V | number; m: THREE.Material }> = ({ p, s, m }) => <mesh geometry={SPH} material={m} position={p} scale={s} />;

const Titli: React.FC<{ p: TP; t: number }> = ({ p, t }) => {
  const beat = 0.5 + 0.5 * Math.sin(t * (p.wet > 0.5 ? 34 : 26));
  const a = lerp(0.25 + 1.0 * beat * p.flap, 1.35, p.open);
  const droop = -0.45 * p.wet;
  const wet = p.wet > 0.5;
  const skin = mm("tskin", () => std("#ffe0c8", 0.6));
  const dark = mm("tdark", () => std("#1a1030", 0.5));
  const white = mm("twhite", () => new THREE.MeshBasicMaterial({ color: "#ffffff" }));
  const pupilM = mm("tpup", () => std("#2a1a5a", 0.3));
  const tearM = mm("ttear", () => new THREE.MeshBasicMaterial({ color: "#7ad0ff", toneMapped: false }));
  const blush = mm("tblush", () => new THREE.MeshBasicMaterial({ color: "#ff8ab0", transparent: true, opacity: 0.7 }));
  const hairM = mm("thair", () => std("#5a2a9a", 0.6));
  const eyH = 0.017 * clamp(p.eyes, 0.08, 1.2);
  const Wing = (side: 1 | -1) => <group scale={[side, 1, 1]} rotation={[0, side * a, side * droop]}>
    <mesh position={[0.1, 0.06, 0]} material={wingMat("up", wet)}><planeGeometry args={[0.21, 0.19]} /></mesh>
    <mesh position={[0.075, -0.035, 0.002]} material={wingMat("lo", wet)}><planeGeometry args={[0.15, 0.14]} /></mesh>
  </group>;
  return <group rotation={[0, 0, p.tilt]}>
    {Wing(1)}{Wing(-1)}
    <Sp p={[0, 0.01, -0.01]} s={[0.021, 0.07, 0.021]} m={mm("tbody", () => std("#4a2a8a", 0.5))} />
    {[0.035, 0.0, -0.035].map((y) => <Sp key={y} p={[0, y, -0.008]} s={[0.023, 0.006, 0.023]} m={mm("tstripe", () => std("#ffd24a", 0.5))} />)}
    <group position={[0, 0.115, 0]} rotation={[0, p.look, 0]}>
      <Sp p={[0, 0, 0]} s={0.052} m={skin} />
      <Sp p={[0, 0.02, -0.008]} s={[0.056, 0.045, 0.054]} m={hairM} />
      <Sp p={[0.038, -0.01, -0.005]} s={[0.018, 0.03, 0.02]} m={hairM} />
      <Sp p={[-0.038, -0.01, -0.005]} s={[0.018, 0.03, 0.02]} m={hairM} />
      {[1, -1].map((s) => <group key={s}>
        <Sp p={[s * 0.019, -0.002, 0.044]} s={[0.013, eyH, 0.008]} m={white} />
        {p.eyes > 0.15 ? <><Sp p={[s * 0.019, -0.004, 0.05]} s={[0.009, Math.min(eyH, 0.013), 0.005]} m={pupilM} /><Sp p={[s * 0.016, 0.003, 0.054]} s={0.003} m={white} /></> : null}
        <mesh position={[s * 0.02, 0.022 - 0.004 * p.brow, 0.047]} rotation={[0, 0, s * (p.anger * 0.55 - p.brow * 0.35)]} material={dark}><boxGeometry args={[0.02, 0.0035, 0.003]} /></mesh>
        <Sp p={[s * 0.032, -0.016, 0.04]} s={[0.009, 0.005, 0.003]} m={blush} />
        {p.tear > 0 ? [0, 1].map((j) => { const k = ((t * 1.4 + j * 0.5) % 1); return <Sp key={j} p={[s * 0.026, -0.01 - k * 0.04, 0.046 - k * 0.004]} s={0.0045 * (1 - k * 0.4)} m={tearM} />; }) : null}
        <group position={[s * 0.015, 0.045, 0.01]} rotation={[-0.3, 0, -s * 0.45]}>
          <mesh position={[0, 0.03, 0]} material={dark}><cylinderGeometry args={[0.0015, 0.0015, 0.06, 5]} /></mesh>
          <Sp p={[0, 0.062, 0]} s={0.007} m={mm("ttip", () => std("#ff5aa0", 0.4, 0, "#ff5aa0", 0.5))} />
        </group>
      </group>)}
      {p.mouth > 0.25
        ? <Sp p={[0, -0.028, 0.046]} s={[0.009, 0.004 + 0.008 * p.mouth, 0.004]} m={mm("tmouth", () => std("#6a1a2a", 0.5))} />
        : <mesh position={[0, p.smile >= 0 ? -0.024 : -0.03, 0.048]} rotation={[0, 0, p.smile >= 0 ? PI : 0]} material={mm("tlip", () => std("#8a2a3a", 0.5))}><torusGeometry args={[0.008, 0.0018, 6, 12, PI]} /></mesh>}
    </group>
  </group>;
};
const TS = 1.6; // fantasy size

// ------------------------------------------------------------------ poses
const seated = (p: HPose) => { p.sit = 0.75; p.thigh = -1.6; p.knee = 1.55; return p; };
const drive = (t: number) => { const p = seated(hRest()); p.armL = [-1.15, -0.1]; p.armR = [-1.15, 0.1]; p.elbowL = p.elbowR = -0.65; p.spine = 0.06; p.headRoll = 0.02 * Math.sin(t * 2); return p; };
type Who = { look: HLook; a: Act };
const W = (look: HLook, pos: V, yaw: number, p: HPose, s = 1): Who => ({ look, a: { pos, yaw, p, s } });
const ROWS = [2.0, 1.0, 0.0, -1.0, -2.0];
const DPOS = B([-0.85, 0.2, 3.0]);

function cast(t: number, i: number): Who[] {
  const out: Who[] = [];
  // driver
  const d = drive(t);
  if (i === 0) { d.smile = 0.65; d.eyes = 0.85; d.headPitch = -0.02; }
  else if (i === 3) { d.smile = 0.3; }
  else if (i === 4) { d.headYaw = 1.2 * eout(seg(t, 8.94, 9.5)); d.smile = 0.9; d.mouth = 0.2 + 0.2 * Math.sin(t * 12) * (t > 9.9 && t < 11.1 ? 1 : 0); d.armL = [-1.0, -0.95]; d.elbowL = -0.5 - 0.9 * (0.5 + 0.5 * Math.sin(t * 9)); }
  else if (i === 5) { d.headYaw = 1.1; d.smile = -0.2; d.brow = 0.4; d.mouth = 0.3; d.eyes = 1.15; }
  else if (i === 6) { d.smile = 0.1; d.brow = 0.3; d.eyes = 0.8; d.headPitch = 0.1; }
  else if (i === 7 || i === 8) { d.smile = -0.1; d.brow = 0.55; d.eyes = 1.1; d.headPitch = -0.05; d.spine = 0.18; }
  else if (i === 11) { d.headYaw = 1.0; d.smile = 0.7; d.brow = 0.4; d.armL = [-1.35, -0.55]; d.elbowL = -0.25; }
  else if (i >= 12) { d.smile = 1; d.eyes = 0.75; d.headYaw = i === 12 ? 0.6 : 0.0; d.headPitch = 0.05; }
  if (i !== 1 && i !== 2 && i !== 9 && i !== 10) out.push(W(DRIVER, DPOS, 0, d));
  // passengers (book: busy, real: judging)
  if (i >= 3 && i <= 8 || i >= 11) {
    let k = 0;
    for (const z of ROWS) for (const sx of [-1, 1]) for (const dx of [-0.27, 0.27]) {
      const r = rng(500 + k); const p = seated(hRest()); p.phase = t + k; p.headYaw = (r() - 0.5) * 0.4; p.eyes = 0.9;
      if (i === 3 || i === 4 || i === 5) { p.headPitch = 0.12; p.smile = 0.2; if (r() < 0.35) { p.headPitch = 0.35; p.eyes = 0.5; p.armR = [-0.8, 0.2]; p.elbowR = -1.4; } }
      if (i === 6) { p.anger = 0.45 + r() * 0.3; p.brow = -0.2; p.smile = -0.3; p.headYaw = (dx * sx > 0 ? -1 : 1) * (0.3 + 0.2 * Math.sin(t * 3 + k)); p.mouth = r() < 0.5 ? 0.25 * (0.5 + 0.5 * Math.sin(t * 14 + k)) : 0;
        if (r() < 0.25) { p.armR = [-1.35, 0.05]; p.elbowR = -0.1; p.headYaw = 0; } }
      if (i >= 11) { p.smile = 0.3; p.eyes = 0.6; p.headPitch = 0.08; }
      out.push(W(PASS[k], B([sx * 0.75 + dx, 0.2, z]), 0, p, 0.98 + r() * 0.06)); k++;
    }
  }
  return out;
}

type Fly = { pos: V; yaw: number; p: TP } | null;
function titliAt(t: number, i: number): Fly {
  const p = tRest(); const bob = (f = 3, a = 0.05) => Math.sin(t * f) * a;
  switch (i) {
    case 0: return null;
    case 1: { const k = seg(t, 2.56, 4.9); p.smile = 1; p.mouth = 0.3; p.tilt = 0.25 * Math.sin(t * 2.5); return { pos: add(GARDEN, [lerp(-0.9, 0.7, k) + 0.25 * Math.sin(t * 3), 1.25 + bob(4, 0.18), 0.2 * Math.cos(t * 2)]), yaw: 0.5 * Math.sin(t * 2), p }; }
    case 2: { const k = eio(seg(t, 4.9, 5.95)); const fall = eout(seg(t, 6.1, 6.6));
      p.smile = lerp(1, -0.4, fall); p.brow = fall * 0.6; p.flap = lerp(1, 0.35, fall); p.eyes = lerp(1, 0.7, fall); p.tilt = 0.3 * fall;
      return { pos: add(L3([4.6, 2.3, 7.2], [2.2, 1.75, 4.0], k), [0, -0.45 * fall + bob(5, 0.05), 0]), yaw: -0.9, p }; }
    case 3: { const k = t < 8.3; p.look = k ? 0.7 * Math.sin((t - 6.86) * 3.2) : 0; p.smile = k ? -0.1 : -0.7; p.brow = k ? 0.3 : 0.8; p.eyes = k ? 1 : 0.55; p.tear = t > 8.3 ? 1 : 0; p.mouth = t > 8.4 ? 0.45 + 0.2 * Math.sin(t * 16) : 0;
      return { pos: B([0.04 + 0.12 * Math.sin(t * 1.7), 1.35 + bob(4, 0.04), 1.8]), yaw: 0, p }; }
    case 4: { p.smile = -0.5; p.brow = 0.6; p.tear = 1; p.eyes = 0.7; p.look = 0.4; return { pos: B([0.04, 1.35 + bob(4, 0.04), 1.8]), yaw: 0.6, p }; }
    case 5: { const away = eio(seg(t, 12.25, 12.78)); p.anger = 1; p.brow = -0.3; p.smile = -0.6; p.mouth = t < 12.4 ? 0.5 + 0.3 * Math.sin(t * 18) : 0; p.eyes = 0.9;
      return { pos: B([0.04, 1.35 + bob(6, 0.03), lerp(1.8, -1.2, away)]), yaw: lerp(0.3, PI, away), p }; }
    case 10: { const g = Math.sin(t * 2.3) * 0.5 + Math.sin(t * 5.1) * 0.25; p.wet = 1; p.flap = 1.3; p.smile = -0.8; p.brow = 0.8; p.tear = 1; p.eyes = 0.6; p.mouth = 0.3; p.tilt = 0.5 * g;
      return { pos: [2.75 + 0.35 * g + 0.25 * seg(t, 24.32, 26.6), 1.55 + 0.15 * Math.sin(t * 7), 5.6], yaw: -0.6 + 0.3 * g, p }; }
    case 11: { p.wet = 0.7; p.smile = -0.3; p.brow = 0.5; p.eyes = 0.8; return { pos: B([0.05, 1.3 + bob(5, 0.04), 2.5]), yaw: PI + 0.3, p }; }
    case 12: case 13: { const land = eio(seg(t, 28.4, 29.0)); const dash = B([-0.38, 1.04, 4.05]);
      p.wet = 0.2; p.open = land; p.flap = 1 - land; p.smile = 1; p.mouth = t > 29.0 && t < 29.6 ? 0.35 : 0; p.eyes = t > 29.2 ? 0.75 : 1; p.look = i === 12 ? -0.5 : 0;
      return { pos: L3(B([0.0, 1.35, 3.2]), dash, land), yaw: i === 12 ? 1.1 : PI - 0.55, p }; }
    default: return null;
  }
}

// ------------------------------------------------------------------ camera
function camAt(t: number, ws: Who[], fly: Fly): Cam {
  const i = shotAt(t), k = seg(t, S[i], S[i + 1]), e = eio(k);
  const dh = ws.length ? headOf(ws[0].a) : [0, 1.5, 0] as V;
  const tp: V = fly ? add(fly.pos, [0, 0.12 * TS, 0]) : [0, 1.5, 0];
  switch (i) {
    case 0: return { pos: add(dh, [lerp(0.45, 0.3, e), 0.08, lerp(0.95, 0.75, e)]), target: add(dh, [0, -0.08, 0]), fov: 38, roll: 0.06 };
    case 1: return { pos: add(GARDEN, [lerp(-0.4, 0.4, e), 1.0, 1.6]), target: add(tp, [0, -0.2, 0]), fov: 46 };
    case 2: return { pos: [lerp(4.4, 4.7, e), 1.45, 7.6], target: [2.5, 1.75, 4.3], fov: 46 };
    case 3: return { pos: B([0.05, 1.55, lerp(3.75, 3.55, e)]), target: B([0, 1.0, -1.5]), fov: 52 };
    case 4: return { pos: B([0.7, 1.75, 2.3]), target: add(dh, [0.05, -0.15, 0]), fov: 46 };
    case 5: return { pos: B([0.04, 1.42, lerp(2.55, 2.4, e)]), target: add(tp, [0, -0.04, 0]), fov: 40 };
    case 6: return { pos: B([-0.3, 2.1, 3.85]), target: B([0.1, 0.9, lerp(-0.6, -0.3, e)]), fov: 56, roll: -0.05 };
    case 7: return { pos: add(dh, [0.12, 0.1, lerp(1.0, 0.6, e)]), target: add(dh, [0, -0.06, 0]), fov: 36 };
    case 8: return { pos: B([-0.6, 1.55, lerp(2.3, 2.5, e)]), target: B([-0.45, 1.35, 4.45]), fov: 52 };
    case 9: return { pos: [lerp(-5.8, -5.3, e) + 0.05 * Math.sin(t * 23), 1.3 + 0.04 * Math.sin(t * 31), lerp(11.5, 10.6, e)], target: [-0.3, 1.5, 1.5], fov: 54 };
    case 10: return { pos: [3.55 + 0.03 * Math.sin(t * 29), 1.75, 6.85], target: add(tp, [-0.05, -0.05, 0]), fov: 40 };
    case 11: return { pos: B([0.1, 1.45, 3.95]), target: add(dh, [0.1, -0.1, 0]), fov: 44 };
    case 12: return { pos: B([lerp(0.4, 0.35, e), 1.5, 4.3]), target: B([-0.5, 1.15, 3.7]), fov: 60 };
    default: return { pos: B([lerp(0.35, 0.25, e), lerp(1.65, 1.8, e), lerp(1.9, 0.6, e)]), target: B([-0.45, 1.2, 4.0]), fov: 50 };
  }
}

// ------------------------------------------------------------------ sky
const SKY: Record<string, { top: string; mid: string; hor: string; fog: string; sun: string; exp: number; sunI: number; fogN: number }> = {
  book: { top: "#3a7bff", mid: "#9fd0ff", hor: "#ffe0f0", fog: "#d8c8f0", sun: "#fff2e0", exp: 1.0, sunI: 2.6, fogN: 30 },
  storm: { top: "#1c2370", mid: "#4050b8", hor: "#9a7ad8", fog: "#6a6ab0", sun: "#b8c8ff", exp: 1.0, sunI: 1.4, fogN: 10 },
};
const skyMat = (p: (typeof SKY)[string]) => new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: new THREE.Color(p.top) }, mid: { value: new THREE.Color(p.mid) }, hor: { value: new THREE.Color(p.hor) } },
  vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);} ",
  fragmentShader: "uniform vec3 top; uniform vec3 mid; uniform vec3 hor; varying vec3 vP; void main(){ float h = vP.y; vec3 c = h < 0.0 ? hor : (h < 0.22 ? mix(hor, mid, h/0.22) : mix(mid, top, clamp((h-0.22)/0.55,0.0,1.0))); gl_FragColor = vec4(c,1.0);} " });
const Sky: React.FC<{ name: string; at: V; flash: number }> = ({ name, at, flash }) => {
  const { gl, scene } = useThree(); const p = SKY[name];
  const [sky, env] = useMemo(() => { const m = new THREE.Mesh(new THREE.SphereGeometry(600, 32, 16), skyMat(p)); const sc = new THREE.Scene(); sc.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), skyMat(p)));
    const pm = new THREE.PMREMGenerator(gl); const rt = pm.fromScene(sc, 0.02); pm.dispose(); return [m, rt.texture]; }, [name]); // eslint-disable-line react-hooks/exhaustive-deps
  sky.position.set(...at);
  scene.environment = env; scene.environmentIntensity = 0.8; gl.toneMappingExposure = p.exp + flash * 0.8;
  return <>
    <primitive object={sky} />
    <fog attach="fog" args={[p.fog, p.fogN, 140]} />
    <ambientLight intensity={0.35 + flash} />
    <hemisphereLight args={[p.mid, "#5a4a3a", 0.8]} />
    <directionalLight position={add(at, [6, 10, 8])} intensity={p.sunI} color={p.sun} />
    <directionalLight position={add(at, [-8, 5, -6])} intensity={0.8} color={p.top} />
  </>;
};

// ------------------------------------------------------------------ sets
const BOX = new THREE.BoxGeometry(1, 1, 1);
const Bx: React.FC<{ p: V; s: V; m: THREE.Material; r?: V }> = ({ p, s, m, r }) => <mesh geometry={BOX} material={m} position={p} scale={s} rotation={r} />;
const PAL = ["#ff6b6b", "#ffd166", "#06d6a0", "#4cc9f0", "#f72585", "#b388ff", "#ff9f1c", "#7bdff2"];
const viewTex = (storm: boolean) => {
  const tx = canvasTex("view" + storm, 256, (x, n, r) => {
    const g = x.createLinearGradient(0, 0, 0, n);
    if (storm) { g.addColorStop(0, "#2a3080"); g.addColorStop(0.55, "#6a5ab8"); g.addColorStop(1, "#2a6a6a"); } else { g.addColorStop(0, "#8ec2ff"); g.addColorStop(0.6, "#ffd2e6"); g.addColorStop(1, "#7ad07a"); }
    x.fillStyle = g; x.fillRect(0, 0, n, n);
    for (let i = 0; i < 9; i++) { x.fillStyle = storm ? "#3a3a7a" : PAL[i % 8]; x.fillRect(i * 30, n * 0.55, 20, n * 0.3); }
    if (storm) { x.strokeStyle = "rgba(220,235,255,0.55)"; x.lineWidth = 2; for (let i = 0; i < 160; i++) { const a = r() * n, b = r() * n; x.beginPath(); x.moveTo(a, b); x.lineTo(a - 6, b + 22); x.stroke(); }
      x.fillStyle = "rgba(200,225,255,0.5)"; for (let i = 0; i < 60; i++) { x.beginPath(); x.arc(r() * n, r() * n, 2 + r() * 4, 0, PI * 2); x.fill(); } }
  }, [1, 1]);
  tx.wrapS = tx.wrapT = THREE.RepeatWrapping; return tx;
};
const boardTex = () => canvasTex("dest", 256, (x, n) => { x.fillStyle = "#111"; x.fillRect(0, 0, n, n); x.fillStyle = "#ffb020"; x.font = "bold 64px sans-serif"; x.textAlign = "center"; x.fillText("SHAHAR", n / 2, n / 2 + 22); });

const Bus: React.FC<{ t: number; storm: boolean; moving: boolean }> = ({ t, storm, moving }) => {
  const vt = useMemo(() => viewTex(storm), [storm]);
  vt.offset.x = moving ? t * 0.5 : 0; vt.offset.y = storm ? t * 1.6 : 0;
  const winM = useMemo(() => new THREE.MeshBasicMaterial({ map: vt, toneMapped: false }), [vt]);
  const body = mm("busbody", () => std("#ff6a2a", 0.55)); const stripe = mm("stripe", () => std("#ffd24a", 0.5));
  const seat = mm("seat", () => std("#2a8ab8", 0.6)); const frame = mm("frame", () => std("#c8c8d0", 0.3, 0.7));
  const wipe = storm ? Math.sin(t * 5) * 0.9 : 0;
  return <group position={BUS}>
    <Bx p={[0, -0.05, -0.8]} s={[3, 0.1, 10.5]} m={mm("bfloor", () => std("#4a4a58", 0.8))} />
    <Bx p={[0, 2.35, -0.8]} s={[3.1, 0.12, 10.6]} m={mm("broof", () => std("#f0ece4", 0.8))} />
    {[-1, 1].map((s) => <group key={s}>
      {/* right wall (s=-1) full; left wall (s=1) has the door gap at z 3.0..4.0 */}
      {(s === -1 ? [[-6, 4.45]] : [[-6, 3.0], [4.0, 4.45]]).map(([z0, z1], j) => <group key={j}>
        <Bx p={[s * 1.5, 0.45, (z0 + z1) / 2]} s={[0.08, 0.9, z1 - z0]} m={body} />
        <Bx p={[s * 1.54, 0.7, (z0 + z1) / 2]} s={[0.02, 0.14, z1 - z0]} m={stripe} />
        <Bx p={[s * 1.5, 2.15, (z0 + z1) / 2]} s={[0.08, 0.4, z1 - z0]} m={body} />
        {z1 - z0 > 2 ? <mesh position={[s * 1.47, 1.42, (z0 + z1) / 2]} rotation={[0, -s * PI / 2, 0]} material={winM}><planeGeometry args={[z1 - z0, 1.06]} /></mesh> : null}
      </group>)}
      <mesh position={[s * 1.5, -0.05, 2.9]} rotation={[0, 0, PI / 2]} material={mm("tyre", () => std("#1a1a1a", 0.9))}><cylinderGeometry args={[0.45, 0.45, 0.3, 20]} /></mesh>
      <mesh position={[s * 1.5, -0.05, -4.2]} rotation={[0, 0, PI / 2]} material={mm("tyre", () => std("#1a1a1a", 0.9))}><cylinderGeometry args={[0.45, 0.45, 0.3, 20]} /></mesh>
      <mesh position={[s * 1.1, 0.45, 4.47]} material={mm("hl", () => new THREE.MeshBasicMaterial({ color: "#fff6d0", toneMapped: false }))}><circleGeometry args={[0.16, 20]} /></mesh>
    </group>)}
    {/* front: lower panel, windshield, header with destination board */}
    <Bx p={[0, 0.45, 4.45]} s={[3, 0.9, 0.08]} m={body} />
    <Bx p={[0, 2.15, 4.45]} s={[3, 0.4, 0.08]} m={body} />
    <mesh position={[0, 2.15, 4.5]} material={mm("dest", () => new THREE.MeshBasicMaterial({ map: boardTex(), toneMapped: false }))}><planeGeometry args={[1.4, 0.3]} /></mesh>
    <mesh position={[0, 1.42, 4.42]} rotation={[0, PI, 0]} material={winM}><planeGeometry args={[3, 1.06]} /></mesh>
    <group position={[-0.7, 0.92, 4.38]} rotation={[0, 0, wipe]}><Bx p={[0, 0.42, 0]} s={[0.025, 0.85, 0.02]} m={mm("wiper", () => std("#111", 0.6))} /></group>
    <group position={[0.7, 0.92, 4.38]} rotation={[0, 0, wipe]}><Bx p={[0, 0.42, 0]} s={[0.025, 0.85, 0.02]} m={mm("wiper", () => std("#111", 0.6))} /></group>
    <Bx p={[0, -0.05, -6.05]} s={[3, 2.5, 0.08]} m={body} />
    <Bx p={[0, 1.15, -6.05]} s={[3, 2.5, 0.08]} m={body} />
    {/* dashboard + steering */}
    <Bx p={[0, 0.85, 4.15]} s={[2.9, 0.3, 0.5]} m={mm("dash", () => std("#2a2a38", 0.7))} />
    <mesh position={[-0.85, 1.0, 3.72]} rotation={[-1.1, 0, 0]} material={mm("wheel", () => std("#1a1a22", 0.5))}><torusGeometry args={[0.2, 0.025, 10, 28]} /></mesh>
    <mesh position={[-0.85, 0.98, 3.85]} rotation={[-1.0 + PI / 2, 0, 0]} material={mm("wheel", () => std("#1a1a22", 0.5))}><cylinderGeometry args={[0.03, 0.03, 0.4, 8]} /></mesh>
    <Bx p={[-0.85, 0.45, 3.0]} s={[0.6, 0.1, 0.5]} m={mm("dseat", () => std("#6a3a2a", 0.6))} />
    <Bx p={[-0.85, 0.95, 2.72]} s={[0.6, 0.9, 0.1]} m={mm("dseat", () => std("#6a3a2a", 0.6))} />
    {/* little marigold garland on the dashboard */}
    {Array.from({ length: 12 }, (_, j) => <mesh key={j} geometry={SPH} position={[-1.3 + j * 0.2, 1.97 - 0.12 * Math.sin((j / 11) * PI), 4.35]} scale={0.035} material={mm("mari" + (j % 2), () => std(j % 2 ? "#ff9f1c" : "#ffd24a", 0.6, 0, "#ff9f1c", 0.2))} />)}
    {[-1, 1].map((s) => ROWS.map((z) => <group key={s + "_" + z} position={[s * 0.75, 0, z]}>
      <Bx p={[0, 0.45, 0]} s={[1.1, 0.1, 0.48]} m={seat} />
      <Bx p={[0, 0.85, -0.26]} s={[1.1, 0.75, 0.1]} m={seat} />
      <Bx p={[0, 0.22, 0]} s={[0.06, 0.44, 0.06]} m={frame} />
    </group>))}
    {[-2.5, -0.5, 1.5].map((z) => <mesh key={z} position={[0.25, 1.2, z]} material={mm("pole", () => std("#ffd166", 0.3, 0.6))}><cylinderGeometry args={[0.025, 0.025, 2.4, 10]} /></mesh>)}
    <pointLight position={[0, 2.1, 1.5]} intensity={7} distance={9} color="#fff0d8" />
    <pointLight position={[-0.4, 1.6, 3.9]} intensity={2.5} distance={3} color="#ffd8a0" />
  </group>;
};

const Rain: React.FC<{ t: number; at: V; n?: number; area?: number; h?: number; slant?: number }> = ({ t, at, n = 900, area = 16, h = 9, slant = 0.25 }) => {
  const seeds = useMemo(() => { const r = rng(77); return Array.from({ length: n }, () => [r() - 0.5, r() - 0.5, r(), 9 + r() * 4]); }, [n]);
  const geo = useMemo(() => new THREE.BufferGeometry(), []);
  const arr = new Float32Array(n * 6);
  seeds.forEach(([x0, z0, ph, sp], j) => { const y = h - ((t * sp + ph * h) % h); const x = x0 * area - slant * (h - y); const z = z0 * area;
    arr.set([x, y, z, x + slant * 0.4, y + 0.4, z], j * 6); });
  geo.setAttribute("position", new THREE.BufferAttribute(arr, 3));
  return <lineSegments geometry={geo} position={at} material={mm("rain", () => new THREE.LineBasicMaterial({ color: "#d8e8ff", transparent: true, opacity: 0.7 }))} />;
};

const Street: React.FC<{ t: number; storm: boolean }> = ({ t, storm }) => {
  const trees = useMemo(() => Array.from({ length: 10 }, (_, j) => ({ x: (j % 2 ? -1 : 1) * (5 + (j % 3)), z: 10 - j * 4.5, h: 2.6 + (j % 3) * 0.5 })), []);
  const bend = storm ? 1 : 0;
  return <group>
    <mesh rotation={[-PI / 2, 0, 0]} position={[0, 0, 0]} material={mm("road" + storm, () => std(storm ? "#3a3a5a" : "#6a6474", storm ? 0.25 : 0.9, storm ? 0.3 : 0))}><planeGeometry args={[7, 80]} /></mesh>
    <mesh rotation={[-PI / 2, 0, 0]} position={[0, -0.01, 0]} material={mm("gnd" + storm, () => std(storm ? "#2f6a5a" : "#5cbf4a", 0.9))}><planeGeometry args={[200, 200]} /></mesh>
    {[-12, -6, 0, 6, 12, 18].map((z) => <Bx key={z} p={[-0.0, 0.005, z]} s={[0.12, 0.01, 2]} m={mm("lane", () => std("#ffd24a", 0.6))} />)}
    {/* bus stop shelter */}
    <group position={[3.6, 0, 0.2]}>
      {[[-1, -0.6], [1, -0.6], [-1, 0.6], [1, 0.6]].map(([x, z], j) => <Bx key={j} p={[x * 0.9, 1.1, z]} s={[0.07, 2.2, 0.07]} m={mm("post", () => std("#c8c8d0", 0.4, 0.6))} />)}
      <Bx p={[0, 2.22, 0]} s={[2.1, 0.08, 1.5]} m={mm("sroof", () => std("#06d6a0", 0.5))} />
      <Bx p={[0, 0.5, -0.5]} s={[1.6, 0.06, 0.4]} m={mm("bench", () => std("#ff9f1c", 0.6))} />
      <Bx p={[0.95, 1.9, 0]} s={[0.05, 0.4, 0.6]} m={mm("sign", () => std("#3a7bff", 0.5, 0, "#3a7bff", 0.3))} />
    </group>
    {trees.map((tr, j) => <group key={j} position={[tr.x, 0, tr.z]} rotation={[0, 0, bend * (0.22 + 0.1 * Math.sin(t * 6 + j))]}>
      <mesh position={[0, tr.h / 2, 0]} material={mm("trunk", () => std("#6a4a2a", 0.9))}><cylinderGeometry args={[0.09, 0.14, tr.h, 8]} /></mesh>
      {[0, 1, 2].map((k) => <mesh key={k} geometry={SPH} position={[(k - 1) * 0.45, tr.h + 0.2 + (k % 2) * 0.35, 0]} scale={0.75 - (k % 2) * 0.15} material={mm("leaf" + (j % 3), () => std(["#2a9a4a", "#4ab85a", "#1f8a6a"][j % 3], 0.8))} />)}
    </group>)}
  </group>;
};

const Garden: React.FC<{ t: number }> = ({ t }) => {
  const fl = useMemo(() => Array.from({ length: 120 }, (_, j) => { const r = rng(900 + j); const a = r() * PI * 2, d = 0.8 + r() * 6; return { x: Math.sin(a) * d, z: Math.cos(a) * d - 1.5, c: PAL[j % 8], h: 0.3 + r() * 0.5, s: 0.08 + r() * 0.07 }; }), []);
  return <group position={GARDEN}>
    <mesh rotation={[-PI / 2, 0, 0]} material={mm("lawn", () => std("#5cbf4a", 0.9))}><circleGeometry args={[40, 48]} /></mesh>
    {fl.map((f, j) => <group key={j} position={[f.x, 0, f.z]} rotation={[0, 0, 0.06 * Math.sin(t * 2 + j)]}>
      <mesh position={[0, f.h / 2, 0]} material={mm("stem", () => std("#2a8a3a", 0.8))}><cylinderGeometry args={[0.012, 0.012, f.h, 5]} /></mesh>
      <mesh geometry={SPH} position={[0, f.h, 0]} scale={[f.s, f.s * 0.5, f.s]} material={mm("pet" + f.c, () => std(f.c, 0.6, 0, f.c, 0.3))} />
      <mesh geometry={SPH} position={[0, f.h + 0.03, 0]} scale={f.s * 0.35} material={mm("ctr", () => std("#ffd24a", 0.5))} />
    </group>)}
    {[[-6, 2.5, -14, 5], [7, 3, -18, 6]].map(([x, y, z, r], k) => <mesh key={k} geometry={SPH} position={[x, y - r * 0.5, z]} scale={r} material={mm("bush" + k, () => std(k ? "#3aa85a" : "#2a9a7a", 0.9))} />)}
  </group>;
};

const CameraRig: React.FC<{ cam: Cam }> = ({ cam }) => {
  const { camera } = useThree(); const c = camera as THREE.PerspectiveCamera;
  c.position.set(...cam.pos); c.fov = cam.fov; c.near = 0.02; c.far = 1500;
  c.up.set(Math.sin(cam.roll ?? 0), Math.cos(cam.roll ?? 0), 0); c.lookAt(new THREE.Vector3(...cam.target)); c.updateProjectionMatrix();
  return null;
};
const PC = new THREE.PerspectiveCamera(40, 1080 / 1920, 0.02, 1500);
function proj(cam: Cam, p: V): [number, number] {
  PC.fov = cam.fov; PC.position.set(...cam.pos); PC.up.set(Math.sin(cam.roll ?? 0), Math.cos(cam.roll ?? 0), 0); PC.lookAt(new THREE.Vector3(...cam.target)); PC.updateProjectionMatrix(); PC.updateMatrixWorld();
  const v = new THREE.Vector3(...p).project(PC); return [((v.x + 1) / 2) * 1080, ((1 - v.y) / 2) * 1920];
}
const flashAt = (t: number) => Math.max(0, 1 - Math.abs(t - 22.72) / 0.09) + 0.6 * Math.max(0, 1 - Math.abs(t - 23.4) / 0.07);

const Scene: React.FC<{ t: number; cam: Cam; ws: Who[]; fly: Fly }> = ({ t, cam, ws, fly }) => {
  const i = shotAt(t); const storm = stormy(i);
  return <>
    <CameraRig cam={cam} />
    <Sky name={storm ? "storm" : "book"} at={i === 1 ? GARDEN : [0, 0, 0]} flash={i === 9 ? flashAt(t) : 0} />
    {i === 1 ? <Garden t={t} /> : <><Street t={t} storm={storm} /><Bus t={t} storm={storm} moving={i === 13 && t > 30.3} /></>}
    {storm && i !== 1 ? <Rain t={t} at={[cam.pos[0], 0, cam.pos[2]]} n={i === 9 || i === 10 ? 1100 : 500} slant={i === 9 || i === 10 ? 0.45 : 0.2} /> : null}
    {ws.map((w, k) => <group key={k} position={w.a.pos} rotation={[0, w.a.yaw, 0]} scale={w.a.s ?? 1}><Human look={w.look} p={w.a.p} /></group>)}
    {fly ? <group position={fly.pos} rotation={[0, fly.yaw, 0]} scale={TS}><Titli p={fly.p} t={t} /></group> : null}
  </>;
};

// ------------------------------------------------------------------ 2D overlays
const HEART = "M12 21s-7.5-4.6-9.6-9.3C.9 8.2 3 4.5 6.6 4.5c2.1 0 3.6 1.2 4.4 2.6l1 1.6 1-1.6c.8-1.4 2.3-2.6 4.4-2.6 3.6 0 5.7 3.7 4.2 7.2C19.5 16.4 12 21 12 21z";
const Icon: React.FC<{ at: [number, number]; k: number; size: number; children: React.ReactNode; rot?: number }> = ({ at, k, size, children, rot = 0 }) => {
  if (k <= 0) return null; const e = back(clamp(k));
  return <div style={{ position: "absolute", left: at[0] - size / 2, top: at[1] - size / 2, width: size, height: size, transform: `scale(${e}) rotate(${rot}deg)`, opacity: clamp(k * 2) }}>{children}</div>;
};
const Bubble: React.FC<{ at: [number, number]; k: number; text: string; color?: string }> = ({ at, k, text, color = "#fff" }) => {
  if (k <= 0) return null; const e = back(clamp(k));
  return <div style={{ position: "absolute", left: at[0], top: at[1], transform: `translate(-50%,-100%) scale(${e}) rotate(-4deg)`, transformOrigin: "50% 100%", opacity: clamp(k * 2) }}>
    <div style={{ background: color, color: "#111", fontFamily: "Anton", fontSize: 84, padding: "6px 34px", borderRadius: 40, border: "6px solid #111", boxShadow: "8px 8px 0 #111", whiteSpace: "nowrap" }}>{text}</div>
    <div style={{ width: 0, height: 0, margin: "-4px 0 0 60px", borderLeft: "26px solid transparent", borderRight: "8px solid transparent", borderTop: "46px solid #111" }} />
  </div>;
};
const pop = (t: number, a: number, b: number) => clamp(seg(t, a, a + 0.3)) * (1 - seg(t, b - 0.2, b));
const EYE = <svg viewBox="0 0 24 24" style={{ width: "100%", height: "100%", filter: "drop-shadow(0 0 14px #7bdff2)" }}><path d="M1 12C4 6 8 4 12 4s8 2 11 8c-3 6-7 8-11 8S4 18 1 12z" fill="#fff" stroke="#111" strokeWidth={1.2} /><circle cx="12" cy="12" r="4.6" fill="#3a7bff" /><circle cx="12" cy="12" r="2.2" fill="#111" /><circle cx="13.4" cy="10.6" r="1" fill="#fff" /></svg>;
const BOOK = <svg viewBox="0 0 24 24" style={{ width: "100%", height: "100%", filter: "drop-shadow(0 0 16px #ffd24a)" }}><path d="M2 5c3-1 6-1 10 1v14c-4-2-7-2-10-1z" fill="#fff4e0" stroke="#5a2a0a" strokeWidth={0.8} /><path d="M22 5c-3-1-6-1-10 1v14c4-2 7-2 10-1z" fill="#ffe8c8" stroke="#5a2a0a" strokeWidth={0.8} /><text x="17" y="15" textAnchor="middle" fontFamily="Anton" fontSize="8" fill="#e03a3a">?</text></svg>;

const PicOverlays: React.FC<{ t: number; cam: Cam; ws: Who[]; fly: Fly }> = ({ t, cam, ws, fly }) => {
  const i = shotAt(t); const Pj = (p: V) => proj(cam, p);
  const tp: V | null = fly ? add(fly.pos, [0, 0.2 * TS, 0]) : null;
  return <>
    {i === 5 && tp ? <Bubble at={((q) => [q[0], Math.max(560, q[1])] as [number, number])(Pj(add(tp, [0.02, 0.06, 0])))} k={pop(t, 11.6, 12.7)} text="HATT BADMAASH!" color="#ff6aa8" /> : null}
    {i === 3 && tp && t > 8.35 ? <Icon at={Pj(add(tp, [0.12, 0.05, 0]))} k={pop(t, 8.4, 8.94)} size={140}><svg viewBox="0 0 24 24" style={{ width: "100%", height: "100%" }}><path d="M12 2C8 8 6 11 6 14a6 6 0 0 0 12 0c0-3-2-6-6-12z" fill="#7ad0ff" stroke="#fff" strokeWidth={1} /></svg></Icon> : null}
    {i === 6 ? <div style={{ position: "absolute", left: 0, width: 1080, top: 560, textAlign: "center", opacity: pop(t, 14.6, 16.1), transform: `rotate(-8deg) scale(${1.4 - 0.4 * eout(seg(t, 14.6, 14.85))})` }}>
      <span style={{ fontFamily: "Anton", fontSize: 92, color: "#ff3a3a", border: "8px solid #ff3a3a", padding: "4px 26px", borderRadius: 14, background: "rgba(255,255,255,0.85)" }}>NEEYAT KHARAB?</span></div> : null}
    {i === 8 ? <Icon at={Pj(B([-0.45, 1.5, 4.45]))} k={pop(t, 20.5, 21.2)} size={230}>{EYE}</Icon> : null}
    {i === 12 && ws.length ? <Icon at={Pj(B([-0.6, 1.95, 3.6]))} k={seg(t, 29.05, 29.35)} size={190 + 12 * Math.sin(t * 8)}><svg viewBox="0 0 24 24" style={{ width: "100%", height: "100%", filter: "drop-shadow(0 0 20px #ff4a7a)" }}><path d={HEART} fill="#ff3a6a" /></svg></Icon> : null}
    {i === 13 ? <Icon at={[540, 520]} k={seg(t, 30.7, 31.0) * (1 - seg(t, 33.3, 33.6))} size={300}>{BOOK}</Icon> : null}
    {i === 9 ? <svg viewBox="0 0 1080 1920" style={{ position: "absolute", inset: 0, opacity: Math.max(flashAt(t), 0) > 0.05 ? 1 : 0 }}><path d="M620 0 L560 260 L640 270 L540 560 L600 570 L470 860" stroke="#fffbe0" strokeWidth={14} fill="none" style={{ filter: "drop-shadow(0 0 22px #b8d0ff)" }} /></svg> : null}
  </>;
};

const CAPS: Cap[] = [
  [0.0, "Us din us *driver* ki"], [1.3, "*neeyat* nahi kharab thi."], [2.56, "*Titli* ki kahani"], [4.0, "to aapne suni hogi —"], [4.9, "*Titli* udi,"], [6.1, "ud na saki,"],
  [6.86, "*seat* na mili"], [8.06, "to *rone* lagi."], [8.94, "Driver bola,"], [9.98, "\"*Aaja* mere paas, Titli.\""], [11.44, "Titli boli,"], [12.0, "\"*Hatt badmaash!*\""],
  [12.78, "Sabko lagta hai"], [14.58, "us driver ki *neeyat kharab* thi."], [16.1, "Lekin uske *peeche* ki kahani"], [17.9, "koi nahi jaanta."], [18.8, "Darasal, driver ne *dekha* —"],
  [21.2, "bus ke bahar bahut tez *hawa*"], [23.04, "aur *baarish* ho rahi thi."], [24.32, "Uski wajah se Titli"], [25.8, "*ud nahi* pa rahi thi."], [26.7, "Isliye driver ne bola tha,"],
  [28.4, "\"*Aaja* mere paas.\""], [29.6, "Zaroori nahi *kitaabon* mein"], [31.4, "har baar *sahi* bataya jaaye."],
];

const Screen: React.FC<{ t: number }> = ({ t }) => {
  const i = shotAt(t); const book = isBook(i);
  return <>
    {book ? <AbsoluteFill style={{ border: "38px solid #fbf3e2", borderRadius: 6, boxShadow: "inset 0 0 40px rgba(90,50,10,0.45)" }}>
      <div style={{ position: "absolute", top: 0, bottom: 0, left: "50%", width: 6, marginLeft: -3, background: "linear-gradient(90deg, rgba(0,0,0,0), rgba(60,30,0,0.22), rgba(0,0,0,0))" }} />
      <div style={{ position: "absolute", top: 360, left: 0, width: "100%", textAlign: "center", opacity: i === 5 ? 0 : 1 }}><span style={{ background: "#fbf3e2", color: "#5a2a0a", fontFamily: "PoppinsB", fontSize: 34, padding: "8px 26px", borderRadius: 30, border: "3px solid #5a2a0a" }}>KITAAB WALI KAHANI</span></div>
    </AbsoluteFill> : null}
    {i === 7 && t < 16.8 ? <AbsoluteFill style={{ background: "rgba(40,60,160,0.25)" }}><div style={{ position: "absolute", left: 80, top: 380, fontFamily: "Anton", fontSize: 90, color: "#fff", textShadow: "0 0 20px #7bdff2", opacity: Math.floor(t * 6) % 2 ? 1 : 0.4 }}>◀◀ SACH</div></AbsoluteFill> : null}
    <div style={{ position: "absolute", left: 70, top: 290, color: "#fff", fontFamily: "PoppinsM", fontSize: 30, textShadow: "0 2px 8px rgba(0,0,0,0.8)", opacity: book ? 0 : 0.95 }}>@anshul_rathaur47</div>
    {i === 13 ? <div style={{ position: "absolute", left: 0, width: 1080, top: 720, textAlign: "center", opacity: seg(t, 32.6, 33.0) * (1 - seg(t, END - 0.6, END)) }}>
      <div style={{ fontFamily: "Anton", fontSize: 88, color: "#fff", lineHeight: 1.05, textShadow: "0 6px 0 rgba(0,0,0,0.45)" }}>HAR KAHANI KA <span style={{ color: "#ffd24a" }}>DOOSRA</span> PEHLU</div>
    </div> : null}
    <Captions caps={CAPS} t={t} end={33.3} y={1150} accent="#ffd24a" size={68} />
    <AbsoluteFill style={{ background: "#fff", opacity: Math.min(0.9, flashAt(t)) * (i === 9 ? 1 : 0) }} />
    <AbsoluteFill style={{ background: "#000", opacity: seg(t, END - 0.7, END) }} />
  </>;
};

export const TitliReel: React.FC = () => {
  const frame = useCurrentFrame(); const t = frame / FPS; const i = shotAt(t);
  const ws = cast(t, i); const fly = titliAt(t, i); const cam = camAt(t, ws, fly);
  const grade = isBook(i) ? "contrast(1.05) saturate(1.25) brightness(1.05) sepia(0.12)" : i === 6 ? "contrast(1.12) saturate(0.95) brightness(0.95) hue-rotate(-10deg)" : i >= 12 ? "contrast(1.08) saturate(1.25) brightness(1.04)" : "contrast(1.1) saturate(1.2) brightness(1.02)";
  return <AbsoluteFill style={{ backgroundColor: "#2a1a5a" }}>
    <TransitionLayer shots={SHOTS} t={t} grade={grade}>
      <ThreeCanvas width={1080} height={1920} camera={{ fov: 40, position: [0, 1.5, 3] }}><Scene t={t} cam={cam} ws={ws} fly={fly} /></ThreeCanvas>
      <PicOverlays t={t} cam={cam} ws={ws} fly={fly} />
    </TransitionLayer>
    <Vignette />
    <Grain frame={frame} amount={0.03} />
    <Screen t={t} />
  </AbsoluteFill>;
};
export { TitliReel as Titli };
