// AiTool 'asr': offline speech recognition through the platform NativeBridge (sherpa-onnx
// Omnilingual 300M CTC int8 + Silero VAD running natively in Electron's utility process or an
// Android Kotlin thread). This module only speaks to the bridge, normalises whatever shape the
// bridge returns into Studio47 words and adds language / script analysis.
import type { AiCtx, AiInput, AiOutput, AiTool, Line, MediaRef, Sec, Word } from '@s47/core';
import { cmd } from '@s47/core';
import { modelRef } from '../models.ts';
import { ALL_PLATFORMS, inputRef, subProgress, throwIfAborted } from '../util.ts';
import { cleanWords, sentencesFromWords } from './vadChunk.ts';
import { wordsFromChunks, type TokenChunk } from './wordsFromTokens.ts';
import { detectLang, dominantScript, flagUrduLines, type DominantScript, type UrduFlag } from './script.ts';

/** Request sent to `bridge.asr`. */
export interface AsrBridgeRequest {
  ref: MediaRef;
  lang?: string;
  /** Optional source range [start, end) in seconds. */
  range?: [Sec, Sec];
  signal?: AbortSignal;
}
/** Events a streaming bridge may yield. `words` are absolute; several `words` events accumulate. */
export type AsrBridgeEvent =
  | { progress: number }
  | { words: Word[]; final?: boolean; lang?: string }
  | { chunk: TokenChunk };
/** A complete (non-streaming) result: words, or raw sherpa token chunks. */
export interface AsrBridgeResult { words?: Word[]; chunks?: TokenChunk[]; lang?: string; text?: string }

/** The slice of NativeBridge this tool needs (typed loosely; see @s47/platform). */
export interface AsrBridge {
  asr(req: AsrBridgeRequest): AsyncIterable<AsrBridgeEvent> | Promise<AsrBridgeResult | AsyncIterable<AsrBridgeEvent>> | AsrBridgeResult;
}

/** `AiOutput.data` of the asr tool. */
export interface AsrData {
  words: Word[];
  lang: string;
  script: DominantScript;
  /** Sentences split at pauses > 0.35 s. */
  lines: Line[];
  /** Lines written mostly in Urdu script (> 40% Arabic letters): run the text package's transliterator. */
  urduLines: UrduFlag[];
  text: string;
}

function isAsyncIterable(x: unknown): x is AsyncIterable<AsrBridgeEvent> {
  return !!x && typeof (x as { [Symbol.asyncIterator]?: unknown })[Symbol.asyncIterator] === 'function';
}

/** Find an `asr()` function on the loosely typed bridge (also accepts `{ asr: { asr } }` shapes). */
export function getAsrBridge(bridge: unknown): AsrBridge {
  const b = bridge as { asr?: unknown } | null | undefined;
  if (b && typeof b.asr === 'function') return b as AsrBridge;
  throw new Error('ASR is not available: the native bridge has no asr() (install the offline ASR model in Settings)');
}

/**
 * Run the bridge and collect words. Handles three shapes: an async iterable of events, a promise of
 * a result (or of an iterable), and a plain result object.
 */
export async function collectAsr(bridge: AsrBridge, req: AsrBridgeRequest, onProgress: (p: number) => void, signal?: AbortSignal): Promise<{ words: Word[]; lang?: string }> {
  throwIfAborted(signal);
  let res: unknown = bridge.asr({ ...req, signal });
  if (res && typeof (res as Promise<unknown>).then === 'function') res = await res;
  throwIfAborted(signal);
  let words: Word[] = [];
  let lang: string | undefined;
  const fromResult = (r: AsrBridgeResult) => {
    if (r.lang) lang = r.lang;
    if (Array.isArray(r.chunks) && r.chunks.length) return wordsFromChunks(r.chunks);
    if (Array.isArray(r.words)) return r.words;
    throw new Error('ASR bridge returned no words');
  };
  if (isAsyncIterable(res)) {
    const chunks: TokenChunk[] = [];
    for await (const ev of res) {
      throwIfAborted(signal);
      if ('progress' in ev) onProgress(ev.progress);
      else if ('chunk' in ev) chunks.push(ev.chunk);
      else if ('words' in ev) {
        if (ev.lang) lang = ev.lang;
        words = ev.final ? ev.words.slice() : words.concat(ev.words);
      }
    }
    if (chunks.length) words = words.concat(wordsFromChunks(chunks));
  } else if (res && typeof res === 'object') {
    words = fromResult(res as AsrBridgeResult);
  } else {
    throw new Error('ASR bridge returned nothing');
  }
  onProgress(1);
  return { words: cleanWords(words), lang };
}

/** Analyse ASR words: language, dominant script, sentences and Urdu-script flags. */
export function analyseTranscript(words: readonly Word[], requestedLang?: string): AsrData {
  const lines = sentencesFromWords(words);
  const text = words.map((w) => w.w).join(' ');
  const detected = detectLang(words);
  const lang = requestedLang && requestedLang !== 'auto' && detected !== 'ur' ? requestedLang : detected;
  return { words: [...words], lang, script: dominantScript(text), lines, urduLines: flagUrduLines(lines), text };
}

export const asrTool: AiTool = {
  id: 'asr',
  name: 'Speech to text (offline)',
  offline: true,
  platforms: ALL_PLATFORMS,
  models: [modelRef('omnilingual_asr_300m_int8'), modelRef('silero_vad')],
  /**
   * input: `assetId` or `ref`; options: `lang` ('auto'|'hi'|'en'), `range` [s, e], `writeAnalysis`
   * (default true: also return an `analysis.set` command).
   */
  async run(input: AiInput, ctx: AiCtx, signal: AbortSignal, onProgress: (p: number) => void): Promise<AiOutput> {
    const ref = inputRef(ctx.project, input);
    const lang = (input.options?.lang as string | undefined) ?? 'auto';
    const bridge = getAsrBridge(ctx.bridge);
    const { words, lang: bridgeLang } = await collectAsr(bridge, { ref, lang, range: input.range }, subProgress(onProgress, 0, 0.98), signal);
    const data = analyseTranscript(words, lang !== 'auto' ? lang : bridgeLang);
    const warnings: string[] = [];
    if (!words.length) warnings.push('Koi speech nahi mili (no speech found)');
    if (data.urduLines.length) warnings.push(`${data.urduLines.length} line(s) Urdu script mein aayi: lyrics/script se align karo ya transliterate karo`);
    const analysis = { words, lang: data.lang };
    const commands = input.assetId && input.options?.writeAnalysis !== false
      ? [cmd('analysis.set', { assetId: input.assetId, analysis }, 'Transcript (ASR)')] : [];
    onProgress(1);
    return { analysis, commands, data, warnings };
  },
};
