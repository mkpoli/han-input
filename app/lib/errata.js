// Where the copies of a dictionary disagree on a headword, with the form a source proposes.
// Every headword was seen on the page of the copy named; docs/materials.md says how.

/** `proposed` is the form the source holds to be right; it is absent where the source names none for the book.
 * `patched` names the copy in which the source finds the headword altered by a later hand.
 * @typedef {'shanghai' | 'taipei' | 'yangzhou'} LeipianCopy */
/** @typedef {{ book: string, place: { volume: string, leaf: number }, fanqie: string,
 *   copies: Record<LeipianCopy, string>, patched?: LeipianCopy, proposed?: string, source: string }} Erratum */

const FENG = '馮先思《臺北故宮藏明鈔本〈類篇〉考略》，《文獻語言學》第十二輯（中華書局，2021） https://mp.weixin.qq.com/s/-5iTFATfbPCh1nwEfEZgtg'

/** @param {string} volume @param {number} leaf @param {string} fanqie
 * @param {Record<LeipianCopy, string>} copies @param {{ patched?: LeipianCopy, proposed?: string }} [judged] @returns {Erratum} */
const leipian = (volume, leaf, fanqie, copies, judged) => ({ book: '類篇', place: { volume, leaf }, fanqie, copies, ...judged, source: FENG })

/** @type {readonly Erratum[]} */
export const errata = [
  leipian('二上', 11, '篇夷切', { shanghai: '𠹦', taipei: '㗪', yangzhou: '㗪' }, { patched: 'taipei', proposed: '𠹦' }),
  leipian('二上', 21, '普弭切', { shanghai: '吡', taipei: '呲', yangzhou: '吡' }, { patched: 'taipei', proposed: '吡' }),
  leipian('三下', 6, '除庚切', { shanghai: '𣪿', taipei: '𣪼', yangzhou: '𣪼' }, { patched: 'taipei' }),
  leipian('九下', 19, '抽知切', { shanghai: '𧴐', taipei: '𧴁', yangzhou: '𧴁' }, { patched: 'taipei', proposed: '𧴐' }),
  leipian('十上', 16, '抽知切', { shanghai: '𤢌', taipei: '𤢌', yangzhou: '𤡢' }, { patched: 'yangzhou' }),
  leipian('十三中', 20, '丁結切', { shanghai: '𧍱', taipei: '螲', yangzhou: '𧍱' }, { patched: 'taipei', proposed: '𧍱' }),
  leipian('十四中', 4, '古雅切', { shanghai: '䑝', taipei: '䑝斝', yangzhou: '䑝' }, { patched: 'taipei', proposed: '斝' }),
]

/** The rows in which a character stands, as a headword or as the form proposed. @param {string} char */
export const errataOf = char => char
  ? errata.filter(row => row.proposed === char || Object.values(row.copies).some(heads => [...heads].includes(char)))
  : []
