// Pure-JS reference implementations of the simplest transitions. They mirror the GLSL in shaders/ line for
// line and are used by the tests (CPU vs GPU) and as a no-WebGL fallback for thumbnails.
import { bump, easeInOutCubic, sat, smoothstep } from './easing.ts';
import { getTransition } from './plugins.ts';
import { encodeParam } from './uniforms.ts';

/** Transition ids that have a CPU reference. */
export const CPU_TRANSITIONS = ['crossfade', 'dip-black', 'flash-white'] as const;
export type CpuTransitionId = (typeof CPU_TRANSITIONS)[number];

/** RGBA pixels (premultiplied). Uint8 data is read as 0..255, float data as 0..1. */
export type Pixels = Uint8Array | Uint8ClampedArray | Float32Array;

type PixelFn = (a: number[], b: number[], p: number) => number[];

const mix = (a: number[], b: number[], w: number) => a.map((x, i) => x + (b[i] - x) * w);
const toLin = (c: number) => Math.pow(Math.max(c, 0), 2.2);
const toGam = (c: number) => Math.pow(Math.max(c, 0), 1 / 2.2);

function pixelFn(id: CpuTransitionId, params: Record<string, unknown>): PixelFn {
  const def = getTransition(id)!;
  const u = (name: string) => {
    const spec = def.uniforms.find((s) => s.param === name)!;
    return encodeParam(spec.type, params[name], def.defaults[name], spec.enum);
  };
  switch (id) {
    case 'crossfade': {
      const mode = u('mode') as number;
      return (a, b, p) => {
        if (p <= 0) return a;
        if (p >= 1) return b;
        const w = mode === 1 ? sat(p) : sat(p) * sat(p) * (3 - 2 * sat(p));
        if (mode !== 2) return mix(a, b, w);
        const al = a[3] + (b[3] - a[3]) * w;
        const out = [0, 0, 0, al];
        for (let k = 0; k < 3; k++) {
          const ua = a[3] > 0 ? a[k] / a[3] : 0, ub = b[3] > 0 ? b[k] / b[3] : 0;
          const lin = (toLin(ua) * a[3] + (toLin(ub) * b[3] - toLin(ua) * a[3]) * w) / Math.max(al, 1e-6);
          out[k] = toGam(lin) * al;
        }
        return out;
      };
    }
    case 'dip-black': {
      const [r, g, bl] = u('color') as number[];
      const hold = u('hold') as number;
      const col = [r, g, bl, 1];
      const a = Math.max((1 - hold) * 0.5, 1e-4);
      return (f, t, p) => (p < 0.5 ? mix(f, col, easeInOutCubic(p / a)) : mix(col, t, easeInOutCubic((p - (1 - a)) / a)));
    }
    case 'flash-white': {
      const [r, g, bl] = u('color') as number[];
      const intensity = u('intensity') as number;
      const col = [r, g, bl, 1];
      return (a, b, p) => {
        const f = intensity * Math.sqrt(bump(p));
        return mix(mix(a, b, smoothstep(0.4, 0.6, p)), col, sat(f));
      };
    }
  }
}

/**
 * Render one transition frame on the CPU. `from`/`to` are same-sized RGBA buffers (premultiplied);
 * returns a Float32Array of RGBA 0..1. `progress` is linear (the function eases like the shader).
 */
export function cpuTransition(id: CpuTransitionId, from: Pixels, to: Pixels, progress: number, params: Record<string, unknown> = {}): Float32Array {
  if (from.length !== to.length || from.length % 4) throw new Error('cpuTransition: from/to must be RGBA buffers of the same size');
  const fn = pixelFn(id, params);
  const sf = from instanceof Float32Array ? 1 : 1 / 255;
  const st = to instanceof Float32Array ? 1 : 1 / 255;
  const p = Math.min(1, Math.max(0, progress));
  const out = new Float32Array(from.length);
  for (let i = 0; i < from.length; i += 4) {
    const r = fn([from[i] * sf, from[i + 1] * sf, from[i + 2] * sf, from[i + 3] * sf], [to[i] * st, to[i + 1] * st, to[i + 2] * st, to[i + 3] * st], p);
    out[i] = r[0]; out[i + 1] = r[1]; out[i + 2] = r[2]; out[i + 3] = r[3];
  }
  return out;
}
