// 4K 3D map-ranking engine (three.js): NASA satellite + terrain-relief ground, India tinted navy with a
// neon border, states extruded as glossy red slabs with real shadows, our own 3D characters rising out
// of them with animated poses, cinematic tilted camera with orbit drift, 2D titles on top.
// Driven by public/plan.json, public/geo.json, public/tex.json (tools/prep_map.py + tools/prep_tex.py).
import React, { useMemo } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import { AbsoluteFill, Img, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";
import { Line2 } from "three/examples/jsm/lines/Line2.js";
import { LineGeometry } from "three/examples/jsm/lines/LineGeometry.js";
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import geoRaw from "../public/geo.json";
import planRaw from "../public/plan.json";
import texRaw from "../public/tex.json";
import { CHARS, POSES, Board, poseOf } from "./Busts";
import { HPose, Human } from "./Real";

type Pt = [number, number];
type St = { bbox: [number, number, number, number]; c: Pt; poly: Pt[][][] };
const geo = geoRaw as unknown as { W: number; H: number; states: Record<string, St>; indiaRings: Pt[][] };
type Tex = { x0: number; y0: number; x1: number; y1: number; w: number; h: number; src: string };
const TEX = texRaw as unknown as Record<string, Tex>;
type Rank = { n: number; state: string; city: string; char: string; name: string; tag: string; tCard: number; tTag: number; tPerson: number; tName: number;
  state2?: string; city2?: string; t2?: number; label1?: string; label2?: string; winner?: boolean };
const plan = planRaw as unknown as {
  duration: number; handle: string;
  hook: { tQ: number; q: string[]; tX: number; x: string };
  intro: { host: string; tHost: number; brand: string[]; tSource: number; source: string[]; tTitle: number; title: string[]; tEnd: number };
  ranks: Rank[];
  outro: { t: number; states: string[]; chars: string[]; tLight: number; tCount: number; big: string; label: string; tEnd: number };
};

const FPS = 30;
export const DURATION3D = Math.round(plan.duration * FPS);
export const RES = 4 / 3; // 1 = 1080x1920, 4/3 = 2K (1440x2560), 2 = 4K (2160x3840)
const SW = 1080, SH = 1920; // design space for 2D overlays
const U = 0.01; // scene units per world px
const FOV = 30;

// ---------------------------------------------------------------- helpers
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const eio = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const eout = (k: number) => 1 - Math.pow(1 - k, 3);
const back = (k: number) => { const c1 = 1.9, c3 = c1 + 1; return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2); };
type V3 = [number, number, number];
const S = (p: Pt): [number, number] => [p[0] * U, p[1] * U]; // world px -> scene x,z
const bustSrc = (id: string, pose: (typeof POSES)[number]) => {
  const i = CHARS.findIndex((c) => c.id === id) * POSES.length + POSES.indexOf(pose);
  return staticFile(`busts/element-${String(i).padStart(2, "0")}.png`);
};

const tLockOf = (r: Rank) => r.tName + 0.9;
const statesOf = (r: Rank) => (r.state2 ? [r.state, r.state2] : [r.state]);
const UNIQUE = Array.from(new Set<string>(plan.ranks.flatMap(statesOf)));
const patchOf = (r: Rank, t: number) => (r.state2 && r.t2 !== undefined && t >= r.t2 ? r.state + "+" + r.state2 : r.state);
// state geometry facts
const stInfo = (name: string) => {
  const st = geo.states[name];
  const [x0, y0, x1, y1] = st.bbox;
  const bw = (x1 - x0) * U, bh = (y1 - y0) * U;
  const h = clamp(Math.max(bw, bh) * 0.09, 0.025, 0.28);
  const [cx, cz] = S(st.c);
  return { st, bw, bh, h, cx, cz, size: Math.max(bw, bh) };
};

// ---------------------------------------------------------------- camera (target, distance, pitch from vertical, yaw)
type Cam = { T: V3; d: number; pitch: number; yaw: number };
const indiaBox = (() => {
  const xs = geo.indiaRings.flat().map((p) => p[0] * U), zs = geo.indiaRings.flat().map((p) => p[1] * U);
  return { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) };
})();
const WIDE: Cam = { T: [(indiaBox.x0 + indiaBox.x1) / 2, 0, (indiaBox.z0 + indiaBox.z1) / 2 + 0.6], d: 44, pitch: 0.3, yaw: 0 };
const camFor = (bw: number, bh: number) => Math.max(bw / 0.235, bh * 2.5, 1.2);
const charScale = (d: number) => 0.16 * d;
const stateCam = (name: string): Cam => {
  const i = stInfo(name);
  const d = camFor(i.bw, i.bh);
  return { T: [i.cx, i.h + 0.16 * d * 0.5, i.cz], d, pitch: 0.98, yaw: -0.07 };
};
const pairCam = (a: string, b: string): Cam => {
  const A = geo.states[a].bbox, B = geo.states[b].bbox;
  const x0 = Math.min(A[0], B[0]) * U, x1 = Math.max(A[2], B[2]) * U, z0 = Math.min(A[1], B[1]) * U, z1 = Math.max(A[3], B[3]) * U;
  const d = camFor(x1 - x0, z1 - z0) * 1.05;
  return { T: [(x0 + x1) / 2, 0.1 * d * 0.5, (z0 + z1) / 2], d, pitch: 0.9, yaw: -0.04 };
};
const neCam = (): Cam => {
  const bs = plan.outro.states.map((n) => geo.states[n].bbox);
  const x0 = Math.min(...bs.map((b) => b[0])) * U, x1 = Math.max(...bs.map((b) => b[2])) * U;
  const z0 = Math.min(...bs.map((b) => b[1])) * U, z1 = Math.max(...bs.map((b) => b[3])) * U;
  const d = Math.max((x1 - x0) / 0.2, (z1 - z0) * 2.2);
  return { T: [(x0 + x1) / 2, 0.1, (z0 + z1) / 2 + 0.1 * d], d, pitch: 0.72, yaw: 0 };
};
const mv = (c: Cam, dk: number, yaw?: number, pitch?: number): Cam => ({ ...c, d: c.d * dk, yaw: yaw ?? c.yaw, pitch: pitch ?? c.pitch });

type Key = [number, Cam];
const KEYS: Key[] = (() => {
  const I = plan.intro;
  const k: Key[] = [[0, mv(WIDE, 1.06)], [plan.hook.tX, mv(WIDE, 1.0)], [I.tHost - 0.1, mv(WIDE, 0.98)],
    [I.tHost + 0.6, mv(WIDE, 0.92, 0, 0.62)], [I.tTitle - 0.1, mv(WIDE, 0.86, 0.05, 0.66)], [I.tTitle + 0.5, mv(WIDE, 1.0, 0, 0.3)], [plan.ranks[0].tCard - 0.05, mv(WIDE, 0.97, 0, 0.3)]];
  let prev = mv(WIDE, 0.97, 0, 0.3);
  plan.ranks.forEach((r, idx) => {
    const sc = stateCam(r.state);
    k.push([r.tCard - 0.04, prev]);
    k.push([r.tCard + 0.34, mv(WIDE, 1.0, 0, 0.3)]);
    k.push([r.tName - 0.32, mv(WIDE, 0.96, 0, 0.32)]);
    k.push([r.tName + 0.22, mv(sc, 1.0, -0.09)]);
    let end = mv(sc, 0.9, 0.09);
    if (r.state2 && r.t2 !== undefined) {
      const pc = pairCam(r.state, r.state2);
      k.push([r.t2 - 0.05, mv(sc, 0.95, 0.0)]);
      k.push([r.t2 + 0.7, mv(pc, 1.0, -0.04)]);
      end = mv(pc, 0.93, 0.05);
    }
    const next = plan.ranks[idx + 1];
    k.push([(next ? next.tCard : plan.outro.t) - 0.05, end]);
    prev = end;
  });
  const ne = neCam();
  k.push([plan.outro.t + 0.5, mv(ne, 1.05, -0.05)]);
  k.push([plan.outro.tEnd, mv(ne, 0.95, 0.05)]);
  k.push([plan.outro.tEnd + 0.75, mv(WIDE, 1.06)]);
  k.push([plan.duration + 2, mv(WIDE, 1.06)]);
  return k;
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
type Phase = { kind: "hook" } | { kind: "intro" } | { kind: "card"; r: Rank; i: number } | { kind: "state"; r: Rank; i: number } | { kind: "outro" };
const phaseAt = (t: number): Phase => {
  if (t < plan.intro.tHost) return { kind: "hook" };
  if (t < plan.ranks[0].tCard) return { kind: "intro" };
  if (t >= plan.outro.t) return { kind: "outro" };
  let i = plan.ranks.length - 1;
  while (i > 0 && plan.ranks[i].tCard > t) i--;
  const r = plan.ranks[i];
  return t < r.tName - 0.3 ? { kind: "card", r, i } : { kind: "state", r, i };
};

// ---------------------------------------------------------------- textures (small LRU so 4K patches don't pile up)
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
      // keep the cache small: drop the oldest finished patch textures (never the base)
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
const fadeAlpha = (() => {
  let tex: THREE.CanvasTexture | null = null;
  return () => {
    if (tex) return tex;
    const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d")!;
    const im = g.createImageData(256, 256);
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
      const e = Math.min(x, 255 - x, y, 255 - y) / 255; const a = clamp(e / 0.14);
      const v = Math.round(a * a * (3 - 2 * a) * 255); const o = (y * 256 + x) * 4; im.data[o] = im.data[o + 1] = im.data[o + 2] = v; im.data[o + 3] = 255;
    }
    g.putImageData(im, 0, 0); tex = new THREE.CanvasTexture(c); return tex;
  };
})();

const Ground: React.FC<{ id: string; patch?: boolean; o?: number; y?: number }> = ({ id, patch, o = 1, y }) => {
  const T = TEX[id];
  const map = useTexture(T.src);
  const w = (T.x1 - T.x0) * U, h = (T.y1 - T.y0) * U;
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ map, roughness: 1, metalness: 0, transparent: !!patch, alphaMap: patch ? fadeAlpha() : null, depthWrite: !patch }), [map, patch]);
  mat.opacity = o;
  return (
    <mesh material={mat} rotation={[-Math.PI / 2, 0, 0]} position={[(T.x0 * U + T.x1 * U) / 2, y ?? (patch ? 0.0015 : 0), (T.y0 * U + T.y1 * U) / 2]} receiveShadow renderOrder={patch ? (y ? 2 : 1) : 0}>
      <planeGeometry args={[w, h]} />
    </mesh>
  );
};

// ---------------------------------------------------------------- lines (India neon border, state outlines)
const lineCache = new Map<string, Line2>();
const fatLine = (key: string, rings: Pt[][], y: number, color: string, width: number, opacity: number, additive: boolean) => {
  if (lineCache.has(key)) return lineCache.get(key)!;
  // join rings into one LineSegments-like strip by drawing each ring separately inside a group is costly; use one Line2 per ring
  const grp = new THREE.Group() as unknown as Line2;
  rings.forEach((r) => {
    const g = new LineGeometry();
    g.setPositions(r.flatMap((p) => [p[0] * U, y, p[1] * U]));
    const m = new LineMaterial({ color, linewidth: width * RES, transparent: true, opacity, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
    m.resolution.set(SW * RES, SH * RES);
    const l = new Line2(g, m); l.computeLineDistances(); l.renderOrder = 3;
    (grp as unknown as THREE.Group).add(l);
  });
  lineCache.set(key, grp);
  return grp;
};
const IndiaBorder: React.FC = () => {
  const layers = useMemo(() => [
    fatLine("in0", geo.indiaRings, 0.004, "#1f6dff", 15, 0.14, true),
    fatLine("in1", geo.indiaRings, 0.004, "#2f8fff", 7, 0.35, true),
    fatLine("in2", geo.indiaRings, 0.005, "#9fe0ff", 2.2, 1, false),
  ], []);
  return <>{layers.map((l, i) => <primitive key={i} object={l} />)}</>;
};

// ---------------------------------------------------------------- extruded state slab
const geomCache = new Map<string, THREE.ExtrudeGeometry>();
const slabGeom = (name: string) => {
  if (geomCache.has(name)) return geomCache.get(name)!;
  const i = stInfo(name);
  const shapes = i.st.poly.map((poly) => {
    const sh = new THREE.Shape(poly[0].map((p) => new THREE.Vector2(p[0] * U, -p[1] * U)));
    poly.slice(1).forEach((hole) => sh.holes.push(new THREE.Path(hole.map((p) => new THREE.Vector2(p[0] * U, -p[1] * U)))));
    return sh;
  });
  const g = new THREE.ExtrudeGeometry(shapes, { depth: 1, bevelEnabled: true, bevelThickness: 0.04, bevelSize: Math.min(0.02, i.size * 0.006), bevelSegments: 2, curveSegments: 4 });
  g.rotateX(-Math.PI / 2); // extrude axis -> +y
  geomCache.set(name, g);
  return g;
};
const matCache = new Map<string, THREE.Material>();
type SK = "red" | "dim" | "black" | "gold";
const slabMat = (kind: SK) => {
  if (!matCache.has(kind)) {
    const color = kind === "red" ? "#d10b10" : kind === "dim" ? "#4a080b" : kind === "gold" ? "#e3a417" : "#0c0c14";
    matCache.set(kind, new THREE.MeshPhysicalMaterial({ color, roughness: kind === "black" ? 0.5 : 0.32, metalness: 0.05, clearcoat: 0.7, clearcoatRoughness: 0.25, emissive: kind === "red" ? "#3a0002" : "#000000" }));
  }
  return matCache.get(kind)!;
};
const Slab: React.FC<{ name: string; lift: number; kind: SK; glow?: number }> = ({ name, lift, kind, glow = 0 }) => {
  const i = stInfo(name);
  const h = Math.max(0.002, i.h * lift);
  const outline = useMemo(() => fatLine("ol_" + name, i.st.poly.map((p) => p[0]), 0, "#ffffff", 3.4, 1, false), [name]);
  const m = slabMat(kind) as THREE.MeshPhysicalMaterial;
  return (
    <group>
      <mesh geometry={slabGeom(name)} material={glow > 0 ? new THREE.MeshPhysicalMaterial({ color: "#ff1a1a", emissive: "#ff0a0a", emissiveIntensity: glow, roughness: 0.3, clearcoat: 0.6 }) : m} scale={[1, h, 1]} castShadow receiveShadow />
      {kind !== "dim" ? <primitive object={outline} position={[0, h + 0.04 * Math.min(1, h * 30) + 0.002, 0]} /> : null}
    </group>
  );
};

// ---------------------------------------------------------------- characters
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
const Person: React.FC<{ id: string; pos: V3; s: number; rise: number; t: number; tProud: number; tShock?: number; yaw?: number; sink?: number }> = ({ id, pos, s, rise, t, tProud, tShock, yaw = 0, sink = 0.78 }) => {
  const c = CHARS.find((x) => x.id === id)!;
  const calm = poseOf(id, "calm"), proud = poseOf(id, "proud"), shock = poseOf(id, "shock");
  let p = mixPose(calm, proud, eio(seg(t, tProud, tProud + 0.35)));
  if (tShock !== undefined) p = mixPose(shock, p, eio(seg(t, tShock + 0.9, tShock + 1.3)));
  // idle life: breathing, head bob, blink
  p = { ...p, headYaw: p.headYaw + Math.sin(t * 1.3 + pos[0]) * 0.08, headPitch: p.headPitch + Math.sin(t * 2.1) * 0.03, spine: p.spine + Math.sin(t * 2.4) * 0.015 };
  if ((t * 1.7 + pos[0]) % 3.1 < 0.12) p.eyes = 0.05;
  const y = pos[1] - sink * s - (1 - rise) * 1.15 * s;
  return (
    <group position={[pos[0], y, pos[2]]} rotation={[0, yaw, 0]} scale={[s, s, s]}>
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

  // red / dim / black slabs
  const slabs: React.ReactNode[] = [];
  const blink = (t0: number) => (Math.floor((t - t0) / 0.12) % 2 === 0 ? 1 : 0);
  const focus = ph.kind === "state" ? ph.r : null;
  if (ph.kind === "hook" && t >= plan.hook.tX) UNIQUE.forEach((n, i) => { const t0 = plan.hook.tX + 0.1 + i * 0.12; if (t >= t0) slabs.push(<Slab key={n} name={n} kind="red" lift={0.45 * back(seg(t, t0, t0 + 0.25))} glow={t < t0 + 0.5 ? blink(t0) * 1.2 : 0} />); });
  if (ph.kind === "intro" && t >= plan.intro.tTitle + 0.4) UNIQUE.forEach((n, i) => { const t0 = plan.intro.tTitle + 0.45 + i * 0.3; if (t >= t0 && t < plan.intro.tEnd - 0.05) slabs.push(<Slab key={n} name={n} kind="red" lift={0.5 * back(seg(t, t0, t0 + 0.25))} />); });
  if (ph.kind === "card" || ph.kind === "state") {
    const cur = statesOf(ph.r);
    const dims = Array.from(new Set<string>(plan.ranks.slice(0, ph.i).flatMap(statesOf))).filter((n) => !cur.includes(n));
    dims.forEach((n) => slabs.push(<Slab key={n} name={n} kind="dim" lift={ph.kind === "state" ? 0.08 : 0.3} />));
    if (ph.kind === "card") slabs.push(<Slab key={ph.r.state} name={ph.r.state} kind="red" lift={0.35} glow={t < ph.r.tCard + 0.85 ? blink(ph.r.tCard) * 1.4 : 0} />);
    else {
      const r = ph.r;
      slabs.push(<Slab key={r.state} name={r.state} kind="red" lift={lerp(0.35, 1, back(seg(t, r.tName - 0.1, r.tName + 0.35)))} />);
      if (r.state2 && r.t2 !== undefined && t >= r.t2 + 0.3) slabs.push(<Slab key={r.state2} name={r.state2} kind="gold" lift={back(seg(t, r.t2 + 0.3, r.t2 + 0.7))} glow={t < r.t2 + 0.9 ? blink(r.t2 + 0.3) * 0.6 : 0} />);
    }
  }
  if (ph.kind === "outro") plan.outro.states.forEach((n, i) => { const t0 = plan.outro.tLight + i * 0.22; slabs.push(<Slab key={n} name={n} kind={t >= t0 ? "gold" : "red"} lift={t >= t0 ? lerp(0.6, 1.3, back(seg(t, t0, t0 + 0.35))) : 0.6} glow={t >= t0 && t < t0 + 0.6 ? blink(t0) * 0.7 : 0} />); });

  // characters
  const people: React.ReactNode[] = [];
  if (focus) {
    const i = stInfo(focus.state);
    const s = charScale(stateCam(focus.state).d);
    const tIn = focus.tName + 0.25;
    if (t >= tIn - 0.05) people.push(<Person key="p" id={focus.char} pos={[i.cx, i.h, i.cz]} s={s} rise={back(seg(t, tIn, tIn + 0.55))} t={t} tProud={tLockOf(focus)} />);
  }
  if (ph.kind === "intro") {
    const I = plan.intro; const out = seg(t, I.tTitle - 0.15, I.tTitle + 0.35);
    const s = charScale(WIDE.d * 0.92) * 0.9;
    people.push(<Person key="host" id={I.host} pos={[WIDE.T[0], 0, WIDE.T[2] - 0.6]} s={s} rise={back(seg(t, I.tHost, I.tHost + 0.6)) * (1 - eio(out))} t={t} tProud={I.tHost + 0.4} />);
  }
  if (ph.kind === "outro") {
    const s = charScale(neCam().d) * 0.55;
    const i = stInfo(plan.outro.states[0]);
    plan.outro.chars.forEach((id, k) => { const t0 = plan.outro.tLight + 0.15 + k * 0.3; const dx = (k - (plan.outro.chars.length - 1) / 2) * s * 0.75; if (t >= t0) people.push(<Person key={id} id={id} pos={[i.cx + dx, i.h * 1.3, i.cz]} s={s} yaw={-dx * 0.6 / s} rise={back(seg(t, t0, t0 + 0.4)) * (1 - seg(t, plan.outro.tEnd, plan.outro.tEnd + 0.4))} t={t} tProud={plan.outro.tCount} />); });
  }

  // which hi-res patch is under the camera
  const patches: React.ReactNode[] = [];
  const nearPatch = (() => {
    if (ph.kind === "outro") return plan.outro.states[0];
    if (ph.kind === "state") return ph.r.state;
    if (ph.kind === "card" && ph.i > 0) return patchOf(plan.ranks[ph.i - 1], t);
    return null;
  })();
  const po = clamp((WIDE.d * 0.7 - cam.d) / (WIDE.d * 0.3));
  if (nearPatch && TEX[nearPatch]) patches.push(<Ground key={nearPatch} id={nearPatch} patch o={po} />);
  if (ph.kind === "state" && ph.r.state2 && ph.r.t2 !== undefined && t >= ph.r.t2 - 0.3) { const id = ph.r.state + "+" + ph.r.state2; if (TEX[id]) patches.push(<Ground key={id} id={id} patch y={0.0025} o={po * seg(t, ph.r.t2 - 0.3, ph.r.t2 + 0.5)} />); }

  return (
    <>
      <hemisphereLight args={["#cfe0ff", "#1a1408", 0.9]} />
      <ambientLight intensity={0.25} />
      <primitive object={sun} />
      <primitive object={sun.target} />
      <directionalLight position={[cam.T[0] - 4, 3, cam.T[2] - 6]} intensity={1.2} color="#7fb4ff" />
      <Ground id="base" />
      {patches}
      <IndiaBorder />
      {slabs}
      {people}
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
  const hitT = [plan.hook.tX, plan.outro.tCount, plan.outro.tLight, ...plan.ranks.map((r) => r.tCard + 0.08), ...plan.ranks.filter((r) => r.t2 !== undefined).map((r) => r.t2! + 0.3)];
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
        {/* grade: vignette + subtle top/bottom darkening for text legibility */}
        <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 46%, rgba(0,0,0,0) 48%, rgba(0,0,12,0.62) 100%)" }} />
        <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(0,0,10,0.45) 0%, rgba(0,0,0,0) 22%, rgba(0,0,0,0) 62%, rgba(0,0,10,0.5) 100%)" }} />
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

const goldTxt = (size: number): React.CSSProperties => ({ ...anton(size, "#ffd23a"), WebkitTextStroke: `${Math.round(size / 14)}px #1a1000`, paintOrder: "stroke", textShadow: "0 10px 30px rgba(0,0,0,0.75)" });
const Pin: React.FC<{ x: number; y: number; text: string; k: number; label?: string; color?: string }> = ({ x, y, text, k, label, color = "#ff2b2b" }) => (
  <div style={{ position: "absolute", left: x, top: y, transform: `translate(-50%, -100%) scale(${k})`, transformOrigin: "50% 100%", display: "flex", flexDirection: "column", alignItems: "center", opacity: clamp(k * 3) }}>
    <div style={{ background: "rgba(6,8,24,0.88)", border: `3px solid ${color}`, borderRadius: 16, padding: "6px 18px 8px", display: "flex", flexDirection: "column", alignItems: "center", boxShadow: "0 8px 24px rgba(0,0,0,0.55)" }}>
      {label ? <div style={{ fontFamily: "PoppinsB", fontSize: 22, letterSpacing: 3, color }}>{label}</div> : null}
      <div style={{ ...anton(44), whiteSpace: "nowrap" }}>{text}</div>
    </div>
    <div style={{ width: 4, height: 70, background: `linear-gradient(${color}, rgba(255,255,255,0.9))` }} />
    <div style={{ width: 22, height: 22, borderRadius: 11, background: color, border: "4px solid #fff", marginTop: -6, boxShadow: `0 0 18px ${color}` }} />
  </div>
);
const Coins: React.FC<{ t: number }> = ({ t }) => (
  <>
    {Array.from({ length: 26 }, (_, i) => {
      const x = ((i * 389) % 1000) + 40, d = (i * 0.137) % 1.1, sp = 900 + ((i * 71) % 500);
      const y = -120 + (t - d) * sp; if (t < d) return null;
      return <div key={i} style={{ position: "absolute", left: x, top: y, width: 74, height: 74, borderRadius: 37, background: "radial-gradient(circle at 35% 30%, #fff2a8, #f2b81c 55%, #a86c00)", border: "4px solid #8a5600", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "PoppinsB", fontSize: 40, color: "#7a4a00", transform: `rotateY(${t * 300 + i * 40}deg) rotate(${i * 23}deg)`, boxShadow: "0 8px 18px rgba(0,0,0,0.5)" }}>₹</div>;
    })}
  </>
);

const Overlay: React.FC<{ t: number; ph: Phase; cam: Cam }> = ({ t, ph, cam }) => {
  const els: React.ReactNode[] = [];
  if (ph.kind === "hook") {
    const H = plan.hook;
    if (t >= H.tQ) els.push(<Coins key="coins" t={t - H.tQ} />);
    if (t >= H.tQ) H.q.forEach((line, i) => {
      const s = slam(t, H.tQ + i * 0.35); const up = eio(seg(t, H.tX - 0.2, H.tX + 0.1));
      els.push(<Center key={"q" + i} y={300 + i * 140 - up * 120} s={s.s * lerp(1, 0.78, up)} o={s.o} blur={s.blur}><div style={{ ...anton(i === 0 ? 112 : 128, i === 0 ? "#fff" : "#ffd23a"), textShadow: hardShadow }}>{line}</div></Center>);
    });
    if (t >= H.tX) {
      const s = slam(t, H.tX);
      els.push(<Center key="x" y={500} s={s.s} o={s.o} blur={s.blur} rot={-3}><div style={{ ...anton(150, "#ff2b2b"), WebkitTextStroke: "6px #fff", paintOrder: "stroke", textShadow: hardShadow }}>{H.x}</div></Center>);
      UNIQUE.forEach((n, i) => {
        const t0 = H.tX + 0.1 + i * 0.12; if (t < t0) return;
        const si = stInfo(n); const [sx, sy] = project(cam, [si.cx, si.h * 0.5, si.cz]);
        els.push(<div key={"qm" + n} style={{ position: "absolute", left: sx - 24, top: sy - 110, ...anton(96, "#ffd23a"), textShadow: hardShadow, transform: `scale(${back(seg(t, t0, t0 + 0.3))}) rotate(${Math.sin(t * 6 + i) * 10}deg)` }}>?</div>);
      });
    }
  }
  if (ph.kind === "intro") {
    const I = plan.intro;
    if (t < I.tSource) {
      const k = back(seg(t, I.tHost + 0.2, I.tHost + 0.6));
      els.push(<Center key="b" y={300} s={k} o={clamp(k)}>
        <div style={{ display: "flex", alignItems: "center", gap: 18, background: "rgba(5,8,30,0.82)", border: "3px solid #3fa9ff", borderRadius: 26, padding: "20px 38px", boxShadow: "0 0 40px rgba(63,169,255,0.55)" }}>
          <span style={{ ...anton(96, "#ffd23a") }}>{I.brand[0]}</span><span style={{ ...anton(96) }}>{I.brand[1]}</span>
        </div></Center>);
    } else if (t < I.tTitle) {
      const k = back(seg(t, I.tSource, I.tSource + 0.4));
      els.push(<Center key="s" y={300} s={k} o={clamp(k)}>
        <div style={{ background: "rgba(255,255,255,0.94)", borderRadius: 24, padding: "22px 40px", display: "flex", alignItems: "center", gap: 26, boxShadow: "0 14px 40px rgba(0,0,0,0.5)" }}>
          <div style={{ width: 82, height: 100, background: "#b8860b", borderRadius: 10, position: "relative" }}>{[0, 1, 2, 3].map((i) => <div key={i} style={{ position: "absolute", left: 14, top: 18 + i * 18, width: i === 3 ? 34 : 54, height: 7, background: "#fff", borderRadius: 4 }} />)}</div>
          <div><div style={{ fontFamily: "PoppinsB", fontSize: 50, color: "#0b1030", lineHeight: 1.05 }}>{I.source[0]}</div><div style={{ fontFamily: "PoppinsS", fontSize: 34, color: "#3a4060" }}>{I.source[1]}</div></div>
        </div></Center>);
    } else {
      I.title.forEach((line, i) => {
        const t0 = I.tTitle + 0.15 + i * 0.22; const s = slam(t, t0); const out = seg(t, I.tEnd - 0.35, I.tEnd);
        els.push(<Center key={"t" + i} y={260 + i * 150} s={s.s} o={s.o * (1 - out)} blur={s.blur}><div style={{ ...anton(i === 0 ? 170 : 116, i === 0 ? "#ffd23a" : "#fff"), textShadow: hardShadow }}>{line}</div></Center>);
      });
    }
  }
  if (ph.kind === "card") {
    const r = ph.r;
    const s = slam(t, r.tCard + 0.08);
    els.push(<Center key="c" y={420} s={s.s} o={s.o} blur={s.blur}><div style={{ ...anton(r.n === 1 ? 230 : 200, r.n === 1 ? "#ffd23a" : "#fff"), textShadow: hardShadow }}>NO.{String(r.n).padStart(2, "0")}</div></Center>);
    if (t >= r.tPerson - 0.05) { const k = slam(t, r.tPerson - 0.05); els.push(<Center key="nm" y={1290} s={k.s} o={k.o} blur={k.blur}><div style={goldTxt(r.name.length > 16 ? 92 : 118)}>{r.name}</div></Center>); }
    if (t >= r.tTag - 0.05) { const k = back(seg(t, r.tTag - 0.05, r.tTag + 0.3)); els.push(<Center key="tg" y={1415} s={k} o={clamp(k)}><div style={{ fontFamily: "PoppinsB", fontSize: 40, color: "#fff", letterSpacing: 2, background: "rgba(6,8,24,0.75)", borderRadius: 12, padding: "6px 22px", textShadow: hardShadow }}>{r.tag}</div></Center>); }
  }
  if (ph.kind === "state") {
    const r = ph.r;
    const dual = r.state2 && r.t2 !== undefined && t >= r.t2 + 0.3;
    const s = slam(t, r.tName + 0.05);
    els.push(<Center key="chip" y={190} s={s.s} o={s.o}><div style={{ ...anton(58, "#0b0b14"), background: r.winner ? "#ffd23a" : "#fff", borderRadius: 14, padding: "8px 22px" }}>NO.{String(r.n).padStart(2, "0")}</div></Center>);
    if (!dual) els.push(<Center key="st" y={315} s={s.s} o={s.o} blur={s.blur}><div style={{ ...anton(r.state.length > 10 ? 110 : 126), textShadow: hardShadow }}>{r.state.toUpperCase()}</div></Center>);
    else {
      const k = slam(t, r.t2! + 0.3);
      const big = (r.state + r.state2!).length > 16 ? 70 : 84;
      els.push(<Center key="st2" y={315} s={k.s} o={k.o} blur={k.blur}><div style={{ display: "flex", alignItems: "center", gap: 18 }}><span style={{ ...anton(big), textShadow: hardShadow }}>{r.state.toUpperCase()}</span><span style={{ ...anton(big, "#ffd23a"), textShadow: hardShadow }}>➜</span><span style={{ ...anton(big, "#ffd23a"), textShadow: hardShadow }}>{r.state2!.toUpperCase()}</span></div></Center>);
    }
    // name + tag stay at the bottom
    els.push(<Center key="nm" y={1290}><div style={goldTxt(r.name.length > 16 ? 92 : 118)}>{r.name}</div></Center>);
    els.push(<Center key="tg" y={1415}><div style={{ fontFamily: "PoppinsB", fontSize: 40, color: "#fff", letterSpacing: 2, background: "rgba(6,8,24,0.75)", borderRadius: 12, padding: "6px 22px", textShadow: hardShadow }}>{r.tag}</div></Center>);
    // map pins
    const i1 = stInfo(r.state); const [x1, y1] = project(cam, [i1.cx, i1.h, i1.cz]);
    const kp = back(seg(t, r.tName + 0.55, r.tName + 0.85));
    if (t >= r.tName + 0.55) els.push(<Pin key="p1" x={clamp(x1 + 230, 150, SW - 150)} y={y1 + 30} text={r.city} label={r.label1} k={kp} />);
    if (r.state2 && r.t2 !== undefined && t >= r.t2 + 0.1) {
      const i2 = stInfo(r.state2); const [x2, y2] = project(cam, [i2.cx, i2.h, i2.cz]);
      const kd = eio(seg(t, r.t2 + 0.1, r.t2 + 0.8));
      const mx = (x1 + x2) / 2 + (y2 - y1) * 0.25, my = (y1 + y2) / 2 - Math.abs(x2 - x1) * 0.25 - 60;
      const len = 2000;
      els.push(<svg key="arc" width={SW} height={SH} style={{ position: "absolute", left: 0, top: 0 }}>
        <path d={`M ${x1} ${y1} Q ${mx} ${my} ${x2} ${y2}`} stroke="rgba(0,0,0,0.5)" strokeWidth={14} fill="none" strokeDasharray={`${len * kd} ${len}`} />
        <path d={`M ${x1} ${y1} Q ${mx} ${my} ${x2} ${y2}`} stroke="#ffd23a" strokeWidth={8} fill="none" strokeLinecap="round" strokeDasharray={`${len * kd} ${len}`} />
        {kd > 0.98 ? <circle cx={x2} cy={y2} r={16} fill="#ffd23a" stroke="#fff" strokeWidth={4} /> : null}
      </svg>);
      if (t >= r.t2 + 0.5) els.push(<Pin key="p2" x={clamp(x2, 150, SW - 150)} y={y2 - 14} text={r.city2!} label={r.label2} color="#ffd23a" k={back(seg(t, r.t2 + 0.5, r.t2 + 0.8))} />);
    }
    if (r.winner && t >= tLockOf(r)) els.push(<Confetti key="cf" t={t - tLockOf(r)} />);
  }
  if (ph.kind === "outro") {
    const O = plan.outro;
    const out = seg(t, O.tEnd, O.tEnd + 0.4);
    if (t >= O.t + 0.1 && t < O.tCount) { const s = slam(t, O.t + 0.1); els.push(<Center key="ib" y={330} s={s.s} o={s.o * (1 - seg(t, O.tCount - 0.2, O.tCount))} blur={s.blur}><div style={{ ...anton(96), textShadow: hardShadow }}>SABSE INTERESTING BAAT...</div></Center>); }
    if (t >= O.tLight + 0.3 && t < O.tEnd + 0.4) {
      const k = back(seg(t, O.tLight + 0.3, O.tLight + 0.7));
      const ranks = plan.ranks.filter((r) => O.chars.includes(r.char)).sort((a, b) => a.n - b.n);
      els.push(<Center key="nn" y={1330} s={k} o={clamp(k) * (1 - out)}><div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14 }}>
        {ranks.map((r) => <div key={r.n} style={{ display: "flex", alignItems: "center", gap: 16 }}><span style={{ ...anton(54, "#0b0b14"), background: r.n === 1 ? "#ffd23a" : "#fff", borderRadius: 12, padding: "4px 16px" }}>NO.{r.n}</span><span style={goldTxt(76)}>{r.name}</span></div>)}
      </div></Center>);
    }
    if (t >= O.tCount) {
      const s = slam(t, O.tCount);
      els.push(<Center key="big" y={300} s={s.s} o={s.o * (1 - out)} blur={s.blur}><div style={{ ...anton(220, "#ffd23a"), textShadow: hardShadow }}>{O.big}</div></Center>);
      els.push(<Center key="lb" y={450} s={s.s} o={s.o * (1 - out)}><div style={{ ...anton(96), textShadow: hardShadow }}>{O.label}</div></Center>);
      els.push(<Confetti key="cf" t={t - O.tCount} />);
    }
  }
  return <>{els}</>;
};
void Img; void bustSrc;

const Confetti: React.FC<{ t: number }> = ({ t }) => {
  const cols = ["#ffd23a", "#3dff3d", "#ff3b3b", "#3fa9ff", "#ffffff"];
  return (
    <>
      {Array.from({ length: 90 }, (_, i) => {
        const a = (i * 137.5) % 360, sp = 500 + ((i * 53) % 400);
        const x = 540 + Math.cos((a * Math.PI) / 180) * sp * Math.min(t, 1.2) * 1.1;
        const y = 700 + Math.sin((a * Math.PI) / 180) * sp * Math.min(t, 1.2) * 0.8 + 420 * t * t;
        return <div key={i} style={{ position: "absolute", left: x, top: y, width: 18, height: 10, background: cols[i % 5], transform: `rotate(${a + t * 600}deg) rotateX(${t * 400 + i * 20}deg)`, opacity: clamp(2.6 - t) }} />;
      })}
    </>
  );
};
