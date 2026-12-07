// 3D bust stills of our own characters, rendered on a transparent background.
// One frame per (character, pose). They are used as cut-outs in the map-ranking video.
import React from "react";
import { ThreeCanvas } from "@remotion/three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { HLook, HPose, Human, hRest, plainMat } from "./Real";
import { CameraRig } from "./Stage";

export type Char = { id: string; look: HLook; scale?: number; hat?: "board" };

export const CHARS: Char[] = [
  { id: "host", look: { skin: "#c99470", hair: "#141010", hairStyle: "short", top: "#cfe0f5", topStyle: "shirt", bottom: "#2a3550", bottomStyle: "pants", glasses: "#1a1a1a", stubble: "#2a1e18" } },
  { id: "assam", look: { skin: "#c99a72", hair: "#140c08", hairStyle: "bun", top: "#f1e4c4", topStyle: "blouse", bottom: "#f1e4c4", bottomStyle: "saree", pallu: "#b3121a", bindi: true, lip: "#a84a50" } },
  { id: "maharashtra", look: { skin: "#a8724a", hair: "#140c08", hairStyle: "short", top: "#f5f2ea", topStyle: "kurta", bottom: "#f5f2ea", bottomStyle: "dhoti", turban: "#f08a1c", moustache: "#1a1210" } },
  { id: "himachal", look: { skin: "#e0b48e", hair: "#2a1a10", hairStyle: "short", top: "#efece4", topStyle: "shirt", bottom: "#3a3a3a", bottomStyle: "pants", vest: "#6e1f2a", cap: "#2e6b3a", moustache: "#2a1a10" } },
  { id: "manipur", look: { skin: "#dcb48e", hair: "#120a08", hairStyle: "bun", top: "#f6e2ec", topStyle: "blouse", bottom: "#b8285e", bottomStyle: "saree", pallu: "#f2d0e0", lip: "#b0505a" } },
  { id: "goa", look: { skin: "#9a6a48", hair: "#120a06", hairStyle: "short", top: "#13a0a4", topStyle: "shirt", bottom: "#e8e0cc", bottomStyle: "shorts", stubble: "#22160e", shades: false } },
  { id: "tripura", look: { skin: "#c79a74", hair: "#120a08", hairStyle: "bob", top: "#ffffff", topStyle: "blouse", bottom: "#d63a2e", bottomStyle: "saree", pallu: "#f2c230", lip: "#b0505a" } },
  { id: "meghalaya", look: { skin: "#d4a882", hair: "#120a08", hairStyle: "bun", top: "#f4ecdc", topStyle: "blouse", bottom: "#7a2140", bottomStyle: "saree", pallu: "#e8c35a", lip: "#a84a50" } },
  { id: "kerala", look: { skin: "#8c5e3c", hair: "#0e0806", hairStyle: "bun", top: "#f8f2df", topStyle: "blouse", bottom: "#f8f2df", bottomStyle: "saree", pallu: "#d9a520", bindi: true, lip: "#8a3a40" } },
  { id: "nagaland", look: { skin: "#d8b088", hair: "#120a08", hairStyle: "short", top: "#1c1c1c", topStyle: "shirt", bottom: "#1c1c1c", bottomStyle: "pants", vest: "#c0201e" } },
  { id: "mizoram", look: { skin: "#e0bc98", hair: "#120a08", hairStyle: "bob", top: "#ffffff", topStyle: "blouse", bottom: "#1c1c1c", bottomStyle: "saree", pallu: "#d6243a", lip: "#c0505a" }, hat: "board" },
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
    p.handR = <Book c={["#c0392b", "#1f5fae", "#1c8a4a", "#7a3aa0"][id.length % 4]} />;
    if (id === "host") { p.armR = [-0.35, 1.9]; p.elbowR = -1.5; p.handR = undefined; }
  } else {
    p.smile = 0; p.mouth = 0.8; p.brow = 0.9; p.eyes = 1.15; p.headPitch = -0.08;
    p.armL = [-1.1, -0.3]; p.elbowL = -1.6; p.armR = [-1.1, 0.3]; p.elbowR = -1.6;
  }
  return p;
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
