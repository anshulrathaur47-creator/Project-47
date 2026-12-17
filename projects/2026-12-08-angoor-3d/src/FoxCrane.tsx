import * as THREE from "three";
import { GEO, M, basicMat, clamp, furMat, lerp, plainMat } from "./Real";

// ------------------------------------------------------------------ fox (facing +z, origin on the ground, ~0.45 m at the shoulder)
export type FPose = { walk: number; phase: number; mouth: number; snarl: number; headPitch: number; headYaw: number; eyes: number; brow: number; lie: number; lift: number; wound: number; bandage: number; ears: number; tail: number };
export const fRest = (): FPose => ({ walk: 0, phase: 0, mouth: 0, snarl: 0, headPitch: 0, headYaw: 0, eyes: 1, brow: 0, lie: 0, lift: 0, wound: 0, bandage: 0, ears: 0, tail: 0 });
export const Fox: React.FC<{ p: FPose; fur?: string; white?: string; dark?: string }> = ({ p, fur: fc = "#c8641e", white: wc = "#f2ece0", dark: dc = "#2a1c14" }) => {
  const fur = furMat(fc), white = furMat(wc), dark = furMat(dc);
  const lid = lerp(1.62, -0.35, clamp(p.eyes));
  const bodyY = lerp(0.42, 0.14, p.lie);
  const legs: [number, number, number][] = [[-1, 1, 0], [1, 1, Math.PI], [-1, -1, Math.PI], [1, -1, 0]];
  return (
    <group>
      {legs.map(([sx, sz, o], k) => {
        const sw = Math.sin(p.phase + o) * 0.5 * p.walk;
        const up = k === 0 ? p.lift : 0;                       // the hurt front leg is held up
        const fold = p.lie * (sz > 0 ? -1.4 : 1.4);
        return (
          <group key={k} position={[sx * 0.08, bodyY - 0.04, sz * 0.2]} rotation={[sw - up * 1.1 + fold, 0, 0]}>
            <mesh material={fur} position={[0, -0.1, 0]}><cylinderGeometry args={[0.032, 0.026, 0.2, 8]} /></mesh>
            <mesh material={dark} position={[0, -0.27, 0]}><cylinderGeometry args={[0.024, 0.02, 0.16, 8]} /></mesh>
            <mesh material={dark} position={[0, -0.355, 0.02]} scale={[0.028, 0.016, 0.04]}><sphereGeometry args={[1, 8, 6]} /></mesh>
            {k === 0 && p.bandage > 0 ? <group>{[0, 1, 2].map((j) => <mesh key={j} position={[0, -0.2 - j * 0.04, 0]} rotation={[0.2 * j, j, 0.3]}><torusGeometry args={[0.032, 0.014, 6, 14]} /><meshStandardMaterial color={j % 2 ? "#5a8a3a" : "#3e7a2a"} roughness={0.7} /></mesh>)}</group> : null}
          </group>
        );
      })}
      <M g={GEO.sphere} m={fur} p={[0, bodyY, 0]} s={[0.15, 0.14, 0.32]} shadow={false} />
      <M g={GEO.sphere} m={white} p={[0, bodyY - 0.03, 0.2]} s={[0.11, 0.12, 0.13]} shadow={false} />
      {/* bushy tail with a white tip */}
      {Array.from({ length: 6 }, (_, k) => { const u = k / 5; const sw = Math.sin(p.phase * 0.5 + k * 0.6) * 0.05 * (1 + p.walk) + p.tail * 0.1;
        return <M key={k} g={GEO.sphere} m={k === 5 ? white : fur} p={[sw * k, bodyY + 0.04 - u * 0.2 + p.lie * u * 0.1, -0.3 - k * 0.075]} s={0.06 + 0.035 * Math.sin(u * Math.PI)} shadow={false} />; })}
      {/* neck, head */}
      <group position={[0, bodyY + 0.12, 0.3]} rotation={[p.headPitch - p.lie * 0.2, p.headYaw, 0]}>
        <M g={GEO.sphere} m={fur} p={[0, -0.04, -0.04]} s={[0.075, 0.09, 0.08]} shadow={false} />
        <M g={GEO.sphere} m={white} p={[0, -0.08, 0.02]} s={[0.06, 0.06, 0.06]} shadow={false} />
        {p.wound > 0 ? [-0.012, 0.0, 0.012].map((dx, j) => <M key={"wd" + j} g={GEO.box} m={plainMat("#8a2020", 0.7)} p={[0.03 + dx, -0.085 - j * 0.004, 0.055]} r={[0, 0.5, 0.6]} s={[0.003, 0.025 * p.wound, 0.004]} shadow={false} />) : null}
        <group position={[0, 0.04, 0.06]}>
          <M g={GEO.sphere} m={fur} s={[0.1, 0.09, 0.1]} shadow={false} />
          {[-1, 1].map((s) => <M key={"ch" + s} g={GEO.sphere} m={white} p={[s * 0.06, -0.035, 0.05]} s={[0.04, 0.035, 0.04]} shadow={false} />)}
          {/* ears: flatten back when snarling */}
          {[-1, 1].map((s) => <group key={"ear" + s} position={[s * 0.055, 0.07, -0.01]} rotation={[-0.2 - p.ears * 0.9, 0, s * -0.25]}>
            <mesh material={fur} position={[0, 0.05, 0]}><coneGeometry args={[0.04, 0.11, 8]} /></mesh>
            <mesh material={dark} position={[0, 0.09, 0]}><coneGeometry args={[0.018, 0.035, 6]} /></mesh>
          </group>)}
          {/* snout: upper jaw, nose, lower jaw on a hinge */}
          <mesh material={fur} position={[0, -0.012, 0.11]} rotation={[Math.PI / 2, 0, 0]}><coneGeometry args={[0.045, 0.16, 12]} /></mesh>
          <M g={GEO.sphere} m={plainMat("#0e0806", 0.25)} p={[0, -0.01, 0.19]} s={[0.018, 0.014, 0.014]} shadow={false} />
          {p.snarl > 0.05 ? [-1, 1].map((s) => <mesh key={"fg" + s} material={plainMat("#f4eedc", 0.3)} position={[s * 0.02, -0.04, 0.15]} rotation={[Math.PI, 0, 0]}><coneGeometry args={[0.006, 0.025, 5]} /></mesh>) : null}
          <group position={[0, -0.04, 0.05]} rotation={[p.mouth * 0.55, 0, 0]}>
            <mesh material={white} position={[0, -0.005, 0.06]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 1, 0.6]}><coneGeometry args={[0.032, 0.12, 10]} /></mesh>
            {p.mouth > 0.1 ? <M g={GEO.sphere} m={plainMat("#7a2626", 0.7)} p={[0, 0.012, 0.05]} s={[0.025, 0.006, 0.05]} shadow={false} /> : null}
          </group>
          {/* amber eyes, lids, brows */}
          {[-1, 1].map((s) => (
            <group key={"e" + s} position={[s * 0.045, 0.025, 0.08]} rotation={[0, s * 0.3, 0]}>
              <M g={GEO.sphereLo} m={plainMat("#e0a020", 0.15)} s={0.018} shadow={false} />
              <M g={GEO.box} m={basicMat("#080402")} p={[0, 0, 0.016]} s={[0.006, 0.02, 0.003]} shadow={false} />
              <M g={GEO.sphereLo} m={basicMat("#ffffff")} p={[-0.005, 0.006, 0.016]} s={0.0035} shadow={false} />
              <M g={GEO.lidTop} m={fur} r={[lid, 0, 0]} s={0.02} shadow={false} />
              <M g={GEO.box} m={dark} p={[0, 0.022, 0.006]} r={[0, 0, s * (0.5 * p.snarl - 0.45 * p.brow)]} s={[0.03, 0.006, 0.008]} shadow={false} />
            </group>
          ))}
        </group>
      </group>
    </group>
  );
};

// ------------------------------------------------------------------ crane / heron (facing +z, origin on the ground, ~1 m tall)
export type KPose = { reach: number; bow: number; sad: number; flap: number; fly: number; phase: number; beak: number; eyes: number; headYaw: number; walk: number };
export const kRest = (): KPose => ({ reach: 0, bow: 0, sad: 0, flap: 0, fly: 0, phase: 0, beak: 0, eyes: 1, headYaw: 0, walk: 0 });
export const Crane: React.FC<{ p: KPose }> = ({ p }) => {
  const white = furMat("#eceae4"), grey = furMat("#9aa0a8"), dark = furMat("#2a2c30");
  const leg = plainMat("#3a3a38", 0.6), beakM = plainMat("#e0b030", 0.4);
  const lid = lerp(1.62, -0.35, clamp(p.eyes));
  const B0 = new THREE.Vector3(0, 0.8, 0.16);
  // where the head goes: standing tall, reaching into a fox's mouth, bowing, drooping
  let H = new THREE.Vector3(0, 1.14, 0.26);
  H.lerp(new THREE.Vector3(0, 0.62, 0.62), clamp(p.reach));
  H.lerp(new THREE.Vector3(0, 0.66, 0.46), clamp(p.bow));
  H.lerp(new THREE.Vector3(0, 0.92, 0.36), clamp(p.sad) * 0.8);
  if (p.fly > 0) H.lerp(new THREE.Vector3(0, 0.86, 0.62), clamp(p.fly));
  const C = new THREE.Vector3(0, Math.max(B0.y, H.y) + 0.06, (B0.z + H.z) / 2 - 0.08);
  const curve = new THREE.QuadraticBezierCurve3(B0, C, H);
  const flapA = p.flap * (0.25 + 0.9 * (0.5 + 0.5 * Math.sin(p.phase * 2)));
  const pitch = lerp(0.1, 1.1, clamp(p.reach)) + p.bow * 0.9 + p.sad * 0.5 - p.fly * 0.3 + p.beak;
  return (
    <group>
      {/* legs: straight down, trail back in flight */}
      {[-1, 1].map((s) => <group key={s} position={[s * 0.05, 0.6, 0]} rotation={[p.fly * 1.3 + Math.sin(p.phase + (s > 0 ? Math.PI : 0)) * 0.4 * p.walk, 0, 0]}>
        <mesh material={leg} position={[0, -0.3, 0]}><cylinderGeometry args={[0.011, 0.01, 0.6, 6]} /></mesh>
        {[-0.5, 0, 0.5].map((a) => <mesh key={a} material={leg} position={[Math.sin(a) * 0.04, -0.6, Math.cos(a) * 0.04]} rotation={[Math.PI / 2, a, 0]}><cylinderGeometry args={[0.005, 0.004, 0.09, 4]} /></mesh>)}
      </group>)}
      <M g={GEO.sphere} m={white} p={[0, 0.72, 0]} s={[0.13, 0.13, 0.26]} shadow={false} />
      <M g={GEO.sphere} m={dark} p={[0, 0.7, -0.24]} s={[0.09, 0.06, 0.12]} shadow={false} />
      {/* wings */}
      {[-1, 1].map((s) => <group key={"w" + s} position={[s * 0.1, 0.78, 0.02]} rotation={[0, 0, s * (0.2 + flapA * 1.2)]}>
        <M g={GEO.sphere} m={grey} p={[s * 0.18 * (0.4 + 0.6 * p.flap), 0, -0.04]} s={[0.05 + 0.2 * p.flap, 0.02, 0.2]} shadow={false} />
        <M g={GEO.sphere} m={dark} p={[s * 0.34 * p.flap, -0.005, -0.08]} s={[0.04 + 0.08 * p.flap, 0.015, 0.14]} shadow={false} />
      </group>)}
      {/* neck */}
      {Array.from({ length: 9 }, (_, k) => { const q = curve.getPoint(k / 8); return <M key={"n" + k} g={GEO.sphere} m={k > 6 ? white : white} p={[q.x, q.y, q.z]} s={0.042 - k * 0.0014} shadow={false} />; })}
      {/* head */}
      <group position={[H.x, H.y, H.z]} rotation={[pitch, p.headYaw, 0]}>
        <M g={GEO.sphere} m={white} s={[0.042, 0.045, 0.055]} shadow={false} />
        <M g={GEO.sphere} m={plainMat("#c02020", 0.6)} p={[0, 0.035, 0.0]} s={[0.026, 0.012, 0.03]} shadow={false} />
        <mesh material={beakM} position={[0, -0.005, 0.15]} rotation={[Math.PI / 2, 0, 0]}><coneGeometry args={[0.014, 0.21, 8]} /></mesh>
        {[-1, 1].map((s) => <group key={"ke" + s} position={[s * 0.03, 0.012, 0.025]} rotation={[0, s * 0.6, 0]}>
          <M g={GEO.sphereLo} m={plainMat("#d8a020", 0.15)} s={0.011} shadow={false} />
          <M g={GEO.sphereLo} m={basicMat("#050302")} p={[0, 0, 0.008]} s={0.006} shadow={false} />
          <M g={GEO.sphereLo} m={basicMat("#ffffff")} p={[-0.003, 0.003, 0.011]} s={0.002} shadow={false} />
          <M g={GEO.lidTop} m={white} r={[lid, 0, 0]} s={0.0125} shadow={false} />
        </group>)}
      </group>
    </group>
  );
};
// a fish bone
export const Bone: React.FC = () => (
  <group>
    <mesh position={[0, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.005, 0.005, 0.12, 6]} /><meshStandardMaterial color="#f0ead8" roughness={0.5} /></mesh>
    {[-0.04, -0.015, 0.01, 0.035].map((x) => <mesh key={x} position={[x, 0, 0]} rotation={[0, 0, 0.4]}><cylinderGeometry args={[0.003, 0.003, 0.05, 4]} /><meshStandardMaterial color="#f0ead8" roughness={0.5} /></mesh>)}
  </group>
);
