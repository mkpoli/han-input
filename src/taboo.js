// Pure helpers for the historical taboo-character (避諱字) reference table.

/**
 * @typedef {'zhou' | 'qin' | 'western-han' | 'xin' | 'eastern-han' | 'three-kingdoms' | 'jin' | 'sixteen-kingdoms' | 'southern-dynasties' | 'northern-dynasties' | 'sui' | 'tang' | 'five-dynasties' | 'song' | 'liao' | 'xixia' | 'jurchen-jin' | 'yuan' | 'ming' | 'qing' | 'taiping' | 'regimes' | 'sage' | 'goryeo' | 'joseon' | 'vietnam-tran' | 'vietnam-le' | 'vietnam-le-trinh' | 'vietnam-mac' | 'vietnam-nguyen' | 'vietnam-new-nguyen' | 'japan' | 'japan-tokugawa' | 'ryukyu-sho2'} TabooDynasty
 * @typedef {'naming' | 'avoidance'} TabooCategory
 * @typedef {'stroke-omission' | 'component-omission' | 'component-substitution' | 'substitution' | 'decomposition' | 'blank' | 'exclusion'} TabooKind
 * @typedef {'primary' | 'secondary' | 'inferred' | 'pending'} TabooEvidenceTier
 * @typedef {'kaishu' | 'lishu' | 'zhuanshu'} TabooScript
 *
 * @typedef {{
 *   id: string,
 *   dynasty?: string,
 *   dynastyEn?: string,
 *   author?: string,
 *   authorEn?: string,
 *   work: string,
 *   workEn: string,
 *   workLang?: string,
 *   workEnLang?: string,
 *   edition?: string,
 *   editionEn?: string,
 *   publisher?: string,
 *   publisherEn?: string,
 *   year?: string,
 *   pages?: string,
 *   pagesEn?: string,
 *   isbn?: string,
 *   note?: string,
 *   noteEn?: string,
 *   url?: string,
 *   scan?: boolean,
 * }} TabooSource
 *
 * One step of a taboo method: strokes or a component taken from a part (`lost`), or a part written as another (`to`).
 * Without a part, the step applies to the whole character. Every character of `lost` is one stroke or component.
 * @typedef {{ part?: string, lost?: string, at?: TabooPlace, to?: string }} TabooChange
 * @typedef {'last' | 'last2' | 'first' | 'middle' | 'inner' | 'lower'} TabooPlace
 *
 * `alsoKinds` holds further methods the source reports for the same character without giving their forms.
 * `savedRev` is the last saved page edit whose content the entry already holds; edits up to it are not applied.
 * @typedef {'rejected' | 'postponed' | 'drawing-issue'} TabooRccReviewStatus
 * @typedef {{ status: TabooRccReviewStatus, reason?: string, date?: string }} TabooRccReview
 * @typedef {{
 *   id: string,
 *   char: string,
 *   tabooForm: string,
 *   altForms?: string[],
 *   ids?: string,
 *   formIds?: Record<string, string>,
 *   rcc?: string,
 *   rccReview?: TabooRccReview,
 *   ivd?: string,
 *   category?: TabooCategory,
 *   evidence?: TabooEvidenceTier,
 *   script?: TabooScript,
 *   witnessImg?: string,
 *   wording?: string,
 *   dynasty: TabooDynasty,
 *   ruler: string,
 *   rulerEn: string,
 *   kind: TabooKind,
 *   alsoKinds?: TabooKind[],
 *   change?: TabooChange[],
 *   avoids?: string,
 *   omissionZh?: string,
 *   omissionEn?: string,
 *   sourceId: string,
 *   citation: string,
 *   savedRev?: number,
 * }} TabooEntry
 *
 * @typedef {{
 *   sources: TabooSource[],
 *   entries: TabooEntry[],
 * }} TabooDataset
 */

/**
 * The method of one step in an entry of several steps. A step with a place takes strokes; one without a place takes
 * strokes only where the entry as a whole is a stroke omission.
 * @param {Pick<TabooEntry, 'kind'>} entry @param {TabooChange} step @returns {TabooKind}
 */
export const stepKind = (entry, step) =>
  step.to ? 'component-substitution' : step.at || entry.kind === 'stroke-omission' ? 'stroke-omission' : 'component-omission'

/**
 * Every method of an entry: those of its steps in order where it has several, its own, then those reported without a form.
 * @param {TabooEntry} entry @returns {TabooKind[]}
 */
export const entryKinds = entry => {
  const steps = entry.change ?? []
  return [...new Set([...(steps.length > 1 ? steps.map(step => stepKind(entry, step)) : []), entry.kind, ...(entry.alsoKinds ?? [])])]
}

export const TABOO_CATEGORIES = /** @type {const} */ (['naming', 'avoidance'])

export const TABOO_KINDS = /** @type {const} */ ([
  'stroke-omission',
  'component-omission',
  'component-substitution',
  'substitution',
  'decomposition',
  'blank',
  'exclusion',
])
export const TABOO_PLACES = /** @type {const} */ (['last', 'last2', 'first', 'middle', 'inner', 'lower'])
export const TABOO_EVIDENCE_TIERS = /** @type {const} */ (['primary', 'secondary', 'inferred', 'pending'])
export const TABOO_SCRIPTS = /** @type {const} */ (['kaishu', 'lishu', 'zhuanshu'])

export const TABOO_DYNASTY_GROUPS = /** @type {const} */ ([
  { id: 'china', dynasties: ['zhou', 'qin', 'western-han', 'xin', 'eastern-han', 'three-kingdoms', 'jin', 'sixteen-kingdoms', 'southern-dynasties', 'northern-dynasties', 'sui', 'tang', 'five-dynasties', 'song', 'liao', 'xixia', 'jurchen-jin', 'yuan', 'ming', 'qing', 'taiping', 'regimes'] },
  { id: 'sage', dynasties: ['sage'] },
  { id: 'korea', dynasties: ['goryeo', 'joseon'] },
  { id: 'vietnam', dynasties: ['vietnam-tran', 'vietnam-le', 'vietnam-le-trinh', 'vietnam-mac', 'vietnam-new-nguyen', 'vietnam-nguyen'] },
  { id: 'japan', dynasties: ['japan', 'japan-tokugawa'] },
  { id: 'ryukyu', dynasties: ['ryukyu-sho2'] },
])

export const TABOO_DYNASTIES = /** @type {const} */ ([
  'zhou',
  'qin',
  'western-han',
  'xin',
  'eastern-han',
  'three-kingdoms',
  'jin',
  'sixteen-kingdoms',
  'southern-dynasties',
  'northern-dynasties',
  'sui',
  'tang',
  'five-dynasties',
  'song',
  'liao',
  'xixia',
  'jurchen-jin',
  'yuan',
  'ming',
  'qing',
  'taiping',
  'regimes',
  'sage',
  'goryeo',
  'joseon',
  'vietnam-tran',
  'vietnam-le',
  'vietnam-le-trinh',
  'vietnam-mac',
  'vietnam-new-nguyen',
  'vietnam-nguyen',
  'japan',
  'japan-tokugawa',
  'ryukyu-sho2',
])

/**
 * Groups set apart inside another, each with the one it belongs to. The larger group also shows and counts them.
 * @type {Partial<Record<TabooDynasty, TabooDynasty>>}
 */
export const TABOO_DYNASTY_PARENTS = { 'vietnam-le-trinh': 'vietnam-le', 'japan-tokugawa': 'japan' }

/**
 * The period of a saved page edit. Edits made while Edo and Meiji, or 劉宋, stood apart keep
 * those names in the history.
 * @param {string} dynasty
 * @returns {TabooDynasty}
 */
export const savedDynasty = dynasty => /** @type {TabooDynasty} */ (
  /^japan-(edo|meiji)$/.test(dynasty) ? 'japan' : dynasty === 'liu-song' ? 'southern-dynasties' : dynasty
)

/**
 * Rulers in order of succession, honoured ancestors first and heirs under their fathers, each by the opening of the
 * `ruler` field. Rulers not listed follow in the order of the dataset.
 * @type {Partial<Record<TabooDynasty, string[]>>}
 */
const SUCCESSION = {
  qin: ['秦莊襄王', '秦始皇帝'],
  'western-han': ['漢高祖劉邦', '漢高祖皇后', '漢惠帝', '漢文帝', '漢景帝', '漢武帝', '漢昭帝', '漢宣帝', '漢元帝劉', '漢元帝皇后', '漢成帝', '漢哀帝', '漢平帝', '漢淮南', '漢太史令'],
  'xin': ['新帝王莽之父', '新帝王莽', '新朝'],
  'eastern-han': ['漢光武帝', '漢明帝', '漢章帝', '漢和帝', '漢殤帝', '漢清河孝王', '漢安帝', '漢順帝', '漢沖帝', '漢質帝', '漢桓帝', '漢靈帝', '漢獻帝', '東漢班彪'],
  'three-kingdoms': ['魏武帝', '魏明帝', '魏齊王', '蜀漢昭烈帝', '吳大帝孫權之曾祖', '吳武烈皇帝', '吳長沙桓王', '吳大帝', '吳景帝', '吳末帝'],
  'sixteen-kingdoms': ['後趙明帝', '後趙武帝', '後燕成武帝', '後秦武昭帝', '後秦文桓帝'],
  'northern-dynasties': ['北魏道武帝', '北魏太武帝', '北魏恭宗', '北魏獻文帝', '北魏孝文帝', '北魏宣武帝', '北魏孝明帝', '北魏孝武帝', '北齊文宣帝', '北齊神武帝', '北齊廢帝', '北周文帝', '北周武帝', '北周宣帝'],
  zhou: ['晉僖侯', '宋武公', '齊桓公', '魯定公'],
  yuan: ['元太祖', '元太宗', '元睿宗', '元定宗', '元憲宗', '元世祖', '元裕宗', '元順宗', '元成宗', '元武宗', '元仁宗', '元英宗', '元修《宋史》', '元代忌避', '表章回避字樣'],
  jin: ['晉宣帝', '晉景帝', '晉文帝', '晉武帝', '晉東海王世子', '晉愍帝', '晉明帝', '晉康帝', '晉簡文帝司馬昱', '晉簡文帝母', '桓彝'],
  'southern-dynasties': ['劉宋明帝', '劉宋後廢帝', '劉宋順帝', '齊宣帝', '齊高帝', '齊明帝之兄', '齊明帝', '梁武帝之曾祖', '梁文帝', '梁武帝', '梁昭明太子', '梁簡文帝', '梁敬帝', '侯景之祖', '侯景', '陳景帝', '陳武帝', '陳後主'],
  sui: ['隋太祖', '隋文帝', '隋太子', '隋煬帝'],
  tang: ['唐太祖', '唐世祖', '唐高祖', '唐太宗', '唐高宗', '唐孝敬皇帝', '唐章懷太子', '唐中宗', '唐睿宗', '武則天之祖', '武則天之母', '武則天', '唐玄宗', '唐肅宗', '唐代宗', '唐德宗', '唐順宗', '唐憲宗', '唐穆宗', '唐敬宗', '唐文宗', '唐武宗', '唐宣宗', '唐僖宗', '唐哀帝'],
  'five-dynasties': ['後梁敬祖', '後梁憲祖', '後梁烈祖', '後梁太祖', '後梁末帝', '後唐獻祖', '後晉高祖之祖', '後晉高祖之父', '後晉高祖', '後晉出帝', '後漢高祖四代祖', '後漢高祖', '後周太祖之高祖', '後周太祖之父', '後周太祖', '後周世宗', '後周恭帝', '吳楊', '吳太祖', '吳越孝獻', '吳越忠獻', '閩', '孟察', '後蜀'],
  song: ['宋聖祖', '宋僖祖', '宋順祖', '宋翼祖', '宋宣祖', '宋太祖', '宋太宗', '宋真宗', '宋章獻皇后', '宋仁宗', '濮', '宋英宗', '宋神宗', '宋哲宗', '宋徽宗', '宋欽宗', '宋高宗', '秀安僖王', '宋孝宗', '宋光宗', '宋寧宗', '宋理宗', '宋度宗', '宋恭宗', '張道陵', '歐陽觀', '范度', '寇準', '晏殊', '曾會', '司馬池', '蘇序', '沈同', '張璪', '章惇', '蔡準', '蔡京', '田登', '張邦昌', '岳飛', '沈守約', '李石', '張孝祥', '史詔', '史嵩之', '趙方', '丘岳'],
  xixia: ['西夏太宗', '西夏景宗'],
  liao: ['遼太祖', '遼太宗', '遼穆宗', '遼景宗', '遼興宗', '遼道宗', '遼天祚帝'],
  'jurchen-jin': ['金太祖', '金太宗', '金熙宗之父', '金熙宗', '金海陵王完', '金海陵王太子', '金睿宗', '金世宗', '金顯宗', '金章宗', '金衛紹王', '金宣宗完', '金宣宗太子', '金哀宗'],
  ming: ['明太祖', '明成祖', '明神宗', '明光宗', '明熹宗', '明思宗', '明安宗', '魏忠賢', '李自成'],
  qing: ['清聖祖', '清皇太子胤礽', '清世宗', '清高宗', '清端慧皇太子', '清仁宗', '清宣宗', '清文宗', '清穆宗', '清德宗', '清末帝', '莊有恭', '王念孫', '梁詩正', '福康安', '關羽'],
  taiping: ['聖諱「爺火華」', '尊號「天父上主皇上帝」', '「五主」', '天父、天兄', '稱號「獨一真神」', '尊稱「高老」', '天兄名諱', '天兄尊號', '天兄稱「先師」', '天兄稱「大哥」', '天兄稱「天爹」', '救世主', '天父呼', '上帝、基督', '國號', '朝見', '天王洪秀全', '君王父', '幼主', '光王', '明王', '天王之子', '東王', '西王', '南王', '北王', '翼王', '天王后宮', '天王稱「日」', '天王后妃', '因「日」', '因「帝」', '官爵', '上帝、天王', '《聖經》', '東王、西王', '清文宗', '清朝', '嫌忌', '避俗', '吉凶', '軍中'],
  regimes: ['大順・李自成父', '周・吳襄', '周・吳三桂'],
  sage: ['至聖', '孔子母'],
  goryeo: ['高麗世祖', '高麗太祖', '高麗惠宗', '高麗定宗', '高麗成宗', '高麗穆宗', '高麗毅宗', '高麗神宗'],
  'vietnam-tran': ['陳元祖', '陳太祖', '陳太宗', '陳聖宗', '陳仁宗', '陳英宗', '陳朝聖慈皇后', '陳朝順慈皇后', '陳朝顯慈皇后', '陳朝元聖皇后', '陳柳', '陳國峻', '陳氏英', '陳朝外親', '陳朝所頒', '李太祖', '李太宗', '李聖宗', '李仁宗', '李神宗', '李英宗', '李惠宗'],
  'vietnam-le': ['黎汀', '後黎顯祖妃', '黎曠', '後黎宣祖妃', '後黎太祖', '黎學', '藍國公黎除', '黎康', '後黎太宗', '後黎仁宗', '後黎聖宗', '後黎莊宗', '後黎英宗', '後黎世宗', '後黎敬宗', '後黎真宗', '後黎純宗', '范公著', '提調'],
  'vietnam-le-trinh': ['鄭檢', '鄭松', '鄭柞', '鄭根', '鄭柄', '鄭杠', '鄭楹', '鄭森'],
  'vietnam-mac': ['莫太祖', '莫福源', '阮秉謙'],
  'vietnam-new-nguyen': ['西山光中帝', '舊阮'],
  'vietnam-nguyen': ['阮世宗', '阮睿宗', '阮興祖', '阮世祖', '阮聖祖母', '阮聖祖', '阮憲祖', '阮紹治帝母', '阮翼宗母', '阮翼宗', '育德帝', '阮簡宗', '咸宜帝', '同慶帝', '成泰帝'],
  japan: ['桃園天皇', '後櫻町上皇', '後桃園天皇', '光格天皇', '仁孝天皇', '孝明天皇', '明治天皇'],
  'japan-tokugawa': ['德川將軍家', '德川家康', '德川綱吉', '德川吉宗', '德川家重', '德川家治', '德川家齊'],
}

/**
 * Order entries by tradition, then ruler, then the character avoided. The entries on that character itself come
 * first, followed by the characters avoided along with it in code point order; words shunned in the texts of a
 * period follow its rulers.
 * @param {readonly TabooEntry[]} entries
 * @returns {TabooEntry[]}
 */
export function sortTabooEntries(entries) {
  /** @type {Map<string, number>} */
  const seen = new Map()
  /** The place of a value among those met so far. @param {string} value */
  const nth = value => {
    if (!seen.has(value)) seen.set(value, seen.size)
    return seen.get(value) ?? 0
  }
  const keyed = entries.map(entry => {
    const reign = entry.ruler.split('（')[0]
    const list = SUCCESSION[entry.dynasty] ?? []
    const place = list.findIndex(name => reign.startsWith(name))
    const avoided = entry.avoids ?? entry.char
    const inName = entry.ruler.indexOf(avoided)
    return {
      entry,
      key: [
        TABOO_DYNASTIES.indexOf(entry.dynasty),
        entryCategory(entry) === 'avoidance' ? 1 : 0,
        place < 0 ? list.length : place,
        place < 0 ? nth(`${entry.dynasty} ${reign}`) : 0,
        inName < 0 ? entry.ruler.length : inName,
        avoided.codePointAt(0) ?? 0,
        entry.char === avoided ? 0 : 1,
        entry.char.codePointAt(0) ?? 0,
      ],
    }
  })
  return keyed
    .sort((a, b) => {
      const i = a.key.findIndex((value, n) => value !== b.key[n])
      return i < 0 ? 0 : a.key[i] - b.key[i]
    })
    .map(({ entry }) => entry)
}

/**
 * Order sources by the year of the work, undated ones last by title.
 * @template {{ year?: string, work: string }} T
 * @param {readonly T[]} sources
 * @returns {T[]}
 */
export function sortTabooSources(sources) {
  return [...sources].sort((a, b) => {
    if (!a.year !== !b.year) return a.year ? -1 : 1
    return parseInt(a.year ?? '0', 10) - parseInt(b.year ?? '0', 10) || (a.year ?? '').localeCompare(b.year ?? '') || a.work.localeCompare(b.work, 'zh-Hant')
  })
}

/**
 * Return all encoded Unicode taboo forms for an entry, deduplicated in order.
 * @param {Pick<TabooEntry, 'tabooForm' | 'altForms'>} entry
 * @returns {string[]}
 */
export function allTabooForms(entry) {
  /** @type {string[]} */
  const out = []
  for (const form of [entry.tabooForm, ...(entry.altForms ?? [])]) {
    if (form && !out.includes(form)) out.push(form)
  }
  return out
}

/**
 * Return the IDS formula paired with a specific encoded taboo form, if any.
 * @param {Pick<TabooEntry, 'tabooForm' | 'altForms' | 'ids' | 'formIds'>} entry
 * @param {string} form
 * @returns {string}
 */
export function idsForForm(entry, form) {
  const mapped = entry.formIds?.[form]
  if (mapped) return mapped
  const forms = allTabooForms(entry)
  if (forms.length === 1 && form === forms[0] && entry.ids) return entry.ids
  return ''
}

/** Forms whose taboo shape is the G-source glyph, while fonts draw the J-source one. */
const G_SOURCE_FORMS = ['𢚓']

/**
 * Return the IDS to draw for a taboo form that is the regular character itself, a variation sequence, or a code point
 * whose fonts follow another source.
 * Fonts draw such a code point in either shape and may ignore the selector, so text cannot show the form reliably.
 * @param {Pick<TabooEntry, 'char' | 'tabooForm' | 'altForms' | 'ids' | 'formIds'>} entry
 * @param {string} form
 * @returns {string}
 */
export const drawnFormIds = (entry, form) =>
  [...form][0] === entry.char || [...form].some(c => isVariationSelector(c.codePointAt(0) ?? 0)) || G_SOURCE_FORMS.includes(form) ? idsForForm(entry, form) : ''

/**
 * Return the IDS of a taboo form that has neither a code point nor a witness image.
 * @param {Pick<TabooEntry, 'tabooForm' | 'altForms' | 'ids' | 'witnessImg'>} entry
 * @returns {string}
 */
export const unencodedIds = entry => (allTabooForms(entry).length || entry.witnessImg ? '' : (entry.ids ?? ''))

/**
 * Return the entry-level / witness-image IDS when not already displayed on an encoded form.
 * @param {Pick<TabooEntry, 'tabooForm' | 'altForms' | 'ids' | 'formIds'>} entry
 * @returns {string}
 */
export function witnessIds(entry) {
  if (!entry.ids) return ''
  const forms = allTabooForms(entry)
  if (forms.length === 0) return entry.ids
  if (forms.some(f => idsForForm(entry, f) === entry.ids)) return ''
  return entry.ids
}

/**
 * Return what identifies an entry's glyphs: its encoded forms, or its IDS when no form is encoded.
 * @param {TabooEntry} entry
 * @returns {string[]}
 */
const glyphKeys = entry => {
  const forms = allTabooForms(entry)
  return forms.length || !entry.ids ? forms : [entry.ids]
}

/**
 * Group entries by taboo form (encoded, or by IDS when unencoded) to surface many-to-many reuse across dynasties/rulers.
 * @param {readonly TabooEntry[]} entries
 * @returns {Map<string, TabooEntry[]>}
 */
export function entriesByTabooForm(entries) {
  /** @type {Map<string, TabooEntry[]>} */
  const map = new Map()
  for (const entry of entries) {
    for (const form of glyphKeys(entry)) {
      const list = map.get(form)
      if (list) list.push(entry)
      else map.set(form, [entry])
    }
  }
  return map
}

/**
 * Return other entries that write the same character of `entry` in at least one of its taboo forms.
 * A form that replaces two different characters (宜 for 利 and for 儀) does not relate them.
 * @param {TabooEntry} entry
 * @param {ReadonlyMap<string, TabooEntry[]>} byForm
 * @returns {TabooEntry[]}
 */
export function sharedFormPeers(entry, byForm) {
  /** @type {TabooEntry[]} */
  const peers = []
  const seen = new Set([entry.id])
  for (const form of glyphKeys(entry)) {
    for (const other of byForm.get(form) ?? []) {
      if (other.char === entry.char && !seen.has(other.id)) {
        seen.add(other.id)
        peers.push(other)
      }
    }
  }
  return peers
}

/**
 * Whether `cp` is a Unicode Variation Selector (SVS U+FE00..U+FE0F or IVS U+E0100..U+E01EF).
 * @param {number} cp
 */
export function isVariationSelector(cp) {
  return (cp >= 0xfe00 && cp <= 0xfe0f) || (cp >= 0xe0100 && cp <= 0xe01ef)
}

/**
 * Whether `glyph` is a single Unicode scalar or a base scalar + Variation Selector (IVD/SVS).
 * @param {string} glyph
 */
export function isTabooGlyph(glyph) {
  const chars = [...glyph]
  if (chars.length === 1) return !isVariationSelector(chars[0].codePointAt(0) ?? 0)
  if (chars.length === 2) {
    const base = chars[0].codePointAt(0) ?? 0
    const vs = chars[1].codePointAt(0) ?? 0
    return !isVariationSelector(base) && isVariationSelector(vs)
  }
  return false
}

/**
 * Format a single character or IVD/SVS sequence as `U+XXXX` (space-separated for sequences).
 * @param {string} ch
 * @returns {string}
 */
export function codePointHex(ch) {
  if (!ch) return ''
  return [...ch]
    .map(c => {
      const cp = c.codePointAt(0)
      return cp === undefined ? '' : `U+${cp.toString(16).toUpperCase().padStart(4, '0')}`
    })
    .filter(Boolean)
    .join(' ')
}

/**
 * Whether `entry` has an encoded Ideographic Variation Selector (IVS, U+E0100..U+E01EF) sequence.
 * @param {Pick<TabooEntry, 'tabooForm' | 'altForms'>} entry
 * @returns {boolean}
 */
export function hasIvdForm(entry) {
  return allTabooForms(entry).some(isIvdSequence)
}

/** @param {string} form */
const isIvdSequence = form => /[\u{E0100}-\u{E01EF}]/u.test(form)

/**
 * Return the taboo category for an entry, defaulting to `'naming'` (名諱避諱).
 * @param {Pick<TabooEntry, 'category'>} entry
 * @returns {TabooCategory}
 */
export function entryCategory(entry) {
  return entry.category === 'avoidance' ? 'avoidance' : 'naming'
}

/**
 * Build the displayed entry for a wiki revision. Fields the revision omits fall back to the dataset entry.
 * @param {TabooEntry | undefined} orig
 * @param {string} id
 * @param {import('./wiki.js').Taboo} data
 * @returns {TabooEntry}
 */
export function applyTabooRevision(orig, id, data) {
  // A recorded structure describes the recorded form only.
  const sameForm = orig?.char === data.char && orig.tabooForm === data.tabooForm
  const ids = data.ids ?? (sameForm ? orig.ids : undefined)
  const formIds = data.formIds ?? (sameForm ? orig.formIds : undefined)
  const rcc = sameForm && ids === orig?.ids ? orig?.rcc : undefined
  const rccReview = rcc ? orig?.rccReview : undefined
  const category = data.category ?? orig?.category
  const evidence = data.evidence ?? orig?.evidence
  const script = data.script ?? orig?.script
  const change = data.change ?? (sameForm && orig.kind === data.rule ? orig.change : undefined)
  const avoids = data.avoids ?? (orig?.char === data.char ? orig.avoids : undefined)
  return {
    id,
    char: data.char,
    tabooForm: data.tabooForm,
    ...(data.altForms?.length ? { altForms: data.altForms } : {}),
    ...(ids ? { ids } : {}),
    ...(formIds ? { formIds } : {}),
    ...(rcc ? { rcc } : {}),
    ...(rccReview ? { rccReview } : {}),
    ...(category ? { category } : {}),
    ...(evidence ? { evidence } : {}),
    ...(script ? { script } : {}),
    ...(orig?.witnessImg ? { witnessImg: orig.witnessImg } : {}),
    ...(data.rule === 'decomposition' && data.wording ? { wording: data.wording } : {}),
    dynasty: savedDynasty(data.dynasty),
    ruler: data.ruler,
    rulerEn: data.rulerEn || data.ruler,
    kind: data.rule,
    ...(orig?.alsoKinds && orig.kind === data.rule ? { alsoKinds: orig.alsoKinds } : {}),
    ...(change?.length ? { change } : {}),
    ...(avoids ? { avoids } : {}),
    ...(data.omissionZh || data.omissionEn
      ? { omissionZh: data.omissionZh || data.omissionEn, omissionEn: data.omissionEn || data.omissionZh }
      : {}),
    sourceId: orig?.sourceId ?? '',
    citation: data.source,
  }
}

/**
 * Whether the dataset entry already holds a saved page edit.
 * @param {TabooEntry | undefined} entry @param {number} rev
 */
export const holdsSavedEdit = (entry, rev) => rev <= (entry?.savedRev ?? 0)

/**
 * The entries shown on the page: the dataset with the current saved page edits applied.
 * @param {readonly TabooEntry[]} entries
 * @param {readonly Pick<import('./wiki.js').Revision, 'rev' | 'id' | 'action' | 'data'>[]} heads
 * @returns {TabooEntry[]}
 */
export function withSavedEdits(entries, heads) {
  const map = new Map(entries.map(entry => [entry.id, entry]))
  for (const head of heads) {
    if (!head.id.startsWith('taboo-') || head.action === 'suggest') continue
    const id = head.id.slice(6)
    const entry = map.get(id)
    if (holdsSavedEdit(entry, head.rev)) continue
    if (head.action === 'remove') map.delete(id)
    else if (head.data.kind === 'taboo') map.set(id, applyTabooRevision(entry, id, head.data))
  }
  return [...map.values()]
}

/** Periods whose shunned words fall into separate groups, each named by the reason given in `ruler`. */
const SHUNNED_BY_REASON = new Set(['qin', 'song', 'yuan', 'ming', 'taiping'])

/**
 * List the characters avoided along with each entry's character: those whose entries name it as the character
 * avoided in the same tradition or, for words shunned in the texts of one period, the others shunned there for the same reason.
 * @param {readonly TabooEntry[]} entries
 * @returns {(entry: TabooEntry) => string[]}
 */
export function relatedChars(entries) {
  /** @param {TabooEntry} entry @param {string | undefined} char */
  const key = (entry, char) =>
    `${entry.dynasty} ${entryCategory(entry) !== 'avoidance' ? char : SHUNNED_BY_REASON.has(entry.dynasty) ? entry.ruler : ''}`
  /** @type {Map<string, Set<string>>} */
  const groups = new Map()
  for (const entry of entries) {
    const shunned = entryCategory(entry) === 'avoidance'
    if (!entry.avoids && !shunned) continue
    const group = key(entry, entry.avoids)
    if (!groups.has(group)) groups.set(group, new Set())
    groups.get(group)?.add(entry.char)
  }
  return entry => [...(groups.get(key(entry, entry.char)) ?? [])].filter(char => char !== entry.char)
}

/**
 * Find the ruler in the Ministry of Education's list (data/moe-taboo.json) under whom an entry's character stands.
 * The list names characters without their altered forms, so it never supports a form.
 * @template {{ names: string[], chars: string }} T
 * @param {readonly T[]} rulers
 * @returns {(entry: Pick<TabooEntry, 'char' | 'ruler'>) => T | undefined}
 */
export function moeListing(rulers) {
  return entry => rulers.find(({ names, chars }) => [...chars].includes(entry.char) && names.some(name => entry.ruler.includes(name)))
}

/**
 * Validate the steps of a taboo method.
 * @param {unknown} value
 * @returns {TabooChange[] | null}
 */
export function cleanTabooChange(value) {
  if (!Array.isArray(value) || value.length > 4) return null
  /** @type {TabooChange[]} */
  const out = []
  for (const step of value) {
    if (!step || typeof step !== 'object') return null
    /** @type {Record<string, string>} */
    const clean = {}
    for (const name of ['part', 'lost', 'at', 'to']) {
      const raw = step[name]
      if (raw === undefined || raw === '') continue
      if (typeof raw !== 'string' || [...raw.trim()].length > 12) return null
      if (raw.trim()) clean[name] = raw.trim()
    }
    if (Boolean(clean.lost) === Boolean(clean.to)) return null
    if (clean.to && (!clean.part || clean.at)) return null
    if (clean.at && !(/** @type {readonly string[]} */ (TABOO_PLACES)).includes(clean.at)) return null
    out.push(clean)
  }
  return out
}

/**
 * Collect searchable lowercase text from all structured fields of a `TabooSource`.
 * @param {TabooSource | undefined} src
 * @returns {string}
 */
function sourceSearchText(src) {
  if (!src) return ''
  return [
    src.dynasty,
    src.dynastyEn,
    src.author,
    src.authorEn,
    src.work,
    src.workEn,
    src.edition,
    src.editionEn,
    src.publisher,
    src.publisherEn,
    src.year,
    src.pages,
    src.pagesEn,
    src.isbn,
    src.note,
    src.noteEn,
    // The citation as a reader types it: “Author, Work” and 作者《書名》.
    `${src.authorEn ?? src.author ?? src.dynastyEn ?? ''}, ${src.workEn}`,
    `${src.author ?? src.dynasty ?? ''}《${src.work}》`,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
}

/**
 * Filter taboo-character entries by search query, category, dynasty, taboo method, and witness/form filter.
 * @param {readonly TabooEntry[]} entries
 * @param {{ query?: string, category?: 'all' | TabooCategory, dynasty?: string, kind?: string, filter?: 'all' | 'encoded' | 'ivd' | 'witness', sourcesById?: ReadonlyMap<string, TabooSource> }} [opts]
 * @returns {TabooEntry[]}
 */
export function filterTabooEntries(entries, { query = '', category = 'all', dynasty = 'all', kind = 'all', filter = 'all', sourcesById } = {}) {
  const q = query.trim().toLowerCase()
  const qHex = q.replace(/^u\+/, '')
  return entries.filter(entry => {
    const forms = allTabooForms(entry)
    if (category !== 'all' && entryCategory(entry) !== category) return false
    if (dynasty !== 'all' && entry.dynasty !== dynasty && TABOO_DYNASTY_PARENTS[entry.dynasty] !== dynasty) return false
    if (kind !== 'all' && !entryKinds(entry).some(k => k === kind)) return false
    // A variation sequence is a shape registered for a character, which has no code of its own.
    if (filter === 'encoded' && !forms.some(form => !isIvdSequence(form))) return false
    if (filter === 'ivd' && !hasIvdForm(entry)) return false
    if (filter === 'witness' && !entry.witnessImg) return false
    if (!q) return true
    const charHex = codePointHex(entry.char).slice(2).toLowerCase()
    const formHexes = forms.flatMap(f =>
      [...f].map(c => (c.codePointAt(0)?.toString(16).padStart(4, '0') ?? '').toLowerCase()),
    )
    const srcText = sourceSearchText(sourcesById?.get(entry.sourceId))
    return (
      entry.char.includes(query.trim()) ||
      forms.some(f => f.includes(query.trim())) ||
      (entry.ids?.includes(query.trim()) ?? false) ||
      Object.values(entry.formIds ?? {}).some(v => v.includes(query.trim())) ||
      (entry.rcc?.toLowerCase().includes(q) ?? false) ||
      (entry.rccReview?.status.toLowerCase().includes(q) ?? false) ||
      (entry.rccReview?.reason?.toLowerCase().includes(q) ?? false) ||
      (entry.ivd?.toLowerCase().includes(q) ?? false) ||
      entry.ruler.toLowerCase().includes(q) ||
      entry.rulerEn.toLowerCase().includes(q) ||
      (entry.avoids?.includes(query.trim()) ?? false) ||
      (entry.change?.some(step => [step.part, step.lost, step.to].some(v => v?.includes(query.trim()))) ?? false) ||
      (entry.omissionZh?.toLowerCase().includes(q) ?? false) ||
      (entry.omissionEn?.toLowerCase().includes(q) ?? false) ||
      entry.citation.toLowerCase().includes(q) ||
      srcText.includes(q) ||
      (qHex && (charHex.includes(qHex) || formHexes.some(h => h && h.includes(qHex))))
    )
  })
}

/**
 * Count entries per dynasty, a group set apart inside another also in the larger one.
 * @param {readonly TabooEntry[]} entries
 * @returns {Map<string, number>}
 */
export function countByDynasty(entries) {
  /** @type {Map<string, number>} */
  const counts = new Map()
  for (const entry of entries) {
    counts.set(entry.dynasty, (counts.get(entry.dynasty) ?? 0) + 1)
    const parent = TABOO_DYNASTY_PARENTS[entry.dynasty]
    if (parent) counts.set(parent, (counts.get(parent) ?? 0) + 1)
  }
  return counts
}

/**
 * Count entries per taboo category (`naming` vs. `avoidance`).
 * @param {readonly TabooEntry[]} entries
 * @returns {Map<TabooCategory, number>}
 */
export function countByCategory(entries) {
  /** @type {Map<TabooCategory, number>} */
  const counts = new Map([
    ['naming', 0],
    ['avoidance', 0],
  ])
  for (const entry of entries) {
    const cat = entryCategory(entry)
    counts.set(cat, (counts.get(cat) ?? 0) + 1)
  }
  return counts
}

/**
 * Count entries per taboo method. An entry with several methods counts under each.
 * @param {readonly TabooEntry[]} entries
 * @returns {Map<string, number>}
 */
export function countByKind(entries) {
  /** @type {Map<string, number>} */
  const counts = new Map()
  for (const entry of entries) for (const kind of entryKinds(entry)) counts.set(kind, (counts.get(kind) ?? 0) + 1)
  return counts
}
