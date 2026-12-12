// "Fact by Anshul": Lok Sabha seats 543 -> 824 (Delimitation 2026). 2K 3D reel built on the map engine of the
// poor-districts reel: a 3D Lok Sabha hall whose hemicycle grows from 543 to 824 seats, and an India map where every
// state becomes a 3D seat tower (blue = today's seats, gold = the +50%), with a dive into each state the VO names.
import React, { useMemo } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import { AbsoluteFill, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import { LineSegments2 } from "three/examples/jsm/lines/LineSegments2.js";
import { LineSegmentsGeometry } from "three/examples/jsm/lines/LineSegmentsGeometry.js";
import geoRaw from "../public/geo.json";
import texRaw from "../public/tex.json";
import { CHARS, Board, poseOf } from "./Busts";
import { HPose, Human } from "./Real";

type Pt = [number, number];
type Reg = { bbox: [number, number, number, number]; c: Pt; poly: Pt[][][] };
const geo = geoRaw as unknown as { W: number; H: number; states: Record<string, Reg>; indiaRings: Pt[][] };
type Tex = { x0: number; y0: number; x1: number; y1: number; w: number; h: number; src: string };
const TEX = texRaw as unknown as Record<string, Tex>;

const FPS = 30;
export const DUR = 96.6;
export const DURATION = Math.round(DUR * FPS);
export const RES = 4 / 3; // 2K (1440x2560)
const SW = 1080, SH = 1920;
const U = 0.01;
const FOV = 30;
const RED = "#ff2d2d", CYAN = "#5fd8ff", GREEN = "#38ff7a", YEL = "#ffd23a", GOLD = "#ffc531", PINK = "#ff4fa3", AMBER = "#ffb020", ICE = "#bff4ff";
const HANDLE = "Fact by Anshul  •  @anshul_rathaur47";

// ---------------------------------------------------------------- timeline (Whisper word times of the VO)
const T = {
  lok: 0.8, n543: 1.68, grow: 3.1, q: 4.4, cut1: 4.95, host: 5.1, cut2: 7.95, date: 8.01, parl: 10.18, bill1: 10.8, bill2: 13.4, passed: 15.02,
  cut3: 15.82, abhi: 15.9, kanoon: 17.02, k14: 19.38, approval: 21.56, pres: 22.26, baaki: 23.32, src: 24.32, har: 26.96, rise: 27.3, plus50: 29.86,
  share: 31.62, y2051: 33.02, freeze: 34.2, formula: 35.28, sky: 69.8, cut4: 70.7, p33: 72.2, women: 73.44, cut5: 75.45, govt: 75.56, flat: 77.92,
  shareKam: 80.38, kamNahi: 80.9, concern: 82.28, concernW: 84.92, f2051: 85.98, popu: 88.72, gap: 90.78, cut6: 91.9, rs: 92.3, balance: 93.0, kam: 93.72, end: 94.6,
};
type Turn = { n: string; t: number; a: number; tA: number; b: number; tB: number; with?: string; tWith?: number; tDono?: number };
const TURNS: Turn[] = [
  { n: "Uttar Pradesh", t: 37.52, a: 80, tA: 38.1, b: 120, tB: 39.1 },
  { n: "Maharashtra", t: 41.18, a: 48, tA: 41.96, b: 72, tB: 43.0 },
  { n: "West Bengal", t: 44.12, a: 42, tA: 44.96, b: 63, tB: 45.74 },
  { n: "Bihar", t: 47.64, a: 40, tA: 48.28, b: 60, tB: 49.02 },
  { n: "Tamil Nadu", t: 49.88, a: 39, tA: 50.44, b: 59, tB: 51.16 },
  { n: "Madhya Pradesh", t: 53.04, a: 29, tA: 53.88, b: 44, tB: 54.74 },
  { n: "Karnataka", t: 55.72, a: 28, tA: 56.22, b: 42, tB: 57.0 },
  { n: "Gujarat", t: 58.04, a: 26, tA: 58.48, b: 39, tB: 59.24 },
  { n: "Rajasthan", t: 61.34, a: 25, tA: 63.38, b: 38, tB: 64.1, with: "Andhra Pradesh", tWith: 62.24, tDono: 62.78 },
  { n: "Kerala", t: 65.78, a: 20, tA: 66.1, b: 30, tB: 66.82 },
  { n: "Delhi", t: 67.72, a: 7, tA: 68.12, b: 11, tB: 68.76 },
];
const turnEnd = (i: number) => (i + 1 < TURNS.length ? TURNS[i + 1].t : T.sky);
// today's Lok Sabha seats per state/UT (2008 delimitation; J&K includes Ladakh in this map)
const OLD: Record<string, number> = {
  "Uttar Pradesh": 80, Maharashtra: 48, "West Bengal": 42, Bihar: 40, "Tamil Nadu": 39, "Madhya Pradesh": 29, Karnataka: 28, Gujarat: 26,
  "Andhra Pradesh": 25, Rajasthan: 25, Odisha: 21, Kerala: 20, Telangana: 17, Assam: 14, Jharkhand: 14, Punjab: 13, Chhattisgarh: 11, Haryana: 10,
  Delhi: 7, "Jammu and Kashmir": 6, Uttarakhand: 5, "Himachal Pradesh": 4, "Arunachal Pradesh": 2, Goa: 2, Manipur: 2, Meghalaya: 2, Tripura: 2,
  Mizoram: 1, Nagaland: 1, Sikkim: 1, "Andaman and Nicobar": 1, Chandigarh: 1, "Dadra and Nagar Haveli": 1, "Daman and Diu": 1, Lakshadweep: 1, Puducherry: 1,
};
const NEW: Record<string, number> = {};
Object.keys(OLD).forEach((n) => (NEW[n] = Math.ceil(OLD[n] * 1.5)));
TURNS.forEach((s) => { NEW[s.n] = s.b; if (s.with) NEW[s.with] = s.b; });
const NAMES = Object.keys(OLD).filter((n) => geo.states[n]);
const turnOf = (n: string) => TURNS.find((s) => s.n === n || s.with === n);
const KH = 0.013; // tower height per seat (scene units)

// ---------------------------------------------------------------- helpers
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const eio = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const eout = (k: number) => 1 - Math.pow(1 - k, 3);
const back = (k: number) => { const c1 = 1.9, c3 = c1 + 1; return k <= 0 ? 0 : 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2); };
const hash = (i: number) => { const x = Math.sin(i * 12.9898 + 4.1) * 43758.5453; return x - Math.floor(x); };
type V3 = [number, number, number];
const S = (p: Pt): [number, number] => [p[0] * U, p[1] * U];
const stInfo = (n: string) => {
  const r = geo.states[n]; const [x0, y0, x1, y1] = r.bbox;
  const bw = (x1 - x0) * U, bh = (y1 - y0) * U; const [cx, cz] = S(r.c);
  return { r, bw, bh, cx, cz, size: Math.max(bw, bh) };
};

// ---------------------------------------------------------------- cameras: one key list per continuous shot
type Cam = { T: V3; d: number; pitch: number; yaw: number };
const indiaBox = (() => {
  const xs = geo.indiaRings.flat().map((p) => p[0] * U), zs = geo.indiaRings.flat().map((p) => p[1] * U);
  return { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) };
})();
const WIDE: Cam = { T: [(indiaBox.x0 + indiaBox.x1) / 2, 0, (indiaBox.z0 + indiaBox.z1) / 2 + 0.6], d: 44, pitch: 0.3, yaw: 0 };
const SKY: Cam = { T: [(indiaBox.x0 + indiaBox.x1) / 2 + 0.2, 0.4, (indiaBox.z0 + indiaBox.z1) / 2 + 1.4], d: 38, pitch: 0.86, yaw: -0.2 };
const mv = (c: Cam, dk: number, yaw?: number, pitch?: number): Cam => ({ ...c, d: c.d * dk, yaw: yaw ?? c.yaw, pitch: pitch ?? c.pitch });
const stateCam = (n: string): Cam => {
  const i = stInfo(n); const h = NEW[n] * KH;
  const d = Math.max(i.bw / 0.17, i.bh / 0.24, 4.6);
  return { T: [i.cx, h * 0.45, i.cz + 0.05 * d], d, pitch: 0.9, yaw: -0.22 };
};
const pairCam = (a: string, b: string): Cam => {
  const p = stInfo(a), q = stInfo(b);
  const span = Math.hypot(p.cx - q.cx, p.cz - q.cz) + Math.max(p.size, q.size);
  return { T: [(p.cx + q.cx) / 2, 0.3, (p.cz + q.cz) / 2 + 0.3], d: span / 0.36, pitch: 0.82, yaw: -0.18 };
};
const HALL = (d: number, pitch: number, yaw: number, T0: V3 = [0, 0.25, -0.9]): Cam => ({ T: T0, d, pitch, yaw });
type Key = [number, Cam];
type Shot = { mode: "hall" | "map"; t0: number; t1: number; keys: Key[] };
const SHOTS: Shot[] = (() => {
  const turnKeys: Key[] = [[T.cut3, mv(WIDE, 1.04, 0, 0.34)], [T.har - 0.2, mv(WIDE, 0.95, 0, 0.42)], [T.rise + 1.2, SKY], [T.share, mv(SKY, 0.93, -0.1)], [T.formula, mv(SKY, 0.9, 0.1, 0.9)], [TURNS[0].t - 0.3, mv(SKY, 0.9, 0.14, 0.9)]];
  let prev = mv(SKY, 0.9, 0.14, 0.9);
  TURNS.forEach((s, i) => {
    const sc = stateCam(s.n); const end = turnEnd(i);
    turnKeys.push([s.t - 0.3, prev]);
    turnKeys.push([s.t + 0.45, sc]);
    if (s.with && s.tWith !== undefined) {
      const pc = pairCam(s.n, s.with);
      turnKeys.push([s.tWith - 0.1, mv(sc, 0.94, -0.12)]);
      turnKeys.push([s.tWith + 0.6, pc]);
      prev = mv(pc, 0.93, -0.06);
    } else prev = mv(sc, 0.9, -0.1);
    turnKeys.push([end - 0.32, prev]);
  });
  turnKeys.push([T.sky + 0.6, mv(SKY, 1.0, 0.18)], [T.cut4, mv(SKY, 0.98, 0.2)]);
  const out: Shot[] = [
    { mode: "hall", t0: 0, t1: T.cut1, keys: [[0, HALL(8, 1.22, 0.8)], [1.6, HALL(10, 1.1, 0.5)], [T.grow, HALL(13, 0.98, 0.22)], [T.cut1, HALL(25, 0.72, 0.02)]] },
    { mode: "map", t0: T.cut1, t1: T.cut2, keys: [[T.cut1, mv(WIDE, 1.0, 0, 0.6)], [T.cut2, mv(WIDE, 0.9, 0.06, 0.66)]] },
    { mode: "hall", t0: T.cut2, t1: T.cut3, keys: [[T.cut2, HALL(16, 1.2, -0.65)], [T.passed - 0.2, HALL(12.5, 1.12, 0.12)], [T.cut3, HALL(13.5, 1.05, 0.22)]] },
    { mode: "map", t0: T.cut3, t1: T.cut4, keys: turnKeys },
    { mode: "hall", t0: T.cut4, t1: T.cut5, keys: [[T.cut4, HALL(27, 0.66, -0.12)], [T.cut5, HALL(22, 0.6, 0.12)]] },
    { mode: "map", t0: T.cut5, t1: T.cut6, keys: [[T.cut5, mv(SKY, 1.02, -0.3)], [T.cut6, mv(SKY, 0.9, 0.24)]] },
    { mode: "hall", t0: T.cut6, t1: DUR + 1, keys: [[T.cut6, HALL(40, 0.78, -0.05, [0, 0, -5.6])], [DUR + 1, HALL(35, 0.72, 0.08, [0, 0, -5.6])]] },
  ];
  out.forEach((s) => { const k: Key[] = []; s.keys.forEach((key) => { if (!k.length || key[0] > k[k.length - 1][0] + 0.02) k.push(key); }); s.keys = k; });
  return out;
})();
const shotAt = (t: number) => SHOTS.find((s) => t >= s.t0 && t < s.t1) ?? SHOTS[SHOTS.length - 1];
const camAt = (t: number): Cam => {
  const K = shotAt(t).keys;
  let i = 0;
  while (i < K.length - 2 && K[i + 1][0] <= t) i++;
  if (K.length === 1) return K[0][1];
  const [ta, a] = K[i], [tb, b] = K[i + 1];
  const far = Math.abs(Math.log(b.d / a.d)) > 0.3 || Math.hypot(b.T[0] - a.T[0], b.T[2] - a.T[2]) > 0.3 * Math.min(a.d, b.d);
  const kk = clamp((t - ta) / Math.max(0.001, tb - ta));
  const e = far ? eio(kk) : kk;
  return { T: [lerp(a.T[0], b.T[0], e), lerp(a.T[1], b.T[1], e), lerp(a.T[2], b.T[2], e)], d: Math.exp(lerp(Math.log(a.d), Math.log(b.d), e)), pitch: lerp(a.pitch, b.pitch, e), yaw: lerp(a.yaw, b.yaw, e) };
};
const camPos = (c: Cam): V3 => [c.T[0] + c.d * Math.sin(c.pitch) * Math.sin(c.yaw), c.T[1] + c.d * Math.cos(c.pitch), c.T[2] + c.d * Math.sin(c.pitch) * Math.cos(c.yaw)];
const projCam = new THREE.PerspectiveCamera(FOV, SW / SH, 0.01, 1000);
const project = (c: Cam, p: V3): [number, number] => {
  projCam.position.set(...camPos(c)); projCam.up.set(0, 1, 0); projCam.lookAt(...c.T); projCam.updateMatrixWorld(); projCam.updateProjectionMatrix();
  const v = new THREE.Vector3(...p).project(projCam);
  return [(v.x + 1) / 2 * SW, (1 - v.y) / 2 * SH];
};
const turnAt = (t: number) => { for (let i = TURNS.length - 1; i >= 0; i--) if (t >= TURNS[i].t - 0.3 && t < turnEnd(i) - 0.3) return i; return -1; };

// ---------------------------------------------------------------- textures
type TexEntry = { tex: THREE.Texture; ready: Promise<void>; done: boolean };
const texCache = new Map<string, TexEntry>();
const useTexture = (src: string) => {
  const { advance } = useThree();
  const [handle] = React.useState(() => (texCache.get(src)?.done ? null : delayRender("tex " + src, { timeoutInMilliseconds: 180000 })));
  const e = useMemo(() => {
    let en = texCache.get(src);
    if (!en) {
      let res: () => void = () => undefined;
      const ready = new Promise<void>((r) => (res = r));
      const tex = new THREE.TextureLoader().load(staticFile(src), () => { en!.done = true; res(); }, undefined, () => res());
      tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
      en = { tex, ready, done: false };
      texCache.set(src, en);
      const keys = [...texCache.keys()].filter((k) => !k.includes("base") && k !== src);
      while (keys.length > 3) { const k = keys.shift()!; const old = texCache.get(k)!; if (old.done) { old.tex.dispose(); texCache.delete(k); } }
    }
    return en;
  }, [src]);
  React.useEffect(() => {
    if (handle === null) return;
    e.ready.then(() => { advance(performance.now()); requestAnimationFrame(() => { advance(performance.now()); requestAnimationFrame(() => continueRender(handle)); }); });
  }, [e, handle, advance]);
  return e.tex;
};
const canvasTex = (() => {
  const c = new Map<string, THREE.CanvasTexture>();
  return (key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
    if (!c.has(key)) { const cv = document.createElement("canvas"); cv.width = w; cv.height = h; draw(cv.getContext("2d")!); c.set(key, new THREE.CanvasTexture(cv)); }
    return c.get(key)!;
  };
})();
const fadeAlpha = () => canvasTex("fade", 256, 256, (g) => {
  const im = g.createImageData(256, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const e = Math.min(x, 255 - x, y, 255 - y) / 255; const a = clamp(e / 0.14);
    const v = Math.round(a * a * (3 - 2 * a) * 255); const o = (y * 256 + x) * 4; im.data[o] = im.data[o + 1] = im.data[o + 2] = v; im.data[o + 3] = 255;
  }
  g.putImageData(im, 0, 0);
});
const glowDot = () => canvasTex("glow", 128, 128, (g) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.18, "rgba(255,255,255,0.7)"); gr.addColorStop(0.5, "rgba(255,255,255,0.15)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); });
const floorTex = () => canvasTex("hallfloor", 1024, 1024, (g) => {
  const gr = g.createRadialGradient(512, 512, 0, 512, 512, 512); gr.addColorStop(0, "#1b2a55"); gr.addColorStop(0.55, "#0c1534"); gr.addColorStop(1, "#03060f");
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 1024);
  g.strokeStyle = "rgba(120,170,255,0.08)"; g.lineWidth = 2;
  for (let k = 0; k <= 32; k++) { g.beginPath(); g.moveTo(k * 32, 0); g.lineTo(k * 32, 1024); g.stroke(); g.beginPath(); g.moveTo(0, k * 32); g.lineTo(1024, k * 32); g.stroke(); }
});

const Ground: React.FC<{ id: string; layer?: number; o?: number }> = ({ id, layer = 0, o = 1 }) => {
  const Tx = TEX[id];
  const map = useTexture(Tx.src);
  const w = (Tx.x1 - Tx.x0) * U, h = (Tx.y1 - Tx.y0) * U;
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ map, roughness: 1, metalness: 0, transparent: layer > 0, alphaMap: layer > 0 ? fadeAlpha() : null, depthWrite: layer === 0 }), [map, layer]);
  mat.opacity = o;
  return (
    <mesh material={mat} rotation={[-Math.PI / 2, 0, 0]} position={[(Tx.x0 * U + Tx.x1 * U) / 2, layer * 0.0012, (Tx.y0 * U + Tx.y1 * U) / 2]} receiveShadow renderOrder={layer}>
      <planeGeometry args={[w, h]} />
    </mesh>
  );
};

// ---------------------------------------------------------------- neon lines
const lineCache = new Map<string, LineSegments2>();
const segLine = (key: string, rings: Pt[][], color: string, width: number, additive = false) => {
  if (lineCache.has(key)) return lineCache.get(key)!;
  const pos: number[] = [];
  rings.forEach((r) => { for (let j = 0; j < r.length - 1; j++) pos.push(r[j][0] * U, 0, r[j][1] * U, r[j + 1][0] * U, 0, r[j + 1][1] * U); });
  const g = new LineSegmentsGeometry(); g.setPositions(pos);
  const m = new LineMaterial({ color, linewidth: width * RES, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
  m.resolution.set(SW * RES, SH * RES);
  const l = new LineSegments2(g, m); l.renderOrder = 4;
  lineCache.set(key, l);
  return l;
};
type Layer = [string, number, number, boolean];
const Lines: React.FC<{ id: string; rings: Pt[][]; y: number; layers: Layer[]; o?: number; sz?: number; z0?: number }> = ({ id, rings, y, layers, o = 1, sz = 1, z0 = 0 }) => (
  <>{layers.map(([color, width, op, add], k) => {
    const l = segLine(`${id}_${k}`, rings, color, width, add);
    const m = l.material as LineMaterial; m.opacity = op * o; m.color.set(color);
    return <primitive key={k} object={l} position={[0, y, z0]} scale={[1, 1, sz]} />;
  })}</>
);
const NEON_CYAN: Layer[] = [["#1f9dff", 14, 0.22, true], ["#3fc4ff", 6, 0.5, true], ["#c9f3ff", 2.2, 1, false]];
const NEON_GOLD: Layer[] = [["#ff9a1a", 14, 0.25, true], ["#ffc531", 6, 0.55, true], ["#fff4d6", 2.2, 1, false]];
const IndiaBorder: React.FC = () => <Lines id="india" rings={geo.indiaRings} y={0.004} layers={[["#1f6dff", 15, 0.16, true], ["#2f8fff", 7, 0.4, true], ["#9fe0ff", 2.2, 1, false]]} />;

// ---------------------------------------------------------------- state seat towers
const toShapes = (polys: Pt[][][]) => polys.map((poly) => {
  const sh = new THREE.Shape(poly[0].map((p) => new THREE.Vector2(p[0] * U, -p[1] * U)));
  poly.slice(1).forEach((hole) => sh.holes.push(new THREE.Path(hole.map((p) => new THREE.Vector2(p[0] * U, -p[1] * U)))));
  return sh;
});
const geomCache = new Map<string, THREE.BufferGeometry>();
const cachedGeom = (key: string, make: () => THREE.BufferGeometry) => { if (!geomCache.has(key)) geomCache.set(key, make()); return geomCache.get(key)!; };
const fillMats = new Map<string, THREE.MeshBasicMaterial>();
const Fill: React.FC<{ id: string; polys: Pt[][][]; color: string; o: number; y?: number }> = ({ id, polys, color, o, y = 0.003 }) => {
  const g = cachedGeom("fill_" + id, () => new THREE.ShapeGeometry(toShapes(polys)).rotateX(-Math.PI / 2));
  if (!fillMats.has(id)) fillMats.set(id, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  const m = fillMats.get(id)!; m.color.set(color); m.opacity = o;
  return <mesh geometry={g} material={m} position={[0, y, 0]} renderOrder={3} />;
};
const mkMat = (c: string, e: string, ei: number) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.32, metalness: 0.08, clearcoat: 0.7, clearcoatRoughness: 0.25, emissive: e, emissiveIntensity: ei });
const MAT = { old: mkMat("#2456e6", "#0b2a9a", 0.25), add: mkMat("#ffb21f", "#ff8a00", 0.45), oldHi: mkMat("#3f8cff", "#1a5cff", 0.55), addHi: mkMat("#ffd25a", "#ffa000", 0.9) };
const BASE = { old: new THREE.Color("#2456e6"), add: new THREE.Color("#ffb21f"), ice: new THREE.Color("#cdf6ff") };
const turnOn = (t: number) => seg(t, TURNS[0].t - 0.6, TURNS[0].t + 0.2) * (1 - seg(t, T.sky - 0.1, T.sky + 0.6));
const focusOf = (n: string, t: number) => {
  const i = TURNS.findIndex((s) => s.n === n || s.with === n); if (i < 0) return 0;
  const s = TURNS[i]; const st = s.with === n && s.tWith !== undefined ? s.tWith - 0.35 : s.t - 0.6;
  return seg(t, st, st + 0.5) * (1 - seg(t, turnEnd(i) - 0.35, turnEnd(i) + 0.15));
};
const towerState = (n: string, t: number) => {
  const i = stInfo(n);
  const xr = (i.cx - indiaBox.x0) / (indiaBox.x1 - indiaBox.x0);
  const t0 = T.rise + xr * 1.0;
  const oldK = back(seg(t, t0, t0 + 0.45));
  const t1 = T.plus50 + 0.1 + xr * 0.6;
  let add = eout(seg(t, t1, t1 + 0.5)) * (1 - eio(seg(t, T.formula, T.formula + 0.6)));
  const tu = turnOf(n);
  if (tu) add = Math.max(add, back(seg(t, tu.tB - 0.05, tu.tB + 0.5)));
  else add = Math.max(add, eout(seg(t, T.sky + 0.1 + xr * 0.4, T.sky + 0.6 + xr * 0.4)));
  const sh = 1 - 0.8 * turnOn(t) * (1 - focusOf(n, t));
  return { hOld: OLD[n] * KH * oldK * sh, hAdd: (NEW[n] - OLD[n]) * KH * add * sh, oldK, add };
};
const Tower: React.FC<{ n: string; t: number; hi: number }> = ({ n, t, hi }) => {
  const { hOld, hAdd, oldK } = towerState(n, t);
  if (oldK <= 0.001) return null;
  const g = cachedGeom("tw_" + n, () => new THREE.ExtrudeGeometry(toShapes(geo.states[n].poly), { depth: 1, bevelEnabled: false, curveSegments: 4 }).rotateX(-Math.PI / 2));
  const rings = geo.states[n].poly.map((p) => p[0]);
  const H = hOld + hAdd;
  return (
    <group>
      <mesh geometry={g} material={hi > 0.5 ? MAT.oldHi : MAT.old} scale={[1, Math.max(0.002, hOld), 1]} castShadow receiveShadow />
      {hAdd > 0.002 ? <mesh geometry={g} material={hi > 0.5 ? MAT.addHi : MAT.add} position={[0, hOld, 0]} scale={[1, hAdd, 1]} castShadow receiveShadow /> : null}
      <Lines id={"top_" + n} rings={rings} y={H + 0.002} layers={hi > 0.5 ? (hAdd > 0.002 ? NEON_GOLD : NEON_CYAN) : [["#e8f2ff", 1.6, 0.75, false]]} o={hi > 0.5 ? hi : 1} />
    </group>
  );
};

// ---------------------------------------------------------------- the Lok Sabha hall (and Rajya Sabha for the last shot)
const EZ = 1.3;
type Seat = { x: number; z: number; y: number; rot: number; row: number };
const buildSeats = (n: number, r0: number, dr: number, pitch: number, span: number, aisles: number): Seat[] => {
  const out: Seat[] = [];
  for (let row = 0; out.length < n && row < 40; row++) {
    const r = r0 + row * dr;
    const len = r * span * (1 + EZ) / 2;
    const m = Math.floor(len / pitch);
    for (let k = 0; k < m; k++) {
      const u = (k + 0.5) / m;
      const blk = u * aisles, near = Math.round(blk);
      if (near > 0 && near < aisles && Math.abs(blk - near) * (len / aisles) < pitch * 0.7) continue;
      const a = -span / 2 + u * span;
      const x = Math.sin(a) * r, z = -Math.cos(a) * r * EZ;
      out.push({ x, z, y: row * 0.075, rot: Math.atan2(-x, -z), row });
    }
  }
  return out.slice(0, n);
};
const SPAN = (300 / 180) * Math.PI;
const LS = buildSeats(824, 1.5, 0.19, 0.165, SPAN, 6);
const LS_ROWS = LS[LS.length - 1].row + 1;
const RS_Z = -11;
const RSS = buildSeats(245, 1.0, 0.18, 0.165, SPAN, 4);
const RS_ROWS = RSS[RSS.length - 1].row + 1;
const WOMEN = (() => { const idx = LS.map((_, i) => i).sort((a, b) => hash(a) - hash(b)); return new Set(idx.slice(0, 275)); })();
const seatGeo = (() => { const g = new THREE.BoxGeometry(0.11, 0.045, 0.09); g.translate(0, 0.0225, 0.005); return g; })();
const backGeo = (() => { const g = new THREE.BoxGeometry(0.11, 0.09, 0.022); g.translate(0, 0.07, -0.04); return g; })();
const tierGeo = (r0: number, r1: number, h: number) => {
  const sh = new THREE.Shape(); const a0 = Math.PI / 2 - SPAN / 2, a1 = Math.PI / 2 + SPAN / 2;
  sh.absarc(0, 0, r1, a0, a1, false); sh.absarc(0, 0, r0, a1, a0, true);
  return new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false, curveSegments: 48 }).rotateX(-Math.PI / 2);
};
const arcRing = (r: number, n = 90): Pt[] => Array.from({ length: n + 1 }, (_, k) => { const a = -SPAN / 2 + (k / n) * SPAN; return [Math.sin(a) * r / U, -Math.cos(a) * r * EZ / U]; });
const seatTime = (i: number) => (i < 543 ? 0.05 + (i / 543) * 1.45 : T.grow + ((i - 543) / 281) * 1.0);
const C_LS = new THREE.Color("#1fae5f"), C_NEW = new THREE.Color("#fff1a8"), C_W = new THREE.Color(PINK), C_RS = new THREE.Color("#d22a44"), C_TMP = new THREE.Color();
const Seats: React.FC<{ seats: Seat[]; t: number; z0: number; kind: "ls" | "rs"; vis: (i: number) => number; col: (i: number, c: THREE.Color) => void }> = ({ seats, z0, vis, col }) => {
  const mats = useMemo(() => [new THREE.MeshStandardMaterial({ roughness: 0.45, metalness: 0.05, emissive: "#062514", emissiveIntensity: 0.6 }), new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0.05 })], []);
  const meshes = useMemo(() => [new THREE.InstancedMesh(seatGeo, mats[0], seats.length), new THREE.InstancedMesh(backGeo, mats[1], seats.length)], [seats, mats]);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  seats.forEach((s, i) => {
    const v = vis(i);
    q.setFromAxisAngle(up, s.rot); p.set(s.x, s.y + 0.075 + (1 - Math.min(1, v)) * -0.12, s.z + z0); sc.set(v > 0.001 ? 1 : 0.0001, Math.max(0.0001, v), v > 0.001 ? 1 : 0.0001);
    m4.compose(p, q, sc);
    meshes[0].setMatrixAt(i, m4); meshes[1].setMatrixAt(i, m4);
    col(i, C_TMP); meshes[0].setColorAt(i, C_TMP); C_TMP.multiplyScalar(0.7); meshes[1].setColorAt(i, C_TMP);
  });
  meshes.forEach((m) => { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; m.castShadow = true; m.receiveShadow = true; });
  return <>{meshes.map((m, k) => <primitive key={k} object={m} />)}</>;
};
const Chamber: React.FC<{ rows: number; r0: number; dr: number; z0: number; accent: string; t: number; id: string; wall: number }> = ({ rows, r0, dr, z0, accent, t, id, wall }) => {
  const tiers = useMemo(() => Array.from({ length: rows }, (_, k) => tierGeo(r0 + k * dr - dr / 2, r0 + k * dr + dr / 2, 0.075 * k + 0.075)), [rows, r0, dr]);
  const tierMat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#16224a", roughness: 0.85, metalness: 0.05 }), []);
  const rOut = r0 + rows * dr;
  const strips = 22;
  return (
    <group position={[0, 0, z0]}>
      <group scale={[1, 1, EZ]}>{tiers.map((g, k) => <mesh key={k} geometry={g} material={tierMat} receiveShadow castShadow />)}</group>
      {[0, Math.floor(rows / 2), rows].map((k) => <Lines key={k} id={`${id}arc${k}`} rings={[arcRing(r0 + k * dr - dr / 2)]} y={0.075 * k + 0.08} layers={[[accent, 8, 0.25, true], ["#e8fff2", 1.6, 0.8, false]]} />)}
      <mesh position={[0, 1.6 * wall, 0]} scale={[1, 1, EZ]}>
        <cylinderGeometry args={[rOut + 0.45, rOut + 0.45, 3.2 * wall, 64, 1, true, Math.PI - SPAN / 2, SPAN]} />
        <meshStandardMaterial color="#0a1230" roughness={0.7} side={THREE.BackSide} />
      </mesh>
      {Array.from({ length: strips }, (_, k) => { const a = -SPAN / 2 + ((k + 0.5) / strips) * SPAN; const r = rOut + 0.4; if (Math.abs(a) > 1.75) return null; return (
        <mesh key={k} position={[Math.sin(a) * r, 1.55 * wall, -Math.cos(a) * r * EZ]} rotation={[0, a, 0]}>
          <boxGeometry args={[0.05, 2.6 * wall, 0.02]} />
          <meshBasicMaterial color={accent} transparent opacity={0.55 + 0.35 * Math.sin(t * 2 + k)} />
        </mesh>); })}
      <group position={[0, 0, r0 * 0.75]}>
        <mesh position={[0, 0.14, 0]} castShadow receiveShadow><boxGeometry args={[1.3, 0.28, 0.42]} /><meshStandardMaterial color="#6b3f1f" roughness={0.6} /></mesh>
        <mesh position={[0, 0.285, 0]}><boxGeometry args={[1.34, 0.02, 0.46]} /><meshStandardMaterial color="#d6a434" metalness={0.7} roughness={0.3} /></mesh>
        <mesh position={[0, 0.45, 0.32]} castShadow><boxGeometry args={[0.34, 0.6, 0.12]} /><meshStandardMaterial color={accent} roughness={0.5} /></mesh>
        <sprite position={[0, 0.9, 0.4]} scale={[1.6, 1.6, 1]}><spriteMaterial map={glowDot()} color="#ffd98a" transparent opacity={0.55} blending={THREE.AdditiveBlending} depthWrite={false} /></sprite>
      </group>
    </group>
  );
};
const Hall: React.FC<{ t: number }> = ({ t }) => {
  const showRS = t >= T.cut6;
  const floor = useMemo(() => new THREE.MeshStandardMaterial({ map: floorTex(), roughness: 0.9 }), []);
  const lsVis = (i: number) => (t >= T.cut2 ? 1 : back(seg(t, seatTime(i), seatTime(i) + 0.3)));
  const lsCol = (i: number, c: THREE.Color) => {
    c.copy(C_LS);
    if (i >= 543 && t < T.cut2) c.lerp(C_NEW, 1 - seg(t, seatTime(i) + 0.2, seatTime(i) + 1.3));
    if (t >= T.cut2 && t < T.cut3) c.lerp(C_NEW, 0.7 * Math.exp(-Math.max(0, t - T.passed - hash(i) * 0.3) * 4) * (t > T.passed ? 1 : 0));
    if (t >= T.cut4 && WOMEN.has(i)) c.lerp(C_W, seg(t, T.women - 0.3 + hash(i + 7) * 0.9, T.women + hash(i + 7) * 0.9));
  };
  const rsVis = (i: number) => back(seg(t, T.rs + (i / 245) * 0.6, T.rs + (i / 245) * 0.6 + 0.3));
  const rsCol = (_: number, c: THREE.Color) => { c.copy(C_RS); };
  return (
    <>
      <mesh material={floor} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.001, showRS ? -5 : -0.5]} receiveShadow><circleGeometry args={[showRS ? 16 : 9, 96]} /></mesh>
      <Chamber id="ls" rows={LS_ROWS} r0={1.5} dr={0.19} z0={0} accent="#22d47a" t={t} wall={1} />
      <Seats seats={LS} t={t} z0={0} kind="ls" vis={lsVis} col={lsCol} />
      {showRS ? <>
        <Chamber id="rs" rows={RS_ROWS} r0={1.0} dr={0.18} z0={RS_Z} accent="#ff3b55" t={t} wall={0.75} />
        <Seats seats={RSS} t={t} z0={RS_Z} kind="rs" vis={rsVis} col={rsCol} />
      </> : null}
    </>
  );
};

// ---------------------------------------------------------------- host character (intro)
const mixPose = (a: HPose, b: HPose, k: number): HPose => {
  const o: HPose = { ...a };
  (Object.keys(a) as (keyof HPose)[]).forEach((key) => {
    const va = a[key], vb = b[key];
    if (typeof va === "number" && typeof vb === "number") (o as Record<string, unknown>)[key] = lerp(va, vb, k);
    else if (Array.isArray(va) && Array.isArray(vb)) (o as Record<string, unknown>)[key] = [lerp(va[0], vb[0], k), lerp(va[1], vb[1], k)];
  });
  o.handR = k > 0.5 ? b.handR : a.handR; o.handL = k > 0.5 ? b.handL : a.handL;
  return o;
};
const Person: React.FC<{ id: string; pos: V3; s: number; rise: number; t: number; tProud: number }> = ({ id, pos, s, rise, t, tProud }) => {
  const c = CHARS.find((x) => x.id === id)!;
  let p = mixPose(poseOf(id, "calm"), poseOf(id, "proud"), eio(seg(t, tProud, tProud + 0.35)));
  p = { ...p, headYaw: p.headYaw + Math.sin(t * 1.3 + pos[0]) * 0.08, headPitch: p.headPitch + Math.sin(t * 2.1) * 0.03, spine: p.spine + Math.sin(t * 2.4) * 0.015 };
  if ((t * 1.7 + pos[0]) % 3.1 < 0.12) p.eyes = 0.05;
  const y = pos[1] - 0.78 * s - (1 - rise) * 1.15 * s;
  return (
    <group position={[pos[0], y, pos[2]]} scale={[s, s, s]}>
      <Human look={c.look} p={p} />
      {c.hat === "board" ? <Board /> : null}
    </group>
  );
};

// ---------------------------------------------------------------- scene
const Scene: React.FC<{ t: number; cam: Cam; mode: "hall" | "map" }> = ({ t, cam, mode }) => {
  const { camera, scene, gl } = useThree();
  gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap; gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.05;
  const pc = camera as THREE.PerspectiveCamera;
  pc.position.set(...camPos(cam)); pc.fov = FOV; pc.near = cam.d * 0.02; pc.far = cam.d * 6; pc.up.set(0, 1, 0); pc.lookAt(...cam.T); pc.updateProjectionMatrix();
  scene.background = new THREE.Color(mode === "hall" ? "#03050d" : "#02040f");
  scene.fog = new THREE.Fog(mode === "hall" ? "#03050d" : "#030616", cam.d * 1.6, cam.d * 4.2);

  const sun = useMemo(() => { const l = new THREE.DirectionalLight("#fff1dc", 2.6); l.castShadow = true; l.shadow.mapSize.set(4096, 4096); l.shadow.bias = -0.0004; l.shadow.normalBias = 0.02; l.shadow.radius = 4; return l; }, []);
  const span = Math.min(cam.d * 0.55, 14);
  sun.position.set(cam.T[0] + span * 0.9, span * 2.2, cam.T[2] + span * 1.3);
  sun.target.position.set(cam.T[0], 0, cam.T[2] - cam.d * 0.1);
  const sc = sun.shadow.camera as THREE.OrthographicCamera;
  sc.left = -span * 1.3; sc.right = span * 1.3; sc.top = span * 1.3; sc.bottom = -span * 1.3; sc.near = 0.01; sc.far = span * 6; sc.updateProjectionMatrix();
  sun.intensity = mode === "hall" ? 1.6 : 2.6;

  const els: React.ReactNode[] = [];
  if (mode === "map") {
    const ti = turnAt(t);
    const cur = ti >= 0 ? TURNS[ti] : null;
    const hiOf = (n: string) => {
      if (!cur) return 0;
      if (n === cur.n) return seg(t, cur.t - 0.1, cur.t + 0.3);
      if (n === cur.with && cur.tWith !== undefined) return seg(t, cur.tWith - 0.1, cur.tWith + 0.3);
      return 0;
    };
    // all state borders (amber wave while "14 state assemblies" is said)
    els.push(<Lines key="allst" id="allst" rings={NAMES.flatMap((n) => geo.states[n].poly.map((p) => p[0]))} y={0.005} layers={[["#7fc4ff", 1.4, 0.32, false]]} />);
    if (t > T.k14 - 0.2 && t < T.src) NAMES.forEach((n) => {
      const xr = (stInfo(n).cx - indiaBox.x0) / (indiaBox.x1 - indiaBox.x0);
      const o = seg(t, T.k14 + xr * 1.6, T.k14 + xr * 1.6 + 0.3) * (1 - seg(t, T.src - 0.5, T.src)) * (0.65 + 0.35 * Math.sin(t * 6 + xr * 8));
      if (o > 0.01) els.push(<Lines key={"am" + n} id={"am_" + n} rings={geo.states[n].poly.map((p) => p[0])} y={0.006} layers={[[AMBER, 9, 0.3, true], ["#fff0c8", 2, 0.9, false]]} o={o} />);
    });
    if (t >= T.rise) NAMES.forEach((n) => els.push(<Tower key={"tw" + n} n={n} t={t} hi={hiOf(n)} />));
    if (cur) [cur.n, ...(cur.with && cur.tWith !== undefined && t > cur.tWith - 0.1 ? [cur.with] : [])].forEach((n) => {
      const o = hiOf(n);
      els.push(<Fill key={"hf" + n} id={"st_" + n} polys={geo.states[n].poly} color="#0b6cff" o={0.18 * o} />);
      els.push(<Lines key={"hb" + n} id={"hb_" + n} rings={geo.states[n].poly.map((p) => p[0])} y={0.006} layers={NEON_CYAN} o={o} />);
    });
    // freeze tint
    const fz = seg(t, T.freeze, T.freeze + 0.35) * (1 - seg(t, T.formula, T.formula + 0.5));
    MAT.old.color.copy(BASE.old).lerp(BASE.ice, fz * 0.85); MAT.add.color.copy(BASE.add).lerp(BASE.ice, fz * 0.85);
    const dim = 1 - 0.45 * turnOn(t);
    MAT.old.color.multiplyScalar(dim); MAT.add.color.multiplyScalar(dim);
    MAT.old.emissiveIntensity = (0.25 + fz * 0.4) * dim; MAT.add.emissiveIntensity = (0.45 - fz * 0.2) * dim;
    // host in the intro shot
    if (t >= T.cut1 && t < T.cut2) {
      const s = 0.16 * WIDE.d * 0.92 * 0.9;
      els.push(<Person key="host" id="host" pos={[WIDE.T[0], 0, WIDE.T[2] - 0.6]} s={s} rise={back(seg(t, T.host, T.host + 0.6)) * (1 - eio(seg(t, T.cut2 - 0.45, T.cut2)))} t={t} tProud={T.host + 0.4} />);
    }
    // hi-res ground patch of the state under the camera
    const pn = cur ? (cur.with && cur.tWith !== undefined && t > cur.tWith ? cur.with : cur.n) : null;
    if (pn && TEX[pn]) {
      const o = clamp((WIDE.d * 0.55 - cam.d) / (WIDE.d * 0.25));
      if (o > 0.01) els.push(<Ground key={"p" + pn} id={pn} layer={1} o={o} />);
    }
  }

  return (
    <>
      <hemisphereLight args={["#cfe0ff", "#1a1408", mode === "hall" ? 0.7 : 0.9]} />
      <ambientLight intensity={0.25} />
      <primitive object={sun} />
      <primitive object={sun.target} />
      <directionalLight position={[cam.T[0] - 4, 3, cam.T[2] - 6]} intensity={1.2} color="#7fb4ff" />
      {mode === "map" ? <><Ground id="base" /><IndiaBorder />{els}</> : <>
        <pointLight position={[0, 3.2, -1]} intensity={18} distance={14} decay={1.4} color="#fff2d8" />
        <Hall t={t} />
      </>}
    </>
  );
};

// ---------------------------------------------------------------- fonts
const useFonts = () => {
  const [h] = React.useState(() => delayRender("fonts"));
  React.useEffect(() => {
    const fs = [new FontFace("Anton", `url(${staticFile("Anton-Regular.ttf")})`), new FontFace("PoppinsB", `url(${staticFile("Poppins-Black.ttf")})`), new FontFace("PoppinsS", `url(${staticFile("Poppins-Bold.ttf")})`)];
    Promise.all(fs.map((f) => f.load())).then((l) => { l.forEach((f) => document.fonts.add(f)); continueRender(h); });
  }, [h]);
};

// ---------------------------------------------------------------- main
const CUTS = [T.cut1, T.cut2, T.cut3, T.cut4, T.cut5, T.cut6];
export const Seats3D: React.FC = () => {
  useFonts();
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const shot = shotAt(t);
  const cam = camAt(t);
  const same = shotAt(t - 1 / FPS) === shot;
  const cp = same ? camAt(t - 1 / FPS) : cam;
  const a = project(cp, cam.T);
  const speed = Math.hypot(a[0] - SW / 2, a[1] - SH / 2) + Math.abs(Math.log(cam.d / cp.d)) * 900 + Math.abs(cam.pitch - cp.pitch) * 600;
  const mblur = clamp(speed / 16, 0, 12);
  const hitT = [T.n543, T.grow + 1.0, T.passed, T.kanoon, T.plus50, T.freeze, ...TURNS.map((s) => s.tB), T.p33, T.kamNahi, T.gap, T.kam];
  const hit = Math.max(0, ...hitT.map((h) => (t >= h ? Math.exp(-(t - h) * 10) : 0)));
  const shx = Math.sin(t * 90) * 12 * hit, shy = Math.cos(t * 83) * 9 * hit;
  const cutK = Math.max(0, ...CUTS.map((c) => (t >= c ? Math.exp(-(t - c) * 9) : 0)));
  const punch = 1 + 0.08 * cutK;
  return (
    <AbsoluteFill style={{ background: "#02040f", overflow: "hidden" }}>
      <AbsoluteFill style={{ transform: `translate(${shx * RES}px, ${shy * RES}px) scale(${1.02 * punch})`, filter: mblur > 0.5 ? `blur(${mblur * RES}px)` : undefined }}>
        <ThreeCanvas width={SW * RES} height={SH * RES} shadows gl={{ antialias: true, preserveDrawingBuffer: true }} camera={{ fov: FOV, position: [0, 10, 10] }}>
          <Scene t={t} cam={cam} mode={shot.mode} />
        </ThreeCanvas>
      </AbsoluteFill>
      <div style={{ position: "absolute", left: 0, top: 0, width: SW, height: SH, transform: `scale(${RES})`, transformOrigin: "0 0" }}>
        <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 46%, rgba(0,0,0,0) 48%, rgba(0,0,12,0.62) 100%)" }} />
        <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(0,0,10,0.55) 0%, rgba(0,0,0,0) 26%, rgba(0,0,0,0) 56%, rgba(0,0,10,0.6) 100%)" }} />
        <Overlay t={t} cam={cam} mode={shot.mode} />
        <div style={{ position: "absolute", top: 1585, width: SW, textAlign: "center", fontFamily: "PoppinsS", fontSize: 30, color: "rgba(255,255,255,0.62)", textShadow: "0 2px 6px rgba(0,0,0,0.6)" }}>{HANDLE}</div>
        <Grain frame={frame} />
        <AbsoluteFill style={{ background: "#fff", opacity: 0.55 * Math.max(0, ...CUTS.map((c) => (t >= c ? Math.exp(-(t - c) * 14) : 0))) }} />
        <AbsoluteFill style={{ background: "#000", opacity: seg(t, DUR - 0.35, DUR) }} />
      </div>
    </AbsoluteFill>
  );
};
const Grain: React.FC<{ frame: number }> = ({ frame }) => (
  <AbsoluteFill style={{ opacity: 0.06, mixBlendMode: "overlay", backgroundImage: `repeating-radial-gradient(circle at ${(frame * 37) % 100}% ${(frame * 61) % 100}%, #fff 0px, #000 1px, #fff 2px)`, backgroundSize: "3px 3px" }} />
);

// ---------------------------------------------------------------- overlay pieces (1080x1920 design space)
const anton = (size: number, color = "#fff"): React.CSSProperties => ({ fontFamily: "Anton", fontSize: size, color, lineHeight: 1, letterSpacing: 1, textAlign: "center", whiteSpace: "nowrap" });
const hardShadow = "0 6px 0 rgba(0,0,0,0.55), 0 10px 30px rgba(0,0,0,0.6)";
const Center: React.FC<{ y: number; children: React.ReactNode; s?: number; o?: number; rot?: number; blur?: number }> = ({ y, children, s = 1, o = 1, rot = 0, blur = 0 }) => (
  <div style={{ position: "absolute", left: 0, width: SW, top: y, display: "flex", justifyContent: "center", transform: `translateY(-50%) scale(${s}) rotate(${rot}deg)`, opacity: o, filter: blur ? `blur(${blur}px)` : undefined }}>{children}</div>
);
const slam = (t: number, t0: number) => { const k = seg(t, t0, t0 + 0.16); return { s: lerp(2.1, 1, eout(k)) * (1 + 0.04 * seg(t, t0 + 0.16, t0 + 2)), o: k, blur: (1 - k) * 10 }; };
const Slam: React.FC<{ t: number; t0: number; y: number; out?: number; rot?: number; children: React.ReactNode }> = ({ t, t0, y, out = 0, rot = 0, children }) => {
  if (t < t0) return null; const s = slam(t, t0);
  return <Center y={y} s={s.s} o={s.o * (1 - out)} blur={s.blur} rot={rot}>{children}</Center>;
};
const Chip: React.FC<{ bg: string; fg: string; size?: number; glow?: string; children: React.ReactNode }> = ({ bg, fg, size = 52, glow, children }) => (
  <div style={{ ...anton(size, fg), background: bg, borderRadius: 14, padding: "8px 24px", boxShadow: glow ? `0 0 30px ${glow}` : "0 10px 30px rgba(0,0,0,0.5)" }}>{children}</div>
);
const card: React.CSSProperties = { background: "rgba(255,255,255,0.96)", borderRadius: 24, boxShadow: "0 14px 40px rgba(0,0,0,0.5)" };
const DocIcon: React.FC<{ c?: string }> = ({ c = "#1f5fae" }) => (
  <div style={{ width: 78, height: 96, background: c, borderRadius: 10, position: "relative", flexShrink: 0 }}>{[0, 1, 2, 3].map((i) => <div key={i} style={{ position: "absolute", left: 13, top: 17 + i * 18, width: i === 3 ? 32 : 52, height: 7, background: "#fff", borderRadius: 4 }} />)}</div>
);
const Stamp: React.FC<{ k: number; text: string; color: string; rot?: number; size?: number }> = ({ k, text, color, rot = -12, size = 62 }) => k <= 0 ? null : (
  <div style={{ ...anton(size, color), border: `7px solid ${color}`, borderRadius: 14, padding: "4px 16px", transform: `rotate(${rot}deg) scale(${lerp(2.4, 1, eout(clamp(k)))})`, opacity: clamp(k * 1.5), background: "rgba(255,255,255,0.9)" }}>{text}</div>
);
const ClockIcon: React.FC<{ c: string; a: number }> = ({ c, a }) => (
  <svg width={56} height={56} viewBox="0 0 56 56"><circle cx={28} cy={28} r={23} fill="none" stroke={c} strokeWidth={5} />
    <line x1={28} y1={28} x2={28 + 13 * Math.sin(a)} y2={28 - 13 * Math.cos(a)} stroke={c} strokeWidth={5} strokeLinecap="round" />
    <line x1={28} y1={28} x2={28 + 9 * Math.sin(a / 12)} y2={28 - 9 * Math.cos(a / 12)} stroke={c} strokeWidth={5} strokeLinecap="round" /></svg>
);
const LockIcon: React.FC<{ c: string; s?: number }> = ({ c, s = 1 }) => (
  <svg width={80 * s} height={96 * s} viewBox="0 0 80 96"><path d="M18 42 V28 a22 22 0 0 1 44 0 V42" fill="none" stroke={c} strokeWidth={9} /><rect x={6} y={40} width={68} height={52} rx={10} fill={c} /><circle cx={40} cy={64} r={7} fill="#0b1a2a" /></svg>
);
const Woman: React.FC<{ c: string; s?: number }> = ({ c, s = 1 }) => (
  <svg width={60 * s} height={96 * s} viewBox="0 0 60 96"><circle cx={30} cy={15} r={13} fill={c} /><path d="M30 30 L52 78 L8 78 Z" fill={c} /><rect x={19} y={76} width={7} height={18} fill={c} /><rect x={34} y={76} width={7} height={18} fill={c} /></svg>
);
const nameSize = (s: string) => (s.length > 14 ? 104 : s.length > 10 ? 120 : 136);
const STCOL: Record<string, string> = { "Uttar Pradesh": "#ff6b3d", Maharashtra: "#ffb21f", "West Bengal": "#3fd0ff", Bihar: "#9b7bff", "Tamil Nadu": "#ff4fa3", "Madhya Pradesh": "#38e08a", Karnataka: "#ffd23a", Gujarat: "#ff8f6a", Rajasthan: "#c58bff", "Andhra Pradesh": "#5fe3d0", Kerala: "#8be35f", Delhi: "#ff5f7a" };
const SHORT: Record<string, string> = { "Uttar Pradesh": "UP", Maharashtra: "MH", "West Bengal": "WB", Bihar: "BR", "Tamil Nadu": "TN", "Madhya Pradesh": "MP", Karnataka: "KA", Gujarat: "GJ", Rajasthan: "RJ", "Andhra Pradesh": "AP", Kerala: "KL", Delhi: "DL" };
const ShareBar: React.FC<{ label: string; total: number; get: (n: string) => number; k: number }> = ({ label, total, get, k }) => {
  const names = Object.keys(STCOL); const rest = total - names.reduce((s, n) => s + get(n), 0);
  return (
    <div style={{ width: 940, opacity: clamp(k * 2) }}>
      <div style={{ fontFamily: "PoppinsB", fontSize: 40, color: "#fff", marginBottom: 10, textShadow: hardShadow }}>{label}</div>
      <div style={{ display: "flex", height: 96, borderRadius: 18, overflow: "hidden", border: "3px solid rgba(255,255,255,0.85)", width: 940 * eout(clamp(k)) }}>
        {[...names.map((n) => [n, get(n)] as [string, number]), ["BAAKI", rest] as [string, number]].map(([n, v]) => (
          <div key={n} style={{ width: `${(v / total) * 100}%`, background: STCOL[n] ?? "#43506e", display: "flex", alignItems: "center", justifyContent: "center", ...anton(v / total > 0.06 ? 34 : 24, "#0b0b14"), borderRight: "2px solid rgba(0,0,0,0.35)", overflow: "hidden" }}>{v / total > 0.045 ? SHORT[n] ?? "BAAKI" : ""}</div>
        ))}
      </div>
    </div>
  );
};

// ---------------------------------------------------------------- overlay
const Overlay: React.FC<{ t: number; cam: Cam; mode: "hall" | "map" }> = ({ t, cam, mode }) => {
  const els: React.ReactNode[] = [];
  const add = (n: React.ReactNode) => els.push(n);
  // hook: 543 -> 824?
  if (t < T.cut1) {
    if (t >= T.lok) { const s = slam(t, T.lok); add(<Center key="lk" y={210} s={s.s} o={s.o}><Chip bg="#1fae5f" fg="#fff" glow="rgba(31,174,95,0.7)">LOK SABHA SEATS</Chip></Center>); }
    if (t >= T.n543) {
      const v = t < T.grow ? 543 : Math.round(lerp(543, 824, eout(seg(t, T.grow, T.grow + 1.0))));
      const s = slam(t, T.n543); const big = t >= T.grow;
      const pop = t >= T.grow + 1.0 ? 1 + 0.2 * Math.exp(-(t - T.grow - 1.0) * 8) : 1;
      add(<Center key="n" y={390} s={s.s * pop} o={s.o} blur={s.blur}><div style={{ ...anton(230, big ? YEL : "#fff"), WebkitTextStroke: "8px #0a0a14", paintOrder: "stroke", textShadow: hardShadow }}>{v}{t >= T.q ? "?" : ""}</div></Center>);
      if (t >= T.grow) add(<Center key="ar" y={560} o={seg(t, T.grow, T.grow + 0.2)}><div style={{ fontFamily: "PoppinsB", fontSize: 46, color: "#fff", textShadow: hardShadow }}>543 <span style={{ color: YEL }}>{"→"} 824</span></div></Center>);
    }
  }
  // intro brand
  if (t >= T.cut1 && t < T.cut2) {
    const k = back(seg(t, T.host + 0.1, T.host + 0.5));
    add(<Center key="b" y={300} s={k} o={clamp(k) * (1 - seg(t, T.cut2 - 0.3, T.cut2))}>
      <div style={{ display: "flex", alignItems: "center", gap: 18, background: "rgba(5,8,30,0.82)", border: "3px solid #3fa9ff", borderRadius: 26, padding: "20px 38px", boxShadow: "0 0 40px rgba(63,169,255,0.55)" }}>
        <span style={{ ...anton(96, YEL) }}>FACT</span><span style={{ ...anton(96) }}>BY ANSHUL</span>
      </div></Center>);
  }
  // date + bills passed
  if (t >= T.cut2 && t < T.cut3) {
    const s = slam(t, T.date + 0.05);
    add(<Center key="dt" y={330} s={s.s} o={s.o} blur={s.blur} rot={-3}>
      <div style={{ ...card, width: 300, overflow: "hidden", textAlign: "center" }}>
        <div style={{ background: "#e0262f", padding: "10px 0", ...anton(60, "#fff") }}>DEC</div>
        <div style={{ ...anton(170, "#0b1030"), paddingTop: 12 }}>3</div>
        <div style={{ fontFamily: "PoppinsB", fontSize: 44, color: "#0b1030", paddingBottom: 12 }}>2026</div>
      </div></Center>);
    if (t >= T.parl) { const s2 = slam(t, T.parl); add(<Center key="pl" y={590} s={s2.s} o={s2.o}><Chip bg="#0b1030" fg="#fff" size={46}>PARLIAMENT NE</Chip></Center>); }
    [[T.bill1, "CONSTITUTION", "132nd Amendment Bill, 2026", 790], [T.bill2, "DELIMITATION", "(Second) Bill, 2026", 1010]].forEach(([t0, l1, l2, y]) => {
      const tt = t0 as number; if (t < tt) return;
      const k = eout(seg(t, tt, tt + 0.35));
      add(<div key={"bl" + y} style={{ position: "absolute", left: 110 + (1 - k) * 900, top: (y as number) - 75, opacity: k }}>
        <div style={{ ...card, width: 860, padding: "24px 30px", display: "flex", alignItems: "center", gap: 24, position: "relative" }}>
          <DocIcon />
          <div><div style={{ fontFamily: "PoppinsB", fontSize: 50, color: "#0b1030", lineHeight: 1.05 }}>{l1}</div><div style={{ fontFamily: "PoppinsS", fontSize: 34, color: "#3a4060" }}>{l2}</div></div>
          <div style={{ position: "absolute", right: -16, top: -44 }}><Stamp k={seg(t, T.passed + (tt === T.bill2 ? 0.15 : 0), T.passed + 0.2 + (tt === T.bill2 ? 0.15 : 0))} text={"PASSED ✓"} color="#16a34a" size={50} /></div>
        </div></div>);
    });
  }
  // not a law yet: 14 states + President
  if (t >= T.cut3 && t < T.src) {
    const out = seg(t, T.src - 0.3, T.src);
    add(<Slam key="ab" t={t} t0={T.abhi + 0.05} y={250} out={out}><div style={{ ...anton(110), textShadow: hardShadow }}>ABHI KANOON</div></Slam>);
    add(<Slam key="nb" t={t} t0={T.kanoon + 0.3} y={380} out={out} rot={-3}><div style={{ ...anton(130, RED), WebkitTextStroke: "5px #fff", paintOrder: "stroke", textShadow: hardShadow }}>NAHI BANA</div></Slam>);
    if (t >= T.k14) {
      const k = eout(seg(t, T.k14, T.k14 + 0.3));
      add(<div key="k14" style={{ position: "absolute", left: 0, width: SW, top: 820, opacity: k * (1 - out), display: "flex", flexDirection: "column", alignItems: "center", gap: 18 }}>
        <div style={{ fontFamily: "PoppinsB", fontSize: 44, color: "#fff", textShadow: hardShadow }}>KAM SE KAM <span style={{ color: AMBER, fontSize: 64 }}>14</span> STATE ASSEMBLIES</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 104px)", gap: 14 }}>
          {Array.from({ length: 14 }, (_, i) => { const kk = back(seg(t, T.k14 + 0.4 + i * 0.09, T.k14 + 0.65 + i * 0.09)); return (
            <div key={i} style={{ width: 104, height: 104, borderRadius: 18, border: `5px solid ${AMBER}`, background: "rgba(40,22,0,0.75)", display: "flex", alignItems: "center", justifyContent: "center", transform: `scale(${kk})`, boxShadow: `0 0 ${14 + 10 * Math.sin(t * 5 + i)}px rgba(255,176,32,0.6)` }}><ClockIcon c={AMBER} a={t * 4 + i} /></div>); })}
        </div>
        {t >= T.approval ? <div style={{ ...anton(64, AMBER), opacity: seg(t, T.approval, T.approval + 0.2), textShadow: hardShadow }}>APPROVAL BAAKI</div> : null}
      </div>);
    }
    if (t >= T.pres) {
      const k = eout(seg(t, T.pres, T.pres + 0.35));
      add(<div key="pr" style={{ position: "absolute", left: 120, top: 1240 + (1 - k) * 80, opacity: k * (1 - out) }}>
        <div style={{ ...card, width: 840, padding: "22px 30px", display: "flex", alignItems: "center", gap: 26, position: "relative" }}>
          <svg width={86} height={86} viewBox="0 0 86 86"><rect x={8} y={60} width={70} height={6} rx={3} fill="#0b1030" /><path d="M58 8 L74 24 L34 64 L16 70 L22 52 Z" fill="#1f5fae" /><path d="M22 52 L34 64 L16 70 Z" fill="#ffc531" /></svg>
          <div><div style={{ fontFamily: "PoppinsB", fontSize: 48, color: "#0b1030", lineHeight: 1.05 }}>PRESIDENT KI SIGN</div>
            <div style={{ width: 380, borderBottom: "4px dashed #8a90a8", height: 26 }} /></div>
          <div style={{ position: "absolute", right: 26, top: 28 }}><Stamp k={seg(t, T.baaki, T.baaki + 0.2)} text="BAAKI" color="#e08a00" size={56} /></div>
        </div></div>);
    }
  }
  // proposal: source, +50%, share freeze till 2051
  if (t >= T.src && t < TURNS[0].t - 0.2) {
    if (t < T.har - 0.1) {
      const k = back(seg(t, T.src, T.src + 0.4));
      add(<Center key="src" y={300} s={k} o={clamp(k) * (1 - seg(t, T.har - 0.4, T.har - 0.1))}>
        <div style={{ ...card, padding: "22px 34px", display: "flex", alignItems: "center", gap: 24 }}>
          <DocIcon />
          <div><div style={{ fontFamily: "PoppinsB", fontSize: 44, color: "#0b1030", lineHeight: 1.08 }}>SOURCE: PRS INDIA</div><div style={{ fontFamily: "PoppinsB", fontSize: 44, color: "#0b1030", lineHeight: 1.08 }}>+ GETNYAY</div><div style={{ fontFamily: "PoppinsS", fontSize: 30, color: "#3a4060" }}>Projections</div></div>
        </div></Center>);
    } else if (t < T.share - 0.1) {
      const out = seg(t, T.share - 0.4, T.share - 0.1);
      add(<Slam key="hs" t={t} t0={T.har} y={250} out={out}><div style={{ ...anton(84), textShadow: hardShadow }}>HAR STATE KI SEATS</div></Slam>);
      add(<Slam key="p50" t={t} t0={T.plus50} y={430} out={out} rot={-3}><div style={{ ...anton(250, GOLD), WebkitTextStroke: "8px #2a1600", paintOrder: "stroke", textShadow: "0 0 40px rgba(255,190,40,0.6), 0 10px 30px rgba(0,0,0,0.7)" }}>+50%</div></Slam>);
    } else {
      add(<Slam key="sw" t={t} t0={T.share} y={240}><div style={{ ...anton(90, CYAN), textShadow: `0 0 30px rgba(60,190,255,0.7), ${hardShadow}` }}>STATE-WISE SHARE</div></Slam>);
      if (t >= T.y2051) {
        const s = slam(t, T.y2051);
        add(<Center key="fz" y={410} s={s.s} o={s.o} blur={s.blur}>
          <div style={{ display: "flex", alignItems: "center", gap: 22, background: "rgba(10,30,50,0.8)", border: `4px solid ${ICE}`, borderRadius: 24, padding: "14px 30px", boxShadow: "0 0 40px rgba(190,240,255,0.5)" }}>
            <LockIcon c={ICE} /><div style={{ ...anton(110, ICE) }}>2051 TAK FREEZE</div>
          </div></Center>);
      }
      if (t >= T.formula) add(<Center key="fm" y={600} o={seg(t, T.formula, T.formula + 0.3)}><Chip bg={GOLD} fg="#1a0f00" size={50}>FORMULA: HAR STATE +50%</Chip></Center>);
    }
    const fz = seg(t, T.freeze, T.freeze + 0.35) * (1 - seg(t, T.formula + 0.3, T.formula + 0.9));
    if (fz > 0) {
      add(<AbsoluteFill key="frost" style={{ background: "radial-gradient(ellipse at 50% 50%, rgba(190,240,255,0) 52%, rgba(200,245,255,0.55) 100%)", opacity: fz }} />);
      for (let k = 0; k < 26; k++) { const u = ((t - T.freeze) * 0.25 + hash(k)) % 1; add(<div key={"sn" + k} style={{ position: "absolute", left: hash(k + 3) * SW, top: u * SH, width: 10 + 10 * hash(k + 9), height: 10 + 10 * hash(k + 9), borderRadius: "50%", background: "#fff", opacity: 0.8 * fz, boxShadow: "0 0 10px #bff4ff" }} />); }
    }
  }
  // state turns
  const ti = turnAt(t);
  if (mode === "map" && t >= TURNS[0].t - 0.3 && t < T.cut4) add(<Center key="fchip" y={180} o={seg(t, TURNS[0].t - 0.3, TURNS[0].t)}><Chip bg={GOLD} fg="#1a0f00" size={44}>NAYA FORMULA: +50%</Chip></Center>);
  if (ti >= 0) {
    const s = TURNS[ti]; const end = turnEnd(ti);
    const out = seg(t, end - 0.45, end - 0.3);
    const pair = s.with && s.tWith !== undefined && t >= s.tWith;
    const ns = slam(t, s.t);
    add(<Center key="nm" y={pair ? 290 : 320} s={ns.s} o={ns.o * (1 - out)} blur={ns.blur}><div style={{ ...anton(pair ? 104 : nameSize(s.n), CYAN), textShadow: `0 0 30px rgba(60,190,255,0.7), ${hardShadow}` }}>{s.n.toUpperCase()}</div></Center>);
    if (pair && s.with && s.tWith !== undefined) { const ps = slam(t, s.tWith); add(<Center key="nm2" y={405} s={ps.s} o={ps.o * (1 - out)} blur={ps.blur}><div style={{ ...anton(96, CYAN), textShadow: `0 0 30px rgba(60,190,255,0.7), ${hardShadow}` }}>+ {s.with.toUpperCase()}</div></Center>); }
    if (s.tDono !== undefined && t >= s.tDono) add(<Slam key="dn" t={t} t0={s.tDono} y={510} out={out} rot={-3}><Chip bg="#fff" fg="#0b0b14" size={50}>DONO</Chip></Slam>);
    if (t >= s.tA) {
      const k = eout(seg(t, s.tB - 0.05, s.tB + 0.45));
      const v = Math.round(lerp(s.a, s.b, k));
      const pop = t >= s.tB + 0.45 ? 1 + 0.2 * Math.exp(-(t - s.tB - 0.45) * 8) : 1;
      const ks = back(seg(t, s.tA - 0.05, s.tA + 0.25));
      add(<div key="cnt" style={{ position: "absolute", left: 0, width: SW, top: 1095, display: "flex", justifyContent: "center", alignItems: "center", gap: 26, transform: `scale(${ks})`, opacity: 1 - out }}>
        <div style={{ ...anton(150, "#fff"), WebkitTextStroke: "8px #050a1a", paintOrder: "stroke", opacity: t >= s.tB ? 0.75 : 1, textShadow: hardShadow }}>{s.a}</div>
        {t >= s.tB - 0.05 ? <>
          <div style={{ ...anton(110, GOLD), opacity: seg(t, s.tB - 0.05, s.tB + 0.1), textShadow: hardShadow }}>{"→"}</div>
          <div style={{ ...anton(190, GOLD), WebkitTextStroke: "9px #2a1600", paintOrder: "stroke", transform: `scale(${pop})`, textShadow: "0 0 40px rgba(255,190,40,0.55), 0 10px 30px rgba(0,0,0,0.7)" }}>{v}</div>
        </> : null}
      </div>);
      add(<Center key="sl" y={1290} o={ks * (1 - out)}><div style={{ fontFamily: "PoppinsB", fontSize: 42, color: "#fff", letterSpacing: 4, textShadow: hardShadow }}>LOK SABHA SEATS</div></Center>);
      if (t >= s.tB + 0.45) add(<Slam key="pl" t={t} t0={s.tB + 0.45} y={1400} out={out}><Chip bg={GREEN} fg="#03210f" size={56} glow="rgba(56,255,122,0.6)">+{s.b - s.a} SEATS</Chip></Slam>);
    }
  }
  // tower chips in the wide views
  if (mode === "map" && (t >= T.sky - 0.2 && t < T.cut4 || t >= T.cut5)) {
    const placed: [number, number][] = [];
    const list = [...TURNS.map((s) => s.n), "Andhra Pradesh"].sort((x, y) => NEW[y] - NEW[x]);
    const o = t >= T.cut5 ? 0.85 * (1 - seg(t, T.flat - 0.4, T.flat)) * 1 : seg(t, T.sky, T.sky + 0.4);
    if (o > 0.01) list.forEach((n) => {
      const i = stInfo(n); const { hOld, hAdd } = towerState(n, t);
      const [px, py] = project(cam, [i.cx, hOld + hAdd + 0.05, i.cz]);
      if (px < 60 || px > 1020 || py < 520 || py > 1500 || placed.some(([x, y]) => Math.abs(x - px) < 92 && Math.abs(y - py) < 50)) return;
      placed.push([px, py]);
      add(<div key={"tc" + n} style={{ position: "absolute", left: px, top: py, transform: "translate(-50%,-100%)", opacity: o, ...anton(38, "#1a0f00"), background: GOLD, borderRadius: 10, padding: "3px 12px", boxShadow: "0 6px 16px rgba(0,0,0,0.5)" }}>{NEW[n]}</div>);
    });
  }
  // women 33%
  if (t >= T.cut4 && t < T.cut5) {
    add(<Slam key="sath" t={t} t0={T.cut4 + 0.05} y={210}><Chip bg="#fff" fg="#0b0b14" size={46}>824 MEIN SE</Chip></Slam>);
    add(<Slam key="33" t={t} t0={T.p33} y={400}><div style={{ ...anton(280, PINK), WebkitTextStroke: "9px #2a0016", paintOrder: "stroke", textShadow: "0 0 40px rgba(255,79,163,0.6), 0 10px 30px rgba(0,0,0,0.7)" }}>~33%</div></Slam>);
    if (t >= T.women) {
      const s = slam(t, T.women);
      add(<Center key="wm" y={590} s={s.s} o={s.o} blur={s.blur}><div style={{ display: "flex", alignItems: "center", gap: 20 }}><Woman c={PINK} s={0.8} /><div style={{ ...anton(76), textShadow: hardShadow }}>SEATS WOMEN KE LIYE</div><Woman c={PINK} s={0.8} /></div></Center>);
      add(<Slam key="rv" t={t} t0={T.women + 0.7} y={700} rot={-2}><Chip bg={PINK} fg="#fff" size={60} glow="rgba(255,79,163,0.6)">RESERVE</Chip></Slam>);
    }
  }
  // government view: share stays the same
  if (t >= T.cut5 && t < T.concern) {
    const out = seg(t, T.concern - 0.35, T.concern);
    add(<AbsoluteFill key="dim" style={{ background: "rgba(2,4,15,0.55)", opacity: seg(t, T.flat - 0.4, T.flat) * (1 - out) }} />);
    add(<Slam key="gv" t={t} t0={T.govt + 0.05} y={230} out={out}><Chip bg={GREEN} fg="#03210f" size={50} glow="rgba(56,255,122,0.5)">GOVERNMENT + SUPPORTERS</Chip></Slam>);
    add(<Slam key="fl" t={t} t0={T.flat} y={360} out={out}><div style={{ ...anton(100, GOLD), textShadow: hardShadow }}>+50% FLAT INCREASE</div></Slam>);
    if (t >= T.flat + 0.4) {
      const k1 = seg(t, T.flat + 0.4, T.flat + 1.1), k2 = seg(t, T.flat + 1.2, T.flat + 1.9);
      add(<div key="bars" style={{ position: "absolute", left: 70, top: 640, opacity: 1 - out, display: "flex", flexDirection: "column", gap: 40 }}>
        <ShareBar label="AB: 543 SEATS" total={543} get={(n) => OLD[n]} k={k1} />
        <ShareBar label="NAYA: 824 SEATS" total={824} get={(n) => NEW[n]} k={k2} />
      </div>);
    }
    if (t >= T.shareKam) add(<Slam key="sk" t={t} t0={T.shareKam} y={1150} out={out}><div style={{ ...anton(84), textShadow: hardShadow }}>KISI STATE KA SHARE</div></Slam>);
    if (t >= T.kamNahi) add(<Slam key="kn" t={t} t0={T.kamNahi} y={1280} out={out} rot={-3}><Chip bg={GREEN} fg="#03210f" size={84} glow="rgba(56,255,122,0.6)">{"KAM NAHI ✓"}</Chip></Slam>);
  }
  // concern: frozen share vs population -> gap
  if (t >= T.concern && t < T.cut6) {
    add(<AbsoluteFill key="dim2" style={{ background: "rgba(2,4,15,0.62)" }} />);
    add(<Slam key="an" t={t} t0={T.concern + 0.05} y={230}><Chip bg={RED} fg="#fff" size={46} glow="rgba(255,45,45,0.6)">ANALYSTS + OPPOSITION MPs</Chip></Slam>);
    add(<Slam key="cn" t={t} t0={T.concernW} y={370} rot={-2}><div style={{ ...anton(130, "#ff4040"), WebkitTextStroke: "5px #fff", paintOrder: "stroke", textShadow: hardShadow }}>{"⚠ CONCERN"}</div></Slam>);
    if (t >= T.f2051 - 0.3) {
      const X0 = 140, X1 = 940, Y0 = 1180, YF = 1000;
      const kL = eout(seg(t, T.f2051, T.f2051 + 1.2)), kP = eio(seg(t, T.popu - 0.1, T.popu + 1.3)), kG = seg(t, T.gap, T.gap + 0.3);
      const pts = Array.from({ length: 41 }, (_, i) => i / 40).filter((u) => u <= kP).map((u) => `${lerp(X0, X1, u)},${YF - 300 * Math.pow(u, 1.25)}`).join(" ");
      add(<svg key="ch" width={SW} height={SH} style={{ position: "absolute", left: 0, top: 0, opacity: seg(t, T.f2051 - 0.3, T.f2051) }}>
        <rect x={90} y={620} width={900} height={640} rx={28} fill="rgba(5,10,30,0.82)" stroke="rgba(120,170,255,0.5)" strokeWidth={3} />
        <line x1={X0} y1={Y0} x2={X1 + 10} y2={Y0} stroke="#8aa0c8" strokeWidth={4} />
        <text x={X0} y={Y0 + 52} fill="#fff" fontFamily="PoppinsB" fontSize={36}>2026</text>
        <text x={X1 - 90} y={Y0 + 52} fill={ICE} fontFamily="PoppinsB" fontSize={36}>2051</text>
        <line x1={X0} y1={YF} x2={lerp(X0, X1, kL)} y2={YF} stroke={CYAN} strokeWidth={12} strokeLinecap="round" />
        <text x={X0 + 10} y={YF + 50} fill={CYAN} fontFamily="PoppinsB" fontSize={34} opacity={kL}>SEAT SHARE (FREEZE)</text>
        {kP > 0 ? <polyline points={pts} fill="none" stroke="#ff9a1a" strokeWidth={12} strokeLinecap="round" strokeLinejoin="round" /> : null}
        {kP > 0.5 ? <text x={X0 + 260} y={YF - 260} fill="#ff9a1a" fontFamily="PoppinsB" fontSize={36} opacity={seg(kP, 0.5, 0.7)}>POPULATION</text> : null}
        {kG > 0 ? <g opacity={kG}>
          <line x1={X1 + 18} y1={YF - 300} x2={X1 + 18} y2={YF} stroke={RED} strokeWidth={8} strokeDasharray="14 10" />
          <line x1={X1 + 4} y1={YF - 300} x2={X1 + 32} y2={YF - 300} stroke={RED} strokeWidth={8} /><line x1={X1 + 4} y1={YF} x2={X1 + 32} y2={YF} stroke={RED} strokeWidth={8} />
        </g> : null}
      </svg>);
      if (kL > 0.95) add(<div key="lk" style={{ position: "absolute", left: 905, top: 925, transform: `scale(${back(seg(t, T.f2051 + 1.1, T.f2051 + 1.4))})` }}><LockIcon c={ICE} s={0.62} /></div>);
      if (kG > 0) add(<div key="gp" style={{ position: "absolute", left: 590, top: 760, transform: `scale(${back(seg(t, T.gap, T.gap + 0.3)) * (1 + 0.05 * Math.sin(t * 9))}) rotate(-4deg)`, ...anton(96, "#fff"), background: RED, borderRadius: 16, padding: "6px 22px", boxShadow: "0 0 34px rgba(255,45,45,0.7)" }}>GAP</div>);
      if (kG > 0) add(<Center key="rg" y={1340} o={kG}><div style={{ fontFamily: "PoppinsB", fontSize: 44, color: "#fff", textShadow: hardShadow }}>REPRESENTATION KA GAP</div></Center>);
    }
  }
  // Rajya Sabha: relative balance
  if (t >= T.cut6) {
    const fin = seg(t, T.end, T.end + 0.4);
    if (t >= T.rs) {
      const [lx, ly] = project(cam, [0, 0.4, 2.6]); const [rx, ry] = project(cam, [0, 0.3, RS_Z + 1.9]);
      const o = seg(t, T.rs, T.rs + 0.3) * (1 - fin);
      add(<div key="lsl" style={{ position: "absolute", left: lx, top: ly + 30, transform: "translate(-50%,0)", opacity: o }}><Chip bg="#1fae5f" fg="#fff" size={48}>LOK SABHA</Chip></div>);
      add(<div key="rsl" style={{ position: "absolute", left: rx, top: ry - 10, transform: "translate(-50%,0)", opacity: o * (1 - seg(t, T.balance - 0.3, T.balance)) }}><Chip bg="#d22a44" fg="#fff" size={44}>RAJYA SABHA</Chip></div>);
    }
    if (t >= T.balance - 0.2) {
      const ang = -13 * eio(seg(t, T.balance, T.balance + 0.8)) + Math.sin(t * 3) * 0.8;
      const k = back(seg(t, T.balance - 0.2, T.balance + 0.15));
      add(<div key="bal" style={{ position: "absolute", left: 140, top: 230, width: 800, height: 380, transform: `scale(${k})`, opacity: 1 - fin }}>
        <svg width={800} height={380} viewBox="0 0 800 380" style={{ overflow: "visible" }}>
          <path d="M400 330 L340 370 L460 370 Z" fill="#d6a434" /><rect x={392} y={70} width={16} height={270} fill="#d6a434" />
          <g transform={`rotate(${ang} 400 80)`}>
            <rect x={90} y={72} width={620} height={16} rx={8} fill="#ffd25a" />
            <g transform={`rotate(${-ang} 110 80)`}><line x1={110} y1={80} x2={60} y2={200} stroke="#ffd25a" strokeWidth={4} /><line x1={110} y1={80} x2={160} y2={200} stroke="#ffd25a" strokeWidth={4} /><path d="M40 200 Q110 250 180 200 Z" fill="#1fae5f" stroke="#fff" strokeWidth={4} /><text x={110} y={245} textAnchor="middle" fill="#fff" fontFamily="Anton" fontSize={34}>LOK SABHA</text></g>
            <g transform={`rotate(${-ang} 690 80)`}><line x1={690} y1={80} x2={640} y2={200} stroke="#ffd25a" strokeWidth={4} /><line x1={690} y1={80} x2={740} y2={200} stroke="#ffd25a" strokeWidth={4} /><path d="M620 200 Q690 250 760 200 Z" fill="#d22a44" stroke="#fff" strokeWidth={4} /><text x={690} y={245} textAnchor="middle" fill="#fff" fontFamily="Anton" fontSize={34}>RAJYA SABHA</text></g>
          </g>
        </svg></div>);
      add(<Slam key="rb" t={t} t0={T.balance} y={690} out={fin}><div style={{ ...anton(76), textShadow: hardShadow }}>RELATIVE BALANCE</div></Slam>);
      add(<Slam key="km" t={t} t0={T.kam} y={800} out={fin} rot={-3}><Chip bg={RED} fg="#fff" size={70} glow="rgba(255,45,45,0.6)">{"KAM? ↓"}</Chip></Slam>);
    }
    if (t >= T.end) {
      const k = back(seg(t, T.end + 0.1, T.end + 0.5));
      add(<Center key="end" y={880} s={k} o={clamp(k)}>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 18, background: "rgba(5,8,30,0.88)", border: "3px solid #3fa9ff", borderRadius: 26, padding: "20px 38px", boxShadow: "0 0 40px rgba(63,169,255,0.55)" }}>
            <span style={{ ...anton(96, YEL) }}>FACT</span><span style={{ ...anton(96) }}>BY ANSHUL</span>
          </div>
          <div style={{ fontFamily: "PoppinsB", fontSize: 44, color: "#fff", textShadow: hardShadow }}>@anshul_rathaur47</div>
        </div></Center>);
    }
  }
  return <>{els}</>;
};
