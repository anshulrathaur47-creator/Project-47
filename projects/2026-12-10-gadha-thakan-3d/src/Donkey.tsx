import * as THREE from "three";
import { Branch, GEO, M, basicMat, canvasTex, clamp, clothTex, furMat, lerp, mat, plainMat } from "./Real";

// A grey village donkey with big expressive eyes, long ears, a dark mane and tail tuft, and a saddle blanket.
// Built facing +z, origin on the ground, ~1.05 m at the shoulder. Pass sacks as `load` (sits on the back, y = 1.18).
export type DPose = {
  walk: number; phase: number; sit: number; wobble: number; struggle: number; trot: number;
  neck: number;      // 0 proud .. 1 low and tired
  headPitch: number; headYaw: number; headRoll: number;
  ears: number;      // 1 pricked up, 0 relaxed, -1 drooping
  eyes: number; wink: number; brow: number; // brow + sad (inner ends up), - angry
  smile: number; mouth: number; tear: number; sweat: number; tail: number; lookX: number; breathe: number; sparkle: number;
};
export const dRest = (): DPose => ({ walk: 0, phase: 0, sit: 0, wobble: 0, struggle: 0, trot: 0, neck: 0.2, headPitch: 0, headYaw: 0, headRoll: 0,
  ears: 0.6, eyes: 1, wink: 0, brow: 0, smile: 0, mouth: 0, tear: 0, sweat: 0, tail: 0, lookX: 0, breathe: 0, sparkle: 0 });

const C = { fur: "#8f8882", hi: "#a49d96", belly: "#ddd7ce", muzzle: "#e9e3d9", dark: "#3b322e", hoof: "#2a2320", nose: "#4e403c" };

export const Donkey: React.FC<{ p: DPose; load?: React.ReactNode; blanket?: string; wet?: number }> = ({ p, load, blanket = "#a8322a", wet = 0 }) => {
  const fur = furMat(wet > 0.5 ? "#6f6964" : C.fur);
  const hi = furMat(wet > 0.5 ? "#7e7771" : C.hi);
  const belly = furMat(C.belly);
  const muzzle = plainMat(C.muzzle, 0.85);
  const dark = furMat(C.dark);
  const hoof = plainMat(C.hoof, 0.6);
  const lid = (k: number) => lerp(1.62, -0.35, clamp(k));
  const bob = Math.abs(Math.sin(p.phase)) * 0.025 * p.walk + Math.abs(Math.sin(p.phase * 2)) * 0.05 * p.trot;
  const tremble = (o: number) => Math.sin(p.phase * 9 + o * 2.3) * 0.13 * p.wobble;
  const breathe = 1 + 0.025 * Math.sin(p.phase * 0.5 + p.breathe * 6) * (0.4 + p.breathe);
  const sit = clamp(p.sit);

  const leg = (x: number, z: number, o: number, front: boolean) => {
    const sw = Math.sin(p.phase + o) * 0.45 * p.walk + Math.sin(p.phase * 2 + o) * 0.6 * p.trot;
    const lift = Math.max(0, Math.sin(p.phase + o + 1.3)) * 0.7 * (p.walk + p.trot);
    const paddle = front ? -p.struggle * (0.6 + 0.6 * Math.sin(p.phase * 2.4 + o)) : p.struggle * 0.25 * Math.sin(p.phase * 2.4 + o);
    const up = front ? -1.35 * sit : -0.95 * sit;
    const knee = front ? lift + 2.5 * sit + p.struggle * 0.9 : -lift * 0.6 + 2.2 * sit;
    return (
      <group key={`${x}_${z}`} position={[x, 0.8, z]} rotation={[-sw + up + paddle, 0, tremble(o) * 0.6]}>
        <mesh material={fur} position={[0, -0.18, 0]} scale={[0.075, 0.2, 0.085]} geometry={GEO.sphere} />
        <group position={[0, -0.38, 0]} rotation={[knee, 0, tremble(o + 1)]}>
          <mesh material={front ? fur : hi} position={[0, -0.19, 0]}><cylinderGeometry args={[0.042, 0.036, 0.4, 10]} /></mesh>
          <mesh material={belly} position={[0, -0.3, 0]}><cylinderGeometry args={[0.04, 0.04, 0.14, 10]} /></mesh>
          <mesh material={hoof} position={[0, -0.395, 0.008]}><cylinderGeometry args={[0.042, 0.05, 0.05, 10]} /></mesh>
        </group>
      </group>
    );
  };

  // neck from the withers to the poll
  const nk = clamp(p.neck);
  const base: [number, number, number] = [0, 1.0, 0.42];
  const top: [number, number, number] = [0, lerp(1.42, 1.03, nk), lerp(0.66, 0.86, nk)];
  const manePts = Array.from({ length: 7 }, (_, k) => { const u = 0.05 + k * 0.15; return [lerp(base[0], top[0], u), lerp(base[1], top[1], u) + 0.09, lerp(base[2], top[2], u) - 0.05] as [number, number, number]; });
  const ang = Math.atan2(top[2] - base[2], top[1] - base[1]);
  const eL = clamp((p.ears + 1) / 2);
  const lean = lerp(1.45, 0.16, eL), earX = lerp(0.45, -0.32, eL);

  return (
    <group position={[0, -0.5 * sit + bob, 0]} rotation={[-0.16 * sit + Math.sin(p.phase * 2.4) * 0.06 * p.struggle, 0, Math.sin(p.phase * 4) * 0.025 * p.wobble]}>
      {leg(-0.15, -0.42, 0, false)}{leg(0.15, -0.42, Math.PI, false)}
      {leg(-0.15, 0.38, Math.PI, true)}{leg(0.15, 0.38, 0, true)}
      <group scale={[breathe, breathe, 1]} position={[0, 0.88, 0]}>
        {/* barrel, chest, rump, pale belly */}
        <M g={GEO.sphere} m={fur} s={[0.25, 0.27, 0.56]} shadow={false} />
        <M g={GEO.sphere} m={fur} p={[0, 0.03, 0.36]} s={[0.24, 0.27, 0.27]} shadow={false} />
        <M g={GEO.sphere} m={hi} p={[0, 0.04, -0.4]} s={[0.26, 0.27, 0.27]} shadow={false} />
        <M g={GEO.sphere} m={belly} p={[0, -0.1, 0.02]} s={[0.22, 0.17, 0.46]} shadow={false} />
        {/* dark cross stripe on the shoulders (a donkey mark) */}
        <M g={GEO.box} m={dark} p={[0, 0.262, 0.28]} r={[0, 0, 0]} s={[0.05, 0.02, 0.1]} shadow={false} />
        {/* saddle blanket */}
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0.0, 0.02]}>
          <cylinderGeometry args={[0.28, 0.28, 0.5, 24, 1, true, Math.PI / 2 - 0.45, Math.PI + 0.9]} />
          <meshStandardMaterial map={clothTex(blanket, wet)} color="#ffffff" roughness={0.95} side={THREE.DoubleSide} />
        </mesh>
        {[-1, 1].map((s) => <mesh key={"bs" + s} position={[s * 0.255, -0.12, 0.02]} rotation={[0, 0, s * 0.35]}><boxGeometry args={[0.012, 0.03, 0.5]} /><meshStandardMaterial color="#e8c040" roughness={0.8} /></mesh>)}
        {/* tail */}
        <group position={[0, 0.12, -0.64]} rotation={[0.35 + 0.25 * p.tail, 0, Math.sin(p.phase * 0.7) * 0.22 + 0.15 * Math.sin(p.phase * 3) * p.tail]}>
          <mesh material={fur} position={[0, -0.2, -0.02]} rotation={[0.15, 0, 0]}><cylinderGeometry args={[0.022, 0.016, 0.42, 8]} /></mesh>
          <M g={GEO.sphere} m={dark} p={[0, -0.44, -0.05]} s={[0.045, 0.09, 0.045]} shadow={false} />
        </group>
        <group position={[0, 0.3, 0]}>{load}</group>
      </group>
      {/* neck and mane */}
      <Branch a={base} b={top} r0={0.15} r1={0.1} m={fur} />
      <mesh material={belly} position={[0, lerp(base[1], top[1], 0.5) - 0.06, lerp(base[2], top[2], 0.5) + 0.06]} rotation={[ang, 0, 0]} scale={[0.07, 0.2, 0.06]} geometry={GEO.sphere} />
      {manePts.map((q, k) => <M key={"mn" + k} g={GEO.box} m={dark} p={q} r={[ang, 0, 0]} s={[0.03, 0.09, 0.075]} shadow={false} />)}
      {/* head */}
      <group position={top} rotation={[0.55 + 0.45 * nk + p.headPitch + Math.sin(p.phase * 2.4) * 0.25 * p.struggle, p.headYaw, p.headRoll]}>
        <M g={GEO.sphere} m={fur} p={[0, 0.02, 0]} s={[0.115, 0.125, 0.15]} shadow={false} />
        <M g={GEO.sphere} m={fur} p={[0, -0.04, 0.11]} s={[0.1, 0.105, 0.14]} shadow={false} />
        <M g={GEO.sphere} m={muzzle} p={[0, -0.07, 0.2]} s={[0.092, 0.09, 0.13]} shadow={false} />
        {[-1, 1].map((s) => <M key={"ns" + s} g={GEO.sphereLo} m={plainMat(C.nose, 0.5)} p={[s * 0.034, -0.055, 0.322]} r={[0, s * 0.3, 0]} s={[0.014, 0.02, 0.01]} shadow={false} />)}
        {/* mouth: smile / frown arc, opens for a bray or a gasp */}
        <M g={GEO.arc} m={plainMat("#4a3a34", 0.8)} p={[0, -0.122 - (p.smile >= 0 ? 0.004 : -0.006) * Math.abs(p.smile), 0.288]} r={[0.25, 0, p.smile >= 0 ? Math.PI : 0]} s={[0.04, 0.008 + 0.014 * Math.abs(p.smile), 0.012]} shadow={false} />
        {p.mouth > 0.05 ? <M g={GEO.sphere} m={plainMat("#5a2a2a", 0.7)} p={[0, -0.13, 0.27]} s={[0.035, 0.022 * p.mouth, 0.03]} shadow={false} /> : null}
        {/* halter */}
        {/* forelock */}
        <M g={GEO.sphere} m={dark} p={[0, 0.13, 0.04]} s={[0.055, 0.04, 0.06]} shadow={false} />
        {/* eyes: big and expressive */}
        {[-1, 1].map((s) => {
          const open = s < 0 ? p.eyes * (1 - p.wink) : p.eyes;
          return (
            <group key={"e" + s} position={[s * 0.084, 0.045, 0.095]} rotation={[0, s * 0.5, 0]} scale={1.18}>
              <M g={GEO.sphere} m={plainMat("#f4f0ea", 0.3)} s={0.034} shadow={false} />
              <M g={GEO.sphere} m={plainMat("#2a180e", 0.2)} p={[p.lookX * 0.006, -0.002, 0.016]} s={[0.024, 0.026, 0.02]} shadow={false} />
              <M g={GEO.sphereLo} m={basicMat("#ffffff")} p={[-0.008 + p.lookX * 0.006, 0.01, 0.034]} s={0.0065 + 0.004 * p.sparkle} shadow={false} />
              {p.sparkle > 0.05 ? <M g={GEO.sphereLo} m={basicMat("#ffffff")} p={[0.008, -0.009, 0.034]} s={0.004 * p.sparkle} shadow={false} /> : null}
              <M g={GEO.lidTop} m={fur} r={[lid(open), 0, 0]} s={0.037} shadow={false} />
              <M g={GEO.lidTop} m={fur} r={[Math.PI - 0.5, 0, 0]} s={0.036} shadow={false} />
              <M g={GEO.box} m={dark} p={[0, 0.048, 0.018]} r={[0, 0, -s * p.brow * 0.5]} s={[0.05, 0.011, 0.012]} shadow={false} />
              {p.tear > 0.02 ? <>
                <mesh position={[s * 0.004, -0.03 - 0.06 * p.tear, 0.03]} scale={[0.007, 0.01, 0.006]}><sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial color="#dff3ff" roughness={0.02} metalness={0.3} emissive="#7ab8e8" emissiveIntensity={0.25} transparent opacity={0.92} /></mesh>
                <M g={GEO.box} m={mat("dtear", () => new THREE.MeshStandardMaterial({ color: "#d8ecf8", roughness: 0.02, metalness: 0.2, transparent: true, opacity: 0.6 }))} p={[s * 0.003, -0.02 - 0.03 * p.tear, 0.031]} s={[0.004, 0.05 * p.tear, 0.002]} shadow={false} />
              </> : null}
            </group>
          );
        })}
        {/* sweat drops on the brow */}
        {p.sweat > 0.02 ? [[-0.05, 0], [0.06, 0.7], [0.0, 1.4]].map(([x, o], k) => { const f = (p.phase * 0.25 + o) % 1; return <mesh key={"sw" + k} position={[x, 0.11 - f * 0.08, 0.1 + f * 0.04]} scale={[0.009, 0.013, 0.009].map((v) => v * p.sweat) as [number, number, number]}><sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial color="#cfeaff" roughness={0.02} metalness={0.3} emissive="#6aa8d8" emissiveIntensity={0.3} transparent opacity={0.9} /></mesh>; }) : null}
        {/* long ears */}
        {[-1, 1].map((s) => (
          <group key={"ear" + s} position={[s * 0.06, 0.12, -0.04]} rotation={[earX, 0, -s * lean]}>
            <M g={GEO.sphere} m={fur} p={[0, 0.15, 0]} s={[0.045, 0.165, 0.028]} shadow={false} />
            <M g={GEO.sphere} m={plainMat("#d8c8c0", 0.9)} p={[0, 0.14, 0.017]} s={[0.029, 0.12, 0.012]} shadow={false} />
            <M g={GEO.sphere} m={dark} p={[0, 0.29, 0]} s={[0.03, 0.038, 0.022]} shadow={false} />
          </group>
        ))}
      </group>
    </group>
  );
};

// ------------------------------------------------------------------ sacks (boriyaan)
export type SackKind = "salt" | "cotton" | "grain";
const labelTex = (text: string, ink: string) => canvasTex("lbl" + text + ink, 256, (x, n) => {
  x.clearRect(0, 0, n, n);
  x.fillStyle = ink; x.textAlign = "center"; x.textBaseline = "middle";
  x.font = "bold 92px 'Noto Sans Devanagari', sans-serif"; x.fillText(text, n / 2, n / 2 + 6);
  x.strokeStyle = ink; x.lineWidth = 8; x.strokeRect(18, 40, n - 36, n - 80);
});
const burlap = (c: string) => mat("burlap" + c, () => new THREE.MeshStandardMaterial({ map: clothTex(c, 0.6), color: "#ffffff", roughness: 1 }));
const SLOTS: { p: [number, number, number]; s: [number, number, number]; side: number }[] = [
  { p: [-0.33, -0.2, 0.1], s: [0.12, 0.18, 0.15], side: -1 }, { p: [0.33, -0.2, 0.1], s: [0.12, 0.18, 0.15], side: 1 },
  { p: [0, 0.07, 0.02], s: [0.26, 0.1, 0.15], side: 0 },
  { p: [-0.33, -0.2, -0.22], s: [0.12, 0.18, 0.15], side: -1 }, { p: [0.33, -0.2, -0.22], s: [0.12, 0.18, 0.15], side: 1 },
  { p: [0, 0.21, -0.02], s: [0.24, 0.1, 0.14], side: 0 }, { p: [0, 0.34, 0.0], s: [0.21, 0.09, 0.13], side: 0 },
];
/** n sacks on the donkey's back. dissolve shrinks salt sacks, soak darkens and swells cotton ones, grow pops sacks in one by one. */
export const Sacks: React.FC<{ kind: SackKind; n: number; dissolve?: number; soak?: number; label?: string; drip?: number; phase?: number }> = ({ kind, n, dissolve = 0, soak = 0, label, drip = 0, phase = 0 }) => {
  const base = kind === "salt" ? "#ece7dc" : kind === "cotton" ? "#f4f1ea" : "#c8a878";
  const col = new THREE.Color(base).lerp(new THREE.Color("#68727e"), soak * 0.85);
  const m = burlap("#" + col.getHexString());
  return (
    <group>
      {SLOTS.map((sl, k) => {
        const v = clamp(n - k); if (v <= 0.01) return null;
        const pop = v < 1 ? 1 + 0.25 * Math.sin(v * Math.PI) : 1;
        const sx = sl.s[0] * (1 - 0.4 * dissolve) * (1 + 0.28 * soak) * pop, sy = sl.s[1] * (1 - 0.6 * dissolve) * (1 + 0.32 * soak) * pop, sz = sl.s[2] * (1 - 0.3 * dissolve) * (1 + 0.25 * soak) * pop;
        const sag = sl.side !== 0 ? 0.06 * soak : 0;
        return (
          <group key={k} position={[sl.p[0] * (1 + 0.15 * soak), sl.p[1] - sag + (sl.side === 0 ? (k > 2 ? 0.02 * soak : 0) : 0), sl.p[2]]} scale={v < 1 ? v : 1}>
            <M g={GEO.sphere} m={m} s={[sx, sy, sz]} shadow={false} />
            {/* tie at the top of side sacks, seams on top sacks */}
            {sl.side !== 0 ? <M g={GEO.cyl} m={plainMat("#7a5a32", 0.9)} p={[0, sy * 0.92, 0]} s={[0.025, 0.035, 0.025]} shadow={false} /> : <M g={GEO.box} m={plainMat("#9a7a52", 0.9)} p={[0, 0, 0]} s={[sx * 2.02, 0.012, 0.02]} shadow={false} />}
            {kind === "cotton" ? [0, 1, 2, 3].map((j) => <M key={j} g={GEO.sphereLo} m={plainMat(soak > 0.4 ? "#9aa4ae" : "#ffffff", 1)} p={[Math.cos(j * 1.7 + k) * sx * 0.5, sy * 0.85, Math.sin(j * 1.7 + k) * sz * 0.5]} s={0.035 * (1 + 0.3 * soak)} shadow={false} />) : null}
            {kind === "salt" && dissolve < 0.9 ? [0, 1, 2].map((j) => <M key={j} g={GEO.box} m={plainMat("#ffffff", 0.3)} p={[Math.cos(j * 2.1 + k) * sx * 0.4, sy * 0.88, Math.sin(j * 2.1 + k) * sz * 0.4]} r={[j, k, 0.5]} s={0.016} shadow={false} />) : null}
            {label && sl.side !== 0 ? <mesh position={[sl.side * (sx + 0.003), 0, 0]} rotation={[0, sl.side * Math.PI / 2, 0]}><planeGeometry args={[sz * 1.5, sy * 1.2]} /><meshBasicMaterial map={labelTex(label, soak > 0.4 ? "#2a3038" : "#5a3a1a")} transparent depthWrite={false} /></mesh> : null}
            {drip > 0.02 && sl.side !== 0 ? [0, 1].map((j) => { const f = (phase * 0.9 + j * 0.5 + k * 0.23) % 1; return <mesh key={"dp" + j} position={[0, -sy - f * 0.35, (j - 0.5) * 0.08]} scale={[0.012, 0.02, 0.012]}><sphereGeometry args={[1, 6, 5]} /><meshStandardMaterial color="#cfe6f4" transparent opacity={0.8 * drip * (1 - f)} roughness={0.05} /></mesh>; }) : null}
          </group>
        );
      })}
    </group>
  );
};
