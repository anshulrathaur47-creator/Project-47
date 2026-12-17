// Map-ranking engine: satellite map of India, neon border, "NO.X" cards, zoom into the state,
// red lifted state, our own 3D character rising out of it and a green % count-up.
// Everything is driven by public/plan.json + public/geo.json (built by tools/prep_map.py).
import React from "react";
import { AbsoluteFill, Img, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";
import geoRaw from "../public/geo.json";
import planRaw from "../public/plan.json";
import { CHARS, POSES } from "./Busts";

type St = { d: string; bbox: [number, number, number, number]; c: [number, number] };
const geo = geoRaw as unknown as { W: number; H: number; india: string; states: Record<string, St> };
type Rank = { n: number; state: string; char: string; tCard: number; tName: number; tNum: number; tLock: number; value: number; dec: number; tReveal?: number; suspense?: string; winner?: boolean };
const plan = planRaw as unknown as {
  duration: number; handle: string; unit: string;
  hook: { state: string; tQ: number; q: string; tX: number; x: string };
  intro: { host: string; tHost: number; brand: string[]; tSource: number; source: string[]; tTitle: number; title: string[]; tEnd: number };
  ranks: Rank[];
  outro: { t: number; states: string[]; chars: string[]; tLight: number; tCount: number; big: string; label: string; tEnd: number };
};

const FPS = 30;
export const DURATION = Math.round(plan.duration * FPS);
const SW = 1080, SH = 1920;

// ---------------------------------------------------------------- helpers
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const eio = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const eout = (k: number) => 1 - Math.pow(1 - k, 3);
const back = (k: number) => { const c1 = 1.9, c3 = c1 + 1; return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2); };
const bustSrc = (id: string, pose: (typeof POSES)[number]) => {
  const i = CHARS.findIndex((c) => c.id === id) * POSES.length + POSES.indexOf(pose);
  return staticFile(`busts/element-${String(i).padStart(2, "0")}.png`);
};

// ---------------------------------------------------------------- camera
type Cam = { cx: number; cy: number; z: number };
const WIDE: Cam = { cx: 1141, cy: 1150, z: 0.9 };
const fitBox = (b: [number, number, number, number], wk = 0.66, hk = 0.34, maxZ = 13): Cam => {
  const bw = b[2] - b[0], bh = b[3] - b[1];
  const z = Math.min((SW * wk) / bw, (SH * hk) / bh, maxZ);
  return { cx: (b[0] + b[2]) / 2, cy: (b[1] + b[3]) / 2 + 70 / z, z };
};
const stateCam = (name: string) => fitBox(geo.states[name].bbox);
const unionBox = (names: string[]) => {
  const bs = names.map((n) => geo.states[n].bbox);
  return [Math.min(...bs.map((b) => b[0])), Math.min(...bs.map((b) => b[1])), Math.max(...bs.map((b) => b[2])), Math.max(...bs.map((b) => b[3]))] as [number, number, number, number];
};
const drift = (c: Cam, k: number): Cam => ({ ...c, z: c.z * k });

type Key = [number, Cam];
const KEYS: Key[] = (() => {
  const k: Key[] = [[0, drift(WIDE, 0.96)], [plan.intro.tHost, WIDE], [plan.intro.tEnd, drift(WIDE, 1.04)]];
  let prev: Cam = drift(WIDE, 1.04);
  for (const r of plan.ranks) {
    const sc = stateCam(r.state);
    k.push([r.tCard - 0.04, prev]);
    k.push([r.tCard + 0.32, drift(WIDE, 1.0)]);
    k.push([r.tName - 0.32, drift(WIDE, 1.03)]);
    k.push([r.tName + 0.18, sc]);
    if (r.tReveal) { k.push([r.tReveal - 0.05, drift(sc, 1.04)]); k.push([r.tReveal + 0.12, drift(sc, 1.12)]); }
    const end = drift(sc, r.tReveal ? 1.18 : 1.08);
    prev = end;
    const next = plan.ranks[plan.ranks.indexOf(r) + 1];
    k.push([(next ? next.tCard : plan.outro.t) - 0.05, end]);
  }
  const ne = fitBox(unionBox(plan.outro.states), 0.78, 0.4, 8);
  k.push([plan.outro.t + 0.45, ne]);
  k.push([plan.outro.tEnd, drift(ne, 1.06)]);
  k.push([plan.outro.tEnd + 0.7, drift(WIDE, 0.96)]);
  k.push([plan.duration + 1, drift(WIDE, 0.96)]);
  return k;
})();
const camAt = (t: number): Cam => {
  let i = 0;
  while (i < KEYS.length - 2 && KEYS[i + 1][0] <= t) i++;
  const [ta, a] = KEYS[i], [tb, b] = KEYS[i + 1];
  const fast = Math.abs(Math.log(b.z / a.z)) > 0.25 || Math.hypot(b.cx - a.cx, b.cy - a.cy) > 60;
  const k = clamp((t - ta) / Math.max(0.001, tb - ta));
  const e = fast ? eio(k) : k;
  return { cx: lerp(a.cx, b.cx, e), cy: lerp(a.cy, b.cy, e), z: Math.exp(lerp(Math.log(a.z), Math.log(b.z), e)) };
};

// ---------------------------------------------------------------- phases
type Phase =
  | { kind: "hook" } | { kind: "intro" }
  | { kind: "card"; r: Rank; i: number } | { kind: "state"; r: Rank; i: number }
  | { kind: "outro" };
const phaseAt = (t: number): Phase => {
  if (t < plan.intro.tHost) return { kind: "hook" };
  if (t < plan.ranks[0].tCard) return { kind: "intro" };
  if (t >= plan.outro.t) return { kind: "outro" };
  let i = plan.ranks.length - 1;
  while (i > 0 && plan.ranks[i].tCard > t) i--;
  const r = plan.ranks[i];
  return t < r.tName - 0.3 ? { kind: "card", r, i } : { kind: "state", r, i };
};

// ---------------------------------------------------------------- fonts
const useFonts = () => {
  const [h] = React.useState(() => delayRender("fonts"));
  React.useEffect(() => {
    const fs = [new FontFace("Anton", `url(${staticFile("Anton-Regular.ttf")})`), new FontFace("PoppinsB", `url(${staticFile("Poppins-Black.ttf")})`), new FontFace("PoppinsS", `url(${staticFile("Poppins-Bold.ttf")})`)];
    Promise.all(fs.map((f) => f.load())).then((l) => { l.forEach((f) => document.fonts.add(f)); continueRender(h); });
  }, [h]);
};

// ---------------------------------------------------------------- text bits
const anton = (size: number, color = "#fff"): React.CSSProperties => ({ fontFamily: "Anton", fontSize: size, color, lineHeight: 1, letterSpacing: 1, textAlign: "center", whiteSpace: "nowrap" });
const hardShadow = "0 6px 0 rgba(0,0,0,0.55), 0 10px 30px rgba(0,0,0,0.6)";
const Center: React.FC<{ y: number; children: React.ReactNode; s?: number; o?: number; rot?: number; blur?: number }> = ({ y, children, s = 1, o = 1, rot = 0, blur = 0 }) => (
  <div style={{ position: "absolute", left: 0, width: SW, top: y, display: "flex", justifyContent: "center", transform: `translateY(-50%) scale(${s}) rotate(${rot}deg)`, opacity: o, filter: blur ? `blur(${blur}px)` : undefined }}>{children}</div>
);
const slam = (t: number, t0: number) => { const k = seg(t, t0, t0 + 0.16); return { s: lerp(2.1, 1, eout(k)) * (1 + 0.04 * seg(t, t0 + 0.16, t0 + 2)), o: k, blur: (1 - k) * 10 }; };

// ---------------------------------------------------------------- main
export const MapRank: React.FC = () => {
  useFonts();
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const cam = camAt(t);
  const camPrev = camAt(t - 1 / FPS);
  const ph = phaseAt(t);

  // motion blur from camera speed
  const speed = Math.hypot(cam.cx - camPrev.cx, cam.cy - camPrev.cy) * cam.z + Math.abs(Math.log(cam.z / camPrev.z)) * 900;
  const mblur = clamp(speed / 14, 0, 14);
  // handheld shake while a character is on screen, big hit on "galat" / reveal
  const hand = ph.kind === "state" || ph.kind === "intro" ? 1 : 0.3;
  const hitT = [plan.hook.tX, ...plan.ranks.filter((r) => r.tReveal).map((r) => r.tReveal!), plan.outro.tCount];
  const hit = Math.max(0, ...hitT.map((h) => (t >= h ? Math.exp(-(t - h) * 9) : 0)));
  const shx = (Math.sin(t * 7.3) * 4 + Math.sin(t * 13.1) * 2) * hand + Math.sin(t * 90) * 18 * hit;
  const shy = (Math.cos(t * 6.1) * 4 + Math.sin(t * 11.7) * 2) * hand + Math.cos(t * 83) * 14 * hit;

  const vw = SW / cam.z, vh = SH / cam.z;
  const vb = `${cam.cx - vw / 2} ${cam.cy - vh / 2} ${vw} ${vh}`;
  const px = (n: number) => n / cam.z; // screen px -> world units
  const toScreen = (x: number, y: number) => [(x - cam.cx) * cam.z + SW / 2, (y - cam.cy) * cam.z + SH / 2];

  // which states are red right now
  const red: { name: string; o: number; dim?: boolean }[] = [];
  const blink = (t0: number) => (Math.floor((t - t0) / 0.12) % 2 === 0 ? 1 : 0.25);
  if (ph.kind === "hook" && t >= plan.hook.tQ) red.push({ name: plan.hook.state, o: t < plan.hook.tQ + 0.7 ? blink(plan.hook.tQ) : 1 });
  if (ph.kind === "intro" && t >= plan.intro.tTitle + 0.4) {
    plan.ranks.forEach((r, i) => { const t0 = plan.intro.tTitle + 0.45 + i * 0.26; if (t >= t0 && t < plan.intro.tEnd - 0.1) red.push({ name: r.state, o: 1 }); });
  }
  if (ph.kind === "card" || ph.kind === "state") {
    plan.ranks.slice(0, ph.i).forEach((r) => red.push({ name: r.state, o: 0.55, dim: true }));
    const hidden = ph.r.tReveal && t < ph.r.tReveal;
    if (ph.kind === "card") red.push({ name: ph.r.state, o: blink(ph.r.tCard) });
    else if (!hidden) red.push({ name: ph.r.state, o: 1 });
  }
  if (ph.kind === "outro") plan.outro.states.forEach((n, i) => { if (t >= plan.outro.tLight + i * 0.22) red.push({ name: n, o: 1 }); });
  const focus = ph.kind === "state" ? ph.r : null;
  const silhouette = focus && focus.tReveal && t < focus.tReveal ? focus.state : null;

  // character cut-out (state phase, intro host)
  let chr: null | { id: string; pose: (typeof POSES)[number]; clip: string; cx: number; bottom: number; w: number; rise: number } = null;
  if (focus) {
    const st = geo.states[focus.state];
    const b = st.bbox, sw = (b[2] - b[0]) * cam.z;
    const w = clamp(sw * 1.0, 540, 660);
    const [sx, sy] = toScreen(st.c[0], st.c[1]);
    const tIn = (focus.tReveal ?? focus.tName) + 0.25;
    const pose = focus.tReveal && t < focus.tReveal + 1.0 ? "shock" : t >= focus.tLock ? "proud" : "calm";
    if (t >= tIn) chr = { id: focus.char, pose, clip: st.d, cx: clamp(sx, 330, 750), bottom: Math.max(sy + 260, 1150), w, rise: back(seg(t, tIn, tIn + 0.45)) };
  }
  if (ph.kind === "intro") {
    const out = seg(t, plan.intro.tTitle - 0.1, plan.intro.tTitle + 0.35);
    const pose = t < plan.intro.tSource ? "proud" : "calm";
    chr = { id: plan.intro.host, pose, clip: "", cx: 540, bottom: 1330, w: 600, rise: back(seg(t, plan.intro.tHost, plan.intro.tHost + 0.5)) * (1 - eio(out)) };
  }

  return (
    <AbsoluteFill style={{ background: "#020418", overflow: "hidden" }}>
      <AbsoluteFill style={{ transform: `translate(${shx}px, ${shy}px) scale(1.03)`, filter: mblur > 0.4 ? `blur(${mblur}px)` : undefined }}>
        <svg width={SW} height={SH} viewBox={vb} style={{ position: "absolute", inset: 0 }}>
          <defs>
            <filter id="glow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation={px(9)} /></filter>
            <linearGradient id="fadeG" x1="0" y1="0" x2="0" y2="1"><stop offset="0.68" stopColor="#fff" /><stop offset="0.97" stopColor="#000" /></linearGradient>
            <filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation={px(14)} /></filter>
            {chr ? (
              <clipPath id="cclip" clipPathUnits="userSpaceOnUse">
                <path d={chr.clip} />
                <rect x={cam.cx - vw} y={cam.cy - vh} width={vw * 2} height={cam.cy + (chr.bottom - ((chr.w * 1100) / 900) * 0.36 - SH / 2) / cam.z - (cam.cy - vh)} />
              </clipPath>
            ) : null}
          </defs>
          <image href={staticFile("map.jpg")} x={0} y={0} width={geo.W} height={geo.H} preserveAspectRatio="none" />
          {/* neon border of India */}
          <path d={geo.india} fill="none" stroke="#1f8cff" strokeWidth={px(16)} filter="url(#glow)" opacity={0.95} />
          <path d={geo.india} fill="none" stroke="#7fd0ff" strokeWidth={px(3.2)} strokeLinejoin="round" />
          {/* red states */}
          {red.map(({ name, o, dim }) => {
            const st = geo.states[name];
            const lift = !dim && focus && focus.state === name ? 1 : 0;
            const sc = 1 + 0.03 * lift;
            const tr = `translate(${st.c[0]} ${st.c[1]}) scale(${sc}) translate(${-st.c[0]} ${-st.c[1]})`;
            return (
              <g key={name} opacity={o} transform={tr}>
                {lift ? <path d={st.d} fill="#000" opacity={0.6} transform={`translate(${px(10)} ${px(16)})`} filter="url(#soft)" /> : null}
                <path d={st.d} fill={dim ? "#8a0d10" : "#c8090c"} stroke="#ffffff" strokeWidth={px(dim ? 1.6 : 3.4)} strokeLinejoin="round" />
              </g>
            );
          })}
          {silhouette ? (() => { const st = geo.states[silhouette]; return (
            <g>
              <path d={st.d} fill="#000" opacity={0.6} transform={`translate(${px(10)} ${px(16)})`} filter="url(#soft)" />
              <path d={st.d} fill="#0b0b14" stroke="#ffffff" strokeWidth={px(3.4)} strokeLinejoin="round" />
            </g>); })() : null}
          {/* character, clipped by the state (or India) below its chest */}
          {chr ? (() => {
            const h = (chr.w * 1100) / 900;
            const top = chr.bottom - h + (1 - chr.rise) * h * 0.75;
            const wx = cam.cx + (chr.cx - chr.w / 2 - SW / 2) / cam.z;
            const wy = cam.cy + (top - SH / 2) / cam.z;
            return (
              <g clipPath={chr.clip ? "url(#cclip)" : undefined} opacity={clamp(chr.rise * 1.5)}>
                <mask id="fadeM" maskUnits="userSpaceOnUse" x={wx} y={wy} width={chr.w / cam.z} height={h / cam.z}><rect x={wx} y={wy} width={chr.w / cam.z} height={h / cam.z} fill="url(#fadeG)" /></mask>
                <image href={bustSrc(chr.id, chr.pose)} x={wx} y={wy} width={chr.w / cam.z} height={h / cam.z} mask="url(#fadeM)" />
              </g>
            );
          })() : null}
        </svg>
      </AbsoluteFill>

      {/* vignette */}
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 45%, rgba(0,0,10,0.55) 100%)", pointerEvents: "none" }} />

      <Overlay t={t} ph={ph} chr={chr} />

      <div style={{ position: "absolute", top: 1585, width: SW, textAlign: "center", fontFamily: "PoppinsS", fontSize: 30, color: "rgba(255,255,255,0.62)", textShadow: "0 2px 6px rgba(0,0,0,0.6)" }}>{plan.handle}</div>
      {/* loop-friendly fade at the very end */}
      <AbsoluteFill style={{ background: "#000", opacity: seg(t, plan.duration - 0.35, plan.duration) }} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- overlay texts
const Overlay: React.FC<{ t: number; ph: Phase; chr: { cx: number; bottom: number; w: number } | null }> = ({ t, ph }) => {
  const els: React.ReactNode[] = [];
  if (ph.kind === "hook") {
    if (t >= plan.hook.tQ && t < plan.hook.tX) { const s = slam(t, plan.hook.tQ); els.push(<Center key="q" y={330} s={s.s} o={s.o} blur={s.blur}><div style={{ ...anton(118), textShadow: hardShadow }}>{plan.hook.q}</div></Center>); }
    if (t >= plan.hook.tX) {
      const s = slam(t, plan.hook.tX);
      els.push(<Center key="x" y={330} s={s.s} o={s.o} blur={s.blur} rot={-4}><div style={{ ...anton(190, "#ff2b2b"), WebkitTextStroke: "6px #fff", paintOrder: "stroke", textShadow: hardShadow }}>{plan.hook.x}</div></Center>);
      // big red cross over Kerala (screen space near the state)
      const k = eout(seg(t, plan.hook.tX, plan.hook.tX + 0.15));
      const st = geo.states[plan.hook.state];
      const [sx, sy] = [(st.c[0] - camAt(t).cx) * camAt(t).z + SW / 2, (st.c[1] - camAt(t).cy) * camAt(t).z + SH / 2];
      els.push(<div key="cr" style={{ position: "absolute", left: sx - 110, top: sy - 110, width: 220, height: 220, transform: `scale(${lerp(2.4, 1, k)})`, opacity: k }}>
        {[45, -45].map((a) => <div key={a} style={{ position: "absolute", left: -10, top: 90, width: 240, height: 40, background: "#ff1f1f", border: "5px solid #fff", borderRadius: 10, transform: `rotate(${a}deg)`, boxShadow: "0 6px 20px rgba(0,0,0,0.6)" }} />)}
      </div>);
    }
    if (t >= plan.hook.tQ && t < plan.hook.tX) {
      const st = geo.states[plan.hook.state]; const c = camAt(t);
      const [sx, sy] = [(st.c[0] - c.cx) * c.z + SW / 2, (st.c[1] - c.cy) * c.z + SH / 2];
      const k = back(seg(t, plan.hook.tQ + 0.2, plan.hook.tQ + 0.55));
      els.push(<div key="qm" style={{ position: "absolute", left: sx + 40, top: sy - 190, ...anton(150, "#ffd23a"), transform: `scale(${k}) rotate(${Math.sin(t * 6) * 8}deg)`, textShadow: hardShadow }}>?</div>);
    }
  }
  if (ph.kind === "intro") {
    const I = plan.intro;
    if (t < I.tSource) {
      const k = back(seg(t, I.tHost + 0.2, I.tHost + 0.6));
      els.push(<Center key="b" y={330} s={k} o={clamp(k)}>
        <div style={{ display: "flex", alignItems: "center", gap: 18, background: "rgba(5,8,30,0.82)", border: "3px solid #3fa9ff", borderRadius: 26, padding: "20px 38px", boxShadow: "0 0 40px rgba(63,169,255,0.55)" }}>
          <span style={{ ...anton(96, "#ffd23a") }}>{I.brand[0]}</span><span style={{ ...anton(96) }}>{I.brand[1]}</span>
        </div></Center>);
    } else if (t < I.tTitle) {
      const k = back(seg(t, I.tSource, I.tSource + 0.4));
      els.push(<Center key="s" y={330} s={k} o={clamp(k)}>
        <div style={{ background: "rgba(255,255,255,0.94)", borderRadius: 24, padding: "22px 40px", display: "flex", alignItems: "center", gap: 26, boxShadow: "0 14px 40px rgba(0,0,0,0.5)" }}>
          <div style={{ width: 82, height: 100, background: "#1f5fae", borderRadius: 10, position: "relative" }}>{[0, 1, 2, 3].map((i) => <div key={i} style={{ position: "absolute", left: 14, top: 18 + i * 18, width: i === 3 ? 34 : 54, height: 7, background: "#fff", borderRadius: 4 }} />)}</div>
          <div><div style={{ fontFamily: "PoppinsB", fontSize: 50, color: "#0b1030", lineHeight: 1.05 }}>{I.source[0]}</div><div style={{ fontFamily: "PoppinsS", fontSize: 34, color: "#3a4060" }}>{I.source[1]}</div></div>
        </div></Center>);
    } else {
      I.title.forEach((line, i) => {
        const t0 = I.tTitle + 0.15 + i * 0.22; const s = slam(t, t0); const out = seg(t, I.tEnd - 0.35, I.tEnd);
        els.push(<Center key={"t" + i} y={260 + i * 150} s={s.s} o={s.o * (1 - out)} blur={s.blur}><div style={{ ...anton(i === 0 ? 170 : 120, i === 0 ? "#ffd23a" : "#fff"), textShadow: hardShadow }}>{line}</div></Center>);
      });
    }
  }
  if (ph.kind === "card") {
    const s = slam(t, ph.r.tCard + 0.08);
    els.push(<Center key="c" y={560} s={s.s} o={s.o} blur={s.blur}><div style={{ ...anton(ph.r.n === 1 ? 230 : 200, ph.r.n === 1 ? "#ffd23a" : "#fff"), textShadow: hardShadow }}>NO.{String(ph.r.n).padStart(2, "0")}</div></Center>);
  }
  if (ph.kind === "state") {
    const r = ph.r;
    const tShow = r.tReveal ?? r.tName;
    // state name + rank chip
    if (r.suspense && t < r.tReveal!) {
      const s = slam(t, r.tName + 0.1);
      els.push(<Center key="sus" y={300} s={s.s} o={s.o} blur={s.blur}><div style={{ ...anton(84), textShadow: hardShadow }}>{r.suspense}</div></Center>);
      els.push(<Center key="q" y={820} s={back(seg(t, r.tName + 0.3, r.tName + 0.7))}><div style={{ ...anton(260, "#ffd23a"), textShadow: hardShadow, transform: `rotate(${Math.sin(t * 5) * 6}deg)` }}>?</div></Center>);
    } else {
      const s = slam(t, tShow + 0.05);
      els.push(<Center key="chip" y={190} s={s.s} o={s.o}><div style={{ ...anton(58, "#0b0b14"), background: r.winner ? "#ffd23a" : "#fff", borderRadius: 14, padding: "8px 22px" }}>NO.{String(r.n).padStart(2, "0")}</div></Center>);
      els.push(<Center key="nm" y={315} s={s.s} o={s.o} blur={s.blur}><div style={{ ...anton(r.state.length > 12 ? 104 : 126), textShadow: hardShadow }}>{r.state.toUpperCase()}</div></Center>);
    }
    // % count-up
    if (t >= r.tNum - 0.1) {
      const k = eout(seg(t, r.tNum, r.tLock));
      const v = (r.value * k).toFixed(r.dec);
      const pop = t >= r.tLock ? 1 + 0.25 * Math.exp(-(t - r.tLock) * 8) : 1;
      els.push(<div key="pct" style={{ position: "absolute", left: 0, width: SW, top: 1290, display: "flex", justifyContent: "center", transform: `scale(${pop * back(seg(t, r.tNum - 0.1, r.tNum + 0.2))})` }}>
        <div style={{ ...anton(190, "#3dff3d"), WebkitTextStroke: "10px #04140a", paintOrder: "stroke", textShadow: "0 10px 30px rgba(0,0,0,0.75)" }}>{v}{plan.unit}</div>
      </div>);
      if (t >= r.tLock) els.push(<Center key="lit" y={1515} o={seg(t, r.tLock, r.tLock + 0.25)}><div style={{ fontFamily: "PoppinsB", fontSize: 40, color: "#fff", letterSpacing: 4, textShadow: hardShadow }}>LITERACY RATE</div></Center>);
    }
    if (r.winner && t >= r.tLock) els.push(<Confetti key="cf" t={t - r.tLock} />);
  }
  if (ph.kind === "outro") {
    const O = plan.outro;
    const out = seg(t, O.tEnd, O.tEnd + 0.4);
    if (t >= O.tCount) {
      const s = slam(t, O.tCount);
      els.push(<Center key="big" y={300} s={s.s} o={s.o * (1 - out)} blur={s.blur}><div style={{ ...anton(220, "#ffd23a"), textShadow: hardShadow }}>{O.big}</div></Center>);
      els.push(<Center key="lb" y={450} s={s.s} o={s.o * (1 - out)}><div style={{ ...anton(84), textShadow: hardShadow }}>{O.label}</div></Center>);
    }
    O.chars.forEach((id, i) => {
      const t0 = O.tLight + i * 0.22; const k = back(seg(t, t0, t0 + 0.35));
      if (t < t0) return;
      const w = 250;
      els.push(<div key={id} style={{ position: "absolute", left: 540 - (3 * 165) + i * 165 + 82 - w / 2, top: 1180 + (i % 2) * 40, width: w, height: (w * 1100) / 900, transform: `translateY(${(1 - k) * 120}px) scale(${k})`, opacity: clamp(k) * (1 - out), WebkitMaskImage: "linear-gradient(180deg, #000 70%, transparent 96%)" }}>
        <Img src={bustSrc(id, "proud")} style={{ width: "100%", height: "100%" }} />
      </div>);
    });
  }
  return <>{els}</>;
};

const Confetti: React.FC<{ t: number }> = ({ t }) => {
  const cols = ["#ffd23a", "#3dff3d", "#ff3b3b", "#3fa9ff", "#ffffff"];
  return (
    <>
      {Array.from({ length: 70 }, (_, i) => {
        const a = (i * 137.5) % 360, sp = 500 + ((i * 53) % 400);
        const x = 540 + Math.cos((a * Math.PI) / 180) * sp * Math.min(t, 1.2) * 1.1;
        const y = 700 + Math.sin((a * Math.PI) / 180) * sp * Math.min(t, 1.2) * 0.8 + 420 * t * t;
        return <div key={i} style={{ position: "absolute", left: x, top: y, width: 18, height: 10, background: cols[i % 5], transform: `rotate(${a + t * 600}deg)`, opacity: clamp(2.6 - t) }} />;
      })}
    </>
  );
};
