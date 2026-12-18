import * as THREE from "three";
import React, { useMemo } from "react";
import { useThree } from "@react-three/fiber";
import { continueRender, delayRender, staticFile } from "remotion";

// Shared pieces for the GPS reels: maths, Earth with textures, stars, satellites, lines, pins, spheres, space-time grid, fonts.
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const seg = (t: number, a: number, b: number) => { const x = clamp((t - a) / (b - a)); return x * x * (3 - 2 * x); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export type V = [number, number, number];
export const v3 = (a: V) => new THREE.Vector3(...a);
export const L3 = (a: V, b: V, k: number): V => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
export const back = (x: number, s = 1.6) => { x = clamp(x) - 1; return 1 + (s + 1) * x ** 3 + s * x ** 2; };
export const rng = (seed: number) => { let s = seed % 2147483647; if (s <= 0) s += 2147483646; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; };

export const Stars: React.FC<{ n?: number; r?: number; size?: number }> = ({ n = 2500, r = 80, size = 0.18 }) => {
  const g = useMemo(() => { const q = rng(9); const pos: number[] = [];
    for (let i = 0; i < n; i++) { const u = q() * 2 - 1, th = q() * Math.PI * 2; const s = Math.sqrt(1 - u * u); pos.push(r * s * Math.cos(th), r * u, r * s * Math.sin(th)); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); return geo; }, [n, r]);
  return <points geometry={g}><pointsMaterial color="#ffffff" size={size} sizeAttenuation transparent opacity={0.85} /></points>;
};

// Earth textures load once; the frame is held until the textured Earth has been drawn (the canvas only draws on demand)
let TEX: THREE.Texture[] | null = null;
export const useEarthTex = (): THREE.Texture[] => {
  const [, force] = React.useState(0);
  const [h] = React.useState(() => delayRender("earth textures"));
  const done = React.useRef(false);
  const { advance } = useThree();
  React.useEffect(() => {
    if (TEX) { force((x) => x + 1); return; }
    const files = ["earth_atmos_2048.jpg", "earth_normal_2048.jpg", "earth_clouds_1024.png", "earth_lights_2048.png"];
    const loader = new THREE.TextureLoader(); const out: THREE.Texture[] = []; let n = 0;
    files.forEach((f, i) => loader.load(staticFile(`earth/${f}`), (tx) => { if (i === 0 || i === 3) tx.colorSpace = THREE.SRGBColorSpace; out[i] = tx; n++; if (n === files.length) { TEX = out; force((x) => x + 1); } }));
  }, []);
  React.useEffect(() => { if (TEX && !done.current) { done.current = true; requestAnimationFrame(() => { advance(performance.now()); requestAnimationFrame(() => { advance(performance.now()); continueRender(h); }); }); } });
  return TEX ?? [];
};
export const Earth: React.FC<{ rot: number; t: number; tilt?: [number, number] }> = ({ rot, t, tilt = [0, 0] }) => {
  const [day, normal, clouds, lights] = useEarthTex();
  const glow = useMemo(() => new THREE.ShaderMaterial({ transparent: true, side: THREE.BackSide, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: "varying vec3 vN; varying vec3 vP; void main(){ vN = normalize(normalMatrix*normal); vec4 mv = modelViewMatrix*vec4(position,1.0); vP = mv.xyz; gl_Position = projectionMatrix*mv; }",
    fragmentShader: "varying vec3 vN; varying vec3 vP; void main(){ float f = pow(1.0 - abs(dot(normalize(-vP), vN)), 2.2); gl_FragColor = vec4(0.25,0.6,1.0,1.0)*f*1.4; }" }), []);
  if (!day) return null;
  return (
    <group rotation={[tilt[0], 0, tilt[1]]}>
      <mesh rotation={[0, rot, 0]}><sphereGeometry args={[1, 96, 64]} /><meshStandardMaterial map={day} normalMap={normal} normalScale={new THREE.Vector2(0.6, 0.6)} emissiveMap={lights} emissive="#ffcc88" emissiveIntensity={0.6} roughness={0.85} metalness={0} /></mesh>
      <mesh rotation={[0, rot + t * 0.01, 0]}><sphereGeometry args={[1.012, 64, 48]} /><meshStandardMaterial map={clouds} transparent opacity={0.55} depthWrite={false} /></mesh>
      <mesh scale={1.12} material={glow}><sphereGeometry args={[1, 48, 32]} /></mesh>
    </group>
  );
};
export const Satellite: React.FC<{ s?: number; glow?: number; color?: string }> = ({ s = 0.13, glow = 0, color = "#38d8ff" }) => (
  <group scale={s}>
    <mesh><boxGeometry args={[0.7, 0.7, 1.0]} /><meshStandardMaterial color="#d8a838" metalness={0.85} roughness={0.32} emissive={color} emissiveIntensity={0.15 * glow} /></mesh>
    {[-1, 1].map((k) => <group key={k} position={[k * 1.45, 0, 0]}><mesh><boxGeometry args={[2.0, 0.05, 0.75]} /><meshStandardMaterial color="#1a3a8a" metalness={0.6} roughness={0.25} emissive="#2050c0" emissiveIntensity={0.35} /></mesh>
      <mesh position={[-k * 0.75, 0, 0]}><cylinderGeometry args={[0.04, 0.04, 0.5, 6]} /><meshStandardMaterial color="#cccccc" metalness={0.8} /></mesh></group>)}
    <mesh position={[0, 0, 0.62]} rotation={[Math.PI / 2, 0, 0]}><coneGeometry args={[0.32, 0.25, 16, 1, true]} /><meshStandardMaterial color="#e8e8e8" metalness={0.5} roughness={0.4} side={THREE.DoubleSide} /></mesh>
    <mesh><sphereGeometry args={[1.6, 16, 12]} /><meshBasicMaterial color={color} transparent opacity={0.12 * glow} depthWrite={false} /></mesh>
  </group>
);
export const Line: React.FC<{ pts: THREE.Vector3[]; color: string; opacity?: number; dashed?: boolean }> = ({ pts, color, opacity = 1, dashed }) => {
  const obj = useMemo(() => { const g = new THREE.BufferGeometry().setFromPoints(pts); const m = dashed ? new THREE.LineDashedMaterial({ color, dashSize: 0.12, gapSize: 0.08, transparent: true, opacity }) : new THREE.LineBasicMaterial({ color, transparent: true, opacity }); const l = new THREE.Line(g, m); if (dashed) l.computeLineDistances(); return l; }, [pts, color, opacity, dashed]);
  return <primitive object={obj} />;
};
export const look = (from: THREE.Vector3, to: THREE.Vector3) => { const o = new THREE.Object3D(); o.position.copy(from); o.lookAt(to); return o.quaternion.clone(); };
export const Pin: React.FC<{ at: THREE.Vector3; k: number; color?: string; s?: number }> = ({ at, k, color = "#ff3a5a", s = 0.06 }) => (k <= 0 ? null :
  <group position={at.clone().multiplyScalar(1.004)} quaternion={look(new THREE.Vector3(), at)} scale={s * back(k)}>
    <mesh position={[0, 0, 0.9]} rotation={[Math.PI / 2, 0, 0]}><sphereGeometry args={[0.45, 16, 12]} /><meshBasicMaterial color={color} toneMapped={false} /></mesh>
    <mesh position={[0, 0, 0.35]} rotation={[-Math.PI / 2, 0, 0]}><coneGeometry args={[0.32, 0.8, 16]} /><meshBasicMaterial color={color} toneMapped={false} /></mesh>
    <mesh><ringGeometry args={[0.6, 0.8, 32]} /><meshBasicMaterial color={color} transparent opacity={0.6} side={THREE.DoubleSide} toneMapped={false} /></mesh>
  </group>);
export const Sphere: React.FC<{ c: THREE.Vector3; r: number; color: string; k: number }> = ({ c, r, color, k }) => (k <= 0 ? null : <group position={c} scale={r * (0.15 + 0.85 * back(k, 1.2))}>
  <mesh><sphereGeometry args={[1, 64, 48]} /><meshBasicMaterial color={color} transparent opacity={0.1 * Math.min(1, k * 2)} depthWrite={false} side={THREE.DoubleSide} /></mesh>
  <mesh><sphereGeometry args={[1, 24, 16]} /><meshBasicMaterial color={color} wireframe transparent opacity={0.22 * Math.min(1, k * 2)} depthWrite={false} /></mesh>
</group>);
export const Warp: React.FC<{ k: number }> = ({ k }) => {
  const geo = useMemo(() => { const g = new THREE.PlaneGeometry(22, 22, 60, 60); g.rotateX(-Math.PI / 2); const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); const d = Math.hypot(x, z); p.setY(i, -3.2 / (1 + d * d * 0.18)); } g.computeVertexNormals(); return g; }, []);
  return k <= 0 ? null : <mesh geometry={geo} position={[0, -1.6, 0]}><meshBasicMaterial color="#38d8ff" wireframe transparent opacity={0.35 * k} /></mesh>;
};
export type Cam = { pos: V; target: V; fov: number };
export const Rig: React.FC<{ cam: Cam }> = ({ cam }) => {
  const { camera } = useThree();
  camera.position.set(...cam.pos); camera.lookAt(...cam.target);
  const c = camera as THREE.PerspectiveCamera; c.fov = cam.fov; c.near = 0.01; c.far = 400; c.updateProjectionMatrix();
  return null;
};
// an orbit ring of radius r, inclination inc (deg), ascending node raan (rad)
export const orbitPt = (r: number, inc: number, raan: number, nu: number) => new THREE.Vector3(Math.cos(nu) * r, 0, Math.sin(nu) * r).applyAxisAngle(new THREE.Vector3(1, 0, 0), inc * Math.PI / 180).applyAxisAngle(new THREE.Vector3(0, 1, 0), raan);
export const ring = (r: number, inc: number, raan: number) => Array.from({ length: 97 }, (_, i) => orbitPt(r, inc, raan, (i / 96) * Math.PI * 2));

const FONT_CSS = `
@font-face { font-family: 'Poppins'; font-weight: 700; src: url('${staticFile("fonts/Poppins-Bold.ttf")}'); }
@font-face { font-family: 'Poppins'; font-weight: 800; src: url('${staticFile("fonts/Poppins-ExtraBold.ttf")}'); }
@font-face { font-family: 'Poppins'; font-weight: 900; src: url('${staticFile("fonts/Poppins-Black.ttf")}'); }
@font-face { font-family: 'JetBrains Mono'; font-weight: 100 800; src: url('${staticFile("fonts/JetBrainsMono-VF.ttf")}'); }`;
let fontsReady: Promise<unknown> | null = null;
export const Fonts: React.FC = () => {
  const [h] = React.useState(() => delayRender("fonts"));
  React.useEffect(() => { if (!fontsReady) fontsReady = Promise.all(["700 40px Poppins", "800 40px Poppins", "900 40px Poppins", "700 40px 'JetBrains Mono'"].map((f) => document.fonts.load(f))); fontsReady.then(() => continueRender(h)); }, [h]);
  return <style>{FONT_CSS}</style>;
};
