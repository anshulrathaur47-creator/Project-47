// 2K 3D state-ranking engine (three.js) for "Top 10 MLAs with the lowest assets": NASA satellite + terrain-relief
// ground, India tinted navy with a neon border. For every rank the camera dives India -> state (cyan neon
// outline + district grid) -> closer on the state (glossy red slab with a neon outline, beacon and ring waves),
// with the MLA name, party (text only) and a rupee count-up with an assets meter. Driven by public/plan.json, public/geo.json, public/tex.json
// (tools/prep_map.py, tools/prep_districts.py, tools/prep_tex.py).
import React, { useMemo } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import { AbsoluteFill, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import { LineSegments2 } from "three/examples/jsm/lines/LineSegments2.js";
import { LineSegmentsGeometry } from "three/examples/jsm/lines/LineSegmentsGeometry.js";
import geoRaw from "../public/geo.json";
import planRaw from "../public/plan.json";
import texRaw from "../public/tex.json";
import { CHARS, Board, poseOf } from "./Busts";
import { HPose, Human } from "./Real";

type Pt = [number, number];
type Reg = { bbox: [number, number, number, number]; c: Pt; poly: Pt[][][] };
const geo = geoRaw as unknown as { W: number; H: number; states: Record<string, Reg>; districts: Record<string, Reg & { state: string }>; grid: Record<string, Pt[][]>; indiaRings: Pt[][] };
type Tex = { x0: number; y0: number; x1: number; y1: number; w: number; h: number; src: string };
const TEX = texRaw as unknown as Record<string, Tex>;
type Rank = { n: number; name: string; party: string; state: string; tCard: number; tState: number; tName: number; tNum: number; tLock: number; value: number; dec: number; tag?: string; tTag?: number; winner?: boolean };
const plan = planRaw as unknown as {
  duration: number; handle: string; unit: string; label: string;
  hook: { state: string; tQ: number; q: string[]; tX: number; x: string };
  intro: { host: string; tHost: number; brand: string[]; tSource: number; source: string[]; tTitle: number; title: string[]; tEnd: number };
  ranks: Rank[];
  outro: { t: number; tEnd: number };
};

const FPS = 30;
export const DURATION3D = Math.round(plan.duration * FPS);
export const RES = 4 / 3; // 1 = 1080x1920, 4/3 = 2K (1440x2560)
const SW = 1080, SH = 1920; // design space for 2D overlays
const U = 0.01; // scene units per world px
const FOV = 30;
const RED = "#ff2d2d", CYAN = "#5fd8ff", YEL = "#ffd23a";

// ---------------------------------------------------------------- helpers
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const eio = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const eout = (k: number) => 1 - Math.pow(1 - k, 3);
const back = (k: number) => { const c1 = 1.9, c3 = c1 + 1; return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2); };
type V3 = [number, number, number];
const S = (p: Pt): [number, number] => [p[0] * U, p[1] * U]; // world px -> scene x,z

// region facts (state or district)
const info = (r: Reg, hk: number, lo: number, hi: number) => {
  const [x0, y0, x1, y1] = r.bbox;
  const bw = (x1 - x0) * U, bh = (y1 - y0) * U, size = Math.max(bw, bh);
  const [cx, cz] = S(r.c);
  return { r, bw, bh, size, cx, cz, h: clamp(size * hk, lo, hi) };
};
const stInfo = (n: string) => info(geo.states[n], 0.09, 0.025, 0.28);

// ---------------------------------------------------------------- camera (target, distance, pitch from vertical, yaw)
type Cam = { T: V3; d: number; pitch: number; yaw: number };
const indiaBox = (() => {
  const xs = geo.indiaRings.flat().map((p) => p[0] * U), zs = geo.indiaRings.flat().map((p) => p[1] * U);
  return { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) };
})();
const WIDE: Cam = { T: [(indiaBox.x0 + indiaBox.x1) / 2, 0, (indiaBox.z0 + indiaBox.z1) / 2 + 0.6], d: 44, pitch: 0.3, yaw: 0 };
const charScale = (d: number) => 0.16 * d;
const stateCam = (n: string): Cam => { const i = stInfo(n); const d = Math.max(i.bw / 0.2, i.bh / 0.3, 2.5); return { T: [i.cx, 0, i.cz + 0.05 * d], d, pitch: 0.82, yaw: -0.07 }; };
const distCam = (n: string): Cam => { const i = stInfo(n); const d = Math.max(i.bw / 0.26, i.bh / 0.36, 2.0); return { T: [i.cx, i.h * 0.5, i.cz + 0.08 * d], d, pitch: 0.9, yaw: -0.05 }; };
const mv = (c: Cam, dk: number, yaw?: number, pitch?: number): Cam => ({ ...c, d: c.d * dk, yaw: yaw ?? c.yaw, pitch: pitch ?? c.pitch });

type Key = [number, Cam];
const KEYS: Key[] = (() => {
  const I = plan.intro;
  const k: Key[] = [[0, mv(WIDE, 1.06)], [plan.hook.tX, mv(WIDE, 1.0)], [I.tHost - 0.1, mv(WIDE, 0.98)],
    [I.tHost + 0.6, mv(WIDE, 0.92, 0, 0.62)], [I.tTitle - 0.1, mv(WIDE, 0.86, 0.05, 0.66)], [I.tTitle + 0.5, mv(WIDE, 1.0, 0, 0.34)], [plan.ranks[0].tCard - 0.05, mv(WIDE, 0.97, 0, 0.34)]];
  let prev = mv(WIDE, 0.97, 0, 0.34);
  plan.ranks.forEach((r, idx) => {
    const sc = stateCam(r.state), dc = distCam(r.state);
    const next = plan.ranks[idx + 1];
    const end = mv(dc, 0.86, 0.1, 0.84);
    k.push([r.tCard - 0.04, prev]);
    k.push([r.tCard + 0.34, mv(WIDE, 1.0, 0, 0.34)]);
    k.push([r.tState - 0.3, mv(WIDE, 0.95, 0, 0.36)]);
    k.push([r.tState + 0.25, mv(sc, 1.0, -0.1)]);
    k.push([r.tName - 0.05, mv(sc, 0.9, -0.03)]);
    k.push([r.tName + 0.45, mv(dc, 1.0, -0.07)]);
    k.push([(next ? next.tCard : plan.outro.t) - 0.05, end]);
    prev = end;
  });
  k.push([plan.outro.t + 0.75, mv(WIDE, 0.95, 0, 0.5)]);
  k.push([plan.outro.tEnd, mv(WIDE, 0.88, 0.06, 0.56)]);
  k.push([plan.duration + 2, mv(WIDE, 0.86, 0.07, 0.57)]);
  const out: Key[] = []; // keep the keys strictly increasing in time
  for (const key of k) if (!out.length || key[0] > out[out.length - 1][0] + 0.02) out.push(key);
  return out;
})();
const camAt = (t: number): Cam => {
  let i = 0;
  while (i < KEYS.length - 2 && KEYS[i + 1][0] <= t) i++;
  const [ta, a] = KEYS[i], [tb, b] = KEYS[i + 1];
  const far = Math.abs(Math.log(b.d / a.d)) > 0.3 || Math.hypot(b.T[0] - a.T[0], b.T[2] - a.T[2]) > 0.3 * Math.min(a.d, b.d);
  const kk = clamp((t - ta) / Math.max(0.001, tb - ta));
  const e = far ? eio(kk) : kk;
  return {
    T: [lerp(a.T[0], b.T[0], e), lerp(a.T[1], b.T[1], e), lerp(a.T[2], b.T[2], e)],
    d: Math.exp(lerp(Math.log(a.d), Math.log(b.d), e)), pitch: lerp(a.pitch, b.pitch, e), yaw: lerp(a.yaw, b.yaw, e),
  };
};
const camPos = (c: Cam): V3 => [c.T[0] + c.d * Math.sin(c.pitch) * Math.sin(c.yaw), c.T[1] + c.d * Math.cos(c.pitch), c.T[2] + c.d * Math.sin(c.pitch) * Math.cos(c.yaw)];
const projCam = new THREE.PerspectiveCamera(FOV, SW / SH, 0.01, 1000);
const project = (c: Cam, p: V3): [number, number] => {
  projCam.position.set(...camPos(c)); projCam.up.set(0, 1, 0); projCam.lookAt(...c.T); projCam.updateMatrixWorld(); projCam.updateProjectionMatrix();
  const v = new THREE.Vector3(...p).project(projCam);
  return [(v.x + 1) / 2 * SW, (1 - v.y) / 2 * SH];
};

// ---------------------------------------------------------------- phases
type Phase = { kind: "hook" } | { kind: "intro" } | { kind: "card" | "state" | "dist"; r: Rank; i: number } | { kind: "outro" };
const phaseAt = (t: number): Phase => {
  if (t < plan.intro.tHost) return { kind: "hook" };
  if (t < plan.ranks[0].tCard) return { kind: "intro" };
  if (t >= plan.outro.t) return { kind: "outro" };
  let i = plan.ranks.length - 1;
  while (i > 0 && plan.ranks[i].tCard > t) i--;
  const r = plan.ranks[i];
  return { kind: t < r.tState - 0.3 ? "card" : t < r.tName - 0.05 ? "state" : "dist", r, i };
};

// ---------------------------------------------------------------- textures (small LRU so the hi-res patches don't pile up)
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
      while (keys.length > 4) { const k = keys.shift()!; const old = texCache.get(k)!; if (old.done) { old.tex.dispose(); texCache.delete(k); } }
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
const upFade = () => canvasTex("up", 4, 256, (g) => { const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, "#000"); gr.addColorStop(0.6, "#555"); gr.addColorStop(1, "#fff"); g.fillStyle = gr; g.fillRect(0, 0, 4, 256); });
const glowDot = () => canvasTex("glow", 128, 128, (g) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.18, "rgba(255,255,255,0.7)"); gr.addColorStop(0.5, "rgba(255,255,255,0.15)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); });

const Ground: React.FC<{ id: string; layer?: number; o?: number }> = ({ id, layer = 0, o = 1 }) => {
  const T = TEX[id];
  const map = useTexture(T.src);
  const w = (T.x1 - T.x0) * U, h = (T.y1 - T.y0) * U;
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ map, roughness: 1, metalness: 0, transparent: layer > 0, alphaMap: layer > 0 ? fadeAlpha() : null, depthWrite: layer === 0 }), [map, layer]);
  mat.opacity = o;
  return (
    <mesh material={mat} rotation={[-Math.PI / 2, 0, 0]} position={[(T.x0 * U + T.x1 * U) / 2, layer * 0.0012, (T.y0 * U + T.y1 * U) / 2]} receiveShadow renderOrder={layer}>
      <planeGeometry args={[w, h]} />
    </mesh>
  );
};

// ---------------------------------------------------------------- neon lines (one LineSegments2 per outline set)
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
const Lines: React.FC<{ id: string; rings: Pt[][]; y: number; layers: [string, number, number, boolean][]; o?: number }> = ({ id, rings, y, layers, o = 1 }) => (
  <>{layers.map(([color, width, op, add], k) => {
    const l = segLine(`${id}_${k}`, rings, color, width, add);
    const m = l.material as LineMaterial; m.opacity = op * o; m.color.set(color);
    return <primitive key={k} object={l} position={[0, y, 0]} />;
  })}</>
);
const NEON_CYAN: [string, number, number, boolean][] = [["#1f9dff", 14, 0.22, true], ["#3fc4ff", 6, 0.5, true], ["#c9f3ff", 2.2, 1, false]];
const NEON_RED: [string, number, number, boolean][] = [["#ff1a1a", 16, 0.3, true], ["#ff4a3a", 7, 0.55, true], ["#fff1ee", 2.4, 1, false]];
const IndiaBorder: React.FC<{ g: number }> = ({ g }) => {
  const c = (a: string, b: string) => "#" + new THREE.Color(a).lerp(new THREE.Color(b), g).getHexString();
  return <Lines id="india" rings={geo.indiaRings} y={0.004} layers={[[c("#1f6dff", "#12d35a"), 15, 0.14 + 0.12 * g, true], [c("#2f8fff", "#2dff7a"), 7, 0.35 + 0.2 * g, true], [c("#9fe0ff", "#d9ffe6"), 2.2, 1, false]]} />;
};

// ---------------------------------------------------------------- shapes: flat fills and extruded slabs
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
const slabMats = new Map<string, THREE.MeshPhysicalMaterial>();
const slabMat = (kind: "red" | "dim", glow: number) => {
  const key = kind + (glow > 0 ? "g" : "");
  if (!slabMats.has(key)) {
    const red = kind === "red";
    slabMats.set(key, new THREE.MeshPhysicalMaterial({ color: red ? "#d10b10" : "#4a080b", roughness: 0.3, metalness: 0.05, clearcoat: 0.7, clearcoatRoughness: 0.25, emissive: red ? "#ff0a0a" : "#000000", emissiveIntensity: 0.12 }));
  }
  const m = slabMats.get(key)!;
  if (kind === "red") m.emissiveIntensity = 0.12 + glow;
  return m;
};
const Slab: React.FC<{ id: string; reg: Reg; size: number; h: number; lift: number; kind: "red" | "dim"; glow?: number; neon?: number }> = ({ id, reg, size, h, lift, kind, glow = 0, neon = 0 }) => {
  const g = cachedGeom("slab_" + id, () => new THREE.ExtrudeGeometry(toShapes(reg.poly), { depth: 1, bevelEnabled: true, bevelThickness: 0.04, bevelSize: Math.min(0.02, size * 0.006), bevelSegments: 2, curveSegments: 4 }).rotateX(-Math.PI / 2));
  const hh = Math.max(0.0015, h * lift);
  const rings = reg.poly.map((p) => p[0]);
  return (
    <group>
      <mesh geometry={g} material={slabMat(kind, glow)} scale={[1, hh, 1]} castShadow receiveShadow />
      {kind === "red" ? <Lines id={"top_" + id} rings={rings} y={hh * 1.04 + 0.001} layers={neon > 0 ? NEON_RED : [["#ffffff", 3, 1, false]]} o={neon > 0 ? neon : 1} /> : <Lines id={"dimtop_" + id} rings={rings} y={hh * 1.04 + 0.001} layers={[["#ff6a5a", 1.6, 0.55, false]]} />}
      {neon > 0 ? <Lines id={"base_" + id} rings={rings} y={0.004} layers={[["#ff2020", 12, 0.35, true]]} o={neon} /> : null}
    </group>
  );
};

// ---------------------------------------------------------------- light beacon + ground ring waves
const unitCyl = new THREE.CylinderGeometry(1, 1, 1, 24, 1, true);
const beaconMats = new Map<string, THREE.MeshBasicMaterial>();
const bMat = (key: string, color: string, o: number, map?: THREE.Texture) => {
  if (!beaconMats.has(key)) beaconMats.set(key, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, alphaMap: map ?? null }));
  const m = beaconMats.get(key)!; m.color.set(color); m.opacity = o; return m;
};
const Beacon: React.FC<{ id: string; x: number; z: number; y0: number; r: number; H: number; o: number; color?: string }> = ({ id, x, z, y0, r, H, o, color = RED }) => {
  if (o <= 0.01) return null;
  return (
    <group position={[x, y0, z]}>
      <mesh geometry={unitCyl} material={bMat(id + "c", color, 0.9 * o, upFade())} scale={[r, H, r]} position={[0, H / 2, 0]} renderOrder={6} />
      <mesh geometry={unitCyl} material={bMat(id + "o", color, 0.25 * o, upFade())} scale={[r * 3.2, H * 0.7, r * 3.2]} position={[0, H * 0.35, 0]} renderOrder={6} />
      <sprite scale={[r * 9, r * 9, 1]} position={[0, r * 1.5, 0]} renderOrder={7}>
        <spriteMaterial map={glowDot()} color={color} transparent opacity={o} blending={THREE.AdditiveBlending} depthWrite={false} />
      </sprite>
    </group>
  );
};
const ringGeo = new THREE.RingGeometry(0.93, 1, 96).rotateX(-Math.PI / 2);
const Waves: React.FC<{ id: string; x: number; z: number; y: number; R: number; t: number; o: number; color?: string }> = ({ id, x, z, y, R, t, o, color = RED }) => (
  <>{[0, 1, 2].map((k) => {
    const ph = (t * 0.7 + k / 3) % 1;
    return <mesh key={k} geometry={ringGeo} material={bMat(`${id}w${k}`, color, (1 - ph) * (1 - ph) * o * 0.9)} position={[x, y, z]} scale={[R * (0.35 + 1.4 * ph), 1, R * (0.35 + 1.4 * ph)]} renderOrder={5} />;
  })}</>
);

// ---------------------------------------------------------------- host character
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
const Person: React.FC<{ id: string; pos: V3; s: number; rise: number; t: number; tProud: number; sink?: number }> = ({ id, pos, s, rise, t, tProud, sink = 0.78 }) => {
  const c = CHARS.find((x) => x.id === id)!;
  let p = mixPose(poseOf(id, "calm"), poseOf(id, "proud"), eio(seg(t, tProud, tProud + 0.35)));
  p = { ...p, headYaw: p.headYaw + Math.sin(t * 1.3 + pos[0]) * 0.08, headPitch: p.headPitch + Math.sin(t * 2.1) * 0.03, spine: p.spine + Math.sin(t * 2.4) * 0.015 };
  if ((t * 1.7 + pos[0]) % 3.1 < 0.12) p.eyes = 0.05;
  const y = pos[1] - sink * s - (1 - rise) * 1.15 * s;
  return (
    <group position={[pos[0], y, pos[2]]} scale={[s, s, s]}>
      <Human look={c.look} p={p} />
      {c.hat === "board" ? <Board /> : null}
    </group>
  );
};

// ---------------------------------------------------------------- scene
const Scene: React.FC<{ t: number; cam: Cam; ph: Phase }> = ({ t, cam, ph }) => {
  const { camera, scene, gl } = useThree();
  gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap; gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.05;
  const pc = camera as THREE.PerspectiveCamera;
  pc.position.set(...camPos(cam)); pc.fov = FOV; pc.near = cam.d * 0.02; pc.far = cam.d * 6; pc.up.set(0, 1, 0); pc.lookAt(...cam.T); pc.updateProjectionMatrix();
  scene.background = new THREE.Color("#02040f");
  scene.fog = new THREE.Fog("#030616", cam.d * 1.6, cam.d * 4.2);

  const sun = useMemo(() => { const l = new THREE.DirectionalLight("#fff1dc", 2.6); l.castShadow = true; l.shadow.mapSize.set(4096, 4096); l.shadow.bias = -0.0004; l.shadow.normalBias = 0.02; l.shadow.radius = 4; return l; }, []);
  const span = cam.d * 0.55;
  sun.position.set(cam.T[0] + span * 0.9, span * 2.2, cam.T[2] + span * 1.3);
  sun.target.position.set(cam.T[0], 0, cam.T[2] - cam.d * 0.1);
  const sc = sun.shadow.camera as THREE.OrthographicCamera;
  sc.left = -span * 1.3; sc.right = span * 1.3; sc.top = span * 1.3; sc.bottom = -span * 1.3; sc.near = 0.01; sc.far = span * 6; sc.updateProjectionMatrix();

  const els: React.ReactNode[] = [];
  const blink = (t0: number) => (Math.floor((t - t0) / 0.12) % 2 === 0 ? 1 : 0);
  const bR = cam.d * 0.0042, bH = cam.d * 0.13; // beacon size follows the camera so it reads at any zoom
  const beacon = (r: Rank, key: string, o: number, color = RED) => { const i = stInfo(r.state); els.push(<Beacon key={key} id={key} x={i.cx} z={i.cz} y0={0} r={bR} H={bH} o={o} color={color} />); };

  if (ph.kind === "hook" && t >= plan.hook.tQ) {
    const i = stInfo(plan.hook.state);
    els.push(<Slab key="hk" id={"st_" + plan.hook.state} reg={i.r} size={i.size} h={i.h} kind="red" lift={0.6 * eout(seg(t, plan.hook.tQ, plan.hook.tQ + 0.3))} glow={t < plan.hook.tQ + 0.8 ? blink(plan.hook.tQ) * 1.2 : 0} />);
  }
  if (ph.kind === "intro" && t >= plan.intro.tTitle + 0.4) plan.ranks.forEach((r, k) => {
    const t0 = plan.intro.tTitle + 0.45 + k * 0.26;
    if (t >= t0) beacon(r, "ib" + k, back(seg(t, t0, t0 + 0.25)) * (1 - 0.6 * seg(t, plan.intro.tEnd - 0.4, plan.intro.tEnd)));
  });
  if (ph.kind === "card" || ph.kind === "state" || ph.kind === "dist") {
    const r = ph.r;
    const seen = new Set<string>([r.state]);
    plan.ranks.slice(0, ph.i).forEach((p, k) => {
      if (ph.kind === "card") beacon(p, "pb" + k, 0.3, "#ff7a6a");
      if (seen.has(p.state)) return; seen.add(p.state);
      const i = stInfo(p.state);
      els.push(<Slab key={"dim" + k} id={"st_" + p.state} reg={i.r} size={i.size} h={i.h} kind="dim" lift={0.35} />);
    });
    if (ph.kind === "card") beacon(r, "cb", 0.55 + 0.45 * blink(r.tCard));
    if (ph.kind === "state" || ph.kind === "dist") {
      const so = seg(t, r.tState - 0.3, r.tState + 0.25);
      const st = geo.states[r.state];
      const dim = ph.kind === "dist" ? 1 - 0.45 * seg(t, r.tName, r.tName + 0.5) : 1;
      els.push(<Fill key="sf" id={"st_" + r.state} polys={st.poly} color="#0b6cff" o={0.16 * so * dim} />);
      els.push(<Lines key="sl" id={"so_" + r.state} rings={st.poly.map((p) => p[0])} y={0.006} layers={NEON_CYAN} o={so * dim} />);
      els.push(<Lines key="gr" id={"grid_" + r.state} rings={geo.grid[r.state] ?? []} y={0.005} layers={[["#7fd2ff", 1.3, 0.38, false]]} o={so} />);
      const dc = distCam(r.state);
      beacon(r, "sb", so * clamp((cam.d - dc.d * 1.4) / (dc.d * 2.5)) * (0.7 + 0.3 * blink(r.tState)));
    }
    if (ph.kind === "dist") {
      const i = stInfo(r.state);
      const lift = 0.6 * back(seg(t, r.tName, r.tName + 0.45));
      const alarm = r.winner && t >= r.tLock ? 0.5 + 0.5 * Math.sin((t - r.tLock) * 9) : 0;
      els.push(<Slab key="cur" id={"st_" + r.state} reg={i.r} size={i.size} h={i.h} kind="red" lift={lift} glow={(t < r.tName + 0.5 ? 0.6 * blink(r.tName) : 0) + alarm * 0.8} neon={seg(t, r.tName + 0.2, r.tName + 0.6)} />);
      els.push(<Waves key="wv" id="wv" x={i.cx} z={i.cz} y={0.006} R={i.size * 0.75} t={t} o={seg(t, r.tName + 0.4, r.tName + 0.9) * (r.winner ? 1 : 0.7)} />);
    }
  }
  const gl0 = 0;
  if (ph.kind === "outro") {
    plan.ranks.forEach((r, k) => beacon(r, "ob" + k, 0.5 + 0.2 * Math.sin(t * 5 + k), r.n === 1 ? RED : "#ff7a6a"));
  }
  if (ph.kind === "intro") {
    const I = plan.intro; const out = seg(t, I.tTitle - 0.15, I.tTitle + 0.35);
    const s = charScale(WIDE.d * 0.92) * 0.9;
    els.push(<Person key="host" id={I.host} pos={[WIDE.T[0], 0, WIDE.T[2] - 0.6]} s={s} rise={back(seg(t, I.tHost, I.tHost + 0.6)) * (1 - eio(out))} t={t} tProud={I.tHost + 0.4} />);
  }

  // hi-res ground patches of the state / district under the camera (they fade in as the camera dives)
  const pr = ph.kind === "state" || ph.kind === "dist" ? ph.r : ph.kind === "card" && ph.i > 0 ? plan.ranks[ph.i - 1] : ph.kind === "outro" ? plan.ranks[plan.ranks.length - 1] : null;
  if (pr) {
    const so = clamp((WIDE.d * 0.7 - cam.d) / (WIDE.d * 0.3));
    const scd = stateCam(pr.state).d;
    void scd;
    if (so > 0.01 && TEX[pr.state]) els.push(<Ground key={"p" + pr.state} id={pr.state} layer={1} o={so} />);
  }

  return (
    <>
      <hemisphereLight args={["#cfe0ff", "#1a1408", 0.9]} />
      <ambientLight intensity={0.25} />
      <primitive object={sun} />
      <primitive object={sun.target} />
      <directionalLight position={[cam.T[0] - 4, 3, cam.T[2] - 6]} intensity={1.2} color="#7fb4ff" />
      <Ground id="base" />
      <IndiaBorder g={gl0} />
      {els}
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
export const Map3D: React.FC = () => {
  useFonts();
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const cam = camAt(t), cp = camAt(t - 1 / FPS);
  const ph = phaseAt(t);
  // motion blur from screen-space motion of the target + zoom speed
  const a = project(cp, cam.T);
  const speed = Math.hypot(a[0] - SW / 2, a[1] - SH / 2) + Math.abs(Math.log(cam.d / cp.d)) * 900 + Math.abs(cam.pitch - cp.pitch) * 600;
  const mblur = clamp(speed / 16, 0, 12);
  const win = plan.ranks.find((r) => r.winner);
  const hitT = [plan.hook.tX, ...plan.ranks.map((r) => r.tCard + 0.08), ...(win ? [win.tLock] : [])];
  const hit = Math.max(0, ...hitT.map((h) => (t >= h ? Math.exp(-(t - h) * 10) : 0)));
  const shx = Math.sin(t * 90) * 14 * hit, shy = Math.cos(t * 83) * 10 * hit;

  return (
    <AbsoluteFill style={{ background: "#02040f", overflow: "hidden" }}>
      <AbsoluteFill style={{ transform: `translate(${shx * RES}px, ${shy * RES}px) scale(1.02)`, filter: mblur > 0.5 ? `blur(${mblur * RES}px)` : undefined }}>
        <ThreeCanvas width={SW * RES} height={SH * RES} shadows gl={{ antialias: true, preserveDrawingBuffer: true }} camera={{ fov: FOV, position: [0, 10, 10] }}>
          <Scene t={t} cam={cam} ph={ph} />
        </ThreeCanvas>
      </AbsoluteFill>
      <div style={{ position: "absolute", left: 0, top: 0, width: SW, height: SH, transform: `scale(${RES})`, transformOrigin: "0 0" }}>
        <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 46%, rgba(0,0,0,0) 48%, rgba(0,0,12,0.62) 100%)" }} />
        <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(0,0,10,0.5) 0%, rgba(0,0,0,0) 26%, rgba(0,0,0,0) 56%, rgba(0,0,10,0.6) 100%)" }} />
        <Overlay t={t} ph={ph} cam={cam} />
        <div style={{ position: "absolute", top: 1585, width: SW, textAlign: "center", fontFamily: "PoppinsS", fontSize: 30, color: "rgba(255,255,255,0.62)", textShadow: "0 2px 6px rgba(0,0,0,0.6)" }}>{plan.handle}</div>
        <Grain frame={frame} />
        <AbsoluteFill style={{ background: "#000", opacity: seg(t, plan.duration - 0.35, plan.duration) }} />
      </div>
    </AbsoluteFill>
  );
};

const Grain: React.FC<{ frame: number }> = ({ frame }) => (
  <AbsoluteFill style={{ opacity: 0.06, mixBlendMode: "overlay", backgroundImage: `repeating-radial-gradient(circle at ${(frame * 37) % 100}% ${(frame * 61) % 100}%, #fff 0px, #000 1px, #fff 2px)`, backgroundSize: "3px 3px" }} />
);

// ---------------------------------------------------------------- overlay texts (1080x1920 design space)
const anton = (size: number, color = "#fff"): React.CSSProperties => ({ fontFamily: "Anton", fontSize: size, color, lineHeight: 1, letterSpacing: 1, textAlign: "center", whiteSpace: "nowrap" });
const hardShadow = "0 6px 0 rgba(0,0,0,0.55), 0 10px 30px rgba(0,0,0,0.6)";
const Center: React.FC<{ y: number; children: React.ReactNode; s?: number; o?: number; rot?: number; blur?: number }> = ({ y, children, s = 1, o = 1, rot = 0, blur = 0 }) => (
  <div style={{ position: "absolute", left: 0, width: SW, top: y, display: "flex", justifyContent: "center", transform: `translateY(-50%) scale(${s}) rotate(${rot}deg)`, opacity: o, filter: blur ? `blur(${blur}px)` : undefined }}>{children}</div>
);
const slam = (t: number, t0: number) => { const k = seg(t, t0, t0 + 0.16); return { s: lerp(2.1, 1, eout(k)) * (1 + 0.04 * seg(t, t0 + 0.16, t0 + 2)), o: k, blur: (1 - k) * 10 }; };
const fit = (s: string, base: number, w = 960) => Math.min(base, w / (s.length * 0.46));
const nameSize = (s: string) => fit(s, 132);
// Indian digit grouping: 62296 -> 62,296 ; 123456 -> 1,23,456
const inr = (v: number) => {
  const s = String(Math.round(v)); if (s.length <= 3) return s;
  const last = s.slice(-3); let rest = s.slice(0, -3); const parts: string[] = [];
  while (rest.length > 2) { parts.unshift(rest.slice(-2)); rest = rest.slice(0, -2); }
  if (rest) parts.unshift(rest);
  return parts.join(",") + "," + last;
};
const MAXV = Math.max(...plan.ranks.map((r) => r.value));

const Meter: React.FC<{ frac: number; o: number; red: boolean }> = ({ frac, o, red }) => (
  <div style={{ position: "absolute", left: 110, width: 860, top: 1215, opacity: o }}>
    <div style={{ height: 34, borderRadius: 17, background: "rgba(255,255,255,0.14)", border: "2px solid rgba(255,255,255,0.35)", overflow: "hidden" }}>
      <div style={{ width: `${Math.max(0.012, frac) * 100}%`, height: "100%", borderRadius: 17, background: red ? "linear-gradient(90deg,#ff2d2d,#ff7a3a)" : "linear-gradient(90deg,#ffb020,#ffe15a)", boxShadow: red ? "0 0 24px rgba(255,40,40,0.9)" : "0 0 20px rgba(255,210,58,0.7)" }} />
    </div>
    <div style={{ display: "flex", justifyContent: "space-between", marginTop: 8, fontFamily: "PoppinsS", fontSize: 26, color: "rgba(255,255,255,0.7)" }}><span>₹0</span><span>₹{inr(MAXV)}</span></div>
  </div>
);

const Overlay: React.FC<{ t: number; ph: Phase; cam: Cam }> = ({ t, ph, cam }) => {
  const els: React.ReactNode[] = [];
  if (ph.kind === "hook") {
    const i = stInfo(plan.hook.state);
    const [sx, sy] = project(cam, [i.cx, i.h * 0.6, i.cz]);
    if (t >= plan.hook.tQ && t < plan.hook.tX) {
      const s1 = slam(t, plan.hook.tQ), s2 = slam(t, plan.hook.tQ + 0.4);
      els.push(<Center key="q1" y={270} s={s1.s} o={s1.o} blur={s1.blur}><div style={{ ...anton(110), textShadow: hardShadow }}>{plan.hook.q[0]}</div></Center>);
      els.push(<Center key="q2" y={410} s={s2.s} o={s2.o} blur={s2.blur}><div style={{ ...anton(140, YEL), textShadow: hardShadow }}>{plan.hook.q[1]}</div></Center>);
      const k = back(seg(t, plan.hook.tQ + 0.2, plan.hook.tQ + 0.55));
      els.push(<div key="qm" style={{ position: "absolute", left: sx + 30, top: sy - 230, ...anton(150, YEL), transform: `scale(${k}) rotate(${Math.sin(t * 6) * 8}deg)`, textShadow: hardShadow }}>?</div>);
    }
    if (t >= plan.hook.tX) {
      const s = slam(t, plan.hook.tX);
      els.push(<Center key="x0" y={250} s={s.s} o={s.o} blur={s.blur}><div style={{ ...anton(96), textShadow: hardShadow }}>{plan.hook.q[1]}</div></Center>);
      const s3 = slam(t, plan.hook.tX + 0.12);
      els.push(<Center key="x" y={420} s={s3.s} o={s3.o} blur={s3.blur} rot={-4}><div style={{ ...anton(fit(plan.hook.x, 190, 1000), "#ff2b2b"), WebkitTextStroke: "6px #fff", paintOrder: "stroke", textShadow: hardShadow }}>{plan.hook.x}</div></Center>);
    }
  }
  if (ph.kind === "intro") {
    const I = plan.intro;
    if (t < I.tSource) {
      const k = back(seg(t, I.tHost + 0.2, I.tHost + 0.6));
      els.push(<Center key="b" y={300} s={k} o={clamp(k)}>
        <div style={{ display: "flex", alignItems: "center", gap: 18, background: "rgba(5,8,30,0.82)", border: "3px solid #3fa9ff", borderRadius: 26, padding: "20px 38px", boxShadow: "0 0 40px rgba(63,169,255,0.55)" }}>
          <span style={{ ...anton(96, YEL) }}>{I.brand[0]}</span><span style={{ ...anton(96) }}>{I.brand[1]}</span>
        </div></Center>);
    } else if (t < I.tTitle) {
      const k = back(seg(t, I.tSource, I.tSource + 0.4));
      els.push(<Center key="s" y={300} s={k} o={clamp(k)}>
        <div style={{ background: "rgba(255,255,255,0.95)", borderRadius: 24, padding: "22px 36px", display: "flex", alignItems: "center", gap: 24, boxShadow: "0 14px 40px rgba(0,0,0,0.5)" }}>
          <div style={{ width: 82, height: 100, background: "#1f5fae", borderRadius: 10, position: "relative", flexShrink: 0 }}>{[0, 1, 2, 3].map((i) => <div key={i} style={{ position: "absolute", left: 14, top: 18 + i * 18, width: i === 3 ? 34 : 54, height: 7, background: "#fff", borderRadius: 4 }} />)}</div>
          <div><div style={{ fontFamily: "PoppinsB", fontSize: 52, color: "#0b1030", lineHeight: 1.05 }}>{I.source[0]}</div><div style={{ fontFamily: "PoppinsS", fontSize: 30, color: "#3a4060" }}>{I.source[1]}</div></div>
        </div></Center>);
    } else {
      I.title.forEach((line, i) => {
        const t0 = I.tTitle + 0.15 + i * 0.22; const s = slam(t, t0); const out = seg(t, I.tEnd - 0.35, I.tEnd);
        const col = i === 0 ? YEL : i === 1 ? "#ff3b3b" : "#fff";
        els.push(<Center key={"t" + i} y={260 + i * 150} s={s.s} o={s.o * (1 - out)} blur={s.blur}><div style={{ ...anton(fit(line, i === 0 ? 170 : 124, 1000), col), WebkitTextStroke: i === 1 ? "4px #fff" : undefined, paintOrder: "stroke", textShadow: hardShadow }}>{line}</div></Center>);
      });
    }
  }
  if (ph.kind === "card") {
    const r = ph.r, one = r.n === 1;
    const s = slam(t, r.tCard + 0.08);
    els.push(<Center key="c" y={560} s={s.s} o={s.o} blur={s.blur}><div style={{ ...anton(one ? 240 : 200, one ? "#ff2b2b" : "#fff"), WebkitTextStroke: one ? "6px #fff" : undefined, paintOrder: "stroke", textShadow: hardShadow }}>NO.{String(r.n).padStart(2, "0")}</div></Center>);
  }
  if (ph.kind === "state" || ph.kind === "dist") {
    const r = ph.r;
    const s = slam(t, r.tState - 0.25);
    els.push(<Center key="chip" y={190} s={s.s} o={s.o}><div style={{ ...anton(58, r.winner ? "#fff" : "#0b0b14"), background: r.winner ? "#e01010" : "#fff", borderRadius: 14, padding: "8px 22px", boxShadow: r.winner ? "0 0 30px rgba(255,30,30,0.8)" : undefined }}>NO.{String(r.n).padStart(2, "0")}</div></Center>);
    // state name: big while we look at the state, then it shrinks into the subtitle under the MLA name
    const k = eio(seg(t, r.tName - 0.05, r.tName + 0.3));
    const ss = slam(t, r.tState);
    els.push(<Center key="st" y={lerp(318, 432, k)} s={ss.s} o={ss.o} blur={ss.blur}><div style={{ ...anton(lerp(nameSize(r.state), 50, k), CYAN), letterSpacing: lerp(1, 7, k), textShadow: `0 0 ${lerp(30, 14, k)}px rgba(60,190,255,0.7), ${hardShadow}` }}>{r.state.toUpperCase()}</div></Center>);
    if (ph.kind === "dist") {
      const sd = slam(t, r.tName + 0.02);
      els.push(<Center key="nm" y={318} s={sd.s} o={sd.o} blur={sd.blur}><div style={{ ...anton(nameSize(r.name)), textShadow: hardShadow }}>{r.name.toUpperCase()}</div></Center>);
      const sp = back(seg(t, r.tName + 0.35, r.tName + 0.7));
      els.push(<Center key="pt" y={522} s={sp} o={clamp(sp)}><div style={{ display: "flex", alignItems: "center", gap: 14, background: "rgba(8,12,36,0.88)", border: "3px solid rgba(255,255,255,0.85)", borderRadius: 40, padding: "10px 30px", boxShadow: "0 8px 24px rgba(0,0,0,0.5)" }}>
        <span style={{ fontFamily: "PoppinsS", fontSize: 30, color: "rgba(255,255,255,0.75)" }}>PARTY</span><span style={{ ...anton(52, YEL) }}>{r.party}</span></div></Center>);
      // other ranked states in view keep a small rank chip
      if (t > r.tName + 0.5) {
        const done = new Set<string>([r.state]);
        plan.ranks.slice(0, ph.i).forEach((p) => {
          if (done.has(p.state)) return; done.add(p.state);
          const i = stInfo(p.state); const [px, py] = project(cam, [i.cx, i.h * 0.35, i.cz]);
          if (px < 80 || px > 1000 || py < 620 || py > 1150) return;
          const ns = plan.ranks.slice(0, ph.i).filter((q) => q.state === p.state).map((q) => "NO." + String(q.n).padStart(2, "0")).join(" · ");
          els.push(<div key={"pc" + p.n} style={{ position: "absolute", left: px, top: py, transform: "translate(-50%,-50%)", opacity: seg(t, r.tName + 0.5, r.tName + 0.8), ...anton(36), background: "rgba(90,8,12,0.9)", border: "2px solid #ff6a5a", borderRadius: 10, padding: "4px 12px" }}>{ns}</div>);
        });
      }
    }
    if (r.tag && r.tTag !== undefined && t >= r.tTag) {
      const st = slam(t, r.tTag);
      const w = r.winner;
      const pulse = w ? 1 + 0.05 * Math.sin((t - r.tTag) * 9) : 1;
      els.push(<Center key="tag" y={w ? 1420 : 650} s={st.s * pulse} o={st.o} blur={st.blur} rot={-2}><div style={{ ...anton(64, w ? "#fff" : "#0b0b14"), background: w ? "#e01010" : YEL, borderRadius: 16, padding: "10px 28px", border: w ? "4px solid #fff" : undefined, boxShadow: "0 10px 30px rgba(0,0,0,0.55)" }}>{r.tag}</div></Center>);
    }
    if (ph.kind === "dist" && t >= r.tNum - 0.1) {
      const k2 = eout(seg(t, r.tNum, r.tLock));
      const pop = t >= r.tLock ? 1 + 0.25 * Math.exp(-(t - r.tLock) * 8) : 1;
      const ap = back(seg(t, r.tNum - 0.1, r.tNum + 0.2));
      els.push(<Center key="kl" y={975} o={clamp(ap)}><div style={{ fontFamily: "PoppinsB", fontSize: 40, color: "#fff", letterSpacing: 4, textShadow: hardShadow }}>{plan.label}</div></Center>);
      els.push(<div key="amt" style={{ position: "absolute", left: 0, width: SW, top: 1010, display: "flex", justifyContent: "center", transform: `scale(${pop * ap})` }}>
        <div style={{ ...anton(176, r.winner ? "#fff" : YEL), WebkitTextStroke: `10px ${r.winner ? "#a00000" : "#1a1202"}`, paintOrder: "stroke", textShadow: r.winner ? "0 0 40px rgba(255,30,30,0.6), 0 10px 30px rgba(0,0,0,0.75)" : "0 0 40px rgba(255,200,40,0.45), 0 10px 30px rgba(0,0,0,0.75)" }}>₹{inr(r.value * k2)}</div>
      </div>);
      els.push(<Meter key="mt" frac={(r.value / MAXV) * k2} o={seg(t, r.tNum - 0.1, r.tNum + 0.2)} red={!!r.winner} />);
      if (t >= r.tLock && !r.winner) {
        const o = seg(t, r.tLock, r.tLock + 0.25);
        els.push(<Center key="lb" y={1350} o={o}><div style={{ fontFamily: "PoppinsB", fontSize: 34, color: "rgba(255,255,255,0.9)", letterSpacing: 2, textShadow: hardShadow }}>CHUNAAVI HALAFNAME KE MUTABIK</div></Center>);
      }
    }
    if (r.winner && ph.kind === "dist" && t >= r.tLock) {
      const a = 0.5 + 0.5 * Math.sin((t - r.tLock) * 9);
      els.push(<AbsoluteFill key="alarm" style={{ background: "radial-gradient(ellipse at 50% 50%, rgba(255,0,0,0) 45%, rgba(255,0,0,0.5) 100%)", opacity: a * seg(t, r.tLock, r.tLock + 0.3) }} />);
    }
  }
  if (ph.kind === "outro") {
    const O = plan.outro;
    const out = seg(t, O.tEnd, O.tEnd + 0.4);
    const s = slam(t, O.t + 0.2);
    els.push(<Center key="ch" y={180} s={s.s} o={s.o * (1 - out)}><div style={{ ...anton(62, "#0b0b14"), background: YEL, borderRadius: 16, padding: "8px 26px", boxShadow: "0 0 34px rgba(255,210,58,0.6)" }}>YAAD RAKHNA</div></Center>);
    const card = eout(seg(t, O.t + 0.3, O.t + 0.7));
    els.push(<div key="cd" style={{ position: "absolute", left: 70, width: 940, top: 260, height: 860, borderRadius: 30, background: "rgba(4,8,28,0.84)", border: "2px solid rgba(95,216,255,0.6)", boxShadow: "0 0 40px rgba(63,169,255,0.35)", opacity: card * (1 - out), transform: `translateY(${(1 - card) * 60}px)` }} />);
    plan.ranks.slice().reverse().forEach((r, k) => {
      const t0 = O.t + 0.5 + k * 0.12; const kk = back(seg(t, t0, t0 + 0.3));
      const one = r.n === 1;
      els.push(<div key={"row" + k} style={{ position: "absolute", left: 100, width: 880, top: 290 + k * 81, height: 70, display: "flex", alignItems: "center", gap: 18, opacity: clamp(kk) * (1 - out), transform: `translateX(${(1 - clamp(kk)) * -80}px)`, background: one ? "rgba(224,16,16,0.9)" : "transparent", borderRadius: 14, padding: "0 14px" }}>
        <span style={{ ...anton(40, one ? "#fff" : YEL), width: 92, textAlign: "left" }}>NO.{String(r.n).padStart(2, "0")}</span>
        <span style={{ fontFamily: "PoppinsB", fontSize: fit(r.name, 34, 520) * 0.98, color: "#fff", flex: 1, whiteSpace: "nowrap", overflow: "hidden" }}>{r.name}</span>
        <span style={{ ...anton(44, one ? "#fff" : "#ff6a5a") }}>₹{inr(r.value)}</span>
      </div>);
    });
    const d = seg(t, O.t + 1.9, O.t + 2.3);
    els.push(<Center key="dc" y={1250} o={d * (1 - out)}><div style={{ textAlign: "center", fontFamily: "PoppinsB", fontSize: 36, color: "#fff", lineHeight: 1.3, textShadow: hardShadow }}>Saare aankde netaon ke <span style={{ color: YEL }}>khud ke</span><br />chunaavi halafname par based</div></Center>);
    els.push(<Center key="src" y={1375} o={d * (1 - out)}><div style={{ fontFamily: "PoppinsS", fontSize: 28, color: "rgba(255,255,255,0.7)" }}>Source: ADR analysis (2025)</div></Center>);
  }
  return <>{els}</>;
};
