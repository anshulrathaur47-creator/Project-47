// Standalone WebGL2 harness for @s47/transitions (no dependency on @s47/render).
// Renders two patterned frames through every transition shader and reports:
//  - compile/link status and which schema uniforms are active,
//  - mean abs diff vs the from-frame at p=0 and vs the to-frame at p=1,
//  - CPU reference vs GPU agreement for the CPU-mirrored transitions,
//  - determinism (same frame twice is bit-identical; glitch differs across seeds),
//  - measured onset/peak of each transition SFX (decoded OGG) vs SFX_TIMING,
//  - a contact sheet PNG (each transition at p = 0.25 / 0.5 / 0.75) as a data URL.
import {
  TRANSITIONS, TRANSITION_VERTEX_SHADER, transitionUniforms, cpuTransition, CPU_TRANSITIONS, SFX_TIMING,
  type TransitionDef, type UniformValue,
} from '../../src/index.ts';

export interface HarnessResult {
  ok: boolean;
  errors: string[];
  renderer: string;
  shaders: { id: string; compiled: boolean; log: string; inactive: string[]; d0: number; d1: number; mid: number; ms: number }[];
  cpu: { id: string; p: number; maxDiff: number }[];
  determinism: { identical: boolean; glitchSeedsDiffer: boolean };
  sfx: { id: string; onset: number; peak: number; expectOnset: number; expectPeak: number }[];
  sheet: string;
}

const W = 216, H = 384; // 9:16 test size (pxScale = 0.2)
const log = (s: string) => { const el = document.getElementById('log'); if (el) el.textContent += `\n${s}`; };

/** A labelled, patterned 9:16 frame so motion, scale and colour changes are all visible. */
function pattern(kind: 'from' | 'to', w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, w, h);
  if (kind === 'from') { grad.addColorStop(0, '#ff7a1a'); grad.addColorStop(1, '#c2185b'); }
  else { grad.addColorStop(0, '#00bfa6'); grad.addColorStop(1, '#283593'); }
  g.fillStyle = grad; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = Math.max(1, w / 180);
  const step = w / 6;
  if (kind === 'from') {
    for (let x = step; x < w; x += step) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    for (let y = step; y < h; y += step) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  } else {
    for (let x = -h; x < w; x += step * 0.7) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + h, 0); g.stroke(); }
    g.fillStyle = 'rgba(255,235,59,0.9)'; g.beginPath(); g.arc(w * 0.5, h * 0.62, w * 0.22, 0, Math.PI * 2); g.fill();
  }
  g.fillStyle = '#fff'; g.font = `900 ${Math.round(w * 0.42)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(kind === 'from' ? 'A' : 'B', w / 2, h * 0.34);
  g.fillStyle = '#000'; g.fillRect(0, h - h * 0.06, w, h * 0.06);
  g.fillStyle = '#fff'; g.font = `700 ${Math.round(w * 0.07)}px sans-serif`;
  g.fillText(kind === 'from' ? 'outgoing' : 'incoming', w / 2, h - h * 0.03);
  return c;
}

function compile(gl: WebGL2RenderingContext, type: number, src: string): { sh: WebGLShader; ok: boolean; log: string } {
  const sh = gl.createShader(type)!; gl.shaderSource(sh, src); gl.compileShader(sh);
  return { sh, ok: !!gl.getShaderParameter(sh, gl.COMPILE_STATUS), log: gl.getShaderInfoLog(sh) ?? '' };
}

class Gl {
  gl: WebGL2RenderingContext;
  vs: WebGLShader;
  texFrom!: WebGLTexture; texTo!: WebGLTexture;
  fbo: WebGLFramebuffer; target: WebGLTexture;
  vao: WebGLVertexArrayObject;
  constructor(public w: number, public h: number) {
    const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
    const gl = canvas.getContext('webgl2', { premultipliedAlpha: true, antialias: false });
    if (!gl) throw new Error('WebGL2 unavailable');
    this.gl = gl;
    const v = compile(gl, gl.VERTEX_SHADER, TRANSITION_VERTEX_SHADER);
    if (!v.ok) throw new Error(`vertex shader: ${v.log}`);
    this.vs = v.sh;
    this.vao = gl.createVertexArray()!;
    this.target = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, this.target);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
    this.fbo = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.target, 0);
  }
  upload(src: HTMLCanvasElement): WebGLTexture {
    const gl = this.gl; const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);              // vUv origin bottom-left = image bottom
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  program(fs: string): { prog: WebGLProgram | null; ok: boolean; log: string } {
    const gl = this.gl;
    const f = compile(gl, gl.FRAGMENT_SHADER, fs);
    if (!f.ok) return { prog: null, ok: false, log: f.log };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, this.vs); gl.attachShader(prog, f.sh); gl.linkProgram(prog);
    const ok = !!gl.getProgramParameter(prog, gl.LINK_STATUS);
    return { prog: ok ? prog : null, ok, log: ok ? '' : gl.getProgramInfoLog(prog) ?? '' };
  }
  draw(prog: WebGLProgram, uniforms: Record<string, UniformValue>): Uint8Array {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.viewport(0, 0, this.w, this.h);
    gl.useProgram(prog);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.texFrom);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.texTo);
    const set = (n: string, u: UniformValue) => {
      const loc = gl.getUniformLocation(prog, n); if (!loc) return;
      const v = u.value;
      if (u.type === 'int') gl.uniform1i(loc, v as number);
      else if (u.type === 'float') gl.uniform1f(loc, v as number);
      else if (u.type === 'vec2') gl.uniform2fv(loc, v as number[]);
      else gl.uniform3fv(loc, v as number[]);
    };
    set('uFrom', { type: 'int', value: 0 }); set('uTo', { type: 'int', value: 1 });
    for (const [n, u] of Object.entries(uniforms)) set(n, u);
    gl.bindVertexArray(this.vao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const px = new Uint8Array(this.w * this.h * 4);
    gl.readPixels(0, 0, this.w, this.h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    return px;
  }
}

const meanAbs = (a: Uint8Array, b: Uint8Array) => { let s = 0; for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]); return s / a.length / 255; };

/** Copy pixels (bottom-up rows from readPixels) into a 2D context at (x, y), flipped upright. */
function blit(g: CanvasRenderingContext2D, px: Uint8Array, w: number, h: number, x: number, y: number) {
  const img = new ImageData(w, h);
  for (let r = 0; r < h; r++) img.data.set(px.subarray((h - 1 - r) * w * 4, (h - r) * w * 4), r * w * 4);
  g.putImageData(img, x, y);
}

/** RMS envelope (10 ms) of an AudioBuffer: onset = first window above 10% of max, peak = loudest window. */
function envelope(buf: AudioBuffer): { onset: number; peak: number } {
  const win = Math.round(buf.sampleRate * 0.01);
  const ch = Array.from({ length: buf.numberOfChannels }, (_, i) => buf.getChannelData(i));
  const rms: number[] = [];
  for (let s = 0; s + win <= buf.length; s += win) {
    let acc = 0;
    for (const d of ch) for (let i = s; i < s + win; i++) acc += d[i] * d[i];
    rms.push(Math.sqrt(acc / (win * ch.length)));
  }
  const max = Math.max(...rms);
  const peakI = rms.indexOf(max);
  const onsetI = rms.findIndex((v) => v >= max * 0.1);
  return { onset: onsetI * 0.01, peak: peakI * 0.01 + 0.005 };
}

async function run(sfxBase: string): Promise<HarnessResult> {
  const errors: string[] = [];
  const G = new Gl(W, H);
  const gl = G.gl;
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  const renderer = String(dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
  G.texFrom = G.upload(pattern('from', W, H));
  G.texTo = G.upload(pattern('to', W, H));

  // reference frames: a pass-through of each texture
  const copy = (name: string) => G.program(`#version 300 es\nprecision highp float; in vec2 vUv; out vec4 outColor; uniform sampler2D ${name}; void main(){ outColor = textureLod(${name}, vUv, 0.0); }`).prog!;
  const refFrom = G.draw(copy('uFrom'), {});
  const refTo = G.draw(copy('uTo'), {});

  // contact sheet: 2 transitions per row, each = 3 cells (0.25 / 0.5 / 0.75), label strip above
  const CW = W, CH = H, LABEL = 22, GAP = 8, PER_ROW = 2;
  const rows = Math.ceil(TRANSITIONS.length / PER_ROW);
  const sheetW = PER_ROW * (3 * CW + 2 * 2) + (PER_ROW + 1) * GAP + 0;
  const sheet = document.createElement('canvas'); sheet.width = sheetW; sheet.height = 40 + rows * (CH + LABEL + GAP) + GAP;
  const sg = sheet.getContext('2d')!;
  sg.fillStyle = '#121214'; sg.fillRect(0, 0, sheet.width, sheet.height);
  sg.fillStyle = '#fff'; sg.font = '700 16px sans-serif'; sg.textBaseline = 'middle';
  sg.fillText('@s47/transitions: 14 v1 transitions at p = 0.25 / 0.50 / 0.75 (WebGL2)', GAP, 20);
  const cell = document.createElement('canvas'); cell.width = W; cell.height = H;
  const cg = cell.getContext('2d')!;

  const shaders: HarnessResult['shaders'] = [];
  const progs = new Map<string, WebGLProgram>();
  TRANSITIONS.forEach((t: TransitionDef, idx) => {
    const r = G.program(t.shader);
    const entry = { id: t.id, compiled: r.ok, log: r.log, inactive: [] as string[], d0: NaN, d1: NaN, mid: NaN, ms: 0 };
    shaders.push(entry);
    if (!r.ok || !r.prog) { errors.push(`${t.id}: compile/link failed: ${r.log}`); return; }
    progs.set(t.id, r.prog);
    for (const u of t.uniforms) if (!gl.getUniformLocation(r.prog, u.name)) entry.inactive.push(u.name);
    if (entry.inactive.length) errors.push(`${t.id}: schema uniforms not used by the shader: ${entry.inactive.join(', ')}`);
    const uni = (p: number) => transitionUniforms(t, { clipId: 'clipB' }, p, W, H);
    const t0 = performance.now();
    const a = G.draw(r.prog, uni(0)), b = G.draw(r.prog, uni(1));
    entry.d0 = meanAbs(a, refFrom); entry.d1 = meanAbs(b, refTo);
    const limit = 0.01;
    if (!(entry.d0 < limit)) errors.push(`${t.id}: p=0 differs from the from-frame by ${(entry.d0 * 100).toFixed(2)}%`);
    if (!(entry.d1 < limit)) errors.push(`${t.id}: p=1 differs from the to-frame by ${(entry.d1 * 100).toFixed(2)}%`);
    if (t.id === 'flash-white' || t.id === 'dip-black') {
      // must equal the endpoints (bit-exact up to 1/255 rounding)
      let m0 = 0, m1 = 0; for (let i = 0; i < a.length; i++) { m0 = Math.max(m0, Math.abs(a[i] - refFrom[i])); m1 = Math.max(m1, Math.abs(b[i] - refTo[i])); }
      if (m0 > 1 || m1 > 1) errors.push(`${t.id}: endpoints not exact (max ${m0}, ${m1})`);
    }
    // mid-transition must actually change something (not stuck on either frame)
    const half = G.draw(r.prog, uni(0.5));
    entry.mid = Math.min(meanAbs(half, refFrom), meanAbs(half, refTo));
    if (!(entry.mid > 0.02)) errors.push(`${t.id}: p=0.5 is (almost) identical to an endpoint (${(entry.mid * 100).toFixed(2)}%)`);
    const row = Math.floor(idx / PER_ROW), col = idx % PER_ROW;
    const x0 = GAP + col * (3 * CW + 4 + GAP), y0 = 40 + row * (CH + LABEL + GAP);
    sg.fillStyle = '#ffd400'; sg.font = '700 13px sans-serif';
    sg.fillText(`${t.id}  (${t.defaultDuration}s${t.sfx.length ? `, sfx: ${t.sfx.join(' + ')}` : ''})`, x0, y0 + LABEL / 2);
    [0.25, 0.5, 0.75].forEach((p, k) => {
      const px = k === 1 ? half : G.draw(r.prog!, uni(p));
      blit(cg, px, W, H, 0, 0);
      sg.drawImage(cell, x0 + k * (CW + 2), y0 + LABEL, CW, CH);
    });
    entry.ms = Math.round((performance.now() - t0) * 10) / 10;
  });

  // CPU reference vs GPU
  const cpu: HarnessResult['cpu'] = [];
  const toU8 = (px: Uint8Array) => px; // readPixels are bottom-up like the textures, so they line up
  for (const id of CPU_TRANSITIONS) {
    const prog = progs.get(id); if (!prog) continue;
    const t = TRANSITIONS.find((x) => x.id === id)!;
    const variants: Record<string, unknown>[] = id === 'crossfade' ? [{}, { mode: 'linear' }, { mode: 'linear-light' }] : id === 'dip-black' ? [{}, { color: '#3050ff', hold: 0.3 }] : [{}, { intensity: 0.6, color: '#ffe0a0' }];
    for (const params of variants) for (const p of [0.1, 0.3, 0.45, 0.5, 0.62, 0.9]) {
      const gpu = G.draw(prog, transitionUniforms(t, params, p, W, H));
      const ref = cpuTransition(id, toU8(refFrom), toU8(refTo), p, params);
      let m = 0; for (let i = 0; i < gpu.length; i++) m = Math.max(m, Math.abs(gpu[i] / 255 - ref[i]));
      cpu.push({ id: `${id}${Object.keys(params).length ? JSON.stringify(params) : ''}`, p, maxDiff: m });
      if (m > 2.5 / 255) errors.push(`${id} ${JSON.stringify(params)} p=${p}: CPU vs GPU max diff ${(m * 255).toFixed(2)}/255`);
    }
  }

  // determinism
  let identical = true;
  for (const t of TRANSITIONS) {
    const prog = progs.get(t.id); if (!prog) continue;
    const u = transitionUniforms(t, { clipId: 'k' }, 0.43, W, H);
    const a = G.draw(prog, u), b = G.draw(prog, u);
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) { identical = false; errors.push(`${t.id}: not deterministic`); break; }
  }
  const gt = TRANSITIONS.find((x) => x.id === 'glitch')!;
  const g1 = G.draw(progs.get('glitch')!, transitionUniforms(gt, { seed: 1 }, 0.45, W, H));
  const g2 = G.draw(progs.get('glitch')!, transitionUniforms(gt, { seed: 2 }, 0.45, W, H));
  const glitchSeedsDiffer = meanAbs(g1, g2) > 0.005;
  if (!glitchSeedsDiffer) errors.push('glitch: different seeds give the same pattern');

  // regression: opaque inputs must give an opaque frame (no transparent gap / dark blur fringe at the frame
  // edges). cube-flip and swipe-up deliberately reveal what is under the track around the cube / cards.
  const SEE_THROUGH = new Set(['cube-flip', 'swipe-up']);
  for (const t of TRANSITIONS) {
    const prog = progs.get(t.id); if (!prog || SEE_THROUGH.has(t.id)) continue;
    for (const variant of [{}, { direction: 'right' }, { direction: 'up' }, { direction: 'down' }]) {
      if ('direction' in variant && !t.uniforms.some((u) => u.param === 'direction')) continue;
      for (const p of [0.1, 0.25, 0.4, 0.5, 0.6, 0.75, 0.9]) {
        const px = G.draw(prog, transitionUniforms(t, { clipId: 'k', ...variant }, p, W, H));
        let minA = 255, lowA = 0;
        for (let i = 3; i < px.length; i += 4) { if (px[i] < minA) minA = px[i]; if (px[i] < 250) lowA++; }
        if (minA < 250) { errors.push(`${t.id} ${JSON.stringify(variant)} p=${p}: not opaque (min alpha ${minA}, ${lowA} px)`); break; }
      }
    }
  }

  // regression: swipe-up with no shrink/dim/blur must not darken the card interior (rounded-rect SDF sign)
  {
    const st = TRANSITIONS.find((x) => x.id === 'swipe-up')!;
    const px = G.draw(progs.get('swipe-up')!, transitionUniforms(st, { scale: 0, dim: 0, blur: 0 }, 0.1, W, H));
    let s = 0, n = 0;
    for (let y = Math.round(H * 0.2); y < Math.round(H * 0.8); y++) for (let x = Math.round(W * 0.2); x < Math.round(W * 0.8); x++) {
      const i = (y * W + x) * 4; for (let c = 0; c < 3; c++) { s += Math.abs(px[i + c] - refFrom[i + c]); n++; }
    }
    const d = s / n / 255;
    if (d > 0.01) errors.push(`swipe-up: card interior differs from the outgoing frame by ${(d * 100).toFixed(2)}% at p=0.1`);
  }

  // SFX timing: decode the bundled OGGs and measure onset / peak
  const sfx: HarnessResult['sfx'] = [];
  const ids = [...new Set(TRANSITIONS.flatMap((t) => t.sfx))];
  const ac = new OfflineAudioContext(1, 1, 48000);
  for (const id of ids) {
    try {
      const res = await fetch(`${sfxBase}/${id}.ogg`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const buf = await ac.decodeAudioData(await res.arrayBuffer());
      const m = envelope(buf);
      const exp = SFX_TIMING[id];
      sfx.push({ id, onset: m.onset, peak: m.peak, expectOnset: exp.onset, expectPeak: exp.peak });
      if (Math.abs(m.peak - exp.peak) > 0.03) errors.push(`sfx ${id}: measured peak ${m.peak.toFixed(3)}s, SFX_TIMING says ${exp.peak}s`);
    } catch (e) { errors.push(`sfx ${id}: ${(e as Error).message}`); }
  }

  return { ok: errors.length === 0, errors, renderer, shaders, cpu, determinism: { identical, glitchSeedsDiffer }, sfx, sheet: sheet.toDataURL('image/png') };
}

declare global { interface Window { __result?: HarnessResult; __error?: string } }
const sfxBase = new URLSearchParams(location.search).get('sfx') ?? '/sfx';
run(sfxBase).then((r) => { window.__result = r; log(r.ok ? 'OK' : r.errors.join('\n')); }, (e) => { window.__error = String(e?.stack ?? e); log(window.__error); });
