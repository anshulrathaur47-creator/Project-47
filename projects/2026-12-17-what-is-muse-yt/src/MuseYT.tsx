import * as THREE from "three";
import { ThreeCanvas } from "@remotion/three";
import { AbsoluteFill, staticFile, useCurrentFrame } from "remotion";
import { HLook, HPose, Human, hRest, rng } from "./Real";
import { Act, V, add, headOf } from "./Stage";
import { Grain, Shot, TransitionLayer, Vignette, back, clamp, eio, eout, parseCap, seg } from "./ProKit";
import {
  BOX, BigText, Bag, Beam, Bowl, Bulb, Burst, Bx, Cam, CameraRig, Cart, Chip, Dumbbell, F, Flag, Gift, L3, MP, MS, MuseBot, PI, Panel, Phone, Plane3,
  Room, ST, SP, Sky, Slam, Sp, Stage, Ticket, approveTex, bigTex, buyTex, cardTex, chatTex, formTex, glow, lerp, lockTex, mRest, mailTex, mm, optTex, proj, rr, std, tex2,
} from "./Kit";

// "What is Muse AI?" — 16:9 YouTube explainer (2026-12-17). Kabir (new hero) + the fluffy Muse mascot, neon room + colour stage.
export const DURATION = 8375;
const FPS = 30;
const HANDLE = "@learnwithanshul.ai";
const W = 1920, H = 1080;

// ------------------------------------------------------------------ cast
const KABIR: HLook = { skin: "#a8714e", hair: "#141010", hairStyle: "short", top: "#f2a93b", topStyle: "shirt", bottom: "#283a5a", bottomStyle: "pants", stubble: "#2a1a12" };
const SOFA_K: V = [-0.55, 0.16, -1.45];
const TABLE_M: V = [0.4, 0.405, -0.45];
type Mu = { pos: V; yaw: number; p: MP; s?: number } | null;
const seated = (p: HPose) => { p.sit = 0.75; p.thigh = -1.6; p.knee = 1.55; return p; };
const phoneIn = (p: HPose, tex: THREE.Texture, up = 0) => { p.armR = [-1.05 - up, 0.25]; p.elbowR = -1.65 + up * 0.5; p.handR = <group rotation={[-0.2, PI, 0]} position={[0, -0.05, 0.03]}><Phone tex={tex} s={1.3} /></group>; return p; };
const mugIn = (p: HPose, sip: number) => { p.armL = [-1.1 - sip * 0.9, -0.25]; p.elbowL = -1.9 - sip * 0.3; p.handL = <group position={[0, -0.06, 0.04]}>
  <mesh material={mm("mugk", () => std("#ff6a5a", 0.5))}><cylinderGeometry args={[0.04, 0.035, 0.09, 16]} /></mesh>
  {[0, 1].map((i) => <mesh key={i} position={[-0.01 + i * 0.02, 0.08 + i * 0.02, 0]} material={mm("steam", () => glow("#ffffff", 0.35))}><torusGeometry args={[0.015, 0.003, 6, 12, PI]} /></mesh>)}
</group>; return p; };
const talk = (t: number, a = 0, b = 999) => (t > a && t < b ? 0.25 + 0.3 * Math.abs(Math.sin(t * 13)) : 0);
const K = (p: HPose, pos: V = SOFA_K, yaw = 0): Act => ({ pos, yaw, p });
const blinkE = (t: number) => ((t % 3.3) < 0.12 ? 0.1 : 1);

// hero poses
const kPhone = (t: number, tex = chatTex(true)) => { const p = seated(hRest()); phoneIn(p, tex); p.headPitch = 0.25; p.eyes = blinkE(t); p.smile = 0.3; p.armL = [-0.35, -0.25]; p.elbowL = -0.9; return K(p); };
const kRelax = (t: number) => { const p = seated(hRest()); p.spine = -0.3; p.armL = [-2.75, -0.55]; p.armR = [-2.75, 0.55]; p.elbowL = p.elbowR = -2.1; p.eyes = 0.15; p.smile = 1; p.headRoll = 0.1 * Math.sin(t); return K(p); };
const kTalk = (t: number) => { const p = seated(hRest()); phoneIn(p, chatTex(true), 0.3); p.headPitch = 0.1; p.mouth = talk(t); p.smile = 0.5; p.eyes = blinkE(t); return K(p); };
const kBored = (t: number) => { const p = seated(hRest()); phoneIn(p, chatTex(false)); p.headPitch = 0.3; p.eyes = 0.55; p.smile = -0.3; p.brow = 0.2; p.spine = 0.08; p.armL = [-0.4, -0.5]; p.elbowL = -1.0; return K(p); };
const kFrus = (t: number) => { const p = seated(hRest()); p.armL = [-2.2, -0.35]; p.elbowL = -2.5; p.headRoll = 0.25; p.headPitch = 0.15; p.anger = 0.6; p.brow = 0.6; p.smile = -0.7; p.mouth = 0.15 + 0.1 * Math.sin(t * 3); p.eyes = 0.6; p.armR = [-0.4, 0.5]; p.elbowR = -1.0; return K(p); };
const kWorry = (t: number) => { const p = seated(hRest()); p.armL = [-1.2, -0.6]; p.armR = [-1.2, 0.6]; p.elbowL = p.elbowR = -1.6; p.brow = 0.8; p.smile = -0.5; p.eyes = 1.15; p.mouth = 0.2; p.headYaw = 0.25 * Math.sin(t * 1.5); return K(p); };
const kThumbs = (t: number) => { const p = seated(hRest()); p.armR = [-1.6, 0.35]; p.elbowR = -1.9; p.smile = 1; p.eyes = 0.8; p.mouth = 0.25; p.headYaw = 0.2; p.spine = -0.05 + 0.03 * Math.sin(t * 4); return K(p); };
const kLook = (t: number, yaw = 0.5) => { const p = seated(hRest()); p.headYaw = yaw; p.smile = 0.7; p.eyes = blinkE(t); p.armL = [-0.3, -0.4]; p.elbowL = -0.8; return K(p); };
const kWave = (t: number) => { const p = seated(hRest()); p.armR = [-2.6, 0.5 + 0.35 * Math.sin(t * 9)]; p.elbowR = -0.5; p.smile = 1; p.mouth = talk(t) * 0.8; p.eyes = blinkE(t); return K(p); };

// muse poses
const mBase = (t: number) => { const p = mRest(); p.squash = 0.03 * Math.sin(t * 3); p.eyes = (t % 3.1) < 0.12 ? 0.1 : 1; return p; };
const mWave = (t: number, side: "L" | "R" = "R") => { const p = mBase(t); p.happy = 1; p.mouth = 0.45; const w: [number, number] = [-0.2, 2.3 + 0.35 * Math.sin(t * 11)]; if (side === "L") p.armL = w; else p.armR = w; return p; };
const mHappy = (t: number) => { const p = mBase(t); p.happy = 1; p.mouth = 0.5; p.armL = [-2.6, 0.5 + 0.2 * Math.sin(t * 8)]; p.armR = [-2.6, 0.5 + 0.2 * Math.sin(t * 8 + 2)]; p.squash = 0.12 * Math.abs(Math.sin(t * 8)); return p; };
const mWork = (t: number) => { const p = mBase(t); p.armL = [-1.0 + 0.25 * Math.sin(t * 16), 0.15]; p.armR = [-1.0 + 0.25 * Math.sin(t * 16 + 1.5), 0.15]; p.look = 0.15 * Math.sin(t * 2); return p; };
const mType = (t: number) => { const p = mBase(t); p.armL = [-1.0 + 0.35 * Math.sin(t * 30), 0.35]; p.armR = [-1.0 + 0.35 * Math.sin(t * 30 + 2), 0.35]; p.eyes = 1.2; p.mouth = 0.3; p.lean = 0.12; return p; };
const mProud = (t: number) => { const p = mBase(t); p.armL = [0, 0.6]; p.armR = [0, 0.6]; p.lean = -0.06; p.look = 0.2 * Math.sin(t * 0.8); return p; };
const mThink = (t: number) => { const p = mBase(t); p.tilt = 0.25; p.armR = [-2.0, -0.1]; p.look = 0.2; p.smile = 0; return p; };
const mShake = (t: number) => { const p = mBase(t); p.look = 0.5 * Math.sin(t * 12); p.smile = -1; p.armL = [-0.6, 0.7]; p.armR = [-0.6, 0.7]; return p; };
const mJuggle = (t: number) => { const p = mBase(t); p.happy = 1; p.mouth = 0.3; p.armL = [-1.8 + 0.4 * Math.sin(t * 6), 0.5]; p.armR = [-1.8 + 0.4 * Math.sin(t * 6 + PI), 0.5]; p.squash = 0.08 * Math.sin(t * 12); return p; };
const mLift = (t: number) => { const s = Math.sin(t * 20) * 0.05; const p = mBase(t); p.armL = [-2.9, 0.25 + s]; p.armR = [-2.9, 0.25 - s]; p.eyes = 0.3; p.mouth = 0.4; p.squash = 0.12 + s; return p; };
const mWorry = (t: number) => { const p = mBase(t); p.eyes = 1.25; p.smile = -1; p.armL = [-1.5, 0.6]; p.armR = [-1.5, 0.6]; p.tilt = 0.1 * Math.sin(t * 6); return p; };
const mShrug = (t: number) => { const p = mBase(t); p.armL = [-0.6, 1.3]; p.armR = [-0.6, 1.3]; p.tilt = 0.2; p.mouth = 0.3; return p; };
const mPoint = (t: number, side: "L" | "R" = "R") => { const p = mBase(t); p.happy = 1; if (side === "R") p.armR = [-1.5, 1.2]; else p.armL = [-1.5, 1.2]; p.mouth = 0.3; return p; };
const M = (p: MP, pos: V, yaw = 0, s = MS): Mu => ({ pos, yaw, p, s });
const hop = (t: number, a: number, f = 7, h = 0.15) => Math.max(0, Math.sin((t - a) * f)) * h;

// ------------------------------------------------------------------ camera helpers
type CamF = (e: number, k: number, h: Act | null, m: Mu) => Cam;
const orb = (tg: V, r: number, y: number, a0: number, a1: number, fov = 38, roll = 0): CamF => (e) => { const a = lerp(a0, a1, e); return { pos: add(tg, [Math.sin(a) * r, y, Math.cos(a) * r]), target: tg, fov, roll }; };
const dol = (p0: V, p1: V, t0: V, t1: V, fov = 38): CamF => (e) => ({ pos: L3(p0, p1, e), target: L3(t0, t1, e), fov });
const sOrb = (r: number, y: number, a0: number, a1: number, fov = 38, tgy = 0.8, roll = 0) => orb(SP([0, tgy, 0]), r, y, a0, a1, fov, roll);
const headCU = (dx: number, dz0: number, dz1: number, fov = 34): CamF => (e, _k, h) => { const hd = h ? headOf(h) : [0, 1.2, 0] as V; return { pos: add(hd, [dx, 0.02, lerp(dz0, dz1, e)]), target: add(hd, [dx * 0.15, -0.12, 0]), fov }; };
const ROOM_WIDE = dol([0.4, 1.35, 2.7], [0.25, 1.25, 2.3], [0, 0.75, -1.0], [0, 0.75, -1.0], 42);
const ROOM_MID = dol([0.9, 1.15, 1.7], [0.7, 1.1, 1.45], [-0.05, 0.75, -1.05], [-0.05, 0.75, -1.05], 40);
export const ROOM_LOW = dol([1.0, 0.4, 1.3], [0.8, 0.45, 1.15], [-0.15, 0.95, -1.2], [-0.15, 0.95, -1.2], 44);

// ------------------------------------------------------------------ new props / textures
const browserTex = (key: string, url: string, title: string, c: string) => tex2("br" + key, 640, 440, (x, W_, H_) => {
  x.fillStyle = "rgba(20,14,46,0.92)"; rr(x, 4, 4, W_ - 8, H_ - 8, 26); x.fill(); x.fillStyle = "rgba(255,255,255,0.1)"; rr(x, 4, 4, W_ - 8, 70, 26); x.fill();
  ["#ff5a5a", "#ffd24a", "#3ae88a"].forEach((col, i) => { x.fillStyle = col; x.beginPath(); x.arc(36 + i * 28, 40, 9, 0, PI * 2); x.fill(); });
  x.fillStyle = "rgba(255,255,255,0.16)"; rr(x, 130, 20, W_ - 160, 40, 20); x.fill(); x.fillStyle = "#ddd"; x.font = F(600, 22); x.fillText(url, 150, 48);
  x.fillStyle = c; rr(x, 30, 100, W_ - 60, 120, 18); x.fill(); x.fillStyle = "#fff"; x.font = F(900, 50); x.textAlign = "center"; x.fillText(title, W_ / 2, 178);
  x.fillStyle = "rgba(255,255,255,0.18)"; for (let i = 0; i < 3; i++) { rr(x, 30 + i * 196, 250, 180, 150, 14); x.fill(); }
});
const Cloud: React.FC<{ t: number }> = ({ t }) => <group>
  {[[0, 0, 0, 0.55], [0.55, -0.1, 0, 0.42], [-0.55, -0.1, 0.05, 0.45], [0.25, 0.25, -0.1, 0.42], [-0.25, 0.22, -0.05, 0.4], [0.9, -0.2, 0, 0.3], [-0.95, -0.2, 0, 0.3]].map(([x, y, z, r], i) =>
    <Sp key={i} p={[x, y + 0.02 * Math.sin(t * 2 + i), z]} s={r} m={mm("cloud", () => new THREE.MeshStandardMaterial({ color: "#f4f0ff", roughness: 0.9, emissive: "#b89aff", emissiveIntensity: 0.25 }))} />)}
</group>;
const Server: React.FC<{ t: number }> = ({ t }) => <group>
  <Bx p={[0, 0.35, 0]} s={[0.42, 0.7, 0.34]} m={mm("srv", () => std("#2a2240", 0.35, 0.6))} />
  {[0, 1, 2, 3].map((i) => <group key={i}>
    <Bx p={[0, 0.12 + i * 0.16, 0.172]} s={[0.36, 0.11, 0.01]} m={mm("srvf", () => std("#3a3060", 0.4, 0.4))} />
    {[0, 1, 2].map((j) => <Sp key={j} p={[-0.13 + j * 0.035, 0.12 + i * 0.16, 0.18]} s={0.012} m={mm("led" + ((Math.floor(t * 6) + i + j) % 3 === 0), () => (Math.floor(t * 6) + i + j) % 3 === 0 ? glow("#3ae88a") : glow("#7ae8ff", 0.5))} />)}
  </group>)}
</group>;
const Lock: React.FC<{ c?: string }> = ({ c = "#ffd24a" }) => <group>
  <Bx p={[0, 0, 0]} s={[0.22, 0.18, 0.08]} m={mm("lock" + c, () => std(c, 0.3, 0.7))} />
  <mesh position={[0, 0.1, 0]} material={mm("lockh", () => std("#c8c8d8", 0.25, 0.9))}><torusGeometry args={[0.07, 0.016, 8, 20, PI]} /></mesh>
  <Sp p={[0, 0.0, 0.042]} s={[0.022, 0.03, 0.005]} m={mm("lockk", () => std("#2a1a10", 0.5))} />
</group>;
const Clock: React.FC<{ t: number }> = ({ t }) => <group>
  <mesh rotation={[PI / 2, 0, 0]} material={mm("clk", () => std("#ffffff", 0.4))}><cylinderGeometry args={[0.2, 0.2, 0.03, 32]} /></mesh>
  <mesh material={mm("clkr", () => glow("#ff6ad0"))}><torusGeometry args={[0.2, 0.015, 8, 40]} /></mesh>
  <Bx p={[Math.sin(t * 3) * 0.06, Math.cos(t * 3) * 0.06, 0.02]} r={[0, 0, -t * 3]} s={[0.012, 0.14, 0.01]} m={mm("hand", () => std("#222", 0.5))} />
  <Bx p={[Math.sin(t * 0.3) * 0.04, Math.cos(t * 0.3) * 0.04, 0.025]} r={[0, 0, -t * 0.3]} s={[0.018, 0.09, 0.01]} m={mm("hand", () => std("#222", 0.5))} />
</group>;
const Coin: React.FC = () => <mesh rotation={[PI / 2, 0, 0]} material={mm("coin", () => std("#ffcc33", 0.25, 0.9))}><cylinderGeometry args={[0.07, 0.07, 0.015, 24]} /></mesh>;
const Meter: React.FC<{ fill: number; c: string; label: string }> = ({ fill, c, label }) => <group>
  <Bx p={[0, 0, 0]} s={[1.6, 0.16, 0.08]} m={mm("meterbg", () => std("#2a2240", 0.4, 0.3))} />
  <Bx p={[-0.78 + 0.78 * fill, 0, 0.02]} s={[1.56 * fill + 0.001, 0.12, 0.08]} m={mm("meter" + c, () => glow(c))} />
  <group position={[0, 0.2, 0]}><Panel tex={cardTex("ml" + label, [[label, 46, "#fff"]], 520, 110, "rgba(0,0,0,0)")} w={0.9} h={0.19} edge="rgba(0,0,0,0)" /></group>
</group>;
const tag2Tex = (key: string, price: string, sub: string, c1: string, c2: string) => tex2("tag2" + key, 600, 360, (x, W_, H_) => {
  const g = x.createLinearGradient(0, 0, W_, H_); g.addColorStop(0, c1); g.addColorStop(1, c2); x.fillStyle = g; x.beginPath(); x.moveTo(90, 10); x.lineTo(W_ - 10, 10); x.lineTo(W_ - 10, H_ - 10); x.lineTo(90, H_ - 10); x.lineTo(10, H_ / 2); x.closePath(); x.fill();
  x.fillStyle = "#2a1040"; x.beginPath(); x.arc(70, H_ / 2, 18, 0, PI * 2); x.fill(); x.textAlign = "center"; x.fillStyle = "#2a1040"; x.font = F(900, 44); x.fillText(sub, W_ / 2 + 40, 92); x.font = "140px Anton, Impact, sans-serif"; x.fillText(price, W_ / 2 + 40, 240); x.font = F(800, 36); x.fillText("per month", W_ / 2 + 40, 310);
});
const Tag: React.FC<{ tex: THREE.Texture; w?: number }> = ({ tex, w = 0.8 }) => <mesh><planeGeometry args={[w, w * 0.6]} /><meshBasicMaterial map={tex} transparent toneMapped={false} side={THREE.DoubleSide} /></mesh>;
const listTex = (key: string, head: string, rows: string[], ticks = true, Hh = 560) => tex2("list" + key, 560, Hh, (x, W_, H_) => {
  x.fillStyle = "rgba(20,14,46,0.9)"; rr(x, 4, 4, W_ - 8, H_ - 8, 30); x.fill(); x.fillStyle = "#fff"; x.font = F(900, 38); x.fillText(head, 34, 66);
  rows.forEach((r, i) => { x.fillStyle = "rgba(255,255,255,0.1)"; rr(x, 26, 96 + i * 76, W_ - 52, 62, 14); x.fill(); x.fillStyle = "#fff"; x.font = F(700, 28); x.fillText(r, 50, 137 + i * 76); if (ticks) { x.fillStyle = "#3ae88a"; x.font = F(900, 32); x.fillText("✓", W_ - 70, 139 + i * 76); } });
});
const toggleTex = (on: boolean[]) => tex2("tog" + on.join(""), 600, 420, (x, W_, H_) => {
  x.fillStyle = "rgba(20,14,46,0.92)"; rr(x, 4, 4, W_ - 8, H_ - 8, 34); x.fill(); x.fillStyle = "#fff"; x.font = F(900, 40); x.fillText("Muse permissions", 36, 72);
  ["Limited access", "Payment approval", "Message approval"].forEach((l, i) => { const y = 130 + i * 95; x.fillStyle = "#fff"; x.font = F(700, 32); x.fillText(l, 36, y + 40);
    x.fillStyle = on[i] ? "#3ae88a" : "rgba(255,255,255,0.25)"; rr(x, W_ - 150, y + 6, 110, 52, 26); x.fill(); x.fillStyle = "#fff"; x.beginPath(); x.arc(on[i] ? W_ - 66 : W_ - 124, y + 32, 21, 0, PI * 2); x.fill(); });
});
const pwTex = () => tex2("pw", 600, 360, (x, W_, H_) => { x.fillStyle = "rgba(20,14,46,0.92)"; rr(x, 4, 4, W_ - 8, H_ - 8, 30); x.fill(); x.fillStyle = "#fff"; x.font = F(800, 30);
  x.fillText("Password", 36, 70); x.fillStyle = "rgba(255,255,255,0.14)"; rr(x, 30, 88, W_ - 60, 70, 16); x.fill(); x.fillStyle = "#fff"; x.font = F(900, 46); x.fillText("• • • • • • • •", 54, 140);
  x.font = F(800, 30); x.fillText("Card details", 36, 222); x.fillStyle = "rgba(255,255,255,0.14)"; rr(x, 30, 240, W_ - 60, 70, 16); x.fill(); x.fillStyle = "#fff"; x.font = F(900, 40); x.fillText("XXXX XXXX XXXX", 54, 290); });
const bubbleTex = (key: string, s: string, me: boolean) => tex2("bub" + key, 620, 150, (x, W_, H_) => { x.fillStyle = me ? "#8b5cf6" : "rgba(60,60,80,0.92)"; rr(x, 4, 4, W_ - 8, H_ - 8, 50); x.fill(); x.fillStyle = "#fff"; x.font = F(800, s.length > 26 ? 34 : 42); x.textAlign = "center"; x.fillText(s, W_ / 2, H_ / 2 + 14); });
const yearTex = (y: string, s: string, c: string) => tex2("yr" + y, 420, 300, (x, W_, H_) => { x.fillStyle = "rgba(20,14,46,0.92)"; rr(x, 6, 6, W_ - 12, H_ - 12, 34); x.fill(); x.strokeStyle = c; x.lineWidth = 10; rr(x, 6, 6, W_ - 12, H_ - 12, 34); x.stroke();
  x.textAlign = "center"; x.fillStyle = c; x.font = "130px Anton, Impact, sans-serif"; x.fillText(y, W_ / 2, 160); x.fillStyle = "#fff"; x.font = F(800, 40); x.fillText(s, W_ / 2, 240); });

// a 3D thing that pops in at time a
const PopG: React.FC<{ t: number; a: number; p: V; r?: V; s?: number; out?: number; children: React.ReactNode }> = ({ t, a, p, r, s = 1, out = 1e9, children }) => {
  const k = seg(t, a, a + 0.35); if (k <= 0 || t > out) return null; return <group position={p} rotation={r} scale={s * back(k) * (1 - seg(t, out - 0.2, out))}>{children}</group>;
};
const Card: React.FC<{ t: number; a: number; p: V; tex: THREE.Texture; w: number; h: number; edge?: string; r?: V; out?: number; s?: number }> = ({ t, a, p, tex, w, h, edge, r, out, s }) =>
  <PopG t={t} a={a} p={p} r={r} out={out} s={s}><Panel tex={tex} w={w} h={h} edge={edge} /></PopG>;
const Confetti: React.FC<{ t: number; a: number; o: V; n?: number; cols?: string[]; seed?: number }> = ({ t, a, o, n = 80, cols = ["#ffd24a", "#ff4a9a", "#3ae8ff", "#3ae88a"], seed = 800 }) => <>{t > a ? Array.from({ length: n }, (_, j) => {
  const r = rng(seed + j); const life = t - a - r() * 0.2; if (life < 0 || life > 2.5) return null; const ang = r() * PI * 2, v = 1 + r() * 1.6;
  return <mesh key={j} position={add(o, [Math.cos(ang) * v * life * 0.5, v * life - 2 * life * life, Math.sin(ang) * v * life * 0.5])} rotation={[t * 5 + j, j, t * 3]} material={mm("cf" + cols[j % cols.length], () => new THREE.MeshBasicMaterial({ color: cols[j % cols.length], side: THREE.DoubleSide, toneMapped: false }))}><planeGeometry args={[0.035, 0.02]} /></mesh>;
}) : null}</>;

// ------------------------------------------------------------------ shots
type ShotDef = {
  t: number; tr: Shot["tr"]; set: "room" | "stage"; cam: CamF; h?: (t: number) => Act | null; m?: (t: number) => Mu;
  fx?: (t: number, h: Act | null, m: Mu) => React.ReactNode; ov?: (t: number, P: (v: V) => [number, number], m: Mu) => React.ReactNode; rays?: (t: number) => number; grade?: string;
};
const GREY = "saturate(0.4) contrast(1.05) brightness(0.9)";
const st = (x: number, y: number, z: number): V => SP([x, y, z]);
const C0: V = SP([0, 0, 0]);

const SH: ShotDef[] = [
  // ---- cold open
  { t: 0, tr: "cut", set: "room", cam: headCU(0.35, 1.5, 1.05), h: (t) => kPhone(t), m: () => null,
    fx: (t) => <Card t={t} a={1.8} p={add(SOFA_K, [0.75, 1.35, 0.4])} r={[0, -0.3, 0]} tex={bubbleTex("msg", "Aaj ke kaam kar do ✉", true)} w={0.55} h={0.13} edge="#c08aff" /> },
  { t: 4.44, tr: "whipR", set: "room", cam: ROOM_WIDE, h: (t) => { const a = kLook(t, 0.35); mugIn(a.p, Math.max(0, Math.sin((t - 4.6) * 1.6))); return a; }, m: (t) => M(mWork(t), TABLE_M, -0.4, MS * 0.5),
    fx: (t) => <>{["Flight…", "Rashan…", "Emails…"].map((s, j) => <Card key={j} t={t} a={5.2 + j * 0.5} p={add(TABLE_M, [-0.3 + j * 0.32, 0.62 + (j % 2) * 0.14, -0.1])} tex={cardTex("wk" + j, [[s, 56, "#fff"]], 420, 200)} w={0.3} h={0.14} edge={["#7ae8ff", "#ffd24a", "#ff7ad0"][j]} />)}</> },
  { t: 7.08, tr: "zoom", set: "stage", cam: sOrb(3.0, 0.5, -0.4, 0.2, 40, 0.9), m: (t) => M(mPoint(t, "L"), st(-0.6, 0, 0.3), 0.4),
    fx: (t) => <>
      <group position={st(0.6 * Math.cos(t * 0.8), 1.9 + 0.1 * Math.sin(t * 2), -0.6)} scale={1.8}><Plane3 /></group>
      {[0, 1, 2].map((j) => { const best = j === 1 && t > 9.0; return <Card key={j} t={t} a={7.4 + j * 0.25} p={st(0.1 + j * 0.62, 1.0 + (best ? 0.15 : 0), -0.2 + (best ? 0.3 : 0))} s={best ? 1.2 : 1}
        tex={cardTex("fl" + j + best, [[`Flight ${"ABC"[j]}`, 54, "#fff"], [best ? "Sabse sasti ✓" : "Compare…", 44, best ? "#3ae88a" : "#c8b8ff"]])} w={0.56} h={0.34} edge={best ? "#3ae88a" : "#c08aff"} />; })}
    </> },
  { t: 10.4, tr: "whipL", set: "stage", cam: sOrb(2.6, 0.6, 0.5, 0.1, 40, 0.6), m: (t) => M(mHappy(t), st(0.55, hop(t, 11.2), 0.2), -0.4),
    fx: (t) => <><group position={st(lerp(-2.4, -0.35, eout(seg(t, 10.45, 11.1))), 0, 0)} rotation={[0, 0.5, 0]} scale={1.7}><Cart /></group><PopG t={t} a={11.0} p={st(-0.35, 0.95, 0)} s={1.3}><Bag /></PopG></>,
    ov: (t) => <Chip at={[W / 2, 150]} k={seg(t, 11.3, 11.6)} c="#3ae88a">Rashan cart mein ✓</Chip> },
  { t: 12.4, tr: "up", set: "stage", cam: sOrb(2.8, 0.7, -0.2, 0.25, 40, 0.9), m: (t) => M(mType(t), st(0, 0, 0.2), 0),
    fx: (t) => <>{[0, 1, 2, 3, 4].map((j) => { const k = ((t - 12.5 - j * 0.35) * 0.6); if (k < 0 || k > 1) return null; return <group key={j} position={L3(st(-2.2 + j * 0.9, 2.6, -1.5), st(0, 0.9, 0.1), eio(k))} rotation={[0, 0, (1 - k) * 2]} scale={1 - 0.6 * k}><Panel tex={mailTex()} w={0.5} h={0.12} edge="#ff7ad0" /></group>; })}
      <Card t={t} a={14.2} p={st(0.75, 1.35, 0)} r={[0, -0.3, 0]} tex={cardTex("reply", [["Reply draft ready ✓", 46, "#3ae88a"]], 600, 140)} w={0.8} h={0.19} edge="#3ae88a" /></> },
  { t: 15.6, tr: "flash", set: "stage", cam: orb(SP([0, 0.75, 0]), 1.9, -0.4, -0.25, 0.25, 44), m: (t) => M(t > 18.0 ? mHappy(t) : mProud(t), C0, 0), rays: (t) => eout(seg(t, 15.7, 16.6)),
    ov: (t) => <><Slam t={t} at={15.9} out={17.9} y={110} size={120}>SCI-FI MOVIE?</Slam><Slam t={t} at={18.1} y={110} size={130} grad="linear-gradient(175deg,#fff,#3ae88a)">AB HAQEEQAT</Slam></> },
  // ---- intro
  { t: 20.46, tr: "zoom", set: "stage", cam: sOrb(3.6, 0.9, 0.3, -0.2, 40, 1.1), m: (t) => M(mWave(t), st(0.0, 0, 0.6), 0), rays: () => 0.8,
    fx: (t) => <group position={st(0, -1.2 + 1.2 * eout(seg(t, 20.5, 21.2)), -0.9)}><group position={[0, 2.05, 0]}><BigText tex={bigTex("museai", "MUSE AI", "#ffffff", "#ff9ad8")} w={2.6} h={1.3} /></group></group> },
  { t: 22.02, tr: "whipR", set: "stage", cam: sOrb(2.5, 0.6, -0.3, 0.15, 40, 0.75), m: (t) => M(mWave(t, "L"), st(-0.2, hop(t, 22.5), 0), 0.15),
    fx: (t) => <><group position={st(0.28, 0, 0.05)} rotation={[0, -0.2, 0]} scale={1.2}><Flag t={t} /></group><Confetti t={t} a={22.2} o={st(0, 1.0, 0)} cols={["#ff9933", "#ffffff", "#138808"]} n={100} seed={700} /></>,
    ov: (t) => <><Chip at={[W / 2, 140]} k={seg(t, 22.3, 22.6)} c="#ff9933">16 December 2026</Chip><Slam t={t} at={25.6} y={850} size={110} grad="linear-gradient(180deg,#ff9933 0%,#ff9933 36%,#ffffff 36%,#ffffff 64%,#138808 64%)">INDIA MEIN LAUNCH</Slam></> },
  { t: 27.68, tr: "up", set: "stage", cam: sOrb(2.7, 0.7, 0.0, 0.6, 42, 1.1), m: (t) => M(mProud(t), C0, 0),
    fx: (t) => <>{["#MuseAI trending", "Muse aa gaya!", "AI agent 🔥", "Ye kya hai?", "India launch"].map((s, j) => { const a = (j / 5) * PI * 2 + t * 0.4; return <Card key={j} t={t} a={27.8 + j * 0.3} p={st(Math.cos(a) * 1.4, 1.0 + (j % 2) * 0.45, Math.sin(a) * 1.4)} r={[0, -a + PI / 2, 0]} tex={bubbleTex("tr" + j, s, j % 2 === 0)} w={0.7} h={0.17} edge={j % 2 ? "#7ae8ff" : "#c08aff"} />; })}</> },
  { t: 31.14, tr: "cut", set: "stage", cam: sOrb(2.3, 0.4, -0.35, -0.15, 38, 0.8), m: (t) => M(mThink(t), st(-0.35, 0, 0), 0.25),
    fx: (t) => <PopG t={t} a={31.3} p={st(0.55, 1.15 + 0.05 * Math.sin(t * 3), -0.1)} r={[0, -0.3 + 0.15 * Math.sin(t * 2), 0]}><BigText tex={bigTex("q", "?", "#ffd24a", "#ff8a3a", 512, 512, 420)} w={0.9} h={0.9} shade="#6a2a10" /></PopG> },
  { t: 33.18, tr: "whipL", set: "stage", cam: sOrb(3.1, 0.8, 0.15, -0.15, 40, 1.0), m: (t) => M(mPoint(t, "R"), st(0.55, 0, 0.3), -0.3),
    fx: (t) => <><Card t={t} a={33.3} p={st(-0.75, 1.25, -0.2)} r={[0, 0.25, 0]} tex={cardTex("cb", [["Chatbot", 64, "#ccc"], ["jawab + salah", 42, "#aaa"]], 520, 320, "rgba(50,50,70,0.9)")} w={0.8} h={0.49} edge="#888" />
      <Card t={t} a={34.0} p={st(0, 1.35, -0.3)} tex={bigTex("vs", "VS", "#fff", "#ff4ab0", 400, 300, 220)} w={0.5} h={0.37} edge="rgba(0,0,0,0)" />
      <Card t={t} a={34.6} p={st(0.75, 1.55, -0.2)} r={[0, -0.25, 0]} tex={cardTex("ag", [["AI Agent", 64, "#fff"], ["khud kaam karta hai", 40, "#3ae88a"]], 520, 320)} w={0.8} h={0.49} edge="#3ae88a" /></> },
  { t: 37.0, tr: "cut", set: "stage", cam: sOrb(2.8, 0.5, -0.1, 0.1, 40, 0.9), m: (t) => M(mThink(t), C0, 0),
    fx: (t) => <>{[["Kya hai?", 37.0, "#c08aff"], ["Price?", 37.6, "#ffd24a"], ["Safe hai?", 38.6, "#3ae88a"]].map(([s, a, c], j) => <Card key={j} t={t} a={a as number} p={st(-0.85 + j * 0.85, 1.55 + (j === 1 ? 0.2 : 0), -0.3)} tex={cardTex("qq" + j, [[s as string, 60, "#fff"]], 420, 180)} w={0.6} h={0.26} edge={c as string} />)}</> },
  { t: 39.8, tr: "whipR", set: "room", cam: ROOM_WIDE, h: (t) => kWave(t), m: (t) => M(mWave(t, "L"), add(SOFA_K, [0.85, -0.16 + 0.42 - 0.42, 0.05]), -0.2, MS * 0.55),
    fx: () => null },
  // ---- chatbot vs agent
  { t: 43.94, tr: "zoom", set: "stage", cam: sOrb(3.2, 0.7, 0.0, 0.0, 40, 1.0), m: (t) => M(mProud(t), st(0, 0, 0.4), 0),
    fx: (t) => <><Card t={t} a={44.1} p={st(-0.8, 1.5, -0.4)} r={[0, 0.2, 0]} tex={cardTex("f1", [["Chatbot", 60, "#ddd"], ["= Salah", 50, "#aaa"]])} w={0.75} h={0.46} edge="#888" />
      <Card t={t} a={44.7} p={st(0.8, 1.5, -0.4)} r={[0, -0.2, 0]} tex={cardTex("f2", [["AI Agent", 60, "#fff"], ["= Kaam", 50, "#3ae88a"]])} w={0.75} h={0.46} edge="#3ae88a" /></>,
    ov: (t) => <Slam t={t} at={44.0} y={90} size={110}>BASIC FARQ</Slam> },
  { t: 46.94, tr: "cut", set: "room", cam: ROOM_MID, h: (t) => kBored(t), m: () => null, grade: "saturate(0.75) contrast(1.05)",
    fx: (t) => <Card t={t} a={47.2} p={add(SOFA_K, [0.85, 1.3, 0.35])} r={[0, -0.4, 0]} tex={cardTex("old", [["Chatbot", 54, "#ddd"], ["sirf text jawab…", 40, "#aaa"]], 520, 260, "rgba(50,50,70,0.9)")} w={0.6} h={0.3} edge="#888" /> },
  { t: 51.64, tr: "cut", set: "room", cam: headCU(-0.3, 1.4, 1.1), h: (t) => kPhone(t, chatTex(false)), m: () => null,
    fx: (t) => <Card t={t} a={52.0} p={add(SOFA_K, [-0.2, 1.42, 0.55])} r={[0, 0.2, 0]} tex={bubbleTex("goa", "Goa ki 3 din ki trip plan karo", true)} w={0.62} h={0.15} edge="#c08aff" /> },
  { t: 56.58, tr: "whipL", set: "room", cam: ROOM_MID, h: (t) => { const a = kLook(t, 0.45); a.p.smile = 0.9; return a; }, m: () => null,
    fx: (t) => <Card t={t} a={56.8} p={add(SOFA_K, [0.95, 1.25, 0.35])} r={[0, -0.45, 0]} tex={listTex("itin", "Goa: 3 din", ["Day 1: Beach", "Day 2: Fort", "Day 3: Market"], false, 360)} w={0.55} h={0.35} edge="#ffd24a" /> },
  { t: 59.52, tr: "cut", set: "room", cam: dol([0.7, 1.5, 1.9], [0.55, 1.4, 1.6], [-0.4, 1.0, -1.3], [-0.4, 1.0, -1.3], 42), h: (t) => kWorry(t), m: () => null, grade: "saturate(0.7) contrast(1.05)",
    fx: (t) => <>{[["✈ Flight book", 59.6], ["🏨 Hotels compare", 61.0], ["✍ Naam-number", 62.8], ["✔ Booking", 64.2]].map(([s, a], j) => { const k = eout(seg(t, a as number, (a as number) + 0.45));
      return k > 0 ? <group key={j} position={add(SOFA_K, [0.2 + (j % 2) * 0.45 - 0.2, lerp(2.6, 1.25 + j * 0.17, k), 0.45])} rotation={[0, 0, (j % 2 ? -0.08 : 0.08)]}><Panel tex={cardTex("task" + j, [[s as string, 50, "#fff"]], 560, 140)} w={0.55} h={0.14} edge="#ff5a7a" /></group> : null; })}</> },
  { t: 65.52, tr: "cut", set: "room", cam: headCU(0.25, 1.15, 0.95, 36), h: (t) => kFrus(t), m: () => null, grade: GREY },
  { t: 69.3, tr: "flash", set: "room", cam: ROOM_WIDE, h: (t) => kLook(t, 0.6), m: (t) => { const k = seg(t, 69.35, 69.9); return M(mHappy(t), add(TABLE_M, [0, Math.sin(k * PI) * 0.4, 0]), -0.3, MS * 0.5 * lerp(0.1, 1, eout(k))); },
    fx: (t) => <>{Array.from({ length: 6 }, (_, j) => { const a = (j / 6) * PI * 2; const k = seg(t, 69.5, 69.9); return k < 1 ? <group key={j} position={add(TABLE_M, [Math.cos(a) * (0.3 + k), 0.6, Math.sin(a) * 0.3])} scale={1 - k}><Bulb on={0} /></group> : null; })}</>,
    ov: (t, P, m) => m ? <Burst t={t} at={69.5} {...(([x, y]) => ({ x, y }))(P(add(m.pos, [0, 0.2, 0])))} /> : null },
  // ---- agent
  { t: 71.86, tr: "zoom", set: "stage", cam: sOrb(3.4, 0.4, -0.15, 0.15, 42, 1.0), m: (t) => M(mProud(t), st(0, 0, 0.5), 0), rays: () => 0.8,
    fx: (t) => <group position={st(0, -1.4 + 1.4 * eout(seg(t, 73.4, 74.1)), -0.8)}><group position={[0, 1.9, 0]}><BigText tex={bigTex("agent", "AI AGENT", "#ffffff", "#3ae88a")} w={2.6} h={1.3} shade="#0a4a2a" /></group></group> },
  { t: 75.64, tr: "whipR", set: "stage", cam: sOrb(2.4, 0.5, 0.2, -0.1, 40, 0.85), m: (t) => M(mShake(t), st(-0.4, 0, 0), 0.3),
    fx: (t) => <PopG t={t} a={75.8} p={st(0.45, 1.25, -0.1)} r={[0, -0.3, 0]}><Panel tex={bubbleTex("jaw", "Sirf jawab / salah", false)} w={0.75} h={0.18} edge="#888" />
      {t > 77.0 ? [[1, 1], [1, -1]].map(([a, b], i) => <mesh key={i} position={[0, 0, 0.02]} rotation={[0, 0, b * 0.5]} scale={[0.8 * eout(seg(t, 77.0, 77.25)), 0.03, 1]} material={mm("xr", () => glow("#ff3a5a"))}><planeGeometry args={[1, 1]} /></mesh>) : null}</PopG> },
  { t: 78.14, tr: "cut", set: "stage", cam: dol(SP([1.1, 1.0, 1.7]), SP([0.9, 1.1, 1.4]), SP([0, 0.6, -0.1]), SP([0, 0.6, -0.1]), 42), m: (t) => M(mType(t), st(0, 0, 0.3), PI),
    fx: (t) => <><group position={st(0, 0.55, 0)} rotation={[-0.9, 0, 0]}><Bx p={[0, 0, 0]} s={[0.7, 0.25, 0.03]} m={mm("kb", () => std("#2a2240", 0.4, 0.3, "#8b5cf6", 0.3))} />
      {Array.from({ length: 30 }, (_, j) => { const on = Math.sin(t * 40 + j * 3) > 0.7; return <Bx key={j} p={[-0.3 + (j % 10) * 0.066, -0.08 + Math.floor(j / 10) * 0.075, 0.02]} s={[0.055, 0.06, on ? 0.008 : 0.015]} m={mm("key" + on, () => on ? glow("#ffd24a") : std("#e8e0f8", 0.4))} />; })}</group>
      {["Websites ✓", "Forms ✓", "Booking ✓"].map((s, j) => <Card key={j} t={t} a={78.8 + j * 0.7} p={st(-0.7 + j * 0.7, 1.35 + (j % 2) * 0.15, -0.5)} tex={cardTex("ex" + j, [[s, 52, "#fff"]], 420, 160)} w={0.5} h={0.19} edge="#3ae88a" />)}</> },
  // ---- how it works
  { t: 82.72, tr: "dip", set: "stage", cam: sOrb(2.2, -0.2, -0.2, 0.2, 44, 0.9), m: (t) => M(mThink(t), C0, 0),
    ov: (t) => <Slam t={t} at={84.4} y={90} size={140}>KAISE?</Slam> },
  { t: 86.2, tr: "up", set: "stage", cam: dol(SP([0.3, 1.0, 3.6]), SP([0.1, 1.6, 3.0]), SP([0, 1.0, 0]), SP([0, 1.6, -0.3]), 44), m: (t) => { const k = eio(seg(t, 86.4, 87.6)); return M(mHappy(t), st(-0.25, lerp(0, 1.45, k), lerp(0.4, -0.1, k)), 0.2, MS * lerp(1, 0.55, k)); },
    fx: (t) => <><group position={st(0, 1.95, -0.5)} scale={1.2}><Cloud t={t} /></group><PopG t={t} a={88.3} p={st(0.35, 1.35, -0.25)} s={0.8}><Server t={t} /></PopG><PopG t={t} a={89.9} p={st(0.35, 2.05, -0.1)}><Lock c="#3ae88a" /></PopG></>,
    ov: (t) => <><Chip at={[W / 2 - 280, 150]} k={seg(t, 88.3, 88.6)} c="#7ae8ff">Dedicated VM</Chip><Chip at={[W / 2 + 280, 150]} k={seg(t, 89.9, 90.2)} c="#3ae88a">Secure 🔒</Chip></> },
  { t: 91.94, tr: "zoom", set: "stage", cam: sOrb(3.0, 0.6, 0.25, -0.1, 40, 1.1), m: (t) => M(mPoint(t, "L"), st(-0.75, 0, 0.4), 0.4),
    fx: (t) => <Card t={t} a={92.3} p={st(0.35, 1.35, -0.3)} r={[0, -0.15, 0]} tex={browserTex("vb", "muse://virtual-browser", "Virtual Web Browser", "#8b5cf6")} w={1.4} h={0.96} edge="#c08aff" /> },
  { t: 95.2, tr: "whipL", set: "room", cam: ROOM_MID, h: (t) => kTalk(t), m: (t) => { const p = mBase(t); p.smile = 1; p.happy = t > 97.0 ? 1 : 0; p.look = -0.4; return M(p, TABLE_M, -0.6, MS * 0.5); },
    fx: (t, h) => <>{h ? [0, 1, 2, 3].map((j) => { const k = ((t * 0.9 + j * 0.25) % 1); return <mesh key={j} position={L3(add(SOFA_K, [0.45, 1.05, 0.5]), add(TABLE_M, [0, 0.35, 0]), k)} rotation={[0, 1.2, 0]} scale={0.05 + 0.1 * Math.sin(k * PI)} material={mm("wave", () => glow("#7ae8ff", 0.8))}><torusGeometry args={[1, 0.08, 8, 24]} /></mesh>; }) : null}</> },
  { t: 98.46, tr: "cut", set: "stage", cam: sOrb(3.2, 0.8, -0.3, 0.3, 42, 1.1), m: (t) => M(mWork(t), st(-1.0, 0, 0.5), PI - 0.5),
    fx: (t) => <>{[["Flights", "#3a8aff"], ["Hotels", "#ff7a3a"], ["Grocery", "#3ac86a"], ["Tickets", "#ff4a9a"]].map(([n, c], j) => { const a = -0.9 + j * 0.6; return <Card key={j} t={t} a={98.5 + j * 0.35} p={st(Math.sin(a) * 1.5, 1.25 + (j % 2) * 0.35, -Math.cos(a) * 1.0)} r={[0, -a * 0.7, 0]} tex={browserTex("w" + j, `${(n as string).toLowerCase()}.site`, n as string, c as string)} w={0.75} h={0.52} edge={c as string} />; })}</> },
  { t: 100.26, tr: "whipR", set: "stage", cam: sOrb(2.6, 0.5, 0.1, -0.1, 40, 1.0), m: (t) => { const p = mBase(t); p.look = t < 101 ? -0.5 : t < 101.6 ? 0 : 0.5; p.armR = t > 102.0 ? [-2.4, 0.3] : [0, 0.18]; p.happy = t > 102.1 ? 1 : 0; return M(p, st(-1.05, 0, 0.5), PI - 0.5); },
    fx: (t) => <>{[1, 2, 3].map((n) => { const best = n === 2; const w = best ? seg(t, 102.0, 102.4) : 0; return <Card key={n} t={t} a={100.3 + n * 0.15} p={st((n - 2) * 0.85, 1.25 + w * 0.2, -0.2 + w * 0.6)} r={[0, -(n - 2) * 0.25, 0]} s={best ? 1 + 0.25 * w : t > 102 ? 0.85 : 1} tex={optTex(n, [3, 5, 4][n - 1])} w={0.72} h={0.44} edge={best && w > 0.5 ? "#2ec87a" : "#c08aff"} />; })}</> },
  { t: 103.06, tr: "cut", set: "stage", cam: dol(SP([1.0, 1.2, 2.2]), SP([0.8, 1.25, 1.9]), SP([0, 1.0, -0.3]), SP([0, 1.0, -0.3]), 42), m: (t) => M(mType(t), st(-0.6, 0, 0.1), PI - 0.6),
    fx: (t) => <><PopG t={t} a={103.1} p={st(0, 1.35, -0.45)}><Panel tex={formTex()} w={0.8} h={0.8} />
      {[0, 1, 2].map((j) => { const k = seg(t, 103.4 + j * 0.3, 103.7 + j * 0.3); return <mesh key={j} position={[-0.32 + 0.32 * k, 0.06 - j * 0.185, 0.003]} scale={[0.64 * k + 0.001, 0.06, 1]} material={mm("fill", () => glow("#8b5cf6", 0.85))}><planeGeometry args={[1, 1]} /></mesh>; })}</PopG></> },
  { t: 104.6, tr: "whipL", set: "stage", cam: sOrb(2.6, 0.4, 0.3, 0.1, 40, 0.6), m: (t) => M(mWave(t, "L"), st(0.5, 0, 0), -0.3),
    fx: (t) => <group position={st(lerp(-2.2, -0.35, eout(seg(t, 104.6, 105.1))), 0, 0.1)} rotation={[0, 0.5, 0]} scale={1.6}><Cart /></group>,
    ov: (t) => <Slam t={t} at={105.1} y={90} size={140} grad="linear-gradient(175deg,#fff,#3ae88a)">READY ✓</Slam> },
  { t: 106.2, tr: "flash", set: "stage", cam: orb(SP([0, 0.75, 0]), 2.0, -0.35, 0.3, -0.2, 44), m: (t) => M(mProud(t), C0, 0), rays: (t) => eout(seg(t, 106.3, 107.0)),
    ov: (t) => <Slam t={t} at={106.7} y={90} size={120}>BACKGROUND EXECUTION</Slam> },
  { t: 108.2, tr: "cut", set: "room", cam: ROOM_MID, h: (t) => kBored(t), m: () => null, grade: GREY,
    fx: (t) => <PopG t={t} a={108.6} p={add(SOFA_K, [0.85, 1.45, 0.4])} r={[0, -0.4, 0]}><Clock t={t * 4} /></PopG> },
  { t: 112.45, tr: "cut", set: "room", cam: headCU(0.3, 1.2, 1.0, 36), h: (t) => { const a = kBored(t); a.p.eyes = 0.35 + 0.1 * Math.sin(t * 2); a.p.headRoll = 0.15; return a; }, m: () => null, grade: GREY },
  { t: 116.22, tr: "whipR", set: "room", cam: ROOM_WIDE, h: (t) => { const k = seg(t, 116.4, 117.4); if (k < 1) { const a = kLook(t, 0); phoneIn(a.p, lockTex(), -0.6 * k); a.p.headPitch = 0.3; return a; } return kRelax(t); }, m: () => null,
    fx: (t) => t > 117.4 ? <group position={[-0.05, 0.41, -0.25]} rotation={[-PI / 2, 0, 0.3]}><Phone tex={lockTex()} s={1.6} glowC="#ff6ad0" /></group> : null },
  { t: 119.74, tr: "zoom", set: "room", cam: dol([0.2, 1.45, 1.6], [0.25, 1.4, 1.3], [-0.05, 0.6, -1.0], [-0.05, 0.6, -1.0], 48), h: (t) => kRelax(t), m: (t) => M(mWork(t), TABLE_M, -0.4, MS * 0.5),
    fx: (t) => <><group position={[-0.05, 0.41, -0.25]} rotation={[-PI / 2, 0, 0.3]}><Phone tex={lockTex()} s={1.6} glowC="#ff6ad0" /></group>
      {["Compare…", "Form ✓", "Cart ✓"].map((s, j) => <Card key={j} t={t} a={120.0 + j * 0.5} p={add(TABLE_M, [-0.25 + j * 0.3, 0.62 + (j % 2) * 0.16, -0.1])} tex={cardTex("work" + j, [[s, 56, "#fff"]], 420, 220)} w={0.3} h={0.16} edge={["#7ae8ff", "#ff7ad0", "#ffd24a"][j]} />)}</>,
    ov: (t) => <div style={{ position: "absolute", left: 470, top: 330 - (t - 119.7) * 25, fontFamily: "Anton", fontSize: 90, color: "#fff", opacity: 0.85 * seg(t, 120.0, 120.4), textShadow: "0 0 20px #7ae8ff" }}>Zz</div> },
  { t: 122.28, tr: "cut", set: "room", cam: (e) => ({ pos: [lerp(0.05, -0.02, e), lerp(0.95, 0.85, e), 0.0], target: [-0.05, 0.41, -0.26], fov: 40 }), h: () => null, m: () => null,
    fx: (t) => <group position={[-0.05, 0.41, -0.25]} rotation={[-PI / 2, 0, 0.0 + 0.02 * Math.sin(t * 40) * (t > 123.8 && t < 124.4 ? 1 : 0)]}><Phone tex={lockTex()} s={1.6} glowC="#ff6ad0" /></group>,
    ov: (t) => <><Chip at={[W / 2, 150]} k={seg(t, 123.8, 124.1)} c="#ffd24a">Muse: kaam ho gaya ✓</Chip><Chip at={[W / 2, 250]} k={seg(t, 125.8, 126.1)} c="#c08aff">Approve chahiye?</Chip></> },
  // ---- availability
  { t: 127.6, tr: "whipL", set: "stage", cam: sOrb(4.6, 0.5, -0.12, 0.12, 40, 1.1), m: (t) => { const k = eio(seg(t, 129.0, 129.9)); return M(mHappy(t), st(lerp(-0.6, 0.6, k), Math.sin(k * PI) * 0.6, 0.7), lerp(0.5, -0.5, k)); },
    fx: (t) => <><group position={st(-0.7, 1.25, -0.3)} rotation={[0, 0.3, 0]} scale={9.5 * back(seg(t, 127.7, 128.1))}><Phone tex={chatTex(false)} glowC="#8b5cf6" /></group>
      <group position={st(0.7, 1.25, -0.3)} rotation={[0, -0.3, 0]} scale={9.5 * back(seg(t, 129.5, 129.9))}><Phone tex={chatTex(true)} glowC="#2ec87a" /></group></>,
    ov: (t, P) => <><Chip at={(([x, y]) => [x, y - 30] as [number, number])(P(st(-0.7, 2.1, -0.3)))} k={seg(t, 128.2, 128.5)} c="#b58aff">iOS app</Chip><Chip at={(([x, y]) => [x, y - 30] as [number, number])(P(st(0.7, 2.1, -0.3)))} k={seg(t, 129.8, 130.1)} c="#2ec87a">WhatsApp</Chip></> },
  { t: 132.36, tr: "cut", set: "stage", cam: sOrb(3.0, 0.4, 0.3, 0.45, 40, 1.1), m: (t) => M(mPoint(t, "R"), st(-0.6, 0, 0.6), 0.2),
    fx: (t) => <group position={st(0.5, 1.25, -0.3)} rotation={[0, -0.3, 0]} scale={8.5 * back(seg(t, 132.5, 132.9))}><Phone tex={tex2("android", 360, 740, (x, W_, H_) => { const g = x.createLinearGradient(0, 0, 0, H_); g.addColorStop(0, "#1a3a2a"); g.addColorStop(1, "#0a1a12"); x.fillStyle = g; x.fillRect(0, 0, W_, H_); x.fillStyle = "#3ae88a"; x.textAlign = "center"; x.font = F(900, 46); x.fillText("Android", W_ / 2, 330); x.fillStyle = "#fff"; x.font = F(700, 34); x.fillText("jald aa raha hai…", W_ / 2, 390); })} glowC="#3ae88a" /></group>,
    ov: (t) => <Chip at={[W / 2, 150]} k={seg(t, 133.0, 133.3)} c="#3ae88a">Android: coming soon</Chip> },
  { t: 134.53, tr: "zoom", set: "stage", cam: sOrb(3.8, 0.6, -0.1, 0.1, 42, 1.3), m: (t) => { const j = eio(seg(t, 136.0, 136.6)); return M(mHappy(t), st(lerp(-1.3, 1.0, j), Math.sin(j * PI) * 0.6, lerp(0.6, 0.2, j)), lerp(0.8, -0.4, j)); }, rays: () => 0.8,
    fx: (t) => <group position={st(0, -1.6 + 1.6 * eout(seg(t, 135.0, 135.7)), -0.6)}><group position={[0, 1.6, 0]}><BigText tex={bigTex("20p", "20+", "#ffffff", "#ffb04a")} w={2.4} h={1.2} /></group></group>,
    ov: (t) => <Slam t={t} at={137.5} y={880} size={100}>INDIAN SERVICES</Slam> },
  { t: 141.46, tr: "whipR", set: "stage", cam: sOrb(2.9, 0.6, -0.4, 0.4, 42, 0.95), m: (t) => M(mJuggle(t), C0, 0),
    fx: (t) => <>{([[<Bowl />, 141.5], [<Bag />, 142.8], [<Ticket />, 144.3], [<Plane3 />, 145.3], [<Panel tex={cardTex("home", [["🏠 Home services", 46, "#fff"]], 520, 140)} w={0.5} h={0.14} />, 146.4]] as [React.ReactNode, number][]).map(([n, a], j) => {
      const k = eout(seg(t, a - 0.25, a + 0.2)); const ang = (j / 5) * PI * 2 + t * 0.9; const orbit: V = st(Math.cos(ang) * 0.95, 1.0 + 0.15 * Math.sin(t * 3 + j), Math.sin(ang) * 0.95);
      return k > 0 ? <group key={j} position={L3(st((j - 2) * 1.5, 3.5, -2), orbit, k)} rotation={[0, j === 4 ? -ang + PI / 2 : t + j, 0]} scale={1.3 * back(seg(t, a - 0.25, a + 0.25))}>{n}</group> : null; })}</> },
  { t: 147.2, tr: "cut", set: "stage", cam: sOrb(3.2, 0.7, 0.1, -0.1, 42, 1.1), m: (t) => M(t > 151.5 ? mHappy(t) : mWork(t), st(-1.15, 0, 0.6), 0.5),
    fx: (t) => <>{["Food", "Grocery", "Tickets", "Travel", "Home"].map((n, j) => { const k = eio(seg(t, 151.0, 151.7)); const home = st(-1.3 + j * 0.65, 1.3 + 0.08 * Math.sin(t * 4 + j), -0.3);
      return <Card key={j} t={t} a={147.4 + j * 0.25} p={L3(home, st(0, 1.4, -0.3), k)} s={1 - 0.9 * k} tex={cardTex("app" + j, [[n, 56, "#fff"], ["tap tap…", 38, "#c8b8ff"]], 360, 300)} w={0.6} h={0.5} edge={["#ff4a5a", "#3ac86a", "#ff4a9a", "#3a8aff", "#b58aff"][j]} />; })}
      <Card t={t} a={151.6} p={st(0, 1.45, -0.3)} tex={bubbleTex("one", "Ek hi chat se sab kaam ✓", true)} w={1.2} h={0.29} edge="#3ae88a" /></>,
    ov: (t) => <Chip at={[W / 2, 150]} k={seg(t, 147.6, 147.9) * (1 - seg(t, 150.9, 151.1))} c="#ff5a7a">5 apps, baar-baar tap?</Chip> },
  // ---- price
  { t: 154.34, tr: "flash", set: "stage", cam: sOrb(2.4, 0.3, -0.2, 0.2, 42, 0.85), m: (t) => M(mShrug(t), C0, 0),
    ov: (t) => <Slam t={t} at={155.0} y={90} size={140}>KYA YE FREE HAI?</Slam> },
  { t: 157.75, tr: "zoom", set: "stage", cam: sOrb(3.0, 0.4, 0.15, -0.1, 42, 0.85), m: (t) => { const p = t > 159.2 ? mHappy(t) : mBase(t); p.eyes = 1.15; return M(p, st(-0.55, 0, 0.15), 0.35); }, rays: () => 0.8,
    fx: (t) => { const o = eio(seg(t, 159.1, 159.5)); return <><group position={st(0.35, 0, 0.1)} rotation={[0, -0.3 + (t < 159.1 ? 0.06 * Math.sin(t * 30) * seg(t, 158.2, 158.6) : 0), 0]}><Gift open={o} /></group>
      {o > 0 ? <group position={st(0.2, 0.6 + 0.85 * eout(seg(t, 159.2, 159.8)), 0.1)} scale={back(seg(t, 159.2, 159.6))}><BigText tex={bigTex("free", "FREE", "#ffffff", "#3ae88a")} w={1.0} h={0.5} shade="#0a5a3a" /></group> : null}
      <Confetti t={t} a={159.2} o={st(0.35, 0.5, 0.1)} /></>; } },
  { t: 162.16, tr: "cut", set: "stage", cam: sOrb(2.8, 0.5, -0.1, 0.1, 40, 1.0), m: (t) => M(mPoint(t, "R"), st(-0.9, 0, 0.3), 0.4),
    fx: (t) => <PopG t={t} a={162.3} p={st(0.3, 1.2, -0.2)}><Meter fill={0.6 * eout(seg(t, 162.6, 163.6))} c="#7ae8ff" label="Weekly usage limit" /></PopG> },
  { t: 164.54, tr: "whipL", set: "room", cam: headCU(0.35, 1.3, 1.05, 36), h: (t) => kThumbs(t), m: () => null },
  { t: 168.92, tr: "cut", set: "room", cam: ROOM_MID, h: (t) => kLook(t, 0.5), m: () => null,
    fx: (t) => <PopG t={t} a={169.0} p={add(SOFA_K, [0.95, 1.3 + 0.1 * Math.sin(t), 0.35])} r={[0, -0.45, 0]}><Panel tex={listTex("long", "Bade tasks", ["Shaadi ki planning", "Ghar shift karna", "Office travel", "Har hafte grocery", "Bills + bookings"], false, 500)} w={0.55} h={0.49} edge="#ff8a3a" /></PopG> },
  { t: 173.0, tr: "whipR", set: "stage", cam: sOrb(3.4, 0.7, 0.0, 0.0, 40, 1.1), m: (t) => M(mProud(t), st(0, 0, 0.8), 0),
    fx: (t) => <><Card t={t} a={173.2} p={st(-0.8, 1.4, -0.3)} r={[0, 0.2, 0]} tex={cardTex("pw1", [["POWER", 80, "#ffd24a"], ["Paid plan 1", 40, "#ddd"]])} w={0.8} h={0.49} edge="#ffd24a" />
      <Card t={t} a={173.8} p={st(0.8, 1.4, -0.3)} r={[0, -0.2, 0]} tex={cardTex("mx1", [["MAXIMUM", 76, "#ff7ad0"], ["Paid plan 2", 40, "#ddd"]])} w={0.8} h={0.49} edge="#ff7ad0" /></> },
  { t: 175.7, tr: "cut", set: "stage", cam: sOrb(2.9, 0.6, -0.2, 0.1, 40, 1.0), m: (t) => M(mPoint(t, "R"), st(-0.75, 0, 0.3), 0.35),
    fx: (t) => <><group position={st(0.35, 1.8 - 0.25 * eout(seg(t, 176.4, 177.0)), 0)} rotation={[0, -0.2, 0.2 * Math.sin((t - 176.4) * 4) * Math.exp(-(t - 176.4) * 1.2) * (t > 176.4 ? 1 : 0)]} scale={back(seg(t, 176.4, 176.8))}>
      <mesh position={[0, 0.5, 0]} material={mm("str", () => std("#ffffff", 0.5))}><cylinderGeometry args={[0.004, 0.004, 1, 6]} /></mesh><Tag tex={tag2Tex("pw", "₹1,799", "POWER", "#ffd24a", "#ff8a3a")} w={0.9} /></group>
      <PopG t={t} a={180.2} p={st(0.3, 0.55, 0.2)} s={0.8}><Meter fill={0.85 * eout(seg(t, 180.4, 181.4))} c="#ffd24a" label="Zyada weekly quota" /></PopG></> },
  { t: 183.31, tr: "whipL", set: "stage", cam: sOrb(2.9, 0.6, 0.2, -0.1, 40, 1.0), m: (t) => M(mWorry(t), st(-0.75, 0, 0.3), 0.35), rays: () => 0.6,
    fx: (t) => <group position={st(0.35, 1.8 - 0.25 * eout(seg(t, 183.5, 184.1)), 0)} rotation={[0, -0.2, 0.2 * Math.sin((t - 183.5) * 4) * Math.exp(-(t - 183.5) * 1.2) * (t > 183.5 ? 1 : 0)]} scale={back(seg(t, 183.5, 183.9))}>
      <mesh position={[0, 0.5, 0]} material={mm("str", () => std("#ffffff", 0.5))}><cylinderGeometry args={[0.004, 0.004, 1, 6]} /></mesh><Tag tex={tag2Tex("mx", "₹8,999", "MAXIMUM", "#ff9ad8", "#b58aff")} w={0.9} /></group> },
  { t: 188.0, tr: "zoom", set: "stage", cam: sOrb(3.4, 0.6, 0.1, -0.1, 42, 1.0), m: (t) => M(mLift(t), st(-0.4, 0, 0.1), 0.3),
    fx: (t, _h, m) => <>{m ? <group position={add(m.pos, [0, 1.05 * MS, 0.05])} scale={0.7}><Dumbbell /></group> : null}<Card t={t} a={188.6} p={st(0.6, 1.35, -0.2)} r={[0, -0.25, 0]} tex={cardTex("hv", [["Heavy users", 54, "#fff"], ["+ advanced models", 42, "#ff9ad8"]])} w={0.7} h={0.43} edge="#ff7ad0" /></> },
  // ---- safety
  { t: 191.14, tr: "dip", set: "room", cam: headCU(-0.3, 1.25, 1.0, 36), h: (t) => kWorry(t), m: () => null, grade: GREY },
  { t: 194.32, tr: "cut", set: "stage", cam: sOrb(3.0, 0.6, -0.15, 0.15, 42, 1.0), m: (t) => M(mWork(t), st(-1.0, 0, 0.5), PI - 0.5), grade: "saturate(0.85) hue-rotate(-12deg)",
    fx: (t) => <>{[["Shop", "#ff4a9a"], ["Travel", "#3a8aff"], ["Food", "#ff7a3a"]].map(([n, c], j) => <Card key={j} t={t} a={194.5 + j * 0.3} p={st(-0.8 + j * 0.8, 1.3 + (j % 2) * 0.2, -0.3)} r={[0, 0.25 - j * 0.25, 0]} tex={browserTex("s" + j, `${(n as string).toLowerCase()}.site`, `Order: ${n}`, c as string)} w={0.7} h={0.48} edge={c as string} />)}</> },
  { t: 198.54, tr: "flash", set: "stage", cam: sOrb(2.6, 0.4, 0.2, -0.2, 44, 0.9), m: (t) => M(mWorry(t), C0, 0), grade: "saturate(1.1) hue-rotate(-25deg) contrast(1.1)",
    fx: (t) => <>{Array.from({ length: 14 }, (_, j) => { const r = rng(900 + j); const life = ((t - 198.6 + r() * 2) % 2); const a = r() * PI * 2; return <group key={j} position={st(Math.cos(a) * life * 0.9, 0.9 + life * 0.8 - life * life * 0.4, Math.sin(a) * life * 0.6)} rotation={[t * 3 + j, t * 2, 0]}><Coin /></group>; })}
      <pointLight position={st(0, 2, 1)} color="#ff2a4a" intensity={6 + 4 * Math.sin(t * 10)} distance={6} />
      <Card t={t} a={200.6} p={st(0.8, 1.6, -0.3)} r={[0, -0.3, 0]} tex={cardTex("leak", [["⚠ Data leak?", 52, "#ff6a7a"]], 480, 140)} w={0.6} h={0.17} edge="#ff3a5a" /></>,
    ov: (t) => <Slam t={t} at={199.6} y={90} size={120} grad="linear-gradient(175deg,#fff,#ff6a7a)">PAISA? DATA?</Slam> },
  { t: 203.9, tr: "whipR", set: "stage", cam: sOrb(2.6, 0.4, -0.2, 0.2, 42, 0.8), m: (t) => M(mProud(t), C0, 0), rays: () => 0.7,
    fx: (t) => <mesh position={st(0, 0.6, 0)} scale={0.95 * back(seg(t, 204.2, 204.6))} material={mm("shield", () => new THREE.MeshBasicMaterial({ color: "#2ec87a", transparent: true, opacity: 0.22, toneMapped: false, depthWrite: false }))}><sphereGeometry args={[1, 32, 20]} /></mesh>,
    ov: (t) => <Slam t={t} at={204.3} y={90} size={120} grad="linear-gradient(175deg,#fff,#3ae88a)">APPROVAL SYSTEM</Slam> },
  { t: 207.66, tr: "cut", set: "room", cam: ROOM_MID, h: (t) => { const a = kPhone(t); a.p.headYaw = 0.4; a.p.headPitch = 0.05; return a; }, m: (t) => { const p = mBase(t); p.armL = [-1.5, 0.6]; p.armR = [-1.5, 0.6]; p.smile = 1; return M(p, TABLE_M, -0.6, MS * 0.5); },
    fx: (t) => <><Card t={t} a={208.0} p={[0.15, 1.45, -0.7]} r={[0, -0.3, 0]} tex={mailTex()} w={0.6} h={0.14} edge="#ff5a7a" /><Card t={t} a={209.4} p={[0.2, 1.25, -0.65]} r={[0, -0.3, 0]} tex={buyTex()} w={0.6} h={0.14} edge="#ff5a7a" /></> },
  { t: 210.74, tr: "zoom", set: "room", cam: dol([0.2, 1.05, 1.7], [0.1, 1.05, 1.5], [0.0, 0.85, -1.0], [0.0, 0.85, -1.0], 44), h: (t) => { const p = seated(hRest()); p.headYaw = 0.55; const tap = seg(t, 212.4, 213.0); p.armL = [lerp(0, -1.45, tap), lerp(-0.1, -0.35, tap)]; p.elbowL = -0.2; p.smile = t > 213.1 ? 1 : 0.4; p.mouth = t > 213.1 ? 0.3 : 0; return K(p); },
    m: (t) => { const p = mBase(t); p.armL = [-2.0, 0.5]; p.armR = [-2.0, 0.5]; p.smile = 1; p.happy = t > 213.1 ? 1 : 0; return M(p, TABLE_M, -0.8, MS * 0.5); },
    fx: (t, _h, m) => m ? <Card t={t} a={211.0} p={add(m.pos, [-0.15, 0.62, 0.15])} r={[0, -0.5, 0]} tex={approveTex(t > 213.0)} w={0.6} h={0.42} edge={t > 213.0 ? "#2ec87a" : "#c08aff"} /> : null,
    ov: (t, P, m) => m ? <Burst t={t} at={213.0} {...(([x, y]) => ({ x, y }))(P(add(m.pos, [-0.15, 0.62, 0.15])))} c="#2ec87a" /> : null },
  { t: 215.14, tr: "whipL", set: "stage", cam: sOrb(2.8, 0.5, 0.2, -0.1, 40, 1.1), m: (t) => M(mPoint(t, "L"), st(-0.7, 0, 0.4), 0.35),
    fx: (t) => { const rows = ["Flight sites khole", "3 options compare kiye", "Form bhara", "Cart ready", "Approval ka wait"]; const n = Math.min(5, Math.floor(seg(t, 215.4, 218.4) * 5) + 1);
      return <Card t={t} a={215.3} p={st(0.35, 1.25, -0.2)} r={[0, -0.15, 0]} tex={listTex("log" + n, "Activity log", rows.slice(0, n), true, 560)} w={0.85} h={0.85} edge="#7ae8ff" />; } },
  { t: 220.62, tr: "cut", set: "stage", cam: sOrb(2.6, 0.5, -0.15, 0.1, 40, 1.0), m: (t) => M(mShake(t), st(-0.7, 0, 0.4), 0.35),
    fx: (t) => <><Card t={t} a={220.8} p={st(0.35, 1.25, -0.2)} r={[0, -0.15, 0]} tex={pwTex()} w={0.85} h={0.51} edge="#ffd24a" /><PopG t={t} a={222.0} p={st(0.35, 1.25, 0.0)} s={1.4}><Lock c="#ffd24a" /></PopG></>,
    ov: (t) => <Chip at={[W / 2, 150]} k={seg(t, 222.1, 222.4)} c="#ffd24a">Muse ko dikhta nahi 🔒</Chip> },
  { t: 225.08, tr: "zoom", set: "stage", cam: sOrb(3.4, 0.9, -0.2, 0.2, 40, 0.9), m: (t) => M(mProud(t), st(-0.9, 0, 0.3), 0.3),
    fx: (t) => <><Card t={t} a={225.2} p={st(-0.15, 1.0, -0.4)} tex={cardTex("md", [["Muse data", 60, "#fff"]], 420, 220)} w={0.6} h={0.31} edge="#3ae88a" />
      <PopG t={t} a={226.0} p={st(0.45, 0.0, -0.4)}><Bx p={[0, 0.8, 0]} s={[0.06, 1.6, 0.6]} m={mm("wallg", () => glow("#ff4ab0", 0.85))} /></PopG>
      <Card t={t} a={226.6} p={st(1.05, 1.0, -0.4)} tex={cardTex("ads", [["Ads system", 60, "#aaa"]], 420, 220, "rgba(50,50,70,0.9)")} w={0.6} h={0.31} edge="#888" /></>,
    ov: (t) => <Chip at={[W / 2, 150]} k={seg(t, 226.0, 226.3)} c="#ff4ab0">Alag rakha jaata hai</Chip> },
  { t: 228.94, tr: "dip", set: "stage", cam: sOrb(2.5, 0.4, 0.2, -0.1, 40, 0.9), m: (t) => M(mWorry(t), st(-0.5, 0, 0.3), 0.3), grade: "saturate(0.85)",
    fx: (t) => <Card t={t} a={229.4} p={st(0.5, 1.25, -0.1)} r={[0, -0.3, 0]} tex={cardTex("naya", [["⚠ Agentic AI", 56, "#ffd24a"], ["abhi bilkul naya hai", 40, "#fff"]])} w={0.75} h={0.46} edge="#ffd24a" /> },
  { t: 232.72, tr: "cut", set: "stage", cam: sOrb(2.7, 0.5, -0.2, 0.1, 42, 0.95), m: (t) => { const p = mWork(t); if (Math.sin(t * 23) > 0.6) { p.eyes = 0.1; p.tilt = 0.3; } return M(p, C0, 0); }, grade: "saturate(1.1) hue-rotate(20deg)",
    fx: (t) => <>{[0, 1, 2].map((j) => { const glitch = Math.sin(t * 31 + j * 2) > 0.5; return <Card key={j} t={t} a={232.8 + j * 0.2} p={st(-0.8 + j * 0.8 + (glitch ? 0.05 : 0), 1.4 + (j % 2) * 0.2, -0.3)} tex={cardTex("gl" + j + glitch, [[glitch ? "ERROR" : ["Loading…", "Retry…", "Oops?"][j], 54, glitch ? "#ff5a7a" : "#fff"]], 420, 180)} w={0.6} h={0.26} edge={glitch ? "#ff3a5a" : "#c08aff"} />; })}</>,
    ov: (t) => <Chip at={[W / 2, 150]} k={seg(t, 233.4, 233.7)} c="#ff5a7a">Early testing: reliability issues</Chip> },
  { t: 236.02, tr: "whipR", set: "stage", cam: sOrb(2.6, 0.5, 0.1, -0.15, 40, 1.0), m: (t) => M(mThink(t), st(-0.75, 0, 0.3), 0.35),
    fx: (t) => <><Card t={t} a={236.2} p={st(0.35, 1.2, -0.2)} r={[0, -0.15, 0]} tex={cardTex("inq", [["Data privacy", 56, "#fff"], ["inquiry: USA ke kuch states", 34, "#c8b8ff"]], 560, 300)} w={0.85} h={0.46} edge="#7ae8ff" />
      <group position={st(0.35 + 0.25 * Math.sin(t * 1.5), 1.25 + 0.12 * Math.cos(t * 2), 0.15)} scale={back(seg(t, 236.8, 237.2))}><mesh material={mm("mag", () => std("#c8c8d8", 0.25, 0.9))}><torusGeometry args={[0.16, 0.025, 10, 32]} /></mesh>
        <mesh material={mm("glass", () => new THREE.MeshBasicMaterial({ color: "#bfe8ff", transparent: true, opacity: 0.25, toneMapped: false }))}><circleGeometry args={[0.15, 32]} /></mesh>
        <mesh position={[0.17, -0.17, 0]} rotation={[0, 0, PI / 4]} material={mm("magh", () => std("#2a1a3a", 0.5))}><cylinderGeometry args={[0.025, 0.025, 0.22, 10]} /></mesh></group></> },
  { t: 240.58, tr: "cut", set: "room", cam: dol([0.35, 1.25, 1.6], [0.25, 1.2, 1.4], [-0.05, 0.95, -1.0], [-0.05, 0.95, -1.0], 44), h: (t) => { const a = kPhone(t); a.p.headYaw = 0.35; a.p.headPitch = 0.1; return a; }, m: () => null,
    fx: (t) => { const on = [t > 243.6, t > 245.6, t > 246.8]; return <Card t={t} a={240.8} p={[0.2, 1.3, -0.8]} r={[0, -0.3, 0]} tex={toggleTex(on)} w={0.75} h={0.53} edge="#3ae88a" />; } },
  // ---- outro
  { t: 248.9, tr: "dip", set: "stage", cam: sOrb(2.9, 0.9, -0.6, 0.0, 42, 0.9), m: (t) => M(mProud(t), C0, 0) },
  { t: 251.48, tr: "whipR", set: "stage", cam: dol(SP([-1.6, 1.4, 2.4]), SP([-0.4, 1.4, 2.4]), SP([-1.4, 1.2, -0.3]), SP([-0.2, 1.2, -0.3]), 42), m: () => null,
    fx: (t) => <><Card t={t} a={251.6} p={st(-1.6, 1.2, -0.3)} tex={yearTex("2024", "Chatbots", "#888")} w={0.7} h={0.5} edge="#888" /><Card t={t} a={252.6} p={st(-0.7, 1.2, -0.3)} tex={yearTex("2025", "Chatbots", "#aaa")} w={0.7} h={0.5} edge="#aaa" />
      <Beam a={st(-1.6, 0.85, -0.3)} b={st(0.6, 0.85, -0.3)} c="#c08aff" k={eout(seg(t, 251.6, 255.0))} /></> },
  { t: 255.54, tr: "cut", set: "stage", cam: sOrb(3.2, 0.7, -0.25, 0.1, 42, 1.0), m: (t) => { const k = eio(seg(t, 256.4, 257.1)); return M(mHappy(t), st(lerp(-1.2, 0.35, k), Math.sin(k * PI) * 0.6, 0.3), 0); }, rays: () => 0.8,
    fx: (t) => <><Card t={t} a={255.6} p={st(-0.9, 1.2, -0.4)} tex={yearTex("2025", "Chatbots", "#aaa")} w={0.6} h={0.43} edge="#aaa" /><Card t={t} a={255.9} s={1.3} p={st(0.35, 1.55, -0.6)} tex={yearTex("2026", "AI Agents", "#3ae88a")} w={0.7} h={0.5} edge="#3ae88a" /></>,
    ov: (t) => <Slam t={t} at={256.2} y={850} size={110} grad="linear-gradient(175deg,#fff,#3ae88a)">AI AGENTS KA ZAMANA</Slam> },
  { t: 260.46, tr: "zoom", set: "stage", cam: orb(SP([0, 0.75, 0]), 1.9, -0.4, 0.3, -0.3, 44), m: (t) => M(mProud(t), C0, 0), rays: (t) => eout(seg(t, 260.5, 261.3)) },
  { t: 263.44, tr: "whipL", set: "room", cam: dol([1.6, 1.15, 1.9], [1.8, 1.15, 2.0], [0.0, 0.7, -1.0], [0.0, 0.7, -1.0], 42), h: (t) => { const a = kPhone(t); a.p.headPitch = 0.1; a.p.eyes = t > 264 ? 1.15 : 1; a.p.brow = t > 264 ? 0.5 : 0; a.p.mouth = t > 264 ? 0.4 : 0; a.p.smile = t > 265.5 ? 0.9 : 0.1; return a; },
    m: (t) => { const k = seg(t, 263.9, 264.5); const from = add(SOFA_K, [0.32, 0.95, 0.45]), to: V = [0.55, 0, -0.55]; const pos = L3(from, to, eout(k)); pos[1] = lerp(from[1], 0, k) + Math.sin(k * PI) * 0.45; return M(t > 264.7 ? mWave(t) : mBase(t), pos, -0.35, MS * lerp(0.08, 1, eout(k))); },
    ov: (t, P, m) => m ? <Burst t={t} at={264.5} {...(([x, y]) => ({ x, y }))(P(add(m.pos, [0, 0.2, 0])))} /> : null },
  { t: 266.82, tr: "cut", set: "room", cam: dol([1.7, 1.2, 1.5], [1.8, 1.1, 1.7], [-0.25, 0.95, -1.2], [-0.25, 0.95, -1.2], 40), h: (t) => { const p = seated(hRest()); const k = seg(t, 267.3, 267.8); p.armR = [lerp(-0.3, -2.0, k), lerp(0.3, 0.9, k)]; p.elbowR = -0.4; p.headYaw = 0.6; p.smile = 1; p.mouth = 0.3; return K(p); },
    m: (t) => { const p = mHappy(t); const k = seg(t, 267.3, 267.8); p.armL = [lerp(-0.3, -2.6, k), 0.4]; return M(p, [0.15, 0, -1.0], -1.3, MS); },
    ov: (t, P) => <Burst t={t} at={267.8} {...(([x, y]) => ({ x, y }))(P([-0.15, 1.35, -1.15]))} c="#ffd24a" /> },
  { t: 270.1, tr: "whipR", set: "room", cam: ROOM_WIDE, h: (t) => kWave(t), m: (t) => M(mWave(t, "L"), [0.6, 0, -0.7], -0.3),
    ov: (t) => <div style={{ position: "absolute", left: W / 2 - 430, top: 110, width: 860, opacity: seg(t, 270.4, 270.8), transform: `scale(${back(seg(t, 270.4, 270.8))})` }}>
      <div style={{ background: "rgba(20,14,46,0.9)", border: "4px solid #c08aff", borderRadius: 34, padding: "22px 34px", boxShadow: "0 0 40px #8b5cf688" }}>
        <div style={{ fontFamily: "PoppinsB", fontSize: 40, color: "#fff" }}>💬 Aap kya sochte ho?</div>
        <div style={{ fontFamily: "PoppinsM", fontSize: 34, color: "#ffd24a", marginTop: 10 }}>{"Pehla kaam Muse se: ".concat("Flight booking ✈".slice(0, Math.max(0, Math.floor((t - 273.5) * 12))))}<span style={{ opacity: Math.sin(t * 8) > 0 ? 1 : 0 }}>|</span></div>
      </div></div> },
  { t: 276.3, tr: "zoom", set: "stage", cam: sOrb(3.0, 0.6, -0.1, 0.1, 42, 0.9), m: (t) => M(mWave(t), C0, 0), rays: () => 0.8,
    ov: (t) => <div style={{ position: "absolute", left: 0, width: W, top: 120, textAlign: "center", opacity: seg(t, 276.5, 276.9), transform: `scale(${1.25 - 0.25 * eout(seg(t, 276.5, 276.9))})` }}>
      <div style={{ display: "inline-flex", alignItems: "center", gap: 22, padding: "18px 34px", borderRadius: 999, background: "rgba(20,14,46,0.9)", border: "4px solid #ff6ad0", boxShadow: "0 0 40px #ff6ad088" }}>
        <img src={staticFile("muse.png")} style={{ width: 86, height: 86, borderRadius: 43, objectFit: "cover", background: "#fff" }} />
        <span style={{ fontFamily: "PoppinsB", fontSize: 50, color: "#fff" }}>{HANDLE}</span></div>
      <div style={{ marginTop: 16, fontFamily: "PoppinsB", fontSize: 38, color: "#ffd24a" }}>Comment zaroor karna 💬</div></div> },
];
const S = SH.map((s) => s.t).concat([1e9]);
const SHOTS: Shot[] = SH.slice(1).map((s) => ({ t: s.t, tr: s.tr }));
const shotAt = (t: number) => { let i = 0; while (i < SH.length - 1 && t >= S[i + 1]) i++; return i; };

// ------------------------------------------------------------------ captions (16:9)
type Cap = [number, string];
const CAPS: Cap[] = [
  [0.0, "Imagine karo, aap subah uth kar"], [2.0, "apne phone par sirf ek *chhota sa message* likho,"], [4.44, "aur jab tak aap *chai* peekar taiyar ho,"], [7.08, "aapka phone khud aapke liye"], [8.6, "sabse *sasti flight* dhoondh le,"],
  [10.4, "ghar ka *rashan* cart mein add kar de,"], [12.4, "aur aapke *pending emails* ka"], [13.9, "jawab bhi taiyar kar de."], [15.6, "Sunne mein kisi *sci-fi movie* jaisa lagta hai na?"], [18.0, "Lekin yeh ab *haqeeqat* ban chuka hai."],
  [20.46, "Swagat hai aaj ki is video mein."], [22.02, "*16 December 2026* ko Meta ne"], [24.0, "apna personal *AI agent Muse*"], [25.6, "*India* mein launch kar diya hai,"], [27.68, "aur poori tech duniya mein"], [29.3, "bas isi ki *charcha* hai."],
  [31.14, "Par aakhir yeh *Muse AI* hai kya?"], [33.18, "Yeh normal *ChatGPT* ya *Meta AI*"], [35.2, "se kitna alag hai,"], [37.0, "iski *price* kya hai,"], [38.3, "aur kya ise use karna *safe* hai?"], [39.8, "Chalo bilkul simple *desi bhasha* mein"], [42.0, "poora samajhte hain."],
  [43.94, "Sabse pehle ek *basic farq* samajhna zaroori hai."], [46.94, "Pichhle 2-3 saal se hum jo AI tools"], [48.6, "use kar rahe hain,"], [49.98, "woh zyaadaatar *chatbots* hain."], [51.64, "Agar aap kisi chatbot se bologe"], [53.56, "ki mujhe *Goa* ki 3 din ki"], [55.2, "trip plan karke do,"],
  [56.58, "toh woh aapko ek badhiya"], [58.0, "*itinerary* likh kar de dega."], [59.52, "Lekin *flight book* karna,"], [61.0, "*hotels compare* karna,"], [62.78, "apna *naam-number* bharna,"], [64.2, "aur *booking* complete karna,"], [65.52, "yeh saara kaam phir bhi"], [67.2, "aapko *khud hi* karna padta hai."],
  [69.3, "*Muse* yahin par poora"], [70.5, "*game badal* deta hai,"], [71.86, "kyunki yeh sirf ek chatbot nahi,"], [73.6, "balki ek *AI Agent* hai."], [75.64, "Yani yeh sirf sawaalon ke *jawab*"], [77.0, "ya *salah* nahi deta,"], [78.14, "balki aapke behalf par actual"], [80.2, "digital kaam *khud execute* karta hai."],
  [82.72, "Ab sawaal aata hai ki aakhir"], [84.4, "yeh kaam karta *kaise* hai?"], [86.2, "Meta ke mutabiq, har user ke liye"], [88.2, "Muse *cloud* mein ek *dedicated*"], [89.9, "aur *secure virtual machine* par chalta hai,"], [91.94, "jiske paas apna khud ka"], [93.4, "*virtual web browser* hota hai."],
  [95.2, "Jab aap ise normal *baatcheet* ki tarah"], [97.0, "koi task dete ho,"], [98.46, "toh yeh khud *websites* kholta hai,"], [100.26, "alag-alag pages par jaakar"], [101.6, "*options compare* karta hai,"], [103.06, "lambe online *forms* bharta hai,"], [104.6, "aur aapka *cart* ya booking *ready* kar deta hai."],
  [106.2, "Aur iska sabse kamaal ka feature hai"], [107.2, "*background execution*."], [108.2, "Aapko app khula rakh kar"], [110.2, "screen par intezaar karne ki"], [112.45, "koi zaroorat nahi hai."], [116.22, "Ek baar kaam bol kar aap apna"], [117.6, "phone *lock* karke jeb mein rakh do,"],
  [119.74, "Muse *background* mein apna kaam karta rahega,"], [122.28, "aur jaise hi kaam poora hoga"], [123.8, "ya use aapki *permission* chahiye hogi,"], [125.78, "woh aapko *update* bhej dega."], [127.6, "India mein Muse ko *iOS app*"], [129.7, "aur seedha *WhatsApp* ke zariye roll out kiya gaya hai,"],
  [132.36, "jabki *Android* app bhi jald aane wala hai."], [134.86, "Khaas baat yeh hai ki"], [136.08, "India launch par hi yeh *20 se zyada*"], [138.3, "popular Indian services se connect ho sakta hai,"], [141.46, "jaise *food delivery*, *instant grocery*,"], [144.34, "*movie tickets*, *travel bookings* aur *home services*."],
  [147.2, "Yani alag-alag *5 apps* khol kar"], [149.2, "baar-baar tap karne ke bajay,"], [151.2, "aap *ek hi chat* se apna roz ka"], [152.9, "kaam karwa sakte ho."], [154.34, "Ab baat karte hain sabse zaroori cheez ki,"], [156.6, "kya yeh *free* hai?"],
  [158.98, "Haan, Muse ka basic plan bilkul *free* hai,"], [162.16, "jismein ek *weekly usage limit* milti hai."], [164.54, "Meta ka kehna hai ki aam rozmarra ke users ke liye"], [167.76, "*free tier* kaafi rahega."], [168.92, "Lekin agar aap roz bade aur lambe tasks"], [171.3, "AI se karwana chahte ho,"],
  [173.0, "toh India mein *do paid plans* rakhe gaye hain."], [175.74, "Pehla hai *Power plan*,"], [177.36, "jiski keemat hai *1,799 rupaye* per month,"], [180.14, "jismein aapko kaafi zyada weekly usage quota milta hai."], [183.4, "Aur doosra hai *Maximum plan*,"], [184.96, "jo *8,999 rupaye* per month ka hai,"],
  [188.04, "*heavy users* aur zyada advanced models ke liye."], [191.14, "Ab ek genuine *darr* har kisi ke mann mein aata hai."], [194.3, "Agar koi AI mere behalf par websites chala raha hai"], [197.44, "aur orders bana raha hai,"], [198.54, "toh kya woh galti se mera *paisa* kharch kar dega,"], [201.0, "ya mera personal *data leak* ho jayega?"],
  [203.9, "Dekho, Meta ne iske liye *approval system* banaya hai."], [207.66, "Koi bhi sensitive kaam, jaise kisi ko *email* bhejna,"], [210.74, "ya koi *purchase* ya *payment* final karna,"], [213.0, "bina aapki *approval* ke nahi hota."], [215.14, "Saath hi aap poora *activity log* dekh sakte ho"], [217.6, "ki Muse ne kya kiya aur aage kya karne wala hai."],
  [220.06, "Meta ka daawa hai ki Muse aapke *passwords*"], [222.0, "ya *payment details* nahi dekh sakta,"], [225.16, "aur iska data Meta ke *ads system* se alag rakha jaata hai."], [229.04, "Halanki, sach baat yeh bhi hai ki"], [230.6, "*agentic AI* abhi bilkul naya hai."],
  [232.72, "Early testing mein kuch *reliability issues* dekhe gaye hain,"], [236.02, "aur America mein kuch states ne"], [237.8, "*data privacy* ko lekar inquiries bhi shuru ki hain."], [240.58, "Isliye smart tareeka yahi hai ki"], [242.6, "shuruat mein aap ise *limited permissions* do,"],
  [244.8, "aur har payment ya message par"], [246.4, "*manual approval* hamesha on rakho."], [248.88, "Aakhir mein bas itna samajh lo,"], [251.48, "*2024* aur *2025* AI chatbots ka zamana tha,"], [255.54, "par *2026* aur aane wale saal"], [257.6, "*AI agents* ke hone wale hain."],
  [260.46, "Muse jaise agents humein ek *jhalak* dikha rahe hain"], [263.44, "ki aane wale waqt mein hamara smartphone"], [265.0, "sirf ek screen nahi,"], [266.82, "balki ek sach-much ka *personal assistant* ban jayega."], [270.54, "Aap is naye AI agent ke baare mein kya sochte ho,"],
  [273.44, "aur sabse pehla kaunsa kaam isse karwana chahoge,"], [276.28, "*comment* mein zaroor batana."],
];
const CAP_END = 278.4;
const Captions16: React.FC<{ t: number }> = ({ t }) => {
  const i = CAPS.findIndex((c, j) => t >= c[0] && t < (j + 1 < CAPS.length ? CAPS[j + 1][0] : CAP_END)); if (i < 0) return null;
  const t0 = CAPS[i][0], t1 = i + 1 < CAPS.length ? CAPS[i + 1][0] : CAP_END; const words = parseCap(CAPS[i][1]); const step = Math.min(0.16, ((t1 - t0) * 0.7) / words.length); const k = back(seg(t, t0, t0 + 0.14));
  const stroke = "0 4px 0 #000, 0 0 16px rgba(0,0,0,0.8), 3px 3px 0 #000, -3px -3px 0 #000, 3px -3px 0 #000, -3px 3px 0 #000";
  return <div style={{ position: "absolute", left: 210, width: 1500, top: 955, display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "4px 16px", transform: `translateY(-50%) scale(${0.88 + 0.12 * k})` }}>
    {words.map((o, j) => { const a = seg(t, t0 + j * step, t0 + j * step + 0.1); if (a <= 0) return null; return <span key={j} style={{ fontFamily: "PoppinsB", fontSize: o.key ? 58 : 52, lineHeight: 1.15, color: o.key ? "#111" : "#fff", background: o.key ? "#ffd24a" : "transparent", padding: o.key ? "0 12px" : 0, borderRadius: 10, display: "inline-block", opacity: clamp(a * 2), transform: `scale(${0.6 + 0.4 * back(a)}) rotate(${o.key ? -2 : 0}deg)`, textShadow: o.key ? "none" : stroke, boxShadow: o.key ? "0 8px 24px rgba(0,0,0,0.5)" : undefined }}>{o.w}</span>; })}
  </div>;
};

// ------------------------------------------------------------------ render
const Scene: React.FC<{ t: number; s: ShotDef; cam: Cam; h: Act | null; m: Mu }> = ({ t, s, cam, h, m }) => {
  const stage = s.set === "stage";
  return <>
    <CameraRig cam={cam} />
    <Sky stage={stage} />
    {stage ? <Stage t={t} rays={s.rays ? s.rays(t) : 0} /> : <Room t={t} />}
    {h ? <group position={h.pos} rotation={[0, h.yaw, 0]}><Human look={KABIR} p={h.p} /></group> : null}
    {m ? <group position={m.pos} rotation={[0, m.yaw, 0]} scale={m.s ?? MS}><MuseBot p={m.p} /></group> : null}
    {s.fx ? s.fx(t, h, m) : null}
  </>;
};
void BOX; void ST;

export const MuseYT: React.FC = () => {
  const frame = useCurrentFrame(); const t = frame / FPS; const i = shotAt(t); const s = SH[i];
  const k = seg(t, S[i], Math.min(S[i + 1], 280)); const e = eio(k);
  const h = s.h ? s.h(t) : null; const m = s.m ? s.m(t) : null; const cam = s.cam(e, k, h, m);
  const P = (v: V) => proj(cam, v);
  return <AbsoluteFill style={{ backgroundColor: "#2a1a5a" }}>
    <TransitionLayer shots={SHOTS} t={t} scale={W / 1080} grade={s.grade ?? "contrast(1.08) saturate(1.22) brightness(1.03)"}>
      <ThreeCanvas width={W} height={H} camera={{ fov: 40, position: [0, 1.5, 3] }}><Scene t={t} s={s} cam={cam} h={h} m={m} /></ThreeCanvas>
      {s.ov ? s.ov(t, P, m) : null}
    </TransitionLayer>
    <Vignette />
    <Grain frame={frame} amount={0.02} />
    <div style={{ position: "absolute", right: 40, top: 30, color: "#fff", fontFamily: "PoppinsM", fontSize: 26, opacity: 0.85, textShadow: "0 2px 8px rgba(0,0,0,0.8)" }}>{HANDLE}</div>
    <Captions16 t={t} />
  </AbsoluteFill>;
};
