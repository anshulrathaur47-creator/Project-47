import React from "react";
import { abs, clamp, full, hash, ramp } from "./kit";

/** Neon stage lighting for the v3 hype ad: grid floor, stage beams, glow orbs, neon rings, sparkles, leaks, flares. */
export type Look = { bg0: string; bg1: string; a: string; b: string; c: string };
export const LOOK = {
  night: { bg0: "#040306", bg1: "#200B18", a: "#FF7A4D", b: "#FF4FA0", c: "#8C6BFF" },
  amber: { bg0: "#060302", bg1: "#2E1306", a: "#FFB54A", b: "#FF6B3D", c: "#FF4F8B" },
  violet: { bg0: "#04030C", bg1: "#1C0C3A", a: "#B07BFF", b: "#FF5FA8", c: "#4CC9FF" },
  rose: { bg0: "#070309", bg1: "#2C0A24", a: "#FF5FA8", b: "#FF7A4D", c: "#B07BFF" },
  cyan: { bg0: "#02060A", bg1: "#0A1E2E", a: "#45D8FF", b: "#9A6BFF", c: "#FF5FA8" },
};
export const rgba = (hex: string, a: number) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
};
/** 120 bpm: a kick every 0.5 s. */
export const beat = (t: number) => Math.exp(-(t % 0.5) / 0.11);
export const energy = (t: number) => (t < 8 ? 0.35 : t < 32 ? 1 : t < 40 ? 0.5 : t < 44 ? 0.75 : t < 48 ? 1 : 0.45);
export const pulse = (t: number) => beat(t) * energy(t);
const useSvgId = (p: string) => p + React.useId().replace(/[^a-zA-Z0-9]/g, "");

/* perspective grid floor drawn with real projection, two strokes per line for the neon glow */
export const NeonFloor: React.FC<{ t: number; look: Look; y0?: number; speed?: number; k?: number }> = ({ t, look, y0 = 1300, speed = 1, k = 1 }) => {
  const id = useSvgId("fl");
  const f = 900, h = 260, sp = 180, zFar = 7000;
  const zNear = (f * h) / (1920 - y0 + 80);
  const off = (t * 420 * speed) % sp;
  const pu = pulse(t);
  const lines: React.ReactNode[] = [];
  for (let z = Math.floor(zNear / sp) * sp + sp - off; z < zFar; z += sp) {
    if (z < zNear * 0.7) continue;
    const y = y0 + (f * h) / z;
    const a = Math.pow(clamp(1 - z / zFar), 2) * (0.55 + 0.6 * pu) * k;
    const w = 1.2 + 3 * (zNear / z);
    lines.push(<line key={`h${z.toFixed(1)}`} x1={-20} x2={1100} y1={y} y2={y} stroke={look.a} strokeWidth={w * 5} opacity={a * 0.16} />);
    lines.push(<line key={`H${z.toFixed(1)}`} x1={-20} x2={1100} y1={y} y2={y} stroke={look.a} strokeWidth={w} opacity={a} />);
  }
  for (let j = -16; j <= 16; j++) {
    const x = j * sp * 1.15;
    const xn = 540 + (f * x) / (zNear * 0.7), yn = y0 + (f * h) / (zNear * 0.7);
    const xf = 540 + (f * x) / zFar, yf = y0 + (f * h) / zFar;
    lines.push(<line key={`v${j}`} x1={xf} y1={yf} x2={xn} y2={yn} stroke={`url(#${id}v)`} strokeWidth={10} opacity={0.18 * k} />);
    lines.push(<line key={`V${j}`} x1={xf} y1={yf} x2={xn} y2={yn} stroke={`url(#${id}v)`} strokeWidth={2.4} opacity={(0.75 + 0.35 * pu) * k} />);
  }
  return (
    <>
      <div style={abs({ left: 0, top: y0, width: 1080, height: 1920 - y0 + 40, background: `linear-gradient(180deg, ${rgba(look.b, 0.16)} 0%, ${rgba(look.bg0, 0)} 60%)` })} />
      <svg width={1080} height={1920} style={abs({ left: 0, top: 0 })}>
        <defs>
          <linearGradient id={`${id}v`} gradientUnits="userSpaceOnUse" x1={0} y1={y0} x2={0} y2={1920}>
            <stop offset="0" stopColor={look.c} stopOpacity={0} />
            <stop offset=".25" stopColor={look.c} stopOpacity={0.8} />
            <stop offset="1" stopColor={look.b} stopOpacity={1} />
          </linearGradient>
        </defs>
        {lines}
      </svg>
      <div style={abs({ left: -200, top: y0 - 220, width: 1480, height: 440, background: `radial-gradient(ellipse 50% 50% at 50% 50%, ${rgba(look.a, 0.5 + 0.25 * pu)} 0%, ${rgba(look.b, 0.18)} 40%, ${rgba(look.b, 0)} 72%)`, mixBlendMode: "screen" })} />
      <div style={abs({ left: 0, top: y0 - 2, width: 1080, height: 4, background: `linear-gradient(90deg, ${rgba(look.c, 0)}, ${look.a} 30%, #FFE9DC 50%, ${look.b} 70%, ${rgba(look.c, 0)})`, opacity: 0.9 * k })} />
    </>
  );
};

/* stage light beams from above */
export const Beams: React.FC<{ t: number; look: Look; n?: number; k?: number; top?: number; spread?: number }> = ({ t, look, n = 4, k = 1, top = -140, spread = 13 }) => {
  const pu = pulse(t);
  return (
    <>
      {Array.from({ length: n }).map((_, i) => {
        const col = [look.a, look.b, look.c][i % 3];
        const x = (1080 * (i + 0.5)) / n + 50 * Math.sin(t * 0.35 + i * 2.1);
        const rot = (i - (n - 1) / 2) * spread + 9 * Math.sin(t * 0.55 + i * 1.7);
        const w = 230 + 150 * hash(i + 31);
        return (
          <div key={i} style={abs({ left: x - w / 2, top, width: w, height: 2700, transformOrigin: "50% 0", transform: `rotate(${rot}deg)`, background: `linear-gradient(180deg, ${rgba(col, 0.55)} 0%, ${rgba(col, 0.17)} 38%, ${rgba(col, 0)} 78%)`, WebkitMaskImage: "linear-gradient(90deg, rgba(0,0,0,0) 0%, #000 50%, rgba(0,0,0,0) 100%)", mixBlendMode: "screen", opacity: k * (0.5 + 0.5 * pu) })} />
        );
      })}
    </>
  );
};

/* big soft coloured glows drifting behind everything */
export const Orbs: React.FC<{ t: number; look: Look; k?: number }> = ({ t, look, k = 1 }) => {
  const O: [number, number, number, string][] = [[200, 540, 1100, look.a], [900, 860, 1000, look.b], [520, 1600, 1300, look.c]];
  return (
    <>
      {O.map(([x, y, s, c], i) => (
        <div key={i} style={abs({ left: x - s / 2 + 110 * Math.sin(t * 0.4 + i * 2), top: y - s / 2 + 90 * Math.cos(t * 0.33 + i), width: s, height: s, borderRadius: "50%", background: `radial-gradient(circle, ${rgba(c, 0.42)} 0%, ${rgba(c, 0.12)} 35%, ${rgba(c, 0)} 65%)`, mixBlendMode: "screen", opacity: k })} />
      ))}
    </>
  );
};

/* floating sparkles / dust */
export const Sparkles: React.FC<{ t: number; look: Look; n?: number; k?: number }> = ({ t, look, n = 34, k = 1 }) => (
  <>
    {Array.from({ length: n }).map((_, i) => {
      const col = [look.a, look.b, look.c, "#FFFFFF"][i % 4];
      const v = 30 + 70 * hash(i * 7 + 2);
      const y = ((((hash(i * 7 + 1) * 2100 - t * v) % 2100) + 2100) % 2100) - 90;
      const x = hash(i * 7) * 1080 + 30 * Math.sin(t * 0.8 + i);
      const s = 12 + 30 * hash(i * 7 + 3);
      const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * (1.5 + hash(i) * 2) + i));
      return <div key={i} style={abs({ left: x - s / 2, top: y - s / 2, width: s, height: s, borderRadius: "50%", background: `radial-gradient(circle, #FFFFFF 0%, ${rgba(col, 0.9)} 14%, ${rgba(col, 0)} 58%)`, opacity: tw * k, mixBlendMode: "screen" })} />;
    })}
  </>
);

/* glowing neon tube ring with a travelling colour gradient */
export const NeonRing: React.FC<{ t: number; look: Look; x: number; y: number; r: number; k?: number; draw?: number; w?: number }> = ({ t, look, x, y, r, k = 1, draw = 1, w = 8 }) => {
  const id = useSvgId("nr");
  const pu = pulse(t);
  const flick = draw < 1 ? (hash(Math.floor(t * 30)) > 0.25 ? 1 : 0.35) : 1;
  const P = 2 * r + 4 * w + 140;
  const ring = (sw: number, op: number, stroke = `url(#${id})`) => (
    <circle cx={P / 2} cy={P / 2} r={r} fill="none" stroke={stroke} strokeWidth={sw} opacity={op} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - draw} transform={`rotate(-90 ${P / 2} ${P / 2})`} strokeLinecap="round" />
  );
  return (
    <svg width={P} height={P} style={abs({ left: x - P / 2, top: y - P / 2, opacity: k * flick * (0.8 + 0.25 * pu), overflow: "visible" })}>
      <defs>
        <linearGradient id={id} gradientTransform={`rotate(${(t * 90) % 360}, 0.5, 0.5)`}>
          <stop offset="0" stopColor={look.a} /><stop offset=".5" stopColor={look.b} /><stop offset="1" stopColor={look.c} />
        </linearGradient>
      </defs>
      {ring(w * 8, 0.08)}
      {ring(w * 3.5, 0.2)}
      {ring(w, 1)}
      {ring(w * 0.3, 0.75, "#FFF4EE")}
    </svg>
  );
};

/* diagonal specular light sweep */
export const Sweep: React.FC<{ t: number; at: number; dur?: number; k?: number; angle?: number; w?: number }> = ({ t, at, dur = 0.6, k = 0.6, angle = 22, w = 360 }) => {
  const p = ramp(t, at, at + dur);
  if (p <= 0 || p >= 1) return null;
  return <div style={abs({ left: -700 + p * 2500 - w / 2, top: -500, width: w, height: 2900, transform: `rotate(${angle}deg)`, background: "linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,.55), rgba(255,255,255,0))", mixBlendMode: "overlay", opacity: k })} />;
};

export const Vignette: React.FC<{ k?: number }> = ({ k = 0.7 }) => <div style={{ ...full, background: `radial-gradient(ellipse 75% 62% at 50% 48%, rgba(0,0,0,0) 55%, rgba(0,0,0,${k}) 100%)`, pointerEvents: "none" }} />;

/** Full neon stage. `floor` = horizon y (or false), `ring` = [x, y, r]. */
export const Stage: React.FC<{ t: number; look: Look; floor?: number | false; beams?: number; ring?: [number, number, number]; ringK?: number; k?: number; parts?: number; speed?: number }> = ({ t, look, floor = 1300, beams = 4, ring, ringK = 1, k = 1, parts = 34, speed = 1 }) => (
  <div style={{ ...full, background: `radial-gradient(ellipse 120% 70% at 50% 36%, ${look.bg1} 0%, ${look.bg0} 72%)` }}>
    <Orbs t={t} look={look} k={k} />
    {beams > 0 && <Beams t={t} look={look} n={beams} k={k} />}
    {floor !== false && <NeonFloor t={t} look={look} y0={floor} k={k} speed={speed} />}
    {ring && <NeonRing t={t} look={look} x={ring[0]} y={ring[1]} r={ring[2]} k={ringK} />}
    {parts > 0 && <Sparkles t={t} look={look} n={parts} k={k} />}
    <Vignette k={0.55} />
  </div>
);

/** warm light leak washing across the frame around a cut */
export const Leak: React.FC<{ t: number; at: number; dir?: number; col?: [string, string]; dur?: number }> = ({ t, at, dir = 1, col = ["#FFB36B", "#FF4F8B"], dur = 0.8 }) => {
  const p = ramp(t, at - dur * 0.45, at + dur * 0.55);
  if (p <= 0 || p >= 1) return null;
  const o = Math.sin(Math.PI * p);
  const x = dir > 0 ? -500 + p * 2100 : 1580 - p * 2100;
  return (
    <>
      <div style={abs({ left: x - 700, top: 200, width: 1400, height: 1500, borderRadius: "50%", background: `radial-gradient(ellipse 50% 50% at 50% 50%, ${rgba(col[0], 0.85)} 0%, ${rgba(col[1], 0.4)} 38%, ${rgba(col[1], 0)} 70%)`, mixBlendMode: "screen", opacity: o })} />
      <div style={abs({ left: x - 300 + 250 * dir, top: -300, width: 600, height: 2600, transform: `rotate(${12 * dir}deg)`, background: `linear-gradient(90deg, rgba(255,255,255,0), ${rgba(col[0], 0.5)}, rgba(255,255,255,0))`, mixBlendMode: "screen", opacity: o * 0.8 })} />
    </>
  );
};

/** anamorphic lens flare streak */
export const Flare: React.FC<{ t: number; at: number; y?: number; dur?: number; col?: string }> = ({ t, at, y = 900, dur = 0.5, col = "#7FD4FF" }) => {
  const p = ramp(t, at - 0.06, at + dur);
  if (p <= 0 || p >= 1) return null;
  const o = p < 0.12 ? p / 0.12 : 1 - (p - 0.12) / 0.88;
  return (
    <>
      <div style={abs({ left: -200, top: y - 70, width: 1480, height: 140, background: `radial-gradient(ellipse 50% 50% at 50% 50%, ${rgba(col, 0.45)} 0%, ${rgba(col, 0)} 70%)`, mixBlendMode: "screen", opacity: o })} />
      <div style={abs({ left: -100, top: y - 4, width: 1280, height: 8, borderRadius: 4, background: `linear-gradient(90deg, ${rgba(col, 0)}, ${col} 25%, #FFFFFF 50%, ${col} 75%, ${rgba(col, 0)})`, mixBlendMode: "screen", opacity: o })} />
      <div style={abs({ left: 540 - 160, top: y - 160, width: 320, height: 320, borderRadius: "50%", background: "radial-gradient(circle, rgba(255,255,255,.95) 0%, rgba(255,214,180,.35) 25%, rgba(255,214,180,0) 62%)", mixBlendMode: "screen", opacity: o })} />
    </>
  );
};
