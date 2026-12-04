import React from "react";
import { AbsoluteFill, Audio, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { SCENES } from "./scenes";
import { C, Fonts, Grain, MONO, SANS, clamp, lerp, rng } from "./ui";
import tl from "./timeline.json";

type Sc = { c: string; s: number; e: number; b: number[]; p?: Record<string, unknown>; tr: string; cam?: number[][] };
type Slam = { s: number; text: string; color: string; sub?: string };
type Cap = { s: number; e: number; w: { w: string; s: number }[] };
const TL = tl as unknown as { scenes: Sc[]; caps: Cap[]; chapters: { s: number; n: string; t: string }[]; total: number; slams: Slam[] };
export const TOTAL = TL.total;
export const TR = 0.5; // transition length (s)

const io = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);
const speed = (k: number) => Math.sin(Math.PI * clamp(k)); // 0 → 1 → 0, peaks mid-transition

// ---------------------------------------------------------------- transitions (incoming tr defines both sides)
function sideStyle(tr: string, k: number, incoming: boolean, id: string): { st: React.CSSProperties; z: number } {
  const e = io(k), v = speed(k);
  switch (tr) {
    case "whip":
      return { st: { transform: `translateX(${incoming ? (1 - e) * 100 : -e * 100}%)`, filter: v > 0.02 ? `url(#${id})` : undefined }, z: incoming ? 2 : 1 };
    case "swipe":
      return { st: { transform: `translateY(${incoming ? (1 - e) * 100 : -e * 100}%)`, filter: v > 0.02 ? `url(#${id})` : undefined }, z: incoming ? 2 : 1 };
    case "zoom":
      return incoming
        ? { st: { transform: `scale(${lerp(1.7, 1, e)})`, opacity: clamp(k * 2.2 - 0.3), filter: v > 0.05 ? `blur(${v * 14}px)` : undefined }, z: 2 }
        : { st: { transform: `scale(${lerp(1, 3, e)})`, opacity: 1 - clamp(k * 1.6 - 0.4), filter: v > 0.05 ? `blur(${v * 18}px)` : undefined }, z: 1 };
    case "cube":
      return incoming
        ? { st: { transformOrigin: "0% 50%", transform: `translateX(${(1 - e) * 100}%) rotateY(${90 * (1 - e)}deg)`, filter: `brightness(${lerp(0.45, 1, e)})` }, z: 2 }
        : { st: { transformOrigin: "100% 50%", transform: `translateX(${-e * 100}%) rotateY(${-90 * e}deg)`, filter: `brightness(${lerp(1, 0.45, e)})` }, z: 1 };
    case "iris":
      return incoming
        ? { st: { clipPath: `circle(${e * 80}% at 50% 50%)`, transform: `scale(${lerp(1.15, 1, e)})` }, z: 2 }
        : { st: { transform: `scale(${lerp(1, 0.9, e)})`, filter: `brightness(${lerp(1, 0.4, e)})` }, z: 1 };
    case "glitch": {
      const show = incoming ? k >= 0.5 : k < 0.5; const r = rng(Math.floor(k * 14) + 7);
      return { st: { opacity: show ? 1 : 0, transform: `translate(${(r() - 0.5) * 80 * v}px, ${(r() - 0.5) * 20 * v}px) skewX(${(r() - 0.5) * 8 * v}deg)`, filter: v > 0.05 ? `url(#rgb) hue-rotate(${(r() - 0.5) * 90 * v}deg)` : undefined }, z: show ? 2 : 1 };
    }
    case "flash":
    default: {
      const show = incoming ? k >= 0.5 : k < 0.5;
      return { st: { opacity: show ? 1 : 0, transform: `scale(${incoming ? lerp(1.12, 1, clamp(k * 2 - 1)) : lerp(1, 1.08, clamp(k * 2))})` }, z: show ? 2 : 1 };
    }
  }
}

const TransitionFx: React.FC<{ tr: string; k: number }> = ({ tr, k }) => {
  const v = speed(k);
  if (tr === "flash") return <AbsoluteFill style={{ background: "#fff", opacity: clamp(1 - Math.abs(k - 0.5) * 3), zIndex: 5 }} />;
  if (tr === "glitch") {
    const r = rng(Math.floor(k * 18) + 3);
    return <AbsoluteFill style={{ zIndex: 5, pointerEvents: "none" }}>{Array.from({ length: 9 }, (_, i) => <div key={i} style={{ position: "absolute", left: 0, right: 0, top: r() * 1080, height: 6 + r() * 60, background: [C.cyan, C.pink, "#fff", C.green][i % 4], opacity: 0.5 * v * (r() > 0.35 ? 1 : 0), mixBlendMode: "screen", transform: `translateX(${(r() - 0.5) * 300}px)` }} />)}</AbsoluteFill>;
  }
  if (tr === "whip" || tr === "zoom" || tr === "swipe") {
    // light leak sweeping across with the move
    const x = lerp(-0.4, 1.4, k);
    return <AbsoluteFill style={{ zIndex: 5, mixBlendMode: "screen", opacity: v * 0.9, background: tr === "swipe" ? `radial-gradient(ellipse 120% 40% at 50% ${x * 100}%, ${C.orange}cc, transparent 60%)` : `radial-gradient(ellipse 35% 110% at ${x * 100}% 50%, ${C.orange}dd, ${C.amber}44 40%, transparent 70%)` }} />;
  }
  if (tr === "iris") return <AbsoluteFill style={{ zIndex: 5, pointerEvents: "none" }}><div style={{ position: "absolute", left: "50%", top: "50%", width: 0, height: 0 }}><div style={{ position: "absolute", left: -io(k) * 1760, top: -io(k) * 1760, width: io(k) * 3520, height: io(k) * 3520, borderRadius: "50%", border: `${10 * v}px solid ${C.orange}`, boxShadow: `0 0 60px ${C.orange}`, opacity: v }} /></div></AbsoluteFill>;
  return null;
};

// ---------------------------------------------------------------- virtual camera: glides to the element being talked about
const CAM_D = 0.8;
function camAt(cam: number[][] | undefined, t: number) {
  type St = { fx: number; fy: number; z: number };
  let st: St = { fx: 960, fy: 540, z: 1 }; let tgt: St = st; let t0 = -99;
  for (const [ti, fx, fy, z] of cam ?? []) {
    if (t < ti) break;
    const k = io(clamp((ti - t0) / CAM_D));
    st = { fx: lerp(st.fx, tgt.fx, k), fy: lerp(st.fy, tgt.fy, k), z: lerp(st.z, tgt.z, k) };
    tgt = { fx, fy, z }; t0 = ti;
  }
  const k = io(clamp((t - t0) / CAM_D));
  return { fx: lerp(st.fx, tgt.fx, k), fy: lerp(st.fy, tgt.fy, k), z: lerp(st.z, tgt.z, k) };
}
function camStyle(cam: number[][] | undefined, b: number[], t: number): React.CSSProperties {
  const c = camAt(cam, t);
  let punch = 0; for (const x of b) if (t >= x && t < x + 0.6 && x < 900) punch += 0.014 * Math.exp(-(t - x) / 0.13);
  // gentler than the keyframes ask (1.3 → ~1.14), and never crop more than a safe margin off any edge
  const z = (1 + (c.z - 1) * 0.36) * (1 + punch);
  const lim = (v: number, lo: number, hi: number) => (lo <= hi ? clamp(v, lo, hi) : (lo + hi) / 2);
  const SIDE = 60, TOP = 20, BOT = 80; // max scene px that may leave the frame on each edge
  const tx = lim(clamp(960 - c.fx * z, 1920 - 1920 * z, 0), -SIDE * z, 1920 - 1920 * z + SIDE * z);
  const ty = lim(clamp(540 - c.fy * z, 1080 - 1080 * z, 0), -TOP * z, 1080 - 1080 * z + BOT * z);
  return { transformOrigin: "0 0", transform: `translate(${tx}px, ${ty}px) scale(${z})` };
}

// ---------------------------------------------------------------- kinetic text slams on key lines
const Slams: React.FC<{ T: number }> = ({ T }) => {
  const sl = (TL.slams ?? []).find((x) => T >= x.s && T < x.s + 1.45);
  if (!sl) return null;
  const k = T - sl.s; const inK = 1 - (1 - clamp(k / 0.22)) ** 3; const outK = clamp((k - 1.15) / 0.3);
  const r = rng(Math.floor(k * 30) + 11); const shake = k < 0.35 ? (0.35 - k) * 40 : 0;
  return (
    <AbsoluteFill style={{ zIndex: 16, pointerEvents: "none" }}>
      <AbsoluteFill style={{ background: `radial-gradient(ellipse at center, rgba(0,0,0,${0.55 * (1 - outK)}) 0%, rgba(0,0,0,${0.35 * (1 - outK)}) 70%)`, opacity: clamp(k / 0.08) }} />
      <AbsoluteFill style={{ background: "#fff", opacity: clamp(0.5 - k * 4) }} />
      <AbsoluteFill style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", transform: `translate(${(r() - 0.5) * shake}px, ${(r() - 0.5) * shake}px) rotate(-3deg) scale(${lerp(1.9, 1, inK) * lerp(1, 0.8, outK)})`, opacity: clamp(k / 0.06) * (1 - outK), filter: inK < 0.95 ? `blur(${(1 - inK) * 14}px)` : undefined }}>
        <div style={{ fontFamily: "Anton", fontSize: 210, lineHeight: 1, letterSpacing: 2, color: "#fff", textShadow: `0 0 40px ${sl.color}aa, 0 10px 0 ${sl.color}` , WebkitTextStroke: `2px ${sl.color}` }}>{sl.text}</div>
        {sl.sub ? <div style={{ marginTop: 30, fontFamily: SANS, fontWeight: 900, fontSize: 46, color: "#16110a", background: sl.color, borderRadius: 14, padding: "6px 26px", transform: `scaleX(${clamp((k - 0.15) / 0.25)})` }}>{sl.sub}</div> : null}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- captions (Roman Hinglish, word by word)
const Captions: React.FC<{ T: number }> = ({ T }) => {
  const cap = TL.caps.find((c) => T >= c.s && T < c.e);
  if (!cap) return null;
  const a = clamp((T - cap.s) / 0.12) * clamp((cap.e - T) / 0.12);
  return (
    <div style={{ position: "absolute", left: 0, right: 0, bottom: 34, display: "flex", justifyContent: "center", zIndex: 20, opacity: a }}>
      <div style={{ background: "rgba(6,6,10,0.78)", border: `1px solid rgba(255,255,255,0.08)`, borderRadius: 18, padding: "10px 26px", maxWidth: 1500, textAlign: "center", fontFamily: SANS, fontWeight: 800, fontSize: 40, lineHeight: 1.25, color: "#fff", backdropFilter: "blur(6px)" }}>
        {cap.w.map((w, i) => {
          const on = T >= w.s && (i + 1 >= cap.w.length || T < cap.w[i + 1].s); const past = T >= w.s;
          return <span key={i} style={{ display: "inline-block", margin: "0 7px", color: on ? "#16110a" : past ? "#fff" : "rgba(255,255,255,0.55)", background: on ? C.yellow : "transparent", borderRadius: 8, padding: "0 6px", transform: `scale(${on ? 1.08 : 1})` }}>{w.w}</span>;
        })}
      </div>
    </div>
  );
};

// ---------------------------------------------------------------- top chrome: chapter tag, progress, handle
const Chrome: React.FC<{ T: number }> = ({ T }) => {
  const ch = [...TL.chapters].reverse().find((c) => T >= c.s) ?? TL.chapters[0];
  const p = T / TL.total;
  return (
    <>
      <div style={{ position: "absolute", left: 0, top: 0, right: 0, height: 5, background: "rgba(255,255,255,0.08)", zIndex: 21 }}>
        <div style={{ width: `${p * 100}%`, height: 5, background: `linear-gradient(90deg, ${C.orange}, ${C.amber})`, boxShadow: `0 0 12px ${C.orange}` }} />
        {TL.chapters.slice(1).map((c) => <div key={c.s} style={{ position: "absolute", left: `${(c.s / TL.total) * 100}%`, top: 0, width: 3, height: 5, background: C.bg0 }} />)}
      </div>
      <div style={{ position: "absolute", left: 34, top: 26, zIndex: 21, display: "flex", alignItems: "center", gap: 12, fontFamily: MONO, fontSize: 20, color: C.text, background: "rgba(6,6,10,0.6)", border: `1px solid ${C.line}`, borderRadius: 30, padding: "7px 18px" }}>
        <span style={{ color: C.orange, fontWeight: 700 }}>{ch.n}</span><span style={{ opacity: 0.85 }}>{ch.t}</span>
      </div>
      <div style={{ position: "absolute", right: 34, top: 26, zIndex: 21, display: "flex", alignItems: "center", gap: 10, fontFamily: SANS, fontWeight: 800, fontSize: 22, color: C.text, background: "rgba(6,6,10,0.6)", border: `1px solid ${C.line}`, borderRadius: 30, padding: "7px 18px" }}>
        <span style={{ width: 22, height: 22, borderRadius: 7, border: `2.5px solid ${C.pink}`, display: "inline-block", position: "relative" }}><span style={{ position: "absolute", left: 4.5, top: 4.5, width: 8, height: 8, borderRadius: 8, border: `2.5px solid ${C.pink}` }} /></span>@anshul_rathaur47
      </div>
    </>
  );
};

export const ClaudeYT: React.FC = () => {
  const frame = useCurrentFrame(); const { fps } = useVideoConfig(); const T = frame / fps;
  const S = TL.scenes; const layers: React.ReactNode[] = []; const fx: React.ReactNode[] = [];
  S.forEach((sc, i) => {
    const nx = S[i + 1]; const end = nx ? sc.e + TR : sc.e;
    if (T < sc.s || T >= end) return;
    const Comp = SCENES[sc.c]; if (!Comp) return;
    const t = T - sc.s, d = sc.e - sc.s; const id = `mb${i}`;
    let st: React.CSSProperties = {}; let z = 1; let blur = "0 0";
    if (i > 0 && t < TR) { const r = sideStyle(sc.tr, t / TR, true, id); st = r.st; z = r.z; blur = sc.tr === "swipe" ? `0 ${speed(t / TR) * 70}` : `${speed(t / TR) * 90} 0`; fx.push(<TransitionFx key={`fx${i}`} tr={sc.tr} k={t / TR} />); }
    else if (nx && T >= sc.e) { const k = (T - sc.e) / TR; const r = sideStyle(nx.tr, k, false, id); st = r.st; z = r.z; blur = nx.tr === "swipe" ? `0 ${speed(k) * 70}` : `${speed(k) * 90} 0`; }
    layers.push(
      <AbsoluteFill key={i} style={{ ...st, zIndex: z, overflow: "hidden" }}>
        <svg width="0" height="0" style={{ position: "absolute" }}><filter id={id} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation={blur} /></filter></svg>
        <AbsoluteFill style={camStyle(sc.cam, sc.b, t)}><Comp t={t} d={d} b={sc.b} p={sc.p} /></AbsoluteFill>
      </AbsoluteFill>,
    );
  });
  return (
    <AbsoluteFill style={{ background: C.bg0, perspective: 2200 }}>
      <Fonts />
      <svg width="0" height="0" style={{ position: "absolute" }}>
        <filter id="rgb" x="0" y="0" width="100%" height="100%">
          <feColorMatrix in="SourceGraphic" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="r" /><feOffset in="r" dx="14" result="r2" />
          <feColorMatrix in="SourceGraphic" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 1 0" result="gb" /><feOffset in="gb" dx="-14" result="gb2" />
          <feBlend in="r2" in2="gb2" mode="screen" />
        </filter>
      </svg>
      <AbsoluteFill style={{ perspective: 2200, transformStyle: "preserve-3d" }}>{layers}</AbsoluteFill>
      {fx}
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,0.55) 100%)", zIndex: 15, pointerEvents: "none" }} />
      <Slams T={T} />
      <Captions T={T} />
      <Chrome T={T} />
      <div style={{ position: "absolute", inset: 0, zIndex: 22, pointerEvents: "none" }}><Grain frame={frame} /></div>
      <Audio src={staticFile("audio.mp3")} />
    </AbsoluteFill>
  );
};
