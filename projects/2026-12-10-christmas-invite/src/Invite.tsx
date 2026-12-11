import React from "react";
import { AbsoluteFill, Audio, Img, Sequence, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";

// Christmas Bash invite (Prem & Burnie, 25 Dec 2026, Hotel Dayal International). Everything is drawn in code, plus Santa,
// the tree and the hall cut out of the client's own poster. Cuts sit on the beat of the track (129 bpm).
export const FPS = 30;
const BEAT = 0.4645;
export const S = [0, 5.87, 11.91, 19.81, 28.17];
export const END = 34.6;

// ------------------------------------------------------------------ maths
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const k01 = (t: number, a: number, d: number) => clamp((t - a) / d);
export const eOut = (x: number) => 1 - Math.pow(1 - clamp(x), 3);
export const eio = (x: number) => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
export const back = (x: number, s = 1.7) => { x = clamp(x) - 1; return 1 + (s + 1) * x ** 3 + s * x ** 2; };
export const pop = (lt: number, at: number, d = 0.45, from = 0.4): React.CSSProperties => { const k = k01(lt, at, d); return { opacity: clamp(k * 3), transform: `scale(${from + (1 - from) * back(k)})` }; };
export const rise = (lt: number, at: number, d = 0.6, dy = 50): React.CSSProperties => { const k = eOut(k01(lt, at, d)); return { opacity: k, transform: `translateY(${(1 - k) * dy}px)` }; };
export const rnd = (i: number) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

// ------------------------------------------------------------------ look
export const GOLD = "#f3cf74", GOLD2 = "#c9952f", CREAM = "#fbf1dc", RED = "#a3101c", DEEP = "#5e060c";
export const SCRIPT = "XGreatVibes", SERIF = "XCinzel", ITALIC = "XPlayfair";
export const goldText: React.CSSProperties = { background: `linear-gradient(175deg, #fff6d0 0%, ${GOLD} 35%, ${GOLD2} 62%, #fff0b8 80%, #b07d1c 100%)`, WebkitBackgroundClip: "text", color: "transparent" };
const css = `
@font-face { font-family: 'XGreatVibes'; src: url('${staticFile("fonts/GreatVibes-Regular.ttf")}'); }
@font-face { font-family: 'XCinzel'; font-weight: 400 900; src: url('${staticFile("fonts/Cinzel-VF.ttf")}'); }
@font-face { font-family: 'XPlayfair'; font-style: italic; font-weight: 400 900; src: url('${staticFile("fonts/PlayfairDisplay-Italic-VF.ttf")}'); }
`;
let fontsReady: Promise<unknown> | null = null;
export const Fonts: React.FC = () => {
  const [h] = React.useState(() => delayRender("fonts"));
  React.useEffect(() => {
    if (!fontsReady) fontsReady = Promise.all([document.fonts.load("80px XGreatVibes"), document.fonts.load("700 80px XCinzel"), document.fonts.load("italic 500 80px XPlayfair")]);
    fontsReady.then(() => continueRender(h));
  }, [h]);
  return <style>{css}</style>;
};

export const Abs: React.FC<{ x?: number; y: number; w?: number; style?: React.CSSProperties; children?: React.ReactNode }> = ({ x = 0, y, w = 1080, style, children }) => (
  <div style={{ position: "absolute", left: x, top: y, width: w, ...style }}>{children}</div>
);

// ------------------------------------------------------------------ particles
export const Snow: React.FC<{ t: number; n?: number; up?: number; seed?: number; big?: boolean }> = ({ t, n = 90, up = 0, seed = 0, big = false }) => (
  <AbsoluteFill style={{ pointerEvents: "none" }}>
    {Array.from({ length: n }, (_, i) => {
      const r = rnd(i + seed), r2 = rnd(i * 3.1 + seed), r3 = rnd(i * 7.7 + seed);
      const size = big ? 10 + r3 * 14 : 3 + r3 * 7;
      const sp = (big ? 140 : 70) + r2 * 90;
      const fall = ((t * sp + r * 2100) % 2100) - 90;
      const y = up > 0 ? 1920 - (((t * sp * (1 + up) + r * 2100) % 2100) - 90) : fall;
      const x = (r2 * 1180 - 50) + Math.sin(t * (0.6 + r3) + i) * (30 + up * 120);
      return <div key={i} style={{ position: "absolute", left: x, top: y, width: size, height: size, borderRadius: size, background: up > 0 && i % 3 === 0 ? GOLD : "#fff", opacity: big ? 0.55 : 0.55 + 0.4 * r3,
        filter: big ? "blur(4px)" : size > 7 ? "blur(1px)" : undefined, boxShadow: up > 0 ? `0 0 ${size * 2}px ${GOLD}` : undefined }} />;
    })}
  </AbsoluteFill>
);
export const Sparkles: React.FC<{ t: number; n?: number; seed?: number; area?: [number, number, number, number] }> = ({ t, n = 40, seed = 5, area = [0, 0, 1080, 1920] }) => (
  <AbsoluteFill style={{ pointerEvents: "none" }}>
    {Array.from({ length: n }, (_, i) => {
      const x = area[0] + rnd(i + seed) * area[2], y = area[1] + rnd(i * 2.3 + seed) * area[3] - ((t * 18 * (0.5 + rnd(i * 5 + seed))) % 120);
      const tw = Math.pow(Math.max(0, Math.sin(t * (2 + rnd(i) * 3) + i * 1.7)), 6), s = 4 + rnd(i * 9) * 10;
      return (
        <div key={i} style={{ position: "absolute", left: x, top: y, width: s * 4, height: s * 4, marginLeft: -s * 2, marginTop: -s * 2, opacity: tw }}>
          <div style={{ position: "absolute", left: "50%", top: 0, bottom: 0, width: 2, marginLeft: -1, background: `linear-gradient(180deg, transparent, #fff8d8, transparent)` }} />
          <div style={{ position: "absolute", top: "50%", left: 0, right: 0, height: 2, marginTop: -1, background: `linear-gradient(90deg, transparent, #fff8d8, transparent)` }} />
          <div style={{ position: "absolute", left: "50%", top: "50%", width: s, height: s, margin: -s / 2, borderRadius: s, background: "#fff", boxShadow: `0 0 ${s * 2}px ${GOLD}` }} />
        </div>
      );
    })}
  </AbsoluteFill>
);
export const Bokeh: React.FC<{ t: number; n?: number; seed?: number; colors?: string[]; y0?: number; h?: number; blur?: number }> = ({ t, n = 18, seed = 1, colors = [GOLD, "#ff9a5a", "#ffd9a0"], y0 = 0, h = 1920, blur = 14 }) => (
  <AbsoluteFill style={{ pointerEvents: "none" }}>
    {Array.from({ length: n }, (_, i) => {
      const s = 40 + rnd(i + seed) * 120, x = rnd(i * 4.1 + seed) * 1080 + Math.sin(t * 0.3 + i) * 20, y = y0 + rnd(i * 6.3 + seed) * h + Math.cos(t * 0.25 + i) * 14;
      return <div key={i} style={{ position: "absolute", left: x - s / 2, top: y - s / 2, width: s, height: s, borderRadius: s, background: `radial-gradient(circle, ${colors[i % colors.length]}cc 0%, ${colors[i % colors.length]}55 55%, transparent 72%)`,
        filter: `blur(${blur * (0.5 + rnd(i * 2))}px)`, opacity: 0.45 + 0.35 * Math.sin(t * 1.2 + i) ** 2 }} />;
    })}
  </AbsoluteFill>
);

// ------------------------------------------------------------------ room with frosted window, wooden table, candles
export const Candle: React.FC<{ t: number; x: number; y: number; h: number; blur?: number; seed?: number }> = ({ t, x, y, h, blur = 0, seed = 0 }) => {
  const fl = 0.9 + 0.1 * Math.sin(t * 13 + seed) * Math.sin(t * 7.3 + seed * 2), sway = Math.sin(t * 5 + seed) * 3;
  return (
    <div style={{ position: "absolute", left: x, top: y, filter: blur ? `blur(${blur}px)` : undefined }}>
      <div style={{ position: "absolute", left: -380, top: -460, width: 840, height: 840, borderRadius: "50%", background: "radial-gradient(circle, rgba(255,170,70,0.45) 0%, rgba(255,140,40,0.16) 35%, transparent 65%)", opacity: fl, mixBlendMode: "screen" }} />
      <div style={{ position: "absolute", left: 0, top: 0, width: 80, height: h, borderRadius: "10px 10px 6px 6px", background: "linear-gradient(90deg, #d9c9a8, #fff6e2 40%, #e8d8b8 70%, #b9a582)", boxShadow: "inset 0 -20px 30px rgba(0,0,0,0.3)" }} />
      <div style={{ position: "absolute", left: 38, top: -16, width: 4, height: 18, background: "#2a1a10" }} />
      <div style={{ position: "absolute", left: 22, top: -78, width: 36, height: 70, borderRadius: "50% 50% 50% 50% / 65% 65% 35% 35%", transform: `scaleY(${fl}) rotate(${sway}deg)`, transformOrigin: "50% 100%",
        background: "radial-gradient(ellipse at 50% 75%, #fff 0%, #fff3b0 25%, #ffb23c 55%, rgba(255,90,20,0.0) 80%)", filter: "blur(1px)", boxShadow: "0 0 40px 10px rgba(255,170,60,0.6)" }} />
    </div>
  );
};
export const Room: React.FC<{ t: number }> = ({ t }) => (
  <AbsoluteFill style={{ background: "radial-gradient(ellipse 90% 60% at 50% 35%, #3b1a10 0%, #1d0c07 60%, #120604 100%)" }}>
    {/* frosted window with snow outside */}
    <div style={{ position: "absolute", left: 150, top: 140, width: 780, height: 760, borderRadius: 14, overflow: "hidden", border: "26px solid #2c170c", boxShadow: "0 0 80px rgba(0,0,0,0.6)", filter: "blur(2.5px)" }}>
      <AbsoluteFill style={{ background: "linear-gradient(180deg, #0d1f4d 0%, #23468a 55%, #4f74b8 100%)" }} />
      <Bokeh t={t} n={14} seed={9} colors={["#ffcf6a", "#ff5a5a", "#6aff9a", "#ffd9a0"]} y0={420} h={300} blur={8} />
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 160, background: "linear-gradient(180deg, transparent, #dfe9ff 60%)", opacity: 0.8 }} />
      <Snow t={t} n={60} seed={3} />
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 70% 70% at 50% 50%, transparent 50%, rgba(235,243,255,0.75) 100%)" }} />
      <div style={{ position: "absolute", left: "50%", top: 0, bottom: 0, width: 20, marginLeft: -10, background: "#2c170c" }} />
      <div style={{ position: "absolute", top: "48%", left: 0, right: 0, height: 20, background: "#2c170c" }} />
    </div>
    {/* table */}
    <div style={{ position: "absolute", left: -300, right: -300, top: 1020, height: 1400, transformOrigin: "50% 0", transform: "perspective(900px) rotateX(48deg)",
      background: "repeating-linear-gradient(90deg, rgba(0,0,0,0.16) 0 3px, transparent 3px 26px, rgba(255,200,150,0.04) 26px 29px, transparent 29px 61px), linear-gradient(180deg, #4b2713 0%, #6a3a1c 40%, #3a1d0c 100%)" }} />
    <div style={{ position: "absolute", left: 0, right: 0, top: 960, height: 120, background: "linear-gradient(180deg, transparent, rgba(0,0,0,0.5))" }} />
    <Candle t={t} x={60} y={830} h={260} blur={3} seed={1} />
    <Candle t={t} x={930} y={900} h={190} blur={6} seed={4} />
  </AbsoluteFill>
);

// ------------------------------------------------------------------ the envelope
export const Seal: React.FC<{ size: number; clip?: string }> = ({ size, clip }) => (
  <div style={{ position: "absolute", inset: 0, clipPath: clip }}>
    <div style={{ position: "absolute", inset: -6, borderRadius: "48% 52% 50% 50% / 52% 48% 52% 48%", background: "radial-gradient(circle at 38% 32%, #fff0b0 0%, #e8bd5c 30%, #a8761c 70%, #6b470c 100%)", boxShadow: "0 8px 18px rgba(0,0,0,0.55)" }} />
    <div style={{ position: "absolute", inset: size * 0.11, borderRadius: "50%", border: "4px solid rgba(107,71,12,0.55)", boxShadow: "inset 0 2px 4px rgba(255,240,180,0.6), 0 1px 2px rgba(255,240,180,0.5)" }} />
    <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: SCRIPT, fontSize: size * 0.42, color: "#6b470c", textShadow: "0 2px 0 rgba(255,236,170,0.7), 0 -1px 0 rgba(60,35,0,0.5)" }}>P&amp;B</div>
  </div>
);
export const Envelope: React.FC<{ w: number; t: number; crack: number; open: number; light: number; card: number }> = ({ w, t, crack, open, light, card }) => {
  const h = w * 0.66, ss = w * 0.22, tipY = h * 0.6;
  const flapBehind = open > 0.5;
  const flap = (
    <div style={{ position: "absolute", left: 0, top: 0, width: w, height: h, transformOrigin: "50% 0", transform: `perspective(1400px) rotateX(${open * 178}deg)`, zIndex: flapBehind ? 1 : 5 }}>
      <div style={{ position: "absolute", inset: 0, clipPath: `polygon(0 0, 100% 0, 50% ${(tipY / h) * 100 + 1.5}%)`, background: GOLD2 }} />
      <div style={{ position: "absolute", inset: 0, clipPath: `polygon(1.5% 0, 98.5% 0, 50% ${(tipY / h) * 100}%)`, background: open > 0.5 ? "linear-gradient(180deg, #4a0509, #7a0b13)" : "linear-gradient(180deg, #9a1420, #6d0910)" }} />
    </div>
  );
  return (
    <div style={{ position: "relative", width: w, height: h }}>
      <div style={{ position: "absolute", left: "8%", right: "8%", bottom: -h * 0.12, height: h * 0.2, borderRadius: "50%", background: "rgba(0,0,0,0.55)", filter: "blur(24px)" }} />
      {/* back of the envelope */}
      <div style={{ position: "absolute", inset: 0, borderRadius: 14, background: "linear-gradient(160deg, #7c0c15, #4f050b)", zIndex: 0 }} />
      {flapBehind ? flap : null}
      {/* light from inside */}
      <div style={{ position: "absolute", left: -w * 0.3, right: -w * 0.3, top: -h * 0.9, height: h * 1.4, zIndex: 2, opacity: light, mixBlendMode: "screen",
        background: `radial-gradient(ellipse 45% 55% at 50% 70%, #fff7d6 0%, ${GOLD}cc 25%, ${GOLD2}44 50%, transparent 70%)` }} />
      {/* card sliding out */}
      <div style={{ position: "absolute", left: w * 0.06, right: w * 0.06, top: h * 0.06 - card * h * 0.62, height: h * 0.86, zIndex: 3, borderRadius: 10, background: `linear-gradient(170deg, #fffaf0, ${CREAM})`, border: `4px solid ${GOLD2}`,
        boxShadow: `0 0 ${60 * light}px ${GOLD}`, display: "flex", flexDirection: "column", alignItems: "center", paddingTop: h * 0.07, boxSizing: "border-box" }}>
        <div style={{ fontFamily: SERIF, fontWeight: 700, fontSize: w * 0.045, letterSpacing: 6, color: RED }}>YOU'RE INVITED</div>
        <div style={{ fontFamily: SCRIPT, fontSize: w * 0.12, lineHeight: 1.1, ...goldText, filter: "drop-shadow(0 2px 0 rgba(120,80,10,0.35))" }}>Christmas Bash</div>
      </div>
      {/* front pocket */}
      <div style={{ position: "absolute", inset: 0, zIndex: 4, borderRadius: 14, overflow: "hidden" }}>
        <div style={{ position: "absolute", inset: 0, clipPath: "polygon(0 0, 50% 55%, 0 100%)", background: "linear-gradient(90deg, #8a0f19, #a3141f)" }} />
        <div style={{ position: "absolute", inset: 0, clipPath: "polygon(100% 0, 50% 55%, 100% 100%)", background: "linear-gradient(270deg, #8a0f19, #a3141f)" }} />
        <div style={{ position: "absolute", inset: 0, clipPath: "polygon(0 100%, 50% 48%, 100% 100%)", background: "linear-gradient(0deg, #9e121d, #b8182a)" }} />
        <div style={{ position: "absolute", inset: 10, borderRadius: 10, border: `3px solid ${GOLD2}`, opacity: 0.9 }} />
        <AbsoluteFill style={{ background: `linear-gradient(115deg, transparent 30%, rgba(255,230,180,0.18) ${40 + Math.sin(t * 0.8) * 8}%, transparent 55%)` }} />
      </div>
      {!flapBehind ? flap : null}
      {/* wax seal: cracks, the two halves fall away */}
      {crack < 1 ? (
        <div style={{ position: "absolute", left: w / 2 - ss / 2, top: tipY - ss * 0.62, width: ss, height: ss, zIndex: 6 }}>
          {crack <= 0.25 ? <Seal size={ss} /> : null}
          {crack > 0 && crack <= 0.25 ? <svg width={ss} height={ss} style={{ position: "absolute", left: 0, top: 0 }}><polyline points={`${ss * 0.5},0 ${ss * 0.44},${ss * 0.3} ${ss * 0.56},${ss * 0.5} ${ss * 0.46},${ss * 0.72} ${ss * 0.52},${ss}`} fill="none" stroke="#3a2404" strokeWidth={4} strokeDasharray={ss * 1.2} strokeDashoffset={ss * 1.2 * (1 - crack / 0.25)} /></svg> : null}
          {crack > 0.25 ? (
            <>
              {[-1, 1].map((sd) => {
                const k = eOut((crack - 0.25) / 0.75);
                return (
                  <div key={sd} style={{ position: "absolute", inset: 0, transform: `translate(${sd * 70 * k}px, ${160 * k * k}px) rotate(${sd * 35 * k}deg)`, opacity: 1 - clamp((k - 0.6) / 0.4) }}>
                    <Seal size={ss} clip={sd < 0 ? "polygon(0 0, 50% 0, 44% 30%, 56% 50%, 46% 72%, 52% 100%, 0 100%)" : "polygon(50% 0, 100% 0, 100% 100%, 52% 100%, 46% 72%, 56% 50%, 44% 30%)"} />
                  </div>
                );
              })}
            </>
          ) : null}
        </div>
      ) : null}
    </div>
  );
};
export const GodRays: React.FC<{ t: number; x: number; y: number; k: number; size?: number }> = ({ t, x, y, k, size = 2400 }) => (
  <div style={{ position: "absolute", left: x - size / 2, top: y - size / 2, width: size, height: size, opacity: k, mixBlendMode: "screen", pointerEvents: "none",
    background: `repeating-conic-gradient(from ${t * 8}deg, rgba(255,226,150,0.32) 0deg 4deg, transparent 4deg 13deg)`,
    maskImage: "radial-gradient(circle, black 0%, rgba(0,0,0,0.6) 18%, transparent 50%)", WebkitMaskImage: "radial-gradient(circle, black 0%, rgba(0,0,0,0.6) 18%, transparent 50%)" }} />
);

// ------------------------------------------------------------------ scene 1: the envelope on the table
const Scene1: React.FC<{ lt: number }> = ({ lt }) => {
  const z = 1 + 0.12 * eio(lt / 6.2);
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ transform: `scale(${z}) rotate(${-1 + lt * 0.15}deg)`, transformOrigin: "50% 62%" }}>
        <Room t={lt} />
        <div style={{ position: "absolute", left: 540 - 380, top: 1000, transform: "perspective(1600px) rotateX(24deg)", transformOrigin: "50% 100%" }}>
          <Envelope w={760} t={lt} crack={0} open={0} light={0} card={0} />
        </div>
        <Bokeh t={lt} n={10} seed={21} y0={1500} h={420} blur={22} />
      </AbsoluteFill>
      <Abs y={260} style={{ textAlign: "center", ...rise(lt, 1.4, 1.2, 30) }}>
        <div style={{ fontFamily: SERIF, fontWeight: 600, fontSize: 40, letterSpacing: 12, color: CREAM, textShadow: "0 4px 20px #000" }}>A SPECIAL</div>
        <div style={{ fontFamily: SCRIPT, fontSize: 150, lineHeight: 1.05, ...goldText, filter: "drop-shadow(0 6px 18px rgba(0,0,0,0.8))" }}>Invitation</div>
        <div style={{ fontFamily: SERIF, fontWeight: 600, fontSize: 36, letterSpacing: 10, color: CREAM, opacity: 0.85, textShadow: "0 4px 20px #000" }}>JUST FOR YOU</div>
      </Abs>
      <Sparkles t={lt} n={26} seed={2} area={[100, 700, 880, 900]} />
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ scene 2: Santa breaks the seal and opens the envelope
const S2 = { IN: 0.25, CRACK: 1.75, OPEN: 2.35, LIGHT: 2.6, CARD: 3.3 };
const Scene2: React.FC<{ lt: number }> = ({ lt }) => {
  const z = 1.05 + 0.16 * eio(lt / 6.3);
  const crack = k01(lt, S2.CRACK, 0.9), open = eio(k01(lt, S2.OPEN, 1.0)), light = eOut(k01(lt, S2.LIGHT, 1.6)), card = eOut(k01(lt, S2.CARD, 1.6));
  const sIn = back(k01(lt, S2.IN, 0.9), 1.2), lean = Math.sin(k01(lt, S2.CRACK - 0.5, 1.0) * Math.PI) * 4;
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

// ------------------------------------------------------------------ scene 3: snowy wonderland, reindeer dancing, the title
export const Reindeer: React.FC<{ t: number; phase: number; s: number; flip?: boolean; glow: number }> = ({ t, phase, s, flip, glow }) => {
  const ph = t * 7 + phase;
  const leg = (hx: number, hy: number, a1: number, a2: number, key: string) => {
    const L1 = 46, L2 = 44, r1 = (a1 * Math.PI) / 180, r2 = ((a1 + a2) * Math.PI) / 180;
    const kx = hx + Math.sin(r1) * L1, ky = hy + Math.cos(r1) * L1, fx = kx + Math.sin(r2) * L2, fy = ky + Math.cos(r2) * L2;
    return <polyline key={key} points={`${hx},${hy} ${kx},${ky} ${fx},${fy}`} fill="none" stroke="url(#rdGold)" strokeWidth={12} strokeLinecap="round" strokeLinejoin="round" />;
  };
  const sw = Math.sin(ph), bob = -Math.abs(Math.sin(ph)) * 26, pitch = Math.sin(ph) * 6;
  return (
    <svg width={340 * s} height={320 * s} viewBox="-170 -220 340 320" style={{ overflow: "visible", transform: `translateY(${bob * s}px) scaleX(${flip ? -1 : 1})`, filter: `drop-shadow(0 0 ${10 + 14 * glow}px rgba(255,210,110,0.85))` }}>
      <defs>
        <linearGradient id="rdGold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff2c0" /><stop offset="0.5" stopColor="#f0c564" /><stop offset="1" stopColor="#b8862a" /></linearGradient>
      </defs>
      <g transform={`rotate(${pitch})`}>
        {leg(-62, 18, 10 + sw * 38, 18 - sw * 30, "bl")}
        {leg(58, 14, -14 - sw * 40, 28 + sw * 22, "fl")}
        <ellipse cx={0} cy={0} rx={88} ry={40} fill="url(#rdGold)" />
        <path d="M -86 -10 q -24 -14 -20 -30 q 10 10 26 18 z" fill="url(#rdGold)" />
        <path d="M 50 -22 L 92 -92 L 118 -84 L 84 -6 Z" fill="url(#rdGold)" />
        <ellipse cx={116} cy={-98} rx={34} ry={19} transform="rotate(18 116 -98)" fill="url(#rdGold)" />
        <circle cx={146} cy={-88} r={8} fill={glow > 0.5 ? "#ff3b3b" : "#e06060"} style={{ filter: "drop-shadow(0 0 8px #ff3030)" }} />
        <path d="M 100 -112 l -16 -14 l 20 4 z" fill="url(#rdGold)" />
        <g stroke="#fff6cf" strokeWidth={6} strokeLinecap="round" fill="none" style={{ filter: `drop-shadow(0 0 ${6 + 10 * glow}px #fff1a8)` }}>
          <path d="M 108 -114 C 100 -150 88 -172 70 -196" /><path d="M 98 -150 L 72 -158" /><path d="M 86 -176 L 104 -198" /><path d="M 78 -186 L 56 -192" />
          <path d="M 122 -114 C 126 -150 132 -170 150 -192" /><path d="M 128 -148 L 152 -152" /><path d="M 134 -170 L 122 -196" />
        </g>
        {leg(-50, 22, -12 - sw * 34, 20 + sw * 26, "br")}
        {leg(70, 16, 18 + sw * 40, 10 - sw * 24, "fr")}
      </g>
    </svg>
  );
};
export const PineTree: React.FC<{ x: number; y: number; s: number; t: number; seed: number }> = ({ x, y, s, t, seed }) => (
  <div style={{ position: "absolute", left: x, top: y, width: 160 * s, height: 260 * s }}>
    {[0, 1, 2].map((i) => <div key={i} style={{ position: "absolute", left: (30 - i * 18) * s, top: (i * 62) * s, width: (100 + i * 36) * s, height: 110 * s, clipPath: "polygon(50% 0, 100% 100%, 0 100%)", background: "linear-gradient(180deg, #1f6b45, #0d3a26)" }} />)}
    <div style={{ position: "absolute", left: 70 * s, top: 225 * s, width: 20 * s, height: 30 * s, background: "#3a210f" }} />
    {Array.from({ length: 10 }, (_, i) => {
      const yy = 30 + rnd(i + seed) * 190, half = (yy / 230) * 68;
      const xx = 80 + (rnd(i * 3 + seed) * 2 - 1) * half;
      const on = 0.4 + 0.6 * Math.max(0, Math.sin(t * 3 + i * 2 + seed));
      const c = ["#ffd35a", "#ff4d4d", "#6affb0", "#7ac8ff"][i % 4];
      return <div key={i} style={{ position: "absolute", left: xx * s, top: yy * s, width: 9 * s, height: 9 * s, borderRadius: 9, background: c, opacity: on, boxShadow: `0 0 ${14 * s}px ${c}` }} />;
    })}
    <div style={{ position: "absolute", left: 66 * s, top: -18 * s, fontSize: 30 * s, color: GOLD, textShadow: `0 0 16px ${GOLD}` }}>★</div>
  </div>
);
export const Garland: React.FC<{ t: number }> = ({ t }) => (
  <svg width={1080} height={220} style={{ position: "absolute", left: 0, top: 0 }}>
    <path d="M -20 30 Q 270 170 540 60 Q 810 170 1100 30" stroke="#1d4d33" strokeWidth={14} fill="none" />
    {Array.from({ length: 24 }, (_, i) => {
      const u = i / 23, seg = u < 0.5 ? u * 2 : (u - 0.5) * 2, x0 = u < 0.5 ? -20 : 540, x2 = u < 0.5 ? 540 : 1100, y0 = u < 0.5 ? 30 : 60, y2 = u < 0.5 ? 60 : 30, cx = u < 0.5 ? 270 : 810;
      const x = (1 - seg) ** 2 * x0 + 2 * (1 - seg) * seg * cx + seg * seg * x2, y = (1 - seg) ** 2 * y0 + 2 * (1 - seg) * seg * 170 + seg * seg * y2;
      const c = ["#ffd35a", "#ff4d4d", "#6affb0", "#7ac8ff", "#ff9ae0"][i % 5], on = 0.35 + 0.65 * Math.max(0, Math.sin(t * 4 - i * 0.7));
      return <circle key={i} cx={x} cy={y + 14} r={10} fill={c} opacity={on} style={{ filter: `drop-shadow(0 0 10px ${c})` }} />;
    })}
  </svg>
);
const Scene3: React.FC<{ lt: number }> = ({ lt }) => {
  const drift = lt * 6;
  const reveal = eio(k01(lt, 2.8, 1.4));
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ background: "linear-gradient(180deg, #071338 0%, #13307a 35%, #3d3aa0 62%, #b04a9a 84%, #f08aa0 100%)" }} />
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 60% 25% at ${40 + Math.sin(lt * 0.3) * 8}% 30%, rgba(80,255,190,0.28), transparent 70%)`, mixBlendMode: "screen" }} />
      {Array.from({ length: 60 }, (_, i) => <div key={i} style={{ position: "absolute", left: rnd(i + 40) * 1080, top: rnd(i * 2 + 40) * 1100, width: 3, height: 3, borderRadius: 3, background: "#fff", opacity: 0.3 + 0.7 * Math.abs(Math.sin(lt * 2 + i)) }} />)}
      <div style={{ position: "absolute", left: 760, top: 330, width: 160, height: 160, borderRadius: 80, background: "radial-gradient(circle at 40% 40%, #fffbe8, #f6e7b8 60%, #d8c590)", boxShadow: "0 0 120px 40px rgba(255,240,200,0.35)" }} />
      {/* hills */}
      <svg width={1080} height={900} viewBox="0 0 1080 900" style={{ position: "absolute", left: 0, top: 1020 }}>
        <defs>
          <linearGradient id="h1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#dfe8ff" /><stop offset="1" stopColor="#8fa3e6" /></linearGradient>
          <linearGradient id="h2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor="#b8c6f4" /></linearGradient>
        </defs>
        <path d={`M 0 ${170 + drift * 0.2} Q 300 40 600 150 T 1080 120 L 1080 900 L 0 900 Z`} fill="url(#h1)" opacity={0.8} />
        <path d="M 0 330 Q 260 220 560 300 T 1080 260 L 1080 900 L 0 900 Z" fill="url(#h2)" />
      </svg>
      {[[40, 1010, 1.0], [210, 1080, 0.7], [820, 990, 1.1], [960, 1090, 0.75], [600, 1120, 0.55]].map(([x, y, s], i) => <PineTree key={i} x={x - drift * 0.4} y={y} s={s} t={lt} seed={i * 13} />)}
      <Garland t={lt} />
      {/* reindeer dancing */}
      {[{ x: 20, y: 1250, s: 1.25, ph: 0 }, { x: 360, y: 1360, s: 1.4, ph: 1.6 }, { x: 690, y: 1250, s: 1.25, ph: 3.1, flip: true }].map((r, i) => {
        const inK = eOut(k01(lt, 0.3 + i * 0.25, 0.9));
        return (
          <div key={i} style={{ position: "absolute", left: r.x + Math.sin(lt * 1.1 + i) * 40 + (r.flip ? 1 : -1) * 500 * (1 - inK), top: r.y, opacity: inK }}>
            <Reindeer t={lt} phase={r.ph} s={r.s} flip={r.flip} glow={0.5 + 0.5 * Math.sin(lt * 3 + i)} />
          </div>
        );
      })}
      {/* title */}
      <Abs y={190} style={{ textAlign: "center", ...rise(lt, 0.5, 0.7, 40) }}>
        <div style={{ fontFamily: SERIF, fontWeight: 700, fontSize: 84, letterSpacing: 2, ...goldText, filter: "drop-shadow(0 4px 12px rgba(0,0,0,0.7))" }}>Prem &amp; Burnie</div>
      </Abs>
      <Abs y={310} style={{ textAlign: "center", ...rise(lt, 1.2, 0.7, 30) }}>
        <div style={{ fontFamily: ITALIC, fontStyle: "italic", fontWeight: 500, fontSize: 52, color: "#fff", textShadow: "0 3px 14px rgba(0,0,0,0.7)" }}>Invite You to Their</div>
      </Abs>
      <Abs y={410} style={{ display: "flex", justifyContent: "center", ...pop(lt, 2.0, 0.5, 0.3) }}>
        <div style={{ padding: "6px 60px", background: `linear-gradient(180deg, #fff1b8, ${GOLD} 40%, ${GOLD2})`, clipPath: "polygon(0 0, 100% 0, 94% 50%, 100% 100%, 0 100%, 6% 50%)", fontFamily: SERIF, fontWeight: 800, fontSize: 70, color: DEEP }}>2026</div>
      </Abs>
      <Abs y={500} style={{ textAlign: "center", clipPath: `inset(0 ${100 - reveal * 100}% 0 0)` }}>
        <div style={{ fontFamily: SCRIPT, fontSize: 250, lineHeight: 1.1, ...goldText, filter: `drop-shadow(0 0 ${20 + 10 * Math.sin(lt * 3)}px rgba(255,210,110,0.7)) drop-shadow(0 6px 10px rgba(0,0,0,0.6))` }}>Christmas</div>
      </Abs>
      {reveal > 0 && reveal < 1 ? <div style={{ position: "absolute", left: 90 + reveal * 900, top: 600, width: 80, height: 80, marginLeft: -40, borderRadius: 40, background: `radial-gradient(circle, #fff, ${GOLD}88 40%, transparent 70%)` }} /> : null}
      <Abs y={810} style={{ display: "flex", justifyContent: "center", ...pop(lt, 4.1, 0.5, 0.2) }}>
        <div style={{ padding: "10px 90px", borderRadius: 16, background: `linear-gradient(180deg, #c8172a, ${RED} 50%, #6e0810)`, border: `5px solid ${GOLD}`, boxShadow: `0 0 40px rgba(255,80,80,0.5), 0 14px 30px rgba(0,0,0,0.5)`,
          fontFamily: SERIF, fontWeight: 900, fontSize: 112, letterSpacing: 10, color: CREAM, textShadow: "0 4px 0 rgba(0,0,0,0.3)" }}>BASH</div>
      </Abs>
      <AbsoluteFill style={{ background: `linear-gradient(105deg, transparent 40%, rgba(255,250,220,0.35) 50%, transparent 60%)`, transform: `translateX(${-1400 + ((lt - 4.6) * 900) % 3200}px)`, mixBlendMode: "overlay", opacity: lt > 4.6 ? 1 : 0 }} />
      <Snow t={lt} n={80} seed={17} />
      <Snow t={lt} n={10} seed={23} big />
      <Sparkles t={lt} n={30} seed={13} area={[60, 150, 960, 850]} />
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ scene 4: the banquet hall, Santa waves, save the date
export const Lantern: React.FC<{ t: number; x: number; y: number; s: number }> = ({ t, x, y, s }) => {
  const fl = 0.85 + 0.15 * Math.sin(t * 11) * Math.sin(t * 5.3);
  return (
    <div style={{ position: "absolute", left: x, top: y, width: 150 * s, height: 300 * s }}>
      <div style={{ position: "absolute", left: -200 * s, top: -120 * s, width: 550 * s, height: 550 * s, borderRadius: "50%", background: "radial-gradient(circle, rgba(255,190,90,0.5), transparent 65%)", opacity: fl, mixBlendMode: "screen" }} />
      <div style={{ position: "absolute", left: 55 * s, top: 0, width: 40 * s, height: 40 * s, borderRadius: "50%", border: `${6 * s}px solid ${GOLD2}` }} />
      <div style={{ position: "absolute", left: 20 * s, top: 34 * s, width: 110 * s, height: 30 * s, clipPath: "polygon(20% 0, 80% 0, 100% 100%, 0 100%)", background: `linear-gradient(180deg, ${GOLD}, ${GOLD2})` }} />
      <div style={{ position: "absolute", left: 14 * s, top: 64 * s, width: 122 * s, height: 180 * s, border: `${7 * s}px solid ${GOLD2}`, borderRadius: 8 * s, background: "rgba(255,220,150,0.18)", boxSizing: "border-box" }} />
      <div style={{ position: "absolute", left: 72 * s, top: 64 * s, width: 6 * s, height: 180 * s, background: GOLD2 }} />
      <div style={{ position: "absolute", left: 50 * s, top: 150 * s, width: 50 * s, height: 80 * s, background: "linear-gradient(90deg, #e8dcc0, #fffaf0, #d8c8a6)", borderRadius: 4 * s }} />
      <div style={{ position: "absolute", left: 62 * s, top: 112 * s, width: 26 * s, height: 44 * s, borderRadius: "50% 50% 50% 50% / 65% 65% 35% 35%", transform: `scaleY(${fl})`, transformOrigin: "50% 100%", background: "radial-gradient(ellipse at 50% 75%, #fff, #ffd36a 45%, rgba(255,120,20,0) 80%)", boxShadow: "0 0 30px 10px rgba(255,180,70,0.6)" }} />
      <div style={{ position: "absolute", left: 6 * s, top: 240 * s, width: 138 * s, height: 30 * s, background: `linear-gradient(180deg, ${GOLD}, ${GOLD2})`, borderRadius: 6 * s }} />
    </div>
  );
};
export const Bow: React.FC<{ s?: number }> = ({ s = 1 }) => (
  <div style={{ position: "relative", width: 240 * s, height: 110 * s }}>
    {[-1, 1].map((sd) => <div key={sd} style={{ position: "absolute", left: (120 + sd * 58 - 60) * s, top: 10 * s, width: 120 * s, height: 70 * s, borderRadius: "50%", background: `radial-gradient(ellipse at ${sd < 0 ? 70 : 30}% 50%, #e2283c, ${RED} 55%, #5a050b)`, transform: `rotate(${sd * 14}deg)`, boxShadow: "0 6px 12px rgba(0,0,0,0.35)" }} />)}
    {[-1, 1].map((sd) => <div key={`t${sd}`} style={{ position: "absolute", left: (120 + sd * 30 - 14) * s, top: 50 * s, width: 28 * s, height: 70 * s, background: `linear-gradient(180deg, ${RED}, #5a050b)`, transform: `rotate(${sd * 22}deg)`, transformOrigin: "50% 0" }} />)}
    <div style={{ position: "absolute", left: 96 * s, top: 24 * s, width: 48 * s, height: 46 * s, borderRadius: 14 * s, background: `radial-gradient(circle at 40% 35%, #f0384c, ${RED})`, border: `${3 * s}px solid ${GOLD}` }} />
  </div>
);
const Scene4: React.FC<{ lt: number }> = ({ lt }) => {
  const glide = 1 + 0.16 * eio(lt / 8.4);
  const wave = Math.sin(lt * 6) * 5 * k01(lt, 2.4, 0.6) * (1 - k01(lt, 6.6, 0.8));
  return (
    <AbsoluteFill style={{ background: "#2a0d08" }}>
      <AbsoluteFill style={{ transform: `scale(${glide})`, transformOrigin: "50% 30%" }}>
        <Img src={staticFile("hall.jpg")} style={{ position: "absolute", left: -500, top: -100, width: 2080, height: 2120, objectFit: "cover", filter: "blur(14px) saturate(1.3) brightness(0.75)" }} />
      </AbsoluteFill>
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(40,10,5,0.2) 0%, rgba(60,10,8,0.35) 50%, rgba(25,4,3,0.85) 100%)" }} />
      <Bokeh t={lt} n={20} seed={31} y0={0} h={1300} blur={10} />
      <Abs y={150} style={{ textAlign: "center", ...rise(lt, 0.3, 0.7, 30) }}>
        <div style={{ fontFamily: SCRIPT, fontSize: 140, lineHeight: 1, ...goldText, filter: "drop-shadow(0 6px 14px rgba(0,0,0,0.7))" }}>Save the Date</div>
      </Abs>
      {/* sharp window onto the hall */}
      <div style={{ position: "absolute", left: 40, top: 360, width: 1000, height: 357, borderRadius: 26, overflow: "hidden", border: `5px solid ${GOLD}`, boxShadow: `0 0 50px rgba(255,200,100,0.35), 0 20px 50px rgba(0,0,0,0.6)`, ...rise(lt, 0.1, 0.8, 40) }}>
        <Img src={staticFile("hall.jpg")} style={{ width: "100%", height: "100%", objectFit: "cover", transform: `scale(${1.02 + 0.14 * eio(lt / 8.4)}) translateX(${-lt * 4}px)` }} />
        <AbsoluteFill style={{ background: `linear-gradient(110deg, transparent 35%, rgba(255,240,200,0.25) 48%, transparent 60%)`, transform: `translateX(${-1200 + ((lt * 500) % 2600)}px)` }} />
      </div>
      <Img src={staticFile("tree.png")} style={{ position: "absolute", right: -60, top: 1010, width: 400, filter: "drop-shadow(0 0 30px rgba(255,200,100,0.4))" }} />
      {/* date card */}
      <Abs x={90} y={800} w={900} style={{ ...pop(lt, 0.9, 0.6, 0.6) }}>
        <div style={{ position: "relative", borderRadius: 40, padding: "70px 30px 40px", background: `linear-gradient(170deg, #fffaf0, ${CREAM} 60%, #f2e2bf)`, border: `6px solid ${GOLD2}`, boxShadow: `inset 0 0 0 10px #fffaf0, inset 0 0 0 13px ${GOLD}, 0 24px 60px rgba(0,0,0,0.55)`, textAlign: "center" }}>
          <div style={{ position: "absolute", left: 330, top: -62 }}><Bow /></div>
          <div style={{ fontFamily: SERIF, fontWeight: 800, fontSize: 84, color: "#7d0a14", lineHeight: 1.05 }}>25<sup style={{ fontSize: 40 }}>th</sup> December</div>
          <div style={{ fontFamily: SERIF, fontWeight: 800, fontSize: 84, color: "#7d0a14", lineHeight: 1.1 }}>2026</div>
          <div style={{ display: "inline-block", marginTop: 18, padding: "12px 46px", borderRadius: 999, background: `linear-gradient(180deg, #c8172a, ${RED} 55%, #6e0810)`, border: `4px solid ${GOLD}`, fontFamily: SERIF, fontWeight: 800, fontSize: 50, letterSpacing: 3, ...{ color: "#ffe9a8" }, ...pop(lt, 1.9, 0.5, 0.3) }}>7 PM ONWARDS</div>
        </div>
      </Abs>
      <Lantern t={lt} x={600} y={1560} s={1.05} />
      <Img src={staticFile("santa.png")} style={{ position: "absolute", left: -50 - 600 * (1 - back(k01(lt, 1.4, 0.9), 1.2)), top: 1230, width: 560, transform: `rotate(${wave}deg) translateY(${Math.sin(lt * 3) * 6}px)`, transformOrigin: "10% 100%", filter: "drop-shadow(0 20px 40px rgba(0,0,0,0.6))" }} />
      {lt > 2.4 && lt < 7.4 ? <div style={{ position: "absolute", left: 300, top: 1230, fontFamily: SCRIPT, fontSize: 80, ...goldText, ...pop(lt, 2.5, 0.5, 0.3), filter: "drop-shadow(0 4px 10px #000)", opacity: 1 - k01(lt, 6.8, 0.5) }}>Ho Ho Ho!</div> : null}
      <Snow t={lt} n={70} seed={41} />
      <Sparkles t={lt} n={22} seed={33} area={[80, 760, 920, 520]} />
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ scene 5: venue, then the full invite card
const Scene5: React.FC<{ lt: number }> = ({ lt }) => {
  const P = 3.3, out = eio(k01(lt, P - 0.2, 0.7)), pk = back(k01(lt, P, 0.9), 1.1);
  return (
    <AbsoluteFill style={{ background: "radial-gradient(ellipse 85% 60% at 50% 40%, #8a1220 0%, #4a0610 55%, #22020a 100%)" }}>
      <Bokeh t={lt} n={22} seed={51} />
      <GodRays t={lt} x={540} y={900} k={0.35 + 0.35 * pk} size={2600} />
      <AbsoluteFill style={{ opacity: 1 - out, transform: `scale(${1 - 0.25 * out}) translateY(${-200 * out}px)` }}>
        <Abs y={200} style={{ textAlign: "center", ...rise(lt, 0.2, 0.6, 30) }}><div style={{ fontFamily: SCRIPT, fontSize: 130, lineHeight: 1, ...goldText, filter: "drop-shadow(0 4px 10px rgba(0,0,0,0.6))" }}>Venue</div></Abs>
        <Abs x={50} y={400} w={980} style={pop(lt, 0.5, 0.55, 0.5)}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 18, padding: "28px 20px", borderRadius: 30, background: `linear-gradient(180deg, #c3162a, ${RED} 50%, #6e0810)`, border: `5px solid ${GOLD}`, boxShadow: "0 20px 50px rgba(0,0,0,0.5)" }}>
            <svg width={64} height={84} viewBox="0 0 24 32"><path d="M12 0C5.4 0 0 5.3 0 11.8 0 20.6 12 32 12 32s12-11.4 12-20.2C24 5.3 18.6 0 12 0z" fill={GOLD} /><circle cx={12} cy={12} r={5} fill={RED} /></svg>
            <div style={{ fontFamily: SERIF, fontWeight: 800, fontSize: 56, color: "#fff", lineHeight: 1.1, textAlign: "left" }}>Hotel Dayal<br />International</div>
          </div>
        </Abs>
        <Abs y={680} style={{ display: "flex", justifyContent: "center", ...pop(lt, 1.1, 0.5, 0.3) }}>
          <div style={{ padding: "10px 70px", background: `linear-gradient(180deg, #fff1b8, ${GOLD} 40%, ${GOLD2})`, clipPath: "polygon(0 0, 100% 0, 94% 50%, 100% 100%, 0 100%, 6% 50%)", fontFamily: SERIF, fontWeight: 800, fontSize: 64, color: DEEP }}>7<sup style={{ fontSize: 30 }}>th</sup> Floor</div>
        </Abs>
        <Abs y={830} style={{ textAlign: "center", ...rise(lt, 1.6, 0.6, 30) }}>
          <div style={{ fontFamily: SERIF, fontWeight: 600, fontSize: 42, color: CREAM, lineHeight: 1.5 }}>112, S.N.P. Area, Aambagan,<br />Sakchi Highway, Jamshedpur – 831001</div>
        </Abs>
      </AbsoluteFill>
      {lt > P - 0.1 ? (
        <div style={{ position: "absolute", left: 90, top: 300, width: 900, opacity: clamp(k01(lt, P, 0.3) * 1.5), transform: `scale(${0.55 + 0.45 * pk}) rotate(${-6 * (1 - pk)}deg)`, transformOrigin: "50% 50%" }}>
          <div style={{ position: "relative", padding: 12, borderRadius: 22, background: `linear-gradient(150deg, #fff1b8, ${GOLD} 30%, ${GOLD2} 60%, #fff0b8)`, boxShadow: `0 0 70px rgba(255,200,100,0.55), 0 30px 60px rgba(0,0,0,0.6)` }}>
            <Img src={staticFile("poster.jpg")} style={{ display: "block", width: "100%", borderRadius: 12 }} />
            <div style={{ position: "absolute", inset: 12, borderRadius: 12, overflow: "hidden" }}>
              <AbsoluteFill style={{ background: "linear-gradient(110deg, transparent 38%, rgba(255,250,225,0.45) 50%, transparent 62%)", transform: `translateX(${-1300 + ((lt - P - 0.6) * 1100) % 3000}px)`, mixBlendMode: "overlay" }} />
            </div>
          </div>
        </div>
      ) : null}
      {lt > P + 1.0 ? <Abs y={1340} style={{ textAlign: "center", ...pop(lt, P + 1.0, 0.6, 0.4) }}><div style={{ fontFamily: SCRIPT, fontSize: 130, lineHeight: 1, ...goldText, filter: "drop-shadow(0 4px 12px rgba(0,0,0,0.7))" }}>See you there!</div></Abs> : null}
      {lt > P + 1.5 ? <Abs y={1500} style={{ textAlign: "center", ...rise(lt, P + 1.5, 0.6, 20) }}><div style={{ fontFamily: SERIF, fontWeight: 700, fontSize: 36, letterSpacing: 8, color: CREAM }}>— PREM &amp; BURNIE —</div></Abs> : null}
      {Array.from({ length: 30 }, (_, i) => {
        const k = k01(lt, P + 0.15 + (i % 6) * 0.03, 1.4);
        if (k <= 0 || k >= 1) return null;
        const a = (i / 30) * Math.PI * 2, r = 120 + 560 * eOut(k);
        return <div key={i} style={{ position: "absolute", left: 540 + Math.cos(a) * r, top: 870 + Math.sin(a) * r * 1.1 + k * k * 160, width: 14, height: 14, borderRadius: i % 2 ? 7 : 2, background: [GOLD, "#fff", "#ff4d5e", "#6affb0"][i % 4], opacity: 1 - k, boxShadow: `0 0 10px ${GOLD}` }} />;
      })}
      <Snow t={lt} n={70} seed={61} />
      <Sparkles t={lt} n={30} seed={63} />
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ the film
const SFX: { at: number; f: string; vol: number }[] = [
  { at: 0.05, f: "whoosh-soft", vol: 0.25 }, { at: 1.4, f: "sparkle", vol: 0.18 },
  { at: S[1] + 0.2, f: "whoosh-soft", vol: 0.35 }, { at: S[1] + S2.CRACK, f: "crack", vol: 0.7 }, { at: S[1] + S2.CRACK + 0.05, f: "ding", vol: 0.2 },
  { at: S[1] + S2.OPEN, f: "swoosh-reverse", vol: 0.3 }, { at: S[1] + S2.LIGHT, f: "sparkle", vol: 0.35 }, { at: S[2] - 2.2, f: "riser", vol: 0.25 },
  { at: S[2] - 0.05, f: "boom-hit", vol: 0.45 }, { at: S[2], f: "bell", vol: 0.35 }, { at: S[2] + 0.1, f: "sparkle", vol: 0.4 },
  { at: S[2] + 2.8, f: "whoosh-soft", vol: 0.3 }, { at: S[2] + 4.1, f: "boom-hit", vol: 0.3 }, { at: S[2] + 4.15, f: "ding", vol: 0.25 },
  { at: S[3] - 0.3, f: "whoosh-fast", vol: 0.45 }, { at: S[3] + 0.9, f: "ding", vol: 0.25 }, { at: S[3] + 1.9, f: "sparkle", vol: 0.25 }, { at: S[3] + 2.5, f: "bell", vol: 0.2 },
  { at: S[4] - 0.25, f: "whoosh-deep", vol: 0.4 }, { at: S[4] + 0.5, f: "ding", vol: 0.25 }, { at: S[4] + 3.3, f: "boom-hit", vol: 0.3 }, { at: S[4] + 3.35, f: "sparkle", vol: 0.45 }, { at: S[4] + 4.3, f: "bell", vol: 0.3 },
];

export const Invite: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  const layers: React.ReactNode[] = [];
  // 1 -> 2: soft push dissolve
  if (t < S[1] + 0.35) layers.push(<AbsoluteFill key="1" style={{ opacity: 1 - k01(t, S[1] - 0.15, 0.5) }}><Scene1 lt={t} /></AbsoluteFill>);
  if (t >= S[1] - 0.15 && t < S[2] + 0.3) layers.push(<AbsoluteFill key="2" style={{ opacity: k01(t, S[1] - 0.15, 0.5) }}><Scene2 lt={t - S[1]} /></AbsoluteFill>);
  // 2 -> 3: golden burst
  if (t >= S[2] && t < S[3] + 0.5) {
    const k = eio(k01(t, S[3] - 0.25, 0.5));
    layers.push(<AbsoluteFill key="3" style={{ transform: `translateX(${-1150 * k}px)`, filter: k > 0.02 && k < 0.98 ? `blur(${18 * Math.sin(k * Math.PI)}px)` : undefined }}><Scene3 lt={t - S[2]} /></AbsoluteFill>);
  }
  // 3 -> 4: whip to the right
  if (t >= S[3] - 0.25 && t < S[4] + 0.4) {
    const k = eio(k01(t, S[3] - 0.25, 0.5)), z = eio(k01(t, S[4] - 0.25, 0.5));
    layers.push(<AbsoluteFill key="4" style={{ transform: `translateX(${1150 * (1 - k)}px) scale(${1 + 1.6 * z * z})`, opacity: 1 - k01(t, S[4] - 0.05, 0.3), filter: (k > 0.02 && k < 0.98) || z > 0.05 ? `blur(${18 * Math.sin(k * Math.PI) + 16 * z}px)` : undefined }}><Scene4 lt={t - S[3]} /></AbsoluteFill>);
  }
  // 4 -> 5: zoom through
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
      <AbsoluteFill style={{ background: "#000", opacity: k01(t, END - 0.6, 0.6) }} />
      <Audio src={staticFile("music.mp3")} volume={0.9} />
      {SFX.map((c, i) => <Sequence key={i} from={Math.max(0, Math.round(c.at * FPS))}><Audio src={staticFile(`sfx/${c.f}.wav`)} volume={c.vol} /></Sequence>)}
    </AbsoluteFill>
  );
};
export const BEAT_LEN = BEAT;
