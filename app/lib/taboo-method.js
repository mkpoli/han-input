import { t } from './i18n.svelte.js'
import { allTabooForms, stepKind } from '../../src/taboo.js'

/** @param {string} text */
const quote = text => `「${text}」`

/** Quotes each stroke or component, keeping an IDS sequence whole. @param {string} text */
const quoteEach = text => (/[⿰-⿿]/u.test(text) ? quote(text) : [...text].map(quote).join(''))

/**
 * What a taboo form changes, in the interface language and in one wording for every entry.
 * @param {Pick<import('../../src/taboo.js').TabooEntry, 'kind' | 'change' | 'tabooForm' | 'altForms' | 'wording'>} entry
 * @returns {string}
 */
export function tabooMethod(entry) {
  const steps = (entry.change ?? []).map(step => {
    const part = step.part ? quote(step.part) : ''
    if (step.to) return t('taboo.change.replace', { part, to: quote(step.to) })
    const key = stepKind(entry, step) === 'component-omission' ? 'omit' : 'lost'
    return t(`taboo.change.${key}${part ? 'In' : ''}`, {
      part,
      at: step.at ? t(`taboo.place.${step.at}`) : '',
      lost: quoteEach(step.lost ?? ''),
    }).replace(/ {2,}/g, ' ').trim()
  })
  if (steps.length) return steps.join(t('taboo.change.sep'))
  if (entry.kind === 'substitution') {
    const forms = allTabooForms(entry)
    return forms.length ? t('taboo.change.write', { forms: forms.map(quote).join('') }) : ''
  }
  if (entry.kind === 'decomposition' && entry.wording) return t('taboo.change.describe', { wording: quote(entry.wording) })
  return ''
}
