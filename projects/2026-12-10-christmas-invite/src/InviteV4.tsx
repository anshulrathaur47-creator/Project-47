import React from "react";
import { AbsoluteFill, Audio, Img, Sequence, staticFile, useCurrentFrame } from "remotion";
import { Fonts, GOLD, GOLD2, GodRays, SCRIPT, SERIF, Snow, Sparkles, back, clamp, eOut, eio, k01, rnd } from "./Invite";

// v4: "Santa & the magic envelope" short from the user's script, in the warm cinematic look of v1.
// v2 of this short: realistic Figma-AI stills (assets/images/ai/2026-12-10-santa) animated as 2.5D layers, code-made 3D globe on top.
// Music = only the user's Jingle Bells track (0 -> 13.12 s, then again from 4.39 s to its end; see v4/make_music.py).
export const FPS4 = 30;
export const END4 = 30.68;
const eIn = (x: number) => clamp(x) ** 3;
const T = { FEET: 2.2, ENV: 4.38, HANDS: 5.6, OPEN: 6.7, GLOBE: 8.64, CLOSE: 11.6, LOOK: 14.9, DATE: 17.37, END: 26.51 };
const TRACK_BEATS = [0.58, 1.11, 1.65, 2.21, 2.76, 3.3, 3.83, 4.39, 4.92, 5.48, 6.04, 6.57, 7.11, 7.66, 8.2, 8.75, 9.29, 9.85, 10.38, 10.94, 11.47, 12.03, 12.56, 13.12, 13.65, 14.21, 14.74, 15.3, 15.84, 16.39, 16.95, 17.48];
const BEATS = [...TRACK_BEATS.filter((b) => b < 13.12), ...TRACK_BEATS.filter((b) => b >= 4.39).map((b) => b - 4.39 + 13.12)];
const LIGHTS = ["#ff4d4d", "#ffd35a", "#5dff9e", "#5ab8ff", "#ff7ad9"];

// ------------------------------------------------------------------ props
const XTree: React.FC<{ h: number; t: number; lit?: number }> = ({ h, t, lit = 1 }) => (
  <svg width={h * 0.7} height={h} viewBox="-70 0 140 200" style={{ overflow: "visible" }}>
    <rect x={-8} y={172} width={16} height={26} fill="#5b3a22" />
    {[[0, 70, 60], [40, 58, 105], [80, 46, 150], [112, 32, 180]].reverse().map(([y0, w, y1], i) => (
      <path key={i} d={`M 0 ${y0} L ${w} ${y1} Q 0 ${y1 + 12} ${-w} ${y1} Z`} fill={i % 2 ? "#13703f" : "#1a8a4c"} stroke="#e9f0ff" strokeWidth={3} />
    ))}
    {Array.from({ length: 22 }, (_, i) => {
      const yy = 30 + rnd(i * 3) * 145, ww = (yy / 180) * 60, x = (rnd(i * 5) - 0.5) * 2 * ww * 0.8, c = LIGHTS[i % 5];
      return <circle key={i} cx={x} cy={yy} r={4} fill={c} opacity={lit * (0.4 + 0.6 * Math.max(0, Math.sin(t * 5 + i)))} style={{ filter: `drop-shadow(0 0 5px ${c})` }} />;
    })}
    <polygon points={`0,-14 4,-4 15,-4 6,3 9,14 0,7 -9,14 -6,3 -15,-4 -4,-4`} fill="#ffd35a" style={{ filter: "drop-shadow(0 0 8px #ffd35a)" }} />
  </svg>
);
// ------------------------------------------------------------------ 3D globe (orthographic projection of sprites on a sphere)
type Feat = { lat: number; lon: number; kind: "tree" | "house" | "bulb" | "lamp"; s: number; c: string; seed: number };
const FEATS: Feat[] = (() => {
  const f: Feat[] = [];
  for (let i = 0; i < 80; i++) f.push({ lat: -55 + rnd(i * 3.1) * 125, lon: rnd(i * 7.3) * 360, kind: "tree", s: 0.08 + rnd(i * 2.2) * 0.05, c: "", seed: i });
  for (let i = 0; i < 28; i++) f.push({ lat: -40 + rnd(i * 5.7 + 9) * 95, lon: rnd(i * 4.9 + 9) * 360, kind: "house", s: 0.1, c: ["#b8432f", "#2f7f86", "#d39b2a", "#7a3f8a", "#3f6fb0"][i % 5], seed: i });
  for (let i = 0; i < 60; i++) f.push({ lat: 2 * Math.sin(i * 0.9), lon: i * 6, kind: "bulb", s: 0.025, c: LIGHTS[i % 5], seed: i });
  for (let i = 0; i < 48; i++) f.push({ lat: 40 + 2 * Math.sin(i), lon: i * 7.5 + 3, kind: "bulb", s: 0.022, c: LIGHTS[(i + 2) % 5], seed: i + 60 });
  for (let i = 0; i < 24; i++) f.push({ lat: -60 + rnd(i * 8.8) * 120, lon: rnd(i * 6.6) * 360, kind: "lamp", s: 0.03, c: "#ffd38a", seed: i });
  return f;
})();
const MiniTree: React.FC<{ s: number; lit: number; t: number; seed: number }> = ({ s, lit, t, seed }) => (
  <svg width={s * 0.7} height={s} viewBox="-35 0 70 100" style={{ display: "block", overflow: "visible" }}>
    <rect x={-4} y={86} width={8} height={14} fill="#5b3a22" />
    <path d="M 0 0 L 30 50 L 18 50 L 34 88 L -34 88 L -18 50 L -30 50 Z" fill={seed % 2 ? "#178a4a" : "#1d7a44"} stroke="#f2f6ff" strokeWidth={4} strokeLinejoin="round" />
    {lit > 0 ? [0, 1, 2].map((k) => <circle key={k} cx={(k - 1) * 12} cy={40 + k * 15} r={5} fill={LIGHTS[(k + seed) % 5]} opacity={lit * (0.5 + 0.5 * Math.sin(t * 6 + k + seed))} />) : null}
  </svg>
);
const MiniHouse: React.FC<{ s: number; c: string; lit: number }> = ({ s, c, lit }) => (
  <svg width={s} height={s} viewBox="0 0 100 100" style={{ display: "block", overflow: "visible" }}>
    <rect x={14} y={44} width={72} height={56} fill={c} />
    <polygon points="4,48 50,6 96,48" fill="#f4f6ff" />
    <rect x={26} y={58} width={18} height={18} fill={lit > 0.5 ? "#ffd27a" : "#2c2a5a"} style={{ filter: lit > 0.5 ? "drop-shadow(0 0 6px #ffb040)" : undefined }} />
    <rect x={56} y={58} width={18} height={18} fill={lit > 0.5 ? "#ffd27a" : "#2c2a5a"} style={{ filter: lit > 0.5 ? "drop-shadow(0 0 6px #ffb040)" : undefined }} />
  </svg>
);
const Globe: React.FC<{ t: number; cx: number; cy: number; R: number; rot: number; tilt?: number; lit: number; glow?: number; sleigh?: boolean }> = ({ t, cx, cy, R, rot, tilt = 0.32, lit, glow = 0.6, sleigh }) => {
  const ct = Math.cos(tilt), st = Math.sin(tilt);
  const proj = (latD: number, lonD: number) => {
    const la = (latD * Math.PI) / 180, lo = (lonD * Math.PI) / 180 + rot;
    const x = Math.cos(la) * Math.sin(lo), y = Math.sin(la), z = Math.cos(la) * Math.cos(lo);
    return { x, y: y * ct - z * st, z: y * st + z * ct };
  };
  const items = FEATS.map((f) => ({ f, p: proj(f.lat, f.lon) })).filter((o) => o.p.z > 0.02).sort((a, b) => a.p.z - b.p.z);
  const flakes = Array.from({ length: 46 }, (_, i) => {
    const r = R * (1.12 + rnd(i * 3) * 0.5), a = t * (0.5 + rnd(i) * 0.6) + i * 2.4, yy = (rnd(i * 5) - 0.5) * 1.9 * R + Math.sin(t + i) * 20;
    return { x: Math.cos(a) * r, y: yy, z: Math.sin(a), s: 4 + rnd(i * 7) * 7 };
  });
  const sa = t * 0.9, sx = Math.cos(sa) * R * 1.32, sz = Math.sin(sa), sy = -R * 0.55 + Math.sin(sa) * R * 0.25;
  const sleighEl = sleigh ? (
    <div style={{ position: "absolute", left: cx + sx - 70, top: cy + sy - 30, transform: `scale(${0.7 + 0.3 * (sz + 1) / 2}) scaleX(${-Math.sign(Math.sin(sa)) || 1})`, opacity: 0.95 }}>
      <svg width={140} height={60} viewBox="0 0 140 60" style={{ filter: "drop-shadow(0 0 8px #ffd35a)" }}>
        <path d="M 6 44 Q 20 52 70 48 Q 82 47 86 38" stroke="#ffe7a8" strokeWidth={4} fill="none" />
        <path d="M 18 42 L 22 24 Q 40 18 60 22 L 74 20 L 72 42 Z" fill="#e8213a" stroke="#ffd35a" strokeWidth={2} />
        {[0, 1].map((k) => <path key={k} d={`M ${92 + k * 22} 34 l 12 0 l 4 -10 l 3 0 l -2 10 l 2 10 m -15 -10 l -3 10`} stroke="#ffd35a" strokeWidth={3} fill="none" strokeLinecap="round" />)}
        <path d="M 74 30 L 100 30" stroke="#ffd35a" strokeWidth={1.5} />
      </svg>
    </div>
  ) : null;
  return (
    <>
      <div style={{ position: "absolute", left: cx - R * 1.8, top: cy - R * 1.8, width: R * 3.6, height: R * 3.6, borderRadius: "50%", background: `radial-gradient(circle, rgba(255,226,150,${0.55 * glow}) 0%, rgba(255,190,90,${0.22 * glow}) 35%, transparent 62%)`, mixBlendMode: "screen" }} />
      {flakes.filter((f) => f.z < 0).map((f, i) => <div key={`b${i}`} style={{ position: "absolute", left: cx + f.x, top: cy + f.y, width: f.s * 0.8, height: f.s * 0.8, borderRadius: 9, background: "#fff", opacity: 0.5 }} />)}
      {sleigh && sz < 0 ? sleighEl : null}
      <div style={{ position: "absolute", left: cx - R, top: cy - R, width: R * 2, height: R * 2, borderRadius: "50%", overflow: "hidden",
        background: "radial-gradient(circle at 38% 30%, #ffffff 0%, #d8e8ff 22%, #7fa6f2 52%, #3553c8 80%, #1d2580 100%)", boxShadow: `0 0 ${60 * glow}px rgba(255,220,150,${0.7 * glow})` }}>
        <div style={{ position: "absolute", inset: 0, background: `radial-gradient(circle at 42% 38%, rgba(40,90,220,${0.22 * lit}), rgba(20,30,140,${0.45 * lit}) 70%, rgba(10,10,70,${0.6 * lit}) 100%)` }} />
        {items.map(({ f, p }, i) => {
          const X = R + p.x * R, Y = R - p.y * R, ang = (Math.atan2(p.x, p.y) * 180) / Math.PI, hs = 0.5 + 0.5 * Math.sqrt(Math.max(0, 1 - p.z * p.z)), sc = 0.85 + 0.15 * p.z;
          const op = clamp((p.z - 0.02) * 6);
          if (f.kind === "bulb" || f.kind === "lamp") {
            const sz2 = f.s * R * 2 * sc, on = lit * (f.kind === "lamp" ? 1 : 0.5 + 0.5 * Math.max(0, Math.sin(t * 5 + f.seed)));
            return <div key={i} style={{ position: "absolute", left: X - sz2 / 2, top: Y - sz2 / 2, width: sz2, height: sz2, borderRadius: "50%", background: on > 0.05 ? f.c : "#8890c0", opacity: op * (0.35 + 0.65 * on), boxShadow: on > 0.05 ? `0 0 ${sz2 * 1.6}px ${f.c}` : undefined }} />;
          }
          const s = f.s * R * 2 * sc;
          return (
            <div key={i} style={{ position: "absolute", left: X - s / 2, top: Y - s, width: s, height: s, transformOrigin: "50% 100%", transform: `rotate(${ang}deg) scaleY(${hs})`, opacity: op }}>
              {f.kind === "tree" ? <MiniTree s={s} lit={lit} t={t} seed={f.seed} /> : <MiniHouse s={s} c={f.c} lit={lit} />}
            </div>
          );
        })}
        <div style={{ position: "absolute", inset: 0, borderRadius: "50%", background: "radial-gradient(circle at 50% 50%, transparent 58%, rgba(30,30,100,0.35) 85%, rgba(20,20,80,0.6) 100%)" }} />
        <div style={{ position: "absolute", left: R * 0.28, top: R * 0.16, width: R * 0.75, height: R * 0.42, borderRadius: "50%", background: "radial-gradient(ellipse, rgba(255,255,255,0.75), transparent 70%)", transform: "rotate(-28deg)" }} />
      </div>
      <div style={{ position: "absolute", left: cx - R - 3, top: cy - R - 3, width: R * 2 + 6, height: R * 2 + 6, borderRadius: "50%", border: `3px solid rgba(255,236,190,${0.4 + 0.4 * glow})`, boxShadow: `0 0 ${30 + 30 * glow}px rgba(255,214,120,${0.6 * glow}), inset 0 0 ${R * 0.2}px rgba(255,240,200,0.5)` }} />
      {(() => { const p = proj(90, 0); return p.z > -0.2 ? <div style={{ position: "absolute", left: cx + p.x * R - R * 0.14, top: cy - p.y * R - R * 0.38, transformOrigin: "50% 100%", transform: `rotate(${(Math.atan2(p.x, p.y) * 180) / Math.PI}deg)` }}><XTree h={R * 0.4} t={t} lit={lit} /></div> : null; })()}
      {flakes.filter((f) => f.z >= 0).map((f, i) => <div key={`f${i}`} style={{ position: "absolute", left: cx + f.x, top: cy + f.y, width: f.s * 1.3, height: f.s * 1.3, borderRadius: 9, background: "#fff", opacity: 0.85, boxShadow: "0 0 6px rgba(255,255,255,0.8)" }} />)}
      {sleigh && sz >= 0 ? sleighEl : null}
    </>
  );
};
// ------------------------------------------------------------------ realistic photo layers (Figma AI stills, see v4/prep_ai.py)
const ai = (f: string) => staticFile(`v4/ai/${f}`);
const Full: React.FC<{ src: string; style?: React.CSSProperties }> = ({ src, style }) => <Img src={ai(src)} style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 1920, ...style }} />;
const Glow: React.FC<{ x: number; y: number; r: number; k: number; t: number }> = ({ x, y, r, k, t }) => (
  <div style={{ position: "absolute", left: x - r, top: y - r, width: r * 2, height: r * 2, borderRadius: "50%", background: "radial-gradient(circle, rgba(255,246,210,0.95) 0%, rgba(255,214,120,0.55) 25%, rgba(255,170,60,0.18) 50%, transparent 70%)", opacity: k * (0.85 + 0.15 * Math.sin(t * 6)), mixBlendMode: "screen", pointerEvents: "none" }} />
);
const Puffs: React.FC<{ t: number; at: number; x: number; y: number; n?: number; seed?: number }> = ({ t, at, x, y, n = 18, seed = 0 }) => {
  const k = k01(t, at, 0.7);
  if (k <= 0 || k >= 1) return null;
  return <>{Array.from({ length: n }, (_, i) => { const a = Math.PI + rnd(i + seed) * Math.PI, v = 80 + rnd(i * 3 + seed) * 160; return <div key={i} style={{ position: "absolute", left: x + Math.cos(a) * v * eOut(k), top: y + Math.sin(a) * v * 0.7 * eOut(k) + 160 * k * k, width: 6 + rnd(i * 5) * 10, height: 6 + rnd(i * 5) * 10, borderRadius: 9, background: "#fff", opacity: (1 - k) * 0.9, filter: "blur(0.6px)" }} />; })}</>;
};
// walk: Santa cut-out walks slowly over the village plate while the camera tracks with him
const SceneWalk: React.FC<{ t: number }> = ({ t }) => {
  const u = eio(t / T.FEET), z = 1.14 + 0.05 * u, pan = -20 - 70 * u, step = t * Math.PI * 1.65;
  const dx = 46 * u, bob = -Math.abs(Math.sin(step)) * 8, sway = Math.sin(step) * 0.9;
  return (
    <AbsoluteFill style={{ transform: `scale(${z}) translateX(${pan}px)`, transformOrigin: "50% 70%" }}>
      <Full src="walk_plate.jpg" />
      <Full src="walk_santa.png" style={{ transform: `translate(${dx}px, ${bob}px) rotate(${sway}deg)`, transformOrigin: "490px 1620px" }} />
      <Snow t={t} n={60} seed={2} />
      <Snow t={t} n={8} seed={9} big />
    </AbsoluteFill>
  );
};
// feet: handheld low tracking shot on the boots, a bob on every step, snow kicked up
const SceneFeet: React.FC<{ t: number }> = ({ t }) => {
  const lt = t - T.FEET, u = lt / (T.ENV - T.FEET), ph = (lt / 0.62) % 1, bob = -Math.sin(ph * Math.PI) * 10;
  return (
    <AbsoluteFill style={{ transform: `scale(${1.1 + 0.1 * u}) translate(${-25 * u + 10}px, ${bob}px) rotate(${Math.sin(lt * 5) * 0.5}deg)`, transformOrigin: "40% 60%" }}>
      <Full src="03-boots.jpg" />
      {[0, 0.62, 1.24, 1.86].map((a, i) => <Puffs key={i} t={lt} at={a + 0.1} x={i % 2 ? 720 : 380} y={i % 2 ? 1140 : 1260} seed={i * 7} />)}
      <Snow t={t} n={50} seed={4} />
      <Snow t={t} n={8} seed={14} big />
    </AbsoluteFill>
  );
};
// envelope on the snow: rack focus + push in; then the envelope is lifted up out of the snow and the camera tilts up with it
const ENV_C = { x: 585, y: 1376 };
const SceneEnvelope: React.FC<{ t: number }> = ({ t }) => {
  const lt = t - T.ENV, focus = 9 * (1 - eio(k01(lt, 0.1, 0.8))), z = 1.04 + 0.16 * eio(k01(lt, 0, 1.9));
  const lift = eio(k01(t, 6.0, 0.7)), tilt = eIn(k01(t, 6.35, 0.35));
  return (
    <AbsoluteFill style={{ transform: `scale(${z}) translateY(${700 * tilt}px)`, transformOrigin: `${ENV_C.x}px ${ENV_C.y}px`, filter: tilt > 0.05 ? `blur(${14 * tilt}px)` : undefined }}>
      <Full src={lift > 0 ? "env_plate.jpg" : "02-envelope-snow.jpg"} style={{ filter: focus > 0.3 ? `blur(${focus}px)` : undefined }} />
      <GodRays t={t} x={ENV_C.x} y={ENV_C.y} k={0.35 + 0.2 * Math.sin(t * 3)} size={1500} />
      {lift > 0 ? (
        <>
          <Full src="env_letter.png" style={{ transform: `translateY(${-560 * lift}px) scale(${1 + 0.35 * lift}) rotate(${-8 * lift}deg)`, transformOrigin: `${ENV_C.x}px ${ENV_C.y}px` }} />
          {Array.from({ length: 26 }, (_, i) => { const k = k01(t, 6.05 + rnd(i) * 0.25, 0.7); return k > 0 && k < 1 ? <div key={i} style={{ position: "absolute", left: 260 + rnd(i * 4) * 640, top: ENV_C.y - 560 * lift + 60 + 500 * k * k, width: 8 + rnd(i) * 8, height: 8 + rnd(i) * 8, borderRadius: 8, background: "#fff", opacity: 1 - k }} /> : null; })}
        </>
      ) : null}
      <Glow x={ENV_C.x} y={ENV_C.y - 560 * lift} r={330} k={0.55} t={t} />
      <Sparkles t={t} n={26} seed={31} area={[200, 1150, 700, 420]} />
      <Snow t={t} n={50} seed={6} />
    </AbsoluteFill>
  );
};
// hands open the envelope: light bursts out, an orb of light rises and the camera tilts up after it
const MOUTH = { x: 560, y: 1000 };
const SceneOpen: React.FC<{ t: number }> = ({ t }) => {
  const lt = t - T.OPEN, inK = eOut(k01(lt, 0, 0.35)), burst = eOut(k01(lt, 0.35, 0.7));
  const orb = eOut(k01(lt, 0.9, 0.5)), rise = eIn(k01(lt, 1.2, 0.74)), tilt = 330 * rise;
  return (
    <AbsoluteFill style={{ transform: `scale(${1.18 - 0.1 * eOut(k01(lt, 0, 1.9)) + 0.5 * rise})`, transformOrigin: `${MOUTH.x}px ${MOUTH.y}px` }}>
      <AbsoluteFill style={{ transform: `translateY(${-700 * (1 - inK) + tilt}px)`, filter: inK < 0.95 ? `blur(${14 * (1 - inK)}px)` : undefined }}>
        <Full src="04-hands-open.jpg" style={{ filter: `brightness(${0.8 + 0.3 * burst})` }} />
        <GodRays t={t} x={MOUTH.x} y={MOUTH.y} k={burst} size={2600} />
        <Glow x={MOUTH.x} y={MOUTH.y} r={260 + 160 * burst} k={0.4 + 0.6 * burst} t={t} />
        <Snow t={t} n={40} seed={21} up={burst * 1.2} />
        <Sparkles t={t} n={30 + Math.round(30 * burst)} seed={22} area={[250, 400, 600, 650]} />
      </AbsoluteFill>
      {orb > 0 ? (
        <div style={{ position: "absolute", left: MOUTH.x - 90 * (1 + rise * 2), top: MOUTH.y - 260 * orb - 260 * rise - 90 * (1 + rise * 2) + tilt * 0.25, width: 180 * (1 + rise * 2), height: 180 * (1 + rise * 2), borderRadius: "50%",
          background: "radial-gradient(circle, #fffef4 0%, #ffe9a0 30%, rgba(255,200,90,0.5) 55%, transparent 72%)", boxShadow: `0 0 ${120 * orb}px ${50 * orb}px rgba(255,220,130,0.7)`, opacity: orb, mixBlendMode: "screen" }} />
      ) : null}
    </AbsoluteFill>
  );
};
// globe forms in the light above Santa's raised hands
const GL = { x: 716, y: 760, R: 185 };
const SceneGlobeForm: React.FC<{ t: number }> = ({ t }) => {
  const lt = t - T.GLOBE, form = back(k01(lt, 0.05, 0.7), 1.3), lit = eOut(k01(t, 9.83, 0.4)), zoom = eIn(k01(t, T.CLOSE - 0.28, 0.28));
  return (
    <AbsoluteFill style={{ transform: `scale(${(1.1 - 0.06 * eOut(k01(lt, 0, 2.9))) * (1 + 1.4 * zoom)})`, transformOrigin: `${GL.x}px ${GL.y}px`, filter: zoom > 0.05 ? `blur(${10 * zoom}px)` : undefined }}>
      <Full src="05-globe-hands.jpg" />
      <Glow x={GL.x} y={GL.y} r={GL.R * 2} k={0.6} t={t} />
      <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 1920, transform: `scale(${Math.max(0.01, form)})`, transformOrigin: `${GL.x}px ${GL.y}px` }}>
        <Globe t={t} cx={GL.x} cy={GL.y + Math.sin(t * 1.5) * 8} R={GL.R} rot={t * 0.55} lit={lit} glow={0.7 + 0.3 * lit} />
      </div>
      <Snow t={t} n={40} seed={41} />
    </AbsoluteFill>
  );
};
const SceneGlobeClose: React.FC<{ t: number }> = ({ t }) => {
  const lt = t - T.CLOSE, settle = eOut(k01(lt, 0, 0.7)), whip = eIn(k01(t, T.LOOK - 0.25, 0.25));
  const beat = BEATS.reduce((a, b) => (t >= b ? b : a), -9), pulse = Math.exp(-(t - beat) * 6);
  return (
    <AbsoluteFill style={{ transform: `scale(${1.5 - 0.5 * settle}) translateX(${-1200 * whip}px)`, filter: settle < 0.95 ? `blur(${8 * (1 - settle)}px)` : whip > 0.05 ? `blur(${16 * whip}px)` : undefined }}>
      <Full src="05-globe-hands.jpg" style={{ transform: "scale(1.6)", transformOrigin: `${GL.x}px ${GL.y}px`, filter: "blur(22px) brightness(0.75) saturate(1.3)" }} />
      <Globe t={t} cx={540} cy={880} R={400} rot={t * 0.45} lit={1} glow={0.75 + 0.25 * pulse} sleigh />
      <Sparkles t={t} n={30} seed={51} area={[60, 360, 960, 1100]} />
      <Snow t={t} n={40} seed={52} />
    </AbsoluteFill>
  );
};
// close on Santa's face looking up at the globe (same photo, tighter, dutch tilt)
const FACE = { x: 412, y: 825 };
const SceneLookUp: React.FC<{ t: number }> = ({ t }) => {
  const lt = t - T.LOOK, inK = eOut(k01(lt, 0, 0.35)), u = lt / (T.DATE - T.LOOK);
  return (
    <AbsoluteFill style={{ transform: `translateX(${900 * (1 - inK)}px)`, filter: inK < 0.95 ? `blur(${14 * (1 - inK)}px)` : undefined }}>
      <AbsoluteFill style={{ transform: `translate(${-40}px, ${300}px) scale(${1.55 + 0.08 * u}) rotate(${-4 + 2 * u}deg)`, transformOrigin: `${FACE.x}px ${FACE.y}px` }}>
        <Full src="05-globe-hands.jpg" />
        <Glow x={GL.x} y={GL.y} r={GL.R * 2} k={0.7} t={t} />
        <Globe t={t} cx={GL.x} cy={GL.y + Math.sin(t * 1.5) * 8} R={GL.R} rot={t * 0.5} lit={1} glow={0.95} />
      </AbsoluteFill>
      <Snow t={t} n={50} seed={19} />
    </AbsoluteFill>
  );
};

const Letter: React.FC<{ ch: string; t: number; at: number; style?: React.CSSProperties; children?: React.ReactNode }> = ({ ch, t, at, style, children }) => {
  const k = k01(t, at, 0.5), e = eOut(k);
  return <span style={{ display: "inline-block", whiteSpace: "pre", opacity: clamp(k * 3), transform: `translateY(${30 * (1 - e)}px) scale(${1.4 - 0.4 * e})`, filter: k < 1 ? `blur(${8 * (1 - e)}px)` : undefined, ...style }}>{children ?? ch}</span>;
};
export const goldFill = (t: number): React.CSSProperties => ({
  background: `linear-gradient(100deg, #b07d1c 0%, ${GOLD2} 20%, ${GOLD} 38%, #fffbe6 48%, ${GOLD} 58%, ${GOLD2} 78%, #8a5d10 100%)`, backgroundSize: "300% 100%",
  backgroundPosition: `${100 - ((t * 45) % 200)}% 0`, WebkitBackgroundClip: "text", color: "transparent",
});
// ---- premium type: 3D extruded gold, glint sweep, rim light, twinkle stars, red ribbon ----
const EXTR = ["#4a2a04", "#5c3606", "#6e4209", "#7f4f0c", "#8f5c10", "#9e6914", "#ad7618", "#ba831d"];
export const Gold3D: React.FC<{ text: string; t: number; size: number; font: string; weight?: number; ls?: number; depth?: number; glow?: number; glint?: number }> = ({ text, t, size, font, weight = 400, ls = 0, depth, glow = 0.8, glint = 0 }) => {
  const d = depth ?? Math.max(3, Math.round(size * 0.055));
  const base: React.CSSProperties = { fontFamily: font, fontSize: size, fontWeight: weight, letterSpacing: ls, lineHeight: 1.05, whiteSpace: "pre" };
  const lay = (st: React.CSSProperties, key: string | number) => <span key={key} aria-hidden style={{ ...base, position: "absolute", left: 0, top: 0, ...st }}>{text}</span>;
  const gx = ((t * 0.55 + glint) % 1.6) / 1.6;
  return (
    <span style={{ position: "relative", display: "inline-block" }}>
      {lay({ color: "rgba(20,0,10,0.6)", transform: `translate(${d * 0.5}px, ${d * 1.9}px)`, filter: `blur(${d * 0.8}px)` }, "sh")}
      {Array.from({ length: d }).map((_, i) => lay({ color: EXTR[Math.floor((i / d) * EXTR.length)], transform: `translate(${(d - i) * 0.25}px, ${d - i}px)` }, i))}
      <span style={{ ...base, position: "relative", ...goldFill(t), filter: `drop-shadow(0 0 ${size * 0.08}px rgba(255,214,120,${glow}))` }}>{text}</span>
      {lay({ color: "transparent", WebkitTextStroke: `${Math.max(1.2, size * 0.009)}px rgba(255,248,215,0.95)`, transform: "translate(0,-1.5px)", clipPath: "inset(0 0 55% 0)" }, "rim")}
      {lay({ background: `linear-gradient(105deg, transparent ${gx * 140 - 30}%, rgba(255,255,255,0.95) ${gx * 140 - 22}%, transparent ${gx * 140 - 14}%)`, WebkitBackgroundClip: "text", color: "transparent" }, "gl")}
    </span>
  );
};
export const Star4: React.FC<{ x: number; y: number; s: number; t: number; ph: number; c?: string }> = ({ x, y, s, t, ph, c = "#fff6d6" }) => {
  const tw = 0.5 + 0.5 * Math.sin(t * 5 + ph), sz = s * (0.35 + 0.65 * tw);
  return (
    <svg width={sz * 2} height={sz * 2} viewBox="-10 -10 20 20" style={{ position: "absolute", left: x - sz, top: y - sz, transform: `rotate(${t * 40 + ph * 30}deg)`, filter: `drop-shadow(0 0 ${sz * 0.4}px rgba(255,220,140,0.95))`, opacity: 0.3 + 0.7 * tw }}>
      <path d="M0,-10 C1,-2 2,-1 10,0 C2,1 1,2 0,10 C-1,2 -2,1 -10,0 C-2,-1 -1,-2 0,-10Z" fill={c} />
    </svg>
  );
};
export const Ribbon: React.FC<{ t: number; at: number; text: string; size?: number; W?: number; ls?: number }> = ({ t, at, text, size = 88, W = 700, ls = 14 }) => {
  const k = k01(t, at, 0.55), open = back(k, 1.6), tails = eOut(k01(t, at + 0.3, 0.45));
  const H = Math.round(size * 1.5);
  const tail = (side: 1 | -1): React.CSSProperties => ({
    position: "absolute", top: 34, width: 170, height: H - 8, [side < 0 ? "left" : "right"]: -110 + 60 * (1 - tails),
    background: "linear-gradient(180deg, #a10c1d, #6d0712 60%, #4a040b)", opacity: tails,
    clipPath: side < 0 ? "polygon(0 0,100% 0,100% 100%,0 100%,26% 50%)" : "polygon(0 0,100% 0,74% 50%,100% 100%,0 100%)",
    boxShadow: "inset 0 5px 0 #d9a440, inset 0 -5px 0 #d9a440",
  });
  return (
    <div style={{ position: "relative", width: W, height: H + 40 }}>
      <div style={tail(-1)} />
      <div style={tail(1)} />
      <div style={{ position: "absolute", left: 18, top: 28, width: 60, height: 40, background: "#3d0309", clipPath: "polygon(100% 0,100% 100%,0 0)", opacity: tails }} />
      <div style={{ position: "absolute", right: 18, top: 28, width: 60, height: 40, background: "#3d0309", clipPath: "polygon(0 0,100% 0,0 100%)", opacity: tails }} />
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, transform: `scaleX(${open})`, borderRadius: 6,
        background: "linear-gradient(180deg, #ef3a50 0%, #c8142b 22%, #9e0c1e 62%, #6e0712 100%)",
        boxShadow: "inset 0 7px 0 #f1c65e, inset 0 -7px 0 #b07d1c, inset 0 12px 0 #8a5d10, inset 0 -12px 0 #5c0510, 0 18px 30px rgba(30,0,10,0.55)",
        display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
        <div style={{ position: "absolute", inset: 0, background: `linear-gradient(100deg, transparent ${(t * 60) % 260 - 80}%, rgba(255,255,255,0.28) ${(t * 60) % 260 - 65}%, transparent ${(t * 60) % 260 - 50}%)` }} />
        <div style={{ opacity: clamp((k - 0.4) * 3), transform: `scale(${0.85 + 0.15 * eOut(clamp((k - 0.3) * 1.6))})` }}>
          <Gold3D text={text} t={t + 0.7} size={size} font={SERIF} weight={900} ls={ls} depth={Math.max(4, Math.round(size / 20))} glow={0.5} glint={0.6} />
        </div>
      </div>
    </div>
  );
};
const WRIST = { x: 185, y: 1540 };
const SceneDate: React.FC<{ t: number }> = ({ t }) => {
  const lt = t - T.DATE, settle = eOut(k01(lt, 0, 0.8)), peak = Math.sin(clamp((t - 22.0) / 1.4) * Math.PI);
  const G = { x: 540, y: 470, R: 185 }, out = eio(k01(t, T.END - 0.1, 1.4));
  const wave = Math.sin((t - 17.6) * 6.5) * 9 * k01(t, 17.6, 0.4) * (1 - 0.6 * k01(t, 25.5, 1));
  const arc = "SAVE THE DATE".split("");
  return (
    <AbsoluteFill style={{ transform: `scale(${1.2 - 0.2 * settle})`, transformOrigin: "50% 80%" }}>
      <AbsoluteFill style={{ transform: `scale(${1 + 0.05 * lt / 9})`, transformOrigin: "50% 100%" }}>
        <Full src="wave_plate.jpg" />
        <Full src="wave_hand.png" style={{ transform: `rotate(${wave}deg)`, transformOrigin: `${WRIST.x}px ${WRIST.y}px` }} />
      </AbsoluteFill>
      <GodRays t={t} x={G.x} y={G.y} k={0.2 + 0.55 * peak} size={2400} />
      <AbsoluteFill style={{ opacity: 1 - out, transform: `scale(${1 - 0.5 * out})`, transformOrigin: `${G.x}px ${G.y}px`, filter: out > 0.05 ? `blur(${14 * out}px)` : undefined }}>
        <Globe t={t} cx={G.x} cy={G.y + Math.sin(t * 1.3) * 10} R={G.R} rot={t * 0.5} lit={1} glow={0.85 + 0.6 * peak} />
        {arc.map((ch, i) => {
          const a = ((i - (arc.length - 1) / 2) / (arc.length - 1)) * 120, r = G.R + 108, rad = (a * Math.PI) / 180;
          return (
            <div key={i} style={{ position: "absolute", left: G.x + Math.sin(rad) * r - 40, top: G.y - Math.cos(rad) * r - 50, width: 80, height: 100, textAlign: "center", transform: `rotate(${a}deg)` }}>
              <Letter ch={ch} t={t} at={17.55 + i * 0.075}><Gold3D text={ch} t={t + i * 0.04} size={74} font={SERIF} weight={900} depth={5} glow={0.9} glint={-i * 0.06} /></Letter>
            </div>
          );
        })}
      </AbsoluteFill>
      <AbsoluteFill style={{ opacity: 1 - out }}>
        <div style={{ position: "absolute", left: 0, top: 690, width: 1080, display: "flex", justifyContent: "center", alignItems: "flex-end", gap: 10 }}>
          {"25".split("").map((ch, i) => {
            const k = k01(t, 19.07 + i * 0.12, 0.45);
            return <span key={i} style={{ display: "inline-block", opacity: clamp(k * 3), transform: `translateY(${-300 * (1 - back(k, 2))}px) rotate(${(i ? 8 : -8) * (1 - eOut(k)) + Math.sin(t * 3 + i) * 2}deg) scale(${1 + 0.04 * peak})` }}>
              <Gold3D text={ch} t={t + i * 0.3} size={250} font={SERIF} weight={900} depth={16} glow={0.6 + 0.4 * peak} glint={i * 0.12} /></span>;
          })}
        </div>
        <div style={{ position: "absolute", left: 0, top: 975, width: 1080, display: "flex", justifyContent: "center", transform: `translateY(${Math.sin(t * 2.2) * 6}px) rotate(${Math.sin(t * 1.6) * 0.8}deg)` }}>
          <Ribbon t={t} at={19.31} text="DECEMBER" />
        </div>
        {[[230, 735, 34, 0], [850, 760, 28, 1.7], [905, 935, 20, 3.1], [180, 930, 22, 4.4], [540, 668, 18, 2.2]].map(([x, y, sz, ph], j) =>
          t > 19.4 ? <Star4 key={j} x={x} y={y} s={sz} t={t} ph={ph} /> : null)}
      </AbsoluteFill>
      <Sparkles t={t} n={36} seed={61} area={[60, 150, 960, 900]} />
      <Snow t={t} n={70} seed={23} />
      <Snow t={t} n={10} seed={29} big />
    </AbsoluteFill>
  );
};
const SceneEnd: React.FC<{ t: number }> = ({ t }) => {
  const lt = t - T.END, rev = eio(k01(lt, 0.45, 1.5));
  return (
    <AbsoluteFill>
      <Full src="06-wave.jpg" style={{ transform: "scale(1.25)", filter: "blur(20px) brightness(1.05) saturate(1.2)" }} />
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(40,30,120,0.25), rgba(255,220,240,0.2))" }} />
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 70% 40% at 50% 46%, rgba(255,236,190,0.5), transparent 70%)" }} />
      <Abs y={640} style={{ textAlign: "center", clipPath: `inset(-30% ${100 - 100 * rev}% -30% -5%)` }}>
        <div><Gold3D text="Merry" t={t} size={250} font={SCRIPT} depth={11} glow={0.9} /></div>
        <div style={{ marginTop: -40 }}><Gold3D text="Christmas" t={t + 1} size={230} font={SCRIPT} depth={11} glow={0.9} glint={0.4} /></div>
      </Abs>
      {rev > 0 && rev < 1 ? <div style={{ position: "absolute", left: 60 + 960 * rev - 40, top: 720 + 160 * Math.sin(rev * Math.PI * 3), width: 80, height: 80, borderRadius: "50%", background: "radial-gradient(circle, #fff, rgba(255,220,140,0.6) 40%, transparent 70%)" }} /> : null}
      <Abs y={1210} style={{ display: "flex", justifyContent: "center", opacity: eOut(k01(lt, 2.0, 0.8)) }}>
        <div style={{ width: 360, height: 3, background: `linear-gradient(90deg, transparent, ${GOLD}, transparent)` }} />
      </Abs>
      {[[150, 650, 36, 0], [935, 700, 30, 1.3], [880, 1150, 24, 2.6], [190, 1120, 26, 3.9], [560, 600, 20, 5.1]].map(([x, y, sz, ph], j) =>
        rev > 0.2 + j * 0.12 ? <Star4 key={j} x={x} y={y} s={sz} t={t} ph={ph} /> : null)}
      <Sparkles t={t} n={40} seed={91} area={[60, 500, 960, 800]} />
      <Snow t={t} n={90} seed={33} />
      <Snow t={t} n={12} seed={37} big />
    </AbsoluteFill>
  );
};

const Abs: React.FC<{ y: number; style?: React.CSSProperties; children?: React.ReactNode }> = ({ y, style, children }) => <div style={{ position: "absolute", left: 0, top: y, width: 1080, ...style }}>{children}</div>;

// ------------------------------------------------------------------ compositor
const SFX: { at: number; f: string; vol: number }[] = [
  ...[0.25, 0.56, 0.87, 1.18, 1.5, 1.81, 2.12].map((at) => ({ at, f: "step1", vol: 0.12 })),
  ...[2.52, 2.83, 3.14, 3.45, 3.76, 4.07].map((at, i) => ({ at, f: i % 2 ? "step3" : "step1", vol: 0.45 })),
  ...[4.6, 4.92, 5.22].map((at) => ({ at, f: "step3", vol: 0.25 })),
  { at: 4.4, f: "chime", vol: 0.25 }, { at: 5.95, f: "rustle", vol: 0.5 }, { at: 6.3, f: "whoosh-soft", vol: 0.25 },
  { at: 6.85, f: "rustle", vol: 0.6 }, { at: 7.25, f: "chime", vol: 0.55 }, { at: 7.4, f: "sparkle", vol: 0.35 }, { at: 7.95, f: "riser", vol: 0.3 },
  { at: 8.62, f: "sparkle", vol: 0.5 }, { at: 8.64, f: "bell", vol: 0.35 }, { at: 9.83, f: "sparkle", vol: 0.4 }, { at: 9.85, f: "chime", vol: 0.3 },
  { at: 11.32, f: "whoosh-deep", vol: 0.35 }, { at: 11.6, f: "sparkle", vol: 0.3 }, { at: 14.65, f: "whoosh-fast", vol: 0.4 }, { at: 16.0, f: "bell", vol: 0.2 },
  { at: 17.37, f: "bell", vol: 0.4 }, { at: 17.4, f: "sparkle", vol: 0.4 }, { at: 19.07, f: "ding", vol: 0.25 }, { at: 19.31, f: "sparkle", vol: 0.3 }, { at: 22.0, f: "chime", vol: 0.35 },
  { at: 26.4, f: "whoosh-soft", vol: 0.3 }, { at: 27.0, f: "chime", vol: 0.4 }, { at: 27.1, f: "sparkle", vol: 0.35 }, { at: 29.4, f: "bell", vol: 0.25 },
];

export const InviteV4: React.FC = () => {
  const frame = useCurrentFrame(), t = frame / FPS4;
  let scene: React.ReactNode;
  if (t < T.FEET) scene = <SceneWalk t={t} />;
  else if (t < T.ENV) scene = <SceneFeet t={t} />;
  else if (t < T.OPEN) scene = <SceneEnvelope t={t} />;
  else if (t < T.GLOBE) scene = <SceneOpen t={t} />;
  else if (t < T.CLOSE) scene = <SceneGlobeForm t={t} />;
  else if (t < T.LOOK) scene = <SceneGlobeClose t={t} />;
  else if (t < T.DATE) scene = <SceneLookUp t={t} />;
  else if (t < T.END + 0.6) scene = <SceneDate t={t} />;
  else scene = <SceneEnd t={t} />;
  // transitions: dip / flashes
  const dip = (at: number, d = 0.18) => Math.max(0, 1 - Math.abs(t - at) / d);
  const flash = Math.max(dip(T.GLOBE, 0.22), 0.8 * dip(T.DATE, 0.16), 0.5 * dip(T.CLOSE, 0.12), 0.6 * dip(T.END + 0.6, 0.35));
  const black = Math.max(0.85 * dip(T.FEET, 0.14), 0.7 * dip(T.ENV, 0.2), k01(t, END4 - 0.6, 0.6));
  return (
    <AbsoluteFill style={{ background: "#1e1c66", overflow: "hidden" }}>
      <Fonts />
      {scene}
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 85% 75% at 50% 50%, transparent 58%, rgba(10,6,40,0.45) 100%)", pointerEvents: "none" }} />
      {flash > 0 ? <AbsoluteFill style={{ background: "radial-gradient(circle, #fffef4, #ffe9a8 60%, #ffd27a)", opacity: flash }} /> : null}
      {black > 0 ? <AbsoluteFill style={{ background: "#0b0826", opacity: black }} /> : null}
      <Audio src={staticFile("v4/music.wav")} />
      {SFX.map((c, i) => <Sequence key={i} from={Math.max(0, Math.round(c.at * FPS4))}><Audio src={staticFile(c.f.startsWith("step") || c.f === "rustle" || c.f === "chime" ? `v4/${c.f}.wav` : `sfx/${c.f}.wav`)} volume={c.vol} /></Sequence>)}
    </AbsoluteFill>
  );
};

