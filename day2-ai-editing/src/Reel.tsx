import React from "react";
import { AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame } from "remotion";
import { Bg, SCENES as BASE } from "./scenes";
import { DAY2_SCENES } from "./day2";
const SCENES = { ...BASE, ...DAY2_SCENES };
import { C, Fonts, HEAVY, back, clamp, eio, k01 } from "./ui";

// "Phone wall" reel: a voice-over over 3D phones playing real earlier reels, glass UI, big bold word-by-word captions with a
// yellow marker on key words, and a professional transition between every scene (whip, push, zoom-through, flash).
export type Word = { t: string; s: number; e: number; k?: boolean };
export type Phrase = { words: Word[] };
export type Tr = "whip" | "push" | "zoom" | "flash";
export type Scene = { start: number; kind: string; tr?: Tr; trSfx?: string; trVol?: number };
export type Spec = { handle: string; duration: number; vo?: string; music?: string; musicVol?: number; phrases: Phrase[]; scenes: Scene[] };

const FPS = 30;
const LEN: Record<Tr, number> = { whip: 0.42, push: 0.46, zoom: 0.5, flash: 0.3 };
const trOf = (S: Scene[], i: number): Tr => S[i].tr ?? (["whip", "zoom", "push", "flash"] as Tr[])[(i - 1) % 4];
const win = (S: Scene[], i: number): [number, number] => { const L = LEN[trOf(S, i)]; return [S[i].start - 0.7 * L, S[i].start + 0.3 * L]; };
const vel = (x: number) => clamp((eio(x + 0.01) - eio(x - 0.01)) / 0.02 / 5);

type Look = { tf?: string; mb?: [number, number]; blur?: number; opacity?: number };

// ------------------------------------------------------------------ captions: big, bold, word by word, key words on a yellow marker
const CAP_Y = 1290;
const CapWord: React.FC<{ w: Word; t: number }> = ({ w, t }) => {
  const k = k01(t, w.s - 0.03, 0.14);
  if (k <= 0) return <span style={{ display: "inline-block", visibility: "hidden", fontFamily: HEAVY, fontWeight: 900, fontSize: 76, padding: w.k ? "0 18px" : 0 }}>{w.k ? w.t.toUpperCase() : w.t}</span>;
  const sc = 1.32 - 0.32 * back(k, 2);
  if (!w.k) return <span style={{ display: "inline-block", fontFamily: HEAVY, fontWeight: 900, fontSize: 76, color: "#fff", transform: `scale(${sc})`, opacity: clamp(k * 3), textShadow: "0 6px 0 rgba(0,0,0,0.35), 0 0 30px rgba(0,0,0,0.6)" }}>{w.t}</span>;
  const m = k01(t, w.s + 0.02, 0.16);
  return (
    <span style={{ display: "inline-block", position: "relative", padding: "0 18px", transform: `scale(${sc}) rotate(-2deg)`, opacity: clamp(k * 3) }}>
      <span style={{ position: "absolute", left: 0, top: 10, bottom: 4, width: `${m * 100}%`, borderRadius: 14, background: C.yellow, boxShadow: `0 8px 0 ${C.orange}` }} />
      <span style={{ position: "relative", fontFamily: HEAVY, fontWeight: 900, fontSize: 80, color: m > 0.55 ? C.dark : "#fff" }}>{w.t.toUpperCase()}</span>
    </span>
  );
};
const Caption: React.FC<{ p: Phrase; t: number; end: number }> = ({ p, t, end }) => {
  const out = k01(t, end - 0.12, 0.12);
  return (
    <div style={{ position: "absolute", left: 40, right: 40, top: CAP_Y, display: "flex", flexWrap: "wrap", justifyContent: "center", alignItems: "center", columnGap: 22, rowGap: 6, lineHeight: 1.25,
      opacity: 1 - out, transform: `scale(${1 - 0.08 * out})` }}>
      {p.words.map((w, i) => <CapWord key={i} w={w} t={t} />)}
    </div>
  );
};

// ------------------------------------------------------------------ the reel
export const Reel: React.FC<Spec> = (spec) => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const S = spec.scenes;
  let tri = -1, p = 0, k = 0;
  for (let i = 1; i < S.length; i++) {
    const [a, b] = win(S, i);
    if (t >= a && t < b) { tri = i; p = (t - a) / (b - a); }
    if (t >= b) k = i;
  }
  const mb: Record<string, [number, number]> = {};
  const layer = (i: number, look: Look, key: string) => {
    const Sc = SCENES[S[i].kind]?.C;
    if (!Sc) return null;
    const filters: string[] = [];
    if (look.mb && (look.mb[0] > 0.4 || look.mb[1] > 0.4)) { mb[key] = look.mb; filters.push(`url(#mb${key})`); }
    if (look.blur && look.blur > 0.3) filters.push(`blur(${look.blur.toFixed(1)}px)`);
    return (
      <AbsoluteFill key={key} style={{ transform: look.tf, filter: filters.length ? filters.join(" ") : undefined, opacity: look.opacity ?? 1 }}>
        <Sc lt={t - S[i].start} d={(S[i + 1]?.start ?? spec.duration) - S[i].start} handle={spec.handle} />
      </AbsoluteFill>
    );
  };
  const layers: React.ReactNode[] = [], overlays: React.ReactNode[] = [];
  if (tri < 0) layers.push(layer(k, {}, `s${k}`));
  else {
    const o = tri - 1, n = tri, type = trOf(S, n), dir = n % 2 ? 1 : -1, e = eio(p), v = vel(p);
    if (type === "whip") {
      layers.push(layer(o, { tf: `translateX(${-dir * 1250 * e}px)`, mb: [v * 90, 0] }, `s${o}`));
      layers.push(layer(n, { tf: `translateX(${dir * 1250 * (1 - e)}px)`, mb: [v * 90, 0] }, `s${n}`));
    } else if (type === "push") {
      layers.push(layer(o, { tf: `translateY(${-1900 * e}px) scale(${1 - 0.1 * e})`, mb: [0, v * 90] }, `s${o}`));
      layers.push(layer(n, { tf: `translateY(${1900 * (1 - e)}px) scale(${0.9 + 0.1 * e})`, mb: [0, v * 90] }, `s${n}`));
    } else if (type === "zoom") {
      const po = clamp(p / 0.6), eo = po * po * po, pin = clamp((p - 0.38) / 0.62);
      if (p < 0.7) layers.push(layer(o, { tf: `scale(${1 + 3 * eo})`, blur: 26 * eo, opacity: 1 - clamp((p - 0.3) / 0.32) }, `s${o}`));
      if (pin > 0) layers.push(layer(n, { tf: `scale(${0.45 + 0.55 * back(pin, 1.3)})`, blur: 16 * (1 - clamp(pin * 1.7)), opacity: clamp(pin / 0.22) }, `s${n}`));
      const fl = Math.sin(clamp((p - 0.26) / 0.36) * Math.PI);
      overlays.push(<AbsoluteFill key="bloom" style={{ opacity: 0.4 * fl, background: `radial-gradient(circle at 50% 45%, #fff 0%, ${C.pink}99 26%, transparent 62%)`, mixBlendMode: "screen" }} />);
    } else {
      layers.push(p < 0.5 ? layer(o, { tf: `scale(${1 + 0.08 * p})` }, `s${o}`) : layer(n, { tf: `scale(${1.1 - 0.1 * eio((p - 0.5) * 2)})` }, `s${n}`));
      overlays.push(<AbsoluteFill key="flash" style={{ background: "#fff", opacity: 0.85 * Math.sin(clamp(p) * Math.PI) }} />);
    }
  }
  // captions: a phrase stays until the next one starts, or 0.6 s after its last word
  const ph = spec.phrases;
  const capEnd = (i: number) => Math.min(ph[i + 1]?.words[0].s ?? spec.duration, ph[i].words[ph[i].words.length - 1].e + 0.6);
  // sound
  type Cue = { at: number; f: string; vol: number; dur?: number };
  const cues: Cue[] = [];
  const F: Record<string, string> = { click: "click", pop: "pop", ding: "ding", typing: "typing", whoosh: "whoosh-soft", boom: "boom-hit", sparkle: "sparkle", shutter: "camera-shutter", punch: "punch-hit", glitch: "glitch", riser: "riser",
    scratch: "scratch", tick: "tick", tock: "tock", dtmf1: "dtmf1", dtmf9: "dtmf9", dtmf5: "dtmf5", ring: "ring", buzz: "buzz", stamp: "stamp", success: "success", notif: "notif" };
  S.forEach((sc, i) => {
    if (i > 0) {
      const [a] = win(S, i), type = trOf(S, i);
      if (sc.trSfx) cues.push({ at: a, f: sc.trSfx, vol: sc.trVol ?? 0.5 });
      else if (type === "whip") cues.push({ at: a, f: "whip-pan", vol: 0.45 });
      else if (type === "push") cues.push({ at: a + 0.04, f: "whoosh-fast", vol: 0.42 });
      else if (type === "zoom") { cues.push({ at: a - 0.04, f: "whoosh-deep", vol: 0.4 }); cues.push({ at: sc.start, f: "boom-hit", vol: 0.14 }); }
      else cues.push({ at: a, f: "camera-shutter", vol: 0.45 });
      if (sc.kind === "cta") cues.push({ at: Math.max(0, a - 2.3), f: "riser", vol: 0.12 });
    }
    (SCENES[sc.kind]?.sfx ?? []).forEach((c) => cues.push({ at: sc.start + c.at, f: F[c.sfx], vol: c.vol ?? 0.3, dur: c.dur }));
  });
  return (
    <AbsoluteFill style={{ background: C.bg, overflow: "hidden" }}>
      <Fonts />
      <Bg t={t} />
      {layers}
      {overlays}
      <svg width={0} height={0} style={{ position: "absolute" }}><defs>
        {Object.entries(mb).map(([id, [x, y]]) => <filter key={id} id={`mb${id}`} x="-40%" y="-20%" width="180%" height="140%" colorInterpolationFilters="sRGB"><feGaussianBlur stdDeviation={`${x.toFixed(1)} ${y.toFixed(1)}`} /></filter>)}
      </defs></svg>
      {ph.map((p2, i) => { const s0 = p2.words[0].s - 0.05, e0 = capEnd(i); return t >= s0 && t < e0 ? <Caption key={i} p={p2} t={t} end={e0} /> : null; })}
      {spec.handle ? <div style={{ position: "absolute", left: 0, right: 0, top: 1520, textAlign: "center", fontFamily: HEAVY, fontWeight: 700, fontSize: 28, letterSpacing: 1, color: "rgba(255,255,255,0.5)" }}>{spec.handle}</div> : null}
      {spec.vo ? <Audio src={staticFile(spec.vo)} /> : null}
      {spec.music ? <Audio src={staticFile(spec.music)} volume={spec.musicVol ?? 0.07} loop /> : null}
      {cues.map((c, i) => (
        <Sequence key={i} from={Math.max(0, Math.round(c.at * FPS))} durationInFrames={c.dur ? Math.max(1, Math.round(c.dur * FPS)) : undefined}>
          <Audio src={staticFile(`sfx/${c.f}.wav`)} volume={c.vol} loop={c.f === "typing"} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};

export const DEMO: Spec = { handle: "@anshul_rathaur47", duration: 4, phrases: [{ words: [{ t: "Phone", s: 0.3, e: 0.6 }, { t: "wall", s: 0.6, e: 1, k: true }] }], scenes: [{ start: 0, kind: "wall" }] };
