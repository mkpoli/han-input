// Characters Adobe-Japan1 registers more forms of than Hanyo-Denshi and Moji_Joho: the data of the page, and how its
// editors group them. scripts/build_variation_sequences.py counts the characters and writes their forms.

/** @typedef {{ vs: string, in: [collection: number, name: string][], glyph: string | null, path: number | null }} Form */
/** @typedef {{ char: string, counts: [aj1: number, hd: number, mj: number], sequences: Form[] }} Character */
/**
 * @typedef {{ ivd: string, collections: string[], counts: { all: number, aj1OverMj: number, mjOverAj1: number },
 *   fewer: Character[], partly: Character[], absent: Character[], outlines: string[] }} Compared
 */

/**
 * The editors’ grouping, by the parts in which the forms differ in the charts of IVD 2026-08-03. It is a judgement;
 * the database gives no reason for a form.
 * @type {{ id: string, chars: Record<string, string> }[]}
 */
export const GROUPS = [
  { id: 'walk', chars: { 逢: '⻌丰', 返: '⻌反', 逃: '⻌兆', 迅: '⻌卂' } },
  { id: 'ci', chars: { 次: '冫', 姿: '冫', 諮: '冫', 資: '冫' } },
  {
    id: 'one', chars: {
      害: '丰', 穴: '八', 注: '主', 派: '𠂢', 喩: '俞', 媾: '冓', 埴: '直', 靭: '刃', 廊: '良', 猷: '酋', 蠅: '黽', 訊: '卂', 譖: '兓', 渣: '旦', 賊: '戎',
    },
  },
  { id: 'two', chars: { 晟: '日成', 朕: '月关', 飯: '飠反', 爵: '爫艮' } },
]

/** What the charts show beyond the parts, by character: the message that says it. @type {Record<string, string>} */
export const NOTES = { 逢: '逢', 次: '次', 姿: '次', 諮: '次', 資: '次', 注: '注', 渣: '渣' }

/**
 * The characters in the editors’ groups; one they have not placed stands in a last group, `other`.
 * @param {Character[]} characters @returns {{ id: string, characters: { row: Character, parts: string[] }[] }[]}
 */
export function groupCharacters(characters) {
  const left = new Map(characters.map(row => [row.char, row]))
  const groups = GROUPS.map(({ id, chars }) => ({
    id,
    characters: Object.entries(chars).flatMap(([char, parts]) => {
      const row = left.get(char)
      left.delete(char)
      return row ? [{ row, parts: [...parts] }] : []
    }),
  }))
  return [...groups, { id: 'other', characters: [...left.values()].map(row => ({ row, parts: [] })) }].filter(group => group.characters.length)
}

/** The forms one of the given collections registers. @param {Character} row @param {number[]} collections */
export const formsIn = (row, collections) => row.sequences.filter(form => form.in.some(([at]) => collections.includes(at)))
