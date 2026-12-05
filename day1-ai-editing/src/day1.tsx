import React from "react";
import { AbsoluteFill } from "remotion";
import { C, Chip, DISPLAY, Glass, HEAVY, Icon, MONO, Phone, ReelScreen, Stamp, back, clamp, eOut, eio, k01, pop, rise, typed } from "./ui";

// "100 Days of AI Video Editing" - Day 1 (series intro). Our own visuals, timed to the voice-over (Whisper word times).
// Each scene gets lt = seconds since its own start; A(...) converts an absolute VO time to scene time.
type SceneProps = { lt: number; d: number; handle: string };
type Sfx = "click" | "pop" | "ding" | "typing" | "whoosh" | "boom" | "sparkle" | "shutter" | "punch" | "glitch" | "riser";
type Cue = { at: number; sfx: Sfx; vol?: number; dur?: number };

// scene starts (s); script.json uses the same numbers
export const START = { day: 0, slow: 2.15, nolaptop: 8.15, zeropro: 12.25, map1: 16.05, map2: 22.05, money: 30.4, daily: 34.2, prompt: 37.45, chai: 39.95, cta: 44.95 };

// ------------------------------------------------------------------ helpers
const Abs: React.FC<{ x: number; y: number; w?: number; h?: number; style?: React.CSSProperties; children?: React.ReactNode }> = ({ x, y, w, h, style, children }) => (
  <div style={{ position: "absolute", left: x, top: y, width: w, height: h, ...style }}>{children}</div>
);
const center = (w: number) => 540 - w / 2;
const shake = (lt: number, at: number, amp = 14, d = 0.35) => { const x = (lt - at) / d; if (x < 0 || x > 1) return "none"; const a = amp * (1 - x); return `translate(${Math.sin(x * 48) * a}px, ${Math.cos(x * 37) * a * 0.6}px)`; };
const gradText = (a: string, b: string, c?: string): React.CSSProperties => ({ background: `linear-gradient(175deg, ${a}, ${b}${c ? `, ${c}` : ""})`, WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" });
const Tap: React.FC<{ lt: number; at: number; x: number; y: number }> = ({ lt, at, x, y }) => {
  const k = k01(lt, at, 0.45);
  if (lt < at - 0.25 || k >= 1) return null;
  const pre = clamp((lt - (at - 0.25)) / 0.25);
  return (
    <>
      <div style={{ position: "absolute", left: x - 22, top: y - 22, width: 44, height: 44, borderRadius: 22, background: "rgba(255,255,255,0.85)", opacity: lt < at ? pre : 1 - k, transform: `scale(${lt < at ? 1.3 - 0.3 * pre : 1 - 0.3 * k})` }} />
      {lt >= at ? <div style={{ position: "absolute", left: x - 70, top: y - 70, width: 140, height: 140, borderRadius: 70, border: "4px solid #fff", opacity: 1 - k, transform: `scale(${0.3 + 0.9 * eOut(k)})` }} /> : null}
    </>
  );
};
// a burst of confetti / coins from (cx, cy) starting at `at`
const Burst: React.FC<{ lt: number; at: number; cx: number; cy: number; n?: number; r?: number; coins?: boolean }> = ({ lt, at, cx, cy, n = 24, r = 440, coins = false }) => (
  <>
    {Array.from({ length: n }, (_, i) => {
      const k = k01(lt, at + (i % 5) * 0.03, 1.2);
      if (k <= 0 || k >= 1) return null;
      const a = (i / n) * Math.PI * 2 + 0.3, rr = (0.55 + 0.45 * ((i * 7) % 5) / 4) * r * eOut(k);
      const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr * 0.75 + k * k * 260;
      if (coins) return (
        <div key={i} style={{ position: "absolute", left: x - 30, top: y - 30, width: 60, height: 60, borderRadius: 30, background: `radial-gradient(circle at 35% 30%, #fff6c0, ${C.yellow} 40%, #c98a00)`, border: "4px solid #a86f00",
          display: "flex", alignItems: "center", justifyContent: "center", fontFamily: HEAVY, fontWeight: 900, fontSize: 32, color: "#7a4c00", opacity: 1 - k * k, transform: `rotateY(${k * 720 + i * 40}deg)` }}>₹</div>
      );
      return <div key={i} style={{ position: "absolute", left: x, top: y, width: 18, height: 18, borderRadius: i % 2 ? 9 : 3, background: [C.yellow, C.pink, C.violet, C.green][i % 4], opacity: 1 - k, transform: `rotate(${k * 400 + i * 30}deg)` }} />;
    })}
  </>
);
const Crown: React.FC<{ w: number; color?: string }> = ({ w, color = C.yellow }) => (
  <svg width={w} height={w * 0.62} viewBox="0 0 100 62"><path d="M6 56 L2 14 L28 34 L50 4 L72 34 L98 14 L94 56 Z" fill={color} stroke="#a86f00" strokeWidth={3} strokeLinejoin="round" /><circle cx="50" cy="40" r="6" fill={C.pink} /><circle cx="24" cy="44" r="4.5" fill={C.violet} /><circle cx="76" cy="44" r="4.5" fill={C.violet} /></svg>
);
// clay cup (kulhad); steam when hot
const Kulhad: React.FC<{ w: number; lt: number; hot?: boolean; empty?: boolean }> = ({ w, lt, hot = false, empty = false }) => (
  <svg width={w} height={w * 1.25} viewBox="0 0 80 100" style={{ overflow: "visible" }}>
    {hot ? [0, 1, 2].map((i) => {
      const s = (lt * 0.8 + i * 0.33) % 1;
      return <path key={i} d={`M${28 + i * 12} 30 C ${22 + i * 12} 20, ${36 + i * 12} 14, ${28 + i * 12} 2`} fill="none" stroke="#fff" strokeWidth={4} strokeLinecap="round" opacity={0.6 * Math.sin(s * Math.PI)} transform={`translate(0 ${-s * 14})`} />;
    }) : null}
    <path d="M6 34 L74 34 L64 96 Q40 100 16 96 Z" fill="#b5532a" />
    <path d="M10 52 L70 52 L68 60 L12 60 Z" fill="#d9774a" opacity={0.7} />
    <ellipse cx="40" cy="34" rx="34" ry="8" fill="#8a3a1a" />
    <ellipse cx="40" cy="35" rx="29" ry="5.5" fill={empty ? "#5a2410" : "#c98a4a"} />
  </svg>
);

// ======================================================================== 1. DAY 1 (hook)
const Digit: React.FC<{ ch: string }> = ({ ch }) => (
  <div style={{ fontFamily: DISPLAY, fontSize: 420, lineHeight: "430px", height: 430, ...gradText(C.yellow, C.orange, C.pink) }}>{ch}</div>
);
export const DayOne: React.FC<SceneProps> = ({ lt }) => {
  const cam = eio(clamp((lt + 0.3) / 3));
  const roll = back(k01(lt, 0.34, 0.3), 1.3);
  return (
    <AbsoluteFill style={{ perspective: 1500 }}>
      <div style={{ position: "absolute", left: 540, top: 960, transformStyle: "preserve-3d", transform: `translate(-50%, -50%) rotateX(${26 - cam * 6}deg) rotateZ(12deg) translateZ(${-420 + cam * 170}px)` }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 230px)", gap: 30 }}>
          {Array.from({ length: 16 }, (_, i) => (
            <div key={i} style={{ transform: `translateY(${i % 2 ? 80 : 0}px)`, opacity: clamp((lt + 0.5 - 0.03 * ((i * 5) % 16)) * 3) }}>
              <Phone w={230}><ReelScreen clip={i} offset={i * 29} ui={false} /></Phone>
            </div>
          ))}
        </div>
      </div>
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 75% 48% at 50% 40%, rgba(7,6,26,0.5) 0%, rgba(7,6,26,0.86) 72%)" }} />
      <Abs x={0} y={180} w={1080} style={{ display: "flex", justifyContent: "center", ...pop(lt, 0.1) }}><Chip icon="spark" color={C.yellow}>100 DAYS CHALLENGE</Chip></Abs>
      <Abs x={0} y={340} w={1080} style={{ textAlign: "center", ...rise(lt, 0.02, 0.35, 40) }}>
        <span style={{ fontFamily: HEAVY, fontWeight: 900, fontSize: 104, letterSpacing: 34, color: "#fff", paddingLeft: 34 }}>DAY</span>
      </Abs>
      <Abs x={0} y={470} w={1080} style={{ display: "flex", justifyContent: "center", alignItems: "flex-end", transform: shake(lt, 0.62, 20), filter: `drop-shadow(0 0 36px ${C.orange}77)`, ...rise(lt, 0.05, 0.3, 60) }}>
        <Digit ch="0" />
        <div style={{ height: 430, overflow: "hidden" }}><div style={{ transform: `translateY(${-430 * roll}px)` }}><Digit ch="0" /><Digit ch="1" /></div></div>
        <div style={{ fontFamily: DISPLAY, fontSize: 130, lineHeight: 1, color: "rgba(255,255,255,0.5)", marginLeft: 16, marginBottom: 52 }}>/100</div>
      </Abs>
      <Abs x={center(670)} y={980} w={670} style={{ display: "grid", gridTemplateColumns: "repeat(20, 24px)", gap: 10, ...rise(lt, 0.3, 0.4, 30) }}>
        {Array.from({ length: 100 }, (_, i) => {
          const lit = i === 0 && lt > 0.8;
          return <div key={i} style={{ width: 24, height: 24, borderRadius: 12, background: lit ? C.yellow : "rgba(255,255,255,0.13)", boxShadow: lit ? `0 0 18px ${C.yellow}, 0 0 0 ${6 + 6 * Math.sin(lt * 8)}px ${C.yellow}44` : "none", transform: lit ? `scale(${1 + 0.5 * (1 - k01(lt, 0.8, 0.3))})` : "none" }} />;
        })}
      </Abs>
    </AbsoluteFill>
  );
};
export const daySfx: Cue[] = [{ at: 0.1, sfx: "pop", vol: 0.4 }, { at: 0.3, sfx: "whoosh", vol: 0.3 }, { at: 0.62, sfx: "boom", vol: 0.38 }, { at: 0.8, sfx: "sparkle", vol: 0.22 }];

// ======================================================================== 2. "agar tum aaj bhi 5 ghante lagakar ek reel edit karte ho, toh tum bahut peeche reh jaoge"
export const Slow: React.FC<SceneProps> = ({ lt }) => {
  const H0 = 1.3, H1 = 2.85, R0 = 3.65, PEECHE = 5.12;
  const hk = eio(k01(lt, H0, H1 - H0)), hours = 5 * hk, hh = Math.floor(hours + 1e-6), mm = Math.min(59, Math.floor((hours - hh) * 60));
  const done = lt > H1;
  const lanes: { label: string; me?: boolean }[] = [{ label: "AI EDITOR" }, { label: "AI EDITOR" }, { label: "TUM", me: true }];
  return (
    <AbsoluteFill>
      <Abs x={70} y={210} w={940} style={rise(lt, 0.02, 0.4, 60)}>
        <Glass style={{ padding: "38px 44px 40px", background: "linear-gradient(160deg, rgba(20,16,31,0.9), rgba(40,20,60,0.78))" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 46 }}>
            <svg width={260} height={260} viewBox="0 0 100 100">
              <circle cx="50" cy="50" r="45" fill="#1b1530" stroke={done ? C.red : C.violet} strokeWidth={5} />
              {Array.from({ length: 12 }, (_, i) => <line key={i} x1="50" y1="9" x2="50" y2={i % 3 ? 14 : 17} stroke="rgba(255,255,255,0.6)" strokeWidth={i % 3 ? 2 : 3.5} transform={`rotate(${i * 30} 50 50)`} />)}
              <line x1="50" y1="50" x2="50" y2="25" stroke="#fff" strokeWidth={5} strokeLinecap="round" transform={`rotate(${hours * 30} 50 50)`} />
              <line x1="50" y1="50" x2="50" y2="15" stroke={C.yellow} strokeWidth={3} strokeLinecap="round" transform={`rotate(${hours * 360} 50 50)`} />
              <circle cx="50" cy="50" r="4.5" fill={C.yellow} />
            </svg>
            <div style={{ flex: 1 }}>
              <div style={{ fontFamily: DISPLAY, fontSize: 190, lineHeight: 1, color: done ? C.red : "#fff", transform: shake(lt, H1, 12) }}>{hh}:{String(mm).padStart(2, "0")}</div>
              <div style={{ fontFamily: HEAVY, fontWeight: 900, fontSize: 52, letterSpacing: 10, color: done ? C.red : C.sub }}>GHANTE</div>
            </div>
          </div>
          <div style={{ marginTop: 30, display: "flex", alignItems: "center", gap: 22 }}>
            <Icon name="camera" size={46} color={C.sub} />
            <div style={{ flex: 1, height: 30, borderRadius: 15, background: "rgba(255,255,255,0.1)", overflow: "hidden" }}>
              <div style={{ width: `${100 * k01(lt, H0, H1 - H0)}%`, height: "100%", borderRadius: 15, background: `linear-gradient(90deg, ${C.orange}, ${C.red})` }} />
            </div>
            <div style={{ fontFamily: HEAVY, fontWeight: 800, fontSize: 36, color: "#fff", width: 190, textAlign: "right" }}>{done ? "1 REEL" : `${Math.round(100 * k01(lt, H0, H1 - H0))}%`}</div>
          </div>
        </Glass>
      </Abs>
      {lt > R0 - 0.3 ? (
        <Abs x={70} y={760} w={940} style={rise(lt, R0 - 0.2, 0.35, 70)}>
          <Glass style={{ padding: "30px 34px", background: "rgba(20,16,31,0.88)" }}>
            {lanes.map((ln, i) => {
              const x = ln.me ? 90 * k01(lt, R0, 2.4) : 560 * eio(k01(lt, R0 + 0.05 + i * 0.1, 0.8));
              const moving = !ln.me && lt > R0 && x < 555;
              return (
                <div key={i} style={{ position: "relative", height: 112, borderBottom: i < 2 ? `2px dashed ${C.line}` : "none" }}>
                  <div style={{ position: "absolute", left: 0, top: 36, fontFamily: HEAVY, fontWeight: 800, fontSize: ln.me ? 34 : 24, color: ln.me ? C.red : C.sub, letterSpacing: 2 }}>{ln.label}</div>
                  <div style={{ position: "absolute", left: 770, top: 6, width: 22, height: 100, backgroundImage: "repeating-linear-gradient(0deg, #fff 0 11px, #111 11px 22px)", opacity: 0.85 }} />
                  {moving ? <div style={{ position: "absolute", left: 140, top: 44, width: Math.max(0, x + 40), height: 20, borderRadius: 10, background: `linear-gradient(90deg, transparent, ${i ? C.pink : C.violet})`, opacity: 0.7 }} /> : null}
                  <div style={{ position: "absolute", left: 170 + x, top: 18, width: 76, height: 76, borderRadius: 38, background: ln.me ? "#3a3550" : `linear-gradient(150deg, ${i ? C.pink : C.violet}, ${C.orange})`, display: "flex", alignItems: "center", justifyContent: "center", boxShadow: ln.me ? "none" : `0 0 26px ${i ? C.pink : C.violet}` }}>
                    <Icon name={ln.me ? "user" : "spark"} size={44} color="#fff" sw={2.4} />
                  </div>
                </div>
              );
            })}
          </Glass>
        </Abs>
      ) : null}
      {lt > PEECHE - 0.05 ? (
        <Abs x={260} y={820} w={760} style={{ display: "flex", justifyContent: "center", ...pop(lt, PEECHE, 0.35, 2.4), opacity: clamp((lt - PEECHE) / 0.08) }}>
          <div style={{ transform: shake(lt, PEECHE + 0.1, 16) }}><Stamp color={C.red} rot={-8} size={118}>PEECHE!</Stamp></div>
        </Abs>
      ) : null}
    </AbsoluteFill>
  );
};
export const slowSfx: Cue[] = [{ at: 0.05, sfx: "pop", vol: 0.32 }, ...[1.4, 1.6, 1.8, 2.0, 2.2, 2.4, 2.6].map((a) => ({ at: a, sfx: "click" as Sfx, vol: 0.16 })), { at: 2.85, sfx: "punch", vol: 0.32 },
  { at: 3.45, sfx: "whoosh", vol: 0.25 }, { at: 3.7, sfx: "whoosh", vol: 0.3 }, { at: 5.12, sfx: "punch", vol: 0.45 }, { at: 5.14, sfx: "boom", vol: 0.25 }];

// ======================================================================== 3. "agle 100 dino mein, bina kisi mehenge laptop ya bhaari software ke"
const Laptop: React.FC<{ w: number }> = ({ w }) => (
  <svg width={w} height={w * 0.7} viewBox="0 0 200 140">
    <defs><linearGradient id="lpS" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#3b2f6b" /><stop offset="1" stopColor="#14101f" /></linearGradient></defs>
    <rect x="28" y="8" width="144" height="94" rx="8" fill="#2a2a36" />
    <rect x="35" y="15" width="130" height="80" rx="4" fill="url(#lpS)" />
    <path d="M60 40 h50 M60 52 h80 M60 64 h36" stroke={C.violet} strokeWidth={5} strokeLinecap="round" />
    <path d="M8 106 L192 106 L182 124 Q100 130 18 124 Z" fill="#3a3a48" />
    <rect x="84" y="108" width="32" height="5" rx="2.5" fill="#22222c" />
  </svg>
);
const Weight: React.FC<{ w: number }> = ({ w }) => (
  <svg width={w} height={w * 0.8} viewBox="0 0 120 96">
    <path d="M38 30 C38 6, 82 6, 82 30" fill="none" stroke="#4a4a58" strokeWidth={10} />
    <path d="M22 30 L98 30 L112 92 L8 92 Z" fill="#3a3a48" stroke="#5a5a6a" strokeWidth={3} />
    <text x="60" y="74" textAnchor="middle" fontFamily={DISPLAY} fontSize="30" fill={C.yellow}>50 GB</text>
  </svg>
);
const XMark: React.FC<{ lt: number; at: number }> = ({ lt, at }) => {
  const a = eOut(k01(lt, at, 0.18)), b = eOut(k01(lt, at + 0.12, 0.18));
  return (
    <svg width={440} height={460} viewBox="0 0 440 460" style={{ position: "absolute", left: 0, top: 0 }}>
      <line x1="40" y1="40" x2="400" y2="420" stroke={C.red} strokeWidth={26} strokeLinecap="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - a} />
      <line x1="400" y1="40" x2="40" y2="420" stroke={C.red} strokeWidth={26} strokeLinecap="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - b} />
    </svg>
  );
};
export const NoLaptop: React.FC<SceneProps> = ({ lt }) => {
  const N = 0.85, BINA = 1.65, LAP = 2.25, LAPX = 2.7, SOFT = 3.2, SOFTX = 3.68;
  const card = (at: number, xAt: number, label: string, art: React.ReactNode, tag: React.ReactNode) => (
    <div style={{ position: "relative", width: 440, height: 460, ...pop(lt, at, 0.38, 0.5) }}>
      <Glass style={{ width: 440, height: 460, boxSizing: "border-box", padding: "34px 20px", display: "flex", flexDirection: "column", alignItems: "center", gap: 18, background: "rgba(20,16,31,0.88)", filter: lt > xAt + 0.2 ? "saturate(0.35) brightness(0.7)" : "none" }}>
        {art}
        <div style={{ fontFamily: HEAVY, fontWeight: 900, fontSize: 40, color: "#fff", textAlign: "center", lineHeight: 1.1 }}>{label}</div>
        {tag}
      </Glass>
      {lt > xAt ? <XMark lt={lt} at={xAt} /> : null}
    </div>
  );
  return (
    <AbsoluteFill>
      <Abs x={80} y={170} w={560} style={{ ...pop(lt, N, 0.4, 0.4), transform: `${pop(lt, N, 0.4, 0.4).transform} ${shake(lt, N + 0.05, 12)}` }}>
        <div style={{ display: "flex", alignItems: "flex-end", gap: 18 }}>
          <span style={{ fontFamily: DISPLAY, fontSize: 300, lineHeight: 0.95, ...gradText(C.yellow, C.orange, C.pink) }}>100</span>
          <span style={{ fontFamily: HEAVY, fontWeight: 900, fontSize: 92, color: "#fff", marginBottom: 26 }}>DIN</span>
        </div>
      </Abs>
      <Abs x={90} y={110} w={400} style={rise(lt, 0.12, 0.3, 30)}><span style={{ fontFamily: HEAVY, fontWeight: 900, fontSize: 56, letterSpacing: 12, color: C.sub }}>AGLE</span></Abs>
      <Abs x={660} y={200} w={340} style={{ display: "grid", gridTemplateColumns: "repeat(10, 26px)", gap: 8, ...rise(lt, 0.08, 0.35, 40) }}>
        {Array.from({ length: 100 }, (_, i) => {
          const r = Math.floor(i / 10), c = i % 10, on = lt > N + 0.1 + (r + c) * 0.035;
          return <div key={i} style={{ width: 26, height: 26, borderRadius: 7, background: on ? (i === 0 ? C.yellow : `${C.violet}cc`) : "rgba(255,255,255,0.1)", transform: on ? "scale(1)" : "scale(0.7)" }} />;
        })}
      </Abs>
      <Abs x={0} y={600} w={1080} style={{ display: "flex", justifyContent: "center", ...pop(lt, BINA, 0.35, 0.4) }}>
        <Chip color={C.red} style={{ fontSize: 40 }}><svg width={36} height={36} viewBox="0 0 24 24"><path d="M5 5l14 14M19 5L5 19" stroke={C.red} strokeWidth={3.5} strokeLinecap="round" /></svg>NAHI CHAHIYE</Chip>
      </Abs>
      <Abs x={center(920)} y={720} w={920} style={{ display: "flex", justifyContent: "space-between" }}>
        {card(LAP, LAPX, "MEHENGA LAPTOP", <Laptop w={290} />, <div style={{ padding: "10px 26px", borderRadius: 14, background: C.yellow, color: C.dark, fontFamily: HEAVY, fontWeight: 900, fontSize: 38, transform: "rotate(-4deg)" }}>₹1.5 LAKH</div>)}
        {card(SOFT, SOFTX, "BHAARI SOFTWARE", <Weight w={250} />, <div style={{ padding: "10px 26px", borderRadius: 14, background: "rgba(255,255,255,0.12)", color: "#fff", fontFamily: HEAVY, fontWeight: 800, fontSize: 32 }}>Install... 3 ghante</div>)}
      </Abs>
    </AbsoluteFill>
  );
};
export const noLaptopSfx: Cue[] = [{ at: 0.85, sfx: "boom", vol: 0.32 }, ...[1.0, 1.15, 1.3, 1.45].map((a) => ({ at: a, sfx: "click" as Sfx, vol: 0.14 })), { at: 1.65, sfx: "pop", vol: 0.38 },
  { at: 2.25, sfx: "pop", vol: 0.4 }, { at: 2.7, sfx: "punch", vol: 0.42 }, { at: 3.2, sfx: "pop", vol: 0.4 }, { at: 3.68, sfx: "punch", vol: 0.42 }];

// ======================================================================== 4. "main tumhe bilkul zero se AI Video Editing ka pro banane wala hoon"
export const ZeroPro: React.FC<SceneProps> = ({ lt }) => {
  const ZERO = 0.97, G0 = 1.15, PRO = 2.65;
  const prog = eio(k01(lt, G0, PRO - G0)), isPro = lt >= PRO;
  const R = 300, CIRC = 2 * Math.PI * R, ARC = CIRC * 0.75;
  const ang = (135 + 270 * prog) * Math.PI / 180;
  return (
    <AbsoluteFill>
      {isPro ? (
        <Abs x={540 - 600} y={650 - 600} w={1200} h={1200} style={{ opacity: 0.5 * eOut(k01(lt, PRO, 0.3)), transform: `rotate(${lt * 18}deg)` }}>
          <div style={{ width: "100%", height: "100%", borderRadius: "50%", background: `repeating-conic-gradient(${C.yellow}55 0deg 6deg, transparent 6deg 22deg)`, maskImage: "radial-gradient(circle, black 20%, transparent 65%)", WebkitMaskImage: "radial-gradient(circle, black 20%, transparent 65%)" }} />
        </Abs>
      ) : null}
      <Abs x={190} y={300} w={700} h={700} style={rise(lt, 0.02, 0.4, 50)}>
        <svg width={700} height={700} viewBox="0 0 700 700">
          <defs><linearGradient id="gz" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stopColor={C.violet} /><stop offset="0.6" stopColor={C.pink} /><stop offset="1" stopColor={C.yellow} /></linearGradient></defs>
          <circle cx="350" cy="350" r={R} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth={46} strokeLinecap="round" strokeDasharray={`${ARC} ${CIRC}`} transform="rotate(135 350 350)" />
          <circle cx="350" cy="350" r={R} fill="none" stroke="url(#gz)" strokeWidth={46} strokeLinecap="round" strokeDasharray={`${Math.max(0.1, ARC * prog)} ${CIRC}`} transform="rotate(135 350 350)" />
          {Array.from({ length: 11 }, (_, i) => { const a = (135 + 27 * i) * Math.PI / 180; return <line key={i} x1={350 + Math.cos(a) * 240} y1={350 + Math.sin(a) * 240} x2={350 + Math.cos(a) * 258} y2={350 + Math.sin(a) * 258} stroke="rgba(255,255,255,0.45)" strokeWidth={5} strokeLinecap="round" />; })}
          <circle cx={350 + Math.cos(ang) * R} cy={350 + Math.sin(ang) * R} r={30} fill="#fff" style={{ filter: `drop-shadow(0 0 16px ${C.yellow})` }} />
        </svg>
      </Abs>
      {!isPro ? (
        <Abs x={0} y={420} w={1080} style={{ textAlign: "center" }}>
          <div style={{ fontFamily: HEAVY, fontWeight: 900, fontSize: 46, letterSpacing: 10, color: lt < G0 ? C.red : C.sub, transform: shake(lt, ZERO, 10) }}>{lt < G0 ? "ZERO" : "LEVEL"}</div>
          <div style={{ fontFamily: DISPLAY, fontSize: 300, lineHeight: 1, color: "#fff", transform: shake(lt, ZERO, 14) }}>{Math.round(100 * prog)}</div>
        </Abs>
      ) : (
        <Abs x={0} y={360} w={1080} style={{ textAlign: "center", ...pop(lt, PRO, 0.42, 2.2), opacity: clamp((lt - PRO) / 0.08) }}>
          <div style={{ display: "flex", justifyContent: "center", transform: `translateY(${-20 * eOut(k01(lt, PRO + 0.1, 0.4))}px)` }}><Crown w={190} /></div>
          <div style={{ fontFamily: DISPLAY, fontSize: 290, lineHeight: 0.95, ...gradText(C.yellow, C.orange), filter: `drop-shadow(0 0 40px ${C.orange}aa)` }}>PRO</div>
        </Abs>
      )}
      <Abs x={0} y={1040} w={1080} style={{ display: "flex", justifyContent: "center", ...pop(lt, 1.6, 0.38, 0.4) }}><Chip icon="camera" color={C.pink}>AI VIDEO EDITOR</Chip></Abs>
      <Burst lt={lt} at={PRO} cx={540} cy={560} n={28} r={480} />
    </AbsoluteFill>
  );
};
export const zeroProSfx: Cue[] = [{ at: 0.97, sfx: "punch", vol: 0.32 }, { at: 1.15, sfx: "riser", vol: 0.16 }, { at: 1.6, sfx: "pop", vol: 0.35 }, { at: 2.65, sfx: "boom", vol: 0.38 }, { at: 2.67, sfx: "ding", vol: 0.32 }, { at: 2.75, sfx: "sparkle", vol: 0.25 }];

// ======================================================================== 5. the 100-day roadmap (a winding path of levels)
type Node = { x: number; y: number; icon: string; title: string; sub: string; at: number };
const NODES: Node[] = [
  { x: 300, y: 430, icon: "scissors", title: "1-CLICK CUT", sub: "Silence + galat takes", at: 17.45 },
  { x: 780, y: 1090, icon: "mic", title: "STUDIO AUDIO", sub: "Phone ki awaaz, studio jaisi", at: 19.84 },
  { x: 300, y: 1750, icon: "spark", title: "CLAUDE + REMOTION", sub: "After Effects jaisa kaam", at: 22.15 },
  { x: 780, y: 2410, icon: "camera", title: "AI B-ROLL + SFX", sub: "Custom b-roll, sound design", at: 27.6 },
  { x: 540, y: 3070, icon: "money", title: "FREELANCING", sub: "", at: 999 },
];
const SEG = (a: { x: number; y: number }, b: { x: number; y: number }) => `M${a.x} ${a.y} C ${a.x} ${a.y + 330}, ${b.x} ${b.y - 330}, ${b.x} ${b.y}`;
const RoadMap: React.FC<{ abs: number; lt: number }> = ({ abs, lt }) => {
  let camY = NODES[0].y;
  for (let i = 1; i < NODES.length; i++) camY += (NODES[i].y - NODES[i - 1].y) * eio(k01(abs, NODES[i].at - 0.4, 0.65));
  const top = 640 - camY;
  return (
    <AbsoluteFill>
      <div style={{ position: "absolute", left: 0, top, width: 1080, height: 3400 }}>
        <svg width={1080} height={3400} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
          <defs><linearGradient id="rmg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={C.yellow} /><stop offset="1" stopColor={C.pink} /></linearGradient></defs>
          {NODES.map((n, i) => {
            const a = i === 0 ? { x: 540, y: -500 } : NODES[i - 1];
            const p = i === 0 ? 1 : eOut(k01(abs, n.at - 0.45, 0.5));
            return (
              <g key={i}>
                <path d={SEG(a, n)} fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth={18} strokeLinecap="round" strokeDasharray="2 30" />
                <path d={SEG(a, n)} fill="none" stroke="url(#rmg)" strokeWidth={14} strokeLinecap="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - p} style={{ filter: `drop-shadow(0 0 10px ${C.pink})` }} />
              </g>
            );
          })}
        </svg>
        {NODES.map((n, i) => {
          const active = abs >= n.at - 0.05, done = abs >= (NODES[i + 1]?.at ?? 999) - 0.05, hot = active && !done;
          const k = k01(abs, n.at - 0.05, 0.35), sc = active ? 0.85 + 0.15 * back(k, 2.4) + (hot ? 0.04 * Math.sin(abs * 6) : 0) : 0.82;
          const left = n.x < 540;
          const near = active ? 1 : 0.28 + 0.72 * k01(abs, n.at - 0.6, 0.55);
          return (
            <React.Fragment key={i}>
              <div style={{ position: "absolute", left: n.x - 80, top: n.y - 80, width: 160, height: 160, borderRadius: 80, boxSizing: "border-box", transform: `scale(${sc})`,
                background: done ? `linear-gradient(150deg, ${C.green}, #0f8a63)` : active ? `linear-gradient(150deg, ${C.yellow}, ${C.orange})` : "#1d1830",
                border: active ? "none" : `4px solid ${C.line}`, boxShadow: hot ? `0 0 0 ${10 + 8 * Math.sin(abs * 6)}px ${C.yellow}33, 0 0 50px ${C.orange}aa` : "0 18px 40px rgba(0,0,0,0.5)",
                display: "flex", alignItems: "center", justifyContent: "center", opacity: near }}>
                {n.icon === "money" ? <span style={{ fontFamily: HEAVY, fontWeight: 900, fontSize: 86, color: active ? C.dark : C.sub }}>₹</span>
                  : <Icon name={done ? "check" : n.icon} size={84} color={active ? C.dark : C.sub} sw={2.4} />}
              </div>
              {active ? (
                <div style={{ position: "absolute", top: n.y - 92, ...(left ? { left: n.x + 110 } : { left: n.x - 110 - 560 }), width: 560, ...pop(abs, n.at, 0.38, 0.6), transformOrigin: left ? "0 50%" : "100% 50%" }}>
                  <Glass style={{ padding: "26px 30px", background: "rgba(20,16,31,0.9)", opacity: done ? 0.55 : 1 }}>
                    <div style={{ fontFamily: HEAVY, fontWeight: 800, fontSize: 26, letterSpacing: 6, color: C.yellow }}>LEVEL {i + 1}</div>
                    <div style={{ fontFamily: HEAVY, fontWeight: 900, fontSize: 48, color: "#fff", lineHeight: 1.12 }}>{n.title}</div>
                    <div style={{ fontFamily: HEAVY, fontWeight: 600, fontSize: 30, color: C.sub }}>{n.sub}</div>
                  </Glass>
                </div>
              ) : null}
            </React.Fragment>
          );
        })}
        {/* level 3 extras: one of our reels as proof, and what Claude + Remotion make */}
        {abs > NODES[2].at + 0.3 ? (
          <div style={{ position: "absolute", left: 650, top: NODES[2].y + 125, ...pop(abs, NODES[2].at + 0.4, 0.4, 0.5) }}>
            <Phone w={225} glow={C.pink}><ReelScreen clip={0} offset={40} ui={false} /></Phone>
          </div>
        ) : null}
        <div style={{ position: "absolute", left: 60, top: NODES[2].y + 150, display: "flex", flexDirection: "column", gap: 22, alignItems: "flex-start" }}>
          <div style={pop(abs, 25.0, 0.36, 0.4)}><Chip icon="spark" color={C.violet} style={{ fontSize: 32 }}>MOTION GRAPHICS</Chip></div>
          <div style={pop(abs, 25.9, 0.36, 0.4)}><Chip icon="cc" color={C.yellow} style={{ fontSize: 32 }}>VIRAL CAPTIONS</Chip></div>
        </div>
        <div style={{ position: "absolute", left: 110, top: NODES[3].y + 150, display: "flex", flexDirection: "column", gap: 22, alignItems: "flex-start" }}>
          <div style={pop(abs, 28.5, 0.36, 0.4)}><Chip icon="camera" color={C.pink} style={{ fontSize: 32 }}>CUSTOM B-ROLL</Chip></div>
          <div style={pop(abs, 29.15, 0.36, 0.4)}><Chip icon="music" color={C.green} style={{ fontSize: 32 }}>SOUND DESIGN</Chip></div>
        </div>
      </div>
      <AbsoluteFill style={{ background: `linear-gradient(180deg, ${C.bg} 0px, ${C.bg}ee 170px, transparent 330px)` }} />
      <Abs x={0} y={150} w={1080} style={{ display: "flex", justifyContent: "center", ...pop(lt, 0.15, 0.35, 0.5) }}>
        <Chip icon="link" color={C.yellow}>100 DIN KA ROADMAP</Chip>
      </Abs>
    </AbsoluteFill>
  );
};
export const Map1: React.FC<SceneProps> = ({ lt }) => <RoadMap abs={lt + START.map1} lt={lt} />;
export const Map2: React.FC<SceneProps> = ({ lt }) => <RoadMap abs={lt + START.map2} lt={lt + 1} />;
const nodeSfx = (start: number): Cue[] => NODES.filter((n) => n.at > start && n.at < start + 9).flatMap((n) => [{ at: n.at - start - 0.4, sfx: "whoosh" as Sfx, vol: 0.22 }, { at: n.at - start, sfx: "pop" as Sfx, vol: 0.42 }, { at: n.at - start + 0.05, sfx: "ding" as Sfx, vol: 0.22 }]);
export const map1Sfx: Cue[] = [{ at: 0.15, sfx: "pop", vol: 0.3 }, ...nodeSfx(START.map1)];
export const map2Sfx: Cue[] = [...nodeSfx(START.map2), { at: 22.55 - START.map2, sfx: "pop", vol: 0.3 }, ...[25.0, 25.9, 28.5, 29.15].map((a) => ({ at: a - START.map2, sfx: "pop" as Sfx, vol: 0.36 }))];

// ======================================================================== 6. "aur last mein isi skill se freelancing karke paise kaise kamane hain"
export const Money: React.FC<SceneProps> = ({ lt }) => {
  const FREE = 1.78, PAISE = 2.7;
  const kinds = [{ t: "REELS", c: C.pink }, { t: "YOUTUBE", c: C.red }, { t: "ADS", c: C.violet }, { t: "PODCAST", c: C.green }];
  return (
    <AbsoluteFill>
      <Burst lt={lt} at={PAISE} cx={540} cy={520} n={18} r={520} coins />
      <Abs x={0} y={170} w={1080} style={{ display: "flex", justifyContent: "center", ...pop(lt, 0.15, 0.35, 0.5) }}><Chip color={C.yellow}>LEVEL 5 · FINAL</Chip></Abs>
      <Abs x={center(320)} y={290} w={320} style={{ ...pop(lt, 0.25, 0.45, 0.3) }}>
        <div style={{ display: "flex", justifyContent: "center", marginBottom: -26, position: "relative", zIndex: 2, transform: `rotate(${-6 + 4 * Math.sin(lt * 3)}deg)` }}><Crown w={170} /></div>
        <div style={{ width: 320, height: 320, borderRadius: 160, background: `radial-gradient(circle at 35% 30%, #fff6c0, ${C.yellow} 38%, #c98a00 80%)`, border: "10px solid #a86f00", boxSizing: "border-box",
          display: "flex", alignItems: "center", justifyContent: "center", boxShadow: `0 0 ${60 + 20 * Math.sin(lt * 5)}px ${C.yellow}88`, transform: `rotateY(${18 * Math.sin(lt * 2)}deg) ${shake(lt, PAISE, 12)}` }}>
          <span style={{ fontFamily: HEAVY, fontWeight: 900, fontSize: 200, color: "#7a4c00", lineHeight: 1 }}>₹</span>
        </div>
      </Abs>
      <Abs x={0} y={740} w={1080} style={{ textAlign: "center", ...pop(lt, FREE, 0.4, 2.0), opacity: clamp((lt - FREE) / 0.08) }}>
        <span style={{ fontFamily: DISPLAY, fontSize: 150, lineHeight: 1, letterSpacing: 4, ...gradText(C.yellow, C.orange, C.pink), filter: `drop-shadow(0 0 30px ${C.orange}88)` }}>FREELANCING</span>
      </Abs>
      <Abs x={center(900)} y={950} w={900} style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 22 }}>
        {kinds.map((k, i) => <div key={i} style={pop(lt, FREE + 0.25 + i * 0.16, 0.34, 0.4)}><Chip color={k.c} style={{ fontSize: 34 }}><span style={{ color: C.yellow, fontSize: 38 }}>₹</span>{k.t}</Chip></div>)}
      </Abs>
    </AbsoluteFill>
  );
};
export const moneySfx: Cue[] = [{ at: 0.15, sfx: "pop", vol: 0.3 }, { at: 0.25, sfx: "sparkle", vol: 0.2 }, { at: 1.78, sfx: "boom", vol: 0.38 }, ...[2.03, 2.19, 2.35, 2.51].map((a) => ({ at: a, sfx: "pop" as Sfx, vol: 0.32 })),
  { at: 2.7, sfx: "ding", vol: 0.35 }, ...[2.75, 2.85, 2.95, 3.05].map((a) => ({ at: a, sfx: "click" as Sfx, vol: 0.2 }))];

// ======================================================================== 7. "har roz sirf 1 minute ki video. koi bakwaas theory nahi"
export const Daily: React.FC<SceneProps> = ({ lt }) => {
  const MIN = 1.3, BOOK = 2.55, NO = 2.96;
  const ring = eio(k01(lt, 0.25, MIN - 0.25));
  const fall = k01(lt, NO + 0.25, 0.5);
  return (
    <AbsoluteFill>
      <Abs x={110} y={250} w={380} style={{ ...rise(lt, 0.02, 0.4, 80), transform: `${rise(lt, 0.02, 0.4, 80).transform} rotate(-5deg)` }}>
        <Phone w={380} glow={C.pink}><ReelScreen clip={1} offset={20} ui={false} /></Phone>
      </Abs>
      <Abs x={370} y={190} w={240} h={240} style={pop(lt, 0.15, 0.4, 0.3)}>
        <svg width={240} height={240} viewBox="0 0 240 240">
          <circle cx="120" cy="120" r="104" fill="#14101f" stroke="rgba(255,255,255,0.12)" strokeWidth={18} />
          <circle cx="120" cy="120" r="104" fill="none" stroke={C.yellow} strokeWidth={18} strokeLinecap="round" strokeDasharray={`${653 * ring} 653`} transform="rotate(-90 120 120)" />
          <text x="120" y="142" textAnchor="middle" fontFamily={DISPLAY} fontSize="66" fill="#fff">{ring >= 0.995 ? "1:00" : `0:${String(Math.min(59, Math.round(60 * ring))).padStart(2, "0")}`}</text>
        </svg>
      </Abs>
      <Abs x={560} y={430} w={460} style={{ textAlign: "left", opacity: lt > BOOK ? 1 - 0.75 * k01(lt, BOOK, 0.2) : 1 }}>
        <div style={rise(lt, MIN - 0.25, 0.3, 30)}><span style={{ fontFamily: HEAVY, fontWeight: 900, fontSize: 64, color: C.sub, letterSpacing: 6 }}>ROZ SIRF</span></div>
        <div style={{ ...pop(lt, MIN, 0.4, 2.0), opacity: clamp((lt - MIN) / 0.08), transformOrigin: "0 50%" }}><span style={{ fontFamily: DISPLAY, fontSize: 210, lineHeight: 1, ...gradText(C.yellow, C.orange) }}>1 MIN</span></div>
        <div style={rise(lt, MIN + 0.15, 0.3, 30)}><span style={{ fontFamily: HEAVY, fontWeight: 900, fontSize: 64, color: "#fff", letterSpacing: 6 }}>KI VIDEO</span></div>
      </Abs>
      {lt > BOOK - 0.05 ? (
        <Abs x={560} y={360} w={420} style={{ transform: `translateX(${400 * (1 - eOut(k01(lt, BOOK, 0.35)))}px) translateY(${fall * fall * 900}px) rotate(${-6 + fall * 50}deg)`, opacity: 1 - fall }}>
          <div style={{ position: "relative", width: 360, height: 470 }}>
            {[3, 2, 1].map((i) => <div key={i} style={{ position: "absolute", left: i * 8, top: i * 8, width: 340, height: 450, borderRadius: 14, background: "#e8e0cc" }} />)}
            <div style={{ position: "absolute", left: 0, top: 0, width: 340, height: 450, borderRadius: 14, background: "linear-gradient(160deg, #4a3a6a, #2a1f44)", borderLeft: "22px solid #1c1530", boxSizing: "border-box", padding: "70px 26px" }}>
              <div style={{ fontFamily: DISPLAY, fontSize: 84, color: "#fff", lineHeight: 1 }}>THEORY</div>
              <div style={{ fontFamily: HEAVY, fontWeight: 700, fontSize: 30, color: C.sub, marginTop: 14 }}>1000 pages</div>
              <div style={{ marginTop: 40, display: "flex", flexDirection: "column", gap: 16 }}>{[0.9, 0.7, 0.8, 0.5].map((w, i) => <div key={i} style={{ width: `${w * 100}%`, height: 12, borderRadius: 6, background: "rgba(255,255,255,0.25)" }} />)}</div>
            </div>
            {lt > NO ? <div style={{ position: "absolute", left: 30, top: 160, ...pop(lt, NO, 0.3, 2.4), opacity: clamp((lt - NO) / 0.06) }}><Stamp color={C.red} rot={-14} size={120}>NO!</Stamp></div> : null}
          </div>
        </Abs>
      ) : null}
    </AbsoluteFill>
  );
};
export const dailySfx: Cue[] = [{ at: 0.15, sfx: "pop", vol: 0.3 }, ...[0.4, 0.6, 0.8, 1.0].map((a) => ({ at: a, sfx: "click" as Sfx, vol: 0.14 })), { at: 1.3, sfx: "ding", vol: 0.32 }, { at: 1.32, sfx: "punch", vol: 0.25 },
  { at: 2.5, sfx: "whoosh", vol: 0.3 }, { at: 2.96, sfx: "punch", vol: 0.45 }, { at: 3.0, sfx: "boom", vol: 0.2 }];

// ======================================================================== 8. "seedha practical demo aur exact prompts"
export const Prompt: React.FC<SceneProps> = ({ lt }) => {
  const DEMO = 0.35, AFTER = 0.93, P = 1.45, COPY = 2.32;
  const PROMPT = "Silence kaat do, captions lagao";
  return (
    <AbsoluteFill>
      <Abs x={70} y={190} w={940} style={rise(lt, 0.0, 0.35, 60)}>
        <Glass style={{ padding: "26px 34px 30px", background: "rgba(20,16,31,0.9)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 18 }}>
            <Icon name="play" size={36} color={C.pink} /><span style={{ fontFamily: HEAVY, fontWeight: 900, fontSize: 40, color: "#fff", letterSpacing: 4 }}>PRACTICAL DEMO</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-around" }}>
            <div style={{ ...pop(lt, DEMO, 0.36, 0.5), textAlign: "center" }}>
              <Phone w={200} glow="#555"><div style={{ width: "100%", height: "100%", filter: "grayscale(1) brightness(0.6) blur(1px)" }}><ReelScreen clip={5} offset={10} ui={false} /></div></Phone>
              <div style={{ fontFamily: HEAVY, fontWeight: 800, fontSize: 30, color: C.sub, marginTop: 12 }}>RAW</div>
            </div>
            <svg width={120} height={60} viewBox="0 0 120 60" style={{ opacity: k01(lt, AFTER - 0.2, 0.2) }}><path d="M6 30 H96 M76 10 L104 30 L76 50" fill="none" stroke={C.yellow} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" /></svg>
            <div style={{ ...pop(lt, AFTER, 0.36, 0.5), textAlign: "center", position: "relative" }}>
              <Phone w={200} glow={C.pink}><ReelScreen clip={0} offset={70} ui={false} /></Phone>
              <div style={{ position: "absolute", right: -18, top: -18, width: 64, height: 64, borderRadius: 32, background: C.green, display: "flex", alignItems: "center", justifyContent: "center", ...pop(lt, AFTER + 0.2, 0.3, 0.3) }}><Icon name="check" size={40} color="#fff" sw={3} /></div>
              <div style={{ fontFamily: HEAVY, fontWeight: 800, fontSize: 30, color: C.green, marginTop: 12 }}>EDITED</div>
            </div>
          </div>
        </Glass>
      </Abs>
      <Abs x={70} y={850} w={940} style={rise(lt, P - 0.3, 0.35, 60)}>
        <Glass style={{ padding: "26px 30px", background: "rgba(20,16,31,0.92)", border: `2.5px solid ${lt > P ? C.yellow : C.line}` }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
            <span style={{ fontFamily: HEAVY, fontWeight: 900, fontSize: 34, letterSpacing: 4, color: C.yellow }}>EXACT PROMPT</span>
            <span style={{ padding: "10px 22px", borderRadius: 14, background: lt > COPY ? C.green : "rgba(255,255,255,0.12)", color: "#fff", fontFamily: HEAVY, fontWeight: 800, fontSize: 26, transform: lt > COPY - 0.05 && lt < COPY + 0.1 ? "scale(0.9)" : "none" }}>{lt > COPY ? "COPIED" : "COPY"}</span>
          </div>
          <div style={{ fontFamily: MONO, fontWeight: 600, fontSize: 40, color: "#fff", minHeight: 52 }}>
            <span style={{ color: C.pink }}>&gt; </span>{typed(PROMPT, lt, P, 36)}<span style={{ opacity: Math.floor(lt * 3) % 2 }}>|</span>
          </div>
        </Glass>
      </Abs>
      <Tap lt={lt} at={COPY - 0.05} x={70 + 940 - 30 - 60} y={850 + 26 + 24} />
    </AbsoluteFill>
  );
};
export const promptSfx: Cue[] = [{ at: 0.35, sfx: "pop", vol: 0.35 }, { at: 0.93, sfx: "pop", vol: 0.38 }, { at: 1.13, sfx: "ding", vol: 0.25 }, { at: 1.45, sfx: "typing", vol: 0.28, dur: 0.85 }, { at: 2.28, sfx: "click", vol: 0.5 }, { at: 2.34, sfx: "ding", vol: 0.28 }];

// ======================================================================== 9. "matlab 100 din baad, jo kaam pehle 5 ghante leta tha, tum 15 minute mein karoge"
export const Chai: React.FC<SceneProps> = ({ lt }) => {
  const CUPS = 1.55, FIVE = 2.4, AB = 3.2, FIFTEEN = 3.75;
  return (
    <AbsoluteFill>
      {lt < 1.4 ? (
        <Abs x={0} y={470} w={1080} style={{ textAlign: "center", ...pop(lt, 0.1, 0.4, 1.8), opacity: clamp((lt - 0.1) / 0.08) * (1 - k01(lt, 1.1, 0.25)) }}>
          <div style={{ fontFamily: DISPLAY, fontSize: 250, lineHeight: 1, ...gradText(C.yellow, C.orange, C.pink), filter: `drop-shadow(0 0 30px ${C.orange}88)` }}>100 DIN</div>
          <div style={{ fontFamily: HEAVY, fontWeight: 900, fontSize: 96, letterSpacing: 18, color: "#fff" }}>BAAD</div>
        </Abs>
      ) : null}
      <Abs x={0} y={170} w={1080} style={{ display: "flex", justifyContent: "center", ...pop(lt, 1.15, 0.35, 0.5) }}><Chip icon="clock" color={C.violet}>100 DIN BAAD</Chip></Abs>
      <Abs x={70} y={300} w={940} style={{ ...rise(lt, CUPS - 0.3, 0.35, 50), opacity: lt > FIFTEEN ? 1 - 0.5 * k01(lt, FIFTEEN, 0.3) : clamp((lt - CUPS + 0.3) / 0.2) }}>
        <Glass style={{ padding: "26px 34px 30px", background: "rgba(20,16,31,0.88)" }}>
          <div style={{ fontFamily: HEAVY, fontWeight: 900, fontSize: 40, letterSpacing: 6, color: C.red }}>PEHLE</div>
          <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", marginTop: 8 }}>
            <div style={{ display: "flex", gap: 6 }}>
              {Array.from({ length: 5 }, (_, i) => <div key={i} style={{ textAlign: "center", ...pop(lt, CUPS + i * 0.17, 0.3, 0.3) }}><Kulhad w={92} lt={lt} empty /><div style={{ fontFamily: HEAVY, fontWeight: 700, fontSize: 22, color: C.sub }}>1 hr</div></div>)}
            </div>
            <div style={{ textAlign: "right", ...pop(lt, FIVE, 0.36, 1.8), opacity: clamp((lt - FIVE) / 0.08) }}>
              <div style={{ fontFamily: DISPLAY, fontSize: 130, lineHeight: 1, color: C.red }}>5</div>
              <div style={{ fontFamily: HEAVY, fontWeight: 900, fontSize: 38, color: C.red, letterSpacing: 4 }}>GHANTE</div>
            </div>
          </div>
        </Glass>
      </Abs>
      {lt > AB - 0.3 ? (
        <Abs x={70} y={720} w={940} style={rise(lt, AB - 0.2, 0.35, 60)}>
          <Glass style={{ padding: "26px 34px 30px", background: "linear-gradient(160deg, rgba(20,40,34,0.92), rgba(20,16,31,0.9))", border: `2.5px solid ${lt > FIFTEEN ? C.green : C.line}` }}>
            <div style={{ fontFamily: HEAVY, fontWeight: 900, fontSize: 40, letterSpacing: 6, color: C.green }}>AB</div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 8 }}>
              <div style={{ display: "flex", alignItems: "flex-end", gap: 26 }}>
                <div style={pop(lt, AB, 0.35, 0.3)}><Kulhad w={150} lt={lt} hot /></div>
                <div style={{ width: 90, height: 90, borderRadius: 45, background: C.green, display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 30, ...pop(lt, FIFTEEN + 0.15, 0.3, 0.3) }}><Icon name="check" size={56} color="#fff" sw={3} /></div>
              </div>
              <div style={{ textAlign: "right", ...pop(lt, FIFTEEN, 0.4, 2.0), opacity: clamp((lt - FIFTEEN) / 0.08) }}>
                <div style={{ fontFamily: DISPLAY, fontSize: 200, lineHeight: 1, ...gradText("#a7f3d0", C.green) }}>15</div>
                <div style={{ fontFamily: HEAVY, fontWeight: 900, fontSize: 42, color: C.green, letterSpacing: 6 }}>MINUTE</div>
              </div>
            </div>
          </Glass>
        </Abs>
      ) : null}
      <Burst lt={lt} at={FIFTEEN + 0.05} cx={760} cy={880} n={20} r={360} />
    </AbsoluteFill>
  );
};
export const chaiSfx: Cue[] = [{ at: 0.1, sfx: "boom", vol: 0.3 }, { at: 1.15, sfx: "pop", vol: 0.28 }, ...[0, 1, 2, 3, 4].map((i) => ({ at: 1.55 + i * 0.17, sfx: "click" as Sfx, vol: 0.3 })), { at: 2.4, sfx: "punch", vol: 0.4 },
  { at: 3.0, sfx: "whoosh", vol: 0.28 }, { at: 3.2, sfx: "pop", vol: 0.3 }, { at: 3.75, sfx: "boom", vol: 0.35 }, { at: 3.8, sfx: "ding", vol: 0.32 }, { at: 3.85, sfx: "sparkle", vol: 0.22 }];

// ======================================================================== 10. CTA: comment "DAY 1", follow + subscribe, "milte hain kal" (DAY 2)
export const Cta: React.FC<SceneProps> = ({ lt, handle }) => {
  const J = 0.5, CMT = 2.75, TY = 3.3, POST = 3.95, FOL = 5.95, SUB = 6.33, KAL = 7.12;
  const posted = lt >= POST, following = lt >= FOL, subbed = lt >= SUB;
  const out = eio(k01(lt, KAL - 0.1, 0.4));
  const flip = k01(lt, KAL + 0.35, 0.5);
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ opacity: 1 - out, transform: `scale(${1 - 0.15 * out}) translateY(${-80 * out}px)` }}>
        <Abs x={70} y={170} w={940} style={rise(lt, J, 0.35, 40)}>
          <Glass style={{ padding: "22px 34px", background: "rgba(20,16,31,0.85)" }}>
            <div style={{ fontFamily: HEAVY, fontWeight: 800, fontSize: 28, letterSpacing: 6, color: C.sub, textAlign: "center" }}>100 DIN KI JOURNEY</div>
            <div style={{ position: "relative", height: 90, marginTop: 6 }}>
              <div style={{ position: "absolute", left: 60, right: 60, top: 42, height: 8, borderRadius: 4, background: "rgba(255,255,255,0.14)" }} />
              <div style={{ position: "absolute", left: 60, top: 42, height: 8, borderRadius: 4, width: `${(940 - 68 - 120) * 0.04 * eOut(k01(lt, J + 0.3, 0.6))}px`, background: C.yellow }} />
              <div style={{ position: "absolute", left: 36, top: 22, width: 48, height: 48, borderRadius: 24, background: C.yellow, boxShadow: `0 0 0 ${8 + 6 * Math.sin(lt * 7)}px ${C.yellow}33` }} />
              <div style={{ position: "absolute", left: 0, top: 70, fontFamily: HEAVY, fontWeight: 800, fontSize: 22, color: C.yellow }}>DAY 1</div>
              <div style={{ position: "absolute", right: 0, top: 70, fontFamily: HEAVY, fontWeight: 800, fontSize: 22, color: C.sub }}>DAY 100</div>
              <svg width={52} height={60} viewBox="0 0 26 30" style={{ position: "absolute", right: 20, top: 0 }}><path d="M4 2 V28" stroke="#fff" strokeWidth={2.5} /><path d="M5 3 H22 L18 9 L22 15 H5 Z" fill={C.pink} /></svg>
            </div>
          </Glass>
        </Abs>
        <Abs x={0} y={410} w={1080} style={{ textAlign: "center", ...rise(lt, CMT - 0.25, 0.3, 30) }}><span style={{ fontFamily: HEAVY, fontWeight: 800, fontSize: 46, color: "#fff", letterSpacing: 8 }}>COMMENT KARO</span></Abs>
        <Abs x={0} y={460} w={1080} style={{ textAlign: "center", ...pop(lt, CMT, 0.4, 2.4), opacity: clamp((lt - CMT) / 0.08) }}>
          <div style={{ transform: shake(lt, CMT + 0.12, 14), fontFamily: DISPLAY, fontSize: 210, lineHeight: 1.05, letterSpacing: 6, ...gradText(C.yellow, C.orange, C.pink), filter: `drop-shadow(0 0 40px ${C.orange}aa)` }}>"DAY 1"</div>
        </Abs>
        <Abs x={70} y={705} w={940} style={rise(lt, CMT + 0.1, 0.35, 50)}>
          <Glass style={{ padding: "20px 24px", background: "rgba(20,16,31,0.9)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
              <div style={{ width: 62, height: 62, borderRadius: 31, background: `conic-gradient(${C.yellow}, ${C.pink}, ${C.violet}, ${C.yellow})` }} />
              <div style={{ flex: 1, height: 70, borderRadius: 35, border: `2.5px solid ${lt > TY && !posted ? C.yellow : C.line}`, display: "flex", alignItems: "center", padding: "0 26px", fontFamily: HEAVY, fontWeight: 700, fontSize: 32, color: "#fff" }}>
                {posted ? <span style={{ display: "flex", alignItems: "center", gap: 12 }}>DAY 1 <Icon name="heart" size={30} color={C.pink} /></span> : lt > TY ? <>{typed("DAY 1", lt, TY, 9)}<span style={{ opacity: Math.floor(lt * 3) % 2 }}>|</span></> : <span style={{ color: C.sub, fontWeight: 600 }}>Add a comment...</span>}
              </div>
              <div style={{ padding: "16px 26px", borderRadius: 18, background: posted ? C.green : C.pink, color: "#fff", fontFamily: HEAVY, fontWeight: 800, fontSize: 26, display: "flex", alignItems: "center", gap: 8 }}>{posted ? <>Sent <Icon name="check" size={24} color="#fff" sw={3} /></> : "Post"}</div>
            </div>
          </Glass>
        </Abs>
        <Tap lt={lt} at={POST - 0.05} x={70 + 940 - 24 - 60} y={705 + 55} />
        <Abs x={70} y={860} w={940} style={rise(lt, 4.55, 0.4, 60)}>
          <Glass style={{ padding: "24px 28px", background: "rgba(20,16,31,0.9)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
              <div style={{ width: 104, height: 104, borderRadius: 52, background: `conic-gradient(${C.yellow}, ${C.pink}, ${C.violet}, ${C.yellow})`, padding: 5, boxSizing: "border-box" }}>
                <div style={{ width: "100%", height: "100%", borderRadius: "50%", background: "#221d33", display: "flex", alignItems: "center", justifyContent: "center" }}><Icon name="spark" size={54} color={C.yellow} /></div>
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontFamily: HEAVY, fontWeight: 800, fontSize: 38, color: "#fff" }}>{handle}</div>
                <div style={{ fontFamily: HEAVY, fontWeight: 500, fontSize: 25, color: C.sub }}>100 Days of AI Video Editing</div>
              </div>
            </div>
            <div style={{ display: "flex", gap: 20, marginTop: 22 }}>
              <div style={{ flex: 1, height: 84, borderRadius: 20, display: "flex", alignItems: "center", justifyContent: "center", gap: 10, background: following ? "rgba(255,255,255,0.1)" : `linear-gradient(150deg, ${C.violet}, ${C.pink})`, border: following ? `2.5px solid ${C.green}` : "none", color: following ? C.green : "#fff", fontFamily: HEAVY, fontWeight: 800, fontSize: 34, transform: lt > FOL - 0.05 && lt < FOL + 0.1 ? "scale(0.94)" : "none" }}>{following ? <>Following <Icon name="check" size={30} color={C.green} sw={3} /></> : "Follow"}</div>
              <div style={{ flex: 1, height: 84, borderRadius: 20, display: "flex", alignItems: "center", justifyContent: "center", gap: 10, background: subbed ? "rgba(255,255,255,0.1)" : C.red, border: subbed ? `2.5px solid ${C.green}` : "none", color: subbed ? C.green : "#fff", fontFamily: HEAVY, fontWeight: 800, fontSize: 34, transform: lt > SUB - 0.05 && lt < SUB + 0.1 ? "scale(0.94)" : "none" }}>{subbed ? <>Subscribed <Icon name="check" size={30} color={C.green} sw={3} /></> : <><Icon name="play" size={30} color="#fff" />Subscribe</>}</div>
            </div>
          </Glass>
        </Abs>
        <Tap lt={lt} at={FOL - 0.05} x={70 + 28 + 214} y={860 + 24 + 104 + 22 + 42} />
        <Tap lt={lt} at={SUB - 0.05} x={70 + 940 - 28 - 214} y={860 + 24 + 104 + 22 + 42} />
      </AbsoluteFill>
      {lt > KAL - 0.1 ? (
        <AbsoluteFill style={{ opacity: clamp((lt - KAL + 0.1) / 0.25) }}>
          <Abs x={0} y={250} w={1080} style={{ textAlign: "center", ...rise(lt, KAL, 0.35, 40) }}><span style={{ fontFamily: HEAVY, fontWeight: 900, fontSize: 64, color: "#fff", letterSpacing: 8 }}>MILTE HAIN KAL</span></Abs>
          <Abs x={center(560)} y={370} w={560} style={{ perspective: 1400, ...pop(lt, KAL + 0.05, 0.4, 0.5) }}>
            <div style={{ position: "relative", width: 560, height: 640 }}>
              <div style={{ position: "absolute", inset: 0, borderRadius: 40, background: "#f6f2ff", overflow: "hidden", boxShadow: `0 40px 80px rgba(0,0,0,0.5), 0 0 60px ${C.violet}66` }}>
                <div style={{ height: 150, background: `linear-gradient(150deg, ${C.violet}, ${C.pink})`, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: HEAVY, fontWeight: 900, fontSize: 56, color: "#fff", letterSpacing: 10 }}>DAY</div>
                <div style={{ textAlign: "center", fontFamily: DISPLAY, fontSize: 380, lineHeight: "470px", color: C.dark }}>{flip >= 0.5 ? 2 : 1}</div>
              </div>
              {flip > 0 && flip < 1 ? <div style={{ position: "absolute", left: 0, right: 0, top: 150, height: 490, background: `linear-gradient(180deg, rgba(0,0,0,${0.25 * Math.sin(flip * Math.PI)}), transparent)`, transformOrigin: "50% 0", transform: `rotateX(${-180 * flip}deg)`, borderRadius: "0 0 40px 40px" }} /> : null}
              {[150, 210].map((x) => <div key={x} style={{ position: "absolute", top: -26, left: x === 150 ? 120 : 400, width: 40, height: 80, borderRadius: 20, background: "#d8d0ee", border: "6px solid #fff" }} />)}
            </div>
          </Abs>
          <Burst lt={lt} at={KAL + 0.62} cx={540} cy={690} n={30} r={520} />
        </AbsoluteFill>
      ) : null}
    </AbsoluteFill>
  );
};
export const ctaSfx: Cue[] = [{ at: 0.5, sfx: "pop", vol: 0.3 }, { at: 2.75, sfx: "boom", vol: 0.35 }, { at: 3.3, sfx: "typing", vol: 0.28, dur: 0.6 }, { at: 3.9, sfx: "click", vol: 0.5 }, { at: 4.05, sfx: "ding", vol: 0.32 },
  { at: 4.55, sfx: "whoosh", vol: 0.22 }, { at: 5.9, sfx: "click", vol: 0.5 }, { at: 5.95, sfx: "pop", vol: 0.32 }, { at: 6.28, sfx: "click", vol: 0.5 }, { at: 6.33, sfx: "pop", vol: 0.32 },
  { at: 7.05, sfx: "whoosh", vol: 0.3 }, { at: 7.6, sfx: "boom", vol: 0.3 }, { at: 7.75, sfx: "sparkle", vol: 0.28 }, { at: 7.8, sfx: "ding", vol: 0.3 }];

export const DAY1_SCENES: Record<string, { C: React.FC<SceneProps>; sfx: Cue[] }> = {
  day: { C: DayOne, sfx: daySfx }, slow: { C: Slow, sfx: slowSfx }, nolaptop: { C: NoLaptop, sfx: noLaptopSfx }, zeropro: { C: ZeroPro, sfx: zeroProSfx },
  map1: { C: Map1, sfx: map1Sfx }, map2: { C: Map2, sfx: map2Sfx }, money: { C: Money, sfx: moneySfx }, daily: { C: Daily, sfx: dailySfx },
  prompt: { C: Prompt, sfx: promptSfx }, chai: { C: Chai, sfx: chaiSfx }, cta: { C: Cta, sfx: ctaSfx },
};
