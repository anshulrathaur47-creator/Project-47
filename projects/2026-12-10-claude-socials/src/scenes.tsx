import { SCENES_A } from "./scenesA";
import type { Def } from "./scenesA";
import { SCENES_B } from "./scenesB";

export const SCENES: Record<string, Def> = { ...SCENES_A, ...SCENES_B };
