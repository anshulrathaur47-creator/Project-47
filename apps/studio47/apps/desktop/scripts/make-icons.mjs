#!/usr/bin/env node
/**
 * Generate the Studio47 app icon with no image libraries:
 * violet -> pink gradient rounded square, white play triangle, white "47".
 * Writes build/icon.png (512 px), build/icon.ico (16..256, PNG-compressed entries) and
 * test-web/icon.png. Pure Node: analytic shapes, 4x4 supersampling, zlib PNG encoder.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Shapes in a 0..1 unit square.
const C1 = [0x7c, 0x3a, 0xed]; // violet
const C2 = [0xec, 0x48, 0x99]; // pink
const RADIUS = 0.22;
const TRI = [[0.36, 0.18], [0.36, 0.56], [0.69, 0.37]];
const STROKE = 0.045;
// "47" as thick polylines.
const DIGITS = [
  [[0.40, 0.64], [0.29, 0.80], [0.47, 0.80]],
  [[0.42, 0.64], [0.42, 0.88]],
  [[0.54, 0.64], [0.72, 0.64], [0.60, 0.88]],
];

function inRoundRect(x, y) {
  const r = RADIUS;
  const qx = Math.max(Math.abs(x - 0.5) - (0.5 - r), 0);
  const qy = Math.max(Math.abs(y - 0.5) - (0.5 - r), 0);
  return qx * qx + qy * qy <= r * r;
}
function inTri(x, y) {
  const [a, b, c] = TRI;
  const s = (p, q) => (x - q[0]) * (p[1] - q[1]) - (p[0] - q[0]) * (y - q[1]);
  const d1 = s(a, b), d2 = s(b, c), d3 = s(c, a);
  return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
}
function segDist(x, y, [ax, ay], [bx, by]) {
  const dx = bx - ax, dy = by - ay;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(x - ax - t * dx, y - ay - t * dy);
}
function inDigits(x, y) {
  for (const line of DIGITS) for (let i = 0; i + 1 < line.length; i++) if (segDist(x, y, line[i], line[i + 1]) <= STROKE) return true;
  return false;
}

function render(size) {
  const px = Buffer.alloc(size * size * 4);
  const ss = 4;
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sj = 0; sj < ss; sj++) {
        for (let si = 0; si < ss; si++) {
          const x = (i + (si + 0.5) / ss) / size;
          const y = (j + (sj + 0.5) / ss) / size;
          if (!inRoundRect(x, y)) continue;
          let col;
          if (inTri(x, y) || inDigits(x, y)) col = [255, 255, 255];
          else {
            const t = Math.min(1, Math.max(0, (x + y) / 2));
            col = C1.map((c, k) => c + (C2[k] - c) * t);
          }
          r += col[0]; g += col[1]; b += col[2]; a += 1;
        }
      }
      const o = (j * size + i) * 4;
      const n = ss * ss;
      if (a) { px[o] = Math.round(r / a); px[o + 1] = Math.round(g / a); px[o + 2] = Math.round(b / a); }
      px[o + 3] = Math.round((a / n) * 255);
    }
  }
  return px;
}

const CRC = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
function crc32(buf) { let c = 0xffffffff; for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(size) {
  const px = render(size);
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) px.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
function ico(sizes) {
  const imgs = sizes.map((s) => ({ s, data: png(s) }));
  const header = Buffer.alloc(6); header.writeUInt16LE(0, 0); header.writeUInt16LE(1, 2); header.writeUInt16LE(imgs.length, 4);
  let offset = 6 + 16 * imgs.length;
  const dir = imgs.map(({ s, data }) => {
    const e = Buffer.alloc(16);
    e[0] = s >= 256 ? 0 : s; e[1] = s >= 256 ? 0 : s; e[2] = 0; e[3] = 0;
    e.writeUInt16LE(1, 4); e.writeUInt16LE(32, 6); e.writeUInt32LE(data.length, 8); e.writeUInt32LE(offset, 12);
    offset += data.length;
    return e;
  });
  return Buffer.concat([header, ...dir, ...imgs.map((i) => i.data)]);
}

fs.mkdirSync(path.join(root, 'build'), { recursive: true });
const big = png(512);
fs.writeFileSync(path.join(root, 'build', 'icon.png'), big);
fs.writeFileSync(path.join(root, 'build', 'icon.ico'), ico([16, 24, 32, 48, 64, 128, 256]));
fs.writeFileSync(path.join(root, 'test-web', 'icon.png'), png(192));
console.log('[icons] build/icon.png (512), build/icon.ico (16-256), test-web/icon.png');
