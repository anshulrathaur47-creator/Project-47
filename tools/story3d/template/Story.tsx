import { ThreeCanvas } from "@remotion/three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { HLook, Human, hRest, seg } from "./Real";
import { Act, Blob, Cam, CameraRig, Grade, OutdoorLight, Overlay, River, Sub, V, faceCam, gradeFilter, headOf, layerTransform } from "./Stage";

// Story reel template (see tools/story3d/CATALOG.md). Fill SUBS from the Whisper words, then T, actors, cameras.
export const DURATION = __FRAMES__;
const FPS = 30;
const END = DURATION / FPS;

const SUBS: Sub[] = [
  [0.0, 3.0, "पहली लाइन"],
];
const T = { truth: 7.0 };

type Mode = "classic" | "story";
const modeAt = (t: number): Mode => (t < T.truth ? "classic" : "story");
const gradeAt = (m: Mode): Grade => (m === "classic" ? "sepia" : "normal");

const HERO: HLook = { skin: "#b07a50", hair: "#1a100a", hairStyle: "short", top: "#7a2a5a", topStyle: "kurta", bottom: "#ece2c8", bottomStyle: "dhoti", chappal: "plain" };
function heroAt(t: number): Act {
  const p = hRest(); p.phase = t * 7;
  return { pos: [0, 0, 0.5], yaw: Math.PI, p };
}
function camAt(t: number, hero: Act): Cam {
  const h = headOf(hero);
  if (t < T.truth) return { pos: [2.5, 1.5, 3.0], target: [0, 1.0, 0], fov: 44 };
  return faceCam(h, hero.yaw, 1.5 + 0.0 * seg(t, 7, 9));
}

const Scene: React.FC<{ t: number }> = ({ t }) => {
  const mode = modeAt(t);
  const hero = heroAt(t);
  const at: V = hero.pos;
  return (
    <>
      <CameraRig cam={camAt(t, hero)} />
      <OutdoorLight name={mode === "classic" ? "noon" : "morn"} />
      <River t={t} clear={[[at[0], at[2]]]} />
      <group position={hero.pos} rotation={[0, hero.yaw, 0]}><Human look={HERO} p={hero.p} /></group>
      <Blob at={hero.pos} sx={0.6} />
    </>
  );
};

export const __COMP__: React.FC = () => {
  const frame = useCurrentFrame(); const t = frame / FPS; const mode = modeAt(t); const grade = gradeAt(mode);
  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <AbsoluteFill style={{ filter: gradeFilter(grade, frame), transform: layerTransform(frame, grade) }}>
        <ThreeCanvas width={1080} height={1920} camera={{ fov: 40, position: [0, 2, 6] }}><Scene t={t} /></ThreeCanvas>
      </AbsoluteFill>
      <Overlay t={t} frame={frame} subs={SUBS} grade={grade} cuts={[]} flashes={[T.truth]} end={END} />
    </AbsoluteFill>
  );
};
