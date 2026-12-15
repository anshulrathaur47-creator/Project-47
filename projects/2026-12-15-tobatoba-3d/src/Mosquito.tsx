import * as THREE from "three";
import { GEO, M, basicMat, clamp, lerp, mat, plainMat, skinMat } from "./Real";

// A cartoon-real mosquito, built ~1 unit long (body + abdomen), facing +z, origin at the thorax.
// female: thin antennae, eggs that glow through the abdomen; male: bushy feathered antennae.
export type QPose = { fly: number; phase: number; tremble: number; eyes: number; sad: number; eggs: number; tear: number; squash: number; headPitch: number; sip: number };
export const qRest = (): QPose => ({ fly: 0, phase: 0, tremble: 0, eyes: 1, sad: 0, eggs: 0, tear: 0, squash: 0, headPitch: 0, sip: 0 });

const EGG_POS: [number, number, number][] = Array.from({ length: 12 }, (_, k) => [Math.sin(k * 2.3) * 0.035, -0.02 + Math.cos(k * 1.7) * 0.025, -0.18 - (k / 12) * 0.32]);
export const Mosquito: React.FC<{ p: QPose; male?: boolean }> = ({ p, male }) => {
  const body = plainMat("#2e2a28", 0.55);
  const band = plainMat("#e8e4dc", 0.6);
  const legM = plainMat("#1e1a18", 0.5);
  const abdomen = mat("abd" + Math.round(p.eggs * 4), () => new THREE.MeshStandardMaterial({ color: "#2a2422", roughness: 0.45, transparent: p.eggs > 0, opacity: p.eggs > 0 ? 0.62 : 1 }));
  const wingM = mat("wing", () => new THREE.MeshStandardMaterial({ color: "#d8e4f0", roughness: 0.1, metalness: 0.1, transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false }));
  const lid = lerp(1.62, -0.35, clamp(p.eyes));
  const sq = 1 - 0.75 * p.squash;
  const flapA = Math.sin(p.phase * 7);
  const trem = p.tremble * 0.12 * Math.sin(p.phase * 23);
  return (
    <group scale={[1 + 0.4 * p.squash, sq, 1 + 0.2 * p.squash]}>
      {/* thorax and the striped abdomen */}
      <M g={GEO.sphere} m={body} p={[0, 0, 0.04]} s={[0.11, 0.11, 0.14]} />
      {[0, 1].map((k) => <M key={"tb" + k} g={GEO.sphere} m={band} p={[0, 0.06 + k * 0.01, 0.0 + k * 0.08]} s={[0.025, 0.012, 0.04]} shadow={false} />)}
      {Array.from({ length: 7 }, (_, k) => { const u = k / 6; const r = lerp(0.075, 0.035, u);
        return <group key={"ab" + k}>
          <M g={GEO.sphere} m={abdomen} p={[0, -0.02 - u * 0.05 + p.eggs * 0.01, -0.12 - u * 0.4]} s={[r * (1 + 0.25 * p.eggs), r * (1 + 0.2 * p.eggs), 0.06]} />
          {k % 2 === 0 ? <M g={GEO.sphere} m={band} p={[0, -0.02 - u * 0.05 + r * 0.65, -0.12 - u * 0.4 - 0.03]} s={[r * 0.75, r * 0.3, 0.018]} shadow={false} /> : null}
        </group>; })}
      {/* eggs glowing inside */}
      {p.eggs > 0.01 ? EGG_POS.map((e, k) => <mesh key={"egg" + k} position={e} scale={[0.018, 0.018, 0.026]}><sphereGeometry args={[1, 8, 6]} /><meshBasicMaterial color="#ffd27a" transparent opacity={p.eggs * (0.75 + 0.25 * Math.sin(p.phase * 0.6 + k))} /></mesh>) : null}
      {p.eggs > 0.01 ? <mesh position={[0, -0.03, -0.34]} scale={[0.1, 0.09, 0.3]}><sphereGeometry args={[1, 12, 8]} /><meshBasicMaterial color="#ffb040" transparent opacity={0.18 * p.eggs} depthWrite={false} /></mesh> : null}
      {/* legs: long, thin, white-banded; dangle in flight */}
      {[-1, 1].map((s) => [0.12, 0.04, -0.04].map((z, k) => {
        const spread = lerp(0.9, 0.35, p.fly); const back = lerp([-0.5, 0.1, 0.6][k], [0.9, 1.1, 1.3][k], p.fly);
        return <group key={`lg${s}${k}`} position={[s * 0.05, -0.06, z]} rotation={[back, 0, s * spread]}>
          <mesh material={legM} position={[0, -0.1, 0]}><cylinderGeometry args={[0.008, 0.007, 0.2, 5]} /></mesh>
          <group position={[0, -0.2, 0]} rotation={[0, 0, -s * lerp(1.1, 0.3, p.fly)]}>
            <mesh material={legM} position={[0, -0.16, 0]}><cylinderGeometry args={[0.006, 0.004, 0.32, 5]} /></mesh>
            {[0.08, 0.18, 0.26].map((y) => <mesh key={y} material={band} position={[0, -y, 0]}><cylinderGeometry args={[0.0072, 0.0072, 0.02, 5]} /></mesh>)}
          </group>
        </group>; }))}
      {/* wings: folded over the back at rest, a blurred fan in flight, shivering when afraid */}
      {[-1, 1].map((s) => {
        const rest = 1 - clamp(p.fly);
        const rz = s * lerp(0.1 + trem, 0.4 + flapA * 0.8, clamp(p.fly)), ry = s * lerp(2.9, 1.5, clamp(p.fly));
        return <group key={"w" + s} position={[s * 0.04, 0.07, 0.02]} rotation={[0.08 * rest, ry, rz]}>
          <mesh material={wingM} position={[0, 0, 0.22]} scale={[0.06, 1, 0.24]} rotation={[0, 0, 0]}><cylinderGeometry args={[1, 1, 0.004, 18]} /></mesh>
          {p.fly > 0.3 ? <mesh material={wingM} position={[0, 0, 0.22]} scale={[0.06, 1, 0.24]} rotation={[0, 0, s * 0.9]}><cylinderGeometry args={[1, 1, 0.004, 18]} /></mesh> : null}
          {[0.1, 0.22, 0.34].map((z) => <mesh key={z} position={[0, 0.003, z]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.0015, 0.0015, 0.1, 3]} /><meshBasicMaterial color="#8a96a4" transparent opacity={0.5} /></mesh>)}
        </group>; })}
      {/* head with big glossy eyes, a lid for blinking and sadness, a little brow */}
      <group position={[0, 0.02, 0.2]} rotation={[p.headPitch + 0.15, 0, 0]}>
        <M g={GEO.sphere} m={body} s={[0.06, 0.06, 0.065]} />
        {[-1, 1].map((s) => (
          <group key={"e" + s} position={[s * 0.042, 0.02, 0.03]} rotation={[0, s * 0.45, 0]}>
            <M g={GEO.sphereLo} m={plainMat("#3a0e10", 0.12)} s={0.042} shadow={false} />
            <M g={GEO.sphereLo} m={basicMat("#080404")} p={[0, 0, 0.032]} s={0.02} shadow={false} />
            <M g={GEO.sphereLo} m={basicMat("#ffffff")} p={[-0.01, 0.012, 0.04]} s={0.007} shadow={false} />
            <M g={GEO.lidTop} m={body} r={[lid, 0, 0]} s={0.045} shadow={false} />
            <M g={GEO.box} m={band} p={[0, 0.048, 0.01]} r={[0, 0, s * (-0.5 * p.sad)]} s={[0.04, 0.006, 0.01]} shadow={false} />
            {p.tear > 0.02 ? <mesh position={[s * 0.01, -0.03 - p.tear * 0.04, 0.035]} scale={[0.008, 0.012, 0.008]}><sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial color="#d8f0ff" roughness={0.02} metalness={0.2} transparent opacity={0.9} /></mesh> : null}
          </group>
        ))}
        {/* proboscis */}
        <mesh material={legM} position={[0, -0.05 - p.sip * 0.02, 0.17]} rotation={[1.25 + p.sip * 0.3, 0, 0]}><cylinderGeometry args={[0.004, 0.007, 0.28, 5]} /></mesh>
        {/* antennae */}
        {[-1, 1].map((s) => <group key={"an" + s} position={[s * 0.02, 0.03, 0.06]} rotation={[-0.6, s * 0.35, 0]}>
          <mesh material={legM} position={[0, 0.08, 0]}><cylinderGeometry args={[0.003, 0.004, 0.16, 4]} /></mesh>
          {Array.from({ length: male ? 9 : 3 }, (_, k) => <mesh key={k} material={male ? plainMat("#6a5a4a", 0.9) : legM} position={[0, 0.03 + k * (male ? 0.015 : 0.04), 0]} rotation={[0, k, Math.PI / 2]}><cylinderGeometry args={[0.0015, 0.0015, male ? 0.07 : 0.03, 3]} /></mesh>)}
        </group>)}
      </group>
    </group>
  );
};

// a big open palm, coming down for the slap (fingers toward +z, palm facing -y), ~0.2 m long
export const Palm: React.FC<{ skin: string }> = ({ skin }) => {
  const sk = skinMat(skin);
  return (
    <group>
      <mesh material={sk} castShadow scale={[0.05, 0.016, 0.055]}><sphereGeometry args={[1, 16, 10]} /></mesh>
      {[-0.033, -0.011, 0.011, 0.033].map((x, k) => <mesh key={k} material={sk} castShadow position={[x, 0, 0.085 + (k === 1 || k === 2 ? 0.008 : 0)]} rotation={[Math.PI / 2, 0, 0]}><capsuleGeometry args={[0.0095, 0.05 + (k === 1 || k === 2 ? 0.012 : 0), 4, 8]} /></mesh>)}
      <mesh material={sk} castShadow position={[0.058, 0, 0.01]} rotation={[Math.PI / 2, 0, -0.8]}><capsuleGeometry args={[0.011, 0.04, 4, 8]} /></mesh>
      <mesh material={sk} castShadow position={[0, 0, -0.07]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.03, 0.034, 0.1, 12]} /></mesh>
    </group>
  );
};
