import * as THREE from "three";
import { useMemo } from "react";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { AbsoluteFill, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";
import { Cap, Captions, Counter, Grain, Shot, TransitionLayer, Vignette, back, clamp, eio, eout, noise1, seg } from "./ProKit";

// Chenab Bridge science reel. World units: 1 unit = 10 m. Bridge along x, river along z, deck top y = 36 (≈359 m above water).
export const DURATION = 2447;
const FPS = 30;
const END = DURATION / FPS;
type V = [number, number, number];
type Cam = { pos: V; target: V; fov: number; roll?: number };

// ------------------------------------------------------------------ fonts
const fh = delayRender("fonts");
Promise.all([["Anton", "Anton-Regular.ttf"], ["PoppinsB", "Poppins-Black.ttf"], ["PoppinsM", "Poppins-Bold.ttf"]].map(([n, f]) => new FontFace(n, `url(${staticFile(f)})`).load().then((ff) => { document.fonts.add(ff); })))
  .then(() => continueRender(fh)).catch(() => continueRender(fh));

// ------------------------------------------------------------------ geometry constants
const A = 23.35;          // half arch span (467 m)
const YS = 6;             // springing height
const CROWN = 33.4;       // arch crown (top chord)
const DECK = 36;          // deck top
const HALF = 65.75;       // half bridge length (1315 m)
const archY = (x: number) => YS + (CROWN - YS) * (1 - (x / A) ** 2);
const dep = (x: number) => 1.3 + 1.9 * (x / A) ** 2;
const zr = (x: number) => 1.15 + 1.9 * (x / A) ** 2;
const sm = (k: number) => k * k * (3 - 2 * k);
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const L3 = (a: V, b: V, k: number): V => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

const wig = (z: number) => (2.4 * Math.sin(z * 0.035) + 1.4 * Math.sin(z * 0.012 + 1)) * sm(clamp(Math.abs(z) / 40));
const nz = (x: number, z: number) => Math.sin(x * 0.31 + z * 0.17) * 0.5 + Math.sin(x * 0.73 - z * 0.41) * 0.3 + Math.sin(x * 1.7 + z * 1.3) * 0.2;
function ground(x: number, z: number) {
  const u = Math.abs(x - wig(z));
  let h: number;
  if (u < 3) h = -1 + u / 3;
  else if (u < A) h = YS * Math.pow((u - 3) / (A - 3), 1.3);
  else if (u < 41) h = YS + (34 - YS) * Math.pow((u - A) / (41 - A), 0.75);
  else h = 34 + (u - 41) * 0.12;
  h += nz(x, z) * (u > 3 ? 1.3 : 0.15);
  const fz = Math.max(0, Math.abs(z) - 75);
  h += fz * 0.55 * (0.6 + 0.4 * Math.sin(x * 0.05 + z * 0.021));
  const fx = Math.max(0, u - 80);
  h += fx * 0.5 * (0.7 + 0.3 * Math.sin(z * 0.04));
  return h;
}

// ------------------------------------------------------------------ materials
const M = (() => {
  const s = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(o);
  return {
    steel: s({ color: "#b8452c", roughness: 0.45, metalness: 0.55, emissive: "#ff7a2a", emissiveIntensity: 0 }),
    steelDark: s({ color: "#7c2f22", roughness: 0.5, metalness: 0.5 }),
    deck: s({ color: "#6a7280", roughness: 0.6, metalness: 0.35 }),
    concrete: s({ color: "#a9a59c", roughness: 0.9 }),
    rail: s({ color: "#2a2c30", roughness: 0.4, metalness: 0.8 }),
    trainW: s({ color: "#f3f1ea", roughness: 0.35, metalness: 0.2 }),
    trainB: s({ color: "#1e3c78", roughness: 0.25, metalness: 0.4 }),
    trainO: s({ color: "#ff7a1a", roughness: 0.4, emissive: "#ff5a00", emissiveIntensity: 0.15 }),
    eiffel: s({ color: "#6a5236", roughness: 0.55, metalness: 0.6, emissive: "#ffb04a", emissiveIntensity: 0.12, transparent: true, opacity: 0.96 }),
    qutub: s({ color: "#b5603a", roughness: 0.8, emissive: "#ff8a4a", emissiveIntensity: 0.08 }),
    crane: s({ color: "#f2c230", roughness: 0.5, metalness: 0.4 }),
    cable: new THREE.MeshBasicMaterial({ color: "#1a1a1a" }),
    ghost: s({ color: "#ff2a2a", emissive: "#ff1010", emissiveIntensity: 0.7, transparent: true, opacity: 0.45, depthWrite: false }),
    glow: new THREE.MeshBasicMaterial({ color: "#ffd27a", toneMapped: false }),
    glowO: new THREE.MeshBasicMaterial({ color: "#ff8a2a", toneMapped: false, transparent: true, opacity: 0.5, depthWrite: false }),
    red: new THREE.MeshBasicMaterial({ color: "#ff2e2e", toneMapped: false }),
    wind: new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.55, depthWrite: false }),
    fire: new THREE.MeshBasicMaterial({ color: "#ffb43a", toneMapped: false, transparent: true, opacity: 1, depthWrite: false }),
    smoke: s({ color: "#5a5550", roughness: 1, transparent: true, opacity: 0.8, depthWrite: false }),
    rock: s({ color: "#6e604f", roughness: 0.95, flatShading: true }),
  };
})();

// ------------------------------------------------------------------ member lists (a, b, half-thickness, build key = min |x|)
type Mem = { a: V; b: V; r: number; k: number; dark?: boolean };
const mem = (a: V, b: V, r: number, dark = false): Mem => ({ a, b, r, k: Math.min(Math.abs(a[0]), Math.abs(b[0])), dark });
const ARCH: Mem[] = (() => {
  const out: Mem[] = []; const N = 40;
  const U = (x: number, s: number): V => [x, archY(x), s * zr(x)];
  const Lo = (x: number, s: number): V => [x, archY(x) - dep(x), s * zr(x)];
  for (let i = 0; i < N; i++) {
    const x0 = -A + (2 * A * i) / N, x1 = -A + (2 * A * (i + 1)) / N;
    for (const s of [1, -1]) {
      out.push(mem(U(x0, s), U(x1, s), 0.55), mem(Lo(x0, s), Lo(x1, s), 0.45));
      out.push(mem(U(x0, s), Lo(x0, s), 0.16, true));
      out.push(i % 2 ? mem(U(x0, s), Lo(x1, s), 0.13, true) : mem(Lo(x0, s), U(x1, s), 0.13, true));
    }
    if (i % 2 === 0) { out.push(mem(U(x0, 1), U(x0, -1), 0.18, true), mem(Lo(x0, 1), Lo(x0, -1), 0.18, true), mem(U(x0, 1), Lo(x1, -1), 0.1, true), mem(U(x0, -1), Lo(x1, 1), 0.1, true)); }
  }
  for (const s of [1, -1]) out.push(mem(U(A, s), Lo(A, s), 0.16, true), mem(U(-A, s), Lo(-A, s), 0.16, true));
  return out;
})();
const SPANDREL: Mem[] = (() => {
  const out: Mem[] = [];
  for (let k = -4; k <= 4; k++) { const x = (k * A) / 5; for (const s of [1, -1]) out.push(mem([x, archY(x), s * zr(x)], [x, DECK - 0.9, s * 0.75], 0.32)); out.push(mem([x, DECK - 1.2, 0.8], [x, DECK - 1.2, -0.8], 0.25, true)); }
  return out;
})();
const PIERS: Mem[] = (() => {
  const out: Mem[] = [];
  const xs = [2.5, 7.5, 12.5, 17.5, 22.5, 27.5, 32.5, 37.5].map((d) => A + d);
  for (const ax of xs) for (const sx of [1, -1]) {
    const x = sx * ax; const g = Math.min(ground(x, 0.7), ground(x, -0.7)) - 0.6; if (g > DECK - 1.6) continue;
    for (const s of [1, -1]) out.push(mem([x, g, s * 0.75], [x, DECK - 0.9, s * 0.7], 0.55));
    for (let y = g + 6; y < DECK - 2; y += 7) out.push(mem([x, y, 0.75], [x, y, -0.75], 0.3, true));
  }
  return out;
})();
const CRANE: Mem[] = (() => {
  const out: Mem[] = []; const H = 13;
  for (const sx of [1, -1]) {
    const x = sx * 44, g = ground(x, 0) - 0.3;
    const c = (dx: number, dz: number, y: number): V => { const w = lerp(1.6, 0.5, (y - g) / H); return [x + dx * w, y, dz * w]; };
    for (const [dx, dz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) out.push(mem(c(dx, dz, g), c(dx, dz, g + H), 0.12));
    for (let y = g + 1.5; y < g + H; y += 1.6) { out.push(mem(c(1, 1, y), c(-1, -1, y + 1.6), 0.05), mem(c(1, -1, y), c(-1, 1, y + 1.6), 0.05), mem(c(1, 1, y), c(1, -1, y), 0.06), mem(c(-1, 1, y), c(-1, -1, y), 0.06)); }
  }
  return out;
})();
const CRANE_TOP = ground(44, 0) - 0.3 + 13;

const BOX = new THREE.BoxGeometry(1, 1, 1);
const UP = new THREE.Vector3(0, 1, 0);
function inst(list: Mem[], m: THREE.Material) {
  const im = new THREE.InstancedMesh(BOX, m, Math.max(1, list.length)); const o = new THREE.Object3D();
  list.forEach((e, i) => { const a = new THREE.Vector3(...e.a), b = new THREE.Vector3(...e.b); const d = b.clone().sub(a); const len = d.length();
    o.position.copy(a).add(b).multiplyScalar(0.5); o.quaternion.setFromUnitVectors(UP, d.normalize()); o.scale.set(e.r * 2, len + e.r, e.r * 2); o.updateMatrix(); im.setMatrixAt(i, o.matrix); });
  im.count = list.length; im.instanceMatrix.needsUpdate = true; im.frustumCulled = false; return im;
}
const MemberSet: React.FC<{ list: Mem[]; build?: number; m: THREE.Material; md?: THREE.Material }> = ({ list, build = 1, m, md }) => {
  const key = Math.round(build * 60);
  const [a, b] = useMemo(() => { const lim = A * (1 - key / 60) - 0.01; const vis = list.filter((e) => e.k >= lim); return [inst(vis.filter((e) => !e.dark), m), inst(vis.filter((e) => e.dark), md ?? m)]; }, [key, list, m, md]);
  return <><primitive object={a} /><primitive object={b} /></>;
};

// ------------------------------------------------------------------ terrain + river + sky
const Terrain: React.FC = () => {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(300, 380, 240, 300); g.rotateX(-Math.PI / 2);
    const p = g.attributes.position; const col: number[] = []; const c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i); const h = ground(x, z); p.setY(i, h);
      const sl = Math.abs(ground(x + 1, z) - ground(x - 1, z)) / 2 + Math.abs(ground(x, z + 1) - ground(x, z - 1)) / 2;
      const v = 0.88 + 0.12 * Math.sin(h * 1.7 + x * 0.2);
      if (h < 0.6) c.set("#b9a98a");
      else if (h > 62) c.set("#eef0f4");
      else if (sl > 1.05) c.set(h > 20 ? "#857462" : "#6f6253");
      else c.set(h > 45 ? "#6f7d52" : "#5d7f3a");
      c.multiplyScalar(v); col.push(c.r, c.g, c.b);
    }
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
  }, []);
  const m = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true }), []);
  return <mesh geometry={geo} material={m} />;
};
const River: React.FC<{ t: number }> = ({ t }) => {
  const [geo, tex] = useMemo(() => {
    const pos: number[] = [], uv: number[] = [], idx: number[] = []; let n = 0;
    for (let z = -190; z <= 190; z += 2) { const cx = wig(z); pos.push(cx - 3.4, 0.12, z, cx + 3.4, 0.12, z); uv.push(0, z / 12, 1, z / 12); if (n) { const a = (n - 1) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } n++; }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const cv = document.createElement("canvas"); cv.width = 128; cv.height = 512; const x = cv.getContext("2d")!; const gr = x.createLinearGradient(0, 0, 128, 0);
    gr.addColorStop(0, "#5fb0b8"); gr.addColorStop(0.5, "#2f8fa8"); gr.addColorStop(1, "#5fb0b8"); x.fillStyle = gr; x.fillRect(0, 0, 128, 512);
    for (let i = 0; i < 160; i++) { x.fillStyle = `rgba(255,255,255,${0.1 + Math.random() * 0.25})`; x.fillRect(10 + Math.random() * 108, Math.random() * 512, 1 + Math.random() * 2, 8 + Math.random() * 30); }
    const tx = new THREE.CanvasTexture(cv); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.colorSpace = THREE.SRGBColorSpace; return [g, tx];
  }, []);
  tex.offset.y = -t * 0.35;
  return <mesh geometry={geo}><meshStandardMaterial map={tex} roughness={0.15} metalness={0.15} emissive="#0d4a5a" emissiveIntensity={0.25} /></mesh>;
};

const PRE: Record<string, { sunElev: number; sunAz: number; top: string; mid: string; hor: string; fog: string; sun: string; exp: number }> = {
  day: { sunElev: 32, sunAz: 150, top: "#1d4fd0", mid: "#5aa0ff", hor: "#ffd9b0", fog: "#b8cde8", sun: "#fff2e0", exp: 1.0 },
  dusk: { sunElev: 10, sunAz: 120, top: "#2a1f78", mid: "#8a4fd0", hor: "#ff8a6a", fog: "#c89ab8", sun: "#ffc890", exp: 1.05 },
  golden: { sunElev: 6, sunAz: 205, top: "#3a2a9a", mid: "#d0609a", hor: "#ffaa4a", fog: "#e8a080", sun: "#ffaa66", exp: 1.08 },
};
const skyMat = (p: (typeof PRE)[string]) => new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: new THREE.Color(p.top) }, mid: { value: new THREE.Color(p.mid) }, hor: { value: new THREE.Color(p.hor) } },
  vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);} ",
  fragmentShader: "uniform vec3 top; uniform vec3 mid; uniform vec3 hor; varying vec3 vP; void main(){ float h = vP.y; vec3 c = h < 0.0 ? hor : (h < 0.25 ? mix(hor, mid, h/0.25) : mix(mid, top, clamp((h-0.25)/0.6,0.0,1.0))); gl_FragColor = vec4(c,1.0);} " });
const GradSky: React.FC<{ name: string }> = ({ name }) => {
  const { gl, scene } = useThree(); const p = PRE[name];
  const [sky, env] = useMemo(() => { const m = new THREE.Mesh(new THREE.SphereGeometry(2400, 32, 16), skyMat(p)); const sc = new THREE.Scene(); sc.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), skyMat(p)));
    const pm = new THREE.PMREMGenerator(gl); const rt = pm.fromScene(sc, 0.02); pm.dispose(); return [m, rt.texture]; }, [name]); // eslint-disable-line react-hooks/exhaustive-deps
  scene.environment = env; scene.environmentIntensity = 0.8; gl.toneMappingExposure = p.exp;
  return <primitive object={sky} />;
};
const Lights: React.FC<{ name: string }> = ({ name }) => {
  const p = PRE[name];
  const d = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - p.sunElev), THREE.MathUtils.degToRad(p.sunAz));
  return <>
    <GradSky name={name} />
    <fog attach="fog" args={[p.fog, 160, 900]} />
    <ambientLight intensity={0.25} />
    <hemisphereLight args={["#cfe0ff", "#5a4a30", 0.7]} />
    <directionalLight position={[d.x * 300, Math.max(40, d.y * 300), d.z * 300]} intensity={2.7} color={p.sun} />
    <directionalLight position={[-120, 80, -200]} intensity={0.6} color="#a8c4ff" />
  </>;
};

const CameraRig: React.FC<{ cam: Cam }> = ({ cam }) => {
  const { camera } = useThree(); const c = camera as THREE.PerspectiveCamera;
  c.position.set(...cam.pos); c.fov = cam.fov; c.near = 0.3; c.far = 3000;
  c.up.set(Math.sin(cam.roll ?? 0), Math.cos(cam.roll ?? 0), 0); c.lookAt(new THREE.Vector3(...cam.target)); c.updateProjectionMatrix();
  return null;
};
const PC = new THREE.PerspectiveCamera(40, 1080 / 1920, 0.3, 3000);
function proj(cam: Cam, p: V): [number, number] {
  PC.fov = cam.fov; PC.position.set(...cam.pos); PC.up.set(Math.sin(cam.roll ?? 0), Math.cos(cam.roll ?? 0), 0); PC.lookAt(new THREE.Vector3(...cam.target)); PC.updateProjectionMatrix(); PC.updateMatrixWorld();
  const v = new THREE.Vector3(...p).project(PC); return [((v.x + 1) / 2) * 1080, ((1 - v.y) / 2) * 1920];
}

// ------------------------------------------------------------------ models
const Deck: React.FC<{ arch: boolean }> = ({ arch }) => {
  const parts = useMemo(() => {
    const segs: [number, number][] = arch ? [[-HALF, HALF]] : [[-HALF, -A], [A, HALF]];
    return segs.map(([a, b]) => ({ c: (a + b) / 2, w: b - a }));
  }, [arch]);
  return <>{parts.map((p, i) => <group key={i} position={[p.c, 0, 0]}>
    <mesh material={M.deck} position={[0, DECK - 0.45, 0]} scale={[p.w, 0.9, 1.9]} geometry={BOX} />
    <mesh material={M.steelDark} position={[0, DECK - 1.35, 0]} scale={[p.w, 0.9, 1.3]} geometry={BOX} />
    {[0.95, -0.95].map((z) => <mesh key={z} material={M.steel} position={[0, DECK + 0.14, z]} scale={[p.w, 0.28, 0.08]} geometry={BOX} />)}
    {[0.25, -0.25].map((z) => <mesh key={z} material={M.rail} position={[0, DECK + 0.04, z]} scale={[p.w, 0.08, 0.06]} geometry={BOX} />)}
  </group>)}</>;
};
const Train: React.FC<{ head: number }> = ({ head }) => {
  const cars = 10, Lc = 2.15;
  return <group position={[0, DECK + 0.08, 0]}>{Array.from({ length: cars }, (_, i) => {
    const x = head - Lc / 2 - i * (Lc + 0.07); if (x > HALF + 1 || x < -HALF - 1) return null;
    return <group key={i} position={[x, 0.22, 0]}>
      <mesh material={M.trainW} scale={[Lc, 0.4, 0.34]} geometry={BOX} />
      <mesh material={M.trainB} position={[0, 0.06, 0]} scale={[Lc * 0.96, 0.12, 0.345]} geometry={BOX} />
      <mesh material={M.trainO} position={[0, -0.12, 0]} scale={[Lc * 0.98, 0.05, 0.346]} geometry={BOX} />
      {i === 0 ? <mesh material={M.trainB} position={[Lc / 2 + 0.25, -0.03, 0]} rotation={[0, 0, -0.5]} scale={[0.6, 0.32, 0.33]} geometry={BOX} /> : null}
    </group>;
  })}</group>;
};
const Eiffel: React.FC<{ at: V; k: number }> = ({ at, k }) => {
  const geo = useMemo(() => { const pts: THREE.Vector2[] = []; for (let i = 0; i <= 24; i++) { const h = (32.4 * i) / 24; pts.push(new THREE.Vector2(6.2 * Math.pow(1 - h / 32.4, 2.3) + 0.12, h)); } return new THREE.LatheGeometry(pts, 4); }, []);
  if (k <= 0) return null;
  return <group position={at} scale={[1, Math.max(0.001, k), 1]} rotation={[0, Math.PI / 4, 0]}>
    <mesh geometry={geo} material={M.eiffel} />
    {[[5.7, 4.6], [11.6, 2.6], [27.6, 0.7]].map(([y, w]) => <mesh key={y} material={M.eiffel} position={[0, y, 0]} rotation={[0, Math.PI / 4, 0]} scale={[w, 0.5, w]} geometry={BOX} />)}
  </group>;
};
const Qutub: React.FC<{ at: V }> = ({ at }) => {
  const geo = useMemo(() => { const pts: THREE.Vector2[] = [new THREE.Vector2(0, 0)]; for (let i = 0; i <= 30; i++) { const h = (7.25 * i) / 30; pts.push(new THREE.Vector2(0.75 - 0.5 * (h / 7.25) + (i % 6 === 5 ? 0.12 : 0), h)); } pts.push(new THREE.Vector2(0, 7.3)); return new THREE.LatheGeometry(pts, 20); }, []);
  return <mesh geometry={geo} material={M.qutub} position={at} />;
};
const Beam: React.FC<{ a: V; b: V; r: number; m: THREE.Material }> = ({ a, b, r, m }) => {
  const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b); const d = vb.clone().sub(va); const len = d.length();
  const q = new THREE.Quaternion().setFromUnitVectors(UP, d.normalize());
  return <mesh geometry={BOX} material={m} position={va.add(vb).multiplyScalar(0.5)} quaternion={q} scale={[r * 2, len, r * 2]} />;
};
const Arrow: React.FC<{ at: V; len: number; dir?: number }> = ({ at, len, dir = -1 }) => (
  <group position={at} rotation={[0, 0, dir < 0 ? Math.PI : 0]}>
    <mesh material={M.red} position={[0, len * 0.35, 0]}><cylinderGeometry args={[0.5, 0.5, len * 0.7, 12]} /></mesh>
    <mesh material={M.red} position={[0, len * 0.85, 0]}><coneGeometry args={[1.3, len * 0.3, 16]} /></mesh>
  </group>
);

// ------------------------------------------------------------------ timeline
const S = [0, 2.62, 6.1, 8.45, 10.68, 12.45, 15.2, 17.5, 19.25, 21.68, 24.3, 27.5, 30.62, 34.2, 36.7, 40.2, 42.5, 45.4, 48.4, 51.35, 53.4, 55.65, 59.45, 61.6, 65.2, 67.6, 69.4, 73.6, 75.6, 77.3, 99];
const TR: Shot["tr"][] = ["cut", "cut", "whipL", "cut", "zoom", "cut", "cut", "whipR", "cut", "cut", "up", "cut", "zoom", "cut", "cut", "cut", "whipL", "cut", "dip", "cut", "cut", "zoom", "up", "whipL", "cut", "cut", "cut", "dip", "cut", "whipR"];
const SHOTS: Shot[] = S.slice(1, -1).map((t, i) => ({ t, tr: TR[i + 1] }));
const shotAt = (t: number) => { let i = 0; while (i < S.length - 2 && t >= S[i + 1]) i++; return i; };

const trainHead = (t: number) => {
  if (t < 2.62) return -6 + 3 * t;
  if (t >= 6.1 && t < 8.45) return 8 + 2.5 * (t - 6.1);
  if (t >= 34.2 && t < 45.4) return 4 + 1.6 * (t - 34.2);
  if (t >= 59.45 && t < 73.6) return -40 + 2.2 * (t - 59.45);
  if (t >= 75.6 && t < 77.3) return -14 + 6 * (t - 75.6);
  if (t >= 73.6) return -34 + 2.6 * (t - 73.6);
  return (((t * 2.6 + 40) % 170) + 170) % 170 - 75;
};
const building = (t: number) => t >= 48.4 && t < 55.65;
const buildK = (t: number) => (t >= 54.6 ? 1 : 0.6 + 0.32 * seg(t, 48.4, 54.2));
const presetAt = (t: number) => (t >= 73.6 ? "golden" : t >= 8.45 && t < 10.68 ? "dusk" : "day");
const BOXAT: V = [0, 300, 0];

function camAt(t: number): Cam {
  const i = shotAt(t), a = S[i], b = S[i + 1], k = seg(t, a, b), e = eio(k);
  let c: Cam;
  switch (i) {
    case 0: c = { pos: [lerp(-2, -5, e), 8, lerp(58, 54, e)], target: [-5, 22, 0], fov: lerp(60, 48, eout(seg(t, 0, 0.18))) - 2 * e }; break;
    case 1: c = { pos: [2.5, 1.6, lerp(19, 14, e)], target: [0, 17, 0], fov: 58 }; break;
    case 2: { const h = trainHead(t); c = { pos: [h + 3, 36.9, 7.5], target: [h - 7, 35.6, 0], fov: 40 }; break; }
    case 3: { const an = lerp(0.35, 1.0, e); c = { pos: [Math.sin(an) * 42, 21, Math.cos(an) * 42], target: [0, 27, 0], fov: 42, roll: 0.06 }; break; }
    case 4: c = { pos: [lerp(36, 28, e), lerp(92, 80, e), lerp(78, 64, e)], target: [0, 28, 0], fov: 46 }; break;
    case 5: c = { pos: [9, lerp(48, 40, e), lerp(95, 58, e)], target: [0, 31, 0], fov: 44 }; break;
    case 6: c = { pos: [lerp(9, 5, e), 38.6, lerp(15, 12, e)], target: [0, 33.5, 0], fov: 40 }; break;
    case 7: c = { pos: [lerp(-46, -40, e), 125, lerp(80, 72, e)], target: [0, 18, 0], fov: 46 }; break;
    case 8: c = { pos: [0, 19, lerp(150, 142, e)], target: [-4, 19, 0], fov: 30 }; break;
    case 9: { const d = lerp(0.7, 1.0, e); c = { pos: [140 * d, 110 * d, 230 * d], target: [0, 24, 0], fov: 45 }; break; }
    case 10: c = { pos: [3, 34, 19], target: [lerp(0, -2, e), lerp(4, 0, e), -6], fov: 52, roll: lerp(0.08, 0.02, e) }; break;
    case 11: c = { pos: [0, 17, lerp(74, 66, e)], target: [0, 16, 0], fov: 42 }; break;
    case 12: c = { pos: [0, 22, lerp(118, 110, e)], target: [0, 21, 0], fov: 45 }; break;
    case 13: c = { pos: [lerp(-25, -22, e), 40, 16], target: [lerp(-6, -2, e), 36.3, 0], fov: 44, roll: -0.08 }; break;
    case 14: c = { pos: [lerp(12, 8, e), 30, 26], target: [0, 35, 0], fov: 44 }; break;
    case 15: c = { pos: [lerp(-36, -40, e), 12, 40], target: [-12, 21, 0], fov: 46 }; break;
    case 16: c = { pos: [lerp(-12, 12, e), 24, 112], target: [0, 21, 0], fov: 45 }; break;
    case 17: c = { pos: [lerp(36, 28, e), 9, 108], target: [0, 20, 0], fov: 45 }; break;
    case 18: c = { pos: [lerp(-74, -70, e), 44, lerp(36, 32, e)], target: [-44, 41, 0], fov: 42 }; break;
    case 19: c = { pos: [lerp(14, 8, e), 46, 42], target: [-6, 37, 0], fov: 42 }; break;
    case 20: c = { pos: [lerp(-8, -5, e), 37, 15], target: [0, 33, 0], fov: 40 }; break;
    case 21: { const an = lerp(-0.6, -0.3, e); c = { pos: [BOXAT[0] + Math.sin(an) * 19, BOXAT[1] + 5, BOXAT[2] + Math.cos(an) * 19], target: [BOXAT[0], BOXAT[1] - 0.6, BOXAT[2]], fov: 40 }; break; }
    case 22: c = { pos: [lerp(20, 16, e), 4, lerp(42, 36, e)], target: [0, 26, 0], fov: 50 }; break;
    case 23: c = { pos: [lerp(-32, -28, e), 39, 30], target: [0, 34, 0], fov: 44 }; break;
    case 24: c = { pos: [25, 18, 55], target: [0, 22, 0], fov: 46 }; break;
    case 25: c = { pos: [lerp(64, 56, e), 72, 92], target: [0, 24, 0], fov: 45 }; break;
    case 26: c = { pos: [lerp(64, 60, e), 30, 58], target: [20, 22, 0], fov: 46 }; break;
    case 27: c = { pos: [lerp(-66, -54, e), 50, 112], target: [0, 28, 0], fov: 45 }; break;
    case 28: c = { pos: [10, 37.0, 3.4], target: [0, 36.5, 0], fov: 50 }; break;
    default: c = { pos: [lerp(4, 0, e), lerp(10, 44, e), lerp(58, 100, e)], target: [0, lerp(26, 30, e), 0], fov: 46 };
  }
  // earthquake + blast shake (smooth noise, ~1% of distance)
  const quake = (i === 24 ? 1 : 0) * (0.6 + 0.4 * Math.sin(t * 3)) + (i === 26 ? Math.max(0, 1 - Math.abs(t - 71.2) / 0.9) : 0) * 1.2;
  if (quake > 0) { const d = Math.hypot(c.pos[0] - c.target[0], c.pos[1] - c.target[1], c.pos[2] - c.target[2]) * 0.012 * quake;
    c = { ...c, pos: [c.pos[0] + noise1(t, 37, 1) * d, c.pos[1] + noise1(t, 41, 2) * d, c.pos[2] + noise1(t, 29, 3) * d * 0.5] }; }
  return c;
}

// ------------------------------------------------------------------ the 3D scene
const Scene: React.FC<{ t: number; cam: Cam }> = ({ t, cam }) => {
  const i = shotAt(t);
  const build = building(t);
  const archGlow = i === 12 ? 0.25 + 0.55 * seg(t, 31.9, 33) : i >= 15 && i <= 16 ? 0.35 + 0.25 * Math.sin(t * 6) ** 2 : i === 25 ? 0 : 0;
  M.steel.emissiveIntensity = archGlow;
  const eif = i === 0 ? eout(seg(t, 0, 0.8)) : i === 8 ? 1 : 0;
  const ghost = i === 1 ? seg(t, 3.7, 4.3) * (1 - seg(t, 5.4, 6.0)) : 0;
  const pillarK = i === 11 ? eout(seg(t, 27.6, 28.5)) : 0;
  const fall = i === 11 ? seg(t, 28.7, 30.2) : 0;
  const head = trainHead(t);
  const showTrain = !build && i !== 21;
  // construction: trolley + hanging segment
  const tx = lerp(-40, 0, eio(seg(t, 48.6, 53.0)));
  const segY = lerp(CRANE_TOP - 9, CROWN - 0.7, eio(seg(t, 53.2, 54.6)));
  const sag = (x: number) => CRANE_TOP - 0.3 - 3.2 * (1 - (x / 44) ** 2);
  const cableSegs = useMemo(() => { const out: [V, V][] = []; for (const z of [0.9, -0.9]) for (let j = 0; j < 24; j++) { const x0 = -44 + (88 * j) / 24, x1 = -44 + (88 * (j + 1)) / 24; out.push([[x0, sag(x0), z], [x1, sag(x1), z]]); } return out; }, []);
  // compression pulses
  const pulses: V[] = [];
  if (i >= 15 && i <= 16 && t > 41.0) for (const sx of [1, -1]) for (const sz of [1, -1]) for (let j = 0; j < 7; j++) { const u = ((t - 41) * 0.55 + j / 7) % 1; const x = sx * A * u; pulses.push([x, archY(x) + 0.35, sz * zr(x)]); }
  const spring = i === 16 ? seg(t, 43.2, 44.2) : 0;
  const weight = i === 14 ? eout(seg(t, 37.4, 38.2)) * (1 - seg(t, 39.9, 40.2)) : 0;
  // wind
  const wind = i === 23;
  const streaks = useMemo(() => Array.from({ length: 90 }, (_, j) => { const r = Math.sin(j * 127.1) * 43758.5; const f = r - Math.floor(r); const r2 = Math.sin(j * 311.7) * 43758.5; const g = r2 - Math.floor(r2); return [f, g, (j * 0.618) % 1]; }), []);
  // blast
  const bk = i === 26 ? seg(t, 70.85, 72.6) : 0; const BL: V = [28, ground(28, 4) + 0.5, 4];
  // falling rocks
  const rocks = i === 10 ? [0, 1, 2, 3, 4, 5].map((j) => { const k = seg(t, 25.7 + j * 0.25, 27.0 + j * 0.25); const x0 = -27 - j * 0.8, z0 = -3 + j * 1.6; const y0 = 26 - j; return { p: [x0 + k * 6, y0 - k * k * (y0 - ground(x0 + 6, z0) - 0.4), z0] as V, r: k * 6, s: 0.6 + (j % 3) * 0.3, v: k > 0 && k < 1 }; }) : [];
  return (
    <>
      <CameraRig cam={cam} />
      <Lights name={presetAt(t)} />
      {i !== 21 ? <>
        <Terrain />
        <River t={t} />
        <MemberSet list={ARCH} build={build ? buildK(t) : 1} m={M.steel} md={M.steelDark} />
        {!build ? <MemberSet list={SPANDREL} m={M.steel} md={M.steelDark} /> : null}
        <MemberSet list={PIERS} m={M.concrete} md={M.concrete} />
        {[A, -A].map((x) => <mesh key={x} geometry={BOX} material={M.concrete} position={[x, YS - 1.2, 0]} scale={[3.5, 3, 2 * zr(A) + 2.4]} />)}
        <Deck arch={!build} />
        {showTrain ? <Train head={head} /> : null}
      </> : null}
      {/* hook comparisons */}
      <Eiffel at={[-11, 0, -4]} k={eif} />
      {ghost > 0 ? <mesh geometry={BOX} material={M.ghost} position={[0, 7.5, 0]} scale={[3, 17, 3]} /> : null}
      {ghost > 0 ? (M.ghost.opacity = 0.45 * ghost, null) : null}
      {pillarK > 0 ? <group position={[0, -1 - fall * fall * 14, 0]} rotation={[0, 0, fall * 0.5]}>
        <mesh geometry={BOX} material={M.ghost} position={[0, (CROWN - 2.5) * pillarK / 2, 0]} scale={[3, (CROWN - 2.5) * pillarK, 3]} />
        {(M.ghost.opacity = 0.5 * (1 - fall), null)}
      </group> : null}
      {rocks.map((r, j) => r.v ? <mesh key={j} geometry={BOX} material={M.rock} position={r.p} rotation={[r.r, r.r * 0.7, 0]} scale={r.s} /> : null)}
      {/* construction */}
      {build ? <>
        <MemberSet list={CRANE} m={M.crane} />
        {cableSegs.map(([a, b], j) => <Beam key={j} a={a} b={b} r={0.05} m={M.cable} />)}
        <Qutub at={[-50, ground(-50, 7) - 0.2, 7]} />
        <mesh geometry={BOX} material={M.crane} position={[tx, sag(tx) - 0.3, 0]} scale={[1.2, 0.5, 2.2]} />
        {t < 54.6 ? <>
          <Beam a={[tx, sag(tx) - 0.4, 0]} b={[tx, segY + 0.8, 0]} r={0.04} m={M.cable} />
          <group position={[tx, segY, 0]}>{[1, -1].map((s) => <mesh key={s} geometry={BOX} material={M.steel} position={[0, 0, s * zr(0)]} scale={[3.8, 1.2, 1.1]} />)}<mesh geometry={BOX} material={M.steelDark} scale={[0.4, 0.4, 2 * zr(0)]} /></group>
        </> : null}
        {t > 54.6 && t < 55.4 ? <mesh position={[0, CROWN - 0.3, zr(0)]} material={M.glow} scale={0.4 + 1.6 * seg(t, 54.6, 54.9) * (1 - seg(t, 55, 55.4))}><sphereGeometry args={[1, 16, 12]} /></mesh> : null}
      </> : null}
      {/* weight + compression */}
      {weight > 0 ? <Arrow at={[0, DECK + 8 - weight * 1.5 + Math.sin(t * 6) * 0.3, 0]} len={6 * weight} /> : null}
      {pulses.map((p, j) => <mesh key={j} position={p} material={M.glow} scale={0.55}><sphereGeometry args={[1, 12, 10]} /></mesh>)}
      {spring > 0 ? [A, -A].map((x) => <mesh key={x} position={[x, YS, 0]} material={M.glowO} scale={2 + spring * 7 + Math.sin(t * 8) * 0.5}><sphereGeometry args={[1, 20, 14]} /></mesh>) : null}
      {wind ? streaks.map(([f, g, h], j) => { const x = ((t * 55 + f * 200) % 200) - 100; return <mesh key={j} geometry={BOX} material={M.wind} position={[x, 22 + g * 26, -14 + h * 28]} scale={[7 + f * 6, 0.07, 0.07]} />; }) : null}
      {bk > 0 ? <>
        <mesh position={BL} material={M.fire} scale={1 + eout(bk) * 9}>{(M.fire.opacity = 1 - bk, null)}<sphereGeometry args={[1, 24, 16]} /></mesh>
        <mesh position={[BL[0], BL[1] + 0.3, BL[2]]} rotation={[-Math.PI / 2, 0, 0]} material={M.glowO} scale={2 + eout(bk) * 26}><ringGeometry args={[0.85, 1, 48]} /></mesh>
        {Array.from({ length: 9 }, (_, j) => <mesh key={j} position={[BL[0] + Math.sin(j * 2.1) * 3 * bk * 2, BL[1] + 2 + bk * (5 + j), BL[2] + Math.cos(j * 2.1) * 3 * bk * 2]} material={M.smoke} scale={1.5 + bk * 4}>{(M.smoke.opacity = 0.75 * (1 - bk * 0.7), null)}<sphereGeometry args={[1, 12, 10]} /></mesh>)}
      </> : null}
      {/* hollow steel box cutaway */}
      {i === 21 ? <group position={BOXAT}>
        {[[0, 1.85, 0, 8, 0.3, 4], [0, -1.85, 0, 8, 0.3, 4], [0, 0, -1.85, 8, 4, 0.3], [-2.2, 0, 1.85, 3.6, 4, 0.3]].map((d, j) => <mesh key={j} geometry={BOX} material={M.steel} position={[d[0], d[1], d[2]]} scale={[d[3], d[4], d[5]]} />)}
        {(() => { const h = 3.4 * eio(seg(t, 57.0, 59.2)); return h > 0.02 ? <mesh geometry={BOX} material={M.concrete} position={[0, -1.7 + h / 2, 0]} scale={[7.9, h, 3.4]} /> : null; })()}
        {[0.6, -0.6].map((z) => <mesh key={z} geometry={BOX} material={M.steelDark} position={[0, 0, z]} scale={[0.15, 3.4, 0.15]} />)}
      </group> : null}
    </>
  );
};

// ------------------------------------------------------------------ 2D graphics
const CAPS: Cap[] = [
  [0.0, "Bhai, *Eiffel Tower* se bhi"], [1.4, "*35 meter* oonche"], [2.62, "is railway bridge ke neeche"], [3.8, "ek bhi *pillar* nadi mein nahi,"],
  [6.1, "phir bhi poori *train* daudti hai."], [8.45, "Aakhir iske peeche *science* kya hai?"], [10.68, "Swagat hai *Fact by Anshul* mein."],
  [12.45, "Chalo samajhte hain"], [13.5, "duniya ke *sabse oonche* railway bridge,"], [15.2, "*Chenab Bridge* ki engineering."],
  [17.5, "Jammu-Kashmir mein Chenab nadi se"], [19.25, "*359 meter* upar bana yeh bridge"], [21.68, "*1,315 meter* lamba hai."],
  [24.3, "Yahan nadi itni *gehri*"], [25.7, "aur pahad itne *kachhe* the"], [27.05, "ki beech mein pillar khada karna"], [28.4, "lagbhag *namumkin* tha."],
  [30.62, "Isliye engineers ne use kiya"], [31.95, "*parabolic arch* ka science."], [34.2, "Jab bhi koi *bhaari train*"], [35.3, "is bridge ke upar se guzarti hai,"],
  [36.7, "toh yeh giant *steel arch*"], [38.5, "us poori train ka *wazan*"], [39.75, "neeche girne ke bajay"], [41.15, "*compression force* mein badal kar"],
  [42.55, "seedha dono taraf ke *pahadon* mein"], [44.25, "transfer kar deta hai."], [45.4, "Is *467 meter* chaude arch ko"], [47.8, "banane ke liye"],
  [48.4, "*Qutub Minar* se bhi oonche"], [50.0, "*cable cranes* lagaye gaye,"], [51.35, "jinhone hawa mein latak kar"], [52.55, "*10,600 tonne* se zyada steel ke"],
  [54.6, "tukdon ko joda,"], [55.65, "aur stability ke liye"], [56.65, "un *hollow steel boxes* ke andar"], [58.3, "*concrete* bhara gaya."],
  [59.45, "Aur *mazbooti* suno,"], [61.6, "yeh bridge"], [62.1, "*266 km/h* ki toofani hawa,"], [65.2, "*Zone 5* ke khatarnak bhookamp,"],
  [67.3, "aur *DRDO* ke design ki wajah se"], [69.4, "*40 tonne TNT* tak ke dhamake ko"], [71.3, "bhi jhel sakta hai."], [73.6, "*120 saal* ki design life wala"],
  [75.6, "yeh bridge sirf ek pul nahi,"], [77.3, "Indian engineering ka"], [78.5, "ek *masterclass* hai."],
];
const pop = (t: number, a: number, b: number) => back(seg(t, a, a + 0.3)) * (1 - seg(t, b - 0.2, b));
const Card: React.FC<{ t: number; a: number; b: number; y: number; children: React.ReactNode; bg?: string; size?: number }> = ({ t, a, b, y, children, bg = "rgba(14,16,30,0.72)", size = 46 }) => {
  if (t < a || t > b) return null; const k = pop(t, a, b);
  return <div style={{ position: "absolute", left: 0, width: 1080, top: y, display: "flex", justifyContent: "center", opacity: clamp(k * 1.4), transform: `translateY(-50%) scale(${0.7 + 0.3 * k})` }}>
    <div style={{ background: bg, border: "2px solid rgba(255,255,255,0.18)", borderRadius: 26, padding: "16px 34px", fontFamily: "PoppinsB", fontSize: size, color: "#fff", letterSpacing: 1, textAlign: "center", boxShadow: "0 18px 50px rgba(0,0,0,0.45)", backdropFilter: "blur(8px)" }}>{children}</div>
  </div>;
};
const Dim: React.FC<{ p: [number, number]; q: [number, number]; k: number; label: string; color?: string; side?: number }> = ({ p, q, k, label, color = "#ffd24a", side = 1 }) => {
  if (k <= 0) return null; const e = eio(clamp(k)); const x2 = lerp(p[0], q[0], e), y2 = lerp(p[1], q[1], e);
  const dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy) || 1, nx = (-dy / L) * 22, ny = (dx / L) * 22;
  const mx = (p[0] + q[0]) / 2 + nx * 3.2 * side, my = (p[1] + q[1]) / 2 + ny * 3.2 * side;
  return <svg width={1080} height={1920} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
    <g stroke={color} strokeWidth={6} strokeLinecap="round" style={{ filter: `drop-shadow(0 0 8px ${color})` }}>
      <line x1={p[0]} y1={p[1]} x2={x2} y2={y2} />
      <line x1={p[0] - nx} y1={p[1] - ny} x2={p[0] + nx} y2={p[1] + ny} />
      {e > 0.98 ? <line x1={q[0] - nx} y1={q[1] - ny} x2={q[0] + nx} y2={q[1] + ny} /> : null}
    </g>
    {e > 0.6 ? <text x={mx} y={my} fill={color} fontFamily="Anton" fontSize={54} textAnchor="middle" dominantBaseline="middle" opacity={seg(e, 0.6, 1)} style={{ paintOrder: "stroke", stroke: "rgba(0,0,0,0.75)", strokeWidth: 10 }}>{label}</text> : null}
  </svg>;
};
const Tag: React.FC<{ at: [number, number]; k: number; text: string; color?: string; up?: number }> = ({ at, k, text, color = "#fff", up = 90 }) => {
  if (k <= 0) return null; const e = back(clamp(k));
  return <div style={{ position: "absolute", left: at[0], top: at[1] - up, transform: `translate(-50%,-50%) scale(${0.6 + 0.4 * e})`, opacity: clamp(k * 2) }}>
    <div style={{ background: "rgba(10,12,24,0.8)", border: `3px solid ${color}`, color, fontFamily: "PoppinsB", fontSize: 34, padding: "8px 20px", borderRadius: 16, whiteSpace: "nowrap" }}>{text}</div>
    <div style={{ position: "absolute", left: "50%", top: "100%", width: 3, height: up - 30, background: color, transform: "translateX(-50%)" }} />
  </div>;
};
const BigX: React.FC<{ at: [number, number]; k: number; size?: number }> = ({ at, k, size = 220 }) => {
  if (k <= 0) return null; const e = back(clamp(k));
  return <div style={{ position: "absolute", left: at[0], top: at[1], transform: `translate(-50%,-50%) scale(${e}) rotate(${(1 - e) * 30}deg)`, fontFamily: "Anton", fontSize: size, color: "#ff2e2e", textShadow: "0 0 30px rgba(255,40,40,0.9), 0 8px 0 #000" }}>✕</div>;
};

const PictureOverlays: React.FC<{ t: number; cam: Cam }> = ({ t, cam }) => {
  const i = shotAt(t); const P = (p: V) => proj(cam, p);
  return <>
    {i === 0 ? <Tag at={P([-11, 32.4, -4])} k={seg(t, 0.5, 0.8)} text="Eiffel Tower" up={60} /> : null}
    {i === 1 ? <BigX at={P([0, 8, 0])} k={seg(t, 4.0, 4.3) * (1 - seg(t, 5.6, 6.0))} /> : null}
    {i === 7 ? <Tag at={P([0, 36, 0])} k={seg(t, 17.7, 18.1)} text="📍 Jammu & Kashmir" color="#ffd24a" up={130} /> : null}
    {i === 8 ? <>
      <Dim p={P([8, 0.1, 0])} q={P([8, DECK, 0])} k={seg(t, 19.4, 20.6)} label="359 m" side={-1} />
      <Dim p={P([-18.5, 0.1, -4])} q={P([-18.5, 32.4, -4])} k={seg(t, 19.9, 20.9)} label="324 m" color="#9ad8ff" />
    </> : null}
    {i === 9 ? <Dim p={P([-HALF, DECK + 2.5, 0])} q={P([HALF, DECK + 2.5, 0])} k={seg(t, 21.8, 23.2)} label="1,315 m" side={-1} /> : null}
    {i === 11 ? <BigX at={P([0, 16, 0])} k={seg(t, 28.9, 29.2)} size={260} /> : null}
    {i === 12 ? (() => { const pts = Array.from({ length: 41 }, (_, j) => { const x = -A + (2 * A * j) / 40; return P([x, archY(x) + 0.8, 0]); }); const k = seg(t, 31.9, 33.4);
      const n = Math.max(2, Math.round(k * 41)); return k > 0 ? <svg width={1080} height={1920} style={{ position: "absolute", left: 0, top: 0 }}><polyline points={pts.slice(0, n).map((p) => p.join(",")).join(" ")} fill="none" stroke="#ffd24a" strokeWidth={9} strokeLinecap="round" style={{ filter: "drop-shadow(0 0 14px #ffb020)" }} /></svg> : null; })() : null}
    {i === 15 || i === 16 ? <>
      {i === 16 ? [A, -A].map((x) => <Tag key={x} at={P([x, YS, 0])} k={seg(t, 43.4, 43.8)} text="PAHAD" color="#ffb04a" up={-110} />) : null}
    </> : null}
    {i === 14 ? <Tag at={P([0, DECK + 9, 0])} k={seg(t, 38.4, 38.8) * (1 - seg(t, 39.9, 40.2))} text="WAZAN ↓" color="#ff4a4a" up={20} /> : null}
    {i === 15 ? <BigX at={P([-13, 8, 0])} k={seg(t, 40.3, 40.6) * (1 - seg(t, 41.0, 41.3))} size={180} /> : null}
    {i === 17 ? <Dim p={P([-A, YS - 2.5, 0])} q={P([A, YS - 2.5, 0])} k={seg(t, 45.6, 46.9)} label="467 m" side={1} /> : null}
    {i === 18 ? <>
      <Tag at={P([-50, ground(-50, 7) + 7.3, 7])} k={seg(t, 48.8, 49.2)} text="Qutub Minar 73 m" color="#ffb48a" up={80} />
      <Tag at={P([-44, CRANE_TOP, 0])} k={seg(t, 49.4, 49.8)} text="Cable crane tower" color="#ffd24a" up={90} />
    </> : null}
    {i === 21 ? <>
      <Tag at={P([BOXAT[0] - 2.5, BOXAT[1] + 2.1, BOXAT[2]])} k={seg(t, 55.9, 56.3)} text="HOLLOW STEEL BOX" color="#ffb04a" up={90} />
      <Tag at={P([BOXAT[0] + 1.5, BOXAT[1] - 0.8, BOXAT[2] + 1.6])} k={seg(t, 58.3, 58.6)} text="CONCRETE" color="#e6e2d8" up={-150} />
    </> : null}
  </>;
};

const Screen: React.FC<{ t: number; frame: number }> = ({ t, frame }) => {
  const i = shotAt(t);
  const quakeLine = i === 24;
  return <>
    {/* question mark */}
    {i === 3 ? <div style={{ position: "absolute", left: 0, width: 1080, top: 560, textAlign: "center", fontFamily: "Anton", fontSize: 360, color: "#ffd24a", opacity: clamp(seg(t, 9.6, 9.9) * 1.5), transform: `scale(${0.6 + 0.4 * back(seg(t, 9.6, 9.95))}) rotate(${Math.sin(t * 5) * 4}deg)`, textShadow: "0 0 40px rgba(255,180,40,0.8), 0 12px 0 #000" }}>?</div> : null}
    {/* title */}
    {i === 4 ? <div style={{ position: "absolute", left: 0, width: 1080, top: 560, textAlign: "center", transform: `scale(${0.8 + 0.2 * back(seg(t, 10.75, 11.1))})`, opacity: clamp(seg(t, 10.7, 10.95) * 2) }}>
      <div style={{ display: "inline-block", background: "#ff2e2e", color: "#fff", fontFamily: "PoppinsB", fontSize: 40, letterSpacing: 10, padding: "6px 22px", borderRadius: 10 }}>SWAGAT HAI</div>
      <div style={{ fontFamily: "Anton", fontSize: 150, lineHeight: 1.05, color: "#fff", marginTop: 14, textShadow: "0 10px 0 rgba(0,0,0,0.5), 0 0 40px rgba(0,0,0,0.5)" }}>FACT BY<br /><span style={{ color: "#ffd24a" }}>ANSHUL</span></div>
    </div> : null}
    <Card t={t} a={13.9} b={15.15} y={440} bg="rgba(255,46,46,0.88)">🌍 WORLD'S HIGHEST RAILWAY BRIDGE</Card>
    {i === 6 ? <div style={{ position: "absolute", left: 0, width: 1080, top: 420, textAlign: "center", opacity: clamp(seg(t, 15.3, 15.6) * 2) * (1 - seg(t, 17.2, 17.5)), transform: `translateY(${(1 - eout(seg(t, 15.3, 15.8))) * 60}px)` }}>
      <div style={{ fontFamily: "Anton", fontSize: 170, color: "#fff", letterSpacing: 4, textShadow: "0 10px 0 rgba(0,0,0,0.45)" }}>CHENAB</div>
      <div style={{ fontFamily: "PoppinsB", fontSize: 58, color: "#ffd24a", letterSpacing: 26, marginTop: -10 }}>BRIDGE</div>
    </div> : null}
    <Counter t={t} t0={19.3} t1={21.6} ta={19.4} tb={20.6} from={0} to={359} y={420} suffix=" m" label="NADI SE UPAR" />
    <Counter t={t} t0={21.75} t1={24.2} ta={21.8} tb={23.2} from={0} to={1315} y={420} suffix=" m" label="LAMBAI" />
    <Card t={t} a={32.0} b={34.1} y={430} bg="rgba(14,16,30,0.78)"><span style={{ color: "#ffd24a" }}>PARABOLIC ARCH</span><div style={{ fontFamily: "Anton", fontSize: 54, letterSpacing: 4, marginTop: 4 }}>y = −ax²</div></Card>
    <Card t={t} a={41.3} b={45.3} y={430} bg="rgba(255,138,42,0.9)">⇢ COMPRESSION FORCE ⇠</Card>
    <Counter t={t} t0={45.45} t1={48.3} ta={45.6} tb={46.9} from={0} to={467} y={420} suffix=" m" label="ARCH SPAN" />
    <Counter t={t} t0={52.6} t1={55.6} ta={52.6} tb={54.0} from={0} to={10600} y={420} suffix="+ t" label="STEEL" />
    <Card t={t} a={59.6} b={61.5} y={460} bg="rgba(20,120,70,0.9)" size={60}>🛡️ MAZBOOTI</Card>
    <Counter t={t} t0={62.1} t1={65.1} ta={62.2} tb={63.4} from={0} to={266} y={420} suffix=" km/h" label="TOOFANI HAWA" color="#9ad8ff" />
    {quakeLine ? <div style={{ position: "absolute", left: 0, width: 1080, top: 330 }}>
      <div style={{ textAlign: "center", fontFamily: "Anton", fontSize: 150, color: "#ff5a3a", textShadow: "0 10px 0 rgba(0,0,0,0.5)", transform: `scale(${0.7 + 0.3 * back(seg(t, 65.3, 65.6))})` }}>ZONE V</div>
      <svg width={1080} height={160}><polyline fill="none" stroke="#ff5a3a" strokeWidth={6} points={Array.from({ length: 120 }, (_, j) => { const x = 60 + j * 8; const amp = 60 * Math.max(0, Math.sin((j - (t - 65.2) * 60) * 0.05)) * (j / 120 < seg(t, 65.2, 66.5) ? 1 : 0); return `${x},${80 + Math.sin(j * 1.9 + t * 30) * amp}`; }).join(" ")} /></svg>
    </div> : null}
    {i === 25 ? <>
      <AbsoluteFill style={{ backgroundImage: "linear-gradient(rgba(140,220,255,0.18) 2px, transparent 2px), linear-gradient(90deg, rgba(140,220,255,0.18) 2px, transparent 2px)", backgroundSize: "60px 60px" }} />
      <div style={{ position: "absolute", left: 0, width: 1080, top: 420, textAlign: "center", transform: `rotate(-6deg) scale(${0.6 + 0.4 * back(seg(t, 67.8, 68.1))})`, opacity: seg(t, 67.7, 67.9) }}>
        <span style={{ display: "inline-block", border: "8px solid #e8f6ff", color: "#e8f6ff", fontFamily: "Anton", fontSize: 120, padding: "0 40px", borderRadius: 18, letterSpacing: 6 }}>DRDO</span>
        <div style={{ fontFamily: "PoppinsB", fontSize: 40, color: "#e8f6ff", letterSpacing: 8, marginTop: 10 }}>BLAST-PROOF DESIGN</div>
      </div>
    </> : null}
    <Counter t={t} t0={69.5} t1={73.5} ta={69.6} tb={70.8} from={0} to={40} y={420} suffix=" t TNT" label="DHAMAKA" color="#ff8a3a" />
    <Card t={t} a={72.2} b={73.5} y={600} bg="rgba(20,140,80,0.92)" size={58}>✓ BRIDGE SAFE</Card>
    <Counter t={t} t0={73.7} t1={75.6} ta={73.8} tb={75.0} from={0} to={120} y={420} suffix=" saal" label="DESIGN LIFE" />
    {i === 29 ? <div style={{ position: "absolute", left: 0, width: 1080, top: 400, textAlign: "center" }}>
      <div style={{ fontFamily: "PoppinsB", fontSize: 52, letterSpacing: 10, color: "#fff", opacity: seg(t, 77.4, 77.7), textShadow: "0 6px 20px rgba(0,0,0,0.6)" }}>INDIAN ENGINEERING</div>
      <div style={{ fontFamily: "Anton", fontSize: 168, lineHeight: 1, marginTop: 6, background: "linear-gradient(180deg,#ff9933 0%,#ff9933 33%,#ffffff 33%,#ffffff 66%,#2fbf5a 66%)", WebkitBackgroundClip: "text", color: "transparent", opacity: seg(t, 78.5, 78.8), transform: `scale(${0.7 + 0.3 * back(seg(t, 78.5, 78.9))})`, filter: "drop-shadow(0 10px 0 rgba(0,0,0,0.55))" }}>MASTERCLASS</div>
      <div style={{ marginTop: 30, opacity: seg(t, 79.6, 80), fontFamily: "PoppinsB", fontSize: 40, color: "#fff" }}>Ye reel us dost ko bhejo jo engineering ka fan hai 🚆</div>
    </div> : null}
    {/* brand + handle */}
    <div style={{ position: "absolute", left: 70, top: 290, display: "flex", alignItems: "center", gap: 14, opacity: i === 4 || i === 29 ? 0 : 0.95 }}>
      <div style={{ background: "#ff2e2e", color: "#fff", fontFamily: "PoppinsB", fontSize: 26, padding: "6px 14px", borderRadius: 10, letterSpacing: 2 }}>FACT BY ANSHUL</div>
      <div style={{ color: "#fff", fontFamily: "PoppinsM", fontSize: 28, textShadow: "0 2px 8px rgba(0,0,0,0.8)" }}>@anshul_rathaur47</div>
    </div>
    <Captions caps={CAPS} t={t} end={END - 1.4} y={1150} accent="#ffd24a" size={70} />
  </>;
};

export const Chenab: React.FC = () => {
  const frame = useCurrentFrame(); const t = frame / FPS; const cam = camAt(t); const i = shotAt(t);
  const grade = i === 25 ? "grayscale(1) sepia(1) hue-rotate(165deg) saturate(3.2) brightness(0.85) contrast(1.25)" : t >= 73.6 ? "contrast(1.08) saturate(1.25) brightness(1.04)" : "contrast(1.08) saturate(1.18) brightness(1.02)";
  return (
    <AbsoluteFill style={{ backgroundColor: "#1a2440" }}>
      <TransitionLayer shots={SHOTS} t={t} grade={grade}>
        <ThreeCanvas width={1080} height={1920} camera={{ fov: 40, position: [0, 30, 100] }}><Scene t={t} cam={cam} /></ThreeCanvas>
        <PictureOverlays t={t} cam={cam} />
      </TransitionLayer>
      <Vignette />
      <Grain frame={frame} amount={0.035} />
      <Screen t={t} frame={frame} />
      <AbsoluteFill style={{ background: "#fff", opacity: Math.max(0, 1 - Math.abs(t - 70.88) / 0.15) * 0.9 }} />
      <AbsoluteFill style={{ background: "#000", opacity: seg(t, END - 1.2, END) }} />
    </AbsoluteFill>
  );
};
