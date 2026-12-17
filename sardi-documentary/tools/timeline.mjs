// Turns src/script.json into src/timeline.json: when each chapter, line and subtitle chunk plays.
// Narration pace is an estimate (SEC_PER_WORD) until a real voice recording replaces it;
// pass a JSON of measured line durations as argv[2] to time the film to a recording instead.
import { readFileSync, writeFileSync, existsSync } from 'fs';
const S = JSON.parse(readFileSync('src/script.json', 'utf8'));
const measured = process.argv[2] && existsSync(process.argv[2]) ? JSON.parse(readFileSync(process.argv[2], 'utf8')) : null;
const SEC_PER_WORD = +(process.env.SPW || 0.42), GAP = +(process.env.GAP || 0.55);
const words = s => s.trim().split(/\s+/).length;
const CARD = 3.4, TITLE = 6.0, TAIL = 1.4, LEAD = 1.6;
let t = 0, li = 0; const chapters = [];
function chunks(text, a, b) { // subtitle chunks of at most ~11 words, split at punctuation where possible
  const parts = text.split(/(?<=[,।?:.!])\s+/); const out = [];
  for (const p of parts) { const w = p.split(/\s+/); for (let i = 0; i < w.length; i += 11) out.push(w.slice(i, i + 11).join(' ')); }
  // merge tiny tails
  for (let i = out.length - 1; i > 0; i--) if (words(out[i]) <= 2 && words(out[i - 1]) + words(out[i]) <= 13) { out[i - 1] += ' ' + out[i]; out.splice(i, 1); }
  const tot = out.reduce((s, c) => s + words(c), 0); let x = a;
  return out.map(c => { const d = (b - a) * words(c) / tot; const r = { text: c, a: +x.toFixed(3), b: +(x + d).toFixed(3) }; x += d; return r; });
}
for (const [ci, ch] of S.chapters.entries()) {
  const c = { id: ch.id, card: ch.card, start: +t.toFixed(3), lines: [] };
  if (ch.card) { c.cardAt = t; t += CARD; } else if (ci === 0) t += LEAD;
  for (const line of ch.lines) {
    const d = measured ? measured[li] : words(line) * SEC_PER_WORD + 0.35;
    c.lines.push({ text: line, a: +t.toFixed(3), b: +(t + d).toFixed(3), subs: chunks(line, t, t + d) });
    t += d + GAP; li++;
  }
  if (ci === 0) { c.titleAt = +t.toFixed(3); t += TITLE; }
  t += TAIL; c.end = +t.toFixed(3); chapters.push(c);
}
const END_SCREEN = 14; // YouTube end screen after the last line (two video slots + subscribe)
const endScreen = +(t + 0.6).toFixed(3), duration = +(endScreen + END_SCREEN).toFixed(3); chapters[chapters.length - 1].end = duration;
writeFileSync('src/beats.json', JSON.stringify({ title: 'Sardi Documentary', duration, fps: 24 }, null, 1));
writeFileSync('src/timeline.json', JSON.stringify({ title: S.title, duration, endScreen, fps: 24, chapters }, null, 1));
const mm = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
console.log(chapters.map(c => `${mm(c.start)}  ${c.id.padEnd(9)} ${(c.end - c.start).toFixed(1)}s  ${c.lines.length} lines`).join('\n'));
console.log('total', mm(duration), duration, 's   words', S.chapters.flatMap(c => c.lines).reduce((s, l) => s + words(l), 0));
// SRT for YouTube
const ts = s => { const ms = Math.round(s * 1000), h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, ss = Math.floor(ms / 1000) % 60; return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')},${String(ms % 1000).padStart(3, '0')}`; };
let n = 0; const srt = chapters.flatMap(c => c.lines.flatMap(l => l.subs)).map(s => `${++n}\n${ts(s.a)} --> ${ts(s.b)}\n${s.text}\n`).join('\n');
writeFileSync('subtitles-hinglish.srt', srt);
