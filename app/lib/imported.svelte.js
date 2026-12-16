import { dialectSource } from './dialects.svelte.js'
import { hun } from './hun.svelte.js'
import { catalogue } from './hun-catalogue.js'

const dictionary = $derived(new Map(hun.data?.rows.map(row => ['moe-' + row.id, row])))

/** @param {string} id @returns {import('../../src/wiki.js').Content | undefined} */
export function importedRevision(id) {
  if (id.startsWith('row-')) {
    const row = dialectSource(id)
    if (row) return { kind: 'dialect', key: row.char || row.ids || '', sets:row.sets,
      readings:row.readings ?? [], def:row.def ?? '', note:row.note ?? '', source:row.source ?? '' }
  }
  if (!id.startsWith('hun-')) return
  const key = id.slice(4)
  const reading = catalogue.find(row => row.id === key)
  if (reading) return { ...reading, kind:'hun' }
  const row = dictionary.get(key)
  if (row) return { kind:'hun', id:key, char:row.char, dialect:'臺灣台語', reading:row.reading,
    gloss:row.gloss, source:hun.data?.source.name ?? '' }
}
