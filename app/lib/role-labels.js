import { readingLanguages } from '../../src/role-source.js'
import { t } from './i18n.svelte.js'

/** Translate catalogue codes, preserving free-form labels from the record.
 * @param {string} label */
export function componentLabel(label) {
  switch (label) {
    case 'phonetic': return t('roles.phonetic')
    case 'semantic': return t('roles.semantic')
    case 'symbol': return t('roles.symbol')
    case 'initial': return t('roles.initial')
    case 'final': return t('roles.final')
    case 'phonoSemantic': return t('roles.phonoSemantic')
    case 'ideographic': return t('roles.ideographic')
    case 'indicative': return t('roles.indicative')
    case 'sign': return t('roles.sign')
    case '切身字':
    case 'fanqie': return t('roles.fanqie')
    case 'single': return t('roles.single')
    case 'unknown': return t('roles.unknown')
    case '疑似形聲': return t('roles.phonoSemantic') + ' · ' + t('roles.inferred')
    default: return label
  }
}

/** @param {import('./series.js').Tradition} key */
export function traditionLabel(key) {
  switch (key) {
    case 'zhuang': return t('series.zhuang')
    case 'nom': return t('series.nom')
    case 'bouyei': return t('series.bouyei')
    case 'tay': return t('series.tay')
    case 'yue': return t('series.yue')
    case 'ja-kun': return t('series.jaKun')
  }
}

/** @param {string | undefined} evidence @param {boolean} inferred */
export function evidenceLabel(evidence, inferred) {
  if (!inferred) return t('roles.listed')
  switch (readingLanguages.get(evidence ?? '')) {
    case 'za': return t('roles.fromZhuang')
    case 'vi': return t('roles.fromNom')
    case 'pcc': return t('roles.fromBouyei')
    case 'yue': return t('roles.fromYue')
    default: return t('roles.inferred')
  }
}

/** Translate known reading layers, preserving free-form labels from the catalogue.
 * @param {string} layer */
export function layerLabel(layer) {
  switch (layer) {
    case 'semantic-reading': return t('roles.semanticReading')
    default: return layer
  }
}
