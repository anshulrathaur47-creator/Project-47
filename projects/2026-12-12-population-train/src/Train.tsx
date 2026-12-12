// Fact by Anshul: agar India ke 145 crore log ek hi train mein baith jaayein. Own 3D designs, VO-only audio.
import React, { useMemo } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import { AbsoluteFill, Audio, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";
import { Human, hRest, HLook } from "./Real";

const FPS = 30;
export const DUR = 77.33;
export const DURATION = Math.round(DUR * FPS);
const RES = 4 / 3;
const SW = 1080, SH = 1920;
const GOLD = "#ffc94a", CREAM = "#f4ead6", RED = "#e5161f";

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const eio = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const eout = (k: number) => 1 - Math.pow(1 - k, 3);
const back = (k: number) => { const c1 = 1.9, c3 = c1 + 1; return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2); };
type V3 = [number, number, number];
const hash = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const lv = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// beats (Whisper word times)
const T = { brand: 7.72, coach: 10.9, calc: 17.2, ruler: 26.3, join: 30.74, km: 33.5, earth: 38.44, moon: 45.7, eng: 54.5, phatak: 59.94, gen: 69.94, outro: 75.6 };

// ---------------------------------------------------------------- textures
const texCache = new Map<string, THREE.CanvasTexture>();
const ctex = (key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, rep?: [number, number]) => {
  const hit = texCache.get(key); if (hit) return hit;
  const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
  texCache.set(key, t); return t;
};
// LHB-style sleeper side (own livery: grey body, maroon window band, yellow pin stripe)
const coachSide = (emis: boolean) => ctex("cs" + emis, 1024, 144, (g) => {
  const W = 1024, H = 144;
  g.fillStyle = emis ? "#000" : "#d6d6d0"; g.fillRect(0, 0, W, H);
  if (!emis) {
    g.fillStyle = "#8f1d22"; g.fillRect(0, 40, W, 58);
    g.fillStyle = "#f2c230"; g.fillRect(0, 100, W, 4);
    g.fillStyle = "#4a4a4a"; g.fillRect(0, H - 12, W, 12);
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(0,0,0,${0.03 + hash(i) * 0.04})`; g.fillRect(hash(i * 3) * W, 0, 2 + hash(i * 5) * 30, H); }
  }
  for (let i = 0; i < 11; i++) { const x = 80 + i * 78; g.fillStyle = emis ? "#fff" : "#1b2733"; g.fillRect(x, 50, 54, 38); if (!emis) { g.fillStyle = "rgba(160,200,230,0.35)"; g.fillRect(x + 4, 52, 16, 34); } }
  for (const x of [14, W - 58]) { g.fillStyle = emis ? "#000" : "#5b5b58"; g.fillRect(x, 26, 44, 104); g.fillStyle = emis ? "#fff" : "#1b2733"; g.fillRect(x + 12, 40, 20, 26); }
});
// old general coach (ICF blue, barred windows)
const genSide = () => ctex("gs", 1024, 144, (g) => {
  const W = 1024, H = 144;
  g.fillStyle = "#2b4f8f"; g.fillRect(0, 0, W, H);
  g.fillStyle = "#e9dfb8"; g.fillRect(0, 96, W, 6);
  g.fillStyle = "#3a3a3a"; g.fillRect(0, H - 10, W, 10);
  for (let i = 0; i < 12; i++) { const x = 80 + i * 72; g.fillStyle = "#121820"; g.fillRect(x, 40, 48, 44); g.fillStyle = "#9aa3ad"; for (let b = 0; b < 5; b++) g.fillRect(x + 4 + b * 10, 40, 2, 44); }
  for (const x of [14, W - 58]) { g.fillStyle = "#121820"; g.fillRect(x, 26, 44, 108); }
  g.fillStyle = "#e9dfb8"; g.font = "bold 22px Anton"; g.textAlign = "center"; g.fillText("GENERAL  ·  सामान्य", W / 2, 124);
});
const engSide = () => ctex("es", 1024, 180, (g) => {
  const W = 1024, H = 180;
  g.fillStyle = "#c4271f"; g.fillRect(0, 0, W, H);
  g.fillStyle = "#f1efe8"; g.fillRect(0, 96, W, 22);
  g.fillStyle = "#f2c230"; g.fillRect(0, 122, W, 6);
  g.fillStyle = "#3a3a3a"; g.fillRect(0, H - 14, W, 14);
  for (let i = 0; i < 6; i++) { g.fillStyle = "#7a1712"; g.fillRect(250 + i * 90, 30, 60, 50); for (let k = 0; k < 6; k++) { g.fillStyle = "#5a0f0c"; g.fillRect(254 + i * 90, 34 + k * 8, 52, 3); } }
  g.fillStyle = "#1b2733"; g.fillRect(W - 90, 28, 60, 50); g.fillRect(30, 28, 60, 50);
});
const engFront = () => ctex("ef", 256, 290, (g) => {
  g.fillStyle = "#c4271f"; g.fillRect(0, 0, 256, 290);
  g.fillStyle = "#1b2733"; g.fillRect(24, 40, 208, 80);
  g.fillStyle = "rgba(160,200,230,0.4)"; g.fillRect(30, 46, 60, 68);
  g.fillStyle = "#f1efe8"; g.fillRect(0, 158, 256, 26);
  g.fillStyle = "#fff8c0"; for (const x of [40, 216]) { g.beginPath(); g.arc(x, 220, 14, 0, 7); g.fill(); }
  g.fillStyle = "#3a3a3a"; g.fillRect(0, 270, 256, 20);
});
const fieldTex = () => ctex("field", 1024, 1024, (g) => {
  const cols = ["#6f8a3c", "#8a9a48", "#a29554", "#5f7f36", "#9aa45a", "#7c8c40", "#b0a060"];
  for (let i = 0; i < 64; i++) { g.fillStyle = cols[Math.floor(hash(i) * cols.length)]; g.fillRect((i % 8) * 128, Math.floor(i / 8) * 128, 128, 128); }
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${hash(i) > 0.5 ? "40,50,20" : "200,190,120"},0.12)`; g.fillRect(hash(i * 3) * 1024, hash(i * 7) * 1024, 2 + hash(i) * 6, 1 + hash(i * 2) * 5); }
  g.strokeStyle = "rgba(60,50,30,0.5)"; g.lineWidth = 3; for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(i * 128, 0); g.lineTo(i * 128, 1024); g.stroke(); g.beginPath(); g.moveTo(0, i * 128); g.lineTo(1024, i * 128); g.stroke(); }
}, [400, 400]);
const moonTex = () => ctex("moon", 1024, 512, (g) => {
  g.fillStyle = "#9a9894"; g.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(70,70,72,${0.25 + hash(i) * 0.3})`; g.beginPath(); g.ellipse(hash(i * 3) * 1024, 80 + hash(i * 5) * 350, 40 + hash(i * 7) * 110, 30 + hash(i * 9) * 70, 0, 0, 7); g.fill(); }
  for (let i = 0; i < 400; i++) { const x = hash(i * 11) * 1024, y = hash(i * 13) * 512, r = 2 + Math.pow(hash(i * 17), 3) * 22; g.fillStyle = "rgba(50,50,52,0.35)"; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.strokeStyle = "rgba(220,220,215,0.35)"; g.lineWidth = 1.5; g.beginPath(); g.arc(x - 1, y - 1, r, 3.6, 5.6); g.stroke(); }
});
const glowTex = () => ctex("glow", 128, 128, (g) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.25, "rgba(255,255,255,0.55)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); });
const labelTex = (txt: string, fg = "#111", bg = "#ffc94a") => ctex("lab" + txt + bg, 512, 160, (g) => { g.fillStyle = bg; g.beginPath(); g.roundRect(8, 8, 496, 144, 24); g.fill(); g.fillStyle = fg; g.textAlign = "center"; g.font = "112px Anton"; g.fillText(txt, 256, 124); });
const roadTex = () => ctex("road", 256, 512, (g) => { g.fillStyle = "#4a4a4c"; g.fillRect(0, 0, 256, 512); for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(${hash(i) > 0.5 ? 20 : 120},${hash(i) > 0.5 ? 20 : 120},${hash(i) > 0.5 ? 20 : 120},0.25)`; g.fillRect(hash(i * 3) * 256, hash(i * 5) * 512, 3, 3); } g.fillStyle = "#e8e2c8"; for (let y = 0; y < 512; y += 128) g.fillRect(122, y, 12, 64); }, [1, 6]);
const stripeTex = () => ctex("stripe", 512, 32, (g) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? "#f4f2ec" : "#d4161c"; g.fillRect(i * 64, 0, 64, 32); } });
const starTex = () => ctex("stars", 2048, 1024, (g) => { g.fillStyle = "#02030a"; g.fillRect(0, 0, 2048, 1024); for (let i = 0; i < 2600; i++) { const b = Math.pow(hash(i * 3.3), 6); g.fillStyle = `rgba(255,255,255,${0.25 + b * 0.75})`; const s = 0.6 + b * 2.4; g.fillRect(hash(i * 1.7) * 2048, hash(i * 2.9) * 1024, s, s); } });

// ---------------------------------------------------------------- materials / geometry
const mats = new Map<string, THREE.Material>();
const M = <Q extends THREE.Material>(key: string, make: () => Q) => { if (!mats.has(key)) mats.set(key, make()); return mats.get(key)! as Q; };
const std = (key: string, color: string, o: Partial<THREE.MeshStandardMaterialParameters> = {}) => M(key, () => new THREE.MeshStandardMaterial({ color, roughness: 0.7, metalness: 0.05, ...o }));
const G = {
  box: new THREE.BoxGeometry(1, 1, 1),
  sph: new THREE.SphereGeometry(1, 18, 12),
  cap: new THREE.CapsuleGeometry(0.5, 1, 4, 10),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 16),
  coach: new THREE.BoxGeometry(23.5, 3.3, 3.1),
  eng: new THREE.BoxGeometry(19, 3.5, 3.1),
  bogie: new THREE.BoxGeometry(2.8, 0.75, 2.5),
  under: new THREE.BoxGeometry(17, 0.4, 2.6),
  sleeper: new THREE.BoxGeometry(0.26, 0.12, 2.7),
};
const coachMats = (night: boolean) => {
  const side = M("coachSide" + night, () => new THREE.MeshStandardMaterial({ map: coachSide(false), emissiveMap: coachSide(true), emissive: new THREE.Color(night ? "#ffd9a0" : "#000000"), emissiveIntensity: night ? 1.2 : 0, roughness: 0.45, metalness: 0.25 }));
  const end = std("coachEnd", "#9a9a94"), roof = std("coachRoof", "#8c8f92", { roughness: 0.5, metalness: 0.4 }), dark = std("dark", "#26282b");
  return [end, end, roof, dark, side, side];
};
const genMats = () => { const side = M("genSide", () => new THREE.MeshStandardMaterial({ map: genSide(), roughness: 0.6, metalness: 0.15 })); const end = std("genEnd", "#24406f"), roof = std("genRoof", "#6f7276"), dark = std("dark", "#26282b"); return [end, end, roof, dark, side, side]; };
const engMats = () => { const side = M("engSide", () => new THREE.MeshStandardMaterial({ map: engSide(), roughness: 0.45, metalness: 0.3 })); const front = M("engFront", () => new THREE.MeshStandardMaterial({ map: engFront(), roughness: 0.45, metalness: 0.3, emissiveMap: engFront(), emissive: new THREE.Color("#000") })); return [front, std("engBack", "#a3211a"), std("engRoof", "#55585c", { metalness: 0.5, roughness: 0.4 }), std("dark", "#26282b"), side, side]; };

type It = { p: V3; s?: V3; r?: V3; c?: string };
const _o = new THREE.Object3D(); const _c = new THREE.Color();
const Inst: React.FC<{ id: string; geo: THREE.BufferGeometry; mat: THREE.Material | THREE.Material[]; items: It[]; max: number }> = ({ id, geo, mat, items, max }) => {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const mesh = useMemo(() => { const m = new THREE.InstancedMesh(geo, mat, max); m.frustumCulled = false; return m; }, [id]);
  const n = Math.min(items.length, max);
  for (let i = 0; i < n; i++) {
    const it = items[i]; _o.position.set(...it.p); _o.rotation.set(...(it.r ?? [0, 0, 0])); _o.scale.set(...(it.s ?? [1, 1, 1])); _o.updateMatrix(); mesh.setMatrixAt(i, _o.matrix);
    if (it.c) { _c.set(it.c); mesh.setColorAt(i, _c); }
  }
  mesh.count = n; mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  return <primitive object={mesh} />;
};
const B: React.FC<{ s: V3; p: V3; m: THREE.Material; r?: V3 }> = ({ s, p, m, r }) => <mesh position={p} rotation={r ?? [0, 0, 0]} scale={s} geometry={G.box} material={m} />;
const Glow: React.FC<{ p: V3; s: number; c: string; o?: number }> = ({ p, s, c, o = 1 }) => (
  <sprite position={p} scale={[s, s, 1]}><spriteMaterial map={glowTex()} color={c} transparent opacity={o} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>
);

// ---------------------------------------------------------------- people (instanced, simple)
type Pp = { p: V3; yaw?: number; c: string; skin: string; hair: string; s?: number; pop?: number; sit?: boolean };
const SKINS = ["#c68e62", "#a8714a", "#8a5a3a", "#d8a47a", "#b57d55", "#6e4630"];
const CLOTH = ["#d23a3a", "#2f6fd0", "#e8b630", "#3aa060", "#f2f2ec", "#7a3aa0", "#e86a2a", "#2a2a2e", "#d84a8a", "#3a9ab0", "#a0522d", "#f5d0a0"];
const HAIRS = ["#151010", "#1f1712", "#2a1d14", "#0c0c0c", "#5a5a5a"];
const People: React.FC<{ id: string; list: Pp[] }> = ({ id, list }) => {
  const body: It[] = [], head: It[] = [], hair: It[] = [];
  for (const q of list) {
    const k = q.pop ?? 1; if (k <= 0.001) continue;
    const s = (q.s ?? 1) * k, yaw = q.yaw ?? 0;
    const by = q.sit ? 0.82 : 0.78, bh = q.sit ? 0.42 : 0.66, hy = q.sit ? 1.38 : 1.62;
    const off = (dz: number): [number, number] => [Math.sin(yaw) * dz, Math.cos(yaw) * dz];
    body.push({ p: [q.p[0], q.p[1] + by * s, q.p[2]], s: [0.44 * s, bh * s, 0.34 * s], r: [0, yaw, 0], c: q.c });
    head.push({ p: [q.p[0], q.p[1] + hy * s, q.p[2]], s: [0.13 * s, 0.15 * s, 0.13 * s], c: q.skin });
    const [hx, hz] = off(-0.025 * s);
    hair.push({ p: [q.p[0] + hx, q.p[1] + (hy + 0.04) * s, q.p[2] + hz], s: [0.137 * s, 0.12 * s, 0.137 * s], c: q.hair });
  }
  const mb = std("ppl", "#ffffff", { roughness: 0.85 });
  return <>
    <Inst id={id + "b"} geo={G.cap} mat={mb} items={body} max={list.length} />
    <Inst id={id + "h"} geo={G.sph} mat={std("pplh", "#ffffff", { roughness: 0.6 })} items={head} max={list.length} />
    <Inst id={id + "r"} geo={G.sph} mat={std("pplr", "#ffffff", { roughness: 0.9 })} items={hair} max={list.length} />
  </>;
};
const rndPerson = (i: number, p: V3, extra: Partial<Pp> = {}): Pp => ({ p, yaw: (hash(i * 9.1) - 0.5) * 1.2, c: CLOTH[Math.floor(hash(i * 3.7) * CLOTH.length)], skin: SKINS[Math.floor(hash(i * 5.3) * SKINS.length)], hair: HAIRS[Math.floor(hash(i * 7.9) * HAIRS.length)], s: 0.92 + hash(i * 2.2) * 0.16, ...extra });

// ---------------------------------------------------------------- train pieces
const COACH_PITCH = 24.1;
const CoachRow: React.FC<{ id: string; n: number; x0: number; z?: number; mats: THREE.Material[]; sway?: number; t?: number }> = ({ id, n, x0, z = 0, mats: ms, sway = 0, t = 0 }) => {
  const body: It[] = [], bog: It[] = [], und: It[] = [];
  for (let i = 0; i < n; i++) {
    const x = x0 - i * COACH_PITCH; const rz = sway * Math.sin(t * 7 + i * 1.3) * 0.004;
    body.push({ p: [x, 2.8, z], r: [rz, 0, 0] });
    und.push({ p: [x, 0.95, z] });
    bog.push({ p: [x + 8.4, 0.72, z] }, { p: [x - 8.4, 0.72, z] });
  }
  return <>
    <Inst id={id + "c"} geo={G.coach} mat={ms} items={body} max={n} />
    <Inst id={id + "u"} geo={G.under} mat={std("dark", "#26282b")} items={und} max={n} />
    <Inst id={id + "g"} geo={G.bogie} mat={std("bogie", "#1c1d1f", { metalness: 0.5 })} items={bog} max={n * 2} />
  </>;
};
const Engine: React.FC<{ x: number; z?: number; lights?: number }> = ({ x, z = 0, lights = 0 }) => (
  <group position={[x, 0, z]}>
    <mesh position={[0, 2.9, 0]} geometry={G.eng} material={engMats()} />
    <B s={[1.6, 2.2, 3.0]} p={[10.2, 2.4, 0]} m={std("engNose", "#c4271f", { roughness: 0.45, metalness: 0.3 })} />
    <B s={[17, 0.4, 2.6]} p={[0, 0.95, 0]} m={std("dark", "#26282b")} />
    <B s={[3.2, 0.75, 2.5]} p={[6.5, 0.72, 0]} m={std("bogie", "#1c1d1f", { metalness: 0.5 })} />
    <B s={[3.2, 0.75, 2.5]} p={[-6.5, 0.72, 0]} m={std("bogie", "#1c1d1f", { metalness: 0.5 })} />
    <B s={[3, 0.25, 2]} p={[-2, 4.75, 0]} m={std("panto", "#3a3c40", { metalness: 0.7 })} />
    {lights > 0 ? <><Glow p={[11.1, 1.9, 1.0]} s={2.5 * lights} c="#fff6c8" /><Glow p={[11.1, 1.9, -1.0]} s={2.5 * lights} c="#fff6c8" /><pointLight position={[13, 2, 0]} intensity={60 * lights} distance={40} color="#fff2c8" /></> : null}
  </group>
);
/** engine front at frontX, coaches behind toward -x */
const TrainSet: React.FC<{ id: string; n: number; frontX: number; z?: number; night?: boolean; lights?: number }> = ({ id, n, frontX, z = 0, night = false, lights = 0 }) => (
  <>
    <Engine x={frontX - 10.6} z={z} lights={lights} />
    <CoachRow id={id} n={n} x0={frontX - 21.2 - 0.6 - 11.75} z={z} mats={coachMats(night)} />
  </>
);
const Track: React.FC<{ id: string; x0: number; x1: number; z?: number; sx0?: number; sx1?: number }> = ({ id, x0, x1, z = 0, sx0, sx1 }) => {
  const a = sx0 ?? x0, b = sx1 ?? x1; const sl: It[] = [];
  for (let x = a; x < b && sl.length < 1500; x += 0.66) sl.push({ p: [x, 0.36, z] });
  const L = x1 - x0, cx = (x0 + x1) / 2;
  return <>
    <B s={[L, 0.3, 4]} p={[cx, 0.15, z]} m={std("ballast", "#6d665e", { roughness: 1 })} />
    <Inst id={id + "sl"} geo={G.sleeper} mat={std("sleeper", "#5a5650", { roughness: 0.9 })} items={sl} max={1500} />
    <B s={[L, 0.16, 0.09]} p={[cx, 0.5, z + 0.84]} m={std("rail", "#b8b8b8", { metalness: 0.9, roughness: 0.3 })} />
    <B s={[L, 0.16, 0.09]} p={[cx, 0.5, z - 0.84]} m={std("rail", "#b8b8b8", { metalness: 0.9, roughness: 0.3 })} />
  </>;
};

// ---------------------------------------------------------------- sets
// 1) night platform with crowd, train arriving
const crowd: Pp[] = Array.from({ length: 640 }, (_, i) => rndPerson(i, [-70 + hash(i * 1.3) * 140, 1.1, 4.4 + hash(i * 2.7) * 6.4], { yaw: -Math.PI / 2 + (hash(i * 9.1) - 0.5) * 1.6 })).filter((q) => Math.hypot(q.p[0] - 21, q.p[2] - 8) > 5.5);
const Platform: React.FC<{ t: number }> = ({ t }) => {
  const front = lerp(-160, 46, eout(seg(t, 0.4, 7.2)));
  const pil: It[] = []; for (let x = -76; x <= 76; x += 9) pil.push({ p: [x, 3.6, 9.6], s: [0.35, 5, 0.35] });
  const lamps: It[] = []; for (let x = -76; x <= 76; x += 6) lamps.push({ p: [x, 5.9, 7.2], s: [3.2, 0.08, 0.3] });
  return <>
    <ambientLight intensity={0.35} color="#8090c0" />
    <hemisphereLight args={["#5a6aa0", "#20180f", 0.5]} />
    <pointLight position={[30, 5.5, 7]} intensity={260} distance={40} color="#ffe2b0" />
    <pointLight position={[0, 5.5, 7]} intensity={260} distance={40} color="#ffe2b0" />
    <pointLight position={[-30, 5.5, 7]} intensity={260} distance={40} color="#ffe2b0" />
    <directionalLight position={[20, 30, 40]} intensity={0.35} color="#9fb0ff" />
    <B s={[800, 0.1, 400]} p={[0, -0.05, 0]} m={std("nightGround", "#1d1c1a", { roughness: 1 })} />
    <Track id="pt" x0={-400} x1={200} sx0={-120} sx1={120} />
    <B s={[160, 1.1, 7.2]} p={[0, 0.55, 7.6]} m={std("plat", "#7d776c", { roughness: 0.9 })} />
    <B s={[160, 0.04, 0.3]} p={[0, 1.12, 4.2]} m={std("platEdge", "#e8c22a", { roughness: 0.6 })} />
    <B s={[160, 0.2, 8]} p={[0, 6.1, 7.6]} m={std("canopy", "#3a3d42", { metalness: 0.4 })} />
    <Inst id="pil" geo={G.box} mat={std("pillar", "#596068", { metalness: 0.3 })} items={pil} max={40} />
    <Inst id="lamps" geo={G.box} mat={M("lampM", () => new THREE.MeshBasicMaterial({ color: "#fff1cc" }))} items={lamps} max={40} />
    <People id="crowd" list={crowd} />
    <TrainSet id="ptr" n={14} frontX={front} night lights={1} />
  </>;
};
// 2) daytime countryside: a very long train
const dayTrainX = (t: number) => (t < T.coach ? 40 + 22 * (t - T.brand) : 40 + 22 * (T.coach - T.brand));
const Country: React.FC<{ t: number; camY: number }> = ({ t, camY }) => {
  const fx = dayTrainX(t);
  const many = camY > 60 ? 1700 : 260;
  return <>
    <hemisphereLight args={["#cfe4ff", "#6a5a3a", 1.0]} />
    <directionalLight position={[300, 400, 200]} intensity={2.2} color="#fff1dc" />
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-20000, 0, 0]}><planeGeometry args={[60000, 60000]} /><meshStandardMaterial map={fieldTex()} roughness={1} /></mesh>
    <Track id="ct" x0={-45000} x1={2000} sx0={fx - 260} sx1={fx + 60} />
    <TrainSet id="ctr" n={many} frontX={fx} />
    {/* tree clumps */}
    <Inst id="trees" geo={G.sph} mat={std("tree", "#3f6a2c", { roughness: 1 })} items={Array.from({ length: 600 }, (_, i) => { const x = fx + 400 - hash(i * 1.9) * 9000; const z = (hash(i * 3.1) > 0.5 ? 1 : -1) * (14 + hash(i * 4.3) * 900); const s = 4 + hash(i * 5.7) * 7; return { p: [x, s * 0.7, z] as V3, s: [s, s * 0.9, s] as V3 }; })} max={600} />
  </>;
};
// 3) cutaway coach (roof off), 80 seats filling
const seats: { p: V3; yaw: number }[] = (() => {
  const out: { p: V3; yaw: number }[] = [];
  for (let b = 0; b < 10; b++) {
    const xb = 10.4 - b * 2.3;
    for (const z of [-1.15, -0.62, -0.09]) { out.push({ p: [xb + 0.62, 0, z], yaw: -Math.PI / 2 }); out.push({ p: [xb - 0.62, 0, z], yaw: Math.PI / 2 }); }
    out.push({ p: [xb + 0.55, 0, 1.12], yaw: -Math.PI / 2 }); out.push({ p: [xb - 0.55, 0, 1.12], yaw: Math.PI / 2 });
  }
  return out.sort((a, b) => b.p[0] - a.p[0]);
})();
const Cutaway: React.FC<{ t: number }> = ({ t }) => {
  const benches: It[] = [], backs: It[] = [];
  for (let b = 0; b < 10; b++) {
    const xb = 10.4 - b * 2.3;
    benches.push({ p: [xb + 0.62, 0.68, -0.62], s: [0.55, 0.12, 1.55] }, { p: [xb - 0.62, 0.68, -0.62], s: [0.55, 0.12, 1.55] }, { p: [xb + 0.55, 0.68, 1.12], s: [0.5, 0.12, 0.55] }, { p: [xb - 0.55, 0.68, 1.12], s: [0.5, 0.12, 0.55] });
    backs.push({ p: [xb + 0.95, 1.25, -0.62], s: [0.1, 1.1, 1.55] }, { p: [xb - 0.95, 1.25, -0.62], s: [0.1, 1.1, 1.55] }, { p: [xb + 0.85, 1.25, 1.12], s: [0.1, 1.1, 0.55] }, { p: [xb - 0.85, 1.25, 1.12], s: [0.1, 1.1, 0.55] });
    backs.push({ p: [xb, 2.1, -1.05], s: [1.7, 0.06, 0.7] }); // upper berth
  }
  const ppl: Pp[] = seats.map((s, i) => rndPerson(i + 900, [s.p[0], 0.18, s.p[2]], { yaw: s.yaw, sit: true, pop: back(seg(t, 13.9 + i * 0.033, 13.9 + i * 0.033 + 0.25)) }));
  return <>
    <hemisphereLight args={["#fff4e4", "#5a5048", 0.9]} />
    <directionalLight position={[20, 30, 14]} intensity={2.0} color="#fff3e0" />
    <pointLight position={[4, 5, 0]} intensity={120} distance={30} color="#fff0d8" />
    <B s={[200, 0.1, 200]} p={[0, -0.6, 0]} m={std("studio", "#2a2f3a", { roughness: 1 })} />
    <B s={[23.5, 0.3, 3.1]} p={[0, 0, 0]} m={std("floor", "#8a8478", { roughness: 0.8 })} />
    <B s={[23.5, 2.3, 0.08]} p={[0, 1.3, 1.55]} m={std("wall", "#d9d4c8")} />
    <B s={[23.5, 2.3, 0.08]} p={[0, 1.3, -1.55]} m={std("wall", "#d9d4c8")} />
    <B s={[23.5, 0.5, 0.1]} p={[0, 1.6, 1.6]} m={std("wallBand", "#8f1d22")} />
    <B s={[23.5, 0.5, 0.1]} p={[0, 1.6, -1.6]} m={std("wallBand", "#8f1d22")} />
    <B s={[0.08, 2.3, 3.1]} p={[-11.75, 1.3, 0]} m={std("wall", "#d9d4c8")} />
    <Inst id="benches" geo={G.box} mat={std("berth", "#2f5aa8", { roughness: 0.6 })} items={benches} max={40} />
    <Inst id="backs" geo={G.box} mat={std("berthB", "#264a8c", { roughness: 0.6 })} items={backs} max={50} />
    <People id="seated" list={ppl} />
  </>;
};
// 4) Earth with the train wrapping 10.6 times
const LAPS = 10.6;
const spiralGeo = (() => {
  const pts: THREE.Vector3[] = []; const N = 2400;
  for (let i = 0; i <= N; i++) { const u = i / N; const th = u * LAPS * Math.PI * 2; const la = lerp(-0.95, 0.95, u); const r = 1.014; pts.push(new THREE.Vector3(r * Math.cos(la) * Math.cos(th), r * Math.sin(la), -r * Math.cos(la) * Math.sin(th))); }
  const curve = new THREE.CatmullRomCurve3(pts); return { geo: new THREE.TubeGeometry(curve, 2400, 0.0065, 6, false), curve };
})();
const IMG = new Map<string, THREE.Texture>();
const IMG_FILES = ["earth_atmos_2048.jpg", "earth_lights_2048.png", "earth_clouds_1024.png"];
const earthMat = () => M("earth", () => { const map = IMG.get("earth_atmos_2048.jpg")!; map.colorSpace = THREE.SRGBColorSpace; const lights = IMG.get("earth_lights_2048.png")!; lights.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshStandardMaterial({ map, emissiveMap: lights, emissive: new THREE.Color("#ffcf8a"), emissiveIntensity: 0.9, roughness: 0.85, metalness: 0 }); });
const cloudMat = () => M("clouds", () => { const map = IMG.get("earth_clouds_1024.png")!; return new THREE.MeshStandardMaterial({ map, alphaMap: map, transparent: true, opacity: 0.55, depthWrite: false }); });
const Stars: React.FC = () => <mesh><sphereGeometry args={[400, 32, 16]} /><meshBasicMaterial map={starTex()} side={THREE.BackSide} depthWrite={false} fog={false} /></mesh>;
const EarthBody: React.FC<{ t: number; spin?: number }> = ({ t, spin = 0.05 }) => (
  <group rotation={[0.41, t * spin, 0]}>
    <mesh geometry={G.sph} material={earthMat()} />
    <mesh scale={1.008} geometry={G.sph} material={cloudMat()} />
  </group>
);
const EarthSet: React.FC<{ t: number }> = ({ t }) => {
  const p = eio(seg(t, 38.9, 43.6));
  const geo = spiralGeo.geo; const total = geo.index ? geo.index.count : 0; geo.setDrawRange(0, Math.floor((total * p) / 6) * 6);
  const head = spiralGeo.curve.getPointAt(Math.max(0.0005, p));
  return <>
    <ambientLight intensity={0.06} />
    <directionalLight position={[5, 2, 4]} intensity={2.6} color="#fff6ea" />
    <Stars />
    <group rotation={[0.41, 0, 0]}>
      <group rotation={[0, t * 0.05, 0]}>
        <mesh geometry={G.sph} material={earthMat()} />
        <mesh scale={1.008} geometry={G.sph} material={cloudMat()} />
      </group>
      <group rotation={[0, (38.44 + (t - 38.44) * 0.3) * 0.05, 0]}>
        <mesh geometry={geo}><meshBasicMaterial color="#ffb02e" toneMapped={false} /></mesh>
        {p > 0 && p < 1 ? <Glow p={[head.x, head.y, head.z]} s={0.22} c="#ffd27a" /> : null}
      </group>
    </group>
    <Glow p={[0, 0, -0.3]} s={2.9} c="#4a8cff" o={0.45} />
  </>;
};
// 5) Earth to Moon (true scale: R=1, moon at 60.3 R); train 66.8 R long
const MOON_Y = 60.3, TRAIN_END = 60.3 + 6.6;
const moonTip = (t: number) => 1 + (MOON_Y - 1) * eio(seg(t, 46.2, 51.5)) + (TRAIN_END - MOON_Y) * eout(seg(t, 52.4, 54.0));
const MoonSet: React.FC<{ t: number }> = ({ t }) => {
  const tip = moonTip(t);
  const len = Math.max(0.01, tip - 1);
  return <>
    <ambientLight intensity={0.05} />
    <directionalLight position={[6, 2, 5]} intensity={2.6} color="#fff6ea" />
    <Stars />
    <group scale={2.6}><EarthBody t={t} /></group>
    <Glow p={[0, 0, -0.2]} s={9} c="#4a8cff" o={0.55} />
    <mesh position={[0, MOON_Y, 0]} scale={3}><sphereGeometry args={[1, 32, 20]} /><meshStandardMaterial map={moonTex()} emissiveMap={moonTex()} emissive="#ffffff" emissiveIntensity={0.35} roughness={1} /></mesh>
    <Glow p={[0, MOON_Y, -0.1]} s={11} c="#d8d8ff" o={0.4} />
    <mesh position={[0.9 + tip * 0.03, 1 + len / 2, 0]} scale={[0.05 + tip * 0.006, len, 0.05 + tip * 0.006]} geometry={G.cyl}><meshBasicMaterial color="#ffb02e" toneMapped={false} /></mesh>
    <Glow p={[0.9 + tip * 0.03, tip, 0]} s={0.6 + tip * 0.06} c="#ffd27a" />
    {t > 52.4 ? <mesh position={[0.9 + tip * 0.03, MOON_Y, 0]} scale={[5, 0.05 + tip * 0.002, 0.05]} geometry={G.box}><meshBasicMaterial color="#ffffff" toneMapped={false} transparent opacity={0.7} /></mesh> : null}
  </>;
};
// 6) field of engines
const Engines: React.FC<{ t: number }> = ({ t }) => {
  const items: It[] = [], noses: It[] = [];
  for (let r = 0; r < 60; r++) for (let c = 0; c < 70; c++) { const x = -c * 26 + (r % 2) * 6; const z = -r * 5.2; items.push({ p: [x, 2.9, z] }); noses.push({ p: [x + 10.2, 2.4, z], s: [1.6, 2.2, 3.0] }); }
  const pop = (i: number) => seg(t, 54.6 + i * 0.03, 54.9 + i * 0.03);
  return <>
    <hemisphereLight args={["#ffe6c8", "#5a4a3a", 0.9]} />
    <directionalLight position={[200, 160, 120]} intensity={2.4} color="#ffd9a8" />
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-600, 0, -150]}><planeGeometry args={[6000, 6000]} /><meshStandardMaterial color="#8a7a5e" roughness={1} /></mesh>
    <Inst id="engs" geo={G.eng} mat={engMats()} items={items.map((it, i) => (i < 12 ? { ...it, p: [it.p[0], 2.9 - 6 * (1 - eout(pop(i))), it.p[2]] as V3 } : it))} max={4200} />
    <Inst id="engn" geo={G.box} mat={std("engNose", "#c4271f", { roughness: 0.45, metalness: 0.3 })} items={noses} max={4200} />
    <Inst id="engu" geo={G.under} mat={std("dark", "#26282b")} items={items.map((it) => ({ p: [it.p[0], 0.95, it.p[2]] as V3 }))} max={4200} />
  </>;
};
// 7) railway phatak: endless train at 100 km/h, a man waits for months
const waiter: HLook = { skin: "#b57d55", hair: "#1a1410", hairStyle: "short", top: "#e8d27a", topStyle: "shirt", bottom: "#2e3a52", bottomStyle: "pants", moustache: "#1a1410", chappal: "plain" };
const Phatak: React.FC<{ t: number }> = ({ t }) => {
  const v = 27.8; const off = ((t - T.phatak) * v) % COACH_PITCH;
  const day = seg(t, 65.2, 69.5); const cyc = Math.cos(day * Math.PI * 2 * 5); const light = t < 65.2 ? 1 : lerp(0.25, 1, (cyc + 1) / 2);
  const p = hRest(); const lt = t - T.phatak;
  if (lt > 4.2 && lt < 6.2) { p.armL = [-1.2, -0.25]; p.elbowL = -1.6; p.headPitch = 0.35; p.brow = -0.4; }
  if (lt >= 6.2) { p.armL = [0.1, 0.1]; p.armR = [0.1, -0.1]; p.headPitch = 0.45; p.headRoll = 0.2; p.eyes = 0; p.mouth = 0.15; p.spine = 0.15; }
  else { p.headYaw = Math.sin(lt * 1.4) * 0.35; p.anger = seg(lt, 2, 4) * 0.5; }
  const look: HLook = lt > 7.2 ? { ...waiter, beard: "#2a2420", hair: "#3a3430" } : waiter;
  return <>
    <hemisphereLight args={["#d8e8ff", "#5a4a3a", 0.35 + 0.65 * light]} />
    <directionalLight position={[40, 60, 30]} intensity={2.4 * light} color="#fff1dc" />
    <ambientLight intensity={0.15} color="#8090c0" />
    <mesh rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[2000, 2000]} /><meshStandardMaterial map={fieldTex()} roughness={1} /></mesh>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 30]}><planeGeometry args={[7, 60]} /><meshStandardMaterial map={roadTex()} roughness={0.95} /></mesh>
    <Track id="ph" x0={-800} x1={800} sx0={-80} sx1={80} />
    <CoachRow id="phc" n={34} x0={400 + off} mats={coachMats(light < 0.6)} sway={1} t={t} />
    {[6.2, -6.2].map((z) => (
      <group key={z} position={[-4.4, 0, z]}>
        <B s={[0.5, 1.4, 0.5]} p={[0, 0.7, 0]} m={std("post", "#3a3a3a")} />
        <mesh position={[4.2, 1.15, 0]} scale={[8, 0.16, 0.16]} geometry={G.box}><meshStandardMaterial map={stripeTex()} roughness={0.6} /></mesh>
        <Glow p={[4.2, 1.15, 0.1]} s={0.6} c="#ff2a2a" o={0.6 + 0.4 * Math.sin(t * 9)} />
      </group>
    ))}
    <B s={[2.4, 2.6, 2.4]} p={[-7.5, 1.3, 8.5]} m={std("hut", "#d9c49a")} />
    <B s={[2.8, 0.2, 2.8]} p={[-7.5, 2.7, 8.5]} m={std("hutRoof", "#8f1d22")} />
    {/* scooter */}
    <group position={[-0.7, 0, 9.4]} rotation={[0, 0, 0]}>
      <B s={[0.5, 0.5, 1.5]} p={[0, 0.55, 0]} m={std("scoot", "#2a8a9a", { metalness: 0.3, roughness: 0.4 })} />
      <B s={[0.45, 0.12, 0.7]} p={[0, 0.88, 0.25]} m={std("seat", "#1a1a1a")} />
      <B s={[0.5, 0.9, 0.18]} p={[0, 0.75, -0.75]} m={std("scoot", "#2a8a9a", { metalness: 0.3, roughness: 0.4 })} />
      <mesh position={[0, 0.25, -0.65]} rotation={[0, 0, Math.PI / 2]} scale={[0.25, 0.12, 0.25]} geometry={G.cyl} material={std("tyre", "#111")} />
      <mesh position={[0, 0.25, 0.6]} rotation={[0, 0, Math.PI / 2]} scale={[0.25, 0.12, 0.25]} geometry={G.cyl} material={std("tyre", "#111")} />
    </group>
    <group position={[0.8, 0, 9.1]} rotation={[0, Math.PI, 0]}><Human look={look} p={p} /></group>
  </>;
};
// 8) crowded general coach
const roofPeople: Pp[] = Array.from({ length: 70 }, (_, i) => rndPerson(i + 3000, [10.5 - (i % 35) * 0.6 - 24.1 * Math.floor(i / 35) * 0, 4.45, (Math.floor(i / 35) ? 0.7 : -0.6) + (hash(i) - 0.5) * 0.3], { sit: true, yaw: Math.PI / 2 + (hash(i * 5) - 0.5) * 0.8 }));
const windowHeads: It[] = (() => { const o: It[] = []; for (let c = 0; c < 2; c++) for (let w = 0; w < 12; w++) for (let k = 0; k < 2; k++) { const x = -11.75 + (80 + w * 72 + 12 + k * 24) / 1024 * 23.5 - c * COACH_PITCH; o.push({ p: [x, 3.1 + hash(w * 7 + k) * 0.25, 1.38], s: [0.15, 0.17, 0.15], c: SKINS[Math.floor(hash(w * 3 + k + c) * SKINS.length)] }); } return o; })();
const General: React.FC<{ t: number }> = ({ t }) => {
  const doorP: Pp[] = [0, 1, 2].map((i) => rndPerson(i + 4000, [-10.9 + i * 0.25, 1.15 - i * 0.2, 1.75 + i * 0.25], { yaw: 0.3 }));
  const sway = Math.sin(t * 3) * 0.01;
  return <>
    <hemisphereLight args={["#fff2dc", "#6a5a3a", 1.0]} />
    <directionalLight position={[30, 40, 40]} intensity={2.3} color="#ffe8c8" />
    <mesh rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[2000, 2000]} /><meshStandardMaterial map={fieldTex()} roughness={1} /></mesh>
    <Track id="gt" x0={-400} x1={400} sx0={-70} sx1={40} />
    <group rotation={[sway, 0, 0]}>
      <CoachRow id="gc" n={3} x0={0} mats={genMats()} />
      <People id="roof" list={roofPeople.map((q, i) => ({ ...q, p: [q.p[0] - (i >= 35 ? 0 : 0), q.p[1], q.p[2]] as V3 }))} />
      <People id="door" list={doorP} />
      <Inst id="wh" geo={G.sph} mat={std("pplh", "#ffffff", { roughness: 0.6 })} items={windowHeads} max={64} />
    </group>
    <Engine x={23.5 / 2 + 0.6 + 10.6} />
  </>;
};

// ---------------------------------------------------------------- cameras
type Set = "platform" | "country" | "cutaway" | "earth" | "moon" | "engines" | "phatak" | "general";
type Cam = { set: Set; pos: V3; tgt: V3; fov: number; roll?: number };
const camAt = (t: number): Cam => {
  if (t < 4.4) { const k = eio(seg(t, 0, 4.4)); return { set: "platform", pos: lv([22, 3.6, 8.6], [19, 3.9, 8.0], k), tgt: lv([-30, 1.6, 5.0], [-30, 1.8, 3.0], k), fov: 42 }; }
  if (t < T.brand) { const k = eio(seg(t, 4.4, T.brand)); return { set: "platform", pos: lv([70, 9, 26], [64, 15, 30], k), tgt: lv([20, 2, 2], [10, 1, 0], k), fov: 40, roll: -0.04 }; }
  if (t < T.coach) { const fx = dayTrainX(t); const k = seg(t, T.brand, T.coach); return { set: "country", pos: [fx + 8 - 26 * k, 1.6, 9 - 2 * k], tgt: [fx - 30, 2.6, -1], fov: 46, roll: 0.03 }; }
  if (t < T.calc) { const k = eio(seg(t, T.coach, 13.6)); const k2 = seg(t, 13.6, T.calc); return { set: "cutaway", pos: lv([16, 9.5, 3.8], [14.6, 6.6, 0.4], k), tgt: lv([2, 0.5, -0.5], [-2 - 1.5 * k2, 0.6, 0], k), fov: 56 }; }
  const fx = dayTrainX(t);
  if (t < T.ruler) { const k = eio(seg(t, T.calc, 25.8)); return { set: "country", pos: [fx + lerp(12, 160, k), lerp(6, 260, k), lerp(14, 180, k)], tgt: [fx - lerp(20, 700, k), 2, 0], fov: 40 }; }
  if (t < T.join) { const k = eio(seg(t, T.ruler, T.join)); const cx = fx - 21.2 - 0.6 - 11.75; return { set: "country", pos: lv([cx + 20, 8, 15], [cx + 15, 6.5, 13], k), tgt: lv([cx - 3, 3, 0], [cx - 5, 3, 0], k), fov: 44 }; }
  if (t < T.earth) { const k = eio(seg(t, T.join, T.earth)); const h = Math.pow(10, lerp(Math.log10(8), Math.log10(2600), k)); return { set: "country", pos: [fx + 12 + h * 0.25, h, 14 + h * 0.55], tgt: [fx - h * 2.2, 2, 0], fov: 42 }; }
  if (t < T.moon) { const k = eio(seg(t, T.earth, T.moon)); const a = lerp(-0.4, 0.5, k); const d = lerp(5.2, 3.8, k); return { set: "earth", pos: [Math.sin(a) * d, lerp(1.6, 0.9, k), Math.cos(a) * d], tgt: [0, 0, 0], fov: 40 }; }
  if (t < T.eng) { const tip = moonTip(t); const top = Math.max(tip, 3); const span = top + 3.2; const d = Math.max(5, (span * 0.5) / Math.tan((20 * Math.PI) / 180) * 1.75); return { set: "moon", pos: [d * 0.32, span * 0.58 - 1.2, d], tgt: [0.4, span * 0.58 - 1.2, 0], fov: 40 }; }
  if (t < T.phatak) { const k = eio(seg(t, T.eng, T.phatak)); return { set: "engines", pos: lv([22, 4, 9], [60, 120, 90], k), tgt: lv([0, 2.6, -2], [-260, 0, -160], k), fov: 44 }; }
  if (t < T.gen) { const k = eio(seg(t, T.phatak, 63.2)); const k2 = eio(seg(t, 64.9, T.gen)); if (t < 64.95) return { set: "phatak", pos: lv([7, 2.4, 16.5], [4.2, 1.9, 13.6], k), tgt: lv([-1, 2.3, 3], [-0.5, 2.1, 4.5], k), fov: 46 };
    return { set: "phatak", pos: lv([4.2, 1.45, 6.9], [3.4, 1.5, 7.4], k2), tgt: [0.6, 1.5, 9.2], fov: 44 }; }
  const k = eio(seg(t, T.gen, DUR)); return { set: "general", pos: lv([13, 2.0, 10], [11, 5.5, 13], k), tgt: lv([-3, 3.4, 0], [-6, 3.8, 0], k), fov: 44 };
};

const Scene: React.FC<{ t: number; c: Cam }> = ({ t, c }) => {
  const { camera, scene, gl } = useThree();
  gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.05;
  const pc = camera as THREE.PerspectiveCamera;
  const space = c.set === "earth" || c.set === "moon";
  pc.position.set(...c.pos); pc.up.set(Math.sin(c.roll ?? 0), Math.cos(c.roll ?? 0), 0); pc.lookAt(...c.tgt); pc.fov = c.fov;
  pc.near = space ? 0.02 : c.set === "country" && c.pos[1] > 100 ? 2 : 0.1; pc.far = space ? 900 : 60000; pc.updateProjectionMatrix();
  let bg = "#9cc7e8"; let fog: THREE.Fog | null = null;
  if (c.set === "platform") { bg = "#0a0e1c"; fog = new THREE.Fog(bg, 40, 220); }
  else if (c.set === "country") { const h = c.pos[1]; fog = new THREE.Fog(bg, 200 + h * 2, 1600 + h * 9); }
  else if (c.set === "cutaway") { bg = "#2a2f3a"; }
  else if (space) { bg = "#02030a"; }
  else if (c.set === "engines") { bg = "#f0c890"; fog = new THREE.Fog(bg, 120, 1100); }
  else if (c.set === "phatak") { const day = seg(t, 65.2, 69.5); const cyc = t < 65.2 ? 1 : (Math.cos(day * Math.PI * 2 * 5) + 1) / 2; bg = "#" + new THREE.Color("#0b1024").lerp(new THREE.Color("#9cc7e8"), cyc).getHexString(); fog = new THREE.Fog(bg, 120, 700); }
  else if (c.set === "general") { bg = "#f2d7a8"; fog = new THREE.Fog(bg, 90, 600); }
  scene.background = new THREE.Color(bg); scene.fog = fog;
  return (
    <>
      {c.set === "platform" && <Platform t={t} />}
      {c.set === "country" && <Country t={t} camY={c.pos[1]} />}
      {c.set === "cutaway" && <Cutaway t={t} />}
      {c.set === "earth" && <EarthSet t={t} />}
      {c.set === "moon" && <MoonSet t={t} />}
      {c.set === "engines" && <Engines t={t} />}
      {c.set === "phatak" && <Phatak t={t} />}
      {c.set === "general" && <General t={t} />}
      {c.set === "country" && t >= T.ruler && t < T.join + 1.2 ? <Ruler t={t} /> : null}
    </>
  );
};
// tape along coach 1 (country set, train stopped)
const Ruler: React.FC<{ t: number }> = ({ t }) => {
  const cx = dayTrainX(t) - 21.2 - 0.6 - 11.75; const k = eio(seg(t, 28.1, 29.7)); const L = 23.5 * k; const o = 1 - seg(t, T.join + 0.6, T.join + 1.2);
  return <group position={[cx + 11.75, 0, 1.75]}>
    <mesh position={[-L / 2, 4.75, 0]} scale={[Math.max(0.01, L), 0.12, 0.04]} geometry={G.box}><meshBasicMaterial color="#ffd400" toneMapped={false} transparent opacity={o} /></mesh>
    <mesh position={[0, 4.6, 0]} scale={[0.08, 0.6, 0.06]} geometry={G.box}><meshBasicMaterial color="#ffd400" toneMapped={false} transparent opacity={o} /></mesh>
    {k > 0.02 ? <mesh position={[-L, 4.6, 0]} scale={[0.08, 0.6, 0.06]} geometry={G.box}><meshBasicMaterial color="#ffd400" toneMapped={false} transparent opacity={o} /></mesh> : null}
    {Array.from({ length: Math.floor(L) }, (_, i) => <mesh key={i} position={[-(i + 1), 4.66, 0]} scale={[0.04, 0.22, 0.05]} geometry={G.box}><meshBasicMaterial color="#222" transparent opacity={o} /></mesh>)}
    {k > 0.6 ? <mesh position={[-11.75, 6.1, 0.05]} scale={[5.2 * eout(seg(t, 29.2, 29.6)), 1.6 * eout(seg(t, 29.2, 29.6)), 1]}><planeGeometry args={[1, 1]} /><meshBasicMaterial map={labelTex("23.5 M")} transparent opacity={o} toneMapped={false} /></mesh> : null}
  </group>;
};

const useFonts = () => {
  const [h] = React.useState(() => delayRender("fonts"));
  const [ready, setReady] = React.useState(false);
  React.useEffect(() => {
    const fs = [new FontFace("Anton", `url(${staticFile("Anton-Regular.ttf")})`), new FontFace("PoppinsB", `url(${staticFile("Poppins-Black.ttf")})`), new FontFace("PoppinsS", `url(${staticFile("Poppins-Bold.ttf")})`)];
    const imgs = IMG_FILES.map((f) => new THREE.TextureLoader().loadAsync(staticFile(f)).then((tx) => { IMG.set(f, tx); }));
    Promise.all([...fs.map((f) => f.load().then((ff) => { document.fonts.add(ff); })), ...imgs]).then(() => { setReady(true); continueRender(h); });
  }, [h]);
  return ready;
};

// ---------------------------------------------------------------- overlay (1080x1920 design space)
const anton = (size: number, color = "#fff"): React.CSSProperties => ({ fontFamily: "Anton", fontSize: size, color, lineHeight: 1.02, letterSpacing: 1, textAlign: "center", whiteSpace: "nowrap" });
const hard = "0 6px 0 rgba(0,0,0,0.55), 0 10px 30px rgba(0,0,0,0.7)";
const fit = (s: string, base: number, w = 960) => Math.min(base, w / (s.length * 0.46));
const inr = (n: number) => { const s = Math.round(n).toString(); if (s.length <= 3) return s; const last = s.slice(-3); const rest = s.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ","); return rest + "," + last; };
const Line: React.FC<{ t: number; t0: number; t1: number; y: number; text: string; size?: number; color?: string }> = ({ t, t0, t1, y, text, size = 100, color = "#fff" }) => {
  if (t < t0 || t > t1) return null; const k = eout(seg(t, t0, t0 + 0.35)); const out = 1 - seg(t, t1 - 0.25, t1);
  return <div style={{ position: "absolute", left: 0, width: SW, top: y + (1 - k) * 40, display: "flex", justifyContent: "center", transform: "translateY(-50%)", opacity: k * out, filter: k < 1 ? `blur(${(1 - k) * 8}px)` : undefined }}>
    <div style={{ ...anton(fit(text, size), color), textShadow: hard }}>{text}</div></div>;
};
const Tag: React.FC<{ t: number; t0: number; t1: number; y: number; text: string; bg?: string; fg?: string; size?: number; strike?: boolean }> = ({ t, t0, t1, y, text, bg = RED, fg = "#fff", size = 58, strike }) => {
  if (t < t0 || t > t1) return null; const k = back(seg(t, t0, t0 + 0.35)); const out = 1 - seg(t, t1 - 0.25, t1); const sk = eout(seg(t, t0 + 0.35, t0 + 0.6));
  return <div style={{ position: "absolute", left: 0, width: SW, top: y, display: "flex", justifyContent: "center", transform: `translateY(-50%) scale(${k})`, opacity: clamp(k) * out }}>
    <div style={{ position: "relative", ...anton(Math.min(size, 900 / (text.length * 0.5)), fg), background: bg, padding: "10px 28px", borderRadius: 8, boxShadow: "0 10px 30px rgba(0,0,0,0.6)" }}>{text}
      {strike ? <div style={{ position: "absolute", left: -10, top: "50%", height: 10, width: `calc(${sk * 100}% + 20px)`, background: RED, transform: "rotate(-6deg)", borderRadius: 5 }} /> : null}</div></div>;
};
const Counter: React.FC<{ t: number; t0: number; t1: number; ta: number; tb: number; from: number; to: number; y: number; label?: string; size?: number; suffix?: string; color?: string }> = ({ t, t0, t1, ta, tb, from, to, y, label, size = 170, suffix = "", color = GOLD }) => {
  if (t < t0 || t > t1) return null; const k = eout(seg(t, t0, t0 + 0.3)); const out = 1 - seg(t, t1 - 0.25, t1);
  const v = lerp(from, to, eout(seg(t, ta, tb))); const txt = inr(v) + suffix; const pulse = t > tb && t < tb + 0.25 ? 1 + 0.08 * Math.sin(seg(t, tb, tb + 0.25) * Math.PI) : 1;
  return <div style={{ position: "absolute", left: 0, width: SW, top: y, textAlign: "center", opacity: k * out, transform: `translateY(-50%) scale(${(0.85 + 0.15 * k) * pulse})` }}>
    <div style={{ ...anton(fit(txt, size, 1000), color), textShadow: hard }}>{txt}</div>
    {label ? <div style={{ fontFamily: "PoppinsB", fontSize: 40, letterSpacing: 8, color: "#fff", marginTop: 6, textShadow: hard }}>{label}</div> : null}
  </div>;
};
const Overlay: React.FC<{ t: number }> = ({ t }) => {
  const E: React.ReactNode[] = [];
  // intro
  E.push(<Line key="a1" t={t} t0={0.3} t1={T.brand} y={250} text="AGAR POORA INDIA" size={92} color={CREAM} />);
  E.push(<Counter key="a2" t={t} t0={2.2} t1={T.brand} ta={2.3} tb={3.9} from={0} to={145} y={430} suffix=" CRORE" label="LOG" size={180} />);
  E.push(<Line key="a3" t={t} t0={4.85} t1={T.brand} y={640} text="EK HI TRAIN MEIN?" size={92} />);
  E.push(<Tag key="a4" t={t} t0={6.25} t1={T.brand} y={770} text="KITNE DIBBE?" />);
  // brand
  if (t >= T.brand && t < T.coach) {
    const k = back(seg(t, T.brand, T.brand + 0.45)); const out = 1 - seg(t, T.coach - 0.25, T.coach);
    E.push(<div key="br" style={{ position: "absolute", left: 0, width: SW, top: 520, textAlign: "center", opacity: clamp(k) * out, transform: `translateY(-50%) scale(${k})` }}>
      <div style={{ fontFamily: "PoppinsB", fontSize: 56, letterSpacing: 14, color: "#fff", textShadow: hard }}>FACT BY</div>
      <div style={{ ...anton(220, GOLD), textShadow: hard }}>ANSHUL</div></div>);
    E.push(<Tag key="br2" t={t} t0={9.5} t1={T.coach} y={760} text="CHALO HISAAB LAGAATE HAIN" bg="#1e3a6a" size={50} />);
  }
  // coach
  E.push(<Line key="c1" t={t} t0={T.coach + 0.1} t1={T.calc} y={230} text="INDIAN RAILWAYS" size={70} color={CREAM} />);
  E.push(<Line key="c2" t={t} t0={13.85} t1={T.calc} y={330} text="LHB SLEEPER COACH" size={100} color="#fff" />);
  if (t >= 14.0 && t < T.calc) { const n = seats.filter((_, i) => t > 13.9 + i * 0.033 + 0.08).length; E.push(<Counter key="c3" t={t} t0={14.0} t1={T.calc} ta={0} tb={0} from={n} to={n} y={500} suffix=" / 80" label="SEATS" size={150} />); }
  E.push(<Tag key="c4" t={t} t0={15.25} t1={T.calc} y={660} text="1 DIBBA = 80 LOG" bg={GOLD} fg="#111" />);
  // calc
  E.push(<Line key="d1" t={t} t0={18.5} t1={T.ruler} y={240} text="145 CRORE ÷ 80" size={120} color="#fff" />);
  E.push(<Tag key="d2" t={t} t0={21.3} t1={22.6} y={420} text="1-2 LAKH?" strike bg="#333" />);
  E.push(<Counter key="d3" t={t} t0={22.55} t1={T.ruler} ta={22.6} tb={25.3} from={0} to={18125000} y={430} label="DIBBE (1.81 CRORE+)" size={170} />);
  // ruler / length
  E.push(<Line key="e1" t={t} t0={T.ruler + 0.2} t1={T.join} y={240} text="TRAIN KI LAMBAI?" size={110} color="#fff" />);
  E.push(<Tag key="e2" t={t} t0={28.9} t1={T.join} y={390} text="1 COACH ≈ 23.5 METER" bg={GOLD} fg="#111" size={54} />);
  E.push(<Line key="e3" t={t} t0={T.join + 0.1} t1={T.km} y={260} text="23.5 M × 1.81 CRORE" size={110} color="#fff" />);
  E.push(<Line key="e4" t={t} t0={T.km} t1={T.earth} y={240} text="TOTAL LAMBAI" size={90} color={CREAM} />);
  E.push(<Counter key="e5" t={t} t0={35.7} t1={T.earth} ta={35.8} tb={38.05} from={0} to={426000} y={420} suffix=" KM" size={190} />);
  // earth
  if (t >= T.earth && t < T.moon) {
    const p = eio(seg(t, 38.9, 43.6)); const laps = LAPS * p;
    E.push(<Line key="f1" t={t} t0={T.earth + 0.2} t1={T.moon} y={240} text="DHARTI KE CHAKKAR" size={100} color="#fff" />);
    E.push(<div key="f3" style={{ position: "absolute", left: 0, width: SW, top: 410, textAlign: "center", transform: "translateY(-50%)", opacity: seg(t, 38.9, 39.2) * (1 - seg(t, T.moon - 0.25, T.moon)) }}><div style={{ ...anton(200, GOLD), textShadow: hard }}>{laps < 10 ? laps.toFixed(1) : "10+"}×</div></div>);
    E.push(<Tag key="f4" t={t} t0={43.8} t1={T.moon} y={1420} text="AUR CHAUNKAANE WAALI BAAT..." bg="#1e3a6a" size={46} />);
  }
  // moon
  E.push(<Line key="g1" t={t} t0={T.moon + 0.1} t1={T.eng} y={220} text="DHARTI → CHAAND" size={100} color="#fff" />);
  E.push(<Tag key="g2" t={t} t0={47.55} t1={T.eng} y={360} text="DOORI: 3,84,400 KM" bg="#e8e8f0" fg="#111" size={52} />);
  E.push(<Tag key="g3" t={t} t0={50.55} t1={T.eng} y={470} text="TRAIN: 4,26,000 KM" bg={GOLD} fg="#111" size={52} />);
  E.push(<Line key="g4" t={t} t0={52.5} t1={T.eng} y={1420} text="+42,000 KM AAGE!" size={120} color={GOLD} />);
  // engines
  E.push(<Line key="h1" t={t} t0={T.eng + 0.1} t1={T.phatak} y={240} text="ITNI BHAARI TRAIN KHEENCHNE KO" size={70} color={CREAM} />);
  E.push(<Counter key="h2" t={t} t0={56.85} t1={T.phatak} ta={56.9} tb={58.1} from={0} to={750000} y={420} label="ENGINES" size={190} />);
  // phatak
  E.push(<Tag key="i1" t={t} t0={61.4} t1={T.gen} y={240} text="100 KM/H" bg={RED} size={70} />);
  E.push(<Line key="i2" t={t} t0={63.2} t1={64.9} y={380} text="RAILWAY PHATAK BAND" size={96} color="#fff" />);
  if (t >= 64.95 && t < T.gen) {
    const k = back(seg(t, 64.95, 65.35)); const out = 1 - seg(t, T.gen - 0.25, T.gen);
    const days = Math.floor(lerp(1, 182, eio(seg(t, 65.3, 67.25)))); const months = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL"]; const mi = Math.min(5, Math.floor((days - 1) / 30.5));
    E.push(<div key="cal" style={{ position: "absolute", left: SW / 2 - 170, top: 330, width: 340, opacity: clamp(k) * out, transform: `scale(${k})`, borderRadius: 22, overflow: "hidden", boxShadow: "0 18px 40px rgba(0,0,0,0.55)", background: "#fff" }}>
      <div style={{ background: RED, ...anton(64, "#fff"), padding: "8px 0" }}>{months[mi]}</div>
      <div style={{ ...anton(150, "#111"), padding: "6px 0 2px" }}>{((days - 1) % 30) + 1}</div>
      <div style={{ fontFamily: "PoppinsB", fontSize: 30, color: "#555", paddingBottom: 14, textAlign: "center" }}>DIN {days}</div>
    </div>);
    E.push(<Line key="i3" t={t} t0={67.15} t1={T.gen} y={760} text="6 MAHINE INTEZAAR!" size={110} color={GOLD} />);
  }
  // general
  E.push(<Tag key="j1" t={t} t0={70.95} t1={DUR} y={240} text="GENERAL COACH MODE" bg="#2b4f8f" size={64} />);
  E.push(<Line key="j2" t={t} t0={74.25} t1={T.outro + 0.1} y={380} text="TOH THODE DIBBE KAM!" size={100} color={GOLD} />);
  if (t >= T.outro) {
    const k = eout(seg(t, T.outro, T.outro + 0.5));
    E.push(<div key="out" style={{ position: "absolute", left: 0, width: SW, top: 360, textAlign: "center", opacity: k, transform: `translateY(${(1 - k) * 30}px)` }}>
      <div style={{ fontFamily: "PoppinsB", fontSize: 50, color: "#fff", letterSpacing: 2, textShadow: hard }}>FOLLOW</div>
      <div style={{ ...anton(110, GOLD), textShadow: hard }}>@anshul_rathaur47</div>
      <div style={{ fontFamily: "PoppinsS", fontSize: 36, color: "#fff", marginTop: 8, letterSpacing: 4, textShadow: hard }}>FACT BY ANSHUL</div>
    </div>);
  }
  return <>{E}</>;
};
const Grain: React.FC<{ frame: number }> = ({ frame }) => (
  <AbsoluteFill style={{ opacity: 0.05, mixBlendMode: "overlay", backgroundImage: `repeating-radial-gradient(circle at ${(frame * 37) % 100}% ${(frame * 61) % 100}%, #fff 0px, #000 1px, #fff 2px)`, backgroundSize: "3px 3px" }} />
);

export const Train: React.FC = () => {
  const ready = useFonts();
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const c = camAt(t);
  const cuts = [T.brand, T.coach, T.calc, T.ruler, T.earth, T.moon, T.eng, T.phatak, T.gen];
  const cut = cuts.find((x) => t >= x && t < x + 0.22);
  const flash = cut !== undefined ? 1 - (t - cut) / 0.22 : 0;
  return (
    <AbsoluteFill style={{ background: "#05060a", overflow: "hidden" }}>
      <Audio src={staticFile("vo.mp3")} />
      <AbsoluteFill style={{ transform: `scale(${1.02 + flash * 0.04})` }}>
        {ready ? <ThreeCanvas width={SW * RES} height={SH * RES} gl={{ antialias: true, preserveDrawingBuffer: true }} camera={{ fov: 40, position: [0, 3, 10] }}>
          <Scene t={t} c={c} />
        </ThreeCanvas> : null}
      </AbsoluteFill>
      <div style={{ position: "absolute", left: 0, top: 0, width: SW, height: SH, transform: `scale(${RES})`, transformOrigin: "0 0" }}>
        <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 48%, rgba(0,0,0,0) 50%, rgba(0,0,0,0.55) 100%)" }} />
        <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(0,0,0,0.55) 0%, rgba(0,0,0,0) 32%, rgba(0,0,0,0) 70%, rgba(0,0,0,0.45) 100%)" }} />
        <Overlay t={t} />
        <div style={{ position: "absolute", top: 1620, width: SW, textAlign: "center", fontFamily: "PoppinsS", fontSize: 30, color: "rgba(255,255,255,0.7)", textShadow: "0 2px 6px rgba(0,0,0,0.6)" }}>@anshul_rathaur47 · Fact by Anshul</div>
        <Grain frame={frame} />
        <AbsoluteFill style={{ background: "#fff", opacity: flash * 0.22 }} />
        <AbsoluteFill style={{ background: "#000", opacity: Math.max(1 - seg(t, 0, 0.35), seg(t, DUR - 0.5, DUR)) }} />
      </div>
    </AbsoluteFill>
  );
};
