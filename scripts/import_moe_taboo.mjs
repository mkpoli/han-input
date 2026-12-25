// bun scripts/import_moe_taboo.mjs [page1.html page2.html page3.html]
// Reads which characters the Ministry of Education's 避諱字參考表 lists for each ruler into data/moe-taboo.json.
import { readFileSync, writeFileSync } from 'node:fs'

const URL = 'https://dict.variants.moe.edu.tw/appendix.jsp?ID=15'

// Names the table writes differently from data/taboo.json, or rulers whose rows go by an earlier name.
/** @type {Record<string, string[]>} */
const NAMES = {
  李昂: ['李昂', '李涵'],
  李炎: ['李炎', '李瀍'],
  奕佇: ['奕詝'],
  趙眘: ['趙眘', '趙昚'],
  趙叡: ['趙禥'],
  趙脁: ['趙朓'],
}

/**
 * The rulers of one page with the characters listed for each. Characters the page shows as pictures are left out.
 * @param {string} page
 */
export function parseMoeTaboo(page) {
  /** @type {{ page: number, names: string[], chars: string }[]} */
  const rulers = []
  const number = Number(page.match(/\[(\d)\/3\]/)?.[1])
  if (!number) throw new Error('Unrecognized MOE appendix page')
  for (const [, row] of page.matchAll(/<tr id=av\d+>(.*?)<\/tr>/gs)) {
    const [who, listed] = [...row.matchAll(/<div class='' [^>]*>(.*?)<\/div>/gs)].map(match => match[1].replace(/<br\/?>/g, ' ').replace(/<[^>]+>/g, ''))
    const chars = [...new Set((listed ?? '').split('、').map(char => char.trim().replace(/(?:（|等).*$/s, '')).filter(char => [...char].length === 1))].join('')
    if (!chars) continue
    const name = who.trim().split(/[（\s]|初名|本名|字|曾改名|自稱/)[0].replace(/^愛新覺羅/, '')
    rulers.push({ page: number, names: NAMES[name] ?? [name], chars })
  }
  return rulers
}

if (import.meta.main) {
  const files = process.argv.slice(2)
  const pages = files.length
    ? files.map(file => readFileSync(file, 'utf8'))
    : await Promise.all([1, 2, 3].map(async page => {
      const response = await fetch(`${URL}&page=${page}`)
      if (!response.ok) throw new Error(`MOE download failed: ${response.status}`)
      return response.text()
    }))
  const rulers = pages.flatMap(parseMoeTaboo)
  const source = {
    name: '教育部《異體字字典》字典附錄〈避諱字參考表・唐以後帝王避諱名表〉',
    url: URL,
    edition: '臺灣學術網路十四版（正式七版）2024',
    retrieved: '2026-12-25',
    licence: '©2024 Ministry of Education, R.O.C. All rights reserved. Only the listed characters are recorded.',
  }
  const lines = rulers.map(ruler => `    ${JSON.stringify(ruler)}`).join(',\n')
  writeFileSync(new globalThis.URL('../data/moe-taboo.json', import.meta.url), `{\n  "source": ${JSON.stringify(source, null, 2).replace(/\n/g, '\n  ')},\n  "rulers": [\n${lines}\n  ]\n}\n`)
  console.log(`${rulers.length} rulers`)
}
