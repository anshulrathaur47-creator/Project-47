// "Khan Sir ka accident kaise hua" 3D news reconstruction (Fact by Anshul), 9:16 2K.
// Night highway in thick fog, a generic white SUV (no badges), a sand-laden truck, the impact in slow motion,
// bonnet buckle + windshield cracks/shards, a cut-away with two faceless mannequins, ambulance, hospital and police.
// Everything is code-built; it is a symbolic reconstruction from news reports (on-screen note says so).
import React, { useMemo } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import { AbsoluteFill, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";

const FPS = 30;
export const DUR = 77.2;
export const DURATION = Math.round(DUR * FPS);
export const RES = 4 / 3; // 2K (1440x2560)
const SW = 1080, SH = 1920;
const YEL = "#ffd23a", RED = "#ff2d2d", CYAN = "#5fd8ff", GREEN = "#38ff7a";

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const eio = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const eout = (k: number) => 1 - Math.pow(1 - k, 3);
const back = (k: number) => { const c1 = 1.9, c3 = c1 + 1; return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2); };
type V3 = [number, number, number];
const L3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const hash = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

// ---------------------------------------------------------------- world layout (metres, road along +x, India drives on the left = -z)
const TI = 42.3;            // impact time (VO: "...se ja takrata hai")
const TRX = 0;              // truck rear x
const LANE = -1.2;          // car lane z
const TRZ = -2.6;           // truck z (half on the shoulder)
const XI0 = TRX - 2.4 - 0.12; // car centre at first contact
const CRUSH_PUSH = 0.85;    // how far the car body travels while the front folds
const SLOW = 37.4;          // slow motion starts
const V = 14, VS = 3.2;     // m/s normal, slow-mo
const distTo = (t: number) => (t >= SLOW ? VS * (TI - t) : VS * (TI - SLOW) + V * (SLOW - t));
const carXFree = (t: number) => XI0 - distTo(Math.min(t, TI));
const TX = carXFree(21.7) + 2; // toll plaza (car passes under it at ~21.7 s)
const HX = -1600, AMBZ = -2.0;   // hospital
const tImpactShards = 52.45;      // windshield bursts (VO: "choor-choor")

// ---------------------------------------------------------------- per-frame state
type St = {
  carX: number; crush: number; glass: number; shardT: number; ghost: number; jolt: number; lights: number; brake: number;
  cam: V3; tgt: V3; fov: number; fogN: number; fogF: number; shake: number; ring: number;
  ambX: number | null; hosp: boolean; police: boolean; beam: number; truckFog?: number;
};
const base = (t: number): St => ({ carX: carXFree(t), crush: 0, glass: 0, shardT: -1, ghost: 0, jolt: 0, lights: 1, brake: 0, cam: [0, 0, 0], tgt: [0, 0, 0], fov: 38, fogN: 4, fogF: 70, shake: 0, ring: -1, ambX: null, hosp: false, police: false, beam: 1 });
const wreck = (s: St, crush = 1, glass = 1) => { s.crush = crush; s.carX = XI0 + CRUSH_PUSH * crush; s.glass = glass; s.lights = 0; s.beam = 0; return s; };
// crush during an impact replay: rt = time relative to the impact (s)
const crushAt = (rt: number) => (rt <= 0 ? 0 : eout(clamp(rt / 0.45)));
const replay = (s: St, rt: number, maxC = 0.55) => {
  if (rt < 0) { s.carX = XI0 + rt * VS; s.crush = 0; }
  else { s.crush = maxC * crushAt(rt); s.carX = XI0 + CRUSH_PUSH * s.crush; s.lights = rt < 0.1 ? 1 : 0; s.beam = s.lights; s.ring = rt; }
  s.jolt = rt > 0 ? Math.sin(clamp(rt / 0.5) * Math.PI) : 0;
  return s;
};

type Shot = { t0: number; t1: number; f: (s: St, t: number, k: number) => St; name: string };
const C = (s: St, x: number, cam: V3, tgt: V3) => { s.cam = [x + cam[0], cam[1], cam[2]]; s.tgt = [x + tgt[0], tgt[1], tgt[2]]; return s; };
// orbit camera: yaw 0 = behind (-x), +90 = right side (+z), -90 = left shoulder side (-z), 180 = in front
const D2R = Math.PI / 180;
const O = (s: St, tgt: V3, d: number, yaw: number, pitch: number) => {
  const y = yaw * D2R, p = pitch * D2R;
  s.tgt = tgt; s.cam = [tgt[0] - d * Math.cos(p) * Math.cos(y), tgt[1] + d * Math.sin(p), tgt[2] + d * Math.cos(p) * Math.sin(y)]; return s;
};
const SHOTS: Shot[] = [
  { name: "hook", t0: 0, t1: 4.3, f: (s, t, k) => { s.fogN = 6; s.fogF = 60; s.fov = 40; return O(s, [s.carX + 1, 0.8, LANE], lerp(17, 12.5, eio(k)), lerp(150, 128, k), lerp(28, 20, k)); } },
  { name: "teaser", t0: 4.3, t1: 6.05, f: (s, t, k) => { wreck(s); s.fogN = 4; s.fogF = 45; s.fov = 40; return O(s, [-1.0, 1.0, -1.6], lerp(12, 10.5, k), 128, 14); } },
  { name: "intro", t0: 6.05, t1: 11.25, f: (s, t, k) => { s.fogN = 5; s.fogF = 50; s.fov = 40; return O(s, [s.carX + 0.3, 0.9, LANE], 11, lerp(-62, -22, k), lerp(12, 20, k)); } },
  { name: "aerial", t0: 11.25, t1: 16.2, f: (s, t, k) => { s.fogN = 10; s.fogF = 110; s.fov = 36; return O(s, [s.carX + 8, 0, LANE], lerp(72, 52, eio(k)), 20, 60); } },
  { name: "beam", t0: 16.2, t1: 20.25, f: (s, t, k) => { s.fogN = 1.5; s.fogF = 30; s.fov = 46; return C(s, s.carX, L3([-9.5, 3.4, 0.4], [-8.2, 3.0, 0.2], k), [10, 0.2, LANE]); } },
  { name: "toll", t0: 20.25, t1: 22.9, f: (s, t, k) => { s.fogN = 5; s.fogF = 70; s.fov = 42; s.cam = [TX + 24, 2.4, -14]; s.tgt = L3([TX - 14, 3.2, -1], [TX - 2, 3.0, -1.5], eio(k)); return s; } },
  { name: "side", t0: 22.9, t1: 27.55, f: (s, t, k) => { s.fogN = 5; s.fogF = 45; s.fov = 38; return O(s, [s.carX + 0.3, 1.0, LANE], 13, lerp(-62, -100, k), 9); } },
  { name: "low", t0: 27.55, t1: 31.25, f: (s, t, k) => { s.fogN = 1; s.fogF = 26; s.fov = 44; return C(s, s.carX, L3([-10, 1.5, -1.4], [-8.5, 1.6, -1.6], k), [20, 1.0, LANE]); } },
  { name: "truck", t0: 31.25, t1: 35.3, f: (s, t, k) => { s.fogN = 2; s.fogF = 24; s.fov = 40; s.truckFog = 1; return O(s, [3.2, 1.7, TRZ], lerp(18, 15.5, k), lerp(-35, -48, k), 11); } },
  { name: "pov", t0: 35.3, t1: 36.5, f: (s, t, k) => { s.fogN = 1; s.fogF = lerp(14, 46, eout(seg(t, 35.35, 35.9))); s.fov = 32; s.beam = 1; s.carX = XI0 - lerp(34, 31, k); return C(s, s.carX, [2.1, 1.45, LANE + 0.3], [30, 1.0, LANE - 0.3]); } },
  { name: "crash", t0: 36.5, t1: 43.45, f: (s, t, k) => {
    s.fogN = 4; s.fogF = 45; s.fov = 38;
    if (t >= TI) { replay(s, (t - TI) * 0.6, 0.55); s.shake = Math.exp(-(t - TI) * 5); }
    const cx = Math.min(s.carX, XI0 + 0.4);
    return O(s, [cx + 1.6, 1.0, -1.6], lerp(15, 11.5, eio(seg(t, 36.5, TI))), 78, 10);
  } },
  { name: "replay", t0: 43.45, t1: 48.2, f: (s, t, k) => { replay(s, lerp(-1.0, 1.4, k), 0.6); s.fogN = 4; s.fogF = 45; s.fov = 38; return O(s, [-0.8, 1.0, -1.4], lerp(11, 9.5, k), lerp(132, 118, k), 22); } },
  { name: "bonnet", t0: 48.2, t1: 54.6, f: (s, t, k) => {
    wreck(s, lerp(0.6, 1, eio(seg(t, 49.0, 50.5))), seg(t, 51.2, 52.4));
    s.shardT = t >= tImpactShards ? (t - tImpactShards) * 0.45 : -1;
    s.fogN = 4; s.fogF = 40; s.fov = 38; s.shake = t >= 49 && t < 49.6 ? 0.4 * (1 - seg(t, 49, 49.6)) : t >= tImpactShards ? 0.5 * Math.exp(-(t - tImpactShards) * 6) : 0;
    return O(s, [XI0 + CRUSH_PUSH + 0.9, 1.3, LANE], lerp(7.2, 6.0, k), lerp(124, 112, k), 30);
  } },
  { name: "inside", t0: 54.6, t1: 63.3, f: (s, t, k) => {
    wreck(s); s.ghost = 1; const rt = t - 55.35; s.jolt = rt > 0 && rt < 0.9 ? Math.sin(clamp(rt / 0.9) * Math.PI) : 0;
    s.shardT = 3; s.fogN = 4; s.fogF = 40; s.fov = 36;
    return O(s, [XI0 + CRUSH_PUSH - 0.4, 1.35, LANE], lerp(7.2, 6.4, k), lerp(-84, -96, k), 9);
  } },
  { name: "ambulance", t0: 63.3, t1: 69.1, f: (s, t, k) => { s.fogN = 8; s.fogF = 75; s.fov = 38; s.ambX = -900 + (t - 63.3) * 13; return O(s, [s.ambX + 0.3, 1.4, AMBZ], 13, lerp(-60, -110, k), 10); } },
  { name: "hospital", t0: 69.1, t1: 71.65, f: (s, t, k) => { s.hosp = true; s.fogN = 10; s.fogF = 120; s.fov = 42; s.cam = L3([HX + 5, 1.4, 16], [HX + 3, 1.8, 13], k); s.tgt = [HX, 6.0, -24]; return s; } },
  { name: "police", t0: 71.65, t1: DUR + 1, f: (s, t, k) => { wreck(s); s.police = true; s.shardT = 3; s.fogN = 5; s.fogF = 55; s.fov = 40; return O(s, [-5.5, 1.0, -3.0], lerp(18, 16, k), lerp(-36, -58, k), lerp(16, 22, k)); } },
];
const shotAt = (t: number) => SHOTS.find((s) => t >= s.t0 && t < s.t1) ?? SHOTS[SHOTS.length - 1];
const stateAt = (t: number) => { const sh = shotAt(t); return { sh, s: sh.f(base(t), t, seg(t, sh.t0, sh.t1)) }; };

// ---------------------------------------------------------------- canvas textures
const texCache = new Map<string, THREE.CanvasTexture>();
const ctex = (key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
  if (!texCache.has(key)) { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d")!); const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; texCache.set(key, tx); }
  return texCache.get(key)!;
};
const crackTex = () => ctex("crack", 1024, 1024, (g) => {
  g.clearRect(0, 0, 1024, 1024);
  const cx = 600, cy = 620;
  g.strokeStyle = "rgba(235,248,255,0.95)"; g.lineCap = "round";
  for (let i = 0; i < 30; i++) {
    let a = (i / 30) * Math.PI * 2 + hash(i) * 0.2, x = cx, y = cy; g.lineWidth = 3 + hash(i + 9) * 3; g.beginPath(); g.moveTo(x, y);
    for (let j = 0; j < 14; j++) { a += (hash(i * 31 + j) - 0.5) * 0.5; const L = 30 + hash(i * 7 + j) * 45; x += Math.cos(a) * L; y += Math.sin(a) * L; g.lineTo(x, y); }
    g.stroke();
  }
  for (let r = 0; r < 5; r++) {
    const R = 50 + r * 75; g.lineWidth = 2.5; g.beginPath();
    for (let j = 0; j <= 40; j++) { const a = (j / 40) * Math.PI * 2; const rr = R * (0.85 + hash(r * 50 + j) * 0.3); const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr; if (j) g.lineTo(x, y); else g.moveTo(x, y); }
    g.stroke();
  }
  const gr = g.createRadialGradient(cx, cy, 0, cx, cy, 160); gr.addColorStop(0, "rgba(255,255,255,0.85)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 1024, 1024);
});
const signTex = (key: string, text: string, bg: string, fg: string, w = 1400, h = 160, font = "bold 100px PoppinsB") => ctex(key, w, h, (g) => {
  g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = fg; g.lineWidth = 8; g.strokeRect(10, 10, w - 20, h - 20);
  g.fillStyle = fg; g.font = font; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, w / 2, h / 2 + 4);
});
const crossTex = () => ctex("cross", 256, 256, (g) => { g.fillStyle = "#fff"; g.fillRect(0, 0, 256, 256); g.fillStyle = "#e01010"; g.fillRect(98, 30, 60, 196); g.fillRect(30, 98, 196, 60); });
const windowsTex = () => ctex("win", 1024, 512, (g) => {
  g.fillStyle = "#7f868f"; g.fillRect(0, 0, 1024, 512);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 14; c++) { const lit = hash(r * 20 + c) > 0.35; g.fillStyle = lit ? "#ffe7a8" : "#2a3340"; g.fillRect(24 + c * 72, 40 + r * 110, 46, 64); }
});
const beamTex = () => ctex("beam", 8, 256, (g) => { const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, "rgba(255,255,255,0)"); gr.addColorStop(0.75, "rgba(255,255,255,0.45)"); gr.addColorStop(1, "rgba(255,255,255,1)"); g.fillStyle = gr; g.fillRect(0, 0, 8, 256); });
const glowTex = () => ctex("glow", 128, 128, (g) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.25, "rgba(255,255,255,0.55)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); });

// ---------------------------------------------------------------- materials
const mats = new Map<string, THREE.Material>();
const M = (key: string, make: () => THREE.Material) => { if (!mats.has(key)) mats.set(key, make()); return mats.get(key)! as THREE.MeshStandardMaterial; };
const std = (key: string, color: string, o: Partial<THREE.MeshStandardMaterialParameters> = {}) => M(key, () => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.1, ...o }));
const glowM = (key: string, color: string) => M(key, () => new THREE.MeshBasicMaterial({ color, toneMapped: false }));
const B: React.FC<{ s: V3; p: V3; m: THREE.Material; r?: V3 }> = ({ s, p, m, r }) => (
  <mesh position={p} rotation={r ?? [0, 0, 0]} material={m}><boxGeometry args={s} /></mesh>
);

// ---------------------------------------------------------------- vehicles
const wheelGeo = new THREE.CylinderGeometry(1, 1, 1, 22).rotateX(Math.PI / 2);
const Wheel: React.FC<{ p: V3; r: number; w: number; spin: number }> = ({ p, r, w, spin }) => (
  <group position={p} rotation={[0, 0, -spin]}>
    <mesh geometry={wheelGeo} scale={[r, r, w]} material={std("tyre", "#141414", { roughness: 0.9 })} />
    <mesh geometry={wheelGeo} scale={[r * 0.55, r * 0.55, w * 1.04]} material={std("rim", "#9aa0a8", { metalness: 0.7, roughness: 0.3 })} />
  </group>
);
const cabinGeo = (() => {
  const sh = new THREE.Shape([[-2.32, 1.12], [0.95, 1.12], [0.28, 1.93], [-2.12, 1.97], [-2.34, 1.62]].map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(sh, { depth: 1.7, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 2 }).translate(0, 0, -0.85);
})();
const winGeo = (() => {
  const sh = new THREE.Shape([[-2.05, 1.3], [0.62, 1.3], [0.18, 1.84], [-1.98, 1.87]].map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ShapeGeometry(sh);
})();
const WS_C: V3 = [0.6, 1.55, 0], WS_ROT = Math.atan2(0.67, 0.81), WS_L = Math.hypot(0.67, 0.81);

type CarP = { id: string; x: number; z: number; color: string; crush?: number; glass?: number; ghost?: number; lights?: number; brake?: number; beam?: number; police?: number; t: number; jolt?: number; yaw?: number };
const Car: React.FC<CarP> = ({ id, x, z, color, crush = 0, glass = 0, ghost = 0, lights = 1, brake = 0, beam = 0, police = 0, t, jolt = 0, yaw = 0 }) => {
  const op = ghost > 0 ? 0.3 : 1;
  const tr = ghost > 0;
  const body = M(id + "body", () => new THREE.MeshPhysicalMaterial({ color, roughness: 0.28, metalness: 0.15, clearcoat: 0.9, clearcoatRoughness: 0.15 }));
  body.transparent = tr; body.opacity = op; body.depthWrite = !tr;
  const dark = std(id + "dark", "#202326", { roughness: 0.5 }); dark.transparent = tr; dark.opacity = op;
  const glass_ = M(id + "glass", () => new THREE.MeshPhysicalMaterial({ color: "#0d1622", roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.85, side: THREE.DoubleSide }));
  glass_.opacity = tr ? 0.08 : 0.85;
  const crackM = M(id + "crack", () => new THREE.MeshBasicMaterial({ map: crackTex(), transparent: true, depthWrite: false, toneMapped: false }));
  (crackM as unknown as THREE.MeshBasicMaterial).opacity = clamp(glass * 1.3) * (tr ? 0.5 : 1);
  const head = glowM(id + "head" + (lights > 0.5 ? 1 : 0), lights > 0.5 ? "#fff6dc" : "#30302c");
  const tail = glowM(id + "tail" + (brake > 0.5 ? 1 : 0), brake > 0.5 ? "#ff2020" : "#8a0c0c");
  const F = 1 - 0.55 * crush; // front section length factor
  const FL = 1.45;            // front section length (x 0.95 .. 2.4)
  const L = FL * F, d = L / 2, rise = Math.sqrt(Math.max(0, 0.74 * 0.74 - d * d)), ang = Math.atan2(rise, d);
  const spin = x / 0.38;
  const headL = useMemo(() => { const l = new THREE.SpotLight("#fff1d0", 0, 46, 0.42, 0.55, 1.15); const tg = new THREE.Object3D(); tg.position.set(30, -0.6, 0); l.target = tg; l.position.set(2.3, 0.95, 0); return { l, tg }; }, []);
  headL.l.intensity = 95 * lights * beam;
  const pitch = -0.035 * Math.sin(clamp(crush * 1.4) * Math.PI) - 0.02 * crush;
  const flash = police > 0 ? (Math.floor(t * 6) % 2 === 0 ? 1 : 0) : 0;
  return (
    <group position={[x, 0, z]} rotation={[0, yaw, pitch]}>
      {beam > 0 ? <><primitive object={headL.l} /><primitive object={headL.tg} /></> : null}
      {/* rear lower body + cabin */}
      <mesh material={body} position={[-0.72, 0.74, 0]}><boxGeometry args={[3.35, 0.76, 1.84]} /></mesh>
      <mesh geometry={cabinGeo} material={body} />
      {[0.87, -0.87].map((zz) => <mesh key={zz} geometry={winGeo} material={glass_} position={[0, 0, zz]} rotation={[0, zz < 0 ? Math.PI : 0, 0]} scale={[zz < 0 ? -1 : 1, 1, 1]} />)}
      <B s={[0.08, 0.6, 1.0]} p={[-0.75, 1.57, 0]} m={body} />
      <B s={[0.05, 0.42, 1.5]} p={[-2.35, 1.66, 0]} m={glass_} r={[0, 0, -0.35]} />
      <B s={[2.4, 0.05, 0.06]} p={[-0.9, 2.0, 0.62]} m={dark} />
      <B s={[2.4, 0.05, 0.06]} p={[-0.9, 2.0, -0.62]} m={dark} />
      {/* windshield + cracks */}
      <group position={WS_C} rotation={[0, 0, WS_ROT]}>
        <mesh material={glass_}><boxGeometry args={[0.03, WS_L, 1.62]} /></mesh>
        {glass > 0.01 ? <mesh material={crackM} position={[0.03, 0, 0]} rotation={[0, Math.PI / 2, 0]}><planeGeometry args={[1.62, WS_L]} /></mesh> : null}
      </group>
      {/* crumpling front section */}
      <group position={[0.95, 0, 0]} scale={[F, 1 - 0.12 * crush, 1]}>
        <mesh material={body} position={[FL / 2, 0.74, 0]}><boxGeometry args={[FL, 0.76, 1.84]} /></mesh>
        <B s={[0.07, 0.34, 0.95]} p={[FL + 0.01, 0.78, 0]} m={dark} />
        <B s={[0.24, 0.24, 1.88]} p={[FL - 0.05, 0.44, 0]} m={dark} />
        {[0.62, -0.62].map((zz) => <B key={zz} s={[0.06, 0.15, 0.4]} p={[FL + 0.01, 0.97, zz]} m={head} />)}
      </group>
      {/* bonnet: two panels that buckle up into a tent as the front shortens */}
      <group position={[0.95, 1.13 - 0.13 * crush, 0]}>
        <B s={[0.74, 0.04, 1.8]} p={[Math.cos(ang) * 0.37, Math.sin(ang) * 0.37, 0]} r={[0, 0, ang]} m={body} />
        <B s={[0.74, 0.04, 1.8]} p={[L - Math.cos(ang) * 0.37, Math.sin(ang) * 0.37, 0]} r={[0, 0, -ang]} m={body} />
      </group>
      {[0.72, -0.72].map((zz) => <B key={zz} s={[0.05, 0.16, 0.3]} p={[-2.42, 1.0, zz]} m={tail} />)}
      {/* wheels */}
      {[[1.45, 0.84], [1.45, -0.84], [-1.55, 0.84], [-1.55, -0.84]].map(([wx, wz], i) => <Wheel key={i} p={[wx * (wx > 0 ? (1 - 0.2 * crush) : 1), 0.38, wz]} r={0.38} w={0.28} spin={spin} />)}
      {/* police extras */}
      {police > 0 ? <>
        <B s={[3.3, 0.16, 0.02]} p={[-0.6, 0.85, 0.93]} m={glowM("pstripe", "#1d4fd8")} />
        <B s={[3.3, 0.16, 0.02]} p={[-0.6, 0.85, -0.93]} m={glowM("pstripe", "#1d4fd8")} />
        <mesh position={[-0.6, 1.3, -0.94]} rotation={[0, Math.PI, 0]}><planeGeometry args={[1.6, 0.3]} /><meshBasicMaterial map={signTex("police", "POLICE", "#ffffff", "#123a9c", 800, 150, "bold 110px PoppinsB")} toneMapped={false} /></mesh>
        <B s={[0.3, 0.12, 0.5]} p={[-0.6, 2.05, 0.28]} m={glowM("pl_r" + flash, flash ? "#ff2020" : "#4a0808")} />
        <B s={[0.3, 0.12, 0.5]} p={[-0.6, 2.05, -0.28]} m={glowM("pl_b" + flash, flash ? "#0a1a5a" : "#2a6bff")} />
        <pointLight position={[-0.6, 2.4, 0]} color={flash ? "#ff2a2a" : "#2a6bff"} intensity={60} distance={22} decay={1.3} />
      </> : null}
      {/* faceless mannequins for the cut-away (no likeness) */}
      {ghost > 0 ? <>
        <Dummy p={[-0.35, 0, -0.42]} jolt={jolt} hurt />
        <Dummy p={[-0.35, 0, 0.42]} jolt={jolt * 0.9} />
      </> : null}
    </group>
  );
};
const Dummy: React.FC<{ p: V3; jolt: number; hurt?: boolean }> = ({ p, jolt, hurt }) => {
  const m = std("dummy", "#aab4c0", { roughness: 0.7 });
  return (
    <group position={p}>
      <group position={[0, 0.95, 0]} rotation={[0, 0, -0.18 - 0.75 * jolt]}>
        <mesh material={m} position={[0, 0.32, 0]}><capsuleGeometry args={[0.17, 0.36, 6, 12]} /></mesh>
        <mesh material={m} position={[0.02, 0.78, 0]}><sphereGeometry args={[0.13, 20, 16]} /></mesh>
        {hurt ? <sprite position={[0.12, 0.8, 0]} scale={[0.45, 0.45, 1]}><spriteMaterial map={glowTex()} color={RED} transparent opacity={0.9} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite> : null}
      </group>
      <mesh material={m} position={[0.28, 0.9, 0]} rotation={[0, 0, 0.05]}><boxGeometry args={[0.55, 0.16, 0.3]} /></mesh>
    </group>
  );
};

const Truck: React.FC<{ t: number }> = ({ t }) => {
  const bodyM = std("trbody", "#7a3f1c", { roughness: 0.75 });
  const band = std("trband", "#e0b020", { roughness: 0.6 });
  const iron = std("iron", "#3b3d40", { metalness: 0.7, roughness: 0.45 });
  const sand = std("sand", "#c8a26a", { roughness: 1 });
  const cab = std("trcab", "#c4642a", { roughness: 0.5 });
  const tail = glowM("trtail", "#ff2416");
  const refl = glowM("trrefl", "#ff5a3a");
  return (
    <group position={[TRX, 0, TRZ]}>
      <B s={[6.5, 0.32, 2.5]} p={[3.25, 1.18, 0]} m={iron} />
      <B s={[6.5, 1.05, 0.08]} p={[3.25, 1.86, 1.21]} m={bodyM} />
      <B s={[6.5, 1.05, 0.08]} p={[3.25, 1.86, -1.21]} m={bodyM} />
      <B s={[6.52, 0.16, 0.1]} p={[3.25, 1.5, 1.23]} m={band} />
      <B s={[6.52, 0.16, 0.1]} p={[3.25, 1.5, -1.23]} m={band} />
      <B s={[0.1, 1.05, 2.5]} p={[0.05, 1.86, 0]} m={bodyM} />
      <B s={[0.1, 1.05, 2.5]} p={[6.45, 1.86, 0]} m={bodyM} />
      <mesh material={sand} position={[3.25, 2.25, 0]} scale={[3.15, 0.95, 1.18]}><sphereGeometry args={[1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} /></mesh>
      {/* heavy rear iron: underride bar + struts + chassis rails */}
      <B s={[0.18, 0.26, 2.3]} p={[-0.08, 0.62, 0]} m={iron} />
      {[0.8, -0.8].map((z) => <B key={z} s={[0.14, 0.5, 0.14]} p={[0.02, 0.85, z]} m={iron} />)}
      {[0.6, -0.6].map((z) => <B key={z} s={[8.6, 0.22, 0.16]} p={[4.3, 0.92, z]} m={iron} />)}
      {[0.95, -0.95].map((z) => <B key={z} s={[0.05, 0.14, 0.3]} p={[-0.18, 0.8, z]} m={tail} />)}
      {[...Array(6)].map((_, i) => <B key={i} s={[0.04, 0.1, 0.18]} p={[-0.18, 0.62, -1.0 + i * 0.4]} m={i % 2 ? refl : glowM("white", "#e8e8e8")} />)}
      <B s={[2.3, 2.3, 2.45]} p={[7.85, 2.05, 0]} m={cab} />
      <B s={[0.05, 0.9, 2.1]} p={[9.01, 2.55, 0]} m={std("trglass", "#0d1520", { roughness: 0.1 })} />
      {[[1.6, 1.1], [1.6, -1.1], [2.8, 1.1], [2.8, -1.1], [7.9, 1.1], [7.9, -1.1]].map(([wx, wz], i) => <Wheel key={i} p={[wx, 0.55, wz]} r={0.55} w={0.4} spin={0} />)}
      <pointLight position={[-0.6, 0.85, 0]} color="#ff2a10" intensity={4 + 2 * Math.sin(t * 2)} distance={7} decay={1.5} />
    </group>
  );
};

const Ambulance: React.FC<{ x: number; z: number; t: number; yaw?: number }> = ({ x, z, t, yaw = 0 }) => {
  const w = std("ambw", "#f2f2f0", { roughness: 0.35 });
  const flash = Math.floor(t * 7) % 2;
  return (
    <group position={[x, 0, z]} rotation={[0, yaw, 0]}>
      <B s={[4.0, 2.2, 2.1]} p={[-0.6, 1.55, 0]} m={w} />
      <B s={[1.5, 1.4, 2.05]} p={[2.0, 1.15, 0]} m={w} />
      <B s={[0.05, 0.7, 1.8]} p={[2.5, 1.55, 0]} m={std("ambg", "#0d1520", { roughness: 0.1 })} r={[0, 0, 0.35]} />
      <B s={[5.4, 0.22, 2.14]} p={[0, 1.0, 0]} m={glowM("ambred", "#d41a1a")} />
      {[1.06, -1.06].map((zz) => <mesh key={zz} position={[-0.6, 1.95, zz]} rotation={[0, zz < 0 ? Math.PI : 0, 0]}><planeGeometry args={[0.8, 0.8]} /><meshBasicMaterial map={crossTex()} toneMapped={false} /></mesh>)}
      {[1.06, -1.06].map((zz) => <mesh key={"t" + zz} position={[-0.6, 1.3, zz * 1.005]} rotation={[0, zz < 0 ? Math.PI : 0, 0]}><planeGeometry args={[2.6, 0.3]} /><meshBasicMaterial map={signTex("amb", "AMBULANCE", "#ffffff", "#c01010", 1000, 120, "bold 92px PoppinsB")} toneMapped={false} /></mesh>)}
      <B s={[0.35, 0.14, 0.7]} p={[1.0, 2.75, 0.5]} m={glowM("ab_r" + flash, flash ? "#ff2020" : "#3a0606")} />
      <B s={[0.35, 0.14, 0.7]} p={[1.0, 2.75, -0.5]} m={glowM("ab_b" + flash, flash ? "#081440" : "#2a6bff")} />
      <B s={[0.06, 0.15, 0.4]} p={[2.76, 0.95, 0.65]} m={glowM("ahead", "#fff6dc")} />
      <B s={[0.06, 0.15, 0.4]} p={[2.76, 0.95, -0.65]} m={glowM("ahead", "#fff6dc")} />
      <pointLight position={[1, 3.2, 0]} color={flash ? "#ff2a2a" : "#2a6bff"} intensity={70} distance={26} decay={1.3} />
      {[[1.9, 0.9], [1.9, -0.9], [-1.7, 0.9], [-1.7, -0.9]].map(([wx, wz], i) => <Wheel key={i} p={[wx, 0.42, wz]} r={0.42} w={0.3} spin={x / 0.42} />)}
    </group>
  );
};

const Hospital: React.FC = () => (
  <group position={[HX, 0, -24]}>
    <mesh position={[0, 7, 0]} material={std("hospw", "#8e959e", { roughness: 0.8 })}><boxGeometry args={[40, 14, 14]} /></mesh>
    <mesh position={[0, 6.2, 7.02]}><planeGeometry args={[38, 11]} /><meshStandardMaterial map={windowsTex()} emissiveMap={windowsTex()} emissive="#ffffff" emissiveIntensity={0.22} /></mesh>
    <mesh position={[0, 15.2, 7.1]}><planeGeometry args={[16, 2.2]} /><meshBasicMaterial map={signTex("hosp", "HOSPITAL", "#0e2a5c", "#ffffff", 1400, 200, "bold 140px PoppinsB")} toneMapped={false} /></mesh>
    <mesh position={[-10.5, 15.2, 7.1]}><planeGeometry args={[2.2, 2.2]} /><meshBasicMaterial map={crossTex()} toneMapped={false} /></mesh>
    <B s={[12, 0.4, 6]} p={[0, 4.2, 10]} m={std("canopy", "#e8e8e8")} />
    {[-5.5, 5.5].map((x) => <B key={x} s={[0.4, 4, 0.4]} p={[x, 2, 12.6]} m={std("canopy", "#e8e8e8")} />)}
    <pointLight position={[0, 3.6, 10]} intensity={35} distance={30} decay={1.2} color="#fff0d0" />
    <pointLight position={[0, 13, 16]} intensity={30} distance={40} decay={1.1} color="#dfe8ff" />
    <Ambulance x={2} z={12} t={0} yaw={0.15} />
  </group>
);

const TollPlaza: React.FC = () => {
  const c = std("toll", "#d6d9de", { roughness: 0.7 });
  return (
    <group position={[TX, 0, 0]}>
      <B s={[9, 1.0, 26]} p={[0, 6.4, 0]} m={c} />
      <B s={[9.1, 0.25, 26.1]} p={[0, 5.8, 0]} m={glowM("tollband", "#1d5fd8")} />
      {[-12, -4.2, 0.2, 4.4, 12].map((z) => [-3.5, 3.5].map((x) => <B key={z + "_" + x} s={[0.5, 5.9, 0.5]} p={[x, 2.95, z]} m={c} />))}
      {[-4.2, 0.2, 4.4].map((z) => <group key={z}><B s={[2.6, 2.4, 1.3]} p={[0, 1.2, z]} m={std("booth", "#e9eaec")} /><B s={[2.62, 0.7, 1.32]} p={[0, 1.6, z]} m={glowM("boothwin", "#ffd89a")} /></group>)}
      {[-8, -2, 2.2, 8].map((z) => <B key={z} s={[7, 0.06, 0.5]} p={[0, 5.86, z]} m={glowM("tolllamp", "#fff2cc")} />)}
      <mesh position={[-4.56, 6.4, 0]} rotation={[0, -Math.PI / 2, 0]}><planeGeometry args={[22, 0.95]} /><meshBasicMaterial map={signTex("tollsign", "SAKADDI TOLL PLAZA", "#123a6c", "#ffffff", 2000, 90, "bold 64px PoppinsB")} toneMapped={false} /></mesh>
      <mesh position={[4.56, 6.4, 0]} rotation={[0, Math.PI / 2, 0]}><planeGeometry args={[22, 0.95]} /><meshBasicMaterial map={signTex("tollsign", "SAKADDI TOLL PLAZA", "#123a6c", "#ffffff", 2000, 90, "bold 64px PoppinsB")} toneMapped={false} /></mesh>
      <pointLight position={[0, 5.2, -2]} intensity={90} distance={26} decay={1.2} color="#ffe9c0" />
      <pointLight position={[0, 5.2, 6]} intensity={60} distance={22} decay={1.2} color="#ffe9c0" />
    </group>
  );
};

// ---------------------------------------------------------------- environment that follows the camera
const dashGeo = new THREE.PlaneGeometry(3, 0.15).rotateX(-Math.PI / 2);
const trunkGeo = new THREE.CylinderGeometry(0.18, 0.25, 3, 6);
const crownGeo = new THREE.IcosahedronGeometry(2.2, 0);
const Env: React.FC<{ cx: number }> = ({ cx }) => {
  const dashes = useMemo(() => new THREE.InstancedMesh(dashGeo, glowM("dash", "#cfcfc4"), 90), []);
  const trunks = useMemo(() => new THREE.InstancedMesh(trunkGeo, std("trunk", "#2a2018", { roughness: 1 }), 120), []);
  const crowns = useMemo(() => new THREE.InstancedMesh(crownGeo, std("crown", "#1d3320", { roughness: 1, flatShading: true }), 120), []);
  const o = new THREE.Object3D();
  const x0 = Math.floor((cx - 360) / 9) * 9;
  for (let i = 0; i < 90; i++) { o.position.set(x0 + i * 9, 0.012, 0); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); o.updateMatrix(); dashes.setMatrixAt(i, o.matrix); }
  dashes.instanceMatrix.needsUpdate = true;
  const c0 = Math.floor((cx - 330) / 11);
  for (let i = 0; i < 120; i++) {
    const cell = c0 + (i >> 1), side = i & 1 ? 1 : -1, h = hash(cell * 2 + (i & 1));
    const x = cell * 11 + h * 7, z = side * (15 + hash(cell * 3 + side) * 18), s = 0.8 + hash(cell + 77 * side) * 0.9;
    const show = !(Math.abs(x - TX) < 14) && !(x > HX - 30 && x < HX + 30 && side < 0);
    o.position.set(x, 1.5 * s, z); o.scale.set(s, show ? s : 0.0001, s); o.rotation.set(0, h * 6, 0); o.updateMatrix(); trunks.setMatrixAt(i, o.matrix);
    o.position.set(x, 3.6 * s, z); o.scale.set(s * 1.1, show ? s * 1.3 : 0.0001, s * 1.1); o.updateMatrix(); crowns.setMatrixAt(i, o.matrix);
  }
  trunks.instanceMatrix.needsUpdate = true; crowns.instanceMatrix.needsUpdate = true;
  return (
    <>
      <mesh position={[cx, -0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} material={std("ground", "#1c2014", { roughness: 1 })}><planeGeometry args={[900, 900]} /></mesh>
      <mesh position={[cx, 0, 0]} rotation={[-Math.PI / 2, 0, 0]} material={std("road", "#2b2d31", { roughness: 0.85 })}><planeGeometry args={[800, 12.4]} /></mesh>
      {[-5.9, 5.9].map((z) => <mesh key={z} position={[cx, 0.011, z]} rotation={[-Math.PI / 2, 0, 0]} material={glowM("edge", "#bdbdb2")}><planeGeometry args={[800, 0.15]} /></mesh>)}
      <primitive object={dashes} />
      <primitive object={trunks} />
      <primitive object={crowns} />
    </>
  );
};

// glass shards (instanced), launched from the windshield
const NSH = 150;
const shardGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.07, 0.02, 0), new THREE.Vector3(0.02, 0.08, 0.01)]);
shardGeo.setIndex([0, 1, 2]); shardGeo.computeVertexNormals();
const Shards: React.FC<{ tg: number; ox: number }> = ({ tg, ox }) => {
  const im = useMemo(() => new THREE.InstancedMesh(shardGeo, new THREE.MeshStandardMaterial({ color: "#cfeaff", emissive: "#7fc8ff", emissiveIntensity: 0.9, roughness: 0.1, metalness: 0.4, side: THREE.DoubleSide }), NSH), []);
  const o = new THREE.Object3D();
  for (let i = 0; i < NSH; i++) {
    const u = hash(i * 3.1) - 0.5, v = hash(i * 5.7);
    const p0 = new THREE.Vector3(ox + 0.6 - v * 0.6, 1.2 + v * 0.75, LANE + u * 1.5);
    const vx = (hash(i * 9.3) - 0.62) * 4.5, vy = 0.6 + hash(i * 2.2) * 3.2, vz = u * 3.5 + (hash(i * 4.4) - 0.5) * 2;
    const T = Math.max(0, tg);
    let y = p0.y + vy * T - 4.9 * T * T;
    const ground = hash(i) > 0.55 ? 1.14 : 0.03;
    const landed = y < ground && T > 0.15;
    if (landed) y = ground;
    o.position.set(p0.x + vx * Math.min(T, landed ? T * 0.8 : T), y, p0.z + vz * T * (landed ? 0.8 : 1));
    o.rotation.set(hash(i) * 6 + T * 9 * (landed ? 0 : 1), hash(i + 1) * 6 + T * 7 * (landed ? 0 : 1), hash(i + 2) * 6);
    const s = 0.6 + hash(i * 1.7) * 1.4; o.scale.set(s, s, s); o.updateMatrix(); im.setMatrixAt(i, o.matrix);
  }
  im.instanceMatrix.needsUpdate = true;
  return tg >= 0 ? <primitive object={im} /> : null;
};

// headlight beam cones (visible light in the fog)
const coneGeo = new THREE.ConeGeometry(2.6, 16, 32, 1, true).rotateZ(Math.PI / 2).translate(8, 0, 0);
const Beams: React.FC<{ x: number; o: number }> = ({ x, o }) => {
  const m = M("beamm", () => new THREE.MeshBasicMaterial({ color: "#fff1cf", transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, alphaMap: beamTex(), side: THREE.DoubleSide, fog: false })) as unknown as THREE.MeshBasicMaterial;
  m.opacity = 0.055 * o;
  if (o <= 0.01) return null;
  return <>{[0.62, -0.62].map((zz) => <mesh key={zz} geometry={coneGeo} material={m} position={[x + 2.4, 0.95, LANE + zz]} rotation={[0, 0, -0.04]} />)}</>;
};

const ringGeo = new THREE.RingGeometry(0.9, 1, 64);
const Impact: React.FC<{ rt: number }> = ({ rt }) => {
  if (rt < 0 || rt > 1.6) return null;
  return <>{[0, 0.18, 0.36].map((d, k) => { const u = clamp((rt - d) / 1.0); if (u <= 0 || u >= 1) return null; return (
    <mesh key={k} geometry={ringGeo} position={[TRX - 0.1, 0.95, LANE]} rotation={[0, Math.PI / 2, 0]} scale={[0.3 + 3.2 * u, 0.3 + 3.2 * u, 1]}>
      <meshBasicMaterial color={RED} transparent opacity={(1 - u) * 0.9} depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} toneMapped={false} fog={false} />
    </mesh>); })}
    {rt < 0.35 ? <sprite position={[TRX - 0.1, 0.95, LANE]} scale={[4 * (1 - rt / 0.35) + 1, 4 * (1 - rt / 0.35) + 1, 1]}><spriteMaterial map={glowTex()} color="#ffd9a0" transparent opacity={1 - rt / 0.35} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} /></sprite> : null}
  </>;
};

// ---------------------------------------------------------------- scene
const camFor = (s: St, t: number): THREE.PerspectiveCamera => {
  const c = new THREE.PerspectiveCamera(s.fov, SW / SH, 0.1, 1500);
  const sh = s.shake;
  c.position.set(s.cam[0] + Math.sin(t * 71) * 0.18 * sh, s.cam[1] + Math.cos(t * 63) * 0.14 * sh, s.cam[2] + Math.sin(t * 57) * 0.1 * sh);
  c.up.set(0, 1, 0); c.lookAt(...s.tgt); c.updateMatrixWorld(); c.updateProjectionMatrix();
  return c;
};
const Scene: React.FC<{ t: number; s: St; name: string }> = ({ t, s, name }) => {
  const { camera, scene, gl } = useThree();
  gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.15;
  const ref = camFor(s, t), pc = camera as THREE.PerspectiveCamera;
  pc.position.copy(ref.position); pc.quaternion.copy(ref.quaternion); pc.fov = s.fov; pc.near = 0.1; pc.far = 1500; pc.updateProjectionMatrix();
  const fogC = s.hosp ? "#1a2233" : "#232a36";
  scene.background = new THREE.Color(fogC);
  scene.fog = new THREE.Fog(fogC, s.fogN, s.fogF);
  const amb = name === "ambulance" || name === "hospital";
  return (
    <>
      <hemisphereLight args={["#9aa8c4", "#1c1a14", 0.75]} />
      <directionalLight position={[s.cam[0] - 30, 40, s.cam[2] - 20]} intensity={0.35} color="#9db4ff" />
      <directionalLight position={[s.cam[0] + (s.cam[0] - s.tgt[0]) * 0.3, s.cam[1] + 12, s.cam[2] + (s.cam[2] - s.tgt[2]) * 0.3 + 6]} intensity={s.hosp ? 0.6 : 1.35} color="#fff6ea" />
      <Env cx={s.cam[0]} />
      {!amb ? <>
        <TollPlaza />
        <Truck t={t} />
        <Car id="suv" x={s.carX} z={LANE} color="#f4f4f2" crush={s.crush} glass={s.glass} ghost={s.ghost} lights={s.lights} beam={s.beam} brake={s.brake} t={t} jolt={s.jolt} />
        <Beams x={s.carX} o={name === "pov" ? 0 : s.lights * s.beam * (s.crush > 0 ? 0 : 1)} />
        <Shards tg={s.shardT} ox={XI0 + CRUSH_PUSH} />
        <Impact rt={s.ring} />
        {s.crush > 0.5 ? <mesh position={[TRX - 0.6, 0.015, LANE]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[2.4, 32]} /><meshStandardMaterial color="#20262c" roughness={0.3} metalness={0.4} transparent opacity={0.6} /></mesh> : null}
        {s.police ? <>
          <Car id="pol" x={-9.5} z={-5.6} color="#f7f7f7" police={1} lights={1} beam={0} t={t} yaw={0.25} />
          {[...Array(5)].map((_, i) => <group key={i} position={[-7 + i * 1.6, 0, 0.3 - i * 0.05]}>
            <mesh material={std("cone", "#ff6a10", { roughness: 0.6 })} position={[0, 0.35, 0]}><coneGeometry args={[0.22, 0.7, 14]} /></mesh>
            <mesh material={glowM("conew", "#f0f0f0")} position={[0, 0.38, 0]}><cylinderGeometry args={[0.13, 0.15, 0.1, 14]} /></mesh>
          </group>)}
        </> : null}
      </> : null}
      {name === "ambulance" && s.ambX !== null ? <Ambulance x={s.ambX} z={AMBZ} t={t} /> : null}
      {s.hosp ? <Hospital /> : null}
    </>
  );
};

// ---------------------------------------------------------------- fonts
const useFonts = () => {
  const [h] = React.useState(() => delayRender("fonts"));
  React.useEffect(() => {
    const fs = [new FontFace("Anton", `url(${staticFile("Anton-Regular.ttf")})`), new FontFace("PoppinsB", `url(${staticFile("Poppins-Black.ttf")})`), new FontFace("PoppinsS", `url(${staticFile("Poppins-Bold.ttf")})`)];
    Promise.all(fs.map((f) => f.load())).then((l) => { l.forEach((f) => document.fonts.add(f)); texCache.clear(); continueRender(h); });
  }, [h]);
};

// ---------------------------------------------------------------- main
export const Crash: React.FC = () => {
  useFonts();
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const { sh, s } = stateAt(t);
  const cut = SHOTS.filter((x) => x.t0 > 0).map((x) => x.t0).find((c) => t >= c && t < c + 0.2);
  const flash = cut !== undefined ? 1 - (t - cut) / 0.2 : 0;
  const hit = t >= TI && t < TI + 0.5 ? 1 - (t - TI) / 0.5 : 0;
  const cam = camFor(s, t);
  return (
    <AbsoluteFill style={{ background: "#232a36", overflow: "hidden" }}>
      <ThreeCanvas width={SW * RES} height={SH * RES} gl={{ antialias: true, preserveDrawingBuffer: true }} camera={{ fov: 38, position: [0, 5, 10] }}>
        <Scene t={t} s={s} name={sh.name} />
      </ThreeCanvas>
      <div style={{ position: "absolute", left: 0, top: 0, width: SW, height: SH, transform: `scale(${RES})`, transformOrigin: "0 0" }}>
        <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 48%, rgba(0,0,0,0) 45%, rgba(0,0,10,0.65) 100%)" }} />
        <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(0,0,10,0.55) 0%, rgba(0,0,0,0) 28%, rgba(0,0,0,0) 62%, rgba(0,0,10,0.55) 100%)" }} />
        {sh.name === "pov" || sh.name === "beam" ? <AbsoluteFill style={{ backdropFilter: undefined, background: "radial-gradient(ellipse at 50% 55%, rgba(200,210,225,0) 20%, rgba(170,180,195,0.28) 100%)" }} /> : null}
        <Overlay t={t} name={sh.name} cam={cam} s={s} />
        <div style={{ position: "absolute", top: 1585, width: SW, textAlign: "center", fontFamily: "PoppinsS", fontSize: 30, color: "rgba(255,255,255,0.62)", textShadow: "0 2px 6px rgba(0,0,0,0.6)" }}>Fact by Anshul  •  @anshul_rathaur47</div>
        <div style={{ position: "absolute", top: 1630, width: SW, textAlign: "center", fontFamily: "PoppinsS", fontSize: 22, color: "rgba(255,255,255,0.45)" }}>3D chitran pratikatmak hai · news reports par based</div>
        <AbsoluteFill style={{ background: "#fff", opacity: Math.max(flash * 0.55, hit * 0.7) }} />
        <AbsoluteFill style={{ background: "#000", opacity: Math.max(1 - seg(t, 0, 0.35), seg(t, DUR - 0.5, DUR)) }} />
      </div>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- overlay (1080x1920 design space)
const anton = (size: number, color = "#fff"): React.CSSProperties => ({ fontFamily: "Anton", fontSize: size, color, lineHeight: 1, letterSpacing: 1, textAlign: "center", whiteSpace: "nowrap" });
const hard = "0 6px 0 rgba(0,0,0,0.55), 0 10px 30px rgba(0,0,0,0.6)";
const fit = (s: string, base: number, w = 980) => Math.min(base, w / (s.length * 0.46));
const slam = (t: number, t0: number) => { const k = seg(t, t0, t0 + 0.16); return { s: lerp(2.0, 1, eout(k)) * (1 + 0.03 * seg(t, t0 + 0.16, t0 + 2)), o: k, blur: (1 - k) * 10 }; };
const Center: React.FC<{ y: number; children: React.ReactNode; s?: number; o?: number; rot?: number; blur?: number }> = ({ y, children, s = 1, o = 1, rot = 0, blur = 0 }) => (
  <div style={{ position: "absolute", left: 0, width: SW, top: y, display: "flex", justifyContent: "center", transform: `translateY(-50%) scale(${s}) rotate(${rot}deg)`, opacity: o, filter: blur ? `blur(${blur}px)` : undefined }}>{children}</div>
);
const Big: React.FC<{ t: number; t0: number; y: number; text: string; size?: number; color?: string; stroke?: string; rot?: number; t1?: number }> = ({ t, t0, y, text, size = 120, color = "#fff", stroke, rot = 0, t1 }) => {
  if (t < t0) return null; const s = slam(t, t0); const out = t1 !== undefined ? 1 - seg(t, t1 - 0.25, t1) : 1;
  return <Center y={y} s={s.s} o={s.o * out} blur={s.blur} rot={rot}><div style={{ ...anton(fit(text, size), color), WebkitTextStroke: stroke ? `5px ${stroke}` : undefined, paintOrder: "stroke", textShadow: hard }}>{text}</div></Center>;
};
const Chip: React.FC<{ t: number; t0: number; y: number; children: React.ReactNode; bg?: string; fg?: string; border?: string; t1?: number; size?: number }> = ({ t, t0, y, children, bg = "rgba(6,10,30,0.86)", fg = "#fff", border = "#3fa9ff", t1, size = 52 }) => {
  if (t < t0) return null; const k = back(seg(t, t0, t0 + 0.35)); const out = t1 !== undefined ? 1 - seg(t, t1 - 0.25, t1) : 1;
  return <Center y={y} s={k} o={clamp(k) * out}><div style={{ display: "flex", alignItems: "center", gap: 14, ...anton(size, fg), background: bg, border: `3px solid ${border}`, borderRadius: 18, padding: "10px 26px", boxShadow: `0 0 30px ${border}66, 0 10px 24px rgba(0,0,0,0.5)` }}>{children}</div></Center>;
};
const proj = (cam: THREE.PerspectiveCamera, p: V3): [number, number] => { const v = new THREE.Vector3(...p).project(cam); return [(v.x + 1) / 2 * SW, (1 - v.y) / 2 * SH]; };
const Pin: React.FC<{ t: number; t0: number; cam: THREE.PerspectiveCamera; p: V3; text: string; dy?: number; dx?: number; color?: string; t1?: number }> = ({ t, t0, cam, p, text, dy = -220, dx = 0, color = YEL, t1 }) => {
  if (t < t0) return null;
  const [x, y] = proj(cam, p); const k = eout(seg(t, t0, t0 + 0.3)); const out = t1 !== undefined ? 1 - seg(t, t1 - 0.25, t1) : 1;
  const lx = clamp(x + dx, 200, 880), ly = y + dy;
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: SW, height: SH, opacity: k * out, pointerEvents: "none" }}>
      <svg width={SW} height={SH} style={{ position: "absolute", left: 0, top: 0 }}>
        <line x1={x} y1={y} x2={lerp(x, lx, k)} y2={lerp(y, ly + 34, k)} stroke={color} strokeWidth={5} />
        <circle cx={x} cy={y} r={12 + 4 * Math.sin(t * 8)} fill="none" stroke={color} strokeWidth={5} />
        <circle cx={x} cy={y} r={5} fill={color} />
      </svg>
      <div style={{ position: "absolute", left: lx, top: ly, transform: `translate(-50%,-50%) scale(${back(seg(t, t0 + 0.1, t0 + 0.4))})`, ...anton(46, "#0b0b14"), background: color, borderRadius: 12, padding: "6px 18px", boxShadow: "0 8px 20px rgba(0,0,0,0.5)" }}>{text}</div>
    </div>
  );
};
const Clock: React.FC<{ t: number; t0: number; y: number; label: string; h: number; m: number; t1?: number }> = ({ t, t0, y, label, h, m, t1 }) => (
  <Chip t={t} t0={t0} y={y} t1={t1}>
    <svg width={56} height={56} viewBox="0 0 56 56"><circle cx={28} cy={28} r={24} fill="none" stroke={YEL} strokeWidth={5} />
      <line x1={28} y1={28} x2={28 + 13 * Math.sin((h % 12 + m / 60) / 12 * Math.PI * 2)} y2={28 - 13 * Math.cos((h % 12 + m / 60) / 12 * Math.PI * 2)} stroke="#fff" strokeWidth={5} strokeLinecap="round" />
      <line x1={28} y1={28} x2={28 + 19 * Math.sin(m / 60 * Math.PI * 2)} y2={28 - 19 * Math.cos(m / 60 * Math.PI * 2)} stroke="#fff" strokeWidth={4} strokeLinecap="round" /></svg>
    <span>{label}</span>
  </Chip>
);

const Overlay: React.FC<{ t: number; name: string; cam: THREE.PerspectiveCamera; s: St }> = ({ t, name, cam, s }) => {
  const E: React.ReactNode[] = [];
  if (name === "hook") {
    E.push(<Clock key="c" t={t} t0={0.75} y={200} label="RAAT 2:30 BAJE" h={2} m={30} />);
    E.push(<Big key="k1" t={t} t0={1.6} y={330} text="GHANE KOHRE MEIN" size={92} color={CYAN} />);
    E.push(<Big key="k2" t={t} t0={2.8} y={460} text="KHAN SIR KI WHITE FORTUNER" size={110} />);
    E.push(<Pin key="p" t={t} t0={3.4} cam={cam} p={[s.carX + 0.5, 1.9, LANE]} text="WHITE SUV" dy={-200} />);
  }
  if (name === "teaser") {
    E.push(<Big key="a" t={t} t0={4.32} y={300} text="ACCIDENT" size={190} color={RED} stroke="#fff" rot={-3} />);
    E.push(<Big key="b" t={t} t0={4.75} y={470} text="AAKHIR HUA KAISE?" size={120} color={YEL} />);
  }
  if (name === "intro") {
    const k = back(seg(t, 6.2, 6.6));
    E.push(<Center key="br" y={300} s={k} o={clamp(k)}><div style={{ display: "flex", alignItems: "center", gap: 18, background: "rgba(5,8,30,0.82)", border: "3px solid #3fa9ff", borderRadius: 26, padding: "20px 38px", boxShadow: "0 0 40px rgba(63,169,255,0.55)" }}><span style={{ ...anton(96, YEL) }}>FACT</span><span style={{ ...anton(96) }}>BY ANSHUL</span></div></Center>);
    E.push(<Chip key="3d" t={t} t0={8.2} y={450} bg={YEL} fg="#0b0b14" border="#fff">3D ANIMATION · STEP BY STEP</Chip>);
  }
  if (name === "aerial") {
    E.push(<Clock key="c" t={t} t0={11.6} y={200} label="2:30 AM" h={2} m={30} />);
    E.push(<Big key="h" t={t} t0={13.35} y={330} text="ARA — PATNA HIGHWAY" size={110} />);
    E.push(<Chip key="f" t={t} t0={14.85} y={460} bg="rgba(200,210,225,0.92)" fg="#0b1020" border="#ffffff">GHANA KOHRA</Chip>);
    E.push(<Pin key="p" t={t} t0={12.2} cam={cam} p={[s.carX, 0.8, LANE]} text="FORTUNER" dy={-260} dx={90} />);
  }
  if (name === "beam") {
    E.push(<Big key="v" t={t} t0={16.3} y={260} text="HEADLIGHTS KI ROSHNI" size={104} color={YEL} />);
    E.push(<Big key="v2" t={t} t0={17.7} y={390} text="SIRF KUCH METER TAK" size={118} />);
    if (t > 18.2) {
      const k = eout(seg(t, 18.2, 19.2));
      E.push(<div key="m" style={{ position: "absolute", left: 140, top: 1300, width: 800, opacity: clamp(k * 2) }}>
        <div style={{ fontFamily: "PoppinsB", fontSize: 32, color: "#fff", marginBottom: 10, textShadow: hard }}>VISIBILITY</div>
        <div style={{ height: 26, borderRadius: 13, background: "rgba(255,255,255,0.18)", border: "2px solid rgba(255,255,255,0.5)", overflow: "hidden" }}><div style={{ width: `${12 * k}%`, height: "100%", background: "linear-gradient(90deg,#ff2d2d,#ff8a3a)", boxShadow: "0 0 20px rgba(255,60,40,0.9)" }} /></div>
        <div style={{ display: "flex", justifyContent: "space-between", fontFamily: "PoppinsS", fontSize: 26, color: "rgba(255,255,255,0.75)", marginTop: 6 }}><span>0 m</span><span>NORMAL ~100 m+</span></div>
      </div>);
    }
  }
  if (name === "toll") {
    E.push(<Big key="t" t={t} t0={20.4} y={260} text="SAKADDI TOLL PLAZA" size={120} color={YEL} />);
    E.push(<Chip key="n" t={t} t0={21.3} y={390}>KE PAAS</Chip>);
  }
  if (name === "side") {
    E.push(<Pin key="p" t={t} t0={23.0} cam={cam} p={[s.carX + 0.2, 2.0, LANE]} text="KHAN SIR KI FORTUNER" dy={-330} />);
    E.push(<Chip key="r" t={t} t0={24.7} y={260} bg={YEL} fg="#0b0b14" border="#fff" size={60}>BHOJPUR <span style={{ fontSize: 60 }}>➜</span> PATNA</Chip>);
  }
  if (name === "low") {
    E.push(<Big key="a" t={t} t0={27.6} y={280} text="TABHI..." size={150} color={YEL} />);
    E.push(<Chip key="b" t={t} t0={29.35} y={430}>SADAK PAR KHADA?</Chip>);
    E.push(<Chip key="c" t={t} t0={30.1} y={540}>YA DHEEME CHAL RAHA?</Chip>);
  }
  if (name === "truck") {
    E.push(<Big key="a" t={t} t0={31.3} y={250} text="BAALU SE LADA" size={120} color={YEL} />);
    E.push(<Big key="b" t={t} t0={32.1} y={380} text="BHAARI TRUCK" size={150} />);
    E.push(<Pin key="p" t={t} t0={32.6} cam={cam} p={[3, 2.7, TRZ]} text="BAALU (SAND)" dy={-200} dx={120} />);
    E.push(<Chip key="c" t={t} t0={33.3} y={1330} bg="rgba(200,210,225,0.92)" fg="#0b1020" border="#fff" size={44}>KOHRE MEIN CHHUPA HUA</Chip>);
  }
  if (name === "pov") {
    const k = seg(t, 35.38, 35.5);
    E.push(<Center key="ex" y={560} s={back(k)} o={k}><div style={{ ...anton(260, RED), WebkitTextStroke: "8px #fff", paintOrder: "stroke", textShadow: hard, transform: `scale(${1 + 0.08 * Math.sin(t * 30)})` }}>!</div></Center>);
    E.push(<Big key="a" t={t} t0={35.45} y={250} text="AAKHRI PAL MEIN NAZAR AAYA" size={100} color={YEL} />);
    E.push(<AbsoluteFill key="al" style={{ background: "radial-gradient(ellipse at 50% 50%, rgba(255,0,0,0) 45%, rgba(255,0,0,0.45) 100%)", opacity: k * (0.6 + 0.4 * Math.sin(t * 20)) }} />);
  }
  if (name === "crash") {
    E.push(<Chip key="b" t={t} t0={36.6} y={250} bg={RED} border="#fff" t1={TI}>BRAKE LAGNE SE PEHLE HI...</Chip>);
    E.push(<Pin key="f" t={t} t0={38.95} cam={cam} p={[s.carX + 2.3, 0.9, LANE]} text="FRONT" dy={-260} dx={-120} t1={TI} />);
    E.push(<Pin key="i" t={t} t0={41.2} cam={cam} p={[TRX - 0.08, 0.62, TRZ + 0.5]} text="PICHHLA BHAARI LOHA" dy={-330} dx={140} color={CYAN} t1={TI} />);
    if (t >= TI) {
      E.push(<Big key="tk" t={t} t0={TI} y={330} text="TAKKAR!" size={220} color={RED} stroke="#fff" rot={-4} />);
    }
  }
  if (name === "replay") {
    E.push(<Chip key="r" t={t} t0={43.5} y={190} bg="rgba(0,0,0,0.75)" border={RED} size={44}>● SLOW MOTION REPLAY</Chip>);
    E.push(<Big key="j" t={t} t0={44.0} y={320} text="POORA JHATKA" size={130} color={YEL} />);
    E.push(<Pin key="cz" t={t} t0={46.8} cam={cam} p={[XI0 + 1.8 + CRUSH_PUSH * s.crush, 0.9, LANE]} text="FRONT CRUMPLE ZONE" dy={-330} color={RED} />);
  }
  if (name === "bonnet") {
    E.push(<Pin key="b" t={t} t0={49.05} cam={cam} p={[XI0 + CRUSH_PUSH + 1.3, 1.45, LANE]} text="BONNET ANDAR MUDA" dy={-300} dx={-60} color={YEL} t1={51.2} />);
    E.push(<Pin key="w" t={t} t0={51.25} cam={cam} p={[XI0 + CRUSH_PUSH + 0.55, 1.6, LANE - 0.2]} text="WINDSHIELD" dy={-180} dx={180} color={CYAN} />);
    E.push(<Big key="c" t={t} t0={52.5} y={300} text="CHOOR-CHOOR!" size={170} color="#dff4ff" stroke="#1a6bff" rot={-3} />);
  }
  if (name === "inside") {
    E.push(<Chip key="a" t={t} t0={54.9} y={200} size={46}>ANDAR AAYA TEZ JHATKA</Chip>);
    E.push(<Pin key="k" t={t} t0={58.0} cam={cam} p={[XI0 + CRUSH_PUSH - 0.2, 1.85, LANE - 0.42]} text="SIR + AANKH KE PAAS CHOT" dy={-260} color={RED} />);
    E.push(<Pin key="d" t={t} t0={61.25} cam={cam} p={[XI0 + CRUSH_PUSH - 0.25, 1.6, LANE + 0.42]} text="DRIVER BHI GHAYAL" dy={260} dx={60} color={YEL} />);
    E.push(<Center key="n" y={1380} o={seg(t, 55.6, 56)}><div style={{ fontFamily: "PoppinsS", fontSize: 26, color: "rgba(255,255,255,0.65)" }}>Seats aur positions sirf samjhane ke liye</div></Center>);
  }
  if (name === "ambulance") {
    E.push(<Clock key="c" t={t} t0={63.5} y={200} label="SUBAH 3 BAJE" h={3} m={0} />);
    E.push(<Big key="e" t={t} t0={65.0} y={330} text="ESIC HOSPITAL, BIHTA" size={110} color="#fff" />);
    E.push(<Chip key="p" t={t} t0={67.3} y={460} bg={YEL} fg="#0b0b14" border="#fff" size={58}>PHIR PATNA SHIFT</Chip>);
  }
  if (name === "hospital") {
    E.push(<Chip key="k" t={t} t0={70.1} y={300} bg={GREEN} fg="#03210f" border="#fff" size={74}>KHATRE SE BAHAR</Chip>);
    if (t > 70.3) {
      const u = (t - 70.3) * 260;
      E.push(<svg key="ecg" width={SW} height={200} style={{ position: "absolute", left: 0, top: 1200, opacity: seg(t, 70.3, 70.6) }}>
        <path d={Array.from({ length: 60 }, (_, i) => { const x = i * 18; const ph = (x + u) % 360; const y = ph > 150 && ph < 175 ? (ph < 162 ? 20 : 180) : ph > 175 && ph < 190 ? 100 - (ph - 175) * 3 : 100; return `${i ? "L" : "M"}${x},${y}`; }).join(" ")} fill="none" stroke={GREEN} strokeWidth={6} style={{ filter: "drop-shadow(0 0 10px rgba(56,255,122,0.9))" }} />
      </svg>);
    }
  }
  if (name === "police") {
    E.push(<Big key="p" t={t} t0={72.0} y={250} text="BHOJPUR POLICE" size={130} color={CYAN} />);
    E.push(<Chip key="j" t={t} t0={74.25} y={390} bg={YEL} fg="#0b0b14" border="#fff">ASLI WAJAH KI JAANCH JAARI</Chip>);
  }
  return <>{E}</>;
};
