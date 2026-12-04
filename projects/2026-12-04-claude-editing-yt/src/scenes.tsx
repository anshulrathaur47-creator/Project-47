import React from "react";
import { AbsoluteFill } from "remotion";
import { Badge, Bg, C, Chip, Clip, Cursor, Emoji, Glass, Headline, MONO, SANS, SERIF, Terminal, TLine, Timeline, Wave, WinBar, back, clamp, lerp, out3, popIn, rng, seg, typed } from "./ui";

// Each scene gets local time t (s), its duration d and beat times b (local seconds, from the voice-over).
export type SP = { t: number; d: number; b: number[]; p?: Record<string, unknown> };
const B = (b: number[], i: number, f = 999) => (b[i] ?? f);
const popX = (t: number, at: number, pre: string) => { const q = popIn(t, at); return { ...q, transform: `${pre} ${q.transform}` }; };
const drift = (t: number, d: number, s = 0.04) => ({ transform: `scale(${1 + s * (t / Math.max(1, d))})` });

// ------------------------------------------------------------------ 1. hook: messy timeline vs one prompt
export const HookSplit: React.FC<SP> = ({ t, d, b }) => {
  // beats: 0 reveal the new way, 1 result, 2-4 pain points, 5 "zamana badalne wala hai"
  const r0 = B(b, 0, 9), res = Math.max(B(b, 1, r0 + 2), r0 + 2.6);
  const rv = seg(t, r0 - 0.5, r0 + 0.3), wipe = seg(t, res, res + 0.6), old = B(b, 5, 99);
  return (
    <AbsoluteFill style={drift(t, d)}>
      <Bg t={t} hue={t < r0 ? "red" : "orange"} />
      <div style={{ position: "absolute", left: lerp(550, 70, rv), top: lerp(150, 120, rv), transform: `scale(${lerp(1.18, 1, rv)})`, transformOrigin: "50% 0", ...(t < 1 ? popIn(t, 0.1) : {}) }}>
        <Chip text="😩  Purana tarika" color={C.red} />
        <div style={{ marginTop: 26, transform: `rotate(${-1.5 + 0.8 * Math.sin(t * 9) * (1 - rv)}deg)`, filter: t > old ? `grayscale(${seg(t, old, old + 0.5) * 0.8})` : undefined }}><Timeline t={t} w={820} h={430} mess={1} play={(t * 0.07) % 1} /></div>
        <div style={{ display: "flex", gap: 18, marginTop: 24 }}>{["Premiere Pro", "After Effects", "DaVinci"].map((x, i) => <div key={x} style={popIn(t, 0.6 + i * 0.25)}><Chip text={x} color={C.red} size={22} /></div>)}</div>
        <div style={{ display: "flex", gap: 16, marginTop: 16, alignItems: "center" }}>
          <div style={{ fontFamily: MONO, fontSize: 30, color: C.red, marginRight: 10 }}>⏱ {String(3 + Math.floor(t * 0.7) % 6).padStart(2, "0")}:{String(Math.floor(t * 37) % 60).padStart(2, "0")}:{String(Math.floor(t * 211) % 60).padStart(2, "0")}</div>
          {[["✂️ cuts", 2], ["🔇 silence", 3], ["⌨️ ek-ek caption", 4]].map(([x, k]) => <div key={x as string} style={popIn(t, B(b, k as number, 3))}><Chip text={x as string} color={C.amber} size={20} /></div>)}
        </div>
        {t > old ? <div style={{ position: "absolute", left: 170, top: 210, transform: `rotate(-10deg) scale(${back(t, old, old + 0.35, 2.2)})`, border: `8px solid ${C.red}`, borderRadius: 18, padding: "4px 30px", fontFamily: SANS, fontWeight: 900, fontSize: 90, color: C.red, background: "rgba(10,0,0,0.65)" }}>OUTDATED</div> : null}
      </div>
      {t >= r0 - 0.2 ? <>
        <div style={{ position: "absolute", left: 930, top: 120, width: 4, height: 840 * out3(t, r0, r0 + 0.5), background: `linear-gradient(${C.red}, ${C.orange})`, opacity: 0.6 }} />
        <div style={{ position: "absolute", left: 892, top: 480, ...popIn(t, r0 + 0.2) }}><div style={{ width: 80, height: 80, borderRadius: 80, background: "#111", border: `3px solid ${C.orange}`, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: SANS, fontWeight: 900, fontSize: 30, color: C.orange }}>VS</div></div>
        <div style={{ position: "absolute", left: 1010, top: 120, ...popIn(t, r0) }}><Chip text="⚡  Naya tarika: sirf text" color={C.green} /></div>
        <div style={popIn(t, r0 + 0.1)}><Terminal t={t} x={1010} y={200} w={840} h={300} title="claude" glow={C.orange} lines={[[r0 + 0.3, "meri raw video edit kar do: silence hatao, captions lagao, zoom daalo"], [res, "✓ 42 cuts · captions · zooms · title card", "ok"], [res + 0.4, "✓ exported final.mp4", "ok"]]} size={24} /></div>
        <div style={{ position: "absolute", left: 1010, top: 530, opacity: wipe, transform: `scale(${lerp(0.85, 1, out3(t, res, res + 0.6))})`, transformOrigin: "0 0" }}>
          <Clip src="clips/doc.mp4" w={840} h={420} style={{ border: `3px solid ${C.green}`, boxShadow: `0 0 60px ${C.green}44` }} />
          <div style={{ position: "absolute", right: 18, top: 18 }}><Chip text="✅ Final MP4" color={C.green} size={22} /></div>
        </div>
      </> : null}
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ recap + freebies before the CTA
export const Recap: React.FC<SP> = ({ t, d, b }) => (
  <AbsoluteFill style={drift(t, d, 0.03)}>
    <Bg t={t} hue="green" />
    <div style={{ position: "absolute", left: 120, top: 130 }}>
      <div style={{ fontFamily: SERIF, fontStyle: "italic", fontWeight: 700, fontSize: 52, color: C.yellow, ...popIn(t, 0.1) }}>Ye tha</div>
      <div style={{ fontFamily: SANS, fontWeight: 900, fontSize: 100, lineHeight: 1.02, color: C.text, ...popIn(t, 0.3) }}>A-to-Z<br /><span style={{ color: C.green }}>guide ✓</span></div>
      <div style={{ marginTop: 40, display: "flex", flexWrap: "wrap", gap: 14, width: 760 }}>{["Setup", "Silence cut", "Captions", "Zooms", "Sound", "Skill", "Render"].map((x, i) => <div key={x} style={popIn(t, 0.8 + i * 0.18)}><Chip text={`✓ ${x}`} color={C.green} size={26} /></div>)}</div>
    </div>
    <div style={{ position: "absolute", left: 1060, top: 150, ...popX(t, B(b, 0, 4) - 0.6, "perspective(1400px) rotateY(-10deg)") }}>
      <Glass x={0} y={0} w={720} h={540} glow={C.yellow} style={{ position: "relative", padding: 40, boxSizing: "border-box" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}><Emoji e="🎁" s={90} /><div><div style={{ fontFamily: SANS, fontWeight: 900, fontSize: 56, color: C.yellow }}>FREE</div><div style={{ fontFamily: SANS, fontWeight: 700, fontSize: 26, color: C.dim }}>is video ka poora kit</div></div></div>
        {[["📝", "Saare exact prompts"], ["💻", "Terminal commands"], ["🧠", "Claude editing skill template"]].map(([e, x], i) => (
          <div key={x} style={{ marginTop: 34, display: "flex", alignItems: "center", gap: 20, ...popIn(t, B(b, i, 5 + i)) }}><Emoji e={e} s={50} /><div style={{ fontFamily: SANS, fontWeight: 800, fontSize: 34, color: C.text }}>{x}</div><div style={{ marginLeft: "auto", fontFamily: SANS, fontWeight: 900, fontSize: 34, color: C.green }}>✓</div></div>
        ))}
      </Glass>
    </div>
  </AbsoluteFill>
);

// ------------------------------------------------------------------ 2. what Claude can do: chips orbit a playing edit
const CAPS: [string, string][] = [["✂️", "Silence & galat takes"], ["💬", "Word-by-word captions"], ["🔍", "Smooth zooms"], ["🎬", "Animated title cards"], ["📦", "Final MP4 export"]];
export const Capabilities: React.FC<SP> = ({ t, d, b }) => (
  <AbsoluteFill style={drift(t, d)}>
    <Bg t={t} hue="orange" />
    <div style={{ position: "absolute", left: 640, top: 150, display: "flex", gap: 24, ...popX(t, 0.1, `perspective(1400px) rotateY(${-8 + 4 * Math.sin(t * 0.4)}deg)`) }}>
      <Clip src="clips/takla-lakha-3d.mp4" w={300} h={533} style={{ border: `3px solid ${C.orange}`, boxShadow: `0 0 80px ${C.orange}55`, display: "inline-block" }} />
      <Clip src="clips/dora-story-3d.mp4" w={300} h={533} style={{ border: `3px solid ${C.violet}`, boxShadow: `0 0 80px ${C.violet}55` }} />
    </div>
    {CAPS.map(([e, txt], i) => {
      const at = B(b, i, 1 + i * 1.6); const left = i % 2 === 0; const y = 140 + i * 140;
      return <div key={txt} style={{ position: "absolute", [left ? "left" : "right"]: 125, top: y, ...popIn(t, at) } as React.CSSProperties}>
        <Glass x={0} y={0} w={500} h={110} glow={i % 2 ? C.violet : C.orange} style={{ position: "relative", display: "flex", alignItems: "center", gap: 22, padding: "0 28px" }}>
          <Emoji e={e} s={52} /><div style={{ fontFamily: SANS, fontWeight: 800, fontSize: 32, color: C.text }}>{txt}</div>
          <div style={{ marginLeft: "auto", fontFamily: SANS, fontWeight: 900, fontSize: 30, color: C.green, opacity: clamp((t - at - 0.4) / 0.2) }}>✓</div>
        </Glass>
      </div>;
    })}
    <div style={{ position: "absolute", left: 0, right: 0, top: 850 }}><Headline t={t} at={B(b, 5, 9)} text="Ye sab *Claude* karega" size={64} /></div>
  </AbsoluteFill>
);

// ------------------------------------------------------------------ 3. big title card
export const Title: React.FC<SP> = ({ t, d, b }) => {
  const sweep = ((t * 0.5) % 1.6) - 0.3;
  return (
    <AbsoluteFill style={drift(t, d, 0.05)}>
      <Bg t={t} hue="orange" />
      <div style={{ position: "absolute", left: 0, right: 0, top: 250, textAlign: "center", ...popIn(t, 0.1) }}><Chip text="2026 · COMPLETE A-TO-Z GUIDE" color={C.orange} size={28} /></div>
      <div style={{ position: "absolute", left: 0, right: 0, top: 350, transform: `perspective(1200px) rotateX(${lerp(40, 0, out3(t, 0.2, 1.0))}deg)` }}>
        <div style={{ textAlign: "center", fontFamily: SANS, fontWeight: 900, fontSize: 150, lineHeight: 1, letterSpacing: -4, color: C.text, opacity: clamp(t / 0.3) }}>Claude se</div>
        <div style={{ textAlign: "center", fontFamily: SANS, fontWeight: 900, fontSize: 190, lineHeight: 1.05, letterSpacing: -6, background: `linear-gradient(100deg, ${C.orange} ${sweep * 100 - 20}%, #fff ${sweep * 100}%, ${C.amber} ${sweep * 100 + 20}%)`, WebkitBackgroundClip: "text", color: "transparent", transform: `scale(${back(t, 0.35, 1.0)})` }}>VIDEO EDITING</div>
        <div style={{ textAlign: "center", fontFamily: SERIF, fontStyle: "italic", fontWeight: 700, fontSize: 64, color: C.yellow, opacity: clamp((t - 1.0) / 0.4) }}>kaise karein</div>
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, top: 870, display: "flex", justifyContent: "center", gap: 20 }}>{["Setup", "Silence cut", "Captions", "Sound", "Export"].map((x, i) => <div key={x} style={popIn(t, B(b, 0, 1.6) + i * 0.15)}><Chip text={x} color={[C.cyan, C.orange, C.yellow, C.violet, C.green][i]} size={24} /></div>)}</div>
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ 4. the myth: upload in chat → no
export const Myth: React.FC<SP> = ({ t, d, b }) => {
  const no = B(b, 0, 2.5); const stamp = back(t, no, no + 0.35, 2.4);
  return (
    <AbsoluteFill style={drift(t, d)}>
      <Bg t={t} hue="red" grid={false} />
      <Glass x={460} y={140} w={1000} h={640} glow={C.cyan}>
        <WinBar title="chat" />
        <div style={{ padding: 40, display: "flex", flexDirection: "column", gap: 26 }}>
          <div style={{ alignSelf: "flex-end", ...popIn(t, 0.3) }}><div style={{ background: `${C.cyan}22`, border: `1.5px solid ${C.cyan}77`, borderRadius: 22, padding: "18px 26px", fontFamily: SANS, fontWeight: 700, fontSize: 30, color: C.text }}>📎 my_video.mp4 <span style={{ color: C.dim }}>(2.4 GB)</span></div></div>
          <div style={{ alignSelf: "flex-end", ...popIn(t, 0.9) }}><div style={{ background: `${C.cyan}22`, border: `1.5px solid ${C.cyan}77`, borderRadius: 22, padding: "18px 26px", fontFamily: SANS, fontWeight: 700, fontSize: 30, color: C.text }}>Isko edit karke de do 🙏</div></div>
          <div style={{ alignSelf: "flex-start", ...popIn(t, 1.6) }}><div style={{ background: "rgba(255,255,255,0.06)", borderRadius: 22, padding: "18px 26px", fontFamily: MONO, fontSize: 28, color: C.dim }}>{".".repeat(1 + (Math.floor(t * 3) % 3))}</div></div>
        </div>
      </Glass>
      <div style={{ position: "absolute", left: 660, top: 330, transform: `rotate(-12deg) scale(${stamp})`, opacity: clamp((t - no) / 0.1), border: `10px solid ${C.red}`, borderRadius: 24, padding: "10px 40px", fontFamily: SANS, fontWeight: 900, fontSize: 130, color: C.red, background: "rgba(10,0,0,0.6)" }}>AISE NAHI</div>
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ 5. the four real ways
const WAYS: { n: string; t: string; s: string; c: string; e: string }[] = [
  { n: "1", t: "Claude Code + FFmpeg", s: "video-use · cuts & joins", c: C.cyan, e: "✂️" },
  { n: "2", t: "Claude Code + Remotion", s: "React se motion graphics", c: C.orange, e: "⚛️" },
  { n: "3", t: "Premiere / MCP plugins", s: "timeline ke andar AI", c: C.violet, e: "🎞️" },
  { n: "4", t: "Claude Motion", s: "text → animated explainer", c: C.green, e: "📊" },
];
const WayMini: React.FC<{ i: number; t: number; on: number }> = ({ i, t, on }) => {
  if (i === 0) return <Wave w={360} h={90} t={t} seed={4} gaps={[[0.25, 0.38], [0.62, 0.72]]} mark={on} cut={seg(t % 4, 1.5, 2.3) * on} />;
  if (i === 1) return <div style={{ fontFamily: MONO, fontSize: 17, color: C.dim, lineHeight: 1.5 }}><span style={{ color: C.violet }}>const</span> <span style={{ color: C.cyan }}>scale</span> = interpolate(<br />&nbsp;&nbsp;frame, [0, <span style={{ color: C.amber }}>30</span>], [<span style={{ color: C.amber }}>1</span>, <span style={{ color: C.amber }}>1.08</span>]);<div style={{ display: "inline-block", marginLeft: 20, width: 40, height: 40, borderRadius: 8, background: C.orange, transform: `scale(${1 + 0.25 * Math.abs(Math.sin(t * 2))}) rotate(${t * 60}deg)`, verticalAlign: "middle" }} /></div>;
  if (i === 2) return <Timeline t={t} w={360} h={110} mess={0.6} seed={9} disabled={on > 0.5 ? [2, 5, 9, 14] : []} play={(t * 0.12) % 1} />;
  return <div style={{ display: "flex", alignItems: "flex-end", gap: 12, height: 100 }}>{[0.4, 0.7, 0.55, 0.9, 0.65].map((v, k) => <div key={k} style={{ width: 46, height: 100 * v * out3(t % 5, 0.2 + k * 0.1, 0.8 + k * 0.1), borderRadius: 8, background: `linear-gradient(${C.green}, ${C.cyan})` }} />)}</div>;
};
export const FourWays: React.FC<SP> = ({ t, d, b }) => {
  const act = [0, 1, 2, 3].reduce((a, i) => (t >= B(b, i) ? i : a), -1);
  const pick = B(b, 4); const chosen = t >= pick;
  return (
    <AbsoluteFill style={drift(t, d, 0.03)}>
      <Bg t={t} hue="violet" />
      <div style={{ position: "absolute", left: 0, right: 0, top: 100 }}><Headline t={t} at={0.1} text="Claude se editing ke *4* real tarike" size={60} /></div>
      {WAYS.map((w, i) => {
        const col = i % 2, row = Math.floor(i / 2); const isOn = act === i && !chosen; const isPick = chosen && (i === 0 || i === 1);
        const k = isOn ? 1 : 0; const dim = (act >= 0 && !isOn && !chosen) || (chosen && !isPick) ? 0.4 : 1;
        return (
          <div key={w.n} style={{ position: "absolute", left: 160 + col * 820, top: 240 + row * 365, opacity: dim, transform: `scale(${1 + 0.04 * k + (isPick ? 0.03 : 0)})`, transition: "none", ...(t < 1.2 ? popIn(t, 0.3 + i * 0.18) : {}) }}>
            <Glass x={0} y={0} w={780} h={340} glow={isOn || isPick ? w.c : undefined} style={{ position: "relative", padding: 34, boxSizing: "border-box" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 22 }}><Badge n={w.n} color={w.c} size={74} /><div><div style={{ fontFamily: SANS, fontWeight: 900, fontSize: 40, color: C.text }}>{w.t}</div><div style={{ fontFamily: SANS, fontWeight: 700, fontSize: 24, color: C.dim }}>{w.s}</div></div><Emoji e={w.e} s={54} style={{ marginLeft: "auto" }} /></div>
              <div style={{ marginTop: 34 }}><WayMini i={i} t={t} on={isOn ? seg(t, B(b, i), B(b, i) + 0.5) : 0} /></div>
            </Glass>
            {isPick ? <div style={{ position: "absolute", right: -20, top: -24, transform: `rotate(8deg) scale(${back(t, pick, pick + 0.4)})` }}><Chip text="✓ Aaj yahi seekhenge" color={C.green} size={24} style={{ background: "#0d2a1a" }} /></div> : null}
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ 6. chosen workflow pipeline + 5x gauge
export const Pipeline: React.FC<SP> = ({ t, d, b }) => {
  const nodes: [string, string, string][] = [["🧠", "Claude Code", C.orange], ["✂️", "FFmpeg", C.cyan], ["⚛️", "Remotion", C.violet], ["🎬", "final.mp4", C.green]];
  const g = out3(t, B(b, 2, 3), B(b, 2, 3) + 1.4);
  return (
    <AbsoluteFill style={drift(t, d)}>
      <Bg t={t} hue="cyan" />
      {nodes.map(([e, n, c], i) => (
        <div key={n} style={{ position: "absolute", left: 150 + i * 430, top: 260, ...popIn(t, 0.2 + i * 0.35) }}>
          <Glass x={0} y={0} w={300} h={260} glow={c} style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 18 }}><Emoji e={e} s={90} /><div style={{ fontFamily: SANS, fontWeight: 900, fontSize: 34, color: C.text }}>{n}</div></Glass>
          {i < 3 ? <div style={{ position: "absolute", left: 310, top: 120, width: 110, height: 6, borderRadius: 6, background: `${c}44`, overflow: "hidden" }}><div style={{ position: "absolute", left: `${((t * 1.4 + i * 0.3) % 1) * 140 - 40}%`, width: "40%", height: 6, background: c, boxShadow: `0 0 12px ${c}` }} /></div> : null}
        </div>
      ))}
      <div style={{ position: "absolute", left: 0, right: 0, top: 600, display: "flex", justifyContent: "center", gap: 30 }}>{["Full control", "YouTube + Reels", "5x fast editing"].map((x, i) => <div key={x} style={popIn(t, B(b, i, 3 + i * 0.3))}><Chip text={x} color={[C.cyan, C.violet, C.green][i]} size={28} /></div>)}</div>
      <div style={{ position: "absolute", left: 760, top: 720, width: 400, height: 220, opacity: clamp((t - B(b, 2, 3)) / 0.3) }}>
        <svg width="400" height="220" viewBox="0 0 400 220"><path d="M40 200 A160 160 0 0 1 360 200" stroke="rgba(255,255,255,0.12)" strokeWidth="26" fill="none" strokeLinecap="round" /><path d="M40 200 A160 160 0 0 1 360 200" stroke={C.green} strokeWidth="26" fill="none" strokeLinecap="round" strokeDasharray={`${503 * g} 600`} /></svg>
        <div style={{ position: "absolute", left: 0, right: 0, top: 110, textAlign: "center", fontFamily: SANS, fontWeight: 900, fontSize: 84, color: C.green }}>{(1 + 4 * g).toFixed(1)}x</div>
      </div>
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ chapter card
export const Chapter: React.FC<SP> = ({ t, d, b, p }) => {
  const n = String(p?.n ?? "01"), title = String(p?.title ?? ""), sub = String(p?.sub ?? ""), color = String(p?.color ?? C.orange);
  return (
    <AbsoluteFill style={drift(t, d, Math.min(0.08, 0.02 * d / 3))}>
      <Bg t={t} hue={(p?.hue as "orange") ?? "orange"} />
      <div style={{ position: "absolute", left: 0, right: 0, top: 105, textAlign: "center", fontFamily: "Anton", fontSize: 300, lineHeight: 1, color: "transparent", WebkitTextStroke: `3px ${color}`, opacity: 0.35 + 0.2 * Math.sin(t * 2), transform: `scale(${lerp(1.3, 1, out3(t, 0, 0.8))})` }}>{n}</div>
      <div style={{ position: "absolute", left: 0, right: 0, top: 440 }}><Headline t={t} at={0.25} text={title} size={104} /></div>
      <div style={{ position: "absolute", left: 0, right: 0, top: 600, textAlign: "center", fontFamily: SERIF, fontStyle: "italic", fontWeight: 700, fontSize: 48, color, opacity: clamp((t - 0.8) / 0.4) }}>{sub}</div>
      <div style={{ position: "absolute", left: 760, width: 400, top: 700, height: 6, borderRadius: 6, background: color, transform: `scaleX(${out3(t, 0.5, 1.3)})` }} />
      <div style={{ position: "absolute", left: 0, right: 0, top: 760, display: "flex", justifyContent: "center", gap: 20 }}>{((p?.chips as string[]) ?? []).map((x, i) => <div key={x} style={popIn(t, B(b, i, 1.2 + i * 0.3))}><Chip text={x} color={[C.cyan, C.orange, C.yellow, C.violet, C.green][i % 5]} size={28} /></div>)}</div>
      {void d}
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ 7. checklist of prerequisites
const NEEDS: [string, string, string][] = [["💳", "Claude paid plan", "Pro · Max · API"], ["🟩", "Node.js", "LTS version"], ["⚙️", "FFmpeg", "cut · join · audio"], ["🎙️", "Whisper", "word timestamps"], ["🧠", "Claude Code", "npm install -g"]];
export const Checklist: React.FC<SP> = ({ t, d, b }) => (
  <AbsoluteFill style={drift(t, d, 0.03)}>
    <Bg t={t} hue="green" />
    <div style={{ position: "absolute", left: 140, top: 110 }}><Headline t={t} at={0.1} text="Setup: sirf *5* cheezein" size={70} center={false} /></div>
    {NEEDS.map(([e, a, s], i) => {
      const at = B(b, i, 1 + i * 2); const done = t >= at + 0.5; const active = t >= at && (t < B(b, i + 1, 999));
      return (
        <div key={a} style={{ position: "absolute", left: 140, top: 240 + i * 150, ...popIn(t, Math.min(at, 0.4 + i * 0.12)) }}>
          <Glass x={0} y={0} w={1000} h={120} glow={active ? C.green : undefined} style={{ position: "relative", display: "flex", alignItems: "center", gap: 26, padding: "0 30px", opacity: t >= at - 0.2 ? 1 : 0.45 }}>
            <Badge n={String(i + 1)} color={C.green} size={64} /><Emoji e={e} s={50} />
            <div><div style={{ fontFamily: SANS, fontWeight: 900, fontSize: 38, color: C.text }}>{a}</div><div style={{ fontFamily: MONO, fontSize: 22, color: C.dim }}>{s}</div></div>
            <div style={{ marginLeft: "auto", width: 56, height: 56, borderRadius: 56, border: `3px solid ${done ? C.green : C.line}`, background: done ? C.green : "transparent", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: SANS, fontWeight: 900, fontSize: 34, color: "#08200f", transform: `scale(${done ? back(t, at + 0.5, at + 0.8) : 1})` }}>{done ? "✓" : ""}</div>
          </Glass>
        </div>
      );
    })}
    <div style={{ position: "absolute", left: 1220, top: 260, ...popX(t, 0.6, `perspective(1200px) rotateY(-14deg)`) }}>
      <Glass x={0} y={0} w={560} h={640} glow={C.orange} style={{ position: "relative", padding: 34, boxSizing: "border-box" }}>
        <div style={{ fontFamily: SANS, fontWeight: 900, fontSize: 34, color: C.orange }}>⚠️ Free plan</div>
        <div style={{ fontFamily: SANS, fontWeight: 700, fontSize: 28, color: C.text, marginTop: 14, lineHeight: 1.4 }}>Claude Code free plan par <span style={{ color: C.red }}>nahi</span> chalta.</div>
        <div style={{ marginTop: 40, fontFamily: MONO, fontSize: 24, color: C.dim, lineHeight: 1.8 }}>Pro ✓<br />Max ✓<br />API ✓</div>
      </Glass>
    </div>
  </AbsoluteFill>
);

// ------------------------------------------------------------------ 8. terminal commands
export const Commands: React.FC<SP> = ({ t, d, b, p }) => {
  // cmds: [command, output | [output, kind][], kind?]; outputs follow the typed command
  const cmds = (p?.cmds as [string, string | [string, string][], string?][]) ?? [];
  const lines: TLine[] = []; cmds.forEach(([c, o, k], i) => {
    const at = B(b, i, 1 + i * 3); lines.push([at, c, "cmd"]); const t0 = at + Math.min(1.8, c.length / 28 + 0.4);
    if (typeof o === "string" && o) lines.push([t0, o, (k as TLine[2]) ?? "ok"]);
    else if (Array.isArray(o)) o.forEach(([x, kk], j) => lines.push([t0 + j * 0.35, x, kk as TLine[2]]));
  });
  const label = String(p?.label ?? "");
  return (
    <AbsoluteFill style={drift(t, d)}>
      <Bg t={t} hue="orange" />
      {label ? <div style={{ position: "absolute", left: 0, right: 0, top: 95 }}><Headline t={t} at={0.1} text={label} size={60} /></div> : null}
      {p?.warn ? <div style={{ position: "absolute", right: 110, top: 198, zIndex: 3, transform: `rotate(5deg) scale(${back(t, 1.0, 1.4)})` }}><Chip text={String(p.warn)} color={C.amber} size={28} style={{ background: "#2a1d05" }} /></div> : null}
      <div style={{ position: "absolute", left: 0, top: 0, transform: `perspective(1600px) rotateX(${lerp(8, 2, t / Math.max(1, d))}deg)`, transformOrigin: "50% 100%", width: 1920, height: 1080 }}>
        <Terminal t={t} x={210} y={240} w={1500} h={560} title={String(p?.title ?? "~/my-video — zsh")} lines={lines} size={34} />
      </div>
      {p?.chip ? <div style={{ position: "absolute", left: 0, right: 0, top: 880, display: "flex", justifyContent: "center", ...popIn(t, B(b, cmds.length, d - 2)) }}><Chip text={String(p.chip)} color={C.green} size={30} /></div> : null}
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ 9. studio + claude side by side
export const Studio: React.FC<SP> = ({ t, d, b }) => (
  <AbsoluteFill style={drift(t, d)}>
    <Bg t={t} hue="violet" />
    <Glass x={80} y={120} w={1120} h={760} glow={C.violet} style={{ ...popIn(t, 0.1), position: "absolute" }}>
      <WinBar title="localhost:3000 — Remotion Studio" />
      <div style={{ display: "flex", height: 714 }}>
        <div style={{ width: 230, borderRight: `1px solid ${C.line}`, padding: 18, fontFamily: MONO, fontSize: 18, color: C.dim, lineHeight: 2 }}>▾ Compositions<br />&nbsp;&nbsp;● MainVideo<br />&nbsp;&nbsp;○ Captions<br />&nbsp;&nbsp;○ TitleCard<br />▾ public<br />&nbsp;&nbsp;raw.mp4<br />&nbsp;&nbsp;clean.mp4</div>
        <div style={{ flex: 1, padding: 22 }}>
          <Clip src="clips/doc.mp4" w={846} h={476} />
          <div style={{ marginTop: 16 }}><Timeline t={t} w={846} h={170} mess={0.3} seed={12} play={(t * 0.05) % 1} /></div>
        </div>
      </div>
    </Glass>
    <Terminal t={t} x={1240} y={120} w={600} h={760} title="claude" glow={C.orange} size={24} lines={[[0.6, "npm run dev"], [1.6, "Server ready → localhost:3000", "ok"], [B(b, 0, 4), "claude"], [B(b, 0, 4) + 0.9, "✻ Welcome to Claude Code", "out"], [B(b, 0, 4) + 1.3, "Remotion skills loaded ✓", "ok"]]} />
    <div style={{ position: "absolute", left: 830, top: 96, zIndex: 3, transform: `rotate(4deg) scale(${back(t, B(b, 1, 6), B(b, 1, 6) + 0.4)})` }}><Chip text="✅ AI editing studio READY" color={C.green} size={30} style={{ background: "#0d2a1a" }} /></div>
  </AbsoluteFill>
);

// ------------------------------------------------------------------ 10. raw footage → waveform with silences cut
export const Silence: React.FC<SP> = ({ t, d, b }) => {
  const mark = seg(t, B(b, 0, 2), B(b, 0, 2) + 0.8), cut = seg(t, B(b, 1, 6), B(b, 1, 6) + 1.4);
  const gaps: [number, number][] = [[0.08, 0.13], [0.24, 0.31], [0.43, 0.47], [0.58, 0.66], [0.79, 0.84], [0.92, 0.96]];
  const mins = lerp(600, 462, cut);
  return (
    <AbsoluteFill style={drift(t, d)}>
      <Bg t={t} hue="cyan" />
      <div style={{ position: "absolute", left: 120, top: 110, display: "flex", gap: 24, alignItems: "center", ...popIn(t, 0.1) }}><Emoji e="📁" s={70} /><div style={{ fontFamily: MONO, fontSize: 40, color: C.text }}>public/<span style={{ color: C.cyan }}>raw.mp4</span></div><Chip text="10 min talking head" color={C.cyan} size={24} /></div>
      <Glass x={120} y={260} w={1680} h={360} glow={cut > 0.5 ? C.green : C.red} style={{ padding: 40, boxSizing: "border-box" }}><Wave w={1600} h={280} t={t} seed={7} gaps={gaps} mark={mark} cut={cut} /></Glass>
      <div style={{ position: "absolute", left: 120, top: 680, display: "flex", gap: 22 }}>
        {[["🔇", "Dead air", C.red], ["🔁", "Repeat lines", C.amber], ["😵", "Atak gaye", C.pink]].map(([e, x, c], i) => <div key={x} style={popIn(t, B(b, 0, 2) + 0.3 + i * 0.25)}><Chip text={`${e}  ${x}`} color={c} size={28} /></div>)}
      </div>
      <div style={{ position: "absolute", right: 120, top: 670, textAlign: "right", fontFamily: SANS, fontWeight: 900, fontSize: 96, color: cut > 0.5 ? C.green : C.text }}>{Math.floor(mins / 60)}:{String(Math.floor(mins % 60)).padStart(2, "0")}</div>
      {cut > 0.9 ? <div style={{ position: "absolute", right: 120, top: 800, ...popIn(t, B(b, 1, 6) + 1.3) }}><Chip text="✂️ 2:18 bekaar hissa gaya" color={C.green} size={28} /></div> : null}
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ 11. pro tip: transcript-only vs transcript + waveform
export const ProTip: React.FC<SP> = ({ t, d, b }) => {
  const second = B(b, 0, 5);
  const row = (y: number, good: boolean, at: number) => (
    <div style={{ position: "absolute", left: 160, top: y, ...popIn(t, at) }}>
      <div style={{ fontFamily: SANS, fontWeight: 800, fontSize: 32, color: good ? C.green : C.red, marginBottom: 14 }}>{good ? "✓ Transcript + waveform" : "✗ Sirf transcript"}</div>
      <Glass x={0} y={0} w={1600} h={200} glow={good ? C.green : C.red} style={{ position: "relative", padding: "30px 40px", boxSizing: "border-box" }}>
        <Wave w={1520} h={140} t={t} seed={good ? 21 : 21} bars={90} color={good ? C.green : C.cyan} />
        <div style={{ position: "absolute", left: 40 + 1520 * (good ? 0.565 : 0.5), top: 10, bottom: 10, width: 4, background: good ? C.green : C.red, boxShadow: `0 0 16px ${good ? C.green : C.red}` }} />
        <div style={{ position: "absolute", left: 60 + 1520 * (good ? 0.565 : 0.5), top: 16 }}><Chip text={good ? "natural cut" : "jerky cut ✂️ aawaz kati"} color={good ? C.green : C.red} size={22} /></div>
      </Glass>
    </div>
  );
  return (
    <AbsoluteFill style={drift(t, d)}>
      <Bg t={t} hue="orange" />
      <div style={{ position: "absolute", left: 160, top: 90, ...popIn(t, 0.1) }}><Chip text="💡 PRO TIP" color={C.yellow} size={36} /></div>
      {row(220, false, 0.5)}
      {t >= second - 0.2 ? row(560, true, second) : null}
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ 12. the exact prompt typed into Claude, then the steps it runs
export const Prompt: React.FC<SP> = ({ t, d, b, p }) => {
  const text = String(p?.text ?? ""); const steps = (p?.steps as string[]) ?? []; const n = String(p?.n ?? "1");
  const t0 = B(b, 0, 0.8); const t1 = B(b, 1, t0 + text.length / 22);
  const cps = text.length / Math.max(2, t1 - t0);
  const shown = typed(text, t, t0, cps);
  const hl = (p?.hl as string[]) ?? [];
  const parts: React.ReactNode[] = []; let rest = shown; let key = 0;
  while (rest.length) { let best = -1, bl = 0; hl.forEach((h) => { const i = rest.toLowerCase().indexOf(h.toLowerCase()); if (i >= 0 && (best < 0 || i < best)) { best = i; bl = h.length; } }); if (best < 0) { parts.push(<span key={key++}>{rest}</span>); break; } parts.push(<span key={key++}>{rest.slice(0, best)}</span>); parts.push(<span key={key++} style={{ color: "#141414", background: C.yellow, borderRadius: 6, padding: "0 4px" }}>{rest.slice(best, best + bl)}</span>); rest = rest.slice(best + bl); }
  const st = B(b, 2, t1 + 0.5);
  return (
    <AbsoluteFill style={drift(t, d, 0.025)}>
      <Bg t={t} hue="orange" />
      <div style={{ position: "absolute", left: 100, top: 92, ...popIn(t, 0.1) }}><Chip text={`📝 EXACT PROMPT ${n}`} color={C.orange} size={32} /></div>
      <Glass x={100} y={180} w={steps.length ? 1120 : 1720} h={760} glow={C.orange} style={{ background: "rgba(14,12,12,0.94)" }}>
        <WinBar title="claude — ~/my-video" />
        <div style={{ padding: "30px 40px", fontFamily: MONO, fontSize: steps.length ? 27 : 30, lineHeight: 1.65, color: C.text }}>
          <span style={{ color: C.orange }}>{"> "}</span>{parts}<span style={{ display: "inline-block", width: 15, height: 30, background: C.orange, verticalAlign: "middle", opacity: Math.floor(t * 2.2) % 2 ? 0.2 : 1 }} />
        </div>
      </Glass>
      {steps.length ? <div style={{ position: "absolute", left: 1260, top: 180, width: 560 }}>
        {steps.map((s, i) => { const at = st + i * Math.max(0.6, (d - st - 1) / steps.length); const done = t > at + 0.6;
          return <div key={s} style={{ marginBottom: 22, ...popIn(t, at) }}><Glass x={0} y={0} w={560} h={96} glow={done ? C.green : C.amber} style={{ position: "relative", display: "flex", alignItems: "center", gap: 18, padding: "0 24px" }}>
            <div style={{ width: 40, height: 40, borderRadius: 40, border: `4px solid ${done ? C.green : C.amber}`, borderTopColor: done ? C.green : "transparent", transform: `rotate(${done ? 0 : t * 400}deg)`, display: "flex", alignItems: "center", justifyContent: "center", color: C.green, fontWeight: 900, fontSize: 24, fontFamily: SANS }}>{done ? "✓" : ""}</div>
            <div style={{ fontFamily: SANS, fontWeight: 700, fontSize: 25, color: C.text }}>{s}</div></Glass></div>; })}
      </div> : null}
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ 13. premiere: bad takes disabled, not deleted
export const Disable: React.FC<SP> = ({ t, d, b, p }) => {
  const k = seg(t, B(b, 0, 2), B(b, 0, 2) + 2.5); const dis = [1, 4, 7, 11, 15, 18, 21].slice(0, Math.floor(k * 7));
  const head = String(p?.head ?? "Premiere user? *Terminal* ki zaroorat nahi");
  const chips = (p?.chips as [string, string][]) ?? [["AutoEdit Creator Mode", C.violet], ["video-use", C.cyan], ["Bad takes → disable, delete nahi", C.amber]];
  const r = rng(77); const tx = "aaj hum seekhenge ki claude se video editing kaise karte hain bina kisi coding ke".split(" ");
  return (
    <AbsoluteFill style={drift(t, d)}>
      <Bg t={t} hue="violet" />
      <div style={{ position: "absolute", left: 0, right: 0, top: 112 }}><Headline t={t} at={0.1} text={head} size={60} /></div>
      <div style={{ position: "absolute", left: 160, top: 245, display: "flex", gap: 10, flexWrap: "wrap", width: 1600, ...popIn(t, 0.3) }}>
        {tx.map((w, i) => { const bad = r() < 0.2; const on = (t * 4) % tx.length > i; return <span key={i} style={{ fontFamily: MONO, fontSize: 24, padding: "2px 8px", borderRadius: 6, color: bad && k > 0.3 ? C.red : on ? C.text : C.dim, textDecoration: bad && k > 0.3 ? "line-through" : "none", background: bad && k > 0.3 ? `${C.red}22` : "transparent" }}>{w}</span>; })}
      </div>
      <div style={{ position: "absolute", left: 160, top: 335, ...popIn(t, 0.4) }}><Timeline t={t} w={1600} h={410} mess={0.5} seed={31} disabled={dis} play={(t * 0.05) % 1} /></div>
      <div style={{ position: "absolute", left: 0, right: 0, top: 800, display: "flex", justifyContent: "center", gap: 26 }}>{chips.map(([x, c], i) => <div key={x} style={popIn(t, B(b, i + 1, 0.8 + i * 0.3))}><Chip text={x} color={c} size={28} /></div>)}</div>
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ agenda: what this video covers
const AG: [string, string, string][] = [["⚙️", "Poora setup", C.cyan], ["🧰", "Tools + commands", C.orange], ["📝", "Exact prompts", C.yellow], ["🔊", "Sound design", C.violet], ["⚠️", "Common galtiyan", C.red]];
export const Agenda: React.FC<SP> = ({ t, d, b }) => (
  <AbsoluteFill style={drift(t, d, 0.03)}>
    <Bg t={t} hue="violet" />
    <div style={{ position: "absolute", left: 140, top: 140 }}>
      <div style={{ fontFamily: SERIF, fontStyle: "italic", fontWeight: 700, fontSize: 54, color: C.yellow, ...popIn(t, 0.1) }}>Is video mein</div>
      <div style={{ fontFamily: SANS, fontWeight: 900, fontSize: 96, color: C.text, lineHeight: 1.05, marginTop: 10, ...popIn(t, 0.3) }}>Har chhoti-badi<br /><span style={{ color: C.orange }}>detail.</span></div>
      <div style={{ marginTop: 40, display: "flex", alignItems: "center", gap: 20, ...popIn(t, 0.9) }}><Emoji e="⏱️" s={56} /><div style={{ fontFamily: MONO, fontSize: 34, color: C.dim }}>~10 min · step-by-step</div></div>
    </div>
    <div style={{ position: "absolute", left: 1040, top: 150 }}>
      {AG.map(([e, x, c], i) => { const at = B(b, i, 1 + i); const on = t >= at;
        return <div key={x} style={{ marginBottom: 22, opacity: on ? 1 : 0.3, transform: `translateX(${on ? 0 : 30}px)` }}><Glass x={0} y={0} w={740} h={128} glow={on && t < B(b, i + 1, 999) ? c : undefined} style={{ position: "relative", display: "flex", alignItems: "center", gap: 24, padding: "0 30px" }}>
          <div style={{ fontFamily: "Anton", fontSize: 54, color: c, width: 60 }}>{i + 1}</div><Emoji e={e} s={52} /><div style={{ fontFamily: SANS, fontWeight: 900, fontSize: 40, color: C.text }}>{x}</div>
          <div style={{ marginLeft: "auto", fontFamily: SANS, fontWeight: 900, fontSize: 34, color: C.green, opacity: clamp((t - at - 0.3) / 0.2) }}>✓</div></Glass></div>; })}
    </div>
  </AbsoluteFill>
);

// ------------------------------------------------------------------ one of the 4 ways, in detail
export const Way: React.FC<SP> = ({ t, d, b, p }) => {
  const i = Number(p?.i ?? 0); const w = WAYS[i];
  const demo = () => {
    if (i === 0) return <>
      <div style={{ display: "flex", alignItems: "center", gap: 30 }}>
        <div style={{ textAlign: "center", ...popIn(t, B(b, 0, 1)) }}><Emoji e="📁" s={110} /><div style={{ fontFamily: MONO, fontSize: 24, color: C.text }}>raw.mp4</div></div>
        <div style={{ fontFamily: SANS, fontSize: 60, color: C.dim, opacity: clamp(t - B(b, 0, 1)) }}>→</div>
        <div style={{ position: "relative", width: 560, height: 250, ...popIn(t, B(b, 1, 3)) }}><Terminal t={t} x={0} y={0} w={560} h={250} title="claude" size={21} lines={[[B(b, 1, 3) + 0.2, "ffmpeg -i raw.mp4 -ss 4.2 -to 9.8 …"], [B(b, 1, 3) + 2.0, "✓ 23 cuts joined", "ok"], [B(b, 1, 3) + 2.4, "✓ clean.mp4", "ok"]]} /></div>
      </div>
      <div style={{ marginTop: 40 }}><Wave w={1000} h={130} t={t} seed={4} gaps={[[0.15, 0.24], [0.45, 0.52], [0.7, 0.8]]} mark={seg(t, B(b, 1, 3), B(b, 1, 3) + 0.6)} cut={seg(t, B(b, 1, 3) + 1.4, B(b, 1, 3) + 2.4)} /></div>
    </>;
    if (i === 1) { const code = ["const Title = () => {", "  const f = useCurrentFrame();", "  const y = spring({ frame: f, fps });", "  return <h1 style={{", "    transform: `scale(${y})`", "  }}>VIDEO EDITING</h1>;", "};"]; const n = Math.floor(seg(t, 0.5, Math.min(d - 1, 6)) * code.length);
      return <div style={{ display: "flex", gap: 30 }}>
        <Glass x={0} y={0} w={560} h={420} style={{ position: "relative", background: "rgba(10,10,16,0.95)" }}><WinBar title="Title.tsx" /><div style={{ padding: 22, fontFamily: MONO, fontSize: 21, lineHeight: 1.7 }}>{code.slice(0, n).map((l, k) => <div key={k} style={{ color: /const|return/.test(l) ? C.violet : C.text, whiteSpace: "pre" }}>{l}</div>)}</div></Glass>
        <div style={{ width: 430, height: 420, borderRadius: 26, background: "#0b0b12", border: `2px solid ${C.orange}`, position: "relative", overflow: "hidden" }}>
          <div style={{ position: "absolute", left: 0, right: 0, top: 150, textAlign: "center", fontFamily: SANS, fontWeight: 900, fontSize: 52, color: C.orange, transform: `scale(${n >= code.length ? back((t % 3), 0, 0.6) : 0})` }}>VIDEO<br />EDITING</div>
          <div style={{ position: "absolute", left: 20, bottom: 20, background: C.yellow, color: "#111", borderRadius: 8, padding: "4px 12px", fontFamily: SANS, fontWeight: 900, fontSize: 22, transform: `translateX(${(1 - out3(t % 3, 0.6, 1.1)) * -300}px)`, opacity: n >= code.length ? 1 : 0 }}>lower third</div>
          <div style={{ position: "absolute", right: 16, top: 16 }}><Chip text="0 coding ✓" color={C.green} size={20} /></div>
        </div>
      </div>; }
    if (i === 2) return <div style={{ display: "flex", gap: 26 }}>
      <Glass x={0} y={0} w={360} h={420} style={{ position: "relative", padding: 24, boxSizing: "border-box" }}><div style={{ fontFamily: SANS, fontWeight: 800, fontSize: 24, color: C.violet }}>📜 Transcript</div>{["Hello dosto…", "aaj hum… umm…", "aaj hum seekhenge", "ek second…", "Claude se editing"].map((x, k) => <div key={k} style={{ marginTop: 14, fontFamily: MONO, fontSize: 20, color: k === 1 || k === 3 ? C.red : C.text, textDecoration: (k === 1 || k === 3) && t > B(b, 1, 3) ? "line-through" : "none" }}>{x}</div>)}</Glass>
      <div><Timeline t={t} w={620} h={300} mess={0.6} seed={9} disabled={t > B(b, 1, 3) ? [2, 5, 9, 14] : []} play={(t * 0.1) % 1} /><div style={{ display: "flex", gap: 12, marginTop: 18 }}>{["AutoEdit", "ChatCut", "MCP"].map((x, k) => <div key={x} style={popIn(t, 0.8 + k * 0.25)}><Chip text={x} color={C.violet} size={22} /></div>)}</div></div>
    </div>;
    return <div style={{ display: "flex", alignItems: "center", gap: 30 }}>
      <div style={{ ...popIn(t, B(b, 0, 1)) }}><Glass x={0} y={0} w={300} h={200} style={{ position: "relative", padding: 22, boxSizing: "border-box" }}><div style={{ fontFamily: SANS, fontWeight: 800, fontSize: 24, color: C.text }}>📝 text<br />📊 charts<br />🖼️ images</div></Glass></div>
      <div style={{ fontFamily: SANS, fontSize: 60, color: C.dim }}>→</div>
      <div style={{ width: 420, height: 300, borderRadius: 20, background: "#0b0b12", border: `2px solid ${C.green}`, display: "flex", alignItems: "flex-end", justifyContent: "center", gap: 18, padding: 30, boxSizing: "border-box" }}>{[0.4, 0.75, 0.55, 0.95].map((v, k) => <div key={k} style={{ width: 60, height: 220 * v * out3(t % 4, 0.3 + k * 0.15, 1 + k * 0.15), borderRadius: 10, background: `linear-gradient(${C.green}, ${C.cyan})` }} />)}</div>
      <div style={{ fontFamily: SANS, fontSize: 60, color: C.dim }}>→</div>
      <div style={{ textAlign: "center", ...popIn(t, B(b, 1, 3)) }}><Emoji e="🎬" s={100} /><div style={{ fontFamily: MONO, fontSize: 24, color: C.green }}>explainer.mp4</div><div style={{ marginTop: 10 }}><Chip text="❌ real footage nahi" color={C.red} size={20} /></div></div>
    </div>;
  };
  return (
    <AbsoluteFill style={drift(t, d, 0.03)}>
      <Bg t={t} hue={(["cyan", "orange", "violet", "green"] as const)[i]} />
      <div style={{ position: "absolute", left: 120, top: 120, display: "flex", alignItems: "center", gap: 30, ...popIn(t, 0.05) }}>
        <div style={{ fontFamily: "Anton", fontSize: 220, lineHeight: 0.9, color: "transparent", WebkitTextStroke: `4px ${w.c}` }}>{w.n}</div>
        <div><div style={{ fontFamily: SANS, fontWeight: 800, fontSize: 30, color: w.c, letterSpacing: 4 }}>TARIKA #{w.n}</div><div style={{ fontFamily: SANS, fontWeight: 900, fontSize: 76, color: C.text, lineHeight: 1.05 }}>{w.t}</div><div style={{ fontFamily: SERIF, fontStyle: "italic", fontWeight: 700, fontSize: 36, color: C.dim }}>{w.s}</div></div>
        {i === 1 ? <div style={{ marginLeft: 30, transform: `rotate(6deg) scale(${back(t, 0.6, 1.0)})` }}><Chip text="🔥 Sabse powerful" color={C.orange} size={28} /></div> : null}
      </div>
      <div style={{ position: "absolute", left: 120, top: 450 }}>{demo()}</div>
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ before / after compare (e.g. feeka audio vs pro sound)
export const Compare: React.FC<SP> = ({ t, d, b, p }) => {
  const L = (p?.left as [string, string, string]) ?? ["🔇", "Feeka audio", "amateur"]; const R = (p?.right as [string, string, string]) ?? ["🔊", "Sound design", "professional"];
  const head = String(p?.head ?? ""); const k = seg(t, B(b, 0, 2), B(b, 0, 2) + 0.6);
  const panel = (x: number, s: [string, string, string], good: boolean, at: number) => (
    <div style={{ position: "absolute", left: x, top: 250, ...popIn(t, at) }}>
      <Glass x={0} y={0} w={760} h={600} glow={good ? C.green : C.red} style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 20, filter: !good && k > 0.5 ? "grayscale(0.7) brightness(0.7)" : undefined }}>
        <Emoji e={s[0]} s={150} /><div style={{ fontFamily: SANS, fontWeight: 900, fontSize: s[1].length > 14 ? 50 : 64, color: C.text, textAlign: "center", padding: "0 30px" }}>{s[1]}</div>
        <Wave w={560} h={100} t={good ? t : 0} seed={good ? 50 : 51} bars={50} color={good ? C.green : "#555"} />
        <Chip text={good ? `✓ ${s[2]}` : `✗ ${s[2]}`} color={good ? C.green : C.red} size={30} />
      </Glass>
    </div>
  );
  return (
    <AbsoluteFill style={drift(t, d)}>
      <Bg t={t} hue={k > 0.5 ? "green" : "red"} />
      {head ? <div style={{ position: "absolute", left: 0, right: 0, top: 100 }}><Headline t={t} at={0.1} text={head} size={64} /></div> : null}
      {panel(160, L, false, 0.3)}
      <div style={{ position: "absolute", left: 930, top: 510, fontFamily: SANS, fontWeight: 900, fontSize: 50, color: C.dim }}>vs</div>
      {panel(1000, R, true, B(b, 0, 2))}
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ 14. frames: 1 second = 30 frames
export const Frames: React.FC<SP> = ({ t, d, b }) => {
  const n = Math.min(30, Math.floor(seg(t, 0.6, B(b, 0, 3)) * 30));
  return (
    <AbsoluteFill style={drift(t, d)}>
      <Bg t={t} hue="cyan" />
      <div style={{ position: "absolute", left: 0, right: 0, top: 100 }}><Headline t={t} at={0.1} text="*30 FPS* = har second mein 30 frames" size={64} /></div>
      <div style={{ position: "absolute", left: 0, top: 330, width: 1920, height: 300, transform: `perspective(1400px) rotateY(-18deg) translateX(${-t * 30}px)` }}>
        {Array.from({ length: 30 }, (_, i) => <div key={i} style={{ position: "absolute", left: 120 + i * 190, top: 0, width: 170, height: 300, borderRadius: 14, background: i < n ? `linear-gradient(160deg, ${C.orange}, ${C.violet})` : "rgba(255,255,255,0.05)", border: `2px solid ${i < n ? C.amber : C.line}`, display: "flex", alignItems: "flex-end", justifyContent: "center", paddingBottom: 14, boxSizing: "border-box", fontFamily: MONO, fontSize: 28, color: "#fff", opacity: i < n ? 1 : 0.4 }}>{i + 1}</div>)}
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, top: 720, textAlign: "center", fontFamily: SANS, fontWeight: 900, fontSize: 120, color: C.amber }}>{n}<span style={{ fontSize: 50, color: C.dim }}> / 30 frames</span></div>
      <div style={{ position: "absolute", left: 0, right: 0, top: 880, display: "flex", justifyContent: "center", ...popIn(t, B(b, 1, 6)) }}><Chip text="Math? Claude + Remotion skills sambhal lenge ✓" color={C.green} size={30} /></div>
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ 15. four motion-graphics features, each demoed live
export const Features: React.FC<SP> = ({ t, d, b }) => {
  const act = [0, 1, 2, 3].reduce((a, i) => (t >= B(b, i) ? i : a), -1);
  const W = 800, H = 450; const words = "Ye mera naya video hai dosto".split(" ");
  const demo = (i: number) => {
    const lt = t - B(b, i, 0);
    if (i === 0) { const wi = Math.floor((lt * 2.4) % (words.length + 2)); return <div style={{ position: "absolute", left: 0, right: 0, bottom: 40, textAlign: "center", fontFamily: SANS, fontWeight: 900, fontSize: 44 }}>{words.map((w, k) => <span key={k} style={{ display: "inline-block", margin: "0 8px", color: k === wi ? "#141414" : "#fff", background: k === wi ? C.yellow : "transparent", borderRadius: 8, padding: "0 6px", transform: `scale(${k === wi ? 1.15 : 1})`, textShadow: k === wi ? "none" : "0 3px 8px #000" }}>{w}</span>)}</div>; }
    if (i === 1) return null;
    if (i === 2) return <><div style={{ position: "absolute", left: 30, bottom: 40, transform: `translateX(${(1 - out3(lt % 4, 0.2, 0.8)) * -400}px)`, background: C.orange, borderRadius: 10, padding: "12px 22px", fontFamily: SANS, fontWeight: 900, fontSize: 28, color: "#111" }}>@anshul_rathaur47</div><div style={{ position: "absolute", right: 30, top: 30, background: "rgba(0,0,0,0.75)", border: `2px solid ${C.cyan}`, borderRadius: 12, padding: "10px 20px", fontFamily: SANS, fontWeight: 800, fontSize: 26, color: C.cyan, opacity: clamp(((lt % 4) - 0.5) / 0.3) }}>CHAPTER 2 · Setup</div></>;
    return <div style={{ position: "absolute", right: 24, top: 24, width: W * 0.42, height: H * 0.62, borderRadius: 12, overflow: "hidden", border: `3px solid ${C.green}`, transform: `translateX(${(1 - out3(lt % 5, 0.2, 0.8)) * 500}px)`, background: "#111" }}><div style={{ padding: 18, fontFamily: MONO, fontSize: 16, color: C.green, lineHeight: 1.6 }}>demo.png<br />────────<br />▣ Settings<br />▣ Export 1080p<br />▣ Render ✓</div></div>;
  };
  const lbl = ["💬 Word-by-word captions", "🔍 Punch-in zoom 1.08x", "🏷️ Lower thirds + chapter cards", "🖼️ B-roll / screen overlays"];
  return (
    <AbsoluteFill style={drift(t, d, 0.02)}>
      <Bg t={t} hue="orange" />
      <div style={{ position: "absolute", left: 120, top: 220, ...popX(t, 0.2, `perspective(1600px) rotateY(10deg)`) }}>
        <div style={{ position: "relative", width: W, height: H, borderRadius: 20, overflow: "hidden", border: `3px solid ${C.orange}`, boxShadow: `0 0 80px ${C.orange}44` }}>
          <div style={{ transform: `scale(${act === 1 ? 1 + 0.08 * Math.abs(Math.sin((t - B(b, 1)) * 1.2)) : 1})`, width: W, height: H }}><Clip src="clips/doc.mp4" w={W} h={H} style={{ borderRadius: 0 }} /></div>
          {act >= 0 ? demo(act) : null}
        </div>
      </div>
      <div style={{ position: "absolute", left: 1010, top: 200 }}>
        {lbl.map((x, i) => <div key={x} style={{ marginBottom: 26, opacity: act === i ? 1 : 0.42, transform: `translateX(${act === i ? 0 : 20}px) scale(${act === i ? 1.04 : 1})`, ...(t < 1.5 ? popIn(t, 0.3 + i * 0.2) : {}) }}><Glass x={0} y={0} w={790} h={110} glow={act === i ? C.orange : undefined} style={{ position: "relative", display: "flex", alignItems: "center", padding: "0 30px", gap: 20 }}><Badge n={String(i + 1)} color={C.orange} size={56} /><div style={{ fontFamily: SANS, fontWeight: 800, fontSize: 32, color: C.text }}>{x}</div></Glass></div>)}
      </div>
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ 16. live feedback: captions move up as you ask
export const LiveTweak: React.FC<SP> = ({ t, d, b }) => {
  const ask = B(b, 0, 3); const k = seg(t, ask + 2.0, ask + 2.8);
  return (
    <AbsoluteFill style={drift(t, d)}>
      <Bg t={t} hue="violet" />
      <Glass x={90} y={120} w={1100} h={800} glow={C.violet}>
        <WinBar title="Remotion Studio — live preview" />
        <div style={{ position: "relative", margin: 24, width: 1052, height: 592, borderRadius: 14, overflow: "hidden" }}>
          <Clip src="clips/doc.mp4" w={1052} h={592} style={{ borderRadius: 0 }} />
          <div style={{ position: "absolute", left: 0, right: 0, bottom: lerp(20, 100, k), textAlign: "center", fontFamily: SANS, fontWeight: 900, fontSize: lerp(36, 52, k), color: "#fff", textShadow: k > 0.5 ? "0 4px 14px #000, 0 0 4px #000" : "none" }}>Claude se editing <span style={{ color: C.yellow }}>bahut easy</span> hai</div>
          {k > 0 && k < 1 ? <div style={{ position: "absolute", left: 0, right: 0, bottom: lerp(20, 100, k) - 10, height: 80, border: `2px dashed ${C.cyan}`, borderRadius: 10 }} /> : null}
        </div>
        <div style={{ marginLeft: 24, fontFamily: MONO, fontSize: 22, color: C.dim }}>▶ 00:{String(Math.floor(t % 60)).padStart(2, "0")}  ·  hot reload {k >= 1 ? <span style={{ color: C.green }}>✓ updated</span> : "…"}</div>
      </Glass>
      <div style={{ position: "absolute", left: 1240, top: 300, width: 600, ...popIn(t, ask) }}>
        <div style={{ background: `${C.orange}22`, border: `2px solid ${C.orange}`, borderRadius: 26, padding: "26px 30px", fontFamily: SANS, fontWeight: 700, fontSize: 32, lineHeight: 1.4, color: C.text }}>{typed("Captions ko 80px upar karo, font bada karo, halka black shadow daalo", t, ask + 0.2, 34)}</div>
        <div style={{ marginTop: 22, ...popIn(t, ask + 2.6) }}><Chip text="✓ Done — code chhuna bhi nahi pada" color={C.green} size={26} /></div>
      </div>
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ 17. sound design: files, markers, ducking
export const Sound: React.FC<SP> = ({ t, d, b }) => {
  const duck = seg(t, B(b, 1, 5), B(b, 1, 5) + 0.8); const voice = 0.55 + 0.35 * Math.abs(Math.sin(t * 7)) * (Math.sin(t * 1.3) > -0.3 ? 1 : 0.2);
  const music = lerp(0.8, 0.25, duck) + 0.05 * Math.sin(t * 3);
  return (
    <AbsoluteFill style={drift(t, d)}>
      <Bg t={t} hue="cyan" />
      <div style={{ position: "absolute", left: 120, top: 110, ...popIn(t, 0.1) }}><div style={{ fontFamily: MONO, fontSize: 34, color: C.text }}>📁 public/<span style={{ color: C.cyan }}>audio/</span></div></div>
      {[["💨", "whoosh.mp3", C.cyan], ["🫧", "pop.mp3", C.pink], ["🖱️", "click.mp3", C.amber], ["🎵", "bgm.mp3", C.violet]].map(([e, n, c], i) => (
        <div key={n} style={{ position: "absolute", left: 120 + i * 300, top: 190, ...popIn(t, 0.3 + i * 0.2) }}><Glass x={0} y={0} w={270} h={210} glow={c} style={{ position: "relative", padding: 20, boxSizing: "border-box" }}><Emoji e={e} s={50} /><div style={{ fontFamily: MONO, fontSize: 22, color: C.text, marginTop: 10 }}>{n}</div><div style={{ marginTop: 14 }}><Wave w={230} h={50} t={t} seed={i + 40} bars={30} color={c} /></div></Glass></div>
      ))}
      <div style={{ position: "absolute", left: 120, top: 460, ...popIn(t, B(b, 0, 3)) }}><Timeline t={t} w={1180} h={300} mess={0.35} seed={44} sfx={[0.12, 0.33, 0.51, 0.74, 0.9]} play={(t * 0.06) % 1} /></div>
      <Glass x={1360} y={190} w={440} h={720} glow={C.green} style={{ padding: 30, boxSizing: "border-box", ...popIn(t, B(b, 1, 5) - 0.4), position: "absolute" }}>
        <div style={{ fontFamily: SANS, fontWeight: 900, fontSize: 32, color: C.text }}>Auto-duck</div>
        <div style={{ display: "flex", gap: 40, marginTop: 30, height: 460, alignItems: "flex-end", justifyContent: "center" }}>
          {[["🎙️ Voice", voice, C.green], ["🎵 Music", music, C.violet]].map(([n, v, c]) => <div key={n as string} style={{ textAlign: "center" }}><div style={{ width: 90, height: 420, borderRadius: 14, background: "rgba(255,255,255,0.06)", position: "relative", overflow: "hidden" }}><div style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: `${(v as number) * 100}%`, background: `linear-gradient(${c}, ${c}66)` }} /></div><div style={{ fontFamily: SANS, fontWeight: 800, fontSize: 22, color: C.text, marginTop: 10 }}>{n as string}</div></div>)}
        </div>
        <div style={{ textAlign: "center", fontFamily: SANS, fontWeight: 900, fontSize: 56, color: C.green, marginTop: 14, opacity: duck }}>-22 dB</div>
      </Glass>
      <div style={{ position: "absolute", left: 120, top: 800, display: "flex", gap: 20 }}>{[["Title card → whoosh", C.cyan], ["Highlight → pop", C.pink], ["ElevenLabs MCP (optional)", C.violet]].map(([x, c], i) => <div key={x} style={popIn(t, i === 2 ? B(b, 2, 2) : B(b, 0, 3) + 0.6 + i * 0.3)}><Chip text={x} color={c} size={24} /></div>)}</div>
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ 18. your own editing skill
const SKILL = ["# my-editing-skill.md", "", "## Brand", "- colours: #ff8a3d, #39d0ff", "- font: Poppins Black", "", "## Captions", "- word-by-word, yellow highlight", "- bottom center, 80px up", "", "## Motion", "- zoom 1.08x every 5 s", "- whoosh on every card", "", "## Audio", "- music ducked to -22 dB", "- cut silence > 0.4 s"];
export const Skill: React.FC<SP> = ({ t, d, b }) => {
  const n = Math.floor(seg(t, 0.6, B(b, 0, 6)) * SKILL.length);
  const cmp = B(b, 1, 9);
  return (
    <AbsoluteFill style={drift(t, d)}>
      <Bg t={t} hue="orange" />
      <div style={{ position: "absolute", left: 100, top: 92, ...popIn(t, 0.1) }}><Chip text="🔥 SABSE POWERFUL HACK" color={C.orange} size={32} /></div>
      <Glass x={100} y={170} w={900} h={820} glow={C.orange} style={{ background: "rgba(12,12,18,0.95)" }}>
        <WinBar title="my-editing-skill.md" />
        <div style={{ padding: "24px 34px", fontFamily: MONO, fontSize: 27, lineHeight: 1.55 }}>{SKILL.slice(0, n).map((l, i) => <div key={i} style={{ color: l.startsWith("#") ? C.orange : l.startsWith("-") ? C.text : C.dim, minHeight: 20 }}>{l || " "}</div>)}</div>
      </Glass>
      <div style={{ position: "absolute", left: 1080, top: 220, width: 740 }}>
        <div style={{ ...popIn(t, cmp) }}><Glass x={0} y={0} w={740} h={230} glow={C.red} style={{ position: "relative", padding: 30, boxSizing: "border-box" }}><div style={{ fontFamily: SANS, fontWeight: 800, fontSize: 30, color: C.dim }}>Pehle</div><div style={{ fontFamily: SANS, fontWeight: 900, fontSize: 84, color: C.red, textDecoration: t > cmp + 1.2 ? "line-through" : "none" }}>5–6 ghante</div></Glass></div>
        <div style={{ height: 40 }} />
        <div style={{ ...popIn(t, cmp + 1.0) }}><Glass x={0} y={0} w={740} h={330} glow={C.green} style={{ position: "relative", padding: 30, boxSizing: "border-box" }}><div style={{ fontFamily: SANS, fontWeight: 800, fontSize: 30, color: C.dim }}>Ab</div><div style={{ fontFamily: SANS, fontWeight: 900, fontSize: 84, color: C.green }}>1 line ⚡</div><div style={{ fontFamily: MONO, fontSize: 24, color: C.text, marginTop: 12 }}>{typed("“mere editing skill se final edit bana do”", t, cmp + 1.4, 30)}</div></Glass></div>
      </div>
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ 19. render progress
export const Render: React.FC<SP> = ({ t, d, b }) => {
  const k = seg(t, 1.6, B(b, 0, 6)); const fr = Math.floor(k * 900);
  return (
    <AbsoluteFill style={drift(t, d)}>
      <Bg t={t} hue="green" />
      <Terminal t={t} x={160} y={160} w={1600} h={420} title="render" size={34} lines={[[0.4, "npx remotion render MainVideo out/final.mp4"], [1.6, "Bundling… done", "dim"], [B(b, 0, 6) + 0.1, "✓ out/final.mp4  (1080p · 30fps)", "ok"]]} />
      <div style={{ position: "absolute", left: 160, top: 640, width: 1600 }}>
        <div style={{ height: 34, borderRadius: 34, background: "rgba(255,255,255,0.07)", overflow: "hidden" }}><div style={{ width: `${k * 100}%`, height: 34, background: `linear-gradient(90deg, ${C.green}, ${C.cyan})`, boxShadow: `0 0 30px ${C.green}` }} /></div>
        <div style={{ display: "flex", justifyContent: "space-between", fontFamily: MONO, fontSize: 30, color: C.text, marginTop: 16 }}><span>Rendered {fr}/900 frames</span><span>{Math.round(k * 100)}%</span></div>
      </div>
      {k >= 1 ? <div style={{ position: "absolute", left: 830, top: 790, ...popIn(t, B(b, 0, 6) + 0.2) }}><Chip text="🎬 final.mp4 ready" color={C.green} size={38} /></div> : null}
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ 20. common mistakes
export const Mistake: React.FC<SP> = ({ t, d, b, p }) => {
  const n = Number(p?.n ?? 1); const title = String(p?.title ?? ""); const pts = (p?.pts as string[]) ?? [];
  const vis = () => {
    if (n === 1) { const f = Math.floor(lerp(900, 18000, seg(t, 1.5, 5))); return <><div style={{ fontFamily: SANS, fontWeight: 900, fontSize: 120, color: C.red }}>{f.toLocaleString("en-IN")}</div><div style={{ fontFamily: SANS, fontWeight: 800, fontSize: 30, color: C.dim }}>frames · {f < 1000 ? "30 sec" : "10 min"}</div><div style={{ marginTop: 26, fontFamily: MONO, fontSize: 26, color: C.text }}>💻 CPU {Math.min(100, Math.floor(40 + 60 * seg(t, 1.5, 5)))}%  🔥</div></>; }
    if (n === 2) return <><div style={{ fontFamily: SANS, fontWeight: 900, fontSize: 130, color: C.amber }}>80–90%</div><div style={{ fontFamily: SANS, fontWeight: 800, fontSize: 30, color: C.dim }}>kaam AI karega — baaki aap check karo</div><div style={{ marginTop: 26, display: "flex", gap: 14 }}><Chip text="✓ spelling" color={C.green} size={24} /><Chip text="✓ timing" color={C.green} size={24} /></div></>;
    if (n === 3) return <><div style={{ fontFamily: SANS, fontWeight: 900, fontSize: 110, color: C.green }}>≤ 3 log</div><div style={{ fontFamily: SANS, fontWeight: 800, fontSize: 32, color: C.text }}>Remotion = free ✓</div><div style={{ fontFamily: SANS, fontWeight: 800, fontSize: 32, color: C.amber, marginTop: 14 }}>Badi company → license check</div></>;
    return <div style={{ display: "flex", gap: 50, alignItems: "center", justifyContent: "center", height: "100%" }}><div style={{ textAlign: "center" }}><Emoji e="🎙️" s={130} /><div style={{ fontFamily: SANS, fontWeight: 800, fontSize: 32, color: C.green, marginTop: 12 }}>Talking head<br />Shorts · Reels</div><div style={{ marginTop: 12 }}><Chip text="Claude ✓" color={C.green} size={24} /></div></div><div style={{ fontFamily: SANS, fontWeight: 900, fontSize: 64, color: C.dim }}>vs</div><div style={{ textAlign: "center" }}><Emoji e="🎥" s={130} /><div style={{ fontFamily: SANS, fontWeight: 800, fontSize: 32, color: C.amber, marginTop: 12 }}>Cinematic<br />multi-cam</div><div style={{ marginTop: 12 }}><Chip text="Hybrid" color={C.amber} size={24} /></div></div></div>;
  };
  return (
    <AbsoluteFill style={drift(t, d)}>
      <Bg t={t} hue="red" />
      <div style={{ position: "absolute", left: 120, top: 120, display: "flex", alignItems: "center", gap: 30, ...popIn(t, 0.1) }}><div style={{ fontFamily: "Anton", fontSize: 200, lineHeight: 1, color: "transparent", WebkitTextStroke: `4px ${C.red}` }}>{String(n).padStart(2, "0")}</div><div><Chip text="⚠️ MISTAKE" color={C.red} size={30} /><div style={{ fontFamily: SANS, fontWeight: 900, fontSize: 62, color: C.text, marginTop: 14, maxWidth: 1400, lineHeight: 1.1 }}>{title}</div></div></div>
      <Glass x={120} y={440} w={820} h={480} glow={C.red} style={{ padding: 44, boxSizing: "border-box", ...popIn(t, 0.6), position: "absolute" }}>{vis()}</Glass>
      <div style={{ position: "absolute", left: 1000, top: 460, width: 800 }}>{pts.map((x, i) => <div key={x} style={{ marginBottom: 22, ...popIn(t, B(b, i, 1.2 + i * 1.5)) }}><Glass x={0} y={0} w={800} h={130} style={{ position: "relative", display: "flex", alignItems: "center", gap: 18, padding: "0 28px" }}><div style={{ fontFamily: SANS, fontWeight: 900, fontSize: 36, color: C.green }}>→</div><div style={{ fontFamily: SANS, fontWeight: 700, fontSize: 30, color: C.text, lineHeight: 1.25 }}>{x}</div></Glass></div>)}</div>
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ 21. outro: comment, like, subscribe, end screen
export const Outro: React.FC<SP> = ({ t, d, b }) => {
  const c = B(b, 0, 2), l = B(b, 1, 6), s = B(b, 2, 7), end = B(b, 3, d - 8);
  const endK = seg(t, end, end + 0.6);
  return (
    <AbsoluteFill>
      <Bg t={t} hue="orange" />
      <div style={{ opacity: 1 - endK }}>
        <Glass x={410} y={170} w={1100} h={300} glow={C.cyan} style={{ position: "absolute", padding: 36, boxSizing: "border-box", ...popIn(t, c - 0.4) }}>
          <div style={{ fontFamily: SANS, fontWeight: 800, fontSize: 28, color: C.dim }}>💬 Comments</div>
          <div style={{ display: "flex", gap: 24, alignItems: "center", marginTop: 30 }}><div style={{ width: 80, height: 80, borderRadius: 80, background: `linear-gradient(135deg, ${C.orange}, ${C.violet})` }} /><div style={{ fontFamily: SANS, fontWeight: 900, fontSize: 70, color: C.text, letterSpacing: 2 }}>{typed("CLAUDE EDIT", t, c, 9)}<span style={{ opacity: Math.floor(t * 2) % 2 }}>|</span></div></div>
          {t > c + 1.6 ? <div style={{ position: "absolute", right: 30, top: 30, ...popIn(t, c + 1.6) }}><Chip text="📌 Pinned · free prompts + skill template" color={C.yellow} size={22} /></div> : null}
        </Glass>
        <div style={{ position: "absolute", left: 560, top: 560, display: "flex", gap: 40 }}>
          <div style={{ ...popIn(t, l), transform: `scale(${t > l + 0.5 ? 1 + 0.15 * Math.max(0, 1 - Math.abs(t - l - 0.7) * 5) : 0.9})` }}><div style={{ padding: "26px 50px", borderRadius: 60, background: t > l + 0.6 ? C.cyan : "rgba(255,255,255,0.1)", fontFamily: SANS, fontWeight: 900, fontSize: 48, color: t > l + 0.6 ? "#062030" : C.text }}>👍 Like</div></div>
          <div style={{ ...popIn(t, s), transform: `scale(${t > s + 0.5 ? 1 + 0.15 * Math.max(0, 1 - Math.abs(t - s - 0.7) * 5) : 0.9})` }}><div style={{ padding: "26px 60px", borderRadius: 60, background: t > s + 0.6 ? "#2a2a2a" : "#e8202a", fontFamily: SANS, fontWeight: 900, fontSize: 48, color: "#fff" }}>{t > s + 0.6 ? "✓ Subscribed 🔔" : "SUBSCRIBE"}</div></div>
        </div>
        {t > l && t < s + 1.4 ? <Cursor x={t < s ? 800 : 1190} y={t < s ? 620 : 620} click={t < s ? clamp((t - l - 0.6) * 3) : clamp((t - s - 0.6) * 3)} /> : null}
        <div style={{ position: "absolute", left: 0, right: 0, top: 800 }}><Headline t={t} at={B(b, 4, 9)} text="Keep creating, *keep growing!*" size={64} /></div>
      </div>
      <div style={{ opacity: endK }}>
        <div style={{ position: "absolute", left: 0, right: 0, top: 110, textAlign: "center", fontFamily: SERIF, fontStyle: "italic", fontWeight: 700, fontSize: 64, color: C.text }}>Agli video dekho 👇</div>
        {[0, 1].map((i) => <div key={i} style={{ position: "absolute", left: 230 + i * 780, top: 260, width: 680, height: 382, borderRadius: 22, border: `3px dashed ${C.line}`, background: "rgba(255,255,255,0.03)", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: SANS, fontWeight: 800, fontSize: 30, color: C.dim }}>{i === 0 ? "▶ Best video" : "▶ Agla video"}</div>)}
        <div style={{ position: "absolute", left: 0, right: 0, top: 760, display: "flex", justifyContent: "center", alignItems: "center", gap: 30 }}><div style={{ width: 120, height: 120, borderRadius: 120, border: `4px solid ${C.orange}`, background: `linear-gradient(135deg, ${C.orange}55, ${C.violet}55)` }} /><div><div style={{ fontFamily: SANS, fontWeight: 900, fontSize: 52, color: C.text }}>@anshul_rathaur47</div><div style={{ fontFamily: SANS, fontWeight: 700, fontSize: 26, color: C.dim }}>Practical AI workflows</div></div><div style={{ padding: "18px 40px", borderRadius: 50, background: "#e8202a", fontFamily: SANS, fontWeight: 900, fontSize: 34, color: "#fff" }}>SUBSCRIBE</div></div>
        <div style={{ position: "absolute", left: 0, right: 0, top: 930, textAlign: "center", fontFamily: SERIF, fontStyle: "italic", fontWeight: 700, fontSize: 46, color: C.yellow, opacity: clamp((t - end - 1.2) / 0.5) }}>Milte hain agli video mein 👋 · keep creating, keep growing!</div>
      </div>
    </AbsoluteFill>
  );
};

export const SCENES: Record<string, React.FC<SP>> = { Recap, Agenda, Way, Compare, HookSplit, Capabilities, Title, Myth, FourWays, Pipeline, Chapter, Checklist, Commands, Studio, Silence, ProTip, Prompt, Disable, Frames, Features, LiveTweak, Sound, Skill, Render, Mistake, Outro };
