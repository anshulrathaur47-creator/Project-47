// "26/11 ki asli ladaai courtroom mein" promo reel for the film Prahaar (Netflix), 9:16 2K.
// Code-built 3D sets: night skyline + candle memorial, flying newspapers, case-file desk, 12 folders merging
// into one chargesheet, evidence board with red strings, courtroom gavel, film-reel ending.
// No logos, posters, footage or likenesses of real people: names appear only as text.
import React, { useMemo } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import { AbsoluteFill, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";
import { Human, hRest, HLook, HPose } from "./Real";

const FPS = 30;
export const DUR = 65.6;
// set to the badge file in public/ once the user provides it (e.g. "netflix-original.png")
const TITLE_BADGE: string | null = "netflix-n-badge.png";
export const DURATION = Math.round(DUR * FPS);
export const RES = 4 / 3;
const SW = 1080, SH = 1920;
const RED = "#e5161f", GOLD = "#ffc94a";

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const eio = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const eout = (k: number) => 1 - Math.pow(1 - k, 3);
const back = (k: number) => { const c1 = 1.9, c3 = c1 + 1; return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2); };
type V3 = [number, number, number];
const L3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const hash = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

// ---------------------------------------------------------------- VO beats (Whisper)
const T = {
  yaad: 0.0, lekin: 3.06, sadkon: 6.68, nahi: 7.26, court: 8.34, files: 9.12,
  head: 12.06, gehri: 14.08, jaanch: 16.22, insaaf: 17.04,
  kasab: 18.9, zinda: 19.92, sawaal: 21.26, desh: 23.54, duniya: 24.06, jhutla: 26.76,
  alag: 28.4, baarah: 30.38, sheets: 31.04, spp: 32.66, nikam: 34.1, ekhi: 35.1, majboot: 35.66, faisla: 37.38,
  saazish: 39.38, saboot: 40.2, saath: 41.4,
  gawah: 43.86, tasveer: 45.2, tech: 46.46, jod: 47.44, adalat: 48.62, pahuncha: 49.26,
  real: 50.96, reel: 52.74, kahani: 54.7, insaaf2: 56.84, prahaar: 60.34, netflix: 62.04,
};
const SITES = ["CST STATION", "LEOPOLD CAFE", "TAJ HOTEL", "OBEROI-TRIDENT", "NARIMAN HOUSE", "CAMA HOSPITAL", "METRO CINEMA", "RANG BHAVAN LANE", "GIRGAUM CHOWPATTY", "VILE PARLE", "MAZGAON", "BADHWAR PARK"];

// ---------------------------------------------------------------- canvas textures
const texCache = new Map<string, THREE.CanvasTexture>();
const ctex = (key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
  if (!texCache.has(key)) { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d")!); const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; texCache.set(key, tx); }
  return texCache.get(key)!;
};
const windowsTex = (seed: number) => ctex("win" + seed, 128, 512, (g) => {
  g.fillStyle = "#0b0f18"; g.fillRect(0, 0, 128, 512);
  for (let r = 0; r < 40; r++) for (let c = 0; c < 6; c++) { const h = hash(seed * 91 + r * 7 + c); if (h > 0.62) { g.fillStyle = h > 0.9 ? "#ffd9a0" : "#c98f48"; g.fillRect(8 + c * 20, 6 + r * 12.6, 11, 7); } }
});
const paperTex = (i: number) => ctex("paper" + i, 512, 720, (g) => {
  const heads = ["MUMBAI UNDER ATTACK", "TERROR IN MUMBAI", "26/11: CITY IN SHOCK", "60 HOURS OF FEAR", "ONE ATTACKER CAUGHT ALIVE", "NATION MOURNS"];
  g.fillStyle = "#e9e2d0"; g.fillRect(0, 0, 512, 720);
  g.fillStyle = "#111"; g.font = "bold 30px PoppinsB"; g.textAlign = "center"; g.fillText("THE DAILY NEWS", 256, 48);
  g.fillRect(24, 62, 464, 4);
  g.font = "bold 46px Anton"; const h = heads[i % heads.length];
  const words = h.split(" "); let line = "", y = 124; const lines: string[] = [];
  words.forEach((w) => { if ((line + " " + w).length > 14) { lines.push(line); line = w; } else line = line ? line + " " + w : w; }); lines.push(line);
  lines.forEach((l) => { g.fillText(l, 256, y); y += 52; });
  g.fillStyle = "#5b5b58"; g.fillRect(24, y + 4, 300, 200);
  g.fillStyle = "#9a9a94"; for (let k = 0; k < 26; k++) { const col = k < 13 ? 0 : 1; g.fillRect(col ? 340 : 24, y + 230 + (k % 13) * 22 - (col ? 226 : 0) + (col ? 0 : 0), col ? 148 : 464 * (0.6 + 0.4 * hash(i * 50 + k)), 9); }
});
const labelTex = (key: string, top: string, main: string, w = 512, h = 300, color = "#1a1a1a", bg = "#d9b77a") => ctex(key, w, h, (g) => {
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.fillStyle = "rgba(0,0,0,0.12)"; for (let i = 0; i < 40; i++) g.fillRect(hash(i) * w, hash(i + 3) * h, 2, 2);
  g.fillStyle = "#fffaf0"; g.fillRect(w * 0.1, h * 0.26, w * 0.8, h * 0.5);
  g.strokeStyle = "#222"; g.lineWidth = 3; g.strokeRect(w * 0.1, h * 0.26, w * 0.8, h * 0.5);
  g.fillStyle = "#555"; g.font = `bold ${Math.round(h * 0.09)}px PoppinsS`; g.textAlign = "center"; g.fillText(top, w / 2, h * 0.4);
  g.fillStyle = color; g.font = `${Math.round(h * 0.16)}px Anton`; g.fillText(main, w / 2, h * 0.64);
});
const stampTex = (key: string, text: string) => ctex(key, 800, 220, (g) => {
  g.clearRect(0, 0, 800, 220); g.strokeStyle = "rgba(210,20,28,0.92)"; g.lineWidth = 14; g.strokeRect(14, 14, 772, 192);
  g.fillStyle = "rgba(210,20,28,0.92)"; g.font = "110px Anton"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, 400, 116);
  g.globalCompositeOperation = "destination-out"; for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(0,0,0,${hash(i) * 0.7})`; g.fillRect(hash(i * 3) * 800, hash(i * 7) * 220, 3 + hash(i) * 5, 2 + hash(i * 2) * 4); }
});
const corkTex = () => ctex("cork", 512, 512, (g) => { g.fillStyle = "#8a5d34"; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 4000; i++) { g.fillStyle = hash(i) > 0.5 ? "rgba(60,35,15,0.5)" : "rgba(200,150,90,0.35)"; g.fillRect(hash(i * 3) * 512, hash(i * 5) * 512, 2 + hash(i) * 3, 2 + hash(i * 9) * 3); } });
const woodTex = () => ctex("wood", 512, 512, (g) => { g.fillStyle = "#4a2a16"; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 90; i++) { g.strokeStyle = `rgba(${hash(i) > 0.5 ? "30,15,5" : "110,65,35"},0.35)`; g.lineWidth = 1 + hash(i) * 3; g.beginPath(); const y = hash(i * 7) * 512; g.moveTo(0, y); for (let x = 0; x <= 512; x += 32) g.lineTo(x, y + Math.sin(x / 60 + i) * 6); g.stroke(); } });
const cardTex = (kind: string) => ctex("card" + kind, 400, 480, (g) => {
  g.fillStyle = "#f4efe3"; g.fillRect(0, 0, 400, 480);
  g.fillStyle = "#222"; g.font = "44px Anton"; g.textAlign = "center";
  const art = (f: () => void) => { g.save(); f(); g.restore(); };
  if (kind === "witness") art(() => { for (let k = 0; k < 3; k++) { const x = 90 + k * 110; g.fillStyle = "#3a3f4a"; g.beginPath(); g.arc(x, 150, 34, 0, 7); g.fill(); g.fillRect(x - 46, 194, 92, 130); } });
  if (kind === "photo") art(() => { g.fillStyle = "#2c3644"; g.fillRect(40, 70, 320, 240); g.fillStyle = "#7d8da3"; g.beginPath(); g.moveTo(40, 310); g.lineTo(150, 180); g.lineTo(230, 260); g.lineTo(290, 200); g.lineTo(360, 310); g.fill(); g.fillStyle = "#d8c88a"; g.beginPath(); g.arc(300, 120, 24, 0, 7); g.fill(); });
  if (kind === "calls") art(() => { g.strokeStyle = "#333"; g.lineWidth = 4; for (let k = 0; k < 7; k++) { g.fillStyle = k % 3 === 1 ? "#d21a1a" : "#555"; g.fillRect(50, 80 + k * 34, 300 * (0.5 + 0.5 * hash(k)), 14); } g.font = "30px PoppinsB"; g.fillStyle = "#222"; g.fillText("CALL LOGS", 200, 360); });
  if (kind === "gps") art(() => { g.strokeStyle = "#9aa3ad"; g.lineWidth = 2; for (let k = 0; k < 8; k++) { g.beginPath(); g.moveTo(40, 70 + k * 34); g.lineTo(360, 70 + k * 34); g.stroke(); g.beginPath(); g.moveTo(40 + k * 45, 70); g.lineTo(40 + k * 45, 310); g.stroke(); } g.strokeStyle = "#d21a1a"; g.lineWidth = 6; g.setLineDash([12, 10]); g.beginPath(); g.moveTo(60, 290); g.bezierCurveTo(140, 120, 240, 300, 320, 120); g.stroke(); g.setLineDash([]); g.fillStyle = "#d21a1a"; g.beginPath(); g.arc(320, 110, 18, 0, 7); g.fill(); });
  if (kind === "cctv") art(() => { g.fillStyle = "#333"; g.fillRect(90, 140, 200, 80); g.beginPath(); g.moveTo(290, 150); g.lineTo(340, 130); g.lineTo(340, 230); g.lineTo(290, 210); g.fill(); g.fillRect(170, 220, 20, 90); g.fillStyle = "#d21a1a"; g.beginPath(); g.arc(120, 165, 10, 0, 7); g.fill(); });
  if (kind === "sheet") art(() => { g.fillStyle = "#7a1010"; g.fillRect(0, 0, 400, 480); g.fillStyle = "#f4efe3"; g.font = "56px Anton"; g.fillText("CHARGESHEET", 200, 200); g.font = "44px Anton"; g.fillText("26/11", 200, 270); });
  const lab: Record<string, string> = { witness: "GAWAH", photo: "TASVEER", calls: "TECHNICAL", gps: "TECHNICAL", cctv: "TECHNICAL", sheet: "" };
  if (lab[kind]) { g.fillStyle = "#111"; g.font = "50px Anton"; g.fillText(lab[kind], 200, 440); }
});
const glowTex = () => ctex("glow", 128, 128, (g) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.3, "rgba(255,255,255,0.5)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); });
const filmTex = () => ctex("film", 2048, 256, (g) => {
  g.fillStyle = "#0b0b0b"; g.fillRect(0, 0, 2048, 256);
  for (let i = 0; i < 64; i++) { g.fillStyle = "#e9e2d0"; g.fillRect(i * 32 + 8, 12, 16, 18); g.fillRect(i * 32 + 8, 226, 16, 18); }
  const pics = ["#2c3644", "#6b4a2a", "#3a1414", "#1f2a1f", "#46403a", "#2b2b38", "#5a1a1a", "#203040"];
  for (let f = 0; f < 8; f++) { const x = f * 256 + 14; const gr = g.createLinearGradient(x, 40, x + 228, 216); gr.addColorStop(0, pics[f]); gr.addColorStop(1, "#0d0d0d"); g.fillStyle = gr; g.fillRect(x, 40, 228, 176); g.fillStyle = "rgba(255,210,140,0.5)"; g.font = "40px Anton"; g.textAlign = "center"; g.fillText(["26/11", "JAANCH", "SABOOT", "GAWAH", "CHARGESHEET", "ADALAT", "INSAAF", "PRAHAAR"][f], x + 114, 140); }
});

// ---------------------------------------------------------------- materials / primitives
const mats = new Map<string, THREE.Material>();
const M = <T extends THREE.Material>(key: string, make: () => T) => { if (!mats.has(key)) mats.set(key, make()); return mats.get(key)! as T; };
const std = (key: string, color: string, o: Partial<THREE.MeshStandardMaterialParameters> = {}) => M(key, () => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.05, ...o }));
const basic = (key: string, color: string) => M(key, () => new THREE.MeshBasicMaterial({ color, toneMapped: false }));
const B: React.FC<{ s: V3; p: V3; m: THREE.Material; r?: V3 }> = ({ s, p, m, r }) => <mesh position={p} rotation={r ?? [0, 0, 0]} material={m}><boxGeometry args={s} /></mesh>;
const Tex: React.FC<{ map: THREE.Texture; w: number; h: number; p: V3; r?: V3; lit?: boolean; o?: number }> = ({ map, w, h, p, r, lit, o = 1 }) => (
  <mesh position={p} rotation={r ?? [0, 0, 0]}><planeGeometry args={[w, h]} />{lit ? <meshStandardMaterial map={map} roughness={0.8} transparent={o < 1} opacity={o} side={THREE.DoubleSide} /> : <meshBasicMaterial map={map} toneMapped={false} transparent opacity={o} side={THREE.DoubleSide} depthWrite={o >= 1} />}</mesh>
);
const Glow: React.FC<{ p: V3; s: number; c: string; o?: number }> = ({ p, s, c, o = 1 }) => (
  <sprite position={p} scale={[s, s, 1]}><spriteMaterial map={glowTex()} color={c} transparent opacity={o} blending={THREE.AdditiveBlending} depthWrite={false} /></sprite>
);

const Spot: React.FC<{ p: V3; tg: V3; angle: number; pen: number; i: number; d: number; c: string }> = ({ p, tg, angle, pen, i, d, c }) => {
  const o = useMemo(() => { const l = new THREE.SpotLight(c, i, d, angle, pen, 1.25); const t = new THREE.Object3D(); l.target = t; return { l, t }; }, []);
  o.l.intensity = i; o.l.position.set(...p); o.t.position.set(...tg);
  return <><primitive object={o.l} /><primitive object={o.t} /></>;
};
// ---------------------------------------------------------------- characters (generic cartoon people, no real likeness)
const P = (o: Partial<HPose>): HPose => ({ ...hRest(), ...o });
const Person: React.FC<{ look: HLook; p: HPose; at: V3; yaw?: number; s?: number; bands?: boolean }> = ({ look, p, at, yaw = 0, s = 1, bands }) => (
  <group position={at} rotation={[0, yaw, 0]} scale={[s, s, s]}>
    <Human look={look} p={p} />
  </group>
);
const PROS: HLook = { skin: "#b47c55", hair: "#2a2420", hairStyle: "short", top: "#f4f2ec", topStyle: "shirt", vest: "#111114", bottom: "#141416", bottomStyle: "pants", moustache: "#2a2420", chappal: "plain" };
const JUDGE: HLook = { skin: "#c89a78", hair: "#d8d4cc", hairStyle: "short", top: "#0d0d10", topStyle: "kurta", bottom: "#0d0d10", bottomStyle: "pants", glasses: "#2a2a2a", moustache: "#d0ccc4" };
const COP: HLook = { skin: "#9a6a44", hair: "#120c08", hairStyle: "short", top: "#b9a46c", topStyle: "shirt", bottom: "#b9a46c", bottomStyle: "pants", cap: "#2e3566", moustache: "#120c08", chappal: "plain" };
const DEF: HLook = { skin: "#e0b890", hair: "#1a120c", hairStyle: "bob", top: "#16161a", topStyle: "shirt", bottom: "#16161a", bottomStyle: "pants", lip: "#a8505a", chappal: "plain" };
const WIT1: HLook = { skin: "#a8724a", hair: "#140c08", hairStyle: "bun", top: "#2f7a86", topStyle: "blouse", bottom: "#2f7a86", bottomStyle: "saree", pallu: "#e0b040", bindi: true, chappal: "plain" };
const WIT2: HLook = { skin: "#8a5a38", hair: "#1a120c", hairStyle: "short", top: "#d8cfb8", topStyle: "kurta", bottom: "#e8e2d2", bottomStyle: "pants", stubble: "#2a1a10", chappal: "plain" };
const CROWD: HLook[] = [
  { skin: "#b07a52", hair: "#140c08", hairStyle: "bun", top: "#f2efe8", topStyle: "blouse", bottom: "#f2efe8", bottomStyle: "saree", pallu: "#d8d0c0", bindi: true },
  { skin: "#9a6a44", hair: "#1a120c", hairStyle: "short", top: "#efeae0", topStyle: "kurta", bottom: "#efeae0", bottomStyle: "pants", moustache: "#1a120c" },
  { skin: "#c48e66", hair: "#120a06", hairStyle: "kidgirl", top: "#e8e4dc", topStyle: "frock", bottom: "#e8e4dc", bottomStyle: "shorts" },
  { skin: "#8a5a38", hair: "#d0ccc4", hairStyle: "short", top: "#e6e0d2", topStyle: "kurta", bottom: "#e6e0d2", bottomStyle: "dhoti", beard: "#d8d4cc", glasses: "#3a3a3a" },
  { skin: "#d0a07a", hair: "#1a120c", hairStyle: "bob", top: "#2a2a30", topStyle: "shirt", bottom: "#3a3a44", bottomStyle: "pants" },
  { skin: "#a06a48", hair: "#1a120c", hairStyle: "short", top: "#f4f2ee", topStyle: "shirt", bottom: "#2a2a30", bottomStyle: "pants", stubble: "#2a1a10" },
  { skin: "#b88058", hair: "#140c08", hairStyle: "bun", top: "#e8e0d0", topStyle: "blouse", bottom: "#e8e0d0", bottomStyle: "saree", pallu: "#c03030", bindi: true },
  { skin: "#94643e", hair: "#120a06", hairStyle: "kid", top: "#f0ece2", topStyle: "shirt", bottom: "#4a4a52", bottomStyle: "shorts" },
  { skin: "#c08860", hair: "#2a2018", hairStyle: "short", top: "#ece6da", topStyle: "kurta", bottom: "#ece6da", bottomStyle: "pants", moustache: "#2a2018" },
];
const flame = (t: number, i: number) => <><Glow p={[0, -0.02, 0.06]} s={0.26 * (0.8 + 0.2 * Math.sin(t * 11 + i))} c="#ffb347" /><Glow p={[0, -0.02, 0.06]} s={0.08} c="#fff3c0" /></>;
// candle-light vigil: people in white holding candles, eyes closed, some crying
const Vigil: React.FC<{ t: number }> = ({ t }) => (
  <group>
    {CROWD.map((lk, i) => {
      const x = -4.8 + i * 1.2 + (hash(i * 11) - 0.5) * 0.3, z = 4.3 - (i % 2) * 0.5;
      const s = lk.hairStyle === "kid" || lk.hairStyle === "kidgirl" ? 0.66 : 0.96 + hash(i) * 0.08;
      const br = Math.sin(t * 1.4 + i) * 0.03;
      return <Person key={i} look={lk} at={[x, 0, z]} yaw={(hash(i * 3) - 0.5) * 0.4} s={s} p={P({ armL: [-0.55, 0.32], armR: [-0.55, -0.32], elbowL: -1.75, elbowR: -1.75, headPitch: 0.28 + br, eyes: i % 3 === 0 ? 0.08 : 0.35, brow: -0.5, smile: -0.4, tear: i % 3 === 0 ? 1 : 0, spine: 0.06, handR: i % 2 ? flame(t, i) : null, handL: i % 2 ? null : flame(t, i) })} />;
    })}
  </group>
);
// police officer stopping the road ("sadkon par nahi")
const Cops: React.FC<{ t: number }> = ({ t }) => {
  const up = eout(seg(t, T.nahi - 0.2, T.nahi + 0.15));
  return <group>
    <Person look={COP} at={[1.5, 0, 10.1]} s={1} p={P({ armR: [lerp(0, -1.45, up), lerp(-0.1, -0.15, up)], elbowR: lerp(-0.15, -1.3, up), anger: 0.6 * up, brow: 0.5, mouth: 0.25 * up, headPitch: -0.05 })} />
    <pointLight position={[1.6, 2.2, 13.2]} intensity={40} distance={8} decay={1.3} color="#ffd9b0" />
    <Person look={COP} at={[3.0, 0, 9.2]} yaw={-0.4} s={1} p={P({ armL: [0, 0.15], armR: [0, -0.15], anger: 0.3, headYaw: -0.3 })} />
  </group>;
};
// the prosecutor at the case-file desk (desk set is 2.6x scale)
const DS = 2.6;
const prosPose = (t: number): HPose => {
  const slam = (t0: number) => { const a = seg(t, t0 - 0.45, t0 - 0.05), b = seg(t, t0 - 0.05, t0 + 0.05); return a * (1 - b); };
  const s1 = slam(T.zinda), s2 = slam(T.jhutla);
  if (t < 18.1) { const f = Math.sin(t * 5) * 0.12; return P({ armR: [-0.95 + f, -0.05], armL: [-0.8, 0.1], elbowR: -0.5, elbowL: -0.7, headPitch: 0.45, spine: 0.3, brow: 0.4, lookY: -0.3 }); }
  if (t < 21.2) return P({ armR: [lerp(-0.85, -2.0, s1), -0.05], elbowR: lerp(-0.3, -1.2, s1), armL: [-0.6, 0.15], elbowL: -0.6, headPitch: 0.4, spine: 0.32, anger: 0.5, brow: 0.6, mouth: t > T.zinda && t < T.zinda + 0.6 ? 0.4 : 0.1 });
  if (t < 23.3) return P({ armR: [-0.35, -0.1], elbowR: -2.45, armL: [0.05, 0.12], elbowL: -0.2, headPitch: -0.12, headYaw: 0.15, lookY: 0.4, lookX: 0.3, brow: 0.7, spine: 0.08, smile: -0.2 });
  if (t < 28.3) return P({ armL: [lerp(-0.85, -2.0, s2), 0.05], elbowL: lerp(-0.3, -1.2, s2), armR: [-0.6, -0.15], elbowR: -0.6, headPitch: 0.35, spine: 0.3, anger: 0.6, brow: 0.7, mouth: t > T.jhutla && t < T.jhutla + 0.6 ? 0.45 : 0.1 });
  if (t < 32.6) { const w = Math.sin(t * 2.2) * 0.1; return P({ armL: [-1.0 + w, -0.55], armR: [-1.0 - w, 0.55], elbowL: -0.3, elbowR: -0.3, headPitch: 0.5, spine: 0.35, brow: 0.5, lookY: -0.4 }); }
  if (t < 35.4) return P({ armR: [-0.35, -0.1], elbowR: -0.25, armL: [0.05, 0.12], elbowL: -0.2, headPitch: -0.05, smile: 0.35, brow: 0.3, spine: 0 });
  if (t < 38.5) { const m = eio(seg(t, T.majboot - 0.3, T.majboot + 1.1)); return P({ armL: [-1.1, lerp(-0.7, 0.25, m)], armR: [-1.1, lerp(0.7, -0.25, m)], elbowL: -0.4, elbowR: -0.4, headPitch: 0.45, spine: 0.3, anger: 0.3 * (1 - m), smile: 0.4 * m, brow: 0.4 }); }
  return P({ armL: [-1.3, -0.4], armR: [-1.3, 0.4], elbowL: -0.5, elbowR: -0.5, headPitch: 0.5, spine: 0.28, smile: 0.45, brow: 0.2 });
};
const DeskCast: React.FC<{ t: number }> = ({ t }) => {
  // an investigator walks in with the accused file and stands by (18.1 - 28.3)
  const w = seg(t, 18.1, 19.6);
  return <group>
    <Person look={PROS} at={[0, -0.75 * DS, -3.55]} s={DS} p={prosPose(t)} />
    <pointLight position={[0.8, 3.0, -0.6]} intensity={55} distance={9} decay={1.3} color="#ffe2b8" />
    <pointLight position={[-2.5, 3.5, -5.5]} intensity={30} distance={8} decay={1.3} color="#8aa8ff" />
    {t > 18 && t < 28.3 ? <Person look={COP} at={[lerp(7.5, 3.9, eout(w)), -0.75 * DS, -3.1]} yaw={-0.6} s={DS} p={P({ walk: 1 - w, phase: t * 7, armL: [0, 0.1], armR: [-0.4, -0.1], elbowR: -0.9, headYaw: -0.25, brow: 0.4, anger: 0.2 })} /> : null}
  </group>;
};
// the prosecutor and the witnesses at the evidence board (board set: feet at y = -4.4)
const BoardCast: React.FC<{ t: number }> = ({ t }) => {
  const pt = (t0: number) => eout(seg(t, t0 - 0.1, t0 + 0.35));
  const a = pt(T.gawah), b = pt(T.tasveer), c = pt(T.tech);
  const raise = Math.max(a, b, c);
  return <group>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -4.4, 3]} material={std("bfloor", "#1c120c", { roughness: 0.9 })}><planeGeometry args={[30, 14]} /></mesh>
    <Person look={PROS} at={[-2.1, -4.4, 2.6]} yaw={0.45} s={2.0} p={P({ armL: [lerp(0, -2.3, raise), lerp(0.1, -0.7, raise)], elbowL: -0.15, armR: [0.1, -0.1], headYaw: lerp(0, 0.6, raise), headPitch: -0.15, brow: 0.5, mouth: Math.max(0, Math.sin(t * 9)) * 0.25 })} />
    {[{ lk: WIT1, x: 1.9, z: 2.9, t0: T.gawah, yaw: -0.35 }, { lk: WIT2, x: 2.7, z: 2.1, t0: T.gawah + 0.4, yaw: -0.5 }].map((wv, i) => {
      const k = seg(t, wv.t0 - 1.2, wv.t0 + 0.2);
      return k > 0 ? <Person key={i} look={wv.lk} at={[lerp(wv.x + 3.5, wv.x, eout(k)), -4.4, wv.z]} yaw={wv.yaw} s={2.0} p={P({ walk: 1 - k, phase: t * 7 + i, armL: [0.05, 0.1], armR: [i ? -0.4 : 0.05, -0.1], elbowR: i ? -1.6 : -0.15, brow: 0.6, smile: -0.25, eyes: 0.9, headPitch: 0.05 })} /> : null;
    })}
  </group>;
};
// courtroom: judge strikes the gavel, prosecutor argues, defence lawyer, witness in the box
const CourtCast: React.FC<{ t: number; gav: number }> = ({ t, gav }) => {
  const up = clamp((-gav + 0.2) / 1.1); // 1 = gavel raised
  const talk = Math.max(0, Math.sin(t * 10)) * 0.3;
  return <group>
    <Person look={JUDGE} at={[0.75, 1.2, -4.95]} s={1.7} p={P({ armL: [lerp(-0.9, -1.8, up), -0.45], elbowL: lerp(-0.6, -1.1, up), armR: [-0.7, 0.1], elbowR: -1.0, headPitch: 0.15, headYaw: 0.15, brow: 0.6, anger: 0.4, mouth: t > T.pahuncha && t < T.pahuncha + 0.5 ? 0.35 : 0 })} />
    <Person look={PROS} at={[1.3, 0, 2.4]} yaw={Math.PI - 0.35} s={1.6} p={P({ armR: [-1.4, -0.3], elbowR: -0.2, armL: [-0.4, 0.1], elbowL: -1.2, headPitch: -0.2, brow: 0.5, mouth: talk })} />
    <Person look={DEF} at={[-1.5, 0, 2.7]} yaw={Math.PI + 0.3} s={1.6} p={P({ armL: [0, 0.1], armR: [0, -0.1], headPitch: 0.1, brow: -0.3 })} />
    <Person look={WIT1} at={[-5.2, 0, -2.75]} yaw={0.7} s={1.4} p={P({ armL: [-0.55, 0.3], armR: [-0.55, -0.3], elbowL: -0.8, elbowR: -0.8, brow: -0.4, smile: -0.3, eyes: 0.85, headPitch: 0.1 })} />
    {[-7.5, 7.5].map((x) => <Person key={x} look={COP} at={[x, 0, -1.5]} yaw={x < 0 ? 0.5 : -0.5} s={1.6} p={P({ armL: [0, 0.12], armR: [0, -0.12], brow: 0.3 })} />)}
  </group>;
};
// audience silhouettes watching the film
const Audience: React.FC<{ t: number }> = ({ t }) => (
  <group>{[-2.4, -1.2, 0, 1.2, 2.4].map((x, i) => <Person key={i} look={CROWD[(i * 2) % CROWD.length]} at={[x + (hash(i) - 0.5) * 0.2, -2.25, 5.2 + (i % 2) * 0.3]} yaw={Math.PI + (hash(i * 5) - 0.5) * 0.2} s={1} p={P({ headYaw: Math.sin(t * 0.5 + i) * 0.05 })} />)}</group>
);
// ---------------------------------------------------------------- set A: night skyline + candle memorial (origin)
const City: React.FC<{ t: number }> = ({ t }) => {
  const bld = useMemo(() => Array.from({ length: 34 }, (_, i) => ({ x: -70 + i * 4.3 + hash(i) * 2, h: 6 + hash(i * 3) * 22, w: 2.6 + hash(i * 5) * 2.2, z: -60 - hash(i * 7) * 14, seed: i % 8 })), []);
  const stone = std("stone", "#3c3026", { roughness: 0.9 });
  const flick = (i: number) => 0.75 + 0.25 * Math.sin(t * 13 + i * 2.1) * Math.sin(t * 7.3 + i);
  const barr = eout(seg(t, T.nahi - 0.3, T.nahi + 0.1));
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -30]} material={std("sea", "#08101c", { roughness: 0.25, metalness: 0.6 })}><planeGeometry args={[400, 80]} /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 15]} material={std("prom", "#2a2622", { roughness: 0.95 })}><planeGeometry args={[200, 30]} /></mesh>
      {bld.map((b, i) => <mesh key={i} position={[b.x, b.h / 2, b.z]}><boxGeometry args={[b.w, b.h, b.w]} /><meshStandardMaterial color="#0f1420" emissive="#ffffff" emissiveMap={windowsTex(b.seed)} emissiveIntensity={0.9} roughness={0.9} /></mesh>)}
      {/* generic heritage hotel with domes (no real facade) */}
      <group position={[14, 0, -48]}>
        <B s={[24, 11, 9]} p={[0, 5.5, 0]} m={stone} />
        {[-9, 0, 9].map((x, i) => <mesh key={x} position={[x, 11 + (i === 1 ? 3 : 1.5), 0]} material={std("dome", "#5a3f2e", { roughness: 0.7 })}><sphereGeometry args={[i === 1 ? 3.6 : 2.2, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} /></mesh>)}
        <B s={[3, 3, 3]} p={[0, 12.4, 0]} m={stone} />
        <mesh position={[0, 6, 4.52]}><planeGeometry args={[23, 10]} /><meshStandardMaterial color="#000" emissive="#ffffff" emissiveMap={windowsTex(3)} emissiveIntensity={0.6} transparent opacity={0.9} /></mesh>
      </group>
      {/* generic arch monument by the sea */}
      <group position={[-12, 0, -26]}>
        <B s={[2.2, 9, 2.2]} p={[-3.6, 4.5, 0]} m={stone} /><B s={[2.2, 9, 2.2]} p={[3.6, 4.5, 0]} m={stone} />
        <B s={[9.6, 2.4, 2.4]} p={[0, 10.2, 0]} m={stone} />
        <mesh position={[0, 7.6, 0]} rotation={[Math.PI / 2, 0, 0]} material={stone}><torusGeometry args={[2.5, 0.45, 8, 24, Math.PI]} /></mesh>
        <pointLight position={[0, 4, 4]} intensity={40} distance={18} color="#ffb060" decay={1.3} />
      </group>
      {/* candles */}
      {Array.from({ length: 42 }, (_, i) => { const x = -6 + (i % 14) * 0.9 + hash(i) * 0.3, z = 6 + Math.floor(i / 14) * 0.8 + hash(i * 2) * 0.3; const h = 0.25 + hash(i * 3) * 0.2; return (
        <group key={i} position={[x, 0, z]}>
          <mesh position={[0, h / 2, 0]} material={std("wax", "#f2e9d8", { roughness: 0.5 })}><cylinderGeometry args={[0.06, 0.06, h, 10]} /></mesh>
          <Glow p={[0, h + 0.07, 0]} s={0.32 * flick(i)} c="#ffb347" />
          <Glow p={[0, h + 0.07, 0]} s={0.1} c="#fff3c0" />
        </group>); })}
      <pointLight position={[0.3, 0.8, 7]} intensity={30 * flick(1)} distance={9} color="#ff9a3a" decay={1.4} />
      <Vigil t={t} />
      {t > 6.4 ? <Cops t={t} /> : null}
      {/* police barricade on the road ("sadkon par nahi") */}
      {barr > 0.01 ? <group position={[1.5, 0, 11]} scale={[1, barr, 1]}>
        {[-1.6, 1.6].map((x) => <B key={x} s={[0.12, 1.1, 0.12]} p={[x, 0.55, 0]} m={std("bpost", "#333")} />)}
        {[0, 1, 2, 3, 4, 5, 6, 7].map((k) => <B key={k} s={[0.4, 0.3, 0.06]} p={[-1.4 + k * 0.4, 0.9, 0]} m={k % 2 ? basic("bw", "#f2f2f2") : basic("br", "#d21a1a")} />)}
      </group> : null}
    </group>
  );
};

// ---------------------------------------------------------------- set B: flying newspapers (x = 200)
const Papers: React.FC<{ t: number }> = ({ t }) => (
  <group position={[200, 0, 0]}>
    {Array.from({ length: 26 }, (_, i) => {
      const u = t - T.head + 0.6;
      const a = hash(i) * Math.PI * 2, r = 1.6 + hash(i * 3) * 4.5;
      const z = -18 + ((hash(i * 5) * 26 + u * (2.2 + hash(i * 7) * 1.6)) % 26);
      return <group key={i} position={[Math.cos(a) * r, 4 + Math.sin(a) * r * 1.4, z]} rotation={[Math.sin(u * 0.8 + i) * 0.5, u * (0.3 + hash(i) * 0.6) + i, Math.cos(u * 0.6 + i) * 0.4]}>
        <Tex map={paperTex(i)} w={1.4} h={1.97} p={[0, 0, 0]} lit />
      </group>;
    })}
    <pointLight position={[0, 6, 4]} intensity={60} distance={30} color="#ffe2b0" decay={1.2} />
  </group>
);

// ---------------------------------------------------------------- set C/D: case-file desk (x = 400)
const DX = 400;
const Folder: React.FC<{ p: V3; r?: V3; label: string; top: string; s?: number; thick?: number }> = ({ p, r, label, top, s = 1, thick = 0.05 }) => (
  <group position={p} rotation={r ?? [0, 0, 0]} scale={[s, s, s]}>
    <B s={[1.5, thick, 1.05]} p={[0, thick / 2, 0]} m={std("manila", "#c9a060", { roughness: 0.85 })} />
    <B s={[0.5, 0.012, 0.2]} p={[-0.38, 0.006, -0.6]} m={std("manila", "#c9a060", { roughness: 0.85 })} />
    <Tex map={labelTex("lab" + label, top, label)} w={1.1} h={0.62} p={[0, thick + 0.003, 0]} r={[-Math.PI / 2, 0, 0]} lit />
  </group>
);
const Desk: React.FC<{ t: number }> = ({ t }) => {
  // folders: spread on the desk (12) -> fly to a stack -> become one thick chargesheet
  const m = eio(seg(t, T.majboot - 0.3, T.majboot + 1.1));
  const one = seg(t, T.majboot + 1.0, T.majboot + 1.4);
  const kasabO = 1 - seg(t, T.alag - 0.6, T.alag);
  const globe = seg(t, T.desh - 0.3, T.desh + 0.4) * (1 - seg(t, T.alag - 0.6, T.alag));
  const stamp1 = t >= T.zinda ? back(seg(t, T.zinda, T.zinda + 0.25)) : 0;
  const stamp2 = t >= T.jhutla ? back(seg(t, T.jhutla, T.jhutla + 0.25)) : 0;
  const lamp = 0.85 + 0.15 * Math.sin(t * 1.3);
  return (
    <group position={[DX, 0, 0]}>
      <mesh position={[0, -0.25, 0]}><boxGeometry args={[9, 0.5, 6]} /><meshStandardMaterial map={woodTex()} roughness={0.55} /></mesh>
      <mesh position={[0, -3, -6]} material={std("wall", "#1a1410", { roughness: 1 })}><boxGeometry args={[30, 12, 0.3]} /></mesh>
      <DeskCast t={t} />
      {/* lamp */}
      <group position={[-3.2, 0, -1.8]}>
        <B s={[0.6, 0.08, 0.6]} p={[0, 0.04, 0]} m={std("brass", "#8a6a2a", { metalness: 0.8, roughness: 0.3 })} />
        <B s={[0.06, 1.6, 0.06]} p={[0, 0.8, 0]} m={std("brass", "#8a6a2a", { metalness: 0.8, roughness: 0.3 })} />
        <mesh position={[0.5, 1.55, 0.3]} rotation={[0.5, 0, -0.6]} material={std("shade", "#1d4a2c", { roughness: 0.4, side: THREE.DoubleSide })}><coneGeometry args={[0.45, 0.5, 20, 1, true]} /></mesh>
        <Glow p={[0.62, 1.42, 0.38]} s={0.9} c="#ffd58a" />
      </group>
      <Spot p={[-2.5, 2.6, -1.2]} tg={[0.5, 0, 0.5]} angle={0.9} pen={0.6} i={140 * lamp} d={14} c="#ffd9a0" />
      {/* Kasab case folder + globe */}
      {kasabO > 0.01 ? <group>
        <Folder p={[0.2, 0, 0.4]} r={[0, 0.12, 0]} top="ACCUSED" label="AJMAL KASAB" s={1.5} />
        {stamp1 > 0 ? <Tex map={stampTex("st1", "ZINDA PAKDA")} w={1.7 * stamp1} h={0.47 * stamp1} p={[0.35, 0.09, 0.85]} r={[-Math.PI / 2, 0, 0.25]} /> : null}
        {stamp2 > 0 ? <Tex map={stampTex("st2", "ATOOT SABOOT")} w={1.7 * stamp2} h={0.47 * stamp2} p={[0.0, 0.1, -0.2]} r={[-Math.PI / 2, 0, -0.15]} /> : null}
        {globe > 0.01 ? <group position={[2.6, 0.9 * globe, -0.8]} rotation={[0.3, t * 0.6, 0]} scale={[globe, globe, globe]}>
          <mesh><sphereGeometry args={[0.85, 32, 20]} /><meshStandardMaterial color="#0e3b6e" roughness={0.4} metalness={0.2} emissive="#0a2448" emissiveIntensity={0.6} /></mesh>
          <mesh><sphereGeometry args={[0.87, 18, 12]} /><meshBasicMaterial color="#7fd0ff" wireframe transparent opacity={0.45} toneMapped={false} /></mesh>
          <Glow p={[0, 0, 0]} s={3} c="#3fa9ff" o={0.35} />
        </group> : null}
      </group> : null}
      {/* 12 folders -> one chargesheet */}
      {t >= T.alag - 0.6 && one < 1 ? SITES.map((s, i) => {
        const gx = -2.4 + (i % 4) * 1.6, gz = -1.6 + Math.floor(i / 4) * 1.2;
        const ap = back(seg(t, T.alag - 0.5 + i * 0.12, T.alag - 0.2 + i * 0.12));
        const p0: V3 = [gx, 0, gz], p1: V3 = [0, 0.05 + i * 0.05, 0.2];
        const p = L3(p0, p1, m); p[1] += Math.sin(m * Math.PI) * (1.2 + hash(i) * 0.8);
        return ap > 0.01 ? <Folder key={i} p={p} r={[0, lerp((hash(i) - 0.5) * 0.3, 0, m), 0]} top={`CASE ${i + 1}`} label={s} s={0.95 * ap} /> : null;
      }) : null}
      {one > 0 ? <group position={[0, 0, 0.2]} scale={[back(one), back(one), back(one)]}>
        <B s={[1.7, 0.7, 1.2]} p={[0, 0.35, 0]} m={std("sheetbook", "#6e0f12", { roughness: 0.5 })} />
        <B s={[1.62, 0.62, 1.16]} p={[0.05, 0.35, 0]} m={std("pages", "#efe6d2", { roughness: 0.9 })} />
        <Tex map={cardTex("sheet")} w={1.0} h={1.0} p={[0, 0.705, 0]} r={[-Math.PI / 2, 0, 0]} />
        <Glow p={[0, 0.8, 0]} s={3.5} c="#ff3a2a" o={0.25 + 0.15 * Math.sin(t * 4)} />
      </group> : null}
      {/* red strings tying every case into the one chargesheet */}
      {t >= T.saazish ? SITES.map((_, i) => {
        const k = seg(t, T.saazish + i * 0.12, T.saazish + 0.5 + i * 0.12);
        const a = (i / 12) * Math.PI * 2, r = 2.4;
        const end = new THREE.Vector3(Math.cos(a) * r, 0.05, 0.2 + Math.sin(a) * r * 0.75), st = new THREE.Vector3(0, 0.7, 0.2);
        const cur = st.clone().lerp(end, k), mid = st.clone().add(cur).multiplyScalar(0.5), len = st.distanceTo(cur);
        const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), cur.clone().sub(st).normalize());
        return <group key={i}>
          <mesh position={mid.toArray()} quaternion={q} material={basic("string", "#ff2a2a")}><cylinderGeometry args={[0.012, 0.012, len, 6]} /></mesh>
          {k >= 1 ? <Glow p={end.toArray() as V3} s={0.35} c="#ff3030" /> : null}
        </group>;
      }) : null}
    </group>
  );
};

// ---------------------------------------------------------------- set E: evidence board (x = 600) + courtroom (x = 800)
const BX = 600;
const CARDS: { kind: string; p: [number, number]; t: number }[] = [
  { kind: "witness", p: [-2.2, 2.2], t: T.gawah }, { kind: "witness", p: [2.3, 2.4], t: T.gawah + 0.3 },
  { kind: "photo", p: [-2.4, -0.4], t: T.tasveer }, { kind: "photo", p: [2.4, -0.2], t: T.tasveer + 0.25 },
  { kind: "calls", p: [-1.1, -2.6], t: T.tech }, { kind: "gps", p: [1.2, -2.7], t: T.tech + 0.2 }, { kind: "cctv", p: [0, 3.0], t: T.tech + 0.4 },
];
const Board: React.FC<{ t: number }> = ({ t }) => (
  <group position={[BX, 0, 0]}>
    <mesh position={[0, 0, -0.1]}><boxGeometry args={[7.4, 8.6, 0.2]} /><meshStandardMaterial map={corkTex()} roughness={1} /></mesh>
    <B s={[7.8, 0.3, 0.35]} p={[0, 4.4, 0]} m={std("frame", "#3a2414")} /><B s={[7.8, 0.3, 0.35]} p={[0, -4.4, 0]} m={std("frame", "#3a2414")} />
    <B s={[0.3, 9, 0.35]} p={[-3.85, 0, 0]} m={std("frame", "#3a2414")} /><B s={[0.3, 9, 0.35]} p={[3.85, 0, 0]} m={std("frame", "#3a2414")} />
    <group rotation={[0, 0, 0.03]}><Tex map={cardTex("sheet")} w={1.5} h={1.8} p={[0, 0.1, 0.03]} lit /></group>
    {CARDS.map((c, i) => {
      const k = back(seg(t, c.t, c.t + 0.3));
      if (k <= 0.01) return null;
      const sk = seg(t, T.jod + i * 0.1, T.jod + 0.45 + i * 0.1);
      const st = new THREE.Vector3(c.p[0], c.p[1], 0.06), en = new THREE.Vector3(0, 0.1, 0.06), cur = st.clone().lerp(en, sk);
      const mid = st.clone().add(cur).multiplyScalar(0.5), len = Math.max(0.001, st.distanceTo(cur));
      const ang = Math.atan2(cur.y - st.y, cur.x - st.x) - Math.PI / 2;
      return <group key={i}>
        <group position={[c.p[0], c.p[1], 0.04 + (1 - clamp(k)) * 1.5]} rotation={[0, 0, (hash(i) - 0.5) * 0.25]} scale={[k, k, k]}>
          <Tex map={cardTex(c.kind)} w={1.25} h={1.5} p={[0, 0, 0]} lit />
          <mesh position={[0, 0.66, 0.05]} material={basic("pin", "#d21a1a")}><sphereGeometry args={[0.07, 12, 8]} /></mesh>
        </group>
        {sk > 0 ? <mesh position={mid.toArray()} rotation={[0, 0, ang]} material={basic("string", "#ff2a2a")}><cylinderGeometry args={[0.025, 0.025, len, 6]} /></mesh> : null}
      </group>;
    })}
    <Spot p={[0, 3, 7]} tg={[0, 0, 0]} angle={0.7} pen={0.5} i={220} d={20} c="#ffe0b0" />
    <BoardCast t={t} />
    <pointLight position={[0, -1, 8]} intensity={60} distance={16} decay={1.2} color="#ffe0b0" />
  </group>
);
const CX = 800;
const Court: React.FC<{ t: number }> = ({ t }) => {
  const wood = M("cwood", () => new THREE.MeshStandardMaterial({ map: woodTex(), roughness: 0.5 }));
  const hit = t - T.pahuncha; // gavel strikes at "pahuncha"
  const gav = hit < -0.4 ? -0.9 : hit < 0 ? lerp(-0.9, 0.15, eio(seg(hit, -0.4, 0))) : hit < 0.12 ? lerp(0.15, -0.2, seg(hit, 0, 0.12)) : lerp(-0.2, -0.05, seg(hit, 0.12, 0.6));
  return (
    <group position={[CX, 0, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} material={std("cfloor", "#2a1c14", { roughness: 0.7 })}><planeGeometry args={[40, 40]} /></mesh>
      <mesh position={[0, 6, -7]} material={std("cwall", "#3a2a1f", { roughness: 0.9 })}><boxGeometry args={[30, 12, 0.3]} /></mesh>
      {[-6, -2, 2, 6].map((x) => <B key={x} s={[0.5, 12, 0.5]} p={[x, 6, -6.7]} m={wood} />)}
      {/* raised bench */}
      <B s={[8, 0.6, 2.4]} p={[0, 0.3, -4.6]} m={wood} />
      <B s={[7, 2.6, 0.4]} p={[0, 1.9, -3.4]} m={wood} />
      <B s={[7.2, 0.15, 1.6]} p={[0, 3.25, -4.0]} m={wood} />
      <B s={[1.2, 3.2, 0.25]} p={[0, 4.4, -5.6]} m={std("chair", "#2e080a", { roughness: 0.6 })} />
      {/* scales of justice */}
      <group position={[0, 7.8, -6.75]}>
        <Glow p={[0, 0, 0.2]} s={5} c="#ffc94a" o={0.35} />
        <B s={[0.12, 2.0, 0.1]} p={[0, 0, 0.1]} m={std("gold", "#c9a24a", { metalness: 0.9, roughness: 0.25 })} />
        <B s={[2.4, 0.1, 0.1]} p={[0, 0.9, 0.1]} m={std("gold", "#c9a24a", { metalness: 0.9, roughness: 0.25 })} />
        {[-1.1, 1.1].map((x) => <group key={x} position={[x, 0.2, 0.1]}><B s={[0.03, 1.3, 0.03]} p={[0, 0.1, 0]} m={std("gold", "#c9a24a", { metalness: 0.9, roughness: 0.25 })} /><mesh position={[0, -0.55, 0]} material={std("gold", "#c9a24a", { metalness: 0.9, roughness: 0.25 })}><sphereGeometry args={[0.45, 20, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} /></mesh></group>)}
      </group>
      {/* gavel on the bench */}
      <group position={[1.6, 3.33, -3.9]}>
        <mesh position={[0, 0.04, 0]} material={wood}><cylinderGeometry args={[0.32, 0.36, 0.08, 24]} /></mesh>
        <group position={[0.9, 0.12, 0]} rotation={[0, 0, gav]}>
          <B s={[0.9, 0.06, 0.06]} p={[-0.45, 0, 0]} m={wood} />
          <mesh position={[-0.9, 0, 0]} rotation={[Math.PI / 2, 0, 0]} material={wood}><cylinderGeometry args={[0.13, 0.13, 0.42, 20]} /></mesh>
        </group>
        {hit > 0 && hit < 0.5 ? <Glow p={[0, 0.2, 0]} s={2.5 * (1 - hit / 0.5) + 0.3} c="#ffd38a" o={1 - hit / 0.5} /> : null}
      </group>
      {/* lawyer tables + witness box */}
      {[-3, 3].map((x) => <group key={x}><B s={[3.2, 0.12, 1.2]} p={[x, 1.2, 0.5]} m={wood} /><B s={[0.12, 1.2, 1.0]} p={[x - 1.5, 0.6, 0.5]} m={wood} /><B s={[0.12, 1.2, 1.0]} p={[x + 1.5, 0.6, 0.5]} m={wood} /><Folder p={[x + 0.6, 1.26, 0.45]} top="26/11" label="CHARGESHEET" s={0.7} thick={0.2} /></group>)}
      <B s={[1.8, 1.4, 1.6]} p={[-5.2, 0.7, -2.2]} m={wood} />
      <CourtCast t={t} gav={gav} />
      <pointLight position={[0, 6, 2]} intensity={120} distance={30} decay={1.2} color="#ffd9a8" />
      <Spot p={[0, 9, -1]} tg={[0, 3, -4]} angle={0.6} pen={0.6} i={260} d={20} c="#ffe6b8" />
    </group>
  );
};

// ---------------------------------------------------------------- set F: film reel ending (x = 1000)
const FX = 1000;
const Film: React.FC<{ t: number }> = ({ t }) => {
  const geo = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 200; i++) { const u = i / 200; const a = u * Math.PI * 3.2; pts.push(new THREE.Vector3(Math.cos(a) * (3.4 - u * 0.6), -4 + u * 9, Math.sin(a) * (3.4 - u * 0.6))); }
    const curve = new THREE.CatmullRomCurve3(pts);
    const n = 400, pos: number[] = [], uv: number[] = [], idx: number[] = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n, p = curve.getPointAt(u), tg = curve.getTangentAt(u), up = new THREE.Vector3(0, 1, 0), side = up.clone().cross(tg).normalize();
      const w = new THREE.Vector3().crossVectors(tg, side).normalize().multiplyScalar(0.55);
      pos.push(...p.clone().add(w).toArray(), ...p.clone().sub(w).toArray()); uv.push(u * 6, 1, u * 6, 0);
      if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    return g;
  }, []);
  const tx = filmTex(); tx.wrapS = THREE.RepeatWrapping; tx.offset.x = -t * 0.12;
  const beam = seg(t, T.real, T.real + 0.6);
  return (
    <group position={[FX, 0, 0]}>
      <mesh geometry={geo} rotation={[0, t * 0.25, 0]}><meshStandardMaterial map={tx} side={THREE.DoubleSide} roughness={0.5} emissive="#ffffff" emissiveMap={tx} emissiveIntensity={0.35} /></mesh>
      <mesh position={[0, 0.5, -14]} rotation={[Math.PI / 2, 0, 0]}><coneGeometry args={[6, 26, 32, 1, true]} /><meshBasicMaterial color="#ffe2b0" transparent opacity={0.06 * beam} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} /></mesh>
      <Glow p={[0, 0.5, -27]} s={5} c="#fff1cf" o={beam} />
      <pointLight position={[0, 2, 6]} intensity={90} distance={20} decay={1.2} color="#ffd9a8" />
      <pointLight position={[0, -2, -4]} intensity={60} distance={20} decay={1.2} color={RED} />
      <Audience t={t} />
    </group>
  );
};

// ---------------------------------------------------------------- shots
type St = { cam: V3; tgt: V3; fov: number; set: "city" | "papers" | "desk" | "board" | "court" | "film"; bg: string; fog: [number, number]; roll?: number };
type Shot = { t0: number; t1: number; f: (t: number, k: number) => St };
const S = (set: St["set"], cam: V3, tgt: V3, fov = 40, bg = "#06080f", fog: [number, number] = [20, 140], roll = 0): St => ({ set, cam, tgt, fov, bg, fog, roll });
const SHOTS: Shot[] = [
  { t0: 0, t1: 3.0, f: (t, k) => S("city", L3([0, 2.0, 12.5], [0, 1.7, 10], eio(k)), [0, 2.6, -40], 42) },
  { t0: 3.0, t1: 6.6, f: (t, k) => S("city", L3([-6, 1.0, 9.5], [-3, 0.9, 8.6], k), [0.5, 0.4, 6.6], 36) },
  { t0: 6.6, t1: 8.3, f: (t, k) => S("city", L3([1.6, 1.3, 16.8], [1.6, 1.3, 15.4], k), [1.6, 1.45, 10], 40) },
  { t0: 8.3, t1: 11.9, f: (t, k) => S("desk", L3([1.6, 3.0, 7.6], [1.0, 2.7, 6.2], eio(k)), [0, 1.9, -2.6], 40, "#07060a") },
  { t0: 11.9, t1: 18.1, f: (t, k) => S("papers", L3([0, 4, 9], [0, 4, 1.5], eio(k)), L3([0, 4, -10], [0, 4.2, -18], k), 50, "#0a0a0e", [6, 40], Math.sin(t) * 0.04) },
  { t0: 18.1, t1: 21.2, f: (t, k) => S("desk", L3([0.9, 3.8, 5.6], [0.6, 3.4, 4.8], k), [0.2, 0.9, -1.2], 42, "#07060a") },
  { t0: 21.2, t1: 23.3, f: (t, k) => S("desk", L3([1.1, 2.35, 0.6], [0.8, 2.3, 0.2], k), [0, 2.15, -3.4], 34, "#07060a") },
  { t0: 23.3, t1: 26.5, f: (t, k) => S("desk", L3([3.6, 1.8, 2.4], [3.3, 1.5, 1.8], k), [2.4, 0.8, -0.7], 40, "#07060a") },
  { t0: 26.5, t1: 28.3, f: (t, k) => S("desk", L3([0.2, 4.2, 1.6], [0.2, 3.8, 1.2], k), [0.15, 0, 0.15], 40, "#07060a") },
  { t0: 28.3, t1: 32.6, f: (t, k) => S("desk", L3([0, 7.5, 3.2], [0, 6.8, 2.6], k), [0, 0, -0.25], 44, "#07060a") },
  { t0: 32.6, t1: 35.4, f: (t, k) => S("desk", L3([-1.6, 1.4, 2.6], [-1.1, 1.5, 2.0], k), [0, 1.9, -3.5], 40, "#07060a") },
  { t0: 35.4, t1: 38.5, f: (t, k) => S("desk", L3([2.2, 3.0, 3.6], [1.4, 2.4, 2.8], eio(k)), [0, 0.6, 0.2], 40, "#07060a") },
  { t0: 38.5, t1: 42.9, f: (t, k) => S("desk", L3([0.8, 6.8, 4.6], [0.4, 6.0, 4.0], k), [0, 0, 0.2], 44, "#07060a") },
  { t0: 42.9, t1: 48.0, f: (t, k) => S("board", L3([0.6, 0.2, 17], [0, 0.1, 14.5], eio(k)), [0, 0.1, 0], 44, "#0b0807") },
  { t0: 48.0, t1: 49.0, f: (t, k) => S("court", L3([0.2, 3.3, 10.5], [0.3, 3.5, 9.0], k), [0.3, 3.2, -4.5], 46, "#120c08", [20, 60]) },
  { t0: 49.0, t1: 50.8, f: (t, k) => S("court", L3([4.4, 4.6, -0.6], [4.0, 4.3, -1.1], k), [2.1, 3.4, -3.9], 40, "#120c08", [20, 60]) },
  { t0: 50.8, t1: 60.2, f: (t, k) => S("film", L3([0, 1.5, 13], [0, 0.5, 9], eio(k)), [0, 0.5, 0], 44, "#050407", [20, 80]) },
  { t0: 60.2, t1: DUR + 1, f: (t, k) => S("film", L3([0, 0.8, 8.5], [0, 0.6, 7.6], k), [0, 0.6, 0], 44, "#050407", [6, 30]) },
];
const OFF: Record<St["set"], number> = { city: 0, papers: 200, desk: DX, board: BX, court: CX, film: FX };
const stateAt = (t: number) => {
  const i = SHOTS.findIndex((s) => t >= s.t0 && t < s.t1); const sh = SHOTS[i < 0 ? SHOTS.length - 1 : i];
  const s = sh.f(t, seg(t, sh.t0, sh.t1)); const o = OFF[s.set];
  return { ...s, cam: [s.cam[0] + o, s.cam[1], s.cam[2]] as V3, tgt: [s.tgt[0] + o, s.tgt[1], s.tgt[2]] as V3, t0: sh.t0 };
};

const Scene: React.FC<{ t: number; s: ReturnType<typeof stateAt> }> = ({ t, s }) => {
  const { camera, scene, gl } = useThree();
  gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.1;
  const pc = camera as THREE.PerspectiveCamera;
  pc.position.set(...s.cam); pc.up.set(Math.sin(s.roll ?? 0), Math.cos(s.roll ?? 0), 0); pc.lookAt(...s.tgt); pc.fov = s.fov; pc.near = 0.05; pc.far = 500; pc.updateProjectionMatrix();
  scene.background = new THREE.Color(s.bg); scene.fog = new THREE.Fog(s.bg, s.fog[0], s.fog[1]);
  return (
    <>
      <hemisphereLight args={["#8090b0", "#1a120c", s.set === "city" ? 0.5 : 0.35]} />
      <directionalLight position={[s.cam[0] + 5, 12, s.cam[2] + 6]} intensity={s.set === "city" ? 0.4 : 0.6} color="#ffe8cc" />
      {s.set === "city" ? <City t={t} /> : null}
      {s.set === "papers" ? <Papers t={t} /> : null}
      {s.set === "desk" ? <Desk t={t} /> : null}
      {s.set === "board" ? <Board t={t} /> : null}
      {s.set === "court" ? <Court t={t} /> : null}
      {s.set === "film" ? <Film t={t} /> : null}
    </>
  );
};

const useFonts = () => {
  const [h] = React.useState(() => delayRender("fonts"));
  React.useEffect(() => {
    const fs = [new FontFace("Anton", `url(${staticFile("Anton-Regular.ttf")})`), new FontFace("PoppinsB", `url(${staticFile("Poppins-Black.ttf")})`), new FontFace("PoppinsS", `url(${staticFile("Poppins-Bold.ttf")})`)];
    Promise.all(fs.map((f) => f.load())).then((l) => { l.forEach((f) => document.fonts.add(f)); texCache.clear(); continueRender(h); });
  }, [h]);
};

export const Prahaar: React.FC = () => {
  useFonts();
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const s = stateAt(t);
  const cut = SHOTS.map((x) => x.t0).filter((c) => c > 0).find((c) => t >= c && t < c + 0.25);
  const flash = cut !== undefined ? 1 - (t - cut) / 0.25 : 0;
  const hit = t >= T.pahuncha && t < T.pahuncha + 0.4 ? 1 - (t - T.pahuncha) / 0.4 : 0;
  const sx = Math.sin(t * 80) * 10 * hit, sy = Math.cos(t * 70) * 8 * hit;
  return (
    <AbsoluteFill style={{ background: "#05060a", overflow: "hidden" }}>
      <AbsoluteFill style={{ transform: `translate(${sx * RES}px, ${sy * RES}px) scale(1.02)` }}>
        <ThreeCanvas width={SW * RES} height={SH * RES} gl={{ antialias: true, preserveDrawingBuffer: true }} camera={{ fov: 40, position: [0, 3, 10] }}>
          <Scene t={t} s={s} />
        </ThreeCanvas>
      </AbsoluteFill>
      <div style={{ position: "absolute", left: 0, top: 0, width: SW, height: SH, transform: `scale(${RES})`, transformOrigin: "0 0" }}>
        <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 46%, rgba(0,0,0,0) 40%, rgba(0,0,0,0.7) 100%)" }} />
        <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(0,0,0,0.55) 0%, rgba(0,0,0,0) 26%, rgba(0,0,0,0) 62%, rgba(0,0,0,0.6) 100%)" }} />
        {/* letterbox bars for the cinematic feel */}
        <div style={{ position: "absolute", left: 0, top: 0, width: SW, height: 70, background: "#000" }} />
        <div style={{ position: "absolute", left: 0, bottom: 0, width: SW, height: 70, background: "#000" }} />
        <Overlay t={t} />
        <div style={{ position: "absolute", top: 1600, width: SW, textAlign: "center", fontFamily: "PoppinsS", fontSize: 30, color: "rgba(255,255,255,0.6)", textShadow: "0 2px 6px rgba(0,0,0,0.6)" }}>@anshul_rathaur47</div>
        <Grain frame={frame} />
        <AbsoluteFill style={{ background: "#000", opacity: Math.max(flash * 0.9, 1 - seg(t, 0, 0.5), seg(t, DUR - 0.5, DUR)) }} />
        <AbsoluteFill style={{ background: "#fff", opacity: hit * 0.35 }} />
      </div>
    </AbsoluteFill>
  );
};
const Grain: React.FC<{ frame: number }> = ({ frame }) => (
  <AbsoluteFill style={{ opacity: 0.07, mixBlendMode: "overlay", backgroundImage: `repeating-radial-gradient(circle at ${(frame * 37) % 100}% ${(frame * 61) % 100}%, #fff 0px, #000 1px, #fff 2px)`, backgroundSize: "3px 3px" }} />
);

// ---------------------------------------------------------------- overlay text (1080x1920)
const anton = (size: number, color = "#fff"): React.CSSProperties => ({ fontFamily: "Anton", fontSize: size, color, lineHeight: 1.02, letterSpacing: 1, textAlign: "center", whiteSpace: "nowrap" });
const hard = "0 6px 0 rgba(0,0,0,0.55), 0 10px 30px rgba(0,0,0,0.7)";
const fit = (s: string, base: number, w = 960) => Math.min(base, w / (s.length * 0.46));
const rise = (t: number, t0: number) => { const k = eout(seg(t, t0, t0 + 0.35)); return { o: k, y: (1 - k) * 40, blur: (1 - k) * 8 }; };
const Line: React.FC<{ t: number; t0: number; t1: number; y: number; text: string; size?: number; color?: string; serif?: boolean }> = ({ t, t0, t1, y, text, size = 100, color = "#fff", serif }) => {
  if (t < t0 || t > t1) return null; const r = rise(t, t0); const out = 1 - seg(t, t1 - 0.3, t1);
  return <div style={{ position: "absolute", left: 0, width: SW, top: y + r.y, display: "flex", justifyContent: "center", transform: "translateY(-50%)", opacity: r.o * out, filter: r.blur ? `blur(${r.blur}px)` : undefined }}>
    <div style={serif ? { fontFamily: "Georgia, serif", fontStyle: "italic", fontSize: size, color, textShadow: hard, whiteSpace: "nowrap" } : { ...anton(fit(text, size), color), textShadow: hard }}>{text}</div></div>;
};
const Tag: React.FC<{ t: number; t0: number; t1: number; y: number; text: string; bg?: string; fg?: string; size?: number }> = ({ t, t0, t1, y, text, bg = RED, fg = "#fff", size = 54 }) => {
  if (t < t0 || t > t1) return null; const k = back(seg(t, t0, t0 + 0.35)); const out = 1 - seg(t, t1 - 0.3, t1);
  return <div style={{ position: "absolute", left: 0, width: SW, top: y, display: "flex", justifyContent: "center", transform: `translateY(-50%) scale(${k})`, opacity: clamp(k) * out }}>
    <div style={{ ...anton(size, fg), background: bg, padding: "10px 26px", borderRadius: 6, boxShadow: "0 10px 30px rgba(0,0,0,0.6)" }}>{text}</div></div>;
};
const Cross: React.FC<{ t: number; t0: number; t1: number; y: number; w: number }> = ({ t, t0, t1, y, w }) => {
  if (t < t0 || t > t1) return null; const k = eout(seg(t, t0, t0 + 0.25)); const out = 1 - seg(t, t1 - 0.3, t1);
  return <div style={{ position: "absolute", left: (SW - w) / 2, top: y - 6, width: w * k, height: 12, background: RED, opacity: out, transform: "rotate(-4deg)", boxShadow: "0 0 18px rgba(229,22,31,0.9)" }} />;
};

const Overlay: React.FC<{ t: number }> = ({ t }) => {
  const E: React.ReactNode[] = [];
  // 26/11 opener
  if (t < 3.0) {
    const k = eout(seg(t, 0.15, 0.9));
    E.push(<div key="d" style={{ position: "absolute", left: 0, width: SW, top: 380, textAlign: "center", ...anton(260, "#fff"), opacity: k, letterSpacing: 6 + 20 * (1 - k), textShadow: "0 0 50px rgba(229,22,31,0.55), " + hard }}>26/11</div>);
    E.push(<Line key="y" t={t} t0={0.9} t1={3.0} y={720} text="HAR HINDUSTANI KO YAAD HAI" size={70} color="#e8dcc6" />);
  }
  E.push(<Line key="l1" t={t} t0={T.lekin} t1={6.6} y={300} text="LEKIN KYA AAPKO PATA HAI?" size={92} color={GOLD} />);
  E.push(<Line key="l2" t={t} t0={4.6} t1={6.6} y={420} text="US HAMLE KE BAAD ASLI LADAAI..." size={64} />);
  E.push(<Line key="s1" t={t} t0={T.sadkon - 0.1} t1={8.3} y={300} text="SADKON PAR" size={150} />);
  E.push(<Cross key="x1" t={t} t0={T.nahi} t1={8.3} y={300} w={720} />);
  E.push(<Tag key="n1" t={t} t0={T.nahi} t1={8.3} y={450} text="NAHI" size={80} />);
  E.push(<Line key="c1" t={t} t0={T.court} t1={11.9} y={260} text="COURTROOM" size={150} color={GOLD} />);
  E.push(<Line key="c2" t={t} t0={T.files - 0.1} t1={11.9} y={400} text="AUR CASE FILES KE ANDAR" size={84} />);
  E.push(<Line key="h1" t={t} t0={T.head} t1={14.0} y={300} text="HEADLINES MEIN JO DEKHA..." size={88} />);
  E.push(<Line key="h2" t={t} t0={T.gehri} t1={18.1} y={300} text="USSE KAHIN ZYADA GEHRI" size={100} color={GOLD} />);
  E.push(<Tag key="h3" t={t} t0={T.jaanch} t1={18.1} y={450} text="JAANCH" bg="#f2eadb" fg="#111" />);
  E.push(<Tag key="h4" t={t} t0={T.insaaf} t1={18.1} y={560} text="AUR INSAAF KI KAHANI" />);
  E.push(<Line key="k1" t={t} t0={T.kasab - 0.3} t1={T.sawaal} y={280} text="AJMAL KASAB" size={140} />);
  E.push(<Tag key="k2" t={t} t0={T.zinda} t1={T.sawaal} y={420} text="ZINDA PAKDA GAYA" />);
  E.push(<Line key="q1" t={t} t0={T.sawaal - 0.05} t1={26.5} y={240} text="SABSE BADA SAWAAL" size={110} color={GOLD} />);
  E.push(<Line key="q2" t={t} t0={T.desh} t1={26.5} y={370} text="DESH AUR DUNIYA KE SAAMNE" size={80} />);
  E.push(<Line key="q3" t={t} t0={25.3} t1={26.5} y={480} text="CASE KAISE RAKHA JAYE?" size={80} />);
  E.push(<Line key="j1" t={t} t0={T.jhutla - 0.1} t1={28.3} y={300} text="JISE KOI JHUTLA NA SAKE" size={104} color={GOLD} />);
  E.push(<Line key="a1" t={t} t0={T.alag} t1={32.6} y={250} text="ALAG-ALAG JAGAHEN" size={110} />);
  if (t >= T.baarah && t < 32.6) {
    const k = back(seg(t, T.baarah, T.baarah + 0.3));
    E.push(<div key="12" style={{ position: "absolute", left: 0, width: SW, top: 340, display: "flex", justifyContent: "center", alignItems: "center", gap: 22, transform: `scale(${k})`, opacity: clamp(k) * (1 - seg(t, 32.3, 32.6)) }}>
      <span style={{ ...anton(190, RED), textShadow: hard }}>12</span><span style={{ ...anton(80), textShadow: hard, textAlign: "left" }}>CHARGESHEETS?</span></div>);
  }
  E.push(<Cross key="x2" t={t} t0={T.sheets + 0.6} t1={32.6} y={440} w={820} />);
  E.push(<Line key="p1" t={t} t0={T.spp} t1={35.4} y={240} text="SPECIAL PUBLIC PROSECUTOR" size={78} color="#e8dcc6" />);
  E.push(<Line key="p2" t={t} t0={T.nikam - 0.1} t1={35.4} y={360} text="UJJWAL NIKAM" size={150} color={GOLD} />);
  E.push(<Line key="e1" t={t} t0={T.ekhi - 0.05} t1={38.5} y={260} text="EK HI MAJBOOT" size={130} />);
  E.push(<Tag key="e2" t={t} t0={T.majboot + 0.4} t1={38.5} y={400} text="CHARGESHEET" size={80} />);
  E.push(<Line key="z1" t={t} t0={38.6} t1={42.9} y={260} text="POORI SAAZISH KA HAR SABOOT" size={90} />);
  E.push(<Tag key="z2" t={t} t0={T.saath} t1={42.9} y={390} text="EK SAATH JODA" bg={GOLD} fg="#111" size={70} />);
  E.push(<Tag key="g1" t={t} t0={T.gawah} t1={48.0} y={220} text="EK-EK GAWAH" bg="#f2eadb" fg="#111" size={52} />);
  E.push(<Tag key="g2" t={t} t0={T.tasveer} t1={48.0} y={320} text="HAR TASVEER" bg="#f2eadb" fg="#111" size={52} />);
  E.push(<Tag key="g3" t={t} t0={T.tech} t1={48.0} y={420} text="HAR TECHNICAL SABOOT" bg={RED} size={52} />);
  E.push(<Line key="ad" t={t} t0={T.adalat - 0.1} t1={50.8} y={280} text="ADALAT TAK" size={160} color={GOLD} />);
  E.push(<Line key="r1" t={t} t0={T.real - 0.05} t1={54.6} y={300} text="JO REAL MEIN HUA..." size={110} />);
  E.push(<Line key="r2" t={t} t0={T.reel} t1={54.6} y={430} text="AB WOH REEL PAR HAI" size={110} color={GOLD} />);
  E.push(<Line key="k3" t={t} t0={T.kahani} t1={60.2} y={290} text="26/11 KE BAAD SHURU HUI" size={86} />);
  E.push(<Line key="k4" t={t} t0={56.6} t1={60.2} y={400} text="INSAAF KI LADAAI" size={130} color={GOLD} />);
  E.push(<Line key="k5" t={t} t0={58.3} t1={60.2} y={510} text="KI POORI KAHANI" size={86} />);
  // title card: clean title, optional badge PNG supplied by the user (public/<file>)
  if (t >= T.prahaar - 0.1) {
    const k = eout(seg(t, T.prahaar - 0.1, T.prahaar + 0.6));
    E.push(<AbsoluteFill key="bk" style={{ background: "radial-gradient(ellipse at 50% 48%, rgba(0,0,0,0.82) 0%, rgba(0,0,0,0.6) 45%, rgba(0,0,0,0) 75%)", opacity: k }} />);
    E.push(TITLE_BADGE
      ? <div key="fl" style={{ position: "absolute", left: 0, width: SW, top: 560, display: "flex", justifyContent: "center", opacity: k }}><img src={staticFile(TITLE_BADGE)} style={{ height: 140, objectFit: "contain" }} /></div>
      : <div key="fl" style={{ position: "absolute", left: 0, width: SW, top: 600, textAlign: "center", fontFamily: "PoppinsS", fontSize: 40, letterSpacing: 14, color: "#e8dcc6", opacity: k }}>FILM</div>);
    E.push(<div key="tt" style={{ position: "absolute", left: 0, width: SW, top: 820, display: "flex", justifyContent: "center", transform: `translateY(-50%) scale(${lerp(1.25, 1, k)})`, opacity: k, filter: `blur(${(1 - k) * 10}px)` }}>
      <div style={{ ...anton(230, "#f4ede0"), letterSpacing: 18, textShadow: `0 0 60px rgba(229,22,31,0.75), 0 0 20px rgba(229,22,31,0.6), ${hard}` }}>PRAHAAR</div></div>);
  }
  if (t >= T.netflix) {
    const k = eout(seg(t, T.netflix, T.netflix + 0.5));
    E.push(<div key="ns" style={{ position: "absolute", left: 0, width: SW, top: 1040, textAlign: "center", opacity: k, transform: `translateY(${(1 - k) * 30}px)` }}>
      <div style={{ fontFamily: "PoppinsB", fontSize: 44, letterSpacing: 8, color: "#fff" }}>NOW STREAMING</div>
      <div style={{ fontFamily: "PoppinsB", fontSize: 44, letterSpacing: 8, color: "#fff", marginTop: 6 }}>ON NETFLIX</div>
      <div style={{ margin: "18px auto 0", width: 220, height: 5, background: RED }} />
    </div>);
  }
  return <>{E}</>;
};
