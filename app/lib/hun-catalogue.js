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
const guangzhou = {
  dialect: '廣州話',
  source: '玄平方〈廣州話的訓讀與本讀（2022.8.12）〉',
  url: 'https://zhuanlan.zhihu.com/p/425580724',
}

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
  // 廣州話 readings from 玄平方〈廣州話的訓讀與本讀（2022.8.12）〉 (edited 2023-01-26).
  // Six rows and one 俗作 note contain U+FFFD replacement characters on Zhihu; those damaged forms are omitted.
  { id: 'gz-75bc-tung3', ...guangzhou, char: '疼', reading: 'tung3', original: '痛', example: '牙疼' },
  { id: 'gz-8feb-bik1', ...guangzhou, char: '迫', reading: 'bik1', original: '逼', example: '壓迫' },
  { id: 'gz-8755-sit6', ...guangzhou, char: '蝕', reading: 'sit6', original: '折', example: '蝕底' },
  { id: 'gz-5b7d-jip6', ...guangzhou, char: '孽', reading: 'jip6', original: '業', example: '孽障' },
  { id: 'gz-51f9-nap1', ...guangzhou, char: '凹', reading: 'nap1、nip1', example: '酒凹' },
  { id: 'gz-6207-ngong6', ...guangzhou, char: '戇', reading: 'ngong6', original: '屸', example: '戇居' },
  { id: 'gz-61a8-ngong6', ...guangzhou, char: '憨', reading: 'ngong6', original: '屸', example: '憨豆先生' },
  { id: 'gz-8482-ding3', ...guangzhou, char: '蒂', reading: 'ding3', original: '椗', example: '慈姑蒂' },
  { id: 'gz-8a02-ding6', ...guangzhou, char: '訂', reading: 'ding6、deng6', original: '定', example: '訂婚' },
  { id: 'gz-8a02-deng1', ...guangzhou, char: '訂', reading: 'deng1', original: '釘', example: '訂書機' },
  { id: 'gz-8210-laai2', ...guangzhou, char: '舐', reading: 'laai2', example: '舐碗舐碟' },
  { id: 'gz-8210-lim2', ...guangzhou, char: '舐', reading: 'lim2/lem2', original: '舔', example: '舐嘴舐利' },
  { id: 'gz-593e-gip6', ...guangzhou, char: '夾', reading: 'gip6/gaap6/gep6', original: '挾', example: '夾腳' },
  { id: 'gz-593e-gip6-2', ...guangzhou, char: '夾', reading: 'gip6', original: '狹', example: '逼夾' },
  { id: 'gz-975a-leng3', ...guangzhou, char: '靚', reading: 'leng3', original: '令（俗作「姈」）', example: '靚女' },
  { id: 'gz-6293-zaa1', ...guangzhou, char: '抓', reading: 'zaa1', original: '摣', example: '抓權' },
  { id: 'gz-71a8-tong3', ...guangzhou, char: '熨', reading: 'tong3', original: '燙', example: '熨斗' },
  { id: 'gz-8638-jaam5', ...guangzhou, char: '蘸', reading: 'jaam5/3、jam5/3', original: '染', example: '蘸豉油' },
  { id: 'gz-6b6a-me2', ...guangzhou, char: '歪', reading: 'me2', original: '乜', example: '借歪' },
  { id: 'gz-659c-ce3', ...guangzhou, char: '斜', reading: 'ce3', original: '笡', example: '斜路' },
  { id: 'gz-8fae-bin1', ...guangzhou, char: '辮', reading: 'bin1', original: '編', example: '擯辮' },
  { id: 'gz-5132-cyu5', ...guangzhou, char: '儲', reading: 'cyu5、cou5', original: '聚', example: '儲水' },
  { id: 'gz-5f59-wui6', ...guangzhou, char: '彙', reading: 'wui6', original: '匯', example: '詞彙' },
  { id: 'gz-5f59-leoi6', ...guangzhou, char: '彙', reading: 'leoi6', original: '類', example: '詞彙' },
  { id: 'gz-65bc-jyu4', ...guangzhou, char: '於', reading: 'jyu4', original: '于', example: '等於' },
  { id: 'gz-6ce1-pok1', ...guangzhou, char: '泡', reading: 'pok1', example: '豆腐泡' },
  { id: 'gz-6493-ngaau1', ...guangzhou, char: '撓', reading: 'ngaau1', original: '⿰足爪', example: '撓痕' },
  { id: 'gz-5c44-hai1', ...guangzhou, char: '屄', reading: 'hai1', original: '膎（又作「閪」「嗨」）', example: '屌屄' },
  { id: 'gz-8ad7-nam2', ...guangzhou, char: '諗', reading: 'nam2', original: '⿰重念', example: '諗頭' },
  { id: 'gz-6413-caai1', ...guangzhou, char: '搓', reading: 'caai1', original: '搋', example: '搓麵粉' },
  { id: 'gz-5b56-maa1', ...guangzhou, char: '孖', reading: 'maa1', example: '孖仔' },
  { id: 'gz-60a0-jau1', ...guangzhou, char: '悠', reading: 'jau1', original: '優', example: '悠閒' },
  { id: 'gz-7121-mou5', ...guangzhou, char: '無', reading: 'mou5', original: '冇（「無有」之合音）', example: '無口齒' },
  { id: 'gz-5435-cou4', ...guangzhou, char: '吵', reading: 'cou4', original: '嘈', example: '吵交' },
  { id: 'gz-4fbf-peng4', ...guangzhou, char: '便', reading: 'peng4', original: '平', example: '大便賣' },
  { id: 'gz-934b-wok6', ...guangzhou, char: '鍋', reading: 'wok6', original: '鑊', example: '大鍋飯' },
  { id: 'gz-6342-am2', ...guangzhou, char: '捂', reading: 'am2', original: '揞', example: '捂心口' },
  { id: 'gz-68f5-po1', ...guangzhou, char: '棵', reading: 'po1', original: '科（俗作「樖」）', example: '一棵樹' },
  { id: 'gz-8ddb-bai1', ...guangzhou, char: '跛', reading: 'bai1', example: '跛腳' },
  { id: 'gz-7638-bai1', ...guangzhou, char: '瘸', reading: 'bai1', example: '瘸仔' },
  { id: 'gz-8396-kwaang2', ...guangzhou, char: '莖', reading: 'kwaang2', original: '梗', example: '菜莖' },
  { id: 'gz-6530-gui6', ...guangzhou, char: '攰', reading: 'gui6', original: '䠩（俗作「癐」）', example: '攰唻唻' },
  { id: 'gz-73a9-waan4', ...guangzhou, char: '玩', reading: 'waan4', original: '頑', example: '玩笑' },
  { id: 'gz-73a9-waan2', ...guangzhou, char: '玩', reading: 'waan2', original: '反', example: '玩泥沙' },
  { id: 'gz-6bfd-jin2', ...guangzhou, char: '毽', reading: 'jin2', original: '燕', example: '踢毽' },
  { id: 'gz-5b24-maa4', ...guangzhou, char: '嬤', reading: 'maa4', original: '媽（俗作「嫲」）', example: '阿嬤' },
  { id: 'gz-50fb-bui6', ...guangzhou, char: '僻', reading: 'bui6', original: '背', example: '僻角' },
  { id: 'gz-55ab-sik6', ...guangzhou, char: '喫', reading: 'sik6', original: '食', example: '小喫' },
  { id: 'gz-9598-zaap6', ...guangzhou, char: '閘', reading: 'zaap6', original: '牐', example: '水閘' },
  { id: 'gz-5c94-caa1', ...guangzhou, char: '岔', reading: 'caa1', original: '叉', example: '岔路' },
  { id: 'gz-9ee0-waat6', ...guangzhou, char: '黠', reading: 'waat6', original: '猾', example: '狡黠' },
  { id: 'gz-901b-gwaang6', ...guangzhou, char: '逛', reading: 'gwaang6/gwaang3/kwaang3/kwaak3', example: '逛街' },
  { id: 'gz-8711-dang6', ...guangzhou, char: '蜑', reading: 'dang6', original: '艇（俗作「艠」）', example: '艇家' },
  { id: 'gz-5234-doek3', ...guangzhou, char: '刴', reading: 'doek3', original: '斲', example: '刴肉' },
  { id: 'gz-71a0-jap1', ...guangzhou, char: '熠', reading: 'jap1', original: '⿱山大', example: '星光熠熠' },
  { id: 'gz-9cf6-jiu2', ...guangzhou, char: '鳶', reading: 'jiu2', original: '鷂', example: '紙鳶' },
]
