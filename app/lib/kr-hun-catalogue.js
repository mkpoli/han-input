// Verified historical Korean and regional Korean dialect kun-readings (#742, #839).
// Separated from /hun so Korean toponymic & historical kun-readings live on their own /kr-hun page under 地域.

/** @type {import('./hun.js').Reading[]} */
export const krHunCatalogue = [
  // 高麗語（借字・方言）
  { id: 'kr-goryeo-8c93', char: '貓', dialect: '高麗語（借字・方言）', reading: '高伊', example: '高伊部曲', gloss: '方言貓也（後演變為中世괴、現代고양이）', source: '《高麗史》卷57〈地理志〉' },
  { id: 'kr-goryeo-5927', char: '大', dialect: '高麗語（借字・方言）', reading: '韓', example: '韓州', gloss: '古地名大稱한系（對照《新增東國輿地勝覽》卷9「大，方言與漢・韓・干同音義」）', source: '《高麗史》〈地理志〉；《新增東國輿地勝覽》卷9' },
  // 朝鮮中世語（15–16世紀）
  { id: 'kr-mid-5c71', char: '山', dialect: '朝鮮中世語', reading: '뫼', example: '城山 잣뫼', source: '《龍飛御天歌》（1447）；《訓蒙字會》（1527）' },
  { id: 'kr-mid-57ce', char: '城', dialect: '朝鮮中世語', reading: '잣', example: '城山 잣뫼・奚關城 ᄒᆑᆫ찻', source: '《龍飛御天歌》（1447）；《訓蒙字會》（1527）' },
  { id: 'kr-mid-5cf4', char: '峴', dialect: '朝鮮中世語', reading: '고개／재', example: '牛峴 쇼재・鐵峴 쇠재・泥峴 ᄒᆞᆰ고개', source: '《龍飛御天歌》（1447）；《訓蒙字會》（1527）' },
  { id: 'kr-mid-6c34', char: '水', dialect: '朝鮮中世語', reading: '믈', source: '《龍飛御天歌》（1447）第2章；《訓蒙字會》（1527）' },
  { id: 'kr-mid-5ddd', char: '川', dialect: '朝鮮中世語', reading: '내', source: '《龍飛御天歌》（1447）第2章；《訓蒙字會》（1527）' },
  { id: 'kr-mid-6d77', char: '海', dialect: '朝鮮中世語', reading: '바ᄅᆞᆯ／바다', source: '《龍飛御天歌》（1447）第2、20章；《訓蒙字會》（1527）' },
  { id: 'kr-mid-6d66', char: '浦', dialect: '朝鮮中世語', reading: '개', example: '石浦 돌개・合浦 합개・圉仍浦 이ᅀᅵᇰ개', source: '《龍飛御天歌》（1447）' },
  { id: 'kr-mid-6d25', char: '津', dialect: '朝鮮中世語', reading: 'ᄂᆞᄅᆞ', example: '麻屯津 머툰ᄂᆞᄅᆞ', source: '《龍飛御天歌》（1447）' },
  { id: 'kr-mid-7058', char: '灘', dialect: '朝鮮中世語', reading: '여흘', example: '歧灘 가린여흘', source: '《龍飛御天歌》（1447）' },
  { id: 'kr-mid-5cf6', char: '島', dialect: '朝鮮中世語', reading: '셤', example: '赤島 블근셤・威化島 울헤셤', source: '《龍飛御天歌》（1447）；《訓蒙字會》（1527）' },
  { id: 'kr-mid-77f3', char: '石', dialect: '朝鮮中世語', reading: '돌', example: '石浦 돌개', source: '《龍飛御天歌》（1447）；《訓蒙字會》（1527）' },
  { id: 'kr-mid-5dd6', char: '巖', dialect: '朝鮮中世語', reading: '바회', example: '巖房 바횟바ᇰ', source: '《龍飛御天歌》（1447）；《訓蒙字會》（1527）' },
  { id: 'kr-mid-6d1e', char: '洞', dialect: '朝鮮中世語', reading: '골', example: '加莫洞 가막골・滓甓洞 ᄌᆡᄫᅧᆨ골', source: '《龍飛御天歌》（1447）；《訓蒙字會》（1527）' },
  { id: 'kr-mid-4e32', char: '串', dialect: '朝鮮中世語', reading: '곶', example: '登山串 두ᇰ산곶・晴林串 암림곶', source: '《龍飛御天歌》（1447）' },
  { id: 'kr-mid-9435', char: '鐵', dialect: '朝鮮中世語', reading: '쇠', example: '鐵峴 쇠재', source: '《龍飛御天歌》（1447）；《訓蒙字會》（1527）' },
  { id: 'kr-mid-6ce5', char: '泥', dialect: '朝鮮中世語', reading: 'ᄒᆞᆰ', example: '泥峴 ᄒᆞᆰ고개・泥城 ᄒᆞᆰ셔ᇰ', source: '《龍飛御天歌》（1447）' },
  { id: 'kr-mid-6a4b', char: '橋', dialect: '朝鮮中世語', reading: 'ᄃᆞ리', example: '鶴橋 학ᄃᆞ리', source: '《龍飛御天歌》（1447）；《訓蒙字會》（1527）' },
  { id: 'kr-mid-7af9', char: '竹', dialect: '朝鮮中世語', reading: '대', example: '善竹 션ᄯᅢ', source: '《龍飛御天歌》（1447）；《訓蒙字會》（1527）' },
  { id: 'kr-mid-718a', char: '熊', dialect: '朝鮮中世語', reading: '곰', source: '《訓蒙字會》（1527）' },
  { id: 'kr-mid-725b', char: '牛', dialect: '朝鮮中世語', reading: '쇼', example: '牛峴 쇼재', source: '《龍飛御天歌》（1447）' },
  { id: 'kr-mid-8c93', char: '貓', dialect: '朝鮮中世語', reading: '괴', source: '《訓蒙字會》（1527）' },
  { id: 'kr-mid-68a8', char: '梨', dialect: '朝鮮中世語', reading: 'ᄇᆡ', source: '《訓蒙字會》（1527）' },
  { id: 'kr-mid-9805', char: '項', dialect: '朝鮮中世語', reading: '목', source: '《訓蒙字會》（1527）' },
  // 朝鮮語（忠清・內陸方言）
  { id: 'kr-cc-8c37-sil', char: '谷', dialect: '朝鮮語（忠清・內陸方言）', reading: '실', example: '楡谷里 늘읍실・東谷 동실리', gloss: '百濟・新羅*sir系谷名訓讀', source: '《朝鮮地誌資料》（1911年忠北鎭川郡手稿）' },
  { id: 'kr-cc-6d1e-sil', char: '洞', dialect: '朝鮮語（忠清・內陸方言）', reading: '실／골', example: '屯谷洞 두니실／둔골', gloss: '忠清內陸谷村실與골並存交替', source: '都秀熙《한국의 지명》（2003）' },
  { id: 'kr-cc-5c71', char: '山', dialect: '朝鮮語（忠清・內陸方言）', reading: '뫼', example: '斜山 빗길뫼', source: '《朝鮮地誌資料》（1911年忠北鎭川郡手稿）' },
  { id: 'kr-cc-57ce', char: '城', dialect: '朝鮮語（忠清・內陸方言）', reading: 'ᄌᆡᆺ', example: '城坪 ᄌᆡᆺ들', source: '《朝鮮地誌資料》（1911年忠北鎭川郡手稿）' },
  { id: 'kr-cc-576a', char: '坪', dialect: '朝鮮語（忠清・內陸方言）', reading: '들', example: '城坪 ᄌᆡᆺ들', source: '《朝鮮地誌資料》（1911年忠北鎭川郡手稿）' },
  { id: 'kr-cc-5cf4', char: '峴', dialect: '朝鮮語（忠清・內陸方言）', reading: '고ᄀᆡ／재', example: '石峴 돌고ᄀᆡ・牛峴 쇠고ᄀᆡ・雁城峴 기러ᄌᆡ', source: '《朝鮮地誌資料》（1911年忠北鎭川郡手稿）' },
  { id: 'kr-cc-5cd9', char: '峙', dialect: '朝鮮語（忠清・內陸方言）', reading: '치／터', example: '梨峙 ᄇᆡ치（ペッチェ）・ᄇᆡ터', source: '《朝鮮地誌資料》（1911年忠北鎭川郡手稿）；陸地測量部五萬分一地圖' },
  { id: 'kr-cc-5dd6', char: '巖', dialect: '朝鮮語（忠清・內陸方言）', reading: '바위', example: '虎岩 븜바위', source: '《朝鮮地誌資料》（1911年忠北鎭川郡手稿）' },
  { id: 'kr-cc-5927', char: '大', dialect: '朝鮮語（忠清・內陸方言）', reading: '큰', example: '大實里 큰실안리', source: '《朝鮮地誌資料》（1911年忠北鎭川郡手稿）' },
  { id: 'kr-cc-5c0f', char: '小', dialect: '朝鮮語（忠清・內陸方言）', reading: 'ᄌᆞ근', example: '小實里 ᄌᆞ근실안니', source: '《朝鮮地誌資料》（1911年忠北鎭川郡手稿）' },
  { id: 'kr-cc-9805', char: '項', dialect: '朝鮮語（忠清・內陸方言）', reading: '목', example: '石項峙 돌목이고ᄀᆡ・鳩項 비둘목', source: '《朝鮮地誌資料》（1911年忠北鎭川郡手稿）' },
  // 朝鮮語（中部方言）
  { id: 'kr-central-6d1e-maeul', char: '洞', dialect: '朝鮮語（中部方言）', reading: '마을／말', example: '새터말', gloss: '中世「ᄆᆞᅀᆞᆯ」之ㅿ脫落，複合地名常縮約作~말', source: '國立國語院《지역어 지도》；漢城龍山舊洞名' },
  { id: 'kr-central-6d1e-gol', char: '洞', dialect: '朝鮮語（中部方言）', reading: '골／굴', example: '배다리골・작작굴', source: '漢城龍山舊洞名' },
  // 朝鮮語（江原方言）
  { id: 'kr-gw-8c37-il', char: '谷', dialect: '朝鮮語（江原方言）', reading: '일', example: '金谷 쇠일', gloss: '江原山間局部「실」之ㅅ弱化脫落', source: '國立國語院《새국어생활》' },
  { id: 'kr-gw-6d1e-mal', char: '洞', dialect: '朝鮮語（江原方言）', reading: '말', gloss: '嶺東・慶北東海岸縮約型，與「마실」並行', source: '小倉進平《朝鮮語方言の研究》（1944）' },
  // 朝鮮語（南部方言）
  { id: 'kr-south-6d1e-masil', char: '洞', dialect: '朝鮮語（南部方言）', reading: '마실', gloss: '忠南・全羅・慶尚保留ㅅ音（←中世「ᄆᆞᅀᆞᆯ」）', source: '小倉進平《朝鮮語方言の研究》（1944）；國立國語院《지역어 지도》' },
  { id: 'kr-south-8c37-sil', char: '谷', dialect: '朝鮮語（南部方言）', reading: '실', example: '金塘室 금당실・月谷 다라실・栗谷 밤실', gloss: '嶺南・湖南內陸山間谷村集中分佈', source: '都秀熙《한국의 지명》（2003）；李敦柱湖南地名研究' },
  // 朝鮮語（北部方言）
  { id: 'kr-north-6d1e-gol', char: '洞', dialect: '朝鮮語（北部方言）', reading: '골', example: '石洞 Tol-gol', source: '小藤文次郎・金澤庄三郎《羅馬字索引朝鮮地名字彙》（1903）' },
  { id: 'kr-north-8c37-gol', char: '谷', dialect: '朝鮮語（北部方言）', reading: '골', example: '古作谷 고작골・七谷 칠골', source: '咸北穩城・平壤朝・日平行文獻' },
  { id: 'kr-north-6d1e-mal', char: '洞', dialect: '朝鮮語（北部方言）', reading: '말・몰・모울', gloss: '平安・咸鏡・黃海北部方言（←中世「ᄆᆞᅀᆞᆯ」）', source: '小倉進平《朝鮮語方言の研究》（1944）' },
  // 朝鮮語（濟州方言）
  { id: 'kr-jeju-6d1e-mosil', char: '洞', dialect: '朝鮮語（濟州方言）', reading: '모실・마슬', gloss: '濟州固有聚落稱謂（←中世「ᄆᆞᅀᆞᆯ」，全南西南海岸兼見）', source: '國立國語院《지역어 지도》' },
  { id: 'kr-jeju-6728-nam', char: '木', dialect: '朝鮮語（濟州方言）', reading: '남', example: '加時木洞 가시남동（カシナムドン）', source: '濟州近代地名資料' },
  { id: 'kr-jeju-5cb3-oreum', char: '岳', dialect: '朝鮮語（濟州方言）', reading: '오름', example: '曉別岳・曉星岳 새별오름', gloss: '濟州火山丘固有語', source: '《新增東國輿地勝覽》；《耽羅地圖及地圖並序》' },
]

/** Ordered distinct dialects/periods in the Korean kun-reading catalogue. */
export const krHunDialects = [...new Set(krHunCatalogue.map(row => row.dialect))]

/** Lookup map for Korean kun-reading entries by ID. */
export const krHunById = new Map(krHunCatalogue.map(row => [row.id, row]))

/** @param {string} id */
export const isKrHunId = id => krHunById.has(id)

/** @type {Record<string, string>} */
const DIALECT_KEYS = {
  '高麗語（借字・方言）': 'krHun.dialect.goryeo',
  '朝鮮中世語': 'krHun.dialect.middle',
  '朝鮮語（忠清・內陸方言）': 'krHun.dialect.chungcheong',
  '朝鮮語（中部方言）': 'krHun.dialect.central',
  '朝鮮語（江原方言）': 'krHun.dialect.gangwon',
  '朝鮮語（南部方言）': 'krHun.dialect.southern',
  '朝鮮語（北部方言）': 'krHun.dialect.northern',
  '朝鮮語（濟州方言）': 'krHun.dialect.jeju',
}

/** Map a Korean kun-reading dialect label to its i18n message key. @param {string} dialect */
export const krHunDialectKey = dialect => DIALECT_KEYS[dialect] ?? dialect
