// Finding a character by its ideographic description: the tables ids-input ships, read through its
// adapter, each file fetched the first time a description is looked up. The adapter's description
// search runs in its own worker.
import { babelStoneAdapter } from 'ids-input/adapter'
import { inScope } from '../../src/fold.js'
import ids from 'ids-input/data/babelstone-ids.tsv.gz?url'
import zitools from 'ids-input/data/yi-bai-ids.tsv.gz?url'
import project from 'ids-input/data/ids-project.tsv.gz?url'
import overwrite from 'ids-input/data/ids-overwrites.tsv?url'
import components from 'ids-input/data/ids-components.tsv?url'
import parts from 'ids-input/data/ids-parts.json?url'
import forms from 'ids-input/data/component-forms.tsv?url'
import positional from 'ids-input/data/positional-forms.tsv?url'
import names from 'ids-input/data/component-names.tsv?url'
import folds from 'ids-input/data/component-name-folds.tsv?url'
import characters from 'ids-input/data/character-vocabulary.tsv.gz?url'

export const adapter = babelStoneAdapter({ ids, zitools, project, overwrite, components, parts, forms, positional, names, folds, characters })

/** The most characters a structure search returns. */
export const STRUCTURE_LIMIT = 600

/**
 * The characters a description names exactly, and those whose descriptions hold its structure,
 * closest first. An empty slot (⬚) matches any part.
 * Characters outside the site's scripts are left out.
 * @param {string} sequence @param {{ signal?: AbortSignal, limit?: number }} [options]
 * @returns {Promise<{ described: string[], contains: string[] }>}
 */
export async function findByDescription(sequence, { signal, limit = STRUCTURE_LIMIT } = {}) {
  const text = sequence.trim()
  // Operators, operator notes (e.g. ⿿[90]), and open slots alone name nothing yet.
  if (!/[^\u2FF0-\u2FFF\u31EF〾⬚＋？?\s]/u.test(text.replace(/(?<=[⿰-⿿㇯〾])\[[^\]]*\]/gu, ''))) return { described: [], contains: [] }
  // A modifier narrows the description to one character (⿻[1:]丨日 is 甲, ⿻丨日 申), so only exact
  // descriptions name it. A table that cannot be read is an error, not an empty answer.
  const [exact, found] = await Promise.all([
    adapter.encoded?.(text, { signal, exact: true }) ?? [],
    adapter.findByIds?.(text, { limit, signal }) ?? null,
  ])
  const described = [...new Set(exact)].filter(char => [...char].length === 1 && inScope(char))
  const named = new Set(described)
  const contains = [...new Set((found?.hits ?? []).map(hit => hit.char))].filter(char => !named.has(char) && inScope(char))
  return { described, contains }
}

/**
 * Resolves each IDS search term to its exact (`described`) and structural (`contains`) character sets.
 * Uses an unbounded structural limit by default so downstream dictionary filters do not drop rare characters.
 * @param {string[]} terms @param {{ signal?: AbortSignal, limit?: number }} [options]
 * @returns {Promise<import('./ids-query.js').IdsMatchMap>}
 */
export async function resolveIdsTerms(terms, { signal, limit = Number.MAX_SAFE_INTEGER } = {}) {
  const unique = [...new Set(terms.filter(Boolean))]
  if (!unique.length) return new Map()
  const entries = await Promise.all(unique.map(async term => {
    const { described, contains } = await findByDescription(term, { signal, limit })
    return /** @type {const} */ ([term, { described: new Set(described), contains: new Set(contains) }])
  }))
  return new Map(entries)
}
