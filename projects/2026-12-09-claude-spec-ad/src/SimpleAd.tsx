import React from "react";
import { AbsoluteFill, staticFile, useCurrentFrame } from "remotion";
import { C, FPS, Icon, Shimmer, Spark, Words, abs, blink, eExpIn, eIO, eIn, eOut, eOut5, full, hash, lerp, pop, ramp, typed, useFonts } from "./kit";

/** Simple ad (v2): one idea, no feature list. 21 s, 1080x1920 design space scaled to 1440x2560. */

const inter = (size: number, weight = 400, color: string = C.text): React.CSSProperties => ({ fontFamily: "Inter", fontSize: size, fontWeight: weight, color });

/** typed then backspaced text */
const typeErase = (s: string, t: number, a: number, cps: number, eraseAt: number, ecps = 45) => {
  if (t < eraseAt) return typed(s, t, a, cps);
  return s.slice(0, Math.max(0, s.length - Math.floor((t - eraseAt) * ecps)));
};

const THOUGHTS: [string, number, number, number][] = [
  ["kya likhun?", 210, 520, 54], ["deadline…", 830, 430, 46], ["hook?", 860, 1250, 64], ["idea #4", 210, 1330, 46],
  ["shuru kahan se?", 560, 1520, 50], ["script", 170, 760, 42], ["?", 910, 760, 96], ["v2… v3…", 690, 300, 42], ["edit", 360, 1130, 44],
];

const Opening: React.FC<{ t: number }> = ({ t }) => {
  const L1 = "A blank page.", L2 = "Too many thoughts.";
  const big = t < 2.0 ? typeErase(L1, t, 0.35, 19, 1.65) : typeErase(L2, t, 2.05, 21, 3.35);
  const typing = (t > 0.35 && t < 1.05) || (t > 1.65 && t < 1.95) || (t > 2.05 && t < 2.9) || (t > 3.35 && t < 3.7);
  const bigOn = 1 - eOut(ramp(t, 3.8, 4.05));
  const Q = "Kahan se shuru karun?";
  const q = typed(Q, t, 4.35, 22);
  const inp = eOut5(ramp(t, 3.85, 4.3));
  const sent = eOut5(ramp(t, 6.0, 6.4));
  const fly = eIO(ramp(t, 7.3, 7.75));
  const through = eExpIn(ramp(t, 7.5, 8.0));
  const dim = fly * 0.8;
  const cam = lerp(1, 1.06, eIO(ramp(t, 0, 7.4)));
  const sparkSize = 130 * (1 + through * 55);
  const thinking = t >= 6.3 && t < 6.95;
  return (
    <div style={{ ...full, background: "radial-gradient(ellipse 120% 70% at 50% 46%, #2B2925 0%, #181715 58%, #0E0E0D 100%)" }}>
      <div style={{ ...full, transform: `scale(${cam})`, transformOrigin: "540px 900px" }}>
        <div style={{ ...full, opacity: 1 - dim, filter: dim > 0.05 ? `blur(${dim * 10}px)` : undefined }}>
          {/* drifting thoughts */}
          {t > 2.0 && t < 4.0 && THOUGHTS.map(([s, x, y, fs], i) => {
            const a = eOut(ramp(t, 2.1 + i * 0.07, 2.5 + i * 0.07)) * (1 - eOut(ramp(t, 3.5, 3.9)));
            return <div key={i} style={abs({ left: x, top: y - (t - 2) * (14 + 10 * hash(i)), transform: "translateX(-50%)", fontFamily: "ISerif", fontStyle: "italic", fontSize: fs, color: "#A29E92", opacity: a * (0.22 + 0.2 * hash(i + 3)), filter: `blur(${1 + 3 * hash(i + 7)}px)`, whiteSpace: "nowrap" })}>{s}</div>;
          })}
          {/* big typewriter line with cursor */}
          <div style={abs({ left: 0, width: 1080, top: 820, textAlign: "center", fontFamily: "ISerif", fontSize: 116, color: "#EEEBE1", letterSpacing: -1, opacity: bigOn, whiteSpace: "nowrap" })}>
            {big}
            <span style={{ display: "inline-block", width: 7, height: 112, marginLeft: 8, background: C.clay, verticalAlign: -18, opacity: typing ? 1 : blink(t) }} />
          </div>
          {/* the question */}
          {t > 3.85 && (
            <div style={abs({ left: 90, width: 900, top: lerp(1100, 860, inp) + sent * 60, height: 132, borderRadius: 66, background: "#262522", border: "2px solid #3C3A35", boxShadow: "0 30px 80px rgba(0,0,0,.45)", display: "flex", alignItems: "center", padding: "0 22px 0 50px", opacity: inp * (1 - sent), ...inter(46, 400, C.text) })}>
              <span style={{ flex: 1, whiteSpace: "nowrap" }}>
                {q || <span style={{ color: "#77756D" }}>Ask Claude…</span>}
                {q && t < 6.0 && <span style={{ display: "inline-block", width: 4, height: 52, background: C.clay, marginLeft: 4, verticalAlign: -9, opacity: q.length < Q.length ? 1 : blink(t) }} />}
              </span>
              <div style={{ width: 88, height: 88, borderRadius: 26, background: C.clay, opacity: q.length === Q.length ? 1 : 0.35, display: "flex", alignItems: "center", justifyContent: "center", transform: `scale(${t > 5.95 && t < 6.1 ? 0.86 : 1})` }}>
                <Icon kind="up" size={44} color="#fff" sw={10} />
              </div>
            </div>
          )}
          {t >= 6.0 && (
            <div style={abs({ left: 0, width: 1080, top: lerp(860, 560, sent), display: "flex", justifyContent: "center", opacity: sent })}>
              <div style={{ padding: "26px 44px", borderRadius: 44, background: "#34332F", ...inter(46, 400) }}>{Q}</div>
            </div>
          )}
          {t >= 6.3 && (
            <div style={abs({ left: 0, width: 1080, top: 1010, textAlign: "center", opacity: thinking ? eOut(ramp(t, 6.3, 6.5)) : 1 - eOut(ramp(t, 6.95, 7.1)) })}>
              <Shimmer text="Thinking…" t={t} style={inter(40, 500)} />
            </div>
          )}
          {t >= 6.95 && (
            <div style={abs({ left: 60, width: 960, top: 1000, textAlign: "center" })}>
              <Words words={["Chalo,", "saath", "mein", "sochte", "hain."]} t={t} at={6.98} step={0.1} rise={26} style={{ fontFamily: "SSerif", fontSize: 66, color: C.text }} />
            </div>
          )}
        </div>
        {t >= 6.25 && (
          <div style={abs({ left: 540 - sparkSize / 2, top: 870 - sparkSize / 2, opacity: eOut(ramp(t, 6.25, 6.45)), transform: `scale(${pop(t, 6.25, 0.4)})` })}>
            <Spark size={sparkSize} t={t} rot={t * (thinking ? 120 : 40) + through * 220} breathe={thinking ? 0.14 : 0.04} glow={18 + fly * 20} />
          </div>
        )}
      </div>
      {/* warm light opens into the cream world */}
      {t > 7.72 && (() => {
        const p = eIn(ramp(t, 7.72, 8.0));
        const r = 60 + p * 1500;
        return <div style={abs({ left: 540 - r, top: 870 - r, width: 2 * r, height: 2 * r, borderRadius: "50%", background: `radial-gradient(circle, ${C.cream} 0%, ${C.cream} 55%, rgba(240,238,230,0) 70%)` })} />;
      })()}
      <div style={{ ...full, background: "radial-gradient(ellipse 80% 60% at 50% 50%, rgba(0,0,0,0) 60%, rgba(0,0,0,.45) 100%)" }} />
    </div>
  );
};

const Story: React.FC<{ t: number }> = ({ t }) => {
  // t = global seconds, 8..21
  const land = eOut5(ramp(t, 8.0, 8.8));
  const toBrand = eIO(ramp(t, 11.4, 12.1));
  const toEnd = eIO(ramp(t, 16.0, 16.8));
  const hit12 = t > 12 ? Math.exp(-(t - 12) / 0.25) : 0;
  const sx = 540;
  const sy = lerp(lerp(650, 800, toBrand), 600, toEnd);
  const size = lerp(lerp(lerp(1500, 300, land), 340, toBrand), 230, toEnd) * (1 + 0.06 * hit12);
  const cam = lerp(1, 1.05, eIO(ramp(t, 8, 16)));
  const head = 1 - eIO(ramp(t, 11.3, 11.8));
  const name = eOut5(ramp(t, 12.2, 12.8));
  const ask = eOut(ramp(t, 13.1, 13.5)) * (1 - eOut(ramp(t, 16.0, 16.3)));
  const leak = ramp(t, 11.9, 13.4);
  return (
    <div style={{ ...full, background: C.cream }}>
      <div style={{ ...full, background: `radial-gradient(circle 760px at 540px ${sy}px, rgba(255,255,255,.9) 0%, rgba(255,255,255,0) 100%)` }} />
      <div style={{ ...full, transform: `scale(${cam})`, transformOrigin: "540px 900px" }}>
        {[8.0, 8.14, 12.0].map((a, i) => {
          const p = eOut(ramp(t, a, a + 1.3));
          return p > 0 && p < 1 ? <div key={i} style={abs({ left: sx - 1300 * p, top: sy - 1300 * p, width: 2600 * p, height: 2600 * p, borderRadius: "50%", border: `${i === 1 ? 4 : 8}px solid ${C.clay}`, opacity: (1 - p) * (i === 2 ? 0.6 : 1) })} /> : null;
        })}
        <div style={abs({ left: sx - size / 2, top: sy - size / 2 })}>
          <Spark size={size} t={t} rot={lerp(-120, 0, land) + t * 9} breathe={0.025} glow={6 + 26 * hit12} />
        </div>
        {/* tagline */}
        {head > 0 && t < 12 && (
          <div style={abs({ left: 60, width: 960, top: 1010, textAlign: "center", fontFamily: "ISerif", fontSize: 132, lineHeight: 1.04, color: C.ink, letterSpacing: -2, opacity: head, transform: `translateY(${(1 - head) * -50}px)`, filter: head < 1 ? `blur(${(1 - head) * 10}px)` : undefined })}>
            <Words words={["Every", "big", "idea"]} t={t} at={8.7} step={0.13} rise={40} />
            <br />
            <Words words={["starts", "with", "a"]} t={t} at={9.45} step={0.13} rise={40} />
            <br />
            <Words words={["conversation."]} t={t} at={10.05} step={0.1} rise={40} style={{ fontStyle: "italic", color: C.clay }} />
          </div>
        )}
        {/* brand lockup */}
        {t >= 12.1 && (
          <>
            <div style={abs({ left: 0, width: 1080, top: lerp(1010, 900, toEnd), height: 230, overflow: "hidden", textAlign: "center", opacity: 1 - eOut(ramp(t, 16.0, 16.45)) })}>
              <div style={{ fontFamily: "ISerif", fontSize: 210, lineHeight: "230px", color: C.ink, letterSpacing: -3, transform: `translateY(${(1 - name) * 230}px)` }}>Claude</div>
            </div>
            <div style={abs({ left: 0, width: 1080, top: 1265, textAlign: "center", ...inter(46, 500, "#6B6860"), letterSpacing: 1, opacity: ask, transform: `translateY(${(1 - ask) * 20}px)` })}>Just ask.</div>
          </>
        )}
        {/* end: the pitch */}
        {t >= 16.6 && (
          <div style={abs({ left: 40, width: 1000, top: 880, textAlign: "center", lineHeight: 1.08 })}>
            <Words words={["Claude,", "will", "you", "hire", "me"]} t={t} at={17.0} step={0.1} rise={40} style={{ fontFamily: "ISerif", fontSize: 104, color: C.ink, letterSpacing: -1.5 }} />
            <br />
            <Words words={["as", "your", "video", "editor?"]} t={t} at={17.55} step={0.1} rise={40} style={{ fontFamily: "ISerif", fontStyle: "italic", fontSize: 104, color: C.clay, letterSpacing: -1.5 }} />
          </div>
        )}
        {t >= 18.2 && (
          <div style={abs({ left: 0, width: 1080, top: 1170, display: "flex", justifyContent: "center" })}>
            <div style={{ padding: "22px 46px", borderRadius: 999, background: C.ink, ...inter(44, 600, C.cream), transform: `scale(${pop(t, 18.2, 0.45)})` }}>@anshul_rathaur47</div>
          </div>
        )}
        <div style={abs({ left: 0, width: 1080, top: 1490, textAlign: "center", ...inter(26, 400, C.grey), letterSpacing: 0.5, opacity: eOut(ramp(t, 16.8, 17.3)) })}>Spec ad · Not affiliated with Anthropic</div>
      </div>
      {/* light leak sweep on the brand hit */}
      {leak > 0 && leak < 1 && (
        <div style={abs({ left: lerp(-1400, 1200, eIO(leak)), top: -200, width: 900, height: 2400, transform: "rotate(18deg)", background: "linear-gradient(90deg, rgba(240,150,110,0) 0%, rgba(240,150,110,.35) 50%, rgba(240,150,110,0) 100%)", mixBlendMode: "multiply", filter: "blur(40px)" })} />
      )}
    </div>
  );
};

export const SimpleAd: React.FC = () => {
  useFonts();
  const f = useCurrentFrame();
  const t = f / FPS;
  const flash = t >= 8.0 && t < 8.3 ? 0.9 * (1 - eOut(ramp(t, 8.0, 8.3))) : 0;
  const black = eIO(ramp(t, 20.3, 21.0));
  return (
    <AbsoluteFill style={{ background: "#000", overflow: "hidden" }}>
      <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 1920, overflow: "hidden", transform: "scale(1.3333333333)", transformOrigin: "0 0" }}>
        {t < 8.0 && <Opening t={t} />}
        {t >= 8.0 && <Story t={t} />}
        {flash > 0.01 && <div style={{ ...full, background: "#FFFDF8", opacity: flash }} />}
        <div style={{ ...full, backgroundImage: `url(${staticFile("grain.png")})`, backgroundSize: "512px 512px", backgroundPosition: `${Math.floor(hash(f) * 512)}px ${Math.floor(hash(f + 7) * 512)}px`, mixBlendMode: "overlay", opacity: t < 8 ? 0.09 : 0.06 }} />
        {black > 0 && <div style={{ ...full, background: "#000", opacity: black }} />}
      </div>
    </AbsoluteFill>
  );
};
