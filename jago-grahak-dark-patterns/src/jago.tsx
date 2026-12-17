import React from "react";
import { AbsoluteFill } from "remotion";
import { C, DISPLAY, Glass, HEAVY, Icon, MONO, Phone, Stamp, back, clamp, eOut, eio, k01, pop, rise, typed } from "./ui";

// "Jago Grahak Jago" contest reel: Dark Patterns. Our own visuals (a generic, unbranded bus-ticket app), timed to the VO.
// Scenes get lt = seconds since their own start; every scene converts to absolute VO time (abs) because the Whisper times are absolute.
type SceneProps = { lt: number; d: number; handle: string };
type Sfx = "click" | "pop" | "ding" | "typing" | "whoosh" | "boom" | "sparkle" | "shutter" | "punch" | "glitch" | "riser"
  | "scratch" | "tick" | "tock" | "dtmf1" | "dtmf9" | "dtmf5" | "ring" | "buzz" | "stamp" | "success" | "notif";
type Cue = { at: number; sfx: Sfx; vol?: number; dur?: number };

// scene starts (s); script.json uses the same numbers
export const START = { timer: 0, seat: 1.65, checkout: 3.25, stop: 7.8, three: 11.6, shot: 17.85, steps: 21.25, end: 26.75 };
// cues written in absolute VO time -> scene time
const cues = (s: number, l: [number, Sfx, number?, number?][]): Cue[] => l.map(([a, sfx, vol, dur]) => ({ at: Math.max(0, a - s), sfx, vol, dur }));

// ------------------------------------------------------------------ helpers
const center = (w: number) => 540 - w / 2;
const shake = (t: number, at: number, amp = 14, d = 0.35) => { const x = (t - at) / d; if (x < 0 || x > 1) return ""; const a = amp * (1 - x); return `translate(${Math.sin(x * 48) * a}px, ${Math.cos(x * 37) * a * 0.6}px)`; };
const slam = (t: number, at: number, d = 0.22, from = 2.3) => { const k = k01(t, at, d); return { k, s: from - (from - 1) * eOut(k) }; };
const inr = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");
const remain = (abs: number) => (abs < 0.58 ? 120 : Math.max(0, 119 - Math.floor(abs - 0.58)));
const mmss = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
const SAFFRON = "#ff9933", GREEN_IN = "#22b04b";
// generic app look (light UI, no brand)
const A = { bg: "#f2f3f8", card: "#ffffff", ink: "#1a1c2b", sub: "#6b7085", red: "#e5323e", blue: "#2c5bd9", green: "#18a957", line: "#e3e5ee", navy: "#1f2a55" };

// a big pop-out sticker (x, y = centre)
const Sticker: React.FC<{ t: number; at: number; x: number; y: number; rot?: number; bg?: string; color?: string; size?: number; out?: number; pulse?: number; children: React.ReactNode }> = ({ t, at, x, y, rot = -6, bg = C.red, color = "#fff", size = 96, out, pulse, children }) => {
  const k = k01(t, at, 0.3);
  if (k <= 0) return null;
  const o = out !== undefined ? k01(t, out, 0.18) : 0;
  const wob = Math.sin((t - at) * 9) * 2 * (1 - clamp((t - at) / 1.2));
  const pu = pulse !== undefined ? 0.12 * Math.sin(clamp((t - pulse) / 0.3) * Math.PI) : 0;
  return (
    <div style={{ position: "absolute", left: x, top: y, transform: `translate(-50%, -50%) rotate(${rot + wob}deg) scale(${(0.2 + 0.8 * back(k, 2.2) + pu) * (1 - 0.6 * o)})`, opacity: clamp(k * 4) * (1 - o),
      padding: `${size * 0.1}px ${size * 0.3}px`, background: bg, color, fontFamily: DISPLAY, fontSize: size, lineHeight: 1.08, whiteSpace: "nowrap", borderRadius: size * 0.22,
      border: `${Math.round(size * 0.07)}px solid #fff`, boxShadow: `0 ${size * 0.16}px 0 rgba(0,0,0,0.35), 0 0 ${size * 0.7}px ${bg}aa`, letterSpacing: 1 }}>{children}</div>
  );
};
// pulsing red alarm edges
const Alarm: React.FC<{ abs: number; a?: number }> = ({ abs, a = 1 }) => {
  const p = Math.max(0, Math.sin(abs * Math.PI * 2)) ** 2;
  return <AbsoluteFill style={{ background: `radial-gradient(ellipse 80% 62% at 50% 45%, transparent 42%, rgba(255,20,60,${((0.22 + 0.38 * p) * a).toFixed(3)}) 100%)` }} />;
};
const Tint: React.FC<{ c: string; a?: number }> = ({ c, a = 1 }) => <AbsoluteFill style={{ background: `radial-gradient(ellipse 90% 70% at 50% 40%, ${c}44 0%, ${c}18 50%, transparent 80%)`, opacity: a }} />;
const Arrow: React.FC<{ w?: number; color?: string }> = ({ w = 22, color = "#fff" }) => (
  <svg width={w} height={w * 0.6} viewBox="0 0 20 12" style={{ display: "inline-block" }}><path d="M1 6h16M12 1l5 5-5 5" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" /></svg>
);
const Check: React.FC<{ size: number; bg?: string }> = ({ size, bg = C.green }) => (
  <div style={{ width: size, height: size, borderRadius: size, background: bg, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><Icon name="check" size={size * 0.62} color="#fff" sw={3.2} /></div>
);

// ------------------------------------------------------------------ phone screen (designed at 400 x 845, scaled to the phone)
const SW = 400, SH = 845;
const Screen: React.FC<{ w: number; bg?: string; children?: React.ReactNode }> = ({ w, bg = A.bg, children }) => (
  <div style={{ position: "absolute", left: 0, top: 0, width: SW, height: SH, transform: `scale(${(w * 0.944) / SW})`, transformOrigin: "0 0", background: bg, fontFamily: HEAVY, color: A.ink, overflow: "hidden" }}>{children}</div>
);
const Box: React.FC<{ x?: number; y: number; w?: number; h?: number; style?: React.CSSProperties; children?: React.ReactNode }> = ({ x = 18, y, w = SW - 36, h, style, children }) => (
  <div style={{ position: "absolute", left: x, top: y, width: w, height: h, boxSizing: "border-box", ...style }}>{children}</div>
);
const Card: React.FC<{ y: number; h: number; style?: React.CSSProperties; children?: React.ReactNode }> = ({ y, h, style, children }) => (
  <Box y={y} h={h} style={{ background: A.card, borderRadius: 18, boxShadow: "0 4px 14px rgba(20,24,60,0.08)", padding: "14px 18px", ...style }}>{children}</Box>
);
const Status: React.FC = () => (
  <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 44, display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 34px 0", boxSizing: "border-box", fontWeight: 700, fontSize: 15, color: "#fff", background: A.navy }}>
    <span>9:41</span>
    <span style={{ width: 26, height: 13, borderRadius: 4, border: "2px solid #fff", position: "relative", boxSizing: "border-box" }}><span style={{ position: "absolute", left: 1, top: 1, bottom: 1, width: 7, background: A.red, borderRadius: 1 }} /></span>
  </div>
);
const Header: React.FC<{ title?: string }> = ({ title }) => (
  <div style={{ position: "absolute", left: 0, right: 0, top: 44, height: 70, background: A.navy, color: "#fff", display: "flex", alignItems: "center", padding: "0 20px", gap: 16, boxSizing: "border-box" }}>
    <svg width={14} height={22} viewBox="0 0 14 22"><path d="M11 2L3 11l8 9" fill="none" stroke="#fff" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" /></svg>
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 800, fontSize: 20 }}>{title ?? <>Delhi <Arrow /> Jaipur</>}</div>
      <div style={{ fontWeight: 500, fontSize: 12.5, opacity: 0.75 }}>Sat, 6 Dec · 1 traveller</div>
    </div>
  </div>
);
const Banner: React.FC<{ abs: number }> = ({ abs }) => {
  const p = 0.5 + 0.5 * Math.sin(abs * Math.PI * 4);
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top: 114, height: 50, background: A.red, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", gap: 10, fontWeight: 800, fontSize: 16.5,
      boxShadow: `inset 0 0 0 999px rgba(255,255,255,${(0.14 * p).toFixed(3)})` }}>
      <Icon name="clock" size={22} color="#fff" sw={2.4} /> HURRY! Offer ends in
      <span style={{ fontFamily: MONO, fontWeight: 800, fontSize: 19, background: "rgba(0,0,0,0.25)", padding: "2px 8px", borderRadius: 6 }}>{mmss(remain(abs))}</span>
    </div>
  );
};
const Btn: React.FC<{ y: number; bg: string; children: React.ReactNode; glow?: number }> = ({ y, bg, children, glow = 0 }) => (
  <Box y={y} h={60} style={{ background: bg, borderRadius: 16, color: "#fff", fontWeight: 800, fontSize: 21, display: "flex", alignItems: "center", justifyContent: "center", letterSpacing: 1, boxShadow: `0 6px 0 rgba(0,0,0,0.18), 0 0 ${30 * glow}px ${bg}` }}>{children}</Box>
);
const Viewers: React.FC<{ y: number; n?: number }> = ({ y, n = 23 }) => (
  <Box y={y} h={34} style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, color: A.red, fontWeight: 700, fontSize: 15 }}><Icon name="eye" size={20} color={A.red} sw={2.4} /> {n} log abhi ye bus dekh rahe hain</Box>
);

// --- screen 1: countdown
const TimerScreen: React.FC<{ abs: number }> = ({ abs }) => {
  const r = remain(abs), frac = abs < 0.58 ? 0 : (abs - 0.58) % 1;
  const ny = -90 + 142 * eOut(k01(abs, 0.08, 0.28)) - 150 * eio(k01(abs, 1.35, 0.25));
  return (
    <>
      <Status /><Header /><Banner abs={abs} />
      <Card y={186} h={300} style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
        <div style={{ fontWeight: 700, fontSize: 13.5, letterSpacing: 2, color: A.sub }}>OFFER KHATAM HONE MEIN</div>
        <div style={{ position: "relative", width: 220, height: 220, marginTop: 14 }}>
          <svg width={220} height={220} viewBox="0 0 220 220" style={{ position: "absolute", left: 0, top: 0 }}>
            <circle cx={110} cy={110} r={96} fill="none" stroke="#fde1e3" strokeWidth={14} />
            <circle cx={110} cy={110} r={96} fill="none" stroke={A.red} strokeWidth={14} strokeLinecap="round" strokeDasharray={`${603 * (1 - frac)} 603`} transform="rotate(-90 110 110)" />
          </svg>
          <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: DISPLAY, fontSize: 70, color: A.red }}>{mmss(r)}</div>
        </div>
      </Card>
      <Card y={504} h={150}>
        <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 800, fontSize: 18 }}><span>AC Sleeper (2+1)</span><span style={{ background: A.red, color: "#fff", borderRadius: 8, padding: "1px 8px", fontSize: 13 }}>38% OFF</span></div>
        <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 500, fontSize: 14, color: A.sub, marginTop: 6 }}>22:30 <Arrow w={18} color={A.sub} /> 04:45 · 6h 15m</div>
        <div style={{ display: "flex", alignItems: "baseline", gap: 12, marginTop: 10 }}><span style={{ fontWeight: 900, fontSize: 32, color: A.green }}>₹799</span><span style={{ fontWeight: 600, fontSize: 17, color: A.sub, textDecoration: "line-through" }}>₹1,299</span></div>
      </Card>
      <Viewers y={668} />
      <Btn y={720} bg={A.red} glow={0.5 + 0.5 * Math.sin(abs * 12)}>BOOK NOW</Btn>
      {/* push notification */}
      <Box x={12} y={ny} w={SW - 24} h={72} style={{ background: "#fff", borderRadius: 18, boxShadow: "0 10px 30px rgba(0,0,0,0.3)", display: "flex", alignItems: "center", gap: 12, padding: "0 14px" }}>
        <div style={{ width: 44, height: 44, borderRadius: 12, background: A.red, display: "flex", alignItems: "center", justifyContent: "center" }}><Icon name="clock" size={26} color="#fff" sw={2.4} /></div>
        <div style={{ lineHeight: 1.25 }}><div style={{ fontWeight: 800, fontSize: 14 }}>Bus Tickets · abhi</div><div style={{ fontWeight: 600, fontSize: 14, color: A.sub }}>Price badhne wala hai! Jaldi book karo</div></div>
      </Box>
    </>
  );
};

// --- screen 2: seat map (all seats get "booked" until one is left)
const SEATS = Array.from({ length: 18 }, (_, i) => ({ c: i % 3, r: Math.floor(i / 3) }));
const KEEP = 8; // row 2, window seat on the right
const PRE = new Set([0, 4, 6, 11, 13, 15, 16]);
const flipAt = (() => { const m: Record<number, number> = {}; let j = 0; SEATS.forEach((_, i) => { if (!PRE.has(i) && i !== KEEP) m[i] = 1.74 + 0.045 * j++; }); return m; })();
const SeatScreen: React.FC<{ abs: number }> = ({ abs }) => (
  <>
    <Status /><Header title="Seat chuno" /><Banner abs={abs} />
    <Box y={176} h={30} style={{ display: "flex", gap: 22, alignItems: "center", justifyContent: "center", fontWeight: 600, fontSize: 14, color: A.sub }}>
      <span style={{ display: "flex", alignItems: "center", gap: 6 }}><span style={{ width: 16, height: 16, borderRadius: 4, background: "#cfd3de" }} />Booked</span>
      <span style={{ display: "flex", alignItems: "center", gap: 6 }}><span style={{ width: 16, height: 16, borderRadius: 4, border: `2.5px solid ${A.green}`, boxSizing: "border-box" }} />Available</span>
    </Box>
    <Card y={214} h={470} style={{ padding: 0 }} />
    {SEATS.map((s, i) => {
      const x = [52, 128, 272][s.c], y = 232 + s.r * 74;
      const booked = PRE.has(i) || (flipAt[i] !== undefined && abs >= flipAt[i]);
      const fk = flipAt[i] !== undefined ? k01(abs, flipAt[i], 0.12) : 1;
      const last = i === KEEP, g = last ? k01(abs, 2.3, 0.2) : 0, pu = last ? 0.5 + 0.5 * Math.sin(abs * 14) : 0;
      return (
        <div key={i} style={{ position: "absolute", left: x, top: y, width: 66, height: 62, borderRadius: 12, boxSizing: "border-box",
          background: booked ? "#cfd3de" : last && g > 0 ? A.green : "#fff", border: booked ? "none" : `3px solid ${A.green}`,
          transform: `scale(${booked && fk < 1 ? 1 + 0.25 * Math.sin(fk * Math.PI) : 1 + 0.1 * g * pu})`, boxShadow: last ? `0 0 ${34 * g * (0.5 + pu)}px ${A.green}` : "none" }}>
          <div style={{ position: "absolute", left: 10, right: 10, top: 6, height: 10, borderRadius: 5, background: booked ? "#b4b9c8" : last && g > 0 ? "#0e7f40" : `${A.green}55` }} />
          {booked ? <svg width={66} height={62} viewBox="0 0 66 62" style={{ position: "absolute", left: 0, top: 0 }}><path d="M24 26l18 18M42 26L24 44" stroke="#9aa0b4" strokeWidth={4} strokeLinecap="round" /></svg> : null}
        </div>
      );
    })}
    {abs > 2.3 ? <div style={{ position: "absolute", left: 258, top: 232 + 2 * 74 - 40, ...pop(abs, 2.32, 0.25), background: A.red, color: "#fff", fontWeight: 800, fontSize: 14, borderRadius: 8, padding: "3px 9px", whiteSpace: "nowrap" }}>Sirf 1 bachi!</div> : null}
    <Viewers y={696} n={23 + Math.floor(clamp((abs - 1.65) / 1.5) * 19)} />
    <Btn y={740} bg={A.blue}>CONTINUE</Btn>
  </>
);

// --- screen 3: checkout, where a fee sneaks in
const FEE_IN = 4.05, FEE_HIT = 5.22;
const CheckoutScreen: React.FC<{ abs: number }> = ({ abs }) => {
  const sneak = k01(abs, FEE_IN, 0.7), hit = k01(abs, FEE_HIT, 0.22), total = 839 + 199 * eOut(k01(abs, 5.4, 0.55));
  const row = (y: number, a: string, b: string, st?: React.CSSProperties) => (
    <div style={{ position: "absolute", left: 18, right: 18, top: y, display: "flex", justifyContent: "space-between", fontWeight: 600, fontSize: 17, ...st }}><span>{a}</span><span>{b}</span></div>
  );
  return (
    <>
      <Status /><Header title="Review & Pay" /><Banner abs={abs} />
      <Card y={180} h={110}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 800, fontSize: 19 }}>Delhi <Arrow color={A.ink} /> Jaipur</div>
        <div style={{ fontWeight: 500, fontSize: 14, color: A.sub, marginTop: 4 }}>Seat 7U · AC Sleeper · 22:30</div>
        <div style={{ fontWeight: 500, fontSize: 14, color: A.sub }}>Sat, 6 Dec · 1 traveller</div>
      </Card>
      <Card y={306} h={300} style={{ padding: 0 }}>
        <div style={{ position: "absolute", left: 18, top: 16, fontWeight: 800, fontSize: 18 }}>Fare details</div>
        {row(62, "Ticket fare", "₹799")}
        {row(104, "GST (5%)", "₹40")}
        {/* the sneaky line: tiny and faint, then caught */}
        <div style={{ position: "absolute", left: 10, right: 10, top: 140, height: 40, borderRadius: 10, border: `3px solid ${A.red}`, opacity: hit, transform: `scaleX(${0.6 + 0.4 * eOut(hit)})`, background: `${A.red}12` }} />
        {row(150 - 2 * hit, "Convenience & platform fee", "₹199", { fontSize: 12 + 5 * hit, color: hit > 0.3 ? A.red : "#a9adbd", fontWeight: hit > 0.3 ? 800 : 500, opacity: Math.max(sneak * 0.55, hit), transform: `translateX(${(1 - eOut(sneak)) * -40}px)` })}
        <div style={{ position: "absolute", left: 18, right: 18, top: 200, height: 2, background: A.line }} />
        {row(222, "Total", inr(total), { fontWeight: 900, fontSize: 22, color: hit > 0.5 ? A.red : A.ink })}
      </Card>
      <Box y={620} h={40} style={{ display: "flex", alignItems: "center", gap: 10, fontWeight: 600, fontSize: 14, color: A.sub }}><Icon name="clock" size={20} color={A.red} sw={2.4} /> Seat {mmss(remain(abs))} ke liye hold hai</Box>
      <Btn y={740} bg={A.green} glow={0.4}>PAY {inr(total)}</Btn>
    </>
  );
};
const CheckoutPhone: React.FC<{ abs: number; w: number; x: number; y: number; tf?: string; filter?: string; origin?: string; touch?: boolean }> = ({ abs, w, x, y, tf, filter, origin = "50% 52%", touch = true }) => {
  const f = k01(abs, 6.5, 0.9), fx = 330 - 120 * eOut(f), fy = 960 - 170 * eOut(f);
  return (
    <div style={{ position: "absolute", left: x, top: y, transform: tf, transformOrigin: origin, filter }}>
      <Phone w={w} glow={C.red}><Screen w={w}><CheckoutScreen abs={abs} />
        {touch && f > 0 ? <div style={{ position: "absolute", left: fx - 28, top: fy - 28, width: 56, height: 56, borderRadius: 28, background: "rgba(30,30,40,0.25)", border: "3px solid rgba(255,255,255,0.9)", opacity: clamp(f * 3) }} /> : null}
      </Screen></Phone>
    </div>
  );
};

// ======================================================================== 1. the trap: countdown
export const JTimer: React.FC<SceneProps> = ({ lt }) => {
  const abs = lt + START.timer, w = 540;
  const sc = 1 + 0.02 * abs + 0.05 * eOut(k01(abs, 0.58, 0.22)) + 0.04 * eOut(k01(abs, 0.88, 0.2));
  return (
    <AbsoluteFill style={{ transform: shake(abs, 0.02, 18, 0.45) }}>
      <Tint c={C.red} />
      <div style={{ position: "absolute", left: center(w), top: 130, transform: `rotate(${-3 + abs * 1.2}deg) scale(${sc})`, transformOrigin: "50% 40%" }}>
        <Phone w={w} glow={C.red}><Screen w={w}><TimerScreen abs={abs} /></Screen></Phone>
      </div>
      <Alarm abs={abs} />
      <Sticker t={abs} at={0.88} x={330} y={300} rot={-8} size={110}>01:59 LEFT!</Sticker>
    </AbsoluteFill>
  );
};
export const jTimerSfx: Cue[] = cues(START.timer, [
  [0.02, "punch", 0.3], [0.08, "notif", 0.4],
  ...Array.from({ length: 15 }, (_, i) => [i * 0.5, i % 2 ? "tock" : "tick", 0.5] as [number, Sfx, number]),
  [0.58, "whoosh", 0.25], [0.88, "pop", 0.45],
]);

// ======================================================================== 2. the trap: one seat left (close-up, other tilt)
export const JSeat: React.FC<SceneProps> = ({ lt }) => {
  const abs = lt + START.seat, w = 660;
  return (
    <AbsoluteFill style={{ transform: shake(abs, 2.32, 12, 0.3) }}>
      <Tint c={C.red} />
      <div style={{ position: "absolute", left: center(w), top: -235, transform: `rotate(${4.5 - lt * 1.2}deg) scale(${1.04 - 0.03 * lt + 0.04 * eOut(k01(abs, 2.32, 0.2))})`, transformOrigin: "60% 45%" }}>
        <Phone w={w} glow={C.red}><Screen w={w}><SeatScreen abs={abs} /></Screen></Phone>
      </div>
      <Alarm abs={abs} />
      <Sticker t={abs} at={2.34} x={540} y={1035} rot={4} size={92} bg={C.yellow} color={C.dark}>ONLY 1 SEAT LEFT!</Sticker>
    </AbsoluteFill>
  );
};
export const jSeatSfx: Cue[] = cues(START.seat, [
  ...Object.values(flipAt).filter((_, j) => j % 2 === 0).map((a) => [a, "click", 0.22] as [number, Sfx, number]),
  [2.34, "pop", 0.45], [2.36, "punch", 0.22],
]);

// ======================================================================== 3. the trap: checkout, +₹199 sneaks in
export const JCheckout: React.FC<SceneProps> = ({ lt }) => {
  const abs = lt + START.checkout, w = 560;
  const z = eio(k01(abs, FEE_HIT, 0.28));
  return (
    <AbsoluteFill style={{ transform: shake(abs, FEE_HIT + 0.05, 16, 0.4) }}>
      <Tint c={C.red} a={0.6 + 0.4 * z} />
      <CheckoutPhone abs={abs} w={w} x={center(w)} y={112} tf={`rotate(${-1.5 + lt * 0.5 - 2 * z}deg) scale(${1 + 0.012 * lt + 0.2 * z})`} />
      <Alarm abs={abs} a={0.5 + 0.5 * z} />
      <Sticker t={abs} at={FEE_HIT + 0.08} x={520} y={420} rot={-7} size={104} pulse={7.28}>+₹199 HIDDEN FEE</Sticker>
    </AbsoluteFill>
  );
};
export const jCheckoutSfx: Cue[] = cues(START.checkout, [
  [3.36, "whoosh", 0.2], [FEE_HIT + 0.05, "buzz", 0.45], [FEE_HIT + 0.08, "pop", 0.4], [5.45, "click", 0.18], [5.6, "click", 0.18], [5.75, "click", 0.18], [7.28, "punch", 0.3],
]);

// ======================================================================== 4. RUKO! -> not an offer -> DARK PATTERN
const Octagon: React.FC<{ w: number }> = ({ w }) => (
  <svg width={w} height={w} viewBox="0 0 100 100" style={{ display: "block" }}><polygon points="29.3,2 70.7,2 98,29.3 98,70.7 70.7,98 29.3,98 2,70.7 2,29.3" fill="#e11d2e" stroke="#fff" strokeWidth={3.5} /></svg>
);
const Palm: React.FC<{ w: number; color?: string }> = ({ w, color = "#fff" }) => (
  <svg width={w} height={w} viewBox="0 0 100 100" fill={color} style={{ display: "block" }}>
    <rect x="27" y="22" width="11" height="40" rx="5.5" /><rect x="40" y="10" width="11" height="50" rx="5.5" /><rect x="53" y="13" width="11" height="47" rx="5.5" /><rect x="66" y="24" width="11" height="38" rx="5.5" />
    <rect x="27" y="44" width="50" height="42" rx="17" /><rect x="13" y="46" width="11" height="32" rx="5.5" transform="rotate(-32 18.5 62)" />
  </svg>
);
const Hook: React.FC<{ len: number }> = ({ len }) => (
  <svg width={240} height={len + 150} viewBox={`0 0 240 ${len + 150}`} style={{ display: "block", overflow: "visible" }}>
    <line x1={120} y1={0} x2={120} y2={len} stroke="rgba(255,255,255,0.6)" strokeWidth={3} />
    <path d={`M120 ${len} L120 ${len + 70} C120 ${len + 138} 52 ${len + 138} 54 ${len + 74}`} fill="none" stroke="#dfe3ee" strokeWidth={13} strokeLinecap="round" />
    <path d={`M54 ${len + 74} L74 ${len + 56}`} stroke="#dfe3ee" strokeWidth={11} strokeLinecap="round" />
    <circle cx={120} cy={len} r={9} fill="none" stroke="#dfe3ee" strokeWidth={6} />
  </svg>
);
const Glitch: React.FC<{ t: number; at: number; size: number; color?: string; children: string }> = ({ t, at, size, color = "#fff", children }) => {
  const { k, s } = slam(t, at, 0.2, 1.8);
  if (k <= 0) return null;
  const j = clamp(1 - (t - at) / 0.5), dx = Math.sin(t * 97) * 16 * j + 4, dy = Math.cos(t * 71) * 5 * j;
  const L = (c: string, x: number, y: number, o: number) => <span style={{ position: "absolute", left: x, top: y, color: c, opacity: o, mixBlendMode: "screen" }}>{children}</span>;
  return (
    <div style={{ position: "relative", fontFamily: DISPLAY, fontSize: size, lineHeight: 1, transform: `scale(${s}) skewX(${Math.sin(t * 61) * 8 * j}deg)`, opacity: clamp(k * 4), whiteSpace: "nowrap" }}>
      <span style={{ visibility: "hidden" }}>{children}</span>
      {L("#ff2a4f", dx, dy, 0.9)}{L("#25e7ff", -dx, -dy, 0.9)}
      <span style={{ position: "absolute", left: 0, top: 0, color, textShadow: "0 10px 40px rgba(0,0,0,0.6)" }}>{children}</span>
    </div>
  );
};
export const JStop: React.FC<SceneProps> = ({ lt }) => {
  const abs = lt + START.stop;
  const ruko = slam(abs, 8.07, 0.24, 2.6), up = eio(k01(abs, 8.72, 0.3)), gone = eio(k01(abs, 10.0, 0.3));
  const offer = k01(abs, 8.86, 0.3), strike = eOut(k01(abs, 9.38, 0.16));
  const hook = eOut(k01(abs, 10.08, 0.6)), sw = Math.sin((abs - 10.08) * 3.2) * 9 * (1 - clamp((abs - 10.08) / 3)) + Math.sin(abs * 1.7) * 2;
  return (
    <AbsoluteFill style={{ transform: `${shake(abs, 8.08, 26, 0.45)} ${shake(abs, 10.77, 18, 0.4)}` }}>
      {/* the checkout, frozen and drained */}
      <CheckoutPhone abs={7.55} w={560} x={center(560)} y={112} touch tf={`rotate(${-0.25 - 2}deg) scale(${1.25 + 0.03 * lt})`} filter={`grayscale(1) brightness(${0.42 - 0.2 * gone}) blur(${1 + 5 * gone}px)`} />
      <AbsoluteFill style={{ background: `rgba(7,6,26,${0.35 + 0.35 * gone})` }} />
      {/* pause bars */}
      <div style={{ position: "absolute", right: 70, top: 120, display: "flex", gap: 14, opacity: 0.7 * (1 - gone) * clamp(lt * 5) }}>{[0, 1].map((i) => <div key={i} style={{ width: 22, height: 74, borderRadius: 6, background: "#fff" }} />)}</div>
      {/* RUKO! */}
      {ruko.k > 0 ? (
        <div style={{ position: "absolute", left: 540, top: 600 - 330 * up, transform: `translate(-50%, -50%) scale(${ruko.s * (1 - 0.52 * up) * (1 - gone)}) rotate(${-4 + 4 * up}deg)`, opacity: clamp(ruko.k * 4) * (1 - gone) }}>
          <div style={{ position: "relative", width: 560, height: 560, filter: "drop-shadow(0 30px 40px rgba(0,0,0,0.5))" }}>
            <Octagon w={560} />
            <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
              <Palm w={230} /><div style={{ fontFamily: DISPLAY, fontSize: 150, color: "#fff", lineHeight: 1, marginTop: -6 }}>RUKO!</div>
            </div>
          </div>
        </div>
      ) : null}
      {/* "ye koi OFFER nahi" */}
      {offer > 0 ? (
        <div style={{ position: "absolute", left: 540, top: 820, transform: `translate(-50%, -50%) rotate(-5deg) scale(${(0.3 + 0.7 * back(offer, 2)) * (1 - gone)}) ${shake(abs, 9.4, 12, 0.3)}`, opacity: clamp(offer * 4) * (1 - gone) }}>
          <div style={{ position: "relative", padding: "6px 70px", background: C.yellow, borderRadius: 28, border: `6px dashed ${C.dark}`, outline: `8px solid ${C.yellow}`, fontFamily: DISPLAY, fontSize: 190, color: C.dark, lineHeight: 1.1, boxShadow: "0 30px 60px rgba(0,0,0,0.5)" }}>
            OFFER
            <div style={{ position: "absolute", left: -40, right: -40, top: "48%", height: 30, borderRadius: 15, background: C.red, transform: `rotate(-9deg) scaleX(${strike})`, transformOrigin: "0 50%", boxShadow: "0 6px 20px rgba(0,0,0,0.4)" }} />
          </div>
          {strike > 0 ? <div style={{ position: "absolute", right: -60, top: -70, ...pop(abs, 9.42, 0.25) }}><Stamp color={C.red} rot={12} size={74}>NAHI!</Stamp></div> : null}
        </div>
      ) : null}
      {/* the hook with its bait */}
      {hook > 0 ? (
        <div style={{ position: "absolute", left: 540 - 120, top: -560 + 380 * hook, transformOrigin: "120px 0", transform: `rotate(${sw}deg)` }}>
          <Hook len={560} />
          <div style={{ position: "absolute", left: 6, top: 560 + 118, transform: `rotate(${-sw * 1.5 - 8}deg)`, transformOrigin: "50% 0" }}>
            <div style={{ padding: "8px 26px", background: C.red, color: "#fff", fontFamily: DISPLAY, fontSize: 64, borderRadius: 14, border: "5px solid #fff", whiteSpace: "nowrap", boxShadow: "0 16px 30px rgba(0,0,0,0.45)" }}>SALE</div>
          </div>
        </div>
      ) : null}
      <AbsoluteFill style={{ display: "flex", flexDirection: "column", alignItems: "center", paddingTop: 700 }}>
        <Glitch t={abs} at={10.76} size={250}>DARK</Glitch>
        <div style={{ height: 6 }} />
        <Glitch t={abs} at={11.04} size={210} color={C.red}>PATTERN</Glitch>
      </AbsoluteFill>
      {/* glitch slices */}
      {abs > 10.76 && abs < 11.3 ? [0, 1, 2].map((i) => {
        const y = (Math.floor(abs * 30) * 173 + i * 401) % 1300 + 300;
        return <div key={i} style={{ position: "absolute", left: 0, right: 0, top: y, height: 18 + i * 10, background: i % 2 ? "#25e7ff33" : "#ff2a4f40", transform: `translateX(${Math.sin(abs * 90 + i) * 60}px)` }} />;
      }) : null}
    </AbsoluteFill>
  );
};
export const jStopSfx: Cue[] = cues(START.stop, [
  [8.07, "boom", 0.42], [8.08, "punch", 0.38], [8.88, "pop", 0.38], [9.38, "punch", 0.3], [9.42, "stamp", 0.35],
  [10.0, "whoosh", 0.25], [10.1, "whoosh", 0.18], [10.76, "glitch", 0.38], [10.77, "boom", 0.4], [11.04, "glitch", 0.3], [11.05, "punch", 0.3],
]);

// ======================================================================== 5. three dark patterns -> ILLEGAL
const Cart: React.FC<{ t: number }> = ({ t }) => {
  const drop = eOut(k01(t, 15.2, 0.35)), badge = k01(t, 15.5, 0.25);
  return (
    <div style={{ position: "relative", width: 130, height: 120 }}>
      <svg width={130} height={120} viewBox="0 0 130 120" style={{ position: "absolute", left: 0, top: 0 }}>
        <path d="M6 18h18l14 58h62l12-42H30" fill="none" stroke="#fff" strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" />
        <circle cx={46} cy={98} r={9} fill="#fff" /><circle cx={92} cy={98} r={9} fill="#fff" />
      </svg>
      {t > 15.2 ? <div style={{ position: "absolute", left: 56, top: -50 + 82 * drop, width: 34, height: 30, borderRadius: 6, background: C.yellow, border: "3px solid #a86f00" }} /> : null}
      {badge > 0 ? <div style={{ position: "absolute", right: -16, top: -18, ...pop(t, 15.5, 0.25), width: 50, height: 50, borderRadius: 25, background: C.red, color: "#fff", fontFamily: HEAVY, fontWeight: 900, fontSize: 24, display: "flex", alignItems: "center", justifyContent: "center", border: "3px solid #fff" }}>+1</div> : null}
    </div>
  );
};
const PatCard: React.FC<{ t: number; at: number; y: number; color: string; title: string; sub: string; icon: React.ReactNode; dim: number }> = ({ t, at, y, color, title, sub, icon, dim }) => {
  const k = eOut(k01(t, at, 0.38));
  if (k <= 0) return null;
  return (
    <div style={{ position: "absolute", left: 60, top: y, width: 960, height: 222, transform: `translateX(${(1 - k) * 760}px) rotate(${(1 - k) * 8}deg) scale(${1 + 0.06 * Math.sin(clamp((t - at) / 0.4) * Math.PI)})`, opacity: k, filter: `saturate(${1 - 0.6 * dim}) brightness(${1 - 0.35 * dim})` }}>
      <Glass style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", gap: 32, padding: "0 32px", boxSizing: "border-box", border: `2px solid ${color}88` }}>
        <div style={{ width: 166, height: 166, borderRadius: 30, background: `${color}26`, border: `3px solid ${color}`, display: "flex", alignItems: "center", justifyContent: "center", boxShadow: `0 0 34px ${color}55`, flexShrink: 0 }}>{icon}</div>
        <div>
          <div style={{ fontFamily: DISPLAY, fontSize: 88, color: "#fff", lineHeight: 1 }}>{title}</div>
          <div style={{ fontFamily: HEAVY, fontWeight: 600, fontSize: 31, color: C.sub, marginTop: 10 }}>{sub}</div>
        </div>
      </Glass>
    </div>
  );
};
export const JThree: React.FC<SceneProps> = ({ lt }) => {
  const abs = lt + START.three;
  const st = slam(abs, 16.92, 0.2, 2.6), dim = k01(abs, 16.92, 0.2);
  const fake = abs < 12.0 ? "01:59" : ["00:03", "00:02", "00:01", "01:59", "01:59"][Math.floor((abs - 12.0) / 0.32) % 5];
  return (
    <AbsoluteFill style={{ transform: shake(abs, 16.94, 26, 0.45) }}>
      <Tint c={C.red} a={0.6} />
      <div style={{ position: "absolute", left: 0, right: 0, top: 150, display: "flex", justifyContent: "center", alignItems: "center", gap: 18, ...rise(lt, 0.05, 0.35) }}>
        <div style={{ fontFamily: DISPLAY, fontSize: 64, letterSpacing: 4, color: C.red }}>DARK PATTERNS</div>
      </div>
      <PatCard t={abs} at={11.8} y={280} color={C.red} title="FAKE TIMER" sub="Nakli countdown, jaldi ka dabaav" dim={dim}
        icon={<div style={{ fontFamily: MONO, fontWeight: 800, fontSize: 40, color: C.red, background: "#000", padding: "10px 10px", borderRadius: 12, border: `2px solid ${C.red}` }}>{fake}</div>} />
      <PatCard t={abs} at={13.06} y={540} color={C.orange} title="HIDDEN FEES" sub="Checkout par chhupe charges" dim={dim}
        icon={<div style={{ position: "relative" }}><div style={{ fontFamily: HEAVY, fontWeight: 900, fontSize: 104, color: C.orange, lineHeight: 1 }}>₹</div>
          <div style={{ position: "absolute", right: -44, bottom: -8, background: C.red, color: "#fff", fontFamily: HEAVY, fontWeight: 900, fontSize: 22, padding: "2px 8px", borderRadius: 8 }}>+199</div></div>} />
      <PatCard t={abs} at={14.1} y={800} color={C.yellow} title="BASKET SNEAKING" sub="Bina pooche cart mein extra item" dim={dim} icon={<Cart t={abs} />} />
      {st.k > 0 ? (
        <div style={{ position: "absolute", left: 540, top: 660, transform: `translate(-50%, -50%) scale(${st.s})`, opacity: clamp(st.k * 4) }}>
          <Stamp color={C.red} rot={-11} size={200} style={{ background: "rgba(40,4,12,0.82)", boxShadow: `0 0 80px ${C.red}99, 0 30px 60px rgba(0,0,0,0.6)` }}>ILLEGAL</Stamp>
        </div>
      ) : null}
      <div style={{ position: "absolute", left: 0, right: 0, top: 1080, display: "flex", justifyContent: "center", ...rise(abs, 17.15, 0.35, 30) }}>
        <div style={{ padding: "12px 30px", borderRadius: 999, background: "rgba(20,16,31,0.85)", border: `2px solid ${C.line}`, color: "#fff", fontFamily: HEAVY, fontWeight: 700, fontSize: 30 }}>
          Bharat: CCPA Dark Patterns Guidelines, 2023
        </div>
      </div>
    </AbsoluteFill>
  );
};
export const jThreeSfx: Cue[] = cues(START.three, [
  [11.8, "whoosh", 0.3], [11.84, "pop", 0.35], [13.06, "whoosh", 0.3], [13.1, "pop", 0.35], [14.1, "whoosh", 0.3], [14.14, "pop", 0.35],
  [15.24, "click", 0.4], [15.5, "pop", 0.35], [16.92, "stamp", 0.6], [16.93, "boom", 0.4], [17.15, "pop", 0.22],
]);

// ======================================================================== 6. next time: take a screenshot
const Browser: React.FC<{ t: number }> = ({ t }) => (
  <div style={{ width: 460, height: 430, borderRadius: 26, overflow: "hidden", background: "#fff", boxShadow: "0 30px 60px rgba(0,0,0,0.5)", fontFamily: HEAVY, color: A.ink }}>
    <div style={{ height: 52, background: "#e9ebf2", display: "flex", alignItems: "center", gap: 10, padding: "0 18px" }}>
      {["#ff5f57", "#febc2e", "#28c840"].map((c) => <div key={c} style={{ width: 14, height: 14, borderRadius: 7, background: c }} />)}
      <div style={{ flex: 1, height: 26, borderRadius: 13, background: "#fff", marginLeft: 10 }} />
    </div>
    <div style={{ background: A.red, color: "#fff", fontWeight: 800, fontSize: 24, padding: "10px 0", textAlign: "center" }}>SALE ENDS IN {mmss(59 - Math.floor(Math.max(0, t - 19.1) * 2) % 60)}</div>
    <div style={{ display: "flex", gap: 18, padding: 20 }}>
      <div style={{ width: 150, height: 150, borderRadius: 16, background: "linear-gradient(135deg, #c7d2fe, #fbcfe8)" }} />
      <div style={{ flex: 1 }}>
        <div style={{ height: 18, borderRadius: 9, background: "#e3e5ee", width: "90%" }} /><div style={{ height: 18, borderRadius: 9, background: "#e3e5ee", width: "60%", marginTop: 12 }} />
        <div style={{ color: A.red, fontWeight: 800, fontSize: 22, marginTop: 18 }}>Sirf 2 bache!</div>
        <div style={{ fontWeight: 900, fontSize: 30, marginTop: 4 }}>₹499</div>
      </div>
    </div>
    <div style={{ margin: "0 20px", height: 58, borderRadius: 14, background: A.red, color: "#fff", fontWeight: 800, fontSize: 24, display: "flex", alignItems: "center", justifyContent: "center" }}>BUY NOW</div>
  </div>
);
const Bang: React.FC<{ t: number; at: number }> = ({ t, at }) => (
  <div style={{ width: 84, height: 84, borderRadius: 42, background: C.red, border: "5px solid #fff", color: "#fff", fontFamily: DISPLAY, fontSize: 60, display: "flex", alignItems: "center", justifyContent: "center", ...pop(t, at, 0.3), boxShadow: `0 0 30px ${C.red}` }}>!</div>
);
export const JShot: React.FC<SceneProps> = ({ lt }) => {
  const abs = lt + START.shot, SH_T = 20.55;
  const ph = k01(abs, 18.75, 0.35), web = k01(abs, 19.12, 0.35), webOut = eio(k01(abs, 20.3, 0.3));
  const flash = Math.sin(clamp((abs - SH_T) / 0.3) * Math.PI), cap = eOut(k01(abs, SH_T, 0.3));
  const alarm = abs > 19.6 && abs < SH_T ? 0.5 + 0.5 * Math.sin(abs * 18) : 0;
  return (
    <AbsoluteFill>
      <Tint c={C.orange} a={0.5} />
      <div style={{ position: "absolute", left: 0, right: 0, top: 140, textAlign: "center", fontFamily: DISPLAY, fontSize: 130, color: C.yellow, lineHeight: 1, ...pop(abs, 17.93, 0.35), textShadow: "0 10px 30px rgba(0,0,0,0.5)" }}>AGLI BAAR...</div>
      {/* the app */}
      {ph > 0 ? (
        <div style={{ position: "absolute", left: 110 + 60 * cap, top: 340, transform: `rotate(${(-6 + 6 * cap) * (1 - 0)}deg) scale(${(0.4 + 0.6 * back(ph, 1.6)) * (1 - 0.06 * cap)})`, opacity: clamp(ph * 4) }}>
          <div style={{ position: "relative" }}>
            <div style={{ boxShadow: `0 0 0 ${6 * alarm}px ${C.red}`, borderRadius: 56 }}>
              <Phone w={390} glow={C.red}><Screen w={390}><CheckoutScreen abs={7.55} /></Screen>
                <div style={{ position: "absolute", inset: 0, background: "#fff", opacity: flash }} />
              </Phone>
            </div>
            {/* screenshot corners */}
            {cap > 0 ? [0, 1, 2, 3].map((i) => {
              const sx = i % 2 ? 1 : -1, sy = i < 2 ? -1 : 1, o = 30 * (1 - cap);
              return <div key={i} style={{ position: "absolute", left: i % 2 ? undefined : -18 - o, right: i % 2 ? -18 - o : undefined, top: i < 2 ? -18 - o : undefined, bottom: i < 2 ? undefined : -18 - o, width: 70, height: 70,
                borderLeft: sx < 0 ? `8px solid ${C.yellow}` : undefined, borderRight: sx > 0 ? `8px solid ${C.yellow}` : undefined, borderTop: sy < 0 ? `8px solid ${C.yellow}` : undefined, borderBottom: sy > 0 ? `8px solid ${C.yellow}` : undefined, borderRadius: 10, opacity: cap }} />;
            }) : null}
            <div style={{ position: "absolute", right: -30, top: -30 }}><Bang t={abs} at={19.6} /></div>
          </div>
        </div>
      ) : null}
      {/* the website */}
      {web > 0 && webOut < 1 ? (
        <div style={{ position: "absolute", left: 560 + 600 * webOut, top: 560, transform: `rotate(5deg) scale(${0.4 + 0.6 * back(web, 1.6)})`, opacity: clamp(web * 4), transformOrigin: "0 50%" }}>
          <div style={{ boxShadow: `0 0 0 ${6 * alarm}px ${C.red}`, borderRadius: 26 }}><Browser t={abs} /></div>
          <div style={{ position: "absolute", right: -26, top: -30 }}><Bang t={abs} at={19.66} /></div>
        </div>
      ) : null}
      {/* step 1 */}
      {cap > 0 ? (
        <div style={{ position: "absolute", left: 600, top: 520, ...pop(abs, SH_T + 0.08, 0.35), transformOrigin: "0 50%" }}>
          <div style={{ width: 120, height: 120, borderRadius: 60, background: C.yellow, color: C.dark, fontFamily: DISPLAY, fontSize: 84, display: "flex", alignItems: "center", justifyContent: "center", boxShadow: `0 0 40px ${C.yellow}88` }}>1</div>
          <div style={{ fontFamily: DISPLAY, fontSize: 100, color: "#fff", lineHeight: 1.02, marginTop: 24 }}>TAKE<br />SCREEN-<br />SHOT</div>
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 20, color: C.yellow, fontFamily: HEAVY, fontWeight: 700, fontSize: 30 }}><Icon name="camera" size={40} color={C.yellow} sw={2.4} /> Saboot rakho</div>
        </div>
      ) : null}
    </AbsoluteFill>
  );
};
export const jShotSfx: Cue[] = cues(START.shot, [[17.95, "pop", 0.35], [18.77, "pop", 0.35], [19.13, "pop", 0.35], [19.6, "buzz", 0.25], [20.3, "whoosh", 0.25], [20.55, "shutter", 0.6], [20.65, "pop", 0.3]]);

// ======================================================================== 7. call 1915 -> file on e-Jagriti
const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "*", "0", "#"];
const PRESS: [string, number][] = [["1", 22.57], ["9", 22.93], ["1", 23.17], ["5", 23.37]];
const CALL = 23.69, FORM = 24.18, FILE = 26.11;
const StepRow: React.FC<{ n: number; y: number; title: string; sub?: string; on: number; done: number; t: number }> = ({ n, y, title, sub, on, done, t }) => (
  <div style={{ position: "absolute", left: 70, right: 70, top: y, height: 104, borderRadius: 26, display: "flex", alignItems: "center", gap: 24, padding: "0 26px", boxSizing: "border-box",
    background: on > 0.5 && done < 1 ? "rgba(255,216,77,0.14)" : "rgba(255,255,255,0.05)", border: `3px solid ${on > 0.5 && done < 1 ? C.yellow : "rgba(255,255,255,0.12)"}`, opacity: 0.45 + 0.55 * Math.max(on, done),
    transform: `scale(${1 + 0.04 * Math.sin(clamp(on) * Math.PI)})` }}>
    {done > 0 ? <div style={{ transform: `scale(${back(done, 2)})` }}><Check size={64} /></div> :
      <div style={{ width: 64, height: 64, borderRadius: 32, background: on > 0.5 ? C.yellow : "rgba(255,255,255,0.15)", color: C.dark, fontFamily: DISPLAY, fontSize: 40, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{n}</div>}
    <div style={{ lineHeight: 1.05 }}>
      <div style={{ fontFamily: DISPLAY, fontSize: 52, color: "#fff" }}>{title}</div>
      {sub ? <div style={{ fontFamily: HEAVY, fontWeight: 600, fontSize: 24, color: C.sub, marginTop: 4 }}>{sub}</div> : null}
    </div>
  </div>
);
const Field: React.FC<{ label: string; value: string; caret: boolean; children?: React.ReactNode }> = ({ label, value, caret, children }) => (
  <div style={{ marginTop: 18 }}>
    <div style={{ fontWeight: 700, fontSize: 24, color: A.sub }}>{label}</div>
    <div style={{ marginTop: 6, height: 66, borderRadius: 14, border: `2.5px solid ${caret ? A.blue : A.line}`, background: "#f7f8fc", display: "flex", alignItems: "center", padding: "0 18px", fontWeight: 700, fontSize: 27, color: A.ink, gap: 10 }}>
      {children ?? <>{value}{caret ? <span style={{ width: 3, height: 32, background: A.blue }} /> : null}</>}
    </div>
  </div>
);
export const JSteps: React.FC<SceneProps> = ({ lt }) => {
  const abs = lt + START.steps;
  const sw = eio(k01(abs, FORM, 0.4)), called = k01(abs, CALL, 0.2), filed = k01(abs, FILE + 0.08, 0.25);
  const digits = PRESS.filter(([, a]) => abs >= a).map(([d]) => d).join("");
  const lit = (k: string) => PRESS.some(([d, a]) => d === k && abs >= a && abs < a + 0.22);
  const f1 = "Bus ticket app", f2 = "Hidden fee ₹199 (dark pattern)";
  return (
    <AbsoluteFill>
      <Tint c={C.green} a={0.6} />
      <StepRow t={abs} n={1} y={130} title="Take Screenshot" on={1} done={1} />
      <StepRow t={abs} n={2} y={250} title="Call 1915" sub="National Consumer Helpline" on={k01(abs, 21.35, 0.3)} done={k01(abs, FORM, 0.25)} />
      <StepRow t={abs} n={3} y={370} title="File on e-Jagriti" sub="Online complaint" on={k01(abs, FORM + 0.1, 0.3)} done={filed} />
      {/* main card */}
      <div style={{ position: "absolute", left: 110, top: 510, width: 860, height: 730, borderRadius: 40, overflow: "hidden", background: "#fff", boxShadow: "0 40px 80px rgba(0,0,0,0.5)", fontFamily: HEAVY, color: A.ink, ...rise(lt, 0.05, 0.4, 60) }}>
        {/* dialer */}
        <div style={{ position: "absolute", inset: 0, transform: `translateX(${-900 * sw}px)`, display: "flex", flexDirection: "column", alignItems: "center", paddingTop: 30 }}>
          <div style={{ fontWeight: 800, fontSize: 30, color: called > 0 ? A.green : A.sub }}>{called > 0 ? "Calling..." : "National Consumer Helpline"}</div>
          <div style={{ fontFamily: DISPLAY, fontSize: 104, letterSpacing: 14, height: 120, lineHeight: "120px", marginTop: 6, color: A.ink }}>{digits || " "}</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 150px)", gap: "14px 26px", marginTop: 6 }}>
            {KEYS.map((k) => (
              <div key={k} style={{ height: 82, borderRadius: 41, background: lit(k) ? A.blue : "#eef0f6", color: lit(k) ? "#fff" : A.ink, fontWeight: 700, fontSize: 40, display: "flex", alignItems: "center", justifyContent: "center", transform: `scale(${lit(k) ? 1.08 : 1})` }}>{k}</div>
            ))}
          </div>
          <div style={{ position: "relative", marginTop: 22, width: 104, height: 104 }}>
            {called > 0 ? [0, 1].map((i) => { const r = ((abs - CALL) * 1.4 + i * 0.5) % 1; return <div key={i} style={{ position: "absolute", left: 52 - 52 * (1 + r), top: 52 - 52 * (1 + r), width: 104 * (1 + r), height: 104 * (1 + r), borderRadius: "50%", border: `4px solid ${A.green}`, opacity: 1 - r }} />; }) : null}
            <div style={{ position: "absolute", inset: 0, borderRadius: 52, background: A.green, display: "flex", alignItems: "center", justifyContent: "center", transform: `scale(${1 - 0.12 * Math.sin(clamp((abs - CALL + 0.1) / 0.25) * Math.PI)})` }}>
              <svg width={50} height={50} viewBox="0 0 24 24"><path d="M6.6 10.8a15.1 15.1 0 006.6 6.6l2.2-2.2a1 1 0 011-.25 11.4 11.4 0 003.6.57 1 1 0 011 1V20a1 1 0 01-1 1A17 17 0 013 4a1 1 0 011-1h3.5a1 1 0 011 1c0 1.25.2 2.45.57 3.57a1 1 0 01-.25 1z" fill="#fff" /></svg>
            </div>
          </div>
        </div>
        {/* e-Jagriti form */}
        <div style={{ position: "absolute", inset: 0, transform: `translateX(${900 * (1 - sw)}px)`, padding: "34px 44px", boxSizing: "border-box" }}>
          <div style={{ fontFamily: DISPLAY, fontSize: 76, color: A.blue, lineHeight: 1 }}>e-Jagriti</div>
          <div style={{ fontWeight: 700, fontSize: 26, color: A.sub, marginTop: 4 }}>Online Consumer Complaint</div>
          <Field label="Company / App" value={typed(f1, abs, 24.5, 26)} caret={abs > 24.5 && abs < 24.5 + f1.length / 26} />
          <Field label="Problem" value={typed(f2, abs, 25.0, 34)} caret={abs > 25.0 && abs < 25.0 + f2.length / 34} />
          <Field label="Proof" value="" caret={false}>
            {abs > 25.62 ? <div style={{ display: "flex", alignItems: "center", gap: 10, background: "#e8edff", color: A.blue, borderRadius: 10, padding: "4px 14px", ...pop(abs, 25.62, 0.25) }}><Icon name="camera" size={30} color={A.blue} sw={2.2} /> screenshot.png</div> : <span style={{ color: "#a9adbd" }}>Attach</span>}
          </Field>
          <div style={{ marginTop: 28, height: 84, borderRadius: 20, background: filed > 0 ? A.green : A.blue, color: "#fff", fontWeight: 900, fontSize: 32, display: "flex", alignItems: "center", justifyContent: "center", gap: 14, letterSpacing: 1,
            transform: `scale(${1 - 0.06 * Math.sin(clamp((abs - FILE + 0.05) / 0.2) * Math.PI) + 0.05 * Math.sin(clamp((abs - FILE - 0.1) / 0.3) * Math.PI)})` }}>
            {filed > 0 ? <><Check size={50} bg="rgba(255,255,255,0.25)" /> COMPLAINT FILED</> : "FILE COMPLAINT"}
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
export const jStepsSfx: Cue[] = cues(START.steps, [
  [21.35, "pop", 0.3], ...PRESS.map(([d, a]) => [a, (`dtmf${d}`) as Sfx, 0.4] as [number, Sfx, number]), [CALL, "click", 0.4], [CALL + 0.08, "ring", 0.22],
  [FORM, "ding", 0.28], [FORM - 0.04, "whoosh", 0.25], [24.5, "typing", 0.26, 0.55], [25.0, "typing", 0.26, 0.9], [25.62, "pop", 0.3], [FILE, "click", 0.45], [FILE + 0.1, "success", 0.45], [FILE + 0.12, "sparkle", 0.22],
]);

// ======================================================================== 8. jaldi mein mat phanso -> JAGO GRAHAK JAGO
const Eye: React.FC<{ w: number; open: number }> = ({ w, open }) => (
  <svg width={w} height={w * 0.56} viewBox="0 0 100 56" style={{ display: "block", overflow: "visible" }}>
    <defs><clipPath id="eyeclip"><path d={`M4 28 Q50 ${28 - 26 * open} 96 28 Q50 ${28 + 26 * open} 4 28 Z`} /></clipPath></defs>
    <path d={`M4 28 Q50 ${28 - 26 * open} 96 28 Q50 ${28 + 26 * open} 4 28 Z`} fill="#fff" />
    <g clipPath="url(#eyeclip)"><circle cx={50} cy={28} r={15} fill={SAFFRON} /><circle cx={50} cy={28} r={7.5} fill="#1a1030" /><circle cx={54} cy={24} r={3} fill="#fff" /></g>
    <path d={`M4 28 Q50 ${28 - 26 * open} 96 28`} fill="none" stroke="#fff" strokeWidth={3.5} strokeLinecap="round" />
  </svg>
);
export const JEnd: React.FC<SceneProps> = ({ lt }) => {
  const abs = lt + START.end;
  const tm = k01(abs, 26.88, 0.3), x = eOut(k01(abs, 27.36, 0.18)), outT = eio(k01(abs, 27.82, 0.25));
  const sun = eOut(k01(abs, 28.02, 0.5)), eye = eio(k01(abs, 28.05, 0.35));
  const W = (at: number) => slam(abs, at, 0.2, 2.2);
  const words: [string, number, string][] = [["JAGO", 28.07, SAFFRON], ["GRAHAK", 28.48, "#fff"], ["JAGO", 28.76, GREEN_IN]];
  return (
    <AbsoluteFill style={{ transform: `${shake(abs, 28.08, 12, 0.3)} ${shake(abs, 28.77, 12, 0.3)}` }}>
      <Tint c={C.red} a={1 - sun} />
      {/* sunrise rays */}
      <AbsoluteFill style={{ opacity: 0.55 * sun, background: `repeating-conic-gradient(from ${abs * 14}deg at 50% 30%, ${SAFFRON}55 0deg 7deg, transparent 7deg 18deg)`,
        maskImage: "radial-gradient(circle at 50% 30%, black 0%, black 30%, transparent 70%)", WebkitMaskImage: "radial-gradient(circle at 50% 30%, black 0%, black 30%, transparent 70%)" }} />
      <AbsoluteFill style={{ opacity: sun, background: `radial-gradient(circle at 50% 30%, ${SAFFRON}55 0%, transparent 45%)` }} />
      {/* fake timer gets crossed out */}
      {tm > 0 && outT < 1 ? (
        <div style={{ position: "absolute", left: 540, top: 560, transform: `translate(-50%, -50%) scale(${(0.3 + 0.7 * back(tm, 1.8)) * (1 - outT)}) rotate(${-3 + 6 * outT}deg)`, opacity: clamp(tm * 4) * (1 - outT) }}>
          <div style={{ position: "relative", padding: "20px 50px", borderRadius: 34, background: "#000", border: `6px solid ${C.red}`, boxShadow: `0 0 60px ${C.red}88`, fontFamily: MONO, fontWeight: 800, fontSize: 210, color: C.red, lineHeight: 1 }}>
            01:59
            {[45, -45].map((r, i) => <div key={i} style={{ position: "absolute", left: "50%", top: "50%", width: 760, height: 40, marginLeft: -380, marginTop: -20, borderRadius: 20, background: "#fff", boxShadow: `0 0 0 6px ${C.red}`, transform: `rotate(${r}deg) scaleX(${eOut(clamp(x * 2 - i))})` }} />)}
          </div>
          {x > 0 ? <div style={{ position: "absolute", left: 0, right: 0, top: 330, display: "flex", justifyContent: "center" }}><div style={pop(abs, 27.46, 0.25)}><Stamp color={C.yellow} rot={-4} size={96}>MAT PHANSO!</Stamp></div></div> : null}
        </div>
      ) : null}
      {/* the eye opens */}
      {eye > 0 ? <div style={{ position: "absolute", left: 540 - 170, top: 190, transform: `scale(${0.6 + 0.4 * eOut(eye)})`, opacity: clamp(eye * 3) }}><Eye w={340} open={eye} /></div> : null}
      {words.map(([w, at, c], i) => {
        const { k, s } = W(at);
        if (k <= 0) return null;
        return <div key={i} style={{ position: "absolute", left: 0, right: 0, top: 410 + i * 250, textAlign: "center", fontFamily: DISPLAY, fontSize: 250, lineHeight: 1, color: c, transform: `scale(${s})`, opacity: clamp(k * 4),
          textShadow: `0 12px 0 rgba(0,0,0,0.35), 0 0 60px ${c}66` }}>{w}</div>;
      })}
      <div style={{ position: "absolute", left: 0, right: 0, top: 1250, display: "flex", justifyContent: "center", gap: 22, ...rise(abs, 29.0, 0.3, 30) }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "14px 28px", borderRadius: 999, background: "rgba(20,16,31,0.88)", border: `3px solid ${GREEN_IN}`, color: "#fff", fontFamily: HEAVY, fontWeight: 800, fontSize: 34 }}>Helpline 1915</div>
        <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "14px 28px", borderRadius: 999, background: "rgba(20,16,31,0.88)", border: `3px solid ${SAFFRON}`, color: "#fff", fontFamily: HEAVY, fontWeight: 800, fontSize: 34 }}>e-Jagriti</div>
      </div>
    </AbsoluteFill>
  );
};
export const jEndSfx: Cue[] = cues(START.end, [
  [26.9, "pop", 0.35], [27.36, "punch", 0.35], [27.46, "stamp", 0.35], [27.82, "whoosh", 0.25], [28.0, "sparkle", 0.25],
  [28.07, "boom", 0.42], [28.48, "punch", 0.32], [28.76, "boom", 0.42], [28.78, "sparkle", 0.25], [29.0, "pop", 0.25],
]);

export const JAGO_SCENES: Record<string, { C: React.FC<SceneProps>; sfx: Cue[] }> = {
  jtimer: { C: JTimer, sfx: jTimerSfx }, jseat: { C: JSeat, sfx: jSeatSfx }, jcheckout: { C: JCheckout, sfx: jCheckoutSfx }, jstop: { C: JStop, sfx: jStopSfx },
  jthree: { C: JThree, sfx: jThreeSfx }, jshot: { C: JShot, sfx: jShotSfx }, jsteps: { C: JSteps, sfx: jStepsSfx }, jend: { C: JEnd, sfx: jEndSfx },
};
