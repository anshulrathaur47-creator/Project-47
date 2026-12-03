import React from "react";
import { ThreeCanvas } from "@remotion/three";
import { AbsoluteFill, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";
import { Fonts, clamp, seg } from "./gpsParts";
import { C, CHAPTERS, CITY, Card, LS, MapScreen, PHRASES, Phone, POP, Scene, WHIPS, ZOOMS, pop, setAt } from "./GPSStory";

// The GPS story as a 16:9 YouTube documentary: same voice and 3D scenes, re-laid for landscape with a cinematic grade, film
// grain, letterbox on the story parts, serif chapter titles, lower-thirds for facts, subtitles, dip-to-black transitions and a
// 6-second end screen for YouTube's subscribe / next-video elements.
const FPS = 30;
const VO_END = 165.55;
export const DOC_DURATION = Math.round((VO_END + 6) * FPS);
const END = DOC_DURATION / FPS;
const SERIF = "'PlayfairDoc', Georgia, serif";

let serifReady: Promise<unknown> | null = null;
const DocFonts: React.FC = () => {
  const [h] = React.useState(() => delayRender("serif"));
  React.useEffect(() => { if (!serifReady) serifReady = document.fonts.load("italic 700 40px PlayfairDoc"); serifReady.then(() => continueRender(h)); }, [h]);
  return <style>{`@font-face { font-family: 'PlayfairDoc'; font-style: italic; font-weight: 400 900; src: url('${staticFile("fonts/PlayfairDisplay-Italic-VF.ttf")}'); }`}</style>;
};

// ------------------------------------------------------------------ documentary pieces
const LowerThird: React.FC<{ t: number; at: number; until: number; label: string; value?: string; color?: string; y?: number }> = ({ t, at, until, label, value, color = C.cyan, y = 760 }) => {
  if (t < at || t > until) return null;
  const k = seg(t, at, at + 0.45), out = seg(t, until - 0.35, until);
  return (
    <div style={{ position: "absolute", left: 110, top: y, display: "flex", alignItems: "stretch", opacity: 1 - out, transform: `translateX(${(1 - k) * -40}px)` }}>
      <div style={{ width: 6, background: color, borderRadius: 3, transform: `scaleY(${k})`, transformOrigin: "top" }} />
      <div style={{ marginLeft: 16, padding: "12px 22px", background: "rgba(6,10,20,0.78)", borderRadius: 6, clipPath: `inset(0 ${100 - k * 100}% 0 0)` }}>
        <div style={{ fontFamily: POP, fontWeight: 700, fontSize: 20, letterSpacing: 4, color, textTransform: "uppercase" }}>{label}</div>
        {value ? <div style={{ fontFamily: POP, fontWeight: 800, fontSize: 34, color: "#fff", marginTop: 2 }}>{value}</div> : null}
      </div>
    </div>
  );
};
const At: React.FC<{ t: number; at: number; until: number; x: number; y: number; children: React.ReactNode; w?: number }> = ({ t, at, until, x, y, children, w }) => (t < at || t > until ? null :
  <div style={{ position: "absolute", left: x, top: y, width: w, ...pop(t, at), opacity: clamp((t - at) * 4) * (1 - clamp((t - until + 0.25) * 4)) }}>{children}</div>);
const Sub: React.FC<{ t: number; letterbox: boolean }> = ({ t, letterbox }) => {
  const i = PHRASES.findIndex((p, j) => t >= p.words[0].s - 0.05 && t < (PHRASES[j + 1]?.words[0].s ?? p.end + 0.6));
  if (i < 0 || t > VO_END) return null;
  const p = PHRASES[i]; const k = clamp((t - p.words[0].s + 0.05) / 0.15);
  return (
    <div style={{ position: "absolute", left: 160, right: 160, top: letterbox ? 958 : 930, textAlign: "center", opacity: k }}>
      <span style={{ fontFamily: POP, fontWeight: 700, fontSize: 40, color: "#fff", textShadow: "0 2px 8px rgba(0,0,0,0.9), 0 0 2px rgba(0,0,0,1)", padding: letterbox ? 0 : "4px 16px", background: letterbox ? "transparent" : "rgba(0,0,0,0.35)", borderRadius: 8 }}>
        {p.words.map((w, j) => <span key={j} style={{ color: w.k ? C.yellow : "#fff" }}>{w.t}{j < p.words.length - 1 ? " " : ""}</span>)}
      </span>
    </div>
  );
};
const ChapterDoc: React.FC<{ t: number }> = ({ t }) => {
  let ci = -1; CHAPTERS.forEach((c, i) => { if (t >= c[0]) ci = i; });
  if (ci < 0 || t > VO_END) return null;
  const [at, n, name] = CHAPTERS[ci];
  const k = clamp((t - at - 0.3) / 0.5) * (1 - clamp((t - at - 2.6) / 0.5));
  const isTitle = ci === 1;   // after the cold open: the film's title instead of the chapter card
  return (
    <>
      {k > 0 ? <AbsoluteFill style={{ background: `rgba(0,0,0,${0.35 * k})`, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ textAlign: "center", opacity: k, transform: `translateY(${(1 - k) * 18}px)` }}>
          {isTitle ? <>
            <div style={{ fontFamily: POP, fontWeight: 900, fontSize: 170, letterSpacing: 30, color: "#fff", textShadow: "0 0 60px rgba(56,216,255,0.6)" }}>GPS</div>
            <div style={{ fontFamily: SERIF, fontStyle: "italic", fontWeight: 600, fontSize: 64, color: "#e8dcc0", marginTop: -10 }}>aasmaan se aati location</div>
          </> : <>
            <div style={{ fontFamily: POP, fontWeight: 600, fontSize: 24, letterSpacing: 12, color: C.cyan }}>CHAPTER {n}</div>
            <div style={{ width: 160 * k, height: 2, background: "rgba(255,255,255,0.6)", margin: "14px auto" }} />
            <div style={{ fontFamily: SERIF, fontStyle: "italic", fontWeight: 700, fontSize: 84, color: "#fff", textShadow: "0 4px 24px rgba(0,0,0,0.8)" }}>{name}</div>
          </>}
        </div>
      </AbsoluteFill> : null}
      <div style={{ position: "absolute", top: setAt(t) === "road" || setAt(t) === "arrive" ? 156 : 48, left: 70, display: "flex", alignItems: "center", gap: 14, opacity: 0.85 * clamp((t - at - 3.0) / 0.5) }}>
        <div style={{ fontFamily: POP, fontWeight: 700, fontSize: 18, letterSpacing: 4, color: C.cyan }}>CH {n}</div>
        <div style={{ width: 1, height: 22, background: "rgba(255,255,255,0.5)" }} />
        <div style={{ fontFamily: SERIF, fontStyle: "italic", fontSize: 28, color: "#f0e8d8" }}>{name}</div>
      </div>
    </>
  );
};
const PhoneR: React.FC<{ t: number; children: React.ReactNode; until: number; at: number }> = ({ t, children, at, until }) => (t < at || t >= until ? null :
  <div style={{ position: "absolute", inset: 0, opacity: seg(t, at, at + 0.4) * (1 - seg(t, until - 0.4, until)) }}>
    <div style={{ position: "absolute", left: 1260, top: 90, transform: "scale(0.86)", transformOrigin: "top left" }}><Phone style={{ position: "relative" }}>{children}</Phone></div>
  </div>);

const DocGraphics: React.FC<{ t: number }> = ({ t }) => {
  const k = (a: number, b: number) => seg(t, a, b);
  const ns = Math.floor((t * 1e9) % 1e9).toString();
  return (
    <>
      <PhoneR t={t} at={LS[1]} until={LS[3]}><MapScreen t={t} turn={t < LS[2]} nosignal={t >= LS[2] + 0.6} route={k(LS[1], LS[3])} /></PhoneR>
      <LowerThird t={t} at={LS[1] + 0.6} until={LS[2]} label="Google Maps" value="500 m · baayein mudein" color={C.green} />
      <LowerThird t={t} at={LS[2] + 0.8} until={LS[3]} label="Network" value="✗ No signal — par dot chal raha hai" color={C.red} />
      <At t={t} at={LS[3] + 2.4} until={LS[4]} x={820} y={300}><span style={{ fontFamily: SERIF, fontStyle: "italic", fontWeight: 800, fontSize: 300, color: C.yellow, textShadow: "0 0 60px rgba(255,210,58,0.6)" }}>?</span></At>
      <LowerThird t={t} at={LS[4] + 3.4} until={LS[5]} label="Altitude" value={`${Math.round(20200 * k(LS[4] + 3.4, LS[4] + 4.4)).toLocaleString("en-IN")} km`} color={C.yellow} />
      <At t={t} at={LS[5] + 1.0} until={LS[6]} x={110} y={120}><div style={{ display: "flex", gap: 18 }}>
        {[["31", "satellites", C.cyan, 0], ["6", "orbit planes", C.pink, 1.0], ["2×", "chakkar / din", C.green, 2.4]].map(([v, l, c, d]) => <div key={l as string} style={pop(t, LS[5] + 1.0 + (d as number))}><Card style={{ padding: "14px 24px", textAlign: "center" }}><div style={{ fontWeight: 900, fontSize: 54, color: c as string }}>{v}</div><div style={{ fontSize: 22, color: C.dim }}>{l}</div></Card></div>)}
      </div></At>
      <At t={t} at={LS[6] + 0.8} until={LS[7]} x={110} y={120}><Card style={{ padding: "20px 28px" }}>
        <div style={{ fontSize: 30, fontWeight: 800, color: C.cyan }}>⚛ Atomic Clock</div>
        <div style={{ marginTop: 8, fontFamily: "'JetBrains Mono', monospace", fontWeight: 700, fontSize: 46, color: C.green }}>22:00:0{Math.floor(t % 10)}.<span style={{ color: C.yellow }}>{"000000000".slice(ns.length) + ns}</span></div>
        <div style={{ marginTop: 6, fontSize: 24, color: C.dim, opacity: k(LS[6] + 3.2, LS[6] + 3.8) }}>1 nanosecond = second ka arabvaan hissa</div></Card></At>
      {t >= LS[7] + 1.4 && t < LS[8] ? <div style={{ position: "absolute", left: 110, top: 120, display: "flex", flexDirection: "column", gap: 14 }}>
        {[["CODE", "PRN 07", C.cyan, 2.6], ["JAGAH", "orbit x, y, z", C.pink, 4.2], ["SAMAY", "22:00:00.000000", C.yellow, 6.0]].map(([a, b, c, d]) => <div key={a as string} style={pop(t, LS[7] + (d as number))}><Card style={{ padding: "10px 20px", fontSize: 30, display: "flex", gap: 14, borderColor: c as string }}><span style={{ color: c as string, fontWeight: 900 }}>{a}</span><span style={{ fontFamily: "'JetBrains Mono', monospace" }}>{b}</span></Card></div>)}
      </div> : null}
      <LowerThird t={t} at={LS[8] + 1.2} until={LS[9]} label="Light speed · 3,00,000 km/s" value={`${Math.round(70 * k(LS[8] + 2.0, LS[8] + 4.2))} ms mein phone tak`} color={C.yellow} />
      <At t={t} at={LS[9] + 2.6} until={LS[10]} x={110} y={120}><Card style={{ padding: "18px 26px" }}>
        <div style={{ fontSize: 42, fontWeight: 900 }}><span style={{ color: C.green }}>Doori</span> = <span style={{ color: C.yellow }}>Raftaar</span> × <span style={{ color: C.cyan }}>Samay</span></div>
        <div style={{ marginTop: 10, fontFamily: "'JetBrains Mono', monospace", fontSize: 30, opacity: k(LS[9] + 4.4, LS[9] + 5.0) }}>3,00,000 × 0.067 s ≈ <b style={{ color: C.green }}>20,100 km</b></div></Card></At>
      <LowerThird t={t} at={LS[10] + 2.0} until={LS[10] + 4.5} label="Step 1" value="1 satellite = 1 gola" color={C.cyan} />
      <LowerThird t={t} at={LS[10] + 6.0} until={LS[11]} label="Step 2" value="2 satellite = 1 ghera" color={C.pink} />
      <LowerThird t={t} at={LS[11] + 1.8} until={LS[11] + 4.6} label="Step 3" value="3 satellite = 2 point" color={C.yellow} />
      <LowerThird t={t} at={LS[11] + 4.8} until={LS[12]} label="Trilateration" value="4 satellite = jagah + sahi samay" color={C.green} />
      <At t={t} at={LS[12] + 2.0} until={LS[13]} x={110} y={120}><Card style={{ padding: "16px 24px" }}>
        <div style={{ display: "flex", gap: 26 }}>{[["Dharti", 0, "#fff"], ["Satellite", 38 * k(LS[12] + 4.4, LS[12] + 7.0), C.yellow]].map(([n, g, c]) => <div key={n as string}><div style={{ fontSize: 22, color: C.dim }}>{n}</div><div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 34, fontWeight: 700, color: c as string }}>{String(Math.floor(t * 1000) % 1000000 + Math.round(g as number))} µs</div></div>)}</div>
        <div style={{ marginTop: 8, fontWeight: 900, fontSize: 44, color: C.yellow, opacity: k(LS[12] + 6.0, LS[12] + 6.6) }}>+38 µs / din</div></Card></At>
      <PhoneR t={t} at={LS[13]} until={LS[14] - 0.1}><MapScreen t={t} route={0.4} drift={k(LS[13] + 1.0, LS[13] + 3.8) * (1 - k(LS[13] + 5.0, LS[13] + 6.0))} /></PhoneR>
      <LowerThird t={t} at={LS[13] + 2.6} until={LS[13] + 5.2} label="Bina correction" value="✗ 10 km / din galat" color={C.red} />
      <LowerThird t={t} at={LS[13] + 5.4} until={LS[14]} label="Solution" value="✓ ghadi pehle se dheemi" color={C.green} />
      <LowerThird t={t} at={LS[14] + 1.6} until={LS[15]} label="Earth orientation" value="Dharti ki dagmagaahat" color={C.yellow} />
      <LowerThird t={t} at={LS[15] + 1.4} until={LS[15] + 4.4} label="VLBI" value="Duniya bhar ke radio telescopes" color={C.cyan} />
      <LowerThird t={t} at={LS[15] + 4.6} until={LS[16]} label="Quasar" value="Arabon prakash varsh door" color={C.orange} />
      <LowerThird t={t} at={LS[16] + 1.2} until={LS[17]} label="Control segment" value="Ground stations · roz update" color={C.yellow} />
      <LowerThird t={t} at={LS[17] + 2.2} until={CITY - 0.1} label="Ionosphere" value="Signal dheema" color={C.pink} />
      <LowerThird t={t} at={CITY + 0.3} until={LS[18]} label="Multipath" value="Imaarat se takra kar signal" color={C.red} />
      {t >= LS[18] && t < LS[19] ? <div style={{ position: "absolute", left: 110, top: 120, display: "flex", flexDirection: "column", gap: 10 }}>
        {[["GPS · USA", C.cyan, 0.3], ["GLONASS · Russia", C.red, 1.5], ["Galileo · Europe", C.green, 2.7], ["NavIC · Bharat", C.orange, 3.4]].map(([n, c, d]) => <div key={n as string} style={pop(t, LS[18] + (d as number))}><Card style={{ padding: "8px 18px", fontSize: 28, fontWeight: 800, color: c as string, borderColor: c as string }}>● {n}</Card></div>)}
      </div> : null}
      <PhoneR t={t} at={LS[19]} until={LS[20]}><MapScreen t={t} route={0.5} /></PhoneR>
      {t >= LS[19] && t < LS[20] ? <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0, opacity: seg(t, LS[19], LS[19] + 0.4) * (1 - seg(t, LS[20] - 0.4, LS[20])) }}>
        <g transform="translate(700,560)"><path d="M0 0 L-40 170 M0 0 L40 170 M-28 115 L28 115 M-18 62 L18 62" stroke="#c8ccd4" strokeWidth={6} /><circle r={10} fill={C.yellow} />{[1, 2, 3].map((i) => <path key={i} d={`M ${-14 * i} ${-14 * i} A ${20 * i} ${20 * i} 0 0 1 ${14 * i} ${-14 * i}`} stroke={C.yellow} strokeWidth={4} fill="none" opacity={((t * 2 + i) % 3) / 3} />)}</g>
        <path d="M 720 540 Q 1000 420 1250 470" stroke={C.yellow} strokeWidth={5} strokeDasharray="12 10" fill="none" opacity={seg(t, LS[19] + 0.8, LS[19] + 1.4)} />
        {[[900, 110], [1150, 70], [1700, 90]].map(([x, y], i) => <g key={i} opacity={seg(t, LS[19] + 4.6 + i * 0.3, LS[19] + 5.1 + i * 0.3)}><rect x={x - 12} y={y - 12} width={24} height={24} fill="#d8a838" /><rect x={x - 46} y={y - 6} width={28} height={12} fill="#2a5ac8" /><rect x={x + 18} y={y - 6} width={28} height={12} fill="#2a5ac8" /><line x1={x} y1={y} x2={1450} y2={480} stroke={C.cyan} strokeWidth={4} strokeDasharray="10 8" /></g>)}
      </svg> : null}
      <LowerThird t={t} at={LS[19] + 1.0} until={LS[19] + 6.2} label="A-GPS" value="Internet = sirf madad" color={C.yellow} />
      <LowerThird t={t} at={LS[19] + 6.4} until={LS[20]} label="Location" value="Hamesha aasmaan se" color={C.cyan} />
      <PhoneR t={t} at={LS[20]} until={LS[21]}><MapScreen t={t} offline nosignal route={k(LS[20], LS[21])} acc={0.6} /></PhoneR>
      {/* end screen: subscribe + two next-video slots (YouTube end-screen elements go on top) */}
      {t >= VO_END - 0.5 ? <AbsoluteFill style={{ opacity: seg(t, VO_END - 0.5, VO_END + 0.3), background: "rgba(2,4,12,0.72)" }}>
        <div style={{ position: "absolute", top: 110, left: 0, right: 0, textAlign: "center", fontFamily: SERIF, fontStyle: "italic", fontWeight: 700, fontSize: 64, color: "#fff" }}>Aur kahaniyaan dekhiye</div>
        {[0, 1].map((i) => <div key={i} style={{ position: "absolute", top: 300, left: 260 + i * 760, width: 640, height: 360, borderRadius: 14, border: "3px dashed rgba(255,255,255,0.35)", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: POP, fontWeight: 700, fontSize: 30, color: "rgba(255,255,255,0.5)" }}>{i ? "Agla video" : "Best video"}</div>)}
        <div style={{ position: "absolute", top: 760, left: 0, right: 0, display: "flex", justifyContent: "center", gap: 26, alignItems: "center" }}>
          <div style={{ width: 120, height: 120, borderRadius: 60, background: `conic-gradient(${C.yellow}, ${C.pink}, ${C.cyan}, ${C.yellow})`, padding: 6, boxSizing: "border-box" }}><div style={{ width: "100%", height: "100%", borderRadius: "50%", background: C.dark }} /></div>
          <div><div style={{ fontFamily: POP, fontWeight: 800, fontSize: 40, color: "#fff" }}>@anshul_rathaur47</div><div style={{ fontFamily: POP, fontSize: 24, color: C.dim }}>Science · Tech · Kahaniyaan</div></div>
          <div style={{ padding: "18px 34px", borderRadius: 12, background: "#e62117", color: "#fff", fontFamily: POP, fontWeight: 800, fontSize: 32, transform: `scale(${1 + 0.04 * Math.sin(t * 4)})` }}>SUBSCRIBE</div>
        </div>
      </AbsoluteFill> : null}
    </>
  );
};

// documentary transitions: dip to black at chapters, a short soft dip inside them
const docFx = (t: number) => {
  for (const b of ZOOMS) { const d = Math.abs(t - b); if (d < 0.45) return { dip: 1 - d / 0.45, scale: 1 + 0.04 * (1 - d / 0.45) }; }
  for (const b of WHIPS) { const d = Math.abs(t - b); if (d < 0.18) return { dip: 0.6 * (1 - d / 0.18), scale: 1 }; }
  return { dip: 0, scale: 1 };
};
export const GPSDoc: React.FC = () => {
  const frame = useCurrentFrame(); const t = Math.min(frame / FPS, VO_END + 6);
  const tt = Math.min(t, VO_END - 0.05);   // the 3D holds its last moment under the end screen
  const set = setAt(tt);
  const letterbox = set === "road" || set === "arrive" || set === "interior";
  const fx = docFx(t);
  const fade = Math.min(clamp(t / 0.5), clamp((END - t) / 1.0));
  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <Fonts /><DocFonts />
      <svg width={0} height={0} style={{ position: "absolute" }}><defs><filter id="grain"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves={2} seed={frame % 9} /><feColorMatrix type="saturate" values="0" /></filter></defs></svg>
      <AbsoluteFill style={{ transform: `scale(${fx.scale})`, filter: letterbox ? "contrast(1.1) saturate(0.92) sepia(0.12)" : "contrast(1.08) saturate(1.02)" }}>
        <ThreeCanvas width={1920} height={1080} gl={{ antialias: true }} camera={{ fov: 40, position: [0, 0, 9] }}><Scene t={tt} /></ThreeCanvas>
      </AbsoluteFill>
      {/* teal-orange split, vignette, grain */}
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(0,60,90,0.12), rgba(120,60,0,0.08))", mixBlendMode: "overlay" }} />
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(0,0,0,0) 55%, rgba(0,0,0,0.55) 100%)" }} />
      <AbsoluteFill style={{ filter: "url(#grain)", opacity: 0.07, mixBlendMode: "overlay", background: "#808080" }} />
      <DocGraphics t={t} />
      {letterbox && t < VO_END ? <><div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 132, background: "#000" }} /><div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 132, background: "#000" }} /></> : null}
      <ChapterDoc t={t} />
      <Sub t={t} letterbox={letterbox} />
      {t < VO_END ? <div style={{ position: "absolute", right: 60, top: letterbox ? 152 : 44, fontFamily: POP, fontWeight: 700, fontSize: 22, color: "rgba(255,255,255,0.45)" }}>@anshul_rathaur47</div> : null}
      <AbsoluteFill style={{ backgroundColor: "#000", opacity: Math.max(1 - fade, fx.dip) }} />
    </AbsoluteFill>
  );
};
