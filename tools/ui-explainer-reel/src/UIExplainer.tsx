import React from "react";
import { AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame } from "remotion";
import { CardSpec, CardView, Cue, Lead, cardEvents } from "./cards";
import { Fonts, MONO, SANS, SERIF, THEMES, Theme, ThemeName, clamp, ease, easeOut, withAccent } from "./ui";

// "ui-explainer" reel engine: a voice-over over animated UI cards, word-by-word Hinglish captions with boxed serif key words,
// and a professional transition between cards (whip, push, zoom-through, cube flip, shutter iris or dashed-arrow pan; no hard cuts). Everything is driven by the spec passed as input props.
export type Word = { t: string; s: number; e: number; k?: boolean };
export type Phrase = { zone: "top" | "bottom"; words: Word[] };
export type Scene = { start: number; tag?: string; tr?: TrType; card: CardSpec };
export type Spec = {
  theme: ThemeName; accent?: string; accent2?: string; handle: string; duration: number;
  vo?: string; music?: number; terms?: string; phrases: Phrase[]; scenes: Scene[];
};

const FPS = 30;
const CX = 540, CY = 1000;           // where the active card sits on screen
const STEP_X = 1900;                 // world distance between cards
const TOP_ZONE_BOTTOM = 540, BOTTOM_ZONE_TOP = 1405;

// ------------------------------------------------------------------ background
const Flower: React.FC<{ x: number; y: number; r: number; color: string; rot: number; blur: number }> = ({ x, y, r, color, rot, blur }) => (
  <svg width={r * 2} height={r * 2} viewBox="-100 -100 200 200" style={{ position: "absolute", left: x - r, top: y - r, filter: `blur(${blur}px)`, transform: `rotate(${rot}deg)` }}>
    {Array.from({ length: 10 }, (_, i) => <ellipse key={i} cx={0} cy={-52} rx={9} ry={46} fill={color} opacity={0.7} transform={`rotate(${i * 36})`} />)}
    <circle r={20} fill={color} />
  </svg>
);
const Background: React.FC<{ th: Theme; camX: number; camY: number }> = ({ th, camX, camY }) => {
  if (th.name === "dark") return (
    <AbsoluteFill style={{ background: th.bg }}>
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 85% 42% at ${50 + Math.sin(camX / 2600) * 6}% 102%, ${th.glow}f0 0%, ${th.glow}55 38%, rgba(0,0,0,0) 72%)` }} />
    </AbsoluteFill>
  );
  const px = -camX * 0.05, py = -camY * 0.05;
  return (
    <AbsoluteFill style={{ background: th.bg }}>
      <Flower x={1000 + (px % 400)} y={110 + py} r={240} color={th.accent} rot={camX * 0.004} blur={11} />
      <Flower x={40 + ((px * 0.7) % 300)} y={1760 + py} r={260} color={th.accent} rot={20 - camX * 0.003} blur={12} />
      <Flower x={1110 + ((px * 1.2) % 500)} y={1180 + py * 0.6} r={150} color={th.accent} rot={8} blur={14} />
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ captions
const KeyWord: React.FC<{ th: Theme; w: Word; t: number }> = ({ th, w, t }) => {
  const k = easeOut((t - (w.s - 0.04)) / 0.2);
  const box = clamp((t - (w.s + 0.12)) / 0.16);
  const hs = 14;
  const handle = (pos: React.CSSProperties) => <div style={{ position: "absolute", width: hs, height: hs, background: th.name === "dark" ? "#000" : th.bg, border: `3px solid ${th.accent}`, ...pos }} />;
  return (
    <span style={{ position: "relative", display: "inline-block", padding: "0 16px", opacity: clamp(k), filter: k < 1 ? `blur(${(1 - clamp(k)) * 8}px)` : undefined, transform: `translateY(${(1 - clamp(k)) * 12}px)` }}>
      <span style={{ position: "absolute", inset: "8px 4px 2px", borderRadius: 14, background: th.name === "dark" ? "rgba(255,255,255,0.08)" : "rgba(255,255,255,0.85)", opacity: 1 - box, boxShadow: "0 6px 16px rgba(0,0,0,0.06)" }} />
      <span style={{ position: "relative", fontFamily: SERIF, fontStyle: "italic", fontWeight: 900, fontSize: 108, lineHeight: 1.18, letterSpacing: -1,
        background: `linear-gradient(175deg, ${th.accent} 20%, ${th.accent2} 95%)`, WebkitBackgroundClip: "text", color: "transparent" }}>{w.t}</span>
      <span style={{ position: "absolute", inset: "10px 2px 4px", border: `3px solid ${th.accent}`, opacity: box, clipPath: `inset(0 ${100 - box * 100}% 0 0)` }}>
        {box > 0.6 ? <>{handle({ left: -hs / 2 - 1, top: -hs / 2 - 1 })}{handle({ right: -hs / 2 - 1, top: -hs / 2 - 1 })}{handle({ left: -hs / 2 - 1, bottom: -hs / 2 - 1 })}{handle({ right: -hs / 2 - 1, bottom: -hs / 2 - 1 })}</> : null}
      </span>
    </span>
  );
};
const PhraseView: React.FC<{ th: Theme; p: Phrase; t: number; end: number }> = ({ th, p, t, end }) => {
  const out = clamp((t - (end - 0.25)) / 0.25);
  const style: React.CSSProperties = p.zone === "top"
    ? { position: "absolute", left: 50, right: 50, bottom: 1920 - TOP_ZONE_BOTTOM, display: "flex", flexWrap: "wrap", justifyContent: "center", alignItems: "baseline", columnGap: 20 }
    : { position: "absolute", left: 50, right: 50, top: BOTTOM_ZONE_TOP, display: "flex", flexWrap: "wrap", justifyContent: "center", alignItems: "baseline", columnGap: 20 };
  return (
    <div style={{ ...style, opacity: 1 - out, filter: out > 0 ? `blur(${out * 10}px)` : undefined, transform: `translateY(${-out * 24}px)` }}>
      {p.words.map((w, i) => {
        if (w.k) return <KeyWord key={i} th={th} w={w} t={t} />;
        const k = clamp(easeOut((t - (w.s - 0.04)) / 0.18));
        return <span key={i} style={{ fontFamily: SANS, fontWeight: 600, fontSize: 50, letterSpacing: 3, color: th.ink, opacity: k, filter: k < 1 ? `blur(${(1 - k) * 8}px)` : undefined, transform: `translateY(${(1 - k) * 10}px)`, display: "inline-block", lineHeight: 1.5 }}>{w.t}</span>;
      })}
    </div>
  );
};

// ------------------------------------------------------------------ dashed arrow between two cards (world space)
const Arrow: React.FC<{ th: Theme; from: [number, number]; to: [number, number]; k: number }> = ({ th, from, to, k }) => {
  if (k <= 0) return null;
  const [x0, y0] = from, [x1, y1] = to;
  const mx = (x0 + x1) / 2, my = (y0 + y1) / 2 + (y1 > y0 ? -140 : 140);
  const N = 40, n = Math.max(2, Math.round(N * clamp(k)));
  const pts: string[] = []; let ex = x0, ey = y0, px = x0, py = y0;
  for (let i = 0; i < n; i++) { const s = i / (N - 1); const a = (1 - s) * (1 - s), b = 2 * (1 - s) * s, c = s * s; px = ex; py = ey; ex = a * x0 + b * mx + c * x1; ey = a * y0 + b * my + c * y1; pts.push(`${ex},${ey}`); }
  const ang = Math.atan2(ey - py, ex - px) * 180 / Math.PI;
  const minX = Math.min(x0, x1, mx) - 40, minY = Math.min(y0, y1, my) - 40;
  return (
    <svg style={{ position: "absolute", left: minX, top: minY, overflow: "visible" }} width={1} height={1}>
      <g transform={`translate(${-minX},${-minY})`}>
        <polyline points={pts.join(" ")} fill="none" stroke={th.accent} strokeWidth={6} strokeDasharray="16 16" strokeLinecap="round" opacity={0.85} />
        <path d="M-22,-14 L4,0 L-22,14" transform={`translate(${ex},${ey}) rotate(${ang})`} fill="none" stroke={th.accent} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" opacity={0.9} />
      </g>
    </svg>
  );
};

// ------------------------------------------------------------------ scene transitions
// Each scene can pick how it comes in (`tr` in the spec); scenes without one cycle through the set below.
//  whip  fast horizontal whip-pan with directional motion blur and light streaks
//  push  vertical swipe, like the next Short in a feed
//  zoom  zoom-through: the camera flies into the old card, the new one lands with an overshoot and a bloom
//  flip  3D cube turn
//  iris  camera-shutter flash, then a circle reveal with an accent ring
//  arrow the signature dashed-arrow camera pan
export type TrType = "arrow" | "whip" | "zoom" | "flip" | "push" | "iris";
const TR_LEN: Record<TrType, number> = { arrow: 0.62, whip: 0.42, zoom: 0.54, flip: 0.56, push: 0.46, iris: 0.52 };
const TR_CYCLE: TrType[] = ["whip", "zoom", "push", "flip", "arrow", "iris"];
const trOf = (S: Scene[], i: number): TrType => S[i].tr ?? TR_CYCLE[(i - 1) % TR_CYCLE.length];
// the transition into scene i runs from 70% of its length before the scene start to 30% after it
const trWin = (S: Scene[], i: number): [number, number] => { const L = TR_LEN[trOf(S, i)]; return [S[i].start - 0.7 * L, S[i].start + 0.3 * L]; };
const eio = (x: number) => { x = clamp(x); return x < 0.5 ? 16 * x ** 5 : 1 - Math.pow(-2 * x + 2, 5) / 2; };   // quint in-out: a fast, snappy move
const vel = (x: number) => clamp((eio(x + 0.01) - eio(x - 0.01)) / 0.02 / 5);                                    // 0..1, peaks mid-move
const backOut = (x: number, s = 1.4) => { x = clamp(x) - 1; return 1 + (s + 1) * x ** 3 + s * x ** 2; };
const T0 = (S: Scene[], i: number) => S[i].start - 0.35;   // card clock: contents start building while the card flies in

type Look = { tf: string; blur?: number; mb?: [number, number]; dim?: number; opacity?: number };
// directional motion blur: an SVG Gaussian blur that is wide on one axis only, rebuilt every frame
const MotionBlurDefs: React.FC<{ mb: Record<string, [number, number]> }> = ({ mb }) => (
  <svg width={0} height={0} style={{ position: "absolute" }}>
    <defs>
      {Object.entries(mb).map(([id, [x, y]]) => (
        <filter key={id} id={id} x="-60%" y="-30%" width="220%" height="160%" colorInterpolationFilters="sRGB"><feGaussianBlur stdDeviation={`${x.toFixed(1)} ${y.toFixed(1)}`} /></filter>
      ))}
    </defs>
  </svg>
);
const Streaks: React.FC<{ th: Theme; v: number; dir: number; vertical?: boolean }> = ({ th, v, dir, vertical }) => {
  if (v < 0.08) return null;
  const rows = [210, 470, 690, 1010, 1240, 1500, 1720];
  return (
    <AbsoluteFill style={{ pointerEvents: "none", opacity: v * 0.55 }}>
      {rows.map((r, j) => {
        const len = 260 + ((j * 137) % 320), off = ((j * 311) % 900) - 200 + dir * (1 - v) * 300;
        const st: React.CSSProperties = vertical
          ? { left: (r / 1920) * 1080, top: off + 300, width: 3, height: len, background: `linear-gradient(180deg, transparent, ${j % 2 ? th.accent : "#ffffff"}, transparent)` }
          : { top: r, left: off, height: 3, width: len, background: `linear-gradient(90deg, transparent, ${j % 2 ? th.accent : "#ffffff"}, transparent)` };
        return <div key={j} style={{ position: "absolute", borderRadius: 3, opacity: 0.5, ...st }} />;
      })}
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ the reel
export const UIExplainer: React.FC<Spec> = (spec) => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const th = withAccent(THEMES[spec.theme], spec.accent, spec.accent2);
  const S = spec.scenes;
  const end = (i: number) => (S[i + 1]?.start ?? spec.duration);
  // which transition is running, or which scene has landed
  let tri = -1, p = 0, k = 0;
  for (let i = 1; i < S.length; i++) {
    const [a, b] = trWin(S, i);
    if (t >= a && t < b) { tri = i; p = (t - a) / (b - a); }
    if (t >= b) k = i;
  }
  const camX = (tri >= 0 ? tri - 1 + eio(p) : k) * STEP_X;
  const pushIn = (i: number) => 1 + 0.035 * clamp((t - S[i].start) / Math.max(0.5, end(i) - S[i].start));
  const settle = (i: number) => { if (i === 0 || trOf(S, i) === "zoom") return 0; const x = (t - trWin(S, i)[1]) / 0.32; return x > 0 && x < 1 ? Math.sin(x * Math.PI) * 0.014 : 0; };
  const mbDefs: Record<string, [number, number]> = {};

  const cardEl = (i: number, look: Look, lead: boolean, key: string) => {
    const u = t - T0(S, i);
    const id = `mb${key}`;
    const filters: string[] = [];
    if (look.mb && (look.mb[0] > 0.4 || look.mb[1] > 0.4)) { mbDefs[id] = look.mb; filters.push(`url(#${id})`); }
    if (look.blur && look.blur > 0.3) filters.push(`blur(${look.blur.toFixed(1)}px)`);
    if (look.dim && look.dim > 0.01) filters.push(`brightness(${(1 - look.dim).toFixed(3)})`);
    const lb = i > 0 ? trWin(S, i)[1] : -9, g = (t - lb) / 0.7;   // light sweep across the card after it lands
    return (
      <div key={key} style={{ position: "absolute", left: CX, top: CY, transformOrigin: "0 0", transform: look.tf, opacity: look.opacity ?? 1, backfaceVisibility: "hidden" }}>
        <div style={{ transform: "translate(-50%, -50%)", filter: filters.length ? filters.join(" ") : undefined, position: "relative" }}>
          {S[i].tag ? <div style={{ display: "flex", justifyContent: "center", marginBottom: 22, opacity: clamp(u / 0.3) }}><div style={{ padding: "8px 22px", borderRadius: 999, background: th.name === "dark" ? "#f2f2f2" : "#1d2433", color: th.name === "dark" ? "#111" : "#fff", fontFamily: MONO, fontWeight: 700, fontSize: 21, letterSpacing: 2 }}>{S[i].tag}</div></div> : null}
          <Lead.Provider value={lead}><CardView th={th} u={u} dur={end(i) - S[i].start + 0.35} c={S[i].card} /></Lead.Provider>
          {g > 0 && g < 1 && S[i].card.type !== "big" ? (
            <div style={{ position: "absolute", inset: 0, overflow: "hidden", borderRadius: 34, pointerEvents: "none", mixBlendMode: "screen" }}>
              <div style={{ position: "absolute", top: -200, bottom: -200, width: 260, left: `${-30 + g * 150}%`, transform: "rotate(16deg)", background: "linear-gradient(90deg, transparent, rgba(255,255,255,0.13), transparent)" }} />
            </div>
          ) : null}
        </div>
      </div>
    );
  };

  // build the frame: cards (with their transition looks) and overlays
  const layers: React.ReactNode[] = [];
  const overlays: React.ReactNode[] = [];
  if (tri < 0) {
    const z = pushIn(k) + settle(k);
    layers.push(cardEl(k, { tf: `scale(${z})` }, k > 0, `c${k}`));
  } else {
    const o = tri - 1, n = tri, type = trOf(S, n), dir = n % 2 ? 1 : -1;
    const zo = pushIn(o), e = eio(p), v = vel(p);
    if (type === "whip") {
      layers.push(cardEl(o, { tf: `translateX(${-dir * 1350 * e}px) rotate(${-dir * 2.2 * v}deg) scale(${zo})`, mb: [v * 75, 0] }, o > 0, `c${o}`));
      layers.push(cardEl(n, { tf: `translateX(${dir * 1350 * (1 - e)}px) rotate(${-dir * 2.2 * v}deg)`, mb: [v * 75, 0] }, true, `c${n}`));
      overlays.push(<Streaks key="st" th={th} v={v} dir={-dir} />);
    } else if (type === "push") {
      layers.push(cardEl(o, { tf: `translateY(${-1500 * e}px) scale(${zo * (1 - 0.08 * e)})`, mb: [0, v * 80], dim: 0.3 * e }, o > 0, `c${o}`));
      layers.push(cardEl(n, { tf: `translateY(${1500 * (1 - e)}px) scale(${0.92 + 0.08 * e})`, mb: [0, v * 80] }, true, `c${n}`));
      overlays.push(<Streaks key="st" th={th} v={v} dir={1} vertical />);
    } else if (type === "zoom") {
      const po = clamp(p / 0.62), eo = po * po * po;
      const pin = clamp((p - 0.4) / 0.6);
      if (p < 0.72) layers.push(cardEl(o, { tf: `scale(${zo * (1 + 3.4 * eo)})`, blur: 28 * eo, opacity: 1 - clamp((p - 0.32) / 0.32) }, o > 0, `c${o}`));
      if (pin > 0) layers.push(cardEl(n, { tf: `scale(${0.3 + 0.7 * backOut(pin)})`, blur: 18 * (1 - clamp(pin * 1.7)), opacity: clamp(pin / 0.22) }, true, `c${n}`));
      const fl = Math.sin(clamp((p - 0.28) / 0.34) * Math.PI);
      overlays.push(<AbsoluteFill key="bloom" style={{ pointerEvents: "none", opacity: 0.38 * fl, background: `radial-gradient(circle at 50% 52%, #ffffff 0%, ${th.accent}88 28%, rgba(0,0,0,0) 62%)`, mixBlendMode: "screen" }} />);
    } else if (type === "flip") {
      const H = 470, sq = 1 - 0.1 * Math.sin(Math.PI * e);
      layers.push(cardEl(o, { tf: `perspective(2400px) scale(${sq * zo}) translateZ(${-H}px) rotateY(${-dir * 90 * e}deg) translateZ(${H}px)`, dim: 0.65 * e, mb: [v * 18, 0] }, o > 0, `c${o}`));
      layers.push(cardEl(n, { tf: `perspective(2400px) scale(${sq}) translateZ(${-H}px) rotateY(${dir * 90 * (1 - e)}deg) translateZ(${H}px)`, dim: 0.65 * (1 - e), mb: [v * 18, 0] }, true, `c${n}`));
    } else if (type === "iris") {
      const ox = 540, oy = 1150, R = 2350 * eio(clamp((p - 0.12) / 0.88));
      layers.push(cardEl(o, { tf: `scale(${zo * (1 - 0.07 * e)})`, dim: 0.45 * e }, o > 0, `c${o}`));
      overlays.push(
        <AbsoluteFill key="iris" style={{ clipPath: `circle(${R.toFixed(1)}px at ${ox}px ${oy}px)` }}>
          <Background th={th} camX={camX} camY={0} />
          {cardEl(n, { tf: `scale(${1.08 - 0.08 * e})` }, true, `c${n}`)}
        </AbsoluteFill>,
      );
      overlays.push(<svg key="ring" style={{ position: "absolute", left: 0, top: 0, pointerEvents: "none" }} width={1080} height={1920}><circle cx={ox} cy={oy} r={Math.max(1, R)} fill="none" stroke={th.accent} strokeWidth={4 + 12 * (1 - e)} opacity={0.9 * (1 - e)} /></svg>);
      overlays.push(<AbsoluteFill key="shutter" style={{ pointerEvents: "none", background: "#fff", opacity: 0.55 * (1 - clamp(p / 0.22)) * clamp(p / 0.04) }} />);
    } else {
      // arrow: the camera pans along a dashed arrow from the old card to the new one
      const D: [number, number] = [STEP_X, n % 2 ? -480 : 380];
      const ea = ease(p), off: [number, number] = [-D[0] * ea, -D[1] * ea];
      const ak = clamp((p + 0.05) / 0.8);
      overlays.push(
        <div key="arrow" style={{ position: "absolute", left: CX + off[0], top: CY + off[1] }}>
          <Arrow th={th} from={[560, D[1] > 0 ? 160 : -160]} to={[D[0] - 600, D[1] + (D[1] > 0 ? -80 : 80)]} k={ak} />
        </div>,
      );
      layers.push(cardEl(o, { tf: `translate(${off[0]}px, ${off[1]}px) perspective(1600px) rotateY(${-6 * ea}deg) scale(${zo})`, blur: 7 * ea, opacity: 1 - 0.4 * ea }, o > 0, `c${o}`));
      layers.push(cardEl(n, { tf: `translate(${D[0] + off[0]}px, ${D[1] + off[1]}px)`, blur: 6 * (1 - ea) }, true, `c${n}`));
    }
  }

  // phrases: each lasts until the next phrase in its zone, or until its scene's outgoing transition starts
  const sceneOf = (time: number) => { let i = 0; while (i + 1 < S.length && time >= S[i + 1].start - 0.05) i++; return i; };
  const phraseEnd = (pi: number) => {
    const ph = spec.phrases[pi]; const s0 = ph.words[0].s; const si = sceneOf(s0);
    let pe = si + 1 < S.length ? trWin(S, si + 1)[0] + 0.08 : spec.duration;
    for (let j = pi + 1; j < spec.phrases.length; j++) if (spec.phrases[j].zone === ph.zone) { pe = Math.min(pe, spec.phrases[j].words[0].s - 0.02); break; }
    return pe;
  };
  // sound: a transition sound per scene change, then each card's own cues
  const cues: Cue[] = [];
  S.forEach((sc, i) => {
    if (i > 0) {
      const [a] = trWin(S, i), type = trOf(S, i);
      if (type === "whip") cues.push({ at: a, sfx: "whip", vol: 0.42 });
      else if (type === "push") cues.push({ at: a + 0.04, sfx: "whooshFast", vol: 0.4 });
      else if (type === "zoom") { cues.push({ at: a - 0.04, sfx: "whooshDeep", vol: 0.38 }); cues.push({ at: sc.start, sfx: "boom", vol: 0.16 }); }
      else if (type === "flip") cues.push({ at: sc.start - 0.55, sfx: "swoosh", vol: 0.36 });
      else if (type === "iris") { cues.push({ at: a, sfx: "shutter", vol: 0.5 }); cues.push({ at: a + 0.12, sfx: "sparkle", vol: 0.12 }); }
      else cues.push({ at: a + 0.03, sfx: "whoosh", vol: 0.3 });
      if (sc.card.type === "cta") cues.push({ at: Math.max(0, a - 2.3), sfx: "riser", vol: 0.13 });
    }
    cardEvents(sc.card, end(i) - sc.start).forEach((c) => cues.push({ ...c, at: T0(S, i) + c.at }));
  });
  const sfxFile: Record<Cue["sfx"], string> = {
    click: "sfx/click.wav", pop: "sfx/pop.wav", ding: "sfx/ding.wav", typing: "sfx/typing.wav", whoosh: "sfx/whoosh-soft.wav",
    whip: "sfx/whip-pan.wav", whooshFast: "sfx/whoosh-fast.wav", whooshDeep: "sfx/whoosh-deep.wav", swoosh: "sfx/swoosh-reverse.wav",
    boom: "sfx/boom-hit.wav", sparkle: "sfx/sparkle.wav", shutter: "sfx/camera-shutter.wav", riser: "sfx/riser.wav",
  };
  return (
    <AbsoluteFill style={{ background: th.bg, overflow: "hidden" }}>
      <Fonts />
      <Background th={th} camX={camX} camY={0} />
      {layers}
      {overlays}
      <MotionBlurDefs mb={mbDefs} />
      {/* captions */}
      {spec.phrases.map((ph, i) => {
        const s0 = ph.words[0].s - 0.05; const pe = phraseEnd(i);
        if (t < s0 || t >= pe) return null;
        return <PhraseView key={"p" + i} th={th} p={ph} t={t} end={pe} />;
      })}
      {spec.terms ? <div style={{ position: "absolute", left: 80, right: 80, bottom: 190, textAlign: "center", fontFamily: SANS, fontWeight: 500, fontSize: 22, color: th.handleInk }}>{spec.terms}</div> : null}
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 118, textAlign: "center", fontFamily: SANS, fontWeight: 500, fontSize: 30, letterSpacing: 1, color: th.handleInk }}>{spec.handle}</div>
      {/* audio */}
      {spec.vo ? <Audio src={staticFile(spec.vo)} /> : null}
      <Audio src={staticFile("music/bed.mp3")} volume={spec.music ?? 0.07} loop />
      {cues.map((c, i) => (
        <Sequence key={"sfx" + i} from={Math.max(0, Math.round(c.at * FPS))} durationInFrames={c.dur ? Math.max(1, Math.round(c.dur * FPS)) : undefined}>
          <Audio src={staticFile(sfxFile[c.sfx])} volume={c.vol ?? 0.3} loop={c.sfx === "typing"} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};

// a small built-in example so the studio opens with something (real reels pass their own spec as props)
export const DEMO: Spec = {
  theme: "cream", handle: "@yourhandle", duration: 6,
  phrases: [{ zone: "top", words: [{ t: "Claude", s: 0.3, e: 0.6 }, { t: "se", s: 0.6, e: 0.8 }, { t: "Reels", s: 0.8, e: 1.3, k: true }, { t: "banao", s: 1.3, e: 1.8 }] }],
  scenes: [{ start: 0, card: { type: "big", kicker: "DEMO", big: "3D", sub: "ui-explainer engine" } }],
};
