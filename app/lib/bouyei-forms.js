import { binaryParts } from '../../src/role-source.js'

/** The query under which the series page shows the Bouyei forms. The build writes it into the head as well. */
export const BOUYEI_FORMS = /^bouyei\s+forms(?:\s|$)/u

/** @param {string} query */
export const isBouyeiFormsQuery = query => BOUYEI_FORMS.test(query)

/** @param {string[][]} rows @param {import('./series.js').Readings} readings */
export function compareForms(rows, readings) {
  return rows.map(([form,...codes]) => {
    const parts = binaryParts(form)
    const matches = codes.map(code => ({code, parts:parts.filter(part => readings.get(part)?.has(code))}))
    return {form, matches, shared:matches.some(match => match.parts.length)}
  }).sort((a,b) => Number(b.shared) - Number(a.shared))
}

/** @param {string} query */
export function formFilters(query) {
  const split = query.search(/\sq:/u)
  const flags = new Set((split < 0 ? query : query.slice(0,split)).split(/\s+/u))
  return {same:flags.has('same'), catalogue:flags.has('catalogue'), text:split < 0 ? '' : query.slice(split+3)}
}

/** @param {ReturnType<typeof formFilters>} filters */
export function formQuery({same,catalogue,text}) {
  return ['bouyei forms', same && 'same', catalogue && 'catalogue', text && 'q:'+text].filter(Boolean).join(' ')
}

/** @param {ReturnType<typeof compareForms>} forms
 * @param {ReturnType<typeof formFilters>} filters
 * @param {import('./rcc-data.js').RccDataset | null} catalogue */
export function filterForms(forms, filters, catalogue) {
  const text = filters.text.trim().toLowerCase()
  const searched = text ? forms.filter(({form,matches}) =>
    form.includes(text) || matches.some(({code}) => code.toLowerCase().includes(text))) : forms
  const shared = searched.filter(row => row.shared).length
  const linked = catalogue && searched.filter(row => catalogue.byIds.has(row.form))
  const selected = filters.catalogue ? linked ?? [] : searched
  return {
    total:searched.length, shared, linked:linked?.length,
    results:filters.same ? selected.filter(row => row.shared) : selected,
  }
}
