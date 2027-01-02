# Materials

What this site is built from and where its limits are. Retrieved 2026-11-05 unless noted. Every table's
own source and terms are also in the site, on its Sources page and on each method's page.

## Scope

The site finds characters of sinographic writing systems: Han and its Small Seal forms, the extended
sinographies that reuse and extend it such as Chữ Nôm and Sawndip, and the kana and Nüshu derived from it. The genealogy compares Tangut,
Khitan and Jurchen with Han. These examples open the cited sources and stay outside the search index. A standard's table can be browsed in full where it lists characters outside
this scope, as GB/T 12052 does for Hangul and symbols; a search still covers only the scripts above.
The terms follow Zev Handel's "sinographic" and "siniform", Marc Miyake's
"extended sinography" (2017, *Encyclopedia of Chinese Language and Linguistics*) and 吉池孝一 (2006,
「中国周辺の漢字系文字」), who counts kana and Nüshu as 漢字系文字. They are taken from a summary in a private
Discord discussion of 2026-10-27, and the works themselves were not read.

## Characters, codes, readings

| Source | Gives | Terms |
| --- | --- | --- |
| [Unihan 18.0.0](https://www.unicode.org/Public/18.0.0/ucd/Unihan.zip), SHA-256 `4c93ea9c…d43e` | readings, shape codes, dictionary positions, encodings, variant relations, the one-line gloss, ordering | Unicode License v3 |
| [漢字音典 MCPDict](https://github.com/osfans/MCPDict) release 20261104, APK SHA-256 `1b562a6e…ccb0`, with [音典](https://nk2028.shn.hk/yindian/) by nk2028 | 3,314 varieties' readings: historical, dialect, foreign, opera | Repository MIT. Its README asks to be told of copyright concerns and states no terms for the tables; each variety's own source is shown on its page |
| [Từ điển chữ Nôm Tày](https://nomfoundation.org/nom-tools/Tu-Dien-Chu-Nom-Tay?uiLang=en), Hoàng Triều Ân (ed.), Dương Nhật Thanh and Hoàng Tuấn Nam, Nhà Xuất Bản Khoa học Xã hội, 2003, digitized by the Vietnamese Nôm Preservation Foundation; retrieved 2026-11-17 | 2,774 headwords with their Quốc Ngữ readings, definitions and example lines | © 2001–2026 VNPF. Non-commercial public use with attribution and a link; commercial use needs the Foundation's permission |
| [教育部《臺灣台語常用詞辭典》](https://sutian.moe.edu.tw/), [KipSutianData.json](https://chhoetaigi.github.io/KipSutianDataMirror/public/20261019-0109/bunji/KipSutianData.json) 20261019-0109, SHA-256 `2d4aa6db…6af3`, via ChhoeTaigi KipSutianDataMirror | 999 entries marked 替 across 914 headwords, with readings, 異用字 and first glosses | CC BY-ND 3.0 TW; the rows are shown as the dictionary prints them |
| [TshetUinh.js](https://github.com/nk2028/tshet-uinh-js) 0.15.4 and [tshet-uinh-examples](https://github.com/nk2028/tshet-uinh-examples) 20260629.0.1 by nk2028, over [tshet-uinh-data](https://github.com/nk2028/tshet-uinh-data) | Guangyun positions and fanqie, and romanizations and reconstructions computed from them | MIT; data CC0-1.0 |
| [葦手入力](https://ashide.otodo.net/) version 5, 中山春明, 2021-12-10 | kana shape codes | None stated for version 5; the [2018 repository](https://github.com/haruakira/Ashide) is GPL-3.0 |
| [cin-tables](https://github.com/chinese-opendesktop/cin-tables) | 106 `.cin` tables | Per file; the header line is shown on each method's page. Repository CC0-1.0 |
| [宇浩輸入法 Yuhao](https://github.com/forfudan/yuhao-ime-release) v3.13.0, 朱宇浩, retrieved 2026-11-08 | the five schemes’ full and short codes: 123,380 characters before scope filtering, 103,964 indexed | CC BY-NC-ND 4.0: non-commercial use, and modified works may not be distributed. Indexed for search, with the licence shown on each method’s page |
| 小鶴兩分 code table, file `两分百度码表.txt`, SHA-256 `813bfd08…341a`, privately supplied 2026-11-14 | 97,914 indexed mostly rare characters (97,925 in the file) by four-letter codes derived from 小鶴雙拼 keys of component names (山火 → `ujho`); 22 two-letter and 29 six-letter lines are kept as they are | Author, source and licence not stated. Four stray lines and nine plane-16 private-use component glyphs are dropped |
| Rime tables named in `scripts/sources/index.mjs` | codes and spellings | Per repository |
| [UnicodeData.txt and NushuSources.txt](https://www.unicode.org/Public/18.0.0/ucd/), Unicode 18.0 | kana names, Nüshu readings and Nüshu Duben positions | Unicode License v3 |
| [SealSources.txt](https://www.unicode.org/Public/18.0.0/ucd/SealSources.txt), Unicode 18.0, SHA-256 `05ba2c22…aa90` | each Small Seal form's modern character, Shuowen radical, and number in four Shuowen editions; simplified forms of the modern characters are converted by OpenCC | Unicode License v3 |
| Michel Suignard, [Considerations concerning the Small Seal encoding initiative](https://www.unicode.org/wg2/docs/n5294R3-ConsiderationsSmallSeal.pdf), WG2 N5294R3 (L2/25-049R), 2025-01-26 | the editions behind the source tags: Tenghuaxie (THX, which the file calls a unified source) and Chen Changzhi (CCZ) of Xu Xuan's text, Qi Junzao's 1839 carving of Xu Kai's (QJZ), and Duan Yucai's 經韻樓本 (DYC). The draft writes extra THX numbers as X- and KD-; the final file writes TH-X and TH-Y, and what those mark was not checked | Unicode document; cited, not reproduced |
| [hentaigana.el](https://github.com/kawabata/hentaigana) 1.170817, 川幡太一 | the Han character each hiragana and hentaigana form was written from, and hentaigana by modern kana | GPL-3.0-or-later |
| [rime-hentaigana](https://github.com/yuanhao-chen-nyoeghau/rime-hentaigana) | kana by spelling | Apache-2.0 |
| 综合频率表(由高到低).csv, privately supplied 2026-11-14, SHA-256 `99b916a3…dc1d` | character counts over a classical-text corpus of 1.56 billion characters, 59,279 characters; orders characters within each tier of commonness. Corpus and compiler not stated; classical usage only | None stated |
| `unicode_nushu_data.csv` in [漢字音典 MCPDict](https://github.com/osfans/MCPDict), commit `cc3e293` | the Han characters each Nüshu character corresponds to, with traditional forms converted by OpenCC | MCPDict repository MIT; no separate terms stated for this table |
| [自造字轉換字碼工具](https://happyhakka.moe.edu.tw/crechar/index.html), Ministry of Education, Taiwan; [wordbooks.js](https://happyhakka.moe.edu.tw/crechar/wordbooks.js), retrieved 2026-11-07, SHA-256 `685336386d696c30114ab779ebafef2bbb56a098f22de60f1f6ef68475d16923` | 59 PUA-to-Unicode assignments for the early Windows Taiwanese/Hakka fonts | ©2024 Ministry of Education, R.O.C. All rights reserved; no separate data licence stated |
| [Unicode-今昔文字鏡番号対照表](https://www.seiwatei.net/info/chtucmj/), 青蛙亭漢語塾 | 今昔文字鏡 numbers for 28,934 BMP characters | Free download and use. The author states it is unofficial, made without permission from 文字鏡研究会, and covers the BMP only |
| [HKSCS-2008 mapping table](https://www.ccli.gov.hk/en/archive/mapping_table_2008.html), [file](https://www.ccli.gov.hk/doc/hkscs-2008-big5-iso.txt) | 2,353 PUA-to-Unicode assignments, from the ISO/IEC 10646-1:1993 PUA to the 2003 characters | CCLI Terms of Use; the code-point mapping is treated here as factual data |
| [hypua-unicoder](https://github.com/SaschaNaz/hypua-unicoder), Kagami Sascha Rosylight | 5,661 Hanyang PUA codes to Hangul jamo sequences | ISC. The table was obtained via hypua2jamo and the KTUG HanyangPuaTableProject; terms for the upstream table are not stated |
| [CNS11643全字庫](https://www.cns11643.gov.tw/), [MapingTables.zip](https://www.cns11643.gov.tw/opendata/MapingTables.zip) 20260805, `CNS2UNICODE_Unicode 15.txt`, crossed with Unihan `kIRG_TSource` | the CNS code of all 20,659 private-use slots, and the Unicode character of the 516 assigned since | Open Government Data License 1.0; Unicode License v3 for Unihan |
| [CBETA 缺字資料庫](https://github.com/cbeta-org/cbeta_gaiji), commit 857156a | the CB code of 31,935 slots at U+F0000 plus the code's number (31,664 database codes and 271 from the image archive), and the Unicode character of 16,607 | No licence stated in the repository |
| [字統網 G中华书局宋](https://zi.tools/?secondary=character_set&set=G%E4%B8%AD%E5%8D%8E%E4%B9%A6%E5%B1%80%E5%AE%8B), `gzhs.json` as the character-set catalogue pins it; `中华书局15平面失收IDS.xlsx`, privately supplied 2026-11-14 | the 中华书局宋 font's plane 15 slots: 27,939 that 字統 names by a Unicode character or an IDS, and 14,888 more from the workbook, 224 of them described by an IDS or a character. The other 14,664 are known to hold a glyph and nothing else. Two workbook rows repeat slots 字統 describes; 字統's description is kept | 字統: no reuse terms stated. Workbook: no licence or compiler stated |
| [Nom Na Tong](https://github.com/nomfoundation/font) 5.21, Vietnamese Nôm Preservation Foundation: release notes 4.6–5.21 and `5.01ConversionTable.tsv`; [`PUARoadMap.txt`](https://github.com/nomfoundation/font/issues/57), posted 2026-11-16 with corrections of 2026-11-20; Unihan 18.0 `kIRG_VSource`; [IRG N2932](https://www.unicode.org/irg/docs/n2932-WS2024v5.pdf), WS2024 v5.0, 2026-05-31. Checksums in `scripts/sources/nomnatong.json` | the font's plane 15 private-use slots, 7,785 with the ones older releases used: 2,359 mapped by those sources, 193 of them to a character and a reading mark (U+16FF0, U+16FF1); 3 mapped because the font draws them with an encoded character's outline, marked as derived; 3,526 described by IDS, 316 of them as a variant (〾) of the base character of a variation sequence the foundation has not settled; 1,897 undescribed. The 20 codes U+2FAB4–U+2FBFE that 5.21 gives ahead of Unicode are read as their slots and never written. `nom-marks.woff2` cuts the 193 marked characters from the font, under `LICENSE-NomNaTong.txt` | MIT for the font and its release files; Unicode License v3 for Unihan. No separate terms are stated for the road map or the IRG chart; the mappings and IDS are treated as factual data |
| [L2/06-394](http://www.unicode.org/L2/L2006/06394-gb18030-2005.txt), Ken Lunde, Adobe Systems, 2006 | 24 PUA-to-Unicode assignments kept by GB 18030-2005 | Unicode UTC document; the code-point mapping is treated as factual data |
| [yi-bai/iwds](https://github.com/yi-bai/iwds), `iwds.xml`, fetched 2026-11-08, SHA-256 `886b426ea3d1d329749e02b32cccd5082d31d6cf1b996ea37bdae5ac593ca491` | which spellings of a part count as one, and the character pairs they disunify | No repository-wide licence was located |
| [BabelStone IDS](https://www.babelstone.co.uk/CJK/IDS.TXT), Andrew West | which parts each character is written with | As stated in the file |
| [CHISE IDS](https://www.chise.org/ids/), the eighteen `IDS-UCS-*.txt` files at `chise/ids` commit [`c3057f8`](https://github.com/chise/ids/tree/c3057f890b4d7a990628873f19274ec33b58a7aa) (2026-11-04) | further descriptions of the same, including characters BabelStone leaves out | GPL-2.0-or-later; the build copies the descriptions, so the generated site data carries that licence |
| [漢字構形資料庫](https://cdp.sinica.edu.tw/cdphanzi/), 莊德明, 〈[構字式的處理技巧](https://cdp.sinica.edu.tw/service/documents/T960419.pdf)〉, 中央研究院資訊科學研究所, 2007 | the thirteen composition symbols (Big5 8DF1–8DFD, Unicode U+F6A3–U+F6AF) and their meanings; table 1 is the reference for the shapes redrawn into `cdp-composition.woff2`. The formulas date from the database's version 1.4 of 2002-05-17: table 1 of 莊德明・鄧賢瑛, 〈[文字學入口網站的規畫](https://cdp.sinica.edu.tw/cdphanzi/documents/T980331.pdf)〉, 2009, p. 2 | No licence is stated for the handout. The font's drawings are this project's own, under the repository's MIT licence |
| [Korean History Database, 파자 검색 help](https://db.history.go.kr/resources/unicode/help/help07.jsp), 국사편찬위원회 | the 破字 signs `+` (left-right), `-` (delete), `/` (top-bottom), `*` (combine), grouping, and the database's `▼` variant mark | A public help page; no separate data licence is stated. The rules are implemented; no records are copied |
| [GB/T 12052-1989 信息交換用朝鮮文字編碼字符集](https://archive.org/details/GB-T12052-1989/page/n1/mode/2up), 国家技术监督局 (1989-12-29 批准, 1990-07-01 實施) | the layout §4.3–§5.2 and Appendix A: 5,979 graphic characters in a 94×94 table, 682 symbols and 5,297 Korean rows (3,424 first-level, 1,873 second-level including the 94 吏讀字 at 71-89–72-88). The standard prints 5,300 Korean characters and a second level of 1,876, three more than the table holds; 5,297 reconciles with the stated total. The GK set lists every printed position: 5,954 distinct characters after 23 repeated glyphs, with the two 吏讀字 positions whose printed glyph has no scalar (72-33 and 72-67) kept as records. Read on the Internet Archive (OCR checked against page images); the standard itself is cited, not reproduced |
| [Jaemin Chung, GB 12052-89 to Unicode](https://github.com/harjitmoe/ecma35lib/blob/3ac8f4561c388b3744e0a2b221773eb602c09702/ecma35/data/multibyte/mbmaps/Other/gb12052-uni.txt), 2014-12-20, in [ecma35lib](https://github.com/harjitmoe/ecma35lib) | each of the 5,979 positions with its kuten code and Unicode scalar or two- to three-jamo sequence; the site's GK set follows it, keeps 23 repeated glyphs once, and leaves the two positions 字統 describes as IDS to its records. The transcription assigns 壭 (U+58ED) and 噕 (U+5655) to 72-33 and 72-67; 字統 reads the printed forms as ⿱土𰆊 and ⿱爲𰆊, so the site records the disagreement rather than choosing between them. Its agreement with the standard's layout, with GB 2312's three glyph choices (01-04, 01-10, 03-04) and with UTN #60 was checked before the data was read | No licence is stated for the repository; the code-point mapping is treated as factual data, and none of its comments or prose is copied |
| [UTN #60, Legacy Hangul Syllables Mappings](https://www.unicode.org/notes/tn60/), Ken Lunde and Jaemin Chung, 2026-07-02 | the GB/T 12052 column's 3,373 first-level Hangul assignments, every one equal to the transcription above; a check on the rows, not a source of them. The archaic second level maps to jamo sequences, which the note does not cover | Unicode Terms of Use |
| [CBETA, 一般組字式基本規則](https://cbetaonline.dila.edu.tw/doc/en/02-04_create_word.php) ([Chinese](https://archive.cbeta.org/data-format/rare-rule.htm)) | the general arithmetic signs `*` (left-right), `/` (top-bottom), `@` (contain), `-` (delete), `-+` (replace), `?` (unknown), `()` and `[]` | Public pages; no separate data licence is stated. The rules are implemented; no records are copied |
| [Nguyễn Quang Hồng, “Khái lược về chữ Nôm Ngạn”](https://storage-vnportal.vnpt.vn/vass/hannom/images_upload/pdf_1410.pdf), *Tạp chí Hán Nôm* 6 (85), 2007, pp. 45–58 | the signs `+`, `/`, `\`, `<`, `>`, `vt` and `{ }` (p. 46) | Public PDF; no licence is stated. The rules are implemented; thirteen formulas serve as tests |
| [Noto Serif Tangut](https://github.com/notofonts/tangut), [Noto Serif Khitan Small Script](https://github.com/notofonts/khitan-small-script), [Alari Xuwasun Jurchen](https://dorontu.com/) | single-glyph subsets for the traditions chart | [OFL-1.1](../app/public/traditions/OFL.txt) |
| [Noto Sans Nushu and Noto Serif Hentaigana](https://github.com/notofonts) | glyphs for Nüshu and hentaigana | OFL-1.1 |
| [Jigmo](https://kamichikoichi.github.io/jigmo/) 2025-09-12, 上地宏一 | glyphs for Han characters a system lacks, cut into slices by `scripts/build_fonts.py`, and the rare characters the pages show into small fonts by `scripts/build_page_fonts.py` | CC0-1.0 |
| [Sealie](https://github.com/iebb/sealie) 1.4.0 Regular, ieb, [release](https://github.com/iebb/sealie/releases/tag/v1.4.0) 2026-12-04, SHA-256 `1c37cadc…e758` | glyphs for the 11,328 Small Seal characters, cut by `scripts/build_fonts.py` into 256-code-point slices | OFL-1.1. A monoline display design marked experimental by its author; its README says OpenAI image generation made the first drawings and reviewed centrelines form the source. Its forms are a modern stylisation, not a facsimile of any Shuowen edition |
| [LXGW Seal 霞鶩篆書](https://github.com/lxgw/LxgwSeal) v0.001-alpha.10.8 Regular, lxgw, [release](https://github.com/lxgw/LxgwSeal/releases/tag/v0.001-alpha.10.8) 2026-10-08, SHA-256 `06100c9d…c29e` | second Small Seal specimen on the character card for the 165 Small Seal characters it covers, subsetted by `scripts/build_fonts.py` to `app/fonts/lxgw-seal.woff2` | OFL-1.1, `LICENSE-LxgwSeal.txt` (web-font subsetting permitted with Reserved Font Names). Stroke outlines derived from Klee One (Monotype KK, OFL-1.1) and ASCII from Gungsuh (HanYang I&C, OFL-1.1); only the Small Seal block code points are bundled |
| [全字庫正宋體 TW-Sung-Plus](https://www.cns11643.gov.tw/downloadList.jsp?ID=2), 數位發展部, `Fonts_Sung.zip` 20260805 | glyphs for the private-use slots of unencoded CNS source rows, cut by `scripts/build_fonts.py` | 政府資料開放授權條款第1版 (OGDL 1.0), attribution「數位發展部，CNS11643中文標準交換碼全字庫網站」 |
| BabelStone Han PUA 1.472, Andrew West | glyphs for the numbered components IDS.TXT leaves without a fragment, cut to `app/fonts/IDSNumbered.woff2` | Arphic Public License, `LICENSE-BabelStoneHanPUA.txt` |
| [ids-input](https://github.com/mkpoli/ids-input) (the [IDS Workshop](https://ids.mkpo.li/)'s editor), commit `bef09af2`, with the tables it bundles: BabelStone IDS (2025-06-27), [Yi Bai IDS](https://github.com/yi-bai/ids) (commit `2f5edf58`), its component names, forms and palette, and its character vocabulary from Unihan 18.0.0 and KANJIDIC2 | Find's IDS search, the characters a description names and those written with it, and the **Compose IDS** editor | ids-input MIT; Yi Bai IDS MIT; BabelStone IDS public domain; the character vocabulary CC BY-SA 4.0 as a whole (KANJIDIC2, EDRDG), its Unihan rows Unicode License v3. Licences of each table are in the package's `data/README.md` |
| [han-compose](https://github.com/mkpoli/han-compose), MIT; outlines from Noto Sans CJK JP and Plangothic (SIL OFL 1.1), with KanjiVG-assisted cuts (CC BY-SA 3.0) | draws an IDS as sans-serif outlines; the three composed CNS rows in `app/fonts/cns-composed.woff2` | MIT code; the drawn glyphs carry the fonts' OFL and, for KanjiVG cuts, CC BY-SA 3.0 |

**朝鮮國字**

`data/gukja.json` holds the 128 characters of Korean Wikipedia's [국자의 음역자와 구결자](https://ko.wikipedia.org/w/index.php?oldid=42393816) (revision 42393816, CC BY-SA 4.0), 115 for sounds (音譯字) and 13 marks of 口訣, through the open IDS data of ids-input that the 朝鮮國字 set of the dialect page uses. `scripts/import_gukja.mjs` writes it.

- The page `/gukja` takes each reading apart into initial, vowel and final. The order follows [NGWU YOH, 2026-12-28](https://github.com/mkpoli/han-input/issues/680): finals by place with open, nasal and stopped ones side by side, vowels by 開合齊撮, initials 喉牙唇齒舌.
- Editorial choices: ㅓ and ㅡ count as 開, ㅗ and ㅜ as 合; readings without a final stand beside ㅇ and ㄱ; ㅅ and ㅈ have a table of their own after ㄴ and ㄹ.
- 㗠 (비롯) has two syllables and 𬼝 has no reading in the source. They stand below the tables.
- Nine characters have a code point only since Unicode 18.0 (Extension J) and are added by the script. Eleven have none and are drawn from their description.

**方塊白文**

`data/baiwen.json` holds 389 entries for 353 made characters and 851 for borrowed ones from 韋韌《〈雲龍白曲殘本〉文字整理與研究》 (社會科學文獻出版社, 2017), tables 4-5 to 4-15, pp. 108–135, and tables 4-1 and 4-2, pp. 68–99, read from the page images. `page` is the printed page and `at` the table and row. Readings, meanings and components are as printed; the traditional form of a meaning is a conversion. `ids` describes the printed glyph, and `char` is the Unicode character with the same description in the IDS corpus of ids-input.

- Left out: 4-5 nos. 10, 20 and 41, whose glyph cell is empty in the book, 4-5 no. 82, whose glyph is not clear on the scan, and 4-12 no. 18 (硬), which repeats the glyph of no. 6.
- 4-5 no. 96 is printed `Tui` without a tone; the entry has tui.
- 4-12 no. 19 (随) repeats the glyph of no. 7 in the table; the entry follows the example on p. 124, ⿰口隨.
- The book prints 4-5 no. 18 (真), 4-6 no. 88 (舊) and no. 107 (廢) with strokes left out. `ids` describes these in full, `short` marks them, and no Unicode character is given.
- 4-5 no. 12 has its two component columns exchanged in print. The entry has 得 as sound, as the remark in the same row says.
- Components are given as the column prints them where the glyph differs: 4-5 no. 11 (glyph 木, column 束), no. 70 (湯, 客), no. 80 (髟, 髻), 4-6 no. 73 (按, 安), no. 76 (生, 牛), no. 114 (默, 墨), 4-7 no. 4 (迤, 拖), 4-8 no. 1 (冲, 春), 4-9 no. 3 (茶 beside 毒, 毒 only), 4-12 no. 32 (蕎, 喬), 4-14 no. 29 (凳, 登).
- For 4-15 no. 30 (彪) the book puts a question mark before 假借, and the entry marks the meaning with one.
- A `full-loan` (全借字, table 4-1, 324 rows) is a Chinese character with its sound and meaning, a `sound-loan` (音讀字, table 4-2, 527 rows) one with its sound only. Each row of the book is an entry. They have `char` and no `ids`.
- Readings of borrowed characters that look like misprints stay as printed: 濃 442 (4-1 no. 110), 勝 56 (no. 256), 㑷 5 (4-2 no. 523), 直 tɕɿ (no. 495), and v without the syllabic mark in 4-1 no. 111 and 4-2 nos. 245, 506 and 507. 丈 (4-2 no. 480) has the character 疳 in place of its tone; the entry has tsa.
- The meanings 准 (4-1 no. 160), 干 (4-2 no. 200) and 发 (no. 249) are not converted, since the book does not show which traditional character is meant.
- Table 4-15 lists further uses of characters in the other tables. Only the uses marked 假借 or 通假 are entries of their own.

**訓讀**

The [Ministry’s 漢字用字原則](https://sutian.moe.edu.tw/zh-hant/piantsip/hanji-iongji-guantsik/) distinguishes 訓用字 from other uses of 替, including sound loans. It calls 人 *lâng* a 訓用字 and suggests 農 or 儂 as its 本字. For 田 *tshân* it gives 塍 as the original and calls 田 a substitute. The more specific classification as 訓用 remains a proposal.

| Reading | Evidence and limits |
| --- | --- |
| 人 *nang5*, *nang7* | [潮州母语, 人](https://www.mogher.com/%E4%BA%BA) marks both readings 訓 and gives 侬 as the original. The examples retain the online dictionary’s ～ for the headword. |
| 田 *tshân* | [NGWU YOH, 2026-12-06](https://matrix.to/#/!p6_lnZVhtbE6MQBaiOiuhmjRffza6M-b0s6khTG5Qog/$kStVpQYZ_TO_JD6MHSoheUK8Mm7-PGGKwA4_OKkDrK4) proposed the place names 莆田 and 大田. [台字田, chhân](https://ji.taioan.org/chhoe/?tab=gisu&x=tshan5) records both in Pe̍h-ōe-jī and notes variation. The historical analysis remains uncertain. |
| 濁 *lô* | [Education Ministry, 濁水溪](https://sutian.moe.edu.tw/zh-hant/su/21447/) records the pronunciation. [NGWU YOH, 2026-11-18](https://github.com/mkpoli/han-input/issues/135) proposed its inclusion. |
| 怹 *in* | [NGWU YOH, 2026-11-18](https://github.com/mkpoli/han-input/issues/135) proposed 怹 as the headword. The [Ministry entry](https://sutian.moe.edu.tw/zh-hant/su/13567/) lists 怹 as an alternative spelling of 𪜶. |
| 廣州話 (51 characters, 56 readings) | [玄平方, 廣州話的訓讀與本讀（2022.8.12）](https://zhuanlan.zhihu.com/p/425580724) (edited 2023-01-26, consulted 2026-12-22), using Jyutping. Six original-character cells (凹, 舐 *laai2*, 泡, 跛, 瘸, 逛) and one 俗作 note under 撓 appear as U+FFFD replacement characters on Zhihu and are omitted rather than reconstructed; 彙’s two readings (*wui6* 匯 and *leoi6* 類) are stored as separate rows. |
| 漢語方音字匯, 20 places (124 characters, 300 readings) | 北京大學中國語言文學系語言學教研室編《漢語方音字匯》第二版, 文字改革出版社, 1989. Every reading whose footnote names the character the reading belongs to. Tones are not recorded. Page 78 (lower half) and page 142 could not be read in the scan. Readings marked 俗 without a named character are left out, since the book's 俗 covers more than 訓讀. |
| 海口話 (21 characters) | 杜依倩〈海口方言訓讀字再補〉,《語文研究》2008年第4期, 52–54. |
| 瓊州話 (171 characters, 172 readings) | 梁猷剛〈瓊州方言的訓讀字〉 and〈（二）〉,《方言》1984年第2期, 146–154, and 第3期, 213–226; 陳鴻邁〈瓊州方言訓讀字補〉,《方言》1993年第1期, 42–52. Tone values follow the table in the first paper. |
| 潮陽話 (66 characters) | 張盛裕〈潮陽方言的訓讀字〉,《方言》1984年第2期, 135–145. The printed tone letters are written as numbers. |
| 潮汕話 (20 characters) | 林倫倫〈潮汕方言訓讀字研究——兼談方言字典對訓讀字的注音〉,《汕頭大學學報（人文科學版）》1986年第3期, 115–122, in the Teochew romanisation of the paper. |
| 越南、柬埔寨、老撾潮州話 (152 characters) | 陳曉錦〈越南、柬埔寨、老撾三國潮州話訓讀現象比較〉,《廣東技術師範學院學報》2009年第4期, 79–84. |
| 成都石板灘客家話 (49 characters, 50 readings) | 朴正俸、宋伶俐、官玉〈成都石板灘客家方言的訓讀字〉, 2025年第17期（總第390期）, 17–21, [DOI](https://doi.org/10.14014/j.cnki.cn11-2597/g2.2025.17.018). Readings follow the first table; differences in the second are noted. |
| 雲龍白語 (64 characters, 65 readings) | 韋韌《〈雲龍白曲殘本〉文字整理與研究》, 社會科學文獻出版社, 2017: table 4-3, pp. 101–103, and 見 from p. 100. Characters of a manuscript song book in 方塊白文 collected at 寶豐, 雲龍 in 1958, which the book classes as 訓讀字; some of these readings are close to the Chinese ones, and the classing is the book's. Characters keep the form printed there (头, 审, 銕). |
| 臺灣台語《臺日大辭典》 (95 characters, 101 readings) | 小川尚義主幹《臺日大辭典》（臺灣總督府，1931–1932，上下卷），經 [ChhoeTaigi](https://github.com/ChhoeTaigi/ChhoeTaigiDatabase) 林俊育台文譯本核對原卷頁碼與白話字讀音，並對照教育部《臺灣台語常用詞辭典》推薦用字；選錄單字詞頭中以義借用之訓用字例，本字欄僅列辭典異用字、非替本字或原書語源註記所見者，教育部本身標「替」者僅於釋義註記推薦用字（[#785](https://github.com/mkpoli/han-input/issues/785)）。 |

The rows from printed studies are in `app/public/hun/cited.json`, one reading per line with its page. A dash stands
where a paper lists the character without a reading. Characters printed in simplified form are given in traditional form.

Online entries consulted 2026-12-15 (Guangzhou article 2026-12-22). The Guangyun position belongs to the written headword. A separate position for a dialect reading requires its own evidence.

The 構字式 converter (`src/legacy.js`) reads the thirteen symbols and writes IDS; a shape marker yields
its parts joined by `·`, since the writing order it records does not give their arrangement. The font
draws the symbols after the handout's table; it does not reuse the handout's embedded font.

The arithmetic converter (`src/arithmetic.js`) reads three notations. The Korean History Database uses
`+` for left-right and `*` for a combination with no fixed position, so `*` becomes IDS overlap `⿻`;
`-` becomes the IDS subtraction sign `㇯`, and `▼` marks a variant. CBETA's general formula uses `*` for
left-right, `@` for containment (IDS `⿴`) and `-+` for a replacement (IDS `⿻` of the remainder and the
addition); `?` is an unknown part and `[]` separates a formula from running text. Precedence is read from
the arithmetic signs (`*`, `/` before `+`, `-`, with `()` overriding); the Korean help states only that
`()` comes first. Search converts the formula to its parts and asks the same part index the finder uses.
The example `▼(乙*車)` and the report that the database's rendering is not deterministic come from
[@sebansios's post of 2026-07-26](https://x.com/sebansios/status/2081348644020916467).

The Vietnamese notation is the one Nguyễn Quang Hồng sets out on p. 46 of his paper on chữ Nôm Ngạn and
uses for its list of 139 characters. `+` is left-right, `/` above-below and `\` puts the second part in
the middle of the first; the one example is 行\市, read as `⿲彳市亍`, and other first parts give `⿴`.
`<` says that the left part encloses the right and `>` the reverse. The paper prints none of these
characters, so the kind of enclosure is inferred: a part takes the kind it has in ids-input's corpus (疒
`⿸`, 門 `⿵`). 両 encloses nothing there; its `⿵` is NGWU YOH's reading (Glyph Atlas chat, 2026-12-28). Any other gives `⿺` with `<`, as 尾 and 辶 do in the paper's other cases, and `⿹` with `>`, as
飞 does. `vt` says that a part loses its left side, "etc.", when joined; the paper also writes 乄 as 爲 vt. Its four cases are written out (钱 as 戋, 懷 as 褱, 能 as ⿱匕匕, 爲 as 乄), of which only
乄 is printed; any other shortened part gets `〾`. The paper has no formula with two signs, so the
precedence above is applied.

The general formula is CBETA's, not a Korean-only convention. Japan's
[SAT project](https://21dzk.l.u-tokyo.ac.jp/SAT/ucs_encoded.pdf) and the
[Nôm Foundation](https://nomfoundation.org/Conf2006/NomNa_Csttc_dequy.pdf) take different routes for their
own unencoded characters: SAT uses CHISE and Unicode assignment, and the Nôm Foundation's composition data
uses IDS operators U+2FF0–2FFB. No arithmetic-sign description for Hong Kong material was located.

BabelStone writes some parts by number. Where note 6 of its file gives the IDS that writes the
number out, the card draws it ({12}, the right of 龍, as ⿷己三); a number the note leaves without a
fragment is drawn from BabelStone Han PUA's glyph for it. A part drawn this way is underlined with
dots and shows the number and note 6's description on hover. Where CHISE's description of a
character differs from BabelStone's only in one operand, and that operand is a CHISE entity against a
number, the two are taken for one component: the entity is drawn as that number's glyph and the
hover text names both. BabelStone's `？` for an unnamed part, and an entity with no such alignment,
have no character to draw, so they stay as written and carry the same mark.

The research behind these choices, with every candidate and what was checked, is in
[`research-input-methods.md`](research-input-methods.md) and
[`research-extended-sinography.md`](research-extended-sinography.md). Those tables record uncertainty row
by row and were compiled by a delegated research pass, so a row marked uncertain has not been reconfirmed.

## Han etymons

[/etymons](https://han.mkpo.li/etymons) lists the Han character (本字) that a source names as the origin of a word written in Chữ Nôm or Sawndip. [`scripts/import_etymons.mjs`](../scripts/import_etymons.mjs) builds [`data/etymons.json`](../data/etymons.json). Requested by NGWU YOH (Glyph Atlas chat, `#atlas`, 2026-12-25; [glyph-atlas#3431](https://github.com/mkpoli/glyph-atlas/issues/3431)).

A character that writes one of these words also shows the 本字 on its card, with the word and links to the sources that give it.

| | Rows | Words | Characters | Etymons |
| --- | --- | --- | --- | --- |
| Chữ Nôm | 528 | 509 | 1,228 | 475 |
| Sawndip | 175 | 152 | 428 | 172 |

| Source | Gives | Terms |
| --- | --- | --- |
| English Wiktionary, [wiktextract](https://kaikki.org/dictionary/rawdata.html) dump of 2026-11-04 | the etymon, quoted with its whole etymology section, and the characters listed in the same entry | CC BY-SA 4.0 and GFDL |
| Mark J. Alves, "[Vietnamese vocabulary](https://wold.clld.org/vocabulary/24)", in Haspelmath and Tadmor (eds.), *World Loanword Database*, 2009, from [lexibank/wold](https://github.com/lexibank/wold) commit `1df62b9` | the etymon, the period of the loan and the work it cites, on 94 Chữ Nôm rows | CC BY 4.0 |
| [ChuNomStandardization](https://github.com/valestanov/ChuNomStandardization) | the characters of the 11 rows that rest on WOLD alone | MIT |
| LeiMaau, 南寧亭子平話單字讀音表（總表）, in [南寧話單字和詞彙讀音快速查詢手冊](https://github.com/leimaau/Nanning-Dialect-Manual), 2019, commit `1be08c3e`; readings as given in 漢字音典 MCPDict 20261104 | the Pinghua reading beside the etymon of a Zhuang word, and its grade | MIT, Copyright (c) 2019 LeiMaau |
| 定登開一平, 〈[一些能用汉字代替的方块僮字(a-b)](https://zhuanlan.zhihu.com/p/27661771)〉, Zhihu, edited 2017-12-04 | the etymon the author proposes, on 11 Sawndip rows | cited fact by fact, no text taken |
| 自繇屬於哥薩克, 〈[續撞俗字攷證](https://zhuanlan.zhihu.com/p/50194275)〉, Zhihu, edited 2018-11-18 | the etymon the author proposes, on 13 Sawndip rows | cited fact by fact, no text or picture taken |

LeiMaau took the readings of common characters from literature and reviewed them, and derived those of rare characters from Middle Chinese together with literature and actual usage (「常用字取自文獻並經過審音，生僻字依中古音並結合文獻與實際推導」). The table names no source for a single character, only a [list of literature](https://github.com/leimaau/bookCollection). As a precaution, a reading of a character outside level 1 of its five levels is marked as possibly derived; the levels themselves do not say which readings are.

The works WOLD cites, such as Wang Li 1948, are given as it prints them and were not read here.

**What counts as an etymon.** The section has to derive the word from one Han character ("from Chinese 筆", "non-Sino-Vietnamese reading of Chinese 房"). Comparisons, cognates, "related to", denials and semantic loans are left out. A row is marked unsettled when a source calls the etymon possible, proposed or disputed, ascribes it to one scholar, or when more than one etymon is given. WOLD's own score counts too: a loan it calls no more than "perhaps borrowed" is unsettled, and one with "no evidence for borrowing" (*cầu* ← 橋) is not cited.

**Proposed etymons.** Two Zhihu articles go through entries of a Zhuang character dictionary (the first names 《古壮字字典》) and propose a Han character for each by sound and meaning. Both were linked by NGWU YOH (`#zh`, 2026-12-28). Each proposal is credited to its own author and marked on the page as proposed. The first article says that the choices are the author's opinion; only the 11 entries where it uses the word 「本字」 and prints the Zhuang word are taken, and its suggested spellings, such as 檒 for *rumz* "wind", are left out. The second gives one character per entry without a reason. The character of each row is the headword the article shows, read from its pictures or built from the structure it describes, and the glosses are written here. Four of the 24 etymons are also in Wiktionary (*baed* 佛, *beuq* 豹, *bingz* 瓶, *biz* 肥), and none contradicts another source of the page for the same meaning.

**Order.** The rows follow the word: its rhyme, then its tone, then its initial from the lips to the throat (NGWU YOH, Glyph Atlas chat, `#zh`, 2026-12-28), Vietnamese before Zhuang. `scripts/sources/syllable-order.mjs` holds the order. The Sino-Vietnamese reading under an etymon is the one that Wiktionary's etymology section gives.

**What the rows do not say.** Wiktionary's "non-Sino-Vietnamese reading" covers both Old Sino-Vietnamese (古漢越) loans and Sino-Vietnamese words nativized later; only the period WOLD gives separates them. Its Zhuang entries say "from Chinese" and do not name Pinghua as the donor, so the Pinghua reading is a comparison. A character is tied to a word by the entry that lists it, since a shared reading alone would also bring in homophones. Wiktionary files some homophones under one etymology section (*ngói* "tile" and "turtle dove"), so only the first entry of a section is read. This also drops a few later senses that may be the same word, such as *vàng* "gold" beside *vàng* "yellow" ← 黃. The tree *chay* and *rát* ← 烈 are excluded by hand: the dump files the first under the wrong section, and the section of the second ends by calling the etymon unlikely.

**WOLD-only rows.** WOLD lists no characters. For these 11 words the character comes from the ChuNomStandardization row with the same word and the same meaning, matched by hand.

**Where the sources disagree.** Wiktionary holds that *sắt* is not directly related to 鐵, which WOLD gives. WOLD derives *chị* from 姐, *gói* from 寡, *tha* from 舍 and *thấy* from 睇, where Wiktionary has 姊, 裹, 赦 and 視. Both etymons are listed, unsettled, with the characters of the Wiktionary entry.

## Sawndip dictionary

[/sawndip](https://han.mkpo.li/sawndip) lists Zhuang words in the orthography of 1982 with the characters (古壯字, Sawndip) that write them and their meanings. Requested by NGWU YOH (Glyph Atlas chat, `#zh`, 2026-12-28; [#607](https://github.com/mkpoli/han-input/issues/607)).

| Source | Read | Terms | Used for |
| --- | --- | --- | --- |
| [DracoLoong, Sawndip table](https://github.com/DracoLoong/sawndip-tables), 2026-01-11 | the table behind [/m/sawndip](https://han.mkpo.li/m/sawndip) | GPL-3.0 | characters and spellings |
| English Wiktionary, wiktextract extract of 2026-11-04 | Zhuang entries, and senses of English entries translated into both Zhuang and Chinese | CC BY-SA 4.0 | meanings, characters |
| Chinese Wiktionary, dump of 2026-11-01 | the 壯語 sections | CC BY-SA 4.0 | meanings in Chinese, characters |

[`scripts/import_sawndip_words.mjs`](../scripts/import_sawndip_words.mjs) builds [`data/sawndip-words.json`](../data/sawndip-words.json) from Wiktionary; the page joins it to the table by the spelling of the word. The dictionary has 3,379 words and 16,574 pairs of word and character. 897 words have a meaning, 588 of them in Chinese; the others say that these sources give none.

**Chinese meanings** come from the Chinese edition. Where it does not define a word, the Chinese translations of an English word are shown if that English word is one of the meanings of the Zhuang word, or, for a word the English edition does not define, if it is the only Zhuang word listed there. Its other senses follow in English, set smaller.

**Both Chinese scripts.** Wiktionary mixes traditional and simplified characters. Each meaning is stored in both, converted word by word with OpenCC ([`scripts/sources/han-scripts.mjs`](../scripts/sources/han-scripts.mjs)), and shown in the script of the page; each converted line was read through. A text already in traditional characters is kept as written, so the page for 𱍹 *doemh* reads 「用水灌乾了的田」 as Wiktionary has it.

Definition lines that only point to another word, or define a compound, are left out.

**Which character writes which sense.** The table gives a character and a spelling, so words that sound alike share one entry: *dou* is "we" and "door". A meaning stands under a single character only where a Wiktionary page states it for that character.

**Characters without a code** are given in Wiktionary by their parts and drawn from them. The IPA is derived from the spelling and stands for the standard pronunciation, see below.

The dictionary is one table of six columns: word, initial, readings, phonetic, where it fits, characters (form set by NGWU YOH, Glyph Atlas chat, `#zh`, 2026-12-28 18:02 and 22:20). **Readings by place** are given for 22 words, one line for each initial ([#622](https://github.com/mkpoli/han-input/issues/622)); these words come first when nothing is searched for. The other words have the standard reading, derived from the spelling, and empty cells for initial, phonetic and place. [`scripts/import_sawndip_places.mjs`](../scripts/import_sawndip_places.mjs) builds [`data/sawndip-places.json`](../data/sawndip-places.json).

| Source | Read | Terms | Used for |
| --- | --- | --- | --- |
| [Austronesian Basic Vocabulary Database](https://abvd.eva.mpg.de/austronesian/), [CLDF edition](https://github.com/lexibank/abvd), from 張均如 et al., 《壯語方言研究》, 1999 | nineteen Zhuang places, Bouyei of Wangmo and Tày of Cao Bằng | CC BY 4.0 | readings by place |
| [漢字音典 (MCPDict)](https://github.com/osfans/MCPDict) 20261104 | Pinghua, Mandarin and Zhuang varieties of Guangxi, and Sino-Vietnamese | repository MIT; no separate terms checked for each variety | Chinese readings of the phonetic |
| [字統網, G布依](https://zi.tools/?secondary=character_set&set=G%E5%B8%83%E4%BE%9D), from Libo 《布依方塊古文字》 | romanization table | no blanket licence located | Bouyei characters |
| [Từ điển chữ Nôm Tày](https://nomfoundation.org/nom-tools/Tu-Dien-Chu-Nom-Tay?uiLang=en), Hoàng Triều Ân (ed.), 2003 | single entries, linked | © Vietnamese Nôm Preservation Foundation; non-commercial use with attribution and a link | Tày characters |

**Readings of 馬頭.** 59 words have the reading that 李方桂 took down from a speaker of 馬頭村 in the east of 武鳴, with his Chinese meaning and the page: 〈[武鳴土話音系](https://www1.ihp.sinica.edu.tw/Publications/Bulletin/860/Article/1638)〉, 《中央研究院歷史語言研究所集刊》12 (1948): 293–303 ([#611](https://github.com/mkpoli/han-input/issues/611)). [`data/sawndip-wuming.json`](../data/sawndip-wuming.json) keeps his letters; the raised number is his tone (p. 298: 1 中平, 2 低降, 3 高平, 4 高降, 5 中升, 6 低升). A word is joined only when initial, final and tone correspond to the standard spelling and the meaning is the same; vowels may differ. *raen* 見 has h- in 馬頭, an initial the survey also gives for this word. *guk* 虎 is left out: p. 295 prints it with tone 1, where the spelling asks for a high tone. *rin* is cited from p. 301 (石頭), since p. 295 prints 右. *guh* has the short form *ku* of p. 302, beside *kuɑk*.

**The place of a Zhuang character is inferred.** No source at hand names it. The choice in [`scripts/sources/sawndip-places.mjs`](../scripts/sources/sawndip-places.mjs) compares the initial, vowel, final and tone of the phonetic with the readings of each place, and names the part that differs. Tone is not counted for a phonetic in m-, n- or l-. Characters not judged stand on the last line of the word.

**Vernaculars.** Each place carries its vernacular (土語) and its branch, northern or southern, after 《壯語方言研究》 as reported by [English](https://en.wikipedia.org/wiki/Zhuang_languages) and [Chinese](https://zh.wikipedia.org/wiki/壮语) Wikipedia (read 2026-12-28); the book itself was not at hand. The two differ on 崇左: 邕南 in the English article, 左江 in the Chinese one. The page follows the first, which fits the numbering of the survey points, and says so on hover. Bouyei stands with the northern branch and Tày with the southern one, as NGWU YOH asked (same chat and day).

**文馬 and 土佬** (asked by NGWU YOH, same chat, 2026-12-28 19:34). The 文馬 point is Dazhai, Heimo township (黑末大寨), and ABVD (list 847) gives its speakers as 土族. 土僚, 土老, 土族 and 濮岱 are names of one group in [Wikipedia](https://en.wikipedia.org/wiki/Dai_Zhuang_language), after Johnson 2011. Johnson's four dialects (搭頭土, 平頭土, 尖頭土, 偏頭土) have no further readings here.

**Bouyei, Tày and Nùng by vernacular** (NGWU YOH, same chat, 2026-12-28 19:10). Wangmo and Libo both belong to the first Bouyei vernacular, that of southern Guizhou ([Wikipedia](https://en.wikipedia.org/wiki/Bouyei_language), after Snyder 2008). Tày has the readings of Cao Bằng, from the word list of Hoàng Văn Ma in ABVD (list 689); for "to see" and "to walk" it has other words than the dictionary, which are left out. The tone numbers of Cao Bằng are those of its list and do not match the Zhuang ones. No readings by place are at hand for the second and third Bouyei vernaculars or for the kinds of Nùng. ABVD files Gedney's Lungchow under Nùng; it is close to 龍州 here and not shown again.

**Cao Lan and Giáy** (Cao Lan requested by NGWU YOH, same chat, 2026-12-28 19:19) are single readings cited with their page from Kenneth J. Gregerson and Jerold A. Edmondson, ["Some puzzles in Cao Lan"](http://sealang.net/sala/archives/pdf8/gregerson1998puzzles.pdf), The International Conference on Tai Studies, 1998, 151–163, read on the page images. The Cao Lan speaker was from Kim Phú, Yên Sơn, Tuyên Quang; the Giáy is that of Lào Cai. The paper puts Cao Lan between Northern and Central Tai; David Strecker, ["The classification of the Caolan languages"](http://sealang.net/sala/archives/pdf8/strecker1985classification.pdf), 1985, 479–492, puts it with Northern Tai. Page 154 gives pitches and pages 159–161 tone classes, both kept as printed. The paper says that Cao Lan is written with Chinese characters but gives none.

**Tày of Jinlong and Hạ Lang** (papers sent by NGWU YOH, `#welcome`, 2026-12-28 19:43, issue #628) are single readings cited with their page from 李勝蘭, [〈廣西壯語金龍岱話與越南下琅岱語語音比較研究〉](https://doi.org/10.16726/j.cnki.bsxb.2022.06.018), 《百色學院學報》 35.6, 2022, 51–59, read on the page images. Jinlong is a town of 龍州, whose speakers call themselves 布傣 (p. 51). The two Hạ Lang speakers had lived in Jinlong since they married there in 2013 and 2015 (p. 51), so their speech may stand closer to it than that of Hạ Lang itself.

**Weiya** (未牙), a village under 八達 in 壩美, in the north of 廣南, speaks the northern vernacular 桂邊. Its readings are single words cited with their page from 王玉周, 《壯語桂邊土語未牙話語音研究》, master's thesis, 2022, shared by NGWU YOH (歡迎 room, 2026-12-28; [han-input#628](https://github.com/mkpoli/han-input/issues/628)). The tables of the thesis give tone classes; 頭 and 野獸 come from its word list, which gives pitches. 花 *va¹* and 蚊子 *nɛŋ²* are other words than the Zhuang ones here and are left out. Its point stands at 八達.

**Nùng of Lạng Sơn** (諒山) is cited with its page from 《越南岱儂語與中國壯語南部方言語音比較研究》, a master's thesis under 韋樹關 whose file names no author or year, shared by NGWU YOH (歡迎 room, 2026-12-28; [han-input#628](https://github.com/mkpoli/han-input/issues/628)). Its Nùng readings are those of 蒲春春, 《越南諒山儂語參考語法》 (2011), on the Nùng Cháo of Lạng Sơn. It gives pitches in the word lists and tone classes in the comparison tables, and writes *b*, *d* for ʔb, ʔd; both are kept as printed. 月 *bɯːn⁴⁴* may be "month" and is left out, as is *pai¹* 走, another word than the Zhuang one.

**Map.** A press on a word opens its places on a map (requested by NGWU YOH, same chat, 2026-12-28 18:52). Coast, borders and rivers come from [Natural Earth](https://www.naturalearthdata.com/) 5.1.2 (public domain; `bun scripts/import_sawndip_map.mjs` writes `data/sawndip-map.json`). Points stand at county or city seats after [GeoNames](https://www.geonames.org/) (CC BY 4.0, read 2026-12-28), since the survey villages are known by name only; 邕南 stands at 邕寧, 文馬 at 文山 and 未牙 at 八達. The legend gives the characters whose phonetic goes with an initial, without the undecided and differing ones. The Tày dictionary names no place, so its point is Cao Bằng, whose readings are in ABVD.

**Readings of a phonetic.** Four readings of a phonetic are shown: Pinghua, Liujia (六甲話 of Sanjiang; requested by NGWU YOH, same chat, 2026-12-28 22:49), Mandarin and Sino-Vietnamese, with the Zhuang of Guigang where its reading of the Chinese character decides (Sino-Vietnamese from 漢越辭典摘引, through 漢字音典; the last requested by NGWU YOH, same chat and day). The Liujia readings are those of 古宜 (《三江六甲话同音字汇》), else 程村 (《三江六甲话研究》), else 黃牌 (《广西三江黄牌村六甲话音系》), as 漢字音典 gives them; the books were not seen. They stand for comparison and do not enter the verdict on the place. A Chinese character read as the Zhuang word of its meaning (訓讀) says nothing about the place and has a line of its own.

**Bouyei** characters are matched by spelling. The table has no meanings, so some may write another word of the same sound. **Tày** characters were chosen by the definition of their entry.

**Not used.** 《古壯字字典》 (1989) and 《古壯字大字典》 (2024) are not copied. DracoLoong names both among the sources of the table.

## Songs of Thanh Hóa

[/thanh-hoa](https://han.mkpo.li/thanh-hoa) sets out the songs of 如春州, 常春州, 玉勒州, and 良政州 in 王維貞 (Vương Duy Trinh), 《清化觀風》. The table is [`data/thanh-hoa.json`](../data/thanh-hoa.json), entered by hand. Requested by NGWU YOH (Glyph Atlas chat, 2026-12-29; [#671](https://github.com/mkpoli/han-input/issues/671)) and extended with 常春州 and 良政州 ([#765](https://github.com/mkpoli/han-input/issues/765)).

- **Pictures.** Cut from the facsimile of the woodblock print of 成泰甲辰 (1904), leaves 48a–54b and 55a–56b, in *Thanh Hóa quan phong*, transcribed and translated by Nguyễn Duy Tiếu, Sài Gòn, 1973. Remains of the page frame are taken out. The edition's own re-set copy of the local text differs from the print and is not used.
- **Quốc Ngữ.** Pp. 83–90 of the same edition, as printed, without its leaf marks. For 如春州 it reads the local text itself. For 常春州, 玉勒州, and 良政州 it reads only the 譯 (and the Kinh verse), so a local character has a reading there only where 如春州 has the same character. Worn accents were settled against the 1904 text: *cản* (幹, p. 85), *chí* (至, p. 85), *khô* (枯, p. 87).
- **Words.** For 如春州 the 21 glosses in the print. For 常春州, 玉勒州, and 良政州 the pairs come from the place of a word in the song and in its 譯; the print itself confirms three in 玉勒州 (艾, 牙, 渚) and `超` = `芹` (rượu cần) in 良政州. Phrases of unequal length give only the words that are certain.
- **Manuscript.** The second picture of each word comes from the manuscript of the same book in the National Library of Vietnam, R.1930, photographed by the Vietnamese Nôm Preservation Foundation ([NLVNPF-0052](https://lib.nomfoundation.org/collection/1/volume/54/)). The reader's orange strokes are taken out.
- **Encoded characters.** They follow the shape in the print, looked up by components in the corpus of `ids-input`; a character without a code point is written as components. Where the manuscript writes a different character from the print, both are shown (`刻本／抄本`). 〔？〕 marks a shape read with doubt, and a shape that could not be read is blank. The hook at the upper right of 悪 has no counterpart in the encoded form.
- **Chinese.** The word meanings are this site's. The translations of the songs are by AI, corrected against the glosses; 〔？〕 marks a doubtful passage.

## Nôm spellings by dictionary

[/nom](https://han.mkpo.li/nom) shows how dated dictionaries write a Vietnamese word in Chữ Nôm, oldest book first. The table is [`data/nom-words.json`](../data/nom-words.json), entered by hand. Requested by NGWU YOH (Glyph Atlas chat, `#zh`, 2026-12-26; [#497](https://github.com/mkpoli/han-input/issues/497)).

| Book | Date | Page number given | Text consulted |
| --- | --- | --- | --- |
| 指南玉音解義, HM.2225 | 1761, 「皇朝景興二十二年次辛巳孟春穀日」 at the end of the preface; title page 「明鑑板」 | image of the scan | [archive.org](https://archive.org/details/chi-nam-ngoc-am-giai-nghia-hia), public domain mark; the page links to the same images at [Việt Điển 858](https://viet-dien.com/read/858/1) |
| 南越洋合字彙 (Dictionarium Anamitico-Latinum), begun by P. J. Pigneaux, finished and edited by J. L. Taberd | 1838, Serampore, J. C. Marshman | printed page | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Dictionarium_Anamitico-Latinum.pdf), copy of the Royal Library in Munich; public domain by age |
| 日用常談 | 1851, 「嗣德四年春月新鐫」, 「同文齋藏板」; copy R.1726. The preface has the earlier date 「嗣德元年孟冬月吉日新刊」 (1848) | image of the scan | [Việt Điển 860](https://viet-dien.com/read/860/1), CC BY 4.0 |
| 大南國音字彙 (Đại Nam quấc âm tự vị), Huình Tịnh Của | 1895 (vol. 1) and 1896 (vol. 2), Saigon, Imprimerie Rey, Curiol & Cie | printed page | [Vietnamese Wikisource](https://vi.wikisource.org/wiki/M%E1%BB%A5c_l%E1%BB%A5c:%C4%90%E1%BA%A1i_Nam_qu%E1%BA%A5c_%C3%A2m_t%E1%BB%B1_v%E1%BB%8B_1.pdf), CC BY-SA 4.0 |
| 大越國音漢字法釋集成 (Dictionnaire annamite-français), J. F. M. Génibrel, second edition | 1898, Saigon, Imprimerie de la Mission à Tân Định | printed page | [archive.org](https://archive.org/details/DictionnaireAnnamiteFrancaisGenbirel), a Google scan of the copy at the University of California; public domain by age |
| 大南國語, 阮文珊 | 1899, 「成泰己亥年孟秋鐫」, 「文江多牛文山堂藏板」 | image of the scan | [Việt Điển 859](https://viet-dien.com/read/859/1), CC BY 4.0 |

**What is entered.** A word enters when its character was seen on the page image in 日用常談, 大南國音字彙 and 大南國語, and in the first and the last of them by at least one separate reading as well. 指南玉音解義 is added to a word on the same terms, and its place stays empty until then; Taberd and Génibrel have all words. Except for Taberd, 大南國音字彙 and Génibrel the books print no modern spelling: the word is a reading of the gloss under the Chinese headword, which is shown beside the page. One place is given for each book, so another spelling elsewhere in the same book is possible.

**What the words mean.** The short meaning under a word comes from Wiktionary (CC BY-SA 4.0): in English from the Vietnamese entries of the English edition (read 2026-12-27); in Japanese, Chinese and Korean from the English edition's translation tables that list the Vietnamese word (wiktextract dump of 2026-11-04). For *chống*, *con* and *của* the Chinese is from the Chinese edition (dump of 2026-12-01). A language without a match shows the English: *chống* and *nằm* in Korean, *của* in Japanese and Korean, *đứa* in all but English. No edition explains *khản*. The quotation is the first sentence of the entry in 大南國音字彙, typed from the page image in its own spelling and compared with the Wikisource text (dump of 2026-12-02); where the two differ, the print decides. In *tiếng*, *dộng* is damaged and could be *động*. The entry *xây* opens with the sense "turn", so its line for *xây tường*, "build a wall", is quoted instead (p. 572).

**Editions.** Each column is one edition, read in one copy, and says nothing about other printings of the same book (raised by NGWU YOH, Glyph Atlas chat, `#zh`, 2026-12-27). The imprints are read from the scans. The page names another edition as not read where a source describes it; so far that is AB.372 of 指南玉音解義.

**The oldest book.** The copy HM.2225 prints the year 1761 in its preface. Other printed copies have only 「年次辛巳孟春榖日」 (AB.372 of the Hán Nôm Institute, and those of Nguyễn Tài Cẩn and Ngô Đức Thọ). They are not read here. [Ngô Đức Thọ 2005](https://tapchithoidai.diendan.org/ThoiDai5/200505_NgoDucTho.pdf) dates that printing to 1401; earlier studies put it later. Its characters are read from the image alone, because the transcription at Việt Điển often has a later character than the block. In the headword 長□ for *dài*, the second character (木 beside 竹 above 匚) is not identified. For *người* the block seems to have 㝵, which no separate reading has confirmed, so that place is empty.

**Shape and character.** The page shows the encoded character. A character without a code has its parts in `ids` and is drawn from them; no word uses this yet. *Vợ* is left out: 大南國音字彙 (vol. 2, p. 556) prints 女 beside 艹 over 勹 with a box whose inside is unclear. 渚 reads ⿰女䓒 (Glyph Atlas chat, `#zh`, 2026-12-27); separate readings of the image disagree. The prints arrange the parts of two of them differently: 𠫾 *đi* has 去 above 多, and 𩄲 *mây* has 辶 around 雨 and 米. 大南國音字彙 has another character than 日用常談 and 大南國語 for eight words:

| Word | 1851 and 1899 | 1895–1896 |
| --- | --- | --- |
| *cày* | 𦓿 | 掑 |
| *con* | 𡥵 | 昆 |
| *đêm* | 𣈘 | 店 |
| *đứa* | 𠀲 | 丁 |
| *khản* | 𠸦 | 看 |
| *người* | 𠊛 | 𠊚 |
| *sân* | 𡑝 | 𱘔 |
| *trong* | 𥪝 | 冲 |

*Giữa* is 𡧲 in 日用常談 and Génibrel, and 𡨌 in Taberd, 大南國音字彙 and 大南國語. The Nôm Foundation's edition also has 𡧲. *Hùm* is 𧳘 and *bước* 北 in Taberd and Génibrel; the others have 𤞻 and 𨀈.

**Génibrel 1898.** The letter *n* beside a character marks a vernacular word; the headwords are in modern spelling, so the word is the book's own. Pages were found through the text layer of the scan and read on the image, with one separate reading of each character. Where that reading differed in a part, a second reader saw the picture once, and the shape was compared with characters the book prints elsewhere: 臥 (p. 526) for *nằm*, 內 (p. 498) for *núi*, and 多 in *đi* (p. 211) for *đá*. Two prints differ in small ways from the encoded character shown: *mây* has 辶 around 雨 and 米, and *núi* has a further stroke at the head of 內. *Trong* "in" is the second sense of 冲 (the first is "clear"), and *xây* "build" the second of 𡏦 (the first is "turn"). Five shapes on which the readings disagreed were settled beside the clearer print of Taberd 1838 ([Commons](https://commons.wikimedia.org/wiki/File:Dictionarium_Anamitico-Latinum.pdf)): *bếp* (p. 32; Taberd p. 21), *ngồi* (p. 532; p. 345) and *sân* (p. 692; p. 437) have the same parts there; *bước* (p. 57; p. 37) is 北, which Taberd prints alike for *bắc* "north" (p. 9) and, with 土 at the left as here, for *bậc* (p. 10); *mặt* (p. 443; p. 300) has two bars at the left, where 耒 in *cày* (p. 61) has three. Read 2026-12-27 to 2026-12-29; asked for by NGWU YOH.

**Taberd 1838.** The headwords stand in a frame with the Vietnamese word and its Latin meaning beside them. Each was found through the running heads, read on the page image, and read once more separately from a cut of the headword alone. In 46 of the 47 words the character is the one in Génibrel; *giữa* is 𡨌 (p. 179), with the dot of 守, while an example on p. 549 also has 𡧲. The separate reading saw 文 in *sáu* (p. 441); the lower strokes do not cross, as in 六 (p. 282). In *sân* (p. 437) it saw 鄰; the print has 阝 between 土 and 粦, as in 𱘔. *Bước* (p. 37) and *bắc* "north" (p. 9) are printed alike, with 扌 at the left, and are given as 北. *Mây* has 辶 around 雨 and 米, as in Génibrel. *Trong* "in" stands under the same headword as "clear" (p. 551); *xây* is glossed "turn" (p. 606), and *xây đắp* "build a wall" follows it (p. 607). Read 2026-12-29; asked for by NGWU YOH.

**A second reading of 日用常談.** The [Nôm Foundation's edition](https://nomfoundation.org/nom-tools/Nhat-dung-thuong-dam-Dictionary/Table-of-contents?uiLang=vn) transcribes the same copy, R.1726 (Lê Văn Cường; checked 2026-12-27), so it checks the reading and is no second witness.
Of the 47 words, 44 were found there and 42 have the same character.
For *trắng* it has a private-use code where the print has 𤽸 (⿱白壯).
For *sáu* it gives 𬙞 *bảy* "seven" under 南斗; the print has 𦒹 "six" there and another character under 北斗.
*Chống*, *gậy* (拄杖) and *rắn* (蛇珠) were not found.

**Other dictionaries.** Modern lookups on nomfoundation.org are linked below the table and not copied.
竹内与之助 1988 names Génibrel 1898 and 大南國音字彙 among its sources, so it is no independent witness beside them.
Nguyễn Trãi Quốc Âm Từ Điển has words of the 15th century in characters from a print of 1868; its spellings date from 1868.

## Names of peoples

`data/peoples.json` holds the written names of peoples shown on `/peoples`, in the groups of the table 民族稱呼 by
NGWU YOH (Glyph Atlas chat, 2026-12-27). A name stands in a group only with a source and its page or leaf. The
others are under `wanted`, with the reason when something was found.

- `now` gives the present name of a group where a source connects one of its names with it. The profiles of the 56 peoples
  give 罗罗 and 罗武 as self-designations of the 彝, 倮黑 as an old name of the 拉祜, 索伦 of the 鄂溫克, 百夷 of the 傣, 木佬 of the 仫佬,
  僮 of the 壯, 莫徭 as related to the 瑤 in origin, and 傈僳 as a name of the 傈僳 in use since the Tang. 楊福泉 2013 has 麼些 and 摩梭 as the old names
  of the peoples now called 納西 and 納; 摩梭 as a present name follows NGWU YOH. 楊思機 2014 has 狪 as 侗 and 犵狫 as 仡佬,
  《人民日報海外版》 has 仲家 as 布依, the Guizhou platform 佯僙 as 毛南, and Academia Sinica 俍, 沙 and 儂 as 壯.
  Chinese Wikipedia (revision 74614635) gives Người Mường as
  the Vietnamese name of the 芒族, and the Chinese foreign ministry's page on Vietnam has 芒族 among the peoples. The profiles are
  popular texts and name no sources of their own. An empty `names` means unsettled: 僚 is given as an early or
  collective name for several peoples, 伶 is a self-designation of the 仫佬 and 仡伶 an old name of the 侗, and for 烏滸 no source for a single successor
  was found. Six groups have no `now`, since no source was found.
- The derogatory forms are historical spellings. The order of August 1939 against such names is described in 楊思機,
  〈民國時期改正西南地區蟲獸偏旁族類命名詳論〉, 《民族研究》 2014, no. 6; the order that sent out the table of corrected
  names is in 《國民政府公報》 渝字第294號, 1940-09-18, p. 13.
- The table of 1940 is cited after its transcription on Chinese Wikipedia (revision 95697560, CC BY-SA). The file at
  國史館, 014-011300-0078, was not seen, and some of its 66 entries are missing in the transcription.
- The local histories and 《皇清職貢圖》 are cited after the electronic texts of Kanripo (CC BY-SA), which follow the 四庫全書
  copy; the printed leaf was not compared. 《雲南通志》 of 1736 was read on the scan.
- Four names were read on pictures at the IRG review pages, named by NGWU YOH on 2026-12-28: 玀𲮌 in the 雍正 print of 《廣西通志》
  (WS2021 02371), 玀𲯅 in the 乾隆 《大理府志》 (02443), 𲭻狫 in three verse passages (02348) and 𱎺 for Muong in an article of 1965
  (WS2017 00130). That 玀𲯅 and 玀𲮌 are 羅婺 is the comment of Huang Junliang at 02443. The page of 02348 lists four books without
  saying which picture is from which, so the pictures are cited by number.
- 徐松石 (1939) prints the forms with 彳; which group each belongs to follows from its phonetic part.
- Own names and readings are given only from a source. The readings are those of the table of 1940
  as transcribed, including 羅婺 and 倮儸 with ㄌㄨㄛˇ for 羅 and 儸 and the dot ˙ on the old entering tone.

## Tày, Zhuang and Bouyei

The Tày Nôm dictionary gives each headword a Quốc Ngữ reading; [`data/tay-nom.json`](../data/tay-nom.json) keeps all 2,774 entries as the Foundation prints them, and the site indexes one reading per encoded character (2,639 distinct character–reading pairs over 1,988 characters, from 3,262 aligned headword syllables). The card of a character sets that reading beside its Sawndip (Zhuang) code and its Bouyei code, so the same character can be read out in any of the three. Only a character each table lists has a counterpart: the tables state three languages' own readings and do not derive one spelling from another's phonology.

## Variant spellings

A part is searched under every spelling IWDS groups with it: `口匕` also asks for `口七`, and the results
name the spelling each group came from. A character's card and search result also list the code points
Unicode calls the same character (叱 and 叱, through UnicodeData's compatibility decomposition) and the
pairs IWDS marks as disunified variants.

The seal radical has a group of its own: the unified 卩 and the Kangxi radical ⼙ (U+2F19), which
UnicodeData maps to 卩 with a compatibility decomposition. 卪 is a different character whose shape is close;
it is offered as a similar part in its own section, never merged into the results. The Korean Idu -n mark
that prompted this is a longer form of 卩 with no encoded character of its own (NGWU YOH, personal
communication, 2026-11-09). The crossed shapes 㐅, 乂, X, ㄨ and メ are offered for one another the same way:
㐅 and 乂 are different characters, and ⿰X也 is recorded apart from ⿰㐅也 and ⿰乂也 (渚 and 你家胡妹,
Glyph Atlas #中文, 2026-12-18; [glyph-atlas#2752](https://github.com/mkpoli/glyph-atlas/issues/2752)). Groups are checked in at
[data/variant-groups.json](../data/variant-groups.json), separately from IWDS.

Both relations are readings of the sources, not proof that the forms are one character. IWDS calls most
of its groups unifiable, and a compatibility mapping only states that one code point stands for another;
neither makes the glyphs identical in every font.

## Radical shapes

`scripts/build_radical_forms.mjs` writes `data/radical-forms.json` from two lists. CJKVI's `radical-variants.txt` names variants of the radicals; the strokes and separate characters it also files under a radical, such as 甲 under 田, are left out. Unihan’s `kSimplifiedVariant` adds the simplified label where CJKVI has none. The UCV list (IRG N2978) groups shapes of components in general, look-alikes included, so its shapes are picked one by one in the script. Shapes that are characters with a reading of their own in Unihan, such as 𡕒 (kuà) under 夂, are left out by a fixed list in the script; a few remain as examples, such as 𦘒 under 聿. Shapes of 羽, 艹 and 辶 that share a code point are drawn side by side from GlyphWiki's outlines of the UCV entries.

Where a shape stands is counted in the `ids-input` corpus: the places it takes under the first operator, among the characters filed under its radical in Unihan. zi.tools’ regional marks are read off first. Under that operator, the middle, the inside of an enclosure, and overlapping, mirrored or turned parts name no place, but count in the total. The most usual place comes first. A place is listed with five characters and 3% of the total, or with a quarter of it; below ten characters in all, it needs three of them and three quarters. A shape without such a place takes the one CJKVI records, if any.

A pair of examples, such as 蛗 and 𧋰, has descriptions in the `ids-input` corpus that differ in the radical alone, no description in common, both characters under that radical in Unihan, and a source in `han-variants` that records them as variants. Single examples only contain the shape. Pairs stand before single examples, since they show the change itself. Up to four examples are chosen: common pairs, common single characters, then rare pairs and rare single characters, by Unihan’s `kGradeLevel`, the first level of 通用規範漢字表 and 常用漢字.

## Variation sequences

`scripts/build_variation_sequences.py` builds the table of every registered sequence of a base character and a variation selector:
29,642 of the Ideographic Variation Database and 1,002 standardized ones of CJK compatibility ideographs.

| Source | Version | Terms | Use |
| --- | --- | --- | --- |
| [Ideographic Variation Database](https://www.unicode.org/ivd/) | 2026-08-03 | [Unicode terms of use](https://www.unicode.org/copyright.html) | Sequences, collections, identifiers |
| [StandardizedVariants.txt](https://www.unicode.org/Public/18.0.0/ucd/StandardizedVariants.txt) | 18.0.0 | Unicode License v3 | Standardized sequences |
| [Jigmo](https://kamichikoichi.github.io/jigmo/) | 2025-09-12 | CC0 1.0 | Outlines of the GlyphWiki glyphs |
| [GlyphWiki](https://glyphwiki.org/) | dump of 2026-11-15 | [free to use, change and pass on](https://glyphwiki.org/wiki/GlyphWiki:データ・記事のライセンス) | The glyph of each sequence; outlines of seven that Jigmo lacks |
| [Noto Serif CJK](https://github.com/notofonts/noto-cjk) | 2.002 | © 2017–2023 Adobe, [SIL OFL 1.1](../LICENSE-NotoSerifCJK.txt) | Outlines for Adobe-Japan1 and KRName; which sequences share a glyph |
| [IPAmj Mincho](https://moji.or.jp/mojikiban/font/) | 006.01 | IPA Font License 1.0 | Which sequences share a glyph; no outline is copied |
| [Nom Na Tong](https://github.com/nomfoundation/font/releases/tag/v5.21) | 5.21 | [MIT](../LICENSE-NomNaTong.txt) | Its own sequences and their outlines |
| ids-input | the pinned commit | see its `data/README.md` | Descriptions |

Noto Serif CJK draws 14,718 sequences of Adobe-Japan1 and KRName. The others have the GlyphWiki glyph and the
[charts of the database](https://www.unicode.org/ivd/data/2026-08-03/).

Nom Na Tong has 1,192 sequences of its own; 898 are not in the database. The font assigns its selectors itself, so the
other 294 can show a form other than the registered one. The table lists them apart and leaves them out of every count.

Two sequences of a character are called the same on one of three grounds, each named:

- **One font, one glyph** (268 sequences): Noto Serif CJK or IPAmj Mincho maps both to one glyph.
- **One glyph in GlyphWiki** (11,175 sequences): its editors gave both one glyph.
- **One description** (874 sequences): only the ideographic descriptions agree, which leaves finer differences open.

The first two do not count where another of these witnesses draws the two apart, or where the outlines shown differ.
Jigmo is older than the dump, so a glyph that GlyphWiki's editors have changed since can differ from it.

### Forms of the three Japanese collections

The page `/variation/collections` lists the characters Adobe-Japan1 registers more sequences of than Hanyo-Denshi and Moji_Joho. It follows
[@taka50901763](https://x.com/taka50901763), post of 2026-12-30, who named 逢 (U+9022) as an example. The address of the post itself is not recorded.

The build script counts the characters. A count is the number of selectors a collection registers for a character; no sequence in a collection
does not say that the collection unifies the forms.

The grouping in `src/variation-collections.js` is editorial. It names the parts in which the registered forms differ in the
[charts of IVD 2026-08-03](https://www.unicode.org/ivd/data/2026-08-03/). The charts of Hanyo-Denshi and Moji_Joho can draw one sequence
differently: U+E0103 of 次, 姿, 諮 and 資 has the form of Adobe-Japan1’s U+E0100 in the first and that of U+E0102 in the second. GlyphWiki draws one of the two.

## Search by meaning

Dictionaries serve only as an index here: a word to the characters it describes. Sources: Unihan's
`kDefinition`, and Wiktionary's English, Chinese and Japanese editions (dumps of 2026-11-01, and the
wiktextract extract), CC BY-SA 4.0 and GFDL. The search matches words of the gloss; it does not compute
semantic similarity, so a synonym the gloss does not use will not be found.

## Linked, not copied

字統網 zi.tools, 漢典 zdic, 新葉典 yedict, 韻典網 ytenx, 古音小鏡 kaom, Web韻圖 (鈴木慎吾), Glyph Atlas,
IDS Workshop, GlyphWiki. Ytenx's `DATA_LICENSE.md` grants nothing for its data, so it stays a link.
Kaom also stays a link, apart from the [levels between phonetics](#linked-phonetic-components) by 梁瑞焓 read there. Web韻圖 and kaom have no address for a single character, and those
links open the site's search page.

## Known gaps

- No drawing pad yet.
- Kana written with a combining mark (か゚, カ̣, ㇷ゚) are not indexed, since an entry is one code point. That leaves out the dotted Taiwanese kana and some Ainu kana.
- Katakana have no source characters: `hentaigana.el` gives them for hiragana and hentaigana only.
- 26 kana have no bundled glyph, among them the Minnan letters (U+1AFF0–U+1AFFF) and U+1B150, and depend on the reader's system fonts.
- The readings of a variety lose their notes (文白 and usage) in this index; 音典 keeps them.
- CHISE describes some characters with parts that have no code point. The description keeps the source's entity name (`&CDP-88CD;`), as BabelStone's `{13}` and `？` stay.
- Some tables grant only non-commercial use (表形碼, 導碼, E碼, 華象, 嘸蝦米, the 通用 Hakka tables), and
  some carry terms that do not permit redistribution (中易拼形, 宇浩). The build writes every indexed table
  as search shards under `app/public/data`, which the browser fetches to answer a query; the method page
  shows the terms. Whether that use is permitted is for each rights holder.

## Linked phonetic components

In the [Sawndip series for 蓮](https://han.mkpo.li/series?q=zhuang+phonophore%3A%E8%93%AE), 𤑞 (*renz*, DracoLoong’s Sawndip table) has 蓮 as its inferred second-level phonetic under the CNS11643 [reading rule below](#component-roles).
[Make Me a Hanzi](https://github.com/skishore/makemeahanzi/tree/bddc96d41bef78427ed0e034e9f7e31d71fd1b92) identifies 連 as the first-level phonetic inside 蓮 (NGWU YOH, example and terminology, personal communication, 2026-12-16 and 2026-12-17).

The [reverse view for 連](https://han.mkpo.li/series?q=zhuang+phonophore%3A%E9%80%A3) links back to 蓮.
Filters apply to members such as 𤑞. The link label describes the separate analysis of 蓮, which need not have a reading in the selected tradition. When a first-level phonetic component is focused on `/series`, the level selector (`levels:2` or `levels:3`) can also expand the view to include all 2nd- and 3rd-level derived phonetic series (for example 古 → 胡 → 湖), grouped by component and ordered by level (NGWU YOH, Glyph Atlas chat, 中文 room, 2026-12-20).

Focusing a phonetic component also lists attested variant forms with matching series members (such as 羅 ↔ 罗 and 與 ↔ 与), drawn from `han-variants` and IWDS/Unicode without merging separate series (NGWU YOH, personal communication, 2026-12-17).

Levels between phonetics also come from [《集韻聲系》](http://www.kaom.net/sgy_jiyunshengxi.php) by 梁瑞焓 (version 2023.12.18), read on 古音小鏡 ([index](http://www.kaom.net/sgy_jiyunshengxi88.php), 2026-12-24). Terms not stated; the author shared it with 古音小鏡 and its users (「作者整理的自用材料，非常感謝他共享給古音小鏡、網友使用」), and the site's CC BY 4.0 covers [only its own content](http://www.kaom.net/admin_about.php). The links are generated into [`app/lib/jiyun-series.js`](../app/lib/jiyun-series.js) by [`scripts/build_jiyun_series.mjs`](../scripts/build_jiyun_series.mjs) (requested by NGWU YOH, Glyph Atlas chat, 中文 room, 2026-12-24; `mkpoli/glyph-atlas#3341`). The index lists 1,130 series, and each phonetic belongs to one of them. Every phonetic is linked to the one directly above it (丁 → 旦 → 亶 → 蟺), so series keep their own members. A link is left out when the character has a [curated analysis](#curated-analyses) (剌, 利) or when it would close a loop with the character analyses, and readers' decisions to link or unlink a pair take precedence.

The series of 𪟽 is filed under 𠤕, of 𱢒 under 曩, of 𱤽 under 歷, of 𭁈 under 與, of 𪜀 and 𱺵 under 羅, of 𱽐 under 葻, of 𱑏 under 舉, of 𲋄 under 風, of 𠬠 under 𠬛, of 𬢱 under 議, of 𦥷 under 興, and of 𡆫 under 圍 (NGWU YOH, Glyph Atlas chat, 中文 room, 2026-12-18); the series of 㪯 is filed under 舉 and of 対 under 對 (the same, 2026-12-19); the series of 𤰞 is filed under 卑 (the same, 2026-12-22); and the series of 𥝢 is filed under 利 (the same, 2026-12-23). Simplified phonetic components are also filed under their traditional head across all phonetic series (the same, 2026-12-20; `mkpoli/glyph-atlas#3047`), generated into [`app/lib/simplified-phonetics.js`](../app/lib/simplified-phonetics.js) by [`scripts/build_simplified_phonetics.mjs`](../scripts/build_simplified_phonetics.mjs) from Unihan 18.0.0 `kTraditionalVariant` for every component that does not list itself as a traditional variant (keeping independent characters such as 云, 干 and 里 separate) and resolves to a single traditional phonetic component in `roles.tsv.gz`. Japanese shinjitai phonetic components are likewise filed under their traditional head from `han-variants` `shinjitai` relations (Jōyō Kanji, OpenCC, and `jp-*` schemes) for components outside Big5 and CJK Compatibility Ideographs whose traditional head is in Big5 (keeping repurposed traditional characters such as 欠, 予, 芸, 糸 and 豊 separate; NGWU YOH, Glyph Atlas chat, 中文 room, 2026-12-20; `mkpoli/glyph-atlas#3048`). Twenty-nine components are filed under the form that heads series in 梁瑞焓's 《集韻聲系》 ([古音小鏡](http://www.kaom.net/sgy_jiyunshengxi.php), read 2026-12-24), where `han-variants` links the two as variants: 匀 under 勻, 啇 under 啻, 术 under 朮, 户 under 戶, 𠔉 under 𢍏, 旉 under 尃, 臱 under 𦤝, 間 under 閒, 臯 under 皋, 𪏯 under 黎, 𫝹 under 念, 𢦏 under 𢦒, 𠩵 under 厤, 𤇾 under 熒, 豙 under 𧱏, 亏 and 亐 under 于, 𣪊 under 㱿, 𤰇 under 𤰈, 𠳋 under 𨺫, 𡱒 under 𡱂, 亨 under 亯, 覀 under 襾, 冫 under 仌, 於 under 烏, 昬 under 昏, 𢑚 under 申, 尔 under 尒 and 龹 under 𢍏. Characters in which 尔 or 龹 replaces another phonetic have [curated analyses](#curated-analyses). These tables are combined in [`app/lib/merged-phonetics.js`](../app/lib/merged-phonetics.js); each member keeps the component its own description shows. The 聲符一覽 page (`/phonetics`) lists these pairs with their sources, and readers can publish a decision there to merge another pair or keep a listed pair apart. Decisions are stored with the page's wiki history, and the latest one for a pair overrides the table.

The page also proposes candidate pairs, built by [`scripts/build_phonetic_candidates.mjs`](../scripts/build_phonetic_candidates.mjs) from series that share readings in the Sawndip, Chữ Nôm or Bouyei tables. A pair qualifies when Unihan `kTraditionalVariant` or `han-variants` links the two components, or when an extension-block component shares a part and a layout with the other ([BabelStone IDS](https://www.babelstone.co.uk/CJK/IDS.TXT)). Candidates are a reading aid, and none takes effect until someone decides on it.

Both `/series` and `/phonetics` display Qieyun (`tshet-uinh`) phonological entries beside phonetic components, merge pairs, and series members (following NGWU YOH's `#IDS工坊` request, 2026-12-18). The default view shows Tshet-uinh Phonetic Alphabet (`tupa`), with switcher options for Guangyun phonological positions (`guangyun-place`), Guangyun fanqie (`guangyun-fanqie`), and Baxter's transcription (`baxter`), all built from [`nk2028/tshet-uinh-data`](https://github.com/nk2028/tshet-uinh-data) and [`nk2028/tshet-uinh-examples`](https://github.com/nk2028/tshet-uinh-examples) over `TshetUinh.js` 0.15.4. Hovering or focusing a component or member displays all four `tshet-uinh` views in a tooltip. No Chinese IPA reconstructions are shown; characters absent from the Qieyun table display no entry.

On `/series`, Sawndip (Zhuang) and Bouyei readings also show IPA transcriptions derived deterministically from the 1957 Old Zhuang (Bouyei–Zhuang Script Alliance), 1982 Standard Zhuang (Wuming Northern Zhuang), and 1985 Standard Bouyei (Wangmo Fuxing) orthographies in [`src/bouyei-zhuang.js`](../src/bouyei-zhuang.js), with full reading-to-IPA pairs on hover (NGWU YOH, Glyph Atlas chat, `#zh` & `#dev`, 2026-12-22). Irregular dialect spellings and Mandarin loanword finals in Bouyei are left unannotated rather than guessed. The `/bouyei-zhuang` page converts regular orthographic correspondences and IPA multi-way across 1957 Old Zhuang, 1985 Bouyei, 1982 New Zhuang, 1961 Tày–Nùng Quốc ngữ (Decree 206-CP; *Tiếng Tày cơ sở* 2015; *Học tiếng Tày* 2013; Hirano 2019; cf. 覃健・刘敬柳 2024 《越南岱侬语熟语》), and IPA, flagging dialect-only, loanword, and unmapped syllables rather than guessing (NGWU YOH & 渚, Matrix `#dev`, 2026-12-22).

Both `/series` and `/phonetics` also provide deterministic Chữ Nôm IPA transcriptions from Quốc Ngữ readings in [`src/vietnamese-ipa.js`](../src/vietnamese-ipa.js) across three varieties (NGWU YOH, Matrix `#dev`, 2026-12-22): Northern Vietnamese (Hanoi; Kirby 2011 *JIPA* 41(3): 381–392, Thompson 1965), Southern Vietnamese (Saigon / Ho Chi Minh City; Thompson 1965, Nguyễn 1997, Wiktionary `Module:vi-pron`), and Fangchenggang Jing / Gin Three Islands (歐陽覺亞・程方・喻翠容 1984 《京語簡志》, 韋樹關 2006 〈中國京語的變異〉 & 2009 《京語研究》, 王連清 1983 〈京語概況〉). Users can switch the inline variety (`nom-ipa:hanoi|saigon|jing|off`, defaulting to Northern / Hanoi) and inspect all attested varieties together on hover/focus; lexically split or unattested Jing reflexes (`tr-`, `nh-`, non-velar/non-glottal labial medials, `-ênh`/`-êch`, `-âng`/`-âc`, `-ưi`/`-ưm`/`-ưn`/`-ưp`/`-ưt`) are omitted rather than invented.

## Abbreviations

The 略字 page (`/abbreviations`) lists the [Rare Character Compendium](https://rare.glyphatlas.org/api/export?format=index) records filed under its 略字・簡化字 category, each beside the characters its `simplified` and `variant` relations name. Regions come from the record's region tags and from the subcategories the compendium maps to a region (日本新字體 and 日本俗略字 to 日本, 大陸簡體字 and 二簡字 to 大陸, 韓國略字 to 韓國; `unencoded-db` migration `0026_typed_tags.sql`). Evidence images stay on the compendium, and each record links there (渚, Glyph Atlas chat, 中文 room, 2026-12-19). Records under 大陸簡體字 or 二簡字 form a category of their own, and those under nothing else leave the default view; the category follows the compendium's filing and does not say that a form is official (渚 asked for ⿱⿰云云⿰云云 to leave the 略字, Glyph Atlas chat, 中文 room, 2026-12-27; issue #501). A record that also carries any other subcategory, or 略字・簡化字 itself, stands in both, as a form does that the simplified characters took over from the abbreviations (question of 渚, same day). The simplified characters of Singapore and Malaysia (`simplified-sg`) are those of the tables of 1969 and 1981; forms that 春平 1976 and 謝世涯 1982 give as Singapore handwriting without official recognition stay 略字 ([L2/26-014](https://www.unicode.org/L2/L2026/26014-singapore-malaysia-ideographs.pdf), Figs. 1–13, 28–36, 48–51). A form tagged 擬造字 that only 略字・簡化字 itself files is a proposal of one person and has a category of its own, outside the default view. The serif drawings of the page are stored in `app/lib/abbreviation-glyphs.json`, made by `bun scripts/build_abbreviation_glyphs.mjs` with [han-compose](https://github.com/mkpoli/han-compose); run it with every han-compose bump, which a test checks. The composer and its outlines weigh five megabytes, so the page never starts it: a form of a record added since the site was built is written as text until the next build draws it.

The corresponding parts (リ for 𠂤) are an editorial inference. The page compares each record's description with the descriptions of its character from [BabelStone IDS](https://www.babelstone.co.uk/CJK/IDS.TXT), CHISE and zi.tools, and reads off the parts that differ under a shared layout. Spellings of one form, such as リ, `{49}` and `⿰丶丿`, are matched through the confirmed spellings in the [IDS Workshop's table of unencoded forms](https://ids.mkpo.li/unencoded) (`ids-input` `data/custom-forms.tsv`). A form that shares no part with its character counts as abbreviated whole. The compendium's relations are not always directional, so a correspondence can pair a part with a longer form of itself.

Readers who sign in can correct the inference (渚, Glyph Atlas chat, 中文 room, 2026-12-19; glyph-atlas issue #2844). An added correspondence holds for one record, or for every record when it names none; this covers one form that stands for several parts, as リ does for 𠂤, 弓, 臣 and 金. A reader can also strike a derived correspondence from one record, or mark a record as no abbreviation. Each edit names a source and its author, is drawn apart from the derived data, and stays in the site's D1 database (`migrations/0002_abbreviation_edits.sql`) after its author withdraws it.

`scripts/build_abbreviation_glyphs.mjs` stores the finished list in `app/lib/abbreviation-rows.json` with the drawings of the first screen, and all drawings in `app/lib/abbreviation-glyphs.json`. The page shows the stored list at once. It then asks `/api/abbreviations/records`, where the worker keeps the category's present records from the compendium for five minutes, and aligns anew only the records that changed. Every deploy runs the script, which draws only the forms that have no drawing yet, then runs it with `--check`, which fails when the stored list is older than the records. When the compendium does not answer after four tries, the deploy goes on with the stored list and warns in its log.

## Differences between copies

The card of a character shows where the copies of a dictionary disagree on it as a headword ([`app/lib/errata.js`](../app/lib/errata.js)). The rows for 《類篇》 follow 馮先思《臺北故宮藏明鈔本〈類篇〉考略》, 《文獻語言學》 12 (中華書局, 2021), [web text](https://mp.weixin.qq.com/s/-5iTFATfbPCh1nwEfEZgtg), which gives volume and leaf and says which headwords a later hand altered. It mentions 𤢌 and 𤡢 without a place; volume 十上, leaf 16 and the 反切 抽知切 were read on the scans. The web text shows rare characters as pictures, so each headword was read on the scans: the Shanghai Library manuscript (in the 中華再造善本 reproduction), the Ming manuscript of the National Palace Museum, Taipei (故善014139–014145), and the Tianjin Library copy of the 揚州詩局 print of 1706.

The form proposed is the article's judgement. For 㗪 the article cites 陳鱣 and 蔣禮鴻, who also read 𠹦, and the second edition of 漢語大字典, which calls 㗪 a corruption. The article's summary lists the changes to 㗪 and 吡 among the reasonable ones; its discussion of the two entries rejects them, and the rows follow the discussion. 𧴐 is proposed as the form that fits the practice of 《類篇》; the article calls it the popular form (俗體) and 𧴁 the regular one. For 𣪿 and 𣪼 and for 𤢌 and 𤡢 the article names no form that the book should have, and none is proposed. The rows change no reading, variant or description elsewhere in the index.

## Characters with two phonetics

[`app/lib/two-phonetics.js`](../app/lib/two-phonetics.js) lists characters in which a named source gives two parts as phonetic. Each stands in both series with the note 兩見, which links to the other series (requested by NGWU YOH, Glyph Atlas chat, 歡迎 room, 2026-12-20; [han-input#631](https://github.com/mkpoli/han-input/issues/631)). The analysis replaces any built one of the same character. The same note marks a catalogue record or a reader's correction that gives a character two phonetics.

| Character | Phonetics | Source |
| --- | --- | --- |
| 竊 U+7ACA, 𥩓 U+25A53 | 禼, 廿 | 《說文解字》 「𥜽、廿皆聲」 (𥜽 is the 古文 form there), 段玉裁 「禼廿皆聲也」 and 「一字有以二字形聲者」. The usual form 竊 no longer shows 廿. |
| 䪢 U+4AA2 | 次, 𠂔 | 《說文解字》 「次、𠂔皆聲」, 段玉裁 「二字皆聲」 |
| 與 U+8207 | 舁, 与 | 段玉裁 《說文解字注》 「舁与皆亦聲」. 《說文解字》 itself has only 「从舁从与」. |
| 啎 U+554E | 午, 吾 | 裘錫圭 《文字學概要》 (萬卷樓, 1995), p. 131, as a 兩聲字. 《說文解字》 has 「从午吾聲」. 鄭樵 《六書略》 lists it under 子母同聲. |
| 㠱 U+3831 | 己, 其 | 裘錫圭, p. 131, as a possible case, shown as inferred. 《說文解字》 has 「从己其聲」. |
| 耻 U+803B | 耳, 止 | 裘錫圭, p. 131. 《說文解字》 has 恥, 「从心耳聲」. |
| 幹 U+5E79 | 倝, 干 | 裘錫圭, p. 131, as a popular form of 榦 |
| 31 characters, from 嚳 to 㸨 | as listed in the file | 鄭樵 《六書略》, class 子母同聲 (「右三十七」), in 《通志》, Yuan print of the National Library of China, [images 54–55 of the scan](https://archive.org/details/nlc-892-cbm0135-366724) |

鄭樵 calls the part that gives the meaning 母 and the part that gives the sound 子; in this class both have the sound of the character. The print heads the class and lists the characters without naming the two parts of each, except for a few such as 𨽿 「从隶枲聲，枲亦音怠」, 𨻼 「从非，陛省聲」 and 孳 「从子兹聲」. The two parts are therefore read from the structure of the character. Where the built analysis had a meaning part, it stays beside the two phonetics. The print writes 𢒥 and 㸨 with 斗 for 丩 (「斗音鳩」), and explains the left part of 𠄚 as the old form of 平.

啎 stands in the table above already. Five characters of the class are left out: 疑, for which the print names one phonetic (矢) among more than two parts; 肄 and the character glossed 「手足膚黑」, whose parts do not show two phonetics; the one glossed 「獸名，似彘」, whose right part is no phonetic known here; and the one glossed 「張也」, whose right part is unclear in the print.

The text of 《說文解字》 and of 段玉裁 is the one in [MCPDict](https://github.com/osfans/MCPDict) (release of 2026-11-04). A character with the same phonetic twice (友, 比, 兢) has one series and is not listed. Analyses found only in Wiktionary, such as 青 生+井 and 靜 青+爭, are left out until a second source confirms them.

## Curated analyses

Rows in [`app/lib/curated-roles.js`](../app/lib/curated-roles.js) add analyses that the reading tables cannot infer. Each is labelled as an editorial inference and replaces any built analysis of the same character.

| Character | Description | Semantic | Phonetic | Reading | Sources |
| --- | --- | --- | --- | --- | --- |
| 𲵗 U+32D57 | ⿰移𡗶 ([CHISE](https://github.com/chise/ids)) | 移 | 𡗶 | Nôm *dời* | Reported missing from the 𡗶 series (NGWU YOH, Glyph Atlas chat, 中文 room, 2026-12-18). Reading and gloss “Như 移 dời”: [zi.tools](https://zi.tools/zi/%F0%B2%B5%97) (accessed 2026-12-18; secondary aggregation, citing its sources F1 and A2); IRG source VN-F1A94. |
| 辻 U+8FBB | ⿺辶十 ([BabelStone](https://www.babelstone.co.uk/CJK/IDS.TXT), [CHISE](https://github.com/chise/ids)) | 十 | 邁 | Nôm *mười*, *mươi* | Reclassified from 十 to 邁聲 (Misura, Glyph Atlas chat, 中文 room, 2026-12-17; [han-input#257](https://github.com/mkpoli/han-input/issues/257)). English Wiktionary `{{Han compound}}` (wiktextract dump 2026-11-04) analyses Chữ Nôm 辻 as semantic 十 with phonetic 邁 abbreviated to 辶 (*mười*, *mươi*); the automatic pipeline skipped it because 辶 and 邁 do not match as radical forms in ⿺辶十, falling back to Unihan `kMandarin` *shí*. |
| 𡗉 U+215C9 | ⿺堯多 ([CHISE](https://github.com/chise/ids)) | 多 | 堯 | Nôm *nhiều* | Subordinate phonetic under 堯聲 (Misura, Glyph Atlas chat, 中文 room, 2026-12-22; [glyph-atlas#3154](https://github.com/mkpoli/glyph-atlas/issues/3154)). Unihan 18.0.0 `kVietnamese` and Nôm tables record *nhiều*; the automatic pipeline skipped it because `kRSUnicode` indexes 𡗉 under 夕 (36.15) rather than 多 and 堯 does not match *nhiều* directly. |
| 柠、狞、咛、拧、聍、𪥰、𮫂、𬲲、𰚔、𫛢、𬬾、𰣩 | ⿰木宁 等 ([BabelStone](https://www.babelstone.co.uk/CJK/IDS.TXT), [CHISE](https://github.com/chise/ids)) | 木、犭、口、扌、耳、女、髟、饣、毛、鸟、钅、疒 | 寧 | Mandarin *níng* | Separated from the classical 宁 (*zhù*) series into 寧聲 (NGWU YOH, Glyph Atlas chat, 中文 room, 2026-12-22). Each is a simplified form of a 寧-phonetic character (檸、獰、嚀、擰、聹、嬣、鬡、䭢、㲰、鸋、鑏、𤻝) whose Unihan `kMandarin` reading is *níng*. Because 宁 stands for itself in `kTraditionalVariant` (`U+5B81 U+5BE7`), the 宁 and 寧 series stay separate, and classically *zhù*/*zhǔ* characters such as 貯, 苧, 㤖, and 𧉞 remain under 宁. |
| 芦、驴、馿 | ⿱艹户、⿰马户、⿰馬户 ([BabelStone](https://www.babelstone.co.uk/CJK/IDS.TXT), [CHISE](https://github.com/chise/ids)) | 艹、马、馬 | 盧 | Mandarin *lú*, *lǘ* | Kept out of the 戶 (*hù*) series. Each is a form of 蘆 or 驢 (Unihan 18.0.0 `kTraditionalVariant` for 芦 and 驴, `kSemanticVariant` for 芦 and 馿), and 《說文解字》 analyses both as 盧聲 ([蘆](https://humanum.arts.cuhk.edu.hk/Lexis/lexi-mf/search.php?word=蘆), [驢](https://humanum.arts.cuhk.edu.hk/Lexis/lexi-mf/search.php?word=驢)). |
| 剌、辣、利、賴 | ⿰束刂、⿰辛束、⿰禾刂、⿰束負 ([BabelStone](https://www.babelstone.co.uk/CJK/IDS.TXT)) | 刂、辛、禾、負 | 𣏮（剌・辣・利）、剌（賴） | Mandarin *là*, *lì*, *lài* | Separated from 束 into the 𣏮 (U+233EE) phonetic hierarchy, with 剌・辣・利 under 𣏮 and 賴 under 剌 (NGWU YOH, Glyph Atlas chat, 中文 room, 2026-12-23). Automated `makemeahanzi` analyses conflate graphical 束 in 剌・辣・賴 with the 束 phonetic series. |
| 追、歸；蚤；卻、綌、𢂲；寬、寛、宽；肖；融、赨、痋；活、刮、括、适、髺、佸、姡、鴰、鸹 | ⿺辶𠂤 等 ([BabelStone](https://www.babelstone.co.uk/CJK/IDS.TXT)) | 辶、止、虫、卩、糹 等 | 𠂤；㕚；𧮫；萈；小；蟲；𠯑 | Mandarin *zhuī*, *guī*, *zǎo* 等 | The regular-script shape shows 㠯, 叉, 谷, 莧, ⺌, 虫 or 舌, while 《說文解字》 names the phonetic: 𠂤聲 ([追](https://humanum.arts.cuhk.edu.hk/Lexis/lexi-mf/search.php?word=追)、[歸](https://humanum.arts.cuhk.edu.hk/Lexis/lexi-mf/search.php?word=歸)), 㕚聲 ([蚤](https://humanum.arts.cuhk.edu.hk/Lexis/lexi-mf/search.php?word=蚤)), 𧮫聲 ([卻](https://humanum.arts.cuhk.edu.hk/Lexis/lexi-mf/search.php?word=卻)、[綌](https://humanum.arts.cuhk.edu.hk/Lexis/lexi-mf/search.php?word=綌), with 𢂲 as a form of 綌), 萈聲 ([寬](https://humanum.arts.cuhk.edu.hk/Lexis/lexi-mf/search.php?word=寬)), 小聲 ([肖](https://humanum.arts.cuhk.edu.hk/Lexis/lexi-mf/search.php?word=肖)), 蟲省聲 ([融](https://humanum.arts.cuhk.edu.hk/Lexis/lexi-mf/search.php?word=融)、[赨](https://humanum.arts.cuhk.edu.hk/Lexis/lexi-mf/search.php?word=赨)、[痋](https://humanum.arts.cuhk.edu.hk/Lexis/lexi-mf/search.php?word=痋)) and 𠯑聲 ([活](https://humanum.arts.cuhk.edu.hk/Lexis/lexi-mf/search.php?word=活)、[刮](https://humanum.arts.cuhk.edu.hk/Lexis/lexi-mf/search.php?word=刮)、[括](https://humanum.arts.cuhk.edu.hk/Lexis/lexi-mf/search.php?word=括)、[适](https://humanum.arts.cuhk.edu.hk/Lexis/lexi-mf/search.php?word=适)、[髺](https://humanum.arts.cuhk.edu.hk/Lexis/lexi-mf/search.php?word=髺)、[佸](https://humanum.arts.cuhk.edu.hk/Lexis/lexi-mf/search.php?word=佸)、[姡](https://humanum.arts.cuhk.edu.hk/Lexis/lexi-mf/search.php?word=姡)、[鴰](https://humanum.arts.cuhk.edu.hk/Lexis/lexi-mf/search.php?word=鴰)), read in 漢語多功能字庫 on 2026-12-26. 寛 and 宽 are forms of 寬, and 鸹 of 鴰 (Unihan 18.0.0 `kJapaneseOldVariant`, `kTraditionalVariant`). 銛 stays with 舌, which 《說文解字》 names. |
| 爾；軋、轧；迩、祢、玺、狝 | ⿻丅⿱八⿵冂㸚、⿰車乚、⿺辶尔 等 ([BabelStone](https://www.babelstone.co.uk/CJK/IDS.TXT)) | 㸚、車、车、辶、礻、玉、犭 | 尒；乙；爾 | Mandarin *ěr*, *yà*, *mí*, *xǐ*, *xiǎn* | 《說文解字》 gives 尒聲 for [爾](https://humanum.arts.cuhk.edu.hk/Lexis/lexi-mf/search.php?word=爾) and 乙聲 for [軋](https://humanum.arts.cuhk.edu.hk/Lexis/lexi-mf/search.php?word=軋), read in 漢語多功能字庫 on 2026-12-26; 轧 is the simplified form of 軋 (Unihan 18.0.0 `kTraditionalVariant`). 梁瑞焓's 《集韻聲系》 gives 爾 a series of its own ([古音小鏡](http://www.kaom.net/sgy_jiyunshengxi.php), read 2026-12-24). 迩, 祢, 玺 and 狝 are the simplified forms of 邇, 禰, 璽 and 獮 (`kTraditionalVariant`), which are written with 爾 ([邇](https://humanum.arts.cuhk.edu.hk/Lexis/lexi-mf/search.php?word=邇)、[禰](https://humanum.arts.cuhk.edu.hk/Lexis/lexi-mf/search.php?word=禰)、[璽](https://humanum.arts.cuhk.edu.hk/Lexis/lexi-mf/search.php?word=璽)、[獮](https://humanum.arts.cuhk.edu.hk/Lexis/lexi-mf/search.php?word=獮)). |
| 珎、䟢、𥅘、誊、鲞 | ⿰𤣩尔、⿱龹言 等 ([BabelStone](https://www.babelstone.co.uk/CJK/IDS.TXT)) | 𤣩、𧾷、目、言、鱼 | 㐱、朕、養 | Mandarin *zhēn*, *chén*, *zhěn*, *téng*, *xiǎng* | Kept out of the 尒 and 𢍏 series. `han-variants` links 珎 with 珍, 䟢 with 跈 and 𥅘 with 眕 (《漢語俗字叢考》), and gives 誊 and 鲞 as simplified forms of 謄 and 鯗. 《說文解字》 has 㐱聲 for [珍](https://humanum.arts.cuhk.edu.hk/Lexis/lexi-mf/search.php?word=珍) and 朕聲 for [謄](https://humanum.arts.cuhk.edu.hk/Lexis/lexi-mf/search.php?word=謄). The phonetic of 鯗 is read from its shape, 養 without 食. 䟢 is also a simplified form of 躎, and its place here follows the reading *chén*. |

For 𲵗, the phonetic match is editorial: 𡗶 reads *giời* (Unihan `kVietnamese`) and *trời*, and Hanoi Vietnamese pronounces *d*, *gi* and *r* alike as [z] (Miyake 2003: 119, Table 5.6, after Thompson 1987: 58). No reading table used here lists 𲵗, so the row also supplies its reading.

The rows below rest on the same Hanoi mergers: *d*, *gi*, *r* as [z]; *ch*, *tr* as [c]; *s*, *x* as [s] (Miyake 2003: 119). Character readings come from the Chữ Nôm tables in Wiktionary or NomStandardization; component readings come from those tables or Unihan `kVietnamese`. Descriptions are from [BabelStone](https://www.babelstone.co.uk/CJK/IDS.TXT) and CHISE, which agree. They were found by comparing every two-part Chữ Nôm character without a role row against its parts and checked by hand; 𬪽 (⿰重亇) was left out because 亇 marks a Nôm reading and carries no meaning.

| Character | Description | Semantic | Phonetic | Readings matched |
| --- | --- | --- | --- | --- |
| 𢄂 U+22102 | ⿱助市 | 市 | 助 | *chợ* ~ *trợ* |
| 𦝄 U+26744 | ⿰月夌 | 月 | 夌 | *giăng* ~ *răng* |
| 𨦥 U+289A5 | ⿰釒池 | 釒 | 池 | *chì* ~ *trì* |
| 𪇪 U+2A1EA | ⿰摘鳥 | 鳥 | 摘 | *chích* ~ *trích* |
| 𣖛 U+2359B | ⿰卒末 | 末 | 卒 | *chót* ~ *trót* |
| 𫇳 U+2B1F3 | ⿱艹𠆳 | 艹 | 𠆳 | *chùm* ~ *trùm* |
| 𢹅 U+22E45 | ⿰扌濁 | 扌 | 濁 | *chọc* ~ *trọc* |
| 𤞫 U+247AB | ⿰犭戒 | 犭 | 戒 | *rái* ~ *dái* |
| 𧎠 U+273A0 | ⿰虫胤 | 虫 | 胤 | *rận* ~ *dận* |
| 𠟹 U+207F9 | ⿱刀預 | 刀 | 預 | *rựa* ~ *dựa* |
| 𨮌 U+28B8C | ⿰釒預 | 釒 | 預 | *rựa* ~ *dựa* |
| 𥰈 U+25C08 | ⿱𥫗侱 | 𥫗 | 侱 | *siểng* ~ *xiểng* |
| 𨦁 U+28981 | ⿰釒仕 | 釒 | 仕 | *xẻ* ~ *sẻ* |
| 𩽤 U+29F64 | ⿰魚醜 | 魚 | 醜 | *sấu* ~ *xấu* |
| 𧕚 U+2755A | ⿰虫齋 | 虫 | 齋 | *trai* ~ *chai* |
| 𣌆 U+23306 | ⿱日諸 | 日 | 諸 | *trưa* ~ *chưa* |
| 𫧬 U+2B9EC | ⿰午諸 | 午 | 諸 | *trưa* ~ *chưa* |
| 𬁑 U+2C051 | ⿱日猪 | 日 | 猪 | *trưa* ~ *chưa* |

## Component roles

[Make Me a Hanzi](https://github.com/skishore/makemeahanzi/tree/bddc96d41bef78427ed0e034e9f7e31d71fd1b92)
(skishore and contributors, 2026-03-08, [LGPL-3.0-or-later](https://github.com/skishore/makemeahanzi/blob/bddc96d41bef78427ed0e034e9f7e31d71fd1b92/COPYING))
supplies explicit phonetic and semantic pairs from its dictionary. Its other formation types block automatic assignment.
English Wiktionary (Wiktionary contributors, through the wiktextract extract downloaded 2026-11-04, CC BY-SA 4.0 and GFDL) names the parts of Chữ Nôm and Sawndip characters in the `{{Han compound}}` template of their etymology.
A two-part phono-semantic analysis in the entry's own language counts as explicit for characters Make Me a Hanzi does not analyse, when a BabelStone or CHISE description has both parts. The description may write a radical in another form (水 as 氵), and its spelling is kept. A character analysed two different ways is left out.
The [Rare Character Compendium](https://rare.glyphatlas.org/api/export?format=index) supplies its own analyses and uncertainty labels.

For inferred pairs, a two-part description from [BabelStone](https://www.babelstone.co.uk/CJK/IDS.TXT)
(Andrew West, 2025-06-27) or [CHISE](https://github.com/chise/ids) (2026-11-04) must have one part indexed
under the character’s [Unihan radical](https://www.unicode.org/reports/tr38/#kRSUnicode) with zero residual strokes
(plus the positional forms 月 and ⺼ for radical 130 肉, 阝 for radical 163 邑, 王 for radical 96 玉, 耂 for radical 125 老, and CJK Radicals Supplement forms).
The other part must share a reading in one system or a [Casey class](https://www.unicode.org/reports/tr38/#kPhonetic)
with the character. Class-only matches require a component used phonetically in a published pair.

A Chữ Nôm, Sawndip or Bouyei reading can also identify the phonetic when the meaning part is not a radical, as in 𪳔 ⿱朱侖 *son*, 𬫀 ⿰野圭 *quê*, 𫨰 ⿰悲去 *bae*, or 𬻹 ⿰个恩 *aen* (including characters filed under stroke radicals 1–6).
Exact matches take priority over toneless fallback; the phonetic may match in the same vernacular table, through Unihan `kVietnamese` (for Nôm) or `kZhuang` (for Sawndip), or through an Unihan traditional/simplified variant, provided the other part does not also match.
The pair is rejected when only the phonetic carries the character's Unihan radical, since such parts usually match through a meaning reading (𤮟 ⿰瓦塊 *ngói*, where 瓦 means "tile").
The Nôm marks 亇 and 丶 never count as either part.
A meaning part that also carries the word as a Nôm reading can still be taken for the phonetic (𤄍 ⿰酒留 *rượu*, where 酒 is also read *rượu*); Wiktionary's analysis replaces such a pair where it exists.

When the qualifying descriptions agree on the phonetic part and differ only in the spelling of a radical,
the index uses the positional form if a description records it. For example, BabelStone gives 釔 as
⿰釒乙 and CHISE gives ⿰金乙, so the inferred pair is 釒 and 乙. Searches match the indexed spelling exactly,
so `形旁:釒` finds this pair and `形旁:金` excludes it.

| Position | Indexed form | Alternate spellings |
| --- | --- | --- |
| Left | 釒 | 金 |
| Left | 訁 | 言 |
| Left | 糹 | 糸 |
| Left | 礻 | 示 |
| Left | 牜 | 牛 |
| Left | 飠 | 𩙿, 食 |
| Top | 𥫗 | 竹 |
| Left | 月 | ⺼ |

Readings come from [Unihan 18.0](https://www.unicode.org/Public/18.0.0/ucd/Unihan.zip) (Unicode, Inc., 2026)
and [CNS11643](https://www.cns11643.gov.tw/opendata/Properties.zip) (數位發展部, CNS_phonetic.txt).
Mandarin and Cantonese comparisons ignore tone.

When no candidate qualifies from these sources, the index checks the [Sawndip, Chữ Nôm, Bouyei and Cantonese reading tables](#comparing-zhuang-chữ-nôm-and-bouyei)
below. For radical-bearing descriptions, exact whole-reading matches (including Unihan traditional/simplified variants of the phonetic) take priority, followed by toneless matches that strip only tone markers while preserving segmental contrasts (Zhuang `[zjxhq]`, Bouyei `[lzxsctqh]`, Vietnamese tone diacritics, Cantonese `[1-6]`). The comparison uses Unicode NFC and excludes affixes, phrases and Telex input codes.
A Casey class with an unconfirmed phonetic cannot establish a pair on its own. A local match can qualify independently.
Cards show the matching readings from the first supporting table, checking Sawndip, Chữ Nôm, Bouyei and Cantonese
in that order, with each primary table before its supplements.
A shared reading can reflect meaning or coincidence, so the result is marked as inferred.
In the series view, a reading used to infer a role also appears in the comparison. It offers no independent
confirmation of that role. Conflicting candidates from the primary sources remain unresolved.

### Comparing Zhuang, Chữ Nôm and Bouyei

The [default view](https://han.mkpo.li/series?q=zhuang+nom) combines Zhuang and Chữ Nôm.
Select [Bouyei alone](https://han.mkpo.li/series?q=bouyei), [Cantonese alone](https://han.mkpo.li/series?q=yue), any pair, or any combination of traditions.
Clearing the selection shows the full index.

Each character counts once. The [shared-component filter](https://han.mkpo.li/series?q=zhuang+nom+bouyei+shared)
requires a matching member in every selected tradition under the same phonetic after the other filters apply.
The [shared-character filter](https://han.mkpo.li/series?q=zhuang+nom+bouyei+shared-chars) requires the same
character under that phonetic in every selected tradition. It matches encoded characters by Unicode value
and unencoded forms by catalogue record, preserving the readings of each tradition.

| Tradition | Encoded reading tables | Catalogue tags |
| --- | --- | --- |
| Zhuang | [DracoLoong, Sawndip table](https://github.com/DracoLoong/sawndip-tables) (2026-01-11), Wiktionary (za) | 古壯字, sawndip |
| Chữ Nôm | [valestanov, ChuNomStandardization](https://github.com/valestanov/ChuNomStandardization) (consulted 2026-12-16; pipe alternatives and aligned compounds), Wiktionary (vi), Unihan 18.0 `kVietnamese` (Nôm V-sources `V0`/`V2`/`V3`/`V4`/`VN`, excluding `V1` Sino-Vietnamese) | nom |
| Bouyei | [字統網, G布依](https://zi.tools/?secondary=character_set&set=G%E5%B8%83%E4%BE%9D) ([romanization table](https://zi.tools/api/ma/ma/bouyei.json), consulted 2026-12-16; Libo 《布依方塊古文字》) | 布依字, 布依方塊字, bouyei |
| Tày | [Từ điển chữ Nôm Tày](https://nomfoundation.org/nom-tools/Tu-Dien-Chu-Nom-Tay?uiLang=en), Hoàng Triều Ân (ed.), 2003 (`tay-nom`) | none |
| Cantonese | Unihan 18.0 `kCantonese` (`cantonese`), [Rime Cantonese](https://github.com/rime/rime-cantonese) (`jyutping`) | yue, 粵語, 粵語字 |
| Japanese kun | [Unihan 18.0 `kJapaneseKun`](https://www.unicode.org/Public/18.0.0/ucd/Unihan.zip) (`japanese-kun`, 5,171 readings over 11,296 characters) | 日本, kokuji, 假名聲旁字 |

Tày readings (requested by NGWU YOH, Glyph Atlas chat, 中文 room, 2026-12-25; `mkpoli/glyph-atlas#3417`) keep the dictionary's Quốc Ngữ spelling and stay apart from the Zhuang readings of the same character. Their IPA (NGWU YOH, Glyph Atlas chat, 中文 room, 2026-12-25; `mkpoli/glyph-atlas#3453`) follows the 1961 Tày–Nùng rules of [`src/bouyei-zhuang.js`](../src/bouyei-zhuang.js); 2,048 of the 2,639 character–reading pairs have one. Loanword and dialect spellings (*g-*, *gh-*, *gi-*, *tr-*, *s-* and the *ngã* tone) and spellings outside those rules, such as *-uyên* and *hỏi* on a stopped syllable, stay without IPA. A *hỏi* reading shows two tones (˨˩˧/˩): the 1961 scheme has no sign for the low *lửng* tone, and printed texts write it with *hỏi* (Lương Bèn (ed.), *Từ điển Tày – Việt*, Nhà xuất bản Đại học Thái Nguyên, 2011, p. 11, read in an online PDF copy, 2026-12-25). The Tày Nôm dictionary does not describe its own tone marks; its *hỏi* readings match Zhuang tones 3 and 6 about equally in characters both tables read with the same sounds (35 and 34 pairs). The series list a character only when a source analyses its phonetic component, which holds for 1,067 of the 1,988 characters; 1,292 of them also have a Zhuang reading. Component roles are not inferred from Tày readings.

The Bouyei table (`bouyei`) currently comes exclusively from Libo 《布依方塊古文字》 (via 字統網 `G布依`). If 《望謨布依字典》 is ingested in the future, it must be stored and cited as a distinct source table rather than merged into Libo 《布依方塊古文字》.

The [Bouyei readings under 艮](https://han.mkpo.li/series?q=bouyei+phonophore%3A%E8%89%AE) include *anl*, *anz* and *hanx* for 垠.
The index strips trailing dot-number suffixes from the source codes.

In the [Bouyei series for 左](https://han.mkpo.li/series?q=bouyei+phonophore%3A%E5%B7%A6&c=2AAE6),
字統網 lists *soc*, *sog* and *souc* for 𪫦. Only *soc* and *souc* match 左.
The assignment of 忄 as semantic and 左 as phonetic is inferred from those matches, the description ⿰忄左 and radical 61.
The historical formation remains uncertain.

The table also lists descriptions such as ⿰大声 under `heems.0` (NGWU YOH, personal communication, 2026-12-16, checked against 字統網).
[Bouyei forms](https://han.mkpo.li/series?q=bouyei+forms) lists the 810 distinct forms outside the single-character index (字統網, G布依, checked 2026-12-17).
For [58 forms](https://han.mkpo.li/series?q=bouyei+forms+same), a reading matches one of two distinct Han components in a simple, non-overlapping description, including the tone letters.
Both *iel* and *yeal* match 𦬎 in ⿰手𦬎.

[Catalogue links](https://han.mkpo.li/series?q=bouyei+forms+catalogue) match the description alone.
Neither comparison assigns a component role or establishes the language of a catalogue record.
Catalogue readings labelled `pcc` or `布依語` appear together under Bouyei.

[English Wiktionary contributors via Wiktextract](https://kaikki.org/dictionary/rawdata.html) supply the supplementary forms.
The [Rare Character Compendium](https://rare.glyphatlas.org/api/export?format=index) (Glyph Atlas, live catalogue) supplies explicit tags and readings, including unencoded records.
A Unicode entry qualifies through its reading table. A catalogue record requires an explicit tag, even when it maps
to Unicode. If a tagged record has no reading for the selected tradition, its mapped character can supply a table reading.
Component assignments have separate evidence and can be inferred.

The [comparison without table-based inferences](https://han.mkpo.li/series?q=zhuang+nom+shared-chars+no-table-inference)
excludes assignments derived from the Sawndip, Chữ Nôm and Bouyei reading tables before matching characters or phonetic groups.
The same exclusion applies to the analysis linking two phonetic components.
The tables still supply readings and tradition membership. Analyses from other sources remain eligible, including
separate catalogue records for the same character.

In the [Sawndip and Bouyei series for 黑](https://han.mkpo.li/series?q=zhuang+bouyei+phonophore%3A%E9%BB%91),
readings belonging to the *ndaem* series (derived from the native semantic reading of 黑 "black": Zhuang *ndaem* on 䆀, 𣘸, 𨶯, 𮤸, 𱗻 and 㩏; checked-coda *ndaep* "extinguish" on 嘿; Bouyei *ndaml* on 䆀)
are separated into a semantic-reading (訓讀) layer bucket, distinct from Sino-Zhuang *hwk* (𩻤) and other readings
(NGWU YOH, personal communication, 2026-12-17; attested in DracoLoong’s Sawndip table, English Wiktionary, 字統網 G布依, and 蒙元耀・韋如柱, 《古壯字大字典》, 2024, p. 260).

In the [Japanese kun view](https://han.mkpo.li/series?q=ja-kun), readings that match a phonetic component’s own
Unihan `kJapaneseKun` reading (such as 柾 *masa* under 正 *masa*, or 喰 *kuu* under 食 *kuu*) are separated into the
semantic-reading (訓讀) layer bucket while preserving explicit catalogue layers
(NGWU YOH, personal communication, 2026-12-17; [@JUMANJIKYO](https://x.com/JUMANJIKYO/status/1354469092862746624), 2021-01-27,
and [@JUMANJIKYO](https://x.com/JUMANJIKYO/status/1760671405069480339), 2024-02-22).
