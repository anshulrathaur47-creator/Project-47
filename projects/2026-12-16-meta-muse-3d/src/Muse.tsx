import * as THREE from "three";
import { useMemo } from "react";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { AbsoluteFill, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";
import { HLook, HPose, Human, hRest, rng } from "./Real";
import { Act, V, add, headOf } from "./Stage";
import { Cap, Captions, Grain, Shot, TransitionLayer, Vignette, back, clamp, eio, eout, seg } from "./ProKit";

// "Meta Muse India" promo (2026-12-16): Riya + the fluffy Muse mascot (built in 3D from the user's PNG) in her neon room and on a colour stage.
export const DURATION = 1974;
const FPS = 30;
const END = DURATION / FPS;
const PI = Math.PI;
const HANDLE = "@learnwithanshul.ai";
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const L3 = (a: V, b: V, k: number): V => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const sm = (t: number, a: number, b: number) => eio(seg(t, a, b));
type Cam = { pos: V; target: V; fov: number; roll?: number };

const fh = delayRender("fonts");
Promise.all([["Anton", "Anton-Regular.ttf"], ["PoppinsB", "Poppins-Black.ttf"], ["PoppinsM", "Poppins-Bold.ttf"]].map(([n, f]) => new FontFace(n, `url(${staticFile(f)})`).load().then((ff) => { document.fonts.add(ff); })))
  .then(() => continueRender(fh)).catch(() => continueRender(fh));

// ------------------------------------------------------------------ timeline
const S = [0, 2.82, 5.78, 8.1, 10.06, 12.6, 13.92, 17.24, 20.5, 24.16, 28.0, 31.6, 34.9, 37.5, 40.0, 41.3, 42.68, 45.2, 48.74, 53.16, 57.3, 61.8, 99];
const TR: Shot["tr"][] = ["cut", "cut", "zoom", "whipR", "dip", "flash", "whipL", "up", "zoom", "whipR", "cut", "flash", "whipL", "zoom", "cut", "cut", "whipR", "cut", "zoom", "whipL", "up", "cut"];
const SHOTS: Shot[] = S.slice(1, -1).map((t, i) => ({ t, tr: TR[i + 1] }));
const shotAt = (t: number) => { let i = 0; while (i < S.length - 2 && t >= S[i + 1]) i++; return i; };
const STAGE_SHOTS = [2, 3, 6, 8, 9, 10, 11, 13, 14, 15, 18, 19];
const onStage = (i: number) => STAGE_SHOTS.indexOf(i) >= 0;
const ST: V = [0, 0, 120];
const SP = (v: V): V => add(ST, v);

// ------------------------------------------------------------------ materials / textures
const MC = new Map<string, THREE.Material>(); const mm = (k: string, f: () => THREE.Material) => { let m = MC.get(k); if (!m) { m = f(); MC.set(k, m); } return m; };
const std = (c: string, r = 0.7, m = 0, e?: string, ei = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, emissive: e ?? "#000000", emissiveIntensity: ei });
const glow = (c: string, o = 1) => new THREE.MeshBasicMaterial({ color: c, toneMapped: false, transparent: o < 1, opacity: o });
const TC = new Map<string, THREE.Texture>();
const tex2 = (key: string, W: number, H: number, draw: (x: CanvasRenderingContext2D, W: number, H: number) => void, rep?: [number, number]) => {
  let t = TC.get(key); if (t) return t;
  const c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d")!; draw(x, W, H);
  t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); }
  TC.set(key, t); return t;
};
const rr = (x: CanvasRenderingContext2D, a: number, b: number, w: number, h: number, r: number) => { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); };
const F = (w: number, s: number) => `${w} ${s}px Poppins, "Noto Sans", sans-serif`;
const BOX = new THREE.BoxGeometry(1, 1, 1);
const SPH = new THREE.SphereGeometry(1, 32, 20);
const SPH_HI = new THREE.SphereGeometry(1, 64, 40);
const Bx: React.FC<{ p: V; s: V; m: THREE.Material; r?: V }> = ({ p, s, m, r }) => <mesh geometry={BOX} material={m} position={p} scale={s} rotation={r} />;
const Sp: React.FC<{ p: V; s: V | number; m: THREE.Material; r?: V }> = ({ p, s, m, r }) => <mesh geometry={SPH} material={m} position={p} scale={s} rotation={r} />;

// ------------------------------------------------------------------ MUSE: fluffy mascot (shell-textured fur)
const NOISE = (() => { const n = 256, d = new Uint8Array(n * n * 4), r = rng(9); for (let i = 0; i < n * n; i++) { const v = Math.floor(r() * 255); d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; d[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
const SHELLS = 16;
const furMat = (layer: number, len: number, col: string, rep: [number, number]) => mm(`fur${layer}_${len.toFixed(3)}_${col}_${rep}`, () => new THREE.ShaderMaterial({
  uniforms: { uNoise: { value: NOISE }, uLayer: { value: layer / SHELLS }, uLen: { value: len }, uColor: { value: new THREE.Color(col) }, uRep: { value: new THREE.Vector2(...rep) }, uL: { value: new THREE.Vector3(0.5, 0.9, 0.7) }, uRim: { value: new THREE.Color("#ffd6f0") } },
  vertexShader: `uniform float uLayer; uniform float uLen; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
    void main(){ vUv = uv; vec3 p = position + normal * uLen * uLayer; p.y -= uLen * 0.35 * uLayer * uLayer; vec4 wp = modelMatrix * vec4(p, 1.0);
      vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - wp.xyz); gl_Position = projectionMatrix * viewMatrix * wp; }`,
  fragmentShader: `uniform sampler2D uNoise; uniform float uLayer; uniform vec3 uColor; uniform vec2 uRep; uniform vec3 uL; uniform vec3 uRim; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
    void main(){ float n = texture2D(uNoise, vUv * uRep).r; if (uLayer > 0.0 && n < uLayer * 0.92 + 0.04) discard;
      float diff = 0.55 + 0.45 * max(dot(normalize(vN), normalize(uL)), 0.0); float ao = mix(0.62, 1.05, uLayer);
      float rim = pow(1.0 - max(dot(normalize(vN), vV), 0.0), 2.2);
      vec3 c = uColor * diff * ao + uRim * rim * 0.35 * (0.3 + uLayer);
      gl_FragColor = vec4(c, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
}));
const FUR = "#eadcc2";
const Fur: React.FC<{ p: V; s: V; len?: number; rep?: [number, number]; r?: V }> = ({ p, s, len = 0.032, rep = [46, 26], r }) => {
  const avg = (s[0] + s[1] + s[2]) / 3; const L = len / avg;
  return <group position={p} rotation={r} scale={s}>{Array.from({ length: SHELLS + 1 }, (_, i) => <mesh key={i} geometry={SPH_HI} material={furMat(i, L, FUR, rep)} />)}</group>;
};
type MP = { eyes: number; happy: number; mouth: number; smile: number; armL: [number, number]; armR: [number, number]; squash: number; lean: number; tilt: number; look: number; blush: number; walk: number; phase: number };
const mRest = (): MP => ({ eyes: 1, happy: 0, mouth: 0, smile: 1, armL: [0, 0.18], armR: [0, 0.18], squash: 0, lean: 0, tilt: 0, look: 0, blush: 1, walk: 0, phase: 0 });
const MuseBot: React.FC<{ p: MP }> = ({ p }) => {
  const face = mm("mface", () => new THREE.MeshStandardMaterial({ color: "#f6e6c8", roughness: 0.55, emissive: "#ffe8c0", emissiveIntensity: 0.12 }));
  const eye = mm("meye", () => new THREE.MeshStandardMaterial({ color: "#050505", roughness: 0.08, metalness: 0.2 }));
  const hl = mm("mhl", () => glow("#ffffff"));
  const blush = mm("mblush", () => new THREE.MeshBasicMaterial({ color: "#ff9a9a", transparent: true, opacity: 0.55, depthWrite: false }));
  const ink = mm("mink", () => new THREE.MeshBasicMaterial({ color: "#1a0e0a" }));
  const sq = p.squash, sw = p.walk * Math.sin(p.phase);
  const arm = (side: 1 | -1, a: [number, number]) => <group position={[side * 0.3, 0.68, 0]} rotation={[a[0], 0, side * a[1]]}><Fur p={[side * 0.02, -0.17, 0]} s={[0.085, 0.2, 0.085]} rep={[20, 16]} /></group>;
  return <group scale={[1 + sq * 0.12, 1 - sq * 0.16, 1 + sq * 0.12]} rotation={[p.lean, 0, 0]}>
    {/* legs */}
    {[1, -1].map((s) => <Fur key={s} p={[s * 0.13, 0.1 + Math.max(0, s * sw) * 0.06, s * sw * 0.05]} s={[0.11, 0.12, 0.11]} rep={[18, 12]} />)}
    <Fur p={[0, 0.5, 0]} s={[0.36, 0.4, 0.32]} />
    {arm(1, p.armL)}{arm(-1, p.armR)}
    <group position={[0, 0.86, 0]} rotation={[0, p.look, p.tilt]}>
      <Fur p={[0, 0, -0.01]} s={[0.29, 0.29, 0.27]} rep={[40, 22]} />
      <Sp p={[0, 0, 0.235]} s={[0.2, 0.155, 0.08]} m={face} />
      {[1, -1].map((s) => <group key={s}>
        {p.happy > 0.5
          ? <mesh position={[s * 0.085, 0.022, 0.312]} rotation={[0, 0, 0]} material={ink}><torusGeometry args={[0.02, 0.005, 6, 14, PI]} /></mesh>
          : <><Sp p={[s * 0.085, 0.022, 0.3]} s={[0.022, 0.022 * clamp(p.eyes, 0.08, 1.3), 0.016]} m={eye} />{p.eyes > 0.3 ? <Sp p={[s * 0.085 + 0.008, 0.03, 0.317]} s={0.005} m={hl} /> : null}</>}
        <Sp p={[s * 0.13, -0.03, 0.29]} s={[0.035, 0.024, 0.006]} m={blush} />
      </group>)}
      {p.mouth > 0.2
        ? <Sp p={[0, -0.04, 0.31]} s={[0.022, 0.012 + 0.02 * p.mouth, 0.008]} m={mm("mmouth", () => std("#5a1a1a", 0.5))} />
        : <mesh position={[0, p.smile >= 0 ? -0.03 : -0.045, 0.316]} rotation={[0.15, 0, p.smile >= 0 ? PI : 0]} material={ink}><torusGeometry args={[0.024, 0.0035, 6, 16, PI * 0.8]} /></mesh>}
    </group>
  </group>;
};
const MS = 0.78;

// ------------------------------------------------------------------ props
const chatTex = (green: boolean) => tex2("chat" + green, 360, 740, (x, W, H) => {
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, green ? "#0d2a20" : "#1e1450"); g.addColorStop(1, green ? "#07160f" : "#0b0826"); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.fillStyle = green ? "#14523c" : "#2e2470"; x.fillRect(0, 0, W, 110);
  x.fillStyle = "#f3e2c4"; x.beginPath(); x.arc(52, 70, 28, 0, PI * 2); x.fill(); x.fillStyle = "#111"; x.beginPath(); x.arc(44, 66, 4, 0, PI * 2); x.arc(60, 66, 4, 0, PI * 2); x.fill();
  x.fillStyle = "#fff"; x.font = F(800, 30); x.fillText("Muse", 94, 80);
  const bub = (y: number, me: boolean, s: string[]) => { const w = 250, h = 40 + s.length * 34; const a = me ? W - w - 20 : 20; x.fillStyle = me ? (green ? "#1f8a5f" : "#8b5cf6") : "rgba(255,255,255,0.14)"; rr(x, a, y, w, h, 22); x.fill(); x.fillStyle = "#fff"; x.font = F(700, 24); s.forEach((l, i) => x.fillText(l, a + 18, y + 44 + i * 34)); };
  bub(150, true, ["Dinner order", "kar do"]); bub(290, false, ["Ho gaya ✓", "Cart ready.", "Approve?"]); bub(470, true, ["Approve 👍"]);
});
const lockTex = () => tex2("lock", 360, 740, (x, W, H) => {
  const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, "#4a1f9a"); g.addColorStop(0.6, "#b0287a"); g.addColorStop(1, "#ff8a4a"); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.fillStyle = "#fff"; x.textAlign = "center"; x.font = F(600, 110); x.fillText("9:41", W / 2, 200); x.font = F(600, 22); x.fillText("App band hai", W / 2, 240);
  ["Options compare ho rahe…", "Booking form bhar diya ✓", "Cart ready — approve?"].forEach((s, i) => { x.fillStyle = "rgba(255,255,255,0.22)"; rr(x, 22, 300 + i * 120, W - 44, 100, 24); x.fill(); x.fillStyle = "#f3e2c4"; x.beginPath(); x.arc(64, 350 + i * 120, 24, 0, PI * 2); x.fill(); x.fillStyle = "#fff"; x.textAlign = "left"; x.font = F(800, 22); x.fillText("Muse", 100, 340 + i * 120); x.font = F(600, 19); x.fillText(s, 100, 370 + i * 120); });
});
const Phone: React.FC<{ tex: THREE.Texture; s?: number; glowC?: string }> = ({ tex, s = 1, glowC = "#8b5cf6" }) => <group scale={s}>
  <mesh geometry={BOX} scale={[0.078, 0.158, 0.009]} material={mm("phbody", () => std("#15121c", 0.3, 0.6))} />
  <mesh position={[0, 0, 0.0047]}><planeGeometry args={[0.07, 0.148]} /><meshBasicMaterial map={tex} toneMapped={false} /></mesh>
  <pointLight position={[0, 0, 0.08]} intensity={0.4} distance={0.6} color={glowC} />
</group>;
const Panel: React.FC<{ tex: THREE.Texture; w: number; h: number; edge?: string; o?: number }> = ({ tex, w, h, edge = "#c08aff", o = 1 }) => <group scale={o}>
  <mesh><planeGeometry args={[w, h]} /><meshBasicMaterial map={tex} transparent toneMapped={false} opacity={0.95} side={THREE.DoubleSide} depthWrite={false} /></mesh>
  {[[0, h / 2, w, 0.012], [0, -h / 2, w, 0.012], [w / 2, 0, 0.012, h], [-w / 2, 0, 0.012, h]].map(([x, y, a, b], i) => <mesh key={i} position={[x, y, 0.002]} scale={[a, b, 1]} material={mm("edge" + edge, () => glow(edge))}><planeGeometry args={[1, 1]} /></mesh>)}
</group>;
const cardTex = (key: string, lines: [string, number, string][], W = 520, H = 320, bg = "rgba(24,16,56,0.82)") => tex2(key, W, H, (x) => {
  x.fillStyle = bg; rr(x, 4, 4, W - 8, H - 8, 34); x.fill(); x.textAlign = "center";
  lines.forEach(([s, sz, c], i) => { x.fillStyle = c; x.font = F(800, sz); x.fillText(s, W / 2, H * (lines.length === 1 ? 0.58 : 0.34 + i * (0.5 / Math.max(1, lines.length - 1)))); });
});
const Bulb: React.FC<{ on: number }> = ({ on }) => <group>
  <Sp p={[0, 0.06, 0]} s={0.06} m={mm("bulb" + (on > 0.5), () => on > 0.5 ? glow("#ffe68a") : std("#d8d8e8", 0.2, 0, "#ffe68a", 0.1))} />
  <mesh position={[0, -0.01, 0]} material={mm("bbase", () => std("#9a9aa8", 0.3, 0.8))}><cylinderGeometry args={[0.025, 0.022, 0.04, 12]} /></mesh>
</group>;
const Bowl: React.FC = () => <group>
  <mesh material={mm("bowl", () => std("#ff6a3a", 0.4))} rotation={[PI, 0, 0]}><sphereGeometry args={[0.16, 24, 12, 0, PI * 2, 0, PI / 2]} /></mesh>
  {Array.from({ length: 10 }, (_, i) => <Sp key={i} p={[Math.sin(i * 2.4) * 0.08, 0.02 + (i % 3) * 0.015, Math.cos(i * 2.4) * 0.08]} s={0.035} m={mm("food" + (i % 3), () => std(["#ffd24a", "#7bd06a", "#ff9a4a"][i % 3], 0.6))} />)}
  {[0, 1, 2].map((i) => <mesh key={i} position={[-0.04 + i * 0.04, 0.12 + 0.02 * i, 0]} material={mm("steam", () => glow("#ffffff", 0.35))}><torusGeometry args={[0.025, 0.004, 6, 12, PI]} /></mesh>)}
</group>;
const Bag: React.FC = () => <group>
  <Bx p={[0, 0.12, 0]} s={[0.22, 0.24, 0.13]} m={mm("bag", () => std("#3ac86a", 0.6))} />
  <mesh position={[0, 0.26, 0]} material={mm("bagh", () => std("#2a9a4a", 0.6))}><torusGeometry args={[0.06, 0.012, 8, 16, PI]} /></mesh>
  {[[-0.05, "#ff5a5a"], [0.04, "#ffd24a"]].map(([x, c], i) => <Sp key={i} p={[x as number, 0.27, 0]} s={0.045} m={mm("fruit" + c, () => std(c as string, 0.5))} />)}
</group>;
const ticketTex = () => tex2("ticket", 512, 256, (x, W, H) => { const g = x.createLinearGradient(0, 0, W, 0); g.addColorStop(0, "#ff4a9a"); g.addColorStop(1, "#ffb04a"); x.fillStyle = g; rr(x, 4, 4, W - 8, H - 8, 30); x.fill();
  x.setLineDash([10, 10]); x.strokeStyle = "#fff"; x.lineWidth = 5; x.beginPath(); x.moveTo(360, 20); x.lineTo(360, H - 20); x.stroke(); x.fillStyle = "#fff"; x.textAlign = "center"; x.font = F(900, 60); x.fillText("MOVIE", 180, 120); x.font = F(700, 34); x.fillText("2 SEATS", 180, 180); x.font = F(900, 70); x.fillText("🎬", 436, 150); });
const Ticket: React.FC = () => <mesh><planeGeometry args={[0.4, 0.2]} /><meshBasicMaterial map={ticketTex()} toneMapped={false} side={THREE.DoubleSide} transparent /></mesh>;
const Plane3: React.FC = () => <group rotation={[0, 0, 0.2]}>
  <mesh rotation={[0, 0, PI / 2]} material={mm("pl", () => std("#ffffff", 0.3, 0.2))}><capsuleGeometry args={[0.04, 0.3, 6, 12]} /></mesh>
  <Bx p={[0, 0, 0]} s={[0.12, 0.012, 0.38]} m={mm("plw", () => std("#3a8aff", 0.4))} />
  <Bx p={[-0.17, 0.05, 0]} s={[0.06, 0.08, 0.012]} m={mm("plw", () => std("#3a8aff", 0.4))} />
</group>;
const Cart: React.FC = () => <group>
  {[[0, 0.28, 0, 0.42, 0.22, 0.28]].map(([x, y, z, a, b, c], i) => <Bx key={i} p={[x, y, z]} s={[a, b, c]} m={mm("cart", () => std("#c8c8d8", 0.3, 0.8))} />)}
  {[[-0.15, 0.13], [0.15, 0.13], [-0.15, -0.13], [0.15, -0.13]].map(([x, z], i) => <mesh key={i} position={[x, 0.05, z]} rotation={[0, 0, PI / 2]} material={mm("wh", () => std("#222", 0.6))}><cylinderGeometry args={[0.05, 0.05, 0.03, 14]} /></mesh>)}
  <Bx p={[-0.24, 0.42, 0]} s={[0.03, 0.2, 0.26]} m={mm("cart", () => std("#c8c8d8", 0.3, 0.8))} />
  {[["#ff5a5a", -0.1], ["#ffd24a", 0.0], ["#3ac86a", 0.1]].map(([c, x], i) => <Bx key={i} p={[x as number, 0.45, 0]} s={[0.09, 0.12, 0.09]} m={mm("item" + c, () => std(c as string, 0.5))} />)}
</group>;
const Gift: React.FC<{ open: number }> = ({ open }) => <group>
  <Bx p={[0, 0.2, 0]} s={[0.4, 0.4, 0.4]} m={mm("gift", () => std("#ff4a8a", 0.5))} />
  <Bx p={[0, 0.2, 0]} s={[0.08, 0.41, 0.41]} m={mm("ribbon", () => std("#ffd24a", 0.4, 0.2))} />
  <group position={[0, 0.42 + open * 0.5, -open * 0.15]} rotation={[-open * 0.9, 0, open * 0.3]}>
    <Bx p={[0, 0, 0]} s={[0.44, 0.08, 0.44]} m={mm("gift", () => std("#ff4a8a", 0.5))} />
    <Bx p={[0, 0, 0]} s={[0.08, 0.09, 0.45]} m={mm("ribbon", () => std("#ffd24a", 0.4, 0.2))} />
  </group>
</group>;
const Dumbbell: React.FC = () => <group rotation={[0, 0, PI / 2]}>
  <mesh material={mm("bar", () => std("#9a9aa8", 0.3, 0.9))}><cylinderGeometry args={[0.02, 0.02, 0.9, 10]} /></mesh>
  {[-0.42, 0.42].map((y) => <mesh key={y} position={[0, y, 0]} material={mm("plate", () => std("#2a2a3a", 0.4, 0.4))}><cylinderGeometry args={[0.16, 0.16, 0.08, 20]} /></mesh>)}
</group>;
const flagTex = () => tex2("flag", 300, 200, (x, W, H) => { x.fillStyle = "#ff9933"; x.fillRect(0, 0, W, H / 3); x.fillStyle = "#ffffff"; x.fillRect(0, H / 3, W, H / 3); x.fillStyle = "#138808"; x.fillRect(0, 2 * H / 3, W, H / 3);
  x.strokeStyle = "#0a2a8a"; x.lineWidth = 3; x.beginPath(); x.arc(W / 2, H / 2, 26, 0, PI * 2); x.stroke(); for (let i = 0; i < 24; i++) { const a = (i / 24) * PI * 2; x.beginPath(); x.moveTo(W / 2, H / 2); x.lineTo(W / 2 + Math.cos(a) * 26, H / 2 + Math.sin(a) * 26); x.stroke(); } });
const Flag: React.FC<{ t: number }> = ({ t }) => {
  const geo = useMemo(() => new THREE.PlaneGeometry(0.6, 0.4, 16, 6), []);
  const pos = geo.attributes.position as THREE.BufferAttribute; const base = useMemo(() => Float32Array.from(pos.array as Float32Array), [pos]);
  for (let i = 0; i < pos.count; i++) { const x0 = base[i * 3]; pos.setZ(i, Math.sin(x0 * 9 - t * 9) * 0.04 * (x0 + 0.3)); } pos.needsUpdate = true; geo.computeVertexNormals();
  return <group>
    <mesh position={[0, 0.5, 0]} material={mm("pole", () => std("#e8e0d0", 0.4, 0.5))}><cylinderGeometry args={[0.012, 0.012, 1.0, 8]} /></mesh>
    <mesh geometry={geo} position={[0.31, 0.8, 0]}><meshStandardMaterial map={flagTex()} side={THREE.DoubleSide} roughness={0.7} /></mesh>
  </group>;
};
const bigTex = (key: string, s: string, c1: string, c2: string, W = 1024, H = 512, size = 330) => tex2(key, W, H, (x) => { const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, c1); g.addColorStop(1, c2); x.fillStyle = g; x.textAlign = "center"; x.font = `${size}px Anton, Impact, sans-serif`; x.fillText(s, W / 2, H * 0.78); });
const BigText: React.FC<{ tex: THREE.Texture; w: number; h: number; depth?: number; shade?: string }> = ({ tex, w, h, depth = 6, shade = "#5a1a6a" }) => <group>
  {Array.from({ length: depth }, (_, i) => <mesh key={i} position={[0, 0, -i * 0.012]}><planeGeometry args={[w, h]} /><meshBasicMaterial map={tex} transparent toneMapped={false} color={i === 0 ? "#ffffff" : shade} depthWrite={i === 0} /></mesh>)}
</group>;
const brandTex = (n: string, c: string) => tex2("brand" + n, 512, 200, (x, W, H) => { x.fillStyle = "rgba(20,14,46,0.9)"; rr(x, 6, 6, W - 12, H - 12, 60); x.fill(); x.strokeStyle = c; x.lineWidth = 10; rr(x, 6, 6, W - 12, H - 12, 60); x.stroke();
  x.fillStyle = "#fff"; x.textAlign = "center"; x.font = F(900, n.length > 11 ? 54 : 64); x.fillText(n, W / 2, H / 2 + 22); });
const BRANDS: [string, number, string][] = [["Zomato", 25.66, "#ff4a5a"], ["Swiggy", 26.44, "#ff9a2a"], ["Blinkit", 27.14, "#ffd24a"], ["BigBasket", 27.94, "#5ad06a"], ["BookMyShow", 28.94, "#ff4a9a"], ["MakeMyTrip", 29.78, "#3ac8ff"], ["Urban Company", 30.92, "#b58aff"]];

// ------------------------------------------------------------------ sets
const windowTex = () => tex2("city", 1024, 512, (x, W, H) => { const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#1a0f4a"); g.addColorStop(0.55, "#6a2a9a"); g.addColorStop(1, "#ff6a8a"); x.fillStyle = g; x.fillRect(0, 0, W, H);
  const r = rng(3); for (let i = 0; i < 26; i++) { const w = 30 + r() * 60, h = 120 + r() * 260, a = i * 40 - 20; x.fillStyle = ["#24124a", "#2e1858", "#1c0e3a"][i % 3]; x.fillRect(a, H - h, w, h);
    for (let k = 0; k < 30; k++) { if (r() < 0.45) { x.fillStyle = r() < 0.5 ? "#ffd27a" : "#7ae8ff"; x.fillRect(a + 5 + (k % 3) * (w / 3.2), H - h + 10 + Math.floor(k / 3) * 22, 6, 9); } } }
  x.fillStyle = "#fff6d0"; x.beginPath(); x.arc(820, 90, 34, 0, PI * 2); x.fill(); });
const Room: React.FC<{ t: number }> = ({ t }) => {
  const wall = mm("wall", () => std("#3a2a7a", 0.9)); const floor = mm("floor", () => std("#6a4a3a", 0.6));
  return <group>
    <mesh rotation={[-PI / 2, 0, 0]} material={floor}><planeGeometry args={[12, 10]} /></mesh>
    <mesh rotation={[-PI / 2, 0, 0]} position={[0.2, 0.005, -0.3]} material={mm("rug", () => std("#c84a8a", 0.95))}><circleGeometry args={[1.6, 48]} /></mesh>
    <mesh rotation={[-PI / 2, 0, 0]} position={[0.2, 0.006, -0.3]} material={mm("rug2", () => std("#ffb04a", 0.95))}><ringGeometry args={[1.25, 1.35, 48]} /></mesh>
    <Bx p={[0, 1.7, -2.4]} s={[12, 3.4, 0.1]} m={wall} />
    <Bx p={[-3.2, 1.7, 0]} s={[0.1, 3.4, 8]} m={wall} />
    <Bx p={[3.4, 1.7, 0]} s={[0.1, 3.4, 8]} m={mm("wall2", () => std("#2a6a8a", 0.9))} />
    <mesh position={[0.2, 1.75, -2.34]}><planeGeometry args={[3.2, 1.6]} /><meshBasicMaterial map={windowTex()} toneMapped={false} /></mesh>
    {[[0.2, 2.57, 3.3, 0.06], [0.2, 0.93, 3.3, 0.06], [-1.42, 1.75, 0.06, 1.7], [1.82, 1.75, 0.06, 1.7], [0.2, 1.75, 0.04, 1.6]].map(([x, y, a, b], i) => <Bx key={i} p={[x, y, -2.32]} s={[a, b, 0.06]} m={mm("frame", () => std("#1a1430", 0.5))} />)}
    {/* neon strips */}
    <Bx p={[0, 3.3, -2.33]} s={[12, 0.04, 0.04]} m={mm("neonP", () => glow("#ff4ab0"))} />
    <Bx p={[3.33, 0.08, 0]} s={[0.04, 0.04, 8]} m={mm("neonC", () => glow("#3ae8ff"))} />
    <pointLight position={[0, 3.0, -1.8]} intensity={5} distance={8} color="#ff5ab8" />
    <pointLight position={[3.0, 0.6, 0.5]} intensity={3} distance={6} color="#3ae8ff" />
    <pointLight position={[-1.5, 2.2, 1.5]} intensity={6} distance={9} color="#ffd8b0" />
    {/* fairy lights on the back wall */}
    {Array.from({ length: 22 }, (_, i) => { const x = -2.6 + i * 0.26, y = 2.85 - 0.2 * Math.sin((i / 21) * PI); return <Sp key={i} p={[x, y, -2.3]} s={0.035} m={mm("fairy" + (i % 3), () => glow(["#ffd24a", "#ff7ab0", "#7ae8ff"][i % 3]))} />; })}
    {/* sofa */}
    <group position={[-0.3, 0, -1.55]}>
      <Bx p={[0, 0.22, 0]} s={[2.0, 0.44, 0.85]} m={mm("sofa", () => std("#1fa0a8", 0.8))} />
      <Bx p={[0, 0.72, -0.34]} s={[2.0, 0.6, 0.2]} m={mm("sofa", () => std("#1fa0a8", 0.8))} />
      {[-1, 1].map((s) => <Bx key={s} p={[s * 0.95, 0.55, 0]} s={[0.18, 0.3, 0.85]} m={mm("sofa", () => std("#1fa0a8", 0.8))} />)}
      <Bx p={[0.5, 0.62, -0.18]} s={[0.4, 0.34, 0.12]} r={[0, 0, 0.15]} m={mm("cush", () => std("#ffb04a", 0.9))} />
      <Bx p={[-0.65, 0.62, -0.18]} s={[0.36, 0.32, 0.12]} r={[0, 0, -0.12]} m={mm("cush2", () => std("#ff6aa8", 0.9))} />
    </group>
    {/* coffee table */}
    <group position={[0.15, 0, -0.35]}>
      <Bx p={[0, 0.38, 0]} s={[1.0, 0.05, 0.55]} m={mm("ctab", () => std("#f2ece0", 0.4))} />
      {[[-0.42, -0.2], [0.42, -0.2], [-0.42, 0.2], [0.42, 0.2]].map(([x, z], i) => <Bx key={i} p={[x, 0.18, z]} s={[0.04, 0.36, 0.04]} m={mm("leg", () => std("#2a1a3a", 0.5))} />)}
      <mesh position={[-0.3, 0.46, 0.05]} material={mm("mug", () => std("#ff6a5a", 0.5))}><cylinderGeometry args={[0.045, 0.04, 0.1, 16]} /></mesh>
    </group>
    {/* desk + lamp + plant */}
    <group position={[2.4, 0, -1.6]}>
      <Bx p={[0, 0.74, 0]} s={[1.2, 0.05, 0.6]} m={mm("desk", () => std("#e8dcc8", 0.5))} />
      {[[-0.55, -0.25], [0.55, -0.25], [-0.55, 0.25], [0.55, 0.25]].map(([x, z], i) => <Bx key={i} p={[x, 0.37, z]} s={[0.04, 0.74, 0.04]} m={mm("leg", () => std("#2a1a3a", 0.5))} />)}
      <mesh position={[0.4, 1.0, -0.1]} material={mm("lamp", () => glow("#ffe0a0"))}><coneGeometry args={[0.12, 0.16, 20, 1, true]} /></mesh>
      <pointLight position={[0.4, 0.95, 0]} intensity={2.5} distance={3} color="#ffd0a0" />
    </group>
    <group position={[-2.6, 0, -1.9]}>
      <mesh position={[0, 0.2, 0]} material={mm("pot", () => std("#ff8a4a", 0.6))}><cylinderGeometry args={[0.18, 0.14, 0.4, 16]} /></mesh>
      {Array.from({ length: 7 }, (_, i) => <Sp key={i} p={[Math.sin(i * 1.7) * 0.2, 0.6 + (i % 3) * 0.2, Math.cos(i * 1.7) * 0.15]} s={[0.12, 0.22, 0.08]} r={[0, i, 0.4 * Math.sin(i + t * 0.5)]} m={mm("leafp", () => std("#2aa85a", 0.8))} />)}
    </group>
  </group>;
};
const gridTex = () => tex2("grid", 256, 256, (x, W, H) => { x.fillStyle = "#1a0a3a"; x.fillRect(0, 0, W, H); x.strokeStyle = "#ff4ab0"; x.lineWidth = 4; x.strokeRect(0, 0, W, H); x.strokeStyle = "rgba(122,232,255,0.4)"; x.lineWidth = 2; x.beginPath(); x.moveTo(W / 2, 0); x.lineTo(W / 2, H); x.moveTo(0, H / 2); x.lineTo(W, H / 2); x.stroke(); }, [60, 60]);
const Stage: React.FC<{ t: number; rays: number }> = ({ t, rays }) => <group position={ST}>
  <mesh rotation={[-PI / 2, 0, 0]}><planeGeometry args={[120, 120]} /><meshStandardMaterial map={gridTex()} emissiveMap={gridTex()} emissive="#ffffff" emissiveIntensity={0.55} roughness={0.35} metalness={0.4} /></mesh>
  <mesh rotation={[-PI / 2, 0, 0]} position={[0, 0.01, 0]} material={mm("disc", () => glow("#ff7ad0", 0.35))}><ringGeometry args={[0.9, 1.0, 64]} /></mesh>
  {Array.from({ length: 40 }, (_, i) => { const r = rng(400 + i); const a = PI + (r() - 0.5) * PI * 1.4, d = 3.5 + r() * 6, y = ((r() * 4 + t * (0.15 + r() * 0.2)) % 4) + 0.2; return <Sp key={i} p={[Math.sin(a) * d, y, Math.cos(a) * d]} s={0.02 + r() * 0.025} m={mm("spark" + (i % 3), () => glow(["#ffd24a", "#ff7ab0", "#7ae8ff"][i % 3]))} />; })}
  {[[-6, 3, -10, 2.4, "#8b5cf6"], [6, 4, -12, 3, "#ff4ab0"], [0, 6, -18, 4, "#ffb04a"]].map(([x, y, z, r, c], i) => <Sp key={i} p={[x as number, y as number, z as number]} s={r as number} m={mm("orb" + c, () => glow(c as string, 0.22))} />)}
  {rays > 0 ? Array.from({ length: 7 }, (_, i) => <mesh key={i} position={[0, 0.8, -0.8]} rotation={[0, 0, (i / 7) * PI * 2 + t * 0.4]} material={mm("ray" + (i % 2), () => new THREE.MeshBasicMaterial({ color: i % 2 ? "#ffb04a" : "#ff6ad0", transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }))} scale={[rays, rays, 1]}><planeGeometry args={[0.35, 5]} /></mesh>) : null}
  <pointLight position={[0, 2.5, 2.5]} intensity={8} distance={10} color="#ffe6f0" />
  <pointLight position={[-2.5, 1.5, -1.5]} intensity={6} distance={8} color="#8b5cf6" />
  <pointLight position={[2.5, 1.0, -1]} intensity={6} distance={8} color="#ff7a3a" />
</group>;

// ------------------------------------------------------------------ sky
const skyMat = (top: string, mid: string, hor: string) => new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: new THREE.Color(top) }, mid: { value: new THREE.Color(mid) }, hor: { value: new THREE.Color(hor) } },
  vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);} ",
  fragmentShader: "uniform vec3 top; uniform vec3 mid; uniform vec3 hor; varying vec3 vP; void main(){ float h = vP.y; vec3 c = h < 0.0 ? hor : (h < 0.25 ? mix(hor, mid, h/0.25) : mix(mid, top, clamp((h-0.25)/0.55,0.0,1.0))); gl_FragColor = vec4(c,1.0);} " });
const Sky: React.FC<{ stage: boolean }> = ({ stage }) => {
  const { gl, scene } = useThree();
  const [sky, env] = useMemo(() => { const cols: [string, string, string] = stage ? ["#1a0a5a", "#7a1f9a", "#ff6a8a"] : ["#2a1a6a", "#7a3ab0", "#ffb0d0"];
    const m = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), skyMat(...cols)); const sc = new THREE.Scene(); sc.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), skyMat(...cols)));
    const pm = new THREE.PMREMGenerator(gl); const rt = pm.fromScene(sc, 0.02); pm.dispose(); return [m, rt.texture]; }, [stage]); // eslint-disable-line react-hooks/exhaustive-deps
  { const sp = stage ? ST : ([0, 0, 0] as V); sky.position.set(sp[0], sp[1], sp[2]); }
  scene.environment = env; scene.environmentIntensity = 0.7; gl.toneMappingExposure = 1.05;
  return <>
    <primitive object={sky} />
    {stage ? <fog attach="fog" args={["#5a1a7a", 12, 60]} /> : null}
    <ambientLight intensity={0.35} />
    <hemisphereLight args={["#c8a8ff", "#4a2a3a", 0.7]} />
    <directionalLight position={add(stage ? ST : [0, 0, 0], [3, 6, 5])} intensity={1.6} color="#fff0e8" />
  </>;
};

// ------------------------------------------------------------------ cast
const RIYA: HLook = { skin: "#c8906a", hair: "#1e120a", hairStyle: "bun", top: "#16b8a8", topStyle: "blouse", bottom: "#2a3a7a", bottomStyle: "pants", lip: "#c0485a", glasses: "#1a1a22" };
const seated = (p: HPose) => { p.sit = 0.75; p.thigh = -1.6; p.knee = 1.55; return p; };
const SOFA_R: V = [-0.55, 0.16, -1.45];
type Riya = { a: Act; phone?: THREE.Texture } | null;
type Mu = { pos: V; yaw: number; p: MP; s?: number } | null;
const holdPhone = (p: HPose, tex: THREE.Texture) => { p.armR = [-1.05, 0.25]; p.elbowR = -1.65; p.handR = <group rotation={[-0.2, PI, 0]} position={[0, -0.05, 0.03]}><Phone tex={tex} s={1.3} /></group>; return p; };

function riyaAt(t: number, i: number): Riya {
  const p = hRest(); const mouthTalk = (a: number, b: number) => (t > a && t < b ? 0.3 + 0.3 * Math.abs(Math.sin(t * 14)) : 0);
  switch (i) {
    case 0: { seated(p); holdPhone(p, chatTex(false)); p.headPitch = 0.28; p.eyes = 0.65; p.smile = -0.1; if (t > 2.0) { p.mouth = 0.8 * Math.sin(seg(t, 2.0, 2.75) * PI); p.eyes = 0.2; p.armL = [-1.8, -0.2]; p.elbowL = -2.2; }
      return { a: { pos: SOFA_R, yaw: 0, p } }; }
    case 1: { seated(p); holdPhone(p, chatTex(false)); const k = seg(t, 2.9, 3.3); p.spine = -0.18 * k; p.eyes = 1 + 0.2 * k; p.brow = 0.6 * k; p.mouth = 0.55 * k; p.headYaw = 0.6 * seg(t, 3.4, 3.9); p.smile = t > 4.6 ? 0.9 : 0.1; if (t > 4.6) p.mouth = 0.2;
      return { a: { pos: SOFA_R, yaw: 0, p } }; }
    case 4: { seated(p); p.armL = [-0.5, -0.7]; p.armR = [-0.5, 0.7]; p.elbowL = p.elbowR = -1.3; p.headRoll = 0.15 * Math.sin(t * 2); p.smile = -0.3; p.brow = 0.3; p.eyes = 0.7; return { a: { pos: SOFA_R, yaw: 0, p } }; }
    case 5: { seated(p); p.headYaw = 0.5; p.smile = 0.7; p.eyes = 1.1; p.brow = 0.4; return { a: { pos: SOFA_R, yaw: 0, p } }; }
    case 7: { seated(p); p.spine = -0.38; p.headRoll = 0.3; p.headPitch = -0.1; p.eyes = 0.0; p.smile = 0.5; p.armL = [-2.75, -0.55]; p.armR = [-2.75, 0.55]; p.elbowL = p.elbowR = -2.1; return { a: { pos: SOFA_R, yaw: 0, p } }; }
    case 12: { seated(p); holdPhone(p, chatTex(true)); p.armR = [-1.3, 0.3]; p.elbowR = -1.5; p.headPitch = 0.12; p.mouth = mouthTalk(35.0, 37.3); p.smile = 0.5; p.eyes = 0.9; return { a: { pos: SOFA_R, yaw: 0, p } }; }
    case 16: { seated(p); holdPhone(p, chatTex(true)); p.brow = 0.5 - 0.5 * seg(t, 43.8, 44.4); p.smile = lerp(-0.2, 0.8, seg(t, 43.8, 44.4)); p.headYaw = 0.5; return { a: { pos: SOFA_R, yaw: 0, p } }; }
    case 17: { seated(p); p.headYaw = 0.55; const tap = seg(t, 46.6, 47.2); p.armL = [lerp(0, -1.45, tap), lerp(-0.1, -0.35, tap)]; p.elbowL = -0.2; p.smile = t > 47.3 ? 1 : 0.4; p.mouth = t > 47.3 ? 0.3 : 0; p.eyes = t > 47.6 ? 0.8 : 1;
      if (t > 47.9) { p.armR = [-1.3, 0.4]; p.elbowR = -1.9; } return { a: { pos: SOFA_R, yaw: 0, p } }; }
    case 20: { holdPhone(p, chatTex(true)); p.armR = [-1.4, 0.35]; p.elbowR = -1.3; p.smile = 1; p.mouth = mouthTalk(57.3, 59.0) * 0.7; p.armL = [-0.2, -0.6]; p.elbowL = -0.6; p.headYaw = -0.25 + 0.5 * seg(t, 59.5, 60.3); return { a: { pos: [-0.3, 0, -0.2], yaw: 0.25, p } }; }
    case 21: { seated(p); p.spine = -0.3; p.armL = [-2.75, -0.55]; p.armR = [-2.75, 0.55]; p.elbowL = p.elbowR = -2.1; p.eyes = 0.1; p.smile = 1; p.headRoll = 0.12; return { a: { pos: SOFA_R, yaw: 0, p } }; }
    default: return null;
  }
}

function museAt(t: number, i: number): Mu {
  const p = mRest(); const breathe = 0.03 * Math.sin(t * 3); p.squash = breathe; const blink = (t % 3.1) < 0.12 ? 0.1 : 1; p.eyes = blink;
  const wave = (side: "L" | "R", a: number) => { const w = 2.3 + 0.35 * Math.sin(t * 11); if (side === "L") p.armL = [-0.2, w * a]; else p.armR = [-0.2, w * a]; };
  const hop = (a: number, f = 6, h = 0.12) => Math.max(0, Math.sin((t - a) * f)) * h;
  switch (i) {
    case 1: { const k = seg(t, 2.95, 3.55); const from = add(SOFA_R, [0.32, 0.95, 0.45]), to: V = [0.55, 0, -0.55];
      const pos = L3(from, to, eout(k)); pos[1] = lerp(from[1], 0, k) + Math.sin(k * PI) * 0.45; const land = seg(t, 3.55, 3.75) * (1 - seg(t, 3.75, 4.0));
      p.squash = land * 1.4 + breathe; p.happy = t > 3.9 ? 1 : 0; p.mouth = t > 3.9 ? 0.5 : 0; if (t > 3.9) wave("R", 1);
      return { pos, yaw: -0.35, p, s: MS * lerp(0.08, 1, eout(k)) }; }
    case 2: { p.armL = [0, 0.55]; p.armR = [0, 0.55]; p.smile = 1; p.lean = -0.06; p.look = 0.2 * Math.sin(t * 0.8); if (t > 7.6) { p.happy = 1; p.mouth = 0.4; } return { pos: SP([0, 0, 0]), yaw: 0, p, s: MS }; }
    case 3: { p.happy = 1; p.mouth = 0.6; wave("L", 1); p.armR = [-0.4, 0.25]; return { pos: SP([0, hop(8.3, 7, 0.18), 0]), yaw: 0.15, p, s: MS }; }
    case 5: { const k = seg(t, 12.6, 13.0); p.armR = [-2.9, 0.15]; p.happy = t > 12.95 ? 1 : 0; p.mouth = 0.4; p.squash = (1 - seg(t, 12.95, 13.2)) * seg(t, 12.85, 12.95) + breathe;
      return { pos: [lerp(1.4, 0.35, eout(k)), Math.sin(k * PI) * 0.3, -0.2], yaw: -0.5, p, s: MS }; }
    case 6: { const k = sm(t, 14.8, 15.6); p.happy = 1; p.mouth = 0.4; p.armL = [-0.3, 0.9]; p.armR = [-0.3, 0.9]; const pos: V = SP([lerp(-0.55, 0.55, k), Math.sin(k * PI) * 0.6, 0.7]); return { pos, yaw: lerp(0.6, -0.6, k), p, s: MS }; }
    case 7: { p.armL = [-1.0 + 0.25 * Math.sin(t * 16), 0.15]; p.armR = [-1.0 + 0.25 * Math.sin(t * 16 + 1.5), 0.15]; p.look = 0.15 * Math.sin(t * 2); p.smile = 1; return { pos: [0.4, 0.405, -0.45], yaw: -0.4, p, s: MS * 0.5 }; }
    case 8: { p.happy = 1; p.mouth = 0.3; p.armL = [-1.8 + 0.4 * Math.sin(t * 6), 0.5]; p.armR = [-1.8 + 0.4 * Math.sin(t * 6 + PI), 0.5]; p.squash = 0.08 * Math.sin(t * 12) + breathe; return { pos: SP([0, 0, 0]), yaw: 0, p, s: MS }; }
    case 9: case 10: { p.armL = [-1.2, 1.0]; p.armR = [-1.2, 1.0]; p.happy = t % 2 < 1 ? 1 : 0; p.mouth = 0.3; p.look = 0.5 * Math.sin(t * 1.5); return { pos: SP([0, 0, 0]), yaw: 0, p, s: MS }; }
    case 11: { const j = sm(t, 33.1, 33.7); p.happy = t > 33.7 ? 1 : 0; p.mouth = t > 33.7 ? 0.7 : 0.2; if (t > 33.7) { p.armL = [-2.6, 0.5]; p.armR = [-2.6, 0.5]; }
      return { pos: SP([lerp(-1.4, 0, j), lerp(0, 1.05, j) + Math.sin(j * PI) * 0.6 + (t > 33.7 ? hop(33.7, 9, 0.08) : 0), lerp(0.6, -0.55, j)]), yaw: lerp(0.8, 0, j), p, s: MS }; }
    case 12: { p.tilt = 0.25 * Math.sin(t * 5) * seg(t, 35.5, 36.0); p.look = -0.45; p.smile = 1; p.happy = t > 36.4 ? 1 : 0; return { pos: [0.55, 0, -0.65], yaw: -0.6, p, s: MS }; }
    case 13: { p.look = t < 38.2 ? -0.5 : t < 38.8 ? 0.0 : t < 39.1 ? 0.5 : 0; p.armR = t > 39.1 ? [-2.4, 0.3] : [0, 0.18]; p.happy = t > 39.2 ? 1 : 0; return { pos: SP([0, 0, 0.6]), yaw: PI, p, s: MS }; }
    case 14: { p.armL = [-1.0 + 0.35 * Math.sin(t * 30), 0.35]; p.armR = [-1.0 + 0.35 * Math.sin(t * 30 + 2), 0.35]; p.eyes = 1.2; p.mouth = 0.3; p.lean = 0.12; return { pos: SP([0, 0, 0.3]), yaw: PI, p, s: MS }; }
    case 15: { p.happy = 1; p.mouth = 0.5; wave("L", 1); return { pos: SP([0.5, 0, 0]), yaw: -0.3, p, s: MS }; }
    case 16: { p.armL = [-1.5, 0.6]; p.armR = [-1.5, 0.6]; p.smile = 1; p.happy = t > 44.3 ? 1 : 0; return { pos: [0.6, 0, -0.75], yaw: -0.7, p, s: MS }; }
    case 17: { p.armL = [-2.0, 0.5]; p.armR = [-2.0, 0.5]; p.smile = 1; p.happy = t > 47.3 ? 1 : 0; p.mouth = t > 47.3 ? 0.5 : 0; p.squash = t > 47.3 ? 0.15 * Math.abs(Math.sin(t * 9)) : breathe; return { pos: [0.55, 0, -0.85], yaw: -0.8, p, s: MS }; }
    case 18: { const shake = t < 52.1 ? 0.12 * Math.sin(t * 30) * seg(t, 50.6, 51.0) : 0; p.armL = [-0.9, 0.5 + shake]; p.armR = [-0.9, 0.5 - shake]; p.eyes = 1.15;
      if (t > 52.2) { p.happy = 1; p.mouth = 0.6; p.armL = [-2.7 + 0.3 * Math.sin(t * 10), 0.6]; p.armR = [-2.7 + 0.3 * Math.sin(t * 10 + 2), 0.6]; p.squash = 0.12 * Math.abs(Math.sin(t * 8)); }
      return { pos: SP([-0.55, 0, 0.15]), yaw: 0.35, p, s: MS }; }
    case 19: { const strain = Math.sin(t * 20) * 0.05; p.armL = [-2.9, 0.25 + strain]; p.armR = [-2.9, 0.25 - strain]; p.eyes = 0.3; p.mouth = 0.4; p.squash = 0.12 + strain; return { pos: SP([-0.4, 0, 0.1]), yaw: 0.3, p, s: MS }; }
    case 20: { p.happy = 1; p.mouth = 0.4; wave("R", 1); return { pos: [0.4, 0, -0.25], yaw: -0.35, p, s: MS }; }
    case 21: { p.armL = [-1.0 + 0.25 * Math.sin(t * 16), 0.15]; p.armR = [-1.0 + 0.25 * Math.sin(t * 16 + 1.5), 0.15]; p.smile = 1; return { pos: [0.4, 0.405, -0.45], yaw: -0.4, p, s: MS * 0.5 }; }
    default: return null;
  }
}

// ------------------------------------------------------------------ camera
function camAt(t: number, r: Riya, mu: Mu): Cam {
  const i = shotAt(t), k = seg(t, S[i], S[i + 1]), e = eio(k);
  const rh: V = r ? headOf(r.a) : [0, 1.2, 0];
  switch (i) {
    case 0: return { pos: add(rh, [lerp(0.55, 0.4, e), 0.0, lerp(1.9, 1.45, e)]), target: add(rh, [0.05, -0.22, 0]), fov: 38 };
    case 1: return { pos: [lerp(1.7, 1.9, e), 1.15, 2.1], target: [0.0, 0.7, -1.0], fov: 46 };
    case 2: return { pos: SP([Math.sin(lerp(-0.35, 0.25, e)) * 2.0, 0.35, Math.cos(lerp(-0.35, 0.25, e)) * 2.0]), target: SP([0, 0.75, 0]), fov: 42 };
    case 3: return { pos: SP([lerp(0.4, 0.2, e), 0.9, lerp(2.2, 1.8, e)]), target: SP([0.1, 0.65, 0]), fov: 44, roll: 0.05 };
    case 4: return { pos: add(rh, [0.2, 0.05, lerp(1.6, 1.3, e)]), target: add(rh, [0, -0.15, 0]), fov: 44 };
    case 5: return { pos: [0.3, 1.1, 1.7], target: [-0.05, 0.8, -1.0], fov: 54 };
    case 6: return { pos: SP([lerp(-0.3, 0.3, e), 1.3, 4.4]), target: SP([0, 1.1, 0]), fov: 46 };
    case 7: return { pos: [lerp(0.1, 0.25, e), 1.45, lerp(1.6, 1.3, e)], target: [-0.05, 0.6, -1.0], fov: 56 };
    case 8: { const a = lerp(-0.5, 0.5, e); return { pos: SP([Math.sin(a) * 2.6, 1.1, Math.cos(a) * 2.6]), target: SP([0, 0.9, 0]), fov: 44 }; }
    case 9: { const a = lerp(0.6, -0.4, e); return { pos: SP([Math.sin(a) * 3.6, 1.4, Math.cos(a) * 3.6]), target: SP([0, 0.8, 0]), fov: 48 }; }
    case 10: { const a = lerp(-0.3, 0.6, e); return { pos: SP([Math.sin(a) * 3.4, 2.0, Math.cos(a) * 3.4]), target: SP([0, 0.8, 0]), fov: 54 }; }
    case 11: return { pos: SP([lerp(0.3, 0.1, e), 0.8, lerp(3.6, 3.2, e)]), target: SP([0, 1.25, -0.5]), fov: 50 };
    case 12: return { pos: [lerp(0.15, 0.0, e), 1.2, 1.9], target: [0.0, 0.75, -1.0], fov: 54 };
    case 13: return { pos: SP([lerp(0.6, 0.4, e), 1.15, 2.4]), target: SP([0, 1.0, -0.6]), fov: 46 };
    case 14: return { pos: SP([1.2, 1.35, 2.5]), target: SP([0, 0.9, -0.3]), fov: 46 };
    case 15: return { pos: SP([lerp(1.6, 1.3, e), 0.7, 2.0]), target: SP([0.1, 0.5, 0]), fov: 44 };
    case 16: return { pos: [lerp(-0.25, -0.1, e), 1.15, 1.9], target: [0.0, 0.85, -1.0], fov: 54 };
    case 17: return { pos: [lerp(0.3, 0.15, e), 1.05, 1.7], target: [0.0, 0.85, -1.0], fov: 56 };
    case 18: return { pos: SP([lerp(0.4, 0.2, e), 0.9, 3.0]), target: SP([0.0, 0.85, 0]), fov: 48 };
    case 19: return { pos: SP([lerp(0.15, 0.0, e), 1.0, 3.8]), target: SP([0, 1.0, 0]), fov: 48 };
    case 20: return { pos: [lerp(0.4, 0.2, e), lerp(0.55, 1.05, e), lerp(2.3, 2.0, e)], target: [0.0, 0.95, -0.25], fov: 46 };
    default: return { pos: [lerp(0.2, 0.3, e), lerp(1.4, 1.6, e), lerp(1.5, 2.1, e)], target: [-0.05, 0.6, -1.0], fov: 56 };
  }
}

// ------------------------------------------------------------------ per-shot props
const optTex = (n: number, stars: number) => cardTex("opt" + n, [[`Option ${n}`, 54, "#ffffff"], ["★★★★★".slice(0, stars) + "☆☆☆☆☆".slice(0, 5 - stars), 50, "#ffd24a"]]);
const formTex = () => tex2("form", 520, 520, (x, W, H) => { x.fillStyle = "rgba(24,16,56,0.85)"; rr(x, 4, 4, W - 8, H - 8, 34); x.fill(); x.font = F(800, 34); x.fillStyle = "#fff"; x.fillText("Booking form", 34, 66);
  ["Naam", "Seats", "Time"].forEach((l, i) => { x.fillStyle = "rgba(255,255,255,0.6)"; x.font = F(700, 24); x.fillText(l, 34, 130 + i * 120); x.strokeStyle = "rgba(255,255,255,0.35)"; x.lineWidth = 3; rr(x, 30, 145 + i * 120, W - 60, 60, 14); x.stroke(); }); });
const approveTex = (ok: boolean) => tex2("appr" + ok, 600, 420, (x, W, H) => { x.fillStyle = "rgba(24,16,56,0.9)"; rr(x, 4, 4, W - 8, H - 8, 40); x.fill(); x.textAlign = "center"; x.fillStyle = "#fff"; x.font = F(900, 42); x.fillText("Purchase final karein?", W / 2, 110);
  x.fillStyle = "rgba(255,255,255,0.6)"; x.font = F(600, 26); x.fillText("Aapki approval ke bina kuch nahi", W / 2, 160);
  x.strokeStyle = "rgba(255,255,255,0.4)"; x.lineWidth = 4; rr(x, 40, 240, 240, 100, 26); x.stroke(); x.fillStyle = "#bbb"; x.font = F(800, 34); x.fillText("Cancel", 160, 304);
  x.fillStyle = ok ? "#2ec87a" : "#8b5cf6"; rr(x, 320, 240, 240, 100, 26); x.fill(); x.fillStyle = "#fff"; x.fillText(ok ? "Approved ✓" : "Approve", 440, 304); });
const tagTex = () => tex2("tag", 600, 360, (x, W, H) => { const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, "#ffd24a"); g.addColorStop(1, "#ff8a3a"); x.fillStyle = g; x.beginPath(); x.moveTo(90, 10); x.lineTo(W - 10, 10); x.lineTo(W - 10, H - 10); x.lineTo(90, H - 10); x.lineTo(10, H / 2); x.closePath(); x.fill();
  x.fillStyle = "#2a1040"; x.beginPath(); x.arc(70, H / 2, 18, 0, PI * 2); x.fill(); x.textAlign = "center"; x.fillStyle = "#2a1040"; x.font = "150px Anton, Impact, sans-serif"; x.fillText("₹1,799", W / 2 + 40, 210); x.font = F(800, 40); x.fillText("per month se", W / 2 + 40, 290); });
const mailTex = () => cardTex("mailc", [["✉  Email bhejna  🔒", 44, "#fff"]], 600, 140);
const buyTex = () => cardTex("buyc", [["🛒  Purchase final  🔒", 44, "#fff"]], 600, 140);

const Extras: React.FC<{ t: number; i: number; mu: Mu; cam: Cam }> = ({ t, i, mu, cam }) => {
  const at = (v: V) => (onStage(i) ? SP(v) : v);
  const pop = (a: number, d = 0.35) => back(seg(t, a, a + d));
  switch (i) {
    case 0: return <group position={add(SOFA_R, [0.35, 1.45, 0.55])} rotation={[0, -0.2, 0]} scale={eout(seg(t, 0.3, 0.7))}><Panel tex={cardTex("ideas", [["Weekend plan?", 40, "#c8b8ff"], ["Ye rahe 5 ideas…", 44, "#fff"]], 520, 220)} w={0.62} h={0.26} /></group>;
    case 2: return null;
    case 3: return <>
      <group position={SP([0.28, 0, 0.05])} rotation={[0, -0.2, 0.08 * Math.sin(t * 3)]}><Flag t={t} /></group>
      {Array.from({ length: 90 }, (_, j) => { const r = rng(700 + j); const life = (t - 8.25 - r() * 0.3); if (life < 0) return null; const a = r() * PI * 2, v = 1.2 + r() * 1.5;
        return <mesh key={j} position={SP([Math.cos(a) * v * life * 0.6, 1.0 + v * life - 2.2 * life * life, Math.sin(a) * v * life * 0.4])} rotation={[t * 6 + j, t * 4, j]} material={mm("conf" + (j % 3), () => new THREE.MeshBasicMaterial({ color: ["#ff9933", "#ffffff", "#138808"][j % 3], side: THREE.DoubleSide, toneMapped: false }))}><planeGeometry args={[0.035, 0.02]} /></mesh>; })}
    </>;
    case 4: return <>{Array.from({ length: 6 }, (_, j) => { const a = (j / 6) * PI * 2 + t * 0.5; return <group key={j} position={add(SOFA_R, [0.1 + Math.cos(a) * 0.42, 1.38 + 0.08 * Math.sin(t * 2 + j), 0.25 + Math.sin(a) * 0.3])} scale={pop(10.1 + j * 0.15)}><Bulb on={Math.sin(t * 7 + j * 2) > 0.3 ? 1 : 0} /></group>; })}</>;
    case 5: return <>{Array.from({ length: 6 }, (_, j) => { const a = (j / 6) * PI * 2 + t * 0.5; const k = seg(t, 12.85 + j * 0.03, 13.05 + j * 0.03); return k < 1 ? <group key={j} position={add(SOFA_R, [0.1 + Math.cos(a) * (0.42 + k), 1.38, 0.25 + Math.sin(a) * 0.3])} scale={1 - k}><Bulb on={0} /></group> : null; })}</>;
    case 6: return <>
      <group position={SP([-0.62, 0, -0.3])} rotation={[0, 0.3, 0]}><group position={[0, 1.25, 0]} scale={9.5 * pop(14.0)}><Phone tex={chatTex(false)} glowC="#8b5cf6" /></group></group>
      <group position={SP([0.62, 0, -0.3])} rotation={[0, -0.3, 0]}><group position={[0, 1.25, 0]} scale={9.5 * pop(14.5)}><Phone tex={chatTex(true)} glowC="#2ec87a" /></group></group>
    </>;
    case 7: return <>
      <group position={[-0.05, 0.41, -0.25]} rotation={[-PI / 2, 0, 0.3]}><Phone tex={lockTex()} s={1.6} glowC="#ff6ad0" /></group>
      {[0, 1, 2].map((j) => <group key={j} position={[0.15 + j * 0.3, 1.02 + (j % 2) * 0.16, -0.55]} rotation={[0, 0, 0]} scale={pop(17.6 + j * 0.4)}><Panel tex={cardTex("work" + j, [[["Compare…", "Form ✓", "Cart ✓"][j], 56, "#fff"]], 420, 220)} w={0.34} h={0.18} edge={["#7ae8ff", "#ff7ad0", "#ffd24a"][j]} /></group>)}
    </>;
    case 8: {
      const items: [React.ReactNode, number][] = [[<Bowl />, 21.12], [<Bag />, 21.66], [<Ticket />, 22.5], [<Plane3 />, 23.78]];
      return <>{items.map(([n, a], j) => { const k = eout(seg(t, a - 0.25, a + 0.2)); const ang = (j / 4) * PI * 2 + t * 0.9; const orbit: V = SP([Math.cos(ang) * 0.85, 1.0 + 0.15 * Math.sin(t * 3 + j), Math.sin(ang) * 0.85]);
        const from = SP([(j - 1.5) * 1.5, 3.5, -2]); return k > 0 ? <group key={j} position={L3(from, orbit, k)} rotation={[0, t + j, 0]} scale={1.3 * back(seg(t, a - 0.25, a + 0.25))}>{n}</group> : null; })}</>;
    }
    case 9: case 10: return <>{BRANDS.map(([n, a, c], j) => { const ang = (j / 7) * PI * 2 + t * 0.25; const pos = SP([Math.cos(ang) * 1.7, 0.9 + (j % 2) * 0.35, Math.sin(ang) * 1.7]); const k = seg(t, a - 0.1, a + 0.3);
      if (k <= 0) return null; return <group key={j}>
        <group position={pos} rotation={[0, Math.atan2(cam.pos[0] - pos[0], cam.pos[2] - pos[2]) + (1 - eout(k)) * PI, 0]} scale={back(k)}><Panel tex={brandTex(n, c)} w={0.75} h={0.29} edge={c} /></group>
        <Beam a={SP([0, 0.7, 0])} b={pos} c={c} k={eout(k)} />
      </group>; })}</>;
    case 11: return <group position={SP([0, -1.6 + 1.6 * eout(seg(t, 31.7, 32.4)), -0.6])}><group position={[0, 1.6, 0]}><BigText tex={bigTex("20p", "20+", "#ffffff", "#ffb04a")} w={2.4} h={1.2} /></group></group>;
    case 12: return <>{[0, 1, 2, 3].map((j) => { const k = ((t * 0.9 + j * 0.25) % 1); return <mesh key={j} position={L3(add(SOFA_R, [0.45, 1.05, 0.5]), [0.55, 0.75, -0.65], k)} rotation={[0, 1.2, 0]} scale={0.05 + 0.12 * Math.sin(k * PI)} material={mm("wave", () => glow("#7ae8ff", 0.8))}><torusGeometry args={[1, 0.08, 8, 24]} /></mesh>; })}</>;
    case 13: return <>{[1, 2, 3].map((n) => { const best = n === 2; const w = best ? seg(t, 39.0, 39.4) : 0; return <group key={n} position={SP([(n - 2) * 0.85, 1.25 + (best ? w * 0.2 : 0), -0.2 + w * 0.6])} rotation={[0, -(n - 2) * 0.25, 0]} scale={pop(37.6 + n * 0.15) * (best ? 1 + 0.25 * w : t > 39.0 ? 0.85 : 1)}>
      <Panel tex={optTex(n, [3, 5, 4][n - 1])} w={0.72} h={0.44} edge={best && w > 0.5 ? "#2ec87a" : "#c08aff"} /></group>; })}</>;
    case 14: return <>
      <group position={SP([0, 0.55, 0.0])} rotation={[-0.9, 0, 0]}><Bx p={[0, 0, 0]} s={[0.7, 0.25, 0.03]} m={mm("kb", () => std("#2a2240", 0.4, 0.3, "#8b5cf6", 0.3))} />
        {Array.from({ length: 30 }, (_, j) => <Bx key={j} p={[-0.3 + (j % 10) * 0.066, -0.08 + Math.floor(j / 10) * 0.075, 0.02]} s={[0.055, 0.06, 0.015 + (Math.sin(t * 40 + j * 3) > 0.7 ? -0.008 : 0)]} m={mm("key" + (Math.sin(t * 40 + j * 3) > 0.7), () => Math.sin(t * 40 + j * 3) > 0.7 ? glow("#ffd24a") : std("#e8e0f8", 0.4))} />)}</group>
      <group position={SP([0, 1.35, -0.45])} scale={pop(40.0)}><Panel tex={formTex()} w={0.8} h={0.8} />
        {[0, 1, 2].map((j) => <mesh key={j} position={[-0.32 + 0.32 * seg(t, 40.25 + j * 0.3, 40.55 + j * 0.3), 0.06 - j * 0.185, 0.003]} scale={[0.64 * seg(t, 40.25 + j * 0.3, 40.55 + j * 0.3) + 0.001, 0.06, 1]} material={mm("fill", () => glow("#8b5cf6", 0.85))}><planeGeometry args={[1, 1]} /></mesh>)}</group>
    </>;
    case 15: return <group position={SP([lerp(-2.2, -0.35, eout(seg(t, 41.3, 41.8))), 0, 0.1])} rotation={[0, 0.5, 0]} scale={1.6}><Cart /></group>;
    case 16: return <>
      <mesh position={add(SOFA_R, [0.45, 1.05, 0.5])} scale={0.28 * pop(42.9)} material={mm("shield", () => new THREE.MeshBasicMaterial({ color: "#2ec87a", transparent: true, opacity: 0.25, toneMapped: false, depthWrite: false }))}><sphereGeometry args={[1, 32, 20]} /></mesh>
      <group position={[0.05, 1.6, -0.9]} rotation={[0, 0.5, 0]} scale={pop(43.6)}><Panel tex={mailTex()} w={0.6} h={0.14} edge="#ff5a7a" /></group>
      <group position={[0.15, 1.38, -0.8]} rotation={[0, 0.5, 0]} scale={pop(44.3)}><Panel tex={buyTex()} w={0.6} h={0.14} edge="#ff5a7a" /></group>
    </>;
    case 17: return mu ? <group position={add(mu.pos, [-0.05, 0.95, 0.25])} rotation={[0, -0.55, 0]} scale={pop(45.3)}><Panel tex={approveTex(t > 47.2)} w={0.6} h={0.42} edge={t > 47.2 ? "#2ec87a" : "#c08aff"} /></group> : null;
    case 18: { const o = sm(t, 52.1, 52.5); return <>
      <group position={SP([0.35, 0, 0.1])} rotation={[0, -0.3 + (t < 52.1 ? 0.06 * Math.sin(t * 30) * seg(t, 50.6, 51) : 0), 0]}><Gift open={o} /></group>
      {o > 0 ? <group position={SP([0.1, 0.6 + 0.85 * eout(seg(t, 52.2, 52.8)), 0.1])} scale={back(seg(t, 52.2, 52.6))}><BigText tex={bigTex("free", "FREE", "#ffffff", "#3ae88a")} w={1.0} h={0.5} shade="#0a5a3a" /></group> : null}
      {t > 52.2 ? Array.from({ length: 70 }, (_, j) => { const r = rng(800 + j); const life = t - 52.2 - r() * 0.2; if (life < 0) return null; const a = r() * PI * 2, v = 1 + r() * 1.6;
        return <mesh key={j} position={SP([0.35 + Math.cos(a) * v * life * 0.5, 0.5 + v * life - 2 * life * life, 0.1 + Math.sin(a) * v * life * 0.5])} rotation={[t * 5 + j, j, t * 3]} material={mm("cf" + (j % 4), () => new THREE.MeshBasicMaterial({ color: ["#ffd24a", "#ff4a9a", "#3ae8ff", "#3ae88a"][j % 4], side: THREE.DoubleSide, toneMapped: false }))}><planeGeometry args={[0.035, 0.02]} /></mesh>; }) : null}
    </>; }
    case 19: return <>
      {mu ? <group position={add(mu.pos, [0, 1.05 * MS, 0.05])} scale={0.7}><Dumbbell /></group> : null}
      <group position={SP([0.42, 1.75 - 0.25 * eout(seg(t, 54.2, 54.8)), 0.2])} rotation={[0, -0.25, 0.25 * Math.sin((t - 54.2) * 4) * Math.exp(-(t - 54.2) * 1.2) * (t > 54.2 ? 1 : 0)]} scale={pop(54.2, 0.4)}>
        <mesh position={[0, 0.5, 0]} material={mm("str", () => std("#ffffff", 0.5))}><cylinderGeometry args={[0.004, 0.004, 1, 6]} /></mesh>
        <mesh rotation={[0, 0, 0]}><planeGeometry args={[0.75, 0.45]} /><meshBasicMaterial map={tagTex()} transparent toneMapped={false} side={THREE.DoubleSide} /></mesh>
      </group>
    </>;
    default: void at; return null;
  }
};
const Beam: React.FC<{ a: V; b: V; c: string; k: number }> = ({ a, b, c, k }) => {
  const e = L3(a, b, k); const mid = L3(a, e, 0.5); const d = Math.hypot(e[0] - a[0], e[1] - a[1], e[2] - a[2]);
  const q = useMemo(() => new THREE.Quaternion(), []); q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(e[0] - a[0], e[1] - a[1], e[2] - a[2]).normalize());
  return <mesh position={mid} quaternion={q} material={mm("beam" + c, () => glow(c, 0.7))}><cylinderGeometry args={[0.008, 0.008, Math.max(0.001, d), 6]} /></mesh>;
};

const CameraRig: React.FC<{ cam: Cam }> = ({ cam }) => {
  const { camera } = useThree(); const c = camera as THREE.PerspectiveCamera;
  c.position.set(...cam.pos); c.fov = cam.fov; c.near = 0.02; c.far = 1500;
  c.up.set(Math.sin(cam.roll ?? 0), Math.cos(cam.roll ?? 0), 0); c.lookAt(new THREE.Vector3(...cam.target)); c.updateProjectionMatrix();
  return null;
};
const PC = new THREE.PerspectiveCamera(40, 1080 / 1920, 0.02, 1500);
function proj(cam: Cam, p: V): [number, number] {
  PC.fov = cam.fov; PC.position.set(...cam.pos); PC.up.set(Math.sin(cam.roll ?? 0), Math.cos(cam.roll ?? 0), 0); PC.lookAt(new THREE.Vector3(...cam.target)); PC.updateProjectionMatrix(); PC.updateMatrixWorld();
  const v = new THREE.Vector3(...p).project(PC); return [((v.x + 1) / 2) * 1080, ((1 - v.y) / 2) * 1920];
}

const Scene: React.FC<{ t: number; cam: Cam; r: Riya; mu: Mu }> = ({ t, cam, r, mu }) => {
  const i = shotAt(t); const stage = onStage(i);
  return <>
    <CameraRig cam={cam} />
    <Sky stage={stage} />
    {stage ? <Stage t={t} rays={i === 2 ? eout(seg(t, 6.0, 7.0)) : i === 11 || i === 18 ? 0.8 : 0} /> : <Room t={t} />}
    {r ? <group position={r.a.pos} rotation={[0, r.a.yaw, 0]}><Human look={RIYA} p={r.a.p} /></group> : null}
    {mu ? <group position={mu.pos} rotation={[0, mu.yaw, 0]} scale={mu.s ?? MS}><MuseBot p={mu.p} /></group> : null}
    <Extras t={t} i={i} mu={mu} cam={cam} />
  </>;
};

// ------------------------------------------------------------------ 2D motion graphics
const Slam: React.FC<{ t: number; at: number; out?: number; y: number; size: number; children: React.ReactNode; grad?: string }> = ({ t, at, out = 99, y, size, children, grad }) => {
  const k = seg(t, at, at + 0.3); if (k <= 0 || t > out) return null; const e = eout(k); const o = 1 - seg(t, out - 0.2, out);
  return <div style={{ position: "absolute", left: 0, width: 1080, top: y, textAlign: "center", transform: `scale(${3.2 - 2.2 * e})`, filter: `blur(${(1 - e) * 16}px)`, opacity: clamp(k * 3) * o }}>
    <span style={{ fontFamily: "Anton", fontSize: size, letterSpacing: 4, lineHeight: 1, background: grad ?? "linear-gradient(175deg,#fff,#ffd24a 55%,#ff8a3a)", WebkitBackgroundClip: "text", color: "transparent", filter: "drop-shadow(0 8px 0 rgba(40,0,60,0.55)) drop-shadow(0 0 30px rgba(255,90,200,0.6))" }}>{children}</span>
  </div>;
};
const Chip: React.FC<{ at: [number, number]; k: number; c: string; children: React.ReactNode }> = ({ at, k, c, children }) => k <= 0 ? null :
  <div style={{ position: "absolute", left: at[0], top: at[1], transform: `translate(-50%,-50%) scale(${back(clamp(k))})`, padding: "14px 30px", borderRadius: 999, background: "rgba(20,14,46,0.88)", border: `4px solid ${c}`, boxShadow: `0 0 30px ${c}88`, color: "#fff", fontFamily: "PoppinsB", fontSize: 40, whiteSpace: "nowrap" }}>{children}</div>;
const Burst: React.FC<{ t: number; at: number; x: number; y: number; c?: string }> = ({ t, at, x, y, c = "#ffd24a" }) => {
  const k = seg(t, at, at + 0.45); if (k <= 0 || k >= 1) return null;
  return <svg style={{ position: "absolute", left: x - 260, top: y - 260, width: 520, height: 520 }} viewBox="-260 -260 520 520">
    {Array.from({ length: 12 }, (_, j) => { const a = (j / 12) * PI * 2, r0 = 60 + 150 * eout(k), r1 = r0 + 70 * (1 - k); return <line key={j} x1={Math.cos(a) * r0} y1={Math.sin(a) * r0} x2={Math.cos(a) * r1} y2={Math.sin(a) * r1} stroke={j % 2 ? c : "#ff6ad0"} strokeWidth={10 * (1 - k) + 2} strokeLinecap="round" />; })}
    <circle r={40 + 200 * eout(k)} fill="none" stroke="#fff" strokeWidth={6 * (1 - k)} />
  </svg>;
};
const Overlays: React.FC<{ t: number; cam: Cam; r: Riya; mu: Mu }> = ({ t, cam, mu }) => {
  const i = shotAt(t); const Pj = (p: V) => proj(cam, p);
  return <>
    {i === 1 && mu ? <Burst t={t} at={3.55} {...(([x, y]) => ({ x, y }))(Pj(add(mu.pos, [0, 0.2, 0])))} /> : null}
    {i === 2 ? <><Chip at={[540, 420]} k={seg(t, 6.3, 6.6)} c="#ff6ad0">Meta ka personal AI agent</Chip><Slam t={t} at={7.95} y={1260} size={250} grad="linear-gradient(175deg,#fff,#ff9ad8 55%,#b58aff)">MUSE</Slam></> : null}
    {i === 3 ? <Slam t={t} at={8.75} y={330} size={150} grad="linear-gradient(180deg,#ff9933 0%,#ff9933 36%,#ffffff 36%,#ffffff 64%,#138808 64%)">INDIA MEIN LAUNCH</Slam> : null}
    {i === 5 ? <Slam t={t} at={12.95} y={360} size={130}>MUSE ALAG HAI</Slam> : null}
    {i === 6 ? <><Chip at={(([x, y]) => [x, y - 40] as [number, number])(Pj(SP([-0.62, 2.1, -0.3])))} k={seg(t, 15.2, 15.5)} c="#b58aff">iOS</Chip><Chip at={(([x, y]) => [x, y - 40] as [number, number])(Pj(SP([0.62, 2.1, -0.3])))} k={seg(t, 15.6, 15.9)} c="#2ec87a">WhatsApp</Chip></> : null}
    {i === 7 ? <Slam t={t} at={17.9} y={360} size={120}>BACKGROUND MEIN</Slam> : null}
    {i === 7 ? <div style={{ position: "absolute", left: 150, top: 760 - (t - 17.3) * 30, fontFamily: "Anton", fontSize: 90, color: "#fff", opacity: 0.85 * seg(t, 17.6, 18.0), textShadow: "0 0 20px #7ae8ff" }}>Zz</div> : null}
    {i === 11 ? <Slam t={t} at={32.5} y={380} size={110}>INDIAN BRANDS</Slam> : null}
    {i === 15 ? <><Slam t={t} at={41.75} y={380} size={170} grad="linear-gradient(175deg,#fff,#3ae88a)">READY ✓</Slam><Burst t={t} at={41.75} x={540} y={470} c="#3ae88a" /></> : null}
    {i === 16 ? <Slam t={t} at={42.75} y={340} size={120}>TENSION MAT LO</Slam> : null}
    {i === 17 ? <Burst t={t} at={47.2} {...(([x, y]) => ({ x, y }))(mu ? Pj(add(mu.pos, [0.05, 0.85, 0.3])) : [540, 800])} c="#2ec87a" /> : null}
    {i === 18 ? <Burst t={t} at={52.2} {...(([x, y]) => ({ x, y }))(Pj(SP([0.35, 0.5, 0.1])))} /> : null}
    {i === 19 ? <Chip at={[540, 380]} k={seg(t, 53.3, 53.6)} c="#ff8a3a">Heavy users ke liye</Chip> : null}
    {i === 20 ? <><Chip at={[360, 420]} k={seg(t, 59.3, 59.6)} c="#b58aff">iOS</Chip><Chip at={[720, 420]} k={seg(t, 59.7, 60.0)} c="#2ec87a">WhatsApp</Chip></> : null}
  </>;
};

const CAPS: Cap[] = [
  [0.0, "Bhai, ab *AI* sirf sawaalon ke"], [1.9, "*jawab* nahi dega,"], [2.82, "ab woh aapke saare *kaam*"], [4.4, "*khud* kar ke dega,"], [5.78, "kyunki *Meta* ka personal *AI agent*"],
  [8.1, "*Muse* ab *India* mein launch ho gaya hai."], [10.5, "Abhi tak hum chatbots se"], [11.6, "sirf *ideas* lete the,"], [12.7, "par *Muse* alag hai."], [13.92, "Yeh seedha aapke *iOS*"],
  [15.5, "aur *WhatsApp* par kaam karta hai,"], [17.24, "aur woh bhi *background* mein,"], [18.5, "chahe aap app band hi kyun na kar do."], [20.6, "*Khana* mangwana ho ya *grocery*,"], [22.5, "*movie tickets* book karni ho ya *travel*,"],
  [24.16, "Muse launch par hi"], [25.6, "*Zomato*, *Swiggy*, *Blinkit*,"], [27.9, "*BigBasket*, *BookMyShow*,"], [29.7, "*MakeMyTrip* aur *Urban Company*"], [31.7, "jaise *20 se zyada*"],
  [33.0, "Indian brands se connect hota hai."], [34.93, "Bas normal baat ki tarah"], [36.1, "bolo ki aapko kya chahiye,"], [37.52, "Muse khud *options compare* karega,"], [40.0, "*forms* bharega,"],
  [41.0, "aur aapka *cart* ya booking *ready* kar dega."], [42.68, "Aur *tension* bilkul mat lo,"], [44.0, "koi bhi *email* bhejne ya *purchase*"], [45.8, "final karne se pehle"], [47.0, "yeh hamesha aapki *approval* maangta hai."],
  [48.74, "Sabse badhiya baat?"], [50.2, "Iska basic plan bilkul *free* hai,"], [53.16, "aur heavy users ke liye"], [54.6, "*1,799 rupaye* per month se"], [56.0, "paid plans bhi hain."],
  [57.3, "Toh der kis baat ki?"], [58.8, "Abhi *iOS* ya *WhatsApp* par"], [60.3, "Meta ka *Muse* try karo,"], [61.86, "aur apne daily kaam"], [62.9, "*AI* ke bharose chhod do."],
];

const Screen: React.FC<{ t: number }> = ({ t }) => {
  const i = shotAt(t);
  return <>
    <div style={{ position: "absolute", left: 0, width: 1080, top: 290, textAlign: "center", color: "#fff", fontFamily: "PoppinsM", fontSize: 30, textShadow: "0 2px 8px rgba(0,0,0,0.8)", opacity: i === 21 ? 0 : 0.92 }}>{HANDLE}</div>
    {i === 21 ? <div style={{ position: "absolute", left: 0, width: 1080, top: 340, textAlign: "center", opacity: seg(t, 63.6, 64.0), transform: `scale(${1.25 - 0.25 * eout(seg(t, 63.6, 64.0))})` }}>
      <div style={{ display: "inline-flex", alignItems: "center", gap: 22, padding: "18px 34px", borderRadius: 999, background: "rgba(20,14,46,0.9)", border: "4px solid #ff6ad0", boxShadow: "0 0 40px #ff6ad088" }}>
        <img src={staticFile("muse.png")} style={{ width: 86, height: 86, borderRadius: 43, objectFit: "cover", background: "#fff" }} />
        <span style={{ fontFamily: "PoppinsB", fontSize: 46, color: "#fff" }}>{HANDLE}</span>
      </div>
      <div style={{ marginTop: 18, fontFamily: "PoppinsB", fontSize: 38, color: "#ffd24a" }}>Follow for daily AI updates</div>
    </div> : null}
    <Captions caps={CAPS} t={t} end={64.4} y={1160} accent="#ffd24a" size={64} />
  </>;
};

export const Muse: React.FC = () => {
  const frame = useCurrentFrame(); const t = frame / FPS; const i = shotAt(t);
  const r = riyaAt(t, i); const mu = museAt(t, i); const cam = camAt(t, r, mu);
  const grade = i === 4 ? "saturate(0.45) contrast(1.05) brightness(0.92) hue-rotate(10deg)" : "contrast(1.08) saturate(1.22) brightness(1.03)";
  return <AbsoluteFill style={{ backgroundColor: "#2a1a5a" }}>
    <TransitionLayer shots={SHOTS} t={t} grade={grade}>
      <ThreeCanvas width={1080} height={1920} camera={{ fov: 40, position: [0, 1.5, 3] }}><Scene t={t} cam={cam} r={r} mu={mu} /></ThreeCanvas>
      <Overlays t={t} cam={cam} r={r} mu={mu} />
    </TransitionLayer>
    <Vignette />
    <Grain frame={frame} amount={0.025} />
    <Screen t={t} />
    <AbsoluteFill style={{ background: "#fff", opacity: 0 }} />
  </AbsoluteFill>;
};
void END;
