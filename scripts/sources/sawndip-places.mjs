// Which phonetic writes a Zhuang word in which part of the country, judged by hand from readings by place.
// The readings come from ABVD and 漢字音典; the choice of phonetic and place is an inference, since no source
// at hand names the place of these characters.

/**
 * The vernaculars (土語) of 《壯語方言研究》 (1999) that the places belong to, northern ones first.
 * @type {Record<string, { zh: string, hans: string, en: string, north: boolean }>}
 */
export const AREAS = {
  yongbei: { zh: '邕北', hans: '邕北', en: 'Yongbei', north: true }, hongshuihe: { zh: '紅水河', hans: '红水河', en: 'Hongshuihe', north: true }, guibian: { zh: '桂邊', hans: '桂边', en: 'Guibian', north: true },
  lianshan: { zh: '連山', hans: '连山', en: 'Lianshan', north: true }, yongnan: { zh: '邕南', hans: '邕南', en: 'Yongnan', north: false },
  zuojiang: { zh: '左江', hans: '左江', en: 'Zuojiang', north: false }, dejing: { zh: '德靖', hans: '德靖', en: 'Dejing', north: false },
  yanguang: { zh: '硯廣', hans: '砚广', en: 'Yanguang', north: false }, wenma: { zh: '文麻', hans: '文麻', en: 'Wenma', north: false },
}

/** The nineteen Zhuang places of ABVD, by its language number, and Weiya (WEIYA). @type {Record<string, { zh: string, hans: string, en: string, area: string, disputed?: boolean }>} `disputed`: the descriptions differ on the area */
export const PLACES = {
  767: { zh: '武鳴', hans: '武鸣', en: 'Wuming', area: 'yongbei' }, 837: { zh: '貴港', hans: '贵港', en: 'Guigang', area: 'hongshuihe' }, 839: { zh: '來賓', hans: '来宾', en: 'Laibin', area: 'hongshuihe' },
  845: { zh: '上林', hans: '上林', en: 'Shanglin', area: 'hongshuihe' }, 840: { zh: '連山', hans: '连山', en: 'Lianshan', area: 'lianshan' }, 841: { zh: '隆安', hans: '隆安', en: "Long'an", area: 'yongnan' },
  849: { zh: '邕南', hans: '邕南', en: 'Yongnan', area: 'yongnan' }, 835: { zh: '扶綏', hans: '扶绥', en: 'Fusui', area: 'yongnan' }, 844: { zh: '欽州', hans: '钦州', en: 'Qinzhou', area: 'yongnan' },
  846: { zh: '上思', hans: '上思', en: 'Shangsi', area: 'yongnan' }, 850: { zh: '崇左', hans: '崇左', en: 'Chongzuo', area: 'yongnan', disputed: true }, 843: { zh: '寧明', hans: '宁明', en: 'Ningming', area: 'zuojiang' },
  842: { zh: '龍州', hans: '龙州', en: 'Longzhou', area: 'zuojiang' }, 833: { zh: '大新', hans: '大新', en: 'Daxin', area: 'zuojiang' }, 838: { zh: '靖西', hans: '靖西', en: 'Jingxi', area: 'dejing' },
  834: { zh: '德保', hans: '德保', en: 'Debao', area: 'dejing' }, 836: { zh: '廣南', hans: '广南', en: 'Guangnan', area: 'yanguang' }, 848: { zh: '硯山', hans: '砚山', en: 'Yanshan', area: 'yanguang' },
  847: { zh: '文馬', hans: '文马', en: 'Wenma', area: 'wenma' }, weiya: { zh: '未牙', hans: '未牙', en: 'Weiya', area: 'guibian' },
}

/** The Chinese readings shown for a phonetic: of each kind, the first variety of 漢字音典 that has the character. */
export const VARIETIES = /** @type {const} */ ([
  ['pinghua', ['武鳴永共', '隆安', '龍州上龍']],
  ['liujia', ['三江古宜', '三江程村', '三江黃牌']],
  ['mandarin', ['武鳴城廂軍話', '宜山']],
  ['guigang', ['貴港大黃壯語']],
  ['sinoVietnamese', ['越南']],
])

/** @typedef {'initial' | 'vowel' | 'final' | 'tone'} Part */
/**
 * @typedef {{ char: string, forms: string[], off?: Part[], open?: boolean, unsure?: boolean, pinghua?: string, guigang?: boolean }} Choice
 * `off` names the parts of the syllable that do not agree. `open`: other lines cannot be ruled out. `unsure`: undecided.
 * `pinghua` names the variety to quote where the first one hides the feature in question.
 * `guigang` also quotes the Zhuang of Guigang, where its reading of the Chinese character decides.
 * Tone is not counted for a phonetic in m-, n- or l-: in Pinghua these mostly have the even tones, which the Zhuang words here cannot have.
 * @typedef {{ at: string[], by?: Choice[] }} Line `at` lists the initials, or the finals written with a hyphen before them
 * @typedef {{ concept: string, en: string, zh: string, hans: string, take: RegExp, lines: Line[], kun?: string[] }} Sense
 * `kun` lists Chinese characters of the same meaning read as the Zhuang word, which says nothing about the place.
 * `take` picks the syllable of the word out of a cell that also holds other words.
 */

/** @param {string} char @param {string} forms separated by spaces @param {Partial<Choice>} [more] @returns {Choice} */
const by = (char, forms, more) => ({ char, forms: forms.split(' '), ...more })
const open = { open: true }

/** @type {Record<string, Sense[]>} */
export const SENSES = {
  gyaeuj: [{ concept: '24_head', en: 'head', zh: '頭', hans: '头', take: /^(?:(?:kr|kɣ|kj|ɣ|h?l)au|th[uo])\d/, lines: [
    { at: ['kr', 'kɣ', 'kj'], by: [by('九', '九 ⿰首九'), by('久', '⿰首久')] },
    { at: ['l', 'hl'], by: [by('柳', '柳')] },
    { at: ['th'], by: [by('頭', '𮩠 𮛓', { unsure: true })] }], kun: ['首'] }],
  gyaeq: [{ concept: '98_egg', en: 'egg', zh: '蛋', hans: '蛋', take: /ai\d/, lines: [
    { at: ['kr', 'kɣ', 'kj', 'khj', 'kh', 'tɕh'], by: [by('介', '𬿷')] },
    { at: ['s'], by: [by('雖', '𮕊 𰳢', { off: ['vowel', 'tone'] })] }] }],
  byoem: [{ concept: '26_hair', en: 'hair', zh: '頭髮', hans: '头发', take: /^(?:ph?|s)\S*[mnŋ]\d/, lines: [
    { at: ['-m'], by: [by('品', '𭯞 ⿱髟品', { off: ['tone'], pinghua: '隆安' })] },
    { at: ['-n', '-ŋ'], by: [by('賓', '𰚬'), by('本', '𭯓', { off: ['tone'], guigang: true })] }] }],
  rin: [{ concept: '120_stone', en: 'stone', zh: '石頭', hans: '石头', take: /^(?:r|ɣ|hj?|j|th)[iɯəe]:?n/, lines: [
    { at: ['th'], by: [by('吞', '𮀙', { pinghua: '隆安' })] },
    { at: ['r', 'ɣ'], by: [by('林', '碄', open), by('靈', '𮀡', open), by('吝', '𰧄', open)] },
    { at: ['j'], by: [by('因', '䂩', { guigang: true }), by('寅', '𬒞', { off: ['tone'] })] }] }],
  raen: [{ concept: '46_tosee', en: 'to see', zh: '看見', hans: '看见', take: /^(?:r|ɣ|h|j|th)/, lines: [
    { at: ['th'], by: [by('吞', '𰴑', { pinghua: '隆安' })] },
    { at: ['h'], by: [by('欣', '欣 忻')] },
    { at: ['r', 'ɣ'], by: [by('倫', '倫 𬑆', open)] }] }],
  rieng: [{ concept: '105_tail', en: 'tail', zh: '尾巴', hans: '尾巴', take: /^(?:r|ɣ|hj?|th)/, lines: [
    { at: ['r', 'ɣ'], by: [by('良', '𭯢 𭯙', { guigang: true, open: true })] },
    { at: ['h', 'hj'], by: [by('香', '香')] },
    { at: ['th'], by: [by('昌', '𰎅', { off: ['initial'], guigang: true })] }] }],
  da: [{ concept: '45_eye', en: 'eye', zh: '眼睛', hans: '眼睛', take: /^(?:th?|h|ɣ)[ao]\d/, lines: [
    { at: ['t'], by: [by('打', '𰥗', { off: ['tone'] }), by('大', '𭾚', { off: ['tone'] })] },
    { at: ['th'], by: [by('他', '𥅂 他', open)] }] }],
  dai: [{ concept: '75_todiebedead', en: 'to die', zh: '死', hans: '死', take: /^(?:th?|h|ɣ)/, lines: [
    { at: ['t'], by: [by('殆', '殆', { off: ['tone'] })] },
    { at: ['th'], by: [by('胎', '胎', open), by('太', '⿰歹太', { off: ['tone'], open: true }), by('台', '台 𬆗', open)] }] }],
  ga: [{ concept: '4_legfoot', en: 'leg', zh: '腳', hans: '脚', take: /^(?:kh?|h)[ao]\d/, lines: [
    { at: ['k'], by: [by('加', '跏')] },
    { at: ['kh'], by: [by('卡', '𮛑 胩', { off: ['tone'], open: true })] }] }],
  gaj: [{ concept: '74_tokill', en: 'to kill', zh: '殺', hans: '杀', take: /^kh?[ao]\d/, lines: [
    { at: ['k'], by: [by('加', '加', { off: ['tone'] })] },
    { at: ['kh'], by: [by('卡', '𭪍 𭃑', open), by('架', '𭃼', { unsure: true })] }] }],
  byaij: [{ concept: '5_towalk', en: 'to walk', zh: '走', hans: '走', take: /^(?:ph?|s)[lrɣj]?(?:a:i|ɒ)\d/, lines: [
    { at: ['pr', 'pɣ', 'pj', 'pl'], by: [by('拜', '𨃅 ⿺走拜', { off: ['tone'] })] },
    { at: ['ph', 'phj', 'phl'], by: [by('派', '𬦱 派', { off: ['tone'], open: true })] }] }],
  nding: [{ concept: '149_red', en: 'red', zh: '紅', hans: '红', take: /^[dnl]\S*[12]/, lines: [
    { at: ['d'], by: [by('丁', '𮤫 𧹙', { guigang: true })] },
    { at: ['n'], by: [by('寧', '𰌥', open)] },
    { at: ['l'], by: [by('令', '炩 𫠂', open), by('凌', '𤊥 凌', open)] }] }],
  ndaeng: [{ concept: '27_nose', en: 'nose', zh: '鼻子', hans: '鼻子', take: /^ʔ?[dnl]/, lines: [
    { at: ['d'], by: [by('登', '𮮸 登')] },
    { at: ['n', 'ʔn'], by: [by('能', '⿰鼻能', open)] },
    { at: ['l'], by: [by('侖', '⿰鼻侖', { off: ['final'] })] }] }],
  ndoeng: [{ concept: '127_woodsforest', en: 'forest', zh: '樹林', hans: '树林', take: /^[dn]/, lines: [
    { at: ['d'], by: [by('東', '崬 崠', { guigang: true })] },
    { at: ['n'], by: [by('農', '𮅎 檂 辳', { guigang: true, open: true })] },
    { at: ['l'], by: [by('龍', '茏', { unsure: true })] }] }],
  mbin: [{ concept: '101_tofly', en: 'to fly', zh: '飛', hans: '飞', take: /^[bmp]/, lines: [
    { at: ['b', 'p'], by: [by('賓', '䎙'), by('兵', '⿰兵飞')] },
    { at: ['m'], by: [by('民', '𬼢', open), by('敏', '⿺乙敏', open)] }] }],
  mbaq: [{ concept: '19_shoulder', en: 'shoulder', zh: '肩', hans: '肩', take: /^[bmp][ao]\d/, lines: [
    { at: ['b', 'p'], by: [by('罷', '⿰肩罢'), by('巴', '𭨼', { off: ['tone'] })] },
    { at: ['m'], by: [by('馬', '𦟐', open), by('麻', '𦟟', open)] }] }],
  ndwen: [{ concept: '129_moon', en: 'moon', zh: '月亮', hans: '月亮', take: /^(?:ml?|[bdnl])\S*n1/, lines: [
    { at: ['d'], by: [by('吞', '𬚻'), by('電', '𰗅', { off: ['tone'] })] },
    { at: ['n'], by: [by('年', '脌', open)] },
    { at: ['b'], by: [by('班', '𪱟')] }] }],
  ndok: [
    { concept: '116_flower', en: 'flower', zh: '花', hans: '花', take: /^(?:ʔj|bj?|d)/, lines: [
      { at: ['b', 'bj'], by: [by('卜', '𫇥')] }] },
    { concept: '15_bone', en: 'bone', zh: '骨', hans: '骨', take: /^[dnlm]/, lines: [
      { at: ['l'], by: [by('六', '⿰骨六', open), by('樂', '⿰骨乐', open)] }] }],
  nyaen: [{ concept: '69_tohunt', en: 'wild animal', zh: '野獸', hans: '野兽', take: /^(?:ȵ|j)\S*n1/, lines: [
    { at: ['ȵ'], by: [by('忍', '𭸑', { guigang: true, open: true })] },
    { at: ['j'], by: [by('因', '𤝱', { guigang: true, open: true }), by('印', '⿰犭印', { off: ['tone'], guigang: true })] }] }],
  nyib: [{ concept: '67_tosew', en: 'to sew', zh: '縫', hans: '缝', take: /^(?:ȵ|j)/, lines: [
    { at: ['ȵ'], by: [by('入', '𰫗', { guigang: true, open: true }), by('聶', '䌰', { off: ['initial'], open: true })] }] }],
  nyungz: [{ concept: '109_mosquito', en: 'mosquito', zh: '蚊子', hans: '蚊子', take: /^(?:ȵ|j)\S*ŋ2/, lines: [
    { at: ['j'], by: [by('榮', '蝾', open), by('容', '𬠣', { guigang: true, open: true }), by('勇', '𧍛', { off: ['tone'], open: true })] }] }],
  nywj: [{ concept: '118_grass', en: 'grass', zh: '草', hans: '草', take: /^(?:ȵ|j|ŋ)/, lines: [] }],
}

/**
 * The same word in the two neighbouring scripts, by its ABVD meaning: the Bouyei spelling that answers to the reading
 * ABVD gives for Wangmo, and the numbers of the entries in the Tày Nôm dictionary, chosen by their definitions.
 * The Bouyei table gives no meanings, so its characters may include some that write a word of the same sound.
 * @type {Record<string, { bouyei?: string, tay?: number[] }>}
 */
export const KIN = {
  '24_head': { bouyei: 'jauc', tay: [2369, 2371] }, '98_egg': { bouyei: 'jais', tay: [2707] }, '26_hair': { tay: [1812] },
  '120_stone': { tay: [2345] }, '46_tosee': { tay: [830, 831, 2311] }, '45_eye': { bouyei: 'dal', tay: [2274, 2275] },
  '75_todiebedead': { bouyei: 'daail', tay: [2281, 2282] }, '4_legfoot': { bouyei: 'gal', tay: [965] },
  '74_tokill': { bouyei: 'gac', tay: [967] }, '5_towalk': { tay: [1802] }, '149_red': { bouyei: 'ndingl', tay: [568] },
  '27_nose': { tay: [561] }, '127_woodsforest': { bouyei: 'ndongl', tay: [611, 612] }, '101_tofly': { bouyei: 'mbinl', tay: [74] },
  '19_shoulder': { bouyei: 'mbas' }, '129_moon': { bouyei: 'ndianl' }, '116_flower': { tay: [98] }, '15_bone': { tay: [618, 619] },
  '67_tosew': { bouyei: 'nyib' }, '109_mosquito': { tay: [1657] }, '118_grass': { tay: [1619] },
}

const VOWEL = /[aeiouyɯəɔøœɤɛɒɐ]/

const TONES = /** @type {Record<string, string>} */ ({ s: '\u0301', f: '\u0300', r: '\u0309', x: '\u0303', j: '\u0323' })
/** Quốc ngữ from the keystrokes in which 漢字音典 stores it, such as "phaamr". @param {string} keys */
export function quocNgu(keys) {
  const [, body, tone] = /** @type {RegExpExecArray} */ (/^(.*?)([sfrxj]?)$/.exec(keys))
  const text = body.replace(/dd/g, 'đ').replace(/uwow/g, 'ươ').replace(/([aeo])\1/g, (_, vowel) => ({ a: 'â', e: 'ê', o: 'ô' })[/** @type {'a'} */ (vowel)]).replace(/aw/g, 'ă').replace(/ow/g, 'ơ').replace(/uw/g, 'ư')
  if (!tone) return text
  const start = /^(?:gi(?=[aăâeêoôơuưy])|qu)/.exec(text)?.[0].length ?? 0
  const vowels = /[aăâeêioôơuưy]+/.exec(text.slice(start))
  if (!vowels) return text
  const nucleus = vowels[0], from = start + vowels.index, marked = nucleus.search(/[ăâêôơ]/)
  const closed = from + nucleus.length < text.length
  const at = from + (nucleus.includes('ươ') ? nucleus.indexOf('ơ') : marked >= 0 ? marked : nucleus.length === 1 ? 0 : closed || nucleus.length > 2 || /^(?:oa|oe|uy)$/.test(nucleus) ? 1 : 0)
  return `${text.slice(0, at + 1)}${TONES[tone]}${text.slice(at + 1)}`.normalize('NFC')
}

/** The consonants before the vowel. @param {string} form */
export const initialOf = form => form.slice(0, Math.max(form.normalize('NFD').search(VOWEL), 0))
/** The consonant after the vowel, with a hyphen. @param {string} form */
const finalOf = form => `-${/([^aeiouyɯəɔøœɤɛɒɐ:~\d]*)\d/.exec(form)?.[1] ?? ''}`

/** @param {string} form as ABVD writes it: ":" for length, and ' after a tone number @returns {string} */
const spelled = form => form.replace(/[.]/g, '').replace(/:/g, 'ː').replace(/~/g, '̃').replace(/'/g, '′')

/**
 * @typedef {{ char: string, forms: string[], said: [kind: string, variety: string, reading: string][], off?: Part[], open?: boolean, unsure?: boolean }} PlacedPhonetic
 * @typedef {{ at: string[], readings: [form: string, places: string[]][], by: PlacedPhonetic[] }} PlacedLine
 * @typedef {{ word: string, en: string, zh: string, hans: string, lines: PlacedLine[], kun?: string[], pages?: Record<string, number>, bouyei?: { word: string, said: string[], forms: string[] }, tay?: { word: string, entries: [form: string, url: string][] }[], caoBang?: string[], caoLan?: [said: string, page: number], langSon?: [said: string, page: number], giay?: [said: string, page: number], jinlong?: [said: string, page: number], haLang?: [said: string, page: number] }} PlacedSense `caoBang` has the Tày readings of Cao Bằng
 */

/**
 * Cao Lan (Kim Phú, Yên Sơn, Tuyên Quang) and Giáy (Lào Cai) readings as printed, with the page:
 * Gregerson and Edmondson, "Some puzzles in Cao Lan", 1998. Two-figure numbers are pitches, single ones tone classes.
 * "Leg" and "bone" come from figures without tones. Cao Lan va² "flower" is another word and is left out.
 * @type {Record<string, Pick<PlacedSense, 'caoLan' | 'giay'>>}
 */
const VIETNAM = {
  '45_eye': { caoLan: ['tha42', 154] }, '75_todiebedead': { caoLan: ['tha:i42', 154] }, '19_shoulder': { caoLan: ['ʔba42', 154] },
  '4_legfoot': { caoLan: ['ha', 155] }, '15_bone': { caoLan: ['ʔdok', 156] },
  '105_tail': { caoLan: ['thuŋ1', 159], giay: ['ðɯŋ1', 159] }, '120_stone': { caoLan: ['thən1', 159], giay: ['ðin1', 159] },
  '74_tokill': { caoLan: ['ka3', 160], giay: ['ka3', 160] }, '5_towalk': { caoLan: ['pəəi3', 160], giay: ['pjaai3', 160] },
  '116_flower': { giay: ['ʔdok9 va2', 161] },
}

/**
 * The Tày of Jinlong (金龍, 龍州, whose speakers call themselves 布傣) and of Hạ Lang (下琅, Cao Bằng) as printed, with the page:
 * 李勝蘭, 〈廣西壯語金龍岱話與越南下琅岱語語音比較研究〉, 《百色學院學報》 35.6, 2022, 51–59. The numbers are pitches.
 * "Egg" is the first syllable of ɬai55kai35 "hen's egg", kai being the hen. Hạ Lang ʔbɯ:n55 (57) is glossed 月, moon or month, and is left out.
 * @type {Record<string, Pick<PlacedSense, 'jinlong' | 'haLang'>>}
 */
const DAI = {
  '24_head': { haLang: ['ʔbau24', 56] }, '98_egg': { jinlong: ['ɬai55', 54] }, '105_tail': { haLang: ['tha:ŋ53', 56] },
  '75_todiebedead': { jinlong: ['ha:i53', 52], haLang: ['ha:i53', 55] }, '4_legfoot': { jinlong: ['kha53', 52], haLang: ['kha53', 55] },
  '74_tokill': { jinlong: ['kha24', 54], haLang: ['kha24', 57] }, '149_red': { jinlong: ['ʔdɛŋ53', 53], haLang: ['ʔdɛ:ŋ53', 56] },
  '127_woodsforest': { haLang: ['ʔdoŋ55 mai21', 57] }, '101_tofly': { jinlong: ['ʔbin53', 52] },
  '116_flower': { jinlong: ['jo:k33', 52], haLang: ['jo:k35', 55] }, '15_bone': { haLang: ['ʔduk55', 57] },
  '67_tosew': { jinlong: ['ȵap11', 59] }, '109_mosquito': { jinlong: ['ȵuŋ31', 52], haLang: ['ȵuŋ21', 55] }, '118_grass': { jinlong: ['ȵa24', 52], haLang: ['ȵa24', 55] },
}

/**
 * The Nùng of Lạng Sơn (諒山, Nùng Cháo) as printed, with the page: 《越南岱儂語與中國壯語南部方言語音比較研究》, master's thesis
 * under 韋樹關, author and year unknown, after 蒲春春, 《越南諒山儂語參考語法》, 2011. Two-figure numbers are pitches, single ones tone
 * classes (44 is class 1, 31 class 2, 35 classes 5 and 7). It writes b, d for ʔb, ʔd (11). bɯ:n44 (12) is glossed 月, moon or month, and is left out,
 * as is pai1 (62), another word for "to walk".
 * @type {Record<string, Pick<PlacedSense, 'langSon'>>}
 */
const NUNG = {
  '26_hair': { langSon: ['phjum1', 62] }, '46_tosee': { langSon: ['han44', 12] }, '45_eye': { langSon: ['tha1', 62] },
  '75_todiebedead': { langSon: ['tha:i1', 62] }, '4_legfoot': { langSon: ['kha1', 49] }, '27_nose': { langSon: ['daŋ1', 50] },
  '101_tofly': { langSon: ['bin1', 49] }, '19_shoulder': { langSon: ['ba5', 49] }, '116_flower': { langSon: ['bjok35', 11] },
  '109_mosquito': { langSon: ['ȵuŋ31', 11] }, '118_grass': { langSon: ['ȵa3', 52] },
}

/**
 * The Zhuang of Weiya (未牙, 八達, 壩美, in the north of 廣南) as printed, with the page: 王玉周, 《壯語桂邊土語未牙話語音研究》, master's thesis, 2022.
 * Single numbers are tone classes; "head" and "wild animal" come from the word list, which has pitches (24 is class 1, 22 classes 3 and 4).
 * va1 "flower" (92) and nɛŋ2 "mosquito" (57) are other words and are left out.
 * @type {Record<string, [said: string, page: number]>}
 */
const WEIYA = {
  '24_head': ['tɕau22', 144], '98_egg': ['ʨai5', 51], '26_hair': ['pji:m1', 21], '120_stone': ['ðim1', 24], '46_tosee': ['ðan1', 24], '105_tail': ['ðɯ:ŋ1', 24],
  '45_eye': ['ta1', 41], '75_todiebedead': ['ta:i1', 41], '4_legfoot': ['ka1', 48], '74_tokill': ['ka3', 48], '5_towalk': ['pja:i3', 21], '149_red': ['diŋ1', 57],
  '27_nose': ['daŋ1', 36], '127_woodsforest': ['dɔŋ1', 67], '101_tofly': ['bin1', 22], '19_shoulder': ['ba5', 27], '129_moon': ['dɯ:n1', 33], '15_bone': ['doʔ7', 22],
  '69_tohunt': ['ȵɛn24', 131], '67_tosew': ['ȵip8', 45], '118_grass': ['ȵa1', 45],
}

/** Concepts for which the word list of Cao Bằng (689) has another word than the Tày dictionary: ciem³, ciew³ beside hăn, pəj¹ beside phiải. */
const OTHER_WORD = ['46_tosee', '5_towalk']

/**
 * @param {{ Language_ID: string, Parameter_ID: string, Form: string }[]} abvd
 * @param {(char: string, variety: string) => string | undefined} read
 * @param {[key: string, form: string][]} bouyei spellings with a running number after a point
 * @param {{ id: number, chars: string, reading: string, url: string }[]} tay
 * @returns {PlacedSense[]}
 */
export function buildSawndipPlaces(abvd, read, bouyei, tay) {
  /** @param {Choice} choice @returns {PlacedPhonetic} */
  const placed = ({ char, forms, pinghua, guigang, ...rest }) => ({
    char, forms,
    said: VARIETIES.filter(([kind]) => kind !== 'guigang' || guigang).flatMap(([kind, varieties]) => {
      const variety = (kind === 'pinghua' && pinghua ? [pinghua] : varieties).find(name => read(char, name))
      return variety ? [/** @type {[string, string, string]} */ ([kind, variety, /** @type {string} */ (read(char, variety))])] : []
    }),
    ...rest,
  })
  /** @param {string} concept @returns {Pick<PlacedSense, 'bouyei' | 'tay' | 'caoBang'>} */
  const kin = concept => {
    const { bouyei: word, tay: ids = [] } = KIN[concept] ?? {}
    const forms = bouyei.filter(([key]) => key.replace(/\.\d+$/, '') === word).map(([, form]) => form)
    const said = abvd.filter(row => row.Language_ID === '731' && row.Parameter_ID === concept).map(row => spelled(row.Form))
    const entries = tay.filter(item => ids.includes(item.id))
    const caoBang = OTHER_WORD.includes(concept) ? [] : [...new Set(abvd.filter(row => row.Language_ID === '689' && row.Parameter_ID === concept).map(row => spelled(row.Form)))]
    return {
      ...(word && forms.length ? { bouyei: { word, said, forms } } : {}),
      ...(entries.length ? { tay: [...new Set(entries.map(item => item.reading.toLowerCase()))].map(reading => ({
        word: reading, entries: entries.filter(item => item.reading.toLowerCase() === reading).map(item => /** @type {[string, string]} */ ([item.chars, item.url])),
      })), ...(caoBang.length ? { caoBang } : {}) } : {}),
    }
  }
  return Object.entries(SENSES).flatMap(([word, senses]) => senses.map(({ concept, take, lines, ...gloss }) => {
    /** @type {{ at: string[], choices: Choice[], forms: Map<string, Set<string>> }[]} */
    const out = lines.map(line => ({ at: [...line.at], choices: line.by ?? [], forms: new Map() }))
    for (const place of Object.keys(PLACES)) {
      const said = new Set(place === 'weiya' ? WEIYA[concept]?.slice(0, 1).map(String)
        : abvd.filter(row => row.Language_ID === place && row.Parameter_ID === concept).flatMap(row => row.Form.split(' ')).filter(form => take.test(form)))
      for (const form of said) {
        const onset = initialOf(form), coda = finalOf(form)
        let line = out.find(item => item.at.includes(onset) || item.at.includes(coda))
        if (!line) out.push(line = { at: [onset], choices: [], forms: new Map() })
        const shown = spelled(form)
        line.forms.set(shown, (line.forms.get(shown) ?? new Set()).add(place))
      }
    }
    return {
      word, ...gloss,
      lines: out.map(({ at, choices, forms }) => ({
        at: at.filter(key => key.startsWith('-') || [...forms.keys()].some(form => initialOf(form) === key) || !forms.size),
        readings: [...forms].map(([form, places]) => /** @type {[string, string[]]} */ ([form, [...places]])).sort((a, b) => b[1].length - a[1].length),
        by: choices.map(placed),
      })),
      ...(WEIYA[concept] ? { pages: { weiya: WEIYA[concept][1] } } : {}),
      ...kin(concept),
      ...Object.fromEntries(Object.entries({ ...VIETNAM[concept], ...DAI[concept], ...NUNG[concept] }).map(([key, [said, page]]) => [key, [spelled(said), page]])),
    }
  }))
}
