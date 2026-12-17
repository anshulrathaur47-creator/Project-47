import React from "react";
import { AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame } from "remotion";
import { Bubble, Cat, Cheese, Heart, Mouse, Owner, Stars, Trap, back, clamp, eOut, eio, k01, lerp } from "./chars";

const FPS = 30;
export const DURATION = 69.8;
const INK = "#1d1b2b";

// ------------------------------------------------------------------ helpers
const Cam: React.FC<{ cx?: number; cy?: number; z?: number; rot?: number; sx?: number; sy?: number; children: React.ReactNode }> = ({ cx = 540, cy = 960, z = 1, rot = 0, sx = 0, sy = 0, children }) => (
  <g transform={`translate(${540 + sx} ${960 + sy}) rotate(${rot}) scale(${z}) translate(${-cx} ${-cy})`}>{children}</g>
);
const shake = (t: number, t0: number, amp = 18, dur = 0.35) => {
  const k = (t - t0) / dur;
  if (k < 0 || k > 1) return [0, 0];
  const a = amp * (1 - k);
  return [Math.sin(t * 90) * a, Math.cos(t * 77) * a];
};
const arc = (t: number, a: number, d: number, h: number) => { const k = k01(t, a, d); return -Math.sin(k * Math.PI) * h; };

// ------------------------------------------------------------------ sets
type RoomP = { night?: boolean; holeX?: number; door?: number; floorY?: number; tint?: string };
const Room: React.FC<RoomP> = ({ night, holeX = 850, door, floorY = 1000 }) => {
  const wall = night ? "#2b3260" : "#f5d9a0", stripe = night ? "#262c55" : "#ecc787", floor = night ? "#3a2f4f" : "#b9763d", plank = night ? "#2f2641" : "#9c612f";
  return (
    <g>
      <rect x={-600} y={-400} width={2280} height={floorY + 400} fill={wall} />
      {Array.from({ length: 26 }, (_, i) => <rect key={i} x={-600 + i * 90} y={-400} width={40} height={floorY + 400} fill={stripe} />)}
      {/* window */}
      <g transform="translate(110 330)">
        <rect x={-14} y={-14} width={328} height={388} rx={10} fill={night ? "#4a3a2c" : "#8a5530"} />
        <rect x={0} y={0} width={300} height={360} fill={night ? "#121a3e" : "#9fd8ff"} />
        {night ? <><circle cx={210} cy={90} r={46} fill="#fff6c8" /><circle cx={228} cy={80} r={40} fill="#121a3e" />{[[50, 60], [120, 200], [240, 260], [80, 300], [170, 40]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={3} fill="#fff" />)}</> :
          <><circle cx={230} cy={80} r={40} fill="#fff4a8" /><ellipse cx={90} cy={120} rx={60} ry={22} fill="#fff" /><ellipse cx={130} cy={110} rx={40} ry={20} fill="#fff" /></>}
        <rect x={144} y={0} width={12} height={360} fill={night ? "#4a3a2c" : "#8a5530"} />
        <rect x={0} y={174} width={300} height={12} fill={night ? "#4a3a2c" : "#8a5530"} />
        <path d="M-30 -30 Q40 180 -10 400 L-50 400 L-50 -30 Z" fill={night ? "#5a2238" : "#d64545"} />
        <path d="M330 -30 Q260 180 310 400 L350 400 L350 -30 Z" fill={night ? "#5a2238" : "#d64545"} />
        <rect x={-60} y={-44} width={420} height={18} rx={9} fill={night ? "#3a2c22" : "#6d3f1f"} />
      </g>
      {/* picture frame */}
      <g transform="translate(560 380)"><rect x={0} y={0} width={170} height={130} fill={night ? "#3a2c22" : "#c79a3a"} /><rect x={14} y={14} width={142} height={102} fill={night ? "#3a4a6a" : "#bfe3c0"} /><path d="M14 116 L70 60 L110 100 L130 80 L156 116 Z" fill={night ? "#2a3a4a" : "#5aa86a"} /></g>
      {door !== undefined ? <g transform={`translate(${door} ${floorY})`}><rect x={-10} y={-470} width={240} height={470} fill="#6d3f1f" /><rect x={8} y={-452} width={204} height={452} fill={night ? "#4a3a2c" : "#a8642f"} /><rect x={30} y={-420} width={160} height={170} rx={6} fill="none" stroke="#7d4520" strokeWidth={6} /><rect x={30} y={-220} width={160} height={190} rx={6} fill="none" stroke="#7d4520" strokeWidth={6} /><circle cx={190} cy={-230} r={11} fill="#f6c343" /></g> : null}
      {/* baseboard + mouse hole */}
      <rect x={-600} y={floorY - 44} width={2280} height={44} fill={night ? "#2a2238" : "#7c4524"} />
      <path d={`M${holeX - 60} ${floorY} L${holeX - 60} ${floorY - 70} A60 66 0 0 1 ${holeX + 60} ${floorY - 70} L${holeX + 60} ${floorY} Z`} fill="#140d09" stroke={night ? "#1a1424" : "#5a2f15"} strokeWidth={8} />
      {/* floor */}
      <rect x={-600} y={floorY} width={2280} height={1400} fill={floor} />
      {Array.from({ length: 9 }, (_, i) => <line key={i} x1={-600} y1={floorY + 30 + i * i * 14 + i * 30} x2={1680} y2={floorY + 30 + i * i * 14 + i * 30} stroke={plank} strokeWidth={4} />)}
      <ellipse cx={540} cy={floorY + 420} rx={430} ry={110} fill={night ? "#4a2a48" : "#2f8f8a"} opacity={0.9} />
      <ellipse cx={540} cy={floorY + 420} rx={370} ry={86} fill="none" stroke={night ? "#6a3a5a" : "#f2d27a"} strokeWidth={8} strokeDasharray="20 14" />
    </g>
  );
};
const Rain: React.FC<{ t: number; o?: number }> = ({ t, o = 1 }) => (
  <g opacity={o}>{Array.from({ length: 90 }, (_, i) => { const x = (i * 137.5) % 1300 - 100; const y = ((i * 211 + t * 2200) % 2200) - 200; return <line key={i} x1={x} y1={y} x2={x - 14} y2={y + 60} stroke="#bcd6ff" strokeWidth={3} opacity={0.55} />; })}</g>
);
const Street: React.FC<{ t: number }> = ({ t }) => (
  <g>
    <rect x={-600} y={-400} width={2280} height={2800} fill="#141a35" />
    {[[-200, 380, 260], [80, 520, 200], [300, 300, 240], [560, 460, 220], [800, 340, 260], [1060, 500, 220]].map(([x, y, w], i) => <g key={i}><rect x={x} y={y} width={w} height={1100 - y} fill="#1f2648" />{[0, 1, 2, 3].map((r) => [0, 1].map((c) => <rect key={`${r}${c}`} x={x + 40 + c * (w / 2)} y={y + 50 + r * 120} width={44} height={60} fill={(i + r + c) % 3 === 0 ? "#f6c35a" : "#2b3460"} opacity={0.9} />))}</g>)}
    <rect x={-600} y={1100} width={2280} height={1400} fill="#232a45" />
    <rect x={-600} y={1100} width={2280} height={18} fill="#3a4266" />
    {/* lamp */}
    <g transform="translate(860 1100)"><rect x={-8} y={-640} width={16} height={640} fill="#0d1022" /><path d="M-8 -640 q0 -40 -60 -40" stroke="#0d1022" strokeWidth={14} fill="none" /><ellipse cx={-70} cy={-674} rx={34} ry={16} fill="#ffe9a0" /><path d="M-70 -664 L-300 0 L160 0 Z" fill="#ffe9a0" opacity={0.12} /><ellipse cx={-70} cy={60} rx={240} ry={40} fill="#ffe9a0" opacity={0.12} /></g>
    {Array.from({ length: 14 }, (_, i) => { const x = (i * 97) % 1100; const k = (t * 1.2 + i * 0.37) % 1; return <ellipse key={i} cx={x} cy={1180 + (i % 5) * 60} rx={8 + 40 * k} ry={(8 + 40 * k) * 0.3} fill="none" stroke="#9fb6e8" strokeWidth={2} opacity={1 - k} />; })}
  </g>
);
const Umbrella: React.FC<{ x: number; y: number; s?: number }> = ({ x, y, s = 1 }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <rect x={-5} y={0} width={10} height={360} fill="#3a2a1a" />
    <path d="M-260 0 A260 200 0 0 1 260 0 Q217 -24 173 0 Q130 -24 87 0 Q43 -24 0 0 Q-43 -24 -87 0 Q-130 -24 -173 0 Q-217 -24 -260 0 Z" fill="#e2453c" stroke={INK} strokeWidth={5} />
    <path d="M-87 0 Q-60 -150 0 -200 Q60 -150 87 0" fill="#f6c343" opacity={0.85} />
  </g>
);
const QMarks: React.FC<{ x: number; y: number; t: number; c?: string; ch?: string }> = ({ x, y, t, c = "#ffd23a", ch = "?" }) => (
  <g>{[0, 1, 2].map((i) => { const a = t * 2 + i * 2.1; const k = back(k01(t, i * 0.25, 0.35)); return <text key={i} x={x + Math.cos(a) * 150} y={y + Math.sin(a) * 50 - 40 * i} fontSize={110 * k} fontWeight={900} fontFamily="Arial Black, sans-serif" fill={c} stroke={INK} strokeWidth={6} paintOrder="stroke" textAnchor="middle">{ch}</text>; })}</g>
);
const Glow: React.FC<{ x: number; y: number; r: number; c: string; o?: number }> = ({ x, y, r, c, o = 1 }) => (
  <circle cx={x} cy={y} r={r} fill={`url(#glow-${c.replace("#", "")})`} opacity={o} />
);
const GlowDefs = () => (
  <defs>
    {["ff3d6e", "ffd23a", "ffe9a0", "ff2020"].map((c) => <radialGradient key={c} id={`glow-${c}`}><stop offset="0" stopColor={`#${c}`} stopOpacity={0.85} /><stop offset="1" stopColor={`#${c}`} stopOpacity={0} /></radialGradient>)}
    <clipPath id="tvclip"><rect x={250} y={560} width={580} height={440} rx={40} /></clipPath>
  </defs>
);
const RiseHearts: React.FC<{ x: number; y: number; t: number; n?: number; spread?: number }> = ({ x, y, t, n = 6, spread = 200 }) => (
  <g>{Array.from({ length: n }, (_, i) => { const k = (t * 0.5 + i / n) % 1; return <Heart key={i} x={x + Math.sin(i * 2.3 + t * 2) * spread * 0.5 + (i - n / 2) * (spread / n)} y={y - k * 420} s={0.45 + 0.35 * Math.sin(i)} o={Math.sin(k * Math.PI)} />; })}</g>
);

// ------------------------------------------------------------------ shots
type Grade = "sepia" | "color" | "warm" | "gold" | "dream" | "red" | "rewind";
type Shot = { a: number; b: number; g: Grade; tr: "cut" | "flash" | "whip" | "dip" | "glitch"; draw: (t: number, T: number) => React.ReactNode };

// chase used in shot 3 and the rewind
const Chase = (t: number) => {
  const first = t < 1.9;
  const mx = first ? -120 + t * 720 : 1250 - (t - 1.9) * 720;
  const cx = first ? mx - 340 : mx + 340;
  return (
    <>
      <Room />
      {[0, 1, 2].map((i) => { const px = cx + (first ? -110 : 110) - i * (first ? 40 : -40); const k = ((t * 4 + i / 3) % 1); return <circle key={i} cx={px} cy={1175 - k * 30} r={20 + 26 * k} fill="#e8d3b0" opacity={0.7 * (1 - k)} />; })}
      {[0, 1, 2, 3].map((i) => <line key={i} x1={cx + (first ? -180 : 180)} y1={900 + i * 60} x2={cx + (first ? -320 : 320)} y2={900 + i * 60} stroke="#fff" strokeWidth={6} strokeLinecap="round" opacity={0.7} />)}
      <Mouse x={mx} y={1180} s={1.25} pose="run" mood="happy" t={t} flip={!first} look={[-1, 0]} />
      <Cat x={cx} y={1180} s={1.25} pose="run" mood="angry" t={t} flip={!first} look={[1, 0]} />
    </>
  );
};

const SHOTS: Shot[] = [
  // 1 — the story everyone tells: old TV, the cat is the "villain"
  { a: 0, b: 4.0, g: "sepia", tr: "cut", draw: (t) => {
    const tt = Math.min(t, 2.45);
    const mx = 340 + tt * 150, cx = mx - 175;
    const zk = eio(k01(t, 2.45, 0.35));
    const z = lerp(1 + t * 0.03, 2.1, zk), ccx = lerp(540, cx, zk), ccy = lerp(880, 860, zk);
    const [sx, sy] = shake(t, 2.5, 14);
    return (
      <Cam cx={ccx} cy={ccy} z={z} sx={sx} sy={sy}>
        <rect x={-600} y={-400} width={2280} height={2800} fill="#5b4632" />
        {Array.from({ length: 26 }, (_, i) => <rect key={i} x={-600 + i * 90} y={-400} width={40} height={1600} fill="#544030" />)}
        <rect x={-600} y={1200} width={2280} height={1200} fill="#3d2c1e" />
        <rect x={150} y={1150} width={780} height={70} rx={10} fill="#4a321e" />
        <rect x={190} y={500} width={700} height={580} rx={60} fill="#7a4e28" stroke="#2d1c0e" strokeWidth={8} />
        <rect x={250} y={560} width={580} height={440} rx={40} fill="#1a1a1a" />
        <g clipPath="url(#tvclip)">
          <rect x={250} y={560} width={580} height={300} fill="#e8d7a8" />
          {Array.from({ length: 8 }, (_, i) => <rect key={i} x={250 + i * 80} y={560} width={34} height={300} fill="#dcc893" />)}
          <rect x={250} y={860} width={580} height={140} fill="#a87443" />
          <Mouse x={mx} y={950} s={0.5} pose={t < 2.45 ? "run" : "cower"} mood="scared" t={tt} />
          <Cat x={cx} y={955} s={0.5} pose={t < 2.45 ? "run" : "stand"} mood={t < 2.45 ? "angry" : "evil"} t={t < 2.45 ? tt : t} horns={back(k01(t, 2.5, 0.3))} look={[1, 0]} />
          {t > 2.5 ? <rect x={250} y={560} width={580} height={440} fill="#ff1a1a" opacity={0.18 + 0.1 * Math.sin(t * 20)} /> : null}
          {Array.from({ length: 40 }, (_, i) => <rect key={i} x={250} y={560 + i * 11} width={580} height={3} fill="#000" opacity={0.15} />)}
        </g>
        <ellipse cx={540} cy={780} rx={300} ry={230} fill="#fff" opacity={0.05} />
        {[350, 470].map((x, i) => <circle key={i} cx={x + 380} cy={1040} r={14} fill="#c9a060" stroke="#2d1c0e" strokeWidth={3} />)}
        <line x1={420} y1={500} x2={340} y2={330} stroke="#2d1c0e" strokeWidth={8} /><line x1={660} y1={500} x2={760} y2={330} stroke="#2d1c0e" strokeWidth={8} />
        {/* kid watching */}
        <g opacity={1 - zk}><ellipse cx={540} cy={1700} rx={290} ry={220} fill="#17100a" /><circle cx={540} cy={1440} r={125} fill="#17100a" /><path d="M430 1360 q30 -70 110 -60 q90 -10 120 70" fill="#17100a" /></g>
      </Cam>
    );
  } },
  // 2 — the truth (flash-forward): best friends sharing cheese
  { a: 4.0, b: 8.4, g: "warm", tr: "flash", draw: (t) => (
    <Cam cx={540} cy={930} z={1.15 + t * 0.03}>
      <Room />
      <Glow x={520} y={980} r={420} c="#ffd23a" o={0.35} />
      <Cat x={430} y={1170} s={1.35} pose="hug" mood={t > 2.2 ? "love" : "happy"} t={t} blush={1} look={[1, 0.3]} />
      <Mouse x={610} y={1170} s={1.3} pose="sit" mood="happy" t={t} cheese look={[-1, -0.5]} />
      <Cheese x={520} y={1190} s={0.9} />
      <RiseHearts x={520} y={780} t={t} n={7} spread={420} />
      <Heart x={520} y={640} s={1.4 * back(k01(t, 0.4, 0.5))} o={1} />
    </Cam>
  ) },
  // 3 — the chase we always saw
  { a: 8.4, b: 12.2, g: "sepia", tr: "whip", draw: (t) => <Cam cx={540} cy={930} z={1.05}>{Chase(t)}</Cam> },
  // 4 — he sets a trap
  { a: 12.2, b: 13.5, g: "sepia", tr: "whip", draw: (t) => {
    const x = lerp(300, 640, eio(k01(t, 0, 0.85)));
    return (
      <Cam cx={640} cy={960} z={1.25}>
        <Room />
        <Trap x={790} y={1160} s={1.1 * back(k01(t, 0.75, 0.25))} />
        <Cat x={x} y={1170} s={1.25} pose="sneak" mood="smirk" t={t} look={[1, 0.4]} />
      </Cam>
    );
  } },
  // 5 — and every time he got hit himself
  { a: 13.5, b: 16.3, g: "sepia", tr: "cut", draw: (t) => {
    const hit = 0.7;
    const mxj = lerp(330, 470, eio(k01(t, 0.25, 0.45)));
    const myj = 1170 + (t < 0.95 ? arc(t, 0.25, 0.7, 330) : 0);
    const sq = t > hit ? 1 - 0.5 * k01(t, hit + 0.3, 0.6) : 0;
    const fall = eio(k01(t, 1.55, 0.35));
    const [sx, sy] = shake(t, hit, 26);
    return (
      <Cam cx={600} cy={930} z={1.2} sx={sx} sy={sy}>
        <Room />
        <Trap x={800} y={1160} s={1.1} />
        <Cat x={640} y={1170} s={1.25} pose={t > hit ? "flat" : "sneak"} mood={t > hit ? "dizzy" : "smirk"} t={t} squash={sq} rot={-88 * fall} look={[1, 0.4]} />
        {t > hit && t < 1.6 ? <Stars x={640} y={810} t={t} /> : null}
        {t > hit && t < hit + 0.12 ? <path d="M640 760 l30 -70 l10 60 l60 -40 l-30 60 l70 0 l-60 30 l40 50 l-70 -20 l-10 70 l-30 -60 l-50 50 l10 -70 l-70 0 l60 -40 l-50 -40 l70 10 z" fill="#fff6a0" stroke={INK} strokeWidth={4} /> : null}
        <Mouse x={t > 0.95 ? 470 : mxj} y={myj} s={1.25} pose={t > 1.0 ? "jump" : "stand"} mood={t > 0.9 ? "happy" : "smirk"} t={t} pan={t < hit ? 0 : 1} flip={false} />
        {t > 1.9 ? <Stars x={540} y={1110} t={t} r={90} /> : null}
      </Cam>
    );
  } },
  // 6 — we thought he was a fool
  { a: 16.3, b: 19.1, g: "sepia", tr: "whip", draw: (t) => (
    <Cam cx={540} cy={930} z={1.3 + t * 0.04}>
      <Room />
      <Cat x={540} y={1250} s={1.6} pose="sit" mood="dizzy" t={t} />
      <Stars x={540} y={820} t={t} r={110} />
      <QMarks x={540} y={700} t={t} />
    </Cam>
  ) },
  // 7 — or that he hated the mouse
  { a: 19.1, b: 22.1, g: "sepia", tr: "whip", draw: (t) => {
    const [sx, sy] = shake(t, 0.1, 10, 2.6);
    return (
      <Cam cx={600} cy={900} z={1.2} sx={sx * 0.4} sy={sy * 0.4}>
        <Room holeX={950} />
        <Cat x={470} y={1280} s={1.75} pose="stand" mood="angry" t={t} steam={1} look={[1, 0.3]} />
        <Mouse x={880} y={1280} s={1.3} pose="cower" mood="scared" t={t} look={[-1, 0]} />
        <Heart x={700} y={520} s={1.3 * back(k01(t, 1.2, 0.3))} broken={eOut(k01(t, 1.7, 0.4))} />
      </Cam>
    );
  } },
  // 8 — but the truth was different: rewind
  { a: 22.1, b: 23.8, g: "rewind", tr: "glitch", draw: (t) => {
    const tt = 3.79 - ((t * 2.6) % 3.79);
    return (
      <>
        <Cam cx={540} cy={930} z={1.05} sx={Math.sin(t * 50) * 6}>{Chase(tt)}</Cam>
        {Array.from({ length: 64 }, (_, i) => <rect key={i} x={0} y={i * 30} width={1080} height={8} fill="#000" opacity={0.18} />)}
        <rect x={0} y={((t * 1300) % 2200) - 200} width={1080} height={70} fill="#fff" opacity={0.15} />
        <g transform="translate(90 230)" opacity={Math.floor(t * 4) % 2 ? 1 : 0.35}><path d="M60 0 L0 40 L60 80 Z M120 0 L60 40 L120 80 Z" fill="#fff" stroke="#000" strokeWidth={3} /></g>
      </>
    );
  } },
  // 9 — the owner had threatened him
  { a: 23.8, b: 26.3, g: "color", tr: "flash", draw: (t) => {
    const ox = lerp(1350, 800, eio(k01(t, 0, 0.9)));
    const [sx, sy] = shake(t, 0.95, 20);
    return (
      <Cam cx={560} cy={880} z={1.05} sx={sx} sy={sy}>
        <Room door={760} />
        <Cat x={300} y={1190 + arc(t, 0.95, 0.5, 140)} s={1.2} pose={t > 0.95 ? "jump" : "stand"} mood={t > 0.95 ? "shock" : "calm"} t={t} look={[1, 0]} />
        {t > 1.0 ? <QMarks x={300} y={720} t={t - 1.0} c="#ff4040" ch="!" /> : null}
        <Owner x={ox} y={1230} s={1.15} flip t={t} mood="angry" swing={k01(t, 1.4, 0.6)} />
      </Cam>
    );
  } },
  // 10 — "if you don't catch this mouse..."
  { a: 26.3, b: 28.7, g: "color", tr: "whip", draw: (t) => (
    <Cam cx={540} cy={920} z={1.0}>
      <Room holeX={190} />
      <Mouse x={190} y={1000} s={0.75} mood="scared" t={t} />
      <rect x={100} y={1000} width={180} height={10} fill="#140d09" />
      <Owner x={760} y={1250} s={1.1} flip t={t} point={eOut(k01(t, 0.1, 0.4))} />
      <Cat x={410} y={1230} s={1.1} pose="stand" mood="worried" t={t} look={[1, -0.6]} />
      <Bubble x={240} y={130} w={600} h={300} tail={[180, 140]} o={eOut(k01(t, 0.3, 0.3))}>
        <g transform="translate(420 380)"><Mouse x={0} y={0} s={1.1} mood="scared" t={t} /></g>
        <g transform="translate(420 285)" opacity={k01(t, 0.7, 0.2)}><circle r={120} fill="none" stroke="#d61f2c" strokeWidth={16} /><line x1={-85} y1={-85} x2={85} y2={85} stroke="#d61f2c" strokeWidth={16} /></g>
        <text x={640} y={340} fontSize={150} fontWeight={900} fontFamily="Arial Black, sans-serif" fill="#d61f2c" stroke={INK} strokeWidth={5} paintOrder="stroke">!</text>
      </Bubble>
    </Cam>
  ) },
  // 11 — "...I'll throw you out and bring another cat"
  { a: 28.7, b: 32.4, g: "dream", tr: "whip", draw: (t) => {
    const fly = eio(k01(t, 0.15, 1.0));
    const evilIn = eOut(k01(t, 1.8, 1.0));
    const z = lerp(1.0, 1.9, eio(k01(t, 2.9, 0.6)));
    return (
      <Cam cx={lerp(540, 680, eio(k01(t, 2.9, 0.6)))} cy={lerp(920, 860, eio(k01(t, 2.9, 0.6)))} z={z}>
        <Room door={20} />
        {t < 1.3 ? <Cat x={lerp(560, -120, fly)} y={1190 - Math.sin(fly * Math.PI) * 300} s={1.15} pose="jump" mood="cry" t={t} rot={-fly * 540} tears={0.6} /> : null}
        <Owner x={900} y={1250} s={1.05} flip t={t} mood={t > 2.2 ? "calm" : "angry"} />
        {t > 1.7 ? <Cat x={lerp(1250, 680, evilIn)} y={1210} s={1.2} pose={evilIn < 1 ? "sneak" : "stand"} mood="evil" evil t={t} flip look={[-1, 0.2]} /> : null}
        {t > 2.6 ? <Glow x={680} y={1000} r={300} c="#ff2020" o={0.4} /> : null}
      </Cam>
    );
  } },
  // 12 — Tom knew...
  { a: 32.4, b: 34.0, g: "color", tr: "cut", draw: (t) => (
    <Cam cx={650} cy={900} z={1.25}>
      <Room />
      <Mouse x={850} y={1000 + Math.max(0, 40 - t * 120)} s={0.8} mood="happy" pose="wave" t={t} />
      <rect x={760} y={1000} width={180} height={12} fill="#140d09" />
      <Cat x={470} y={1220} s={1.3} pose="sit" mood="worried" t={t} look={[1, 0.2]} />
    </Cam>
  ) },
  // 13 — a new cat won't play the game
  { a: 34.0, b: 36.7, g: "red", tr: "dip", draw: (t) => (
    <Cam cx={600} cy={920} z={1.15 + t * 0.05}>
      <Room night />
      <Cat x={lerp(180, 560, eio(k01(t, 0, 2.2)))} y={1200} s={1.3} pose="sneak" mood="evil" evil t={t} look={[1, 0.3]} />
      {[0, 1, 2].map((i) => <line key={i} x1={lerp(180, 560, eio(k01(t, 0, 2.2))) + 130 + i * 14} y1={1010 - i * 6} x2={lerp(180, 560, eio(k01(t, 0, 2.2))) + 160 + i * 14} y2={1060 - i * 6} stroke="#fff" strokeWidth={5} strokeLinecap="round" opacity={0.6 + 0.4 * Math.sin(t * 12)} />)}
      <Mouse x={880} y={1200} s={1.25} pose="cower" mood="scared" t={t} tears={0.8} look={[-1, 0]} />
    </Cam>
  ) },
  // 14 — he would really kill him
  { a: 36.7, b: 38.6, g: "red", tr: "cut", draw: (t) => {
    if (t < 1.25) {
      const k = eio(k01(t, 0, 0.9));
      return (
        <Cam cx={540} cy={1000} z={1.5}>
          <Room night holeX={200} />
          <Mouse x={560} y={1220} s={1.6} pose="cower" mood="scared" t={t} tears={1} />
          <g transform={`translate(${lerp(1000, 640, k)} ${lerp(200, 640, k)}) scale(${lerp(1.2, 2.4, k)}) rotate(20)`} opacity={0.82}>
            <ellipse cx={0} cy={0} rx={120} ry={95} fill="#05050a" />
            {[-70, -25, 25, 70].map((x, i) => <g key={i}><ellipse cx={x} cy={90} rx={30} ry={42} fill="#05050a" /><path d={`M${x - 10} 125 L${x} 210 L${x + 12} 125 Z`} fill="#05050a" /></g>)}
          </g>
          {t > 0.9 ? <rect x={-600} y={-400} width={2280} height={2800} fill="#ff1010" opacity={0.55 * (1 - k01(t, 0.9, 0.35))} /> : null}
        </Cam>
      );
    }
    const t2 = t - 1.25;
    return (
      <Cam cx={540} cy={940} z={1.35} sx={shake(t2, 0, 16)[0]}>
        <Room night />
        <rect x={250} y={1150} width={580} height={90} rx={20} fill="#5a4a8a" />
        <Cat x={540} y={1200} s={1.5} pose="sit" mood="shock" t={t2 + 5} look={[0, -0.3]} />
        {[0, 1].map((i) => <ellipse key={i} cx={680 + i * 30} cy={780 + i * 40 + t2 * 60} rx={10} ry={16} fill="#9fd6ff" />)}
        <QMarks x={540} y={600} t={t2} c="#ff4040" ch="!" />
      </Cam>
    );
  } },
  // 15 — so he only pretended to chase him (a stage act)
  { a: 38.6, b: 41.9, g: "color", tr: "flash", draw: (t) => {
    const open = eio(k01(t, 0, 0.7));
    const run = k01(t, 0.4, 1.6);
    const mx = lerp(260, 640, run), cx = mx - 230;
    const wink = t > 2.1;
    return (
      <Cam cx={540} cy={920} z={1.05}>
        <rect x={-600} y={-400} width={2280} height={2800} fill="#2a1630" />
        <rect x={-600} y={1150} width={2280} height={1400} fill="#8a4f24" />
        {Array.from({ length: 10 }, (_, i) => <line key={i} x1={-600 + i * 230} y1={1150} x2={-900 + i * 330} y2={2400} stroke="#6d3c19" strokeWidth={5} />)}
        <ellipse cx={540} cy={1200} rx={420} ry={90} fill="#ffe9a0" opacity={0.35} />
        <path d="M340 -400 L740 -400 L960 1200 L120 1200 Z" fill="#ffe9a0" opacity={0.12} />
        <Mouse x={wink ? 640 : mx} y={1200} s={1.3} pose={wink ? "wave" : "run"} mood={wink ? "wink" : "scared"} t={wink ? t : t * 0.45} look={[0, 0]} />
        <Cat x={wink ? 410 : cx} y={1200} s={1.3} pose={wink ? "wave" : "run"} mood={wink ? "wink" : "angry"} t={wink ? t : t * 0.45} look={[0, 0]} />
        {wink ? <><Stars x={540} y={760} t={t} r={330} /></> : null}
        {/* curtains */}
        {[-1, 1].map((sd) => (
          <g key={sd} transform={`translate(${540 + sd * (open * 520)} 0)`}>
            <rect x={sd < 0 ? -1200 : 0} y={-400} width={1200} height={1700} fill="#b3122a" />
            {Array.from({ length: 10 }, (_, i) => <rect key={i} x={(sd < 0 ? -1200 : 0) + i * 120 + 30} y={-400} width={22} height={1700} fill="#8a0c1f" />)}
          </g>
        ))}
        <rect x={-600} y={-400} width={2280} height={200} fill="#8a0c1f" />
        <path d="M-600 -200 Q-300 -60 0 -200 Q300 -60 540 -200 Q800 -60 1080 -200 Q1400 -60 1680 -200 L1680 -260 L-600 -260 Z" fill="#b3122a" />
      </Cam>
    );
  } },
  // 16 — made traps the mouse could easily escape
  { a: 41.9, b: 46.0, g: "color", tr: "whip", draw: (t) => {
    const mIn = eio(k01(t, 0, 0.9)), mOut = eio(k01(t, 1.3, 0.8));
    const mx = t < 1.3 ? lerp(1200, 720, mIn) : lerp(720, 1250, mOut);
    const cwalk = eio(k01(t, 1.9, 0.9));
    const catX = lerp(260, 700, cwalk);
    const drop = eOut(k01(t, 2.9, 0.15));
    const lift = eio(k01(t, 3.35, 0.3));
    const boxRot = t < 2.9 ? -28 : -28 * (1 - drop) - 40 * lift;
    const [sx, sy] = shake(t, 3.0, 18);
    return (
      <Cam cx={620} cy={940} z={1.15} sx={sx} sy={sy}>
        <Room holeX={130} />
        {t < 1.3 ? <Cheese x={720} y={1195} s={0.8} /> : null}
        {t < 2.9 ? <line x1={720 - 95} y1={1205} x2={720 - 95} y2={1105} stroke="#7a4a1e" strokeWidth={8} /> : null}
        <Cat x={catX} y={1200} s={1.2} pose={t < 1.9 ? "hold" : "stand"} mood={t < 1.9 ? "smirk" : t > 3.35 ? "wink" : "calm"} t={t} squash={t > 3.0 ? 0.35 : 0} look={[1, 0.2]} />
        {t < 1.9 ? <path d={`M${catX + 10} ${1200 - 230} Q${(catX + 720) / 2} ${1150} 720 1110`} stroke="#eee" strokeWidth={3} fill="none" /> : null}
        <Mouse x={mx} y={1200} s={1.15} pose={t < 1.0 ? "run" : t < 1.3 ? "stand" : "run"} mood="happy" t={t} flip={t < 1.3} cheese={t > 1.0} />
        <g transform={`translate(${720 - 130} 1210) rotate(${boxRot})`}>
          <rect x={0} y={-250} width={290} height={250} fill="#c8955a" stroke="#7a5228" strokeWidth={6} />
          <line x1={0} y1={-250} x2={290} y2={0} stroke="#a87840" strokeWidth={4} /><rect x={110} y={-150} width={70} height={30} fill="#a87840" />
        </g>
        {t > 3.6 ? <Heart x={760} y={790} s={0.7 * back(k01(t, 3.6, 0.3))} /> : null}
      </Cam>
    );
  } },
  // 17 — got hurt every day, took the owner's scolding
  { a: 46.0, b: 48.6, g: "color", tr: "whip", draw: (t) => {
    const s1 = k01(t, 0.4, 0.4), s2 = k01(t, 1.2, 0.4);
    const sw = t < 1.0 ? s1 : s2;
    const hit = (t > 0.62 && t < 1.0) || (t > 1.42 && t < 1.8);
    const [sx, sy] = shake(t, t > 1.42 ? 1.42 : 0.62, 18);
    return (
      <Cam cx={560} cy={900} z={1.1} sx={sx} sy={sy}>
        <Room holeX={130} />
        <Mouse x={130} y={1000} s={0.75} mood="sad" t={t} tears={0.6} />
        <rect x={40} y={1000} width={180} height={10} fill="#140d09" />
        <Cat x={430} y={1210 + (hit ? -40 : 0)} s={1.2} pose={hit ? "jump" : "stand"} mood={hit ? "shock" : "sad"} t={t} bandage squash={hit ? 0.3 : 0} look={[1, -0.3]} />
        {hit ? <Stars x={430} y={860} t={t} /> : null}
        <Owner x={830} y={1250} s={1.1} flip t={t} swing={sw} />
      </Cam>
    );
  } },
  // 18 — only so his best friend could stay alive (night care)
  { a: 48.6, b: 53.0, g: "color", tr: "dip", draw: (t) => {
    const walk = eio(k01(t, 0, 1.7));
    const zk = eio(k01(t, 2.2, 0.9));
    return (
      <Cam cx={lerp(560, 850, zk)} cy={lerp(920, 970, zk)} z={lerp(1.05, 2.8, zk)}>
        <Room night />
        <g transform="translate(850 995)">
          <rect x={-46} y={-26} width={92} height={26} fill="#d6402a" /><rect x={-46} y={-26} width={92} height={8} fill="#f6c343" />
          <g transform="translate(-26 -24) rotate(-90) scale(0.33)"><Mouse x={0} y={0} s={1} mood="sleep" t={t} /></g>
          <path d="M-40 -26 Q0 -44 46 -26 L46 -14 L-40 -14 Z" fill="#7cc6ff" />
          {t > 2.6 ? [0, 1, 2].map((i) => { const k = (t * 0.7 + i / 3) % 1; return <text key={i} x={10 + k * 30} y={-60 - k * 60} fontSize={22 + 14 * k} fontWeight={900} fill="#fff" opacity={1 - k} fontFamily="Arial Black">z</text>; }) : null}
        </g>
        {t > 1.8 ? <Cheese x={760} y={1000} s={0.55 * back(k01(t, 1.8, 0.3))} /> : null}
        <Cat x={lerp(250, 640, walk)} y={1190} s={1.2} pose={walk < 1 ? "sneak" : "stand"} mood={walk < 1 ? "calm" : "love"} t={t} look={[1, 0.6]} blush={walk >= 1 ? 1 : 0} />
        {t > 3.1 ? <><Glow x={850} y={920} r={160} c="#ff3d6e" o={0.6} /><Heart x={850} y={915} s={0.6 * back(k01(t, 3.1, 0.4))} /></> : null}
      </Cam>
    );
  } },
  // 19 — whenever the mouse was really in danger
  { a: 53.0, b: 55.4, g: "warm", tr: "flash", draw: (t) => {
    const fall = k01(t, 1.15, 0.45);
    const caught = t > 1.6;
    const my = caught ? 0 : 930 + 260 * fall * fall;
    const jump = eio(k01(t, 0.95, 0.65));
    const catX = lerp(220, 650, jump);
    const catY = 1220 + arc(t, 0.95, 0.65, 200);
    return (
      <Cam cx={560} cy={920} z={1.05}>
        <Room />
        <rect x={-200} y={740} width={860} height={44} rx={8} fill="#8a4f24" stroke="#5a2f15" strokeWidth={4} />
        <rect x={-150} y={780} width={40} height={460} fill="#7a4520" /><rect x={560} y={780} width={40} height={460} fill="#7a4520" />
        <rect x={360} y={660} width={90} height={80} rx={10} fill="#e9f4ff" stroke={INK} strokeWidth={3} />
        <Cat x={catX} y={catY} s={1.2} pose={caught ? "hug" : "jump"} mood={caught ? "happy" : "shock"} t={t} look={[1, -0.5]} />
        {caught ? <Mouse x={catX + 10} y={catY - 120} s={1.0} pose="hug" mood="happy" t={t} /> : <Mouse x={660} y={my} s={1.05} pose="hold" mood="scared" t={t} tears={0.7} rot={fall * 20} />}
        {caught ? <RiseHearts x={650} y={900} t={t} n={5} spread={300} /> : null}
      </Cam>
    );
  } },
  // 20 — or left home
  { a: 55.4, b: 56.9, g: "color", tr: "dip", draw: (t) => (
    <Cam cx={560} cy={940} z={1.1}>
      <Street t={t} />
      <Mouse x={lerp(760, 470, t / 1.5)} y={1200} s={1.3} pose="run" mood="sad" t={t * 0.35} flip bindle tears={0.8} look={[1, 0]} />
      <Rain t={t} />
    </Cam>
  ) },
  // 21 — the first to cry and the one to save him was always the cat
  { a: 56.9, b: 61.5, g: "color", tr: "cut", draw: (t) => {
    if (t < 1.7) return (
      <Cam cx={420} cy={860} z={1.45}>
        <Street t={t} />
        <rect x={180} y={600} width={300} height={500} fill="#ffcf6a" /><rect x={160} y={580} width={340} height={30} fill="#5a3a1a" />
        <Cat x={330} y={1150} s={1.25} pose="cry" mood="cry" t={t} tears={1.6} />
        <Rain t={t} />
      </Cam>
    );
    const t2 = t - 1.7;
    const run = eio(k01(t2, 0, 0.9));
    const hug = t2 > 0.9;
    return (
      <Cam cx={560} cy={920} z={1.1}>
        <Street t={t} />
        {hug ? <Umbrella x={600} y={760} s={1.05} /> : null}
        <Cat x={hug ? 540 : lerp(-100, 520, run)} y={1210} s={1.25} pose={hug ? "hug" : "run"} mood={hug ? "happy" : "cry"} t={t} tears={hug ? 0.5 : 1} look={[1, 0.3]} />
        <Mouse x={660} y={1210} s={1.25} pose={hug ? "hug" : "stand"} mood={hug ? "happy" : "sad"} flip t={t} tears={0.5} bindle={!hug} />
        {hug ? <RiseHearts x={600} y={880} t={t2} n={6} spread={340} /> : null}
        <Rain t={t} o={hug ? 0.6 : 1} />
      </Cam>
    );
  } },
  // 22 — some people seem bad to us in life
  { a: 61.5, b: 64.2, g: "gold", tr: "flash", draw: (t) => (
    <Cam cx={540} cy={960} z={1.25 - t * 0.04}>
      <defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ff8a3d" /><stop offset="0.55" stopColor="#ffc06a" /><stop offset="1" stopColor="#ff6f91" /></linearGradient></defs>
      <rect x={-600} y={-400} width={2280} height={2800} fill="url(#sky)" />
      <circle cx={540} cy={1000} r={270} fill="#fff1b0" />
      <Glow x={540} y={1000} r={560} c="#ffe9a0" o={0.6} />
      {[[200, 500], [280, 470], [820, 420]].map(([x, y], i) => <path key={i} d={`M${x + t * 30} ${y} q20 -18 40 0 q20 -18 40 0`} stroke="#3a1a10" strokeWidth={5} fill="none" />)}
      <rect x={-600} y={1200} width={2280} height={1400} fill="#3a1a10" />
      <rect x={-600} y={-400} width={140} height={2800} fill="#3a1a10" /><rect x={1540} y={-400} width={140} height={2800} fill="#3a1a10" />
      <g style={{ filter: "brightness(0.15)" }}>
        <Cat x={460} y={1205} s={1.25} pose="sit" mood="calm" t={t} />
        <Mouse x={640} y={1205} s={1.2} pose="sit" mood="calm" t={t} />
      </g>
      <Heart x={550} y={880} s={0.7} o={0.4 + 0.3 * Math.sin(t * 3)} c="#ff6f91" />
    </Cam>
  ) },
  // 23 — because we only see their anger
  { a: 64.2, b: 66.7, g: "warm", tr: "whip", draw: (t) => {
    const hy = 1320 - 212 * 1.6;
    return (
      <Cam cx={600} cy={1000} z={1.1}>
        <rect x={-600} y={-400} width={2280} height={2800} fill="#f6d2a8" />
        <circle cx={600} cy={900} r={520} fill="#fbe2c4" />
        <rect x={-600} y={1320} width={2280} height={1200} fill="#e0a878" />
        <Cat x={540} y={1320} s={1.6} pose="mask" mood="calm" t={t} />
        <Glow x={540} y={1170} r={140} c="#ff3d6e" o={0.25 + 0.2 * Math.sin(t * 4)} />
        <g transform={`translate(${540 + Math.sin(t * 7) * 3} ${hy})`}>
          <ellipse cx={0} cy={0} rx={125} ry={110} fill="#e2453c" stroke={INK} strokeWidth={6} />
          <path d="M-90 -40 L-20 -10 M90 -40 L20 -10" stroke={INK} strokeWidth={12} strokeLinecap="round" />
          <ellipse cx={-48} cy={10} rx={22} ry={14} fill="#1d1b2b" /><ellipse cx={48} cy={10} rx={22} ry={14} fill="#1d1b2b" />
          <path d="M-55 60 L-35 40 L-15 60 L5 40 L25 60 L45 40 L60 60" stroke="#fff" strokeWidth={7} fill="none" />
          {[-1, 1].map((sd) => <path key={sd} d={`M${sd * 95} -60 l${sd * 30} -60 l${-sd * 50} 30 z`} fill="#e2453c" stroke={INK} strokeWidth={5} />)}
        </g>
        <Mouse x={860} y={1320} s={1.25} mood="worried" t={t} look={[-1, -1]} />
      </Cam>
    );
  } },
  // 24 — not their hidden love
  { a: 66.7, b: 69.8, g: "gold", tr: "cut", draw: (t) => {
    const hy = 1320 - 212 * 1.6;
    const lower = eio(k01(t, 0, 0.6));
    const mRun = eio(k01(t, 0.7, 0.7));
    const pulse = 1 + 0.08 * Math.sin(t * 6);
    return (
      <Cam cx={600} cy={1000} z={1.1 + t * 0.02}>
        <rect x={-600} y={-400} width={2280} height={2800} fill="#f6d2a8" />
        <circle cx={600} cy={900} r={520} fill="#fbe2c4" />
        <rect x={-600} y={1320} width={2280} height={1200} fill="#e0a878" />
        <Glow x={540} y={1150} r={380 * eOut(k01(t, 0.3, 0.8))} c="#ff3d6e" o={0.55} />
        <Cat x={540} y={1320} s={1.6} pose={lower < 1 ? "mask" : "hug"} mood="happy" t={t} blush={1} look={[0.6, 0.6]} />
        <Heart x={540} y={1320 - 100 * 1.6} s={0.9 * back(k01(t, 0.4, 0.5)) * pulse} />
        <g transform={`translate(${540 + lower * 420} ${hy + lower * 500}) rotate(${lower * 70})`} opacity={1 - lower}>
          <ellipse cx={0} cy={0} rx={125} ry={110} fill="#e2453c" stroke={INK} strokeWidth={6} />
          <path d="M-90 -40 L-20 -10 M90 -40 L20 -10" stroke={INK} strokeWidth={12} strokeLinecap="round" />
        </g>
        <Mouse x={lerp(880, 680, mRun)} y={1320} s={1.25} pose={mRun < 1 ? "run" : "hug"} mood="happy" flip t={t} />
        {t > 1.4 ? <RiseHearts x={600} y={800} t={t} n={7} spread={500} /> : null}
      </Cam>
    );
  } },
];

// ------------------------------------------------------------------ subtitles (narration only, static Devanagari)
const SUBS: [number, number, string][] = [
  [0.0, 3.6, "बचपन में जिस टॉम को हमने हमेशा विलेन समझा,"],
  [3.9, 8.2, "असलियत में वो दुनिया का सबसे सच्चा दोस्त था।"],
  [8.4, 12.2, "हमने हमेशा देखा कि टॉम रोज़ जेरी के पीछे भागता था,"],
  [12.2, 13.5, "उसके लिए जाल बिछाता,"],
  [13.5, 16.6, "और हर बार खुद मार खाकर हार जाता था।"],
  [16.9, 19.1, "हमें लगा टॉम बेवकूफ़ है,"],
  [19.1, 22.1, "या शायद वो जेरी से नफ़रत करता है,"],
  [22.1, 23.7, "पर सच कुछ और था।"],
  [23.7, 26.3, "टॉम के मालिक ने उसे धमकी दी थी —"],
  [26.3, 28.7, "\"अगर तुमने इस चूहे को नहीं पकड़ा,"],
  [28.7, 32.2, "तो मैं तुम्हें घर से निकाल दूँगा, दूसरा बिल्ला ले आऊँगा।\""],
  [32.3, 33.9, "टॉम जानता था,"],
  [33.9, 36.7, "अगर कोई नया बिल्ला आया, तो वो खेल नहीं खेलेगा,"],
  [36.7, 38.6, "वो सच में जेरी को मार देगा।"],
  [38.6, 41.9, "इसलिए टॉम ने रोज़ जेरी के पीछे भागने का नाटक किया,"],
  [41.9, 46.0, "जान-बूझकर ऐसे जाल बनाए जिनसे जेरी आसानी से बच जाए,"],
  [46.0, 48.6, "रोज़ खुद चोट खाई, मालिक की डाँट सुनी,"],
  [48.6, 52.9, "सिर्फ़ इसलिए ताकि उसका बेस्ट फ्रेंड ज़िंदा रह सके।"],
  [53.0, 55.4, "याद है, जब भी जेरी सच में ख़तरे में होता था,"],
  [55.4, 56.9, "या घर छोड़कर जाता था,"],
  [56.9, 61.5, "सबसे पहले रोने वाला और उसे बचाने वाला हमेशा टॉम ही था।"],
  [61.5, 64.2, "ज़िंदगी में भी कुछ लोग हमें बुरे लगते हैं,"],
  [64.2, 66.7, "क्योंकि हम सिर्फ़ उनका ग़ुस्सा देखते हैं,"],
  [66.7, 69.6, "उनका छुपा हुआ प्यार नहीं।"],
];

// ------------------------------------------------------------------ sound effects (time, file, volume)
const SFX: [number, string, number][] = [
  [0.05, "whoosh-soft", 0.35], [0.6, "run", 0.25], [2.48, "boom-hit", 0.5], [2.5, "glitch", 0.3],
  [4.0, "sparkle", 0.45], [4.45, "pop", 0.4], [6.2, "heartbeat", 0.3],
  [8.4, "whip-pan", 0.45], [8.5, "run", 0.3], [10.2, "whoosh-fast", 0.35], [10.4, "run", 0.3],
  [12.2, "whip-pan", 0.4], [12.95, "trap-snap", 0.35],
  [13.8, "slide-up", 0.35], [14.2, "bong", 0.7], [14.25, "punch-hit", 0.35], [15.1, "slide-down", 0.35], [15.42, "thud", 0.5],
  [16.3, "whip-pan", 0.35], [16.6, "boing", 0.35], [17.3, "pop", 0.3], [17.55, "pop", 0.3],
  [19.1, "whip-pan", 0.35], [20.3, "pop", 0.35], [20.8, "heart-break", 0.45],
  [22.1, "rewind", 0.55], [22.1, "glitch", 0.35],
  [23.8, "ding", 0.25], [23.9, "step", 0.5], [24.25, "step", 0.5], [24.6, "step", 0.5], [24.75, "boom-hit", 0.45], [24.78, "boing", 0.35],
  [26.3, "whip-pan", 0.35], [26.6, "pop", 0.4], [27.05, "punch-hit", 0.3],
  [28.7, "whip-pan", 0.35], [28.85, "punch-hit", 0.5], [28.95, "whoosh-fast", 0.45], [30.5, "riser", 0.35], [31.6, "boom-hit", 0.5],
  [32.4, "heartbeat", 0.35], [34.0, "downlifter", 0.35], [34.3, "heartbeat", 0.45], [35.4, "heartbeat", 0.45],
  [36.7, "riser", 0.35], [37.6, "boom-hit", 0.6], [37.62, "glitch", 0.35], [37.95, "boing", 0.4],
  [38.6, "whoosh-soft", 0.4], [39.0, "run", 0.25], [40.7, "sparkle", 0.5], [40.75, "ding", 0.35],
  [41.9, "whip-pan", 0.35], [42.0, "run", 0.25], [42.95, "pop", 0.35], [43.25, "run", 0.25], [44.8, "thud", 0.6], [44.82, "wood", 0.4], [45.3, "sparkle", 0.4],
  [46.0, "whip-pan", 0.35], [46.6, "wood", 0.6], [46.62, "punch-hit", 0.4], [47.42, "wood", 0.6], [47.44, "punch-hit", 0.4],
  [48.6, "whoosh-soft", 0.3], [48.8, "step", 0.15], [49.4, "step", 0.15], [50.0, "step", 0.15], [50.45, "pop", 0.25], [51.7, "sparkle", 0.4], [51.8, "heartbeat", 0.3],
  [53.0, "whoosh-soft", 0.35], [54.15, "slide-down", 0.4], [53.95, "whoosh-fast", 0.4], [54.62, "pop", 0.45], [54.65, "ding", 0.35],
  [55.4, "rain-loop", 0.3], [57.6, "heart-break", 0.25], [58.6, "whoosh-fast", 0.4], [58.7, "run", 0.3], [59.6, "sparkle", 0.45], [59.7, "heartbeat", 0.3],
  [61.5, "whoosh-soft", 0.35], [62.0, "sparkle", 0.3],
  [64.2, "whip-pan", 0.3], [66.7, "swoosh-reverse", 0.35], [67.1, "sparkle", 0.45], [67.2, "heartbeat", 0.35], [68.0, "pop", 0.3],
];

// ------------------------------------------------------------------ grades
const gradeFilter = (g: Grade, t: number) => {
  switch (g) {
    case "sepia": return `sepia(0.85) contrast(1.05) brightness(${0.97 + 0.03 * Math.sin(t * 37)})`;
    case "rewind": { const k = k01(t, 0.6, 1.0); return `sepia(${0.85 * (1 - k)}) contrast(1.1) saturate(${1 + 0.4 * k}) hue-rotate(${Math.sin(t * 30) * 8}deg)`; }
    case "warm": return "sepia(0.22) saturate(1.25) brightness(1.03)";
    case "gold": return "sepia(0.3) saturate(1.35) brightness(1.04)";
    case "dream": return "saturate(0.55) hue-rotate(-12deg) brightness(0.95) contrast(1.05)";
    case "red": return "saturate(1.15) contrast(1.1)";
    default: return "saturate(1.08)";
  }
};
const GradeOverlay: React.FC<{ g: Grade; t: number; f: number }> = ({ g, t, f }) => {
  if (g === "sepia" || g === "rewind") {
    const o = g === "rewind" ? 1 - k01(t, 0.6, 1.0) : 1;
    return (
      <AbsoluteFill style={{ opacity: o }}>
        <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(0,0,0,0) 45%, rgba(40,20,5,0.6) 100%)" }} />
        <svg width={1080} height={1920} style={{ position: "absolute" }}>
          {[0, 1, 2].map((i) => { const r = Math.sin(f * 12.9898 + i * 78.233) * 43758.5453; const x = (r - Math.floor(r)) * 1080; return (f + i) % 3 === 0 ? <line key={i} x1={x} y1={0} x2={x + 6} y2={1920} stroke="#fff" strokeWidth={2} opacity={0.25} /> : null; })}
          {Array.from({ length: 10 }, (_, i) => { const r = Math.sin(f * 4.1 + i * 9.7) * 9999; const k = r - Math.floor(r); return <circle key={i} cx={k * 1080} cy={((k * 7) % 1) * 1920} r={1 + k * 3} fill="#1a0f05" opacity={0.4} />; })}
        </svg>
      </AbsoluteFill>
    );
  }
  if (g === "gold") return <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(255,170,60,0.12), rgba(255,110,140,0.12))", mixBlendMode: "overlay" }} />;
  if (g === "dream") return <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(0,0,0,0) 40%, rgba(60,40,110,0.7) 100%)" }} />;
  if (g === "red") return <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(120,0,0,0.12) 30%, rgba(60,0,0,0.75) 100%)" }} />;
  return <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(0,0,0,0) 60%, rgba(0,0,0,0.28) 100%)" }} />;
};

// ------------------------------------------------------------------ main
export const Cartoon: React.FC = () => {
  const f = useCurrentFrame();
  const T = f / FPS;
  const i = Math.max(0, SHOTS.findIndex((s) => T >= s.a && T < s.b));
  const shot = SHOTS[i] ?? SHOTS[SHOTS.length - 1];
  const t = T - shot.a;
  const trK = clamp(t / (shot.tr === "dip" ? 0.3 : 0.18));
  const whipX = shot.tr === "whip" ? (1 - eOut(trK)) * 700 * (i % 2 ? -1 : 1) : 0;
  const blur = shot.tr === "whip" && trK < 1 ? ` blur(${(1 - trK) * 14}px)` : "";
  const glitchX = shot.tr === "glitch" && t < 0.2 ? Math.sin(f * 7) * 40 : 0;
  const sub = SUBS.find(([a, b]) => T >= a && T < b);
  const subK = sub ? clamp((T - sub[0]) / 0.18) : 0;
  const endFade = k01(T, 69.1, 0.7);
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <AbsoluteFill style={{ filter: gradeFilter(shot.g, t) + blur, transform: `translateX(${whipX + glitchX}px)` }}>
        <svg width={1080} height={1920} viewBox="0 0 1080 1920">
          <GlowDefs />
          {shot.draw(t, T)}
        </svg>
      </AbsoluteFill>
      <GradeOverlay g={shot.g} t={t} f={f} />
      {shot.tr === "flash" && trK < 1 ? <AbsoluteFill style={{ background: "#fff", opacity: 1 - trK }} /> : null}
      {shot.tr === "dip" && trK < 1 ? <AbsoluteFill style={{ background: "#000", opacity: 1 - trK }} /> : null}
      {shot.tr === "glitch" && t < 0.25 ? <AbsoluteFill style={{ background: "linear-gradient(90deg, rgba(255,0,80,0.25), rgba(0,200,255,0.25))", mixBlendMode: "screen" }} /> : null}
      {/* subtitles */}
      {sub ? (
        <div style={{ position: "absolute", left: 60, right: 60, top: 1330, textAlign: "center", fontFamily: "'Noto Sans Devanagari', sans-serif", fontSize: 54, fontWeight: 700, lineHeight: 1.35, color: "#faf6ee", WebkitTextStroke: "3px #0c0e18", paintOrder: "stroke fill", textShadow: "0 4px 14px rgba(0,0,0,0.55)", opacity: subK, transform: `translateY(${(1 - subK) * 14}px)` }}>
          {sub[2]}
        </div>
      ) : null}
      <div style={{ position: "absolute", top: 96, width: "100%", textAlign: "center", fontFamily: "Poppins, Arial, sans-serif", fontSize: 30, fontWeight: 600, color: "rgba(255,255,255,0.8)", textShadow: "0 2px 8px rgba(0,0,0,0.6)", letterSpacing: 1 }}>@anshul_rathaur47</div>
      <AbsoluteFill style={{ background: "#000", opacity: endFade }} />
      <Audio src={staticFile("vo.mp3")} />
      {SFX.map(([at, name, vol], k) => (
        <Sequence key={k} from={Math.round(at * FPS)} durationInFrames={name === "rain-loop" ? Math.round(6.1 * FPS) : Math.round(3 * FPS)}>
          <Audio src={staticFile(`sfx/${name}.wav`)} volume={vol} loop={name === "rain-loop"} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
