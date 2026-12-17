import React from "react";
import { AbsoluteFill } from "remotion";
import { C, Chip, DISPLAY, Glass, HEAVY, Icon, MONO, Phone, ReelScreen, Stamp, back, clamp, eOut, eio, k01, pop, rise, typed } from "./ui";

// Scenes for the "free AI model API" promo (VO only, no logos: a generic AI desktop app).
type P = { lt: number; d: number; handle: string };
const shake = (lt: number, at: number, amp = 14, d = 0.35) => { const x = (lt - at) / d; if (x < 0 || x > 1) return "none"; const a = amp * (1 - x); return `translate(${Math.sin(x * 48) * a}px, ${Math.cos(x * 37) * a * 0.6}px)`; };
const Abs: React.FC<{ x: number; y: number; w?: number; style?: React.CSSProperties; children?: React.ReactNode }> = ({ x, y, w, style, children }) => (
  <div style={{ position: "absolute", left: x, top: y, width: w, ...style }}>{children}</div>
);
const center = (w: number) => 540 - w / 2;
const Tap: React.FC<{ lt: number; at: number; x: number; y: number }> = ({ lt, at, x, y }) => {
  const k = k01(lt, at, 0.45);
  if (lt < at - 0.25 || k >= 1) return null;
  const pre = clamp((lt - (at - 0.25)) / 0.25);
  return (
    <>
      <div style={{ position: "absolute", left: x - 22, top: y - 22, width: 44, height: 44, borderRadius: 22, background: "rgba(255,255,255,0.85)", opacity: lt < at ? pre : 1 - k }} />
      {lt >= at ? <div style={{ position: "absolute", left: x - 70, top: y - 70, width: 140, height: 140, borderRadius: 70, border: "4px solid #fff", opacity: 1 - k, transform: `scale(${0.3 + 0.9 * eOut(k)})` }} /> : null}
    </>
  );
};
const AppIcon: React.FC<{ s?: number }> = ({ s = 64 }) => (
  <div style={{ width: s, height: s, borderRadius: s * 0.28, background: `linear-gradient(150deg, ${C.violet}, ${C.pink} 60%, ${C.orange})`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><Icon name="spark" size={s * 0.6} color="#fff" /></div>
);
// small honest disclaimer, sits above the captions
export const Disclaimer: React.FC<{ lt: number; at?: number }> = ({ lt, at = 0.3 }) => (
  <Abs x={0} y={1205} w={1080} style={{ display: "flex", justifyContent: "center", opacity: clamp((lt - at) / 0.3) * 0.92 }}>
    <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 20px", borderRadius: 999, background: "rgba(7,6,26,0.78)", border: `1.5px solid ${C.line}`, fontFamily: HEAVY, fontWeight: 600, fontSize: 22, color: "rgba(255,255,255,0.8)" }}>
      <span style={{ color: C.yellow, fontWeight: 800 }}>ⓘ</span>Third-party API · Anthropic ki official service nahi
    </div>
  </Abs>
);

// 1. "Tum Claude ke liye har mahine paise bhar rahe ho?"  (0.0 - 2.45)
const BILLS = ["JAN", "FEB", "MAR", "APR", "MAY"];
export const Bill: React.FC<P> = ({ lt }) => (
  <AbsoluteFill style={{ perspective: 1600 }}>
    <Abs x={0} y={150} w={1080} style={{ display: "flex", justifyContent: "center", ...pop(lt, 0.15) }}><Chip icon="clock" color={C.red}>HAR MAHINE</Chip></Abs>
    <div style={{ position: "absolute", left: center(480), top: 280, transform: `rotateY(${10 - 6 * eio(clamp(lt / 2.4))}deg) ${shake(lt, 1.6, 10)}`, ...rise(lt, -0.2, 0.4, 80) }}>
      <Phone w={480} glow={C.red}>
        <AbsoluteFill style={{ background: "linear-gradient(170deg, #1a1530, #0a0814)" }}>
          <div style={{ textAlign: "center", marginTop: 90, fontFamily: HEAVY, fontWeight: 600, fontSize: 104, color: "#fff", letterSpacing: -2 }}>9:41</div>
          <div style={{ textAlign: "center", fontFamily: HEAVY, fontWeight: 500, fontSize: 24, color: C.sub }}>Monday</div>
          <div style={{ position: "absolute", left: 18, right: 18, top: 300 }}>
            {BILLS.map((m, i) => {
              const at = 0.25 + i * 0.3;
              if (lt < at) return null;
              return (
                <div key={m} style={{ display: "flex", alignItems: "center", gap: 14, padding: "14px 16px", marginBottom: 10, borderRadius: 22, background: "rgba(255,255,255,0.12)", border: `1.5px solid ${C.line}`, ...pop(lt, at, 0.3, 0.6) }}>
                  <div style={{ width: 52, height: 52, borderRadius: 14, background: C.red, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: DISPLAY, fontSize: 30, color: "#fff" }}>$</div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontFamily: HEAVY, fontWeight: 800, fontSize: 21, color: "#fff" }}>AI Pro Plan · {m}</div>
                    <div style={{ fontFamily: HEAVY, fontWeight: 500, fontSize: 19, color: C.sub }}>Payment debited</div>
                  </div>
                  <div style={{ fontFamily: HEAVY, fontWeight: 900, fontSize: 26, color: C.red }}>-$20</div>
                </div>
              );
            })}
          </div>
        </AbsoluteFill>
      </Phone>
    </div>
    <Abs x={710} y={900} style={pop(lt, 1.6, 0.35, 0.3)}><Stamp color={C.red} rot={-12} size={74}>PAISE?</Stamp></Abs>
  </AbsoluteFill>
);

// 2. "Aaj ke time reel ho ya website, Claude sab banata hai,"  (2.45 - 6.65)
export const WallBuild: React.FC<P> = ({ lt }) => {
  const cam = eio(clamp((lt + 0.2) / 4.4));
  return (
    <AbsoluteFill style={{ perspective: 1500 }}>
      <div style={{ position: "absolute", left: 540, top: 820, transformStyle: "preserve-3d", transform: `translate(-50%, -50%) rotateX(${28 - cam * 8}deg) rotateZ(-12deg) translateZ(${-300 + cam * 260}px)` }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 240px)", gap: 34 }}>
          {Array.from({ length: 16 }, (_, i) => {
            const pp = pop(lt, 0.03 * ((i * 7) % 16), 0.45, 0.5);
            const web = i % 3 === 1;
            return (
              <div key={i} style={{ ...pp, transform: `${pp.transform} translateY(${(i % 4) % 2 ? 90 : 0}px)` }}>
                {web ? (
                  <div style={{ width: 240, height: 492, borderRadius: 30, overflow: "hidden", background: "#f5f3ff", boxShadow: `0 30px 60px rgba(0,0,0,0.6), 0 0 40px ${C.pink}55` }}>
                    <div style={{ height: 34, background: "#e4e0f5", display: "flex", alignItems: "center", gap: 6, padding: "0 12px" }}>{[C.red, C.yellow, C.green].map((c) => <div key={c} style={{ width: 10, height: 10, borderRadius: 5, background: c }} />)}</div>
                    <div style={{ height: 150, margin: 12, borderRadius: 16, background: `linear-gradient(140deg, ${[C.violet, C.orange, C.pink][i % 3]}, ${C.pink})` }} />
                    {[0.9, 0.7, 0.8, 0.5].map((w, j) => <div key={j} style={{ height: 14, width: `${w * 85}%`, margin: "12px 14px", borderRadius: 7, background: "#cfc8ea" }} />)}
                    <div style={{ margin: "22px 14px", height: 44, width: 120, borderRadius: 22, background: C.violet }} />
                  </div>
                ) : <Phone w={240}><ReelScreen clip={i} offset={i * 23} ui={false} /></Phone>}
              </div>
            );
          })}
        </div>
      </div>
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 80% 55% at 50% 45%, transparent 40%, rgba(7,6,26,0.85) 100%)" }} />
      <Abs x={120} y={190} style={pop(lt, 1.5, 0.36, 0.3)}><Chip icon="play" color={C.pink} style={{ fontSize: 44 }}>REEL</Chip></Abs>
      <Abs x={560} y={300} style={pop(lt, 2.15, 0.36, 0.3)}><Chip icon="link" color={C.orange} style={{ fontSize: 44 }}>WEBSITE</Chip></Abs>
      {lt > 2.8 ? (
        <Abs x={0} y={640} w={1080} style={{ textAlign: "center", ...pop(lt, 2.9, 0.42, 2.2) }}>
          <div style={{ transform: shake(lt, 3.0, 12), fontFamily: DISPLAY, fontSize: 170, lineHeight: 1, letterSpacing: 4, color: "#fff", textShadow: `0 0 60px ${C.violet}, 0 12px 0 ${C.pink}` }}>SAB BANATA</div>
        </Abs>
      ) : null}
    </AbsoluteFill>
  );
};

// 3. "bas subscription mehenga hai."  (6.65 - 8.3)
export const Pricey: React.FC<P> = ({ lt }) => {
  const sw = Math.sin(lt * 3) * 4;
  return (
    <AbsoluteFill>
      <div style={{ position: "absolute", left: center(620), top: 300, width: 620, transformOrigin: "50% 0", transform: `rotate(${sw}deg) ${shake(lt, 0.95, 16)}`, ...pop(lt, -0.05, 0.42, 0.4) }}>
        <div style={{ width: 4, height: 120, margin: "0 auto", background: "rgba(255,255,255,0.5)" }} />
        <Glass style={{ padding: "50px 40px", textAlign: "center", background: "linear-gradient(160deg, rgba(40,20,60,0.92), rgba(20,16,31,0.9))", border: `3px solid ${C.red}` }}>
          <div style={{ width: 40, height: 40, borderRadius: 20, margin: "-20px auto 20px", background: C.bg, border: `3px solid ${C.line}` }} />
          <div style={{ fontFamily: HEAVY, fontWeight: 800, fontSize: 40, color: C.sub, letterSpacing: 6 }}>SUBSCRIPTION</div>
          <div style={{ fontFamily: DISPLAY, fontSize: 210, lineHeight: 1.05, color: "#fff" }}>$20<span style={{ fontSize: 80, color: C.sub }}>/mo</span></div>
          <div style={{ fontFamily: HEAVY, fontWeight: 700, fontSize: 34, color: C.red }}>= $240 / saal</div>
        </Glass>
      </div>
      <Abs x={540} y={820} style={{ ...pop(lt, 0.9, 0.3, 2.6), opacity: clamp((lt - 0.9) / 0.06) }}><Stamp color={C.red} rot={-14} size={110} style={{ transform: "translateX(-50%) rotate(-14deg)" }}>MEHENGA</Stamp></Abs>
    </AbsoluteFill>
  );
};

// 4. "Is setup se Claude Desktop free mein chalta hai."  (8.3 - 10.6)
export const Desktop: React.FC<P> = ({ lt }) => {
  const msg = "Mere liye ek reel script likho…";
  return (
    <AbsoluteFill style={{ perspective: 1800 }}>
      <div style={{ position: "absolute", left: center(940), top: 260, width: 940, transform: `rotateX(${8 - 6 * eio(clamp(lt / 2))}deg)`, ...rise(lt, -0.2, 0.45, 100) }}>
        <div style={{ height: 590, borderRadius: "34px 34px 10px 10px", background: "linear-gradient(160deg, #2b2b38, #0c0c12)", padding: 18, boxSizing: "border-box", boxShadow: `0 40px 90px rgba(0,0,0,0.6), 0 0 80px ${C.violet}55` }}>
          <div style={{ width: "100%", height: "100%", borderRadius: 16, overflow: "hidden", background: "#0e0c18", display: "flex" }}>
            <div style={{ width: 210, background: "#15121f", padding: 18, boxSizing: "border-box" }}>
              <div style={{ display: "flex", gap: 7, marginBottom: 24 }}>{[C.red, C.yellow, C.green].map((c) => <div key={c} style={{ width: 13, height: 13, borderRadius: 7, background: c }} />)}</div>
              <AppIcon s={56} />
              {[0.8, 0.6, 0.7, 0.5].map((w, j) => <div key={j} style={{ height: 12, width: `${w * 100}%`, marginTop: 22, borderRadius: 6, background: "rgba(255,255,255,0.14)" }} />)}
            </div>
            <div style={{ flex: 1, padding: "26px 28px", position: "relative" }}>
              <div style={{ fontFamily: HEAVY, fontWeight: 800, fontSize: 30, color: "#fff" }}>AI Desktop</div>
              <div style={{ fontFamily: HEAVY, fontWeight: 500, fontSize: 20, color: C.green }}>● Connected</div>
              <div style={{ marginTop: 34, marginLeft: "auto", width: "fit-content", maxWidth: 520, padding: "16px 22px", borderRadius: "22px 22px 6px 22px", background: C.violet, fontFamily: HEAVY, fontWeight: 600, fontSize: 24, color: "#fff" }}>{typed(msg, lt, 0.3, 26) || "…"}</div>
              {lt > 1.6 ? (
                <div style={{ marginTop: 20, display: "flex", gap: 14, ...rise(lt, 1.6, 0.3, 20) }}>
                  <AppIcon s={46} />
                  <div style={{ flex: 1 }}>{[0.95, 0.85, 0.6].map((w, j) => <div key={j} style={{ height: 14, width: `${w * eOut(k01(lt, 1.65 + j * 0.12, 0.3)) * 100}%`, marginTop: 10, borderRadius: 7, background: "rgba(255,255,255,0.28)" }} />)}</div>
                </div>
              ) : null}
            </div>
          </div>
        </div>
        <div style={{ height: 34, margin: "0 -50px", borderRadius: "0 0 30px 30px", background: "linear-gradient(180deg, #3a3a48, #16161e)" }} />
      </div>
      <Abs x={640} y={170} style={pop(lt, 1.3, 0.32, 0.2)}><Stamp color={C.green} rot={10} size={120}>FREE</Stamp></Abs>
      <Abs x={0} y={1010} w={1080} style={{ display: "flex", justifyContent: "center", ...pop(lt, 0.5) }}><Chip icon="gear" color={C.violet}>Simple setup</Chip></Abs>
      <Disclaimer lt={lt} at={0.6} />
    </AbsoluteFill>
  );
};

// 5. "Har mahine 1 million tokens, na card, na subscription."  (10.6 - 13.85)
const fmt = (n: number) => Math.round(n).toLocaleString("en-US");
export const Tokens: React.FC<P> = ({ lt }) => {
  const n = 1_000_000 * eOut(k01(lt, 0.3, 1.4));
  const done = lt > 1.7;
  return (
    <AbsoluteFill>
      <Abs x={0} y={190} w={1080} style={{ display: "flex", justifyContent: "center", ...pop(lt, 0.0) }}><Chip icon="clock" color={C.violet}>HAR MAHINE</Chip></Abs>
      <Abs x={center(980)} y={330} w={980} style={pop(lt, 0.15, 0.42, 0.4)}>
        <Glass style={{ padding: "40px 30px", textAlign: "center", background: "linear-gradient(160deg, rgba(40,20,60,0.9), rgba(20,16,31,0.88))", border: `3px solid ${done ? C.green : C.line}`, transform: done ? `scale(${1 + 0.05 * Math.sin(clamp((lt - 1.7) / 0.3) * Math.PI)})` : "none" }}>
          <div style={{ fontFamily: DISPLAY, fontSize: 170, lineHeight: 1, letterSpacing: 2, background: `linear-gradient(170deg, ${C.yellow}, ${C.orange})`, WebkitBackgroundClip: "text", color: "transparent" }}>{fmt(n)}</div>
          <div style={{ marginTop: 10, fontFamily: HEAVY, fontWeight: 900, fontSize: 56, color: "#fff", letterSpacing: 10 }}>TOKENS</div>
          <div style={{ margin: "26px auto 0", width: "86%", height: 18, borderRadius: 9, background: "rgba(255,255,255,0.1)" }}><div style={{ width: `${n / 10000}%`, height: "100%", borderRadius: 9, background: `linear-gradient(90deg, ${C.violet}, ${C.pink}, ${C.yellow})` }} /></div>
        </Glass>
      </Abs>
      {[{ t: "NO CARD", icon: "user", at: 1.85, x: 60, c: C.pink }, { t: "NO SUBSCRIPTION", icon: "clock", at: 2.55, x: 330, c: C.orange }].map((b, i) => (
        <Abs key={b.t} x={i ? 300 : 90} y={i ? 960 : 820} style={pop(lt, b.at, 0.34, 0.3)}>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 16, padding: "18px 32px", borderRadius: 999, background: "rgba(20,16,31,0.88)", border: `3px solid ${b.c}`, boxShadow: `0 0 30px ${b.c}66`, fontFamily: HEAVY, fontWeight: 900, fontSize: 44, color: "#fff" }}>
            <span style={{ position: "relative", display: "inline-flex" }}>
              {i ? <Icon name="clock" size={46} color={b.c} /> : <svg width={52} height={40} viewBox="0 0 26 20"><rect x="1" y="2" width="24" height="16" rx="3" fill="none" stroke={b.c} strokeWidth="2" /><path d="M1 7h24" stroke={b.c} strokeWidth="3" /></svg>}
              <svg width={56} height={56} viewBox="0 0 28 28" style={{ position: "absolute", left: -4, top: -6 }}><path d="M3 25L25 3" stroke={C.red} strokeWidth="3.5" strokeLinecap="round" strokeDasharray={32} strokeDashoffset={32 * (1 - eOut(k01(lt, b.at + 0.15, 0.2)))} /></svg>
            </span>
            {b.t}
          </div>
        </Abs>
      ))}
      <Disclaimer lt={lt} at={0.3} />
    </AbsoluteFill>
  );
};

// 6. "Bas key daalo, Claude Desktop kholo aur kaam shuru."  (13.85 - 17.25)
export const ApiKey: React.FC<P> = ({ lt }) => {
  const KEY = "fm-••••••••••••••••", TY = 0.2, SAVE = 1.0, OPEN = 1.7, GO = 2.45;
  const saved = lt >= SAVE, open = eio(k01(lt, OPEN, 0.4));
  return (
    <AbsoluteFill style={{ perspective: 1600 }}>
      {[{ t: "KEY DAALO", at: 0.05, c: C.violet }, { t: "APP KHOLO", at: OPEN, c: C.pink }, { t: "KAAM SHURU", at: GO, c: C.green }].map((s, i) => (
        <Abs key={s.t} x={40} y={150 + i * 0} style={{ ...pop(lt, s.at, 0.3, 0.3), opacity: (i === 0 ? 1 - clamp((lt - OPEN) / 0.15) : i === 1 ? clamp((lt - OPEN) / 0.1) * (1 - clamp((lt - GO) / 0.15)) : clamp((lt - GO) / 0.1)) }}>
          <Chip color={s.c} style={{ fontSize: 40 }}><span style={{ fontFamily: DISPLAY, fontSize: 50, color: s.c }}>{i + 1}</span>{s.t}</Chip>
        </Abs>
      ))}
      <Abs x={center(880)} y={320} w={880} style={{ transform: `translateX(${-1100 * open}px) rotateY(${-20 * open}deg)`, opacity: 1 - open, ...rise(lt, -0.25, 0.4, 80) }}>
        <Glass style={{ padding: "34px 36px", background: "rgba(20,16,31,0.9)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 26 }}><Icon name="gear" size={44} color="#fff" /><span style={{ fontFamily: HEAVY, fontWeight: 800, fontSize: 40, color: "#fff" }}>Settings · API</span></div>
          <div style={{ fontFamily: HEAVY, fontWeight: 600, fontSize: 26, color: C.sub, marginBottom: 12 }}>API Key</div>
          <div style={{ height: 92, borderRadius: 20, border: `3px solid ${saved ? C.green : lt > TY ? C.yellow : C.line}`, display: "flex", alignItems: "center", padding: "0 26px", fontFamily: MONO, fontWeight: 700, fontSize: 40, color: "#fff", background: "rgba(0,0,0,0.3)" }}>
            {typed(KEY, lt, TY, 26)}{!saved && lt > TY ? <span style={{ opacity: Math.floor(lt * 3) % 2 }}>|</span> : null}
            <div style={{ flex: 1 }} />{saved ? <Icon name="check" size={46} color={C.green} sw={3} /> : null}
          </div>
          <div style={{ marginTop: 26, display: "flex", justifyContent: "flex-end" }}>
            <div style={{ padding: "20px 44px", borderRadius: 20, background: saved ? C.green : `linear-gradient(150deg, ${C.violet}, ${C.pink})`, fontFamily: HEAVY, fontWeight: 800, fontSize: 32, color: "#fff", transform: lt > SAVE - 0.05 && lt < SAVE + 0.1 ? "scale(0.92)" : "none" }}>{saved ? "Saved ✓" : "Save"}</div>
          </div>
        </Glass>
      </Abs>
      <Tap lt={lt} at={SAVE - 0.05} x={center(880) + 760} y={320 + 330} />
      {open > 0 ? (
        <Abs x={center(860)} y={300} w={860} style={{ transform: `translateX(${1000 * (1 - open)}px)`, opacity: open }}>
          <Glass style={{ padding: 0, overflow: "hidden", background: "#0e0c18" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 18, padding: "24px 28px", borderBottom: `2px solid ${C.line}` }}>
              <AppIcon s={64} /><div style={{ flex: 1 }}><div style={{ fontFamily: HEAVY, fontWeight: 800, fontSize: 34, color: "#fff" }}>AI Desktop</div><div style={{ fontFamily: HEAVY, fontWeight: 600, fontSize: 22, color: C.green }}>● Ready</div></div>
            </div>
            <div style={{ padding: "40px 30px", minHeight: 360 }}>
              <div style={{ textAlign: "center", fontFamily: HEAVY, fontWeight: 700, fontSize: 40, color: "#fff" }}>Aaj kya banaye?</div>
              <div style={{ display: "flex", justifyContent: "center", gap: 16, marginTop: 34, flexWrap: "wrap" }}>
                {["Reel", "Website", "Code"].map((s, i) => <div key={s} style={{ padding: "14px 26px", borderRadius: 999, border: `2px solid ${[C.pink, C.orange, C.violet][i]}`, fontFamily: HEAVY, fontWeight: 700, fontSize: 28, color: "#fff", ...pop(lt, GO + 0.1 + i * 0.12, 0.3, 0.4) }}>{s}</div>)}
              </div>
            </div>
          </Glass>
        </Abs>
      ) : null}
      {lt > GO ? <Abs x={650} y={880} style={pop(lt, GO, 0.32, 0.3)}><Stamp color={C.green} rot={-10} size={80}>READY</Stamp></Abs> : null}
      <Disclaimer lt={lt} at={0.3} />
    </AbsoluteFill>
  );
};

// 7. "Reel banao, website banao, code likhwao jo chaho."  (17.25 - 20.9)
const CODE = ["const app = express();", "app.get('/', (req, res) =>", "  res.send('Hello!'));", "app.listen(3000);"];
export const Build3: React.FC<P> = ({ lt }) => (
  <AbsoluteFill style={{ perspective: 1600 }}>
    <Abs x={40} y={250} style={{ ...pop(lt, 0.05, 0.42, 0.4), transform: `${pop(lt, 0.05, 0.42, 0.4).transform} rotateY(12deg) rotateZ(-4deg)` }}>
      <Phone w={360} glow={C.pink}><ReelScreen clip={3} offset={20} /></Phone>
      <div style={{ marginTop: 22, display: "flex", justifyContent: "center" }}><Chip icon="play" color={C.pink}>REEL</Chip></div>
    </Abs>
    <Abs x={420} y={200} w={580} style={{ ...pop(lt, 1.15, 0.42, 0.4), transform: `${pop(lt, 1.15, 0.42, 0.4).transform} rotateZ(3deg)` }}>
      <div style={{ borderRadius: 26, overflow: "hidden", background: "#f5f3ff", boxShadow: `0 30px 60px rgba(0,0,0,0.6), 0 0 50px ${C.orange}55` }}>
        <div style={{ height: 44, background: "#e4e0f5", display: "flex", alignItems: "center", gap: 8, padding: "0 16px" }}>{[C.red, C.yellow, C.green].map((c) => <div key={c} style={{ width: 13, height: 13, borderRadius: 7, background: c }} />)}<div style={{ flex: 1, height: 24, marginLeft: 12, borderRadius: 12, background: "#fff" }} /></div>
        <div style={{ height: 170, margin: 16, borderRadius: 18, background: `linear-gradient(140deg, ${C.orange}, ${C.pink})`, display: "flex", alignItems: "center", padding: 24, boxSizing: "border-box", fontFamily: DISPLAY, fontSize: 56, color: "#fff" }}>MY STORE</div>
        <div style={{ display: "flex", gap: 12, margin: "0 16px 18px" }}>{[0, 1, 2].map((j) => <div key={j} style={{ flex: 1, height: 100, borderRadius: 14, background: "#ddd6fe" }} />)}</div>
      </div>
      <div style={{ marginTop: 18, display: "flex", justifyContent: "center" }}><Chip icon="link" color={C.orange}>WEBSITE</Chip></div>
    </Abs>
    <Abs x={410} y={730} w={600} style={{ ...pop(lt, 2.25, 0.42, 0.4), transform: `${pop(lt, 2.25, 0.42, 0.4).transform} rotateZ(-2deg)` }}>
      <div style={{ borderRadius: 24, background: "#0b0a14", border: `2px solid ${C.violet}`, boxShadow: `0 30px 60px rgba(0,0,0,0.6), 0 0 50px ${C.violet}66`, padding: "22px 26px" }}>
        {CODE.map((l, j) => <div key={j} style={{ fontFamily: MONO, fontWeight: 600, fontSize: 25, lineHeight: 1.6, color: [C.violet, C.yellow, C.green, C.pink][j], whiteSpace: "pre" }}>{typed(l, lt, 2.4 + j * 0.25, 40)}</div>)}
      </div>
      <div style={{ marginTop: 16, display: "flex", justifyContent: "center" }}><Chip icon="pen" color={C.violet}>CODE</Chip></div>
    </Abs>
  </AbsoluteFill>
);

// 8. "Link aur setup guide chahiye? Comment karo CLAUDE. Link bio mein milega."  (20.9 - 24.92)
export const CtaWord: React.FC<P> = ({ lt, handle }) => {
  const WORD = "CLAUDE", BIG = 1.5, TY = 1.75, POST = 2.5, BIO = 2.8;
  const posted = lt >= POST;
  return (
    <AbsoluteFill>
      <Abs x={0} y={180} w={1080} style={{ display: "flex", justifyContent: "center", gap: 20, ...pop(lt, 0.15) }}>
        <Chip icon="link" color={C.violet}>LINK</Chip><Chip icon="folder" color={C.orange}>SETUP GUIDE</Chip>
      </Abs>
      {lt > BIG - 0.3 ? <Abs x={0} y={330} w={1080} style={{ textAlign: "center", ...rise(lt, BIG - 0.3, 0.3, 30) }}><span style={{ fontFamily: HEAVY, fontWeight: 800, fontSize: 52, color: "#fff", letterSpacing: 8 }}>COMMENT KARO</span></Abs> : null}
      {lt > BIG ? (
        <Abs x={0} y={390} w={1080} style={{ textAlign: "center", ...pop(lt, BIG, 0.4, 2.4), opacity: clamp((lt - BIG) / 0.08) }}>
          <div style={{ transform: shake(lt, BIG + 0.15, 14), fontFamily: DISPLAY, fontSize: 250, lineHeight: 1.05, letterSpacing: 8, background: `linear-gradient(175deg, ${C.yellow}, ${C.orange} 70%, ${C.pink})`, WebkitBackgroundClip: "text", color: "transparent", filter: `drop-shadow(0 0 40px ${C.orange}aa)` }}>{WORD}</div>
        </Abs>
      ) : null}
      <Abs x={center(920)} y={720} w={920} style={rise(lt, 1.6, 0.4, 60)}>
        <Glass style={{ padding: "24px 26px", background: "rgba(20,16,31,0.88)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <div style={{ width: 66, height: 66, borderRadius: 33, background: `conic-gradient(${C.yellow}, ${C.pink}, ${C.violet}, ${C.yellow})`, padding: 4, boxSizing: "border-box" }}><div style={{ width: "100%", height: "100%", borderRadius: "50%", background: "#221d33" }} /></div>
            <div style={{ flex: 1, height: 74, borderRadius: 37, border: `2.5px solid ${lt > TY && !posted ? C.yellow : C.line}`, display: "flex", alignItems: "center", padding: "0 28px", fontFamily: HEAVY, fontWeight: 700, fontSize: 32, color: "#fff" }}>
              {posted ? <span style={{ color: "#fff" }}>{WORD}</span> : lt > TY ? <>{typed(WORD, lt, TY, 10)}<span style={{ opacity: Math.floor(lt * 3) % 2 }}>|</span></> : <span style={{ color: C.sub, fontWeight: 600 }}>Add a comment…</span>}
            </div>
            <div style={{ padding: "16px 26px", borderRadius: 18, background: posted ? C.green : C.pink, color: "#fff", fontFamily: HEAVY, fontWeight: 800, fontSize: 26 }}>{posted ? "Sent ✓" : "Post"}</div>
          </div>
        </Glass>
      </Abs>
      <Tap lt={lt} at={POST - 0.05} x={center(920) + 830} y={791} />
      {lt > BIO ? (
        <Abs x={center(760)} y={930} w={760} style={pop(lt, BIO, 0.36, 0.4)}>
          <Glass style={{ display: "flex", alignItems: "center", gap: 22, padding: "22px 30px", borderRadius: 999, background: "rgba(20,16,31,0.88)", border: `2.5px solid ${C.green}` }}>
            <div style={{ width: 70, height: 70, borderRadius: 35, background: C.green, display: "flex", alignItems: "center", justifyContent: "center" }}><Icon name="link" size={40} /></div>
            <span style={{ flex: 1, fontFamily: HEAVY, fontWeight: 800, fontSize: 40, color: "#fff" }}>Link bio mein</span>
            <span style={{ fontFamily: HEAVY, fontWeight: 600, fontSize: 24, color: C.sub }}>{handle}</span>
          </Glass>
        </Abs>
      ) : null}
    </AbsoluteFill>
  );
};

// 9. "Aur yaad rahe, ye bilkul free hai. Aise tools roz chahiye, to follow kar lo."  (24.92 - end)
export const FreeEnd: React.FC<P> = ({ lt, handle }) => {
  const FREE = 1.75, CARD = 2.5, FOL = 4.55;
  const following = lt >= FOL;
  const up = eio(k01(lt, CARD - 0.1, 0.45));
  return (
    <AbsoluteFill>
      <Abs x={0} y={420 - 230 * up} w={1080} style={{ display: "flex", justifyContent: "center", transform: `scale(${1 - 0.35 * up})` }}>
        <div style={{ ...pop(lt, FREE, 0.36, 2.4), opacity: clamp((lt - FREE) / 0.06) }}>
          <div style={{ transform: shake(lt, FREE + 0.12, 16) }}><Stamp color={C.green} rot={-8} size={190}>100% FREE</Stamp></div>
        </div>
      </Abs>
      <Abs x={0} y={420} w={1080} style={{ textAlign: "center", opacity: clamp(lt / 0.3) * (1 - clamp((lt - FREE + 0.1) / 0.15)) }}>
        <span style={{ fontFamily: HEAVY, fontWeight: 800, fontSize: 64, color: "#fff", letterSpacing: 6 }}>YAAD RAHE…</span>
      </Abs>
      {lt > CARD ? (
        <Abs x={center(920)} y={640} w={920} style={rise(lt, CARD, 0.4, 60)}>
          <Glass style={{ padding: "26px 30px", display: "flex", alignItems: "center", gap: 24, background: "rgba(20,16,31,0.88)" }}>
            <div style={{ width: 110, height: 110, borderRadius: 55, background: `conic-gradient(${C.yellow}, ${C.pink}, ${C.violet}, ${C.yellow})`, padding: 5, boxSizing: "border-box" }}>
              <div style={{ width: "100%", height: "100%", borderRadius: "50%", background: "#221d33", display: "flex", alignItems: "center", justifyContent: "center" }}><Icon name="user" size={56} color="#fff" /></div>
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ fontFamily: HEAVY, fontWeight: 800, fontSize: 36, color: "#fff" }}>{handle}</div>
              <div style={{ fontFamily: HEAVY, fontWeight: 500, fontSize: 25, color: C.sub }}>Roz naye AI tools</div>
            </div>
            <div style={{ padding: "20px 34px", borderRadius: 20, background: following ? "rgba(255,255,255,0.12)" : `linear-gradient(150deg, ${C.violet}, ${C.pink})`, border: following ? `2px solid ${C.green}` : "none", color: following ? C.green : "#fff", fontFamily: HEAVY, fontWeight: 800, fontSize: 30, transform: lt > FOL - 0.05 && lt < FOL + 0.1 ? "scale(0.92)" : "none" }}>{following ? "Following ✓" : "Follow"}</div>
          </Glass>
        </Abs>
      ) : null}
      <Tap lt={lt} at={FOL - 0.05} x={center(920) + 800} y={721} />
      {lt > 3.0 ? (
        <Abs x={0} y={920} w={1080} style={{ display: "flex", justifyContent: "center", gap: 18, ...pop(lt, 3.0) }}>
          {["spark", "pen", "play"].map((n, i) => <div key={n} style={{ width: 110, height: 110, borderRadius: 30, background: [C.violet, C.orange, C.pink][i], display: "flex", alignItems: "center", justifyContent: "center", ...pop(lt, 3.0 + i * 0.12, 0.3, 0.3) }}><Icon name={n} size={60} /></div>)}
          <div style={{ alignSelf: "center", fontFamily: HEAVY, fontWeight: 900, fontSize: 44, color: "#fff", ...pop(lt, 3.4, 0.3, 0.3) }}>ROZ</div>
        </Abs>
      ) : null}
      {Array.from({ length: 22 }, (_, i) => {
        const k = k01(lt, FOL + 0.15 + (i % 5) * 0.04, 1.1);
        if (k <= 0 || k >= 1) return null;
        const a = (i / 22) * Math.PI * 2, r = 120 + 420 * eOut(k);
        return <div key={i} style={{ position: "absolute", left: 540 + Math.cos(a) * r, top: 700 + Math.sin(a) * r * 0.7 + k * k * 200, width: 16, height: 16, borderRadius: i % 2 ? 8 : 3, background: [C.yellow, C.pink, C.violet, C.green][i % 4], opacity: 1 - k, transform: `rotate(${k * 400 + i * 30}deg)` }} />;
      })}
      <Disclaimer lt={lt} at={0.3} />
    </AbsoluteFill>
  );
};

export const FM_SCENES = {
  bill: Bill, wallbuild: WallBuild, pricey: Pricey, desktop: Desktop, tokens: Tokens, apikey: ApiKey, build3: Build3, ctaword: CtaWord, freeend: FreeEnd,
};
// silence unused helper warnings
void back;
