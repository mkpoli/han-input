import { expect, test } from 'bun:test'
import { compareSavedEdits } from '../scripts/check_taboo_edits.mjs'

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
  expect(compareSavedEdits([], [{ rev: 1, id: 'taboo-b', action: 'publish', data: { ...saved, id: 'b' } }])[0].state).toBe('page-only')
})
