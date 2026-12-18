import React, { useEffect, useMemo, useState } from "react";
import { AbsoluteFill, Audio, Img, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";
import { BROKEN_D, Blot, Daisy, Diya, Doodle, HEART_D, Lavender, Leaf, Pen, Petal, Rose, Stem, Tear, Washi, clamp, ease, easeOutBack, lerp, seg } from "./assets";

// "Mere Humsafar" (female version), 1:10–1:40. A static dot-grid notebook page; everything else floats above it:
// handwritten Devanagari lyrics, a fountain pen, flowers, doodles and a zoom that follows the lyrics.
export const FPS = 30;
export const DURATION = 900;
const W = 1080, H = 1920;
const INK = "#1f2b5c", RED = "#b0182f";
const FONT = "Kalam";

// ------------------------------------------------------------------ lyrics (word timings from Whisper, clip-relative)
type Word = { w: string; s: number; e: number; key?: boolean };
type Row = { y: number; size: number; color?: string; words: Word[]; hl?: [number, number][] };
const ROWS: Row[] = [
  { y: 420, size: 84, words: [{ w: "ये", s: 0.5, e: 1.24 }, { w: "इश्क़", s: 1.24, e: 1.72, key: true }, { w: "तुम", s: 1.72, e: 2.24 }, { w: "न", s: 2.24, e: 2.38 }, { w: "करना,", s: 2.38, e: 3.16 }],
    hl: [[10.68, 11.24], [11.24, 11.74], [11.74, 12.28], [12.28, 12.44], [12.44, 13.14]] },
  { y: 530, size: 84, words: [{ w: "ये", s: 3.16, e: 3.76 }, { w: "रोग", s: 3.76, e: 4.26, key: true }, { w: "ही", s: 4.26, e: 4.66 }, { w: "लगा", s: 4.66, e: 5.1 }, { w: "है", s: 5.1, e: 5.6 }],
    hl: [[13.14, 13.78], [13.78, 14.24], [14.24, 14.66], [14.66, 15.1], [15.1, 15.66]] },
  { y: 700, size: 84, words: [{ w: "दफ़न", s: 5.68, e: 6.74, key: true }, { w: "ख़ुद", s: 6.74, e: 7.12 }, { w: "करे", s: 7.12, e: 7.7 }, { w: "है,", s: 7.7, e: 8.14 }],
    hl: [[15.66, 16.7], [16.7, 17.12], [17.12, 17.7], [17.7, 18.14]] },
  { y: 810, size: 84, words: [{ w: "फिर", s: 8.14, e: 8.6 }, { w: "सोग", s: 8.6, e: 9.22, key: true }, { w: "भी", s: 9.22, e: 9.62 }, { w: "मना", s: 9.62, e: 10.2 }, { w: "है", s: 10.2, e: 10.66 }],
    hl: [[18.14, 18.6], [18.6, 19.2], [19.2, 19.66], [19.66, 20.2], [20.2, 20.6]] },
  { y: 1040, size: 100, color: RED, words: [{ w: "फिर", s: 20.62, e: 21.16 }, { w: "सोग", s: 21.16, e: 21.74 }, { w: "भी", s: 21.74, e: 22.56 }, { w: "मना", s: 22.56, e: 23.4 }, { w: "है", s: 23.4, e: 24.3 }] },
  { y: 1250, size: 84, words: [{ w: "आशिक़ों", s: 25.22, e: 27.3 }, { w: "के", s: 27.3, e: 27.5 }, { w: "दिल", s: 27.5, e: 27.88, key: true }, { w: "में", s: 27.88, e: 28.56 }] },
  { y: 1360, size: 84, words: [{ w: "ये", s: 28.56, e: 28.8 }, { w: "आस", s: 28.8, e: 29.28, key: true }, { w: "भी", s: 29.28, e: 29.6 }, { w: "जगाए", s: 29.6, e: 29.95 }] },
];
const CX = 590;                                   // centre line of the writing area (clear of the spiral)
const writeWin = (w: Word): [number, number] => { const d = Math.min(0.55, w.e - w.s); return [w.e - d, w.e]; };

// ------------------------------------------------------------------ layout: measure words with the loaded font
type Laid = { row: number; idx: number; x: number; w: number; y: number; size: number };
function layout(): Laid[][] {
  const c = document.createElement("canvas").getContext("2d")!;
  return ROWS.map((r, ri) => {
    c.font = `700 ${r.size}px ${FONT}`;
    const space = r.size * 0.28;
    const ws = r.words.map((w) => c.measureText(w.w).width);
    const total = ws.reduce((a, b) => a + b, 0) + space * (ws.length - 1);
    let x = CX - total / 2;
    return ws.map((w, i) => { const o = { row: ri, idx: i, x, w, y: r.y, size: r.size }; x += w + space; return o; });
  });
}

// ------------------------------------------------------------------ the camera on the floating layer (bg stays put)
type CamK = [number, number, number, number];     // time, scale, focusY, rotate(deg)
const CAM: CamK[] = [
  [0.0, 1.0, 900, 0], [0.2, 1.0, 900, 0], [1.4, 1.22, 475, 0], [5.4, 1.26, 480, 0], [6.0, 1.22, 755, 0], [10.4, 1.26, 760, 0],
  [11.1, 1.0, 880, 0], [11.6, 1.0, 880, 0], [12.3, 1.12, 500, 0], [15.3, 1.15, 505, 0], [15.9, 1.12, 760, 0], [20.3, 1.15, 765, 0],
  [20.75, 1.16, 1010, -2], [24.9, 1.22, 1015, -1], [25.5, 1.22, 1300, 0], [28.9, 1.27, 1305, 0], [30.0, 1.06, 960, 0],
];
function camAt(t: number) {
  let k = 0; while (k < CAM.length - 2 && t > CAM[k + 1][0]) k++;
  const a = CAM[k], b = CAM[k + 1]; const u = ease((t - a[0]) / Math.max(0.001, b[0] - a[0]));
  return { s: lerp(a[1], b[1], u), fy: lerp(a[2], b[2], u), r: lerp(a[3], b[3], u) };
}
const SCREEN_Y = 820;                              // where the focus sits on screen (above Instagram's caption area)

// ------------------------------------------------------------------ pen: follows the writing, hops between words
type Stroke = { a: number; b: number; x0: number; x1: number; y: number; wig: number };
function penAt(t: number, strokes: Stroke[]): { x: number; y: number; lift: number; show: number } {
  const rest = { x: 930, y: 1580 };
  if (t < strokes[0].a - 0.6) { const k = seg(t, 0, strokes[0].a - 0.6); return { x: lerp(rest.x + 200, strokes[0].x0, k), y: lerp(rest.y, strokes[0].y, k), lift: 40, show: k }; }
  for (let i = 0; i < strokes.length; i++) {
    const s = strokes[i];
    if (t >= s.a && t <= s.b) { const k = (t - s.a) / (s.b - s.a); return { x: lerp(s.x0, s.x1, k), y: s.y + Math.sin(t * 46) * s.wig, lift: 0, show: 1 }; }
    const n = strokes[i + 1];
    if (n && t > s.b && t < n.a) { const k = ease((t - s.b) / (n.a - s.b)); return { x: lerp(s.x1, n.x0, k), y: lerp(s.y, n.y, k), lift: (Math.abs(n.y - s.y) > 20 ? 60 : 26) * Math.sin(Math.PI * k) + 6, show: 1 }; }
  }
  const last = strokes[strokes.length - 1]; const k = seg(t, last.b, last.b + 0.8);
  return { x: lerp(last.x1, rest.x + 160, k), y: lerp(last.y, rest.y - 200, k), lift: 50 * k, show: 1 - k };
}

// ------------------------------------------------------------------ falling petals (screen space)
const PETALS = Array.from({ length: 26 }, (_, i) => { const r = (n: number) => { const x = Math.sin(i * 91.7 + n * 13.3) * 43758.5453; return x - Math.floor(x); };
  return { t0: (i < 14 ? 3.9 : 20.7) + r(1) * (i < 14 ? 7.5 : 4.2), x: 120 + r(2) * 860, sp: 230 + r(3) * 160, sway: 30 + r(4) * 60, rot: r(5) * 360, s: 22 + r(6) * 16, ph: r(7) * 6, c: r(8) < 0.5 ? "#c4223a" : "#a3142a" }; });

const useKalam = () => {
  const [ready, setReady] = useState(false);
  const [handle] = useState(() => delayRender("fonts"));
  useEffect(() => {
    const faces = [
      new FontFace(FONT, `url(${staticFile("Kalam-700-devanagari.woff2")})`, { weight: "700", unicodeRange: "U+0900-097F, U+1CD0-1CF9, U+200C-200D, U+25CC, U+A8E0-A8FF" }),
      new FontFace(FONT, `url(${staticFile("Kalam-700-latin.woff2")})`, { weight: "700", unicodeRange: "U+0000-00FF, U+2000-206F" }),
    ];
    Promise.all(faces.map((f) => f.load())).then((fs) => { fs.forEach((f) => document.fonts.add(f)); return document.fonts.load(`700 84px ${FONT}`, "इश्क़"); })
      .then(() => { setReady(true); continueRender(handle); });
  }, [handle]);
  return ready;
};

export const Notebook: React.FC = () => {
  const frame = useCurrentFrame(); const t = frame / FPS;
  const ready = useKalam();
  const L = useMemo(() => (ready ? layout() : null), [ready]);
  if (!L) return <AbsoluteFill style={{ background: "#000" }} />;
  const at = (ri: number, wi: number) => L[ri][wi];

  // pen strokes: every written word, plus the red doodles of the second pass
  const strokes: Stroke[] = [];
  ROWS.forEach((r, ri) => r.words.forEach((w, wi) => { const [a, b] = writeWin(w); const l = at(ri, wi); strokes.push({ a, b, x0: l.x, x1: l.x + l.w, y: l.y + l.size * 0.05, wig: r.size * 0.12 }); }));
  const ishq = at(0, 1), rog = at(1, 1), dafan = at(2, 0), sog = at(3, 1), sogBig = at(4, 1), dil = at(5, 2), aas = at(6, 1);
  const doodles: { a: number; b: number; x: number; y: number; d: string; color: string; sx: number; sy: number; w: number }[] = [
    { a: 11.24, b: 11.95, x: ishq.x + ishq.w / 2, y: ishq.y - 4, d: "M -1,0.05 C -1.05,-0.9 1.05,-0.95 1.02,0.02 C 1.0,0.85 -0.9,0.95 -1.05,0.1", color: RED, sx: ishq.w * 0.62, sy: ishq.size * 0.62, w: 5 },
    { a: 13.78, b: 14.3, x: rog.x, y: rog.y + rog.size * 0.42, d: "M 0,0 q 0.125,-0.12 0.25,0 t 0.25,0 t 0.25,0 t 0.25,0", color: RED, sx: rog.w, sy: 40, w: 5 },
    { a: 15.66, b: 16.4, x: dafan.x + dafan.w / 2, y: dafan.y - 4, d: "M -1,0.05 C -1.05,-0.9 1.05,-0.95 1.02,0.02 C 1.0,0.85 -0.9,0.95 -1.05,0.1", color: RED, sx: dafan.w * 0.62, sy: dafan.size * 0.62, w: 5 },
    { a: 18.6, b: 19.2, x: sog.x, y: sog.y + sog.size * 0.42, d: "M 0,0 L 1,0 M 0.03,0.18 L 0.97,0.18", color: RED, sx: sog.w, sy: 40, w: 5 },
  ];
  doodles.forEach((d) => strokes.push({ a: d.a, b: d.b, x0: d.x - d.sx * 0.9, x1: d.x + d.sx * 0.9, y: d.y, wig: 6 }));
  strokes.sort((p, q) => p.a - q.a);
  const pen = penAt(t, strokes);

  const cam = camAt(t);
  const layerTf = `translate(${W / 2 + 45}px, ${SCREEN_Y}px) rotate(${cam.r}deg) scale(${cam.s}) translate(${-CX}px, ${-cam.fy}px)`;

  // gentle beat-ish pulse on line starts
  const flashT = [10.68, 20.62, 25.22];
  const flare = Math.max(0, ...flashT.map((f) => 1 - Math.abs(t - f) / 0.35));
  const fade = Math.min(clamp(t / 0.5), clamp((30 - t) / 0.6));
  const roseOpen = seg(t, 1.25, 2.4);
  const droop = seg(t, 3.8, 5.0);

  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <Audio src={staticFile("audio.mp3")} />
      {/* the static notebook */}
      <Img src={staticFile("bg.png")} style={{ position: "absolute", width: W, height: H }} />

      {/* the floating layer: lyrics, flowers, doodles, pen (zooms with the lyrics) */}
      <div style={{ position: "absolute", width: W, height: H, transform: layerTf, transformOrigin: "0 0" }}>
        {/* soft flowers & stationery behind the text */}
        <svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
          {/* washi tape holding a pressed lavender sprig, top left */}
          <g transform={`translate(230 205) rotate(-14) scale(${easeOutBack(seg(t, 0.05, 0.6))})`}>
            <g transform="translate(-10 120) rotate(8)"><Lavender h={230} grow={seg(t, 0.2, 1.4)} /></g>
            <g transform="translate(-2 40) rotate(4)"><Lavender h={190} grow={seg(t, 0.4, 1.6)} /></g>
            <Washi w={200} h={46} color="#f2a6b8" dot="#ffffff" id="w1" />
          </g>
          {/* rose branch, top right: stem draws, leaves grow, roses bloom on "इश्क़", the big one droops on "रोग" */}
          <g transform="translate(905 300)">
            <Stem d="M 120,90 C 60,60 20,0 -10,-90" draw={seg(t, 0.2, 1.1)} w={6} />
            <Stem d="M 60,48 C 30,40 -40,30 -95,-5" draw={seg(t, 0.5, 1.3)} w={5} />
            <g transform="translate(40 30) rotate(-60)"><Leaf s={60} grow={seg(t, 0.8, 1.3)} id="l1" /></g>
            <g transform="translate(18 -20) rotate(30)"><Leaf s={52} grow={seg(t, 0.9, 1.4)} id="l2" /></g>
            <g transform="translate(-40 18) rotate(-100)"><Leaf s={46} grow={seg(t, 1.0, 1.5)} id="l3" /></g>
            <g transform={`translate(-10 -95) rotate(${-10 + 34 * droop}) translate(0 ${10 * droop})`}><Rose s={62 * (1 - 0.12 * droop)} bloom={roseOpen * (1 - 0.25 * droop)} id="r1" /></g>
            <g transform="translate(-100 -8) rotate(20)"><Rose s={36} bloom={seg(t, 1.6, 2.6)} id="r2" hue="pink" /></g>
          </g>
          {/* dried petals settle by the margin on "दफ़न" */}
          {[0, 1, 2, 3, 4].map((k) => { const a = 5.75 + k * 0.18; const u = seg(t, a, a + 0.9); if (u <= 0) return null;
            return <g key={"dp" + k} transform={`translate(${175 + k * 22} ${lerp(600, 735 + (k % 2) * 18, u)}) rotate(${k * 47 + u * 90})`} opacity={0.9}><Petal s={30} c={k % 2 ? "#8a2a2a" : "#6a1a1a"} /></g>; })}
          {/* ink blots under "सोग" (first pass) and the big line */}
          {[[sog.x + sog.w * 0.4, sog.y + 70, 9.0, 0], [sog.x + sog.w * 0.75, sog.y + 90, 9.4, 1], [sogBig.x + sogBig.w * 0.3, sogBig.y + 90, 22.2, 2], [sogBig.x + sogBig.w * 0.75, sogBig.y + 110, 22.8, 3]].map(([x, y, a, sd]) => {
            const u = seg(t, a + 0.45, a + 0.75); return u > 0 ? <g key={"bl" + sd} transform={`translate(${x} ${y}) scale(${u})`}><Blot s={14} seed={sd * 2.3} /></g> : null; })}
          {/* daisies growing at the bottom for the last lines; diya lights on "आस" */}
          <g transform="translate(250 1560)">
            <Stem d="M 0,120 C 5,60 -10,20 0,-20" draw={seg(t, 25.3, 26.2)} />
            <Stem d="M 40,120 C 50,70 70,30 80,10" draw={seg(t, 25.5, 26.4)} />
            <Stem d="M -30,120 C -40,80 -70,50 -80,30" draw={seg(t, 25.7, 26.6)} />
            <g transform="translate(0 -20)"><Daisy s={46} bloom={seg(t, 26.1, 26.8)} id="d1" /></g>
            <g transform="translate(80 10)"><Daisy s={38} bloom={seg(t, 26.4, 27.1)} id="d2" /></g>
            <g transform="translate(-80 30)"><Daisy s={34} bloom={seg(t, 26.7, 27.4)} id="d3" /></g>
            <g transform="translate(36 70) rotate(40)"><Leaf s={44} grow={seg(t, 26.0, 26.6)} id="l4" /></g>
          </g>
          {/* a bouquet of dried roses tied with twine, bottom right (a sticker that pops in) */}
          <g transform={`translate(860 1520) rotate(-18) scale(${easeOutBack(seg(t, 0.5, 1.1))})`}>
            {[-26, 0, 24].map((a, k) => <path key={"bs" + k} d={`M 0,150 L ${Math.sin(a * Math.PI / 180) * 170},-20`} stroke="#5a6a3a" strokeWidth={5} strokeLinecap="round" />)}
            <g transform="translate(-70 -10) rotate(-30)"><Leaf s={52} grow={1} id="bl1" color="#6a7a4a" /></g>
            <g transform="translate(70 0) rotate(35)"><Leaf s={48} grow={1} id="bl2" color="#6a7a4a" /></g>
            <g transform="translate(-75 -10)"><Rose s={38} bloom={0.85} id="br1" hue="dried" /></g>
            <g transform="translate(0 -30)"><Rose s={44} bloom={0.9} id="br2" hue="dried" /></g>
            <g transform="translate(70 -8)"><Rose s={36} bloom={0.8} id="br3" hue="dried" /></g>
            <path d="M -22,92 q 22,14 44,0 M -4,96 q -40,-22 -46,6 q 20,14 46,-6 M 4,96 q 40,-22 46,6 q -20,14 -46,-6 M -2,98 l -18,46 M 2,98 l 20,44" stroke="#b08850" strokeWidth={5} fill="none" strokeLinecap="round" />
          </g>
          <g transform={`translate(${aas.x + aas.w + 150} ${aas.y + 140}) scale(${easeOutBack(seg(t, 28.2, 28.8))})`}><Diya s={52} lit={seg(t, 28.85, 29.3)} t={t} /></g>
        </svg>

        {/* highlighter swipes for the second pass (behind the ink) */}
        {ROWS.map((r, ri) => (r.hl ?? []).map(([a, b], wi) => { const u = seg(t, a, Math.min(b, a + 0.45)); if (u <= 0) return null; const l = at(ri, wi);
          return <div key={`hl${ri}_${wi}`} style={{ position: "absolute", left: l.x - 6, top: l.y - l.size * 0.42, width: (l.w + 12) * u, height: l.size * 0.62, background: "rgba(255,214,64,0.5)", mixBlendMode: "multiply", borderRadius: 6, transform: "skewX(-8deg) rotate(-1deg)" }} />; }))}

        {/* the handwriting: each word revealed left to right with a soft ink edge */}
        {ROWS.map((r, ri) => r.words.map((w, wi) => {
          const [a, b] = writeWin(w); const p = clamp((t - a) / (b - a)); if (p <= 0) return null; const l = at(ri, wi);
          const col = w.key ? RED : r.color ?? INK; const edge = p * 112 - 6;
          // the first block fades back a little when the big line arrives
          const dim = ri < 4 ? 1 - 0.35 * seg(t, 20.6, 21.2) : 1;
          return <div key={`w${ri}_${wi}`} style={{ position: "absolute", left: l.x - 4, top: l.y - l.size * 0.78, fontFamily: FONT, fontWeight: 700, fontSize: l.size, lineHeight: 1.3, color: col, whiteSpace: "nowrap", opacity: dim,
            textShadow: `0 0 1px ${col}, 0 1px 0 rgba(0,0,0,0.12)`, WebkitMaskImage: `linear-gradient(90deg, #000 ${edge}%, transparent ${edge + 8}%)`, maskImage: `linear-gradient(90deg, #000 ${edge}%, transparent ${edge + 8}%)`, padding: "0 4px" }}>{w.w}</div>;
        }))}

        <svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
          {/* red pen doodles of the second pass */}
          {doodles.map((d, k) => <g key={"dd" + k} transform={`translate(${d.x} ${d.y}) scale(${d.sx} ${d.sy})`}><Doodle d={d.d} draw={seg(t, d.a, d.b)} color={d.color} w={d.w / Math.min(d.sx, d.sy) * 1.0} /></g>)}
          {/* a heart pops above "इश्क़" on the first pass; a broken heart beside the big "सोग" line; a heart over "दिल" */}
          <g transform={`translate(${ishq.x + ishq.w / 2} ${ishq.y - 105}) scale(${0.7 * easeOutBack(seg(t, 1.5, 1.9))})`}><Doodle d={HEART_D} draw={seg(t, 1.5, 2.1)} color={RED} w={6} /></g>
          <g transform={`translate(${sogBig.x + sogBig.w / 2} ${sogBig.y - 130}) scale(1.1)`}><Doodle d={BROKEN_D} draw={seg(t, 21.3, 22.1)} color={RED} w={6} /></g>
          <g transform={`translate(${dil.x + dil.w / 2} ${dil.y - 100}) scale(${0.8 * (1 + 0.08 * Math.sin(t * 9))})`} opacity={seg(t, 27.5, 27.8)}><path d={HEART_D} fill={RED} /></g>
          {/* tears fall from "सोग" */}
          {[[sog.x + sog.w * 0.4, sog.y, 9.0], [sog.x + sog.w * 0.75, sog.y, 9.4], [sogBig.x + sogBig.w * 0.3, sogBig.y, 22.2], [sogBig.x + sogBig.w * 0.75, sogBig.y, 22.8]].map(([x, y, a], k) => {
            const u = (t - a) / 0.7; if (u < 0 || u > 1) return null; return <g key={"tr" + k} transform={`translate(${x} ${y + 10 + u * u * 70}) scale(${0.6 + 0.4 * Math.min(1, u * 3)})`}><Tear s={24} /></g>; })}
          {/* sparkles round the diya */}
          {t > 28.9 ? Array.from({ length: 8 }, (_, k) => { const a = k * 0.785 + t * 0.6; const r = 95 + 20 * Math.sin(t * 3 + k); const o = 0.5 + 0.5 * Math.sin(t * 7 + k * 2);
            return <path key={"sp" + k} d="M0,-9 L2,-2 L9,0 L2,2 L0,9 L-2,2 L-9,0 L-2,-2 Z" fill="#f4c040" opacity={o * seg(t, 28.9, 29.3)} transform={`translate(${aas.x + aas.w + 178 + Math.cos(a) * r} ${aas.y + 100 + Math.sin(a) * r * 0.7})`} />; }) : null}
          {/* the fountain pen */}
          <g transform={`translate(${pen.x} ${pen.y - pen.lift}) scale(0.72)`} opacity={pen.show}><Pen /></g>
        </svg>
      </div>

      {/* screen-space: falling rose petals, warm light leak, dust */}
      <svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0 }}>
        {PETALS.map((p, i) => { const a = t - p.t0; if (a < 0) return null; const y = -60 + a * p.sp; if (y > H + 60) return null;
          return <g key={"pt" + i} transform={`translate(${p.x + Math.sin(a * 1.6 + p.ph) * p.sway} ${y}) rotate(${p.rot + a * 80}) scale(1 ${0.6 + 0.4 * Math.abs(Math.sin(a * 2 + p.ph))})`}><Petal s={p.s} c={p.c} /></g>; })}
        {Array.from({ length: 18 }, (_, i) => { const x = (i * 211 + t * (8 + (i % 5) * 3)) % W; const y = (i * 347 + Math.sin(t * 0.4 + i) * 60 + 900) % H; return <circle key={"ds" + i} cx={x} cy={y} r={1.5 + (i % 3)} fill="#fff6d8" opacity={0.25 + 0.2 * Math.sin(t * 2 + i)} />; })}
      </svg>
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 70% 45% at ${30 + 40 * Math.sin(t * 0.21)}% ${18 + 10 * Math.sin(t * 0.13)}%, rgba(255,196,120,0.22), rgba(255,196,120,0) 70%)`, mixBlendMode: "screen" }} />
      <AbsoluteFill style={{ background: "rgba(255,240,215,1)", opacity: flare * 0.28 }} />
      <AbsoluteFill style={{ background: "#000", opacity: 1 - fade }} />
    </AbsoluteFill>
  );
};
