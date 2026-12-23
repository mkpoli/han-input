import { describe, expect, test } from 'bun:test'
import { NAV, NAV_RAIL, TOOL_PATHS, isAppPath, pageOf } from '../app/lib/paths.js'
import en from '../messages/en.json' with { type: 'json' }
import ja from '../messages/ja.json' with { type: 'json' }
import ko from '../messages/ko.json' with { type: 'json' }
import zhHans from '../messages/zh-Hans.json' with { type: 'json' }
import zhHant from '../messages/zh-Hant.json' with { type: 'json' }

const CATALOGUES = { en, ja, ko, 'zh-Hans': zhHans, 'zh-Hant': zhHant }

describe('navigation rail grouping', () => {
  test('groups converter/tool routes under the tools dropdown without dropping any route', () => {
    const flattened = NAV_RAIL.flatMap(entry =>
      entry.kind === 'group' ? entry.items : [{ path: entry.path, label: entry.label }],
    )
    expect(flattened).toEqual([...NAV])

    const tools = NAV_RAIL.find(entry => entry.kind === 'group' && entry.id === 'tools')
    expect(tools?.kind).toBe('group')
    if (tools?.kind === 'group') {
      expect(tools.label).toBe('nav.tools')
      expect(tools.items.map(item => item.path)).toEqual(['convert', 'composition', 'bouyei-zhuang'])
    }
    for (const path of TOOL_PATHS) {
      expect(pageOf(`/${path}`)).toBe(path)
      expect(isAppPath(`/${path}`)).toBe(true)
    }
  })

  test('translates nav.tools in every locale catalogue', () => {
    for (const [locale, messages] of Object.entries(CATALOGUES)) {
      expect(messages['nav.tools'], locale).toBeTruthy()
    }
    expect(zhHant['nav.tools']).toBe('工具')
    expect(zhHans['nav.tools']).toBe('工具')
  })
})
