// Reference implementation of the Studio47 chunk plan + token->word grouping (mirrors AsrWordGrouper.kt).
function planChunks(segments, totalSamples, sr, padSec = 0.2, maxSec = 30) {
  const pad = Math.round(padSec * sr), maxLen = Math.round(maxSec * sr);
  const segs = segments.filter(s => s.n > 0).map(s => ({ s: Math.max(0, s.start), e: Math.min(totalSamples, s.start + s.n) }))
    .filter(s => s.e > s.s).sort((a, b) => a.s - b.s);
  // merge overlapping segments
  const m = [];
  for (const s of segs) { const l = m[m.length - 1]; if (l && s.s <= l.e) l.e = Math.max(l.e, s.e); else m.push({ ...s }); }
  const out = [];
  for (let i = 0; i < m.length; i++) {
    const prevEnd = i > 0 ? m[i - 1].e : 0, nextStart = i + 1 < m.length ? m[i + 1].s : totalSamples;
    let ps = Math.max(0, m[i].s - pad), pe = Math.min(totalSamples, m[i].e + pad);
    if (i > 0) ps = Math.max(ps, Math.floor((prevEnd + m[i].s) / 2));
    if (i + 1 < m.length) pe = Math.min(pe, Math.floor((m[i].e + nextStart) / 2));
    const len = pe - ps;
    if (len <= maxLen) { out.push({ start: ps, end: pe, speechStart: m[i].s, speechEnd: m[i].e }); continue; }
    const pieces = Math.ceil(len / maxLen), step = Math.ceil(len / pieces);
    for (let k = 0; k < pieces; k++) {
      const a = ps + k * step, b = Math.min(pe, a + step);
      out.push({ start: a, end: b, speechStart: Math.max(a, m[i].s), speechEnd: Math.min(b, m[i].e) });
    }
  }
  return out;
}
const r3 = x => Math.round(x * 1000) / 1000;
function groupTokens(tokens, timestamps, offsetSec, segEndSec, minWordSec = 0.1) {
  const raw = []; let cur = null;
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i] ?? ''; const t = (timestamps[i] ?? 0) + offsetSec;
    const boundary = tok === ' ' || tok.startsWith('▁') || /^\s/.test(tok);
    const text = tok.replace(/^[▁\s]+/, '').replace(/[▁\s]+$/, '');
    if (boundary) { if (cur) raw.push(cur); cur = text ? { w: text, t } : null; }
    else if (!cur) { cur = text ? { w: text, t } : null; }
    else cur.w += text;
  }
  if (cur) raw.push(cur);
  const words = raw.map(x => ({ w: x.w.trim(), t: x.t })).filter(x => x.w.length > 0);
  for (let i = 0; i < words.length; i++) {
    let e = i + 1 < words.length ? words[i + 1].t : Math.max(segEndSec, words[i].t + minWordSec);
    if (e < words[i].t) e = words[i].t;
    words[i].e = e;
  }
  return words.map(x => ({ w: x.w, t: r3(x.t), e: r3(x.e) }));
}
function mergeChunks(lists) {
  const out = [];
  for (const l of lists) for (const w of l) {
    const p = out[out.length - 1];
    if (p) { if (w.t < p.t) continue; if (p.e > w.t) p.e = w.t; }
    out.push({ ...w });
  }
  return out;
}
module.exports = { planChunks, groupTokens, mergeChunks };
