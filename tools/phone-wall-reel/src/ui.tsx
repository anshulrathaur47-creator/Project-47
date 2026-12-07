import React from "react";
import { AbsoluteFill, Loop, OffthreadVideo, continueRender, delayRender, staticFile } from "remotion";

// ------------------------------------------------------------------ maths
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const k01 = (t: number, a: number, d: number) => clamp((t - a) / d);
export const eOut = (x: number) => 1 - Math.pow(1 - clamp(x), 3);
export const eio = (x: number) => { x = clamp(x); return x < 0.5 ? 16 * x ** 5 : 1 - Math.pow(-2 * x + 2, 5) / 2; };
export const back = (x: number, s = 1.7) => { x = clamp(x) - 1; return 1 + (s + 1) * x ** 3 + s * x ** 2; };
// an element that pops in at `at` (seconds of scene time) with an overshoot
export const pop = (lt: number, at: number, d = 0.38, from = 0.35): React.CSSProperties => {
  const k = k01(lt, at, d);
  return { opacity: clamp(k * 3), transform: `scale(${from + (1 - from) * back(k)})` };
};
export const rise = (lt: number, at: number, d = 0.4, dy = 40): React.CSSProperties => {
  const k = eOut(k01(lt, at, d));
  return { opacity: k, transform: `translateY(${(1 - k) * dy}px)` };
};
export const typed = (s: string, lt: number, at: number, cps = 16) => s.slice(0, Math.max(0, Math.floor((lt - at) * cps)));

// ------------------------------------------------------------------ look
export const C = {
  bg: "#07061a", ink: "#ffffff", sub: "rgba(255,255,255,0.62)", glass: "rgba(255,255,255,0.08)", line: "rgba(255,255,255,0.16)",
  violet: "#8b5cf6", pink: "#ec4899", orange: "#fb923c", yellow: "#ffd84d", green: "#34d399", red: "#f43f5e", dark: "#14101f",
};
export const HEAVY = "PWPoppins", DISPLAY = "PWAnton", MONO = "PWMono";
const css = `
@font-face { font-family: 'PWPoppins'; font-weight: 500; src: url('${staticFile("fonts/Poppins-Medium.ttf")}'); }
@font-face { font-family: 'PWPoppins'; font-weight: 600; src: url('${staticFile("fonts/Poppins-SemiBold.ttf")}'); }
@font-face { font-family: 'PWPoppins'; font-weight: 700; src: url('${staticFile("fonts/Poppins-Bold.ttf")}'); }
@font-face { font-family: 'PWPoppins'; font-weight: 800; src: url('${staticFile("fonts/Poppins-ExtraBold.ttf")}'); }
@font-face { font-family: 'PWPoppins'; font-weight: 900; src: url('${staticFile("fonts/Poppins-Black.ttf")}'); }
@font-face { font-family: 'PWAnton'; src: url('${staticFile("fonts/Anton-Regular.ttf")}'); }
@font-face { font-family: 'PWMono'; font-weight: 100 800; src: url('${staticFile("fonts/JetBrainsMono-VF.ttf")}'); }
`;
let fontsReady: Promise<unknown> | null = null;
export const Fonts: React.FC = () => {
  const [handle] = React.useState(() => delayRender("fonts"));
  React.useEffect(() => {
    if (!fontsReady) fontsReady = Promise.all(["500", "600", "700", "800", "900"].map((w) => document.fonts.load(`${w} 40px PWPoppins`)).concat([document.fonts.load("40px PWAnton"), document.fonts.load("500 40px PWMono")]));
    fontsReady.then(() => continueRender(handle));
  }, [handle]);
  return <style>{css}</style>;
};

// ------------------------------------------------------------------ background: deep night with moving violet/pink/orange light and a perspective grid floor
export const Bg: React.FC<{ t: number }> = ({ t }) => (
  <AbsoluteFill style={{ background: "linear-gradient(165deg, #2b0f63 0%, #4c1172 42%, #2a0b4f 72%, #12093a 100%)", overflow: "hidden" }}>
    <AbsoluteFill style={{ background: `radial-gradient(ellipse 55% 30% at ${70 + Math.sin(t * 0.25) * 12}% ${12 + Math.cos(t * 0.31) * 5}%, #22d3ee66 0%, #22d3ee22 45%, transparent 75%)` }} />
    <AbsoluteFill style={{ background: `radial-gradient(ellipse 70% 40% at ${30 + Math.sin(t * 0.35) * 12}% ${22 + Math.cos(t * 0.27) * 6}%, ${C.violet}aa 0%, ${C.violet}33 45%, transparent 75%)` }} />
    <AbsoluteFill style={{ background: `radial-gradient(ellipse 60% 35% at ${78 + Math.cos(t * 0.3) * 10}% ${70 + Math.sin(t * 0.22) * 6}%, ${C.pink}88 0%, ${C.orange}33 45%, transparent 75%)` }} />
    <div style={{ position: "absolute", left: -600, right: -600, top: 1180, height: 1400, transformOrigin: "50% 0", transform: "perspective(700px) rotateX(64deg)",
      backgroundImage: `linear-gradient(${C.violet}55 2px, transparent 2px), linear-gradient(90deg, ${C.violet}55 2px, transparent 2px)`, backgroundSize: "120px 120px",
      backgroundPosition: `0 ${(t * 60) % 120}px`, maskImage: "linear-gradient(180deg, transparent 0%, black 30%, black 60%, transparent 100%)", WebkitMaskImage: "linear-gradient(180deg, transparent 0%, black 30%, black 60%, transparent 100%)" }} />
    {Array.from({ length: 26 }, (_, i) => {
      const x = (i * 397) % 1080, y = (1920 - ((t * (18 + (i % 5) * 9) + i * 211) % 2100)) - 100, r = 2 + (i % 3) * 2;
      return <div key={i} style={{ position: "absolute", left: x, top: y, width: r, height: r, borderRadius: r, background: i % 2 ? C.pink : "#fff", opacity: 0.35 }} />;
    })}
  </AbsoluteFill>
);

// ------------------------------------------------------------------ phone mockup
export const Phone: React.FC<{ w?: number; style?: React.CSSProperties; glow?: string; children?: React.ReactNode }> = ({ w = 380, style, glow = C.violet, children }) => {
  const h = w * 2.05, r = w * 0.14;
  return (
    <div style={{ width: w, height: h, borderRadius: r, background: "linear-gradient(160deg, #2b2b38, #0c0c12 40%, #1c1c26)", padding: w * 0.028, boxSizing: "border-box",
      boxShadow: `0 ${w * 0.1}px ${w * 0.22}px rgba(0,0,0,0.6), 0 0 ${w * 0.18}px ${glow}55`, position: "relative", ...style }}>
      <div style={{ width: "100%", height: "100%", borderRadius: r * 0.82, overflow: "hidden", position: "relative", background: "#000" }}>
        {children}
        <div style={{ position: "absolute", top: w * 0.03, left: "50%", width: w * 0.28, height: w * 0.075, marginLeft: -w * 0.14, borderRadius: w, background: "#000" }} />
      </div>
    </div>
  );
};
// one of our earlier reels playing on a phone screen, with a generic Shorts-style overlay (no third-party logos)
export const ReelScreen: React.FC<{ clip: number; handle?: string; title?: string; ui?: boolean; offset?: number }> = ({ clip, handle, title, ui = true, offset = 0 }) => (
  <AbsoluteFill>
    {/* clips are 6 s (180 frames); loop only the part after the start offset so the screen never goes black */}
    <Loop durationInFrames={180 - (offset % 60)}>
      <OffthreadVideo src={staticFile(`clips/c${clip % 12}.mp4`)} muted startFrom={offset % 60} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
    </Loop>
    {ui ? (
      <>
        <AbsoluteFill style={{ background: "linear-gradient(180deg, transparent 62%, rgba(0,0,0,0.55) 100%)" }} />
        <div style={{ position: "absolute", right: "5%", bottom: "16%", display: "flex", flexDirection: "column", gap: "9%", alignItems: "center", width: "12%" }}>
          {["heart", "chat", "share"].map((n) => <Icon key={n} name={n} size={30} color="#fff" />)}
        </div>
        <div style={{ position: "absolute", left: "6%", bottom: "6%", right: "22%", color: "#fff", fontFamily: HEAVY, fontWeight: 700, fontSize: 15, lineHeight: 1.3 }}>
          <div>{handle ?? "@anshul_rathaur47"}</div>
          {title ? <div style={{ fontWeight: 500, opacity: 0.85 }}>{title}</div> : null}
        </div>
      </>
    ) : null}
  </AbsoluteFill>
);

// ------------------------------------------------------------------ glass card, chip, stamp
export const Glass: React.FC<{ style?: React.CSSProperties; children?: React.ReactNode }> = ({ style, children }) => (
  <div style={{ background: "linear-gradient(160deg, rgba(255,255,255,0.14), rgba(255,255,255,0.04))", border: `2px solid ${C.line}`, borderRadius: 34,
    boxShadow: "0 30px 60px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.25)", backdropFilter: "blur(12px)", ...style }}>{children}</div>
);
export const Chip: React.FC<{ icon?: string; color?: string; style?: React.CSSProperties; children?: React.ReactNode }> = ({ icon, color = C.violet, style, children }) => (
  <div style={{ display: "inline-flex", alignItems: "center", gap: 14, padding: "16px 28px", borderRadius: 999, background: "rgba(20,16,31,0.82)", border: `2.5px solid ${color}`,
    boxShadow: `0 14px 30px rgba(0,0,0,0.45), 0 0 26px ${color}66`, color: "#fff", fontFamily: HEAVY, fontWeight: 800, fontSize: 36, whiteSpace: "nowrap", ...style }}>
    {icon ? <Icon name={icon} size={40} color={color} /> : null}{children}
  </div>
);
export const Stamp: React.FC<{ color?: string; rot?: number; size?: number; style?: React.CSSProperties; children?: React.ReactNode }> = ({ color = C.green, rot = -8, size = 64, style, children }) => (
  <div style={{ display: "inline-block", padding: `${size * 0.18}px ${size * 0.45}px`, border: `${size * 0.09}px solid ${color}`, borderRadius: size * 0.22, color, fontFamily: DISPLAY, fontSize: size,
    letterSpacing: 2, transform: `rotate(${rot}deg)`, background: "rgba(7,6,26,0.7)", boxShadow: `0 0 40px ${color}55`, whiteSpace: "nowrap", ...style }}>{children}</div>
);

// ------------------------------------------------------------------ line icons (drawn here, no brand logos)
export const Icon: React.FC<{ name: string; size?: number; color?: string; sw?: number }> = ({ name, size = 48, color = "#fff", sw = 2 }) => {
  const p: Record<string, React.ReactNode> = {
    heart: <path d="M12 20s-7-4.4-9.3-8.6C1.2 8.4 3 5 6.4 5c2 0 3.3 1.1 4 2.3h3.2C14.3 6.1 15.6 5 17.6 5 21 5 22.8 8.4 21.3 11.4 19 15.6 12 20 12 20z" fill={color} stroke="none" />,
    chat: <path d="M4 5h16v11H9l-5 4V5z" fill={color} stroke="none" />,
    share: <path d="M14 4l7 7-7 7v-4c-5 0-8 1.5-11 5 1-6 4-10 11-11V4z" fill={color} stroke="none" />,
    camera: <><rect x="2.5" y="7" width="13" height="10" rx="2" /><path d="M15.5 10.5l6-3.5v10l-6-3.5" /></>,
    scissors: <><circle cx="6" cy="6.5" r="2.6" /><circle cx="6" cy="17.5" r="2.6" /><path d="M8.2 8l12 9M8.2 16l12-9" /></>,
    pen: <><path d="M4 20l1.2-4.6L16 4.6a2 2 0 012.8 0l.6.6a2 2 0 010 2.8L8.6 18.8 4 20z" /><path d="M14 6.6l3.4 3.4" /></>,
    mic: <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11a6.5 6.5 0 0013 0M12 17.5V21" /></>,
    cc: <><rect x="2.5" y="5" width="19" height="14" rx="3" /><path d="M10.5 10.2a2.6 2.6 0 100 3.6M17 10.2a2.6 2.6 0 100 3.6" /></>,
    spark: <path d="M12 2.5l2.2 6.3 6.3 2.2-6.3 2.2L12 19.5l-2.2-6.3L3.5 11l6.3-2.2z" />,
    music: <><path d="M9 18V6l11-2v12" /><circle cx="6.5" cy="18" r="2.5" /><circle cx="17.5" cy="16" r="2.5" /></>,
    link: <><path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1.3 1.3" /><path d="M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1.3-1.3" /></>,
    send: <path d="M3 11.5L21 3l-6.5 18-3-7.5L3 11.5z" />,
    upload: <><path d="M12 16V4M7 9l5-5 5 5" /><path d="M4 15v4a1 1 0 001 1h14a1 1 0 001-1v-4" /></>,
    check: <path d="M4.5 12.5l4.5 4.5L19.5 6.5" />,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3.5 2" /></>,
    sun: <><circle cx="12" cy="12" r="4.2" /><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.2 5.2L7 7M17 17l1.8 1.8M5.2 18.8L7 17M17 7l1.8-1.8" /></>,
    folder: <path d="M3 6.5a1.5 1.5 0 011.5-1.5H10l2 2.5h7.5A1.5 1.5 0 0121 9v9a1.5 1.5 0 01-1.5 1.5h-15A1.5 1.5 0 013 18V6.5z" />,
    gear: <><circle cx="12" cy="12" r="3.2" /><path d="M12 2.8v2.6M12 18.6v2.6M2.8 12h2.6M18.6 12h2.6M5.5 5.5l1.8 1.8M16.7 16.7l1.8 1.8M5.5 18.5l1.8-1.8M16.7 7.3l1.8-1.8" /></>,
    eye: <><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>,
    play: <path d="M8 5l11 7-11 7V5z" fill={color} stroke="none" />,
    user: <><circle cx="12" cy="8" r="4" /><path d="M4 21c1.3-4 4.4-6 8-6s6.7 2 8 6" /></>,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" style={{ display: "block", flexShrink: 0 }}>{p[name]}</svg>;
};
