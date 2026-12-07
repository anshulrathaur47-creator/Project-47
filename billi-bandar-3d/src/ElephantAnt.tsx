import * as THREE from "three";
export const ANT_S = 0.045;
import { GEO, M, clamp, lerp, mat, mudTex, plainMat } from "./Real";

// Elephant (facing +z, ~2.6 m tall) and ant (built 1 unit long; use scale ~0.045) from the Chiti reel.
// ------------------------------------------------------------------ the elephant
export type EPose = { walk: number; phase: number; stomp: number; lie: number; roll: number; trunk: number; ears: number; headPitch: number; headYaw: number; eyes: number; smile: number; mouth: number };
export const eRest = (): EPose => ({ walk: 0, phase: 0, stomp: 0, lie: 0, roll: 0, trunk: 0, ears: 0, headPitch: 0, headYaw: 0, eyes: 1, smile: 0.2, mouth: 0 });
export const Elephant: React.FC<{ p: EPose }> = ({ p }) => {
  const skin = mat("eskin", () => { const tx = mudTex(3, "#86827c"); return new THREE.MeshStandardMaterial({ map: tx, bumpMap: tx, bumpScale: 0.6, roughness: 0.95, color: "#ffffff" }); });
  const inner = plainMat("#b89088", 0.9);
  const ivory = plainMat("#f0e8d8", 0.4);
  const bodyY = lerp(1.75, 0.95, p.lie);
  const legs: [number, number, number][] = [[-1, 1, 0], [1, 1, Math.PI], [-1, -1, Math.PI], [1, -1, 0]];
  return (
    <group rotation={[0, 0, p.roll]}>
      {legs.map(([sx, sz, o], k) => {
        const sw = Math.sin(p.phase + o) * 0.3 * p.walk;
        const st = k === 0 ? p.stomp : 0;
        const fold = p.lie * (sz > 0 ? -1.45 : 1.45);
        return (
          <group key={k} position={[sx * 0.55, bodyY - 0.45, sz * 0.85]} rotation={[sw - st * 0.7 + fold, 0, 0]}>
            <mesh material={skin} position={[0, -0.6, 0]}><cylinderGeometry args={[0.27, 0.24, 1.25, 16]} /></mesh>
            <mesh material={plainMat("#a8a49c", 0.9)} position={[0, -1.22, 0.02]}><cylinderGeometry args={[0.26, 0.27, 0.06, 16]} /></mesh>
          </group>
        );
      })}
      <M g={GEO.sphere} m={skin} p={[0, bodyY, 0]} s={[0.95, 0.9, 1.45]} shadow={false} />
      <mesh material={skin} position={[0, bodyY + 0.1, -1.4]} rotation={[0.5 + 0.2 * Math.sin(p.phase * 0.5), 0, 0]}><cylinderGeometry args={[0.025, 0.04, 0.9, 6]} /></mesh>
      <group position={[0, bodyY + 0.55 - p.lie * 0.15, 1.3]} rotation={[p.headPitch + p.lie * 0.2, p.headYaw, 0]}>
        <M g={GEO.sphere} m={skin} s={[0.62, 0.66, 0.6]} shadow={false} />
        {/* ears: hang by the head; spread out like umbrellas */}
        {[-1, 1].map((s) => (
          <group key={"ear" + s} position={[s * 0.52, 0.12, -0.12]} rotation={[0, s * (0.25 + p.ears * 1.1), s * (-0.25 - p.ears * 0.55)]}>
            <mesh material={skin} position={[s * 0.05, -0.2, -0.32]} rotation={[0, 0, Math.PI / 2]} scale={[1, 1, 1.25]}><cylinderGeometry args={[0.6, 0.6, 0.05, 28]} /></mesh>
            <mesh material={inner} position={[s * 0.03, -0.2, -0.32]} rotation={[0, 0, Math.PI / 2]} scale={[0.85, 1, 1.05]}><cylinderGeometry args={[0.58, 0.58, 0.02, 24]} /></mesh>
          </group>
        ))}
        {/* eyes, brows, smile */}
        {[-1, 1].map((s) => (
          <group key={"eye" + s} position={[s * 0.36, 0.14, 0.42]}>
            <M g={GEO.sphereLo} m={plainMat("#1a120c", 0.2)} s={0.055} shadow={false} />
            <M g={GEO.sphereLo} m={plainMat("#ffffff", 0.2)} p={[-0.015, 0.02, 0.045]} s={0.012} shadow={false} />
            <M g={GEO.lidTop} m={skin} r={[lerp(1.62, -0.3, clamp(p.eyes)), 0, 0]} s={0.062} shadow={false} />
          </group>
        ))}
        <M g={GEO.arc} m={plainMat("#4a3a36", 0.8)} p={[0, -0.28, 0.5]} r={[0.3, 0, p.smile >= 0 ? Math.PI : 0]} s={[0.12, 0.05 + 0.04 * Math.abs(p.smile), 0.05]} shadow={false} />
        {p.mouth > 0.05 ? <M g={GEO.sphereLo} m={plainMat("#3a1a1a", 0.8)} p={[0, -0.3, 0.5]} s={[0.08, 0.02 + 0.05 * p.mouth, 0.04]} shadow={false} /> : null}
        {[-1, 1].map((s) => <mesh key={"tusk" + s} material={ivory} position={[s * 0.2, -0.3, 0.5]} rotation={[1.2, 0, s * -0.2]}><coneGeometry args={[0.05, 0.38, 10]} /></mesh>)}
        {/* trunk: a chain that hangs, or curls up to sniff the air */}
        <group position={[0, -0.12, 0.55]}>
          {(() => { const out: React.ReactElement[] = []; let x = 0, y = 0, z = 0, a = 0.3 - p.trunk * 1.2;
            for (let k = 0; k < 11; k++) { const r = 0.16 - k * 0.0095; const step = 0.13;
              out.push(<mesh key={k} material={skin} position={[x, y, z]} rotation={[a, 0, 0]}><cylinderGeometry args={[r * 0.92, r, step * 1.15, 12]} /></mesh>);
              const da = (p.trunk > 0.5 ? -0.28 : 0.13) * (0.4 + k * 0.08) * (p.trunk > 0.5 ? p.trunk : 1 - p.trunk * 0.8) + 0.03 * Math.sin(p.phase * 0.7 + k);
              y -= Math.cos(a) * step; z += Math.sin(a) * step; a += da; }
            return out; })()}
        </group>
      </group>
    </group>
  );
};

// ------------------------------------------------------------------ the ants (built 1 unit long; scale ~0.04 m)
export type APose = { phase: number; walk: number; fist: number; look: number; angry: number; mouth: number; carry: boolean };
export const aRest = (): APose => ({ phase: 0, walk: 0, fist: 0, look: 0, angry: 0, mouth: 0, carry: false });
export const Ant: React.FC<{ p: APose; hero?: boolean }> = ({ p, hero }) => {
  const shell = mat("antshell", () => new THREE.MeshStandardMaterial({ color: "#3a2416", roughness: 0.35, metalness: 0.1 }));
  const legM = plainMat("#2a180e", 0.5);
  const legs: [number, number][] = [[-1, -0.08], [1, -0.08], [-1, 0.0], [1, 0.0], [-1, 0.08], [1, 0.08]];
  return (
    <group>
      <M g={GEO.sphere} m={shell} p={[0, 0.27, -0.36]} s={[0.21, 0.19, 0.3]} shadow={false} />
      <M g={GEO.sphere} m={shell} p={[0, 0.25, -0.07]} s={[0.06, 0.06, 0.08]} shadow={false} />
      <group rotation={[-0.35 * p.fist, 0, 0]} position={[0, 0.25, 0.04]}>
        <M g={GEO.sphere} m={shell} p={[0, 0.02, 0.06]} s={[0.12, 0.12, 0.17]} shadow={false} />
        {legs.map(([s, z], k) => { const front = k < 2; const sw = Math.sin(p.phase + k * 1.6) * 0.5 * p.walk;
          const raise = front ? p.fist : 0;
          return <group key={k} position={[s * 0.09, 0, 0.06 + z]} rotation={[sw - raise * 1.2 + (raise ? 0.35 * Math.sin(p.phase * 3) : 0), 0, s * (1.0 - raise * 0.6)]}>
            <mesh material={legM} position={[0, -0.14, 0]}><cylinderGeometry args={[0.016, 0.014, 0.3, 5]} /></mesh>
            <mesh material={legM} position={[s * 0.08, -0.3, 0]} rotation={[0, 0, s * -0.9]}><cylinderGeometry args={[0.013, 0.01, 0.24, 5]} /></mesh>
          </group>; })}
        {/* head */}
        <group position={[0, 0.08, 0.3]} rotation={[-0.15 - p.look * 0.8, 0, 0]}>
          <M g={GEO.sphere} m={shell} s={[0.16, 0.15, 0.15]} shadow={false} />
          {[-1, 1].map((s) => (
            <group key={"e" + s} position={[s * 0.075, 0.05, 0.11]}>
              <M g={GEO.sphereLo} m={plainMat("#f4f0e8", 0.3)} s={hero ? 0.05 : 0.04} shadow={false} />
              <M g={GEO.sphereLo} m={plainMat("#0a0604", 0.2)} p={[0, 0.005, 0.035]} s={hero ? 0.027 : 0.022} shadow={false} />
              {hero ? <M g={GEO.box} m={plainMat("#1a0e08", 0.8)} p={[0, 0.06 - 0.01 * p.angry, 0.02]} r={[0, 0, s * (0.5 * p.angry - 0.1)]} s={[0.075, 0.018, 0.02]} shadow={false} /> : null}
            </group>
          ))}
          {p.mouth > 0.05 ? <M g={GEO.sphereLo} m={plainMat("#5a1a1a", 0.7)} p={[0, -0.06, 0.13]} s={[0.035, 0.01 + 0.03 * p.mouth, 0.02]} shadow={false} /> : null}
          {[-1, 1].map((s) => <group key={"an" + s} position={[s * 0.05, 0.12, 0.05]} rotation={[0.4 - p.look * 0.4 + 0.1 * Math.sin(p.phase * 2 + s), 0, s * -0.45]}>
            <mesh material={legM} position={[0, 0.12, 0]}><cylinderGeometry args={[0.009, 0.011, 0.24, 5]} /></mesh>
            <mesh material={legM} position={[0, 0.24, 0.08]} rotation={[1.0, 0, 0]}><cylinderGeometry args={[0.008, 0.009, 0.2, 5]} /></mesh>
          </group>)}
          {p.carry ? <M g={GEO.sphere} m={plainMat("#d8b050", 0.6)} p={[0, 0.0, 0.22]} s={[0.08, 0.06, 0.1]} shadow={false} /> : null}
        </group>
      </group>
    </group>
  );
};
