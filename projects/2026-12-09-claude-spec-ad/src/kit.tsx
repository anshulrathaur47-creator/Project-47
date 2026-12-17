import React from "react";
import { continueRender, delayRender, staticFile } from "remotion";

export const FPS = 30;
export const C = {
  cream: "#F0EEE6",
  paper: "#FAF9F5",
  ink: "#141413",
  dark: "#1A1915",
  dark2: "#262624",
  dark3: "#30302C",
  line: "#3E3D39",
  clay: "#D97757",
  clayD: "#B9583A",
  clayL: "#EE9C7E",
  sage: "#788C5D",
  sky: "#6A9BCC",
  rose: "#B9789F",
  gold: "#D9A441",
  grey: "#8A877D",
  light: "#B0AEA5",
  text: "#ECEAE1",
};

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
export const ramp = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
export const eOut = (p: number) => 1 - Math.pow(1 - p, 3);
export const eOut5 = (p: number) => 1 - Math.pow(1 - p, 5);
export const eIn = (p: number) => p * p * p;
export const eIO = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
export const eExpIn = (p: number) => (p <= 0 ? 0 : Math.pow(2, 10 * p - 10));
export const eBack = (p: number, s = 1.7) => 1 + (s + 1) * Math.pow(p - 1, 3) + s * Math.pow(p - 1, 2);
/** 0 before `at`, overshooting pop to 1 */
export const pop = (t: number, at: number, dur = 0.42, s = 2.2) => (t < at ? 0 : eBack(ramp(t, at, at + dur), s));
export const typed = (s: string, t: number, at: number, cps = 24) => s.slice(0, clamp(Math.floor((t - at) * cps), 0, s.length));
export const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
export const blink = (t: number) => (Math.floor(t * 2.2) % 2 === 0 ? 1 : 0);

const FONTS: [string, string, FontFaceDescriptors?][] = [
  ["ISerif", "fonts/InstrumentSerif-Regular.ttf"],
  ["ISerif", "fonts/InstrumentSerif-Italic.ttf", { style: "italic" }],
  ["SSerif", "fonts/SourceSerif4-VF.ttf", { weight: "200 900" }],
  ["Inter", "fonts/Inter-Regular.otf", { weight: "400" }],
  ["Inter", "fonts/Inter-Medium.otf", { weight: "500" }],
  ["Inter", "fonts/Inter-SemiBold.otf", { weight: "600" }],
  ["Mono", "fonts/JetBrainsMono-VF.ttf", { weight: "100 800" }],
  ["Deva", "fonts/NotoSansDevanagari-Bold.ttf", { weight: "700" }],
];
let fontsReady = false;
export const useFonts = () => {
  const [h] = React.useState(() => (fontsReady ? null : delayRender("fonts")));
  React.useEffect(() => {
    if (h === null) return;
    Promise.all(FONTS.map(([n, u, d]) => new FontFace(n, `url(${staticFile(u)})`, d).load())).then((l) => {
      l.forEach((f) => document.fonts.add(f));
      fontsReady = true;
      continueRender(h);
    });
  }, [h]);
};

export const abs = (s: React.CSSProperties): React.CSSProperties => ({ position: "absolute", ...s });
export const full: React.CSSProperties = { position: "absolute", left: 0, top: 0, width: 1080, height: 1920, overflow: "hidden" };

/** Our own code-drawn spark: 12 tapered rays of uneven length. */
const RAYS: [number, number][] = [
  [0, 1], [29, 0.8], [61, 0.94], [90, 0.72], [118, 0.97], [151, 0.8],
  [182, 0.92], [209, 0.75], [238, 1], [271, 0.83], [299, 0.9], [332, 0.78],
];
export const Spark: React.FC<{
  size: number; color?: string; rot?: number; t?: number; breathe?: number; glow?: number; draw?: number; style?: React.CSSProperties;
}> = ({ size, color = C.clay, rot = 0, t = 0, breathe = 0, glow = 0, draw = 1, style }) => (
  <svg width={size} height={size} viewBox="-100 -100 200 200"
    style={{ overflow: "visible", transform: `rotate(${rot}deg)`, filter: glow ? `drop-shadow(0 0 ${glow}px ${color})` : undefined, ...style }}>
    {RAYS.map(([a, l], i) => {
      const d0 = eOut(clamp(draw * 1.6 - i * 0.05));
      const k = d0 * (1 + breathe * Math.sin(t * 5.5 + i * 1.7));
      const L = Math.max(8, 96 * l * k);
      const w0 = 9, w1 = 4.4;
      return <path key={i} d={`M 5 ${-w0} L ${L - w1} ${-w1} A ${w1} ${w1} 0 0 1 ${L - w1} ${w1} L 5 ${w0} Z`} fill={color} transform={`rotate(${a})`} />;
    })}
    <circle r={13 * clamp(draw * 3)} fill={color} />
  </svg>
);

/** Stroke icons in a 100x100 box. p = draw-on progress. */
export type IconKind = "chat" | "code" | "doc" | "chart" | "eye" | "globe" | "mic" | "term" | "check" | "plus" | "up" | "image";
export const Icon: React.FC<{ kind: IconKind; size: number; color: string; p?: number; sw?: number; style?: React.CSSProperties }> = ({ kind, size, color, p = 1, sw = 7, style }) => {
  const s = { fill: "none", stroke: color, strokeWidth: sw, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, pathLength: 1, strokeDasharray: 1, strokeDashoffset: 1 - clamp(p) };
  const q = eOut(clamp(p));
  let body: React.ReactNode = null;
  switch (kind) {
    case "chat":
      body = <>
        <path {...s} d="M22 20 H78 Q88 20 88 30 V60 Q88 70 78 70 H46 L30 84 V70 H22 Q12 70 12 60 V30 Q12 20 22 20 Z" />
        {[34, 50, 66].map((x, i) => <circle key={i} cx={x} cy={45} r={4.6 * clamp(p * 3 - 1.6 - i * 0.2)} fill={color} />)}
      </>;
      break;
    case "code":
      body = <><polyline {...s} points="34,28 13,50 34,72" /><polyline {...s} points="66,28 87,50 66,72" /><line {...s} x1="57" y1="20" x2="43" y2="80" /></>;
      break;
    case "doc":
      body = <>
        <path {...s} d="M28 10 H60 L76 26 V90 H28 Z" /><path {...s} d="M60 10 V26 H76" />
        {[42, 56, 70].map((y, i) => <line key={i} {...s} strokeDashoffset={1 - clamp(p * 3 - 1 - i * 0.4)} x1="38" y1={y} x2={i === 2 ? 56 : 66} y2={y} />)}
      </>;
      break;
    case "chart":
      body = <>
        <path {...s} d="M14 12 V86 H90" />
        {[[30, 26], [50, 46], [70, 64]].map(([x, h], i) => {
          const g = eOut(clamp(p * 2.2 - 0.6 - i * 0.25));
          return <rect key={i} x={x - 6} y={86 - h * g} width={12} height={h * g} rx={3} fill={color} />;
        })}
      </>;
      break;
    case "eye":
      body = <><path {...s} d="M8 50 Q50 8 92 50 Q50 92 8 50 Z" /><circle cx={50} cy={50} r={15 * q} fill="none" stroke={color} strokeWidth={sw} /><circle cx={50} cy={50} r={6 * q} fill={color} /></>;
      break;
    case "globe":
      body = <><circle {...s} cx={50} cy={50} r={38} /><ellipse {...s} cx={50} cy={50} rx={16} ry={38} /><line {...s} x1="13" y1="50" x2="87" y2="50" /><path {...s} d="M20 30 Q50 38 80 30" /><path {...s} d="M20 70 Q50 62 80 70" /></>;
      break;
    case "mic":
      body = <><rect {...s} x={37} y={10} width={26} height={48} rx={13} /><path {...s} d="M24 46 Q24 74 50 74 Q76 74 76 46" /><line {...s} x1="50" y1="74" x2="50" y2="88" /><line {...s} x1="36" y1="90" x2="64" y2="90" /></>;
      break;
    case "term":
      body = <><rect {...s} x={8} y={16} width={84} height={68} rx={12} /><polyline {...s} points="24,38 38,50 24,62" /><line {...s} x1="46" y1="64" x2="68" y2="64" /></>;
      break;
    case "check":
      body = <polyline {...s} points="18,52 40,74 82,28" />;
      break;
    case "plus":
      body = <><line {...s} x1="50" y1="20" x2="50" y2="80" /><line {...s} x1="20" y1="50" x2="80" y2="50" /></>;
      break;
    case "up":
      body = <><line {...s} x1="50" y1="82" x2="50" y2="20" /><polyline {...s} points="26,44 50,20 74,44" /></>;
      break;
    case "image":
      body = <><rect {...s} x={10} y={18} width={80} height={64} rx={10} /><circle cx={34} cy={40} r={7 * q} fill={color} /><polyline {...s} points="14,76 40,54 58,70 70,60 88,76" /></>;
      break;
  }
  return <svg width={size} height={size} viewBox="0 0 100 100" style={{ overflow: "visible", ...style }}>{body}</svg>;
};

/** Directional motion blur (SVG gaussian, separate x/y). */
let blurId = 0;
export const MBlur: React.FC<{ x?: number; y?: number; style?: React.CSSProperties; children: React.ReactNode }> = ({ x = 0, y = 0, style, children }) => {
  const [id] = React.useState(() => `mb${blurId++}`);
  const on = x > 0.4 || y > 0.4;
  return (
    <>
      {on && (
        <svg width={0} height={0} style={{ position: "absolute" }}>
          <defs>
            <filter id={id} x="-10%" y="-10%" width="120%" height="120%" colorInterpolationFilters="sRGB">
              <feGaussianBlur stdDeviation={`${x.toFixed(1)} ${y.toFixed(1)}`} />
            </filter>
          </defs>
        </svg>
      )}
      <div style={{ ...full, filter: on ? `url(#${id})` : undefined, ...style }}>{children}</div>
    </>
  );
};

/** Moving highlight across text (the "Thinking…" shimmer). */
export const Shimmer: React.FC<{ text: string; t: number; style?: React.CSSProperties; base?: string; hi?: string }> = ({ text, t, style, base = "#77756D", hi = "#F4F2EA" }) => (
  <span style={{
    backgroundImage: `linear-gradient(100deg, ${base} 0%, ${base} 35%, ${hi} 50%, ${base} 65%, ${base} 100%)`,
    backgroundSize: "300% 100%", backgroundPosition: `${100 - ((t * 0.9) % 1) * 100}% 0`,
    WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent", ...style,
  }}>{text}</span>
);

export const Words: React.FC<{ words: string[]; t: number; at: number; step: number; style?: React.CSSProperties; color?: (i: number) => string | undefined; rise?: number }> = ({ words, t, at, step, style, color, rise = 24 }) => (
  <span style={style}>
    {words.map((w, i) => {
      const p = eOut(ramp(t, at + i * step, at + i * step + 0.22));
      return (
        <span key={i} style={{ display: "inline-block", opacity: p, transform: `translateY(${(1 - p) * rise}px)`, filter: p < 1 ? `blur(${(1 - p) * 8}px)` : undefined, color: color?.(i), marginRight: "0.26em" }}>{w}</span>
      );
    })}
  </span>
);
