import { expect, test } from 'bun:test'
import { citationParts } from '../app/lib/citation.js'

test('source links preserve PDF fragments, query strings and surrounding citations', () => {
  const pdf = 'https://example.org/scan.pdf?v=1&edition=2#page=19'
  const web = 'https://example.org/wiki/%E7%9F%B3'
  const source = `第19頁（${pdf}），另見 ${web}  p. 23`
  const parts = citationParts(source)
  expect(parts.map(part => part.text).join('')).toBe(source)
  expect(parts.filter(part => part.href)).toEqual([{text:pdf, href:pdf}, {text:web, href:web}])
  expect(citationParts('HTTP://example.org/石')[0].href).toBe('http://example.org/%E7%9F%B3')
})

test('plain references, incomplete addresses and misleading URLs stay plain', () => {
  for (const source of ['', 'https://...', 'https://待補', '待考', 'p. 88', 'javascript:alert(1)', 'file:///scan.pdf', 'data:text/html,a',
    '//example.org', 'https://', 'https:///scan', 'https://example.org@other.example/',
    'https://example.org/\u202epdf', 'https://example.org/\\path', 'https://example.org/<tag>']) {
    const parts = citationParts(source)
    expect(parts.map(part => part.text).join('')).toBe(source)
    expect(parts.some(part => part.href)).toBe(false)
  }
})

test('punctuation around a source stays separate from punctuation in a filename', () => {
  const pdf = 'https://example.org/輯（上）.pdf#page=2'
  for (const source of [pdf, `來源：${pdf}。`, `第2頁（${pdf}），`, `See (${pdf}).`, `另見${pdf}。`, `URL:【${pdf}】`, `(see ${pdf})`, `[${pdf}];`]) {
    const parts = citationParts(source)
    expect(parts.map(part => part.text).join('')).toBe(source)
    expect(parts.filter(part => part.href)).toEqual([{text:pdf,href:new URL(pdf).href}])
  }
})

test('bracketed addresses can share a citation without losing the next source', () => {
  const a = 'https://example.org/book_(1).pdf#page=17'
  const b = 'https://example.org/book.pdf#page=21'
  for (const source of [`「${a}」『${b}』`, `${a}; ${b}.`]) {
    const parts = citationParts(source)
    expect(parts.map(part => part.text).join('')).toBe(source)
    expect(parts.filter(part => part.href).map(part => part.href)).toEqual([a, b])
  }
})
