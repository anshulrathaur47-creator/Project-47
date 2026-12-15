// JS mirrors of the GLSL easing helpers in shaders/common.glsl (used by the CPU references and tests).
/** Clamp to 0..1. */
export const sat = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
export const easeInOutCubic = (x: number): number => { x = sat(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
export const easeInOutQuint = (x: number): number => { x = sat(x); return x < 0.5 ? 16 * x ** 5 : 1 - Math.pow(-2 * x + 2, 5) / 2; };
export const easeOutCubic = (x: number): number => { x = 1 - sat(x); return 1 - x * x * x; };
/** GLSL smoothstep. */
export const smoothstep = (e0: number, e1: number, x: number): number => { const t = sat((x - e0) / (e1 - e0)); return t * t * (3 - 2 * t); };
/** sin(pi x), exactly 0 at and outside the ends. */
export const bump = (x: number): number => (x <= 0 || x >= 1 ? 0 : Math.sin(Math.PI * x));
