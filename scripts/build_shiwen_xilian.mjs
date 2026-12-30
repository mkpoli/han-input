#!/usr/bin/env bun
/**
 * Build per-author fanqie 系聯 (initial & final chains) and 5-pair 混切 analysis
 * (端知, 精莊, 幫非, 從邪, 船禪) from data/shiwen-authors.json using TshetUinh (《廣韻》).
 *
 * Output: data/shiwen-xilian.json
 */
import { readFileSync, writeFileSync } from 'node:fs'
import TshetUinh from 'tshet-uinh'

const LIGHT_LABIAL_RHYMES = new Set(['東', '鍾', '微', '虞', '廢', '文', '元', '陽', '尤', '凡'])
const LABIALS = new Set(['幫', '滂', '並', '明'])
const DUAN = new Set(['端', '透', '定', '泥'])
const ZHI = new Set(['知', '徹', '澄', '娘'])
const JING = new Set(['精', '清', '從', '心', '邪'])
const ZHUANG = new Set(['莊', '初', '崇', '生', '俟'])

export const XILIAN_PAIRS = [
  { id: 'duan-zhi', label: '端知', aLabel: '端組', bLabel: '知組', side: (/** @type {any} */ p) => DUAN.has(p.母) ? 'A' : ZHI.has(p.母) ? 'B' : null },
  { id: 'jing-zhuang', label: '精莊', aLabel: '精組', bLabel: '莊組', side: (/** @type {any} */ p) => JING.has(p.母) ? 'A' : ZHUANG.has(p.母) ? 'B' : null },
  { id: 'bang-fei', label: '幫非', aLabel: '幫組', bLabel: '非組', side: (/** @type {any} */ p) => {
    if (!LABIALS.has(p.母)) return null
    const light = p.等 === '三' && LIGHT_LABIAL_RHYMES.has(p.韻) && !(p.母 === '明' && p.韻 === '尤')
    return light ? 'B' : 'A'
  } },
  { id: 'cong-xie', label: '從邪', aLabel: '從母', bLabel: '邪母', side: (/** @type {any} */ p) => p.母 === '從' ? 'A' : p.母 === '邪' ? 'B' : null },
  { id: 'chuan-chan', label: '船禪', aLabel: '船母', bLabel: '禪母', side: (/** @type {any} */ p) => p.母 === '船' ? 'A' : p.母 === '常' ? 'B' : null },
]

/** @type {Map<string, any[]>} */
const posCache = new Map()
/** @param {string} ch */
function positions(ch) {
  if (!posCache.has(ch)) {
    posCache.set(ch, TshetUinh.資料.query字頭(ch).map(r => r.音韻地位))
  }
  return posCache.get(ch) ?? []
}

/** @param {string} ch @param {(typeof XILIAN_PAIRS)[number]} pair */
function charSide(ch, pair) {
  const ps = positions(ch)
  if (!ps.length) return null
  const sides = new Set(ps.map(pair.side).filter(Boolean))
  if (sides.size !== 1) return null
  if (!ps.every(p => pair.side(p) !== null)) return null
  return /** @type {'A' | 'B'} */ ([...sides][0])
}

/** @param {string} ch */
function posSummary(ch) {
  const ps = positions(ch)
  if (!ps.length) return ''
  return [...new Set(ps.map(p => `${p.母}${p.等}${p.韻}${p.聲}`))].slice(0, 2).join('/')
}

/**
 * Pick the target character (被切字) from lemma `h` for fanqie `u + l`.
 * For multi-character lemmas (e.g. 辟名 + 芳石反, 王札子 + 側乙反), require rhyme+tone
 * (or unique tone) match against `l`; return null if ambiguous rather than misattributing.
 * @param {string} h @param {string} l
 */
function pickTargetChar(h, l) {
  const chars = [...h].filter(c => /\p{Script=Han}/u.test(c))
  if (!chars.length) return null
  if (chars.length === 1) return chars[0]
  const lPos = positions(l)
  if (!lPos.length) return null
  const lRhymeTones = new Set(lPos.map(p => `${p.韻}:${p.聲}`))
  const byRhymeTone = chars.filter(c => positions(c).some(p => lRhymeTones.has(`${p.韻}:${p.聲}`)))
  if (byRhymeTone.length === 1) return byRhymeTone[0]
  const lRhymes = new Set(lPos.map(p => p.韻))
  const byRhyme = chars.filter(c => positions(c).some(p => lRhymes.has(p.韻)))
  if (byRhyme.length === 1) return byRhyme[0]
  const lTones = new Set(lPos.map(p => p.聲))
  const byTone = chars.filter(c => positions(c).some(p => lTones.has(p.聲)))
  if (byTone.length === 1) return byTone[0]
  return null
}

/** Check if the note explicitly states a textual variant (`本作X` / `本亦作X`) that may explain the reading. @param {string} note */
function noteVariant(note) {
  const m = note.match(/(?:本亦作|本作|又作)(\p{Script=Han})/u)
  return m ? m[1] : null
}

/**
 * Build Union-Find connected components for one axis (upper or lower) using only
 * entries where `w` has a single distinct speller in this author (avoids 又音誤聯)
 * and, for initial chains, excluding spellers that are polyphonic across multiple
 * initials in 《廣韻》 (avoids false bridges such as 丁 linking 端 and 知).
 * @param {Array<{ w: string, speller: string }>} pairs
 * @param {boolean} [guardPolyphonicSpeller]
 */
function buildChains(pairs, guardPolyphonicSpeller = false) {
  /** @type {Map<string, Set<string>>} */
  const byW = new Map()
  for (const { w, speller } of pairs) {
    if (!byW.has(w)) byW.set(w, new Set())
    byW.get(w)?.add(speller)
  }
  /** @type {Map<string, string>} */
  const parent = new Map()
  /** @param {string} x @returns {string} */
  const find = x => {
    if (!parent.has(x)) parent.set(x, x)
    const p = parent.get(x)
    if (p === x || p === undefined) return x
    const r = find(p)
    parent.set(x, r)
    return r
  }
  /** @param {string} a @param {string} b */
  const unite = (a, b) => {
    const ra = find(a), rb = find(b)
    if (ra !== rb) parent.set(ra, rb)
  }
  for (const { w, speller } of pairs) {
    if (guardPolyphonicSpeller) {
      const spInitials = new Set(positions(speller).map(p => p.母))
      if (spInitials.size > 1) continue
    }
    find(speller)
    find(w)
    if ((byW.get(w)?.size ?? 0) === 1) unite(speller, w)
  }
  /** @type {Map<string, Set<string>>} */
  const groups = new Map()
  for (const ch of parent.keys()) {
    const r = find(ch)
    if (!groups.has(r)) groups.set(r, new Set())
    groups.get(r)?.add(ch)
  }
  return [...groups.values()].map(s => [...s]).sort((a, b) => b.length - a.length)
}

const raw = JSON.parse(readFileSync(new URL('../data/shiwen-authors.json', import.meta.url), 'utf8'))

const authorsOut = []
for (const author of raw.authors) {
  const fqs = []
  for (const r of author.readings) {
    if (r.k !== 'fq') continue
    const m = r.r.match(/^(\p{Script=Han})(\p{Script=Han})[反切]$/u)
    if (!m) continue
    const w = pickTargetChar(r.h, m[2])
    if (!w) continue
    fqs.push({ c: r.c, v: r.v, h: r.h, w, u: m[1], l: m[2], r: r.r, n: r.n, variant: noteVariant(r.n) })
  }
  if (!fqs.length) continue

  // Exclude textual-variant readings (`本作X`) ONLY when w itself does NOT match u's initial
  // while the variant character X does, and the note does not attribute `本作X` to another author.
  const cleanFqs = fqs.filter(e => {
    if (!e.variant) return true
    const wPos = positions(e.w)
    const vPos = positions(e.variant)
    const uPos = positions(e.u)
    if (!vPos.length || !uPos.length) return true
    const uInitials = new Set(uPos.map(p => p.母))
    // Keep if headword w already shares the speller's initial (e.g. 徐邈 汾水 扶云反 despite 司馬崔本作盆水)
    if (wPos.some(p => uInitials.has(p.母))) return true
    return !vPos.some(p => uInitials.has(p.母))
  })

  const initChains = buildChains(cleanFqs.map(e => ({ w: e.w, speller: e.u })), true)
  const finalChains = buildChains(cleanFqs.map(e => ({ w: e.w, speller: e.l })), false)

  /** @type {Record<string, { directCount: number, chainCount: number, entries: any[], chains: any[] }>} */
  const pairs = {}
  for (const pair of XILIAN_PAIRS) {
    const entries = []
    for (const e of cleanFqs) {
      const ws = charSide(e.w, pair)
      const us = charSide(e.u, pair)
      if ((ws === 'A' && us === 'B') || (ws === 'B' && us === 'A')) {
        entries.push({
          c: e.c, v: e.v, h: e.h, w: e.w, u: e.u, r: e.r, n: e.n,
          wSide: ws === 'A' ? pair.aLabel : pair.bLabel,
          uSide: us === 'A' ? pair.aLabel : pair.bLabel,
          wPos: posSummary(e.w),
          uPos: posSummary(e.u),
        })
      }
    }
    const mixedChains = []
    for (const members of initChains) {
      if (members.length < 2) continue
      const a = members.filter(c => charSide(c, pair) === 'A')
      const b = members.filter(c => charSide(c, pair) === 'B')
      if (a.length && b.length) {
        mixedChains.push({ a, b, size: members.length })
      }
    }
    pairs[pair.id] = {
      directCount: entries.length,
      chainCount: mixedChains.length,
      entries,
      chains: mixedChains,
    }
  }

  authorsOut.push({
    id: author.id,
    name: author.name,
    cat: author.cat,
    fqCount: fqs.length,
    cleanFqCount: cleanFqs.length,
    initClassCount: initChains.filter(g => g.length >= 2).length,
    finalClassCount: finalChains.filter(g => g.length >= 2).length,
    pairs,
  })
}

const output = {
  method: 'Per-author internal 反切系聯 (single-speller 被切字 links only, excluding 本作X textual-variant notes matching 上字) checked against 《廣韻》 (TshetUinh.js) for 端知 / 精莊 / 幫非 / 從邪 / 船禪.',
  pairs: XILIAN_PAIRS.map(({ id, label, aLabel, bLabel }) => ({ id, label, aLabel, bLabel })),
  authors: authorsOut.sort((a, b) => b.fqCount - a.fqCount),
}

const outPath = new URL('../data/shiwen-xilian.json', import.meta.url)
writeFileSync(outPath, JSON.stringify(output, null, 2) + '\n', 'utf8')
console.log(`Wrote ${authorsOut.length} authors to data/shiwen-xilian.json`)
for (const a of output.authors) {
  const flags = XILIAN_PAIRS.map(p => {
    const r = a.pairs[p.id]
    return (r.directCount || r.chainCount) ? `${p.label}:${r.directCount}/${r.chainCount}` : null
  }).filter(Boolean)
  if (flags.length) console.log(`  ${a.name} (${a.cat}, fq=${a.fqCount}, 聲類=${a.initClassCount}, 韻類=${a.finalClassCount}): ${flags.join(', ')}`)
}
