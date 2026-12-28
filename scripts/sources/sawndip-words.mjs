// Zhuang words with their Sawndip spellings and meanings, read from the English and the Chinese Wiktionary.

import { bothScripts } from './han-scripts.mjs'

/** @typedef {{ en: string, zh: string, hans?: string }} SawndipNote */
/** @typedef {{ word: string, en?: string[], zh?: string[], hans?: string[], rest?: string[], forms?: string[], notes?: Record<string, SawndipNote> }} SawndipWord
 * `zh` is in traditional characters; `hans` has the same meanings in simplified ones where they differ.
 * `rest` lists the English meanings that no source ties to a Chinese one.
 * `forms` are characters, or descriptions of characters without a code. `notes` gives the meaning a
 * source states for one form of the word. */

/** Words whose one English and one Chinese meaning belong to different words of the same spelling: gauq is "to nurse" and 控告. */
const APART = new Set(['gauq'])

const FORM = /^(?:\p{Script=Han}|[⿰-⿿㇯][\p{Script=Han}⿰-⿿㇯]{2,})$/u
const LATIN = /^[a-z]+(?:[ '-][a-z]+)*$/
/** The orthography of 1982 in lower case; other spellings and names stay out. @param {string} word */
export const isWord = word => LATIN.test(word)

/** English label codes that the Chinese edition shows in Chinese. @type {Record<string, string>} */
const LABELS = { dialectal: '方言', dialect: '方言', obsolete: '廢棄', archaic: '古舊', transitive: '及物', intransitive: '不及物', figurative: '比喻', literary: '書面', colloquial: '口語', informal: '非正式', formal: '正式', polite: '敬稱' }

/** The text of an XML dump with its entities undone once, so that the wikitext reads as its writers typed it. @param {string} text */
export const decodeXml = text => text.replace(/&(?:lt|gt|quot|apos|amp);/g, entity => /** @type {Record<string, string>} */ ({ '&lt;': '<', '&gt;': '>', '&quot;': '"', '&apos;': "'", '&amp;': '&' })[entity])

/** One definition line of the Chinese Wiktionary as plain text. @param {string} line */
export function plainDefinition(line) {
  let text = line.replace(/<!--.*?-->|<ref[^>]*\/>|<ref.*?<\/ref>|<[^>]*>/g, '')
    .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1')
  for (let last = ''; last !== text;) {
    last = text
    text = text.replace(/\{\{([^{}]*)\}\}/g, (_, body) => {
      const [name, ...args] = body.split('|').map((/** @type {string} */ part) => part.trim())
      const plain = args.filter((/** @type {string} */ arg) => arg && !/^\w+=/.test(arg))
      if (['lb', 'lbl', 'label'].includes(name)) return `（${plain.slice(1).filter((/** @type {string} */ arg) => arg !== '_').map((/** @type {string} */ arg) => LABELS[arg] ?? arg).join('，')}）`
      if (name === 'zhushi') return `（${plain.at(-1)}）`
      if (['gloss', 'gl', 'q', 'qual', 'qualifier', 'n-g', 'ngd'].includes(name)) return `（${plain.join('，')}）`
      if (['l', 'm', 'w', 'zh-l', 'link'].includes(name)) return plain.at(-1) ?? ''
      return ''
    })
  }
  return text.replace(/==.*$/, '').replace(/^[#\s]+/, '').replace(/'{2,}|&[a-z]+;/g, '').replace(/\s+/g, ' ').replace(/^（）/, '').replace(/） /g, '）').trim()
}

/** The single meanings a gloss lists, without remarks, articles or "to". @param {string} gloss */
export const glossParts = gloss => gloss.toLowerCase().replace(/\([^)]*\)/g, '').split(/[,;]/).map(part => part.trim().replace(/^(?:to|an?|the) |\.$/g, ''))

/** The single words a Chinese meaning lists, in simplified characters, without remarks. @param {string} text */
const chineseParts = text => bothScripts(text).hans.replace(/（[^）]*）|\[[^\]]*\]/g, '').split(/[，、；,;。]/).map(part => part.trim().replace(/的$/, '')).filter(Boolean)

/** The word a page says its character writes, with the meaning stated there.
 * @param {string} line @returns {{ word: string, gloss: string } | null} */
export function chineseForm(line) {
  const found = /\{\{za-sawndip form of\|([^{}]*)\}\}/.exec(line)
  if (!found) return null
  const args = found[1].split('|').map(part => part.trim())
  const named = args.find(arg => /^(?:t|4|gloss)=/.test(arg))?.replace(/^\w+=/, '')
  const plain = args.filter(arg => !/^\w+=/.test(arg))
  return { word: plain[0] ?? '', gloss: plainDefinition(named ?? plain[2] ?? '') }
}

/** @param {string} gloss @returns {{ word: string, gloss: string } | null} */
export function englishForm(gloss) {
  const found = /^Sawndip form of ([^(（]+?)(?: \(“(.+)”\))?\.?$/.exec(gloss)
  return found && { word: found[1], gloss: found[2] ?? '' }
}

/**
 * @param {{ word: string, senses?: { glosses?: string[] }[], forms?: { form?: string, tags?: string[] }[] }[]} english
 * @param {[string, string[]][]} chinese a page title and the lines of its Zhuang section
 * @param {{ head: string, za: string[], zh: string[] }[]} linked senses of English words whose translations list both languages
 * @returns {SawndipWord[]}
 */
export function buildSawndipWords(english, chinese, linked = []) {
  /** @type {Map<string, { en: Set<string>, zh: Set<string>, forms: Set<string>, notes: Map<string, { en: string, zh: string }> }>} */
  const words = new Map()
  /** @param {string} word */
  const at = word => {
    let row = words.get(word)
    if (!row) words.set(word, row = { en: new Set(), zh: new Set(), forms: new Set(), notes: new Map() })
    return row
  }
  /** @param {string} form @param {{ word: string, gloss: string } | null} said @param {'en' | 'zh'} lang */
  const writes = (form, said, lang) => {
    if (!said || !isWord(said.word) || !FORM.test(form)) return
    const row = at(said.word)
    row.forms.add(form)
    if (!said.gloss) return
    const note = row.notes.get(form) ?? { en: '', zh: '' }
    if (!note[lang]) note[lang] = said.gloss
    row.notes.set(form, note)
  }
  for (const entry of english) {
    const glosses = (entry.senses ?? []).map(sense => sense.glosses?.at(-1) ?? '').filter(Boolean)
    if (!isWord(entry.word)) {
      for (const gloss of glosses) writes(entry.word, englishForm(gloss), 'en')
      continue
    }
    const row = at(entry.word)
    for (const gloss of glosses) if (!/ (?:spelling|form) of /.test(gloss)) row.en.add(gloss)
    for (const { form = '', tags } of entry.forms ?? []) if (tags?.includes('Sawndip') && FORM.test(form)) row.forms.add(form)
  }
  for (const [title, lines] of chinese) {
    // The depth of the compound whose nested definitions are being passed over.
    let compound = 0
    for (const line of lines) {
      const depth = /^(#+)[^:*#]/.exec(line)?.[1].length
      if (!depth) continue
      if (compound && depth > compound) continue
      compound = 0
      if (!isWord(title)) { writes(title, chineseForm(line), 'zh'); continue }
      if (/\{\{[^{}|]*(?:form|spelling)[^{}|]* of\|/.test(line)) continue
      const text = plainDefinition(line)
      // A line that opens with a longer word defines that compound.
      const opening = /^[a-z]+(?:'[a-z]+)*/.exec(text)?.[0] ?? ''
      if (opening !== title && opening.includes(title)) { compound = depth; continue }
      // A line without Han characters outside its labels only points to another word.
      if (/\p{Script=Han}/u.test(text.replace(/（[^）]*）/g, ''))) at(title).zh.add(text)
    }
  }
  // The Chinese translations of an English word explain a Zhuang word that means just that word. One English word can
  // stand for several Zhuang ones, as "brother" does for the older and the younger, so the two meanings have to agree.
  const defined = new Set([...words].filter(([, row]) => row.zh.size).map(([word]) => word))
  /** @type {Map<string, Set<string>>} */
  const open = new Map()
  for (const { head, za, zh } of linked) {
    for (const word of za) {
      if (!zh.length || !isWord(word) || defined.has(word)) continue
      const en = words.get(word)?.en
      const covered = [...en ?? []].filter(gloss => glossParts(gloss).includes(head.toLowerCase()))
      if (en?.size ? !covered.length : za.length > 1) continue
      at(word).zh.add(zh.join('，'))
      const rest = open.get(word) ?? new Set(en)
      // Of two senses with the same English word, as the heart of the body and of feeling, either may be meant, so both stay.
      if (covered.length === 1) rest.delete(covered[0])
      open.set(word, rest)
    }
  }
  // The Chinese edition's own definitions are not matched to the English ones. An English meaning counts as covered when
  // each side has just one, or when a translation table or a character's note gives it a Chinese word found in them.
  for (const word of defined) {
    const { en, zh, notes } = at(word)
    if (en.size < 2 && zh.size < 2 && !APART.has(word)) continue
    const said = [...zh].flatMap(chineseParts)
    /** @param {string} text */
    const stated = text => chineseParts(text).some(part => said.includes(part))
    const rest = new Set(en)
    const told = [
      ...linked.filter(row => row.za.includes(word) && row.zh.some(stated)).map(row => [...en].filter(gloss => glossParts(gloss).includes(row.head.toLowerCase()))),
      ...[...notes.values()].filter(note => note.zh && stated(note.zh)).map(note => [...en].filter(gloss => gloss === note.en)),
    ]
    for (const covered of told) if (covered.length === 1) rest.delete(covered[0])
    open.set(word, rest)
  }
  return [...words].map(([word, row]) => {
    const zh = [...row.zh].map(bothScripts)
    return {
      word,
      ...(row.en.size && { en: [...row.en] }),
      ...(zh.length && { zh: zh.map(text => text.hant) }),
      ...(zh.some(text => text.hans !== text.hant) && { hans: zh.map(text => text.hans) }),
      ...(open.get(word)?.size && { rest: [...open.get(word) ?? []] }),
      ...(row.forms.size && { forms: [...row.forms] }),
      ...(row.notes.size && { notes: Object.fromEntries([...row.notes].map(([form, { en, zh: said }]) => {
        const { hant, hans } = bothScripts(said)
        return [form, { en, zh: hant, ...(hans !== hant && { hans }) }]
      })) }),
    }
  }).filter(row => row.en || row.zh || row.forms).sort((a, b) => (a.word < b.word ? -1 : 1))
}
