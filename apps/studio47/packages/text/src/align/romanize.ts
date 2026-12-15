// Devanagari → readable Hinglish (Roman) transliteration, the way people type Hindi in chats:
// inherent "a" with schwa deletion at word end, long vowels doubled where it helps reading
// (आ → aa, ई → ee, ऊ → oo), nukta letters as their Urdu sounds (क़ q, ख़ kh, ज़ z, फ़ f, ड़ d).
// Used by `dual-subs` for an automatic second line when no translation is given.

const CONS: Record<string, string> = {
  'क': 'k', 'ख': 'kh', 'ग': 'g', 'घ': 'gh', 'ङ': 'n', 'च': 'ch', 'छ': 'chh', 'ज': 'j', 'झ': 'jh', 'ञ': 'n',
  'ट': 't', 'ठ': 'th', 'ड': 'd', 'ढ': 'dh', 'ण': 'n', 'त': 't', 'थ': 'th', 'द': 'd', 'ध': 'dh', 'न': 'n',
  'प': 'p', 'फ': 'ph', 'ब': 'b', 'भ': 'bh', 'म': 'm', 'य': 'y', 'र': 'r', 'ल': 'l', 'ळ': 'l', 'व': 'v',
  'श': 'sh', 'ष': 'sh', 'स': 's', 'ह': 'h',
  'क़': 'q', 'ख़': 'kh', 'ग़': 'gh', 'ज़': 'z', 'ड़': 'd', 'ढ़': 'rh', 'फ़': 'f', 'य़': 'y',
};
const NUKTA: Record<string, string> = { 'क': 'क़', 'ख': 'ख़', 'ग': 'ग़', 'ज': 'ज़', 'ड': 'ड़', 'ढ': 'ढ़', 'फ': 'फ़', 'य': 'य़' };
const MATRA: Record<string, string> = {
  'ा': 'aa', 'ि': 'i', 'ी': 'ee', 'ु': 'u', 'ू': 'oo', 'ृ': 'ri', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au', 'ॅ': 'e', 'ॉ': 'o',
};
const VOWEL: Record<string, string> = {
  'अ': 'a', 'आ': 'aa', 'इ': 'i', 'ई': 'ee', 'उ': 'u', 'ऊ': 'oo', 'ऋ': 'ri', 'ए': 'e', 'ऐ': 'ai', 'ओ': 'o', 'औ': 'au', 'ऑ': 'o',
};

function romanWord(word: string): string {
  const ch = Array.from(word.normalize('NFD'));
  // syllable list: consonant (with/without inherent a) or vowel/other
  const parts: { s: string; inherent: boolean }[] = [];
  for (let i = 0; i < ch.length; i++) {
    let c = ch[i];
    if (ch[i + 1] === '़' && NUKTA[c]) { c = NUKTA[c]; i++; }
    if (CONS[c]) {
      const nx = ch[i + 1];
      if (nx === '्') { parts.push({ s: CONS[c], inherent: false }); i++; continue; }
      if (nx && MATRA[nx]) { parts.push({ s: CONS[c] + MATRA[nx], inherent: false }); i++; continue; }
      parts.push({ s: CONS[c], inherent: true });
      continue;
    }
    if (VOWEL[c]) { parts.push({ s: VOWEL[c], inherent: false }); continue; }
    if (c === 'ं' || c === 'ँ') { parts.push({ s: 'n', inherent: false }); continue; }
    if (c === 'ः') { parts.push({ s: 'h', inherent: false }); continue; }
    if (c === '।' || c === '॥') { parts.push({ s: '.', inherent: false }); continue; }
    const cp = c.codePointAt(0)!;
    if (cp >= 0x0966 && cp <= 0x096f) { parts.push({ s: String(cp - 0x0966), inherent: false }); continue; }
    if (MATRA[c]) { parts.push({ s: MATRA[c], inherent: false }); continue; }
    parts.push({ s: c, inherent: false });
  }
  // schwa deletion: drop the inherent a of the last consonant, and of a medial consonant that sits
  // between two vowelled syllables (VC(a)CV → VCCV, e.g. समझना → samajhna is kept by the 3-part rule)
  const lastCons = (() => { for (let k = parts.length - 1; k >= 0; k--) if (/[a-z]/i.test(parts[k].s)) return k; return -1; })();
  let out = '';
  parts.forEach((p, k) => {
    out += p.s;
    if (!p.inherent) return;
    const isLast = k === lastCons;
    const medialDrop = k > 1 && k < parts.length - 1 && !parts[k - 1].inherent && parts[k + 1] && !parts[k + 1].inherent && /[aeiou]$/.test(parts[k - 1].s)
      && /^[^aeiou]/.test(parts[k + 1].s) && /[aeiou]/.test(parts[k + 1].s);
    if (isLast && parts.length > 1) return;
    if (medialDrop) return;
    out += 'a';
  });
  return out;
}

/**
 * Romanise Devanagari text to Hinglish. Latin and other characters pass through unchanged.
 *
 * @example devanagariToRoman('दिल तो पागल है') // 'dil to paagal hai'
 */
export function devanagariToRoman(text: string): string {
  return text.split(/(\s+)/).map((tok) => (/[ऀ-ॿ]/.test(tok) ? romanWord(tok) : tok)).join('');
}
