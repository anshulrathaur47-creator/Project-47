// Local skill retrieval: MiniSearch (BM25+, prefix, fuzzy) over the @s47/assets skill index, with a
// Hinglish synonym map and Hinglish stop words. Used per turn (top-3 docs into the user message)
// and by the search_skills / get_skill_doc tools. Works offline; no network.
import MiniSearch, { type SearchResult } from 'minisearch';
import { skillDocUrl, skillsIndex, type SkillEntry } from '@s47/assets';

/** Hinglish / Devanagari / spelling variants → English index terms. */
export const HINGLISH_SYNONYMS: Readonly<Record<string, readonly string[]>> = {
  gaana: ['song', 'lyrics', 'music'], gaane: ['song', 'lyrics', 'music'], gana: ['song', 'lyrics', 'music'], gaano: ['song', 'music'], geet: ['song', 'lyrics'],
  'गाना': ['song', 'lyrics', 'music'], 'गाने': ['song', 'lyrics', 'music'], 'गीत': ['song', 'lyrics'], bol: ['lyrics'], 'बोल': ['lyrics'],
  lyric: ['lyrics', 'lyric'], lyrics: ['lyrics', 'lyric', 'karaoke'], sangeet: ['music'], 'संगीत': ['music'], dhun: ['music', 'beat'],
  kaato: ['cut', 'trim'], kaat: ['cut'], kato: ['cut'], kaatna: ['cut'], katna: ['cut'], kaatke: ['cut'], hatao: ['remove', 'cut'], chhanto: ['trim', 'cut'],
  'काटो': ['cut'], 'काट': ['cut'],
  awaaz: ['audio', 'voice', 'sound'], awaz: ['audio', 'voice', 'sound'], aawaz: ['audio', 'voice'], 'आवाज़': ['audio', 'voice'], 'आवाज': ['audio', 'voice'],
  rang: ['color', 'grade', 'look'], rangeen: ['color', 'vivid'], 'रंग': ['color', 'grade'],
  chhota: ['short', 'shorts', 'reel'], chota: ['short', 'shorts', 'reel'], lamba: ['long', 'longform'], 'छोटा': ['short'],
  dhamaka: ['boom', 'impact', 'sfx'], dhamaaka: ['boom', 'impact'], 'धमाका': ['boom', 'impact'],
  beat: ['beat', 'music', 'sync'], taal: ['beat', 'rhythm'], thap: ['beat'],
  khamoshi: ['silence'], chup: ['silence'], silence: ['silence', 'dead-air'], 'खामोशी': ['silence'],
  shabd: ['word', 'captions'], 'शब्द': ['word', 'captions'], likhawat: ['text', 'captions', 'subtitles'], subtitle: ['captions', 'subtitles'],
  subtitles: ['captions', 'subtitles'], caption: ['captions'], captions: ['captions', 'subtitles'],
  kahani: ['story', 'storytelling'], kahaani: ['story', 'storytelling'], 'कहानी': ['story'], dastaan: ['story'],
  shaadi: ['wedding'], shadi: ['wedding'], vivah: ['wedding'], 'शादी': ['wedding'],
  bhajan: ['devotional'], aarti: ['devotional'], bhakti: ['devotional'], 'भजन': ['devotional'],
  khabar: ['news'], samachar: ['news'], 'ख़बर': ['news'], 'खबर': ['news'],
  khana: ['recipe', 'food'], 'खाना': ['recipe', 'food'], ghumna: ['travel'], safar: ['travel'], yatra: ['travel'],
  chehra: ['face', 'talking-head'], baatein: ['talking-head', 'podcast'], baat: ['talking-head'], interview: ['interview', 'podcast'],
  purana: ['vintage', 'retro'], vintage: ['vintage', 'retro'], golden: ['warm', 'color', 'look'], sunehra: ['warm', 'golden'],
  jhatka: ['whip', 'transition'], badlav: ['transition'], transition: ['transition', 'transitions'],
  anime: ['anime', 'character'], kirdar: ['character'], 'किरदार': ['character'], cartoon: ['cartoon', 'animation'],
  reel: ['reel', 'shorts', 'vertical'], reels: ['reel', 'shorts', 'vertical'], insta: ['reel', 'instagram'], instagram: ['instagram', 'reel'],
  dil: ['heart', 'emotion'], pyaar: ['love', 'romantic'], dard: ['sad', 'emotion'], masti: ['fun', 'energy'],
  ufaan: ['energy'], tez: ['fast', 'energy'], dheema: ['slow', 'calm'], shaant: ['calm'],
  '3d': ['3d', 'blender', 'three'], teen: ['3d'],
};

/** Phrase rewrites applied before tokenising (multi-word idioms). */
const PHRASES: [RegExp, string][] = [
  [/\bword\s*(?:by|ba|-)\s*word\b/gi, ' word karaoke captions lyrics '],
  [/\bshabd\s*(?:dar|ba)\s*shabd\b/gi, ' word karaoke captions '],
  [/\bbeat\s*(?:pe|par|pr)\b/gi, ' beat sync cut '],
  [/\b9\s*[:x]\s*16\b/gi, ' vertical reel reframe '],
];

/** Hinglish / English filler words dropped from queries. */
export const STOP_WORDS = new Set([
  'ke', 'ka', 'ki', 'ko', 'me', 'mein', 'main', 'mai', 'se', 'pe', 'par', 'aur', 'ya', 'hai', 'hain', 'ho', 'tha', 'the', 'a', 'an', 'and', 'or',
  'of', 'to', 'in', 'on', 'for', 'with', 'by', 'is', 'it', 'this', 'that', 'do', 'karo', 'kar', 'karna', 'kardo', 'kr', 'krdo', 'daalo', 'dalo',
  'lagao', 'banao', 'bana', 'chahiye', 'mujhe', 'mera', 'meri', 'mere', 'ek', 'wala', 'wali', 'wale', 'jaise', 'jaisa', 'please', 'plz', 'thoda',
  'bhi', 'ab', 'abhi', 'yeh', 'ye', 'woh', 'vo', 'kya', 'kaise', 'make', 'add', 'want', 'my', 'me', 'i', 'can', 'you', 'be', 'some',
  'के', 'का', 'की', 'को', 'में', 'से', 'पे', 'पर', 'और', 'है', 'हैं', 'करो', 'दो',
]);

const tokenize = (s: string) => s.toLowerCase().normalize('NFC').split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean);

/** Rewrite a Hinglish query into index terms: phrases, stop words removed, synonyms appended. */
export function expandQuery(q: string): string[] {
  let s = ` ${q} `;
  for (const [re, rep] of PHRASES) s = s.replace(re, rep);
  const out: string[] = [];
  for (const t of tokenize(s)) {
    if (STOP_WORDS.has(t)) continue;
    out.push(t);
    for (const syn of HINGLISH_SYNONYMS[t] ?? []) out.push(syn);
  }
  return [...new Set(out)];
}

export interface SkillHit { name: string; score: number; description: string; tags: string[]; preset?: string; docFile?: string }

export interface RetrievedDoc { name: string; score: number; text: string; truncated: boolean }

/** Loads a skill doc's markdown. Default: fetch(skillDocUrl(entry)). */
export type DocLoader = (entry: SkillEntry) => Promise<string>;

export const defaultDocLoader: DocLoader = async (entry) => {
  const url = skillDocUrl(entry);
  if (!url) throw new Error(`skill ${entry.name} has no doc`);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`skill doc ${entry.name}: HTTP ${res.status}`);
  return res.text();
};

/** Split markdown into `##` sections: [{heading, text}] (the part before the first `##` has heading ''). */
export function markdownSections(md: string): { heading: string; text: string }[] {
  const out: { heading: string; text: string }[] = [];
  let cur = { heading: '', lines: [] as string[] };
  for (const line of md.split('\n')) {
    const m = /^#{2,3}\s+(.*)$/.exec(line);
    if (m) { if (cur.lines.join('').trim() || cur.heading) out.push({ heading: cur.heading, text: cur.lines.join('\n').trim() }); cur = { heading: m[1].trim(), lines: [line] }; }
    else cur.lines.push(line);
  }
  if (cur.lines.join('').trim() || cur.heading) out.push({ heading: cur.heading, text: cur.lines.join('\n').trim() });
  return out;
}

/** Cut text at a paragraph/line boundary below `max` characters. */
export function capText(text: string, max: number): { text: string; truncated: boolean } {
  if (text.length <= max) return { text, truncated: false };
  const cut = text.lastIndexOf('\n', max);
  return { text: text.slice(0, cut > max * 0.6 ? cut : max).trimEnd() + '\n[…truncated: call get_skill_doc with a section for more]', truncated: true };
}

export interface SkillRetrieverOptions {
  /** Index entries (default: @s47/assets skillsIndex()). */
  entries?: SkillEntry[];
  /** Doc loader (default: fetch of the packaged doc). */
  loadDoc?: DocLoader;
}

/** MiniSearch-backed skill search. Create with `SkillRetriever.create()`. */
export class SkillRetriever {
  private readonly ms: MiniSearch<SkillEntry & { id: string; nameTerms: string }>;
  private readonly byName: Map<string, SkillEntry>;
  private readonly docs = new Map<string, Promise<string>>();

  private constructor(readonly entries: SkillEntry[], private readonly loadDoc: DocLoader) {
    this.byName = new Map(entries.map((e) => [e.name, e]));
    this.ms = new MiniSearch({
      idField: 'id',
      fields: ['nameTerms', 'tags', 'description', 'category', 'appFeature'],
      storeFields: ['name'],
      extractField: (doc, field) => {
        const v = (doc as unknown as Record<string, unknown>)[field];
        return Array.isArray(v) ? v.join(' ') : (v as string | null | undefined) ?? '';
      },
      tokenize: (text) => tokenize(text),
      processTerm: (t) => (t.length > 1 || /\p{Script=Devanagari}/u.test(t) ? t : null),
      searchOptions: { boost: { nameTerms: 4, tags: 2.5, description: 1, category: 0.8, appFeature: 0.5 }, prefix: (t) => t.length >= 4, fuzzy: (t) => (t.length >= 6 ? 0.15 : 0), combineWith: 'OR' },
    });
    this.ms.addAll(entries.map((e) => ({ ...e, id: e.name, nameTerms: e.name.replace(/[-_]/g, ' ') + ' ' + (e.alias ?? '').replace(/[-_]/g, ' ') })));
  }

  static async create(opts: SkillRetrieverOptions = {}): Promise<SkillRetriever> {
    return new SkillRetriever(opts.entries ?? (await skillsIndex()), opts.loadDoc ?? defaultDocLoader);
  }

  has(name: string): boolean { return this.byName.has(name); }
  entry(name: string): SkillEntry | undefined { return this.byName.get(name); }

  /** Top-k skills for a (Hinglish) query, best first. Deterministic for a given index. */
  search(query: string, k = 5): SkillHit[] {
    const terms = expandQuery(query);
    if (!terms.length) return [];
    const res: SearchResult[] = this.ms.search(terms.join(' '), {
      boostDocument: (id) => { const e = this.byName.get(id as string); return 1 + 0.08 * (e?.priority ?? 0) + (e?.appFeature ? 0.05 : 0); },
    });
    return res.slice(0, Math.max(1, k)).map((r) => {
      const e = this.byName.get(r.id as string)!;
      return { name: e.name, score: Math.round(r.score * 1000) / 1000, description: e.description, tags: e.tags, docFile: e.docFile };
    });
  }

  /** Full doc (or one section) of a skill, capped. */
  async getDoc(name: string, section?: string, maxChars = 24000): Promise<{ text: string; truncated: boolean; sections: string[] }> {
    const e = this.byName.get(name);
    if (!e) throw new Error(`unknown skill "${name}"`);
    if (!e.docFile) return { text: `${e.name}: ${e.description}`, truncated: false, sections: [] };
    let p = this.docs.get(name);
    if (!p) { p = this.loadDoc(e); this.docs.set(name, p); p.catch(() => this.docs.delete(name)); }
    const md = await p;
    const secs = markdownSections(md);
    const headings = secs.map((s) => s.heading).filter(Boolean);
    if (section) {
      const want = section.toLowerCase();
      const hit = secs.find((s) => s.heading.toLowerCase() === want) ?? secs.find((s) => s.heading.toLowerCase().includes(want));
      if (!hit) throw new Error(`skill "${name}" has no section "${section}". Sections: ${headings.join(' | ')}`);
      return { ...capText(hit.text, maxChars), sections: headings };
    }
    return { ...capText(md, maxChars), sections: headings };
  }

  /**
   * Top-k docs for the per-turn context block. Each doc is capped at `maxCharsPerDoc` (≈4 chars per
   * token). Docs that fail to load are skipped.
   */
  async retrieveDocs(query: string, k = 3, maxCharsPerDoc = 12000): Promise<RetrievedDoc[]> {
    const hits = this.search(query, k);
    const out: RetrievedDoc[] = [];
    for (const h of hits) {
      try {
        const d = await this.getDoc(h.name, undefined, maxCharsPerDoc);
        out.push({ name: h.name, score: h.score, text: d.text, truncated: d.truncated });
      } catch { /* missing doc: skip */ }
    }
    return out;
  }
}
