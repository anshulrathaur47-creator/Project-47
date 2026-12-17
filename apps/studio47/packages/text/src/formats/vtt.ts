// WebVTT (.vtt) reader / writer. Karaoke inline timestamps (<00:00:01.200>) become per-word timings.
import type { Caption, Word } from '@s47/core';
import { cleanText, formatClock, parseClock } from './time.ts';

const CUE = /^\s*(\S+)\s*-->\s*(\S+)(.*)$/;

/** Parse WebVTT. Skips the header, NOTE/STYLE/REGION blocks and cue settings; strips voice/class tags. */
export function parseVtt(src: string): Caption[] {
  const text = cleanText(src);
  const blocks = text.split(/\n\s*\n/);
  const out: Caption[] = [];
  for (const b of blocks) {
    const lines = b.split('\n');
    if (/^WEBVTT/.test(lines[0]) || /^(NOTE|STYLE|REGION)\b/.test(lines[0])) continue;
    const ci = lines.findIndex((l) => CUE.test(l));
    if (ci < 0) continue;
    const m = CUE.exec(lines[ci])!;
    const startMs = parseClock(m[1]), endMs = parseClock(m[2]);
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) continue;
    const body = lines.slice(ci + 1).join('\n');
    const cap: Caption = { text: stripTags(body).trim(), startMs, endMs };
    const words = karaokeWords(body, startMs, endMs);
    if (words) cap.words = words;
    out.push(cap);
  }
  return out.sort((a, b) => a.startMs - b.startMs);
}

function stripTags(s: string): string {
  return s.replace(/<\d{1,2}:\d{2}(?::\d{2})?\.\d{3}>/g, '').replace(/<\/?[^>]+>/g, '')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ');
}

/** `<t1>word <t2>word` → words; the first word starts at the cue start. */
function karaokeWords(body: string, startMs: number, endMs: number): Word[] | undefined {
  if (!/<\d{1,2}:\d{2}(?::\d{2})?\.\d{3}>/.test(body)) return undefined;
  const parts = body.split(/<(\d{1,2}:\d{2}(?::\d{2})?\.\d{3})>/);
  const segs: { ms: number; text: string }[] = [{ ms: startMs, text: parts[0] }];
  for (let i = 1; i < parts.length; i += 2) segs.push({ ms: parseClock(parts[i]), text: parts[i + 1] ?? '' });
  const words: Word[] = [];
  segs.forEach((sg, i) => {
    const toks = stripTags(sg.text).split(/\s+/).filter(Boolean);
    const segEnd = segs[i + 1]?.ms ?? endMs;
    toks.forEach((w, k) => {
      const t0 = sg.ms + ((segEnd - sg.ms) * k) / toks.length, t1 = sg.ms + ((segEnd - sg.ms) * (k + 1)) / toks.length;
      words.push({ w, t: t0 / 1000, e: t1 / 1000 });
    });
  });
  return words.length ? words : undefined;
}

export interface VttOptions { /** Write per-word karaoke timestamps when captions carry words. Default false. */ karaoke?: boolean }

/** Serialise captions as WebVTT. */
export function serializeVtt(caps: readonly Caption[], opts: VttOptions = {}): string {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const body = caps.map((c) => {
    let text = esc(c.text);
    if (opts.karaoke && c.words?.length) {
      text = c.words.map((w, i) => (i === 0 ? esc(w.w) : `<${formatClock(w.t * 1000, '.')}>${esc(w.w)}`)).join(' ');
    }
    return `${formatClock(c.startMs, '.')} --> ${formatClock(c.endMs, '.')}\n${text}\n`;
  });
  return `WEBVTT\n\n${body.join('\n')}`;
}
