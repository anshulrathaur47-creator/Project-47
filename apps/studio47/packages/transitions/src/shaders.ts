// GLSL sources of the v1 transitions, assembled into complete GLSL ES 3.00 fragment shaders.
// Each `shaders/<id>.glsl` holds only the transition body; `shaders/common.glsl` is the shared prelude
// (contract uniforms, easings, sampling helpers, deterministic hash/noise).
import common from './shaders/common.glsl?raw';
import whip from './shaders/whip.glsl?raw';
import zoomThrough from './shaders/zoom-through.glsl?raw';
import cubeFlip from './shaders/cube-flip.glsl?raw';
import swipeUp from './shaders/swipe-up.glsl?raw';
import push from './shaders/push.glsl?raw';
import iris from './shaders/iris.glsl?raw';
import shutter from './shaders/shutter.glsl?raw';
import flashWhite from './shaders/flash-white.glsl?raw';
import dipBlack from './shaders/dip-black.glsl?raw';
import crossfade from './shaders/crossfade.glsl?raw';
import glitch from './shaders/glitch.glsl?raw';
import lightLeak from './shaders/light-leak.glsl?raw';
import lumaWipe from './shaders/luma-wipe.glsl?raw';
import zoomBlur from './shaders/zoom-blur.glsl?raw';

/** The shared prelude (without `#version`). */
export const SHADER_PRELUDE: string = common;

/** Transition bodies keyed by transition id (before the prelude is added). */
export const SHADER_BODIES: Readonly<Record<string, string>> = {
  'whip': whip, 'zoom-through': zoomThrough, 'cube-flip': cubeFlip, 'swipe-up': swipeUp, 'push': push,
  'iris': iris, 'shutter': shutter, 'flash-white': flashWhite, 'dip-black': dipBlack, 'crossfade': crossfade,
  'glitch': glitch, 'light-leak': lightLeak, 'luma-wipe': lumaWipe, 'zoom-blur': zoomBlur,
};

/**
 * Build a complete fragment shader from a transition body: `#version 300 es` + prelude + body.
 * Third-party transitions can use this to get the same contract and helpers.
 */
export function buildTransitionShader(body: string): string {
  return `#version 300 es\n${SHADER_PRELUDE}\n// ---- transition body\n${body}`;
}

/**
 * Matching vertex shader for a full-screen pass: draw 3 vertices (no buffers needed) and `vUv` covers
 * 0..1 with the origin at the bottom-left. Optional for compositors that already have one.
 */
export const TRANSITION_VERTEX_SHADER = `#version 300 es
out vec2 vUv;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vUv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}
`;
