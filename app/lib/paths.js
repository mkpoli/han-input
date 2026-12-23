// The pages in the rail, and the shapes of the detail routes below them. The worker uses the same
// list to tell an app route from a mistyped address.

export const NAV = /** @type {const} */ ([
  { path: '', label: 'nav.find' },
  { path: 'methods', label: 'nav.methods' },
  { path: 'readings', label: 'nav.readings' },
  { path: 'series', label: 'roles.series' },
  { path: 'phonetics', label: 'nav.phonetics' },
  { path: 'abbreviations', label: 'nav.abbreviations' },
  { path: 'rhymes', label: 'nav.rhymes' },
  { path: 'dictionaries', label: 'nav.dictionaries' },
  { path: 'traditions', label: 'nav.traditions' },
  { path: 'seal', label: 'nav.seal' },
  { path: 'taboo', label: 'nav.taboo' },
  { path: 'music', label: 'nav.music' },
  { path: 'radicals', label: 'nav.radicals' },
  { path: 'dialects', label: 'nav.dialects' },
  { path: 'hun', label: 'nav.hun' },
  { path: 'convert', label: 'nav.convert' },
  { path: 'composition', label: 'nav.composition' },
  { path: 'bouyei-zhuang', label: 'nav.bouyeiZhuang' },
  { path: 'about', label: 'nav.about' },
])

/**
 * Converter and utility pages grouped under the Tools dropdown in the navigation rail.
 * @type {ReadonlySet<string>}
 */
export const TOOL_PATHS = new Set(['convert', 'composition', 'bouyei-zhuang'])

/**
 * @typedef {{ kind: 'link', path: string, label: string } | { kind: 'group', id: string, label: string, items: readonly { path: string, label: string }[] }} NavRailEntry
 */

/**
 * The navigation rail's visual order: direct links plus converters/tools grouped under Tools.
 * @type {readonly NavRailEntry[]}
 */
export const NAV_RAIL = (() => {
  /** @type {NavRailEntry[]} */
  const rail = []
  /** @type {{ path: string, label: string }[]} */
  const tools = []
  for (const entry of NAV) {
    if (TOOL_PATHS.has(entry.path)) {
      if (!tools.length) rail.push({ kind: 'group', id: 'tools', label: 'nav.tools', items: tools })
      tools.push(entry)
    } else {
      rail.push({ kind: 'link', path: entry.path, label: entry.label })
    }
  }
  return rail
})()

/** @type {Set<string>} */
const PAGES = new Set(NAV.map(entry => entry.path).filter(Boolean))

/**
 * The page a path names: a rail page, the page a detail route belongs to, or `notfound`.
 * @param {string} path a pathname
 * @returns {string}
 */
export function pageOf(path) {
  const clean = path.replace(/^\/+|\/+$/g, '')
  if (!clean) return ''
  if (PAGES.has(clean)) return clean
  const detail = /^([mv])\/[\w-]+$/.exec(clean)
  return detail ? detail[1] : 'notfound'
}

/** @param {string} path a pathname @returns {boolean} */
export function isAppPath(path) {
  return pageOf(path) !== 'notfound'
}
