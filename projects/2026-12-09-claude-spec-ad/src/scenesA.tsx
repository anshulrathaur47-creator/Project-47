import React from "react";
import { C, Icon, IconKind, Shimmer, Spark, Words, abs, blink, clamp, eExpIn, eIO, eIn, eOut, eOut5, full, hash, lerp, pop, ramp, typed } from "./kit";

const inter = (size: number, weight = 400, color: string = C.text): React.CSSProperties => ({ fontFamily: "Inter", fontSize: size, fontWeight: weight, color });

/* ============================ 0-8 s  HOOK + REPLY ============================ */
export const ChatIntro: React.FC<{ t: number }> = ({ t }) => {
  const PROMPT = "Claude, will you hire me as your video editor?";
  const txt = typed(PROMPT, t, 0.35, 19);
  const typing = t > 0.35 && txt.length < PROMPT.length;
  const sent = t >= 3.4;
  const ps = eOut5(ramp(t, 3.4, 3.95));
  // camera
  const camS = t < 3.4 ? lerp(1.0, 1.07, eIO(ramp(t, 0, 3.4))) : lerp(1.07, 1.0, eOut(ramp(t, 3.4, 4.3))) * lerp(1, 1.05, eIO(ramp(t, 4.3, 6.9)));
  const camY = t < 3.4 ? lerp(0, -40, eIO(ramp(t, 0, 3.4))) : lerp(-40, 0, eOut(ramp(t, 3.4, 4.3)));
  // zoom-through into the spark
  const fly = eIO(ramp(t, 6.9, 7.45));
  const through = eExpIn(ramp(t, 7.45, 8.0));
  const dim = Math.max(fly * 0.75, 0);
  // input box
  const boxTop = lerp(880, 1560, ps), boxH = lerp(300, 170, ps);
  // cursor
  const cur = eIO(ramp(t, 2.75, 3.3));
  const click = t >= 3.4 && t < 3.6 ? 0.85 : 1;
  const sendX = 70 + 940 - 30 - 76, sendY = 880 + 300 - 28 - 76;
  const sparkX = lerp(80, 540 - 130, fly), sparkY = lerp(620, 900 - 130, fly);
  const sparkSize = lerp(110, 260, fly) * (1 + through * 60);
  const thinking = t >= 4.0 && t < 5.4;
  const sparkRot = t < 5.4 ? t * 110 : 5.4 * 110 + eOut(ramp(t, 5.4, 6.0)) * 40 + fly * 160 + through * 260;

  return (
    <div style={{ ...full, background: "radial-gradient(ellipse 120% 70% at 50% 38%, #2C2A25 0%, #1A1915 58%, #111110 100%)" }}>
      <div style={{ ...full, transform: `translateY(${camY}px) scale(${camS})`, transformOrigin: "540px 1000px" }}>
        <div style={{ ...full, opacity: 1 - dim, filter: dim > 0.05 ? `blur(${dim * 8}px)` : undefined }}>
          {/* greeting */}
          <div style={abs({ left: 0, width: 1080, top: 560 - ps * 90, opacity: 1 - ps, display: "flex", flexDirection: "column", alignItems: "center", gap: 34 })}>
            <Spark size={120} t={t} rot={t * 8} draw={eOut(ramp(t, 0, 0.6))} />
            <div style={{ fontFamily: "SSerif", fontSize: 70, color: C.text, fontWeight: 400, letterSpacing: -1, opacity: eOut(ramp(t, 0.1, 0.6)) }}>What shall we make today?</div>
          </div>
          {/* sent bubble */}
          {sent && (
            <div style={abs({ right: 70, top: lerp(700, 270, ps), maxWidth: 760, opacity: ps, transform: `scale(${lerp(0.92, 1, ps)})`, transformOrigin: "right center", background: "#34332F", borderRadius: 40, padding: "30px 40px", ...inter(44, 400) , lineHeight: 1.32 })}>{PROMPT}</div>
          )}
          {/* thinking + reply */}
          {t >= 4.0 && (
            <div style={abs({ left: 210, top: 652, opacity: thinking ? eOut(ramp(t, 4.0, 4.3)) : 1 - eOut(ramp(t, 5.4, 5.6)) })}>
              <Shimmer text="Thinking…" t={t} style={{ ...inter(42, 500), fontStyle: "normal" }} />
            </div>
          )}
          {t >= 5.4 && (
            <div style={abs({ left: 80, top: 790, width: 930 })}>
              <Words words={["Interesting."]} t={t} at={5.45} step={0.1} style={{ fontFamily: "SSerif", fontSize: 68, color: C.text, lineHeight: 1.2 }} />
              <div style={{ height: 22 }} />
              <Words words={["Show", "me", "what", "you've", "got."]} t={t} at={5.95} step={0.11} rise={40}
                style={{ fontFamily: "ISerif", fontStyle: "italic", fontSize: 128, color: C.clayL, lineHeight: 1.02, letterSpacing: -1 }} />
            </div>
          )}
          {/* input */}
          <div style={abs({ left: 70, top: boxTop, width: 940, height: boxH, background: "#262522", border: "2px solid #3C3A35", borderRadius: 44, boxShadow: "0 30px 80px rgba(0,0,0,.45), 0 0 0 1px rgba(255,255,255,.02)" })}>
            <div style={abs({ left: 44, top: 38, right: 44, ...inter(46, 400), lineHeight: 1.3, color: sent ? C.grey : C.text })}>
              {sent ? <span style={{ opacity: ps }}>Reply to Claude…</span> : txt.length === 0 ? <span style={{ color: "#77756D" }}>How can I help you today?</span> : txt}
              {!sent && txt.length > 0 && <span style={{ display: "inline-block", width: 4, height: 52, marginLeft: 4, background: C.clay, verticalAlign: -8, opacity: typing ? 1 : blink(t) }} />}
            </div>
            <div style={abs({ left: 28, bottom: 28, width: 76, height: 76, borderRadius: 38, border: "2px solid #45433E", display: "flex", alignItems: "center", justifyContent: "center", opacity: 1 - ps })}>
              <Icon kind="plus" size={34} color={C.light} sw={8} />
            </div>
            <div style={abs({ right: 30, bottom: 28, width: 76, height: 76, borderRadius: 22, background: C.clay, opacity: sent ? 0.35 : lerp(0.35, 1, clamp(txt.length / 6)), display: "flex", alignItems: "center", justifyContent: "center", transform: `scale(${t >= 3.4 && t < 3.55 ? 0.86 : 1})` })}>
              <Icon kind="up" size={40} color="#fff" sw={10} />
            </div>
            {t >= 3.4 && t < 3.9 && (() => {
              const rp = ramp(t, 3.4, 3.9), rs = 76 + 150 * eOut(rp);
              return <div style={abs({ left: 872 - rs / 2, top: boxH - 66 - rs / 2, width: rs, height: rs, borderRadius: "50%", border: `3px solid ${C.clay}`, opacity: 1 - rp })} />;
            })()}
          </div>
          {/* mouse cursor */}
          {t > 2.7 && t < 3.9 && (
            <svg width={60} height={60} viewBox="0 0 24 24" style={abs({ left: lerp(760, sendX + 40, cur), top: lerp(1420, sendY + 44, cur), opacity: 1 - ramp(t, 3.6, 3.9), transform: `scale(${click})`, transformOrigin: "0 0", filter: "drop-shadow(0 4px 8px rgba(0,0,0,.6))" })}>
              <path d="M3 2 L3 19 L8 14.5 L11.5 22 L14.5 20.6 L11 13.4 L17.5 13.4 Z" fill="#fff" stroke="#111" strokeWidth={1.2} strokeLinejoin="round" />
            </svg>
          )}
        </div>
        {/* thinking spark (flies to centre, then we fly through it) */}
        {t >= 3.9 && (
          <div style={abs({ left: sparkX + 55 * (1 - fly) + 130 * fly, top: sparkY + 55 * (1 - fly) + 130 * fly, width: 0, height: 0 })}>
            <div style={abs({ left: -sparkSize / 2, top: -sparkSize / 2, opacity: eOut(ramp(t, 3.9, 4.2)) })}>
              <Spark size={sparkSize} t={t} rot={sparkRot} breathe={thinking ? 0.13 : 0.04} glow={fly > 0 ? 30 * fly : 0} />
            </div>
          </div>
        )}
      </div>
      {/* iris of clay closing the gap */}
      {t > 7.75 && <div style={abs({ left: 540 - 1300 * ramp(t, 7.75, 8.0), top: 900 - 1300 * ramp(t, 7.75, 8.0), width: 2600 * ramp(t, 7.75, 8.0), height: 2600 * ramp(t, 7.75, 8.0), borderRadius: "50%", background: C.clay })} />}
    </div>
  );
};

/* ============================ 8-12 s  BRAND BURST ============================ */
const WORDS = ["Think.", "Write.", "Code.", "Create."];
export const Burst: React.FC<{ t: number }> = ({ t }) => {
  const cx = 540, cy = 740;
  const land = eOut5(ramp(t, 0, 0.75));
  const beat = t > 1 ? Math.exp(-((t - 1) % 0.5) / 0.09) : 0;
  const size = lerp(1700, 380, land) * (1 + 0.05 * beat);
  const rings = [
    { r: 245, n: 8, sp: 26, s: 16 },
    { r: 345, n: 12, sp: -17, s: 20 },
    { r: 445, n: 16, sp: 11, s: 14 },
  ];
  const cols = [C.clay, C.ink, C.sage, C.sky];
  const idx = clamp(Math.floor((t - 1) / 0.5), -1, 3);
  return (
    <div style={{ ...full, background: C.cream }}>
      <div style={{ ...full, backgroundImage: "radial-gradient(#D3CEC0 2.2px, transparent 2.8px)", backgroundSize: "46px 46px", backgroundPosition: "0 0", opacity: 0.7, transform: `scale(${1 + 0.04 * (1 - land)})` }} />
      {[0, 0.14].map((d, i) => {
        const p = eOut(ramp(t, d, d + 1.2));
        return p > 0 && p < 1 ? <div key={i} style={abs({ left: cx - 1300 * p, top: cy - 1300 * p, width: 2600 * p, height: 2600 * p, borderRadius: "50%", border: `${10 - i * 4}px solid ${C.clay}`, opacity: 1 - p })} /> : null;
      })}
      {rings.map((rg, k) => {
        const p = eOut(ramp(t, 0.15 + k * 0.1, 0.85 + k * 0.1));
        const r = rg.r * p;
        return (
          <React.Fragment key={k}>
            <div style={abs({ left: cx - r, top: cy - r, width: 2 * r, height: 2 * r, borderRadius: "50%", border: "2px dashed #CBC5B5", opacity: p * 0.9 })} />
            {Array.from({ length: rg.n }).map((_, i) => {
              const a = ((i / rg.n) * 360 + t * rg.sp + k * 17) * (Math.PI / 180);
              const s = rg.s * (0.7 + 0.6 * hash(i + k * 31)) * (1 + 0.3 * beat);
              return <div key={i} style={abs({ left: cx + Math.cos(a) * r - s / 2, top: cy + Math.sin(a) * r - s / 2, width: s, height: s, borderRadius: "50%", background: cols[(i + k) % 4], opacity: p })} />;
            })}
          </React.Fragment>
        );
      })}
      <div style={abs({ left: cx - size / 2, top: cy - size / 2 })}>
        <Spark size={size} t={t} rot={lerp(-140, 0, land) + t * 14} breathe={0.03} />
      </div>
      <div style={abs({ left: 0, width: 1080, top: 1236, textAlign: "center", fontFamily: "Mono", fontSize: 26, letterSpacing: 8, color: C.grey, opacity: eOut(ramp(t, 0.6, 1.0)) })}>A SPEC AD FOR CLAUDE</div>
      <div style={abs({ left: 0, width: 1080, top: 1290, height: 260, overflow: "hidden" })}>
        {WORDS.map((w, i) => {
          if (i < idx - 1 || i > idx) return null;
          const a = 1 + i * 0.5;
          const inP = eOut5(ramp(t, a, a + 0.2));
          const outP = i < 3 ? eIn(ramp(t, a + 0.5, a + 0.62)) : 0;
          return (
            <div key={i} style={abs({ left: 0, width: 1080, top: 0, textAlign: "center", fontFamily: "ISerif", fontStyle: i % 2 ? "italic" : "normal", fontSize: 230, lineHeight: "250px", color: i % 2 ? C.clay : C.ink, letterSpacing: -4, transform: `translateY(${(1 - inP) * 250 - outP * 250}px)` })}>{w}</div>
          );
        })}
      </div>
    </div>
  );
};

/* ============================ 12-16 s  CAPABILITY CLOUD ============================ */
const CHIPS: [string, number, number, number, string][] = [
  ["Summarize this PDF", -250, -640, 160, C.sky],
  ["Debug my code", 250, -520, -160, C.sage],
  ["Plan a 3-day Goa trip", -200, -400, -380, C.clay],
  ["Explain like I'm 5", 270, -300, 280, C.rose],
  ["Analyze this chart", -280, 300, 200, C.sky],
  ["Reel ke liye hook likho", 120, 380, 100, C.clay],
  ["Translate to Hindi", -250, 560, -220, C.sage],
  ["Write a cold email", 260, 600, -420, C.gold],
  ["Make a quiz", -330, -150, -560, C.gold],
  ["Fix my resume", 330, -90, -600, C.sky],
  ["Brainstorm names", -160, 800, 330, C.rose],
  ["Draft a script", 140, -800, -300, C.sage],
];
const HERO = 5;
export const Cloud: React.FC<{ t: number }> = ({ t }) => {
  const F = 1000;
  const rush = eExpIn(ramp(t, 3.35, 4.0));
  const h = CHIPS[HERO];
  const camZ = lerp(0, 360, eIO(ramp(t, 0, 3.4))) + rush * (h[3] + F - 360 - 30);
  const pan = eIO(ramp(t, 3.0, 3.9));
  const panX = h[1] * pan, panY = h[2] * pan;
  const lit = pop(t, 2.0, 0.45, 2.6);
  const HOOK = "Reel ke liye hook likho";
  const barTxt = typed(HOOK, t, 2.15, 28);
  return (
    <div style={{ ...full, background: "radial-gradient(circle 640px at 540px 740px, rgba(217,119,87,.30) 0%, rgba(217,119,87,0) 100%), #141312" }}>
      {/* starfield of tiny dots for depth */}
      {Array.from({ length: 60 }).map((_, i) => {
        const z = -800 + hash(i) * 1400;
        const s = F / Math.max(40, F + z - camZ);
        const x = 540 + ((hash(i + 9) - 0.5) * 2200 - panX) * s, y = 740 + ((hash(i + 19) - 0.5) * 3600 - panY) * s;
        const d = 3 * s;
        return <div key={i} style={abs({ left: x, top: y, width: d, height: d, borderRadius: "50%", background: "#8C7B70", opacity: clamp(0.5 * s) })} />;
      })}
      <div style={abs({ left: 540 - 110 - panX * 1.2, top: 740 - 110 - panY * 1.2, opacity: 1 - rush })}>
        <Spark size={220} t={t} rot={t * 22} breathe={0.07} glow={26} />
      </div>
      {CHIPS.map(([label, x, y, z, col], i) => {
        const dz = F + z - camZ;
        if (dz < 30) return null;
        const s = F / dz;
        const dx = 16 * Math.sin(t * 0.9 + i * 1.3), dy = 12 * Math.cos(t * 0.8 + i * 2.1);
        const sx = 540 + (x + dx - panX) * s, sy = 740 + (y + dy - panY) * s;
        const pIn = pop(t, 0.05 + i * 0.07, 0.5, 1.8);
        const hero = i === HERO;
        const blur = hero ? 0 : clamp(Math.abs(s - 1.3) * 2.4, 0, 7);
        const sc = s * pIn * (hero ? 1 + 0.12 * lit : 1);
        return (
          <div key={i} style={abs({ left: sx, top: sy, transform: `translate(-50%,-50%) scale(${sc})`, opacity: hero ? 1 : clamp(1.4 - rush * 2) * clamp(s * 1.1), filter: blur > 0.3 ? `blur(${blur}px)` : undefined, whiteSpace: "nowrap", zIndex: Math.round(s * 100) })}>
            <div style={{ display: "flex", alignItems: "center", gap: 16, padding: "22px 34px", borderRadius: 999, background: hero && lit > 0 ? `rgba(217,119,87,${lerp(0.08, 1, clamp(lit))})` : "rgba(255,255,255,.07)", border: `2px solid ${hero && lit > 0 ? C.clayL : "rgba(255,255,255,.15)"}`, boxShadow: hero && lit > 0 ? `0 0 ${70 * clamp(lit)}px rgba(217,119,87,.75)` : "0 10px 30px rgba(0,0,0,.35)", ...inter(34, 500, hero && lit > 0.5 ? "#fff" : C.text) }}>
              <span style={{ width: 14, height: 14, borderRadius: 7, background: hero && lit > 0.5 ? "#fff" : col }} />
              {label}
            </div>
          </div>
        );
      })}
      {/* bottom input bar */}
      <div style={abs({ left: 70, top: 1560, width: 940, height: 112, borderRadius: 56, background: "#252421", border: "2px solid #3A3934", opacity: eOut(ramp(t, 0.3, 0.7)) * (1 - eOut(ramp(t, 3.1, 3.4))), display: "flex", alignItems: "center", padding: "0 20px 0 44px", ...inter(38, 400, C.text) })}>
        <span style={{ flex: 1 }}>{barTxt ? <>{barTxt}<span style={{ display: "inline-block", width: 3, height: 44, background: C.clay, marginLeft: 3, verticalAlign: -8 }} /></> : <span style={{ color: "#77756D" }}>How can I help you today?</span>}</span>
        <div style={{ width: 76, height: 76, borderRadius: 22, background: C.clay, opacity: barTxt ? 1 : 0.35, display: "flex", alignItems: "center", justifyContent: "center" }}><Icon kind="up" size={38} color="#fff" sw={10} /></div>
      </div>
    </div>
  );
};

/* ============================ 16-20 s  PHONE DEMO ============================ */
const HOOKS = [
  "Ye ek trick aapka editing time aadha kar degi",
  "Maine Claude ko apna video editor bana diya",
  "Ruko! Scroll mat karo, bas 3 second do",
  "AI editing samjho sirf 30 second mein",
  "Ye reel AI ke saath bani hai. Yakeen nahi?",
];
export const PhoneScene: React.FC<{ t: number }> = ({ t }) => {
  const enter = eOut5(ramp(t, 0, 0.45));
  const ry = lerp(-16, 9, eIO(ramp(t, 0, 4)));
  const sc = lerp(1.2, 1.3, eIO(ramp(t, 1.6, 4)));
  const ty = lerp(1500, 0, enter) + 10 * Math.sin(t * 2) + lerp(0, -40, eIO(ramp(t, 1.6, 4)));
  const PROMPT = "Meri reel ke liye 5 viral hooks likho";
  const sent = t >= 1.0;
  const inTxt = typed(PROMPT, t, 0.15, 46);
  return (
    <div style={{ ...full, background: "radial-gradient(ellipse 90% 70% at 50% 42%, #E8957A 0%, #D97757 48%, #A94F33 100%)" }}>
      <div style={abs({ left: 540 - 800, top: 960 - 800, opacity: 0.1 })}><Spark size={1600} color="#FFF4EC" rot={t * 7} /></div>
      <div style={{ ...full, perspective: 2600 }}>
        <div style={abs({ left: 210, top: 300, width: 660, height: 1320, transform: `translateY(${ty}px) rotateY(${ry}deg) rotateX(5deg) rotateZ(${lerp(-10, 0, enter)}deg) scale(${sc})`, borderRadius: 96, background: "#0B0B0A", padding: 18, boxShadow: "0 80px 140px rgba(70,20,8,.55), inset 0 0 0 3px #2b2b28" })}>
          <div style={{ position: "relative", width: 624, height: 1284, borderRadius: 80, overflow: "hidden", background: "#1F1E1C" }}>
            <div style={abs({ left: 237, top: 20, width: 150, height: 42, borderRadius: 21, background: "#000" })} />
            <div style={abs({ left: 56, top: 26, ...inter(26, 600, "#fff") })}>9:41</div>
            <div style={abs({ right: 52, top: 30, width: 44, height: 22, borderRadius: 6, border: "2px solid #ccc", padding: 2 })}><div style={{ width: "78%", height: "100%", borderRadius: 3, background: "#fff" }} /></div>
            <div style={abs({ left: 0, width: 624, top: 96, display: "flex", justifyContent: "center", alignItems: "center", gap: 12, ...inter(28, 600, C.text) })}>
              <Spark size={34} t={t} rot={t * 30} /> Viral hooks
            </div>
            <div style={abs({ left: 0, top: 154, width: 624, height: 2, background: "#2E2D29" })} />
            {sent && (
              <div style={abs({ right: 26, top: 188, maxWidth: 460, background: "#3A3935", borderRadius: 30, padding: "20px 26px", ...inter(28, 400), lineHeight: 1.35, opacity: eOut(ramp(t, 1.0, 1.2)), transform: `translateY(${(1 - eOut(ramp(t, 1.0, 1.25))) * 400}px)` })}>{PROMPT}</div>
            )}
            {t >= 1.2 && (
              <div style={abs({ left: 28, top: 330 })}>
                <Spark size={44} t={t} rot={t < 1.5 ? t * 160 : 1.5 * 160} breathe={t < 1.5 ? 0.15 : 0} />
              </div>
            )}
            {t >= 1.35 && (
              <div style={abs({ left: 30, top: 394, width: 560 })}>
                <div style={{ fontFamily: "SSerif", fontSize: 32, color: C.text, marginBottom: 20 }}>{typed("Ye rahe 5 scroll-stopping hooks:", t, 1.35, 70)}</div>
                {HOOKS.map((hk, i) => {
                  const at = 1.5 + i * 0.5;
                  if (t < at) return null;
                  const p = eOut(ramp(t, at, at + 0.2));
                  return (
                    <div key={i} style={{ display: "flex", gap: 18, marginBottom: 20, opacity: p, transform: `translateX(${(1 - p) * 30}px)` }}>
                      <div style={{ flex: "0 0 44px", height: 44, borderRadius: 22, background: C.clay, display: "flex", alignItems: "center", justifyContent: "center", ...inter(22, 600, "#fff"), transform: `scale(${pop(t, at, 0.35)})` }}>{i + 1}</div>
                      <div style={{ fontFamily: "SSerif", fontSize: 31, lineHeight: 1.3, color: C.text }}>{typed(hk, t, at, 110)}</div>
                    </div>
                  );
                })}
              </div>
            )}
            <div style={abs({ left: 22, right: 22, bottom: 28, height: 100, borderRadius: 50, background: "#2B2A27", border: "2px solid #3B3A35", display: "flex", alignItems: "center", padding: "0 14px 0 30px", ...inter(27, 400, sent ? "#77756D" : C.text) })}>
              <span style={{ flex: 1, whiteSpace: "nowrap", overflow: "hidden" }}>{sent ? "Reply to Claude…" : inTxt || <span style={{ color: "#77756D" }}>Message Claude…</span>}</span>
              <div style={{ width: 66, height: 66, borderRadius: 20, background: C.clay, opacity: !sent && inTxt ? 1 : 0.35, display: "flex", alignItems: "center", justifyContent: "center", transform: `scale(${t >= 0.97 && t < 1.08 ? 0.85 : 1})` }}><Icon kind="up" size={32} color="#fff" sw={10} /></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================ 20-22 s  BEAT CARDS ============================ */
const CARDS: { bg: string; fg: string; tile: string; word: string; icon: IconKind; dir: [number, number] | null }[] = [
  { bg: C.clay, fg: "#fff", tile: "#FFF8F3", word: "Write.", icon: "doc", dir: [1, 0] },
  { bg: C.sage, fg: "#fff", tile: "#F6F8F1", word: "Code.", icon: "code", dir: [0, 1] },
  { bg: C.sky, fg: "#fff", tile: "#F3F8FD", word: "Analyze.", icon: "chart", dir: [-1, 0] },
  { bg: C.ink, fg: C.cream, tile: C.cream, word: "See.", icon: "eye", dir: null },
];
const OneCard: React.FC<{ i: number; u: number }> = ({ i, u }) => {
  const c = CARDS[i];
  const tp = pop(u, 0.02, 0.36, 2.4);
  return (
    <div style={{ ...full, background: c.bg }}>
      <div style={{ ...full, backgroundImage: "radial-gradient(rgba(255,255,255,.13) 2px, transparent 2.6px)", backgroundSize: "46px 46px" }} />
      <div style={abs({ left: 80, top: 190, fontFamily: "Mono", fontSize: 30, letterSpacing: 4, color: c.fg, opacity: 0.7 })}>0{i + 1} / 04</div>
      <div style={abs({ left: 340, top: 520, width: 400, height: 400, borderRadius: 104, background: c.tile, transform: `scale(${tp}) rotate(${(1 - tp) * -12}deg)`, boxShadow: "0 40px 90px rgba(0,0,0,.25)", display: "flex", alignItems: "center", justifyContent: "center" })}>
        <Icon kind={c.icon} size={250} color={c.bg} p={ramp(u, 0.0, 0.26)} sw={7.5} />
      </div>
      <div style={abs({ left: 0, width: 1080, top: 1010, textAlign: "center", fontFamily: "ISerif", fontStyle: i % 2 ? "italic" : "normal", fontSize: 250, lineHeight: 1, color: c.fg, letterSpacing: -5, transform: `translateY(${(1 - eOut5(ramp(u, 0.04, 0.3))) * 90}px)`, opacity: eOut(ramp(u, 0.04, 0.2)) })}>{c.word}</div>
    </div>
  );
};
export const BeatCards: React.FC<{ t: number }> = ({ t }) => {
  const i = clamp(Math.floor(t / 0.5), 0, 3);
  const u = t - i * 0.5;
  const e = eOut(ramp(u, 0, 0.15));
  const c = CARDS[i];
  if (i === 0 || e >= 1) {
    return <OneCard i={i} u={u} />;
  }
  if (c.dir) {
    const [dx, dy] = c.dir;
    const bx = Math.abs(dx) * (1 - Math.abs(2 * e - 1)) * 80, by = Math.abs(dy) * (1 - Math.abs(2 * e - 1)) * 80;
    return (
      <BlurWrap x={bx} y={by}>
        <div style={{ ...full, transform: `translate(${-dx * e * 1080}px, ${-dy * e * 1920}px)` }}><OneCard i={i - 1} u={u + 0.5} /></div>
        <div style={{ ...full, transform: `translate(${dx * (1 - e) * 1080}px, ${dy * (1 - e) * 1920}px)` }}><OneCard i={i} u={u} /></div>
      </BlurWrap>
    );
  }
  // zoom-through into the last card
  return (
    <BlurWrap x={(1 - e) * 10} y={(1 - e) * 10}>
      <div style={{ ...full, transform: `scale(${1 + e * 2.5})`, opacity: 1 - e }}><OneCard i={i - 1} u={u + 0.5} /></div>
      <div style={{ ...full, transform: `scale(${lerp(0.35, 1, e)})`, opacity: e, borderRadius: 60 * (1 - e), overflow: "hidden" }}><OneCard i={i} u={u} /></div>
    </BlurWrap>
  );
};
const BlurWrap: React.FC<{ x: number; y: number; children: React.ReactNode }> = ({ x, y, children }) => {
  const id = `bw${Math.round(x * 10)}_${Math.round(y * 10)}`;
  const on = x > 0.4 || y > 0.4;
  return (
    <>
      {on && <svg width={0} height={0} style={{ position: "absolute" }}><defs><filter id={id} x="-10%" y="-10%" width="120%" height="120%" colorInterpolationFilters="sRGB"><feGaussianBlur stdDeviation={`${x.toFixed(1)} ${y.toFixed(1)}`} /></filter></defs></svg>}
      <div style={{ ...full, filter: on ? `url(#${id})` : undefined }}>{children}</div>
    </>
  );
};
export { BlurWrap };

/* ============================ 22-26 s  ARTIFACT ============================ */
const CODE = [
  "export default function ReelPlanner() {",
  "  const [step, setStep] = useState(2);",
  '  const shots = ["Hook", "Script", "Edit"];',
  "  return (",
  '    <Board title="Reel Planner">',
  "      {shots.map((s, i) => (",
  "        <Card key={s} done={i < step}>",
  "          {s}",
  "        </Card>",
  "      ))}",
  "      <Progress value={step / 3} />",
  "    </Board>",
  "  );",
  "}",
];
const TOK = /("[^"]*"|\b(?:export|default|function|const|return)\b|<\/?[A-Z][A-Za-z]*|\b\d+\b|[{}()[\];,.=<>/])/g;
const tokColor = (s: string) => {
  if (s.startsWith('"')) return "#A9C08A";
  if (/^(export|default|function|const|return)$/.test(s)) return "#E58E6E";
  if (/^<\/?[A-Z]/.test(s)) return "#8FB8E3";
  if (/^\d+$/.test(s)) return "#D49CC0";
  if (/^[{}()[\];,.=<>/]$/.test(s)) return "#8E8B82";
  return "#E8E6DC";
};
const CodeLine: React.FC<{ s: string }> = ({ s }) => (
  <>{s.split(TOK).filter((x) => x !== "").map((x, i) => <span key={i} style={{ color: tokColor(x) }}>{x}</span>)}</>
);
export const ArtifactPanels: React.FC<{ t: number }> = ({ t }) => {
  const total = CODE.reduce((a, l) => a + l.length + 1, 0);
  let n = Math.floor(clamp(ramp(t, 0.1, 2.4)) * total);
  const shown: string[] = [];
  for (const l of CODE) {
    if (n <= 0) break;
    shown.push(l.slice(0, n));
    n -= l.length + 1;
  }
  const done = t > 2.4;
  const prog = eIO(ramp(t, 1.9, 2.6)) * 0.66;
  const cards = ["Hook", "Script", "Edit"];
  return (
    <>
      <div style={abs({ left: 50, top: 170, width: 980, height: 720, borderRadius: 36, background: "#232320", border: "2px solid #34332F", overflow: "hidden", boxShadow: "0 40px 90px rgba(0,0,0,.5)" })}>
        <div style={{ height: 76, display: "flex", alignItems: "center", gap: 14, padding: "0 32px", borderBottom: "2px solid #34332F" }}>
          {["#E0695A", "#E3B04B", "#7FA866"].map((c) => <div key={c} style={{ width: 20, height: 20, borderRadius: 10, background: c, opacity: 0.85 }} />)}
          <div style={{ marginLeft: 18, fontFamily: "Mono", fontSize: 26, color: C.light }}>ReelPlanner.jsx</div>
          <div style={{ marginLeft: "auto", ...inter(24, 500, C.clayL) }}>{done ? "Done" : "Writing…"}</div>
        </div>
        <div style={{ padding: "26px 34px", fontFamily: "Mono", fontSize: 27, lineHeight: "43px", whiteSpace: "pre" }}>
          {shown.map((l, i) => (
            <div key={i}><span style={{ color: "#55534D", display: "inline-block", width: 46 }}>{i + 1}</span><CodeLine s={l} />{i === shown.length - 1 && !done && <span style={{ display: "inline-block", width: 15, height: 32, background: C.clay, verticalAlign: -5 }} />}</div>
          ))}
        </div>
      </div>
      <div style={abs({ left: 50, top: 930, width: 980, height: 820, borderRadius: 36, background: C.paper, overflow: "hidden", boxShadow: "0 40px 90px rgba(0,0,0,.5)" })}>
        <div style={{ height: 84, display: "flex", alignItems: "center", gap: 16, padding: "0 32px", borderBottom: "2px solid #E6E2D8" }}>
          <div style={{ padding: "8px 18px", borderRadius: 999, background: "#F3E3DA", ...inter(24, 600, C.clayD) }}>Artifact</div>
          <div style={{ ...inter(28, 500, C.ink) }}>Reel Planner</div>
          <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 10, ...inter(24, 500, C.sage), opacity: eOut(ramp(t, 2.9, 3.1)) }}><div style={{ width: 14, height: 14, borderRadius: 7, background: C.sage }} /> Live preview</div>
        </div>
        <div style={{ padding: "40px 48px" }}>
          <div style={{ fontFamily: "ISerif", fontSize: 88, color: C.ink, lineHeight: 1, opacity: eOut(ramp(t, 0.9, 1.15)), transform: `translateY(${(1 - eOut(ramp(t, 0.9, 1.15))) * 30}px)` }}>Reel <span style={{ fontStyle: "italic", color: C.clay }}>Planner</span></div>
          <div style={{ display: "flex", gap: 22, marginTop: 40 }}>
            {cards.map((c, i) => {
              const p = pop(t, 1.2 + i * 0.25, 0.4);
              const ok = i < 2 && t > 2.2 + i * 0.15;
              return (
                <div key={c} style={{ flex: 1, height: 210, borderRadius: 28, background: i === 2 ? "#FBEEE7" : "#fff", border: `2px solid ${i === 2 ? "#F0C2AE" : "#E6E2D8"}`, padding: 26, transform: `scale(${p})`, boxShadow: "0 10px 26px rgba(20,20,19,.07)" }}>
                  <div style={{ width: 54, height: 54, borderRadius: 27, background: ok ? C.sage : i === 2 ? C.clay : "#E6E2D8", display: "flex", alignItems: "center", justifyContent: "center" }}>
                    {ok ? <Icon kind="check" size={30} color="#fff" sw={12} /> : <span style={{ ...inter(24, 600, "#fff") }}>{i + 1}</span>}
                  </div>
                  <div style={{ ...inter(36, 600, C.ink), marginTop: 28 }}>{c}</div>
                  <div style={{ ...inter(22, 400, C.grey), marginTop: 6 }}>{ok ? "done" : i === 2 ? "in progress" : "next"}</div>
                </div>
              );
            })}
          </div>
          <div style={{ marginTop: 44, ...inter(24, 500, C.grey), display: "flex", justifyContent: "space-between" }}><span>Progress</span><span>{Math.round(prog * 100)}%</span></div>
          <div style={{ marginTop: 14, height: 22, borderRadius: 11, background: "#E9E5DB", overflow: "hidden" }}>
            <div style={{ width: `${prog * 100}%`, height: "100%", borderRadius: 11, background: `linear-gradient(90deg, ${C.clay}, ${C.clayL})` }} />
          </div>
          <div style={{ display: "flex", alignItems: "flex-end", gap: 16, height: 150, marginTop: 40 }}>
            {[0.35, 0.5, 0.42, 0.66, 0.58, 0.8, 0.94].map((v, i) => {
              const g = eOut(ramp(t, 2.3 + i * 0.07, 2.7 + i * 0.07));
              return <div key={i} style={{ flex: 1, height: 150 * v * g, borderRadius: 12, background: i === 6 ? C.clay : "#E4D8CC" }} />;
            })}
          </div>
        </div>
      </div>
    </>
  );
};
// small tiles for the collage
export const Tile: React.FC<{ k: number }> = ({ k }) => {
  const W = 340, Hh = 605;
  const base: React.CSSProperties = { width: W, height: Hh, borderRadius: 26, overflow: "hidden", position: "relative", boxShadow: "0 20px 50px rgba(0,0,0,.45)" };
  switch (k) {
    case 0: return <div style={{ ...base, background: C.clay, display: "flex", alignItems: "center", justifyContent: "center" }}><Spark size={170} color="#fff" /></div>;
    case 1: return <div style={{ ...base, background: "#1F1E1C", padding: 26 }}>{[0, 1, 2, 3].map((i) => <div key={i} style={{ marginLeft: i % 2 ? 0 : 90, marginTop: 22, height: i % 2 ? 90 : 60, borderRadius: 20, background: i % 2 ? "#2E2D29" : "#3A3935" }} />)}</div>;
    case 2: return <div style={{ ...base, background: C.sage, display: "flex", alignItems: "center", justifyContent: "center" }}><Icon kind="code" size={170} color="#fff" /></div>;
    case 3: return <div style={{ ...base, background: C.sky, display: "flex", alignItems: "center", justifyContent: "center" }}><Icon kind="chart" size={170} color="#fff" /></div>;
    case 5: return <div style={{ ...base, background: C.cream, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "ISerif", fontSize: 96, color: C.ink }}>Think.</div>;
    case 6: return <div style={{ ...base, background: C.ink, display: "flex", alignItems: "center", justifyContent: "center" }}><Icon kind="eye" size={170} color={C.cream} /></div>;
    case 7: return <div style={{ ...base, background: "#141312", padding: 30, display: "flex", flexDirection: "column", gap: 18, justifyContent: "center" }}>{["Debug my code", "Plan a trip", "Draft a script", "Make a quiz"].map((s, i) => <div key={i} style={{ alignSelf: i % 2 ? "flex-end" : "flex-start", padding: "12px 20px", borderRadius: 99, border: "2px solid rgba(255,255,255,.18)", ...inter(20, 500) }}>{s}</div>)}</div>;
    default: return <div style={{ ...base, background: "#121211", padding: 26, fontFamily: "Mono", fontSize: 15, lineHeight: "27px", color: "#9C9A92" }}>{Array.from({ length: 18 }).map((_, i) => <div key={i} style={{ color: i % 4 === 0 ? C.clayL : i % 4 === 2 ? "#A9C08A" : undefined, whiteSpace: "nowrap", overflow: "hidden" }}>{["● Read(notes.md)", "  └ ok", "● Edit(scene.tsx)", "  └ updated", ""][i % 5]}</div>)}</div>;
  }
};
export const Collage: React.FC<{ t: number; center: React.ReactNode; start: number; tile?: (k: number) => React.ReactNode }> = ({ t, center, start, tile }) => {
  const z = eIO(ramp(t, start, start + 0.7));
  const S = lerp(1, 0.315, z);
  const cells = [0, 1, 2, 3, 5, 6, 7, 8];
  return (
    <>
      {cells.map((k, j) => {
        const col = k % 3, row = Math.floor(k / 3);
        const x = 15 + col * 355, y = 37 + row * 620;
        const e = eOut5(ramp(t, start + 0.12 + j * 0.035, start + 0.62 + j * 0.035));
        const dx = (col - 1) * 900 * (1 - e), dy = (row - 1) * 1500 * (1 - e);
        return e > 0 ? <div key={k} style={abs({ left: x + dx, top: y + dy, opacity: e })}>{tile ? tile(k) : <Tile k={k} />}</div> : null;
      })}
      <div style={{ ...full, overflow: "visible", transform: `scale(${S})`, transformOrigin: "540px 960px", borderRadius: z > 0 ? 80 : 0 }}>
        <div style={{ ...full, borderRadius: z > 0 ? 80 : 0 }}>{center}</div>
      </div>
    </>
  );
};
export const ArtifactScene: React.FC<{ t: number }> = ({ t }) => (
  <div style={{ ...full, background: "#0F0F0E" }}>
    <Collage t={t} start={3.05} center={
      <div style={{ ...full, background: "radial-gradient(ellipse at 50% 30%, #23211D 0%, #161513 70%)", transform: `scale(${lerp(1.0, 1.035, ramp(t, 0, 3))})`, transformOrigin: "540px 960px" }}>
        <ArtifactPanels t={t} />
      </div>
    } />
  </div>
);
