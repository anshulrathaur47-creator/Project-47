import * as THREE from "three";
import React, { useMemo } from "react";
import { ThreeCanvas } from "@remotion/three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { HLook, HPose, Human, hRest } from "./Real";
import { Cam, Earth, Fonts, L3, Line, Pin, Rig, Satellite, Sphere, Stars, V, Warp, back, clamp, look, orbitPt, ring, rng, seg, v3 } from "./gpsParts";

// GPS as a story: Rahul drives through the Manali mountains at night, the network drops, the blue dot keeps moving; then we go up
// and inside: satellites, atomic clocks, signals, trilateration, relativity, Earth's wobble and quasars, control stations,
// ionosphere and city reflections, NavIC/Galileo/GLONASS, A-GPS, offline maps; and he arrives. Hindi VO (Kokoro), Hinglish captions,
// chapter cards and zoom-through / whip transitions.
export const DURATION = 4966;
const FPS = 30;
export const END = DURATION / FPS;

export const LS = [0.0, 4.76, 9.34, 15.18, 20.58, 24.82, 30.46, 36.18, 44.66, 50.44, 58.22, 66.66, 75.0, 85.1, 93.0, 97.16, 105.86, 112.4, 121.96, 131.42, 141.2, 147.52, 152.62, 162.32];
export const LD = [4.26, 4.14, 5.76, 5.22, 3.82, 5.58, 5.74, 8.42, 5.74, 7.16, 8.38, 8.34, 10.0, 7.7, 4.1, 8.64, 6.44, 9.0, 9.14, 9.38, 6.0, 4.98, 9.18, 1.88];
export const CAP = [
  "Raat ke *10 baje*, | Rahul *Manali* ke pahadon mein | akela drive kar raha tha.",
  "Phone par *Google Maps* bol raha tha, | aage *500 meter* par | baayein mudein.",
  "Tabhi network chala gaya. | *No signal.* | Par *neela dot* ab bhi | uske saath saath chal raha tha.",
  "Rahul soch mein pad gaya. | Bina *internet* ke, | phone ko kaise pata | ki main *kahaan* hoon?",
  "Jawaab uske sir ke | *upar* tha. | *20,000 km* upar.",
  "Wahaan *31 GPS satellite*, | *6 raaston* mein, | din mein *do baar* | dharti ka chakkar lagaate hain.",
  "Har satellite mein | *atomic ghadiyaan* hain, | jo second ke *arabve hisse* tak | sahi samay rakhti hain.",
  "Har satellite lagaataar | ek *radio signal* bhejta hai. | Isme uska *code*, | uski sateek *jagah*, | aur signal nikalne ka *samay* hota hai.",
  "Ye signal *roshni ki raftaar* se, | karib *70 millisecond* mein | Rahul ke phone tak pahunchta hai.",
  "Phone bas itna dekhta hai | ki signal ko aane mein | kitna *samay* laga. | Raftaar *guna* samay, | aur mil gayi *doori*.",
  "Ek satellite ki doori se | Rahul ek bade *gole* par | kahin bhi ho sakta hai. | Doosra satellite jodo, | to do gole milkar | ek *ghera* banaate hain.",
  "Teesre se bachte hain | sirf *do point*, | aur *chautha* satellite | phone ki ghadi ki galti theek karta hai. | Ise kehte hain *trilateration*.",
  "Par space mein | ghadiyaan alag chalti hain. | *Einstein* ke siddhaant | ke hisaab se | satellite ki ghadi roz | *38 microsecond* aage nikal jaati hai.",
  "Ise theek na karein, | to Rahul har din karib | *10 km* bhatak jaaye. | Isliye ye ghadiyaan pehle se | thodi *dheemi* rakhi jaati hain.",
  "Aur dharti khud bhi | bilkul seedhi nahi ghoomti, | halka sa *dagmagaati* hai.",
  "Ise naapne ke liye | duniya bhar ke *radio telescope*, | arabon prakash varsh door | *quasar* ko dekhte hain, | jo aasmaan ke sabse *sthir* nishaan hain.",
  "Inhi naapon se | zameen ke *control station*, | har satellite ki ghadi aur raasta | roz *update* karte hain.",
  "Raaste mein bhi mushkilein hain. | *Ionosphere* ki parat | signal ko dheema karti hai, | aur oonchi *imaaratein* | signal ko takra kar | waapas bhej deti hain.",
  "Phone in galtiyon ka | hisaab lagaata hai, | aur America ke GPS ke saath | Bharat ka *NavIC*, | Europe ka *Galileo* | aur Russia ka *system* bhi sunta hai.",
  "Network ho, to internet bas | satellite *jaldi dhoondhne* mein | madad karta hai. | Ise *A-GPS* kehte hain. | Par location hamesha | *aasmaan* se hi aati hai.",
  "Aur map ka data | pehle se phone mein *save* tha, | to neela dot bas us par | Rahul ki jagah dikhaata raha.",
  "Aur is tarah, | bina network ke bhi, | Rahul sahi salaamat | apni *manzil* tak pahunch gaya.",
  "Agli baar neela dot hile, | to yaad rakhna, | uske peeche *satellite*, | *atomic ghadiyaan*, | *Einstein* aur *quasar*, | sab kaam kar rahe hain.",
  "Aisi hi kahaniyon ke liye | *follow* karo.",
];
type W = { t: string; s: number; k: boolean };
export const PHRASES: { words: W[]; end: number }[] = (() => {
  const out: { words: W[]; end: number }[] = [];
  CAP.forEach((line, li) => {
    const parts = line.split("|").map((p) => p.trim().split(/\s+/).filter(Boolean));
    const all: string[] = []; parts.forEach((p) => p.forEach((w) => all.push(w)));
    const wt = all.map((w) => Math.max(2, w.replace(/\*/g, "").length) + 1.5); const tot = wt.reduce((a, b) => a + b, 0);
    let t = LS[li], i = 0;
    parts.forEach((ws) => { const words: W[] = []; ws.forEach((w) => { words.push({ t: w.replace(/\*/g, ""), s: t, k: w.indexOf("*") >= 0 }); t += (LD[li] * wt[i++]) / tot; }); out.push({ words, end: t }); });
  });
  return out;
})();
export const CITY = 117.7;   // "aur oonchi imaaratein" (the city set)
export const CHAPTERS: [number, string, string][] = [[LS[0] + 0.1, "1", "Raat ka safar"], [LS[4], "2", "Aasmaan ke 31 sitaare"], [LS[7], "3", "Signal ka safar"], [LS[10], "4", "Trilateration"], [LS[12], "5", "Einstein ka twist"],
  [LS[14], "6", "Quasar aur dagmagaati dharti"], [LS[17], "7", "Raaste ki rukaawatein"], [LS[19], "8", "A-GPS aur offline map"], [LS[21], "9", "Manzil"]];
export const ZOOMS = CHAPTERS.slice(1).map((c) => c[0]);
export const WHIPS = [LS[1], LS[3], LS[15], LS[16], CITY, LS[20], LS[22]];

// ------------------------------------------------------------------ space geometry (Earth radius 1, GPS orbit 4.17)
const R_ORB = 4.17;
const HOME_LOCAL = new THREE.Vector3(0.188, 0.533, -0.825).normalize();   // Manali, 32.2° N 77.2° E on the texture
const LOCK = -2.92;
const earthRot = (t: number) => t < 56 ? LOCK + 0.05 * (t - 56) : t < 84 ? LOCK : t < 106 ? LOCK + 0.04 * (t - 84) : t < 112 ? LOCK + 0.88 - 0.88 * seg(t, 106, 108) : LOCK + 0.04 * (t - 112);
const homeP = (t: number) => HOME_LOCAL.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), earthRot(t));
const P0 = HOME_LOCAL.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), LOCK);
const satFor = (off: V) => P0.clone().add(v3(off)).normalize().multiplyScalar(R_ORB);
const SATS = [satFor([-1.25, 0.6, 0.1]), satFor([1.3, 0.4, 0.2]), satFor([0.15, -1.25, 0.6]), satFor([0.3, 1.3, -0.4])];
const SCOL = ["#38d8ff", "#ff4fd8", "#ffd23a", "#5dff8a"];
const RAD = SATS.map((s) => s.distanceTo(P0));
const CIRC = (() => { const d = SATS[1].distanceTo(SATS[0]); const u = SATS[1].clone().sub(SATS[0]).normalize(); const a = (d * d + RAD[0] ** 2 - RAD[1] ** 2) / (2 * d);
  return { c: SATS[0].clone().add(u.clone().multiplyScalar(a)), u, r: Math.sqrt(Math.max(0, RAD[0] ** 2 - a * a)) }; })();
const MIRROR = (() => { const n = SATS[1].clone().sub(SATS[0]).cross(SATS[2].clone().sub(SATS[0])).normalize(); return P0.clone().sub(n.clone().multiplyScalar(2 * P0.clone().sub(SATS[0]).dot(n))); })();
const gpsSats = (t: number) => { const out: THREE.Vector3[] = []; for (let k = 0; k < 6; k++) for (let j = 0; j < (k === 0 ? 6 : 5); j++) out.push(orbitPt(R_ORB, 55, k * Math.PI / 3, j * (2 * Math.PI / (k === 0 ? 6 : 5)) + k * 0.26 + t * 0.12)); return out; };
const GNSS = [
  { name: "GPS", color: "#38d8ff", r: 4.17, inc: 55, planes: 6, per: 5 },
  { name: "GLONASS", color: "#ff5a5a", r: 3.98, inc: 64.8, planes: 3, per: 8 },
  { name: "Galileo", color: "#5dff8a", r: 4.65, inc: 56, planes: 3, per: 8 },
];
const STATIONS: V[] = [[-0.45, 0.62, 0.64], [0.75, 0.2, 0.62], [-0.85, -0.1, 0.5], [0.3, -0.55, 0.78]];

// ------------------------------------------------------------------ the road (night, Manali)
const roadX = (z: number) => 2.4 * Math.sin(z * 0.07);
const carZ = (t: number) => t < 22 ? 6 - 1.5 * t : t < LS[21] ? -14 - 1.2 * (t - LS[19]) : -30 - 8 * seg(t, LS[21], LS[21] + 3.8);
const COTTAGE: V = [roadX(-41) + 4.2, 0, -41];
const Car: React.FC<{ lights?: boolean }> = ({ lights = true }) => (
  <group>
    <mesh position={[0, 0.42, 0]} castShadow><boxGeometry args={[1.0, 0.42, 2.1]} /><meshStandardMaterial color="#d8283a" metalness={0.5} roughness={0.35} emissive="#3a0a0e" /></mesh>
    <mesh position={[0, 0.78, -0.12]}><boxGeometry args={[0.9, 0.36, 1.1]} /><meshStandardMaterial color="#141c2c" metalness={0.8} roughness={0.15} /></mesh>
    {[[-0.5, 0.7], [0.5, 0.7], [-0.5, -0.72], [0.5, -0.72]].map(([x, z], k) => <mesh key={k} position={[x, 0.2, z]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.2, 0.2, 0.14, 16]} /><meshStandardMaterial color="#111" roughness={0.8} /></mesh>)}
    {[-0.32, 0.32].map((x) => <mesh key={"h" + x} position={[x, 0.46, 1.06]}><sphereGeometry args={[0.07, 10, 8]} /><meshBasicMaterial color="#fff6d0" toneMapped={false} /></mesh>)}
    {[-0.36, 0.36].map((x) => <mesh key={"t" + x} position={[x, 0.48, -1.06]}><boxGeometry args={[0.16, 0.06, 0.02]} /><meshBasicMaterial color="#ff2020" toneMapped={false} /></mesh>)}
    {lights ? [-0.32, 0.32].map((x) => <mesh key={"beam" + x} position={[x, 0.3, 4.2]} rotation={[Math.PI / 2 - 0.06, 0, 0]}><coneGeometry args={[1.4, 6.4, 16, 1, true]} /><meshBasicMaterial color="#fff2c0" transparent opacity={0.06} depthWrite={false} side={THREE.DoubleSide} /></mesh>) : null}
  </group>
);
const roadGeo = () => { const pos: number[] = [], idx: number[] = []; let n = 0;
  for (let z = 30; z >= -140; z -= 1) { const x = roadX(z); pos.push(x - 1.6, 0.01, z, x + 1.6, 0.01, z); if (n > 0) { const a = (n - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } n++; }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; };
const Road: React.FC<{ t: number; arrive?: boolean; dim?: boolean }> = ({ t, arrive }) => {
  const rg = useMemo(roadGeo, []);
  const mtn = useMemo(() => Array.from({ length: 46 }, (_, i) => { const r = rng(50 + i); const side = i % 2 ? 1 : -1; const z = 20 - r() * 150; return { x: roadX(z) + side * (9 + r() * 30), z, h: 9 + r() * 22, w: 6 + r() * 10 }; }), []);
  const pines = useMemo(() => Array.from({ length: 120 }, (_, i) => { const r = rng(300 + i); const side = i % 2 ? 1 : -1; const z = 25 - r() * 140; return { x: roadX(z) + side * (2.6 + r() * 5), z, h: 1.2 + r() * 1.6 }; }), []);
  const cz = carZ(t), cx = roadX(cz), dx = -2.4 * 0.07 * Math.cos(cz * 0.07);
  const yaw = Math.atan2(-dx, -1);
  return (
    <group>
      <Stars n={1800} r={150} size={0.35} />
      <mesh position={[-60, 55, -160]}><sphereGeometry args={[5, 24, 16]} /><meshBasicMaterial color="#f4f0e0" toneMapped={false} /></mesh>
      <mesh position={[-60, 55, -161]}><circleGeometry args={[13, 32]} /><meshBasicMaterial color="#9ab0e0" transparent opacity={0.12} depthWrite={false} /></mesh>
      <ambientLight intensity={0.6} color="#5a6aa0" />
      <directionalLight position={[-30, 40, -60]} intensity={1.5} color="#a8bcf0" />
      <directionalLight position={[20, 25, 30]} intensity={0.5} color="#8090c8" />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -50]}><planeGeometry args={[400, 400]} /><meshStandardMaterial color="#141c2a" roughness={1} /></mesh>
      <mesh geometry={rg}><meshStandardMaterial color="#2a2e36" roughness={0.9} /></mesh>
      {Array.from({ length: 56 }, (_, i) => { const z = 28 - i * 3; return <mesh key={"d" + i} position={[roadX(z), 0.02, z]} rotation={[-Math.PI / 2, 0, Math.atan(2.4 * 0.07 * Math.cos(z * 0.07))]}><planeGeometry args={[0.12, 1.2]} /><meshBasicMaterial color="#e8d070" /></mesh>; })}
      {mtn.map((m, i) => <group key={"m" + i} position={[m.x, 0, m.z]}><mesh position={[0, m.h / 2, 0]}><coneGeometry args={[m.w, m.h, 7]} /><meshStandardMaterial color="#2e3c5a" roughness={1} flatShading /></mesh>
        <mesh position={[0, m.h * 0.86, 0]}><coneGeometry args={[m.w * 0.28, m.h * 0.28, 7]} /><meshStandardMaterial color="#dfe8f4" roughness={0.8} flatShading /></mesh></group>)}
      {pines.map((p, i) => <mesh key={"p" + i} position={[p.x, p.h / 2, p.z]}><coneGeometry args={[p.h * 0.32, p.h, 6]} /><meshStandardMaterial color="#13261c" roughness={1} flatShading /></mesh>)}
      <group position={[cx, 0, cz]} rotation={[0, yaw, 0]}><Car /></group>
      <spotLight position={[cx, 0.6, cz]} target-position={[cx - dx * 6, 0, cz - 6]} angle={0.5} penumbra={0.6} intensity={30} distance={22} color="#fff0c8" />
      {/* the cottage at the destination */}
      {arrive ? <group position={COTTAGE}>
        <mesh position={[0, 1.1, 0]}><boxGeometry args={[3.2, 2.2, 2.6]} /><meshStandardMaterial color="#6a4a34" roughness={0.9} /></mesh>
        <mesh position={[0, 2.6, 0]} rotation={[0, Math.PI / 4, 0]}><coneGeometry args={[2.6, 1.4, 4]} /><meshStandardMaterial color="#3a2a22" roughness={0.9} /></mesh>
        {[-0.8, 0.8].map((x) => <mesh key={x} position={[x, 1.2, 1.31]}><planeGeometry args={[0.6, 0.6]} /><meshBasicMaterial color="#ffc860" toneMapped={false} /></mesh>)}
        <mesh position={[0, 0.7, 1.31]}><planeGeometry args={[0.6, 1.3]} /><meshBasicMaterial color="#ffb040" toneMapped={false} /></mesh>
        <pointLight position={[0, 1.4, 2.4]} intensity={6} distance={8} color="#ffb860" />
      </group> : null}
      {/* satellites crossing the night sky at the end */}
      {arrive && t > 152 ? Array.from({ length: 5 }, (_, i) => { const u = ((t - 152) * 0.05 + i * 0.21) % 1; return <mesh key={"st" + i} position={[COTTAGE[0] - 30 + 60 * u, 30 + i * 6, COTTAGE[2] - 40 - i * 5]}><sphereGeometry args={[0.25, 8, 6]} /><meshBasicMaterial color="#cfefff" toneMapped={false} /></mesh>; }) : null}
    </group>
  );
};
const RAHUL: HLook = { skin: "#c8946a", hair: "#16100a", hairStyle: "short", top: "#2a3a5a", topStyle: "shirt", vest: "#7a4a2a", bottom: "#2a2a34", bottomStyle: "pants", stubble: "#2a1a10", chappal: "plain" };
const Interior: React.FC<{ t: number }> = ({ t }) => {
  const p = hRest(); p.sit = 1; p.armL = [-1.25, -0.12]; p.armR = [-1.25, 0.12]; p.elbowL = -0.6; p.elbowR = -0.6; p.headYaw = t < 15.42 ? -0.35 : t < 19.3 ? -0.15 : 0; p.headPitch = t > 19.3 ? -0.45 * seg(t, 19.3, 20.4) : 0.05;
  p.eyes = 0.95; p.brow = t > 15.42 ? 0.7 : 0.1; p.smile = t > 15.42 ? -0.1 : 0.2; p.mouth = 0;
  return (
    <group>
      <Stars n={1600} r={120} size={0.3} />
      <ambientLight intensity={0.3} color="#4a5a90" />
      <pointLight position={[0.42, 1.0, 0.75]} intensity={2.5} distance={3} color="#8ad0ff" />
      <directionalLight position={[-3, 6, 6]} intensity={0.45} color="#9ab0e8" />
      <mesh position={[0, 0.82, 0.95]}><boxGeometry args={[1.8, 0.25, 0.6]} /><meshStandardMaterial color="#1a1c22" roughness={0.8} /></mesh>
      <mesh position={[-0.35, 1.0, 0.62]} rotation={[0.35, 0, 0]}><torusGeometry args={[0.19, 0.022, 10, 32]} /><meshStandardMaterial color="#0e0e12" roughness={0.6} /></mesh>
      <mesh position={[0.42, 1.08, 0.78]} rotation={[-0.25, -0.45, 0]}><boxGeometry args={[0.16, 0.3, 0.015]} /><meshStandardMaterial color="#0a0a0c" emissive="#7ac8ff" emissiveIntensity={1.2} /></mesh>
      {[-0.9, 0.9].map((x) => <mesh key={x} position={[x, 1.45, 0.75]} rotation={[0.35, 0, 0]}><boxGeometry args={[0.06, 0.9, 0.06]} /><meshStandardMaterial color="#14161c" /></mesh>)}
      <mesh position={[0, 1.88, 0.55]}><boxGeometry args={[1.9, 0.06, 0.4]} /><meshStandardMaterial color="#14161c" /></mesh>
      <mesh position={[-0.35, 0.5, -0.1]}><boxGeometry args={[0.6, 0.12, 0.6]} /><meshStandardMaterial color="#2a2420" /></mesh>
      <mesh position={[-0.35, 0.95, -0.42]}><boxGeometry args={[0.6, 0.9, 0.12]} /><meshStandardMaterial color="#2a2420" /></mesh>
      <group position={[-0.35, 0.32, -0.12]}><Human look={RAHUL} p={p as HPose} /></group>
    </group>
  );
};
// radio telescopes watching a quasar
const QUASAR: V = [-18, 26, -70];
const Dish: React.FC<{ at: V; t: number }> = ({ at, t }) => {
  const q = look(v3([at[0], at[1] + 2.2, at[2]]), v3(QUASAR));
  return (
    <group position={at}>
      <mesh position={[0, 1.1, 0]}><cylinderGeometry args={[0.18, 0.28, 2.2, 10]} /><meshStandardMaterial color="#c8ccd4" metalness={0.4} roughness={0.5} /></mesh>
      <group position={[0, 2.3, 0]} quaternion={q}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0.2]}><sphereGeometry args={[2.0, 32, 12, 0, Math.PI * 2, 0, 0.6]} /><meshStandardMaterial color="#e8ecf2" metalness={0.3} roughness={0.4} side={THREE.DoubleSide} /></mesh>
        <mesh position={[0, 0, 1.4]}><cylinderGeometry args={[0.03, 0.03, 1.6, 6]} /><meshStandardMaterial color="#888" /></mesh>
        <mesh position={[0, 0, 2.2]}><sphereGeometry args={[0.12 + 0.03 * Math.sin(t * 8), 10, 8]} /><meshBasicMaterial color="#38d8ff" toneMapped={false} /></mesh>
      </group>
    </group>
  );
};
const Observatory: React.FC<{ t: number }> = ({ t }) => {
  const dishes: V[] = [[-4, 0, -2], [0.5, 0, -4], [5, 0, -1.5]];
  const qp = v3(QUASAR);
  return (
    <group>
      <Stars n={2600} r={160} size={0.4} />
      <ambientLight intensity={0.4} color="#5a6aa0" />
      <directionalLight position={[10, 20, 10]} intensity={0.8} color="#c8d8ff" />
      <mesh rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[300, 300]} /><meshStandardMaterial color="#2a2830" roughness={1} /></mesh>
      {dishes.map((d, i) => <Dish key={i} at={d} t={t + i} />)}
      {/* the quasar: a blazing core, a hot disk and two jets */}
      <group position={QUASAR} rotation={[0.5, 0.3, 0.4]}>
        <mesh><sphereGeometry args={[1.0, 24, 16]} /><meshBasicMaterial color="#ffffff" toneMapped={false} /></mesh>
        <mesh><sphereGeometry args={[3.2, 24, 16]} /><meshBasicMaterial color="#9ad8ff" transparent opacity={0.18} depthWrite={false} /></mesh>
        <mesh rotation={[Math.PI / 2, 0, t * 0.4]}><ringGeometry args={[1.6, 5.2, 64]} /><meshBasicMaterial color="#ff9a40" transparent opacity={0.55} side={THREE.DoubleSide} depthWrite={false} /></mesh>
        {[-1, 1].map((s) => <mesh key={s} position={[0, s * 9, 0]} rotation={[s > 0 ? 0 : Math.PI, 0, 0]}><coneGeometry args={[1.2, 16, 16, 1, true]} /><meshBasicMaterial color="#7ac8ff" transparent opacity={0.22} side={THREE.DoubleSide} depthWrite={false} blending={THREE.AdditiveBlending} /></mesh>)}
      </group>
      {/* radio waves arriving at each dish */}
      {dishes.map((d, i) => [0, 1, 2, 3].map((j) => { const u = ((t * 0.5 + j / 4 + i * 0.1) % 1); const p = qp.clone().lerp(v3([d[0], 4.5, d[2]]), u); return <mesh key={`w${i}${j}`} position={p} quaternion={look(p, v3(d))}><ringGeometry args={[0.6, 0.75, 24]} /><meshBasicMaterial color="#38d8ff" transparent opacity={0.6 * (1 - Math.abs(u - 0.5) * 1.6)} side={THREE.DoubleSide} depthWrite={false} /></mesh>; }))}
      {dishes.slice(0, 2).map((d, i) => <Line key={"vl" + i} pts={[v3([d[0], 0.3, d[2]]), v3([dishes[i + 1][0], 0.3, dishes[i + 1][2]])]} color="#ffd23a" opacity={0.7} dashed />)}
    </group>
  );
};
// a city street where signals bounce off tall buildings
const City: React.FC<{ t: number }> = ({ t }) => {
  const blds = useMemo(() => Array.from({ length: 22 }, (_, i) => { const r = rng(700 + i); const side = i % 2 ? 1 : -1; return { x: side * (3 + r() * 6), z: -i * 2.2 + 6, h: 6 + r() * 14, w: 2 + r() * 1.6 }; }), []);
  const win = useMemo(() => { const c = document.createElement("canvas"); c.width = 64; c.height = 128; const x = c.getContext("2d")!; x.fillStyle = "#1a2030"; x.fillRect(0, 0, 64, 128);
    const q = rng(5); for (let j = 0; j < 16; j++) for (let i = 0; i < 4; i++) { x.fillStyle = q() > 0.45 ? "#ffd890" : "#2a3448"; x.fillRect(4 + i * 15, 4 + j * 7.8, 9, 5); } const tx = new THREE.CanvasTexture(c); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; return tx; }, []);
  const sky = v3([-6, 40, -10]), wall = v3([3.0, 9, -1.5]), phone = v3([-0.3, 1.0, 1.5]);
  const u = ((t - CITY) * 0.8) % 1;
  return (
    <group>
      <Stars n={900} r={150} size={0.35} />
      <ambientLight intensity={0.5} color="#6a7ab0" /><directionalLight position={[-10, 20, 10]} intensity={0.8} />
      <mesh rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[200, 200]} /><meshStandardMaterial color="#22252c" /></mesh>
      {blds.map((b, i) => <mesh key={i} position={[b.x, b.h / 2, b.z]}><boxGeometry args={[b.w, b.h, b.w]} /><meshStandardMaterial map={win} emissiveMap={win} emissive="#ffffff" emissiveIntensity={0.6} /></mesh>)}
      <mesh position={phone}><sphereGeometry args={[0.18, 16, 12]} /><meshBasicMaterial color="#1a73e8" toneMapped={false} /></mesh>
      <Line pts={[sky, wall, phone]} color="#ff4a5a" opacity={0.9} dashed />
      <Line pts={[sky, phone]} color="#5dff8a" opacity={0.35} dashed />
      <mesh position={u < 0.5 ? sky.clone().lerp(wall, u * 2) : wall.clone().lerp(phone, (u - 0.5) * 2)}><sphereGeometry args={[0.25, 12, 8]} /><meshBasicMaterial color="#ff8a9a" toneMapped={false} /></mesh>
      <mesh position={wall}><ringGeometry args={[0.4, 0.6, 24]} /><meshBasicMaterial color="#ff4a5a" transparent opacity={0.8} side={THREE.DoubleSide} /></mesh>
    </group>
  );
};

// ------------------------------------------------------------------ which set is on screen, and the cameras
type SetName = "road" | "interior" | "space" | "obs" | "city" | "arrive";
export const setAt = (t: number): SetName => t < LS[1] ? "road" : t < LS[4] ? "interior" : t < LS[15] ? "space" : t < LS[16] ? "obs" : t < CITY ? "space" : t < LS[18] ? "city" : t < LS[19] ? "space" : t < LS[20] ? "road" : t < LS[21] ? "interior" : "arrive";
function camAt(t: number): Cam {
  const k = (a: number, b: number) => seg(t, a, b);
  const set = setAt(t);
  if (set === "road" || set === "arrive") {
    const cz = carZ(t), cx = roadX(cz);
    if (set === "arrive") {
      if (t < LS[22]) return { pos: [cx - 1.5, 2.2, cz + 7.5 - 2 * k(LS[21], LS[22])], target: [(cx + COTTAGE[0]) / 2, 1.0, -38], fov: 48 };
      const r: V = [cx + 1.6, 0, cz + 0.3]; return { pos: [r[0] + 1.2, 0.5, r[2] + 3.4], target: L3([r[0], 1.6, r[2]], [r[0] - 6, 14, r[2] - 30], k(LS[22], LS[22] + 3)), fov: 52 };
    }
    return { pos: [cx + 3.0 - 0.8 * k(0, 4.8), 2.6 - 0.6 * k(0, 4.8), cz + 6.5], target: [cx, 0.6, cz - 3], fov: 44 };
  }
  if (set === "interior") {
    if (t < LS[3]) return { pos: [-0.62, 1.32, -0.55], target: [0.42, 1.05, 0.78], fov: 46 };
    if (t < LS[20]) { const tilt = k(19.2, 20.6); return { pos: [-0.3, 1.27 + 0.2 * tilt, 0.75 - 0.4 * tilt], target: L3([-0.35, 1.28, -0.12], [-0.3, 6, 2.5], tilt), fov: 40 }; }
    return { pos: [-0.62, 1.32, -0.55], target: [0.42, 1.05, 0.78], fov: 46 };
  }
  if (set === "obs") return { pos: [1.5 - 2 * k(LS[15], LS[16]), 1.6, 9], target: L3([0, 3, -3], [-6, 12, -30], k(LS[15], LS[15] + 3)), fov: 52 };
  if (set === "city") return { pos: [0.2, 2.0, 11], target: [1.0, 5.5, -2], fov: 52 };
  // space
  const P = homeP(t);
  if (t < LS[5]) { const z = k(LS[4], LS[4] + 3.4); return { pos: L3([P.x * 1.6, P.y * 1.6, P.z * 1.6], [3.5, 3.5, 14], z), target: L3([P.x, P.y, P.z], [0, 1.2, 0], z), fov: 44 }; }
  if (t < LS[6]) return { pos: L3([1, 4.5, 22], [-4, 8, 19], k(LS[5], LS[6])), target: [0, 0, 0], fov: 46 };
  if (t < LS[7]) { const s = SATS[0]; return { pos: L3([s.x + 1.6, s.y + 0.6, s.z + 2.2], [s.x + 0.9, s.y + 0.3, s.z + 1.4], k(LS[6], LS[7])), target: [s.x, s.y, s.z], fov: 38 }; }
  if (t < LS[9]) { const s = SATS[0]; const m = s.clone().add(P).multiplyScalar(0.5); return { pos: [m.x + 2.6, m.y + 1.2, m.z + 5.2], target: [m.x, m.y, m.z], fov: 44 }; }
  if (t < LS[10]) return { pos: [P.x * 1.8 + 0.5, P.y * 1.8 + 0.3, P.z * 1.8 + 1.2], target: [P.x, P.y, P.z], fov: 40 };
  if (t < LS[12]) return { pos: L3([1.5, 2.2, 13.5], [0.8, 1.6, 12.0], k(LS[10], LS[12])), target: [0.1, 0.8, 0.6], fov: 48 };
  if (t < LS[14]) return { pos: L3([0, 3.5, 15], [6, 4.5, 13], k(LS[12], LS[14])), target: [0, -0.5, 0], fov: 46 };
  if (t < LS[15]) return { pos: [0.5, 1.2, 6.5], target: [0, 0.2, 0], fov: 40 };
  if (t < LS[17]) return { pos: L3([2, 6, 15], [-3, 5, 14], k(LS[16], LS[17])), target: [0, 0.3, 0], fov: 46 };
  if (t < LS[18]) return { pos: [0.6, 0.8, 4.2], target: [0, 0.2, 0], fov: 42 };
  return { pos: L3([0, 6, 24], [5, 7, 22], k(LS[18], LS[19])), target: [0, 0.5, 0], fov: 48 };
}

const Space: React.FC<{ t: number }> = ({ t }) => {
  const P = homeP(t);
  const showGps = (t >= LS[4] && t < LS[6] + 0.3) || (t >= LS[12] && t < LS[14]) || (t >= LS[16] && t < LS[17]);
  const tri = t >= LS[10] && t < LS[12];
  const sig = SATS[0];
  const pulseK = t >= LS[7] && t < LS[10] ? ((t - LS[7]) * (t > LS[8] ? 1.2 : 0.5)) % 1 : -1;
  const pp = pulseK >= 0 ? sig.clone().lerp(P, pulseK) : null;
  const wob = t >= LS[14] && t < LS[15] ? seg(t, LS[14], LS[14] + 0.8) : 0;
  const tilt: [number, number] = wob > 0 ? [0.41 * Math.cos(t * 2.2) * wob * 0.35, 0.41 * Math.sin(t * 2.2) * wob * 0.35 + 0.41 * wob] : [0, 0];
  const iono = t >= LS[17] && t < CITY;
  const gnss = t >= LS[18] && t < LS[19];
  return (
    <group>
      <ambientLight intensity={0.25} />
      <directionalLight position={[6, 3, 9]} intensity={3.4} color="#fff4e0" />
      <Stars />
      <Earth rot={earthRot(t)} t={t} tilt={tilt} />
      {wob > 0 ? <group rotation={[tilt[0], 0, tilt[1]]}><Line pts={[v3([0, -1.7, 0]), v3([0, 1.7, 0])]} color="#ffd23a" opacity={wob} /></group> : null}
      {wob > 0 ? <Line pts={Array.from({ length: 65 }, (_, i) => { const a = (i / 64) * Math.PI * 2; return v3([Math.sin(0.41 * 0.35 + 0.41) * 1.7 * Math.sin(a) * 0.35, 1.62, Math.sin(0.41) * 1.7 * Math.cos(a) * 0.35]); })} color="#ffd23a" opacity={0.6 * wob} /> : null}
      {showGps ? <>
        {[0, 1, 2, 3, 4, 5].map((k) => <Line key={"o" + k} pts={ring(R_ORB, 55, k * Math.PI / 3)} color="#5ab8ff" opacity={0.35} />)}
        {gpsSats(t).map((p, i) => <group key={"g" + i} position={p} quaternion={look(p, new THREE.Vector3())} scale={t < LS[6] ? back(seg(t, LS[5] + i * 0.06, LS[5] + 0.4 + i * 0.06)) : 1}><Satellite s={0.16} glow={0.6} /></group>)}
        {t < LS[5] ? <Line pts={[P.clone().multiplyScalar(1.01), P.clone().normalize().multiplyScalar(R_ORB)]} color="#ffd23a" opacity={seg(t, LS[4] + 1.5, LS[4] + 2.2)} dashed /> : null}
      </> : null}
      {t < LS[5] ? <group position={P.clone().normalize().multiplyScalar(R_ORB)} quaternion={look(P.clone().normalize().multiplyScalar(R_ORB), P)}><Satellite s={0.2} glow={1} /></group> : null}
      {t >= LS[6] && t < LS[10] ? <group position={sig} quaternion={look(sig, P)}><Satellite s={0.22} glow={t >= LS[7] ? 1 : 0.3} /></group> : null}
      {t >= LS[7] && t < LS[8] ? [0, 1, 2].map((j) => { const u = ((t - LS[7]) * 0.6 + j / 3) % 1; return <mesh key={"wv" + j} position={sig} scale={0.2 + u * 3.2}><sphereGeometry args={[1, 32, 24]} /><meshBasicMaterial color="#38d8ff" transparent opacity={0.25 * (1 - u)} depthWrite={false} wireframe /></mesh>; }) : null}
      {pp ? <><mesh position={pp}><sphereGeometry args={[0.07, 16, 12]} /><meshBasicMaterial color="#aaf4ff" toneMapped={false} /></mesh><Line pts={[sig, pp]} color="#38d8ff" opacity={0.9} /></> : null}
      <Pin at={P} k={(t >= LS[4] && t < LS[5]) || (t >= LS[7] + 1 && t < LS[12]) ? 1 : 0} color={t >= LS[11] + 3 ? "#5dff8a" : "#ff3a5a"} />
      {tri ? <>
        {SATS.map((s, i) => { const on = seg(t, [LS[10] + 0.5, LS[10] + 4.6, LS[11] + 0.3, LS[11] + 3.0][i], [LS[10] + 1.7, LS[10] + 5.8, LS[11] + 1.5, LS[11] + 4.2][i]);
          return on > 0 ? <group key={"ts" + i}><group position={s} quaternion={look(s, P0)}><Satellite s={0.2} glow={1} color={SCOL[i]} /></group><Line pts={[s, P0]} color={SCOL[i]} opacity={0.6 * on} dashed /><Sphere c={s} r={RAD[i]} color={SCOL[i]} k={on} /></group> : null; })}
        {t > LS[10] + 5.8 ? <mesh position={CIRC.c} quaternion={new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), CIRC.u)}><torusGeometry args={[CIRC.r, 0.025, 8, 128, Math.PI * 2 * seg(t, LS[10] + 5.8, LS[10] + 7.2)]} /><meshBasicMaterial color="#ffffff" toneMapped={false} /></mesh> : null}
        {t > LS[11] + 1.6 ? [P0, MIRROR].map((q, i) => <mesh key={"pt" + i} position={q} scale={0.09 * back(seg(t, LS[11] + 1.6 + i * 0.2, LS[11] + 2.1 + i * 0.2)) * (i === 1 && t > LS[11] + 3.0 ? 1 - 0.6 * seg(t, LS[11] + 3.0, LS[11] + 3.8) : 1)}><sphereGeometry args={[1, 16, 12]} /><meshBasicMaterial color={i === 0 ? "#5dff8a" : "#ff4040"} toneMapped={false} /></mesh>) : null}
      </> : null}
      <Warp k={seg(t, LS[12] + 1.2, LS[12] + 2.5) * (1 - seg(t, LS[13] - 0.3, LS[13] + 0.2))} />
      {/* control stations uploading corrections */}
      {t >= LS[16] && t < LS[17] ? STATIONS.map((s, i) => { const sp = v3(s).normalize(); const target = gpsSats(t)[(i * 7) % 31]; const u = ((t - LS[16]) * 0.7 + i * 0.25) % 1;
        return <group key={"cs" + i}><Pin at={sp} k={seg(t, LS[16] + 0.4 + i * 0.3, LS[16] + 0.9 + i * 0.3)} color="#ffd23a" s={0.07} /><Line pts={[sp.clone().multiplyScalar(1.02), target]} color="#ffd23a" opacity={0.55} dashed />
          <mesh position={sp.clone().multiplyScalar(1.02).lerp(target, u)}><sphereGeometry args={[0.06, 10, 8]} /><meshBasicMaterial color="#ffe080" toneMapped={false} /></mesh></group>; }) : null}
      {/* the ionosphere shell slowing a pulse */}
      {iono ? <>
        <mesh scale={1.22}><sphereGeometry args={[1, 64, 48]} /><meshBasicMaterial color="#b06aff" transparent opacity={0.16} depthWrite={false} side={THREE.DoubleSide} /></mesh>
        <mesh scale={1.22}><sphereGeometry args={[1, 36, 24]} /><meshBasicMaterial color="#d8a0ff" wireframe transparent opacity={0.18} depthWrite={false} /></mesh>
        {(() => { const top = v3([0.6, 2.6, 2.4]); const into = homeP(t).clone().multiplyScalar(1.22); const u = ((t - LS[17]) * 0.5) % 1; const pos = u < 0.5 ? top.clone().lerp(into, u * 2) : into.clone().lerp(homeP(t), (u - 0.5) * 2);
          return <><Line pts={[top, into, homeP(t)]} color="#38d8ff" opacity={0.7} dashed /><mesh position={pos} scale={u < 0.5 ? 1 : 1.6}><sphereGeometry args={[0.05, 12, 8]} /><meshBasicMaterial color={u < 0.5 ? "#aaf4ff" : "#d8a0ff"} toneMapped={false} /></mesh></>; })()}
      </> : null}
      {/* GPS, GLONASS, Galileo and NavIC together */}
      {gnss ? <>
        {GNSS.map((g, gi) => { const on = seg(t, LS[18] + 0.3 + gi * 1.2, LS[18] + 1.2 + gi * 1.2); return on > 0 ? <group key={g.name}>
          {Array.from({ length: g.planes }, (_, k) => <Line key={k} pts={ring(g.r, g.inc, k * (2 * Math.PI / g.planes) + gi * 0.4)} color={g.color} opacity={0.35 * on} />)}
          {Array.from({ length: g.planes * g.per }, (_, j) => { const k = j % g.planes, m = Math.floor(j / g.planes); const p = orbitPt(g.r, g.inc, k * (2 * Math.PI / g.planes) + gi * 0.4, m * (2 * Math.PI / g.per) + k * 0.3 + t * 0.1 * (1 + gi * 0.1));
            return <mesh key={j} position={p} scale={on}><sphereGeometry args={[0.07, 8, 6]} /><meshBasicMaterial color={g.color} toneMapped={false} /></mesh>; })}
        </group> : null; })}
        {seg(t, LS[18] + 3.2, LS[18] + 4.2) > 0 ? [0, 1, 2, 3, 4, 5, 6].map((j) => { const lon = [32.5, 55, 83, 111.75, 129.5, 55, 111.75][j] * Math.PI / 180; const inc = j >= 5 ? 0.5 * Math.sin(t * 0.4 + j) : 0;
          const local = new THREE.Vector3(-Math.cos((lon + Math.PI) ) * Math.cos(inc), Math.sin(inc), Math.sin(lon + Math.PI) * Math.cos(inc)).multiplyScalar(6.6);
          const p = local.applyAxisAngle(new THREE.Vector3(0, 1, 0), earthRot(t)); return <mesh key={"nv" + j} position={p} scale={seg(t, LS[18] + 3.2 + j * 0.1, LS[18] + 3.8 + j * 0.1) * 1.4}><sphereGeometry args={[0.09, 10, 8]} /><meshBasicMaterial color="#ff9a2a" toneMapped={false} /></mesh>; }) : null}
      </> : null}
    </group>
  );
};

export const Scene: React.FC<{ t: number }> = ({ t }) => {
  const set = setAt(t);
  return (
    <>
      <Rig cam={camAt(t)} />
      {set === "road" ? <Road t={t} /> : set === "arrive" ? <Road t={t} arrive /> : set === "interior" ? <Interior t={t} /> : set === "obs" ? <Observatory t={t} /> : set === "city" ? <City t={t} /> : <Space t={t} />}
      {set === "arrive" && t > LS[21] + 3.3 ? (() => { const cz = carZ(t), cx = roadX(cz); const p = hRest(); p.headPitch = t > LS[22] ? -0.7 : 0; p.smile = 0.6; p.eyes = 0.9; p.armL = [0.1, -0.15]; p.armR = [0.1, 0.15]; return <group position={[cx + 1.6, 0, cz + 0.3]} rotation={[0, Math.PI * 0.85, 0]}><Human look={RAHUL} p={p as HPose} /></group>; })() : null}
    </>
  );
};

// ------------------------------------------------------------------ 2D: theme, phone, cards, chapters, captions
export const C = { cyan: "#38d8ff", pink: "#ff4fd8", yellow: "#ffd23a", green: "#5dff8a", red: "#ff4a5a", orange: "#ff9a2a", ink: "#ffffff", dim: "rgba(255,255,255,0.66)", dark: "#0b1020" };
export const POP = "'Poppins', sans-serif", MONO = "'JetBrains Mono', monospace";
export const pop = (t: number, at: number, d = 0.35): React.CSSProperties => { const k = clamp((t - at) / d); return { opacity: clamp(k * 3), transform: `scale(${0.4 + 0.6 * back(k)})` }; };
export const Card: React.FC<{ style?: React.CSSProperties; children?: React.ReactNode }> = ({ style, children }) => (
  <div style={{ background: "linear-gradient(160deg, rgba(12,20,44,0.88), rgba(6,10,26,0.88))", border: "2px solid rgba(90,184,255,0.5)", borderRadius: 26, boxShadow: "0 0 40px rgba(56,216,255,0.22), 0 20px 50px rgba(0,0,0,0.55)", color: C.ink, fontFamily: POP, ...style }}>{children}</div>
);
const Chip: React.FC<{ t: number; at: number; until: number; x?: number; y: number; color?: string; children: React.ReactNode; right?: boolean }> = ({ t, at, until, x = 60, y, color = C.cyan, children, right }) => (t < at || t > until ? null :
  <div style={{ position: "absolute", top: y, [right ? "right" : "left"]: x, ...pop(t, at), opacity: clamp((t - at) * 4) * (1 - clamp((t - until + 0.25) * 4)) }}>
    <Card style={{ padding: "14px 24px", fontSize: 36, fontWeight: 800, borderColor: color, color }}>{children}</Card>
  </div>);
const Center: React.FC<{ t: number; at: number; until: number; y?: number; children: React.ReactNode }> = ({ t, at, until, y = 210, children }) => (t < at || t > until ? null :
  <div style={{ position: "absolute", top: y, left: 40, right: 40, display: "flex", justifyContent: "center", ...pop(t, at), opacity: clamp((t - at) * 4) * (1 - clamp((t - until + 0.25) * 4)) }}>{children}</div>);
export const MapScreen: React.FC<{ t: number; drift?: number; route?: number; offline?: boolean; turn?: boolean; nosignal?: boolean; acc?: number }> = ({ t, drift = 0, route = 0, offline, turn, nosignal, acc = 0 }) => {
  const dotY = 600 - route * 260, dotX = 206 + Math.sin(route * 3) * 30;
  return (
    <div style={{ position: "absolute", inset: 0, background: "#1b2230" }}>
      <svg width={412} height={872} viewBox="0 0 412 872" style={{ position: "absolute" }}>
        <rect width={412} height={872} fill="#1d2433" />
        {[[30, 90, 120, 90], [250, 120, 130, 110], [40, 640, 120, 80], [260, 640, 110, 120], [40, 300, 110, 140], [270, 330, 110, 120]].map(([x, y, w, h], i) => <rect key={i} x={x} y={y} width={w} height={h} rx={10} fill="#273046" />)}
        <path d="M 206 900 C 200 700, 240 600, 210 470 S 140 260, 220 -20" stroke="#3a4560" strokeWidth={46} fill="none" />
        <path d="M 206 900 C 200 700, 240 600, 210 470 S 140 260, 220 -20" stroke="#4a90ff" strokeWidth={14} fill="none" strokeDasharray={route > 0 ? undefined : "0"} opacity={0.95} />
        <path d="M 210 470 L 60 430" stroke="#3a4560" strokeWidth={34} />
      </svg>
      <div style={{ position: "absolute", left: dotX - 15 + drift * 150, top: dotY - 15 - drift * 300, width: 30, height: 30, borderRadius: 15, background: drift > 0.05 ? C.red : "#1a73e8", border: "4px solid #fff", boxShadow: "0 0 0 10px rgba(26,115,232,0.25)" }} />
      {acc > 0 ? <div style={{ position: "absolute", left: dotX - 70 * acc, top: dotY - 70 * acc, width: 140 * acc, height: 140 * acc, borderRadius: "50%", background: "rgba(26,115,232,0.18)", border: "2px solid rgba(26,115,232,0.6)" }} /> : null}
      {turn ? <div style={{ position: "absolute", left: 16, right: 16, top: 74, height: 110, borderRadius: 22, background: "#0f7b4a", display: "flex", alignItems: "center", gap: 18, padding: "0 22px", color: "#fff", fontFamily: POP, fontWeight: 800 }}>
        <svg width={56} height={56} viewBox="0 0 24 24"><path d="M14 20V10H6l3-3M6 10l3 3" fill="none" stroke="#fff" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" /></svg><div><div style={{ fontSize: 40 }}>500 m</div><div style={{ fontSize: 22, opacity: 0.85 }}>Baayein mudein</div></div></div> : null}
      {offline ? <div style={{ position: "absolute", left: 16, right: 16, bottom: 30, height: 80, borderRadius: 20, background: "rgba(10,14,24,0.9)", border: `2px solid ${C.green}`, display: "flex", alignItems: "center", justifyContent: "center", color: C.green, fontFamily: POP, fontWeight: 800, fontSize: 28 }}>✓ Offline map saved</div> : null}
      <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 56, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 30px", color: "#fff", fontFamily: POP, fontWeight: 700, fontSize: 20 }}>
        <span>10:0{Math.floor(t / 30) % 10}</span><span style={{ color: nosignal ? C.red : "#fff" }}>{nosignal ? "✗ No signal" : "4G ▮▮▮"}  ·  GPS ●</span>
      </div>
    </div>
  );
};
export const Phone: React.FC<{ style?: React.CSSProperties; children?: React.ReactNode }> = ({ style, children }) => (
  <div style={{ position: "absolute", width: 440, height: 900, borderRadius: 64, background: "#0d0f16", padding: 14, boxSizing: "border-box", boxShadow: "0 40px 90px rgba(0,0,0,0.65), 0 0 70px rgba(56,216,255,0.3)", ...style }}>
    <div style={{ width: "100%", height: "100%", borderRadius: 52, overflow: "hidden", position: "relative" }}>{children}</div>
  </div>
);
const Graphics: React.FC<{ t: number }> = ({ t }) => {
  const k = (a: number, b: number) => seg(t, a, b);
  const ns = Math.floor((t * 1e9) % 1e9).toString();
  return (
    <>
      {/* story: the phone on the dashboard */}
      {t >= LS[1] && t < LS[3] ? <div style={{ position: "absolute", inset: 0, opacity: k(LS[1], LS[1] + 0.4) * (1 - k(LS[3] - 0.4, LS[3])) }}>
        <Phone style={{ left: 320, top: 230, transform: `rotate(${-3 + Math.sin(t * 0.8)}deg)` }}><MapScreen t={t} turn={t < LS[2]} nosignal={t >= LS[2] + 0.6} route={k(LS[1], LS[3])} /></Phone>
        <Chip t={t} at={LS[2] + 0.8} until={LS[3]} y={300} color={C.red}>✗ No Internet</Chip>
        <Chip t={t} at={LS[2] + 3.2} until={LS[3]} y={1050} right color={C.cyan}>● dot abhi bhi chal raha</Chip>
      </div> : null}
      <Center t={t} at={LS[3] + 2.4} until={LS[4]} y={200}><span style={{ fontFamily: POP, fontWeight: 900, fontSize: 210, color: C.yellow, textShadow: "0 0 50px rgba(255,210,58,0.8)" }}>?</span></Center>
      {/* space beats */}
      <Center t={t} at={LS[4] + 1.6} until={LS[5]}><Card style={{ padding: "16px 30px", textAlign: "center" }}><div style={{ fontWeight: 900, fontSize: 70, color: C.yellow }}>{Math.round(20200 * k(LS[4] + 1.6, LS[4] + 3.0)).toLocaleString("en-IN")} km</div><div style={{ fontSize: 30, color: C.dim }}>upar</div></Card></Center>
      <Center t={t} at={LS[5] + 1.0} until={LS[6]}><div style={{ display: "flex", gap: 20 }}>
        <Card style={{ padding: "16px 26px", textAlign: "center" }}><div style={{ fontWeight: 900, fontSize: 62, color: C.cyan }}>{Math.round(31 * k(LS[5] + 1.0, LS[5] + 2.2))}</div><div style={{ fontSize: 26, color: C.dim }}>satellites</div></Card>
        <Card style={{ padding: "16px 26px", textAlign: "center", ...pop(t, LS[5] + 2.0) }}><div style={{ fontWeight: 900, fontSize: 62, color: C.pink }}>6</div><div style={{ fontSize: 26, color: C.dim }}>orbit planes</div></Card>
        <Card style={{ padding: "16px 26px", textAlign: "center", ...pop(t, LS[5] + 3.4) }}><div style={{ fontWeight: 900, fontSize: 62, color: C.green }}>2×</div><div style={{ fontSize: 26, color: C.dim }}>chakkar / din</div></Card>
      </div></Center>
      <Center t={t} at={LS[6] + 0.8} until={LS[7]}><Card style={{ padding: "24px 32px", textAlign: "center" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 20, justifyContent: "center" }}><svg width={84} height={84} viewBox="-50 -50 100 100">{[0, 60, 120].map((a) => <ellipse key={a} rx={44} ry={16} fill="none" stroke={C.cyan} strokeWidth={4} transform={`rotate(${a + t * 40})`} />)}<circle r={9} fill={C.yellow} /></svg><div style={{ fontSize: 40, fontWeight: 800 }}>Atomic Clock</div></div>
        <div style={{ marginTop: 12, fontFamily: MONO, fontWeight: 700, fontSize: 50, color: C.green }}>22:00:0{Math.floor(t % 10)}.<span style={{ color: C.yellow }}>{"000000000".slice(ns.length) + ns}</span></div>
        <div style={{ marginTop: 8, fontSize: 30, color: C.dim, opacity: k(LS[6] + 3.2, LS[6] + 3.8) }}>1 nanosecond = second ka arabvaan hissa</div></Card></Center>
      {t >= LS[7] + 1.4 && t < LS[8] ? <div style={{ position: "absolute", left: 60, top: 190, display: "flex", flexDirection: "column", gap: 16 }}>
        {[["CODE", "PRN 07", C.cyan, 2.6], ["JAGAH", "orbit x, y, z", C.pink, 4.2], ["SAMAY", "22:00:00.000000", C.yellow, 6.0]].map(([a, b, c, d]) => (
          <div key={a as string} style={pop(t, LS[7] + (d as number))}><Card style={{ padding: "12px 22px", fontSize: 32, display: "flex", gap: 16, alignItems: "center", borderColor: c as string }}><span style={{ color: c as string, fontWeight: 900 }}>{a}</span><span style={{ fontFamily: MONO }}>{b}</span></Card></div>))}
      </div> : null}
      <Center t={t} at={LS[8] + 1.2} until={LS[9]}><Card style={{ padding: "16px 30px", textAlign: "center" }}><div style={{ fontWeight: 900, fontSize: 64, color: C.yellow }}>{Math.round(70 * k(LS[8] + 2.0, LS[8] + 4.2))} ms</div><div style={{ fontSize: 28, color: C.dim }}>3,00,000 km/s ki raftaar se</div></Card></Center>
      <Center t={t} at={LS[9] + 2.6} until={LS[10]}><Card style={{ padding: "20px 28px", textAlign: "center" }}>
        <div style={{ fontSize: 46, fontWeight: 900 }}><span style={{ color: C.green }}>Doori</span> = <span style={{ color: C.yellow }}>Raftaar</span> × <span style={{ color: C.cyan }}>Samay</span></div>
        <div style={{ marginTop: 12, fontFamily: MONO, fontSize: 34, opacity: k(LS[9] + 4.4, LS[9] + 5.0) }}>3,00,000 × 0.067 s ≈ <b style={{ color: C.green }}>20,100 km</b></div></Card></Center>
      <Chip t={t} at={LS[10] + 2.0} until={LS[10] + 4.5} y={200} color={C.cyan}>1 satellite = 1 gola</Chip>
      <Chip t={t} at={LS[10] + 6.0} until={LS[11]} y={200} color={C.pink}>2 satellite = 1 ghera</Chip>
      <Chip t={t} at={LS[11] + 1.8} until={LS[11] + 4.6} y={200} color={C.yellow}>3 satellite = 2 point</Chip>
      <Center t={t} at={LS[11] + 4.8} until={LS[12]} y={190}><Card style={{ padding: "16px 28px", textAlign: "center" }}><div style={{ fontWeight: 900, fontSize: 52, color: C.green, letterSpacing: 2 }}>TRILATERATION</div><div style={{ fontSize: 28, color: C.dim }}>4 satellite = jagah + sahi samay</div></Card></Center>
      <Center t={t} at={LS[12] + 2.0} until={LS[13]} y={180}><Card style={{ padding: "18px 26px" }}>
        <div style={{ display: "flex", gap: 26, alignItems: "center" }}>
          {[["Dharti", 0, "#ffffff"], ["Satellite", 38 * k(LS[12] + 4.4, LS[12] + 7.0), C.yellow]].map(([n, gain, c]) => <div key={n as string} style={{ textAlign: "center" }}><div style={{ fontSize: 28, color: C.dim }}>{n}</div><div style={{ fontFamily: MONO, fontSize: 38, fontWeight: 700, color: c as string }}>{String(Math.floor(t * 1000) % 1000000 + Math.round(gain as number))} µs</div></div>)}
        </div>
        <div style={{ marginTop: 10, textAlign: "center", fontWeight: 900, fontSize: 54, color: C.yellow, opacity: k(LS[12] + 6.0, LS[12] + 6.6) }}>+38 µs / din</div></Card></Center>
      {t >= LS[13] && t < LS[14] - 0.1 ? <div style={{ position: "absolute", inset: 0, opacity: k(LS[13], LS[13] + 0.4) * (1 - k(LS[14] - 0.5, LS[14] - 0.1)) }}>
        <Phone style={{ left: 320, top: 230 }}><MapScreen t={t} route={0.4} drift={k(LS[13] + 1.0, LS[13] + 3.8) * (1 - k(LS[13] + 5.0, LS[13] + 6.0))} /></Phone>
        <Chip t={t} at={LS[13] + 2.6} until={LS[13] + 5.2} y={200} color={C.red}>✗ 10 km / din galat</Chip>
        <Chip t={t} at={LS[13] + 5.4} until={LS[14]} y={1060} color={C.green}>✓ ghadi pehle se dheemi</Chip>
      </div> : null}
      <Chip t={t} at={LS[14] + 1.6} until={LS[15]} y={200} color={C.yellow}>Dharti ki dagmagaahat</Chip>
      <Chip t={t} at={LS[15] + 1.4} until={LS[16]} y={190} color={C.cyan}>Radio telescopes · VLBI</Chip>
      <Chip t={t} at={LS[15] + 4.0} until={LS[16]} y={300} color={C.orange}>Quasar · arabon prakash varsh door</Chip>
      <Chip t={t} at={LS[16] + 1.2} until={LS[17]} y={200} color={C.yellow}>Ground control · roz update</Chip>
      <Chip t={t} at={LS[17] + 2.2} until={CITY - 0.1} y={200} color={C.pink}>Ionosphere · signal dheema</Chip>
      <Chip t={t} at={CITY + 0.3} until={LS[18]} y={200} color={C.red}>Multipath · imaarat se takraav</Chip>
      {t >= LS[18] && t < LS[19] ? <div style={{ position: "absolute", left: 60, top: 180, display: "flex", flexDirection: "column", gap: 12 }}>
        {[["GPS · USA", C.cyan, 0.3], ["GLONASS · Russia", C.red, 1.5], ["Galileo · Europe", C.green, 2.7], ["NavIC · Bharat", C.orange, 3.4]].map(([n, c, d]) => <div key={n as string} style={pop(t, LS[18] + (d as number))}><Card style={{ padding: "10px 20px", fontSize: 30, fontWeight: 800, color: c as string, borderColor: c as string }}>● {n}</Card></div>)}
      </div> : null}
      {/* A-GPS */}
      {t >= LS[19] && t < LS[20] ? <div style={{ position: "absolute", inset: 0, opacity: k(LS[19], LS[19] + 0.4) * (1 - k(LS[20] - 0.4, LS[20])) }}>
        <Phone style={{ left: 320, top: 300, transform: "scale(0.85)" }}><MapScreen t={t} route={0.5} /></Phone>
        <svg width={1080} height={1250} style={{ position: "absolute", left: 0, top: 0 }}>
          <g transform="translate(150,520)"><path d="M0 0 L-40 160 M0 0 L40 160 M-28 110 L28 110 M-18 60 L18 60" stroke="#c8ccd4" strokeWidth={6} /><circle r={10} fill={C.yellow} />{[1, 2, 3].map((i) => <path key={i} d={`M ${-14 * i} ${-14 * i} A ${20 * i} ${20 * i} 0 0 1 ${14 * i} ${-14 * i}`} stroke={C.yellow} strokeWidth={4} fill="none" opacity={((t * 2 + i) % 3) / 3} />)}</g>
          <path d="M 170 520 Q 330 420 420 560" stroke={C.yellow} strokeWidth={5} strokeDasharray="12 10" fill="none" opacity={k(LS[19] + 0.8, LS[19] + 1.4)} />
          {[[300, 120], [540, 80], [800, 130]].map(([x, y], i) => <g key={i} opacity={k(LS[19] + 4.6 + i * 0.3, LS[19] + 5.1 + i * 0.3)}><rect x={x - 12} y={y - 12} width={24} height={24} fill="#d8a838" /><rect x={x - 46} y={y - 6} width={28} height={12} fill="#2a5ac8" /><rect x={x + 18} y={y - 6} width={28} height={12} fill="#2a5ac8" />
            <line x1={x} y1={y} x2={540} y2={560} stroke={C.cyan} strokeWidth={4} strokeDasharray="10 8" /></g>)}
        </svg>
        <Chip t={t} at={LS[19] + 1.0} until={LS[20]} y={760} color={C.yellow}>Internet = sirf madad</Chip>
        <Chip t={t} at={LS[19] + 6.4} until={LS[20]} y={1060} right color={C.cyan}>Location = aasmaan se</Chip>
      </div> : null}
      {/* offline map */}
      {t >= LS[20] && t < LS[21] ? <div style={{ position: "absolute", inset: 0, opacity: k(LS[20], LS[20] + 0.4) * (1 - k(LS[21] - 0.4, LS[21])) }}>
        <Phone style={{ left: 320, top: 230 }}><MapScreen t={t} offline nosignal route={k(LS[20], LS[21])} acc={0.6} /></Phone>
      </div> : null}
      {/* follow */}
      <Center t={t} at={LS[23] - 0.1} until={END} y={560}><Card style={{ padding: "24px 32px", display: "flex", alignItems: "center", gap: 24 }}>
        <div style={{ width: 96, height: 96, borderRadius: 48, background: `conic-gradient(${C.yellow}, ${C.pink}, ${C.cyan}, ${C.yellow})`, padding: 5, boxSizing: "border-box" }}><div style={{ width: "100%", height: "100%", borderRadius: "50%", background: C.dark }} /></div>
        <div><div style={{ fontWeight: 800, fontSize: 38 }}>@anshul_rathaur47</div><div style={{ fontSize: 26, color: C.dim }}>Science · Tech · Kahaniyaan</div></div>
        <div style={{ padding: "16px 28px", borderRadius: 18, background: t > LS[23] + 1.0 ? "rgba(255,255,255,0.12)" : `linear-gradient(150deg, ${C.cyan}, ${C.pink})`, border: t > LS[23] + 1.0 ? `2px solid ${C.green}` : "none", color: t > LS[23] + 1.0 ? C.green : "#fff", fontWeight: 800, fontSize: 30 }}>{t > LS[23] + 1.0 ? "Following ✓" : "Follow"}</div>
      </Card></Center>
    </>
  );
};
const ChapterUI: React.FC<{ t: number }> = ({ t }) => {
  let ci = -1; CHAPTERS.forEach((c, i) => { if (t >= c[0]) ci = i; });
  if (ci < 0) return null;
  const [at, n, name] = CHAPTERS[ci];
  const card = clamp((t - at) / 0.3) * (1 - clamp((t - at - 1.5) / 0.3));
  return (
    <>
      {card > 0 ? <div style={{ position: "absolute", top: 760, left: 0, right: 0, display: "flex", justifyContent: "center", opacity: card, transform: `scale(${0.9 + 0.1 * card})` }}>
        <div style={{ padding: "22px 46px", borderRadius: 26, background: "rgba(5,8,20,0.88)", border: `2px solid ${C.cyan}`, boxShadow: "0 0 60px rgba(56,216,255,0.45)", textAlign: "center" }}>
          <div style={{ fontFamily: MONO, fontSize: 30, letterSpacing: 8, color: C.cyan }}>CHAPTER {n}</div>
          <div style={{ fontFamily: POP, fontWeight: 900, fontSize: 64, color: "#fff", marginTop: 6 }}>{name}</div>
        </div>
      </div> : null}
      <div style={{ position: "absolute", top: 110, left: 60, display: "flex", alignItems: "center", gap: 12, opacity: clamp((t - at - 1.6) / 0.4) }}>
        <div style={{ padding: "6px 14px", borderRadius: 10, background: C.cyan, color: C.dark, fontFamily: MONO, fontWeight: 800, fontSize: 22 }}>{n}/9</div>
        <div style={{ fontFamily: POP, fontWeight: 700, fontSize: 26, color: "rgba(255,255,255,0.85)" }}>{name}</div>
      </div>
      <div style={{ position: "absolute", top: 96, left: 60, right: 60, height: 5, borderRadius: 3, background: "rgba(255,255,255,0.12)" }}><div style={{ width: `${(t / END) * 100}%`, height: "100%", borderRadius: 3, background: `linear-gradient(90deg, ${C.cyan}, ${C.pink})` }} /></div>
    </>
  );
};
const Caption: React.FC<{ t: number }> = ({ t }) => {
  const i = PHRASES.findIndex((p, j) => t >= p.words[0].s - 0.05 && t < (PHRASES[j + 1]?.words[0].s ?? p.end + 0.6));
  if (i < 0) return null;
  return (
    <div style={{ position: "absolute", top: 1290, left: 40, right: 40, display: "flex", flexWrap: "wrap", justifyContent: "center", alignItems: "center", columnGap: 18, rowGap: 4 }}>
      {PHRASES[i].words.map((w, j) => { const k = clamp((t - w.s + 0.03) / 0.14); const m = clamp((t - w.s - 0.02) / 0.16);
        if (k <= 0) return <span key={j} style={{ visibility: "hidden", fontFamily: POP, fontWeight: 900, fontSize: 66, padding: w.k ? "0 14px" : 0 }}>{w.t}</span>;
        const sc = 1.28 - 0.28 * back(k, 2);
        return w.k ? <span key={j} style={{ position: "relative", display: "inline-block", padding: "0 14px", transform: `scale(${sc}) rotate(-2deg)` }}>
          <span style={{ position: "absolute", left: 0, top: 8, bottom: 4, width: `${m * 100}%`, borderRadius: 12, background: C.yellow, boxShadow: "0 6px 0 #c88a10" }} />
          <span style={{ position: "relative", fontFamily: POP, fontWeight: 900, fontSize: 70, color: m > 0.55 ? C.dark : "#fff" }}>{w.t}</span></span>
          : <span key={j} style={{ display: "inline-block", fontFamily: POP, fontWeight: 900, fontSize: 66, color: "#fff", transform: `scale(${sc})`, textShadow: "0 5px 0 rgba(0,0,0,0.45), 0 0 26px rgba(0,0,0,0.7)" }}>{w.t}</span>; })}
    </div>
  );
};

// transitions: zoom-through at chapters, whip-pans inside them
const trFx = (t: number) => {
  for (const b of ZOOMS) { if (t > b - 0.32 && t < b + 0.38) { const out = t < b; const u = out ? (t - (b - 0.32)) / 0.32 : (t - b) / 0.38; return { tf: out ? `scale(${1 + 0.8 * u * u})` : `scale(${0.75 + 0.25 * back(u, 1.2)})`, blur: out ? 22 * u * u : 16 * (1 - u), mb: 0, flash: Math.max(0, 1 - Math.abs(t - b) / 0.12) }; } }
  for (const b of WHIPS) { if (t > b - 0.22 && t < b + 0.26) { const out = t < b; const u = out ? (t - (b - 0.22)) / 0.22 : (t - b) / 0.26; return { tf: out ? `translateX(${-600 * u * u}px)` : `translateX(${600 * (1 - u) * (1 - u)}px)`, blur: 0, mb: out ? 80 * u : 80 * (1 - u), flash: 0 }; } }
  return { tf: "none", blur: 0, mb: 0, flash: 0 };
};
export const GPSStory: React.FC = () => {
  const frame = useCurrentFrame(); const t = frame / FPS;
  const fx = trFx(t);
  const fade = Math.min(clamp(t / 0.4), clamp((END - t) / 1.0));
  const set = setAt(t);
  const dim = (t >= LS[1] && t < LS[3]) || (t >= LS[13] && t < LS[14]) || (t >= LS[19] && t < LS[21]) ? 0.55 : 0;
  const filters = [fx.mb > 0.5 ? "url(#whipmb)" : "", fx.blur > 0.3 ? `blur(${fx.blur.toFixed(1)}px)` : "", set === "road" || set === "arrive" || set === "interior" ? "saturate(1.05) contrast(1.08)" : "saturate(1.12) contrast(1.06)"].filter(Boolean).join(" ");
  return (
    <AbsoluteFill style={{ backgroundColor: "#02040c" }}>
      <Fonts />
      <svg width={0} height={0} style={{ position: "absolute" }}><defs><filter id="whipmb" x="-30%" y="0%" width="160%" height="100%"><feGaussianBlur stdDeviation={`${fx.mb.toFixed(1)} 0`} /></filter></defs></svg>
      <AbsoluteFill style={{ transform: fx.tf, filter: filters }}>
        <AbsoluteFill><ThreeCanvas width={1080} height={1920} gl={{ antialias: true }} camera={{ fov: 40, position: [0, 0, 9] }}><Scene t={t} /></ThreeCanvas></AbsoluteFill>
        <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(0,0,0,0) 50%, rgba(0,0,12,0.6) 100%)" }} />
        {dim > 0 ? <AbsoluteFill style={{ background: "#02040c", opacity: dim }} /> : null}
        <Graphics t={t} />
      </AbsoluteFill>
      {/* cinematic bars on the story parts */}
      {set === "road" || set === "arrive" ? <><div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 70, background: "#000" }} /><div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 70, background: "#000" }} /></> : null}
      <ChapterUI t={t} />
      <Caption t={t} />
      <div style={{ position: "absolute", left: 0, right: 0, top: 1590, textAlign: "center", fontFamily: POP, fontWeight: 700, fontSize: 26, color: "rgba(255,255,255,0.45)" }}>@anshul_rathaur47</div>
      <AbsoluteFill style={{ backgroundColor: "#cfefff", opacity: fx.flash * 0.5 }} />
      <AbsoluteFill style={{ backgroundColor: "#000", opacity: 1 - fade }} />
    </AbsoluteFill>
  );
};
