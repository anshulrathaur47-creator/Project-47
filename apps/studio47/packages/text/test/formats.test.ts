import { describe, expect, it } from 'vitest';
import type { Caption, Line } from '@s47/core';
import { parseSrt, serializeSrt, parseVtt, serializeVtt, parseLrc, serializeLrc, formatClock, parseClock } from '../src/index.ts';

const caps: Caption[] = [
  { text: 'इक वक़्त था', startMs: 0, endMs: 1234 },
  { text: 'जब हम सब बचपन में\nतोबा तोबा को देखते', startMs: 1300, endMs: 4050 },
  { text: 'Hinglish: dil <3 & "quotes"', startMs: 3_600_000 + 61_007, endMs: 3_600_000 + 62_500 },
];

describe('clock', () => {
  it('formats and parses', () => {
    expect(formatClock(3_723_456, ',')).toBe('01:02:03,456');
    expect(parseClock('01:02:03,456')).toBe(3_723_456);
    expect(parseClock('02:03.4')).toBe(123_400);
    expect(Number.isNaN(parseClock('abc'))).toBe(true);
  });
});

describe('SRT', () => {
  it('round-trips', () => {
    const back = parseSrt(serializeSrt(caps));
    expect(back).toEqual(caps);
  });
  it('is tolerant (BOM, CRLF, dots, tags, missing index)', () => {
    const src = '﻿1\r\n00:00:01.000 --> 00:00:02,500\r\n<i>Hello</i> {\\an8}world\r\n\r\n\r\n00:00:03,000 --> 00:00:04,000\r\nदूसरा\r\n';
    expect(parseSrt(src)).toEqual([{ text: 'Hello world', startMs: 1000, endMs: 2500 }, { text: 'दूसरा', startMs: 3000, endMs: 4000 }]);
  });
});

describe('VTT', () => {
  it('round-trips plain cues (with escaping)', () => {
    expect(parseVtt(serializeVtt(caps))).toEqual(caps);
  });
  it('round-trips karaoke word timings', () => {
    const k: Caption[] = [{ text: 'दिल तो पागल', startMs: 1000, endMs: 2500, words: [{ w: 'दिल', t: 1, e: 1.5 }, { w: 'तो', t: 1.5, e: 2 }, { w: 'पागल', t: 2, e: 2.5 }] }];
    const back = parseVtt(serializeVtt(k, { karaoke: true }));
    expect(back[0].text).toBe('दिल तो पागल');
    expect(back[0].words!.map((w) => w.t)).toEqual([1, 1.5, 2]);
  });
  it('skips NOTE / STYLE blocks and cue settings', () => {
    const src = 'WEBVTT\n\nNOTE hi\n\nSTYLE\n::cue{}\n\nid1\n00:01.000 --> 00:02.000 align:start\n<v Anshul>Namaste</v>\n';
    expect(parseVtt(src)).toEqual([{ text: 'Namaste', startMs: 1000, endMs: 2000 }]);
  });
});

describe('LRC', () => {
  const lines: Line[] = [
    { start: 1, end: 3.5, text: 'तोबा तोबा', words: [{ w: 'तोबा', t: 1, e: 1.6 }, { w: 'तोबा', t: 1.6, e: 2.4 }] },
    { start: 3.5, end: 6, text: 'दिल तो पागल है', words: [{ w: 'दिल', t: 3.5, e: 4 }, { w: 'तो', t: 4, e: 4.3 }, { w: 'पागल', t: 4.3, e: 5 }, { w: 'है', t: 5, e: 5.6 }] },
  ];
  it('round-trips enhanced word tags (centisecond precision)', () => {
    const src = serializeLrc(lines, { meta: { ti: 'Toba', ar: 'Anshul' } });
    const doc = parseLrc(src);
    expect(doc.meta.ti).toBe('Toba');
    expect(doc.lines.map((l) => l.text)).toEqual(lines.map((l) => l.text));
    doc.lines.forEach((l, i) => {
      expect(l.start).toBeCloseTo(lines[i].start, 2);
      l.words.forEach((w, k) => { expect(w.t).toBeCloseTo(lines[i].words[k].t, 2); expect(w.e).toBeCloseTo(lines[i].words[k].e, 2); });
    });
  });
  it('round-trips line-only LRC, repeated tags and offset', () => {
    const doc = parseLrc('[offset:500]\n[00:10.00][00:20.00]chorus line\n[00:15.50]verse\n[00:30.00]\n');
    expect(doc.lines.map((l) => [l.start, l.text])).toEqual([[9.5, 'chorus line'], [15, 'verse'], [19.5, 'chorus line']]);
    const plain = serializeLrc(doc.lines, { words: false });
    expect(parseLrc(plain).lines.map((l) => [l.start, l.text])).toEqual(doc.lines.map((l) => [l.start, l.text]));
  });
});
