import { describe, expect, test } from 'bun:test'
import graphData from '../data/dictionary-graph.json' with { type: 'json' }
import { bookRelations, edgeKey, filterGraph, layoutGraph, preferredViewForBook, scrollTargetForNode } from '../src/dictionary-graph.js'

const graph = /** @type {import('../src/dictionary-graph.js').DictionaryGraph} */ (graphData)

describe('dictionary-graph dataset integrity', () => {
  test('every edge references valid books and sources with zero self-loops or cycles', () => {
    const bookIds = new Set(graph.books.map(book => book.id))
    const sourceIds = new Set(graph.sources.map(source => source.id))
    /** @type {Map<string, string[]>} */
    const adj = new Map()
    expect(graph.books.length).toBeGreaterThan(50)
    expect(graph.edges.length).toBeGreaterThan(100)

    for (const edge of graph.edges) {
      expect(bookIds.has(edge.citing)).toBe(true)
      expect(bookIds.has(edge.cited)).toBe(true)
      expect(edge.citing).not.toBe(edge.cited)
      expect(sourceIds.has(edge.sourceId)).toBe(true)
      const list = adj.get(edge.cited) ?? []
      list.push(edge.citing)
      adj.set(edge.cited, list)
    }

    /** @type {Map<string, number>} */
    const state = new Map()
    const hasCycle = (/** @type {string} */ node) => {
      state.set(node, 1)
      for (const next of adj.get(node) ?? []) {
        if (state.get(next) === 1) return true
        if (!state.has(next) && hasCycle(next)) return true
      }
      state.set(node, 2)
      return false
    }
    for (const id of bookIds) {
      if (!state.has(id)) expect(hasCycle(id)).toBe(false)
    }
  })

  test('includes attested corpus samples and Oiwamoto 2004 Ming Haipian lineage', () => {
    const corpusEdges = graph.edges.filter(edge => edge.tier === 'corpus')
    expect(corpusEdges.length).toBeGreaterThan(120)
    const guangyunShuowen = corpusEdges.find(edge => edge.citing === 'guangyun' && edge.cited === 'shuowen')
    expect(guangyunShuowen?.count).toBeGreaterThan(1500)
    expect(guangyunShuowen?.samples?.length).toBeGreaterThan(0)

    const kangxiJiyun = corpusEdges.find(edge => edge.citing === 'kangxi' && edge.cited === 'jiyun')
    expect(kangxiJiyun?.count).toBeGreaterThan(10000)
    expect(kangxiJiyun?.samples?.length).toBeGreaterThan(0)
    expect(kangxiJiyun?.samples?.[0]?.quote).toContain('集韻')

    const yunhuiJiyun = corpusEdges.find(edge => edge.citing === 'yunhui' && edge.cited === 'jiyun')
    expect(yunhuiJiyun?.count).toBeGreaterThan(2000)

    const kangxiHaipian = corpusEdges.find(edge => edge.citing === 'kangxi' && edge.cited === 'haipian-tradition')
    expect(kangxiHaipian?.count).toBeGreaterThan(100)

    // Fanqie boundaries (XX切 + 韻會) must not create false Kangxi -> Qieyun citations.
    expect(corpusEdges.some(edge => edge.citing === 'kangxi' && edge.cited === 'qieyun')).toBe(false)

    const haipianBooks = graph.books.filter(book => book.family === 'haipian')
    expect(haipianBooks.length).toBeGreaterThanOrEqual(25)
    const oiwamotoEdges = graph.edges.filter(edge => edge.sourceId === 'oiwamoto-2004')
    expect(oiwamotoEdges.length).toBeGreaterThanOrEqual(30)

    // 《字彙·凡例》一 (1615): 字宗《正韻》，而增以《說文》，參以《韻會》
    expect(graph.sources.some(source => source.id === 'zihui-fanli')).toBe(true)
    const zihuiEdges = graph.edges.filter(edge => edge.citing === 'zihui')
    expect(zihuiEdges.some(edge => edge.cited === 'hongwu-zhengyun' && edge.kind === 'base' && edge.sourceId === 'zihui-fanli')).toBe(true)
    expect(zihuiEdges.some(edge => edge.cited === 'shuowen' && edge.kind === 'derived' && edge.sourceId === 'zihui-fanli')).toBe(true)
    expect(zihuiEdges.some(edge => edge.cited === 'yunhui' && edge.kind === 'derived' && edge.sourceId === 'zihui-fanli')).toBe(true)

    // Wu & Zheng (2016): non-Zhengyun readings in Zihui draw chiefly from Chongkan Xiangjiao Pianhai (1608).
    expect(graph.sources.some(source => source.id === 'wu-zheng-2016')).toBe(true)
    expect(zihuiEdges.some(edge => edge.cited === 'hp-xiangjiao-pianhai' && edge.kind === 'derived' && edge.sourceId === 'wu-zheng-2016')).toBe(true)

    // Ming radical reorganization branch: Hongwu Zhengyun (1375) -> Yujian (1574) -> Huibian (1602).
    // Direct transmission from Huibian to Zihui is not attested, so no derived edge links them.
    expect(graph.sources.some(source => source.id === 'hongwu-huibian-xu')).toBe(true)
    expect(graph.sources.some(source => source.id === 'oi-2024')).toBe(true)
    expect(graph.books.some(book => book.id === 'hongwu-yujian' && book.year === 1574)).toBe(true)
    expect(graph.books.some(book => book.id === 'hongwu-huibian' && book.year === 1602)).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'hongwu-yujian' && edge.cited === 'hongwu-zhengyun' && edge.kind === 'base' && edge.sourceId === 'oi-2024')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'hongwu-huibian' && edge.cited === 'hongwu-zhengyun' && edge.kind === 'base' && edge.sourceId === 'hongwu-huibian-xu')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'hongwu-huibian' && edge.cited === 'hongwu-yujian' && edge.kind === 'derived' && edge.sourceId === 'hongwu-huibian-xu')).toBe(true)
    expect(zihuiEdges.some(edge => edge.cited === 'hongwu-huibian')).toBe(false)

    // Tang–Jin Yupian -> Leiyu Pianhai -> Xinxiu Yupian / Wuyin Pian -> Wuyin Pianhai lineage.
    expect(graph.sources.some(source => source.id === 'syp-xu')).toBe(true)
    expect(graph.sources.some(source => source.id === 'wuyin-pianhai-xu')).toBe(true)
    expect(graph.sources.some(source => source.id === 'liang-2004')).toBe(true)
    expect(graph.sources.some(source => source.id === 'wei-2011')).toBe(true)
    expect(graph.books.some(book => book.id === 'sunqiang-yupian' && book.year === 674)).toBe(true)
    expect(graph.books.some(book => book.id === 'leiyu-pianhai' && book.year === 1164 && book.author === '王太・祕祥等')).toBe(true)
    expect(graph.books.some(book => book.id === 'xinxiu-yupian' && book.year === 1188 && book.author === '邢準')).toBe(true)
    expect(graph.books.some(book => book.id === 'han-wuyin-pian' && book.year === 1196)).toBe(true)
    expect(graph.books.some(book => book.id === 'wuyin-pianhai' && book.year === 1208)).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'sunqiang-yupian' && edge.cited === 'yyp' && edge.kind === 'base' && edge.sourceId === 'syp-xu')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'syp' && edge.cited === 'sunqiang-yupian' && edge.kind === 'base' && edge.sourceId === 'syp-xu')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'leiyu-pianhai' && edge.cited === 'sunqiang-yupian' && edge.kind === 'base' && edge.sourceId === 'wei-2011')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'xinxiu-yupian' && edge.cited === 'leiyu-pianhai' && edge.kind === 'base' && edge.sourceId === 'liang-2004')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'han-wuyin-pian' && edge.cited === 'leiyu-pianhai' && edge.kind === 'base' && edge.sourceId === 'liang-2004')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'wuyin-pianhai' && edge.cited === 'han-wuyin-pian' && edge.kind === 'base' && edge.sourceId === 'wuyin-pianhai-xu')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'wuyin-pianhai' && edge.cited === 'syp')).toBe(false)
    expect(graph.edges.some(edge => edge.citing === 'wuyin-pianhai' && edge.cited === 'jiyun')).toBe(false)

    // Early Han–Wei–Jin–Sui foundations (Sancang, Guangya, Zilin, Yunji -> Qieyun).
    expect(graph.sources.some(source => source.id === 'guangya-biao')).toBe(true)
    expect(graph.sources.some(source => source.id === 'siku-guangya')).toBe(true)
    expect(graph.sources.some(source => source.id === 'weishu-jiangshi')).toBe(true)
    expect(graph.sources.some(source => source.id === 'qieyun-xu')).toBe(true)
    expect(graph.sources.some(source => source.id === 'suishu-jingjizhi')).toBe(true)
    expect(graph.sources.some(source => source.id === 'fengshi-wenjianji')).toBe(true)
    expect(graph.books.some(book => book.id === 'sancang' && book.year === 100 && book.period === 'Eastern Han')).toBe(true)
    expect(graph.books.some(book => book.id === 'yunji' && book.year === 300 && book.author === '呂靜')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'sancang' && edge.cited === 'cangjiepian' && edge.kind === 'base' && edge.sourceId === 'suishu-jingjizhi')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'guangya' && edge.cited === 'erya' && edge.kind === 'derived' && edge.sourceId === 'guangya-biao')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'guangya' && edge.cited === 'sancang' && edge.kind === 'derived' && edge.sourceId === 'siku-guangya')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'guangya' && edge.cited === 'shuowen' && edge.kind === 'derived' && edge.sourceId === 'siku-guangya')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'guangya' && edge.cited === 'fangyan' && edge.kind === 'derived' && edge.sourceId === 'siku-guangya')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'zilin' && edge.cited === 'shuowen' && edge.kind === 'base' && edge.sourceId === 'fengshi-wenjianji')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'yunji' && edge.cited === 'shenglei' && edge.kind === 'derived' && edge.sourceId === 'weishu-jiangshi')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'qieyun' && edge.cited === 'yunji' && edge.kind === 'derived' && edge.sourceId === 'qieyun-xu')).toBe(true)

    // Chronological invariant: no bibliographic base/derived edge cites a later book.
    const yearById = new Map(graph.books.map(book => [book.id, book.year]))
    for (const edge of graph.edges) {
      if (edge.tier === 'bibliographic' && (edge.kind === 'base' || edge.kind === 'derived')) {
        const citedYear = yearById.get(edge.cited)
        const citingYear = yearById.get(edge.citing)
        if (citedYear != null && citingYear != null) {
          expect(citedYear).toBeLessThanOrEqual(citingYear)
        }
      }
    }

    // Tang orthographic standard lineage (Wujing Wenzi 776 -> Jiujing Ziyang 837).
    expect(graph.sources.some(source => source.id === 'wujing-wenzi-xu')).toBe(true)
    expect(graph.sources.some(source => source.id === 'tang-huiyao-77')).toBe(true)
    expect(graph.books.some(book => book.id === 'wujing-wenzi' && book.year === 776 && book.author === '張參')).toBe(true)
    expect(graph.books.some(book => book.id === 'jiujing-ziyang' && book.year === 837 && book.author === '唐玄度')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'wujing-wenzi' && edge.cited === 'shuowen' && edge.kind === 'derived' && edge.sourceId === 'wujing-wenzi-xu')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'wujing-wenzi' && edge.cited === 'zilin' && edge.kind === 'derived' && edge.sourceId === 'wujing-wenzi-xu')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'jiujing-ziyang' && edge.cited === 'wujing-wenzi' && edge.kind === 'base' && edge.sourceId === 'tang-huiyao-77')).toBe(true)

    // Tang–Liao Buddhist Yiqiejing Yinyi lineage (Xuanying 650 -> Huilin 807 -> Xilin 987).
    expect(graph.sources.some(source => source.id === 'huilin-yinyi-xu')).toBe(true)
    expect(graph.sources.some(source => source.id === 'song-gaosengzhuan-5')).toBe(true)
    expect(graph.sources.some(source => source.id === 'xilin-yinyi-xu')).toBe(true)
    expect(graph.books.some(book => book.id === 'xuanying-yinyi' && book.year === 650 && book.author === '釋玄應')).toBe(true)
    expect(graph.books.some(book => book.id === 'huilin-yinyi' && book.year === 807 && book.author === '釋慧琳')).toBe(true)
    expect(graph.books.some(book => book.id === 'xilin-yinyi' && book.year === 987 && book.author === '釋希麟')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'huilin-yinyi' && edge.cited === 'xuanying-yinyi' && edge.kind === 'base' && edge.sourceId === 'huilin-yinyi-xu')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'huilin-yinyi' && edge.cited === 'shuowen' && edge.kind === 'derived' && edge.sourceId === 'huilin-yinyi-xu')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'huilin-yinyi' && edge.cited === 'yupian-tradition' && edge.kind === 'derived' && edge.sourceId === 'huilin-yinyi-xu')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'huilin-yinyi' && edge.cited === 'zilin' && edge.kind === 'derived' && edge.sourceId === 'huilin-yinyi-xu')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'huilin-yinyi' && edge.cited === 'qieyun' && edge.kind === 'derived' && edge.sourceId === 'song-gaosengzhuan-5')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'huilin-yinyi' && edge.cited === 'sancang' && edge.kind === 'derived' && edge.sourceId === 'song-gaosengzhuan-5')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'huilin-yinyi' && edge.cited === 'shenglei' && edge.kind === 'derived' && edge.sourceId === 'song-gaosengzhuan-5')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'xilin-yinyi' && edge.cited === 'huilin-yinyi' && edge.kind === 'base' && edge.sourceId === 'xilin-yinyi-xu')).toBe(true)

    // Ming Mandarin rhyme-book lineage (Yunlue Yitong 1442 -> Yunlue Huitong 1642).
    expect(graph.sources.some(source => source.id === 'yunlue-yitong-xu')).toBe(true)
    expect(graph.sources.some(source => source.id === 'lu-zhiwei-1947')).toBe(true)
    expect(graph.books.some(book => book.id === 'yunlue-yitong' && book.year === 1442 && book.author === '蘭茂')).toBe(true)
    expect(graph.books.some(book => book.id === 'yunlue-huitong' && book.year === 1642 && book.author === '畢拱辰')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'yunlue-yitong' && edge.cited === 'yupian-tradition' && edge.kind === 'derived' && edge.sourceId === 'yunlue-yitong-xu')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'yunlue-yitong' && edge.cited === 'guangyun' && edge.kind === 'derived' && edge.sourceId === 'yunlue-yitong-xu')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'yunlue-huitong' && edge.cited === 'yunlue-yitong' && edge.kind === 'base' && edge.sourceId === 'lu-zhiwei-1947')).toBe(true)

    // Qing philological commentaries (Guangya Shuzheng 1796, Shuowen Jiezi Zhu 1815, Shuowen Tongxun Dingsheng 1833).
    expect(graph.sources.some(source => source.id === 'qingshigao-481')).toBe(true)
    expect(graph.books.some(book => book.id === 'guangya-shuzheng' && book.year === 1796 && book.author === '王念孫')).toBe(true)
    expect(graph.books.some(book => book.id === 'shuowen-duanzhu' && book.year === 1815 && book.author === '段玉裁')).toBe(true)
    expect(graph.books.some(book => book.id === 'shuowen-tongxun-dingsheng' && book.year === 1833 && book.author === '朱駿聲')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'guangya-shuzheng' && edge.cited === 'guangya' && edge.kind === 'base' && edge.sourceId === 'qingshigao-481')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'guangya-shuzheng' && edge.cited === 'erya' && edge.kind === 'derived' && edge.sourceId === 'qingshigao-481')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'guangya-shuzheng' && edge.cited === 'shuowen' && edge.kind === 'derived' && edge.sourceId === 'qingshigao-481')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'shuowen-duanzhu' && edge.cited === 'shuowen' && edge.kind === 'base' && edge.sourceId === 'qingshigao-481')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'shuowen-tongxun-dingsheng' && edge.cited === 'shuowen' && edge.kind === 'base' && edge.sourceId === 'qingshigao-481')).toBe(true)
    expect(graph.sources.some(source => source.id === 'qingshigao-482')).toBe(true)
    expect(graph.books.some(book => book.id === 'shuowen-yizheng' && book.year === 1805 && book.author === '桂馥')).toBe(true)
    expect(graph.books.some(book => book.id === 'shuowen-judou' && book.year === 1850 && book.author === '王筠')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'shuowen-yizheng' && edge.cited === 'shuowen' && edge.kind === 'base' && edge.sourceId === 'qingshigao-481')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'shuowen-judou' && edge.cited === 'shuowen' && edge.kind === 'base' && edge.sourceId === 'qingshigao-482')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'shuowen-judou' && edge.cited === 'shuowen-duanzhu' && edge.kind === 'derived' && edge.sourceId === 'qingshigao-482')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'shuowen-judou' && edge.cited === 'shuowen-yizheng' && edge.kind === 'derived' && edge.sourceId === 'qingshigao-482')).toBe(true)
    expect(graph.books.some(book => book.id === 'erya-zhengyi' && book.year === 1788 && book.author === '邵晉涵')).toBe(true)
    expect(graph.books.some(book => book.id === 'erya-yishu' && book.year === 1822 && book.author === '郝懿行')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'erya-zhengyi' && edge.cited === 'erya' && edge.kind === 'base' && edge.sourceId === 'qingshigao-481')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'erya-yishu' && edge.cited === 'erya' && edge.kind === 'base' && edge.sourceId === 'qingshigao-482')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'erya-yishu' && edge.cited === 'erya-zhengyi' && edge.kind === 'derived' && edge.sourceId === 'qingshigao-482')).toBe(true)

    // Song–Yuan rime-table tradition (Sisheng Dengzi c. 1200 -> Qieyun Zhinan 1336; Qieyun Zhizhangtu 1203).
    expect(graph.sources.some(source => source.id === 'siku-zongmu-42')).toBe(true)
    expect(graph.books.some(book => book.id === 'sisheng-dengzi' && book.year === 1200)).toBe(true)
    expect(graph.books.some(book => book.id === 'qieyun-zhizhangtu' && book.year === 1203)).toBe(true)
    expect(graph.books.some(book => book.id === 'qieyun-zhinan' && book.year === 1336 && book.author === '劉鑑')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'sisheng-dengzi' && edge.cited === 'guangyun' && edge.kind === 'derived' && edge.sourceId === 'siku-zongmu-42')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'qieyun-zhizhangtu' && edge.cited === 'jiyun' && edge.kind === 'derived' && edge.sourceId === 'siku-zongmu-42')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'qieyun-zhizhangtu' && edge.cited === 'guangyun' && edge.kind === 'derived' && edge.sourceId === 'siku-zongmu-42')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'qieyun-zhinan' && edge.cited === 'sisheng-dengzi' && edge.kind === 'base' && edge.sourceId === 'siku-zongmu-42')).toBe(true)

    // Tang–Song orthographic & paleographic lineage (Ganlu Zishu 720, Hanjian 977, Fugubian 1106).
    expect(graph.sources.some(source => source.id === 'siku-zongmu-41')).toBe(true)
    expect(graph.books.some(book => book.id === 'hanjian' && book.year === 977 && book.author === '郭忠恕')).toBe(true)
    expect(graph.books.some(book => book.id === 'fugubian' && book.year === 1106 && book.author === '張有')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'ganlu' && edge.cited === 'shuowen' && edge.kind === 'derived' && edge.sourceId === 'siku-zongmu-41')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'hanjian' && edge.cited === 'shuowen' && edge.kind === 'base' && edge.sourceId === 'siku-zongmu-41')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'fugubian' && edge.cited === 'shuowen' && edge.kind === 'base' && edge.sourceId === 'siku-zongmu-41')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'fugubian' && edge.cited === 'ganlu' && edge.kind === 'derived' && edge.sourceId === 'siku-zongmu-41')).toBe(true)
    expect(graph.books.some(book => book.id === 'shuowen-xiaoxu' && book.year === 974 && book.author === '徐鍇')).toBe(true)
    expect(graph.books.some(book => book.id === 'shuowen-daxu' && book.year === 986 && book.author === '徐鉉等')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'shuowen-xiaoxu' && edge.cited === 'shuowen' && edge.kind === 'base' && edge.sourceId === 'siku-zongmu-41')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'shuowen-daxu' && edge.cited === 'shuowen' && edge.kind === 'base' && edge.sourceId === 'siku-zongmu-41')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'shuowen-daxu' && edge.cited === 'tangyun' && edge.kind === 'derived' && edge.sourceId === 'siku-zongmu-41')).toBe(true)

    // 20th-century comprehensive dictionary bridge (Zhonghua Dazidian 1915, Dai Kan-Wa Jiten 1955, Zhongwen Dacidian 1962).
    expect(graph.sources.some(source => source.id === 'zhonghua-dazidian-bib')).toBe(true)
    expect(graph.sources.some(source => source.id === 'daikanwa-bib')).toBe(true)
    expect(graph.books.some(book => book.id === 'zhonghua-dazidian' && book.year === 1915)).toBe(true)
    expect(graph.books.some(book => book.id === 'dai-kanwa' && book.year === 1955 && book.author === '諸橋轍次')).toBe(true)
    expect(graph.books.some(book => book.id === 'zhongwen-dacidian' && book.year === 1962)).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'zhonghua-dazidian' && edge.cited === 'kangxi' && edge.kind === 'base' && edge.sourceId === 'zhonghua-dazidian-bib')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'dai-kanwa' && edge.cited === 'kangxi' && edge.kind === 'base' && edge.sourceId === 'daikanwa-bib')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'zhongwen-dacidian' && edge.cited === 'dai-kanwa' && edge.kind === 'base' && edge.sourceId === 'daikanwa-bib')).toBe(true)

    // Joseon Korean Sinosphere lexica (Dongguk Jeongun 1448, Unhoe Okpyeon 1536, Gyujang Jeonun & Jeonun Okpyeon 1796).
    expect(graph.sources.some(source => source.id === 'joseon-lexica-bib')).toBe(true)
    expect(graph.books.some(book => book.id === 'dongguk-jeongun' && book.year === 1448 && book.author === '申叔舟等')).toBe(true)
    expect(graph.books.some(book => book.id === 'unhoe-okpyeon' && book.year === 1536 && book.author === '崔世珍')).toBe(true)
    expect(graph.books.some(book => book.id === 'gyujang-jeonun' && book.year === 1796)).toBe(true)
    expect(graph.books.some(book => book.id === 'jeonun-okpyeon' && book.year === 1796)).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'dongguk-jeongun' && edge.cited === 'hongwu-zhengyun' && edge.kind === 'derived' && edge.sourceId === 'joseon-lexica-bib')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'unhoe-okpyeon' && edge.cited === 'yunhui' && edge.kind === 'base' && edge.sourceId === 'joseon-lexica-bib')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'jeonun-okpyeon' && edge.cited === 'gyujang-jeonun' && edge.kind === 'base' && edge.sourceId === 'joseon-lexica-bib')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'jeonun-okpyeon' && edge.cited === 'kangxi' && edge.kind === 'derived' && edge.sourceId === 'joseon-lexica-bib')).toBe(true)

    // 2026 terminus: Zihai (冷玉龍・韋一心等, Shanghai Lexicographical Publishing House, 2026) and its bibliography (pp. 6028–6037).
    expect(graph.sources.some(source => source.id === 'zihai-2026-pub')).toBe(true)
    expect(graph.sources.some(source => source.id === 'zihai-2026-bib')).toBe(true)
    expect(graph.books.some(book => book.id === 'zihai-2026' && book.year === 2026 && book.author === '冷玉龍・韋一心等')).toBe(true)
    const zihai2026Edges = graph.edges.filter(edge => edge.citing === 'zihai-2026')
    expect(zihai2026Edges.length).toBeGreaterThanOrEqual(85)
    expect(zihai2026Edges.some(edge => edge.cited === 'zhonghua-zihai' && edge.kind === 'base' && edge.sourceId === 'zihai-2026-pub')).toBe(true)
    expect(zihai2026Edges.some(edge => edge.cited === 'zhonghua-dazidian' && edge.kind === 'derived' && edge.sourceId === 'zihai-2026-pub')).toBe(true)
    expect(zihai2026Edges.some(edge => edge.cited === 'hydzd' && edge.kind === 'derived' && edge.sourceId === 'zihai-2026-pub')).toBe(true)
    expect(zihai2026Edges.some(edge => edge.cited === 'dai-kanwa' && edge.kind === 'derived' && edge.sourceId === 'zihai-2026-pub')).toBe(true)
    expect(zihai2026Edges.some(edge => edge.cited === 'gz-1989' && edge.kind === 'derived' && edge.sourceId === 'zihai-2026-pub')).toBe(true)
    expect(zihai2026Edges.some(edge => edge.cited === 'shuowen' && edge.kind === 'quotes' && edge.sourceId === 'zihai-2026-bib')).toBe(true)
    expect(zihai2026Edges.some(edge => edge.cited === 'kangxi' && edge.kind === 'quotes' && edge.sourceId === 'zihai-2026-bib')).toBe(true)
    expect(zihai2026Edges.some(edge => edge.cited === 'hp-xiangjiao-pianhai' && edge.kind === 'quotes' && edge.sourceId === 'zihai-2026-bib')).toBe(true)
    expect(zihai2026Edges.some(edge => edge.cited === 'ktb' && edge.kind === 'quotes' && edge.sourceId === 'zihai-2026-bib')).toBe(true)

    // Qing–Republican lexicographical bridges (Ziguan 1775, Jingji Zuangu 1798, Ciyuan 1915, Shuowen Gulin 1928, Cihai 1936).
    expect(graph.sources.some(source => source.id === 'ziguan-fanli')).toBe(true)
    expect(graph.sources.some(source => source.id === 'jingji-zuangu-fanli')).toBe(true)
    expect(graph.sources.some(source => source.id === 'shuowen-gulin-xu')).toBe(true)
    expect(graph.sources.some(source => source.id === 'ciyuan-cihai-bib')).toBe(true)
    expect(graph.books.some(book => book.id === 'ziguan' && book.year === 1775 && book.author === '王錫侯')).toBe(true)
    expect(graph.books.some(book => book.id === 'jingji-zuangu' && book.year === 1798 && book.author === '阮元等')).toBe(true)
    expect(graph.books.some(book => book.id === 'ciyuan' && book.year === 1915 && book.author === '陸爾奎等')).toBe(true)
    expect(graph.books.some(book => book.id === 'shuowen-gulin' && book.year === 1928 && book.author === '丁福保')).toBe(true)
    expect(graph.books.some(book => book.id === 'cihai' && book.year === 1936 && book.author === '舒新城等')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'ziguan' && edge.cited === 'kangxi' && edge.kind === 'base' && edge.sourceId === 'ziguan-fanli')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'jingji-zuangu' && edge.cited === 'erya' && edge.kind === 'quotes' && edge.sourceId === 'jingji-zuangu-fanli')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'jingji-zuangu' && edge.cited === 'jingdian-shiwen' && edge.kind === 'quotes' && edge.sourceId === 'jingji-zuangu-fanli')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'shuowen-gulin' && edge.cited === 'shuowen-daxu' && edge.kind === 'base' && edge.sourceId === 'shuowen-gulin-xu')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'shuowen-gulin' && edge.cited === 'shuowen-duanzhu' && edge.kind === 'derived' && edge.sourceId === 'shuowen-gulin-xu')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'ciyuan' && edge.cited === 'kangxi' && edge.kind === 'derived' && edge.sourceId === 'ciyuan-cihai-bib')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'cihai' && edge.cited === 'zhonghua-dazidian' && edge.kind === 'derived' && edge.sourceId === 'ciyuan-cihai-bib')).toBe(true)
    expect(zihai2026Edges.some(edge => edge.cited === 'ziguan' && edge.kind === 'quotes' && edge.sourceId === 'zihai-2026-bib')).toBe(true)
    expect(zihai2026Edges.some(edge => edge.cited === 'jingji-zuangu' && edge.kind === 'quotes' && edge.sourceId === 'zihai-2026-bib')).toBe(true)
    expect(zihai2026Edges.some(edge => edge.cited === 'shuowen-gulin' && edge.kind === 'quotes' && edge.sourceId === 'zihai-2026-bib')).toBe(true)
    expect(zihai2026Edges.some(edge => edge.cited === 'ciyuan' && edge.kind === 'quotes' && edge.sourceId === 'zihai-2026-bib')).toBe(true)
    expect(zihai2026Edges.some(edge => edge.cited === 'cihai' && edge.kind === 'quotes' && edge.sourceId === 'zihai-2026-bib')).toBe(true)

    // Modern comprehensive & variant compendia (Hanyu Da Cidian 1993, MOE Variants 2000, Dunhuang Suzidian 2005, Hanzihai 2018).
    expect(graph.sources.some(source => source.id === 'hydcd-fanli')).toBe(true)
    expect(graph.sources.some(source => source.id === 'moe-variants-bib')).toBe(true)
    expect(graph.sources.some(source => source.id === 'dunhuang-suzidian-bib')).toBe(true)
    expect(graph.sources.some(source => source.id === 'hanzihai-2018-bib')).toBe(true)
    expect(graph.books.some(book => book.id === 'hydcd' && book.year === 1993 && book.author === '羅竹風等')).toBe(true)
    expect(graph.books.some(book => book.id === 'moe-variants' && book.year === 2000)).toBe(true)
    expect(graph.books.some(book => book.id === 'dunhuang-suzidian' && book.year === 2005 && book.author === '黃征')).toBe(true)
    expect(graph.books.some(book => book.id === 'hanzihai-2018' && book.year === 2018 && book.author === '藍德康等')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'hydcd' && edge.cited === 'ciyuan' && edge.kind === 'derived' && edge.sourceId === 'hydcd-fanli')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'moe-variants' && edge.cited === 'zhonghua-zihai' && edge.kind === 'quotes' && edge.sourceId === 'moe-variants-bib')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'dunhuang-suzidian' && edge.cited === 'longkan' && edge.kind === 'quotes' && edge.sourceId === 'dunhuang-suzidian-bib')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'hanzihai-2018' && edge.cited === 'zhonghua-zihai' && edge.kind === 'derived' && edge.sourceId === 'hanzihai-2018-bib')).toBe(true)
    expect(zihai2026Edges.some(edge => edge.cited === 'hydcd' && edge.kind === 'quotes' && edge.sourceId === 'zihai-2026-bib')).toBe(true)
    expect(zihai2026Edges.some(edge => edge.cited === 'moe-variants' && edge.kind === 'quotes' && edge.sourceId === 'zihai-2026-bib')).toBe(true)
    expect(zihai2026Edges.some(edge => edge.cited === 'dunhuang-suzidian' && edge.kind === 'quotes' && edge.sourceId === 'zihai-2026-bib')).toBe(true)
    expect(zihai2026Edges.some(edge => edge.cited === 'hanzihai-2018' && edge.kind === 'quotes' && edge.sourceId === 'zihai-2026-bib')).toBe(true)

    // Oracle-bone paleography lexicon (Jiaguwen Zidian, Xu Zhongshu ed., 1989).
    expect(graph.sources.some(source => source.id === 'jiaguwen-zidian-fanli')).toBe(true)
    expect(graph.books.some(book => book.id === 'jiaguwen-zidian' && book.year === 1989 && book.author === '徐中舒等')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'jiaguwen-zidian' && edge.cited === 'shuowen' && edge.kind === 'derived' && edge.sourceId === 'jiaguwen-zidian-fanli')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'jiaguwen-zidian' && edge.cited === 'shuowen-daxu' && edge.kind === 'quotes' && edge.sourceId === 'jiaguwen-zidian-fanli')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'jiaguwen-zidian' && edge.cited === 'shuowen-duanzhu' && edge.kind === 'quotes' && edge.sourceId === 'jiaguwen-zidian-fanli')).toBe(true)

    // Sinosphere modern lexica (Kokuji no Jiten 1990, Goryeo Tripitaka Variants 2000, Tu dien chu Nom 2006, Hanhan Daesajeon 2008).
    expect(graph.sources.some(source => source.id === 'kokuji-jiten-bib')).toBe(true)
    expect(graph.sources.some(source => source.id === 'goryeo-tripitaka-bib')).toBe(true)
    expect(graph.sources.some(source => source.id === 'tu-dien-chu-nom-bib')).toBe(true)
    expect(graph.sources.some(source => source.id === 'hanhan-daesajeon-bib')).toBe(true)
    expect(graph.books.some(book => book.id === 'kokuji-jiten' && book.year === 1990 && book.author === '菅原義三')).toBe(true)
    expect(graph.books.some(book => book.id === 'goryeo-tripitaka-variants' && book.year === 2000 && book.author === '李圭甲' && book.entries === 29478)).toBe(true)
    expect(graph.books.some(book => book.id === 'tu-dien-chu-nom-2006' && book.year === 2006 && book.author === '阮光紅')).toBe(true)
    expect(graph.books.some(book => book.id === 'hanhan-daesajeon' && book.year === 2008)).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'kokuji-jiten' && edge.cited === 'dai-kanwa' && edge.kind === 'quotes' && edge.sourceId === 'kokuji-jiten-bib')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'goryeo-tripitaka-variants' && edge.cited === 'kangxi' && edge.kind === 'derived' && edge.sourceId === 'goryeo-tripitaka-bib')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'goryeo-tripitaka-variants' && edge.cited === 'hydzd' && edge.kind === 'quotes' && edge.sourceId === 'goryeo-tripitaka-bib')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'goryeo-tripitaka-variants' && edge.cited === 'huilin-yinyi')).toBe(false)
    expect(graph.edges.some(edge => edge.citing === 'goryeo-tripitaka-variants' && edge.cited === 'longkan')).toBe(false)
    expect(graph.edges.some(edge => edge.citing === 'tu-dien-chu-nom-2006' && edge.cited === 'kangxi' && edge.kind === 'derived' && edge.sourceId === 'tu-dien-chu-nom-bib')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'hanhan-daesajeon' && edge.cited === 'jeonun-okpyeon' && edge.kind === 'derived' && edge.sourceId === 'hanhan-daesajeon-bib')).toBe(true)
    expect(zihai2026Edges.some(edge => edge.cited === 'kokuji-jiten' && edge.kind === 'quotes' && edge.sourceId === 'zihai-2026-bib')).toBe(true)
    expect(zihai2026Edges.some(edge => edge.cited === 'goryeo-tripitaka-variants' && edge.kind === 'quotes' && edge.sourceId === 'zihai-2026-bib')).toBe(true)
    expect(zihai2026Edges.some(edge => edge.cited === 'tu-dien-chu-nom-2006' && edge.kind === 'quotes' && edge.sourceId === 'zihai-2026-bib')).toBe(true)
    expect(zihai2026Edges.some(edge => edge.cited === 'hanhan-daesajeon' && edge.kind === 'quotes' && edge.sourceId === 'zihai-2026-bib')).toBe(true)

    // Classical phonology gloss lineage (earlier yinyi works -> Jingdian Shiwen 583 -> Wujing Wenzi / Qunjing Yinbian 1037 -> Jiyun 1039).
    expect(graph.sources.some(source => source.id === 'shiwen-xulu')).toBe(true)
    expect(graph.sources.some(source => source.id === 'shiwen-zhouli')).toBe(true)
    expect(graph.sources.some(source => source.id === 'qunjing-yinbian-xu')).toBe(true)
    expect(graph.books.some(book => book.id === 'zhengzhong-zhouguanjiegu' && book.year === 80 && book.author === '鄭眾')).toBe(true)
    expect(graph.books.some(book => book.id === 'sunyan-eryayin' && book.year === 230 && book.author === '孫炎')).toBe(true)
    expect(graph.books.some(book => book.id === 'guopu-eryayin' && book.year === 310 && book.author === '郭璞')).toBe(true)
    expect(graph.books.some(book => book.id === 'ligui-zhujingyin' && book.year === 350 && book.author === '李軌')).toBe(true)
    expect(graph.books.some(book => book.id === 'xumiao-wujingyin' && book.year === 380 && book.author === '徐邈')).toBe(true)
    expect(graph.books.some(book => book.id === 'liuchangzong-sanliyin' && book.year === 390 && book.author === '劉昌宗')).toBe(true)
    expect(graph.books.some(book => book.id === 'shenzhong-shiliyinyi' && book.year === 555 && book.author === '沈重')).toBe(true)
    expect(graph.books.some(book => book.id === 'guyewang-eryayin' && book.year === 560 && book.author === '顧野王')).toBe(true)
    expect(graph.books.some(book => book.id === 'jingdian-shiwen' && book.year === 583 && book.author === '陸德明')).toBe(true)
    expect(graph.books.some(book => book.id === 'qunjing-yinbian' && book.year === 1037 && book.author === '賈昌朝')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'sunyan-eryayin' && edge.cited === 'erya' && edge.kind === 'base' && edge.sourceId === 'shiwen-xulu')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'guopu-eryayin' && edge.cited === 'erya' && edge.kind === 'base' && edge.sourceId === 'shiwen-xulu')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'guyewang-eryayin' && edge.cited === 'erya' && edge.kind === 'base' && edge.sourceId === 'shiwen-xulu')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'jingdian-shiwen' && edge.cited === 'sunyan-eryayin' && edge.kind === 'derived' && edge.sourceId === 'shiwen-xulu')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'jingdian-shiwen' && edge.cited === 'guopu-eryayin' && edge.kind === 'derived' && edge.sourceId === 'shiwen-xulu')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'jingdian-shiwen' && edge.cited === 'ligui-zhujingyin' && edge.kind === 'derived' && edge.sourceId === 'shiwen-xulu')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'jingdian-shiwen' && edge.cited === 'xumiao-wujingyin' && edge.kind === 'derived' && edge.sourceId === 'shiwen-xulu')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'jingdian-shiwen' && edge.cited === 'liuchangzong-sanliyin' && edge.kind === 'derived' && edge.sourceId === 'shiwen-xulu')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'jingdian-shiwen' && edge.cited === 'shenzhong-shiliyinyi' && edge.kind === 'derived' && edge.sourceId === 'shiwen-xulu')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'jingdian-shiwen' && edge.cited === 'guyewang-eryayin' && edge.kind === 'derived' && edge.sourceId === 'shiwen-xulu')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'jingdian-shiwen' && edge.cited === 'erya' && edge.kind === 'derived' && edge.sourceId === 'shiwen-xulu')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'jingdian-shiwen' && edge.cited === 'sancang' && edge.kind === 'quotes' && edge.sourceId === 'shiwen-xulu')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'jingdian-shiwen' && edge.cited === 'shuowen' && edge.kind === 'quotes' && edge.sourceId === 'shiwen-xulu')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'jingdian-shiwen' && edge.cited === 'guangya' && edge.kind === 'quotes' && edge.sourceId === 'shiwen-xulu')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'jingdian-shiwen' && edge.cited === 'zhengzhong-zhouguanjiegu' && edge.kind === 'quotes' && edge.sourceId === 'shiwen-zhouli')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'wujing-wenzi' && edge.cited === 'jingdian-shiwen' && edge.kind === 'derived' && edge.sourceId === 'wujing-wenzi-xu')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'qunjing-yinbian' && edge.cited === 'jingdian-shiwen' && edge.kind === 'base' && edge.sourceId === 'qunjing-yinbian-xu')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'qunjing-yinbian' && edge.cited === 'shuowen' && edge.kind === 'derived' && edge.sourceId === 'qunjing-yinbian-xu')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'jiyun' && edge.cited === 'qunjing-yinbian' && edge.kind === 'derived' && edge.sourceId === 'qunjing-yinbian-xu')).toBe(true)

    // Early Song 43-table rime tables (Yunjing 1161 and Tongzhi Qiyinlue 1161).
    expect(graph.sources.some(source => source.id === 'riben-fangshuzhi-4')).toBe(true)
    expect(graph.books.some(book => book.id === 'yunjing' && book.year === 1161)).toBe(true)
    expect(graph.books.some(book => book.id === 'qiyinlue' && book.year === 1161 && book.author === '鄭樵')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'yunjing' && edge.cited === 'guangyun' && edge.kind === 'derived' && edge.sourceId === 'riben-fangshuzhi-4')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'qiyinlue' && edge.cited === 'guangyun' && edge.kind === 'derived' && edge.sourceId === 'riben-fangshuzhi-4')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'qiyinlue' && edge.cited === 'yunjing' && edge.kind === 'aligned' && edge.sourceId === 'riben-fangshuzhi-4')).toBe(true)

    // Qieyun manuscript witnesses aligned in Suzuki's 切韻諸本輯覽 (S.2055 切二, S.2071 切三, P.2011 王一, 王二).
    expect(graph.sources.some(source => source.id === 'suzukish-qieyun')).toBe(true)
    expect(graph.books.some(book => book.id === 'qie2' && book.year === 677)).toBe(true)
    expect(graph.books.some(book => book.id === 'qie3' && book.year === 677)).toBe(true)
    expect(graph.books.some(book => book.id === 'wang1' && book.year === 706)).toBe(true)
    expect(graph.books.some(book => book.id === 'wang2' && book.year === 706)).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'qie2' && edge.cited === 'qieyun' && edge.kind === 'base' && edge.sourceId === 'suzukish-qieyun')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'qie3' && edge.cited === 'qieyun' && edge.kind === 'base' && edge.sourceId === 'suzukish-qieyun')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'wang1' && edge.cited === 'qieyun' && edge.kind === 'base' && edge.sourceId === 'suzukish-qieyun')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'wang2' && edge.cited === 'qieyun' && edge.kind === 'base' && edge.sourceId === 'suzukish-qieyun')).toBe(true)

    // Tang–Song–Jin–Yuan–Ming rhyme-book backbone (Tangyun, Libu Yunlue, Zengyun, Wuyin Jiyun, Yunhui, Hongwu Zhengyun, Pianyun Guanzhuji).
    expect(graph.sources.some(source => source.id === 'tangyun-xu')).toBe(true)
    expect(graph.sources.some(source => source.id === 'siku-yugong-zhinan')).toBe(true)
    expect(graph.sources.some(source => source.id === 'siku-wuyin-jixun')).toBe(true)
    expect(graph.sources.some(source => source.id === 'siku-zengyun')).toBe(true)
    expect(graph.sources.some(source => source.id === 'siku-yunhui')).toBe(true)
    expect(graph.sources.some(source => source.id === 'siku-hongwu-zhengyun')).toBe(true)
    expect(graph.books.some(book => book.id === 'libu-yunlue' && book.year === 1037)).toBe(true)
    expect(graph.books.some(book => book.id === 'zengyun' && book.year === 1162)).toBe(true)
    expect(graph.books.some(book => book.id === 'pianyunguazhu' && book.year === 1498)).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'tangyun' && edge.cited === 'qieyun' && edge.kind === 'base' && edge.sourceId === 'tangyun-xu')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'libu-yunlue' && edge.cited === 'guangyun' && edge.kind === 'derived' && edge.sourceId === 'siku-wuyin-jixun')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'zengyun' && edge.cited === 'libu-yunlue' && edge.kind === 'base' && edge.sourceId === 'siku-zengyun')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'zengyun' && edge.cited === 'guangyun' && edge.kind === 'derived' && edge.sourceId === 'siku-zengyun')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'zengyun' && edge.cited === 'jiyun' && edge.kind === 'derived' && edge.sourceId === 'siku-zengyun')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'wuyin-jixun' && edge.cited === 'guangyun' && edge.kind === 'base' && edge.sourceId === 'siku-wuyin-jixun')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'wuyin-jixun' && edge.cited === 'jiyun' && edge.kind === 'derived' && edge.sourceId === 'siku-wuyin-jixun')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'yunhui' && edge.cited === 'libu-yunlue' && edge.kind === 'base' && edge.sourceId === 'siku-yunhui')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'yunhui' && edge.cited === 'zengyun' && edge.kind === 'derived' && edge.sourceId === 'siku-yunhui')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'yunhui' && edge.cited === 'wuyin-jixun' && edge.kind === 'derived' && edge.sourceId === 'siku-yunhui')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'hongwu-zhengyun' && edge.cited === 'zengyun' && edge.kind === 'base' && edge.sourceId === 'siku-hongwu-zhengyun')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'pianyunguazhu' && edge.cited === 'wuyin-pianhai' && edge.kind === 'derived' && edge.sourceId === 'oi-2024' && edge.page === 'p. 3')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'pianyunguazhu' && edge.cited === 'wuyin-jixun' && edge.kind === 'derived' && edge.sourceId === 'oi-2024' && edge.page === 'p. 3')).toBe(true)

    // Muromachi–Edo Japanese Wagokuhen (倭玉篇 / 新刊倭玉篇) descending from Song Daguang Yihui Yupian.
    expect(graph.sources.some(source => source.id === 'nakada-kita-1966')).toBe(true)
    expect(graph.books.some(book => book.id === 'wagokuhen' && book.year === 1489 && book.family === 'japan')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'wagokuhen' && edge.cited === 'syp' && edge.kind === 'base' && edge.sourceId === 'nakada-kita-1966')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'wagokuhen' && edge.cited === 'tsj' && edge.kind === 'derived' && edge.sourceId === 'nakada-kita-1966')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'wagokuhen' && edge.cited === 'krm' && edge.kind === 'derived' && edge.sourceId === 'nakada-kita-1966')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'wagokuhen' && edge.cited === 'longkan' && edge.kind === 'derived' && edge.sourceId === 'nakada-kita-1966')).toBe(true)

    // Oiwamoto (2004, p. 113): upper-register Yunlü in Aotou Haipian Xinjing abridges Hongwu Zhengyun.
    expect(graph.edges.some(edge => edge.citing === 'hp-aotou-xinjing' && edge.cited === 'hongwu-zhengyun' && edge.kind === 'derived' && edge.sourceId === 'oiwamoto-2004')).toBe(true)

    // Sawndip (Old Zhuang) lexicographical lineage.
    expect(graph.sources.some(source => source.id === 'wei-1953')).toBe(true)
    expect(graph.sources.some(source => source.id === 'gz-1989-pub')).toBe(true)
    expect(graph.sources.some(source => source.id === 'gz-2012-pub')).toBe(true)
    expect(graph.sources.some(source => source.id === 'holm-2013-pub')).toBe(true)
    expect(graph.sources.some(source => source.id === 'tay-nom-2003-pub')).toBe(true)
    expect(graph.sources.some(source => source.id === 'gz-2024-pub')).toBe(true)
    expect(graph.sources.some(source => source.id === 'unihan-tr38')).toBe(true)
    expect(graph.sources.some(source => source.id === 'sawndip-tables')).toBe(true)
    expect(graph.books.some(book => book.id === 'gz-1989' && book.year === 1989 && book.family === 'sawndip')).toBe(true)
    expect(graph.books.some(book => book.id === 'gz-2012' && book.year === 2012 && book.family === 'sawndip')).toBe(true)
    expect(graph.books.some(book => book.id === 'holm-2013' && book.year === 2013 && book.family === 'sawndip')).toBe(true)
    expect(graph.books.some(book => book.id === 'gz-dazidian-2024' && book.year === 2024 && book.family === 'sawndip')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'gz-2012' && edge.cited === 'gz-1989' && edge.kind === 'base' && edge.sourceId === 'gz-2012-pub')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'unihan-gz' && edge.cited === 'gz-1989' && edge.kind === 'base' && edge.sourceId === 'unihan-tr38')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'gz-dazidian-2024' && edge.cited === 'gz-1989' && edge.kind === 'derived' && edge.sourceId === 'gz-2024-pub')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'holm-2013' && edge.cited === 'tay-nom-2003' && edge.kind === 'quotes' && edge.sourceId === 'holm-2013-pub')).toBe(true)
    expect(graph.edges.some(edge => edge.citing === 'sawndip-tables-2026' && edge.cited === 'gz-dazidian-2024' && edge.kind === 'derived' && edge.sourceId === 'sawndip-tables')).toBe(true)
  })
})

describe('filterGraph, bookRelations, and layoutGraph', () => {
  test('filters cleanly by view, focus neighborhood, and search query', () => {
    const corpus = filterGraph(graph, { view: 'corpus' })
    expect(corpus.edges.every(edge => edge.tier === 'corpus')).toBe(true)
    expect(corpus.books.length).toBeGreaterThan(10)

    const haipian = filterGraph(graph, { view: 'haipian' })
    expect(haipian.books.some(book => book.id === 'hp-xinjiao-zhiyin')).toBe(true)
    expect(haipian.books.some(book => book.id === 'wuyin-pianhai')).toBe(true)

    const sawndip = filterGraph(graph, { view: 'sawndip' })
    expect(sawndip.books.length).toBe(11)
    expect(sawndip.books.some(book => book.id === 'zihai-2026')).toBe(true)
    expect(sawndip.books.every(book => book.family === 'sawndip' || book.id === 'zihai-2026')).toBe(true)
    expect(sawndip.books.some(book => book.id === 'gz-1989')).toBe(true)
    expect(sawndip.books.some(book => book.id === 'gz-dazidian-2024')).toBe(true)
    expect(sawndip.edges.some(edge => edge.citing === 'unihan-gz' && edge.cited === 'gz-1989')).toBe(true)

    const ego = filterGraph(graph, { view: 'all', focusId: 'kangxi', focusOnly: true })
    expect(ego.books.some(book => book.id === 'kangxi')).toBe(true)
    expect(ego.edges.some(edge => edge.citing === 'kangxi' && edge.cited === 'shuowen')).toBe(true)
    expect(ego.edges.every(edge => edge.citing === 'kangxi' || edge.cited === 'kangxi')).toBe(true)

    const corpusEgo = filterGraph(graph, { view: 'corpus', focusId: 'guangyun', focusOnly: true })
    expect(corpusEgo.edges.some(edge => edge.citing === 'guangyun' && edge.cited === 'shuowen')).toBe(true)
    expect(corpusEgo.edges.every(edge => edge.tier === 'corpus' && (edge.citing === 'guangyun' || edge.cited === 'guangyun'))).toBe(true)

    // Focus stays inside the active view: a bibliographic-only book does not leak into Corpus view.
    const excludedFocus = filterGraph(graph, { view: 'corpus', focusId: 'hydzd', focusOnly: true })
    expect(excludedFocus.books.some(book => book.id === 'hydzd')).toBe(false)

    const search = filterGraph(graph, { view: 'all', query: '龍龕' })
    expect(search.books.some(book => book.id === 'longkan')).toBe(true)
    const simpSearch = filterGraph(graph, { view: 'all', query: '龙龛' })
    expect(simpSearch.books.some(book => book.id === 'longkan')).toBe(true)
    expect(filterGraph(graph, { view: 'all', query: '洪武正韵玉键' }).books.some(book => book.id === 'hongwu-yujian')).toBe(true)
    expect(filterGraph(graph, { view: 'all', query: '周家栋' }).books.some(book => book.id === 'hongwu-huibian')).toBe(true)
    expect(filterGraph(graph, { view: 'all', query: '孙强' }).books.some(book => book.id === 'sunqiang-yupian')).toBe(true)
    expect(filterGraph(graph, { view: 'all', query: '秘祥' }).books.some(book => book.id === 'leiyu-pianhai')).toBe(true)
    expect(filterGraph(graph, { view: 'all', query: '邢准' }).books.some(book => book.id === 'xinxiu-yupian')).toBe(true)
    expect(filterGraph(graph, { view: 'all', query: '韩孝彦' }).books.some(book => book.id === 'han-wuyin-pian')).toBe(true)
    expect(filterGraph(graph, { view: 'all', query: '重编改并五音篇' }).books.some(book => book.id === 'wuyin-pianhai')).toBe(true)
    const noEdges = { ...graph, edges: [] }
    expect(filterGraph(noEdges, { view: 'all', query: '礼部韵略' }).books.map(book => book.id)).toEqual(['libu-yunlue', 'zengyun'])
    expect(filterGraph(noEdges, { view: 'all', query: '增修互注礼部韵略' }).books.map(book => book.id)).toEqual(['zengyun'])
    expect(filterGraph(noEdges, { view: 'all', query: '增韵' }).books.map(book => book.id)).toEqual(['zengyun'])
    expect(filterGraph(noEdges, { view: 'all', query: '毛晃' }).books.map(book => book.id)).toEqual(['zengyun'])
    expect(filterGraph(noEdges, { view: 'all', query: '丁度' }).books.map(book => book.id)).toEqual(['libu-yunlue', 'jiyun'])
    expect(filterGraph(noEdges, { view: 'all', query: '韵集' }).books.map(book => book.id)).toEqual(['yunji'])
    expect(filterGraph(noEdges, { view: 'all', query: '吕静' }).books.map(book => book.id)).toEqual(['yunji'])
    expect(filterGraph(noEdges, { view: 'all', query: '广雅' }).books.map(book => book.id)).toEqual(['guangya', 'guangya-shuzheng'])
    expect(filterGraph(noEdges, { view: 'all', query: '三苍' }).books.map(book => book.id)).toEqual(['sancang'])
    expect(filterGraph(noEdges, { view: 'all', query: '三仓' }).books.map(book => book.id)).toEqual(['sancang'])
    expect(filterGraph(noEdges, { view: 'all', query: '新刊倭玉篇' }).books.map(book => book.id)).toEqual(['wagokuhen'])
    expect(filterGraph(noEdges, { view: 'all', query: '和玉篇' }).books.map(book => book.id)).toEqual(['wagokuhen'])
    expect(filterGraph(noEdges, { view: 'all', query: '长孙讷言' }).books.map(book => book.id)).toEqual(['qie2'])
    expect(filterGraph(noEdges, { view: 'all', query: 'S.2071' }).books.map(book => book.id)).toEqual(['qie3'])
    expect(filterGraph(noEdges, { view: 'all', query: '裴务齐' }).books.map(book => book.id)).toEqual(['wang2'])
    expect(filterGraph(noEdges, { view: 'all', query: '张参' }).books.map(book => book.id)).toEqual(['wujing-wenzi'])
    expect(filterGraph(noEdges, { view: 'all', query: '九经字样' }).books.map(book => book.id)).toEqual(['jiujing-ziyang'])
    expect(filterGraph(noEdges, { view: 'all', query: '大唐众经音义' }).books.map(book => book.id)).toEqual(['xuanying-yinyi'])
    expect(filterGraph(noEdges, { view: 'all', query: '慧琳音义' }).books.map(book => book.id)).toEqual(['huilin-yinyi'])
    expect(filterGraph(noEdges, { view: 'all', query: '续一切经音义' }).books.map(book => book.id)).toEqual(['xilin-yinyi'])
    expect(filterGraph(noEdges, { view: 'all', query: '毕拱辰' }).books.map(book => book.id)).toEqual(['yunlue-huitong'])
    expect(filterGraph(noEdges, { view: 'all', query: '韵略汇通' }).books.map(book => book.id)).toEqual(['yunlue-huitong'])
    expect(filterGraph(noEdges, { view: 'all', query: '王念孙' }).books.map(book => book.id)).toEqual(['guangya-shuzheng'])
    expect(filterGraph(noEdges, { view: 'all', query: '段玉裁' }).books.map(book => book.id)).toEqual(['shuowen-duanzhu'])
    expect(filterGraph(noEdges, { view: 'all', query: '朱骏声' }).books.map(book => book.id)).toEqual(['shuowen-tongxun-dingsheng'])
    expect(filterGraph(noEdges, { view: 'all', query: '切韵指掌图' }).books.map(book => book.id)).toEqual(['qieyun-zhizhangtu'])
    expect(filterGraph(noEdges, { view: 'all', query: '四声等子' }).books.map(book => book.id)).toEqual(['sisheng-dengzi'])
    expect(filterGraph(noEdges, { view: 'all', query: '刘鉴' }).books.map(book => book.id)).toEqual(['qieyun-zhinan'])
    expect(filterGraph(noEdges, { view: 'all', query: '孙炎尔雅音' }).books.map(book => book.id)).toEqual(['sunyan-eryayin'])
    expect(filterGraph(noEdges, { view: 'all', query: '周官解诂' }).books.map(book => book.id)).toEqual(['zhengzhong-zhouguanjiegu'])
    expect(filterGraph(noEdges, { view: 'all', query: '司农音' }).books.map(book => book.id)).toEqual(['zhengzhong-zhouguanjiegu'])
    expect(filterGraph(noEdges, { view: 'all', query: '郑众' }).books.map(book => book.id)).toEqual(['zhengzhong-zhouguanjiegu'])
    expect(filterGraph(noEdges, { view: 'all', query: '尔雅音图赞' }).books.map(book => book.id)).toEqual(['guopu-eryayin'])
    expect(filterGraph(noEdges, { view: 'all', query: '李轨' }).books.map(book => book.id)).toEqual(['ligui-zhujingyin'])
    expect(filterGraph(noEdges, { view: 'all', query: '五经音' }).books.map(book => book.id)).toEqual(['xumiao-wujingyin'])
    expect(filterGraph(noEdges, { view: 'all', query: '刘昌宗' }).books.map(book => book.id)).toEqual(['liuchangzong-sanliyin'])
    expect(filterGraph(noEdges, { view: 'all', query: '毛诗音义' }).books.map(book => book.id)).toEqual(['shenzhong-shiliyinyi'])
    expect(filterGraph(noEdges, { view: 'all', query: '顾野王尔雅音' }).books.map(book => book.id)).toEqual(['guyewang-eryayin'])
    expect(filterGraph(noEdges, { view: 'all', query: '汗简' }).books.map(book => book.id)).toEqual(['hanjian'])
    expect(filterGraph(noEdges, { view: 'all', query: '复古编' }).books.map(book => book.id)).toEqual(['fugubian'])
    expect(filterGraph(noEdges, { view: 'all', query: '经典释文' }).books.map(book => book.id)).toEqual(['jingdian-shiwen'])
    expect(filterGraph(noEdges, { view: 'all', query: '贾昌朝' }).books.map(book => book.id)).toEqual(['qunjing-yinbian'])
    expect(filterGraph(noEdges, { view: 'all', query: '韵镜' }).books.map(book => book.id)).toEqual(['yunjing'])
    expect(filterGraph(noEdges, { view: 'all', query: '郑樵' }).books.map(book => book.id)).toEqual(['qiyinlue'])
    expect(filterGraph(noEdges, { view: 'all', query: '桂馥' }).books.map(book => book.id)).toEqual(['shuowen-yizheng'])
    expect(filterGraph(noEdges, { view: 'all', query: '说文句读' }).books.map(book => book.id)).toEqual(['shuowen-judou'])
    expect(filterGraph(noEdges, { view: 'all', query: '邵晋涵' }).books.map(book => book.id)).toEqual(['erya-zhengyi'])
    expect(filterGraph(noEdges, { view: 'all', query: '尔雅义疏' }).books.map(book => book.id)).toEqual(['erya-yishu'])
    expect(filterGraph(noEdges, { view: 'all', query: '徐锴' }).books.map(book => book.id)).toEqual(['shuowen-xiaoxu'])
    expect(filterGraph(noEdges, { view: 'all', query: '徐铉' }).books.map(book => book.id)).toEqual(['shuowen-daxu'])
    expect(filterGraph(noEdges, { view: 'all', query: '陆费逵' }).books.map(book => book.id)).toEqual(['zhonghua-dazidian'])
    expect(filterGraph(noEdges, { view: 'all', query: '诸桥辙次' }).books.map(book => book.id)).toEqual(['dai-kanwa'])
    expect(filterGraph(noEdges, { view: 'all', query: '中文大辞典' }).books.map(book => book.id)).toEqual(['zhongwen-dacidian'])
    expect(filterGraph(noEdges, { view: 'all', query: '东国正韵' }).books.map(book => book.id)).toEqual(['dongguk-jeongun'])
    expect(filterGraph(noEdges, { view: 'all', query: '崔世珍' }).books.map(book => book.id)).toEqual(['unhoe-okpyeon'])
    expect(filterGraph(noEdges, { view: 'all', query: '全韵玉篇' }).books.map(book => book.id)).toEqual(['jeonun-okpyeon'])
    expect(filterGraph(noEdges, { view: 'all', query: '徐中舒' }).books.map(book => book.id)).toEqual(['jiaguwen-zidian'])
    expect(filterGraph(noEdges, { view: 'all', query: '字海（2026）' }).books.map(book => book.id)).toEqual(['zihai-2026'])
    expect(filterGraph(noEdges, { view: 'all', query: '古壮字大字典' }).books.map(book => book.id)).toEqual(['gz-dazidian-2024'])
    expect(filterGraph(noEdges, { view: 'all', query: '韦庆稳' }).books.map(book => book.id)).toEqual(['wei-fangkuai-1953'])
    expect(filterGraph(noEdges, { view: 'all', query: '苏永勤' }).books.map(book => book.id)).toEqual(['gz-1989'])
    expect(filterGraph(noEdges, { view: 'all', query: '贺大卫' }).books.map(book => book.id)).toEqual(['holm-2013'])
    expect(filterGraph(noEdges, { view: 'all', query: '岱族喃字词典' }).books.map(book => book.id)).toEqual(['tay-nom-2003'])

    // Backbone view includes Xiangjiao Pianhai -> Zihui and the Hongwu Zhengyun -> Yujian -> Huibian branch,
    // and keeps the Sawndip branch in its dedicated view and All.
    const backbone = filterGraph(graph, { view: 'backbone' })
    expect(backbone.books.some(book => book.family === 'sawndip')).toBe(false)
    expect(backbone.books.some(book => book.id === 'hp-xiangjiao-pianhai')).toBe(true)
    expect(backbone.books.some(book => book.id === 'hongwu-yujian')).toBe(true)
    expect(backbone.books.some(book => book.id === 'hongwu-huibian')).toBe(true)
    expect(backbone.edges.some(edge => edge.citing === 'zihui' && edge.cited === 'hp-xiangjiao-pianhai')).toBe(true)
    expect(backbone.edges.some(edge => edge.citing === 'hongwu-huibian' && edge.cited === 'hongwu-yujian')).toBe(true)

    // Bare Japanese reading labels (和名) must not create false KRM -> Wamyō Ruijushō edges.
    expect(graph.edges.some(edge => edge.citing === 'krm' && edge.cited === 'wamyo' && edge.tier === 'corpus')).toBe(false)

    // Deep-linked books outside the current view switch to the narrowest view that contains them.
    expect(preferredViewForBook(graph, 'guangyun', 'corpus')).toBe('corpus')
    expect(preferredViewForBook(graph, 'wagokuhen', 'corpus')).toBe('backbone')
    expect(preferredViewForBook(graph, 'zengyun', 'corpus')).toBe('backbone')
    expect(preferredViewForBook(graph, 'qie2', 'corpus')).toBe('backbone')
    expect(preferredViewForBook(graph, 'hp-xinjiao-zhiyin', 'corpus')).toBe('haipian')
    expect(preferredViewForBook(graph, 'wagokuhen', 'all')).toBe('all')
    expect(preferredViewForBook(graph, 'unknown-book', 'corpus')).toBe('corpus')
  })

  test('edgeKey distinguishes tiers and parallel edges get distinct vertical coordinates', () => {
    const a = { citing: 'syp', cited: 'yyp', kind: /** @type {const} */ ('quotes'), tier: /** @type {const} */ ('corpus'), sourceId: 'hdic' }
    const b = { citing: 'syp', cited: 'yyp', kind: /** @type {const} */ ('aligned'), tier: /** @type {const} */ ('corpus'), sourceId: 'hdic' }
    const c = { citing: 'syp', cited: 'yyp', kind: /** @type {const} */ ('quotes'), tier: /** @type {const} */ ('bibliographic'), sourceId: 'hdic' }
    expect(edgeKey(a)).not.toBe(edgeKey(c))

    const pairBooks = graph.books.filter(book => book.id === 'syp' || book.id === 'yyp')
    const laid = layoutGraph(pairBooks, [a, b])
    expect(laid.edges.length).toBe(2)
    expect(laid.edges[0].fromY).not.toBe(laid.edges[1].fromY)
  })

  test('routes same-column edges cleanly via vertical connectors and right-gutter arcs', () => {
    /** @type {import('../src/dictionary-graph.js').GraphBook[]} */
    const cycleBooks = [
      { id: 'a', title: 'Book A', year: 1000, period: 'Song', family: 'song-liao-jin' },
      { id: 'b', title: 'Book B', year: 1001, period: 'Song', family: 'song-liao-jin' },
      { id: 'c', title: 'Book C', year: 1002, period: 'Song', family: 'song-liao-jin' },
    ]
    // Mutual cycle forces all three nodes into column 0, exercising both adjacent (a->b) and non-adjacent (a->c) same-column routing.
    /** @type {import('../src/dictionary-graph.js').GraphEdge[]} */
    const cycleEdges = [
      { cited: 'a', citing: 'b', kind: 'aligned', tier: 'corpus', sourceId: 'hdic' },
      { cited: 'b', citing: 'c', kind: 'aligned', tier: 'corpus', sourceId: 'hdic' },
      { cited: 'c', citing: 'a', kind: 'aligned', tier: 'corpus', sourceId: 'hdic' },
    ]
    const laid = layoutGraph(cycleBooks, cycleEdges)
    expect(laid.nodes.every(n => n.col === 0)).toBe(true)
    const ab = laid.edges.find(e => e.edge.cited === 'a' && e.edge.citing === 'b')
    const ca = laid.edges.find(e => e.edge.cited === 'c' && e.edge.citing === 'a')
    expect(ab).toBeDefined()
    expect(ca).toBeDefined()
    // Adjacent same-column edge connects bottom-center to top-center vertically.
    expect(ab?.path).toMatch(/^M \S+ \S+ L \S+ \S+$/)
    expect(ab?.fromX).toBe(ab?.toX)
    // Non-adjacent same-column edge routes via right-gutter cubic arc and expands canvas width.
    expect(ca?.path).toMatch(/^M \S+ \S+ C /)
    expect(ca?.fromX).toBe(ca?.toX)
    expect(laid.width).toBeGreaterThan(204)
  })

  test('returns upstream and downstream relations and deterministic left-to-right layout', () => {
    const rel = bookRelations(graph, 'guangyun')
    expect(rel.upstream.some(item => item.book.id === 'shuowen')).toBe(true)
    expect(rel.downstream.some(item => item.book.id === 'kangxi')).toBe(true)

    const sub = filterGraph(graph, { view: 'corpus' })
    const laid = layoutGraph(sub.books, sub.edges)
    expect(laid.nodes.length).toBe(sub.books.length)
    expect(laid.edges.length).toBe(sub.edges.length)
    expect(laid.width).toBeGreaterThan(0)
    expect(laid.height).toBeGreaterThan(0)
    expect(laid.columns.length).toBeGreaterThan(2)
    const byId = new Map(laid.nodes.map(node => [node.book.id, node]))
    for (const item of laid.edges) {
      expect(edgeKey(item.edge)).toBe(item.key)
      expect(byId.get(item.edge.cited).col).toBeLessThan(byId.get(item.edge.citing).col)
    }
    // Chronological alignment keeps Song-Jin lexica (五音篇海 1208) to the right of Han lexica (說文解字 100).
    expect(byId.get('wuyin-pianhai').col).toBeGreaterThan(byId.get('shuowen').col)

    // Variable per-node heights keep stacked nodes non-overlapping within every column.
    const taller = layoutGraph(sub.books, sub.edges, { nodeHeight: book => (book.id === 'guangyun' ? 76 : 44) })
    const tallerByCol = new Map()
    for (const node of taller.nodes) {
      const list = tallerByCol.get(node.col) ?? []
      list.push(node)
      tallerByCol.set(node.col, list)
    }
    for (const list of tallerByCol.values()) {
      list.sort((a, b) => a.y - b.y)
      for (let i = 1; i < list.length; i++) {
        expect(list[i].y).toBeGreaterThanOrEqual(list[i - 1].y + list[i - 1].h + 18)
      }
    }
    expect(taller.nodes.find(n => n.book.id === 'guangyun')?.h).toBe(76)

    // Single-node terminal columns (e.g. Zihai 2026 in backbone view) relax vertically toward their
    // incoming neighbors instead of being pinned to the top edge of the canvas.
    const bb = filterGraph(graph, { view: 'backbone' })
    const bbLaid = layoutGraph(bb.books, bb.edges)
    const zihaiNode = bbLaid.nodes.find(n => n.book.id === 'zihai-2026')
    expect(zihaiNode).toBeDefined()
    expect(zihaiNode.y).toBeGreaterThan(bbLaid.height * 0.25)
    // Tradition bands inside a shared column receive a wider vertical gap (>= 38px) than same-band rows.
    const bbByCol = new Map()
    for (const node of bbLaid.nodes) {
      const list = bbByCol.get(node.col) ?? []
      list.push(node)
      bbByCol.set(node.col, list)
    }
    let sawBandGap = false
    for (const list of bbByCol.values()) {
      list.sort((a, b) => a.y - b.y)
      for (let i = 1; i < list.length; i++) {
        const prevBand = list[i - 1].book.family === 'japan' || list[i - 1].book.period === 'Joseon' ? 2 : list[i - 1].book.family === 'haipian' ? 1 : 0
        const curBand = list[i].book.family === 'japan' || list[i].book.period === 'Joseon' ? 2 : list[i].book.family === 'haipian' ? 1 : 0
        expect(curBand).toBeGreaterThanOrEqual(prevBand)
        if (curBand > prevBand) {
          expect(list[i].y - (list[i - 1].y + list[i - 1].h)).toBeGreaterThanOrEqual(38)
          sawBandGap = true
        }
      }
    }
    expect(sawBandGap).toBe(true)
  })

  test('scrollTargetForNode centers selected nodes and clamps within scroll bounds', () => {
    // Centers a node located far to the right inside a scaled scrollable viewport.
    expect(scrollTargetForNode(
      { x: 2000, y: 300, w: 180, h: 48 },
      { scale: 0.62, viewportWidth: 1000, viewportHeight: 480, contentWidth: 2200, contentHeight: 900, paddingX: 12, paddingY: 12 },
    )).toEqual({ left: 808, top: 0 })

    // Clamps to 0 when the node is near the top-left origin.
    expect(scrollTargetForNode(
      { x: 12, y: 40, w: 180, h: 48 },
      { scale: 1, viewportWidth: 1000, viewportHeight: 480, contentWidth: 2200, contentHeight: 900, paddingX: 12, paddingY: 12 },
    )).toEqual({ left: 0, top: 0 })

    // Clamps to max scroll bounds when the node is at the bottom-right corner.
    expect(scrollTargetForNode(
      { x: 2800, y: 1200, w: 180, h: 48 },
      { scale: 1, viewportWidth: 1000, viewportHeight: 480, contentWidth: 3000, contentHeight: 1300, paddingX: 12, paddingY: 12 },
    )).toEqual({ left: 2000, top: 820 })
  })
})
