// Colour correction effects: primary (basic), curves (+ uniform-only lite), HSL, log → Rec.709.
export * from './basic.ts';
export * from './curves.ts';
export * from './hsl.ts';
export { LOG_PROFILES, LOG_LABELS, rgbToXyz, gamutTo709, decodeLog, filmic, logTo709Cpu, logTo709Effect, type LogProfile } from './logTo709.ts';

import type { S47Effect } from '../types.ts';
import { colorEffect, gradeEffect } from './basic.ts';
import { curvesEffect, curvesLiteEffect } from './curves.ts';
import { hslEffect } from './hsl.ts';
import { logTo709Effect } from './logTo709.ts';

export const COLOR_EFFECTS: readonly S47Effect[] = [colorEffect, gradeEffect, curvesEffect, curvesLiteEffect, hslEffect, logTo709Effect];
