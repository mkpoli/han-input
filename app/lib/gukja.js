/** @typedef {{ char?: string, ids: string, reading: string, gugyeol?: true }} GukjaEntry
 * A Korean character for a sound. `reading` is empty where the source gives none; a `gugyeol` one is a mark of 口訣. */
/** @typedef {'throat' | 'back' | 'lip' | 'teeth' | 'tongue'} Place */
/** @typedef {'kai' | 'he' | 'qi' | 'cuo'} Hu */
/** @typedef {{ final: string, vowel: string, hu: Hu }} Column */
/** @typedef {{ place: Place, initial: string, span: number, cells: GukjaEntry[][] }} Row `span` is 0 but in the first row of a place. */
/** @typedef {{ id: string, finals: { final: string, count: number, span: number }[], hus: { hu: Hu, final: string, span: number }[], columns: Column[], rows: Row[] }} Chart */

const INITIALS = [...'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ']
const VOWELS = [...'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ']
const FINALS = ['', ...'ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ']

/** The order of the chart, as in a Chinese rhyme table. */
const PLACES = /** @type {const} */ ([['throat', 'ㅎㅇ'], ['back', 'ㄱㅋㄲ'], ['lip', 'ㅂㅍㅃㅁ'], ['teeth', 'ㅈㅊㅉㅅㅆ'], ['tongue', 'ㄷㅌㄸㄴㄹ']])
const HUS = /** @type {const} */ ([['kai', 'ㅏㅐㅓㅔㅡㅢ'], ['he', 'ㅗㅘㅙㅚㅜㅝㅞㅟ'], ['qi', 'ㅣㅑㅒㅕㅖ'], ['cuo', 'ㅛㅠ']])
/** Open, nasal and stopped finals of one place stand side by side. */
const GROUPS = /** @type {const} */ ([['lip', ['ㅁ', 'ㅂ']], ['throat', ['', 'ㅇ', 'ㄱ']], ['tongue', ['ㄴ', 'ㄷ', 'ㄹ']], ['tongue-s', ['ㅅ', 'ㅈ']]])

/** @param {string} final @returns {'yin' | 'yang' | 'ru'} */
export const toneOf = final => (final === '' ? 'yin' : 'ㅁㄴㅇ'.includes(final) ? 'yang' : 'ru')

/** The letters of a syllable, or null for anything but one syllable. @param {string} reading */
export function lettersOf(reading) {
  const n = [...reading].length === 1 ? (reading.codePointAt(0) ?? 0) - 0xAC00 : -1
  if (n < 0 || n >= 11172) return null
  return { initial: INITIALS[Math.floor(n / 588)], vowel: VOWELS[Math.floor(n % 588 / 28)], final: FINALS[n % 28] }
}

/** The charts of the one-syllable entries, without empty rows and columns, and the entries that have no place in them.
 * @param {GukjaEntry[]} entries @returns {{ charts: Chart[], left: GukjaEntry[] }} */
export function chartsOf(entries) {
  /** @type {Map<string, GukjaEntry[]>} */
  const cells = new Map()
  /** @type {GukjaEntry[]} */
  const left = []
  for (const entry of entries) {
    const at = lettersOf(entry.reading)
    if (!at || !GROUPS.some(([, finals]) => /** @type {readonly string[]} */ (finals).includes(at.final))) { left.push(entry); continue }
    const key = at.initial + at.vowel + at.final
    cells.set(key, [...cells.get(key) ?? [], entry])
  }
  const charts = GROUPS.map(([id, finals]) => {
    const columns = finals.flatMap(final => HUS.flatMap(([hu, vowels]) => [...vowels].map(vowel => ({ final, vowel, hu }))))
      .filter(({ final, vowel }) => INITIALS.some(initial => cells.has(initial + vowel + final)))
    const rows = PLACES.flatMap(([place, initials]) => {
      const used = [...initials].filter(initial => columns.some(({ vowel, final }) => cells.has(initial + vowel + final)))
      return used.map((initial, i) => ({ place, initial, span: i ? 0 : used.length, cells: columns.map(({ vowel, final }) => cells.get(initial + vowel + final) ?? []) }))
    })
    /** @type {Chart['hus']} */
    const hus = []
    columns.forEach(({ hu, final }, i) => {
      if (i && columns[i - 1].hu === hu && columns[i - 1].final === final) hus[hus.length - 1].span++
      else hus.push({ hu, final, span: 1 })
    })
    const heads = finals.map(final => ({
      final, span: columns.filter(column => column.final === final).length,
      count: rows.reduce((sum, row) => sum + row.cells.reduce((n, cell, i) => n + (columns[i].final === final ? cell.length : 0), 0), 0),
    })).filter(head => head.span)
    return { id, finals: heads, hus, columns, rows }
  }).filter(chart => chart.columns.length)
  return { charts, left }
}

/** @type {Promise<GukjaEntry[]> | undefined} */
let pending
export const loadGukja = () => (pending ??= import('../../data/gukja.json')
  .then(file => /** @type {GukjaEntry[]} */ (/** @type {unknown} */ (file.default)))
  .catch(error => { pending = undefined; throw error }))
