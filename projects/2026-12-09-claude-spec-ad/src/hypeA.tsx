import React from "react";
import { Icon, IconKind, Spark, Words, abs, clamp, eExpIn, eIO, eIn, eOut, eOut5, full, hash, lerp, pop, ramp, typed } from "./kit";
import { Beams, LOOK, NeonRing, Stage, Sweep, rgba } from "./stage";

/** v3 "hype" spec ad, part A (0-22 s). Visual-first, almost no reading. */
export const P = { amber: "#F2B36B", clay: "#D97757", coral: "#EE8A6A", rose: "#E07A9A", lilac: "#B9A3E8", sky: "#8EC5EC", sage: "#94BE86", teal: "#5DC1B0", ink: "#0B0A09", white: "#FBFAF6" };
export const SPEC = [P.amber, P.clay, P.rose, P.lilac, P.sky, P.sage];
export const inter = (size: number, weight = 400, color = "#ECEAE1"): React.CSSProperties => ({ fontFamily: "Inter", fontSize: size, fontWeight: weight, color });
export const bell = (t: number, a: number, b: number) => (t <= a || t >= b ? 0 : Math.sin(Math.PI * ramp(t, a, b)));
export const GLYPHS: IconKind[] = ["chat", "code", "doc", "chart", "eye", "globe", "mic", "term", "image", "check", "plus", "up"];

/* ---------------- 0-4  HOOK ---------------- */
export const Hook: React.FC<{ t: number }> = ({ t }) => {
  const cam = lerp(1, 1.07, eIO(ramp(t, 0, 3.4)));
  const sq = eIn(ramp(t, 3.3, 3.8));
  const end = eIn(ramp(t, 3.78, 4.0));
  return (
    <div style={{ ...full }}>
      <div style={{ ...full, opacity: 1 - sq * 0.5 }}><Stage t={t} look={LOOK.night} floor={1440} beams={4} parts={26} k={0.9} /></div>
      <NeonRing t={t} look={LOOK.night} x={540} y={880} r={500} draw={eOut(ramp(t, 0.1, 1.2))} k={0.8 * (1 - sq)} w={6} />
      <div style={{ ...full, overflow: "visible", transform: `scale(${cam})`, transformOrigin: "540px 880px" }}>
        <div style={abs({ left: 40, width: 1000, top: 770, textAlign: "center", lineHeight: 1.04, transform: `scale(${1 + sq * 0.3}, ${1 - sq * 0.985})`, transformOrigin: "500px 110px", filter: sq > 0.01 ? `blur(${sq * 6}px) brightness(${1 + sq * 2})` : undefined, opacity: 1 - end })}>
          <Words words={["Claude,", "will", "you", "hire", "me"]} t={t} at={0.12} step={0.07} rise={34} style={{ fontFamily: "ISerif", fontSize: 108, color: "#F7F3EA", letterSpacing: -1.5, textShadow: "0 0 40px rgba(217,119,87,.35)" }} />
          <br />
          <Words words={["as", "your", "video", "editor?"]} t={t} at={0.5} step={0.07} rise={34} style={{ fontFamily: "ISerif", fontStyle: "italic", fontSize: 108, color: P.coral, letterSpacing: -1.5, textShadow: "0 0 40px rgba(217,119,87,.45)" }} />
        </div>
        {sq > 0 && (
          <div style={abs({ left: 540 - 540 * (1 - end * 0.85), top: 878, width: 1080 * (1 - end * 0.85), height: 6, borderRadius: 3, background: `linear-gradient(90deg, rgba(0,0,0,0), ${P.amber}, ${P.clay}, ${P.rose}, ${P.lilac}, rgba(0,0,0,0))`, boxShadow: "0 0 34px 8px rgba(217,119,87,.55)", opacity: sq })} />
        )}
      </div>
    </div>
  );
};

/* ---------------- 4-8  LIGHT STREAK -> GLOWING PILL ---------------- */
const pillPath = (w: number, h: number) => {
  const r = h / 2;
  return `M ${r} ${h} A ${r} ${r} 0 0 1 ${r} 0 L ${w - r} 0 A ${r} ${r} 0 0 1 ${w - r} ${h} Z`;
};
export const GlowPill: React.FC<{ w: number; h: number; t: number; draw?: number; fill?: string; id: string; sw?: number }> = ({ w, h, t, draw = 1, fill = "rgba(22,20,18,.92)", id, sw = 4 }) => (
  <svg width={w + 120} height={h + 120} viewBox={`-60 -60 ${w + 120} ${h + 120}`} style={{ position: "absolute", left: -60, top: -60, overflow: "visible" }}>
    <defs>
      <linearGradient id={`${id}g`} gradientTransform={`rotate(${(t * 140) % 360}, 0.5, 0.5)`}>
        <stop offset="0" stopColor={P.amber} /><stop offset=".35" stopColor={P.clay} /><stop offset=".68" stopColor={P.rose} /><stop offset="1" stopColor={P.lilac} />
      </linearGradient>
      <filter id={`${id}b`} x="-30%" y="-80%" width="160%" height="260%"><feGaussianBlur stdDeviation="16" /></filter>
    </defs>
    <path d={pillPath(w, h)} fill={fill} />
    <path d={pillPath(w, h)} fill="none" stroke={`url(#${id}g)`} strokeWidth={sw * 3} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - draw} filter={`url(#${id}b)`} opacity={0.95} />
    <path d={pillPath(w, h)} fill="none" stroke={`url(#${id}g)`} strokeWidth={sw} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - draw} />
  </svg>
);
export const Streak: React.FC<{ t: number }> = ({ t }) => {
  const hz = bell(t, 4.0, 5.2);
  const sIn = eOut(ramp(t, 4.2, 4.95));
  const draw = eIO(ramp(t, 4.85, 5.6));
  const ui = eOut(ramp(t, 5.45, 5.85));
  const zoom = eExpIn(ramp(t, 7.45, 8.0));
  const PW = 840, PH = 150, px = 540 - PW / 2, py = 900 - PH / 2;
  const S = (1 + zoom * 18) * lerp(1, 1.07, eIO(ramp(t, 5.6, 7.45)));
  return (
    <div style={{ ...full }}>
      <div style={{ ...full, overflow: "visible", transform: `scale(${1 + zoom * 2.5})`, transformOrigin: "540px 900px" }}><Stage t={t} look={LOOK.night} floor={1300} beams={4} k={0.45 + 0.55 * eOut(ramp(t, 4.0, 5.6))} /></div>
      <div style={abs({ left: -260, top: 1340 + (1 - hz) * 260, width: 1600, height: 760, background: `linear-gradient(90deg, ${P.sage}, ${P.amber}, ${P.clay}, ${P.rose}, ${P.lilac}, ${P.sky})`, filter: "blur(90px)", opacity: hz * 0.8, borderRadius: "50%" })} />
      <div style={{ ...full, overflow: "visible", transform: `scale(${S})`, transformOrigin: "540px 900px" }}>
        {t < 5.5 && (
          <div style={abs({ left: lerp(1150, px + 70, sIn), top: 897, width: lerp(240, 540, sIn) * (1 - draw), height: 6, borderRadius: 3, background: `linear-gradient(90deg, ${P.amber}, ${P.clay}, ${P.rose}, ${P.lilac}, rgba(185,163,232,0))`, boxShadow: "0 0 26px 6px rgba(238,138,106,.55)", opacity: clamp(sIn * 3) })} />
        )}
        <div style={abs({ left: 540 - 520, top: 1190, width: 1040, height: 230, background: `radial-gradient(ellipse 50% 50% at 50% 50%, ${rgba("#FF7A4D", 0.5 * draw)} 0%, rgba(255,79,160,0) 70%)`, mixBlendMode: "screen" })} />
        <div style={abs({ left: px, top: py, width: PW, height: PH })}>
          <GlowPill w={PW} h={PH} t={t} draw={draw} fill={`rgba(22,20,18,${0.94 * ui})`} id="sp" />
          <div style={abs({ left: 0, top: 0, width: PW, height: PH, display: "flex", alignItems: "center", gap: 24, padding: "0 30px 0 46px", opacity: ui })}>
            <Spark size={50} t={t} rot={t * 40} />
            <span style={{ flex: 1, ...inter(42, 400, "#9C988D") }}>Ask Claude anything</span>
            <Icon kind="mic" size={42} color="#B0AEA5" sw={8} />
            <div style={{ width: 90, height: 90, borderRadius: 45, background: `linear-gradient(135deg, ${P.amber}, ${P.clay})`, display: "flex", alignItems: "center", justifyContent: "center" }}><Icon kind="up" size={42} color="#fff" sw={10} /></div>
          </div>
        </div>
        {t > 5.6 && Array.from({ length: 22 }).map((_, i) => {
          const a = hash(i) * Math.PI * 2, r = 470 + hash(i + 5) * 300;
          const life = ((t - 5.6) * 0.55 + hash(i + 9)) % 1;
          const s = 4 + 7 * hash(i + 2);
          return <div key={i} style={abs({ left: 540 + Math.cos(a) * r * 0.95 - s / 2, top: 900 + Math.sin(a) * r * 0.55 - life * 90 - s / 2, width: s, height: s, borderRadius: "50%", background: SPEC[i % 5], opacity: Math.sin(life * Math.PI) * 0.9 * eOut(ramp(t, 5.6, 6.0)), boxShadow: `0 0 14px ${SPEC[i % 5]}` })} />;
        })}
      </div>
    </div>
  );
};

/* ---------------- 8-12  LOGO MORPH: spark -> ring -> dots -> bubbles ---------------- */
export const LogoMorph: React.FC<{ t: number }> = ({ t }) => {
  const cx = 540, cy = 860;
  const land = eOut5(ramp(t, 8.0, 8.62));
  const size = lerp(5600, 200, land) * (1 + 0.14 * bell(t, 9.0, 9.28));
  const retract = eIn(ramp(t, 9.45, 9.75));
  const ringP = eOut5(ramp(t, 9.55, 10.0));
  const R = 124 * ringP * (1 + 0.08 * bell(t, 10.0, 10.25));
  const burst = eOut5(ramp(t, 9.95, 10.45));
  const sink = eIn(ramp(t, 10.5, 10.9));
  const bub = eOut5(ramp(t, 10.55, 11.1));
  const flood = eExpIn(ramp(t, 11.5, 12.0));
  const BR = lerp(660, 2700, flood);
  const by = lerp(2350, 1820, bub) - flood * 700;
  const small: [number, number, number, string, number][] = [[380, 1210, 74, P.sage, 10.75], [700, 1060, 48, P.rose, 11.0], [610, 1320, 30, P.sky, 11.0], [300, 980, 38, P.lilac, 11.25], [790, 1270, 58, P.amber, 11.25], [500, 900, 26, P.clay, 11.5]];
  return (
    <div style={{ ...full }}>
      <Stage t={t} look={LOOK.violet} floor={1400} beams={4} />
      <div style={abs({ left: cx - 420, top: cy - 420, width: 840, height: 840, borderRadius: "50%", background: `radial-gradient(circle, ${rgba("#FF7A4D", 0.45 * land)} 0%, rgba(255,122,77,0) 62%)`, mixBlendMode: "screen" })} />
      {retract < 1 && (
        <div style={abs({ left: cx - size / 2, top: cy - size / 2 })}>
          <Spark size={size} rot={lerp(-320, 0, land) + (t - 8) * 24} draw={1 - retract} glow={size < 900 ? 16 : 0} />
        </div>
      )}
      {ringP > 0 && sink < 1 && (
        <div style={{ ...full, overflow: "visible", transform: `translateY(${sink * 760}px) scale(${1 - sink * 0.5})`, transformOrigin: `${cx}px ${cy}px`, opacity: 1 - sink }}>
          <div style={abs({ left: cx - R, top: cy - R, width: 2 * R, height: 2 * R, borderRadius: "50%", background: `conic-gradient(from ${t * 240}deg, ${P.amber}, ${P.clay}, ${P.rose}, ${P.lilac}, ${P.sky}, ${P.sage}, ${P.amber})`, WebkitMaskImage: `radial-gradient(circle, rgba(0,0,0,0) ${Math.max(0, R - 36)}px, #000 ${Math.max(0, R - 35)}px)` })} />
          {Array.from({ length: 16 }).map((_, i) => {
            const a = (i / 16) * Math.PI * 2 + t * 1.3 + hash(i) * 0.3;
            const rr = R + 30 + burst * (40 + 100 * hash(i + 3));
            const s = (9 + 20 * hash(i + 7)) * burst;
            return <div key={i} style={abs({ left: cx + Math.cos(a) * rr - s / 2, top: cy + Math.sin(a) * rr - s / 2, width: s, height: s, borderRadius: "50%", background: SPEC[i % 6] })} />;
          })}
        </div>
      )}
      {bub > 0 && (
        <>
          {small.map(([x, y, r, c, at], i) => {
            const p = pop(t, at, 0.4, 2.4);
            if (p <= 0) return null;
            const yy = y - (t - at) * 60;
            return <div key={i} style={abs({ left: x - r * p, top: yy - r * p, width: 2 * r * p, height: 2 * r * p, borderRadius: "50%", background: `radial-gradient(circle at 35% 30%, #fff 0%, ${c} 40%, ${c} 100%)`, opacity: 1 - flood })} />;
          })}
          <div style={abs({ left: cx - BR, top: by - BR, width: 2 * BR, height: 2 * BR, borderRadius: "50%", background: `radial-gradient(circle at 50% 22%, ${P.amber} 0%, ${P.clay} 32%, ${P.rose} 62%, ${P.lilac} 100%)` })} />
        </>
      )}
    </div>
  );
};

/* ---------------- 12-14  ICON GRID WAVE ---------------- */
export const IconGrid: React.FC<{ t: number }> = ({ t }) => {
  const cols = 7, rows = 13, T = 128, G = 22;
  const x0 = (1080 - (cols * T + (cols - 1) * G)) / 2, y0 = (1920 - (rows * T + (rows - 1) * G)) / 2;
  const cc = 3, cr = 6;
  const zoom = eExpIn(ramp(t, 13.45, 14.0));
  const S = lerp(1.25, 1.0, eOut(ramp(t, 12.0, 12.8))) * (1 + zoom * 15);
  const ox = x0 + cc * (T + G) + T / 2, oy = y0 + cr * (T + G) + T / 2;
  const rot = lerp(-7, 0, eOut(ramp(t, 12.0, 13.0)));
  return (
    <div style={{ ...full, background: "radial-gradient(ellipse 80% 60% at 50% 50%, #1C0E26 0%, #050308 100%)" }}>
      <div style={{ ...full, overflow: "visible", transform: `translate(${540 - ox}px, ${960 - oy}px) rotate(${rot * (1 - zoom)}deg) scale(${S})`, transformOrigin: `${ox}px ${oy}px` }}>
        {Array.from({ length: cols * rows }).map((_, k) => {
          const c = k % cols, r = Math.floor(k / cols);
          const d = Math.hypot(c - cc, r - cr);
          const p = pop(t, 12.0 + d * 0.05, 0.42, 2.2);
          if (p <= 0) return null;
          const wave = 1 + 0.09 * Math.sin(t * 7 - d * 0.9) * ramp(t, 12.5, 12.9);
          const h = (14 + c * 24 + r * 17 + hash(k) * 40) % 360;
          const center = c === cc && r === cr;
          return (
            <div key={k} style={abs({ left: x0 + c * (T + G), top: y0 + r * (T + G), width: T, height: T, borderRadius: 36, transform: `scale(${p * wave})`, background: center ? "#171513" : `linear-gradient(150deg, hsl(${h} 85% 72%) 0%, hsl(${(h + 25) % 360} 75% 55%) 100%)`, boxShadow: center ? "0 0 44px rgba(255,122,77,.85), inset 0 0 0 3px rgba(255,140,100,.8)" : `0 0 30px hsla(${h},95%,62%,.6), inset 0 0 0 2px rgba(255,255,255,.4)`, display: "flex", alignItems: "center", justifyContent: "center" })}>
              {center ? <Spark size={84} t={t} rot={t * 60} /> : <Icon kind={GLYPHS[(c * 5 + r * 3) % GLYPHS.length]} size={62} color="#fff" sw={9} />}
            </div>
          );
        })}
      </div>
      <Sweep t={t} at={12.45} dur={0.6} k={0.75} />
      <Sweep t={t} at={13.0} dur={0.5} k={0.55} angle={-20} />
    </div>
  );
};

/* ---------------- 14-17.5  DARK UI CLOUD ---------------- */
const FR = Array.from({ length: 38 }).map((_, i) => ({ x: (hash(i * 3 + 1) - 0.5) * 1500, y: (hash(i * 3 + 2) - 0.5) * 2500, z: -500 + hash(i * 3 + 3) * 900, k: i % 6, ic: GLYPHS[i % 9] }));
const glass: React.CSSProperties = { background: "rgba(255,255,255,.06)", border: "2px solid rgba(255,255,255,.11)", boxShadow: "0 16px 40px rgba(0,0,0,.45)" };
const Frag: React.FC<{ k: number; ic: IconKind; t: number; i: number }> = ({ k, ic, t, i }) => {
  const acc = [P.clay, P.amber, P.rose, P.lilac][i % 4];
  switch (k) {
    case 0: return <div style={{ ...glass, width: 250, height: 68, borderRadius: 34, display: "flex", alignItems: "center", gap: 14, padding: "0 18px" }}><div style={{ width: 38, height: 38, borderRadius: 19, background: acc }} /><div style={{ width: 110, height: 12, borderRadius: 6, background: "rgba(255,255,255,.28)" }} /><div style={{ width: 40, height: 12, borderRadius: 6, background: "rgba(255,255,255,.14)" }} /></div>;
    case 1: return <div style={{ ...glass, width: 88, height: 88, borderRadius: 44, display: "flex", alignItems: "center", justifyContent: "center" }}><Icon kind={ic} size={42} color={acc} sw={9} /></div>;
    case 2: return <div style={{ width: 104, height: 58, borderRadius: 29, background: acc, padding: 6, display: "flex", justifyContent: Math.floor(t * 2 + i) % 2 ? "flex-end" : "flex-start" }}><div style={{ width: 46, height: 46, borderRadius: 23, background: "#fff" }} /></div>;
    case 3: return <div style={{ width: 76, height: 76, borderRadius: 38, background: `conic-gradient(from ${t * 400 + i * 40}deg, ${acc} 0deg, ${acc} 250deg, rgba(255,255,255,.1) 250deg)`, WebkitMaskImage: "radial-gradient(circle, rgba(0,0,0,0) 26px, #000 27px)" }} />;
    case 4: return <div style={{ ...glass, width: 230, height: 146, borderRadius: 28, padding: 20, display: "flex", gap: 16 }}><div style={{ width: 70, height: 100, borderRadius: 16, background: `linear-gradient(160deg, ${acc}, rgba(255,255,255,.1))` }} /><div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 12, paddingTop: 8 }}>{[1, 0.7, 0.85].map((w, j) => <div key={j} style={{ width: `${w * 100}%`, height: 11, borderRadius: 6, background: "rgba(255,255,255,.2)" }} />)}</div></div>;
    default: return <div style={{ width: 70, height: 70, borderRadius: 35, background: `linear-gradient(135deg, ${P.amber}, ${acc})`, display: "flex", alignItems: "center", justifyContent: "center", boxShadow: `0 0 30px ${acc}` }}><Icon kind={ic} size={34} color="#fff" sw={10} /></div>;
  }
};
export const DarkCloud: React.FC<{ t: number }> = ({ t }) => {
  const a = (t - 14) * 0.28;
  const camZ = lerp(-150, 260, eIO(ramp(t, 14, 17)));
  const col = eIn(ramp(t, 16.95, 17.38));
  const cp = pop(t, 14.0, 0.5, 2);
  const tw = bell(t, 17.15, 17.5);
  return (
    <div style={{ ...full }}>
      <Stage t={t} look={LOOK.night} floor={1580} beams={3} ring={[540, 900, 200]} ringK={cp * (1 - col)} />
      {FR.map((f, i) => {
        const x = f.x * Math.cos(a) + f.z * Math.sin(a), z = -f.x * Math.sin(a) + f.z * Math.cos(a);
        const dz = 900 + z - camZ;
        if (dz < 80) return null;
        const s = 900 / dz;
        const p = pop(t, 14.0 + hash(i + 40) * 0.7, 0.45, 2);
        const sx = lerp(540 + x * s, 540, col), sy = lerp(900 + f.y * s, 900, col);
        const sc = s * p * (1 - col);
        if (sc <= 0.01) return null;
        return <div key={i} style={abs({ left: sx, top: sy, transform: `translate(-50%,-50%) scale(${sc})`, opacity: clamp(s * 1.3) * (1 - ramp(s, 1.7, 2.6)), filter: s < 0.75 ? `blur(${(0.75 - s) * 8}px)` : undefined, zIndex: Math.round(s * 100) })}><Frag k={f.k} ic={f.ic} t={t} i={i} /></div>;
      })}
      <div style={abs({ left: 540 - 140, top: 900 - 140, width: 280, height: 280, borderRadius: "50%", background: "radial-gradient(circle at 40% 35%, #4A2A1E 0%, #1A110D 80%)", border: "2px solid rgba(238,138,106,.5)", boxShadow: "0 0 90px rgba(217,119,87,.5)", transform: `scale(${cp * (1 - col)})`, display: "flex", alignItems: "center", justifyContent: "center", zIndex: 500 })}>
        <Spark size={160} t={t} rot={t * 50} breathe={0.06} glow={14} />
      </div>
      {t > 15.9 && col < 1 && (
        <div style={abs({ left: 540, top: 1150, transform: `translate(-50%,-50%) scale(${pop(t, 15.9, 0.4) * (1 - col)})`, zIndex: 600 })}>
          <div style={{ ...glass, display: "flex", alignItems: "center", gap: 16, padding: "18px 32px", borderRadius: 999, ...inter(34, 500, "#EDE9DF"), whiteSpace: "nowrap" }}>
            Thinking
            {[0, 1, 2].map((j) => <div key={j} style={{ width: 14, height: 14, borderRadius: 7, background: P.clay, transform: `translateY(${-8 * Math.max(0, Math.sin(t * 9 - j * 0.8))}px)` }} />)}
          </div>
        </div>
      )}
      {tw > 0 && (
        <div style={abs({ left: 540 - 40, top: 900 - 40, transform: `scale(${0.4 + tw}) rotate(${t * 200}deg)`, opacity: tw })}><Spark size={80} color="#FFE3D3" glow={20} /></div>
      )}
    </div>
  );
};

/* ---------------- 17.5-20  PHONE PROMPT ---------------- */
export const Phone: React.FC<{ w: number; h: number; screen: React.CSSProperties; children?: React.ReactNode; style?: React.CSSProperties }> = ({ w, h, screen, children, style }) => (
  <div style={{ position: "absolute", width: w, height: h, borderRadius: w * 0.14, background: "#0A0A0A", padding: w * 0.025, boxShadow: "0 60px 120px rgba(0,0,0,.45), inset 0 0 0 3px #2B2B28", ...style }}>
    <div style={{ position: "relative", width: "100%", height: "100%", borderRadius: w * 0.12, overflow: "hidden", ...screen }}>
      <div style={abs({ left: "50%", top: w * 0.03, width: w * 0.26, height: w * 0.07, marginLeft: -w * 0.13, borderRadius: 99, background: "#000", zIndex: 10 })} />
      {children}
    </div>
  </div>
);
export const PhonePrompt: React.FC<{ t: number }> = ({ t }) => {
  const W = 600, Hh = 1220;
  const enter = eOut5(ramp(t, 17.5, 17.85));
  const PROMPT = "Make my reel unforgettable";
  const q = typed(PROMPT, t, 17.8, 32);
  const done = q.length === PROMPT.length;
  const zoom = eIO(ramp(t, 18.5, 19.35));
  const px = 540, py = 980 + 300; // pill centre on screen
  const S = lerp(1, 2.3, zoom);
  const f = Math.floor(t * 30);
  return (
    <div style={{ ...full }}>
      <Stage t={t} look={LOOK.night} floor={1580} beams={4} />
      <div style={{ ...full, overflow: "visible", transform: `translateY(${(1 - enter) * 1400}px) scale(${S})`, transformOrigin: `${px}px ${py}px` }}>
        <NeonRing t={t} look={LOOK.night} x={540} y={980} r={540} k={enter} />
        <Phone w={W} h={Hh} style={{ left: 540 - W / 2, top: 980 - Hh / 2, boxShadow: "0 0 0 3px rgba(255,150,110,.65), 0 0 70px rgba(255,122,77,.5), 0 60px 120px rgba(0,0,0,.6)" }} screen={{ background: "linear-gradient(180deg, #15120F 0%, #1E1713 100%)" }}>
          <div style={abs({ left: 0, width: "100%", top: 170, textAlign: "center", fontFamily: "ISerif", fontSize: 54, color: "#EEE9DE" })}>What shall we make?</div>
          <div style={abs({ left: "50%", top: 290, marginLeft: -35 })}><Spark size={70} t={t} rot={t * 30} /></div>
          <div style={abs({ left: 26, top: 740, width: W - 2 * 26 - 30, height: 96 })}>
            <GlowPill w={W - 82} h={96} t={t} draw={1} fill="rgba(30,27,24,.96)" id="pp" sw={done ? 4 : 2} />
            <div style={abs({ left: 0, top: 0, width: W - 82, height: 96, display: "flex", alignItems: "center", padding: "0 14px 0 30px", ...inter(29, 400, "#F1EDE4"), whiteSpace: "nowrap" })}>
              <span style={{ flex: 1, overflow: "hidden" }}>{q || <span style={{ color: "#7D7A72" }}>Message Claude…</span>}{!done && q && <span style={{ display: "inline-block", width: 3, height: 34, background: P.clay, marginLeft: 2, verticalAlign: -6 }} />}</span>
              <div style={{ width: 68, height: 68, borderRadius: 34, background: `linear-gradient(135deg, ${P.amber}, ${P.clay})`, display: "flex", alignItems: "center", justifyContent: "center", transform: `scale(${t > 19.3 && t < 19.45 ? 0.84 : 1})` }}><Icon kind="up" size={32} color="#fff" sw={10} /></div>
            </div>
          </div>
          <div style={abs({ left: 18, right: 18, top: 870, bottom: 18, borderRadius: 26, background: "#1B1916", padding: 14, display: "flex", flexDirection: "column", gap: 12 })}>
            {[10, 9, 7, 3].map((n, r) => (
              <div key={r} style={{ display: "flex", gap: 9, justifyContent: "center" }}>
                {Array.from({ length: n }).map((_, k) => {
                  const lit = t < 18.65 && hash(f * 13 + r * 7 + k) > 0.93;
                  return <div key={k} style={{ width: r === 3 ? (k === 1 ? 260 : 80) : 46, height: 58, borderRadius: 10, background: lit ? P.clay : "#2C2925" }} />;
                })}
              </div>
            ))}
          </div>
        </Phone>
      </div>
    </div>
  );
};

/* ---------------- 20-22  FOUR COLOUR CARDS (hard cuts on the beat) ---------------- */
export const Aurora: React.FC<{ size: number; t: number }> = ({ size, t }) => (
  <svg width={size} height={size} viewBox="0 0 600 600" style={{ display: "block" }}>
    <defs>
      <linearGradient id="ausky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#140B2A" /><stop offset=".6" stopColor="#3B1F4E" /><stop offset="1" stopColor="#7A3A52" /></linearGradient>
      <filter id="aub" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="22" /></filter>
    </defs>
    <rect width="600" height="600" fill="url(#ausky)" />
    {Array.from({ length: 40 }).map((_, i) => <circle key={i} cx={hash(i) * 600} cy={hash(i + 50) * 330} r={1 + hash(i + 9) * 2} fill="#fff" opacity={0.4 + 0.6 * Math.abs(Math.sin(t * 3 + i))} />)}
    <g filter="url(#aub)" opacity={0.9}>
      <path d={`M -50 ${260 + 20 * Math.sin(t)} Q 150 ${120 + 30 * Math.sin(t * 1.3)} 300 220 T 650 ${150 + 20 * Math.cos(t)}`} stroke={P.teal} strokeWidth="60" fill="none" />
      <path d={`M -50 ${200 + 20 * Math.cos(t * 1.1)} Q 200 ${90} 340 170 T 650 ${110 + 25 * Math.sin(t * 0.8)}`} stroke={P.rose} strokeWidth="44" fill="none" />
      <path d="M -50 150 Q 250 60 420 120 T 650 80" stroke={P.lilac} strokeWidth="36" fill="none" />
    </g>
    <path d="M0 470 Q 120 400 260 450 T 600 420 L 600 600 L 0 600 Z" fill="#1E1028" />
    <path d="M0 520 Q 200 470 360 515 T 600 500 L 600 600 L 0 600 Z" fill="#120A19" />
  </svg>
);
const Mountains: React.FC = () => (
  <svg width={420} height={420} viewBox="0 0 420 420" style={{ display: "block" }}>
    <defs><linearGradient id="msk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7DBDEB" /><stop offset="1" stopColor="#E9F5FC" /></linearGradient></defs>
    <rect width="420" height="420" fill="url(#msk)" />
    <circle cx="300" cy="120" r="44" fill="#FFF4D2" />
    <path d="M0 300 L 110 170 L 190 250 L 270 150 L 420 290 L 420 420 L 0 420 Z" fill="#6F92B8" />
    <path d="M0 330 L 80 260 L 170 320 L 300 230 L 420 320 L 420 420 L 0 420 Z" fill="#4C6E92" />
    <rect y="350" width="420" height="70" fill="#9CC6E4" opacity=".8" />
  </svg>
);
const Flower: React.FC = () => (
  <svg width={420} height={420} viewBox="0 0 420 420" style={{ display: "block" }}>
    <rect width="420" height="420" fill="#F1E8FB" />
    <path d="M210 420 C 205 330 215 280 210 200" stroke="#5E8C52" strokeWidth="10" fill="none" />
    <path d="M210 330 C 260 300 290 310 300 280 C 260 280 230 300 210 330" fill="#7FAF6E" />
    {[0, 60, 120, 180, 240, 300].map((a) => <ellipse key={a} cx={210} cy={150} rx={34} ry={78} fill="#9B6AD8" opacity={0.9} transform={`rotate(${a} 210 200) translate(0 0)`} />)}
    <circle cx="210" cy="200" r="30" fill="#F2C86B" />
  </svg>
);
const CARD_BG = ["radial-gradient(circle at 50% 46%, #EAF8FF 0%, #86CBF2 42%, #1F5E91 100%)", "radial-gradient(circle at 50% 46%, #FF9C86 0%, #F04E45 42%, #5E0B10 100%)", "radial-gradient(circle at 50% 46%, #FFE0EE 0%, #F08DBD 42%, #741C52 100%)", "radial-gradient(circle at 50% 46%, #F3E6FF 0%, #B48AF0 42%, #34186E 100%)"];
const CARD_NEON = ["#7FDBFF", "#FFC2A6", "#FFB3DA", "#E1C8FF"];
export const WHITE = { bg0: "#000000", bg1: "#000000", a: "#FFFFFF", b: "#FFFFFF", c: "#FFFFFF" };
export const ColorCards: React.FC<{ t: number }> = ({ t }) => {
  const i = clamp(Math.floor((t - 20) / 0.5), 0, 3);
  const u = t - 20 - i * 0.5;
  const tp = eOut5(ramp(u, 0, 0.18));
  const z = lerp(0.86, 1, tp) * (1 + u * 0.08);
  const tile: React.ReactNode = [
    <Mountains key={0} />,
    <div key={1} style={{ width: 420, height: 420, background: "#F04E45", display: "flex", alignItems: "center", justifyContent: "center" }}><div style={{ width: 230, height: 360, borderRadius: 40, background: "radial-gradient(circle at 50% 75%, #E2382F 0%, #2A0C0B 60%)", boxShadow: "0 30px 60px rgba(60,0,0,.4)" }} /></div>,
    <div key={2} style={{ width: 420, height: 420, background: "linear-gradient(160deg, #F9CFE2, #EE9CC2)", display: "flex", alignItems: "center", justifyContent: "center" }}><div style={{ width: 260, height: 260, borderRadius: "50%", background: "radial-gradient(circle, #FFF2F7 0%, rgba(255,240,246,0) 70%)", filter: "blur(6px)" }} /></div>,
    <Flower key={3} />,
  ][i];
  return (
    <div style={{ ...full, background: CARD_BG[i] }}>
      <Beams t={t} look={WHITE} n={4} k={0.5} />
      <NeonRing t={t + i} look={{ ...WHITE, b: CARD_NEON[i] }} x={540} y={930} r={335 * lerp(0.9, 1, tp)} w={7} />
      <div style={abs({ left: 540 - 230, top: 930 - 230, width: 460, height: 460, borderRadius: 64, overflow: "hidden", transform: `scale(${z})`, boxShadow: "0 0 90px rgba(255,255,255,.55), 0 40px 80px rgba(0,0,0,.3)", display: "flex", alignItems: "center", justifyContent: "center", background: "#fff" })}>
        <div style={{ transform: "scale(1.1)" }}>{tile}</div>
      </div>
      <Sweep t={t} at={20.04 + i * 0.5} dur={0.42} k={0.7} />
    </div>
  );
};
export { eExpIn };
