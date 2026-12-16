// In-browser test page for @s47/effects. A minimal standalone WebGL2 harness (no @s47/render):
// full-screen quad, RGBA8 ping-pong targets, generic uniform binder driven by getActiveUniform.
import type { DrawCtx } from '@s47/core';
import { fontFaceCss } from '@s47/assets';
import {
  EFFECTS, ELEMENTS, LOOKS, FULLSCREEN_VERTEX, lutStore, identityCube, parseCube, serializeCube, deltaE, uploadSpec,
  lutTextureSpec, getLookSet, applyLookCpu, lookUniforms, type S47Effect, type S47Element,
} from '../../src/index.ts';

declare global {
  interface Window {
    __results: { name: string; ok: boolean; ms: number; info?: string; error?: string }[];
    __done: boolean;
    __saveFile(name: string, dataUrl: string): Promise<string>;
  }
}
window.__results = [];
window.__done = false;

async function test(name: string, fn: () => Promise<string | void> | string | void): Promise<void> {
  const t0 = performance.now();
  try {
    const info = await fn();
    window.__results.push({ name, ok: true, ms: Math.round(performance.now() - t0), info: info || undefined });
  } catch (e) {
    window.__results.push({ name, ok: false, ms: Math.round(performance.now() - t0), error: e instanceof Error ? `${e.message}` : String(e) });
  }
}
function assert(cond: unknown, msg: string): asserts cond { if (!cond) throw new Error(msg); }

// ------------------------------------------------------------------ GL harness
const BUILTINS = new Set(['uTex', 'uRes', 'uTime', 'uLocalTime', 'uSeed', 'uOriginal', 'uMatte']);
class Harness {
  readonly gl: WebGL2RenderingContext;
  private vao: WebGLVertexArrayObject;
  private progs = new Map<string, WebGLProgram>();
  private dummy2d: WebGLTexture; private dummy3d: WebGLTexture;
  constructor() {
    const cv = new OffscreenCanvas(8, 8);
    const gl = cv.getContext('webgl2', { premultipliedAlpha: false, antialias: false, preserveDrawingBuffer: true });
    assert(gl, 'WebGL2 unavailable');
    this.gl = gl;
    gl.getExtension('EXT_color_buffer_float');
    gl.getExtension('OES_texture_float_linear');
    this.vao = gl.createVertexArray()!;
    gl.bindVertexArray(this.vao);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.dummy2d = this.tex(1, 1, new Uint8Array([0, 0, 0, 255]));
    this.dummy3d = uploadSpec(gl, { key: 'd3', width: 1, height: 1, depth: 1, data: new Uint8Array([0, 0, 0, 255]), format: 'rgba8' });
  }
  /** Compile + link; throws with the info log. */
  program(frag: string): WebGLProgram {
    const hit = this.progs.get(frag);
    if (hit) return hit;
    const gl = this.gl;
    const sh = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`compile: ${gl.getShaderInfoLog(s)}`);
      return s;
    };
    const p = gl.createProgram()!;
    gl.attachShader(p, sh(gl.VERTEX_SHADER, FULLSCREEN_VERTEX));
    gl.attachShader(p, sh(gl.FRAGMENT_SHADER, frag));
    gl.bindAttribLocation(p, 0, 'aPos');
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`link: ${gl.getProgramInfoLog(p)}`);
    this.progs.set(frag, p);
    return p;
  }
  /** RGBA8 texture from top-down pixels (flipped so vUv.y = 1 is the image top). */
  tex(w: number, h: number, topDown: Uint8Array | Uint8ClampedArray): WebGLTexture {
    const gl = this.gl;
    const flipped = new Uint8Array(w * h * 4);
    for (let y = 0; y < h; y++) flipped.set(topDown.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
    const t = gl.createTexture()!;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, flipped);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  }
  private target(w: number, h: number): { tex: WebGLTexture; fb: WebGLFramebuffer } {
    const gl = this.gl;
    const tex = this.tex(w, h, new Uint8Array(w * h * 4));
    const fb = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return { tex, fb };
  }
  /** Names of declared non-builtin uniforms that `vals` does not supply. */
  missing(prog: WebGLProgram, vals: Record<string, unknown>): string[] {
    const gl = this.gl, out: string[] = [];
    const n = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS) as number;
    for (let i = 0; i < n; i++) {
      const name = gl.getActiveUniform(prog, i)!.name.replace(/\[0\]$/, '');
      if (!BUILTINS.has(name) && vals[name] === undefined) out.push(name);
    }
    return out;
  }
  private bind(prog: WebGLProgram, vals: Record<string, unknown>, src: WebGLTexture): void {
    const gl = this.gl;
    const n = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS) as number;
    let unit = 0;
    for (let i = 0; i < n; i++) {
      const info = gl.getActiveUniform(prog, i)!;
      const name = info.name.replace(/\[0\]$/, '');
      const loc = gl.getUniformLocation(prog, info.name);
      const v = vals[name];
      if (info.type === gl.SAMPLER_2D || info.type === gl.SAMPLER_3D) {
        const is3 = info.type === gl.SAMPLER_3D;
        const tex = v instanceof WebGLTexture ? v : name === 'uTex' || name === 'uOriginal' ? src : is3 ? this.dummy3d : this.dummy2d;
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(is3 ? gl.TEXTURE_3D : gl.TEXTURE_2D, tex);
        gl.uniform1i(loc, unit++);
        continue;
      }
      if (v === undefined) continue;
      const arr = (Array.isArray(v) ? v.flat(2) : [v]).map((x) => (typeof x === 'boolean' ? (x ? 1 : 0) : Number(x)));
      switch (info.type) {
        case gl.FLOAT: gl.uniform1fv(loc, arr); break;
        case gl.FLOAT_VEC2: gl.uniform2fv(loc, arr); break;
        case gl.FLOAT_VEC3: gl.uniform3fv(loc, arr); break;
        case gl.FLOAT_VEC4: gl.uniform4fv(loc, arr); break;
        case gl.INT: case gl.BOOL: gl.uniform1iv(loc, Int32Array.from(arr.map(Math.round))); break;
        case gl.FLOAT_MAT3: gl.uniformMatrix3fv(loc, false, arr); break;
        case gl.FLOAT_MAT4: gl.uniformMatrix4fv(loc, false, arr); break;
        default: throw new Error(`unhandled uniform type ${info.type} (${name})`);
      }
    }
  }
  /** Run all passes of an effect over `src`; returns top-down RGBA8 pixels. */
  run(effect: S47Effect, params: Record<string, unknown>, src: WebGLTexture, w: number, h: number,
      opt: { t?: number; seed?: number; override?: Record<string, unknown>; useTexturesHook?: boolean } = {}): Uint8Array {
    const gl = this.gl;
    const t = opt.t ?? 1;
    const ctx = { gl, width: w, height: h, t, fps: 30, seed: opt.seed ?? 1 } as unknown as DrawCtx;
    let cur = src;
    let last: { tex: WebGLTexture; fb: WebGLFramebuffer } | null = null;
    const made: { tex: WebGLTexture; fb: WebGLFramebuffer }[] = [];
    for (const pass of effect.passes) {
      const prog = this.program(pass.shader);
      const vals: Record<string, unknown> = { ...pass.uniforms(params, ctx), ...(opt.override ?? {}) };
      if (opt.useTexturesHook && pass.textures) for (const [k, spec] of Object.entries(pass.textures(params, ctx))) vals[k] = uploadSpec(gl, spec);
      const miss = this.missing(prog, vals);
      if (miss.length) throw new Error(`${effect.id}: uniforms not supplied: ${miss.join(', ')}`);
      const tgt = this.target(w, h); made.push(tgt);
      gl.bindFramebuffer(gl.FRAMEBUFFER, tgt.fb);
      gl.viewport(0, 0, w, h);
      gl.useProgram(prog);
      this.bind(prog, { ...vals, uRes: [w, h], uTime: t, uLocalTime: t, uSeed: 0.37 }, cur);
      gl.bindVertexArray(this.vao);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      cur = tgt.tex; last = tgt;
    }
    const err = gl.getError();
    if (err) throw new Error(`${effect.id}: GL error ${err}`);
    const bottomUp = new Uint8Array(w * h * 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, last!.fb);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, bottomUp);
    for (const m of made) { gl.deleteFramebuffer(m.fb); gl.deleteTexture(m.tex); }
    const out = new Uint8Array(w * h * 4);
    for (let y = 0; y < h; y++) out.set(bottomUp.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
    return out;
  }
}

// ------------------------------------------------------------------ helpers
function diff(a: Uint8Array | Uint8ClampedArray, b: Uint8Array | Uint8ClampedArray): { max: number; mean: number } {
  let max = 0, sum = 0, n = 0;
  for (let i = 0; i < a.length; i++) { if ((i & 3) === 3) continue; const d = Math.abs(a[i] - b[i]); if (d > max) max = d; sum += d; n++; }
  return { max, mean: sum / n };
}
function hashPixels(d: Uint8ClampedArray | Uint8Array): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < d.length; i++) { h ^= d[i]; h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16);
}
async function loadImagePixels(url: string, w: number, h: number): Promise<Uint8ClampedArray> {
  const bmp = await createImageBitmap(await (await fetch(url)).blob());
  const cv = new OffscreenCanvas(w, h);
  const g = cv.getContext('2d')!;
  g.drawImage(bmp, 0, 0, w, h);
  return g.getImageData(0, 0, w, h).data;
}
/** Synthetic test card: hue sweep × value ramps, grey ramp, skin patches. */
function testCard(w: number, h: number): Uint8Array {
  const d = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, u = x / (w - 1), v = y / (h - 1);
    let r: number, g: number, b: number;
    if (v < 0.25) { r = g = b = u; }
    else {
      const hh = u * 6, k = (n: number) => Math.min(1, Math.max(0, Math.abs(((hh + n) % 6) - 3) - 1));
      const s = v < 0.6 ? 1 : 0.45, val = 0.25 + 0.75 * ((v * 3) % 1);
      r = val * (1 - s + s * k(0)); g = val * (1 - s + s * k(4)); b = val * (1 - s + s * k(2));
    }
    d[i] = Math.round(r * 255); d[i + 1] = Math.round(g * 255); d[i + 2] = Math.round(b * 255); d[i + 3] = 255;
  }
  return d;
}
function toCanvas(px: Uint8Array | Uint8ClampedArray, w: number, h: number): OffscreenCanvas {
  const cv = new OffscreenCanvas(w, h);
  cv.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(px), w, h), 0, 0);
  return cv;
}
async function save(name: string, cv: OffscreenCanvas): Promise<string> {
  const blob = await cv.convertToBlob({ type: 'image/png' });
  const url = await new Promise<string>((res) => { const r = new FileReader(); r.onload = () => res(r.result as string); r.readAsDataURL(blob); });
  return window.__saveFile(name, url);
}
function label(g: OffscreenCanvasRenderingContext2D, x: number, y: number, w: number, a: string, b?: string): void {
  g.save();
  g.fillStyle = 'rgba(0,0,0,0.62)'; g.fillRect(x, y, w, b ? 40 : 24);
  g.fillStyle = '#fff'; g.font = '600 15px Inter, sans-serif'; g.textBaseline = 'top';
  g.fillText(a, x + 6, y + 4, w - 12);
  if (b) { g.fillStyle = '#ffd43d'; g.font = '500 13px Inter, sans-serif'; g.fillText(b, x + 6, y + 22, w - 12); }
  g.restore();
}
function elementCtx(ctx2d: OffscreenCanvasRenderingContext2D, t: number, w = 1080, h = 1920): DrawCtx {
  return {
    gl: null as unknown as WebGL2RenderingContext, ctx2d, width: w, height: h, t, fps: 30, seed: 1,
    assets: { get: () => undefined, image: () => undefined },
    fonts: { ensure: async () => undefined, isLoaded: () => true },
    textures: null as unknown as DrawCtx['textures'], analysis: () => undefined,
  };
}
function drawElement(el: S47Element, t: number, props: Record<string, unknown> = {}, w = 1080, h = 1920): OffscreenCanvas {
  const cv = new OffscreenCanvas(w, h);
  const g = cv.getContext('2d')!;
  el.draw(elementCtx(g, t, w, h), t, { ...el.defaults, ...props });
  return cv;
}

// ------------------------------------------------------------------ tests
async function main(): Promise<void> {
  // Fonts from @s47/assets (bundled woff2, offline).
  const style = document.createElement('style');
  style.textContent = fontFaceCss();
  document.head.appendChild(style);
  const fams = new Set<string>(['Inter', 'Poppins', 'Noto Sans Devanagari', 'Mukta']);
  for (const el of ELEMENTS) for (const f of el.fonts ?? []) fams.add(f);
  await Promise.all([...fams].flatMap((f) => [400, 700, 800, 900].map((wt) => document.fonts.load(`${wt} 40px "${f}"`, 'Aa अ').catch(() => []))));

  const H = new Harness();
  const gl = H.gl;
  const CW = 96, CH = 128;
  const card = testCard(CW, CH);
  const cardTex = H.tex(CW, CH, card);
  const PW = 270, PH = 480;
  const photo = await loadImagePixels(new URL('../fixtures/photo540.jpg', import.meta.url).href, PW, PH);
  const photoTex = H.tex(PW, PH, photo);

  await test('every effect pass compiles, links and gets all its uniforms', () => {
    const shaders = new Set<string>();
    for (const e of EFFECTS) {
      for (const p of e.passes) { shaders.add(p.shader); H.program(p.shader); }
      H.run(e, e.id === 'lut' ? { lut: 'look:portra' } : {}, cardTex, 16, 16); // throws on missing uniforms / GL error
    }
    return `${EFFECTS.length} effects, ${shaders.size} distinct shaders`;
  });

  const identity: [string, Record<string, unknown>][] = [
    ['color', {}], ['grade', {}], ['curves', {}], ['curves-lite', {}], ['hsl', {}], ['log-to-709', { amount: 0 }],
    ['vignette', { amount: 0 }], ['grain', { amount: 0 }], ['sharpen', { amount: 0 }], ['letterbox', { amount: 0 }],
    ['blur', { radius: 0 }], ['gaussian-blur', { radius: 0 }], ['dir-blur', { length: 0 }], ['radial-blur', { amount: 0 }],
    ['chroma-key', { amount: 0 }], ['pixelate', { amount: 0 }], ['duotone', { amount: 0 }], ['crt', { amount: 0 }],
    ['halation', { strength: 0 }], ['glitch', { amount: 0 }], ['shake', { amount: 0 }],
    ['ken-burns', { zoomFrom: 1, zoomTo: 1, fromX: 0, fromY: 0, toX: 0, toY: 0 }], ['zoom-punch', { times: [] }],
  ];
  await test('identity: neutral params leave pixels unchanged (≤ 1/255)', () => {
    const worst: string[] = [];
    for (const [id, p] of identity) {
      const e = EFFECTS.find((x) => x.id === id);
      assert(e, `missing effect ${id}`);
      for (const [px, tex, w, h] of [[card, cardTex, CW, CH], [photo, photoTex, PW, PH]] as const) {
        const d = diff(H.run(e, p, tex, w, h), px);
        assert(d.max <= 1, `${id}: max diff ${d.max}/255 (mean ${d.mean.toFixed(3)})`);
        worst.push(`${id}:${d.max}`);
      }
    }
    return `${identity.length} effects × 2 images`;
  });

  await test('identity: every look at intensity 0', () => {
    const look = EFFECTS.find((x) => x.id === 'look')!;
    for (const l of LOOKS) {
      const d = diff(H.run(look, { look: l.id, intensity: 0 }, cardTex, CW, CH), card);
      assert(d.max <= 1, `${l.id}: max diff ${d.max}`);
    }
    return `${LOOKS.length} looks`;
  });

  await test('look GPU matches CPU math (no grain/halation) within 2/255', () => {
    const look = EFFECTS.find((x) => x.id === 'look')!;
    let worst = 0, worstId = '';
    for (const l of LOOKS) {
      const out = H.run(look, { look: l.id, intensity: 1 }, cardTex, CW, CH, { override: { uGrain: 0, uHalation: 0 } });
      const s = getLookSet(l.id);
      for (let i = 0; i < card.length; i += 4 * 37) {
        const cpu = applyLookCpu([card[i] / 255, card[i + 1] / 255, card[i + 2] / 255], s);
        for (let k = 0; k < 3; k++) { const dd = Math.abs(cpu[k] * 255 - out[i + k]); if (dd > worst) { worst = dd; worstId = l.id; } }
      }
    }
    assert(worst <= 2.5, `worst ${worst.toFixed(2)}/255 on ${worstId}`);
    return `worst ${worst.toFixed(2)}/255 (${worstId})`;
  });

  await test('.cube identity 33³ → LUT effect leaves pixels unchanged (uniforms and textures() paths)', () => {
    const lut = parseCube(serializeCube(identityCube(33)));
    lutStore.set('test:identity33', lut);
    const e = EFFECTS.find((x) => x.id === 'lut')!;
    const a = diff(H.run(e, { lut: 'test:identity33' }, cardTex, CW, CH), card);
    const b = diff(H.run(e, { lut: 'test:identity33' }, cardTex, CW, CH, { useTexturesHook: true }), card);
    const c = diff(H.run(e, { lut: 'test:identity33' }, photoTex, PW, PH), photo);
    assert(a.max <= 1 && b.max <= 1 && c.max <= 1, `max diff ${a.max} / ${b.max} / ${c.max}`);
    // Unknown LUT id must pass through, not break.
    assert(diff(H.run(e, { lut: 'nope' }, cardTex, CW, CH), card).max === 0, 'unknown lut not pass-through');
    return `max diff ${Math.max(a.max, b.max, c.max)}/255`;
  });

  await test('baked look LUT ≈ look shader (portra, mean < 1.5/255)', () => {
    const lutE = EFFECTS.find((x) => x.id === 'lut')!, look = EFFECTS.find((x) => x.id === 'look')!;
    const a = H.run(lutE, { lut: 'look:portra' }, photoTex, PW, PH);
    const b = H.run(look, { look: 'portra' }, photoTex, PW, PH, { override: { uGrain: 0, uHalation: 0 } });
    const d = diff(a, b);
    assert(d.mean < 1.5, `mean ${d.mean.toFixed(2)}`);
    // Sanity: the textures() spec has the documented layout.
    const spec = lutTextureSpec(lutStore.get('look:portra')!, 'k');
    assert(spec.depth === 33 && spec.format === 'rgba16f', 'spec layout');
    return `mean ${d.mean.toFixed(2)}/255, max ${d.max}`;
  });

  await test('skin protect: teal-orange-pro @1 moves skin < 3 ΔE, blue noticeably (GPU)', () => {
    const look = EFFECTS.find((x) => x.id === 'look')!;
    const patches = [[219, 158, 128], [198, 134, 100], [141, 85, 62], [51, 89, 191]];
    const px = new Uint8Array(4 * 4 * 4);
    patches.forEach((c, i) => { for (let j = 0; j < 4; j++) px.set([...c, 255], (i * 4 + j) * 4); });
    const tex = H.tex(4, 4, px);
    const out = H.run(look, { look: 'teal-orange-pro', intensity: 1 }, tex, 4, 4, { override: { uGrain: 0 } });
    const dE = patches.map((c, i) => deltaE(c.map((x) => x / 255), [0, 1, 2].map((k) => out[i * 16 + k] / 255)));
    const skin = Math.max(dE[0], dE[1], dE[2]);
    assert(skin < 3, `skin ΔE ${dE.slice(0, 3).map((x) => x.toFixed(2)).join(', ')}`);
    assert(dE[3] > 8, `blue ΔE only ${dE[3].toFixed(2)}`);
    return `skin ΔE ${dE.slice(0, 3).map((x) => x.toFixed(2)).join(' / ')}, blue ΔE ${dE[3].toFixed(1)}`;
  });

  await test('every FX visibly changes the photo at its defaults', () => {
    const out: string[] = [];
    for (const e of EFFECTS) {
      if (['color', 'grade', 'curves', 'curves-lite', 'hsl', 'lut', 'chroma-key'].includes(e.id)) continue; // neutral by default / no green in the photo
      const p = e.id === 'zoom-punch' ? { times: [0.98] } : {};
      // The photo has no specular highlights, so halation is checked on the test card (white ramp).
      const d = e.id === 'halation' ? diff(H.run(e, p, cardTex, CW, CH, { t: 1 }), card) : diff(H.run(e, p, photoTex, PW, PH, { t: 1 }), photo);
      assert(d.mean > 0.3, `${e.id} barely changes the image (mean ${d.mean.toFixed(2)})`);
      out.push(`${e.id} ${d.mean.toFixed(1)}`);
    }
    return out.join(', ');
  });

  await test('grain is deterministic per frame and animates between frames', () => {
    const g = EFFECTS.find((x) => x.id === 'grain')!;
    const a = H.run(g, {}, photoTex, PW, PH, { t: 1 }), b = H.run(g, {}, photoTex, PW, PH, { t: 1 }), c = H.run(g, {}, photoTex, PW, PH, { t: 1.5 });
    assert(hashPixels(a) === hashPixels(b), 'same frame differs');
    assert(diff(a, c).mean > 0.5, 'grain does not change between frames');
  });

  await test('chroma key removes a green screen and keeps skin', () => {
    const k = EFFECTS.find((x) => x.id === 'chroma-key')!;
    const px = new Uint8Array(2 * 1 * 4);
    px.set([0, 177, 64, 255], 0); px.set([219, 158, 128, 255], 4);
    const out = H.run(k, {}, H.tex(2, 1, px), 2, 1);
    assert(out[3] < 10, `green alpha ${out[3]}`);
    assert(out[7] > 245, `skin alpha ${out[7]}`);
  });

  // ---------------------------------------------------------------- elements
  await test('elements draw non-empty pixels at t=1 and are deterministic', () => {
    const W = 540, Hh = 960, info: string[] = [];
    for (const el of ELEMENTS) {
      const a = drawElement(el, 1, {}, W, Hh).getContext('2d')!.getImageData(0, 0, W, Hh).data;
      let n = 0;
      for (let i = 3; i < a.length; i += 4) if (a[i] > 8) n++;
      assert(n > 200, `${el.id} drew only ${n} px`);
      const b = drawElement(el, 1, {}, W, Hh).getContext('2d')!.getImageData(0, 0, W, Hh).data;
      assert(hashPixels(a) === hashPixels(b), `${el.id} is not deterministic`);
      // Robustness: garbage props must not throw.
      drawElement(el, 0, { text: 42, items: 'a\nb', x: 'oops', scale: NaN, duration: 2 }, 108, 192);
      drawElement(el, 1e4, {}, 108, 192);
      info.push(`${el.id}:${(100 * n / (W * Hh)).toFixed(1)}%`);
    }
    return info.join(' ');
  });

  await test('golden PNGs: counter, lowerthird, ticker (t=1 s) match test/golden', async () => {
    const out: string[] = [];
    for (const id of ['counter', 'lowerthird', 'ticker']) {
      const el = ELEMENTS.find((e) => e.id === id)!;
      const cv = drawElement(el, 1, {}, 540, 960);
      const now = cv.getContext('2d')!.getImageData(0, 0, 540, 960).data;
      const res = await fetch(new URL(`../golden/${id}.png`, import.meta.url).href);
      const isPng = res.ok && (res.headers.get('content-type') ?? '').includes('png');
      if (!isPng) { out.push(`${id}: created ${await save(`golden/${id}.png`, cv)}`); continue; }
      const gold = await createImageBitmap(await res.blob());
      const g = new OffscreenCanvas(540, 960).getContext('2d')!;
      g.drawImage(gold, 0, 0);
      const ref = g.getImageData(0, 0, 540, 960).data;
      let bad = 0;
      for (let i = 0; i < now.length; i += 4) if (Math.abs(now[i] - ref[i]) + Math.abs(now[i + 1] - ref[i + 1]) + Math.abs(now[i + 2] - ref[i + 2]) + Math.abs(now[i + 3] - ref[i + 3]) > 24) bad++;
      const frac = bad / (540 * 960);
      assert(frac < 0.003, `${id}: ${(frac * 100).toFixed(2)}% pixels differ from golden`);
      out.push(`${id}: ${(frac * 100).toFixed(3)}% diff`);
    }
    return out.join('; ');
  });

  // ---------------------------------------------------------------- contact sheets
  await test('contact sheet: 39 looks on a test photo', async () => {
    const look = EFFECTS.find((x) => x.id === 'look')!;
    const TW = 180, TH = 320, cols = 8, rows = 5;
    const sheet = new OffscreenCanvas(TW * cols, TH * rows);
    const g = sheet.getContext('2d')!;
    g.fillStyle = '#111'; g.fillRect(0, 0, sheet.width, sheet.height);
    const tiles: [string, string, Uint8Array][] = [['original', 'asli', new Uint8Array(photo)]];
    for (const l of LOOKS) tiles.push([l.name, l.hi, H.run(look, { look: l.id, intensity: 1 }, photoTex, PW, PH, { t: 1 })]);
    tiles.forEach(([a, b, px], i) => {
      const x = (i % cols) * TW, y = Math.floor(i / cols) * TH;
      g.drawImage(toCanvas(px, PW, PH), x, y, TW, TH);
      label(g, x, y + TH - 40, TW, a, b);
    });
    return save('looks-contact-sheet.png', sheet);
  });

  await test('contact sheet: colour + FX at defaults on a test photo', async () => {
    const TW = 180, TH = 320, cols = 8;
    const items: [string, Record<string, unknown>][] = [
      ['color', { exposure: 0.3, contrast: 0.25, temperature: 0.3, vibrance: 0.4 }],
      ['curves', { master: [[0, 0.05], [0.25, 0.18], [0.75, 0.85], [1, 0.97]] }],
      ['curves-lite', { blue: [0.08, 0.28, 0.5, 0.7, 0.92] }],
      ['hsl', { blueSat: 0.6, blueHue: -0.4, greenSat: -0.6 }],
      ['log-to-709', {}], ['lut', { lut: 'look:cinestill-800t' }],
      ...EFFECTS.filter((e) => !['color', 'grade', 'curves', 'curves-lite', 'hsl', 'log-to-709', 'lut', 'look', 'gaussian-blur'].includes(e.id))
        .map((e) => [e.id, e.id === 'zoom-punch' ? { times: [0.98] } : {}] as [string, Record<string, unknown>]),
    ];
    const rows = Math.ceil((items.length + 1) / cols);
    const sheet = new OffscreenCanvas(TW * cols, TH * rows);
    const g = sheet.getContext('2d')!;
    g.fillStyle = '#111'; g.fillRect(0, 0, sheet.width, sheet.height);
    g.drawImage(toCanvas(photo, PW, PH), 0, 0, TW, TH); label(g, 0, TH - 24, TW, 'original');
    items.forEach(([id, p], i) => {
      const e = EFFECTS.find((x) => x.id === id)!;
      const x = ((i + 1) % cols) * TW, y = Math.floor((i + 1) / cols) * TH;
      // Checkerboard under keyed / transparent results.
      for (let cy = 0; cy < TH; cy += 16) for (let cx = 0; cx < TW; cx += 16) { g.fillStyle = ((cx + cy) / 16) % 2 ? '#444' : '#666'; g.fillRect(x + cx, y + cy, Math.min(16, TW - cx), Math.min(16, TH - cy)); }
      g.drawImage(toCanvas(H.run(e, p, photoTex, PW, PH, { t: 1 }), PW, PH), x, y, TW, TH);
      label(g, x, y + TH - 40, TW, e.name, e.hi);
    });
    return save('fx-contact-sheet.png', sheet);
  });

  await test('contact sheet: 24 elements at t = 1 s', async () => {
    const TW = 270, TH = 480, cols = 6, rows = 4;
    const sheet = new OffscreenCanvas(TW * cols, TH * rows);
    const g = sheet.getContext('2d')!;
    const bg = toCanvas(photo, PW, PH);
    ELEMENTS.forEach((el, i) => {
      const x = (i % cols) * TW, y = Math.floor(i / cols) * TH;
      g.save(); g.filter = 'brightness(0.55) saturate(0.8)'; g.drawImage(bg, x, y, TW, TH); g.restore();
      g.drawImage(drawElement(el, 1, {}, 540, 960), x, y, TW, TH);
      g.strokeStyle = '#000'; g.strokeRect(x + 0.5, y + 0.5, TW - 1, TH - 1);
      label(g, x, y, TW, `${el.id} · ${el.name}`, el.hi);
    });
    return save('elements-t1-contact-sheet.png', sheet);
  });

  await test('contact sheet: 24 elements at t = 2.5 s (settled)', async () => {
    const TW = 270, TH = 480, cols = 6, rows = 4;
    const sheet = new OffscreenCanvas(TW * cols, TH * rows);
    const g = sheet.getContext('2d')!;
    const bg = toCanvas(photo, PW, PH);
    ELEMENTS.forEach((el, i) => {
      const x = (i % cols) * TW, y = Math.floor(i / cols) * TH;
      g.save(); g.filter = 'brightness(0.55) saturate(0.8)'; g.drawImage(bg, x, y, TW, TH); g.restore();
      g.drawImage(drawElement(el, 2.5, {}, 540, 960), x, y, TW, TH);
      label(g, x, y, TW, `${el.id} · ${el.name}`, el.hi);
    });
    return save('elements-t2.5-contact-sheet.png', sheet);
  });

  void gl; void lookUniforms;
}

main().catch((e) => window.__results.push({ name: 'harness', ok: false, ms: 0, error: String(e?.stack ?? e) })).finally(() => { window.__done = true; });
