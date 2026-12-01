// Saved character looks to reuse across reels (HLook + body scale [x, y, z]).
// Dholakpur-style kids (our own designs in the spirit of the cartoon, not copies), from the Kaliya reel.
import { HLook } from "./Real";

export type Cast = { look: HLook; scale: [number, number, number] };

export const KALIYA: Cast = { look: { skin: "#7a4e30", hair: "#120a06", hairStyle: "kid", top: "#7a4e30", topStyle: "shirt", bottom: "#6a2e22", bottomStyle: "dhoti", vest: "#e8b830", chappal: "plain" }, scale: [0.84, 0.7, 0.84] };   // chubby wrestler boy
export const BHEEM: Cast = { look: { skin: "#a8724a", hair: "#120a06", hairStyle: "kid", top: "#a8724a", topStyle: "shirt", bottom: "#ee7a1a", bottomStyle: "dhoti" }, scale: [0.72, 0.72, 0.72] };   // lean strong boy, saffron dhoti
export const KALIYA_BABA: Cast = { look: { skin: "#6e4428", hair: "#1a120c", hairStyle: "short", top: "#6e4428", topStyle: "shirt", bottom: "#a8201e", bottomStyle: "dhoti", moustache: "#120a06", stubble: "#2a1a10" }, scale: [1.12, 1.06, 1.12] };
export const DHOLAKPUR_KIDS: Cast[] = [
  { look: { skin: "#b07a52", hair: "#1a100a", hairStyle: "kidgirl", top: "#d83a7a", topStyle: "frock", bottom: "#d83a7a", bottomStyle: "shorts", bindi: true }, scale: [0.66, 0.66, 0.66] },
  { look: { skin: "#9a6a44", hair: "#1a100a", hairStyle: "kid", top: "#3a8a5a", topStyle: "shirt", bottom: "#e8e0cc", bottomStyle: "shorts" }, scale: [0.66, 0.66, 0.66] },
  { look: { skin: "#c08a60", hair: "#1a100a", hairStyle: "kid", top: "#4a6ab0", topStyle: "shirt", bottom: "#5a4a3a", bottomStyle: "shorts" }, scale: [0.66, 0.66, 0.66] },
];
// Political caricatures from the Dost Zone reel (cartoon only, user request)
export const LEADER_A: Cast = { look: { skin: "#c08a62", hair: "#e8e6e0", hairStyle: "short", top: "#f2eee4", topStyle: "kurta", bottom: "#f2eee4", bottomStyle: "pants", beard: "#eceae4", moustache: "#eceae4", glasses: "#b8a070", vest: "#c8a060", chappal: "plain" }, scale: [1, 1, 1] };
export const LEADER_B: Cast = { look: { skin: "#f0d0b8", hair: "#e0c070", hairStyle: "bob", top: "#1e2a4a", topStyle: "shirt", bottom: "#1e2a4a", bottomStyle: "pants", lip: "#c05a62", chappal: "plain" }, scale: [1, 1, 1] };
