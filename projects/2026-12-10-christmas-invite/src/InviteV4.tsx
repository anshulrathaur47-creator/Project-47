import React from "react";
import { AbsoluteFill, Audio, Img, Sequence, staticFile, useCurrentFrame } from "remotion";
import { Bokeh, Fonts, GOLD, GOLD2, GodRays, SCRIPT, SERIF, Snow, Sparkles, back, clamp, eOut, eio, k01, rnd } from "./Invite";

// v4: "Santa & the magic envelope" short from the user's script, in the warm cinematic look of v1.
// Music = only the user's Jingle Bells track (0 -> 13.12 s, then again from 4.39 s to its end; see v4/make_music.py).
export const FPS4 = 30;
export const END4 = 30.68;
const eIn = (x: number) => clamp(x) ** 3;
const T = { FEET: 2.2, ENV: 4.38, HANDS: 5.6, OPEN: 6.7, GLOBE: 8.64, CLOSE: 11.6, LOOK: 14.9, DATE: 17.37, END: 26.51 };
const TRACK_BEATS = [0.58, 1.11, 1.65, 2.21, 2.76, 3.3, 3.83, 4.39, 4.92, 5.48, 6.04, 6.57, 7.11, 7.66, 8.2, 8.75, 9.29, 9.85, 10.38, 10.94, 11.47, 12.03, 12.56, 13.12, 13.65, 14.21, 14.74, 15.3, 15.84, 16.39, 16.95, 17.48];
const BEATS = [...TRACK_BEATS.filter((b) => b < 13.12), ...TRACK_BEATS.filter((b) => b >= 4.39).map((b) => b - 4.39 + 13.12)];
const SKIN = "#f3c6a5", COAT = "#c8102e", COAT_D = "#8e0a20", FUR = "#fbf7f0";
const LIGHTS = ["#ff4d4d", "#ffd35a", "#5dff9e", "#5ab8ff", "#ff7ad9"];

// ------------------------------------------------------------------ sky + village
const Sky: React.FC<{ t: number; dusk?: number }> = ({ t, dusk = 0 }) => (
  <AbsoluteFill style={{ background: `linear-gradient(180deg, #171a63 0%, #33309a ${28 - dusk * 6}%, #7a3fa8 52%, #d0609a 70%, #ff9a7c 84%, #ffc49a 100%)` }}>
    {Array.from({ length: 60 }, (_, i) => <div key={i} style={{ position: "absolute", left: rnd(i + 3) * 1080, top: rnd(i * 2 + 3) * 760, width: 3, height: 3, borderRadius: 3, background: "#fff", opacity: 0.25 + 0.6 * Math.abs(Math.sin(t * 1.5 + i)) }} />)}
  </AbsoluteFill>
);
const House: React.FC<{ w: number; body: string; roof: string; t: number; seed: number; lit?: number }> = ({ w, body, roof, t, seed, lit = 1 }) => {
  const h = w * 1.15, id = `hb${seed}`;
  return (
    <svg width={w} height={h} viewBox="0 0 200 230" style={{ overflow: "visible" }}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={body} /><stop offset="1" stopColor="#000" stopOpacity={0.35} /></linearGradient>
        <linearGradient id={`${id}w`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff2b8" /><stop offset="1" stopColor="#ffa040" /></linearGradient>
      </defs>
      <rect x={140} y={22} width={24} height={60} fill="#6b3b33" />
      {[0, 1, 2].map((k) => { const p = ((t * 0.35 + k / 3 + seed * 0.13) % 1); return <circle key={k} cx={152 + Math.sin(p * 6 + seed) * 10 + p * 18} cy={14 - p * 90} r={8 + p * 16} fill="#d8d4ee" opacity={0.45 * (1 - p)} />; })}
      <rect x={136} y={14} width={32} height={12} rx={5} fill="#fff" />
      <rect x={18} y={98} width={164} height={132} fill={body} />
      <rect x={18} y={98} width={164} height={132} fill={`url(#${id})`} />
      <polygon points="0,104 100,20 200,104" fill={roof} />
      <path d="M -6 106 L 100 16 L 206 106 Q 196 116 186 108 Q 176 118 164 108 Q 150 120 138 108 Q 124 118 112 108 Q 98 120 86 108 Q 72 118 60 108 Q 46 120 34 108 Q 20 118 8 108 Q 0 114 -6 106 Z" fill="#f4f6ff" />
      <path d="M 100 16 L 206 106 Q 196 116 186 108 L 100 34 Z" fill="#c7d0f4" opacity={0.7} />
      {[[40, 128], [124, 128]].map(([x, y], i) => (
        <g key={i}>
          <rect x={x - 6} y={y - 6} width={48} height={52} rx={4} fill="#fff6d6" opacity={0.25 * lit} />
          <rect x={x} y={y} width={36} height={40} rx={3} fill={lit > 0.5 ? `url(#${id}w)` : "#2c2a5a"} />
          <path d={`M ${x + 18} ${y} V ${y + 40} M ${x} ${y + 20} H ${x + 36}`} stroke="#5b3a2a" strokeWidth={3} />
          <rect x={x - 4} y={y + 38} width={44} height={6} rx={3} fill="#fff" />
        </g>
      ))}
      <rect x={86} y={170} width={30} height={60} rx={4} fill="#5b2a1e" />
      <circle cx={101} cy={186} r={11} fill="none" stroke="#1f7a3a" strokeWidth={6} /><circle cx={101} cy={178} r={3} fill="#e11" />
      {Array.from({ length: 13 }, (_, i) => {
        const u = i / 12, x = u < 0.5 ? 6 + u * 2 * 94 : 100 + (u - 0.5) * 2 * 94, y = u < 0.5 ? 108 - u * 2 * 82 : 26 + (u - 0.5) * 2 * 82;
        const c = LIGHTS[(i + seed) % 5], on = 0.35 + 0.65 * Math.max(0, Math.sin(t * 4 + i * 1.3 + seed));
        return <circle key={i} cx={x} cy={y + 6} r={4} fill={c} opacity={on} style={{ filter: `drop-shadow(0 0 4px ${c})` }} />;
      })}
    </svg>
  );
};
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
const Lamp: React.FC<{ h: number; t: number }> = ({ h, t }) => (
  <div style={{ position: "relative", width: 40, height: h }}>
    <div style={{ position: "absolute", left: -160, top: -150, width: 360, height: 360, borderRadius: "50%", background: "radial-gradient(circle, rgba(255,214,140,0.55), rgba(255,170,80,0.15) 40%, transparent 70%)", opacity: 0.9 + 0.1 * Math.sin(t * 9) }} />
    <div style={{ position: "absolute", left: 16, top: 30, width: 8, height: h - 30, background: "linear-gradient(90deg, #2a2440, #57507a)" }} />
    <div style={{ position: "absolute", left: 0, top: 0, width: 40, height: 46, borderRadius: "8px 8px 4px 4px", background: "radial-gradient(circle at 50% 60%, #fff8d8, #ffc062 60%, #b5762a)", border: "4px solid #2a2440" }} />
    <div style={{ position: "absolute", left: -4, top: -8, width: 48, height: 12, borderRadius: 6, background: "#fff" }} />
  </div>
);
const HOUSES = [{ x: -80, w: 470, body: "#b8432f", roof: "#5a2d2d" }, { x: 410, w: 430, body: "#2f7f86", roof: "#1f4250" }, { x: 860, w: 500, body: "#d39b2a", roof: "#6b4a1a" }, { x: 1390, w: 450, body: "#7a3f8a", roof: "#3a1f48" }, { x: 1860, w: 480, body: "#3f6fb0", roof: "#203a66" }];
const Village: React.FC<{ t: number; camX: number; ground?: number }> = ({ t, camX, ground = 1420 }) => (
  <AbsoluteFill>
    <Sky t={t} />
    <div style={{ position: "absolute", left: 760, top: 300, width: 150, height: 150, borderRadius: 75, background: "radial-gradient(circle at 40% 40%, #fffdf2, #ffeec0 70%, #f1d79a)", boxShadow: "0 0 120px 40px rgba(255,236,200,0.35)" }} />
    <svg width={2400} height={500} style={{ position: "absolute", left: -camX * 0.25 - 200, top: ground - 420 }}>
      <path d="M 0 300 Q 300 160 600 260 T 1200 230 T 1800 250 T 2400 220 L 2400 500 L 0 500 Z" fill="#4a3f9e" />
      <path d="M 0 300 Q 300 160 600 260 T 1200 230 T 1800 250 T 2400 220" stroke="#e8ecff" strokeWidth={10} fill="none" opacity={0.8} />
    </svg>
    <div style={{ position: "absolute", left: -camX * 0.5, top: 0 }}>
      {Array.from({ length: 14 }, (_, i) => {
        const w = 120 + rnd(i * 7) * 70, x = i * 190 - 100, h = w * 0.9;
        return (
          <div key={i} style={{ position: "absolute", left: x, top: ground - 170 - h * 0.5 + rnd(i) * 30, width: w, height: h }}>
            <div style={{ position: "absolute", left: 0, top: h * 0.35, width: w, height: h * 0.65, background: "#3b3290" }} />
            <div style={{ position: "absolute", left: -8, top: 0, width: w + 16, height: h * 0.4, background: "#e8ecff", clipPath: "polygon(50% 0, 100% 100%, 0 100%)" }} />
            {[0.22, 0.6].map((u, k) => <div key={k} style={{ position: "absolute", left: w * u, top: h * 0.5, width: w * 0.18, height: h * 0.18, background: "#ffc870", boxShadow: "0 0 14px #ffb04a", opacity: rnd(i * 3 + k) > 0.25 ? 1 : 0.2 }} />)}
          </div>
        );
      })}
    </div>
    <div style={{ position: "absolute", left: 0, top: ground - 30, width: 1080, height: 1920 - ground + 30, background: "linear-gradient(180deg, #f2f4ff 0%, #d9def8 30%, #b7c0ee 100%)" }} />
    <div style={{ position: "absolute", left: -camX, top: 0 }}>
      {HOUSES.map((h, i) => (
        <div key={i} style={{ position: "absolute", left: h.x, top: ground - h.w * 1.15 + 6 }}>
          <div style={{ position: "absolute", left: h.w * 0.05, top: h.w * 1.15 - 30, width: h.w * 0.9, height: 200, background: "radial-gradient(ellipse at 50% 20%, rgba(255,190,110,0.45), transparent 65%)" }} />
          <House w={h.w} body={h.body} roof={h.roof} t={t} seed={i * 3} />
        </div>
      ))}
      <div style={{ position: "absolute", left: 1290, top: ground - 520 }}><XTree h={520} t={t} /></div>
      {[360, 1180, 1830].map((x, i) => <div key={i} style={{ position: "absolute", left: x, top: ground - 300 }}><Lamp h={420} t={t + i} /></div>)}
    </div>
  </AbsoluteFill>
);

// ------------------------------------------------------------------ Santa (side view, walking right) and boots
const Santa: React.FC<{ t: number; walk: number; h: number }> = ({ t, walk, h }) => {
  const p = t * Math.PI * 1.6, sw = Math.sin(p) * walk, bob = -Math.abs(Math.cos(p)) * 5 * walk;
  const leg = (a: number, knee: number, dark: boolean) => (
    <g transform={`rotate(${a} 0 -110)`}>
      <rect x={-15} y={-115} width={30} height={52} rx={14} fill={dark ? COAT_D : COAT} />
      <g transform={`rotate(${knee} 0 -66)`}>
        <rect x={-14} y={-70} width={28} height={44} rx={12} fill={dark ? COAT_D : COAT} />
        <rect x={-17} y={-34} width={34} height={12} rx={6} fill={FUR} />
        <path d="M -16 -24 L 16 -24 L 18 -8 Q 44 -8 46 4 L -16 4 Z" fill={dark ? "#111" : "#1d1d22"} />
        <path d="M 0 -20 L 12 -20" stroke="#555" strokeWidth={3} />
      </g>
    </g>
  );
  const arm = (a: number, dark: boolean) => (
    <g transform={`rotate(${a} 0 -215)`}>
      <rect x={-15} y={-222} width={30} height={84} rx={15} fill={dark ? COAT_D : COAT} />
      <rect x={-17} y={-150} width={34} height={16} rx={8} fill={FUR} />
      <ellipse cx={0} cy={-124} rx={15} ry={17} fill={dark ? "#ddd" : "#fff"} />
    </g>
  );
  return (
    <svg width={h * 0.7} height={h} viewBox="-110 -330 220 340" style={{ overflow: "visible" }}>
      <defs>
        <radialGradient id="sCoat" cx="0.65" cy="0.35" r="0.8"><stop offset="0" stopColor="#ff3048" /><stop offset="0.6" stopColor={COAT} /><stop offset="1" stopColor={COAT_D} /></radialGradient>
      </defs>
      <ellipse cx={0} cy={4} rx={70} ry={10} fill="rgba(40,40,110,0.25)" />
      <g transform={`translate(0 ${bob})`}>
        {leg(-26 * sw, Math.max(0, -Math.sin(p + 0.6)) * 30 * walk, true)}
        {arm(24 * sw, true)}
        {leg(26 * sw, Math.max(0, Math.sin(p + 0.6)) * 30 * walk, false)}
        <path d="M -40 -232 Q 10 -250 44 -226 Q 92 -172 76 -112 Q 66 -92 24 -92 L -50 -92 Q -66 -150 -40 -232 Z" fill="url(#sCoat)" />
        <path d="M -52 -108 Q 10 -98 80 -108 L 80 -90 Q 10 -80 -52 -90 Z" fill={FUR} />
        <path d="M 44 -226 Q 86 -172 72 -106" stroke={FUR} strokeWidth={14} fill="none" strokeLinecap="round" />
        <path d="M -52 -152 Q 10 -142 84 -152 L 84 -136 Q 10 -126 -54 -136 Z" fill="#1a1a1a" />
        <rect x={56} y={-156} width={22} height={24} rx={3} fill="none" stroke="#f3cf74" strokeWidth={5} />
        <g transform={`rotate(${Math.sin(p * 2) * 1.5 * walk} 10 -250)`}>
          <circle cx={14} cy={-262} r={25} fill={SKIN} />
          <circle cx={30} cy={-256} r={7} fill="#f19a8e" opacity={0.8} />
          <path d="M -10 -262 Q -14 -220 10 -198 Q 34 -186 52 -206 Q 60 -230 44 -250 Q 30 -236 14 -244 Q 0 -236 -10 -262 Z" fill="#fff" />
          <path d="M 18 -248 Q 34 -258 48 -246 Q 38 -238 18 -244 Z" fill="#f4f1ec" />
          <circle cx={40} cy={-258} r={7} fill="#e98d7c" />
          <path d="M 22 -272 Q 28 -276 34 -272" stroke="#3a2a2a" strokeWidth={3} fill="none" strokeLinecap="round" />
          <path d="M 20 -282 Q 28 -287 36 -282" stroke="#fff" strokeWidth={4} fill="none" strokeLinecap="round" />
          <path d="M -14 -278 Q 10 -322 44 -284 Q 20 -300 -6 -290 Q -30 -300 -46 -286 Q -32 -280 -14 -278 Z" fill={COAT} />
          <path d="M -16 -286 Q 14 -296 46 -282 L 44 -270 Q 14 -282 -16 -272 Z" fill={FUR} />
          <circle cx={-48} cy={-286} r={12} fill={FUR} />
        </g>
        {arm(-24 * sw, false)}
      </g>
    </svg>
  );
};
const Boot: React.FC<{ w: number; dark?: boolean }> = ({ w, dark }) => (
  <svg width={w} height={w * 0.95} viewBox="0 0 240 228" style={{ overflow: "visible" }}>
    <defs><linearGradient id={`bt${dark ? 1 : 0}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#3a3a44" /><stop offset="0.5" stopColor="#141418" /><stop offset="1" stopColor="#050506" /></linearGradient></defs>
    <rect x={48} y={-60} width={100} height={130} rx={20} fill={dark ? COAT_D : COAT} />
    <rect x={40} y={60} width={116} height={40} rx={20} fill={FUR} />
    <path d="M 52 96 L 150 96 L 156 150 Q 222 150 234 186 Q 236 204 216 206 L 50 206 Q 40 150 52 96 Z" fill={`url(#bt${dark ? 1 : 0})`} />
    <path d="M 46 200 L 220 200 Q 236 200 234 214 L 46 216 Z" fill="#2a1a12" />
    <path d="M 70 110 Q 76 150 70 190" stroke="rgba(255,255,255,0.25)" strokeWidth={8} fill="none" strokeLinecap="round" />
    <path d="M 168 160 Q 200 162 218 180" stroke="rgba(255,255,255,0.3)" strokeWidth={6} fill="none" strokeLinecap="round" />
  </svg>
);
// gait: two feet, each swings during the second half of its cycle; returns positions and plant times
const gait = (t: number, t0: number, P: number, L: number, x0: number) => {
  const g = (t - t0) / P;
  return [0, 1].map((k) => {
    const s = (g - k) / 2, n = Math.floor(s), f = s - n;
    const base = x0 + k * L + n * 2 * L;
    if (f < 0.5) return { x: base, lift: 0, rot: 0, planted: true, n };
    const q = (f - 0.5) / 0.5;
    return { x: base + 2 * L * eio(q), lift: Math.sin(q * Math.PI), rot: -14 * Math.sin(q * Math.PI) + 6 * Math.sin(q * Math.PI * 2), planted: false, n };
  });
};
const SnowGround: React.FC<{ t: number; horizon: number }> = ({ t, horizon }) => (
  <>
    <AbsoluteFill style={{ background: "linear-gradient(180deg, #23206e 0%, #5a3aa6 30%, #c45e9e 55%, #ffa684 72%)" }} />
    <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: horizon + 80, filter: "blur(18px)" }}>
      {Array.from({ length: 16 }, (_, i) => {
        const x = rnd(i * 5 + 2) * 1080, y = horizon - 340 + rnd(i * 7) * 320, s = 90 + rnd(i * 3) * 160, c = ["#ffcf7a", "#ff8a5a", "#ffe6a8", "#ff5f7a", "#8ad0ff"][i % 5];
        return <div key={i} style={{ position: "absolute", left: x - s / 2, top: y - s / 2, width: s, height: s, borderRadius: "50%", background: c, opacity: 0.55 + 0.25 * Math.sin(t * 2 + i) }} />;
      })}
    </div>
    <div style={{ position: "absolute", left: 0, top: horizon, width: 1080, height: 1920 - horizon, background: "linear-gradient(180deg, #c9cff2 0%, #eef1ff 25%, #ffffff 60%, #e3e8ff 100%)" }} />
    <div style={{ position: "absolute", left: 0, top: horizon - 20, width: 1080, height: 60, background: "linear-gradient(180deg, transparent, rgba(255,200,170,0.5), transparent)", filter: "blur(10px)" }} />
    <Sparkles t={t} n={30} seed={7} area={[0, horizon + 80, 1080, 1920 - horizon - 100]} />
  </>
);

// ------------------------------------------------------------------ golden envelope + gloves
const GoldEnvelope: React.FC<{ w: number; open: number; glow: number; t: number }> = ({ w, open, glow, t }) => {
  const h = w * 0.62;
  return (
    <div style={{ position: "relative", width: w, height: h, perspective: 1400 }}>
      <div style={{ position: "absolute", left: -w * 0.35, top: -h * 0.6, width: w * 1.7, height: h * 2.2, borderRadius: "50%", background: "radial-gradient(ellipse, rgba(255,214,120,0.75), rgba(255,180,60,0.25) 40%, transparent 70%)", opacity: 0.35 + 0.65 * glow * (0.9 + 0.1 * Math.sin(t * 6)), mixBlendMode: "screen" }} />
      <div style={{ position: "absolute", inset: 0, borderRadius: 12, background: "linear-gradient(135deg, #8a5a12, #c48b2a 40%, #6e440c)" }} />
      <div style={{ position: "absolute", left: "8%", right: "8%", top: "10%", height: "70%", borderRadius: 8, background: "radial-gradient(ellipse at 50% 30%, #fffbe6, #ffe08a 40%, #ffb340 80%)", opacity: clamp(open * 1.6), boxShadow: `0 0 ${80 * glow}px ${30 * glow}px rgba(255,220,130,${0.8 * glow})` }} />
      <div style={{ position: "absolute", inset: 0, borderRadius: 12, overflow: "hidden" }}>
        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(140deg, #fff1b8 0%, #f3cf74 28%, #d9a640 55%, #f6dc8c 75%, #b98320 100%)", clipPath: "polygon(0 0, 50% 58%, 100% 0, 100% 100%, 0 100%)" }} />
        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(20deg, rgba(0,0,0,0.12), transparent 40%)", clipPath: "polygon(0 100%, 50% 50%, 100% 100%)" }} />
        <div style={{ position: "absolute", inset: 0, background: `linear-gradient(110deg, transparent 35%, rgba(255,255,240,0.55) 48%, transparent 60%)`, transform: `translateX(${-w + ((t * 0.5) % 2) * w * 1.5}px)` }} />
      </div>
      <div style={{ position: "absolute", left: 0, top: 0, width: w, height: h * 0.62, transformOrigin: "50% 0%", transform: `rotateX(${-178 * open}deg)`, zIndex: 3 }}>
        <div style={{ position: "absolute", inset: 0, background: open > 0.5 ? "linear-gradient(180deg, #b98320, #8a5a12)" : "linear-gradient(170deg, #fff4c8, #f0c860 45%, #c9952f)", clipPath: "polygon(0 0, 100% 0, 50% 100%)", filter: "drop-shadow(0 6px 6px rgba(0,0,0,0.3))" }} />
        {open < 0.5 ? (
          <div style={{ position: "absolute", left: w / 2 - w * 0.09, top: h * 0.62 - w * 0.12, width: w * 0.18, height: w * 0.18, borderRadius: "50%", background: "radial-gradient(circle at 35% 30%, #e8344a, #a3101c 60%, #6a0812)", boxShadow: "0 4px 10px rgba(0,0,0,0.4)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <svg width={w * 0.1} height={w * 0.1} viewBox="-12 -12 24 24"><polygon points="0,-11 3,-3 11,-3 5,2 7,10 0,5 -7,10 -5,2 -11,-3 -3,-3" fill="#f3cf74" /></svg>
          </div>
        ) : null}
      </div>
      <div style={{ position: "absolute", inset: 0, borderRadius: 12, border: "3px solid rgba(255,240,190,0.8)", pointerEvents: "none", zIndex: 4 }} />
    </div>
  );
};
const Glove: React.FC<{ w: number; flip?: boolean; rot?: number }> = ({ w, flip, rot = 0 }) => (
  <svg width={w} height={w * 1.3} viewBox="0 0 200 260" style={{ overflow: "visible", transform: `scaleX(${flip ? -1 : 1}) rotate(${rot}deg)`, filter: "drop-shadow(0 12px 16px rgba(0,0,0,0.35))" }}>
    <defs><radialGradient id="glv" cx="0.4" cy="0.35" r="0.8"><stop offset="0" stopColor="#ffffff" /><stop offset="0.7" stopColor="#eef0f6" /><stop offset="1" stopColor="#b9bfd0" /></radialGradient></defs>
    <rect x={40} y={0} width={120} height={90} rx={20} fill={COAT} />
    <rect x={30} y={70} width={140} height={46} rx={23} fill={FUR} />
    <path d="M 50 110 Q 44 160 52 200 Q 60 240 96 246 Q 140 250 150 220 L 160 140 Q 162 112 150 110 Z" fill="url(#glv)" />
    <path d="M 150 140 Q 196 150 192 182 Q 186 200 160 192 Q 150 176 148 160 Z" fill="url(#glv)" />
    <path d="M 74 200 Q 76 226 92 236 M 102 204 Q 104 230 118 238 M 128 200 Q 132 222 142 226" stroke="#c8ccdb" strokeWidth={4} fill="none" strokeLinecap="round" />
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
const NightBokeh: React.FC<{ t: number; warm?: number }> = ({ t, warm = 1 }) => (
  <AbsoluteFill>
    <AbsoluteFill style={{ background: "radial-gradient(ellipse 90% 70% at 50% 40%, #6a3fb0 0%, #3a2a8e 45%, #1e1c66 80%, #2a1450 100%)" }} />
    <AbsoluteFill style={{ background: "radial-gradient(ellipse 80% 40% at 50% 100%, rgba(255,140,120,0.55), transparent 70%)" }} />
    <Bokeh t={t} n={22} seed={44} colors={["#ffcf7a", "#ff8a5a", "#ff5f9a", "#8ad0ff", "#7affc0"]} blur={16} />
    <Bokeh t={t + 3} n={10} seed={71} colors={["#ffe0a0", "#ffffff"]} y0={1100} h={800} blur={26} />
    <AbsoluteFill style={{ opacity: warm }}><Snow t={t} n={40} seed={5} /></AbsoluteFill>
  </AbsoluteFill>
);
const SantaPhoto: React.FC<{ x: number; y: number; w: number; rot?: number; origin?: string }> = ({ x, y, w, rot = 0, origin = "30% 100%" }) => (
  <Img src={staticFile("santa.png")} style={{ position: "absolute", left: x, top: y, width: w, transform: `rotate(${rot}deg)`, transformOrigin: origin, filter: "drop-shadow(0 30px 40px rgba(20,10,60,0.55))" }} />
);
// palm of the open hand inside santa.png (500x650): about (300, 575)
const palm = (x: number, y: number, w: number) => ({ px: x + (300 / 500) * w, py: y + (575 / 500) * w });

// ------------------------------------------------------------------ scenes
const SceneWalk: React.FC<{ t: number }> = ({ t }) => {
  const camX = 40 + 200 * eio(t / T.FEET), sx = -160 + 255 * t, steps = Math.floor(t / 0.3125);
  return (
    <AbsoluteFill style={{ transform: `scale(${1.26 - 0.06 * eio(t / T.FEET)})`, transformOrigin: "50% 88%" }}>
      <Village t={t} camX={camX} />
      <div style={{ position: "absolute", left: -camX, top: 0 }}>
        {Array.from({ length: Math.max(0, steps) }, (_, i) => <div key={i} style={{ position: "absolute", left: -160 + i * 80 + 150, top: 1648 + (i % 2) * 14, width: 40, height: 13, borderRadius: "50%", background: "rgba(80,90,170,0.35)" }} />)}
        <div style={{ position: "absolute", left: sx + 80, top: 1660 - 420 }}><Santa t={t} walk={1} h={430} /></div>
      </div>
      <Snow t={t} n={70} seed={2} />
      <Snow t={t} n={8} seed={9} big />
      <div style={{ position: "absolute", left: -120, top: 1720, width: 600, height: 320, borderRadius: "50%", background: "#f6f8ff", filter: "blur(18px)" }} />
      <div style={{ position: "absolute", left: 700, top: 1760, width: 600, height: 320, borderRadius: "50%", background: "#eef1ff", filter: "blur(18px)" }} />
    </AbsoluteFill>
  );
};
const HORIZON = 900;
const SceneFeet: React.FC<{ t: number }> = ({ t }) => {
  const lt = t - T.FEET, feet = gait(lt, -0.15, 0.62, 260, -420);
  const prints: number[] = []; feet.forEach((f, k) => { for (let n = -1; n <= f.n - (f.planted ? 1 : 0); n++) prints.push(-420 + k * 260 + n * 2 * 260); });
  return (
    <AbsoluteFill style={{ transform: `scale(${1 + 0.05 * lt / 2.2})`, transformOrigin: "50% 80%" }}>
      <SnowGround t={t} horizon={HORIZON} />
      {prints.map((x, i) => <div key={i} style={{ position: "absolute", left: x + 30, top: 1450 + (i % 2) * 0, width: 210, height: 46, borderRadius: "40% 50% 50% 40%", background: "radial-gradient(ellipse, rgba(90,100,180,0.45), rgba(120,130,200,0.15) 70%, transparent)" }} />)}
      {feet.map((f, k) => (
        <div key={k} style={{ position: "absolute", left: f.x, top: 1240 - 120 * f.lift, transform: `rotate(${f.rot}deg)`, transformOrigin: "20% 90%", zIndex: k ? 2 : 1, filter: k ? undefined : "brightness(0.85)" }}><Boot w={280} dark={!k} /></div>
      ))}
      {feet.map((f, k) => {
        const tl = ((lt + 0.15) / 0.62 - k) % 2, since = tl < 0 ? 9 : (tl < 1 ? tl * 0.62 : 9);
        if (since > 0.5 || !f.planted) return null;
        const q = since / 0.5;
        return Array.from({ length: 10 }, (_, i) => <div key={`${k}${i}`} style={{ position: "absolute", left: f.x + 140 + (i - 5) * 22 * (0.4 + q), top: 1440 - 60 * Math.sin(q * Math.PI) * (0.5 + rnd(i)), width: 14, height: 14, borderRadius: 7, background: "#fff", opacity: 1 - q }} />);
      })}
      <Snow t={t} n={60} seed={4} />
      <Snow t={t} n={8} seed={14} big />
    </AbsoluteFill>
  );
};
const SceneEnvelope: React.FC<{ t: number }> = ({ t }) => {
  const lt = t - T.ENV, arrive = eOut(k01(lt, 0.0, 0.95)), walk = 1 - k01(lt, 0.7, 0.3);
  const feet = gait(Math.min(lt, 0.92), -0.1, 0.62, 170, -60);
  const focus = 6 * (1 - eio(k01(lt, 0.2, 0.8)));
  return (
    <AbsoluteFill style={{ transform: `scale(${1.02 + 0.06 * lt / 1.2})`, transformOrigin: "50% 75%" }}>
      <SnowGround t={t} horizon={HORIZON} />
      <div style={{ filter: "blur(2.5px)" }}>
        {feet.map((f, k) => <div key={k} style={{ position: "absolute", left: f.x + 160 * arrive, top: 990 - 80 * f.lift * walk, transform: `rotate(${f.rot * walk}deg)`, transformOrigin: "20% 90%" }}><Boot w={230} dark={!k} /></div>)}
      </div>
      <GodRays t={t} x={540} y={1330} k={0.35} size={1600} />
      <div style={{ position: "absolute", left: 540 - 300, top: 1180, transform: "perspective(1200px) rotateX(58deg)", transformOrigin: "50% 100%", filter: focus > 0.3 ? `blur(${focus}px)` : undefined }}>
        <GoldEnvelope w={600} open={0} glow={0.6 + 0.3 * Math.sin(t * 3)} t={t} />
      </div>
      <Sparkles t={t} n={22} seed={31} area={[220, 1050, 640, 400]} />
      <Snow t={t} n={50} seed={6} />
    </AbsoluteFill>
  );
};
const SceneHands: React.FC<{ t: number }> = ({ t }) => {
  const lt = t - T.HANDS, reach = eOut(k01(lt, 0.0, 0.45)), lift = eio(k01(lt, 0.55, 0.5));
  const ey = 900 - 260 * lift, s = 1 + 0.35 * lift;
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 45%, #ffffff 0%, #e9edff 45%, #b9c2ef 100%)" }} />
      <Sparkles t={t} n={40} seed={3} />
      {Array.from({ length: 30 }, (_, i) => <div key={i} style={{ position: "absolute", left: rnd(i * 3) * 1080, top: rnd(i * 5) * 1920, width: 60 + rnd(i) * 140, height: 20 + rnd(i * 2) * 30, borderRadius: "50%", background: "rgba(160,170,230,0.18)", filter: "blur(6px)" }} />)}
      <div style={{ position: "absolute", left: 540 - 220 * s, top: ey + 160 * s - 40, width: 440 * s, height: 70 * s, borderRadius: "50%", background: "rgba(70,80,160,0.3)", filter: "blur(14px)", opacity: 1 - lift }} />
      <div style={{ position: "absolute", left: 540 - 270, top: ey, transform: `scale(${s})`, transformOrigin: "50% 50%" }}>
        <GoldEnvelope w={540} open={0} glow={0.7} t={t} />
        <div style={{ position: "absolute", left: -150, top: -620 + 560 * reach }}><Glove w={260} rot={20} /></div>
        <div style={{ position: "absolute", left: 430, top: -620 + 560 * reach }}><Glove w={260} flip rot={20} /></div>
      </div>
      {lift > 0 ? Array.from({ length: 22 }, (_, i) => { const k = k01(lt, 0.6 + rnd(i) * 0.2, 0.6); return k > 0 && k < 1 ? <div key={i} style={{ position: "absolute", left: 300 + rnd(i * 4) * 480, top: ey + 330 * s + 400 * k * k, width: 10, height: 10, borderRadius: 5, background: "#fff", opacity: 1 - k, boxShadow: "0 0 4px #aab" }} /> : null; }) : null}
      <Snow t={t} n={40} seed={8} />
    </AbsoluteFill>
  );
};
const SceneOpen: React.FC<{ t: number }> = ({ t }) => {
  const lt = t - T.OPEN, open = eio(k01(lt, 0.2, 0.7)), glow = eOut(k01(lt, 0.55, 0.8));
  const orb = eOut(k01(lt, 0.9, 0.5)), rise = eIn(k01(lt, 1.25, 0.69)), tilt = 560 * rise;
  return (
    <AbsoluteFill style={{ transform: `scale(${1 + 0.08 * lt / 1.94})` }}>
      <AbsoluteFill style={{ transform: `translateY(${tilt}px)` }}>
        <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 70%, #d81f3a 0%, #8e0a20 50%, #3a0820 100%)" }} />
        <div style={{ position: "absolute", left: 120, top: 1500, width: 840, height: 200, borderRadius: 100, background: FUR, filter: "blur(26px)", opacity: 0.85 }} />
        <Bokeh t={t} n={16} seed={12} colors={["#ffd38a", "#ff8a6a", "#ffffff"]} blur={22} />
        <GodRays t={t} x={540} y={1060} k={glow} size={2600} />
        <div style={{ position: "absolute", left: 540 - 380, top: 1000 }}><GoldEnvelope w={760} open={open} glow={0.6 + glow} t={t} /></div>
        <div style={{ position: "absolute", left: 540 - 380 - 170, top: 980 + Math.sin(t * 2) * 3 }}><Glove w={250} rot={-70} /></div>
        <div style={{ position: "absolute", left: 540 + 380 - 80, top: 980 + Math.sin(t * 2 + 1) * 3 }}><Glove w={250} flip rot={-70} /></div>
        <Snow t={t} n={50} seed={21} up={glow * 1.2} />
        <Sparkles t={t} n={30 + Math.round(30 * glow)} seed={22} area={[200, 500, 680, 700]} />
      </AbsoluteFill>
      {orb > 0 ? (
        <div style={{ position: "absolute", left: 540 - 90 * (1 + rise * 2), top: 1050 - 260 * orb - 300 * rise - 90 * (1 + rise * 2) + tilt * 0.2, width: 180 * (1 + rise * 2), height: 180 * (1 + rise * 2), borderRadius: "50%",
          background: "radial-gradient(circle, #fffef4 0%, #ffe9a0 30%, rgba(255,200,90,0.5) 55%, transparent 72%)", boxShadow: `0 0 ${120 * orb}px ${50 * orb}px rgba(255,220,130,0.7)`, opacity: orb, mixBlendMode: "screen" }} />
      ) : null}
    </AbsoluteFill>
  );
};
const SceneGlobeForm: React.FC<{ t: number }> = ({ t }) => {
  const lt = t - T.GLOBE, form = back(k01(lt, 0.05, 0.7), 1.3), lit = eOut(k01(t, 9.83, 0.4));
  const S = { x: -60, y: 605, w: 900 }, { px, py } = palm(S.x, S.y, S.w), G = { x: 570, y: 1290, R: 220 };
  const zoom = eIn(k01(t, T.CLOSE - 0.28, 0.28));
  return (
    <AbsoluteFill style={{ transform: `scale(${(1.08 - 0.08 * eOut(k01(lt, 0, 1.2))) * (1 + 1.4 * zoom)})`, transformOrigin: `${G.x}px ${G.y}px`, filter: zoom > 0.05 ? `blur(${10 * zoom}px)` : undefined }}>
      <NightBokeh t={t} />
      <div style={{ position: "absolute", left: px - 40, top: G.y + G.R * 0.6, width: 140, height: py - G.y - G.R * 0.6, background: "linear-gradient(0deg, rgba(255,230,160,0.7), rgba(255,220,140,0.05))", filter: "blur(18px)", transform: `skewX(${-12}deg)`, opacity: form }} />
      <SantaPhoto x={S.x} y={S.y} w={S.w} rot={Math.sin(t * 1.2) * 1} />
      <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 1920, transform: `scale(${Math.max(0.01, form)})`, transformOrigin: `${G.x}px ${G.y}px` }}>
        <Globe t={t} cx={G.x} cy={G.y} R={G.R} rot={t * 0.55} lit={lit} glow={0.7 + 0.3 * lit} />
      </div>
      <Sparkles t={t} n={26} seed={41} area={[300, 850, 640, 700]} />
    </AbsoluteFill>
  );
};
const SceneGlobeClose: React.FC<{ t: number }> = ({ t }) => {
  const lt = t - T.CLOSE, settle = eOut(k01(lt, 0, 0.7)), whip = eIn(k01(t, T.LOOK - 0.25, 0.25));
  const beat = BEATS.reduce((a, b) => (t >= b ? b : a), -9), pulse = Math.exp(-(t - beat) * 6);
  return (
    <AbsoluteFill style={{ transform: `scale(${1.5 - 0.5 * settle}) translateX(${-1200 * whip}px)`, filter: settle < 0.95 ? `blur(${8 * (1 - settle)}px)` : whip > 0.05 ? `blur(${16 * whip}px)` : undefined }}>
      <NightBokeh t={t} />
      <Globe t={t} cx={540} cy={880} R={400} rot={t * 0.45} lit={1} glow={0.75 + 0.25 * pulse} sleigh />
      <Sparkles t={t} n={30} seed={51} area={[60, 360, 960, 1100]} />
    </AbsoluteFill>
  );
};
const SceneLookUp: React.FC<{ t: number }> = ({ t }) => {
  const lt = t - T.LOOK, inK = eOut(k01(lt, 0, 0.35));
  return (
    <AbsoluteFill style={{ transform: `translateX(${900 * (1 - inK)}px) rotate(${-5 + 2 * lt / 2.5}deg) scale(${1.12 + 0.05 * lt / 2.5})`, filter: inK < 0.95 ? `blur(${14 * (1 - inK)}px)` : undefined }}>
      <NightBokeh t={t} />
      <Globe t={t} cx={680} cy={560 - 30 * Math.sin(t * 1.4)} R={240} rot={t * 0.5} lit={1} glow={0.9} />
      <div style={{ position: "absolute", left: 640, top: 800, width: 120, height: 800, background: "linear-gradient(180deg, rgba(255,226,150,0.45), transparent)", filter: "blur(30px)" }} />
      <SantaPhoto x={-170} y={820} w={1080} rot={-4 + Math.sin(t * 1.5) * 1.5} />
      <Snow t={t} n={50} seed={19} />
    </AbsoluteFill>
  );
};
const Letter: React.FC<{ ch: string; t: number; at: number; style?: React.CSSProperties }> = ({ ch, t, at, style }) => {
  const k = k01(t, at, 0.5), e = eOut(k);
  return <span style={{ display: "inline-block", whiteSpace: "pre", opacity: clamp(k * 3), transform: `translateY(${30 * (1 - e)}px) scale(${1.4 - 0.4 * e})`, filter: k < 1 ? `blur(${8 * (1 - e)}px)` : undefined, ...style }}>{ch}</span>;
};
const goldFill = (t: number): React.CSSProperties => ({
  background: `linear-gradient(100deg, #b07d1c 0%, ${GOLD2} 20%, ${GOLD} 38%, #fffbe6 48%, ${GOLD} 58%, ${GOLD2} 78%, #8a5d10 100%)`, backgroundSize: "300% 100%",
  backgroundPosition: `${100 - ((t * 45) % 200)}% 0`, WebkitBackgroundClip: "text", color: "transparent",
});
const SceneDate: React.FC<{ t: number }> = ({ t }) => {
  const lt = t - T.DATE, settle = eOut(k01(lt, 0, 0.8)), peak = Math.sin(clamp((t - 22.0) / 1.4) * Math.PI);
  const G = { x: 540, y: 760, R: 250 }, out = eio(k01(t, T.END - 0.1, 1.4));
  const wave = t > 20.1 ? Math.sin((t - 20.1) * 7) * 6 * (1 - k01(t, 25.5, 1)) : 0;
  const arc = "SAVE THE DATE".split("");
  return (
    <AbsoluteFill style={{ transform: `scale(${1.25 - 0.25 * settle})` }}>
      <NightBokeh t={t} />
      <GodRays t={t} x={G.x} y={G.y} k={0.25 + 0.6 * peak} size={2600} />
      <AbsoluteFill style={{ opacity: 1 - out, transform: `scale(${1 - 0.5 * out})`, transformOrigin: `${G.x}px ${G.y}px`, filter: out > 0.05 ? `blur(${14 * out}px)` : undefined }}>
        <Globe t={t} cx={G.x} cy={G.y + Math.sin(t * 1.3) * 10} R={G.R} rot={t * 0.5} lit={1} glow={0.85 + 0.6 * peak} />
        {arc.map((ch, i) => {
          const a = ((i - (arc.length - 1) / 2) / (arc.length - 1)) * 110, r = G.R + 95, rad = (a * Math.PI) / 180;
          return (
            <div key={i} style={{ position: "absolute", left: G.x + Math.sin(rad) * r - 40, top: G.y - Math.cos(rad) * r - 50, width: 80, height: 100, textAlign: "center", transform: `rotate(${a}deg)` }}>
              <Letter ch={ch} t={t} at={17.55 + i * 0.075} style={{ fontFamily: SERIF, fontWeight: 800, fontSize: 76, ...goldFill(t), filter: "drop-shadow(0 0 10px rgba(255,210,110,0.8)) drop-shadow(0 4px 6px rgba(0,0,0,0.5))" }} />
            </div>
          );
        })}
      </AbsoluteFill>
      <AbsoluteFill style={{ opacity: 1 - out }}>
        <div style={{ position: "absolute", left: 0, top: 1060, width: 1080, display: "flex", justifyContent: "center", alignItems: "flex-end", gap: 28 }}>
          {"25".split("").map((ch, i) => {
            const k = k01(t, 19.07 + i * 0.12, 0.45);
            return <span key={i} style={{ display: "inline-block", fontFamily: SERIF, fontWeight: 900, fontSize: 250, lineHeight: 1, ...goldFill(t), opacity: clamp(k * 3), transform: `translateY(${-300 * (1 - back(k, 2))}px) rotate(${(i ? 8 : -8) * (1 - eOut(k)) + Math.sin(t * 3 + i) * 2}deg)`,
              filter: "drop-shadow(0 0 16px rgba(255,210,110,0.7)) drop-shadow(0 8px 0 #8a0a1c) drop-shadow(0 14px 14px rgba(0,0,0,0.5))" }}>{ch}</span>;
          })}
        </div>
        <div style={{ position: "absolute", left: 0, top: 1330, width: 1080, display: "flex", justifyContent: "center" }}>
          {"DECEMBER".split("").map((ch, i) => {
            const k = k01(t, 19.31 + i * 0.07, 0.45);
            return <span key={i} style={{ display: "inline-block", fontFamily: SERIF, fontWeight: 900, fontSize: 104, letterSpacing: 6, color: "#fff", opacity: clamp(k * 3), transform: `translateY(${Math.sin(t * 4 + i * 0.7) * 6 * k}px) scale(${back(k, 2.5)}) rotate(${Math.sin(i * 1.7) * 6 * (1 - eOut(k))}deg)`,
              textShadow: `0 6px 0 #c8102e, 0 0 24px rgba(255,200,120,0.8), 0 14px 20px rgba(0,0,0,0.5)` }}>{ch}</span>;
          })}
        </div>
        <SantaPhoto x={-90} y={1440 + 300 * (1 - eOut(k01(t, 18.4, 0.8)))} w={560} rot={wave} origin="40% 100%" />
      </AbsoluteFill>
      <Sparkles t={t} n={40} seed={61} area={[60, 300, 960, 1200]} />
      <Snow t={t} n={70} seed={23} />
      <Snow t={t} n={10} seed={29} big />
    </AbsoluteFill>
  );
};
const SceneEnd: React.FC<{ t: number }> = ({ t }) => {
  const lt = t - T.END, rev = eio(k01(lt, 0.45, 1.5));
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ background: "linear-gradient(180deg, #2a2a8a 0%, #6a4ab8 35%, #d9a0d8 70%, #fbe9f4 100%)" }} />
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 70% 40% at 50% 46%, rgba(255,236,190,0.55), transparent 70%)" }} />
      <Bokeh t={t} n={14} seed={81} colors={["#ffffff", "#ffe0a0", "#ffb8d8"]} blur={20} />
      <div style={{ position: "absolute", left: 0, top: 1500, width: 1080, height: 420, background: "linear-gradient(180deg, #e8ecff, #ffffff)", borderRadius: "50% 50% 0 0 / 30% 30% 0 0" }} />
      <Abs y={640} style={{ textAlign: "center", clipPath: `inset(-30% ${100 - 100 * rev}% -30% -5%)` }}>
        <div style={{ fontFamily: SCRIPT, fontSize: 230, lineHeight: 1.0, ...goldFill(t), filter: "drop-shadow(0 0 18px rgba(255,220,140,0.8)) drop-shadow(0 6px 10px rgba(60,20,80,0.5))" }}>Merry</div>
        <div style={{ fontFamily: SCRIPT, fontSize: 230, lineHeight: 1.0, marginTop: -10, ...goldFill(t + 1), filter: "drop-shadow(0 0 18px rgba(255,220,140,0.8)) drop-shadow(0 6px 10px rgba(60,20,80,0.5))" }}>Christmas</div>
      </Abs>
      {rev > 0 && rev < 1 ? <div style={{ position: "absolute", left: 60 + 960 * rev - 40, top: 720 + 160 * Math.sin(rev * Math.PI * 3), width: 80, height: 80, borderRadius: "50%", background: "radial-gradient(circle, #fff, rgba(255,220,140,0.6) 40%, transparent 70%)" }} /> : null}
      <Abs y={1210} style={{ display: "flex", justifyContent: "center", opacity: eOut(k01(lt, 2.0, 0.8)) }}>
        <div style={{ width: 360, height: 3, background: `linear-gradient(90deg, transparent, ${GOLD}, transparent)` }} />
      </Abs>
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
  else if (t < T.HANDS) scene = <SceneEnvelope t={t} />;
  else if (t < T.OPEN) scene = <SceneHands t={t} />;
  else if (t < T.GLOBE) scene = <SceneOpen t={t} />;
  else if (t < T.CLOSE) scene = <SceneGlobeForm t={t} />;
  else if (t < T.LOOK) scene = <SceneGlobeClose t={t} />;
  else if (t < T.DATE) scene = <SceneLookUp t={t} />;
  else if (t < T.END + 0.6) scene = <SceneDate t={t} />;
  else scene = <SceneEnd t={t} />;
  // transitions: dip / flashes
  const dip = (at: number, d = 0.18) => Math.max(0, 1 - Math.abs(t - at) / d);
  const flash = Math.max(dip(T.GLOBE, 0.22), 0.8 * dip(T.DATE, 0.16), 0.5 * dip(T.CLOSE, 0.12), 0.6 * dip(T.END + 0.6, 0.35));
  const black = Math.max(0.85 * dip(T.FEET, 0.14), 0.7 * dip(T.ENV, 0.2), 0.5 * dip(T.HANDS, 0.12), 0.4 * dip(T.OPEN, 0.12), k01(t, END4 - 0.6, 0.6));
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

