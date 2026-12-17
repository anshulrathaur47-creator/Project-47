// PSF v1: a compact, line-oriented Project State Format for the Claude assistant.
// One line per asset / track / clip; ids are kept so the model can reference them in tool calls;
// times are rounded to 0.01 s; long text is truncated. Example:
//
//   PSF1 "Toba demo" 1080x1920@30 9:16 dur=20.00 v0 handle=@anshul_rathaur47 style=lyric-devanagari
//   A a:vo00001 audio "toba_vo_20s.wav" 20.00s words=56 lang=hi
//   T0 t:trk0001 video "Main" magnetic
//    c:clp0001 media a:vid00001 0.00-5.00 in=0.00 x1 fx=[grade:e1] tr=whip/0.40
//   M beat×16 0.50..8.00 | chapter 3.00 "Intro"
import type { Clip, Project, Marker, Param } from './model.ts';
import { isKeyframed } from './params.ts';
import { projectDuration, clipEnd } from './project.ts';

export interface PsfOptions {
  /** Max characters of clip text shown (default 24). */
  maxText?: number;
  /** Max markers listed individually per kind before summarising (default 6). */
  maxMarkers?: number;
}

const f2 = (n: number) => (Math.round(n * 100) / 100).toFixed(2);
const q = (s: string, max: number) => {
  const t = s.replace(/\s+/g, ' ').trim();
  const chars = [...t];
  return JSON.stringify(chars.length > max ? chars.slice(0, max).join('') + '…' : t);
};
function kfPaths(c: Clip): string[] {
  const out: string[] = [];
  const check = (path: string, p: unknown) => { if (isKeyframed(p)) out.push(`${path}(${(p as { kf: unknown[] }).kf.length})`); };
  if (c.transform) for (const [k, v] of Object.entries(c.transform)) check(`transform.${k}`, v);
  check('opacity', c.opacity);
  if (c.type === 'media') { check('gainDb', c.gainDb); check('crop', c.crop); }
  for (const e of c.effects) for (const [k, v] of Object.entries(e.params)) check(`effects.${e.id}.params.${k}`, v);
  if (c.type === 'element') for (const [k, v] of Object.entries(c.props)) check(`props.${k}`, v);
  return out;
}
function staticTransform(c: Clip): string {
  const tr = c.transform;
  if (!tr) return '';
  const parts: string[] = [];
  const add = (k: string, v: Param<number> | undefined, def: number) => { if (typeof v === 'number' && Math.abs(v - def) > 1e-6) parts.push(`${k}=${Math.round(v * 100) / 100}`); };
  add('x', tr.x, 0.5); add('y', tr.y, 0.5); add('s', tr.scale, 1); add('r', tr.rotation, 0);
  return parts.length ? ` xf(${parts.join(',')})` : '';
}

/** One PSF line for a clip (without leading indentation). */
export function psfClipLine(c: Clip, opts: PsfOptions = {}): string {
  const max = opts.maxText ?? 24;
  let s = `c:${c.id} ${c.type}`;
  switch (c.type) {
    case 'media': s += ` a:${c.assetId}`; break;
    case 'text': s += ` style=${c.styleId}`; break;
    case 'captions': s += ` style=${c.styleId}`; break;
    case 'element': s += ` el=${c.elementId}`; break;
    case 'scene': s += ` scene=${c.sceneId}`; break;
  }
  s += ` ${f2(c.start)}-${f2(clipEnd(c))}`;
  if (c.type === 'media') {
    s += ` in=${f2(c.in)}`;
    if (c.speed !== 1) s += ` x${Math.round(c.speed * 100) / 100}`;
    if (c.reverse) s += ' rev';
    if (c.freezeAt !== undefined) s += ` freeze=${f2(c.freezeAt)}`;
    if (typeof c.gainDb === 'number' && c.gainDb !== 0) s += ` gain=${c.gainDb}dB`;
    if (c.fadeIn) s += ` fi=${f2(c.fadeIn)}`;
    if (c.fadeOut) s += ` fo=${f2(c.fadeOut)}`;
    if (c.matte && c.matte !== 'none') s += ` matte=${c.matte}`;
  }
  if (c.type === 'text') { s += ` ${q(c.text, max)}`; if (c.words?.length) s += ` w=${c.words.length}`; if (c.keyWords?.length) s += ` key=${c.keyWords.length}`; }
  if (c.type === 'captions') { s += ` ${c.mode} cues=${c.cues.length}`; if (c.cues.length) s += ` ${q(c.cues.map((x) => x.text).join(' '), max)}`; }
  if (c.type === 'element') {
    const txt = Object.entries(c.props).filter(([, v]) => typeof v === 'string').slice(0, 2).map(([k, v]) => `${k}=${q(v as string, max)}`);
    if (txt.length) s += ` ${txt.join(' ')}`;
  }
  s += staticTransform(c);
  if (typeof c.opacity === 'number' && c.opacity !== 1) s += ` op=${Math.round(c.opacity * 100) / 100}`;
  if (c.blend && c.blend !== 'normal') s += ` blend=${c.blend}`;
  if (c.effects.length) s += ` fx=[${c.effects.map((e) => `${e.effectId}:${e.id}${e.enabled ? '' : '(off)'}`).join(',')}]`;
  if (c.transitionIn) s += ` tr=${c.transitionIn.transitionId}/${f2(c.transitionIn.duration)}`;
  const kf = kfPaths(c);
  if (kf.length) s += ` kf=${kf.join(',')}`;
  if (c.link) s += ` link=${c.link}`;
  return s;
}

function markerLines(markers: Marker[], maxList: number, maxText: number): string[] {
  if (!markers.length) return [];
  const byKind = new Map<string, Marker[]>();
  for (const m of markers) { const l = byKind.get(m.kind) ?? []; l.push(m); byKind.set(m.kind, l); }
  const parts: string[] = [];
  for (const [kind, ms] of byKind) {
    if (ms.length > maxList) parts.push(`${kind}×${ms.length} ${f2(ms[0].t)}..${f2(ms[ms.length - 1].t)}`);
    else parts.push(ms.map((m) => `${kind} ${f2(m.t)}${m.label ? ' ' + q(m.label, maxText) : ''} m:${m.id}`).join(' | '));
  }
  return [`M ${parts.join(' | ')}`];
}

/** Serialise a project to PSF v1 text. Deterministic for a given project. */
export function psf(p: Project, opts: PsfOptions = {}): string {
  const max = opts.maxText ?? 24;
  const lines: string[] = [];
  lines.push(`PSF1 ${q(p.name, 40)} ${p.format.width}x${p.format.height}@${p.format.fps} ${p.format.aspect} dur=${f2(projectDuration(p))} v${p.version} handle=${p.defaults.handle} style=${p.defaults.captionStyle}`);
  for (const a of Object.values(p.assets)) {
    let s = `A a:${a.id} ${a.kind} ${q(a.name, 32)}`;
    if (a.duration !== undefined) s += ` ${f2(a.duration)}s`;
    if (a.width) s += ` ${a.width}x${a.height}`;
    const an = p.analysis[a.id];
    if (an) {
      if (an.words?.length) s += ` words=${an.words.length}`;
      if (an.lang) s += ` lang=${an.lang}`;
      if (an.bpm) s += ` bpm=${Math.round(an.bpm)}`;
      if (an.beats?.length) s += ` beats=${an.beats.length}`;
      if (an.silences?.length) s += ` silences=${an.silences.length}`;
      if (an.cuts?.length) s += ` cuts=${an.cuts.length}`;
      if (an.faceTrack?.length) s += ' faces';
      if (an.loudnessLUFS !== undefined) s += ` lufs=${Math.round(an.loudnessLUFS * 10) / 10}`;
    }
    lines.push(s);
  }
  p.tracks.forEach((t, i) => {
    const flags = [t.magnetic && 'magnetic', t.muted && 'muted', t.solo && 'solo', t.locked && 'locked', t.hidden && 'hidden', t.gainDb ? `gain=${t.gainDb}dB` : ''].filter(Boolean);
    lines.push(`T${i} t:${t.id} ${t.kind} ${q(t.name, 20)}${flags.length ? ' ' + flags.join(' ') : ''}${t.clips.length ? '' : ' (empty)'}`);
    for (const c of t.clips) lines.push(` ${psfClipLine(c, opts)}`);
  });
  lines.push(...markerLines(p.markers, opts.maxMarkers ?? 6, max));
  return lines.join('\n');
}

/** Rough token estimate used for budget checks (chars / 4). */
export const psfTokens = (s: string) => Math.ceil(s.length / 4);

function keyOf(line: string): string {
  const m = /(?:^|\s)([actm]):([A-Za-z0-9_-]+)/.exec(line);
  if (line.startsWith('PSF1')) return 'PSF1';
  if (line.startsWith('M ')) return 'M';
  return m ? `${m[1]}:${m[2]}` : line;
}
/** Parse PSF lines into entity key → { line, track } (clip lines remember the track they sit on). */
function psfEntries(text: string): { key: string; line: string; track?: string }[] {
  let track: string | undefined;
  return text.split('\n').map((line) => {
    const key = keyOf(line);
    if (/^T\d+ /.test(line)) { track = key; return { key, line }; }
    return key.startsWith('c:') ? { key, line, track } : { key, line };
  });
}
/**
 * Diff two projects in PSF terms: `+ line` added, `- line` removed, `~ line` changed (new value),
 * keyed by entity id. A clip that moved to another track is reported as changed with
 * ` @t:<trackId>` appended. Returns '' when nothing changed. Used for the assistant's diff card
 * and to send only what changed in follow-up turns.
 */
export function psfDiff(a: Project | string, b: Project | string, opts: PsfOptions = {}): string {
  const ea = psfEntries(typeof a === 'string' ? a : psf(a, opts));
  const eb = psfEntries(typeof b === 'string' ? b : psf(b, opts));
  const ma = new Map(ea.map((e) => [e.key, e]));
  const mb = new Map(eb.map((e) => [e.key, e]));
  const out: string[] = [];
  for (const e of eb) {
    const old = ma.get(e.key);
    const moved = !!old && old.track !== e.track;
    if (old === undefined) out.push(`+ ${e.line.trim()}`);
    else if (old.line !== e.line || moved) out.push(`~ ${e.line.trim()}${moved && e.track ? ` @${e.track}` : ''}`);
  }
  for (const e of ea) if (!mb.has(e.key)) out.push(`- ${e.line.trim()}`);
  return out.join('\n');
}
