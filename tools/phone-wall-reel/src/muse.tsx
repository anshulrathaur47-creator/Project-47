import React from "react";
import { AbsoluteFill } from "remotion";
import { Abs, Tap, center, shake } from "./day3";
import { C, Chip, DISPLAY, Glass, HEAVY, Icon, Phone, Stamp, eOut, eio, k01, pop, rise, typed } from "./ui";

// "Meta Muse India launch" promo scenes (2026-12-16). Brands and apps are shown by name only, with drawn UI: no real logos.
type SceneProps = { lt: number; d: number; handle: string };
type Sfx = "click" | "pop" | "ding" | "typing" | "whoosh" | "boom" | "sparkle" | "shutter" | "punch" | "glitch" | "riser";
type Cue = { at: number; sfx: Sfx; vol?: number; dur?: number };

const P: Record<string, React.ReactNode> = {
  food: <><path d="M3 11h18a9 9 0 01-18 0z" /><path d="M8 7c0-1.5 1-1.5 1-3M12 7c0-1.5 1-1.5 1-3M16 7c0-1.5 1-1.5 1-3" /></>,
  cart: <><path d="M2.5 3.5h3l2.4 11.2a1.5 1.5 0 001.5 1.2h8.2a1.5 1.5 0 001.4-1.1L21 8H6.6" /><circle cx="10" cy="20" r="1.4" /><circle cx="17" cy="20" r="1.4" /></>,
  ticket: <><path d="M3 7.5a1.5 1.5 0 011.5-1.5h15A1.5 1.5 0 0121 7.5v2a2.5 2.5 0 000 5v2a1.5 1.5 0 01-1.5 1.5h-15A1.5 1.5 0 013 16.5v-2a2.5 2.5 0 000-5z" /><path d="M14 6v12" strokeDasharray="2 2" /></>,
  plane: <path d="M21 15.5l-8-4.5V5a1.5 1.5 0 00-3 0v6l-8 4.5v2l8-2.5v4l-2.5 1.8V22l4-1.2 4 1.2v-1.2L13 19v-4l8 2.5z" />,
  lock: <><rect x="4.5" y="10.5" width="15" height="10" rx="2" /><path d="M8 10.5V7a4 4 0 018 0v3.5" /></>,
  mail: <><rect x="2.5" y="5" width="19" height="14" rx="2" /><path d="M3 6l9 7 9-7" /></>,
  shield: <><path d="M12 2.8l8 3v6c0 5-3.5 8.4-8 9.6-4.5-1.2-8-4.6-8-9.6v-6z" /><path d="M8.5 12l2.5 2.5 4.5-5" /></>,
  bulb: <><path d="M9 18h6M10 21h4" /><path d="M12 3a6 6 0 00-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0012 3z" /></>,
  bolt: <path d="M13 2L4 14h7l-1 8 9-12h-7z" />,
  bell: <><path d="M6 16V11a6 6 0 0112 0v5l1.5 2h-15z" /><path d="M10 20.5a2 2 0 004 0" /></>,
  star: <path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z" />,
  rupee: <><path d="M7 4h10M7 8.5h10M7 4h3.5a4.5 4.5 0 010 9H7l8 7.5" /></>,
};
const MI: React.FC<{ n: string; size?: number; color?: string; sw?: number }> = ({ n, size = 48, color = "#fff", sw = 2 }) =>
  P[n] ? <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" style={{ display: "block", flexShrink: 0 }}>{P[n]}</svg> : <Icon name={n} size={size} color={color} sw={sw} />;

const Title: React.FC<{ lt: number; at?: number; y?: number; size?: number; children: React.ReactNode; grad?: string }> = ({ lt, at = 0.05, y = 300, size = 120, children, grad }) => (
  <Abs x={0} y={y} w={1080} style={{ textAlign: "center", ...pop(lt, at, 0.4, 1.8) }}>
    <span style={{ fontFamily: DISPLAY, fontSize: size, letterSpacing: 3, lineHeight: 1.02, background: grad ?? `linear-gradient(175deg, #fff, ${C.yellow} 55%, ${C.orange})`, WebkitBackgroundClip: "text", color: "transparent", filter: `drop-shadow(0 0 30px ${C.pink}88)` }}>{children}</span>
  </Abs>
);
const Bub: React.FC<{ me?: boolean; children: React.ReactNode; style?: React.CSSProperties; color?: string }> = ({ me, children, style, color }) => (
  <div style={{ alignSelf: me ? "flex-end" : "flex-start", maxWidth: "82%", padding: "18px 24px", borderRadius: 28, borderBottomRightRadius: me ? 8 : 28, borderBottomLeftRadius: me ? 28 : 8,
    background: me ? (color ?? `linear-gradient(150deg, ${C.violet}, ${C.pink})`) : "rgba(255,255,255,0.12)", color: "#fff", fontFamily: HEAVY, fontWeight: 700, fontSize: 32, lineHeight: 1.3, ...style }}>{children}</div>
);
// the Muse "orb": our own drawn mark for the agent (not Meta's logo)
const Orb: React.FC<{ lt: number; size?: number }> = ({ lt, size = 120 }) => (
  <div style={{ width: size, height: size, borderRadius: "50%", background: `conic-gradient(from ${lt * 120}deg, ${C.violet}, ${C.pink}, ${C.orange}, #22d3ee, ${C.violet})`, padding: size * 0.06, boxSizing: "border-box", boxShadow: `0 0 ${size * 0.4}px ${C.pink}88` }}>
    <div style={{ width: "100%", height: "100%", borderRadius: "50%", background: "radial-gradient(circle at 35% 30%, #3a2a6a, #14101f 70%)", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <MI n="spark" size={size * 0.48} color={C.yellow} />
    </div>
  </div>
);

// 1. hook: an ordinary chatbot answer gets crossed out
export const MHook: React.FC<SceneProps> = ({ lt }) => (
  <AbsoluteFill>
    <Title lt={lt} at={0.05} y={250} size={130}>SIRF JAWAB?</Title>
    <Abs x={center(860)} y={470} w={860} style={{ ...rise(lt, 0.25, 0.4, 50), transform: `${rise(lt, 0.25, 0.4, 50).transform} ${shake(lt, 2.3, 16)}` }}>
      <Glass style={{ padding: 34, display: "flex", flexDirection: "column", gap: 20, background: "rgba(20,16,31,0.88)" }}>
        <Bub me>Weekend pe kya karun?</Bub>
        {lt > 0.9 ? <Bub style={pop(lt, 0.9, 0.3, 0.7)}>Aap movie dekh sakte ho, dinner kar sakte ho, ghoomne ja sakte ho…</Bub> : null}
      </Glass>
    </Abs>
    {lt > 2.15 ? <Abs x={0} y={640} w={1080} style={{ textAlign: "center", ...pop(lt, 2.15, 0.3, 2.4) }}><Stamp color={C.red} rot={-10} size={110}>BAS?</Stamp></Abs> : null}
  </AbsoluteFill>
);
export const mHookSfx: Cue[] = [{ at: 0.05, sfx: "boom", vol: 0.35 }, { at: 0.3, sfx: "pop", vol: 0.3 }, { at: 0.9, sfx: "pop", vol: 0.3 }, { at: 2.15, sfx: "punch", vol: 0.45 }];

// 2. the agent does the work: a checklist that ticks itself
const TODO: [string, string, number][] = [["food", "Khana order", 0.6], ["ticket", "Movie tickets", 1.1], ["cart", "Grocery", 1.6], ["plane", "Travel booking", 2.1]];
export const MDoes: React.FC<SceneProps> = ({ lt }) => (
  <AbsoluteFill>
    <Title lt={lt} y={250} size={118}>KAAM KHUD KAREGA</Title>
    <Abs x={center(820)} y={450} w={820}>
      <Glass style={{ padding: "26px 34px", background: "rgba(20,16,31,0.88)", ...rise(lt, 0.15, 0.4, 50) }}>
        {TODO.map(([ic, t, at], i) => {
          const done = lt > at + 0.35;
          return <div key={i} style={{ display: "flex", alignItems: "center", gap: 24, padding: "20px 6px", borderBottom: i < 3 ? `2px solid ${C.line}` : "none", ...rise(lt, at - 0.3, 0.3, 30) }}>
            <MI n={ic} size={56} color={C.yellow} />
            <div style={{ flex: 1, fontFamily: HEAVY, fontWeight: 800, fontSize: 40, color: done ? C.sub : "#fff", textDecoration: done ? "line-through" : "none" }}>{t}</div>
            <div style={{ width: 62, height: 62, borderRadius: 18, border: `3px solid ${done ? C.green : C.line}`, background: done ? C.green : "transparent", display: "flex", alignItems: "center", justifyContent: "center", ...(done ? pop(lt, at + 0.35, 0.25, 0.5) : {}) }}>
              {done ? <Icon name="check" size={44} color="#0b2a1e" sw={3.2} /> : null}
            </div>
          </div>;
        })}
      </Glass>
    </Abs>
  </AbsoluteFill>
);
export const mDoesSfx: Cue[] = TODO.map(([, , at]) => ({ at: at + 0.35, sfx: "click" as Sfx, vol: 0.45 })).concat([{ at: 2.6, sfx: "ding", vol: 0.3 }]);

// 3. launch: the name, the tag and an India stamp
export const MLaunch: React.FC<SceneProps> = ({ lt }) => (
  <AbsoluteFill>
    <Abs x={0} y={250} w={1080} style={{ display: "flex", justifyContent: "center", ...pop(lt, 0.15, 0.4) }}><Chip icon="user" color={C.pink}>Meta ka personal AI agent</Chip></Abs>
    <Abs x={center(300)} y={420} w={300} style={pop(lt, 1.6, 0.5, 0.2)}><Orb lt={lt} size={300} /></Abs>
    <Title lt={lt} at={2.3} y={760} size={230} grad={`linear-gradient(175deg, #fff, ${C.pink} 60%, ${C.violet})`}>MUSE</Title>
    {lt > 3.0 ? <Abs x={0} y={1040} w={1080} style={{ display: "flex", justifyContent: "center", ...pop(lt, 3.0, 0.35, 2.2) }}>
      <div style={{ transform: `rotate(-6deg) ${shake(lt, 3.1, 12)}`, borderRadius: 22, overflow: "hidden", border: "6px solid #fff", boxShadow: "0 0 40px rgba(255,255,255,0.4)" }}>
        <div style={{ height: 30, background: "#ff9933" }} /><div style={{ padding: "6px 46px", background: "#ffffff", fontFamily: DISPLAY, fontSize: 64, color: "#0a2a7a", letterSpacing: 3 }}>INDIA MEIN LAUNCH</div><div style={{ height: 30, background: "#138808" }} />
      </div>
    </Abs> : null}
  </AbsoluteFill>
);
export const mLaunchSfx: Cue[] = [{ at: 0.15, sfx: "pop", vol: 0.35 }, { at: 1.6, sfx: "whoosh", vol: 0.3 }, { at: 2.3, sfx: "boom", vol: 0.4 }, { at: 2.35, sfx: "sparkle", vol: 0.2 }, { at: 3.0, sfx: "punch", vol: 0.45 }];

// 4. till now: chatbots only gave ideas
export const MOld: React.FC<SceneProps> = ({ lt }) => (
  <AbsoluteFill>
    <Abs x={0} y={250} w={1080} style={{ textAlign: "center", ...rise(lt, 0.05, 0.35) }}><span style={{ fontFamily: HEAVY, fontWeight: 800, fontSize: 52, color: C.sub, letterSpacing: 6 }}>ABHI TAK…</span></Abs>
    <Abs x={center(400)} y={360} w={400} style={{ ...rise(lt, 0.1, 0.45, 80), filter: "grayscale(0.7)" }}>
      <Phone w={400} glow="#888">
        <div style={{ position: "absolute", inset: 0, background: "#1a1a22", padding: "70px 22px", display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ fontFamily: HEAVY, fontWeight: 800, fontSize: 24, color: "#aaa", textAlign: "center" }}>Chatbot</div>
          {["Idea 1: …", "Idea 2: …", "Idea 3: …", "Idea 4: …"].map((s, i) => <div key={i} style={{ display: "flex", gap: 12, alignItems: "center", padding: "14px 16px", borderRadius: 18, background: "rgba(255,255,255,0.08)", fontFamily: HEAVY, fontWeight: 700, fontSize: 24, color: "#ccc", ...rise(lt, 0.5 + i * 0.3, 0.3, 20) }}><MI n="bulb" size={30} color="#ffd84d" />{s}</div>)}
        </div>
      </Phone>
    </Abs>
    {lt > 1.7 ? <Abs x={0} y={680} w={1080} style={{ textAlign: "center", ...pop(lt, 1.7, 0.3, 2.2) }}><Stamp color={C.yellow} rot={8} size={96}>SIRF IDEAS</Stamp></Abs> : null}
  </AbsoluteFill>
);
export const mOldSfx: Cue[] = [{ at: 0.1, sfx: "whoosh", vol: 0.25 }, { at: 0.5, sfx: "pop", vol: 0.2 }, { at: 0.8, sfx: "pop", vol: 0.2 }, { at: 1.1, sfx: "pop", vol: 0.2 }, { at: 1.7, sfx: "punch", vol: 0.4 }];

// 5. but Muse is different: ideas vs action
export const MDiff: React.FC<SceneProps> = ({ lt }) => (
  <AbsoluteFill>
    <Title lt={lt} y={260} size={110}>MUSE ALAG HAI</Title>
    {[["CHATBOT", "bulb", "Ideas deta hai", "#9a9ab0", -1], ["MUSE", "bolt", "Kaam karta hai", C.yellow, 1]].map(([h, ic, s, col, side], i) => (
      <Abs key={i} x={(side as number) < 0 ? 70 : 560} y={470} w={450} style={rise(lt, 0.2 + i * 0.25, 0.35, 50)}>
        <Glass style={{ padding: "34px 20px", textAlign: "center", background: "rgba(20,16,31,0.88)", border: `3px solid ${col}`, transform: i ? `scale(${1 + 0.06 * Math.sin(lt * 6)})` : "scale(0.94)" }}>
          <div style={{ display: "flex", justifyContent: "center" }}><MI n={ic as string} size={110} color={col as string} /></div>
          <div style={{ fontFamily: DISPLAY, fontSize: 70, color: col as string, marginTop: 10 }}>{h}</div>
          <div style={{ fontFamily: HEAVY, fontWeight: 800, fontSize: 32, color: "#fff" }}>{s}</div>
        </Glass>
      </Abs>
    ))}
    <Abs x={center(120)} y={610} w={120} style={{ textAlign: "center", ...pop(lt, 0.5, 0.3) }}><span style={{ fontFamily: DISPLAY, fontSize: 80, color: "#fff" }}>VS</span></Abs>
  </AbsoluteFill>
);
export const mDiffSfx: Cue[] = [{ at: 0.2, sfx: "pop", vol: 0.3 }, { at: 0.45, sfx: "pop", vol: 0.3 }, { at: 0.5, sfx: "punch", vol: 0.35 }];

// 6. where: an iOS app chat and a WhatsApp-style chat (generic UI, no logos)
const ChatScreen: React.FC<{ lt: number; green?: boolean; title: string }> = ({ lt, green, title }) => (
  <div style={{ position: "absolute", inset: 0, background: green ? "#0b1d17" : "#120e24", display: "flex", flexDirection: "column" }}>
    <div style={{ padding: "64px 18px 14px", display: "flex", alignItems: "center", gap: 12, background: green ? "#12352a" : "#1e1840" }}>
      <Orb lt={lt} size={46} /><div style={{ fontFamily: HEAVY, fontWeight: 800, fontSize: 24, color: "#fff" }}>{title}</div>
    </div>
    <div style={{ flex: 1, padding: 16, display: "flex", flexDirection: "column", gap: 12 }}>
      <Bub me color={green ? "#1f7a55" : undefined} style={{ fontSize: 20, padding: "12px 16px", ...rise(lt, 0.6, 0.3, 20) }}>Dinner order kar do</Bub>
      <Bub style={{ fontSize: 20, padding: "12px 16px", ...rise(lt, 1.3, 0.3, 20) }}>Ho gaya ✓ Cart ready, approve karein?</Bub>
    </div>
  </div>
);
export const MWhere: React.FC<SceneProps> = ({ lt }) => (
  <AbsoluteFill>
    <Abs x={70} y={330} w={420} style={{ ...rise(lt, 0.05, 0.45, 120), transform: `${rise(lt, 0.05, 0.45, 120).transform} rotate(-6deg)` }}><Phone w={420} glow={C.violet}><ChatScreen lt={lt} title="Muse" /></Phone></Abs>
    <Abs x={590} y={360} w={420} style={{ ...rise(lt, 1.5, 0.45, 120), transform: `${rise(lt, 1.5, 0.45, 120).transform} rotate(6deg)` }}><Phone w={420} glow={C.green}><ChatScreen lt={lt - 1.4} green title="Muse · WhatsApp" /></Phone></Abs>
    <Abs x={70} y={230} w={420} style={{ display: "flex", justifyContent: "center", ...pop(lt, 1.2, 0.3) }}><Chip color={C.violet}>iOS</Chip></Abs>
    <Abs x={590} y={230} w={420} style={{ display: "flex", justifyContent: "center", ...pop(lt, 1.8, 0.3) }}><Chip icon="chat" color={C.green}>WhatsApp</Chip></Abs>
  </AbsoluteFill>
);
export const mWhereSfx: Cue[] = [{ at: 0.05, sfx: "whoosh", vol: 0.3 }, { at: 1.2, sfx: "pop", vol: 0.35 }, { at: 1.5, sfx: "whoosh", vol: 0.3 }, { at: 1.8, sfx: "pop", vol: 0.35 }, { at: 2.7, sfx: "ding", vol: 0.25 }];

// 7. background: the phone is locked, the agent keeps working
const NOTE: [string, number][] = [["Options compare ho rahe hain…", 0.9], ["Booking form bhar diya ✓", 1.6], ["Cart ready — approve karein?", 2.3]];
export const MBg: React.FC<SceneProps> = ({ lt }) => (
  <AbsoluteFill>
    <Title lt={lt} y={230} size={104}>BACKGROUND MEIN</Title>
    <Abs x={center(460)} y={380} w={460} style={rise(lt, 0.1, 0.45, 100)}>
      <Phone w={460} glow={C.pink}>
        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(170deg, #3a1a7a, #7a1f6a 60%, #2a0f4a)", display: "flex", flexDirection: "column", alignItems: "center", paddingTop: 90 }}>
          <MI n="lock" size={40} color="#fff" />
          <div style={{ fontFamily: HEAVY, fontWeight: 600, fontSize: 120, color: "#fff", lineHeight: 1.1 }}>9:41</div>
          <div style={{ fontFamily: HEAVY, fontWeight: 600, fontSize: 24, color: "rgba(255,255,255,0.75)", marginBottom: 30 }}>App band hai</div>
          {NOTE.map(([s, at], i) => lt > at ? <div key={i} style={{ width: "88%", marginBottom: 14, padding: "16px 18px", borderRadius: 24, background: "rgba(255,255,255,0.18)", display: "flex", gap: 14, alignItems: "center", ...pop(lt, at, 0.3, 0.8) }}>
            <Orb lt={lt} size={48} /><div style={{ fontFamily: HEAVY, fontWeight: 700, fontSize: 22, color: "#fff", lineHeight: 1.25 }}><b>Muse</b><br />{s}</div></div> : null)}
        </div>
      </Phone>
    </Abs>
  </AbsoluteFill>
);
export const mBgSfx: Cue[] = NOTE.map(([, at]) => ({ at, sfx: "ding" as Sfx, vol: 0.28 }));

// 8. tasks: food, grocery, movie tickets, travel
const TASK: [string, string, number, string][] = [["food", "KHANA", 0.5, C.orange], ["cart", "GROCERY", 1.1, C.green], ["ticket", "MOVIE TICKETS", 1.95, C.pink], ["plane", "TRAVEL", 3.2, "#22d3ee"]];
export const MTasks: React.FC<SceneProps> = ({ lt }) => (
  <AbsoluteFill>
    {TASK.map(([ic, t, at, col], i) => (
      <Abs key={i} x={i % 2 ? 560 : 70} y={300 + Math.floor(i / 2) * 470} w={450} style={pop(lt, at, 0.35, 0.3)}>
        <Glass style={{ height: 420, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 24, background: "rgba(20,16,31,0.85)", border: `3px solid ${col}`, boxShadow: `0 0 40px ${col}55` }}>
          <MI n={ic} size={150} color={col} sw={1.8} />
          <div style={{ fontFamily: DISPLAY, fontSize: 58, color: "#fff", letterSpacing: 2, textAlign: "center", lineHeight: 1 }}>{t}</div>
        </Glass>
      </Abs>
    ))}
  </AbsoluteFill>
);
export const mTasksSfx: Cue[] = TASK.map(([, , at]) => ({ at, sfx: "pop" as Sfx, vol: 0.4 }));

// 9. brands: names pop in as they are said, all wired to the Muse orb
const BR: [string, number][] = [["Zomato", 1.5], ["Swiggy", 2.28], ["Blinkit", 2.98], ["BigBasket", 3.78], ["BookMyShow", 4.78], ["MakeMyTrip", 5.62], ["Urban Company", 6.76]];
const BCOL = [C.red, C.orange, C.yellow, C.green, C.pink, "#22d3ee", C.violet];
export const MBrands: React.FC<SceneProps> = ({ lt }) => {
  const cx = 540, cy = 800;
  const pos = BR.map((_, i) => { const a = -Math.PI / 2 + (i / BR.length) * Math.PI * 2; return [cx + Math.cos(a) * 360, cy + Math.sin(a) * 400]; });
  return (
    <AbsoluteFill>
      <Abs x={0} y={190} w={1080} style={{ textAlign: "center", ...rise(lt, 0.05, 0.35) }}><span style={{ fontFamily: HEAVY, fontWeight: 800, fontSize: 46, color: "#fff", letterSpacing: 4 }}>LAUNCH PAR HI CONNECTED</span></Abs>
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
        {pos.map(([x, y], i) => { const k = eOut(k01(lt, BR[i][1], 0.35)); return k > 0 ? <line key={i} x1={cx} y1={cy} x2={cx + (x - cx) * k} y2={cy + (y - cy) * k} stroke={BCOL[i]} strokeWidth={4} strokeDasharray="10 10" strokeDashoffset={-lt * 60} opacity={0.8} /> : null; })}
      </svg>
      <Abs x={cx - 110} y={cy - 110} w={220} style={pop(lt, 0.1, 0.4)}><Orb lt={lt} size={220} /></Abs>
      {BR.map(([n, at], i) => lt > at ? (
        <Abs key={i} x={pos[i][0] - 200} y={pos[i][1] - 45} w={400} style={{ display: "flex", justifyContent: "center", ...pop(lt, at, 0.32, 0.3) }}>
          <div style={{ padding: "18px 30px", borderRadius: 999, background: "rgba(20,16,31,0.9)", border: `3px solid ${BCOL[i]}`, boxShadow: `0 0 28px ${BCOL[i]}77`, fontFamily: HEAVY, fontWeight: 900, fontSize: 40, color: "#fff", whiteSpace: "nowrap" }}>{n}</div>
        </Abs>) : null)}
    </AbsoluteFill>
  );
};
export const mBrandsSfx: Cue[] = BR.map(([, at]) => ({ at, sfx: "pop" as Sfx, vol: 0.38 }));

// 10. 20+ brands counter
export const MTwenty: React.FC<SceneProps> = ({ lt }) => {
  const n = Math.round(20 * eio(k01(lt, 0.2, 1.0)));
  return (
    <AbsoluteFill>
      <Abs x={0} y={330} w={1080} style={{ textAlign: "center", ...pop(lt, 0.1, 0.4, 1.6) }}>
        <span style={{ fontFamily: DISPLAY, fontSize: 420, lineHeight: 1, background: `linear-gradient(175deg, #fff, ${C.yellow} 50%, ${C.orange})`, WebkitBackgroundClip: "text", color: "transparent", filter: `drop-shadow(0 0 50px ${C.orange}aa)` }}>{n}{lt > 1.2 ? "+" : ""}</span>
      </Abs>
      <Abs x={0} y={800} w={1080} style={{ textAlign: "center", ...rise(lt, 1.0, 0.4) }}><span style={{ fontFamily: HEAVY, fontWeight: 900, fontSize: 70, color: "#fff" }}>INDIAN BRANDS</span></Abs>
      <Abs x={0} y={910} w={1080} style={{ display: "flex", justifyContent: "center", ...pop(lt, 1.6, 0.35) }}><Chip icon="link" color={C.green}>Ek hi agent se connect</Chip></Abs>
    </AbsoluteFill>
  );
};
export const mTwentySfx: Cue[] = [{ at: 0.1, sfx: "boom", vol: 0.35 }, { at: 0.2, sfx: "typing", vol: 0.2, dur: 1.0 }, { at: 1.2, sfx: "punch", vol: 0.4 }, { at: 1.6, sfx: "pop", vol: 0.3 }];

// 11. talk normally: typed request
const ASK = "Kal shaam 2 movie tickets aur dinner book kar do";
export const MTalk: React.FC<SceneProps> = ({ lt }) => (
  <AbsoluteFill>
    <Title lt={lt} y={240} size={110}>BAS BOLO</Title>
    <Abs x={center(880)} y={430} w={880} style={rise(lt, 0.1, 0.4, 60)}>
      <Glass style={{ padding: 30, display: "flex", flexDirection: "column", gap: 18, background: "rgba(20,16,31,0.88)", minHeight: 420 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}><Orb lt={lt} size={64} /><span style={{ fontFamily: HEAVY, fontWeight: 800, fontSize: 32, color: "#fff" }}>Muse</span></div>
        {lt > 2.0 ? <Bub me style={pop(lt, 2.0, 0.25, 0.8)}>{ASK}</Bub> : null}
        {lt > 2.6 ? <Bub style={pop(lt, 2.6, 0.25, 0.8)}>Theek hai, kaam shuru ✓</Bub> : null}
        <div style={{ marginTop: "auto", height: 76, borderRadius: 38, border: `2.5px solid ${lt < 2 ? C.yellow : C.line}`, display: "flex", alignItems: "center", padding: "0 26px", fontFamily: HEAVY, fontWeight: 700, fontSize: 28, color: "#fff" }}>
          {lt < 2 ? <>{typed(ASK, lt, 0.4, 32)}<span style={{ opacity: Math.floor(lt * 3) % 2 }}>|</span></> : <span style={{ color: C.sub }}>Message…</span>}
        </div>
      </Glass>
    </Abs>
    <Tap lt={lt} at={1.92} x={center(880) + 800} y={810} />
  </AbsoluteFill>
);
export const mTalkSfx: Cue[] = [{ at: 0.4, sfx: "typing", vol: 0.25, dur: 1.5 }, { at: 1.95, sfx: "click", vol: 0.5 }, { at: 2.0, sfx: "whoosh", vol: 0.22 }, { at: 2.6, sfx: "ding", vol: 0.3 }];

// 12. compare options
export const MCompare: React.FC<SceneProps> = ({ lt }) => (
  <AbsoluteFill>
    <Title lt={lt} y={240} size={104}>OPTIONS COMPARE</Title>
    {[0, 1, 2].map((i) => {
      const best = i === 1, win = lt > 1.5 && best;
      return <Abs key={i} x={center(820)} y={430 + i * 190} w={820} style={rise(lt, 0.2 + i * 0.2, 0.3, 40)}>
        <Glass style={{ padding: "24px 30px", display: "flex", alignItems: "center", gap: 22, background: "rgba(20,16,31,0.88)", border: `3px solid ${win ? C.green : C.line}`, transform: win ? "scale(1.05)" : lt > 1.5 ? "scale(0.96)" : "none", opacity: lt > 1.5 && !best ? 0.55 : 1 }}>
          <MI n="ticket" size={56} color={C.pink} />
          <div style={{ flex: 1, fontFamily: HEAVY, fontWeight: 800, fontSize: 36, color: "#fff" }}>Option {i + 1}</div>
          <div style={{ display: "flex", gap: 4 }}>{Array.from({ length: 5 }, (_, j) => <MI key={j} n="star" size={30} color={j < [3, 5, 4][i] ? C.yellow : "#555"} />)}</div>
          {win ? <div style={{ ...pop(lt, 1.5, 0.3), padding: "8px 18px", borderRadius: 14, background: C.green, fontFamily: HEAVY, fontWeight: 900, fontSize: 26, color: "#0b2a1e" }}>BEST</div> : null}
        </Glass>
      </Abs>;
    })}
  </AbsoluteFill>
);
export const mCompareSfx: Cue[] = [{ at: 0.2, sfx: "pop", vol: 0.25 }, { at: 0.4, sfx: "pop", vol: 0.25 }, { at: 0.6, sfx: "pop", vol: 0.25 }, { at: 1.5, sfx: "ding", vol: 0.35 }];

// 13. forms fill themselves
const FORM: [string, string][] = [["Naam", "Rahul"], ["Seats", "2"], ["Time", "Kal, 7:30 PM"]];
export const MForms: React.FC<SceneProps> = ({ lt }) => (
  <AbsoluteFill>
    <Title lt={lt} y={240} size={110}>FORMS BHAREGA</Title>
    <Abs x={center(820)} y={430} w={820} style={rise(lt, 0.05, 0.35, 50)}>
      <Glass style={{ padding: "30px 34px", background: "rgba(20,16,31,0.88)" }}>
        {FORM.map(([l, v], i) => <div key={i} style={{ marginBottom: 22 }}>
          <div style={{ fontFamily: HEAVY, fontWeight: 700, fontSize: 26, color: C.sub }}>{l}</div>
          <div style={{ height: 74, borderRadius: 18, border: `2.5px solid ${lt > 0.3 + i * 0.35 ? C.violet : C.line}`, display: "flex", alignItems: "center", padding: "0 22px", fontFamily: HEAVY, fontWeight: 800, fontSize: 34, color: "#fff" }}>{typed(v, lt, 0.3 + i * 0.35, 30)}</div>
        </div>)}
      </Glass>
    </Abs>
  </AbsoluteFill>
);
export const mFormsSfx: Cue[] = [{ at: 0.3, sfx: "typing", vol: 0.25, dur: 1.0 }];

// 14. cart / booking ready
export const MCart: React.FC<SceneProps> = ({ lt }) => (
  <AbsoluteFill>
    <Abs x={center(760)} y={380} w={760} style={pop(lt, 0.05, 0.4, 0.5)}>
      <Glass style={{ padding: "40px 40px", textAlign: "center", background: "rgba(20,16,31,0.9)", border: `3px solid ${C.green}` }}>
        <div style={{ display: "flex", justifyContent: "center" }}><MI n="cart" size={150} color={C.green} sw={1.8} /></div>
        <div style={{ fontFamily: HEAVY, fontWeight: 900, fontSize: 44, color: "#fff", marginTop: 10 }}>Cart / Booking</div>
      </Glass>
    </Abs>
    {lt > 0.5 ? <Abs x={0} y={760} w={1080} style={{ textAlign: "center", ...pop(lt, 0.5, 0.3, 2.2) }}><Stamp color={C.green} rot={-8} size={120}>READY ✓</Stamp></Abs> : null}
  </AbsoluteFill>
);
export const mCartSfx: Cue[] = [{ at: 0.05, sfx: "pop", vol: 0.35 }, { at: 0.5, sfx: "punch", vol: 0.4 }, { at: 0.55, sfx: "ding", vol: 0.3 }];

// 15. no tension: email and purchase are locked behind your approval
export const MSafe: React.FC<SceneProps> = ({ lt }) => (
  <AbsoluteFill>
    <Title lt={lt} y={240} size={112}>TENSION MAT LO</Title>
    <Abs x={center(300)} y={420} w={300} style={{ display: "flex", justifyContent: "center", ...pop(lt, 0.3, 0.4) }}><MI n="shield" size={300} color={C.green} sw={1.5} /></Abs>
    {[["mail", "Email bhejna", 1.2], ["cart", "Purchase final", 2.4]].map(([ic, s, at], i) => (
      <Abs key={i} x={center(780)} y={790 + i * 150} w={780} style={rise(lt, at as number, 0.3, 40)}>
        <Glass style={{ padding: "22px 30px", display: "flex", alignItems: "center", gap: 22, background: "rgba(20,16,31,0.88)" }}>
          <MI n={ic as string} size={56} color={C.yellow} /><div style={{ flex: 1, fontFamily: HEAVY, fontWeight: 800, fontSize: 36, color: "#fff" }}>{s}</div><MI n="lock" size={52} color={C.red} />
        </Glass>
      </Abs>
    ))}
  </AbsoluteFill>
);
export const mSafeSfx: Cue[] = [{ at: 0.3, sfx: "pop", vol: 0.35 }, { at: 1.2, sfx: "click", vol: 0.35 }, { at: 2.4, sfx: "click", vol: 0.35 }];

// 16. approval dialog, tapped
export const MApprove: React.FC<SceneProps> = ({ lt }) => {
  const ok = lt > 2.2;
  return (
    <AbsoluteFill>
      <Abs x={center(820)} y={430} w={820} style={pop(lt, 0.05, 0.4, 0.6)}>
        <Glass style={{ padding: "40px 40px", textAlign: "center", background: "rgba(20,16,31,0.92)" }}>
          <div style={{ display: "flex", justifyContent: "center" }}><Orb lt={lt} size={110} /></div>
          <div style={{ fontFamily: HEAVY, fontWeight: 900, fontSize: 46, color: "#fff", marginTop: 20 }}>Purchase final karein?</div>
          <div style={{ fontFamily: HEAVY, fontWeight: 600, fontSize: 30, color: C.sub, marginTop: 8 }}>Aapki approval ke bina kuch nahi hoga</div>
          <div style={{ display: "flex", gap: 24, marginTop: 34 }}>
            <div style={{ flex: 1, padding: "22px 0", borderRadius: 22, border: `2.5px solid ${C.line}`, fontFamily: HEAVY, fontWeight: 800, fontSize: 34, color: C.sub }}>Cancel</div>
            <div style={{ flex: 1, padding: "22px 0", borderRadius: 22, background: ok ? C.green : `linear-gradient(150deg, ${C.violet}, ${C.pink})`, fontFamily: HEAVY, fontWeight: 900, fontSize: 34, color: "#fff", transform: lt > 2.1 && lt < 2.3 ? "scale(0.94)" : "none" }}>{ok ? "Approved ✓" : "Approve"}</div>
          </div>
        </Glass>
      </Abs>
      <Tap lt={lt} at={2.1} x={center(820) + 620} y={830} />
      {ok ? <Abs x={0} y={1000} w={1080} style={{ textAlign: "center", ...pop(lt, 2.4, 0.3, 2.0) }}><Stamp color={C.yellow} rot={-6} size={92}>CONTROL AAPKA</Stamp></Abs> : null}
    </AbsoluteFill>
  );
};
export const mApproveSfx: Cue[] = [{ at: 0.05, sfx: "pop", vol: 0.35 }, { at: 2.1, sfx: "click", vol: 0.5 }, { at: 2.25, sfx: "ding", vol: 0.35 }, { at: 2.4, sfx: "punch", vol: 0.35 }];

// 17. basic plan free
export const MFree: React.FC<SceneProps> = ({ lt }) => (
  <AbsoluteFill>
    <Abs x={0} y={250} w={1080} style={{ textAlign: "center", ...rise(lt, 0.05, 0.35) }}><span style={{ fontFamily: HEAVY, fontWeight: 800, fontSize: 50, color: "#fff", letterSpacing: 4 }}>SABSE BADHIYA BAAT?</span></Abs>
    <Abs x={center(760)} y={420} w={760} style={rise(lt, 1.3, 0.4, 60)}>
      <Glass style={{ padding: "40px 40px", textAlign: "center", background: "rgba(20,16,31,0.9)", border: `3px solid ${C.green}`, boxShadow: `0 0 50px ${C.green}55` }}>
        <div style={{ fontFamily: HEAVY, fontWeight: 800, fontSize: 40, color: C.sub, letterSpacing: 4 }}>BASIC PLAN</div>
        <div style={{ fontFamily: DISPLAY, fontSize: 220, lineHeight: 1.05, color: C.green, filter: `drop-shadow(0 0 30px ${C.green}aa)`, ...(lt > 3.3 ? pop(lt, 3.3, 0.4, 2.0) : { color: C.sub }) }}>{lt > 3.3 ? "FREE" : "₹ ?"}</div>
      </Glass>
    </Abs>
  </AbsoluteFill>
);
export const mFreeSfx: Cue[] = [{ at: 0.05, sfx: "riser", vol: 0.12 }, { at: 1.3, sfx: "whoosh", vol: 0.3 }, { at: 3.3, sfx: "boom", vol: 0.4 }, { at: 3.35, sfx: "sparkle", vol: 0.25 }];

// 18. paid plans for heavy users
export const MPaid: React.FC<SceneProps> = ({ lt }) => {
  const v = Math.round(1799 * eio(k01(lt, 1.0, 1.1)));
  return (
    <AbsoluteFill>
      <Abs x={0} y={250} w={1080} style={{ display: "flex", justifyContent: "center", ...pop(lt, 0.1, 0.35) }}><Chip icon="bolt" color={C.orange}>Heavy users ke liye</Chip></Abs>
      <Abs x={center(760)} y={420} w={760} style={rise(lt, 0.4, 0.4, 60)}>
        <Glass style={{ padding: "40px 40px", textAlign: "center", background: "rgba(20,16,31,0.9)", border: `3px solid ${C.orange}`, boxShadow: `0 0 50px ${C.orange}55` }}>
          <div style={{ fontFamily: HEAVY, fontWeight: 800, fontSize: 40, color: C.sub, letterSpacing: 4 }}>PAID PLANS</div>
          <div style={{ fontFamily: DISPLAY, fontSize: 190, lineHeight: 1.05, color: C.yellow, filter: `drop-shadow(0 0 30px ${C.orange}aa)` }}>₹{v.toLocaleString("en-IN")}</div>
          <div style={{ fontFamily: HEAVY, fontWeight: 800, fontSize: 40, color: "#fff" }}>per month se</div>
        </Glass>
      </Abs>
    </AbsoluteFill>
  );
};
export const mPaidSfx: Cue[] = [{ at: 0.1, sfx: "pop", vol: 0.35 }, { at: 1.0, sfx: "typing", vol: 0.2, dur: 1.1 }, { at: 2.1, sfx: "ding", vol: 0.35 }];

// 19. CTA
export const MCta: React.FC<SceneProps> = ({ lt, handle }) => {
  const FOL = 4.6, following = lt > FOL;
  return (
    <AbsoluteFill>
      <Title lt={lt} y={230} size={120}>ABHI TRY KARO</Title>
      <Abs x={0} y={400} w={1080} style={{ display: "flex", justifyContent: "center", gap: 26 }}>
        <div style={pop(lt, 2.0, 0.3)}><Chip color={C.violet}>iOS</Chip></div>
        <div style={pop(lt, 2.4, 0.3)}><Chip icon="chat" color={C.green}>WhatsApp</Chip></div>
      </Abs>
      <Abs x={center(260)} y={540} w={260} style={pop(lt, 0.5, 0.4)}><Orb lt={lt} size={260} /></Abs>
      <Abs x={0} y={840} w={1080} style={{ textAlign: "center", ...rise(lt, 4.6, 0.4) }}><span style={{ fontFamily: HEAVY, fontWeight: 900, fontSize: 52, color: "#fff" }}>Daily kaam → <span style={{ color: C.yellow }}>AI</span> ke bharose</span></Abs>
      <Abs x={center(860)} y={960} w={860} style={rise(lt, 3.0, 0.4, 60)}>
        <Glass style={{ padding: "22px 26px", display: "flex", alignItems: "center", gap: 20, background: "rgba(20,16,31,0.9)" }}>
          <div style={{ width: 90, height: 90, borderRadius: 45, background: `conic-gradient(${C.yellow}, ${C.pink}, ${C.violet}, ${C.yellow})`, padding: 5, boxSizing: "border-box" }}>
            <div style={{ width: "100%", height: "100%", borderRadius: "50%", background: "#221d33", display: "flex", alignItems: "center", justifyContent: "center" }}><Icon name="user" size={46} color="#fff" /></div>
          </div>
          <div style={{ flex: 1 }}><div style={{ fontFamily: HEAVY, fontWeight: 800, fontSize: 32, color: "#fff" }}>{handle}</div><div style={{ fontFamily: HEAVY, fontWeight: 500, fontSize: 22, color: C.sub }}>AI updates, Hinglish mein</div></div>
          <div style={{ padding: "16px 26px", borderRadius: 18, background: following ? "rgba(255,255,255,0.12)" : `linear-gradient(150deg, ${C.violet}, ${C.pink})`, border: following ? `2px solid ${C.green}` : "none", color: following ? C.green : "#fff", fontFamily: HEAVY, fontWeight: 800, fontSize: 26 }}>{following ? "Following ✓" : "Follow"}</div>
        </Glass>
      </Abs>
      <Tap lt={lt} at={FOL - 0.05} x={center(860) + 760} y={1022} />
    </AbsoluteFill>
  );
};
export const mCtaSfx: Cue[] = [{ at: 0.05, sfx: "boom", vol: 0.35 }, { at: 2.0, sfx: "pop", vol: 0.3 }, { at: 2.4, sfx: "pop", vol: 0.3 }, { at: 4.55, sfx: "click", vol: 0.5 }, { at: 4.6, sfx: "ding", vol: 0.3 }];

export const MUSE_SCENES: Record<string, { C: React.FC<SceneProps>; sfx: Cue[] }> = {
  mhook: { C: MHook, sfx: mHookSfx }, mdoes: { C: MDoes, sfx: mDoesSfx }, mlaunch: { C: MLaunch, sfx: mLaunchSfx }, mold: { C: MOld, sfx: mOldSfx }, mdiff: { C: MDiff, sfx: mDiffSfx },
  mwhere: { C: MWhere, sfx: mWhereSfx }, mbg: { C: MBg, sfx: mBgSfx }, mtasks: { C: MTasks, sfx: mTasksSfx }, mbrands: { C: MBrands, sfx: mBrandsSfx }, mtwenty: { C: MTwenty, sfx: mTwentySfx },
  mtalk: { C: MTalk, sfx: mTalkSfx }, mcompare: { C: MCompare, sfx: mCompareSfx }, mforms: { C: MForms, sfx: mFormsSfx }, mcart: { C: MCart, sfx: mCartSfx }, msafe: { C: MSafe, sfx: mSafeSfx },
  mapprove: { C: MApprove, sfx: mApproveSfx }, mfree: { C: MFree, sfx: mFreeSfx }, mpaid: { C: MPaid, sfx: mPaidSfx }, mcta: { C: MCta, sfx: mCtaSfx },
};
