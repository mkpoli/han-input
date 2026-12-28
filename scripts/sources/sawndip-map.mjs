// The map of the places in sawndip-places.mjs: its frame, and where each place and its label stand.

/** The frame in degrees, and the size of the drawing. */
export const MAP = { west: 103.7, east: 112.75, south: 21.25, north: 25.65, width: 1000, height: 530 }

/** A position in the drawing: longitude is shortened by the cosine of the middle latitude. @param {number} lon @param {number} lat @returns {[number, number]} */
export function project(lon, lat) {
  const scale = MAP.width / (MAP.east - MAP.west)
  return [(lon - MAP.west) * scale, (MAP.north - lat) * scale / Math.cos((MAP.north + MAP.south) / 2 * Math.PI / 180)]
}

/**
 * The seat of the county or city of each place after GeoNames, and the side of its label; for 連山 the township itself.
 * 邕南 stands at 邕寧 and 文馬 at 文山, the counties of the two survey points. 731 is 望謨, for Bouyei, and 689 the city of Cao Bằng, for Tày; Cao Lan stands at Tuyên Quang, Giáy at Lào Cai, Hạ Lang at Thanh Nhật and Jinlong at the town of that name.
 * @type {Record<string, { at: [number, number], side: 'n' | 's' | 'e' | 'w' | 'se' }>}
 */
export const SPOTS = {
  767: { at: [108.273, 23.161], side: 'e' }, 837: { at: [109.595, 23.116], side: 'e' }, 839: { at: [109.222, 23.747], side: 'e' },
  845: { at: [108.598, 23.435], side: 'n' }, 840: { at: [112.129, 24.272], side: 's' }, 841: { at: [107.692, 23.169], side: 'n' },
  849: { at: [108.484, 22.761], side: 'e' }, 835: { at: [107.908, 22.639], side: 'n' }, 844: { at: [108.651, 21.982], side: 'e' },
  846: { at: [107.98, 22.156], side: 'e' }, 850: { at: [107.368, 22.382], side: 'e' }, 843: { at: [107.065, 22.135], side: 'se' },
  842: { at: [106.845, 22.353], side: 'w' }, 833: { at: [107.196, 22.833], side: 'n' }, 838: { at: [106.413, 23.137], side: 'w' },
  834: { at: [106.611, 23.323], side: 'n' }, 836: { at: [105.075, 24.052], side: 'e' }, weiya: { at: [104.964, 24.373], side: 'n' }, 848: { at: [104.373, 23.609], side: 'n' },
  847: { at: [104.25, 23.363], side: 's' }, 731: { at: [106.1, 25.178], side: 'e' }, 689: { at: [106.258, 22.666], side: 'w' },
  caoLan: { at: [105.218, 21.823], side: 'e' }, giay: { at: [103.971, 22.486], side: 'e' },
  langSon: { at: [106.761, 21.853], side: 's' },
  jinlong: { at: [106.82, 22.65], side: 'se' }, haLang: { at: [106.67, 22.687], side: 'n' },
}

/** @type {{ zh: string, hans: string, en: string, at: [number, number] }[]} */
export const REGIONS = [
  { zh: '廣西', hans: '广西', en: 'Guangxi', at: [107.7, 24.45] }, { zh: '廣東', hans: '广东', en: 'Guangdong', at: [112.1, 23.1] },
  { zh: '雲南', hans: '云南', en: 'Yunnan', at: [104.35, 24.65] }, { zh: '貴州', hans: '贵州', en: 'Guizhou', at: [107.6, 25.45] },
  { zh: '湖南', hans: '湖南', en: 'Hunan', at: [111.6, 25.45] }, { zh: '越南', hans: '越南', en: 'Vietnam', at: [105.4, 22.2] },
]
