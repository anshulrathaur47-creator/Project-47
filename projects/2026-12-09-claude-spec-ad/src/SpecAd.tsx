import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { C, FPS, MBlur, abs, eIO, eIn, eOut, full, hash, ramp, useFonts } from "./kit";
import { ArtifactScene, BeatCards, Burst, ChatIntro, Cloud, PhoneScene } from "./scenesA";
import { End, Icons, Research, TerminalScene, Vision, Voice } from "./scenesB";

const inR = (t: number, a: number, b: number) => t >= a && t < b;

/** Glitch cut: jittered slices + colour bars. */
const Glitch: React.FC<{ t: number; at: number; children: React.ReactNode }> = ({ t, at, children }) => {
  const g = 1 - Math.min(1, Math.abs(t - at) / 0.12);
  if (g <= 0) return <>{children}</>;
  const f = Math.floor(t * 30);
  return (
    <>
      <div style={{ ...full, transform: `translateX(${(hash(f) - 0.5) * 60 * g}px)` }}>{children}</div>
      {Array.from({ length: 7 }).map((_, i) => {
        const y = hash(f * 7 + i) * 1920, h = 20 + hash(f * 3 + i) * 120;
        return <div key={i} style={abs({ left: (hash(f + i * 11) - 0.5) * 200 * g, top: y, width: 1080, height: h, background: [C.clay, "#8FB8E3", "#fff", "#000"][i % 4], opacity: 0.5 * g, mixBlendMode: i % 2 ? "screen" : "normal" })} />;
      })}
    </>
  );
};

export const SpecAd: React.FC = () => {
  useFonts();
  const t = useCurrentFrame() / FPS;

  // whip from the phone into the beat cards
  const whip = eIn(ramp(t, 19.82, 20.0));
  // terminal -> research vertical swipe
  const sw = eIO(ramp(t, 31.72, 32.02));
  // cube flip vision -> voice
  const cube = eIO(ramp(t, 39.68, 40.02));
  // iris burst -> cloud
  const iris = eIO(ramp(t, 11.5, 12.05));

  const flash = (at: number, peak: number, d = 0.28) => (t >= at && t < at + d ? peak * (1 - eOut(ramp(t, at, at + d))) : 0);
  const fl = Math.max(flash(8.0, 0.95), flash(44.0, 0.85), flash(48.0, 0.9), flash(22.0, 0.5, 0.15));

  // shutter (22.0): bars close and open
  const shut = t < 22 ? eIn(ramp(t, 21.88, 22.0)) : 1 - eOut(ramp(t, 22.0, 22.14));
  // blinds (36.0)
  const blind = (i: number) => (t < 36 ? eIn(ramp(t, 35.8 + i * 0.012, 35.96 + i * 0.012)) : 1 - eOut(ramp(t, 36.0 + i * 0.012, 36.17 + i * 0.012)));

  return (
    <AbsoluteFill style={{ background: "#000", overflow: "hidden" }}>
     <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 1920, overflow: "hidden", transform: "scale(1.3333333333)", transformOrigin: "0 0" }}>
      {inR(t, 0, 8.0) && <ChatIntro t={t} />}
      {inR(t, 8.0, 12.05) && <Burst t={t - 8} />}
      {inR(t, 11.5, 16.0) && (
        <div style={{ ...full, clipPath: iris < 1 ? `circle(${iris * 2300}px at 540px 740px)` : undefined }}>
          <Cloud t={t - 12} />
        </div>
      )}
      {inR(t, 11.5, 12.05) && iris > 0 && iris < 1 && <div style={abs({ left: 540 - iris * 2300, top: 740 - iris * 2300, width: iris * 4600, height: iris * 4600, borderRadius: "50%", border: `14px solid ${C.clay}`, boxSizing: "border-box" })} />}
      {inR(t, 16.0, 20.0) && (
        <MBlur x={whip * 90}>
          <div style={{ ...full, transform: `translateX(${-whip * 1250}px)` }}><PhoneScene t={t - 16} /></div>
        </MBlur>
      )}
      {inR(t, 19.82, 20.0) && (
        <MBlur x={whip * 90}>
          <div style={{ ...full, transform: `translateX(${(1 - whip) * 1250}px)` }}><BeatCards t={t - 20} /></div>
        </MBlur>
      )}
      {inR(t, 20.0, 22.0) && <BeatCards t={t - 20} />}
      {inR(t, 22.0, 26.0) && <Glitch t={t} at={26.0}><ArtifactScene t={t - 22} /></Glitch>}
      {inR(t, 26.0, 32.0) && (
        <Glitch t={t} at={26.0}>
          <MBlur y={Math.sin(sw * Math.PI) * 70}>
            <div style={{ ...full, transform: `translateY(${-sw * 1920}px)` }}><TerminalScene t={t - 26} /></div>
          </MBlur>
        </Glitch>
      )}
      {inR(t, 31.72, 36.0) && (
        <MBlur y={Math.sin(sw * Math.PI) * 70}>
          <div style={{ ...full, transform: `translateY(${(1 - sw) * 1920}px)` }}><Research t={t - 32} /></div>
        </MBlur>
      )}
      {(inR(t, 36.0, 40.02)) && (
        <div style={{ ...full, perspective: 1800 }}>
          <div style={{ ...full, transformOrigin: "540px 960px", transform: `translateZ(-540px) rotateY(${-90 * cube}deg) translateZ(540px)`, backfaceVisibility: "hidden" }}>
            <Vision t={t - 36} />
            <div style={{ ...full, background: "#000", opacity: cube * 0.6 }} />
          </div>
        </div>
      )}
      {inR(t, 39.68, 44.0) && (
        <div style={{ ...full, perspective: 1800 }}>
          <div style={{ ...full, transformOrigin: "540px 960px", transform: `translateZ(-540px) rotateY(${90 * (1 - cube)}deg) translateZ(540px)`, backfaceVisibility: "hidden" }}>
            <Voice t={t - 40} />
            <div style={{ ...full, background: "#000", opacity: (1 - cube) * 0.6 }} />
          </div>
        </div>
      )}
      {inR(t, 44.0, 48.0) && <Icons t={t - 44} />}
      {inR(t, 48.0, 51.1) && <End t={t - 48} />}

      {/* shutter bars */}
      {shut > 0 && t > 21.8 && t < 22.2 && (
        <>
          <div style={abs({ left: 0, top: 0, width: 1080, height: 960 * shut, background: "#0A0A09" })} />
          <div style={abs({ left: 0, top: 1920 - 960 * shut, width: 1080, height: 960 * shut, background: "#0A0A09" })} />
        </>
      )}
      {/* blinds */}
      {t > 35.78 && t < 36.4 && Array.from({ length: 8 }).map((_, i) => (
        <div key={i} style={abs({ left: 0, top: i * 240, width: 1080, height: 240, background: C.ink, transform: `scaleY(${blind(i)})`, transformOrigin: i % 2 ? "50% 0%" : "50% 100%" })} />
      ))}
      {/* flash */}
      {fl > 0.01 && <div style={{ ...full, background: "#FFFDF8", opacity: fl }} />}
      {/* handle watermark */}
      {t >= 8.2 && t < 47.9 && (
        <div style={abs({ left: 0, width: 1080, top: 112, display: "flex", justifyContent: "center", opacity: 0.85 * eOut(ramp(t, 8.2, 8.6)) * (1 - ramp(t, 47.5, 47.9)) })}>
          <div style={{ padding: "8px 20px", borderRadius: 999, background: "rgba(20,20,19,.35)", fontFamily: "Inter", fontWeight: 600, fontSize: 26, color: "#fff", letterSpacing: 0.4 }}>@anshul_rathaur47</div>
        </div>
      )}
     </div>
    </AbsoluteFill>
  );
};
