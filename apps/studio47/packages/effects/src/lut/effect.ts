// The `lut` effect: applies an imported .cube (or a baked look / log transform) through a
// sampler3D. LUT data lives in a LutStore keyed by id (usually the .cube asset id); the app parses
// a file once with parseCube() and calls `lutStore.set(assetId, lut)`.
import type { DrawCtx } from '@s47/core';
import type { S47Effect, TextureSpec } from '../types.ts';
import { frag } from '../glsl/common.ts';
import { hasGl, textureFromSpec } from '../util/gpu.ts';
import { num, sNum, sObj, sStr } from '../util/params.ts';
import { buildCube, cubeTo3D, type CubeLut } from './cubeParser.ts';
import { applyLookCpu, getLookSet, LOOK_IDS } from '../looks/index.ts';
import { LOG_PROFILES, logTo709Cpu, type LogProfile } from '../color/logTo709.ts';

/** Size of the GPU 3D texture (every LUT is resampled to this when it differs). */
export const GPU_LUT_SIZE = 33;

/** Bake a look into a 3D LUT (skin protection is evaluated per lattice point, like luts.py). */
export function bakeLookCube(lookId: string, size = 33, intensity = 1): CubeLut {
  const s = getLookSet(lookId);
  return buildCube(size, (r, g, b) => applyLookCpu([r, g, b], s, { intensity }), '3d', `Studio47 look ${lookId}`);
}
/** Bake a log → Rec.709 transform into a 3D LUT. */
export function bakeLogCube(profile: LogProfile, size = 33): CubeLut {
  return buildCube(size, (r, g, b) => logTo709Cpu(profile, [r, g, b]), '3d', `Studio47 ${profile} to Rec.709 (approximate)`);
}

/** In-memory LUT registry. Ids `look:<lookId>` and `log:<profile>` are baked on first use. */
export interface LutStore {
  get(id: string): CubeLut | undefined;
  set(id: string, lut: CubeLut): void;
  delete(id: string): boolean;
  has(id: string): boolean;
  /** Ids added with set() (built-ins are not listed). */
  list(): string[];
  /** Content version of an id (bumps on every set), used for GPU cache keys. */
  version(id: string): number;
}
export function createLutStore(): LutStore {
  const m = new Map<string, CubeLut>(), ver = new Map<string, number>(), baked = new Map<string, CubeLut>();
  let counter = 0;
  const builtin = (id: string): CubeLut | undefined => {
    let b = baked.get(id);
    if (b) return b;
    if (id.startsWith('look:') && LOOK_IDS.includes(id.slice(5))) b = bakeLookCube(id.slice(5), GPU_LUT_SIZE);
    else if (id.startsWith('log:') && (LOG_PROFILES as readonly string[]).includes(id.slice(4))) b = bakeLogCube(id.slice(4) as LogProfile, GPU_LUT_SIZE);
    if (b) baked.set(id, b);
    return b;
  };
  return {
    get: (id) => m.get(id) ?? builtin(id),
    set: (id, lut) => { m.set(id, lut); ver.set(id, ++counter); },
    delete: (id) => { ver.delete(id); return m.delete(id); },
    has: (id) => m.has(id) || !!builtin(id),
    list: () => [...m.keys()],
    version: (id) => ver.get(id) ?? 0,
  };
}
/** The default store used by the registered `lut` effect. */
export const lutStore: LutStore = createLutStore();

/** RGBA16F 3D texture spec (33³ by default) for a LUT. */
export function lutTextureSpec(lut: CubeLut, key: string): TextureSpec {
  const l = cubeTo3D(lut, lut.kind === '3d' && lut.size <= 65 ? lut.size : GPU_LUT_SIZE);
  const n = l.size ** 3;
  const data = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { data[i * 4] = l.data[i * 3]; data[i * 4 + 1] = l.data[i * 3 + 1]; data[i * 4 + 2] = l.data[i * 3 + 2]; data[i * 4 + 3] = 1; }
  return { key, width: l.size, height: l.size, depth: l.size, data, format: 'rgba16f', filter: 'linear' };
}

const SHADER = frag(`
uniform highp sampler3D uLut;
uniform float uLutSize;
uniform vec3 uDomainMin;
uniform vec3 uDomainMax;
uniform float uIntensity;
`, `
void main() {
  vec4 src = texture(uTex, vUv);
  if (uIntensity <= 0.0 || uLutSize < 2.0) { outColor = src; return; }
  vec3 x = clamp((src.rgb - uDomainMin) / (uDomainMax - uDomainMin), 0.0, 1.0);
  vec3 uvw = (x * (uLutSize - 1.0) + 0.5) / uLutSize;
  vec3 c = texture(uLut, uvw).rgb;
  outColor = vec4(mix(src.rgb, clamp(c, 0.0, 1.0), uIntensity), src.a);
}`);

function resolve(p: Record<string, unknown>, store: LutStore): { id: string; lut: CubeLut } | null {
  const id = typeof p.lut === 'string' ? p.lut : '';
  const lut = id ? store.get(id) : undefined;
  return lut ? { id, lut } : null;
}
const effectiveSize = (lut: CubeLut) => (lut.kind === '3d' && lut.size <= 65 ? lut.size : GPU_LUT_SIZE);

/** Build a `lut` effect bound to a store (the registered one uses {@link lutStore}). */
export function createLutEffect(store: LutStore = lutStore, id = 'lut'): S47Effect {
  return {
    id, name: 'LUT (.cube)', hi: 'LUT lagao', category: 'color', needs: ['lut3d'],
    description: 'Apply an imported .cube 3D/1D LUT, a baked look (look:<id>) or a log transform (log:<profile>).',
    tags: ['lut', 'cube', 'color', 'grade'],
    schema: sObj({
      lut: sStr('LUT', '', 'Imported .cube asset id, or look:<look-id> / log:<profile>'),
      intensity: sNum('Intensity', 1, 0, 1),
    }, 'LUT'),
    passes: [{
      shader: SHADER,
      uniforms(p, c: DrawCtx) {
        const r = resolve(p, store);
        // Unknown LUT: pass-through rather than a broken frame. A tiny identity LUT is still bound so
        // the sampler3D never shares texture unit 0 with uTex (a GL draw error).
        if (!r) {
          const out: Record<string, unknown> = { uLutSize: 0, uIntensity: 0, uDomainMin: [0, 0, 0], uDomainMax: [1, 1, 1] };
          if (hasGl(c?.gl)) out.uLut = textureFromSpec(c.gl, 'lut:identity2', () => lutTextureSpec(buildCube(2, (r1, g1, b1) => [r1, g1, b1]), 'lut:identity2'));
          return out;
        }
        const out: Record<string, unknown> = {
          uLutSize: effectiveSize(r.lut), uDomainMin: r.lut.kind === '3d' && r.lut.size <= 65 ? r.lut.domainMin : [0, 0, 0],
          uDomainMax: r.lut.kind === '3d' && r.lut.size <= 65 ? r.lut.domainMax : [1, 1, 1], uIntensity: num(p.intensity, 1, 0, 1),
        };
        if (hasGl(c?.gl)) {
          const key = `lut:${r.id}:${store.version(r.id)}`;
          out.uLut = textureFromSpec(c.gl, key, () => lutTextureSpec(r.lut, key));
        }
        return out;
      },
      textures(p): Record<string, TextureSpec> {
        const r = resolve(p, store);
        if (!r) return {};
        const key = `lut:${r.id}:${store.version(r.id)}`;
        return { uLut: lutTextureSpec(r.lut, key) };
      },
    }],
  };
}
export const lutEffect: S47Effect = createLutEffect();
