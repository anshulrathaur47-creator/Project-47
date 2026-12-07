import * as THREE from "three";
import React, { useMemo } from "react";
import { clamp, lerp } from "./Real";

// A stylised cartoon cat built in code (our own design). Origin on the ground between the paws, facing +z. About 0.34 m tall sitting.
export type CatLook = { fur: string; belly: string; stripe?: string; eye: string; nose: string; inner: string; bow?: string; scarf?: string; kitten?: boolean };
export type CPose = {
  walk: number; phase: number; sit: number; lie: number;
  headYaw: number; headPitch: number; headRoll: number;
  eyes: number; lookX: number; lookY: number; sad: number; angry: number; smile: number; mouth: number; tear: number;
  pawR: number; pawL: number; hug: number; ears: number; tail: number; lean: number; chew: number;
  handR?: React.ReactNode;
};
export const catRest = (): CPose => ({ walk: 0, phase: 0, sit: 1, lie: 0, headYaw: 0, headPitch: 0, headRoll: 0, eyes: 1, lookX: 0, lookY: 0, sad: 0, angry: 0, smile: 0.3, mouth: 0, tear: 0,
  pawR: 0, pawL: 0, hug: 0, ears: 0, tail: 0, lean: 0, chew: 0 });

const mats = new Map<string, THREE.Material>();
const sm = (c: string, r = 0.75) => { const k = c + r; if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({ color: c, roughness: r })); return mats.get(k)!; };
const bm = (c: string) => { const k = "b" + c; if (!mats.has(k)) mats.set(k, new THREE.MeshBasicMaterial({ color: c })); return mats.get(k)!; };
const SPH = new THREE.SphereGeometry(1, 24, 16);
const SPL = new THREE.SphereGeometry(1, 12, 8);
const CONE = new THREE.ConeGeometry(1, 1, 16);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 12);

const Ball: React.FC<{ m: THREE.Material; p?: number[]; s: number | number[]; r?: number[]; lo?: boolean; cast?: boolean }> = ({ m, p = [0, 0, 0], s, r = [0, 0, 0], lo, cast = true }) => (
  <mesh geometry={lo ? SPL : SPH} material={m} position={p as never} rotation={r as never} scale={(typeof s === "number" ? [s, s, s] : s) as never} castShadow={cast} receiveShadow />
);

export const Cat: React.FC<{ look: CatLook; p: CPose }> = ({ look, p }) => {
  const fur = sm(look.fur, 0.85), belly = sm(look.belly, 0.85), stripe = sm(look.stripe ?? look.fur, 0.85);
  const k = look.kitten ? 1.25 : 1;                     // kittens: bigger head
  const sit = clamp(p.sit) * (1 - p.walk), lie = clamp(p.lie);
  const ph = p.phase;
  const bob = p.walk * Math.abs(Math.sin(ph)) * 0.008;
  // body
  const bodyY = lerp(0.12, 0.1, sit) - 0.05 * lie + bob;
  const bodyS: number[] = [lerp(0.075, 0.085, sit), lerp(0.07, 0.1, sit) * (1 - 0.3 * lie), lerp(0.15, 0.09, sit) * (1 + 0.4 * lie)];
  const bodyZ = lerp(0, -0.03, sit);
  const headP: number[] = [0, lerp(0.2, 0.235, sit) - 0.13 * lie + bob, lerp(0.15, 0.04, sit) + 0.07 * lie];
  const tailA = Math.sin(ph * 0.5 + p.tail * 3) * 0.35 + p.tail;
  return (
    <group rotation={[p.lean, 0, 0]}>
      {/* body and stripes */}
      <Ball m={fur} p={[0, bodyY, bodyZ]} s={bodyS} />
      <Ball m={belly} p={[0, bodyY - 0.005, bodyZ + bodyS[2] * 0.55]} s={[bodyS[0] * 0.75, bodyS[1] * 0.85, bodyS[2] * 0.55]} />
      {look.stripe ? [-0.03, 0, 0.03].map((dz, i) => <mesh key={i} geometry={SPL} material={stripe} position={[0, bodyY + bodyS[1] * 0.55, bodyZ + dz - 0.02]} scale={[bodyS[0] * 1.02, 0.012, 0.01]} />) : null}
      {/* hind legs / haunches */}
      {[-1, 1].map((s) => sit > 0.5 && p.walk < 0.5
        ? <Ball key={s} m={fur} p={[s * 0.06, 0.045, -0.03]} s={[0.035, 0.045, 0.06]} />
        : <group key={s} position={[s * 0.045, 0.1, -0.09]} rotation={[Math.sin(ph + (s > 0 ? Math.PI : 0)) * 0.6 * p.walk, 0, 0]}>
          <mesh geometry={CYL} material={fur} position={[0, -0.05, 0]} scale={[0.02, 0.1, 0.02]} castShadow /><Ball m={belly} p={[0, -0.1, 0.01]} s={[0.022, 0.012, 0.028]} lo />
        </group>)}
      {/* front legs (paws can lift) */}
      {[-1, 1].map((s) => {
        const lift = s > 0 ? p.pawR : p.pawL;
        const swing = Math.sin(ph + (s > 0 ? 0 : Math.PI)) * 0.6 * p.walk;
        const base: number[] = [s * 0.035, lerp(0.13, 0.15, sit) + bob - 0.05 * lie, lerp(0.09, 0.045, sit) + 0.05 * lie];
        return <group key={s} position={base as never} rotation={[swing - lift * 1.6 - p.hug * 1.2 - lie * 1.3, 0, s * (p.hug * 0.6)]}>
          <mesh geometry={CYL} material={fur} position={[0, -0.065, 0]} scale={[0.017, 0.13, 0.017]} castShadow />
          <Ball m={belly} p={[0, -0.13, 0.01]} s={[0.021, 0.013, 0.026]} lo />
          {s > 0 && p.handR ? <group position={[0, -0.13, 0.03]}>{p.handR}</group> : null}
        </group>;
      })}
      {/* tail */}
      {Array.from({ length: 9 }, (_, i) => { const u = i / 8; const a = tailA * u;
        const x = Math.sin(a) * 0.12 * u + (sit > 0.5 ? 0.06 * u : 0), y = 0.04 + u * (sit > 0.5 ? 0.05 : 0.16) + Math.sin(u * 3) * 0.03, z = bodyZ - bodyS[2] * 0.9 - u * (sit > 0.5 ? 0.03 : 0.1);
        return <Ball key={i} m={i > 6 && look.stripe ? stripe : fur} p={[x, y, z]} s={0.018 - u * 0.006} lo />; })}
      {look.scarf ? <mesh position={[headP[0], headP[1] - 0.06, headP[2] - 0.005]} rotation={[Math.PI / 2 - 0.2, 0, 0]} castShadow><torusGeometry args={[0.05, 0.012, 8, 20]} /><meshStandardMaterial color={look.scarf} roughness={0.8} /></mesh> : null}
      {/* head */}
      <group position={headP as never} rotation={[p.headPitch, p.headYaw, p.headRoll]} scale={k}>
        <Ball m={fur} s={[0.075, 0.065, 0.068]} />
        {[-1, 1].map((s) => <Ball key={s} m={fur} p={[s * 0.06, -0.025, 0.01]} s={[0.025, 0.025, 0.03]} lo />)}
        {/* ears */}
        {[-1, 1].map((s) => <group key={s} position={[s * 0.045, 0.05, -0.005]} rotation={[-0.15 - p.ears * 0.6, 0, s * (-0.35 - p.ears * 0.9)]}>
          <mesh geometry={CONE} material={fur} position={[0, 0.025, 0]} scale={[0.028, 0.05, 0.016]} castShadow />
          <mesh geometry={CONE} material={sm(look.inner)} position={[0, 0.022, 0.006]} scale={[0.018, 0.035, 0.006]} />
        </group>)}
        {look.stripe ? [-0.025, 0, 0.025].map((dx, i) => <mesh key={i} geometry={SPL} material={stripe} position={[dx, 0.058, 0.02]} rotation={[0.4, 0, 0]} scale={[0.006, 0.006, 0.025]} />) : null}
        {/* muzzle, nose, mouth */}
        <Ball m={belly} p={[-0.017, -0.022, 0.055]} s={[0.022, 0.018, 0.016]} lo />
        <Ball m={belly} p={[0.017, -0.022, 0.055]} s={[0.022, 0.018, 0.016]} lo />
        <Ball m={sm(look.nose, 0.4)} p={[0, -0.01, 0.068]} s={[0.009, 0.006, 0.006]} lo />
        {p.mouth + p.chew * Math.abs(Math.sin(ph * 2)) > 0.05 ? <Ball m={bm("#5a1a24")} p={[0, -0.038, 0.062]} s={[0.012, 0.012 * (p.mouth + p.chew * Math.abs(Math.sin(ph * 2))), 0.006]} lo cast={false} /> : null}
        {/* smile / frown line */}
        <mesh position={[0, -0.036, 0.066]} rotation={[0, 0, Math.PI]} scale={0.014}><torusGeometry args={[1, 0.12, 6, 12, Math.PI]} /><meshBasicMaterial color="#2a1a14" /></mesh>
        {p.smile < 0.1 || p.sad > 0.4 ? null : null}
        {/* whiskers */}
        {[-1, 1].map((s) => [0, 1].map((i) => <mesh key={`${s}${i}`} position={[s * 0.06, -0.02 - i * 0.008, 0.055]} rotation={[0, 0, s * (Math.PI / 2 + (i ? -0.12 : 0.08))]} scale={[0.0012, 0.06, 0.0012]} geometry={CYL} material={bm("#f4f0e8")} />))}
        {/* eyes: big glossy, close by squashing; brows show mood */}
        {[-1, 1].map((s) => <group key={s} position={[s * 0.03, 0.006, 0.055]}>
          <group scale={[1, Math.max(0.1, clamp(p.eyes, 0, 1.2)), 1]}>
            <Ball m={sm("#fbfaf4", 0.25)} s={[0.02, 0.022, 0.012]} cast={false} />
            {p.eyes > 0.25 ? <><Ball m={sm(look.eye, 0.2)} p={[p.lookX * 0.005, p.lookY * 0.005, 0.008]} s={[0.014, 0.017, 0.007]} lo cast={false} />
              <Ball m={bm("#0a0806")} p={[p.lookX * 0.005, p.lookY * 0.005, 0.012]} s={[0.006, 0.012 - 0.004 * p.angry, 0.004]} lo cast={false} />
              <Ball m={bm("#ffffff")} p={[p.lookX * 0.005 + 0.004, p.lookY * 0.005 + 0.006, 0.015]} s={0.003} lo cast={false} /></> : null}
          </group>
          {p.eyes <= 0.25 ? <mesh position={[0, 0.0, 0.013]} rotation={[0, 0, p.smile > 0.3 ? 0 : Math.PI]} scale={0.016}><torusGeometry args={[1, 0.12, 6, 12, Math.PI]} /><meshBasicMaterial color="#1a120c" /></mesh> : null}
          <mesh position={[0, 0.03 + 0.006 * p.sad - 0.004 * p.angry, 0.01]} rotation={[0, 0, s * (0.5 * p.angry - 0.5 * p.sad)]} scale={[0.02, 0.0035, 0.004]} geometry={CYL.clone().rotateZ(Math.PI / 2)} material={bm("#2a1a14")} />
          {p.tear > 0 ? <Ball m={new THREE.MeshStandardMaterial({ color: "#bfe4ff", roughness: 0.05, transparent: true, opacity: 0.85 })} p={[s * 0.006, -0.025 - 0.02 * p.tear, 0.012]} s={[0.005, 0.009 + 0.012 * p.tear, 0.004]} lo cast={false} /> : null}
        </group>)}
        {p.smile > 0.3 ? [-1, 1].map((s) => <Ball key={s} m={bm("#ff9aa8")} p={[s * 0.048, -0.018, 0.048]} s={[0.011, 0.006, 0.003]} lo cast={false} />) : null}
        {look.bow ? <group position={[0.038, 0.06, 0.015]} rotation={[0, 0, -0.4]}>
          {[-1, 1].map((s) => <mesh key={s} position={[s * 0.014, 0, 0]} rotation={[0, 0, s * Math.PI / 2]} scale={[0.012, 0.02, 0.008]} geometry={CONE} material={sm(look.bow!, 0.5)} />)}
          <Ball m={sm(look.bow, 0.5)} s={0.007} lo />
        </group> : null}
      </group>
    </group>
  );
};

// ------------------------------------------------------------------ props
const rotiTex = (() => { let t: THREE.Texture | null = null; return () => {
  if (t) return t;
  const c = document.createElement("canvas"); c.width = 256; c.height = 256; const x = c.getContext("2d")!;
  x.fillStyle = "#e0b070"; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 70; i++) { const a = Math.random() * 6.28, r = Math.random() * 120; x.fillStyle = `rgba(${110 + Math.random() * 40},${60 + Math.random() * 20},20,${0.35 + Math.random() * 0.4})`; x.beginPath(); x.arc(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 3 + Math.random() * 9, 0, 6.3); x.fill(); }
  t = new THREE.CanvasTexture(c); return t; }; })();
/** a roti; part = 1 full, 0.5 half (a half-disc), bite trims the angle further */
export const Roti: React.FC<{ r?: number; part?: number; glow?: number }> = ({ r = 0.09, part = 1, glow = 0 }) => {
  const m = useMemo(() => new THREE.MeshStandardMaterial({ map: rotiTex(), roughness: 0.9, color: "#ffffff" }), []);
  m.emissive = new THREE.Color("#ffb040"); m.emissiveIntensity = glow * 0.5;
  return <mesh material={m} castShadow receiveShadow><cylinderGeometry args={[r, r, 0.008, 32, 1, false, 0, Math.PI * 2 * clamp(part, 0.02, 1)]} /></mesh>;
};
/** a balance (taraazu): beam tilt in radians, two pans each with an optional roti piece */
export const Taraazu: React.FC<{ tilt: number; left: number; right: number }> = ({ tilt, left, right }) => {
  const brass = sm("#c8963a", 0.35);
  return (
    <group>
      <mesh geometry={CYL} material={brass} position={[0, 0.16, 0]} scale={[0.008, 0.32, 0.008]} castShadow />
      <mesh geometry={CYL} material={brass} position={[0, 0.005, 0]} scale={[0.05, 0.01, 0.05]} castShadow />
      <group position={[0, 0.32, 0]} rotation={[0, 0, tilt]}>
        <mesh geometry={CYL} material={brass} rotation={[0, 0, Math.PI / 2]} scale={[0.006, 0.34, 0.006]} castShadow />
        {[-1, 1].map((s) => <group key={s} position={[s * 0.17, 0, 0]} rotation={[0, 0, -tilt]}>
          {[0, 1, 2].map((i) => <mesh key={i} geometry={CYL} material={sm("#8a7a5a")} position={[Math.cos(i * 2.1) * 0.025, -0.07, Math.sin(i * 2.1) * 0.025]} rotation={[Math.sin(i * 2.1) * 0.35, 0, -Math.cos(i * 2.1) * 0.35]} scale={[0.0015, 0.15, 0.0015]} />)}
          <mesh position={[0, -0.14, 0]} castShadow receiveShadow><cylinderGeometry args={[0.065, 0.045, 0.015, 24]} /><meshStandardMaterial color="#c8963a" roughness={0.35} metalness={0.5} /></mesh>
          {(s < 0 ? left : right) > 0 ? <group position={[0, -0.128, 0]}><Roti r={0.05} part={(s < 0 ? left : right) * 0.5} /></group> : null}
        </group>)}
      </group>
    </group>
  );
};
