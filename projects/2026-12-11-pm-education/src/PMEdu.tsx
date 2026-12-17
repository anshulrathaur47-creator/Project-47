// Fact by Anshul: "India ke Prime Ministers ki padhai" — a 3D hall of degrees. No faces or likenesses: names, degrees, caps.
import React, { useMemo } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import { AbsoluteFill, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";

const FPS = 30;
export const DUR = 101.9;
export const DURATION = Math.round(DUR * FPS);
const RES = 4 / 3;
const SW = 1080, SH = 1920;
const RED = "#e5161f", GOLD = "#ffc94a", CREAM = "#f4ead6";

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const eio = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const eout = (k: number) => 1 - Math.pow(1 - k, 3);
const back = (k: number) => { const c1 = 1.9, c3 = c1 + 1; return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2); };
type V3 = [number, number, number];
const hash = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

// ---------------------------------------------------------------- data (times from Whisper on the VO)
type Cert = { uni: string; deg: string; sub?: string; t: number };
type PM = { n: number; name: string; years: string; t0: number; t1: number; place: string; abroad?: boolean; certs: Cert[]; note?: string };
const PMS: PM[] = [
  { n: 1, name: "JAWAHARLAL NEHRU", years: "1947 – 1964", t0: 15.68, t1: 24.37, place: "CAMBRIDGE + LONDON, ENGLAND", abroad: true, certs: [
    { uni: "UNIVERSITY OF CAMBRIDGE", deg: "DEGREE", sub: "Natural Sciences", t: 18.4 }, { uni: "LONDON (INNER TEMPLE)", deg: "LAW", sub: "Barrister bane", t: 21.5 }] },
  { n: 2, name: "GULZARILAL NANDA", years: "1964 · 1966 (Acting)", t0: 24.37, t1: 30.58, place: "ALLAHABAD", certs: [
    { uni: "ALLAHABAD UNIVERSITY", deg: "M.A.", sub: "Economics", t: 26.4 }, { uni: "ALLAHABAD UNIVERSITY", deg: "LAW", sub: "Law ki padhai", t: 27.66 }], note: "ECONOMICS KE PROFESSOR BHI" },
  { n: 3, name: "MORARJI DESAI", years: "1977 – 1979", t0: 30.58, t1: 33.82, place: "BOMBAY", certs: [
    { uni: "WILSON COLLEGE, BOMBAY", deg: "GRADUATION", t: 32.36 }] },
  { n: 4, name: "CHAUDHARY CHARAN SINGH", years: "1979 – 1980", t0: 33.82, t1: 39.86, place: "AGRA", certs: [
    { uni: "AGRA UNIVERSITY", deg: "B.Sc.", t: 36.56 }, { uni: "AGRA UNIVERSITY", deg: "POST-GRADUATION", t: 37.12 }, { uni: "AGRA UNIVERSITY", deg: "LAW", sub: "Law ki training", t: 38.42 }] },
  { n: 5, name: "INDIRA GANDHI", years: "1966 – 77 · 1980 – 84", t0: 39.86, t1: 44.48, place: "SHANTINIKETAN + OXFORD, ENGLAND", abroad: true, certs: [
    { uni: "VISVA-BHARATI, SHANTINIKETAN", deg: "PADHAI", t: 41.78 }, { uni: "SOMERVILLE COLLEGE, OXFORD", deg: "PADHAI", t: 42.7 }] },
  { n: 6, name: "RAJIV GANDHI", years: "1984 – 1989", t0: 44.48, t1: 50.98, place: "CAMBRIDGE + LONDON, ENGLAND", abroad: true, certs: [
    { uni: "TRINITY COLLEGE, CAMBRIDGE", deg: "COURSE", t: 46.46 }, { uni: "IMPERIAL COLLEGE LONDON", deg: "MECHANICAL ENGINEERING", sub: "Course", t: 47.6 }] },
  { n: 7, name: "V. P. SINGH", years: "1989 – 1990", t0: 50.98, t1: 56.1, place: "ALLAHABAD + POONA", certs: [
    { uni: "ALLAHABAD / POONA UNIVERSITY", deg: "B.A.", t: 53.34 }, { uni: "ALLAHABAD / POONA UNIVERSITY", deg: "B.Sc.", t: 54.1 }, { uni: "ALLAHABAD / POONA UNIVERSITY", deg: "LL.B.", t: 55.12 }] },
  { n: 8, name: "CHANDRA SHEKHAR", years: "1990 – 1991", t0: 56.1, t1: 60.4, place: "ALLAHABAD", certs: [
    { uni: "ALLAHABAD UNIVERSITY", deg: "M.A.", sub: "Political Science", t: 58.92 }] },
  { n: 9, name: "P. V. NARASIMHA RAO", years: "1991 – 1996", t0: 60.4, t1: 67.04, place: "HYDERABAD · BOMBAY · NAGPUR", certs: [
    { uni: "OSMANIA · BOMBAY · NAGPUR UNIV.", deg: "B.Sc.", t: 65.24 }, { uni: "OSMANIA · BOMBAY · NAGPUR UNIV.", deg: "LL.B.", t: 66.06 }] },
  { n: 10, name: "H. D. DEVE GOWDA", years: "1996 – 1997", t0: 67.04, t1: 70.84, place: "KARNATAKA", certs: [
    { uni: "CIVIL ENGINEERING", deg: "DIPLOMA", t: 69.36 }] },
  { n: 11, name: "I. K. GUJRAL", years: "1997 – 1998", t0: 70.84, t1: 73.9, place: "PUNJAB", certs: [
    { uni: "POST-GRADUATE", deg: "M.A.", t: 72.46 }, { uni: "COMMERCE", deg: "B.Com.", t: 72.98 }] },
  { n: 12, name: "ATAL BIHARI VAJPAYEE", years: "1996 · 1998 – 2004", t0: 73.9, t1: 80.34, place: "GWALIOR + KANPUR", certs: [
    { uni: "GWALIOR", deg: "GRADUATION", t: 76.3 }, { uni: "DAV COLLEGE, KANPUR", deg: "M.A.", sub: "Political Science", t: 77.96 }] },
  { n: 13, name: "DR. MANMOHAN SINGH", years: "2004 – 2014", t0: 80.34, t1: 90.2, place: "CHANDIGARH · CAMBRIDGE · OXFORD", abroad: true, certs: [
    { uni: "PANJAB UNIVERSITY", deg: "B.A. + M.A.", sub: "Economics", t: 82.32 }, { uni: "UNIVERSITY OF CAMBRIDGE", deg: "ECONOMICS TRIPOS", t: 85.54 }, { uni: "UNIVERSITY OF OXFORD", deg: "D.Phil.", t: 87.92 }] },
  { n: 14, name: "NARENDRA MODI", years: "2014 – PRESENT", t0: 90.2, t1: 101.9, place: "DELHI + GUJARAT", certs: [
    { uni: "DELHI UNIVERSITY", deg: "B.A.", t: 94.9 }, { uni: "GUJARAT UNIVERSITY", deg: "M.A.", sub: "Political Science", t: 96.94 }], note: "OFFICIAL LOK SABHA PROFILE KE MUTABIQ" },
];
const T = { brand: 6.14, records: 8.34, aaiye: 11.68, edu: 14.18, hall: 15.68, outro: 99.8 };
const STEP = 9;
const SX = (i: number) => i * STEP;
const IX = -30; // intro set

// ---------------------------------------------------------------- textures
const texCache = new Map<string, THREE.CanvasTexture>();
const ctex = (key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
  if (texCache.has(key)) return texCache.get(key)!;
  const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; texCache.set(key, t); return t;
};
const fitText = (g: CanvasRenderingContext2D, s: string, font: (px: number) => string, px: number, maxW: number) => { let p = px; g.font = font(p); while (g.measureText(s).width > maxW && p > 10) { p -= 2; g.font = font(p); } return p; };
const parchment = (g: CanvasRenderingContext2D, w: number, h: number, seed: number) => {
  const gr = g.createRadialGradient(w / 2, h / 2, 50, w / 2, h / 2, w * 0.7); gr.addColorStop(0, "#fbf3e0"); gr.addColorStop(1, "#e2cfa4"); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 1400; i++) { g.fillStyle = `rgba(120,90,40,${0.03 + hash(i + seed) * 0.05})`; g.fillRect(hash(i * 3 + seed) * w, hash(i * 7 + seed) * h, 2, 2); }
};
const certTex = (c: Cert, key: string) => ctex("cert" + key, 1024, 720, (g) => {
  parchment(g, 1024, 720, key.length);
  g.strokeStyle = "#8a6a2a"; g.lineWidth = 10; g.strokeRect(26, 26, 972, 668); g.lineWidth = 3; g.strokeRect(46, 46, 932, 628);
  g.textAlign = "center"; g.fillStyle = "#5a4320";
  g.font = "600 30px PoppinsS"; g.fillText("—  CERTIFICATE OF EDUCATION  —", 512, 120);
  g.fillStyle = "#2a1c0c"; fitText(g, c.uni, (p) => `${p}px Anton`, 64, 860); g.fillText(c.uni, 512, 215);
  g.fillStyle = "#8a1418"; fitText(g, c.deg, (p) => `${p}px Anton`, 150, 880); g.fillText(c.deg, 512, 400);
  if (c.sub) { g.fillStyle = "#3a2a14"; g.font = "italic 54px Georgia, serif"; g.fillText(c.sub, 512, 490); }
  // our own wax seal (no real emblem)
  g.save(); g.translate(860, 590); g.fillStyle = "#a8141a"; g.beginPath(); for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2, r = i % 2 ? 62 : 70; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill();
  g.fillStyle = "#d8383c"; g.beginPath(); g.arc(0, 0, 46, 0, 7); g.fill(); g.fillStyle = "#ffd9a0"; g.font = "40px Anton"; g.fillText("★", 0, 14); g.restore();
  g.strokeStyle = "#6a5030"; g.lineWidth = 2; g.beginPath(); g.moveTo(130, 620); g.lineTo(420, 620); g.stroke();
  g.fillStyle = "#6a5030"; g.font = "600 22px PoppinsS"; g.fillText("REGISTRAR", 275, 650);
});
const plateTex = (pm: PM) => ctex("plate" + pm.n, 1024, 300, (g) => {
  const gr = g.createLinearGradient(0, 0, 0, 300); gr.addColorStop(0, "#e8c25a"); gr.addColorStop(0.5, "#b8862a"); gr.addColorStop(1, "#8a5e18"); g.fillStyle = gr; g.fillRect(0, 0, 1024, 300);
  g.strokeStyle = "#5a3a0a"; g.lineWidth = 8; g.strokeRect(14, 14, 996, 272);
  g.textAlign = "center"; g.fillStyle = "#2a1804"; fitText(g, pm.name, (p) => `${p}px Anton`, 120, 920); g.fillText(pm.name, 512, 150);
  g.font = "600 52px PoppinsS"; g.fillText(`#${pm.n}  ·  ${pm.years}`, 512, 240);
});
const numTex = (n: number) => ctex("num" + n, 256, 256, (g) => { g.clearRect(0, 0, 256, 256); g.textAlign = "center"; g.fillStyle = "#ffd36a"; g.font = "200px Anton"; g.fillText(String(n), 128, 205); });
const glowTex = () => ctex("glow", 128, 128, (g) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.3, "rgba(255,255,255,0.5)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); });
const woodTex = () => ctex("wood", 512, 512, (g) => { g.fillStyle = "#3a2010"; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 90; i++) { g.strokeStyle = `rgba(${hash(i) > 0.5 ? "20,10,4" : "100,60,30"},0.35)`; g.lineWidth = 1 + hash(i) * 3; g.beginPath(); const y = hash(i * 7) * 512; g.moveTo(0, y); for (let x = 0; x <= 512; x += 32) g.lineTo(x, y + Math.sin(x / 60 + i) * 6); g.stroke(); } });
const recordTex = (title: string, sub: string) => ctex("rec" + title, 720, 960, (g) => {
  parchment(g, 720, 960, title.length); g.textAlign = "left";
  g.fillStyle = "#1e3a6a"; g.fillRect(0, 0, 720, 130); g.fillStyle = "#fff"; g.font = "64px Anton"; g.fillText(title, 40, 90);
  g.fillStyle = "#2a1c0c"; g.font = "600 32px PoppinsS"; g.fillText(sub, 40, 190);
  for (let i = 0; i < 14; i++) { g.fillStyle = "rgba(60,40,20,0.35)"; g.fillRect(40, 250 + i * 46, 300 + hash(i + title.length) * 330, 14); }
  g.fillStyle = "#2a1c0c"; g.font = "600 30px PoppinsS"; g.fillText("EDUCATION:", 40, 920);
});
const stampTex = (txt: string) => ctex("stamp" + txt, 800, 220, (g) => { g.clearRect(0, 0, 800, 220); g.strokeStyle = "#c8141c"; g.lineWidth = 14; g.strokeRect(14, 14, 772, 192); g.fillStyle = "#c8141c"; g.textAlign = "center"; g.font = "120px Anton"; g.fillText(txt, 400, 160); });
const brandTex = () => ctex("brand", 1024, 400, (g) => { g.clearRect(0, 0, 1024, 400); g.textAlign = "center"; g.fillStyle = "#ffffff"; g.font = "60px PoppinsB"; g.fillText("FACT BY", 512, 130); g.fillStyle = "#ffc94a"; g.font = "190px Anton"; g.fillText("ANSHUL", 512, 330); });

// ---------------------------------------------------------------- materials and helpers
const mats = new Map<string, THREE.Material>();
const M = <T extends THREE.Material>(key: string, make: () => T) => { if (!mats.has(key)) mats.set(key, make()); return mats.get(key)! as T; };
const std = (key: string, color: string, o: Partial<THREE.MeshStandardMaterialParameters> = {}) => M(key, () => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.05, ...o }));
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
// mortarboard graduation cap
const Cap: React.FC<{ p: V3; s?: number; spin?: number; tilt?: number }> = ({ p, s = 1, spin = 0, tilt = 0 }) => (
  <group position={p} rotation={[tilt, spin, 0]} scale={[s, s, s]}>
    <mesh position={[0, -0.09, 0]} material={std("capcloth", "#121216", { roughness: 0.7 })}><cylinderGeometry args={[0.2, 0.22, 0.18, 24]} /></mesh>
    <B s={[0.62, 0.035, 0.62]} p={[0, 0.02, 0]} m={std("capcloth", "#121216", { roughness: 0.7 })} />
    <mesh position={[0, 0.045, 0]} material={std("gold", "#d8a832", { metalness: 0.8, roughness: 0.3 })}><cylinderGeometry args={[0.03, 0.03, 0.02, 12]} /></mesh>
    <B s={[0.29, 0.008, 0.012]} p={[0.145, 0.045, 0]} m={std("gold", "#d8a832", { metalness: 0.8, roughness: 0.3 })} />
    <mesh position={[0.3, -0.06, 0]} material={std("gold", "#d8a832", { metalness: 0.8, roughness: 0.3 })}><cylinderGeometry args={[0.012, 0.03, 0.18, 10]} /></mesh>
  </group>
);
// rolled diploma with a red ribbon
const Scroll: React.FC<{ p: V3; r?: V3; s?: number }> = ({ p, r, s = 1 }) => (
  <group position={p} rotation={r ?? [0, 0, Math.PI / 2]} scale={[s, s, s]}>
    <mesh material={std("scroll", "#f0e2c0", { roughness: 0.8 })}><cylinderGeometry args={[0.07, 0.07, 0.6, 18]} /></mesh>
    <mesh material={std("ribbon", "#b8141c", { roughness: 0.5 })}><cylinderGeometry args={[0.075, 0.075, 0.07, 18]} /></mesh>
  </group>
);

// ---------------------------------------------------------------- intro set: books, cap, records
const Intro: React.FC<{ t: number }> = ({ t }) => {
  const drop = eout(seg(t, 0.4, 1.3));
  const rec = (k: number) => back(seg(t, T.records + k * 0.35, T.records + 0.4 + k * 0.35));
  const stamp = t >= 10.2 ? back(seg(t, 10.2, 10.45)) : 0;
  const brand = back(seg(t, T.brand, T.brand + 0.5)) * (1 - seg(t, T.records - 0.2, T.records + 0.2));
  const books = ["#7a1a1a", "#1e3a6a", "#2a5a2a", "#6a4a14", "#4a1a5a", "#1a4a5a"];
  return (
    <group position={[IX, 0, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} material={M("ifloor", () => new THREE.MeshStandardMaterial({ map: woodTex(), roughness: 0.35 }))}><planeGeometry args={[40, 40]} /></mesh>
      {books.map((c, i) => <B key={i} s={[1.6 - (i % 2) * 0.15, 0.26, 1.15 - (i % 3) * 0.06]} p={[(hash(i) - 0.5) * 0.15, 0.13 + i * 0.26, 0]} r={[0, (hash(i * 3) - 0.5) * 0.35, 0]} m={std("book" + i, c, { roughness: 0.55 })} />)}
      {books.map((_, i) => <B key={"pg" + i} s={[1.52 - (i % 2) * 0.15, 0.2, 0.06]} p={[(hash(i) - 0.5) * 0.15, 0.13 + i * 0.26, 0.55 - (i % 3) * 0.03]} r={[0, (hash(i * 3) - 0.5) * 0.35, 0]} m={std("pages", "#efe4cc")} />)}
      <Cap p={[0, lerp(6, 1.72, drop), 0]} s={1.9} spin={t * 0.4 + (1 - drop) * 4} tilt={-0.08} />
      <Scroll p={[1.3, 0.08, 0.9]} r={[0, 0.5, Math.PI / 2]} s={1.2} />
      <Scroll p={[-1.2, 0.08, 1.0]} r={[0, -0.7, Math.PI / 2]} s={1.2} />
      {brand > 0.01 ? <group position={[0, 2.9, 0.6]} scale={[brand, brand, brand]}><Tex map={brandTex()} w={3.2} h={1.25} p={[0, 0, 0]} /><Glow p={[0, 0, -0.1]} s={5} c="#ffb030" o={0.25} /></group> : null}
      {/* official records documents (own designs, no emblems) */}
      {t > T.records - 0.5 ? <group position={[0, 0, 0.2]}>
        {[0, 1].map((k) => { const kk = rec(k); return kk > 0.01 ? <group key={k} position={[k ? 0.85 : -0.85, 2.2 + (1 - clamp(kk)) * 2, 0.9]} rotation={[-0.15, k ? -0.12 : 0.12, k ? -0.05 : 0.05]} scale={[kk, kk, kk]}>
          <Tex map={k ? recordTex("LOK SABHA", "Member profiles") : recordTex("PMO INDIA", "Former Prime Ministers")} w={1.5} h={2.0} p={[0, 0, 0]} lit />
        </group> : null; })}
        {stamp > 0 ? <Tex map={stampTex("OFFICIAL RECORDS")} w={2.6 * stamp} h={0.72 * stamp} p={[0, 1.9, 1.2]} r={[-0.15, 0, -0.12]} /> : null}
      </group> : null}
      <Spot p={[2, 7, 5]} tg={[0, 1.4, 0]} angle={0.6} pen={0.6} i={260} d={22} c="#ffe2b8" />
      <pointLight position={[-3, 2, 3]} intensity={30} distance={12} decay={1.3} color="#6a8aff" />
    </group>
  );
};

// ---------------------------------------------------------------- the hall of degrees
const Station: React.FC<{ pm: PM; i: number; t: number }> = ({ pm, i, t }) => {
  const x = SX(i);
  const wood = M("swood", () => new THREE.MeshStandardMaterial({ map: woodTex(), roughness: 0.5 }));
  const on = seg(t, pm.t0 - 0.4, pm.t0 + 0.3);
  return (
    <group position={[x, 0, 0]}>
      {/* back panel + frame */}
      <B s={[3.4, 4.2, 0.15]} p={[0, 2.6, -0.9]} m={std("panel", "#141a2c", { roughness: 0.8 })} />
      <B s={[3.6, 0.14, 0.24]} p={[0, 4.75, -0.85]} m={std("gold", "#d8a832", { metalness: 0.8, roughness: 0.3 })} />
      <B s={[3.6, 0.14, 0.24]} p={[0, 0.45, -0.85]} m={std("gold", "#d8a832", { metalness: 0.8, roughness: 0.3 })} />
      <Tex map={numTex(pm.n)} w={0.9} h={0.9} p={[1.25, 4.25, -0.8]} />
      {/* certificates: each flies in at its word and stacks */}
      {pm.certs.map((c, k) => {
        const a = t >= c.t - 0.25 ? back(seg(t, c.t - 0.25, c.t + 0.15)) : (t > pm.t1 + 0.5 || t < pm.t0 - 1 ? 1 : 0);
        const shown = t >= c.t - 0.25 || t > pm.t1;
        if (!shown || a <= 0.01) return null;
        const fly = 1 - clamp(seg(t, c.t - 0.25, c.t + 0.1));
        // when a newer certificate arrives, this one files away into a small pile behind the cap
        let m = 0; for (let j = k + 1; j < pm.certs.length; j++) m += eio(clamp(seg(t, pm.certs[j].t - 0.25, pm.certs[j].t + 0.25)));
        const pk = Math.min(1, m), side = k % 2 === 0 ? -1 : 1;
        const sc = a * (1 - 0.5 * pk);
        return <group key={k} position={[fly * 3 + side * 0.42 * pk, 2.62 + fly * 1.5 - 1.2 * pk - 0.08 * Math.max(0, m - 1), -0.7 + k * 0.03 - 0.12 * pk]} rotation={[0, fly * -0.8, (hash(k + pm.n) - 0.5) * 0.08 + side * -0.12 * pk]} scale={[sc, sc, sc]}>
          <Tex map={certTex(c, pm.n + "_" + k)} w={2.5} h={1.76} p={[0, 0, 0]} lit />
        </group>;
      })}
      {/* pedestal with name plate and a cap */}
      <B s={[1.7, 1.0, 1.0]} p={[0, 0.5, 0.4]} m={wood} />
      <B s={[1.85, 0.08, 1.12]} p={[0, 1.02, 0.4]} m={std("gold", "#d8a832", { metalness: 0.8, roughness: 0.3 })} />
      <Tex map={plateTex(pm)} w={1.55} h={0.45} p={[0, 0.62, 0.905]} lit />
      <Cap p={[0, 1.2 + 0.05 * Math.sin(t * 2 + i), 0.4]} s={1.1} spin={t * 0.6 + i} />
      {pm.abroad ? <Glow p={[0, 1.25, 0.4]} s={1.4 * on} c="#5aa8ff" o={0.35} /> : null}
      <Spot p={[0, 6.5, 3.5]} tg={[0, 2.0, -0.4]} angle={0.42} pen={0.55} i={180} d={14} c="#ffe6c0" />
      {/* columns between stations */}
      <B s={[0.5, 6, 0.5]} p={[STEP / 2, 3, -1.0]} m={std("col", "#2a2440", { roughness: 0.6 })} />
      <Glow p={[STEP / 2, 5.6, -0.7]} s={1.4} c="#ffc070" o={0.5} />
    </group>
  );
};
const Hall: React.FC<{ t: number }> = ({ t }) => {
  // only draw nearby stations
  const cur = PMS.findIndex((p) => t >= p.t0 && t < p.t1);
  const all = t >= T.outro;
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[SX(6.5), 0, 0]} material={M("hfloor", () => new THREE.MeshStandardMaterial({ color: "#1a1410", roughness: 0.28, metalness: 0.25, map: woodTex() }))}><planeGeometry args={[200, 30]} /></mesh>
      <mesh position={[SX(6.5), 4, -1.6]} material={std("hwall", "#0c1020", { roughness: 0.95 })}><planeGeometry args={[200, 10]} /></mesh>
      {/* glowing timeline on the floor */}
      <mesh position={[SX(6.5), 0.012, 2.2]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[STEP * 14, 0.06]} /><meshBasicMaterial color={GOLD} toneMapped={false} /></mesh>
      {PMS.map((pm, i) => (all || Math.abs(i - cur) <= 1 || (cur < 0 && i === 0)) ? <Station key={i} pm={pm} i={i} t={t} /> : null)}
      {PMS.map((_, i) => <Glow key={"tl" + i} p={[SX(i), 0.05, 2.2]} s={0.5} c={GOLD} />)}
      <hemisphereLight args={["#8090c0", "#20140c", 0.35]} />
    </group>
  );
};

// ---------------------------------------------------------------- camera
type Cam = { pos: V3; tgt: V3; fov: number; set: "intro" | "hall"; roll?: number };
const camAt = (t: number): Cam => {
  if (t < T.hall) {
    const o: V3 = [IX, 0, 0];
    const at = (p: V3): V3 => [p[0] + o[0], p[1], p[2]];
    if (t < T.brand) { const k = eio(seg(t, 0, T.brand)); const a = lerp(-0.7, 0.5, k); return { pos: at([Math.sin(a) * lerp(7, 5.2, k), lerp(4.2, 2.6, k), Math.cos(a) * lerp(7, 5.2, k)]), tgt: at([0, 1.5, 0]), fov: 42, set: "intro" }; }
    if (t < T.records) return { pos: at([0.3, 2.7, 5.4]), tgt: at([0, 2.4, 0]), fov: 40, set: "intro" };
    if (t < T.edu) { const k = seg(t, T.records, T.edu); return { pos: at([lerp(0.4, -0.2, k), 2.3, lerp(5.6, 4.6, k)]), tgt: at([0, 2.0, 0.6]), fov: 40, set: "intro" }; }
    const k = eio(seg(t, T.edu, T.hall)); return { pos: at([0, lerp(2.3, 3.2, k), lerp(4.6, 0.8, k)]), tgt: at([0, lerp(2.0, 1.2, k), 0]), fov: lerp(40, 60, k), set: "intro" };
  }
  if (t >= T.outro) { const k = eio(seg(t, T.outro, DUR)); const last = SX(13); return { pos: [lerp(last, last + 2.6, k), lerp(2.6, 3.4, k), lerp(6.2, 7.6, k)], tgt: [lerp(last, last - 10, k), lerp(2.3, 2.3, k), lerp(0, -0.6, k)], fov: lerp(44, 52, k), set: "hall" }; }
  const i = Math.max(0, PMS.findIndex((p) => t >= p.t0 && t < p.t1));
  const pm = PMS[i], x = SX(i);
  // dolly in from the previous station
  const arrive = eio(seg(t, pm.t0, pm.t0 + 0.55));
  const px = i === 0 ? x - STEP : SX(i - 1);
  const cx = lerp(px, x, arrive);
  const k = seg(t, pm.t0 + 0.55, pm.t1);
  // slow push, then lean to the stack as degrees appear
  const side = Math.sin(i * 1.7) * 0.5;
  return { pos: [cx + side * (1 - k), lerp(2.5, 2.35, k), lerp(6.6, 5.6, k)], tgt: [cx, lerp(2.2, 2.3, k), -0.4], fov: 42, set: "hall", roll: (1 - arrive) * 0.06 * (i % 2 ? 1 : -1) };
};

const Scene: React.FC<{ t: number; c: Cam }> = ({ t, c }) => {
  const { camera, scene, gl } = useThree();
  gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.1;
  const pc = camera as THREE.PerspectiveCamera;
  pc.position.set(...c.pos); pc.up.set(Math.sin(c.roll ?? 0), Math.cos(c.roll ?? 0), 0); pc.lookAt(...c.tgt); pc.fov = c.fov; pc.near = 0.05; pc.far = 500; pc.updateProjectionMatrix();
  scene.background = new THREE.Color("#070912"); scene.fog = new THREE.Fog("#070912", 14, 60);
  return (
    <>
      <ambientLight intensity={0.25} />
      <directionalLight position={[c.pos[0] + 4, 10, c.pos[2] + 6]} intensity={0.55} color="#ffe8cc" />
      {c.set === "intro" ? <Intro t={t} /> : <Hall t={t} />}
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

// ---------------------------------------------------------------- overlay (1080x1920 design space)
const anton = (size: number, color = "#fff"): React.CSSProperties => ({ fontFamily: "Anton", fontSize: size, color, lineHeight: 1.02, letterSpacing: 1, textAlign: "center", whiteSpace: "nowrap" });
const hard = "0 6px 0 rgba(0,0,0,0.55), 0 10px 30px rgba(0,0,0,0.7)";
const fit = (s: string, base: number, w = 960) => Math.min(base, w / (s.length * 0.46));
const Line: React.FC<{ t: number; t0: number; t1: number; y: number; text: string; size?: number; color?: string }> = ({ t, t0, t1, y, text, size = 100, color = "#fff" }) => {
  if (t < t0 || t > t1) return null; const k = eout(seg(t, t0, t0 + 0.35)); const out = 1 - seg(t, t1 - 0.25, t1);
  return <div style={{ position: "absolute", left: 0, width: SW, top: y + (1 - k) * 40, display: "flex", justifyContent: "center", transform: "translateY(-50%)", opacity: k * out, filter: k < 1 ? `blur(${(1 - k) * 8}px)` : undefined }}>
    <div style={{ ...anton(fit(text, size), color), textShadow: hard }}>{text}</div></div>;
};
const Tag: React.FC<{ t: number; t0: number; t1: number; y: number; text: string; bg?: string; fg?: string; size?: number }> = ({ t, t0, t1, y, text, bg = RED, fg = "#fff", size = 54 }) => {
  if (t < t0 || t > t1) return null; const k = back(seg(t, t0, t0 + 0.35)); const out = 1 - seg(t, t1 - 0.25, t1);
  return <div style={{ position: "absolute", left: 0, width: SW, top: y, display: "flex", justifyContent: "center", transform: `translateY(-50%) scale(${k})`, opacity: clamp(k) * out }}>
    <div style={{ ...anton(Math.min(size, 900 / (text.length * 0.5)), fg), background: bg, padding: "10px 26px", borderRadius: 6, boxShadow: "0 10px 30px rgba(0,0,0,0.6)" }}>{text}</div></div>;
};
const Overlay: React.FC<{ t: number }> = ({ t }) => {
  const E: React.ReactNode[] = [];
  E.push(<Line key="i1" t={t} t0={0.3} t1={T.brand} y={260} text="INDIA KE PRIME MINISTERS" size={96} color={CREAM} />);
  E.push(<Line key="i2" t={t} t0={2.9} t1={T.brand} y={380} text="KAHAN SE PADHE?" size={130} color={GOLD} />);
  E.push(<Tag key="i3" t={t} t0={4.6} t1={T.brand} y={500} text="KAUN SI DEGREE?" />);
  E.push(<Line key="r1" t={t} t0={T.records} t1={T.edu} y={260} text="OFFICIAL RECORDS" size={120} color={GOLD} />);
  E.push(<Tag key="r2" t={t} t0={9.2} t1={T.edu} y={390} text="PMO INDIA + LOK SABHA" bg="#1e3a6a" />);
  E.push(<Line key="e1" t={t} t0={T.edu - 0.1} t1={T.hall} y={300} text="EDUCATIONAL BACKGROUND" size={96} color={GOLD} />);
  const pm = PMS.find((p) => t >= p.t0 && t < Math.min(p.t1, T.outro));
  if (pm) {
    const k = eout(seg(t, pm.t0, pm.t0 + 0.4));
    E.push(<div key={"n" + pm.n} style={{ position: "absolute", left: 0, width: SW, top: 190, textAlign: "center", opacity: k, transform: `translateY(${(1 - k) * 30}px)` }}>
      <div style={{ display: "inline-block", fontFamily: "PoppinsB", fontSize: 30, letterSpacing: 6, color: "#111", background: GOLD, padding: "6px 18px", borderRadius: 4 }}>PM #{pm.n} · {pm.years}</div>
      <div style={{ ...anton(fit(pm.name, 120, 980), "#fff"), marginTop: 14, textShadow: hard }}>{pm.name}</div>
      <div style={{ fontFamily: "PoppinsS", fontSize: 30, letterSpacing: 3, color: pm.abroad ? "#8ac4ff" : CREAM, marginTop: 10, textShadow: hard }}>{pm.abroad ? "VIDESH · " : ""}{pm.place}</div>
    </div>);
    if (pm.note) { const t0 = pm.n === 2 ? 28.92 : 92.4; E.push(<Tag key={"note" + pm.n} t={t} t0={t0} t1={pm.t1} y={1505} text={pm.note} bg="#f2eadb" fg="#111" size={40} />); }
  }
  if (t >= T.outro) {
    const k = eout(seg(t, T.outro, T.outro + 0.5));
    E.push(<div key="out" style={{ position: "absolute", left: 0, width: SW, top: 300, textAlign: "center", opacity: k }}>
      <div style={{ ...anton(110, GOLD), textShadow: hard }}>14 PRIME MINISTERS</div>
      <div style={{ ...anton(80, "#fff"), marginTop: 10, textShadow: hard }}>14 ALAG KAHANIYAN</div>
      <div style={{ fontFamily: "PoppinsB", fontSize: 40, color: "#fff", marginTop: 40, letterSpacing: 2 }}>FOLLOW <span style={{ color: GOLD }}>@anshul_rathaur47</span></div>
    </div>);
  }
  return <>{E}</>;
};
const Grain: React.FC<{ frame: number }> = ({ frame }) => (
  <AbsoluteFill style={{ opacity: 0.06, mixBlendMode: "overlay", backgroundImage: `repeating-radial-gradient(circle at ${(frame * 37) % 100}% ${(frame * 61) % 100}%, #fff 0px, #000 1px, #fff 2px)`, backgroundSize: "3px 3px" }} />
);

export const PMEdu: React.FC = () => {
  useFonts();
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const c = camAt(t);
  const cuts = [T.records, T.hall, ...PMS.map((p) => p.t0).slice(1), T.outro];
  const cut = cuts.find((x) => t >= x && t < x + 0.2);
  const flash = cut !== undefined ? 1 - (t - cut) / 0.2 : 0;
  return (
    <AbsoluteFill style={{ background: "#05060a", overflow: "hidden" }}>
      <AbsoluteFill style={{ transform: "scale(1.02)" }}>
        <ThreeCanvas width={SW * RES} height={SH * RES} gl={{ antialias: true, preserveDrawingBuffer: true }} camera={{ fov: 40, position: [0, 3, 10] }}>
          <Scene t={t} c={c} />
        </ThreeCanvas>
      </AbsoluteFill>
      <div style={{ position: "absolute", left: 0, top: 0, width: SW, height: SH, transform: `scale(${RES})`, transformOrigin: "0 0" }}>
        <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 48%, rgba(0,0,0,0) 45%, rgba(0,0,0,0.65) 100%)" }} />
        <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(0,0,0,0.6) 0%, rgba(0,0,0,0) 30%, rgba(0,0,0,0) 66%, rgba(0,0,0,0.55) 100%)" }} />
        <Overlay t={t} />
        <div style={{ position: "absolute", top: 1620, width: SW, textAlign: "center", fontFamily: "PoppinsS", fontSize: 30, color: "rgba(255,255,255,0.65)", textShadow: "0 2px 6px rgba(0,0,0,0.6)" }}>@anshul_rathaur47 · Fact by Anshul</div>
        <Grain frame={frame} />
        <AbsoluteFill style={{ background: "#fff", opacity: flash * 0.18 }} />
        <AbsoluteFill style={{ background: "#000", opacity: Math.max(1 - seg(t, 0, 0.4), seg(t, DUR - 0.6, DUR)) }} />
      </div>
    </AbsoluteFill>
  );
};
