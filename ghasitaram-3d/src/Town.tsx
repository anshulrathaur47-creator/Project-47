// A small north-Indian town street ("nagar"): two rows of painted houses facing a dirt road, a sweet shop,
// lamp posts, a big haveli with a dark doorway at the end, a banyan tree; plus the story props and signs.
import * as THREE from "three";
import { useMemo } from "react";
import { GEO, M, barkTex, canvasTex, clothMat, dirtTex, mat, plainMat, rng, useLeaves, woodTex } from "./Real";
import { V } from "./Stage";

// ------------------------------------------------------------------ textures
const wallTex = (c: string) => canvasTex("wall" + c, 256, (x, n, r) => {
  x.fillStyle = c; x.fillRect(0, 0, n, n);
  for (let i = 0; i < 900; i++) { x.globalAlpha = 0.04 + r() * 0.08; x.fillStyle = r() < 0.5 ? "#000" : "#fff"; const s = 2 + r() * 10; x.fillRect(r() * n, r() * n, s, s); }
  x.globalAlpha = 0.12; x.fillStyle = "#3a2a1a"; x.fillRect(0, n * 0.9, n, n * 0.1); x.globalAlpha = 1;
}, [1, 1]);
const roadTex = () => canvasTex("road", 512, (x, n, r) => {
  x.fillStyle = "#a88e6a"; x.fillRect(0, 0, n, n);
  for (let i = 0; i < 2600; i++) { x.globalAlpha = 0.08 + r() * 0.18; x.fillStyle = r() < 0.5 ? "#6a5238" : "#d0b890"; const s = 1 + r() * 5; x.beginPath(); x.arc(r() * n, r() * n, s, 0, 7); x.fill(); }
  x.globalAlpha = 0.18; x.strokeStyle = "#5a442c"; x.lineWidth = 3;
  for (let k = 0; k < 2; k++) { x.beginPath(); const px = n * (0.32 + k * 0.36); x.moveTo(px, 0); for (let y = 0; y <= n; y += 16) x.lineTo(px + Math.sin(y * 0.05 + k) * 6, y); x.stroke(); }
  x.globalAlpha = 1;
}, [1, 6]);
const stripeTex = (a: string, b: string) => canvasTex("str" + a + b, 128, (x, n) => { for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? a : b; x.fillRect((i * n) / 8, 0, n / 8 + 1, n); } }, [3, 1]);
const signTex = (text: string, bg: string, fg: string) => canvasTex("sign" + text + bg, 512, (x, n) => {
  x.fillStyle = bg; x.fillRect(0, 0, n, n); x.strokeStyle = fg; x.lineWidth = 14; x.strokeRect(14, 14, n - 28, n - 28);
  x.fillStyle = fg; x.font = "bold 150px 'Noto Sans Devanagari', 'Noto Serif Devanagari', sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(text, n / 2, n / 2 + 10);
}, [1, 1]);
const tileTex = () => canvasTex("tile", 256, (x, n, r) => {
  x.fillStyle = "#a8482a"; x.fillRect(0, 0, n, n);
  for (let y = 0; y < 8; y++) for (let k = 0; k < 8; k++) { x.fillStyle = `rgba(${90 + r() * 60},${30 + r() * 20},${16},0.5)`; x.fillRect(k * 32 + (y % 2) * 16, y * 32, 30, 28); }
}, [2, 2]);

const wallMat = (c: string) => mat("wm" + c, () => new THREE.MeshStandardMaterial({ color: "#ffffff", map: wallTex(c), roughness: 0.95 }));
const woodMat = (c: string) => mat("wd" + c, () => new THREE.MeshStandardMaterial({ color: c, map: woodTex(), roughness: 0.85 }));
const darkMat = () => mat("darkIn", () => new THREE.MeshBasicMaterial({ color: "#060504" }));
const glassMat = (night: boolean) => mat("gl" + night, () => new THREE.MeshStandardMaterial({ color: night ? "#ffcf7a" : "#2a3440", emissive: night ? "#ffb040" : "#000000", emissiveIntensity: night ? 0.9 : 0, roughness: 0.2, metalness: 0.2 }));

// ------------------------------------------------------------------ houses
type House = { z: number; side: -1 | 1; w: number; h: number; wall: string; trim: string; roof: "tile" | "flat"; shop?: string; balcony?: boolean };
export const HOUSES: House[] = [
  { z: 9.0, side: -1, w: 3.4, h: 3.4, wall: "#e8b07a", trim: "#7a3a2a", roof: "tile" },
  { z: 5.2, side: -1, w: 3.6, h: 4.6, wall: "#8fc0c8", trim: "#2a4a6a", roof: "flat", balcony: true },
  { z: 1.3, side: -1, w: 3.6, h: 3.6, wall: "#f0d070", trim: "#8a4a1a", roof: "tile" },
  { z: -2.6, side: -1, w: 3.6, h: 4.4, wall: "#e89aa0", trim: "#6a2a3a", roof: "flat" },
  { z: -6.5, side: -1, w: 3.6, h: 3.5, wall: "#b8d898", trim: "#3a5a2a", roof: "tile" },
  { z: -10.4, side: -1, w: 3.6, h: 4.2, wall: "#d8c0f0", trim: "#4a3a6a", roof: "flat", balcony: true },
  { z: 9.0, side: 1, w: 3.4, h: 4.2, wall: "#a8d0e8", trim: "#2a4a6a", roof: "flat" },
  { z: 5.2, side: 1, w: 3.6, h: 3.4, wall: "#f4c890", trim: "#8a3a1a", roof: "tile", shop: "मिठाई" },
  { z: 1.3, side: 1, w: 3.6, h: 3.8, wall: "#f8e8c0", trim: "#a0281e", roof: "tile" },
  { z: -2.6, side: 1, w: 3.6, h: 4.6, wall: "#a8e0c8", trim: "#2a5a4a", roof: "flat", balcony: true },
  { z: -6.5, side: 1, w: 3.6, h: 3.6, wall: "#f0a878", trim: "#6a2a1a", roof: "tile" },
  { z: -10.4, side: 1, w: 3.6, h: 4.0, wall: "#e8e0a0", trim: "#5a4a1a", roof: "flat" },
];
const FRONT = 3.0, DEPTH = 3.6;

const Window: React.FC<{ p: V; trim: string; shut: number; night: boolean }> = ({ p, trim, shut, night }) => (
  <group position={p}>
    <M g={GEO.box} m={woodMat(trim)} s={[0.82, 0.98, 0.06]} />
    <M g={GEO.box} m={glassMat(night && shut < 0.5)} p={[0, 0, 0.02]} s={[0.66, 0.82, 0.04]} shadow={false} />
    <M g={GEO.box} m={woodMat(trim)} p={[0, 0, 0.045]} s={[0.04, 0.82, 0.03]} shadow={false} />
    {[-1, 1].map((k) => (
      <group key={k} position={[k * 0.34, 0, 0.05]} rotation={[0, k * (1 - shut) * 1.9, 0]}>
        <M g={GEO.box} m={woodMat(trim)} p={[-k * 0.165, 0, 0]} s={[0.33, 0.86, 0.03]} />
        {[-0.25, 0, 0.25].map((y) => <M key={y} g={GEO.box} m={plainMat("#3a2a1a", 1)} p={[-k * 0.165, y, 0.017]} s={[0.26, 0.02, 0.005]} shadow={false} />)}
      </group>
    ))}
    <M g={GEO.box} m={woodMat(trim)} p={[0, -0.52, 0.06]} s={[0.92, 0.06, 0.14]} />
  </group>
);

const HouseM: React.FC<{ h: House; shut: number; night: boolean }> = ({ h, shut, night }) => {
  const x = h.side * (FRONT + DEPTH / 2), yaw = -h.side * Math.PI / 2;
  const wm = wallMat(h.wall), tm = woodMat(h.trim);
  return (
    <group position={[x, 0, h.z]} rotation={[0, yaw, 0]}>
      <M g={GEO.box} m={wm} p={[0, h.h / 2, 0]} s={[h.w, h.h, DEPTH]} />
      {/* plinth and floor band */}
      <M g={GEO.box} m={plainMat("#8a7a68", 0.95)} p={[0, 0.12, DEPTH / 2 + 0.02]} s={[h.w + 0.04, 0.24, 0.08]} />
      <M g={GEO.box} m={tm} p={[0, 2.3, DEPTH / 2 + 0.03]} s={[h.w + 0.06, 0.1, 0.08]} />
      {/* door: frame, dark inside, a leaf that swings shut */}
      <M g={GEO.box} m={tm} p={[h.shop ? 0.9 : 0, 1.0, DEPTH / 2 + 0.03]} s={[1.02, 2.06, 0.06]} />
      <M g={GEO.box} m={darkMat()} p={[h.shop ? 0.9 : 0, 0.98, DEPTH / 2 + 0.035]} s={[0.86, 1.92, 0.04]} shadow={false} />
      <group position={[(h.shop ? 0.9 : 0) - 0.43, 0.98, DEPTH / 2 + 0.06]} rotation={[0, (1 - shut) * 1.35, 0]}>
        <M g={GEO.box} m={woodMat(h.trim === "#a0281e" ? "#6a3a1a" : "#7a4a26")} p={[0.43, 0, 0]} s={[0.86, 1.92, 0.05]} />
        {[0.45, -0.45].map((y) => <M key={y} g={GEO.box} m={tm} p={[0.43, y, 0.03]} s={[0.7, 0.6, 0.02]} shadow={false} />)}
        <M g={GEO.sphereLo} m={plainMat("#c8a040", 0.3, 0.8)} p={[0.76, 0, 0.05]} s={0.03} shadow={false} />
      </group>
      {/* windows: ground floor beside the door, upper floor two */}
      {!h.shop ? <Window p={[h.w * 0.3, 1.25, DEPTH / 2 + 0.03]} trim={h.trim} shut={shut} night={night} /> : null}
      {h.h > 3.2 ? [-0.27, 0.27].map((k) => <Window key={k} p={[k * h.w, 3.0, DEPTH / 2 + 0.03]} trim={h.trim} shut={shut} night={night} />) : null}
      {h.balcony ? <group position={[0, 2.42, DEPTH / 2 + 0.35]}>
        <M g={GEO.box} m={plainMat("#d8d0c0", 0.9)} s={[h.w * 0.8, 0.08, 0.7]} />
        <M g={GEO.box} m={tm} p={[0, 0.42, 0.33]} s={[h.w * 0.8, 0.05, 0.05]} />
        {Array.from({ length: 9 }, (_, k) => <M key={k} g={GEO.box} m={tm} p={[(k / 8 - 0.5) * h.w * 0.78, 0.22, 0.33]} s={[0.035, 0.4, 0.035]} shadow={false} />)}
      </group> : null}
      {/* roof */}
      {h.roof === "tile" ? <group position={[0, h.h, 0]}>
        {[-1, 1].map((k) => <M key={k} g={GEO.box} m={mat("tileM", () => new THREE.MeshStandardMaterial({ color: "#ffffff", map: tileTex(), roughness: 0.9 }))} p={[0, 0.42, k * DEPTH * 0.26]} r={[k * 0.5, 0, 0]} s={[h.w + 0.3, 0.1, DEPTH * 0.58]} />)}
        <M g={GEO.box} m={wm} p={[0, 0.3, 0]} r={[Math.PI / 4, 0, 0]} s={[h.w - 0.02, 0.85, 0.85]} />
      </group> : <group position={[0, h.h, 0]}>
        <M g={GEO.box} m={tm} p={[0, 0.06, DEPTH / 2 - 0.05]} s={[h.w + 0.12, 0.14, 0.2]} />
        <M g={GEO.box} m={wm} p={[0, 0.3, DEPTH / 2 - 0.08]} s={[h.w, 0.4, 0.12]} />
      </group>}
      {/* sweet shop: awning, sign, counter with jars */}
      {h.shop ? <group>
        <M g={GEO.box} m={darkMat()} p={[-0.65, 1.15, DEPTH / 2 + 0.03]} s={[1.7, 1.5, 0.04]} shadow={false} />
        <mesh position={[-0.2, 2.15, DEPTH / 2 + 0.55]} rotation={[0.42, 0, 0]} material={mat("awn", () => new THREE.MeshStandardMaterial({ color: "#ffffff", map: stripeTex("#c8322a", "#f4ecd8"), roughness: 0.9, side: THREE.DoubleSide }))}><planeGeometry args={[h.w, 1.2]} /></mesh>
        <mesh position={[0, 2.9, DEPTH / 2 + 0.07]} material={mat("signM", () => new THREE.MeshStandardMaterial({ map: signTex(h.shop!, "#f0c030", "#7a1a10"), roughness: 0.7 }))}><planeGeometry args={[1.6, 0.5]} /></mesh>
        <M g={GEO.box} m={woodMat("#8a5a2a")} p={[-0.65, 0.5, DEPTH / 2 + 0.35]} s={[1.7, 1.0, 0.6]} />
        {[-1.2, -0.85, -0.5, -0.15].map((jx, k) => <M key={k} g={GEO.cyl} m={mat("jar" + k, () => new THREE.MeshStandardMaterial({ color: ["#f0a030", "#e8d070", "#d86a3a", "#f4e8c8"][k], roughness: 0.4 }))} p={[jx, 1.12, DEPTH / 2 + 0.35]} s={[0.12, 0.22, 0.12]} />)}
      </group> : null}
    </group>
  );
};

const Lamp: React.FC<{ at: V; night: boolean }> = ({ at, night }) => (
  <group position={at}>
    <M g={GEO.cyl} m={plainMat("#2a2a2c", 0.5, 0.6)} p={[0, 1.6, 0]} s={[0.05, 3.2, 0.05]} />
    <M g={GEO.box} m={plainMat("#2a2a2c", 0.5, 0.6)} p={[-Math.sign(at[0]) * 0.25, 3.18, 0]} s={[0.55, 0.05, 0.05]} />
    <M g={GEO.sphere} m={mat("lampG" + night, () => new THREE.MeshStandardMaterial({ color: "#fff2c8", emissive: "#ffc860", emissiveIntensity: night ? 2.2 : 0.2 }))} p={[-Math.sign(at[0]) * 0.5, 3.02, 0]} s={0.13} shadow={false} />
    {night ? <pointLight position={[-Math.sign(at[0]) * 0.5, 2.9, 0]} intensity={6} distance={9} decay={1.6} color="#ffbe68" /> : null}
  </group>
);
export const LAMPS: V[] = [[2.75, 0, 6.8], [-2.75, 0, 3.2], [2.75, 0, -0.6], [-2.75, 0, -4.5], [2.75, 0, -8.4]];

// ------------------------------------------------------------------ the haveli with the dark doorway (end of the street)
export const HAVELI_Z = -15.5;
const Haveli: React.FC<{ night: boolean }> = ({ night }) => {
  const wm = wallMat("#c89a6a"), tm = woodMat("#4a2a1a");
  return (
    <group position={[0, 0, HAVELI_Z]}>
      <M g={GEO.box} m={wm} p={[0, 3, -1.5]} s={[9, 6, 3]} />
      <M g={GEO.box} m={tm} p={[0, 6.1, 0]} s={[9.3, 0.25, 0.3]} />
      {[-3.2, -1.6, 1.6, 3.2].map((x) => <Window key={x} p={[x, 4.2, 0.02]} trim="#4a2a1a" shut={0.2} night={night} />)}
      {/* big arched doorway: dark inside */}
      <M g={GEO.box} m={tm} p={[0, 1.4, 0.02]} s={[2.2, 2.9, 0.12]} />
      <M g={GEO.box} m={darkMat()} p={[0, 1.3, 0.06]} s={[1.8, 2.6, 0.06]} shadow={false} />
      <mesh position={[0, 2.6, 0.07]} material={darkMat()}><circleGeometry args={[0.9, 24, 0, Math.PI]} /></mesh>
      {[-1, 1].map((k) => <group key={k} position={[k * 0.9, 1.3, 0.1]} rotation={[0, k * 1.2, 0]}><M g={GEO.box} m={woodMat("#3a2010")} p={[-k * 0.45, 0, 0]} s={[0.9, 2.6, 0.08]} /></group>)}
      {[-1.4, 1.4].map((x) => <M key={x} g={GEO.cyl} m={plainMat("#e8dcc0", 0.8)} p={[x, 1.6, 0.3]} s={[0.16, 3.2, 0.16]} />)}
    </group>
  );
};

// ------------------------------------------------------------------ the whole set
export const Town: React.FC<{ t: number; shut: number; night: boolean }> = ({ t, shut, night }) => {
  const ground = useMemo(() => new THREE.MeshStandardMaterial({ map: dirtTex(40, "#8a7a58"), roughness: 1, color: "#ffffff" }), []);
  const road = useMemo(() => new THREE.MeshStandardMaterial({ map: roadTex(), roughness: 1, color: "#ffffff" }), []);
  const bark = useMemo(() => new THREE.MeshStandardMaterial({ map: barkTex(1, 3), roughness: 0.95, color: "#ffffff" }), []);
  const BACK_TREES: [number, number, number][] = [[-9.5, 7, 1.1], [-10, -1, 1.3], [-9.8, -9, 1.2], [9.6, 6, 1.2], [10, -3, 1.1], [9.6, -11, 1.3], [-6, -19, 1.4], [6.5, -19.5, 1.3]];
  const leaves = useLeaves([...BACK_TREES.map(([x, z, s]) => ({ c: [x, 4.8 * s, z] as V, r: 2.0 * s, n: 260 })), { c: [-4.6, 6.2, -14.2], r: 3.0, n: 520 }, { c: [-3.2, 5.0, -13.0], r: 2.0, n: 260 }], 33, 0.34);
  const sway = Math.sin(t * 0.7) * 0.006;
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} material={ground}><planeGeometry args={[220, 220]} /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, -3]} material={road}><planeGeometry args={[6, 36]} /></mesh>
      {[-1, 1].map((k) => <M key={k} g={GEO.box} m={plainMat("#b8ac98", 0.95)} p={[k * 2.85, 0.05, -3]} s={[0.3, 0.1, 36]} />)}
      {HOUSES.map((h, k) => <HouseM key={k} h={h} shut={shut} night={night} />)}
      {LAMPS.map((a, k) => <Lamp key={k} at={a} night={night} />)}
      <Haveli night={night} />
      {/* banyan beside the haveli and trees behind the houses */}
      <M g={GEO.cyl} m={bark} p={[-4.6, 2.2, -14.2]} s={[0.55, 4.4, 0.55]} />
      {[-0.6, 0.6].map((k) => <M key={k} g={GEO.cyl} m={bark} p={[-4.6 + k * 1.2, 2.3, -14.2 + k * 0.4]} r={[0, 0, -k * 0.6]} s={[0.14, 3.2, 0.14]} />)}
      {BACK_TREES.map(([x, z, s], k) => <M key={"bt" + k} g={GEO.cyl} m={bark} p={[x, 2.2 * s, z]} s={[0.3 * s, 4.4 * s, 0.3 * s]} />)}
      <group rotation={[sway, 0, sway]}><primitive object={leaves} /></group>
      {[[-60, -95, 32], [10, -115, 44], [70, -88, 30], [-95, 20, 36], [95, 30, 34], [-25, 100, 40], [40, 95, 36]].map(([x, z, r], k) => <mesh key={"hill" + k} position={[x, -r * 0.72, z]} scale={[r * 1.6, r, r]} material={plainMat("#5a6a40", 1)}><sphereGeometry args={[1, 24, 12]} /></mesh>)}
    </group>
  );
};

// ------------------------------------------------------------------ props
/** clay pot (matka) */
export const Matka: React.FC<{ s?: number }> = ({ s = 1 }) => {
  const geo = useMemo(() => { const pts: THREE.Vector2[] = []; for (let i = 0; i <= 20; i++) { const u = i / 20; const r = u < 0.85 ? 0.05 + Math.sin(u / 0.85 * Math.PI) * 0.17 + u * 0.02 : 0.085 + (u - 0.85) * 0.25; pts.push(new THREE.Vector2(r, u * 0.36)); } return new THREE.LatheGeometry(pts, 24); }, []);
  const m = mat("matka", () => new THREE.MeshStandardMaterial({ color: "#b8562e", roughness: 0.85, side: THREE.DoubleSide }));
  return <group scale={s}><mesh geometry={geo} material={m} /><mesh position={[0, 0.2, 0]} rotation={[Math.PI / 2, 0, 0]} material={plainMat("#e8d8b0", 0.9)}><torusGeometry args={[0.2, 0.012, 6, 24]} /></mesh></group>;
};

/** fruit cart; tip tilts it about the axle; fallen=true knocks the wheel off */
export const Cart: React.FC<{ tip: number; broken: number }> = ({ tip, broken }) => {
  const wm = woodMat("#8a5a2e");
  const fruit = useMemo(() => { const r = rng(9); return Array.from({ length: 22 }, () => [(r() - 0.5) * 1.1, 0.06 + r() * 0.12, (r() - 0.5) * 0.6, r() < 0.5 ? 0 : r() < 0.5 ? 1 : 2] as const); }, []);
  const fm = ["#e8a020", "#c8281e", "#7ab030"].map((c) => plainMat(c, 0.5));
  return (
    <group>
      <group position={[0, 0.45, 0]} rotation={[0, 0, tip * 0.5 - broken * 0.18]}>
        <M g={GEO.box} m={wm} p={[0, 0.25, 0]} s={[1.5, 0.08, 0.8]} />
        {[-1, 1].map((k) => <M key={k} g={GEO.box} m={wm} p={[0, 0.35, k * 0.38]} s={[1.5, 0.2, 0.04]} />)}
        {[-1, 1].map((k) => <M key={"h" + k} g={GEO.cyl} m={wm} p={[1.15, 0.3, k * 0.3]} r={[0, 0, Math.PI / 2]} s={[0.03, 0.9, 0.03]} />)}
        {fruit.map(([x, y, z, c], k) => <M key={"f" + k} g={GEO.sphereLo} m={fm[c]} p={[x, 0.3 + y, z]} s={0.07} />)}
      </group>
      {[-1, 1].map((k) => <mesh key={"w" + k} position={k < 0 && broken > 0 ? [-0.2 - broken * 0.5, 0.28, k * 0.48 - broken * 0.25] : [0, 0.45, k * 0.48]} rotation={k < 0 && broken > 0 ? [Math.PI / 2, 0, 0] : [0, 0, 0]} material={wm}><torusGeometry args={[0.4, 0.04, 6, 18]} /></mesh>)}
    </group>
  );
};

// ------------------------------------------------------------------ signs for key words (billboards face the camera)
const glow = (c: string, e: string, k = 1) => mat("glow" + c + e + k, () => new THREE.MeshStandardMaterial({ color: c, emissive: e, emissiveIntensity: 0.9 * k, roughness: 0.35, metalness: 0.2 }));
const textTex = (txt: string, fg: string, stroke: string, font = 300) => canvasTex("tx" + txt + fg, 512, (x, n) => {
  x.clearRect(0, 0, n, n); x.font = `900 ${font}px 'Noto Sans', sans-serif`; x.textAlign = "center"; x.textBaseline = "middle";
  x.lineWidth = 26; x.strokeStyle = stroke; x.strokeText(txt, n / 2, n / 2 + 10); x.fillStyle = fg; x.fillText(txt, n / 2, n / 2 + 10);
}, [1, 1]);

/** gold medal with "20" */
export const Medal: React.FC = () => (
  <group>
    {[-1, 1].map((k) => <M key={k} g={GEO.box} m={plainMat("#c8202a", 0.6)} p={[k * 0.06, 0.2, -0.01]} r={[0, 0, k * 0.35]} s={[0.07, 0.26, 0.01]} shadow={false} />)}
    <mesh rotation={[Math.PI / 2, 0, 0]} material={mat("medal", () => new THREE.MeshStandardMaterial({ color: "#f0c040", metalness: 0.85, roughness: 0.25, emissive: "#a07010", emissiveIntensity: 0.5 }))}><cylinderGeometry args={[0.15, 0.15, 0.03, 32]} /></mesh>
    <mesh position={[0, 0, 0.017]} material={mat("medalTx", () => new THREE.MeshBasicMaterial({ map: textTex("20", "#7a3a00", "#ffe490", 290), transparent: true }))}><planeGeometry args={[0.27, 0.27]} /></mesh>
  </group>
);
/** crescent moon ("feku chand") */
export const Crescent: React.FC = () => {
  const geo = useMemo(() => { const s = new THREE.Shape(); s.absarc(0, 0, 0.2, Math.PI * 0.35, Math.PI * 1.65, false); s.absarc(0.09, 0, 0.16, Math.PI * 1.55, Math.PI * 0.45, true); return new THREE.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2, curveSegments: 24 }); }, []);
  return <mesh geometry={geo} material={glow("#ffe890", "#ffc830", 1.1)} />;
};
/** "?" floating over a puzzled head */
export const QMark: React.FC = () => <mesh material={mat("qm", () => new THREE.MeshBasicMaterial({ map: textTex("?", "#ffffff", "#20263a", 400), transparent: true, depthWrite: false }))}><planeGeometry args={[0.32, 0.32]} /></mesh>;
/** idea light bulb */
export const Bulb: React.FC<{ t: number }> = ({ t }) => (
  <group>
    <M g={GEO.sphere} m={glow("#fff6c0", "#ffd84a", 1.4)} p={[0, 0.06, 0]} s={0.085} shadow={false} />
    <M g={GEO.cyl} m={plainMat("#9a9aa0", 0.4, 0.8)} p={[0, -0.04, 0]} s={[0.04, 0.06, 0.04]} shadow={false} />
    {Array.from({ length: 8 }, (_, k) => { const a = (k / 8) * Math.PI * 2, l = 0.05 + 0.02 * Math.sin(t * 12 + k); return <M key={k} g={GEO.box} m={glow("#fff0a0", "#ffd030", 1.2)} p={[Math.cos(a) * 0.15, 0.06 + Math.sin(a) * 0.15, 0]} r={[0, 0, a]} s={[l, 0.012, 0.01]} shadow={false} />; })}
  </group>
);
/** open book ("gyani") */
export const Book: React.FC = () => (
  <group>
    {[-1, 1].map((k) => <group key={k} rotation={[0, 0, k * 0.22]}><M g={GEO.box} m={plainMat("#7a2a1a", 0.7)} p={[k * 0.12, 0, -0.008]} s={[0.24, 0.32, 0.012]} shadow={false} /><M g={GEO.box} m={glow("#fffaf0", "#fff0c0", 0.4)} p={[k * 0.115, 0, 0.002]} s={[0.22, 0.3, 0.012]} shadow={false} />{[0.08, 0.03, -0.02, -0.07].map((y) => <M key={y} g={GEO.box} m={plainMat("#8a7a6a", 1)} p={[k * 0.115, y, 0.01]} s={[0.15, 0.008, 0.002]} shadow={false} />)}</group>)}
  </group>
);
/** heart (courage, love, like) */
export const HeartSign: React.FC<{ c?: string; e?: string }> = ({ c = "#e8283a", e = "#ff3048" }) => {
  const geo = useMemo(() => { const s = new THREE.Shape(); s.moveTo(0, -0.5); s.bezierCurveTo(0.15, -0.3, 0.55, -0.05, 0.5, 0.2); s.bezierCurveTo(0.45, 0.48, 0.08, 0.5, 0, 0.25); s.bezierCurveTo(-0.08, 0.5, -0.45, 0.48, -0.5, 0.2); s.bezierCurveTo(-0.55, -0.05, -0.15, -0.3, 0, -0.5); const g = new THREE.ExtrudeGeometry(s, { depth: 0.14, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 3, curveSegments: 18 }); g.translate(0, 0, -0.07); return g; }, []);
  return <mesh geometry={geo} material={glow(c, e, 0.8)} />;
};
/** comment speech bubble */
export const Bubble: React.FC = () => (
  <group>
    <M g={GEO.sphere} m={glow("#ffffff", "#e8f0ff", 0.35)} s={[0.3, 0.2, 0.06]} shadow={false} />
    <M g={GEO.cone} m={glow("#ffffff", "#e8f0ff", 0.35)} p={[-0.15, -0.2, 0]} r={[0, 0, 0.5]} s={[0.07, 0.12, 0.04]} shadow={false} />
    {[-1, 0, 1].map((k) => <M key={k} g={GEO.sphereLo} m={plainMat("#2a3248", 0.6)} p={[k * 0.1, 0, 0.06]} s={0.03} shadow={false} />)}
  </group>
);
/** courage flame */
export const Flame: React.FC<{ t: number }> = ({ t }) => (
  <group scale={[1, 1 + 0.08 * Math.sin(t * 14), 1]}>
    <M g={GEO.sphere} m={glow("#ff9a30", "#ff6a10", 1.4)} p={[0, 0, 0]} s={[0.1, 0.1, 0.1]} shadow={false} />
    <M g={GEO.cone} m={glow("#ffb040", "#ff7a18", 1.4)} p={[0, 0.14, 0]} s={[0.1, 0.22, 0.1]} shadow={false} />
    <M g={GEO.cone} m={glow("#fff0a0", "#ffd040", 1.6)} p={[0, 0.08, 0.04]} s={[0.05, 0.13, 0.05]} shadow={false} />
  </group>
);
/** rope coils around two people tied back to back */
export const Rope: React.FC<{ r: number }> = ({ r }) => (
  <group>{[0.75, 0.95, 1.15].map((y) => <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]} material={mat("rope", () => new THREE.MeshStandardMaterial({ color: "#c8a868", roughness: 1 }))}><torusGeometry args={[r, 0.025, 6, 30]} /></mesh>)}</group>
);
export { clothMat };
