// AiTool 'clip-miner': highlights from the asset's transcript (+ loudness) → chapter markers.
import type { AiInput, AiOutput, AiTool, Command, Marker } from '@s47/core';
import { allClips, cmd } from '@s47/core';
import { modelRef } from '../models.ts';
import { ALL_PLATFORMS, subProgress, throwIfAborted } from '../util.ts';
import { asrTool } from '../asr/tool.ts';
import { sourceToTimeline } from '../scene/tool.ts';
import { mineClips, rmsEnvelope, type ClipMinerOptions, type RmsEnvelope } from './clipMiner.ts';

/** Decode audio to a mono RMS envelope with the Web Audio API (browser / worker with OfflineAudioContext). */
export async function rmsFromBlob(blob: Blob, hop = 0.05): Promise<RmsEnvelope | undefined> {
  const OAC = (globalThis as { OfflineAudioContext?: typeof OfflineAudioContext }).OfflineAudioContext;
  if (!OAC) return undefined;
  const ctx = new OAC(1, 1, 16000);
  const buf = await ctx.decodeAudioData(await blob.arrayBuffer());
  const mono = new Float32Array(buf.length);
  for (let c = 0; c < buf.numberOfChannels; c++) { const d = buf.getChannelData(c); for (let i = 0; i < d.length; i++) mono[i] += d[i] / buf.numberOfChannels; }
  return rmsEnvelope(mono, buf.sampleRate, hop);
}

export const clipMinerTool: AiTool = {
  id: 'clip-miner',
  name: 'Highlights (Clip Miner)',
  offline: true,
  platforms: ALL_PLATFORMS,
  models: [modelRef('omnilingual_asr_300m_int8')],
  /**
   * input: `assetId`; options: {@link ClipMinerOptions} (`rms` may be passed pre-computed), `addMarkers`
   * (default true: chapter markers on every timeline placement of the asset). Runs ASR first when the
   * asset has no words yet.
   */
  async run(input: AiInput, ctx, signal, onProgress): Promise<AiOutput> {
    const o = (input.options ?? {}) as ClipMinerOptions & { addMarkers?: boolean };
    const warnings: string[] = [];
    const commands: Command[] = [];
    let words = input.assetId ? ctx.project.analysis[input.assetId]?.words : undefined;
    if (!words?.length) {
      const out = await asrTool.run(input, ctx, signal, subProgress(onProgress, 0, 0.7));
      words = (out.analysis?.words ?? []);
      commands.push(...(out.commands ?? []));
      warnings.push(...(out.warnings ?? []));
    }
    throwIfAborted(signal);
    let rms = o.rms;
    if (!rms) {
      try {
        const ref = input.ref ?? (input.assetId ? ctx.project.assets[input.assetId]?.uri : undefined);
        if (ref) rms = await rmsFromBlob(await ctx.openMedia(ref));
      } catch { /* decoding failed: energy stays neutral */ }
      if (!rms) warnings.push('Audio energy nahi mili: energy score neutral (0.5) rakha');
    }
    onProgress(0.85);
    let hs = mineClips(words, { ...o, rms });
    if (input.range) hs = hs.filter((h) => h.start >= input.range![0] - 1e-6 && h.end <= input.range![1] + 1e-6);
    if (!hs.length) warnings.push('Koi highlight nahi mila (transcript too short?)');
    if (input.assetId && o.addMarkers !== false && hs.length) {
      const markers: Omit<Marker, 'id'>[] = [];
      for (const { clip } of allClips(ctx.project)) {
        if (clip.type !== 'media' || clip.assetId !== input.assetId) continue;
        hs.forEach((h, k) => {
          const t = sourceToTimeline(clip, h.start);
          if (t !== undefined) markers.push({ t, kind: 'chapter', label: `Highlight ${k + 1} · ${Math.round(h.score * 100)} · ${Math.round(h.end - h.start)}s` });
        });
      }
      if (markers.length) commands.push(cmd('marker.addMany', { markers }, 'Highlights'));
    }
    onProgress(1);
    return { commands, data: { highlights: hs }, warnings };
  },
};
