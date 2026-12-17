// Keyword → sign dictionary (BRIEF house style: "when a lyric names something, show it").
// दिल → heart, दर्द → breaking heart, देख → eye, ख्वाब → dream bubble, ...
// Matches Devanagari stems with Hindi inflection suffixes, romanised Hinglish forms, English words,
// and Urdu-script tokens (transliterated to Devanagari first).
import type { Word } from '@s47/core';
import { normalizeToken } from './script.ts';
import { urduToDevanagari } from './align/urduTranslit.ts';
import { skeleton } from './align/skeleton.ts';

export interface SignEntry {
  /** Sticker id (vector-drawn by `drawSticker` when known, else the emoji is drawn on a die-cut disc). */
  id: string;
  emoji: string;
  label: string;
  /** Devanagari stems (inflected forms are matched with Hindi suffixes). */
  deva: string[];
  /** Romanised Hinglish stems. */
  roman: string[];
  /** English words. */
  en?: string[];
}

/** The dictionary (72 entries). Order matters only for ties: the first matching entry wins. */
export const SIGNS: readonly SignEntry[] = [
  { id: 'heart', emoji: '❤️', label: 'dil / pyaar', deva: ['दिल', 'प्यार', 'इश्क', 'इश्क़', 'मोहब्बत', 'प्रेम', 'मुहब्बत'], roman: ['dil', 'pyaar', 'pyar', 'ishq', 'mohabbat', 'muhabbat', 'prem'], en: ['heart', 'love'] },
  { id: 'heart-break', emoji: '💔', label: 'dard', deva: ['दर्द', 'टूट', 'ग़म', 'गम', 'ज़ख्म', 'ज़ख़्म', 'जख्म', 'तड़प', 'चोट'], roman: ['dard', 'toot', 'tuta', 'toota', 'gham', 'zakhm', 'tadap', 'chot'], en: ['heartbreak', 'pain', 'broken', 'hurt'] },
  { id: 'eye', emoji: '👁️', label: 'dekh', deva: ['देख', 'नज़र', 'नजर', 'आँख', 'आंख', 'निगाह', 'नैन'], roman: ['dekh', 'nazar', 'najar', 'aankh', 'ankh', 'nigah', 'nigaah', 'nain'], en: ['eye', 'eyes', 'look', 'see', 'watch'] },
  { id: 'dream-bubble', emoji: '💭', label: 'khwab', deva: ['ख्वाब', 'ख़्वाब', 'सपना', 'सपने', 'स्वप्न'], roman: ['khwab', 'khwaab', 'khawab', 'sapna', 'sapne', 'sapnon'], en: ['dream', 'dreams'] },
  { id: 'tear', emoji: '💧', label: 'aansu', deva: ['आँसू', 'आंसू', 'अश्क', 'आसू'], roman: ['aansu', 'ansu', 'aansoo', 'ashk'], en: ['tear', 'tears'] },
  { id: 'cry', emoji: '😢', label: 'rona', deva: ['रो', 'रुला', 'रोना'], roman: ['rona', 'roya', 'roye', 'rula', 'rulaya'], en: ['cry', 'crying', 'cried'] },
  { id: 'laugh', emoji: '😂', label: 'hansi', deva: ['हँसी', 'हंसी', 'हँस', 'हंस', 'हसी', 'ठहाका'], roman: ['hansi', 'hasi', 'hans', 'thahaka'], en: ['laugh', 'laughing', 'lol'] },
  { id: 'smile', emoji: '😊', label: 'muskaan', deva: ['मुस्कान', 'मुस्कुरा', 'मुस्करा'], roman: ['muskaan', 'muskan', 'muskura', 'muskurakar', 'muskurana'], en: ['smile', 'smiling'] },
  { id: 'moon', emoji: '🌙', label: 'chaand', deva: ['चाँद', 'चांद', 'चंदा', 'चन्द्र', 'चंद्रमा'], roman: ['chand', 'chaand', 'chanda'], en: ['moon'] },
  { id: 'sun', emoji: '☀️', label: 'suraj', deva: ['सूरज', 'धूप', 'सूर्य'], roman: ['suraj', 'sooraj', 'dhoop', 'dhup'], en: ['sun', 'sunshine', 'sunny'] },
  { id: 'rain', emoji: '🌧️', label: 'baarish', deva: ['बारिश', 'बरसात', 'सावन', 'बरस'], roman: ['barish', 'baarish', 'barsaat', 'barsat', 'sawan', 'saawan', 'baras'], en: ['rain', 'raining', 'rainy'] },
  { id: 'cloud', emoji: '☁️', label: 'badal', deva: ['बादल', 'घटा'], roman: ['badal', 'baadal', 'ghata'], en: ['cloud', 'clouds'] },
  { id: 'fire', emoji: '🔥', label: 'aag', deva: ['आग', 'अंगार', 'शोला', 'शोले', 'ज्वाला'], roman: ['aag', 'angaar', 'shola', 'shole'], en: ['fire', 'flame', 'flames', 'burn'] },
  { id: 'money', emoji: '💰', label: 'paisa', deva: ['पैसा', 'पैसे', 'रुपया', 'रुपये', 'रुपए', 'दौलत', 'धन'], roman: ['paisa', 'paise', 'paisa', 'rupaya', 'rupaye', 'rupees', 'daulat'], en: ['money', 'cash', 'rich'] },
  { id: 'house', emoji: '🏠', label: 'ghar', deva: ['घर', 'मकान', 'आशियाना'], roman: ['ghar', 'makaan', 'makan', 'ashiyana'], en: ['home', 'house'] },
  { id: 'mother', emoji: '🤱', label: 'maa', deva: ['माँ', 'मां', 'माता', 'अम्मी', 'मम्मी', 'मइया'], roman: ['maa', 'ammi', 'mummy', 'mumma', 'mata', 'maiya'], en: ['mother', 'mom', 'mum'] },
  { id: 'father', emoji: '👨', label: 'papa', deva: ['पापा', 'पिता', 'बाप', 'अब्बू', 'बाबा'], roman: ['papa', 'pita', 'baap', 'abbu', 'baba'], en: ['father', 'dad', 'daddy'] },
  { id: 'friends', emoji: '👫', label: 'dost', deva: ['दोस्त', 'दोस्ती', 'यार', 'यारी', 'मित्र'], roman: ['dost', 'dosti', 'yaar', 'yaari', 'yaaro', 'mitra'], en: ['friend', 'friends', 'friendship', 'bro'] },
  { id: 'anger', emoji: '😡', label: 'gussa', deva: ['गुस्सा', 'ग़ुस्सा', 'गुस्से', 'क्रोध', 'नाराज़', 'नाराज'], roman: ['gussa', 'ghussa', 'gusse', 'naraz', 'naaraz'], en: ['angry', 'anger', 'mad'] },
  { id: 'road', emoji: '🛣️', label: 'raasta', deva: ['रास्ता', 'रास्ते', 'राह', 'सड़क', 'सफ़र', 'सफर', 'मंज़िल', 'मंजिल'], roman: ['raasta', 'rasta', 'raaste', 'raste', 'raah', 'sadak', 'safar', 'manzil'], en: ['road', 'path', 'journey', 'travel'] },
  { id: 'star', emoji: '⭐', label: 'taara', deva: ['तारा', 'तारे', 'सितारा', 'सितारे', 'तारों'], roman: ['taara', 'tara', 'taare', 'tare', 'sitara', 'sitare', 'sitaare'], en: ['star', 'stars'] },
  { id: 'flower', emoji: '🌹', label: 'phool', deva: ['फूल', 'गुलाब', 'कली', 'गुल'], roman: ['phool', 'phul', 'gulab', 'gulaab', 'kali'], en: ['flower', 'flowers', 'rose'] },
  { id: 'music', emoji: '🎵', label: 'gaana', deva: ['गाना', 'गाने', 'गीत', 'संगीत', 'सुर', 'धुन', 'नग़मा'], roman: ['gaana', 'gana', 'gaane', 'geet', 'sangeet', 'dhun', 'nagma'], en: ['song', 'music', 'sing'] },
  { id: 'dance', emoji: '💃', label: 'naach', deva: ['नाच', 'नाचना', 'डांस', 'ठुमका'], roman: ['naach', 'nach', 'nachna', 'thumka'], en: ['dance', 'dancing'] },
  { id: 'clock', emoji: '⏰', label: 'waqt', deva: ['वक्त', 'वक़्त', 'समय', 'घड़ी', 'लम्हा', 'लम्हे', 'पल'], roman: ['waqt', 'vaqt', 'samay', 'ghadi', 'lamha', 'lamhe', 'pal'], en: ['time', 'clock', 'moment'] },
  { id: 'night', emoji: '🌃', label: 'raat', deva: ['रात', 'रातें', 'शाम'], roman: ['raat', 'raatein', 'shaam'], en: ['night', 'tonight', 'evening'] },
  { id: 'morning', emoji: '🌅', label: 'subah', deva: ['सुबह', 'सवेरा', 'सवेरे', 'भोर'], roman: ['subah', 'subha', 'savera', 'savere', 'bhor'], en: ['morning', 'sunrise'] },
  { id: 'sky', emoji: '🌌', label: 'aasmaan', deva: ['आसमान', 'आसमां', 'आसमाँ', 'गगन', 'अंबर', 'फ़लक'], roman: ['aasmaan', 'asmaan', 'aasman', 'asman', 'gagan', 'ambar', 'falak'], en: ['sky', 'heaven'] },
  { id: 'sea', emoji: '🌊', label: 'samandar', deva: ['समंदर', 'समुंदर', 'समुद्र', 'सागर', 'लहर', 'लहरें'], roman: ['samandar', 'samundar', 'sagar', 'saagar', 'lehar', 'lehrein'], en: ['sea', 'ocean', 'wave', 'waves'] },
  { id: 'river', emoji: '🏞️', label: 'nadi', deva: ['नदी', 'दरिया', 'नदिया'], roman: ['nadi', 'nadiya', 'dariya', 'darya'], en: ['river'] },
  { id: 'mountain', emoji: '⛰️', label: 'pahaad', deva: ['पहाड़', 'पर्वत', 'पहाड़ों'], roman: ['pahad', 'pahaad', 'parvat'], en: ['mountain', 'mountains'] },
  { id: 'tree', emoji: '🌳', label: 'ped', deva: ['पेड़', 'वृक्ष', 'जंगल'], roman: ['ped', 'jungle', 'jangal'], en: ['tree', 'trees', 'forest'] },
  { id: 'bird', emoji: '🐦', label: 'panchhi', deva: ['पंछी', 'चिड़िया', 'परिंदा', 'परिंदे', 'पंख'], roman: ['panchhi', 'panchi', 'chidiya', 'parinda', 'parinde', 'pankh'], en: ['bird', 'birds', 'fly', 'wings'] },
  { id: 'wind', emoji: '🌬️', label: 'hawa', deva: ['हवा', 'हवाएँ', 'पवन', 'झोंका'], roman: ['hawa', 'hava', 'hawayein', 'pawan', 'jhonka'], en: ['wind', 'breeze'] },
  { id: 'world', emoji: '🌍', label: 'duniya', deva: ['दुनिया', 'जहान', 'जहां', 'संसार'], roman: ['duniya', 'dunia', 'jahan', 'jahaan', 'sansaar'], en: ['world', 'earth'] },
  { id: 'pray', emoji: '🙏', label: 'rab', deva: ['भगवान', 'ख़ुदा', 'खुदा', 'रब', 'ईश्वर', 'अल्लाह', 'मौला', 'दुआ', 'प्रार्थना'], roman: ['bhagwan', 'khuda', 'rab', 'ishwar', 'allah', 'maula', 'dua', 'duaa'], en: ['god', 'pray', 'prayer', 'bless'] },
  { id: 'kiss', emoji: '💋', label: 'chumma', deva: ['चूम', 'चुम्मा', 'चुंबन'], roman: ['choom', 'chumma'], en: ['kiss', 'kisses'] },
  { id: 'hug', emoji: '🤗', label: 'gale', deva: ['गले', 'बाहों', 'बाँहों', 'आगोश'], roman: ['gale', 'baahon', 'bahon', 'aagosh'], en: ['hug', 'embrace'] },
  { id: 'skull', emoji: '💀', label: 'maut', deva: ['मौत', 'मर', 'मरना', 'मृत्यु', 'मुर्दा'], roman: ['maut', 'marna', 'mar', 'murda'], en: ['death', 'dead', 'die', 'died'] },
  { id: 'sprout', emoji: '🌱', label: 'zindagi', deva: ['ज़िंदगी', 'जिंदगी', 'ज़िन्दगी', 'जीवन'], roman: ['zindagi', 'jindagi', 'zindagii', 'jeevan'], en: ['life', 'alive'] },
  { id: 'heartbeat', emoji: '💓', label: 'dhadkan', deva: ['धड़कन', 'धड़क', 'धड़कने'], roman: ['dhadkan', 'dhadak', 'dhadkane'], en: ['heartbeat', 'beat'] },
  { id: 'lonely', emoji: '🥀', label: 'tanha', deva: ['अकेला', 'अकेले', 'अकेली', 'तन्हा', 'तन्हाई', 'तनहा'], roman: ['akela', 'akele', 'akeli', 'tanha', 'tanhaai', 'tanhai'], en: ['alone', 'lonely'] },
  { id: 'phone', emoji: '📱', label: 'phone', deva: ['फ़ोन', 'फोन', 'मोबाइल'], roman: ['phone', 'fone', 'mobile'], en: ['phone', 'call', 'mobile'] },
  { id: 'car', emoji: '🚗', label: 'gaadi', deva: ['गाड़ी', 'कार', 'गाडी'], roman: ['gaadi', 'gadi', 'car'], en: ['car', 'drive'] },
  { id: 'bike', emoji: '🏍️', label: 'bike', deva: ['बाइक', 'मोटरसाइकिल'], roman: ['bike'], en: ['bike', 'motorcycle', 'ride'] },
  { id: 'food', emoji: '🍛', label: 'khana', deva: ['खाना', 'रोटी', 'भूख'], roman: ['khana', 'khaana', 'roti', 'bhookh', 'bhuk'], en: ['food', 'eat', 'hungry'] },
  { id: 'tea', emoji: '☕', label: 'chai', deva: ['चाय', 'कॉफ़ी', 'कॉफी'], roman: ['chai', 'chay', 'coffee'], en: ['tea', 'coffee'] },
  { id: 'books', emoji: '📚', label: 'padhai', deva: ['पढ़ाई', 'किताब', 'स्कूल', 'कॉलेज', 'पढ़'], roman: ['padhai', 'kitaab', 'kitab', 'school', 'college', 'padh'], en: ['study', 'book', 'books', 'exam'] },
  { id: 'crown', emoji: '👑', label: 'raja', deva: ['राजा', 'बादशाह', 'महाराज', 'शहंशाह', 'रानी', 'महारानी'], roman: ['raja', 'badshah', 'baadshah', 'maharaj', 'shahenshah', 'rani', 'maharani'], en: ['king', 'queen', 'royal', 'boss'] },
  { id: 'gift', emoji: '🎁', label: 'tohfa', deva: ['तोहफ़ा', 'तोहफा', 'तोहफ़े', 'उपहार'], roman: ['tohfa', 'tohfe', 'uphaar'], en: ['gift', 'present', 'surprise'] },
  { id: 'party', emoji: '🎉', label: 'jashn', deva: ['जश्न', 'पार्टी', 'त्योहार', 'मस्ती', 'धमाल'], roman: ['jashn', 'party', 'tyohar', 'masti', 'dhamaal', 'dhamal'], en: ['party', 'celebrate', 'celebration', 'fun'] },
  { id: 'trophy', emoji: '🏆', label: 'jeet', deva: ['जीत', 'जीता', 'जीतना', 'कामयाब', 'कामयाबी'], roman: ['jeet', 'jeeta', 'jeetna', 'kamyab', 'kaamyabi'], en: ['win', 'won', 'winner', 'victory', 'success'] },
  { id: 'scared', emoji: '😱', label: 'darr', deva: ['डर', 'ख़ौफ़', 'खौफ', 'भय'], roman: ['darr', 'khauf', 'bhay'], en: ['fear', 'scared', 'afraid', 'horror'] },
  { id: 'secret', emoji: '🤫', label: 'raaz', deva: ['राज़', 'राज', 'रहस्य', 'छुपा', 'छिपा'], roman: ['raaz', 'raz', 'rahasya', 'chhupa', 'chupa'], en: ['secret', 'hidden', 'hide'] },
  { id: 'promise', emoji: '🤞', label: 'waada', deva: ['वादा', 'वादे', 'क़सम', 'कसम', 'वचन'], roman: ['waada', 'wada', 'vaada', 'waade', 'kasam', 'qasam', 'vachan'], en: ['promise', 'swear'] },
  { id: 'hourglass', emoji: '⏳', label: 'intezaar', deva: ['इंतज़ार', 'इंतजार', 'इन्तज़ार', 'प्रतीक्षा'], roman: ['intezaar', 'intezar', 'intazar', 'intzaar'], en: ['wait', 'waiting'] },
  { id: 'camera', emoji: '📸', label: 'yaad', deva: ['याद', 'यादें', 'यादों'], roman: ['yaad', 'yaadein', 'yaadon', 'yad'], en: ['memory', 'memories', 'remember'] },
  { id: 'sleep', emoji: '😴', label: 'neend', deva: ['नींद', 'सो', 'सोना', 'सपनों'], roman: ['neend', 'nind', 'sona', 'soja'], en: ['sleep', 'sleeping', 'tired'] },
  { id: 'drink', emoji: '🍺', label: 'daaru', deva: ['शराब', 'दारू', 'जाम', 'नशा', 'नशे'], roman: ['sharab', 'sharaab', 'daaru', 'daru', 'nasha', 'nashe'], en: ['drink', 'drunk', 'alcohol', 'beer'] },
  { id: 'city', emoji: '🏙️', label: 'shehar', deva: ['शहर', 'नगर', 'मुंबई', 'दिल्ली'], roman: ['shehar', 'sheher', 'shahar', 'mumbai', 'delhi'], en: ['city', 'town'] },
  { id: 'village', emoji: '🏡', label: 'gaon', deva: ['गाँव', 'गांव', 'गाव'], roman: ['gaon', 'gaanv', 'gaav'], en: ['village'] },
  { id: 'sad', emoji: '😔', label: 'udaas', deva: ['उदास', 'उदासी', 'दुखी', 'दुख', 'दुःख'], roman: ['udaas', 'udas', 'udaasi', 'dukhi', 'dukh'], en: ['sad', 'sadness', 'upset'] },
  { id: 'happy', emoji: '😄', label: 'khushi', deva: ['ख़ुशी', 'खुशी', 'खुश', 'ख़ुश', 'आनंद'], roman: ['khushi', 'khush', 'anand'], en: ['happy', 'happiness', 'joy'] },
  { id: 'shy', emoji: '🙈', label: 'sharm', deva: ['शर्म', 'शरम', 'शर्माना', 'शरमा'], roman: ['sharm', 'sharam', 'sharma', 'sharmana'], en: ['shy', 'shame', 'blush'] },
  { id: 'storm', emoji: '⛈️', label: 'toofan', deva: ['तूफ़ान', 'तूफान', 'आँधी', 'आंधी', 'बिजली'], roman: ['toofan', 'tufaan', 'toofaan', 'aandhi', 'bijli'], en: ['storm', 'thunder', 'lightning'] },
  { id: 'slap', emoji: '🖐️', label: 'thappad', deva: ['थप्पड़', 'चांटा', 'तमाचा'], roman: ['thappad', 'chaanta', 'tamacha'], en: ['slap'] },
  { id: 'butterfly', emoji: '🦋', label: 'titli', deva: ['तितली', 'तितलियाँ'], roman: ['titli', 'titliyan'], en: ['butterfly', 'butterflies'] },
  { id: 'rainbow', emoji: '🌈', label: 'indradhanush', deva: ['इंद्रधनुष', 'सतरंगी', 'रंग'], roman: ['satrangi', 'rang', 'indradhanush'], en: ['rainbow', 'colour', 'color', 'colors'] },
  { id: 'ring', emoji: '💍', label: 'shaadi', deva: ['शादी', 'ब्याह', 'दुल्हन', 'दूल्हा', 'सगाई'], roman: ['shaadi', 'shadi', 'byaah', 'dulhan', 'dulha', 'sagai'], en: ['wedding', 'marry', 'bride', 'ring'] },
  { id: 'letter', emoji: '✉️', label: 'khat', deva: ['ख़त', 'खत', 'चिट्ठी', 'पैग़ाम', 'पैगाम', 'संदेश'], roman: ['khat', 'chitthi', 'chithi', 'paigaam', 'sandesh'], en: ['letter', 'message', 'text'] },
  { id: 'sparkle', emoji: '✨', label: 'jaadu', deva: ['जादू', 'चमक', 'रोशनी', 'उजाला', 'नूर'], roman: ['jaadu', 'jadu', 'chamak', 'roshni', 'ujala', 'noor'], en: ['magic', 'shine', 'light', 'glow'] },
  { id: 'muscle', emoji: '💪', label: 'taakat', deva: ['ताक़त', 'ताकत', 'हिम्मत', 'जोश'], roman: ['taakat', 'taqat', 'himmat', 'josh'], en: ['strong', 'strength', 'power', 'courage'] },
];

/** Hindi inflection / postposition endings allowed after a Devanagari stem (normalised: no anusvara). */
const DEVA_SUFFIXES = new Set(['', 'ा', 'ी', 'े', 'ो', 'ों', 'ें', 'ाँ', 'ां', 'ना', 'ने', 'नी', 'ता', 'ती', 'ते', 'कर', 'के', 'या', 'ये', 'यी', 'ई', 'ए', 'ओ',
  'ाओ', 'ूँ', 'ू', 'ाई', 'वा', 'वाला', 'वाले', 'वाली', 'ाएँ', 'ाएं', 'ियाँ', 'ियां', 'ियों', 'ाने', 'ाना', 'ाता', 'ाती', 'ाते', 'ाया', 'ाये', 'ों', 'ें', 'ीं', 'ते', 'ेंगे', 'ेगा', 'ेगी', 'ूंगा', 'ूँगा']
  .map((s) => normalizeToken(s)));
const ROMAN_SUFFIXES = ['', 'a', 'i', 'e', 'o', 'on', 'en', 'ein', 'na', 'ne', 'ni', 'ta', 'ti', 'te', 'kar', 'ke', 'ya', 'ye', 's', 'es', 'y', 'ing', 'ed', 'ly', 'oon'];

const EN_SUFFIXES = ['', 's', 'es', 'ing', 'ed'];
/** Real words that look like stem + suffix but mean something else. */
const EXCLUDE = new Set(['आगे', 'range', 'sure', 'made', 'stared', 'paled'].map((s) => normalizeToken(s)));

interface Indexed { stem: string; entry: SignEntry; deva: boolean; en: boolean }
let INDEX: Indexed[] | null = null;
function index(): Indexed[] {
  if (INDEX) return INDEX;
  const out: Indexed[] = [];
  for (const e of SIGNS) {
    for (const d of e.deva) out.push({ stem: normalizeToken(d), entry: e, deva: true, en: false });
    for (const r of e.roman) out.push({ stem: r.toLowerCase(), entry: e, deva: false, en: false });
    for (const r of e.en ?? []) out.push({ stem: r.toLowerCase(), entry: e, deva: false, en: true });
  }
  // longest stems first so "दिलवाले" hits दिल not द, and "dard" beats "dar"
  out.sort((a, b) => b.stem.length - a.stem.length);
  return (INDEX = out);
}

let SK_INDEX: Map<string, Indexed> | null = null;
/** Consonant skeleton → entry for Devanagari stems (first entry wins on collisions). */
function skeletonIndex(): Map<string, Indexed> {
  if (SK_INDEX) return SK_INDEX;
  const m = new Map<string, Indexed>();
  for (const ix of [...index()].reverse()) if (ix.deva) { const sk = skeleton(ix.stem); if (sk.length >= 2) m.set(sk, ix); }
  // entries earlier in SIGNS should win: rebuild in dictionary order
  const ordered = new Map<string, Indexed>();
  for (const e of SIGNS) for (const d of e.deva) { const sk = skeleton(d); const ix = m.get(sk); if (sk.length >= 2 && ix && !ordered.has(sk)) ordered.set(sk, { ...ix, entry: e, stem: normalizeToken(d) }); }
  return (SK_INDEX = ordered);
}

export interface SignHit { id: string; emoji: string; label: string; stem: string }

/**
 * Look up a word in the sign dictionary. Handles Devanagari inflections (देखकर → eye, दिलों → heart),
 * nukta/anusvara variants (ख़्वाब = ख्वाब, आंख = आँख), Hinglish (dekh, khwaab), English and
 * Urdu-script tokens (دل → दल ... matched through transliteration where possible).
 */
export function findSign(word: string): SignHit | undefined {
  let w = word;
  if (/[؀-ۿ]/.test(w)) {
    // Urdu does not write short vowels, so match on the consonant skeleton of the bare word first.
    const sk = skeleton(w);
    if (sk.length >= 2) {
      const hit = skeletonIndex().get(sk);
      if (hit) return { id: hit.entry.id, emoji: hit.entry.emoji, label: hit.entry.label, stem: hit.stem };
    }
    w = urduToDevanagari(w);
  }
  const n = normalizeToken(w);
  if (!n || EXCLUDE.has(n)) return undefined;
  const isDeva = /[ऀ-ॿ]/.test(n);
  for (const ix of index()) {
    if (ix.deva !== isDeva) continue;
    if (!n.startsWith(ix.stem)) continue;
    const rest = n.slice(ix.stem.length);
    if (isDeva ? DEVA_SUFFIXES.has(rest) : (ix.en ? EN_SUFFIXES : ROMAN_SUFFIXES).includes(rest)) {
      return { id: ix.entry.id, emoji: ix.entry.emoji, label: ix.entry.label, stem: ix.stem };
    }
  }
  return undefined;
}

/** Set `sign` on every word that hits the dictionary (returns new Word objects; existing signs are kept). */
export function annotateSigns<T extends Word>(words: readonly T[]): T[] {
  return words.map((w) => {
    if (w.sign) return w;
    const hit = findSign(w.w);
    return hit ? { ...w, sign: hit.id } : w;
  });
}

/** Entry for a sticker id. */
export function signById(id: string): SignEntry | undefined { return SIGNS.find((s) => s.id === id); }
