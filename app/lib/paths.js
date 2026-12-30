// The pages in the rail, and the shapes of the detail routes below them. The worker uses the same
// list to tell an app route from a mistyped address.

export const NAV = /** @type {const} */ ([
  { path: '', label: 'nav.find' },
  { path: 'methods', label: 'nav.methods' },
  { path: 'readings', label: 'nav.readings' },
  { path: 'doublets', label: 'nav.doublets' },
  { path: 'series', label: 'roles.series' },
  { path: 'phonetics', label: 'nav.phonetics' },
  { path: 'abbreviations', label: 'nav.abbreviations' },
  { path: 'rhymes', label: 'nav.rhymes' },
  { path: 'kr-rhymes', label: 'nav.krRhymes' },
  { path: 'dictionaries', label: 'nav.dictionaries' },
  { path: 'shiwen', label: 'nav.shiwen' },
  { path: 'traditions', label: 'nav.traditions' },
  { path: 'seal', label: 'nav.seal' },
  { path: 'taboo', label: 'nav.taboo' },
  { path: 'music', label: 'nav.music' },
  { path: 'units', label: 'nav.units' },
  { path: 'peoples', label: 'nav.peoples' },
  { path: 'radicals', label: 'nav.radicals' },
  { path: 'variation', label: 'nav.variation' },
  { path: 'dialects', label: 'nav.dialects' },
  { path: 'hun', label: 'nav.hun' },
  { path: 'etymons', label: 'nav.etymons' },
  { path: 'sawndip', label: 'nav.sawndip' },
  { path: 'baiwen', label: 'nav.baiwen' },
  { path: 'nom', label: 'nav.nom' },
  { path: 'trilingual', label: 'nav.trilingual' },
  { path: 'thanh-hoa', label: 'nav.thanhHoa' },
  { path: 'gukja', label: 'nav.gukja' },
  { path: 'convert', label: 'nav.convert' },
  { path: 'composition', label: 'nav.composition' },
  { path: 'bouyei-zhuang', label: 'nav.bouyeiZhuang' },
  { path: 'about', label: 'nav.about' },
])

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
