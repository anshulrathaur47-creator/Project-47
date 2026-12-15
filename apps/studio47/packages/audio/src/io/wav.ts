// Tiny RIFF/WAVE reader and writer: PCM 8/16/24/32-bit integer and 32/64-bit float,
// WAVE_FORMAT_EXTENSIBLE, any channel count. Used for fixtures, the worker decode fallback
// (no decodeAudioData in workers) and debug exports.
import type { PcmAudio } from '../types.ts';

const tag = (v: DataView, o: number) => String.fromCharCode(v.getUint8(o), v.getUint8(o + 1), v.getUint8(o + 2), v.getUint8(o + 3));

function toView(data: ArrayBuffer | ArrayBufferView): DataView {
  return data instanceof ArrayBuffer ? new DataView(data) : new DataView(data.buffer, data.byteOffset, data.byteLength);
}

/** True when the bytes start with a RIFF/WAVE (or RF64) header. */
export function isWav(data: ArrayBuffer | ArrayBufferView): boolean {
  const v = toView(data);
  if (v.byteLength < 12) return false;
  const riff = tag(v, 0);
  return (riff === 'RIFF' || riff === 'RF64') && tag(v, 8) === 'WAVE';
}

/** Decode a WAV file to planar float PCM. Throws on unsupported encodings. */
export function decodeWav(data: ArrayBuffer | ArrayBufferView): PcmAudio {
  const v = toView(data);
  if (!isWav(v)) throw new Error('decodeWav: not a RIFF/WAVE file');
  let fmt: { format: number; channels: number; rate: number; bits: number; align: number } | null = null;
  let dataOff = -1, dataLen = 0;
  let o = 12;
  while (o + 8 <= v.byteLength) {
    const id = tag(v, o), size = v.getUint32(o + 4, true);
    const body = o + 8;
    if (id === 'fmt ') {
      let format = v.getUint16(body, true);
      const channels = v.getUint16(body + 2, true), rate = v.getUint32(body + 4, true);
      const align = v.getUint16(body + 12, true), bits = v.getUint16(body + 14, true);
      if (format === 0xfffe && size >= 40) format = v.getUint16(body + 24, true); // extensible: sub-format GUID
      fmt = { format, channels, rate, bits, align };
    } else if (id === 'data') {
      dataOff = body;
      dataLen = Math.min(size === 0xffffffff ? v.byteLength - body : size, v.byteLength - body);
      break;
    }
    o = body + size + (size & 1);
  }
  if (!fmt) throw new Error('decodeWav: missing fmt chunk');
  if (dataOff < 0) throw new Error('decodeWav: missing data chunk');
  const { format, channels: nch, rate, bits } = fmt;
  const bps = bits / 8;
  const frames = Math.floor(dataLen / (bps * nch));
  const channels = Array.from({ length: nch }, () => new Float32Array(frames));
  let p = dataOff;
  const read: () => number =
    format === 3 && bits === 32 ? () => { const x = v.getFloat32(p, true); p += 4; return x; }
    : format === 3 && bits === 64 ? () => { const x = v.getFloat64(p, true); p += 8; return x; }
    : format === 1 && bits === 16 ? () => { const x = v.getInt16(p, true) / 32768; p += 2; return x; }
    : format === 1 && bits === 24 ? () => { const x = ((v.getUint8(p) | (v.getUint8(p + 1) << 8) | (v.getInt8(p + 2) << 16)) / 8388608); p += 3; return x; }
    : format === 1 && bits === 32 ? () => { const x = v.getInt32(p, true) / 2147483648; p += 4; return x; }
    : format === 1 && bits === 8 ? () => { const x = (v.getUint8(p) - 128) / 128; p += 1; return x; }
    : (() => { throw new Error(`decodeWav: unsupported format ${format} / ${bits} bit`); })();
  for (let i = 0; i < frames; i++) for (let c = 0; c < nch; c++) channels[c][i] = read();
  return { sampleRate: rate, channels };
}

/** Encode planar PCM as a WAV file (16-bit integer by default, or 32-bit float). */
export function encodeWav(pcm: PcmAudio, opts: { float?: boolean } = {}): ArrayBuffer {
  const nch = pcm.channels.length, frames = pcm.channels[0]?.length ?? 0;
  const bps = opts.float ? 4 : 2;
  const dataLen = frames * nch * bps;
  const buf = new ArrayBuffer(44 + dataLen);
  const v = new DataView(buf);
  const w = (o: number, s: string) => { for (let i = 0; i < 4; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); v.setUint32(4, 36 + dataLen, true); w(8, 'WAVE');
  w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, opts.float ? 3 : 1, true); v.setUint16(22, nch, true);
  v.setUint32(24, pcm.sampleRate, true); v.setUint32(28, pcm.sampleRate * nch * bps, true); v.setUint16(32, nch * bps, true); v.setUint16(34, bps * 8, true);
  w(36, 'data'); v.setUint32(40, dataLen, true);
  let p = 44;
  for (let i = 0; i < frames; i++) {
    for (let c = 0; c < nch; c++) {
      const x = pcm.channels[c][i];
      if (opts.float) { v.setFloat32(p, x, true); p += 4; }
      else { v.setInt16(p, Math.max(-32768, Math.min(32767, Math.round(x * 32767))), true); p += 2; }
    }
  }
  return buf;
}
