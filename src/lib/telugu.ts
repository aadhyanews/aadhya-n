/**
 * Lightweight client-side Telugu Unicode transliteration & newsroom phrase helper
 * supporting standard RTS-style phonetic input alongside native OS Telugu keyboards.
 */

const WORD_DICTIONARY: Record<string, string> = {
  aadhya: 'ఆధ్య',
  news: 'న్యూస్',
  breaking: 'బ్రేకింగ్',
  telangana: 'తెలంగాణ',
  andhra: 'ఆంధ్ర',
  pradesh: 'ప్రదేశ్',
  hyderabad: 'హైదరాబాద్',
  vijayawada: 'విజయవాడ',
  visakhapatnam: 'విశాఖపట్నం',
  warangal: 'వరంగల్',
  tirupati: 'తిరుపతి',
  guntur: 'గుంటూరు',
  kurnool: 'కర్నూలు',
  rajahmundry: 'రాజమండ్రి',
  khammam: 'ఖమ్మం',
  karimnagar: 'కరీంనగర్',
  nizamabad: 'నిజామాబాద్',
  nellore: 'నెల్లూరు',
  kadapa: 'కడప',
  anantapur: 'అనంతపురం',
  amaravati: 'అమరావతి',
  prabhutvam: 'ప్రభుత్వం',
  mukhyamantri: 'ముఖ్యమంత్రి',
  mantri: 'మంత్రి',
  assembly: 'అసెంబ్లీ',
  police: 'పోలీసులు',
  jilla: 'జిల్లా',
  mandalam: 'మండలం',
  gramam: 'గ్రామం',
  vartalu: 'వార్తలు',
  vartha: 'వార్త',
  roju: 'రోజు',
  eroju: 'ఈరోజు',
  repu: 'రేపు',
  udayam: 'ఉదయం',
  sayantram: 'సాయంత్రం',
  varsham: 'వర్షం',
  varshalu: 'వర్షాలు',
  raitu: 'రైతు',
  raitulu: 'రైతులు',
  vidyarthulu: 'విద్యార్థులు',
  pariksha: 'పరీక్ష',
  metro: 'మెట్రో',
  rail: 'రైలు',
  bus: 'బస్సు',
  budget: 'బడ్జెట్',
  pradhana: 'ప్రధాన',
  kotta: 'కొత్త',
  prakatana: 'ప్రకటన',
  samavesham: 'సమావేశం',
  samiksha: 'సమీక్ష',
  nirnayam: 'నిర్ణయం',
  abhiyogi: 'అభియోగి',
  lo: 'లో',
  ki: 'కి',
  ku: 'కు',
  nundi: 'నుండి',
  nunchi: 'నుంచి',
  pai: 'పై',
  mariyu: 'మరియు',
  ani: 'అని',
  jarigindi: 'జరిగింది',
  chesaru: 'చేశారు',
  teliparu: 'తెలిపారు',
  vella: 'వెల్లడించారు',
};

const VOWELS: Array<[string, string, string]> = [
  ['aa', 'ఆ', 'ా'],
  ['ee', 'ఈ', 'ీ'],
  ['ii', 'ఈ', 'ీ'],
  ['oo', 'ఊ', 'ూ'],
  ['uu', 'ఊ', 'ూ'],
  ['ai', 'ఐ', 'ై'],
  ['au', 'ఔ', 'ౌ'],
  ['ou', 'ఔ', 'ౌ'],
  ['ru', 'ఋ', 'ృ'],
  ['A', 'ఆ', 'ా'],
  ['I', 'ఈ', 'ీ'],
  ['U', 'ఊ', 'ూ'],
  ['E', 'ఏ', 'ే'],
  ['O', 'ఓ', 'ో'],
  ['a', 'అ', ''],
  ['i', 'ఇ', 'ి'],
  ['u', 'ఉ', 'ు'],
  ['e', 'ఎ', 'ె'],
  ['o', 'ఒ', 'ొ'],
];

const CONSONANTS: Array<[string, string]> = [
  ['ksh', 'క్ష'],
  ['kh', 'ఖ'],
  ['gh', 'ఘ'],
  ['ch', 'చ'],
  ['Ch', 'ఛ'],
  ['jh', 'ఝ'],
  ['Th', 'ఠ'],
  ['Dh', 'ఢ'],
  ['th', 'థ'],
  ['dh', 'ధ'],
  ['ph', 'ఫ'],
  ['bh', 'భ'],
  ['sh', 'శ'],
  ['Sh', 'ష'],
  ['ng', 'ఙ'],
  ['ny', 'ఞ'],
  ['k', 'క'],
  ['g', 'గ'],
  ['c', 'చ'],
  ['j', 'జ'],
  ['T', 'ట'],
  ['D', 'డ'],
  ['N', 'ణ'],
  ['t', 'త'],
  ['d', 'ద'],
  ['n', 'న'],
  ['p', 'ప'],
  ['f', 'ఫ'],
  ['b', 'బ'],
  ['m', 'మ'],
  ['y', 'య'],
  ['r', 'ర'],
  ['l', 'ల'],
  ['L', 'ళ'],
  ['v', 'వ'],
  ['w', 'వ'],
  ['s', 'స'],
  ['S', 'శ'],
  ['h', 'హ'],
];

const VIRAMA = '్';

export function transliterateWordToTelugu(word: string): string {
  const clean = word.trim();
  if (!clean || !/^[a-zA-Z]+$/.test(clean)) return word;
  const dictHit = WORD_DICTIONARY[clean.toLowerCase()];
  if (dictHit) return dictHit;

  let out = '';
  let i = 0;
  while (i < clean.length) {
    const rest = clean.slice(i);
    if (rest.startsWith('M')) {
      out += 'ం';
      i += 1;
      continue;
    }
    const cMatch = CONSONANTS.find(([latin]) => rest.startsWith(latin));
    if (cMatch) {
      const [cLatin, cTel] = cMatch;
      i += cLatin.length;
      const afterC = clean.slice(i);
      const vMatch = VOWELS.find(([latin]) => afterC.startsWith(latin));
      if (vMatch) {
        out += cTel + vMatch[2];
        i += vMatch[0].length;
      } else if (i < clean.length) {
        out += cTel + VIRAMA;
      } else {
        out += cTel + VIRAMA;
      }
      continue;
    }
    const vMatch = VOWELS.find(([latin]) => rest.startsWith(latin));
    if (vMatch) {
      out += vMatch[1];
      i += vMatch[0].length;
      continue;
    }
    out += clean[i];
    i += 1;
  }
  return out;
}

export function transliterateSentence(text: string): string {
  return text.replace(/[a-zA-Z]+/g, (token) => transliterateWordToTelugu(token));
}

export const TELUGU_QUICK_CHIPS = [
  'బ్రేకింగ్:',
  'హైదరాబాద్:',
  'విజయవాడ:',
  'తెలంగాణ',
  'ఆంధ్రప్రదేశ్',
  'ఆధ్య న్యూస్',
  'ప్రత్యేక కథనం',
  'ముఖ్యమంత్రి',
  'ప్రభుత్వం',
  'పోలీసులు',
  'రైతులు',
  'విద్యార్థులు',
  '— ఆధ్య న్యూస్ ప్రతినిధి',
];
