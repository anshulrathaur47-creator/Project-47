import * as THREE from "three";
import { GEO, M, Seg, basicMat, clamp, furMat, lerp, mat, plainMat } from "./Real";

// A golden jackal, ~0.45 m at the shoulder at scale 1. Origin on the ground under the body, facing +z.
// Golden-tan coat, a grizzled dark saddle on the back, cream throat, big pointed ears, black tail tip.
export type JPose = {
  walk: number; run: number; phase: number; sit: number; lie: number;
  headYaw: number; headPitch: number; mouth: number; pant: number; snarl: number;
  ears: number; tail: number; eyes: number; brow: number; tear: number; lookX: number;
};
export const jRest = (): JPose => ({ walk: 0, run: 0, phase: 0, sit: 0, lie: 0, headYaw: 0, headPitch: 0, mouth: 0, pant: 0, snarl: 0,
  ears: 0, tail: 0.3, eyes: 1, brow: 0, tear: 0, lookX: 0 });

export type JLook = { coat: string; saddle: string; cream: string; leg: string; eye: string; nick?: boolean };
export const TABAQUI: JLook = { coat: "#b98d52", saddle: "#6a5a48", cream: "#eee2c8", leg: "#a8703a", eye: "#d89a28", nick: true };
export const PUP: JLook = { coat: "#cfa56a", saddle: "#8a7058", cream: "#f4ead6", leg: "#b88448", eye: "#e0a830" };

const tearMat = () => mat("jtear", () => new THREE.MeshStandardMaterial({ color: "#d8eeff", roughness: 0.02, metalness: 0.15, transparent: true, opacity: 0.85 }));

/** a meaty bone, ~0.16 m long along x */
export const MeatBone: React.FC<{ s?: number }> = ({ s = 1 }) => {
  const b = plainMat("#efe6d2", 0.45);
  return (
    <group scale={s}>
      <mesh material={b} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.012, 0.012, 0.13, 8]} /></mesh>
      {[-1, 1].map((e) => [-1, 1].map((k) => <mesh key={`${e}${k}`} material={b} position={[e * 0.068, k * 0.011, 0]}><sphereGeometry args={[0.017, 10, 8]} /></mesh>))}
      <mesh material={plainMat("#9a3a2e", 0.7)} position={[0.01, 0.004, 0]} scale={[0.05, 0.02, 0.022]}><sphereGeometry args={[1, 10, 8]} /></mesh>
    </group>
  );
};

export const Jackal: React.FC<{ p: JPose; look?: JLook; pup?: boolean; bone?: boolean }> = ({ p, look = TABAQUI, pup = false, bone = false }) => {
  const coat = furMat(look.coat), saddle = furMat(look.saddle), cream = furMat(look.cream), leg = furMat(look.leg), black = furMat("#1e1814");
  const ph = p.phase;
  const hs = pup ? 1.4 : 1;
  const low = clamp(p.lie);
  const sit = p.sit * (1 - low);
  const bob = p.walk * 0.012 * Math.abs(Math.sin(ph)) + p.run * 0.035 * Math.sin(ph * 2);
  const bodyY = lerp(lerp(0.4 + bob, 0.15, low), 0.29, sit);
  const pitch = -0.6 * sit + p.run * 0.05 * Math.sin(ph * 2 + 0.6);
  const amp = 0.45 * p.walk + 0.85 * p.run;
  const legs: [number, boolean, number][] = [[-1, true, 0], [1, true, Math.PI], [-1, false, Math.PI], [1, false, 0]];
  const lid = lerp(1.62, -0.3, clamp(p.eyes));
  const jaw = Math.max(p.mouth, p.pant * (0.55 + 0.15 * Math.sin(ph * 3)));
  return (
    <group position={[0, bodyY, 0]} rotation={[pitch, 0, 0]}>
      {legs.map(([sx, front, off], k) => {
        const o = p.run > 0.5 ? (front ? (sx < 0 ? 0 : 0.45) : (sx < 0 ? Math.PI : Math.PI + 0.45)) : off;
        const a = Math.sin(ph + o) * amp * (1 - low);
        const lift = Math.max(0, Math.sin(ph + o + Math.PI / 2)) * (0.6 * p.walk + 1.0 * p.run) * (1 - low);
        let up = front ? a : -0.25 + a, lo = front ? lift * 0.9 : 0.5 + lift * 0.5;
        up = lerp(up, front ? 0.6 : 1.5, sit); lo = lerp(lo, front ? 0 : -2.75, sit);
        up = lerp(up, front ? -1.4 : 1.35, low); lo = lerp(lo, front ? 0.15 : -2.6, low);
        return (
          <group key={k} position={[sx * (front ? 0.072 : 0.078), front ? -0.04 : -0.03, front ? 0.19 : -0.2]} rotation={[up, 0, 0]}>
            <Seg len={0.2} r0={front ? 0.04 : 0.052} r1={0.028} m={coat} />
            <group position={[0, -0.2, 0]} rotation={[lo, 0, 0]}>
              <Seg len={0.17} r0={0.024} r1={0.019} m={leg} />
              <M g={GEO.sphere} m={leg} p={[0, -0.18, 0.018]} s={[0.026, 0.016, 0.036]} shadow={false} />
            </group>
          </group>
        );
      })}
      {/* body: lean, a dark grizzled saddle, cream belly and throat */}
      <M g={GEO.sphere} m={coat} s={[0.12, 0.125, 0.3]} shadow={false} />
      <M g={GEO.sphere} m={coat} p={[0, 0.0, 0.17]} s={[0.115, 0.135, 0.14]} shadow={false} />
      <M g={GEO.sphere} m={saddle} p={[0, 0.07, -0.03]} s={[0.1, 0.065, 0.25]} shadow={false} />
      <M g={GEO.sphere} m={cream} p={[0, -0.06, 0.05]} s={[0.085, 0.07, 0.22]} shadow={false} />
      <M g={GEO.sphere} m={cream} p={[0, -0.01, 0.25]} s={[0.08, 0.1, 0.07]} shadow={false} />
      {/* bushy tail, black tip; tucked low when scared, up when happy */}
      {Array.from({ length: 8 }, (_, k) => {
        const u = k / 7, droop = lerp(1.25, 0.35, clamp(p.tail)) + low * 0.2;
        const sway = Math.sin(ph * 0.6 + k * 0.5) * 0.008 * k * (1 + p.walk);
        const r = 0.032 + 0.03 * Math.sin(u * Math.PI * 0.9 + 0.2);
        return <M key={k} g={GEO.sphereLo} m={k > 6 ? black : k > 5 ? saddle : coat} p={[sway, 0.03 - Math.sin(droop) * 0.04 * k, -0.27 - Math.cos(droop) * 0.04 * k]} s={r} shadow={false} />;
      })}
      {/* neck and head */}
      <group position={[0, 0.1 - low * 0.03, 0.27]} rotation={[p.headPitch - pitch * 0.85 + low * 0.15, p.headYaw, 0]}>
        <M g={GEO.sphere} m={coat} p={[0, -0.03, -0.03]} s={[0.07, 0.085, 0.08]} shadow={false} />
        <M g={GEO.sphere} m={cream} p={[0, -0.07, 0.02]} s={[0.055, 0.055, 0.055]} shadow={false} />
        <group position={[0, 0.05, 0.06]} scale={hs}>
          <M g={GEO.sphere} m={coat} s={[0.082, 0.075, 0.085]} shadow={false} />
          {[-1, 1].map((s) => <M key={"ch" + s} g={GEO.sphere} m={cream} p={[s * 0.042, -0.032, 0.035]} s={[0.03, 0.024, 0.03]} shadow={false} />)}
          {/* big pointed ears: reddish backs, cream inside; flatten back when scared */}
          {[-1, 1].map((s) => {
            const nick = look.nick && s < 0;
            return (
              <group key={"ear" + s} position={[s * 0.045, 0.055, -0.015]} rotation={[-0.15 - p.ears * 1.0, 0, s * -0.3 + (nick ? -0.15 : 0)]}>
                <M g={GEO.cone} m={leg} p={[0, nick ? 0.036 : 0.044, 0]} s={[0.033, nick ? 0.07 : 0.088, 0.016]} shadow={false} />
                <M g={GEO.cone} m={cream} p={[0, 0.036, 0.008]} s={[0.02, 0.06, 0.008]} shadow={false} />
                {nick ? <M g={GEO.box} m={plainMat("#6a3a2a", 0.8)} p={[0.012, 0.075, 0.004]} r={[0, 0, 0.6]} s={[0.012, 0.006, 0.02]} shadow={false} /> : null}
              </group>
            );
          })}
          {/* narrow snout, nose, hinged lower jaw */}
          <mesh material={coat} position={[0, -0.016, 0.1]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 1, 0.85]}><coneGeometry args={[0.036, 0.15, 12]} /></mesh>
          <M g={GEO.sphere} m={plainMat("#0e0806", 0.25)} p={[0, -0.012, 0.172]} s={[0.014, 0.011, 0.012]} shadow={false} />
          {p.snarl > 0.05 ? [-1, 1].map((s) => <mesh key={"fg" + s} material={plainMat("#f4eedc", 0.3)} position={[s * 0.016, -0.036, 0.135]} rotation={[Math.PI, 0, 0]}><coneGeometry args={[0.005, 0.02, 5]} /></mesh>) : null}
          <group position={[0, -0.04, 0.04]} rotation={[jaw * 0.6, 0, 0]}>
            <mesh material={coat} position={[0, -0.002, 0.05]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 1, 0.55]}><coneGeometry args={[0.026, 0.1, 10]} /></mesh>
            <M g={GEO.sphere} m={cream} p={[0, -0.012, 0.03]} s={[0.022, 0.012, 0.03]} shadow={false} />
            {jaw > 0.1 ? <M g={GEO.sphere} m={plainMat("#7a2626", 0.7)} p={[0, 0.01, 0.045]} s={[0.02, 0.005, 0.045]} shadow={false} /> : null}
            {p.pant > 0.1 ? <M g={GEO.sphere} m={plainMat("#d86a78", 0.5)} p={[0, -0.004, 0.08]} r={[0.5, 0, 0]} s={[0.014, 0.004, 0.035 * p.pant]} shadow={false} /> : null}
            {bone ? <group position={[0, 0.006, 0.075]}><MeatBone s={0.8} /></group> : null}
          </group>
          {/* amber eyes with a dark rim, lids, brows; tears */}
          {[-1, 1].map((s) => (
            <group key={"e" + s} position={[s * 0.04, 0.022, 0.07]} rotation={[0, s * 0.32, 0]} scale={pup ? 1.25 : 1}>
              <M g={GEO.sphereLo} m={plainMat(look.eye, 0.15)} s={0.017} shadow={false} />
              <M g={GEO.sphereLo} m={basicMat("#080402")} p={[p.lookX * 0.004, 0, 0.014]} s={[0.008, 0.009, 0.004]} shadow={false} />
              <M g={GEO.sphereLo} m={basicMat("#ffffff")} p={[-0.004, 0.005, 0.016]} s={0.0032} shadow={false} />
              <M g={GEO.lidTop} m={coat} r={[lid, 0, 0]} s={0.0185} shadow={false} />
              <M g={GEO.box} m={black} p={[s * 0.002, 0.02, 0.006]} r={[0, 0, s * (p.brow > 0 ? 0.45 * p.brow : 0.5 * p.brow) + s * 0.4 * p.snarl]} s={[0.028, 0.005, 0.007]} shadow={false} />
              {p.tear > 0.02 ? <mesh material={tearMat()} position={[s * 0.003, -0.016 - p.tear * 0.035, 0.012]} scale={[0.0045, 0.006 + 0.016 * p.tear, 0.0045]}><sphereGeometry args={[1, 8, 6]} /></mesh> : null}
            </group>
          ))}
        </group>
      </group>
    </group>
  );
};

/** world-space eye point of a jackal placed at pos/yaw/scale (for cameras) */
export const jHead = (pos: [number, number, number], yaw: number, s: number, p: JPose, pup = false): [number, number, number] => {
  const low = clamp(p.lie), sit = p.sit * (1 - low);
  const bodyY = lerp(lerp(0.4, 0.15, low), 0.29, sit), pitch = -0.6 * sit;
  const oy = 0.1 + 0.05 + 0.022 * (pup ? 1.4 : 1), oz = 0.27 + 0.06 + 0.07 * (pup ? 1.4 : 1);
  const y = oy * Math.cos(pitch) - oz * Math.sin(pitch), z = oy * Math.sin(pitch) + oz * Math.cos(pitch);
  const lx = 0, ly = (bodyY + y) * s, lz = z * s;
  return [pos[0] + lx * Math.cos(yaw) + lz * Math.sin(yaw), pos[1] + ly, pos[2] - lx * Math.sin(yaw) + lz * Math.cos(yaw)];
};
