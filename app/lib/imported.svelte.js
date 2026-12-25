import { dialectSource } from './dialects.svelte.js'
import { hun } from './hun.svelte.js'
import { catalogue } from './hun-catalogue.js'
import musicRaw from '../../data/music.json' with { type: 'json' }
import jianziLetters from '../../data/music-jianzi.json' with { type: 'json' }
import tabooRaw from '../../data/taboo.json' with { type: 'json' }

const dictionary = $derived(new Map(hun.data?.rows.map(row => ['moe-' + row.id, row])))
const tabooEntries = new Map(
  /** @type {import('../../src/taboo.js').TabooDataset} */ (tabooRaw).entries.map(row => [row.id, row]),
)
const musicSources = new Map(musicRaw.sources.map(source => [source.id, source.label]))
const musicEntries = new Map(
  /** @type {import('../../src/music.js').MusicEntry[]} */ ([...musicRaw.entries, ...jianziLetters]).map(row => [row.id, row]),
)

/** @param {string} id @returns {import('../../src/wiki.js').Content | undefined} */
export function importedRevision(id) {
  if (id.startsWith('row-')) {
    const row = dialectSource(id)
    if (row) return { kind: 'dialect', key: row.char || row.ids || '', sets:row.sets,
      readings:row.readings ?? [], def:row.def ?? '', note:row.note ?? '', source:row.source ?? '' }
  }
  if (id.startsWith('taboo-')) {
    const row = tabooEntries.get(id.slice(6))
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
    const row = musicEntries.get(id.slice(6))
    if (row) {
      const { id: _, ...fields } = row
      return { ...fields, kind: 'music', source: musicSources.get(row.sourceId) ?? '' }
    }
  }
  if (!id.startsWith('hun-')) return
  const key = id.slice(4)
  const reading = catalogue.find(row => row.id === key)
  if (reading) return { ...reading, kind:'hun' }
  const row = dictionary.get(key)
  if (row) return { kind:'hun', id:key, char:row.char, dialect:'臺灣台語', reading:row.reading,
    gloss:row.gloss, source:hun.data?.source.name ?? '' }
}
