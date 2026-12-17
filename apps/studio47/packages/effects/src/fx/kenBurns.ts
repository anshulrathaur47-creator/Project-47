// Ken Burns: slow zoom + pan across a still or clip. Progress runs over `duration` seconds of
// CLIP-LOCAL time (`uLocalTime`, provided by the Studio47 renderer) through any core easing
// (name, bezier or spring), sampled into a small uniform table.
import type { S47Effect } from '../types.ts';
import { frag } from '../glsl/common.ts';
import { num, sEnum, sNum, sObj } from '../util/params.ts';
import { easeTable, XF_GLSL } from './transform.ts';

const SHADER = frag(`
uniform float uLocalTime;
uniform float uDuration;
uniform float uProgress;   // >= 0 overrides time-based progress
uniform vec2 uZoom;        // from, to
uniform vec4 uPan;         // fromX, fromY, toX, toY (fraction of frame, +y down)
${XF_GLSL}`, `
void main() {
  float x = uProgress >= 0.0 ? uProgress : uLocalTime / max(uDuration, 1e-3);
  float e = easeAt(x);
  float z = max(mix(uZoom.x, uZoom.y, e), 1.0);
  vec2 pan = mix(uPan.xy, uPan.zw, e);
  // Keep the zoomed image covering the frame: limit pan to the overscan margin.
  vec2 lim = vec2(0.5 - 0.5 / z);
  pan = clamp(pan, -lim, lim);
  if (z == 1.0 && pan == vec2(0.0)) { outColor = texture(uTex, vUv); return; }
  vec2 c = vec2(0.5 + pan.x, 0.5 - pan.y);
  // Zoom about the pan target, which ends up at the frame centre.
  vec2 uv = (vUv - 0.5) / z + c;
  outColor = texture(uTex, clamp(uv, 0.0, 1.0));
}`);

export const KB_EASES = ['linear', 'easeInOut', 'easeOut', 'easeIn'] as const;

/** `ken-burns`: slow zoom and pan. */
export const kenBurnsEffect: S47Effect = {
  id: 'ken-burns', name: 'Ken Burns', hi: 'Dheere zoom + pan', category: 'distort',
  description: 'Slow documentary zoom and pan across a photo or clip; edges never show.',
  tags: ['ken burns', 'zoom', 'pan', 'photo', 'motion'],
  schema: sObj({
    zoomFrom: sNum('Zoom start', 1, 1, 3), zoomTo: sNum('Zoom end', 1.18, 1, 3),
    fromX: sNum('Start X', 0, -0.5, 0.5), fromY: sNum('Start Y', 0, -0.5, 0.5),
    toX: sNum('End X', 0.04, -0.5, 0.5), toY: sNum('End Y', -0.03, -0.5, 0.5),
    duration: sNum('Duration (s)', 5, 0.1, 120, 0.1, 'Usually the clip length'),
    ease: sEnum('Easing', KB_EASES, 'easeInOut'),
    progress: sNum('Manual progress', -1, -1, 1, 0.01, '-1 = automatic from time; keyframe 0→1 for manual control'),
  }, 'Ken Burns'),
  passes: [{
    shader: SHADER,
    uniforms: (p) => ({
      uDuration: num(p.duration, 5, 0.01, 1e5), uProgress: num(p.progress, -1, -1, 1),
      uZoom: [num(p.zoomFrom, 1, 1, 10), num(p.zoomTo, 1.18, 1, 10)],
      uPan: [num(p.fromX, 0, -0.5, 0.5), num(p.fromY, 0, -0.5, 0.5), num(p.toX, 0.04, -0.5, 0.5), num(p.toY, -0.03, -0.5, 0.5)],
      uEase: easeTable(p.ease ?? 'easeInOut'),
    }),
  }],
};
