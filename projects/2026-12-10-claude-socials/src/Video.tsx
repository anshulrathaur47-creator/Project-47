import React from "react";
import { AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame } from "remotion";
import { SCENES } from "./scenes";
import { Bg, C, FPS, Fonts, H, HEAVY, W, back, clamp, eio, eOut, hash, k01 } from "./ui";

// 16:9 faceless explainer: VO over glass UI scenes, word-by-word captions with a yellow marker on key words,
// a different professional transition at every scene change (whip, push, zoom-through, cube, iris, glitch, flash), each with its own sound.
export type Word = { t: string; s: number; e: number; k?: boolean };
export type Phrase = { words: Word[] };
export type Tr = "whip" | "push" | "zoom" | "flash" | "cube" | "iris" | "glitch";
export type Scene = { start: number; kind: string; tr?: Tr; at?: number[]; p?: Record<string, unknown> };
export type Section = { start: number; label: string };
export type Spec = { handle: string; duration: number; phrases: Phrase[]; scenes: Scene[]; sections: Section[]; vo: string; music: string; musicVol: number };
export type SceneProps = { lt: number; d: number; at: number[]; p: Record<string, unknown> };
export type Cue = { at: number; f: string; vol?: number; dur?: number };

const LEN: Record<Tr, number> = { whip: 0.42, push: 0.5, zoom: 0.55, flash: 0.32, cube: 0.7, iris: 0.6, glitch: 0.36 };
const ORDER: Tr[] = ["whip", "zoom", "push", "cube", "iris", "glitch", "flash"];
const trOf = (S: Scene[], i: number): Tr => S[i].tr ?? ORDER[(i - 1) % ORDER.length];
const win = (S: Scene[], i: number): [number, number] => { const L = LEN[trOf(S, i)]; return [S[i].start - 0.6 * L, S[i].start + 0.4 * L]; };
const vel = (x: number) => clamp((eio(x + 0.01) - eio(x - 0.01)) / 0.02 / 5);
type Look = { tf?: string; origin?: string; mb?: [number, number]; blur?: number; opacity?: number; clip?: string; filter?: string; shade?: number };

// ------------------------------------------------------------------ captions
const CAP_Y = 905, FS = 56;
const CapWord: React.FC<{ w: Word; t: number }> = ({ w, t }) => {
  const k = k01(t, w.s - 0.03, 0.14);
  const txt = w.k ? w.t.toUpperCase() : w.t;
  if (k <= 0) return <span style={{ display: "inline-block", visibility: "hidden", fontFamily: HEAVY, fontWeight: 900, fontSize: w.k ? FS + 4 : FS, padding: w.k ? "0 14px" : 0 }}>{txt}</span>;
  const sc = 1.25 - 0.25 * back(k, 2);
  if (!w.k) return <span style={{ display: "inline-block", fontFamily: HEAVY, fontWeight: 900, fontSize: FS, color: "#fff", transform: `scale(${sc})`, opacity: clamp(k * 3), textShadow: "0 5px 0 rgba(0,0,0,0.4), 0 0 26px rgba(0,0,0,0.75)" }}>{txt}</span>;
  const m = k01(t, w.s + 0.02, 0.16);
  return (
    <span style={{ display: "inline-block", position: "relative", padding: "0 14px", transform: `scale(${sc}) rotate(-1.5deg)`, opacity: clamp(k * 3) }}>
      <span style={{ position: "absolute", left: 0, top: 8, bottom: 2, width: `${m * 100}%`, borderRadius: 12, background: C.yellow, boxShadow: `0 6px 0 ${C.orange}` }} />
      <span style={{ position: "relative", fontFamily: HEAVY, fontWeight: 900, fontSize: FS + 4, color: m > 0.55 ? C.dark : "#fff" }}>{txt}</span>
    </span>
  );
};
const Caption: React.FC<{ p: Phrase; t: number; end: number }> = ({ p, t, end }) => {
  const out = k01(t, end - 0.12, 0.12);
  return (
    <div style={{ position: "absolute", left: 160, right: 160, top: CAP_Y, transform: `translateY(-50%) scale(${1 - 0.06 * out})`, display: "flex", flexWrap: "wrap", justifyContent: "center", alignItems: "center",
      columnGap: 18, rowGap: 2, lineHeight: 1.2, opacity: 1 - out }}>
      {p.words.map((w, i) => <CapWord key={i} w={w} t={t} />)}
    </div>
  );
};

// ------------------------------------------------------------------ the video
export const Video: React.FC<Spec> = (spec) => {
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
    const def = SCENES[S[i].kind];
    if (!def) return null;
    const Sc = def.C;
    const filters: string[] = [];
    if (look.mb && (look.mb[0] > 0.4 || look.mb[1] > 0.4)) { mb[key] = look.mb; filters.push(`url(#mb${key})`); }
    if (look.blur && look.blur > 0.3) filters.push(`blur(${look.blur.toFixed(1)}px)`);
    if (look.filter) filters.push(look.filter);
    const d = (S[i + 1]?.start ?? spec.duration) - S[i].start;
    return (
      <AbsoluteFill key={key} style={{ transform: look.tf, transformOrigin: look.origin, filter: filters.length ? filters.join(" ") : undefined, opacity: look.opacity ?? 1, clipPath: look.clip, overflow: "hidden" }}>
        {def.bg !== false ? <Bg t={t} tint={def.tint} tint2={def.tint2} /> : null}
        <Sc lt={t - S[i].start} d={d} at={S[i].at ?? []} p={S[i].p ?? {}} />
        {look.shade ? <AbsoluteFill style={{ background: "#000", opacity: look.shade }} /> : null}
      </AbsoluteFill>
    );
  };
  const layers: React.ReactNode[] = [], overlays: React.ReactNode[] = [];
  if (tri < 0) layers.push(layer(k, {}, `s${k}`));
  else {
    const o = tri - 1, n = tri, type = trOf(S, n), dir = n % 2 ? 1 : -1, e = eio(p), v = vel(p);
    if (type === "whip") {
      layers.push(layer(o, { tf: `translateX(${-dir * 2100 * e}px)`, mb: [v * 110, 0] }, `s${o}`));
      layers.push(layer(n, { tf: `translateX(${dir * 2100 * (1 - e)}px)`, mb: [v * 110, 0] }, `s${n}`));
    } else if (type === "push") {
      layers.push(layer(o, { tf: `translateY(${-1150 * e}px) scale(${1 - 0.1 * e})`, mb: [0, v * 90] }, `s${o}`));
      layers.push(layer(n, { tf: `translateY(${1150 * (1 - e)}px) scale(${0.9 + 0.1 * e})`, mb: [0, v * 90] }, `s${n}`));
    } else if (type === "zoom") {
      const po = clamp(p / 0.6), eo = po * po * po, pin = clamp((p - 0.38) / 0.62);
      if (p < 0.7) layers.push(layer(o, { tf: `scale(${1 + 3 * eo})`, blur: 26 * eo, opacity: 1 - clamp((p - 0.3) / 0.32) }, `s${o}`));
      if (pin > 0) layers.push(layer(n, { tf: `scale(${0.45 + 0.55 * back(pin, 1.3)})`, blur: 16 * (1 - clamp(pin * 1.7)), opacity: clamp(pin / 0.22) }, `s${n}`));
      const fl = Math.sin(clamp((p - 0.26) / 0.36) * Math.PI);
      overlays.push(<AbsoluteFill key="bloom" style={{ opacity: 0.4 * fl, background: `radial-gradient(circle at 50% 45%, #fff 0%, ${C.pink}99 26%, transparent 62%)`, mixBlendMode: "screen" }} />);
    } else if (type === "cube") {
      const ec = eio(p);
      layers.push(<AbsoluteFill key="cubebg" style={{ background: "#05040c" }} />);
      layers.push(layer(o, { tf: `perspective(2200px) translateX(${-W * ec}px) rotateY(${-90 * ec}deg)`, origin: "100% 50%", shade: 0.6 * ec }, `s${o}`));
      layers.push(layer(n, { tf: `perspective(2200px) translateX(${W * (1 - ec)}px) rotateY(${90 * (1 - ec)}deg)`, origin: "0% 50%", shade: 0.6 * (1 - ec) }, `s${n}`));
    } else if (type === "iris") {
      const r = 1150 * eOut(p);
      layers.push(layer(o, { tf: `scale(${1 + 0.15 * p})`, blur: 6 * p }, `s${o}`));
      layers.push(layer(n, { clip: `circle(${r.toFixed(1)}px at 50% 50%)`, tf: `scale(${1.12 - 0.12 * eOut(p)})` }, `s${n}`));
      overlays.push(<div key="ring" style={{ position: "absolute", left: W / 2 - r, top: H / 2 - r, width: 2 * r, height: 2 * r, borderRadius: "50%", border: `10px solid ${C.yellow}`, boxShadow: `0 0 50px ${C.yellow}`, opacity: 1 - clamp((p - 0.6) / 0.4) }} />);
    } else if (type === "glitch") {
      const show = p < 0.5 ? o : n, j = Math.floor(t * 30);
      const dx = (hash(j) - 0.5) * 90 * Math.sin(p * Math.PI);
      layers.push(layer(show, { tf: `translateX(${dx}px)`, filter: `hue-rotate(${(hash(j + 3) - 0.5) * 120}deg) saturate(1.6)` }, `s${show}`));
      for (let b = 0; b < 7; b++) {
        const y = hash(j * 7 + b) * H, h = 10 + hash(j * 3 + b) * 70;
        overlays.push(<div key={`gb${b}`} style={{ position: "absolute", left: 0, right: 0, top: y, height: h, background: b % 2 ? C.pink : C.sky, mixBlendMode: "screen", opacity: 0.55 * Math.sin(p * Math.PI), transform: `translateX(${(hash(j + b) - 0.5) * 300}px)` }} />);
      }
      overlays.push(<AbsoluteFill key="scan" style={{ backgroundImage: "repeating-linear-gradient(0deg, rgba(0,0,0,0.35) 0 2px, transparent 2px 5px)", opacity: Math.sin(p * Math.PI) }} />);
    } else {
      layers.push(p < 0.5 ? layer(o, { tf: `scale(${1 + 0.08 * p})` }, `s${o}`) : layer(n, { tf: `scale(${1.1 - 0.1 * eio((p - 0.5) * 2)})` }, `s${n}`));
      overlays.push(<AbsoluteFill key="flash" style={{ background: "#fff", opacity: 0.85 * Math.sin(clamp(p) * Math.PI) }} />);
    }
  }
  // captions: a phrase stays until the next one starts, or 0.7 s after its last word
  const ph = spec.phrases;
  const capEnd = (i: number) => Math.min(ph[i + 1]?.words[0].s ?? spec.duration, ph[i].words[ph[i].words.length - 1].e + 0.7);
  // section chip (top left) with a thin progress bar for the whole video
  const sec = [...spec.sections].reverse().find((s) => t >= s.start) ?? spec.sections[0];
  const secK = eOut(k01(t, sec.start, 0.4));
  // sound
  const cues: Cue[] = [];
  S.forEach((sc, i) => {
    if (i > 0) {
      const [a] = win(S, i), type = trOf(S, i);
      if (type === "whip") cues.push({ at: a, f: "whip-pan", vol: 0.38 });
      else if (type === "push") cues.push({ at: a + 0.04, f: "whoosh-fast", vol: 0.36 });
      else if (type === "zoom") { cues.push({ at: a - 0.04, f: "whoosh-deep", vol: 0.34 }); cues.push({ at: sc.start, f: "boom-hit", vol: 0.12 }); }
      else if (type === "cube") cues.push({ at: a, f: "whoosh-soft", vol: 0.42 });
      else if (type === "iris") cues.push({ at: a, f: "camera-shutter", vol: 0.34 });
      else if (type === "glitch") cues.push({ at: a, f: "glitch", vol: 0.3 });
      else cues.push({ at: a, f: "camera-shutter", vol: 0.38 });
    }
    (SCENES[sc.kind]?.sfx?.(sc.at ?? [], sc.p ?? {}) ?? []).forEach((c) => cues.push({ ...c, at: sc.start + c.at }));
  });
  // music bed ducks under the voice
  const speaking = (tt: number) => ph.some((q) => tt >= q.words[0].s - 0.25 && tt <= q.words[q.words.length - 1].e + 0.35);
  return (
    <AbsoluteFill style={{ background: C.bg, overflow: "hidden" }}>
      <Fonts />
      {layers}
      {overlays}
      <svg width={0} height={0} style={{ position: "absolute" }}><defs>
        {Object.entries(mb).map(([id, [x, y]]) => <filter key={id} id={`mb${id}`} x="-40%" y="-20%" width="180%" height="140%" colorInterpolationFilters="sRGB"><feGaussianBlur stdDeviation={`${x.toFixed(1)} ${y.toFixed(1)}`} /></filter>)}
      </defs></svg>
      <AbsoluteFill style={{ background: "linear-gradient(180deg, transparent 72%, rgba(5,4,12,0.72) 100%)" }} />
      {ph.map((p2, i) => { const s0 = p2.words[0].s - 0.05, e0 = capEnd(i); return t >= s0 && t < e0 ? <Caption key={i} p={p2} t={t} end={e0} /> : null; })}
      <div style={{ position: "absolute", left: 44, top: 36, display: "flex", flexDirection: "column", gap: 10, opacity: t < 0.4 ? 0 : 1 }}>
        <div style={{ display: "inline-flex", alignItems: "center", gap: 12, padding: "9px 20px", borderRadius: 999, background: "rgba(9,7,26,0.7)", border: `2px solid ${C.clay}`, color: "#fff",
          fontFamily: HEAVY, fontWeight: 800, fontSize: 22, letterSpacing: 1, transform: `translateX(${(1 - secK) * -30}px)`, opacity: secK }}>
          <div style={{ width: 10, height: 10, borderRadius: 10, background: C.clay, boxShadow: `0 0 12px ${C.clay}` }} />{sec.label}
        </div>
        <div style={{ width: 260, height: 5, borderRadius: 5, background: "rgba(255,255,255,0.15)" }}><div style={{ width: `${(t / spec.duration) * 100}%`, height: "100%", borderRadius: 5, background: C.clay }} /></div>
      </div>
      <div style={{ position: "absolute", right: 44, top: 40, fontFamily: HEAVY, fontWeight: 700, fontSize: 24, letterSpacing: 1, color: "rgba(255,255,255,0.55)" }}>{spec.handle}</div>
      <Audio src={staticFile(spec.vo)} />
      <Audio src={staticFile(spec.music)} loop volume={(f) => { const tt = f / FPS; const base = speaking(tt) ? spec.musicVol : spec.musicVol * 2.2; return base * clamp(tt / 1.5) * clamp((spec.duration - tt) / 2.5); }} />
      {cues.map((c, i) => (
        <Sequence key={i} from={Math.max(0, Math.round(c.at * FPS))} durationInFrames={c.dur ? Math.max(1, Math.round(c.dur * FPS)) : undefined}>
          <Audio src={staticFile(`sfx/${c.f}.wav`)} volume={c.vol ?? 0.3} loop={c.f === "typing"} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
