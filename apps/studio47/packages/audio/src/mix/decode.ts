// Decoding with a shared LRU cache: project assets (via AudioSourceResolver.assetBlob) and SFX
// (bundled files via sfxUrl / @s47/assets, procedural `synth:<id>[:seed]` refs, or the synth as a
// fallback when a file is missing). Buffers are decoded at the target context's sample rate.
import type { AudioSourceResolver, Id } from '@s47/core';
import { sfxById, sfxUrl as assetSfxUrl } from '@s47/assets';
import { decodeWav, isWav } from '../io/wav.ts';
import { parseSynthId, synthSfx } from '../synth/index.ts';
import type { PcmAudio } from '../types.ts';

/** The decoding/buffer-creation subset of BaseAudioContext. */
export interface DecodeTarget {
  readonly sampleRate: number;
  decodeAudioData(data: ArrayBuffer): Promise<AudioBuffer>;
  createBuffer(numberOfChannels: number, length: number, sampleRate: number): AudioBuffer;
}

interface Entry { promise: Promise<AudioBuffer | null>; bytes: number; used: number }

export interface SfxLoadResult { buffer: AudioBuffer; origin: 'file' | 'synth' }

/** PcmAudio → AudioBuffer in `ctx`. */
export function pcmToAudioBuffer(ctx: Pick<DecodeTarget, 'createBuffer'>, pcm: PcmAudio): AudioBuffer {
  const len = Math.max(1, pcm.channels[0]?.length ?? 0);
  const buf = ctx.createBuffer(Math.max(1, pcm.channels.length), len, pcm.sampleRate);
  pcm.channels.forEach((ch, c) => buf.copyToChannel(ch as Float32Array<ArrayBuffer>, c));
  return buf;
}

/** AudioBuffer → PcmAudio sharing the buffer's channel data (no copy). */
export function audioBufferToPcm(buf: AudioBuffer): PcmAudio {
  const channels: Float32Array[] = [];
  for (let c = 0; c < buf.numberOfChannels; c++) channels.push(buf.getChannelData(c));
  return { sampleRate: buf.sampleRate, channels };
}

async function toArrayBuffer(x: Blob | ArrayBuffer): Promise<ArrayBuffer> {
  return x instanceof ArrayBuffer ? x : await x.arrayBuffer();
}

/**
 * Decode bytes to PCM anywhere: WAV is parsed directly (works in Node and in workers, where there
 * is no decodeAudioData); other formats need an OfflineAudioContext (browser main thread).
 */
export async function decodeToPcm(data: Blob | ArrayBuffer, sampleRate?: number): Promise<PcmAudio> {
  const ab = await toArrayBuffer(data);
  if (isWav(ab)) return decodeWav(ab);
  const G = globalThis as { OfflineAudioContext?: typeof OfflineAudioContext };
  if (!G.OfflineAudioContext) throw new Error('decodeToPcm: only WAV can be decoded here (no OfflineAudioContext)');
  const ctx = new G.OfflineAudioContext(1, 1, sampleRate ?? 48000);
  return audioBufferToPcm(await ctx.decodeAudioData(ab));
}

/**
 * LRU cache of decoded buffers keyed by (key, sample rate). Concurrent requests share one decode.
 * Failed decodes are not cached. Default budget 768 MB of float samples (~35 min of 48 kHz stereo).
 */
export class AudioDecodeCache {
  private map = new Map<string, Entry>();
  private reversedMap = new WeakMap<AudioBuffer, AudioBuffer>();
  private clock = 0;
  private synthKeys = new Set<string>();
  private failed = new Map<string, string>();
  private bytes = 0;
  constructor(readonly maxBytes = 768 * 1024 * 1024) {}

  private async getOrLoad(key: string, load: () => Promise<AudioBuffer | null>): Promise<AudioBuffer | null> {
    const hit = this.map.get(key);
    if (hit) { hit.used = ++this.clock; return hit.promise; }
    const e: Entry = { promise: load(), bytes: 0, used: ++this.clock };
    this.map.set(key, e);
    try {
      const buf = await e.promise;
      const live = this.map.get(key) === e; // deleted / cleared while decoding → don't account it
      if (!buf) { if (live) this.map.delete(key); return null; }
      if (live) {
        e.bytes = buf.length * buf.numberOfChannels * 4;
        this.bytes += e.bytes;
        this.evict(key);
      }
      return buf;
    } catch (err) {
      if (this.map.get(key) === e) this.map.delete(key);
      throw err;
    }
  }

  private evict(keep: string): void {
    while (this.bytes > this.maxBytes && this.map.size > 1) {
      let oldest: string | null = null, used = Infinity;
      for (const [k, e] of this.map) if (k !== keep && e.bytes > 0 && e.used < used) { used = e.used; oldest = k; }
      if (!oldest) break;
      this.bytes -= this.map.get(oldest)!.bytes;
      this.map.delete(oldest);
    }
  }

  /** Decoded audio of a project asset at `ctx.sampleRate`. */
  async asset(ctx: DecodeTarget, assetId: Id, sources: AudioSourceResolver): Promise<AudioBuffer> {
    const key = `a:${assetId}@${ctx.sampleRate}`;
    // A file whose audio cannot be decoded (e.g. a video without an audio track) is remembered, so
    // live re-plans do not fetch and re-decode a large video on every edit. Fetch errors are not
    // remembered (they may be transient); `delete(assetId)` / `clear()` forget failures too.
    const failed = this.failed.get(key);
    if (failed) throw new Error(failed);
    const buf = await this.getOrLoad(key, async () => {
      const bytes = await toArrayBuffer(await sources.assetBlob(assetId));
      try { return await ctx.decodeAudioData(bytes); }
      catch (err) { this.failed.set(key, `could not decode audio of asset ${assetId}: ${(err as Error)?.message ?? err}`); throw err; }
    });
    if (!buf) throw new Error(`could not decode asset ${assetId}`);
    return buf;
  }

  /**
   * An SFX buffer. Order: `synth:<id>[:seed]` refs render procedurally; otherwise the resolver's
   * `sfxUrl`, then the bundled @s47/assets file; when no file loads, a synth id with the same name
   * is rendered instead. Returns null for unknown ids.
   */
  async sfx(ctx: DecodeTarget, sfxId: string, sources?: Pick<AudioSourceResolver, 'sfxUrl'>, fetchImpl: typeof fetch = globalThis.fetch?.bind(globalThis)): Promise<SfxLoadResult | null> {
    const key = `s:${sfxId}@${ctx.sampleRate}`;
    const buf = await this.getOrLoad(key, async () => {
      const synth = () => { const p = parseSynthId(sfxId); if (!p) return null; this.synthKeys.add(key); return pcmToAudioBuffer(ctx, synthSfx(p.id, { seed: p.seed, sampleRate: ctx.sampleRate })); };
      if (sfxId.startsWith('synth:')) return synth();
      const urls: string[] = [];
      const u = sources?.sfxUrl(sfxId);
      if (u) urls.push(u);
      if (sfxById(sfxId)) { try { urls.push(assetSfxUrl(sfxId)); } catch { /* not packaged */ } }
      for (const url of urls) {
        try {
          const res = await fetchImpl(url);
          if (!res.ok) continue;
          return await ctx.decodeAudioData(await res.arrayBuffer());
        } catch { /* try the next source */ }
      }
      return synth();
    });
    return buf ? { buffer: buf, origin: this.synthKeys.has(key) ? 'synth' : 'file' } : null;
  }

  /** Time-reversed copy of a buffer (cached per buffer) for reversed clips. */
  reversed(ctx: Pick<DecodeTarget, 'createBuffer'>, buf: AudioBuffer): AudioBuffer {
    let r = this.reversedMap.get(buf);
    if (r) return r;
    r = ctx.createBuffer(buf.numberOfChannels, buf.length, buf.sampleRate);
    for (let c = 0; c < buf.numberOfChannels; c++) {
      const src = buf.getChannelData(c), dst = new Float32Array(src.length);
      for (let i = 0, n = src.length; i < n; i++) dst[i] = src[n - 1 - i];
      r.copyToChannel(dst, c);
    }
    this.reversedMap.set(buf, r);
    return r;
  }

  /** Forget one asset (all sample rates), e.g. after relinking media. */
  delete(assetId: Id): void {
    for (const [k, e] of this.map) if (k.startsWith(`a:${assetId}@`)) { this.bytes -= e.bytes; this.map.delete(k); }
    for (const k of [...this.failed.keys()]) if (k.startsWith(`a:${assetId}@`)) this.failed.delete(k);
  }
  clear(): void { this.map.clear(); this.failed.clear(); this.bytes = 0; }
  get size(): number { return this.map.size; }
  get usedBytes(): number { return this.bytes; }
}

let shared: AudioDecodeCache | null = null;
/** The process-wide cache used when callers pass none. Created on first use. */
export function sharedDecodeCache(): AudioDecodeCache { return (shared ??= new AudioDecodeCache()); }
