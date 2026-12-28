# Character sets

Find accepts one character-set filter at a time. An empty query browses its mapped characters, 240 to a page; a query intersects the set with every result channel. On a screen 1200 pixels wide or more, a browsed page also lays its rows one value of the code's last digit wide: sixteen for a hexadecimal index and ten for a decimal one, so the grid turns like the source's own code table. A narrower screen keeps the auto-fill grid. The address stores the selection in `?set=`, alongside `?q=`, `?c=` and the browsed page in `?p=`.

A browsed character carries the code its own set gives it, printed under the glyph. The code is the source's index — a CNS grid position such as `1-4421`, a kuten position, a code point or a serial. It is not a scalar assignment. The grid can follow that code order instead of code-point order, and can show only members with an assigned scalar or only private-use slots and other unencoded forms. A second filter narrows the grid to Han characters; private-use slots stay, since they stand for Han records without a scalar.

A member is a string of one or more code points. GB 12052 writes 1,718 archaic Hangul syllables as two or three jamo, which the grid draws as one syllable block; the rest of the catalogue's members are single scalars. Browsing a standard's table can therefore show characters the finder does not search, such as its symbols and Hangul.

## Catalogue

| Collection | Coverage |
| --- | --- |
| 字統網 | The 115 visible catalogues; four hidden document registries serve no rows and are not listed |
| IWDS | Explicit encoded component forms and examples, with entry IDs and field roles |
| Unicode 18.0.0 | Literal compatibility, radical, stroke, kana and Nüshu blocks |
| Extension E withdrawn | 134 glyphs printed in IRGN1841 and four further documented records; three verified Unicode correspondences |
| Extension D removed | 78 J-source glyphs printed in IRGN1250, withdrawn from the CJK D candidate |
| Ext.D withdrawn · V | 107 V-source rows from IRGN1567, keyed by the d_v20 working number and V source; the printed draft code point is not treated as a scalar |
| Ext.D withdrawn · G | 3,215 G-source glyphs from IRGN1531, each with the D V20 working number and G source printed beside it |
| Ext.F withdrawn · SAT | 64 Z_SAT glyphs printed in IRGN1925, withdrawn from the CJK F candidates |
| Ext.F withdrawn · JMJ | 26 MJ glyphs printed in IRGN1924 with their unification targets |
| Ext.F1 · 50 SAT drops | 50 sequence and Z_SAT pairs from IRGN2041, a list without glyphs |
| Ext.E Macao missing | 20 Macao glyphs from IRGN1854, 13 unified and seven missing from the Ext E list |
| Ext.C PDAM5 removals | 67 glyphs from IRGN1330, keyed by the amendment's own code and source |
| Ext.D withdrawn · T | 6,545 T-source rows from IRGN1306, keyed by the C1_V20 working number and T source; the document prints no glyphs |
| Ext.C1 withdrawn · J | One J-source character dropped from the CJK C1 candidate by IRGN1198, printed as C1 no. 08772 and JMK65904 without a glyph |
| Ext.A removed · J | One J-source ideograph, A-2360, removed from Japan's CJK A proposal revision 5 in IRGN424; the document prints no glyph |
| UNC withdrawn · UTC | 16 UTC-source rows from IRGN1525, withdrawn from the UNC proposal; the document prints each glyph as private-use text |
| CNS planes 3 to 7, 9 and 10 | 全字庫's mapping of 2026-08-05, with ten cells from its live site; see [CNS planes](#cns-planes) |
| CNS11643全字庫 | All 123 exact registration-source labels from the 2026-08-05 bulk release, across Han, other scripts and symbols |
| GB/T 12052-1989 | The standard's printed 94×94 table: 682 symbols, 3,424 first-level Hangul and 1,873 second-level rows, 94 of them 吏讀字. The set lists 5,954 distinct characters; 23 positions repeat a glyph, 1,718 archaic syllables are jamo sequences, and two 吏讀字 positions have no scalar |
| Unihan G sources | 13 publication-level G source codes from Unicode 18.0.0 `kIRG_GSource`, each a set of assigned characters; `GZ·U` is the encoded GZ source while `gz` is 字統's broader snapshot |
| GlyphWiki ebag | 24,359 GlyphWiki glyphs named `ebag_*`, the 缺字編號 posted for 引得市's missing-character index; 24,356 carry a sprite and three keep the name only |
| CBETA缺字 | 31,935 CB codes: 31,664 from CBETA's missing-character database and 271 found only in its image archive. 16,607 map to a Unicode character and 15,328 do not; 28,388 carry CBETA's glyph image |
| FZ oversized PUA | 633 BMP private-use slots defined by the 方正超大字符集 fonts' cmaps; the font files and glyph outlines are not kept |
| 方言字 | Fourteen sets of characters that one doculect coined or gave its own use: twelve Chinese varieties from the 嚴式方言字 list, 日本國字 and 朝鮮國字 |

| Official tables | 17 tables of China, Taiwan, Japan, Korea and Singapore and two shared ones; see [Official tables](#official-tables) |

Each set has a unique character count and a source-row count. A source row joins through its assigned scalars, or through its private-use glyph slot where no scalar is assigned. A row whose only glyph is an Ideographic Description Sequence stays out of the scalar count and is kept as a record on the set. Repeated mappings, variation sequences and IDS descriptions can make the counts differ. Draft row numbers never establish Unicode assignments.

A selected set also shows its source coverage: `encoded` counts source characters that resolve to assigned Unicode code points, whether one scalar or the jamo sequence a member is made of, including characters outside the search scope. It counts distinct glyphs for 字統 and Ext.E, and rows for CNS. `unencoded` counts rows without such an assignment, including IDS descriptions and private-use slots. Repeated 字統 scalars and variation sequences are not counted, so the two totals need not add up to the source-row count. `chars` remains the browsable count, which includes CNS private-use slots, and IWDS `total` counts entries rather than its example characters. Catalogue pies mark sets with unencoded rows, and their title gives the exact numbers.

Where the catalogue records a designed code space, the coverage dial divides by it: GB/T 12052 by its 94×94 cells and a Unicode block set by the block's range. Filled positions that carry a scalar, filled positions without one, and unassigned cells each take a segment, so GB/T 12052 reads 5,977 in Unicode, 2 unencoded and 2,857 unassigned of 8,836. Other sets divide by their characters.

**Compare with** intersects the two sets' listed characters. The overlap pie shows the characters in both and the characters only in the selected set; the percentages are of the selected set's listed characters and of the other set's. A 字統 row without an assigned scalar is absent from the set's listed characters, so it cannot be compared, while a CNS private-use slot matches only the same slot. A set with printed records counts its records instead: shared records, mapped records only in the selected set, and records without a scalar each take a segment, and the hint gives the printed records that cannot enter the comparison.

The panel groups every source character of the selected set by Unicode block: URO, Ext.A through Ext.J, the two compatibility blocks, Basic Latin, the kana blocks, the radical and stroke blocks, Nushu, Other for anything else, and 未編碼 for records without a scalar. Each share divides by the set's distinct listed members with a scalar plus the catalogue's unencoded record count, so a private-use slot appears once, in the 未編碼 row. The ranges come from Blocks.txt 18.0.0. A version list below the blocks gives the Unicode version that first assigned each character, with its count and share; a version spread over one or two code point runs also shows those ranges. DerivedAge 18.0.0 supplies the version, so the list describes Unicode assignment rather than the set's source document; a member made of several code points counts under the last of them to be assigned. Ranges follow the selected set's members, so an editorial substitution can split a version's range. Unencoded records close the version list as one row and take one chip in the planes line. The same ranges give each CJK block's assigned code points; the block occupancy table shows the empty count and its share of the block's code points, so a nearly full block reads as Ext.D with 1 empty of 224. A planes line gives the selected set's share in planes 0–3 (BMP, SMP, SIP, TIP); characters above plane 3 are grouped as Other. Each of the three groups draws its shares as a pie whose slices follow the list. The coverage dial and each group print the denominator they divide by.

WS2024 carries the tag Ext. K (planned), 擴K（預定） in Traditional Chinese, in the picker, the set name, the compare list and a record card's set links; set search finds it by Ext.K, Extension K or the tag in any interface language. IRG Working Set 2024 is the repertoire the IRG is preparing for the next CJK Unified Ideographs extension, and the IRG lists its block as TBD. Ext.K is the next unused extension letter, so the tag is editorial and its tooltip says so. The 4,646 unencoded rows are 字統網 IDS descriptions without WS2024 serials; only the 28 rows already in Unicode carry a serial. Block shares and occupancy leave Ext.K out until Unicode assigns it.

Sets with unencoded rows link to their records; 50 字統網 sets carry IDS descriptions this way. Proposal sets with unencoded forms link to their source rows.

## CNS planes

字統 lists CNS 11643 plane by plane. T3 to T7, T9 and TA take each cell's character from 全字庫's
[MapingTables.zip](https://www.cns11643.gov.tw/opendata/MapingTables.zip) of 2026-08-05 instead, through
`scripts/sources/charsets-cns-planes.mjs`:

- 字統 prints the ordinary character for a compatibility ideograph, such as 免 at 3-2452 for U+2F80E. The official character is used.
- 58 cells that 全字庫 no longer holds are left out. Its site shows 55 of them as 「同字形」 with another cell, and has no page for 6-2963 刻
  and two cells of plane 9.
- Ten cells follow the live site as read on 2026-12-29, which is newer than the file. Unihan `kIRG_TSource` agrees with eight of them and is
  silent on 10-255C and 10-616A. At 6-334A both the file and the site have 𥘲, and Unihan has U+2F953.
- Where 全字庫 has only a private-use code, 字統's character stays. It is an editorial identification.

T1 and T2 already agreed. T11 and later planes follow 字統.

## Official tables

`scripts/build_official_tables.mjs` writes the tables below from [marmooo/kanji-tables](https://github.com/marmooo/kanji-tables),
pinned in `app/public/charsets/official_source.json`. The issuing body is the source of each set, and `source.compiler` names the collection and its commit.

| Set | Table | Characters | How the collection got it |
| --- | --- | --- | --- |
| J学年 | 学年別漢字配当表 (2017), six school years | 1,026 | Wikipedia; each year agrees with the grades of KANJIDIC2 |
| J当用 | 当用漢字表 (1946), with the 133 original forms printed in brackets (code `X`) | 1,983 | Wikisource; agrees with the Aozora Bunko copy, which writes 劵 for 券 |
| J当用字体 | 当用漢字字体表 (1949) | 1,850 | Aozora Bunko; the old forms the collection adds are not printed in the table and are left out |
| G通用 | 现代汉语通用字表 (1988) | 7,000 | a university copy, corrected by the collection; its header names 国家教委 as co-issuer, which belongs to 常用字表 |
| G独体 | 现代常用独体字表 (GF 0013-2009) | 256 | the standard's PDF |
| G部首 | 汉字部首表 (GF 0011-2009), main radicals | 201 | Wikipedia |
| G应用 | 汉字应用水平字表 (GF 2002-2016), lists 甲, 乙 and 丙 | 5,500 | the standard's PDF |
| G国际中文 | 国际中文教育中文水平等级标准 (GF 0025-2021), levels 1 to 6 and 7–9 | 3,000 | OCR of the official PDF, elkmovie/hsk30 |
| G手写 | the same standard's handwriting table, three levels | 1,200 | OCR of the official PDF, elkmovie/hsk30 |
| G义教 | 义务教育语文课程常用字表 (2022), two lists | 3,500 | the official PDF; the same characters as level 1 of 通用规范汉字表 |
| G基本字 | 识字、写字教学基本字表 (2022) | 300 | the official PDF; the radical forms it prints in brackets are left out |
| G异体 | 第一批异体字整理表 (1955), kept and retired forms | 1,858 | Wikisource |
| T新增 | 新增正字 of the MOE Dictionary of Variants | 408 | the dictionary; 57 of its 465 characters are images |
| K人名全表 | the Supreme Court's current list for personal names | 9,090 | the court's lookup, without 405 private-use characters |
| SG小学 | 欢乐伙伴 primary school list (2015), twelve half-years | 1,655 | the collection states no intermediate source |
| 中日韓共用 | 中日韩共用常见八百汉字表 (2014): 808 characters with their traditional, Japanese and Korean forms (codes `T`, `J`, `K`) | 1,137 | the secretariat's PDF |
| 五地域共通 | characters by how many of five regional tables list them | 6,387 | computed by the collection; no government issued it |

A level is a rule on the code a set gives its members, stored as `levels` in the catalogue. Find narrows a set to one level through
`?level=`, counted from 1. G通规, G常用, G一简, G0, J0, J人名 and K敎育 have levels by the codes they already carried.

Five older sets changed with this import:

- **J人名** now has the 864 forms of [別表第三](https://www.moj.go.jp/content/001465737.pdf) as amended on 2026-06-26, with 勒 added. The old
  forms stand at their own code points, from Unihan `kJinmeiyoKanji`; the collection and 字統 both folded 57 of them, such as 海 for U+FA45.
- **J3** and **J4** follow Unihan `kJIS0213`. 字統 folded the compatibility characters and had 佑 at 1-89-24, which is U+FA4F.
- **H常用** has 媪 at 0941 and 睾 at 2772, as the Education Bureau's [lookup](https://www.edbchinese.hk/lexlist_ch/) draws them and as its notes
  say (「亦作媼」, 「或作睪，今作睾」); 字統 has 媼 and 睪. At 0528 the lookup files the character under 告 and notes 「或作告，今作吿」; the set keeps 告, as Unihan does.
- **G通规** gives each of the 8,105 characters its own number, also where another row names it as a variant.

The character page lists the tables that hold a character. It reads `app/public/charsets/tables/index.json` and one shard of 1,024 code points.

Four tables of the collection are left out. Its GBK and Johab lists come from a program's code pages and hold 20,902 and 4,256
characters, and its TCVN 6909 is the sum of the four Vietnamese sets already here. Its `人名用漢字表`, dated 1951 in its index, holds the current table.

## CNS source categories

The **CNS source categories** shortcut opens the source list without choosing a character first. Categories include 常用國字標準字體表、次常用字國字標準字體表、罕用國字標準字體表、異體國字字表、戶政、地政、財稅、工商登記、文獻 and local-language collections. Edition qualifiers remain part of each exact source label.

`CNS_source.txt` records the source at registration for each CNS code. The catalogue lists every source row: an assigned scalar is browsable as that character, and a row with only a private-use mapping is browsable as its PUA-A glyph slot, drawn from its IDS by han-compose where one is recorded and otherwise by the bundled TW-Sung-Plus slice. Unihan 18 `kIRG_TSource` supplies scalars assigned after the bulk release (TB-7D29 is U+324D6), while the row keeps its earlier private-use mapping. The bulk release is dated 2026-08-05; individual pages on the live CNS site can contain later changes.

CNS plane numbers in these files are decimal. Source categories, planes and historical provisional status have separate meanings. The source table has no Extension E withdrawal category.

## Printed proposal records

A proposed character that was never encoded has no scalar, so its set cannot be a list of characters. The proposal sets keep the printed record instead: the codes printed beside each glyph, and the glyph cut from the document's page. Records the documents explain without a glyph stay text-only, and a record with a verified correspondence links to that character's card. The record grid prints each code under its glyph, can follow the printed code order, and can show only records with a verified correspondence or only those without one.

`bun scripts/import_irg_records.mjs` reads each pinned PDF with poppler's `pdftohtml`, which gives text and image boxes in one coordinate system. `scripts/sources/irg.mjs` pairs every glyph with the codes beside it: a serial stacked over its source (IRGN1531, IRGN1841, IRGN1330) or beside it (IRGN1925), one line of two codes (IRGN1250), or a serial and draft code point in one cell with the source beside it (IRGN1567). A table without glyphs reads a row number and working number in one cell with the source in the next column (IRGN1306). A prose list prints its ids as tokens, read in printed order until the paragraph that opens the next list (IRGN424). A running list can print its glyph as private-use text instead of a stencil (IRGN1525); that glyph is cropped from a rendering of the page. ImageMagick then draws the strokes black on a transparent ground, since the documents use both polarities. A set is written only when its record count matches; glyph rows must have distinct serials, and sources must be distinct unless the step allows a document's repeats. IRGN1306 has no glyph rows and repeats one working number and two sources, which its step accepts rather than dropping rows. Regenerating needs poppler and ImageMagick.

These are proposal numbers, not scalar assignments. IRGN1841 lists characters for withdrawal while leaving later resubmission possible; IRGN1250 removes J sources from the CJK D candidate for lack of evidence, and some of its characters were proposed again.

## ebag glyphs

GlyphWiki's `ebag_*` names are the 缺字編號 that 引得市 uses for its missing-character index. The set keeps 24,359 records, each the glyph name and a link to its GlyphWiki page; 24,356 render from the dump's KAGE data as sprite sheets, and three keep the name only because two recurse through their components and one has degenerate stroke data.

`bun scripts/import_glyphwiki_ebag.mjs` reads the pinned dump and writes the records; the dump's SHA-256 is in `glyphwiki_ebag_source.json`. `python scripts/build_ebag_sprites.py` renders the sheets; it needs the KAGE engine (GPL-3.0) installed separately. The glyphs are not scalar members: the set counts zero characters and 24,359 unencoded records, and GlyphWiki's related character is not treated as an assignment.

## CBETA missing characters

CBETA keeps a CB code and a composition formula for each missing character (缺字) in its texts. The set lists every code, and the 271 codes the image archive has without a database row. A code with a Unicode character is a member, browsable with its CB code printed under it; the rest are records. The record grid draws CBETA's glyph, or the Unicode character where CBETA has no image. A record card shows CBETA's glyph, the formula and the IDS the general arithmetic notation gives for it (31,451 of 31,664 formulas parse), CBETA's similar Unicode character and Big5 common form where it gives one, and a link to the Ministry of Education's variants dictionary. A workbook adds the radical, stroke count and zhuyin CBETA's web pages give, an IDS for 3,672 unencoded codes, a machine conversion of the formula for 4,747 (2,255 of them without the workbook's IDS), and a Unicode character proposed for 608 codes CBETA leaves unencoded beyond its own similar character and common form. These stay in each record's `workbook` field, and the card shows them in a block headed by the workbook's name. A stroke note that counts the radical negatively (`5=-8+13`) is dropped.

Find searches the unencoded records alongside the characters. A record matches a part its formula or either IDS keeps, in any of the part's written forms (氵 for 水); a part the formula subtracts or replaces does not count. It also matches the workbook's stroke count, a zhuyin reading with or without tone, or a character a source relates it to (CBETA's similar character and common form, the workbook's proposed character). Several clues keep the records that match all of them. A set opts in with `records.search` in the catalogue; CBETA is the only one.

`uv run scripts/import_cbeta_gaiji.py` reads the pinned database and image archive, whose digests are in `cbeta_gaiji_source.json`. It fits each glyph to a 64-pixel cell and packs 256 to a one-bit PNG sheet under `cbeta-glyphs/`. The 271 image-only codes follow the database's codes on the sheets, so adding them left the earlier sheets unchanged. 172 database codes without a Unicode character have no image. CBETA's similar character looks close to the CB glyph without being the same, so it is not counted as an assignment. CBETA reserves U+F0000 plus the code's number as each code's private-use slot. The range overlaps the CNS 全字庫 slots, so the two stay separate schemes: Find reads a slot in each, and the converter takes one scheme at a time or reports the conflict.

## FZ private-use table

Four 方正超大字符集 fonts define 633 distinct BMP private-use slots: 522 in FZKTJW, 122 in FZSongS, 108 in FZJiaoCai GuiFanKai and 106 in FZKTK, with 106 slots shared by at least two faces. The set lists each slot and the faces that define it; no slot is treated as a coded character, and the font files and glyph outlines are not kept.

The public copies are unofficial. `uv run --with fonttools python scripts/build_fz_pua.py` fetches the six files from a pinned commit of the mirror into `cache/fz-fonts/`, reads their cmaps and writes the records; each file's digest is in `fz_pua_source.json`. None of the six files has a plane-16 mapping, so 字統's `G方正楷体` plane-16 table is not reconstructed.

## Dialect characters

Each set holds the characters one doculect coined or gave its own use. Characters shared with the standard written language stay out, so a set takes only a source's dialect-specific tier.

The twelve Chinese sets follow the 嚴式方言字 list of the 全國漢語方言用字總表: 官話, 晉語, 吳語, 徽語, 贛語, 湘語, 客家話, 粵語, 閩語, 閩東語, 閩南語 and 平話. A row joins every group it is labelled with. The list labels Min only as 閩; 閩東語 takes the Min rows it reads at Fuzhou or Gutian, and 閩南語 those it reads at Xiamen, Zhangzhou or Zhangping. Its 寬式方言字 tier, ordinary characters such as 乞 or 比 given a dialect sense, stays out. 日本國字 and 朝鮮國字 take the kokuji and gukja groups of IDS Workshop's open IDS descriptions. A row that the source can only describe with an IDS is a record on its set.

`bun scripts/build_dialect_chars.mjs` rebuilds the sets from the inputs pinned in `dialect_source.json`; the full build calls the same writer. It also writes `dialect_rows.json`, every source row once with its sets, readings and gloss, for the Dialects page. On that page a Min row read at Fuzhou or Xiamen counts as one variety, though it belongs to 閩語 as well.

## G source collections

Thirteen sets index the G source codes that name publications and lists in Unihan `kIRG_GSource`: GDM, GHC, GKJ, GLGYJ, GPGLG, GXM, GZ·U and GZA-1, -2, -3, -4, -6 and -7. A member is an assigned character whose value carries the code; no unencoded row enters these sets. The code under a member is that member's G source serial, such as GDM-00013. The GZA sets split on the serial's first digit, the `[123467]` of UAX #38's `GZA-[123467]\d{5}` pattern, so GZA-5 has no members. GZ·U holds the encoded GZ source; the existing gz set is 字統's broader snapshot of the 古壯字字典, with 7,964 rows including unencoded forms, and keeps its label.

The counts follow Unicode 18.0.0. The [Chinese Wikipedia table for Extension H](https://zh.wikipedia.org/wiki/中日韓統一表意文字) lists that block's counts under Unicode 15.0, such as GDM 128 and GZ 285; later Unihan revisions moved characters between G sources, so a whole-source set counts more. UAX #38 supplies the category names and the six GZA titles.

## G source labels

Character cards show the G source beside its code, and a printed record card does the same; the record grid puts the source under the glyph and in the tile title. The glossary lists GCH 辭海, GCYY 中國測繪科學研究院用字, GBK 中國大百科全書, GJZ 商務印書館用字, GZFY 漢語方言大詞典, GH GB/T 15564 and GKX 康熙字典; a code outside these stays plain. The code stays text; the source name opens a note with the edition or institution. The notes live in [sources.js](../app/lib/sources.js). [UAX #38](https://www.unicode.org/reports/tr38/#kIRG_GSource) defines the codes and the edition behind GCH; the institutional dates come from [CASM](https://www.casm.ac.cn/chbyjj/chyjj/index.html), the [Commercial Press](http://cpem.cp.com.cn/home/aboutcpem) and [Cihai](https://www.cihai.com.cn).

## Sources

- **字統網**, [catalogue metadata](https://zi.tools/api/ma/ma/metadata.json) and each cited `/api/ma/ma/{id}.json` endpoint, retrieved 2026-11-07, with `jmj` and `tc` re-pinned 2026-11-11. These are editorial glyph mappings: some compatibility characters appear as unified forms, dictionary sets can include variants, and G5/KP1 include reconstructions. They do not establish literal membership in every original standard. No blanket redistribution licence was located; the snapshot contains names and factual membership mappings, with no source images or descriptive prose.
- **yi-bai/iwds**, [IWDS XML](https://raw.githubusercontent.com/yi-bai/iwds/master/iwds.xml), retrieved 2026-11-07. This is a maintained transcription of component-variation rules and examples. Example lists contain ellipses and cover both unifiable and non-unifiable cases. The filter indexes explicitly listed scalar forms; their entry IDs and roles are in [the evidence file](../app/public/charsets/iwds-evidence.json). No repository-wide licence was located.
- **數位發展部**, [CNS11643中文標準交換碼全字庫網站](https://www.cns11643.gov.tw), [Properties.zip](https://www.cns11643.gov.tw/opendata/Properties.zip), [MapingTables.zip](https://www.cns11643.gov.tw/opendata/MapingTables.zip), [bulk release dates](https://www.cns11643.gov.tw/opendata/release.txt), version 20260805. The included README defines `CNS_source.txt` column 2 as「該CNS字碼收錄編碼時之來源」. [政府資料開放授權條款第1版](https://www.cns11643.gov.tw/pageView.jsp?ID=59) permits reuse with attribution:「數位發展部，CNS11643中文標準交換碼全字庫網站，https://www.cns11643.gov.tw」。 Live category counts can differ from this release. Private-use mappings are shown as glyph slots and do not establish an assigned scalar. Unihan 18 `kIRG_TSource` fills a scalar assigned after this release; a row keeps its private-use mapping as record evidence. The mapping README's count says three Unicode tables while the archive supplies four; all four named files are read. [Category provenance](../app/public/charsets/cns-sources.json) records exact labels, source counts, member digest and verified official category links.
- **Unicode, Inc.**, [Unihan 18.0.0](https://www.unicode.org/Public/18.0.0/ucd/Unihan.zip) `kIRG_TSource`, for a scalar that the CNS bulk release still maps to private use; [UnicodeData 18.0.0](https://www.unicode.org/Public/18.0.0/ucd/UnicodeData.txt), [Blocks 18.0.0](https://www.unicode.org/Public/18.0.0/ucd/Blocks.txt) and [DerivedAge 18.0.0](https://www.unicode.org/Public/18.0.0/ucd/DerivedAge.txt), [Unicode Licence v3](https://www.unicode.org/license.txt). Literal block sets include assigned scalars only.
- **Unicode, Inc.**, [UAX #38, kIRG_GSource](https://www.unicode.org/reports/tr38/#kIRG_GSource), for the G source codes, their serial patterns and the books behind GZA-1 through GZA-7; [Unihan 18.0.0](https://www.unicode.org/Public/18.0.0/ucd/Unihan.zip) `kIRG_GSource` gives each character's value. The six named publications, the six GZA books and GZ·U are built from it. [Unicode Licence v3](https://www.unicode.org/license.txt).
- **IRG (ISO/IEC JTC 1/SC 2/AG 1)**, [IRG home page](https://www.unicode.org/irg/), working-set table, last modified 2026-12-04, retrieved 2026-12-13 ([archive](https://web.archive.org/web/20261213065914/https://www.unicode.org/irg/)). It lists WS2024 as version 6.0 in preparation ([IRG N2979](https://www.unicode.org/irg/docs/n2979-WS2024v6.pdf), not yet posted at retrieval), serials 00001–04674, block TBD, and WS2021 as Extension J in Unicode 17.0. The page names no letter for WS2024's block.
- **Unicode, Inc.**, [Roadmap to the TIP](https://www.unicode.org/roadmaps/tip/), retrieved 2026-12-13 ([archive](https://web.archive.org/web/20261213065934/https://www.unicode.org/roadmaps/tip/)), which leaves 33480–3CFFF unassigned after Extension J; the [Pipeline](https://www.unicode.org/alloc/Pipeline.html) lists no Extension K. Both support “next extension” and leave the letter K editorial.
- **Chinese Wikipedia**, [中日韓統一表意文字](https://zh.wikipedia.org/wiki/中日韓統一表意文字), section 擴展H區, retrieved 2026-11-10. Its source table named the thirteen codes and gave the block's counts under Unicode 15.0; the sets use Unihan 18.0.0 instead. A wiki is secondary: it points to the codes but does not establish membership. [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
- **Chen Zhuang**, [IRGN1596, CJK_Ev60 Directions,2009-08-07](https://www.unicode.org/irg/docs/n1596r-ExtensionEv6-Directions.pdf). Draft directions identify 06721/U+2AC66 and 06728/U+2AC69 as already encoded in Extension C; the historical status includes withdrawals, deletions and unifications.
- **China**, [IRGN1841,2012-01-01](https://www.unicode.org/irg/docs/n1841-ExtensionEWithdraw.pdf). Lists 134 proposed withdrawals, with possible later resubmission. Their final dispositions and scalar crosswalks remain unverified here. The set's glyphs are cut from the document's pages 2–3, matched to the serial and G source printed beside each one; the document states no reuse terms for its images, and these are proposal glyphs rather than evidence for a scalar.
- **Vietnam**, [IRGN1881,2012-08-28](https://www.unicode.org/irg/docs/n1881-ExtensionEWithdraw.pdf); **IRG editorial group**, [IRGN1896](https://www.unicode.org/irg/docs/n1896-EditorialReport.pdf), accepted through [IRGN1910, M39.3](https://www.unicode.org/irg/docs/n1910-Resolutions.pdf). V04-486A was deleted from version 8.1. G_K0642.17 was temporarily withdrawn after unification with U+26C73. The [withdrawal records](../app/public/charsets/ext_e_records.json) distinguish requests, dispositions and mapped targets.
- **China**, [IRGN1531,2008-11-07](https://www.unicode.org/irg/docs/n1531-ExtensionDWithdraw.pdf). Requests the withdrawal of 3,215 G-source characters from CJK D because the evidence could not be collected in time; the PDF itself prints the draft number “IRG N xxxx”. The set's glyphs are cut from pages 2–26 and matched to the D V20 working number and G source printed beside each one. Neither number is a published scalar, and the document states no reuse terms for its images.
- **Vietnam**, [IRGN1567,2009-01-13](https://www.unicode.org/irg/docs/n1567-ExtensionDWithdraw.pdf). Prints 107 rows of d_v20, a draft code point (ucs_tmp) and a V source, with scanned evidence on pages 2–15. The d_v20 number is a working number and ucs_tmp is a draft code point; neither is a published scalar. The request leaves later resubmission open.
- **TCA**, [IRGN1306,2007-05-30](https://www.unicode.org/irg/docs/n1306-ExtensionDWithdraw.pdf). Asks the IRG to withdraw 6,545 T sources from the CJK D candidate after the 2006 ID-card replacement, leaving 1,614. The attachment prints a row number, C1_V20 and a T source on 61 pages, with no glyph column. C1_V20 is a working number, not a published scalar. The cover states the attachment has 62 pages while its attachment pages run 1–61. Two rows repeat one working number and source, and TC-5229 and TD-4F5C each appear twice.
- **Japan**, [IRGN1198,2006-05-22](https://www.unicode.org/irg/docs/n1198-ExtensionC1Withdraw.pdf). Proposes dropping JMK65904 (C1 no. 08772) from the CJK C1 v6 candidate because it has no lone usage. The codes sit in prose and no glyph is printed for the dropped character; the two page-2 images show the idiom 僥倖. The cover prints “N 1198”; IRGN1198 is the filename form.
- **Japan**, [IRGN424,1997-01-10](https://www.unicode.org/irg/docs/n0424-RemoveJSourceIdeographExtensionA.pdf). Removes one ideograph, A-2360, from Japan's CJK A proposal revision 5 at the Singapore 1997 meeting and leaves 661 proposed characters. A-2360 is a proposal code; the document prints neither a glyph nor a scalar for it.
- **UTC**, [IRGN1525,2008-11-10](https://www.unicode.org/irg/docs/n1525-UNC-UTC-Withdraw.pdf). Withdraws 16 UTC-source characters, UTC00291 through UTC00315, from the UNC (Urgently Needed Characters) proposal for lack of evidence of use; UTC00855, UTC00856 and UTC00867 are explicitly kept pending an IRG determination on unification. The UTC codes are proposal source codes, and each glyph is the private-use character printed in the document, cropped from a rendering of the page. No published scalar is claimed, and the document states no reuse terms for its glyphs.
- **GlyphWiki**, [newest-version dump](https://glyphwiki.org/dump.tar.gz), retrieved 2026-11-10, whose `LICENSE.txt` permits use, copy and distribution, commercial or not, without warranty. The `ebag_*` names are the 缺字編號 posted for 引得市's missing-character index; its numbering and Seal font are described in 阿良人, [20260116「Seal缺字」最新版本發布暨新版「古文字缺字資料庫」公開](https://ebag2007.blogspot.com/2026/01/20260106seal.html), 2026-01-16. That post is a personal announcement, and the numbering is not independently verified here. Sprite rendering uses [kage-engine](https://github.com/HowardZorn/kage-engine) (GPL-3.0) offline.
- **CBETA**, [cbeta_gaiji](https://github.com/cbeta-org/cbeta_gaiji), commit [857156a](https://github.com/cbeta-org/cbeta_gaiji/tree/857156a6d9f37a020d34099447b51a0b72264620) (2026-11-09), `cbeta_gaiji.json`, and [gaiji-CB](https://github.com/cbeta-org/gaiji-CB), commit [e402e97](https://github.com/cbeta-org/gaiji-CB/tree/e402e97cf0065bd3f13854c0b1c92efe23f859c1) (2026-11-01), retrieved 2026-11-14. The README defines the fields; the composition rules are CBETA's [組字式基本規則](https://archive.cbeta.org/data-format/rare-rule.htm). Neither repository states a licence. The images are low-resolution bitmaps, and the sheets resample them.
- Two workbooks, `CBETA難字庫.xlsx` (18,769 rows, 2026-01-12) and `CBETA難字庫IDS版_1.2.xlsx` (2026-09-11), privately supplied on 2026-11-14 with an image archive, pinned by SHA-256 in `cbeta_gaiji_source.json` and copied to `cache/cbeta-workbooks/` before an import. Their maker is not recorded beyond the file properties. They hold 18,769 of the same CB codes with notes from CBETA's web pages; every formula matches the database. The second revises one note's punctuation and adds a machine-converted IDS column and an IDS or proposed-character column, which its notes sheet says is 97% complete. The radical, strokes, zhuyin, both IDS columns and the proposed characters are read from it; they are a third party's transcription and identifications, not CBETA's database.
- **方正超大字符集**, unofficial copies in [FangZhengChaoDaZiFuJi](https://github.com/xiangrongjingujiu/FangZhengChaoDaZiFuJi), commit [1ecfaaf](https://github.com/xiangrongjingujiu/FangZhengChaoDaZiFuJi/tree/1ecfaafaa9a8f9661e878fd507094e83a33226b3) (2021-05-30), retrieved 2026-11-12; FZKai-Z03 5.30, FZKai-Z03S 5.30, FZJiaoCai GuiFanKai 1.02, FZSongS-Extended 2.00, FZKaiS-Extended 1.00 and FZSongS-Extended(SIP) 2.00, © Founder Corporation. The copies carry no licence; only their cmap facts are used, and no font file or glyph outline is stored. All six lack plane-16 mappings.
- **ambar/fangyanzi**, [汉语方言字](https://github.com/ambar/fangyanzi), commit [760a0a2](https://github.com/ambar/fangyanzi/tree/760a0a2de3e02bb902807372556cedaef9d117f0) (2022-11-01), `data/fangyanzi.json`, retrieved 2026-11-14, MIT. A transcription of the 全國漢語方言用字總表 (its headings count 529 嚴式 and 2,582 寬式 characters), which its README calls the 漢語方言用字規範 of the Ministry of Education's language resources protection project, collected mainly from the 現代漢語方言大詞典. The publisher, date and edition of the original were not located, and the transcription replaces its private-use glyphs with Unicode characters or IDS, correcting labels and readings as its README lists.
- **IDS Workshop**, [open IDS descriptions](https://github.com/mkpoli/ids-input/tree/a35965b21260748d9eb0bdf21a6c3246b015b163/data/open-data), commit a35965b (2026-11-10), `descriptions.tsv`, CC0 1.0. The kokuji group cites [A list of kokuji](http://www.sljfaq.org/afaq/kokuji-list.html) (sljfaq.org, undated) and English Wikipedia's [Kokuji](https://en.wikipedia.org/wiki/Kokuji); the gukja group cites Korean Wikipedia's [국자의 음역자와 구결자](https://ko.wikipedia.org/w/index.php?title=국자의_음역자와_구결자&oldid=42393816) (CC BY-SA 4.0). The IDS come from [BabelStone IDS](https://www.babelstone.co.uk/CJK/IDS.TXT) (Andrew West, 2025-06-27). These are curated examples, not complete inventories.
- **NGWU YOH**, personal communications dated 2026-11-06 and 2026-11-07 requesting character-set search and an Extension E withdrawn set; privately supplied screenshots of 字統網 and CNS11643. These establish the interface reference and requested category, with no independent character-membership evidence.

## Data and checks

The checked-in [catalogue](../app/public/charsets/index.json), per-set text files, `.codes.tsv` files and [source digests](../app/public/charsets/sources.json) work without requests to external services. Each member file has one member per line, so a jamo sequence stays one member. Each code file has one `character<TAB>code` line for each member the source gives a code, in the set's source order; the catalogue's `codes` field points to it. A member without a source code keeps no line. The generator checks downloaded bytes, and the digests an importer pins in its `<id>_source.json`, against recorded SHA-256 values. Source files are cached under `cache/`; changed inputs require a reviewed digest update.

```sh
bun scripts/import_irg_records.mjs
bun scripts/import_glyphwiki_ebag.mjs
uv run scripts/import_cbeta_gaiji.py
bun scripts/build_charsets.mjs
bun scripts/build_g_sources.mjs
bun scripts/build_dialect_chars.mjs
bun run verify
bun run build
bun scripts/check_charsets.mjs
```

`bun scripts/build_g_sources.mjs` refreshes the thirteen G source sets from the pinned Unihan bytes without rebuilding the 字統 catalogue; the full build calls the same writer. The browser check serves the built distribution through Playwright request routing, so it requires no preview server. It covers selection, browsing, every search channel, URL history, stale requests, failures, retry, keyboard focus and both themes at desktop and phone widths. Screenshots are written under `shots/`.
