// Spellings that name the same part. IWDS groups the forms a source may write for one component;
// the search tries each of them so a character is not lost to the spelling a source happened to use.
import { deriveIdsVariants } from 'han-variants/derive'

/** @typedef {{ component: string, group: string }} ComponentVariant */
/** @typedef {{ char: string, relation: string, source: string, sources?: string[], note?: string, group?: string }} CharacterVariant */
/** @typedef {{ ids: string, sources: string[], note?: string }} IdsVariant */
/** @typedef {{ sources: { name: string, url: string, licence: string, retrieved?: string }[], component: Record<string, ComponentVariant[]>, character: Record<string, CharacterVariant[]>, fuzzy?: Record<string, ComponentVariant[]> }} Variants */

/** Every spelling of a run of parts, the run itself first. @param {string[]} parts @param {Variants} variants @param {number} [cap] */
export function spellings(parts, variants, cap = 32) {
  /** @type {string[][]} */
  let runs = [parts]
  for (let at = 0; at < parts.length && runs.length < cap; at++) {
    const others = (variants.component[parts[at]] ?? []).map(row => row.component)
      .sort((a, b) => (a.codePointAt(0) ?? 0) - (b.codePointAt(0) ?? 0))
    if (!others.length) continue
    /** @type {string[][]} */
    const next = []
    for (const run of runs) {
      next.push(run)
      for (const other of others) {
        if (next.length >= cap) break
        next.push([...run.slice(0, at), other, ...run.slice(at + 1)])
      }
    }
    runs = next
  }
  return runs
}

/** @param {string} char @param {Variants} variants @returns {CharacterVariant[]} */
export const characterVariants = (char, variants) => variants.character[char] ?? []

const HAN_RELATION_MAP = {
  compatibility: 'compatibility',
  simplified: 'simplified',
  shinjitai: 'shinjitai',
  semantic: 'semantic',
  'specialized-semantic': 'semantic',
  overlap: 'semantic',
  'small-seal': 'seal',
  shuowen: 'seal',
}

const KNOWN_HAN_SOURCES = new Set([
  'rcc',
  'moedict-variants',
  'iwds',
  'glyphwiki',
  'cbeta',
  'tongyong-guifan',
  'nyukanseiji',
  'joyokanjihyo',
  'doon',
  'mj-kanji',
  'unihan',
  'unicode-ucd',
  'cjkvi-variants',
  'yitizi',
  'opencc',
  'wikidata',
  'mj-shrink-map',
  'hng-basic-data',
  'chd',
  'xinhua12',
  'mcpdict',
  'hdic',
  'kip-sutian',
  'classical-dicts',
  'ids-input',
  'glyph-atlas',
  'cursive-glyphs',
  'moe-pua',
])

/** @param {readonly string[]} sources */
function orderedHanSources(sources) {
  const known = sources.filter(s => KNOWN_HAN_SOURCES.has(s))
  if (!known.length) return ['han-variants']
  const unique = [...new Set(known)]
  return unique.includes('rcc') ? ['rcc', ...unique.filter(s => s !== 'rcc')] : unique
}

/**
 * Merge sharded `han-variants` links into `han-input`'s CharacterVariant rows,
 * preserving existing IWDS/Unicode entries first, merging multi-source attributions,
 * and deduplicating by character.
 * @param {CharacterVariant[]} base
 * @param {readonly import('han-variants').VariantLink[]} links
 * @returns {CharacterVariant[]}
 */
export function mergeHanVariants(base, links) {
  /** @type {CharacterVariant[]} */
  const out = base.map(row => ({ ...row, sources: [...new Set(row.sources ?? [row.source])] }))
  /** @type {Map<string, CharacterVariant>} */
  const byChar = new Map(out.map(row => [row.char, row]))
  for (const link of links) {
    if (link.kind !== 'char' || !link.written) continue
    const linkSources = orderedHanSources(link.sources)
    const existing = byChar.get(link.target)
    if (existing) {
      const prev = existing.sources ?? [existing.source]
      const extra = prev.includes('unicode') ? linkSources.filter(s => s !== 'unicode-ucd') : linkSources
      existing.sources = [...new Set([...prev, ...extra])]
      if (!existing.note && link.note) existing.note = link.note
      continue
    }
    const primaryRel = link.relations[0]?.relation ?? 'variant'
    const relation = HAN_RELATION_MAP[/** @type {keyof typeof HAN_RELATION_MAP} */ (primaryRel)] ?? 'allograph'
    /** @type {CharacterVariant} */
    const row = { char: link.target, relation, source: linkSources[0], sources: linkSources, ...(link.note ? { note: link.note } : {}) }
    byChar.set(link.target, row)
    out.push(row)
  }
  return out
}

/**
 * Extract attested unencoded IDS variants (`kind === 'ids' && written`) from `han-variants` links,
 * strictly separate from editorial derived forms.
 * @param {readonly import('han-variants').VariantLink[]} links
 * @returns {IdsVariant[]}
 */
export function mergeHanIdsVariants(links) {
  /** @type {IdsVariant[]} */
  const out = []
  /** @type {Map<string, IdsVariant>} */
  const byIds = new Map()
  for (const link of links) {
    if (link.kind !== 'ids' || !link.written) continue
    const linkSources = orderedHanSources(link.sources)
    const existing = byIds.get(link.target)
    if (existing) {
      existing.sources = orderedHanSources([...existing.sources, ...linkSources])
      if (!existing.note && link.note) existing.note = link.note
      continue
    }
    /** @type {IdsVariant} */
    const row = { ids: link.target, sources: linkSources, ...(link.note ? { note: link.note } : {}) }
    byIds.set(link.target, row)
    out.push(row)
  }
  return out
}

/** Parts that resemble this one without being it. @param {string} part @param {Variants} variants @returns {ComponentVariant[]} */
export const fuzzyComponents = (part, variants) => variants.fuzzy?.[part] ?? []

/**
 * Derive 1-step structural 異寫字 variants from a character's attested IDS writings.
 * Excludes attested writings and any attested IDS variant targets (`excludeIds`) to preserve source fidelity.
 * @param {readonly string[]} notations
 * @param {import('han-variants/derive').ComponentIndex} componentIndex
 * @param {readonly import('han-variants/components').LayoutAlternation[]} layouts
 * @param {number} [limit]
 * @param {readonly string[]} [excludeIds]
 * @returns {import('han-variants/derive').DerivedVariant[]}
 */
export function deriveFromWritings(notations, componentIndex, layouts, limit = 12, excludeIds = []) {
  const attested = new Set(notations.map(n => n.trim()).filter(Boolean))
  const excluded = new Set([...attested, ...excludeIds.map(n => n.trim()).filter(Boolean)])
  /** @type {Map<string, import('han-variants/derive').DerivedVariant>} */
  const best = new Map()
  for (const ids of [...attested].slice(0, 3)) {
    for (const candidate of deriveIdsVariants(ids, componentIndex, layouts, limit + excluded.size)) {
      if (excluded.has(candidate.ids)) continue
      const prev = best.get(candidate.ids)
      if (!prev || candidate.count > prev.count) best.set(candidate.ids, candidate)
    }
  }
  return [...best.values()]
    .sort((a, b) => b.count - a.count || a.ids.localeCompare(b.ids))
    .slice(0, limit)
}
