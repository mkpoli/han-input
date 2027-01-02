// The pages in the rail, grouped into two levels, and the shapes of the detail routes below them.
// The worker uses the flat `NAV` list to tell an app route from a mistyped address.

/**
 * @typedef {{ readonly path: string, readonly label: string }} NavItem
 * @typedef {{ readonly kind: 'link', readonly path: string, readonly label: string }} NavLinkSection
 * @typedef {{ readonly kind: 'group', readonly id: string, readonly label: string, readonly items: readonly NavItem[] }} NavGroupSection
 * @typedef {NavLinkSection | NavGroupSection} NavSection
 */

/** @type {readonly NavSection[]} */
export const NAV_SECTIONS = [
  { kind: 'link', path: '', label: 'nav.find' },
  {
    kind: 'group',
    id: 'lookup',
    label: 'nav.group.lookup',
    items: [
      { path: 'methods', label: 'nav.methods' },
      { path: 'readings', label: 'nav.readings' },
      { path: 'doublets', label: 'nav.doublets' },
      { path: 'radicals', label: 'nav.radicals' },
      { path: 'hun', label: 'nav.hun' },
      { path: 'etymons', label: 'nav.etymons' },
    ],
  },
  {
    kind: 'group',
    id: 'phonology',
    label: 'nav.group.phonology',
    items: [
      { path: 'series', label: 'roles.series' },
      { path: 'phonetics', label: 'nav.phonetics' },
      { path: 'rhymes', label: 'nav.rhymes' },
      { path: 'kr-rhymes', label: 'nav.krRhymes' },
      { path: 'shiwen', label: 'nav.shiwen' },
      { path: 'podu', label: 'nav.podu' },
    ],
  },
  {
    kind: 'group',
    id: 'forms',
    label: 'nav.group.forms',
    items: [
      { path: 'dictionaries', label: 'nav.dictionaries' },
      { path: 'traditions', label: 'nav.traditions' },
      { path: 'seal', label: 'nav.seal' },
      { path: 'abbreviations', label: 'nav.abbreviations' },
      { path: 'taboo', label: 'nav.taboo' },
      { path: 'variation', label: 'nav.variation' },
    ],
  },
  {
    kind: 'group',
    id: 'domains',
    label: 'nav.group.domains',
    items: [
      { path: 'music', label: 'nav.music' },
      { path: 'units', label: 'nav.units' },
      { path: 'peoples', label: 'nav.peoples' },
    ],
  },
  {
    kind: 'group',
    id: 'regional',
    label: 'nav.group.regional',
    items: [
      { path: 'atlas', label: 'nav.atlas' },
      { path: 'kr-hun', label: 'nav.krHun' },
      { path: 'dialects', label: 'nav.dialects' },
      { path: 'sawndip', label: 'nav.sawndip' },
      { path: 'baiwen', label: 'nav.baiwen' },
      { path: 'nom', label: 'nav.nom' },
      { path: 'trilingual', label: 'nav.trilingual' },
      { path: 'thanh-hoa', label: 'nav.thanhHoa' },
      { path: 'gukja', label: 'nav.gukja' },
    ],
  },
  {
    kind: 'group',
    id: 'tools',
    label: 'nav.group.tools',
    items: [
      { path: 'convert', label: 'nav.convert' },
      { path: 'composition', label: 'nav.composition' },
      { path: 'bouyei-zhuang', label: 'nav.bouyeiZhuang' },
    ],
  },
  { kind: 'link', path: 'about', label: 'nav.about' },
]

/** @type {readonly NavItem[]} */
export const NAV = NAV_SECTIONS.flatMap(section =>
  section.kind === 'group' ? section.items : [{ path: section.path, label: section.label }]
)

/** @type {Map<string, string>} */
const GROUP_BY_PATH = new Map(
  NAV_SECTIONS.flatMap(section =>
    section.kind === 'group'
      ? section.items.map(item => /** @type {[string, string]} */ ([item.path, section.id]))
      : []
  )
)

/**
 * The category id that owns a rail page, or `null` for top-level pages (`''`, `'about'`) and unknown paths.
 * @param {string} page
 * @returns {string | null}
 */
export function navGroupOf(page) {
  return GROUP_BY_PATH.get(page) ?? null
}

/** Pages below a rail page, by their address, with the name of each one’s file and head. @type {Readonly<Record<string, string>>} */
export const SUBPAGES = { 'variation/collections': 'variation-collections' }

/** @type {Set<string>} */
const PAGES = new Set(NAV.map(entry => entry.path).filter(Boolean))

/**
 * The page a path names: a rail page, a page below one, the page a detail route belongs to, or `notfound`.
 * @param {string} path a pathname
 * @returns {string}
 */
export function pageOf(path) {
  const clean = path.replace(/^\/+|\/+$/g, '')
  if (!clean) return ''
  if (PAGES.has(clean)) return clean
  if (Object.hasOwn(SUBPAGES, clean)) return SUBPAGES[clean]
  const detail = /^([mv])\/[\w-]+$/.exec(clean)
  return detail ? detail[1] : 'notfound'
}

/** @param {string} path a pathname @returns {boolean} */
export function isAppPath(path) {
  return pageOf(path) !== 'notfound'
}
