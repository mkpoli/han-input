// A Chinese text of Wiktionary in both scripts. Its editors write in either.
import { Converter } from 'opencc-js'

const toSimplified = Converter({ from: 't', to: 'cn' })
const toTraditional = Converter({ from: 'cn', to: 'tw' })

/** Where the converter picks a rarer form or the wrong one of two characters. */
const PREFERRED = /** @type {const} */ ([['瞭解', '了解'], ['傢俱', '家具'], ['燻', '熏'], ['柺', '拐']])
/** Texts too short to tell the character from: 只 before a ship is the measure word, 游 is "to swim". @type {Record<string, string>} */
const SHORT = { '只（船）': '隻（船）', 游: '游' }

/** Drops a repeated item, as when one was listed in both scripts. @param {string} text */
const once = text => (/[（(；;[]/.test(text) ? text : [...new Set(text.split('，'))].join('，'))

/** @param {string} text @returns {{ hant: string, hans: string }} */
export function bothScripts(text) {
  // A text with traditional characters only is left as it is, since 干, 里 or 只 in it mean themselves.
  const hant = SHORT[text] ?? (toSimplified(text) !== text && !/[庙经贩伙着]/.test(text) ? text
    : PREFERRED.reduce((out, [from, to]) => out.replaceAll(from, to), toTraditional(text)))
  return { hant: once(hant), hans: once(toSimplified(text).replace(/(?<!显)著(?![名作者])/g, '着')) }
}
