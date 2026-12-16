// Each open inventory has one table parameter: id, optional page, then
// everything after the second colon is the literal search text.
/** @param {string[]} tables @param {string} id */
export function readingTable(tables, id) {
  const entry = tables.find(value => value === id || value.startsWith(id + ':'))
  if (!entry) return null
  const [, raw, ...text] = entry.split(':')
  const page = Number(raw)
  return { page:Number.isSafeInteger(page) && page > 0 ? page : 1, filter:text.join(':') }
}

/** @param {string[]} tables @param {string} id @param {{page:number,filter:string}|null} state */
export function withTable(tables, id, state) {
  const others = tables.filter(value => value !== id && !value.startsWith(id + ':'))
  if (state) {
    const {page, filter} = state
    others.push(filter ? id + ':' + page + ':' + filter : page > 1 ? id + ':' + page : id)
  }
  return others
}
