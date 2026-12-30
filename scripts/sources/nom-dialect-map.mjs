// Frame, projection, and survey/dialect spots for the Nôm dialect-split map on /nom.

/** The frame in degrees (Vietnam + Guangxi coast including Jing Three Islands) and SVG drawing dimensions. */
export const MAP = { west: 101.8, east: 110.2, south: 8.2, north: 23.4, width: 520, height: 970 }

/** Equirectangular projection shortened by cosine of the middle latitude. @param {number} lon @param {number} lat @returns {[number, number]} */
export function project(lon, lat) {
  const scale = MAP.width / (MAP.east - MAP.west)
  return [(lon - MAP.west) * scale, (MAP.north - lat) * scale / Math.cos((MAP.north + MAP.south) / 2 * Math.PI / 180)]
}

/**
 * Representative coordinates (GeoNames) and label placement for each attested dialect/survey point.
 * - north: Hanoi (Tonkin / Northern Vietnamese)
 * - south: Ho Chi Minh City / Saigon (Southern Vietnamese)
 * - jing: Jiangping / Wanwei–Wutou–Shanxin (Fangchenggang, Guangxi — Jing Three Islands)
 * - phongnha: Phong Nha (Quảng Bình — Michaud, Ferlus & Nguyễn 2015)
 * - hoabinh, bi, sonla, thanhhoa: Michel Ferlus's four Mường sites
 * - central: Vinh (North Central) / Huế (Central) for dialectal d-
 * @type {Record<string, { at: [number, number], side: 'n' | 's' | 'e' | 'w', zh: string, hans: string, en: string, ja: string, ko: string }>}
 */
export const SPOTS = {
  north: { at: [105.854, 21.028], side: 'e', zh: '北（河內）', hans: '北（河内）', en: 'North (Hanoi)', ja: '北（ハノイ）', ko: '북(하노이)' },
  south: { at: [106.660, 10.776], side: 'e', zh: '南（西貢）', hans: '南（西贡）', en: 'South (Saigon)', ja: '南（サイゴン）', ko: '남(사이공)' },
  jing: { at: [108.133, 21.525], side: 's', zh: '京族三島', hans: '京族三岛', en: 'Jing (3 Islands)', ja: '京族三島', ko: '징족 삼도' },
  phongnha: { at: [106.283, 17.590], side: 'e', zh: '峰牙', hans: '峰牙', en: 'Phong Nha', ja: 'フォンニャ', ko: '퐁냐' },
  hoabinh: { at: [105.338, 20.813], side: 'n', zh: '芒語·和平', hans: '芒语·和平', en: 'Mường Hòa Bình', ja: 'ムオン・ホアビン', ko: '므엉 호아빈' },
  bi: { at: [105.220, 20.380], side: 'w', zh: '芒語·孟畀', hans: '芒语·孟畀', en: 'Mường Bi', ja: 'ムオン・ビ', ko: '므엉 비' },
  sonla: { at: [103.918, 21.326], side: 'w', zh: '芒語·山羅', hans: '芒语·山罗', en: 'Mường Sơn La', ja: 'ムオン・ソンラ', ko: '므엉 선라' },
  thanhhoa: { at: [105.776, 19.807], side: 'e', zh: '芒語·清化', hans: '芒语·清化', en: 'Mường Thanh Hóa', ja: 'ムオン・タインホア', ko: '므엉 타인호아' },
  northCentral: { at: [105.692, 18.679], side: 'e', zh: '中北部', hans: '中北部', en: 'North Central', ja: '中北部', ko: '중북부' },
  central: { at: [107.591, 16.463], side: 'e', zh: '中部', hans: '中部', en: 'Central', ja: '中部', ko: '중부' },
}

/** @type {{ zh: string, hans: string, en: string, ja: string, ko: string, at: [number, number] }[]} */
export const REGIONS = [
  { zh: '廣西', hans: '广西', en: 'Guangxi', ja: '広西', ko: '광시', at: [108.1, 22.85] },
  { zh: '雲南', hans: '云南', en: 'Yunnan', ja: '雲南', ko: '윈난', at: [103.4, 22.95] },
  { zh: '老撾', hans: '老挝', en: 'Laos', ja: 'ラオス', ko: '라오스', at: [103.4, 18.2] },
  { zh: '柬埔寨', hans: '柬埔寨', en: 'Cambodia', ja: 'カンボジア', ko: '캄보디아', at: [104.7, 12.6] },
  { zh: '北部灣', hans: '北部湾', en: 'Gulf of Tonkin', ja: 'トンキン湾', ko: '통킹만', at: [108.2, 19.3] },
]
