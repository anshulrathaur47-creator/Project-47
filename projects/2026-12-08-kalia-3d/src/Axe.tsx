import { plainMat } from "./Real";

// Iron / gold / silver axes. Axe: handle along +y from the grip (0) to the head (~0.75). Held: put in HPose.handR/handL.
export type Metal = "iron" | "gold" | "silver";
export const metalMat = (m: Metal) => m === "gold" ? plainMat("#e8b030", 0.22, 0.95) : m === "silver" ? plainMat("#d8dce4", 0.18, 0.95) : plainMat("#5a5e64", 0.45, 0.7);
export const Axe: React.FC<{ metal: Metal; glow?: number }> = ({ metal, glow = 0 }) => {
  const handle = metal === "iron" ? plainMat("#8a5a30", 0.8) : metalMat(metal);
  return (
    <group>
      <mesh material={handle} position={[0, 0.36, 0]}><cylinderGeometry args={[0.018, 0.022, 0.8, 8]} /></mesh>
      <group position={[0, 0.7, 0]}>
        <mesh material={metalMat(metal)} position={[0.06, 0, 0]}><boxGeometry args={[0.14, 0.07, 0.035]} /></mesh>
        <mesh material={metalMat(metal)} position={[0.15, 0, 0]} rotation={[0, 0, 0]} scale={[0.06, 0.13, 0.02]}><cylinderGeometry args={[1, 1, 1, 3]} /></mesh>
        <mesh material={metalMat(metal)} position={[-0.04, 0, 0]}><boxGeometry args={[0.05, 0.05, 0.04]} /></mesh>
      </group>
      {glow > 0 ? <mesh position={[0.08, 0.7, 0]}><sphereGeometry args={[0.22, 16, 12]} /><meshBasicMaterial color={metal === "gold" ? "#ffd060" : "#e8f0ff"} transparent opacity={0.22 * glow} depthWrite={false} /></mesh> : null}
    </group>
  );
};
// an axe held in the hand: the handle points forward from the fist
export const Held: React.FC<{ metal: Metal; glow?: number }> = ({ metal, glow }) => <group rotation={[Math.PI / 2, 0, 0]} position={[0, -0.02, -0.12]}><Axe metal={metal} glow={glow} /></group>;

