// pro-editor kit: drop-in Remotion pieces for pro short-form edits (1080x1920 design space).
// Copy into a project's src/ and import. No external deps beyond remotion + react.
import React from "react";

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
export const eout = (k: number) => 1 - Math.pow(1 - k, 3);
export const eio = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
/** overshoot ease (about 10%): entrances, pops */
export const back = (k: number, c1 = 1.7) => { const c3 = c1 + 1; return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2); };
/** smooth value noise (no per-frame jitter) for handheld shake */
export const noise1 = (t: number, f: number, p: number) => Math.sin(t * f + p) * 0.6 + Math.sin(t * f * 2.3 + p * 1.7) * 0.4;

// ---------------------------------------------------------------- transitions
export type Tr = "cut" | "whipL" | "whipR" | "zoom" | "flash" | "up" | "dip";
export type Shot = { t: number; tr: Tr };
/** Transition state at time t for a shot list. Out-phase 0.12 s before the cut, in-phase 0.18 s after (≈ 9 frames total). */
export const transitionAt = (shots: Shot[], t: number) => {
  let tx = 0, ty = 0, sc = 1, hb = 0, bl = 0, flash = 0, dip = 0;
  for (const sh of shots) {
    if (sh.tr === "cut") continue;
    const a = t < sh.t ? Math.pow(seg(t, sh.t - 0.12, sh.t), 2) : 0;
    const b = t >= sh.t ? Math.pow(1 - seg(t, sh.t, sh.t + 0.18), 2) : 0;
    if (a <= 0 && b <= 0) continue;
    if (sh.tr === "whipL") { tx = -620 * a + 620 * b; hb = (a + b) * 70; }
    if (sh.tr === "whipR") { tx = 620 * a - 620 * b; hb = (a + b) * 70; }
    if (sh.tr === "up") { ty = -700 * a + 700 * b; bl = (a + b) * 10; }
    if (sh.tr === "zoom") { sc = 1 + a * 0.45 + b * 0.3; bl = (a + b) * 12; }
    if (sh.tr === "flash") { flash = Math.max(a, b); sc = 1 + b * 0.12; }
    if (sh.tr === "dip") { dip = Math.max(a, b); }
  }
  return { tx, ty, sc, hb, bl, flash, dip };
};
/** Wrap the picture layer (canvas / footage) — NOT the captions — in this. scale = output/1080 (4/3 for 1440x2560). */
export const TransitionLayer: React.FC<{ shots: Shot[]; t: number; scale?: number; grade?: string; children: React.ReactNode }> = ({ shots, t, scale = 1, grade = "contrast(1.08) saturate(1.15) brightness(1.02)", children }) => {
  const s = transitionAt(shots, t);
  const blur = s.hb > 0.5 || s.bl > 0.5;
  return <>
    <svg width="0" height="0" style={{ position: "absolute" }}><filter id="pk-dirblur" x="-20%" y="-5%" width="140%" height="110%"><feGaussianBlur stdDeviation={`${(s.hb + s.bl * 0.8).toFixed(1)} ${(s.bl * 0.8).toFixed(1)}`} /></filter></svg>
    <div style={{ position: "absolute", inset: 0, transform: `translate(${s.tx * scale}px, ${s.ty * scale}px) scale(${1.02 * s.sc})`, filter: `${blur ? "url(#pk-dirblur) " : ""}${grade}` }}>{children}</div>
    <div style={{ position: "absolute", inset: 0, background: "#fff", opacity: s.flash * 0.55, pointerEvents: "none" }} />
    <div style={{ position: "absolute", inset: 0, background: "#000", opacity: s.dip, pointerEvents: "none" }} />
  </>;
};

// ---------------------------------------------------------------- captions
/** [startSec, "text with *key words* in stars"]; each line holds until the next start. */
export type Cap = [number, string];
export const parseCap = (txt: string) => {
  const out: { w: string; key: boolean }[] = []; let inK = false;
  for (const raw of txt.split(" ")) {
    const open = raw.startsWith("*"); const close = /\*[?!.,]*$/.test(raw) && !(open && raw.indexOf("*", 1) < 0);
    if (open) inK = true; out.push({ w: raw.replace(/\*/g, ""), key: inK }); if (close) inK = false;
  }
  return out;
};
/** Word-by-word pop captions. Band y≈1000–1250 (safe zone). Key words: black on accent marker. */
export const Captions: React.FC<{ caps: Cap[]; t: number; end: number; y?: number; accent?: string; font?: string; size?: number }> = ({ caps, t, end, y = 1235, accent = "#ffc94a", font = "PoppinsB", size = 74 }) => {
  const i = caps.findIndex((c, j) => t >= c[0] && t < (j + 1 < caps.length ? caps[j + 1][0] : end));
  if (i < 0) return null;
  const t0 = caps[i][0], t1 = i + 1 < caps.length ? caps[i + 1][0] : end;
  const words = parseCap(caps[i][1]); const step = Math.min(0.16, ((t1 - t0) * 0.7) / words.length); const k = back(seg(t, t0, t0 + 0.14));
  const stroke = "0 4px 0 #000, 0 0 18px rgba(0,0,0,0.8), 3px 3px 0 #000, -3px -3px 0 #000, 3px -3px 0 #000, -3px 3px 0 #000";
  return <div style={{ position: "absolute", left: 65, width: 835, top: y, display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "4px 18px", transform: `translateY(-50%) scale(${0.85 + 0.15 * k})` }}>
    {words.map((o, j) => { const a = seg(t, t0 + j * step, t0 + j * step + 0.1); if (a <= 0) return null; return (
      <span key={j} style={{ fontFamily: font, fontSize: o.key ? size * 1.14 : size, lineHeight: 1.1, color: o.key ? "#111" : "#fff", background: o.key ? accent : "transparent", padding: o.key ? "0 14px" : 0, borderRadius: 10, display: "inline-block", opacity: clamp(a * 2), transform: `scale(${0.6 + 0.4 * back(a)}) rotate(${o.key ? -2 : 0}deg)`, textShadow: o.key ? "none" : stroke, boxShadow: o.key ? "0 8px 24px rgba(0,0,0,0.5)" : undefined }}>{o.w}</span>); })}
  </div>;
};

// ---------------------------------------------------------------- numbers
/** Indian digit grouping: 18125000 -> 1,81,25,000 */
export const inr = (n: number) => { const s = Math.round(n).toString(); if (s.length <= 3) return s; return s.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ",") + "," + s.slice(-3); };
/** Ease-out counter that lands at tb with a 0.25 s pulse. Use a tabular font (fontVariantNumeric). */
export const Counter: React.FC<{ t: number; t0: number; t1: number; ta: number; tb: number; from: number; to: number; y: number; label?: string; suffix?: string; size?: number; color?: string; font?: string }> = ({ t, t0, t1, ta, tb, from, to, y, label, suffix = "", size = 170, color = "#ffc94a", font = "Anton" }) => {
  if (t < t0 || t > t1) return null;
  const k = eout(seg(t, t0, t0 + 0.3)), out = 1 - seg(t, t1 - 0.25, t1);
  const txt = inr(from + (to - from) * eout(seg(t, ta, tb))) + suffix;
  const pulse = t > tb && t < tb + 0.25 ? 1 + 0.08 * Math.sin(seg(t, tb, tb + 0.25) * Math.PI) : 1;
  return <div style={{ position: "absolute", left: 0, width: 1080, top: y, textAlign: "center", opacity: k * out, transform: `translateY(-50%) scale(${(0.85 + 0.15 * k) * pulse})` }}>
    <div style={{ fontFamily: font, fontSize: Math.min(size, 1000 / (txt.length * 0.46)), color, fontVariantNumeric: "tabular-nums", textShadow: "0 6px 0 rgba(0,0,0,0.55), 0 10px 30px rgba(0,0,0,0.7)", whiteSpace: "nowrap" }}>{txt}</div>
    {label ? <div style={{ fontFamily: "PoppinsB", fontSize: 40, letterSpacing: 8, color: "#fff", marginTop: 6 }}>{label}</div> : null}
  </div>;
};

// ---------------------------------------------------------------- finishing layers
export const Vignette: React.FC = () => <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse at 50% 48%, rgba(0,0,0,0) 50%, rgba(0,0,0,0.55) 100%)" }} />;
export const Grain: React.FC<{ frame: number; amount?: number }> = ({ frame, amount = 0.05 }) => (
  <div style={{ position: "absolute", inset: 0, opacity: amount, mixBlendMode: "overlay", backgroundImage: `repeating-radial-gradient(circle at ${(frame * 37) % 100}% ${(frame * 61) % 100}%, #fff 0px, #000 1px, #fff 2px)`, backgroundSize: "3px 3px" }} />
);
/** Debug only: draw the cross-platform safe zone (x 65–900, y 270–1250) on a still. Never leave on in renders. */
export const SafeZone: React.FC = () => <div style={{ position: "absolute", left: 65, top: 270, width: 835, height: 980, outline: "4px dashed #0f0", background: "rgba(0,255,0,0.05)" }} />;
