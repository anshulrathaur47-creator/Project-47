// Hand-made SVG assets for the notebook reel: roses, leaves, daisies, lavender, washi tape, fountain pen,
// diya, tear, ink blot, petals and doodles. All drawn in code (no third-party images).
import React from "react";

export const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const ease = (x: number) => { const t = clamp(x); return t * t * (3 - 2 * t); };
export const easeOutBack = (x: number) => { const t = clamp(x); const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
export const seg = (t: number, a: number, b: number) => ease((t - a) / (b - a));
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

// ------------------------------------------------------------------ rose (head centred on 0,0; s = radius)
export const Rose: React.FC<{ s: number; bloom: number; id: string; hue?: "red" | "pink" | "dried" }> = ({ s, bloom, id, hue = "red" }) => {
  const b = clamp(bloom);
  const c = hue === "red" ? ["#5e0814", "#a3142a", "#d9384f", "#f06a7c"] : hue === "dried" ? ["#3a0a12", "#6e1a28", "#9a3a46", "#c06a72"] : ["#9a3a5a", "#d0607e", "#f096ac", "#ffc4d2"];
  const petal = (r: number, w: number) => `M0,0 C ${-w * r},${-r * 0.25} ${-w * r * 1.05},${-r * 0.95} 0,${-r} C ${w * r * 1.05},${-r * 0.95} ${w * r},${-r * 0.25} 0,0 Z`;
  return (
    <g>
      <defs>
        <radialGradient id={`${id}g1`} cx="50%" cy="80%" r="80%"><stop offset="0%" stopColor={c[0]} /><stop offset="55%" stopColor={c[1]} /><stop offset="100%" stopColor={c[2]} /></radialGradient>
        <radialGradient id={`${id}g2`} cx="50%" cy="90%" r="90%"><stop offset="0%" stopColor={c[0]} /><stop offset="60%" stopColor={c[1]} /><stop offset="100%" stopColor={c[3]} /></radialGradient>
      </defs>
      {/* outer ring opens last */}
      {[0, 1, 2, 3, 4, 5].map((k) => { const o = clamp(b * 1.6 - 0.6); return <path key={"o" + k} d={petal(s, 0.62)} fill={`url(#${id}g1)`} stroke={c[0]} strokeWidth={0.8} strokeOpacity={0.5} transform={`rotate(${k * 60 + 15}) scale(${0.55 + 0.45 * o})`} opacity={o} />; })}
      {[0, 1, 2, 3, 4].map((k) => { const o = clamp(b * 1.4 - 0.2); return <path key={"m" + k} d={petal(s * 0.78, 0.6)} fill={`url(#${id}g2)`} stroke={c[0]} strokeWidth={0.8} strokeOpacity={0.6} transform={`rotate(${k * 72 + 40}) scale(${0.5 + 0.5 * o})`} opacity={o} />; })}
      {[0, 1, 2, 3].map((k) => <path key={"i" + k} d={petal(s * 0.5, 0.65)} fill={`url(#${id}g1)`} stroke={c[0]} strokeWidth={0.8} transform={`rotate(${k * 90 + 10 + b * 20}) scale(${0.6 + 0.4 * b})`} />)}
      {/* the tight bud centre */}
      <path d={`M ${-s * 0.22},${s * 0.05} C ${-s * 0.25},${-s * 0.3} ${s * 0.25},${-s * 0.32} ${s * 0.22},${s * 0.02} C ${s * 0.12},${s * 0.22} ${-s * 0.1},${s * 0.2} ${-s * 0.22},${s * 0.05} Z`} fill={c[1]} stroke={c[0]} strokeWidth={1.2} />
      <path d={`M ${-s * 0.12},${-s * 0.02} q ${s * 0.12},${-s * 0.18} ${s * 0.2},${-s * 0.02} q ${-s * 0.06},${s * 0.12} ${-s * 0.16},${s * 0.06}`} fill="none" stroke={c[0]} strokeWidth={2} strokeLinecap="round" />
    </g>
  );
};

// ------------------------------------------------------------------ leaf (base at 0,0 pointing up), stem drawn with a dash
export const Leaf: React.FC<{ s: number; grow: number; id: string; color?: string }> = ({ s, grow, id, color = "#4f7a3a" }) => {
  const g = clamp(grow);
  if (g <= 0) return null;
  return (
    <g transform={`scale(${g})`}>
      <defs><linearGradient id={`${id}lg`} x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#7aa25a" /><stop offset="100%" stopColor={color} /></linearGradient></defs>
      <path d={`M0,0 C ${-s * 0.42},${-s * 0.3} ${-s * 0.32},${-s * 0.85} 0,${-s} C ${s * 0.32},${-s * 0.85} ${s * 0.42},${-s * 0.3} 0,0 Z`} fill={`url(#${id}lg)`} stroke="#2f4a22" strokeWidth={1} />
      <path d={`M0,0 L0,${-s * 0.92}`} stroke="#cfe0b0" strokeWidth={1.4} opacity={0.7} />
      {[0.3, 0.5, 0.7].map((k) => <path key={k} d={`M0,${-s * k} l ${-s * 0.16},${-s * 0.1} M0,${-s * k} l ${s * 0.16},${-s * 0.1}`} stroke="#cfe0b0" strokeWidth={1} opacity={0.55} />)}
    </g>
  );
};
export const Stem: React.FC<{ d: string; draw: number; w?: number }> = ({ d, draw, w = 5 }) => (
  <path d={d} fill="none" stroke="#3f6230" strokeWidth={w} strokeLinecap="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - clamp(draw)} />
);

// ------------------------------------------------------------------ daisy (centre 0,0)
export const Daisy: React.FC<{ s: number; bloom: number; id: string }> = ({ s, bloom, id }) => {
  const b = clamp(bloom); if (b <= 0) return null;
  return (
    <g transform={`scale(${0.2 + 0.8 * easeOutBack(b)})`}>
      <defs><radialGradient id={`${id}dc`}><stop offset="0%" stopColor="#ffd84a" /><stop offset="100%" stopColor="#d89a12" /></radialGradient></defs>
      {Array.from({ length: 14 }, (_, k) => <ellipse key={k} cx={0} cy={-s * 0.55} rx={s * 0.14} ry={s * 0.48} fill="#fffdf6" stroke="#c8c0b0" strokeWidth={0.8} transform={`rotate(${k * (360 / 14)})`} />)}
      <circle r={s * 0.24} fill={`url(#${id}dc)`} stroke="#b07a10" strokeWidth={1} />
      {Array.from({ length: 9 }, (_, k) => <circle key={k} cx={Math.cos(k * 2.4) * s * 0.13 * Math.sqrt((k + 1) / 9)} cy={Math.sin(k * 2.4) * s * 0.13 * Math.sqrt((k + 1) / 9)} r={1.6} fill="#a06a08" />)}
    </g>
  );
};

// ------------------------------------------------------------------ pressed lavender sprig (base at 0,0 going up)
export const Lavender: React.FC<{ h: number; grow: number }> = ({ h, grow }) => {
  const g = clamp(grow);
  return (
    <g>
      <path d={`M0,0 C 4,${-h * 0.4} -4,${-h * 0.7} 2,${-h}`} stroke="#6a7a50" strokeWidth={3} fill="none" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - g} />
      {Array.from({ length: 13 }, (_, k) => { const u = 0.45 + k * 0.042; const o = clamp((g - u) * 6); const x = Math.sin(u * 7) * 2;
        return <g key={k} opacity={o}><ellipse cx={x - 6} cy={-h * u} rx={5} ry={8} fill="#8a6ab8" transform={`rotate(-25 ${x - 6} ${-h * u})`} /><ellipse cx={x + 6} cy={-h * u - 3} rx={5} ry={8} fill="#a488cc" transform={`rotate(25 ${x + 6} ${-h * u - 3})`} /></g>; })}
    </g>
  );
};

// ------------------------------------------------------------------ washi tape strip (centred on 0,0)
export const Washi: React.FC<{ w: number; h: number; color: string; dot: string; id: string }> = ({ w, h, color, dot, id }) => {
  const jag = (side: number) => Array.from({ length: 7 }, (_, k) => `${side * (w / 2 + (k % 2 ? 4 : -2))},${-h / 2 + (k * h) / 6}`).join(" ");
  return (
    <g>
      <defs><pattern id={`${id}p`} width="18" height="18" patternUnits="userSpaceOnUse"><circle cx="9" cy="9" r="3" fill={dot} /></pattern></defs>
      <polygon points={`${jag(-1)} ${jag(1).split(" ").reverse().join(" ")}`} fill={color} opacity={0.82} />
      <polygon points={`${jag(-1)} ${jag(1).split(" ").reverse().join(" ")}`} fill={`url(#${id}p)`} opacity={0.5} />
      <rect x={-w / 2} y={-h / 2} width={w} height={h * 0.25} fill="#ffffff" opacity={0.18} />
    </g>
  );
};

// ------------------------------------------------------------------ fountain pen: nib tip at 0,0, body going up-right
export const Pen: React.FC = () => (
  <g transform="rotate(38)">
    <defs>
      <linearGradient id="penbody" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor="#0c1838" /><stop offset="45%" stopColor="#2c3e78" /><stop offset="60%" stopColor="#4a5c98" /><stop offset="100%" stopColor="#0a1430" /></linearGradient>
      <linearGradient id="pengold" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor="#8a6418" /><stop offset="50%" stopColor="#f2d27a" /><stop offset="100%" stopColor="#8a6418" /></linearGradient>
    </defs>
    {/* soft shadow on the paper */}
    <rect x={-6} y={-420} width={44} height={380} rx={20} fill="#000" opacity={0.18} transform="translate(26 22)" filter="url(#penblur)" />
    <filter id="penblur"><feGaussianBlur stdDeviation="7" /></filter>
    {/* nib */}
    <path d="M0,0 L-11,-34 Q-13,-50 -10,-58 L10,-58 Q13,-50 11,-34 Z" fill="url(#pengold)" stroke="#6a4c10" strokeWidth={1} />
    <path d="M0,-2 L0,-34" stroke="#3a2808" strokeWidth={1.4} />
    <circle cx={0} cy={-38} r={2.6} fill="#3a2808" />
    {/* grip section */}
    <rect x={-13} y={-100} width={26} height={44} rx={6} fill="#141414" />
    <rect x={-15} y={-106} width={30} height={8} rx={3} fill="url(#pengold)" />
    {/* barrel */}
    <rect x={-17} y={-380} width={34} height={276} rx={14} fill="url(#penbody)" />
    <rect x={-17} y={-262} width={34} height={10} fill="url(#pengold)" />
    <rect x={-17} y={-246} width={34} height={4} fill="url(#pengold)" />
    {/* clip */}
    <path d="M10,-372 L10,-262 Q10,-254 15,-254 L17,-254 L17,-372 Z" fill="url(#pengold)" />
    <rect x={-10} y={-376} width={8} height={240} rx={4} fill="#ffffff" opacity={0.14} />
  </g>
);

// ------------------------------------------------------------------ diya (clay lamp) with a flame; centre of the bowl at 0,0
export const Diya: React.FC<{ s: number; lit: number; t: number }> = ({ s, lit, t }) => {
  const f = clamp(lit); const fl = 1 + 0.08 * Math.sin(t * 17) + 0.05 * Math.sin(t * 29);
  return (
    <g>
      <defs>
        <linearGradient id="diyab" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#d47a3a" /><stop offset="100%" stopColor="#7a3a14" /></linearGradient>
        <radialGradient id="flame" cx="50%" cy="70%" r="60%"><stop offset="0%" stopColor="#fffbe0" /><stop offset="40%" stopColor="#ffd24a" /><stop offset="100%" stopColor="#ff7a18" stopOpacity={0.9} /></radialGradient>
        <radialGradient id="glow"><stop offset="0%" stopColor="#ffd070" stopOpacity={0.75} /><stop offset="100%" stopColor="#ffb040" stopOpacity={0} /></radialGradient>
      </defs>
      {f > 0 ? <circle cx={s * 0.55} cy={-s * 0.55} r={s * 1.7 * f * fl} fill="url(#glow)" /> : null}
      <path d={`M ${-s},${-s * 0.1} Q 0,${s * 0.9} ${s * 0.95},${-s * 0.1} Q ${s * 1.25},${-s * 0.35} ${s * 0.75},${-s * 0.3} L ${-s},${-s * 0.25} Z`} fill="url(#diyab)" stroke="#5a2a0c" strokeWidth={2} />
      <path d={`M ${-s * 0.95},${-s * 0.18} Q 0,${-s * 0.32} ${s * 0.8},${-s * 0.24}`} stroke="#f0b070" strokeWidth={3} fill="none" opacity={0.6} />
      {[-0.5, 0, 0.5].map((k) => <circle key={k} cx={k * s * 0.9} cy={s * 0.2} r={3} fill="#f6d08a" opacity={0.8} />)}
      {f > 0 ? <path d={`M ${s * 0.55},${-s * 0.3} C ${s * 0.2},${-s * 0.6} ${s * 0.48},${-s * 0.95} ${s * 0.6},${-s * (0.6 + 0.7 * f * fl)} C ${s * 0.72},${-s * 0.95} ${s * 0.9},${-s * 0.6} ${s * 0.55},${-s * 0.3} Z`} fill="url(#flame)" /> : null}
    </g>
  );
};

// ------------------------------------------------------------------ small things
export const Tear: React.FC<{ s: number }> = ({ s }) => (
  <g>
    <defs><radialGradient id="tearg" cx="35%" cy="65%" r="70%"><stop offset="0%" stopColor="#9ac8ff" /><stop offset="100%" stopColor="#1f3c8c" /></radialGradient></defs>
    <path d={`M0,${-s} C ${s * 0.15},${-s * 0.5} ${s * 0.62},${-s * 0.05} ${s * 0.62},${s * 0.32} A ${s * 0.62} ${s * 0.62} 0 0 1 ${-s * 0.62},${s * 0.32} C ${-s * 0.62},${-s * 0.05} ${-s * 0.15},${-s * 0.5} 0,${-s} Z`} fill="url(#tearg)" />
    <ellipse cx={-s * 0.2} cy={s * 0.2} rx={s * 0.12} ry={s * 0.2} fill="#ffffff" opacity={0.7} />
  </g>
);
export const Blot: React.FC<{ s: number; seed: number; color?: string }> = ({ s, seed, color = "#2a3a7a" }) => {
  const pts = Array.from({ length: 16 }, (_, k) => { const a = (k / 16) * Math.PI * 2; const r = s * (0.8 + 0.25 * Math.sin(k * 3.7 + seed) + 0.12 * Math.sin(k * 7.1 + seed * 2)); return `${Math.cos(a) * r},${Math.sin(a) * r}`; });
  return <g><polygon points={pts.join(" ")} fill={color} opacity={0.55} />{[0, 1, 2].map((k) => <circle key={k} cx={Math.cos(seed + k * 2.1) * s * 1.35} cy={Math.sin(seed + k * 2.1) * s * 1.35} r={s * 0.14} fill={color} opacity={0.5} />)}</g>;
};
export const Petal: React.FC<{ s: number; c?: string }> = ({ s, c = "#c4223a" }) => (
  <path d={`M0,${s * 0.5} C ${-s * 0.55},${s * 0.2} ${-s * 0.45},${-s * 0.5} 0,${-s * 0.5} C ${s * 0.45},${-s * 0.5} ${s * 0.55},${s * 0.2} 0,${s * 0.5} Z`} fill={c} stroke="#6a0a18" strokeWidth={0.8} opacity={0.92} />
);
// a doodle path drawn by a pen (pathLength = 1)
export const Doodle: React.FC<{ d: string; draw: number; color: string; w?: number }> = ({ d, draw, color, w = 5 }) => (
  draw <= 0 ? null : <path d={d} fill="none" stroke={color} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - clamp(draw)} opacity={0.9} />
);
export const HEART_D = "M0,30 C -40,0 -46,-34 -22,-40 C -8,-44 0,-32 0,-24 C 0,-32 8,-44 22,-40 C 46,-34 40,0 0,30";
export const BROKEN_D = "M0,30 C -40,0 -46,-34 -22,-40 C -8,-44 0,-32 0,-24 L -6,-12 L 6,0 L -4,12 L 2,30 M 0,-24 C 0,-32 8,-44 22,-40 C 46,-34 40,0 2,30";
