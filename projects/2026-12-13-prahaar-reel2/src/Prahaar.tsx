import React from "react";
import { AbsoluteFill, Audio, Img, Sequence, interpolate, staticFile, useCurrentFrame, Easing } from "remotion";

export const FPS = 30;
export const END = 57.8;

const DEV = "'Noto Sans Devanagari', 'Noto Serif Devanagari', sans-serif";
const SERIF = "'Noto Serif Devanagari', 'Noto Serif', serif";
const RED = "#e50914";
const GOLD = "#ffcf5a";

type Tr = "flash" | "whip" | "zoom" | "glitch" | "black" | "cut" | "swipe";
type Shot = {
  t: number; img: string; tr: Tr;
  kb?: [number, number, number, number]; // scale from, scale to, panX(px), panY(px)
  tag?: string; key?: string; keyColor?: string; keyAt?: number;
  bw?: boolean; fx?: "flashes" | "scan" | "stamp";
};

// cut times follow the VO phrase boundaries (silencedetect + Whisper)
const SHOTS: Shot[] = [
  { t: 0, img: "Taj-hotel-Mumbai_3", tr: "black", kb: [1.05, 1.18, -40, 0], tag: "MUMBAI • 26 NOV 2008", key: "26/11", keyAt: 0.3 },
  { t: 3.1, img: "Bombay-High-Court_3", tr: "whip", kb: [1.15, 1.05, 30, -30], tag: "गिरफ्तारी से ट्रायल तक", key: "अदालत", keyAt: 6.0 },
  { t: 6.0, img: "courtroom-interior_1", tr: "zoom", kb: [1.05, 1.2, 0, 10], bw: true, tag: "अदालत के अंदर" },
  { t: 10.5, img: "Mumbai-night_0", tr: "glitch", kb: [1.1, 1.22, -50, 0], tag: "26/11 के बाद", key: "कोर्टरूम", keyAt: 11.3 },
  { t: 13.6, img: "judge-gavel_4", tr: "swipe", kb: [1.2, 1.06, 20, 0], tag: "केस आसान नहीं था", key: "मुश्किल केस", keyColor: RED, keyAt: 14.6 },
  { t: 16.7, img: "law-books_2", tr: "flash", kb: [1.05, 1.2, 0, -20], tag: "बचाव पक्ष का दावा", key: "नाबालिग ?", keyColor: GOLD, keyAt: 18.6 },
  { t: 20.7, img: "handcuffs_3", tr: "whip", kb: [1.1, 1.25, -30, 10], tag: "बचाव पक्ष का दावा", key: "ज़बरदस्ती बयान ?", keyColor: GOLD, keyAt: 21.3 },
  { t: 23.7, img: "x-ray_0", tr: "glitch", kb: [1.05, 1.15, 0, -30], bw: true, tag: "मेडिकल जाँच", fx: "scan" },
  { t: 26.0, img: "doctor-stethoscope_3", tr: "zoom", kb: [1.0, 1.12, 20, 0], tag: "पक्के सबूत", fx: "stamp" },
  { t: 29.4, img: "microphone-press-confere_3", tr: "black", kb: [1.05, 1.2, 0, 0], tag: "टर्निंग पॉइंट #1", key: "चश्मदीद गवाह", keyAt: 30.0 },
  { t: 32.3, img: "press-photographers_0", tr: "flash", kb: [1.05, 1.15, -40, 0], bw: true, tag: "टर्निंग पॉइंट #2", key: "तस्वीरें", keyAt: 32.6, fx: "flashes" },
  { t: 33.4, img: "press-photographers_3", tr: "cut", kb: [1.15, 1.05, 40, 0], bw: true, tag: "टर्निंग पॉइंट #2", key: "तस्वीरें", keyAt: 0, fx: "flashes" },
  { t: 34.2, img: "police-India_3", tr: "whip", kb: [1.05, 1.18, 30, 0], tag: "टर्निंग पॉइंट #3", key: "पुलिस के बयान", keyAt: 34.8 },
  { t: 38.9, img: "judge-gavel_1", tr: "zoom", kb: [1.2, 1.05, 0, 0], tag: "जिरह", key: "हर सवाल", keyAt: 39.4 },
  { t: 41.6, img: "newspaper_0", tr: "swipe", kb: [1.05, 1.2, -30, 0], tag: "पूरे देश की नज़र", key: "हर सबूत", keyAt: 42.6 },
  { t: 43.9, img: "candles-memorial_0", tr: "black", kb: [1.05, 1.18, 0, 20], tag: "एक ही उम्मीद" },
  { t: 46.45, img: "scales-of-justice_0", tr: "flash", kb: [1.15, 1.02, 0, 0], bw: true },
  { t: 48.4, img: "Chhatrapati-Shivaji-Term_1", tr: "whip", kb: [1.05, 1.18, -40, 0], tag: "गिरफ्तारी से फैसले तक" },
  { t: 51.1, img: "Gateway-of-India-night_0", tr: "glitch", kb: [1.1, 1.22, 30, 0], tag: "हर अहम मोड़" },
  { t: 53.5, img: "END", tr: "zoom" },
];

type Line = { a: number; b: number; text: string; hot?: string[] };
const LINES: Line[] = [
  { a: 0.0, b: 2.63, text: "कसाब का नाम तो हर हिंदुस्तानी ने सुना है", hot: ["कसाब"] },
  { a: 3.21, b: 6.0, text: "लेकिन गिरफ्तारी से लेकर ट्रायल तक", hot: ["गिरफ्तारी", "ट्रायल"] },
  { a: 6.0, b: 7.82, text: "अदालत के अंदर क्या-क्या हुआ", hot: ["अदालत"] },
  { a: 8.42, b: 9.8, text: "यह बहुत कम लोग जानते हैं" },
  { a: 11.11, b: 13.7, text: "26/11 के बाद जब कोर्टरूम प्रोसीडिंग्स शुरू हुईं", hot: ["26/11"] },
  { a: 13.7, b: 16.03, text: "तो केस बिल्कुल आसान नहीं था", hot: ["आसान"] },
  { a: 16.9, b: 20.5, text: "ट्रायल के दौरान दावा किया गया कि आरोपी नाबालिग है", hot: ["नाबालिग"] },
  { a: 20.88, b: 23.22, text: "और बयान ज़बरदस्ती लिया गया है", hot: ["ज़बरदस्ती"] },
  { a: 24.23, b: 27.8, text: "लेकिन मेडिकल जाँच और पक्के सबूतों ने", hot: ["मेडिकल", "सबूतों"] },
  { a: 27.8, b: 28.87, text: "इस दावे को खारिज कर दिया", hot: ["खारिज"] },
  { a: 29.86, b: 32.3, text: "अदालत में चश्मदीद गवाहों की गवाही", hot: ["चश्मदीद"] },
  { a: 32.3, b: 34.16, text: "प्रेस फोटोग्राफर की खींची तस्वीरें", hot: ["तस्वीरें"] },
  { a: 34.16, b: 36.2, text: "और पुलिस अफसरों के बयान", hot: ["पुलिस"] },
  { a: 36.2, b: 38.41, text: "केस के सबसे बड़े टर्निंग पॉइंट बने", hot: ["टर्निंग", "पॉइंट"] },
  { a: 39.38, b: 41.43, text: "हर एक सवाल", hot: ["सवाल"] },
  { a: 41.85, b: 43.9, text: "हर जिरह, और हर सबूत के साथ", hot: ["जिरह,", "सबूत"] },
  { a: 43.9, b: 46.05, text: "पूरे देश की नज़रें बस एक ही चीज़ पर थीं", hot: ["देश"] },
  { a: 48.66, b: 50.86, text: "गिरफ्तारी से लेकर अदालत के फैसले तक", hot: ["फैसले"] },
  { a: 51.23, b: 53.4, text: "26/11 केस के हर अहम मोड़ की", hot: ["26/11"] },
  { a: 53.4, b: 55.73, text: "पूरी कहानी देखिए प्रहार में", hot: ["प्रहार"] },
];

const SFX: { at: number; f: string; vol: number }[] = [
  { at: 0.25, f: "boom-hit", vol: 0.6 },
  { at: 3.0, f: "whip-pan", vol: 0.5 },
  { at: 5.95, f: "whoosh-deep", vol: 0.5 },
  { at: 10.45, f: "glitch", vol: 0.35 },
  { at: 11.3, f: "boom-hit", vol: 0.45 },
  { at: 13.55, f: "whoosh-fast", vol: 0.45 },
  { at: 14.6, f: "boom-hit", vol: 0.5 },
  { at: 16.65, f: "camera-shutter", vol: 0.4 },
  { at: 18.6, f: "boom-hit", vol: 0.4 },
  { at: 20.65, f: "whip-pan", vol: 0.45 },
  { at: 21.3, f: "boom-hit", vol: 0.4 },
  { at: 23.65, f: "glitch", vol: 0.35 },
  { at: 23.8, f: "heartbeat", vol: 0.5 },
  { at: 25.95, f: "whoosh-deep", vol: 0.45 },
  { at: 27.85, f: "boom-hit", vol: 0.9 },
  { at: 29.35, f: "downlifter", vol: 0.35 },
  { at: 30.0, f: "boom-hit", vol: 0.4 },
  { at: 32.3, f: "camera-shutter", vol: 0.6 },
  { at: 32.75, f: "camera-shutter", vol: 0.5 },
  { at: 33.4, f: "camera-shutter", vol: 0.6 },
  { at: 33.85, f: "camera-shutter", vol: 0.5 },
  { at: 34.15, f: "whip-pan", vol: 0.45 },
  { at: 34.8, f: "boom-hit", vol: 0.4 },
  { at: 38.85, f: "whoosh-deep", vol: 0.5 },
  { at: 39.4, f: "boom-hit", vol: 0.5 },
  { at: 41.55, f: "whoosh-fast", vol: 0.45 },
  { at: 42.6, f: "boom-hit", vol: 0.45 },
  { at: 44.0, f: "riser", vol: 0.45 },
  { at: 46.45, f: "boom-hit", vol: 1.0 },
  { at: 48.35, f: "whip-pan", vol: 0.45 },
  { at: 51.05, f: "glitch", vol: 0.35 },
  { at: 53.45, f: "whoosh-deep", vol: 0.55 },
  { at: 53.9, f: "boom-hit", vol: 0.8 },
  { at: 56.08, f: "boom-hit", vol: 0.7 },
];

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const ease = Easing.bezier(0.2, 0.8, 0.2, 1);

const Grain: React.FC<{ f: number; o?: number }> = ({ f, o = 0.16 }) => (
  <AbsoluteFill style={{ opacity: o, mixBlendMode: "overlay", pointerEvents: "none" }}>
    <svg width="1080" height="1920">
      <filter id={`g${f % 6}`}>
        <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed={f % 6} />
        <feColorMatrix type="saturate" values="0" />
      </filter>
      <rect width="1080" height="1920" filter={`url(#g${f % 6})`} />
    </svg>
  </AbsoluteFill>
);

const Vignette: React.FC = () => (
  <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 45%, rgba(0,0,0,0.75) 100%)" }} />
);

// key word stamp (slams in)
const Stamp: React.FC<{ text: string; local: number; color?: string; size?: number }> = ({ text, local, color = "#fff", size = 112 }) => {
  if (local < 0) return null;
  const s = interpolate(local, [0, 0.18], [2.4, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  const o = interpolate(local, [0, 0.1], [0, 1], clamp);
  const shake = local < 0.3 ? Math.sin(local * 90) * (0.3 - local) * 30 : 0;
  return (
    <div style={{ position: "absolute", top: 205, left: 0, right: 0, textAlign: "center", opacity: o,
      transform: `translateX(${shake}px) scale(${s})` }}>
      <span style={{ fontFamily: DEV, fontWeight: 900, fontSize: size, color, letterSpacing: 1,
        textShadow: `0 0 30px ${color === "#fff" ? "rgba(229,9,20,0.6)" : color + "99"}, 0 6px 0 rgba(0,0,0,0.6)` }}>{text}</span>
    </div>
  );
};

const ShotView: React.FC<{ s: Shot; t0: number; t1: number; t: number; f: number }> = ({ s, t0, t1, t, f }) => {
  const local = t - t0;
  const p = (t - t0) / (t1 - t0);
  const [s0, s1, px, py] = s.kb ?? [1.05, 1.15, 0, 0];
  const sc = s0 + (s1 - s0) * p;
  const src = staticFile(`img/${s.img}.jpg`);
  // entrance transition
  const k = interpolate(local, [0, 0.33], [0, 1], { ...clamp, easing: ease });
  let tx = 0, extraScale = 1, blur = 0, op = 1, rgb = 0, ty = 0;
  if (s.tr === "whip") { tx = (1 - k) * 900; blur = (1 - k) * 40; }
  if (s.tr === "swipe") { ty = (1 - k) * -1300; blur = (1 - k) * 30; }
  if (s.tr === "zoom") { extraScale = 1 + (1 - k) * 0.8; blur = (1 - k) * 25; }
  if (s.tr === "black") { op = interpolate(local, [0, 0.45], [0, 1], clamp); }
  if (s.tr === "glitch") { rgb = local < 0.3 ? (Math.sin(local * 120) * 18) : 0; }
  const grade = s.bw
    ? "grayscale(1) contrast(1.25) brightness(0.95)"
    : "saturate(0.7) contrast(1.18) brightness(0.92) sepia(0.12)";
  const flashO = s.tr === "flash" ? interpolate(local, [0, 0.3], [1, 0], clamp) : 0;
  // press flash pops
  let pop = 0;
  if (s.fx === "flashes") {
    for (const at of [0.05, 0.45, 0.8]) { const d = local - at; if (d > 0 && d < 0.18) pop = Math.max(pop, 1 - d / 0.18); }
  }
  const frameTop = 430, frameH = 1000;
  const imgStyle: React.CSSProperties = {
    position: "absolute", width: "100%", height: "100%", objectFit: "cover",
    transform: `translate(${px * p}px, ${py * p}px) scale(${sc * extraScale})`, filter: `${grade} blur(${blur}px)`,
  };
  return (
    <AbsoluteFill style={{ opacity: op, transform: `translate(${tx}px, ${ty}px)` }}>
      {/* blurred colour fill behind */}
      <Img src={src} style={{ position: "absolute", width: "100%", height: "100%", objectFit: "cover",
        transform: `scale(${1.3 + 0.05 * p})`, filter: `blur(38px) brightness(0.42) saturate(1.3)` }} />
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(40,0,4,0.55), rgba(0,0,0,0.15) 40%, rgba(0,0,0,0.2) 60%, rgba(40,0,4,0.7))" }} />
      {/* main photo band */}
      <div style={{ position: "absolute", top: frameTop, left: 0, width: 1080, height: frameH, overflow: "hidden",
        boxShadow: "0 30px 80px rgba(0,0,0,0.8)", borderTop: `4px solid ${RED}`, borderBottom: `4px solid ${RED}` }}>
        {rgb !== 0 && <Img src={src} style={{ ...imgStyle, mixBlendMode: "screen", opacity: 0.6,
          transform: `${imgStyle.transform} translateX(${rgb}px)`, filter: `${grade} hue-rotate(160deg)` }} />}
        <Img src={src} style={{ ...imgStyle, transform: `${imgStyle.transform} translateX(${-rgb * 0.5}px)` }} />
        <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0) 50%, rgba(0,0,0,0.55) 100%)" }} />
        {s.fx === "scan" && (() => {
          const y = ((local * 0.55) % 1) * frameH;
          return <>
            <AbsoluteFill style={{ background: "rgba(40,180,255,0.12)", mixBlendMode: "screen" }} />
            <div style={{ position: "absolute", left: 0, right: 0, top: y - 40, height: 80,
              background: "linear-gradient(180deg, rgba(80,220,255,0), rgba(120,240,255,0.55), rgba(80,220,255,0))" }} />
            <div style={{ position: "absolute", left: 40, top: 40, fontFamily: "monospace", fontSize: 30, color: "#9ef",
              letterSpacing: 3 }}>MEDICAL REPORT • AGE TEST</div>
          </>;
        })()}
        {s.fx === "stamp" && (() => {
          const d = t - 27.82;
          if (d < 0) return null;
          const ss = interpolate(d, [0, 0.15], [3, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
          return (
            <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
              <div style={{ transform: `rotate(-12deg) scale(${ss})`, opacity: interpolate(d, [0, 0.08], [0, 0.95], clamp),
                border: `12px solid ${RED}`, borderRadius: 18, padding: "10px 50px", color: RED,
                fontFamily: DEV, fontWeight: 900, fontSize: 170, background: "rgba(255,255,255,0.08)",
                textShadow: "0 0 2px rgba(0,0,0,0.3)" }}>खारिज</div>
            </AbsoluteFill>
          );
        })()}
      </div>
      {/* tag above the photo */}
      {s.tag && (
        <div style={{ position: "absolute", top: frameTop - 72, left: 50, display: "flex", alignItems: "center", gap: 14,
          opacity: interpolate(local, [0.15, 0.4], [0, 1], clamp) }}>
          <div style={{ width: 16, height: 16, borderRadius: 8, background: RED, boxShadow: `0 0 14px ${RED}`,
            opacity: Math.floor(t * 2) % 2 ? 1 : 0.4 }} />
          <span style={{ fontFamily: DEV, fontWeight: 700, fontSize: 38, color: "#f2f2f2", letterSpacing: 2 }}>{s.tag}</span>
        </div>
      )}
      {s.key && <Stamp text={s.key} local={s.keyAt === 0 ? local : t - (s.keyAt ?? t0)} color={s.keyColor} />}
      <AbsoluteFill style={{ background: "#fff", opacity: Math.max(flashO, pop * 0.85) }} />
    </AbsoluteFill>
  );
};

const Insaaf: React.FC<{ t: number }> = ({ t }) => {
  const d = t - 46.6;
  if (d < 0 || t > 48.4) return null;
  const s = interpolate(d, [0, 0.25], [1.8, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
      <AbsoluteFill style={{ background: "rgba(0,0,0,0.35)" }} />
      <div style={{ transform: `scale(${s})`, fontFamily: SERIF, fontWeight: 900, fontSize: 230, color: GOLD,
        textShadow: "0 0 50px rgba(255,190,60,0.8), 0 8px 0 #5a3a00", marginTop: 60 }}>इंसाफ़</div>
    </AbsoluteFill>
  );
};

const EndCard: React.FC<{ t: number; f: number }> = ({ t, f }) => {
  const d = t - 53.5;
  const k = interpolate(d, [0, 0.6], [0, 1], { ...clamp, easing: ease });
  const s = interpolate(d, [0, 0.6, 4.3], [1.6, 1, 0.94], clamp);
  const n = t - 56.08;
  const flick = 0.85 + 0.15 * Math.sin(f * 1.7) * Math.sin(f * 0.37);
  return (
    <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 45%, #4a0006 0%, #1a0003 55%, #090000 100%)" }}>
      <Img src={staticFile("img/Indian-flag_3.jpg")} style={{ position: "absolute", width: "100%", height: "100%", objectFit: "cover",
        opacity: 0.18, filter: "grayscale(0.6) blur(6px)", transform: `scale(${1.2 - 0.05 * k})` }} />
      {/* light sweep */}
      <div style={{ position: "absolute", top: 0, bottom: 0, width: 300, left: -400 + d * 500,
        background: "linear-gradient(90deg, rgba(255,60,60,0), rgba(255,80,80,0.18), rgba(255,60,60,0))", transform: "skewX(-15deg)" }} />
      <div style={{ position: "absolute", top: 610, left: 0, right: 0, textAlign: "center", opacity: k, transform: `scale(${s})` }}>
        <div style={{ fontFamily: SERIF, fontWeight: 900, fontSize: 250, color: RED, lineHeight: 1.1, opacity: flick,
          textShadow: `0 0 40px rgba(229,9,20,0.9), 0 0 120px rgba(229,9,20,0.5), 0 10px 0 #300` }}>प्रहार</div>
        <div style={{ fontFamily: "'Noto Sans', sans-serif", fontWeight: 900, fontSize: 64, color: "#fff", letterSpacing: 38,
          marginTop: 10, marginLeft: 38 }}>PRAHAAR</div>
        <div style={{ width: interpolate(d, [0.4, 1.2], [0, 620], clamp), height: 4, background: RED, margin: "34px auto" }} />
        <div style={{ fontFamily: DEV, fontWeight: 700, fontSize: 46, color: "#ddd" }}>26/11 केस की पूरी कहानी</div>
      </div>
      {n >= 0 && (
        <div style={{ position: "absolute", top: 1290, left: 0, right: 0, textAlign: "center",
          transform: `scale(${interpolate(n, [0, 0.2], [1.5, 1], { ...clamp, easing: Easing.out(Easing.cubic) })})`,
          opacity: interpolate(n, [0, 0.1], [0, 1], clamp) }}>
          <div style={{ fontFamily: "'Noto Sans', sans-serif", fontWeight: 800, fontSize: 40, color: "#fff", letterSpacing: 10 }}>NOW STREAMING ON</div>
          <div style={{ fontFamily: "'Noto Sans', sans-serif", fontWeight: 900, fontSize: 120, color: RED, letterSpacing: 6,
            textShadow: "0 0 30px rgba(229,9,20,0.7)" }}>NETFLIX</div>
        </div>
      )}
    </AbsoluteFill>
  );
};

const Subs: React.FC<{ t: number }> = ({ t }) => {
  const l = LINES.find((x) => t >= x.a - 0.05 && t < x.b + 0.35);
  if (!l) return null;
  const words = l.text.split(" ");
  const span = Math.max(0.3, l.b - l.a);
  return (
    <div style={{ position: "absolute", top: 1475, left: 60, right: 60, textAlign: "center", lineHeight: 1.35 }}>
      {words.map((w, i) => {
        const at = l.a + (i / words.length) * span * 0.92;
        const o = interpolate(t, [at - 0.04, at + 0.1], [0, 1], clamp);
        const y = interpolate(t, [at - 0.04, at + 0.15], [18, 0], clamp);
        const hot = l.hot?.includes(w);
        return (
          <span key={i} style={{ display: "inline-block", marginRight: 16, opacity: o, transform: `translateY(${y}px)`,
            fontFamily: DEV, fontWeight: 800, fontSize: 58, color: hot ? "#111" : "#fff",
            background: hot ? GOLD : "transparent", padding: hot ? "0 12px" : 0, borderRadius: 6,
            textShadow: hot ? "none" : "0 3px 10px rgba(0,0,0,0.9)" }}>{w}</span>
        );
      })}
    </div>
  );
};

export const Prahaar: React.FC = () => {
  const f = useCurrentFrame();
  const t = f / FPS;
  let i = 0;
  while (i + 1 < SHOTS.length && SHOTS[i + 1].t <= t) i++;
  const s = SHOTS[i];
  const t1 = i + 1 < SHOTS.length ? SHOTS[i + 1].t : END;
  return (
    <AbsoluteFill style={{ background: "#0a0002" }}>
      {s.img === "END" ? <EndCard t={t} f={f} /> : <ShotView s={s} t0={s.t} t1={t1} t={t} f={f} />}
      <Insaaf t={t} />
      <Subs t={t} />
      <Vignette />
      <Grain f={f} />
      {/* handle + series tag */}
      <div style={{ position: "absolute", top: 110, left: 50, right: 50, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span style={{ fontFamily: "'Noto Sans', sans-serif", fontWeight: 900, fontSize: 30, color: "#fff", letterSpacing: 6,
          background: RED, padding: "6px 16px" }}>PRAHAAR</span>
        <span style={{ fontFamily: "'Noto Sans', sans-serif", fontWeight: 700, fontSize: 30, color: "rgba(255,255,255,0.85)" }}>@anshul_rathaur47</span>
      </div>
      <Audio src={staticFile("drone.wav")} volume={0.35} />
      <Audio src={staticFile("vo.mp3")} volume={1} />
      {SFX.map((c, k) => (
        <Sequence key={k} from={Math.max(0, Math.round(c.at * FPS))}>
          <Audio src={staticFile(`sfx/${c.f}.wav`)} volume={c.vol * 0.7} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
