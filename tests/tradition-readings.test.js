import { expect, test } from 'bun:test'
import { indexReadings } from '../app/lib/tradition-readings.js'
import { fold } from '../src/fold.js'

function row(code, chars) {
  return { code, chars:[...chars], folded:fold(code) }
}

test('inventory preserves table order and groups readings by character', () => {
  const search = indexReadings([row('やま', '山岾'), row('サン', '山'), row('サン', '山')])
  expect(search('').chars).toEqual(['山','岾'])
  expect(search(' 山 ').chars).toEqual(['山'])
  expect(search('山').notes.get('山')).toBe('やま · サン')
  expect(search('さん').notes.get('山')).toBe('サン')
  expect(search('ﾔﾏ').chars).toEqual(['山','岾'])
  expect(search('  ')).toBe(search(''))
})

test('complete readings sort ahead of prefixes and retain their source spelling', () => {
  const search = indexReadings([row('さ', '小早狭𪮷'), row('サン', '山')])
  expect(search('サ').chars).toEqual(['小','早','狭','𪮷','山'])
  expect(search('𪮷').chars).toEqual(['𪮷'])
  expect(search('𪮷').notes.get('𪮷')).toBe('さ')
  expect(search('zzz').chars).toEqual([])
  expect(search('-').chars).toEqual([])
})

test('reading filters match unaccented input without changing the displayed tone', () => {
  const search = indexReadings([row('sơn','山杣'), row('đao','刀𣱼')])
  expect(search('SON').chars).toEqual(['山','杣'])
  expect(search('so').notes.get('山')).toBe('sơn')
  expect(search('dao').chars).toEqual(['刀','𣱼'])
  expect(search('đao').notes.get('刀')).toBe('đao')
})

test('pasted characters retain their order, including supplementary characters', () => {
  const search = indexReadings([row('sơn','山杣'), row('đao','刀𣱼')])
  expect(search('𣱼 山𣱼').chars).toEqual(['𣱼','山'])
})

test('Chữ Nôm notes stay out of readings without losing unlabelled entries', () => {
  const search = indexReadings([row('-','𫠥'), row('soongz#Loan or homonym','滝')])
  expect(search('').chars).toEqual(['𫠥','滝'])
  expect(search('𫠥').notes.get('𫠥')).toBe('')
  expect(search('soongz').notes.get('滝')).toBe('soongz')
  expect(search('soongz#').chars).toEqual([])
})
