import React from "react";
import { Icon, IconKind, Spark, Words, abs, clamp, eExpIn, eIO, eIn, eOut, eOut5, full, hash, lerp, pop, ramp } from "./kit";
import { Aurora, P, Phone, WHITE, bell, inter } from "./hypeA";
import { Beams, LOOK, NeonRing, Stage } from "./stage";

/** v3 "hype" spec ad, part B (22-51 s). */
const glassD: React.CSSProperties = { background: "rgba(255,255,255,.06)", border: "2px solid rgba(255,255,255,.12)", boxShadow: "0 20px 50px rgba(0,0,0,.5)" };
const bar = (w: number | string, c = "rgba(255,255,255,.2)", h = 12): React.CSSProperties => ({ width: w, height: h, borderRadius: h / 2, background: c });

/* ---------------- 22-26  CREATE -> CLOCK -> LIST -> COLLAGE ---------------- */
const ClockFace: React.FC<{ t: number; s: number }> = ({ t, s }) => (
  <svg width={s} height={s} viewBox="-100 -100 200 200">
    {Array.from({ length: 12 }).map((_, i) => { const a = (i / 12) * Math.PI * 2; return <line key={i} x1={Math.cos(a) * 78} y1={Math.sin(a) * 78} x2={Math.cos(a) * 88} y2={Math.sin(a) * 88} stroke="rgba(255,255,255,.5)" strokeWidth={4} strokeLinecap="round" />; })}
    <line x1={0} y1={0} x2={Math.cos(t * 6 - 1.6) * 50} y2={Math.sin(t * 6 - 1.6) * 50} stroke="#fff" strokeWidth={7} strokeLinecap="round" />
    <line x1={0} y1={0} x2={Math.cos(t * 26) * 72} y2={Math.sin(t * 26) * 72} stroke={P.coral} strokeWidth={4} strokeLinecap="round" />
    <circle r={7} fill={P.coral} />
  </svg>
);
const ListCard: React.FC<{ t: number; t0: number }> = ({ t, t0 }) => (
  <div style={{ width: "100%", height: "100%", padding: 34, display: "flex", flexDirection: "column", gap: 22 }}>
    <div style={{ ...bar(150, P.coral, 18) }} />
    {[0, 1, 2, 3, 4, 5].map((i) => {
      const ok = t > t0 + 0.2 + i * 0.13;
      return (
        <div key={i} style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div style={{ width: 34, height: 34, borderRadius: 10, border: `3px solid ${ok ? P.sage : "rgba(255,255,255,.35)"}`, background: ok ? P.sage : "transparent", display: "flex", alignItems: "center", justifyContent: "center" }}>{ok && <Icon kind="check" size={22} color="#fff" sw={14} />}</div>
          <div style={bar(`${50 + hash(i) * 40}%`)} />
        </div>
      );
    })}
  </div>
);
const CollageItem: React.FC<{ k: number; t: number }> = ({ k, t }) => {
  switch (k) {
    case 0: return <Phone w={360} h={760} screen={{ background: "linear-gradient(180deg, #1B1512, #3A2218)" }}><div style={abs({ left: 110, top: 300, width: 140, height: 140, borderRadius: 44, background: `linear-gradient(135deg, ${P.amber}, ${P.clay})`, transform: `rotate(${t * 60}deg)`, boxShadow: `0 0 60px ${P.clay}` })} /></Phone>;
    case 1: return <div style={{ ...glassD, width: 300, height: 520, borderRadius: 40, overflow: "hidden" }}><div style={{ height: 300, background: "linear-gradient(180deg, #7DBDEB, #E9F5FC)" }} /><div style={{ padding: 24, display: "flex", flexDirection: "column", gap: 14 }}><div style={bar("80%")} /><div style={bar("55%")} /></div></div>;
    case 2: return <div style={{ ...glassD, width: 280, height: 280, borderRadius: 140, display: "flex", alignItems: "center", justifyContent: "center" }}><ClockFace t={t} s={250} /></div>;
    case 4: return <div style={{ ...glassD, width: 320, height: 420, borderRadius: 36, padding: 26, display: "flex", flexDirection: "column", gap: 18 }}>{[0, 1, 2, 3].map((i) => <div key={i} style={{ alignSelf: i % 2 ? "flex-end" : "flex-start", width: 170 + hash(i) * 60, height: 64, borderRadius: 24, background: i % 2 ? "rgba(255,255,255,.14)" : "rgba(217,119,87,.55)" }} />)}</div>;
    case 5: return <Phone w={340} h={720} screen={{ background: `linear-gradient(180deg, #fff 0%, #F6D6E2 60%, ${P.rose} 100%)` }} />;
    case 6: return <div style={{ width: 300, height: 300, borderRadius: 44, overflow: "hidden" }}><Aurora size={300} t={t} /></div>;
    default: return <div style={{ ...glassD, width: 260, height: 260, borderRadius: 60, display: "flex", alignItems: "center", justifyContent: "center" }}><Spark size={150} t={t} rot={t * 40} /></div>;
  }
};
const COLL: [number, number, number][] = [[-1240, -20, 0], [-830, 60, 1], [-440, 40, 2], [440, 30, 4], [840, -10, 5], [1240, 90, 6], [1640, 20, 7], [2040, 40, 0], [-1640, 80, 6]];
export const CreateCollage: React.FC<{ t: number }> = ({ t }) => {
  const a = pop(t, 22.0, 0.4);
  const b = eOut5(ramp(t, 22.45, 22.85));
  const c = eIO(ramp(t, 23.0, 23.3));
  const d = eIO(ramp(t, 23.6, 23.9));
  const w = d > 0 ? lerp(300, 360, d) : c > 0 ? lerp(340, 300, c) : lerp(110, 340, b);
  const h = d > 0 ? lerp(300, 500, d) : c > 0 ? lerp(116, 300, c) : lerp(58, 116, b);
  const rad = d > 0 ? lerp(150, 44, d) : c > 0 ? lerp(58, 150, c) : 58;
  const press = t > 22.92 && t < 23.05 ? 0.92 : 1;
  const out = eIO(ramp(t, 24.3, 25.2));
  const S = lerp(1, 0.5, out);
  const pan = eIO(ramp(t, 25.0, 26.0)) * -420;
  return (
    <div style={{ ...full }}>
      <Stage t={t} look={LOOK.night} floor={1380} beams={4} />
      <div style={{ ...full, overflow: "visible", transform: `translateX(${pan}px) scale(${S})`, transformOrigin: "540px 900px" }}>
        {COLL.map(([x, y, k], i) => {
          const e = eOut5(ramp(t, 24.35 + i * 0.05, 24.95 + i * 0.05));
          if (e <= 0) return null;
          return <div key={i} style={abs({ left: 540 + x, top: 900 + y + (1 - e) * 600, transform: "translate(-50%,-50%)", opacity: e })}><CollageItem k={k} t={t} /></div>;
        })}
        <div style={abs({ left: 540 - w / 2, top: 900 - h / 2, width: w, height: h, borderRadius: rad, transform: `scale(${a * press})`, ...glassD, border: `2px solid ${b > 0 && c < 1 ? "rgba(238,138,106,.8)" : "rgba(255,255,255,.14)"}`, boxShadow: b > 0 && c < 1 ? `0 0 ${60 * b}px rgba(217,119,87,.6), 0 20px 50px rgba(0,0,0,.5)` : glassD.boxShadow, overflow: "hidden" })}>
          {c < 1 && <div style={abs({ left: 0, top: 0, width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: 14, opacity: eOut(ramp(t, 22.6, 22.8)) * (1 - c), ...inter(44, 600, "#fff") })}><Spark size={40} t={t} rot={t * 90} /> Create</div>}
          {c > 0 && d < 1 && <div style={abs({ left: 0, top: 0, width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", opacity: c * (1 - d) })}><ClockFace t={t} s={Math.min(w, h) * 0.9} /></div>}
          {d > 0 && <div style={abs({ left: 0, top: 0, width: "100%", height: "100%", opacity: d })}><ListCard t={t} t0={23.7} /></div>}
        </div>
        {t > 22.92 && t < 23.4 && (() => { const p = ramp(t, 22.92, 23.4), r = 180 + 300 * eOut(p); return <div style={abs({ left: 540 - r, top: 900 - r, width: 2 * r, height: 2 * r, borderRadius: "50%", border: `4px solid ${P.coral}`, opacity: 1 - p })} />; })()}
      </div>
    </div>
  );
};

/* ---------------- 26-32  AMBER: pill -> dots -> panel -> watch -> phone row ---------------- */
export const AmberFlow: React.FC<{ t: number }> = ({ t }) => {
  const pillW = lerp(0, 440, eOut5(ramp(t, 26.0, 26.4))) * (1 - eIn(ramp(t, 26.85, 27.05)) * 0.86) * (1 + 0.1 * bell(t, 26.5, 26.7));
  const pillOn = t < 27.1;
  const dotsOn = t > 26.95 && t < 27.75;
  const panel = pop(t, 27.6, 0.45, 2);
  const watch = eIO(ramp(t, 28.5, 28.85));
  const row = eIO(ramp(t, 29.35, 29.9));
  const rowPan = lerp(260, -560, eIO(ramp(t, 29.5, 31.6)));
  const glow = "0 0 120px rgba(242,179,107,.55), 0 0 30px rgba(242,179,107,.8)";
  return (
    <div style={{ ...full }}>
      <Stage t={t} look={LOOK.amber} floor={1380} beams={4} ring={[540, 900, 400]} ringK={eOut(ramp(t, 26.0, 26.4)) * (1 - row)} />
      {pillOn && <div style={abs({ left: 540 - pillW / 2, top: 900 - 85, width: pillW, height: 170, borderRadius: 85, background: `linear-gradient(90deg, ${P.amber}, ${P.coral})`, boxShadow: glow })} />}
      {dotsOn && Array.from({ length: 9 }).map((_, i) => {
        const s = (16 + 34 * Math.sin((Math.PI * i) / 8)) * pop(t, 26.98 + i * 0.035, 0.3) * (1 - eIn(ramp(t, 27.55, 27.75))) * (1 + 0.25 * bell(t, 27.5, 27.62));
        return <div key={i} style={abs({ left: 540 - s / 2, top: 640 + i * 66 - s / 2, width: s, height: s, borderRadius: "50%", background: i % 2 ? P.amber : P.coral, boxShadow: `0 0 24px ${P.amber}` })} />;
      })}
      {panel > 0 && row < 1 && (
        <div style={abs({ left: 540 - 280, top: 900 - 230, width: 560, height: 460, borderRadius: lerp(60, 230, watch), transform: `scale(${panel * lerp(1, 0.86, watch) * (1 - row)})`, background: "rgba(255,220,180,.07)", border: "2px solid rgba(242,179,107,.55)", boxShadow: "0 0 80px rgba(242,179,107,.25)", overflow: "hidden" })}>
          <div style={{ opacity: 1 - watch, padding: 40 }}>
            <div style={{ display: "flex", justifyContent: "space-between" }}>{(["chat", "image", "mic", "globe"] as IconKind[]).map((k, i) => <div key={k} style={{ width: 96, height: 96, borderRadius: 48, background: "rgba(242,179,107,.14)", display: "flex", alignItems: "center", justifyContent: "center", transform: `scale(${pop(t, 27.7 + i * 0.06, 0.35)})` }}><Icon kind={k} size={46} color={P.amber} sw={9} /></div>)}</div>
            <div style={{ marginTop: 70, height: 96, borderRadius: 48, background: "rgba(255,255,255,.07)", border: "2px solid rgba(242,179,107,.35)", display: "flex", alignItems: "center", padding: "0 30px", gap: 20 }}><div style={bar(220, "rgba(255,230,200,.3)", 14)} /><div style={{ marginLeft: "auto", width: 60, height: 60, borderRadius: 30, background: P.amber }} /></div>
          </div>
          {watch > 0 && <div style={abs({ left: 0, top: 0, width: "100%", height: "100%", opacity: watch, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 20 })}>
            <div style={{ width: 110, height: 110, borderRadius: 36, background: `linear-gradient(135deg, ${P.amber}, ${P.coral})`, boxShadow: glow, transform: `rotate(${t * 80}deg)` }} />
            <div style={bar(220, "rgba(255,230,200,.35)", 14)} /><div style={bar(150, "rgba(255,230,200,.2)", 14)} />
          </div>}
        </div>
      )}
      {row > 0 && (
        <div style={{ ...full, overflow: "visible", transform: `translateX(${rowPan}px) scale(${lerp(1.5, 1, row)})`, transformOrigin: "540px 900px", opacity: row }}>
          {[-2, -1, 0, 1, 2, 3].map((j) => {
            const sh = ((j + 10) % 3);
            return (
              <Phone key={j} w={330} h={700} style={{ left: 540 + j * 390 - 165, top: 900 - 350 + (j % 2) * 40 }} screen={{ background: "linear-gradient(180deg, #1C140D 0%, #2E1E10 100%)" }}>
                <div style={abs({ left: 34, top: 80, display: "flex", gap: 14 })}>{[0, 1, 2].map((k) => <div key={k} style={{ width: 54, height: 54, borderRadius: 27, background: "rgba(242,179,107,.18)", border: "2px solid rgba(242,179,107,.4)" }} />)}</div>
                <div style={abs({ left: 165 - 70 - 16, top: 270, width: 140, height: 140, borderRadius: sh === 0 ? "50%" : sh === 1 ? 40 : "30% 70% 60% 40%", background: `linear-gradient(135deg, ${P.amber}, ${P.coral})`, boxShadow: glow, transform: `rotate(${t * 70 + j * 30}deg) scale(${1 + 0.08 * Math.sin(t * 8 + j)})` })} />
                <div style={abs({ left: 40, top: 470, display: "flex", flexDirection: "column", gap: 14 })}><div style={bar(200, "rgba(255,230,200,.3)", 13)} /><div style={bar(140, "rgba(255,230,200,.18)", 13)} /></div>
              </Phone>
            );
          })}
        </div>
      )}
    </div>
  );
};

/* ---------------- 32-36  WHITE: input -> voice glow + waveform -> image ---------------- */
export const WhiteVoice: React.FC<{ t: number }> = ({ t }) => {
  const PW = 900, PH = 150;
  const on = eOut(ramp(t, 33.0, 33.35));
  const cur = eIO(ramp(t, 32.3, 32.85));
  const img = eOut5(ramp(t, 35.0, 35.4));
  const hey = eOut(ramp(t, 34.1, 34.5));
  return (
    <div style={{ ...full }}>
      <Stage t={t} look={LOOK.violet} floor={1320} beams={4} />
      <div style={abs({ left: 0, width: 1080, top: 640, textAlign: "center", fontFamily: "ISerif", fontSize: 92, color: "#F7F2FF", textShadow: "0 0 30px rgba(176,123,255,.7)", opacity: hey * (1 - img), transform: `translateY(${(1 - hey) * 30}px)` })}>Hey <span style={{ fontStyle: "italic", color: "#FF8A63", textShadow: "0 0 30px rgba(255,122,77,.8)" }}>Anshul</span></div>
      <div style={abs({ left: 540 - PW / 2, top: 900 - PH / 2, width: PW, height: PH, transform: `scale(${pop(t, 32.0, 0.4) * (1 - img * 0.3)})`, opacity: 1 - img })}>
        <div style={abs({ left: 40, top: -24, width: PW - 80, height: 70, borderRadius: 40, background: `linear-gradient(90deg, ${P.amber}, ${P.clay}, ${P.rose}, ${P.lilac})`, filter: "blur(28px)", opacity: on * 0.9, transform: `scaleX(${0.6 + 0.4 * on})` })} />
        <div style={abs({ left: 0, top: 0, width: PW, height: PH, borderRadius: PH / 2, background: "#fff", border: "2px solid #ECE8E0", boxShadow: "0 0 60px rgba(176,123,255,.5), 0 24px 60px rgba(0,0,0,.4)", display: "flex", alignItems: "center", gap: 22, padding: "0 26px 0 44px" })}>
          <Spark size={52} t={t} rot={t * 40} />
          <div style={{ flex: 1, height: 90, position: "relative" }}>
            <div style={abs({ left: 0, top: 22, ...inter(42, 400, "#A09C92"), opacity: 1 - on })}>Ask Claude anything</div>
            {on > 0 && <div style={abs({ left: 0, top: 0, width: "100%", height: 90, display: "flex", alignItems: "center", gap: 7, opacity: on })}>
              {Array.from({ length: 40 }).map((_, i) => {
                const beat = 0.5 + 0.5 * Math.exp(-((t % 0.5)) / 0.15);
                const h = 8 + 70 * Math.abs(Math.sin(t * 9 + i * 0.7) * Math.sin(i * 0.37 + t * 3)) * beat;
                return <div key={i} style={{ width: 8, height: h, borderRadius: 4, background: `linear-gradient(180deg, ${P.coral}, ${P.rose})` }} />;
              })}
            </div>}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "14px 24px", borderRadius: 999, background: on > 0.5 ? "#FBEDE6" : "#F3F1EC", border: `2px solid ${on > 0.5 ? "#F1C2AE" : "#E6E2D8"}`, transform: `scale(${t > 32.95 && t < 33.08 ? 0.9 : 1})` }}>
            <Icon kind="mic" size={40} color={on > 0.5 ? P.clay : "#7D7A72"} sw={9} />
          </div>
        </div>
        {t > 32.2 && t < 33.6 && (
          <svg width={58} height={58} viewBox="0 0 24 24" style={abs({ left: lerp(560, PW - 84, cur), top: lerp(330, 80, cur), opacity: 1 - ramp(t, 33.3, 33.6), transform: `scale(${t > 32.95 && t < 33.08 ? 0.85 : 1})`, transformOrigin: "0 0", filter: "drop-shadow(0 4px 8px rgba(0,0,0,.3))" })}>
            <path d="M3 2 L3 19 L8 14.5 L11.5 22 L14.5 20.6 L11 13.4 L17.5 13.4 Z" fill="#111" stroke="#fff" strokeWidth={1.2} strokeLinejoin="round" />
          </svg>
        )}
      </div>
      {img > 0 && (
        <div style={abs({ left: 540 - 330, top: 960 - 330, width: 660, height: 660, borderRadius: 60, overflow: "hidden", transform: `scale(${lerp(0.7, 1, img) * (1 + (t - 35) * 0.06)})`, boxShadow: "0 0 90px rgba(176,123,255,.6), 0 0 0 3px rgba(255,255,255,.25)" })}><Aurora size={660} t={t} /></div>
      )}
    </div>
  );
};

/* ---------------- 36-40  PHONES ON WHITE (hard cuts) ---------------- */
export const PhonesWhite: React.FC<{ t: number }> = ({ t }) => {
  const W = 600, Hh = 1240;
  const seg = t < 36.5 ? 0 : t < 37 ? 1 : t < 37.5 ? 2 : t < 38 ? 3 : t < 39 ? 4 : 5;
  const rise = eOut5(ramp(t, 36.0, 36.35));
  const btns = (
    <div style={abs({ left: 0, width: "100%", bottom: 70, display: "flex", justifyContent: "center", gap: 26 })}>
      {(["mic", "image", "plus"] as IconKind[]).map((k) => <div key={k} style={{ width: 96, height: 96, borderRadius: 48, background: "rgba(255,255,255,.75)", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 8px 20px rgba(0,0,0,.12)" }}><Icon kind={k} size={42} color="#2A2826" sw={9} /></div>)}
    </div>
  );
  if (seg === 5) {
    return (
      <div style={{ ...full }}>
        <Stage t={t} look={LOOK.violet} floor={1480} beams={4} ring={[540, 900, 430]} ringK={eOut(ramp(t, 39.0, 39.3))} />
        <div style={abs({ left: 0, width: 1080, top: 760, textAlign: "center", lineHeight: 1.08 })}>
          <Words words={["Hey", "Anshul,"]} t={t} at={39.02} step={0.1} rise={30} style={{ fontFamily: "ISerif", fontSize: 96, color: "#F7F2FF", textShadow: "0 0 30px rgba(176,123,255,.6)" }} />
          <br />
          <Words words={["what", "shall", "we", "make?"]} t={t} at={39.22} step={0.08} rise={30} style={{ fontFamily: "ISerif", fontStyle: "italic", fontSize: 96, color: "#FF8A63", textShadow: "0 0 34px rgba(255,122,77,.8)" }} />
        </div>
        <div style={abs({ left: 0, width: 1080, top: 1060, display: "flex", justifyContent: "center", gap: 14 })}>{[0, 1, 2].map((j) => <div key={j} style={{ width: 16, height: 16, borderRadius: 8, background: P.lilac, transform: `translateY(${-10 * Math.max(0, Math.sin(t * 9 - j * 0.8))}px)` }} />)}</div>
      </div>
    );
  }
  const screens: React.CSSProperties[] = [
    { background: `linear-gradient(180deg, #FFFFFF 0%, #FFFFFF 45%, #F7CDDB 75%, ${P.rose} 100%)` },
    { background: "#140B2A" },
    { background: "#FFFFFF" },
    { background: "linear-gradient(180deg, #CFE7F8 0%, #FFFFFF 70%)" },
    { background: `linear-gradient(180deg, #FFFFFF 0%, #EEE4FB 60%, ${P.lilac} 100%)` },
  ];
  const tilt = seg === 4 ? eIO(ramp(t, 38.0, 39.0)) : 0;
  const close = seg === 3 ? 1.75 : 1;
  return (
    <div style={{ ...full }}>
      <Stage t={t} look={LOOK.rose} floor={1500} beams={4} />
      <div style={{ ...full, overflow: "visible", transform: `translate(${tilt * 900}px, ${(1 - rise) * 1300 + (seg === 3 ? -535 : 0)}px) rotate(${tilt * 16}deg) scale(${close * (1 - tilt * 0.3)})`, transformOrigin: "540px 300px" }}>
        <Phone w={W} h={Hh} style={{ left: 540 - W / 2, top: 520, boxShadow: "0 0 0 3px rgba(255,160,200,.6), 0 0 70px rgba(255,95,168,.5), 0 60px 120px rgba(0,0,0,.6)" }} screen={screens[seg]}>
          {seg === 1 && <div style={abs({ left: 0, top: 0 })}><Aurora size={Hh} t={t} /></div>}
          {seg === 2 && <div style={{ padding: "110px 34px", display: "flex", flexDirection: "column", gap: 30 }}>{[0, 1, 2, 3, 4, 5].map((i) => <div key={i} style={{ display: "flex", gap: 18, alignItems: "center" }}><div style={{ width: 64, height: 64, borderRadius: 32, background: [P.amber, P.rose, P.sky, P.sage, P.lilac, P.clay][i] }} /><div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 10 }}><div style={bar(`${50 + hash(i) * 40}%`, "#2A2826", 13)} /><div style={bar(`${70 + hash(i + 4) * 25}%`, "#DDD8CE", 11)} /></div></div>)}</div>}
          {seg === 3 && <div style={abs({ left: "50%", top: 110, marginLeft: -60, padding: "8px 22px", borderRadius: 99, background: "rgba(255,255,255,.8)", ...inter(26, 600, "#2A2826") })}>Live</div>}
          {seg !== 1 && seg !== 2 && btns}
          {seg === 1 && btns}
        </Phone>
      </div>
    </div>
  );
};

/* ---------------- 40-44  BUILD: prompt -> editing -> reel ready -> zoom into play ---------------- */
export const ReelReady: React.FC<{ t: number }> = ({ t }) => {
  const W = 620, Hh = 1260, top = 980 - Hh / 2;
  const card = eOut5(ramp(t, 40.6, 41.0));
  const prog = eIO(ramp(t, 40.8, 42.0));
  const ready = t >= 42.0;
  const zoom = eExpIn(ramp(t, 43.0, 43.95));
  const playX = 540, playY = top + 30 + 600;
  return (
    <div style={{ ...full }}>
      <Stage t={t} look={LOOK.violet} floor={1560} beams={4} />
      <div style={{ ...full, overflow: "visible", transform: `scale(${1 + zoom * 30})`, transformOrigin: `${playX}px ${playY}px` }}>
        <Phone w={W} h={Hh} style={{ left: 540 - W / 2, top, boxShadow: "0 0 0 3px rgba(190,150,255,.6), 0 0 80px rgba(176,123,255,.55), 0 60px 120px rgba(0,0,0,.6)", transform: `translateY(${(1 - eOut5(ramp(t, 40.0, 40.3))) * 900}px)` }} screen={{ background: `linear-gradient(180deg, #FFFFFF 0%, #FFFFFF 50%, #EADFF9 100%)` }}>
          <div style={abs({ right: 30, top: 110, padding: "20px 28px", borderRadius: 30, background: "#EFEAF8", ...inter(30, 500, "#24222A"), transform: `scale(${pop(t, 40.15, 0.4)})`, transformOrigin: "right center" })}>Edit my reel on the beat</div>
          <div style={abs({ left: 26, right: 26, top: 230, borderRadius: 36, background: "#fff", boxShadow: "0 24px 60px rgba(60,40,90,.16)", padding: 30, transform: `translateY(${(1 - card) * 900}px)` })}>
            <div style={{ display: "flex", alignItems: "center", gap: 14, ...inter(30, 600, "#24222A") }}>
              {ready ? <div style={{ width: 44, height: 44, borderRadius: 22, background: P.sage, display: "flex", alignItems: "center", justifyContent: "center", transform: `scale(${pop(t, 42.0, 0.4)})` }}><Icon kind="check" size={26} color="#fff" sw={14} /></div> : <Spark size={42} t={t} rot={t * 120} />}
              {ready ? "Your reel is ready" : "Editing…"}
              {!ready && <svg width={44} height={44} viewBox="0 0 44 44" style={{ marginLeft: "auto" }}><circle cx={22} cy={22} r={18} stroke="#EEE8F5" strokeWidth={6} fill="none" /><circle cx={22} cy={22} r={18} stroke={P.clay} strokeWidth={6} fill="none" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - prog} transform="rotate(-90 22 22)" strokeLinecap="round" /></svg>}
            </div>
            <div style={{ marginTop: 24, height: 560, borderRadius: 26, overflow: "hidden", position: "relative", background: "#F1ECF7" }}>
              {!ready && <div style={{ display: "flex", gap: 12, padding: 12, height: "100%" }}>{[0, 1, 2].map((i) => <div key={i} style={{ flex: 1, borderRadius: 18, background: [`linear-gradient(180deg, ${P.amber}, ${P.clay})`, "linear-gradient(180deg, #7DBDEB, #E9F5FC)", `linear-gradient(180deg, ${P.lilac}, ${P.rose})`][i], transform: `scale(${pop(t, 41.0 + i * 0.3, 0.35)})` }} />)}</div>}
              {ready && <div style={{ transform: `scale(${lerp(1.15, 1, eOut5(ramp(t, 42.0, 42.4)))})` }}><Aurora size={560} t={t} /></div>}
              {ready && <div style={abs({ left: "50%", top: "50%", width: 130, height: 130, marginLeft: -65, marginTop: -65, borderRadius: 65, background: "rgba(255,255,255,.92)", display: "flex", alignItems: "center", justifyContent: "center", transform: `scale(${pop(t, 42.15, 0.45)})`, boxShadow: "0 10px 30px rgba(0,0,0,.25)" })}>
                <svg width={56} height={56} viewBox="0 0 10 10"><path d="M3 1.8 L8.2 5 L3 8.2 Z" fill={P.clay} /></svg>
              </div>}
            </div>
          </div>
        </Phone>
      </div>
    </div>
  );
};

/* ---------------- 44-48  ICON POPS, one per beat ---------------- */
const POPS: { k: IconKind; bg: string; fg: string; c: string }[] = [
  { k: "code", bg: "linear-gradient(150deg, #3A3934 0%, #141413 100%)", fg: P.coral, c: "#FF7A4D" },
  { k: "doc", bg: "linear-gradient(150deg, #FFFFFF 0%, #E9E4D8 100%)", fg: "#1A1816", c: "#FFD27A" },
  { k: "image", bg: "linear-gradient(150deg, #9CCBF0 0%, #4F84BF 100%)", fg: "#fff", c: "#4CC9FF" },
  { k: "mic", bg: `linear-gradient(150deg, #F1A6C2 0%, #B95E85 100%)`, fg: "#fff", c: "#FF5FA8" },
  { k: "globe", bg: "linear-gradient(150deg, #F6CC8C 0%, #D3923C 100%)", fg: "#fff", c: "#FFB54A" },
  { k: "term", bg: "linear-gradient(150deg, #2A2926 0%, #0E0E0D 100%)", fg: P.coral, c: "#8C6BFF" },
];
export const IconPops: React.FC<{ t: number }> = ({ t }) => {
  if (t < 44.5) {
    const u = t - 44;
    return (
      <div style={{ ...full, background: "linear-gradient(160deg, #EE9A74 0%, #C95F3E 100%)", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <Beams t={t} look={WHITE} n={4} k={0.6} />
        <NeonRing t={t} look={WHITE} x={540} y={960} r={400 * pop(u, 0, 0.4)} w={7} />
        <div style={{ transform: `scale(${pop(u, 0, 0.35, 2) * (1 + u * 0.2)}) rotate(${lerp(-14, 0, eOut5(ramp(u, 0, 0.3)))}deg)`, filter: "drop-shadow(0 0 40px rgba(255,255,255,.6))" }}><Icon kind="chat" size={560} color="#fff" sw={9} /></div>
      </div>
    );
  }
  const i = Math.floor((t - 44.5) / 0.5);
  const u = t - 44.5 - i * 0.5;
  const sparkT = t >= 47.5;
  const a = POPS[clamp(i, 0, 5)];
  const p = pop(u, 0, 0.34, 2.4);
  return (
    <div style={{ ...full }}>
      <Stage t={t} look={sparkT ? LOOK.night : { ...LOOK.night, a: a.c, b: a.c }} floor={1420} beams={4} ring={[540, 900, 270 * (sparkT ? pop(t, 47.5, 0.4) : p)]} />
      {!sparkT && (
        <div style={abs({ left: 540 - 160, top: 900 - 160, width: 320, height: 320, borderRadius: 86, background: a.bg, transform: `scale(${p}) rotate(${lerp(-18, 0, eOut5(ramp(u, 0, 0.25)))}deg)`, boxShadow: `0 0 80px ${a.c}, 0 0 0 3px ${a.c}, inset 0 0 0 2px rgba(255,255,255,.3)`, display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden" })}>
          <div style={abs({ left: 0, top: 0, width: 320, height: 150, background: "linear-gradient(180deg, rgba(255,255,255,.35), rgba(255,255,255,0))" })} />
          <Icon kind={a.k} size={170} color={a.fg} sw={8} p={ramp(u, 0.02, 0.3)} />
        </div>
      )}
      {sparkT && <div style={abs({ left: 540 - 150, top: 900 - 150, transform: `scale(${pop(t, 47.5, 0.4, 2.6)})` })}><Spark size={300} t={t} rot={(t - 47.5) * 120} breathe={0.04} glow={20} /></div>}
    </div>
  );
};

/* ---------------- 48-51  END ---------------- */
export const EndCard: React.FC<{ t: number }> = ({ t }) => {
  const up = eIO(ramp(t, 48.45, 48.95));
  const sy = lerp(900, 640, up);
  const size = lerp(300, 230, up) * (1 + 0.06 * Math.exp(-Math.max(0, t - 48) / 0.2));
  const hp = pop(t, 49.5, 0.45, 2.2);
  return (
    <div style={{ ...full }}>
      <Stage t={t} look={LOOK.night} floor={1560} beams={4} />
      <NeonRing t={t} look={LOOK.night} x={540} y={sy} r={size * 0.75} draw={eOut(ramp(t, 48.0, 48.6))} w={6} />
      {[48.0, 48.12].map((a, i) => { const p = eOut(ramp(t, a, a + 1.2)); return p > 0 && p < 1 ? <div key={i} style={abs({ left: 540 - 1300 * p, top: 900 - 1300 * p, width: 2600 * p, height: 2600 * p, borderRadius: "50%", border: `${9 - i * 4}px solid ${P.clay}`, opacity: 1 - p })} /> : null; })}
      <div style={abs({ left: 540 - size / 2, top: sy - size / 2 })}><Spark size={size} t={t} rot={(t - 47.5) * 30} breathe={0.03} glow={18} /></div>
      <div style={abs({ left: 0, width: 1080, top: 880, textAlign: "center" })}>
        <Words words={["So…", "am", "I"]} t={t} at={49.0} step={0.12} rise={50} style={{ fontFamily: "ISerif", fontStyle: "italic", fontSize: 150, color: "#F7F2EA", textShadow: "0 0 30px rgba(255,255,255,.35)", letterSpacing: -2 }} />
        <Words words={["hired?"]} t={t} at={49.36} step={0.1} rise={50} style={{ fontFamily: "ISerif", fontStyle: "italic", fontSize: 150, color: "#FF8A63", textShadow: "0 0 36px rgba(255,122,77,.9)", letterSpacing: -2 }} />
      </div>
      <div style={abs({ left: 0, width: 1080, top: 1130, display: "flex", justifyContent: "center" })}>
        <div style={{ padding: "22px 46px", borderRadius: 999, background: "rgba(255,255,255,.08)", border: "2.5px solid #FF8A63", boxShadow: "0 0 40px rgba(255,122,77,.6), inset 0 0 20px rgba(255,122,77,.3)", ...inter(46, 600, "#FFFFFF"), transform: `scale(${hp})` }}>@anshul_rathaur47</div>
      </div>
      <div style={abs({ left: 0, width: 1080, top: 1480, textAlign: "center", ...inter(26, 400, "#A8A398"), opacity: eOut(ramp(t, 48.8, 49.2)) })}>Spec ad · Not affiliated with Anthropic</div>
      <div style={{ ...full, background: "#000", opacity: eIO(ramp(t, 50.4, 51.0)) }} />
    </div>
  );
};

