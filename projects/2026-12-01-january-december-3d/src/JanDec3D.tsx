import * as THREE from "three";
import { useMemo } from "react";
import { ThreeCanvas } from "@remotion/three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { HLook, Human, clamp, dirtTex, hRest, lerp, rng, seg, useGrass, useLeaves, woodTex, strawTex } from "./Real";
import { Blob, Cam, CameraRig, OutdoorLight, V, add, gradeFilter, headOf, layerTransform, lerp3, rotY } from "./Stage";

// "रास्ते में फिर वही पहरों का चक्कर आ गया, जनवरी गुज़रा नहीं था, दिसंबर आ गया" — a year gone in a blink.
export const DURATION = 328;
const FPS = 30;
const END = DURATION / FPS;

// lyrics, word by word (Whisper timings)
type W = { w: string; t: number; c?: string };
const L1: W[] = [{ w: "रास्ते", t: 0.05 }, { w: "में", t: 0.58 }, { w: "फिर", t: 0.86 }, { w: "वही", t: 1.2 }, { w: "पहरों", t: 1.56, c: "#ffd060" }, { w: "का", t: 2.06 }, { w: "चक्कर", t: 2.44, c: "#ffd060" }, { w: "आ गया,", t: 3.16 }];
const L2: W[] = [{ w: "जनवरी", t: 4.72, c: "#9ad4ff" }, { w: "गुज़रा", t: 5.56 }, { w: "नहीं", t: 5.98 }, { w: "था,", t: 6.36 }, { w: "दिसंबर", t: 6.5, c: "#ff7a6a" }, { w: "आ गया", t: 7.26 }];
const MONTHS = ["जनवरी", "फ़रवरी", "मार्च", "अप्रैल", "मई", "जून", "जुलाई", "अगस्त", "सितंबर", "अक्टूबर", "नवंबर", "दिसंबर"];
const FLIP0 = 4.95, FLIP1 = 6.5;                      // pages flip from January to December
const monthAt = (t: number) => Math.min(11, Math.max(0, Math.floor(((t - FLIP0) / (FLIP1 - FLIP0)) * 11 + (t >= FLIP0 ? 1 : 0))));
// seasons while the pages fly: 0 winter fog, 1 spring petals, 2 monsoon rain, 3 autumn leaves, 4 winter again
const seasonAt = (t: number) => t < FLIP0 ? 0 : t >= FLIP1 ? 4 : 1 + Math.floor(((t - FLIP0) / (FLIP1 - FLIP0)) * 3);

// ------------------------------------------------------------------ the girl (new look: mustard kurta, maroon shawl, black braid-bun, bindi)
const GIRL: HLook = { skin: "#c48a62", hair: "#120a06", hairStyle: "bun", top: "#e0a020", topStyle: "kurta", bottom: "#f2ece0", bottomStyle: "pants", pallu: "#8a1e3a", bindi: true, lip: "#a8404a", chappal: "plain" };
const STALL: V = [1.55, 0, 0.6];
const CAL: V = [1.55 - 0.66, 1.62, 0.05];              // calendar hanging at the stall's front, facing -x (toward the road)
function girlAt(t: number) {
  const p = hRest(); p.phase = t * 7.5; p.smile = 0.5; p.eyes = 0.85;
  if (t < 3.9) { const k = t / 3.9; p.walk = 1; p.headYaw = t > 1.5 && t < 3.6 ? -0.25 : 0; p.headPitch = t > 1.5 && t < 3.6 ? -0.45 : 0; p.smile = 0.7;   // walks, looks up at the sky
    return { pos: lerp3([0, 0, -6.5], [0.05, 0, -0.2], k), yaw: 0, p }; }
  if (t < 4.7) { const k = seg(t, 3.9, 4.6); p.walk = 1 - k; p.headYaw = 0.6 * k; return { pos: lerp3([0.05, 0, -0.2], [0.15, 0, 0.35], k), yaw: lerp(0, Math.PI / 2, k), p }; }   // turns to the stall
  if (t < 5.5) { p.headYaw = 0; p.smile = 0.4; p.eyes = 1; return { pos: [0.15, 0, 0.35] as V, yaw: Math.PI / 2, p }; }
  if (t < 6.45) {   // spins around as the seasons fly past (masti)
    const k = seg(t, 5.5, 6.45); p.armL = [-1.6, -0.9]; p.armR = [-1.6, 0.9]; p.elbowL = -0.2; p.elbowR = -0.2; p.smile = 1; p.mouth = 0.4; p.eyes = 0.6; p.headPitch = -0.3;
    return { pos: [0.15, 0, 0.35] as V, yaw: Math.PI / 2 + k * Math.PI * 2, p };
  }
  if (t < 7.85) {   // "December already?!" — hand to cheek, wide eyes, then a wistful smile
    const k = seg(t, 6.9, 7.3); p.eyes = lerp(1, 1.18, k); p.brow = 0.8; p.mouth = 0.55 * k; p.smile = 0.2; p.armR = [lerp(-0.2, -0.6, k), 0.1]; p.elbowR = lerp(-0.2, -2.45, k); p.headRoll = 0.12 * k;
    if (t > 7.45) { p.mouth = 0.1; p.smile = 0.7; p.eyes = 0.75; }
    return { pos: [0.15, 0, 0.35] as V, yaw: Math.PI / 2 - 1.9 * seg(t, 6.55, 6.95), p };
  }
  const k = seg(t, 7.85, END); p.walk = 1; p.smile = 0.6; p.armL = [-0.5, 0.25]; p.elbowL = -1.6; p.armR = [-0.5, -0.25]; p.elbowR = -1.6;   // pulls the shawl close, walks on
  return { pos: lerp3([0.15, 0, 0.35], [0.0, 0, 4.0], k), yaw: lerp(0, 0, k), p };
}

// ------------------------------------------------------------------ props
const monthTex = (() => { const cache = new Map<number, THREE.Texture>(); return (m: number) => { const hit = cache.get(m); if (hit) return hit;
  const c = document.createElement("canvas"); c.width = 256; c.height = 320; const x = c.getContext("2d")!;
  x.fillStyle = "#fbf8f0"; x.fillRect(0, 0, 256, 320); x.fillStyle = m === 0 ? "#2a6ab0" : m === 11 ? "#c0302a" : "#d06a20"; x.fillRect(0, 0, 256, 92);
  x.fillStyle = "#ffffff"; x.font = "bold 50px 'Noto Sans Devanagari', sans-serif"; x.textAlign = "center"; x.fillText(MONTHS[m], 128, 64);
  x.fillStyle = "#5a5048"; x.font = "bold 20px sans-serif";
  for (let d = 0; d < 31; d++) { const col = d % 7, row = Math.floor(d / 7); x.fillStyle = col === 0 ? "#c0302a" : "#4a4440"; x.fillText(String(d + 1), 26 + col * 34, 130 + row * 38); }
  x.fillStyle = "#c0302a"; x.fillRect(118, 6, 20, 10);
  const tx = new THREE.CanvasTexture(c); cache.set(m, tx); return tx; }; })();
const Calendar: React.FC<{ t: number }> = ({ t }) => {
  const m = monthAt(t);
  const flipping = t >= FLIP0 && t < FLIP1;
  const u = flipping ? (((t - FLIP0) / (FLIP1 - FLIP0)) * 11) % 1 : 0;
  return (
    <group position={CAL} rotation={[0, -Math.PI / 2, 0]}>
      <mesh position={[0, 0, -0.005]}><boxGeometry args={[0.44, 0.56, 0.01]} /><meshStandardMaterial color="#5a3a20" /></mesh>
      <mesh><planeGeometry args={[0.4, 0.5]} /><meshStandardMaterial map={monthTex(flipping ? Math.min(11, m) : m)} roughness={0.8} /></mesh>
      {flipping && m > 0 ? <group position={[0, 0.25, 0.003]} rotation={[-u * Math.PI * 0.95, 0, 0]}><mesh position={[0, -0.25, 0]}><planeGeometry args={[0.4, 0.5]} /><meshStandardMaterial map={monthTex(m - 1)} side={THREE.DoubleSide} roughness={0.8} /></mesh></group> : null}
      <mesh position={[0, 0.5, -0.01]}><boxGeometry args={[0.004, 0.45, 0.004]} /><meshStandardMaterial color="#3a3028" /></mesh>
      <mesh position={[0, 0.27, 0.01]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.012, 0.012, 0.42, 8]} /><meshStandardMaterial color="#888" metalness={0.6} /></mesh>
    </group>
  );
};
// a big translucent clock in the sky with racing hands ("पहरों का चक्कर")
const SkyClock: React.FC<{ t: number; k: number }> = ({ t, k }) => (
  <group position={[0, 7.5, -16]} scale={2.6 * k}>
    <mesh><circleGeometry args={[1, 48]} /><meshBasicMaterial color="#fff4d8" transparent opacity={0.28 * k} depthWrite={false} /></mesh>
    <mesh><ringGeometry args={[0.95, 1.02, 48]} /><meshBasicMaterial color="#ffe0a0" transparent opacity={0.8 * k} /></mesh>
    {Array.from({ length: 12 }, (_, i) => <mesh key={i} position={[Math.sin(i * Math.PI / 6) * 0.84, Math.cos(i * Math.PI / 6) * 0.84, 0.01]}><circleGeometry args={[0.04, 10]} /><meshBasicMaterial color="#ffe0a0" transparent opacity={0.9 * k} /></mesh>)}
    <mesh rotation={[0, 0, -t * 9]} position={[0, 0, 0.02]}><planeGeometry args={[0.05, 1.5]} /><meshBasicMaterial color="#fff8e8" transparent opacity={0.9 * k} /></mesh>
    <mesh rotation={[0, 0, -t * 1.6]} position={[0, 0, 0.03]}><planeGeometry args={[0.08, 1.0]} /><meshBasicMaterial color="#ffd070" transparent opacity={0.9 * k} /></mesh>
  </group>
);
const Stall: React.FC = () => {
  const wood = useMemo(() => new THREE.MeshStandardMaterial({ map: woodTex(), color: "#8a6040", roughness: 0.85 }), []);
  const straw = useMemo(() => new THREE.MeshStandardMaterial({ map: strawTex(2), roughness: 1, color: "#ffffff" }), []);
  return (
    <group position={STALL}>
      {[[-0.6, -0.6], [-0.6, 0.6], [0.6, -0.6], [0.6, 0.6]].map(([x, z], k) => <mesh key={k} material={wood} position={[x, 1.1, z]}><boxGeometry args={[0.08, 2.2, 0.08]} /></mesh>)}
      <mesh material={straw} position={[0, 2.3, 0]} rotation={[0, 0, -0.12]}><boxGeometry args={[1.6, 0.08, 1.6]} /></mesh>
      <mesh material={wood} position={[-0.3, 0.5, 0]}><boxGeometry args={[0.5, 1.0, 1.2]} /></mesh>
      <mesh position={[-0.35, 1.08, 0.2]}><cylinderGeometry args={[0.1, 0.11, 0.16, 14]} /><meshStandardMaterial color="#9a9a9a" metalness={0.7} roughness={0.3} /></mesh>
      {[-0.1, 0.05].map((z) => <mesh key={z} position={[-0.38, 1.05, z - 0.2]}><cylinderGeometry args={[0.03, 0.025, 0.08, 10]} /><meshStandardMaterial color="#e8e0d0" transparent opacity={0.8} /></mesh>)}
    </group>
  );
};

// ------------------------------------------------------------------ season particles
const Seasons: React.FC<{ t: number; at: V }> = ({ t, at }) => {
  const s = seasonAt(t);
  if (s === 1) return <>{Array.from({ length: 60 }, (_, i) => { const r = rng(i + 1); const u = (t * 0.6 + r()) % 1; return <mesh key={i} position={[at[0] - 2.5 + r() * 5, 3.2 - u * 3.3, at[2] - 2 + r() * 4]} rotation={[t * 3 + i, t * 2, i]} scale={[0.03, 0.02, 0.005]}><sphereGeometry args={[1, 6, 4]} /><meshStandardMaterial color={r() < 0.5 ? "#f6a8c0" : "#ffd0dc"} /></mesh>; })}</>;
  if (s === 2) return <>{Array.from({ length: 220 }, (_, i) => { const r = rng(i + 7); const u = (t * 2.4 + r()) % 1; return <mesh key={i} position={[at[0] - 3 + r() * 6, 4 - u * 4.2, at[2] - 2.5 + r() * 5]} rotation={[0, 0, 0.2]}><boxGeometry args={[0.006, 0.32, 0.006]} /><meshBasicMaterial color="#c8d8e8" transparent opacity={0.55} /></mesh>; })}</>;
  if (s === 3) return <>{Array.from({ length: 50 }, (_, i) => { const r = rng(i + 13); const u = (t * 0.5 + r()) % 1; return <mesh key={i} position={[at[0] - 2.5 + r() * 5 + Math.sin(t * 3 + i) * 0.2, 3.4 - u * 3.5, at[2] - 2 + r() * 4]} rotation={[t * 2 + i, t, i]} scale={[0.05, 0.03, 0.005]}><sphereGeometry args={[1, 6, 4]} /><meshStandardMaterial color={["#d86a1a", "#c0401a", "#e0a020"][i % 3]} /></mesh>; })}</>;
  return null;
};

const World: React.FC<{ t: number }> = ({ t }) => {
  const ground = useMemo(() => new THREE.MeshStandardMaterial({ map: dirtTex(40, "#8a7a52"), roughness: 1, color: "#ffffff" }), []);
  const road = useMemo(() => new THREE.MeshStandardMaterial({ map: dirtTex(12, "#a8906a"), roughness: 1, color: "#ffffff" }), []);
  const trees: [number, number][] = [[-2.4, -9], [2.6, -7], [-2.6, -4.5], [2.8, -2.5], [-2.5, 0.5], [3.4, 3.2], [-2.7, 4]];
  const leaves = useLeaves(trees.map(([x, z], i) => ({ c: [x, 3.6 + (i % 2) * 0.4, z] as V, r: 1.4, n: 260 })), 55, 0.28);
  const grass = useGrass(1600, 66, (r) => { const x = -9 + r() * 18, z = -14 + r() * 22; if (Math.abs(x) < 1.1) return null; if (Math.hypot(x - STALL[0], z - STALL[2]) < 1.1) return null; return [x, z]; }, 0.3, "#8a9a46");
  // "पहरों का चक्कर": day and night race by (1.56–3.8 s)
  const cyc = ["morn", "noon", "golden", "sunset", "gloom", "morn"];
  const ci = t >= 1.56 && t < 3.8 ? Math.floor(((t - 1.56) / 2.24) * 6) : -1;
  const s = seasonAt(t);
  const light = ci >= 0 ? cyc[Math.min(5, ci)] : s === 2 ? "gloom" : s === 3 ? "golden" : s === 1 ? "day" : t > 7.85 ? "golden" : "morn";
  const fogK = s === 0 || s === 4 ? 1 : 0;
  return (
    <group>
      <OutdoorLight name={light} />
      {fogK ? <fog attach="fog" args={["#d8dce0", 4, 28]} /> : null}
      <mesh rotation={[-Math.PI / 2, 0, 0]} material={ground}><planeGeometry args={[200, 200]} /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, -5]} material={road}><planeGeometry args={[2.0, 60]} /></mesh>
      <primitive object={grass} /><primitive object={leaves} />
      {trees.map(([x, z], i) => <mesh key={i} position={[x, 1.6, z]}><cylinderGeometry args={[0.16, 0.26, 3.2, 10]} /><meshStandardMaterial color="#5a4030" /></mesh>)}
      {[-12, -6, 0, 6].map((z) => <group key={z} position={[-1.6, 0, z]}><mesh position={[0, 2.5, 0]}><cylinderGeometry args={[0.05, 0.07, 5, 8]} /><meshStandardMaterial color="#7a7068" /></mesh><mesh position={[0, 4.6, 0]}><boxGeometry args={[0.9, 0.06, 0.06]} /><meshStandardMaterial color="#5a5048" /></mesh></group>)}
      <mesh position={[-1.6, 4.62, -3]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.005, 0.005, 30, 4]} /><meshStandardMaterial color="#222" /></mesh>
      <Stall /><Calendar t={t} />
      {t >= 1.4 && t < 4.0 ? <SkyClock t={t} k={seg(t, 1.4, 1.8) * (1 - seg(t, 3.6, 4.0))} /> : null}
    </group>
  );
};

// ------------------------------------------------------------------ camera (a new angle per phrase)
function camAt(t: number, g: ReturnType<typeof girlAt>): Cam {
  const h = headOf({ pos: g.pos, yaw: g.yaw, p: g.p });
  if (t < 1.56) return { pos: add(g.pos, [0.5, 0.35, 2.3]), target: add(g.pos, [0, 1.15, 0]), fov: 42 };                    // low tracking front
  if (t < 3.9) return { pos: add(g.pos, [-1.3, 0.9, 3.2]), target: add(g.pos, [0.4, 3.0, -6]), fov: 52 };                    // wide with the racing sky
  if (t < 4.72) return { pos: [-1.3, 1.5, 1.8], target: [0.6, 1.2, 0.4], fov: 44 };
  if (t < 5.5) return { pos: add(CAL, [-1.05, -0.05, 0.1]), target: CAL, fov: 40 };                                            // the calendar: January
  if (t < 6.45) { const k = seg(t, 5.5, 6.45); return { pos: [lerp(-2.6, -2.2, k), lerp(1.4, 2.0, k), 3.2], target: [0.4, 1.1, 0.2], fov: 50, roll: 0.05 * Math.sin(t * 4) }; }
  if (t < 6.95) return { pos: add(CAL, [-0.95, 0.0, -0.1]), target: CAL, fov: 40 };                                          // December
  if (t < 7.85) return { pos: add(h, rotY([0.15, 0.0, 0.85], g.yaw)), target: add(h, [0, -0.05, 0]), fov: 34, roll: -0.1 };   // her face, dutch tilt
  const k = seg(t, 7.85, END); return { pos: lerp3([1.2, 1.2, 5.6], [1.8, 3.6, 8.5], k), target: add(g.pos, [0, 0.9, 0]), fov: 46 };
}

const Scene: React.FC<{ t: number }> = ({ t }) => {
  const g = girlAt(t);
  return (
    <>
      <CameraRig cam={camAt(t, g)} />
      <World t={t} />
      <group position={g.pos} rotation={[0, g.yaw, 0]}><Human look={GIRL} p={g.p} /></group>
      <Blob at={g.pos} sx={0.55} />
      <Seasons t={t} at={[0.2, 0, 0.5]} />
    </>
  );
};

// ------------------------------------------------------------------ lyrics: word by word, lower third, key words coloured
const Lyrics: React.FC<{ t: number }> = ({ t }) => {
  const line = t < 4.3 ? L1 : L2;
  const lineIn = t < 4.3 ? clamp(t / 0.2) * (1 - seg(t, 3.95, 4.3)) : seg(t, 4.5, 4.7) * (1 - seg(t, END - 0.8, END - 0.3));
  return (
    <div style={{ position: "absolute", top: 1250, left: 50, right: 50, textAlign: "center", opacity: lineIn, fontFamily: "'Noto Serif Devanagari', serif", fontWeight: 700, fontSize: 70, lineHeight: 1.35 }}>
      {line.map((w, i) => { const a = clamp((t - w.t + 0.05) / 0.22); if (a <= 0) return null; const pop = 1 + 0.25 * Math.sin(Math.min(1, a) * Math.PI);
        return <span key={i} style={{ display: "inline-block", margin: "0 12px", transform: `translateY(${(1 - a) * 18}px) scale(${pop})`, opacity: a, color: w.c ?? "#fbf6ec", WebkitTextStroke: "3px #10121c", paintOrder: "stroke fill", textShadow: w.c ? `0 0 22px ${w.c}, 0 4px 12px rgba(0,0,0,0.8)` : "0 4px 12px rgba(0,0,0,0.8)" }}>{w.w}</span>; })}
    </div>
  );
};

export const JanDec3D: React.FC = () => {
  const frame = useCurrentFrame(); const t = frame / FPS;
  const cuts = [1.56, 3.9, 4.72, 5.5, 6.45, 6.95, 7.85];
  let dip = 0; for (const c of cuts) dip = Math.max(dip, 1 - Math.abs(t - c) / 0.07);
  const flash = Math.max(0, 1 - Math.abs(t - 4.72) / 0.12, 1 - Math.abs(t - 6.5) / 0.1);
  const fade = Math.min(clamp(t / 0.3), clamp((END - t) / 0.9));
  // whip-pan blur on the beat changes
  const whip = Math.max(0, 1 - Math.abs(t - 1.56) / 0.12, 1 - Math.abs(t - 3.9) / 0.12, 1 - Math.abs(t - 5.5) / 0.12);
  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <AbsoluteFill style={{ filter: `${gradeFilter(seasonAt(t) === 0 || seasonAt(t) === 4 ? "memory" : "normal", frame)} blur(${whip * 6}px)`, transform: `${layerTransform(frame, "normal")} translateX(${whip * 60}px)` }}>
        <ThreeCanvas width={1080} height={1920} camera={{ fov: 40, position: [0, 2, 6] }}><Scene t={t} /></ThreeCanvas>
      </AbsoluteFill>
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(0,0,0,0) 58%, rgba(0,0,0,0.42) 100%)" }} />
      <Lyrics t={t} />
      <AbsoluteFill style={{ backgroundColor: "#fff", opacity: flash * 0.7 }} />
      <AbsoluteFill style={{ backgroundColor: "#000", opacity: Math.max(1 - fade, dip * 0.3) }} />
    </AbsoluteFill>
  );
};
