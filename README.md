# Han Input

A site for finding a Chinese character through whatever you know about it: a code in any input method,
a reading in any variety, a part, a stroke count, a meaning. Several clues combine until one character
remains. The card of a character shows it under every method and how it is written, and links on to 字統網
and the other sites that say more.

It covers Han and Small Seal, extended sinographies such as Chữ Nôm and Sawndip, and kana and Nüshu. Scope and sources are in
[`docs/materials.md`](docs/materials.md).

## Pages

- **Find**: one box. A clue is tried as a code in every method, as a reading in every variety and as a
  word of meaning. Spaces separate clues: `氵 12畫`, `river ジ`, `cangjie5:jnd`. A part is also tried under
  the spellings on record for it, so `口匕` brings characters sources write `口七`; the seal shape also
  covers `⼙` (Kangxi radical) and `𰆊` (Idu -n mark), and offers `卪` as a look-alike.
  A [character-set filter](docs/character-sets.md) narrows the results or browses a set on its own. A browsed set
  prints each character's code in that set under it, orders by that code or by character, and can show only
  encoded or only unencoded members.
- **Methods**: every input method, each usable as an input method of its own.
- **Readings**: every variety in 漢字音典, each typed the same way.
- **Rhyme tables**: the Guangyun by rhyme, initial, grade and tone.
- **Radicals**: the 214 Kangxi radicals by residual strokes.
- **Dialects**: every character in the [dialect-character sets](docs/character-sets.md#dialect-characters) on one grid, filtered by variety. Shapes that several varieties use can be shown alone; on this page the card adds the source's rows, with their readings by place and gloss.
- **[Hun readings](docs/materials.md)** group dialect readings under the character used for its meaning. The Ministry dictionary’s remaining 替 entries appear separately. Readers can save local drafts and propose a correction through GitHub.
- **PUA conversion**: convert private-use text from one of seven schemes (MOE fonts, HKSCS, Hanyang, CNS, GB 18030, CBETA, the 中华书局宋 font) to Unicode and browse the mappings. Find reads a private-use character, its code point, a CB code or a CNS code in every scheme that has the slot, so a slot two schemes share shows both. Each character's card lists its own PUA codes and those of its Unihan variants.
- **Composition**: convert the 構字式 of Taiwan's 漢字構形資料庫 (Big5 8DF1–8DFD) and arithmetic composition to IDS. The thirteen symbols and the arithmetic signs are palettes; the Korean History Database and CBETA assign those signs differently.

## Development

The [family guide to checkboxes, radios and switches](https://github.com/mkpoli/tangut-input/blob/main/design/README.md#which-control) gives the markup for the controls in this app’s [design stylesheets](design/).

```sh
bun install
bun run build:data      # the tables, from sources pinned in scripts/ and cached in cache/
bun run dev
bun run verify          # unit tests, type check, messages
```

`bun scripts/build_readings.mjs` builds the readings from the database in 漢字音典's release APK, unpacked to
`cache/mcpdict/x`. `bun scripts/build_wiktionary.mjs <dir>` builds the meaning index from Wiktionary dumps
before `build:data` reads it. `bun scripts/import_hun_readings.mjs` rebuilds `app/public/hun/readings.json` from the pinned dictionary download. The generated `app/public/data/` is about 300 MB and is not committed.
Results are ordered with a privately supplied classical frequency table, `cache/frequency/综合频率表(由高到低).csv`; `build:data` stops if it is missing.

## Deploying

```sh
bun run deploy              # merged main, built and uploaded
bun run deploy --dry-run    # build any checkout and check the upload without making it
```

`bun run deploy` uploads only a checkout that is `origin/main` with nothing uncommitted. It runs the
checks, empties `app/public/data/` and builds the data and the readings into it, builds the site and
uploads it with wrangler, then waits until the site's `/data/build.json` names the commit. The data comes from files that are not in the repository,
so it runs where the cache is; `HAN_INPUT_CACHE=<dir>` names a cache outside the checkout, which lets a
fresh worktree of `main` build.

The proposal sets carry the glyphs printed in their IRG documents. `bun scripts/import_irg_records.mjs`
cuts them from the pinned PDFs (poppler and ImageMagick), matches each to the codes printed beside it,
and writes `app/public/charsets/glyphs/` plus one records file per set.

The part spellings and character variants come from the committed [variant snapshot](data/variants.json),
built by `bun scripts/import_variants.mjs` from IWDS, the curated [Idu groups](data/variant-groups.json)
and UnicodeData.

The composition converter uses the thirteen symbols of the 漢字構形資料庫, read from old text at
U+F6A3–U+F6AF. `uv run scripts/build_composition_font.py` draws them after table 1 of the
[CDP handout](https://cdp.sinica.edu.tw/service/documents/T960419.pdf) and writes
`app/public/fonts/cdp-composition.woff2`.

The PUA schemes are committed snapshots, `data/<scheme>-pua.json`, loaded only when a page needs them;
CNS, CBETA and 中华书局宋 also name their slots, by code or IDS, in `data/<scheme>-pua-codes.json`. `bun scripts/import_moe_pua.mjs`
imports the checksum-pinned MOE source, `bun scripts/import_pua_cns.mjs` the CNS bulk release's plane 15
table, `uv run scripts/import_cbeta_gaiji.py` the CBETA codes and `uv run scripts/import_pua_zhonghua.py` the 中华书局宋 slots;
`bun scripts/import_moe_pua_variants.mjs [Unihan_Variants.txt]` rebuilds the Unihan variant index from
Unihan 18.0; `SITE_URL=http://127.0.0.1:5317 bun scripts/check_pua.mjs` checks a running preview in Chromium.
