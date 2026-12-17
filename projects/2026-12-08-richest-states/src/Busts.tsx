// 3D bust stills of our own characters, rendered on a transparent background.
// One frame per (character, pose). They are used as cut-outs in the map-ranking video.
import React from "react";
import { ThreeCanvas } from "@remotion/three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { HLook, HPose, Human, hRest, plainMat } from "./Real";
import { CameraRig } from "./Stage";

export type Char = { id: string; look: HLook; scale?: number; hat?: "board" };

// our own generic "business" characters (not likenesses of the real people), one look per rank
export const CHARS: Char[] = [
  { id: "host", look: { skin: "#c99470", hair: "#141010", hairStyle: "short", top: "#cfe0f5", topStyle: "shirt", bottom: "#2a3550", bottomStyle: "pants", glasses: "#1a1a1a", stubble: "#2a1e18" } },
  { id: "hinduja", look: { skin: "#c08a62", hair: "#d8d4cc", hairStyle: "short", top: "#1c2233", topStyle: "shirt", bottom: "#1c2233", bottomStyle: "pants", moustache: "#d8d4cc", glasses: "#2a2a2a" } },
  { id: "birla", look: { skin: "#d2a07a", hair: "#2a2420", hairStyle: "short", top: "#24242c", topStyle: "shirt", bottom: "#24242c", bottomStyle: "pants", glasses: "#111111" } },
  { id: "shanghvi", look: { skin: "#b98660", hair: "#3a3632", hairStyle: "short", top: "#4a5468", topStyle: "shirt", bottom: "#3a3f4a", bottomStyle: "pants", glasses: "#3a2a1a" } },
  { id: "nadar", look: { skin: "#8e5e3c", hair: "#e6e2da", hairStyle: "short", top: "#f4f0e6", topStyle: "kurta", bottom: "#f4f0e6", bottomStyle: "pants", glasses: "#222222", moustache: "#e6e2da" } },
  { id: "poonawalla", look: { skin: "#d6a882", hair: "#cfcac2", hairStyle: "short", top: "#5a1018", topStyle: "shirt", bottom: "#1a1a20", bottomStyle: "pants", shades: true } },
  { id: "smittal", look: { skin: "#c49068", hair: "#5a5550", hairStyle: "short", top: "#c41e2a", topStyle: "shirt", bottom: "#202838", bottomStyle: "pants" } },
  { id: "lmittal", look: { skin: "#c8946c", hair: "#9a958c", hairStyle: "short", top: "#596070", topStyle: "shirt", bottom: "#2c3038", bottomStyle: "pants", glasses: "#333333" } },
  { id: "jindal", look: { skin: "#d0a07c", hair: "#1a1210", hairStyle: "bun", top: "#f7e6c8", topStyle: "blouse", bottom: "#f7e6c8", bottomStyle: "saree", pallu: "#c99a2e", bindi: true, lip: "#a04a50" } },
  { id: "ambani", look: { skin: "#c08c64", hair: "#121010", hairStyle: "short", top: "#0e2a5a", topStyle: "shirt", bottom: "#2a2a30", bottomStyle: "pants" } },
  { id: "adani", look: { skin: "#b8845c", hair: "#6a6560", hairStyle: "short", top: "#2a2a34", topStyle: "shirt", bottom: "#1e1e24", bottomStyle: "pants", stubble: "#6a6560", glasses: "#222222" } },
];

export const POSES = ["calm", "proud", "shock"] as const;
export const bustFrame = (id: string, pose: (typeof POSES)[number]) => CHARS.findIndex((c) => c.id === id) * POSES.length + POSES.indexOf(pose);

export const Book: React.FC<{ c: string }> = ({ c }) => (
  <group rotation={[0.3, 0, 0]} position={[0, -0.02, 0.05]}>
    <mesh material={plainMat(c, 0.7, 0)}><boxGeometry args={[0.2, 0.26, 0.035]} /></mesh>
    <mesh material={plainMat("#f6f1e4", 0.9, 0)} position={[0.004, 0, 0]}><boxGeometry args={[0.195, 0.25, 0.03]} /></mesh>
    <mesh material={plainMat("#f3c64a", 0.4, 0.3)} position={[0, 0.04, 0.0185]}><boxGeometry args={[0.12, 0.02, 0.002]} /></mesh>
  </group>
);

export const poseOf = (id: string, pose: (typeof POSES)[number]): HPose => {
  const p = hRest();
  p.armL = [0.05, -0.12];
  p.armR = [0.05, 0.12];
  if (pose === "calm") {
    p.smile = 0.6; p.mouth = 0.05;
  } else if (pose === "proud") {
    p.smile = 1; p.mouth = 0.35; p.brow = 0.3; p.headRoll = 0.08; p.headPitch = -0.05;
    p.armR = [-1.25, 0.25]; p.elbowR = -1.05;
    p.handR = <GoldBars />;
    if (id === "host") { p.armR = [-0.35, 1.9]; p.elbowR = -1.5; p.handR = undefined; }
  } else {
    p.smile = 0; p.mouth = 0.8; p.brow = 0.9; p.eyes = 1.15; p.headPitch = -0.08;
    p.armL = [-1.1, -0.3]; p.elbowL = -1.6; p.armR = [-1.1, 0.3]; p.elbowR = -1.6;
  }
  return p;
};

export const GoldBars: React.FC = () => {
  const g = plainMat("#f2b81c", 0.22, 0.95);
  return (
    <group rotation={[0.3, 0, 0]} position={[0, 0.02, 0.05]}>
      {[[-0.048, 0], [0.048, 0], [0, 0.036]].map(([x, y], i) => (
        <mesh key={i} material={g} position={[x, y, 0]}><boxGeometry args={[0.09, 0.034, 0.05]} /></mesh>
      ))}
    </group>
  );
};

export const Board: React.FC = () => (
  <group position={[0, 1.79, 0]} rotation={[-0.12, 0.2, 0]}>
    <mesh material={plainMat("#111216", 0.6, 0)}><cylinderGeometry args={[0.1, 0.1, 0.07, 20]} /></mesh>
    <mesh material={plainMat("#111216", 0.6, 0)} position={[0, 0.04, 0]} rotation={[0, Math.PI / 4, 0]}><boxGeometry args={[0.3, 0.012, 0.3]} /></mesh>
    <mesh material={plainMat("#f3c64a", 0.4, 0.4)} position={[0.12, -0.02, 0.06]}><cylinderGeometry args={[0.006, 0.006, 0.12, 6]} /></mesh>
  </group>
);

export const Busts: React.FC = () => {
  const f = useCurrentFrame();
  const c = CHARS[Math.floor(f / POSES.length) % CHARS.length];
  const pose = POSES[f % POSES.length];
  const p = poseOf(c.id, pose);
  return (
    <AbsoluteFill style={{ background: "transparent" }}>
      <ThreeCanvas width={900} height={1100} gl={{ alpha: true, antialias: true, preserveDrawingBuffer: true }} camera={{ fov: 30, position: [0, 1.4, 2.4] }}>
        <CameraRig cam={{ pos: [0.1, 1.5, 1.8], target: [0, 1.4, 0], fov: 27 }} />
        <ambientLight intensity={0.55} />
        <hemisphereLight args={["#dfe8ff", "#3a2a20", 0.8]} />
        <directionalLight position={[1.5, 2.5, 2.5]} intensity={2.4} color="#fff3e0" />
        <directionalLight position={[-2, 1.8, -1.5]} intensity={1.6} color="#8fb8ff" />
        <directionalLight position={[-1.5, 1, 2]} intensity={0.6} color="#ffffff" />
        <group rotation={[0, -0.08, 0]}>
          <Human look={c.look} p={p} />
          {c.hat === "board" ? <Board /> : null}
        </group>
      </ThreeCanvas>
    </AbsoluteFill>
  );
};
