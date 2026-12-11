import * as THREE from "three";
import { GEO, M, canvasTex, clamp, lerp, mat, plainMat, basicMat } from "./Real";

// ------------------------------------------------------------------ crocodile (built facing +z, belly origin, ~3 m long)
export type CPose = { phase: number; swim: number; jaw: number; eyes: number; sad: number; red: number; tear: number; headYaw: number; headPitch: number; turn: number };
export const cRest = (): CPose => ({ phase: 0, swim: 0, jaw: 0, eyes: 1, sad: 0, red: 0, tear: 0, headYaw: 0, headPitch: 0, turn: 0 });

const scaleTex = (h = 62, sat = 18, l = 24) => canvasTex(`crocscale${h}_${sat}_${l}`, 512, (x, n, r) => {
  x.fillStyle = `hsl(${h + 8}, ${sat + 6}%, ${l - 8}%)`; x.fillRect(0, 0, n, n);
  const cw = n / 16, ch = n / 22;
  for (let j = 0; j < 22; j++) for (let i = 0; i < 16; i++) {
    const off = (j % 2) * cw * 0.5; const lt = l + r() * 10;
    x.fillStyle = `hsl(${h + r() * 14}, ${sat + r() * 8}%, ${lt}%)`;
    x.beginPath(); x.roundRect(i * cw + off + 1.5, j * ch + 1.5, cw - 3, ch - 3, 4); x.fill();
  }
  for (let k = 0; k < 900; k++) { x.fillStyle = `rgba(20,24,10,${r() * 0.25})`; x.fillRect(r() * n, r() * n, 2, 2); }
}, [5, 5]);
const bellyTex = () => canvasTex("crocbelly", 256, (x, n, r) => {
  x.fillStyle = "#c8bc8a"; x.fillRect(0, 0, n, n);
  for (let j = 0; j < 16; j++) { x.fillStyle = `rgba(90,80,40,${0.25 + r() * 0.1})`; x.fillRect(0, j * n / 16, n, 2); }
  for (let i = 0; i < 8; i++) { x.fillStyle = "rgba(90,80,40,0.2)"; x.fillRect(i * n / 8, 0, 2, n); }
}, [2, 2]);

// skin = [hue, saturation %, lightness %] of the scales; default is the olive river croc
export const Croc: React.FC<{ p: CPose; skin?: [number, number, number] }> = ({ p, skin: hsl = [62, 18, 24] }) => {
  const skin = mat(`crocskin${hsl.join("_")}`, () => { const t = scaleTex(...hsl); return new THREE.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: 0.8, roughness: 0.62, color: "#ffffff" }); });
  const belly = mat("crocbelly", () => new THREE.MeshStandardMaterial({ map: bellyTex(), roughness: 0.8, color: "#ffffff" }));
  const scute = plainMat(`hsl(${hsl[0] + 10}, ${hsl[1] + 6}%, ${hsl[2] - 2}%)`, 0.8);
  const tooth = plainMat("#f0ead6", 0.35);
  const mouthIn = plainMat("#d89a8a", 0.7);
  const eyeM = mat("croceye" + Math.round(p.red * 10), () => new THREE.MeshStandardMaterial({ color: new THREE.Color("#f2eee0").lerp(new THREE.Color("#d84a40"), p.red * 0.8), roughness: 0.2, emissive: new THREE.Color("#501010"), emissiveIntensity: p.red * 0.35 }));
  const irisM = plainMat("#b8a020", 0.15);
  const lid = lerp(1.62, -0.35, clamp(p.eyes));
  const sw = Math.sin(p.phase) * (0.12 + 0.25 * p.swim);
  // tail chain
  const tail: React.ReactElement[] = [];
  { let x = 0, z = -0.85, a = 0; for (let k = 0; k < 12; k++) { const r = 0.3 * (1 - k / 13) + 0.03; const step = 0.15;
      a = Math.sin(p.phase - k * 0.45) * (0.05 + 0.06 * p.swim) * (k / 4) + p.turn * 0.08;
      tail.push(<group key={k} position={[x, 0.2 - k * 0.006, z]} rotation={[0, a, 0]}>
        <mesh material={skin} scale={[r, r * 0.62, step * 0.75]}><sphereGeometry args={[1, 12, 8]} /></mesh>
        {[-1, 1].map((s) => <mesh key={s} material={scute} position={[s * r * 0.35, r * 0.55, 0]} rotation={[0, 0, s * -0.2]}><coneGeometry args={[0.025, 0.06 + r * 0.12, 4]} /></mesh>)}
      </group>);
      x += Math.sin(a) * step; z -= Math.cos(a) * step; } }
  return (
    <group rotation={[0, sw * 0.12 + p.turn * 0.1, 0]}>
      {/* body */}
      <mesh material={skin} position={[0, 0.2, 0]} scale={[0.44, 0.23, 1.0]}><sphereGeometry args={[1, 24, 14]} /></mesh>
      <mesh material={belly} position={[0, 0.1, 0]} scale={[0.4, 0.13, 0.92]}><sphereGeometry args={[1, 20, 10]} /></mesh>
      {Array.from({ length: 7 }, (_, k) => [-1, 0, 1].map((s) => <mesh key={k + "_" + s} material={scute} position={[s * 0.15, 0.42 - Math.abs(s) * 0.02 - Math.abs(k - 3) * 0.008, -0.66 + k * 0.22]}><coneGeometry args={[0.035, 0.08, 4]} /></mesh>))}
      {tail}
      {/* legs, splayed */}
      {[[-1, 0.55], [1, 0.55], [-1, -0.55], [1, -0.55]].map(([s, z], k) => { const st = Math.sin(p.phase * 1.0 + k * Math.PI * 0.5) * 0.35 * (p.swim > 0.5 ? 0.2 : 1);
        return <group key={k} position={[s * 0.38, 0.14, z]} rotation={[st, 0, s * -1.05]}>
          <mesh material={skin} position={[0, -0.13, 0]}><cylinderGeometry args={[0.07, 0.06, 0.26, 8]} /></mesh>
          <mesh material={skin} position={[s * 0.04, -0.27, 0.05]} rotation={[0, 0, s * 1.0]} scale={[0.08, 0.03, 0.11]}><sphereGeometry args={[1, 8, 6]} /></mesh>
        </group>; })}
      {/* head */}
      <group position={[0, 0.24, 0.92]} rotation={[p.headPitch, p.headYaw, 0]}>
        <mesh material={skin} position={[0, 0.0, 0.08]} scale={[0.27, 0.15, 0.3]}><sphereGeometry args={[1, 20, 12]} /></mesh>
        {/* upper jaw / snout */}
        <mesh material={skin} position={[0, 0.0, 0.5]} scale={[0.17, 0.075, 0.42]}><sphereGeometry args={[1, 18, 10]} /></mesh>
        <mesh material={skin} position={[0, 0.045, 0.88]} scale={[0.08, 0.045, 0.06]}><sphereGeometry args={[1, 10, 8]} /></mesh>
        {[-1, 1].map((s) => <M key={"n" + s} g={GEO.sphereLo} m={basicMat("#14100a")} p={[s * 0.028, 0.085, 0.9]} s={[0.012, 0.006, 0.01]} shadow={false} />)}
        {/* teeth along the jaw line (crocs show them even with the mouth shut) */}
        {Array.from({ length: 9 }, (_, k) => [-1, 1].map((s) => { const z = 0.2 + k * 0.078; const w = 0.155 * Math.sqrt(Math.max(0.05, 1 - ((z - 0.5) / 0.44) ** 2));
          return <mesh key={k + "t" + s} material={tooth} position={[s * w, -0.045, z]} rotation={[Math.PI, 0, 0]}><coneGeometry args={[0.011, 0.04 + (k % 3 === 1 ? 0.02 : 0), 5]} /></mesh>; }))}
        {/* lower jaw on a hinge */}
        <group position={[0, -0.05, 0.05]} rotation={[p.jaw * 0.55, 0, 0]}>
          <mesh material={skin} position={[0, -0.03, 0.42]} scale={[0.16, 0.05, 0.42]}><sphereGeometry args={[1, 16, 8]} /></mesh>
          {p.jaw > 0.05 ? <mesh material={mouthIn} position={[0, 0.0, 0.4]} scale={[0.13, 0.015, 0.36]}><sphereGeometry args={[1, 12, 6]} /></mesh> : null}
        </group>
        {/* eyes on raised bumps */}
        {[-1, 1].map((s) => (
          <group key={"e" + s} position={[s * 0.125, 0.14, 0.14]}>
            <mesh material={skin} scale={[0.085, 0.07, 0.09]}><sphereGeometry args={[1, 14, 10]} /></mesh>
            <group position={[s * 0.02, 0.045, 0.035]} rotation={[0, s * 0.3, 0]}>
              <M g={GEO.sphereLo} m={eyeM} s={0.058} shadow={false} />
              <M g={GEO.sphereLo} m={irisM} p={[0, 0, 0.042]} s={[0.036, 0.036, 0.018]} shadow={false} />
              <M g={GEO.box} m={basicMat("#080604")} p={[0, 0, 0.06]} s={[0.011, 0.052, 0.004]} shadow={false} />
              <M g={GEO.sphereLo} m={basicMat("#ffffff")} p={[-0.016, 0.02, 0.058]} s={0.008} shadow={false} />
              <M g={GEO.lidTop} m={skin} r={[lid, 0, 0]} s={0.063} shadow={false} />
              {/* brow ridge: tilts up at the inside when sad */}
              <M g={GEO.box} m={plainMat("#262c18", 0.8)} p={[0, 0.06, 0.03]} r={[0, 0, s * (-0.5 * p.sad)]} s={[0.075, 0.011, 0.02]} shadow={false} />
              {p.tear > 0.02 ? <mesh material={mat("tear", () => new THREE.MeshStandardMaterial({ color: "#d8f0ff", roughness: 0.02, metalness: 0.2, transparent: true, opacity: 0.85 }))} position={[s * 0.012, -0.045 - p.tear * 0.1, 0.055]} scale={[0.014, 0.021, 0.014]}><sphereGeometry args={[1, 8, 6]} /></mesh> : null}
            </group>
          </group>
        ))}
      </group>
    </group>
  );
};

// ------------------------------------------------------------------ old turtle (built facing +z, origin at the ground, ~0.4 m)
export type TPose = { neck: number; mouth: number; eyes: number; headYaw: number };
export const tRest = (): TPose => ({ neck: 0.6, mouth: 0, eyes: 0.7, headYaw: 0 });
const shellTex = () => canvasTex("shell", 256, (x, n, r) => {
  x.fillStyle = "#4a3a20"; x.fillRect(0, 0, n, n);
  const s = n / 5;
  for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) { const cx = i * s + (j % 2) * s * 0.5, cy = j * s * 0.86;
    x.fillStyle = `hsl(${32 + r() * 10}, ${35 + r() * 10}%, ${24 + r() * 10}%)`; x.strokeStyle = "#e0c890"; x.lineWidth = 3;
    x.beginPath(); for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 + Math.PI / 6; x.lineTo(cx + Math.cos(a) * s * 0.52, cy + Math.sin(a) * s * 0.52); } x.closePath(); x.fill(); x.stroke(); }
}, [2, 2]);
export const Turtle: React.FC<{ p: TPose }> = ({ p }) => {
  const shell = mat("tshell", () => { const t = shellTex(); return new THREE.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: 0.8, roughness: 0.55, color: "#ffffff" }); });
  const sk = plainMat("#5e6044", 0.85);
  const lid = lerp(1.62, -0.35, clamp(p.eyes));
  return (
    <group>
      <mesh material={shell} position={[0, 0.06, 0]} scale={[0.17, 0.12, 0.21]}><sphereGeometry args={[1, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2]} /></mesh>
      <mesh material={plainMat("#c8b07a", 0.8)} position={[0, 0.06, 0]} scale={[0.17, 0.02, 0.21]}><sphereGeometry args={[1, 18, 6]} /></mesh>
      {[[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([s, f], k) => <mesh key={k} material={sk} position={[s * 0.15, 0.04, f * 0.13]} rotation={[0, s * f * 0.6, s * 0.3]} scale={[0.06, 0.03, 0.04]}><sphereGeometry args={[1, 10, 6]} /></mesh>)}
      <group position={[0, 0.07, 0.19]} rotation={[0, p.headYaw, 0]}>
        <mesh material={sk} position={[0, 0.02 * p.neck, 0.04 * p.neck]} rotation={[-0.7, 0, 0]}><cylinderGeometry args={[0.03, 0.035, 0.08 + 0.06 * p.neck, 10]} /></mesh>
        <group position={[0, 0.03 + 0.05 * p.neck, 0.05 + 0.06 * p.neck]}>
          <mesh material={sk} scale={[0.045, 0.04, 0.055]}><sphereGeometry args={[1, 14, 10]} /></mesh>
          {[-1, 1].map((s) => <group key={s} position={[s * 0.03, 0.012, 0.03]}>
            <M g={GEO.sphereLo} m={plainMat("#141008", 0.2)} s={0.009} shadow={false} />
            <M g={GEO.sphereLo} m={basicMat("#ffffff")} p={[-0.002, 0.003, 0.008]} s={0.0022} shadow={false} />
            <M g={GEO.lidTop} m={sk} r={[lid, 0, 0]} s={0.0105} shadow={false} />
            <M g={GEO.box} m={plainMat("#e8e4d8", 0.9)} p={[s * 0.002, 0.012, 0.002]} r={[0, 0, s * 0.35]} s={[0.014, 0.003, 0.004]} shadow={false} />
          </group>)}
          <M g={GEO.box} m={basicMat("#2a2014")} p={[0, -0.016 - 0.006 * p.mouth, 0.045]} s={[0.03, 0.002 + 0.008 * p.mouth, 0.004]} shadow={false} />
        </group>
      </group>
    </group>
  );
};

// ------------------------------------------------------------------ a red heart (sign for "दिल")
let HEART: THREE.ExtrudeGeometry | null = null;
export const heartGeo = () => {
  if (HEART) return HEART;
  const s = new THREE.Shape(); s.moveTo(0, -0.5); s.bezierCurveTo(-0.15, -0.3, -0.55, -0.05, -0.5, 0.2); s.bezierCurveTo(-0.45, 0.48, -0.08, 0.5, 0, 0.25);
  s.bezierCurveTo(0.08, 0.5, 0.45, 0.48, 0.5, 0.2); s.bezierCurveTo(0.55, -0.05, 0.15, -0.3, 0, -0.5);
  HEART = new THREE.ExtrudeGeometry(s, { depth: 0.18, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.06, bevelSegments: 4, curveSegments: 18 }); HEART.center(); return HEART;
};
export const Heart: React.FC<{ glow: number }> = ({ glow }) => (
  <group>
    <mesh geometry={heartGeo()}><meshStandardMaterial color="#e0202a" emissive="#ff2030" emissiveIntensity={0.5 + glow} roughness={0.3} /></mesh>
    <mesh scale={1.6}><sphereGeometry args={[0.45, 16, 12]} /><meshBasicMaterial color="#ff5060" transparent opacity={0.18 * glow} depthWrite={false} /></mesh>
  </group>
);
