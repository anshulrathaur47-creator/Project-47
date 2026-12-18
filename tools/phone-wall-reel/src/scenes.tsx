import React from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";
import { DAY3_SCENES } from "./day3";
import { DAY4_SCENES } from "./day4";
import { MUSE_SCENES } from "./muse";
import { Bg, C, Chip, DISPLAY, Glass, HEAVY, Icon, MONO, Phone, ReelScreen, Stamp, back, clamp, eOut, eio, k01, pop, rise, typed } from "./ui";

// Scene components for the "phone wall" reel. Each gets lt = seconds since its scene start (negative while it flies in).
export type SceneProps = { lt: number; d: number; handle: string };
type Sfx = "click" | "pop" | "ding" | "typing" | "whoosh" | "boom" | "sparkle" | "shutter" | "punch" | "glitch" | "riser";
export type Cue = { at: number; sfx: Sfx; vol?: number; dur?: number };

const shake = (lt: number, at: number, amp = 14, d = 0.35) => { const x = (lt - at) / d; if (x < 0 || x > 1) return "none"; const a = amp * (1 - x); return `translate(${Math.sin(x * 48) * a}px, ${Math.cos(x * 37) * a * 0.6}px)`; };
const Tap: React.FC<{ lt: number; at: number; x: number; y: number }> = ({ lt, at, x, y }) => {
  const k = k01(lt, at, 0.45);
  if (lt < at - 0.25 || k >= 1) return null;
  const pre = clamp((lt - (at - 0.25)) / 0.25);
  return (
    <>
      <div style={{ position: "absolute", left: x - 22, top: y - 22, width: 44, height: 44, borderRadius: 22, background: "rgba(255,255,255,0.85)", opacity: lt < at ? pre : 1 - k, transform: `scale(${lt < at ? 1.3 - 0.3 * pre : 1 - 0.3 * k})` }} />
      {lt >= at ? <div style={{ position: "absolute", left: x - 70, top: y - 70, width: 140, height: 140, borderRadius: 70, border: "4px solid #fff", opacity: 1 - k, transform: `scale(${0.3 + 0.9 * eOut(k)})` }} /> : null}
    </>
  );
};
const Abs: React.FC<{ x: number; y: number; w?: number; style?: React.CSSProperties; children?: React.ReactNode }> = ({ x, y, w, style, children }) => (
  <div style={{ position: "absolute", left: x, top: y, width: w, ...style }}>{children}</div>
);
const center = (w: number) => 540 - w / 2;

// 1. "Claude se ab poora YouTube Shorts channel banta hai / aur aise Shorts pe lakhon views aate hain"
export const Wall: React.FC<SceneProps> = ({ lt }) => {
  const cam = eio(clamp((lt + 0.2) / 5.2));
  return (
    <AbsoluteFill style={{ perspective: 1500 }}>
      <div style={{ position: "absolute", left: 540, top: 900, transformStyle: "preserve-3d", transform: `translate(-50%, -50%) rotateX(${30 - cam * 8}deg) rotateZ(-14deg) translateZ(${-260 + cam * 300}px)` }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 240px)", gap: 34 }}>
          {Array.from({ length: 16 }, (_, i) => (
            <div key={i} style={{ ...pop(lt, 0.04 * ((i * 7) % 16), 0.45, 0.5), transform: `${pop(lt, 0.04 * ((i * 7) % 16), 0.45, 0.5).transform} translateY(${(i % 4) % 2 ? 90 : 0}px)` }}>
              <Phone w={240}><ReelScreen clip={i} offset={i * 23} ui={false} /></Phone>
            </div>
          ))}
        </div>
      </div>
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 80% 55% at 50% 45%, transparent 40%, rgba(7,6,26,0.85) 100%)" }} />
      <Abs x={0} y={190} w={1080} style={{ display: "flex", justifyContent: "center", ...pop(lt, 0.9) }}><Chip icon="play" color={C.red}>SHORTS CHANNEL</Chip></Abs>
      {lt > 3.4 ? (
        <Abs x={center(760)} y={560} w={760} style={{ ...pop(lt, 3.55, 0.42, 0.3) }}>
          <Glass style={{ padding: "34px 40px", display: "flex", alignItems: "center", gap: 30, background: "linear-gradient(160deg, rgba(20,16,31,0.88), rgba(40,20,60,0.78))" }}>
            <div style={{ width: 130, height: 130, borderRadius: 34, background: `linear-gradient(150deg, ${C.pink}, ${C.orange})`, display: "flex", alignItems: "center", justifyContent: "center" }}><Icon name="eye" size={84} color="#fff" sw={2.2} /></div>
            <div style={{ flex: 1 }}>
              <div style={{ fontFamily: DISPLAY, fontSize: 128, lineHeight: 1, letterSpacing: 2, background: `linear-gradient(170deg, ${C.yellow}, ${C.orange})`, WebkitBackgroundClip: "text", color: "transparent" }}>LAKHON</div>
              <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                <span style={{ fontFamily: HEAVY, fontWeight: 900, fontSize: 46, color: "#fff", letterSpacing: 6 }}>VIEWS</span>
                <svg width={200} height={60} viewBox="0 0 200 60"><polyline points="4,54 50,40 86,46 130,20 196,6" fill="none" stroke={C.green} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={260} strokeDashoffset={260 * (1 - eOut(k01(lt, 3.7, 0.6)))} /></svg>
              </div>
            </div>
          </Glass>
        </Abs>
      ) : null}
    </AbsoluteFill>
  );
};
export const wallSfx: Cue[] = [{ at: 0.9, sfx: "pop", vol: 0.4 }, { at: 3.55, sfx: "boom", vol: 0.22 }, { at: 3.6, sfx: "sparkle", vol: 0.16 }];

// 2. "Na camera, na editing, na animator"
const NO = [{ icon: "camera", t: "CAMERA", at: 0.46 }, { icon: "scissors", t: "EDITING", at: 1.18 }, { icon: "pen", t: "ANIMATOR", at: 1.76 }];
export const NoCrew: React.FC<SceneProps> = ({ lt }) => (
  <AbsoluteFill>
    <div style={{ position: "absolute", left: 60, top: 470, width: 960, display: "flex", justifyContent: "space-between" }}>
      {NO.map((n, i) => {
        const s = k01(lt, n.at + 0.22, 0.18);
        return (
          <div key={i} style={{ width: 296, ...pop(lt, n.at, 0.36, 0.2) }}>
            <div style={{ transform: shake(lt, n.at + 0.22, 12), filter: s > 0 ? `grayscale(${s}) brightness(${1 - 0.35 * s})` : undefined, position: "relative" }}>
              <Glass style={{ height: 296, display: "flex", alignItems: "center", justifyContent: "center", background: `linear-gradient(160deg, ${i === 1 ? C.pink : i === 2 ? C.orange : C.violet}55, rgba(255,255,255,0.05))` }}>
                <Icon name={n.icon} size={150} color="#fff" sw={1.7} />
              </Glass>
              <div style={{ marginTop: 22, textAlign: "center", fontFamily: DISPLAY, fontSize: 52, color: "#fff", letterSpacing: 3 }}>{n.t}</div>
              <svg width={296} height={296} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
                <line x1={24} y1={24} x2={24 + 248 * s} y2={24 + 248 * s} stroke={C.red} strokeWidth={22} strokeLinecap="round" />
                <line x1={272} y1={24} x2={272 - 248 * s} y2={24 + 248 * s} stroke={C.red} strokeWidth={22} strokeLinecap="round" />
              </svg>
            </div>
          </div>
        );
      })}
    </div>
    <Abs x={0} y={950} w={1080} style={{ display: "flex", justifyContent: "center", ...pop(lt, 2.0) }}><Chip icon="check" color={C.green}>SIRF CODE</Chip></Abs>
  </AbsoluteFill>
);
export const noCrewSfx: Cue[] = NO.flatMap((n) => [{ at: n.at, sfx: "pop" as Sfx, vol: 0.4 }, { at: n.at + 0.22, sfx: "punch" as Sfx, vol: 0.35 }]).concat([{ at: 2.0, sfx: "ding", vol: 0.3 }]);

// 3. "Ye saare Shorts maine Claude se code mein banwaye hain"
const CODE = [
  [["const ", C.pink], ["scene", "#fff"], [" = ", C.sub], ["story", C.yellow], ["(topic);", "#fff"]],
  [["<", C.sub], ["Character", C.orange], [" look", C.violet], ["=", C.sub], ["{new}", C.green], [" />", C.sub]],
  [["camera", "#fff"], [".", C.sub], ["cut", C.yellow], ["(", C.sub], ["\"close-up\"", C.green], [");", C.sub]],
  [["captions", "#fff"], [".", C.sub], ["sync", C.yellow], ["(voice);", "#fff"]],
  [["music", "#fff"], [".", C.sub], ["beat", C.yellow], ["(120);", "#fff"]],
  [["render", C.pink], ["(", C.sub], ["\"1080x1920\"", C.green], [");", C.sub]],
] as const;
export const CodeToShort: React.FC<SceneProps> = ({ lt }) => {
  const glow = k01(lt, 1.85, 0.3);
  return (
    <AbsoluteFill style={{ perspective: 1600 }}>
      <div style={{ position: "absolute", left: 50, top: 330, width: 760, transform: "rotateY(16deg)", transformOrigin: "0 50%", ...rise(lt, -0.2, 0.45, 60) }}>
        <Glass style={{ background: "rgba(13,11,28,0.92)", padding: 0, overflow: "hidden", boxShadow: `0 40px 80px rgba(0,0,0,0.6), 0 0 ${60 * glow}px ${C.violet}` }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "20px 26px", borderBottom: `2px solid ${C.line}` }}>
            {[C.red, C.yellow, C.green].map((c, i) => <div key={i} style={{ width: 18, height: 18, borderRadius: 9, background: c }} />)}
            <span style={{ marginLeft: 16, fontFamily: MONO, fontSize: 24, color: C.sub }}>short.tsx</span>
          </div>
          <div style={{ padding: "26px 30px 34px", fontFamily: MONO, fontSize: 30, lineHeight: 1.75 }}>
            {CODE.map((ln, i) => {
              const k = k01(lt, 0.08 + i * 0.2, 0.18);
              return (
                <div key={i} style={{ opacity: k, transform: `translateX(${(1 - k) * 20}px)`, whiteSpace: "nowrap", textShadow: glow > 0 ? `0 0 ${14 * glow}px ${C.violet}` : undefined }}>
                  <span style={{ color: "rgba(255,255,255,0.3)", marginRight: 22 }}>{i + 1}</span>
                  {ln.map(([s, c], j) => <span key={j} style={{ color: c }}>{s}</span>)}
                </div>
              );
            })}
          </div>
        </Glass>
      </div>
      <div style={{ position: "absolute", left: 650, top: 300, transform: `translateX(${(1 - eio(k01(lt, 0.62, 0.42))) * 620}px) rotate(${(1 - eio(k01(lt, 0.62, 0.42))) * 18 + 4}deg)` }}>
        <Phone w={350} glow={C.pink}><ReelScreen clip={0} title="Sheru Bhai · 3D kahani" /></Phone>
      </div>
      <Abs x={0} y={1120} w={1080} style={{ display: "flex", justifyContent: "center", ...pop(lt, 1.85) }}><Chip icon="spark" color={C.yellow}>CODE → SHORT</Chip></Abs>
    </AbsoluteFill>
  );
};
export const codeSfx: Cue[] = [{ at: 0.05, sfx: "typing", vol: 0.25, dur: 1.2 }, { at: 0.62, sfx: "whoosh", vol: 0.3 }, { at: 1.85, sfx: "sparkle", vol: 0.18 }];

// 4. "Kaise? Ek free Claude skill hai, link main DM mein de dunga"
export const FreeSkill: React.FC<SceneProps> = ({ lt }) => {
  const up = eio(k01(lt, 0.7, 0.4));
  const kk = k01(lt, -0.05, 0.3);
  return (
    <AbsoluteFill>
      <div style={{ position: "absolute", left: 0, width: 1080, top: 620 - up * 400, textAlign: "center", transform: `${shake(lt, 0.22, 18)} scale(${(2.6 - 1.6 * back(kk, 1.2)) * (1 - 0.45 * up)})`, opacity: clamp(kk * 3) }}>
        <span style={{ fontFamily: DISPLAY, fontSize: 290, lineHeight: 1, letterSpacing: 4, color: "#fff", textShadow: `0 0 60px ${C.violet}, 0 12px 0 ${C.pink}` }}>KAISE?</span>
      </div>
      <Abs x={center(380)} y={500} w={380} style={pop(lt, 0.86, 0.42, 0.2)}>
        <div style={{ position: "relative" }}>
          <div style={{ width: 380, height: 380, borderRadius: 96, background: `linear-gradient(150deg, ${C.violet}, ${C.pink} 60%, ${C.orange})`, display: "flex", alignItems: "center", justifyContent: "center", boxShadow: `0 40px 90px rgba(0,0,0,0.5), 0 0 90px ${C.pink}77, inset 0 3px 0 rgba(255,255,255,0.35)` }}>
            <Icon name="folder" size={210} color="#fff" sw={1.5} />
          </div>
          <div style={{ marginTop: 26, textAlign: "center", fontFamily: MONO, fontWeight: 700, fontSize: 34, color: "#fff" }}>faceless-shorts.skill</div>
          <div style={{ position: "absolute", right: -90, top: -40, ...pop(lt, 1.0, 0.32, 0.2) }}><Stamp color={C.yellow} rot={14} size={92}>FREE</Stamp></div>
        </div>
      </Abs>
      <Abs x={center(720)} y={1060} w={720} style={rise(lt, 1.95, 0.4, 80)}>
        <Glass style={{ display: "flex", alignItems: "center", gap: 22, padding: "22px 30px", borderRadius: 999, background: "rgba(20,16,31,0.85)" }}>
          <div style={{ width: 70, height: 70, borderRadius: 35, background: C.violet, display: "flex", alignItems: "center", justifyContent: "center" }}><Icon name="link" size={40} /></div>
          <span style={{ flex: 1, fontFamily: HEAVY, fontWeight: 800, fontSize: 40, color: "#fff" }}>Link DM mein</span>
          <Icon name="send" size={46} color={C.yellow} />
        </Glass>
      </Abs>
    </AbsoluteFill>
  );
};
export const freeSfx: Cue[] = [{ at: 0.0, sfx: "boom", vol: 0.3 }, { at: 0.86, sfx: "pop", vol: 0.45 }, { at: 1.0, sfx: "punch", vol: 0.3 }, { at: 1.95, sfx: "whoosh", vol: 0.25 }, { at: 2.4, sfx: "ding", vol: 0.3 }];

// 5. "Claude ki app mein Settings, Skills, Upload"  (a generic AI chat app, no logos)
const Row: React.FC<{ icon: string; t: string; hi?: number; right?: React.ReactNode }> = ({ icon, t, hi = 0, right }) => (
  <div style={{ display: "flex", alignItems: "center", gap: 18, padding: "20px 22px", margin: "0 16px 10px", borderRadius: 18, background: `rgba(139,92,246,${0.08 + 0.4 * hi})`, border: `2px solid rgba(139,92,246,${0.15 + 0.85 * hi})` }}>
    <Icon name={icon} size={32} color={hi > 0.5 ? "#fff" : C.sub} /><span style={{ flex: 1, fontFamily: HEAVY, fontWeight: 600, fontSize: 25, color: "#fff" }}>{t}</span>{right}
  </div>
);
export const Settings: React.FC<SceneProps> = ({ lt }) => {
  const p1 = eio(k01(lt, 0.98, 0.28)), p2 = eio(k01(lt, 1.68, 0.28));
  const up = k01(lt, 2.36, 0.4);
  const page = (x: number, children: React.ReactNode) => <div style={{ position: "absolute", inset: 0, transform: `translateX(${x}%)`, background: "#0e0c18", paddingTop: 70 }}>{children}</div>;
  const head = (t: string) => <div style={{ padding: "18px 28px 22px", fontFamily: HEAVY, fontWeight: 800, fontSize: 36, color: "#fff" }}>{t}</div>;
  return (
    <AbsoluteFill style={{ perspective: 1600 }}>
      <div style={{ position: "absolute", left: 330, top: 210, transform: "rotateY(-12deg)", ...rise(lt, -0.25, 0.4, 80) }}>
        <Phone w={450}>
          {page(-30 * p1, <>
            <div style={{ display: "flex", alignItems: "center", padding: "10px 24px" }}><div style={{ width: 54, height: 54, borderRadius: 16, background: `linear-gradient(150deg, ${C.violet}, ${C.pink})`, display: "flex", alignItems: "center", justifyContent: "center" }}><Icon name="spark" size={32} /></div><div style={{ flex: 1 }} /><Icon name="gear" size={40} color="#fff" /></div>
            <div style={{ textAlign: "center", marginTop: 220, fontFamily: HEAVY, fontWeight: 700, fontSize: 34, color: "#fff" }}>Aaj kya banaye?</div>
          </>)}
          {p1 > 0 ? page(100 - 100 * p1 - 30 * p2, <>{head("Settings")}<Row icon="user" t="Profile" /><Row icon="eye" t="Appearance" /><Row icon="spark" t="Skills" hi={k01(lt, 1.45, 0.2)} right={<span style={{ color: C.sub, fontSize: 28 }}>›</span>} /><Row icon="gear" t="Privacy" /></>) : null}
          {p2 > 0 ? page(100 - 100 * p2, <>
            {head("Skills")}
            <Row icon="spark" t="lyric-reel" right={<Icon name="check" size={28} color={C.green} />} />
            {up > 0 ? <Row icon="folder" t="faceless-shorts" hi={1} right={up >= 1 ? <Icon name="check" size={30} color={C.green} /> : <div style={{ width: 90, height: 10, borderRadius: 5, background: C.line }}><div style={{ width: `${up * 100}%`, height: "100%", borderRadius: 5, background: C.green }} /></div>} /> : null}
            <div style={{ margin: "24px 16px", padding: "22px", borderRadius: 18, background: `linear-gradient(150deg, ${C.violet}, ${C.pink})`, display: "flex", alignItems: "center", justifyContent: "center", gap: 14, fontFamily: HEAVY, fontWeight: 800, fontSize: 28, color: "#fff" }}><Icon name="upload" size={34} />Upload skill</div>
          </>) : null}
          <Tap lt={lt} at={0.92} x={385} y={102} />
          <Tap lt={lt} at={1.6} x={200} y={392} />
          <Tap lt={lt} at={2.28} x={212} y={410} />
        </Phone>
      </div>
      {["SETTINGS", "SKILLS", "UPLOAD"].map((s, i) => (
        <Abs key={s} x={34} y={360 + i * 200} style={pop(lt, [0.92, 1.6, 2.28][i], 0.34, 0.3)}>
          <Chip color={[C.violet, C.pink, C.orange][i]} style={{ fontSize: 34 }}><span style={{ fontFamily: DISPLAY, fontSize: 44, color: [C.violet, C.pink, C.orange][i] }}>{i + 1}</span>{s}</Chip>
        </Abs>
      ))}
    </AbsoluteFill>
  );
};
export const settingsSfx: Cue[] = [0.92, 1.6, 2.28].flatMap((a) => [{ at: a, sfx: "click" as Sfx, vol: 0.5 }, { at: a + 0.02, sfx: "pop" as Sfx, vol: 0.25 }]).concat([{ at: 2.76, sfx: "ding", vol: 0.28 }]);

// 6. "Bas ab likho /faceless shorts aur topic. Jaise teen din na soye to kya hoga?"
const CMD = "/faceless-shorts", TOPIC = " teen din na soye to kya hoga?";
const CMD_AT = 0.9, TOPIC_AT = 3.2, SEND_AT = 5.0;
export const Command: React.FC<SceneProps> = ({ lt }) => {
  const txt = typed(CMD, lt, CMD_AT, 13) + (lt > TOPIC_AT ? typed(TOPIC, lt, TOPIC_AT, 18) : "");
  const sent = lt >= SEND_AT;
  const slash = lt > CMD_AT && lt < TOPIC_AT - 0.2;
  const caret = Math.floor(lt * 2.5) % 2 ? "|" : " ";
  return (
    <AbsoluteFill>
      <div style={{ position: "absolute", left: center(480), top: 190, ...rise(lt, -0.25, 0.4, 80) }}>
        <Phone w={480} glow={C.pink}>
          <div style={{ position: "absolute", inset: 0, background: "#0e0c18" }}>
            <div style={{ padding: "84px 28px 0", fontFamily: HEAVY, fontWeight: 800, fontSize: 30, color: "#fff" }}>New chat</div>
            {!sent ? <div style={{ position: "absolute", top: 330, left: 0, right: 0, textAlign: "center", fontFamily: HEAVY, fontWeight: 700, fontSize: 34, color: C.sub }}>Kya banana hai aaj?</div> : (
              <div style={{ position: "absolute", top: 170, right: 22, maxWidth: 360, padding: "18px 22px", borderRadius: "24px 24px 6px 24px", background: `linear-gradient(150deg, ${C.violet}, ${C.pink})`, fontFamily: HEAVY, fontWeight: 600, fontSize: 25, color: "#fff", ...pop(lt, SEND_AT, 0.3, 0.6) }}>{CMD + TOPIC}</div>
            )}
            {slash ? (
              <div style={{ position: "absolute", left: 20, right: 20, bottom: 140, borderRadius: 20, background: "#1d1930", border: `2px solid ${C.violet}`, padding: "18px 22px", ...pop(lt, CMD_AT + 0.05, 0.25, 0.8) }}>
                <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 26, color: C.yellow }}>/faceless-shorts</div>
                <div style={{ fontFamily: HEAVY, fontWeight: 500, fontSize: 21, color: C.sub }}>Topic do, poora Short ready</div>
              </div>
            ) : null}
            <div style={{ position: "absolute", left: 18, right: 18, bottom: 40, minHeight: 82, borderRadius: 26, border: `2.5px solid ${lt > CMD_AT && !sent ? C.violet : C.line}`, background: "#16131f", display: "flex", alignItems: "center", padding: "12px 16px 12px 24px", gap: 12 }}>
              <div style={{ flex: 1, fontFamily: HEAVY, fontWeight: 600, fontSize: 25, color: "#fff", lineHeight: 1.3 }}>
                {sent || lt < CMD_AT ? <span style={{ color: C.sub }}>Message…</span> : <><span style={{ color: C.yellow }}>{txt.slice(0, CMD.length)}</span>{txt.slice(CMD.length)}{caret}</>}
              </div>
              <div style={{ width: 58, height: 58, borderRadius: 29, background: txt.length > 0 && !sent ? C.pink : C.line, display: "flex", alignItems: "center", justifyContent: "center" }}><Icon name="send" size={30} /></div>
            </div>
            <Tap lt={lt} at={SEND_AT - 0.05} x={404} y={895} />
          </div>
        </Phone>
      </div>
      <Abs x={700} y={250} style={pop(lt, 2.55, 0.34, 0.3)}><Chip icon="spark" color={C.yellow} style={{ transform: "rotate(6deg)" }}>TOPIC</Chip></Abs>
    </AbsoluteFill>
  );
};
export const commandSfx: Cue[] = [{ at: CMD_AT, sfx: "typing", vol: 0.28, dur: CMD.length / 13 }, { at: 2.55, sfx: "pop", vol: 0.35 }, { at: TOPIC_AT, sfx: "typing", vol: 0.28, dur: TOPIC.length / 18 }, { at: SEND_AT - 0.05, sfx: "click", vol: 0.5 }, { at: SEND_AT, sfx: "whoosh", vol: 0.22 }];

// 7. "Claude pehle script aur 14 scenes ka plan dikhata hai, facts check karke"
const THUMBS = [0, 2, 4, 5, 6, 8, 9, 10, 12, 14, 16, 18, 20, 22];
export const Plan: React.FC<SceneProps> = ({ lt }) => (
  <AbsoluteFill>
    <Abs x={center(900)} y={190} w={900} style={rise(lt, 0.66, 0.4, 50)}>
      <Glass style={{ padding: "26px 32px", display: "flex", alignItems: "center", gap: 24, background: "rgba(20,16,31,0.85)" }}>
        <div style={{ width: 84, height: 84, borderRadius: 22, background: C.violet, display: "flex", alignItems: "center", justifyContent: "center" }}><Icon name="pen" size={46} /></div>
        <div style={{ flex: 1 }}>
          <div style={{ fontFamily: HEAVY, fontWeight: 800, fontSize: 34, color: "#fff" }}>Script · 3 din bina neend</div>
          {[0.9, 0.7].map((w, i) => <div key={i} style={{ height: 12, borderRadius: 6, marginTop: 12, width: `${w * 100 * eOut(k01(lt, 0.8 + i * 0.12, 0.4))}%`, background: C.line }} />)}
        </div>
        <span style={{ fontFamily: DISPLAY, fontSize: 64, color: C.yellow }}>14</span>
      </Glass>
    </Abs>
    <div style={{ position: "absolute", left: center(5 * 136 + 4 * 18), top: 430, display: "grid", gridTemplateColumns: "repeat(5, 136px)", gap: 18 }}>
      {THUMBS.map((th, i) => (
        <div key={i} style={{ width: 136, height: 242, borderRadius: 18, overflow: "hidden", position: "relative", border: `2px solid ${C.line}`, boxShadow: "0 14px 26px rgba(0,0,0,0.45)", ...pop(lt, 1.16 + i * 0.065, 0.32, 0.3) }}>
          <Img src={staticFile(`thumbs/t${th}.jpg`)} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          <div style={{ position: "absolute", left: 8, top: 8, padding: "2px 10px", borderRadius: 8, background: "rgba(0,0,0,0.65)", fontFamily: MONO, fontWeight: 700, fontSize: 18, color: "#fff" }}>{String(i + 1).padStart(2, "0")}</div>
        </div>
      ))}
      <div style={{ width: 136, height: 242, borderRadius: 18, border: `3px dashed ${C.green}`, display: "flex", alignItems: "center", justifyContent: "center", ...pop(lt, 2.1, 0.32, 0.3) }}><Icon name="check" size={70} color={C.green} sw={3} /></div>
    </div>
    <Abs x={0} y={720} w={1080} style={{ display: "flex", justifyContent: "center", ...pop(lt, 2.72, 0.3, 2.2), opacity: clamp((lt - 2.72) / 0.08) }}>
      <div style={{ transform: shake(lt, 2.85, 16) }}><Stamp color={C.green} rot={-9} size={96}>FACTS CHECKED ✓</Stamp></div>
    </Abs>
  </AbsoluteFill>
);
export const planSfx: Cue[] = [{ at: 0.66, sfx: "whoosh", vol: 0.22 }, ...THUMBS.map((_, i) => ({ at: 1.16 + i * 0.065, sfx: "click" as Sfx, vol: 0.18 })), { at: 2.78, sfx: "punch", vol: 0.4 }, { at: 2.82, sfx: "ding", vol: 0.25 }];

// 8. "Tum haan bolo, 10 minute se kam mein Short ready"
export const Timer: React.FC<SceneProps> = ({ lt }) => {
  const run = k01(lt, 0.5, 1.5), ready = lt >= 2.0;
  const secs = Math.round(run * 527), mm = String(Math.floor(secs / 60)).padStart(2, "0"), ss = String(secs % 60).padStart(2, "0");
  const R = 250, L = 2 * Math.PI * R;
  return (
    <AbsoluteFill>
      <Abs x={0} y={200} w={1080} style={{ display: "flex", justifyContent: "center", ...pop(lt, 0.12) }}>
        <div style={{ padding: "22px 60px", borderRadius: 999, background: C.green, color: C.dark, fontFamily: HEAVY, fontWeight: 900, fontSize: 48, display: "flex", alignItems: "center", gap: 16, boxShadow: `0 0 50px ${C.green}88`, transform: lt > 0.3 && lt < 0.45 ? "scale(0.92)" : "none" }}><Icon name="check" size={48} color={C.dark} sw={3} />HAAN</div>
      </Abs>
      <Tap lt={lt} at={0.3} x={600} y={250} />
      <div style={{ position: "absolute", left: 540 - R - 40, top: 420, width: 2 * R + 80, height: 2 * R + 80, ...pop(lt, 0.45, 0.4, 0.4) }}>
        <svg width={2 * R + 80} height={2 * R + 80} style={{ position: "absolute" }}>
          <circle cx={R + 40} cy={R + 40} r={R} fill="rgba(20,16,31,0.7)" stroke={C.line} strokeWidth={26} />
          <circle cx={R + 40} cy={R + 40} r={R} fill="none" stroke={ready ? C.green : "url(#tg)"} strokeWidth={26} strokeLinecap="round" strokeDasharray={L} strokeDashoffset={L * (1 - (ready ? 1 : run * 0.88))} transform={`rotate(-90 ${R + 40} ${R + 40})`} />
          <defs><linearGradient id="tg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={C.violet} /><stop offset="1" stopColor={C.pink} /></linearGradient></defs>
        </svg>
        <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
          {!ready ? <>
            <div style={{ fontFamily: DISPLAY, fontSize: 150, color: "#fff", letterSpacing: 4, lineHeight: 1 }}>{mm}:{ss}</div>
            <div style={{ fontFamily: HEAVY, fontWeight: 800, fontSize: 40, color: C.yellow, marginTop: 10 }}>&lt; 10 MIN</div>
          </> : <div style={pop(lt, 2.0, 0.35, 0.3)}><Phone w={190} glow={C.green}><ReelScreen clip={1} ui={false} /></Phone></div>}
        </div>
      </div>
      <Abs x={0} y={1040} w={1080} style={{ display: "flex", justifyContent: "center", ...pop(lt, 2.0, 0.32, 1.8), opacity: clamp((lt - 2.0) / 0.08) }}><Stamp color={C.green} rot={-6} size={90}>SHORT READY ✓</Stamp></Abs>
    </AbsoluteFill>
  );
};
export const timerSfx: Cue[] = [{ at: 0.12, sfx: "pop", vol: 0.35 }, { at: 0.3, sfx: "click", vol: 0.5 }, { at: 0.5, sfx: "typing", vol: 0.14, dur: 1.4 }, { at: 2.0, sfx: "ding", vol: 0.4 }, { at: 2.02, sfx: "punch", vol: 0.3 }];

// 9. "Voice, captions, animation, music sab. 5 styles milte hain"
const FEAT = [{ icon: "mic", t: "VOICE", at: -0.05, x: 40, y: 360, c: C.violet }, { icon: "cc", t: "CAPTIONS", at: 0.36, x: 690, y: 450, c: C.pink }, { icon: "spark", t: "ANIMATION", at: 1.0, x: 30, y: 820, c: C.orange }, { icon: "music", t: "MUSIC", at: 1.62, x: 720, y: 930, c: C.yellow }];
export const Features: React.FC<SceneProps> = ({ lt }) => {
  const fan = eio(k01(lt, 2.3, 0.5));
  return (
    <AbsoluteFill>
      {[-2, -1, 1, 2, 0].map((j) => {
        const show = j === 0 ? 1 : fan;
        if (show <= 0.001) return null;
        return (
          <div key={j} style={{ position: "absolute", left: 540, top: 1050, transformOrigin: "50% 100%", transform: `translate(-50%, -100%) translateX(${j * 175 * fan}px) translateY(${Math.abs(j) * 40 * fan}px) rotate(${j * 13 * fan}deg) scale(${j === 0 ? 1 - 0.12 * fan : 0.88})`, opacity: show }}>
            <Phone w={340} glow={[C.violet, C.pink, C.orange, C.yellow, C.green][j + 2]}><ReelScreen clip={j === 0 ? 2 : 4 + j + 2} offset={20 * (j + 3)} ui={j === 0} /></Phone>
          </div>
        );
      })}
      {FEAT.map((f) => <Abs key={f.t} x={f.x} y={f.y} style={{ ...pop(lt, f.at, 0.34, 0.3), opacity: clamp(k01(lt, f.at, 0.12) * (1 - fan)) }}><Chip icon={f.icon} color={f.c}>{f.t}</Chip></Abs>)}
      <Abs x={0} y={1110} w={1080} style={{ display: "flex", justifyContent: "center", ...pop(lt, 2.42, 0.32, 1.8), opacity: clamp((lt - 2.42) / 0.08) }}><Stamp color={C.yellow} rot={-5} size={84}>5 STYLES</Stamp></Abs>
    </AbsoluteFill>
  );
};
export const featuresSfx: Cue[] = [...FEAT.map((f) => ({ at: Math.max(0, f.at), sfx: "pop" as Sfx, vol: 0.4 })), { at: 2.3, sfx: "whoosh", vol: 0.3 }, { at: 2.45, sfx: "punch", vol: 0.32 }];

// 10. "Ya kisi bhi trending video ka screenshot do, aur Claude wahi style bana deta hai"
export const Screenshot: React.FC<SceneProps> = ({ lt }) => {
  const SH = 1.32, fl = Math.max(0, 1 - Math.abs(lt - SH) / 0.12);
  const fly = eio(k01(lt, SH + 0.15, 0.8));
  const bIn = eio(k01(lt, 2.78, 0.42));
  return (
    <AbsoluteFill style={{ perspective: 1600 }}>
      <Abs x={60} y={240} style={pop(lt, 0.6, 0.32, 0.3)}><Chip icon="spark" color={C.red} style={{ fontSize: 30 }}>TRENDING</Chip></Abs>
      <div style={{ position: "absolute", left: 60, top: 340, transform: "rotateY(16deg)", ...rise(lt, -0.25, 0.4, 70) }}>
        <Phone w={360} glow={C.red}>
          <ReelScreen clip={8} title="trending short" />
          <AbsoluteFill style={{ background: "#fff", opacity: fl }} />
          {lt > SH ? <AbsoluteFill style={{ border: `6px solid #fff`, borderRadius: 40, opacity: 1 - k01(lt, SH, 0.4) }} /> : null}
        </Phone>
      </div>
      {lt > SH + 0.1 && fly < 1 ? (
        <div style={{ position: "absolute", left: 120 + fly * 520, top: 520 - Math.sin(fly * Math.PI) * 220 + fly * 120, width: 150, height: 307, borderRadius: 20, overflow: "hidden", border: "4px solid #fff", boxShadow: "0 20px 40px rgba(0,0,0,0.5)", transform: `rotate(${-10 + fly * 20}deg) scale(${1 - fly * 0.4})` }}>
          <Img src={staticFile("thumbs/t16.jpg")} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        </div>
      ) : null}
      <svg width={1080} height={1920} style={{ position: "absolute", left: 0, top: 0 }}>
        <path d="M 450 1150 Q 540 1240 630 1150" fill="none" stroke={C.yellow} strokeWidth={8} strokeDasharray="18 14" strokeLinecap="round" opacity={k01(lt, 2.2, 0.3)} />
      </svg>
      <div style={{ position: "absolute", left: 660, top: 340, transform: `rotateY(-16deg) translateX(${(1 - bIn) * 300}px) scale(${0.7 + 0.3 * back(k01(lt, 2.78, 0.42))})`, opacity: clamp(bIn * 3) }}>
        <Phone w={360} glow={C.green}><ReelScreen clip={9} title="same style, naya topic" offset={40} /></Phone>
      </div>
      <Abs x={620} y={240} style={pop(lt, 2.9, 0.32, 0.3)}><Chip icon="check" color={C.green} style={{ fontSize: 30 }}>SAME STYLE</Chip></Abs>
    </AbsoluteFill>
  );
};
export const screenshotSfx: Cue[] = [{ at: 0.6, sfx: "pop", vol: 0.32 }, { at: 1.3, sfx: "shutter", vol: 0.55 }, { at: 1.5, sfx: "whoosh", vol: 0.25 }, { at: 2.78, sfx: "whoosh", vol: 0.28 }, { at: 2.92, sfx: "ding", vol: 0.3 }];

// 11. "Aur roz subah Claude khud naya topic dhoondta hai, Short banata hai, aur tumhare YouTube pe daal deta hai"
export const Daily: React.FC<SceneProps> = ({ lt }) => {
  const sun = eOut(k01(lt, -0.2, 1.4));
  const prog = 3.4 * eio(k01(lt, 0.9, 3.6));   // conveyor position, in cards
  return (
    <AbsoluteFill style={{ perspective: 1800 }}>
      <AbsoluteFill style={{ background: `radial-gradient(circle at 50% ${78 - sun * 40}%, ${C.yellow}cc 0%, ${C.orange}77 14%, ${C.pink}22 32%, transparent 52%)`, opacity: 0.9 }} />
      <Abs x={0} y={200} w={1080} style={{ display: "flex", justifyContent: "center", ...pop(lt, 0.2) }}><Chip icon="sun" color={C.yellow}>ROZ SUBAH · 7:00 AM</Chip></Abs>
      <div style={{ position: "absolute", left: 540, top: 420, transformStyle: "preserve-3d", transform: "rotateX(10deg)" }}>
        {Array.from({ length: 7 }, (_, i) => {
          const x = (i - prog - 0.2) * 290, a = Math.abs(i - prog - 0.2);
          const done = prog > i - 0.1;
          return (
            <div key={i} style={{ position: "absolute", left: x - 125, top: 0, width: 250, transform: `translateZ(${-a * 120}px) rotateY(${clamp(i - prog - 0.2, -1.5, 1.5) * -16}deg)`, opacity: clamp(1.6 - a * 0.45) * clamp(k01(lt, 0.1 + i * 0.08, 0.3) * 3) }}>
              <div style={{ textAlign: "center", fontFamily: DISPLAY, fontSize: 40, color: a < 0.5 ? C.yellow : "#fff", marginBottom: 14, letterSpacing: 2 }}>DIN {i + 1}</div>
              <div style={{ width: 250, height: 444, borderRadius: 30, overflow: "hidden", position: "relative", border: `3px solid ${a < 0.5 ? C.yellow : C.line}`, boxShadow: "0 24px 50px rgba(0,0,0,0.5)" }}>
                <Img src={staticFile(`thumbs/t${(i * 3 + 1) % 24}.jpg`)} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                {done ? <div style={{ position: "absolute", left: 12, right: 12, bottom: 12, padding: "8px 0", borderRadius: 14, background: C.green, color: C.dark, textAlign: "center", fontFamily: HEAVY, fontWeight: 900, fontSize: 20, display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}><Icon name="upload" size={22} color={C.dark} sw={3} />UPLOADED</div> : null}
              </div>
            </div>
          );
        })}
      </div>
      <Abs x={0} y={1090} w={1080} style={{ display: "flex", justifyContent: "center", ...pop(lt, 3.86) }}><Chip icon="upload" color={C.red}>AUTO UPLOAD</Chip></Abs>
    </AbsoluteFill>
  );
};
export const dailySfx: Cue[] = [{ at: 0.2, sfx: "pop", vol: 0.32 }, { at: 0.2, sfx: "sparkle", vol: 0.14 }, { at: 1.6, sfx: "click", vol: 0.25 }, { at: 2.5, sfx: "click", vol: 0.25 }, { at: 3.3, sfx: "click", vol: 0.25 }, { at: 3.86, sfx: "ding", vol: 0.32 }];

// 12. "Link aur poora setup chahiye? Comment karo FACELESS. Aur follow kar lo, Shorts channel aaj se shuru"
export const Cta: React.FC<SceneProps> = ({ lt, handle }) => {
  const TY = 1.95, POST = 2.85, FOL = 3.75;
  const posted = lt >= POST, following = lt >= FOL;
  return (
    <AbsoluteFill>
      <Abs x={0} y={190} w={1080} style={{ textAlign: "center", ...rise(lt, 1.35, 0.35, 30) }}><span style={{ fontFamily: HEAVY, fontWeight: 800, fontSize: 52, color: "#fff", letterSpacing: 8 }}>COMMENT KARO</span></Abs>
      <Abs x={0} y={250} w={1080} style={{ textAlign: "center", ...pop(lt, 1.55, 0.4, 2.4), opacity: clamp((lt - 1.55) / 0.08) }}>
        <div style={{ transform: shake(lt, 1.7, 14), fontFamily: DISPLAY, fontSize: 230, lineHeight: 1.05, letterSpacing: 6, background: `linear-gradient(175deg, ${C.yellow}, ${C.orange} 70%, ${C.pink})`, WebkitBackgroundClip: "text", color: "transparent", filter: `drop-shadow(0 0 40px ${C.orange}aa)` }}>FACELESS</div>
      </Abs>
      <Abs x={center(920)} y={560} w={920} style={rise(lt, 1.7, 0.4, 60)}>
        <Glass style={{ padding: "24px 26px", background: "rgba(20,16,31,0.88)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <div style={{ width: 66, height: 66, borderRadius: 33, background: `conic-gradient(${C.yellow}, ${C.pink}, ${C.violet}, ${C.yellow})`, padding: 4, boxSizing: "border-box" }}><div style={{ width: "100%", height: "100%", borderRadius: "50%", background: "#221d33" }} /></div>
            <div style={{ flex: 1, height: 74, borderRadius: 37, border: `2.5px solid ${lt > TY && !posted ? C.yellow : C.line}`, display: "flex", alignItems: "center", padding: "0 28px", fontFamily: HEAVY, fontWeight: 700, fontSize: 32, color: "#fff" }}>
              {lt > TY && !posted ? <>{typed("FACELESS", lt, TY, 10)}<span style={{ opacity: Math.floor(lt * 3) % 2 }}>|</span></> : <span style={{ color: C.sub, fontWeight: 600 }}>Add a comment…</span>}
            </div>
            <div style={{ padding: "16px 26px", borderRadius: 18, background: posted ? C.green : C.pink, color: "#fff", fontFamily: HEAVY, fontWeight: 800, fontSize: 26 }}>{posted ? "Sent ✓" : "Post"}</div>
          </div>
          {posted ? (
            <div style={{ marginTop: 20, display: "flex", gap: 16, padding: "18px 20px", borderRadius: 22, background: "rgba(139,92,246,0.18)", border: `2px solid ${C.violet}`, ...pop(lt, POST + 0.25, 0.32, 0.7) }}>
              <div style={{ width: 56, height: 56, borderRadius: 16, background: `linear-gradient(150deg, ${C.violet}, ${C.pink})`, display: "flex", alignItems: "center", justifyContent: "center" }}><Icon name="link" size={32} /></div>
              <div><div style={{ fontFamily: HEAVY, fontWeight: 800, fontSize: 26, color: "#fff" }}>{handle} <span style={{ fontWeight: 500, color: C.sub, fontSize: 22 }}>· DM</span></div><div style={{ fontFamily: HEAVY, fontWeight: 600, fontSize: 25, color: C.sub }}>Ye raha link + poora setup ✓</div></div>
            </div>
          ) : null}
        </Glass>
      </Abs>
      <Tap lt={lt} at={POST - 0.05} x={center(920) + 830} y={631} />
      <Abs x={center(920)} y={posted ? 900 : 830} w={920} style={rise(lt, 3.3, 0.4, 60)}>
        <Glass style={{ padding: "26px 30px", display: "flex", alignItems: "center", gap: 24, background: "rgba(20,16,31,0.88)" }}>
          <div style={{ width: 110, height: 110, borderRadius: 55, background: `conic-gradient(${C.yellow}, ${C.pink}, ${C.violet}, ${C.yellow})`, padding: 5, boxSizing: "border-box" }}>
            <div style={{ width: "100%", height: "100%", borderRadius: "50%", background: "#221d33", display: "flex", alignItems: "center", justifyContent: "center" }}><Icon name="user" size={56} color="#fff" /></div>
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontFamily: HEAVY, fontWeight: 800, fontSize: 36, color: "#fff" }}>{handle}</div>
            <div style={{ fontFamily: HEAVY, fontWeight: 500, fontSize: 25, color: C.sub }}>Faceless Shorts · AI</div>
          </div>
          <div style={{ padding: "20px 34px", borderRadius: 20, background: following ? "rgba(255,255,255,0.12)" : `linear-gradient(150deg, ${C.violet}, ${C.pink})`, border: following ? `2px solid ${C.green}` : "none", color: following ? C.green : "#fff", fontFamily: HEAVY, fontWeight: 800, fontSize: 30, transform: lt > FOL - 0.05 && lt < FOL + 0.1 ? "scale(0.92)" : "none" }}>{following ? "Following ✓" : "Follow"}</div>
        </Glass>
      </Abs>
      <Tap lt={lt} at={FOL - 0.05} x={center(920) + 800} y={(posted ? 900 : 830) + 81} />
      {Array.from({ length: 22 }, (_, i) => {
        const k = k01(lt, 4.9 + (i % 5) * 0.04, 1.1);
        if (k <= 0 || k >= 1) return null;
        const a = (i / 22) * Math.PI * 2, r = 120 + 420 * eOut(k);
        return <div key={i} style={{ position: "absolute", left: 540 + Math.cos(a) * r, top: 420 + Math.sin(a) * r * 0.7 + k * k * 200, width: 16, height: 16, borderRadius: i % 2 ? 8 : 3, background: [C.yellow, C.pink, C.violet, C.green][i % 4], opacity: 1 - k, transform: `rotate(${k * 400 + i * 30}deg)` }} />;
      })}
    </AbsoluteFill>
  );
};
export const ctaSfx: Cue[] = [{ at: 1.55, sfx: "boom", vol: 0.32 }, { at: 1.95, sfx: "typing", vol: 0.25, dur: 0.85 }, { at: 2.8, sfx: "click", vol: 0.5 }, { at: 3.1, sfx: "ding", vol: 0.35 }, { at: 3.3, sfx: "whoosh", vol: 0.22 }, { at: 3.7, sfx: "click", vol: 0.5 }, { at: 3.75, sfx: "pop", vol: 0.35 }, { at: 4.9, sfx: "sparkle", vol: 0.25 }];

export const SCENES: Record<string, { C: React.FC<SceneProps>; sfx: Cue[] }> = {
  wall: { C: Wall, sfx: wallSfx }, nocrew: { C: NoCrew, sfx: noCrewSfx }, code: { C: CodeToShort, sfx: codeSfx }, free: { C: FreeSkill, sfx: freeSfx },
  settings: { C: Settings, sfx: settingsSfx }, command: { C: Command, sfx: commandSfx }, plan: { C: Plan, sfx: planSfx }, timer: { C: Timer, sfx: timerSfx },
  features: { C: Features, sfx: featuresSfx }, screenshot: { C: Screenshot, sfx: screenshotSfx }, daily: { C: Daily, sfx: dailySfx }, cta: { C: Cta, sfx: ctaSfx },
  ...DAY3_SCENES,
  ...DAY4_SCENES,
  ...MUSE_SCENES,
};
export { Bg };
