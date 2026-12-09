import React from "react";
import { AbsoluteFill, staticFile, useCurrentFrame } from "remotion";
import { FPS, MBlur, abs, eIO, eOut, full, hash, ramp, useFonts } from "./kit";
import { ColorCards, DarkCloud, Hook, IconGrid, LogoMorph, PhonePrompt, Streak, inter } from "./hypeA";
import { AmberFlow, CreateCollage, EndCard, IconPops, PhonesWhite, ReelReady, WhiteVoice } from "./hypeB";

/** v3 "hype" spec ad: reference-style beat montage, 51 s, 120 bpm. */
const SCENES: [number, number, React.FC<{ t: number }>][] = [
  [0, 4, Hook], [4, 8, Streak], [8, 12, LogoMorph], [12, 14, IconGrid], [14, 17.5, DarkCloud],
  [17.5, 20, PhonePrompt], [20, 22, ColorCards], [22, 26, CreateCollage], [26, 32, AmberFlow],
  [32, 36, WhiteVoice], [36, 40, PhonesWhite], [40, 44, ReelReady], [44, 48, IconPops], [48, 51.1, EndCard],
];
const FLASH: [number, number, number][] = [[7.9, 8.28, 1], [19.38, 19.62, 0.85], [43.88, 44.18, 1], [47.95, 48.22, 0.8], [21.96, 22.12, 0.5], [25.96, 26.1, 0.5], [39.96, 40.1, 0.45]];
const flashAt = (t: number) => FLASH.reduce((m, [a, b, k]) => (t >= a && t < b ? Math.max(m, k * (1 - ramp(t, a + (b - a) * 0.3, b)) * Math.min(1, (t - a) / 0.03 + 0.4)) : m), 0);

export const Hype: React.FC = () => {
  useFonts();
  const f = useCurrentFrame();
  const t = f / FPS;
  const i = SCENES.findIndex(([a, b]) => t >= a && t < b);
  const [, , Scene] = SCENES[i < 0 ? SCENES.length - 1 : i];
  // whip-pan out of the amber phone row into white voice
  const wOut = eIO(ramp(t, 31.65, 32.0));
  const wIn = 1 - eOut(ramp(t, 32.0, 32.3));
  const whip = t < 32 ? { x: -1080 * wOut, blur: 60 * Math.sin(Math.PI * wOut) } : { x: 1080 * wIn * 0.6, blur: 50 * wIn };
  const inWhip = t > 31.65 && t < 32.3;
  const fl = flashAt(t);
  const mark = t > 4.2 && t < 47.5 ? eOut(ramp(t, 4.2, 4.6)) * (1 - ramp(t, 47.2, 47.5)) : 0;
  const lightBg = (t >= 8 && t < 14) || (t >= 32 && t < 48);
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 1920, overflow: "hidden", transform: "scale(1.3333333333)", transformOrigin: "0 0" }}>
        {inWhip ? (
          <MBlur x={whip.blur}><div style={{ ...full, transform: `translateX(${whip.x}px)` }}><Scene t={t} /></div></MBlur>
        ) : (
          <Scene t={t} />
        )}
        {fl > 0 && <div style={{ ...full, background: "#FFF8F0", opacity: fl }} />}
        {mark > 0 && (
          <div style={abs({ left: 0, width: 1080, top: 112, display: "flex", justifyContent: "center", opacity: mark })}>
            <div style={{ padding: "10px 24px", borderRadius: 999, background: lightBg ? "rgba(20,20,19,.06)" : "rgba(255,255,255,.08)", border: `1.5px solid ${lightBg ? "rgba(20,20,19,.12)" : "rgba(255,255,255,.16)"}`, ...inter(26, 500, lightBg ? "rgba(20,20,19,.62)" : "rgba(255,255,255,.72)") }}>@anshul_rathaur47</div>
          </div>
        )}
        <div style={{ ...full, backgroundImage: `url(${staticFile("grain.png")})`, backgroundSize: "512px 512px", backgroundPosition: `${Math.floor(hash(f) * 512)}px ${Math.floor(hash(f + 7) * 512)}px`, mixBlendMode: "overlay", opacity: 0.07, pointerEvents: "none" }} />
      </div>
    </AbsoluteFill>
  );
};
