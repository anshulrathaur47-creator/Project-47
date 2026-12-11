import React from "react";
import { AbsoluteFill, Audio, Img, Sequence, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";
import { Reindeer, back, clamp, eOut, eio, k01, rnd } from "./Invite";

// v3: new "pop party" theme on the user's Jingle Bells track (22 s, 112 bpm).
// Bold sticker-style 3D words slam on the lyric hits, the background colour flips on the beat,
// candy-stripe wipe, comic HEY! burst, vertical swipe and a gift box that pops the poster out.
export const FPS3 = 30;
export const END3 = 21.95;
const eIn = (x: number) => clamp(x) ** 3;
const BEATS = [0.58, 1.11, 1.65, 2.21, 2.76, 3.3, 3.83, 4.39, 4.92, 5.48, 6.04, 6.57, 7.11, 7.66, 8.2, 8.75, 9.29, 9.85, 10.38, 10.94, 11.47, 12.03, 12.56, 13.12, 13.65, 14.21, 14.74, 15.3, 15.84, 16.39, 16.95, 17.48];
const ANTON = "XAnton", POPB = "XPopBlack";
const GOLD = "#ffd84d", WHITE = "#ffffff", RED = "#ff2d3d", PINK = "#ff8ac0", MINT = "#5dffc0";
const CONF = ["#ffd84d", "#ff2d3d", "#ffffff", "#5dffc0", "#ff8ac0", "#5aa0ff"];

const css = `
@font-face { font-family: 'XAnton'; src: url('${staticFile("fonts/Anton-Regular.ttf")}'); }
@font-face { font-family: 'XPopBlack'; src: url('${staticFile("fonts/Poppins-Black.ttf")}'); }
`;
let ready: Promise<unknown> | null = null;
const Fonts3: React.FC = () => {
  const [h] = React.useState(() => delayRender("fonts3"));
  React.useEffect(() => {
    if (!ready) ready = Promise.all([document.fonts.load("100px XAnton"), document.fonts.load("100px XPopBlack")]);
    ready.then(() => continueRender(h));
  }, [h]);
  return <style>{css}</style>;
};

// ------------------------------------------------------------------ themes + background
type Th = { a: string; b: string; ink: string };
const TH: Record<string, Th> = {
  red: { a: "#ff6474", b: "#c4001f", ink: "#5c0010" },
  green: { a: "#3cf0a8", b: "#00804f", ink: "#003f29" },
  purple: { a: "#b884ff", b: "#5314c4", ink: "#25065f" },
  blue: { a: "#62a8ff", b: "#2330b8", ink: "#0c1260" },
  pink: { a: "#ff94cb", b: "#d81f72", ink: "#650a33" },
  gold: { a: "#ffe680", b: "#ff8a00", ink: "#7a3a00" },
};
const TL: [number, string][] = [[0, "red"], [1.62, "green"], [2.7, "purple"], [4.38, "green"], [6.38, "blue"], [8.64, "pink"], [9.1, "red"], [11.46, "blue"], [12.92, "gold"], [13.5, "purple"], [15.12, "pink"], [17.78, "red"]];
const themeAt = (t: number) => { let c = TL[0][1]; for (const [s, n] of TL) if (t >= s) c = n; return TH[c]; };
const sinceCut = (t: number) => { let c = 99; for (const [s] of TL) if (t >= s) c = t - s; return c; };

const PopBg: React.FC<{ t: number; th: Th; cx?: number; cy?: number }> = ({ t, th, cx = 540, cy = 760 }) => (
  <AbsoluteFill style={{ background: `radial-gradient(circle at ${cx}px ${cy}px, ${th.a} 0%, ${th.b} 62%, ${th.ink} 125%)` }}>
    <AbsoluteFill style={{ background: `repeating-conic-gradient(from ${t * 14}deg at ${cx}px ${cy}px, rgba(255,255,255,0.12) 0deg 7.5deg, rgba(255,255,255,0) 7.5deg 15deg)` }} />
    <AbsoluteFill style={{ backgroundImage: "radial-gradient(rgba(255,255,255,0.25) 3px, transparent 3.8px)", backgroundSize: "32px 32px", backgroundPosition: `${t * 24}px ${t * 36}px`,
      WebkitMaskImage: `radial-gradient(circle at ${cx}px ${cy}px, transparent 32%, black 90%)`, maskImage: `radial-gradient(circle at ${cx}px ${cy}px, transparent 32%, black 90%)` }} />
    {[0, 1, 2].map((i) => (
      <div key={i} style={{ position: "absolute", left: 540 + Math.sin(t * 0.5 + i * 2.1) * 420 - 380, top: 300 + i * 600 + Math.cos(t * 0.4 + i) * 160 - 380, width: 760, height: 760, borderRadius: "50%",
        background: `radial-gradient(circle, ${["rgba(255,255,255,0.28)", "rgba(255,230,120,0.25)", "rgba(120,255,220,0.2)"][i]}, transparent 65%)`, mixBlendMode: "screen" }} />
    ))}
  </AbsoluteFill>
);
const Flakes: React.FC<{ t: number; n?: number; seed?: number }> = ({ t, n = 26, seed = 0 }) => (
  <AbsoluteFill style={{ pointerEvents: "none" }}>
    {Array.from({ length: n }, (_, i) => {
      const s = 18 + rnd(i * 3 + seed) * 34, sp = 90 + rnd(i * 5 + seed) * 140;
      const y = ((rnd(i * 7 + seed) * 2100 + t * sp) % 2100) - 100, x = rnd(i * 11 + seed) * 1080 + Math.sin(t * 1.3 + i) * 30;
      return (
        <svg key={i} width={s} height={s} viewBox="-10 -10 20 20" style={{ position: "absolute", left: x, top: y, transform: `rotate(${t * 60 + i * 20}deg)`, opacity: 0.85 }}>
          {[0, 60, 120].map((a) => <line key={a} x1={0} y1={-9} x2={0} y2={9} stroke="#fff" strokeWidth={2.2} strokeLinecap="round" transform={`rotate(${a})`} />)}
        </svg>
      );
    })}
  </AbsoluteFill>
);
const Burst: React.FC<{ t: number; at: number; x: number; y: number; n?: number; power?: number; seed?: number }> = ({ t, at, x, y, n = 46, power = 900, seed = 0 }) => {
  const k = t - at;
  if (k < 0 || k > 1.8) return null;
  return (
    <>
      {Array.from({ length: n }, (_, i) => {
        const a = -Math.PI / 2 + (rnd(i + seed) - 0.5) * Math.PI * 1.7, v = power * (0.45 + 0.7 * rnd(i * 3 + seed));
        const drag = 1 - Math.exp(-k * 3.2);
        const px = x + (Math.cos(a) * v * drag) / 3.2 * 3, py = y + (Math.sin(a) * v * drag) / 3.2 * 3 + 520 * k * k;
        return <div key={i} style={{ position: "absolute", left: px, top: py, width: i % 3 ? 22 : 14, height: i % 3 ? 12 : 14, borderRadius: i % 3 ? 3 : 7, background: CONF[i % CONF.length],
          transform: `rotate(${k * 900 * (rnd(i * 7) - 0.5)}deg) scaleX(${Math.cos(k * 12 + i)})`, opacity: clamp((1.8 - k) * 2) }} />;
      })}
    </>
  );
};
const Rain: React.FC<{ t: number; from: number; n?: number }> = ({ t, from, n = 60 }) => {
  const k = t - from;
  if (k < 0) return null;
  return (
    <>
      {Array.from({ length: n }, (_, i) => {
        const sp = 380 + rnd(i * 13) * 320, y0 = -60 - rnd(i * 17) * 1400 + k * sp, y = y0 > 1950 ? ((y0 - 1950) % 2010) - 60 : y0, x = rnd(i * 19) * 1080 + Math.sin(k * 2 + i) * 40;
        return <div key={i} style={{ position: "absolute", left: x, top: y, width: 18, height: 10, borderRadius: 3, background: CONF[i % CONF.length],
          transform: `rotate(${k * 300 + i * 40}deg) scaleX(${Math.cos(k * 8 + i)})` }} />;
      })}
    </>
  );
};

// ------------------------------------------------------------------ sticker type
const extrude = (n: number, c: string) => Array.from({ length: n }, (_, i) => `${i + 1}px ${i + 1}px 0 ${c}`).join(",") + `, ${n + 8}px ${n + 14}px 22px rgba(0,0,0,0.35)`;
const sticker = (fill: string, ink: string, size: number, font = ANTON, stroke = 12, ext = 12): React.CSSProperties => ({
  fontFamily: font, fontSize: size, color: fill, WebkitTextStroke: `${stroke}px #fff`, paintOrder: "stroke fill", textShadow: extrude(ext, ink), lineHeight: 1, letterSpacing: 2, whiteSpace: "pre", display: "inline-block",
});
type Mode = "slam" | "left" | "right" | "spin" | "pop" | "drop";
const anim = (t: number, at: number, mode: Mode, rot: number) => {
  const d = mode === "slam" ? 0.26 : 0.36, k = k01(t, at, d), e = eOut(k), b = back(k, 2.2);
  const land = Math.sin(k01(t, at + d * 0.7, 0.18) * Math.PI) * 0.12, wig = k >= 1 ? Math.sin(t * 5 + at * 3) * 1.6 : 0;
  let tf = "";
  if (mode === "slam") tf = `scale(${2.3 - 1.3 * b}) rotate(${rot - 12 * (1 - e)}deg)`;
  if (mode === "left") tf = `translateX(${-1150 * (1 - b)}px) rotate(${rot}deg) skewX(${18 * (1 - e)}deg)`;
  if (mode === "right") tf = `translateX(${1150 * (1 - b)}px) rotate(${rot}deg) skewX(${-18 * (1 - e)}deg)`;
  if (mode === "spin") tf = `scale(${b}) rotate(${rot - 360 * (1 - e)}deg)`;
  if (mode === "pop") tf = `scale(${b}) rotate(${rot}deg)`;
  if (mode === "drop") tf = `translateY(${-800 * (1 - b)}px) rotate(${rot}deg)`;
  return { opacity: clamp(k * 5), transform: `${tf} rotate(${wig}deg) scale(${1 + land}, ${1 - land})` };
};
const Word: React.FC<{ t: number; at: number; text: string; y: number; size: number; fill: string; ink: string; x?: number; rot?: number; font?: string; mode?: Mode; stroke?: number; ext?: number }> = ({ t, at, text, y, size, fill, ink, x = 0, rot = 0, font = ANTON, mode = "slam", stroke, ext }) => {
  if (t < at - 0.01) return null;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: 1080, display: "flex", justifyContent: "center" }}>
      <span style={{ ...sticker(fill, ink, size, font, stroke, ext), transformOrigin: "50% 60%", ...anim(t, at, mode, rot) }}>{text}</span>
    </div>
  );
};
const Pill: React.FC<{ t: number; at: number; y: number; text: string; bg: string; color: string; size?: number; rot?: number }> = ({ t, at, y, text, bg, color, size = 54, rot = -2 }) => {
  if (t < at) return null;
  return (
    <div style={{ position: "absolute", left: 0, top: y, width: 1080, display: "flex", justifyContent: "center" }}>
      <div style={{ padding: "14px 40px", borderRadius: 999, background: bg, border: "6px solid #fff", boxShadow: "8px 10px 0 rgba(0,0,0,0.3)", fontFamily: POPB, fontSize: size, color, letterSpacing: 2, ...anim(t, at, "pop", rot) }}>{text}</div>
    </div>
  );
};
const santaSticker = "drop-shadow(7px 0 0 #fff) drop-shadow(-7px 0 0 #fff) drop-shadow(0 7px 0 #fff) drop-shadow(0 -7px 0 #fff) drop-shadow(14px 18px 0 rgba(0,0,0,0.3))";

// ------------------------------------------------------------------ props
const starPts = (R: number, r: number, n: number) => Array.from({ length: n * 2 }, (_, i) => { const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2, q = i % 2 ? r : R; return `${(Math.cos(a) * q).toFixed(1)},${(Math.sin(a) * q).toFixed(1)}`; }).join(" ");
const Gift: React.FC<{ w: number; color: string; rib: string; lid?: number }> = ({ w, color, rib, lid = 0 }) => (
  <svg width={w} height={w} viewBox="0 0 200 200" style={{ overflow: "visible", filter: "drop-shadow(10px 12px 0 rgba(0,0,0,0.28))" }}>
    <rect x={18} y={82} width={164} height={112} rx={10} fill={color} stroke="#fff" strokeWidth={7} />
    <rect x={88} y={82} width={24} height={112} fill={rib} />
    <rect x={18} y={82} width={164} height={18} fill="rgba(0,0,0,0.15)" />
    <g transform={`translate(${lid * 40} ${-lid * 260}) rotate(${-lid * 40} 100 70)`}>
      <rect x={6} y={56} width={188} height={34} rx={9} fill={color} stroke="#fff" strokeWidth={7} />
      <rect x={88} y={56} width={24} height={34} fill={rib} />
      <ellipse cx={74} cy={42} rx={30} ry={17} fill={rib} stroke="#fff" strokeWidth={5} transform="rotate(-25 74 42)" />
      <ellipse cx={126} cy={42} rx={30} ry={17} fill={rib} stroke="#fff" strokeWidth={5} transform="rotate(25 126 42)" />
      <circle cx={100} cy={50} r={11} fill={rib} stroke="#fff" strokeWidth={5} />
    </g>
  </svg>
);
const Bell: React.FC<{ s: number; swing: number }> = ({ s, swing }) => (
  <svg width={160 * s} height={200 * s} viewBox="-80 0 160 200" style={{ overflow: "visible", transform: `rotate(${swing}deg)`, transformOrigin: "50% 0%", filter: "drop-shadow(8px 10px 0 rgba(0,0,0,0.25))" }}>
    <line x1={0} y1={0} x2={0} y2={40} stroke="#fff" strokeWidth={6} />
    <circle cx={22 * Math.sin(swing / 8)} cy={170} r={18} fill="#c78a00" stroke="#fff" strokeWidth={5} />
    <path d="M -60 160 Q -60 60 0 50 Q 60 60 60 160 L 70 172 L -70 172 Z" fill={GOLD} stroke="#fff" strokeWidth={7} strokeLinejoin="round" />
    <path d="M -36 150 Q -34 85 0 74" stroke="rgba(255,255,255,0.7)" strokeWidth={9} fill="none" strokeLinecap="round" />
    <path d="M -10 50 Q 0 30 10 50" fill="none" stroke="#e11" strokeWidth={10} />
  </svg>
);
const Cane: React.FC<{ h: number }> = ({ h }) => (
  <svg width={h * 0.45} height={h} viewBox="0 0 90 200" style={{ overflow: "visible", filter: "drop-shadow(8px 10px 0 rgba(0,0,0,0.25))" }}>
    <path d="M 30 195 L 30 50 A 28 28 0 0 1 86 50 L 86 70" stroke="#fff" strokeWidth={30} fill="none" strokeLinecap="round" />
    <path d="M 30 195 L 30 50 A 28 28 0 0 1 86 50 L 86 70" stroke={RED} strokeWidth={22} fill="none" strokeDasharray="14 16" />
  </svg>
);
const Pin: React.FC<{ s: number }> = ({ s }) => (
  <svg width={110 * s} height={150 * s} viewBox="-55 -10 110 150" style={{ overflow: "visible", filter: "drop-shadow(8px 10px 0 rgba(0,0,0,0.3))" }}>
    <path d="M0 0 C-30 0 -50 22 -50 50 C-50 85 0 135 0 135 C0 135 50 85 50 50 C50 22 30 0 0 0Z" fill={RED} stroke="#fff" strokeWidth={8} />
    <circle cx={0} cy={50} r={18} fill="#fff" />
  </svg>
);
const Clock: React.FC<{ t: number; at: number; w: number }> = ({ t, at, w }) => {
  const k = eOut(k01(t, at + 0.05, 0.5)), hr = 360 * 2 * (1 - k) + 210, mn = 360 * 6 * (1 - k);
  return (
    <svg width={w} height={w * 1.12} viewBox="-125 -145 250 280" style={{ overflow: "visible", filter: "drop-shadow(12px 14px 0 rgba(0,0,0,0.3))" }}>
      <path d="M -70 95 L -95 130 M 70 95 L 95 130" stroke="#fff" strokeWidth={14} strokeLinecap="round" />
      <circle cx={-72} cy={-92} r={38} fill={GOLD} stroke="#fff" strokeWidth={7} />
      <circle cx={72} cy={-92} r={38} fill={GOLD} stroke="#fff" strokeWidth={7} />
      <circle r={104} fill={RED} stroke="#fff" strokeWidth={9} />
      <circle r={82} fill="#fff8ea" />
      {Array.from({ length: 12 }, (_, i) => <line key={i} x1={0} y1={-66} x2={0} y2={i % 3 ? -74 : -78} stroke="#3a0a14" strokeWidth={i % 3 ? 4 : 8} strokeLinecap="round" transform={`rotate(${i * 30})`} />)}
      <line x1={0} y1={0} x2={0} y2={-42} stroke="#3a0a14" strokeWidth={11} strokeLinecap="round" transform={`rotate(${hr})`} />
      <line x1={0} y1={0} x2={0} y2={-62} stroke={RED} strokeWidth={7} strokeLinecap="round" transform={`rotate(${mn})`} />
      <circle r={9} fill="#3a0a14" />
    </svg>
  );
};
const Building: React.FC<{ t: number; floor: number; party: number }> = ({ t, floor, party }) => {
  const W = 470, FH = 72, top = 70;
  return (
    <svg width={W} height={top + FH * 7 + 30} viewBox={`0 0 ${W} ${top + FH * 7 + 30}`} style={{ overflow: "visible", filter: "drop-shadow(14px 16px 0 rgba(0,0,0,0.3))" }}>
      <rect x={60} y={8} width={300} height={56} rx={14} fill={GOLD} stroke="#fff" strokeWidth={6} />
      <text x={210} y={50} textAnchor="middle" fontFamily={ANTON} fontSize={38} fill="#5c0010" letterSpacing={3}>HOTEL DAYAL</text>
      <rect x={10} y={top} width={W - 20} height={FH * 7 + 20} rx={16} fill="#2a1a63" stroke="#fff" strokeWidth={8} />
      {Array.from({ length: 7 }, (_, f) => {
        const y = top + 12 + (6 - f) * FH, isTop = f === 6;
        return (
          <g key={f}>
            {Array.from({ length: 4 }, (_, c) => {
              const on = isTop ? party > 0 : rnd(f * 9 + c) > 0.45, col = isTop && party > 0 ? CONF[(c + Math.floor(t * 8)) % CONF.length] : on ? "#ffd979" : "#4b3a96";
              return <rect key={c} x={36 + c * 78} y={y + 10} width={56} height={FH - 26} rx={8} fill={col} opacity={on && !isTop ? 0.85 : 1} />;
            })}
          </g>
        );
      })}
      <rect x={W - 115} y={top + 10} width={80} height={FH * 7} rx={12} fill="rgba(140,220,255,0.25)" stroke="#9fe3ff" strokeWidth={4} />
      <rect x={W - 108} y={top + 14 + (7 - floor) * FH + (floor % 1) * 0} width={66} height={FH - 8} rx={10} fill={MINT} stroke="#fff" strokeWidth={5} />
    </svg>
  );
};
const Sleigh: React.FC<{ t: number }> = ({ t }) => (
  <div style={{ position: "relative", width: 1000, height: 380 }}>
    <svg width={360} height={40} style={{ position: "absolute", left: 230, top: 250, overflow: "visible" }}><path d="M 0 10 Q 180 40 360 20" stroke={GOLD} strokeWidth={6} fill="none" /></svg>
    {[0, 1].map((i) => <div key={i} style={{ position: "absolute", left: 20 + i * 210, top: 130 }}><Reindeer t={t * 1.4} phase={i * 1.3} s={0.62} glow={0.6} /></div>)}
    <Img src={staticFile("santa.png")} style={{ position: "absolute", left: 610, top: -40, width: 260, filter: santaSticker }} />
    <svg width={420} height={260} viewBox="0 0 420 260" style={{ position: "absolute", left: 540, top: 110, overflow: "visible", filter: "drop-shadow(10px 12px 0 rgba(0,0,0,0.3))" }}>
      <path d="M 40 240 Q 10 238 14 210 Q 18 190 40 196 L 380 220 Q 405 222 400 200" stroke={GOLD} strokeWidth={12} fill="none" strokeLinecap="round" />
      <path d="M 70 200 L 40 70 Q 40 40 75 54 L 130 96 L 330 96 L 370 40 Q 392 36 392 60 L 380 206 Z" fill={RED} stroke="#fff" strokeWidth={8} strokeLinejoin="round" />
      <path d="M 75 150 L 375 160" stroke={GOLD} strokeWidth={10} />
      <path d="M 120 220 L 120 200 M 320 230 L 320 206" stroke={GOLD} strokeWidth={10} />
    </svg>
  </div>
);

// ------------------------------------------------------------------ scene A (0 - 4.38): HO HO HO, YOU'RE INVITED, PREM & BURNIE
const SceneA: React.FC<{ t: number }> = ({ t }) => {
  const th = themeAt(t);
  return (
    <AbsoluteFill>
      <PopBg t={t} th={th} />
      <Flakes t={t} seed={1} />
      {t < 1.62 ? (
        <>
          <div style={{ position: "absolute", left: 60, top: -10 }}><Bell s={1} swing={Math.sin(t * 9) * 22} /></div>
          <div style={{ position: "absolute", left: 860, top: -10 }}><Bell s={1} swing={Math.sin(t * 9 + 1.5) * 22} /></div>
          <Word t={t} at={0.05} text="HO" y={230} x={-190} size={230} fill={GOLD} ink={th.ink} rot={-8} />
          <Word t={t} at={0.5} text="HO" y={420} size={230} fill={WHITE} ink={th.ink} rot={5} />
          <Word t={t} at={0.96} text="HO!" y={610} x={190} size={230} fill={GOLD} ink={th.ink} rot={-5} />
          <Img src={staticFile("santa.png")} style={{ position: "absolute", left: 170, top: 930 + 900 * (1 - back(k01(t, 0.15, 0.45), 1.6)), width: 740, transform: `rotate(${Math.sin(t * 7) * 4}deg)`, transformOrigin: "50% 100%", filter: santaSticker }} />
        </>
      ) : t < 2.7 ? (
        <>
          <Word t={t} at={1.62} text="YOU'RE" y={300} size={210} fill={WHITE} ink={th.ink} rot={-4} />
          <Word t={t} at={1.86} text="INVITED!" y={520} size={220} fill={GOLD} ink={th.ink} rot={3} />
          {[{ x: 40, y: 860, w: 360, c: RED, r: GOLD, at: 1.95 }, { x: 690, y: 820, w: 350, c: "#ff5fa8", r: "#fff", at: 2.1 }, { x: 350, y: 1030, w: 380, c: "#3d7bff", r: GOLD, at: 2.25 }].map((g, i) => (
            <div key={i} style={{ position: "absolute", left: g.x, top: g.y - 6 * Math.abs(Math.sin((t - 1.62) * 11.6)), transform: `scale(${back(k01(t, g.at, 0.35), 2.4)}) rotate(${(i - 1) * 8}deg)` }}><Gift w={g.w} color={g.c} rib={g.r} /></div>
          ))}
          <Burst t={t} at={1.88} x={540} y={700} seed={3} />
        </>
      ) : (
        <>
          <Word t={t} at={2.7} text="PREM" y={340} size={250} fill={WHITE} ink={th.ink} rot={-4} mode="left" />
          <Word t={t} at={2.96} text="&" y={590} size={200} fill={GOLD} ink={th.ink} mode="spin" />
          <Word t={t} at={3.3} text="BURNIE" y={790} size={250} fill={PINK} ink={th.ink} rot={3} mode="right" />
          <Pill t={t} at={3.78} y={1110} text="INVITE YOU TO THEIR" bg="#fff" color="#4a12b0" size={56} />
          <div style={{ position: "absolute", left: 40, top: 1280, transform: `rotate(${-14 + Math.sin(t * 4) * 4}deg) scale(${back(k01(t, 2.8, 0.4))})` }}><Cane h={360} /></div>
          <div style={{ position: "absolute", left: 860, top: 1260, transform: `scaleX(-1) rotate(${-14 + Math.sin(t * 4 + 1) * 4}deg) scale(${back(k01(t, 3.0, 0.4))})` }}><Cane h={380} /></div>
          <Burst t={t} at={3.32} x={540} y={900} n={30} seed={9} power={700} />
        </>
      )}
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ scene B (4.38 - 8.64): CHRISTMAS BASH 2026, sleigh ride
const SceneB: React.FC<{ t: number }> = ({ t }) => {
  const th = themeAt(t);
  if (t < 6.38) {
    const bk = k01(t, 5.34, 0.3);
    return (
      <AbsoluteFill>
        <PopBg t={t} th={th} cy={700} />
        <Flakes t={t} seed={4} />
        <div style={{ position: "absolute", left: 40, top: -10 }}><Bell s={0.9} swing={Math.sin(t * 10) * 26} /></div>
        <div style={{ position: "absolute", left: 900, top: -10 }}><Bell s={0.9} swing={Math.sin(t * 10 + 2) * 26} /></div>
        <div style={{ position: "absolute", left: 0, top: 300, width: 1080, display: "flex", justifyContent: "center" }}>
          {"CHRISTMAS".split("").map((ch, i) => (
            <span key={i} style={{ ...sticker(RED, "#5c0010", 190), ...anim(t, 4.4 + i * 0.055, "drop", (i % 2 ? 4 : -4)) }}>{ch}</span>
          ))}
        </div>
        {t > 5.3 ? (
          <div style={{ position: "absolute", left: 540 - 380, top: 900 - 380, width: 760, height: 760, transform: `scale(${back(bk, 2)}) rotate(${t * 25}deg)` }}>
            <svg width={760} height={760} viewBox="-430 -430 860 860"><polygon points={starPts(420, 330, 20)} fill={GOLD} stroke="#fff" strokeWidth={10} /><polygon points={starPts(330, 270, 20)} fill="#ffef9e" /></svg>
          </div>
        ) : null}
        <Word t={t} at={5.34} text="BASH" y={720} size={330} fill={RED} ink="#5c0010" rot={-4} stroke={14} ext={16} />
        {t > 5.9 ? (
          <div style={{ position: "absolute", left: 0, top: 1230, width: 1080, display: "flex", justifyContent: "center" }}>
            <div style={{ ...anim(t, 5.96, "pop", 3), padding: "10px 90px", background: "#fff", clipPath: "polygon(0 0, 100% 0, 92% 50%, 100% 100%, 0 100%, 8% 50%)", fontFamily: ANTON, fontSize: 110, color: th.b, letterSpacing: 8 }}>2026</div>
          </div>
        ) : null}
        {[{ x: 50, c: "#3d7bff", r: GOLD }, { x: 760, c: RED, r: "#fff" }].map((g, i) => (
          <div key={i} style={{ position: "absolute", left: g.x, top: 1420 - 14 * Math.abs(Math.sin((t - 4.38) * 5.8 + i)), transform: `scale(${back(k01(t, 4.6 + i * 0.15, 0.35), 2.2)})` }}><Gift w={280} color={g.c} rib={g.r} /></div>
        ))}
        <Burst t={t} at={5.36} x={540} y={880} seed={5} power={1000} n={60} />
      </AbsoluteFill>
    );
  }
  // sleigh ride
  const lt = t - 6.38, inK = eOut(k01(lt, 0, 0.7)), outK = eIn(k01(t, 8.1, 0.5));
  const sx = 1100 - 1100 * inK - 1500 * outK + Math.sin(lt * 3) * 20;
  return (
    <AbsoluteFill>
      <PopBg t={t} th={th} cx={760} cy={420} />
      <div style={{ position: "absolute", left: 700, top: 300, width: 180, height: 180, borderRadius: 90, background: "radial-gradient(circle at 40% 40%, #fffdf0, #ffeeb0)", boxShadow: "0 0 90px 30px rgba(255,250,210,0.45)", border: "6px solid #fff" }} />
      {Array.from({ length: 22 }, (_, i) => {
        const y = 560 + rnd(i * 3) * 900, len = 140 + rnd(i * 5) * 260, x = ((rnd(i * 7) * 2400 + t * (1800 + rnd(i) * 1500)) % 2400) - 700;
        return <div key={i} style={{ position: "absolute", left: x, top: y, width: len, height: 6, borderRadius: 6, background: "linear-gradient(90deg, transparent, rgba(255,255,255,0.75))" }} />;
      })}
      <Flakes t={t} seed={7} n={34} />
      <Word t={t} at={6.38} text="LET'S" y={230} size={220} fill={WHITE} ink={th.ink} rot={-5} />
      <Word t={t} at={7.48} text="PARTY!" y={450} size={270} fill={GOLD} ink={th.ink} rot={4} />
      {[0, 1, 2, 3, 4].map((i) => {
        const x = ((i * 520 + t * 900) % 2600) - 700;
        return <div key={i} style={{ position: "absolute", left: x, top: 1440 + (i % 2) * 40, width: 900, height: 600, borderRadius: "50%", background: "#fff", boxShadow: "inset 0 20px 0 rgba(160,200,255,0.5)" }} />;
      })}
      <div style={{ position: "absolute", left: sx, top: 1040 + Math.sin(lt * 9) * 14, transform: `rotate(${Math.sin(lt * 9) * 2 - 3}deg)` }}><Sleigh t={t} /></div>
      {Array.from({ length: 26 }, (_, j) => {
        const tt = t - j * 0.035, ox = 1100 - 1100 * eOut(k01(tt - 6.38, 0, 0.7)) - 1500 * eIn(k01(tt, 8.1, 0.5)) + Math.sin((tt - 6.38) * 3) * 20 + 900;
        return <div key={j} style={{ position: "absolute", left: ox + j * 14, top: 1340 + Math.sin(tt * 9) * 14 + (rnd(j) - 0.5) * 30, width: 14, height: 14, borderRadius: 7, background: j % 2 ? GOLD : "#fff", opacity: (1 - j / 26) * 0.9, boxShadow: `0 0 10px ${GOLD}` }} />;
      })}
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ scene C (8.64 - 12.92): HEY!, calendar 25 Dec 2026, clock 7 PM
const SceneC: React.FC<{ t: number }> = ({ t }) => {
  const th = themeAt(Math.min(t, 12.9));
  const heyK = k01(t, 8.64, 0.16), heyOut = eIn(k01(t, 9.0, 0.2));
  const calIn = back(k01(t, 9.05, 0.4), 1.4), calOut = eIn(k01(t, 11.25, 0.25));
  const num = Math.max(1, Math.min(25, Math.floor(1 + 24 * eOut(k01(t, 9.1, 0.42)))));
  const bounce = Math.abs(Math.sin((t - 9.1) * 5.8)) * 10;
  return (
    <AbsoluteFill>
      <PopBg t={t} th={th} />
      <Flakes t={t} seed={10} />
      {t < 9.25 ? (
        <AbsoluteFill style={{ transform: `scale(${back(heyK, 2) * (1 - heyOut)}) rotate(${-8 + (t - 8.64) * 20 + heyOut * 90}deg)` }}>
          <svg width={1080} height={1920} viewBox="-540 -960 1080 1920" style={{ position: "absolute" }}><polygon points={starPts(640, 430, 16)} fill={GOLD} stroke="#fff" strokeWidth={16} /></svg>
          <div style={{ position: "absolute", left: 0, top: 760, width: 1080, display: "flex", justifyContent: "center" }}><span style={sticker(RED, "#5c0010", 330, ANTON, 16, 18)}>HEY!</span></div>
        </AbsoluteFill>
      ) : null}
      {t > 9.0 && t < 11.6 ? (
        <>
          <Pill t={t} at={9.1} y={170} text="SAVE THE DATE" bg={GOLD} color="#5c0010" size={64} rot={-3} />
          <div style={{ position: "absolute", left: 170, top: 360 - bounce + 1500 * (1 - calIn) - 1600 * calOut, width: 740, height: 820, transform: `rotate(${-4 + Math.sin(t * 2) * 1.5 + calOut * -25}deg)` }}>
            <div style={{ position: "absolute", inset: 0, borderRadius: 40, background: "#fff", border: "8px solid #fff", boxShadow: "18px 22px 0 rgba(0,0,0,0.28)", overflow: "hidden" }}>
              <div style={{ height: 200, background: `linear-gradient(180deg, #ff3d4d, #c4001f)`, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: ANTON, fontSize: 120, color: "#fff", letterSpacing: 10 }}>DECEMBER</div>
              <div style={{ position: "absolute", left: 0, right: 0, top: 200, height: 450, display: "flex", alignItems: "center", justifyContent: "center" }}>
                <span style={{ ...sticker(RED, "#5c0010", 400, ANTON, 0, 14), transform: num === 25 ? `scale(${1 + 0.25 * (1 - eOut(k01(t, 9.52, 0.3)))})` : `translateY(${(t * 3000) % 40 - 20}px)`, filter: num < 25 ? "blur(3px)" : undefined }}>{num}</span>
              </div>
              <div style={{ position: "absolute", left: 0, right: 0, top: 640, display: "flex", justifyContent: "center" }}>
                {t > 10.3 ? <span style={{ fontFamily: POPB, fontSize: 100, color: "#2a1a63", letterSpacing: 10, ...anim(t, 10.34, "pop", 0) }}>2026</span> : null}
              </div>
            </div>
            {[200, 540].map((x) => <div key={x} style={{ position: "absolute", left: x - 22, top: -34, width: 44, height: 80, borderRadius: 22, background: "#2a1a63", border: "6px solid #fff" }} />)}
          </div>
          <Burst t={t} at={9.52} x={540} y={700} seed={12} />
        </>
      ) : null}
      {t > 11.4 ? (
        <>
          <div style={{ position: "absolute", left: 540 - 300, top: 260, transform: `scale(${back(k01(t, 11.46, 0.35), 2.2)}) rotate(${t > 11.95 ? Math.sin(t * 70) * 7 * (1 - k01(t, 11.95, 0.9)) : 0}deg)`, transformOrigin: "50% 60%" }}><Clock t={t} at={11.46} w={600} /></div>
          {t > 11.95 && t < 12.9 ? [0, 1, 2].map((i) => <div key={i} style={{ position: "absolute", left: (i - 1) * 160 + 540 - 8, top: 220 - (i === 1 ? 40 : 0), width: 16, height: 70, borderRadius: 8, background: "#fff", transform: `rotate(${(i - 1) * 30}deg)`, opacity: Math.abs(Math.sin(t * 20)) }} />) : null}
          <Word t={t} at={11.7} text="7 PM" y={970} size={280} fill={GOLD} ink={th.ink} rot={-3} />
          <Pill t={t} at={12.3} y={1310} text="ONWARDS" bg="#fff" color={th.b} size={80} rot={2} />
        </>
      ) : null}
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ scene D (12.92 - 17.78): WHERE?, hotel, lift to the 7th floor, address
const SceneD: React.FC<{ t: number }> = ({ t }) => {
  const th = themeAt(Math.max(t, 12.92));
  const floor = Math.min(7, 1 + Math.floor(6 * eio(k01(t, 14.4, 0.7)) + 0.001)), party = t >= 15.12 ? 1 : 0;
  const shrink = eIn(k01(t, 16.95, 0.35));
  const tape = (y: number, rot: number, dir: number, bg: string, fg: string, at: number) => (
    <div style={{ position: "absolute", left: -500, top: y, width: 2100, height: 104, background: bg, border: "6px solid #fff", transform: `rotate(${rot}deg) scaleX(${eOut(k01(t, at, 0.4))})`, transformOrigin: dir > 0 ? "0 50%" : "100% 50%", overflow: "hidden", boxShadow: "0 12px 0 rgba(0,0,0,0.2)" }}>
      <div style={{ whiteSpace: "nowrap", fontFamily: POPB, fontSize: 58, lineHeight: "92px", color: fg, transform: `translateX(${dir * (((t * 260) % 1300) - 1300)}px)` }}>{"HOTEL DAYAL INTERNATIONAL ★ ".repeat(6)}</div>
    </div>
  );
  return (
    <AbsoluteFill>
      <PopBg t={t} th={th} cy={900} />
      <Flakes t={t} seed={14} />
      {t < 13.5 ? (
        <>
          <div style={{ position: "absolute", left: 540 - 85, top: 280 - 700 * (1 - back(k01(t, 13.0, 0.35), 1.8)) }}><Pin s={1.55} /></div>
          <Word t={t} at={12.95} text="WHERE?" y={620} size={270} fill={RED} ink={th.ink} rot={-4} />
        </>
      ) : (
        <AbsoluteFill style={{ transform: `scale(${1 - 0.9 * shrink})`, opacity: 1 - shrink, transformOrigin: "50% 60%" }}>
          {tape(820, -9, 1, GOLD, "#5c0010", 13.55)}
          {tape(1150, 7, -1, "#fff", "#c4001f", 13.7)}
          <Word t={t} at={13.5} text="HOTEL" y={120} size={170} fill={WHITE} ink={th.ink} rot={-3} />
          <Word t={t} at={13.82} text="DAYAL" y={290} size={170} fill={GOLD} ink={th.ink} rot={2} />
          <Word t={t} at={14.06} text="INTERNATIONAL" y={470} size={128} fill={WHITE} ink={th.ink} rot={-2} />
          <div style={{ position: "absolute", left: 300, top: 650 + 900 * (1 - back(k01(t, 14.1, 0.45), 1.3)) }}><Building t={t} floor={floor} party={party} /></div>
          {t > 14.3 ? (
            <div style={{ position: "absolute", left: 800, top: 690 + (7 - floor) * 72, width: 150, height: 110, borderRadius: 20, background: "#140a2e", border: "6px solid #fff", display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
              fontFamily: ANTON, fontSize: 70, color: floor === 7 ? GOLD : MINT, textShadow: `0 0 16px ${floor === 7 ? GOLD : MINT}`, ...anim(t, 14.3, "pop", 0) }}>
              <span style={{ fontSize: 34 }}>{floor < 7 ? "▲" : "★"}</span>{floor}
            </div>
          ) : null}
          {t > 15.0 ? (
            <div style={{ position: "absolute", left: 30, top: 640, ...anim(t, 15.12, "slam", -8) }}>
              <div style={{ padding: "12px 34px", borderRadius: 24, background: GOLD, border: "7px solid #fff", boxShadow: "10px 12px 0 rgba(0,0,0,0.3)", fontFamily: ANTON, fontSize: 96, color: "#5c0010", letterSpacing: 3 }}>7<span style={{ fontSize: 50, verticalAlign: "super" }}>TH</span> FLOOR</div>
            </div>
          ) : null}
          <Burst t={t} at={15.14} x={530} y={760} seed={21} n={40} power={800} />
          {t > 15.9 ? (
            <div style={{ position: "absolute", left: 60, top: 1290, width: 960, ...anim(t, 15.94, "pop", -1) }}>
              <div style={{ display: "flex", alignItems: "center", gap: 22, padding: "22px 30px", borderRadius: 34, background: "#fff", border: "6px solid #fff", boxShadow: "12px 14px 0 rgba(0,0,0,0.28)" }}>
                <Pin s={0.62} />
                <div style={{ fontFamily: POPB, fontSize: 38, lineHeight: 1.3, color: "#2a1a63" }}>112, S.N.P. Area, Aambagan,<br />Sakchi Highway, Jamshedpur – 831001</div>
              </div>
            </div>
          ) : null}
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};

// gift box that drops in at the end of D and pops the poster out in E
const BoxFx: React.FC<{ t: number }> = ({ t }) => {
  const boxY = -700 + (1060 + 700) * back(k01(t, 17.0, 0.32), 1.3) + 1000 * eIn(k01(t, 18.15, 0.5));
  const lid = eOut(k01(t, 17.78, 0.45)), boxShake = t > 17.4 && t < 17.78 ? Math.sin(t * 60) * 6 : 0;
  if (t > 18.7) return null;
  return (
    <>
      {t > 17.75 ? <AbsoluteFill style={{ background: `repeating-conic-gradient(from ${t * 40}deg at 540px ${boxY + 80}px, rgba(255,240,180,0.5) 0deg 5deg, transparent 5deg 15deg)`, opacity: Math.sin(clamp((t - 17.75) / 0.9) * Math.PI), WebkitMaskImage: `radial-gradient(circle at 540px ${boxY + 80}px, black 10%, transparent 60%)` }} /> : null}
      <div style={{ position: "absolute", left: 540 - 270, top: boxY, transform: `rotate(${boxShake}deg)`, transformOrigin: "50% 100%" }}><Gift w={540} color={RED} rib={GOLD} lid={lid} /></div>
    </>
  );
};

// ------------------------------------------------------------------ scene E (17.78 - end): poster out of the gift box, SEE YOU THERE!
const POSTER_W = 840, POSTER_H = Math.round((840 * 1312) / 1199);
const SceneE: React.FC<{ t: number }> = ({ t }) => {
  const th = themeAt(t), k = back(k01(t, 17.82, 0.75), 1.4), e = eOut(k01(t, 17.82, 0.75));
  const cx = 540, cy = 300 + POSTER_H / 2, fromY = 1250;
  return (
    <AbsoluteFill>
      <PopBg t={t} th={th} cy={780} />
      <AbsoluteFill style={{ background: `repeating-conic-gradient(from ${t * 30}deg at 540px 780px, rgba(255,216,77,0.22) 0deg 6deg, transparent 6deg 18deg)`, opacity: e }} />
      <Flakes t={t} seed={17} n={30} />
      <Rain t={t} from={18.0} n={50} />
      <BoxFx t={t} />
      <div style={{ position: "absolute", left: cx - POSTER_W / 2, top: cy - POSTER_H / 2, width: POSTER_W, height: POSTER_H,
        transform: `translateY(${(fromY - cy) * (1 - e)}px) scale(${0.15 + 0.85 * k}) rotate(${-20 * (1 - e) - 2 + Math.sin(t * 1.6) * 1.5}deg)`, transformOrigin: "50% 50%" }}>
        <div style={{ position: "absolute", inset: -16, borderRadius: 30, background: "#fff", boxShadow: "18px 22px 0 rgba(0,0,0,0.28)" }} />
        <Img src={staticFile("poster.jpg")} style={{ position: "absolute", inset: 0, width: POSTER_W, height: POSTER_H, borderRadius: 18 }} />
        <div style={{ position: "absolute", inset: 0, borderRadius: 18, overflow: "hidden" }}>
          <div style={{ position: "absolute", inset: 0, background: "linear-gradient(110deg, transparent 38%, rgba(255,255,255,0.5) 50%, transparent 62%)", transform: `translateX(${-1200 + (((t - 18.3) * 1100) % 2600)}px)` }} />
        </div>
      </div>
      <Word t={t} at={18.9} text="SEE YOU THERE!" y={1325} size={132} fill={GOLD} ink={th.ink} rot={-3} />
      <Burst t={t} at={17.8} x={540} y={1180} seed={30} n={70} power={1200} />
      <Pill t={t} at={19.6} y={1500} text="— PREM & BURNIE —" bg="#fff" color={th.b} size={46} rot={2} />
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ compositor
const SFX: { at: number; f: string; vol: number }[] = [
  { at: 0.05, f: "pop", vol: 0.45 }, { at: 0.5, f: "pop", vol: 0.45 }, { at: 0.96, f: "pop", vol: 0.5 }, { at: 0.18, f: "whoosh-soft", vol: 0.3 },
  { at: 1.6, f: "whoosh-fast", vol: 0.3 }, { at: 1.62, f: "pop", vol: 0.45 }, { at: 1.86, f: "pop", vol: 0.5 }, { at: 1.9, f: "sparkle", vol: 0.35 },
  { at: 2.65, f: "whoosh-fast", vol: 0.35 }, { at: 2.96, f: "pop", vol: 0.4 }, { at: 3.25, f: "whoosh-fast", vol: 0.3 }, { at: 3.78, f: "pop", vol: 0.4 },
  { at: 4.1, f: "whip-pan", vol: 0.5 }, { at: 4.4, f: "pop", vol: 0.3 }, { at: 4.7, f: "pop", vol: 0.3 }, { at: 5.32, f: "boom-hit", vol: 0.55 }, { at: 5.36, f: "sparkle", vol: 0.35 }, { at: 5.96, f: "pop", vol: 0.4 },
  { at: 6.3, f: "whoosh-deep", vol: 0.45 }, { at: 6.38, f: "pop", vol: 0.4 }, { at: 7.48, f: "pop", vol: 0.45 }, { at: 8.05, f: "whoosh-fast", vol: 0.45 },
  { at: 8.62, f: "boom-hit", vol: 0.6 }, { at: 9.0, f: "swoosh-reverse", vol: 0.3 }, { at: 9.1, f: "pop", vol: 0.35 }, { at: 9.52, f: "pop", vol: 0.5 }, { at: 9.53, f: "sparkle", vol: 0.35 }, { at: 10.34, f: "pop", vol: 0.4 },
  { at: 11.25, f: "whoosh-fast", vol: 0.35 }, { at: 11.46, f: "pop", vol: 0.45 }, { at: 11.95, f: "bell", vol: 0.45 }, { at: 11.7, f: "pop", vol: 0.45 }, { at: 12.3, f: "pop", vol: 0.4 },
  { at: 12.72, f: "whip-pan", vol: 0.5 }, { at: 12.95, f: "pop", vol: 0.45 }, { at: 13.02, f: "whoosh-soft", vol: 0.3 }, { at: 13.5, f: "pop", vol: 0.4 }, { at: 13.82, f: "pop", vol: 0.4 }, { at: 14.06, f: "pop", vol: 0.4 },
  { at: 14.1, f: "whoosh-soft", vol: 0.3 }, { at: 15.12, f: "ding", vol: 0.55 }, { at: 15.12, f: "boom-hit", vol: 0.3 }, { at: 15.94, f: "pop", vol: 0.4 },
  { at: 16.95, f: "whoosh-deep", vol: 0.4 }, { at: 17.05, f: "whoosh-fast", vol: 0.35 }, { at: 17.3, f: "boom-hit", vol: 0.35 }, { at: 17.78, f: "pop", vol: 0.5 }, { at: 17.8, f: "sparkle", vol: 0.5 }, { at: 17.82, f: "whoosh-soft", vol: 0.35 },
  { at: 18.9, f: "pop", vol: 0.4 }, { at: 19.6, f: "pop", vol: 0.35 }, { at: 19.7, f: "sparkle", vol: 0.3 },
];

export const InviteV3: React.FC = () => {
  const frame = useCurrentFrame(), t = frame / FPS3;
  let last = -9; for (const b of BEATS) if (t >= b) last = b;
  const pulse = t < 17.8 ? Math.exp(-(t - last) * 11) : 0, cut = Math.exp(-sinceCut(t) * 14);
  const shakeAt = (at: number, amp: number, d = 0.35) => (t > at && t < at + d ? Math.sin(t * 90) * amp * (1 - (t - at) / d) : 0);
  const sh = shakeAt(5.34, 16) + shakeAt(8.64, 20) + shakeAt(15.12, 12) + shakeAt(17.3, 10) + shakeAt(17.78, 14);
  const push = eio(k01(t, 12.75, 0.35)), pushBlur = Math.sin(push * Math.PI) * 16;
  const layers: React.ReactNode[] = [];
  if (t < 4.38) layers.push(<SceneA key="a" t={t} />);
  else if (t < 8.64) layers.push(<SceneB key="b" t={t} />);
  if (t >= 8.64 && t < 13.1) layers.push(<AbsoluteFill key="c" style={{ transform: push > 0 ? `translateY(${-1920 * push}px)` : undefined, filter: pushBlur > 0.5 ? `blur(${pushBlur}px)` : undefined }}><SceneC t={t} /></AbsoluteFill>);
  if (t >= 12.75 && t < 17.78) layers.push(<AbsoluteFill key="d" style={{ transform: push < 1 ? `translateY(${1920 * (1 - push)}px)` : undefined, filter: pushBlur > 0.5 ? `blur(${pushBlur}px)` : undefined }}><SceneD t={t} /></AbsoluteFill>);
  if (t >= 17.78) layers.push(<SceneE key="e" t={t} />);
  // candy-stripe wipe A -> B
  const wp = k01(t, 4.1, 0.56), L = 1080 - 3980 * eio(wp), R = L + 2400;
  const flash = Math.max(Math.sin(clamp((t - 8.6) / 0.12) * Math.PI), 0.8 * Math.sin(clamp((t - 17.76) / 0.2) * Math.PI));
  return (
    <AbsoluteFill style={{ background: "#2a0a4a", overflow: "hidden" }}>
      <Fonts3 />
      <AbsoluteFill style={{ transform: `scale(${1 + 0.03 * pulse + 0.07 * cut}) translate(${sh}px, ${sh * 0.6}px)` }}>{layers}</AbsoluteFill>
      {wp > 0 && wp < 1 ? (
        <AbsoluteFill style={{ clipPath: `polygon(${L + 520}px 0, ${R + 520}px 0, ${R}px 1920px, ${L}px 1920px)`, background: "repeating-linear-gradient(-60deg, #ff2d3d 0 70px, #ffffff 70px 140px)" }}>
          <AbsoluteFill style={{ background: "radial-gradient(circle at 50% 50%, transparent 40%, rgba(0,0,0,0.25))" }} />
        </AbsoluteFill>
      ) : null}
      {t > 16.95 && t < 17.78 ? <BoxFx t={t} /> : null}
      {flash > 0 ? <AbsoluteFill style={{ background: "#fff", opacity: flash }} /> : null}
      <AbsoluteFill style={{ background: "#000", opacity: k01(t, END3 - 0.45, 0.45) }} />
      <Audio src={staticFile("music3.mp3")} volume={1} />
      {SFX.map((c, i) => <Sequence key={i} from={Math.max(0, Math.round(c.at * FPS3))}><Audio src={staticFile(`sfx/${c.f}.wav`)} volume={c.vol} /></Sequence>)}
    </AbsoluteFill>
  );
};
