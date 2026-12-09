import React from "react";
import { AbsoluteFill } from "remotion";
import { C, Chip, DISPLAY, Glass, HEAVY, Icon, MONO, Phone, ReelScreen, Stamp, back, clamp, eOut, eio, k01, pop, rise, typed } from "./ui";

// Day 3 / 100 "5 free AI editing tools" scenes. Tools are shown by name with drawn UI, never with their real logos.
type SceneProps = { lt: number; d: number; handle: string };
type Sfx = "click" | "pop" | "ding" | "typing" | "whoosh" | "boom" | "sparkle" | "shutter" | "punch" | "glitch" | "riser";
type Cue = { at: number; sfx: Sfx; vol?: number; dur?: number };

export const Abs: React.FC<{ x: number; y: number; w?: number; style?: React.CSSProperties; children?: React.ReactNode }> = ({ x, y, w, style, children }) => (
  <div style={{ position: "absolute", left: x, top: y, width: w, ...style }}>{children}</div>
);
export const center = (w: number) => 540 - w / 2;
export const shake = (lt: number, at: number, amp = 14, d = 0.35) => { const x = (lt - at) / d; if (x < 0 || x > 1) return "none"; const a = amp * (1 - x); return `translate(${Math.sin(x * 48) * a}px, ${Math.cos(x * 37) * a * 0.6}px)`; };
export const Tap: React.FC<{ lt: number; at: number; x: number; y: number }> = ({ lt, at, x, y }) => {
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

// small "DAY 3 / 100" badge kept in the top-left corner of every scene
export const DayBadge: React.FC<{ day?: number }> = ({ day = 3 }) => (
  <div style={{ position: "absolute", left: 44, top: 70, display: "flex", alignItems: "baseline", gap: 8, padding: "10px 22px", borderRadius: 16, background: "rgba(20,16,31,0.8)", border: `2px solid ${C.yellow}` }}>
    <span style={{ fontFamily: DISPLAY, fontSize: 40, color: C.yellow, letterSpacing: 2 }}>DAY {day}</span>
    <span style={{ fontFamily: HEAVY, fontWeight: 700, fontSize: 24, color: C.sub }}>/ 100</span>
  </div>
);

// tool header: big number + name + tag line
export const Header: React.FC<{ lt: number; n: number | string; name: string; tag: string; color: string; day?: number }> = ({ lt, n, name, tag, color, day = 3 }) => (
  <>
    <DayBadge day={day} />
    <Abs x={0} y={170} w={1080} style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 26 }}>
      <div style={{ ...pop(lt, 0.05, 0.4, 0.2), width: 132, height: 132, borderRadius: 40, background: `linear-gradient(150deg, ${color}, ${C.pink})`, display: "flex", alignItems: "center", justifyContent: "center",
        boxShadow: `0 0 50px ${color}99`, fontFamily: DISPLAY, fontSize: 104, color: "#fff" }}>{n}</div>
      <div style={rise(lt, 0.15, 0.4, 30)}>
        <div style={{ fontFamily: DISPLAY, fontSize: 84, lineHeight: 1, color: "#fff", letterSpacing: 2, whiteSpace: "nowrap" }}>{name}</div>
        <div style={{ marginTop: 10, display: "inline-block", padding: "6px 18px", borderRadius: 12, background: color, fontFamily: HEAVY, fontWeight: 800, fontSize: 30, color: C.dark, whiteSpace: "nowrap" }}>{tag}</div>
      </div>
    </Abs>
  </>
);

const TOOLS = [
  { n: "ADOBE PODCAST", c: C.violet, icon: "mic" },
  { n: "CAPCUT", c: C.green, icon: "scissors" },
  { n: "DAVINCI", c: C.orange, icon: "sun" },
  { n: "OPUSCLIP", c: C.pink, icon: "play" },
  { n: "FFMPEG + WHISPER", c: C.yellow, icon: "spark" },
];

// ------------------------------------------------------------------ 0. hook: DAY 3 / 100, BUDGET = ₹0, five hidden tools
export const D3Hook: React.FC<SceneProps> = ({ lt }) => {
  const zoom = 1 + 0.05 * eio(clamp(lt / 8));
  return (
    <AbsoluteFill style={{ transform: `scale(${zoom})` }}>
      <Abs x={0} y={150} w={1080} style={{ display: "flex", justifyContent: "center", ...pop(lt, 0.05, 0.45, 2.2) }}>
        <div style={{ transform: shake(lt, 0.25, 16), display: "flex", alignItems: "baseline", gap: 18 }}>
          <span style={{ fontFamily: DISPLAY, fontSize: 210, lineHeight: 1, letterSpacing: 4, background: `linear-gradient(175deg, ${C.yellow}, ${C.orange} 75%)`, WebkitBackgroundClip: "text", color: "transparent", filter: `drop-shadow(0 0 40px ${C.orange}99)` }}>DAY 3</span>
          <span style={{ fontFamily: DISPLAY, fontSize: 96, color: "#fff", opacity: 0.85 }}>/100</span>
        </div>
      </Abs>
      <Abs x={0} y={410} w={1080} style={{ textAlign: "center", ...rise(lt, 0.6, 0.4, 30) }}>
        <span style={{ fontFamily: HEAVY, fontWeight: 800, fontSize: 40, color: "#fff", letterSpacing: 6 }}>AI VIDEO EDITING</span>
      </Abs>
      <Abs x={0} y={500} w={1080} style={{ display: "flex", justifyContent: "center", ...pop(lt, 2.75, 0.4, 2.5) }}>
        <div style={{ transform: shake(lt, 2.9, 18) }}><Stamp color={C.green} rot={-5} size={118}>BUDGET = ₹0</Stamp></div>
      </Abs>
      <Abs x={center(1000)} y={760} w={1000} style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 22 }}>
        {TOOLS.map((t, i) => {
          const at = 4.4 + i * 0.22, rev = 0; // names stay blurred in the hook: they are revealed one by one later
          return (
            <div key={i} style={{ ...pop(lt, at, 0.38, 0.4), width: 300, height: 190, borderRadius: 30, background: "rgba(20,16,31,0.85)", border: `2.5px solid ${t.c}`, boxShadow: `0 0 30px ${t.c}55`,
              display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 12, position: "relative", overflow: "hidden" }}>
              <div style={{ filter: `blur(${10 - rev}px)`, display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
                <Icon name={t.icon} size={70} color={t.c} sw={2.2} />
                <span style={{ fontFamily: HEAVY, fontWeight: 900, fontSize: 30, color: "#fff" }}>{t.n}</span>
              </div>
              <div style={{ position: "absolute", top: 12, left: 16, fontFamily: DISPLAY, fontSize: 40, color: t.c }}>{i + 1}</div>
              <div style={{ position: "absolute", fontFamily: DISPLAY, fontSize: 90, color: "#fff", opacity: 0.9, textShadow: "0 4px 20px #000" }}>?</div>
            </div>
          );
        })}
      </Abs>
      <Abs x={0} y={1180} w={1080} style={{ display: "flex", justifyContent: "center", ...pop(lt, 6.4, 0.35) }}><Chip icon="folder" color={C.yellow} style={{ fontSize: 30, padding: "12px 24px" }}>SAVE KAR LO</Chip></Abs>
    </AbsoluteFill>
  );
};
export const d3HookSfx: Cue[] = [{ at: 0.05, sfx: "boom", vol: 0.4 }, { at: 0.08, sfx: "whoosh", vol: 0.3 }, { at: 2.75, sfx: "punch", vol: 0.4 }, { at: 2.8, sfx: "boom", vol: 0.25 },
  ...[0, 1, 2, 3, 4].map((i) => ({ at: 4.4 + i * 0.22, sfx: "pop" as Sfx, vol: 0.32 })), { at: 6.4, sfx: "ding", vol: 0.28 }];

// ------------------------------------------------------------------ 1. Adobe Podcast Enhance Speech: noisy waveform -> clean
const Wave: React.FC<{ lt: number; clean: number; w: number; h: number }> = ({ lt, clean, w, h }) => {
  const N = 64;
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: w, height: h }}>
      {Array.from({ length: N }, (_, i) => {
        const env = 0.25 + 0.75 * Math.abs(Math.sin(i * 0.33) * Math.sin(i * 0.11 + 1));
        const noisy = 0.35 + 0.65 * Math.abs(Math.sin(i * 7.3 + lt * 17) * Math.cos(i * 3.1 - lt * 9));
        const speech = env * (0.7 + 0.3 * Math.sin(lt * 6 + i * 0.5));
        const a = noisy * (1 - clean) + speech * clean;
        const col = clean > 0.5 ? C.violet : C.red;
        return <div key={i} style={{ width: w / N - 4, height: Math.max(6, a * h), borderRadius: 4, background: clean > 0.5 ? `linear-gradient(180deg, #7dd3fc, ${col})` : `linear-gradient(180deg, ${C.orange}, ${col})` }} />;
      })}
    </div>
  );
};
export const D3Adobe: React.FC<SceneProps> = ({ lt }) => {
  const ON = 7.6, on = lt >= ON, clean = eOut(k01(lt, ON, 0.6));
  return (
    <AbsoluteFill>
      <Header lt={lt} n={1} name="ADOBE PODCAST" tag="FREE AUDIO MAGIC" color={C.violet} />
      <Abs x={center(960)} y={400} w={960} style={rise(lt, 0.3, 0.45, 60)}>
        <Glass style={{ padding: "26px 34px 34px", background: "rgba(20,16,31,0.88)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 26 }}>
            {[C.red, C.yellow, C.green].map((c) => <div key={c} style={{ width: 18, height: 18, borderRadius: 9, background: c }} />)}
            <div style={{ marginLeft: 16, flex: 1, padding: "8px 20px", borderRadius: 12, background: "rgba(255,255,255,0.08)", fontFamily: MONO, fontSize: 24, color: C.sub }}>podcast.adobe.com/enhance</div>
          </div>
          <div style={{ fontFamily: HEAVY, fontWeight: 800, fontSize: 44, color: "#fff" }}>Enhance Speech</div>
          <div style={{ marginTop: 8, display: "flex", alignItems: "center", gap: 14, fontFamily: HEAVY, fontWeight: 600, fontSize: 28, color: on ? C.green : C.red }}>
            <Icon name="mic" size={34} color={on ? C.green : C.red} />{on ? "Studio quality ✓" : "phone_recording.mp3 · shor bahut hai"}
          </div>
          <div style={{ marginTop: 30, padding: "30px 20px", borderRadius: 24, background: "rgba(0,0,0,0.35)", border: `2px solid ${on ? C.violet : C.red}55` }}>
            <div style={{ transform: on ? "none" : shake(lt % 1, 0, 3, 1) }}><Wave lt={lt} clean={clean} w={850} h={200} /></div>
          </div>
          <div style={{ marginTop: 30, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <span style={{ fontFamily: HEAVY, fontWeight: 800, fontSize: 36, color: "#fff" }}>Enhance</span>
            <div style={{ width: 150, height: 80, borderRadius: 40, background: on ? C.violet : "rgba(255,255,255,0.18)", position: "relative", boxShadow: on ? `0 0 30px ${C.violet}` : "none" }}>
              <div style={{ position: "absolute", top: 8, left: 8 + 70 * clean, width: 64, height: 64, borderRadius: 32, background: "#fff" }} />
            </div>
          </div>
        </Glass>
      </Abs>
      <Tap lt={lt} at={ON} x={center(960) + 34 + 830} y={1060} />
      {lt > ON + 0.3 ? <Abs x={0} y={1150} w={1080} style={{ display: "flex", justifyContent: "center", ...pop(lt, ON + 0.3, 0.35) }}><Chip icon="check" color={C.green} style={{ fontSize: 30, padding: "12px 24px" }}>1 CLICK = STUDIO MIC</Chip></Abs> : null}
    </AbsoluteFill>
  );
};
export const d3AdobeSfx: Cue[] = [{ at: 0.05, sfx: "pop", vol: 0.4 }, { at: 0.3, sfx: "glitch", vol: 0.12 }, { at: 7.55, sfx: "click", vol: 0.5 }, { at: 7.65, sfx: "sparkle", vol: 0.25 }, { at: 7.95, sfx: "ding", vol: 0.3 }];

// ------------------------------------------------------------------ 2. CapCut: phone with auto captions, background removal, templates
export const D3CapCut: React.FC<SceneProps> = ({ lt }) => {
  const CAP = 3.9, BG = 5.2, TPL = 6.6;
  const bgK = eOut(k01(lt, BG, 0.7));
  const words = ["Auto", "captions", "ready!"];
  return (
    <AbsoluteFill>
      <Header lt={lt} n={2} name="CAPCUT" tag="PHONE + PC" color={C.green} />
      <Abs x={110} y={400} style={{ ...rise(lt, 0.25, 0.45, 80), transform: `${rise(lt, 0.25, 0.45, 80).transform} rotate(-4deg)` }}>
        <Phone w={400} glow={C.green}>
          <div style={{ position: "absolute", inset: 0 }}><ReelScreen clip={3} offset={20} ui={false} /></div>
          {/* background removal: a checkerboard sweeps across from the left */}
          <div style={{ position: "absolute", top: 0, bottom: 0, left: 0, width: `${bgK * 100}%`, backgroundColor: "#ddd", backgroundImage: "linear-gradient(45deg,#aaa 25%,transparent 25%,transparent 75%,#aaa 75%),linear-gradient(45deg,#aaa 25%,transparent 25%,transparent 75%,#aaa 75%)",
            backgroundSize: "40px 40px", backgroundPosition: "0 0, 20px 20px", opacity: 0.92, mixBlendMode: "multiply" }} />
          {lt > CAP ? (
            <div style={{ position: "absolute", left: 0, right: 0, bottom: 150, display: "flex", justifyContent: "center", gap: 10 }}>
              {words.map((w, i) => <span key={i} style={{ ...pop(lt, CAP + i * 0.25, 0.3), fontFamily: HEAVY, fontWeight: 900, fontSize: 34, color: i === 1 ? C.yellow : "#fff", textShadow: "0 3px 0 #000, 0 0 12px #000" }}>{w}</span>)}
            </div>
          ) : null}
        </Phone>
      </Abs>
      <Abs x={560} y={470} w={440} style={{ display: "flex", flexDirection: "column", gap: 26 }}>
        {[{ t: "Auto Captions", i: "cc", at: CAP, c: C.yellow }, { t: "Remove BG", i: "user", at: BG, c: C.green }, { t: "Templates", i: "folder", at: TPL, c: C.pink }].map((r) => (
          <div key={r.t} style={{ ...pop(lt, r.at - 0.1, 0.38, 0.4) }}>
            <Glass style={{ padding: "22px 26px", display: "flex", alignItems: "center", gap: 18, background: "rgba(20,16,31,0.88)", border: `2.5px solid ${r.c}` }}>
              <div style={{ width: 70, height: 70, borderRadius: 20, background: `${r.c}33`, display: "flex", alignItems: "center", justifyContent: "center" }}><Icon name={r.i} size={44} color={r.c} /></div>
              <span style={{ flex: 1, fontFamily: HEAVY, fontWeight: 800, fontSize: 34, color: "#fff" }}>{r.t}</span>
              {lt > r.at + 0.4 ? <Icon name="check" size={40} color={C.green} sw={3} /> : null}
            </Glass>
          </div>
        ))}
        <div style={{ display: "flex", gap: 14, ...rise(lt, TPL + 0.2, 0.4, 40) }}>
          {[5, 8, 10].map((c, i) => <div key={c} style={{ width: 128, height: 200, borderRadius: 18, overflow: "hidden", position: "relative", border: `2px solid ${C.line}`, transform: `rotate(${(i - 1) * 5}deg)` }}><ReelScreen clip={c} offset={c * 9} ui={false} /></div>)}
        </div>
      </Abs>
      <Abs x={0} y={1190} w={1080} style={{ display: "flex", justifyContent: "center", ...pop(lt, 0.9, 0.35) }}><Chip color={C.green} style={{ fontSize: 28, padding: "10px 22px" }}>FREE VERSION</Chip></Abs>
    </AbsoluteFill>
  );
};
export const d3CapCutSfx: Cue[] = [{ at: 0.05, sfx: "pop", vol: 0.4 }, { at: 3.8, sfx: "pop", vol: 0.35 }, { at: 3.9, sfx: "typing", vol: 0.2, dur: 0.7 }, { at: 5.1, sfx: "whoosh", vol: 0.3 }, { at: 5.6, sfx: "sparkle", vol: 0.2 }, { at: 6.5, sfx: "pop", vol: 0.35 }, { at: 6.8, sfx: "click", vol: 0.3 }];

// ------------------------------------------------------------------ 3. DaVinci Resolve: timeline + colour wheels, NO WATERMARK
const WheelC: React.FC<{ lt: number; hue: number; at: number; label: string }> = ({ lt, hue, at, label }) => {
  const k = eOut(k01(lt, at, 0.8)), a = (hue + k * 60) * (Math.PI / 180), r = 46 * k;
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
      <div style={{ width: 170, height: 170, borderRadius: 85, background: "conic-gradient(red, yellow, lime, cyan, blue, magenta, red)", position: "relative", boxShadow: "0 0 24px rgba(0,0,0,0.6)" }}>
        <div style={{ position: "absolute", inset: 10, borderRadius: "50%", background: "radial-gradient(circle, rgba(40,40,50,0.55) 0%, rgba(40,40,50,0.15) 70%)" }} />
        <div style={{ position: "absolute", left: 85 + Math.cos(a) * r - 12, top: 85 + Math.sin(a) * r - 12, width: 24, height: 24, borderRadius: 12, border: "4px solid #fff", boxShadow: "0 0 10px #000" }} />
      </div>
      <span style={{ fontFamily: HEAVY, fontWeight: 700, fontSize: 24, color: C.sub }}>{label}</span>
    </div>
  );
};
export const D3Davinci: React.FC<SceneProps> = ({ lt }) => {
  const WM = 5.6, GRADE = 7.3;
  const ph = 60 + ((lt * 110) % 760);
  const grade = eOut(k01(lt, GRADE, 0.8));
  const clips = [[[0, 220, C.violet], [230, 200, C.violet], [440, 300, C.violet], [750, 90, C.violet]], [[60, 300, C.green], [380, 260, C.green]], [[0, 840, C.orange]]] as [number, number, string][][];
  return (
    <AbsoluteFill>
      <Header lt={lt} n={3} name="DAVINCI RESOLVE" tag="ZERO WATERMARK" color={C.orange} />
      <Abs x={center(980)} y={390} w={980} style={rise(lt, 0.3, 0.45, 60)}>
        <Glass style={{ padding: 24, background: "rgba(16,14,24,0.92)" }}>
          <div style={{ height: 300, borderRadius: 18, overflow: "hidden", position: "relative" }}>
            <div style={{ position: "absolute", inset: 0, filter: `saturate(${0.35 + 0.9 * grade}) contrast(${0.85 + 0.2 * grade}) sepia(${0.25 * grade}) hue-rotate(${-8 * grade}deg)` }}><ReelScreen clip={7} offset={40} ui={false} /></div>
            <div style={{ position: "absolute", left: 16, top: 12, padding: "4px 14px", borderRadius: 10, background: "rgba(0,0,0,0.6)", fontFamily: MONO, fontSize: 20, color: "#fff" }}>{grade > 0.5 ? "GRADED" : "LOG"}</div>
          </div>
          <div style={{ marginTop: 18, position: "relative", height: 190, borderRadius: 14, background: "rgba(0,0,0,0.4)", padding: "16px 0 0 70px", boxSizing: "border-box" }}>
            {clips.map((row, ri) => (
              <div key={ri} style={{ position: "relative", height: 50, marginBottom: 8 }}>
                <span style={{ position: "absolute", left: -56, top: 10, fontFamily: MONO, fontSize: 20, color: C.sub }}>{["V1", "V2", "A1"][ri]}</span>
                {row.map(([x, w, c], ci) => <div key={ci} style={{ position: "absolute", left: x, width: w * clamp((lt - 0.5 - ci * 0.15 - ri * 0.2) / 0.4), height: 46, borderRadius: 8, background: `${c}cc`, border: `2px solid ${c}` }} />)}
              </div>
            ))}
            <div style={{ position: "absolute", left: 70 + ph, top: 0, bottom: 0, width: 4, background: C.red, boxShadow: `0 0 12px ${C.red}` }} />
          </div>
          <div style={{ marginTop: 22, display: "flex", justifyContent: "space-around", ...rise(lt, GRADE - 0.4, 0.4, 40) }}>
            <WheelC lt={lt} hue={200} at={GRADE} label="Lift" /><WheelC lt={lt} hue={30} at={GRADE + 0.15} label="Gamma" /><WheelC lt={lt} hue={50} at={GRADE + 0.3} label="Gain" />
          </div>
        </Glass>
      </Abs>
      {lt > WM ? (
        <Abs x={0} y={620} w={1080} style={{ display: "flex", justifyContent: "center", ...pop(lt, WM, 0.4, 2.4) }}>
          <div style={{ transform: shake(lt, WM + 0.15, 14) }}><Stamp color={C.green} rot={-7} size={96}>NO WATERMARK</Stamp></div>
        </Abs>
      ) : null}
    </AbsoluteFill>
  );
};
export const d3DavinciSfx: Cue[] = [{ at: 0.05, sfx: "pop", vol: 0.4 }, { at: 0.6, sfx: "click", vol: 0.25 }, { at: 0.9, sfx: "click", vol: 0.25 }, { at: 5.6, sfx: "punch", vol: 0.45 }, { at: 5.62, sfx: "boom", vol: 0.25 }, { at: 7.3, sfx: "whoosh", vol: 0.25 }, { at: 8.0, sfx: "sparkle", vol: 0.2 }];

// ------------------------------------------------------------------ 4. OpusClip: paste a long video link -> viral Shorts
export const D3Opus: React.FC<SceneProps> = ({ lt }) => {
  const LINK = "youtube.com/watch?v=long-video", TY = 3.8, GO = 5.2, CARDS = 5.8;
  const going = lt >= GO, done = lt >= CARDS;
  return (
    <AbsoluteFill>
      <Header lt={lt} n={4} name="OPUSCLIP" tag="LONG → SHORTS" color={C.pink} />
      <Abs x={center(960)} y={400} w={960} style={rise(lt, 0.3, 0.45, 60)}>
        <Glass style={{ padding: "26px 28px", background: "rgba(20,16,31,0.9)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <Icon name="link" size={48} color={C.pink} />
            <div style={{ flex: 1, height: 84, borderRadius: 20, border: `2.5px solid ${lt > TY && !going ? C.pink : C.line}`, display: "flex", alignItems: "center", padding: "0 24px", fontFamily: MONO, fontSize: 28, color: "#fff", overflow: "hidden", whiteSpace: "nowrap" }}>
              {lt > TY ? <>{typed(LINK, lt, TY, 24)}{!going ? <span style={{ opacity: Math.floor(lt * 3) % 2 }}>|</span> : null}</> : <span style={{ color: C.sub }}>Paste video link…</span>}
            </div>
            <div style={{ padding: "22px 28px", borderRadius: 20, background: going ? C.green : `linear-gradient(150deg, ${C.pink}, ${C.violet})`, color: "#fff", fontFamily: HEAVY, fontWeight: 800, fontSize: 30, transform: lt > GO - 0.05 && lt < GO + 0.1 ? "scale(0.92)" : "none" }}>{going ? "✓" : "Get clips"}</div>
          </div>
          {going && !done ? (
            <div style={{ marginTop: 20, height: 16, borderRadius: 8, background: "rgba(255,255,255,0.1)", overflow: "hidden" }}><div style={{ width: `${100 * clamp((lt - GO) / (CARDS - GO))}%`, height: "100%", background: `linear-gradient(90deg, ${C.pink}, ${C.yellow})` }} /></div>
          ) : null}
        </Glass>
      </Abs>
      <Tap lt={lt} at={GO - 0.05} x={center(960) + 850} y={470} />
      <Abs x={center(1000)} y={600} w={1000} style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 22 }}>
        {[0, 1, 2, 3, 4, 5].map((i) => {
          const at = CARDS + i * 0.16, score = [98, 94, 91, 89, 87, 84][i];
          return (
            <div key={i} style={{ ...pop(lt, at, 0.4, 0.3), width: 200, height: 300, borderRadius: 22, overflow: "hidden", position: "relative", border: `2.5px solid ${i === 0 ? C.yellow : C.line}`, boxShadow: i === 0 ? `0 0 30px ${C.yellow}88` : "0 14px 30px rgba(0,0,0,0.5)" }}>
              <ReelScreen clip={i + 1} offset={i * 31} ui={false} />
              <div style={{ position: "absolute", left: 10, top: 10, padding: "4px 12px", borderRadius: 10, background: i === 0 ? C.yellow : "rgba(0,0,0,0.65)", fontFamily: HEAVY, fontWeight: 900, fontSize: 22, color: i === 0 ? C.dark : "#fff" }}>{score} 🔥</div>
            </div>
          );
        })}
      </Abs>
      {lt > CARDS + 1.2 ? <Abs x={0} y={1180} w={1080} style={{ display: "flex", justifyContent: "center", ...pop(lt, CARDS + 1.2, 0.35) }}><Chip icon="play" color={C.pink} style={{ fontSize: 28, padding: "10px 22px" }}>6 VIRAL SHORTS READY</Chip></Abs> : null}
    </AbsoluteFill>
  );
};
export const d3OpusSfx: Cue[] = [{ at: 0.05, sfx: "pop", vol: 0.4 }, { at: 3.8, sfx: "typing", vol: 0.25, dur: 1.2 }, { at: 5.15, sfx: "click", vol: 0.5 }, { at: 5.25, sfx: "riser", vol: 0.1 },
  ...[0, 1, 2, 3, 4, 5].map((i) => ({ at: 5.8 + i * 0.16, sfx: "pop" as Sfx, vol: 0.3 })), { at: 7.0, sfx: "ding", vol: 0.3 }];

// ------------------------------------------------------------------ 5. FFmpeg + Whisper in a terminal, then Claude glows
const TERM: { at: number; t: string; c?: string; cmd?: boolean }[] = [
  { at: 1.6, t: "ffmpeg -i raw.mp4 -vf scale=1080:1920 reel.mp4", cmd: true },
  { at: 3.4, t: "✓ reel.mp4  1080x1920  30fps", c: C.green },
  { at: 3.9, t: "whisper vo.mp3 --language hi", cmd: true },
  { at: 5.4, t: "[00:00.0] Day 3 of learning AI…", c: C.yellow },
  { at: 5.8, t: "✓ vo.srt  word timings saved", c: C.green },
];
export const D3Terminal: React.FC<SceneProps> = ({ lt }) => {
  const CL = 6.1, glow = eOut(k01(lt, CL, 0.6));
  return (
    <AbsoluteFill>
      <Header lt={lt} n={5} name="FFMPEG + WHISPER" tag="100% OPEN SOURCE" color={C.yellow} />
      <Abs x={0} y={330} w={1080} style={{ display: "flex", justifyContent: "center", ...pop(lt, 0.7, 0.35, 2) }}><div style={{ transform: shake(lt, 0.85, 10) }}><Stamp color={C.pink} rot={4} size={50}>MERA FAVORITE ❤</Stamp></div></Abs>
      <Abs x={center(980)} y={460} w={980} style={rise(lt, 0.3, 0.45, 60)}>
        <Glass style={{ padding: 0, overflow: "hidden", background: "rgba(8,8,14,0.94)", border: `2px solid ${C.yellow}55` }}>
          <div style={{ display: "flex", gap: 10, padding: "16px 22px", background: "rgba(255,255,255,0.06)" }}>{[C.red, C.yellow, C.green].map((c) => <div key={c} style={{ width: 16, height: 16, borderRadius: 8, background: c }} />)}<span style={{ marginLeft: 14, fontFamily: MONO, fontSize: 20, color: C.sub }}>terminal</span></div>
          <div style={{ padding: "22px 26px", minHeight: 330, fontFamily: MONO, fontSize: 26, lineHeight: 1.7 }}>
            {TERM.map((l, i) => (lt < l.at ? null : (
              <div key={i} style={{ color: l.c ?? "#fff", whiteSpace: "nowrap", overflow: "hidden" }}>
                {l.cmd ? <span style={{ color: C.green }}>$ </span> : null}
                {l.cmd ? typed(l.t, lt, l.at, 30) : l.t}
              </div>
            )))}
          </div>
        </Glass>
      </Abs>
      {lt > CL - 0.2 ? (
        <Abs x={0} y={940} w={1080} style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 26, ...pop(lt, CL, 0.45, 0.3) }}>
          <Chip color={C.yellow} style={{ fontSize: 30, padding: "12px 22px" }}>FFMPEG</Chip>
          <span style={{ fontFamily: DISPLAY, fontSize: 60, color: "#fff" }}>+</span>
          <Chip color={C.yellow} style={{ fontSize: 30, padding: "12px 22px" }}>WHISPER</Chip>
          <span style={{ fontFamily: DISPLAY, fontSize: 60, color: "#fff" }}>+</span>
          <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "14px 26px", borderRadius: 999, background: `linear-gradient(150deg, ${C.orange}, #d97757)`, boxShadow: `0 0 ${30 + 50 * glow * (0.8 + 0.2 * Math.sin(lt * 6))}px ${C.orange}`, fontFamily: HEAVY, fontWeight: 900, fontSize: 32, color: "#fff" }}>
            <Icon name="spark" size={36} color="#fff" sw={2.4} />CLAUDE
          </div>
        </Abs>
      ) : null}
      {lt > 8.9 ? <Abs x={0} y={1090} w={1080} style={{ textAlign: "center", ...pop(lt, 8.9, 0.4, 0.5) }}><span style={{ fontFamily: DISPLAY, fontSize: 92, letterSpacing: 3, background: `linear-gradient(175deg, ${C.yellow}, ${C.orange})`, WebkitBackgroundClip: "text", color: "transparent", filter: `drop-shadow(0 0 30px ${C.orange}aa)` }}>ASLI MAGIC ✨</span></Abs> : null}
    </AbsoluteFill>
  );
};
export const d3TerminalSfx: Cue[] = [{ at: 0.05, sfx: "whoosh", vol: 0.35 }, { at: 0.1, sfx: "riser", vol: 0.1 }, { at: 0.7, sfx: "pop", vol: 0.35 }, { at: 1.6, sfx: "typing", vol: 0.25, dur: 1.5 }, { at: 3.4, sfx: "ding", vol: 0.2 },
  { at: 3.9, sfx: "typing", vol: 0.25, dur: 1.0 }, { at: 5.8, sfx: "ding", vol: 0.2 }, { at: 6.1, sfx: "boom", vol: 0.25 }, { at: 6.15, sfx: "sparkle", vol: 0.25 }, { at: 8.9, sfx: "sparkle", vol: 0.3 }];

// ------------------------------------------------------------------ 6. CTA: Day 4 teaser (silence removal), follow, comment "DAY 3"
export const D3Cta: React.FC<SceneProps> = ({ lt, handle }) => {
  const CUT = 2.2, FOL = 5.7, TY = 8.0, POST = 9.3;
  const cut = eio(k01(lt, CUT, 0.9)), following = lt >= FOL, posted = lt >= POST;
  const segs = [[0, 150, 1], [150, 90, 0], [240, 170, 1], [410, 70, 0], [480, 200, 1], [680, 60, 0], [740, 130, 1]] as [number, number, number][];
  let x2 = 0;
  const lay = segs.map(([x, w, sp]) => { const nx = x2; if (sp) x2 += w; return { x, w, sp, nx }; });
  return (
    <AbsoluteFill>
      <DayBadge />
      <Abs x={0} y={180} w={1080} style={{ textAlign: "center", ...rise(lt, 0.1, 0.35, 30) }}><span style={{ fontFamily: HEAVY, fontWeight: 800, fontSize: 44, color: "#fff", letterSpacing: 8 }}>KAL</span></Abs>
      <Abs x={0} y={230} w={1080} style={{ textAlign: "center", ...pop(lt, 0.25, 0.4, 2.2) }}>
        <div style={{ transform: shake(lt, 0.4, 12), fontFamily: DISPLAY, fontSize: 170, lineHeight: 1.05, letterSpacing: 4, background: `linear-gradient(175deg, ${C.yellow}, ${C.orange} 70%, ${C.pink})`, WebkitBackgroundClip: "text", color: "transparent", filter: `drop-shadow(0 0 40px ${C.orange}aa)` }}>DAY 4</div>
      </Abs>
      <Abs x={0} y={430} w={1080} style={{ display: "flex", justifyContent: "center", ...pop(lt, 0.9, 0.35) }}><Chip icon="scissors" color={C.pink} style={{ fontSize: 34 }}>1-CLICK SILENCE REMOVAL</Chip></Abs>
      <Abs x={center(960)} y={560} w={960} style={{ ...rise(lt, 1.2, 0.4, 40), opacity: rise(lt, 1.2, 0.4, 40).opacity as number * (1 - clamp((lt - FOL + 0.6) / 0.4)) }}>
        <Glass style={{ padding: "26px 40px", background: "rgba(20,16,31,0.88)", height: 190, position: "relative" }}>
          {lay.map((s, i) => {
            const x = s.sp ? s.x + (s.nx - s.x) * cut : s.x;
            const op = s.sp ? 1 : 1 - clamp(cut * 2);
            return (
              <div key={i} style={{ position: "absolute", left: 40 + x, top: 40, width: s.w - 6, height: 110, borderRadius: 12, background: s.sp ? `${C.violet}55` : `${C.red}33`, border: `2px solid ${s.sp ? C.violet : C.red}`, opacity: op,
                display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
                {s.sp ? <div style={{ display: "flex", gap: 4, alignItems: "center" }}>{Array.from({ length: Math.floor(s.w / 14) }, (_, j) => <div key={j} style={{ width: 6, height: 20 + 60 * Math.abs(Math.sin(j * 1.7 + i)), borderRadius: 3, background: "#c4b5fd" }} />)}</div>
                  : <span style={{ fontFamily: HEAVY, fontWeight: 800, fontSize: 22, color: C.red }}>{i === 3 ? "umm" : "…"}</span>}
              </div>
            );
          })}
        </Glass>
      </Abs>
      <Abs x={center(920)} y={lt > FOL - 0.6 ? 560 : 820} w={920} style={rise(lt, FOL - 0.9, 0.4, 60)}>
        <Glass style={{ padding: "24px 28px", display: "flex", alignItems: "center", gap: 22, background: "rgba(20,16,31,0.88)" }}>
          <div style={{ width: 100, height: 100, borderRadius: 50, background: `conic-gradient(${C.yellow}, ${C.pink}, ${C.violet}, ${C.yellow})`, padding: 5, boxSizing: "border-box" }}>
            <div style={{ width: "100%", height: "100%", borderRadius: "50%", background: "#221d33", display: "flex", alignItems: "center", justifyContent: "center" }}><Icon name="user" size={52} color="#fff" /></div>
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontFamily: HEAVY, fontWeight: 800, fontSize: 34, color: "#fff" }}>{handle}</div>
            <div style={{ fontFamily: HEAVY, fontWeight: 500, fontSize: 24, color: C.sub }}>100 Days of AI Editing</div>
          </div>
          <div style={{ padding: "18px 30px", borderRadius: 20, background: following ? "rgba(255,255,255,0.12)" : `linear-gradient(150deg, ${C.violet}, ${C.pink})`, border: following ? `2px solid ${C.green}` : "none", color: following ? C.green : "#fff", fontFamily: HEAVY, fontWeight: 800, fontSize: 28 }}>{following ? "Following ✓" : "Follow"}</div>
        </Glass>
      </Abs>
      <Tap lt={lt} at={FOL - 0.05} x={center(920) + 800} y={634} />
      {lt > TY - 0.6 ? (
        <Abs x={center(920)} y={780} w={920} style={rise(lt, TY - 0.6, 0.4, 60)}>
          <Glass style={{ padding: "22px 24px", background: "rgba(20,16,31,0.88)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <Icon name="chat" size={44} color={C.yellow} />
              <div style={{ flex: 1, height: 72, borderRadius: 36, border: `2.5px solid ${lt > TY && !posted ? C.yellow : C.line}`, display: "flex", alignItems: "center", padding: "0 26px", fontFamily: HEAVY, fontWeight: 800, fontSize: 32, color: "#fff" }}>
                {lt > TY && !posted ? <>{typed("DAY 3", lt, TY, 7)}<span style={{ opacity: Math.floor(lt * 3) % 2 }}>|</span></> : posted ? <span style={{ color: C.sub, fontWeight: 600 }}>Add a comment…</span> : <span style={{ color: C.sub, fontWeight: 600 }}>Add a comment…</span>}
              </div>
              <div style={{ padding: "16px 24px", borderRadius: 18, background: posted ? C.green : C.pink, color: "#fff", fontFamily: HEAVY, fontWeight: 800, fontSize: 26 }}>{posted ? "Sent ✓" : "Post"}</div>
            </div>
            {posted ? (
              <div style={{ marginTop: 18, padding: "16px 20px", borderRadius: 20, background: "rgba(139,92,246,0.18)", border: `2px solid ${C.violet}`, ...pop(lt, POST + 0.2, 0.32, 0.7) }}>
                <div style={{ fontFamily: HEAVY, fontWeight: 800, fontSize: 26, color: "#fff" }}>{handle} <span style={{ fontWeight: 500, color: C.sub, fontSize: 22 }}>· reply</span></div>
                <div style={{ fontFamily: HEAVY, fontWeight: 600, fontSize: 25, color: C.sub }}>Ye rahi 5 free tools ki list ✓</div>
              </div>
            ) : null}
          </Glass>
        </Abs>
      ) : null}
      <Tap lt={lt} at={POST - 0.05} x={center(920) + 830} y={838} />
      {lt > TY - 0.6 ? <Abs x={0} y={posted ? 1090 : 960} w={1080} style={{ textAlign: "center", ...pop(lt, TY - 0.3, 0.4, 1.8) }}><span style={{ fontFamily: DISPLAY, fontSize: 120, letterSpacing: 4, color: C.yellow, filter: `drop-shadow(0 0 30px ${C.orange})` }}>"DAY 3"</span></Abs> : null}
    </AbsoluteFill>
  );
};
export const d3CtaSfx: Cue[] = [{ at: 0.25, sfx: "boom", vol: 0.35 }, { at: 0.9, sfx: "pop", vol: 0.35 }, { at: 2.2, sfx: "whoosh", vol: 0.3 }, { at: 3.0, sfx: "ding", vol: 0.25 }, { at: 5.65, sfx: "click", vol: 0.5 }, { at: 5.7, sfx: "pop", vol: 0.35 },
  { at: 7.7, sfx: "punch", vol: 0.3 }, { at: 8.0, sfx: "typing", vol: 0.25, dur: 0.8 }, { at: 9.25, sfx: "click", vol: 0.5 }, { at: 9.5, sfx: "ding", vol: 0.35 }, { at: 9.7, sfx: "sparkle", vol: 0.25 }];

export const DAY3_SCENES: Record<string, { C: React.FC<SceneProps>; sfx: Cue[] }> = {
  d3hook: { C: D3Hook, sfx: d3HookSfx }, d3adobe: { C: D3Adobe, sfx: d3AdobeSfx }, d3capcut: { C: D3CapCut, sfx: d3CapCutSfx }, d3davinci: { C: D3Davinci, sfx: d3DavinciSfx },
  d3opus: { C: D3Opus, sfx: d3OpusSfx }, d3terminal: { C: D3Terminal, sfx: d3TerminalSfx }, d3cta: { C: D3Cta, sfx: d3CtaSfx },
};
