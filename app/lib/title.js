// The message keys behind each route's tab title and search description. Detail pages borrow the
// page they belong to until they can name the method or variety themselves. The page's own intro
// is interface prose; these keys are what a search result shows.
const PAGES = /** @type {Record<string, [string, string]>} */ ({
  '': ['find.seoTitle', 'find.seo'],
  methods: ['methods.title', 'methods.seo'],
  readings: ['readings.title', 'readings.seo'],
  doublets: ['doublets.title', 'doublets.seo'],
  series: ['roles.series', 'series.seo'],
  phonetics: ['phonetics.title', 'phonetics.seo'],
  abbreviations: ['nav.abbreviations', 'abbreviations.seo'],
  rhymes: ['rhymes.title', 'rhymes.seo'],
  'kr-rhymes': ['krRhymes.title', 'krRhymes.seo'],
  dictionaries: ['dictionaries.title', 'dictionaries.seo'],
  shiwen: ['shiwen.title', 'shiwen.seo'],
  podu: ['podu.title', 'podu.seo'],
  traditions: ['traditions.title', 'traditions.proposalNote'],
  seal: ['seal.title', 'seal.seo'],
  taboo: ['taboo.title', 'taboo.seo'],
  music: ['music.title', 'music.seo'],
  units: ['units.title', 'units.seo'],
  peoples: ['peoples.title', 'peoples.seo'],
  radicals: ['radicals.title', 'radicals.seo'],
  variation: ['variation.title', 'variation.seo'],
  'variation-collections': ['variationTopic.title', 'variationTopic.seo'],
  dialects: ['dialects.title', 'dialects.seo'],
  atlas: ['atlas.title', 'atlas.seo'],
  'kr-hun': ['krHun.title', 'krHun.seo'],
  hun: ['hun.title', 'hun.seo'],
  etymons: ['etymons.title', 'etymons.seo'],
  sawndip: ['sawndip.title', 'sawndip.seo'],
  baiwen: ['baiwen.title', 'baiwen.seo'],
  nom: ['nom.title', 'nom.seo'],
  trilingual: ['trilingual.title', 'trilingual.seo'],
  'thanh-hoa': ['thanhHoa.title', 'thanhHoa.seo'],
  gukja: ['gukja.title', 'gukja.seo'],
  convert: ['convert.title', 'convert.seo'],
  composition: ['composition.title', 'composition.seo'],
  'bouyei-zhuang': ['bouyeiZhuang.title', 'bouyeiZhuang.seo'],
  about: ['about.title', 'about.seo'],
  notfound: ['notfound.title', 'notfound.intro'],
  m: ['methods.title', 'methods.seo'],
  v: ['readings.title', 'readings.seo'],
})

/** @param {string} page @returns {{ title: string, description: string }} */
export function pageMetadata(page) {
  const [title, description] = PAGES[page] ?? PAGES['']
  return { title, description }
}
