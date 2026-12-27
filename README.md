# 漢字苑 (Han Input)

**漢字苑** (Simplified: 汉字苑; short: 字苑; colloquial: 字苑網; English: Han Input) is a site for finding a Chinese character through whatever you know about it: a code in any input method,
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
  Two or three characters in a row are also split into their parts and recombined in any arrangement:
  `舟扎` gives `舟`, `扌` and `乚`, finds `𰓞` (`⿰扌舟`), then the characters holding two of them, such as `搬`.
  An IDS such as `⿰氵⿱龶月` finds the character it describes and those written with it; `⬚` leaves a part open,
  as in `⿱⿰木木⬚`. **Compose IDS** opens the [IDS Workshop](https://ids.mkpo.li/)'s editor over the box, to build
  the description from operators and a parts palette.
  Search `聲旁:青` for a phonetic series or `形旁:氵 聲旁:青` for both roles. These filters match the
  written component exactly. See the [sources and inference rules](docs/materials.md#component-roles).
  A [character-set filter](docs/character-sets.md) narrows the results or browses a set on its own. A browsed set
  prints each character's code in that set under it, orders by that code or by character, and can show only
  encoded or only unencoded members.
- **Methods**: every input method, each usable as an input method of its own.
- **Readings**: every variety in 漢字音典, each typed the same way.
- **Abbreviations**: 略字 from the Rare Character Compendium, found by a part they are written with, such as `リ`, or by a part that corresponds to one in the characters they stand for. The compendium's simplified characters of mainland China are a category of their own, off by default; a form filed both ways stands in both. Each record lists those characters, the parts that correspond, derived from both descriptions, and its regions, and links to its evidence on the compendium. Signed-in readers add a correspondence the descriptions miss, strike a derived one or mark a record as no abbreviation, each with a source. See [abbreviations](docs/materials.md#abbreviations).
- **Rhyme tables**: the Guangyun by rhyme, initial, grade and tone.
- **Radicals**: the 214 Kangxi radicals by residual strokes, and a [table of their variant shapes](docs/materials.md#radical-shapes), such as 䖝 for 虫.
- **Dialects**: every character in the [dialect-character sets](docs/character-sets.md#dialect-characters) on one grid, filtered by variety. Shapes that several varieties use can be shown alone; on this page the card adds the source's rows, with their readings by place and gloss.
- **[Hun readings](docs/materials.md)** group dialect readings under the character used for its meaning. The Ministry dictionary’s remaining 替 entries appear separately. Readers can save a private draft, publish a reading or suggest a correction.
- **PUA conversion**: convert private-use text from one of eight schemes (MOE fonts, HKSCS, Hanyang, CNS, GB 18030, CBETA, the 中华书局宋 font, the Nom Na Tong font) to Unicode, or to an IDS where the scheme describes a slot without a character, and browse the mappings. Find reads a private-use character, its code point, a CB code or a CNS code in every scheme that has the slot, so a slot two schemes share shows both. Each character's card lists its own PUA codes and those of its Unihan variants.
- **Composition**: convert the 構字式 of Taiwan's 漢字構形資料庫 (Big5 8DF1–8DFD) and arithmetic composition to IDS. The thirteen symbols and the arithmetic signs are palettes; the Korean History Database, CBETA and Nguyễn Quang Hồng's paper on chữ Nôm Ngạn assign those signs differently.

## Community contributions

Each page, character set and card has posts, suggestions and revision history. Character cards share their posts across pages. Signed-in contributions are attributed to the Glyph Atlas account; a signed-out first contribution assigns the browser an anonymous cookie. The history shows the account name or a pseudonym, the time and the contents of each revision. When a signed-in browser still carries an old anonymous cookie, the pseudonym from that browser is claimed for the account, or stays with the account that already holds it; the old cookie is cleared either way so later signed-out edits start fresh. Edits whose old cookie is gone stay pseudonymous.

On **Dialects** or any dialect set, use **Submit character** for a character or IDS. Each set has its own discussion. The history beside **Submit character** covers dialect entries across all sets.

Dialect uses and Hun readings require a source. Publishing updates open views immediately. A suggestion stays separate until a reader accepts it. Anyone can edit, review, remove or restore contributions. Removal of a correction reveals the imported entry again. Corrections to other tables appear as community posts alongside the imported data.

**Save on this device** keeps a Hun draft in the current browser. **Copy draft link** includes a snapshot in the link, so anyone with the link can read it and open a copy in the editor. **Publish draft** makes the reading public after confirmation.

A conflict shows the latest revision alongside the open editor. Review both versions and adjust the fields before applying your changes and submitting. Enter in a text field leaves the choice of action open.

## Development

The [family guide to checkboxes, radios and switches](https://github.com/mkpoli/tangut-input/blob/main/design/README.md#which-control) gives the markup for the controls in this app’s [design stylesheets](design/).

```sh
bun install
bun run build:data      # the tables, from sources pinned in scripts/ and cached in cache/
bun run dev
bun run verify          # unit tests, type check, messages
```

`bun scripts/build_readings.mjs` builds the readings from the database in 漢字音典's release APK, unpacked to
`cache/mcpdict/x`. `bun scripts/build_wiktionary.mjs <dir>` builds the meaning index, the Chữ Nôm and Sawndip readings and their component analyses from Wiktionary dumps
before `build:data` reads it. `bun scripts/import_hun_readings.mjs` rebuilds `app/public/hun/readings.json` from the pinned dictionary download. The generated `app/public/data/` is about 300 MB and is not committed.
Results are ordered with a privately supplied classical frequency table, `cache/frequency/综合频率表(由高到低).csv`; `build:data` stops if it is missing.

### Accounts

Readers sign in with their [Glyph Atlas](https://glyphatlas.org) account, the provider 珍字集覽 also uses. The site keeps each person's id, display name and sessions in its D1 database (`migrations/`); Glyph Atlas keeps the account. Sign-in sits in the settings panel.

The site is a client of Glyph Atlas's OpenID Connect provider: a row in its `oauthClient` table, with `https://han.mkpo.li/auth/callback` as the redirect address. `ATLAS_ISSUER`, `ATLAS_CLIENT_ID` and `ATLAS_CLIENT_SECRET` are Worker secrets; until all three are set, the site offers no sign-in. `bun run deploy` applies new migrations before it uploads the Worker.

For local work, put the three values in `.dev.vars` and apply the migrations with `bunx wrangler@4.156.0 d1 migrations apply DB --local`. To try sign-in locally, Glyph Atlas must also accept the local callback address, for example `http://localhost:5356/auth/callback`, for the same client.

### Local wiki

The Vite server alone serves the interface. To exercise persistence and live updates after preparing the data, run the built site with local Worker bindings.

```sh
bun run build
bunx wrangler@4.156.0 dev --local --infer-origin-from-routes=false --port 5356
```

Open the same page in two browser profiles. Publishing in one should update the other. Local revisions live under `.wrangler/`. The Worker uses one SQLite Durable Object per topic with [hibernating WebSockets](https://developers.cloudflare.com/durable-objects/best-practices/websockets/) and [rate limits](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/) for reads and writes.

Topics in `ACCOUNT_TOPICS` (`src/wiki.js`) take changes from signed-in people and the community bot only.

Operators can set two optional JSON Worker variables. `WIKI_LOCKED` lists read-only topics, for example `["page:/dialects"]`. `WIKI_HIDDEN` maps topics to contribution IDs from the history response, for example `{"page:/hun":["hun-local-123"]}`. A hidden contribution stays in storage. The public API withholds its contents and prevents further edits or restoration.

### 訓讀 evidence

Contributors can attach one PDF up to 2 MiB when publishing or suggesting a reading. The file, including its embedded metadata, stays public in revision history after replacement or removal. `WIKI_HIDDEN` blocks downloads for every revision of a hidden contribution.

The Worker checks the media type, PDF header and end marker, then serves the original bytes as a download. Treat files as untrusted. Each IP can attempt three uploads and twelve downloads per minute at an edge location.

Uploads share a 16 MiB daily allowance (UTC) and 128 MiB of storage across the topic’s history. For permanent removal of an individual file, operators can set `WIKI_PURGE_PDFS` to a JSON object mapping up to 32 file IDs to their exact contribution IDs, such as `{"4":"hun-local-123"}`. On room startup, matching files lose their contents and download links, and the storage becomes available again. Clear the setting after verifying removal.

Each file and revision share a [SQLite transaction](https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/). The file cap leaves room for the other columns within the [row size limit](https://developers.cloudflare.com/durable-objects/platform/limits/). Text edits still work when file storage fills up.

## Deploying

```sh
bun run deploy              # merged main, built and uploaded
bun run deploy --dry-run    # build any checkout and check the upload without making it
```

`bun run deploy` uploads only a checkout that is `origin/main` with nothing uncommitted. It runs the
checks, empties `app/public/data/` and builds the data and the readings into it, builds the site and
uploads it with wrangler, then waits until the site's `/data/build.json` names the commit. That mark also
names the list of every Glyph Atlas image this release and the older data still served show
(`/data/atlas-images-<hash>-<time>.txt.gz`), which Glyph Atlas reads before it removes an image;
`scripts/atlas-images.mjs` builds it at every deploy. Scans that Glyph Atlas has withdrawn are
taken off the dictionary pages in the same step (`scripts/withdrawn-images.mjs`). The data comes from files that are not in the repository,
so it runs where the cache is; `HAN_INPUT_CACHE=<dir>` names a cache outside the checkout, which lets a
fresh worktree of `main` build. The cache keeps the three data builds used most recently.

`app/public/_headers` sets how long a browser keeps each file: a year for the scripts, styles and fonts in `/assets/`,
whose names change with their content, and an hour for the pictures and tables with fixed names.

The files under `/data/` lie in an R2 bucket, each once under the digest of its bytes, with a list of files for each version of
the data. The pages ask for `/data/<file>?v=<version>`, so a page never meets files of another build, and a deploy writes only
the files that changed. The bucket keeps a version for a week after it was last
served, for pages opened before a later deploy.

The proposal sets carry the glyphs printed in their IRG documents. `bun scripts/import_irg_records.mjs`
cuts them from the pinned PDFs (poppler and ImageMagick), matches each to the codes printed beside it,
and writes `app/public/charsets/glyphs/` plus one records file per set.

A record whose only shape is a printed image also carries a `guess`, read from that image by han2ids
v0.14-zitools-soup. `scripts/guess_ids.py` writes the sequence, confidence, model and variant beside
the image; a guess never enters the attested `kind: "ids"` field. The checkpoint is a release asset
whose digest the script verifies, and the script runs from the han2ids checkout; its header gives the
commands.

The part spellings and character variants come from the committed [variant snapshot](data/variants.json),
built by `bun scripts/import_variants.mjs` from IWDS, the curated [Idu groups](data/variant-groups.json)
and UnicodeData.

The composition converter uses the thirteen symbols of the 漢字構形資料庫, read from old text at
U+F6A3–U+F6AF. `uv run scripts/build_composition_font.py` draws them after table 1 of the
[CDP handout](https://cdp.sinica.edu.tw/service/documents/T960419.pdf) and writes
`app/fonts/cdp-composition.woff2`.

`bun scripts/import_moe_taboo.mjs` reads which characters the Ministry of Education's 避諱字參考表 lists for each ruler
into `data/moe-taboo.json`. The table names no altered forms, so the taboo page shows it as an extra reference only.

A row in `data/taboo.json` needs a source that names the altered form and the person whose name it avoids. A report that a
name was avoided, without the form, is not enough. `evidence: "pending"` (待補書證) marks a row whose source names both and
lists the pair as settled, but points to no text that shows the form. A pair that its source still lists as under
investigation stays out. The label goes once such a text is cited.

The Han etymons are a committed snapshot, `data/etymons.json`. `bun scripts/import_etymons.mjs --read <dir>` reads
`raw-wiktextract-data.jsonl.gz` into `cache/`, and `bun scripts/import_etymons.mjs` rebuilds the file from it, WOLD, MCPDict
and `cache/unihan/Unihan_Variants.txt`.

The meanings of the Sawndip dictionary are a committed snapshot too, `data/sawndip-words.json`. `bun scripts/import_sawndip_words.mjs --read <dir>`
reads the English extract and the Chinese dump of Wiktionary into `cache/`, and `bun scripts/import_sawndip_words.mjs` rebuilds the file from it.

The PUA schemes are committed snapshots, `data/<scheme>-pua.json`, loaded only when a page needs them;
CNS, CBETA, 中华书局宋 and Nom Na Tong also name their slots, by code or IDS, in `data/<scheme>-pua-codes.json`. `bun scripts/import_moe_pua.mjs`
imports the checksum-pinned MOE source, `bun scripts/import_pua_cns.mjs` the CNS bulk release's plane 15
table, `uv run scripts/import_cbeta_gaiji.py` the CBETA codes `uv run scripts/import_pua_zhonghua.py` the 中华书局宋 slots and `uv run scripts/import_pua_nomnatong.py` the Nom Na Tong slots,
whose marked characters `uv run scripts/build_nom_marks_font.py` cuts into `app/fonts/nom-marks.woff2`;
`bun scripts/import_moe_pua_variants.mjs [Unihan_Variants.txt]` rebuilds the Unihan variant index from
Unihan 18.0; `SITE_URL=http://127.0.0.1:5317 bun scripts/check_pua.mjs` checks a running preview in Chromium.
