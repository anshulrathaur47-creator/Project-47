/**
 * Value codec for KV caches that live in files (desktop, Android): JSON plus tagged typed arrays,
 * ArrayBuffers, `undefined` inside arrays and non-finite numbers. Binary payloads are base64.
 * IndexedDB (web) stores structured clones directly and does not need this.
 */

type TypedArrayName =
  | 'Uint8Array' | 'Int8Array' | 'Uint8ClampedArray' | 'Uint16Array' | 'Int16Array'
  | 'Uint32Array' | 'Int32Array' | 'Float32Array' | 'Float64Array' | 'BigInt64Array' | 'BigUint64Array';

const CTORS: Record<TypedArrayName, { new (b: ArrayBuffer): ArrayBufferView; BYTES_PER_ELEMENT: number }> = {
  Uint8Array, Int8Array, Uint8ClampedArray, Uint16Array, Int16Array, Uint32Array, Int32Array, Float32Array, Float64Array,
  BigInt64Array, BigUint64Array,
} as unknown as Record<TypedArrayName, { new (b: ArrayBuffer): ArrayBufferView; BYTES_PER_ELEMENT: number }>;

const TAG = '$s47';

/** Uint8Array -> base64 (chunked so large arrays do not overflow the call stack). */
export function toBase64(bytes: Uint8Array): string {
  let bin = '';
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + step) as unknown as number[]);
  return btoa(bin);
}

export function fromBase64(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function encodeNode(v: unknown): unknown {
  if (v === undefined) return { [TAG]: 'u' };
  if (typeof v === 'number') {
    if (Number.isFinite(v)) return v;
    return { [TAG]: 'n', v: String(v) };
  }
  if (typeof v === 'bigint') return { [TAG]: 'bi', v: v.toString() };
  if (v === null || typeof v !== 'object') return v;
  if (v instanceof ArrayBuffer) return { [TAG]: 'ab', b: toBase64(new Uint8Array(v)) };
  if (ArrayBuffer.isView(v) && !(v instanceof DataView)) {
    const name = (v as object).constructor.name as TypedArrayName;
    if (!(name in CTORS)) throw new TypeError(`KV: cannot encode ${name}`);
    return { [TAG]: 'ta', t: name, b: toBase64(new Uint8Array(v.buffer, v.byteOffset, v.byteLength)) };
  }
  if (v instanceof Date) return { [TAG]: 'd', v: v.getTime() };
  if (Array.isArray(v)) return v.map(encodeNode);
  if (typeof Blob !== 'undefined' && v instanceof Blob) throw new TypeError('KV: Blob values are only supported on the web adapter; store bytes instead');
  const out: Record<string, unknown> = {};
  for (const [k, x] of Object.entries(v as Record<string, unknown>)) {
    if (x === undefined || typeof x === 'function') continue;
    out[k] = encodeNode(x);
  }
  return out;
}

function decodeNode(v: unknown): unknown {
  if (v === null || typeof v !== 'object') return v;
  if (Array.isArray(v)) return v.map(decodeNode);
  const o = v as Record<string, unknown>;
  const tag = o[TAG];
  if (typeof tag === 'string') {
    switch (tag) {
      case 'u': return undefined;
      case 'n': return Number(o.v);
      case 'bi': return BigInt(o.v as string);
      case 'd': return new Date(o.v as number);
      case 'ab': { const b = fromBase64(o.b as string); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); }
      case 'ta': {
        const C = CTORS[o.t as TypedArrayName];
        const b = fromBase64(o.b as string);
        const buf = b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
        return new C(buf);
      }
    }
  }
  const out: Record<string, unknown> = {};
  for (const [k, x] of Object.entries(o)) out[k] = decodeNode(x);
  return out;
}

/** Encode any KV value to a JSON string. */
export function encodeValue(v: unknown): string {
  return JSON.stringify(encodeNode(v));
}

/** Decode a string made by {@link encodeValue}. */
export function decodeValue<T = unknown>(s: string): T {
  return decodeNode(JSON.parse(s)) as T;
}

/** 53-bit FNV-1a style hash of a string, as 13 hex chars: stable file names for KV keys. */
export function hashKey(key: string): string {
  let h1 = 0x811c9dc5 | 0, h2 = 0x01000193 ^ 0x5bd1e995;
  for (let i = 0; i < key.length; i++) {
    const c = key.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193);
    h2 = Math.imul(h2 ^ c, 0x5bd1e995);
  }
  const hi = (h2 >>> 0) & 0x1fffff;
  return hi.toString(16).padStart(6, '0') + (h1 >>> 0).toString(16).padStart(8, '0');
}
