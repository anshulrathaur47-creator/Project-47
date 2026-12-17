// Overlay element plugins (Viprasol-style components, written fresh for Studio47).
export * from './kit.ts';
export { defineElement, type ElementSpec } from './define.ts';
export * from './data.ts';
export * from './text.ts';
export * from './lists.ts';
export * from './social.ts';
export * from './marks.ts';
export * from './frame.ts';

import type { S47Element } from '../types.ts';
import { counterElement, barsElement, progressElement, timerElement, starsElement, equalizerElement } from './data.ts';
import { lowerthirdElement, titlecardElement, tickerElement, quoteElement, calloutElement } from './text.ts';
import { checklistElement, stepsElement } from './lists.ts';
import { chatElement, notificationElement, socialpostElement } from './social.ts';
import { recElement, burstElement, arrowElement, scribbleElement } from './marks.ts';
import { lightleakElement, grainElement, vignetteElement, letterboxElement } from './frame.ts';

/** All 24 overlay elements, in BRIEF §1.6 order. */
export const ELEMENTS: readonly S47Element[] = [
  counterElement, barsElement, lowerthirdElement, titlecardElement, progressElement, tickerElement, recElement, burstElement,
  starsElement, timerElement, chatElement, notificationElement, calloutElement, arrowElement, scribbleElement, equalizerElement,
  socialpostElement, checklistElement, stepsElement, quoteElement, lightleakElement, grainElement, vignetteElement, letterboxElement,
];
