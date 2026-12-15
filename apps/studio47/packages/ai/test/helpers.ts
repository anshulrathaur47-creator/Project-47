// Test helpers: decode fixture videos with ffmpeg into raw RGB frames (node-side tests only).
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import type { PixelFrame, PixelSampler } from '../src/frames.ts';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
export const FIXTURES = path.join(ROOT, 'fixtures');
export const fixture = (name: string) => path.join(FIXTURES, name);
export const readJson = <T = any>(p: string): T => JSON.parse(fs.readFileSync(p, 'utf8'));

/** Decode every frame of `file` to RGB24 at w x h. */
export function decodeRgb(file: string, w = 160, h = 90): { frames: Uint8Array[]; w: number; h: number } {
  const buf = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-vf', `scale=${w}:${h}:flags=area`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 1 << 30 });
  const size = w * h * 3;
  const frames: Uint8Array[] = [];
  for (let o = 0; o + size <= buf.length; o += size) frames.push(new Uint8Array(buf.buffer, buf.byteOffset + o, size));
  return { frames, w, h };
}

/** PixelSampler over decoded frames (frame shown at t = floor(t·fps)). Counts calls. */
export function rgbSampler(dec: { frames: Uint8Array[]; w: number; h: number }, fps = 30): PixelSampler & { calls: number } {
  const s = (async (t: number): Promise<PixelFrame | null> => {
    s.calls++;
    const i = Math.floor(t * fps + 1e-6);
    if (i < 0 || i >= dec.frames.length) return null;
    return { t, width: dec.w, height: dec.h, channels: 3, data: dec.frames[i] };
  }) as PixelSampler & { calls: number };
  s.calls = 0;
  return s;
}
