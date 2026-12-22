// Deterministic Quốc Ngữ -> IPA transcription for Chữ Nôm entries in 諧聲域 (/series & /phonetics).
//
// Varieties & primary sources:
// - `hanoi` (北方音 / Northern Vietnamese, Hanoi):
//   Kirby, James P. (2011), "Vietnamese (Hanoi Vietnamese)", JIPA 41(3): 381–392;
//   Thompson, Laurence C. (1965), A Vietnamese Reference Grammar;
//   Wiktionary Module:vi-pron (hn).
// - `saigon` (南方音 / Southern Vietnamese, Saigon / Ho Chi Minh City):
//   Thompson (1965); Nguyễn Đình-Hoà (1997), Vietnamese; Huỳnh Công Tín (2003);
//   Wiktionary Module:vi-pron (hcmc).
// - `jing` (京族三島音 / Gin / Jing of Fangchenggang: Wanwei, Wutou, Shanxin):
//   歐陽覺亞・程方・喻翠容 (1984), 《京語簡志》 (民族出版社);
//   韋樹關 (2006), 〈中國京語的變異〉, 《廣西民族大學學報》;
//   韋樹關 (2009), 《京語研究》 (廣西民族出版社);
//   王連清 (1983), 〈京語概況〉, 《民族語文》.
//
// Source fidelity for `jing`:
// Only regular attested phonological correspondences from Quốc Ngữ are transcribed.
// Lexically split initials (`tr` -> /t/ or /j/; `nh` -> /ɲ/ or /j/), non-velar/non-glottal
// labial medials (whose `-w-` reflex varies across words), and finals absent from or
// unattested in the 104-final inventory of 《京語簡志》/《京語研究》 (such as `ênh`/`êch`,
// `âng`/`âc`, `ưi`/`ưm`/`ưn`/`ưp`/`ưt`) return `null` rather than guessing.

/** @typedef {'hanoi' | 'saigon' | 'jing'} ActiveNomIpaVariety */
/** @typedef {ActiveNomIpaVariety | 'off'} NomIpaVariety */
/** @typedef {{ id: ActiveNomIpaVariety, labelKey: string }} NomIpaScheme */
/** @typedef {{ initial: string, final: string, tone: 1 | 2 | 3 | 4 | 5 | 6, checked: boolean }} ParsedVietnameseSyllable */
/** @typedef {{ hanoi: string | null, saigon: string | null, jing: string | null }} NomIpaSet */

/** @type {readonly NomIpaScheme[]} */
export const NOM_IPA_VARIETIES = [
  { id: 'hanoi', labelKey: 'nomIpa.hanoi' },
  { id: 'saigon', labelKey: 'nomIpa.saigon' },
  { id: 'jing', labelKey: 'nomIpa.jing' },
]

/** @type {ActiveNomIpaVariety} */
export const DEFAULT_NOM_IPA_VARIETY = 'hanoi'

/** @type {ReadonlySet<string>} */
const VARIETY_IDS = new Set(NOM_IPA_VARIETIES.map(v => v.id))

/** @param {string} id @returns {id is NomIpaVariety} */
export function isNomIpaVariety(id) {
  return id === 'off' || VARIETY_IDS.has(id)
}

/** @type {Record<string, 2 | 3 | 4 | 5 | 6>} */
const TONE_MARKS = {
  '\u0300': 2, // huyền (grave)
  '\u0301': 3, // sắc (acute)
  '\u0309': 4, // hỏi (hook above)
  '\u0303': 5, // ngã (tilde)
  '\u0323': 6, // nặng (dot below)
}

const INITIALS = [
  'ngh',
  'ch', 'gh', 'gi', 'kh', 'ng', 'nh', 'ph', 'th', 'tr',
  'b', 'c', 'd', 'đ', 'g', 'h', 'k', 'l', 'm', 'n', 'p', 'q', 'r', 's', 't', 'v', 'x',
]

// Hanoi & Saigon tone contours (Chao tone letters, matching Wiktionary Module:vi-pron & Kirby 2011).
// Jing tones (歐陽覺亞 1984 / 韋樹關 2006, 2009):
//   ngang 33, huyền 31, hỏi/ngã merged 214, sắc 35 (smooth & checked), nặng 11 (smooth) / 22 (checked).
/** @type {Record<ActiveNomIpaVariety, Record<1 | 2 | 3 | 4 | 5 | 6, string>>} */
const SMOOTH_TONES = {
  hanoi:  { 1: '˧˧', 2: '˨˩', 3: '˧˦', 4: '˧˩', 5: '˦ˀ˥', 6: '˧˨ʔ' },
  saigon: { 1: '˧˧', 2: '˨˩', 3: '˦˥', 4: '˨˩˦', 5: '˨˩˦', 6: '˨˩˨' },
  jing:   { 1: '˧˧', 2: '˧˩', 3: '˧˥', 4: '˨˩˦', 5: '˨˩˦', 6: '˩˩' },
}

/** @type {Record<ActiveNomIpaVariety, Partial<Record<1 | 2 | 3 | 4 | 5 | 6, string>>>} */
const CHECKED_TONES = {
  hanoi:  { 3: '˧˦', 6: '˧˨ʔ' },
  saigon: { 3: '˦˥', 6: '˨˩˨' },
  jing:   { 3: '˧˥', 6: '˨˨' },
}

/** @type {Record<string, [string, string]>} [hanoi, saigon] */
const VN_INITIALS = {
  '':   ['ʔ', 'ʔ'],
  b:    ['ɓ', 'ɓ'],
  c:    ['k', 'k'],
  ch:   ['tɕ', 'c'],
  d:    ['z', 'j'],
  đ:    ['ɗ', 'ɗ'],
  g:    ['ɣ', 'ɣ'],
  gh:   ['ɣ', 'ɣ'],
  gi:   ['z', 'j'],
  h:    ['h', 'h'],
  k:    ['k', 'k'],
  kh:   ['x', 'kʰ'],
  l:    ['l', 'l'],
  m:    ['m', 'm'],
  n:    ['n', 'n'],
  ng:   ['ŋ', 'ŋ'],
  ngh:  ['ŋ', 'ŋ'],
  nh:   ['ɲ', 'ɲ'],
  p:    ['p', 'p'],
  ph:   ['f', 'f'],
  q:    ['k', 'k'],
  r:    ['z', 'ɹ'],
  s:    ['s', 'ʂ'],
  t:    ['t', 't'],
  th:   ['tʰ', 'tʰ'],
  tr:   ['tɕ', 'ʈ'],
  v:    ['v', 'v'],
  x:    ['s', 's'],
}

// Attested regular Jing initials (歐陽覺亞 1984; 韋樹關 2006, 2009).
// `tr` (/t/ or /j/) and `nh` (/ɲ/ or /j/) are lexically split in Jing and omitted here.
/** @type {Record<string, string | null>} */
const JING_INITIALS = {
  '':   'ʔ',
  b:    'ɓ',
  c:    'k',
  ch:   'ts',
  d:    'j',
  đ:    'ɗ',
  g:    'ɣ',
  gh:   'ɣ',
  gi:   'j',
  h:    'h',
  k:    'k',
  kh:   'kʰ',
  l:    'l',
  m:    'm',
  n:    'n',
  ng:   'ŋ',
  ngh:  'ŋ',
  nh:   null,
  p:    null,
  ph:   'f',
  q:    'k',
  r:    'j',
  s:    'tʰ',
  t:    't',
  th:   'tʰ',
  tr:   null,
  v:    'v',
  x:    's',
}

// Velar/glottal initials that preserve labialization (-ʷ) in Jing (韋樹關 2006, 2009).
const JING_LABIALIZABLE_INITIALS = new Set(['', 'c', 'k', 'q', 'kh', 'ng', 'ngh', 'g', 'gh', 'h'])

// Saigon/HCMC optional medial /w/ initials (Module:vi-pron).
const SAIGON_OPT_W_INITIALS = new Set(['ch', 'd', 'l', 's', 't', 'th', 'tr', 'x'])

// [hanoi, saigon] finals from Wiktionary Module:vi-pron (Kirby 2011; Thompson 1965).
/** @type {Record<string, [string, string]>} */
const VN_FINALS = {
  a: ['aː', 'aː'], ac: ['aːk̚', 'aːk̚'], ach: ['ajk̟̚', 'at̚'], ai: ['aːj', 'aːj'],
  am: ['aːm', 'aːm'], an: ['aːn', 'aːŋ'], ang: ['aːŋ', 'aːŋ'], anh: ['ajŋ̟', 'an'],
  ao: ['aːw', 'aːw'], ap: ['aːp̚', 'aːp̚'], at: ['aːt̚', 'aːk̚'], au: ['aw', 'aw'], ay: ['aj', 'aj'],
  ăc: ['ak̚', 'ak̚'], ăm: ['am', 'am'], ăn: ['an', 'aŋ'], ăng: ['aŋ', 'aŋ'], ăp: ['ap̚', 'ap̚'], ăt: ['at̚', 'ak̚'],
  â: ['ə', 'ə'], âc: ['ək̚', 'ək̚'], âm: ['əm', 'əm'], ân: ['ən', 'əŋ'], âng: ['əŋ', 'əŋ'],
  âp: ['əp̚', 'əp̚'], ât: ['ət̚', 'ək̚'], âu: ['əw', 'əw'], ây: ['əj', 'əj'],
  e: ['ɛ', 'ɛ'], ec: ['ɛk̚', 'ɛk̚'], em: ['ɛm', 'ɛm'], en: ['ɛn', 'ɛŋ'], eng: ['ɛŋ', 'ɛŋ'],
  eo: ['ɛw', 'ɛw'], ep: ['ɛp̚', 'ɛp̚'], et: ['ɛt̚', 'ɛk̚'],
  ê: ['e', 'ej'], êc: ['ek̚', 'ek̚'], êch: ['əjk̟̚', 'əːt̚'], êm: ['em', 'em'], ên: ['en', 'əːn'],
  êng: ['eŋ', 'eŋ'], ênh: ['əjŋ̟', 'əːn'], êp: ['ep̚', 'ep̚'], êt: ['et̚', 'əːt̚'], êu: ['ew', 'ew'],
  i: ['i', 'ɪj'], ia: ['iə', 'iə'], ic: ['ik̟̚', 'ik̟̚'], ich: ['ik̟̚', 'ɨt̚'],
  iêc: ['iək̚', 'iək̚'], iêm: ['iəm', 'im'], iên: ['iən', 'iəŋ'], iêng: ['iəŋ', 'iəŋ'],
  iêp: ['iəp̚', 'ip̚'], iêt: ['iət̚', 'iək̚'], iêu: ['iəw', 'iw'],
  im: ['im', 'im'], in: ['in', 'ɨn'], inh: ['iŋ̟', 'ɨn'], ip: ['ip̚', 'ip̚'], it: ['it̚', 'ɨt̚'], iu: ['iw', 'iw'],
  o: ['ɔ', 'ɔ'], oa: ['waː', 'waː'], oac: ['waːk̚', 'waːk̚'], oach: ['wajk̟̚', 'wat̚'],
  oai: ['waːj', 'waːj'], oam: ['waːm', 'waːm'], oan: ['waːn', 'waːŋ'], oang: ['waːŋ', 'waːŋ'],
  oanh: ['wajŋ̟', 'wan'], oao: ['waːw', 'waːw'], oap: ['waːp̚', 'waːp̚'], oat: ['waːt̚', 'waːk̚'], oay: ['waj', 'waj'],
  oă: ['wa', 'wa'], oăc: ['wak̚', 'wak̚'], oăm: ['wam', 'wam'], oăn: ['wan', 'waŋ'],
  oăng: ['waŋ', 'waŋ'], oăp: ['wap̚', 'wap̚'], oăt: ['wat̚', 'wak̚'],
  oc: ['awk͡p̚', 'awk͡p̚'], oe: ['wɛ', 'wɛ'], oem: ['wɛm', 'wɛm'], oen: ['wɛn', 'wɛŋ'],
  oeo: ['wɛw', 'wɛw'], oet: ['wɛt̚', 'wɛk̚'],
  oi: ['ɔj', 'ɔj'], om: ['ɔm', 'ɔm'], on: ['ɔn', 'ɔŋ'], ong: ['awŋ͡m', 'awŋ͡m'],
  ooc: ['ɔk̚', 'ɔk̚'], oong: ['ɔŋ', 'ɔŋ'], op: ['ɔp̚', 'ɔp̚'], ot: ['ɔt̚', 'ɔk̚'],
  ô: ['o', 'ow'], ôc: ['əwk͡p̚', 'əwk͡p̚'], ôi: ['oj', 'oj'], ôm: ['om', 'om'], ôn: ['on', 'oŋ'],
  ông: ['əwŋ͡m', 'əwŋ͡m'], ôôc: ['ok̚', 'ok̚'], ôông: ['oŋ', 'oŋ'], ôp: ['op̚', 'op̚'], ôt: ['ot̚', 'ok̚'],
  ơ: ['əː', 'əː'], ơi: ['əːj', 'əːj'], ơm: ['əːm', 'əːm'], ơn: ['əːn', 'əːŋ'],
  ơng: ['əːŋ', 'əːŋ'], ơp: ['əːp̚', 'əːp̚'], ơt: ['əːt̚', 'əːk̚'],
  u: ['u', 'ʊw'], ua: ['uə', 'uə'], uac: ['waːk̚', 'waːk̚'], uach: ['wajk̟̚', 'wat̚'],
  uai: ['waːj', 'waːj'], uan: ['waːn', 'waːŋ'], uang: ['waːŋ', 'waːŋ'], uanh: ['wajŋ̟', 'wan'],
  uao: ['waːw', 'waːw'], uap: ['waːp̚', 'waːp̚'], uat: ['waːt̚', 'waːk̚'], uau: ['waw', 'waw'], uay: ['waj', 'waj'],
  uă: ['wa', 'wa'], uăc: ['wak̚', 'wak̚'], uăm: ['wam', 'wam'], uăn: ['wan', 'waŋ'],
  uăng: ['waŋ', 'waŋ'], uăp: ['wap̚', 'wap̚'], uăt: ['wat̚', 'wak̚'],
  uâ: ['wə', 'wə'], uâc: ['wək̚', 'wək̚'], uân: ['wən', 'wəŋ'], uâng: ['wəŋ', 'wəŋ'],
  uât: ['wət̚', 'wək̚'], uây: ['wəj', 'wəj'],
  uc: ['ʊwk͡p̚', 'ʊwk͡p̚'], ue: ['wɛ', 'wɛ'], uen: ['wɛn', 'wɛŋ'], ueo: ['wɛw', 'wɛw'], uep: ['wɛp̚', 'wɛp̚'], uet: ['wɛt̚', 'wɛt̚'],
  uê: ['we', 'wej'], uêch: ['wəjk̟̚', 'wəːt̚'], uên: ['wen', 'wəːn'], uênh: ['wəjŋ̟', 'wəːn'],
  uêt: ['wet̚', 'wəːt̚'], uêu: ['wew', 'wew'],
  ui: ['uj', 'uj'], uich: ['wik̟̚', 'wɨt̚'], uin: ['win', 'wɨn'], uit: ['wit̚', 'wit̚'],
  um: ['um', 'ʊm'], un: ['un', 'ʊwŋ͡m'], ung: ['ʊwŋ͡m', 'ʊwŋ͡m'], unh: ['ujŋ̟', 'uwn'],
  uo: ['wɔ', 'wɔ'], uô: ['uə', 'uə'], uôc: ['uək̚', 'uək̚'], uôi: ['uəj', 'uj'],
  uôm: ['uəm', 'uəm'], uôn: ['uən', 'uəŋ'], uông: ['uəŋ', 'uəŋ'], uôt: ['uət̚', 'uək̚'],
  uơ: ['wəː', 'wəː'], uơi: ['wəːj', 'wəːj'], uơn: ['wəːn', 'wəːŋ'], uơt: ['wəːt̚', 'wəːk̚'],
  up: ['up̚', 'ʊp̚'], ut: ['ut̚', 'ʊk͡p̚'],
  uy: ['wi', 'wɪj'], uya: ['wiə', 'wiə'], uych: ['wik̟̚', 'wɨt̚'], uyn: ['win', 'wɨn'],
  uyê: ['wiə', 'wiə'], uyên: ['wiən', 'wiəŋ'], uyênh: ['wiəŋ̟', 'wən'], uyêt: ['wiət̚', 'wiək̚'],
  uynh: ['wiŋ̟', 'wɨn'], uyp: ['wip̚', 'wip̚'], uyt: ['wit̚', 'wɨt̚'], uyu: ['wiw', 'wiw'],
  ư: ['ɨ', 'ɨ'], ưa: ['ɨə', 'ɨə'], ưc: ['ɨk̚', 'ɨk̚'], ưi: ['ɨj', 'ɨj'],
  ưm: ['ɨm', 'ɨm'], ưn: ['ɨn', 'ɨŋ'], ưng: ['ɨŋ', 'ɨŋ'],
  ươc: ['ɨək̚', 'ɨək̚'], ươi: ['ɨəj', 'ɨj'], ươm: ['ɨəm', 'ɨəm'], ươn: ['ɨən', 'ɨəŋ'],
  ương: ['ɨəŋ', 'ɨəŋ'], ươp: ['ɨəp̚', 'ɨəp̚'], ươt: ['ɨət̚', 'ɨək̚'], ươu: ['iəw', 'ɨəw'],
  ưt: ['ɨt̚', 'ɨk̚'], ưu: ['iw', 'ɨw'],
  y: ['i', 'ɪj'], yêc: ['iək̚', 'iək̚'], yêm: ['iəm', 'iəm'], yên: ['iən', 'iəŋ'],
  yêng: ['iəŋ', 'iəŋ'], yêp: ['iəp̚', 'iəp̚'], yêt: ['iət̚', 'iək̚'], yêu: ['iəw', 'iw'],
}

// Attested Jing finals from the 104-final inventory of 歐陽覺亞 et al. (1984) & 韋樹關 (2006, 2009).
// Includes attested mergers: anh/ach -> aːn/aːt̚, inh/ich -> in/it̚, ươu -> iəu, ưu -> iu.
// Labial-medial finals (oa*, oă*, oe*, ua[non-open], uă*, uâ*, ue*, uê*, uơ*, uy*) are handled
// separately below and restricted to velar/glottal initials (kʷ, kʰʷ, ŋʷ, ɣʷ, hʷ, ʔw).
/** @type {Record<string, string>} */
const JING_PLAIN_FINALS = {
  a: 'aː', ai: 'aːi', ao: 'aːu', am: 'aːm', an: 'aːn', ang: 'aːŋ', ap: 'aːp̚', at: 'aːt̚', ac: 'aːk̚',
  anh: 'aːn', ach: 'aːt̚',
  ă: 'a', ay: 'ai', au: 'au', ăm: 'am', ăn: 'an', ăng: 'aŋ', ăp: 'ap̚', ăt: 'at̚', ăc: 'ak̚',
  e: 'ɛ', eo: 'ɛu', em: 'ɛm', en: 'ɛn', eng: 'ɛŋ', ep: 'ɛp̚', et: 'ɛt̚', ec: 'ɛk̚',
  ê: 'e', êu: 'eu', êm: 'em', ên: 'en', êng: 'eŋ', êp: 'ep̚', êt: 'et̚', êc: 'ek̚',
  ia: 'iə', iê: 'iə', iêu: 'iəu', iêm: 'iəm', iên: 'iən', iêng: 'iəŋ', iêp: 'iəp̚', iêt: 'iət̚', iêc: 'iək̚',
  yêu: 'iəu', yêm: 'iəm', yên: 'iən', yêng: 'iəŋ', yêp: 'iəp̚', yêt: 'iət̚', yêc: 'iək̚',
  i: 'i', y: 'i', iu: 'iu', im: 'im', in: 'in', ip: 'ip̚', it: 'it̚',
  inh: 'in', ich: 'it̚',
  o: 'ɔ', oi: 'ɔi', om: 'ɔm', on: 'ɔn', ong: 'ɔŋ', op: 'ɔp̚', ot: 'ɔt̚', oc: 'ɔk̚',
  ô: 'o', ôi: 'oi', ôm: 'om', ôn: 'on', ông: 'oŋ', ôp: 'op̚', ôt: 'ot̚', ôc: 'ok̚',
  ua: 'uə', uô: 'uə', uôi: 'uəi', uôm: 'uəm', uôn: 'uən', uông: 'uəŋ', uôt: 'uət̚', uôc: 'uək̚',
  u: 'u', ui: 'ui', um: 'um', un: 'un', ung: 'uŋ', up: 'up̚', ut: 'ut̚', uc: 'uk̚',
  ưa: 'ɯə', ươ: 'ɯə', ươi: 'ɯəi', ươm: 'ɯəm', ươn: 'ɯən', ương: 'ɯəŋ', ươp: 'ɯəp̚', ươt: 'ɯət̚', ươc: 'ɯək̚',
  ươu: 'iəu',
  ư: 'ɯ', ưng: 'ɯŋ', ưc: 'ɯk̚', ưu: 'iu',
  ơ: 'əː', ơi: 'əːi', ơm: 'əːm', ơn: 'əːn', ơp: 'əːp̚', ơt: 'əːt̚',
  â: 'ə', ây: 'əi', âu: 'əu', âm: 'əm', ân: 'ən', âp: 'əp̚', ât: 'ət̚',
}

// Labial-medial finals mapped to their unrounded nuclear final (for velar/glottal labialization in Jing).
/** @type {Record<string, string>} */
const JING_LABIAL_MEDIAL_BASE = {
  oa: 'a', oai: 'ai', oao: 'ao', oam: 'am', oan: 'an', oang: 'ang', oap: 'ap', oat: 'at', oac: 'ac',
  oanh: 'anh', oach: 'ach', oay: 'ay',
  oă: 'ă', oăm: 'ăm', oăn: 'ăn', oăng: 'ăng', oăp: 'ăp', oăt: 'ăt', oăc: 'ăc',
  oe: 'e', oem: 'em', oen: 'en', oeo: 'eo', oet: 'et',
  uac: 'ac', uach: 'ach', uai: 'ai', uan: 'an', uang: 'ang', uanh: 'anh', uao: 'ao', uap: 'ap', uat: 'at', uau: 'au', uay: 'ay',
  uă: 'ă', uăc: 'ăc', uăm: 'ăm', uăn: 'ăn', uăng: 'ăng', uăp: 'ăp', uăt: 'ăt',
  uâ: 'â', uân: 'ân', uât: 'ât', uây: 'ây',
  ue: 'e', uen: 'en', ueo: 'eo', uep: 'ep', uet: 'et',
  uê: 'ê', uên: 'ên', uêt: 'êt', uêu: 'êu',
  uich: 'ich', uin: 'in', uit: 'it',
  uo: 'o', uơ: 'ơ', uơi: 'ơi', uơn: 'ơn', uơt: 'ơt',
  uy: 'i', uya: 'ia', uych: 'ich', uyn: 'in', uyê: 'iê', uyên: 'iên', uyêt: 'iêt', uynh: 'inh', uyp: 'ip', uyt: 'it', uyu: 'iu',
}

/**
 * Parse one Vietnamese Quốc Ngữ syllable into initial, final, tone (1–6), and checked flag.
 * Returns `null` for non-syllable strings, multi-syllable text, archaic letters (e.g. `ꞗ`),
 * or unrecognized finals.
 * @param {string} raw
 * @returns {ParsedVietnameseSyllable | null}
 */
export function parseVietnameseSyllable(raw) {
  const trimmed = raw.trim()
  if (!trimmed || /\s/.test(trimmed)) return null

  const nfd = trimmed.toLowerCase().normalize('NFD')
  /** @type {1 | 2 | 3 | 4 | 5 | 6} */
  let tone = 1
  let toneCount = 0
  let stripped = ''
  for (const ch of nfd) {
    if (ch in TONE_MARKS) {
      tone = TONE_MARKS[ch]
      toneCount++
    } else {
      stripped += ch
    }
  }
  if (toneCount > 1) return null
  const base = stripped.normalize('NFC')
  if (!/^[a-zăâđêôơư]+$/u.test(base)) return null

  let initial = INITIALS.find(item => base.startsWith(item)) ?? ''
  let final = base.slice(initial.length)

  // Special orthography rules for `gi` and `qu`:
  // - `gi` + nothing/coda (`gì`, `gìn`, `gích`) has vowel `i` absorbed into `gi`.
  // - `giê` + coda (`giết`, `giêng`, `giếc`) has diphthong `iê` absorbed into `gi`.
  if (initial === 'gi') {
    if (!final || /^[cmnpt]/u.test(final)) {
      final = 'i' + final
    } else if (final.startsWith('ê') && final.length > 1 && final !== 'ên') {
      final = 'i' + final
    }
  } else if (initial === 'q') {
    if (!final.startsWith('u') || final.length < 2) return null
  }

  if (!final || !(final in VN_FINALS)) return null

  const checked = /(?:ch|[cpt])$/u.test(final)
  return { initial, final, tone, checked }
}

/**
 * Transcribe one Vietnamese Quốc Ngữ syllable into IPA for the requested variety:
 * - `'hanoi'` (北方音 / Northern Vietnamese, Hanoi)
 * - `'saigon'` (南方音 / Southern Vietnamese, Saigon / Ho Chi Minh City)
 * - `'jing'` (京族三島音 / Fangchenggang Gin / Jing; returns `null` for unattested or lexically split forms)
 * @param {string} raw
 * @param {ActiveNomIpaVariety} variety
 * @returns {string | null}
 */
export function vietnameseToIpa(raw, variety = DEFAULT_NOM_IPA_VARIETY) {
  const parsed = parseVietnameseSyllable(raw)
  if (!parsed) return null

  const toneStr = parsed.checked
    ? CHECKED_TONES[variety][parsed.tone]
    : SMOOTH_TONES[variety][parsed.tone]
  if (!toneStr) return null

  if (variety === 'jing') {
    const init = JING_INITIALS[parsed.initial]
    if (init === null || init === undefined) return null

    // Handle `qua` / `qui` -> labialized velar + `a` / `i`
    if (parsed.initial === 'q' && (parsed.final === 'ua' || parsed.final === 'ui')) {
      const nucleus = parsed.final === 'ua' ? JING_PLAIN_FINALS.a : JING_PLAIN_FINALS.i
      return `${init}ʷ${nucleus}${toneStr}`
    }

    // Handle labial-medial finals: in Jing, labialization is preserved only after velar/glottal initials.
    const medialBase = JING_LABIAL_MEDIAL_BASE[parsed.final]
    if (medialBase) {
      if (!JING_LABIALIZABLE_INITIALS.has(parsed.initial)) return null
      const nucleus = JING_PLAIN_FINALS[medialBase]
      if (!nucleus) return null
      const onset = parsed.initial === '' ? 'ʔw' : `${init}ʷ`
      return `${onset}${nucleus}${toneStr}`
    }

    const fin = JING_PLAIN_FINALS[parsed.final]
    if (!fin) return null
    return `${init}${fin}${toneStr}`
  }

  const idx = variety === 'hanoi' ? 0 : 1
  const initPair = VN_INITIALS[parsed.initial]
  const finPair = VN_FINALS[parsed.final]
  if (!initPair || !finPair) return null

  let init = initPair[idx]
  let fin = finPair[idx]

  // Special `qu` rules matching Wiktionary Module:vi-pron:
  // - `qua` -> `k` + `waː` (Hanoi) / `w` + `aː` (Saigon)
  // - `qui` -> `k` + `wi` (Hanoi) / `w` + `ɪj` (Saigon)
  // - Other `qu` + `w...` -> Saigon merges `kw` to `w` (`quân` -> [wəŋ˧˧], `quy` -> [wɪj˧˧])
  // - `quôc` -> Hanoi `kuək̚`, Saigon `kwək̚`
  if (parsed.initial === 'q') {
    if (parsed.final === 'ua') {
      fin = VN_FINALS.oa[idx]
    } else if (parsed.final === 'ui') {
      fin = VN_FINALS.uy[idx]
    }
    if (variety === 'saigon') {
      if (fin.startsWith('w')) {
        init = ''
      } else if (fin.startsWith('u')) {
        init = ''
        fin = 'w' + fin.slice(1)
      }
    }
  } else if (variety === 'saigon' && fin.startsWith('w') && SAIGON_OPT_W_INITIALS.has(parsed.initial)) {
    fin = '⁽ʷ⁾' + fin.slice(1)
  }

  return `${init}${fin}${toneStr}`
}

/**
 * Transcribe one Quốc Ngữ reading into all three varieties (`hanoi`, `saigon`, `jing`).
 * @param {string} raw
 * @returns {NomIpaSet}
 */
export function nomReadingIpas(raw) {
  return {
    hanoi: vietnameseToIpa(raw, 'hanoi'),
    saigon: vietnameseToIpa(raw, 'saigon'),
    jing: vietnameseToIpa(raw, 'jing'),
  }
}
