import React from "react";
import type { Cue, SceneProps } from "./Video";
import {
  Bar, C, Check, Chip, ClaudeHead, Cross, Cursor, DISPLAY, Glass, HEAVY, Icon, ISERIF, Marker, Plat, PlatId, SERIF, Spark, Spinner, Stamp, UI, W, Win,
  abs, back, blink, center, clamp, drift, eOut, eio3, hash, k01, lerp, pop, rise, typed,
} from "./ui";

export type Def = { C: React.FC<SceneProps>; sfx?: (at: number[], p: Record<string, unknown>) => Cue[]; bg?: boolean; tint?: string; tint2?: string };
export const A = (at: number[], i: number, d: number) => at[i] ?? d;
const bez = (p0: number[], p1: number[], p2: number[], p3: number[], u: number) => {
  const v = 1 - u;
  return [0, 1].map((j) => v * v * v * p0[j] + 3 * v * v * u * p1[j] + 3 * v * u * u * p2[j] + u * u * u * p3[j]);
};

// ------------------------------------------------------------------ 1. five tabs, one video, copy-paste chaos
const TABS: { id: PlatId; title: string; x: number; y: number; r: number }[] = [
  { id: "yt", title: "YouTube Studio", x: 480, y: 360, r: -3 },
  { id: "ig", title: "Instagram", x: 990, y: 320, r: 2 },
  { id: "li", title: "LinkedIn", x: 1460, y: 400, r: -2 },
  { id: "x", title: "X (Twitter)", x: 720, y: 610, r: 3 },
  { id: "th", title: "Threads", x: 1250, y: 630, r: -3 },
];
const MiniTab: React.FC<{ i: number; lt: number; at: number; still?: boolean }> = ({ i, lt, at, still }) => {
  const tb = TABS[i];
  const k = still ? 1 : k01(lt, at, 0.4);
  const cap = "Naya video out now!! Link in bio #reels #viral #ai #trending";
  return (
    <div style={{ ...center(tb.x, tb.y), transform: `rotate(${tb.r}deg) scale(${0.4 + 0.6 * back(k)})`, opacity: clamp(k * 3) }}>
      <Win w={560} h={330} title={tb.title}>
        <div style={{ padding: 22, display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <Plat id={tb.id} size={54} />
            <div style={{ flex: 1 }}>
              <div style={{ fontFamily: UI, fontWeight: 600, fontSize: 21, color: "#fff", marginBottom: 8 }}>Uploading final.mp4…</div>
              <Bar p={still ? 0.72 : k01(lt, at + 0.3, 3)} w={380} h={10} color={C.sky} />
            </div>
          </div>
          <div style={{ height: 120, borderRadius: 12, border: "2px dashed rgba(255,255,255,0.2)", padding: 14, fontFamily: UI, fontSize: 21, color: "#ddd", lineHeight: 1.35 }}>
            {still ? cap : typed(cap, lt, at + 0.5, 34)}{!still && lt > at + 0.5 && blink(lt) ? "|" : ""}
          </div>
        </div>
      </Win>
    </div>
  );
};
const Tabs: React.FC<SceneProps> = ({ lt, d, at }) => {
  const ts = TABS.map((_, i) => A(at, i, 0.2 + i * 0.9));
  const n = ts.filter((x) => lt >= x).length;
  const shake = clamp(lt / Math.max(1, d)) * 6;
  const path: [number, number, number, number?][] = [[0, 960, 1000]];
  ts.forEach((x, i) => path.push([x + 0.35, TABS[i].x + 120, TABS[i].y + 70, 1]));
  const keys = ts.map((x, i) => ({ at: x + 0.45, lbl: i % 2 ? "Ctrl + V" : "Ctrl + C", x: TABS[i].x + 200, y: TABS[i].y - 40 }));
  return (
    <div style={{ ...abs({ inset: 0 }), transform: `${drift(lt, d, 0.05).transform} translate(${(hash(Math.floor(lt * 14)) - 0.5) * shake}px, ${(hash(Math.floor(lt * 14) + 9) - 0.5) * shake}px)` }}>
      {TABS.map((_, i) => <MiniTab key={i} i={i} lt={lt} at={ts[i]} />)}
      {keys.map((kk, i) => {
        const k = k01(lt, kk.at, 0.9);
        if (k <= 0 || k >= 1) return null;
        return <div key={i} style={{ ...center(kk.x, kk.y - 60 * k), opacity: Math.sin(k * Math.PI), zIndex: 40 }}><Chip icon="link" color={C.yellow} size={28}>{kk.lbl}</Chip></div>;
      })}
      <Cursor lt={lt} path={path} />
      <div style={{ ...center(960, 110), ...rise(lt, 0.2) }}>
        <Chip icon="eye" color={C.red} size={30}>{`${n} TABS · 1 VIDEO`}</Chip>
      </div>
    </div>
  );
};

// ------------------------------------------------------------------ 2. copy-paste era glitches out
const GlitchOut: React.FC<SceneProps> = ({ lt, at }) => {
  const a0 = A(at, 0, 1.2);
  const g = k01(lt, a0 - 0.5, 0.5), fly = eio3(k01(lt, a0 + 0.05, 0.6));
  const j = Math.floor(lt * 30);
  const rgb = 4 + 14 * g;
  return (
    <>
      <div style={{ ...abs({ inset: 0 }), filter: `drop-shadow(${rgb}px 0 0 rgba(255,0,90,0.75)) drop-shadow(${-rgb}px 0 0 rgba(0,210,255,0.75))`,
        transform: `translateX(${(hash(j) - 0.5) * 40 * g}px) scale(${1 + 0.6 * fly})`, opacity: 1 - fly }}>
        {TABS.map((_, i) => <MiniTab key={i} i={i} lt={lt} at={0} still />)}
      </div>
      {g > 0 && fly < 1 ? Array.from({ length: 6 }, (_, b) => (
        <div key={b} style={abs({ left: 0, right: 0, top: hash(j * 5 + b) * 1080, height: 8 + hash(j + b) * 50, background: b % 2 ? C.pink : C.sky, opacity: 0.5 * g * (1 - fly), mixBlendMode: "screen" })} />
      )) : null}
      <div style={{ ...center(960, 400), textAlign: "center", ...pop(lt, a0 - 0.1, 0.4) }}>
        <div style={{ position: "relative", display: "inline-block", fontFamily: DISPLAY, fontSize: 170, color: "#fff", letterSpacing: 3, textShadow: "0 10px 40px rgba(0,0,0,0.6)" }}>
          COPY-PASTE
          <div style={abs({ left: -20, top: "52%", height: 18, width: `${eOut(k01(lt, a0 + 0.15, 0.3)) * 108}%`, background: C.red, borderRadius: 10, transform: "rotate(-4deg)", boxShadow: `0 0 30px ${C.red}` })} />
        </div>
        <div style={{ fontFamily: HEAVY, fontWeight: 800, fontSize: 48, color: C.sub, marginTop: -10 }}>wala zamana</div>
      </div>
      <div style={{ ...center(1300, 620), ...pop(lt, a0 + 0.35, 0.35, 2) }}><Stamp color={C.red} rot={-8} size={110}>KHATAM!</Stamp></div>
    </>
  );
};

// ------------------------------------------------------------------ 3. one Claude window, one prompt -> five SCHEDULED pills
const ONE: { id: PlatId; x: number; y: number }[] = [
  { id: "yt", x: 250, y: 220 }, { id: "ig", x: 250, y: 450 }, { id: "li", x: 250, y: 680 }, { id: "x", x: 1670, y: 320 }, { id: "th", x: 1670, y: 580 },
];
export const ClaudePanel: React.FC<{ lt: number; w: number; h: number; prompt: string; tType: number; tSend: number; reply?: string; tReply?: number; style?: React.CSSProperties; cps?: number; fs?: number }> = ({ lt, w, h, prompt, tType, tSend, reply, tReply = 99, style, cps = 26, fs = 30 }) => {
  const sent = lt >= tSend;
  const sk = eOut(k01(lt, tSend, 0.4));
  return (
    <div style={{ width: w, height: h, borderRadius: 26, background: C.cdark, border: `2px solid ${C.cline}`, boxShadow: `0 40px 90px rgba(0,0,0,0.6), 0 0 60px ${C.clay}22`, position: "relative", overflow: "hidden", ...style }}>
      <div style={abs({ left: 28, top: 22 })}><ClaudeHead t={lt} size={34} /></div>
      {!sent ? <div style={{ ...center(w / 2, h * 0.36), fontFamily: SERIF, fontSize: 46, color: C.ctext, whiteSpace: "nowrap", opacity: 0.9 }}>Aaj kya automate karein?</div> : null}
      {sent ? (
        <div style={abs({ right: 30, top: lerp(h - 150, 90, sk), maxWidth: w * 0.72, padding: "16px 22px", borderRadius: 18, background: C.cdark2, border: `1px solid ${C.cline}`, fontFamily: UI, fontSize: fs * 0.82, color: C.ctext, lineHeight: 1.4 })}>{prompt}</div>
      ) : null}
      {sent ? (
        <div style={abs({ left: 30, top: 230, right: 30, display: "flex", alignItems: "flex-start", gap: 16, opacity: k01(lt, tSend + 0.3, 0.3) })}>
          <Spark size={40} t={lt} breathe={lt < tReply ? 0.25 : 0.05} rot={lt < tReply ? lt * 90 : 0} />
          <div style={{ fontFamily: SERIF, fontSize: fs, color: C.ctext, lineHeight: 1.45 }}>{lt < tReply ? <span style={{ color: C.light }}>Working…</span> : typed(reply ?? "", lt, tReply, 40)}</div>
        </div>
      ) : null}
      <div style={abs({ left: 24, right: 24, bottom: 22, minHeight: 86, borderRadius: 20, background: "#30302C", border: `1.5px solid ${C.cline}`, padding: "18px 90px 18px 24px", boxSizing: "border-box",
        fontFamily: UI, fontSize: fs * 0.9, color: C.ctext, lineHeight: 1.35 })}>
        {sent ? <span style={{ color: "#8a877d" }}>Reply to Claude…</span> : <>{typed(prompt, lt, tType, cps)}{blink(lt) ? <span style={{ color: C.clay }}>|</span> : null}</>}
        <div style={abs({ right: 16, bottom: 14, width: 56, height: 56, borderRadius: 14, background: C.clay, display: "flex", alignItems: "center", justifyContent: "center", transform: `scale(${1 - 0.15 * Math.sin(k01(lt, tSend - 0.1, 0.25) * Math.PI)})` })}>
          <Icon name="upload" size={30} color="#fff" sw={2.6} />
        </div>
      </div>
    </div>
  );
};
const OnePrompt: React.FC<SceneProps> = ({ lt, d, at }) => {
  const t0 = A(at, 0, 0.3), ts = A(at, 1, 2.2), tp = A(at, 2, ts + 0.9);
  return (
    <div style={{ ...abs({ inset: 0 }), ...drift(lt, d, 0.04) }}>
      <div style={center(960, 440)}>
        <ClaudePanel lt={lt} w={1000} h={560} prompt="Is video ko saare platforms par schedule kar do" tType={t0} tSend={ts} reply="Done! 5 posts scheduled. Har platform ka caption alag likha hai." tReply={tp + 0.9} />
      </div>
      {ONE.map((o, i) => {
        const k = k01(lt, tp + i * 0.22, 0.5), e = eOut(k);
        if (k <= 0) return null;
        return (
          <div key={i} style={{ ...center(lerp(960, o.x, e), lerp(440, o.y, e)), opacity: clamp(k * 4), display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
            <Plat id={o.id} size={90} />
            <div style={{ transform: `scale(${back(k01(lt, tp + i * 0.22 + 0.25, 0.35))})`, padding: "8px 18px", borderRadius: 999, background: C.green, color: "#05170f", fontFamily: HEAVY, fontWeight: 900, fontSize: 22, display: "flex", alignItems: "center", gap: 8, boxShadow: `0 0 26px ${C.green}` }}>
              SCHEDULED <Icon name="check" size={22} color="#05170f" sw={3.2} />
            </div>
          </div>
        );
      })}
    </div>
  );
};

// ------------------------------------------------------------------ 4. idea research -> caption -> schedule -> analytics, all from one prompt
const STEPS4 = [
  { icon: "search", t: "Idea Research", s: "trends + hooks", c: C.sky },
  { icon: "doc", t: "Caption", s: "har platform ka alag", c: C.pink },
  { icon: "calendar", t: "Schedule", s: "sahi time par", c: C.orange },
  { icon: "chart", t: "Analytics", s: "kya chala, kya nahi", c: C.green },
];
const Pipeline: React.FC<SceneProps> = ({ lt, d, at }) => {
  const ts = STEPS4.map((_, i) => A(at, i, 0.3 + i * 0.8));
  const t1 = A(at, 4, ts[3] + 0.8);
  const xs = [300, 740, 1180, 1620];
  const sp = clamp((lt - ts[0]) / Math.max(0.5, ts[3] - ts[0]));
  return (
    <div style={{ ...abs({ inset: 0 }), ...drift(lt, d, 0.05) }}>
      <div style={abs({ left: xs[0], width: (xs[3] - xs[0]) * sp, top: 488, height: 6, borderRadius: 6, background: `linear-gradient(90deg, ${C.sky}, ${C.pink}, ${C.orange}, ${C.green})`, boxShadow: `0 0 20px ${C.pink}` })} />
      {lt > ts[0] && sp < 1 ? <div style={center(xs[0] + (xs[3] - xs[0]) * sp, 491)}><Spark size={60} t={lt} glow={18} rot={lt * 200} /></div> : null}
      {STEPS4.map((s, i) => (
        <div key={i} style={{ ...center(xs[i], 490), ...pop(lt, ts[i], 0.45) }}>
          <Glass glow={s.c} style={{ width: 350, height: 290, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 16 }}>
            <div style={{ width: 110, height: 110, borderRadius: 30, background: s.c + "22", border: `2px solid ${s.c}`, display: "flex", alignItems: "center", justifyContent: "center" }}><Icon name={s.icon} size={64} color={s.c} /></div>
            <div style={{ fontFamily: HEAVY, fontWeight: 800, fontSize: 36, color: "#fff" }}>{s.t}</div>
            <div style={{ fontFamily: HEAVY, fontWeight: 500, fontSize: 24, color: C.sub }}>{s.s}</div>
          </Glass>
          <div style={abs({ left: -18, top: -18, width: 46, height: 46, borderRadius: 46, background: s.c, color: C.dark, fontFamily: DISPLAY, fontSize: 30, display: "flex", alignItems: "center", justifyContent: "center" })}>{i + 1}</div>
        </div>
      ))}
      <div style={{ ...center(960, 200), ...pop(lt, t1, 0.45) }}>
        <div style={{ display: "flex", alignItems: "center", gap: 22, padding: "18px 40px", borderRadius: 999, background: "rgba(9,7,26,0.85)", border: `3px solid ${C.clay}`, boxShadow: `0 0 50px ${C.clay}77` }}>
          <Spark size={60} t={lt} breathe={0.08} />
          <span style={{ fontFamily: HEAVY, fontWeight: 900, fontSize: 52, color: "#fff" }}>SAB KUCH</span>
          <Marker p={k01(lt, t1 + 0.2, 0.3)} color={C.clay} ink="#fff" size={64}>1 PROMPT</Marker>
        </div>
      </div>
    </div>
  );
};

// ------------------------------------------------------------------ 5. title card
const ORBIT: PlatId[] = ["yt", "ig", "li", "x", "th", "fb", "tt", "pin"];
const Title: React.FC<SceneProps> = ({ lt, d, at }) => {
  const t1 = A(at, 0, d - 1.6);
  return (
    <div style={{ ...abs({ inset: 0 }), ...drift(lt, d, 0.06) }}>
      {ORBIT.map((id, i) => {
        const a = (i / ORBIT.length) * Math.PI * 2 + lt * 0.35;
        const x = 960 + Math.cos(a) * 760, y = 450 + Math.sin(a) * 300, z = (Math.sin(a) + 1) / 2;
        return <div key={id} style={{ ...center(x, y), opacity: 0.35 + 0.4 * z * k01(lt, 0.2 + i * 0.08, 0.4), transform: `scale(${0.7 + 0.4 * z})`, filter: `blur(${(1 - z) * 3}px)` }}><Plat id={id} size={90} /></div>;
      })}
      <div style={{ ...center(960, 430), opacity: 0.35 }}><Spark size={560} t={lt} rot={lt * 8} glow={40} /></div>
      <div style={{ ...center(960, 200), ...pop(lt, 0.15) }}><Chip icon="bolt" color={C.yellow} size={30}>2026 GUIDE</Chip></div>
      <div style={{ ...center(960, 300), ...rise(lt, 0.3), fontFamily: ISERIF, fontStyle: "italic", fontSize: 92, color: C.cream, whiteSpace: "nowrap" }}>Claude se</div>
      <div style={{ ...center(960, 420), ...rise(lt, 0.5), fontFamily: DISPLAY, fontSize: 120, color: "#fff", whiteSpace: "nowrap", letterSpacing: 2 }}>INSTAGRAM, YOUTUBE</div>
      <div style={{ ...center(960, 540), ...rise(lt, 0.7), fontFamily: DISPLAY, fontSize: 96, color: C.sub, whiteSpace: "nowrap", letterSpacing: 2 }}>& ALL SOCIALS</div>
      <div style={{ ...center(960, 680), ...pop(lt, 1.0, 0.45) }}><Marker p={k01(lt, 1.15, 0.35)} color={C.clay} ink="#fff" size={140}>AUTOMATE</Marker></div>
      <div style={{ ...center(960, 800), display: "flex", gap: 18, opacity: k01(lt, t1, 0.3) }}>
        {["1  Connect", "2  One-prompt publish", "3  Autopilot"].map((s, i) => <div key={i} style={pop(lt, t1 + i * 0.15)}><Chip color={[C.sky, C.pink, C.green][i]} size={24}>{s}</Chip></div>)}
      </div>
    </div>
  );
};

// ------------------------------------------------------------------ 6. how does Claude post directly?
const Question: React.FC<SceneProps> = ({ lt, d }) => (
  <div style={{ ...abs({ inset: 0 }), ...drift(lt, d, 0.05) }}>
    <div style={{ ...center(960, 160), ...rise(lt, 0.1), fontFamily: DISPLAY, fontSize: 84, color: "#fff", whiteSpace: "nowrap" }}>
      Claude seedhe <span style={{ color: C.yellow }}>POST</span> kaise karta hai?
    </div>
    <div style={{ ...center(470, 500), ...pop(lt, 0.3) }}>
      <div style={{ width: 250, height: 250, borderRadius: 250, background: C.cdark, border: `3px solid ${C.clay}`, display: "flex", alignItems: "center", justifyContent: "center", boxShadow: `0 0 80px ${C.clay}66` }}><Spark size={150} t={lt} breathe={0.07} /></div>
    </div>
    <svg width={W} height={1080} style={abs({ left: 0, top: 0 })}>
      {[380, 620].map((y, i) => <path key={i} d={`M 620 500 C 900 500, 1100 ${y}, 1330 ${y}`} fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth={5} strokeDasharray="14 16" strokeDashoffset={-lt * 60} opacity={k01(lt, 0.6, 0.4)} />)}
    </svg>
    <div style={{ ...center(1440, 380), ...pop(lt, 0.5) }}><Plat id="ig" size={140} label /></div>
    <div style={{ ...center(1440, 640), ...pop(lt, 0.65) }}><Plat id="yt" size={140} label /></div>
    <div style={{ ...center(960, 500 + Math.sin(lt * 5) * 14), ...pop(lt, 0.9, 0.5, 0.1), fontFamily: DISPLAY, fontSize: 280, color: C.yellow, textShadow: `0 0 60px ${C.yellow}88` }}>?</div>
  </div>
);

// ------------------------------------------------------------------ 7. MCP = Model Context Protocol
const Mcp: React.FC<SceneProps> = ({ lt, d, at }) => {
  const t0 = A(at, 0, 0.9), t1 = A(at, 1, 2.6);
  const ex = eio3(k01(lt, t0, 0.6));
  const words = ["Model", "Context", "Protocol"], cols = [500, 960, 1420];
  return (
    <div style={{ ...abs({ inset: 0 }), ...drift(lt, d, 0.04) }}>
      {"MCP".split("").map((ch, i) => (
        <div key={i} style={{ ...center(lerp(960 + (i - 1) * 230, cols[i], ex), lerp(450, 330, ex)), ...pop(lt, 0.1 + i * 0.12, 0.4), fontFamily: DISPLAY, fontSize: lerp(360, 220, ex),
          color: [C.clay, C.yellow, C.sky][i], textShadow: `0 0 60px ${[C.clay, C.yellow, C.sky][i]}77` }}>{ch}</div>
      ))}
      {words.map((w, i) => (
        <div key={i} style={{ ...center(cols[i], 520), fontFamily: HEAVY, fontWeight: 900, fontSize: 72, color: "#fff", opacity: k01(lt, t0 + 0.3 + i * 0.25, 0.2) }}>
          <span style={{ color: [C.clay, C.yellow, C.sky][i] }}>{w[0]}</span>{typed(w.slice(1), lt, t0 + 0.35 + i * 0.25, 18)}
        </div>
      ))}
      <div style={{ ...center(960, 700), ...pop(lt, t1, 0.45) }}>
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <span style={{ fontFamily: DISPLAY, fontSize: 80, color: C.sub }}>=</span>
          <Chip icon="plug" color={C.green} size={46}>ek PLUG / CONNECTOR</Chip>
        </div>
      </div>
    </div>
  );
};

// ------------------------------------------------------------------ 8. Claude <-> plug <-> platforms, "haath-pair"
const PLUGP: PlatId[] = ["ig", "yt", "li", "x"];
const Plug: React.FC<SceneProps> = ({ lt, d, at }) => {
  const tc = A(at, 0, 1.0), th = A(at, 1, 2.6), tl = A(at, 2, th + 0.8);
  const ck = eio3(k01(lt, tc - 0.6, 0.6)), on = lt >= tc;
  const hub = [1120, 470];
  const ys = [230, 390, 550, 710];
  const curves = ys.map((y) => [hub, [1300, hub[1]], [1330, y], [1500, y]]);
  const lbls = ["Video Upload", "Schedule", "Analytics padhna"];
  return (
    <div style={{ ...abs({ inset: 0 }), ...drift(lt, d, 0.04) }}>
      <svg width={W} height={1080} style={abs({ left: 0, top: 0 })}>
        <line x1={480} y1={470} x2={lerp(720, 870, ck)} y2={470} stroke={on ? C.clay : "#555"} strokeWidth={14} strokeLinecap="round" />
        {curves.map((c, i) => <path key={i} d={`M ${c[0][0]} ${c[0][1]} C ${c[1][0]} ${c[1][1]}, ${c[2][0]} ${c[2][1]}, ${c[3][0]} ${c[3][1]}`} fill="none" stroke={on ? C.clay : "#555"} strokeWidth={10} strokeLinecap="round" opacity={0.9} />)}
        {on ? curves.flatMap((c, i) => [0, 0.5].map((o) => {
          const u = ((lt - tc) * 0.7 + o + i * 0.13) % 1;
          const [x, y] = bez(c[0], c[1], c[2], c[3], u);
          return <circle key={`${i}${o}`} cx={x} cy={y} r={11} fill={C.yellow} style={{ filter: `drop-shadow(0 0 10px ${C.yellow})` }} />;
        })) : null}
      </svg>
      <div style={{ ...center(380, 470), ...pop(lt, 0.1) }}>
        <div style={{ width: 230, height: 230, borderRadius: 230, background: C.cdark, border: `3px solid ${C.clay}`, display: "flex", alignItems: "center", justifyContent: "center", boxShadow: `0 0 ${on ? 90 : 30}px ${C.clay}88` }}><Spark size={140} t={lt} breathe={0.06} /></div>
      </div>
      {/* plug: male half slides into the socket */}
      <div style={{ ...center(lerp(760, 905, ck), 470) }}>
        <svg width={150} height={130} viewBox="0 0 150 130"><rect x={0} y={15} width={95} height={100} rx={22} fill="#e8e4da" /><rect x={95} y={35} width={44} height={14} rx={5} fill="#c9c3b3" /><rect x={95} y={81} width={44} height={14} rx={5} fill="#c9c3b3" /></svg>
      </div>
      <div style={center(1050, 470)}>
        <svg width={150} height={150} viewBox="0 0 150 150"><rect x={10} y={10} width={130} height={130} rx={30} fill="#2a2638" stroke={on ? C.clay : "#666"} strokeWidth={6} /><rect x={30} y={47} width={26} height={16} rx={4} fill="#000" /><rect x={30} y={87} width={26} height={16} rx={4} fill="#000" /></svg>
      </div>
      {on && lt < tc + 0.5 ? <div style={{ ...center(975, 470), width: 300 * k01(lt, tc, 0.5), height: 300 * k01(lt, tc, 0.5), borderRadius: 999, border: `8px solid ${C.yellow}`, opacity: 1 - k01(lt, tc, 0.5) }} /> : null}
      {PLUGP.map((id, i) => <div key={id} style={{ ...center(1580, ys[i]), ...pop(lt, 0.2 + i * 0.1) }}><Plat id={id} size={110} /></div>)}
      {lbls.map((l, i) => <div key={l} style={{ ...center(1300, [300, 470, 640][i]), ...pop(lt, tl + i * 0.35) }}><Chip icon={["upload", "calendar", "chart"][i]} color={C.yellow} size={24}>{l}</Chip></div>)}
      <div style={{ ...center(700, 200), ...pop(lt, th, 0.45) }}>
        <div style={{ fontFamily: DISPLAY, fontSize: 76, color: "#fff", whiteSpace: "nowrap" }}>Claude ke <Marker p={k01(lt, th + 0.2, 0.3)} size={84}>HAATH-PAIR</Marker></div>
      </div>
    </div>
  );
};

// ------------------------------------------------------------------ 9. before vs now
const OldNew: React.FC<SceneProps> = ({ lt, at }) => {
  const tr = A(at, 0, 2.5);
  const cs = [1, 2, 3].map((i) => A(at, i, tr + 0.6 + i * 0.5));
  const dim = k01(lt, tr, 0.5);
  const rows = [{ i: "upload", t: "Video Upload" }, { i: "calendar", t: "Sahi time par Schedule" }, { i: "chart", t: "Analytics data padhna" }];
  return (
    <>
      <div style={{ ...abs({ left: 70, top: 120, width: 830, height: 680 }), filter: `grayscale(${dim}) brightness(${1 - 0.35 * dim})`, ...rise(lt, 0.1) }}>
        <Glass style={{ width: "100%", height: "100%", padding: 40, boxSizing: "border-box", display: "flex", flexDirection: "column", gap: 26 }}>
          <div style={{ fontFamily: DISPLAY, fontSize: 64, color: C.sub, letterSpacing: 2 }}>PEHLE</div>
          <div style={{ display: "flex", alignItems: "center", gap: 18, padding: 22, borderRadius: 18, background: C.cdark, ...rise(lt, 0.4) }}>
            <Spark size={46} t={lt} />
            <div style={{ fontFamily: SERIF, fontSize: 30, color: C.ctext }}>“Ye raha aapka caption…”</div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 16, ...rise(lt, 0.8) }}>
            <Icon name="user" size={50} color="#fff" />
            <div style={{ fontFamily: HEAVY, fontWeight: 700, fontSize: 32, color: "#fff" }}>Aap: copy karo, 5 tabs kholo…</div>
          </div>
          <div style={{ display: "flex", gap: 14, ...rise(lt, 1.0) }}>{(["yt", "ig", "li", "x", "th"] as PlatId[]).map((id) => <Plat key={id} id={id} size={70} />)}</div>
          <div style={{ marginTop: 10, ...pop(lt, 1.4) }}><Stamp color={C.red} rot={-4} size={58}>SAB KUCH MANUAL ✗</Stamp></div>
        </Glass>
      </div>
      <div style={{ ...abs({ left: 1020, top: 120, width: 830, height: 680 }), ...rise(lt, tr, 0.5, 60) }}>
        <Glass glow={C.clay} style={{ width: "100%", height: "100%", padding: 40, boxSizing: "border-box", display: "flex", flexDirection: "column", gap: 26 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
            <div style={{ fontFamily: DISPLAY, fontSize: 64, color: "#fff", letterSpacing: 2 }}>AB</div>
            <Chip icon="plug" color={C.clay} size={26}>MCP ke saath</Chip>
          </div>
          {rows.map((r, i) => (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: 22, padding: "22px 26px", borderRadius: 20, background: "rgba(255,255,255,0.06)", border: `2px solid ${lt > cs[i] ? C.green : C.line}`, ...rise(lt, cs[i] - 0.3) }}>
              <Icon name={r.i} size={52} color={C.yellow} />
              <div style={{ flex: 1, fontFamily: HEAVY, fontWeight: 800, fontSize: 36, color: "#fff" }}>{r.t}</div>
              <Check p={k01(lt, cs[i], 0.4)} size={54} />
            </div>
          ))}
          <div style={{ fontFamily: HEAVY, fontWeight: 600, fontSize: 28, color: C.sub, ...rise(lt, cs[2] + 0.4) }}>Claude khud karta hai, aap sirf check karo.</div>
        </Glass>
      </div>
    </>
  );
};

// ------------------------------------------------------------------ 10. which reel did best last week
const BARS = [34, 19, 27, 92, 41, 30, 55], DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const Analytics: React.FC<SceneProps> = ({ lt, d, at }) => {
  const t0 = A(at, 0, 0.3), t1 = A(at, 1, 1.6), t2 = A(at, 2, 2.4);
  const scan = k01(lt, t0, 1.6);
  return (
    <div style={{ ...abs({ inset: 0 }), ...drift(lt, d, 0.04, -40) }}>
      <div style={{ ...abs({ left: 110, top: 120 }), ...rise(lt, 0.05) }}>
        <Glass style={{ width: 1120, height: 660, padding: "34px 44px", boxSizing: "border-box", position: "relative" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <Icon name="chart" size={46} color={C.sky} />
            <div style={{ fontFamily: HEAVY, fontWeight: 800, fontSize: 38, color: "#fff" }}>Pichle 7 din · Reels</div>
            <div style={{ marginLeft: "auto", fontFamily: UI, fontSize: 20, color: C.dim, border: `1px solid ${C.line}`, padding: "4px 12px", borderRadius: 8 }}>demo data</div>
          </div>
          <div style={abs({ left: 60, right: 60, bottom: 70, height: 430, display: "flex", alignItems: "flex-end", justifyContent: "space-between" })}>
            {BARS.map((b, i) => {
              const g = eOut(k01(lt, t0 + i * 0.1, 0.6)), top = i === 3;
              const glow = top && lt > t1;
              return (
                <div key={i} style={{ width: 96, display: "flex", flexDirection: "column", alignItems: "center", gap: 10, position: "relative" }}>
                  {glow ? <div style={{ ...abs({ top: -120, left: "50%" }), transform: `translateX(-50%) scale(${back(k01(lt, t1, 0.4))})`, display: "flex", flexDirection: "column", alignItems: "center" }}>
                    <Icon name="fire" size={56} color={C.orange} />
                    <div style={{ fontFamily: HEAVY, fontWeight: 900, fontSize: 30, color: C.yellow, whiteSpace: "nowrap" }}>48.2K views</div>
                  </div> : null}
                  <div style={{ width: 96, height: 400 * (b / 100) * g, borderRadius: 14, background: top ? `linear-gradient(180deg, ${C.yellow}, ${C.orange})` : "rgba(255,255,255,0.22)", boxShadow: glow ? `0 0 40px ${C.orange}` : undefined }} />
                  <div style={{ fontFamily: UI, fontWeight: 600, fontSize: 22, color: top ? C.yellow : C.sub }}>{DAYS[i]}</div>
                </div>
              );
            })}
          </div>
          {scan > 0 && scan < 1 ? <div style={abs({ left: 40 + scan * 1020, top: 90, bottom: 40, width: 4, background: C.clay, boxShadow: `0 0 30px 8px ${C.clay}88` })} /> : null}
        </Glass>
      </div>
      <div style={{ ...abs({ left: 1290, top: 250, width: 540 }), ...rise(lt, t2 - 0.2) }}>
        <div style={{ padding: 30, borderRadius: 26, background: C.cdark, border: `2px solid ${C.cline}`, boxShadow: "0 30px 60px rgba(0,0,0,0.5)" }}>
          <ClaudeHead t={lt} size={34} />
          <div style={{ marginTop: 18, fontFamily: SERIF, fontSize: 32, color: C.ctext, lineHeight: 1.45 }}>{typed("Thursday wali Reel sabse zyada chali: baaki se 2-3x views. Uska hook strong tha, agli reels mein wahi style try karo.", lt, t2, 34)}</div>
        </div>
      </div>
    </div>
  );
};

export const SCENES_A: Record<string, Def> = {
  tabs: { C: Tabs, sfx: (at) => [0, 1, 2, 3, 4].flatMap((i) => [{ at: A(at, i, 0.2 + i * 0.9), f: "pop", vol: 0.22 }, { at: A(at, i, 0.2 + i * 0.9) + 0.35, f: "click", vol: 0.3 }, { at: A(at, i, 0.2 + i * 0.9) + 0.5, f: "typing", vol: 0.16, dur: 0.6 }]), tint: C.red, tint2: C.violet },
  glitchout: { C: GlitchOut, sfx: (at) => [{ at: A(at, 0, 1.2) - 0.45, f: "glitch", vol: 0.34 }, { at: A(at, 0, 1.2) + 0.15, f: "punch-hit", vol: 0.3 }, { at: A(at, 0, 1.2) + 0.38, f: "boom-hit", vol: 0.22 }], tint: C.red },
  oneprompt: { C: OnePrompt, sfx: (at) => [{ at: A(at, 0, 0.3), f: "typing", vol: 0.2, dur: Math.max(0.5, A(at, 1, 2.2) - A(at, 0, 0.3) - 0.2) }, { at: A(at, 1, 2.2), f: "click", vol: 0.35 }, ...[0, 1, 2, 3, 4].map((i) => ({ at: A(at, 2, A(at, 1, 2.2) + 0.9) + i * 0.22 + 0.25, f: "ding", vol: 0.16 }))], tint: C.clay, tint2: C.violet },
  pipeline: { C: Pipeline, sfx: (at) => [...[0, 1, 2, 3].map((i) => ({ at: A(at, i, 0.3 + i * 0.8), f: "pop", vol: 0.25 })), { at: A(at, 4, 3.5), f: "sparkle", vol: 0.3 }] },
  title: { C: Title, sfx: () => [{ at: 0.1, f: "boom-hit", vol: 0.22 }, { at: 1.0, f: "sparkle", vol: 0.3 }], tint: C.clay, tint2: C.violet },
  question: { C: Question, sfx: () => [{ at: 0.9, f: "pop", vol: 0.3 }] },
  mcp: { C: Mcp, sfx: (at) => [{ at: 0.1, f: "punch-hit", vol: 0.2 }, { at: A(at, 0, 0.9), f: "whoosh-soft", vol: 0.3 }, { at: A(at, 1, 2.6), f: "plug", vol: 0.4 }], tint: C.sky },
  plug: { C: Plug, sfx: (at) => [{ at: A(at, 0, 1.0) - 0.05, f: "plug", vol: 0.45 }, { at: A(at, 0, 1.0), f: "pop", vol: 0.3 }, { at: A(at, 1, 2.6), f: "sparkle", vol: 0.25 }, ...[0, 1, 2].map((i) => ({ at: A(at, 2, A(at, 1, 2.6) + 0.8) + i * 0.35, f: "pop", vol: 0.18 }))], tint: C.clay },
  oldnew: { C: OldNew, sfx: (at) => [{ at: 1.4, f: "punch-hit", vol: 0.18 }, { at: A(at, 0, 2.5), f: "whoosh-soft", vol: 0.3 }, ...[1, 2, 3].map((i) => ({ at: A(at, i, A(at, 0, 2.5) + 0.6 + i * 0.5), f: "confirm", vol: 0.3 }))] },
  analytics: { C: Analytics, sfx: (at) => [{ at: A(at, 1, 1.6), f: "ding", vol: 0.25 }, { at: A(at, 2, 2.4), f: "typing", vol: 0.12, dur: 1.5 }], tint: C.sky, tint2: C.orange },
};
export { Cross, Spinner };
