// Multi-way orthography & IPA converter across:
//   - Old Zhuang (老壯文 / 布壯文字聯盟, 1957 《僮文方案》)
//   - Bouyei (布依文, 1981/1985 《布依文方案（修订案）》, Wangmo Fuxing standard)
//   - New Zhuang (新壯文, 1982 《壮文方案（修订案）》, Wuming Northern Zhuang standard)
//   - Tày–Nùng Quốc ngữ (岱儂國語字, 1961 Decree 206-CP / Tiếng Tày cơ sở 2015 / Học tiếng Tày 2013 / Hirano 2019)
//   - IPA (Wuming Zhuang, Wangmo Bouyei, and Tày–Nùng phonetic transcriptions)
//
// Only regular, attested orthographic correspondences are converted. Dialect-only forms,
// loanword spellings, and phonemes/finals without a regular counterpart in the target
// scheme are flagged rather than guessed.

/** @typedef {'old-zhuang' | 'bouyei' | 'zhuang' | 'tay-nung' | 'ipa'} SchemeId */
/** @typedef {'bouyei-to-zhuang' | 'zhuang-to-bouyei'} Direction */

/**
 * @typedef {
 *   | 'loanword-initial'
 *   | 'loanword-final'
 *   | 'loanword-tone'
 *   | 'dialect-initial'
 *   | 'bouyei-only-final'
 *   | 'zhuang-only-final'
 *   | 'zhuang-only-initial'
 *   | 'taynung-only-initial'
 *   | 'taynung-only-final'
 *   | 'taynung-s-split'
 *   | 'taynung-d-y'
 *   | 'taynung-vowel-split'
 *   | 'unparsed'
 *   | 'glottal-initial'
 *   | 'ambiguous-split'
 * } IssueReason
 */

/**
 * @typedef {{
 *   initial: string,
 *   final: string,
 *   tone: number,
 *   toneLetter: string,
 *   checked: boolean,
 *   coda: '' | 'p' | 't' | 'k' | 'b' | 'd' | 'g' | 'c',
 *   loanwordTone: boolean,
 *   loanwordInitial: boolean,
 *   loanwordFinal: boolean,
 *   dialectInitial: boolean,
 * }} ParsedSyllable
 */

/**
 * @typedef {{
 *   source: string,
 *   target: string,
 *   status: 'converted' | 'caveat' | 'flagged',
 *   reasons: IssueReason[],
 *   alternative?: string,
 * }} SyllableResult
 */

/**
 * @typedef {{
 *   kind: 'word' | 'other',
 *   source: string,
 *   target: string,
 *   status: 'converted' | 'caveat' | 'flagged' | 'passthrough',
 *   reasons: IssueReason[],
 *   syllables: SyllableResult[],
 * }} TokenResult
 */

/**
 * @typedef {{
 *   word: string,
 *   syllable: string,
 *   output: string,
 *   status: 'caveat' | 'flagged',
 *   reasons: IssueReason[],
 *   alternative?: string,
 * }} ConversionIssue
 */

/**
 * @typedef {{
 *   text: string,
 *   tokens: TokenResult[],
 *   converted: number,
 *   caveats: number,
 *   flagged: number,
 *   issues: ConversionIssue[],
 * }} ConversionResult
 */

/** @type {readonly { id: SchemeId, lang: string, labelKey: string, placeholderKey: string }[]} */
export const SCHEMES = [
  { id: 'old-zhuang', lang: 'za', labelKey: 'bouyeiZhuang.oldZhuang', placeholderKey: 'bouyeiZhuang.placeholder.oldZhuang' },
  { id: 'bouyei', lang: 'pcc', labelKey: 'bouyeiZhuang.bouyei', placeholderKey: 'bouyeiZhuang.placeholder.bouyei' },
  { id: 'zhuang', lang: 'za', labelKey: 'bouyeiZhuang.zhuang', placeholderKey: 'bouyeiZhuang.placeholder.zhuang' },
  { id: 'tay-nung', lang: 'tyz', labelKey: 'bouyeiZhuang.tayNung', placeholderKey: 'bouyeiZhuang.placeholder.tayNung' },
  { id: 'ipa', lang: 'und-fonipa', labelKey: 'bouyeiZhuang.ipa', placeholderKey: 'bouyeiZhuang.placeholder.ipa' },
]

// ---------------------------------------------------------------------------
// Reference tables (used by both the converter and the UI legend)
// ---------------------------------------------------------------------------

/** @type {readonly { tone: number, category: string, oldZhuang: string, zhuang: string, bouyei: string, bouyeiLoan: string, tayNung: string, ipa: string, status: 'regular' | 'checked' }[]} */
export const TONE_TABLE = [
  { tone: 1, category: 'tone1', oldZhuang: '∅', zhuang: '∅', bouyei: '-l', bouyeiLoan: '-q', tayNung: '∅ (khoang)', ipa: '˨˦ / ˨˦ / ˧', status: 'regular' },
  { tone: 2, category: 'tone2', oldZhuang: '-ƨ', zhuang: '-z', bouyei: '-z', bouyeiLoan: '—', tayNung: '◌̀ (pàn)', ipa: '˧˩ / ˩˩ / ˧˨', status: 'regular' },
  { tone: 3, category: 'tone3', oldZhuang: '-з', zhuang: '-j', bouyei: '-c', bouyeiLoan: '-j', tayNung: '◌̉ (thỏi)', ipa: '˥ / ˥˧ / ˨˩˧', status: 'regular' },
  { tone: 4, category: 'tone4', oldZhuang: '-ч', zhuang: '-x', bouyei: '-x', bouyeiLoan: '-f', tayNung: '◌̣ (lộm)', ipa: '˦˨ / ˧˩ / ˧˨ˀ', status: 'regular' },
  { tone: 5, category: 'tone5', oldZhuang: '-ƽ', zhuang: '-q', bouyei: '-s', bouyeiLoan: '—', tayNung: '◌́ (pắc)', ipa: '˧˥ / ˧˥ / ˧˥', status: 'regular' },
  { tone: 6, category: 'tone6', oldZhuang: '-ƅ', zhuang: '-h', bouyei: '-h', bouyeiLoan: '-y', tayNung: '◌̱ (lươ̱ng)', ipa: '˧ / ˧˧ / ˩', status: 'regular' },
  { tone: 7, category: 'tone7', oldZhuang: '-p, -t, -k', zhuang: '-p, -t, -k', bouyei: '-bt, -dt, -gt', bouyeiLoan: '—', tayNung: '◌́ + -p, -t, -c', ipa: '˥·˧˥ / ˧˥ / ˧˥', status: 'checked' },
  { tone: 8, category: 'tone8', oldZhuang: '-b, -d, -g', zhuang: '-b, -d, -g', bouyei: '-b, -d, -g', bouyeiLoan: '—', tayNung: '◌̣ + -p, -t, -c', ipa: '˧ / ˧˧ / ˧˨ˀ', status: 'checked' },
]

/** @type {readonly { oldZhuang: string, zhuang: string, bouyei: string, tayNung: string, ipa: string, status: 'regular' | 'caveat' | 'loanword' | 'dialect' }[]} */
export const INITIAL_TABLE = [
  { oldZhuang: 'b', zhuang: 'b', bouyei: 'b', tayNung: 'p', ipa: 'p', status: 'regular' },
  { oldZhuang: 'ƃ', zhuang: 'mb', bouyei: 'mb', tayNung: 'b', ipa: 'ɓ', status: 'regular' },
  { oldZhuang: 'm', zhuang: 'm', bouyei: 'm', tayNung: 'm', ipa: 'm', status: 'regular' },
  { oldZhuang: 'f', zhuang: 'f', bouyei: 'f', tayNung: 'f', ipa: 'f', status: 'regular' },
  { oldZhuang: 'v', zhuang: 'v', bouyei: 'v / qv', tayNung: 'v', ipa: 'v / ˀv', status: 'caveat' },
  { oldZhuang: 'd', zhuang: 'd', bouyei: 'd', tayNung: 't', ipa: 't', status: 'regular' },
  { oldZhuang: 'ƌ', zhuang: 'nd', bouyei: 'nd', tayNung: 'đ', ipa: 'ɗ', status: 'regular' },
  { oldZhuang: 'n', zhuang: 'n', bouyei: 'n', tayNung: 'n', ipa: 'n', status: 'regular' },
  { oldZhuang: 's', zhuang: 's', bouyei: 's', tayNung: 'sl / x', ipa: 'θ / s / ɬ', status: 'caveat' },
  { oldZhuang: 'l', zhuang: 'l', bouyei: 'l', tayNung: 'l', ipa: 'l', status: 'regular' },
  { oldZhuang: 'g', zhuang: 'g', bouyei: 'g', tayNung: 'c / k', ipa: 'k', status: 'regular' },
  { oldZhuang: 'gv', zhuang: 'gv', bouyei: 'gv', tayNung: 'qu', ipa: 'kʷ', status: 'regular' },
  { oldZhuang: 'ŋ', zhuang: 'ng', bouyei: 'ng', tayNung: 'ng / ngh', ipa: 'ŋ', status: 'regular' },
  { oldZhuang: 'ŋv', zhuang: 'ngv', bouyei: 'ngv', tayNung: '—', ipa: 'ŋʷ', status: 'regular' },
  { oldZhuang: 'h', zhuang: 'h', bouyei: 'h', tayNung: 'h', ipa: 'h / x', status: 'regular' },
  { oldZhuang: 'r', zhuang: 'r', bouyei: 'r', tayNung: 'r', ipa: 'ɣ / z / r', status: 'regular' },
  { oldZhuang: 'c', zhuang: 'c', bouyei: 'x', tayNung: 'ch', ipa: 'ɕ / c', status: 'regular' },
  { oldZhuang: 'gy', zhuang: 'gy', bouyei: 'j', tayNung: '—', ipa: 'kʲ / tɕ', status: 'regular' },
  { oldZhuang: 'ny', zhuang: 'ny', bouyei: 'ny', tayNung: 'nh', ipa: 'ɲ', status: 'regular' },
  { oldZhuang: 'y', zhuang: 'y', bouyei: 'y / qy', tayNung: 'd', ipa: 'j / ˀj / z', status: 'caveat' },
  { oldZhuang: 'by', zhuang: 'by', bouyei: 'by', tayNung: 'pj', ipa: 'pʲ', status: 'regular' },
  { oldZhuang: 'my', zhuang: 'my', bouyei: 'my', tayNung: 'mj', ipa: 'mʲ', status: 'regular' },
  { oldZhuang: '—', zhuang: '—', bouyei: 'p, t, k, q, z, c', tayNung: '—', ipa: 'pʰ, tʰ, kʰ, tɕʰ, ts, tsʰ', status: 'loanword' },
  { oldZhuang: '—', zhuang: '—', bouyei: 'sl, hr', tayNung: 'ph, th, kh, bj, phj', ipa: 'ɬ, ɣ · pʰ, tʰ, kʰ, ɓʲ, pʰʲ', status: 'dialect' },
]

/** @type {readonly { group: 'vowel' | 'diphthong' | 'nasal' | 'checked', oldZhuang: string, zhuang: string, bouyei: string, tayNung: string, ipa: string, status: 'regular' | 'bouyei-only' | 'zhuang-only' | 'loanword' }[]} */
export const FINAL_TABLE = [
  // Open vowels
  { group: 'vowel', oldZhuang: 'a', zhuang: 'a', bouyei: 'a', tayNung: 'a', ipa: 'aː / a', status: 'regular' },
  { group: 'vowel', oldZhuang: 'o', zhuang: 'o', bouyei: 'o', tayNung: 'o / ô', ipa: 'oː / o / ɔ', status: 'regular' },
  { group: 'vowel', oldZhuang: 'e', zhuang: 'e', bouyei: 'ee', tayNung: 'ê / e', ipa: 'e / ɛ', status: 'regular' },
  { group: 'vowel', oldZhuang: 'i', zhuang: 'i', bouyei: 'i', tayNung: 'i', ipa: 'i', status: 'regular' },
  { group: 'vowel', oldZhuang: 'u', zhuang: 'u', bouyei: 'u', tayNung: 'u', ipa: 'u', status: 'regular' },
  { group: 'vowel', oldZhuang: 'ɯ', zhuang: 'w', bouyei: 'e', tayNung: 'ư', ipa: 'ɯ', status: 'regular' },
  { group: 'vowel', oldZhuang: '—', zhuang: '—', bouyei: 'ie, ue, ea', tayNung: 'ia, ua, ưa', ipa: 'iə, uə, ɯə', status: 'bouyei-only' },
  // Diphthongs
  { group: 'diphthong', oldZhuang: 'ai / əi', zhuang: 'ai / ae', bouyei: 'aai / ai', tayNung: 'ai / ay', ipa: 'aːi / ai', status: 'regular' },
  { group: 'diphthong', oldZhuang: 'au / əu', zhuang: 'au / aeu', bouyei: 'aau / au', tayNung: 'ao / au', ipa: 'aːu / au', status: 'regular' },
  { group: 'diphthong', oldZhuang: 'əɯ', zhuang: 'aw', bouyei: 'ae', tayNung: 'âư', ipa: 'aɯ / əɯ', status: 'regular' },
  { group: 'diphthong', oldZhuang: 'oi / ɯi / eu / iu', zhuang: 'oi / wi / eu / iu', bouyei: 'oi / ei / eeu / iu', tayNung: 'oi / ưi / êu / iu', ipa: 'oi, ɯi, eu, iu', status: 'regular' },
  { group: 'diphthong', oldZhuang: 'ei, ui, ou', zhuang: 'ei, ui, ou', bouyei: '—', tayNung: '—, ui, —', ipa: 'ei, uːi, ou', status: 'zhuang-only' },
  { group: 'diphthong', oldZhuang: '—', zhuang: '—', bouyei: 'er, ao, ou, ia, io, iao, ua, uai, ui', tayNung: 'ơ, â-, ây, âu', ipa: 'loans / Tày-only', status: 'loanword' },
  // Nasal codas
  { group: 'nasal', oldZhuang: 'a- / ə- (+ m/n/ŋ)', zhuang: 'a- / ae- (+ m/n/ng)', bouyei: 'aa- / a- (+ m/n/ng)', tayNung: 'a- / ă- (+ m/n/ng)', ipa: 'aː / a', status: 'regular' },
  { group: 'nasal', oldZhuang: 'o- / ɵ- (+ m/n/ŋ)', zhuang: 'o- / oe- (+ m/n/ng)', bouyei: 'oo- / o- (+ m/n/ng)', tayNung: 'oo- / o·ô- (+ m/n/ng)', ipa: 'oː / o', status: 'regular' },
  { group: 'nasal', oldZhuang: 'e- (+ m/n/ŋ)', zhuang: 'e- (+ m/n/ng)', bouyei: 'ee- (+ m/n/ng)', tayNung: 'ê·e- (+ m/n/ng)', ipa: 'e', status: 'regular' },
  { group: 'nasal', oldZhuang: 'ie- / ue- (+ m/n/ŋ)', zhuang: 'ie- / ue- (+ m/n/ng)', bouyei: 'ia- / ua- (+ m/n/ng)', tayNung: 'iê- / uô- (+ m/n/ng)', ipa: 'iː~iə / uː~uə', status: 'regular' },
  { group: 'nasal', oldZhuang: 'i- / u- (+ m/n/ŋ)', zhuang: 'i- / u- (+ m/n/ng)', bouyei: 'i- / u- (+ m/n/ng)', tayNung: 'i- / u- (+ m/n/ng)', ipa: 'i / u', status: 'regular' },
  { group: 'nasal', oldZhuang: 'ɯen / ɯn, ɯŋ', zhuang: 'wen / wn, wng', bouyei: 'ean / en, eng', tayNung: 'ươn / ưn, ưng', ipa: 'ɯː~ɯə / ɯ', status: 'regular' },
  { group: 'nasal', oldZhuang: '—', zhuang: '—', bouyei: 'eam, eang', tayNung: 'ươm, ương', ipa: 'ɯəm, ɯəŋ', status: 'bouyei-only' },
  // Checked codas
  { group: 'checked', oldZhuang: '-p/-t/-k (7), -b/-d/-g (8)', zhuang: '-p/-t/-k (7), -b/-d/-g (8)', bouyei: '-bt/-dt/-gt (7), -b/-d/-g (8)', tayNung: '-p/-t/-c (◌́ 7, ◌̣ 8)', ipa: 'p̚, t̚, k̚', status: 'regular' },
  { group: 'checked', oldZhuang: 'ak/ag, ok/og, iek/ieg, uek/ueg', zhuang: 'ak/ag, ok/og, iek/ieg, uek/ueg', bouyei: '—', tayNung: 'ac, ooc, iêc, uôc', ipa: 'aːk, oːk, iːk, uːk', status: 'zhuang-only' },
  { group: 'checked', oldZhuang: '—', zhuang: '—', bouyei: 'eabt, eab', tayNung: 'ươp', ipa: 'ɯəp̚', status: 'bouyei-only' },
]

// ---------------------------------------------------------------------------
// Exact syllable inventories
// ---------------------------------------------------------------------------

// Ordered longest-first for unambiguous prefix matching.
const BOUYEI_INITIALS = [
  'ngv',
  'mb', 'nd', 'ng', 'ny', 'by', 'my', 'gv', 'qy', 'qv', 'sl', 'hr',
  'b', 'p', 'm', 'f', 'v', 'd', 't', 'n', 'l', 'g', 'k', 'h', 'j', 'q', 'x', 'y', 'z', 'c', 's', 'r',
]

const BOUYEI_LOAN_INITIALS = new Set(['p', 't', 'k', 'q', 'z', 'c'])
const BOUYEI_DIALECT_INITIALS = new Set(['sl', 'hr'])

const ZHUANG_INITIALS = [
  'ngv',
  'mb', 'nd', 'ng', 'ny', 'by', 'gy', 'my', 'gv',
  'b', 'm', 'f', 'v', 'd', 'n', 's', 'l', 'g', 'h', 'r', 'c', 'y',
]

const OLD_ZHUANG_INITIALS = [
  'ŋv', 'ny', 'by', 'gy', 'my', 'gv',
  'b', 'ƃ', 'm', 'f', 'v', 'd', 'ƌ', 'n', 's', 'l', 'g', 'ŋ', 'h', 'r', 'c', 'y',
]

// Regular 1-to-1 open/sonorant finals: [zhuang, bouyei]
/** @type {readonly [string, string][]} */
const REGULAR_OPEN_PAIRS = [
  ['a', 'a'], ['o', 'o'], ['e', 'ee'], ['i', 'i'], ['u', 'u'], ['w', 'e'],
  ['ai', 'aai'], ['ae', 'ai'], ['oi', 'oi'], ['wi', 'ei'],
  ['au', 'aau'], ['aeu', 'au'], ['eu', 'eeu'], ['iu', 'iu'],
  ['aw', 'ae'],
  ['am', 'aam'], ['an', 'aan'], ['ang', 'aang'],
  ['aem', 'am'], ['aen', 'an'], ['aeng', 'ang'],
  ['om', 'oom'], ['on', 'oon'], ['ong', 'oong'],
  ['oem', 'om'], ['oen', 'on'], ['oeng', 'ong'],
  ['em', 'eem'], ['en', 'een'], ['eng', 'eeng'],
  ['iem', 'iam'], ['ien', 'ian'], ['ieng', 'iang'],
  ['im', 'im'], ['in', 'in'], ['ing', 'ing'],
  ['uem', 'uam'], ['uen', 'uan'], ['ueng', 'uang'],
  ['um', 'um'], ['un', 'un'], ['ung', 'ung'],
  ['wen', 'ean'],
  ['wn', 'en'], ['wng', 'eng'],
]

// Regular 1-to-1 checked final stems (written with low-tone coda b/d/g): [zhuangStem, bouyeiStem]
/** @type {readonly [string, string][]} */
const REGULAR_CHECKED_STEMS = [
  // labial (-p/-b <-> -bt/-b)
  ['ab', 'aab'], ['aeb', 'ab'], ['ob', 'oob'], ['oeb', 'ob'], ['eb', 'eeb'],
  ['ieb', 'iab'], ['ib', 'ib'], ['ueb', 'uab'], ['ub', 'ub'],
  // alveolar (-t/-d <-> -dt/-d)
  ['ad', 'aad'], ['aed', 'ad'], ['od', 'ood'], ['oed', 'od'], ['ed', 'eed'],
  ['ied', 'iad'], ['id', 'id'], ['ued', 'uad'], ['ud', 'ud'], ['wed', 'ead'], ['wd', 'ed'],
  // velar (-k/-g <-> -gt/-g)
  ['aeg', 'ag'], ['oeg', 'og'], ['eg', 'eeg'], ['ig', 'ig'], ['ug', 'ug'], ['wg', 'eg'],
]

const Z_TO_B_OPEN = new Map(REGULAR_OPEN_PAIRS)
const B_TO_Z_OPEN = new Map(REGULAR_OPEN_PAIRS.map(([z, b]) => [b, z]))

const Z_TO_B_CHECKED = new Map(REGULAR_CHECKED_STEMS)
const B_TO_Z_CHECKED = new Map(REGULAR_CHECKED_STEMS.map(([z, b]) => [b, z]))

const BOUYEI_ONLY_OPEN_FINALS = new Set(['ie', 'ue', 'ea', 'eam', 'eang'])
const BOUYEI_ONLY_CHECKED_STEMS = new Set(['eab'])
const BOUYEI_LOAN_FINALS = new Set(['er', 'ao', 'ou', 'ia', 'io', 'iao', 'ua', 'uai', 'ui'])

const ZHUANG_ONLY_OPEN_FINALS = new Set(['ei', 'ui', 'ou'])
const ZHUANG_ONLY_CHECKED_STEMS = new Set(['ag', 'og', 'ieg', 'ueg'])

const BOUYEI_VALID_OPEN_FINALS = new Set([
  ...B_TO_Z_OPEN.keys(),
  ...BOUYEI_ONLY_OPEN_FINALS,
  ...BOUYEI_LOAN_FINALS,
])
const BOUYEI_VALID_CHECKED_STEMS = new Set([
  ...B_TO_Z_CHECKED.keys(),
  ...BOUYEI_ONLY_CHECKED_STEMS,
])

const ZHUANG_VALID_OPEN_FINALS = new Set([
  ...Z_TO_B_OPEN.keys(),
  ...ZHUANG_ONLY_OPEN_FINALS,
])
const ZHUANG_VALID_CHECKED_STEMS = new Set([
  ...Z_TO_B_CHECKED.keys(),
  ...ZHUANG_ONLY_CHECKED_STEMS,
])

// Old Zhuang (1957) <-> New Zhuang (1982) exact 1-to-1 final maps (all 108 finals)
/** @param {string} fin */
function newZhuangFinalToOld(fin) {
  if (fin === 'ae') return 'əi'
  if (fin === 'aw') return 'əɯ'
  return fin
    .replace(/ae/g, 'ə')
    .replace(/oe/g, 'ɵ')
    .replace(/w/g, 'ɯ')
    .replace(/ng$/g, 'ŋ')
}

const Z_TO_OLD_OPEN = new Map([...ZHUANG_VALID_OPEN_FINALS].map(f => [f, newZhuangFinalToOld(f)]))
const OLD_TO_Z_OPEN = new Map([...Z_TO_OLD_OPEN.entries()].map(([n, o]) => [o, n]))

const Z_TO_OLD_CHECKED = new Map([...ZHUANG_VALID_CHECKED_STEMS].map(f => [f, newZhuangFinalToOld(f)]))
const OLD_TO_Z_CHECKED = new Map([...Z_TO_OLD_CHECKED.entries()].map(([n, o]) => [o, n]))

/** @type {Record<string, string>} */
const OLD_TO_Z_INITIAL = {
  '': '', b: 'b', ƃ: 'mb', m: 'm', f: 'f', v: 'v',
  d: 'd', ƌ: 'nd', n: 'n', s: 's', l: 'l',
  g: 'g', gv: 'gv', ŋ: 'ng', ŋv: 'ngv', h: 'h', r: 'r',
  c: 'c', gy: 'gy', ny: 'ny', y: 'y', by: 'by', my: 'my',
}

/** @type {Record<string, string>} */
const Z_TO_OLD_INITIAL = Object.fromEntries(Object.entries(OLD_TO_Z_INITIAL).map(([o, n]) => [n, o]))

/** @type {Record<string, number>} */
const OLD_ZHUANG_OPEN_TONES = { '': 1, ƨ: 2, з: 3, ч: 4, ƽ: 5, ƅ: 6 }
/** @type {Record<number, string>} */
const OLD_ZHUANG_TONE_TO_LETTER = { 1: '', 2: 'ƨ', 3: 'з', 4: 'ч', 5: 'ƽ', 6: 'ƅ' }

/** @type {Record<string, number>} */
const BOUYEI_NATIVE_OPEN_TONES = { l: 1, z: 2, c: 3, x: 4, s: 5, h: 6 }
/** @type {Record<string, number>} */
const BOUYEI_LOAN_OPEN_TONES = { q: 1, j: 3, f: 4, y: 6 }
/** @type {Record<number, string>} */
const BOUYEI_TONE_TO_LETTER = { 1: 'l', 2: 'z', 3: 'c', 4: 'x', 5: 's', 6: 'h' }

/** @type {Record<string, number>} */
const ZHUANG_OPEN_TONES = { '': 1, z: 2, j: 3, x: 4, q: 5, h: 6 }
/** @type {Record<number, string>} */
const ZHUANG_TONE_TO_LETTER = { 1: '', 2: 'z', 3: 'j', 4: 'x', 5: 'q', 6: 'h' }

/** @type {Record<string, 'b' | 'd' | 'g'>} */
const HIGH_TO_LOW_CODA = { p: 'b', t: 'd', k: 'g' }
/** @type {Record<string, 'p' | 't' | 'k'>} */
const LOW_TO_HIGH_CODA = { b: 'p', d: 't', g: 'k' }

/** @type {Record<string, string>} */
const B_TO_Z_INITIAL = {
  '': '', b: 'b', mb: 'mb', m: 'm', f: 'f', v: 'v', qv: 'v',
  d: 'd', nd: 'nd', n: 'n', s: 's', l: 'l',
  g: 'g', gv: 'gv', ng: 'ng', ngv: 'ngv', h: 'h', r: 'r',
  x: 'c', j: 'gy', ny: 'ny', y: 'y', qy: 'y', by: 'by', my: 'my',
}

/** @type {Record<string, string>} */
const Z_TO_B_INITIAL = {
  '': '', b: 'b', mb: 'mb', m: 'm', f: 'f', v: 'v',
  d: 'd', nd: 'nd', n: 'n', s: 's', l: 'l',
  g: 'g', gv: 'gv', ng: 'ng', ngv: 'ngv', h: 'h', r: 'r',
  c: 'x', gy: 'j', ny: 'ny', y: 'y', by: 'by', my: 'my',
}

// In Wangmo Bouyei, preglottalized initials (mb, nd, qv, qy) occur in tones 1, 4, 5, and 7.
const BOUYEI_GLOTTAL_TONES = new Set([1, 4, 5, 7])

// ---------------------------------------------------------------------------
// Tày–Nùng Quốc ngữ (1961 Decree 206-CP / Tiếng Tày cơ sở / Hirano 2019)
// ---------------------------------------------------------------------------

const TAYNUNG_INITIALS = [
  'phj', 'ngh',
  'bj', 'pj', 'mj', 'ph', 'th', 'kh', 'ch', 'nh', 'ng', 'sl', 'qu', 'gh', 'gi', 'tr', "t'",
  'b', 'c', 'd', 'đ', 'f', 'g', 'h', 'j', 'k', 'l', 'm', 'n', 'p', 'r', 's', 't', 'v', 'w', 'x',
]

const TAYNUNG_LOAN_INITIALS = new Set(['g', 'gh', 'gi', 'tr', 's'])
const TAYNUNG_DIALECT_INITIALS = new Set(["t'", 'w', 'j'])
const TAYNUNG_ONLY_INITIALS = new Set(['ph', 'th', 'kh', 'bj', 'phj'])

/** @type {Record<string, string>} */
const TAYNUNG_TO_Z_INITIAL = {
  '': '', p: 'b', pj: 'by', b: 'mb', m: 'm', mj: 'my', f: 'f', v: 'v',
  t: 'd', đ: 'nd', n: 'n', l: 'l', sl: 's', x: 's', ch: 'c', nh: 'ny',
  d: 'y', c: 'g', k: 'g', qu: 'gv', ng: 'ng', ngh: 'ng', h: 'h', r: 'r',
}

/** @type {Record<string, string>} */
const Z_TO_TAYNUNG_INITIAL = {
  '': '', b: 'p', by: 'pj', mb: 'b', m: 'm', my: 'mj', f: 'f', v: 'v',
  d: 't', nd: 'đ', n: 'n', l: 'l', s: 'sl', c: 'ch', ny: 'nh',
  y: 'd', g: 'c', gv: 'qu', ng: 'ng', h: 'h', r: 'r',
}

// Open/sonorant Tày-Nùng finals (without tone marks) -> IPA
/** @type {Record<string, string>} */
const TAYNUNG_OPEN_FINAL_IPA = {
  // Open vowels
  a: 'aː', e: 'ɛ', ê: 'eː', i: 'iː', y: 'iː', o: 'ɔː', ô: 'oː', ơ: 'əː', u: 'uː', ư: 'ɯː',
  // Open diphthongs
  ai: 'aːi', ay: 'ai', ao: 'aːu', au: 'au', âư: 'əɯ', ây: 'əi', âu: 'əu',
  oi: 'ɔːi', ôi: 'oːi', ơi: 'əːi', ui: 'uːi', ưi: 'ɯːi',
  eo: 'ɛu', êu: 'eːu', eu: 'eːu', iu: 'iːu', iêu: 'iəu',
  ia: 'iə', ua: 'uə', ưa: 'ɯə',
  // Nasal codas
  am: 'aːm', an: 'aːn', ang: 'aːŋ', anh: 'aːŋ',
  ăm: 'am', ăn: 'an', ăng: 'aŋ',
  âm: 'əm', ân: 'ən', âng: 'əŋ',
  em: 'ɛm', en: 'ɛn', eng: 'ɛŋ', enh: 'ɛŋ',
  êm: 'eːm', ên: 'eːn', êng: 'eːŋ', ênh: 'eːŋ',
  iêm: 'iəm', iên: 'iən', iêng: 'iəŋ',
  im: 'im', in: 'in', ing: 'iŋ', inh: 'iŋ',
  oom: 'ɔːm', oon: 'ɔːn', oong: 'ɔːŋ',
  om: 'ɔm', on: 'ɔn', ong: 'ɔŋ',
  ôm: 'om', ôn: 'on', ông: 'oŋ',
  ơm: 'əːm', ơn: 'əːn', ơng: 'əːŋ',
  uôm: 'uəm', uôn: 'uən', uông: 'uəŋ',
  um: 'um', un: 'un', ung: 'uŋ',
  ươm: 'ɯəm', ươn: 'ɯən', ương: 'ɯəŋ',
  ưm: 'ɯm', ưn: 'ɯn', ưng: 'ɯŋ',
}

// Checked Tày-Nùng finals (without tone marks, -p/-t/-c/-ch) -> IPA
/** @type {Record<string, string>} */
const TAYNUNG_CHECKED_FINAL_IPA = {
  ap: 'aːp̚', at: 'aːt̚', ac: 'aːk̚', ach: 'aːk̚',
  ăp: 'ap̚', ăt: 'at̚', ăc: 'ak̚',
  âp: 'əp̚', ât: 'ət̚', âc: 'ək̚',
  ep: 'ɛp̚', et: 'ɛt̚', ec: 'ɛk̚', ech: 'ɛk̚',
  êp: 'eːp̚', êt: 'eːt̚', êc: 'eːk̚', êch: 'eːk̚',
  iêp: 'iəp̚', iêt: 'iət̚', iêc: 'iək̚',
  ip: 'ip̚', it: 'it̚', ic: 'ik̚', ich: 'ik̚',
  oop: 'ɔːp̚', oot: 'ɔːt̚', ooc: 'ɔːk̚',
  op: 'ɔp̚', ot: 'ɔt̚', oc: 'ɔk̚',
  ôp: 'op̚', ôt: 'ot̚', ôc: 'ok̚',
  ơp: 'əːp̚', ơt: 'əːt̚', ơc: 'əːk̚',
  uôp: 'uəp̚', uôt: 'uət̚', uôc: 'uək̚',
  up: 'up̚', ut: 'ut̚', uc: 'uk̚',
  ươp: 'ɯəp̚', ươt: 'ɯət̚', ươc: 'ɯək̚',
  ưp: 'ɯp̚', ưt: 'ɯt̚', ưc: 'ɯk̚',
}

// Regular Tày-Nùng open finals -> New Zhuang open finals
/** @type {Record<string, { zhuang: string, caveat?: IssueReason }>} */
const TAYNUNG_TO_Z_OPEN = {
  a: { zhuang: 'a' },
  o: { zhuang: 'o', caveat: 'taynung-vowel-split' },
  ô: { zhuang: 'o' },
  e: { zhuang: 'e', caveat: 'taynung-vowel-split' },
  ê: { zhuang: 'e' },
  i: { zhuang: 'i' }, y: { zhuang: 'i' },
  u: { zhuang: 'u' },
  ư: { zhuang: 'w' },
  ai: { zhuang: 'ai' }, ay: { zhuang: 'ae' },
  ao: { zhuang: 'au' }, au: { zhuang: 'aeu' },
  âư: { zhuang: 'aw' },
  oi: { zhuang: 'oi' }, ôi: { zhuang: 'oi' },
  ưi: { zhuang: 'wi' }, ui: { zhuang: 'ui' },
  eo: { zhuang: 'eu', caveat: 'taynung-vowel-split' }, êu: { zhuang: 'eu' }, eu: { zhuang: 'eu' },
  iu: { zhuang: 'iu' },
  am: { zhuang: 'am' }, an: { zhuang: 'an' }, ang: { zhuang: 'ang' },
  ăm: { zhuang: 'aem' }, ăn: { zhuang: 'aen' }, ăng: { zhuang: 'aeng' },
  oom: { zhuang: 'om' }, oon: { zhuang: 'on' }, oong: { zhuang: 'ong' },
  om: { zhuang: 'oem', caveat: 'taynung-vowel-split' }, on: { zhuang: 'oen', caveat: 'taynung-vowel-split' }, ong: { zhuang: 'oeng', caveat: 'taynung-vowel-split' },
  ôm: { zhuang: 'oem' }, ôn: { zhuang: 'oen' }, ông: { zhuang: 'oeng' },
  em: { zhuang: 'em', caveat: 'taynung-vowel-split' }, en: { zhuang: 'en', caveat: 'taynung-vowel-split' }, eng: { zhuang: 'eng', caveat: 'taynung-vowel-split' },
  êm: { zhuang: 'em' }, ên: { zhuang: 'en' }, êng: { zhuang: 'eng' }, ênh: { zhuang: 'eng' },
  iêm: { zhuang: 'iem' }, iên: { zhuang: 'ien' }, iêng: { zhuang: 'ieng' },
  im: { zhuang: 'im' }, in: { zhuang: 'in' }, ing: { zhuang: 'ing' }, inh: { zhuang: 'ing' },
  uôm: { zhuang: 'uem' }, uôn: { zhuang: 'uen' }, uông: { zhuang: 'ueng' },
  um: { zhuang: 'um' }, un: { zhuang: 'un' }, ung: { zhuang: 'ung' },
  ươn: { zhuang: 'wen' },
  ưn: { zhuang: 'wn' }, ưng: { zhuang: 'wng' },
}

// Regular New Zhuang open finals -> Tày-Nùng open finals (with optional alternative)
/** @type {Record<string, { tayNung: string, alt?: string, caveat?: IssueReason }>} */
const Z_TO_TAYNUNG_OPEN = {
  a: { tayNung: 'a' },
  o: { tayNung: 'o', alt: 'ô', caveat: 'taynung-vowel-split' },
  e: { tayNung: 'ê', alt: 'e', caveat: 'taynung-vowel-split' },
  i: { tayNung: 'i' },
  u: { tayNung: 'u' },
  w: { tayNung: 'ư' },
  ai: { tayNung: 'ai' }, ae: { tayNung: 'ay' },
  au: { tayNung: 'ao' }, aeu: { tayNung: 'au' },
  aw: { tayNung: 'âư' },
  oi: { tayNung: 'oi', alt: 'ôi', caveat: 'taynung-vowel-split' },
  wi: { tayNung: 'ưi' }, ui: { tayNung: 'ui' },
  eu: { tayNung: 'êu', alt: 'eo', caveat: 'taynung-vowel-split' },
  iu: { tayNung: 'iu' },
  am: { tayNung: 'am' }, an: { tayNung: 'an' }, ang: { tayNung: 'ang' },
  aem: { tayNung: 'ăm' }, aen: { tayNung: 'ăn' }, aeng: { tayNung: 'ăng' },
  om: { tayNung: 'oom' }, on: { tayNung: 'oon' }, ong: { tayNung: 'oong' },
  oem: { tayNung: 'ôm', alt: 'om', caveat: 'taynung-vowel-split' },
  oen: { tayNung: 'ôn', alt: 'on', caveat: 'taynung-vowel-split' },
  oeng: { tayNung: 'ông', alt: 'ong', caveat: 'taynung-vowel-split' },
  em: { tayNung: 'êm', alt: 'em', caveat: 'taynung-vowel-split' },
  en: { tayNung: 'ên', alt: 'en', caveat: 'taynung-vowel-split' },
  eng: { tayNung: 'êng', alt: 'eng', caveat: 'taynung-vowel-split' },
  iem: { tayNung: 'iêm' }, ien: { tayNung: 'iên' }, ieng: { tayNung: 'iêng' },
  im: { tayNung: 'im' }, in: { tayNung: 'in' }, ing: { tayNung: 'ing' },
  uem: { tayNung: 'uôm' }, uen: { tayNung: 'uôn' }, ueng: { tayNung: 'uông' },
  um: { tayNung: 'um' }, un: { tayNung: 'un' }, ung: { tayNung: 'ung' },
  wen: { tayNung: 'ươn' },
  wn: { tayNung: 'ưn' }, wng: { tayNung: 'ưng' },
}

// Regular Tày-Nùng checked finals -> New Zhuang low-tone checked stems
/** @type {Record<string, { zhuang: string, caveat?: IssueReason }>} */
const TAYNUNG_TO_Z_CHECKED = {
  ap: { zhuang: 'ab' }, at: { zhuang: 'ad' }, ac: { zhuang: 'ag' },
  ăp: { zhuang: 'aeb' }, ăt: { zhuang: 'aed' }, ăc: { zhuang: 'aeg' },
  oop: { zhuang: 'ob' }, oot: { zhuang: 'od' }, ooc: { zhuang: 'og' },
  op: { zhuang: 'oeb', caveat: 'taynung-vowel-split' }, ot: { zhuang: 'oed', caveat: 'taynung-vowel-split' }, oc: { zhuang: 'oeg', caveat: 'taynung-vowel-split' },
  ôp: { zhuang: 'oeb' }, ôt: { zhuang: 'oed' }, ôc: { zhuang: 'oeg' },
  ep: { zhuang: 'eb', caveat: 'taynung-vowel-split' }, et: { zhuang: 'ed', caveat: 'taynung-vowel-split' }, ec: { zhuang: 'eg', caveat: 'taynung-vowel-split' },
  êp: { zhuang: 'eb' }, êt: { zhuang: 'ed' }, êc: { zhuang: 'eg' }, êch: { zhuang: 'eg' },
  iêp: { zhuang: 'ieb' }, iêt: { zhuang: 'ied' }, iêc: { zhuang: 'ieg' },
  ip: { zhuang: 'ib' }, it: { zhuang: 'id' }, ic: { zhuang: 'ig' }, ich: { zhuang: 'ig' },
  uôp: { zhuang: 'ueb' }, uôt: { zhuang: 'ued' }, uôc: { zhuang: 'ueg' },
  up: { zhuang: 'ub' }, ut: { zhuang: 'ud' }, uc: { zhuang: 'ug' },
  ươt: { zhuang: 'wed' },
  ưt: { zhuang: 'wd' }, ưc: { zhuang: 'wg' },
}

// Regular New Zhuang low-tone checked stems -> Tày-Nùng checked finals
/** @type {Record<string, { tayNung: string, alt?: string, caveat?: IssueReason }>} */
const Z_TO_TAYNUNG_CHECKED = {
  ab: { tayNung: 'ap' }, ad: { tayNung: 'at' }, ag: { tayNung: 'ac' },
  aeb: { tayNung: 'ăp' }, aed: { tayNung: 'ăt' }, aeg: { tayNung: 'ăc' },
  ob: { tayNung: 'oop' }, od: { tayNung: 'oot' }, og: { tayNung: 'ooc' },
  oeb: { tayNung: 'ôp', alt: 'op', caveat: 'taynung-vowel-split' },
  oed: { tayNung: 'ôt', alt: 'ot', caveat: 'taynung-vowel-split' },
  oeg: { tayNung: 'ôc', alt: 'oc', caveat: 'taynung-vowel-split' },
  eb: { tayNung: 'êp', alt: 'ep', caveat: 'taynung-vowel-split' },
  ed: { tayNung: 'êt', alt: 'et', caveat: 'taynung-vowel-split' },
  eg: { tayNung: 'êc', alt: 'ec', caveat: 'taynung-vowel-split' },
  ieb: { tayNung: 'iêp' }, ied: { tayNung: 'iêt' }, ieg: { tayNung: 'iêc' },
  ib: { tayNung: 'ip' }, id: { tayNung: 'it' }, ig: { tayNung: 'ic' },
  ueb: { tayNung: 'uôp' }, ued: { tayNung: 'uôt' }, ueg: { tayNung: 'uôc' },
  ub: { tayNung: 'up' }, ud: { tayNung: 'ut' }, ug: { tayNung: 'uc' },
  wed: { tayNung: 'ươt' },
  wd: { tayNung: 'ưt' }, wg: { tayNung: 'ưc' },
}

// Direct Bouyei <-> Tày-Nùng finals that are absent from New Zhuang (iə/uə/ɯə, ɯəm/ɯəŋ/ɯəp)
/** @type {Record<string, string>} */
const TAYNUNG_TO_BOUYEI_DIRECT_OPEN = { ia: 'ie', ua: 'ue', ưa: 'ea', ươm: 'eam', ương: 'eang' }
/** @type {Record<string, string>} */
const BOUYEI_TO_TAYNUNG_DIRECT_OPEN = { ie: 'ia', ue: 'ua', ea: 'ưa', eam: 'ươm', eang: 'ương' }
/** @type {Record<string, string>} */
const TAYNUNG_TO_BOUYEI_DIRECT_CHECKED = { ươp: 'eab' }
/** @type {Record<string, string>} */
const BOUYEI_TO_TAYNUNG_DIRECT_CHECKED = { eab: 'ươp' }

// ---------------------------------------------------------------------------
// Single-syllable parsers
// ---------------------------------------------------------------------------

/**
 * Normalize Old Zhuang (1957) input aliases to canonical lowercase symbols:
 * Latin ɜ (U+025C) -> з (U+0437), turned e ǝ (U+01DD) -> ə (U+0259).
 * @param {string} raw
 */
function normalizeOldZhuang(raw) {
  return raw.toLowerCase().replace(/ɜ/g, 'з').replace(/ǝ/g, 'ə')
}

/**
 * Parse one Old Zhuang (1957 《僮文方案》 / 布壯文字聯盟) syllable.
 * @param {string} raw
 * @returns {ParsedSyllable | null}
 */
export function parseOldZhuangSyllable(raw) {
  const s = normalizeOldZhuang(raw)
  if (!/^[a-zƃƌəŋɵɯƨзчƽƅ]+$/.test(s)) return null
  const initial = OLD_ZHUANG_INITIALS.find(item => s.startsWith(item)) ?? ''
  const rest = s.slice(initial.length)
  if (!rest) return null

  const last = rest.slice(-1)

  // Checked tone 7: -p, -t, -k
  if (last === 'p' || last === 't' || last === 'k') {
    const stem = rest.slice(0, -1) + HIGH_TO_LOW_CODA[last]
    if (OLD_TO_Z_CHECKED.has(stem)) {
      return {
        initial, final: stem, tone: 7, toneLetter: '', checked: true, coda: last,
        loanwordTone: false, loanwordInitial: false, loanwordFinal: false, dialectInitial: false,
      }
    }
    return null
  }

  // Checked tone 8: -b, -d, -g
  if (last === 'b' || last === 'd' || last === 'g') {
    if (OLD_TO_Z_CHECKED.has(rest)) {
      return {
        initial, final: rest, tone: 8, toneLetter: '', checked: true, coda: last,
        loanwordTone: false, loanwordInitial: false, loanwordFinal: false, dialectInitial: false,
      }
    }
    return null
  }

  // Open / sonorant tones 2–6: -ƨ, -з, -ч, -ƽ, -ƅ
  if (last in OLD_ZHUANG_OPEN_TONES && last !== '') {
    const final = rest.slice(0, -1)
    if (OLD_TO_Z_OPEN.has(final)) {
      return {
        initial, final, tone: OLD_ZHUANG_OPEN_TONES[last], toneLetter: last, checked: false, coda: '',
        loanwordTone: false, loanwordInitial: false, loanwordFinal: false, dialectInitial: false,
      }
    }
    return null
  }

  // Open / sonorant tone 1: unmarked
  if (OLD_TO_Z_OPEN.has(rest)) {
    return {
      initial, final: rest, tone: 1, toneLetter: '', checked: false, coda: '',
      loanwordTone: false, loanwordInitial: false, loanwordFinal: false, dialectInitial: false,
    }
  }

  return null
}

/**
 * Parse one lowercase Bouyei (1985) syllable into initial, final, and tone.
 * @param {string} raw
 * @returns {ParsedSyllable | null}
 */
export function parseBouyeiSyllable(raw) {
  const s = raw.toLowerCase()
  if (!/^[a-z]+$/.test(s)) return null
  const initial = BOUYEI_INITIALS.find(item => s.startsWith(item)) ?? ''
  const rest = s.slice(initial.length)
  if (!rest) return null

  const loanwordInitial = BOUYEI_LOAN_INITIALS.has(initial)
  const dialectInitial = BOUYEI_DIALECT_INITIALS.has(initial)

  // Checked tone 7: -bt, -dt, -gt
  if (rest.endsWith('bt') || rest.endsWith('dt') || rest.endsWith('gt')) {
    const stem = rest.slice(0, -1) // ends with b/d/g
    if (BOUYEI_VALID_CHECKED_STEMS.has(stem)) {
      const coda = /** @type {'b' | 'd' | 'g'} */ (stem.slice(-1))
      return {
        initial, final: stem, tone: 7, toneLetter: 't', checked: true, coda,
        loanwordTone: false, loanwordInitial, loanwordFinal: false, dialectInitial,
      }
    }
  }

  // Checked tone 8: -b, -d, -g
  if (rest.endsWith('b') || rest.endsWith('d') || rest.endsWith('g')) {
    if (BOUYEI_VALID_CHECKED_STEMS.has(rest)) {
      const coda = /** @type {'b' | 'd' | 'g'} */ (rest.slice(-1))
      return {
        initial, final: rest, tone: 8, toneLetter: '', checked: true, coda,
        loanwordTone: false, loanwordInitial, loanwordFinal: false, dialectInitial,
      }
    }
  }

  // Open / sonorant syllable: must end in an explicit tone letter
  const toneLetter = rest.slice(-1)
  const final = rest.slice(0, -1)
  const nativeTone = BOUYEI_NATIVE_OPEN_TONES[toneLetter]
  const loanTone = BOUYEI_LOAN_OPEN_TONES[toneLetter]
  if ((nativeTone || loanTone) && BOUYEI_VALID_OPEN_FINALS.has(final)) {
    return {
      initial, final,
      tone: nativeTone ?? loanTone,
      toneLetter,
      checked: false,
      coda: '',
      loanwordTone: !nativeTone,
      loanwordInitial,
      loanwordFinal: BOUYEI_LOAN_FINALS.has(final),
      dialectInitial,
    }
  }

  return null
}

/**
 * Parse one lowercase Standard Zhuang (1982) syllable into initial, final, and tone.
 * @param {string} raw
 * @returns {ParsedSyllable | null}
 */
export function parseZhuangSyllable(raw) {
  const s = raw.toLowerCase()
  if (!/^[a-z]+$/.test(s)) return null
  const initial = ZHUANG_INITIALS.find(item => s.startsWith(item)) ?? ''
  const rest = s.slice(initial.length)
  if (!rest) return null

  const last = rest.slice(-1)

  // Checked tone 7: -p, -t, -k
  if (last === 'p' || last === 't' || last === 'k') {
    const stem = rest.slice(0, -1) + HIGH_TO_LOW_CODA[last]
    if (ZHUANG_VALID_CHECKED_STEMS.has(stem)) {
      return {
        initial, final: stem, tone: 7, toneLetter: '', checked: true, coda: last,
        loanwordTone: false, loanwordInitial: false, loanwordFinal: false, dialectInitial: false,
      }
    }
    return null
  }

  // Checked tone 8: -b, -d, -g (note: -ng is a nasal coda, not checked -g)
  if (last === 'b' || last === 'd' || (last === 'g' && !rest.endsWith('ng'))) {
    if (ZHUANG_VALID_CHECKED_STEMS.has(rest)) {
      return {
        initial, final: rest, tone: 8, toneLetter: '', checked: true, coda: last,
        loanwordTone: false, loanwordInitial: false, loanwordFinal: false, dialectInitial: false,
      }
    }
    return null
  }

  // Open / sonorant tones 2–6: -z, -j, -x, -q, -h
  if (last in ZHUANG_OPEN_TONES && last !== '') {
    const final = rest.slice(0, -1)
    if (ZHUANG_VALID_OPEN_FINALS.has(final)) {
      return {
        initial, final, tone: ZHUANG_OPEN_TONES[last], toneLetter: last, checked: false, coda: '',
        loanwordTone: false, loanwordInitial: false, loanwordFinal: false, dialectInitial: false,
      }
    }
    return null
  }

  // Open / sonorant tone 1: unmarked
  if (ZHUANG_VALID_OPEN_FINALS.has(rest)) {
    return {
      initial, final: rest, tone: 1, toneLetter: '', checked: false, coda: '',
      loanwordTone: false, loanwordInitial: false, loanwordFinal: false, dialectInitial: false,
    }
  }

  return null
}

/** @type {Record<string, number>} */
const TAYNUNG_TONE_MARKS = {
  '\u0300': 2, // grave (pàn, A2)
  '\u0309': 3, // hook above (thỏi, C1)
  '\u0323': 4, // dot below (lộm, C2; or D2 on checked)
  '\u0301': 5, // acute (pắc, B1; or D1 on checked)
  '\u0331': 6, // macron below (lươ̱ng, B2)
  '\u0303': 9, // tilde (Vietnamese loanword tone)
}

/** @type {Record<number, string>} */
const TAYNUNG_TONE_TO_MARK = {
  1: '',
  2: '\u0300',
  3: '\u0309',
  4: '\u0323',
  5: '\u0301',
  6: '\u0331',
  7: '\u0301',
  8: '\u0323',
}

/**
 * Parse one Tày–Nùng Quốc ngữ (1961) syllable into initial, toneless NFC final, and tone.
 * @param {string} raw
 * @returns {ParsedSyllable | null}
 */
export function parseTayNungSyllable(raw) {
  const nfd = raw.toLowerCase().normalize('NFD')
  let toneCode = 1
  let toneCount = 0
  let stripped = ''
  for (const ch of nfd) {
    if (ch in TAYNUNG_TONE_MARKS) {
      toneCode = TAYNUNG_TONE_MARKS[ch]
      toneCount++
    } else {
      stripped += ch
    }
  }
  if (toneCount > 1) return null
  const plain = stripped.normalize('NFC')
  if (!/^[a-zđăâêôơư']+$/.test(plain)) return null

  // Match initial (special care: `qu` only counts as initial if followed by a vowel)
  let initial = ''
  for (const cand of TAYNUNG_INITIALS) {
    if (!plain.startsWith(cand)) continue
    if (cand === 'qu' && plain.length <= 2) continue
    initial = cand
    break
  }
  const final = plain.slice(initial.length)
  if (!final) return null

  const loanwordInitial = TAYNUNG_LOAN_INITIALS.has(initial)
  const dialectInitial = TAYNUNG_DIALECT_INITIALS.has(initial)
  const loanwordTone = toneCode === 9

  // Checked final (-p, -t, -c, -ch)
  if (final in TAYNUNG_CHECKED_FINAL_IPA) {
    // 1961 Decree 206-CP allows unmarked checked tone 7; modern dictionaries use acute (5 -> 7); low checked uses dot below (4 -> 8)
    let tone = 0
    if (toneCode === 1 || toneCode === 5) tone = 7
    else if (toneCode === 4) tone = 8
    else return null
    const coda = /** @type {'p' | 't' | 'c'} */ (final.endsWith('ch') ? 'c' : final.slice(-1))
    return {
      initial, final, tone, toneLetter: TAYNUNG_TONE_TO_MARK[tone], checked: true, coda,
      loanwordTone: false, loanwordInitial, loanwordFinal: false, dialectInitial,
    }
  }

  // Open / nasal final
  if (final in TAYNUNG_OPEN_FINAL_IPA) {
    return {
      initial, final, tone: loanwordTone ? 0 : toneCode,
      toneLetter: loanwordTone ? '\u0303' : TAYNUNG_TONE_TO_MARK[toneCode],
      checked: false, coda: '',
      loanwordTone, loanwordInitial, loanwordFinal: false, dialectInitial,
    }
  }

  return null
}

/**
 * Place a Tày–Nùng tone diacritic on the appropriate nuclear vowel of a toneless final.
 * @param {string} final
 * @param {number} tone
 */
function applyTayNungTone(final, tone) {
  const mark = TAYNUNG_TONE_TO_MARK[tone] ?? ''
  if (!mark) return final

  // Multi-vowel nuclei where tone falls on the second vowel: iê, uô, ươ, oo
  const secondVowelPatterns = ['iê', 'uô', 'ươ', 'oo']
  for (const pat of secondVowelPatterns) {
    const idx = final.indexOf(pat)
    if (idx !== -1) {
      const pos = idx + 1
      return (final.slice(0, pos + 1) + mark + final.slice(pos + 1)).normalize('NFC')
    }
  }
  // Otherwise place on the first vowel letter
  const match = final.match(/[aăâeêioôơuưy]/)
  if (!match || match.index === undefined) return final
  const pos = match.index
  return (final.slice(0, pos + 1) + mark + final.slice(pos + 1)).normalize('NFC')
}

/**
 * Spell a Tày–Nùng initial according to Vietnamese/Tày-Nùng front-vowel rules (`c/k`, `ng/ngh`).
 * @param {string} baseInitial
 * @param {string} final
 */
function spellTayNungInitial(baseInitial, final) {
  const front = /^[ieê]/.test(final)
  if (baseInitial === 'c' && front) return 'k'
  if (baseInitial === 'ng' && front) return 'ngh'
  return baseInitial
}

// ---------------------------------------------------------------------------
// Polysyllabic word segmentation (DP with official maximal-onset preference)
// ---------------------------------------------------------------------------

/**
 * Segment one apostrophe-free lowercase run into valid syllables in O(n) space/time
 * using backpointers. Minimizes syllable count, then loanword/dialect count, then
 * follows the official Article 7 boundary preference: a single consonant between
 * vowels attaches to the following syllable (byagaq -> bya+gaq), and two consonants
 * split 1+1 across syllables (bigvaq -> big+vaq, banda -> ban+da).
 * @param {string} chunk
 * @param {'bouyei' | 'zhuang' | 'old-zhuang'} scheme
 * @returns {{ slices: string[], parsed: ParsedSyllable[], ambiguous: boolean } | null}
 */
function segmentChunk(chunk, scheme) {
  const parse = scheme === 'bouyei'
    ? parseBouyeiSyllable
    : scheme === 'old-zhuang'
      ? parseOldZhuangSyllable
      : parseZhuangSyllable
  const n = chunk.length
  if (!n) return null

  /**
   * @typedef {{
   *   count: number,
   *   nonNative: number,
   *   onsetScore: number,
   *   prevIndex: number,
   *   slice: string,
   *   syl: ParsedSyllable | null,
   *   ambiguous: boolean,
   * }} State
   */

  /** @type {(State | null)[]} */
  const dp = new Array(n + 1).fill(null)
  dp[0] = { count: 0, nonNative: 0, onsetScore: 0, prevIndex: -1, slice: '', syl: null, ambiguous: false }

  for (let i = 0; i < n; i++) {
    const prev = dp[i]
    if (!prev) continue
    // Max syllable length in either orthography is 8 (e.g. ngvaangh / ngvuengz)
    const limit = Math.min(n, i + 9)
    for (let j = i + 1; j <= limit; j++) {
      const slice = chunk.slice(i, j)
      const syl = parse(slice)
      if (!syl) continue
      const nonNativePenalty = (syl.loanwordInitial || syl.loanwordFinal || syl.loanwordTone || syl.dialectInitial) ? 1 : 0
      // Article 7 boundary preference for non-initial syllables:
      // single-letter onset (V+CV or VC+CV) > digraph/trigraph onset (V+CCV) > vowel-initial (VC+V)
      const onsetBonus = i === 0 ? 0 : syl.initial.length === 1 ? 2 : syl.initial.length > 1 ? 1 : 0
      /** @type {State} */
      const cand = {
        count: prev.count + 1,
        nonNative: prev.nonNative + nonNativePenalty,
        onsetScore: prev.onsetScore + onsetBonus,
        prevIndex: i,
        slice,
        syl,
        ambiguous: prev.ambiguous,
      }
      const cur = dp[j]
      if (!cur) {
        dp[j] = cand
      } else if (cand.count !== cur.count) {
        if (cand.count < cur.count) dp[j] = cand
      } else if (cand.nonNative !== cur.nonNative) {
        if (cand.nonNative < cur.nonNative) dp[j] = cand
      } else if (cand.onsetScore !== cur.onsetScore) {
        if (cand.onsetScore > cur.onsetScore) dp[j] = cand
      } else {
        cur.ambiguous = true
      }
    }
  }

  const best = dp[n]
  if (!best) return null

  /** @type {string[]} */
  const slices = []
  /** @type {ParsedSyllable[]} */
  const parsed = []
  let idx = n
  while (idx > 0) {
    const state = dp[idx]
    if (!state || !state.syl) break
    slices.push(state.slice)
    parsed.push(state.syl)
    idx = state.prevIndex
  }
  slices.reverse()
  parsed.reverse()
  return { slices, parsed, ambiguous: best.ambiguous }
}

// ---------------------------------------------------------------------------
// Single-syllable conversions
// ---------------------------------------------------------------------------

/**
 * Convert one parsed New Zhuang syllable to Old Zhuang (1957). Exact 1-to-1 bijection.
 * @param {string} source
 * @param {ParsedSyllable} syl
 * @returns {SyllableResult}
 */
function zhuangSylToOldZhuang(source, syl) {
  const init = Z_TO_OLD_INITIAL[syl.initial]
  let fin = ''
  if (syl.checked) {
    const stem = Z_TO_OLD_CHECKED.get(syl.final)
    if (stem) fin = syl.tone === 7 ? stem.slice(0, -1) + LOW_TO_HIGH_CODA[stem.slice(-1)] : stem
  } else {
    const open = Z_TO_OLD_OPEN.get(syl.final)
    if (open) fin = open + OLD_ZHUANG_TONE_TO_LETTER[syl.tone]
  }
  if (init === undefined || !fin) {
    return { source, target: source, status: 'flagged', reasons: ['unparsed'] }
  }
  return { source, target: applyCase(source, init + fin), status: 'converted', reasons: [] }
}

/**
 * Convert one parsed Old Zhuang (1957) syllable to New Zhuang (1982). Exact 1-to-1 bijection.
 * @param {string} source
 * @param {ParsedSyllable} syl
 * @returns {SyllableResult}
 */
function oldZhuangSylToZhuang(source, syl) {
  const init = OLD_TO_Z_INITIAL[syl.initial]
  let fin = ''
  if (syl.checked) {
    const stem = OLD_TO_Z_CHECKED.get(syl.final)
    if (stem) fin = syl.tone === 7 ? stem.slice(0, -1) + LOW_TO_HIGH_CODA[stem.slice(-1)] : stem
  } else {
    const open = OLD_TO_Z_OPEN.get(syl.final)
    if (open) fin = open + ZHUANG_TONE_TO_LETTER[syl.tone]
  }
  if (init === undefined || !fin) {
    return { source, target: source, status: 'flagged', reasons: ['unparsed'] }
  }
  return { source, target: applyCase(source, init + fin), status: 'converted', reasons: [] }
}

/**
 * Convert one parsed Bouyei syllable to New Zhuang.
 * @param {string} source
 * @param {ParsedSyllable} syl
 * @returns {SyllableResult}
 */
function convertBouyeiSyllable(source, syl) {
  /** @type {IssueReason[]} */
  const flaggedReasons = []
  if (syl.loanwordInitial) flaggedReasons.push('loanword-initial')
  if (syl.dialectInitial) flaggedReasons.push('dialect-initial')
  if (syl.loanwordFinal) flaggedReasons.push('loanword-final')
  if (syl.loanwordTone) flaggedReasons.push('loanword-tone')

  const targetInitial = B_TO_Z_INITIAL[syl.initial]
  let targetFinal = ''
  if (syl.checked) {
    const mappedStem = B_TO_Z_CHECKED.get(syl.final)
    if (!mappedStem) flaggedReasons.push('bouyei-only-final')
    else if (syl.tone === 7) targetFinal = mappedStem.slice(0, -1) + LOW_TO_HIGH_CODA[mappedStem.slice(-1)]
    else targetFinal = mappedStem
  } else {
    const mappedOpen = B_TO_Z_OPEN.get(syl.final)
    if (!mappedOpen && !syl.loanwordFinal) flaggedReasons.push('bouyei-only-final')
    else if (mappedOpen) targetFinal = mappedOpen + ZHUANG_TONE_TO_LETTER[syl.tone]
  }

  if (flaggedReasons.length || targetInitial === undefined || !targetFinal) {
    return { source, target: source, status: 'flagged', reasons: flaggedReasons }
  }

  return {
    source,
    target: applyCase(source, targetInitial + targetFinal),
    status: 'converted',
    reasons: [],
  }
}

/**
 * Convert one parsed New Zhuang syllable to Bouyei.
 * @param {string} source
 * @param {ParsedSyllable} syl
 * @returns {SyllableResult}
 */
function convertZhuangSyllable(source, syl) {
  /** @type {IssueReason[]} */
  const flaggedReasons = []
  const targetInitial = Z_TO_B_INITIAL[syl.initial]
  let targetFinal = ''

  if (syl.checked) {
    const mappedStem = Z_TO_B_CHECKED.get(syl.final)
    if (!mappedStem) flaggedReasons.push('zhuang-only-final')
    else targetFinal = syl.tone === 7 ? `${mappedStem}t` : mappedStem
  } else {
    const mappedOpen = Z_TO_B_OPEN.get(syl.final)
    if (!mappedOpen) flaggedReasons.push('zhuang-only-final')
    else targetFinal = mappedOpen + BOUYEI_TONE_TO_LETTER[syl.tone]
  }

  if (flaggedReasons.length || targetInitial === undefined || !targetFinal) {
    return { source, target: source, status: 'flagged', reasons: flaggedReasons }
  }

  const out = applyCase(source, targetInitial + targetFinal)

  // In tones 1, 4, 5, and 7, Bouyei distinguishes v/qv and y/qy whereas Zhuang writes both v/y.
  if ((syl.initial === 'v' || syl.initial === 'y') && BOUYEI_GLOTTAL_TONES.has(syl.tone)) {
    const alt = applyCase(source, `q${targetInitial}${targetFinal}`)
    return {
      source,
      target: out,
      status: 'caveat',
      reasons: ['glottal-initial'],
      alternative: alt,
    }
  }

  return { source, target: out, status: 'converted', reasons: [] }
}

/**
 * Convert one parsed New Zhuang syllable to Tày–Nùng Quốc ngữ (1961).
 * @param {string} source
 * @param {ParsedSyllable} syl
 * @returns {SyllableResult}
 */
function zhuangSylToTayNung(source, syl) {
  /** @type {IssueReason[]} */
  const flagged = []
  /** @type {IssueReason[]} */
  const caveats = []
  const baseInit = Z_TO_TAYNUNG_INITIAL[syl.initial]
  if (baseInit === undefined) flagged.push('zhuang-only-initial')

  const finEntry = syl.checked ? Z_TO_TAYNUNG_CHECKED[syl.final] : Z_TO_TAYNUNG_OPEN[syl.final]
  if (!finEntry) flagged.push('zhuang-only-final')

  if (flagged.length || baseInit === undefined || !finEntry) {
    return { source, target: source, status: 'flagged', reasons: flagged }
  }

  const init = spellTayNungInitial(baseInit, finEntry.tayNung)
  const toned = applyTayNungTone(finEntry.tayNung, syl.tone)
  const out = applyCase(source, init + toned)

  /** @type {string | undefined} */
  let alternative
  if (syl.initial === 's') {
    caveats.push('taynung-s-split')
    alternative = applyCase(source, `x${toned}`)
  } else if (syl.initial === 'y') {
    caveats.push('taynung-d-y')
  }
  if (finEntry.caveat) {
    caveats.push(finEntry.caveat)
    if (!alternative && finEntry.alt) {
      const altInit = spellTayNungInitial(baseInit, finEntry.alt)
      alternative = applyCase(source, altInit + applyTayNungTone(finEntry.alt, syl.tone))
    }
  }

  return caveats.length
    ? { source, target: out, status: 'caveat', reasons: caveats, alternative }
    : { source, target: out, status: 'converted', reasons: [] }
}

/**
 * Convert one parsed Tày–Nùng (1961) syllable to New Zhuang (1982).
 * @param {string} source
 * @param {ParsedSyllable} syl
 * @returns {SyllableResult}
 */
function tayNungSylToZhuang(source, syl) {
  /** @type {IssueReason[]} */
  const flagged = []
  /** @type {IssueReason[]} */
  const caveats = []

  if (syl.loanwordInitial) flagged.push('loanword-initial')
  else if (syl.dialectInitial) flagged.push('dialect-initial')
  else if (TAYNUNG_ONLY_INITIALS.has(syl.initial)) flagged.push('taynung-only-initial')
  if (syl.loanwordTone) flagged.push('loanword-tone')

  const targetInit = TAYNUNG_TO_Z_INITIAL[syl.initial]
  const finEntry = syl.checked ? TAYNUNG_TO_Z_CHECKED[syl.final] : TAYNUNG_TO_Z_OPEN[syl.final]
  if (!finEntry) flagged.push('taynung-only-final')

  if (flagged.length || targetInit === undefined || !finEntry) {
    return { source, target: source, status: 'flagged', reasons: flagged }
  }

  let targetFin = ''
  if (syl.checked) {
    const stem = finEntry.zhuang
    targetFin = syl.tone === 7 ? stem.slice(0, -1) + LOW_TO_HIGH_CODA[stem.slice(-1)] : stem
  } else {
    targetFin = finEntry.zhuang + ZHUANG_TONE_TO_LETTER[syl.tone]
  }

  if (syl.initial === 'sl' || syl.initial === 'x') caveats.push('taynung-s-split')
  if (syl.initial === 'd') caveats.push('taynung-d-y')
  if (finEntry.caveat) caveats.push(finEntry.caveat)

  const out = applyCase(source, targetInit + targetFin)
  return caveats.length
    ? { source, target: out, status: 'caveat', reasons: caveats }
    : { source, target: out, status: 'converted', reasons: [] }
}

/**
 * Convert one parsed Bouyei syllable directly to Tày–Nùng (handling shared iə/uə/ɯə/ɯəm/ɯəŋ/ɯəp).
 * @param {string} source
 * @param {ParsedSyllable} syl
 * @returns {SyllableResult}
 */
function bouyeiSylToTayNung(source, syl) {
  // Handle Bouyei-only finals that DO have direct Tày–Nùng counterparts (ie/ue/ea/eam/eang/eab)
  const directFin = syl.checked
    ? BOUYEI_TO_TAYNUNG_DIRECT_CHECKED[syl.final]
    : BOUYEI_TO_TAYNUNG_DIRECT_OPEN[syl.final]
  if (directFin && !syl.loanwordInitial && !syl.dialectInitial && !syl.loanwordTone && !syl.loanwordFinal) {
    const zInit = B_TO_Z_INITIAL[syl.initial]
    const baseInit = zInit !== undefined ? Z_TO_TAYNUNG_INITIAL[zInit] : undefined
    if (baseInit !== undefined) {
      const init = spellTayNungInitial(baseInit, directFin)
      const toned = applyTayNungTone(directFin, syl.tone)
      const out = applyCase(source, init + toned)
      /** @type {IssueReason[]} */
      const caveats = []
      /** @type {string | undefined} */
      let alternative
      if (zInit === 's') {
        caveats.push('taynung-s-split')
        alternative = applyCase(source, `x${toned}`)
      } else if (zInit === 'y') {
        caveats.push('taynung-d-y')
      }
      return caveats.length
        ? { source, target: out, status: 'caveat', reasons: caveats, alternative }
        : { source, target: out, status: 'converted', reasons: [] }
    }
  }
  const viaZ = convertBouyeiSyllable(source, syl)
  if (viaZ.status === 'flagged') return viaZ
  const parsedZ = parseZhuangSyllable(viaZ.target)
  if (!parsedZ) return { source, target: source, status: 'flagged', reasons: ['unparsed'] }
  return zhuangSylToTayNung(source, parsedZ)
}

/**
 * Convert one parsed Tày–Nùng syllable to Bouyei (handling shared ia/ua/ưa/ươm/ương/ươp).
 * @param {string} source
 * @param {ParsedSyllable} syl
 * @returns {SyllableResult}
 */
function tayNungSylToBouyei(source, syl) {
  const directFin = syl.checked
    ? TAYNUNG_TO_BOUYEI_DIRECT_CHECKED[syl.final]
    : TAYNUNG_TO_BOUYEI_DIRECT_OPEN[syl.final]
  if (directFin && !syl.loanwordInitial && !syl.dialectInitial && !syl.loanwordTone && !TAYNUNG_ONLY_INITIALS.has(syl.initial)) {
    const zInit = TAYNUNG_TO_Z_INITIAL[syl.initial]
    const bInit = zInit !== undefined ? Z_TO_B_INITIAL[zInit] : undefined
    if (bInit !== undefined) {
      const bFin = syl.checked
        ? (syl.tone === 7 ? `${directFin}t` : directFin)
        : directFin + BOUYEI_TONE_TO_LETTER[syl.tone]
      const out = applyCase(source, bInit + bFin)
      /** @type {IssueReason[]} */
      const caveats = []
      /** @type {string | undefined} */
      let alternative
      if (syl.initial === 'sl' || syl.initial === 'x') caveats.push('taynung-s-split')
      if (syl.initial === 'd') caveats.push('taynung-d-y')
      if ((zInit === 'v' || zInit === 'y') && BOUYEI_GLOTTAL_TONES.has(syl.tone)) {
        caveats.push('glottal-initial')
        alternative = applyCase(source, `q${bInit}${bFin}`)
      }
      return caveats.length
        ? { source, target: out, status: 'caveat', reasons: caveats, alternative }
        : { source, target: out, status: 'converted', reasons: [] }
    }
  }
  const viaZ = tayNungSylToZhuang(source, syl)
  if (viaZ.status === 'flagged') return viaZ
  const parsedZ = parseZhuangSyllable(viaZ.target)
  if (!parsedZ) return { source, target: source, status: 'flagged', reasons: ['unparsed'] }
  const toB = convertZhuangSyllable(source, parsedZ)
  if (toB.status === 'flagged') return toB
  const reasons = [...new Set([...viaZ.reasons, ...toB.reasons])]
  return reasons.length
    ? { source, target: toB.target, status: 'caveat', reasons, alternative: toB.alternative }
    : { source, target: toB.target, status: 'converted', reasons: [] }
}

/**
 * Convert one parsed syllable from `from` orthography to `to` scheme.
 * @param {string} source
 * @param {ParsedSyllable} syl
 * @param {'old-zhuang' | 'bouyei' | 'zhuang' | 'tay-nung'} from
 * @param {SchemeId} to
 * @returns {SyllableResult}
 */
function convertOrthographySyllable(source, syl, from, to) {
  if (from === to) return { source, target: source, status: 'converted', reasons: [] }

  if (to === 'ipa') {
    const ipa = from === 'bouyei'
      ? bouyeiParsedToIpa(syl)
      : from === 'tay-nung'
        ? tayNungParsedToIpa(syl)
        : from === 'old-zhuang'
          ? oldZhuangParsedToIpa(syl)
          : zhuangParsedToIpa(syl)
    if (!ipa) {
      /** @type {IssueReason[]} */
      const reasons = []
      if (syl.loanwordInitial) reasons.push('loanword-initial')
      if (syl.loanwordFinal) reasons.push('loanword-final')
      if (syl.loanwordTone) reasons.push('loanword-tone')
      if (syl.dialectInitial) reasons.push('dialect-initial')
      if (!reasons.length) reasons.push('unparsed')
      return { source, target: source, status: 'flagged', reasons }
    }
    return { source, target: ipa, status: 'converted', reasons: [] }
  }

  if (from === 'bouyei') {
    if (to === 'zhuang') return convertBouyeiSyllable(source, syl)
    if (to === 'old-zhuang') {
      const z = convertBouyeiSyllable(source, syl)
      if (z.status === 'flagged') return z
      const pz = parseZhuangSyllable(z.target)
      return pz ? zhuangSylToOldZhuang(source, pz) : { source, target: source, status: 'flagged', reasons: ['unparsed'] }
    }
    if (to === 'tay-nung') return bouyeiSylToTayNung(source, syl)
  }

  if (from === 'zhuang') {
    if (to === 'bouyei') return convertZhuangSyllable(source, syl)
    if (to === 'old-zhuang') return zhuangSylToOldZhuang(source, syl)
    if (to === 'tay-nung') return zhuangSylToTayNung(source, syl)
  }

  if (from === 'old-zhuang') {
    const z = oldZhuangSylToZhuang(source, syl)
    if (z.status === 'flagged' || to === 'zhuang') return z
    const pz = parseZhuangSyllable(z.target)
    if (!pz) return { source, target: source, status: 'flagged', reasons: ['unparsed'] }
    if (to === 'bouyei') return convertZhuangSyllable(source, pz)
    if (to === 'tay-nung') return zhuangSylToTayNung(source, pz)
  }

  if (from === 'tay-nung') {
    if (to === 'zhuang') return tayNungSylToZhuang(source, syl)
    if (to === 'old-zhuang') {
      const z = tayNungSylToZhuang(source, syl)
      if (z.status === 'flagged') return z
      const pz = parseZhuangSyllable(z.target)
      if (!pz) return { source, target: source, status: 'flagged', reasons: ['unparsed'] }
      const oz = zhuangSylToOldZhuang(source, pz)
      return z.reasons.length
        ? { source, target: oz.target, status: 'caveat', reasons: z.reasons }
        : oz
    }
    if (to === 'bouyei') return tayNungSylToBouyei(source, syl)
  }

  return { source, target: source, status: 'flagged', reasons: ['unparsed'] }
}

/**
 * Match the capitalization pattern of `source` onto `target`.
 * @param {string} source
 * @param {string} target
 */
function applyCase(source, target) {
  if (!source || !target) return target
  if (source.length > 1 && source === source.toUpperCase() && source !== source.toLowerCase()) {
    return target.toUpperCase()
  }
  if (source[0] === source[0].toUpperCase() && source[0] !== source[0].toLowerCase()) {
    return target[0].toUpperCase() + target.slice(1)
  }
  return target
}

/**
 * Check whether joining two converted syllables without an apostrophe would
 * create a boundary collision (e.g. vowel + vowel, or -n + g- forming -ng-).
 * @param {string} left
 * @param {string} right
 * @param {'bouyei' | 'zhuang' | 'old-zhuang'} targetScheme
 */
function needsApostrophe(left, right, targetScheme) {
  const a = targetScheme === 'old-zhuang' ? normalizeOldZhuang(left) : left.toLowerCase()
  const b = targetScheme === 'old-zhuang' ? normalizeOldZhuang(right) : right.toLowerCase()
  if (!a || !b) return false
  if (/^[aeiouəɵɯ]/.test(b)) return true
  if (targetScheme !== 'old-zhuang' && a.endsWith('n') && b.startsWith('g')) return true
  if (a.endsWith('n') && b.startsWith('y')) return true
  const reseg = segmentChunk(a + b, targetScheme)
  if (!reseg || reseg.slices.length !== 2 || reseg.slices[0] !== a || reseg.slices[1] !== b) {
    return true
  }
  return false
}

// ---------------------------------------------------------------------------
// Word & full-text conversion
// ---------------------------------------------------------------------------

/**
 * Convert one word in a segmented Latin-based scheme (Bouyei, New Zhuang, or Old Zhuang).
 * @param {string} word
 * @param {'old-zhuang' | 'bouyei' | 'zhuang'} from
 * @param {SchemeId} to
 * @returns {TokenResult}
 */
function convertSegmentedWord(word, from, to) {
  const parts = word.split(/(['’])/)
  /** @type {SyllableResult[]} */
  const syllables = []
  /** @type {IssueReason[]} */
  const wordReasons = []
  /** @type {string[]} */
  const renderedParts = []
  let hasFlagged = false
  let hasCaveat = false

  const isAllCaps = word.length > 1 && word === word.toUpperCase() && word !== word.toLowerCase()

  for (const part of parts) {
    if (part === "'" || part === '’') {
      renderedParts.push(to === 'ipa' || to === 'tay-nung' ? ' ' : part)
      continue
    }
    if (!part) continue

    const normalizedPart = from === 'old-zhuang' ? normalizeOldZhuang(part) : part.toLowerCase()
    const seg = segmentChunk(normalizedPart, from)
    if (!seg) {
      hasFlagged = true
      wordReasons.push('unparsed')
      syllables.push({ source: part, target: part, status: 'flagged', reasons: ['unparsed'] })
      renderedParts.push(part)
      continue
    }

    if (seg.ambiguous) {
      hasCaveat = true
      wordReasons.push('ambiguous-split')
    }

    // Slice original-case substrings matching each segment
    let offset = 0
    /** @type {SyllableResult[]} */
    const chunkResults = []
    for (let i = 0; i < seg.slices.length; i++) {
      const len = seg.slices[i].length
      const origSlice = part.slice(offset, offset + len)
      offset += len
      const res = convertOrthographySyllable(origSlice, seg.parsed[i], from, to)
      if (isAllCaps && res.status !== 'flagged' && to !== 'ipa') {
        res.target = res.target.toUpperCase()
        if (res.alternative) res.alternative = res.alternative.toUpperCase()
      }
      if (res.status === 'flagged') hasFlagged = true
      if (res.status === 'caveat') hasCaveat = true
      for (const r of res.reasons) if (!wordReasons.includes(r)) wordReasons.push(r)
      chunkResults.push(res)
      syllables.push(res)
    }

    let joined = ''
    for (let i = 0; i < chunkResults.length; i++) {
      const cur = chunkResults[i].target
      if (i > 0) {
        if (to === 'ipa' || to === 'tay-nung') {
          joined += ' '
        } else if (chunkResults[i - 1].status !== 'flagged' && chunkResults[i].status !== 'flagged') {
          if (needsApostrophe(chunkResults[i - 1].target, cur, to)) {
            joined += "'"
          }
        }
      }
      joined += cur
    }
    renderedParts.push(joined)
  }

  const target = renderedParts.join('')
  const status = hasFlagged ? 'flagged' : hasCaveat ? 'caveat' : 'converted'
  return { kind: 'word', source: word, target, status, reasons: wordReasons, syllables }
}

/**
 * Convert one Tày–Nùng Quốc ngữ word to the target scheme.
 * @param {string} word
 * @param {SchemeId} to
 * @returns {TokenResult}
 */
function convertTayNungWord(word, to) {
  const parsed = parseTayNungSyllable(word)
  if (!parsed) {
    return {
      kind: 'word', source: word, target: word, status: 'flagged', reasons: ['unparsed'],
      syllables: [{ source: word, target: word, status: 'flagged', reasons: ['unparsed'] }],
    }
  }
  const res = convertOrthographySyllable(word, parsed, 'tay-nung', to)
  return {
    kind: 'word', source: word, target: res.target, status: res.status, reasons: res.reasons,
    syllables: [res],
  }
}

/**
 * Convert one IPA syllable token to the target scheme.
 * @param {string} token
 * @param {SchemeId} to
 * @param {('zhuang' | 'bouyei' | 'tay-nung')[]} [varietyOrder]
 * @returns {TokenResult}
 */
function convertIpaWord(token, to, varietyOrder) {
  if (to === 'ipa') {
    return {
      kind: 'word', source: token, target: token, status: 'converted', reasons: [],
      syllables: [{ source: token, target: token, status: 'converted', reasons: [] }],
    }
  }
  const res = ipaSyllableToScheme(token, to, varietyOrder)
  return {
    kind: 'word', source: token, target: res.target, status: res.status, reasons: res.reasons,
    syllables: [res],
  }
}

/**
 * Infer the most likely IPA variety order across all IPA tokens in a text
 * (e.g. Wuming Zhuang vs Wangmo Bouyei vs Tày–Nùng), falling back to target-first on ties.
 * @param {string[]} pieces
 * @param {SchemeId} to
 * @returns {('zhuang' | 'bouyei' | 'tay-nung')[]}
 */
function inferIpaVarietyOrder(pieces, to) {
  /** @type {('zhuang' | 'bouyei' | 'tay-nung')[]} */
  const defaultOrder = to === 'bouyei'
    ? ['bouyei', 'zhuang', 'tay-nung']
    : to === 'tay-nung'
      ? ['tay-nung', 'zhuang', 'bouyei']
      : ['zhuang', 'bouyei', 'tay-nung']

  const ipaWords = pieces.filter(p => /[A-Za-zʔɓɗθɕɣɲŋɬɛɔəɯ]/.test(p))
  if (ipaWords.length <= 1) return defaultOrder

  /** @type {Record<'zhuang' | 'bouyei' | 'tay-nung', number>} */
  const scores = { zhuang: 0, bouyei: 0, 'tay-nung': 0 }
  for (const w of ipaWords) {
    if (parseIpaSyllable(w, 'zhuang')) scores.zhuang++
    if (parseIpaSyllable(w, 'bouyei')) scores.bouyei++
    if (parseIpaSyllable(w, 'tay-nung')) scores['tay-nung']++
  }

  return [...defaultOrder].sort((a, b) => scores[b] - scores[a])
}

// Tokenization patterns per source scheme
const ASCII_WORD_RE = /[A-Za-z]+(?:['’][A-Za-z]+)*|[^A-Za-z]+/g
const OLD_ZHUANG_WORD_RE = /[A-Za-zƂƃƋƌƏəƎǝŊŋƟɵƜɯƧƨЗзɜꞫЧчƼƽƄƅ]+(?:['’][A-Za-zƂƃƋƌƏəƎǝŊŋƟɵƜɯƧƨЗзɜꞫЧчƼƽƄƅ]+)*|[^A-Za-zƂƃƋƌƏəƎǝŊŋƟɵƜɯƧƨЗзɜꞫЧчƼƽƄƅ]+/g
const TAYNUNG_WORD_RE = /(?:[Tt]['’])?[\p{L}\p{M}]+|[^\p{L}\p{M}]+/gu
const IPA_WORD_RE = /[A-Za-zʔɓɗθɕɣɲŋɬɛɔəɯːʲʷˀ̚˥˦˧˨˩0-9]+|[^A-Za-zʔɓɗθɕɣɲŋɬɛɔəɯːʲʷˀ̚˥˦˧˨˩0-9]+/g

/**
 * Convert running text between any two supported schemes:
 * `'old-zhuang'`, `'bouyei'`, `'zhuang'`, `'tay-nung'`, and `'ipa'`.
 * Non-matching text, spaces, punctuation, and line breaks are preserved verbatim.
 * @param {string} text
 * @param {SchemeId} from
 * @param {SchemeId} to
 * @returns {ConversionResult}
 */
export function convertBetween(text, from, to) {
  if (!text) return { text: '', tokens: [], converted: 0, caveats: 0, flagged: 0, issues: [] }

  const re = from === 'old-zhuang'
    ? OLD_ZHUANG_WORD_RE
    : from === 'tay-nung'
      ? TAYNUNG_WORD_RE
      : from === 'ipa'
        ? IPA_WORD_RE
        : ASCII_WORD_RE

  const matches = text.match(re) ?? []
  const ipaOrder = from === 'ipa' ? inferIpaVarietyOrder(matches, to) : undefined
  /** @type {TokenResult[]} */
  const tokens = []
  /** @type {ConversionIssue[]} */
  const issues = []
  const seenIssues = new Set()
  let converted = 0
  let caveats = 0
  let flagged = 0

  for (const piece of matches) {
    const isWord = from === 'old-zhuang'
      ? /^[A-Za-zƂƃƋƌƏəƎǝŊŋƟɵƜɯƧƨЗзɜꞫЧчƼƽƄƅ]/.test(piece)
      : from === 'tay-nung'
        ? /^(?:[Tt]['’])?[A-Za-zÀ-ỹđĐ\p{M}]/u.test(piece) && !/^[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u.test(piece)
        : from === 'ipa'
          ? /[A-Za-zʔɓɗθɕɣɲŋɬɛɔəɯ]/.test(piece)
          : /^[A-Za-z]/.test(piece)

    if (isWord) {
      const token = from === 'tay-nung'
        ? convertTayNungWord(piece, to)
        : from === 'ipa'
          ? convertIpaWord(piece, to, ipaOrder)
          : convertSegmentedWord(piece, from, to)
      tokens.push(token)
      for (const syl of token.syllables) {
        if (syl.status === 'flagged') {
          flagged++
          const key = `flagged:${token.source}:${syl.source}:${syl.reasons.join(',')}`
          if (!seenIssues.has(key)) {
            seenIssues.add(key)
            issues.push({
              word: token.source,
              syllable: syl.source,
              output: syl.target,
              status: 'flagged',
              reasons: syl.reasons,
            })
          }
        } else if (syl.status === 'caveat') {
          converted++
          caveats++
          const key = `caveat:${token.source}:${syl.source}:${syl.reasons.join(',')}`
          if (!seenIssues.has(key)) {
            seenIssues.add(key)
            issues.push({
              word: token.source,
              syllable: syl.source,
              output: syl.target,
              status: 'caveat',
              reasons: syl.reasons,
              alternative: syl.alternative,
            })
          }
        } else {
          converted++
        }
      }
      if (token.reasons.includes('ambiguous-split')) {
        if (!token.syllables.some(s => s.status === 'caveat')) caveats++
        const key = `ambiguous:${token.source}`
        if (!seenIssues.has(key)) {
          seenIssues.add(key)
          issues.push({
            word: token.source,
            syllable: token.source,
            output: token.target,
            status: 'caveat',
            reasons: ['ambiguous-split'],
          })
        }
      }
    } else {
      tokens.push({ kind: 'other', source: piece, target: piece, status: 'passthrough', reasons: [], syllables: [] })
    }
  }

  return {
    text: tokens.map(t => t.target).join(''),
    tokens,
    converted,
    caveats,
    flagged,
    issues,
  }
}

/**
 * Legacy helper: convert running text between Bouyei (1985) and New Zhuang (1982).
 * @param {string} text
 * @param {Direction} direction
 * @returns {ConversionResult}
 */
export function convertText(text, direction) {
  return direction === 'zhuang-to-bouyei'
    ? convertBetween(text, 'zhuang', 'bouyei')
    : convertBetween(text, 'bouyei', 'zhuang')
}

/** @param {string} text */
export const convertBouyeiToZhuang = text => convertBetween(text, 'bouyei', 'zhuang')

/** @param {string} text */
export const convertZhuangToBouyei = text => convertBetween(text, 'zhuang', 'bouyei')

/** @param {string} text */
export const convertOldZhuangToZhuang = text => convertBetween(text, 'old-zhuang', 'zhuang')

/** @param {string} text */
export const convertZhuangToOldZhuang = text => convertBetween(text, 'zhuang', 'old-zhuang')

// ---------------------------------------------------------------------------
// Orthography -> IPA (Zhuang 1982/1957 Wuming; Bouyei 1985 Wangmo; Tày–Nùng 1961)
// ---------------------------------------------------------------------------

/** @type {Record<string, string>} */
const ZHUANG_INITIAL_IPA = {
  '': 'ʔ', b: 'p', mb: 'ɓ', m: 'm', f: 'f', v: 'v',
  d: 't', nd: 'ɗ', n: 'n', s: 'θ', l: 'l',
  g: 'k', gv: 'kʷ', ng: 'ŋ', ngv: 'ŋʷ', h: 'h', r: 'ɣ',
  c: 'ɕ', gy: 'kʲ', ny: 'ɲ', y: 'j', by: 'pʲ', my: 'mʲ',
}

/** @type {Record<string, string>} */
const ZHUANG_OPEN_FINAL_IPA = {
  a: 'aː', o: 'oː', e: 'eː', i: 'iː', u: 'uː', w: 'ɯː',
  ai: 'aːi', ae: 'ai', oi: 'oːi', wi: 'ɯːi', au: 'aːu', aeu: 'au', eu: 'eːu', iu: 'iːu', aw: 'aɯ',
  ei: 'ei', ui: 'uːi', ou: 'ou',
  am: 'aːm', an: 'aːn', ang: 'aːŋ',
  aem: 'am', aen: 'an', aeng: 'aŋ',
  om: 'oːm', on: 'oːn', ong: 'oːŋ',
  oem: 'om', oen: 'on', oeng: 'oŋ',
  em: 'eːm', en: 'eːn', eng: 'eːŋ',
  iem: 'iːm', ien: 'iːn', ieng: 'iːŋ',
  im: 'im', in: 'in', ing: 'iŋ',
  uem: 'uːm', uen: 'uːn', ueng: 'uːŋ',
  um: 'um', un: 'un', ung: 'uŋ',
  wen: 'ɯːn', wn: 'ɯn', wng: 'ɯŋ',
}

/** @type {Record<string, string>} */
const ZHUANG_CHECKED_STEM_IPA = {
  ab: 'aːp̚', ad: 'aːt̚', ag: 'aːk̚',
  aeb: 'ap̚', aed: 'at̚', aeg: 'ak̚',
  ob: 'oːp̚', od: 'oːt̚', og: 'oːk̚',
  oeb: 'op̚', oed: 'ot̚', oeg: 'ok̚',
  eb: 'eːp̚', ed: 'eːt̚', eg: 'eːk̚',
  ieb: 'iːp̚', ied: 'iːt̚', ieg: 'iːk̚',
  ib: 'ip̚', id: 'it̚', ig: 'ik̚',
  ueb: 'uːp̚', ued: 'uːt̚', ueg: 'uːk̚',
  ub: 'up̚', ud: 'ut̚', ug: 'uk̚',
  wed: 'ɯːt̚', wd: 'ɯt̚', wg: 'ɯk̚',
}

const ZHUANG_LONG_CHECKED = new Set([
  'ab', 'ad', 'ag', 'ob', 'od', 'og', 'eb', 'ed', 'eg',
  'ieb', 'ied', 'ieg', 'ueb', 'ued', 'ueg', 'wed',
])

/** @type {Record<number, string>} */
const ZHUANG_TONE_IPA = { 1: '˨˦', 2: '˧˩', 3: '˥', 4: '˦˨', 5: '˧˥', 6: '˧' }

/** @type {Record<string, string>} */
const BOUYEI_INITIAL_IPA = {
  '': 'ʔ', b: 'p', mb: 'ɓ', m: 'm', f: 'f', v: 'v', qv: 'ˀv',
  d: 't', nd: 'ɗ', n: 'n', s: 's', l: 'l',
  g: 'k', gv: 'kʷ', ng: 'ŋ', ngv: 'ŋʷ', h: 'x', r: 'z',
  x: 'ɕ', j: 'tɕ', ny: 'ɲ', y: 'j', qy: 'ˀj', by: 'pʲ', my: 'mʲ',
  p: 'pʰ', t: 'tʰ', k: 'kʰ', q: 'tɕʰ', z: 'ts', c: 'tsʰ',
  sl: 'ɬ', hr: 'ɣ',
}

/** @type {Record<string, string>} */
const BOUYEI_OPEN_FINAL_IPA = {
  a: 'a', o: 'o', ee: 'e', i: 'i', u: 'u', e: 'ɯ', ie: 'iə', ue: 'uə', ea: 'ɯə',
  aai: 'aːi', ai: 'ai', oi: 'oi', ei: 'ɯi', aau: 'aːu', au: 'au', eeu: 'eu', iu: 'iu', ae: 'aɯ',
  aam: 'aːm', aan: 'aːn', aang: 'aːŋ',
  am: 'am', an: 'an', ang: 'aŋ',
  oom: 'oːm', oon: 'oːn', oong: 'oːŋ',
  om: 'om', on: 'on', ong: 'oŋ',
  eem: 'em', een: 'en', eeng: 'eŋ',
  iam: 'iəm', ian: 'iən', iang: 'iəŋ',
  im: 'im', in: 'in', ing: 'iŋ',
  uam: 'uəm', uan: 'uən', uang: 'uəŋ',
  um: 'um', un: 'un', ung: 'uŋ',
  eam: 'ɯəm', ean: 'ɯən', eang: 'ɯəŋ',
  en: 'ɯn', eng: 'ɯŋ',
}

/** @type {Record<string, string>} */
const BOUYEI_CHECKED_STEM_IPA = {
  aab: 'aːp̚', ab: 'ap̚', oob: 'oːp̚', ob: 'op̚', eeb: 'ep̚',
  iab: 'iəp̚', ib: 'ip̚', uab: 'uəp̚', ub: 'up̚', eab: 'ɯəp̚',
  aad: 'aːt̚', ad: 'at̚', ood: 'oːt̚', od: 'ot̚', eed: 'et̚',
  iad: 'iət̚', id: 'it̚', uad: 'uət̚', ud: 'ut̚', ead: 'ɯət̚', ed: 'ɯt̚',
  ag: 'ak̚', og: 'ok̚', eeg: 'ek̚', ig: 'ik̚', ug: 'uk̚', eg: 'ɯk̚',
}

/** @type {Record<number, string>} */
const BOUYEI_TONE_IPA = { 1: '˨˦', 2: '˩˩', 3: '˥˧', 4: '˧˩', 5: '˧˥', 6: '˧˧', 7: '˧˥', 8: '˧˧' }

/** @type {Record<string, string>} */
const TAYNUNG_INITIAL_IPA = {
  '': 'ʔ', b: 'ɓ', bj: 'ɓʲ', c: 'k', k: 'k', qu: 'kʷ', ch: 'c', d: 'z', đ: 'ɗ',
  f: 'f', h: 'h', kh: 'kʰ', l: 'l', m: 'm', mj: 'mʲ', n: 'n', ng: 'ŋ', ngh: 'ŋ',
  nh: 'ɲ', p: 'p', pj: 'pʲ', ph: 'pʰ', phj: 'pʰʲ', r: 'r', sl: 'ɬ', t: 't', th: 'tʰ',
  v: 'v', x: 's',
}

/** @type {Record<number, string>} */
const TAYNUNG_TONE_IPA = {
  1: '˧', 2: '˧˨', 3: '˨˩˧', 4: '˧˨ˀ', 5: '˧˥', 6: '˩', 7: '˧˥', 8: '˧˨ˀ',
}

/** @param {ParsedSyllable} parsed */
function zhuangParsedToIpa(parsed) {
  const init = ZHUANG_INITIAL_IPA[parsed.initial]
  const fin = parsed.checked ? ZHUANG_CHECKED_STEM_IPA[parsed.final] : ZHUANG_OPEN_FINAL_IPA[parsed.final]
  if (init === undefined || !fin) return null
  const tone = parsed.checked
    ? (parsed.tone === 7 ? (ZHUANG_LONG_CHECKED.has(parsed.final) ? '˧˥' : '˥') : '˧')
    : ZHUANG_TONE_IPA[parsed.tone]
  return tone ? `${init}${fin}${tone}` : null
}

/** @param {ParsedSyllable} parsed */
function oldZhuangParsedToIpa(parsed) {
  const init = OLD_TO_Z_INITIAL[parsed.initial]
  const fin = parsed.checked ? OLD_TO_Z_CHECKED.get(parsed.final) : OLD_TO_Z_OPEN.get(parsed.final)
  if (init === undefined || !fin) return null
  return zhuangParsedToIpa({ ...parsed, initial: init, final: fin })
}

/** @param {ParsedSyllable} parsed */
function bouyeiParsedToIpa(parsed) {
  if (parsed.loanwordFinal) return null
  const init = BOUYEI_INITIAL_IPA[parsed.initial]
  const fin = parsed.checked ? BOUYEI_CHECKED_STEM_IPA[parsed.final] : BOUYEI_OPEN_FINAL_IPA[parsed.final]
  const tone = BOUYEI_TONE_IPA[parsed.tone]
  if (init === undefined || !fin || !tone) return null
  return `${init}${fin}${tone}`
}

/** @param {ParsedSyllable} parsed */
function tayNungParsedToIpa(parsed) {
  if (parsed.loanwordInitial || parsed.dialectInitial || parsed.loanwordTone) return null
  const init = TAYNUNG_INITIAL_IPA[parsed.initial]
  const fin = parsed.checked ? TAYNUNG_CHECKED_FINAL_IPA[parsed.final] : TAYNUNG_OPEN_FINAL_IPA[parsed.final]
  const tone = TAYNUNG_TONE_IPA[parsed.tone]
  if (init === undefined || !fin || !tone) return null
  return `${init}${fin}${tone}`
}

/**
 * Transcribe one 1982 Standard Zhuang (Wuming) syllable into IPA, or null if not a regular syllable.
 * @param {string} raw
 * @returns {string | null}
 */
export function zhuangToIpa(raw) {
  const parsed = parseZhuangSyllable(raw.trim())
  return parsed ? zhuangParsedToIpa(parsed) : null
}

/**
 * Transcribe one 1957 Old Zhuang (Wuming / Bouyei–Zhuang Alliance) syllable into IPA, or null if unparsed.
 * @param {string} raw
 * @returns {string | null}
 */
export function oldZhuangToIpa(raw) {
  const parsed = parseOldZhuangSyllable(raw.trim())
  return parsed ? oldZhuangParsedToIpa(parsed) : null
}

/**
 * Transcribe one 1985 Standard Bouyei (Wangmo Fuxing) syllable into IPA, or null if loanword-final or unparsed.
 * @param {string} raw
 * @returns {string | null}
 */
export function bouyeiToIpa(raw) {
  const parsed = parseBouyeiSyllable(raw.trim())
  return parsed ? bouyeiParsedToIpa(parsed) : null
}

/**
 * Transcribe one 1961 Tày–Nùng Quốc ngữ syllable into IPA, or null if loanword/dialectal/unparsed.
 * @param {string} raw
 * @returns {string | null}
 */
export function tayNungToIpa(raw) {
  const parsed = parseTayNungSyllable(raw.trim())
  return parsed ? tayNungParsedToIpa(parsed) : null
}

const OLD_ZHUANG_MARKER_RE = /[ƂƃƋƌƏəƎǝŊŋƟɵƜɯƧƨЗзɜꞫЧчƼƽƄƅ]/

/**
 * Transcribe a Sawndip (Zhuang, 1982 or 1957 Old Zhuang), Bouyei, or Tày–Nùng reading into IPA,
 * or null for other traditions or unparsed forms.
 * @param {string | undefined} traditionOrLang
 * @param {string} raw
 * @returns {string | null}
 */
export function traditionReadingIpa(traditionOrLang, raw) {
  if (traditionOrLang === 'old-zhuang' || traditionOrLang === 'za-1957') return oldZhuangToIpa(raw)
  if (traditionOrLang === 'zhuang' || traditionOrLang === 'za') {
    return OLD_ZHUANG_MARKER_RE.test(raw) ? oldZhuangToIpa(raw) : zhuangToIpa(raw)
  }
  if (traditionOrLang === 'bouyei' || traditionOrLang === 'pcc' || traditionOrLang === '布依語') return bouyeiToIpa(raw)
  if (traditionOrLang === 'tay-nung' || traditionOrLang === 'tyz') return tayNungToIpa(raw)
  return null
}

// ---------------------------------------------------------------------------
// IPA -> Orthography reverse parsing (Zhuang, Bouyei, and Tày–Nùng IPA)
// ---------------------------------------------------------------------------

/** @type {Record<string, string>} */
const DIGIT_TO_CHAO = { '1': '˩', '2': '˨', '3': '˧', '4': '˦', '5': '˥' }

/**
 * Normalize numeric Chao digits (e.g. 24, 31, 55, 32ʔ) to Chao tone letters.
 * @param {string} raw
 */
function normalizeIpaToken(raw) {
  return raw
    .trim()
    .replace(/^[[\]/]+|[[\]/]+$/g, '')
    .replace(/[1-5]/g, d => DIGIT_TO_CHAO[d])
    .replace(/([˥˦˧˨˩])ʔ$/, '$1ˀ')
    .replace(/˥˥$/, '˥')
    .replace(/([ptk])([˥˦˧˨˩])/, '$1̚$2')
}

// Invert initial & final IPA tables (longest-first initial matching)
/** @param {Record<string, string>} map */
function invertTable(map) {
  /** @type {Map<string, string>} */
  const out = new Map()
  for (const [k, v] of Object.entries(map)) {
    if (!out.has(v)) out.set(v, k)
  }
  return out
}

const IPA_TO_Z_INIT = invertTable(ZHUANG_INITIAL_IPA)
const IPA_TO_Z_OPEN = invertTable(ZHUANG_OPEN_FINAL_IPA)
const IPA_TO_Z_CHECKED = invertTable(ZHUANG_CHECKED_STEM_IPA)
const IPA_TO_Z_TONE = new Map(Object.entries(ZHUANG_TONE_IPA).map(([t, v]) => [v, Number(t)]))

const IPA_TO_B_INIT = invertTable(BOUYEI_INITIAL_IPA)
const IPA_TO_B_OPEN = invertTable(BOUYEI_OPEN_FINAL_IPA)
const IPA_TO_B_CHECKED = invertTable(BOUYEI_CHECKED_STEM_IPA)
const IPA_TO_B_TONE = new Map([['˨˦', 1], ['˩˩', 2], ['˥˧', 3], ['˧˩', 4], ['˧˥', 5], ['˧˧', 6]])

const IPA_TO_T_INIT = invertTable(TAYNUNG_INITIAL_IPA)
const IPA_TO_T_OPEN = invertTable(TAYNUNG_OPEN_FINAL_IPA)
const IPA_TO_T_CHECKED = invertTable(TAYNUNG_CHECKED_FINAL_IPA)
const IPA_TO_T_TONE = new Map([['˧', 1], ['˧˨', 2], ['˨˩˧', 3], ['˧˨ˀ', 4], ['˧˥', 5], ['˩', 6]])

const Z_IPA_INITS = [...IPA_TO_Z_INIT.keys()].sort((a, b) => b.length - a.length)
const B_IPA_INITS = [...IPA_TO_B_INIT.keys()].sort((a, b) => b.length - a.length)
const T_IPA_INITS = [...IPA_TO_T_INIT.keys()].sort((a, b) => b.length - a.length)

/**
 * Try parsing one normalized IPA syllable as a specific variety (`zhuang`, `bouyei`, or `tay-nung`).
 * @param {string} raw
 * @param {'zhuang' | 'bouyei' | 'tay-nung'} variety
 * @returns {ParsedSyllable | null}
 */
export function parseIpaSyllable(raw, variety) {
  const s = normalizeIpaToken(raw)
  const m = s.match(/^(.+?)([˥˦˧˨˩]+ˀ?)$/)
  if (!m) return null
  const [, body, toneStr] = m

  if (variety === 'zhuang') {
    const ipaInit = Z_IPA_INITS.find(k => body.startsWith(k))
    if (ipaInit === undefined) return null
    const init = IPA_TO_Z_INIT.get(ipaInit)
    const finStr = body.slice(ipaInit.length)
    if (init === undefined || !finStr) return null
    const checkedStem = IPA_TO_Z_CHECKED.get(finStr)
    if (checkedStem) {
      const expected7 = ZHUANG_LONG_CHECKED.has(checkedStem) ? '˧˥' : '˥'
      const tone = toneStr === expected7 ? 7 : toneStr === '˧' || toneStr === '˧˧' ? 8 : 0
      if (!tone) return null
      const coda = /** @type {'p' | 't' | 'k' | 'b' | 'd' | 'g'} */ (
        tone === 7 ? LOW_TO_HIGH_CODA[checkedStem.slice(-1)] : checkedStem.slice(-1)
      )
      return {
        initial: init, final: checkedStem, tone, toneLetter: '', checked: true, coda,
        loanwordTone: false, loanwordInitial: false, loanwordFinal: false, dialectInitial: false,
      }
    }
    const openFin = IPA_TO_Z_OPEN.get(finStr)
    const tone = IPA_TO_Z_TONE.get(toneStr) ?? (toneStr === '˧˧' ? 6 : undefined)
    if (!openFin || !tone) return null
    return {
      initial: init, final: openFin, tone, toneLetter: ZHUANG_TONE_TO_LETTER[tone], checked: false, coda: '',
      loanwordTone: false, loanwordInitial: false, loanwordFinal: false, dialectInitial: false,
    }
  }

  if (variety === 'bouyei') {
    const ipaInit = B_IPA_INITS.find(k => body.startsWith(k))
    if (ipaInit === undefined) return null
    const init = IPA_TO_B_INIT.get(ipaInit)
    const finStr = body.slice(ipaInit.length)
    if (init === undefined || !finStr) return null
    const checkedStem = IPA_TO_B_CHECKED.get(finStr)
    if (checkedStem) {
      const tone = toneStr === '˧˥' ? 7 : toneStr === '˧˧' || toneStr === '˧' ? 8 : 0
      if (!tone) return null
      const coda = /** @type {'b' | 'd' | 'g'} */ (checkedStem.slice(-1))
      return {
        initial: init, final: checkedStem, tone, toneLetter: tone === 7 ? 't' : '', checked: true, coda,
        loanwordTone: false,
        loanwordInitial: BOUYEI_LOAN_INITIALS.has(init),
        loanwordFinal: false,
        dialectInitial: BOUYEI_DIALECT_INITIALS.has(init),
      }
    }
    const openFin = IPA_TO_B_OPEN.get(finStr)
    const tone = IPA_TO_B_TONE.get(toneStr) ?? (toneStr === '˧' ? 6 : undefined)
    if (!openFin || !tone) return null
    return {
      initial: init, final: openFin, tone, toneLetter: BOUYEI_TONE_TO_LETTER[tone], checked: false, coda: '',
      loanwordTone: false,
      loanwordInitial: BOUYEI_LOAN_INITIALS.has(init),
      loanwordFinal: false,
      dialectInitial: BOUYEI_DIALECT_INITIALS.has(init),
    }
  }

  // Tày–Nùng IPA
  const ipaInit = T_IPA_INITS.find(k => body.startsWith(k))
  if (ipaInit === undefined) return null
  const init = IPA_TO_T_INIT.get(ipaInit)
  const finStr = body.slice(ipaInit.length)
  if (init === undefined || !finStr) return null
  const checkedFin = IPA_TO_T_CHECKED.get(finStr)
  if (checkedFin) {
    const tone = toneStr === '˧˥' ? 7 : toneStr === '˧˨ˀ' ? 8 : 0
    if (!tone) return null
    const coda = /** @type {'p' | 't' | 'c'} */ (checkedFin.endsWith('ch') ? 'c' : checkedFin.slice(-1))
    return {
      initial: init, final: checkedFin, tone, toneLetter: TAYNUNG_TONE_TO_MARK[tone], checked: true, coda,
      loanwordTone: false, loanwordInitial: false, loanwordFinal: false, dialectInitial: false,
    }
  }
  const openFin = IPA_TO_T_OPEN.get(finStr)
  const tone = IPA_TO_T_TONE.get(toneStr)
  if (!openFin || !tone) return null
  return {
    initial: init, final: openFin, tone, toneLetter: TAYNUNG_TONE_TO_MARK[tone], checked: false, coda: '',
    loanwordTone: false, loanwordInitial: false, loanwordFinal: false, dialectInitial: false,
  }
}

/**
 * Render a parsed syllable back into its own orthography.
 * @param {ParsedSyllable} syl
 * @param {'zhuang' | 'bouyei' | 'tay-nung'} scheme
 */
function renderParsedOwn(syl, scheme) {
  if (scheme === 'zhuang') {
    if (syl.checked) {
      const fin = syl.tone === 7 ? syl.final.slice(0, -1) + LOW_TO_HIGH_CODA[syl.final.slice(-1)] : syl.final
      return syl.initial + fin
    }
    return syl.initial + syl.final + ZHUANG_TONE_TO_LETTER[syl.tone]
  }
  if (scheme === 'bouyei') {
    if (syl.checked) {
      return syl.initial + (syl.tone === 7 ? `${syl.final}t` : syl.final)
    }
    return syl.initial + syl.final + BOUYEI_TONE_TO_LETTER[syl.tone]
  }
  const init = spellTayNungInitial(syl.initial, syl.final)
  return init + applyTayNungTone(syl.final, syl.tone)
}

/**
 * Convert one IPA syllable into a target orthography.
 * Tries matching the inferred or target-native IPA first, then falls back to the other attested varieties.
 * @param {string} source
 * @param {'old-zhuang' | 'bouyei' | 'zhuang' | 'tay-nung'} to
 * @param {('zhuang' | 'bouyei' | 'tay-nung')[]} [varietyOrder]
 * @returns {SyllableResult}
 */
function ipaSyllableToScheme(source, to, varietyOrder) {
  /** @type {('zhuang' | 'bouyei' | 'tay-nung')[]} */
  const order = varietyOrder ?? (to === 'bouyei'
    ? ['bouyei', 'zhuang', 'tay-nung']
    : to === 'tay-nung'
      ? ['tay-nung', 'zhuang', 'bouyei']
      : ['zhuang', 'bouyei', 'tay-nung'])

  for (const variety of order) {
    const parsed = parseIpaSyllable(source, variety)
    if (!parsed) continue
    if (variety === to) {
      return { source, target: renderParsedOwn(parsed, variety), status: 'converted', reasons: [] }
    }
    if (variety === 'zhuang' && to === 'old-zhuang') {
      return zhuangSylToOldZhuang(source, parsed)
    }
    return convertOrthographySyllable(source, parsed, variety, to)
  }

  return { source, target: source, status: 'flagged', reasons: ['unparsed'] }
}
