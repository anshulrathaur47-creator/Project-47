import * as THREE from "three";
import React, { useMemo } from "react";
import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import { AbsoluteFill, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";

// "GPS kaise kaam karta hai": a 3D explainer with a Hindi voice-over (Kokoro, hm_omega). Real Earth textures, the GPS
// constellation (6 planes at 55°), signals at light speed, trilateration spheres -> circle -> two points, the 4th satellite for
// the clock, relativity (+38 µs/day), and 2D graphics: phone map, atomic clock, formula, drift map, follow card.
export const DURATION = 3112;
const FPS = 30;
const END = DURATION / FPS;

// ------------------------------------------------------------------ voice-over lines (start, duration from the TTS) and captions
const LS = [0.25, 6.48, 10.22, 17.19, 24.46, 31.06, 36.78, 44.85, 51.62, 56.07, 62.66, 69.68, 77.46, 86.99, 91.93, 99.38];
const LD = [5.93, 3.61, 6.83, 7.13, 6.45, 5.58, 7.93, 6.63, 4.31, 6.45, 6.88, 7.65, 9.39, 4.8, 7.31, 2.57];
const CAP = [
  "आपका फ़ोन बिना *इंटरनेट* के भी | जानता है कि आप दुनिया में | ठीक *कहाँ* खड़े हैं। | पर *कैसे?*",
  "इसका जवाब है, *GPS*। | यानी ग्लोबल पोज़िशनिंग सिस्टम।",
  "धरती से करीब | *20,000 किलोमीटर* ऊपर, | *31 सैटेलाइट* लगातार | धरती का चक्कर लगा रहे हैं।",
  "हर सैटेलाइट में एक | *एटॉमिक घड़ी* है, | इतनी सटीक कि हज़ारों साल में | मुश्किल से *1 सेकंड* का फ़र्क आए।",
  "ये सैटेलाइट हर पल | एक *सिग्नल* भेजते हैं। | मैं कौन हूँ, मैं कहाँ हूँ, | और ये सिग्नल *किस समय* निकला।",
  "सिग्नल *रोशनी की रफ़्तार* से चलता है, | यानी लगभग | *3 लाख km* प्रति सेकंड।",
  "आपका फ़ोन देखता है कि | सिग्नल को पहुँचने में | कितना *समय* लगा। | समय को *रफ़्तार* से गुणा करो, | और *दूरी* मिल जाती है।",
  "एक सैटेलाइट से बस इतना | पता चलता है कि | आप उससे कितनी दूर हैं, | यानी एक बड़े *गोले* पर कहीं भी।",
  "*दूसरा* सैटेलाइट जोड़ो, | तो दो गोले मिलकर | एक *घेरा* बनाते हैं।",
  "*तीसरा* सैटेलाइट उस घेरे को | सिर्फ़ *दो पॉइंट* पर काटता है, | और उनमें से एक | *धरती* पर होता है।",
  "और *चौथा* सैटेलाइट | फ़ोन की *घड़ी की गलती* ठीक करता है। | इसीलिए कम से कम | *चार सैटेलाइट* चाहिए।",
  "पर एक *ट्विस्ट* है। | *आइंस्टीन* के मुताबिक, | ऊपर सैटेलाइट की घड़ियाँ हर दिन | करीब *38 माइक्रोसेकंड* तेज़ चलती हैं।",
  "अगर इसे ठीक न करें, | तो GPS हर दिन | करीब *10 किलोमीटर* गलत हो जाए। | इसलिए इन घड़ियों को पहले से | थोड़ा *धीमा* सेट किया जाता है।",
  "*नतीजा?* | आपका फ़ोन कुछ ही *मीटर* के अंदर | बता देता है कि आप कहाँ हैं।",
  "और मज़े की बात, | GPS सिर्फ़ *सुनता* है, | कुछ भेजता नहीं। | इसलिए लोकेशन के लिए | *इंटरनेट* की ज़रूरत ही नहीं।",
  "ऐसी ही साइंस की बातों के लिए | *फ़ॉलो* करो।",
];
type W = { t: string; s: number; k: boolean };
const PHRASES: { words: W[]; end: number }[] = (() => {
  const out: { words: W[]; end: number }[] = [];
  CAP.forEach((line, li) => {
    const parts = line.split("|").map((p) => p.trim().split(/\s+/).filter(Boolean));
    const all = parts.flat(); const wt = all.map((w) => Math.max(2, w.replace(/\*/g, "").length) + 1.5); const tot = wt.reduce((a, b) => a + b, 0);
    let t = LS[li], i = 0;
    parts.forEach((ws) => { const words: W[] = []; ws.forEach((w) => { words.push({ t: w.replace(/\*/g, ""), s: t, k: w.includes("*") }); t += (LD[li] * wt[i++]) / tot; }); out.push({ words, end: t }); });
  });
  return out;
})();

// ------------------------------------------------------------------ maths
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const seg = (t: number, a: number, b: number) => { const x = clamp((t - a) / (b - a)); return x * x * (3 - 2 * x); };
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
type V = [number, number, number];
const v3 = (a: V) => new THREE.Vector3(...a);
const L3 = (a: V, b: V, k: number): V => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const back = (x: number, s = 1.6) => { x = clamp(x) - 1; return 1 + (s + 1) * x ** 3 + s * x ** 2; };

// ------------------------------------------------------------------ the world: Earth radius 1, GPS orbit radius 4.17
const R_ORB = 4.17;
const INDIA_LOCAL = new THREE.Vector3(0.191, 0.391, -0.9).normalize();   // lat 23° N, lon 78° E on the texture
const LOCK = -2.93;                                                          // Earth rotation that turns India to face +z
const earthRot = (t: number) => t < 44.5 ? LOCK + 0.06 * (t - 44.5) : t < 70 ? LOCK : t < 86.5 ? LOCK + 0.45 * Math.sin(Math.PI * (t - 70) / 16.5) : LOCK;
const userP = (t: number) => INDIA_LOCAL.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), earthRot(t));
const P0 = INDIA_LOCAL.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), LOCK);   // where the user is during trilateration
const satFor = (off: V) => P0.clone().add(v3(off)).normalize().multiplyScalar(R_ORB);
const SATS = [satFor([-1.25, 0.75, 0.1]), satFor([1.3, 0.55, 0.2]), satFor([0.15, -1.15, 0.6]), satFor([0.35, 1.45, -0.4])];
const SCOL = ["#38d8ff", "#ff4fd8", "#ffd23a", "#5dff8a"];
const RAD = SATS.map((s) => s.distanceTo(P0));
// circle where spheres 1 and 2 meet; the second point where all three meet
const CIRC = (() => { const d = SATS[1].distanceTo(SATS[0]); const u = SATS[1].clone().sub(SATS[0]).normalize(); const a = (d * d + RAD[0] ** 2 - RAD[1] ** 2) / (2 * d);
  return { c: SATS[0].clone().add(u.clone().multiplyScalar(a)), u, r: Math.sqrt(Math.max(0, RAD[0] ** 2 - a * a)) }; })();
const MIRROR = (() => { const n = SATS[1].clone().sub(SATS[0]).cross(SATS[2].clone().sub(SATS[0])).normalize(); return P0.clone().sub(n.clone().multiplyScalar(2 * P0.clone().sub(SATS[0]).dot(n))); })();
// the constellation: 6 planes, 55° inclination, 5 satellites each, plus one spare
const constellation = (t: number): THREE.Vector3[] => {
  const out: THREE.Vector3[] = [];
  for (let k = 0; k < 6; k++) for (let j = 0; j < (k === 0 ? 6 : 5); j++) {
    const nu = j * (2 * Math.PI / (k === 0 ? 6 : 5)) + k * 0.26 + t * 0.12;
    const p = new THREE.Vector3(Math.cos(nu) * R_ORB, 0, Math.sin(nu) * R_ORB).applyAxisAngle(new THREE.Vector3(1, 0, 0), 55 * Math.PI / 180).applyAxisAngle(new THREE.Vector3(0, 1, 0), k * Math.PI / 3);
    out.push(p);
  }
  return out;
};
const orbitPts = (k: number) => Array.from({ length: 97 }, (_, i) => { const nu = (i / 96) * Math.PI * 2; return new THREE.Vector3(Math.cos(nu) * R_ORB, 0, Math.sin(nu) * R_ORB).applyAxisAngle(new THREE.Vector3(1, 0, 0), 55 * Math.PI / 180).applyAxisAngle(new THREE.Vector3(0, 1, 0), k * Math.PI / 3); });

// ------------------------------------------------------------------ 3D pieces
const Stars: React.FC = () => {
  const g = useMemo(() => { const r = (s: number) => { s = Math.sin(s) * 43758.5453; return s - Math.floor(s); }; const pos: number[] = [];
    for (let i = 0; i < 2500; i++) { const u = r(i * 1.3) * 2 - 1, th = r(i * 7.7) * Math.PI * 2, rr = 80; const q = Math.sqrt(1 - u * u); pos.push(rr * q * Math.cos(th), rr * u, rr * q * Math.sin(th)); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); return geo; }, []);
  return <points geometry={g}><pointsMaterial color="#ffffff" size={0.18} sizeAttenuation transparent opacity={0.85} /></points>;
};
// load the Earth textures once and hold the frame until they are in (Remotion's delayRender)
let TEX: THREE.Texture[] | null = null;
const useEarthTex = (): THREE.Texture[] => {
  const [, force] = React.useState(0);
  const [h] = React.useState(() => delayRender("earth textures"));
  const done = React.useRef(false);
  const { advance } = useThree();   // the canvas only draws when Remotion asks, so draw once more after the textures arrive
  React.useEffect(() => {
    if (TEX) { force((x) => x + 1); return; }
    const files = ["earth_atmos_2048.jpg", "earth_normal_2048.jpg", "earth_clouds_1024.png", "earth_lights_2048.png"];
    const loader = new THREE.TextureLoader(); const out: THREE.Texture[] = []; let n = 0;
    files.forEach((f, i) => loader.load(staticFile(`earth/${f}`), (tx) => { if (i === 0 || i === 3) tx.colorSpace = THREE.SRGBColorSpace; out[i] = tx; n++; if (n === files.length) { TEX = out; force((x) => x + 1); } }));
  }, []);
  // release the frame only after the textured Earth has been committed and drawn
  React.useEffect(() => { if (TEX && !done.current) { done.current = true; requestAnimationFrame(() => { advance(performance.now()); requestAnimationFrame(() => { advance(performance.now()); continueRender(h); }); }); } });
  return TEX ?? [];
};
const Earth: React.FC<{ t: number }> = ({ t }) => {
  const [day, normal, clouds, lights] = useEarthTex();
  const glow = useMemo(() => new THREE.ShaderMaterial({ transparent: true, side: THREE.BackSide, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: "varying vec3 vN; varying vec3 vP; void main(){ vN = normalize(normalMatrix*normal); vec4 mv = modelViewMatrix*vec4(position,1.0); vP = mv.xyz; gl_Position = projectionMatrix*mv; }",
    fragmentShader: "varying vec3 vN; varying vec3 vP; void main(){ float f = pow(1.0 - abs(dot(normalize(-vP), vN)), 2.2); gl_FragColor = vec4(0.25,0.6,1.0,1.0)*f*1.4; }" }), []);
  const rot = earthRot(t);
  if (!day) return null;
  return (
    <group>
      <mesh rotation={[0, rot, 0]}><sphereGeometry args={[1, 96, 64]} /><meshStandardMaterial map={day} normalMap={normal} normalScale={new THREE.Vector2(0.6, 0.6)} emissiveMap={lights} emissive="#ffcc88" emissiveIntensity={0.6} roughness={0.85} metalness={0} /></mesh>
      <mesh rotation={[0, rot + t * 0.01, 0]}><sphereGeometry args={[1.012, 64, 48]} /><meshStandardMaterial map={clouds} transparent opacity={0.55} depthWrite={false} /></mesh>
      <mesh scale={1.12} material={glow}><sphereGeometry args={[1, 48, 32]} /></mesh>
    </group>
  );
};
const Satellite: React.FC<{ s?: number; glow?: number; color?: string }> = ({ s = 0.13, glow = 0, color = "#38d8ff" }) => (
  <group scale={s}>
    <mesh><boxGeometry args={[0.7, 0.7, 1.0]} /><meshStandardMaterial color="#d8a838" metalness={0.85} roughness={0.32} emissive={color} emissiveIntensity={0.15 * glow} /></mesh>
    {[-1, 1].map((k) => <group key={k} position={[k * 1.45, 0, 0]}><mesh><boxGeometry args={[2.0, 0.05, 0.75]} /><meshStandardMaterial color="#1a3a8a" metalness={0.6} roughness={0.25} emissive="#2050c0" emissiveIntensity={0.35} /></mesh>
      <mesh position={[-k * 0.75, 0, 0]}><cylinderGeometry args={[0.04, 0.04, 0.5, 6]} /><meshStandardMaterial color="#cccccc" metalness={0.8} /></mesh></group>)}
    <mesh position={[0, 0, 0.62]} rotation={[Math.PI / 2, 0, 0]}><coneGeometry args={[0.32, 0.25, 16, 1, true]} /><meshStandardMaterial color="#e8e8e8" metalness={0.5} roughness={0.4} side={THREE.DoubleSide} /></mesh>
    <mesh><sphereGeometry args={[1.6, 16, 12]} /><meshBasicMaterial color={color} transparent opacity={0.12 * glow} depthWrite={false} /></mesh>
  </group>
);
const Line: React.FC<{ pts: THREE.Vector3[]; color: string; opacity?: number; dashed?: boolean }> = ({ pts, color, opacity = 1, dashed }) => {
  const obj = useMemo(() => { const g = new THREE.BufferGeometry().setFromPoints(pts); const m = dashed ? new THREE.LineDashedMaterial({ color, dashSize: 0.12, gapSize: 0.08, transparent: true, opacity }) : new THREE.LineBasicMaterial({ color, transparent: true, opacity }); const l = new THREE.Line(g, m); if (dashed) l.computeLineDistances(); return l; }, [pts, color, opacity, dashed]);
  return <primitive object={obj} />;
};
const look = (from: THREE.Vector3, to: THREE.Vector3) => { const o = new THREE.Object3D(); o.position.copy(from); o.lookAt(to); return o.quaternion.clone(); };
const Pin: React.FC<{ at: THREE.Vector3; k: number; color?: string }> = ({ at, k, color = "#ff3a5a" }) => (k <= 0 ? null :
  <group position={at.clone().multiplyScalar(1.004)} quaternion={look(new THREE.Vector3(), at)} scale={0.06 * back(k)}>
    <mesh position={[0, 0, 0.9]} rotation={[Math.PI / 2, 0, 0]}><sphereGeometry args={[0.45, 16, 12]} /><meshBasicMaterial color={color} toneMapped={false} /></mesh>
    <mesh position={[0, 0, 0.35]} rotation={[-Math.PI / 2, 0, 0]}><coneGeometry args={[0.32, 0.8, 16]} /><meshBasicMaterial color={color} toneMapped={false} /></mesh>
    <mesh><ringGeometry args={[0.6, 0.8, 32]} /><meshBasicMaterial color={color} transparent opacity={0.6} side={THREE.DoubleSide} toneMapped={false} /></mesh>
  </group>);
const Sphere: React.FC<{ c: THREE.Vector3; r: number; color: string; k: number }> = ({ c, r, color, k }) => (k <= 0 ? null : <group position={c} scale={r * (0.15 + 0.85 * back(k, 1.2))}>
  <mesh><sphereGeometry args={[1, 64, 48]} /><meshBasicMaterial color={color} transparent opacity={0.1 * Math.min(1, k * 2)} depthWrite={false} side={THREE.DoubleSide} /></mesh>
  <mesh><sphereGeometry args={[1, 24, 16]} /><meshBasicMaterial color={color} wireframe transparent opacity={0.22 * Math.min(1, k * 2)} depthWrite={false} /></mesh>
</group>);
// space-time grid bent by the Earth (relativity beat)
const Warp: React.FC<{ k: number }> = ({ k }) => {
  const geo = useMemo(() => { const g = new THREE.PlaneGeometry(22, 22, 60, 60); g.rotateX(-Math.PI / 2); const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); const d = Math.hypot(x, z); p.setY(i, -3.2 / (1 + d * d * 0.18)); } g.computeVertexNormals(); return g; }, []);
  return k <= 0 ? null : <mesh geometry={geo} position={[0, -1.6, 0]}><meshBasicMaterial color="#38d8ff" wireframe transparent opacity={0.35 * k} /></mesh>;
};

// ------------------------------------------------------------------ camera per beat
type Cam = { pos: V; target: V; fov: number };
function camAt(t: number): Cam {
  const k = (a: number, b: number) => seg(t, a, b);
  const P = userP(t);
  if (t < LS[1]) { const z = k(4.0, 6.4); const pp: V = [P.x, P.y, P.z]; return { pos: L3([P.x * 2.3, P.y * 2.3, P.z * 2.3], [0.6, 1.0, 9.0], z), target: L3(pp, [0, 0, 0], z), fov: 40 }; }
  if (t < LS[2]) return { pos: L3([0.6, 1.0, 9.0], [1.2, 1.6, 6.5], k(LS[1], LS[2])), target: [0, 0, 0], fov: 40 };
  if (t < LS[3]) return { pos: L3([1.0, 4.5, 22], [-4, 8, 19], k(LS[2], LS[3])), target: [0, 0, 0], fov: 46 };
  if (t < LS[4]) { const s = SATS[0]; return { pos: L3([s.x + 1.6, s.y + 0.6, s.z + 2.2], [s.x + 0.9, s.y + 0.3, s.z + 1.4], k(LS[3], LS[4])), target: [s.x, s.y, s.z], fov: 38 }; }
  if (t < LS[6]) { const s = SATS[0]; const m = s.clone().add(P).multiplyScalar(0.5); return { pos: [m.x + 2.6, m.y + 1.2, m.z + 5.2], target: [m.x, m.y, m.z], fov: 44 }; }
  if (t < LS[7]) return { pos: [P.x * 1.8 + 0.5, P.y * 1.8 + 0.3, P.z * 1.8 + 1.2], target: [P.x, P.y, P.z], fov: 40 };
  if (t < LS[11]) return { pos: L3([1.5, 2.2, 13.5], [0.8, 1.6, 12.0], k(LS[7], LS[11])), target: [0.1, 0.6, 0.6], fov: 48 };
  if (t < LS[12]) return { pos: L3([0, 3.5, 15], [6, 4.5, 13], k(LS[11], LS[12])), target: [0, -0.5, 0], fov: 46 };
  if (t < LS[13]) return { pos: [-2.5, 1.8, 10.5], target: [0, 0.4, 0], fov: 44 };
  if (t < LS[14]) { const z = k(LS[13], LS[13] + 2.6); return { pos: L3([0.5, 1.6, 9], [P.x * 1.18, P.y * 1.18 + 0.02, P.z * 1.18], z), target: L3([0, 0, 0], [P.x, P.y, P.z], z), fov: 40 }; }
  return { pos: [0.4, 1.2, 8.5], target: [0, 0, 0], fov: 40 };
}
const Rig: React.FC<{ cam: Cam }> = ({ cam }) => {
  const { camera } = useThree();
  camera.position.set(...cam.pos); camera.lookAt(...cam.target);
  (camera as THREE.PerspectiveCamera).fov = cam.fov; (camera as THREE.PerspectiveCamera).near = 0.01; (camera as THREE.PerspectiveCamera).far = 300; camera.updateProjectionMatrix();
  return null;
};

const Scene: React.FC<{ t: number }> = ({ t }) => {
  const P = userP(t);
  const sats = constellation(t);
  const showConst = t >= LS[1] && t < LS[3] + 0.5 || (t >= LS[11] && t < LS[13]);
  const tri = t >= LS[7] && t < LS[11];
  const sigSat = SATS[0];
  // a pulse from satellite 1 to the user (repeats), fast when "light speed"
  const pulseK = t >= LS[4] && t < LS[7] ? ((t - LS[4]) * (t > LS[5] ? 1.3 : 0.55)) % 1 : -1;
  const pulsePos = pulseK >= 0 ? sigSat.clone().lerp(P, pulseK) : null;
  return (
    <>
      <Rig cam={camAt(t)} />
      <ambientLight intensity={0.25} />
      <directionalLight position={[6, 3, 9]} intensity={3.4} color="#fff4e0" />
      <Stars />
      <Earth t={t} />
      {/* constellation with orbit rings */}
      {showConst ? <>
        {[0, 1, 2, 3, 4, 5].map((k) => <Line key={"o" + k} pts={orbitPts(k)} color="#5ab8ff" opacity={0.35 * seg(t, LS[2], LS[2] + 1.2) + (t > LS[11] ? 0.25 : 0)} />)}
        {sats.map((p, i) => { const kk = seg(t, LS[2] + 0.4 + i * 0.07, LS[2] + 0.8 + i * 0.07); return kk > 0 || t > LS[11] ? <group key={"s" + i} position={p} quaternion={look(p, new THREE.Vector3())} scale={t > LS[11] ? 1 : back(kk)}><Satellite s={0.16} glow={0.6} /></group> : null; })}
        {t < LS[3] ? <Line pts={[P.clone().multiplyScalar(1.01), sats[3]]} color="#ffd23a" opacity={seg(t, LS[2] + 1.5, LS[2] + 2.2)} dashed /> : null}
      </> : null}
      {/* close on one satellite (atomic clock), then its signal */}
      {t >= LS[3] && t < LS[7] ? <group position={sigSat} quaternion={look(sigSat, P)}><Satellite s={0.22} glow={t >= LS[4] ? 1 : 0.3} /></group> : null}
      {t >= LS[4] && t < LS[6] ? [0, 1, 2].map((j) => { const u = ((t - LS[4]) * 0.6 + j / 3) % 1; return <mesh key={"wv" + j} position={sigSat} scale={0.2 + u * 3.2}><sphereGeometry args={[1, 32, 24]} /><meshBasicMaterial color="#38d8ff" transparent opacity={0.25 * (1 - u)} depthWrite={false} wireframe /></mesh>; }) : null}
      {pulsePos ? <>
        <mesh position={pulsePos}><sphereGeometry args={[0.07, 16, 12]} /><meshBasicMaterial color="#aaf4ff" toneMapped={false} /></mesh>
        <Line pts={[sigSat, pulsePos]} color="#38d8ff" opacity={0.9} />
      </> : null}
      <Pin at={P} k={t >= 4.6 && t < LS[1] + 0.3 ? 1 : seg(t, LS[4] + 1.0, LS[4] + 1.5) * (t < LS[11] ? 1 : 0) + (t >= LS[13] ? 1 : 0)} color={t >= LS[9] + 3.5 ? "#5dff8a" : "#ff3a5a"} />
      {/* trilateration: spheres, the circle, two points, the fourth */}
      {tri ? <>
        {SATS.map((s, i) => { const on = seg(t, [LS[7] + 0.4, LS[8] + 0.2, LS[9] + 0.2, LS[10] + 0.8][i], [LS[7] + 1.6, LS[8] + 1.4, LS[9] + 1.4, LS[10] + 2.0][i]);
          return on > 0 ? <group key={"ts" + i}>
            <group position={s} quaternion={look(s, P0)}><Satellite s={0.2} glow={1} color={SCOL[i]} /></group>
            <Line pts={[s, P0]} color={SCOL[i]} opacity={0.6 * on} dashed />
            <Sphere c={s} r={RAD[i]} color={SCOL[i]} k={on} />
          </group> : null; })}
        {t > LS[8] + 1.6 ? <mesh position={CIRC.c} quaternion={new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), CIRC.u)}><torusGeometry args={[CIRC.r, 0.025, 8, 128, Math.PI * 2 * seg(t, LS[8] + 1.6, LS[8] + 2.8)]} /><meshBasicMaterial color="#ffffff" toneMapped={false} /></mesh> : null}
        {t > LS[9] + 2.0 ? [P0, MIRROR].map((q, i) => <mesh key={"pt" + i} position={q} scale={0.09 * back(seg(t, LS[9] + 2.0 + i * 0.2, LS[9] + 2.5 + i * 0.2)) * (i === 1 && t > LS[9] + 4.0 ? 1 - 0.6 * seg(t, LS[9] + 4.0, LS[9] + 4.8) : 1)}><sphereGeometry args={[1, 16, 12]} /><meshBasicMaterial color={i === 0 ? "#5dff8a" : "#ff4040"} toneMapped={false} /></mesh>) : null}
      </> : null}
      <Warp k={seg(t, LS[11] + 1.2, LS[11] + 2.5) * (1 - seg(t, LS[12] - 0.3, LS[12] + 0.4))} />
    </>
  );
};

// ------------------------------------------------------------------ 2D graphics
const C = { cyan: "#38d8ff", pink: "#ff4fd8", yellow: "#ffd23a", green: "#5dff8a", red: "#ff4a5a", ink: "#ffffff", dim: "rgba(255,255,255,0.65)" };
const DEV = "'Noto Sans Devanagari', 'Poppins', sans-serif";
const pop = (t: number, at: number, d = 0.35): React.CSSProperties => { const k = clamp((t - at) / d); return { opacity: clamp(k * 3), transform: `scale(${0.4 + 0.6 * back(k)})` }; };
const Card: React.FC<{ style?: React.CSSProperties; children?: React.ReactNode }> = ({ style, children }) => (
  <div style={{ background: "rgba(8,14,32,0.82)", border: "2px solid rgba(90,184,255,0.55)", borderRadius: 28, boxShadow: "0 0 40px rgba(56,216,255,0.25), 0 20px 50px rgba(0,0,0,0.5)", color: C.ink, fontFamily: DEV, ...style }}>{children}</div>
);
const Phone: React.FC<{ t: number; acc?: number; drift?: number; wifiOff?: boolean; style?: React.CSSProperties; children?: React.ReactNode }> = ({ t, acc = 0, drift = 0, wifiOff, style, children }) => (
  <div style={{ position: "absolute", width: 440, height: 900, borderRadius: 64, background: "#0d0f16", padding: 14, boxSizing: "border-box", boxShadow: "0 40px 90px rgba(0,0,0,0.6), 0 0 60px rgba(56,216,255,0.25)", ...style }}>
    <div style={{ width: "100%", height: "100%", borderRadius: 52, overflow: "hidden", position: "relative", background: "#e8e2d4" }}>
      <svg width={412} height={872} viewBox="0 0 412 872" style={{ position: "absolute", left: 0, top: 0 }}>
        <rect width={412} height={872} fill="#ece6d8" />
        <path d="M-20 520 C 90 470, 160 600, 260 540 S 430 470, 460 520 L 460 590 C 400 560, 300 620, 230 610 S 60 560, -20 600 Z" fill="#9fd0f0" />
        <rect x={250} y={140} width={130} height={120} rx={14} fill="#bfe3a8" />
        {[90, 220, 360, 700, 800].map((y) => <rect key={y} x={0} y={y} width={412} height={16} fill="#ffffff" />)}
        {[70, 200, 330].map((x) => <rect key={x} x={x} y={0} width={16} height={872} fill="#ffffff" />)}
        <path d="M0 300 L412 420" stroke="#ffd27a" strokeWidth={22} />
        {[[30, 120, 120, 70], [100, 240, 80, 90], [230, 650, 110, 90], [40, 640, 120, 60], [250, 300, 90, 80]].map(([x, y, w, h], i) => <rect key={i} x={x} y={y} width={w} height={h} rx={8} fill="#ddd5c4" />)}
      </svg>
      {/* the blue dot (and how far off it would drift) */}
      <div style={{ position: "absolute", left: 206 - 14 + drift * 150, top: 436 - 14 - drift * 260, width: 28, height: 28, borderRadius: 14, background: drift > 0.05 ? C.red : "#1a73e8", border: "4px solid #fff", boxShadow: "0 0 0 8px rgba(26,115,232,0.25)" }} />
      {acc > 0 ? <div style={{ position: "absolute", left: 206 - 70 * acc, top: 436 - 70 * acc, width: 140 * acc, height: 140 * acc, borderRadius: "50%", background: "rgba(26,115,232,0.18)", border: "2px solid rgba(26,115,232,0.6)" }} /> : null}
      <div style={{ position: "absolute", left: 206 - 20 + (0.25 + 0.75 * Math.sin(t * 4)) * 0, top: 436 - 20, width: 40, height: 40, borderRadius: 20, border: "3px solid rgba(26,115,232,0.5)", transform: `scale(${1 + ((t * 0.8) % 1) * 1.8})`, opacity: 1 - ((t * 0.8) % 1) }} />
      <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 60, background: "rgba(0,0,0,0.75)", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 34px", color: "#fff", fontFamily: "sans-serif", fontWeight: 700, fontSize: 22 }}>
        <span>9:41</span>
        <span style={{ display: "flex", gap: 10, alignItems: "center" }}>{wifiOff ? <svg width={30} height={24} viewBox="0 0 24 20"><path d="M2 7a15 15 0 0120 0M5.5 10.5a10 10 0 0113 0M9 14a5 5 0 016 0" fill="none" stroke="#888" strokeWidth={2} strokeLinecap="round" /><circle cx={12} cy={17.5} r={1.6} fill="#888" /><path d="M3 2l18 16" stroke={C.red} strokeWidth={2.6} strokeLinecap="round" /></svg> : null}<span>GPS</span></span>
      </div>
      {children}
    </div>
  </div>
);
const Big: React.FC<{ t: number; at: number; until: number; children: React.ReactNode; top?: number }> = ({ t, at, until, children, top = 210 }) => (t < at || t > until ? null :
  <div style={{ position: "absolute", top, left: 40, right: 40, display: "flex", justifyContent: "center", ...pop(t, at), opacity: clamp((t - at) * 4) * (1 - clamp((t - until + 0.25) * 4)) }}>{children}</div>);

const Graphics: React.FC<{ t: number }> = ({ t }) => {
  const k = (a: number, b: number) => seg(t, a, b);
  const ns = Math.floor((t * 1e9) % 1e9).toString().padStart(9, "0");
  return (
    <>
      {/* 0: the phone knows where you are, without internet */}
      {t < LS[1] - 0.2 ? <div style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, opacity: 1 - k(4.2, 6.2), transform: `scale(${1 - 0.5 * k(4.2, 6.2)})` }}>
        <Phone t={t} wifiOff style={{ left: 320, top: 210, transform: `rotate(${-4 + 2 * Math.sin(t)}deg)` }} />
        <div style={{ position: "absolute", left: 120, top: 330, ...pop(t, 1.0) }}><Card style={{ padding: "16px 26px", fontSize: 40, fontWeight: 800, color: C.red }}>✗ No Internet</Card></div>
        <div style={{ position: "absolute", right: 90, top: 760, ...pop(t, 4.1) }}><span style={{ fontFamily: "sans-serif", fontWeight: 900, fontSize: 200, color: C.yellow, textShadow: "0 0 40px rgba(255,210,58,0.8)" }}>?</span></div>
      </div> : null}
      {/* 1: GPS title */}
      <Big t={t} at={LS[1] + 0.6} until={LS[2]} top={230}>
        <div style={{ textAlign: "center" }}>
          <div style={{ fontFamily: "'Poppins', sans-serif", fontWeight: 900, fontSize: 210, letterSpacing: 18, color: "#fff", textShadow: "0 0 50px rgba(56,216,255,0.9), 0 0 120px rgba(56,216,255,0.5)", lineHeight: 1 }}>GPS</div>
          <div style={{ marginTop: 14, fontFamily: "'Poppins', sans-serif", fontWeight: 700, fontSize: 40, letterSpacing: 6, color: C.cyan }}>GLOBAL POSITIONING SYSTEM</div>
        </div>
      </Big>
      {/* 2: 20,000 km, 31 satellites */}
      <Big t={t} at={LS[2] + 1.6} until={LS[3]} top={190}>
        <div style={{ display: "flex", gap: 24 }}>
          <Card style={{ padding: "18px 28px", textAlign: "center" }}><div style={{ fontFamily: "'Poppins', sans-serif", fontWeight: 900, fontSize: 64, color: C.yellow }}>{Math.round(20200 * k(LS[2] + 1.6, LS[2] + 2.8)).toLocaleString("en-IN")}</div><div style={{ fontSize: 30, color: C.dim }}>km ऊपर</div></Card>
          <Card style={{ padding: "18px 28px", textAlign: "center" }}><div style={{ fontFamily: "'Poppins', sans-serif", fontWeight: 900, fontSize: 64, color: C.cyan }}>{Math.round(31 * k(LS[2] + 3.0, LS[2] + 4.2))}</div><div style={{ fontSize: 30, color: C.dim }}>सैटेलाइट</div></Card>
        </div>
      </Big>
      {/* 3: atomic clock */}
      <Big t={t} at={LS[3] + 0.8} until={LS[4]} top={180}>
        <Card style={{ padding: "26px 34px", textAlign: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 22, justifyContent: "center" }}>
            <svg width={90} height={90} viewBox="-50 -50 100 100">{[0, 60, 120].map((a) => <ellipse key={a} rx={44} ry={16} fill="none" stroke={C.cyan} strokeWidth={4} transform={`rotate(${a + t * 40})`} />)}<circle r={9} fill={C.yellow} /></svg>
            <div style={{ fontSize: 40, fontWeight: 800 }}>एटॉमिक घड़ी</div>
          </div>
          <div style={{ marginTop: 14, fontFamily: "'JetBrains Mono', monospace", fontWeight: 700, fontSize: 52, color: C.green, letterSpacing: 2 }}>12:00:0{Math.floor(t % 10)}.<span style={{ color: C.yellow }}>{ns}</span></div>
          <div style={{ marginTop: 10, fontSize: 32, color: C.dim, opacity: k(LS[3] + 3.5, LS[3] + 4.0) }}>हज़ारों साल में ± 1 सेकंड</div>
        </Card>
      </Big>
      {/* 4: what the signal says */}
      {t >= LS[4] + 1.4 && t < LS[5] ? <div style={{ position: "absolute", left: 60, top: 190, display: "flex", flexDirection: "column", gap: 18 }}>
        {[["मैं कौन", "सैटेलाइट 07", C.cyan, 2.6], ["मैं कहाँ", "x, y, z ऑर्बिट", C.pink, 3.6], ["कब निकला", "12:00:00.000000", C.yellow, 4.6]].map(([a, b, c, d]) => (
          <div key={a as string} style={pop(t, LS[4] + (d as number))}><Card style={{ padding: "14px 24px", fontSize: 34, display: "flex", gap: 16, alignItems: "center", borderColor: c as string }}><span style={{ color: c as string, fontWeight: 800 }}>{a}:</span><span style={{ fontFamily: "'JetBrains Mono', monospace" }}>{b}</span></Card></div>))}
      </div> : null}
      {/* 5: light speed */}
      <Big t={t} at={LS[5] + 2.2} until={LS[6]} top={200}>
        <Card style={{ padding: "18px 34px", textAlign: "center" }}><div style={{ fontFamily: "'Poppins', sans-serif", fontWeight: 900, fontSize: 76, color: C.yellow }}>3,00,000 km/s</div><div style={{ fontSize: 32, color: C.dim }}>रोशनी की रफ़्तार</div></Card>
      </Big>
      {/* 6: distance = speed x time */}
      <Big t={t} at={LS[6] + 3.0} until={LS[7]} top={190}>
        <Card style={{ padding: "22px 30px", textAlign: "center" }}>
          <div style={{ fontSize: 50, fontWeight: 900 }}><span style={{ color: C.green }}>दूरी</span> = <span style={{ color: C.yellow }}>रफ़्तार</span> × <span style={{ color: C.cyan }}>समय</span></div>
          <div style={{ marginTop: 14, fontFamily: "'JetBrains Mono', monospace", fontSize: 38, opacity: k(LS[6] + 5.0, LS[6] + 5.6) }}>3,00,000 × 0.067 s ≈ <span style={{ color: C.green, fontWeight: 800 }}>20,100 km</span></div>
        </Card>
      </Big>
      {/* 7-10: trilateration labels */}
      <Big t={t} at={LS[7] + 4.6} until={LS[8]} top={200}><Card style={{ padding: "14px 26px", fontSize: 40, fontWeight: 800, color: C.cyan }}>1 सैटेलाइट = एक गोला</Card></Big>
      <Big t={t} at={LS[8] + 2.6} until={LS[9]} top={200}><Card style={{ padding: "14px 26px", fontSize: 40, fontWeight: 800, color: C.pink }}>2 सैटेलाइट = एक घेरा</Card></Big>
      <Big t={t} at={LS[9] + 2.4} until={LS[10]} top={200}><Card style={{ padding: "14px 26px", fontSize: 40, fontWeight: 800, color: C.yellow }}>3 सैटेलाइट = 2 पॉइंट</Card></Big>
      <Big t={t} at={LS[10] + 0.8} until={LS[11]} top={190}>
        <Card style={{ padding: "18px 28px", textAlign: "center" }}>
          <div style={{ fontSize: 40, fontWeight: 800, color: C.green }}>4th सैटेलाइट = सही समय</div>
          <div style={{ marginTop: 10, fontFamily: "'JetBrains Mono', monospace", fontSize: 38 }}>{t < LS[10] + 3.6 ? <span style={{ color: C.red }}>12:00:00.0031 ✗</span> : <span style={{ color: C.green }}>12:00:00.0000 ✓</span>}</div>
          <div style={{ marginTop: 8, fontSize: 32, color: C.yellow, opacity: k(LS[10] + 4.6, LS[10] + 5.1) }}>कम से कम 4 सैटेलाइट</div>
        </Card>
      </Big>
      {/* 11: relativity */}
      <Big t={t} at={LS[11] + 2.0} until={LS[12]} top={180}>
        <Card style={{ padding: "20px 26px" }}>
          <div style={{ display: "flex", gap: 24, alignItems: "center" }}>
            {[["धरती", 0, "#ffffff"], ["सैटेलाइट", 38 * k(LS[11] + 4.0, LS[11] + 6.5), C.yellow]].map(([n, gain, c]) => (
              <div key={n as string} style={{ textAlign: "center" }}>
                <div style={{ fontSize: 30, color: C.dim }}>{n}</div>
                <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 40, fontWeight: 700, color: c as string }}>{(Math.floor(t * 1000) % 1000000 + (gain as number)).toFixed(0).padStart(6, "0")} µs</div>
              </div>))}
          </div>
          <div style={{ marginTop: 12, textAlign: "center", fontFamily: "'Poppins', sans-serif", fontWeight: 900, fontSize: 56, color: C.yellow, opacity: k(LS[11] + 5.0, LS[11] + 5.6) }}>+38 µs / दिन</div>
        </Card>
      </Big>
      {/* 12: drift without correction, then clocks set slower */}
      {t >= LS[12] && t < LS[13] - 0.2 ? <div style={{ position: "absolute", inset: 0, opacity: k(LS[12], LS[12] + 0.4) * (1 - k(LS[13] - 0.6, LS[13] - 0.2)) }}>
        <Phone t={t} drift={k(LS[12] + 1.5, LS[12] + 4.5) * (1 - k(LS[12] + 6.0, LS[12] + 7.0))} style={{ left: 320, top: 230 }} />
        <div style={{ position: "absolute", left: 70, top: 190, ...pop(t, LS[12] + 3.0) }}><Card style={{ padding: "14px 24px", fontSize: 40, fontWeight: 800, color: C.red, opacity: 1 - k(LS[12] + 5.8, LS[12] + 6.2) }}>✗ 10 km / दिन गलत</Card></div>
        <div style={{ position: "absolute", left: 70, top: 1080, ...pop(t, LS[12] + 6.2) }}><Card style={{ padding: "14px 24px", fontSize: 40, fontWeight: 800, color: C.green }}>✓ घड़ी पहले से धीमी सेट</Card></div>
      </div> : null}
      {/* 13: within a few metres */}
      {t >= LS[13] + 2.4 && t < LS[14] ? <div style={{ position: "absolute", inset: 0, opacity: k(LS[13] + 2.4, LS[13] + 2.9) }}>
        <Phone t={t} acc={0.5 + 0.5 * k(LS[13] + 2.6, LS[13] + 3.4)} style={{ left: 320, top: 230 }} />
        <div style={{ position: "absolute", right: 80, top: 200, ...pop(t, LS[13] + 3.0) }}><Card style={{ padding: "14px 24px", fontFamily: "'Poppins', sans-serif", fontSize: 54, fontWeight: 900, color: C.green }}>± 5 m</Card></div>
      </div> : null}
      {/* 14: GPS only listens */}
      {t >= LS[14] && t < LS[15] ? <div style={{ position: "absolute", inset: 0, opacity: k(LS[14], LS[14] + 0.4) }}>
        <Phone t={t} wifiOff style={{ left: 320, top: 300 }} />
        {[[-1, 0.2], [-0.4, 1], [0.5, 1], [1, 0.3]].map(([x, y], i) => { const u = ((t - LS[14]) * 0.9 + i * 0.25) % 1; const sx = 540 + x * 420, sy = 260 - y * 120; const px = 540, py = 740;
          return <React.Fragment key={i}>
            <div style={{ position: "absolute", left: sx - 32, top: sy - 32, fontSize: 52, ...pop(t, LS[14] + 0.3 + i * 0.2) }}>
              <svg width={64} height={64} viewBox="-32 -32 64 64"><rect x={-9} y={-9} width={18} height={18} fill="#d8a838" /><rect x={-30} y={-5} width={18} height={10} fill="#2a5ac8" /><rect x={12} y={-5} width={18} height={10} fill="#2a5ac8" /></svg></div>
            <div style={{ position: "absolute", left: lerp(sx, px, u) - 8, top: lerp(sy, py, u) - 8, width: 16, height: 16, borderRadius: 8, background: SCOL[i], boxShadow: `0 0 20px ${SCOL[i]}` }} />
          </React.Fragment>; })}
        <div style={{ position: "absolute", left: 60, top: 1110, ...pop(t, LS[14] + 1.6) }}><Card style={{ padding: "14px 24px", fontSize: 40, fontWeight: 800, color: C.cyan }}>📡 सिर्फ़ सुनता है</Card></div>
        <div style={{ position: "absolute", right: 60, top: 1110, ...pop(t, LS[14] + 4.6) }}><Card style={{ padding: "14px 24px", fontSize: 40, fontWeight: 800, color: C.green }}>इंटरनेट ✗ लोकेशन ✓</Card></div>
      </div> : null}
      {/* 15: follow */}
      <Big t={t} at={LS[15] - 0.1} until={END} top={620}>
        <Card style={{ padding: "26px 34px", display: "flex", alignItems: "center", gap: 26 }}>
          <div style={{ width: 100, height: 100, borderRadius: 50, background: `conic-gradient(${C.yellow}, ${C.pink}, ${C.cyan}, ${C.yellow})`, padding: 5, boxSizing: "border-box" }}><div style={{ width: "100%", height: "100%", borderRadius: "50%", background: "#0a1024" }} /></div>
          <div><div style={{ fontFamily: "'Poppins', sans-serif", fontWeight: 800, fontSize: 40 }}>@anshul_rathaur47</div><div style={{ fontSize: 28, color: C.dim }}>साइंस · टेक · फ़ैक्ट्स</div></div>
          <div style={{ padding: "18px 30px", borderRadius: 18, background: t > LS[15] + 1.2 ? "rgba(255,255,255,0.12)" : `linear-gradient(150deg, ${C.cyan}, ${C.pink})`, border: t > LS[15] + 1.2 ? `2px solid ${C.green}` : "none", color: t > LS[15] + 1.2 ? C.green : "#fff", fontFamily: "'Poppins', sans-serif", fontWeight: 800, fontSize: 32 }}>{t > LS[15] + 1.2 ? "Following ✓" : "Follow"}</div>
        </Card>
      </Big>
    </>
  );
};

const Caption: React.FC<{ t: number }> = ({ t }) => {
  const i = PHRASES.findIndex((p, j) => t >= p.words[0].s - 0.05 && t < (PHRASES[j + 1]?.words[0].s ?? p.end + 0.6));
  if (i < 0) return null;
  const p = PHRASES[i];
  return (
    <div style={{ position: "absolute", top: 1290, left: 50, right: 50, display: "flex", flexWrap: "wrap", justifyContent: "center", columnGap: 18, rowGap: 4 }}>
      {p.words.map((w, j) => { const k = clamp((t - w.s + 0.04) / 0.14); return (
        <span key={j} style={{ fontFamily: DEV, fontWeight: 800, fontSize: w.k ? 72 : 62, lineHeight: 1.35, color: w.k ? C.yellow : "#fff", opacity: k > 0 ? 1 : 0.0, transform: `scale(${k > 0 ? 1.25 - 0.25 * back(k, 2) : 1})`, display: "inline-block",
          textShadow: w.k ? "0 0 24px rgba(255,210,58,0.6), 0 5px 0 rgba(0,0,0,0.6)" : "0 5px 0 rgba(0,0,0,0.55), 0 0 18px rgba(0,0,0,0.7)" }}>{w.t}</span>); })}
    </div>
  );
};

const FONT_CSS = `
@font-face { font-family: 'Poppins'; font-weight: 700; src: url('${staticFile("fonts/Poppins-Bold.ttf")}'); }
@font-face { font-family: 'Poppins'; font-weight: 800; src: url('${staticFile("fonts/Poppins-ExtraBold.ttf")}'); }
@font-face { font-family: 'Poppins'; font-weight: 900; src: url('${staticFile("fonts/Poppins-Black.ttf")}'); }
@font-face { font-family: 'JetBrains Mono'; font-weight: 100 800; src: url('${staticFile("fonts/JetBrainsMono-VF.ttf")}'); }`;
let fontsReady: Promise<unknown> | null = null;
const Fonts: React.FC = () => {
  const [h] = React.useState(() => delayRender("fonts"));
  React.useEffect(() => { if (!fontsReady) fontsReady = Promise.all(["700 40px Poppins", "800 40px Poppins", "900 40px Poppins", "700 40px 'JetBrains Mono'"].map((f) => document.fonts.load(f))); fontsReady.then(() => continueRender(h)); }, [h]);
  return <style>{FONT_CSS}</style>;
};
export const GPS3D: React.FC = () => {
  const frame = useCurrentFrame(); const t = frame / FPS;
  let flash = 0; for (const s of [LS[1], LS[2], LS[3], LS[7], LS[11], LS[13]]) flash = Math.max(flash, 1 - Math.abs(t - s) / 0.1);
  const fade = Math.min(clamp(t / 0.3), clamp((END - t) / 1.0));
  return (
    <AbsoluteFill style={{ backgroundColor: "#02040c" }}>
      <Fonts />
      <AbsoluteFill style={{ filter: "saturate(1.1) contrast(1.06)" }}>
        <ThreeCanvas width={1080} height={1920} gl={{ antialias: true }} camera={{ fov: 40, position: [0, 0, 9] }}><Scene t={t} /></ThreeCanvas>
      </AbsoluteFill>
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(0,0,0,0) 55%, rgba(0,0,10,0.55) 100%)" }} />
      {t < 6.2 ? <AbsoluteFill style={{ background: "#02040c", opacity: 0.7 * (1 - seg(t, 4.2, 6.0)) }} /> : null}
      <Graphics t={t} />
      <Caption t={t} />
      <div style={{ position: "absolute", left: 0, right: 0, top: 1580, textAlign: "center", fontFamily: "sans-serif", fontWeight: 700, fontSize: 28, color: "rgba(255,255,255,0.45)" }}>@anshul_rathaur47</div>
      <AbsoluteFill style={{ backgroundColor: "#bfefff", opacity: flash * 0.45 }} />
      <AbsoluteFill style={{ backgroundColor: "#000", opacity: 1 - fade }} />
    </AbsoluteFill>
  );
};
