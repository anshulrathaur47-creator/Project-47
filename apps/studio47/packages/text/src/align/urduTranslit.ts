// Urdu (Arabic script) ⇄ Devanagari transliteration tables.
//
// Why: multilingual ASR (Omnilingual, Whisper) often "drifts" into Urdu script on Hindustani speech.
// `urduToDevanagari` turns such tokens into readable Devanagari (vowels are approximated: Urdu does
// not write short vowels), and `devanagariToUrdu` is the inverse used to build test fixtures and to
// show an Urdu line in dual-subs. Both are table-driven, deterministic and dependency-free.

const U2D_CONS: Record<string, string> = {
  'ب': 'ब', 'پ': 'प', 'ت': 'त', 'ٹ': 'ट', 'ث': 'स', 'ج': 'ज', 'چ': 'च', 'ح': 'ह', 'خ': 'ख़',
  'د': 'द', 'ڈ': 'ड', 'ذ': 'ज़', 'ر': 'र', 'ڑ': 'ड़', 'ز': 'ज़', 'ژ': 'झ़', 'س': 'स', 'ش': 'श',
  'ص': 'स', 'ض': 'ज़', 'ط': 'त', 'ظ': 'ज़', 'غ': 'ग़', 'ف': 'फ़', 'ق': 'क़', 'ک': 'क', 'ك': 'क',
  'گ': 'ग', 'ل': 'ल', 'م': 'म', 'ن': 'न', 'ہ': 'ह', 'ه': 'ह'
};
/** Consonant + ھ (do-chashmi he) → aspirated Devanagari letter. */
const ASPIRATE: Record<string, string> = {
  'क': 'ख', 'ग': 'घ', 'च': 'छ', 'ज': 'झ', 'ट': 'ठ', 'ड': 'ढ', 'त': 'थ', 'द': 'ध', 'प': 'फ', 'ब': 'भ', 'ड़': 'ढ़',
};
const U_PUNCT: Record<string, string> = { '۔': '।', '؟': '?', '،': ',', '؛': ';', '٪': '%' };
const U_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const A_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const VOWEL_LETTERS = new Set(['ا', 'آ', 'و', 'ی', 'ے', 'ئ', 'ع', 'ي', 'ى']);

/** Transliterate one Urdu token to Devanagari (best effort; short vowels are not written in Urdu). */
function urduWordToDeva(word: string): string {
  const ch = Array.from(word.normalize('NFC'));
  let out = '';
  let prevKind: 'start' | 'cons' | 'vowel' = 'start';
  let lastCons = '';
  for (let i = 0; i < ch.length; i++) {
    const c = ch[i];
    const next = ch[i + 1];
    const isFinal = i === ch.length - 1 || (next !== undefined && /[ً-ٰٟ]/.test(next) && i === ch.length - 2);
    if (U_PUNCT[c]) { out += U_PUNCT[c]; prevKind = 'start'; continue; }
    const di = U_DIGITS.indexOf(c) >= 0 ? U_DIGITS.indexOf(c) : A_DIGITS.indexOf(c);
    if (di >= 0) { out += String(di); prevKind = 'start'; continue; }
    switch (c) {
      case 'ھ': {
        if (prevKind === 'cons' && ASPIRATE[lastCons]) { out = out.slice(0, out.length - lastCons.length) + ASPIRATE[lastCons]; lastCons = ASPIRATE[lastCons]; }
        else out += 'ह';
        continue;
      }
      case 'ّ': if (prevKind === 'cons' && lastCons) out += '्' + lastCons; continue; // shadda: geminate
      case 'َ': case 'ْ': case 'ٰ': case 'ٔ': case 'ء': continue;
      case 'ِ': if (prevKind === 'cons') out += 'ि'; continue;
      case 'ُ': if (prevKind === 'cons') out += 'ु'; continue;
      case 'ں': out += 'ं'; continue;
      case 'آ': out += prevKind === 'cons' ? 'ा' : 'आ'; prevKind = 'vowel'; continue;
      case 'ا': {
        if (prevKind === 'start') {
          if (next === 'و') { out += 'ओ'; i++; } else if (next === 'ی' || next === 'ي') { out += next && ch[i + 2] === undefined ? 'ई' : 'ए'; i++; } else if (next === 'ے') { out += 'ए'; i++; } else out += 'अ';
        } else out += prevKind === 'cons' ? 'ा' : 'आ';
        prevKind = 'vowel'; continue;
      }
      case 'ع': if (prevKind === 'start') { out += 'अ'; prevKind = 'vowel'; } continue;
      case 'و': case 'ؤ': {
        if (prevKind === 'start') { out += 'व'; prevKind = 'cons'; lastCons = 'व'; }
        else if (prevKind === 'cons') {
          if (next && VOWEL_LETTERS.has(next) && next !== 'ں') { out += 'व'; lastCons = 'व'; } else { out += 'ो'; prevKind = 'vowel'; }
        } else { out += 'व'; prevKind = 'cons'; lastCons = 'व'; }
        continue;
      }
      case 'ی': case 'ي': case 'ى': {
        if (prevKind === 'start') { out += 'य'; prevKind = 'cons'; lastCons = 'य'; }
        else if (prevKind === 'cons') { out += isFinal || next === 'ں' ? 'ी' : 'े'; prevKind = 'vowel'; }
        else { out += isFinal ? 'ई' : 'य'; prevKind = isFinal ? 'vowel' : 'cons'; lastCons = 'य'; }
        continue;
      }
      case 'ے': case 'ۓ': out += prevKind === 'cons' ? 'े' : 'ए'; prevKind = 'vowel'; continue;
      case 'ئ': {
        if (next === 'ے') { out += 'ए'; i++; } else if (next === 'ی' || next === 'ي') { out += 'ई'; i++; } else out += 'इ';
        prevKind = 'vowel'; continue;
      }
      case 'ۃ': case 'ة': out += prevKind === 'cons' ? 'ा' : 'ह'; prevKind = 'vowel'; continue;
      case 'ہ': case 'ه': {
        // Word-final he after a consonant in a longer word is usually the vowel ā (پیسہ → पैसा).
        const consonantsSoFar = (out.match(/[क-हक़-य़]/g) ?? []).length;
        if (isFinal && prevKind === 'cons' && consonantsSoFar >= 2) { out += 'ा'; prevKind = 'vowel'; continue; }
        break;
      }
    }
    const d = U2D_CONS[c];
    if (d) { out += d; prevKind = 'cons'; lastCons = d; continue; }
    out += c; prevKind = 'start';
  }
  return out.normalize('NFC');
}

/**
 * Transliterate Urdu (Arabic script) text to Devanagari. Non-Urdu characters pass through, so mixed
 * strings are safe. Spaces and punctuation are preserved.
 *
 * @example urduToDevanagari('دل') // 'दल'   urduToDevanagari('دیکھ') // 'देख'
 */
export function urduToDevanagari(text: string): string {
  return text.split(/(\s+)/).map((tok) => (/[؀-ۿ]/.test(tok) ? urduWordToDeva(tok) : tok)).join('');
}

// ---------------------------------------------------------------- Devanagari → Urdu
const D2U_CONS: Record<string, string> = {
  'क': 'ک', 'ख': 'کھ', 'ग': 'گ', 'घ': 'گھ', 'ङ': 'ن', 'च': 'چ', 'छ': 'چھ', 'ज': 'ج', 'झ': 'جھ', 'ञ': 'ن',
  'ट': 'ٹ', 'ठ': 'ٹھ', 'ड': 'ڈ', 'ढ': 'ڈھ', 'ण': 'ن', 'त': 'ت', 'थ': 'تھ', 'द': 'د', 'ध': 'دھ', 'न': 'ن',
  'प': 'پ', 'फ': 'پھ', 'ब': 'ب', 'भ': 'بھ', 'म': 'م', 'य': 'ی', 'र': 'ر', 'ल': 'ل', 'ळ': 'ل', 'व': 'و',
  'श': 'ش', 'ष': 'ش', 'स': 'س', 'ह': 'ہ',
  'क़': 'ق', 'ख़': 'خ', 'ग़': 'غ', 'ज़': 'ز', 'ड़': 'ڑ', 'ढ़': 'ڑھ', 'फ़': 'ف', 'य़': 'ی',
};
const NUKTA_OF: Record<string, string> = { 'क': 'क़', 'ख': 'ख़', 'ग': 'ग़', 'ज': 'ज़', 'ड': 'ड़', 'ढ': 'ढ़', 'फ': 'फ़', 'य': 'य़' };
const D2U_IND: Record<string, string> = {
  'अ': 'ا', 'आ': 'آ', 'इ': 'ا', 'ई': 'ای', 'उ': 'ا', 'ऊ': 'او', 'ऋ': 'ر', 'ए': 'اے', 'ऐ': 'اے', 'ओ': 'او', 'औ': 'او', 'ऑ': 'آ',
};
const D_PUNCT: Record<string, string> = { '।': '۔', '?': '؟', ',': '،', '॥': '۔' };

function devaWordToUrdu(word: string): string {
  const ch = Array.from(word.normalize('NFD'));
  let out = '';
  for (let i = 0; i < ch.length; i++) {
    let c = ch[i];
    if (ch[i + 1] === '़' && NUKTA_OF[c]) { c = NUKTA_OF[c]; i++; }
    const final = i === ch.length - 1;
    if (D2U_CONS[c]) { out += D2U_CONS[c]; continue; }
    if (D2U_IND[c]) { out += D2U_IND[c]; continue; }
    if (D_PUNCT[c]) { out += D_PUNCT[c]; continue; }
    switch (c) {
      case 'ा': out += 'ا'; break;
      case 'ि': break;
      case 'ी': out += 'ی'; break;
      case 'ु': break;
      case 'ू': out += 'و'; break;
      case 'े': case 'ै': out += final ? 'ے' : 'ی'; break;
      case 'ो': case 'ौ': out += 'و'; break;
      case 'ं': case 'ँ': out += final ? 'ں' : 'ن'; break;
      case '्': case 'ः': break;
      default: {
        const cp = c.codePointAt(0)!;
        if (cp >= 0x0966 && cp <= 0x096f) out += U_DIGITS[cp - 0x0966];
        else out += c;
      }
    }
  }
  return out.normalize('NFC');
}

/** Transliterate Devanagari text to Urdu script (consonantal, the way Urdu is written). */
export function devanagariToUrdu(text: string): string {
  return text.split(/(\s+)/).map((tok) => (/[ऀ-ॿ]/.test(tok) ? devaWordToUrdu(tok) : tok)).join('');
}
