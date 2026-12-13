// India Gate — 5 s 3D drone shot (three.js via Remotion). Units: metres. Gate at origin, Kartavya Path runs to +z (east).
import React from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import { Sky } from "three/examples/jsm/objects/Sky.js";
import { mergeGeometries as mergeGeos } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { AbsoluteFill, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";

export const DURATION = 150;
const W = 1440, H = 2560;
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const eio = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const rnd = (s: number) => { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

// ---------- textures ----------
const cache: Record<string, THREE.Texture> = {};
const canvasTex = (key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, srgb = true) => {
  if (cache[key]) return cache[key];
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  cache[key] = t; return t;
};
const speckle = (g: CanvasRenderingContext2D, w: number, h: number, n: number, cols: string[], a: number, sz = 2) => {
  for (let i = 0; i < n; i++) { g.globalAlpha = a * (0.4 + rnd(i * 3.1) * 0.6); g.fillStyle = cols[i % cols.length]; const s = sz * (0.5 + rnd(i * 7.7)); g.fillRect(rnd(i * 1.3) * w, rnd(i * 2.9) * h, s, s); }
  g.globalAlpha = 1;
};
// stone: 1 texture tile = 4 m x 4 m, courses 0.6 m
const stoneTex = (key: string, base: string, dark: string, light: string, joints = true) => canvasTex(key, 1024, 1024, (g) => {
  g.fillStyle = base; g.fillRect(0, 0, 1024, 1024);
  const course = 1024 / (4 / 0.6);
  for (let r = 0; r < 7; r++) {
    const y0 = r * course; let x = -rnd(r) * 300;
    while (x < 1024) { const bw = 180 + rnd(r * 13 + x) * 220; g.globalAlpha = 0.06; g.fillStyle = rnd(r * 5 + x * 0.1) > 0.5 ? light : dark; g.fillRect(x, y0, bw, course); g.globalAlpha = 1;
      if (joints) { g.fillStyle = dark; g.globalAlpha = 0.55; g.fillRect(x, y0, 2, course); g.globalAlpha = 1; } x += bw; }
    if (joints) { g.globalAlpha = 0.5; g.fillStyle = dark; g.fillRect(0, y0, 1024, 2); g.globalAlpha = 1; }
  }
  speckle(g, 1024, 1024, 26000, [dark, light], 0.22, 2.4);
  // weathering streaks
  for (let i = 0; i < 70; i++) { const x = rnd(i * 9.1) * 1024; const grd = g.createLinearGradient(0, 0, 0, 1024); grd.addColorStop(0, "rgba(60,45,30,0.10)"); grd.addColorStop(1, "rgba(60,45,30,0)"); g.fillStyle = grd; g.fillRect(x, rnd(i) * 700, 3 + rnd(i * 4) * 10, 200 + rnd(i * 2) * 500); }
});
const buff = () => stoneTex("buff", "#d9c19a", "#9c8463", "#efdcbc");
const red = () => stoneTex("red", "#a65a42", "#6e3626", "#c47a5e");
const grassTex = () => canvasTex("grass", 512, 512, (g) => {
  g.fillStyle = "#6a7f3e"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 90; i++) { g.globalAlpha = 0.18; g.fillStyle = rnd(i) > 0.5 ? "#8a9c48" : "#55702e"; g.beginPath(); g.ellipse(rnd(i * 2) * 512, rnd(i * 3) * 512, 30 + rnd(i * 5) * 90, 20 + rnd(i * 7) * 60, rnd(i) * 3, 0, 7); g.fill(); }
  g.globalAlpha = 1; speckle(g, 512, 512, 30000, ["#4d6629", "#93a653", "#7b8f3e"], 0.35, 1.6);
});
const asphaltTex = () => canvasTex("asph", 256, 256, (g) => { g.fillStyle = "#4a4a4c"; g.fillRect(0, 0, 256, 256); speckle(g, 256, 256, 9000, ["#2f2f31", "#6a6a6c"], 0.4, 1.4); });
const pathTex = () => canvasTex("path", 256, 256, (g) => { g.fillStyle = "#b5694c"; g.fillRect(0, 0, 256, 256); speckle(g, 256, 256, 9000, ["#8a4a34", "#d08a6a", "#c9b39a"], 0.45, 1.6); g.fillStyle = "rgba(90,50,35,0.5)"; for (let i = 0; i < 256; i += 64) { g.fillRect(i, 0, 1.5, 256); g.fillRect(0, i, 256, 1.5); } });
const paveTex = () => canvasTex("pave", 512, 512, (g) => { g.fillStyle = "#b9a283"; g.fillRect(0, 0, 512, 512); speckle(g, 512, 512, 14000, ["#958062", "#d2bf9e"], 0.35, 1.6); g.fillStyle = "rgba(100,82,58,0.35)"; for (let i = 0; i < 512; i += 64) { g.fillRect(i, 0, 1.5, 512); g.fillRect(0, i, 512, 1.5); } });
const letters = () => canvasTex("letters", 2048, 512, (g) => {
  g.clearRect(0, 0, 2048, 512); g.textAlign = "center"; g.textBaseline = "middle";
  const carve = (txt: string, x: number, y: number, size: number) => {
    g.font = `500 ${size}px "Cinzel", "Times New Roman", serif`;
    g.fillStyle = "rgba(255,240,215,0.55)"; g.fillText(txt, x + 3, y + 4); // lit lower lip
    g.fillStyle = "rgba(70,50,30,0.85)"; g.fillText(txt, x, y);
  };
  carve("INDIA", 1024, 250, 300); carve("MCMXIV", 270, 270, 120); carve("MCMXIX", 1778, 270, 120);
}, true);
const envTex = () => canvasTex("env", 1024, 512, (g) => {
  const grd = g.createLinearGradient(0, 0, 0, 512);
  grd.addColorStop(0, "#4f7fc0"); grd.addColorStop(0.42, "#a9c3df"); grd.addColorStop(0.5, "#f1d9b5"); grd.addColorStop(0.52, "#8d8a70"); grd.addColorStop(1, "#4b4a3a");
  g.fillStyle = grd; g.fillRect(0, 0, 1024, 512);
  const s = g.createRadialGradient(300, 200, 0, 300, 200, 120); s.addColorStop(0, "rgba(255,240,210,1)"); s.addColorStop(1, "rgba(255,220,170,0)"); g.fillStyle = s; g.fillRect(0, 0, 1024, 512);
});

// planar/box-projected UVs in metres so stone courses line up on every mesh
const boxUV = (geo: THREE.BufferGeometry, tile = 4, ox = 0, oy = 0, oz = 0) => {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.computeVertexNormals();
  const p = g.attributes.position, n = g.attributes.normal; const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) + ox, y = p.getY(i) + oy, z = p.getZ(i) + oz; const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    let u, v; if (ay >= ax && ay >= az) { u = x; v = z; } else if (ax >= az) { u = z; v = y; } else { u = x; v = y; }
    uv[i * 2] = u / tile; uv[i * 2 + 1] = v / tile;
  }
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); return g;
};

// ---------- materials ----------
const mats: Record<string, THREE.Material> = {};
const M = () => {
  if (mats.buff) return mats;
  mats.buff = new THREE.MeshStandardMaterial({ map: buff(), bumpMap: buff(), bumpScale: 0.6, roughness: 0.88, envMapIntensity: 0.55 });
  mats.red = new THREE.MeshStandardMaterial({ map: red(), bumpMap: red(), bumpScale: 0.6, roughness: 0.9, envMapIntensity: 0.5 });
  mats.dark = new THREE.MeshStandardMaterial({ color: "#2c241c", roughness: 0.6 });
  return mats;
};

// ---------- geometry helpers ----------
const Box: React.FC<{ s: [number, number, number]; p: [number, number, number]; m: "buff" | "red" }> = ({ s, p, m }) => {
  const geo = React.useMemo(() => boxUV(new THREE.BoxGeometry(...s), 4, p[0], p[1], p[2]), [s, p]);
  return <mesh geometry={geo} position={p} material={M()[m]} castShadow receiveShadow />;
};

// ---------- India Gate ----------
const OPEN = 9.1, PIER = 7.6, D = 9.4, BASE = 2.4, TOP = 26, SPRING = 16.5;
const HALF = OPEN / 2, WTOT = OPEN + PIER * 2;
const IndiaGate: React.FC = () => {
  const m = M();
  const { pierGeo, crownGeo, archTorus, sideTorus, bowl } = React.useMemo(() => {
    // pier: side profile (z,y) with a small through-arch, extruded along x
    const s = new THREE.Shape(); const sw = 1.75, ss = 7.4;
    s.moveTo(-D / 2, BASE); s.lineTo(-sw, BASE); s.lineTo(-sw, ss); s.absarc(0, ss, sw, Math.PI, 0, true); s.lineTo(sw, BASE); s.lineTo(D / 2, BASE); s.lineTo(D / 2, TOP); s.lineTo(-D / 2, TOP); s.closePath();
    const pierGeo = new THREE.ExtrudeGeometry(s, { depth: PIER, bevelEnabled: false, curveSegments: 40 });
    // crown block above the main arch: (x,y) outline with arch cut, extruded along z
    const c = new THREE.Shape(); c.moveTo(-HALF, SPRING); c.lineTo(-HALF, TOP); c.lineTo(HALF, TOP); c.lineTo(HALF, SPRING); c.absarc(0, SPRING, HALF, 0, Math.PI, false);
    const crownGeo = boxUV(new THREE.ExtrudeGeometry(c, { depth: D, bevelEnabled: false, curveSegments: 64 }), 4, 0, 0, -D / 2);
    const archTorus = new THREE.TorusGeometry(HALF + 0.45, 0.32, 10, 64, Math.PI);
    const sideTorus = new THREE.TorusGeometry(1.75 + 0.3, 0.2, 8, 32, Math.PI);
    const prof = [new THREE.Vector2(0, 0), new THREE.Vector2(2.6, 0), new THREE.Vector2(3.2, 0.5), new THREE.Vector2(3.9, 1.2), new THREE.Vector2(4.25, 1.55), new THREE.Vector2(4.25, 1.8), new THREE.Vector2(3.8, 1.8), new THREE.Vector2(3.6, 1.6), new THREE.Vector2(0, 1.6)];
    const bowl = new THREE.LatheGeometry(prof, 64);
    return { pierGeo, crownGeo, archTorus, sideTorus, bowl };
  }, []);
  // pier world placement: rotation y=+90deg maps local z->+x, local x->-z
  const pierL = React.useMemo(() => boxUV(pierGeo.clone().rotateY(Math.PI / 2), 4, -HALF - PIER, 0, 0), [pierGeo]);
  const pierR = React.useMemo(() => boxUV(pierGeo.clone().rotateY(Math.PI / 2), 4, HALF, 0, 0), [pierGeo]);
  const bands: { s: [number, number, number]; p: [number, number, number]; m: "buff" | "red" }[] = [
    // plinth steps (red sandstone)
    { s: [40, 0.6, 22], p: [0, 0.3, 0], m: "red" }, { s: [36, 0.6, 18.5], p: [0, 0.9, 0], m: "red" }, { s: [32, 0.6, 15.5], p: [0, 1.5, 0], m: "red" }, { s: [WTOT + 2.2, 0.6, D + 2.6], p: [0, 2.1, 0], m: "red" },
    // red base course of piers
    { s: [PIER + 0.5, 2.4, D + 0.5], p: [-HALF - PIER / 2, BASE + 1.2, 0], m: "red" }, { s: [PIER + 0.5, 2.4, D + 0.5], p: [HALF + PIER / 2, BASE + 1.2, 0], m: "red" },
    // impost moulding at springing line
    { s: [PIER + 0.5, 0.55, D + 0.5], p: [-HALF - PIER / 2, SPRING - 0.3, 0], m: "buff" }, { s: [PIER + 0.5, 0.55, D + 0.5], p: [HALF + PIER / 2, SPRING - 0.3, 0], m: "buff" },
    // side-arch imposts
    { s: [PIER + 0.3, 0.35, D + 0.3], p: [-HALF - PIER / 2, 7.25, 0], m: "buff" }, { s: [PIER + 0.3, 0.35, D + 0.3], p: [HALF + PIER / 2, 7.25, 0], m: "buff" },
    // frieze + main cornice
    { s: [WTOT + 0.4, 1.3, D + 0.4], p: [0, 24.4, 0], m: "buff" }, { s: [WTOT + 1.4, 0.45, D + 1.4], p: [0, 25.6, 0], m: "buff" }, { s: [WTOT + 1.0, 0.5, D + 1.0], p: [0, 26.2, 0], m: "buff" },
    // attic (INDIA)
    { s: [21.6, 5.4, 8.2], p: [0, 29.15, 0], m: "buff" }, { s: [22.4, 0.5, 9.0], p: [0, 32.1, 0], m: "buff" }, { s: [23.0, 0.35, 9.6], p: [0, 32.5, 0], m: "buff" },
    // second step
    { s: [16.6, 3.0, 6.6], p: [0, 34.2, 0], m: "buff" }, { s: [17.4, 0.45, 7.4], p: [0, 35.9, 0], m: "buff" },
    // third step
    { s: [11.6, 1.9, 5.0], p: [0, 37.1, 0], m: "buff" }, { s: [12.2, 0.35, 5.6], p: [0, 38.2, 0], m: "buff" },
    // pilaster strips on pier corners (front & back)
    ...[-1, 1].flatMap((sx) => [-1, 1].flatMap((sz) => [
      { s: [0.9, TOP - BASE - 2.4, 0.35] as [number, number, number], p: [sx * (HALF + PIER - 0.45), (TOP + BASE + 2.4) / 2, sz * (D / 2 + 0.17)] as [number, number, number], m: "buff" as const },
      { s: [0.7, TOP - BASE - 2.4, 0.3] as [number, number, number], p: [sx * (HALF + 0.35), (TOP + BASE + 2.4) / 2 - 4.5, sz * (D / 2 + 0.15)] as [number, number, number], m: "buff" as const },
    ])),
  ];
  return (
    <group>
      <mesh geometry={pierL} position={[-HALF - PIER, 0, 0]} material={m.buff} castShadow receiveShadow />
      <mesh geometry={pierR} position={[HALF, 0, 0]} material={m.buff} castShadow receiveShadow />
      <mesh geometry={crownGeo} position={[0, 0, -D / 2]} material={m.buff} castShadow receiveShadow />
      {bands.map((b, i) => <Box key={i} {...b} />)}
      {[-1, 1].map((sz) => <mesh key={sz} geometry={archTorus} position={[0, SPRING, sz * (D / 2 + 0.05)]} material={m.buff} castShadow />)}
      {[-1, 1].flatMap((sx) => [HALF + PIER + 0.06, HALF - 0.06].map((ax, j) => <mesh key={`${sx}${j}`} geometry={sideTorus} rotation={[0, Math.PI / 2, 0]} position={[sx * ax, 7.4, 0]} material={m.buff} castShadow />))}
      {/* inscription on attic, both faces */}
      {[1, -1].map((sz) => <mesh key={sz} position={[0, 29.3, sz * 4.115]} rotation={[0, sz > 0 ? 0 : Math.PI, 0]}><planeGeometry args={[20, 5]} /><meshStandardMaterial map={letters()} transparent depthWrite={false} roughness={0.9} polygonOffset polygonOffsetFactor={-2} /></mesh>)}
      {/* drum + shallow bowl on top */}
      <mesh position={[0, 38.4, 0]} material={m.buff} castShadow><cylinderGeometry args={[3.1, 3.4, 0.9, 48]} /></mesh>
      <mesh geometry={bowl} position={[0, 38.85, 0]} scale={[0.82, 0.75, 0.82]} material={m.buff} castShadow />
      {/* wreath medallions on spandrels */}
      {[-1, 1].flatMap((sz) => [-1, 1].map((sx) => <mesh key={`m${sx}${sz}`} position={[sx * 6.1, 22.4, sz * (D / 2 + 0.06)]} rotation={[0, 0, 0]} material={m.buff} castShadow><torusGeometry args={[0.85, 0.16, 8, 32]} /></mesh>))}
    </group>
  );
};

// ---------- Canopy (chhatri) east of the gate ----------
const Canopy: React.FC<{ z: number }> = ({ z }) => {
  const m = M();
  return (
    <group>
      <Box s={[16, 0.8, 16]} p={[0, 0.4, z]} m="red" />
      <Box s={[12, 1.0, 12]} p={[0, 1.3, z]} m="red" />
      {[[-4, -4], [4, -4], [-4, 4], [4, 4]].map(([x, zz], i) => <Box key={i} s={[1.3, 9, 1.3]} p={[x, 6.3, zz + z]} m="buff" />)}
      <Box s={[10.6, 1.4, 10.6]} p={[0, 11.5, z]} m="buff" />
      <mesh position={[0, 12.2, z]} material={m.buff} castShadow><sphereGeometry args={[3.2, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2]} /></mesh>
      <mesh position={[0, 16.0, z]} material={m.buff} castShadow><coneGeometry args={[0.35, 1.6, 12]} /></mesh>
      {/* statue */}
      <mesh position={[0, 3.2, z]} material={m.dark} castShadow><cylinderGeometry args={[0.55, 0.7, 2.0, 16]} /></mesh>
      <mesh position={[0, 4.75, z]} material={m.dark} castShadow><sphereGeometry args={[0.38, 16, 12]} /></mesh>
    </group>
  );
};

// ---------- landscape ----------
const Ground: React.FC = () => {
  const geo = React.useMemo(() => { const g = new THREE.PlaneGeometry(6000, 6000); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 6000 / 14, uv.getY(i) * 6000 / 14); return g; }, []);
  return <mesh geometry={geo} rotation={[-Math.PI / 2, 0, 0]} receiveShadow><meshStandardMaterial map={grassTex()} roughness={1} envMapIntensity={0.3} /></mesh>;
};
const Strip: React.FC<{ x0: number; x1: number; z0: number; z1: number; y: number; mat: THREE.Material }> = ({ x0, x1, z0, z1, y, mat }) => {
  const geo = React.useMemo(() => boxUV(new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2), 8, (x0 + x1) / 2, 0, (z0 + z1) / 2), [x0, x1, z0, z1]);
  return <mesh geometry={geo} position={[(x0 + x1) / 2, y, (z0 + z1) / 2]} material={mat} receiveShadow />;
};
const HEX_R = 125, HEX_W = 22;
const Landscape: React.FC = () => {
  const po = { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 };
  const asph = React.useMemo(() => new THREE.MeshStandardMaterial({ map: asphaltTex(), roughness: 0.92, envMapIntensity: 0.3, ...po }), []);
  const path = React.useMemo(() => new THREE.MeshStandardMaterial({ map: pathTex(), roughness: 0.95, envMapIntensity: 0.3, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }), []);
  const pave = React.useMemo(() => new THREE.MeshStandardMaterial({ map: paveTex(), roughness: 0.9, envMapIntensity: 0.35, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }), []);
  const water = React.useMemo(() => new THREE.MeshStandardMaterial({ color: "#5d7f92", roughness: 0.08, metalness: 0.85, envMapIntensity: 1.1, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -12 }), []);
  const hexGeo = React.useMemo(() => {
    const s = new THREE.Shape(); const hole = new THREE.Path();
    for (let i = 0; i <= 6; i++) { const a = (i / 6) * Math.PI * 2 + Math.PI / 6; const R = HEX_R + HEX_W / 2, r = HEX_R - HEX_W / 2; if (i === 0) { s.moveTo(Math.cos(a) * R, Math.sin(a) * R); hole.moveTo(Math.cos(a) * r, Math.sin(a) * r); } else { s.lineTo(Math.cos(a) * R, Math.sin(a) * R); hole.lineTo(Math.cos(a) * r, Math.sin(a) * r); } }
    s.holes.push(hole); return boxUV(new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2), 8);
  }, []);
  const plazaGeo = React.useMemo(() => boxUV(new THREE.CircleGeometry(58, 6, Math.PI / 6).rotateX(-Math.PI / 2), 8), []);
  const L = 2600;
  return (
    <group>
      <mesh geometry={hexGeo} position={[0, 0.03, 0]} material={asph} receiveShadow />
      <mesh geometry={plazaGeo} position={[0, 0.04, 0]} material={pave} receiveShadow />
      {/* radial paths inside hexagon */}
      <Strip x0={-9} x1={9} z0={-HEX_R} z1={HEX_R} y={0.035} mat={pave} />
      {/* Kartavya Path: central road, walkways, lawns, canals */}
      <Strip x0={-11} x1={11} z0={HEX_R} z1={L} y={0.03} mat={asph} />
      {[-1, 1].map((s) => <React.Fragment key={s}>
        <Strip x0={s > 0 ? 11 : -19} x1={s > 0 ? 19 : -11} z0={HEX_R - 2} z1={L} y={0.035} mat={path} />
        <Strip x0={s > 0 ? 58 : -70} x1={s > 0 ? 70 : -58} z0={HEX_R + 30} z1={L} y={0.02} mat={water} />
        <Strip x0={s > 0 ? 56 : -72} x1={s > 0 ? 72 : -56} z0={HEX_R + 28} z1={L} y={0.01} mat={pave} />
        <Strip x0={s > 0 ? 112 : -126} x1={s > 0 ? 126 : -112} z0={HEX_R} z1={L} y={0.03} mat={asph} />
        <Strip x0={s > 0 ? 35 : -39} x1={s > 0 ? 39 : -35} z0={HEX_R + 10} z1={L} y={0.03} mat={path} />
      </React.Fragment>)}
      {/* cross avenues */}
      {[520, 1100, 1700].map((z) => <Strip key={z} x0={-L} x1={L} z0={z} z1={z + 22} y={0.04} mat={asph} />)}
      <Strip x0={-11} x1={11} z0={-L} z1={-HEX_R} y={0.03} mat={asph} />
      <Strip x0={-L} x1={-HEX_R} z0={-11} z1={11} y={0.03} mat={asph} />
      <Strip x0={HEX_R} x1={L} z0={-11} z1={11} y={0.03} mat={asph} />
    </group>
  );
};

// instanced trees, people, cars, distant city
const Trees: React.FC = () => {
  const { trunk, crown, n } = React.useMemo(() => {
    const pts: [number, number, number][] = [];
    // Kartavya Path avenue rows
    for (const x of [27, 47, 80, 98, 135, 150]) for (let z = HEX_R + 18; z < 2500; z += 13) { if ([520, 1100, 1700].some((c) => Math.abs(z - c - 11) < 16)) continue; for (const s of [-1, 1]) pts.push([s * x + (rnd(z * x) - 0.5) * 2, z + (rnd(z + x) - 0.5) * 3, 0.8 + rnd(z * 3 + x) * 0.45]); }
    // ring of trees around the hexagon
    for (let i = 0; i < 260; i++) { const a = (i / 260) * Math.PI * 2; const r = HEX_R + 22 + rnd(i) * 30; const x = Math.cos(a) * r, z = Math.sin(a) * r; if (Math.abs(x) < 24 || Math.abs(z) < 18) continue; pts.push([x, z, 0.8 + rnd(i * 2) * 0.5]); }
    // inner hexagon lawns
    for (let i = 0; i < 70; i++) { const a = (i / 70) * Math.PI * 2; const r = 80 + rnd(i * 5) * 18; const x = Math.cos(a) * r, z = Math.sin(a) * r; if (Math.abs(x) < 16 || Math.abs(z) < 16) continue; pts.push([x, z, 0.7 + rnd(i) * 0.4]); }
    // scattered parkland west / sides
    for (let i = 0; i < 1400; i++) { const x = (rnd(i * 1.7) - 0.5) * 2400, z = (rnd(i * 2.3) - 0.5) * 2400 - 300; if (Math.hypot(x, z) < HEX_R + 40 || (z > HEX_R && Math.abs(x) < 170) || Math.abs(x) < 18 || Math.abs(z) < 16) continue; pts.push([x, z, 0.8 + rnd(i) * 0.6]); }
    const n = pts.length;
    const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.22, 0.32, 3.4, 6).translate(0, 1.7, 0), new THREE.MeshStandardMaterial({ color: "#4a3a2a", roughness: 1 }), n);
    const blobs = [[0, 5.8, 0, 2.6], [1.6, 5.0, 0.6, 1.9], [-1.4, 5.2, -0.8, 2.0], [0.4, 4.6, -1.6, 1.8], [-0.6, 7.0, 0.9, 1.7], [0.9, 6.6, 1.5, 1.5]].map(([x, y, z, r], b) => { const g = new THREE.IcosahedronGeometry(1, 3); const q = g.attributes.position; for (let i = 0; i < q.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(q, i); const k = r * (1 + (rnd(v.x * 17 + v.y * 11 + v.z * 5 + b) - 0.5) * 0.3); q.setXYZ(i, v.x * k + x, v.y * k * 0.85 + y, v.z * k + z); } return g; });
    const cg = mergeGeos(blobs); cg.computeVertexNormals();
    const crown = new THREE.InstancedMesh(cg, new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.95, envMapIntensity: 0.35 }), n);
    const o = new THREE.Object3D(); const col = new THREE.Color();
    pts.forEach(([x, z, s], i) => { o.position.set(x, 0, z); o.rotation.set(0, rnd(i) * 6, 0); o.scale.set(s, s * (0.9 + rnd(i * 4) * 0.3), s); o.updateMatrix(); trunk.setMatrixAt(i, o.matrix); crown.setMatrixAt(i, o.matrix); col.setHSL(0.22 + rnd(i * 6) * 0.07, 0.32 + rnd(i * 8) * 0.14, 0.12 + rnd(i * 9) * 0.06); crown.setColorAt(i, col); });
    trunk.castShadow = crown.castShadow = true; crown.receiveShadow = true;
    return { trunk, crown, n };
  }, []);
  void n;
  return <group><primitive object={trunk} /><primitive object={crown} /></group>;
};
const People: React.FC<{ t: number }> = ({ t }) => {
  const { mesh, data } = React.useMemo(() => {
    const data: { x: number; z: number; vx: number; vz: number }[] = [];
    for (let i = 0; i < 520; i++) {
      const k = rnd(i * 3.3); let x: number, z: number;
      if (k < 0.45) { const a = rnd(i) * Math.PI * 2, r = 14 + rnd(i * 2) * 42; x = Math.cos(a) * r; z = Math.sin(a) * r; if (Math.abs(x) < 13 && Math.abs(z) < 7) { z += 12; } }
      else if (k < 0.8) { x = (rnd(i * 5) > 0.5 ? 1 : -1) * (12 + rnd(i * 7) * 6.5); z = HEX_R + rnd(i * 9) * 700; }
      else { x = (rnd(i * 5) > 0.5 ? 1 : -1) * (20 + rnd(i * 7) * 34); z = HEX_R + 10 + rnd(i * 9) * 500; }
      const sp = 0.8 + rnd(i * 11) * 0.7, a = rnd(i * 13) * Math.PI * 2; data.push({ x, z, vx: Math.cos(a) * sp * (k < 0.8 ? 0.4 : 0.2), vz: Math.sin(a) * sp });
    }
    const mesh = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.19, 1.25, 3, 6).translate(0, 0.82, 0), new THREE.MeshStandardMaterial({ color: "#fff", roughness: 0.8 }), data.length);
    const pal = ["#8a3a30", "#d8d4cc", "#2f3f63", "#b08a3a", "#2a2a2a", "#7a4a6a", "#4a5a48", "#a8683c", "#6f86a0", "#e0dccf", "#3a3a3a"]; const c = new THREE.Color();
    data.forEach((_, i) => { c.set(pal[i % pal.length]); mesh.setColorAt(i, c); }); mesh.castShadow = true; return { mesh, data };
  }, []);
  const o = React.useMemo(() => new THREE.Object3D(), []);
  data.forEach((d, i) => { o.position.set(d.x + d.vx * t, 0, d.z + d.vz * t); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); });
  mesh.instanceMatrix.needsUpdate = true;
  return <primitive object={mesh} />;
};
const Cars: React.FC<{ t: number }> = ({ t }) => {
  const { mesh, n } = React.useMemo(() => {
    const n = 70; const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1.8, 1.4, 4.3).translate(0, 0.75, 0), new THREE.MeshStandardMaterial({ color: "#fff", roughness: 0.35, metalness: 0.5, envMapIntensity: 1 }), n);
    const pal = ["#f2f2f2", "#1d1d1f", "#9aa0a6", "#b8322a", "#f2c230", "#2d4f8a", "#e9e4d6"]; const c = new THREE.Color();
    for (let i = 0; i < n; i++) { c.set(pal[i % pal.length]); mesh.setColorAt(i, c); } mesh.castShadow = true; return { mesh, n };
  }, []);
  const o = new THREE.Object3D();
  for (let i = 0; i < n; i++) {
    if (i < 46) { // around the hexagon (approx circle on the ring)
      const lane = i % 2 ? HEX_R - 4 : HEX_R + 4; const a = (i / 46) * Math.PI * 2 + t * (12 / lane) * (i % 2 ? 1 : 1);
      o.position.set(Math.cos(a) * lane, 0, Math.sin(a) * lane); o.rotation.set(0, -a, 0);
    } else { const lane = ((i % 4) - 1.5) * 4.6; const dir = lane > 0 ? 1 : -1; const z = ((rnd(i) * 2200 + dir * t * 14) % 2200 + 2200) % 2200 + HEX_R + 20; o.position.set(lane > 0 ? 117 + (i % 2) * 4 : -121 + (i % 2) * 4, 0, z); o.rotation.set(0, 0, 0); }
    o.updateMatrix(); mesh.setMatrixAt(i, o.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
  return <primitive object={mesh} />;
};
const City: React.FC = () => {
  const mesh = React.useMemo(() => {
    const pts: [number, number, number, number, number][] = [];
    for (let i = 0; i < 520; i++) { const a = rnd(i * 1.9) * Math.PI * 2; const r = 1300 + rnd(i * 2.7) * 1500; const x = Math.cos(a) * r, z = Math.sin(a) * r; if (z > 0 && Math.abs(x) < 300) continue; pts.push([x, z, 14 + rnd(i * 3) * 30, 12 + rnd(i * 5) * 50, 6 + Math.pow(rnd(i * 7), 3) * 60]); }
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: "#fff", roughness: 0.9 }), pts.length);
    const o = new THREE.Object3D(); const c = new THREE.Color();
    pts.forEach(([x, z, w, d, h], i) => { o.position.set(x, 0, z); o.scale.set(w, h, d); o.rotation.set(0, rnd(i) * 0.4, 0); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); c.setHSL(0.08, 0.12, 0.6 + rnd(i * 4) * 0.2); mesh.setColorAt(i, c); });
    return mesh;
  }, []);
  return <primitive object={mesh} />;
};

// ---------- sky, light, camera ----------
const SUN = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - 19), THREE.MathUtils.degToRad(-58)); // golden hour, from south-east
const SkyDome: React.FC = () => {
  const sky = React.useMemo(() => {
    const s = new Sky(); s.scale.setScalar(9000);
    const u = s.material.uniforms; u.turbidity.value = 7.5; u.rayleigh.value = 1.5; u.mieCoefficient.value = 0.006; u.mieDirectionalG.value = 0.82; u.sunPosition.value.copy(SUN);
    return s;
  }, []);
  return <primitive object={sky} />;
};

// drone path: low over the lawns far down Kartavya Path -> rising push-in with a slow orbit, ending on a 3/4 hero frame
const camAt = (t: number) => {
  const k = eio(clamp(t / 5));
  const ang = THREE.MathUtils.degToRad(THREE.MathUtils.lerp(-9, 28, k)); // orbit around the gate (0 = straight down the path)
  const dist = THREE.MathUtils.lerp(250, 96, k);
  const h = THREE.MathUtils.lerp(16, 36, Math.pow(k, 0.85));
  const pos = new THREE.Vector3(Math.sin(ang) * dist, h, Math.cos(ang) * dist);
  const tgt = new THREE.Vector3(0, THREE.MathUtils.lerp(16, 23, k), 0);
  // tiny drone drift
  pos.x += Math.sin(t * 1.3) * 0.25; pos.y += Math.sin(t * 0.9 + 1) * 0.18;
  return { pos, tgt, fov: THREE.MathUtils.lerp(46, 42, k), roll: Math.sin(t * 0.7) * 0.004 - 0.01 * (k - 0.5) };
};

const Scene: React.FC<{ t: number }> = ({ t }) => {
  const { camera, scene, gl } = useThree();
  gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 0.62;
  gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap;
  if (scene.environment !== envTex()) { const e = envTex(); e.mapping = THREE.EquirectangularReflectionMapping; scene.environment = e; }
  scene.fog = new THREE.FogExp2("#d8ccb6", 0.0008);
  const c = camAt(t); const cam = camera as THREE.PerspectiveCamera;
  cam.position.copy(c.pos); cam.fov = c.fov; cam.near = 3; cam.far = 12000; cam.lookAt(c.tgt); cam.rotateZ(c.roll); cam.updateProjectionMatrix();
  const sunPos = SUN.clone().multiplyScalar(400);
  const light = React.useMemo(() => {
    const l = new THREE.DirectionalLight("#ffd9ae", 4.2); l.castShadow = true; l.shadow.mapSize.set(4096, 4096);
    const sc = l.shadow.camera; sc.left = -170; sc.right = 170; sc.top = 170; sc.bottom = -170; sc.near = 10; sc.far = 1200; sc.updateProjectionMatrix(); l.shadow.bias = -0.0004; l.shadow.normalBias = 0.6; return l;
  }, []);
  light.position.copy(sunPos).add(new THREE.Vector3(0, 0, 40)); light.target.position.set(0, 0, 40); light.target.updateMatrixWorld();
  return (
    <>
      <SkyDome />
      <primitive object={light} />
      <hemisphereLight args={["#bcd3f0", "#7a6a4c", 1.1]} />
      <Ground />
      <Landscape />
      <IndiaGate />
      <Canopy z={150} />
      <Trees />
      <People t={t} />
      <Cars t={t} />
      <City />
    </>
  );
};

const useReady = () => {
  const [h] = React.useState(() => delayRender("fonts"));
  const [ready, setReady] = React.useState(false);
  React.useEffect(() => {
    const fs = [new FontFace("PoppinsS", `url(${staticFile("Poppins-Bold.ttf")})`)];
    Promise.all(fs.map((f) => f.load().then((ff) => { document.fonts.add(ff); }))).then(() => { setReady(true); continueRender(h); });
  }, [h]);
  return ready;
};

export const Gate: React.FC = () => {
  const f = useCurrentFrame(); const t = f / 30; const ready = useReady();
  const tagIn = clamp((t - 0.4) / 0.5) * (1 - clamp((t - 3.6) / 0.6));
  return (
    <AbsoluteFill style={{ background: "#cfd8e2" }}>
      <AbsoluteFill style={{ filter: "contrast(1.06) saturate(1.08)" }}>
        {ready ? <ThreeCanvas width={W} height={H} gl={{ antialias: true, preserveDrawingBuffer: true, logarithmicDepthBuffer: false }} shadows camera={{ fov: 45, position: [0, 20, 200] }}><Scene t={t} /></ThreeCanvas> : null}
      </AbsoluteFill>
      {/* vignette */}
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.38) 100%)" }} />
      {/* location tag */}
      <div style={{ position: "absolute", left: 87, top: 400, opacity: tagIn, transform: `translateY(${(1 - tagIn) * 16}px)`, fontFamily: "PoppinsS", color: "#fff", textShadow: "0 3px 14px rgba(0,0,0,0.5)" }}>
        <div style={{ fontSize: 76, letterSpacing: 3 }}>INDIA GATE</div>
        <div style={{ fontSize: 36, opacity: 0.9, letterSpacing: 6, marginTop: 4 }}>NEW DELHI · 28.61°N 77.23°E</div>
      </div>
      <div style={{ position: "absolute", right: 87, top: 1720, fontFamily: "PoppinsS", fontSize: 34, color: "rgba(255,255,255,0.85)", textShadow: "0 2px 10px rgba(0,0,0,0.5)" }}>@anshul_rathaur47</div>
    </AbsoluteFill>
  );
};
