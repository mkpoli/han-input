import { describe, test, expect } from 'bun:test'
import { ARITHMETIC_SIGNS, convertArithmetic, isArithmetic } from '../src/arithmetic.js'

describe('arithmetic composition', () => {
  test('lists the signs of each notation', () => {
    expect(ARITHMETIC_SIGNS.map(item => [item.notation, item.signs.map(sign => `${sign.char} ${sign.relation}`)])).toEqual([
      ['korean', ['+ horizontal', '- delete', '/ vertical', '* combine']],
      ['general', ['* horizontal', '/ vertical', '@ contain', '- delete', '+ replace', '? unknown']],
      ['vietnamese', ['+ horizontal', '/ vertical', '\\ inside', '< leftEncloses', '> rightEncloses', 'vt shortened']],
    ])
  })

  test('reads the Korean History Database signs', () => {
    expect(convertArithmetic('氵+飛').ids).toBe('⿰氵飛')
    expect(convertArithmetic('髟/目').ids).toBe('⿱髟目')
    expect(convertArithmetic('日-月').ids).toBe('㇯日月')
    expect(convertArithmetic('(臼*米)/皿').ids).toBe('⿱⿻臼米皿')
    expect(convertArithmetic('石+(毁-殳)').ids).toBe('⿰石㇯毁殳')
    expect(convertArithmetic('氵飛').ids).toBe('⿰氵飛')
    expect(convertArithmetic('▼{日/央}').ids).toBe('⿱日央')
    expect(convertArithmetic('氵＋飛').ids).toBe('⿰氵飛')
  })

  test('reads CBETA general signs', () => {
    expect(convertArithmetic('日*月', 'general').ids).toBe('⿰日月')
    expect(convertArithmetic('立/日', 'general').ids).toBe('⿱立日')
    expect(convertArithmetic('囗@大', 'general').ids).toBe('⿴囗大')
    expect(convertArithmetic('請-言', 'general').ids).toBe('㇯請言')
    expect(convertArithmetic('間-日+月', 'general').ids).toBe('⿻㇯間日月')
    expect(convertArithmetic('(?*匕)/月', 'general').ids).toBe('⿱⿰?匕月')
    expect(convertArithmetic('羅[目*侯]羅母耶輸陀羅', 'general').ids).toBe('⿰目侯')
  })

  // Entries of Nguyễn Quang Hồng's list of 139 characters, by number, spaced as printed.
  test('reads the Vietnamese signs', () => {
    /** @type {[string, string, string[]][]} */
    const entries = [
      ['{亻+光 }', '⿰亻光', []], // 007
      ['* {地 /土 }', '⿱地土', []], // 029
      ['{尾 <文 }', '⿺尾文', ['enclose']], // 051
      ['{爲 vt}', '乄', ['shortened']], // 077
      ['* {犭+懷 vt}', '⿰犭褱', ['shortened']], // 085
      ['* {皮 +能 vt}', '⿰皮⿱匕匕', ['shortened']], // 088
      ['* {米 +钱 vt }', '⿰米戋', ['shortened']], // 093
      ['* {上 /艮 }', '⿱上艮', []], // 103
      ['* {行 \\市 }', '⿲彳市亍', ['inside']], // 116
      ['* {辶< 条 }', '⿺辶条', ['enclose']], // 126
      ['* {両 <林 }', '⿵両林', ['enclose']], // 135
      ['* {血 >飞 }', '⿹飞血', ['enclose']], // 136
      ['* {相 >飞 }', '⿹飞相', ['enclose']], // 137
    ]
    for (const [text, ids, notes] of entries) {
      expect(convertArithmetic(text, 'vietnamese')).toMatchObject({ ids, notes, problems: [] })
      expect(isArithmetic(text, 'vietnamese')).toBe(true)
    }
  })

  test('takes the enclosure usual for the enclosing part', () => {
    for (const [text, ids] of [['疒<丙', '⿸疒丙'], ['門<日', '⿵門日'], ['匚<斤', '⿷匚斤'], ['囗<大', '⿴囗大'], ['鬼<未', '⿺鬼未'], ['勹<日', '⿹勹日'], ['月>辶', '⿺辶月'], ['日>勹', '⿹勹日']]) {
      expect(convertArithmetic(text, 'vietnamese').ids).toBe(ids)
    }
  })

  test('keeps an unknown remainder out of the search parts', () => {
    expect(convertArithmetic('米+請vt', 'vietnamese')).toMatchObject({ ids: '⿰米〾請', parts: ['米'], operands: ['米', '請'] })
    expect(convertArithmetic('行\\市', 'vietnamese').parts).toEqual(['彳', '市', '亍'])
    expect(convertArithmetic('木林', 'vietnamese').problems[0]?.code).toBe('trailing')
    expect(convertArithmetic('米＋钱ＶＴ', 'vietnamese').ids).toBe('⿰米戋')
    expect(isArithmetic('＊｛亻＋光｝', 'vietnamese')).toBe(true)
    expect(convertArithmetic('日>勹', 'vietnamese')).toMatchObject({ ids: '⿹勹日', parts: ['勹', '日'] })
    for (const [text, notation] of /** @type {const} */ ([['（日/月）', 'korean'], ['［日+月］', 'korean'], ['（日*月）', 'general']])) expect(isArithmetic(text, notation)).toBe(true)
  })

  test('keeps the result parts and the deleted part apart', () => {
    expect(convertArithmetic('石+(毁-殳)').parts).toEqual(['石', '毁'])
    expect(convertArithmetic('石+(毁-殳)').operands).toEqual(['石', '毁', '殳'])
    expect(convertArithmetic('木+木').parts).toEqual(['木', '木'])
    expect(convertArithmetic('間-日+月', 'general').parts).toEqual(['間', '月'])
    expect(convertArithmetic('(?*匕)/月', 'general').parts).toEqual(['匕', '月'])
  })

  test('groups and keeps arithmetic precedence', () => {
    expect(convertArithmetic('石+(毁-殳)').ids).toBe('⿰石㇯毁殳')
    expect(convertArithmetic('穴/(爿+未)').ids).toBe('⿱穴⿰爿未')
    expect(convertArithmetic('A+B*C').ids).toBe('⿰A⿻BC')
    expect(convertArithmetic('A*B+C').ids).toBe('⿰⿻ABC')
    expect(convertArithmetic('甲*乙@丙', 'general').ids).toBe('⿴⿰甲乙丙')
  })

  test('reads the database marker, braces and text separators', () => {
    const korean = convertArithmetic('▼{日/央}')
    expect(korean.variant).toBe(true)
    expect(korean.notes).toContain('variant')
    const general = convertArithmetic('羅[目*侯]羅母耶輸陀羅', 'general')
    expect(general.separator).toBe(true)
    expect(general.notes).toContain('separator')
  })

  test('reports a sign the notation does not have', () => {
    for (const [text, notation] of /** @type {const} */ ([['行\\市', 'korean'], ['囗@大', 'korean'], ['米+钱vt', 'korean'], ['辶<月', 'general'], ['木*林', 'vietnamese'], ['請-言', 'vietnamese'], ['▼{日/央}', 'vietnamese'], ['日*▼', 'general']])) {
      expect(convertArithmetic(text, notation)).toMatchObject({ ids: '', parts: [], problems: [{ code: 'foreign-sign' }] })
    }
  })

  test('reports malformed formulas', () => {
    for (const [text, notation, code] of [['', 'korean', 'empty'], ['+A', 'korean', 'expected-operand'], ['(A', 'korean', 'unclosed'], ['A)', 'korean', 'unexpected'], ['A+', 'korean', 'expected-operand'], ['A+B', 'general', 'trailing']]) {
      const result = convertArithmetic(text, /** @type {'korean' | 'general'} */ (notation))
      expect(result.ids).toBe('')
      expect(result.problems[0]?.code).toBe(code)
    }
  })

  test('reports what the brackets of a CBETA formula leave out', () => {
    for (const [text, code] of [['[日]*[月]', 'outside'], ['[日*月]/皿', 'outside'], ['皿＊[日*月]', 'outside'], ['[目*侯]羅[口*羅]', 'outside'], ['[[日*月]/皿]', 'outside'], ['[日', 'unclosed'], ['羅[目*侯', 'unclosed'], ['日*月]', 'unexpected'], [']日*月[', 'unexpected'], ['[[日*月]', 'outside'], ['[日*月]\\皿', 'outside'], ['日＜[日*月]', 'outside'], ['▼[日*月]', 'outside']]) {
      expect(convertArithmetic(text, 'general')).toMatchObject({ ids: '', parts: [], problems: [{ code }] })
    }
    expect(convertArithmetic('皿＊[日*月]', 'general').problems[0].at).toBe(1)
    expect(convertArithmetic('[日*月]', 'general')).toMatchObject({ ids: '⿰日月', problems: [] })
    for (const text of ['羅[目*侯]羅？', '（[目*侯]）']) expect(convertArithmetic(text, 'general')).toMatchObject({ ids: '⿰目侯', problems: [] })
  })
})

test('detects an arithmetic query without taking codes or dates', () => {
  for (const text of ['氵+飛', '▼{日/央}', '日*月', '間-日+月', '囗@大', '行\\市', '辶<月', '米+钱vt']) expect(isArithmetic(text)).toBe(true)
  for (const text of ['cangjie5:jnd', '2026-11-09', 'A+B', '漢字', 'vt']) expect(isArithmetic(text)).toBe(false)
  expect(isArithmetic('囗@大', 'korean')).toBe(false)
  expect(isArithmetic('囗@大', 'general')).toBe(true)
})
