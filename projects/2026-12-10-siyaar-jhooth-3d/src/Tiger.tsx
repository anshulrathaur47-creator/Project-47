import * as THREE from "three";
import { GEO, M, Seg, basicMat, canvasTex, clamp, furTex, lerp, mat, plainMat, rng } from "./Real";

// A Bengal tiger (adult ~0.95 m at the shoulder at scale 1). Origin on the ground under the body, facing +z.
// Body spheres are turned so their poles lie on z: each painted stripe becomes a ring over the back and flanks.
export type GPose = {
  walk: number; phase: number; run: number; crouch: number; sit: number; lie: number; fall: number;
  headYaw: number; headPitch: number; headRoll: number; mouth: number; eyes: number; brow: number; tear: number;
  tail: number; ears: number; lookX: number;
};
export const gRest = (): GPose => ({ walk: 0, phase: 0, run: 0, crouch: 0, sit: 0, lie: 0, fall: 0, headYaw: 0, headPitch: 0, headRoll: 0,
  mouth: 0, eyes: 1, brow: 0, tear: 0, tail: 0.3, ears: 0, lookX: 0 });

// orange coat with wavy black stripes running across v (rings once the sphere is turned), fading toward the belly (u = 0.25)
const stripeTex = (base: string, dark: string, seed: number) => canvasTex(`tstripe${base}${dark}${seed}`, 512, (x, n) => {
  const r = rng(seed);
  x.fillStyle = base; x.fillRect(0, 0, n, n);
  // soft fur strands
  for (let i = 0; i < 9000; i++) {
    const px = r() * n, py = r() * n, l = 3 + r() * 6;
    x.strokeStyle = r() < 0.5 ? `rgba(60,20,0,${0.06 + r() * 0.12})` : `rgba(255,220,170,${0.05 + r() * 0.12})`;
    x.lineWidth = 0.9; x.beginPath(); x.moveTo(px, py); x.lineTo(px + (r() - 0.5) * 2, py + l); x.stroke();
  }
  x.fillStyle = dark;
  const rows = 15;
  for (let k = 0; k < rows; k++) {
    const v0 = (0.1 + (k / (rows - 1)) * 0.82) * n + (r() - 0.5) * 10;
    for (const side of [-1, 1]) {
      const len = 0.28 + r() * 0.12, w = 5 + r() * 5, ph = r() * 6;
      const pts: [number, number][] = [], bot: [number, number][] = [];
      const steps = 24;
      for (let j = 0; j <= steps; j++) {
        const f = j / steps, u = (0.75 + side * f * len) * n;
        const y = v0 + Math.sin(f * 7 + ph) * 6 + f * side * 8;
        const hw = w * Math.sin(Math.PI * Math.min(1, f * 1.15 + 0.12)) * (1 - f * 0.55);
        pts.push([u, y - hw]); bot.push([u, y + hw]);
      }
      for (const off of [0, n, -n]) {
        x.beginPath(); pts.forEach(([a, b], j) => (j ? x.lineTo(a + off, b) : x.moveTo(a + off, b))); [...bot].reverse().forEach(([a, b]) => x.lineTo(a + off, b)); x.closePath(); x.fill();
      }
    }
  }
}, [1, 1]);
const headTex = (base: string, dark: string) => canvasTex(`thead${base}${dark}`, 512, (x, n) => {
  const r = rng(5);
  x.fillStyle = base; x.fillRect(0, 0, n, n);
  for (let i = 0; i < 7000; i++) { const px = r() * n, py = r() * n, l = 2 + r() * 5; x.strokeStyle = r() < 0.5 ? `rgba(60,20,0,${0.06 + r() * 0.1})` : `rgba(255,220,170,${0.05 + r() * 0.1})`; x.lineWidth = 0.8; x.beginPath(); x.moveTo(px, py); x.lineTo(px, py + l); x.stroke(); }
  x.strokeStyle = dark; x.lineCap = "round";
  // forehead: short arched bars stacked above the eyes
  [[0.13, 0.03, 5], [0.175, 0.045, 5], [0.22, 0.055, 5.5], [0.265, 0.05, 4.5], [0.305, 0.035, 4]].forEach(([v, hl, w], i) => {
    for (const side of [-1, 1]) { x.lineWidth = w; x.beginPath(); const u0 = 0.25 + side * 0.012, u1 = 0.25 + side * (0.012 + hl);
      x.moveTo(u0 * n, v * n + (i % 2) * 3); x.quadraticCurveTo(((u0 + u1) / 2) * n, (v - 0.012) * n, u1 * n, (v + 0.01) * n); x.stroke(); }
  });
  x.lineWidth = 4; x.beginPath(); x.moveTo(0.25 * n, 0.1 * n); x.lineTo(0.25 * n, 0.2 * n); x.stroke();
  // temples and cheeks: curved vertical strokes
  for (const side of [-1, 1]) for (let k = 0; k < 4; k++) {
    const u = 0.25 + side * (0.11 + k * 0.03), v0 = 0.26 + k * 0.03; x.lineWidth = 5 - k * 0.6; x.beginPath();
    x.moveTo(u * n, v0 * n); x.quadraticCurveTo((u + side * 0.02) * n, (v0 + 0.1) * n, (u + side * 0.005) * n, (v0 + 0.2) * n); x.stroke();
  }
}, [1, 1]);
const headMat = (base: string, dark: string) => mat(`thmat${base}${dark}`, () => new THREE.MeshStandardMaterial({ color: "#ffffff", map: headTex(base, dark), bumpMap: furTex(base), bumpScale: 0.45, roughness: 1 }));
const tigerMat = (base: string, dark: string, seed = 7) => mat(`tiger${base}${dark}${seed}`, () => {
  const t = stripeTex(base, dark, seed);
  return new THREE.MeshStandardMaterial({ color: "#ffffff", map: t, bumpMap: furTex(base), bumpScale: 0.5, roughness: 1 });
});
const furPlain = (c: string) => mat("tfur" + c, () => new THREE.MeshStandardMaterial({ color: "#ffffff", map: furTex(c), bumpMap: furTex(c), bumpScale: 0.5, roughness: 1 }));
const tearMat = () => mat("ttear", () => new THREE.MeshStandardMaterial({ color: "#d8eeff", roughness: 0.02, metalness: 0.15, transparent: true, opacity: 0.8 }));
const ghostMat = (c: string, o: number) => mat(`tghost${c}${o.toFixed(2)}`, () => new THREE.MeshStandardMaterial({ color: c, emissive: "#ffb048", emissiveIntensity: 0.85, roughness: 0.6, transparent: o < 0.99, opacity: Math.min(1, o * 1.6) }));

export type TigerLook = { base: string; dark: string; white: string; eye: string; seed?: number; scar?: boolean };
// Tabaqui reel: an older Sher Khan with three claw scars over his right eye, and his younger self for the flashback
export const SHERKHAN_OLD: TigerLook = { base: "#c25a16", dark: "#100806", white: "#e8decc", eye: "#f4c234", seed: 31, scar: true };
export const SHERKHAN_YOUNG: TigerLook = { base: "#e07624", dark: "#160c06", white: "#f6f0e4", eye: "#f2b828", seed: 31 };
export const SHERKHAN: TigerLook = { base: "#d4681a", dark: "#140c08", white: "#f2ece0", eye: "#f0b020", seed: 11 };
export const MOTHER: TigerLook = { base: "#c98034", dark: "#2a1810", white: "#f4eee4", eye: "#e8c040", seed: 23 };

export const Tiger: React.FC<{ p: GPose; look?: TigerLook; cub?: boolean; ghost?: number }> = ({ p, look = SHERKHAN, cub = false, ghost = 0 }) => {
  const body = ghost > 0 ? ghostMat("#ffd8a0", ghost * 0.5) : tigerMat(look.base, look.dark, look.seed ?? 7);
  const fur = ghost > 0 ? ghostMat("#ffd8a0", ghost * 0.5) : furPlain(look.base);
  const face = ghost > 0 ? fur : headMat(look.base, look.dark);
  const white = ghost > 0 ? ghostMat("#fff4e0", ghost * 0.55) : furPlain(look.white);
  const black = ghost > 0 ? ghostMat("#ffe8c0", ghost * 0.3) : plainMat(look.dark, 0.9);
  const ph = p.phase;
  const hs = cub ? 1.32 : 1;                      // cubs: big head, big eyes
  const low = Math.max(p.lie, p.fall);
  const bob = p.walk * 0.015 * Math.abs(Math.sin(ph)) + p.run * 0.05 * Math.sin(ph * 2);
  const bodyY = lerp(lerp(0.8 - p.crouch * 0.22 + bob, 0.34, low), 0.5, p.sit * (1 - low));
  const pitch = -p.sit * 0.55 * (1 - low);       // sitting: chest up, rump down
  const amp = 0.38 * p.walk + 0.8 * p.run;
  const legs: [number, boolean, number][] = [[-1, true, 0], [1, true, Math.PI], [-1, false, Math.PI], [1, false, 0]];
  const lid = lerp(1.62, -0.25, clamp(p.eyes));
  return (
    <group rotation={[0, 0, p.fall * 1.45]} position={[p.fall * 0.25, 0, 0]}>
      <group position={[0, bodyY, 0]} rotation={[pitch, 0, 0]}>
        {legs.map(([sx, front, off], k) => {
          const o = p.run > 0.5 ? (front ? (sx < 0 ? 0 : 0.5) : (sx < 0 ? Math.PI : Math.PI + 0.5)) : off;
          const a = Math.sin(ph + o) * amp * (1 - low);
          const lift = Math.max(0, Math.sin(ph + o + Math.PI / 2)) * (0.55 * p.walk + 1.0 * p.run) * (1 - low);
          // standing / crouching
          let up = front ? a - p.crouch * 0.5 : -0.3 + a - p.crouch * 0.6;
          let lo = front ? p.crouch * 0.95 + lift * 0.9 : 0.55 + p.crouch * 0.95 + lift * 0.5;
          // sitting: hind legs fold flat, front legs straight and a little back
          up = lerp(up, front ? 0.55 : 1.45, p.sit * (1 - low)); lo = lerp(lo, front ? -0.05 : -2.7, p.sit * (1 - low));
          // lying (sphinx): front legs forward along the ground, hind tucked
          up = lerp(up, front ? -1.45 : 1.35, p.lie); lo = lerp(lo, front ? 0.1 : -2.6, p.lie);
          // fallen on the side: legs loose
          up = lerp(up, front ? -0.5 : 0.4, p.fall); lo = lerp(lo, 0.3, p.fall);
          return (
            <group key={k} position={[sx * (front ? 0.15 : 0.16), front ? -0.04 : -0.02, front ? 0.46 : -0.46]} rotation={[up, 0, 0]}>
              <Seg len={0.38} r0={front ? 0.11 : 0.13} r1={0.075} m={body} />
              <group position={[0, -0.38, 0]} rotation={[lo, 0, 0]}>
                <Seg len={0.36} r0={0.07} r1={0.06} m={body} />
                <M g={GEO.sphere} m={fur} p={[0, -0.37, 0.04]} s={[0.085, 0.055, 0.11]} />
              </group>
            </group>
          );
        })}
        {/* torso, shoulders, haunches: poles on z so the stripes ring the body */}
        <M g={GEO.sphere} m={body} r={[Math.PI / 2, 0, 0]} s={[0.27, 0.72, 0.3]} />
        <M g={GEO.sphere} m={body} p={[0, 0.03, 0.42]} r={[Math.PI / 2, 0, 0]} s={[0.27, 0.3, 0.33]} />
        <M g={GEO.sphere} m={body} p={[0, 0.03, -0.44]} r={[Math.PI / 2, 0, 0]} s={[0.27, 0.3, 0.32]} />
        <M g={GEO.sphere} m={white} p={[0, -0.13, 0.06]} s={[0.2, 0.16, 0.6]} />
        <M g={GEO.sphere} m={white} p={[0, -0.16, 0.57]} s={[0.12, 0.11, 0.07]} />
        {/* tail: orange and black rings, dark tip, curls up at the end */}
        <group position={[0, 0.1, -0.72]}>
          {Array.from({ length: 24 }, (_, k) => {
            const f = k / 23, droop = lerp(0.95, 0.25, p.tail) * (1 - low * 0.6);
            const sway = Math.sin(ph * 0.8 + k * 0.23 + (p.walk + p.run) * ph) * 0.008 * k;
            const y = -Math.sin(droop) * 0.04 * k + Math.max(0, f - 0.7) * 0.35 * p.tail;
            return <M key={k} g={GEO.sphereLo} m={k > 20 || k % 4 === 3 ? black : fur} p={[sway, y, -0.02 - Math.cos(droop) * 0.04 * k]} s={0.048 - f * 0.016} />;
          })}
        </group>
        {/* head */}
        <group position={[0, 0.3 - p.crouch * 0.08, 0.8 + p.crouch * 0.03]} rotation={[p.headPitch + p.crouch * 0.25 - pitch * 0.8, p.headYaw, p.headRoll]} scale={hs * 1.15}>
          <M g={GEO.sphere} m={face} s={[0.19, 0.17, 0.18]} />
          {/* white cheek ruffs and muzzle */}
          {[-1, 1].map((s) => <M key={"ck" + s} g={GEO.sphere} m={white} p={[s * 0.13, -0.07, 0.05]} r={[0, 0, s * 0.45]} s={[0.08, 0.065, 0.075]} />)}
          <M g={GEO.sphere} m={fur} p={[0, 0.0, 0.13]} s={[0.075, 0.07, 0.12]} />
          {[-1, 1].map((s) => <M key={"mz" + s} g={GEO.sphere} m={white} p={[s * 0.036, -0.055, 0.19]} s={[0.045, 0.038, 0.05]} />)}
          <M g={GEO.sphere} m={plainMat(ghost > 0 ? "#ffe0c0" : "#8a4a42", 0.4)} p={[0, -0.018, 0.238]} s={[0.026, 0.018, 0.016]} />
          {/* whiskers */}
          {ghost > 0 ? null : [-1, 1].map((s) => [0, 1, 2].map((j) => <mesh key={`wk${s}${j}`} position={[s * 0.13, -0.065 - j * 0.012, 0.2]} rotation={[0, 0, s * (Math.PI / 2 + (j - 1) * 0.14)]} material={plainMat("#f4f0e8", 0.5)}><cylinderGeometry args={[0.0018, 0.0012, 0.17, 3]} /></mesh>))}
          {/* jaw: opens for the roar */}
          <group position={[0, -0.1, 0.09]} rotation={[p.mouth * 0.55, 0, 0]}>
            <M g={GEO.sphere} m={white} p={[0, -0.01, 0.09]} s={[0.065, 0.035, 0.08]} />
            {p.mouth > 0.15 ? <M g={GEO.sphere} m={plainMat("#c86a6a", 0.6)} p={[0, 0.02, 0.09]} s={[0.05, 0.012, 0.07]} shadow={false} /> : null}
            {p.mouth > 0.25 ? [-1, 1].map((s) => <M key={"lt" + s} g={GEO.cone} m={plainMat("#f4eee0", 0.3)} p={[s * 0.035, 0.03, 0.15]} s={[0.008, 0.03, 0.008]} shadow={false} />) : null}
          </group>
          {p.mouth > 0.15 ? (
            <>
              <M g={GEO.sphereLo} m={basicMat("#3a0a0a")} p={[0, -0.1 - p.mouth * 0.02, 0.15]} s={[0.05, 0.01 + 0.035 * p.mouth, 0.07]} shadow={false} />
              {[-1, 1].map((s) => <M key={"fg" + s} g={GEO.cone} m={plainMat("#f6f0e2", 0.3)} p={[s * 0.035, -0.105, 0.21]} r={[Math.PI, 0, 0]} s={[0.009, 0.045 * Math.min(1, p.mouth * 2), 0.009]} shadow={false} />)}
            </>
          ) : null}
          {/* eyes: amber, round pupils, white brow patch, dark brow line for anger / sadness */}
          {[-1, 1].map((s) => (
            <group key={"e" + s} position={[s * 0.068, 0.048, 0.158]} rotation={[0, s * 0.22, 0]}>
              <M g={GEO.sphereLo} m={ghost > 0 ? ghostMat("#fff0c0", ghost * 0.7) : plainMat(look.eye, 0.15)} s={0.033} shadow={false} />
              <M g={GEO.sphereLo} m={basicMat("#080402")} p={[p.lookX * 0.01, 0, 0.027]} s={[0.015, 0.016, 0.008]} shadow={false} />
              <M g={GEO.sphereLo} m={basicMat("#ffffff")} p={[-0.008, 0.01, 0.032]} s={0.0045} shadow={false} />
              <M g={GEO.lidTop} m={fur} r={[lid, 0, 0]} s={0.036} shadow={false} />
              <M g={GEO.sphere} m={white} p={[s * 0.012, 0.046, -0.008]} s={[0.022, 0.01, 0.018]} shadow={false} />
              <M g={GEO.box} m={black} p={[s * 0.002, 0.037 - Math.abs(p.brow) * 0.004, 0.018]} r={[0, 0, s * (p.brow > 0 ? 0.45 * p.brow : 0.5 * p.brow)]} s={[0.042, 0.0055, 0.008]} shadow={false} />
              {look.scar && s < 0 && !ghost ? [-0.014, 0, 0.014].map((dx, j) => <M key={"sc" + j} g={GEO.box} m={plainMat("#c08070", 0.7)} p={[dx, 0.01 + j * 0.003, 0.022]} r={[0, 0, -0.25]} s={[0.0032, 0.088 - j * 0.01, 0.004]} shadow={false} />) : null}
              {p.tear > 0.02 ? <mesh material={tearMat()} position={[s * 0.004, -0.03 - p.tear * 0.07, 0.022]} scale={[0.008, 0.012 + 0.03 * p.tear, 0.008]}><sphereGeometry args={[1, 8, 6]} /></mesh> : null}
            </group>
          ))}
          {/* round ears: dark backs with a white spot */}
          {[-1, 1].map((s) => (
            <group key={"ear" + s} position={[s * 0.13, 0.14, -0.04]} rotation={[-0.2 - p.ears * 0.9, s * 0.2, s * -0.35 - s * p.ears * 0.5]}>
              <M g={GEO.sphere} m={fur} s={[0.065, 0.065, 0.025]} />
              <M g={GEO.sphere} m={white} p={[0, -0.005, 0.012]} s={[0.04, 0.04, 0.015]} shadow={false} />
              <M g={GEO.sphere} m={black} p={[0, 0, -0.014]} s={[0.058, 0.058, 0.012]} shadow={false} />
              <M g={GEO.sphere} m={white} p={[0, 0.005, -0.024]} s={[0.022, 0.022, 0.006]} shadow={false} />
            </group>
          ))}
        </group>
      </group>
    </group>
  );
};

// a hunting rifle: stock at the grip (origin), barrel along +y. RifleHeld goes in HPose.handR (barrel forward).
export const Rifle: React.FC<{ flash?: number }> = ({ flash = 0 }) => (
  <group>
    <mesh material={plainMat("#5a3418", 0.6)} position={[0, -0.12, 0]} scale={[0.04, 0.3, 0.06]}><boxGeometry args={[1, 1, 1]} /></mesh>
    <mesh material={plainMat("#5a3418", 0.6)} position={[0, 0.2, 0.0]} scale={[0.035, 0.36, 0.045]}><boxGeometry args={[1, 1, 1]} /></mesh>
    <mesh material={plainMat("#2a2c30", 0.35, 0.8)} position={[0, 0.42, 0.012]}><cylinderGeometry args={[0.011, 0.013, 0.78, 8]} /></mesh>
    <mesh material={plainMat("#2a2c30", 0.35, 0.8)} position={[0, 0.06, 0.02]}><boxGeometry args={[0.03, 0.12, 0.04]} /></mesh>
    {flash > 0 ? (
      <group position={[0, 0.85, 0.012]}>
        <mesh scale={[0.06 * flash, 0.16 * flash, 0.06 * flash]} position={[0, 0.08 * flash, 0]}><coneGeometry args={[1, 1, 10]} /><meshBasicMaterial color="#ffe070" transparent opacity={0.9} /></mesh>
        <mesh scale={0.12 * flash}><sphereGeometry args={[1, 10, 8]} /><meshBasicMaterial color="#fff0b0" transparent opacity={0.6} depthWrite={false} /></mesh>
        <pointLight intensity={6 * flash} distance={6} color="#ffd070" />
      </group>
    ) : null}
  </group>
);
export const RifleHeld: React.FC<{ flash?: number }> = ({ flash }) => <group rotation={[Math.PI, 0, 0]} position={[0, -0.03, 0.02]}><Rifle flash={flash} /></group>;
