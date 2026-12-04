import React from "react";
import { AbsoluteFill, OffthreadVideo, Loop, staticFile, continueRender, delayRender, useCurrentFrame } from "remotion";

// ------------------------------------------------------------------ design tokens
export const C = {
  bg0: "#07070c", bg1: "#0e0e18", panel: "rgba(22,22,34,0.78)", line: "rgba(255,255,255,0.09)", text: "#f4f1ea", dim: "rgba(244,241,234,0.55)",
  orange: "#ff8a3d", amber: "#ffb547", yellow: "#ffd84a", cyan: "#39d0ff", violet: "#9a6bff", green: "#3ee08a", red: "#ff4d5e", pink: "#ff5fa2",
};
export const SANS = "Poppins, sans-serif";
export const MONO = "'JetBrains Mono', monospace";
export const SERIF = "'Playfair Display', serif";
export const EMOJI = "'Noto Color Emoji'";

const FONT_CSS = `
@font-face { font-family: 'Poppins'; font-weight: 700; src: url('${staticFile("fonts/Poppins-Bold.ttf")}'); }
@font-face { font-family: 'Poppins'; font-weight: 800; src: url('${staticFile("fonts/Poppins-ExtraBold.ttf")}'); }
@font-face { font-family: 'Poppins'; font-weight: 900; src: url('${staticFile("fonts/Poppins-Black.ttf")}'); }
@font-face { font-family: 'JetBrains Mono'; font-weight: 100 800; src: url('${staticFile("fonts/JetBrainsMono-VF.ttf")}'); }
@font-face { font-family: 'Playfair Display'; font-style: italic; font-weight: 400 900; src: url('${staticFile("fonts/PlayfairDisplay-Italic-VF.ttf")}'); }
@font-face { font-family: 'Anton'; src: url('${staticFile("fonts/Anton-Regular.ttf")}'); }`;
let fontsReady: Promise<unknown> | null = null;
export const Fonts: React.FC = () => {
  const [h] = React.useState(() => delayRender("fonts"));
  React.useEffect(() => {
    if (!fontsReady) fontsReady = Promise.all(["700 40px Poppins", "800 40px Poppins", "900 40px Poppins", "500 40px 'JetBrains Mono'", "italic 700 40px 'Playfair Display'", "40px Anton", "40px 'Noto Color Emoji'"].map((f) => document.fonts.load(f)));
    fontsReady.then(() => continueRender(h));
  }, [h]);
  return <style>{FONT_CSS}</style>;
};

// ------------------------------------------------------------------ maths
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const seg = (t: number, a: number, b: number) => { const x = clamp((t - a) / (b - a)); return x * x * (3 - 2 * x); };
export const out3 = (t: number, a: number, b: number) => 1 - (1 - clamp((t - a) / (b - a))) ** 3;
export const back = (t: number, a: number, b: number, s = 1.7) => { const x = clamp((t - a) / (b - a)) - 1; return 1 + (s + 1) * x ** 3 + s * x ** 2; };
export const rng = (seed: number) => { let s = seed % 2147483647; if (s <= 0) s += 2147483646; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; };
/** pop-in transform: scale with overshoot + rise; opacity */
export const popIn = (t: number, at: number, d = 0.45) => ({ transform: `translateY(${(1 - out3(t, at, at + d)) * 40}px) scale(${lerp(0.6, 1, back(t, at, at + d))})`, opacity: clamp((t - at) / 0.15) });
export const typed = (text: string, t: number, at: number, cps = 32) => text.slice(0, Math.max(0, Math.floor((t - at) * cps)));

// ------------------------------------------------------------------ background: deep night, moving grid floor, glow orbs, grain
// colourful "aurora" backgrounds: a rich base gradient per theme (never plain black) + big drifting colour blobs,
// a soft top light, a glowing grid floor and floating sparkles. Cards stay dark glass so text reads on top.
const THEMES = {
  orange: { base: ["#2b0d3a", "#4a1238", "#170a2c"], blobs: ["#ff7a2f", "#ff3d8b", "#7b4dff"] },
  cyan: { base: ["#06183d", "#0c2f66", "#120e3c"], blobs: ["#2fd3ff", "#3d6bff", "#a35bff"] },
  violet: { base: ["#1c0a4a", "#3b0e66", "#120834"], blobs: ["#9a6bff", "#ff4fb0", "#3d7bff"] },
  red: { base: ["#3a0a24", "#4d0f2e", "#1d0a30"], blobs: ["#ff3d5a", "#ff8a3d", "#c23dff"] },
  green: { base: ["#032c33", "#06384a", "#0a1838"], blobs: ["#2ee59d", "#2fc6ff", "#5b6bff"] },
} as const;
export const Bg: React.FC<{ t: number; hue?: "orange" | "cyan" | "violet" | "red" | "green"; grid?: boolean }> = ({ t, hue = "orange", grid = true }) => {
  const th = THEMES[hue]; const [b0, b1, b2] = th.blobs;
  const blob = (x: number, y: number, size: number, col: string, a: string) => (
    <div style={{ position: "absolute", left: x - size / 2, top: y - size / 2, width: size, height: size, borderRadius: size, background: `radial-gradient(circle, ${col}${a} 0%, ${col}00 66%)` }} />
  );
  return (
    <AbsoluteFill style={{ background: `linear-gradient(${135 + 10 * Math.sin(t * 0.1)}deg, ${th.base[0]} 0%, ${th.base[1]} 48%, ${th.base[2]} 100%)`, overflow: "hidden" }}>
      {blob(1500 + 160 * Math.sin(t * 0.21), 120 + 80 * Math.cos(t * 0.17), 1250, b0, "8c")}
      {blob(260 + 140 * Math.cos(t * 0.19), 860 + 70 * Math.sin(t * 0.23), 1300, b1, "80")}
      {blob(960 + 260 * Math.sin(t * 0.13 + 1), 520 + 90 * Math.cos(t * 0.15), 1000, b2, "55")}
      {blob(250 + 120 * Math.sin(t * 0.11 + 2), 80, 800, b2, "50")}
      <div style={{ position: "absolute", inset: 0, background: "radial-gradient(1100px 520px at 50% -8%, rgba(255,255,255,0.13), transparent 70%)" }} />
      {grid ? (
        <div style={{ position: "absolute", left: -600, right: -600, top: 640, height: 900, transform: "perspective(700px) rotateX(68deg)", transformOrigin: "50% 0%",
          backgroundImage: `linear-gradient(${b0}70 1.5px, transparent 1.5px), linear-gradient(90deg, ${b0}70 1.5px, transparent 1.5px)`, backgroundSize: "90px 90px", backgroundPosition: `0px ${(t * 40) % 90}px`,
          maskImage: "linear-gradient(to bottom, rgba(0,0,0,0.95), transparent 75%)", WebkitMaskImage: "linear-gradient(to bottom, rgba(0,0,0,0.95), transparent 75%)" }} />
      ) : null}
      {Array.from({ length: 30 }, (_, i) => { const r = rng(i * 31 + 7); const x = r() * 1920, y0 = r() * 1080, sp = 8 + r() * 22, s = 2 + r() * 5; const y = (y0 - t * sp) % 1080; return <div key={i} style={{ position: "absolute", left: x, top: y < 0 ? y + 1080 : y, width: s, height: s, borderRadius: s, background: i % 3 ? "rgba(255,255,255,0.6)" : b0, boxShadow: i % 3 ? "none" : `0 0 10px ${b0}`, opacity: 0.3 + 0.45 * Math.abs(Math.sin(t + i)) }} />; })}
    </AbsoluteFill>
  );
};
export const Grain: React.FC<{ frame: number }> = ({ frame }) => (
  <AbsoluteFill style={{ pointerEvents: "none", opacity: 0.07, mixBlendMode: "overlay" }}>
    <svg width="1920" height="1080"><filter id="gr"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed={frame % 30} /></filter><rect width="1920" height="1080" filter="url(#gr)" /></svg>
  </AbsoluteFill>
);

// ------------------------------------------------------------------ surfaces
export const Glass: React.FC<{ x: number; y: number; w: number; h: number; style?: React.CSSProperties; glow?: string; children?: React.ReactNode; r?: number }> = ({ x, y, w, h, style, glow, children, r = 26 }) => {
  // glowing cards get an animated gradient border and a light sheen that sweeps across now and then
  const t = useCurrentFrame() / 30; const seed = Math.abs(x * 7 + y * 13 + w * 3) % 100;
  const { background, ...rest } = style ?? {};
  const fill = typeof background === "string" && background.startsWith("rgba") ? background.replace(/,\s*[0-9.]+\)$/, ", 0.96)") : typeof background === "string" ? background : "rgba(19,19,30,0.96)";
  const ang = (t * 70 + seed * 3.6) % 360; const sw = ((t * 0.32 + seed / 100) % 1.7) - 0.35;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, height: h, borderRadius: r, overflow: "hidden",
      background: glow ? `linear-gradient(${fill}, ${fill}) padding-box, conic-gradient(from ${ang}deg, ${glow}, ${glow}10 22%, ${glow}55 45%, ${glow}08 70%, ${glow}) border-box` : (background as string) ?? C.panel,
      border: glow ? "2px solid transparent" : `1.5px solid ${C.line}`,
      boxShadow: `0 30px 80px rgba(0,0,0,0.55)${glow ? `, 0 0 70px ${glow}30, inset 0 1px 0 rgba(255,255,255,0.06)` : ", inset 0 1px 0 rgba(255,255,255,0.05)"}`, ...rest }}>
      {children}
      {glow && sw > -0.2 && sw < 1.2 ? <div style={{ position: "absolute", inset: 0, pointerEvents: "none", background: `linear-gradient(105deg, transparent ${sw * 100 - 14}%, rgba(255,255,255,0.075) ${sw * 100}%, transparent ${sw * 100 + 14}%)` }} /> : null}
    </div>
  );
};
export const WinBar: React.FC<{ title: string; dark?: boolean }> = ({ title }) => (
  <div style={{ height: 46, display: "flex", alignItems: "center", gap: 9, padding: "0 18px", borderBottom: `1px solid ${C.line}`, background: "rgba(255,255,255,0.03)" }}>
    {["#ff5f57", "#febc2e", "#28c840"].map((c) => <div key={c} style={{ width: 13, height: 13, borderRadius: 13, background: c }} />)}
    <div style={{ marginLeft: 14, fontFamily: MONO, fontSize: 17, color: C.dim }}>{title}</div>
  </div>
);
export const Emoji: React.FC<{ e: string; s: number; style?: React.CSSProperties }> = ({ e, s, style }) => <span style={{ fontFamily: EMOJI, fontSize: s, lineHeight: 1, ...style }}>{e}</span>;
export const Chip: React.FC<{ text: string; color?: string; style?: React.CSSProperties; size?: number }> = ({ text, color = C.orange, style, size = 26 }) => (
  <div style={{ display: "inline-flex", alignItems: "center", gap: 10, padding: "10px 22px", borderRadius: 100, background: `${color}22`, border: `1.5px solid ${color}88`, color: C.text, fontFamily: SANS, fontWeight: 800, fontSize: size, whiteSpace: "nowrap", ...style }}>{text}</div>
);
/** headline with a marker-highlighted word: write *word* for the highlight */
export const Headline: React.FC<{ text: string; t: number; at?: number; size?: number; color?: string; mark?: string; style?: React.CSSProperties; center?: boolean }> = ({ text, t, at = 0, size = 86, color = C.text, mark = C.yellow, style, center = true }) => {
  const words = text.split(" ");
  return (
    <div style={{ fontFamily: SANS, fontWeight: 900, fontSize: size, lineHeight: 1.08, color, letterSpacing: -1.5, textAlign: center ? "center" : "left", ...style }}>
      {words.map((w, i) => {
        const hi = w.startsWith("*"); const clean = w.replace(/\*/g, ""); const a = at + i * 0.07; const k = out3(t, a, a + 0.4);
        return (
          <span key={i} style={{ display: "inline-block", marginRight: size * 0.24, transform: `translateY(${(1 - k) * size * 0.6}px)`, opacity: k, position: "relative" }}>
            {hi ? <span style={{ position: "absolute", left: -8, right: -8, top: "18%", bottom: "8%", background: mark, borderRadius: 10, transform: `scaleX(${out3(t, a + 0.25, a + 0.6)})`, transformOrigin: "0% 50%", zIndex: 0 }} /> : null}
            <span style={{ position: "relative", color: hi ? "#121212" : color }}>{clean}</span>
          </span>
        );
      })}
    </div>
  );
};
export const Cursor: React.FC<{ x: number; y: number; click?: number }> = ({ x, y, click = 0 }) => (
  <div style={{ position: "absolute", left: x, top: y, zIndex: 50 }}>
    {click > 0 ? <div style={{ position: "absolute", left: -30, top: -30, width: 60, height: 60, borderRadius: 60, border: `3px solid ${C.yellow}`, opacity: 1 - click, transform: `scale(${0.4 + click})` }} /> : null}
    <svg width="34" height="40" viewBox="0 0 34 40"><path d="M2 2 L2 32 L10 25 L16 38 L22 35 L16 23 L27 23 Z" fill="#fff" stroke="#111" strokeWidth="2.5" strokeLinejoin="round" /></svg>
  </div>
);
export const Clip: React.FC<{ src: string; w: number; h: number; style?: React.CSSProperties; offset?: number; len?: number }> = ({ src, w, h, style, offset = 0, len = 300 }) => (
  <div style={{ position: "relative", width: w, height: h, overflow: "hidden", borderRadius: 18, background: "#000", ...style }}>
    <Loop durationInFrames={len}><OffthreadVideo src={staticFile(src)} startFrom={offset} muted style={{ width: w, height: h, objectFit: "cover" }} /></Loop>
  </div>
);
/** fake audio waveform; gaps = [from, to] in 0..1 drawn red (silence), cut collapses them */
export const Wave: React.FC<{ w: number; h: number; t: number; seed?: number; gaps?: [number, number][]; mark?: number; cut?: number; color?: string; bars?: number }> = ({ w, h, t, seed = 3, gaps = [], mark = 0, cut = 0, color = C.cyan, bars = 120 }) => {
  const r = rng(seed); const amp = Array.from({ length: bars }, (_, i) => { const x = i / bars; const inGap = gaps.some(([a, b]) => x >= a && x < b); return inGap ? 0.04 + r() * 0.04 : 0.25 + r() * 0.75 * Math.abs(Math.sin(i * 0.37 + seed)); });
  const keep = amp.map((_, i) => { const x = i / bars; return !gaps.some(([a, b]) => x >= a && x < b); });
  const kept = keep.filter(Boolean).length; const bw = w / bars;
  let cx = 0; const cw = lerp(bw, w / kept, cut);
  return (
    <div style={{ position: "relative", width: w, height: h }}>
      {mark > 0 ? gaps.map(([a, b], i) => <div key={"g" + i} style={{ position: "absolute", left: a * w, width: (b - a) * w * (1 - cut), top: 0, height: h, background: `rgba(255,77,94,${0.28 * mark})`, border: `2px solid rgba(255,77,94,${0.8 * mark})`, borderRadius: 8, transformOrigin: "0 50%", opacity: 1 - cut }} />) : null}
      {amp.map((a, i) => {
        const g = !keep[i]; const width = g ? bw * (1 - cut) : cw; const x = cx; cx += width;
        const pulse = 0.85 + 0.15 * Math.sin(t * 8 + i * 0.5);
        return <div key={i} style={{ position: "absolute", left: x + width * 0.18, width: Math.max(0, width * 0.64), top: h / 2 - (a * h * 0.46 * pulse), height: a * h * 0.92 * pulse, borderRadius: 4, background: g ? C.red : color, opacity: g ? 1 - cut : 0.95 }} />;
      })}
    </div>
  );
};
/** a terminal / code window that types lines; lines: [at, text, kind] kind: cmd | out | ok | dim */
export type TLine = [number, string, ("cmd" | "out" | "ok" | "dim" | "warn")?];
export const Terminal: React.FC<{ t: number; x: number; y: number; w: number; h: number; title?: string; lines: TLine[]; size?: number; glow?: string; prompt?: string }> = ({ t, x, y, w, h, title = "Terminal", lines, size = 26, glow = C.orange, prompt = "❯" }) => {
  const shown = lines.filter(([a]) => t >= a);
  const last = shown.length - 1;
  return (
    <Glass x={x} y={y} w={w} h={h} glow={glow} style={{ background: "rgba(10,10,16,0.92)" }}>
      <WinBar title={title} />
      <div style={{ padding: "22px 28px", fontFamily: MONO, fontSize: size, lineHeight: 1.55, color: C.text, display: "flex", flexDirection: "column", justifyContent: "flex-end", height: h - 46, boxSizing: "border-box" }}>
        {shown.slice(-Math.floor((h - 90) / (size * 1.55))).map(([a, text, kind = "cmd"], i, arr) => {
          const isLast = i === arr.length - 1 && shown[last][0] === a;
          const txt = kind === "cmd" ? typed(text, t, a, 28) : text;
          const col = kind === "ok" ? C.green : kind === "dim" ? C.dim : kind === "warn" ? C.amber : kind === "out" ? "#c8c4bc" : C.text;
          return (
            <div key={a + text} style={{ color: col, whiteSpace: "pre-wrap", opacity: kind === "cmd" ? 1 : clamp((t - a) / 0.15) }}>
              {kind === "cmd" ? <span style={{ color: glow, marginRight: 14 }}>{prompt}</span> : null}{txt}
              {isLast && kind === "cmd" ? <span style={{ display: "inline-block", width: size * 0.55, height: size * 1.05, marginLeft: 4, verticalAlign: "middle", background: glow, opacity: Math.floor(t * 2.2) % 2 ? 0.2 : 1 }} /> : null}
            </div>
          );
        })}
      </div>
    </Glass>
  );
};
/** an NLE-style timeline: tracks of clips; mess = how chaotic; disabled = indices greyed */
export const Timeline: React.FC<{ t: number; w: number; h: number; mess?: number; seed?: number; disabled?: number[]; play?: number; sfx?: number[] }> = ({ t, w, h, mess = 1, seed = 5, disabled = [], play = 0.3, sfx = [] }) => {
  const r = rng(seed); const tracks = 5; const th = (h - 50) / tracks; const cols = [C.violet, C.cyan, C.green, C.amber, C.pink];
  const clips: { x: number; w: number; tr: number; i: number }[] = []; let i = 0;
  for (let tr = 0; tr < tracks; tr++) { let x = r() * 30; while (x < w - 20) { const cw = lerp(60, 26, mess) + r() * lerp(240, 90, mess); clips.push({ x, w: Math.min(cw, w - x - 6), tr, i: i++ }); x += cw + r() * 10 * mess + 3; } }
  return (
    <div style={{ position: "relative", width: w, height: h, background: "rgba(8,8,14,0.95)", borderRadius: 14, overflow: "hidden", border: `1px solid ${C.line}` }}>
      <div style={{ height: 34, borderBottom: `1px solid ${C.line}`, display: "flex", gap: 0 }}>{Array.from({ length: 16 }, (_, k) => <div key={k} style={{ flex: 1, borderLeft: `1px solid ${C.line}`, fontFamily: MONO, fontSize: 12, color: C.dim, paddingLeft: 4, paddingTop: 8 }}>{`00:${String(k * 4).padStart(2, "0")}`}</div>)}</div>
      {clips.map((c) => { const dis = disabled.includes(c.i % 23); return <div key={c.i} style={{ position: "absolute", left: c.x, width: c.w, top: 44 + c.tr * th, height: th - 8, borderRadius: 6, background: dis ? "repeating-linear-gradient(45deg, #3a3a44 0 8px, #2a2a32 8px 16px)" : `${cols[c.tr]}cc`, border: `1px solid ${dis ? "#555" : cols[c.tr]}`, opacity: dis ? 0.6 : 0.95 }} />; })}
      {sfx.map((s, k) => <div key={"s" + k} style={{ position: "absolute", left: s * w - 12, top: 40, fontFamily: EMOJI, fontSize: 22 }}>🔊</div>)}
      <div style={{ position: "absolute", left: play * w, top: 0, bottom: 0, width: 3, background: C.red, boxShadow: `0 0 12px ${C.red}` }}><div style={{ position: "absolute", top: 0, left: -9, width: 21, height: 18, background: C.red, borderRadius: 4 }} /></div>
    </div>
  );
};
export const Badge: React.FC<{ n: string; color?: string; size?: number }> = ({ n, color = C.orange, size = 70 }) => (
  <div style={{ width: size, height: size, borderRadius: size * 0.3, background: `linear-gradient(135deg, ${color}, ${color}99)`, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: SANS, fontWeight: 900, fontSize: size * 0.5, color: "#111", boxShadow: `0 10px 30px ${color}55` }}>{n}</div>
);
