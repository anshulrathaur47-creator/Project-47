import React from "react";

// Original 2D cartoon cast drawn in SVG (feet at 0,0; up is -y). Classic cat-and-mouse slapstick look, own designs.
export type Mood = "happy" | "angry" | "sad" | "cry" | "shock" | "smirk" | "dizzy" | "scared" | "wink" | "love" | "worried" | "sleep" | "evil" | "calm";
export type Pose = "stand" | "run" | "sneak" | "hug" | "point" | "sit" | "hold" | "cry" | "flat" | "jump" | "wave" | "cower" | "mask";

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const k01 = (t: number, a: number, d: number) => clamp((t - a) / d);
export const eOut = (x: number) => 1 - Math.pow(1 - clamp(x), 3);
export const eio = (x: number) => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
export const back = (x: number, s = 1.7) => { x = clamp(x) - 1; return 1 + (s + 1) * x ** 3 + s * x ** 2; };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

const INK = "#1d1b2b";

// ------------------------------------------------------------------ face parts (shared by cat and mouse)
const Eyes: React.FC<{ m: Mood; ex: number; ey: number; rx: number; ry: number; fur: string; look: [number, number]; t: number; evil?: boolean }> = ({ m, ex, ey, rx, ry, fur, look, t, evil }) => {
  const blink = m !== "sleep" && (t % 3.7) > 3.58;
  const big = m === "shock" || m === "scared" ? 1.18 : 1;
  const pr = (m === "shock" || m === "scared" ? 0.28 : 0.42) * rx;
  const out: React.ReactNode[] = [];
  [-1, 1].forEach((sd) => {
    const cx = sd * ex, cy = ey;
    const closed = blink || m === "happy" || m === "sleep" || (m === "wink" && sd > 0) || m === "love" && false;
    if (m === "dizzy") {
      out.push(<g key={sd}><ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="#fff" stroke={INK} strokeWidth={2.5} />
        <path d={`M${cx} ${cy} m-2 0 a2 2 0 1 1 4 0 a5 5 0 1 1 -9 0 a8 8 0 1 1 15 0`} fill="none" stroke={INK} strokeWidth={2.6} transform={`rotate(${t * 400 * sd} ${cx} ${cy})`} /></g>);
      return;
    }
    if (closed) {
      const up = m === "happy" || m === "wink";
      out.push(<path key={sd} d={up ? `M${cx - rx} ${cy + 3} Q${cx} ${cy - ry * 0.9} ${cx + rx} ${cy + 3}` : `M${cx - rx} ${cy} Q${cx} ${cy + ry * 0.5} ${cx + rx} ${cy}`} fill="none" stroke={INK} strokeWidth={4} strokeLinecap="round" />);
      return;
    }
    const lx = look[0] * rx * 0.45, ly = look[1] * ry * 0.4;
    out.push(<g key={sd}>
      <ellipse cx={cx} cy={cy} rx={rx * big} ry={ry * big} fill={evil ? "#ffd23a" : "#fff"} stroke={INK} strokeWidth={2.5} />
      {evil ? <ellipse cx={cx + lx} cy={cy + ly} rx={pr * 0.35} ry={ry * 0.8} fill={INK} /> :
        m === "love" ? <path d={`M${cx + lx} ${cy + ly + pr} l-${pr} -${pr} a${pr * 0.55} ${pr * 0.55} 0 0 1 ${pr} -${pr * 0.4} a${pr * 0.55} ${pr * 0.55} 0 0 1 ${pr} ${pr * 0.4} z`} fill="#ff3d7f" /> :
          <><circle cx={cx + lx} cy={cy + ly} r={pr} fill={INK} /><circle cx={cx + lx + pr * 0.35} cy={cy + ly - pr * 0.4} r={pr * 0.32} fill="#fff" /></>}
      {/* lids */}
      {m === "angry" || evil ? <path d={`M${cx - sd * rx * 1.3} ${cy - ry * 1.2} L${cx + sd * rx * 1.2} ${cy - ry * 1.2} L${cx + sd * rx * 1.2} ${cy - ry * 0.05} Z`} fill={fur} /> : null}
      {m === "sad" || m === "worried" || m === "cry" ? <path d={`M${cx + sd * rx * 1.3} ${cy - ry * 1.2} L${cx - sd * rx * 1.2} ${cy - ry * 1.2} L${cx - sd * rx * 1.2} ${cy - ry * 0.85} L${cx + sd * rx * 1.3} ${cy - ry * 0.1} Z`} fill={fur} /> : null}
      {m === "smirk" ? <rect x={cx - rx * 1.2} y={cy - ry * 1.3} width={rx * 2.4} height={ry * 0.95} fill={fur} /> : null}
    </g>);
    // brows
    const b = m === "angry" || evil ? [sd * rx * 1.1, -ry * 1.3, sd * rx * 0.1, -ry * 0.95] : m === "sad" || m === "worried" || m === "cry" || m === "scared" ? [sd * rx * 1.1, -ry * 1.15, sd * rx * 0.1, -ry * 1.5] : m === "smirk" && sd > 0 ? [sd * rx * 1.1, -ry * 1.7, sd * rx * 0.1, -ry * 1.5] : null;
    if (b) out.push(<line key={`b${sd}`} x1={b[0]} y1={cy + b[1]} x2={b[2]} y2={cy + b[3]} stroke={INK} strokeWidth={5} strokeLinecap="round" />);
  });
  return <>{out}</>;
};
const Mouth: React.FC<{ m: Mood; y: number; w: number; t: number; evil?: boolean }> = ({ m, y, w, t, evil }) => {
  const s = w;
  if (evil || m === "evil") return <g><path d={`M${-s} ${y - 4} Q0 ${y + s * 0.9} ${s} ${y - 4} Z`} fill="#7a1020" stroke={INK} strokeWidth={3} /><path d={`M${-s * 0.6} ${y} l${s * 0.15} ${s * 0.35} l${s * 0.15} -${s * 0.3} M${s * 0.3} ${y} l${s * 0.15} ${s * 0.35} l${s * 0.15} -${s * 0.3}`} fill="#fff" stroke="#fff" strokeWidth={2} /></g>;
  switch (m) {
    case "happy": case "love": case "wink": return <g><path d={`M${-s} ${y - 3} Q0 ${y + s * 1.1} ${s} ${y - 3} Z`} fill="#8a1f33" stroke={INK} strokeWidth={3} strokeLinejoin="round" /><ellipse cx={0} cy={y + s * 0.42} rx={s * 0.45} ry={s * 0.2} fill="#ff7b95" /></g>;
    case "angry": return <g><rect x={-s * 0.9} y={y - s * 0.25} width={s * 1.8} height={s * 0.5} rx={s * 0.15} fill="#fff" stroke={INK} strokeWidth={3} />{[-0.45, 0, 0.45].map((k) => <line key={k} x1={k * s} y1={y - s * 0.25} x2={k * s} y2={y + s * 0.25} stroke={INK} strokeWidth={2} />)}</g>;
    case "sad": case "worried": return <path d={`M${-s * 0.6} ${y + s * 0.25} Q0 ${y - s * 0.3} ${s * 0.6} ${y + s * 0.25}`} fill="none" stroke={INK} strokeWidth={4} strokeLinecap="round" />;
    case "cry": return <g><path d={`M${-s * 0.75} ${y + s * 0.5} Q${-s * 0.6} ${y - s * 0.3} 0 ${y - s * 0.32} Q${s * 0.6} ${y - s * 0.3} ${s * 0.75} ${y + s * 0.5} Q0 ${y + s * (0.35 + 0.1 * Math.sin(t * 20))} ${-s * 0.75} ${y + s * 0.5} Z`} fill="#8a1f33" stroke={INK} strokeWidth={3} /></g>;
    case "shock": case "scared": return <ellipse cx={0} cy={y + s * 0.2} rx={s * 0.32} ry={s * 0.45} fill="#8a1f33" stroke={INK} strokeWidth={3} />;
    case "smirk": return <path d={`M${-s * 0.5} ${y + s * 0.1} Q${s * 0.2} ${y + s * 0.25} ${s * 0.7} ${y - s * 0.25}`} fill="none" stroke={INK} strokeWidth={4} strokeLinecap="round" />;
    case "dizzy": return <g><path d={`M${-s * 0.7} ${y} q${s * 0.35} ${-s * 0.3} ${s * 0.7} 0 t${s * 0.7} 0`} fill="none" stroke={INK} strokeWidth={4} strokeLinecap="round" /><path d={`M${s * 0.05} ${y + 2} q${s * 0.2} ${s * 0.6} ${s * 0.4} 0`} fill="#ff7b95" stroke={INK} strokeWidth={2} /></g>;
    case "sleep": return <ellipse cx={0} cy={y + 4} rx={s * 0.15} ry={s * 0.12} fill="#8a1f33" />;
    default: return <path d={`M${-s * 0.55} ${y} Q0 ${y + s * 0.45} ${s * 0.55} ${y}`} fill="none" stroke={INK} strokeWidth={4} strokeLinecap="round" />;
  }
};
// streams of tears
const Tears: React.FC<{ ex: number; ey: number; t: number; big: number; len: number }> = ({ ex, ey, t, big, len }) => (
  <>
    {[-1, 1].map((sd) => (
      <g key={sd}>
        <path d={`M${sd * ex} ${ey + 8} q${sd * 30 * big} -20 ${sd * 60 * big} ${len}`} fill="none" stroke="#7cc6ff" strokeWidth={10 * big} strokeLinecap="round" strokeDasharray="22 14" strokeDashoffset={-t * 160} opacity={0.9} />
        {[0, 1, 2].map((i) => { const k = ((t * 1.6 + i / 3) % 1); return <ellipse key={i} cx={sd * (ex + 60 * big * k + 10)} cy={ey + len * k * k} rx={6 * big} ry={9 * big} fill="#9fd6ff" opacity={1 - k} />; })}
      </g>
    ))}
  </>
);

// ------------------------------------------------------------------ the cat
export type CatProps = { x: number; y: number; s?: number; flip?: boolean; pose?: Pose; mood?: Mood; t: number; look?: [number, number]; evil?: boolean; bandage?: boolean; squash?: number; rot?: number; horns?: number; steam?: number; tears?: number; blush?: number };
export const Cat: React.FC<CatProps> = ({ x, y, s = 1, flip, pose = "stand", mood = "calm", t, look = [0, 0], evil, bandage, squash = 0, rot = 0, horns = 0, steam = 0, tears = 0, blush = 0 }) => {
  const fur = evil ? "#2c2a38" : "#7d8db0", furD = evil ? "#1a1922" : "#5f6d8f", cream = evil ? "#4a4658" : "#f4e7cf";
  const run = pose === "run", ph = t * 17;
  const bob = run ? Math.abs(Math.sin(ph)) * 10 : pose === "sneak" ? Math.abs(Math.sin(t * 6)) * 6 : Math.sin(t * 2.2) * 2;
  const legA = run ? Math.sin(ph) * 38 : pose === "sneak" ? Math.sin(t * 6) * 18 : pose === "jump" ? 30 : 0;
  const sit = pose === "sit" || pose === "flat";
  const arms: Record<Pose, [number, number]> = {
    stand: [16, -16], run: [70 + Math.sin(ph) * 35, -70 + Math.sin(ph) * 35], sneak: [-110, -95], hug: [-40, 40], point: [18, -92], sit: [25, -25], hold: [165, -165],
    cry: [-168, 168], flat: [90, -90], jump: [150, -150], wave: [16, -150 + Math.sin(t * 10) * 18], cower: [-150, 150], mask: [-150, -30],
  };
  const [aL, aR] = arms[pose];
  const lean = run ? 10 : pose === "sneak" ? 8 : 0;
  const sx = 1 + squash * 0.4, sy = 1 - squash * 0.55;
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s}) rotate(${rot})`}>
      <ellipse cx={0} cy={0} rx={70} ry={12} fill="rgba(0,0,0,0.18)" />
      <g transform={`translate(0 ${-bob + (sit ? 30 : 0)}) rotate(${lean} 0 -60)`}>
        {/* tail */}
        <path d={`M-35 -55 C-105 -60 -120 ${-120 + Math.sin(t * 3) * 25} ${-85 + Math.sin(t * 3) * 15} ${-185 + Math.cos(t * 3) * 10}`} fill="none" stroke={fur} strokeWidth={17} strokeLinecap="round" />
        {/* legs */}
        {sit ? [-1, 1].map((sd) => <ellipse key={sd} cx={sd * 32} cy={-8} rx={26} ry={14} fill={cream} stroke={INK} strokeWidth={2} />) :
          [-1, 1].map((sd) => (
            <g key={sd} transform={`rotate(${sd * legA} ${sd * 20} -45)`}>
              <rect x={sd * 20 - 12} y={-50} width={24} height={46} rx={12} fill={fur} />
              <ellipse cx={sd * 20 + 8} cy={-4} rx={22} ry={11} fill={cream} stroke={INK} strokeWidth={2} />
            </g>
          ))}
        {/* body */}
        <ellipse cx={0} cy={-98} rx={54} ry={70} fill={fur} stroke={furD} strokeWidth={3} />
        <ellipse cx={0} cy={-90} rx={33} ry={48} fill={cream} />
        {/* arms */}
        {[[-1, aL], [1, aR]].map(([sd, a]) => (
          <g key={sd} transform={`rotate(${a} ${sd * 42} -140)`}>
            <rect x={sd * 42 - 10} y={-140} width={20} height={72} rx={10} fill={fur} />
            <circle cx={sd * 42} cy={-66} r={14} fill={cream} stroke={INK} strokeWidth={2} />
          </g>
        ))}
        {!evil ? <><rect x={-33} y={-160} width={66} height={14} rx={7} fill="#e2453c" /><circle cx={0} cy={-143} r={9} fill="#f6c343" stroke={INK} strokeWidth={2} /></> : null}
        {/* head */}
        <g transform={`translate(0 -212) scale(${sx} ${sy})`}>
          {horns > 0 ? [-1, 1].map((sd) => <path key={sd} d={`M${sd * 30} -50 q${sd * 16} ${-40 * horns} ${sd * 40} ${-60 * horns} q${-sd * 4} ${30 * horns} ${-sd * 14} ${58 * horns} z`} fill="#d61f2c" stroke={INK} strokeWidth={2} />) : null}
          {[-1, 1].map((sd) => <g key={sd}><path d={`M${sd * 60} -18 L${sd * 50} -86 L${sd * 14} -50 Z`} fill={fur} stroke={furD} strokeWidth={3} strokeLinejoin="round" /><path d={`M${sd * 52} -26 L${sd * 47} -70 L${sd * 24} -48 Z`} fill="#f2a3b5" /></g>)}
          <ellipse cx={0} cy={0} rx={68} ry={58} fill={fur} stroke={furD} strokeWidth={3} />
          {[-1, 1].map((sd) => <path key={sd} d={`M${sd * 60} 14 l${sd * 22} 6 l${-sd * 14} 8 l${sd * 16} 8 l${-sd * 26} 2 z`} fill={fur} />)}
          <ellipse cx={0} cy={24} rx={42} ry={28} fill={cream} />
          {blush > 0 ? [-1, 1].map((sd) => <ellipse key={sd} cx={sd * 44} cy={18} rx={13} ry={7} fill="#ff6f91" opacity={0.6 * blush} />) : null}
          <Eyes m={mood} ex={23} ey={-10} rx={18} ry={23} fur={fur} look={look} t={t} evil={evil} />
          <ellipse cx={0} cy={13} rx={10} ry={7} fill={evil ? "#8a6f7a" : "#ef7c8e"} stroke={INK} strokeWidth={2} />
          <Mouth m={mood} y={32} w={20} t={t} evil={evil} />
          {[-1, 1].map((sd) => [0, 1, 2].map((i) => <line key={`${sd}${i}`} x1={sd * 30} y1={24 + i * 7} x2={sd * 78} y2={16 + i * 12} stroke={INK} strokeWidth={1.8} />))}
          {bandage ? <><rect x={-50} y={-62} width={100} height={18} rx={4} fill="#fff" stroke="#ccc" transform="rotate(-18)" /><rect x={20} y={-30} width={36} height={14} rx={3} fill="#fff" stroke="#ccc" transform="rotate(40 38 -23)" /></> : null}
          {tears > 0 ? <Tears ex={23} ey={-10} t={t} big={tears} len={220 * tears} /> : null}
          {steam > 0 ? [-1, 1].map((sd) => [0, 1, 2].map((i) => { const k = (t * 1.4 + i / 3) % 1; return <circle key={`${sd}${i}`} cx={sd * (60 + 30 * k)} cy={-60 - 120 * k} r={(10 + 22 * k) * steam} fill="#fff" opacity={(1 - k) * 0.85} />; })) : null}
        </g>
      </g>
    </g>
  );
};

// ------------------------------------------------------------------ the mouse
export type MouseProps = { x: number; y: number; s?: number; flip?: boolean; pose?: Pose; mood?: Mood; t: number; look?: [number, number]; rot?: number; tears?: number; bindle?: boolean; pan?: number; cheese?: boolean };
export const Mouse: React.FC<MouseProps> = ({ x, y, s = 1, flip, pose = "stand", mood = "calm", t, look = [0, 0], rot = 0, tears = 0, bindle, pan, cheese }) => {
  const fur = "#b4733f", furD = "#8a5328", cream = "#f6dcb5";
  const run = pose === "run", ph = t * 22;
  const bob = run ? Math.abs(Math.sin(ph)) * 7 : Math.sin(t * 3) * 1.5;
  const legA = run ? Math.sin(ph) * 40 : 0;
  const arms: Record<Pose, [number, number]> = {
    stand: [16, -16], run: [70 + Math.sin(ph) * 35, -70 + Math.sin(ph) * 35], sneak: [-110, -95], hug: [-50, 50], point: [18, -92], sit: [25, -25], hold: [160, -160],
    cry: [-165, 165], flat: [90, -90], jump: [150, -150], wave: [16, -150 + Math.sin(t * 10) * 18], cower: [-150, 150], mask: [-150, -30],
  };
  let [aL, aR] = arms[pose];
  if (pan !== undefined) { aL = 150 - pan * 120; aR = -150 + pan * 120; }
  const sit = pose === "sit";
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s}) rotate(${rot})`}>
      <ellipse cx={0} cy={0} rx={38} ry={7} fill="rgba(0,0,0,0.18)" />
      <g transform={`translate(0 ${-bob + (sit ? 12 : 0)})`}>
        <path d={`M-18 -22 C-60 -18 -70 ${-40 + Math.sin(t * 4) * 10} -95 ${-30 + Math.cos(t * 4) * 12}`} fill="none" stroke="#e7a58a" strokeWidth={4} strokeLinecap="round" />
        {[-1, 1].map((sd) => (
          <g key={sd} transform={`rotate(${sd * legA} ${sd * 10} -22)`}>
            <rect x={sd * 10 - 6} y={-24} width={12} height={22} rx={6} fill={fur} />
            <ellipse cx={sd * 10 + 5} cy={-2} rx={12} ry={6} fill={cream} stroke={INK} strokeWidth={1.5} />
          </g>
        ))}
        <ellipse cx={0} cy={-46} rx={27} ry={34} fill={fur} stroke={furD} strokeWidth={2} />
        <ellipse cx={0} cy={-42} rx={16} ry={23} fill={cream} />
        {bindle ? <g transform="rotate(-25 18 -60)"><line x1={18} y1={-60} x2={18} y2={-150} stroke="#7a4a1e" strokeWidth={5} /><circle cx={18} cy={-155} r={20} fill="#d64545" stroke={INK} strokeWidth={2} /><circle cx={12} cy={-160} r={3} fill="#fff" /><circle cx={24} cy={-150} r={3} fill="#fff" /></g> : null}
        {[[-1, aL], [1, aR]].map(([sd, a]) => (
          <g key={sd} transform={`rotate(${a} ${sd * 20} -64)`}>
            <rect x={sd * 20 - 5} y={-64} width={10} height={34} rx={5} fill={fur} />
            <circle cx={sd * 20} cy={-30} r={7} fill={cream} stroke={INK} strokeWidth={1.5} />
          </g>
        ))}
        {pan !== undefined ? <g transform={`translate(0 -95) rotate(${-140 + pan * 150})`}><rect x={-6} y={0} width={12} height={70} rx={5} fill="#5b3b1d" /><ellipse cx={0} cy={110} rx={52} ry={48} fill="#3a3a44" stroke="#15151c" strokeWidth={5} /><ellipse cx={-10} cy={100} rx={30} ry={22} fill="#55556a" /></g> : null}
        {cheese ? <path d="M-22 -60 l44 -10 l0 26 l-44 6 z" fill="#ffd23a" stroke="#c99a10" strokeWidth={2} /> : null}
        <g transform="translate(0 -102)">
          {[-1, 1].map((sd) => <g key={sd}><circle cx={sd * 32} cy={-30} r={23} fill={fur} stroke={furD} strokeWidth={2} /><circle cx={sd * 32} cy={-30} r={14} fill="#f0a0a8" /></g>)}
          <ellipse cx={0} cy={0} rx={35} ry={32} fill={fur} stroke={furD} strokeWidth={2} />
          <ellipse cx={0} cy={13} rx={23} ry={15} fill={cream} />
          <Eyes m={mood} ex={12} ey={-6} rx={9.5} ry={12} fur={fur} look={look} t={t} />
          <ellipse cx={0} cy={6} rx={6} ry={4.5} fill={INK} />
          <Mouth m={mood} y={17} w={10} t={t} />
          {[-1, 1].map((sd) => [0, 1].map((i) => <line key={`${sd}${i}`} x1={sd * 12} y1={10 + i * 5} x2={sd * 36} y2={6 + i * 9} stroke={INK} strokeWidth={1.2} />))}
          {tears > 0 ? <Tears ex={12} ey={-6} t={t} big={tears * 0.5} len={110 * tears} /> : null}
        </g>
      </g>
    </g>
  );
};

// ------------------------------------------------------------------ the owner (a big grumpy man in a vest and slippers)
export const Owner: React.FC<{ x: number; y: number; s?: number; flip?: boolean; t: number; point?: number; swing?: number; mood?: "angry" | "calm" }> = ({ x, y, s = 1, flip, t, point = 0, swing, mood = "angry" }) => {
  const skin = "#e8b48a", INKc = INK;
  const broomA = swing !== undefined ? -60 + 110 * Math.sin(clamp(swing) * Math.PI) : -10;
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`}>
      <ellipse cx={0} cy={0} rx={150} ry={20} fill="rgba(0,0,0,0.2)" />
      {[-1, 1].map((sd) => <g key={sd}><rect x={sd * 48 - 30} y={-250} width={60} height={240} rx={22} fill="#4b5b7a" /><ellipse cx={sd * 55} cy={-10} rx={52} ry={20} fill="#c0392b" stroke={INKc} strokeWidth={3} /></g>)}
      <ellipse cx={0} cy={-370} rx={130} ry={150} fill="#f5f2ea" stroke="#cfc8b8" strokeWidth={4} />
      <rect x={-118} y={-300} width={236} height={50} rx={14} fill="#4b5b7a" />
      {/* broom arm (left) */}
      <g transform={`rotate(${broomA} -110 -440)`}>
        <rect x={-130} y={-440} width={40} height={150} rx={20} fill={skin} />
        <g transform="translate(-110 -300)"><rect x={-7} y={-120} width={14} height={330} rx={6} fill="#a0662c" /><path d="M-45 200 L45 200 L60 300 L-60 300 Z" fill="#e3b74a" stroke="#a88324" strokeWidth={4} />{[-40, -20, 0, 20, 40].map((k) => <line key={k} x1={k * 0.8} y1={205} x2={k * 1.2} y2={298} stroke="#a88324" strokeWidth={3} />)}</g>
      </g>
      {/* pointing arm (right) */}
      <g transform={`rotate(${-20 - 75 * point} 110 -440)`}>
        <rect x={90} y={-440} width={40} height={160} rx={20} fill={skin} />
        <circle cx={110} cy={-282} r={24} fill={skin} />
        {point > 0.5 ? <rect x={104} y={-282} width={12} height={44} rx={6} fill={skin} /> : null}
      </g>
      <g transform={`translate(0 -560) rotate(${Math.sin(t * 9) * 2 * point})`}>
        <ellipse cx={0} cy={0} rx={82} ry={90} fill={skin} stroke="#b7835c" strokeWidth={4} />
        {[-1, 1].map((sd) => <ellipse key={sd} cx={sd * 80} cy={4} rx={16} ry={26} fill={skin} stroke="#b7835c" strokeWidth={3} />)}
        <path d="M-78 -10 Q-80 -60 -55 -62 M78 -10 Q80 -60 55 -62" stroke="#4a3426" strokeWidth={14} fill="none" strokeLinecap="round" />
        {[-1, 1].map((sd) => <g key={sd}><ellipse cx={sd * 30} cy={-10} rx={13} ry={mood === "angry" ? 10 : 13} fill="#fff" stroke={INKc} strokeWidth={2} /><circle cx={sd * 30} cy={-8} r={6} fill={INKc} />
          <line x1={sd * 52} y1={mood === "angry" ? -40 : -34} x2={sd * 10} y2={mood === "angry" ? -22 : -36} stroke="#4a3426" strokeWidth={9} strokeLinecap="round" /></g>)}
        <ellipse cx={0} cy={18} rx={16} ry={20} fill="#d99a72" />
        <path d="M-60 44 Q-30 22 0 38 Q30 22 60 44 Q30 52 0 46 Q-30 52 -60 44 Z" fill="#4a3426" />
        <path d={mood === "angry" ? "M-30 66 Q0 52 30 66" : "M-26 62 Q0 74 26 62"} stroke={INKc} strokeWidth={6} fill="none" strokeLinecap="round" />
        {mood === "angry" ? <path d={`M70 -70 l12 -16 m-2 22 l18 -6 m-28 -14 l2 -20`} stroke="#d61f2c" strokeWidth={6} strokeLinecap="round" /> : null}
      </g>
    </g>
  );
};

// ------------------------------------------------------------------ props
export const Heart: React.FC<{ x: number; y: number; s?: number; c?: string; o?: number; broken?: number }> = ({ x, y, s = 1, c = "#ff3d6e", o = 1, broken = 0 }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} opacity={o}>
    {broken <= 0 ? <path d="M0 30 C-40 0 -50 -20 -30 -36 C-16 -46 -4 -40 0 -28 C4 -40 16 -46 30 -36 C50 -20 40 0 0 30 Z" fill={c} stroke={INK} strokeWidth={3} /> : <>
    <g transform={`translate(${-broken * 14} 0) rotate(${-broken * 14})`}><path d="M0 30 C-40 0 -50 -20 -30 -36 C-16 -46 -4 -40 0 -28 L6 -10 L-4 4 L6 18 Z" fill={c} stroke={INK} strokeWidth={3} /></g>
    <g transform={`translate(${broken * 14} 0) rotate(${broken * 14})`}><path d="M0 30 C40 0 50 -20 30 -36 C16 -46 4 -40 0 -28 L6 -10 L-4 4 L6 18 Z" fill={c} stroke={INK} strokeWidth={3} /></g></>}
  </g>
);
export const Cheese: React.FC<{ x: number; y: number; s?: number }> = ({ x, y, s = 1 }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}><path d="M-40 0 L40 0 L40 -40 L-40 -14 Z" fill="#ffd23a" stroke="#c99a10" strokeWidth={3} /><circle cx={10} cy={-14} r={6} fill="#e8b81c" /><circle cx={-16} cy={-6} r={4} fill="#e8b81c" /><circle cx={28} cy={-26} r={4} fill="#e8b81c" /></g>
);
export const Trap: React.FC<{ x: number; y: number; s?: number; snap?: number }> = ({ x, y, s = 1, snap = 0 }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <rect x={-70} y={-16} width={140} height={16} rx={3} fill="#c98b4a" stroke="#7a4a1e" strokeWidth={3} />
    <g transform={`rotate(${-150 + 150 * snap} -40 -16)`}><rect x={-40} y={-19} width={90} height={6} rx={3} fill="#9aa0ad" /></g>
    <Cheese x={30} y={-16} s={0.5} />
  </g>
);
export const Stars: React.FC<{ x: number; y: number; t: number; r?: number }> = ({ x, y, t, r = 70 }) => (
  <g>{[0, 1, 2, 3].map((i) => { const a = t * 5 + i * Math.PI / 2; return <path key={i} transform={`translate(${x + Math.cos(a) * r} ${y + Math.sin(a) * r * 0.35}) scale(0.9)`} d="M0 -16 L5 -5 L16 -4 L7 4 L10 16 L0 9 L-10 16 L-7 4 L-16 -4 L-5 -5 Z" fill="#ffd23a" stroke={INK} strokeWidth={2} />; })}</g>
);
export const Bubble: React.FC<{ x: number; y: number; w: number; h: number; think?: boolean; tail?: [number, number]; children?: React.ReactNode; o?: number }> = ({ x, y, w, h, think, tail = [0, 120], children, o = 1 }) => (
  <g opacity={o}>
    {think ? [0.3, 0.6].map((k, i) => <circle key={i} cx={x + w / 2 + tail[0] * (1 - k)} cy={y + h + tail[1] * (1 - k) * 0.9} r={14 + i * 10} fill="#fff" stroke={INK} strokeWidth={4} />)
      : <path d={`M${x + w / 2 - 30} ${y + h - 4} L${x + w / 2 + tail[0]} ${y + h + tail[1]} L${x + w / 2 + 30} ${y + h - 4} Z`} fill="#fff" stroke={INK} strokeWidth={4} strokeLinejoin="round" />}
    <rect x={x} y={y} width={w} height={h} rx={think ? h / 2.2 : 40} fill="#fff" stroke={INK} strokeWidth={5} />
    {think ? null : <rect x={x + w / 2 - 26} y={y + h - 10} width={52} height={14} fill="#fff" />}
    {children}
  </g>
);
