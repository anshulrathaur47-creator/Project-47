import * as THREE from "three";
import { GEO, M, basicMat, clamp, furMat, lerp, mat, plainMat } from "./Real";

// A Himalayan black bear with the cream "V" on its chest. Built facing +z, origin on the ground, ~1 m at the shoulder.
export type BPose = { walk: number; phase: number; rear: number; jaw: number; headPitch: number; headYaw: number; eyes: number; sniff: number };
export const bRest = (): BPose => ({ walk: 0, phase: 0, rear: 0, jaw: 0, headPitch: 0, headYaw: 0, eyes: 1, sniff: 0 });

// optional colours (default: black bear with a cream V); chest null hides the V
export const Bear: React.FC<{ p: BPose; fur?: string; hi?: string; snout?: string; chest?: string | null; scarf?: string }> = ({ p, fur: furC = "#1e1b19", hi = "#2c2824", snout = "#b8987a", chest = "#e8dcc4", scarf }) => {
  const fur = furMat(furC);
  const furHi = furMat(hi);
  const muzzle = furMat(snout);
  const cream = plainMat(chest ?? "#e8dcc4", 0.9);
  const claw = plainMat("#d8d0c0", 0.4);
  const lid = lerp(1.62, -0.35, clamp(p.eyes));
  const sniffBob = p.sniff * 0.05 * Math.sin(p.phase * 6);
  const leg = (x: number, z: number, o: number, front: boolean) => {
    const sw = Math.sin(p.phase + o) * 0.45 * p.walk;
    const up = front ? p.rear * 0.9 : 0;           // front paws lift and claw the air when it rears
    return (
      <group key={`${x}_${z}`} position={[x, 0.66, z]} rotation={[sw - up * 1.4 + (front ? up * 0.3 * Math.sin(p.phase * 2) : 0), 0, 0]}>
        <mesh material={fur} position={[0, -0.3, 0]}><cylinderGeometry args={[0.13, 0.11, 0.62, 12]} /></mesh>
        <mesh material={fur} position={[0, -0.6, 0.06]} scale={[0.14, 0.07, 0.19]}><sphereGeometry args={[1, 12, 8]} /></mesh>
        {[-1, 0, 1].map((k) => <mesh key={k} material={claw} position={[k * 0.05, -0.63, 0.22]} rotation={[1.6, 0, 0]}><coneGeometry args={[0.012, 0.06, 5]} /></mesh>)}
      </group>
    );
  };
  return (
    // rearing pivots on the hind hips
    <group position={[0, 0, -0.5]} rotation={[-p.rear * 1.2, 0, 0]}>
      <group position={[0, 0, 0.5]}>
        {leg(-0.24, -0.5, 0, false)}{leg(0.24, -0.5, Math.PI, false)}
        {leg(-0.24, 0.5, Math.PI, true)}{leg(0.24, 0.5, 0, true)}
        {/* body with a shoulder hump */}
        <M g={GEO.sphere} m={fur} p={[0, 0.78, 0]} s={[0.42, 0.4, 0.72]} shadow={false} />
        <M g={GEO.sphere} m={furHi} p={[0, 0.95, 0.35]} s={[0.36, 0.3, 0.36]} shadow={false} />
        <M g={GEO.sphere} m={fur} p={[0, 0.72, -0.6]} s={[0.36, 0.34, 0.3]} shadow={false} />
        {/* the cream V on the chest */}
        {chest === null ? null : [-1, 1].map((s) => <M key={s} g={GEO.box} m={cream} p={[s * 0.1, 0.84, 0.66]} r={[0.25, 0, s * -0.6]} s={[0.05, 0.32, 0.03]} shadow={false} />)}
        {/* stubby tail */}
        <M g={GEO.sphere} m={fur} p={[0, 0.82, -0.88]} s={0.07} shadow={false} />
        {scarf ? <mesh material={plainMat(scarf, 0.8)} position={[0, 0.98, 0.6]} rotation={[-0.3, 0, 0]}><torusGeometry args={[0.24, 0.06, 8, 22]} /></mesh> : null}
        {/* head */}
        <group position={[0, 1.02 + sniffBob, 0.78]} rotation={[p.headPitch + p.sniff * 0.55 + p.rear * 0.9, p.headYaw, 0]}>
          <M g={GEO.sphere} m={fur} s={[0.25, 0.23, 0.25]} shadow={false} />
          {/* big round ears */}
          {[-1, 1].map((s) => <group key={"ear" + s} position={[s * 0.19, 0.17, -0.05]}><M g={GEO.sphere} m={fur} s={[0.1, 0.1, 0.05]} shadow={false} /><M g={GEO.sphere} m={plainMat("#3a2c26", 0.9)} p={[0, 0, 0.03]} s={[0.055, 0.055, 0.02]} shadow={false} /></group>)}
          {/* muzzle, nose */}
          <M g={GEO.sphere} m={muzzle} p={[0, -0.06, 0.2]} s={[0.12, 0.1, 0.16]} shadow={false} />
          <M g={GEO.sphere} m={plainMat("#0c0a08", 0.25)} p={[0, -0.02, 0.35]} s={[0.05, 0.035, 0.03]} shadow={false} />
          {/* lower jaw: opens for the roar */}
          <group position={[0, -0.11, 0.12]} rotation={[p.jaw * 0.6, 0, 0]}>
            <M g={GEO.sphere} m={muzzle} p={[0, -0.02, 0.12]} s={[0.09, 0.04, 0.12]} shadow={false} />
            {p.jaw > 0.1 ? <M g={GEO.sphere} m={plainMat("#7a2a2a", 0.7)} p={[0, 0.01, 0.12]} s={[0.07, 0.015, 0.09]} shadow={false} /> : null}
          </group>
          {p.jaw > 0.1 ? [-1, 1].map((s) => <mesh key={"f" + s} material={claw} position={[s * 0.05, -0.12, 0.3]} rotation={[Math.PI, 0, 0]}><coneGeometry args={[0.012, 0.05, 5]} /></mesh>) : null}
          {/* small dark eyes */}
          {[-1, 1].map((s) => (
            <group key={"e" + s} position={[s * 0.095, 0.05, 0.2]}>
              <M g={GEO.sphereLo} m={plainMat("#120804", 0.15)} s={0.026} shadow={false} />
              <M g={GEO.sphereLo} m={basicMat("#ffffff")} p={[-0.007, 0.008, 0.022]} s={0.005} shadow={false} />
              <M g={GEO.lidTop} m={fur} r={[lid, 0, 0]} s={0.029} shadow={false} />
              <M g={GEO.box} m={furHi} p={[0, 0.03, 0.01]} r={[0, 0, s * 0.3]} s={[0.045, 0.012, 0.02]} shadow={false} />
            </group>
          ))}
        </group>
      </group>
    </group>
  );
};

// a leafy bush
export const Bush: React.FC<{ s: number; seed: number }> = ({ s, seed }) => {
  const m = mat("bush" + (seed % 3), () => new THREE.MeshStandardMaterial({ color: ["#3e6a2a", "#4a7430", "#36602a"][seed % 3], roughness: 0.9 }));
  return <group scale={s}>{Array.from({ length: 6 }, (_, k) => { const a = k * 1.1 + seed; return <mesh key={k} material={m} position={[Math.cos(a) * 0.35, 0.35 + (k % 2) * 0.15, Math.sin(a) * 0.3]} scale={[0.45, 0.38, 0.42]}><icosahedronGeometry args={[1, 1]} /></mesh>; })}</group>;
};
