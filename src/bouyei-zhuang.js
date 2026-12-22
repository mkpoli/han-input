// Orthography converter between Bouyei (布依文, 1981/1985 revision based on Wangmo Fuxing)
// and Standard / New Zhuang (新壯文, 1982 revision based on Wuming Northern Zhuang).
//
// Only regular orthographic correspondences between the two official schemes are converted.
// Dialect-specific finals, Mandarin loanword initials/finals/tones in Bouyei, and syllables
// without a regular counterpart are flagged rather than guessed.

/** @typedef {'bouyei-to-zhuang' | 'zhuang-to-bouyei'} Direction */

/** @typedef {'loanword-initial' | 'loanword-final' | 'loanword-tone' | 'dialect-initial' | 'bouyei-only-final' | 'zhuang-only-final' | 'unparsed' | 'glottal-initial' | 'ambiguous-split'} IssueReason */

/**
 * @typedef {{
 *   initial: string,
 *   final: string,
 *   tone: number,
 *   toneLetter: string,
 *   checked: boolean,
 *   coda: '' | 'p' | 't' | 'k' | 'b' | 'd' | 'g',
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

// ---------------------------------------------------------------------------
// Reference tables (used by both the converter and the UI legend)
// ---------------------------------------------------------------------------

/** @type {readonly { tone: number, category: string, zhuang: string, bouyei: string, bouyeiLoan: string, status: 'regular' | 'checked' }[]} */
export const TONE_TABLE = [
  { tone: 1, category: 'tone1', zhuang: '∅', bouyei: '-l', bouyeiLoan: '-q', status: 'regular' },
  { tone: 2, category: 'tone2', zhuang: '-z', bouyei: '-z', bouyeiLoan: '—', status: 'regular' },
  { tone: 3, category: 'tone3', zhuang: '-j', bouyei: '-c', bouyeiLoan: '-j', status: 'regular' },
  { tone: 4, category: 'tone4', zhuang: '-x', bouyei: '-x', bouyeiLoan: '-f', status: 'regular' },
  { tone: 5, category: 'tone5', zhuang: '-q', bouyei: '-s', bouyeiLoan: '—', status: 'regular' },
  { tone: 6, category: 'tone6', zhuang: '-h', bouyei: '-h', bouyeiLoan: '-y', status: 'regular' },
  { tone: 7, category: 'tone7', zhuang: '-p, -t, -k', bouyei: '-bt, -dt, -gt', bouyeiLoan: '—', status: 'checked' },
  { tone: 8, category: 'tone8', zhuang: '-b, -d, -g', bouyei: '-b, -d, -g', bouyeiLoan: '—', status: 'checked' },
]

/** @type {readonly { zhuang: string, bouyei: string, ipa: string, status: 'regular' | 'caveat' | 'loanword' | 'dialect' }[]} */
export const INITIAL_TABLE = [
  { zhuang: 'b', bouyei: 'b', ipa: 'p', status: 'regular' },
  { zhuang: 'mb', bouyei: 'mb', ipa: 'ɓ', status: 'regular' },
  { zhuang: 'm', bouyei: 'm', ipa: 'm', status: 'regular' },
  { zhuang: 'f', bouyei: 'f', ipa: 'f', status: 'regular' },
  { zhuang: 'v', bouyei: 'v / qv', ipa: 'v / ˀv', status: 'caveat' },
  { zhuang: 'd', bouyei: 'd', ipa: 't', status: 'regular' },
  { zhuang: 'nd', bouyei: 'nd', ipa: 'ɗ', status: 'regular' },
  { zhuang: 'n', bouyei: 'n', ipa: 'n', status: 'regular' },
  { zhuang: 's', bouyei: 's', ipa: 'θ / s', status: 'regular' },
  { zhuang: 'l', bouyei: 'l', ipa: 'l', status: 'regular' },
  { zhuang: 'g', bouyei: 'g', ipa: 'k', status: 'regular' },
  { zhuang: 'gv', bouyei: 'gv', ipa: 'kʷ', status: 'regular' },
  { zhuang: 'ng', bouyei: 'ng', ipa: 'ŋ', status: 'regular' },
  { zhuang: 'ngv', bouyei: 'ngv', ipa: 'ŋʷ', status: 'regular' },
  { zhuang: 'h', bouyei: 'h', ipa: 'h / x', status: 'regular' },
  { zhuang: 'r', bouyei: 'r', ipa: 'ɣ / z', status: 'regular' },
  { zhuang: 'c', bouyei: 'x', ipa: 'ɕ', status: 'regular' },
  { zhuang: 'gy', bouyei: 'j', ipa: 'kʲ / tɕ', status: 'regular' },
  { zhuang: 'ny', bouyei: 'ny', ipa: 'ɲ', status: 'regular' },
  { zhuang: 'y', bouyei: 'y / qy', ipa: 'j / ˀj', status: 'caveat' },
  { zhuang: 'by', bouyei: 'by', ipa: 'pʲ', status: 'regular' },
  { zhuang: 'my', bouyei: 'my', ipa: 'mʲ', status: 'regular' },
  { zhuang: '—', bouyei: 'p, t, k, q, z, c', ipa: 'pʰ, tʰ, kʰ, tɕʰ, ts, tsʰ', status: 'loanword' },
  { zhuang: '—', bouyei: 'sl, hr', ipa: 'ɬ, ɣ', status: 'dialect' },
]

/** @type {readonly { group: 'vowel' | 'diphthong' | 'nasal' | 'checked', zhuang: string, bouyei: string, ipa: string, status: 'regular' | 'bouyei-only' | 'zhuang-only' | 'loanword' }[]} */
export const FINAL_TABLE = [
  // Open vowels
  { group: 'vowel', zhuang: 'a', bouyei: 'a', ipa: 'aː / a', status: 'regular' },
  { group: 'vowel', zhuang: 'o', bouyei: 'o', ipa: 'oː / o', status: 'regular' },
  { group: 'vowel', zhuang: 'e', bouyei: 'ee', ipa: 'e', status: 'regular' },
  { group: 'vowel', zhuang: 'i', bouyei: 'i', ipa: 'i', status: 'regular' },
  { group: 'vowel', zhuang: 'u', bouyei: 'u', ipa: 'u', status: 'regular' },
  { group: 'vowel', zhuang: 'w', bouyei: 'e', ipa: 'ɯ', status: 'regular' },
  { group: 'vowel', zhuang: '—', bouyei: 'ie, ue, ea', ipa: 'iə, uə, ɯə', status: 'bouyei-only' },
  // Diphthongs
  { group: 'diphthong', zhuang: 'ai / ae', bouyei: 'aai / ai', ipa: 'aːi / ai', status: 'regular' },
  { group: 'diphthong', zhuang: 'au / aeu', bouyei: 'aau / au', ipa: 'aːu / au', status: 'regular' },
  { group: 'diphthong', zhuang: 'aw', bouyei: 'ae', ipa: 'aɯ', status: 'regular' },
  { group: 'diphthong', zhuang: 'oi / wi / eu / iu', bouyei: 'oi / ei / eeu / iu', ipa: 'oi, ɯi, eu, iu', status: 'regular' },
  { group: 'diphthong', zhuang: 'ei, ui, ou', bouyei: '—', ipa: 'ei, uːi, ou', status: 'zhuang-only' },
  { group: 'diphthong', zhuang: '—', bouyei: 'er, ao, ou, ia, io, iao, ua, uai, ui', ipa: 'Mandarin loans', status: 'loanword' },
  // Nasal codas
  { group: 'nasal', zhuang: 'a- / ae- (+ m/n/ng)', bouyei: 'aa- / a- (+ m/n/ng)', ipa: 'aː / a', status: 'regular' },
  { group: 'nasal', zhuang: 'o- / oe- (+ m/n/ng)', bouyei: 'oo- / o- (+ m/n/ng)', ipa: 'oː / o', status: 'regular' },
  { group: 'nasal', zhuang: 'e- (+ m/n/ng)', bouyei: 'ee- (+ m/n/ng)', ipa: 'e', status: 'regular' },
  { group: 'nasal', zhuang: 'ie- / ue- (+ m/n/ng)', bouyei: 'ia- / ua- (+ m/n/ng)', ipa: 'iː~iə / uː~uə', status: 'regular' },
  { group: 'nasal', zhuang: 'i- / u- (+ m/n/ng)', bouyei: 'i- / u- (+ m/n/ng)', ipa: 'i / u', status: 'regular' },
  { group: 'nasal', zhuang: 'wen / wn, wng', bouyei: 'ean / en, eng', ipa: 'ɯː~ɯə / ɯ', status: 'regular' },
  { group: 'nasal', zhuang: '—', bouyei: 'eam, eang', ipa: 'ɯəm, ɯəŋ', status: 'bouyei-only' },
  // Checked codas
  { group: 'checked', zhuang: '-p/-t/-k (7), -b/-d/-g (8)', bouyei: '-bt/-dt/-gt (7), -b/-d/-g (8)', ipa: 'p̚, t̚, k̚', status: 'regular' },
  { group: 'checked', zhuang: 'ak/ag, ok/og, iek/ieg, uek/ueg', bouyei: '—', ipa: 'aːk, oːk, iːk, uːk', status: 'zhuang-only' },
  { group: 'checked', zhuang: '—', bouyei: 'eabt, eab', ipa: 'ɯəp̚', status: 'bouyei-only' },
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
// Single-syllable parsers
// ---------------------------------------------------------------------------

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
 * @param {Direction} direction
 * @returns {{ slices: string[], parsed: ParsedSyllable[], ambiguous: boolean } | null}
 */
function segmentChunk(chunk, direction) {
  const parse = direction === 'bouyei-to-zhuang' ? parseBouyeiSyllable : parseZhuangSyllable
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
// Single-syllable conversion
// ---------------------------------------------------------------------------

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
 * @param {Direction} direction
 */
function needsApostrophe(left, right, direction) {
  const a = left.toLowerCase()
  const b = right.toLowerCase()
  if (!a || !b) return false
  // Vowel-initial second syllable after vowel/nasal or any ambiguous join
  if (/^[aeiou]/.test(b)) return true
  if (a.endsWith('n') && b.startsWith('g')) return true
  if (a.endsWith('n') && b.startsWith('y')) return true
  // Verify round-trip segmentation on the reverse direction
  const reverse = direction === 'bouyei-to-zhuang' ? 'zhuang-to-bouyei' : 'bouyei-to-zhuang'
  const reseg = segmentChunk(a + b, reverse)
  if (!reseg || reseg.slices.length !== 2 || reseg.slices[0] !== a || reseg.slices[1] !== b) {
    return true
  }
  return false
}

// ---------------------------------------------------------------------------
// Word & full-text conversion
// ---------------------------------------------------------------------------

/**
 * Convert one Latin word (possibly containing apostrophe syllable separators).
 * @param {string} word
 * @param {Direction} direction
 * @returns {TokenResult}
 */
function convertWord(word, direction) {
  // Split on explicit apostrophe separators (ASCII ' or curly ’)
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
      renderedParts.push(part)
      continue
    }
    if (!part) continue

    const seg = segmentChunk(part.toLowerCase(), direction)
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
      const res = direction === 'bouyei-to-zhuang'
        ? convertBouyeiSyllable(origSlice, seg.parsed[i])
        : convertZhuangSyllable(origSlice, seg.parsed[i])
      if (isAllCaps && res.status !== 'flagged') {
        res.target = res.target.toUpperCase()
        if (res.alternative) res.alternative = res.alternative.toUpperCase()
      }
      if (res.status === 'flagged') hasFlagged = true
      if (res.status === 'caveat') hasCaveat = true
      for (const r of res.reasons) if (!wordReasons.includes(r)) wordReasons.push(r)
      chunkResults.push(res)
      syllables.push(res)
    }

    // Join converted syllables, inserting ' only when needed to keep boundaries unambiguous
    let joined = ''
    for (let i = 0; i < chunkResults.length; i++) {
      const cur = chunkResults[i].target
      if (i > 0 && chunkResults[i - 1].status !== 'flagged' && chunkResults[i].status !== 'flagged') {
        if (needsApostrophe(chunkResults[i - 1].target, cur, direction)) {
          joined += "'"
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
 * Convert running text between Bouyei (1985) and New Zhuang (1982) romanization.
 * Non-Latin text, spaces, punctuation, and line breaks are preserved verbatim.
 * @param {string} text
 * @param {Direction} direction
 * @returns {ConversionResult}
 */
export function convertText(text, direction) {
  if (!text) return { text: '', tokens: [], converted: 0, caveats: 0, flagged: 0, issues: [] }

  // Match Latin words with internal apostrophes (e.g. bya'gaq, guang’aeng), keeping everything else as passthrough
  const matches = text.match(/[A-Za-z]+(?:['’][A-Za-z]+)*|[^A-Za-z]+/g) ?? []
  /** @type {TokenResult[]} */
  const tokens = []
  /** @type {ConversionIssue[]} */
  const issues = []
  const seenIssues = new Set()
  let converted = 0
  let caveats = 0
  let flagged = 0

  for (const piece of matches) {
    if (/^[A-Za-z]/.test(piece)) {
      const token = convertWord(piece, direction)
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

/** @param {string} text */
export const convertBouyeiToZhuang = text => convertText(text, 'bouyei-to-zhuang')

/** @param {string} text */
export const convertZhuangToBouyei = text => convertText(text, 'zhuang-to-bouyei')

// ---------------------------------------------------------------------------
// Orthography -> IPA (Standard Zhuang 1982 Wuming; Standard Bouyei 1985 Wangmo)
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

/**
 * Transcribe one 1982 Standard Zhuang (Wuming) syllable into IPA, or null if not a regular syllable.
 * @param {string} raw
 * @returns {string | null}
 */
export function zhuangToIpa(raw) {
  const parsed = parseZhuangSyllable(raw.trim())
  if (!parsed) return null
  const init = ZHUANG_INITIAL_IPA[parsed.initial]
  const fin = parsed.checked ? ZHUANG_CHECKED_STEM_IPA[parsed.final] : ZHUANG_OPEN_FINAL_IPA[parsed.final]
  if (init === undefined || !fin) return null
  const tone = parsed.checked
    ? (parsed.tone === 7 ? (ZHUANG_LONG_CHECKED.has(parsed.final) ? '˧˥' : '˥') : '˧')
    : ZHUANG_TONE_IPA[parsed.tone]
  return tone ? `${init}${fin}${tone}` : null
}

/**
 * Transcribe one 1985 Standard Bouyei (Wangmo Fuxing) syllable into IPA, or null if loanword-final or unparsed.
 * @param {string} raw
 * @returns {string | null}
 */
export function bouyeiToIpa(raw) {
  const parsed = parseBouyeiSyllable(raw.trim())
  if (!parsed || parsed.loanwordFinal) return null
  const init = BOUYEI_INITIAL_IPA[parsed.initial]
  const fin = parsed.checked ? BOUYEI_CHECKED_STEM_IPA[parsed.final] : BOUYEI_OPEN_FINAL_IPA[parsed.final]
  const tone = BOUYEI_TONE_IPA[parsed.tone]
  if (init === undefined || !fin || !tone) return null
  return `${init}${fin}${tone}`
}

/**
 * Transcribe a Sawndip (Zhuang) or Bouyei reading string into IPA, or null for other traditions or unparsed forms.
 * @param {string | undefined} traditionOrLang
 * @param {string} raw
 * @returns {string | null}
 */
export function traditionReadingIpa(traditionOrLang, raw) {
  if (traditionOrLang === 'zhuang' || traditionOrLang === 'za') return zhuangToIpa(raw)
  if (traditionOrLang === 'bouyei' || traditionOrLang === 'pcc' || traditionOrLang === '布依語') return bouyeiToIpa(raw)
  return null
}
