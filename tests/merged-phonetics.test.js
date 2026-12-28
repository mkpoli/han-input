import { afterEach, expect, test } from 'bun:test'
import { applyRules, currentMerges, editorialSources, mergedPhonetics, seriesHead, setCommunityRules } from '../app/lib/merged-phonetics.js'
import { curatedRoles } from '../app/lib/curated-roles.js'
import { deriveShinjitaiPhonetics, deriveSimplifiedPhonetics } from '../scripts/build_simplified_phonetics.mjs'

afterEach(() => setCommunityRules([]))

const rule = (part, head, merge = true) => ({part, head, merge, source:'fixture'})

test('community decisions add merges and keep editorial pairs apart', () => {
  setCommunityRules([rule('罗','羅'), rule('𪜀','羅',false)])
  expect(seriesHead('罗')).toBe('羅')
  expect(seriesHead('𪜀')).toBe('𪜀')
  expect(seriesHead('𱺵')).toBe('羅')
  expect(currentMerges().size).toBe(mergedPhonetics.size)
})

test('simplified phonetic components merge into their Unihan traditional head by default', () => {
  expect(seriesHead('车')).toBe('車')
  expect(seriesHead('见')).toBe('見')
  expect(seriesHead('门')).toBe('門')
  // Independent characters that list themselves as a traditional variant stay separate.
  expect(seriesHead('云')).toBe('云')
  expect(seriesHead('干')).toBe('干')
  expect(seriesHead('里')).toBe('里')
  // A community keep-apart decision can override an automatic simplified merge.
  setCommunityRules([rule('车','車',false)])
  expect(seriesHead('车')).toBe('车')
})

test('Japanese shinjitai phonetic components merge into their traditional head while Big5 homographs stay separate', () => {
  expect(seriesHead('広')).toBe('廣')
  expect(seriesHead('気')).toBe('氣')
  expect(seriesHead('竜')).toBe('龍')
  expect(seriesHead('楽')).toBe('樂')
  expect(seriesHead('会')).toBe('會')
  // Additional shinjitai pairs sourced from han-variants (beyond OpenCC jp→t).
  expect(seriesHead('内')).toBe('內')
  expect(seriesHead('呉')).toBe('吳')
  expect(seriesHead('舎')).toBe('舍')
  expect(seriesHead('册')).toBe('冊')
  expect(seriesHead('着')).toBe('著')
  // Independent Big5 characters repurposed in Japanese stay separate.
  expect(seriesHead('欠')).toBe('欠')
  expect(seriesHead('予')).toBe('予')
  expect(seriesHead('芸')).toBe('芸')
  expect(seriesHead('糸')).toBe('糸')
  expect(seriesHead('豊')).toBe('豊')
  // A community keep-apart decision can override an automatic shinjitai merge.
  setCommunityRules([rule('内','內',false)])
  expect(seriesHead('内')).toBe('内')
})

test('deriveShinjitaiPhonetics excludes Big5, compatibility, non-Big5 heads, and already-covered forms', async () => {
  const parts = new Set(['広','廣','内','內','欠','缺','刃','刃','来','來','敍','叙'])
  const big5 = new Set(['欠','缺','廣','內','刃','來'])
  const targetsFor = (/** @type {string} */ c) => ({'広':['廣'],'内':['內'],'欠':['缺'],'刃':['刃'],'来':['來'],'敍':['叙']}[c] ?? [])
  expect(await deriveShinjitaiPhonetics(parts, big5, targetsFor, new Set(['来']))).toEqual([['内', '內'], ['広', '廣']])
})

test('deriveSimplifiedPhonetics excludes self-standing forms and ambiguous multi-head forms', () => {
  const parts = new Set(['车','車','云','雲','发','發','为','為','爲','巩'])
  const kTrad = new Map([
    ['车', 'U+8ECA'],
    ['云', 'U+4E91 U+96F2'],
    ['发', 'U+767C U+9AEE'],
    ['为', 'U+70BA U+7232'],
    ['巩', 'U+978F'],
  ])
  expect(deriveSimplifiedPhonetics(parts, kTrad)).toEqual([
    ['发', '發'],
    ['车', '車'],
  ])
})

test('a later decision on a pair wins', () => {
  expect(applyRules([rule('罗','羅'), rule('罗','羅',false)]).has('罗')).toBe(false)
  expect(applyRules([rule('罗','羅',false), rule('罗','羅')]).get('罗')).toBe('羅')
})

test('a merged head that is itself merged resolves to the final head', () => {
  setCommunityRules([rule('閅','门')])
  expect(seriesHead('閅')).toBe('門')
})

test('a merge that would close a loop is set aside, so every member keeps one head', () => {
  setCommunityRules([rule('甲','乙'), rule('乙','甲')])
  expect([seriesHead('甲'), seriesHead('乙')]).toEqual(['乙','乙'])
  setCommunityRules([rule('甲','乙'), rule('乙','丙'), rule('丙','乙')])
  expect(['甲','乙','丙'].map(seriesHead)).toEqual(['丙','丙','丙'])
  setCommunityRules([rule('羅','𪜀')])
  expect(['𪜀','𱺵','羅'].map(seriesHead)).toEqual(['羅','羅','羅'])
  setCommunityRules([rule('𪜀','羅',false), rule('羅','𪜀')])
  expect(['𪜀','𱺵','羅'].map(seriesHead)).toEqual(['𪜀','𪜀','𪜀'])
  setCommunityRules([rule('甲','乙'), rule('乙','丙'), rule('乙','甲')])
  expect(new Set(['甲','乙','丙'].map(seriesHead)).size).toBe(1)
  setCommunityRules([rule('羅','𪜀'), rule('𪜀','羅',false)])
  expect(['𪜀','𱺵','羅'].map(seriesHead)).toEqual(['𪜀','𪜀','𪜀'])
  setCommunityRules([])
})

test('variant forms join the series the 集韻聲系 heads with the other form', () => {
  for (const [part, head] of ['匀勻','啇啻','术朮','户戶','𠔉𢍏','旉尃','臱𦤝','間閒','臯皋','𪏯黎','𫝹念','𢦏𢦒','𠩵厤',
    '𤇾熒','豙𧱏','亏于','亐于','𣪊㱿','𤰇𤰈','𠳋𨺫','𡱒𡱂','亨亯','覀襾','冫仌','於烏','昬昏','𢑚申','尔尒','龹𢍏'].map(pair => [...pair])) {
    expect(seriesHead(part)).toBe(head)
    expect(editorialSources.get(part)).toContain('集韻聲系')
  }
  // 户 abbreviates 盧 in these, so the 戶 series leaves them out.
  const curated = new Map(curatedRoles.map(([char, , phonetic]) => [char, phonetic]))
  for (const char of ['芦','驴','馿']) expect(curated.get(char)).toBe('盧')
  // A simplified form follows its traditional form to the same head.
  expect(seriesHead('间')).toBe('閒')
  // 尔 and 龹 replace other phonetics in these, so the 尒 and 𢍏 series leave them out.
  for (const [char, head] of ['珎㐱','䟢㐱','𥅘㐱','誊朕','鲞養'].map(pair => [...pair])) expect(curated.get(char)).toBe(head)
  // Forms that are also phonetics in their own right stay separate.
  for (const part of ['谷','舌','乚','刂','虫','少','叉','㠯','爾','累','㔾']) expect(seriesHead(part)).toBe(part)
  setCommunityRules([rule('术','朮',false)])
  expect(seriesHead('术')).toBe('术')
})

test('characters whose shape hides the 說文 phonetic are filed under that phonetic', () => {
  const curated = new Map(curatedRoles.map(([char, , phonetic]) => [char, phonetic]))
  for (const [head, chars] of [['𠂤','追歸'],['㕚','蚤'],['𧮫','卻綌𢂲'],['萈','寬寛宽'],['小','肖'],['蟲','融赨痋'],['𠯑','活刮括适髺佸姡鴰鸹'],['尒','爾'],['乙','軋轧'],['爾','迩祢玺狝']])
    for (const char of chars) expect(curated.get(char)).toBe(head)
  // 《說文解字》 gives 銛 as 舌聲.
  expect(curated.has('銛')).toBe(false)
})

test('each editorial pair cites its source', () => {
  expect([...mergedPhonetics.keys()].every(part => /^(NGWU YOH|han-variants)/.test(editorialSources.get(part) ?? ''))).toBe(true)
  expect(seriesHead('𡆫')).toBe('圍')
  expect(seriesHead('𤰞')).toBe('卑')
  expect(editorialSources.get('𤰞')).toMatch(/2026-12-22$/)
  expect(seriesHead('𥝢')).toBe('利')
  expect(editorialSources.get('𥝢')).toMatch(/2026-12-23$/)
  expect(editorialSources.get('対')).toMatch(/2026-12-19$/)
  expect(editorialSources.get('𪟽')).toMatch(/2026-12-18$/)
  expect(editorialSources.get('车')).toMatch(/Unihan 18\.0\.0 kTraditionalVariant$/)
  expect(editorialSources.get('広')).toMatch(/han-variants shinjitai \(excluding Big5\)$/)
})
