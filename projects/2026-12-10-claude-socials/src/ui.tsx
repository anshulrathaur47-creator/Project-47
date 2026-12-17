import React from "react";
import { AbsoluteFill, continueRender, delayRender, staticFile } from "remotion";

// 16:9 motion-graphics kit (1920x1080), grown from the phone-wall reel kit and the Claude spec-ad kit.
export const W = 1920, H = 1080, FPS = 30;

// ------------------------------------------------------------------ maths
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const k01 = (t: number, a: number, d: number) => clamp((t - a) / d);
export const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
export const eOut = (x: number) => 1 - Math.pow(1 - clamp(x), 3);
export const eio = (x: number) => { x = clamp(x); return x < 0.5 ? 16 * x ** 5 : 1 - Math.pow(-2 * x + 2, 5) / 2; };
export const eio3 = (x: number) => { x = clamp(x); return x < 0.5 ? 4 * x ** 3 : 1 - Math.pow(-2 * x + 2, 3) / 2; };
export const back = (x: number, s = 1.7) => { x = clamp(x) - 1; return 1 + (s + 1) * x ** 3 + s * x ** 2; };
export const hash = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
export const pop = (lt: number, at: number, d = 0.38, from = 0.35): React.CSSProperties => {
  const k = k01(lt, at, d);
  return { opacity: clamp(k * 3), transform: `scale(${from + (1 - from) * back(k)})` };
};
export const rise = (lt: number, at: number, d = 0.45, dy = 50): React.CSSProperties => {
  const k = eOut(k01(lt, at, d));
  return { opacity: k, transform: `translateY(${(1 - k) * dy}px)` };
};
export const slideX = (lt: number, at: number, d = 0.5, dx = 120): React.CSSProperties => {
  const k = eOut(k01(lt, at, d));
  return { opacity: k, transform: `translateX(${(1 - k) * dx}px)` };
};
export const typed = (s: string, lt: number, at: number, cps = 22) => s.slice(0, Math.max(0, Math.floor((lt - at) * cps)));
export const blink = (lt: number) => (Math.floor(lt * 2.2) % 2 === 0 ? 1 : 0);
/** slow continuous camera drift for a whole scene: scale 1 -> 1+z */
export const drift = (lt: number, d: number, z = 0.06, x = 0, y = 0): React.CSSProperties => {
  const p = clamp(lt / Math.max(1, d));
  return { transform: `translate(${x * p}px, ${y * p}px) scale(${1 + z * p})` };
};

// ------------------------------------------------------------------ look
export const C = {
  bg: "#09071a", ink: "#ffffff", sub: "rgba(255,255,255,0.64)", dim: "rgba(255,255,255,0.38)", glass: "rgba(255,255,255,0.08)", line: "rgba(255,255,255,0.16)",
  violet: "#8b5cf6", pink: "#ec4899", orange: "#fb923c", yellow: "#ffd84d", green: "#34d399", red: "#f43f5e", sky: "#38bdf8", dark: "#14101f",
  clay: "#D97757", cream: "#F0EEE6", light: "#B0AEA5", cdark: "#262624", cdark2: "#1f1e1d", ctext: "#ECEAE1", cline: "#3E3D39",
};
export const HEAVY = "SPoppins", DISPLAY = "SAnton", MONO = "SMono", UI = "SInter", SERIF = "SSerif", ISERIF = "SISerif";
const FONTS: [string, string, FontFaceDescriptors?][] = [
  [HEAVY, "fonts/Poppins-Medium.ttf", { weight: "500" }],
  [HEAVY, "fonts/Poppins-SemiBold.ttf", { weight: "600" }],
  [HEAVY, "fonts/Poppins-Bold.ttf", { weight: "700" }],
  [HEAVY, "fonts/Poppins-ExtraBold.ttf", { weight: "800" }],
  [HEAVY, "fonts/Poppins-Black.ttf", { weight: "900" }],
  [DISPLAY, "fonts/Anton-Regular.ttf"],
  [MONO, "fonts/JetBrainsMono-VF.ttf", { weight: "100 800" }],
  [UI, "fonts/Inter-Regular.otf", { weight: "400" }],
  [UI, "fonts/Inter-Medium.otf", { weight: "500" }],
  [UI, "fonts/Inter-SemiBold.otf", { weight: "600" }],
  [SERIF, "fonts/SourceSerif4-VF.ttf", { weight: "200 900" }],
  [ISERIF, "fonts/InstrumentSerif-Regular.ttf"],
  [ISERIF, "fonts/InstrumentSerif-Italic.ttf", { style: "italic" }],
];
let fontsReady: Promise<unknown> | null = null;
export const Fonts: React.FC = () => {
  const [h] = React.useState(() => delayRender("fonts"));
  React.useEffect(() => {
    if (!fontsReady) fontsReady = Promise.all(FONTS.map(([n, u, d]) => new FontFace(n, `url(${staticFile(u)})`, d).load())).then((l) => l.forEach((f) => document.fonts.add(f)));
    fontsReady.then(() => continueRender(h));
  }, [h]);
  return null;
};
export const abs = (s: React.CSSProperties): React.CSSProperties => ({ position: "absolute", ...s });
export const center = (x: number, y: number, s: React.CSSProperties = {}): React.CSSProperties => ({ position: "absolute", left: x, top: y, translate: "-50% -50%", ...s });

// ------------------------------------------------------------------ background: deep night, moving violet/pink/clay light, perspective grid floor, dust
export const Bg: React.FC<{ t: number; tint?: string; tint2?: string }> = ({ t, tint = C.violet, tint2 = C.pink }) => (
  <AbsoluteFill style={{ background: C.bg, overflow: "hidden" }}>
    <AbsoluteFill style={{ background: `radial-gradient(ellipse 55% 50% at ${24 + Math.sin(t * 0.3) * 10}% ${26 + Math.cos(t * 0.23) * 8}%, ${tint}88 0%, ${tint}26 45%, transparent 75%)` }} />
    <AbsoluteFill style={{ background: `radial-gradient(ellipse 50% 45% at ${80 + Math.cos(t * 0.26) * 8}% ${70 + Math.sin(t * 0.2) * 8}%, ${tint2}66 0%, ${C.orange}22 45%, transparent 75%)` }} />
    <div style={{ position: "absolute", left: -1400, right: -1400, top: 700, height: 1100, transformOrigin: "50% 0", transform: "perspective(700px) rotateX(66deg)",
      backgroundImage: `linear-gradient(${tint}55 2px, transparent 2px), linear-gradient(90deg, ${tint}55 2px, transparent 2px)`, backgroundSize: "120px 120px",
      backgroundPosition: `0 ${(t * 50) % 120}px`, maskImage: "linear-gradient(180deg, transparent 0%, black 25%, black 55%, transparent 100%)", WebkitMaskImage: "linear-gradient(180deg, transparent 0%, black 25%, black 55%, transparent 100%)" }} />
    {Array.from({ length: 30 }, (_, i) => {
      const x = (i * 641) % W, y = (H - ((t * (14 + (i % 5) * 7) + i * 173) % (H + 200))) - 100, r = 2 + (i % 3) * 2;
      return <div key={i} style={{ position: "absolute", left: x, top: y, width: r, height: r, borderRadius: r, background: i % 2 ? tint2 : "#fff", opacity: 0.3 }} />;
    })}
    <AbsoluteFill style={{ background: "radial-gradient(ellipse 85% 85% at 50% 50%, transparent 55%, rgba(0,0,0,0.55) 100%)" }} />
  </AbsoluteFill>
);

// ------------------------------------------------------------------ glass card, chip, stamp, button
export const Glass: React.FC<{ style?: React.CSSProperties; children?: React.ReactNode; glow?: string }> = ({ style, children, glow }) => (
  <div style={{ background: "linear-gradient(160deg, rgba(255,255,255,0.13), rgba(255,255,255,0.04))", border: `2px solid ${glow ? glow + "aa" : C.line}`, borderRadius: 28,
    boxShadow: `0 30px 60px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.22)${glow ? `, 0 0 50px ${glow}44` : ""}`, backdropFilter: "blur(12px)", ...style }}>{children}</div>
);
export const Chip: React.FC<{ icon?: string; color?: string; size?: number; style?: React.CSSProperties; children?: React.ReactNode }> = ({ icon, color = C.violet, size = 30, style, children }) => (
  <div style={{ display: "inline-flex", alignItems: "center", gap: size * 0.4, padding: `${size * 0.42}px ${size * 0.8}px`, borderRadius: 999, background: "rgba(20,16,31,0.85)", border: `2.5px solid ${color}`,
    boxShadow: `0 12px 26px rgba(0,0,0,0.45), 0 0 22px ${color}55`, color: "#fff", fontFamily: HEAVY, fontWeight: 800, fontSize: size, whiteSpace: "nowrap", ...style }}>
    {icon ? <Icon name={icon} size={size * 1.15} color={color} /> : null}{children}
  </div>
);
export const Stamp: React.FC<{ color?: string; rot?: number; size?: number; style?: React.CSSProperties; children?: React.ReactNode }> = ({ color = C.green, rot = -8, size = 64, style, children }) => (
  <div style={{ display: "inline-block", padding: `${size * 0.16}px ${size * 0.42}px`, border: `${size * 0.08}px solid ${color}`, borderRadius: size * 0.2, color, fontFamily: DISPLAY, fontSize: size,
    letterSpacing: 2, transform: `rotate(${rot}deg)`, background: "rgba(9,7,26,0.78)", boxShadow: `0 0 40px ${color}55`, whiteSpace: "nowrap", ...style }}>{children}</div>
);
export const Btn: React.FC<{ color?: string; press?: number; style?: React.CSSProperties; children?: React.ReactNode; dark?: boolean }> = ({ color = C.clay, press = 0, style, children, dark }) => (
  <div style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 12, padding: "16px 34px", borderRadius: 14, background: color, color: dark ? "#141413" : "#fff",
    fontFamily: UI, fontWeight: 600, fontSize: 28, transform: `scale(${1 - 0.07 * Math.sin(clamp(press) * Math.PI)})`, boxShadow: `0 10px 24px ${color}55`, whiteSpace: "nowrap", ...style }}>{children}</div>
);
/** a big headline word set in Anton with a coloured marker swipe behind it */
export const Marker: React.FC<{ p: number; color?: string; ink?: string; size?: number; children?: React.ReactNode; style?: React.CSSProperties }> = ({ p, color = C.yellow, ink = C.dark, size = 90, children, style }) => (
  <span style={{ display: "inline-block", position: "relative", padding: `0 ${size * 0.2}px`, whiteSpace: "nowrap", ...style }}>
    <span style={{ position: "absolute", left: 0, top: size * 0.12, bottom: size * 0.04, width: `${eOut(p) * 100}%`, borderRadius: size * 0.16, background: color, boxShadow: `0 ${size * 0.08}px 0 ${C.orange}` }} />
    <span style={{ position: "relative", fontFamily: DISPLAY, fontSize: size, color: p > 0.55 ? ink : "#fff", letterSpacing: 1 }}>{children}</span>
  </span>
);
export const Check: React.FC<{ p: number; size?: number; color?: string }> = ({ p, size = 44, color = C.green }) => (
  <div style={{ width: size, height: size, borderRadius: size, background: color, display: "flex", alignItems: "center", justifyContent: "center", transform: `scale(${back(p, 2.2)})`, opacity: clamp(p * 4), flexShrink: 0, boxShadow: `0 0 20px ${color}88` }}>
    <svg width={size * 0.62} height={size * 0.62} viewBox="0 0 24 24"><path d="M4.5 12.5l4.5 4.5L19.5 6.5" fill="none" stroke="#08120e" strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - clamp(p * 1.6 - 0.3)} /></svg>
  </div>
);
export const Cross: React.FC<{ p: number; size?: number; color?: string }> = ({ p, size = 44, color = C.red }) => (
  <div style={{ width: size, height: size, borderRadius: size, background: color, display: "flex", alignItems: "center", justifyContent: "center", transform: `scale(${back(p, 2.2)})`, opacity: clamp(p * 4), flexShrink: 0, boxShadow: `0 0 20px ${color}88` }}>
    <svg width={size * 0.55} height={size * 0.55} viewBox="0 0 24 24"><path d="M5 5l14 14M19 5L5 19" fill="none" stroke="#fff" strokeWidth={3.6} strokeLinecap="round" /></svg>
  </div>
);
export const Spinner: React.FC<{ lt: number; size?: number; color?: string }> = ({ lt, size = 40, color = C.clay }) => (
  <svg width={size} height={size} viewBox="0 0 40 40" style={{ transform: `rotate(${lt * 400}deg)`, flexShrink: 0 }}>
    <circle cx={20} cy={20} r={15} fill="none" stroke={color + "33"} strokeWidth={5} /><path d="M20 5 A15 15 0 0 1 35 20" fill="none" stroke={color} strokeWidth={5} strokeLinecap="round" />
  </svg>
);
export const Bar: React.FC<{ p: number; w?: number; h?: number; color?: string; style?: React.CSSProperties }> = ({ p, w = 300, h = 12, color = C.green, style }) => (
  <div style={{ width: w, height: h, borderRadius: h, background: "rgba(255,255,255,0.12)", overflow: "hidden", ...style }}>
    <div style={{ width: `${clamp(p) * 100}%`, height: "100%", borderRadius: h, background: `linear-gradient(90deg, ${color}aa, ${color})`, boxShadow: `0 0 14px ${color}` }} />
  </div>
);

// ------------------------------------------------------------------ our own code-drawn spark (stands for Claude; not the official logo file)
const RAYS: [number, number][] = [[0, 1], [29, 0.8], [61, 0.94], [90, 0.72], [118, 0.97], [151, 0.8], [182, 0.92], [209, 0.75], [238, 1], [271, 0.83], [299, 0.9], [332, 0.78]];
export const Spark: React.FC<{ size: number; color?: string; rot?: number; t?: number; breathe?: number; glow?: number; style?: React.CSSProperties }> = ({ size, color = C.clay, rot = 0, t = 0, breathe = 0, glow = 0, style }) => (
  <svg width={size} height={size} viewBox="-100 -100 200 200" style={{ overflow: "visible", transform: `rotate(${rot}deg)`, filter: glow ? `drop-shadow(0 0 ${glow}px ${color})` : undefined, flexShrink: 0, ...style }}>
    {RAYS.map(([a, l], i) => {
      const L = Math.max(8, 96 * l * (1 + breathe * Math.sin(t * 5.5 + i * 1.7)));
      return <path key={i} d={`M 5 -9 L ${L - 4.4} -4.4 A 4.4 4.4 0 0 1 ${L - 4.4} 4.4 L 5 9 Z`} fill={color} transform={`rotate(${a})`} />;
    })}
    <circle r={13} fill={color} />
  </svg>
);

// ------------------------------------------------------------------ platforms: generic tiles (brand colour + simple glyph + name), no official logo files
export type PlatId = "yt" | "ig" | "li" | "x" | "th" | "fb" | "tt" | "pin" | "bs" | "gb";
export const PLAT: Record<PlatId, { name: string; bg: string; fg: string; glyph: string }> = {
  yt: { name: "YouTube", bg: "#ff2d2d", fg: "#fff", glyph: "play" },
  ig: { name: "Instagram", bg: "linear-gradient(45deg,#f9a825,#e1306c 50%,#8e3bd8)", fg: "#fff", glyph: "camera2" },
  li: { name: "LinkedIn", bg: "#0a66c2", fg: "#fff", glyph: "in" },
  x: { name: "X", bg: "#000", fg: "#fff", glyph: "X" },
  th: { name: "Threads", bg: "#111", fg: "#fff", glyph: "@" },
  fb: { name: "Facebook", bg: "#1877f2", fg: "#fff", glyph: "f" },
  tt: { name: "TikTok", bg: "#111", fg: "#25f4ee", glyph: "music" },
  pin: { name: "Pinterest", bg: "#e60023", fg: "#fff", glyph: "P" },
  bs: { name: "Bluesky", bg: "#1185fe", fg: "#fff", glyph: "sky" },
  gb: { name: "Google Biz", bg: "#34a853", fg: "#fff", glyph: "G" },
};
export const Plat: React.FC<{ id: PlatId; size?: number; label?: boolean; style?: React.CSSProperties }> = ({ id, size = 90, label = false, style }) => {
  const p = PLAT[id];
  const g = p.glyph;
  const glyph = g === "play" || g === "camera2" || g === "music" || g === "sky"
    ? <Icon name={g} size={size * 0.56} color={p.fg} sw={2.3} />
    : <span style={{ fontFamily: g === "in" ? UI : HEAVY, fontWeight: 800, fontSize: size * (g.length > 1 ? 0.44 : 0.52), color: p.fg, lineHeight: 1 }}>{g}</span>;
  return (
    <div style={{ display: "inline-flex", flexDirection: "column", alignItems: "center", gap: size * 0.12, ...style }}>
      <div style={{ width: size, height: size, borderRadius: size * 0.26, background: p.bg, display: "flex", alignItems: "center", justifyContent: "center", border: "2px solid rgba(255,255,255,0.18)",
        boxShadow: `0 ${size * 0.12}px ${size * 0.3}px rgba(0,0,0,0.5)` }}>{glyph}</div>
      {label ? <div style={{ fontFamily: HEAVY, fontWeight: 700, fontSize: Math.max(18, size * 0.24), color: "#fff", whiteSpace: "nowrap" }}>{p.name}</div> : null}
    </div>
  );
};

// ------------------------------------------------------------------ windows: a browser/app window frame and a Claude-style chat window (our own design)
export const Win: React.FC<{ w: number; h: number; title?: string; url?: string; dark?: boolean; style?: React.CSSProperties; children?: React.ReactNode; accent?: string }> = ({ w, h, title, url, dark = true, style, children, accent }) => (
  <div style={{ width: w, height: h, borderRadius: 18, overflow: "hidden", background: dark ? "#16131f" : "#fafaf7", border: `2px solid ${accent ?? "rgba(255,255,255,0.14)"}`,
    boxShadow: `0 40px 80px rgba(0,0,0,0.55)${accent ? `, 0 0 40px ${accent}55` : ""}`, display: "flex", flexDirection: "column", ...style }}>
    <div style={{ height: 50, flexShrink: 0, background: dark ? "#221e2e" : "#ebe9e2", display: "flex", alignItems: "center", gap: 10, padding: "0 18px", borderBottom: `1px solid ${dark ? "rgba(255,255,255,0.08)" : "#d8d5cc"}` }}>
      {["#ff5f57", "#febc2e", "#28c840"].map((c) => <div key={c} style={{ width: 14, height: 14, borderRadius: 14, background: c }} />)}
      {title ? <div style={{ marginLeft: 14, padding: "6px 16px", borderRadius: 9, background: dark ? "#16131f" : "#fafaf7", fontFamily: UI, fontWeight: 500, fontSize: 19, color: dark ? "#ddd" : "#333", whiteSpace: "nowrap" }}>{title}</div> : null}
      {url ? <div style={{ marginLeft: 10, flex: 1, padding: "6px 16px", borderRadius: 9, background: dark ? "rgba(255,255,255,0.06)" : "#fff", fontFamily: UI, fontSize: 17, color: dark ? "#999" : "#666", whiteSpace: "nowrap", overflow: "hidden" }}>{url}</div> : null}
    </div>
    <div style={{ flex: 1, position: "relative", overflow: "hidden" }}>{children}</div>
  </div>
);
export const ClaudeHead: React.FC<{ t: number; size?: number; light?: boolean }> = ({ t, size = 34, light }) => (
  <div style={{ display: "flex", alignItems: "center", gap: size * 0.4 }}>
    <Spark size={size} t={t} breathe={0.06} />
    <span style={{ fontFamily: SERIF, fontWeight: 500, fontSize: size * 0.95, color: light ? "#141413" : C.ctext }}>Claude</span>
  </div>
);

// ------------------------------------------------------------------ cursor with click ripple; path = [[time, x, y, click?], ...]
export const Cursor: React.FC<{ lt: number; path: [number, number, number, number?][] }> = ({ lt, path }) => {
  let x = path[0][1], y = path[0][2];
  for (let i = 1; i < path.length; i++) {
    const [t0, x0, y0] = path[i - 1], [t1, x1, y1] = path[i];
    if (lt >= t1) { x = x1; y = y1; continue; }
    if (lt > t0) { const p = eio3((lt - t0) / (t1 - t0)); x = lerp(x0, x1, p); y = lerp(y0, y1, p); }
    break;
  }
  const clicks = path.filter((p) => p[3]).map((p) => p[0]);
  const ck = clicks.map((c) => k01(lt, c, 0.45)).find((k) => k > 0 && k < 1) ?? 0;
  const down = clicks.some((c) => lt >= c && lt < c + 0.12);
  return (
    <div style={{ position: "absolute", left: x, top: y, pointerEvents: "none", zIndex: 50 }}>
      {ck > 0 ? <div style={{ position: "absolute", left: -40 * ck, top: -40 * ck, width: 80 * ck, height: 80 * ck, borderRadius: 999, border: `4px solid ${C.yellow}`, opacity: 1 - ck }} /> : null}
      <svg width={44} height={44} viewBox="0 0 24 24" style={{ transform: `scale(${down ? 0.85 : 1})`, transformOrigin: "0 0", filter: "drop-shadow(0 4px 6px rgba(0,0,0,0.5))" }}>
        <path d="M3 2l15 9.5-6.6 1.4 3.9 7.3-2.7 1.4-3.9-7.3L3 19z" fill="#fff" stroke="#111" strokeWidth={1.3} strokeLinejoin="round" />
      </svg>
    </div>
  );
};

// ------------------------------------------------------------------ line icons (drawn here)
export const Icon: React.FC<{ name: string; size?: number; color?: string; sw?: number }> = ({ name, size = 48, color = "#fff", sw = 2 }) => {
  const f = { fill: color, stroke: "none" };
  const p: Record<string, React.ReactNode> = {
    heart: <path d="M12 20s-7-4.4-9.3-8.6C1.2 8.4 3 5 6.4 5c2 0 3.3 1.1 4 2.3h3.2C14.3 6.1 15.6 5 17.6 5 21 5 22.8 8.4 21.3 11.4 19 15.6 12 20 12 20z" {...f} />,
    chat: <path d="M4 5h16v11H9l-5 4V5z" />,
    camera: <><rect x="2.5" y="7" width="13" height="10" rx="2" /><path d="M15.5 10.5l6-3.5v10l-6-3.5" /></>,
    camera2: <><rect x="3.5" y="3.5" width="17" height="17" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17" cy="7" r="0.8" {...f} /></>,
    spark: <path d="M12 2.5l2.2 6.3 6.3 2.2-6.3 2.2L12 19.5l-2.2-6.3L3.5 11l6.3-2.2z" />,
    music: <><path d="M9 18V6l11-2v12" /><circle cx="6.5" cy="18" r="2.5" /><circle cx="17.5" cy="16" r="2.5" /></>,
    sky: <path d="M5 5c3 2 5.5 5 7 8 1.5-3 4-6 7-8 2-1 2 2 1.5 4-.6 2.5-3 3-5 3 2 .5 3 2 1 4-2 2.5-4 1-4.5-1-.5 2-2.5 3.5-4.5 1-2-2-1-3.5 1-4-2 0-4.4-.5-5-3C3 7 3 4 5 5z" {...f} />,
    link: <><path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1.3 1.3" /><path d="M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1.3-1.3" /></>,
    send: <path d="M3 11.5L21 3l-6.5 18-3-7.5L3 11.5z" />,
    upload: <><path d="M12 16V4M7 9l5-5 5 5" /><path d="M4 15v4a1 1 0 001 1h14a1 1 0 001-1v-4" /></>,
    check: <path d="M4.5 12.5l4.5 4.5L19.5 6.5" />,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3.5 2" /></>,
    folder: <path d="M3 6.5a1.5 1.5 0 011.5-1.5H10l2 2.5h7.5A1.5 1.5 0 0121 9v9a1.5 1.5 0 01-1.5 1.5h-15A1.5 1.5 0 013 18V6.5z" />,
    gear: <><circle cx="12" cy="12" r="3.2" /><path d="M12 2.8v2.6M12 18.6v2.6M2.8 12h2.6M18.6 12h2.6M5.5 5.5l1.8 1.8M16.7 16.7l1.8 1.8M5.5 18.5l1.8-1.8M16.7 7.3l1.8-1.8" /></>,
    eye: <><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>,
    play: <path d="M8 5l11 7-11 7V5z" {...f} />,
    user: <><circle cx="12" cy="8" r="4" /><path d="M4 21c1.3-4 4.4-6 8-6s6.7 2 8 6" /></>,
    lock: <><rect x="4.5" y="10.5" width="15" height="10" rx="2" /><path d="M8 10.5V7.5a4 4 0 018 0v3" /><circle cx="12" cy="15.5" r="1.3" {...f} /></>,
    unlock: <><rect x="4.5" y="10.5" width="15" height="10" rx="2" /><path d="M8 10.5V7.5a4 4 0 017.6-1.6" /></>,
    shield: <><path d="M12 2.8l7.5 3v6c0 4.6-3.2 8-7.5 9.4C7.7 19.8 4.5 16.4 4.5 11.8v-6z" /><path d="M8.6 12l2.4 2.4 4.4-4.6" /></>,
    bot: <><rect x="4" y="8" width="16" height="11" rx="3" /><path d="M12 4v4M9 13h.01M15 13h.01M9 16.2h6" /><circle cx="12" cy="3.5" r="1" {...f} /></>,
    server: <><rect x="3.5" y="4" width="17" height="6.5" rx="1.6" /><rect x="3.5" y="13.5" width="17" height="6.5" rx="1.6" /><path d="M7 7.2h.01M7 16.8h.01M11 7.2h6M11 16.8h6" /></>,
    calendar: <><rect x="3.5" y="5" width="17" height="15.5" rx="2.2" /><path d="M3.5 10h17M8 3v4M16 3v4" /></>,
    chart: <><path d="M4 4v16h16" /><path d="M8 16v-4M12 16V8M16 16v-6" /></>,
    bell: <><path d="M6 16V11a6 6 0 0112 0v5l1.5 2h-15z" /><path d="M10 20.5a2 2 0 004 0" /></>,
    thumb: <><path d="M7.5 10.5v9h-3v-9z" /><path d="M7.5 10.5l3.8-6.5c1.4 0 2.2 1 2 2.4l-.6 3.6h5.4a1.8 1.8 0 011.8 2.1l-1.2 6.6a2 2 0 01-2 1.8H7.5" /></>,
    key: <><circle cx="7.5" cy="14.5" r="4" /><path d="M10.5 11.5l8.5-8.5M16 6l2.5 2.5M13.5 8.5l2 2" /></>,
    plug: <><path d="M9 3v5M15 3v5" /><path d="M6 8h12v3a6 6 0 01-12 0z" /><path d="M12 17v4" /></>,
    hash: <path d="M5 9h15M4 15h15M10 3.5L8 20.5M16 3.5l-2 17" />,
    tag: <><path d="M3.5 12.5V4.5a1 1 0 011-1h8l8 8-9 9z" /><circle cx="8" cy="8" r="1.4" {...f} /></>,
    brain: <><path d="M9 4.5a3 3 0 00-3 3 3 3 0 00-2 5 3 3 0 002 4.5 3 3 0 003 2.5V4.5z" /><path d="M15 4.5a3 3 0 013 3 3 3 0 012 5 3 3 0 01-2 4.5 3 3 0 01-3 2.5V4.5z" /></>,
    term: <><rect x="2.5" y="4" width="19" height="16" rx="2.5" /><path d="M6.5 9l3 3-3 3M11.5 15.5h6" /></>,
    bolt: <path d="M13 2.5L4.5 13.5H11l-1 8 8.5-11H12z" />,
    mail: <><rect x="3" y="5.5" width="18" height="13" rx="2" /><path d="M3.5 6.5l8.5 6.5 8.5-6.5" /></>,
    comment: <><path d="M4 5.5h16v10.5H10l-4.5 3.8V16H4z" /><path d="M8 9.5h8M8 12.5h5" /></>,
    refresh: <><path d="M20 12a8 8 0 01-14.3 4.9M4 12A8 8 0 0118.3 7.1" /><path d="M18.5 3v4.3h-4.3M5.5 21v-4.3h4.3" /></>,
    search: <><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5l5 5" /></>,
    fire: <path d="M12 21.5c-4 0-6.8-2.7-6.8-6.3 0-3.4 2.4-5.4 3.8-7.6.4 1.7 1.3 2.8 2.4 3.3C11 7.6 12.4 4.6 15 2.5c-.3 3 1.3 4.8 2.6 6.6 1.1 1.6 1.9 3.4 1.9 5.6 0 4.1-3.2 6.8-7.5 6.8z" />,
    video: <><rect x="2.5" y="5" width="19" height="14" rx="2.5" /><path d="M10 9l5 3-5 3z" {...f} /></>,
    doc: <><path d="M6 2.5h8l4.5 4.5v14.5H6z" /><path d="M14 2.5V7h4.5M9 12h6M9 15.5h6" /></>,
    x: <path d="M5 5l14 14M19 5L5 19" />,
    flow: <><rect x="2.5" y="9" width="5" height="6" rx="1.2" /><rect x="16.5" y="3.5" width="5" height="6" rx="1.2" /><rect x="16.5" y="14.5" width="5" height="6" rx="1.2" /><path d="M7.5 12h4.5M12 12V6.5h4.5M12 12v5.5h4.5" /></>,
    target: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1.4" {...f} /></>,
    globe: <><circle cx="12" cy="12" r="9" /><ellipse cx="12" cy="12" rx="4" ry="9" /><path d="M3 12h18" /></>,
    rocket: <><path d="M12 2.5c3.5 2 5.5 5.6 5 10.5l-2.5 3h-5L7 13c-.5-4.9 1.5-8.5 5-10.5z" /><circle cx="12" cy="9" r="1.8" /><path d="M9.5 16l-2.5 4.5 3.5-1.5M14.5 16l2.5 4.5-3.5-1.5" /></>,
    pause: <path d="M8 5v14M16 5v14" />,
    star: <path d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z" />,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" style={{ display: "block", flexShrink: 0 }}>{p[name] ?? p.spark}</svg>;
};
