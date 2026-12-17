import React from "react";
import { Img, Loop, OffthreadVideo, staticFile } from "remotion";
import type { SceneProps } from "./Video";
import { A, Def } from "./scenesA";
import {
  Bar, Btn, C, Check, Chip, ClaudeHead, Cross, Cursor, DISPLAY, Glass, HEAVY, ISERIF, Icon, MONO, Marker, Plat, PlatId, SERIF, Spark, Spinner, Stamp, UI, W, Win,
  abs, back, blink, center, clamp, drift, eOut, eio3, hash, k01, lerp, pop, rise, slideX, typed,
} from "./ui";

// ------------------------------------------------------------------ chapter card: STEP n
const Chapter: React.FC<SceneProps> = ({ lt, d, at, p }) => {
  const n = String(p.n ?? "1"), col = [C.sky, C.pink, C.green][Number(n) - 1] ?? C.clay;
  const a0 = A(at, 0, 0.2), a1 = A(at, 1, a0 + 0.8);
  const drop = k01(lt, a0, 0.5);
  return (
    <div style={{ ...abs({ inset: 0 }), ...drift(lt, d, 0.05) }}>
      {Array.from({ length: 14 }, (_, i) => (
        <div key={i} style={abs({ left: -400 + i * 190 + ((lt * 120) % 190), top: -200, width: 60, height: 1500, background: col, opacity: 0.06, transform: "rotate(24deg)" })} />
      ))}
      <div style={{ ...center(700, 360), ...slideX(lt, 0.05, 0.45, -160), fontFamily: DISPLAY, fontSize: 190, color: "#fff", letterSpacing: 6 }}>STEP</div>
      <div style={{ ...center(1130, 370), opacity: clamp(drop * 3), transform: `translateY(${(1 - back(drop, 2)) * -300}px) rotate(${(1 - drop) * -20}deg)`,
        fontFamily: DISPLAY, fontSize: 430, color: col, textShadow: `0 0 90px ${col}99, 0 20px 0 rgba(0,0,0,0.35)`, lineHeight: 1 }}>{n}</div>
      <div style={{ ...center(960, 685), ...pop(lt, a1, 0.45) }}><Marker p={k01(lt, a1 + 0.15, 0.35)} color={col} size={92}>{String(p.title ?? "")}</Marker></div>
      <div style={{ ...center(960, 795), ...rise(lt, a1 + 0.35), fontFamily: HEAVY, fontWeight: 600, fontSize: 34, color: C.sub, whiteSpace: "nowrap" }}>{String(p.sub ?? "")}</div>
    </div>
  );
};

// ------------------------------------------------------------------ the 3 best options
const OPTS = [
  { badge: "FREE START", c: C.green, name: ["Buffer", "Metricool"], line: "Free plan + official connector", icon: "bolt" },
  { badge: "ALL-IN-ONE", c: C.clay, name: ["Blotato"], line: "12 platforms + comments / DMs", icon: "globe" },
  { badge: "OPEN-SOURCE", c: C.violet, name: ["Postiz"], line: "30+ platforms · self-host", icon: "server" },
];
const Tools3: React.FC<SceneProps> = ({ lt, d, at }) => {
  const ts = [0, 1, 2].map((i) => A(at, i, 0.6 + i * 0.3));
  const f = A(at, 3, 99), fk = eOut(k01(lt, f, 0.4));
  return (
    <div style={{ ...abs({ inset: 0 }), ...drift(lt, d, 0.04) }}>
      <div style={{ ...center(960, 140), ...rise(lt, 0.1), fontFamily: DISPLAY, fontSize: 86, color: "#fff", whiteSpace: "nowrap" }}><span style={{ color: C.yellow }}>3</span> BEST OPTIONS</div>
      {OPTS.map((o, i) => {
        const focus = i === 0 ? 1 + 0.07 * fk : 1 - 0.06 * fk;
        return (
          <div key={i} style={{ ...center(400 + i * 560, 500), ...pop(lt, ts[i], 0.45), opacity: (lt >= ts[i] ? 1 : 0) * (i === 0 ? 1 : 1 - 0.55 * fk) }}>
            <div style={{ transform: `scale(${focus})` }}>
              <Glass glow={o.c} style={{ width: 480, height: 520, padding: 36, boxSizing: "border-box", display: "flex", flexDirection: "column", alignItems: "center", gap: 22 }}>
                <Chip color={o.c} size={24}>{o.badge}</Chip>
                <div style={{ width: 130, height: 130, borderRadius: 36, background: o.c + "22", border: `2px solid ${o.c}`, display: "flex", alignItems: "center", justifyContent: "center", marginTop: 6 }}><Icon name={o.icon} size={76} color={o.c} /></div>
                <div style={{ textAlign: "center", fontFamily: HEAVY, fontWeight: 900, fontSize: o.name.length > 1 ? 50 : 66, color: "#fff", lineHeight: 1.1 }}>{o.name.join(" & ")}</div>
                <div style={{ textAlign: "center", fontFamily: HEAVY, fontWeight: 600, fontSize: 27, color: C.sub }}>{o.line}</div>
              </Glass>
            </div>
          </div>
        );
      })}
    </div>
  );
};

// ------------------------------------------------------------------ free start: Buffer / Metricool
const Free: React.FC<SceneProps> = ({ lt, d, at }) => {
  const tb = A(at, 0, 0.2), tm = A(at, 1, 0.7), tf = A(at, 2, 2.5), to = A(at, 3, 3.6);
  const cards = [{ n: "Buffer", i: "calendar", c: C.sky, t: tb }, { n: "Metricool", i: "chart", c: C.orange, t: tm }];
  return (
    <div style={{ ...abs({ inset: 0 }), ...drift(lt, d, 0.05) }}>
      <div style={{ ...center(960, 130), ...pop(lt, 0.05) }}><Chip icon="bolt" color={C.green} size={34}>FREE START</Chip></div>
      {cards.map((c, i) => (
        <div key={i} style={{ ...center(620 + i * 680, 470), ...pop(lt, c.t, 0.45) }}>
          <Glass glow={c.c} style={{ width: 580, height: 470, padding: 40, boxSizing: "border-box", display: "flex", flexDirection: "column", alignItems: "center", gap: 24, position: "relative" }}>
            <div style={{ width: 140, height: 140, borderRadius: 40, background: c.c, display: "flex", alignItems: "center", justifyContent: "center", boxShadow: `0 0 40px ${c.c}88` }}><Icon name={c.i} size={84} color="#fff" sw={2.4} /></div>
            <div style={{ fontFamily: HEAVY, fontWeight: 900, fontSize: 76, color: "#fff" }}>{c.n}</div>
            <div style={{ display: "flex", alignItems: "center", gap: 14, padding: "12px 22px", borderRadius: 16, background: C.cdark, border: `1px solid ${C.cline}`, ...rise(lt, to + i * 0.2) }}>
              <Spark size={36} t={lt} /><span style={{ fontFamily: UI, fontWeight: 600, fontSize: 28, color: C.ctext }}>Official Claude connector</span><Check p={k01(lt, to + i * 0.2 + 0.2, 0.4)} size={38} />
            </div>
            <div style={{ ...abs({ right: -34, top: -30 }), ...pop(lt, tf + i * 0.2, 0.35, 2) }}><Stamp color={C.green} rot={10} size={54}>FREE PLAN</Stamp></div>
          </Glass>
        </div>
      ))}
    </div>
  );
};

// ------------------------------------------------------------------ Blotato: one place, 12 platforms, comments + DMs
const BL_FIRST: PlatId[] = ["ig", "yt", "li", "th", "x"];
const BL_MORE: PlatId[] = ["fb", "tt", "pin", "bs", "gb"];
const Blotato: React.FC<SceneProps> = ({ lt, d, at }) => {
  const tSolo = A(at, 0, 0.5), tTiles = [1, 2, 3, 4, 5].map((i) => A(at, i, 1.5 + i * 0.5)), t12 = A(at, 6, 6.3);
  const tFeat = [7, 8, 9, 10].map((i) => A(at, i, 7 + i * 0.5)), tName = A(at, 11, 11.6), tBest = A(at, 12, 12.6);
  const k2 = eio3(k01(lt, t12 - 0.2, 0.9));
  const all = [...BL_FIRST, ...BL_MORE];
  const feats = [{ t: "Posting", i: "send", x: 360, y: 300 }, { t: "Analytics", i: "chart", x: 360, y: 640 }, { t: "Comments", i: "comment", x: 1560, y: 300 }, { t: "DMs", i: "mail", x: 1560, y: 640 }];
  const count = Math.round(lerp(5, 12, eOut(k01(lt, t12, 0.8))));
  return (
    <div style={{ ...abs({ inset: 0 }), ...drift(lt, d, 0.04) }}>
      <div style={{ ...center(lerp(300, 960, k2), lerp(470, 470, k2)), opacity: 1 - k2, ...{} }}>
        <div style={{ ...pop(lt, tSolo), display: "flex", flexDirection: "column", alignItems: "center", gap: 16 }}>
          <div style={{ width: 200, height: 200, borderRadius: 200, background: "linear-gradient(160deg,#3b2a5c,#1b1430)", border: `3px solid ${C.yellow}`, display: "flex", alignItems: "center", justifyContent: "center" }}><Icon name="user" size={120} color="#fff" /></div>
          <Chip color={C.yellow} size={26}>SOLO CREATOR</Chip>
        </div>
      </div>
      {all.map((id, i) => {
        const first = i < 5;
        const a = (i / all.length) * Math.PI * 2 - Math.PI / 2 + Math.max(0, lt - t12) * 0.25;
        const ox = 960 + Math.cos(a) * 420, oy = 470 + Math.sin(a) * 290;
        const rx = 760 + i * 220, ry = 470;
        const x = first ? lerp(rx, ox, k2) : ox, y = first ? lerp(ry, oy, k2) : oy;
        const st = first ? pop(lt, tTiles[i], 0.4) : pop(lt, t12 + 0.1 + (i - 5) * 0.08, 0.4);
        return <div key={id} style={{ ...center(x, y) }}><div style={st}><Plat id={id} size={first ? lerp(120, 96, k2) : 96} /></div></div>;
      })}
      <div style={{ ...center(960, 470), opacity: k2 }}>
        <Glass glow={C.clay} style={{ width: 440, height: 230, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 10 }}>
          {lt < tName ? (
            <>
              <div style={{ fontFamily: DISPLAY, fontSize: 130, color: C.yellow, lineHeight: 1 }}>{count}</div>
              <div style={{ fontFamily: HEAVY, fontWeight: 800, fontSize: 30, color: "#fff" }}>PLATFORMS · 1 JAGAH</div>
            </>
          ) : (
            <div style={{ ...pop(lt, tName), display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
              <div style={{ fontFamily: HEAVY, fontWeight: 900, fontSize: 64, color: "#fff" }}>Blotato <span style={{ color: C.clay }}>MCP</span></div>
              <div style={{ fontFamily: MONO, fontWeight: 600, fontSize: 26, color: C.yellow, padding: "6px 14px", borderRadius: 10, background: "rgba(0,0,0,0.4)" }}>mcp.blotato.com/mcp</div>
            </div>
          )}
        </Glass>
      </div>
      {feats.map((f, i) => <div key={f.t} style={{ ...center(f.x, f.y), ...pop(lt, tFeat[i], 0.4) }}><Chip icon={f.i} color={[C.sky, C.green, C.pink, C.orange][i]} size={34}>{f.t}</Chip></div>)}
      <div style={{ ...center(1390, 225), ...pop(lt, tBest, 0.35, 2) }}><Stamp color={C.yellow} rot={-7} size={64}>BEST · SOLO CREATORS</Stamp></div>
    </div>
  );
};

// ------------------------------------------------------------------ Postiz: open source, 30+ platforms, self-host free
const Postiz: React.FC<SceneProps> = ({ lt, d, at }) => {
  const tO = A(at, 0, 0.6), t30 = A(at, 1, 1.5), tN = A(at, 2, 4.3), tS = A(at, 3, 6.8), tF = A(at, 4, 7.2);
  const n = Math.round(30 * eOut(k01(lt, t30, 1.2)));
  return (
    <div style={{ ...abs({ inset: 0 }), ...drift(lt, d, 0.04) }}>
      <div style={{ ...center(960, 140), ...pop(lt, tN, 0.45), display: "flex", alignItems: "center", gap: 24 }}>
        <span style={{ fontFamily: HEAVY, fontWeight: 900, fontSize: 70, color: "#fff" }}>Postiz <span style={{ color: C.violet }}>MCP</span></span>
        <span style={{ fontFamily: MONO, fontWeight: 600, fontSize: 28, color: C.yellow, padding: "8px 16px", borderRadius: 10, background: "rgba(0,0,0,0.45)", border: `1px solid ${C.line}` }}>mcp.postiz.com</span>
      </div>
      <div style={{ ...center(380, 500), ...pop(lt, tO, 0.45) }}>
        <Glass glow={C.violet} style={{ width: 460, height: 440, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 26 }}>
          <div style={{ fontFamily: MONO, fontWeight: 800, fontSize: 130, color: C.violet, lineHeight: 1 }}>{"</>"}</div>
          <Marker p={k01(lt, tO + 0.2, 0.3)} color={C.violet} ink="#fff" size={62}>OPEN-SOURCE</Marker>
        </Glass>
      </div>
      <div style={{ ...center(960, 500), ...pop(lt, t30, 0.45) }}>
        <Glass style={{ width: 440, height: 440, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 4 }}>
          <div style={{ fontFamily: DISPLAY, fontSize: 210, color: C.yellow, lineHeight: 1 }}>{n}+</div>
          <div style={{ fontFamily: HEAVY, fontWeight: 800, fontSize: 40, color: "#fff" }}>PLATFORMS</div>
        </Glass>
      </div>
      <div style={{ ...center(1540, 500), ...pop(lt, tS, 0.45) }}>
        <Glass glow={C.green} style={{ width: 460, height: 440, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 14, position: "relative" }}>
          {[0, 1, 2].map((r) => (
            <div key={r} style={{ width: 300, height: 66, borderRadius: 14, background: "#201b30", border: `2px solid ${C.line}`, display: "flex", alignItems: "center", gap: 14, padding: "0 20px", boxSizing: "border-box" }}>
              {[0, 1, 2].map((l) => <div key={l} style={{ width: 14, height: 14, borderRadius: 14, background: (Math.floor(lt * 4 + r + l * 2) % 3) ? C.green : "#1a3", boxShadow: `0 0 10px ${C.green}` }} />)}
              <div style={{ flex: 1, height: 8, borderRadius: 8, background: "rgba(255,255,255,0.15)" }} />
            </div>
          ))}
          <div style={{ fontFamily: HEAVY, fontWeight: 800, fontSize: 32, color: "#fff", marginTop: 10 }}>Khud ka server</div>
          <div style={{ ...abs({ right: -30, top: -34 }), ...pop(lt, tF, 0.35, 2) }}><Stamp color={C.green} rot={9} size={60}>FREE</Stamp></div>
        </Glass>
      </div>
    </div>
  );
};

// ------------------------------------------------------------------ Claude app: Settings > Customize > Connectors > Add custom connector (our own mock UI)
const NAV = ["General", "Customize", "Connectors", "Privacy", "Billing"];
const CONN = [{ n: "Buffer", c: C.sky }, { n: "Metricool", c: C.orange }, { n: "Blotato", c: C.clay }, { n: "Postiz", c: C.violet }];
const Settings: React.FC<SceneProps> = ({ lt, d, at }) => {
  const t2 = A(at, 0, 0.3), tOpen = A(at, 1, 1.9), tSet = A(at, 2, 3.5), tCus = A(at, 3, 4.3), tCon = A(at, 4, 5.2);
  const page = lt < tSet ? 0 : lt < tCus ? 1 : lt < tCon ? 2 : 3;
  const wx = 260, wy = 220; // window origin
  const crumbs = ["Settings", "Customize", "Connectors", "Add custom connector"];
  const lit = [tSet, tCus, tCon, tCon + 0.8];
  return (
    <div style={{ ...abs({ inset: 0 }), ...drift(lt, d, 0.03) }}>
      <div style={{ ...abs({ left: 0, right: 0, top: 128 }), display: "flex", justifyContent: "center", gap: 14, alignItems: "center" }}>
        {crumbs.map((c, i) => (
          <React.Fragment key={c}>
            {i ? <span style={{ fontFamily: HEAVY, fontWeight: 800, fontSize: 30, color: lt > lit[i] ? C.yellow : C.dim }}>›</span> : null}
            <span style={{ fontFamily: HEAVY, fontWeight: 800, fontSize: 30, padding: "8px 18px", borderRadius: 12, color: lt > lit[i] ? C.dark : C.dim, background: lt > lit[i] ? C.yellow : "rgba(255,255,255,0.06)", transform: `scale(${1 + 0.12 * Math.sin(k01(lt, lit[i], 0.3) * Math.PI)})` }}>{c}</span>
          </React.Fragment>
        ))}
      </div>
      <div style={{ ...center(960, 62), ...pop(lt, t2) }}><Chip icon="clock" color={C.green} size={26}>2 MINUTE KA KAAM</Chip></div>
      <div style={{ ...abs({ left: wx, top: wy }), ...rise(lt, tOpen - 0.5, 0.5, 80) }}>
        <Win w={1400} h={600} title="Claude" accent={C.clay + "66"}>
          <div style={{ display: "flex", height: "100%", background: C.cdark }}>
            <div style={{ width: 280, background: C.cdark2, borderRight: `1px solid ${C.cline}`, padding: 24, boxSizing: "border-box", display: "flex", flexDirection: "column", gap: 14 }}>
              <ClaudeHead t={lt} size={30} />
              {(page === 0 ? ["New chat", "Chats", "Projects", "Artifacts"] : NAV).map((n, i) => {
                const on = (page === 1 && i === 0) || (page === 2 && n === "Customize") || (page === 3 && n === "Connectors");
                return <div key={n} style={{ marginTop: i === 0 ? 14 : 0, padding: "10px 14px", borderRadius: 10, background: on ? "#3a3935" : "transparent", fontFamily: UI, fontWeight: 500, fontSize: 22, color: on ? "#fff" : "#b0aea5" }}>{n}</div>;
              })}
              {page === 0 ? <div style={{ marginTop: "auto", display: "flex", alignItems: "center", gap: 10, padding: "10px 14px", borderRadius: 10, background: lt > tSet - 0.4 ? "#3a3935" : "transparent", fontFamily: UI, fontSize: 22, color: "#ddd" }}><Icon name="gear" size={26} color="#ddd" />Settings</div> : null}
            </div>
            <div style={{ flex: 1, padding: "34px 40px", position: "relative" }}>
              {page === 0 ? <div style={{ ...center(560, 240), fontFamily: SERIF, fontSize: 46, color: C.ctext, whiteSpace: "nowrap" }}>Good evening</div> : null}
              {page === 1 || page === 2 ? (
                <div style={{ fontFamily: UI, color: C.ctext }}>
                  <div style={{ fontSize: 36, fontWeight: 600, marginBottom: 26 }}>{page === 1 ? "Settings" : "Customize"}</div>
                  {[0, 1, 2].map((r) => <div key={r} style={{ height: 54, borderRadius: 12, background: "rgba(255,255,255,0.05)", marginBottom: 14, width: `${86 - r * 14}%` }} />)}
                </div>
              ) : null}
              {page === 3 ? (
                <div style={{ fontFamily: UI, color: C.ctext, ...rise(lt, tCon, 0.35, 20) }}>
                  <div style={{ display: "flex", alignItems: "center", marginBottom: 22 }}>
                    <div style={{ fontSize: 36, fontWeight: 600 }}>Connectors</div>
                    <div style={{ marginLeft: "auto", ...pop(lt, tCon + 0.5) }}>
                      <div style={{ padding: "12px 22px", borderRadius: 12, background: C.clay, color: "#fff", fontSize: 24, fontWeight: 600, display: "flex", gap: 10, alignItems: "center",
                        boxShadow: `0 0 ${20 + 20 * Math.sin(lt * 6)}px ${C.clay}` }}>+ Add custom connector</div>
                    </div>
                  </div>
                  {CONN.map((c, i) => (
                    <div key={c.n} style={{ display: "flex", alignItems: "center", gap: 18, padding: "14px 18px", borderRadius: 14, background: "rgba(255,255,255,0.04)", border: `1px solid ${C.cline}`, marginBottom: 12, ...rise(lt, tCon + 0.1 + i * 0.1, 0.3, 20) }}>
                      <div style={{ width: 44, height: 44, borderRadius: 12, background: c.c, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: HEAVY, fontWeight: 900, fontSize: 24, color: "#fff" }}>{c.n[0]}</div>
                      <div style={{ fontSize: 26, fontWeight: 500 }}>{c.n}</div>
                      <div style={{ marginLeft: "auto", fontSize: 20, color: "#b0aea5", border: `1px solid ${C.cline}`, padding: "6px 14px", borderRadius: 9 }}>Connect</div>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
        </Win>
      </div>
      <Cursor lt={lt} path={[[0, 1500, 1000], [tOpen, 1200, 700], [tSet, wx + 110, wy + 553, 1], [tCus, wx + 110, wy + 219, 1], [tCon, wx + 120, wy + 279, 1], [tCon + 1.0, wx + 1240, wy + 50 + 60]]} />
    </div>
  );
};

// ------------------------------------------------------------------ add custom connector dialog: paste the MCP URL
const UrlPaste: React.FC<SceneProps> = ({ lt, d, at }) => {
  const t0 = A(at, 0, 0.2), tP = A(at, 1, 2.0), tA = A(at, 2, 3.0);
  const url = "https://mcp.blotato.com/mcp";
  const pasted = lt >= tP, flash = Math.sin(k01(lt, tP, 0.4) * Math.PI);
  const mx = 510, my = 210;
  return (
    <div style={{ ...abs({ inset: 0 }), ...drift(lt, d, 0.05) }}>
      <div style={{ ...abs({ left: mx, top: my }), ...pop(lt, t0, 0.4, 0.8) }}>
        <div style={{ width: 900, height: 560, borderRadius: 24, background: C.cdark, border: `2px solid ${C.cline}`, boxShadow: `0 40px 90px rgba(0,0,0,0.6), 0 0 60px ${C.clay}33`, padding: "36px 44px", boxSizing: "border-box", fontFamily: UI, color: C.ctext }}>
          <div style={{ fontSize: 38, fontWeight: 600, marginBottom: 30 }}>Add custom connector</div>
          <div style={{ fontSize: 22, color: "#b0aea5", marginBottom: 8 }}>Name</div>
          <div style={{ height: 66, borderRadius: 12, border: `2px solid ${C.cline}`, background: "#30302C", padding: "0 20px", display: "flex", alignItems: "center", fontSize: 28, marginBottom: 24 }}>{typed("Blotato", lt, t0 + 0.4, 12)}</div>
          <div style={{ fontSize: 22, color: "#b0aea5", marginBottom: 8 }}>Remote MCP server URL</div>
          <div style={{ height: 66, borderRadius: 12, border: `2px solid ${pasted ? C.clay : C.cline}`, background: `rgba(217,119,87,${0.25 * flash})`, padding: "0 20px", display: "flex", alignItems: "center", fontFamily: MONO, fontSize: 28, color: pasted ? C.yellow : "#77756d" }}>
            {pasted ? url : "https://…"}{!pasted && blink(lt) ? "|" : ""}
          </div>
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 18, marginTop: 44 }}>
            <Btn color="#3a3935">Cancel</Btn>
            <Btn color={C.clay} press={k01(lt, tA, 0.25)}>{lt > tA + 0.15 ? <><Spinner lt={lt} size={30} color="#fff" />Adding…</> : "Add"}</Btn>
          </div>
        </div>
      </div>
      {lt > tP - 0.1 && lt < tP + 1.2 ? <div style={{ ...center(1500, 520 - 40 * k01(lt, tP, 1.2)), opacity: Math.sin(k01(lt, tP - 0.1, 1.3) * Math.PI) }}><Chip icon="link" color={C.yellow} size={30}>Ctrl + V</Chip></div> : null}
      <Cursor lt={lt} path={[[0, 1300, 900], [tP - 0.5, mx + 450, my + 330, 1], [tA - 0.4, mx + 790, my + 495], [tA, mx + 800, my + 500, 1]]} />
    </div>
  );
};

// ------------------------------------------------------------------ official OAuth sign-in: pick accounts, allow, connected
const Toggle: React.FC<{ on: number }> = ({ on }) => (
  <div style={{ width: 76, height: 42, borderRadius: 42, background: on > 0.5 ? C.green : "#c9c6bd", position: "relative", flexShrink: 0 }}>
    <div style={abs({ top: 4, left: 4 + 34 * eOut(on), width: 34, height: 34, borderRadius: 34, background: "#fff", boxShadow: "0 2px 6px rgba(0,0,0,0.3)" })} />
  </div>
);
const Oauth: React.FC<SceneProps> = ({ lt, d, at }) => {
  const tI = A(at, 0, 0.8), tY = A(at, 1, 1.9), tO = A(at, 2, 2.7), tA = A(at, 3, 3.7), tC = A(at, 4, 4.2);
  const ox = 200, oy = 170;
  const accts: { id: PlatId; n: string; t: number }[] = [{ id: "ig", n: "Instagram Business", t: tI }, { id: "yt", n: "YouTube channel", t: tY }];
  return (
    <div style={{ ...abs({ inset: 0 }), ...drift(lt, d, 0.03) }}>
      <div style={{ ...abs({ left: ox, top: oy }), ...rise(lt, 0, 0.4, 60) }}>
        <Win w={900} h={640} title="Sign in" dark={false} accent="#ffffff44">
          <div style={{ padding: "30px 46px", fontFamily: UI, color: "#1a1a1a" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 18, justifyContent: "center", marginBottom: 20 }}>
              <div style={{ width: 70, height: 70, borderRadius: 18, background: C.cdark, display: "flex", alignItems: "center", justifyContent: "center" }}><Spark size={44} t={lt} /></div>
              <div style={{ display: "flex", gap: 6 }}>{[0, 1, 2].map((i) => <div key={i} style={{ width: 10, height: 10, borderRadius: 10, background: "#999", opacity: 0.4 + 0.6 * ((Math.floor(lt * 4) - i + 3) % 3 === 0 ? 1 : 0) }} />)}</div>
              <div style={{ width: 70, height: 70, borderRadius: 18, background: C.clay, display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontFamily: HEAVY, fontWeight: 900, fontSize: 36 }}>B</div>
            </div>
            <div style={{ textAlign: "center", fontSize: 32, fontWeight: 600, marginBottom: 6 }}>Claude wants to connect</div>
            <div style={{ textAlign: "center", fontSize: 22, color: "#666", marginBottom: 24 }}>Post · Schedule · Read analytics</div>
            {accts.map((a) => (
              <div key={a.n} style={{ display: "flex", alignItems: "center", gap: 18, padding: "16px 20px", borderRadius: 16, border: `2px solid ${lt > a.t ? C.green : "#ddd"}`, marginBottom: 14, background: "#fff" }}>
                <Plat id={a.id} size={52} />
                <div style={{ fontSize: 26, fontWeight: 600, flex: 1 }}>{a.n}</div>
                <Toggle on={k01(lt, a.t, 0.25)} />
              </div>
            ))}
            <div style={{ display: "flex", justifyContent: "center", marginTop: 22 }}><Btn color={C.clay} press={k01(lt, tA, 0.25)} style={{ width: 380 }}>Allow</Btn></div>
          </div>
        </Win>
      </div>
      <div style={{ ...center(1490, 330), ...pop(lt, tO, 0.45) }}>
        <Glass glow={C.green} style={{ padding: "26px 34px", display: "flex", alignItems: "center", gap: 20, whiteSpace: "nowrap" }}>
          <Icon name="lock" size={70} color={C.green} />
          <div><div style={{ fontFamily: HEAVY, fontWeight: 900, fontSize: 38, color: "#fff" }}>OFFICIAL LOGIN</div><div style={{ fontFamily: HEAVY, fontWeight: 600, fontSize: 26, color: C.sub }}>OAuth · no password sharing</div></div>
        </Glass>
      </div>
      <div style={{ ...center(1490, 610), ...pop(lt, tC, 0.4, 2) }}><Stamp color={C.green} rot={-6} size={72}>CONNECTED ✓</Stamp></div>
      <Cursor lt={lt} path={[[0, 1200, 900], [tI, ox + 760, oy + 50 + 370, 1], [tY, ox + 760, oy + 50 + 455, 1], [tA, ox + 450, oy + 50 + 545, 1], [tA + 0.8, ox + 560, oy + 640]]} />
    </div>
  );
};

// ------------------------------------------------------------------ Claude Code: claude mcp add
const Terminal: React.FC<SceneProps> = ({ lt, d, at }) => {
  const tT = A(at, 0, 1.0), tD = A(at, 1, 3.4);
  const cmd = "claude mcp add --transport http blotato https://mcp.blotato.com/mcp";
  const L = (s: React.ReactNode, c = "#e6e6e6") => <div style={{ fontFamily: MONO, fontWeight: 500, fontSize: 29, color: c, lineHeight: 1.55, whiteSpace: "pre-wrap", wordBreak: "break-all" }}>{s}</div>;
  return (
    <div style={{ ...abs({ inset: 0 }), ...drift(lt, d, 0.05) }}>
      <div style={{ ...center(960, 130), ...pop(lt, 0.1) }}><Chip icon="term" color={C.clay} size={32}>Claude Code user?</Chip></div>
      <div style={{ ...abs({ left: 230, top: 210 }), ...rise(lt, 0.2, 0.4, 50) }}>
        <Win w={1460} h={560} title="Terminal">
          <div style={{ background: "#0d0b14", height: "100%", padding: "28px 36px", boxSizing: "border-box" }}>
            {L(<><span style={{ color: C.green }}>~/my-channel $ </span>{typed(cmd, lt, tT, 42)}{lt < tD && blink(lt) ? <span style={{ background: "#ddd", color: "#000" }}> </span> : null}</>)}
            {lt > tD ? <div style={rise(lt, tD, 0.3, 14)}>{L(<><span style={{ color: C.green }}>✓ </span>Added HTTP MCP server blotato with URL: https://mcp.blotato.com/mcp to local config</>, "#bdbdbd")}</div> : null}
            {lt > tD + 0.5 ? <div style={rise(lt, tD + 0.5, 0.3, 14)}>{L(<><span style={{ color: C.green }}>~/my-channel $ </span>claude</>)}</div> : null}
            {lt > tD + 0.9 ? <div style={{ ...rise(lt, tD + 0.9, 0.3, 14), marginTop: 10, padding: "14px 20px", borderRadius: 12, border: `2px solid ${C.clay}`, display: "inline-block" }}>
              {L(<><span style={{ color: C.clay }}>&gt; /mcp</span>{"   "}blotato <span style={{ color: C.green }}>● connected</span></>)}
            </div> : null}
          </div>
        </Win>
      </div>
    </div>
  );
};

// ------------------------------------------------------------------ the reel is ready: final.mp4 on a phone; 5 places, no brain needed
const PhoneClip: React.FC<{ w: number; src: string; glow?: string }> = ({ w, src, glow = C.clay }) => (
  <div style={{ width: w, height: w * 2.05, borderRadius: w * 0.14, background: "linear-gradient(160deg,#2b2b38,#0c0c12 40%,#1c1c26)", padding: w * 0.028, boxSizing: "border-box", boxShadow: `0 40px 80px rgba(0,0,0,0.6), 0 0 60px ${glow}55` }}>
    <div style={{ width: "100%", height: "100%", borderRadius: w * 0.115, overflow: "hidden", position: "relative", background: "#000" }}>
      <Loop durationInFrames={180}><OffthreadVideo src={staticFile(src)} muted style={{ width: "100%", height: "100%", objectFit: "cover" }} /></Loop>
    </div>
  </div>
);
const VideoReady: React.FC<SceneProps> = ({ lt, d, at }) => {
  const tF = A(at, 0, 1.0), t5 = A(at, 1, 3.4), tB = A(at, 2, 4.0);
  const ids: PlatId[] = ["yt", "ig", "li", "x", "th"];
  return (
    <div style={{ ...abs({ inset: 0 }), ...drift(lt, d, 0.04) }}>
      <div style={{ ...center(520, 470), ...pop(lt, 0.1, 0.5, 0.6) }}><PhoneClip w={300} src="clips/final.mp4" /></div>
      <div style={{ ...center(520, 820 - 30), ...pop(lt, tF) }}><Chip icon="video" color={C.green} size={28}>final.mp4 · READY</Chip></div>
      {ids.map((id, i) => {
        const a = Math.PI * (1.15 + i * 0.175);
        return <div key={id} style={{ ...center(1330 + Math.cos(a) * 330, 520 + Math.sin(a) * 330), ...pop(lt, t5 - 0.3 + i * 0.08) }}><Plat id={id} size={100} /></div>;
      })}
      <div style={{ ...center(1330, 470), ...pop(lt, t5) }}>
        <div style={{ position: "relative", width: 190, height: 190, borderRadius: 190, background: "rgba(255,255,255,0.08)", border: `3px solid ${C.pink}`, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <Icon name="brain" size={120} color={C.pink} />
          <div style={abs({ left: -10, right: -10, top: "48%", height: 16, borderRadius: 8, background: C.red, transform: `rotate(-35deg) scaleX(${eOut(k01(lt, tB, 0.25))})`, boxShadow: `0 0 20px ${C.red}` })} />
        </div>
      </div>
      <div style={{ ...center(1330, 720), ...pop(lt, tB + 0.2, 0.35, 2) }}><Stamp color={C.yellow} rot={-5} size={58}>5 JAGAH? NAHI!</Stamp></div>
    </div>
  );
};

// ------------------------------------------------------------------ brand voice skill
const BrandVoice: React.FC<SceneProps> = ({ lt, d, at }) => {
  const tC = A(at, 0, 0.3), tT = A(at, 1, 3.1), tH = A(at, 2, 3.8), tA = A(at, 3, 4.8), tS = A(at, 4, 5.3);
  const rows = [{ k: "Tone", v: "Dost jaisa · masti + helpful", t: tT }, { k: "Style", v: "Hinglish (Roman Hindi + English)", t: tH }, { k: "CTA", v: 'Comment "AUTOMATE"', t: tA }, { k: "Handle", v: "@anshul_rathaur47", t: tA + 0.2 }];
  return (
    <div style={{ ...abs({ inset: 0 }), ...drift(lt, d, 0.04) }}>
      <div style={{ ...abs({ left: 200, top: 150 }), ...pop(lt, tC, 0.45, 0.7) }}>
        <Glass glow={C.yellow} style={{ width: 1000, height: 620, padding: "36px 46px", boxSizing: "border-box" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 18, marginBottom: 30 }}>
            <Icon name="doc" size={56} color={C.yellow} />
            <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 36, color: "#fff" }}>brand-voice.md</div>
            <div style={{ marginLeft: "auto" }}><Chip color={C.yellow} size={22}>CLAUDE SKILL</Chip></div>
          </div>
          {rows.map((r) => (
            <div key={r.k} style={{ display: "flex", alignItems: "center", gap: 20, padding: "18px 22px", borderRadius: 16, background: "rgba(255,255,255,0.05)", marginBottom: 14, border: `2px solid ${lt > r.t ? C.yellow + "88" : "transparent"}` }}>
              <div style={{ width: 150, fontFamily: HEAVY, fontWeight: 800, fontSize: 30, color: C.yellow }}>{r.k}</div>
              <div style={{ fontFamily: UI, fontWeight: 500, fontSize: 32, color: "#fff" }}>{typed(r.v, lt, r.t, 60)}</div>
            </div>
          ))}
        </Glass>
      </div>
      <div style={{ ...center(1530, 330), ...pop(lt, tC + 0.3) }}><Spark size={230} t={lt} breathe={0.06} glow={30} rot={lt * 12} /></div>
      <div style={{ ...center(1530, 560), ...pop(lt, tS, 0.35, 2) }}><Stamp color={C.green} rot={-6} size={70}>SAVED ✓</Stamp></div>
    </div>
  );
};

// ------------------------------------------------------------------ the exact prompt, typed in sync with the voice
type Seg = [string, string?];
const PROMPT: Seg[][] = [
  [["Mere folder se "], ["final.mp4", C.yellow], [" video lo. "]],
  [["Ise "], ["kal subah 11 baje", C.green], [" "], ["YouTube Shorts", "#ff6b6b"], [", "], ["Instagram Reels", C.pink], [" aur "], ["LinkedIn", C.sky], [" par schedule kar do. "]],
  [["Lekin har platform ke liye "], ["alag text", C.yellow], [" likho - "]],
  [["YouTube ke liye "], ["high-CTR search title aur tags", "#ff6b6b"], [", "]],
  [["Instagram ke liye "], ["hook wala Hinglish caption", C.pink], [" aur "], ["5 niche hashtags", C.pink], [", "]],
  [["aur LinkedIn ke liye ek "], ["short professional takeaway post", C.sky], ["."]],
];
const Prompt: React.FC<SceneProps> = ({ lt, d, at }) => {
  const t1 = A(at, 0, 1.3), starts = PROMPT.map((_, i) => A(at, 1 + i, 2.5 + i * 3)), tEnd = A(at, 7, d - 0.6);
  const ends = starts.map((s, i) => (i + 1 < starts.length ? starts[i + 1] - 0.1 : tEnd));
  const sent = lt > tEnd + 0.15;
  return (
    <div style={{ ...abs({ inset: 0 }), ...drift(lt, d, 0.05, 0, -10) }}>
      <div style={{ ...center(960, 120), ...pop(lt, t1), display: "flex", alignItems: "center", gap: 16 }}>
        <Spark size={56} t={lt} /><Marker p={k01(lt, t1 + 0.15, 0.3)} color={C.clay} ink="#fff" size={70}>SIRF 1 PROMPT</Marker>
      </div>
      <div style={{ ...abs({ left: 170, top: 200 }), ...rise(lt, 0.1, 0.4, 50) }}>
        <div style={{ width: 1580, height: 600, borderRadius: 28, background: C.cdark, border: `2px solid ${C.cline}`, boxShadow: `0 40px 90px rgba(0,0,0,0.6), 0 0 70px ${C.clay}22`, padding: "34px 46px", boxSizing: "border-box", position: "relative" }}>
          <ClaudeHead t={lt} size={34} />
          <div style={{ marginTop: 24, fontFamily: UI, fontSize: 40, lineHeight: 1.5, color: C.ctext }}>
            {PROMPT.map((chunk, ci) => {
              const total = chunk.reduce((n, s) => n + s[0].length, 0);
              let shown = Math.floor(total * clamp((lt - starts[ci]) / Math.max(0.4, ends[ci] - starts[ci])));
              return chunk.map((s, si) => {
                const n = Math.min(s[0].length, Math.max(0, shown)); shown -= s[0].length;
                if (n <= 0) return null;
                const txt = s[0].slice(0, n);
                return s[1] ? <span key={`${ci}-${si}`} style={{ color: "#fff", fontWeight: 600, background: `linear-gradient(0deg, ${s[1]}55 0 38%, transparent 38%)`, borderBottom: `3px solid ${s[1]}` }}>{txt}</span> : <span key={`${ci}-${si}`}>{txt}</span>;
              });
            })}
            {!sent && blink(lt) ? <span style={{ color: C.clay }}>|</span> : null}
          </div>
          <div style={abs({ right: 30, bottom: 26, width: 76, height: 76, borderRadius: 18, background: C.clay, display: "flex", alignItems: "center", justifyContent: "center", transform: `scale(${1 - 0.18 * Math.sin(k01(lt, tEnd, 0.3) * Math.PI)})`, boxShadow: sent ? `0 0 40px ${C.clay}` : undefined })}>
            <Icon name="upload" size={40} color="#fff" sw={2.6} />
          </div>
        </div>
      </div>
    </div>
  );
};

// ------------------------------------------------------------------ three platforms, three different copies
const COPY: { id: PlatId; title: string; body: string; tags: string[] }[] = [
  { id: "yt", title: "YouTube Shorts", body: "Claude Se Socials Automate Kaise Kare? (1 Prompt Trick)", tags: ["claude ai", "automation", "mcp", "creator tips"] },
  { id: "ig", title: "Instagram Reels", body: "Ek prompt… aur saare posts scheduled. Tumne try kiya? Comment AUTOMATE", tags: ["#claudeai", "#aitools", "#reelstips", "#creator", "#automation"] },
  { id: "li", title: "LinkedIn", body: "Mera weekly social media kaam ab 10 minute ka hai: 1 prompt, 3 platforms, zero copy-paste.", tags: ["takeaway"] },
];
const ThreeCopy: React.FC<SceneProps> = ({ lt, d, at }) => {
  const tC = A(at, 0, 0.1), tT = A(at, 1, 1.6), tW = A(at, 2, 2.9);
  return (
    <div style={{ ...abs({ inset: 0 }), ...drift(lt, d, 0.04) }}>
      <div style={{ ...center(960, 130), ...pop(lt, tT), fontFamily: DISPLAY, fontSize: 74, color: "#fff", whiteSpace: "nowrap" }}>TEENON KE LIYE <span style={{ color: C.yellow }}>ALAG COPY</span></div>
      {COPY.map((c, i) => (
        <div key={c.id} style={{ ...center(380 + i * 580, 500), ...pop(lt, tC + i * 0.25, 0.45) }}>
          <Glass style={{ width: 530, height: 540, padding: 30, boxSizing: "border-box", display: "flex", flexDirection: "column", gap: 18 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}><Plat id={c.id} size={64} /><div style={{ fontFamily: HEAVY, fontWeight: 800, fontSize: 32, color: "#fff" }}>{c.title}</div></div>
            <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
              <Spark size={30} t={lt} style={{ marginTop: 4 }} />
              <div style={{ fontFamily: SERIF, fontSize: 31, color: C.ctext, lineHeight: 1.4, minHeight: 170 }}>{typed(c.body, lt, tW + i * 0.15, 42)}</div>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: "auto" }}>
              {c.tags.map((tg, j) => <div key={tg} style={{ ...pop(lt, tW + 1.6 + j * 0.1 + i * 0.1), padding: "8px 14px", borderRadius: 10, background: "rgba(255,255,255,0.08)", fontFamily: UI, fontWeight: 500, fontSize: 22, color: C.sky }}>{tg}</div>)}
            </div>
          </Glass>
        </div>
      ))}
    </div>
  );
};

// ------------------------------------------------------------------ tool calls firing: upload + 3 schedules
const CALLS = [
  { fn: "upload_media", arg: '"final.mp4"', id: "yt" as PlatId },
  { fn: "schedule_post", arg: 'youtube_shorts, "Kal 11:00 AM"', id: "yt" as PlatId },
  { fn: "schedule_post", arg: 'instagram_reels, "Kal 11:00 AM"', id: "ig" as PlatId },
  { fn: "schedule_post", arg: 'linkedin, "Kal 11:00 AM"', id: "li" as PlatId },
];
const ToolCalls: React.FC<SceneProps> = ({ lt, d, at }) => {
  const ts = CALLS.map((_, i) => A(at, i, 0.3 + i * 0.6));
  const done = ts[3] + 0.5;
  return (
    <div style={{ ...abs({ inset: 0 }), ...drift(lt, d, 0.04) }}>
      <div style={{ ...abs({ left: 240, top: 150 }), ...rise(lt, 0, 0.35, 40) }}>
        <div style={{ width: 1440, height: 620, borderRadius: 28, background: C.cdark, border: `2px solid ${C.cline}`, boxShadow: "0 40px 90px rgba(0,0,0,0.6)", padding: "32px 44px", boxSizing: "border-box" }}>
          <ClaudeHead t={lt} size={34} />
          <div style={{ marginTop: 26, display: "flex", flexDirection: "column", gap: 16 }}>
            {CALLS.map((c, i) => {
              const ok = lt > ts[i] + 0.45;
              return (
                <div key={i} style={{ display: "flex", alignItems: "center", gap: 20, padding: "16px 22px", borderRadius: 16, background: "#30302C", border: `2px solid ${ok ? C.green + "aa" : C.cline}`, ...rise(lt, ts[i] - 0.25, 0.3, 20) }}>
                  {i === 0 ? <Icon name="upload" size={38} color={C.clay} /> : <Plat id={c.id} size={42} />}
                  <div style={{ fontFamily: MONO, fontWeight: 600, fontSize: 30, color: C.ctext, flex: 1, whiteSpace: "nowrap" }}><span style={{ color: C.clay }}>{c.fn}</span>({c.arg})</div>
                  {i === 0 && !ok ? <Bar p={k01(lt, ts[0] - 0.2, 0.65)} w={200} color={C.sky} /> : null}
                  {ok ? <Check p={k01(lt, ts[i] + 0.45, 0.35)} size={46} /> : <Spinner lt={lt} size={40} />}
                </div>
              );
            })}
          </div>
          <div style={{ marginTop: 24, ...pop(lt, done) }}><Chip icon="calendar" color={C.green} size={30}>3 / 3 SCHEDULED · KAL 11:00 AM</Chip></div>
        </div>
      </div>
    </div>
  );
};

// ------------------------------------------------------------------ vidIQ: every Monday, viral outliers -> next 7 days plan
const OUT = [{ t: "Is AI tool ne mera kaam 10x fast kiya", x: "14.2x" }, { t: "Reels ka best posting time (data)", x: "9.8x" }, { t: "1 prompt, 30 posts: kaise?", x: "8.1x" }, { t: "Faceless channel 2026 mein?", x: "6.5x" }, { t: "Hook likhne ka simple formula", x: "5.9x" }];
const DAYS7 = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const TOP7 = ["AI tool 10x", "Posting time", "1 prompt hack", "Faceless 2026", "Hook formula", "Q&A reel", "Week recap"];
const Vidiq: React.FC<SceneProps> = ({ lt, d, at }) => {
  const tV = A(at, 0, 1.0), tM = A(at, 1, 3.7), tO = A(at, 2, 5.6), tS = A(at, 3, 6.6), t7 = A(at, 4, 7.8), tT = A(at, 5, 8.5);
  const ring = lt > tM && lt < tM + 1 ? Math.sin((lt - tM) * 40) * 12 * (1 - (lt - tM)) : 0;
  const scan = k01(lt, tS, 1.0);
  return (
    <div style={{ ...abs({ inset: 0 }), ...drift(lt, d, 0.03) }}>
      <div style={{ ...abs({ left: 80, top: 150 }), ...pop(lt, tM - 0.4) }}>
        <Glass glow={C.orange} style={{ width: 380, height: 330, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 10 }}>
          <div style={{ transform: `rotate(${ring}deg)` }}><Icon name="bell" size={90} color={C.orange} /></div>
          <div style={{ fontFamily: DISPLAY, fontSize: 64, color: "#fff" }}>MONDAY</div>
          <div style={{ fontFamily: HEAVY, fontWeight: 700, fontSize: 30, color: C.sub }}>har hafte · subah</div>
        </Glass>
      </div>
      <div style={{ ...abs({ left: 80, top: 540 }), ...pop(lt, tV) }}><Chip icon="plug" color={C.red} size={30}>vidIQ MCP</Chip></div>
      <div style={{ ...abs({ left: 520, top: 150 }), ...rise(lt, tO - 0.4, 0.4, 40) }}>
        <Glass style={{ width: 780, height: 620, padding: "26px 30px", boxSizing: "border-box", position: "relative", overflow: "hidden" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 18 }}><Icon name="fire" size={40} color={C.orange} /><div style={{ fontFamily: HEAVY, fontWeight: 800, fontSize: 32, color: "#fff" }}>Viral outliers · aapka niche</div><div style={{ marginLeft: "auto", fontFamily: UI, fontSize: 18, color: C.dim }}>demo data</div></div>
          {OUT.map((o, i) => (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: 18, padding: "8px 12px", borderRadius: 14, background: "rgba(255,255,255,0.05)", marginBottom: 9, ...slideX(lt, tO + i * 0.15, 0.35, 60) }}>
              <Img src={staticFile(`thumbs/t${[0, 3, 6, 9, 12][i]}.jpg`)} style={{ width: 46, height: 68, objectFit: "cover", borderRadius: 8 }} />
              <div style={{ flex: 1, fontFamily: UI, fontWeight: 500, fontSize: 25, color: "#fff" }}>{o.t}</div>
              <div style={{ padding: "8px 14px", borderRadius: 10, background: i === 0 ? C.orange : "rgba(251,146,60,0.25)", fontFamily: HEAVY, fontWeight: 900, fontSize: 26, color: i === 0 ? C.dark : C.orange }}>{o.x}</div>
            </div>
          ))}
          {scan > 0 && scan < 1 ? <div style={abs({ left: 0, right: 0, top: 80 + scan * 520, height: 6, background: C.clay, boxShadow: `0 0 30px 10px ${C.clay}88` })} /> : null}
        </Glass>
      </div>
      <div style={{ ...abs({ left: 1340, top: 150 }), ...pop(lt, t7, 0.45, 0.7) }}>
        <Glass glow={C.green} style={{ width: 500, height: 620, padding: "26px 30px", boxSizing: "border-box" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 14 }}><Spark size={40} t={lt} /><div style={{ fontFamily: HEAVY, fontWeight: 800, fontSize: 32, color: "#fff" }}>Agle 7 din</div></div>
          {DAYS7.map((dd, i) => (
            <div key={dd} style={{ display: "flex", alignItems: "center", gap: 16, padding: "9px 12px", borderRadius: 12, background: "rgba(255,255,255,0.05)", marginBottom: 9, ...rise(lt, tT + i * 0.12, 0.3, 16) }}>
              <div style={{ width: 66, fontFamily: HEAVY, fontWeight: 800, fontSize: 24, color: C.green }}>{dd}</div>
              <div style={{ flex: 1, fontFamily: UI, fontWeight: 500, fontSize: 24, color: "#fff" }}>{TOP7[i]}</div>
              <div style={{ fontFamily: UI, fontSize: 18, color: C.yellow, border: `1px solid ${C.yellow}66`, padding: "3px 8px", borderRadius: 6 }}>hook</div>
            </div>
          ))}
        </Glass>
      </div>
    </div>
  );
};

// ------------------------------------------------------------------ full autopilot: schedule -> Claude -> drafts -> publish, looping
const Autopilot: React.FC<SceneProps> = ({ lt, d, at }) => {
  const tR = A(at, 0, 1.2), tH = A(at, 1, 1.7), tC = A(at, 2, 3.2), tN = A(at, 3, 4.9);
  const nodes = [
    { i: "clock", t: lt < tH ? "Roz" : "Har hafte", s: "schedule", c: C.orange },
    { i: "spark", t: "Claude", s: "likhe + plan", c: C.clay },
    { i: "doc", t: "Drafts", s: "ready posts", c: C.yellow },
    { i: "rocket", t: "Publish", s: "sab platforms", c: C.green },
  ];
  const xs = [330, 760, 1190, 1620], y = 400;
  return (
    <div style={{ ...abs({ inset: 0 }), ...drift(lt, d, 0.04) }}>
      <div style={{ ...center(960, 140), ...pop(lt, 0.1), display: "flex", alignItems: "center", gap: 20 }}>
        <div style={{ transform: `rotate(${lt * 120}deg)` }}><Icon name="refresh" size={70} color={C.green} sw={2.4} /></div>
        <span style={{ fontFamily: DISPLAY, fontSize: 90, color: "#fff" }}>FULL AUTOPILOT</span>
      </div>
      <svg width={W} height={1080} style={abs({ left: 0, top: 0 })}>
        {xs.slice(0, 3).map((x, i) => <line key={i} x1={x + 150} y1={y} x2={xs[i + 1] - 150} y2={y} stroke={C.line} strokeWidth={6} strokeDasharray="12 12" strokeDashoffset={-lt * 50} />)}
        <path d={`M ${xs[3]} ${y + 140} C ${xs[3]} ${y + 300}, ${xs[0]} ${y + 300}, ${xs[0]} ${y + 140}`} fill="none" stroke={C.green} strokeWidth={5} strokeDasharray="14 14" strokeDashoffset={lt * 50} opacity={0.7 * k01(lt, 0.8, 0.5)} />
        {[0, 1, 2].map((i) => { const u = ((lt * 0.8 + i * 0.33) % 1); return <circle key={i} cx={lerp(xs[0] + 150, xs[3] - 150, u)} cy={y} r={10} fill={C.yellow} style={{ filter: `drop-shadow(0 0 8px ${C.yellow})` }} opacity={k01(lt, 0.5, 0.4)} />; })}
      </svg>
      {nodes.map((n, i) => (
        <div key={i} style={{ ...center(xs[i], y), ...pop(lt, 0.2 + i * 0.2, 0.45) }}>
          <Glass glow={n.c} style={{ width: 280, height: 260, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 12 }}>
            {n.i === "spark" ? <Spark size={90} t={lt} breathe={0.06} /> : <Icon name={n.i} size={84} color={n.c} />}
            <div style={{ fontFamily: HEAVY, fontWeight: 900, fontSize: 40, color: "#fff", transform: i === 0 ? `scale(${1 + 0.2 * Math.sin(k01(lt, tH, 0.3) * Math.PI) + 0.2 * Math.sin(k01(lt, tR, 0.3) * Math.PI)})` : undefined }}>{n.t}</div>
            <div style={{ fontFamily: HEAVY, fontWeight: 600, fontSize: 24, color: C.sub }}>{n.s}</div>
          </Glass>
        </div>
      ))}
      <div style={{ ...center(700, 770), ...pop(lt, tC, 0.45) }}><Chip icon="calendar" color={C.clay} size={32}>Claude Cowork · Scheduled tasks</Chip></div>
      <div style={{ ...center(1280, 770), ...pop(lt, tN, 0.45) }}><Chip icon="flow" color={C.pink} size={32}>n8n workflow</Chip></div>
    </div>
  );
};

// ------------------------------------------------------------------ 2 safety rules
const Rules: React.FC<SceneProps> = ({ lt, d, at }) => {
  const tT = A(at, 0, 0.8);
  return (
    <div style={{ ...abs({ inset: 0 }), ...drift(lt, d, 0.05) }}>
      <div style={{ ...center(520, 450), ...pop(lt, 0.1, 0.5, 0.2) }}>
        <div style={{ filter: `drop-shadow(0 0 40px ${C.yellow})`, transform: `rotate(${Math.sin(lt * 3) * 3}deg)` }}><Icon name="shield" size={330} color={C.yellow} sw={1.6} /></div>
      </div>
      <div style={{ ...abs({ left: 860, top: 220 }), ...slideX(lt, 0.25, 0.45, 120) }}>
        <div style={{ fontFamily: DISPLAY, fontSize: 150, color: "#fff", lineHeight: 1 }}><span style={{ color: C.yellow }}>2</span> SAFETY RULES</div>
        <div style={{ height: 26, width: 900 * eOut(k01(lt, tT, 0.4)), marginTop: 14, borderRadius: 6, background: `repeating-linear-gradient(-45deg, ${C.yellow} 0 26px, #111 26px 52px)` }} />
      </div>
      <div style={{ ...abs({ left: 860, top: 520 }), display: "flex", flexDirection: "column", gap: 18 }}>
        <div style={pop(lt, tT + 0.3)}><Chip icon="lock" color={C.green} size={32}>1 · OFFICIAL OAUTH ONLY</Chip></div>
        <div style={pop(lt, tT + 0.55)}><Chip icon="eye" color={C.yellow} size={32}>2 · DRAFT / APPROVAL GATE FIRST</Chip></div>
      </div>
    </div>
  );
};

// ------------------------------------------------------------------ rule 1: never give your password to bots; official OAuth only
const Rule1: React.FC<SceneProps> = ({ lt, d, at }) => {
  const tN = A(at, 0, 0.1), tP = A(at, 1, 4.1), tB = A(at, 2, 6.6), tS = A(at, 3, 8.8), tO = A(at, 4, 9.9), tA = A(at, 5, 11.9);
  const bad = k01(lt, tS, 0.3), shake = lt > tS && lt < tS + 0.6 ? Math.sin(lt * 70) * 10 * (1 - (lt - tS) / 0.6) : 0;
  return (
    <div style={{ ...abs({ inset: 0 }), ...drift(lt, d, 0.03) }}>
      <div style={{ ...center(960, 120), ...pop(lt, tN) }}><Chip color={C.yellow} size={32}>RULE 1</Chip></div>
      <div style={{ ...abs({ left: 90, top: 190 }), transform: `translateX(${shake}px)`, ...rise(lt, tN + 0.2, 0.4, 40) }}>
        <Glass glow={C.red} style={{ width: 820, height: 600, padding: "32px 40px", boxSizing: "border-box", position: "relative" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}><Cross p={k01(lt, tN + 0.4, 0.4)} size={52} /><div style={{ fontFamily: HEAVY, fontWeight: 900, fontSize: 40, color: "#fff" }}>Password wale bots</div></div>
          <div style={{ marginTop: 30, padding: 26, borderRadius: 18, background: "#fff", width: 440, fontFamily: UI, color: "#222" }}>
            <div style={{ fontSize: 20, color: "#777" }}>Instagram username</div>
            <div style={{ height: 50, borderRadius: 10, border: "2px solid #ddd", padding: "0 14px", display: "flex", alignItems: "center", fontSize: 24, margin: "6px 0 14px" }}>{typed("my_channel", lt, tP - 1.2, 14)}</div>
            <div style={{ fontSize: 20, color: "#777" }}>Password</div>
            <div style={{ height: 50, borderRadius: 10, border: `2px solid ${lt > tP ? C.red : "#ddd"}`, padding: "0 14px", display: "flex", alignItems: "center", fontSize: 30, letterSpacing: 4, marginTop: 6 }}>{"•".repeat(Math.min(10, Math.max(0, Math.floor((lt - tP) * 14))))}</div>
          </div>
          <svg width={260} height={60} style={abs({ left: 500, top: 300, opacity: k01(lt, tB - 0.3, 0.3) })}><path d="M 10 30 L 230 30" stroke={C.red} strokeWidth={6} strokeDasharray="12 10" strokeDashoffset={-lt * 60} /><path d="M 220 14 L 246 30 L 220 46" fill="none" stroke={C.red} strokeWidth={6} /></svg>
          <div style={{ ...abs({ left: 620, top: 230 }), ...pop(lt, tB, 0.4), display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
            <Icon name="bot" size={140} color={C.red} sw={1.8} /><div style={{ fontFamily: HEAVY, fontWeight: 800, fontSize: 24, color: C.red, whiteSpace: "nowrap" }}>3rd-party bot</div>
          </div>
          <div style={{ ...abs({ left: 120, top: 440 }), opacity: clamp(bad * 3), transform: `scale(${0.3 + 0.7 * back(bad, 2)}) rotate(-6deg)` }}><Stamp color={C.red} rot={0} size={74}>ACCOUNT SUSPEND!</Stamp></div>
        </Glass>
      </div>
      <div style={{ ...abs({ left: 1010, top: 190 }), ...rise(lt, tO, 0.45, 60) }}>
        <Glass glow={C.green} style={{ width: 820, height: 600, padding: "32px 40px", boxSizing: "border-box", display: "flex", flexDirection: "column", gap: 24 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}><Check p={k01(lt, tO + 0.3, 0.4)} size={52} /><div style={{ fontFamily: HEAVY, fontWeight: 900, fontSize: 40, color: "#fff" }}>Official OAuth connector</div></div>
          <div style={{ display: "flex", alignItems: "center", gap: 30, marginTop: 10 }}>
            <div style={{ width: 170, height: 170, borderRadius: 40, background: C.green + "22", border: `3px solid ${C.green}`, display: "flex", alignItems: "center", justifyContent: "center" }}><Icon name="lock" size={110} color={C.green} /></div>
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              {["Instagram Business", "Creator account"].map((s, i) => <div key={s} style={pop(lt, tO + 0.6 + i * 0.25)}><Chip color={C.green} size={26}>{s}</Chip></div>)}
            </div>
          </div>
          <div style={{ fontFamily: HEAVY, fontWeight: 600, fontSize: 30, color: C.sub, ...rise(lt, tO + 1.2) }}>Password kabhi share nahi hota.</div>
          <div style={{ ...pop(lt, tA, 0.35, 2), alignSelf: "flex-start" }}><Stamp color={C.green} rot={-4} size={64}>HAMESHA YAHI ✓</Stamp></div>
        </Glass>
      </div>
    </div>
  );
};

// ------------------------------------------------------------------ rule 2: draft / approval gate, 30-second check, then live
const Rule2: React.FC<SceneProps> = ({ lt, d, at }) => {
  const tN = A(at, 0, 0.1), tAuto = A(at, 1, 1.8), tD = A(at, 2, 3.1), tG = A(at, 3, 3.9), tL = A(at, 4, 5.3), tT = A(at, 5, 6.0), tA = A(at, 6, 7.3);
  const gate = eio3(k01(lt, tA, 0.5));
  const ring = clamp((lt - tT) / Math.max(0.5, tA - tT));
  return (
    <div style={{ ...abs({ inset: 0 }), ...drift(lt, d, 0.03) }}>
      <div style={{ ...center(960, 120), ...pop(lt, tN) }}><Chip color={C.yellow} size={32}>RULE 2</Chip></div>
      <div style={{ ...center(400, 490), ...pop(lt, 0.2, 0.45) }}>
        <Glass style={{ width: 440, height: 610, padding: 22, boxSizing: "border-box", position: "relative" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 14 }}><Plat id="ig" size={44} /><div style={{ fontFamily: HEAVY, fontWeight: 700, fontSize: 24, color: "#fff" }}>@anshul_rathaur47</div></div>
          <div style={{ height: 330, borderRadius: 16, overflow: "hidden", background: "#000" }}><Img src={staticFile("thumbs/t15.jpg")} style={{ width: "100%", height: "100%", objectFit: "cover" }} /></div>
          <div style={{ marginTop: 16, height: 14, width: "90%", borderRadius: 8, background: "rgba(255,255,255,0.2)" }} />
          <div style={{ marginTop: 10, height: 14, width: "65%", borderRadius: 8, background: "rgba(255,255,255,0.2)" }} />
          <div style={{ ...abs({ left: 30, top: 200 }), ...pop(lt, tAuto, 0.35) }}>
            <div style={{ position: "relative", display: "inline-block" }}><Chip color={C.red} size={26}>AUTO-PUBLISH</Chip><div style={abs({ left: -8, right: -8, top: "47%", height: 7, borderRadius: 4, background: C.red, transform: `rotate(-8deg) scaleX(${eOut(k01(lt, tAuto + 0.3, 0.25))})` })} /></div>
          </div>
          <div style={{ ...abs({ left: 70, top: 300 }), ...pop(lt, tD, 0.35, 2.5) }}><Stamp color={C.yellow} rot={-12} size={96}>DRAFT</Stamp></div>
        </Glass>
      </div>
      <svg width={W} height={1080} style={abs({ left: 0, top: 0, opacity: k01(lt, tG - 0.2, 0.3) })}><path d="M 640 490 L 830 490" stroke={C.line} strokeWidth={6} strokeDasharray="12 10" strokeDashoffset={-lt * 50} /></svg>
      <div style={{ ...center(1010, 470), ...pop(lt, tG, 0.45) }}>
        <div style={{ position: "relative", width: 300, height: 330 }}>
          <div style={abs({ left: 20, top: 40, width: 30, height: 260, borderRadius: 8, background: "#cfcabd" })} />
          <div style={abs({ right: 20, top: 40, width: 30, height: 260, borderRadius: 8, background: "#cfcabd" })} />
          <div style={abs({ left: 40, top: 150, width: 240, height: 34, borderRadius: 8, transformOrigin: "0 50%", transform: `rotate(${-80 * gate}deg)`, background: `repeating-linear-gradient(90deg, ${C.red} 0 30px, #fff 30px 60px)` })} />
          <div style={{ ...abs({ left: 0, right: 0, top: 310 }), textAlign: "center", fontFamily: HEAVY, fontWeight: 800, fontSize: 30, color: "#fff", whiteSpace: "nowrap" }}>Approval Gate</div>
        </div>
      </div>
      <div style={{ ...center(1560, 400), ...pop(lt, tT - 0.3, 0.45) }}>
        <svg width={280} height={280} viewBox="0 0 280 280">
          <circle cx={140} cy={140} r={115} fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.15)" strokeWidth={18} />
          <circle cx={140} cy={140} r={115} fill="none" stroke={C.yellow} strokeWidth={18} strokeLinecap="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - ring} transform="rotate(-90 140 140)" />
          <text x={140} y={150} textAnchor="middle" fontFamily={DISPLAY} fontSize={92} fill="#fff">{Math.max(0, Math.ceil(30 * (1 - ring)))}s</text>
          <text x={140} y={200} textAnchor="middle" fontFamily={HEAVY} fontWeight={700} fontSize={24} fill={C.sub}>check</text>
        </svg>
      </div>
      <div style={{ ...center(1560, 640), ...pop(lt, tL, 0.4) }}><Btn color={lt > tA ? C.green : "#3a3935"} press={k01(lt, tA, 0.25)} style={{ fontSize: 34, padding: "18px 40px" }}>{lt > tA ? "Approved · LIVE" : "Approve"}<Icon name="check" size={34} color="#fff" sw={3} /></Btn></div>
      <Cursor lt={lt} path={[[0, 1700, 1000], [tA - 0.5, 1560, 640], [tA, 1565, 645, 1], [tA + 1, 1620, 720]]} />
    </div>
  );
};

// ------------------------------------------------------------------ 10-15 hours a week -> 10 minutes
const TimeSave: React.FC<SceneProps> = ({ lt, d, at }) => {
  const t3 = A(at, 0, 1.5), t15 = A(at, 1, 3.9), t10 = A(at, 2, 5.9);
  const strike = eOut(k01(lt, t10 - 0.1, 0.3));
  return (
    <div style={{ ...abs({ inset: 0 }), ...drift(lt, d, 0.05) }}>
      <div style={{ ...center(960, 150), display: "flex", gap: 16 }}>
        {["1 Connect", "2 One prompt", "3 Autopilot"].map((s, i) => <div key={s} style={{ ...pop(lt, 0.4 + i * 0.2), scale: `${1 + 0.12 * Math.sin(Math.PI * k01(lt, t3 + i * 0.12, 0.35))}` }}><Chip color={[C.sky, C.pink, C.green][i]} size={28}>{s}</Chip></div>)}
      </div>
      <div style={{ ...center(520, 490), ...pop(lt, t3 + 0.6, 0.45) }}>
        <Glass glow={C.red} style={{ width: 640, height: 440, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 8, position: "relative" }}>
          <div style={{ transform: `rotate(${lt < t15 ? lt * 240 : t15 * 240}deg)` }}><Icon name="clock" size={80} color={C.red} /></div>
          <div style={{ fontFamily: DISPLAY, fontSize: 150, color: "#fff", lineHeight: 1, position: "relative", ...pop(lt, t15 - 0.3, 0.4) }}>10-15 HRS
            <div style={abs({ left: -10, top: "50%", height: 16, width: `${strike * 106}%`, background: C.red, borderRadius: 8, transform: "rotate(-5deg)" })} />
          </div>
          <div style={{ fontFamily: HEAVY, fontWeight: 700, fontSize: 34, color: C.sub }}>har hafte</div>
        </Glass>
      </div>
      <div style={{ ...center(960, 490), opacity: k01(lt, t10 - 0.3, 0.3) }}><Icon name="send" size={90} color={C.yellow} /></div>
      <div style={{ ...center(1400, 490), ...pop(lt, t10, 0.5, 0.2) }}>
        <Glass glow={C.green} style={{ width: 640, height: 440, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 8 }}>
          <Spark size={90} t={lt} breathe={0.06} />
          <div style={{ fontFamily: DISPLAY, fontSize: 170, color: C.green, lineHeight: 1, textShadow: `0 0 50px ${C.green}88` }}>10 MIN</div>
          <div style={{ fontFamily: HEAVY, fontWeight: 700, fontSize: 34, color: C.sub }}>bas itna</div>
        </Glass>
      </div>
    </div>
  );
};

// ------------------------------------------------------------------ comment AUTOMATE
const NAMES = ["riya.creates", "techwala_aman", "sana.edits", "vlogs_by_kunal", "meme_factory", "priya_ai", "rahul.reels", "the_neha_show"];
const Comment: React.FC<SceneProps> = ({ lt, d, at }) => {
  const tL = A(at, 0, 2.0), tP = A(at, 1, 3.7), tC = A(at, 2, 4.9), tA = A(at, 3, 5.3);
  return (
    <div style={{ ...abs({ inset: 0 }), ...drift(lt, d, 0.03) }}>
      <div style={{ ...abs({ left: 140, top: 140 }), ...rise(lt, 0.1, 0.4, 40) }}>
        <Glass style={{ width: 1060, height: 660, padding: "30px 38px", boxSizing: "border-box", overflow: "hidden", position: "relative" }}>
          <div style={{ fontFamily: HEAVY, fontWeight: 800, fontSize: 32, color: "#fff", marginBottom: 20 }}>Comments</div>
          <div style={{ display: "flex", gap: 16, padding: 20, borderRadius: 18, background: "rgba(217,119,87,0.14)", border: `2px solid ${C.clay}`, ...pop(lt, 0.3, 0.4, 0.8) }}>
            <div style={{ width: 64, height: 64, borderRadius: 64, background: C.cdark, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><Spark size={40} t={lt} /></div>
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 8, fontFamily: UI, fontWeight: 600, fontSize: 22, color: C.sub }}><Icon name="tag" size={22} color={C.clay} />Pinned · @anshul_rathaur47</div>
              <div style={{ fontFamily: UI, fontWeight: 500, fontSize: 30, color: "#fff", marginTop: 6, lineHeight: 1.35 }}>Saare MCP connector links + mere exact automation prompts chahiye? Neeche <b style={{ color: C.yellow }}>AUTOMATE</b> likho</div>
            </div>
          </div>
          <div style={{ marginTop: 22, display: "flex", alignItems: "center", gap: 16, padding: "14px 18px", borderRadius: 16, border: `2px solid ${lt > tC ? C.yellow : C.line}` }}>
            <Icon name="user" size={40} color={C.sub} />
            <div style={{ flex: 1, fontFamily: HEAVY, fontWeight: 800, fontSize: 32, color: "#fff" }}>{lt < tC ? <span style={{ color: C.dim, fontWeight: 500 }}>Add a comment…</span> : typed("AUTOMATE", lt, tC, 14)}{lt > tC && blink(lt) ? "|" : ""}</div>
            <Btn color={lt > tA ? C.green : C.clay} press={k01(lt, tA - 0.05, 0.25)} style={{ fontSize: 24, padding: "10px 22px" }}>Comment</Btn>
          </div>
          {NAMES.map((n, i) => {
            const t0 = tA + 0.1 + i * 0.1;
            const k = k01(lt, t0, 0.3);
            if (k <= 0) return null;
            return (
              <div key={n} style={{ ...abs({ left: 38 + (i % 2) * 500, top: 470 + Math.floor(i / 2) * 64 - Math.max(0, lt - t0) * 0 }), display: "flex", gap: 12, alignItems: "center", opacity: k, transform: `translateY(${(1 - k) * 30}px)` }}>
                <div style={{ width: 40, height: 40, borderRadius: 40, background: [C.pink, C.sky, C.orange, C.green][i % 4] }} />
                <div style={{ fontFamily: UI, fontSize: 22, color: C.sub }}>{n}</div>
                <div style={{ fontFamily: HEAVY, fontWeight: 900, fontSize: 24, color: C.yellow }}>AUTOMATE</div>
              </div>
            );
          })}
        </Glass>
      </div>
      <div style={{ ...abs({ left: 1290, top: 230 }), ...pop(lt, tL) }}><Chip icon="link" color={C.sky} size={32}>Saare MCP links</Chip></div>
      <div style={{ ...abs({ left: 1290, top: 360 }), ...pop(lt, tP) }}><Chip icon="doc" color={C.pink} size={32}>Exact prompts</Chip></div>
      <div style={{ ...abs({ left: 1290, top: 500 }), ...pop(lt, tA, 0.4, 2) }}><Stamp color={C.yellow} rot={-6} size={84}>“AUTOMATE”</Stamp></div>
    </div>
  );
};

// ------------------------------------------------------------------ like, subscribe, see you
const Subscribe: React.FC<SceneProps> = ({ lt, d, at }) => {
  const tL = A(at, 0, 0.9), tS = A(at, 1, 1.2), tB = A(at, 2, 1.9), tG = A(at, 3, 3.1);
  const liked = lt > tL, subbed = lt > tS;
  const bell = lt > tB && lt < tB + 1 ? Math.sin((lt - tB) * 40) * 18 * (1 - (lt - tB)) : 0;
  return (
    <div style={{ ...abs({ inset: 0 }), ...drift(lt, d, 0.05) }}>
      <div style={{ ...center(960, 260), ...pop(lt, 0.1) }}><Spark size={200} t={lt} breathe={0.07} glow={40} rot={lt * 10} /></div>
      <div style={{ ...center(960, 450), ...rise(lt, 0.2), fontFamily: HEAVY, fontWeight: 900, fontSize: 64, color: "#fff" }}>@anshul_rathaur47</div>
      <div style={{ ...center(960, 600), display: "flex", gap: 26, alignItems: "center" }}>
        <div style={pop(lt, 0.4)}>
          <div style={{ display: "flex", alignItems: "center", gap: 14, padding: "18px 30px", borderRadius: 999, background: liked ? "#fff" : "rgba(255,255,255,0.12)", transform: `scale(${1 + 0.15 * Math.sin(k01(lt, tL, 0.3) * Math.PI)})` }}>
            <Icon name="thumb" size={44} color={liked ? C.dark : "#fff"} sw={2.2} /><span style={{ fontFamily: HEAVY, fontWeight: 800, fontSize: 34, color: liked ? C.dark : "#fff" }}>{liked ? "Liked" : "Like"}</span>
          </div>
        </div>
        <div style={pop(lt, 0.55)}>
          <div style={{ display: "flex", alignItems: "center", gap: 14, padding: "18px 40px", borderRadius: 999, background: subbed ? "rgba(255,255,255,0.16)" : "#ff2d2d", transform: `scale(${1 + 0.15 * Math.sin(k01(lt, tS, 0.3) * Math.PI)})`, boxShadow: subbed ? undefined : "0 0 40px #ff2d2d88" }}>
            <span style={{ fontFamily: HEAVY, fontWeight: 900, fontSize: 36, color: "#fff" }}>{subbed ? "SUBSCRIBED" : "SUBSCRIBE"}</span>
          </div>
        </div>
        <div style={{ ...pop(lt, tB - 0.2), transform: `rotate(${bell}deg)` }}><Icon name="bell" size={64} color={lt > tB ? C.yellow : "#fff"} /></div>
      </div>
      <div style={{ ...center(960, 760), ...rise(lt, tG), fontFamily: ISERIF, fontStyle: "italic", fontSize: 72, color: C.cream, whiteSpace: "nowrap" }}>Agli video mein milte hain!</div>
      <Cursor lt={lt} path={[[0, 1300, 1000], [tL - 0.3, 760, 610], [tL, 765, 615, 1], [tS, 1060, 615, 1], [tS + 1, 1420, 640]]} />
    </div>
  );
};

export const SCENES_B: Record<string, Def> = {
  chapter: { C: Chapter, sfx: (at) => [{ at: 0.05, f: "boom-hit", vol: 0.22 }, { at: A(at, 0, 0.2) + 0.25, f: "punch-hit", vol: 0.25 }, { at: A(at, 1, 1.0), f: "whoosh-soft", vol: 0.25 }], tint: C.clay },
  tools3: { C: Tools3, sfx: (at) => [0, 1, 2].map((i) => ({ at: A(at, i, 0.6 + i * 0.3), f: "pop", vol: 0.26 })) },
  free: { C: Free, sfx: (at) => [{ at: A(at, 0, 0.2), f: "pop", vol: 0.25 }, { at: A(at, 1, 0.7), f: "pop", vol: 0.25 }, { at: A(at, 2, 2.5), f: "punch-hit", vol: 0.2 }, { at: A(at, 3, 3.6), f: "confirm", vol: 0.28 }], tint: C.green },
  blotato: { C: Blotato, sfx: (at) => [{ at: A(at, 0, 0.5), f: "pop", vol: 0.25 }, ...[1, 2, 3, 4, 5].map((i) => ({ at: A(at, i, 1.5 + i * 0.5), f: "click", vol: 0.25 })), { at: A(at, 6, 6.3), f: "whoosh-soft", vol: 0.3 }, ...[7, 8, 9, 10].map((i) => ({ at: A(at, i, 7 + i * 0.5), f: "pop", vol: 0.2 })), { at: A(at, 11, 11.6), f: "sparkle", vol: 0.3 }, { at: A(at, 12, 12.6), f: "punch-hit", vol: 0.22 }], tint: C.clay, tint2: C.pink },
  postiz: { C: Postiz, sfx: (at) => [{ at: A(at, 0, 0.6), f: "pop", vol: 0.25 }, { at: A(at, 1, 1.5), f: "riser", vol: 0.08, dur: 1.2 }, { at: A(at, 2, 4.3), f: "pop", vol: 0.25 }, { at: A(at, 3, 6.8), f: "pop", vol: 0.25 }, { at: A(at, 4, 7.2), f: "punch-hit", vol: 0.22 }], tint: C.violet },
  settings: { C: Settings, sfx: (at) => [{ at: A(at, 0, 0.3), f: "pop", vol: 0.22 }, { at: A(at, 1, 1.9) - 0.5, f: "whoosh-soft", vol: 0.25 }, ...[2, 3, 4].map((i) => ({ at: A(at, i, 3 + i * 0.6), f: "click", vol: 0.4 }))] },
  urlpaste: { C: UrlPaste, sfx: (at) => [{ at: A(at, 0, 0.2) + 0.4, f: "typing", vol: 0.16, dur: 0.6 }, { at: A(at, 1, 2.0) - 0.5, f: "click", vol: 0.35 }, { at: A(at, 1, 2.0), f: "pop", vol: 0.3 }, { at: A(at, 2, 3.0), f: "click", vol: 0.4 }] },
  oauth: { C: Oauth, sfx: (at) => [{ at: A(at, 0, 0.8), f: "toggle", vol: 0.4 }, { at: A(at, 1, 1.9), f: "toggle", vol: 0.4 }, { at: A(at, 2, 2.7), f: "lock", vol: 0.4 }, { at: A(at, 3, 3.7), f: "click", vol: 0.4 }, { at: A(at, 4, 4.2), f: "confirm", vol: 0.35 }], tint: C.green },
  terminal: { C: Terminal, sfx: (at) => [{ at: A(at, 0, 1.0), f: "typing", vol: 0.22, dur: 2.0 }, { at: A(at, 1, 3.4), f: "ding", vol: 0.25 }, { at: A(at, 1, 3.4) + 1.2, f: "confirm", vol: 0.25 }], tint: C.clay },
  videoready: { C: VideoReady, sfx: (at) => [{ at: 0.1, f: "whoosh-soft", vol: 0.25 }, { at: A(at, 0, 1.0), f: "ding", vol: 0.25 }, { at: A(at, 1, 3.4), f: "pop", vol: 0.25 }, { at: A(at, 2, 4.0), f: "punch-hit", vol: 0.25 }], tint: C.pink },
  brandvoice: { C: BrandVoice, sfx: (at) => [{ at: A(at, 0, 0.3), f: "pop", vol: 0.25 }, ...[1, 2, 3].map((i) => ({ at: A(at, i, 2 + i * 0.8), f: "typing", vol: 0.14, dur: 0.7 })), { at: A(at, 4, 5.3), f: "confirm", vol: 0.3 }], tint: C.yellow },
  prompt: { C: Prompt, sfx: (at) => [{ at: A(at, 0, 1.3), f: "sparkle", vol: 0.25 }, ...[1, 2, 3, 4, 5, 6].map((i) => ({ at: A(at, i, 2.5 + (i - 1) * 3), f: "typing", vol: 0.12, dur: 1.6 })), { at: A(at, 7, 20) + 0.05, f: "click", vol: 0.4 }, { at: A(at, 7, 20) + 0.15, f: "whoosh-soft", vol: 0.25 }], tint: C.clay, tint2: C.violet },
  threecopy: { C: ThreeCopy, sfx: (at) => [...[0, 1, 2].map((i) => ({ at: A(at, 0, 0.1) + i * 0.25, f: "pop", vol: 0.22 })), { at: A(at, 2, 2.9), f: "typing", vol: 0.14, dur: 1.4 }] },
  toolcalls: { C: ToolCalls, sfx: (at) => [...[0, 1, 2, 3].map((i) => ({ at: A(at, i, 0.3 + i * 0.6) + 0.45, f: "ding", vol: 0.2 })), { at: A(at, 3, 2.1) + 0.5, f: "confirm", vol: 0.3 }], tint: C.green },
  vidiq: { C: Vidiq, sfx: (at) => [{ at: A(at, 0, 1.0), f: "plug", vol: 0.35 }, { at: A(at, 1, 3.7), f: "chime", vol: 0.35 }, ...[0, 1, 2, 3, 4].map((i) => ({ at: A(at, 2, 5.6) + i * 0.15, f: "click", vol: 0.18 })), { at: A(at, 3, 6.6), f: "whoosh-soft", vol: 0.2 }, { at: A(at, 4, 7.8), f: "pop", vol: 0.25 }, { at: A(at, 5, 8.5), f: "sparkle", vol: 0.22 }], tint: C.orange },
  autopilot: { C: Autopilot, sfx: (at) => [{ at: A(at, 0, 1.2), f: "pop", vol: 0.2 }, { at: A(at, 1, 1.7), f: "pop", vol: 0.2 }, { at: A(at, 2, 3.2), f: "ding", vol: 0.22 }, { at: A(at, 3, 4.9), f: "ding", vol: 0.22 }], tint: C.green },
  rules: { C: Rules, sfx: (at) => [{ at: 0.1, f: "chime", vol: 0.4 }, { at: A(at, 0, 0.8), f: "lock", vol: 0.4 }, { at: A(at, 0, 0.8) + 0.3, f: "pop", vol: 0.2 }, { at: A(at, 0, 0.8) + 0.55, f: "pop", vol: 0.2 }], tint: C.yellow, tint2: C.red },
  rule1: { C: Rule1, sfx: (at) => [{ at: A(at, 1, 4.1), f: "typing", vol: 0.16, dur: 0.8 }, { at: A(at, 2, 6.6), f: "glitch", vol: 0.2 }, { at: A(at, 3, 8.8), f: "alert", vol: 0.4 }, { at: A(at, 3, 8.8), f: "punch-hit", vol: 0.3 }, { at: A(at, 4, 9.9), f: "lock", vol: 0.4 }, { at: A(at, 5, 11.9), f: "confirm", vol: 0.3 }], tint: C.red, tint2: C.green },
  rule2: { C: Rule2, sfx: (at) => [{ at: A(at, 1, 1.8), f: "pop", vol: 0.22 }, { at: A(at, 2, 3.1), f: "punch-hit", vol: 0.32 }, { at: A(at, 3, 3.9), f: "whoosh-soft", vol: 0.25 }, { at: A(at, 6, 7.3), f: "click", vol: 0.4 }, { at: A(at, 6, 7.3) + 0.1, f: "confirm", vol: 0.32 }], tint: C.yellow },
  timesave: { C: TimeSave, sfx: (at) => [...[0, 1, 2].map((i) => ({ at: 0.4 + i * 0.2, f: "pop", vol: 0.2 })), { at: A(at, 0, 1.5), f: "ding", vol: 0.18 }, { at: A(at, 1, 3.9) - 0.3, f: "punch-hit", vol: 0.22 }, { at: A(at, 2, 5.9) - 0.1, f: "whoosh-deep", vol: 0.25 }, { at: A(at, 2, 5.9), f: "boom-hit", vol: 0.22 }], tint: C.green, tint2: C.red },
  comment: { C: Comment, sfx: (at) => [{ at: A(at, 0, 2.0), f: "pop", vol: 0.25 }, { at: A(at, 1, 3.7), f: "pop", vol: 0.25 }, { at: A(at, 2, 4.9), f: "typing", vol: 0.18, dur: 0.6 }, { at: A(at, 3, 5.3), f: "punch-hit", vol: 0.25 }, { at: A(at, 3, 5.3) - 0.05, f: "click", vol: 0.35 }, ...[0, 1, 2, 3, 4, 5].map((i) => ({ at: A(at, 3, 5.3) + 0.1 + i * 0.1, f: "pop", vol: 0.1 }))], tint: C.yellow },
  subscribe: { C: Subscribe, sfx: (at) => [{ at: A(at, 0, 0.9), f: "click", vol: 0.4 }, { at: A(at, 1, 1.2), f: "click", vol: 0.4 }, { at: A(at, 1, 1.2) + 0.05, f: "pop", vol: 0.3 }, { at: A(at, 2, 1.9), f: "ding", vol: 0.3 }, { at: A(at, 3, 3.1), f: "sparkle", vol: 0.3 }], tint: C.clay, tint2: C.red },
};
export { Bar, hash };
