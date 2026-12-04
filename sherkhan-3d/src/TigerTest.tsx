import { ThreeCanvas } from "@remotion/three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { Human, hRest } from "./Real";
import { CameraRig, OutdoorLight, Blob } from "./Stage";
import { Tiger, gRest, MOTHER } from "./Tiger";
import { MOWGLI } from "./Sherkhan";
// frame 0: side view, 1: front 3/4, 2: face close, 3: sit/lie/fall poses
const CAMS: [number, number, number][][] = [[[0, 1.2, 6.5], [0, 0.7, 0]], [[3.2, 1.4, 4.2], [0, 0.7, 0]], [[0.15, 1.12, 2.1], [0, 1.08, 0.85]], [[0, 2.2, 11.5], [0.2, 0.4, 0]]];
const Scene: React.FC<{ f: number }> = ({ f }) => {
  const c = CAMS[f % 4]; const a = gRest(), b = gRest(), m = gRest();
  if (f === 1) { a.mouth = 0.9; a.brow = 1; a.ears = 0.8; a.crouch = 0.5; }
  if (f === 2) { a.brow = -0.8; a.tear = 0.7; a.eyes = 0.7; }
  if (f === 3) { a.sit = 1; b.lie = 1; m.fall = 1; m.eyes = 0; }
  const k = hRest(); k.smile = 0.6;
  return (<>
    <CameraRig cam={{ pos: c[0], target: c[1], fov: 40 }} />
    <OutdoorLight name="day" />
    <mesh rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[60, 60]} /><meshStandardMaterial color="#7a7048" /></mesh>
    <group position={f === 3 ? [-1.0, 0, -2.2] : [0, 0, 0]} rotation={[0, f === 0 || f === 3 ? Math.PI / 2 : f === 1 ? 0.5 : 0, 0]}><Tiger p={a} /></group>
    {f === 0 ? <group position={[2.0, 0, 0.5]} rotation={[0, -Math.PI / 2, 0]} scale={0.42}><Tiger p={b} cub /></group> : null}
    {f === 0 ? <group position={[-1.8, 0, 1.0]} scale={0.62}><Human look={MOWGLI} p={k} /></group> : null}
    {f === 3 ? <group position={[-0.6, 0, 0.6]} rotation={[0, Math.PI / 2, 0]}><Tiger p={b} /></group> : null}
    {f === 3 ? <group position={[0.4, 0, 3.0]} rotation={[0, Math.PI / 2, 0]}><Tiger p={m} look={MOTHER} /></group> : null}
    <Blob at={[0, 0, 0]} sx={1.2} sz={2.2} />
  </>);
};
export const TigerTest: React.FC = () => { const f = useCurrentFrame(); return <AbsoluteFill style={{ background: "#000" }}><ThreeCanvas width={1080} height={1920}><Scene f={f} /></ThreeCanvas></AbsoluteFill>; };
