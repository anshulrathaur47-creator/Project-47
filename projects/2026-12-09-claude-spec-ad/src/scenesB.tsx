import React from "react";
import { C, Icon, IconKind, Shimmer, Spark, Words, abs, blink, clamp, eIO, eIn, eExpIn, eOut, eOut5, full, hash, lerp, pop, ramp, typed } from "./kit";
import { Collage } from "./scenesA";

const inter = (size: number, weight = 400, color: string = C.text): React.CSSProperties => ({ fontFamily: "Inter", fontSize: size, fontWeight: weight, color });
const mono = (size: number, color: string = "#E8E6DC", weight = 400): React.CSSProperties => ({ fontFamily: "Mono", fontSize: size, color, fontWeight: weight });

/* ============================ 26-32 s  CLAUDE CODE TERMINAL ============================ */
const TOOLS: [string, string, string][] = [
  ["Read", "notes.md", "scene plan: 13 scenes, 51 s"],
  ["Bash", "python3 tools/music.py", "out/music.wav · 120 bpm"],
  ["Write", "src/SpecAd.tsx", "every cut locked to the beat"],
  ["Bash", "npx remotion render --scale=1.33", ""],
];
const Terminal: React.FC<{ t: number }> = ({ t }) => {
  const PROMPT = "is reel ko 2K mein render karo, beat pe cuts ke saath";
  const pr = typed(PROMPT, t, 1.0, 58);
  const prog = eIO(ramp(t, 3.6, 4.3));
  const cells = 22;
  const filled = Math.round(prog * cells);
  return (
    <div style={{ ...full, background: "radial-gradient(ellipse at 50% 40%, #1B1A18 0%, #0C0C0B 75%)" }}>
      <div style={abs({ left: 40, top: 250, width: 1000, height: 1300, borderRadius: 30, background: "#151514", border: "2px solid #2E2D2A", boxShadow: "0 50px 120px rgba(0,0,0,.6)", overflow: "hidden", transform: `scale(${lerp(1, 1.04, ramp(t, 0, 4.3))})` })}>
        <div style={{ height: 70, display: "flex", alignItems: "center", gap: 14, padding: "0 30px", borderBottom: "2px solid #262522", background: "#1B1B19" }}>
          {["#E0695A", "#E3B04B", "#7FA866"].map((c) => <div key={c} style={{ width: 20, height: 20, borderRadius: 10, background: c, opacity: 0.8 }} />)}
          <div style={{ flex: 1, textAlign: "center", marginRight: 90, ...inter(24, 500, "#8A877D") }}>claude — ~/reels</div>
        </div>
        <div style={{ padding: "34px 40px", ...mono(29), lineHeight: "46px" }}>
          <div><span style={{ color: "#A9C08A" }}>~/reels</span><span style={{ color: "#8A877D" }}> $ </span>{typed("claude", t, 0.12, 20)}{t < 0.55 && <span style={{ display: "inline-block", width: 16, height: 34, background: "#E8E6DC", verticalAlign: -6, opacity: blink(t) }} />}</div>
          {t >= 0.6 && (
            <div style={{ marginTop: 22, border: `2px solid ${C.clay}`, borderRadius: 16, padding: "22px 28px", opacity: eOut(ramp(t, 0.6, 0.8)), transform: `scale(${lerp(0.96, 1, eOut(ramp(t, 0.6, 0.8)))})`, transformOrigin: "left top" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 18 }}><Spark size={38} t={t} rot={t * 20} /><span style={{ color: C.clayL, fontWeight: 700 }}>Welcome to Claude Code!</span></div>
              <div style={{ color: "#7D7A72", fontSize: 24, marginTop: 10 }}>cwd: ~/reels/claude-spec-ad</div>
            </div>
          )}
          {t >= 0.95 && (
            <div style={{ marginTop: 26, padding: "14px 22px", borderRadius: 12, background: "#1E1E1C", border: "2px solid #2E2D2A", whiteSpace: "pre-wrap" }}>
              <span style={{ color: "#8A877D" }}>&gt; </span>{pr}{pr.length < PROMPT.length && <span style={{ display: "inline-block", width: 16, height: 34, background: "#E8E6DC", verticalAlign: -6 }} />}
            </div>
          )}
          {TOOLS.map(([name, arg, res], i) => {
            const at = 2.0 + i * 0.5;
            if (t < at) return null;
            const running = t < at + 0.32 || (i === 3 && prog < 1);
            const dotC = running ? (Math.floor(t * 8) % 2 ? C.clay : "#6B5045") : "#8DB86A";
            const p = eOut(ramp(t, at, at + 0.15));
            return (
              <div key={i} style={{ marginTop: 22, opacity: p, transform: `translateY(${(1 - p) * 16}px)` }}>
                <div style={{ whiteSpace: "nowrap" }}><span style={{ color: dotC }}>●</span> <span style={{ fontWeight: 700, color: "#F2F0E8" }}>{name}</span><span style={{ color: "#A8A59C" }}>({arg})</span></div>
                <div style={{ color: "#7D7A72", whiteSpace: "nowrap" }}>
                  {"  └ "}
                  {i < 3 ? (t > at + 0.32 ? res : <Shimmer text="running…" t={t} base="#5F5D57" hi="#D8D5CB" />) : (
                    <>
                      <span style={{ color: C.clay }}>{"█".repeat(filled)}</span><span style={{ color: "#3A3935" }}>{"█".repeat(cells - filled)}</span>
                      <span style={{ color: "#B7B4AA" }}> {Math.round(prog * 1530)}/1530</span>
                    </>
                  )}
                </div>
              </div>
            );
          })}
          {t >= 4.35 && (
            <div style={{ marginTop: 26, display: "flex", alignItems: "center", gap: 14, color: "#A9C08A", opacity: eOut(ramp(t, 4.35, 4.5)) }}>
              <Icon kind="check" size={34} color="#A9C08A" sw={12} /> Done → exports/claude-spec-ad.mp4
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
const MiniTerm: React.FC<{ k: number; t: number }> = ({ k, t }) => {
  const lines = ["● Read(notes.md)", "  └ ok", "● Edit(scene.tsx)", "  └ 3 changes", "● Bash(ffmpeg -i …)", "  └ done", "● Grep(\"beat\")", "  └ 12 matches", "✓ cut 7 on beat", "● Write(mix.py)", "  └ saved"];
  const n = Math.floor((t * 9 + k * 3) % 18);
  return (
    <div style={{ width: 340, height: 605, borderRadius: 26, overflow: "hidden", background: "#131312", border: "2px solid #2B2A27", padding: "24px 22px", ...mono(15, "#9C9A92"), lineHeight: "28px", boxShadow: "0 20px 50px rgba(0,0,0,.5)" }}>
      <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>{["#E0695A", "#E3B04B", "#7FA866"].map((c) => <div key={c} style={{ width: 11, height: 11, borderRadius: 6, background: c, opacity: 0.7 }} />)}</div>
      {Array.from({ length: Math.min(n + 4, 18) }).map((_, i) => {
        const l = lines[(i + k * 2) % lines.length];
        return <div key={i} style={{ whiteSpace: "nowrap", color: l.startsWith("●") ? C.clayL : l.startsWith("✓") ? "#A9C08A" : undefined }}>{l}</div>;
      })}
    </div>
  );
};
export const TerminalScene: React.FC<{ t: number }> = ({ t }) => {
  const a = eOut(ramp(t, 4.5, 4.8)), b = eOut(ramp(t, 5.0, 5.3));
  return (
    <div style={{ ...full, background: "#0B0B0A" }}>
      <Collage t={t} start={4.4} center={<Terminal t={t} />} tile={(k) => <MiniTerm k={k} t={t} />} />
      <div style={{ ...full, background: "radial-gradient(ellipse 80% 45% at 50% 50%, rgba(8,8,7,.86) 0%, rgba(8,8,7,.55) 60%, rgba(8,8,7,0) 100%)", opacity: a }} />
      <div style={abs({ left: 0, width: 1080, top: 700, textAlign: "center", fontFamily: "ISerif", fontSize: 150, color: "#F4F2EA", lineHeight: 1, opacity: a, transform: `translateY(${(1 - a) * 50}px)` })}>This reel?</div>
      <div style={abs({ left: 0, width: 1080, top: 880, textAlign: "center", lineHeight: 1.02 })}>
        <Words words={["Made", "with"]} t={t} at={5.0} step={0.08} style={{ fontFamily: "ISerif", fontSize: 130, color: "#F4F2EA" }} />
        <div style={{ height: 4 }} />
        <Words words={["Claude", "Code."]} t={t} at={5.15} step={0.1} style={{ fontFamily: "ISerif", fontStyle: "italic", fontSize: 150, color: C.clayL }} />
      </div>
      <div style={abs({ left: 340, width: 400, top: 1250, height: 5, borderRadius: 3, background: C.clay, transform: `scaleX(${b})` })} />
    </div>
  );
};

/* ============================ 32-36 s  RESEARCH ============================ */
const SOURCES: [string, string][] = [["Instagram Help", C.rose], ["Creator guides", C.clay], ["Analytics blogs", C.sky], ["Case studies", C.sage], ["Forums", C.gold], ["News", C.ink]];
const ANSWER = [
  "Jab aapke followers sabse zyada online hon. Insights mein dekho.",
  "Roz ek fixed time pe post karo. Consistency jeetti hai.",
  "2–3 hafte alag slots test karo, jo best chale wahi pakdo.",
];
export const Research: React.FC<{ t: number }> = ({ t }) => {
  const Q = "Reels post karne ka best time kab hai?";
  const q = typed(Q, t, 0.1, 56);
  const card = eOut5(ramp(t, 2.0, 2.4));
  return (
    <div style={{ ...full, background: C.cream }}>
      <div style={{ ...full, backgroundImage: "radial-gradient(#DAD5C8 2px, transparent 2.6px)", backgroundSize: "46px 46px", opacity: 0.6 }} />
      <div style={abs({ left: 60, top: 230, width: 960, borderRadius: 40, background: "#fff", boxShadow: "0 24px 60px rgba(20,20,19,.10)", border: "2px solid #E6E2D8", padding: "34px 40px 26px" })}>
        <div style={{ ...inter(42, 400, C.ink), minHeight: 56 }}>{q || <span style={{ color: "#A8A59C" }}>Ask anything…</span>}{q.length < Q.length && q.length > 0 && <span style={{ display: "inline-block", width: 4, height: 48, background: C.clay, verticalAlign: -8, marginLeft: 3 }} />}</div>
        <div style={{ display: "flex", alignItems: "center", gap: 14, marginTop: 26 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 20px", borderRadius: 999, background: "#F6E6DD", border: `2px solid #EFC3AF`, ...inter(26, 600, C.clayD) }}><Icon kind="globe" size={28} color={C.clayD} sw={8} /> Research</div>
          <div style={{ marginLeft: "auto", width: 72, height: 72, borderRadius: 22, background: C.clay, opacity: q.length === Q.length ? 1 : 0.4, display: "flex", alignItems: "center", justifyContent: "center", transform: `scale(${t > 0.88 && t < 1.0 ? 0.86 : 1})` }}><Icon kind="up" size={36} color="#fff" sw={10} /></div>
        </div>
      </div>
      {t >= 1.0 && (
        <div style={abs({ left: 70, top: 520, display: "flex", alignItems: "center", gap: 18, opacity: eOut(ramp(t, 1.0, 1.2)) })}>
          <Spark size={54} t={t} rot={t < 2.0 ? t * 180 : 360} breathe={t < 2 ? 0.14 : 0} />
          {t < 2.0 ? <Shimmer text="Researching the web…" t={t} base="#9A978D" hi="#141413" style={inter(36, 500)} /> : <span style={inter(36, 500, C.grey)}>Researched 6 kinds of sources</span>}
        </div>
      )}
      <div style={abs({ left: 70, top: 610, width: 940, display: "flex", flexWrap: "wrap", gap: 16 })}>
        {SOURCES.map(([s, c], i) => {
          const p = pop(t, 1.1 + i * 0.13, 0.4);
          return (
            <div key={s} style={{ display: "flex", alignItems: "center", gap: 12, padding: "14px 24px 14px 14px", borderRadius: 999, background: "#fff", border: "2px solid #E6E2D8", transform: `scale(${p})`, opacity: clamp(p), ...inter(28, 500, C.ink), boxShadow: "0 8px 20px rgba(20,20,19,.06)" }}>
              <div style={{ width: 38, height: 38, borderRadius: 12, background: c, display: "flex", alignItems: "center", justifyContent: "center", ...inter(20, 600, "#fff") }}>{s[0]}</div>{s}
            </div>
          );
        })}
      </div>
      {card > 0 && (
        <div style={abs({ left: 60, top: 860 + (1 - card) * 900, width: 960, borderRadius: 40, background: "#fff", boxShadow: "0 40px 90px rgba(20,20,19,.16)", border: "2px solid #E6E2D8", padding: "44px 50px" })}>
          <div style={{ display: "flex", alignItems: "center", gap: 14, ...inter(28, 600, C.grey) }}><Spark size={36} /> Answer</div>
          <div style={{ fontFamily: "SSerif", fontSize: 54, lineHeight: 1.18, color: C.ink, marginTop: 20, letterSpacing: -0.5 }}>Koi ek magic time nahi. <span style={{ fontStyle: "italic", color: C.clay }}>Aapki audience</span> decide karti hai.</div>
          <div style={{ marginTop: 26 }}>
            {ANSWER.map((a, i) => {
              const at = 2.3 + i * 0.5;
              const p = eOut(ramp(t, at, at + 0.22));
              return (
                <div key={i} style={{ display: "flex", gap: 18, marginTop: 20, opacity: p, transform: `translateY(${(1 - p) * 20}px)` }}>
                  <div style={{ flex: "0 0 14px", height: 14, borderRadius: 7, background: C.clay, marginTop: 18 }} />
                  <div style={{ ...inter(34, 400, "#2E2D2A"), lineHeight: 1.4 }}>{typed(a, t, at, 120)} <span style={{ display: "inline-block", padding: "2px 12px", borderRadius: 8, background: "#EFEBE2", ...inter(22, 600, C.grey), verticalAlign: 4, opacity: t > at + 0.45 ? 1 : 0 }}>{i + 1}</span></div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

/* ============================ 36-40 s  VISION ============================ */
const NOTE = ["Shoot list — Day 1", "1. hook shot — 3 sec", "2. chai stall b-roll", "3. street walk, golden hr", "4. end: CTA + handle"];
const ROWS: [string, string, string][] = [["1", "Hook", "3 sec"], ["2", "B-roll", "Chai stall"], ["3", "Walk", "Street, golden hour"], ["4", "End", "CTA + handle"]];
export const Vision: React.FC<{ t: number }> = ({ t }) => {
  const drop = ramp(t, 0, 0.5);
  const dy = (1 - eOut5(drop)) * -1300;
  const rot = lerp(-18, -4, eOut5(drop)) + Math.sin(drop * Math.PI) * 3;
  const scan = ramp(t, 1.0, 1.85);
  const PH = { x: 230, y: 230, w: 620, h: 560 };
  return (
    <div style={{ ...full, background: "#E7DFD0" }}>
      <div style={{ ...full, backgroundImage: "radial-gradient(#D2C8B6 2px, transparent 2.6px)", backgroundSize: "46px 46px", opacity: 0.6 }} />
      <div style={abs({ left: PH.x, top: PH.y + dy, width: PH.w, height: PH.h, transform: `rotate(${rot}deg)`, background: "#fff", padding: 22, borderRadius: 12, boxShadow: "0 40px 80px rgba(60,40,20,.28)" })}>
        <div style={{ position: "relative", width: "100%", height: "100%", overflow: "hidden", background: "repeating-linear-gradient(180deg, #FBF7EA 0px, #FBF7EA 70px, #C9D6E8 70px, #C9D6E8 72px)", borderRadius: 4 }}>
          <div style={abs({ left: 62, top: 0, width: 3, height: "100%", background: "#E8A3A3" })} />
          {NOTE.map((l, i) => {
            const ly = 24 + i * 100 + (i ? 0 : -6);
            const hit = scan * (PH.h - 44) > ly + 50;
            return (
              <div key={i} style={abs({ left: 84, top: ly, fontFamily: "ISerif", fontStyle: "italic", fontSize: i ? 46 : 52, color: "#26396A", whiteSpace: "nowrap", transform: `rotate(${(hash(i) - 0.5) * 2}deg)`, textDecoration: i ? undefined : "underline", padding: "0 10px", borderRadius: 10, outline: hit ? `3px solid ${C.clay}` : "none", background: hit ? "rgba(217,119,87,.12)" : "transparent" })}>{l}</div>
            );
          })}
          {scan > 0 && scan < 1 && (
            <>
              <div style={abs({ left: 0, top: scan * (PH.h - 44) - 140, width: "100%", height: 140, background: "linear-gradient(180deg, rgba(217,119,87,0) 0%, rgba(217,119,87,.28) 100%)" })} />
              <div style={abs({ left: 0, top: scan * (PH.h - 44) - 3, width: "100%", height: 6, background: C.clay, boxShadow: `0 0 24px 6px rgba(217,119,87,.8)` })} />
            </>
          )}
        </div>
      </div>
      {t >= 0.55 && (
        <div style={abs({ right: 70, top: 850, display: "flex", alignItems: "center", gap: 18, transform: `scale(${pop(t, 0.55, 0.4)})`, transformOrigin: "right center" })}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "14px 22px", borderRadius: 20, background: "#fff", border: "2px solid #DCD3C3", ...inter(26, 500, C.grey) }}><Icon kind="image" size={32} color={C.grey} sw={8} /> notes.jpg</div>
          <div style={{ padding: "20px 34px", borderRadius: 36, background: C.ink, ...inter(38, 500, C.cream) }}>Isko table mein badlo</div>
        </div>
      )}
      {t >= 1.85 && (
        <div style={abs({ left: 70, top: 990, width: 940, borderRadius: 36, background: "#fff", boxShadow: "0 30px 70px rgba(60,40,20,.16)", overflow: "hidden", opacity: eOut(ramp(t, 1.85, 2.05)), transform: `translateY(${(1 - eOut5(ramp(t, 1.85, 2.15))) * 120}px)` })}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "24px 34px", ...inter(30, 600, C.ink) }}><Spark size={34} /> Shoot list — Day 1</div>
          <div style={{ display: "flex", background: "#F4F0E7", padding: "18px 34px", ...inter(26, 600, C.grey) }}>
            <div style={{ width: 80 }}>#</div><div style={{ width: 280 }}>Shot</div><div>Detail</div>
          </div>
          {ROWS.map((r, i) => {
            const at = 2.05 + i * 0.35;
            const p = eOut5(ramp(t, at, at + 0.25));
            return (
              <div key={i} style={{ display: "flex", padding: "22px 34px", borderTop: "2px solid #EFEBE2", opacity: p, transform: `translateX(${(1 - p) * -60}px)`, ...inter(34, 400, C.ink) }}>
                <div style={{ width: 80, color: C.clay, fontWeight: 600 }}>{r[0]}</div><div style={{ width: 280, fontWeight: 600 }}>{r[1]}</div><div style={{ color: "#4A4944" }}>{r[2]}</div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

/* ============================ 40-44 s  VOICE + HINDI ============================ */
const HI = ["हाँ,", "मैं", "हिंदी", "में", "भी", "बात", "कर", "सकता", "हूँ।"];
export const Voice: React.FC<{ t: number }> = ({ t }) => {
  const cx = 540, cy = 760;
  const speak = t >= 1.55;
  const beatEnv = 0.55 + 0.45 * Math.exp(-((((t % 0.5) + 0.5) % 0.5)) / 0.12);
  const zoom = eExpIn(ramp(t, 3.55, 4.0));
  const S = 1 + zoom * 14;
  const R = 170;
  const amp = speak ? 75 * beatEnv : t > 0.2 ? 34 : 10;
  return (
    <div style={{ ...full, background: "radial-gradient(circle 700px at 540px 760px, rgba(217,119,87,.22) 0%, rgba(217,119,87,0) 100%), #121110" }}>
      <div style={abs({ left: 0, width: 1080, top: 250, display: "flex", justifyContent: "center", opacity: 1 - zoom })}>
        <div style={{ display: "flex", alignItems: "center", gap: 14, padding: "14px 30px", borderRadius: 999, background: "#252421", border: "2px solid #3A3934", ...inter(30, 500) }}><Icon kind="mic" size={34} color={C.clayL} sw={8} /> Voice</div>
      </div>
      <div style={{ ...full, transform: `scale(${S})`, transformOrigin: `${cx}px ${cy}px` }}>
        {[0, 1, 2].map((k) => {
          const u = ((t * 2 + k / 3) % 1 + 1) % 1;
          const r = R + 30 + u * 420;
          return <div key={k} style={abs({ left: cx - r, top: cy - r, width: 2 * r, height: 2 * r, borderRadius: "50%", border: `3px solid rgba(217,119,87,${(1 - u) * 0.35})` })} />;
        })}
        <svg width={1080} height={1920} style={abs({ left: 0, top: 0 })}>
          {Array.from({ length: 72 }).map((_, i) => {
            const a = (i / 72) * Math.PI * 2;
            const n = 0.5 + 0.5 * Math.sin(t * 13 + i * 0.9) * Math.sin(i * 2.3 + t * 7.3);
            const L = 10 + amp * n;
            const r0 = R + 26;
            return <line key={i} x1={cx + Math.cos(a) * r0} y1={cy + Math.sin(a) * r0} x2={cx + Math.cos(a) * (r0 + L)} y2={cy + Math.sin(a) * (r0 + L)} stroke={C.clay} strokeOpacity={0.9} strokeWidth={7} strokeLinecap="round" />;
          })}
        </svg>
        <div style={abs({ left: cx - R, top: cy - R, width: 2 * R, height: 2 * R, borderRadius: "50%", background: `radial-gradient(circle at 38% 32%, #F6B79C 0%, ${C.clay} 45%, #A84B2E 100%)`, boxShadow: `0 0 ${60 + 40 * beatEnv}px rgba(217,119,87,.7)`, transform: `scale(${1 + (speak ? 0.06 * beatEnv : 0.02 * Math.sin(t * 9))})`, display: "flex", alignItems: "center", justifyContent: "center" })}>
          <Spark size={150} color="#FFF4EC" rot={t * 25} breathe={speak ? 0.08 : 0.03} t={t} />
        </div>
      </div>
      <div style={{ ...full, opacity: 1 - eIn(ramp(t, 3.45, 3.7)) }}>
        <div style={abs({ left: 90, width: 900, top: 1060, textAlign: "center" })}>
          <div style={{ ...inter(26, 600, "#77756D"), letterSpacing: 3, marginBottom: 12, opacity: eOut(ramp(t, 0.2, 0.4)) }}>{speak ? "CLAUDE" : "YOU"}</div>
          {!speak ? (
            <Words words={"Kya tum Hindi mein baat kar sakte ho?".split(" ")} t={t} at={0.3} step={0.13} style={{ ...inter(48, 400, "#D8D5CB"), lineHeight: 1.3 }} />
          ) : (
            <>
              <div style={{ ...inter(32, 400, "#6F6D66"), marginBottom: 22 }}>“Kya tum Hindi mein baat kar sakte ho?”</div>
              <Words words={HI} t={t} at={1.6} step={0.2} rise={30} color={(i) => (i === 2 ? C.clayL : undefined)} style={{ fontFamily: "Deva", fontWeight: 700, fontSize: 84, lineHeight: 1.5, color: "#F4F2EA" }} />
            </>
          )}
        </div>
      </div>
    </div>
  );
};

/* ============================ 44-48 s  ICON WALL ============================ */
const APPS: { k: IconKind; label: string; bg: string; fg: string }[] = [
  { k: "chat", label: "Chat", bg: "linear-gradient(150deg, #F0A07F 0%, #C9603F 100%)", fg: "#fff" },
  { k: "code", label: "Code", bg: "linear-gradient(150deg, #3A3934 0%, #141413 100%)", fg: C.clayL },
  { k: "doc", label: "Docs", bg: "linear-gradient(150deg, #FFFFFF 0%, #E6E1D5 100%)", fg: C.ink },
  { k: "chart", label: "Analysis", bg: "linear-gradient(150deg, #98C0E8 0%, #4F7FB4 100%)", fg: "#fff" },
  { k: "eye", label: "Vision", bg: "linear-gradient(150deg, #A6BA88 0%, #627548 100%)", fg: "#fff" },
  { k: "globe", label: "Research", bg: "linear-gradient(150deg, #F1C98E 0%, #CF9440 100%)", fg: "#fff" },
  { k: "mic", label: "Voice", bg: "linear-gradient(150deg, #D49CC0 0%, #93607F 100%)", fg: "#fff" },
  { k: "term", label: "Claude Code", bg: "linear-gradient(150deg, #2A2926 0%, #0E0E0D 100%)", fg: C.clayL },
];
const RING = [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2], [2, 1], [2, 0], [1, 0]];
export const Icons: React.FC<{ t: number }> = ({ t }) => {
  const TS = 250, gx = 75, x0 = 90, y0 = 470, pitch = 345;
  const col = eIn(ramp(t, 3.25, 3.95));
  const ccx = x0 + TS * 1.5 + gx, ccy = y0 + pitch + TS / 2;
  const sp = pop(t, 3.0, 0.45, 2.4);
  const head = eOut5(ramp(t, 0.1, 0.45));
  return (
    <div style={{ ...full, background: `radial-gradient(circle 700px at 540px 900px, #FFFFFF 0%, ${C.cream} 100%)` }}>
      <div style={{ ...full, backgroundImage: "radial-gradient(#DAD5C8 2px, transparent 2.6px)", backgroundSize: "46px 46px", opacity: 0.5 }} />
      <div style={abs({ left: 0, width: 1080, top: 250, textAlign: "center", fontFamily: "ISerif", fontSize: 104, lineHeight: 1, color: C.ink, opacity: head * (1 - col), transform: `translateY(${(1 - head) * 40}px)`, letterSpacing: -1.5 })}>
        All of this. <span style={{ fontStyle: "italic", color: C.clay }}>One Claude.</span>
      </div>
      {APPS.map((a, i) => {
        const [r, c] = RING[i];
        const x = x0 + c * (TS + gx), y = y0 + r * pitch;
        const at = i * 0.375;
        const p = pop(t, at, 0.42, 2.6);
        if (p <= 0) return null;
        const bx = x + TS / 2, by = y + TS / 2;
        const mx = lerp(bx, ccx, col), my = lerp(by, ccy, col);
        const pulse = t > 3.0 && t < 3.25 ? 1 + 0.06 * Math.sin((t - 3.0) * Math.PI * 4) : 1;
        return (
          <div key={i} style={abs({ left: mx - TS / 2, top: my - TS / 2, width: TS, transform: `scale(${p * lerp(1, 0.15, col) * pulse}) rotate(${(1 - clamp(p)) * -25 + col * 200}deg)`, opacity: 1 - ramp(col, 0.75, 1) })}>
            <div style={{ width: TS, height: TS, borderRadius: 66, background: a.bg, position: "relative", overflow: "hidden", boxShadow: "0 26px 50px rgba(20,20,19,.22), inset 0 0 0 2px rgba(255,255,255,.25)", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <div style={abs({ left: 0, top: 0, width: TS, height: TS * 0.5, background: "linear-gradient(180deg, rgba(255,255,255,.35) 0%, rgba(255,255,255,0) 100%)" })} />
              <Icon kind={a.k} size={130} color={a.fg} sw={8} p={ramp(t, at + 0.05, at + 0.45)} />
            </div>
            <div style={{ marginTop: 16, textAlign: "center", ...inter(30, 500, C.ink), opacity: 1 - col }}>{a.label}</div>
          </div>
        );
      })}
      {t >= 3.0 && (
        <div style={abs({ left: ccx - 110, top: ccy - 110, width: 220, height: 220, transform: `scale(${sp * lerp(1, 2.4, col)}) rotate(${col * 120}deg)` })}>
          <Spark size={220} t={t} rot={t * 30} breathe={0.05} glow={20 * sp} />
        </div>
      )}
    </div>
  );
};

/* ============================ 48-51 s  END CARD ============================ */
export const End: React.FC<{ t: number }> = ({ t }) => {
  const land = eOut5(ramp(t, 0, 0.7));
  const size = lerp(1000, 300, land);
  const hp = pop(t, 1.5, 0.45, 2.2);
  return (
    <div style={{ ...full, background: C.cream }}>
      <div style={{ ...full, backgroundImage: "radial-gradient(#D6D1C4 2px, transparent 2.6px)", backgroundSize: "46px 46px", opacity: 0.55 }} />
      {[0, 0.12].map((d, i) => {
        const p = eOut(ramp(t, d, d + 1.3));
        return p > 0 && p < 1 ? <div key={i} style={abs({ left: 540 - 1200 * p, top: 700 - 1200 * p, width: 2400 * p, height: 2400 * p, borderRadius: "50%", border: `${8 - i * 3}px solid ${C.clay}`, opacity: 1 - p })} /> : null;
      })}
      <div style={abs({ left: 540 - size / 2, top: 700 - size / 2 })}><Spark size={size} t={t} rot={lerp(120, 0, land) + t * 10} breathe={0.03} /></div>
      <div style={abs({ left: 0, width: 1080, top: 960, textAlign: "center" })}>
        <Words words={["So…", "am", "I"]} t={t} at={1.0} step={0.14} rise={50} style={{ fontFamily: "ISerif", fontStyle: "italic", fontSize: 150, color: C.ink, letterSpacing: -2 }} />
        <Words words={["hired?"]} t={t} at={1.42} step={0.1} rise={50} style={{ fontFamily: "ISerif", fontStyle: "italic", fontSize: 150, color: C.clay, letterSpacing: -2 }} />
      </div>
      <div style={abs({ left: 0, width: 1080, top: 1210, display: "flex", justifyContent: "center" })}>
        <div style={{ padding: "22px 46px", borderRadius: 999, background: C.ink, ...inter(46, 600, C.cream), transform: `scale(${hp})`, letterSpacing: 0.5 }}>@anshul_rathaur47</div>
      </div>
      <div style={abs({ left: 0, width: 1080, top: 1500, textAlign: "center", ...inter(26, 400, C.grey), opacity: eOut(ramp(t, 0.3, 0.7)), letterSpacing: 0.5 })}>Spec ad · Not affiliated with Anthropic</div>
      <div style={{ ...full, background: "#000", opacity: eIO(ramp(t, 2.45, 3.0)) }} />
    </div>
  );
};
