import React from "react";
import { AbsoluteFill } from "remotion";
import { C, Chip, DISPLAY, Glass, HEAVY, Icon, MONO, Phone, ReelScreen, Stamp, back, clamp, eOut, eio, k01, pop, rise, typed } from "./ui";

// "100 Days of AI Video Editing" - Day 2: manual (5 hours) vs AI (15 minutes). Our own visuals, timed to the VO (Whisper word times).
// Scenes get lt = seconds since their own start; everything below works in absolute VO time (abs).
type SceneProps = { lt: number; d: number; handle: string };
type Sfx = "click" | "pop" | "ding" | "typing" | "whoosh" | "boom" | "sparkle" | "shutter" | "punch" | "glitch" | "riser" | "tick" | "tock" | "stamp" | "success" | "notif" | "buzz";
type Cue = { at: number; sfx: Sfx; vol?: number; dur?: number };

export const START = { day: 0, vs: 2.0, gap: 5.8, man1: 8.75, man2: 17.15, ai1: 24.6, ai2: 33.58, rule: 42.7, cta: 51.7 };
const cues = (s: number, l: [number, Sfx, number?, number?][]): Cue[] => l.map(([a, sfx, vol, dur]) => ({ at: Math.max(0, a - s), sfx, vol, dur }));

// ------------------------------------------------------------------ helpers
const center = (w: number) => 540 - w / 2;
const shake = (t: number, at: number, amp = 14, d = 0.35) => { const x = (t - at) / d; if (x < 0 || x > 1) return ""; const a = amp * (1 - x); return `translate(${Math.sin(x * 48) * a}px, ${Math.cos(x * 37) * a * 0.6}px)`; };
const slam = (t: number, at: number, d = 0.22, from = 2.2) => { const k = k01(t, at, d); return { k, s: from - (from - 1) * eOut(k) }; };
const gradText = (a: string, b: string, c?: string): React.CSSProperties => ({ background: `linear-gradient(175deg, ${a}, ${b}${c ? `, ${c}` : ""})`, WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" });
const Tint: React.FC<{ c: string; a?: number }> = ({ c, a = 1 }) => <AbsoluteFill style={{ background: `radial-gradient(ellipse 90% 70% at 50% 35%, ${c}40 0%, ${c}14 50%, transparent 80%)`, opacity: a }} />;
const Burst: React.FC<{ t: number; at: number; cx: number; cy: number; n?: number; r?: number }> = ({ t, at, cx, cy, n = 26, r = 460 }) => (
  <>
    {Array.from({ length: n }, (_, i) => {
      const k = k01(t, at + (i % 5) * 0.03, 1.2);
      if (k <= 0 || k >= 1) return null;
      const a = (i / n) * Math.PI * 2 + 0.3, rr = (0.55 + 0.45 * ((i * 7) % 5) / 4) * r * eOut(k);
      return <div key={i} style={{ position: "absolute", left: cx + Math.cos(a) * rr, top: cy + Math.sin(a) * rr * 0.75 + k * k * 260, width: 18, height: 18, borderRadius: i % 2 ? 9 : 3, background: [C.yellow, C.pink, C.violet, C.green][i % 4], opacity: 1 - k, transform: `rotate(${k * 400 + i * 30}deg)` }} />;
    })}
  </>
);
const Tap: React.FC<{ t: number; at: number; x: number; y: number }> = ({ t, at, x, y }) => {
  const k = k01(t, at, 0.45);
  if (t < at - 0.25 || k >= 1) return null;
  const pre = clamp((t - (at - 0.25)) / 0.25);
  return (
    <>
      <div style={{ position: "absolute", left: x - 22, top: y - 22, width: 44, height: 44, borderRadius: 22, background: "rgba(255,255,255,0.85)", opacity: t < at ? pre : 1 - k, transform: `scale(${t < at ? 1.3 - 0.3 * pre : 1 - 0.3 * k})` }} />
      {t >= at ? <div style={{ position: "absolute", left: x - 70, top: y - 70, width: 140, height: 140, borderRadius: 70, border: "4px solid #fff", opacity: 1 - k, transform: `scale(${0.3 + 0.9 * eOut(k)})` }} /> : null}
    </>
  );
};
// a mouse cursor
const Cursor: React.FC<{ x: number; y: number; down?: boolean }> = ({ x, y, down }) => (
  <svg width={46} height={56} viewBox="0 0 23 28" style={{ position: "absolute", left: x, top: y, transform: `scale(${down ? 0.88 : 1})`, filter: "drop-shadow(0 4px 6px rgba(0,0,0,0.5))" }}>
    <path d="M2 2l0 21 5.5-5 3.6 8.2 3.4-1.5-3.6-8.1 7.6-.4z" fill="#fff" stroke="#14101f" strokeWidth={1.6} strokeLinejoin="round" />
  </svg>
);
// a card that slides in at `a` and out at `b`
const Slide: React.FC<{ t: number; a: number; b: number; children: React.ReactNode }> = ({ t, a, b, children }) => {
  if (t < a - 0.05 || t > b) return null;
  const i = eOut(k01(t, a - 0.05, 0.32)), o = eio(k01(t, b - 0.2, 0.2));
  return <div style={{ position: "absolute", inset: 0, transform: `translateX(${(1 - i) * 700 - o * 700}px) rotate(${(1 - i) * 4 - o * 4}deg)`, opacity: clamp(i * 2) * (1 - o) }}>{children}</div>;
};
const TaskLabel: React.FC<{ time: string; text: string; color: string }> = ({ time, text, color }) => (
  <div style={{ position: "absolute", left: 40, right: 40, top: 34, display: "flex", alignItems: "center", gap: 18 }}>
    <div style={{ padding: "8px 20px", borderRadius: 14, background: color, color: color === C.green ? C.dark : "#fff", fontFamily: DISPLAY, fontSize: 48, whiteSpace: "nowrap" }}>{time}</div>
    <div style={{ fontFamily: HEAVY, fontWeight: 800, fontSize: 36, color: "#fff", lineHeight: 1.1 }}>{text}</div>
  </div>
);

// ------------------------------------------------------------------ waveform with silent gaps
const NB = 44;
const H = Array.from({ length: NB }, (_, i) => 30 + Math.abs(Math.sin(i * 1.7) * 90 + Math.sin(i * 0.53) * 60));
const GAPS: number[][] = [[6, 7, 8], [16, 17, 18], [27, 28, 29, 30], [37, 38]];
const Wave: React.FC<{ t: number; cuts: number[]; warn?: number[]; scan?: [number, number]; color: string; w?: number }> = ({ t, cuts, warn, scan, color, w = 820 }) => {
  const bw = w / NB;
  return (
    <div style={{ position: "relative", width: w, height: 260, display: "flex", alignItems: "center" }}>
      {H.map((h, i) => {
        const g = GAPS.findIndex((G) => G.includes(i));
        const gone = g >= 0 ? eio(k01(t, cuts[g], 0.3)) : 0, hot = g >= 0 && t > (warn ? warn[g] : cuts[g] - 0.35);
        return <div key={i} style={{ width: bw * (1 - gone), flexShrink: 0, display: "flex", justifyContent: "center", opacity: 1 - gone }}>
          <div style={{ width: Math.max(0, bw * 0.62 * (1 - gone)), height: g >= 0 ? 12 : h, borderRadius: 6, background: g >= 0 ? (hot ? C.red : "rgba(255,255,255,0.3)") : color, boxShadow: g >= 0 && hot ? `0 0 16px ${C.red}` : "none" }} />
        </div>;
      })}
      {scan && t > scan[0] && t < scan[1] + 0.2 ? <div style={{ position: "absolute", left: w * clamp((t - scan[0]) / (scan[1] - scan[0])) - 3, top: -20, width: 6, height: 300, background: C.green, boxShadow: `0 0 30px ${C.green}`, borderRadius: 3 }} /> : null}
    </div>
  );
};

// ======================================================================== 1. DAY 02
export const D2Day: React.FC<SceneProps> = ({ lt }) => {
  const abs = lt + START.day, flip = eio(k01(abs, 0.32, 0.4));
  const Page: React.FC<{ n: string; style?: React.CSSProperties }> = ({ n, style }) => (
    <div style={{ position: "absolute", inset: 0, borderRadius: 40, background: "#fff", overflow: "hidden", boxShadow: "0 40px 80px rgba(0,0,0,0.5)", backfaceVisibility: "hidden", ...style }}>
      <div style={{ height: 120, background: `linear-gradient(90deg, ${C.violet}, ${C.pink})`, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: DISPLAY, fontSize: 86, letterSpacing: 10, color: "#fff" }}>DAY</div>
      <div style={{ fontFamily: DISPLAY, fontSize: 330, lineHeight: "400px", textAlign: "center", color: C.dark }}>{n}</div>
    </div>
  );
  return (
    <AbsoluteFill style={{ perspective: 1600 }}>
      <div style={{ position: "absolute", left: center(560), top: 230, width: 560, height: 540, transform: `rotate(${-4 + 4 * eOut(k01(abs, 0, 0.6))}deg) scale(${0.7 + 0.3 * back(k01(abs, 0, 0.4))})`, transformStyle: "preserve-3d" }}>
        <Page n="02" />
        <div style={{ position: "absolute", inset: 0, transformOrigin: "50% 0%", transform: `rotateX(${flip * 110}deg)`, opacity: 1 - clamp((flip - 0.85) * 7), transformStyle: "preserve-3d" }}><Page n="01" /></div>
        {[160, 400].map((x) => <div key={x} style={{ position: "absolute", left: x - 12, top: -26, width: 24, height: 60, borderRadius: 12, background: "#d4d4dc", boxShadow: "0 4px 0 #8a8a99" }} />)}
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, top: 820, textAlign: "center", fontFamily: DISPLAY, fontSize: 120, ...gradText(C.yellow, C.orange, C.pink), ...pop(abs, 0.62, 0.35) }}>/ 100</div>
      <div style={{ position: "absolute", left: 0, right: 0, top: 990, display: "flex", justifyContent: "center", ...rise(abs, 0.95, 0.35) }}><Chip icon="spark" color={C.pink}>AI VIDEO EDITING</Chip></div>
      <div style={{ position: "absolute", left: 140, top: 1130, width: 800, display: "grid", gridTemplateColumns: "repeat(25, 1fr)", gap: 8, ...rise(abs, 0.4, 0.4) }}>
        {Array.from({ length: 100 }, (_, i) => <div key={i} style={{ height: 18, borderRadius: 9, background: i < 2 && abs > 0.5 + i * 0.2 ? C.yellow : "rgba(255,255,255,0.14)", boxShadow: i < 2 && abs > 0.5 + i * 0.2 ? `0 0 14px ${C.yellow}` : "none" }} />)}
      </div>
    </AbsoluteFill>
  );
};
export const d2DaySfx: Cue[] = cues(START.day, [[0.05, "pop", 0.35], [0.32, "whoosh", 0.3], [0.62, "boom", 0.35], [0.95, "sparkle", 0.22]]);

// ======================================================================== 2. 5 GHANTE vs 15 MIN
const Clock: React.FC<{ t: number; size: number; color: string; speed: number }> = ({ t, size, color, speed }) => (
  <svg width={size} height={size} viewBox="0 0 100 100">
    <circle cx={50} cy={50} r={44} fill="rgba(255,255,255,0.06)" stroke={color} strokeWidth={6} />
    {Array.from({ length: 12 }, (_, i) => <line key={i} x1={50} y1={10} x2={50} y2={16} stroke={color} strokeWidth={3} transform={`rotate(${i * 30} 50 50)`} />)}
    <line x1={50} y1={50} x2={50} y2={22} stroke="#fff" strokeWidth={5} strokeLinecap="round" transform={`rotate(${t * speed} 50 50)`} />
    <line x1={50} y1={50} x2={50} y2={32} stroke="#fff" strokeWidth={6} strokeLinecap="round" transform={`rotate(${t * speed / 12} 50 50)`} />
    <circle cx={50} cy={50} r={5} fill={color} />
  </svg>
);
const Bolt: React.FC<{ size: number }> = ({ size }) => (
  <svg width={size} height={size} viewBox="0 0 24 24"><path d="M13.5 2L4 13.5h6.5L9 22l11-12.5h-6.8z" fill={C.yellow} stroke="#a86f00" strokeWidth={1} strokeLinejoin="round" /></svg>
);
export const D2Vs: React.FC<SceneProps> = ({ lt }) => {
  const abs = lt + START.vs, L = k01(abs, 2.38, 0.35), R = k01(abs, 4.2, 0.35), vs = slam(abs, 3.86, 0.2, 2.6);
  const col = (k: number, side: number, color: string, title: string, big: string, sub: string, icon: React.ReactNode) => (
    <div style={{ position: "absolute", top: 240, left: side < 0 ? 40 : 560, width: 480, height: 900, borderRadius: 44, background: `linear-gradient(180deg, ${color}38, ${color}10)`, border: `3px solid ${color}aa`,
      transform: `translateY(${(1 - eOut(k)) * 300}px) rotate(${side * 2 * (1 - eOut(k))}deg)`, opacity: clamp(k * 3), display: "flex", flexDirection: "column", alignItems: "center", paddingTop: 50, boxSizing: "border-box", boxShadow: `0 0 60px ${color}33` }}>
      <div style={{ fontFamily: DISPLAY, fontSize: 70, letterSpacing: 4, color }}>{title}</div>
      <div style={{ marginTop: 40 }}>{icon}</div>
      <div style={{ fontFamily: DISPLAY, fontSize: 150, color: "#fff", marginTop: 40, lineHeight: 1 }}>{big}</div>
      <div style={{ fontFamily: HEAVY, fontWeight: 700, fontSize: 34, color: C.sub, marginTop: 14 }}>{sub}</div>
    </div>
  );
  return (
    <AbsoluteFill style={{ transform: shake(abs, 3.87, 16, 0.35) }}>
      {col(L, -1, C.red, "MANUAL", "5 HRS", "1 reel ke liye", <Clock t={abs} size={300} color={C.red} speed={900} />)}
      {col(R, 1, C.green, "AI", "15 MIN", "same reel", <div style={{ position: "relative" }}><Clock t={abs} size={300} color={C.green} speed={60} /><div style={{ position: "absolute", right: -40, top: -30, transform: `scale(${back(R, 2)})` }}><Bolt size={150} /></div></div>)}
      {vs.k > 0 ? <div style={{ position: "absolute", left: 540 - 105, top: 620, width: 210, height: 210, borderRadius: 105, background: C.yellow, border: "8px solid #fff", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: DISPLAY, fontSize: 110, color: C.dark,
        transform: `scale(${vs.s}) rotate(${-8 + 8 * vs.k}deg)`, opacity: clamp(vs.k * 4), boxShadow: `0 0 60px ${C.yellow}99` }}>VS</div> : null}
    </AbsoluteFill>
  );
};
export const d2VsSfx: Cue[] = cues(START.vs, [[2.38, "whoosh", 0.3], [2.42, "pop", 0.32], ...[2.6, 3.0, 3.4].map((a, i) => [a, i % 2 ? "tock" : "tick", 0.4] as [number, Sfx, number]), [3.86, "boom", 0.4], [3.87, "punch", 0.3], [4.2, "whoosh", 0.3], [4.25, "sparkle", 0.3]]);

// ======================================================================== 3. why such a gap?
export const D2Gap: React.FC<SceneProps> = ({ lt }) => {
  const abs = lt + START.gap, red = eOut(k01(abs, 6.0, 0.8)), grn = back(k01(abs, 6.85, 0.3), 2), q = slam(abs, 7.7, 0.25, 0.2);
  const bar = (y: number, w: number, color: string, label: string, val: string, k: number) => (
    <div style={{ position: "absolute", left: 80, top: y, opacity: clamp(k * 4) }}>
      <div style={{ fontFamily: HEAVY, fontWeight: 800, fontSize: 36, color: "#fff", marginBottom: 12 }}>{label}</div>
      <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
        <div style={{ width: w * k, height: 90, borderRadius: 20, background: `linear-gradient(90deg, ${color}aa, ${color})`, boxShadow: `0 0 40px ${color}66` }} />
        <div style={{ fontFamily: DISPLAY, fontSize: 70, color }}>{val}</div>
      </div>
    </div>
  );
  return (
    <AbsoluteFill>
      <div style={{ position: "absolute", left: 0, right: 0, top: 170, textAlign: "center", fontFamily: DISPLAY, fontSize: 120, color: "#fff", ...pop(abs, 5.95, 0.35) }}>ITNA BADA <span style={{ color: C.yellow }}>FARQ?</span></div>
      {bar(400, 700, C.red, "Manual", "300 min", red)}
      {bar(620, 35, C.green, "AI", "15 min", grn)}
      {abs > 7.02 ? <div style={{ position: "absolute", left: 540, top: 840, ...pop(abs, 7.02, 0.3) }}><Stamp color={C.yellow} rot={-6} size={110}>20x FAST</Stamp></div> : null}
      {q.k > 0 ? <div style={{ position: "absolute", left: 120, top: 760, fontFamily: DISPLAY, fontSize: 420, lineHeight: 1, color: C.pink, transform: `scale(${q.s}) rotate(${Math.sin(abs * 5) * 6}deg)`, opacity: clamp(q.k * 4), textShadow: `0 0 60px ${C.pink}99` }}>?</div> : null}
    </AbsoluteFill>
  );
};
export const d2GapSfx: Cue[] = cues(START.gap, [[5.95, "pop", 0.3], [6.0, "riser", 0.15], [6.85, "pop", 0.35], [7.02, "stamp", 0.4], [7.7, "boom", 0.3]]);

// ======================================================================== 4-5. MANUAL board: the clock runs to 5 hours
const MT = [12.36, 15.22, 17.54, 20.72]; // when each task's hours land (VO: "1 ghanta", "1 ghanta", "2 ghante", "1 ghanta")
const MH = [1, 1, 2, 1];
const hoursAt = (abs: number) => MH.reduce((s, h, i) => s + h * eOut(k01(abs, MT[i], 0.9)), 0);
const Board: React.FC<{ abs: number; color: string; chip: string; icon: string; value: string; unit: string; segs: number[]; fill: number[]; children: React.ReactNode; enter: number }> = ({ abs, color, chip, icon, value, unit, segs, fill, children, enter }) => (
  <AbsoluteFill>
    <Tint c={color} a={0.8} />
    <div style={{ position: "absolute", left: 0, right: 0, top: 120, display: "flex", justifyContent: "center", ...rise(abs, enter, 0.3) }}><Chip icon={icon} color={color}>{chip}</Chip></div>
    <div style={{ position: "absolute", left: 0, right: 0, top: 210, display: "flex", justifyContent: "center", alignItems: "baseline", gap: 18, ...rise(abs, enter + 0.05, 0.3) }}>
      <div style={{ fontFamily: MONO, fontWeight: 800, fontSize: 140, color, textShadow: `0 0 40px ${color}88`, lineHeight: 1 }}>{value}</div>
      <div style={{ fontFamily: DISPLAY, fontSize: 64, color: "#fff" }}>{unit}</div>
    </div>
    <div style={{ position: "absolute", left: 90, right: 90, top: 380, height: 40, display: "flex", gap: 10, ...rise(abs, enter + 0.1, 0.3) }}>
      {segs.map((s, i) => <div key={i} style={{ flex: s, borderRadius: 12, background: "rgba(255,255,255,0.1)", overflow: "hidden" }}><div style={{ width: `${fill[i] * 100}%`, height: "100%", background: color, boxShadow: `0 0 20px ${color}` }} /></div>)}
    </div>
    <Glass style={{ position: "absolute", left: 70, top: 460, width: 940, height: 770, overflow: "hidden", ...rise(abs, enter + 0.12, 0.4, 60) }}>{children}</Glass>
  </AbsoluteFill>
);
const ManualBoard: React.FC<{ abs: number; enter: number }> = ({ abs, enter }) => {
  const h = hoursAt(abs), hh = Math.floor(h + 1e-6), mm = Math.round((h - hh) * 60) % 60;
  const fill = [k01(abs, MT[0], 0.9), k01(abs, MT[1], 0.9), clamp(k01(abs, MT[2], 0.9) * 2), clamp(k01(abs, MT[2], 0.9) * 2 - 1), k01(abs, MT[3], 0.9)];
  // cursor path for the manual cuts
  const cutT = [12.7, 13.3, 13.9, 14.45];
  const gx = [150, 360, 600, 790];
  let cx = 80, cy = 620;
  cutT.forEach((ct, i) => { const k = eio(k01(abs, ct - 0.4, 0.35)); cx = cx + (gx[i] - cx) * k; cy = cy + (520 - cy) * k; });
  const cap = "aaj hum seekhenge ki AI se video kaise...";
  const keys = "QWERTYUIOP".split("");
  return (
    <Board abs={abs} enter={enter} color={C.red} chip="MANUAL EDITING" icon="clock" value={`${hh}:${String(mm).padStart(2, "0")}`} unit="HRS" segs={[1, 1, 1, 1, 1]} fill={fill}>
      {/* intro: a manual timeline */}
      <Slide t={abs} a={9.2} b={12.0}>
        <div style={{ position: "absolute", left: 0, right: 0, top: 60, display: "flex", justifyContent: "center", ...pop(abs, 9.3, 0.3) }}><Icon name="eye" size={150} color={C.yellow} sw={1.8} /></div>
        <div style={{ position: "absolute", left: 50, right: 50, top: 300, ...rise(abs, 9.95, 0.35) }}>
          {[0, 1, 2].map((r) => (
            <div key={r} style={{ position: "relative", height: 90, marginBottom: 22, borderRadius: 14, background: "rgba(255,255,255,0.06)" }}>
              {[0, 1, 2, 3].map((c) => {
                const drag = r === 1 && c === 2 ? 120 * eio(k01(abs, 10.6, 0.8)) : 0;
                return <div key={c} style={{ position: "absolute", left: 20 + c * 205 + drag, top: 10, width: 180 - (r * 30 + c * 17) % 60, height: 70, borderRadius: 12, background: [C.violet, C.pink, C.orange][r], opacity: 0.85 }} />;
              })}
            </div>
          ))}
          <Cursor x={480 + 120 * eio(k01(abs, 10.6, 0.8))} y={140} down={abs > 10.5 && abs < 11.5} />
          <div style={{ textAlign: "center", fontFamily: HEAVY, fontWeight: 700, fontSize: 32, color: C.sub, marginTop: 20 }}>har clip haath se...</div>
        </div>
      </Slide>
      {/* 1 hr: silence + bad takes */}
      <Slide t={abs} a={12.1} b={14.95}>
        <TaskLabel time="1 HR" text="Silence + galat takes kaatna" color={C.red} />
        <div style={{ position: "absolute", left: 60, top: 260 }}><Wave t={abs} cuts={cutT} color={C.pink} /></div>
        <Cursor x={cx} y={cy} down={cutT.some((c) => abs > c - 0.05 && abs < c + 0.15)} />
        <div style={{ position: "absolute", left: cx + 40, top: cy - 70 }}><Icon name="scissors" size={64} color={C.yellow} sw={2.2} /></div>
      </Slide>
      {/* 1 hr: typing captions */}
      <Slide t={abs} a={14.95} b={17.15}>
        <TaskLabel time="1 HR" text="Ek-ek caption type karna" color={C.red} />
        <div style={{ position: "absolute", left: 90, right: 90, top: 170, height: 300, borderRadius: 24, background: "#000", overflow: "hidden" }}>
          <ReelScreen clip={3} offset={20} ui={false} />
          <div style={{ position: "absolute", left: 20, right: 20, bottom: 24, padding: "10px 16px", borderRadius: 12, background: "rgba(0,0,0,0.7)", color: "#fff", fontFamily: HEAVY, fontWeight: 700, fontSize: 30 }}>
            {typed(cap, abs, 15.1, 9)}<span style={{ opacity: Math.sin(abs * 12) > 0 ? 1 : 0 }}>|</span>
          </div>
        </div>
        <div style={{ position: "absolute", left: 70, right: 70, top: 520, display: "flex", gap: 10, justifyContent: "center" }}>
          {keys.map((k, i) => { const on = Math.floor(abs * 9) % keys.length === (i * 7) % keys.length && abs > 15.1; return <div key={k} style={{ width: 68, height: 74, borderRadius: 12, background: on ? C.yellow : "rgba(255,255,255,0.12)", color: on ? C.dark : "#fff", fontFamily: HEAVY, fontWeight: 800, fontSize: 30, display: "flex", alignItems: "center", justifyContent: "center", transform: `translateY(${on ? 5 : 0}px)` }}>{k}</div>; })}
        </div>
        <div style={{ position: "absolute", left: 0, right: 0, top: 640, textAlign: "center", fontFamily: HEAVY, fontWeight: 700, fontSize: 30, color: C.sub }}>... 300 captions baaki</div>
      </Slide>
      {/* 2 hrs: b-roll, zooms, motion graphics */}
      <Slide t={abs} a={17.2} b={20.1}>
        <TaskLabel time="2 HRS" text="B-roll, zooms, motion graphics" color={C.red} />
        {[0, 1, 2].map((i) => (
          <div key={i} style={{ position: "absolute", left: 70 + i * 280, top: 170, width: 240, height: 420, borderRadius: 22, overflow: "hidden", background: "#000", ...pop(abs, 17.9 + i * 0.22, 0.3),
            outline: i === 1 && abs > 18.52 ? `6px solid ${C.yellow}` : "none" }}>
            <div style={{ position: "absolute", inset: 0, transform: `scale(${i === 1 ? 1 + 0.35 * eio(k01(abs, 18.52, 0.6)) : 1})` }}><ReelScreen clip={5 + i * 2} offset={i * 40} ui={false} /></div>
          </div>
        ))}
        {abs > 18.92 ? <div style={{ position: "absolute", left: 160, top: 610, display: "flex", gap: 40, ...pop(abs, 18.92, 0.3) }}>
          <div style={{ width: 80, height: 80, borderRadius: 40, border: `8px solid ${C.pink}`, transform: `translateX(${60 * Math.sin(abs * 2)}px)` }} />
          <div style={{ width: 80, height: 80, background: C.violet, transform: `rotate(${abs * 90}deg)` }} />
          <div style={{ padding: "10px 24px", borderRadius: 14, background: C.yellow, color: C.dark, fontFamily: DISPLAY, fontSize: 48 }}>TITLE</div>
        </div> : null}
        <Cursor x={600 + 120 * Math.sin(abs * 1.6)} y={650 + 40 * Math.cos(abs * 2.1)} down={Math.sin(abs * 3) > 0.5} />
      </Slide>
      {/* 1 hr: audio + sfx */}
      <Slide t={abs} a={20.1} b={22.7}>
        <TaskLabel time="1 HR" text="Audio + sound effects" color={C.red} />
        {[0, 1, 2, 3, 4].map((i) => {
          const y = 0.5 + 0.35 * Math.sin(abs * (0.9 + i * 0.3) + i * 1.3);
          return <div key={i} style={{ position: "absolute", left: 110 + i * 160, top: 180, width: 20, height: 400, borderRadius: 10, background: "rgba(255,255,255,0.14)" }}>
            <div style={{ position: "absolute", left: -30, top: 400 * y - 24, width: 80, height: 48, borderRadius: 10, background: i === Math.floor(abs * 1.5) % 5 ? C.yellow : "#ddd", boxShadow: "0 6px 0 rgba(0,0,0,0.3)" }} />
          </div>;
        })}
        {[["WHOOSH", 21.54], ["DING", 21.88], ["BOOM", 22.2]].map(([s, a], i) => abs > (a as number) ? <div key={i} style={{ position: "absolute", left: 120 + i * 270, top: 630, ...pop(abs, a as number, 0.25) }}><Chip icon="music" color={C.pink} style={{ fontSize: 30, padding: "10px 20px" }}>{s}</Chip></div> : null)}
      </Slide>
      {/* total */}
      <Slide t={abs} a={22.8} b={25}>
        <div style={{ position: "absolute", left: 0, right: 0, top: 110, textAlign: "center", fontFamily: DISPLAY, fontSize: 90, color: "#fff", ...pop(abs, 22.86, 0.3) }}>TOTAL</div>
        <div style={{ position: "absolute", left: 0, right: 0, top: 220, textAlign: "center", fontFamily: DISPLAY, fontSize: 200, lineHeight: 1, color: C.red, textShadow: `0 0 60px ${C.red}88`, ...pop(abs, 23.22, 0.35) }}>5 GHANTE</div>
        {/* draining battery */}
        <div style={{ position: "absolute", left: 340, top: 520, width: 360, height: 150, borderRadius: 26, border: "8px solid #fff", padding: 12, boxSizing: "border-box", ...rise(abs, 23.4, 0.3) }}>
          <div style={{ width: `${100 * (1 - eio(k01(abs, 23.5, 0.8)) * 0.95)}%`, height: "100%", borderRadius: 12, background: abs > 23.9 ? C.red : C.green }} />
          <div style={{ position: "absolute", right: -34, top: 40, width: 22, height: 54, borderRadius: 6, background: "#fff" }} />
        </div>
        {abs > 24.08 ? <div style={{ position: "absolute", left: 0, right: 0, top: 560, display: "flex", justifyContent: "center" }}><div style={pop(abs, 24.08, 0.25, 2)}><Stamp color={C.red} rot={-10} size={130}>KHATAM</Stamp></div></div> : null}
      </Slide>
    </Board>
  );
};
export const D2Man1: React.FC<SceneProps> = ({ lt }) => <ManualBoard abs={lt + START.man1} enter={START.man1} />;
export const D2Man2: React.FC<SceneProps> = ({ lt }) => <div style={{ position: "absolute", inset: 0, transform: shake(lt + START.man2, 24.1, 18, 0.4) }}><ManualBoard abs={lt + START.man2} enter={-10} /></div>;
const manSfx = (s: number, e: number) => cues(s, ([
  [9.3, "pop", 0.3], [9.95, "whoosh", 0.25], [10.6, "click", 0.4], [11.5, "click", 0.3],
  ...MT.map((a) => [a, "stamp", 0.4] as [number, Sfx, number]),
  [12.7, "click", 0.4], [13.3, "click", 0.4], [13.9, "click", 0.4], [14.45, "click", 0.4],
  [15.1, "typing", 0.22, 1.9], [17.9, "pop", 0.25], [18.12, "pop", 0.25], [18.34, "pop", 0.25], [18.52, "whoosh", 0.25], [18.92, "pop", 0.3],
  [21.54, "pop", 0.3], [21.88, "ding", 0.25], [22.2, "boom", 0.25], [22.86, "pop", 0.3], [23.22, "boom", 0.35], [24.08, "stamp", 0.5], [24.09, "punch", 0.3],
] as [number, Sfx, number?, number?][]).filter(([a]) => a >= s && a < e));
export const d2Man1Sfx = manSfx(START.man1, START.man2);
export const d2Man2Sfx = manSfx(START.man2, START.ai1);

// ======================================================================== 6-7. AI board: the clock stops at 15 minutes
const AT = [27.1, 30.26, 33.92, 38.78], AM = [2, 3, 5, 5];
const minAt = (abs: number) => AM.reduce((s, m, i) => s + m * eOut(k01(abs, AT[i], 0.6)), 0);
const AIBoard: React.FC<{ abs: number; enter: number }> = ({ abs, enter }) => {
  const m = minAt(abs);
  const fill = AT.map((a) => k01(abs, a, 0.6));
  const noise = 1 - eio(k01(abs, 31.14, 0.6));
  const wpath = Array.from({ length: 120 }, (_, i) => { const x = i * 7; const y = 120 + Math.sin(i * 0.35 + abs * 4) * 60 * (0.6 + 0.4 * Math.sin(i * 0.07)) + noise * (Math.sin(i * 7.3 + abs * 40) * 28 + Math.sin(i * 13.1) * 20); return `${i ? "L" : "M"}${x} ${y.toFixed(1)}`; }).join(" ");
  const capW: [string, number][] = [["Ye", 31.96], ["hai", 32.3], ["AI", 32.5], ["ka", 32.7], ["kamaal", 33.0]];
  const prompt = "Zooms, title cards aur overlays add karo";
  const tl = ["#8b5cf6", "#ec4899", "#fb923c", "#34d399", "#8b5cf6"];
  const head = clamp((abs - 37.9) / 2.6);
  return (
    <Board abs={abs} enter={enter} color={C.green} chip="AI WORKFLOW" icon="spark" value={`${Math.round(m)}`} unit="MIN" segs={AM} fill={fill}>
      {/* intro */}
      <Slide t={abs} a={24.8} b={26.95}>
        <div style={{ position: "absolute", left: 0, right: 0, top: 120, display: "flex", justifyContent: "center" }}>
          <div style={{ position: "relative", width: 360, height: 360, ...pop(abs, 24.9, 0.4) }}>
            {[0, 1, 2, 3].map((i) => <div key={i} style={{ position: "absolute", left: 175, top: 180, width: 10, height: 10, borderRadius: 5, background: C.green, transform: `rotate(${abs * 120 + i * 90}deg) translateX(170px)`, boxShadow: `0 0 20px ${C.green}` }} />)}
            <div style={{ position: "absolute", left: 60, top: 60, width: 240, height: 240, borderRadius: 50, background: `linear-gradient(145deg, ${C.green}, #0e9f6e)`, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: DISPLAY, fontSize: 130, color: C.dark, boxShadow: `0 0 80px ${C.green}88` }}>AI</div>
          </div>
        </div>
        <div style={{ position: "absolute", left: 0, right: 0, top: 540, textAlign: "center", fontFamily: DISPLAY, fontSize: 90, color: "#fff", ...rise(abs, 25.64, 0.3) }}>YAHI KAAM, <span style={{ color: C.green }}>AI SE</span></div>
      </Slide>
      {/* 2 min: auto cut */}
      <Slide t={abs} a={26.95} b={30.1}>
        <TaskLabel time="2 MIN" text="Auto silence + bad takes cut" color={C.green} />
        <div style={{ position: "absolute", left: 60, top: 260 }}><Wave t={abs} cuts={[29.3, 29.3, 29.3, 29.3]} warn={[27.75, 28.1, 28.45, 28.75]} scan={[27.5, 28.9]} color={C.green} /></div>
        {abs > 29.3 ? <div style={{ position: "absolute", left: 0, right: 0, top: 590, display: "flex", justifyContent: "center", ...pop(abs, 29.32, 0.3) }}><Chip icon="check" color={C.green}>1 click mein done</Chip></div> : null}
      </Slide>
      {/* 3 min: studio audio + captions */}
      <Slide t={abs} a={30.1} b={33.6}>
        <TaskLabel time="3 MIN" text="Studio audio + word-by-word captions" color={C.green} />
        <svg width={840} height={240} viewBox="0 0 840 240" style={{ position: "absolute", left: 50, top: 150 }}><path d={wpath} fill="none" stroke={noise > 0.5 ? "#9aa0b4" : C.green} strokeWidth={6} strokeLinejoin="round" /></svg>
        {abs > 31.14 ? <div style={{ position: "absolute", right: 60, top: 140, ...pop(abs, 31.14, 0.3) }}><Chip icon="mic" color={C.green} style={{ fontSize: 30, padding: "10px 20px" }}>STUDIO</Chip></div> : null}
        <div style={{ position: "absolute", left: 140, right: 140, top: 420, height: 300, borderRadius: 24, overflow: "hidden", background: "#000", ...rise(abs, 31.7, 0.3) }}>
          <ReelScreen clip={8} offset={30} ui={false} />
          <div style={{ position: "absolute", left: 0, right: 0, bottom: 30, display: "flex", justifyContent: "center", gap: 12 }}>
            {capW.map(([w, a], i) => abs > a ? <span key={i} style={{ fontFamily: HEAVY, fontWeight: 900, fontSize: 40, color: w === "AI" ? C.dark : "#fff", background: w === "AI" ? C.yellow : "transparent", borderRadius: 8, padding: "0 8px", textShadow: w === "AI" ? "none" : "0 3px 8px #000", ...pop(abs, a, 0.2) }}>{w}</span> : null)}
          </div>
        </div>
      </Slide>
      {/* 5 min: Claude + Remotion */}
      <Slide t={abs} a={33.6} b={37.75}>
        <TaskLabel time="5 MIN" text="Claude + Remotion" color={C.green} />
        <div style={{ position: "absolute", left: 40, top: 150, width: 470, padding: "22px 26px", borderRadius: 26, background: "#fff", color: C.dark, fontFamily: HEAVY, boxSizing: "border-box", ...pop(abs, 34.32, 0.3), transformOrigin: "0 0" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, fontWeight: 800, fontSize: 26, color: "#c2410c" }}><Icon name="spark" size={30} color="#c2410c" sw={2.4} /> Claude</div>
          <div style={{ fontWeight: 700, fontSize: 30, marginTop: 10, minHeight: 120, lineHeight: 1.3 }}>{typed(prompt, abs, 34.5, 30)}</div>
        </div>
        {abs > 34.8 ? <div style={{ position: "absolute", left: 60, top: 470, ...pop(abs, 34.8, 0.3) }}><Chip icon="play" color={C.violet} style={{ fontSize: 30, padding: "10px 22px" }}>Remotion render</Chip></div> : null}
        <div style={{ position: "absolute", left: 600, top: 120, ...pop(abs, 34.85, 0.35) }}>
          <Phone w={290} glow={C.green}>
            <div style={{ position: "absolute", inset: 0, transform: `scale(${1 + 0.3 * eio(k01(abs, 35.32, 0.4)) - 0.3 * eio(k01(abs, 36.0, 0.3))})` }}><ReelScreen clip={1} offset={10} ui={false} /></div>
            {abs > 35.32 && abs < 36.1 ? <div style={{ position: "absolute", inset: 30, border: `5px solid ${C.yellow}`, borderRadius: 16 }} /> : null}
            {abs > 36.0 ? <div style={{ position: "absolute", left: 20, right: 20, top: 120, padding: "10px 0", borderRadius: 14, background: C.yellow, color: C.dark, fontFamily: DISPLAY, fontSize: 42, textAlign: "center", ...pop(abs, 36.0, 0.3) }}>DAY 2 / 100</div> : null}
            {abs > 36.8 ? <div style={{ position: "absolute", right: 16, bottom: 120, ...pop(abs, 36.8, 0.3) }}><Icon name="heart" size={70} color={C.pink} /></div> : null}
            {abs > 36.95 ? <div style={{ position: "absolute", left: 18, bottom: 90, padding: "6px 14px", borderRadius: 10, background: C.pink, color: "#fff", fontFamily: HEAVY, fontWeight: 900, fontSize: 22, ...pop(abs, 36.95, 0.3) }}>NEW!</div> : null}
          </Phone>
        </div>
      </Slide>
      {/* 5 min: human review + polish */}
      <Slide t={abs} a={37.75} b={41.2}>
        <TaskLabel time="5 MIN" text="Tumhara review + final polish" color={C.green} />
        <div style={{ position: "absolute", left: 60, right: 60, top: 230, height: 130, borderRadius: 18, background: "rgba(255,255,255,0.06)", display: "flex", gap: 8, padding: 14, boxSizing: "border-box" }}>
          {tl.map((c, i) => <div key={i} style={{ flex: 1 + (i % 3) * 0.4, borderRadius: 10, background: c, opacity: 0.85, position: "relative" }}>
            {head > (i + 0.7) / tl.length ? <div style={{ position: "absolute", left: "50%", top: -40, marginLeft: -28, ...pop(abs, 37.9 + 2.6 * (i + 0.7) / tl.length, 0.25) }}><div style={{ width: 56, height: 56, borderRadius: 28, background: C.green, display: "flex", alignItems: "center", justifyContent: "center", border: "4px solid #fff" }}><Icon name="check" size={34} color="#fff" sw={3.2} /></div></div> : null}
          </div>)}
          <div style={{ position: "absolute", left: 14 + head * 790, top: -20, width: 6, height: 170, background: "#fff", borderRadius: 3, boxShadow: "0 0 20px #fff" }} />
        </div>
        <div style={{ position: "absolute", left: 0, right: 0, top: 430, display: "flex", justifyContent: "center", alignItems: "center", gap: 30, ...rise(abs, 39.0, 0.3) }}>
          <div style={{ width: 150, height: 150, borderRadius: 75, background: `${C.pink}33`, border: `4px solid ${C.pink}`, display: "flex", alignItems: "center", justifyContent: "center" }}><Icon name="user" size={90} color="#fff" sw={2} /></div>
          <div style={{ fontFamily: DISPLAY, fontSize: 96, color: "#fff", lineHeight: 1 }}>TUM<br /><span style={{ fontSize: 56, color: C.pink }}>SIRF REVIEW</span></div>
        </div>
        {abs > 40.36 ? [0, 1, 2, 3, 4].map((i) => <div key={i} style={{ position: "absolute", left: 160 + i * 170, top: 670 + (i % 2) * 20, ...pop(abs, 40.36 + i * 0.05, 0.3) }}><Icon name="spark" size={50 + (i % 3) * 14} color={C.yellow} sw={2} /></div>) : null}
      </Slide>
      {/* total */}
      <Slide t={abs} a={41.15} b={43.5}>
        <div style={{ position: "absolute", left: 0, right: 0, top: 110, textAlign: "center", fontFamily: DISPLAY, fontSize: 90, color: "#fff", ...pop(abs, 41.23, 0.3) }}>TOTAL</div>
        <div style={{ position: "absolute", left: 0, right: 0, top: 220, textAlign: "center", fontFamily: DISPLAY, fontSize: 200, lineHeight: 1, color: C.green, textShadow: `0 0 60px ${C.green}88`, ...pop(abs, 41.74, 0.35) }}>15 MINUTE</div>
        <div style={{ position: "absolute", left: 0, right: 0, top: 520, textAlign: "center", fontFamily: DISPLAY, fontSize: 80, color: C.sub, ...rise(abs, 42.0, 0.3) }}>
          <span style={{ position: "relative" }}>5 GHANTE<span style={{ position: "absolute", left: -10, right: -10, top: "50%", height: 10, background: C.red, transform: `scaleX(${eOut(k01(abs, 42.15, 0.2))})`, transformOrigin: "0 50%" }} /></span>
        </div>
        <Burst t={abs} at={41.8} cx={470} cy={330} />
      </Slide>
    </Board>
  );
};
export const D2Ai1: React.FC<SceneProps> = ({ lt }) => <AIBoard abs={lt + START.ai1} enter={START.ai1} />;
export const D2Ai2: React.FC<SceneProps> = ({ lt }) => <AIBoard abs={lt + START.ai2} enter={-10} />;
const aiSfx = (s: number, e: number) => cues(s, ([
  [24.9, "sparkle", 0.3], [25.64, "pop", 0.25], ...AT.map((a) => [a, "ding", 0.3] as [number, Sfx, number]),
  [27.5, "whoosh", 0.25], [29.3, "punch", 0.3], [29.32, "pop", 0.3], [31.14, "sparkle", 0.25], ...[31.96, 32.3, 32.5, 32.7, 33.0].map((a) => [a, "pop", 0.18] as [number, Sfx, number]),
  [34.32, "pop", 0.3], [34.5, "typing", 0.22, 1.2], [34.85, "whoosh", 0.25], [35.32, "whoosh", 0.22], [36.0, "pop", 0.3], [36.8, "pop", 0.28], [36.95, "pop", 0.25],
  ...[0, 1, 2, 3, 4].map((i) => [37.9 + 2.6 * (i + 0.7) / 5, "click", 0.3] as [number, Sfx, number]), [40.36, "sparkle", 0.3],
  [41.23, "pop", 0.3], [41.74, "boom", 0.35], [41.8, "success", 0.35], [42.15, "punch", 0.25],
] as [number, Sfx, number?, number?][]).filter(([a]) => a >= s && a < e));
export const d2Ai1Sfx = aiSfx(START.ai1, START.ai2);
export const d2Ai2Sfx = aiSfx(START.ai2, START.rule);

// ======================================================================== 8. the 80/20 secret
const Lock: React.FC<{ open: number }> = ({ open }) => (
  <svg width={260} height={320} viewBox="0 0 26 32">
    <path d={`M7 ${14 - 5 * open} V9 a6 6 0 0 1 12 0 v${5 - 0 * open}`} fill="none" stroke="#fff" strokeWidth={2.6} transform={`translate(${open * 6} ${-open * 3})`} />
    <rect x={3} y={14} width={20} height={16} rx={3.5} fill={C.yellow} stroke="#a86f00" strokeWidth={1} />
    <circle cx={13} cy={21} r={2.2} fill={C.dark} /><rect x={12} y={21} width={2} height={5} rx={1} fill={C.dark} />
  </svg>
);
export const D2Rule: React.FC<SceneProps> = ({ lt }) => {
  const abs = lt + START.rule;
  const lock = k01(abs, 43.1, 0.35), open = eOut(k01(abs, 43.85, 0.3)), away = eio(k01(abs, 44.6, 0.35));
  const g = eOut(k01(abs, 44.95, 0.9)) * 0.8, p = eOut(k01(abs, 48.58, 0.5)) * 0.2;
  const R = 230, CIRC = 2 * Math.PI * R;
  const donut = k01(abs, 44.85, 0.35);
  return (
    <AbsoluteFill>
      <Tint c={C.violet} />
      {away < 1 ? <div style={{ position: "absolute", left: 540 - 130, top: 280, transform: `scale(${(0.4 + 0.6 * back(lock, 1.8)) * (1 - away)}) translateY(${-away * 200}px)`, opacity: clamp(lock * 4) * (1 - away) }}><Lock open={open} /></div> : null}
      {away < 1 ? <div style={{ position: "absolute", left: 0, right: 0, top: 660, textAlign: "center", fontFamily: DISPLAY, fontSize: 150, color: C.yellow, opacity: 1 - away, ...pop(abs, 43.16, 0.3) }}>SECRET?</div> : null}
      {donut > 0 ? (
        <div style={{ position: "absolute", left: 540 - 300, top: 170, width: 600, height: 600, transform: `scale(${0.5 + 0.5 * back(donut, 1.4)})`, opacity: clamp(donut * 3) }}>
          <svg width={600} height={600} viewBox="0 0 600 600">
            <circle cx={300} cy={300} r={R} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth={110} />
            <circle cx={300} cy={300} r={R} fill="none" stroke={C.green} strokeWidth={110} strokeDasharray={`${CIRC * g} ${CIRC}`} transform="rotate(-90 300 300)" />
            <circle cx={300} cy={300} r={R} fill="none" stroke={C.pink} strokeWidth={p > 0 ? 126 : 0} strokeDasharray={`${CIRC * p} ${CIRC}`} strokeDashoffset={-CIRC * 0.8} transform="rotate(-90 300 300)" />
          </svg>
          <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
            <div style={{ fontFamily: DISPLAY, fontSize: 120, color: C.green, lineHeight: 1 }}>{Math.round(g * 100)}%</div>
            <div style={{ fontFamily: HEAVY, fontWeight: 800, fontSize: 36, color: "#fff" }}>AI</div>
          </div>
          {p > 0 ? <div style={{ position: "absolute", left: 60, top: 40, ...pop(abs, 48.58, 0.3) }}><div style={{ padding: "10px 22px", borderRadius: 18, background: C.pink, color: "#fff", fontFamily: DISPLAY, fontSize: 70 }}>20%</div></div> : null}
        </div>
      ) : null}
      <div style={{ position: "absolute", left: 80, top: 830, width: 920, display: "flex", flexDirection: "column", gap: 22 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 22, ...rise(abs, 45.76, 0.35) }}>
          <div style={{ width: 90, height: 90, borderRadius: 24, background: C.green, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: DISPLAY, fontSize: 50, color: C.dark }}>AI</div>
          <div><div style={{ fontFamily: DISPLAY, fontSize: 60, color: "#fff", lineHeight: 1 }}>80% · BORING KAAM</div><div style={{ fontFamily: HEAVY, fontWeight: 600, fontSize: 28, color: C.sub }}>cuts, captions, audio, repeat wala kaam</div></div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 22, ...rise(abs, 49.18, 0.35) }}>
          <div style={{ width: 90, height: 90, borderRadius: 24, background: C.pink, display: "flex", alignItems: "center", justifyContent: "center" }}><Icon name="pen" size={52} color="#fff" sw={2.4} /></div>
          <div><div style={{ fontFamily: DISPLAY, fontSize: 60, color: "#fff", lineHeight: 1 }}>20% · TUMHARA DIMAAG</div>
            <div style={{ display: "flex", gap: 12, marginTop: 6 }}>{[["HOOK", 50.0], ["STORYTELLING", 50.48]].map(([s, a]) => abs > (a as number) ? <span key={s as string} style={{ padding: "4px 14px", borderRadius: 10, background: `${C.pink}33`, border: `2px solid ${C.pink}`, color: "#fff", fontFamily: HEAVY, fontWeight: 800, fontSize: 26, ...pop(abs, a as number, 0.25) }}>{s}</span> : null)}</div></div>
        </div>
      </div>
      {abs > 50.9 ? <div style={{ position: "absolute", left: 0, right: 0, top: 1160, display: "flex", justifyContent: "center" }}><div style={pop(abs, 50.9, 0.3)}><Stamp color={C.yellow} rot={-3} size={64}>80% AI + 20% HUMAN TOUCH</Stamp></div></div> : null}
    </AbsoluteFill>
  );
};
export const d2RuleSfx: Cue[] = cues(START.rule, [[43.16, "pop", 0.3], [43.85, "click", 0.45], [43.9, "sparkle", 0.25], [44.6, "whoosh", 0.25], [44.95, "riser", 0.12], [45.76, "pop", 0.25], [48.58, "boom", 0.35], [49.18, "pop", 0.25], [50.0, "pop", 0.25], [50.48, "pop", 0.25], [50.9, "stamp", 0.4]]);

// ======================================================================== 9. CTA: Day 3 teaser, follow, comment DAY 2
export const D2Cta: React.FC<SceneProps> = ({ lt, handle }) => {
  const abs = lt + START.cta;
  const cal = k01(abs, 51.95, 0.35), up = eio(k01(abs, 56.8, 0.4));
  const fol = abs > 57.3, cm = "DAY 2";
  return (
    <AbsoluteFill>
      <Tint c={C.pink} />
      <div style={{ position: "absolute", left: 0, right: 0, top: 150, display: "flex", justifyContent: "center", alignItems: "center", gap: 26, transform: `translateY(${-30 * up}px) scale(${1 - 0.25 * up})` }}>
        <div style={{ fontFamily: DISPLAY, fontSize: 90, color: C.sub, ...pop(abs, 51.75, 0.3) }}>KAL</div>
        <div style={{ width: 280, borderRadius: 30, overflow: "hidden", background: "#fff", boxShadow: "0 30px 60px rgba(0,0,0,0.5)", ...pop(abs, 52.26, 0.35), transform: `${pop(abs, 52.26, 0.35).transform} rotate(${4 * (1 - cal)}deg)` }}>
          <div style={{ height: 70, background: `linear-gradient(90deg, ${C.violet}, ${C.pink})`, color: "#fff", fontFamily: DISPLAY, fontSize: 50, textAlign: "center", lineHeight: "70px", letterSpacing: 6 }}>DAY</div>
          <div style={{ fontFamily: DISPLAY, fontSize: 170, color: C.dark, textAlign: "center", lineHeight: "200px" }}>03</div>
        </div>
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, top: 520 - 120 * up, textAlign: "center", fontFamily: DISPLAY, fontSize: 110, color: "#fff", ...pop(abs, 53.86, 0.3) }}>5 <span style={{ color: C.yellow }}>FREE</span> AI TOOLS</div>
      <div style={{ position: "absolute", left: 60, top: 690 - 120 * up, width: 960, display: "flex", justifyContent: "space-between", transform: `scale(${1 - 0.15 * up})` }}>
        {[0, 1, 2, 3, 4].map((i) => {
          const glow = abs > 55.66 ? 0.5 + 0.5 * Math.sin(abs * 8 + i) : 0;
          return <div key={i} style={{ position: "relative", width: 172, height: 210, borderRadius: 26, background: `linear-gradient(160deg, ${[C.violet, C.pink, C.orange, C.green, C.violet][i]}, #1c1530)`, border: "3px solid rgba(255,255,255,0.3)", display: "flex", alignItems: "center", justifyContent: "center",
            fontFamily: DISPLAY, fontSize: 120, color: "#fff", ...pop(abs, 53.3 + i * 0.08, 0.35), boxShadow: `0 0 ${40 * glow}px ${C.yellow}`, transform: `${pop(abs, 53.3 + i * 0.08, 0.35).transform} translateY(${Math.sin(abs * 3 + i) * 8}px)` }}>
            ?
            {abs > 53.9 + i * 0.06 ? <div style={{ position: "absolute", top: -18, right: -14, padding: "4px 10px", borderRadius: 8, background: C.yellow, color: C.dark, fontFamily: HEAVY, fontWeight: 900, fontSize: 22, transform: "rotate(10deg)", ...pop(abs, 53.9 + i * 0.06, 0.2) }}>FREE</div> : null}
          </div>;
        })}
      </div>
      {/* follow + comment */}
      {abs > 56.9 ? (
        <div style={{ position: "absolute", left: 120, right: 120, top: 860, ...rise(abs, 56.9, 0.35) }}>
          <div style={{ display: "flex", alignItems: "center", gap: 20, padding: 20, borderRadius: 30, background: "rgba(255,255,255,0.08)", border: `2px solid ${C.line}` }}>
            <div style={{ width: 90, height: 90, borderRadius: 45, background: `linear-gradient(135deg, ${C.violet}, ${C.pink})`, display: "flex", alignItems: "center", justifyContent: "center" }}><Icon name="user" size={54} color="#fff" sw={2.2} /></div>
            <div style={{ flex: 1, fontFamily: HEAVY, fontWeight: 800, fontSize: 32, color: "#fff" }}>{handle || "@learnwithanshul.ai"}</div>
            <div style={{ padding: "16px 26px", borderRadius: 18, background: fol ? "rgba(255,255,255,0.15)" : C.pink, color: "#fff", fontFamily: HEAVY, fontWeight: 900, fontSize: 30, display: "flex", alignItems: "center", gap: 10, transform: `scale(${1 + 0.08 * Math.sin(clamp((abs - 57.3) / 0.3) * Math.PI)})` }}>
              {fol ? <><Icon name="check" size={30} color="#fff" sw={3} /> FOLLOWING</> : "+ FOLLOW"}
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 16, marginTop: 26, padding: "18px 24px", borderRadius: 26, background: "#fff", ...rise(abs, 57.9, 0.3) }}>
            <Icon name="chat" size={44} color={C.violet} />
            <div style={{ flex: 1, fontFamily: HEAVY, fontWeight: 800, fontSize: 38, color: C.dark }}>{typed(cm, abs, 58.62, 10) || <span style={{ color: "#a9adbd", fontWeight: 600 }}>Comment likho...</span>}</div>
            <div style={{ width: 66, height: 66, borderRadius: 33, background: abs > 59.3 ? C.green : C.violet, display: "flex", alignItems: "center", justifyContent: "center" }}><Icon name="send" size={34} color="#fff" sw={2.4} /></div>
          </div>
        </div>
      ) : null}
      <Tap t={abs} at={57.3} x={830} y={925} />
      <Tap t={abs} at={59.3} x={923} y={1047} />
      {abs > 59.35 ? [0, 1, 2, 3, 4, 5].map((i) => { const k = k01(abs, 59.35 + i * 0.08, 1.2); return <div key={i} style={{ position: "absolute", left: 860 + Math.sin(i * 2.1) * 60, top: 1000 - 500 * k, opacity: 1 - k, transform: `scale(${0.6 + 0.6 * k})` }}><Icon name="heart" size={60} color={C.pink} /></div>; }) : null}
    </AbsoluteFill>
  );
};
export const d2CtaSfx: Cue[] = cues(START.cta, [[51.75, "pop", 0.3], [52.26, "whoosh", 0.25], [52.3, "boom", 0.3], ...[0, 1, 2, 3, 4].map((i) => [53.3 + i * 0.08, "pop", 0.22] as [number, Sfx, number]), [53.9, "sparkle", 0.25], [55.66, "riser", 0.12],
  [56.9, "whoosh", 0.25], [57.3, "click", 0.45], [57.32, "ding", 0.3], [58.62, "typing", 0.25, 0.5], [59.3, "click", 0.45], [59.33, "notif", 0.35], [59.4, "sparkle", 0.25]]);

export const DAY2_SCENES: Record<string, { C: React.FC<SceneProps>; sfx: Cue[] }> = {
  d2day: { C: D2Day, sfx: d2DaySfx }, d2vs: { C: D2Vs, sfx: d2VsSfx }, d2gap: { C: D2Gap, sfx: d2GapSfx }, d2man1: { C: D2Man1, sfx: d2Man1Sfx }, d2man2: { C: D2Man2, sfx: d2Man2Sfx },
  d2ai1: { C: D2Ai1, sfx: d2Ai1Sfx }, d2ai2: { C: D2Ai2, sfx: d2Ai2Sfx }, d2rule: { C: D2Rule, sfx: d2RuleSfx }, d2cta: { C: D2Cta, sfx: d2CtaSfx },
};
