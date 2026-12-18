import React from "react";
import { AbsoluteFill } from "remotion";
import { Abs, DayBadge, Header, Tap, center, shake } from "./day3";
import { C, Chip, DISPLAY, Glass, HEAVY, Icon, MONO, Phone, ReelScreen, Stamp, clamp, eOut, eio, k01, pop, rise, typed } from "./ui";

// Day 4 / 100 "remove silence and umm-uhh in 1 click" scenes. Tools are shown by name with drawn UI, never with their real logos.
type SceneProps = { lt: number; d: number; handle: string };
type Sfx = "click" | "pop" | "ding" | "typing" | "whoosh" | "boom" | "sparkle" | "shutter" | "punch" | "glitch" | "riser";
type Cue = { at: number; sfx: Sfx; vol?: number; dur?: number };
const DAY = 4;

// a strip of speech blocks with silence gaps; `cut` 0..1 removes the gaps and slides the speech together
type Seg = { w: number; sp: boolean; label?: string };
const Strip: React.FC<{ segs: Seg[]; cut: number; hot: number; h?: number; color?: string; lt: number }> = ({ segs, cut, hot, h = 120, color = C.violet, lt }) => {
  let x = 0, x2 = 0;
  return (
    <div style={{ position: "relative", height: h }}>
      {segs.map((s, i) => {
        const x0 = x, nx = x2;
        x += s.w;
        if (s.sp) x2 += s.w;
        const left = s.sp ? x0 + (nx - x0) * cut : x0;
        const op = s.sp ? 1 : 1 - clamp(cut * 2.2);
        const sc = s.sp ? 1 : 1 - 0.6 * clamp(cut * 2);
        return (
          <div key={i} style={{ position: "absolute", left, top: 0, width: s.w - 6, height: h, borderRadius: 12, opacity: op, transform: `scaleY(${sc})`, overflow: "hidden",
            background: s.sp ? `${color}55` : `rgba(244,63,94,${0.12 + 0.3 * hot})`, border: `2px solid ${s.sp ? color : C.red}`, display: "flex", alignItems: "center", justifyContent: "center" }}>
            {s.sp ? (
              <div style={{ display: "flex", gap: 4, alignItems: "center" }}>
                {Array.from({ length: Math.max(1, Math.floor(s.w / 13)) }, (_, j) => <div key={j} style={{ width: 6, height: (0.2 + 0.6 * Math.abs(Math.sin(j * 1.7 + i + lt * 4))) * h, borderRadius: 3, background: "#c4b5fd" }} />)}
              </div>
            ) : <span style={{ fontFamily: HEAVY, fontWeight: 800, fontSize: 22, color: C.red, whiteSpace: "nowrap" }}>{s.label ?? "···"}</span>}
          </div>
        );
      })}
    </div>
  );
};

// ------------------------------------------------------------------ 0. hook: DAY 4 / 100, a long waveform full of silences and umm-uhh, snipped in 1 click
const HOOK_SEGS: Seg[] = [{ w: 120, sp: true }, { w: 70, sp: false }, { w: 140, sp: true }, { w: 80, sp: false, label: "umm" }, { w: 110, sp: true }, { w: 60, sp: false }, { w: 130, sp: true }, { w: 80, sp: false, label: "uhh" }, { w: 90, sp: true }];
export const D4Hook: React.FC<SceneProps> = ({ lt }) => {
  const HOT = 4.6, SNIP = 7.3, cut = eio(k01(lt, SNIP + 0.1, 0.8)), hot = eOut(k01(lt, HOT, 0.4)) * (1 - cut);
  return (
    <AbsoluteFill style={{ transform: `scale(${1 + 0.05 * eio(clamp(lt / 9))})` }}>
      <Abs x={0} y={150} w={1080} style={{ display: "flex", justifyContent: "center", ...pop(lt, 0.05, 0.45, 2.2) }}>
        <div style={{ transform: shake(lt, 0.25, 16), display: "flex", alignItems: "baseline", gap: 18 }}>
          <span style={{ fontFamily: DISPLAY, fontSize: 210, lineHeight: 1, letterSpacing: 4, background: `linear-gradient(175deg, ${C.yellow}, ${C.orange} 75%)`, WebkitBackgroundClip: "text", color: "transparent", filter: `drop-shadow(0 0 40px ${C.orange}99)` }}>DAY 4</span>
          <span style={{ fontFamily: DISPLAY, fontSize: 96, color: "#fff", opacity: 0.85 }}>/100</span>
        </div>
      </Abs>
      <Abs x={0} y={410} w={1080} style={{ textAlign: "center", ...rise(lt, 0.6, 0.4, 30) }}>
        <span style={{ fontFamily: HEAVY, fontWeight: 800, fontSize: 40, color: "#fff", letterSpacing: 6 }}>AI VIDEO EDITING</span>
      </Abs>
      <Abs x={center(980)} y={520} w={980} style={rise(lt, 1.9, 0.45, 60)}>
        <Glass style={{ padding: "28px 50px", background: "rgba(20,16,31,0.88)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 18, fontFamily: HEAVY, fontWeight: 700, fontSize: 26, color: C.sub }}>
            <span>raw_video.mp4</span><span style={{ color: cut > 0.5 ? C.green : C.red }}>{cut > 0.5 ? "CLEAN ✓" : lt > HOT ? "silence + umm-uhh" : "12:40"}</span>
          </div>
          <Strip segs={HOOK_SEGS} cut={cut} hot={hot} lt={lt} h={150} />
        </Glass>
      </Abs>
      {[{ t: "umm…", x: 330, y: 810, at: 5.4 }, { t: "uhh…", x: 760, y: 810, at: 5.75 }].map((b, i) => (lt > b.at && cut < 0.4 ? (
        <Abs key={i} x={b.x - 80} y={b.y} w={160} style={{ display: "flex", justifyContent: "center", ...pop(lt, b.at, 0.35, 0.3), opacity: 1 - clamp(cut * 3) }}>
          <div style={{ padding: "10px 22px", borderRadius: 22, background: C.red, fontFamily: HEAVY, fontWeight: 900, fontSize: 34, color: "#fff", boxShadow: `0 0 26px ${C.red}aa` }}>{b.t}</div>
        </Abs>
      ) : null))}
      {lt > SNIP - 0.1 && lt < SNIP + 0.9 ? (
        <Abs x={0} y={600} w={1080} style={{ display: "flex", justifyContent: "center", opacity: 1 - clamp((lt - SNIP - 0.5) / 0.4) }}>
          <div style={{ transform: `rotate(${-30 + 60 * clamp((lt - SNIP) / 0.3)}deg) scale(${1.4})` }}><Icon name="scissors" size={130} color={C.yellow} sw={2.4} /></div>
        </Abs>
      ) : null}
      {lt > SNIP ? <Abs x={0} y={900} w={1080} style={{ display: "flex", justifyContent: "center", ...pop(lt, SNIP, 0.4, 2.2) }}><div style={{ transform: shake(lt, SNIP + 0.15, 14) }}><Stamp color={C.green} rot={-5} size={92}>10 SECOND MEIN ✓</Stamp></div></Abs> : null}
    </AbsoluteFill>
  );
};
export const d4HookSfx: Cue[] = [{ at: 0.05, sfx: "boom", vol: 0.4 }, { at: 0.08, sfx: "whoosh", vol: 0.3 }, { at: 1.9, sfx: "pop", vol: 0.3 }, { at: 4.6, sfx: "glitch", vol: 0.18 }, { at: 5.4, sfx: "pop", vol: 0.35 }, { at: 5.75, sfx: "pop", vol: 0.35 },
  { at: 7.3, sfx: "shutter", vol: 0.55 }, { at: 7.4, sfx: "whoosh", vol: 0.35 }, { at: 7.6, sfx: "punch", vol: 0.35 }, { at: 8.2, sfx: "ding", vol: 0.3 }];

// ------------------------------------------------------------------ 1. why: half a second of pause = swipe; 1 hour by hand vs 1 click with AI
export const D4Why: React.FC<SceneProps> = ({ lt }) => {
  const PAUSE = 2.3, SWIPE = 3.8, HR = 6.0, CLK = 7.8;
  const sw = eio(k01(lt, SWIPE, 0.45)), clk = lt >= CLK;
  return (
    <AbsoluteFill>
      <DayBadge day={DAY} />
      <Abs x={0} y={170} w={1080} style={{ textAlign: "center", ...pop(lt, 0.05, 0.4, 0.4) }}><span style={{ fontFamily: DISPLAY, fontSize: 92, color: "#fff", letterSpacing: 3 }}>KYUN ZAROORI?</span></Abs>
      <Abs x={80} y={330} style={{ ...rise(lt, 0.2, 0.45, 80), transform: `${rise(lt, 0.2, 0.45, 80).transform} rotate(-4deg)` }}>
        <Phone w={330} glow={sw > 0.5 ? C.red : C.violet}>
          <div style={{ position: "absolute", inset: 0, transform: `translateY(${-100 * sw}%)` }}><ReelScreen clip={4} offset={30} /></div>
          <div style={{ position: "absolute", inset: 0, transform: `translateY(${100 * (1 - sw)}%)` }}><ReelScreen clip={9} offset={10} handle="@kisi_aur_ka" /></div>
          {lt > PAUSE && sw < 0.2 ? (
            <div style={{ position: "absolute", left: 0, right: 0, top: "42%", display: "flex", justifyContent: "center", ...pop(lt, PAUSE, 0.3) }}>
              <div style={{ padding: "8px 18px", borderRadius: 14, background: "rgba(0,0,0,0.75)", fontFamily: MONO, fontSize: 24, color: C.yellow }}>⏸ 0.5s…</div>
            </div>
          ) : null}
        </Phone>
      </Abs>
      {lt > SWIPE - 0.3 && lt < SWIPE + 0.8 ? (
        <div style={{ position: "absolute", left: 230, top: 830 - 330 * eio(k01(lt, SWIPE - 0.1, 0.5)), width: 60, height: 60, borderRadius: 30, background: "rgba(255,255,255,0.85)", boxShadow: "0 0 30px #fff", opacity: 1 - clamp((lt - SWIPE - 0.4) / 0.4) }} />
      ) : null}
      <Abs x={470} y={400} w={540} style={{ display: "flex", flexDirection: "column", gap: 20, alignItems: "flex-start" }}>
        {lt > PAUSE ? <div style={pop(lt, PAUSE, 0.35, 0.4)}><Chip icon="clock" color={C.yellow} style={{ fontSize: 34 }}>0.5s PAUSE</Chip></div> : null}
        {lt > SWIPE ? <div style={{ ...pop(lt, SWIPE + 0.1, 0.4, 2), marginLeft: 20 }}><div style={{ transform: shake(lt, SWIPE + 0.25, 12) }}><Stamp color={C.red} rot={-6} size={78}>= SWIPE</Stamp></div></div> : null}
      </Abs>
      {lt > HR - 1.1 ? (
        <Abs x={470} y={720} w={540} style={rise(lt, HR - 1.1, 0.4, 50)}>
          <Glass style={{ padding: "24px 26px", background: "rgba(20,16,31,0.9)", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div style={{ textAlign: "center", opacity: clk ? 0.45 : 1 }}>
              <div style={{ fontFamily: HEAVY, fontWeight: 700, fontSize: 22, color: C.sub }}>MANUALLY</div>
              <div style={{ position: "relative", fontFamily: DISPLAY, fontSize: 84, color: C.red, ...pop(lt, HR, 0.35, 0.4) }}>1 HR
                {clk ? <div style={{ position: "absolute", left: -6, right: -6, top: "50%", height: 8, borderRadius: 4, background: "#fff", transform: `scaleX(${eOut(k01(lt, CLK, 0.25))}) rotate(-8deg)`, transformOrigin: "0 50%" }} /> : null}
              </div>
            </div>
            <span style={{ fontFamily: DISPLAY, fontSize: 64, color: "#fff" }}>→</span>
            <div style={{ textAlign: "center" }}>
              <div style={{ fontFamily: HEAVY, fontWeight: 700, fontSize: 22, color: C.sub }}>AI SE</div>
              <div style={{ fontFamily: DISPLAY, fontSize: 84, color: C.green, ...pop(lt, CLK, 0.4, 0.3), filter: `drop-shadow(0 0 20px ${C.green})` }}>1 CLICK</div>
            </div>
          </Glass>
        </Abs>
      ) : null}
    </AbsoluteFill>
  );
};
export const d4WhySfx: Cue[] = [{ at: 0.05, sfx: "pop", vol: 0.35 }, { at: 2.3, sfx: "pop", vol: 0.35 }, { at: 3.75, sfx: "whoosh", vol: 0.45 }, { at: 3.95, sfx: "punch", vol: 0.4 }, { at: 4.9, sfx: "pop", vol: 0.3 }, { at: 6.0, sfx: "punch", vol: 0.3 },
  { at: 7.8, sfx: "click", vol: 0.5 }, { at: 7.85, sfx: "ding", vol: 0.35 }, { at: 7.9, sfx: "sparkle", vol: 0.2 }];

// ------------------------------------------------------------------ 2. CapCut on the phone: Text-based editing -> Remove filler words ON
const WORDS: [string, boolean][] = [["Bhai,", false], ["umm", true], ["aaj", false], ["hum", false], ["uhh", true], ["seekhenge", false], ["ki", false], ["umm", true], ["video", false], ["ki", false], ["uhh", true], ["silence", false], ["kaise", false], ["hatani", false], ["hai", false], ["umm", true]];
export const D4CapCut: React.FC<SceneProps> = ({ lt }) => {
  const TAB = 2.6, ON = 3.85, gone = eOut(k01(lt, ON + 0.15, 0.5)), on = lt >= ON;
  return (
    <AbsoluteFill>
      <Header lt={lt} n={1} name="CAPCUT" tag="PHONE" color={C.green} day={DAY} />
      <Abs x={center(420)} y={350} style={rise(lt, 0.2, 0.45, 80)}>
        <Phone w={420} glow={C.green}>
          <div style={{ position: "absolute", inset: 0, background: "#121018", padding: "70px 22px 0", boxSizing: "border-box" }}>
            <div style={{ height: 230, borderRadius: 16, overflow: "hidden", position: "relative" }}><ReelScreen clip={6} offset={50} ui={false} /></div>
            <div style={{ marginTop: 16, display: "flex", gap: 10 }}>
              {["Captions", "Text-based editing"].map((t, i) => {
                const act = i === 1 && lt > TAB;
                return <div key={t} style={{ padding: "8px 14px", borderRadius: 12, background: act ? C.green : "rgba(255,255,255,0.08)", color: act ? C.dark : C.sub, fontFamily: HEAVY, fontWeight: 800, fontSize: 19 }}>{t}</div>;
              })}
            </div>
            <div style={{ marginTop: 16, display: "flex", flexWrap: "wrap", gap: "8px 8px", minHeight: 210, alignContent: "flex-start", opacity: lt > TAB ? 1 : 0.35 }}>
              {WORDS.map(([w, f], i) => {
                if (f && gone >= 1) return null;
                return <span key={i} style={{ fontFamily: HEAVY, fontWeight: 700, fontSize: 24, padding: f ? "2px 10px" : "2px 2px", borderRadius: 8, background: f && lt > TAB ? `rgba(244,63,94,${0.5 * (1 - gone)})` : "transparent",
                  color: f ? C.red : "#fff", textDecoration: f && on ? "line-through" : "none", opacity: f ? 1 - gone : 1, transform: f ? `scale(${1 - 0.5 * gone})` : "none", display: "inline-block" }}>{w}</span>;
              })}
            </div>
            <div style={{ position: "absolute", left: 22, right: 22, bottom: 40, padding: "16px 18px", borderRadius: 18, background: "rgba(255,255,255,0.08)", border: `2px solid ${on ? C.green : C.line}`, display: "flex", alignItems: "center", gap: 12 }}>
              <span style={{ flex: 1, fontFamily: HEAVY, fontWeight: 800, fontSize: 22, color: "#fff" }}>Remove filler words</span>
              <div style={{ width: 78, height: 44, borderRadius: 22, background: on ? C.green : "rgba(255,255,255,0.2)", position: "relative" }}>
                <div style={{ position: "absolute", top: 4, left: 4 + 34 * eOut(k01(lt, ON, 0.25)), width: 36, height: 36, borderRadius: 18, background: "#fff" }} />
              </div>
            </div>
          </div>
        </Phone>
      </Abs>
      <Tap lt={lt} at={TAB} x={center(420) + 270} y={350 + 70 + 230 + 16 + 18 + 12} />
      <Tap lt={lt} at={ON} x={center(420) + 360} y={350 + 861 - 40 - 40} />
      {lt > ON + 0.6 ? <Abs x={0} y={1225} w={1080} style={{ display: "flex", justifyContent: "center", ...pop(lt, ON + 0.6, 0.35) }}><Chip icon="check" color={C.green} style={{ fontSize: 26, padding: "8px 20px" }}>5 UMM-UHH GAYAB</Chip></Abs> : null}
    </AbsoluteFill>
  );
};
export const d4CapCutSfx: Cue[] = [{ at: 0.05, sfx: "pop", vol: 0.4 }, { at: 2.55, sfx: "click", vol: 0.45 }, { at: 3.8, sfx: "click", vol: 0.5 }, { at: 4.0, sfx: "whoosh", vol: 0.3 }, { at: 4.45, sfx: "ding", vol: 0.3 }];

// ------------------------------------------------------------------ 3. Descript on the laptop: one click "Remove word gaps"
const GAP_SEGS: Seg[] = [{ w: 150, sp: true }, { w: 70, sp: false, label: "0.8s" }, { w: 120, sp: true }, { w: 60, sp: false, label: "0.6s" }, { w: 170, sp: true }, { w: 80, sp: false, label: "1.1s" }, { w: 130, sp: true }];
export const D4Descript: React.FC<SceneProps> = ({ lt }) => {
  const BTN = 2.25, cut = eio(k01(lt, BTN + 0.1, 0.6)), done = lt >= BTN;
  return (
    <AbsoluteFill>
      <Header lt={lt} n={2} name="DESCRIPT" tag="LAPTOP" color={C.violet} day={DAY} />
      <Abs x={center(960)} y={400} w={960} style={rise(lt, 0.15, 0.4, 60)}>
        <div style={{ borderRadius: 26, border: "10px solid #2b2b38", background: "#16131f", overflow: "hidden", boxShadow: `0 30px 60px rgba(0,0,0,0.5), 0 0 40px ${C.violet}55` }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "12px 20px", background: "rgba(255,255,255,0.06)" }}>
            {[C.red, C.yellow, C.green].map((c) => <div key={c} style={{ width: 14, height: 14, borderRadius: 7, background: c }} />)}
            <span style={{ marginLeft: 12, fontFamily: HEAVY, fontWeight: 700, fontSize: 22, color: C.sub }}>Descript · podcast_ep4</span>
          </div>
          <div style={{ padding: "26px 30px" }}>
            <div style={{ fontFamily: HEAVY, fontWeight: 600, fontSize: 30, color: "#fff", lineHeight: 1.6 }}>
              Aaj hum <span style={{ color: done ? "transparent" : C.red, fontSize: done ? 0 : 30 }}>[ ··· ] </span>seekhenge ki <span style={{ color: done ? "transparent" : C.red, fontSize: done ? 0 : 30 }}>[ ··· ] </span>video ki silence <span style={{ color: done ? "transparent" : C.red, fontSize: done ? 0 : 30 }}>[ ··· ] </span>kaise hatani hai
            </div>
            <div style={{ marginTop: 22, padding: "18px 20px", borderRadius: 16, background: "rgba(0,0,0,0.35)" }}><Strip segs={GAP_SEGS} cut={cut} hot={0.6 * (1 - cut)} lt={lt} h={90} /></div>
            <div style={{ marginTop: 22, display: "flex", alignItems: "center", gap: 18 }}>
              <div style={{ padding: "18px 30px", borderRadius: 16, background: done ? C.green : `linear-gradient(150deg, ${C.violet}, ${C.pink})`, color: "#fff", fontFamily: HEAVY, fontWeight: 800, fontSize: 30, transform: lt > BTN - 0.05 && lt < BTN + 0.1 ? "scale(0.93)" : "none" }}>
                {done ? "✓ Gaps removed" : "Remove word gaps"}
              </div>
              {done ? <span style={{ fontFamily: HEAVY, fontWeight: 700, fontSize: 26, color: C.green, ...pop(lt, BTN + 0.5, 0.3) }}>12:40 → 9:10</span> : null}
            </div>
          </div>
        </div>
      </Abs>
      <Tap lt={lt} at={BTN} x={center(960) + 10 + 30 + 170} y={400 + 10 + 50 + 26 + 100 + 22 + 126 + 22 + 40} />
    </AbsoluteFill>
  );
};
export const d4DescriptSfx: Cue[] = [{ at: 0.05, sfx: "pop", vol: 0.4 }, { at: 2.2, sfx: "click", vol: 0.5 }, { at: 2.35, sfx: "whoosh", vol: 0.3 }, { at: 2.8, sfx: "ding", vol: 0.3 }];

// ------------------------------------------------------------------ 4. Auto-Editor (free, open source): one command, clean timeline in 2 seconds
const BEFORE: Seg[] = [{ w: 110, sp: true }, { w: 60, sp: false }, { w: 140, sp: true }, { w: 90, sp: false }, { w: 100, sp: true }, { w: 50, sp: false }, { w: 160, sp: true }, { w: 70, sp: false }, { w: 90, sp: true }];
export const D4Auto: React.FC<SceneProps> = ({ lt }) => {
  const TY = 2.6, OUT1 = 3.7, OUT2 = 4.3, cut = eio(k01(lt, OUT2 - 0.1, 0.7));
  return (
    <AbsoluteFill>
      <Header lt={lt} n={3} name="AUTO-EDITOR" tag="100% FREE · OPEN SOURCE" color={C.yellow} day={DAY} />
      <Abs x={center(980)} y={400} w={980} style={rise(lt, 0.2, 0.45, 60)}>
        <Glass style={{ padding: 0, overflow: "hidden", background: "rgba(8,8,14,0.94)", border: `2px solid ${C.yellow}55` }}>
          <div style={{ display: "flex", gap: 10, padding: "14px 22px", background: "rgba(255,255,255,0.06)" }}>{[C.red, C.yellow, C.green].map((c) => <div key={c} style={{ width: 16, height: 16, borderRadius: 8, background: c }} />)}<span style={{ marginLeft: 14, fontFamily: MONO, fontSize: 20, color: C.sub }}>terminal</span></div>
          <div style={{ padding: "20px 26px", minHeight: 200, fontFamily: MONO, fontSize: 28, lineHeight: 1.7 }}>
            <div style={{ color: "#fff" }}><span style={{ color: C.green }}>$ </span>{lt > TY ? typed("auto-editor raw.mp4", lt, TY, 22) : ""}{lt < OUT1 ? <span style={{ opacity: Math.floor(lt * 3) % 2 }}>▌</span> : null}</div>
            {lt > OUT1 ? <div style={{ color: C.sub }}>Analyzing audio… {Math.round(100 * clamp((lt - OUT1) / 0.5))}%</div> : null}
            {lt > OUT2 ? <div style={{ color: C.green }}>✓ raw_ALTERED.mp4 (12:40 → 8:05)</div> : null}
          </div>
        </Glass>
      </Abs>
      <Abs x={center(980)} y={760} w={980} style={rise(lt, 0.6, 0.45, 60)}>
        <Glass style={{ padding: "22px 30px", background: "rgba(20,16,31,0.88)" }}>
          <div style={{ fontFamily: HEAVY, fontWeight: 700, fontSize: 24, color: cut > 0.5 ? C.green : C.sub, marginBottom: 14 }}>{cut > 0.5 ? "TIMELINE CLEAN ✓" : "TIMELINE"}</div>
          <Strip segs={BEFORE} cut={cut} hot={0.5 * (1 - cut)} lt={lt} h={110} color={C.yellow} />
        </Glass>
      </Abs>
      {lt > OUT2 ? <Abs x={0} y={1060} w={1080} style={{ display: "flex", justifyContent: "center", ...pop(lt, OUT2 + 0.3, 0.4, 2) }}><div style={{ transform: shake(lt, OUT2 + 0.45, 12) }}><Stamp color={C.green} rot={-5} size={80}>2 SECOND ✓</Stamp></div></Abs> : null}
    </AbsoluteFill>
  );
};
export const d4AutoSfx: Cue[] = [{ at: 0.05, sfx: "pop", vol: 0.4 }, { at: 2.6, sfx: "typing", vol: 0.28, dur: 0.9 }, { at: 3.6, sfx: "click", vol: 0.4 }, { at: 4.2, sfx: "whoosh", vol: 0.3 }, { at: 4.6, sfx: "punch", vol: 0.4 }, { at: 4.65, sfx: "ding", vol: 0.3 }];

// ------------------------------------------------------------------ 5. pro tip: silence threshold 0.3 s + 50 ms padding, or words get clipped
const Slider: React.FC<{ lt: number; at: number; label: string; val: number; fmt: (v: number) => string; color: string }> = ({ lt, at, label, val, fmt, color }) => {
  const k = eOut(k01(lt, at, 0.7)), v = val * k, set = lt > at + 0.7;
  return (
    <div style={{ padding: "22px 26px", borderRadius: 22, background: "rgba(255,255,255,0.06)", border: `2.5px solid ${set ? color : C.line}`, boxShadow: set ? `0 0 26px ${color}55` : "none" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
        <span style={{ fontFamily: HEAVY, fontWeight: 800, fontSize: 34, color: "#fff" }}>{label}</span>
        <span style={{ fontFamily: DISPLAY, fontSize: 64, color: set ? color : "#fff" }}>{fmt(v)}</span>
      </div>
      <div style={{ marginTop: 14, height: 14, borderRadius: 7, background: "rgba(255,255,255,0.12)", position: "relative" }}>
        <div style={{ width: `${20 + 50 * k}%`, height: "100%", borderRadius: 7, background: color }} />
        <div style={{ position: "absolute", top: -12, left: `calc(${20 + 50 * k}% - 19px)`, width: 38, height: 38, borderRadius: 19, background: "#fff", boxShadow: `0 0 16px ${color}` }} />
      </div>
    </div>
  );
};
export const D4Tip: React.FC<SceneProps> = ({ lt }) => {
  const TH = 2.2, PAD = 3.9, WARN = 5.5;
  return (
    <AbsoluteFill>
      <DayBadge day={DAY} />
      <Abs x={0} y={160} w={1080} style={{ display: "flex", justifyContent: "center", ...pop(lt, 0.25, 0.4, 2.2) }}><div style={{ transform: shake(lt, 0.4, 12) }}><Stamp color={C.yellow} rot={-4} size={110}>PRO TIP 💡</Stamp></div></Abs>
      <Abs x={center(920)} y={400} w={920} style={rise(lt, 0.6, 0.45, 60)}>
        <Glass style={{ padding: "26px 28px", background: "rgba(20,16,31,0.9)", display: "flex", flexDirection: "column", gap: 22 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, fontFamily: HEAVY, fontWeight: 700, fontSize: 26, color: C.sub }}><Icon name="gear" size={34} color={C.sub} />Silence settings</div>
          <Slider lt={lt} at={TH} label="Silence threshold" val={0.3} fmt={(v) => `${v.toFixed(1)}s`} color={C.green} />
          <Slider lt={lt} at={PAD} label="Padding" val={50} fmt={(v) => `${Math.round(v)}ms`} color={C.violet} />
        </Glass>
      </Abs>
      {lt > WARN - 0.2 ? (
        <Abs x={center(920)} y={930} w={920} style={rise(lt, WARN - 0.2, 0.4, 40)}>
          <Glass style={{ padding: "20px 26px", background: "rgba(40,10,20,0.9)", border: `2.5px solid ${C.red}`, display: "flex", alignItems: "center", gap: 20 }}>
            <div style={{ position: "relative", fontFamily: HEAVY, fontWeight: 900, fontSize: 52, color: "#fff" }}>
              shab<span style={{ opacity: 1 - eOut(k01(lt, WARN + 0.3, 0.3)) }}>d</span>
              <div style={{ position: "absolute", right: -10, top: -6, bottom: -6, width: 6, background: C.red, transform: `scaleY(${eOut(k01(lt, WARN + 0.2, 0.2))})` }} />
            </div>
            <Icon name="scissors" size={52} color={C.red} sw={2.4} />
            <span style={{ flex: 1, fontFamily: HEAVY, fontWeight: 800, fontSize: 30, color: C.red }}>Padding nahi = shabd kat jayenge</span>
          </Glass>
        </Abs>
      ) : null}
    </AbsoluteFill>
  );
};
export const d4TipSfx: Cue[] = [{ at: 0.25, sfx: "ding", vol: 0.4 }, { at: 0.3, sfx: "punch", vol: 0.3 }, { at: 2.2, sfx: "click", vol: 0.35 }, { at: 2.9, sfx: "pop", vol: 0.3 }, { at: 3.9, sfx: "click", vol: 0.35 }, { at: 4.6, sfx: "pop", vol: 0.3 },
  { at: 5.5, sfx: "glitch", vol: 0.2 }, { at: 5.75, sfx: "shutter", vol: 0.4 }];

// ------------------------------------------------------------------ 6. CTA: Day 5 teaser (rough cut without Premiere Pro), follow, comment "DAY 4"
const RAW: [number, number][] = [[0, 160], [160, 140], [300, 180], [480, 120], [600, 170], [770, 110]];
export const D4Cta: React.FC<SceneProps> = ({ lt, handle }) => {
  const TRIM = 1.9, FOL = 4.8, TY = 6.9, POST = 7.8;
  const tr = eio(k01(lt, TRIM, 0.9)), following = lt >= FOL, posted = lt >= POST;
  let nx = 0;
  return (
    <AbsoluteFill>
      <DayBadge day={DAY} />
      <Abs x={0} y={170} w={1080} style={{ textAlign: "center", ...rise(lt, 0.05, 0.35, 30) }}><span style={{ fontFamily: HEAVY, fontWeight: 800, fontSize: 44, color: "#fff", letterSpacing: 8 }}>KAL</span></Abs>
      <Abs x={0} y={220} w={1080} style={{ textAlign: "center", ...pop(lt, 0.55, 0.4, 2.2) }}>
        <div style={{ transform: shake(lt, 0.7, 12), fontFamily: DISPLAY, fontSize: 170, lineHeight: 1.05, letterSpacing: 4, background: `linear-gradient(175deg, ${C.yellow}, ${C.orange} 70%, ${C.pink})`, WebkitBackgroundClip: "text", color: "transparent", filter: `drop-shadow(0 0 40px ${C.orange}aa)` }}>DAY 5</div>
      </Abs>
      <Abs x={0} y={420} w={1080} style={{ display: "flex", justifyContent: "center", ...pop(lt, 1.3, 0.35) }}><Chip icon="scissors" color={C.pink} style={{ fontSize: 30 }}>ROUGH CUT · BINA PREMIERE PRO</Chip></Abs>
      <Abs x={center(960)} y={550} w={960} style={{ ...rise(lt, 1.5, 0.4, 40), opacity: (rise(lt, 1.5, 0.4, 40).opacity as number) * (1 - clamp((lt - FOL + 0.6) / 0.4)) }}>
        <Glass style={{ padding: "26px 40px", background: "rgba(20,16,31,0.88)", height: 190, position: "relative" }}>
          {RAW.map(([x, w], i) => {
            const keep = w * (0.55 + 0.1 * (i % 3)), left = x + (nx - x) * tr, width = w + (keep - w) * tr;
            nx += keep;
            return <div key={i} style={{ position: "absolute", left: 40 + left, top: 40, width: width - 6, height: 110, borderRadius: 12, overflow: "hidden", border: `2px solid ${C.pink}` }}><ReelScreen clip={i + 2} offset={i * 17} ui={false} /></div>;
          })}
        </Glass>
      </Abs>
      <Abs x={center(920)} y={lt > FOL - 0.6 ? 550 : 800} w={920} style={rise(lt, FOL - 0.9, 0.4, 60)}>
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
      <Tap lt={lt} at={FOL - 0.05} x={center(920) + 800} y={624} />
      {lt > TY - 0.9 ? (
        <Abs x={center(920)} y={770} w={920} style={rise(lt, TY - 0.9, 0.4, 60)}>
          <Glass style={{ padding: "22px 24px", background: "rgba(20,16,31,0.88)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <Icon name="chat" size={44} color={C.yellow} />
              <div style={{ flex: 1, height: 72, borderRadius: 36, border: `2.5px solid ${lt > TY && !posted ? C.yellow : C.line}`, display: "flex", alignItems: "center", padding: "0 26px", fontFamily: HEAVY, fontWeight: 800, fontSize: 32, color: "#fff" }}>
                {lt > TY && !posted ? <>{typed("DAY 4", lt, TY, 8)}<span style={{ opacity: Math.floor(lt * 3) % 2 }}>|</span></> : <span style={{ color: C.sub, fontWeight: 600 }}>Add a comment…</span>}
              </div>
              <div style={{ padding: "16px 24px", borderRadius: 18, background: posted ? C.green : C.pink, color: "#fff", fontFamily: HEAVY, fontWeight: 800, fontSize: 26 }}>{posted ? "Sent ✓" : "Post"}</div>
            </div>
            {posted ? (
              <div style={{ marginTop: 18, padding: "16px 20px", borderRadius: 20, background: "rgba(139,92,246,0.18)", border: `2px solid ${C.violet}`, ...pop(lt, POST + 0.2, 0.32, 0.7) }}>
                <div style={{ fontFamily: HEAVY, fontWeight: 800, fontSize: 26, color: "#fff" }}>{handle} <span style={{ fontWeight: 500, color: C.sub, fontSize: 22 }}>· reply</span></div>
                <div style={{ fontFamily: HEAVY, fontWeight: 600, fontSize: 25, color: C.sub }}>Ye rahe teenon tools ke link ✓</div>
              </div>
            ) : null}
          </Glass>
        </Abs>
      ) : null}
      <Tap lt={lt} at={POST - 0.05} x={center(920) + 830} y={828} />
      {lt > TY - 0.6 ? <Abs x={0} y={posted ? 1080 : 950} w={1080} style={{ textAlign: "center", ...pop(lt, TY - 0.3, 0.4, 1.8) }}><span style={{ fontFamily: DISPLAY, fontSize: 120, letterSpacing: 4, color: C.yellow, filter: `drop-shadow(0 0 30px ${C.orange})` }}>"DAY 4"</span></Abs> : null}
    </AbsoluteFill>
  );
};
export const d4CtaSfx: Cue[] = [{ at: 0.55, sfx: "boom", vol: 0.35 }, { at: 1.3, sfx: "pop", vol: 0.35 }, { at: 1.9, sfx: "whoosh", vol: 0.3 }, { at: 2.0, sfx: "shutter", vol: 0.3 }, { at: 2.8, sfx: "ding", vol: 0.25 }, { at: 4.75, sfx: "click", vol: 0.5 }, { at: 4.8, sfx: "pop", vol: 0.35 },
  { at: 6.6, sfx: "punch", vol: 0.3 }, { at: 6.9, sfx: "typing", vol: 0.25, dur: 0.7 }, { at: 7.75, sfx: "click", vol: 0.5 }, { at: 8.0, sfx: "ding", vol: 0.35 }, { at: 8.2, sfx: "sparkle", vol: 0.25 }];

export const DAY4_SCENES: Record<string, { C: React.FC<SceneProps>; sfx: Cue[] }> = {
  d4hook: { C: D4Hook, sfx: d4HookSfx }, d4why: { C: D4Why, sfx: d4WhySfx }, d4capcut: { C: D4CapCut, sfx: d4CapCutSfx }, d4descript: { C: D4Descript, sfx: d4DescriptSfx },
  d4auto: { C: D4Auto, sfx: d4AutoSfx }, d4tip: { C: D4Tip, sfx: d4TipSfx }, d4cta: { C: D4Cta, sfx: d4CtaSfx },
};
