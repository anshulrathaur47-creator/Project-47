import React from "react";
import { AbsoluteFill, Audio, Img, Sequence, staticFile, useCurrentFrame } from "remotion";
import {
  Abs, Bokeh, Bow, CREAM, DEEP, Envelope, Fonts, GOLD, GOLD2, Garland, GodRays, ITALIC, Lantern, PineTree, RED, Reindeer, Room,
  SCRIPT, SERIF, Snow, Sparkles, back, clamp, eOut, eio, k01, pop, rise, rnd,
} from "./Invite";
import { Gold3D, Ribbon, Star4 } from "./InviteV4";

// v5: the professional invite. Same look and story as v1 (user: "jo 1st wala tha baisa hi banao"), with the full
// invitation details, premium 3D gold type, and only the user's Jingle Bells track (looped, see v5/make_music.py).
export const FPS5 = 30;
export const END5 = 30.68;
const S = [0, 4.39, 8.75, 14.77, 21.86];

const Twinkles: React.FC<{ t: number; pts: number[][]; from?: number }> = ({ t, pts, from = 0 }) => (
  <>{pts.map(([x, y, s, ph], i) => (t > from + i * 0.15 ? <Star4 key={i} x={x} y={y} s={s} t={t} ph={ph} /> : null))}</>
);

// ---------------------------------------------------------------- 1: the envelope on the table
const Scene1: React.FC<{ lt: number }> = ({ lt }) => {
  const z = 1 + 0.12 * eio(lt / 4.7);
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ transform: `scale(${z}) rotate(${-1 + lt * 0.2}deg)`, transformOrigin: "50% 62%" }}>
        <Room t={lt} />
        <div style={{ position: "absolute", left: 540 - 380, top: 1000, transform: "perspective(1600px) rotateX(24deg)", transformOrigin: "50% 100%" }}>
          <Envelope w={760} t={lt} crack={0} open={0} light={0} card={0} />
        </div>
        <Bokeh t={lt} n={10} seed={21} y0={1500} h={420} blur={22} />
      </AbsoluteFill>
      <Abs y={230} style={{ textAlign: "center", ...rise(lt, 0.7, 1.0, 30) }}>
        <div style={{ fontFamily: SERIF, fontWeight: 700, fontSize: 40, letterSpacing: 14, color: CREAM, textShadow: "0 4px 20px #000" }}>A SPECIAL</div>
        <div style={{ marginTop: -6 }}><Gold3D text="Invitation" t={lt} size={170} font={SCRIPT} depth={9} glow={0.8} /></div>
        <div style={{ fontFamily: SERIF, fontWeight: 700, fontSize: 36, letterSpacing: 12, color: CREAM, opacity: 0.9, textShadow: "0 4px 20px #000" }}>JUST FOR YOU</div>
      </Abs>
      <Twinkles t={lt} from={1.2} pts={[[170, 300, 26, 0], [905, 330, 22, 1.4], [860, 560, 18, 2.8], [210, 545, 16, 4]]} />
      <Sparkles t={lt} n={26} seed={2} area={[100, 700, 880, 900]} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- 2: Santa breaks the seal and opens the envelope
const S2 = { IN: 0.15, CRACK: 1.1, OPEN: 1.65, LIGHT: 1.9, CARD: 2.4 };
const Scene2: React.FC<{ lt: number }> = ({ lt }) => {
  const z = 1.05 + 0.16 * eio(lt / 4.7);
  const crack = k01(lt, S2.CRACK, 0.7), open = eio(k01(lt, S2.OPEN, 0.8)), light = eOut(k01(lt, S2.LIGHT, 1.4)), card = eOut(k01(lt, S2.CARD, 1.4));
  const sIn = back(k01(lt, S2.IN, 0.8), 1.2), lean = Math.sin(k01(lt, S2.CRACK - 0.4, 0.9) * Math.PI) * 4;
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ transform: `scale(${z})`, transformOrigin: "60% 70%" }}>
        <Room t={lt + 6} />
        <GodRays t={lt} x={650} y={1080} k={light * 0.9} />
        <div style={{ position: "absolute", left: 650 - 350, top: 1060, transform: "perspective(1600px) rotateX(18deg)", transformOrigin: "50% 100%" }}>
          <Envelope w={700} t={lt} crack={crack} open={open} light={light} card={card} />
        </div>
        <Img src={staticFile("santa.png")} style={{ position: "absolute", left: -60 - 700 * (1 - sIn), top: 600, width: 620, transform: `rotate(${lean}deg)`, transformOrigin: "0% 100%", filter: "drop-shadow(0 20px 40px rgba(0,0,0,0.6)) brightness(1.03)" }} />
        {lt > S2.CRACK && lt < S2.CRACK + 0.8 ? (
          <div style={{ position: "absolute", left: 650 - 160, top: 1060 + 700 * 0.66 * 0.6 - 230, width: 320, height: 320, borderRadius: "50%", background: `radial-gradient(circle, #fff 0%, ${GOLD}aa 30%, transparent 65%)`,
            opacity: 1 - k01(lt, S2.CRACK, 0.8), transform: `scale(${0.5 + 1.5 * eOut(k01(lt, S2.CRACK, 0.8))})`, mixBlendMode: "screen" }} />
        ) : null}
      </AbsoluteFill>
      <Snow t={lt} n={70} seed={11} up={light * 1.4} />
      <Sparkles t={lt} n={30 + Math.round(light * 30)} seed={8} area={[150, 500, 800, 900]} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- 3: snowy wonderland, reindeer, the title
const Scene3: React.FC<{ lt: number }> = ({ lt }) => {
  const drift = lt * 6, reveal = eio(k01(lt, 1.8, 1.2));
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ background: "linear-gradient(180deg, #071338 0%, #13307a 35%, #3d3aa0 62%, #b04a9a 84%, #f08aa0 100%)" }} />
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 60% 25% at ${40 + Math.sin(lt * 0.3) * 8}% 30%, rgba(80,255,190,0.28), transparent 70%)`, mixBlendMode: "screen" }} />
      {Array.from({ length: 60 }, (_, i) => <div key={i} style={{ position: "absolute", left: rnd(i + 40) * 1080, top: rnd(i * 2 + 40) * 1100, width: 3, height: 3, borderRadius: 3, background: "#fff", opacity: 0.3 + 0.7 * Math.abs(Math.sin(lt * 2 + i)) }} />)}
      <div style={{ position: "absolute", left: 790, top: 360, width: 150, height: 150, borderRadius: 80, background: "radial-gradient(circle at 40% 40%, #fffbe8, #f6e7b8 60%, #d8c590)", boxShadow: "0 0 120px 40px rgba(255,240,200,0.35)" }} />
      <svg width={1080} height={900} viewBox="0 0 1080 900" style={{ position: "absolute", left: 0, top: 1020 }}>
        <defs>
          <linearGradient id="h1v5" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#dfe8ff" /><stop offset="1" stopColor="#8fa3e6" /></linearGradient>
          <linearGradient id="h2v5" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor="#b8c6f4" /></linearGradient>
        </defs>
        <path d={`M 0 ${170 + drift * 0.2} Q 300 40 600 150 T 1080 120 L 1080 900 L 0 900 Z`} fill="url(#h1v5)" opacity={0.8} />
        <path d="M 0 330 Q 260 220 560 300 T 1080 260 L 1080 900 L 0 900 Z" fill="url(#h2v5)" />
      </svg>
      {[[40, 1010, 1.0], [210, 1080, 0.7], [820, 990, 1.1], [960, 1090, 0.75], [600, 1120, 0.55]].map(([x, y, s], i) => <PineTree key={i} x={x - drift * 0.4} y={y} s={s} t={lt} seed={i * 13} />)}
      <Garland t={lt} />
      {[{ x: 20, y: 1250, s: 1.25, ph: 0 }, { x: 360, y: 1360, s: 1.4, ph: 1.6 }, { x: 690, y: 1250, s: 1.25, ph: 3.1, flip: true }].map((r, i) => {
        const inK = eOut(k01(lt, 0.2 + i * 0.2, 0.8));
        return (
          <div key={i} style={{ position: "absolute", left: r.x + Math.sin(lt * 1.1 + i) * 40 + (r.flip ? 1 : -1) * 500 * (1 - inK), top: r.y, opacity: inK }}>
            <Reindeer t={lt} phase={r.ph} s={r.s} flip={r.flip} glow={0.5 + 0.5 * Math.sin(lt * 3 + i)} />
          </div>
        );
      })}
      {/* title */}
      <Abs y={175} style={{ textAlign: "center", ...rise(lt, 0.3, 0.6, 40) }}>
        <Gold3D text="Prem & Burnie" t={lt} size={92} font={SERIF} weight={800} ls={2} depth={6} glow={0.6} />
      </Abs>
      <Abs y={305} style={{ textAlign: "center", ...rise(lt, 0.8, 0.6, 30) }}>
        <div style={{ fontFamily: ITALIC, fontStyle: "italic", fontWeight: 500, fontSize: 54, color: "#fff", textShadow: "0 3px 14px rgba(0,0,0,0.7)" }}>Invite You to Their</div>
      </Abs>
      <Abs y={400} style={{ display: "flex", justifyContent: "center", ...pop(lt, 1.3, 0.5, 0.3) }}>
        <div style={{ padding: "6px 64px", background: `linear-gradient(180deg, #fff1b8, ${GOLD} 40%, ${GOLD2})`, clipPath: "polygon(0 0, 100% 0, 94% 50%, 100% 100%, 0 100%, 6% 50%)", fontFamily: SERIF, fontWeight: 900, fontSize: 72, color: DEEP, textShadow: "0 2px 0 rgba(255,250,220,0.8)" }}>2026</div>
      </Abs>
      <Abs y={490} style={{ textAlign: "center", clipPath: `inset(-20% ${100 - reveal * 100}% -20% -5%)` }}>
        <Gold3D text="Christmas" t={lt} size={260} font={SCRIPT} depth={12} glow={0.75 + 0.2 * Math.sin(lt * 3)} />
      </Abs>
      {reveal > 0 && reveal < 1 ? <div style={{ position: "absolute", left: 90 + reveal * 900, top: 600, width: 80, height: 80, marginLeft: -40, borderRadius: 40, background: `radial-gradient(circle, #fff, ${GOLD}88 40%, transparent 70%)` }} /> : null}
      <Abs y={800} style={{ display: "flex", justifyContent: "center", transform: `scale(${1 + 0.06 * Math.max(0, Math.sin((lt - 3.3) * Math.PI * 1.8)) * k01(lt, 3.3, 0.1) * (1 - k01(lt, 3.9, 0.1))})` }}>
        {lt > 3.25 ? <Ribbon t={lt} at={3.3} text="BASH" size={112} W={560} ls={22} /> : null}
      </Abs>
      <Twinkles t={lt} from={3.4} pts={[[150, 560, 30, 0], [940, 520, 26, 1.5], [905, 790, 22, 3], [170, 820, 20, 4.2]]} />
      <Snow t={lt} n={80} seed={17} />
      <Snow t={lt} n={10} seed={23} big />
      <Sparkles t={lt} n={30} seed={13} area={[60, 150, 960, 850]} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- 4: the banquet hall, save the date
const Scene4: React.FC<{ lt: number }> = ({ lt }) => {
  const glide = 1 + 0.16 * eio(lt / 7.1);
  const wave = Math.sin(lt * 6) * 5 * k01(lt, 2.0, 0.6) * (1 - k01(lt, 6.0, 0.8));
  return (
    <AbsoluteFill style={{ background: "#2a0d08" }}>
      <AbsoluteFill style={{ transform: `scale(${glide})`, transformOrigin: "50% 30%" }}>
        <Img src={staticFile("hall.jpg")} style={{ position: "absolute", left: -500, top: -100, width: 2080, height: 2120, objectFit: "cover", filter: "blur(14px) saturate(1.3) brightness(0.75)" }} />
      </AbsoluteFill>
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(40,10,5,0.2) 0%, rgba(60,10,8,0.35) 50%, rgba(25,4,3,0.85) 100%)" }} />
      <Bokeh t={lt} n={20} seed={31} y0={0} h={1300} blur={10} />
      <Abs y={120} style={{ textAlign: "center", ...rise(lt, 0.25, 0.6, 30) }}>
        <Gold3D text="Save the Date" t={lt} size={150} font={SCRIPT} depth={8} glow={0.7} />
      </Abs>
      <div style={{ position: "absolute", left: 40, top: 360, width: 1000, height: 357, borderRadius: 26, overflow: "hidden", border: `5px solid ${GOLD}`, boxShadow: `0 0 50px rgba(255,200,100,0.35), 0 20px 50px rgba(0,0,0,0.6)`, ...rise(lt, 0.1, 0.7, 40) }}>
        <Img src={staticFile("hall.jpg")} style={{ width: "100%", height: "100%", objectFit: "cover", transform: `scale(${1.02 + 0.14 * eio(lt / 7.1)}) translateX(${-lt * 4}px)` }} />
        <AbsoluteFill style={{ background: `linear-gradient(110deg, transparent 35%, rgba(255,240,200,0.25) 48%, transparent 60%)`, transform: `translateX(${-1200 + ((lt * 500) % 2600)}px)` }} />
      </div>
      <Img src={staticFile("tree.png")} style={{ position: "absolute", right: -60, top: 1010, width: 400, filter: "drop-shadow(0 0 30px rgba(255,200,100,0.4))" }} />
      <Abs x={90} y={800} w={900} style={{ ...pop(lt, 0.6, 0.6, 0.6) }}>
        <div style={{ position: "relative", borderRadius: 40, padding: "70px 30px 40px", background: `linear-gradient(170deg, #fffaf0, ${CREAM} 60%, #f2e2bf)`, border: `6px solid ${GOLD2}`, boxShadow: `inset 0 0 0 10px #fffaf0, inset 0 0 0 13px ${GOLD}, 0 24px 60px rgba(0,0,0,0.55)`, textAlign: "center", overflow: "visible" }}>
          <div style={{ position: "absolute", left: 330, top: -62 }}><Bow /></div>
          <div style={{ fontFamily: SERIF, fontWeight: 900, fontSize: 86, color: "#7d0a14", lineHeight: 1.05, textShadow: "0 2px 0 #fff, 0 -1px 0 rgba(60,0,0,0.25)" }}>25<sup style={{ fontSize: 40 }}>th</sup> December</div>
          <div style={{ fontFamily: SERIF, fontWeight: 900, fontSize: 86, color: "#7d0a14", lineHeight: 1.1, textShadow: "0 2px 0 #fff, 0 -1px 0 rgba(60,0,0,0.25)" }}>2026</div>
          <div style={{ display: "inline-block", marginTop: 18, padding: "12px 46px", borderRadius: 999, background: `linear-gradient(180deg, #c8172a, ${RED} 55%, #6e0810)`, border: `4px solid ${GOLD}`, boxShadow: "0 8px 18px rgba(80,0,10,0.45)", fontFamily: SERIF, fontWeight: 800, fontSize: 50, letterSpacing: 3, color: "#ffe9a8", ...pop(lt, 1.5, 0.5, 0.3) }}>7 PM ONWARDS</div>
          <div style={{ position: "absolute", inset: 0, borderRadius: 40, overflow: "hidden", pointerEvents: "none" }}>
            <div style={{ position: "absolute", inset: 0, background: `linear-gradient(110deg, transparent 40%, rgba(255,255,255,0.55) 50%, transparent 60%)`, transform: `translateX(${-1200 + (((lt - 1.2) * 700) % 2800)}px)` }} />
          </div>
        </div>
      </Abs>
      <Lantern t={lt} x={600} y={1560} s={1.05} />
      <Img src={staticFile("santa.png")} style={{ position: "absolute", left: -50 - 600 * (1 - back(k01(lt, 1.0, 0.8), 1.2)), top: 1230, width: 560, transform: `rotate(${wave}deg) translateY(${Math.sin(lt * 3) * 6}px)`, transformOrigin: "10% 100%", filter: "drop-shadow(0 20px 40px rgba(0,0,0,0.6))" }} />
      {lt > 2.0 && lt < 6.9 ? <div style={{ position: "absolute", left: 300, top: 1225, ...pop(lt, 2.1, 0.5, 0.3), opacity: 1 - k01(lt, 6.3, 0.5) }}><Gold3D text="Ho Ho Ho!" t={lt} size={86} font={SCRIPT} depth={5} glow={0.8} /></div> : null}
      <Twinkles t={lt} from={1.0} pts={[[120, 820, 24, 0], [960, 840, 22, 1.6], [940, 1290, 18, 3.1]]} />
      <Snow t={lt} n={70} seed={41} />
      <Sparkles t={lt} n={22} seed={33} area={[80, 760, 920, 520]} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- 5: venue, then the full invite card
const Scene5: React.FC<{ lt: number }> = ({ lt }) => {
  const P = 3.65, out = eio(k01(lt, P - 0.2, 0.7)), pk = back(k01(lt, P, 0.9), 1.1);
  return (
    <AbsoluteFill style={{ background: "radial-gradient(ellipse 85% 60% at 50% 40%, #8a1220 0%, #4a0610 55%, #22020a 100%)" }}>
      <Bokeh t={lt} n={22} seed={51} />
      <GodRays t={lt} x={540} y={900} k={0.35 + 0.35 * pk} size={2600} />
      <AbsoluteFill style={{ opacity: 1 - out, transform: `scale(${1 - 0.25 * out}) translateY(${-200 * out}px)` }}>
        <Abs y={190} style={{ textAlign: "center", ...rise(lt, 0.2, 0.6, 30) }}><Gold3D text="Venue" t={lt} size={140} font={SCRIPT} depth={8} glow={0.7} /></Abs>
        <Abs x={50} y={400} w={980} style={pop(lt, 0.5, 0.55, 0.5)}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 18, padding: "28px 20px", borderRadius: 30, background: `linear-gradient(180deg, #c3162a, ${RED} 50%, #6e0810)`, border: `5px solid ${GOLD}`, boxShadow: `inset 0 0 0 4px #6e0810, inset 0 0 0 6px ${GOLD2}, 0 20px 50px rgba(0,0,0,0.5)` }}>
            <svg width={64} height={84} viewBox="0 0 24 32" style={{ filter: "drop-shadow(0 4px 6px rgba(0,0,0,0.4))" }}><path d="M12 0C5.4 0 0 5.3 0 11.8 0 20.6 12 32 12 32s12-11.4 12-20.2C24 5.3 18.6 0 12 0z" fill={GOLD} /><circle cx={12} cy={12} r={5} fill={RED} /></svg>
            <div style={{ fontFamily: SERIF, fontWeight: 800, fontSize: 58, color: "#fff", lineHeight: 1.1, textAlign: "left", textShadow: "0 3px 0 rgba(60,0,10,0.5)" }}>Hotel Dayal<br />International</div>
          </div>
        </Abs>
        <Abs y={680} style={{ display: "flex", justifyContent: "center", ...pop(lt, 1.1, 0.5, 0.3) }}>
          <div style={{ padding: "10px 70px", background: `linear-gradient(180deg, #fff1b8, ${GOLD} 40%, ${GOLD2})`, clipPath: "polygon(0 0, 100% 0, 94% 50%, 100% 100%, 0 100%, 6% 50%)", fontFamily: SERIF, fontWeight: 900, fontSize: 64, color: DEEP }}>7<sup style={{ fontSize: 30 }}>th</sup> Floor</div>
        </Abs>
        <Abs y={830} style={{ textAlign: "center", ...rise(lt, 1.6, 0.6, 30) }}>
          <div style={{ fontFamily: SERIF, fontWeight: 700, fontSize: 42, color: CREAM, lineHeight: 1.5, textShadow: "0 3px 12px rgba(0,0,0,0.6)" }}>112, S.N.P. Area, Aambagan,<br />Sakchi Highway, Jamshedpur – 831001</div>
        </Abs>
      </AbsoluteFill>
      {lt > P - 0.1 ? (
        <div style={{ position: "absolute", left: 90, top: 290, width: 900, opacity: clamp(k01(lt, P, 0.3) * 1.5), transform: `scale(${0.55 + 0.45 * pk}) rotate(${-6 * (1 - pk)}deg)`, transformOrigin: "50% 50%" }}>
          <div style={{ position: "relative", padding: 12, borderRadius: 22, background: `linear-gradient(150deg, #fff1b8, ${GOLD} 30%, ${GOLD2} 60%, #fff0b8)`, boxShadow: `0 0 70px rgba(255,200,100,0.55), 0 30px 60px rgba(0,0,0,0.6)` }}>
            <Img src={staticFile("poster.jpg")} style={{ display: "block", width: "100%", borderRadius: 12 }} />
            <div style={{ position: "absolute", inset: 12, borderRadius: 12, overflow: "hidden" }}>
              <AbsoluteFill style={{ background: "linear-gradient(110deg, transparent 38%, rgba(255,250,225,0.45) 50%, transparent 62%)", transform: `translateX(${-1300 + ((lt - P - 0.6) * 1100) % 3000}px)`, mixBlendMode: "overlay" }} />
            </div>
          </div>
        </div>
      ) : null}
      {lt > P + 1.0 ? <Abs y={1320} style={{ textAlign: "center", ...pop(lt, P + 1.0, 0.6, 0.4) }}><Gold3D text="See you there!" t={lt} size={140} font={SCRIPT} depth={8} glow={0.8} /></Abs> : null}
      {lt > P + 1.5 ? <Abs y={1500} style={{ textAlign: "center", ...rise(lt, P + 1.5, 0.6, 20) }}><div style={{ fontFamily: SERIF, fontWeight: 800, fontSize: 40, letterSpacing: 10, color: CREAM, textShadow: "0 3px 12px rgba(0,0,0,0.6)" }}>— PREM &amp; BURNIE —</div></Abs> : null}
      {Array.from({ length: 30 }, (_, i) => {
        const k = k01(lt, P + 0.15 + (i % 6) * 0.03, 1.4);
        if (k <= 0 || k >= 1) return null;
        const a = (i / 30) * Math.PI * 2, r = 120 + 560 * eOut(k);
        return <div key={i} style={{ position: "absolute", left: 540 + Math.cos(a) * r, top: 870 + Math.sin(a) * r * 1.1 + k * k * 160, width: 14, height: 14, borderRadius: i % 2 ? 7 : 2, background: [GOLD, "#fff", "#ff4d5e", "#6affb0"][i % 4], opacity: 1 - k, boxShadow: `0 0 10px ${GOLD}` }} />;
      })}
      <Twinkles t={lt} from={P + 1.1} pts={[[110, 1360, 28, 0], [975, 1390, 24, 1.5], [130, 330, 20, 3], [955, 300, 22, 4.4]]} />
      <Snow t={lt} n={70} seed={61} />
      <Sparkles t={lt} n={30} seed={63} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- the film
const SFX: { at: number; f: string; vol: number }[] = [
  { at: 0.05, f: "whoosh-soft", vol: 0.22 }, { at: 0.8, f: "sparkle", vol: 0.16 },
  { at: S[1] + 0.1, f: "whoosh-soft", vol: 0.3 }, { at: S[1] + S2.CRACK, f: "crack", vol: 0.6 }, { at: S[1] + S2.CRACK + 0.05, f: "ding", vol: 0.18 },
  { at: S[1] + S2.OPEN, f: "swoosh-reverse", vol: 0.26 }, { at: S[1] + S2.LIGHT, f: "sparkle", vol: 0.3 }, { at: S[2] - 1.9, f: "riser", vol: 0.2 },
  { at: S[2] - 0.05, f: "boom-hit", vol: 0.38 }, { at: S[2] + 0.05, f: "sparkle", vol: 0.32 },
  { at: S[2] + 1.8, f: "whoosh-soft", vol: 0.25 }, { at: S[2] + 3.3, f: "boom-hit", vol: 0.28 }, { at: S[2] + 3.35, f: "ding", vol: 0.2 },
  { at: S[3] - 0.3, f: "whoosh-fast", vol: 0.38 }, { at: S[3] + 0.6, f: "ding", vol: 0.2 }, { at: S[3] + 1.5, f: "sparkle", vol: 0.22 },
  { at: S[4] - 0.25, f: "whoosh-deep", vol: 0.34 }, { at: S[4] + 0.5, f: "ding", vol: 0.2 }, { at: S[4] + 3.65, f: "boom-hit", vol: 0.26 }, { at: S[4] + 3.7, f: "sparkle", vol: 0.38 },
];

export const InviteV5: React.FC = () => {
  const t = useCurrentFrame() / FPS5;
  const layers: React.ReactNode[] = [];
  if (t < S[1] + 0.35) layers.push(<AbsoluteFill key="1" style={{ opacity: 1 - k01(t, S[1] - 0.15, 0.5) }}><Scene1 lt={t} /></AbsoluteFill>);
  if (t >= S[1] - 0.15 && t < S[2] + 0.3) layers.push(<AbsoluteFill key="2" style={{ opacity: k01(t, S[1] - 0.15, 0.5) }}><Scene2 lt={t - S[1]} /></AbsoluteFill>);
  if (t >= S[2] && t < S[3] + 0.5) {
    const k = eio(k01(t, S[3] - 0.25, 0.5));
    layers.push(<AbsoluteFill key="3" style={{ transform: `translateX(${-1150 * k}px)`, filter: k > 0.02 && k < 0.98 ? `blur(${18 * Math.sin(k * Math.PI)}px)` : undefined }}><Scene3 lt={t - S[2]} /></AbsoluteFill>);
  }
  if (t >= S[3] - 0.25 && t < S[4] + 0.4) {
    const k = eio(k01(t, S[3] - 0.25, 0.5)), z = eio(k01(t, S[4] - 0.25, 0.5));
    layers.push(<AbsoluteFill key="4" style={{ transform: `translateX(${1150 * (1 - k)}px) scale(${1 + 1.6 * z * z})`, opacity: 1 - k01(t, S[4] - 0.05, 0.3), filter: (k > 0.02 && k < 0.98) || z > 0.05 ? `blur(${18 * Math.sin(k * Math.PI) + 16 * z}px)` : undefined }}><Scene4 lt={t - S[3]} /></AbsoluteFill>);
  }
  if (t >= S[4] - 0.15) {
    const k = eOut(k01(t, S[4] - 0.15, 0.55));
    layers.push(<AbsoluteFill key="5" style={{ opacity: k, transform: `scale(${0.75 + 0.25 * k})` }}><Scene5 lt={t - S[4]} /></AbsoluteFill>);
  }
  const burst = Math.sin(clamp((t - (S[2] - 0.45)) / 1.0) * Math.PI);
  const leak = Math.sin(clamp((t - (S[3] - 0.3)) / 0.7) * Math.PI);
  return (
    <AbsoluteFill style={{ background: "#120604", overflow: "hidden" }}>
      <Fonts />
      {layers}
      {burst > 0 ? <AbsoluteFill style={{ background: `radial-gradient(circle at 55% 62%, #fffef5 0%, #ffe9a0 ${20 + 50 * burst}%, rgba(255,200,90,${0.6 * burst}) ${50 + 40 * burst}%, transparent 100%)`, opacity: burst }} /> : null}
      {leak > 0 ? <AbsoluteFill style={{ background: "linear-gradient(100deg, transparent 20%, rgba(255,170,80,0.7) 45%, rgba(255,240,200,0.9) 52%, rgba(255,120,80,0.6) 60%, transparent 80%)", opacity: leak, mixBlendMode: "screen" }} /> : null}
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 80% 70% at 50% 50%, transparent 55%, rgba(0,0,0,0.45) 100%)", pointerEvents: "none" }} />
      <AbsoluteFill style={{ background: "#000", opacity: k01(t, END5 - 0.6, 0.6) }} />
      <Audio src={staticFile("v5/music.wav")} volume={0.95} />
      {SFX.map((c, i) => <Sequence key={i} from={Math.max(0, Math.round(c.at * FPS5))}><Audio src={staticFile(`sfx/${c.f}.wav`)} volume={c.vol} /></Sequence>)}
    </AbsoluteFill>
  );
};
