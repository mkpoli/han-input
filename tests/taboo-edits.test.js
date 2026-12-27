import { expect, test } from 'bun:test'
import { compareSavedEdits } from '../scripts/check_taboo_edits.mjs'
import { withSavedEdits } from '../src/taboo.js'

/** @type {import('../src/taboo.js').TabooEntry} */
const entry = {
  id: 'a', char: '玄', tabooForm: '', ids: '㇯玄丶', dynasty: 'qing', ruler: '清聖祖', rulerEn: 'Kangxi',
  kind: 'stroke-omission', sourceId: 's', citation: 'c',
}
/** @type {import('../src/wiki.js').Taboo} */
const saved = {
  kind: 'taboo', id: 'a', char: '玄', tabooForm: '', ids: '㇯玄丶', category: 'naming', dynasty: 'qing', ruler: '清聖祖', rulerEn: 'Kangxi',
  rule: 'stroke-omission', omissionZh: '', omissionEn: '', source: 'c',
}

test('names the fields in which a saved edit hides the table', () => {
  const state = (/** @type {Partial<typeof saved>} */ change, action = 'publish') =>
    compareSavedEdits([entry], [{ rev: 1, id: 'taboo-a', action, data: { ...saved, ...change } }])[0]
  expect(state({}).state).toBe('same')
  expect(state({ tabooForm: '𤣥' }).differences).toContainEqual({ field: 'tabooForm', table: '', page: '𤣥' })
  expect(state({ source: 'older' }).differences).toEqual([{ field: 'citation', table: 'c', page: 'older' }])
  expect(state({}, 'remove').differences).toHaveLength(1)
  expect(compareSavedEdits([{ ...entry, savedRev: 1 }], [{ rev: 1, id: 'taboo-a', action: 'publish', data: { ...saved, source: 'older' } }])[0].state).toBe('held')
  expect(compareSavedEdits([], [{ rev: 1, id: 'taboo-b', action: 'publish', data: { ...saved, id: 'b' } }])[0].state).toBe('page-only')
})

test('shows the table for an edit it holds, and any later edit', () => {
  const held = { ...entry, savedRev: 5 }
  const shown = (/** @type {number} */ rev, action = 'publish') =>
    withSavedEdits([held], [{ rev, id: 'taboo-a', action, data: { ...saved, source: 'edited' } }]).map(e => e.citation)
  expect(shown(5)).toEqual(['c'])
  expect(shown(5, 'remove')).toEqual(['c'])
  expect(shown(6)).toEqual(['edited'])
  expect(shown(6, 'remove')).toEqual([])
  expect(shown(6, 'suggest')).toEqual(['c'])
})
