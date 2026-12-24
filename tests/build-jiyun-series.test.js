import { expect, test } from 'bun:test'
import { parseIndex, parseLevels } from '../scripts/build_jiyun_series.mjs'

test('reads a series and its sub-phonetics from the index', () => {
  const row = `<tr><td>2</td><td><b style="font-size: 14px">丁</b></td><td><input value="丁"></td><td style="x"><p></p> <i>366</i> </td><td><i>丁旦亶</i></td></tr>`
  expect(parseIndex(row)).toEqual([{ rank: '2', head: '丁', parts: ['丁', '旦', '亶'] }])
})

test('reads parent levels from nested tables and skips plain members and other series', () => {
  const box = (/** @type {string} */ part, /** @type {string} */ inner) => `<tr><td>　${part}</td><td><table class="table_box">${inner}</table></td></tr>`
  const plain = '<tr><td colspan="10">　檀壇</td></tr>'
  const html = `<th>《集韻聲系》層級結構</th></tr><tr><td><b>丁</b></td><td><table>${box("<span class='string'>丁</span>", box('旦', box('亶', plain) + plain) + box('亭', plain) + plain)}</table></td></tr><tr><td><b>畀</b></td><td><table>${box('畀', box('鼻', plain))}</table></td></tr></table><table><caption>表二`
  expect(parseLevels(html, '丁')).toEqual([['旦', '丁'], ['亶', '旦'], ['亭', '丁']])
})
