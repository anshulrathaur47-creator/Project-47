import * as THREE from "three";
import { GEO, M, basicMat, canvasTex, clamp, clothMat, furMat, lerp, mat, plainMat } from "./Real";

// Our own cartoon designs for the "Khargosh aur Kachhua" twist reel (2026-12-11): a sandy rabbit with an
// orange scarf, a green tortoise with a yellow headband, and his old mother (shawl + spectacles).
const PI = Math.PI;
const dark = () => basicMat("#120c08");
const white = () => basicMat("#ffffff");

// ------------------------------------------------------------------ a shared cartoon eye (white, iris, lid, brow)
const Eye: React.FC<{ s: number; at: [number, number, number]; r: number; open: number; lid: THREE.Material; brow: number; lookX: number; iris: string; browC: string; browY?: number }> = ({ s, at, r, open, lid, brow, lookX, iris, browC, browY = 1.9 }) => {
  const rot = lerp(1.62, -0.35, clamp(open));
  return (
    <group position={at}>
      <M g={GEO.sphere} m={plainMat("#fbf8f2", 0.35)} s={[r, r, r * 0.8]} shadow={false} />
      <M g={GEO.sphereLo} m={plainMat(iris, 0.3)} p={[lookX * r * 0.35, 0, r * 0.62]} s={[r * 0.62, r * 0.66, r * 0.3]} shadow={false} />
      <M g={GEO.sphereLo} m={dark()} p={[lookX * r * 0.38, 0, r * 0.8]} s={[r * 0.34, r * 0.38, r * 0.16]} shadow={false} />
      <M g={GEO.sphereLo} m={white()} p={[lookX * r * 0.35 - r * 0.2, r * 0.25, r * 0.92]} s={r * 0.14} shadow={false} />
      <M g={GEO.lidTop} m={lid} r={[rot, 0, 0]} s={[r * 1.08, r * 1.08, r * 0.9]} shadow={false} />
      <M g={GEO.box} m={plainMat(browC, 0.9)} p={[0, r * browY, r * 0.5]} r={[0, 0, -s * brow * 0.45]} s={[r * 1.3, r * 0.24, r * 0.2]} shadow={false} />
    </group>
  );
};
const Tear: React.FC<{ at: [number, number, number]; o: number; t: number; k?: number }> = ({ at, o, t, k = 0 }) => o <= 0.02 ? null : (
  <group>{[0, 0.5].map((d) => { const a = (t * 0.7 + d + k) % 1; return <mesh key={d} position={[at[0], at[1] - a * 0.09, at[2]]} scale={[0.008, 0.012, 0.008]}><sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color="#9ad8ff" emissive="#4aa8ff" emissiveIntensity={0.6} transparent opacity={o * (1 - a * 0.6)} roughness={0.1} /></mesh>; })}</group>
);

// ------------------------------------------------------------------ rabbit, ~0.62 m sitting upright. Origin on the ground between the feet, facing +z.
export type RPose = { lean: number; run: number; phase: number; hop: number; lie: number; headYaw: number; headPitch: number; headRoll: number; eyes: number; eyeL?: number;
  brow: number; smile: number; mouth: number; tear: number; ears: number; whisk: number; armL: [number, number]; armR: [number, number]; lookX: number; t: number; cross?: number };
export const rRest = (t = 0): RPose => ({ lean: 0.12, run: 0, phase: 0, hop: 0, lie: 0, headYaw: 0, headPitch: 0, headRoll: 0, eyes: 1, brow: 0, smile: 0.3, mouth: 0, tear: 0, ears: 1, whisk: 0, armL: [-0.3, -0.12], armR: [-0.3, 0.12], lookX: 0, t });
export const RFUR = "#c9ad8c", RBELLY = "#f6eee2", RSCARF = "#ff7a1a";
export const Rabbit: React.FC<{ p: RPose; bib?: boolean }> = ({ p, bib = true }) => {
  const fur = furMat(RFUR), belly = furMat(RBELLY), pink = plainMat("#f2a0a8", 0.6), scarf = clothMat(RSCARF);
  const sw = Math.sin(p.phase);
  const hop = p.hop + p.run * 0.07 * Math.abs(sw);
  const lean = p.lean + p.run * 0.75;
  return (
    <group position={[0, 0.15 * p.lie, -0.1 * p.lie]} rotation={[-PI / 2 * p.lie, 0, 0]}>
      {/* hind legs stay on the ground */}
      {[-1, 1].map((s) => {
        const sz = p.run * 0.13 * Math.sin(p.phase + (s > 0 ? 0.3 : 0)), lift = p.run * 0.06 * Math.max(0, Math.cos(p.phase));
        const cr = (p.cross ?? 0) * p.lie;
        return <group key={s}>
          <M g={GEO.sphere} m={fur} p={[s * 0.1, 0.1 + hop, -0.02 + sz * 0.5]} s={[0.065, 0.09, 0.11]} />
          <M g={GEO.sphere} m={fur} p={[s * (0.09 - (s > 0 ? cr * 0.12 : 0)), 0.03 + hop + lift + (s > 0 ? cr * 0.1 : 0), 0.08 + sz]} r={[s > 0 ? -cr * 0.4 : 0, 0, 0]} s={[0.048, 0.03, 0.115]} />
          <M g={GEO.sphereLo} m={pink} p={[s * (0.09 - (s > 0 ? cr * 0.12 : 0)), 0.012 + hop + lift + (s > 0 ? cr * 0.1 : 0), 0.15 + sz]} s={[0.02, 0.008, 0.025]} shadow={false} />
        </group>;
      })}
      <group position={[0, 0.15 + hop, 0]} rotation={[lean, 0, 0]}>
        <M g={GEO.sphere} m={fur} p={[0, 0.15, 0]} s={[0.15, 0.19, 0.14]} />
        <M g={GEO.sphere} m={belly} p={[0, 0.13, 0.072]} s={[0.11, 0.15, 0.085]} />
        <M g={GEO.sphere} m={belly} p={[0, 0.06, -0.135]} s={0.055} />
        {bib ? <mesh position={[0, 0.115, 0.158]} rotation={[-0.15, 0, 0]}><planeGeometry args={[0.085, 0.07]} /><meshStandardMaterial map={bibTex("7")} roughness={0.8} /></mesh> : null}
        {/* scarf */}
        <mesh position={[0, 0.315, 0.01]} rotation={[PI / 2 - 0.15, 0, 0]} material={scarf}><torusGeometry args={[0.088, 0.026, 10, 24]} /></mesh>
        <mesh position={[0.05, 0.27, 0.1]} rotation={[0.3, 0, 0.5 + 0.15 * Math.sin(p.t * 6) * (0.3 + p.run)]} material={scarf}><boxGeometry args={[0.04, 0.1, 0.015]} /></mesh>
        {/* front paws */}
        {[-1, 1].map((s) => { const a = s < 0 ? p.armL : p.armR; const sx = p.run * 0.9 * Math.sin(p.phase + (s < 0 ? 0 : 0.4));
          return <group key={s} position={[s * 0.1, 0.25, 0.07]} rotation={[a[0] + sx, 0, a[1]]}>
            <M g={GEO.sphere} m={fur} p={[0, -0.06, 0]} s={[0.03, 0.07, 0.032]} />
            <M g={GEO.sphere} m={belly} p={[0, -0.125, 0.008]} s={0.033} />
          </group>; })}
        {/* head */}
        <group position={[0, 0.36, 0.02]} rotation={[-lean * 0.85 + p.headPitch, p.headYaw, p.headRoll]}>
          <M g={GEO.sphere} m={fur} s={[0.125, 0.112, 0.118]} />
          {[-1, 1].map((s) => <M key={"c" + s} g={GEO.sphere} m={belly} p={[s * 0.036, -0.04, 0.083]} s={[0.046, 0.04, 0.04]} />)}
          <M g={GEO.sphereLo} m={pink} p={[0, -0.012, 0.118]} s={[0.019, 0.014, 0.012]} shadow={false} />
          <M g={GEO.box} m={white()} p={[0, -0.072, 0.108]} s={[0.022, 0.024 * (1 - 0.3 * p.mouth), 0.006]} shadow={false} />
          {p.mouth > 0.05 ? <M g={GEO.sphereLo} m={plainMat("#5a1a1a", 0.6)} p={[0, -0.075 - 0.01 * p.mouth, 0.1]} s={[0.026, 0.006 + 0.022 * p.mouth, 0.012]} shadow={false} /> : null}
          <mesh position={[0, -0.056, 0.112]} rotation={[0, 0, p.smile >= 0 ? PI : 0]} scale={[0.026, 0.012 * Math.abs(p.smile) + 0.003, 0.01]} geometry={GEO.arc} material={dark()} />
          {[-1, 1].map((s) => <Eye key={"e" + s} s={s} at={[s * 0.05, 0.026, 0.088]} r={0.033} open={s < 0 && p.eyeL !== undefined ? p.eyeL : p.eyes} lid={fur} brow={p.brow} lookX={p.lookX} iris="#5a3a1e" browC="#6a4a2a" />)}
          {[-1, 1].map((s) => <Tear key={"t" + s} at={[s * 0.06, -0.01, 0.105]} o={p.tear} t={p.t} k={s * 0.25} />)}
          {/* whiskers */}
          {[-1, 1].map((s) => [0.18, 0, -0.18].map((a, k) => { const tr = p.whisk * 0.16 * Math.sin(p.t * 47 + k * 2 + s); const ang = s * (PI / 2) + (a + tr) * -s;
            return <mesh key={"w" + s + k} position={[s * 0.085, -0.03 + a * 0.06, 0.105]} rotation={[0, 0.25 * -s, ang]} material={plainMat("#3a2a1a", 0.5)}><cylinderGeometry args={[0.0014, 0.0014, 0.1, 4]} /></mesh>; }))}
          {/* ears */}
          {[-1, 1].map((s) => { const e = clamp(p.ears); const tw = p.whisk * 0.05 * Math.sin(p.t * 31 + s);
            return <group key={"ear" + s} position={[s * 0.045, 0.085, -0.015]} rotation={[lerp(-2.0, -0.18, e) + tw, 0, -s * lerp(0.55, 0.14, e)]}>
              <M g={GEO.sphere} m={fur} p={[0, 0.125, 0]} s={[0.036, 0.135, 0.019]} />
              <M g={GEO.sphere} m={pink} p={[0, 0.125, 0.011]} s={[0.022, 0.105, 0.01]} shadow={false} />
            </group>; })}
        </group>
      </group>
    </group>
  );
};

// ------------------------------------------------------------------ tortoise, shell ~0.72 m long. Origin on the ground, facing +z.
export type KPose2 = { walk: number; phase: number; neck: number; headYaw: number; headPitch: number; eyes: number; brow: number; smile: number; mouth: number; tear: number;
  sweat: number; tremble: number; armR: number; cough: number; lookX: number; t: number; lie?: number };
export const tRest = (t = 0): KPose2 => ({ walk: 0, phase: 0, neck: 0.5, headYaw: 0, headPitch: 0, eyes: 1, brow: 0, smile: 0.3, mouth: 0, tear: 0, sweat: 0, tremble: 0, armR: 0, cough: 0, lookX: 0, t });
export type KLook = { shell: string; skin: string; band?: string; shawl?: string; glasses?: boolean; old?: boolean; bib?: string };
export const KACHHUA: KLook = { shell: "#5f7a34", skin: "#8db04e", band: "#ffd21a", bib: "1" };
export const MAA: KLook = { shell: "#7a6c4c", skin: "#a8b07e", shawl: "#8a2a3e", glasses: true, old: true };
const shellTex = (c: string) => canvasTex("kshell" + c, 512, (x, n) => {
  x.fillStyle = c; x.fillRect(0, 0, n, n);
  const R = n / 7;
  for (let row = -1; row < 9; row++) for (let col = -1; col < 9; col++) {
    const cx = col * R * 1.5, cy = row * R * 1.732 + (col % 2 ? R * 0.866 : 0);
    x.beginPath(); for (let k = 0; k < 6; k++) { const a = (k * PI) / 3; x.lineTo(cx + Math.cos(a) * R * 0.92, cy + Math.sin(a) * R * 0.92); } x.closePath();
    const g = x.createRadialGradient(cx, cy, 2, cx, cy, R); g.addColorStop(0, "rgba(255,240,170,0.38)"); g.addColorStop(1, "rgba(0,0,0,0.12)"); x.fillStyle = g; x.fill();
    x.lineWidth = 7; x.strokeStyle = "rgba(40,30,12,0.75)"; x.stroke();
  }
});
export const Tortoise: React.FC<{ p: KPose2; look: KLook }> = ({ p, look }) => {
  const shell = mat("kshellM" + look.shell, () => { const t = shellTex(look.shell); return new THREE.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: 0.6, roughness: 0.55, color: "#ffffff" }); });
  const skin = plainMat(look.skin, 0.75), belly = plainMat("#e8d8a0", 0.85);
  const bob = p.walk * 0.012 * Math.abs(Math.sin(p.phase));
  const cough = p.cough;
  const nk = clamp(p.neck - cough * 0.25);
  const L = 0.1 + 0.1 * nk, na = 1.05 - 0.25 * nk;
  return (
    <group position={[0, bob, 0]}>
      <mesh material={shell} position={[0, 0.15, 0]} scale={[0.31, 0.28, 0.37]} castShadow><sphereGeometry args={[1, 32, 16, 0, PI * 2, 0, PI / 2]} /></mesh>
      <M g={GEO.sphere} m={plainMat("#3e4e22", 0.7)} p={[0, 0.15, 0]} s={[0.325, 0.035, 0.385]} />
      <M g={GEO.sphere} m={belly} p={[0, 0.12, 0]} s={[0.29, 0.05, 0.34]} />
      {look.bib ? <mesh position={[0.3, 0.24, 0.02]} rotation={[0, PI / 2, -0.35]}><planeGeometry args={[0.1, 0.08]} /><meshStandardMaterial map={bibTex(look.bib)} roughness={0.8} /></mesh> : null}
      {look.shawl ? <group>
        <mesh material={clothMat(look.shawl)} position={[0, 0.16, -0.02]} scale={[0.335, 0.3, 0.33]}><sphereGeometry args={[1, 28, 12, 0, PI * 2, 0, PI * 0.42]} /></mesh>
        <mesh position={[0, 0.16, -0.02]} scale={[0.338, 0.3, 0.333]}><sphereGeometry args={[1, 28, 2, 0, PI * 2, PI * 0.4, PI * 0.03]} /><meshStandardMaterial color="#e8b84a" roughness={0.6} /></mesh>
      </group> : null}
      {/* legs */}
      {[[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([s, f], k) => {
        const sw = p.walk * 0.55 * Math.sin(p.phase + (f > 0 ? 0 : PI) + (s > 0 ? PI : 0));
        const tr = p.tremble * 0.12 * Math.sin(p.t * 38 + k * 1.7);
        const lift = s < 0 && f > 0 ? -1.25 * p.armR : 0;
        return <group key={k} position={[s * 0.22, 0.14, f * 0.21]} rotation={[sw + tr + lift, 0, s * (0.25 + tr * 0.5)]}>
          <M g={GEO.sphere} m={skin} p={[0, -0.05, 0]} s={[0.058, 0.08, 0.06]} />
          <M g={GEO.sphere} m={skin} p={[0, -0.11, 0.025]} s={[0.066, 0.035, 0.08]} />
          {[-1, 0, 1].map((c) => <M key={c} g={GEO.sphereLo} m={plainMat("#f0e6c8", 0.5)} p={[c * 0.03, -0.115, 0.098]} s={0.012} shadow={false} />)}
        </group>;
      })}
      <mesh position={[0, 0.12, -0.37]} rotation={[-PI / 2 - 0.3, 0, 0]} material={skin}><coneGeometry args={[0.035, 0.09, 10]} /></mesh>
      {/* neck + head */}
      <group position={[0, 0.17 - cough * 0.02, 0.3]} rotation={[na, 0, 0]}>
        <mesh position={[0, L / 2, 0]} material={skin}><cylinderGeometry args={[0.048, 0.056, L + 0.04, 14]} /></mesh>
        {look.shawl ? <mesh position={[0, 0.0, 0]} rotation={[0, 0, 0]} material={clothMat(look.shawl)}><torusGeometry args={[0.06, 0.03, 8, 18]} /></mesh> : null}
        <group position={[0, L + 0.04, 0.0]} rotation={[-na + p.headPitch + cough * 0.35, p.headYaw, 0]}>
          <M g={GEO.sphere} m={skin} p={[0, 0.02, 0.02]} s={[0.11, 0.1, 0.12]} />
          <M g={GEO.sphere} m={skin} p={[0, -0.01, 0.09]} s={[0.08, 0.06, 0.06]} />
          {[-1, 1].map((s) => <M key={"n" + s} g={GEO.sphereLo} m={dark()} p={[s * 0.016, 0.0, 0.147]} s={0.006} shadow={false} />)}
          {p.mouth > 0.05 ? <M g={GEO.sphereLo} m={plainMat("#4a1a14", 0.6)} p={[0, -0.04, 0.128]} s={[0.035, 0.006 + 0.02 * p.mouth, 0.012]} shadow={false} /> : null}
          <mesh position={[0, -0.03, 0.14]} rotation={[0.3, 0, p.smile >= 0 ? PI : 0]} scale={[0.034, 0.012 * Math.abs(p.smile) + 0.003, 0.01]} geometry={GEO.arc} material={dark()} />
          {[-1, 1].map((s) => <M key={"b" + s} g={GEO.sphereLo} m={basicMat("#ff8a8a")} p={[s * 0.062, -0.02, 0.105]} s={[0.018, 0.01, 0.006]} shadow={false} />)}
          {[-1, 1].map((s) => <Eye key={"e" + s} s={s} at={[s * 0.048, 0.05, 0.1]} r={0.032} open={p.eyes * (look.old ? 0.75 : 1)} lid={skin} brow={p.brow} lookX={p.lookX} iris="#2a1a10" browC={look.old ? "#f0ece0" : "#3a4a1a"} />)}
          {[-1, 1].map((s) => <Tear key={"t" + s} at={[s * 0.058, 0.02, 0.122]} o={p.tear} t={p.t} k={s * 0.3} />)}
          {look.glasses ? <group position={[0, 0.05, 0.13]}>
            {[-1, 1].map((s) => <mesh key={s} position={[s * 0.048, 0, 0]}><torusGeometry args={[0.036, 0.0045, 6, 20]} /><meshStandardMaterial color="#c8a040" metalness={0.7} roughness={0.3} /></mesh>)}
            <mesh><boxGeometry args={[0.025, 0.004, 0.004]} /><meshStandardMaterial color="#c8a040" metalness={0.7} roughness={0.3} /></mesh>
          </group> : null}
          {look.old ? [0.1, 0.115].map((y, k) => <M key={"w" + k} g={GEO.box} m={plainMat("#7a8256", 0.9)} p={[0, y, 0.095 - k * 0.012]} r={[-0.5, 0, 0]} s={[0.05, 0.003, 0.003]} shadow={false} />) : null}
          {look.band ? <group>
            <mesh position={[0, 0.07, 0.01]} rotation={[PI / 2 - 0.25, 0, 0]} material={clothMat(look.band)}><torusGeometry args={[0.1, 0.016, 8, 26]} /></mesh>
            {[-1, 1].map((s) => <mesh key={s} position={[s * 0.02, 0.06, -0.1]} rotation={[0.6 + 0.2 * Math.sin(p.t * 7 + s) * (0.3 + p.walk), 0, s * 0.4]} material={clothMat(look.band!)}><boxGeometry args={[0.025, 0.08, 0.008]} /></mesh>)}
          </group> : null}
          {p.sweat > 0.02 ? [0, 1, 2].map((k) => { const a = (p.t * 0.55 + k * 0.33) % 1; const sx = (k - 1) * 0.06;
            return <mesh key={"sw" + k} position={[sx, 0.1 - a * 0.1, 0.05 + 0.04 * Math.abs(sx) * 10 * 0.1 + (k === 1 ? 0.06 : 0.03)]} scale={[0.009, 0.014, 0.009]}><sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color="#cfefff" emissive="#7ac8ff" emissiveIntensity={0.5} transparent opacity={p.sweat * (1 - a * 0.5)} roughness={0.05} /></mesh>; }) : null}
        </group>
      </group>
    </group>
  );
};

// ------------------------------------------------------------------ props
export const bibTex = (n: string) => canvasTex("bib" + n, 128, (x, s) => { x.fillStyle = "#fbfbf6"; x.fillRect(0, 0, s, s); x.strokeStyle = "#d02020"; x.lineWidth = 8; x.strokeRect(6, 6, s - 12, s - 12); x.fillStyle = "#151515"; x.font = "900 86px sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(n, s / 2, s / 2 + 6); });
export const Trophy: React.FC<{ glow?: number }> = ({ glow = 0.4 }) => {
  const gold = mat("gold", () => new THREE.MeshStandardMaterial({ color: "#f2c230", metalness: 0.85, roughness: 0.22, emissive: "#a06a00", emissiveIntensity: 0.25 }));
  return <group>
    <mesh material={gold} position={[0, 0.03, 0]}><cylinderGeometry args={[0.09, 0.11, 0.06, 20]} /></mesh>
    <mesh material={gold} position={[0, 0.1, 0]}><cylinderGeometry args={[0.022, 0.035, 0.1, 14]} /></mesh>
    <mesh material={gold} position={[0, 0.22, 0]}><cylinderGeometry args={[0.11, 0.05, 0.16, 24, 1, true]} /></mesh>
    <mesh material={gold} position={[0, 0.145, 0]}><sphereGeometry args={[0.05, 14, 10]} /></mesh>
    {[-1, 1].map((s) => <mesh key={s} material={gold} position={[s * 0.115, 0.22, 0]} rotation={[0, 0, s * 0.2]}><torusGeometry args={[0.045, 0.012, 8, 16, PI * 1.2]} /></mesh>)}
    <mesh position={[0, 0.2, 0]}><sphereGeometry args={[0.3, 16, 12]} /><meshBasicMaterial color="#ffd040" transparent opacity={0.12 * glow} depthWrite={false} /></mesh>
  </group>;
};
const dawaTex = () => canvasTex("dawaLbl", 256, (x, n) => { x.fillStyle = "#f6f2e6"; x.fillRect(0, 0, n, n); x.fillStyle = "#2a8a3a"; x.fillRect(0, 0, n, 46); x.fillRect(0, n - 46, n, 46); x.fillStyle = "#1a1a1a"; x.font = "bold 92px 'Noto Sans Devanagari', sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("दवा", n / 2, n / 2 + 6); });
export const Bottle: React.FC = () => (
  <group>
    <mesh position={[0, 0.09, 0]}><cylinderGeometry args={[0.055, 0.055, 0.18, 22]} /><meshStandardMaterial color="#8a4a12" roughness={0.12} metalness={0.1} transparent opacity={0.92} /></mesh>
    <mesh position={[0, 0.2, 0]}><cylinderGeometry args={[0.025, 0.05, 0.05, 18]} /><meshStandardMaterial color="#8a4a12" roughness={0.12} /></mesh>
    <mesh position={[0, 0.24, 0]}><cylinderGeometry args={[0.03, 0.03, 0.04, 16]} /><meshStandardMaterial color="#f4f4f4" roughness={0.5} /></mesh>
    <mesh position={[0, 0.09, 0.0]}><cylinderGeometry args={[0.057, 0.057, 0.1, 22, 1, true, -0.9, 1.8]} /><meshStandardMaterial map={dawaTex()} roughness={0.8} side={THREE.DoubleSide} /></mesh>
  </group>
);
export const Pouch: React.FC = () => (
  <group>
    <mesh position={[0, 0.1, 0]} scale={[1, 0.9, 1]}><sphereGeometry args={[0.11, 20, 14]} /><meshStandardMaterial color="#b8221e" roughness={0.85} /></mesh>
    <mesh position={[0, 0.2, 0]}><coneGeometry args={[0.05, 0.08, 14]} /><meshStandardMaterial color="#b8221e" roughness={0.85} /></mesh>
    <mesh position={[0, 0.185, 0]} rotation={[PI / 2, 0, 0]}><torusGeometry args={[0.035, 0.01, 6, 16]} /><meshStandardMaterial color="#f2c230" metalness={0.7} roughness={0.3} /></mesh>
    {[[0.13, 0.02, 0.05], [0.09, 0.02, 0.12], [-0.12, 0.02, 0.08], [0.15, 0.05, 0.1]].map(([x, y, z], k) => <mesh key={k} position={[x, y, z]} rotation={[PI / 2 - 0.2 * k, 0, 0]}><cylinderGeometry args={[0.03, 0.03, 0.008, 18]} /><meshStandardMaterial color="#f6c834" metalness={0.85} roughness={0.25} emissive="#a06a00" emissiveIntensity={0.3} /></mesh>)}
  </group>
);
