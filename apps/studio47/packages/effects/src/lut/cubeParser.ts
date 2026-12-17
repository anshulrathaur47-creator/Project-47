// Adobe/Resolve `.cube` LUT parsing, writing, sampling and conversion.
// Spec: "Cube LUT Specification 1.0" (Adobe), plus the common Resolve variants
// (LUT_1D_INPUT_RANGE / LUT_3D_INPUT_RANGE, comments after data, Windows line ends).

export type Rgb = [number, number, number];

export interface CubeLut {
  title: string;
  kind: '1d' | '3d';
  /** Entries per axis (3D) or total entries (1D). */
  size: number;
  /**
   * RGB floats. 3D: size³ entries, RED fastest, then green, then blue (the .cube order, which is
   * also x-fastest texture order: texel (r, g, b) = index r + g·N + b·N²). 1D: size entries.
   */
  data: Float32Array;
  domainMin: Rgb;
  domainMax: Rgb;
}

export class CubeParseError extends Error {
  readonly line?: number;
  constructor(message: string, line?: number) { super(line ? `.cube line ${line}: ${message}` : `.cube: ${message}`); this.name = 'CubeParseError'; this.line = line; }
}

/** Largest axis size accepted (65 is the common max; 129 would be 6.5 MB of floats). */
export const MAX_3D_SIZE = 129;
export const MAX_1D_SIZE = 65536;

const triple = (parts: string[], line: number): Rgb => {
  if (parts.length < 3) throw new CubeParseError('expected 3 numbers', line);
  const v = parts.slice(0, 3).map(Number);
  if (!v.every(Number.isFinite)) throw new CubeParseError(`not a number: ${parts.slice(0, 3).join(' ')}`, line);
  return [v[0], v[1], v[2]];
};

/**
 * Parse `.cube` text. Throws {@link CubeParseError} with the line number on malformed input
 * (missing size, wrong entry count, non-numeric data, both 1D and 3D sizes, bad domain).
 */
export function parseCube(text: string): CubeLut {
  let title = '', size1 = 0, size3 = 0;
  let dmin: Rgb = [0, 0, 0], dmax: Rgb = [1, 1, 1];
  const rows: number[] = [];
  const lines = text.replace(/^﻿/, '').split(/\r\n|\r|\n/);
  let dataStarted = false;
  for (let i = 0; i < lines.length; i++) {
    const ln = i + 1;
    let s = lines[i];
    const hash = s.indexOf('#');
    if (hash >= 0) s = s.slice(0, hash);
    s = s.trim();
    if (!s) continue;
    const parts = s.split(/\s+/);
    const kw = parts[0].toUpperCase();
    if (/^[A-Z_]/.test(kw)) {
      if (dataStarted && kw !== 'TITLE') throw new CubeParseError(`keyword ${parts[0]} after table data`, ln);
      switch (kw) {
        case 'TITLE': { const m = /"([^"]*)"/.exec(s); title = m ? m[1] : parts.slice(1).join(' '); break; }
        case 'LUT_1D_SIZE': size1 = parseInt(parts[1], 10); if (!(size1 >= 2 && size1 <= MAX_1D_SIZE)) throw new CubeParseError(`bad LUT_1D_SIZE ${parts[1]}`, ln); break;
        case 'LUT_3D_SIZE': size3 = parseInt(parts[1], 10); if (!(size3 >= 2 && size3 <= MAX_3D_SIZE)) throw new CubeParseError(`bad LUT_3D_SIZE ${parts[1]}`, ln); break;
        case 'DOMAIN_MIN': dmin = triple(parts.slice(1), ln); break;
        case 'DOMAIN_MAX': dmax = triple(parts.slice(1), ln); break;
        case 'LUT_1D_INPUT_RANGE': case 'LUT_3D_INPUT_RANGE': {
          const a = Number(parts[1]), b = Number(parts[2]);
          if (!Number.isFinite(a) || !Number.isFinite(b)) throw new CubeParseError(`bad ${parts[0]}`, ln);
          dmin = [a, a, a]; dmax = [b, b, b]; break;
        }
        default: break; // unknown keywords (e.g. LUT_IN_VIDEO_RANGE) are ignored per spec
      }
      continue;
    }
    dataStarted = true;
    const t = triple(parts, ln);
    rows.push(t[0], t[1], t[2]);
  }
  if (size1 && size3) throw new CubeParseError('file declares both LUT_1D_SIZE and LUT_3D_SIZE');
  if (!size1 && !size3) throw new CubeParseError('missing LUT_3D_SIZE or LUT_1D_SIZE');
  for (let k = 0; k < 3; k++) if (!(dmax[k] > dmin[k])) throw new CubeParseError('DOMAIN_MAX must be greater than DOMAIN_MIN');
  const kind = size3 ? '3d' : '1d';
  const size = size3 || size1;
  const expected = kind === '3d' ? size ** 3 : size;
  if (rows.length / 3 !== expected) throw new CubeParseError(`expected ${expected} entries, found ${rows.length / 3}`);
  return { title, kind, size, data: Float32Array.from(rows), domainMin: dmin, domainMax: dmax };
}

/** Write a LUT as `.cube` text (fixed decimals, LF line ends). */
export function serializeCube(lut: CubeLut, decimals = 6): string {
  const head = [`TITLE "${lut.title.replace(/"/g, "'")}"`, lut.kind === '3d' ? `LUT_3D_SIZE ${lut.size}` : `LUT_1D_SIZE ${lut.size}`,
    `DOMAIN_MIN ${lut.domainMin.join(' ')}`, `DOMAIN_MAX ${lut.domainMax.join(' ')}`];
  const out: string[] = head;
  for (let i = 0; i < lut.data.length; i += 3) out.push(`${lut.data[i].toFixed(decimals)} ${lut.data[i + 1].toFixed(decimals)} ${lut.data[i + 2].toFixed(decimals)}`);
  return out.join('\n') + '\n';
}

/** An identity LUT (output = input) of the given size. */
export function identityCube(size = 33, kind: '1d' | '3d' = '3d', title = 'Identity'): CubeLut {
  return buildCube(size, (r, g, b) => [r, g, b], kind, title);
}

/** Build a 3D (or 1D) LUT by evaluating `fn` on the lattice (domain 0..1). */
export function buildCube(size: number, fn: (r: number, g: number, b: number) => readonly number[], kind: '1d' | '3d' = '3d', title = ''): CubeLut {
  const n = kind === '3d' ? size ** 3 : size;
  const data = new Float32Array(n * 3);
  const d = size - 1;
  if (kind === '1d') {
    for (let i = 0; i < size; i++) { const o = fn(i / d, i / d, i / d); data[i * 3] = o[0]; data[i * 3 + 1] = o[1]; data[i * 3 + 2] = o[2]; }
  } else {
    let i = 0;
    for (let b = 0; b < size; b++) for (let g = 0; g < size; g++) for (let r = 0; r < size; r++, i += 3) {
      const o = fn(r / d, g / d, b / d); data[i] = o[0]; data[i + 1] = o[1]; data[i + 2] = o[2];
    }
  }
  return { title, kind, size, data, domainMin: [0, 0, 0], domainMax: [1, 1, 1] };
}

const norm = (lut: CubeLut, c: readonly number[], k: number) =>
  Math.min(1, Math.max(0, (c[k] - lut.domainMin[k]) / (lut.domainMax[k] - lut.domainMin[k])));

/** Apply a LUT to one colour on the CPU (trilinear for 3D, linear per channel for 1D). */
export function sampleCube(lut: CubeLut, c: readonly number[]): Rgb {
  const N = lut.size, d = N - 1, D = lut.data;
  if (lut.kind === '1d') {
    const out: Rgb = [0, 0, 0];
    for (let k = 0; k < 3; k++) {
      const x = norm(lut, c, k) * d, i = Math.min(Math.floor(x), d - 1), f = x - i;
      out[k] = D[i * 3 + k] * (1 - f) + D[(i + 1) * 3 + k] * f;
    }
    return out;
  }
  const p = [0, 1, 2].map((k) => norm(lut, c, k) * d);
  const i0 = p.map((x) => Math.min(Math.floor(x), d - 1));
  const f = p.map((x, k) => x - i0[k]);
  const at = (r: number, g: number, b: number, k: number) => D[((b * N + g) * N + r) * 3 + k];
  const out: Rgb = [0, 0, 0];
  for (let k = 0; k < 3; k++) {
    let v = 0;
    for (let dz = 0; dz < 2; dz++) for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) {
      const w = (dx ? f[0] : 1 - f[0]) * (dy ? f[1] : 1 - f[1]) * (dz ? f[2] : 1 - f[2]);
      if (w) v += w * at(i0[0] + dx, i0[1] + dy, i0[2] + dz, k);
    }
    out[k] = v;
  }
  return out;
}

/** Convert any LUT to a 3D LUT of `size` with domain 0..1 (1D LUTs become per-channel 3D tables). */
export function cubeTo3D(lut: CubeLut, size = 33): CubeLut {
  if (lut.kind === '3d' && lut.size === size && lut.domainMin.every((v) => v === 0) && lut.domainMax.every((v) => v === 1)) return lut;
  const scale = (k: number, x: number) => lut.domainMin[k] + x * (lut.domainMax[k] - lut.domainMin[k]);
  return buildCube(size, (r, g, b) => sampleCube(lut, [scale(0, r), scale(1, g), scale(2, b)]), '3d', lut.title);
}
