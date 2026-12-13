import * as THREE from "three";
import React from "react";
import { Branch, GEO, M, mat } from "./Real";

// House gecko (chhipkali). Built 1 unit ~ snout-to-tail-tip length, lying flat, belly at y=0, facing +z. Use scale ~0.13 (13 cm).
export type LPose = {
  walk: number; phase: number; headYaw: number; headPitch: number; mouth: number; tongue: number;
  eyes: number; scared: number; happy: number; tail: number; tailWag: number; tear: number; lunge: number; gulp: number;
};
export const lRest = (): LPose => ({ walk: 0, phase: 0, headYaw: 0, headPitch: 0, mouth: 0, tongue: 0, eyes: 1, scared: 0, happy: 0, tail: 1, tailWag: 0.15, tear: 0, lunge: 0, gulp: 0 });

const SKIN = "#d6c3a2", DARK = "#a08a6a", BELLY = "#efe2c8";
const skin = () => mat("liz-skin", () => new THREE.MeshStandardMaterial({ color: SKIN, roughness: 0.55, metalness: 0.0 }));
const dark = () => mat("liz-dark", () => new THREE.MeshStandardMaterial({ color: DARK, roughness: 0.6 }));
const belly = () => mat("liz-belly", () => new THREE.MeshStandardMaterial({ color: BELLY, roughness: 0.6 }));
const eyeM = () => mat("liz-eye", () => new THREE.MeshStandardMaterial({ color: "#c8a040", roughness: 0.15, metalness: 0.1 }));
const pupM = () => mat("liz-pup", () => new THREE.MeshStandardMaterial({ color: "#0a0806", roughness: 0.1 }));
const white = () => mat("liz-white", () => new THREE.MeshBasicMaterial({ color: "#ffffff" }));
const pink = () => mat("liz-pink", () => new THREE.MeshStandardMaterial({ color: "#e88a8a", roughness: 0.35 }));
const tearM = () => mat("liz-tear", () => new THREE.MeshStandardMaterial({ color: "#a8d8ff", roughness: 0.05, transparent: true, opacity: 0.85 }));

type P3 = [number, number, number];
// tail points (in body frame), from the base backward; wag is a travelling wave
export const tailPoints = (len: number, phase: number, wag: number, n = 12): P3[] => {
  const pts: P3[] = [[0, 0.045, -0.2]]; let a = 0; const seg = (0.55 * len) / n;
  for (let i = 1; i <= n; i++) { a = Math.sin(phase * 0.8 - i * 0.55) * wag * (0.4 + i / n); const p = pts[i - 1]; pts.push([p[0] + Math.sin(a) * seg, Math.max(0.01, 0.045 - i * 0.003), p[2] - Math.cos(a) * seg]); }
  return pts;
};
export const TailChain: React.FC<{ pts: P3[]; r0: number }> = ({ pts, r0 }) => (
  <group>
    {pts.slice(1).map((p, i) => { const r = r0 * (1 - i / pts.length) + 0.004; return <group key={i}><Branch a={pts[i]} b={p} r0={r + 0.003} r1={r} m={i % 3 === 1 ? dark() : skin()} /><M g={GEO.sphereLo} m={skin()} p={p} s={[r, r, r]} /></group>; })}
  </group>
);

export const Lizard: React.FC<{ p: LPose }> = ({ p }) => {
  const w = p.walk; const ph = p.phase;
  const bend = Math.sin(ph) * 0.18 * w;                        // body S-curve while running
  const legs: { s: number; z: number; k: number }[] = [{ s: 1, z: 0.13, k: 0 }, { s: -1, z: 0.13, k: Math.PI }, { s: 1, z: -0.13, k: Math.PI }, { s: -1, z: -0.13, k: 0 }];
  const scared = p.scared, happy = p.happy;
  const eyeS = 0.042 * (1 + 0.25 * scared);
  const pup = 0.024 * (1 - 0.45 * scared + 0.25 * happy);
  const lid = Math.max(0.08, Math.min(1, p.eyes));
  const tl = tailPoints(p.tail, ph * (w > 0 ? 1.4 : 0.5) + 1, p.tailWag + 0.25 * w);
  return (
    <group position={[0, 0, p.lunge * 0.12]}>
      {/* body: three soft segments that follow the S-curve */}
      <group rotation={[0, bend * 0.5, 0]}>
        <M g={GEO.sphere} m={skin()} p={[0, 0.05, 0.02]} s={[0.075, 0.042, 0.2]} />
        <M g={GEO.sphere} m={belly()} p={[0, 0.032, 0.02]} s={[0.07, 0.03, 0.19]} />
        {[-0.12, -0.06, 0, 0.06, 0.12].map((z, i) => <M key={i} g={GEO.sphereLo} m={dark()} p={[0, 0.085, z]} s={[0.045, 0.008, 0.012]} />)}
        {Array.from({ length: 14 }, (_, i) => <M key={"sp" + i} g={GEO.sphereLo} m={dark()} p={[Math.sin(i * 2.3) * 0.045, 0.082 - Math.abs(Math.sin(i * 2.3)) * 0.012, -0.15 + (i / 14) * 0.3]} s={[0.008, 0.004, 0.008]} />)}
        <M g={GEO.sphere} m={skin()} p={[0, 0.045, -0.17]} s={[0.055, 0.035, 0.07]} />
      </group>
      {/* legs: splayed, gecko toe pads */}
      {legs.map((L, i) => {
        const sw = Math.sin(ph + L.k) * 0.06 * w; const lift = Math.max(0, Math.cos(ph + L.k)) * 0.03 * w;
        const sh: P3 = [L.s * 0.06, 0.045, L.z + bend * 0.1 * L.s];
        const kn: P3 = [L.s * 0.12, 0.07 + lift, L.z + sw * 0.5 + (L.z > 0 ? 0.02 : -0.02)];
        const ft: P3 = [L.s * 0.16, 0.008 + lift, L.z + sw + (L.z > 0 ? 0.05 : -0.04)];
        return (
          <group key={i}>
            <Branch a={sh} b={kn} r0={0.017} r1={0.013} m={skin()} />
            <Branch a={kn} b={ft} r0={0.013} r1={0.009} m={skin()} />
            {[-0.9, -0.45, 0, 0.45, 0.9].map((a, j) => { const d = 0.032; const tp: P3 = [ft[0] + Math.sin(a + (L.s > 0 ? 0.5 : -0.5)) * d, ft[1] - 0.002, ft[2] + Math.cos(a + (L.s > 0 ? 0.5 : -0.5)) * d * (L.z > 0 ? 1 : -1)];
              return <group key={j}><Branch a={ft} b={tp} r0={0.004} r1={0.003} m={skin()} /><M g={GEO.sphereLo} m={belly()} p={tp} s={[0.0075, 0.004, 0.0075]} /></group>; })}
          </group>
        );
      })}
      {/* tail */}
      {p.tail > 0.02 ? <TailChain pts={tl} r0={0.034} /> : <M g={GEO.sphereLo} m={pink()} p={[0, 0.045, -0.2]} s={[0.022, 0.02, 0.012]} />}
      {/* head */}
      <group position={[0, 0.055, 0.21]} rotation={[p.headPitch, p.headYaw + bend * 0.6, 0]}>
        <M g={GEO.sphere} m={skin()} p={[0, 0.0, 0.03]} s={[0.05, 0.034, 0.055]} />
        <M g={GEO.sphere} m={skin()} p={[0, -0.002, 0.075]} s={[0.04, 0.026, 0.05]} />
        <M g={GEO.sphereLo} m={dark()} p={[0, 0.025, 0.04]} s={[0.022, 0.006, 0.03]} />
        {/* lower jaw hinges open */}
        <group position={[0, -0.012, 0.02]} rotation={[p.mouth * 0.55 + Math.sin(p.gulp * Math.PI) * 0.15, 0, 0]}>
          <M g={GEO.sphere} m={belly()} p={[0, -0.006, 0.055]} s={[0.036, 0.012, 0.05]} />
          {p.mouth > 0.05 ? <M g={GEO.sphere} m={pink()} p={[0, 0.002, 0.05]} s={[0.03, 0.006, 0.042]} /> : null}
        </group>
        {/* tongue: shoots forward */}
        {p.tongue > 0.01 ? <group position={[0, -0.006, 0.09]}>
          <mesh material={pink()} position={[0, 0, p.tongue * 0.11]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.005, 0.006, p.tongue * 0.22, 6]} /></mesh>
          <M g={GEO.sphereLo} m={pink()} p={[0, 0, p.tongue * 0.22]} s={[0.012, 0.009, 0.012]} />
        </group> : null}
        {/* smile line */}
        {[-1, 1].map((s) => <mesh key={"ml" + s} material={dark()} position={[s * 0.034, -0.008 + happy * 0.004, 0.06]} rotation={[0, s * 0.35, s * (0.25 + happy * 0.4)]}><boxGeometry args={[0.002, 0.002, 0.06]} /></mesh>)}
        {/* nostrils */}
        {[-1, 1].map((s) => <M key={"n" + s} g={GEO.sphereLo} m={pupM()} p={[s * 0.012, 0.012, 0.12]} s={[0.003, 0.002, 0.003]} />)}
        {/* big bulging eyes */}
        {[-1, 1].map((s) => (
          <group key={"e" + s} position={[s * 0.04, 0.018, 0.045]} scale={[1, lid, 1]}>
            <M g={GEO.sphere} m={skin()} p={[0, -0.003, 0]} s={[eyeS * 1.12, eyeS * 1.0, eyeS * 1.12]} />
            <M g={GEO.sphere} m={eyeM()} p={[s * 0.006, 0.002, 0.004]} s={[eyeS, eyeS, eyeS]} />
            <M g={GEO.sphere} m={pupM()} p={[s * (0.006 + eyeS * 0.55), 0.003, 0.004 + eyeS * 0.45]} s={[pup * 0.8, pup * (scared > 0.5 ? 0.8 : 1.1), pup * 0.8]} />
            <M g={GEO.sphereLo} m={white()} p={[s * (0.006 + eyeS * 0.78), 0.012, 0.012 + eyeS * 0.5]} s={[0.006, 0.006, 0.006]} />
          </group>
        ))}
        {p.tear > 0 ? [-1, 1].map((s) => <M key={"t" + s} g={GEO.sphere} m={tearM()} p={[s * 0.06, 0.0 - p.tear * 0.02, 0.06]} s={[0.008, 0.011, 0.008]} />) : null}
      </group>
    </group>
  );
};

// the dropped tail, wriggling on the floor
export const LooseTail: React.FC<{ t: number; life: number }> = ({ t, life }) => {
  const pts = tailPoints(1, t * 14, 0.5 * Math.max(0.15, 1 - life / 3), 10).map(([x, y, z]) => [x, y, z + 0.2] as P3);
  return <TailChain pts={pts} r0={0.03} />;
};

// cockroach (built 1 unit long, facing +z): scale ~0.035
const roachM = () => mat("roach", () => new THREE.MeshStandardMaterial({ color: "#5a2a12", roughness: 0.25, metalness: 0.2 }));
export const Roach: React.FC<{ phase: number; walk?: number }> = ({ phase, walk = 1 }) => (
  <group>
    <M g={GEO.sphere} m={roachM()} p={[0, 0.16, 0]} s={[0.28, 0.12, 0.48]} />
    <M g={GEO.sphere} m={roachM()} p={[0, 0.15, 0.45]} s={[0.16, 0.09, 0.12]} />
    {[-1, 1].map((s) => <group key={s}>
      {[0.25, 0, -0.25].map((z, i) => { const sw = Math.sin(phase + i * 2 + (s > 0 ? 0 : Math.PI)) * 0.15 * walk; return <Branch key={i} a={[s * 0.15, 0.12, z]} b={[s * 0.5, 0.0, z + sw + (i - 1) * -0.2]} r0={0.03} r1={0.015} m={roachM()} />; })}
      <Branch a={[s * 0.06, 0.18, 0.55]} b={[s * 0.45, 0.3, 1.3 + Math.sin(phase * 0.7 + s) * 0.1]} r0={0.012} r1={0.006} m={roachM()} />
    </group>)}
  </group>
);

// jhaadu (soft grass broom): grip at origin, handle along +y, straw fan beyond
const strawM = () => mat("straw", () => new THREE.MeshStandardMaterial({ color: "#c9a95c", roughness: 0.85 }));
const wrapM = () => mat("broomwrap", () => new THREE.MeshStandardMaterial({ color: "#8a2020", roughness: 0.8 }));
export const Broom: React.FC = () => (
  <group>
    <mesh material={wrapM()} position={[0, 0.06, 0]}><cylinderGeometry args={[0.022, 0.026, 0.3, 10]} /></mesh>
    {[-0.06, 0.02, 0.1, 0.18].map((y, i) => <mesh key={i} material={strawM()} position={[0, y, 0]}><torusGeometry args={[0.026, 0.004, 6, 14]} /></mesh>)}
    {Array.from({ length: 34 }, (_, i) => { const a = ((i / 33) - 0.5) * 0.7; const b = Math.sin(i * 7.3) * 0.08; const L = 0.5 + Math.sin(i * 3.1) * 0.05;
      return <mesh key={"s" + i} material={strawM()} position={[Math.sin(a) * L / 2, 0.2 + Math.cos(a) * L / 2, Math.sin(b) * L / 2]} rotation={[b, 0, -a]}><cylinderGeometry args={[0.0025, 0.004, L, 4]} /></mesh>; })}
  </group>
);
// held in the hand: broom points forward along +z from the grip
export const HeldBroom: React.FC = () => <group rotation={[Math.PI / 2, 0, 0]} position={[0, -0.02, -0.06]}><Broom /></group>;
