import { describe, expect, test } from 'bun:test'
import { NAV, NAV_SECTIONS, isAppPath, navGroupOf, pageOf } from '../app/lib/paths.js'

describe('navigation structure', () => {
  test('flattens all 33 unique pages from two-level sections', () => {
    expect(NAV.length).toBe(33)
    const paths = NAV.map(entry => entry.path)
    expect(new Set(paths).size).toBe(33)
  })

  test('keeps Find first and Sources last as top-level links', () => {
    const first = NAV_SECTIONS[0]
    const last = NAV_SECTIONS[NAV_SECTIONS.length - 1]
    expect(first).toEqual({ kind: 'link', path: '', label: 'nav.find' })
    expect(last).toEqual({ kind: 'link', path: 'about', label: 'nav.about' })
    expect(navGroupOf('')).toBeNull()
    expect(navGroupOf('about')).toBeNull()
  })

  test('maps every grouped page back to its category id', () => {
    const groups = NAV_SECTIONS.filter(section => section.kind === 'group')
    expect(groups.length).toBeGreaterThanOrEqual(4)
    expect(new Set(groups.map(group => group.id)).size).toBe(groups.length)
    for (const group of groups) {
      expect(group.items.length).toBeGreaterThanOrEqual(2)
      for (const item of group.items) {
        expect(navGroupOf(item.path)).toBe(group.id)
      }
    }
    expect(navGroupOf('notfound')).toBeNull()
  })

  test('preserves existing route resolution for pages and detail paths', () => {
    for (const entry of NAV) {
      expect(pageOf('/' + entry.path)).toBe(entry.path)
      expect(isAppPath('/' + entry.path)).toBe(true)
    }
    expect(pageOf('/m/cangjie5')).toBe('m')
    expect(pageOf('/v/16')).toBe('v')
    expect(pageOf('/variation/collections')).toBe('variation-collections')
    expect(pageOf('/variation-collections')).toBe('notfound')
    expect(pageOf('/does-not-exist')).toBe('notfound')
    expect(isAppPath('/does-not-exist')).toBe(false)
  })
})
