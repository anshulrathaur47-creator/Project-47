import * as THREE from "three";
import { useMemo } from "react";
import { ThreeCanvas } from "@remotion/three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { HLook, HPose, Human, canvasTex, clamp, hRest, lerp, mat, plainMat, rng, seg } from "./Real";
import { Act, Blob, Cam, CameraRig, Grade, Overlay, Sub, V, add, arc, faceCam, gradeFilter, headOf, layerTransform, lerp3, yawTo } from "./Stage";
import { Heart } from "./Croc";

// "99 wala saanp" — the snakes-and-ladders story (reel DgwPhtRRBda). See notes.md.
export const DURATION = 1784;
const FPS = 30;
const END = DURATION / FPS;
const PI = Math.PI;

const SUBS: Sub[] = [
  [0.0, 3.45, "साँप-सीढ़ी का 99 वाला साँप याद है?"],
  [4.0, 6.2, "सबने उसे सबसे बड़ा विलेन बोला,"],
  [6.24, 9.7, "और वो वहाँ बैठा क्यों था, ये किसी ने नहीं बताया।"],
  [9.94, 11.8, "बस एक घर बाकी होता था,"],
  [11.96, 13.34, "जीत सामने होती थी,"],
  [13.38, 16.4, "और वो काट लेता था — गोटी सीधा नीचे,"],
  [16.44, 18.05, "और बच्चे चिल्लाते — फिर से!"],
  [18.1, 22.95, "पर सच ये था — जैसे ही कोई 100 पे पहुँचता, खेल ख़त्म।"],
  [23.12, 26.1, "बोर्ड बंद, डब्बा अलमारी में, और अँधेरा।"],
  [26.4, 30.3, "इसलिए वो हर बार काटता था — ताकि खेल थोड़ा और चले,"],
  [30.46, 32.9, "ताकि भाई-बहन थोड़ी देर और साथ बैठें,"],
  [32.94, 36.2, "ताकि घर में हँसी थोड़ी देर और गूँजे।"],
  [36.46, 39.5, "फिर बच्चे बड़े हो गए, हाथ में फ़ोन आ गए,"],
  [39.66, 42.5, "बोर्ड अलमारी के ऊपर धूल में पड़ा रह गया।"],
  [42.78, 45.25, "आज भी वो साँप 99 पे बैठा है,"],
  [45.34, 48.3, "इंतज़ार में, कि कोई फिर से पासा फेंकेगा।"],
  [48.64, 53.95, "सीख: जो तुम्हें रोज़ रोकता था, शायद वो तुम्हें जाने नहीं देना चाहता था।"],
  [54.14, 56.6, "ऐसी कहानियों के लिए फ़ॉलो करो।"],
];
const T = {
  villain: 4.0, kidsPoint: 5.2, why: 6.24, oneLeft: 9.94, throwB: 11.96, hopB: 13.36, bite: 13.64, slide: 14.52, shout: 16.44,
  truth: 18.1, rewindEnd: 19.2, throwS: 19.4, hopS: 20.7, over: 21.68, standUp: 22.0, lid: 23.12, inside: 24.0, doors: 24.95, dark: 25.55,
  kind: 26.4, wink: 27.2, hop2: 27.95, bite2: 28.42, slide2: 28.6, together: 30.46, laugh: 32.94, grow: 36.46, phones: 38.14,
  dust: 39.66, today: 42.78, wait: 45.34, moral: 48.64, follow: 54.14,
};

// ---------------------------------------------------------------- board geometry
const BS = 0.8, CELL = 0.08;
const cellXZ = (n: number): [number, number] => {
  const row = Math.floor((n - 1) / 10); let col = (n - 1) % 10; if (row % 2 === 1) col = 9 - col;
  return [-0.36 + col * CELL, 0.36 - row * CELL];
};
const BOARD_Y = 0.03; // top of the board (sits on the rug)
const cellP = (n: number, y = BOARD_Y): V => { const [x, z] = cellXZ(n); return [x, y, z]; };
const SNAKE_PTS: [number, number][] = [[-0.28, -0.36], [-0.12, -0.31], [0.06, -0.22], [0.14, -0.12], [0.02, -0.02], [-0.18, 0.04], [-0.24, 0.13], [-0.06, 0.19], [0.08, 0.24], [-0.12, 0.28]];
const LADDERS: [number, number][] = [[4, 25], [13, 46], [33, 49], [42, 63], [50, 69], [62, 81], [74, 92]];
const SMALL_SNAKES: [number, number][] = [[27, 5], [40, 3], [54, 31], [66, 45], [76, 58], [89, 53]];

const boardTex = () => canvasTex("sssboard", 1024, (x, n) => {
  const cs = n / 10;
  const cols = ["#f6d24a", "#f08a4a", "#5cc0e8", "#8ad25a", "#f27aa8", "#ffffff"];
  for (let r = 0; r < 10; r++) for (let c = 0; c < 10; c++) {
    x.fillStyle = cols[(r * 3 + c) % cols.length]; x.fillRect(c * cs, (9 - r) * cs, cs, cs);
    const num = r * 10 + (r % 2 === 0 ? c : 9 - c) + 1;
    x.fillStyle = "#3a2410"; x.font = `bold ${cs * 0.3}px sans-serif`; x.textAlign = "left"; x.textBaseline = "top"; x.fillText(String(num), c * cs + 6, (9 - r) * cs + 5);
  }
  x.strokeStyle = "rgba(60,30,10,0.55)"; x.lineWidth = 3;
  for (let i = 0; i <= 10; i++) { x.beginPath(); x.moveTo(i * cs, 0); x.lineTo(i * cs, n); x.stroke(); x.beginPath(); x.moveTo(0, i * cs); x.lineTo(n, i * cs); x.stroke(); }
  const px = (k: number): [number, number] => { const [bx, bz] = cellXZ(k); return [((bx + 0.4) / BS) * n, ((bz + 0.4) / BS) * n]; };
  for (const [a, b] of LADDERS) {
    const [x0, y0] = px(a), [x1, y1] = px(b); const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy), nx = (-dy / L) * 16, ny = (dx / L) * 16;
    x.strokeStyle = "#8a4a1a"; x.lineWidth = 7;
    x.beginPath(); x.moveTo(x0 + nx, y0 + ny); x.lineTo(x1 + nx, y1 + ny); x.moveTo(x0 - nx, y0 - ny); x.lineTo(x1 - nx, y1 - ny); x.stroke();
    for (let k = 1; k < L / 26; k++) { const u = (k * 26) / L; x.beginPath(); x.moveTo(x0 + dx * u + nx, y0 + dy * u + ny); x.lineTo(x0 + dx * u - nx, y0 + dy * u - ny); x.stroke(); }
  }
  for (const [a, b] of SMALL_SNAKES) {
    const [x0, y0] = px(a), [x1, y1] = px(b); const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy);
    x.strokeStyle = "#6a1a7a"; x.lineCap = "round";
    for (let k = 0; k < 40; k++) { const u = k / 40, u2 = (k + 1) / 40; const w = Math.sin(u * PI * 3) * 18, w2 = Math.sin(u2 * PI * 3) * 18;
      x.lineWidth = 16 - u * 11; x.beginPath(); x.moveTo(x0 + dx * u - (dy / L) * w, y0 + dy * u + (dx / L) * w); x.lineTo(x0 + dx * u2 - (dy / L) * w2, y0 + dy * u2 + (dx / L) * w2); x.stroke(); }
    x.fillStyle = "#6a1a7a"; x.beginPath(); x.ellipse(x0, y0, 15, 12, 0, 0, PI * 2); x.fill();
    x.fillStyle = "#fff"; x.beginPath(); x.arc(x0 - 5, y0 - 3, 4, 0, PI * 2); x.arc(x0 + 5, y0 - 3, 4, 0, PI * 2); x.fill();
  }
  x.strokeStyle = "#7a3a12"; x.lineWidth = 18; x.strokeRect(0, 0, n, n);
}, [1, 1]);
const rugTex = () => canvasTex("sssrug", 512, (x, n, r) => {
  x.fillStyle = "#8a1e22"; x.fillRect(0, 0, n, n);
  x.strokeStyle = "#e0b040"; x.lineWidth = 10; x.strokeRect(24, 24, n - 48, n - 48); x.lineWidth = 4; x.strokeRect(46, 46, n - 92, n - 92);
  x.fillStyle = "#1e3a6a"; x.beginPath(); x.moveTo(n / 2, 110); x.lineTo(n - 110, n / 2); x.lineTo(n / 2, n - 110); x.lineTo(110, n / 2); x.closePath(); x.fill();
  x.fillStyle = "#e0b040"; for (let i = 0; i < 4; i++) { x.beginPath(); x.arc(n / 2 + Math.cos((i * PI) / 2) * 150, n / 2 + Math.sin((i * PI) / 2) * 150, 18, 0, PI * 2); x.fill(); }
  for (let i = 0; i < 2500; i++) { x.globalAlpha = 0.08; x.fillStyle = r() < 0.5 ? "#000" : "#fff"; x.fillRect(r() * n, r() * n, 2, 2); } x.globalAlpha = 1;
});
const floorTex = () => canvasTex("sssfloor", 512, (x, n, r) => {
  for (let i = 0; i < 8; i++) { const c = 150 + Math.floor(r() * 30); x.fillStyle = `rgb(${c},${Math.floor(c * 0.68)},${Math.floor(c * 0.42)})`; x.fillRect(0, i * 64, n, 64);
    for (let k = 0; k < 40; k++) { x.globalAlpha = 0.12; x.strokeStyle = "#3a2010"; x.beginPath(); const y = i * 64 + r() * 64; x.moveTo(0, y); x.bezierCurveTo(n * 0.3, y + 4, n * 0.6, y - 4, n, y + 2); x.stroke(); }
    x.globalAlpha = 1; x.fillStyle = "rgba(40,20,10,0.6)"; x.fillRect(0, i * 64, n, 2); x.fillRect(((i * 211) % n), i * 64, 2, 64); }
}, [3, 3]);
const wallTex = () => canvasTex("ssswall", 256, (x, n, r) => { x.fillStyle = "#e6cfa8"; x.fillRect(0, 0, n, n); for (let i = 0; i < 3000; i++) { x.globalAlpha = 0.05; x.fillStyle = r() < 0.5 ? "#7a5a30" : "#fff"; x.fillRect(r() * n, r() * n, 3, 3); } x.globalAlpha = 1; }, [3, 2]);
const lidTex = (dusty: boolean) => canvasTex("ssslid" + dusty, 512, (x, n, r) => {
  const g = x.createLinearGradient(0, 0, n, n); g.addColorStop(0, "#d8342a"); g.addColorStop(1, "#8a1218"); x.fillStyle = g; x.fillRect(0, 0, n, n);
  x.strokeStyle = "#f6d24a"; x.lineWidth = 14; x.strokeRect(20, 20, n - 40, n - 40);
  x.fillStyle = "#f6d24a"; x.textAlign = "center"; x.font = "bold 92px 'Noto Sans Devanagari', sans-serif"; x.fillText("साँप सीढ़ी", n / 2, 190);
  x.strokeStyle = "#3aa04a"; x.lineCap = "round"; for (let k = 0; k < 30; k++) { const u = k / 30; x.lineWidth = 34 - u * 24; x.beginPath(); x.moveTo(120 + u * 280, 330 + Math.sin(u * 9) * 40); x.lineTo(120 + (u + 1 / 30) * 280, 330 + Math.sin((u + 1 / 30) * 9) * 40); x.stroke(); }
  x.fillStyle = "#3aa04a"; x.beginPath(); x.ellipse(112, 330, 34, 26, 0, 0, PI * 2); x.fill(); x.fillStyle = "#fff"; x.beginPath(); x.arc(102, 322, 9, 0, PI * 2); x.arc(124, 322, 9, 0, PI * 2); x.fill();
  x.fillStyle = "#fff"; x.font = "bold 44px sans-serif"; x.fillText("1 – 100", n / 2, 450);
  if (dusty) { for (let i = 0; i < 9000; i++) { x.globalAlpha = 0.35 * r(); x.fillStyle = r() < 0.7 ? "#c8c0b0" : "#8a8070"; x.fillRect(r() * n, r() * n, 2 + r() * 3, 2 + r() * 3); } x.globalAlpha = 0.45; x.fillStyle = "#b8b0a0"; x.fillRect(0, 0, n, n); x.globalAlpha = 1; }
});
const diceTex = (v: number) => canvasTex("sssdie" + v, 128, (x, n) => {
  x.fillStyle = "#fbf8f0"; x.fillRect(0, 0, n, n); x.fillStyle = v === 1 ? "#d0202a" : "#1a1a1a";
  const P: Record<number, [number, number][]> = { 1: [[0.5, 0.5]], 2: [[0.27, 0.27], [0.73, 0.73]], 3: [[0.25, 0.25], [0.5, 0.5], [0.75, 0.75]], 4: [[0.27, 0.27], [0.73, 0.27], [0.27, 0.73], [0.73, 0.73]], 5: [[0.25, 0.25], [0.75, 0.25], [0.5, 0.5], [0.25, 0.75], [0.75, 0.75]], 6: [[0.27, 0.22], [0.73, 0.22], [0.27, 0.5], [0.73, 0.5], [0.27, 0.78], [0.73, 0.78]] };
  for (const [a, b] of P[v]) { x.beginPath(); x.arc(a * n, b * n, v === 1 ? 17 : 11, 0, PI * 2); x.fill(); }
});
const qTex = () => canvasTex("sssq", 256, (x, n) => { x.clearRect(0, 0, n, n); x.fillStyle = "#ffe14a"; x.strokeStyle = "#3a1a00"; x.lineWidth = 14; x.font = "bold 220px sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.strokeText("?", n / 2, n / 2 + 10); x.fillText("?", n / 2, n / 2 + 10); });
const screenTex = () => canvasTex("sssscreen", 128, (x, n) => { const g = x.createLinearGradient(0, 0, 0, n); g.addColorStop(0, "#5ac8ff"); g.addColorStop(1, "#a050ff"); x.fillStyle = g; x.fillRect(0, 0, n, n); x.fillStyle = "rgba(255,255,255,0.8)"; for (let i = 0; i < 5; i++) x.fillRect(12, 16 + i * 22, 70 + ((i * 37) % 40), 10); });

// ---------------------------------------------------------------- the snake
type SnakeP = { lift: number; yaw: number; pitch: number; jaw: number; red: number; angry: number; sad: number; smile: number; eyes: number; winkL: number; tear: number; tongue: number; sway: number; blush: number; dusty: number; glow: number };
const sRest = (): SnakeP => ({ lift: 0.6, yaw: 0, pitch: 0, jaw: 0, red: 0, angry: 0, sad: 0, smile: 0.3, eyes: 1, winkL: 0, tear: 0, tongue: 0, sway: 0, blush: 0, dusty: 0, glow: 0 });
const SN = 72;
function snakeFrame(t: number, p: SnakeP) {
  const curve = new THREE.CatmullRomCurve3(SNAKE_PTS.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, "catmullrom", 0.5);
  const pts: { p: V; r: number }[] = [];
  for (let i = 0; i < SN; i++) {
    const u = i / (SN - 1); const q = curve.getPointAt(u); const tg = curve.getTangentAt(u);
    const w = Math.sin(t * 2.2 - i * 0.35) * 0.004 * (0.3 + u);
    const r = 0.017 * (1 - u * 0.78);
    const neck = Math.pow(clamp(1 - i / 10), 2);
    pts.push({ p: [q.x - tg.z * w, BOARD_Y + r * 0.85 + neck * p.lift * 0.075, q.z + tg.x * w], r });
  }
  const sway = Math.sin(t * 1.6) * 0.012 * p.sway;
  const head: V = add(pts[0].p, [sway, 0.014, 0.004]);
  return { pts, head };
}
const Snake: React.FC<{ t: number; p: SnakeP }> = ({ t, p }) => {
  const { pts, head } = snakeFrame(t, p);
  const dust = p.dusty;
  const green = mat("snk-g" + dust, () => new THREE.MeshStandardMaterial({ color: new THREE.Color("#2fae4a").lerp(new THREE.Color("#8a9a80"), dust), roughness: 0.45, metalness: 0.05 }));
  const yellow = mat("snk-y" + dust, () => new THREE.MeshStandardMaterial({ color: new THREE.Color("#f4d23a").lerp(new THREE.Color("#a8a490"), dust), roughness: 0.45 }));
  const eyeIris = p.red > 0.5 ? "#e01818" : "#1a1a1a";
  const lid = clamp(p.eyes);
  return (
    <group>
      {pts.map((s, i) => <mesh key={i} position={s.p} material={i % 6 < 3 ? green : yellow} scale={[s.r, s.r * 0.86, s.r]}><sphereGeometry args={[1.3, 14, 10]} /></mesh>)}
      <group position={head} rotation={[p.pitch, p.yaw, 0]}>
        {/* skull and snout */}
        <mesh material={green} scale={[0.036, 0.025, 0.04]}><sphereGeometry args={[1, 24, 16]} /></mesh>
        <mesh material={green} position={[0, -0.002, 0.03]} scale={[0.026, 0.017, 0.022]}><sphereGeometry args={[1, 20, 14]} /></mesh>
        <mesh position={[0, -0.012, 0.012]} scale={[0.027, 0.006, 0.034]}><sphereGeometry args={[1, 16, 10]} /><meshStandardMaterial color="#f8e8a0" roughness={0.5} /></mesh>
        {/* nostrils */}
        {[-1, 1].map((sx) => <mesh key={"n" + sx} position={[sx * 0.008, 0.008, 0.049]} scale={0.0022}><sphereGeometry args={[1, 8, 6]} /><meshBasicMaterial color="#123a18" /></mesh>)}
        {/* lower jaw */}
        <group position={[0, -0.01, -0.012]} rotation={[0.55 * p.jaw, 0, 0]}>
          <mesh material={green} position={[0, -0.004, 0.03]} scale={[0.024, 0.008, 0.03]}><sphereGeometry args={[1, 18, 10]} /></mesh>
          <mesh position={[0, 0.002, 0.03]} scale={[0.02, 0.004, 0.026]}><sphereGeometry args={[1, 16, 8]} /><meshStandardMaterial color="#c8303a" roughness={0.6} /></mesh>
          {p.jaw > 0.3 ? [-1, 1].map((sx) => <mesh key={"f" + sx} position={[sx * 0.012, 0.008, 0.048]} rotation={[PI, 0, 0]}><coneGeometry args={[0.0028, 0.012, 8]} /><meshStandardMaterial color="#fffaf0" /></mesh>) : null}
        </group>
        {p.jaw > 0.3 ? [-1, 1].map((sx) => <mesh key={"uf" + sx} position={[sx * 0.012, -0.016, 0.044]} rotation={[PI, 0, 0]}><coneGeometry args={[0.003, 0.014, 8]} /><meshStandardMaterial color="#fffaf0" /></mesh>) : null}
        {/* tongue */}
        {p.tongue > 0.05 ? (
          <group position={[0, -0.012, 0.048]}>
            <mesh position={[0, 0, 0.012 * p.tongue]} scale={[0.0018, 0.0012, 0.012 * p.tongue]}><boxGeometry args={[2, 2, 2]} /><meshStandardMaterial color="#e0202a" /></mesh>
            {[-1, 1].map((sx) => <mesh key={sx} position={[sx * 0.0035, 0, 0.026 * p.tongue]} rotation={[0, sx * 0.5, 0]} scale={[0.0013, 0.0011, 0.006 * p.tongue]}><boxGeometry args={[2, 2, 2]} /><meshStandardMaterial color="#e0202a" /></mesh>)}
          </group>
        ) : null}
        {/* smile line */}
        <mesh position={[0, -0.0115, 0.042]} rotation={[PI / 2 + 0.25, 0, p.smile >= 0 ? PI : 0]} scale={[1, 1, 1]}>
          <torusGeometry args={[0.012, 0.0013, 6, 18, PI * (0.35 + 0.45 * Math.abs(p.smile))]} />
          <meshBasicMaterial color="#123a18" />
        </mesh>
        {/* eyes */}
        {[-1, 1].map((sx) => {
          const open = sx < 0 ? lid * (1 - p.winkL) : lid;
          const happy = p.smile > 0.7 && p.eyes < 0.6;
          return (
            <group key={"e" + sx} position={[sx * 0.016, 0.016, 0.018]}>
              {happy ? (
                <mesh position={[0, -0.002, 0.009]} rotation={[0, 0, 0]}><torusGeometry args={[0.008, 0.0022, 6, 14, PI]} /><meshBasicMaterial color="#123a18" /></mesh>
              ) : (
                <group scale={[1, Math.max(0.08, open), 1]}>
                  <mesh scale={[0.0115, 0.013, 0.009]}><sphereGeometry args={[1, 18, 14]} /><meshStandardMaterial color="#ffffff" roughness={0.25} /></mesh>
                  <mesh position={[sx * -0.001, p.sad > 0.4 ? 0.003 : -0.001, 0.0075]} scale={[0.0065, 0.0075, 0.003]}><sphereGeometry args={[1, 14, 10]} /><meshStandardMaterial color={eyeIris} emissive={p.red > 0.5 ? "#ff1010" : "#000"} emissiveIntensity={p.red * 1.5} roughness={0.2} /></mesh>
                  <mesh position={[sx * -0.003 + 0.002, 0.004, 0.0105]} scale={0.0018}><sphereGeometry args={[1, 8, 6]} /><meshBasicMaterial color="#ffffff" /></mesh>
                </group>
              )}
              {/* brow: angry tilts the inner end down, sad tilts it up */}
              <mesh position={[0, 0.0145 + 0.002 * p.sad, 0.004]} rotation={[0, 0, sx * (0.55 * p.angry - 0.45 * p.sad)]} scale={[0.011, 0.0022, 0.003]}><boxGeometry args={[1, 1, 1]} /><meshBasicMaterial color="#0e2a12" /></mesh>
              {p.tear > 0.02 && sx > 0 ? <mesh position={[0.004, -0.012 - 0.02 * ((p.tear * 2) % 1), 0.008]} scale={[0.0032, 0.0045, 0.0032]}><sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color="#9ad8ff" transparent opacity={0.85} roughness={0.05} emissive="#4aa0ff" emissiveIntensity={0.4} /></mesh> : null}
              {p.blush > 0.05 ? <mesh position={[sx * 0.008, -0.012, 0.006]} scale={[0.007, 0.004, 0.002]}><sphereGeometry args={[1, 10, 8]} /><meshBasicMaterial color="#ff7a9a" transparent opacity={0.6 * p.blush} /></mesh> : null}
            </group>
          );
        })}
        {p.glow > 0.02 ? <mesh scale={0.09}><sphereGeometry args={[1, 16, 12]} /><meshBasicMaterial color="#ffd27a" transparent opacity={0.12 * p.glow} depthWrite={false} /></mesh> : null}
      </group>
    </group>
  );
};

// ---------------------------------------------------------------- props
const Goti: React.FC<{ at: V; c: string }> = ({ at, c }) => (
  <group position={at}>
    <mesh position={[0, 0.006, 0]}><cylinderGeometry args={[0.017, 0.02, 0.012, 20]} /><meshStandardMaterial color={c} roughness={0.3} /></mesh>
    <mesh position={[0, 0.026, 0]}><coneGeometry args={[0.013, 0.034, 20]} /><meshStandardMaterial color={c} roughness={0.3} /></mesh>
    <mesh position={[0, 0.046, 0]}><sphereGeometry args={[0.011, 16, 12]} /><meshStandardMaterial color={c} roughness={0.25} /></mesh>
  </group>
);
const Die: React.FC<{ at: V; rot: V; v: number }> = ({ at, rot, v }) => {
  const rest = [1, 2, 3, 4, 5, 6].filter((z) => z !== v && z !== 7 - v);
  const order = [rest[0], rest[1], v, 7 - v, rest[2], rest[3]];
  const mats = useMemo(() => order.map((k) => new THREE.MeshStandardMaterial({ map: diceTex(k), roughness: 0.35 })), [v]);
  return <mesh position={at} rotation={rot} material={mats}><boxGeometry args={[0.032, 0.032, 0.032]} /></mesh>;
};
const Phone: React.FC = () => (
  <group position={[0, -0.03, 0.035]} rotation={[-0.9, 0, 0]}>
    <mesh><boxGeometry args={[0.07, 0.008, 0.14]} /><meshStandardMaterial color="#15151a" roughness={0.3} metalness={0.4} /></mesh>
    <mesh position={[0, 0.0042, 0]} rotation={[-PI / 2, 0, 0]}><planeGeometry args={[0.062, 0.128]} /><meshBasicMaterial map={screenTex()} toneMapped={false} /></mesh>
  </group>
);

// almirah (steel Godrej-style cupboard) against the back wall
const ALM: V = [1.25, 0, -1.85];
const ALM_W = 0.95, ALM_H = 1.85, ALM_D = 0.55;
const SHELF = 1.12;
const Almirah: React.FC<{ open: number }> = ({ open }) => {
  const steel = plainMat("#6f8796", 0.35, 0.55), inner = plainMat("#4e5f6a", 0.6, 0.3);
  const doorW = ALM_W / 2 - 0.01;
  return (
    <group position={ALM}>
      <mesh position={[0, ALM_H / 2, -ALM_D / 2 + 0.01]} material={inner}><boxGeometry args={[ALM_W, ALM_H, 0.02]} /></mesh>
      {[-1, 1].map((s) => <mesh key={"sd" + s} position={[s * (ALM_W / 2 - 0.01), ALM_H / 2, 0]} material={steel}><boxGeometry args={[0.02, ALM_H, ALM_D]} /></mesh>)}
      <mesh position={[0, ALM_H - 0.01, 0]} material={steel}><boxGeometry args={[ALM_W, 0.02, ALM_D]} /></mesh>
      <mesh position={[0, 0.06, 0]} material={steel}><boxGeometry args={[ALM_W, 0.12, ALM_D]} /></mesh>
      {[0.62, SHELF, 1.5].map((y, i) => <mesh key={"sh" + i} position={[0, y - 0.01, 0]} material={inner}><boxGeometry args={[ALM_W - 0.04, 0.02, ALM_D - 0.03]} /></mesh>)}
      {/* folded clothes on the lower shelf */}
      {[["#c84a3a", -0.25], ["#3a6aa8", 0.0], ["#e8c84a", 0.24]].map(([c, x], i) => <mesh key={"cl" + i} position={[x as number, 0.68, 0]} material={plainMat(c as string, 0.95)}><boxGeometry args={[0.2, 0.1, 0.3]} /></mesh>)}
      {[-1, 1].map((s) => (
        <group key={"d" + s} position={[s * (ALM_W / 2), 0.12, ALM_D / 2]} rotation={[0, s * open * 1.9, 0]}>
          <mesh position={[-s * doorW / 2, (ALM_H - 0.12) / 2, 0]} material={steel}><boxGeometry args={[doorW, ALM_H - 0.13, 0.018]} /></mesh>
          <mesh position={[-s * (doorW - 0.05), (ALM_H - 0.12) / 2, 0.016]}><boxGeometry args={[0.02, 0.18, 0.02]} /><meshStandardMaterial color="#c8c8c8" metalness={0.8} roughness={0.25} /></mesh>
          <mesh position={[-s * doorW / 2, (ALM_H - 0.12) / 2 + 0.45, 0.011]}><boxGeometry args={[doorW - 0.12, 0.5, 0.004]} /><meshStandardMaterial color="#62798a" metalness={0.5} roughness={0.35} /></mesh>
        </group>
      ))}
    </group>
  );
};
const BoxClosed: React.FC<{ at: V; dusty?: boolean }> = ({ at, dusty = false }) => {
  const lid = mat("ssslidm" + dusty, () => new THREE.MeshStandardMaterial({ map: lidTex(dusty), roughness: 0.7 }));
  const side = plainMat(dusty ? "#9a7a72" : "#a8181e", 0.7);
  return (
    <group position={at}>
      <mesh position={[0, 0.03, 0]} material={[side, side, lid, side, side, side]}><boxGeometry args={[0.84, 0.06, 0.84]} /></mesh>
    </group>
  );
};

// ---------------------------------------------------------------- cast
const BRO: HLook = { skin: "#a8714a", hair: "#1a0f08", hairStyle: "kid", top: "#f0a020", topStyle: "shirt", bottom: "#2a5aa8", bottomStyle: "shorts" };
const SIS: HLook = { skin: "#b47d55", hair: "#140c08", hairStyle: "kidgirl", top: "#e0457a", topStyle: "frock", bottom: "#e0457a", bottomStyle: "shorts", bindi: true };
const BRO_T: HLook = { skin: "#a8714a", hair: "#1c1410", hairStyle: "short", top: "#2f3442", topStyle: "shirt", bottom: "#3a4a6a", bottomStyle: "pants", stubble: "#3a2a20" };
const SIS_T: HLook = { skin: "#b47d55", hair: "#2a1a12", hairStyle: "bob", top: "#7a4ab0", topStyle: "blouse", bottom: "#24242e", bottomStyle: "pants" };
const KID_S = 0.66, TEEN_S = 0.95;

const PB: V = [-0.64, 0, 0.3], PS: V = [0.64, 0, 0.3];          // kids at the sides of the board
const PB2: V = [-0.24, 0, 0.92], PS2: V = [0.24, 0, 0.92];         // side by side (memory)
const TB: V = [-0.5, 0, 0.15], TS: V = [0.55, 0, 0.55];           // teens apart, on phones
const PBM: V = [-0.3, 0, 1.08], PSM: V = [0.3, 0, 1.08];           // teens back at the board (moral)

const seated = (): HPose => { const p = hRest(); p.sit = 1; p.armL = [-0.35, 0.18]; p.armR = [-0.35, -0.18]; p.elbowL = -0.7; p.elbowR = -0.7; p.spine = 0.12; p.smile = 0.3; return p; };
const blink = (t: number, k: number) => (Math.sin(t * 1.3 + k) > 0.985 ? 0.1 : 1);

type Cast = { bro: Act; sis: Act; teens: boolean; showKids: boolean };
function castAt(t: number): Cast {
  const teens = t >= T.grow;
  const b = seated(), s = seated();
  b.eyes = blink(t, 0); s.eyes = blink(t, 2);
  let bp = PB, sp = PS, by = yawTo(PB, [0, 0, 0.05]), sy = yawTo(PS, [0, 0, 0.05]);
  if (!teens) {
    if (t >= T.kind) { bp = PB2; sp = PS2; by = PI - 0.12; sy = PI + 0.12; }
    // pointing at the villain
    if (t > T.kidsPoint - 0.2 && t < T.why + 0.3) {
      const k = seg(t, T.kidsPoint - 0.2, T.kidsPoint + 0.2) * (1 - seg(t, T.why, T.why + 0.3));
      b.armR = [lerp(-0.35, -1.45, k), lerp(-0.18, 0.1, k)]; b.elbowR = lerp(-0.7, -0.05, k); b.anger = k; b.brow = -k; b.mouth = 0.3 * k; b.smile = 0.3 - 0.5 * k;
      s.armL = [lerp(-0.35, -1.45, k), lerp(0.18, -0.1, k)]; s.elbowL = lerp(-0.7, -0.05, k); s.anger = 0.8 * k; s.mouth = 0.25 * k; s.smile = 0.3 - 0.5 * k;
      b.headYaw = -0.25 * k; s.headYaw = 0.25 * k;
    }
    // brother leans in, hopeful, and throws
    if (t > T.oneLeft && t < T.hopB) {
      const k = seg(t, T.oneLeft, T.oneLeft + 0.6); b.spine = 0.12 + 0.25 * k; b.smile = 0.3 + 0.5 * k; b.headPitch = 0.25 * k;
      const th = seg(t, T.throwB, T.throwB + 0.2) * (1 - seg(t, T.throwB + 0.35, T.throwB + 0.8));
      b.armR = [lerp(-0.35, -1.3, th), -0.12]; b.elbowR = lerp(-0.7, -0.15, th);
      s.smile = 0.2; s.headPitch = 0.2;
    }
    // shock on the bite, then "phir se!"
    if (t > T.bite - 0.05 && t < T.truth) {
      const k = seg(t, T.bite - 0.05, T.bite + 0.15);
      b.mouth = k; b.eyes = 1.2; b.brow = 0.6; b.smile = -0.4; s.mouth = 0.8 * k; s.eyes = 1.2; s.smile = -0.3;
      b.armL = [-1.0 * k, 0.4]; b.armR = [-1.0 * k, -0.4]; b.elbowL = -1.6 * k - 0.4; b.elbowR = -1.6 * k - 0.4;
      if (t > T.shout - 0.15) {
        const u = seg(t, T.shout - 0.15, T.shout + 0.15), bob = Math.abs(Math.sin((t - T.shout) * 9)) * 0.15;
        b.armL = [-2.8 + bob, -0.35]; b.armR = [-2.8 + bob, 0.35]; b.elbowL = -0.2; b.elbowR = -0.2; b.mouth = 1; b.anger = 0.6 * u; b.headPitch = -0.25;
        s.armL = [-2.7 - bob, -0.4]; s.armR = [-2.7 - bob, 0.4]; s.elbowL = -0.25; s.elbowR = -0.25; s.mouth = 1; s.headPitch = -0.25; s.anger = 0.4;
      }
    }
    // after the rewind: sister throws, reaches 100, both cheer, then get up
    if (t > T.throwS - 0.4 && t < T.lid) {
      const th = seg(t, T.throwS, T.throwS + 0.2) * (1 - seg(t, T.throwS + 0.35, T.throwS + 0.8));
      s.armR = [lerp(-0.35, -1.3, th), -0.12]; s.elbowR = lerp(-0.7, -0.15, th); s.spine = 0.3; s.smile = 0.6;
      b.smile = 0.3; b.headPitch = 0.2;
      if (t > T.hopS + 0.4) { const k = seg(t, T.hopS + 0.4, T.hopS + 0.7); s.armL = [-2.6 * k, -0.3]; s.armR = [-2.6 * k, 0.3]; s.smile = 1; s.mouth = 0.6; s.eyes = 0.4; b.smile = 0.6; }
      if (t > T.standUp) { const k = seg(t, T.standUp, T.standUp + 0.7); b.sit = 1 - k; s.sit = 1 - k; s.armL = [lerp(-2.6, 0, k), 0.1]; s.armR = [lerp(-2.6, 0, k), -0.1]; b.spine = 0.12 * (1 - k); s.spine = 0.3 * (1 - k); }
    }
    // memory block: kind laughter while the snake bites again
    if (t > T.kind && t < T.together) {
      b.smile = 0.7; s.smile = 0.7; b.headPitch = 0.3; s.headPitch = 0.3;
      if (t > T.bite2) { const k = Math.abs(Math.sin((t - T.bite2) * 7)); b.mouth = 0.6; s.mouth = 0.7; b.eyes = 0.3; s.eyes = 0.3; b.smile = 1; s.smile = 1; b.headPitch = 0.1 - 0.15 * k; s.headPitch = 0.1 - 0.15 * k;
        b.armL = [-0.6, 0.2]; b.elbowL = -1.8; s.armR = [-0.6, -0.2]; s.elbowR = -1.8; }
    }
    if (t >= T.together && t < T.laugh) {
      const k = seg(t, T.together, T.together + 0.8);
      s.headRoll = -0.32 * k; s.headYaw = 0.25 * k; s.eyes = lerp(1, 0.5, k); s.smile = 0.8; b.smile = 0.8; b.headYaw = -0.2 * k;
      b.armR = [lerp(-0.35, -0.5, k), lerp(-0.18, 1.25, k)]; b.elbowR = lerp(-0.7, -1.2, k);
    }
    if (t >= T.laugh) {
      const k = Math.abs(Math.sin((t - T.laugh) * 8));
      for (const q of [b, s]) { q.smile = 1; q.mouth = 0.5 + 0.4 * k; q.eyes = 0.15; q.headPitch = -0.2 - 0.12 * k; q.spine = 0.05 - 0.08 * k; }
      b.armL = [-0.5, 0.2]; b.elbowL = -1.9; s.armR = [-0.5, -0.2]; s.elbowR = -1.9; s.armL = [-0.9, 0.35]; s.elbowL = -1.2;
    }
  } else if (t < T.moral) {
    bp = TB; sp = TS; by = -0.9; sy = 0.75;
    for (const q of [b, s]) { q.armL = [-0.95, 0.1]; q.armR = [-0.95, -0.1]; q.elbowL = -1.55; q.elbowR = -1.55; q.headPitch = 0.42; q.smile = 0; q.eyes = 0.75; q.spine = 0.18; q.lookY = -0.4; }
    b.handR = <Phone />; s.handL = <Phone />;
  } else {
    bp = PBM; sp = PSM; by = PI - 0.1; sy = PI + 0.1;
    const th = seg(t, 49.3, 49.5) * (1 - seg(t, 49.85, 50.3));
    s.armR = [lerp(-0.35, -1.3, th), -0.12]; s.elbowR = lerp(-0.7, -0.15, th); s.spine = 0.25;
    b.smile = 0.8; s.smile = 0.9; b.headPitch = 0.3; s.headPitch = 0.3;
    if (t > 51.2) { const k = Math.abs(Math.sin((t - 51.2) * 7)); for (const q of [b, s]) { q.mouth = 0.5 + 0.3 * k; q.eyes = 0.25; q.smile = 1; q.headPitch = 0.05; } b.armR = [-0.5, 1.2]; b.elbowR = -1.2; s.headRoll = -0.2; }
  }
  const sc = teens ? TEEN_S : KID_S;
  const showKids = !(t >= T.lid && t < T.kind) && !(t >= T.dust && t < T.moral);
  return { bro: { pos: bp, yaw: by, p: b, s: sc }, sis: { pos: sp, yaw: sy, p: s, s: sc }, teens, showKids };
}

// ---------------------------------------------------------------- snake mood over time
function snakeAt(t: number): SnakeP {
  const p = sRest();
  p.tongue = Math.max(0, Math.sin(t * 5.5)) ** 6;
  p.eyes = Math.sin(t * 1.1 + 1) > 0.985 ? 0.1 : 1;
  if (t < T.truth) {
    p.red = t > T.villain - 0.3 ? 1 : 0.3; p.angry = t > T.villain - 0.3 ? 1 : 0.5; p.smile = -0.35; p.sway = 1; p.lift = 0.9;
    p.yaw = Math.sin(t * 0.8) * 0.25; p.tongue = Math.max(0, Math.sin(t * 7)) ** 3;
    if (t > T.why && t < T.oneLeft) { p.red = 0; p.angry = 0.2; p.smile = 0; p.sway = 0.3; p.yaw = 0.15; p.eyes = Math.sin(t * 1.4) > 0.97 ? 0.1 : 0.9; }
    if (t > T.oneLeft && t < T.hopB) { p.yaw = 0.55; p.pitch = 0.15; p.smile = -0.2; }
    if (t > T.hopB) { const k = seg(t, T.hopB, T.bite) * (1 - seg(t, T.bite + 0.25, T.bite + 0.7)); p.jaw = k; p.lift = 0.9 + 0.5 * k; p.pitch = 0.5 * k - 0.1; p.yaw = 0.5; p.tongue = 0; }
    if (t > T.slide) { p.smile = 0.15; p.angry = 0.6; p.yaw = 0.2; }
  } else {
    p.smile = 0.6; p.lift = 0.65; p.sway = 0.4;
    if (t < T.rewindEnd) { const k = seg(t, T.truth, T.rewindEnd); p.red = 1 - k; p.angry = 1 - k; p.smile = lerp(-0.35, 0.6, k); }
    if (t > T.hopS && t < T.lid) { const k = seg(t, T.over, T.over + 0.5); p.sad = 0.7 * k; p.smile = lerp(0.6, -0.25, k); p.yaw = -0.4; p.eyes = lerp(1, 0.75, k); }
    if (t > T.kind && t < T.together) {
      p.smile = 0.9; p.blush = 0.6; p.yaw = 0.1;
      p.winkL = seg(t, T.wink, T.wink + 0.15) * (1 - seg(t, T.wink + 0.45, T.wink + 0.6));
      if (t > T.hop2) { const k = seg(t, T.hop2 + 0.2, T.bite2) * (1 - seg(t, T.bite2 + 0.2, T.bite2 + 0.6)); p.jaw = 0.55 * k; p.pitch = 0.3 * k; p.yaw = 0.45; p.lift = 0.65 + 0.3 * k; }
      if (t > T.slide2 + 0.3) { p.yaw = 0.6; p.smile = 1; p.eyes = 0.45; }
    }
    if (t >= T.together && t < T.grow) { p.smile = 1; p.eyes = 0.5; p.blush = 0.8; p.sway = 1.2; p.yaw = 0.5 + 0.15 * Math.sin(t * 3); p.pitch = 0.05 * Math.sin(t * 6); }
    if (t >= T.grow && t < T.moral) {
      p.dusty = t > T.dust ? 0.45 : 0; p.sad = 1; p.smile = -0.25; p.sway = 0; p.eyes = 0.8; p.pitch = -0.35; p.yaw = 0.05; p.lift = 0.75; p.tongue = 0;
      p.tear = t > T.wait - 0.3 ? (t - T.wait + 0.3) / 1.4 : 0;
      if (t > 47.0) { const k = seg(t, 47.0, 47.6); p.pitch = lerp(-0.35, 0.05, k); p.eyes = lerp(0.8, 1.05, k); p.sad = 1 - 0.5 * k; }
    }
    if (t >= T.moral) { p.smile = 1; p.eyes = t > 49.9 ? 0.4 : 1; p.blush = 1; p.glow = 1; p.sway = 1; p.yaw = 0.35 * Math.sin(t * 1.4); p.pitch = 0.05; p.lift = 0.85;
      if (t > T.follow) { p.winkL = seg(t, T.follow + 0.5, T.follow + 0.65) * (1 - seg(t, T.follow + 1.1, T.follow + 1.25)); p.eyes = 1; } }
  }
  return p;
}

// ---------------------------------------------------------------- goti and dice over time
const slideAlong = (u: number): V => {
  const curve = new THREE.CatmullRomCurve3(SNAKE_PTS.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, "catmullrom", 0.5);
  const q = curve.getPointAt(clamp(u)); return [q.x, BOARD_Y + 0.035 * (1 - u) + 0.012, q.z];
};
function brotherGoti(t: number): V {
  if (t < T.hopB) return cellP(98);
  if (t < T.bite) return arc(cellP(98), cellP(99, BOARD_Y + 0.02), seg(t, T.hopB, T.bite - 0.05), 0.06);
  if (t < T.slide) return add(cellP(99), [0, 0.03 + 0.01 * Math.sin(t * 30), 0]);
  if (t < T.shout) return slideAlong(seg(t, T.slide, T.shout - 0.2));
  if (t < T.truth) return cellP(17);
  if (t < T.rewindEnd) { const k = seg(t, T.truth, T.rewindEnd); return k < 0.8 ? slideAlong(1 - k / 0.8) : arc(cellP(99), cellP(98), (k - 0.8) / 0.2, 0.05); }
  if (t < T.kind) return cellP(98);
  if (t < T.hop2) return cellP(96);
  if (t < T.bite2) return arc(cellP(96), cellP(99, BOARD_Y + 0.02), seg(t, T.hop2, T.bite2 - 0.05), 0.07);
  if (t < T.slide2) return add(cellP(99), [0, 0.03, 0]);
  return slideAlong(seg(t, T.slide2, T.slide2 + 1.3));
}
function sisterGoti(t: number): V {
  if (t < T.hopS) return cellP(t < T.truth ? 94 : 97);
  if (t < T.kind) return arc(cellP(97), cellP(100), seg(t, T.hopS, T.hopS + 0.45), 0.08);
  return cellP(t < T.moral ? 91 : 95);
}
type DieS = { at: V; rot: V; v: number; show: boolean };
function dieAt(t: number): DieS {
  const throwD = (t0: number, from: V, to: V, v: number): DieS => {
    const k = seg(t, t0, t0 + 0.6), spin = (1 - k) * 14;
    return { at: arc(from, add(to, [0, 0.016, 0]), clamp((t - t0) / 0.6), 0.16), rot: [spin, spin * 0.7, spin * 0.4], v, show: true };
  };
  if (t < T.throwB + 0.2) return { at: [-0.5, 0.016 + BOARD_Y, 0.2], rot: [0, 0.4, 0], v: 4, show: t < T.truth };
  if (t < T.truth) return throwD(T.throwB + 0.2, [-0.5, 0.25, 0.25], [0.05, BOARD_Y, 0.12], 1);
  if (t < T.lid) return t < T.throwS + 0.2 ? { at: [0.12, BOARD_Y + 0.016, 0.1], rot: [0, 0.3, 0], v: 1, show: true } : throwD(T.throwS + 0.2, [0.5, 0.25, 0.25], [0.1, BOARD_Y, 0.08], 3);
  if (t < T.moral) return { at: [0.18, BOARD_Y + 0.016, 0.06], rot: [0, 0.6, 0], v: 2, show: true };
  if (t < 49.5) return { at: [0.32, 0.016, 0.85], rot: [0, 0.2, 0], v: 5, show: true };
  return throwD(49.5, [0.32, 0.3, 0.9], [0.0, BOARD_Y, 0.1], 6);
}

// ---------------------------------------------------------------- modes and camera
type Mode = "classic" | "memory" | "dark" | "grown" | "inside" | "moral";
const modeAt = (t: number): Mode => t < T.truth ? "classic" : t < T.dark ? "memory" : t < T.kind ? "dark" : t < T.grow ? "memory" : t < T.today ? "grown" : t < T.moral ? "inside" : "moral";
const gradeAt = (t: number): Grade => { const m = modeAt(t); return m === "classic" ? "sepia" : m === "memory" ? "memory" : m === "moral" ? "golden" : m === "grown" ? "normal" : "night"; };

function camAt(t: number, c: Cast): Cam {
  const head = snakeFrame(t, snakeAt(t)).head;
  if (t < T.villain) { const k = seg(t, 0.2, 3.9); return { pos: lerp3([0.35, 1.7, 1.25], add(head, [0.06, 0.07, 0.24]), k), target: lerp3([0, 0, 0], add(head, [0, 0.0, 0]), k), fov: 40, near: 0.01 }; }
  if (t < T.kidsPoint) return { pos: add(head, [0.06, -0.012 + 0.004 * (t - T.villain), 0.19 - 0.02 * (t - T.villain)]), target: add(head, [0, 0.016, 0]), fov: 42, near: 0.005, roll: -0.12 };
  if (t < T.why) return { pos: [0.0, 1.25, 2.6], target: [0, 0.3, 0.1], fov: 50 };
  if (t < T.oneLeft) { const a = -0.2 + 0.25 * seg(t, T.why, T.oneLeft); return { pos: add(head, [Math.sin(a) * 0.42, 0.16, Math.cos(a) * 0.42]), target: add(head, [0, 0.04, 0]), fov: 40, near: 0.01 }; }
  if (t < T.throwB - 0.4) { const mid: V = add(cellP(99), [0.0, 0.02, 0]); return { pos: add(mid, [0.18 - 0.04 * (t - T.oneLeft), 0.13, 0.32]), target: mid, fov: 40, near: 0.01 }; }
  if (t < T.hopB - 0.25) return faceCam(headOf(c.bro), c.bro.yaw, 0.95, 0.12, 0.02, 34);
  if (t < T.slide) return { pos: [0.08, 0.36, 0.05], target: add(cellP(99), [0.02, 0.03, 0]), fov: 42, near: 0.01 };
  if (t < T.shout) { const g = brotherGoti(t); return { pos: add(g, [0.05, 0.55, 0.32]), target: g, fov: 40, near: 0.01 }; }
  if (t < T.truth) return { pos: [0, 0.5, 2.3], target: [0, 0.38, 0.1], fov: 52, roll: 0.06 };
  if (t < T.throwS) { const g = brotherGoti(t); return { pos: add(g, [0.05, 0.55, 0.32]), target: g, fov: 40, near: 0.01 }; }
  if (t < T.hopS - 0.1) return faceCam(headOf(c.sis), c.sis.yaw, 0.95, -0.12, 0.02, 34);
  if (t < T.standUp - 0.1) return { pos: add(cellP(100), [0.2, 0.22, 0.36]), target: add(cellP(99), [-0.03, 0.03, 0]), fov: 40, near: 0.01 };
  if (t < T.lid) return { pos: [0, 1.3, 2.7], target: [0, 0.45, 0.1], fov: 50 };
  if (t < T.inside) return { pos: [0.15, 1.15, 1.15], target: [0, 0.05, 0], fov: 40 };
  if (t < T.kind) return { pos: [ALM[0] - 0.1, 1.3, -0.45 + 0.1 * seg(t, T.inside, T.kind)], target: [ALM[0], 1.05, ALM[2]], fov: 46 };
  if (t < T.hop2 - 0.1) return { pos: add(head, [0.03, 0.015, 0.27 - 0.02 * (t - T.kind)]), target: add(head, [0, 0.012, 0]), fov: 40, near: 0.005 };
  if (t < T.together) return { pos: [0.45, 0.85, -1.15], target: [0, 0.2, 0.3], fov: 40 };
  if (t < T.laugh) return { pos: [0.05, 0.62, -0.55], target: [0, 0.38, 0.92], fov: 40 };
  if (t < T.grow) { const a = -0.55 + 1.1 * seg(t, T.laugh, T.grow); return { pos: add([0, 0.0, 0.92], [Math.sin(a) * 1.05, 0.55, -Math.cos(a) * 1.05]), target: [0, 0.4, 0.92], fov: 40 }; }
  if (t < T.phones) return { pos: [0.05, 1.5, 3.4], target: [0, 0.5, 0.3], fov: 54 };
  if (t < T.dust) return faceCam(headOf(c.sis), c.sis.yaw, 0.9, 0.18, -0.05, 36);
  if (t < T.today) { const k = seg(t, T.dust, T.today); return { pos: lerp3([ALM[0] - 0.25, 1.9, 0.5], [ALM[0] - 0.05, ALM_H + 0.55, ALM[2] + 0.8], k), target: [ALM[0], ALM_H + 0.05, ALM[2]], fov: 42 }; }
  if (t < T.moral) { const k = seg(t, T.today, 47.5); return { pos: lerp3([0.25, 0.42, 0.55], add(head, [0.035, 0.03, 0.2]), k), target: lerp3([-0.05, 0.03, -0.1], add(head, [0, 0.015, 0]), k), fov: 40, near: 0.005 }; }
  if (t < 51.3) { const k = seg(t, T.moral, 51.3); return { pos: lerp3([0.0, 0.95, -1.25], [0.2, 0.7, -0.95], k), target: [0, 0.3, 0.4], fov: 40 }; }
  if (t < T.follow) return { pos: add(head, [0.06, 0.03, 0.24]), target: add(head, [0, 0.012, 0]), fov: 40, near: 0.005 };
  { const k = seg(t, T.follow, END); return { pos: lerp3(add(head, [0.05, 0.04, 0.3]), [0.6, 1.3, -1.6], k), target: lerp3(add(head, [0, 0.012, 0]), [0, 0.3, 0.3], k), fov: 40, near: 0.005 }; }
}

// ---------------------------------------------------------------- room and lights
const Room: React.FC<{ t: number; mode: Mode }> = ({ t, mode }) => {
  const floor = mat("sssfloorm", () => new THREE.MeshStandardMaterial({ map: floorTex(), roughness: 0.75 }));
  const wall = mat("ssswallm", () => new THREE.MeshStandardMaterial({ map: wallTex(), roughness: 0.95 }));
  const rug = mat("sssrugm", () => new THREE.MeshStandardMaterial({ map: rugTex(), roughness: 1 }));
  const sky = mode === "moral" ? "#ffb070" : mode === "grown" ? "#9ab8d8" : "#cfe6ff";
  return (
    <group>
      <mesh rotation={[-PI / 2, 0, 0]} material={floor}><planeGeometry args={[6, 6]} /></mesh>
      <mesh position={[0, 0.004, 0.25]} rotation={[-PI / 2, 0, 0]} material={rug}><planeGeometry args={[2.0, 1.7]} /></mesh>
      <mesh position={[0, 1.6, -2.2]} material={wall}><boxGeometry args={[6, 3.2, 0.1]} /></mesh>
      <mesh position={[2.3, 1.6, 0]} material={wall}><boxGeometry args={[0.1, 3.2, 6]} /></mesh>
      <mesh position={[-2.3, 1.6, 0]} material={wall}><boxGeometry args={[0.1, 3.2, 6]} /></mesh>
      {/* window on the left wall with daylight */}
      <mesh position={[-2.24, 1.5, -0.6]} rotation={[0, PI / 2, 0]}><planeGeometry args={[1.2, 1.1]} /><meshBasicMaterial color={sky} toneMapped={false} /></mesh>
      {[[0, 0.58], [0, -0.58]].map(([, z], i) => <mesh key={"wf" + i} position={[-2.22, 1.5, -0.6 + (z as number)]}><boxGeometry args={[0.06, 1.2, 0.06]} /><meshStandardMaterial color="#f4ece0" /></mesh>)}
      {[0.58, -0.58, 0].map((y, i) => <mesh key={"wh" + i} position={[-2.22, 1.5 + y, -0.6]}><boxGeometry args={[0.06, 0.06, 1.2]} /><meshStandardMaterial color="#f4ece0" /></mesh>)}
      <mesh position={[-2.22, 1.5, -0.6]}><boxGeometry args={[0.04, 1.1, 0.04]} /><meshStandardMaterial color="#f4ece0" /></mesh>
      {/* family photo frame, wall clock, a calendar */}
      <mesh position={[-0.4, 1.75, -2.14]}><boxGeometry args={[0.5, 0.36, 0.03]} /><meshStandardMaterial color="#6a3a1a" /></mesh>
      <mesh position={[-0.4, 1.75, -2.12]}><planeGeometry args={[0.42, 0.28]} /><meshStandardMaterial color="#d8b890" /></mesh>
      <group position={[0.3, 2.1, -2.13]}>
        <mesh rotation={[PI / 2, 0, 0]}><cylinderGeometry args={[0.17, 0.17, 0.03, 32]} /><meshStandardMaterial color="#f8f4ea" /></mesh>
        <mesh position={[0, 0, 0.02]} rotation={[0, 0, -t * 0.5]}><boxGeometry args={[0.012, 0.13, 0.005]} /><meshBasicMaterial color="#222" /></mesh>
        <mesh position={[0, 0, 0.022]} rotation={[0, 0, -t * 0.05]}><boxGeometry args={[0.016, 0.09, 0.005]} /><meshBasicMaterial color="#222" /></mesh>
      </group>
      {/* sofa on the right */}
      <group position={[1.8, 0, 0.8]} rotation={[0, -PI / 2, 0]}>
        <mesh position={[0, 0.22, 0]} material={plainMat("#3a6a7a", 0.9)}><boxGeometry args={[1.5, 0.44, 0.7]} /></mesh>
        <mesh position={[0, 0.6, -0.28]} material={plainMat("#3a6a7a", 0.9)}><boxGeometry args={[1.5, 0.5, 0.16]} /></mesh>
        {[-1, 1].map((s) => <mesh key={s} position={[s * 0.7, 0.36, 0]} material={plainMat("#335e6c", 0.9)}><boxGeometry args={[0.14, 0.3, 0.7]} /></mesh>)}
        <mesh position={[-0.4, 0.55, -0.12]} rotation={[0.2, 0.2, 0]} material={plainMat("#e8b84a", 0.95)}><boxGeometry args={[0.32, 0.3, 0.1]} /></mesh>
      </group>
      {/* a potted plant */}
      <group position={[-1.9, 0, -1.8]}>
        <mesh position={[0, 0.17, 0]}><cylinderGeometry args={[0.16, 0.12, 0.34, 18]} /><meshStandardMaterial color="#b8582a" roughness={0.85} /></mesh>
        {Array.from({ length: 9 }, (_, k) => <mesh key={k} position={[Math.cos(k * 0.7) * 0.1, 0.55 + (k % 3) * 0.08, Math.sin(k * 0.7) * 0.1]} rotation={[Math.cos(k) * 0.5, k, Math.sin(k) * 0.5]} scale={[0.06, 0.2, 0.02]}><sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color="#3a8a3a" roughness={0.7} /></mesh>)}
      </group>
    </group>
  );
};
const Lights: React.FC<{ mode: Mode; t: number; c: Cast }> = ({ mode, t, c }) => {
  if (mode === "inside") {
    return (
      <>
        <ambientLight intensity={0.4} color="#7a8ab8" />
        <spotLight position={[-0.2, 1.3, 0.1]} target-position={[-0.28, 0.05, -0.36]} angle={0.32} penumbra={0.6} intensity={14} distance={4} decay={1.3} color="#ffe6b8" />
        <pointLight position={[0.0, 0.25, 0.3]} intensity={0.8} distance={1.5} decay={2} color="#9ab0ff" />
        <directionalLight position={[0.5, 1.5, 1.5]} intensity={0.35} color="#8aa0d8" />
      </>
    );
  }
  const warm = mode === "moral" ? "#ffb070" : mode === "grown" ? "#c8d8f0" : "#ffe2b8";
  const dk = mode === "dark" ? 0.12 : 1;
  const phoneGlow = mode === "grown" && t < T.dust;
  return (
    <>
      <ambientLight intensity={(mode === "grown" ? 0.42 : 0.55) * dk} color={mode === "moral" ? "#ffd8a8" : "#fff2e0"} />
      <hemisphereLight args={[mode === "grown" ? "#b8c8e8" : "#ffe8c8", "#5a3a20", 0.55 * dk]} />
      <directionalLight position={[-3.5, 2.6, -0.4]} intensity={(mode === "moral" ? 2.6 : mode === "grown" ? 1.0 : 2.0) * dk} color={warm} />
      <directionalLight position={[1.5, 2.2, 3.0]} intensity={0.75 * dk} color="#fff4e8" />
      <pointLight position={[0, 1.6, 0.3]} intensity={(mode === "grown" ? 0.6 : 1.2) * dk} distance={4} decay={1.6} color="#ffe0b0" />
      {phoneGlow ? [c.bro, c.sis].map((a, i) => <pointLight key={i} position={add(headOf(a), [0, -0.1, 0]).map((v, j) => v + (j === 0 ? Math.sin(a.yaw) * 0.25 : j === 2 ? Math.cos(a.yaw) * 0.25 : 0)) as V} intensity={1.6 + 0.3 * Math.sin(t * 9 + i)} distance={0.9} decay={2} color="#6ab0ff" />) : null}
      {mode === "moral" ? <pointLight position={[0, 0.6, 0.2]} intensity={1.5} distance={2.5} decay={2} color="#ffc070" /> : null}
    </>
  );
};

// ---------------------------------------------------------------- scene
const Scene: React.FC<{ t: number }> = ({ t }) => {
  const mode = modeAt(t);
  const c = castAt(t);
  const sp = snakeAt(t);
  const inside = mode === "inside";
  const boardMat = mat("sssboardm", () => new THREE.MeshStandardMaterial({ map: boardTex(), roughness: 0.55 }));
  const dustBoard = mat("sssboardd", () => new THREE.MeshStandardMaterial({ map: boardTex(), roughness: 0.8, color: "#a8a49a" }));
  const boardOut = !(t >= T.inside && t < T.kind) && !(t >= T.grow && t < T.today);
  const lidY = t >= T.lid && t < T.inside ? lerp(0.9, BOARD_Y + 0.0, seg(t, T.lid, T.lid + 0.75)) : -1;
  const boxIn = t >= T.inside && t < T.kind ? lerp(1.0, 0, seg(t, T.inside + 0.05, T.inside + 0.8)) : 0;
  const doors = t < T.inside ? 1 : t < T.kind ? 1 - seg(t, T.doors, T.doors + 0.55) : t < T.grow ? 1 : 0;
  const die = dieAt(t);
  const head = snakeFrame(t, sp).head;
  const qK = seg(t, T.why + 0.6, T.why + 1.0) * (1 - seg(t, T.oneLeft - 0.4, T.oneLeft - 0.1));
  const heartK = seg(t, 31.0, 31.6) * (1 - seg(t, T.grow - 0.3, T.grow));
  const moralHeart = seg(t, 50.2, 50.8);
  const sparkle = t > T.hopS + 0.4 && t < T.hopS + 1.6 ? (t - T.hopS - 0.4) / 1.2 : -1;
  return (
    <>
      <CameraRig cam={camAt(t, c)} />
      <Lights mode={mode} t={t} c={c} />
      <color attach="background" args={[inside ? "#05060c" : "#2a1a10"]} />
      {!inside ? <Room t={t} mode={mode} /> : null}
      {!inside ? <Almirah open={doors} /> : null}
      {/* board + snake + gotis */}
      {boardOut ? (
        <group>
          <mesh position={[0, BOARD_Y / 2, 0]} material={[plainMat("#7a3a12", 0.7), plainMat("#7a3a12", 0.7), inside ? dustBoard : boardMat, plainMat("#7a3a12", 0.7), plainMat("#7a3a12", 0.7), plainMat("#7a3a12", 0.7)]}><boxGeometry args={[BS, BOARD_Y, BS]} /></mesh>
          {inside ? [[0, 0.44], [0, -0.44], [0.44, 0], [-0.44, 0]].map(([x, z], i) => <mesh key={"tw" + i} position={[x, 0.03, z]} material={plainMat("#7a1a1a", 0.8)}><boxGeometry args={[x === 0 ? 0.92 : 0.04, 0.07, x === 0 ? 0.04 : 0.92]} /></mesh>) : null}
          {inside ? <mesh rotation={[-PI / 2, 0, 0]} position={[0, -0.001, 0]}><planeGeometry args={[3, 3]} /><meshStandardMaterial color="#1a1410" /></mesh> : null}
          <Snake t={t} p={sp} />
          {!(t >= T.lid && t < T.kind) || t < T.inside ? <><Goti at={brotherGoti(t)} c="#e02a2a" /><Goti at={sisterGoti(t)} c="#2a6ae0" /></> : null}
          {die.show ? <Die at={die.at} rot={die.rot} v={die.v} /> : null}
          {lidY > 0 ? <group position={[0, lidY, 0]}><BoxClosed at={[0, 0, 0]} /></group> : null}
          {mode === "moral" ? <BoxClosed at={[1.0, 0, 0.1]} /> : null}
        </group>
      ) : null}
      {/* the box going into the almirah, then sitting on top of it */}
      {t >= T.inside && t < T.kind ? <group position={[ALM[0], SHELF, ALM[2] + boxIn]} scale={0.52}><BoxClosed at={[0, 0, 0]} /></group> : null}
      {t >= T.grow && t < T.moral && !inside ? <group position={[ALM[0] + 0.03, ALM_H, ALM[2] + 0.02]} scale={0.6}><BoxClosed at={[0, 0, 0]} dusty={t > T.dust - 1} /></group> : null}
      {t >= T.grow && t < T.moral && !inside ? <mesh position={[ALM[0] - 0.45, ALM_H + 0.18, ALM[2] + 0.2]} rotation={[0, 0.6, 0.3]}><planeGeometry args={[0.35, 0.35]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.18} side={THREE.DoubleSide} /></mesh> : null}
      {/* dust motes */}
      {(t >= T.dust && t < T.moral) ? Array.from({ length: 70 }, (_, k) => { const r = rng(900 + k); const u = (r() + t * 0.015) % 1;
        const base: V = inside ? [lerp(-0.45, 0.45, r()), lerp(0.02, 0.5, u), lerp(-0.45, 0.45, r())] : [ALM[0] + lerp(-0.6, 0.6, r()), ALM_H + lerp(-0.2, 0.6, u), ALM[2] + lerp(-0.1, 0.9, r())];
        return <mesh key={"dm" + k} position={base}><sphereGeometry args={[inside ? 0.0015 : 0.004, 4, 3]} /><meshBasicMaterial color="#fff2d0" transparent opacity={0.55} /></mesh>; }) : null}
      {/* "?" over the snake */}
      {qK > 0.01 ? <sprite position={add(head, [0, 0.085 + 0.006 * Math.sin(t * 4), 0])} scale={[0.07 * qK, 0.07 * qK, 1]}><spriteMaterial map={qTex()} transparent depthTest={false} /></sprite> : null}
      {/* hearts */}
      {heartK > 0.01 && c.showKids ? <group position={[0, 0.95 + 0.05 * Math.sin(t * 3) + 0.15 * heartK, 0.92]} scale={0.12 * heartK} rotation={[0, PI, 0]}><Heart glow={0.8} /></group> : null}
      {moralHeart > 0.01 ? <group position={add(head, [0, 0.11 + 0.01 * Math.sin(t * 3), 0])} scale={0.035 * moralHeart}><Heart glow={1} /></group> : null}
      {/* sparkle burst at 100 */}
      {sparkle >= 0 ? Array.from({ length: 24 }, (_, k) => { const a = (k / 24) * PI * 2, r = 0.02 + 0.12 * sparkle; const o = cellP(100, BOARD_Y + 0.05);
        return <mesh key={"sp" + k} position={[o[0] + Math.cos(a) * r, o[1] + 0.08 * Math.sin(sparkle * PI) + (k % 3) * 0.01, o[2] + Math.sin(a) * r]}><sphereGeometry args={[0.004, 6, 4]} /><meshBasicMaterial color={["#ffe14a", "#ffffff", "#ff7aa8"][k % 3]} transparent opacity={1 - sparkle} /></mesh>; }) : null}
      {/* people */}
      {c.showKids ? [[c.bro, c.teens ? BRO_T : BRO], [c.sis, c.teens ? SIS_T : SIS]].map(([a, look], i) => {
        const act = a as Act;
        return (
          <group key={i}>
            <group position={act.pos} rotation={[0, act.yaw, 0]} scale={act.s}><Human look={look as HLook} p={act.p} /></group>
            <Blob at={act.pos} sx={0.55 * (act.s ?? 1)} sz={0.7 * (act.s ?? 1)} yaw={act.yaw} o={0.45} />
          </group>
        );
      }) : null}
      {!inside ? <Blob at={[0, 0, 0]} sx={0.95} o={0.35} y={0.002} /> : null}
    </>
  );
};

export const Saanp: React.FC = () => {
  const frame = useCurrentFrame(); const t = frame / FPS; const grade = gradeAt(t);
  const rewind = t >= T.truth && t < T.rewindEnd;
  const shake = Math.max(0, 1 - Math.abs(t - T.bite) / 0.25) * 0.8 + Math.max(0, 1 - Math.abs(t - T.bite2) / 0.2) * 0.25;
  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <AbsoluteFill style={{ filter: gradeFilter(grade, frame), transform: layerTransform(frame, grade, rewind, shake) }}>
        <ThreeCanvas width={1080} height={1920} camera={{ fov: 40, position: [0, 2, 6] }}><Scene t={t} /></ThreeCanvas>
      </AbsoluteFill>
      <Overlay t={t} frame={frame} subs={SUBS} grade={grade} rewind={rewind} shake={shake * 0.4}
        cuts={[T.villain, T.kidsPoint, T.why, T.oneLeft, T.slide, T.shout, T.lid, T.kind, T.together, T.laugh, T.phones, T.dust, T.today]}
        flashes={[T.truth, T.grow, T.moral]} blackDips={[T.dark + 0.45]} end={END} />
    </AbsoluteFill>
  );
};
