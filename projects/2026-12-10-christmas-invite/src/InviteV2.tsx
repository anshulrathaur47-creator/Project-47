import React from "react";
import { AbsoluteFill, Audio, Img, Sequence, staticFile, useCurrentFrame } from "remotion";
import {
  Abs, Bokeh, Bow, CREAM, DEEP, END, Envelope, FPS, Fonts, GOLD, GOLD2, GodRays, Garland, ITALIC, Lantern, PineTree, RED, Reindeer, Room, S, SCRIPT, SERIF, Snow, Sparkles,
  back, clamp, eOut, eio, k01, pop, rise, rnd,
} from "./Invite";

// v2: same story and beat grid as v1, with pro transitions (seal dive match-cut, light warp, bauble iris, 3D cube),
// kinetic type (3D letter flips, stroke draw-on, rolling numbers, clock, elevator counter), map route + pin drop,
// fireworks, anamorphic flares, shockwaves, camera shake, rack focus, letterbox, light leaks and film grain.
const eIn = (x: number) => clamp(x) ** 3;
const S2T = { IN: 0.25, CRACK: 1.75, OPEN: 2.35, LIGHT: 2.6, CARD: 3.3 };

// ------------------------------------------------------------------ effects
const shimmer = (t: number, speed = 0.45): React.CSSProperties => ({
  background: `linear-gradient(100deg, #b07d1c 0%, ${GOLD2} 20%, ${GOLD} 38%, #fffbe6 48%, ${GOLD} 58%, ${GOLD2} 78%, #8a5d10 100%)`,
  backgroundSize: "300% 100%", backgroundPosition: `${100 - ((t * speed * 100) % 200)}% 0`, WebkitBackgroundClip: "text", color: "transparent",
});
const Flare: React.FC<{ x: number; y: number; k: number; w?: number; tint?: string }> = ({ x, y, k, w = 1500, tint = "#9fd0ff" }) => {
  if (k <= 0.01) return null;
  const dx = 540 - x, dy = 960 - y;
  return (
    <AbsoluteFill style={{ mixBlendMode: "screen", pointerEvents: "none", opacity: clamp(k) }}>
      <div style={{ position: "absolute", left: x - w / 2, top: y - 5, width: w, height: 10, borderRadius: 10, background: `linear-gradient(90deg, transparent, ${tint}55 25%, #fff 50%, ${tint}55 75%, transparent)`, filter: "blur(2px)" }} />
      <div style={{ position: "absolute", left: x - w * 0.3, top: y - 22, width: w * 0.6, height: 44, borderRadius: 44, background: `radial-gradient(ellipse, ${tint}66, transparent 70%)`, filter: "blur(6px)" }} />
      <div style={{ position: "absolute", left: x - 160, top: y - 160, width: 320, height: 320, borderRadius: "50%", background: "radial-gradient(circle, #fff 0%, rgba(255,230,170,0.7) 18%, transparent 60%)" }} />
      {[0.5, 0.9, 1.35].map((f, i) => {
        const r = [70, 34, 110][i];
        return <div key={i} style={{ position: "absolute", left: x + dx * f * 2 - r, top: y + dy * f * 2 - r, width: r * 2, height: r * 2, borderRadius: "50%", border: `2px solid ${["#8fd0ff", "#ffcf8a", "#c9a0ff"][i]}55`, background: `radial-gradient(circle, transparent 55%, ${["#8fd0ff", "#ffcf8a", "#c9a0ff"][i]}22)` }} />;
      })}
    </AbsoluteFill>
  );
};
const Shockwave: React.FC<{ x: number; y: number; t: number; at: number; size?: number; color?: string }> = ({ x, y, t, at, size = 900, color = "#fff2c4" }) => {
  const k = k01(t, at, 0.7);
  if (k <= 0 || k >= 1) return null;
  const r = 30 + size * eOut(k);
  return <div style={{ position: "absolute", left: x - r, top: y - r, width: r * 2, height: r * 2, borderRadius: "50%", border: `${10 * (1 - k) + 1}px solid ${color}`, opacity: 1 - k, boxShadow: `0 0 40px ${color}, inset 0 0 40px ${color}88`, pointerEvents: "none" }} />;
};
const Warp: React.FC<{ x: number; y: number; k: number }> = ({ x, y, k }) => {
  if (k <= 0.01) return null;
  return (
    <AbsoluteFill style={{ mixBlendMode: "screen", pointerEvents: "none" }}>
      {Array.from({ length: 90 }, (_, i) => {
        const a = rnd(i * 3.3) * 360, d0 = 40 + rnd(i * 5.1) * 300, sp = 0.6 + rnd(i * 7.9);
        const r = d0 + 1600 * eIn(k) * sp, len = 40 + 900 * k * sp;
        return <div key={i} style={{ position: "absolute", left: x, top: y, width: len, height: 2 + rnd(i) * 3, transformOrigin: "0 50%", transform: `rotate(${a}deg) translateX(${r}px)`,
          background: `linear-gradient(90deg, transparent, ${i % 3 ? GOLD : "#fff"})`, opacity: clamp(k * 2) * (0.5 + 0.5 * rnd(i * 2)) }} />;
      })}
    </AbsoluteFill>
  );
};
const Grain: React.FC<{ frame: number }> = ({ frame }) => (
  <AbsoluteFill style={{ opacity: 0.07, mixBlendMode: "overlay", pointerEvents: "none" }}>
    <svg width={1080} height={1920}><filter id={`g${frame % 8}`}><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves={2} seed={frame % 8} /><feColorMatrix type="saturate" values="0" /></filter><rect width="100%" height="100%" filter={`url(#g${frame % 8})`} /></svg>
  </AbsoluteFill>
);
const Fireworks: React.FC<{ t: number; x: number; y: number; at: number; color: string; n?: number; r?: number }> = ({ t, x, y, at, color, n = 44, r = 300 }) => {
  const rise0 = at - 0.45, k = k01(t, at, 1.6);
  if (t < rise0 || k >= 1) return null;
  if (t < at) {
    const u = k01(t, rise0, 0.45);
    return <div style={{ position: "absolute", left: x - 3, top: y + 500 * (1 - eOut(u)), width: 6, height: 60, borderRadius: 6, background: `linear-gradient(180deg, #fff, ${color}, transparent)`, opacity: 0.9, filter: "blur(0.5px)" }} />;
  }
  return (
    <>
      <div style={{ position: "absolute", left: x - 140, top: y - 140, width: 280, height: 280, borderRadius: "50%", background: `radial-gradient(circle, #fff, ${color}88 30%, transparent 65%)`, opacity: 1 - clamp(k * 4), mixBlendMode: "screen" }} />
      {Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2 + rnd(i) * 0.2, sp = 0.75 + 0.25 * rnd(i * 3), d = r * sp * eOut(k);
        const px = x + Math.cos(a) * d, py = y + Math.sin(a) * d + 160 * k * k, ang = (Math.atan2(Math.sin(a) * d + 320 * k, Math.cos(a) * d) * 180) / Math.PI;
        return <div key={i} style={{ position: "absolute", left: px, top: py, width: 26 * (1 - k) + 4, height: 4, borderRadius: 4, transformOrigin: "100% 50%", transform: `translateX(-100%) rotate(${ang}deg)`,
          background: `linear-gradient(90deg, transparent, ${i % 4 ? color : "#fff"})`, opacity: (1 - k) * (0.6 + 0.4 * Math.abs(Math.sin(t * 30 + i))), boxShadow: `0 0 8px ${color}` }} />;
      })}
    </>
  );
};

// ------------------------------------------------------------------ kinetic type
type LMode = "flip" | "blur" | "drop" | "bounce";
const Letters: React.FC<{ text: string; lt: number; at: number; stagger?: number; mode?: LMode; style?: React.CSSProperties; letterStyle?: React.CSSProperties }> = ({ text, lt, at, stagger = 0.04, mode = "flip", style, letterStyle }) => (
  <div style={{ display: "flex", justifyContent: "center", perspective: 800, ...style }}>
    {text.split("").map((ch, i) => {
      const k = k01(lt, at + i * stagger, mode === "bounce" ? 0.5 : 0.55), e = eOut(k);
      let tf = "", f: string | undefined;
      if (mode === "flip") tf = `rotateX(${-95 * (1 - e)}deg) translateY(${30 * (1 - e)}px)`;
      if (mode === "blur") { tf = `translateY(${24 * (1 - e)}px) scale(${1.25 - 0.25 * e})`; f = k < 1 ? `blur(${10 * (1 - e)}px)` : undefined; }
      if (mode === "drop") tf = `translateY(${-120 * (1 - back(k, 2))}px)`;
      if (mode === "bounce") tf = `scale(${0.2 + 0.8 * back(k, 3)}) rotate(${(i % 2 ? 1 : -1) * 18 * (1 - e)}deg)`;
      return <span key={i} style={{ display: "inline-block", whiteSpace: "pre", opacity: clamp(k * 2.5), transform: tf, transformOrigin: "50% 100%", filter: f, ...letterStyle }}>{ch}</span>;
    })}
  </div>
);
const DrawText: React.FC<{ text: string; lt: number; at: number; size: number; w?: number; h: number; dur?: number; t: number }> = ({ text, lt, at, size, w = 1080, h, dur = 1.4, t }) => {
  const k = eio(k01(lt, at, dur)), fill = eOut(k01(lt, at + dur * 0.65, 0.7)), L = 4200;
  const id = `dt${text.length}${size}`;
  return (
    <svg width={w} height={h} style={{ overflow: "visible", filter: `drop-shadow(0 0 ${14 + 8 * Math.sin(t * 3)}px rgba(255,210,110,${0.4 + 0.4 * fill})) drop-shadow(0 6px 8px rgba(0,0,0,0.55))` }}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="0.3" gradientTransform={`translate(${((t * 0.25) % 2) - 1} 0)`}>
          <stop offset="0" stopColor={GOLD2} /><stop offset="0.35" stopColor={GOLD} /><stop offset="0.5" stopColor="#fffbe6" /><stop offset="0.65" stopColor={GOLD} /><stop offset="1" stopColor={GOLD2} />
        </linearGradient>
      </defs>
      <text x="50%" y={h * 0.72} textAnchor="middle" fontFamily={SCRIPT} fontSize={size} fill={`url(#${id})`} fillOpacity={fill} stroke="#fff2c4" strokeWidth={2.2} strokeDasharray={L} strokeDashoffset={L * (1 - k)} strokeOpacity={1 - 0.6 * fill}>{text}</text>
    </svg>
  );
};
const Roll: React.FC<{ lt: number; at: number; to: number; dur?: number; style?: React.CSSProperties }> = ({ lt, at, to, dur = 0.8, style }) => {
  const k = eOut(k01(lt, at, dur)), v = Math.max(1, Math.round(to * k)), frac = (to * k) % 1;
  return (
    <span style={{ display: "inline-block", position: "relative", overflow: "hidden", verticalAlign: "bottom", ...style }}>
      <span style={{ display: "inline-block", transform: k < 1 ? `translateY(${-frac * 30}%)` : "none", filter: k < 1 ? `blur(${2 * (1 - k)}px)` : undefined }}>{String(v).padStart(2, "0")}</span>
    </span>
  );
};
const Clock: React.FC<{ lt: number; at: number; size: number }> = ({ lt, at, size }) => {
  const k = eOut(k01(lt, at, 1.0)), hr = 210 * k + 0, mn = 720 * k;
  return (
    <svg width={size} height={size} viewBox="-50 -50 100 100">
      <circle r={44} fill="#fff8e6" stroke={GOLD} strokeWidth={6} />
      {Array.from({ length: 12 }, (_, i) => <line key={i} x1={0} y1={-34} x2={0} y2={-40} stroke={DEEP} strokeWidth={3} transform={`rotate(${i * 30})`} />)}
      <line x1={0} y1={0} x2={0} y2={-22} stroke={DEEP} strokeWidth={6} strokeLinecap="round" transform={`rotate(${hr})`} />
      <line x1={0} y1={0} x2={0} y2={-33} stroke={RED} strokeWidth={4} strokeLinecap="round" transform={`rotate(${mn})`} />
      <circle r={5} fill={DEEP} />
    </svg>
  );
};

// ------------------------------------------------------------------ scene 1: rack focus on the envelope, dive into the seal
const SEAL1 = { x: 540, y: 1272 };
const Scene1: React.FC<{ lt: number }> = ({ lt }) => {
  const z = 1 + 0.1 * eio(lt / 6), focus = 18 * (1 - eOut(k01(lt, 0.1, 1.5)));
  const dive = eIn(k01(lt, 5.05, 0.85));
  return (
    <AbsoluteFill style={{ transform: `scale(${1 + 3.2 * dive})`, transformOrigin: `${SEAL1.x}px ${SEAL1.y}px`, filter: dive > 0.05 ? `blur(${14 * dive}px)` : undefined }}>
      <AbsoluteFill style={{ transform: `scale(${z}) rotate(${-1 + lt * 0.15}deg)`, transformOrigin: "50% 66%", filter: focus > 0.3 ? `blur(${focus}px)` : undefined }}>
        <Room t={lt} />
        <div style={{ position: "absolute", left: 160, top: 1000, transform: "perspective(1600px) rotateX(24deg)", transformOrigin: "50% 100%" }}>
          <Envelope w={760} t={lt} crack={0} open={0} light={0} card={0} />
        </div>
      </AbsoluteFill>
      <div style={{ transform: `translateX(${-lt * 30}px)` }}><Bokeh t={lt} n={9} seed={21} y0={1450} h={470} blur={26} /></div>
      <Abs y={250}>
        <Letters text="A SPECIAL" lt={lt} at={1.5} mode="blur" stagger={0.05} letterStyle={{ fontFamily: SERIF, fontWeight: 600, fontSize: 40, letterSpacing: 12, color: CREAM, textShadow: "0 4px 20px #000" }} />
        <div style={{ textAlign: "center", marginTop: -6, clipPath: `inset(-20% ${100 - 100 * eio(k01(lt, 2.0, 1.2))}% -20% -5%)` }}>
          <span style={{ fontFamily: SCRIPT, fontSize: 160, lineHeight: 1.05, ...shimmer(lt), filter: "drop-shadow(0 6px 18px rgba(0,0,0,0.8))" }}>Invitation</span>
        </div>
        <Letters text="JUST FOR YOU" lt={lt} at={3.0} mode="flip" stagger={0.04} letterStyle={{ fontFamily: SERIF, fontWeight: 600, fontSize: 36, letterSpacing: 10, color: CREAM, opacity: 0.85, textShadow: "0 4px 20px #000" }} />
      </Abs>
      <Flare x={540 + 300 * Math.sin(lt * 0.4)} y={640} k={0.35 * k01(lt, 2.0, 1.0) * (1 - k01(lt, 4.5, 1))} />
      <Sparkles t={lt} n={26} seed={2} area={[100, 700, 880, 900]} />
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ scene 2: pull back out of the seal, Santa, crack + shockwave, warp into the light
const SEAL2 = { x: 650, y: 1318 };
const CARD2 = { x: 650, y: 980 };
const Scene2: React.FC<{ lt: number }> = ({ lt }) => {
  const pull = eOut(k01(lt, 0, 0.75)), entry = 3.2 - 2.2 * pull;
  const z = (1.05 + 0.12 * eio(lt / 6)) * (pull < 1 ? entry : 1);
  const crack = k01(lt, S2T.CRACK, 0.9), open = eio(k01(lt, S2T.OPEN, 1.0)), light = eOut(k01(lt, S2T.LIGHT, 1.6)), card = eOut(k01(lt, S2T.CARD, 1.6));
  const sk = back(k01(lt, S2T.IN, 0.8), 1.2), vel = Math.abs(k01(lt, S2T.IN, 0.8) - k01(lt - 0.05, S2T.IN, 0.8)) * 20;
  const lean = Math.sin(k01(lt, S2T.CRACK - 0.5, 1.0) * Math.PI) * 4;
  const warp = k01(lt, 5.1, 0.95), wz = 1 + 5 * eIn(warp);
  return (
    <AbsoluteFill style={{ transform: `scale(${wz})`, transformOrigin: `${CARD2.x}px ${CARD2.y}px`, filter: warp > 0.1 ? `blur(${10 * eIn(warp)}px) brightness(${1 + 0.8 * warp})` : undefined }}>
      <AbsoluteFill style={{ transform: `scale(${z})`, transformOrigin: pull < 1 ? `${SEAL2.x}px ${SEAL2.y}px` : "60% 70%", filter: pull < 1 ? `blur(${10 * (1 - pull)}px)` : undefined }}>
        <Room t={lt + 6} />
        <GodRays t={lt} x={650} y={1080} k={light * 0.9} />
        <div style={{ position: "absolute", left: 300, top: 1060, transform: "perspective(1600px) rotateX(18deg)", transformOrigin: "50% 100%" }}>
          <Envelope w={700} t={lt} crack={crack} open={open} light={light} card={card} />
        </div>
        <Img src={staticFile("santa.png")} style={{ position: "absolute", left: -60 - 700 * (1 - sk), top: 600, width: 620, transform: `rotate(${lean}deg)`, transformOrigin: "0% 100%", filter: `drop-shadow(0 20px 40px rgba(0,0,0,0.6)) ${vel > 0.3 ? `blur(${Math.min(8, vel * 4)}px)` : ""}` }} />
        {/* wax shards */}
        {crack > 0.25 && crack < 1 ? Array.from({ length: 16 }, (_, i) => {
          const k = (crack - 0.25) / 0.75, a = rnd(i * 4.4) * Math.PI * 2, d = (80 + rnd(i) * 220) * eOut(k);
          return <div key={i} style={{ position: "absolute", left: SEAL2.x + Math.cos(a) * d, top: SEAL2.y - 60 + Math.sin(a) * d * 0.7 + 300 * k * k, width: 10 + rnd(i * 2) * 14, height: 8 + rnd(i * 3) * 10, background: i % 3 ? "#d8a948" : "#9a1420",
            transform: `rotate(${k * 600 * (rnd(i) - 0.5)}deg)`, clipPath: "polygon(0 0, 100% 30%, 70% 100%, 10% 80%)", opacity: 1 - k }} />;
        }) : null}
        <Shockwave x={SEAL2.x} y={SEAL2.y - 60} t={lt} at={S2T.CRACK + 0.2} size={700} />
      </AbsoluteFill>
      <Flare x={SEAL2.x} y={SEAL2.y - 120} k={Math.sin(clamp((lt - S2T.CRACK - 0.15) / 0.8) * Math.PI)} />
      <Flare x={CARD2.x} y={CARD2.y + 60} k={0.7 * light * (1 - warp)} w={1800} tint="#ffd99a" />
      <Snow t={lt} n={70} seed={11} up={light * 1.4} />
      <Sparkles t={lt} n={30 + Math.round(light * 30)} seed={8} area={[150, 500, 800, 900]} />
      <Warp x={CARD2.x} y={CARD2.y} k={warp} />
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ scene 3: wonderland, sleigh across the moon, title, bauble swings in
const BAUBLE = { x: 540, y: 820, r: 130 };
const baubleSwing = (lt: number) => {
  const k = eOut(k01(lt, 5.9, 0.9)), y = -300 + (BAUBLE.y + 300) * k, ang = 22 * Math.exp(-(lt - 5.9) * 1.6) * Math.cos((lt - 5.9) * 5) * (lt > 5.9 ? 1 : 0);
  return { y, ang };
};
const Sleigh: React.FC<{ t: number; s: number }> = ({ t, s }) => (
  <div style={{ display: "flex", alignItems: "flex-end", gap: 0, transform: `scale(${-s}, ${s})`, transformOrigin: "50% 100%" }}>
    <svg width={190} height={110} viewBox="0 0 190 110" style={{ filter: "drop-shadow(0 0 10px rgba(255,220,140,0.9))" }}>
      <path d="M 10 80 Q 40 92 150 86 Q 176 84 184 66" stroke="#ffe7a8" strokeWidth={7} fill="none" strokeLinecap="round" />
      <path d="M 26 78 L 36 40 Q 70 28 120 36 L 150 30 L 146 76 Z" fill="#c8172a" stroke={GOLD} strokeWidth={4} />
      <circle cx={84} cy={22} r={18} fill="#c8172a" /><circle cx={84} cy={8} r={8} fill="#fff" />
      <path d="M 120 36 Q 150 10 160 30" stroke={GOLD} strokeWidth={4} fill="#7a0b13" />
    </svg>
    {[0, 1, 2, 3].map((i) => <div key={i} style={{ marginLeft: -18, marginBottom: 8 }}><Reindeer t={t} phase={i * 0.9} s={0.32} flip glow={1} /></div>)}
  </div>
);
const Scene3: React.FC<{ lt: number }> = ({ lt }) => {
  const settle = eOut(k01(lt, 0, 1.6)), drift = lt * 6;
  const sx = 1150 - 2100 * eio(k01(lt, 0.3, 3.6)), sy = 600 - 70 * Math.sin(k01(lt, 0.3, 3.6) * Math.PI) + Math.sin(lt * 6) * 6;
  const bash = k01(lt, 4.45, 0.28), sh = lt > 4.6 && lt < 5.0 ? Math.sin(lt * 90) * 10 * (1 - k01(lt, 4.6, 0.4)) : 0;
  const { y: by, ang } = baubleSwing(lt);
  return (
    <AbsoluteFill style={{ transform: `scale(${1.25 - 0.25 * settle}) translate(${sh}px, ${sh * 0.6}px)`, filter: settle < 0.95 ? `blur(${10 * (1 - settle)}px)` : undefined }}>
      <AbsoluteFill style={{ background: "linear-gradient(180deg, #071338 0%, #13307a 35%, #3d3aa0 62%, #b04a9a 84%, #f08aa0 100%)" }} />
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 60% 25% at ${40 + Math.sin(lt * 0.3) * 8}% 30%, rgba(80,255,190,0.3), transparent 70%)`, mixBlendMode: "screen" }} />
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 50% 20% at ${65 + Math.cos(lt * 0.25) * 10}% 22%, rgba(150,120,255,0.3), transparent 70%)`, mixBlendMode: "screen" }} />
      {Array.from({ length: 70 }, (_, i) => <div key={i} style={{ position: "absolute", left: rnd(i + 40) * 1080, top: rnd(i * 2 + 40) * 1100, width: 3, height: 3, borderRadius: 3, background: "#fff", opacity: 0.3 + 0.7 * Math.abs(Math.sin(lt * 2 + i)) }} />)}
      <div style={{ position: "absolute", left: 760, top: 330, width: 170, height: 170, borderRadius: 85, background: "radial-gradient(circle at 40% 40%, #fffbe8, #f6e7b8 60%, #d8c590)", boxShadow: "0 0 140px 50px rgba(255,240,200,0.35)" }} />
      {/* sleigh with a gold trail */}
      {Array.from({ length: 46 }, (_, j) => {
        const tt = lt - j * 0.045, u = k01(tt, 0.3, 3.6);
        if (u <= 0 || u >= 1 || lt > 4.6) return null;
        const x = 1150 - 2100 * eio(u) + 520, y = 600 - 70 * Math.sin(u * Math.PI) + 85 + Math.sin(tt * 6) * 6;
        return <div key={j} style={{ position: "absolute", left: x, top: y + (rnd(j) - 0.5) * 16, width: 7, height: 7, borderRadius: 7, background: j % 3 ? GOLD : "#fff", opacity: (1 - j / 46) * (1 - k01(lt, 4.0, 0.6)), boxShadow: `0 0 12px ${GOLD}` }} />;
      })}
      {lt > 0.3 && lt < 4.0 ? <div style={{ position: "absolute", left: sx, top: sy }}><Sleigh t={lt} s={1} /></div> : null}
      <svg width={1080} height={900} viewBox="0 0 1080 900" style={{ position: "absolute", left: 0, top: 1020 }}>
        <defs>
          <linearGradient id="v2h1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#dfe8ff" /><stop offset="1" stopColor="#8fa3e6" /></linearGradient>
          <linearGradient id="v2h2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor="#b8c6f4" /></linearGradient>
        </defs>
        <path d={`M 0 ${170 + drift * 0.2} Q 300 40 600 150 T 1080 120 L 1080 900 L 0 900 Z`} fill="url(#v2h1)" opacity={0.8} />
        <path d="M 0 330 Q 260 220 560 300 T 1080 260 L 1080 900 L 0 900 Z" fill="url(#v2h2)" />
      </svg>
      {[[40, 1010, 1.0], [210, 1080, 0.7], [820, 990, 1.1], [960, 1090, 0.75], [600, 1120, 0.55]].map(([x, y, s], i) => <PineTree key={i} x={x - drift * 0.4} y={y} s={s} t={lt} seed={i * 13} />)}
      <Garland t={lt} />
      {[{ x: 20, y: 1250, s: 1.25, ph: 0 }, { x: 360, y: 1360, s: 1.4, ph: 1.6 }, { x: 690, y: 1250, s: 1.25, ph: 3.1, flip: true }].map((r, i) => {
        const inK = eOut(k01(lt, 0.4 + i * 0.25, 0.9));
        return (
          <div key={i} style={{ position: "absolute", left: r.x + Math.sin(lt * 1.1 + i) * 40 + (r.flip ? 1 : -1) * 500 * (1 - inK), top: r.y, opacity: inK }}>
            <div style={{ position: "absolute", left: 60 * r.s, top: 270 * r.s, width: 220 * r.s, height: 30 * r.s, borderRadius: "50%", background: "rgba(40,50,120,0.25)", filter: "blur(6px)" }} />
            <Reindeer t={lt} phase={r.ph} s={r.s} flip={r.flip} glow={0.5 + 0.5 * Math.sin(lt * 3 + i)} />
          </div>
        );
      })}
      {/* title */}
      <Abs y={180}><Letters text="Prem & Burnie" lt={lt} at={0.7} stagger={0.045} mode="flip" letterStyle={{ fontFamily: SERIF, fontWeight: 700, fontSize: 86, ...shimmer(lt), filter: "drop-shadow(0 4px 10px rgba(0,0,0,0.7))" }} /></Abs>
      <Abs y={305}><Letters text="Invite You to Their" lt={lt} at={1.4} stagger={0.03} mode="blur" letterStyle={{ fontFamily: ITALIC, fontStyle: "italic", fontWeight: 500, fontSize: 52, color: "#fff", textShadow: "0 3px 14px rgba(0,0,0,0.7)" }} /></Abs>
      <Abs y={405} style={{ display: "flex", justifyContent: "center", ...pop(lt, 2.1, 0.5, 0.3) }}>
        <div style={{ padding: "6px 64px", background: `linear-gradient(180deg, #fff1b8, ${GOLD} 40%, ${GOLD2})`, clipPath: "polygon(0 0, 100% 0, 94% 50%, 100% 100%, 0 100%, 6% 50%)", fontFamily: SERIF, fontWeight: 800, fontSize: 70, color: DEEP }}>2026</div>
      </Abs>
      <Abs y={470}><DrawText text="Christmas" lt={lt} at={2.6} dur={1.6} size={250} h={330} t={lt} /></Abs>
      {lt > 4.3 ? (
        <Abs y={830} style={{ display: "flex", justifyContent: "center", opacity: clamp(bash * 3), transform: `scale(${2.6 - 1.6 * eOut(bash)})` }}>
          <div style={{ position: "relative" }}>
            <div style={{ position: "absolute", left: -200, top: -260, width: 800, height: 700, opacity: 0.6 }}><GodRays t={lt} x={400} y={350} k={1} size={1000} /></div>
            <div style={{ position: "relative", padding: "10px 90px", borderRadius: 16, background: `linear-gradient(180deg, #c8172a, ${RED} 50%, #6e0810)`, border: `5px solid ${GOLD}`, boxShadow: `0 0 50px rgba(255,80,80,0.6), 0 14px 30px rgba(0,0,0,0.5)`,
              fontFamily: SERIF, fontWeight: 900, fontSize: 112, letterSpacing: 10, color: CREAM, textShadow: "0 4px 0 rgba(0,0,0,0.3)" }}>BASH</div>
          </div>
        </Abs>
      ) : null}
      <Shockwave x={540} y={905} t={lt} at={4.72} size={800} color="#ffd0d0" />
      <Flare x={540} y={905} k={Math.sin(clamp((lt - 4.65) / 0.9) * Math.PI)} tint="#ff9a9a" />
      <Flare x={540} y={455} k={0.8 * Math.sin(clamp((lt - 2.1) / 0.7) * Math.PI)} />
      <Snow t={lt} n={80} seed={17} />
      <Snow t={lt} n={10} seed={23} big />
      <Sparkles t={lt} n={30} seed={13} area={[60, 150, 960, 850]} />
      {/* bauble on its string */}
      {lt > 5.9 ? (
        <div style={{ position: "absolute", left: BAUBLE.x, top: 0, width: 0, height: by, transformOrigin: "0 0", transform: `rotate(${ang}deg)` }}>
          <div style={{ position: "absolute", left: -2, top: 0, width: 4, height: by - BAUBLE.r - 26, background: `linear-gradient(180deg, ${GOLD2}, ${GOLD})` }} />
          <div style={{ position: "absolute", left: -26, top: by - BAUBLE.r - 34, width: 52, height: 36, borderRadius: 8, background: `linear-gradient(90deg, ${GOLD2}, #fff1b8, ${GOLD2})` }} />
          <div style={{ position: "absolute", left: -BAUBLE.r, top: by - BAUBLE.r, width: BAUBLE.r * 2, height: BAUBLE.r * 2, borderRadius: "50%",
            background: "radial-gradient(circle at 35% 30%, #ff8a96 0%, #d4162c 30%, #8a0714 70%, #3e0208 100%)", boxShadow: `0 0 50px rgba(255,60,80,0.5)` }} />
        </div>
      ) : null}
    </AbsoluteFill>
  );
};
// the glossy sphere drawn over the live hall during the bauble dive
const BaubleGloss: React.FC<{ x: number; y: number; r: number; o: number }> = ({ x, y, r, o }) => (
  <div style={{ position: "absolute", left: x - r, top: y - r, width: r * 2, height: r * 2, borderRadius: "50%", opacity: o, pointerEvents: "none",
    background: "radial-gradient(circle at 34% 28%, rgba(255,255,255,0.85) 0%, rgba(255,255,255,0.25) 12%, transparent 26%), radial-gradient(circle at 50% 50%, transparent 55%, rgba(120,0,20,0.55) 85%, rgba(60,0,10,0.9) 100%)",
    boxShadow: `inset 0 0 ${r * 0.25}px rgba(255,200,200,0.4), 0 0 ${r * 0.4}px rgba(255,80,100,0.4)` }} />
);

// ------------------------------------------------------------------ scene 4: hall, ornate date card with rolling numbers and a clock
const Scene4: React.FC<{ lt: number }> = ({ lt }) => {
  const glide = 1 + 0.16 * eio((lt + 1) / 9.4);
  const wave = Math.sin(lt * 6) * 5 * k01(lt, 2.8, 0.6) * (1 - k01(lt, 6.8, 0.8));
  const frame = eio(k01(lt, 0.8, 0.9)), fill = eOut(k01(lt, 1.2, 0.5));
  return (
    <AbsoluteFill style={{ background: "#2a0d08" }}>
      <AbsoluteFill style={{ transform: `scale(${glide})`, transformOrigin: "50% 30%" }}>
        <Img src={staticFile("hall.jpg")} style={{ position: "absolute", left: -500, top: -100, width: 2080, height: 2120, objectFit: "cover", filter: "blur(14px) saturate(1.3) brightness(0.75)" }} />
      </AbsoluteFill>
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(40,10,5,0.2) 0%, rgba(60,10,8,0.35) 50%, rgba(25,4,3,0.85) 100%)" }} />
      <div style={{ transform: `translateY(${lt * -14}px)` }}><Bokeh t={lt} n={20} seed={31} y0={0} h={1300} blur={10} /></div>
      <Abs y={140}><Letters text="Save the Date" lt={lt} at={0.25} stagger={0.05} mode="blur" letterStyle={{ fontFamily: SCRIPT, fontSize: 140, lineHeight: 1.1, ...shimmer(lt), filter: "drop-shadow(0 6px 14px rgba(0,0,0,0.7))" }} /></Abs>
      <div style={{ position: "absolute", left: 40, top: 360, width: 1000, height: 357, borderRadius: 26, overflow: "hidden", border: `5px solid ${GOLD}`, boxShadow: `0 0 50px rgba(255,200,100,0.35), 0 20px 50px rgba(0,0,0,0.6)` }}>
        <Img src={staticFile("hall.jpg")} style={{ width: "100%", height: "100%", objectFit: "cover", transform: `scale(${1.04 + 0.14 * eio((lt + 1) / 9.4)}) translateX(${-lt * 5}px)` }} />
        <AbsoluteFill style={{ background: `linear-gradient(110deg, transparent 35%, rgba(255,240,200,0.25) 48%, transparent 60%)`, transform: `translateX(${-1200 + ((lt * 500) % 2600)}px)` }} />
      </div>
      {/* fairy lights around the hall window */}
      {Array.from({ length: 34 }, (_, i) => {
        const u = i / 34, per = 2 * (1000 + 357), d = u * per;
        const [x, y] = d < 1000 ? [40 + d, 360] : d < 1357 ? [1040, 360 + d - 1000] : d < 2357 ? [1040 - (d - 1357), 717] : [40, 717 - (d - 2357)];
        const c = ["#ffd35a", "#ff4d4d", "#6affb0", "#7ac8ff"][i % 4], on = 0.3 + 0.7 * Math.max(0, Math.sin(lt * 5 - i * 0.6));
        return <div key={i} style={{ position: "absolute", left: x - 7, top: y - 7, width: 14, height: 14, borderRadius: 7, background: c, opacity: on, boxShadow: `0 0 14px ${c}` }} />;
      })}
      <Img src={staticFile("tree.png")} style={{ position: "absolute", right: -60, top: 1010, width: 400, filter: "drop-shadow(0 0 30px rgba(255,200,100,0.4))" }} />
      {/* ornate card: frame draws on, then fills */}
      <div style={{ position: "absolute", left: 90, top: 800, width: 900, height: 420 }}>
        <div style={{ position: "absolute", inset: 0, borderRadius: 40, background: `linear-gradient(170deg, #fffaf0, ${CREAM} 60%, #f2e2bf)`, opacity: fill, boxShadow: `0 24px 60px rgba(0,0,0,${0.55 * fill})` }} />
        <svg width={900} height={420} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
          <rect x={6} y={6} width={888} height={408} rx={36} fill="none" stroke={GOLD2} strokeWidth={6} strokeDasharray={2700} strokeDashoffset={2700 * (1 - frame)} />
          <rect x={22} y={22} width={856} height={376} rx={26} fill="none" stroke={GOLD} strokeWidth={2.5} strokeDasharray={2600} strokeDashoffset={2600 * (1 - eio(k01(lt, 1.0, 0.9)))} />
          {[[40, 40], [860, 40], [40, 380], [860, 380]].map(([x, y], i) => <path key={i} d="M -14 0 L 0 -14 L 14 0 L 0 14 Z" transform={`translate(${x} ${y}) scale(${eOut(k01(lt, 1.5 + i * 0.08, 0.3))})`} fill={GOLD} />)}
        </svg>
        <div style={{ position: "absolute", left: 330, top: -62, ...pop(lt, 1.6, 0.5, 0.2) }}><Bow /></div>
        <div style={{ position: "absolute", left: 0, right: 0, top: 70, textAlign: "center", fontFamily: SERIF, fontWeight: 800, fontSize: 84, color: "#7d0a14", lineHeight: 1.05, opacity: clamp(k01(lt, 1.5, 0.3) * 2) }}>
          <Roll lt={lt} at={1.5} to={25} /><sup style={{ fontSize: 40 }}>th</sup>{" "}
          <span style={{ display: "inline-flex" }}><Letters text="December" lt={lt} at={1.9} stagger={0.035} mode="flip" /></span>
        </div>
        <div style={{ position: "absolute", left: 0, right: 0, top: 165, textAlign: "center", fontFamily: SERIF, fontWeight: 800, fontSize: 84, color: "#7d0a14" }}>
          <Letters text="2026" lt={lt} at={2.3} stagger={0.06} mode="drop" />
        </div>
        <div style={{ position: "absolute", left: 0, right: 0, top: 285, display: "flex", justifyContent: "center", ...pop(lt, 2.8, 0.5, 0.3) }}>
          <div style={{ display: "flex", alignItems: "center", gap: 18, padding: "10px 40px 10px 14px", borderRadius: 999, background: `linear-gradient(180deg, #c8172a, ${RED} 55%, #6e0810)`, border: `4px solid ${GOLD}`, fontFamily: SERIF, fontWeight: 800, fontSize: 50, letterSpacing: 3, color: "#ffe9a8" }}>
            <Clock lt={lt} at={2.9} size={70} />7 PM ONWARDS
          </div>
        </div>
      </div>
      <Lantern t={lt} x={600} y={1560} s={1.05} />
      <Img src={staticFile("santa.png")} style={{ position: "absolute", left: -50 - 600 * (1 - back(k01(lt, 2.0, 0.9), 1.2)), top: 1230, width: 560, transform: `rotate(${wave}deg) translateY(${Math.sin(lt * 3) * 6}px)`, transformOrigin: "10% 100%", filter: "drop-shadow(0 20px 40px rgba(0,0,0,0.6))" }} />
      {lt > 3.0 ? <Abs x={260} y={1250} w={440} style={{ opacity: 1 - k01(lt, 7.2, 0.5) }}><Letters text="Ho Ho Ho!" lt={lt} at={3.1} stagger={0.07} mode="bounce" letterStyle={{ fontFamily: SCRIPT, fontSize: 86, ...shimmer(lt), filter: "drop-shadow(0 4px 10px #000)" }} /></Abs> : null}
      <Flare x={540} y={1100} k={0.6 * Math.sin(clamp((lt - 2.8) / 0.8) * Math.PI)} />
      <Snow t={lt} n={70} seed={41} />
      <Sparkles t={lt} n={22} seed={33} area={[80, 760, 920, 520]} />
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ scene 5: map route + pin drop, elevator to the 7th floor, poster reveal with fireworks
const PIN = { x: 60 + 700, y: 330 + 170 };
const Scene5: React.FC<{ lt: number }> = ({ lt }) => {
  const P = 3.4, out = eio(k01(lt, P - 0.25, 0.7)), pk = back(k01(lt, P, 1.0), 1.1), iris = eio(k01(lt, P, 0.9));
  const route = eio(k01(lt, 0.4, 1.0)), pinK = k01(lt, 1.3, 0.5), floor = Math.min(7, 1 + Math.floor(6 * eio(k01(lt, 1.9, 0.9))));
  return (
    <AbsoluteFill style={{ background: "radial-gradient(ellipse 85% 60% at 50% 40%, #8a1220 0%, #4a0610 55%, #22020a 100%)" }}>
      <Bokeh t={lt} n={22} seed={51} />
      <GodRays t={lt} x={540} y={900} k={0.3 + 0.4 * pk * (lt > P ? 1 : 0)} size={2600} />
      <AbsoluteFill style={{ opacity: 1 - out, transform: `scale(${1 - 0.3 * out})`, filter: out > 0.05 ? `blur(${10 * out}px)` : undefined }}>
        <Abs y={150}><Letters text="Venue" lt={lt} at={0.1} stagger={0.06} mode="blur" letterStyle={{ fontFamily: SCRIPT, fontSize: 130, lineHeight: 1.1, ...shimmer(lt), filter: "drop-shadow(0 4px 10px rgba(0,0,0,0.6))" }} /></Abs>
        {/* stylised map */}
        <div style={{ position: "absolute", left: 60, top: 330, width: 960, height: 380, borderRadius: 28, overflow: "hidden", border: `3px solid ${GOLD}88`, background: "linear-gradient(160deg, #1b1430, #2a0f2a)", ...rise(lt, 0.15, 0.5, 40) }}>
          <svg width={960} height={380}>
            {Array.from({ length: 9 }, (_, i) => <line key={`v${i}`} x1={i * 120 + 20} y1={0} x2={i * 120 - 40} y2={380} stroke="rgba(255,255,255,0.07)" strokeWidth={10} />)}
            {Array.from({ length: 5 }, (_, i) => <line key={`h${i}`} x1={0} y1={i * 90 + 30} x2={960} y2={i * 90 + 10} stroke="rgba(255,255,255,0.07)" strokeWidth={10} />)}
            <path d="M -20 300 C 200 280 380 120 560 160 S 860 120 990 60" stroke="rgba(255,215,130,0.35)" strokeWidth={26} fill="none" />
            <text x={300} y={232} fill="rgba(255,230,180,0.75)" fontFamily={SERIF} fontWeight={700} fontSize={22} letterSpacing={4} transform="rotate(-22 300 232)">SAKCHI HIGHWAY</text>
            <path d="M 80 360 C 200 330 260 260 400 250 S 620 200 700 170" stroke={GOLD} strokeWidth={8} fill="none" strokeLinecap="round" strokeDasharray="18 16" strokeDashoffset={0} style={{ filter: `drop-shadow(0 0 8px ${GOLD})` }}
              pathLength={1000} />
            <rect x={0} y={0} width={960} height={380} fill="url(#none)" />
          </svg>
          {/* mask the dashed route so it draws on */}
          <div style={{ position: "absolute", left: 80 + 640 * route, top: 0, right: 0, bottom: 0, background: "linear-gradient(160deg, #1b1430, #2a0f2a)", clipPath: "polygon(0 0, 100% 0, 100% 100%, 0 100%)", opacity: route < 1 ? 1 : 0, maskImage: "linear-gradient(90deg, transparent, black 30px)", WebkitMaskImage: "linear-gradient(90deg, transparent, black 30px)" }} />
          {pinK > 0 ? [0, 1, 2].map((i) => { const k = k01(lt, 1.7 + i * 0.25, 1.0); return k > 0 && k < 1 ? <div key={i} style={{ position: "absolute", left: 700 - 90 * k, top: 170 - 30 * k, width: 180 * k, height: 60 * k, borderRadius: "50%", border: `3px solid ${GOLD}`, opacity: 1 - k }} /> : null; }) : null}
        </div>
        {pinK > 0 ? (
          <div style={{ position: "absolute", left: PIN.x - 40, top: PIN.y - 104 - 400 * (1 - back(pinK, 1.4)), width: 80, height: 104, opacity: clamp(pinK * 4), filter: `drop-shadow(0 0 16px ${GOLD})` }}>
            <svg width={80} height={104} viewBox="0 0 24 32"><path d="M12 0C5.4 0 0 5.3 0 11.8 0 20.6 12 32 12 32s12-11.4 12-20.2C24 5.3 18.6 0 12 0z" fill={GOLD} /><circle cx={12} cy={12} r={5} fill={RED} /></svg>
          </div>
        ) : null}
        <Abs x={50} y={760} w={980} style={pop(lt, 0.9, 0.55, 0.5)}>
          <div style={{ padding: "26px 20px", borderRadius: 30, background: `linear-gradient(180deg, #c3162a, ${RED} 50%, #6e0810)`, border: `5px solid ${GOLD}`, boxShadow: "0 20px 50px rgba(0,0,0,0.5)", textAlign: "center",
            fontFamily: SERIF, fontWeight: 800, fontSize: 58, color: "#fff", lineHeight: 1.1, position: "relative", overflow: "hidden" }}>
            Hotel Dayal International
            <AbsoluteFill style={{ background: "linear-gradient(110deg, transparent 40%, rgba(255,240,200,0.35) 50%, transparent 60%)", transform: `translateX(${-1200 + ((lt - 1.2) * 1200) % 3000}px)` }} />
          </div>
        </Abs>
        <Abs y={960} style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 28, ...pop(lt, 1.7, 0.5, 0.3) }}>
          <div style={{ width: 120, height: 120, borderRadius: 18, background: "#120a0a", border: `4px solid ${GOLD2}`, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", boxShadow: "inset 0 0 20px rgba(0,0,0,0.8)" }}>
            <div style={{ fontFamily: SERIF, fontSize: 22, color: GOLD, lineHeight: 1 }}>{floor < 7 ? "▲" : "●"}</div>
            <div style={{ fontFamily: SERIF, fontWeight: 900, fontSize: 64, lineHeight: 1, color: floor === 7 ? "#ffd35a" : "#ff6a5a", textShadow: `0 0 14px ${floor === 7 ? GOLD : "#ff3a2a"}` }}>{floor}</div>
          </div>
          <div style={{ padding: "10px 70px", background: `linear-gradient(180deg, #fff1b8, ${GOLD} 40%, ${GOLD2})`, clipPath: "polygon(0 0, 100% 0, 94% 50%, 100% 100%, 0 100%, 6% 50%)", fontFamily: SERIF, fontWeight: 800, fontSize: 64, color: DEEP, transform: floor === 7 ? `scale(${1 + 0.08 * Math.sin(clamp((lt - 2.8) / 0.3) * Math.PI)})` : "none" }}>7<sup style={{ fontSize: 30 }}>th</sup> Floor</div>
        </Abs>
        <Abs y={1130} style={{ textAlign: "center", ...rise(lt, 2.2, 0.6, 30) }}>
          <div style={{ fontFamily: SERIF, fontWeight: 600, fontSize: 40, color: CREAM, lineHeight: 1.5 }}>112, S.N.P. Area, Aambagan,<br />Sakchi Highway, Jamshedpur – 831001</div>
        </Abs>
      </AbsoluteFill>
      <Fireworks t={lt} x={200} y={260} at={P + 0.5} color="#ffd35a" />
      <Fireworks t={lt} x={880} y={220} at={P + 0.9} color="#ff4d6a" />
      <Fireworks t={lt} x={540} y={140} at={P + 1.4} color="#7affc0" n={50} r={340} />
      <Fireworks t={lt} x={160} y={1650} at={P + 1.9} color="#9ad0ff" r={260} />
      <Fireworks t={lt} x={920} y={1600} at={P + 2.2} color="#ffd35a" r={260} />
      {lt > P - 0.1 ? (
        <div style={{ position: "absolute", left: 90, top: 300, width: 900, perspective: 1600, opacity: clamp(k01(lt, P, 0.25) * 2) }}>
          <div style={{ transform: `scale(${0.6 + 0.4 * pk}) rotateX(${22 * (1 - eOut(k01(lt, P, 1.0)))}deg) rotateY(${-14 * (1 - eOut(k01(lt, P, 1.0)))}deg)`, transformOrigin: "50% 50%",
            clipPath: `circle(${iris * 120}% at 50% 50%)` }}>
            <div style={{ position: "relative", padding: 12, borderRadius: 22, background: `linear-gradient(150deg, #fff1b8, ${GOLD} 30%, ${GOLD2} 60%, #fff0b8)`, boxShadow: `0 0 80px rgba(255,200,100,0.6), 0 30px 60px rgba(0,0,0,0.6)` }}>
              <Img src={staticFile("poster.jpg")} style={{ display: "block", width: "100%", borderRadius: 12 }} />
              <div style={{ position: "absolute", inset: 12, borderRadius: 12, overflow: "hidden" }}>
                <AbsoluteFill style={{ background: "linear-gradient(110deg, transparent 38%, rgba(255,250,225,0.5) 50%, transparent 62%)", transform: `translateX(${-1300 + ((lt - P - 0.7) * 1100) % 3000}px)`, mixBlendMode: "overlay" }} />
              </div>
            </div>
          </div>
        </div>
      ) : null}
      <Flare x={540} y={800} k={Math.sin(clamp((lt - P - 0.2) / 1.0) * Math.PI)} w={1900} tint="#ffd99a" />
      {lt > P + 1.0 ? <Abs y={1290}><DrawText text="See you there!" lt={lt} at={P + 1.0} dur={1.3} size={130} h={200} t={lt} /></Abs> : null}
      {lt > P + 1.9 ? <Abs y={1500}><Letters text="— PREM & BURNIE —" lt={lt} at={P + 1.9} stagger={0.03} mode="flip" letterStyle={{ fontFamily: SERIF, fontWeight: 700, fontSize: 36, letterSpacing: 8, color: CREAM }} /></Abs> : null}
      {Array.from({ length: 36 }, (_, i) => {
        const k = k01(lt, P + 0.15 + (i % 6) * 0.03, 1.5);
        if (k <= 0 || k >= 1) return null;
        const a = (i / 36) * Math.PI * 2, r = 140 + 600 * eOut(k);
        return <div key={i} style={{ position: "absolute", left: 540 + Math.cos(a) * r, top: 870 + Math.sin(a) * r * 1.1 + k * k * 200, width: 16, height: i % 2 ? 16 : 8, borderRadius: i % 3 ? 3 : 8, background: [GOLD, "#fff", "#ff4d5e", "#6affb0"][i % 4], opacity: 1 - k, transform: `rotate(${k * 500 + i * 40}deg)` }} />;
      })}
      <Snow t={lt} n={70} seed={61} />
      <Sparkles t={lt} n={30} seed={63} />
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ compositor
const SFX: { at: number; f: string; vol: number }[] = [
  { at: 0.05, f: "whoosh-soft", vol: 0.25 }, { at: 1.5, f: "sparkle", vol: 0.2 }, { at: 2.0, f: "swoosh-reverse", vol: 0.15 },
  { at: S[1] - 0.8, f: "whoosh-deep", vol: 0.45 }, { at: S[1] - 0.02, f: "boom-hit", vol: 0.3 }, { at: S[1], f: "sparkle", vol: 0.3 },
  { at: S[1] + 0.3, f: "whoosh-fast", vol: 0.3 }, { at: S[1] + S2T.CRACK, f: "crack", vol: 0.75 }, { at: S[1] + S2T.CRACK + 0.15, f: "boom-hit", vol: 0.3 },
  { at: S[1] + S2T.OPEN, f: "swoosh-reverse", vol: 0.3 }, { at: S[1] + S2T.LIGHT, f: "sparkle", vol: 0.35 }, { at: S[1] + 4.9, f: "riser", vol: 0.35 }, { at: S[2] - 0.6, f: "whoosh-deep", vol: 0.45 },
  { at: S[2] - 0.05, f: "boom-hit", vol: 0.5 }, { at: S[2], f: "bell", vol: 0.35 }, { at: S[2] + 0.1, f: "sparkle", vol: 0.4 },
  { at: S[2] + 0.4, f: "whoosh-soft", vol: 0.3 }, { at: S[2] + 0.8, f: "sparkle", vol: 0.25 }, { at: S[2] + 2.1, f: "ding", vol: 0.25 }, { at: S[2] + 2.6, f: "swoosh-reverse", vol: 0.25 },
  { at: S[2] + 4.45, f: "whoosh-fast", vol: 0.35 }, { at: S[2] + 4.7, f: "boom-hit", vol: 0.55 }, { at: S[2] + 4.72, f: "ding", vol: 0.25 },
  { at: S[2] + 5.9, f: "whoosh-soft", vol: 0.35 }, { at: S[2] + 6.6, f: "bell", vol: 0.25 }, { at: S[3] - 0.8, f: "whoosh-deep", vol: 0.5 }, { at: S[3] + 0.3, f: "sparkle", vol: 0.35 },
  { at: S[3] + 0.8, f: "swoosh-reverse", vol: 0.25 }, { at: S[3] + 1.5, f: "ding", vol: 0.25 }, { at: S[3] + 2.9, f: "ding", vol: 0.2 }, { at: S[3] + 3.1, f: "bell", vol: 0.2 },
  { at: S[4] - 0.45, f: "whoosh-fast", vol: 0.5 }, { at: S[4] + 0.1, f: "boom-hit", vol: 0.25 }, { at: S[4] + 0.4, f: "swoosh-reverse", vol: 0.25 }, { at: S[4] + 1.6, f: "ding", vol: 0.25 }, { at: S[4] + 2.8, f: "ding", vol: 0.35 },
  { at: S[4] + 3.3, f: "whoosh-deep", vol: 0.35 }, { at: S[4] + 3.45, f: "boom-hit", vol: 0.35 }, { at: S[4] + 3.5, f: "sparkle", vol: 0.45 },
  { at: S[4] + 3.9, f: "boom-hit", vol: 0.2 }, { at: S[4] + 4.3, f: "boom-hit", vol: 0.18 }, { at: S[4] + 4.8, f: "boom-hit", vol: 0.2 }, { at: S[4] + 5.3, f: "boom-hit", vol: 0.15 }, { at: S[4] + 4.4, f: "bell", vol: 0.3 },
];

export const InviteV2: React.FC = () => {
  const frame = useCurrentFrame(), t = frame / FPS;
  const layers: React.ReactNode[] = [];
  if (t < S[1] + 0.05) layers.push(<AbsoluteFill key="1"><Scene1 lt={t} /></AbsoluteFill>);
  if (t >= S[1] && t < S[2] + 0.2) layers.push(<AbsoluteFill key="2"><Scene2 lt={t - S[1]} /></AbsoluteFill>);
  // bauble dive: S3 zooms into the bauble, S4 lives inside it and grows to fill the frame
  const D0 = S[3] - 0.75, D1 = S[3] + 0.35, dz = 1 + 11 * eIn(k01(t, D0, D1 - D0));
  const sw = baubleSwing(t - S[2]), bx = BAUBLE.x + Math.sin((sw.ang * Math.PI) / 180) * -(sw.y), by = Math.cos((sw.ang * Math.PI) / 180) * sw.y;
  if (t >= S[2] && t < D1) layers.push(<AbsoluteFill key="3" style={{ transform: `scale(${dz})`, transformOrigin: `${bx}px ${by}px` }}><Scene3 lt={t - S[2]} /></AbsoluteFill>);
  if (t >= D0 && t < S[4] + 0.2) {
    const inB = t < D1, r = BAUBLE.r * dz, s4 = inB ? 0.4 + 0.6 * eIn(k01(t, D0, D1 - D0)) : 1;
    const c = eio(k01(t, S[4] - 0.45, 0.6));
    layers.push(
      <AbsoluteFill key="4" style={{ clipPath: inB ? `circle(${r}px at ${bx}px ${by}px)` : undefined, perspective: 2200 }}>
        <AbsoluteFill style={{ transform: inB ? `scale(${s4})` : `rotateY(${-90 * c}deg)`, transformOrigin: inB ? `${bx}px ${by}px` : "50% 50% -540px", filter: c > 0 ? `brightness(${1 - 0.6 * c})` : undefined }}>
          <Scene4 lt={t - S[3]} />
        </AbsoluteFill>
      </AbsoluteFill>,
    );
    if (inB) layers.push(<BaubleGloss key="gloss" x={bx} y={by} r={r} o={1 - k01(dz, 2, 3)} />);
  }
  if (t >= S[4] - 0.45) {
    const c = eio(k01(t, S[4] - 0.45, 0.6));
    layers.push(<AbsoluteFill key="5" style={{ perspective: 2200 }}><AbsoluteFill style={{ transform: c < 1 ? `rotateY(${90 * (1 - c)}deg)` : undefined, transformOrigin: "50% 50% -540px", filter: c < 1 ? `brightness(${0.4 + 0.6 * c})` : undefined }}><Scene5 lt={t - S[4]} /></AbsoluteFill></AbsoluteFill>);
  }
  const flash1 = Math.sin(clamp((t - (S[1] - 0.12)) / 0.3) * Math.PI);
  const burst = Math.sin(clamp((t - (S[2] - 0.4)) / 0.95) * Math.PI);
  const leak = Math.sin(clamp((t - (S[4] - 0.5)) / 0.8) * Math.PI);
  const bar = 120 * (1 - eio(k01(t, S[2] - 0.2, 0.8)));
  const shake = (at: number, amp: number) => (t > at && t < at + 0.35 ? Math.sin(t * 95) * amp * (1 - (t - at) / 0.35) : 0);
  const sh = shake(S[1] + S2T.CRACK + 0.15, 12) + shake(S[2] + 4.7, 14) + shake(S[4] + 3.45, 8);
  return (
    <AbsoluteFill style={{ background: "#120604", overflow: "hidden" }}>
      <Fonts />
      <AbsoluteFill style={{ transform: sh ? `translate(${sh}px, ${sh * 0.7}px)` : undefined }}>{layers}</AbsoluteFill>
      {flash1 > 0 ? <AbsoluteFill style={{ background: `radial-gradient(circle at ${SEAL1.x}px ${SEAL1.y}px, #fff8e0, ${GOLD} 40%, transparent 80%)`, opacity: flash1 }} /> : null}
      {burst > 0 ? <AbsoluteFill style={{ background: `radial-gradient(circle at ${CARD2.x}px ${CARD2.y}px, #fffef5 0%, #ffe9a0 ${20 + 50 * burst}%, rgba(255,200,90,${0.6 * burst}) ${50 + 40 * burst}%, transparent 100%)`, opacity: burst }} /> : null}
      {leak > 0 ? <AbsoluteFill style={{ background: "linear-gradient(100deg, transparent 15%, rgba(255,150,70,0.6) 40%, rgba(255,240,200,0.9) 50%, rgba(255,90,120,0.55) 62%, transparent 85%)", opacity: leak, transform: `translateX(${(t - S[4]) * 900}px)`, mixBlendMode: "screen" }} /> : null}
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 80% 70% at 50% 50%, transparent 55%, rgba(0,0,0,0.45) 100%)", pointerEvents: "none" }} />
      <Grain frame={frame} />
      {bar > 0.5 ? <><div style={{ position: "absolute", left: 0, right: 0, top: 0, height: bar, background: "#000" }} /><div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: bar, background: "#000" }} /></> : null}
      <AbsoluteFill style={{ background: "#000", opacity: k01(t, END - 0.6, 0.6) }} />
      <Audio src={staticFile("music.mp3")} volume={0.9} />
      {SFX.map((c, i) => <Sequence key={i} from={Math.max(0, Math.round(c.at * FPS))}><Audio src={staticFile(`sfx/${c.f}.wav`)} volume={c.vol} /></Sequence>)}
    </AbsoluteFill>
  );
};
