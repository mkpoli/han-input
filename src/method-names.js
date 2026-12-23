// Two tables of one method can share a name in a locale; attach a short source tag so they stay distinct.

/** @param {string} sourceName */
export function sourceTag(sourceName) {
  if (/MCPDict/i.test(sourceName)) return 'MCPDict'
  return sourceName.split(',')[0].replace(/^[^/]+\//, '').replace(/^Unihan.*/, 'Unihan')
}

const NAME_KEYS = /** @type {const} */ (['en', 'zh', 'hans', 'ja', 'ko'])

/**
 * Disambiguates methods that share a display name in any locale by appending ` · <source>`.
 * Idempotent: already-distinct names are returned unchanged.
 * @template {{ names: { en: string, zh?: string, hans?: string, ja?: string, ko?: string }, source: { name: string } }} T
 * @param {T[]} methods
 * @returns {T[]}
 */
export function disambiguateMethodNames(methods) {
  /** @type {Map<string, Map<string, number>>} */
  const counts = new Map()
  for (const key of NAME_KEYS) {
    const map = new Map()
    for (const entry of methods) {
      const value = entry.names[key]
      if (value) map.set(value, (map.get(value) ?? 0) + 1)
    }
    counts.set(key, map)
  }
  for (const entry of methods) {
    const from = sourceTag(entry.source.name)
    const names = /** @type {Record<string, string | undefined>} */ (entry.names)
    const enCollides = (counts.get('en')?.get(entry.names.en) ?? 0) >= 2
    for (const key of NAME_KEYS) {
      const value = names[key]
      if (!value) continue
      if (enCollides || (counts.get(key)?.get(value) ?? 0) >= 2) {
        if (!value.endsWith(` · ${from}`)) names[key] = `${value} · ${from}`
      }
    }
  }
  return methods
}
