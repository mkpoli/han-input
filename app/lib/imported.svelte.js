import { dialectSource } from './dialects.svelte.js'
import { hun } from './hun.svelte.js'
import { catalogue } from './hun-catalogue.js'
import { krHunById } from './kr-hun-catalogue.js'
const dictionary = $derived(new Map(hun.data?.rows.map(row => ['moe-' + row.id, row])))
/** The taboo table, fetched when the history of one of its entries is first shown. */
let tabooEntries = $state.raw(/** @type {Map<string, import('../../src/taboo.js').TabooEntry> | null} */ (null))
/** @type {Promise<void> | null} */
let tabooPending = null
function loadTaboo() {
  tabooPending ??= import('../../data/taboo.json').then(file => {
    tabooEntries = new Map(/** @type {import('../../src/taboo.js').TabooDataset} */ (/** @type {unknown} */ (file.default)).entries.map(row => [row.id, row]))
  }).catch(() => { tabooPending = null })
}
/** The music notation tables, fetched when the history of one of their entries is first shown. */
let musicData = $state.raw(/** @type {{ sources: Map<string, string>, entries: Map<string, import('../../src/music.js').MusicEntry> } | null} */ (null))
/** @type {Promise<void> | null} */
let musicPending = null
function loadMusic() {
  musicPending ??= Promise.all([import('../../data/music.json'), import('../../data/music-jianzi.json')]).then(([musicFile, jianziFile]) => {
    const musicRaw = /** @type {import('../../src/music.js').MusicDataset} */ (/** @type {unknown} */ (musicFile.default))
    const jianziLetters = /** @type {import('../../src/music.js').MusicEntry[]} */ (/** @type {unknown} */ (jianziFile.default))
    musicData = {
      sources: new Map(musicRaw.sources.map(source => [source.id, source.label])),
      entries: new Map([...musicRaw.entries, ...jianziLetters].map(row => [row.id, row])),
    }
  }).catch(() => { musicPending = null })
}

/** @param {string} id @returns {import('../../src/wiki.js').Content | undefined} */
export function importedRevision(id) {
  if (id.startsWith('row-')) {
    const row = dialectSource(id)
    if (row) return { kind: 'dialect', key: row.char || row.ids || '', sets:row.sets,
      readings:row.readings ?? [], def:row.def ?? '', note:row.note ?? '', source:row.source ?? '' }
  }
  if (id.startsWith('taboo-')) {
    if (!tabooEntries) loadTaboo()
    const row = tabooEntries?.get(id.slice(6))
    if (row) {
      return {
        kind: 'taboo',
        id: row.id,
        char: row.char,
        tabooForm: row.tabooForm,
        ...(row.altForms?.length ? { altForms: row.altForms } : {}),
        dynasty: row.dynasty,
        ruler: row.ruler,
        rulerEn: row.rulerEn,
        ...(row.wording ? { wording: row.wording } : {}),
        rule: row.kind,
        change: row.change,
        avoids: row.avoids,
        omissionZh: row.omissionZh ?? '',
        omissionEn: row.omissionEn ?? '',
        ...(row.category ? { category: row.category } : {}),
        source: row.citation,
      }
    }
  }
  if (id.startsWith('music-')) {
    if (!musicData) loadMusic()
    const row = musicData?.entries.get(id.slice(6))
    if (row) {
      const { id: _, ...fields } = row
      return { ...fields, kind: 'music', source: musicData?.sources.get(row.sourceId) ?? '' }
    }
  }
  if (!id.startsWith('hun-')) return
  const key = id.slice(4)
  const reading = catalogue.find(row => row.id === key) ?? krHunById.get(key) ?? hun.data?.cited?.find(row => row.id === key)
  if (reading) return { ...reading, kind:'hun' }
  const row = dictionary.get(key)
  if (row) return { kind:'hun', id:key, char:row.char, dialect:'臺灣台語', reading:row.reading,
    gloss:row.gloss, source:hun.data?.source.name ?? '' }
}
