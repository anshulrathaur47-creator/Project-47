// LRC lyric files: [mm:ss.xx]line, enhanced <mm:ss.xx>word tags, [offset:+/-ms], ID tags.
import type { Line, Word } from '@s47/core';
import { cleanText } from './time.ts';

export interface LrcDoc { meta: Record<string, string>; lines: Line[] }

const TAG = /\[(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\]/g;
const WTAG = /<(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?>/;
const toSec = (m: string, s: string, f?: string) => Number(m) * 60 + Number(s) + (f ? Number(f.padEnd(3, '0')) / 1000 : 0);

/**
 * Parse LRC. Lines with several time tags are repeated (chorus). Each line ends where the next
 * starts (the last one lasts 4 s or until its last word). Enhanced word tags give per-word timings;
 * otherwise words are spread by length across the line. `[offset:ms]` is applied (positive = earlier).
 */
export function parseLrc(src: string): LrcDoc {
  const meta: Record<string, string> = {};
  const raw: { t: Sec2; text: string }[] = [];
  for (const line of cleanText(src).split('\n')) {
    const mm = /^\s*\[([a-zA-Z]+):([^\]]*)\]\s*$/.exec(line);
    if (mm && !/^\d+$/.test(mm[1])) { meta[mm[1].toLowerCase()] = mm[2].trim(); continue; }
    const times: number[] = [];
    let rest = line; TAG.lastIndex = 0;
    let m: RegExpExecArray | null;
    let lastEnd = 0;
    while ((m = TAG.exec(line)) && m.index === lastEnd) { times.push(toSec(m[1], m[2], m[3])); lastEnd = TAG.lastIndex; }
    if (!times.length) continue;
    rest = line.slice(lastEnd);
    for (const t of times) raw.push({ t, text: rest });
  }
  const offset = Number(meta.offset ?? 0) / 1000 || 0;
  raw.sort((a, b) => a.t - b.t);
  const lines: Line[] = [];
  raw.forEach((r, i) => {
    const start = Math.max(0, r.t - offset);
    const nextStart = i + 1 < raw.length ? Math.max(0, raw[i + 1].t - offset) : undefined;
    const words = parseWords(r.text, start, offset);
    const plain = r.text.replace(/<\d{1,3}:\d{1,2}(?:[.:]\d{1,3})?>/g, '').replace(/\s+/g, ' ').trim();
    if (!plain) return; // instrumental gap marker
    const lastWordEnd = words.length && words[words.length - 1].e > words[words.length - 1].t ? words[words.length - 1].e : undefined;
    const end = nextStart ?? lastWordEnd ?? start + 4;
    const toks = plain.split(' ');
    let ws: Word[] = words;
    if (!ws.length) { // spread by length
      const total = toks.reduce((s, w) => s + w.length, 0) || 1;
      let acc = start; const span = (end - start) * 0.9;
      ws = toks.map((w) => { const d = (span * w.length) / total; const o = { w, t: r3(acc), e: r3(acc + d) }; acc += d; return o; });
    } else {
      for (let k = 0; k < ws.length; k++) if (!(ws[k].e > ws[k].t)) ws[k].e = r3(ws[k + 1]?.t ?? Math.min(end, ws[k].t + 0.6));
    }
    lines.push({ start: r3(start), end: r3(end), text: plain, words: ws });
  });
  return { meta, lines };
}
type Sec2 = number;
const r3 = (x: number) => Math.round(x * 1000) / 1000;

function parseWords(text: string, lineStart: number, offset: number): Word[] {
  if (!WTAG.test(text)) return [];
  const parts = text.split(/<(\d{1,3}:\d{1,2}(?:[.:]\d{1,3})?)>/);
  const out: Word[] = [];
  let cur = lineStart;
  if (parts[0].trim()) for (const w of parts[0].trim().split(/\s+/)) out.push({ w, t: r3(cur), e: r3(cur) });
  for (let i = 1; i < parts.length; i += 2) {
    const [mi, rest] = parts[i].split(':');
    const [se, fr] = rest.split(/[.:]/);
    cur = Math.max(0, toSec(mi, se, fr) - offset);
    // a closing tag (time after the last word) sets the previous word's end
    if (out.length && out[out.length - 1].e === out[out.length - 1].t) out[out.length - 1].e = r3(cur);
    const toks = (parts[i + 1] ?? '').trim().split(/\s+/).filter(Boolean);
    for (const w of toks) out.push({ w, t: r3(cur), e: r3(cur) });
  }
  return out;
}

function fmt(t: number): string {
  const cs = Math.max(0, Math.round(t * 100));
  return `${String(Math.floor(cs / 6000)).padStart(2, '0')}:${String(Math.floor((cs % 6000) / 100)).padStart(2, '0')}.${String(cs % 100).padStart(2, '0')}`;
}

export interface LrcWriteOptions { /** Write enhanced word tags. Default true when lines carry words. */ words?: boolean; meta?: Record<string, string> }

/** Serialise lines as LRC (centisecond precision). Enhanced word tags close with the last word's end. */
export function serializeLrc(lines: readonly Line[], opts: LrcWriteOptions = {}): string {
  const head = Object.entries(opts.meta ?? {}).map(([k, v]) => `[${k}:${v}]`);
  const body = lines.map((l) => {
    const useWords = (opts.words ?? true) && l.words.length > 0;
    if (!useWords) return `[${fmt(l.start)}]${l.text}`;
    const ws = l.words.map((w) => `<${fmt(w.t)}>${w.w}`).join(' ');
    const last = l.words[l.words.length - 1];
    return `[${fmt(l.start)}]${ws} <${fmt(last.e)}>`;
  });
  return [...head, ...body].join('\n') + '\n';
}
