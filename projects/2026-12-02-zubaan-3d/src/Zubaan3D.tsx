import * as THREE from "three";
import { useMemo } from "react";
import { ThreeCanvas } from "@remotion/three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { HLook, HPose, Human, clamp, hRest, lerp, rng, seg } from "./Real";
import { Cam, CameraRig, OutdoorLight, Sub, Tree, V, add, faceCam, headOf, lerp3 } from "./Stage";
import { Axe } from "./Axe";
import { Heart } from "./Croc";

// "Zubaan" (reel DgarbuWSM4X, 17 s): a knife can't cut a tree, an axe can't cut a hair, and together they still can't cut
// what the tongue cuts. Full shadows, golden light, plus 2D graphics (keyword pops, red crosses, end card).
export const DURATION = 558;
const FPS = 30;
const END = DURATION / FPS;

const SUBS: Sub[] = [
  [0.0, 2.35, "चाकू की धार बहुत होती है,"],
  [2.38, 4.2, "लेकिन वो पेड़ नहीं काट सकता।"],
  [4.24, 6.95, "कुल्हाड़ी में ताक़त बहुत होती है,"],
  [7.0, 9.1, "लेकिन वो बाल नहीं काट सकती।"],
  [9.12, 12.8, "लेकिन ये दोनों मिलकर भी वो नहीं काट सकते,"],
  [12.82, 15.2, "जो ज़ुबान काट देती है।"],
];
const T = { tree: 2.75, axe: 4.24, chop: 5.05, hair: 7.0, swingHair: 7.65, dono: 9.12, strike: 11.6, zubaan: 12.82, snap: 13.9, after: 15.0 };

// ------------------------------------------------------------------ places
const TREE: V = [0, 0, -2.2];
const HIT: V = [0.24, 1.32, -2.02];          // where the knife strikes the trunk
const STUMP: V = [-1.45, 0, 0.45];
const HAIR: V = [-1.35, 1.2, 0.55];
const F1: V = [-0.48, 0, 0.3], F2: V = [0.48, 0, 0.3];
const BOND: V = [0, 1.28, 0.3];               // the golden thread between the two friends, with a heart in the middle

const WOOD: HLook = { skin: "#a8724a", hair: "#140e0a", hairStyle: "short", top: "#7a3a2a", topStyle: "shirt", vest: "#3a2a1a", bottom: "#e8dcc0", bottomStyle: "dhoti", beard: "#140e0a", turban: "#d88a2a", chappal: "plain" };
const GIRL: HLook = { skin: "#dcae8c", hair: "#120c08", hairStyle: "bob", top: "#c8285a", topStyle: "blouse", bottom: "#1e2a4a", bottomStyle: "pants", lip: "#b03050", chappal: "plain" };
const BOY: HLook = { skin: "#b88456", hair: "#120c08", hairStyle: "short", top: "#f2f0ea", topStyle: "shirt", bottom: "#34466a", bottomStyle: "pants", stubble: "#2a1a10", chappal: "plain" };

// ------------------------------------------------------------------ props
const Knife: React.FC<{ glint: number; glow?: number }> = ({ glint, glow = 0 }) => {
  const blade = useMemo(() => { const s = new THREE.Shape(); s.moveTo(0, -0.022); s.lineTo(0.2, -0.016); s.quadraticCurveTo(0.27, -0.004, 0.29, 0.02); s.lineTo(0, 0.022); s.lineTo(0, -0.022);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.004, bevelEnabled: true, bevelThickness: 0.001, bevelSize: 0.001, bevelSegments: 1 }); g.translate(0, 0, -0.002); return g; }, []);
  return (
    <group>
      <mesh geometry={blade} castShadow><meshStandardMaterial color="#e8ecf2" metalness={0.95} roughness={0.12} emissive="#ffd890" emissiveIntensity={glow} /></mesh>
      <mesh position={[-0.07, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow><cylinderGeometry args={[0.016, 0.018, 0.14, 12]} /><meshStandardMaterial color="#1a1412" roughness={0.6} /></mesh>
      {[-0.035, -0.105].map((x) => <mesh key={x} position={[x, 0, 0.017]}><sphereGeometry args={[0.004, 6, 4]} /><meshStandardMaterial color="#c8a040" metalness={0.9} roughness={0.3} /></mesh>)}
      {glint > 0 && glint < 1 ? <mesh position={[0.02 + 0.26 * glint, -0.018 + 0.03 * glint * glint, 0.006]}><sphereGeometry args={[0.012, 8, 6]} /><meshBasicMaterial color="#ffffff" toneMapped={false} /></mesh> : null}
    </group>
  );
};
const hairCurve = (t: number) => new THREE.CatmullRomCurve3(Array.from({ length: 6 }, (_, k) => new THREE.Vector3(Math.sin(t * 2 + k * 0.9) * 0.03 * k, k * 0.045, Math.cos(t * 1.7 + k) * 0.02 * k)));
const Hair: React.FC<{ t: number }> = ({ t }) => {
  const g = useMemo(() => new THREE.TubeGeometry(hairCurve(t), 24, 0.0018, 5, false), [t]);
  return <mesh geometry={g}><meshBasicMaterial color="#fff2c8" toneMapped={false} /></mesh>;
};
const Spark: React.FC<{ at: V; k: number; color?: string; n?: number }> = ({ at, k, color = "#ffd860", n = 14 }) => (k <= 0 || k >= 1 ? null : <>{Array.from({ length: n }, (_, i) => {
  const r = rng(300 + i); const a = r() * Math.PI * 2, b = (r() - 0.3) * 1.6, d = 0.05 + 0.3 * k * (0.5 + r());
  return <mesh key={i} position={add(at, [Math.cos(a) * Math.cos(b) * d, Math.sin(b) * d - k * k * 0.15, Math.sin(a) * Math.cos(b) * d])}><sphereGeometry args={[0.009 * (1 - k), 5, 4]} /><meshBasicMaterial color={color} toneMapped={false} /></mesh>; })}</>);

// ------------------------------------------------------------------ the cast
type P = { pos: V; yaw: number; p: HPose; look: HLook; who: string };
function castAt(t: number): P[] {
  const out: P[] = [];
  if (t >= T.axe && t < T.dono) {   // the woodcutter: a mighty chop, then a swing at a single hair
    const p = hRest(); p.anger = 0.5; p.brow = -0.3; p.mouth = 0.15;
    const up = t < T.chop ? seg(t, T.axe + 0.2, T.chop - 0.25) : t < T.hair ? 1 - seg(t, 6.1, 6.7) : seg(t, 7.05, 7.45);
    const down = t < T.hair ? seg(t, T.chop - 0.22, T.chop) * (1 - seg(t, 6.1, 6.7)) : seg(t, 7.45, T.swingHair);
    const ax = lerp(-0.4, -3.0, up) + 2.0 * down;
    p.armR = [ax, 0.1]; p.armL = [ax, -0.1]; p.elbowR = -0.4; p.elbowL = -0.4; p.spine = 0.15 + 0.25 * down; p.handR = <group rotation={[Math.PI / 2, 0, 0]} position={[0, -0.02, -0.12]}><Axe metal="iron" glow={t > 9.0 ? 0.6 : 0} /></group>;
    if (t > 8.2) { p.anger = 0; p.brow = 0.8; p.mouth = 0.35; p.eyes = 1.1; p.headPitch = -0.3; }   // stares as the hair floats away
    out.push({ pos: add(STUMP, [0, 0, -0.72]), yaw: 0, p, look: WOOD, who: "wood" });
  }
  if (t >= T.strike - 0.6) {   // a couple; she speaks the cutting words and walks away, he is left heartbroken
    const a = hRest(), b = hRest();
    a.smile = 0.6; b.smile = 0.7; a.eyes = 0.85; b.eyes = 0.85;
    if (t >= T.zubaan) {
      const k = seg(t, T.zubaan, T.zubaan + 0.3);
      a.smile = -0.5 * k; a.anger = 0.9 * k; a.brow = -0.7 * k; a.mouth = (0.3 + 0.35 * Math.abs(Math.sin(t * 11))) * k * (t < T.snap + 0.3 ? 1 : 0); a.armR = [-1.3 * k * (1 - seg(t, 14.3, 14.6)), 0.05]; a.elbowR = -0.1; a.headPitch = -0.12 * k;
      const h = seg(t, T.snap - 0.1, T.snap + 0.4); b.smile = lerp(0.7, -0.7, h); b.eyes = lerp(0.85, 0.45, h); b.brow = 1 * h; b.tear = h; b.headPitch = 0.4 * h;
      b.armL = [lerp(0, 0.5, h), lerp(0.1, -0.1, h)]; b.elbowL = lerp(-0.15, -2.35, h);   // hand to his chest
      b.sit = 0.45 * seg(t, 15.6, 16.6); b.spine = 0.3 * seg(t, 15.6, 16.6);
    }
    const turn = seg(t, 14.4, 15.0), walk = seg(t, 14.95, END);
    if (walk > 0) { a.walk = 0.75; a.phase = t * 5; a.anger = 0.3; a.mouth = 0; a.headPitch = 0.1; }
    out.push({ pos: lerp3(F1, add(F1, [-1.0, 0, -3.0]), walk), yaw: lerp(Math.PI / 2, Math.PI + 0.35, turn), p: a, look: GIRL, who: "a" });
    out.push({ pos: F2, yaw: -Math.PI / 2 + 0.25 * seg(t, 14.6, 15.4), p: b, look: BOY, who: "b" });
  }
  return out;
}

// ------------------------------------------------------------------ camera
function camAt(t: number, cast: P[]): Cam {
  const L = (a: number, b: number) => seg(t, a, b);
  if (t < 2.3) { const k = L(0, 2.3); const kp = knifePos(t); return { pos: add(kp, [0.18 - 0.12 * k, 0.06, 0.42 - 0.08 * k]), target: kp, fov: 34, near: 0.01 }; }
  if (t < T.axe) return { pos: [1.85, 1.45, 1.1], target: lerp3([0.8, 1.3, -0.6], [0.2, 1.2, -1.9], L(2.3, 3.4)), fov: 44 };
  if (t < T.hair) return { pos: lerp3([-0.5, 0.75, 2.0], [-0.6, 0.85, 1.75], L(T.axe, T.hair)), target: add(STUMP, [0, 0.95, -0.3]), fov: 46 };
  if (t < T.dono) return { pos: add(HAIR, [0.55, 0.12, 0.85]), target: add(HAIR, [0, 0.1, 0]), fov: 38 };
  if (t < T.strike - 0.6) return { pos: [0.1, 1.6, 2.05 - 0.2 * L(T.dono, T.strike)], target: [0, 1.6, 0.45], fov: 44 };
  if (t < T.zubaan) return { pos: [0.2, 1.45, 3.2], target: add(BOND, [0, -0.1, 0]), fov: 42 };
  const a = cast.find((c) => c.who === "a")!;
  if (t < T.snap - 0.05) return faceCam(headOf({ pos: a.pos, yaw: a.yaw, p: a.p }), a.yaw, 1.15, -0.3, 0.02, 36);
  if (t < T.after) return { pos: [0.15, 1.4, 2.9], target: add(BOND, [0, -0.15, 0]), fov: 42 };
  return { pos: lerp3([1.3, 1.2, 1.55], [1.45, 1.3, 1.85], L(T.after, END)), target: [-0.45, 0.85, -0.85], fov: 44 };   // over his shoulder as she walks away   // him in front, her walking away behind
}

// knife path: hovers, flies into the trunk, sticks, drops
function knifePos(t: number): V {
  if (t < 2.3) return [1.1, 1.35 + 0.02 * Math.sin(t * 2), 0.2];
  if (t < T.tree) return lerp3([1.1, 1.35, 0.2], add(HIT, [0.05, 0, 0.12]), seg(t, 2.3, T.tree) ** 2);
  if (t < 3.5) return add(HIT, [0.05 + 0.03 * Math.sin((t - T.tree) * 40) * (1 - seg(t, T.tree, 3.1)), 0, 0.12]);
  const k = seg(t, 3.5, 3.95); return add(HIT, [0.05 + 0.1 * k, -1.25 * k * k, 0.12 + 0.15 * k]);
}

const Scene: React.FC<{ t: number }> = ({ t }) => {
  const cast = castAt(t);
  const kp = knifePos(t);
  const split = seg(t, T.chop, T.chop + 0.4);
  const together = t >= T.dono && t < T.zubaan;
  // knife and axe float together, cross like swords, then strike the bond (and bounce off)
  const fly = seg(t, T.strike - 0.5, T.strike), back = seg(t, T.strike, T.strike + 0.5);
  const tk: V = together ? lerp3(lerp3([-0.35, 1.42, 0.45], [-0.08, 1.42, 0.45], seg(t, T.dono + 0.3, 10.9)), add(BOND, [-0.08, 0.05, 0.05]), fly * (1 - back) + back * 0) : kp;
  const ta: V = lerp3(lerp3([0.35, 1.42, 0.45], [0.08, 1.42, 0.45], seg(t, T.dono + 0.3, 10.9)), add(BOND, [0.08, 0.05, 0.05]), fly * (1 - back));
  const bondUp = t < T.snap;
  const crack = seg(t, T.snap, T.snap + 1.4);
  return (
    <>
      <CameraRig cam={camAt(t, cast)} />
      <OutdoorLight name={t < T.zubaan ? "golden" : "eve"} shadows focus={t < T.axe ? [0.6, 0, -1] : t < T.dono ? STUMP : [0, 0, 0.3]} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[60, 60]} /><meshStandardMaterial color="#6e8a3c" roughness={1} /></mesh>
      {Array.from({ length: 160 }, (_, i) => { const r = rng(10 + i); const x = -6 + r() * 12, z = -7 + r() * 9; if (Math.hypot(x, z - 0.3) < 1.0) return null; return <mesh key={"g" + i} position={[x, 0.08, z]} rotation={[0, r() * 3, (r() - 0.5) * 0.4]}><coneGeometry args={[0.03, 0.18 + r() * 0.12, 4]} /><meshStandardMaterial color={r() > 0.5 ? "#7a9a40" : "#5a7a30"} /></mesh>; })}
      <Tree at={TREE} h={3.6} branches={[[2.2, [-1.4, 3.4, -2.6]], [2.6, [1.4, 3.6, -2.0]], [3.0, [0.2, 4.3, -3.4]]]} />
      {[[0, 4.2, -2.3, 1.5], [-1.4, 3.7, -2.6, 0.9], [1.4, 3.9, -2.0, 1.0]].map(([x, y, z, r], i) => <mesh key={"lf" + i} position={[x, y, z]} castShadow><icosahedronGeometry args={[r, 1]} /><meshStandardMaterial color={["#4a7a30", "#3e6a2a", "#548a36"][i]} flatShading roughness={0.9} /></mesh>)}
      {/* a small scratch where the knife hit, and the knife */}
      {t > T.tree ? <mesh position={add(HIT, [0.02, 0, 0.005])} rotation={[0, 0.25, 0]}><planeGeometry args={[0.05, 0.006]} /><meshBasicMaterial color="#d8b890" /></mesh> : null}
      {t < T.axe || together ? <group position={tk} rotation={together ? [0, 0, Math.PI / 4 + 0.3 * fly] : t < 2.3 ? [0.3, t * 0.4, -0.2] : [0, Math.PI - 0.35, -0.08 + (t > 3.5 ? 1.2 * seg(t, 3.5, 3.95) : 0)]}>
        <Knife glint={t < 2.3 ? (t * 0.7) % 1 : 0} glow={together ? 0.8 : 0} /></group> : null}
      <Spark at={HIT} k={seg(t, T.tree, T.tree + 0.4)} color="#fff0b0" />
      {/* the stump and the log that splits */}
      <mesh position={add(STUMP, [0, 0.22, 0])} castShadow receiveShadow><cylinderGeometry args={[0.3, 0.34, 0.44, 18]} /><meshStandardMaterial color="#7a5434" roughness={0.9} /></mesh>
      {[-1, 1].map((s) => <mesh key={"log" + s} position={add(STUMP, [s * (0.002 + 0.28 * split), 0.62 - 0.38 * split * split + 0.1 * Math.sin(split * Math.PI), 0])} rotation={[0, s > 0 ? 0 : Math.PI, s * 1.2 * split]} castShadow>
        <cylinderGeometry args={[0.14, 0.14, 0.36, 16, 1, false, 0, Math.PI]} /><meshStandardMaterial color="#a07040" roughness={0.85} side={THREE.DoubleSide} /></mesh>)}
      <Spark at={add(STUMP, [0, 0.6, 0])} k={seg(t, T.chop, T.chop + 0.45)} color="#d8b080" n={20} />
      {/* the single hair floating in a sunbeam (the axe goes straight past it) */}
      {t >= 6.6 && t < T.dono ? <group position={add(HAIR, [0.25 * seg(t, 8.0, 9.1), 0.03 * Math.sin(t * 2) + 0.3 * seg(t, 8.0, 9.1), 0])} rotation={[0, 0, t > T.swingHair && t < 8.0 ? 0.8 * Math.sin((t - T.swingHair) * 9) * (1 - seg(t, T.swingHair, 8.0)) : 0.2]}>
        <Hair t={Math.round(t * 10) / 10} /><mesh position={[0, 0.12, 0]}><sphereGeometry args={[0.12, 12, 8]} /><meshBasicMaterial color="#fff6d8" transparent opacity={0.08} depthWrite={false} /></mesh></group> : null}
      {/* the floating axe in the "together" beat */}
      {together ? <group position={ta} rotation={[0, 0, -Math.PI / 4 - 0.3 * fly]} scale={0.55}><Axe metal="iron" glow={0.8} /></group> : null}
      <Spark at={BOND} k={seg(t, T.strike, T.strike + 0.45)} color="#ffe080" n={22} />
      {/* the golden bond and its heart; harsh words snap it */}
      {t >= T.strike - 0.6 ? <>
        {bondUp ? <mesh position={BOND} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.006, 0.006, 0.62, 6]} /><meshBasicMaterial color="#ffd860" toneMapped={false} /></mesh>
          : [-1, 1].map((s) => <mesh key={"bd" + s} position={add(BOND, [s * (0.16 + 0.12 * crack), -0.25 * crack * crack, 0])} rotation={[0, 0, Math.PI / 2 + s * 0.8 * crack]}><cylinderGeometry args={[0.005, 0.005, 0.3 * (1 - 0.6 * crack), 6]} /><meshBasicMaterial color="#ffd860" toneMapped={false} transparent opacity={1 - crack} /></mesh>)}
        {bondUp ? <group position={add(BOND, [0, 0.0 + 0.01 * Math.sin(t * 5), 0])} scale={0.07}><Heart glow={0.8} /></group>
          : [-1, 1].map((s) => <group key={"hh" + s} position={add(BOND, [s * 0.04 * (1 + 3 * crack), -1.22 * Math.min(1, crack * 1.4) ** 2, 0.02])} rotation={[0, 0, s * 0.9 * crack]} scale={[0.035, 0.07, 0.07]}><Heart glow={0.4 * (1 - crack)} /></group>)}
      </> : null}
      {/* the harsh words: red jagged bolts from the speaker's mouth to the bond */}
      {t >= T.zubaan + 0.3 && t < T.snap + 0.15 ? (() => { const a = cast.find((c) => c.who === "a"); if (!a) return null; const h = headOf({ pos: a.pos, yaw: a.yaw, p: a.p });
        const from = add(h, [0.12, -0.08, 0]); return [0, 1, 2].map((j) => { const pts: THREE.Vector3[] = []; for (let i = 0; i <= 8; i++) { const u = i / 8; const p0 = lerp3(from, add(BOND, [0, 0.02 * (j - 1), 0]), u); pts.push(new THREE.Vector3(p0[0], p0[1] + (i % 2 ? 1 : -1) * 0.04 * Math.sin(t * 30 + j + i) * (1 - Math.abs(u - 0.5)), p0[2] + 0.03 * (j - 1))); }
          return <primitive key={"bolt" + j} object={new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: "#ff2a2a", toneMapped: false }))} />; }); })() : null}
      {cast.map((c, i) => <group key={i} position={c.pos} rotation={[0, c.yaw, 0]}><Human look={c.look} p={c.p} /></group>)}
    </>
  );
};

// ------------------------------------------------------------------ 2D layer
const Word: React.FC<{ t: number; at: number; until: number; text: string; color: string; top: number; size?: number }> = ({ t, at, until, text, color, top, size = 120 }) => {
  if (t < at || t > until) return null;
  const k = clamp((t - at) / 0.25), out = clamp((t - (until - 0.25)) / 0.25);
  return <div style={{ position: "absolute", top, left: 0, right: 0, textAlign: "center", fontFamily: "'Noto Sans Devanagari', sans-serif", fontWeight: 900, fontSize: size, color, opacity: k * (1 - out),
    transform: `scale(${1.6 - 0.6 * k})`, textShadow: `0 0 30px ${color}aa, 0 6px 0 rgba(0,0,0,0.6)`, WebkitTextStroke: "3px rgba(0,0,0,0.6)" }}>{text}</div>;
};
const Cross: React.FC<{ t: number; at: number; until: number }> = ({ t, at, until }) => {
  if (t < at || t > until) return null;
  const k = clamp((t - at) / 0.18), out = clamp((t - (until - 0.2)) / 0.2);
  return <svg width={360} height={360} viewBox="0 0 100 100" style={{ position: "absolute", left: 360, top: 470, opacity: 1 - out, transform: `scale(${1.4 - 0.4 * k}) rotate(${-8 * (1 - k)}deg)` }}>
    <line x1={14} y1={14} x2={14 + 72 * k} y2={14 + 72 * k} stroke="#ff2a3a" strokeWidth={13} strokeLinecap="round" />
    <line x1={86} y1={14} x2={86 - 72 * clamp((t - at - 0.08) / 0.18)} y2={14 + 72 * clamp((t - at - 0.08) / 0.18)} stroke="#ff2a3a" strokeWidth={13} strokeLinecap="round" />
  </svg>;
};
export const Zubaan3D: React.FC = () => {
  const frame = useCurrentFrame(); const t = frame / FPS;
  const sub = SUBS.find(([a, b]) => t >= a && t < b);
  const cuts = [2.3, T.axe, T.hair, T.dono, T.strike - 0.6, T.zubaan, T.snap - 0.05, T.after];
  let dip = 0; for (const c of cuts) dip = Math.max(dip, 1 - Math.abs(t - c) / 0.08);
  const flash = Math.max(0, 1 - Math.abs(t - T.chop) / 0.08, 1 - Math.abs(t - T.snap) / 0.12);
  const shake = t > T.chop && t < T.chop + 0.3 ? 14 * (1 - (t - T.chop) / 0.3) : t > T.snap && t < T.snap + 0.4 ? 18 * (1 - (t - T.snap) / 0.4) : 0;
  const grade = t < T.zubaan ? "saturate(1.12) contrast(1.05)" : t < T.after ? "saturate(0.9) contrast(1.2) brightness(0.9)" : "saturate(0.55) contrast(1.15) brightness(0.8)";
  const fade = Math.min(clamp(t / 0.25), clamp((END - t) / 1.0));
  const card = clamp((t - 15.4) / 0.5);
  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <AbsoluteFill style={{ filter: grade, transform: shake ? `translate(${Math.sin(frame * 9) * shake}px, ${Math.cos(frame * 7) * shake * 0.6}px)` : "none" }}>
        <ThreeCanvas width={1080} height={1920} shadows camera={{ fov: 40, position: [0, 2, 6] }}><Scene t={t} /></ThreeCanvas>
      </AbsoluteFill>
      {t >= T.zubaan ? <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 35%, rgba(140,0,10,${t < T.after ? 0.55 : 0.4}) 100%)` }} /> : <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 25%, rgba(255,200,110,0.18), rgba(0,0,0,0) 65%)", mixBlendMode: "screen" }} />}
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(0,0,0,0) 55%, rgba(0,0,0,0.5) 100%)" }} />
      {/* keyword pops and crosses */}
      <Word t={t} at={0.6} until={2.3} text="धार" color="#e8f2ff" top={250} />
      <Cross t={t} at={3.25} until={4.2} />
      <Word t={t} at={T.chop} until={6.9} text="ताक़त" color="#ffb040" top={250} />
      <Cross t={t} at={8.3} until={9.1} />
      <Word t={t} at={10.7} until={12.75} text="चाकू + कुल्हाड़ी" color="#ffe8a0" top={250} size={92} />
      <Word t={t} at={T.strike + 0.15} until={12.75} text="✓" color="#7cff9a" top={520} size={150} />
      <Word t={t} at={13.35} until={15.2} text="ज़ुबान" color="#ff3a3a" top={240} size={170} />
      {card > 0 ? <div style={{ position: "absolute", top: 1180, left: 0, right: 0, textAlign: "center", opacity: card }}>
        <div style={{ fontFamily: "'Noto Sans Devanagari', sans-serif", fontWeight: 900, fontSize: 96, color: "#ff5a78", textShadow: "0 0 34px rgba(255,60,100,0.8), 0 6px 0 rgba(0,0,0,0.6)" }}>दिल काट कर चली गई…</div>
        <div style={{ marginTop: 10, fontFamily: "'Noto Sans Devanagari', sans-serif", fontWeight: 700, fontSize: 48, color: "#f4ecdc", opacity: clamp((t - 16.0) / 0.5) }}>सिर्फ़ ज़ुबान से।</div>
      </div> : null}
      {sub ? <div style={{ position: "absolute", top: 1300, left: 60, right: 60, textAlign: "center", fontFamily: "'Noto Serif Devanagari', serif", fontWeight: 700, fontSize: 56, lineHeight: 1.4, color: "#faf6ee", WebkitTextStroke: "3px #0c0e18", paintOrder: "stroke fill", textShadow: "0 4px 14px rgba(0,0,0,0.75)" }}>{sub[2]}</div> : null}
      <div style={{ position: "absolute", left: 0, right: 0, top: 1560, textAlign: "center", fontFamily: "sans-serif", fontWeight: 700, fontSize: 28, color: "rgba(255,255,255,0.45)" }}>@anshul_rathaur47</div>
      <AbsoluteFill style={{ backgroundColor: t > 13 ? "#ff3030" : "#fff", opacity: flash * 0.6 }} />
      <AbsoluteFill style={{ backgroundColor: "#000", opacity: Math.max(1 - fade, dip * 0.35) }} />
    </AbsoluteFill>
  );
};
