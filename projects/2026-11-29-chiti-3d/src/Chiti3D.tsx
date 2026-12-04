import * as THREE from "three";
import { useMemo } from "react";
import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { GEO, M, MLook, Monkey, SkyEnv, SkyPreset, barkTex, clamp, dirtTex, lerp, mRest, mat, mudTex, plainMat, rng, seg, useGrass, useLeaves } from "./Real";

// "एक नन्ही चींटी हाथी की सूँड पर चढ़ी…" (ReelAudio-30424): the elephant who lay down to shield the ants' grain.
// Fast render: no shadow maps (soft contact shadows instead), light foliage.
export const DURATION = 2190; // 73 s (narration ends 71.2 s)
const FPS = 30;
const END = DURATION / FPS;
type V = [number, number, number];

const SUBS: [number, number, string][] = [
  [0.0, 3.18, "एक नन्ही चींटी हाथी की सूँड पर चढ़ी, कान तक पहुंची"],
  [3.2, 6.62, "और अगले ही पल इतना बड़ा हाथी धड़ाम से जमीन पर गिर पड़ा।"],
  [6.64, 7.8, "पूरा जंगल हँस पड़ा।"],
  [7.82, 10.46, "एक छोटी सी चींटी ने इतने बड़े हाथी को गिरा दिया।"],
  [10.48, 12.06, "सदियों से यही कहानी सुनाई गई।"],
  [12.08, 15.98, "पर उस सुबह हाथी चींटियों के बिल के पास धम-धम पैर क्यों पटक रहा था,"],
  [16.0, 16.96, "ये किसी ने नहीं पूछा।"],
  [16.98, 19.72, "हाथी मीलों दूर की बारिश पहले ही सूंघ लेते हैं।"],
  [19.74, 22.98, "उस दिन उसे पता चल गया था, बड़ी आंधी और बारिश आने वाली है"],
  [23.0, 26.5, "और चींटियों का सालों का जमा दाना बिल के बाहर धूप में सूख रहा था।"],
  [26.52, 28.56, "चींटियां जमीन की धमक से बात समझती हैं,"],
  [28.58, 32.16, "इसलिए हाथी पैर पटक-पटक कर उन्हें खतरे से आगाह कर रहा था।"],
  [32.18, 34.94, "पर चींटियों को लगा ये घमंडी हाथी हमें डरा रहा है,"],
  [34.96, 36.68, "तो एक चींटी गुस्से में उसके ऊपर चढ़ी।"],
  [36.7, 38.78, "सीधे कान में जाकर बोली, \"यहाँ से चले जाओ।\""],
  [38.8, 41.74, "हाथी ने धीरे से कहा, \"आंधी आ रही है, अपना दाना बचा लो।\""],
  [41.76, 44.1, "चींटी ने आसमान देखा, काले बादल सिर पर थे।"],
  [44.12, 46.44, "\"इतना दाना हम वक्त पर अंदर नहीं ले जा पाएंगे।"],
  [46.46, 48.4, "अब तुम्हें ही हमारा खाना बचाना होगा।\""],
  [48.42, 50.38, "हाथी मुस्कुराया और जमीन पर लेट गया।"],
  [50.4, 53.04, "उसका विशाल शरीर हवा के आगे दीवार बन गया"],
  [53.06, 56.02, "और बड़े-बड़े कान दाने पर छतरी की तरह फैल गए।"],
  [56.04, 58.86, "आंधी आई, बारिश बरसी, पर एक भी दाना नहीं उड़ा।"],
  [58.88, 60.62, "दूर से जंगल ने बस इतना देखा,"],
  [60.64, 62.78, "चींटी कान तक चढ़ी और हाथी गिर गया।"],
  [62.8, 64.58, "हाथी ने कभी किसी को सच नहीं बताया।"],
  [64.6, 68.0, "सीख यही है, किसी के शोर पर गुस्सा करने से पहले उसकी बात सुन लो"],
  [68.02, 71.4, "और सच्चा बड़प्पन ताकत में नहीं, दूसरों के लिए झुक जाने में है।"],
];
const T = { fall: 3.2, laugh: 6.64, proud: 7.82, rewind: 10.9, truth: 12.08, why: 16.0, smell: 16.98, storm: 19.74, grain: 23.0, thud: 26.52, warn: 28.58,
  angry: 32.18, climb: 34.96, ear: 36.7, says: 38.8, sky: 41.76, plead: 44.12, plead2: 46.46, lie: 48.42, wall: 50.4, umbrella: 53.06, rain: 56.04,
  far: 58.88, farFall: 60.64, secret: 62.8, moral: 64.6, moral2: 68.02 };

// ------------------------------------------------------------------ places (ground y = 0)
const HILL: V = [0.75, 0, 0.95];               // the anthill
const GRAIN: V = [0.15, 0, 0.75];              // the drying grain, spread on a mat
const E_STAND: V = [-1.1, 0, -0.5];            // where the elephant stomps
const E_LIE: V = [-1.35, 0, 0.0];              // where it lies down, head to +x, body a wall against the wind from -z
const yawTo = (a: V, b: V) => Math.atan2(b[0] - a[0], b[2] - a[2]);
const lerp3 = (a: V, b: V, k: number): V => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

type Mode = "classic" | "story" | "far";
const modeAt = (t: number): Mode => t < T.truth ? "classic" : t >= T.far && t < T.secret ? "far" : "story";
const storyTime = (t: number) => t >= T.rewind && t < T.truth ? Math.max(0.5, T.rewind - (t - T.rewind) * 9) : t;

// ------------------------------------------------------------------ the elephant
type EPose = { walk: number; phase: number; stomp: number; lie: number; roll: number; trunk: number; ears: number; headPitch: number; headYaw: number; eyes: number; smile: number; mouth: number };
const eRest = (): EPose => ({ walk: 0, phase: 0, stomp: 0, lie: 0, roll: 0, trunk: 0, ears: 0, headPitch: 0, headYaw: 0, eyes: 1, smile: 0.2, mouth: 0 });
const Elephant: React.FC<{ p: EPose }> = ({ p }) => {
  const skin = mat("eskin", () => { const tx = mudTex(3, "#86827c"); return new THREE.MeshStandardMaterial({ map: tx, bumpMap: tx, bumpScale: 0.6, roughness: 0.95, color: "#ffffff" }); });
  const inner = plainMat("#b89088", 0.9);
  const ivory = plainMat("#f0e8d8", 0.4);
  const bodyY = lerp(1.75, 0.95, p.lie);
  const legs: [number, number, number][] = [[-1, 1, 0], [1, 1, Math.PI], [-1, -1, Math.PI], [1, -1, 0]];
  return (
    <group rotation={[0, 0, p.roll]}>
      {legs.map(([sx, sz, o], k) => {
        const sw = Math.sin(p.phase + o) * 0.3 * p.walk;
        const st = k === 0 ? p.stomp : 0;
        const fold = p.lie * (sz > 0 ? -1.45 : 1.45);
        return (
          <group key={k} position={[sx * 0.55, bodyY - 0.45, sz * 0.85]} rotation={[sw - st * 0.7 + fold, 0, 0]}>
            <mesh material={skin} position={[0, -0.6, 0]}><cylinderGeometry args={[0.27, 0.24, 1.25, 16]} /></mesh>
            <mesh material={plainMat("#a8a49c", 0.9)} position={[0, -1.22, 0.02]}><cylinderGeometry args={[0.26, 0.27, 0.06, 16]} /></mesh>
          </group>
        );
      })}
      <M g={GEO.sphere} m={skin} p={[0, bodyY, 0]} s={[0.95, 0.9, 1.45]} shadow={false} />
      <mesh material={skin} position={[0, bodyY + 0.1, -1.4]} rotation={[0.5 + 0.2 * Math.sin(p.phase * 0.5), 0, 0]}><cylinderGeometry args={[0.025, 0.04, 0.9, 6]} /></mesh>
      <group position={[0, bodyY + 0.55 - p.lie * 0.15, 1.3]} rotation={[p.headPitch + p.lie * 0.2, p.headYaw, 0]}>
        <M g={GEO.sphere} m={skin} s={[0.62, 0.66, 0.6]} shadow={false} />
        {/* ears: hang by the head; spread out like umbrellas */}
        {[-1, 1].map((s) => (
          <group key={"ear" + s} position={[s * 0.52, 0.12, -0.12]} rotation={[0, s * (0.25 + p.ears * 1.1), s * (-0.25 - p.ears * 0.55)]}>
            <mesh material={skin} position={[s * 0.05, -0.2, -0.32]} rotation={[0, 0, Math.PI / 2]} scale={[1, 1, 1.25]}><cylinderGeometry args={[0.6, 0.6, 0.05, 28]} /></mesh>
            <mesh material={inner} position={[s * 0.03, -0.2, -0.32]} rotation={[0, 0, Math.PI / 2]} scale={[0.85, 1, 1.05]}><cylinderGeometry args={[0.58, 0.58, 0.02, 24]} /></mesh>
          </group>
        ))}
        {/* eyes, brows, smile */}
        {[-1, 1].map((s) => (
          <group key={"eye" + s} position={[s * 0.36, 0.14, 0.42]}>
            <M g={GEO.sphereLo} m={plainMat("#1a120c", 0.2)} s={0.055} shadow={false} />
            <M g={GEO.sphereLo} m={plainMat("#ffffff", 0.2)} p={[-0.015, 0.02, 0.045]} s={0.012} shadow={false} />
            <M g={GEO.lidTop} m={skin} r={[lerp(1.62, -0.3, clamp(p.eyes)), 0, 0]} s={0.062} shadow={false} />
          </group>
        ))}
        <M g={GEO.arc} m={plainMat("#4a3a36", 0.8)} p={[0, -0.28, 0.5]} r={[0.3, 0, p.smile >= 0 ? Math.PI : 0]} s={[0.12, 0.05 + 0.04 * Math.abs(p.smile), 0.05]} shadow={false} />
        {p.mouth > 0.05 ? <M g={GEO.sphereLo} m={plainMat("#3a1a1a", 0.8)} p={[0, -0.3, 0.5]} s={[0.08, 0.02 + 0.05 * p.mouth, 0.04]} shadow={false} /> : null}
        {[-1, 1].map((s) => <mesh key={"tusk" + s} material={ivory} position={[s * 0.2, -0.3, 0.5]} rotation={[1.2, 0, s * -0.2]}><coneGeometry args={[0.05, 0.38, 10]} /></mesh>)}
        {/* trunk: a chain that hangs, or curls up to sniff the air */}
        <group position={[0, -0.12, 0.55]}>
          {(() => { const out: React.ReactElement[] = []; let x = 0, y = 0, z = 0, a = 0.3 - p.trunk * 1.2;
            for (let k = 0; k < 11; k++) { const r = 0.16 - k * 0.0095; const step = 0.13;
              out.push(<mesh key={k} material={skin} position={[x, y, z]} rotation={[a, 0, 0]}><cylinderGeometry args={[r * 0.92, r, step * 1.15, 12]} /></mesh>);
              const da = (p.trunk > 0.5 ? -0.28 : 0.13) * (0.4 + k * 0.08) * (p.trunk > 0.5 ? p.trunk : 1 - p.trunk * 0.8) + 0.03 * Math.sin(p.phase * 0.7 + k);
              y -= Math.cos(a) * step; z += Math.sin(a) * step; a += da; }
            return out; })()}
        </group>
      </group>
    </group>
  );
};

// ------------------------------------------------------------------ the ants (built 1 unit long; scale ~0.04 m)
type APose = { phase: number; walk: number; fist: number; look: number; angry: number; mouth: number; carry: boolean };
const aRest = (): APose => ({ phase: 0, walk: 0, fist: 0, look: 0, angry: 0, mouth: 0, carry: false });
const Ant: React.FC<{ p: APose; hero?: boolean }> = ({ p, hero }) => {
  const shell = mat("antshell", () => new THREE.MeshStandardMaterial({ color: "#3a2416", roughness: 0.35, metalness: 0.1 }));
  const legM = plainMat("#2a180e", 0.5);
  const legs: [number, number][] = [[-1, -0.08], [1, -0.08], [-1, 0.0], [1, 0.0], [-1, 0.08], [1, 0.08]];
  return (
    <group>
      <M g={GEO.sphere} m={shell} p={[0, 0.27, -0.36]} s={[0.21, 0.19, 0.3]} shadow={false} />
      <M g={GEO.sphere} m={shell} p={[0, 0.25, -0.07]} s={[0.06, 0.06, 0.08]} shadow={false} />
      <group rotation={[-0.35 * p.fist, 0, 0]} position={[0, 0.25, 0.04]}>
        <M g={GEO.sphere} m={shell} p={[0, 0.02, 0.06]} s={[0.12, 0.12, 0.17]} shadow={false} />
        {legs.map(([s, z], k) => { const front = k < 2; const sw = Math.sin(p.phase + k * 1.6) * 0.5 * p.walk;
          const raise = front ? p.fist : 0;
          return <group key={k} position={[s * 0.09, 0, 0.06 + z]} rotation={[sw - raise * 1.2 + (raise ? 0.35 * Math.sin(p.phase * 3) : 0), 0, s * (1.0 - raise * 0.6)]}>
            <mesh material={legM} position={[0, -0.14, 0]}><cylinderGeometry args={[0.016, 0.014, 0.3, 5]} /></mesh>
            <mesh material={legM} position={[s * 0.08, -0.3, 0]} rotation={[0, 0, s * -0.9]}><cylinderGeometry args={[0.013, 0.01, 0.24, 5]} /></mesh>
          </group>; })}
        {/* head */}
        <group position={[0, 0.08, 0.3]} rotation={[-0.15 - p.look * 0.8, 0, 0]}>
          <M g={GEO.sphere} m={shell} s={[0.16, 0.15, 0.15]} shadow={false} />
          {[-1, 1].map((s) => (
            <group key={"e" + s} position={[s * 0.075, 0.05, 0.11]}>
              <M g={GEO.sphereLo} m={plainMat("#f4f0e8", 0.3)} s={hero ? 0.05 : 0.04} shadow={false} />
              <M g={GEO.sphereLo} m={plainMat("#0a0604", 0.2)} p={[0, 0.005, 0.035]} s={hero ? 0.027 : 0.022} shadow={false} />
              {hero ? <M g={GEO.box} m={plainMat("#1a0e08", 0.8)} p={[0, 0.06 - 0.01 * p.angry, 0.02]} r={[0, 0, s * (0.5 * p.angry - 0.1)]} s={[0.075, 0.018, 0.02]} shadow={false} /> : null}
            </group>
          ))}
          {p.mouth > 0.05 ? <M g={GEO.sphereLo} m={plainMat("#5a1a1a", 0.7)} p={[0, -0.06, 0.13]} s={[0.035, 0.01 + 0.03 * p.mouth, 0.02]} shadow={false} /> : null}
          {[-1, 1].map((s) => <group key={"an" + s} position={[s * 0.05, 0.12, 0.05]} rotation={[0.4 - p.look * 0.4 + 0.1 * Math.sin(p.phase * 2 + s), 0, s * -0.45]}>
            <mesh material={legM} position={[0, 0.12, 0]}><cylinderGeometry args={[0.009, 0.011, 0.24, 5]} /></mesh>
            <mesh material={legM} position={[0, 0.24, 0.08]} rotation={[1.0, 0, 0]}><cylinderGeometry args={[0.008, 0.009, 0.2, 5]} /></mesh>
          </group>)}
          {p.carry ? <M g={GEO.sphere} m={plainMat("#d8b050", 0.6)} p={[0, 0.0, 0.22]} s={[0.08, 0.06, 0.1]} shadow={false} /> : null}
        </group>
      </group>
    </group>
  );
};
const ANT_S = 0.045;
const CROWD = Array.from({ length: 22 }, (_, k) => { const r = rng(300 + k); return { a: r() * Math.PI * 2, d: 0.12 + r() * 0.45, sp: 0.4 + r() * 0.6, ph: r() * 6, toGrain: k % 2 === 0 }; });

// ------------------------------------------------------------------ behaviour
type EAct = { pos: V; yaw: number; p: EPose; s: number };
function elephantAt(t: number, st: number, mode: Mode): EAct {
  const p = eRest(); p.phase = t * 1.2;
  if (mode === "classic") {
    const fall = seg(st, T.fall + 0.6, T.fall + 1.4);
    p.lie = fall; p.roll = 0.25 * fall; p.eyes = fall > 0.5 ? 0.15 : 1; p.trunk = 0; p.ears = 0.1; p.smile = fall > 0.5 ? -0.3 : 0.1; p.mouth = fall > 0.3 && fall < 0.9 ? 0.6 : 0;
    return { pos: E_STAND, yaw: yawTo(E_STAND, HILL), p, s: 1 };
  }
  if (mode === "far") { p.lie = 1; p.ears = 1; p.eyes = 0.2; p.smile = 0.5; return { pos: E_LIE, yaw: Math.PI / 2, p, s: 1 }; }
  const faceHill = yawTo(E_STAND, HILL);
  if (st < T.lie) {
    const stompy = (st >= T.truth && st < T.why) || (st >= T.thud && st < T.angry);
    if (stompy) { const c = (st * 1.6) % 1; p.stomp = c < 0.45 ? Math.sin((c / 0.45) * Math.PI) : 0; p.headPitch = 0.12; p.eyes = 0.95; p.smile = -0.1; }
    if (st >= T.smell && st < T.grain) { p.trunk = seg(st, T.smell, T.smell + 0.8); p.headPitch = -0.25; p.headYaw = -0.5 * seg(st, T.smell, 18.5); p.eyes = 0.75; p.smile = -0.2; }
    if (st >= T.ear && st < T.lie) { p.headPitch = 0.05; p.ears = 0.25; p.eyes = 0.85; p.smile = 0.25; if (st >= T.says && st < T.sky) p.mouth = 0.15 + 0.15 * Math.abs(Math.sin(st * 6)); }
    return { pos: E_STAND, yaw: faceHill, p, s: 1 };
  }
  // smiles, turns, lies down as a wall; ears spread over the grain
  const k = seg(st, T.lie, T.wall - 0.2);
  p.lie = k; p.smile = 0.7; p.eyes = 0.8; p.ears = seg(st, T.umbrella - 0.2, T.umbrella + 1.2) * (1 - seg(st, 62.3, 63.0));
  if (st >= T.rain && st < T.moral) { p.eyes = st > T.secret ? 0.05 : 0.3; p.smile = st > T.secret ? 0.7 : 0.4; }
  if (st >= T.moral) { p.ears = 0; p.eyes = 0.9; p.smile = 0.8; p.trunk = 0.3; }
  return { pos: lerp3(E_STAND, E_LIE, k), yaw: lerp(faceHill, Math.PI / 2, k), p, s: 1 };
}
// the hero ant's path: from the anthill, up the trunk, to the ear
function heroAt(t: number, st: number, mode: Mode, e: EAct): { pos: V; yaw: number; p: APose; onBody: boolean } | null {
  const p = aRest(); p.phase = t * 9; p.angry = 0.8;
  const headW = (): V => { const f = [Math.sin(e.yaw), Math.cos(e.yaw)]; const by = lerp(1.75, 0.95, e.p.lie) + 0.55 - e.p.lie * 0.15; return [e.pos[0] + f[0] * 1.3, by, e.pos[2] + f[1] * 1.3]; };
  const earW = (): V => { const h = headW(); const side = [Math.cos(e.yaw), -Math.sin(e.yaw)]; return [h[0] + side[0] * 0.55, h[1] + 0.25, h[2] + side[1] * 0.55]; };
  const trunkTip = (): V => { const h = headW(); const f = [Math.sin(e.yaw), Math.cos(e.yaw)]; return [h[0] + f[0] * 0.75, 0.05, h[2] + f[1] * 0.75]; };
  if (mode === "classic") {
    if (st < T.fall) { const k = seg(st, 0, 3.0); p.walk = 1; p.angry = 0; p.mouth = 0.2; return { pos: lerp3(trunkTip(), earW(), k), yaw: e.yaw + Math.PI, p, onBody: true }; }
    if (st >= T.proud) { p.fist = 1; p.angry = 0; p.mouth = 0.5; p.look = -0.2; return { pos: earW(), yaw: e.yaw, p, onBody: true }; }
    return { pos: earW(), yaw: e.yaw, p, onBody: true };
  }
  if (mode === "far") return { pos: earW(), yaw: e.yaw, p, onBody: true };
  if (st >= T.climb && st < T.lie + 1.0) {
    if (st < T.ear) { const k = seg(st, T.climb, T.ear - 0.1); p.walk = 1; return { pos: lerp3(trunkTip(), earW(), k), yaw: e.yaw + Math.PI, p, onBody: true }; }
    if (st < T.says) { p.fist = 1; p.mouth = 0.4 + 0.4 * Math.abs(Math.sin(st * 9)); p.angry = 1; return { pos: earW(), yaw: e.yaw - Math.PI / 2, p, onBody: true }; }
    if (st < T.sky) { p.angry = 0.4; p.look = 0.1; return { pos: earW(), yaw: e.yaw - Math.PI / 2, p, onBody: true }; }
    if (st < T.plead) { p.angry = 0; p.look = 1; return { pos: earW(), yaw: e.yaw - Math.PI / 2, p, onBody: true }; }
    p.angry = -0.6; p.mouth = 0.3 + 0.3 * Math.abs(Math.sin(st * 8)); p.fist = 0.5;
    return { pos: earW(), yaw: e.yaw - Math.PI / 2, p, onBody: true };
  }
  if (st >= T.angry && st < T.climb) { p.fist = 1; p.mouth = 0.5 * Math.abs(Math.sin(st * 7)); return { pos: add(HILL, [-0.25, 0, 0.05]), yaw: yawTo(HILL, E_STAND), p, onBody: false }; }
  return null;
}

// ------------------------------------------------------------------ light
const NOON: SkyPreset = { sunElev: 50, sunAz: 30, turbidity: 3, rayleigh: 2.0, exposure: 0.5, env: 0.95 };
const MORN: SkyPreset = { sunElev: 18, sunAz: 70, turbidity: 4, rayleigh: 1.4, exposure: 0.52, env: 0.95 };
const GLOOM: SkyPreset = { sunElev: 14, sunAz: 70, turbidity: 16, rayleigh: 0.8, exposure: 0.42, env: 0.6 };
const STORM: SkyPreset = { sunElev: 8, sunAz: 70, turbidity: 20, rayleigh: 0.4, exposure: 0.42, env: 0.6 };
const AFTER: SkyPreset = { sunElev: 12, sunAz: 250, turbidity: 6, rayleigh: 2.4, exposure: 0.55, env: 0.85 };
const presetAt = (st: number, mode: Mode): SkyPreset => mode === "classic" || mode === "far" ? NOON : st < T.storm ? MORN : st < T.sky ? GLOOM : st < T.moral ? STORM : AFTER;
const pname = (p: SkyPreset) => p === NOON ? "noon" : p === MORN ? "morn" : p === GLOOM ? "gloom" : p === STORM ? "storm" : "after";
const raining = (st: number, mode: Mode) => mode === "story" && st >= T.rain && st < T.moral;
const windy = (st: number, mode: Mode) => mode === "story" && st >= T.wall && st < T.moral;

// soft contact shadow (instead of shadow maps)
let SHADOW_TEX: THREE.Texture | null = null;
const shadowTex = () => { if (SHADOW_TEX) return SHADOW_TEX; const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d")!; const g = x.createRadialGradient(64, 64, 4, 64, 64, 62); g.addColorStop(0, "rgba(0,0,0,0.55)"); g.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = g; x.fillRect(0, 0, 128, 128); SHADOW_TEX = new THREE.CanvasTexture(c); return SHADOW_TEX; };
const Blob: React.FC<{ at: V; sx: number; sz: number; yaw?: number; o?: number }> = ({ at, sx, sz, yaw = 0, o = 1 }) => (
  <mesh position={[at[0], 0.006, at[2]]} rotation={[-Math.PI / 2, 0, yaw]} scale={[sx, sz, 1]} renderOrder={1}><planeGeometry args={[1, 1]} /><meshBasicMaterial map={shadowTex()} transparent opacity={o} depthWrite={false} /></mesh>
);

const World: React.FC<{ t: number; st: number; mode: Mode }> = ({ t, st, mode }) => {
  const { gl } = useThree();
  gl.shadowMap.enabled = false;
  const preset = presetAt(st, mode);
  const ground = useMemo(() => new THREE.MeshStandardMaterial({ map: dirtTex(50, "#8a7650"), roughness: 1, color: "#ffffff" }), []);
  const bark = useMemo(() => new THREE.MeshStandardMaterial({ map: barkTex(1, 2), roughness: 0.95, color: "#ffffff" }), []);
  const hillM = useMemo(() => new THREE.MeshStandardMaterial({ map: mudTex(2, "#9a7048"), roughness: 1 }), []);
  const leaves = useLeaves([{ c: [-4.2, 3.6, -3.4], r: 1.6, n: 420 }, { c: [-3.6, 4.4, -3.0], r: 1.1, n: 220 }, { c: [3.8, 3.4, -4.2], r: 1.5, n: 380 }, { c: [6.0, 3.8, 1.0], r: 1.4, n: 340 }, { c: [-6.5, 3.2, 1.5], r: 1.3, n: 300 }], 61, 0.26);
  const grass = useGrass(1400, 21, (r) => { const x = -9 + r() * 18, z = -7 + r() * 14; if (Math.hypot(x - 0.2, z - 0.5) < 2.4) return null; return [x, z]; }, 0.32, "#8a9a46");
  const grains = useMemo(() => { const r = rng(5); const geo = new THREE.SphereGeometry(0.012, 6, 4); const m = new THREE.MeshStandardMaterial({ color: "#d8b050", roughness: 0.6 }); const im = new THREE.InstancedMesh(geo, m, 900); const o = new THREE.Object3D();
    for (let i = 0; i < 900; i++) { const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 0.42; o.position.set(GRAIN[0] + Math.cos(a) * d * 1.2, 0.018 + r() * 0.025 * (1 - d), GRAIN[2] + Math.sin(a) * d); o.scale.set(1, 0.7, 1.3); o.rotation.set(0, r() * 3, 0); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }
    im.instanceMatrix.needsUpdate = true; return im; }, []);
  const sway = Math.sin(t * (windy(st, mode) ? 3 : 0.8)) * (windy(st, mode) ? 0.05 : 0.008);
  const dark = preset === STORM ? 1 : preset === GLOOM ? 0.5 : 0;
  return (
    <group>
      <SkyEnv preset={preset} name={pname(preset)} />
      <fog attach="fog" args={[dark > 0.6 ? "#4a5058" : dark > 0 ? "#8a9098" : "#d8dce0", dark > 0.6 ? 6 : 14, dark > 0.6 ? 40 : 90]} />
      <ambientLight intensity={0.35} />
      <hemisphereLight args={[dark > 0.6 ? "#7a8290" : "#c8d8f0", "#5a4a30", 0.75]} />
      <directionalLight position={[4, 8, 6]} intensity={dark > 0.6 ? 0.9 : preset === AFTER ? 2.4 : 2.8} color={preset === AFTER ? "#ffc890" : dark > 0.6 ? "#b8c0cc" : "#fff4e6"} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} material={ground}><planeGeometry args={[220, 220]} /></mesh>
      <primitive object={grass} />
      {/* the anthill and the grain on a dry-leaf mat */}
      <mesh position={[HILL[0], 0.0, HILL[2]]} material={hillM}><coneGeometry args={[0.38, 0.34, 28]} /></mesh>
      <mesh position={[HILL[0], 0.335, HILL[2]]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.035, 14]} /><meshBasicMaterial color="#120a04" /></mesh>
      <mesh position={[GRAIN[0], 0.008, GRAIN[2]]} rotation={[-Math.PI / 2, 0, 0.3]}><circleGeometry args={[0.55, 32]} /><meshStandardMaterial color="#9a7a3a" roughness={1} /></mesh>
      <primitive object={grains} />
      {/* trees and far hills */}
      {[[-4.2, -3.4], [3.8, -4.2], [6.0, 1.0], [-6.5, 1.5]].map(([x, z], k) => <mesh key={k} position={[x, 1.6, z]} material={bark}><cylinderGeometry args={[0.18, 0.3, 3.2, 10]} /></mesh>)}
      <mesh position={[-4.0, 2.55, -3.25]} rotation={[0, 0, 1.2]} material={bark}><cylinderGeometry args={[0.06, 0.09, 1.6, 8]} /></mesh>
      <group rotation={[sway, 0, sway]}><primitive object={leaves} /></group>
      {[[-60, -90, 34], [5, -110, 44], [70, -85, 30], [90, 30, 36], [-90, 30, 40]].map(([x, z, r], k) => <mesh key={"hill" + k} position={[x, -r * 0.72, z]} scale={[r * 1.6, r, r]} material={plainMat("#6a7a48", 1)}><sphereGeometry args={[1, 24, 12]} /></mesh>)}
      {/* storm clouds rolling in */}
      {dark > 0 ? Array.from({ length: 14 }, (_, k) => { const r = rng(80 + k); const x = -60 + r() * 120, z = -40 - r() * 40; const drift = (t * 0.6) % 20;
        return <mesh key={"cl" + k} position={[x + drift, 18 + r() * 10, z + (dark > 0.6 ? 25 : 0)]} scale={[10 + r() * 10, 4 + r() * 3, 6]}><sphereGeometry args={[1, 14, 10]} /><meshStandardMaterial color={dark > 0.6 ? "#3a3e46" : "#6a7078"} roughness={1} transparent opacity={0.92} /></mesh>; }) : null}
      {raining(st, mode) ? Array.from({ length: 260 }, (_, k) => { const r = rng(900 + k); const u = (t * 2.2 + r()) % 1; return <mesh key={"r" + k} position={[-5 + r() * 10, 6 - u * 7, -3 + r() * 7]} rotation={[0, 0, 0.25]}><boxGeometry args={[0.006, 0.35, 0.006]} /><meshBasicMaterial color="#c8d4e0" transparent opacity={0.5} /></mesh>; }) : null}
      {windy(st, mode) && !raining(st, mode) ? Array.from({ length: 40 }, (_, k) => { const r = rng(600 + k); const u = (t * 0.9 + r()) % 1; return <mesh key={"dw" + k} position={[-4 + u * 8, 0.1 + r() * 1.4, -3 + r() * 2.2]} scale={0.02 + r() * 0.03}><sphereGeometry args={[1, 6, 4]} /><meshStandardMaterial color="#b8a888" transparent opacity={0.35} depthWrite={false} /></mesh>; }) : null}
    </group>
  );
};

// ------------------------------------------------------------------ camera
type Cam = { pos: V; target: V; fov: number; roll?: number };
function camAt(t: number, st: number, mode: Mode, e: EAct, hero: ReturnType<typeof heroAt>): Cam {
  const hp: V = hero ? hero.pos : HILL;
  if (mode === "classic") {
    if (st < T.fall) return { pos: add(hp, [0.22, 0.06, 0.18]), target: hp, fov: 34 };
    if (st < T.laugh) return { pos: [3.2, 1.8, 5.6], target: [-0.6, 1.0, 0.0], fov: 44 };
    if (st < T.proud) return { pos: [-2.4, 2.4, -1.4], target: [-4.0, 2.6, -3.25], fov: 34 };
    return { pos: add(hp, [0.2, 0.08, 0.2]), target: add(hp, [0, 0.02, 0]), fov: 34 };
  }
  if (mode === "far") { const k = seg(t, T.far, T.secret); return { pos: lerp3([-11.5, 3.0, 6.5], [-12.0, 3.1, 6.8], k), target: [-0.7, 0.7, 0.3], fov: 26 }; }
  if (st < T.why) { const k = seg(st, T.truth, T.why); return { pos: lerp3([3.3, 0.6, 4.3], [3.0, 0.6, 4.0], k), target: [-0.9, 1.2, -0.4], fov: 46, roll: 0.06 * Math.sin(st * 10) * Math.exp(-((st * 1.6) % 1) * 4) }; }
  if (st < T.smell) { const f = [Math.sin(e.yaw), Math.cos(e.yaw)], sd = [Math.cos(e.yaw), -Math.sin(e.yaw)]; const eye: V = [e.pos[0] + f[0] * 1.72 + sd[0] * 0.36, 2.44, e.pos[2] + f[1] * 1.72 + sd[1] * 0.36]; return { pos: [eye[0] + f[0] * 2.2 + sd[0] * 1.8, 2.45, eye[2] + f[1] * 2.2 + sd[1] * 1.8], target: eye, fov: 26 }; }
  if (st < T.storm) return { pos: [0.6, 1.6, 2.4], target: [-0.6, 2.3, 0.3], fov: 44 };
  if (st < T.grain) return { pos: [1.5, 0.9, 3.6], target: [-2.0, 3.0, -8.0], fov: 46 };
  if (st < T.thud) return { pos: add(GRAIN, [0.35, 0.18, 0.45]), target: add(GRAIN, [0.1, 0.02, 0.05]), fov: 36 };
  if (st < T.warn) { const sh = 0.006 * Math.sin(st * 60) * Math.exp(-((st * 1.6) % 1) * 5); return { pos: add(HILL, [-0.05, 0.12 + sh, 0.45]), target: add(HILL, [-0.15, 0.04, 0.0]), fov: 36 }; }
  if (st < T.angry) return { pos: [2.4, 1.3, 3.2], target: [-0.6, 1.1, -0.2], fov: 42 };
  if (st < T.climb) return { pos: add(HILL, [-0.05, 0.08, 0.32]), target: add(HILL, [-0.22, 0.03, 0.05]), fov: 34 };
  if (st < T.ear) return { pos: add(hp, [0.28, 0.1, 0.25]), target: hp, fov: 36 };
  if (st < T.says) return { pos: add(hp, [0.0, 0.08, 0.32]), target: add(hp, [0, 0.03, 0]), fov: 34 };
  if (st < T.sky) { const f = [Math.sin(e.yaw), Math.cos(e.yaw)], sd = [Math.cos(e.yaw), -Math.sin(e.yaw)]; return { pos: [e.pos[0] + f[0] * 6.0 + sd[0] * 1.2, 1.7, e.pos[2] + f[1] * 6.0 + sd[1] * 1.2], target: [e.pos[0] + f[0] * 1.4, 2.3, e.pos[2] + f[1] * 1.4], fov: 32 }; }
  if (st < T.plead) return { pos: add(hp, [0.0, 0.05, 0.06]), target: add(hp, [0.3, 3.0, -0.6]), fov: 50 };
  if (st < T.lie) return { pos: add(hp, [0.05, 0.08, 0.3]), target: add(hp, [0, 0.03, 0]), fov: 34 };
  if (st < T.wall) return { pos: [2.6, 1.4, 3.8], target: [-0.6, 0.8, -0.1], fov: 44 };
  if (st < T.umbrella) return { pos: [-1.0, 1.1, -4.2], target: [-1.0, 0.8, 0.0], fov: 46 };
  if (st < T.rain) return { pos: [1.4, 1.0, 2.2], target: [0.1, 0.5, 0.5], fov: 40 };
  if (st < T.far) return { pos: add(GRAIN, [0.6, 0.25, 0.75]), target: add(GRAIN, [0, 0.12, 0]), fov: 40 };
  if (st < T.moral) return { pos: [3.9, 1.6, 1.3], target: [-0.1, 1.3, 0.0], fov: 30 };
  if (st < T.moral2) return { pos: [2.8, 1.2, 3.6], target: [-0.4, 0.8, 0.2], fov: 44 };
  const k = seg(st, T.moral2, END); return { pos: lerp3([2.4, 1.5, 4.2], [3.0, 4.2, 7.8], k), target: [-0.3, 0.6, 0.3], fov: 44 };
}
const CameraRig: React.FC<{ cam: Cam }> = ({ cam }) => {
  const { camera } = useThree(); const c = camera as THREE.PerspectiveCamera;
  c.position.set(...cam.pos); c.fov = cam.fov; c.near = 0.004; c.far = 2000; c.up.set(Math.sin(cam.roll ?? 0), Math.cos(cam.roll ?? 0), 0); c.lookAt(new THREE.Vector3(...cam.target)); c.updateProjectionMatrix();
  return null;
};

const LANGUR: MLook = { fur: "#9a9488", furLow: "#8a8478", chest: "#c8c2b4", face: "#2a2220" };
const Scene: React.FC<{ t: number }> = ({ t }) => {
  const mode = modeAt(t); const st = storyTime(t);
  const e = elephantAt(t, st, mode); const hero = heroAt(t, st, mode, e); const cam = camAt(t, st, mode, e, hero);
  const laughing = (mode === "classic" && st >= T.laugh) || mode === "far";
  const crowdPanic = mode === "story" && st >= T.truth && st < T.why;
  return (
    <>
      <CameraRig cam={cam} />
      <World t={t} st={st} mode={mode} />
      <group position={e.pos} rotation={[0, e.yaw, 0]} scale={e.s}><Elephant p={e.p} /></group>
      <Blob at={e.pos} sx={e.p.lie > 0.5 ? 3.2 : 2.4} sz={e.p.lie > 0.5 ? 2.0 : 3.2} yaw={-e.yaw} o={0.8} />
      {hero ? <group position={hero.pos} rotation={[0, hero.yaw, 0]} scale={ANT_S * 1.15}><Ant p={hero.p} hero /></group> : null}
      {CROWD.map((c, k) => {
        const p = aRest(); p.phase = t * 9 + c.ph; p.walk = 1;
        let a = c.a + t * 0.25 * c.sp, d = c.d;
        if (crowdPanic) { d = c.d + 0.25 * Math.abs(Math.sin(t * 3 + k)); p.look = 0.4; }
        const angryNow = mode === "story" && st >= T.angry && st < T.climb;
        const safe = mode === "story" && st >= T.rain;
        let pos: V = [HILL[0] + Math.cos(a) * d, 0, HILL[2] + Math.sin(a) * d * 0.8];
        if (c.toGrain && !angryNow) { const u = ((t * 0.08 * c.sp + c.ph) % 1); pos = lerp3(add(GRAIN, [Math.cos(c.a) * 0.3, 0, Math.sin(c.a) * 0.25]), add(HILL, [Math.cos(c.a) * 0.3, 0, Math.sin(c.a) * 0.2]), u); a = Math.atan2(HILL[0] - GRAIN[0], HILL[2] - GRAIN[2]); p.carry = true; }
        if (angryNow) { pos = [HILL[0] - 0.3 + (k % 6) * 0.05, 0, HILL[2] - 0.05 + Math.floor(k / 6) * 0.05]; p.walk = 0; p.fist = 1; a = yawTo(pos, E_STAND); }
        if (safe && !c.toGrain) { pos = add(GRAIN, [Math.cos(c.a) * 0.2, 0, Math.sin(c.a) * 0.15]); p.walk = 0.3; }
        return <group key={"a" + k} position={pos} rotation={[0, angryNow ? a : c.toGrain ? a : -a, 0]} scale={ANT_S}><Ant p={p} /></group>;
      })}
      {laughing ? [[-4.3, 2.75, -3.1], [-3.7, 2.62, -3.0]].map((q, k) => { const p = { ...mRest(), grin: 1, mouth: 0.5 + 0.3 * Math.abs(Math.sin(t * 9 + k)), eyes: 0.2, headPitch: -0.2 + 0.1 * Math.sin(t * 9), tail: t };
        return <group key={"m" + k} position={q as V} rotation={[0, 0.6, 0]} scale={1.1}><Monkey look={LANGUR} p={p} /></group>; }) : null}
      {/* dust from the stomps and the classic fall */}
      {(mode === "story" && ((st >= T.truth && st < T.why) || (st >= T.thud && st < T.angry))) || (mode === "classic" && st > T.fall + 1.2 && st < T.laugh) ? Array.from({ length: 10 }, (_, k) => { const c = mode === "classic" ? clamp((st - T.fall - 1.2) / 1.5) : (st * 1.6) % 1; const f = [Math.sin(e.yaw), Math.cos(e.yaw)];
        const at: V = mode === "classic" ? [e.pos[0], 0, e.pos[2]] : [e.pos[0] - 0.55 * Math.cos(e.yaw) + f[0] * 0.85, 0, e.pos[2] + 0.55 * Math.sin(e.yaw) + f[1] * 0.85];
        const r = (0.1 + c * (mode === "classic" ? 1.6 : 0.6)) * (0.7 + (k % 3) * 0.2); const a = k * 0.63;
        return <mesh key={"d" + k} position={[at[0] + Math.cos(a) * r, 0.05 + c * 0.25, at[2] + Math.sin(a) * r]} scale={0.06 + c * (mode === "classic" ? 0.35 : 0.15)}><sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial color="#b89a74" transparent opacity={0.4 * (1 - c)} depthWrite={false} /></mesh>; }) : null}
    </>
  );
};

// ------------------------------------------------------------------ overlays
const CUTS = [T.fall, T.laugh, T.proud, T.why, T.smell, T.storm, T.grain, T.thud, T.warn, T.angry, T.climb, T.ear, T.says, T.sky, T.plead, T.lie, T.wall, T.umbrella, T.rain, T.secret, T.moral, T.moral2];
export const Chiti3D: React.FC = () => {
  const frame = useCurrentFrame(); const t = frame / FPS; const mode = modeAt(t);
  const sub = SUBS.find(([a, b]) => t >= a && t < b);
  const old = mode === "classic" || mode === "far";
  const rewinding = t >= T.rewind && t < T.truth;
  const flick = old ? 0.94 + 0.06 * Math.sin(frame * 2.7) * Math.sin(frame * 1.3) : 1;
  const filter = old ? `sepia(0.55) saturate(0.7) contrast(1.12) brightness(${flick})` : "saturate(1.06) contrast(1.05)";
  let dip = 0; for (const c of CUTS) dip = Math.max(dip, 1 - Math.abs(t - c) / 0.08);
  const whiteFlash = Math.max(0, 1 - Math.abs(t - T.truth) / 0.12, 1 - Math.abs(t - T.far) / 0.12, 1 - Math.abs(t - T.secret) / 0.12);
  const lightning = mode === "story" && t > T.rain && t < T.far && (Math.abs(t - 56.9) < 0.06 || Math.abs(t - 57.15) < 0.04) ? 0.7 : 0;
  const fade = Math.min(clamp(t / 0.4), clamp((END - t) / 1.4));
  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <AbsoluteFill style={{ filter, transform: old ? `translate(${(Math.sin(frame * 7.1) * 2) | 0}px, ${(Math.sin(frame * 3.3) * 2) | 0}px)` : rewinding ? `translateX(${(Math.sin(frame * 11) * 8) | 0}px)` : "none" }}>
        <ThreeCanvas width={1080} height={1920} camera={{ fov: 40, position: [0, 2, 6] }}><Scene t={t} /></ThreeCanvas>
      </AbsoluteFill>
      {old ? <><AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(0,0,0,0) 40%, rgba(30,18,8,0.7) 100%)" }} />{Array.from({ length: 3 }, (_, k) => { const r = rng(frame * 7 + k); return r() < 0.5 ? <div key={k} style={{ position: "absolute", left: r() * 1080, top: 0, width: 2, height: 1920, background: "rgba(40,30,20,0.35)" }} /> : null; })}</> : null}
      {rewinding ? <div style={{ position: "absolute", top: 140, left: 80, fontSize: 70, color: "rgba(255,255,255,0.9)", fontFamily: "sans-serif", fontWeight: 900, letterSpacing: -8 }}>◀◀</div> : null}
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(0,0,0,0) 58%, rgba(0,0,0,0.4) 100%)" }} />
      {sub ? <div style={{ position: "absolute", top: 1300, left: 60, right: 60, textAlign: "center", fontFamily: "'Noto Serif Devanagari', serif", fontWeight: 700, fontSize: 54, lineHeight: 1.4, color: "#faf6ee", WebkitTextStroke: "3px #0c0e18", paintOrder: "stroke fill", textShadow: "0 4px 14px rgba(0,0,0,0.75)" }}>{sub[2]}</div> : null}
      <AbsoluteFill style={{ backgroundColor: "#fff", opacity: Math.max(whiteFlash * 0.85, lightning) }} />
      <AbsoluteFill style={{ backgroundColor: "#000", opacity: Math.max(1 - fade, dip * 0.35) }} />
    </AbsoluteFill>
  );
};
