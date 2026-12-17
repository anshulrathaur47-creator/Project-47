// Shared building blocks for 3D story reels, so a new reel only writes its story (actors, timeline, cameras).
// See ../CATALOG.md for how to use each piece.
import * as THREE from "three";
import { useMemo } from "react";
import { useThree } from "@react-three/fiber";
import { AbsoluteFill } from "remotion";
import { Branch, HPose, SkyEnv, SkyPreset, barkTex, canvasTex, dirtTex, lerp, mudTex, plainMat, rng, sunDir, useGrass, useLeaves } from "./Real";

// ------------------------------------------------------------------ vectors
export type V = [number, number, number];
export const lerp3 = (a: V, b: V, k: number): V => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
export const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const yawTo = (a: V, b: V) => Math.atan2(b[0] - a[0], b[2] - a[2]);
/** rotate a local offset by a yaw (models face +z at yaw 0) */
export const rotY = (v: V, y: number): V => [v[0] * Math.cos(y) + v[2] * Math.sin(y), v[1], -v[0] * Math.sin(y) + v[2] * Math.cos(y)];
/** a hop / throw / flight from a to b with height h */
export const arc = (a: V, b: V, k: number, h: number): V => add(lerp3(a, b, k), [0, Math.sin(Math.PI * k) * h, 0]);

// ------------------------------------------------------------------ people helpers
export type Act = { pos: V; yaw: number; p: HPose; lie?: number; s?: number; show?: boolean };
/** world position of a Human's head (standing, sitting, or lying on its back) */
export const headOf = (a: Act): V => {
  const s = a.s ?? 1;
  if ((a.lie ?? 0) > 0.5) return add(a.pos, rotY([0, 0.13 * s, -1.6 * s], a.yaw));
  const hip = lerp(0.88, 0.2, a.p.sit); const f = 0.72 * Math.sin(a.p.spine + a.p.headPitch * 0.15) * s; const up = (hip + 0.72 * Math.cos(a.p.spine)) * s;
  return add(a.pos, rotY([0, up, f], a.yaw));
};

// ------------------------------------------------------------------ camera
export type Cam = { pos: V; target: V; fov: number; roll?: number; near?: number };
export const CameraRig: React.FC<{ cam: Cam }> = ({ cam }) => {
  const { camera } = useThree(); const c = camera as THREE.PerspectiveCamera;
  c.position.set(...cam.pos); c.fov = cam.fov; c.near = cam.near ?? 0.02; c.far = 2000;
  c.up.set(Math.sin(cam.roll ?? 0), Math.cos(cam.roll ?? 0), 0); c.lookAt(new THREE.Vector3(...cam.target)); c.updateProjectionMatrix();
  return null;
};
/** camera in front of a face: d = distance, side, up offsets in the face's frame */
export const faceCam = (head: V, yaw: number, d: number, side = 0.2, up = 0, fov = 34): Cam => ({ pos: add(head, rotY([side, up, d], yaw)), target: add(head, [0, -0.05, 0]), fov });

// ------------------------------------------------------------------ soft contact shadow (fast mode, no shadow maps)
let SHADOW_TEX: THREE.Texture | null = null;
const shadowTex = () => { if (SHADOW_TEX) return SHADOW_TEX; const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d")!; const g = x.createRadialGradient(64, 64, 4, 64, 64, 62); g.addColorStop(0, "rgba(0,0,0,0.55)"); g.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = g; x.fillRect(0, 0, 128, 128); SHADOW_TEX = new THREE.CanvasTexture(c); return SHADOW_TEX; };
export const Blob: React.FC<{ at: V; sx: number; sz?: number; yaw?: number; o?: number; y?: number }> = ({ at, sx, sz, yaw = 0, o = 0.6, y = 0 }) => (
  <mesh position={[at[0], y + 0.008, at[2]]} rotation={[-Math.PI / 2, 0, yaw]} scale={[sx, sz ?? sx, 1]} renderOrder={1}><planeGeometry args={[1, 1]} /><meshBasicMaterial map={shadowTex()} transparent opacity={o} depthWrite={false} /></mesh>
);

// ------------------------------------------------------------------ lighting presets
export const PRESETS: Record<string, SkyPreset> = {
  morn: { sunElev: 20, sunAz: 110, turbidity: 4, rayleigh: 1.5, exposure: 0.52, env: 0.95 },
  day: { sunElev: 35, sunAz: 140, turbidity: 4, rayleigh: 1.8, exposure: 0.5, env: 0.95 },
  noon: { sunElev: 50, sunAz: 140, turbidity: 3, rayleigh: 2.0, exposure: 0.48, env: 0.95 },
  golden: { sunElev: 18, sunAz: 200, turbidity: 6, rayleigh: 2.2, exposure: 0.56, env: 0.9 },
  eve: { sunElev: 9, sunAz: 240, turbidity: 7, rayleigh: 2.6, exposure: 0.55, env: 0.85 },
  sunset: { sunElev: 3, sunAz: 195, turbidity: 9, rayleigh: 3.2, exposure: 0.6, env: 0.8 },
  gloom: { sunElev: 14, sunAz: 70, turbidity: 16, rayleigh: 0.8, exposure: 0.42, env: 0.6 },
  sunsetN: { sunElev: 4, sunAz: 12, turbidity: 9, rayleigh: 3.2, exposure: 0.6, env: 0.8 },
  eveN: { sunElev: 9, sunAz: 30, turbidity: 7, rayleigh: 2.6, exposure: 0.55, env: 0.85 },
  night: { sunElev: 4, sunAz: 70, turbidity: 18, rayleigh: 0.5, exposure: 0.26, env: 0.32 },
};
/** sky + image light + sun + fill for an outdoor preset (use inside the 3D scene) */
export const OutdoorLight: React.FC<{ name: keyof typeof PRESETS | string; shadows?: boolean; focus?: V }> = ({ name, shadows = false, focus = [0, 0, 0] }) => {
  const preset = PRESETS[name] ?? PRESETS.day; const nm = String(name).replace(/N$/, ""); name = nm;
  const { gl } = useThree(); gl.shadowMap.enabled = shadows;
  const sd = sunDir(preset);
  const warm = name === "night" ? "#8aa4e0" : name === "sunset" ? "#ff9a66" : name === "eve" ? "#ffc088" : name === "golden" ? "#ffd090" : "#fff4e6";
  const sun = useMemo(() => { const l = new THREE.DirectionalLight(); l.castShadow = true; l.shadow.mapSize.set(2048, 2048); const c = l.shadow.camera; c.left = -8; c.right = 8; c.top = 8; c.bottom = -8; c.near = 1; c.far = 80; l.shadow.bias = -0.0004; l.shadow.normalBias = 0.02; return l; }, []);
  sun.castShadow = shadows; sun.position.set(focus[0] + sd.x * 25, Math.max(4, sd.y * 25), focus[2] + sd.z * 25); sun.target.position.set(...focus); sun.target.updateMatrixWorld();
  sun.intensity = name === "night" ? 0.55 : name === "sunset" ? 2.0 : name === "eve" ? 2.4 : 2.8; sun.color.set(warm);
  return (
    <>
      <SkyEnv preset={preset} name={String(name)} />
      <fog attach="fog" args={[name === "night" ? "#141a2c" : name === "sunset" ? "#d89a80" : name === "eve" ? "#d8b498" : "#c8d4d8", 18, 110]} />
      <ambientLight intensity={name === "night" ? 0.12 : 0.3} />
      <hemisphereLight args={[name === "sunset" ? "#f0b0a0" : name === "night" ? "#5a70b0" : "#c8d8f0", name === "night" ? "#1a1a24" : "#4a4a30", name === "night" ? 0.35 : 0.7]} />
      <primitive object={sun} /><primitive object={sun.target} />
      <directionalLight position={[2, 4, -12]} intensity={name === "night" ? 0.25 : 0.8} color={name === "night" ? "#7a90d0" : "#fff0e0"} />
    </>
  );
};

// ------------------------------------------------------------------ river scene: near bank z > -0.4, water to z = -9, far bank beyond
export const WY = -0.12;
const waveBump = () => canvasTex("riverbump", 512, (x, n, r) => {
  const img = x.createImageData(n, n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const u = (i / n) * Math.PI * 2, v = (j / n) * Math.PI * 2;
    const h = 0.5 + 0.18 * Math.sin(u * 3 + Math.sin(v * 2) * 1.5) + 0.14 * Math.sin(v * 5 + u * 2) + 0.08 * Math.sin(u * 11 - v * 7) + 0.05 * (r() - 0.5);
    const c = Math.max(0, Math.min(255, h * 255)); const o = (j * n + i) * 4; img.data[o] = img.data[o + 1] = img.data[o + 2] = c; img.data[o + 3] = 255; }
  x.putImageData(img, 0, 0);
}, [60, 16], false);
/** banks, opaque shader water (hides what is under it), reeds, grass, far trees. glow = golden emissive water 0..1 */
export const River: React.FC<{ t: number; glow?: number; clear?: [number, number][] }> = ({ t, glow = 0, clear = [] }) => {
  const uni = useMemo(() => ({ uTime: { value: 0 } }), []); uni.uTime.value = t;
  const water = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ color: "#1e3a34", roughness: 0.12, metalness: 0.3, bumpMap: waveBump(), bumpScale: 0.5, emissive: new THREE.Color("#ffb020"), emissiveIntensity: 0 });
    m.onBeforeCompile = (sh) => { sh.uniforms.uTime = uni.uTime; sh.vertexShader = "uniform float uTime;\n" + sh.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
        float wx = position.x; float wz = -position.y; transformed.z += 0.018 * sin(0.9 * wx + 0.9 * uTime) + 0.012 * sin(1.3 * wz - 0.7 * uTime + 1.3);`); };
    return m;
  }, [uni]);
  water.emissiveIntensity = glow; const bm = water.bumpMap; if (bm) bm.offset.set(t * 0.006, t * 0.002);
  const ground = useMemo(() => new THREE.MeshStandardMaterial({ map: dirtTex(40, "#7a6c46"), roughness: 1, color: "#ffffff" }), []);
  const mud = useMemo(() => new THREE.MeshStandardMaterial({ map: dirtTex(60, "#5a4e34"), roughness: 0.8, color: "#ffffff" }), []);
  const bark = useMemo(() => new THREE.MeshStandardMaterial({ map: barkTex(1, 3), roughness: 0.95, color: "#ffffff" }), []);
  const far = useLeaves([{ c: [-5.5, 4.2, -13], r: 2.2, n: 260 }, { c: [2.8, 4.8, -14.5], r: 2.6, n: 300 }, { c: [9.5, 4.0, -12.5], r: 2.1, n: 240 }], 72, 0.5);
  const grass = useGrass(1300, 31, (r) => { const x = -8 + r() * 16, z = 0.1 + r() * 8; for (const [cx, cz] of clear) if (Math.hypot(x - cx, z - cz) < 0.6) return null; return [x, z]; }, 0.3, "#7a9040");
  const farGrass = useGrass(600, 32, (r) => [-9 + r() * 18, -9.2 - r() * 5], 0.32, "#86983e");
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 29.6]} material={ground} receiveShadow><planeGeometry args={[160, 60]} /></mesh>
      <mesh rotation={[-Math.PI / 2 + 0.45, 0, 0]} position={[0, -0.24, -0.85]} material={mud} receiveShadow><planeGeometry args={[160, 1.1]} /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -39.5]} material={ground}><planeGeometry args={[160, 61]} /></mesh>
      <mesh rotation={[-Math.PI / 2 - 0.45, 0, 0]} position={[0, -0.24, -8.55]} material={mud}><planeGeometry args={[160, 1.1]} /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, WY, -4.7]} material={water} receiveShadow><planeGeometry args={[160, 9.6, 220, 40]} /></mesh>
      <primitive object={grass} /><primitive object={farGrass} /><primitive object={far} />
      {Array.from({ length: 36 }, (_, k) => { const r = rng(400 + k); const x = -8 + r() * 16, z = r() < 0.5 ? -0.45 + r() * 0.2 : -9.0 - r() * 0.3; if (clear.some(([cx]) => Math.abs(x - cx) < 0.8)) return null;
        return <group key={"rd" + k} position={[x, -0.05, z]} rotation={[0.08 * Math.sin(t * 1.3 + k), r() * 6, 0.08 * Math.cos(t * 1.1 + k)]}>{[0, 1, 2].map((j) => <mesh key={j} position={[(j - 1) * 0.04, 0.35, 0]} rotation={[0, 0, (j - 1) * 0.15]}><coneGeometry args={[0.012, 0.75 + j * 0.1, 4]} /><meshStandardMaterial color="#6a8238" roughness={0.9} /></mesh>)}</group>; })}
      {[[-5.5, -13], [2.8, -14.5], [9.5, -12.5]].map(([x, z], k) => <mesh key={"ft" + k} position={[x, 1.6, z]} material={bark}><cylinderGeometry args={[0.2, 0.32, 3.4, 10]} /></mesh>)}
      {[[-60, -90, 30], [10, -110, 42], [70, -85, 30], [-90, 20, 36], [90, 30, 34]].map(([x, z, r], k) => <mesh key={"hill" + k} position={[x, -r * 0.72, z]} scale={[r * 1.6, r, r]} material={plainMat("#5a6e40", 1)}><sphereGeometry args={[1, 24, 12]} /></mesh>)}
    </group>
  );
};
/** expanding ripple rings: list of [x, z, age 0..1] */
export const Ripples: React.FC<{ rings: [number, number, number][]; night?: boolean }> = ({ rings, night }) => (
  <>{rings.map(([x, z, a], k) => <mesh key={"rp" + k} position={[x, WY + 0.02, z]} rotation={[-Math.PI / 2, 0, 0]} scale={0.12 + a * 1.1}><ringGeometry args={[0.92, 1, 40]} /><meshBasicMaterial color={night ? "#a8b8d8" : "#e8f0f0"} transparent opacity={0.45 * (1 - a)} depthWrite={false} /></mesh>)}</>
);
/** a climbable tree: trunk at `at`, plus branches [from height, to point] */
export const Tree: React.FC<{ at: V; h?: number; branches?: [number, V][] }> = ({ at, h = 3.4, branches = [] }) => {
  const bark = useMemo(() => new THREE.MeshStandardMaterial({ map: barkTex(1, 3), roughness: 0.95, color: "#ffffff" }), []);
  return <group>
    <Branch a={[at[0], -0.1, at[2]]} b={[at[0] + 0.05, h, at[2]]} r0={0.26} r1={0.14} m={bark} />
    {branches.map(([y, b], k) => <Branch key={k} a={[at[0], y, at[2]]} b={b} r0={0.1} r1={0.045} m={bark} />)}
  </group>;
};
export const groundMat = () => new THREE.MeshStandardMaterial({ map: mudTex(2, "#8a8478"), roughness: 0.9, color: "#ffffff" });

// ------------------------------------------------------------------ 2D overlays: subtitles, grades, flashes (put outside ThreeCanvas)
export type Sub = [number, number, string];
export type Grade = "normal" | "sepia" | "memory" | "night" | "golden" | "slowmo";
export const gradeFilter = (g: Grade, frame: number) => {
  const flick = 0.94 + 0.06 * Math.sin(frame * 2.7) * Math.sin(frame * 1.3);
  return g === "sepia" ? `sepia(0.6) saturate(0.7) contrast(1.12) brightness(${flick})` : g === "memory" ? "sepia(0.28) saturate(1.2) brightness(1.06)"
    : g === "golden" ? "sepia(0.2) saturate(1.35) brightness(1.08)" : g === "night" ? "saturate(0.88) contrast(1.06)" : g === "slowmo" ? "saturate(0.75) contrast(1.1)" : "saturate(1.06) contrast(1.05)";
};
/** dip = brief darken on these cut times; flashes = white flash times; end = video length (s) */
export const Overlay: React.FC<{ t: number; frame: number; subs: Sub[]; grade: Grade; cuts?: number[]; flashes?: number[]; blackDips?: number[]; end: number; rewind?: boolean; shake?: number }> = ({ t, frame, subs, grade, cuts = [], flashes = [], blackDips = [], end, rewind, shake = 0 }) => {
  const sub = subs.find(([a, b]) => t >= a && t < b);
  let dip = 0; for (const c of cuts) dip = Math.max(dip, 1 - Math.abs(t - c) / 0.08);
  const white = Math.max(0, ...flashes.map((f) => 1 - Math.abs(t - f) / 0.12));
  const black = Math.max(0, ...blackDips.map((f) => 1 - Math.abs(t - f) / 0.3));
  const fade = Math.min(Math.min(1, t / 0.4), Math.min(1, (end - t) / 1.6));
  return (
    <>
      {grade === "sepia" ? <><AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(0,0,0,0) 40%, rgba(30,18,8,0.7) 100%)" }} />{Array.from({ length: 3 }, (_, k) => { const r = rng(frame * 7 + k); return r() < 0.5 ? <div key={k} style={{ position: "absolute", left: r() * 1080, top: 0, width: 2, height: 1920, background: "rgba(40,30,20,0.35)" }} /> : null; })}</> : null}
      {grade === "memory" ? <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(255,220,160,0.12) 30%, rgba(120,70,20,0.45) 100%)" }} /> : null}
      {grade === "night" ? <AbsoluteFill style={{ background: "rgba(20,40,90,0.16)", mixBlendMode: "multiply" }} /> : null}
      {grade === "slowmo" ? <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(0,0,0,0) 45%, rgba(60,0,0,0.5) 100%)", opacity: 0.6 + 0.4 * Math.abs(Math.sin(t * 4.5)) }} /> : null}
      {rewind ? <div style={{ position: "absolute", top: 140, left: 80, fontSize: 70, color: "rgba(255,255,255,0.9)", fontFamily: "sans-serif", fontWeight: 900, letterSpacing: -8 }}>◀◀</div> : null}
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(0,0,0,0) 58%, rgba(0,0,0,0.4) 100%)" }} />
      {sub ? <div style={{ position: "absolute", top: 1300, left: 60, right: 60, textAlign: "center", fontFamily: "'Noto Serif Devanagari', serif", fontWeight: 700, fontSize: 54, lineHeight: 1.4, color: "#faf6ee", WebkitTextStroke: "3px #0c0e18", paintOrder: "stroke fill", textShadow: "0 4px 14px rgba(0,0,0,0.75)" }}>{sub[2]}</div> : null}
      <AbsoluteFill style={{ backgroundColor: "#fff", opacity: Math.max(white * 0.85, shake * 0.6) }} />
      <AbsoluteFill style={{ backgroundColor: "#000", opacity: Math.max(1 - fade, dip * 0.35, black) }} />
    </>
  );
};
/** CSS transform for the 3D layer: film jitter in sepia, shake on impacts, wobble on rewind */
export const layerTransform = (frame: number, grade: Grade, rewind = false, shake = 0) =>
  grade === "sepia" ? `translate(${(Math.sin(frame * 7.1) * 2) | 0}px, ${(Math.sin(frame * 3.3) * 2) | 0}px)` : rewind ? `translateX(${(Math.sin(frame * 11) * 8) | 0}px)` : shake > 0 ? `translate(${(Math.sin(frame * 13) * 16 * shake) | 0}px, ${(Math.sin(frame * 17) * 11 * shake) | 0}px)` : "none";
