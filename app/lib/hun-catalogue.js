// Classifications and hypotheses have their own citations. The dictionary's 替 and
// 異用字 fields alone establish neither a semantic reading nor an etymology.
const principles = '教育部〈漢字用字原則〉'
const rules = 'https://sutian.moe.edu.tw/zh-hant/piantsip/hanji-iongji-guantsik/'
const chaozhou = {
  char: '人', dialect: '潮州話', original: '侬', source: '潮州母语〈人〉',
  url: 'https://www.mogher.com/%E4%BA%BA',
}
const proposal = 'NGWU YOH · 2026-11-18'
const report = 'https://github.com/mkpoli/han-input/issues/135'

/** @type {import('./hun.js').Reading[]} */
export const catalogue = [
  { id: 'tw-46', reference: '46', char: '人', dialect: '臺灣台語', reading: 'lâng', original: '農、儂', source: principles, url: rules },
  { id: 'chao-nang5', ...chaozhou, reading: 'nang5', example: '男～' },
  { id: 'chao-nang7', ...chaozhou, reading: 'nang7', example: '～爱去伊毋好' },
  {
    id: 'tw-1845', reference: '1845', char: '田', dialect: '臺灣台語', reading: 'tshân',
    original: '塍', source: principles, url: rules, proposed: true,
    proposal: {
      name: 'NGWU YOH · 2026-12-06',
      url: 'https://matrix.to/#/!p6_lnZVhtbE6MQBaiOiuhmjRffza6M-b0s6khTG5Qog/$kStVpQYZ_TO_JD6MHSoheUK8Mm7-PGGKwA4_OKkDrK4',
    },
    example: '莆田 Pô͘-chhân、大田 Tōa-chhân', exampleUrl: 'https://ji.taioan.org/chhoe/?tab=gisu&x=tshan5',
  },
  {
    id: 'tw-11740', reference: '11740', char: '濁', dialect: '臺灣台語', reading: 'lô',
    source: proposal, url: report, proposed: true,
    example: '濁水溪 Lô-tsuí-khe', exampleUrl: 'https://sutian.moe.edu.tw/zh-hant/su/21447/',
  },
  { id: 'tw-13567', reference: '13567', char: '怹', dialect: '臺灣台語', reading: 'in', source: proposal, url: report, proposed: true },
]
