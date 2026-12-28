// A Chinese text of Wiktionary in both scripts. Its editors write in either.
import { Converter } from 'opencc-js'

const toSimplified = Converter({ from: 't', to: 'cn' })
const toTraditional = Converter({ from: 'cn', to: 'tw' })

/** Where the converter picks a rarer form or the wrong one of two characters. */
const PREFERRED = /** @type {const} */ ([['瞭解', '了解'], ['傢俱', '家具'], ['燻', '熏'], ['柺', '拐']])
/** Texts too short to tell the character from: 只 before a ship is the measure word, 游 is "to swim". @type {Record<string, string>} */
const SHORT = { '只（船）': '隻（船）', 游: '游' }

/** Common simplified characters that no traditional text has, for a text that mixes the scripts. */
const SIMPLIFIED_ONLY = /[庙经贩伙着发头时个们这说见书长门车东乐开关对会来问间过还让认识语词]/

/** Drops a repeated item, as when one was listed in both scripts. @param {string} text */
const once = text => (/[（(；;[]/.test(text) ? text : [...new Set(text.split('，'))].join('，'))

/** @param {string} source @returns {{ hant: string, hans: string }} */
export function bothScripts(source) {
  // The measure 斗 is one character in both scripts.
  const text = source.replaceAll('公鬥', '公斗')
  // A text with traditional characters only is left as it is, since 干, 里 or 只 in it mean themselves.
  const hant = SHORT[text] ?? (toSimplified(text) !== text && !SIMPLIFIED_ONLY.test(text) ? text
    : PREFERRED.reduce((out, [from, to]) => out.replaceAll(from, to), toTraditional(text)))
  return { hant: once(hant), hans: once(toSimplified(text).replace(/(?<![显名土原])著(?![名作者述称])/g, '着').replaceAll('砲', '炮').replaceAll('痺', '痹').replaceAll('㞞', '𪨊')) }
}
