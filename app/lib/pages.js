// Each page is a script file of its own, fetched when it is first opened. Vite's plugin in `vite.config.js` reads
// this list to preload the page an address names, so keep one literal import on each line.

/** @typedef {import('svelte').Component<any>} Page */

/** @type {Record<string, () => Promise<{ default: Page }>>} */
export const PAGE_FILES = {
  '': () => import('../pages/Find.svelte'),
  methods: () => import('../pages/Methods.svelte'),
  m: () => import('../pages/Method.svelte'),
  v: () => import('../pages/Method.svelte'),
  readings: () => import('../pages/Readings.svelte'),
  doublets: () => import('../pages/Doublets.svelte'),
  'bouyei-forms': () => import('../pages/BouyeiForms.svelte'),
  series: () => import('../pages/Series.svelte'),
  phonetics: () => import('../pages/Phonetics.svelte'),
  abbreviations: () => import('../pages/Abbreviations.svelte'),
  rhymes: () => import('../pages/Rhymes.svelte'),
  'kr-rhymes': () => import('../pages/KrRhymes.svelte'),
  dictionaries: () => import('../pages/Dictionaries.svelte'),
  shiwen: () => import('../pages/Shiwen.svelte'),
  traditions: () => import('../pages/Traditions.svelte'),
  seal: () => import('../pages/SealTable.svelte'),
  taboo: () => import('../pages/Taboo.svelte'),
  music: () => import('../pages/Music.svelte'),
  units: () => import('../pages/Units.svelte'),
  peoples: () => import('../pages/Peoples.svelte'),
  radicals: () => import('../pages/Radicals.svelte'),
  variation: () => import('../pages/Variation.svelte'),
  dialects: () => import('../pages/Dialects.svelte'),
  hun: () => import('../pages/Hun.svelte'),
  etymons: () => import('../pages/Etymons.svelte'),
  sawndip: () => import('../pages/Sawndip.svelte'),
  baiwen: () => import('../pages/Baiwen.svelte'),
  nom: () => import('../pages/Nom.svelte'),
  trilingual: () => import('../pages/Trilingual.svelte'),
  'thanh-hoa': () => import('../pages/ThanhHoa.svelte'),
  gukja: () => import('../pages/Gukja.svelte'),
  convert: () => import('../pages/Convert.svelte'),
  composition: () => import('../pages/Composition.svelte'),
  'bouyei-zhuang': () => import('../pages/BouyeiZhuang.svelte'),
  about: () => import('../pages/About.svelte'),
  notfound: () => import('../pages/NotFound.svelte'),
}
