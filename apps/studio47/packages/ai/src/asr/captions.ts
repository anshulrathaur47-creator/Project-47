// AiTool 'auto-captions': ASR (or existing transcript) → optional lyric/script alignment →
// pagination → one CaptionClip, expressed only as core commands.
import type { AiCtx, AiInput, AiOutput, AiTool, Caption, CaptionClip, Command, Id, MediaClip, Project, Sec, Word } from '@s47/core';
import { allClips, cmd } from '@s47/core';
import { modelRef } from '../models.ts';
import { ALL_PLATFORMS, makeIdGen, subProgress, throwIfAborted } from '../util.ts';
import { asrTool, analyseTranscript, type AsrData } from './tool.ts';
import { r3 } from './wordsFromTokens.ts';

/** Injected aligner (from @s47/text): snap known lyrics/script text onto ASR word timings. */
export type CaptionAligner = (asrWords: Word[], text: string, opts?: { lang?: string }) => Word[] | Promise<Word[]>;
/** Injected paginator (a CaptionStyle's `paginate`, or TemplateApi.paginate). */
export type CaptionPaginator = (styleId: string, words: Word[]) => Caption[];

export interface AutoCaptionOptions {
  /** Caption style id; default `project.defaults.captionStyle`. */
  styleId?: string;
  /** Known lyrics or script. Needs `aligner`, otherwise ignored with a warning. */
  text?: string;
  aligner?: CaptionAligner;
  paginate?: CaptionPaginator;
  /** Media clip whose audio is captioned (timeline mapping). Default: first clip using the asset. */
  clipId?: Id;
  /** Target text track. */
  trackId?: Id;
  /** Id for the new captions clip. */
  captionsId?: Id;
  mode?: CaptionClip['mode'];
  /** Re-run ASR even when the asset already has words. */
  force?: boolean;
  /** Fallback pagination: max words per page (default 3) and max page length (default 2.5 s). */
  maxWords?: number;
  maxPageSec?: number;
  lang?: string;
}

/**
 * Built-in pagination used when no style paginator is injected: pages of ≤ `maxWords` words and
 * ≤ `maxPageSec`, broken at pauses > 0.35 s and sentence punctuation. A page stays on screen until
 * the next page starts when the gap is shorter than 0.6 s (no flicker), else 0.3 s past its last word.
 */
export function paginateWords(words: readonly Word[], maxWords = 3, maxPageSec = 2.5): Caption[] {
  const pages: Word[][] = [];
  let cur: Word[] = [];
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (cur.length && (cur.length >= maxWords || w.e - cur[0].t > maxPageSec || w.t - cur[cur.length - 1].e > 0.35)) { pages.push(cur); cur = []; }
    cur.push(w);
    if (/[.!?।॥؟,]$/u.test(w.w)) { pages.push(cur); cur = []; }
  }
  if (cur.length) pages.push(cur);
  return pages.map((ws, i) => {
    const start = ws[0].t, lastE = ws[ws.length - 1].e;
    const next = pages[i + 1]?.[0].t;
    const end = next !== undefined && next - lastE < 0.6 ? next : lastE + (next !== undefined ? Math.min(0.3, next - lastE) : 0.3);
    return { text: ws.map((w) => w.w).join(' '), startMs: Math.round(start * 1000), endMs: Math.round(Math.max(end, lastE) * 1000), words: ws.map((w) => ({ ...w })) };
  });
}

/** Map source-time words into a media clip's local time; words outside the clip are dropped. */
export function wordsToClipLocal(words: readonly Word[], clip: Pick<MediaClip, 'in' | 'speed' | 'duration' | 'reverse'>): Word[] {
  const sp = clip.speed || 1;
  const srcEnd = clip.in + clip.duration * sp;
  const out: Word[] = [];
  for (const w of words) {
    if (w.e <= clip.in || w.t >= srcEnd) continue;
    const t = clip.reverse ? (srcEnd - Math.min(w.e, srcEnd)) / sp : (Math.max(w.t, clip.in) - clip.in) / sp;
    const e = clip.reverse ? (srcEnd - Math.max(w.t, clip.in)) / sp : (Math.min(w.e, srcEnd) - clip.in) / sp;
    out.push({ ...w, t: r3(t), e: r3(Math.max(t, e)) });
  }
  return clip.reverse ? out.reverse() : out;
}

function findMediaClip(p: Project, assetId: Id | undefined, clipId?: Id): MediaClip | undefined {
  for (const { clip } of allClips(p)) {
    if (clip.type !== 'media') continue;
    if (clipId ? clip.id === clipId : clip.assetId === assetId) return clip;
  }
  return undefined;
}

/**
 * Build the captions commands from words (source time of `assetId`). Pure: no ASR, no I/O.
 * Returns `analysis.set` (when words came fresh) is NOT included: callers add it.
 */
export function buildCaptionCommands(project: Project, assetId: Id | undefined, words: readonly Word[], o: AutoCaptionOptions & { newId?: () => Id } = {}): { commands: Command[]; cues: Caption[]; captionsId: Id; warnings: string[] } {
  const warnings: string[] = [];
  const styleId = o.styleId ?? project.defaults.captionStyle;
  const media = findMediaClip(project, assetId, o.clipId);
  if (o.clipId && !media) warnings.push(`clip ${o.clipId} not found or not a media clip: captions start at 0`);
  let start: Sec = 0, duration: Sec;
  let local: Word[];
  if (media) {
    local = wordsToClipLocal(words, media);
    start = media.start; duration = media.duration;
  } else {
    local = words.map((w) => ({ ...w }));
    const assetDur = assetId ? project.assets[assetId]?.duration : undefined;
    duration = Math.max(assetDur ?? 0, (local[local.length - 1]?.e ?? 0) + 0.5, 0.5);
  }
  const cues = (o.paginate ? o.paginate(styleId, local) : paginateWords(local, o.maxWords ?? 3, o.maxPageSec ?? 2.5))
    .map((c) => ({ ...c, startMs: Math.max(0, Math.round(c.startMs)), endMs: Math.min(Math.round(duration * 1000), Math.round(c.endMs)) }))
    .filter((c) => c.endMs > c.startMs);
  const captionsId = o.captionsId ?? (o.newId ?? makeIdGen(`${assetId}:${words.length}:${start}`))();
  const clip = { type: 'captions' as const, id: captionsId, start: r3(start), duration: r3(duration), styleId, cues, mode: o.mode ?? 'word', ...(assetId ? { sourceAssetId: assetId } : {}) };
  const commands: Command[] = [cmd('clip.add', { clip, start: r3(start), ...(o.trackId ? { trackId: o.trackId } : {}), mode: 'auto' }, 'Auto captions')];
  if (!cues.length) warnings.push('Captions khali hain: koi word nahi mila');
  return { commands, cues, captionsId, warnings };
}

export const autoCaptionsTool: AiTool = {
  id: 'auto-captions',
  name: 'Auto captions / lyric align',
  offline: true,
  platforms: ALL_PLATFORMS,
  models: [modelRef('omnilingual_asr_300m_int8'), modelRef('silero_vad')],
  /** input: `assetId` (or `ref`); options: {@link AutoCaptionOptions}. */
  async run(input: AiInput, ctx: AiCtx, signal: AbortSignal, onProgress: (p: number) => void): Promise<AiOutput> {
    const o = (input.options ?? {}) as AutoCaptionOptions;
    const warnings: string[] = [];
    const commands: Command[] = [];
    let words = input.assetId && !o.force ? ctx.project.analysis[input.assetId]?.words : undefined;
    let data: AsrData | undefined;
    if (!words?.length) {
      const out = await asrTool.run({ ...input, options: { lang: o.lang ?? 'auto', writeAnalysis: true } }, ctx, signal, subProgress(onProgress, 0, 0.85));
      data = out.data as AsrData;
      words = data.words;
      commands.push(...(out.commands ?? []));
      warnings.push(...(out.warnings ?? []));
    } else {
      data = analyseTranscript(words);
    }
    throwIfAborted(signal);
    let aligned = words;
    if (o.text && o.text.trim()) {
      if (typeof o.aligner === 'function') {
        aligned = await o.aligner(words.slice(), o.text, { lang: data.lang });
        throwIfAborted(signal);
      } else warnings.push('Lyrics/script diya par aligner inject nahi hua: ASR words use kiye');
    } else if (data.urduLines.length) {
      warnings.push('Kuch lines Urdu script mein hain: lyrics paste karo for clean Devanagari');
    }
    onProgress(0.92);
    const built = buildCaptionCommands(ctx.project, input.assetId, aligned, o);
    commands.push(...built.commands);
    warnings.push(...built.warnings);
    onProgress(1);
    return { analysis: { words, lang: data.lang }, commands, data: { captionsId: built.captionsId, cues: built.cues, aligned: aligned !== words, urduLines: data.urduLines }, warnings };
  },
};
