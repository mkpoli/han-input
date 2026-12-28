// Run with bun scripts/build_music_glyphs.mjs after changing the unencoded signs of /music or bumping han-compose.
// Stores their serif drawings, so the page needs no composer requests.
import { writeFile } from 'node:fs/promises'
import data from '../data/music.json' with { type: 'json' }
import letters from '../data/music-jianzi.json' with { type: 'json' }
import { composeGlyph } from '../app/lib/compose.js'
import { drawnSequences, withJianziLetters } from '../src/music.js'

/** The Suzhou numerals four and five, which the composer has no outline for: Jigmo's (CC0), scaled to a height of 1000. */
const NUMERALS = /** @type {const} */ ({
  '〤': 'M751.4 729.3 689.5 650.8 623.2 575.7 597.8 550.3 526.0 639.8 435.4 732.6 338.1 815.5 234.3 888.4 122.7 949.2 4.4 1000.0 0.0 990.1 111.6 929.3 216.6 860.8 313.8 785.6 403.3 700.6 487.3 607.7 560.2 510.5 552.5 502.8 477.3 432.0 398.9 363.5 317.1 298.3 230.9 234.3 141.4 171.3 147.0 162.4 243.1 215.5 335.9 271.8 423.2 332.6 507.2 397.8 586.7 466.3 587.8 467.4 632.0 394.5 693.9 275.1 749.2 147.0 797.8 8.8 801.1 0.0 865.2 32.0 879.6 48.6 857.5 53.0 812.2 172.4 751.4 303.9 684.0 425.4 629.8 506.1 663.0 537.0 733.7 612.2 802.2 689.5 865.2 770.2 924.9 854.1 929.3 880.7 914.9 903.9 888.4 907.2 865.2 892.8 811.0 809.9Z',
  '〥': 'M121.2 699.2 120.1 747.5 124.6 794.6 134.7 836.1 151.5 873.2 172.8 904.6 200.9 931.5 234.6 952.9 276.1 967.5 322.1 976.4 365.9 964.1 404.0 948.4 435.5 927.0 460.2 902.4 480.4 874.3 494.9 842.9 506.2 807.0 511.8 766.6 514.0 722.8 515.2 667.8 509.5 616.2 498.3 569.0 482.6 527.5 461.3 490.5 434.3 456.8 400.7 427.6 359.1 404.0 314.3 385.0 296.3 396.2 270.5 419.8 235.7 451.2 205.4 481.5 180.7 511.8 161.6 542.1 145.9 573.5 134.7 609.4 126.8 649.8 122.3 695.8ZM556.7 218.9 519.6 251.4 479.2 281.7 435.5 309.8 391.7 337.8 354.7 360.3 374.9 365.9 425.4 388.3 469.1 418.6 506.2 455.7 536.5 499.4 560.0 548.8 575.8 603.8 584.7 662.2 587.0 725.0 585.9 727.3 580.2 776.7 567.9 823.8 551.1 867.6 527.5 905.7 497.2 938.3 461.3 965.2 419.8 984.3 373.7 996.6 325.5 1000.0L324.4 1000.0L270.5 1000.0L220.0 989.9L175.1 969.7L135.8 940.5L103.3 903.5L78.6 858.6L61.7 808.1L51.6 752.0L49.4 692.5L50.5 692.5L57.2 637.5L70.7 589.2L87.5 547.7L110.0 509.5L136.9 474.7L168.4 444.4L204.3 415.3L244.7 387.2L260.4 376.0L248.0 374.9L206.5 372.6L167.2 370.4L129.1 368.1L94.3 367.0L61.7 365.9L30.3 367.0L11.2 388.3L2.2 369.2L1.1 369.2L1.1 344.6L0.0 296.3L5.6 296.3L32.5 298.5L64.0 301.9L68.5 297.4L98.8 268.2L125.7 239.1L149.3 209.9L169.5 180.7L186.3 150.4L200.9 117.8L213.2 85.3L222.2 49.4L230.1 11.2L232.3 0.0L300.8 25.8L315.4 41.5L294.1 48.3L288.4 68.5L273.8 107.7L255.9 144.8L234.6 178.5L211.0 211.0L184.1 240.2L153.8 268.2L120.1 292.9L97.6 306.4L98.8 306.4L135.8 312.0L174.0 318.7L212.1 326.6L254.8 336.7L297.4 346.8L299.7 347.9L319.9 331.1L362.5 297.4L402.9 264.9L441.1 233.4L474.7 200.9L506.2 168.4L535.4 134.7L560.0 98.8L628.5 138.0L625.1 143.7L592.6 184.1Z',
})
/** Where the numeral stands at the corner of the rest of the sign: scale and offset of the numeral, then of the rest. */
const CORNERS = /** @type {const} */ ({
  '六': [[0.3, 40, 60], [0.86, 130, 120]],
  '𪜧': [[0.3, 20, 40], [0.86, 130, 120]],
})

/** @param {string} path with absolute commands @param {readonly [number, number, number]} place scale, left, top */
const placed = (path, [scale, left, top]) => {
  let vertical = false
  return path.replace(/[A-Z]|-?[\d.]+/gu, part => {
    if (/[A-Z]/u.test(part)) {
      if (!'MLQCTZ'.includes(part)) throw new Error(`Unexpected path command ${part}`)
      vertical = false
      return part
    }
    const value = Number(part) * scale + (vertical ? top : left)
    vertical = !vertical
    return value.toFixed(1)
  })
}

/**
 * The short form of 思 with its upright starting at the box; the composer draws it through the top, as in 电.
 * @param {string} path of a sign with ⿻日乚
 */
function closedTop(path) {
  const contours = path.match(/M[^M]+/gu) ?? []
  const points = contours.map(contour => [...contour.matchAll(/(-?[\d.]+) (-?[\d.]+)/gu)].map(([, x, y]) => [Number(x), Number(y)]))
  const hooked = points.findLastIndex(list => Math.max(...list.map(([, y]) => y)) > 900 && list.length > 40)
  const upright = points[hooked]?.reduce((top, point) => (point[1] < top[1] ? point : top))
  const edges = points.flatMap(list => list.flatMap(([x, y], i) => {
    const next = list[(i + 1) % list.length]
    return upright && next[1] === y && y > upright[1] + 20 && Math.abs(next[0] - x) > 60
      && Math.min(x, next[0]) < upright[0] + 130 && Math.max(x, next[0]) > upright[0] - 60 ? [y] : []
  }))
  if (!upright || !edges.length) throw new Error('No box found for ⿻日乚')
  const top = Math.min(...edges)
  contours[hooked] = contours[hooked].replace(/(-?[\d.]+) (-?[\d.]+)/gu, (point, x, y) =>
    Number(y) < top && Math.abs(Number(x) - upright[0]) < 130 ? `${x} ${top}` : point)
  return contours.join('')
}

/** @param {string} ids @returns {Promise<string>} */
async function drawingOf(ids) {
  const corner = ids.match(/^(⿱艹)?⿸([〤〥])(.)$/u)
  if (corner) {
    const [, grass, numeral, rest] = corner
    const outline = NUMERALS[/** @type {keyof typeof NUMERALS} */ (numeral)]
    if (grass) return placed(outline, [0.2, 70, 235]) + await drawingOf(`⿱艹${rest}`)
    const [small, large] = CORNERS[/** @type {keyof typeof CORNERS} */ (rest)]
    return placed(outline, small) + placed(await drawingOf(rest), large)
  }
  const drawing = await composeGlyph(ids, { timeoutMs: 120_000 })
  if (!drawing?.d || drawing.cut) throw new Error(`Expected a single path for ${ids}`)
  return ids.includes('⿻日乚') ? closedTop(drawing.d) : drawing.d
}

/** @type {Record<string, string>} */
const paths = {}
const dataset = withJianziLetters(
  /** @type {import('../src/music.js').MusicDataset} */ (data),
  /** @type {import('../src/music.js').MusicEntry[]} */ (letters),
)
await Promise.all(drawnSequences(dataset.entries).map(async ids => {
  paths[ids] = await drawingOf(ids)
}))
const sorted = Object.fromEntries(Object.entries(paths).sort(([a], [b]) => (a < b ? -1 : 1)))
await writeFile(new URL('../app/lib/music-glyphs.json', import.meta.url), JSON.stringify(sorted, null, 2) + '\n')
console.log(`${Object.keys(sorted).length} drawings`)
process.exit()
