#!/usr/bin/env python3
"""
Builds data/dictionary-graph.json from open classical dictionary corpora and
cited bibliographic references (including Oiwamoto 2004 on Ming Haipian lineage).

Usage:
  python3 scripts/build_dictionary_graph.py \
    --hdic /path/to/HDIC \
    --krm /path/to/krm \
    --tshet-uinh /path/to/tshet-uinh-data \
    --qingque /path/to/qingque-data/2ca2e417 \
    --shuowen /path/to/说文解字.csv \
    --kanripo /path/to/kanripo-kr1j \
    --glyph-atlas-packs /path/to/glyph-atlas-work \
    --out data/dictionary-graph.json \
    --char-shards app/public/data/q
"""

from __future__ import annotations

import argparse
import csv
import gzip
import io
import json
import math
import os
import re
import sqlite3
import statistics
from collections import Counter, defaultdict
from dataclasses import dataclass
from pathlib import Path

BOOK_BRACKET_RE = re.compile(r"《([^《》]{1,18})》")

# Map raw cited book names found in classical glosses to canonical book IDs.
# Only include clear, unambiguous lexicographical and classical works so counts stay high-precision.
CITED_TITLE_TO_ID: dict[str, str] = {
    "說文": "shuowen",
    "説文": "shuowen",
    "说文": "shuowen",
    "說文解字": "shuowen",
    "説文解字": "shuowen",
    "爾雅": "erya",
    "尔雅": "erya",
    "尓雅": "erya",
    "方言": "fangyan",
    "釋名": "shiming",
    "释名": "shiming",
    "廣雅": "guangya",
    "广雅": "guangya",
    "博雅": "guangya",
    "蒼頡篇": "cangjiepian",
    "倉頡篇": "cangjiepian",
    "苍颉篇": "cangjiepian",
    "三蒼": "sancang",
    "三倉": "sancang",
    "三仓": "sancang",
    "埤蒼": "picang",
    "埤倉": "picang",
    "埤仓": "picang",
    "聲類": "shenglei",
    "声类": "shenglei",
    "字林": "zilin",
    "字書": "zishu",
    "字书": "zishu",
    "玉篇": "yupian-tradition",
    "切韻": "qieyun",
    "切韵": "qieyun",
    "唐韻": "tangyun",
    "唐韵": "tangyun",
    "廣韻": "guangyun",
    "广韵": "guangyun",
    "韻": "guangyun",
    "集韻": "jiyun",
    "集韵": "jiyun",
    "類篇": "leipian",
    "类篇": "leipian",
    "干祿字書": "ganlu",
    "干禄字書": "ganlu",
    "龍龕": "longkan",
    "龙龛": "longkan",
    "龍龕手鏡": "longkan",
    "龍龕手鑑": "longkan",
    "和名抄": "wamyo",
    "倭名抄": "wamyo",
    "和名類聚抄": "wamyo",
    "倭名類聚抄": "wamyo",
    "五音集韻": "wuyin-jixun",
    "五音篇海": "wuyin-pianhai",
    "四聲篇海": "wuyin-pianhai",
    "篇海": "wuyin-pianhai",
    "韻會": "yunhui",
    "韻㑹": "yunhui",
    "古今韻會": "yunhui",
    "古今韻㑹": "yunhui",
    "古今韻會舉要": "yunhui",
    "洪武正韻": "hongwu-zhengyun",
    "正韻": "hongwu-zhengyun",
    "海篇": "haipian-tradition",
    "篇海類編": "hp-pianhai-leibian",
    "字彙補": "zihuibu",
    "字彚補": "zihuibu",
    "字彙𥙷": "zihuibu",
    "字彚𥙷": "zihuibu",
    "字彙": "zihui",
    "字彚": "zihui",
    "正字通": "zhengzitong",
}

UNPUNCT_TERMS = sorted(
    [k for k in CITED_TITLE_TO_ID if len(k) >= 2],
    key=len,
    reverse=True,
)
def _term_pattern(term: str) -> str:
    esc = re.escape(term)
    # Exclude fanqie boundaries (XX切 + 韻會/韻補/韻略) and Song/Yuan rhyme tables (切韻圖/切韻指掌圖).
    if term in ("切韻", "切韵"):
        return rf"{esc}(?![會㑹会補补𥙷圖图指畧略])"
    return esc

UNPUNCT_RE = re.compile("|".join(_term_pattern(k) for k in UNPUNCT_TERMS))
EXPLICIT_UNPUNCT_RE = re.compile(f"({'|'.join(_term_pattern(k) for k in UNPUNCT_TERMS)})[：:曰云]")

SOURCES = [
    {
        "id": "hdic",
        "title": "HDIC: Integrated Database of Hanzi Dictionaries in Early Japan",
        "author": "Shōju Ikeda / HDIC Project",
        "licence": "CC-BY-SA-4.0",
        "url": "https://github.com/shikeda/HDIC",
        "note": "Text editions of YYP (原本玉篇), KTB (篆隷万象名義), TSJ (新撰字鏡), and SYP (宋本玉篇), with cross-dictionary SYID alignments.",
    },
    {
        "id": "krm",
        "title": "KRM: Database of the Kanchi-in Manuscript of Ruiju Myōgishō (v1.2.24)",
        "author": "Shōju Ikeda / HDIC Project",
        "licence": "CC-BY-SA-4.0",
        "url": "https://github.com/shikeda/krm",
        "note": "krm_main.tsv definitions for Kanchi-inbon Ruiju Myōgishō.",
    },
    {
        "id": "tshet-uinh",
        "title": "tshet-uinh-data (切韻音系資料)",
        "author": "nk2028",
        "licence": "CC0-1.0",
        "url": "https://github.com/nk2028/tshet-uinh-data",
        "note": "廣韻.csv (Zecuntang edition) and 王三.csv (Kanmiu Buque Qieyun, Wang III).",
    },
    {
        "id": "suzukish-qieyun",
        "title": "切韻諸本輯覽 (Comprehensive Parallel Presentation of Various Qieyun Fragments and Editions)",
        "author": "鈴木慎吾 (Shingo Suzuki)",
        "url": "https://suzukish.sakura.ne.jp/search/qieyun/index.php",
        "note": "Parallel edition database aligning surviving Dunhuang and transmitted Qieyun witnesses (including S.2683 切一, S.2055 切二, S.2071 切三, P.2011 王一, 故宮藏王二, 故宮藏王三, 蔣斧舊藏唐韻殘卷, and 澤存堂本廣韻) by xiaoyun.",
    },
    {
        "id": "qingque",
        "title": "青雀古籍 古辞书综合 (qingque-data)",
        "author": "YingdaZhao",
        "licence": "CC-BY-SA-4.0",
        "url": "https://github.com/yingdazhao/qingque-data",
        "note": "Punctuated transcriptions of 說文解字 (Shi Xiejie edition), 龍龕手鏡 (Song print), and 新修玉篇 (Jin print; upstream marks the latter two as rough-proofed 粗校).",
    },
    {
        "id": "kanripo",
        "title": "Kanseki Repository (Kanripo / 漢籍リポジトリ KR1j)",
        "author": "Christian Wittern / Kanripo",
        "licence": "CC-BY-SA-4.0",
        "url": "https://github.com/kanripo",
        "note": "Wenyuange Siku Quanshu plain-text editions of 集韻 (KR1j0057), 類篇 (KR1j0029), 五音集韻 (KR1j0064), 古今韻會舉要 (KR1j0065), 洪武正韻 (KR1j0068), and 御定康熙字典 (KR1j0048).",
    },
    {
        "id": "guangya-biao",
        "title": "《廣雅》表",
        "author": "張揖",
        "year": 232,
        "url": "https://zh.wikisource.org/wiki/%E5%BB%A3%E9%9B%85_(%E5%9B%9B%E5%BA%AB%E5%85%A8%E6%9B%B8%E6%9C%AC)/%E8%A1%A8",
        "note": "魏博士張揖進《廣雅》表（文淵閣《欽定四庫全書》本）：「竊以所識擇撢羣藝，文同義異，音轉失讀，八方殊語，庶物易名，不在《爾雅》者，詳錄品覈，以著于篇，凡萬八千一百五十文，分為上中下。」",
    },
    {
        "id": "weishu-jiangshi",
        "title": "《魏書》〈江式傳〉（論書表）",
        "author": "魏收（載江式514表）",
        "year": 554,
        "url": "https://zh.wikisource.org/wiki/%E9%AD%8F%E6%9B%B8/%E5%8D%B791",
        "note": "北齊魏收撰（554），載北魏延昌三年（514）江式論書表：「晉世義陽王典祠令任城呂忱表上《字林》六卷，尋其況趣，附託許慎《說文》……忱弟靜別放故左校令李登《聲類》之法，作《韻集》五卷，宮商角徵羽各為一篇。」",
    },
    {
        "id": "shiwen-xulu",
        "title": "《經典釋文》卷一〈序錄〉",
        "author": "陸德明",
        "year": 583,
        "url": "https://zh.wikisource.org/wiki/%E7%B6%93%E5%85%B8%E9%87%8B%E6%96%87_(%E5%9B%9B%E5%BA%AB%E5%85%A8%E6%9B%B8%E6%9C%AC)/%E5%8D%B701",
        "note": "南朝陳至德元年（583，癸卯）陸德明序錄（文淵閣《欽定四庫全書》本）：自序云「研精六籍，采摭九流，搜訪異同，校之《蒼》《雅》」；〈條例〉舉「孫炎始為反語，魏朝以降漸繁……如徐仙民反易為神石，郭景純反餤為羽鹽，劉昌宗用承音乘，許叔重讀皿為猛」並「兼采《說文》《字詁》」；〈注解傳述人〉詳列漢魏六朝諸經「作音人」，包括孫炎、郭璞、李軌、徐邈、劉昌宗、沈重、戚袞、施乾、謝嶠、顧野王等前代音義書。",
    },
    {
        "id": "shiwen-zhouli",
        "title": "《經典釋文》卷八〈周禮音義上〉",
        "author": "陸德明",
        "year": 583,
        "url": "https://zh.wikisource.org/wiki/%E7%B6%93%E5%85%B8%E9%87%8B%E6%96%87_(%E5%9B%9B%E5%BA%AB%E5%85%A8%E6%9B%B8%E6%9C%AC)/%E5%8D%B708/2",
        "note": "南朝陳至德元年（583）陸德明撰（文淵閣《欽定四庫全書》本）：卷一〈序錄〉未將東漢大司農鄭眾（卒於建初八年，83）列入〈三禮作音人〉，僅於〈周禮〉載鄭興父子「並作《周禮解詁》」，然卷八・九〈周禮音義〉正文屢與鄭音、徐音、劉音並列直引「司農音」，如卷八〈春官·司尊彝〉「獻酌：素何反，司農音儀」（本鄭司農云「獻讀為儀」）、〈春官·司几筵〉「紛純：章允反，劉之閏反，司農音均」等。",
    },
    {
        "id": "qieyun-xu",
        "title": "《切韻》序",
        "author": "陸法言",
        "year": 601,
        "url": "https://zh.wikisource.org/wiki/%E5%85%A8%E9%9A%8B%E6%96%87/%E5%8D%B7%E4%BA%8C%E5%8D%81%E4%B8%83",
        "note": "隋仁壽元年（601）陸法言序（據《全隋文》卷二十七，出宋本《廣韻》）：「呂靜《韻集》、夏侯該《韻略》……各有乖互……遂取諸家音韻，古今字書，以前所記者，定之為《切韻》五卷。」",
    },
    {
        "id": "suishu-jingjizhi",
        "title": "《隋書》〈經籍志一〉（小學）",
        "author": "魏徵・長孫無忌等",
        "year": 656,
        "url": "https://zh.wikisource.org/wiki/%E9%9A%8B%E6%9B%B8/%E5%8D%B732",
        "note": "唐顯慶元年（656）成書，《經籍志》小學類載：「《三蒼》三卷，郭璞注。秦相李斯作《蒼頡篇》，漢揚雄作《訓纂篇》，後漢郎中賈魴作《滂喜篇》，故曰《三蒼》。」",
    },
    {
        "id": "tangyun-xu",
        "title": "《唐韻》序",
        "author": "孫愐",
        "year": 751,
        "url": "https://zh.wikisource.org/wiki/%E5%94%90%E9%9F%BB%E5%BA%8F",
        "note": "唐天寶十載（751）孫愐序（據《全唐文》卷三百六十五）：「惟陸生《切韻》，盛行於世……敢補遺闕，兼習諸書，具為訓解……添彼數家，勒成一書，名曰《唐韻》。」",
    },
    {
        "id": "wujing-wenzi-xu",
        "title": "《五經文字》序例",
        "author": "張參",
        "year": 776,
        "url": "https://zh.wikisource.org/wiki/%E4%BA%94%E7%B6%93%E6%96%87%E5%AD%97_(%E5%9B%9B%E5%BA%AB%E5%85%A8%E6%9B%B8%E6%9C%AC)/%E4%BA%94%E7%B6%93%E6%96%87%E5%AD%97%E5%BA%8F%E4%BE%8B",
        "note": "唐大歷十一年（776）國子司業張參序例（文淵閣《欽定四庫全書》本）：述《說文》《石經》《字林》之學與陸氏《釋文》，「乃命孝廉生顏傳經收集疑文互體，受法師儒以為定例，凡一百六十部三千二百三十五字，分為三卷」。",
    },
    {
        "id": "tang-huiyao-77",
        "title": "《唐會要》卷七十七（論經義・新加九經字樣）",
        "author": "王溥",
        "year": 961,
        "url": "https://zh.wikisource.org/wiki/%E5%94%90%E6%9C%83%E8%A6%81/%E5%8D%B7077",
        "note": "宋建隆二年（961）王溥撰，載唐開成二年（837）八月敕覆定石經字體翰林待詔唐玄度（避諱作元度）狀：「令所詳覆，多依司業張參《五經字》為准……纂錄為《新加九經字樣》一卷。」",
    },
    {
        "id": "huilin-yinyi-xu",
        "title": "《一切經音義》景審序（大正藏 T54n2128）",
        "author": "景審",
        "year": 807,
        "url": "https://cbetaonline.dila.edu.tw/zh/T54n2128_p0311b11",
        "note": "唐試太常寺奉禮郎景審〈一切經音義序〉（CBETA 《大正新脩大藏經》T54n2128）：述國初沙門玄應撰《一切經音義》二十五卷，慧琳自建中末至元和二年（807）撰成一百卷（元和十二年絕筆），「舊兩家音義合而次之，標名為異〔兩家謂玄應、慧苑等〕」，並以「玉篇、說文、字林、字統、古今正字、文字典說、開元文字音義」七家字書釋誼。",
    },
    {
        "id": "song-gaosengzhuan-5",
        "title": "《宋高僧傳》卷五〈唐京師西明寺慧琳傳〉",
        "author": "贊寧",
        "year": 988,
        "url": "https://zh.wikisource.org/wiki/%E5%AE%8B%E9%AB%98%E5%83%A7%E5%82%B3/%E5%8D%B705",
        "note": "宋端拱元年（988）贊寧撰：「引用《字林》、《字統》、《聲類》、《三蒼》、《切韻》、《玉篇》、諸經雜史，參合佛意，詳察是非，撰成《大藏音義》一百卷。」",
    },
    {
        "id": "xilin-yinyi-xu",
        "title": "《續一切經音義》自序（大正藏 T54n2129）",
        "author": "釋希麟",
        "year": 987,
        "url": "https://cbetaonline.dila.edu.tw/zh/T54n2129_p0934a04",
        "note": "遼統和五年（約987）燕京崇仁寺沙門希麟自序（CBETA 《大正新脩大藏經》T54n2129）：述唐初玄應撰二十五卷、慧琳撰一百卷依《開元釋教錄》，「自開元錄後，相繼翻傳經論及拾遺律傳等……總二百六十六卷，二十五帙，前音未載，今續者是也」。",
    },
    {
        "id": "fengshi-wenjianji",
        "title": "《封氏聞見記》卷二〈文字〉",
        "author": "封演",
        "year": 800,
        "url": "https://zh.wikisource.org/wiki/%E5%B0%81%E6%B0%8F%E8%81%9E%E8%A6%8B%E8%A8%98/%E5%8D%B7%E4%BA%8C",
        "note": "唐貞元年間（約800）封演撰：「晉有呂忱，更按羣典搜求異字，復撰《字林》七卷，亦五百四十部，凡一萬二千八百二十四字，諸部皆依《說文》，《說文》所無者，是忱所益。」",
    },
    {
        "id": "syp-xu",
        "title": "《大廣益會玉篇》卷首題記・大中祥符六年牒",
        "author": "陳彭年・吳銳・丘雍等",
        "year": 1013,
        "url": "https://zh.wikisource.org/wiki/%E5%A4%A7%E5%BB%A3%E7%9B%8A%E6%9C%83%E7%8E%89%E7%AF%87_(%E5%9B%9B%E9%83%A8%E5%8F%A2%E5%88%8A%E6%9C%AC)/%E5%BA%8F",
        "note": "《四部叢刊》影元刊本《大廣益會玉篇》卷首載梁大同九年（543）顧野王撰本、唐上元元年歲次甲戌（674）孫強增加字，以及北宋大中祥符六年（1013）陳彭年等奉敕重修賜名《大廣益會玉篇》之牒文。",
    },
    {
        "id": "wuyin-pianhai-xu",
        "title": "《改併五音類聚四聲篇》泰和八年序・明頭號樣",
        "author": "韓道昇",
        "year": 1208,
        "url": "https://commons.wikimedia.org/wiki/File:NCL-01091_%E6%94%B9%E4%BD%B5%E4%BA%94%E9%9F%B3%E9%A1%9E%E8%81%9A%E5%9B%9B%E8%81%B2%E7%AF%87.pdf",
        "note": "金泰和八年（1208）韓道昇《重編改併五音篇序》及《五音改併增添明頭號樣》（臺北國家圖書館藏明成化重刊本）。述梁顧野王《玉篇》、唐孫強增字、金甲辰（1124）洨陽王公與秘詳（《大定甲申序》作祕祥）等排廣為《篇海》、明昌丙辰（1196）韓孝彥改《玉篇》歸於五音、泰和戊辰（1208）韓道昭改併成四百四十四部並增俗字背篇及《搜真玉鏡》等一萬二千三百四十五言，明頭號樣標列《玉篇》《餘文》《奚韻》《類篇》《龍龕》等來源。",
    },
    {
        "id": "liang-2004",
        "title": "從《類玉篇海》到《四聲篇海》——我國字典編纂史上的一個轉折點",
        "author": "梁春勝",
        "year": 2004,
        "url": "https://openalex.org/W2262738803",
        "note": "中國典籍與文化 2004(2): 21–26. Traces the Jin-dynasty lineage from Wang Tai and Mi Xiang's (祕祥) Zengguang Leiyu Pianhai (revised Dading 4 / 1164) to Xing Zhun's Xinxiu Yupian (Dading 28 / 1188), Han Xiaoyan's Wuyin Pian (1196), and Han Daozhao's Wuyin Pianhai (1208).",
    },
    {
        "id": "wei-2011",
        "title": "《新修絫音引證羣籍玉篇》之《玉篇》藍本考",
        "author": "魏現軍",
        "year": 2011,
        "url": "https://openalex.org/W1029968707",
        "note": "暨南學報（哲學社會科學版）33(3) (2011): 160–166. Demonstrates that the 22,872-character Yupian base transmitted through Wang Tai's Leiyu Pianhai into Xing Zhun's Xinxiu Yupian (1188) is Tang Sun Qiang's Shangyuan 1 (674) expanded Yupian rather than the Song Daguang Yihui Yupian.",
    },
    {
        "id": "siku-guangya",
        "title": "《欽定四庫全書》〈廣雅〉提要",
        "author": "紀昀等",
        "year": 1781,
        "url": "https://zh.wikisource.org/wiki/%E5%BB%A3%E9%9B%85_(%E5%9B%9B%E5%BA%AB%E5%85%A8%E6%9B%B8%E6%9C%AC)/%E6%8F%90%E8%A6%81",
        "note": "文淵閣《欽定四庫全書》乾隆四十六年（1781）提要：「其書因《爾雅》舊目，博采諸儒箋註及《三蒼》《說文》諸書以增廣之，於雄《方言》亦備載無遺。」",
    },
    {
        "id": "siku-yugong-zhinan",
        "title": "《欽定四庫全書》〈禹貢指南〉提要",
        "author": "紀昀等",
        "year": 1778,
        "url": "https://zh.wikisource.org/wiki/%E7%A6%B9%E8%B2%A2%E6%8C%87%E5%8D%97_(%E5%9B%9B%E5%BA%AB%E5%85%A8%E6%9B%B8%E6%9C%AC)/%E6%8F%90%E8%A6%81",
        "note": "文淵閣《欽定四庫全書》乾隆四十三年（1778）提要：「世傳其〔毛晃〕增註《禮部韻略》于紹興三十二年〔1162〕表進，自著曰衢州免解進士。」",
    },
    {
        "id": "siku-wuyin-jixun",
        "title": "《欽定四庫全書》〈五音集韻〉提要",
        "author": "紀昀等",
        "year": 1780,
        "url": "https://zh.wikisource.org/wiki/%E4%BA%94%E9%9F%B3%E9%9B%86%E9%9F%BB_(%E5%9B%9B%E5%BA%AB%E5%85%A8%E6%9B%B8%E6%9C%AC)/%E6%8F%90%E8%A6%81",
        "note": "文淵閣《欽定四庫全書》乾隆四十五年（1780）提要：「所收之字大抵以《廣韻》為藍本，而增入之字則以《集韻》為藍本……改二百六韻為百六十」；並述《廣韻》獨用同用之注「下迄宋景祐四年〔1037〕功令之所遵用……及《禮部韻略》頒行，始因賈昌朝請改併韻窄十有三處」。",
    },
    {
        "id": "siku-zengyun",
        "title": "《欽定四庫全書》〈增修互註禮部韻略〉提要",
        "author": "紀昀等",
        "year": 1779,
        "url": "https://zh.wikisource.org/wiki/%E5%A2%9E%E4%BF%AE%E4%BA%92%E8%A8%BB%E7%A6%AE%E9%83%A8%E9%9F%BB%E7%95%A5_(%E5%9B%9B%E5%BA%AB%E5%85%A8%E6%9B%B8%E6%9C%AC)/%E6%8F%90%E8%A6%81",
        "note": "文淵閣《欽定四庫全書》乾隆四十四年（1779）提要：「宋衢州免解進士毛晃增注，其子居正校勘重增，諸家所稱《增韻》即此書也……是書因丁度《禮部韻略》收字太狹……每字疊收重文用《集韻》之例，每字別出重音用《廣韻》之例。」",
    },
    {
        "id": "siku-yunhui",
        "title": "《欽定四庫全書》〈古今韻會舉要〉提要",
        "author": "紀昀等",
        "year": 1781,
        "url": "https://zh.wikisource.org/wiki/%E5%8F%A4%E4%BB%8A%E9%9F%BB%E6%9C%83%E8%88%89%E8%A6%81_(%E5%9B%9B%E5%BA%AB%E5%85%A8%E6%9B%B8%E6%9C%AC)/%E6%8F%90%E8%A6%81",
        "note": "文淵閣《欽定四庫全書》乾隆四十六年（1781）提要：「此書以《禮部韻略》為主，而佐以毛晃、劉淵所增併……忠此書字紐遵韓氏法〔《五音集韻》〕，部分從劉氏例，兼二家所變而用之。」",
    },
    {
        "id": "siku-hongwu-zhengyun",
        "title": "《欽定四庫全書》〈洪武正韻〉提要",
        "author": "紀昀等",
        "year": 1781,
        "url": "https://zh.wikisource.org/wiki/%E6%B4%AA%E6%AD%A6%E6%AD%A3%E9%9F%BB_(%E5%9B%9B%E5%BA%AB%E5%85%A8%E6%9B%B8%E6%9C%AC)/%E6%8F%90%E8%A6%81",
        "note": "文淵閣《欽定四庫全書》乾隆四十六年（1781）提要：「書成於洪武八年〔1375〕……併為七十有六，其注釋一以毛晃《增韻》為藁本，而稍以他書損益之。」",
    },
    {
        "id": "yunlue-yitong-xu",
        "title": "《韻略易通》自序・凡例",
        "author": "蘭茂",
        "year": 1442,
        "url": "https://zh.wikisource.org/wiki/%E9%9F%BB%E7%95%A7%E6%98%93%E9%80%9A",
        "note": "明正統七年（1442）蘭茂（蘭廷秀）自序及凡例：述《玉篇》《廣韻》簡帙浩繁，「此篇只以應用便俗字樣收入……以《早梅詩》一首，凡二十字為字母，標題于上」，分二十聲母、二十韻部。",
    },
    {
        "id": "lu-zhiwei-1947",
        "title": "記畢拱辰《韻略匯通》",
        "author": "陸志韋",
        "year": 1947,
        "url": "https://zh.wikipedia.org/wiki/%E9%9F%BB%E7%95%A5%E5%8C%AF%E9%80%9A",
        "note": "《燕京學報》第33期（1947），後收入《陸志韋近代漢語音韻論集》（商務印書館）。考明崇禎十五年（1642）畢拱辰《韻略匯通》以蘭茂《韻略易通》為底本增刪修訂，沿用《早梅詩》二十聲母並歸併二十韻為十六韻部。",
    },
    {
        "id": "qingshigao-481",
        "title": "《清史稿》卷四百八十一〈儒林二〉（段玉裁・邵晉涵・王念孫・桂馥・朱駿聲）",
        "author": "趙爾巽・繆荃孫等",
        "year": 1928,
        "url": "https://zh.wikisource.org/wiki/%E6%B8%85%E5%8F%B2%E7%A8%BF/%E5%8D%B7481",
        "note": "載段玉裁《說文解字注》三十卷、邵晉涵《爾雅正義》二十卷、王念孫《廣雅疏證》、桂馥《說文義證》五十卷、朱駿聲《說文通訓定聲》。",
    },
    {
        "id": "qingshigao-482",
        "title": "《清史稿》卷四百八十二〈儒林三〉（郝懿行・王筠）",
        "author": "趙爾巽・繆荃孫等",
        "year": 1928,
        "url": "https://zh.wikisource.org/wiki/%E6%B8%85%E5%8F%B2%E7%A8%BF/%E5%8D%B7482",
        "note": "載郝懿行著《爾雅義疏》十九卷以補邵晉涵《爾雅正義》聲音訓詁之原；並載王筠「採桂、段諸家之說，著《說文句讀》三十卷」。",
    },
    {
        "id": "siku-zongmu-42",
        "title": "《欽定四庫全書總目》卷四十二（韻書之屬：切韻指掌圖・四聲等子・經史正音切韻指南）",
        "author": "永瑢・紀昀等",
        "year": 1782,
        "url": "https://zh.wikisource.org/wiki/%E6%AC%BD%E5%AE%9A%E5%9B%9B%E5%BA%AB%E5%85%A8%E6%9B%B8%E7%B8%BD%E7%9B%AE_(%E6%B5%99%E6%9C%AC)/%E5%8D%B7042",
        "note": "考《切韻指掌圖》「因《集韻》而成是圖」（元邵光祖《檢例》並據《廣韻》補定）；辨《四聲等子》與《經史正音切韻指南》同為內外十六攝圖並引元後至元丙子（1336）熊澤民序，述劉鑑《指南》承《四聲等子》而作。",
    },
    {
        "id": "siku-zongmu-41",
        "title": "《欽定四庫全書總目》卷四十一（字書之屬：說文二徐本・干祿字書・汗簡・復古編）",
        "author": "永瑢・紀昀等",
        "year": 1782,
        "url": "https://zh.wikisource.org/wiki/%E6%AC%BD%E5%AE%9A%E5%9B%9B%E5%BA%AB%E5%85%A8%E6%9B%B8%E7%B8%BD%E7%9B%AE_(%E6%B5%99%E6%9C%AC)/%E5%8D%B7041",
        "note": "記南唐徐鍇《說文繫傳》四十卷（小徐本）及宋雍熙三年（986）徐鉉等奉敕校定《說文解字》三十卷（大徐本，「音切則一以孫愐《唐韻》為定」）；並載顏元孫《干祿字書》、郭忠恕《汗簡》、張有《復古編》。",
    },
    {
        "id": "qunjing-yinbian-xu",
        "title": "《羣經音辨》寶元二年牒文・賈昌朝序",
        "author": "賈昌朝・丁度等",
        "year": 1039,
        "url": "https://zh.wikisource.org/wiki/%E7%BE%A3%E7%B6%93%E9%9F%B3%E8%BE%A8_(%E5%9B%9B%E9%83%A8%E5%8F%A2%E5%88%8A%E6%9C%AC)/%E5%BA%8F",
        "note": "《四部叢刊》本卷首載宋寶元二年（1039）中書門下牒：「翰林學士丁度等劄子奏：昨刊修《集韻》，曾奏取賈昌朝所撰《羣經音辨》七卷，參酌修入」；賈昌朝序明言「惟唐陸德明《經典釋文》備載諸家音訓……既《釋文》具載，今悉取焉；凡字之首音雖顯而經傳不載者，則依《說文》」。",
    },
    {
        "id": "riben-fangshuzhi-4",
        "title": "《日本訪書志》卷四〈韻鏡〉",
        "author": "楊守敬",
        "year": 1901,
        "url": "https://zh.wikisource.org/wiki/%E6%97%A5%E6%9C%AC%E8%A8%AA%E6%9B%B8%E5%BF%97/%E5%8D%B7%E5%9B%9B",
        "note": "考宋紹興辛巳（1161）張麟之序刊《指微韻鏡》（慶元丁巳 1197、嘉泰三年 1203 重刊，經日本享祿・永祿刻本傳世並入《古逸叢書》），指其「蓋即鄭夾漈《七音序略》所云《七音韻鑒》者也」，以四十三轉圖表統攝《廣韻》四聲四等音系。",
    },
    {
        "id": "nakada-kita-1966",
        "title": "倭玉篇 研究並びに索引",
        "author": "中田祝夫・北恭昭",
        "year": 1966,
        "url": "https://ja.wikipedia.org/wiki/%E5%80%AD%E7%8E%89%E7%AF%87",
        "note": "風間書房 (1966). Traces the Muromachi–Edo Wagokuhen (倭玉篇 / 和玉篇 / 新刊倭玉篇) radical-dictionary tradition (earliest dated MS Chōkyō 3 / 1489; Keichō 1605/1610/1613 and Kan'ei woodblock prints), grounded chiefly on Song Daguang Yihui Yupian with kun-readings and headwords drawn from Shinsen Jikyō, Ruiju Myōgishō, and Longkan Shoujing.",
    },
    {
        "id": "oiwamoto-2004",
        "title": "明代海篇類字書知見録 (A Preliminary Bibliography of Hai-pian Type Dictionary Published in Ming Dynasty)",
        "author": "大岩本幸次 (Kōji Ōiwamoto)",
        "year": 2004,
        "url": "https://tohoku.repo.nii.ac.jp/records/2282",
        "note": "東北大学中国語学文学論集 9 (2004): 101–136. Classifies extant Ming Haipian-type dictionaries into four families: 直音系, 篇海系, 心鏡系, and 字海系.",
    },
    {
        "id": "zihui-fanli",
        "title": "《字彙》凡例",
        "author": "梅膺祚",
        "year": 1615,
        "url": "https://zh.wikisource.org/wiki/%E5%AD%97%E5%BD%99",
        "note": "凡例一：「字宗《正韻》，已得其概，而增以《說文》，參以《韻會》，皆本經史通俗用者。若《篇海》所輯怪僻之字，悉芟不錄。」",
    },
    {
        "id": "wu-zheng-2016",
        "title": "再論《字彙》音切的來源",
        "author": "吳萍・鄭賢章",
        "year": 2016,
        "url": "https://openalex.org/W2472035072",
        "note": "中南大學學報（社會科學版）22(1) (2016): 254–258. Demonstrates that Zihui's fanqie and direct-sound readings derive primarily from Hongwu Zhengyun, with non-Zhengyun characters supplied chiefly from Chongkan Xiangjiao Pianhai (plus Xuancheng dialect readings); textual influence is likewise corroborated in 周艷紅 (2016).",
    },
    {
        "id": "hongwu-huibian-xu",
        "title": "《洪武正韻彙編》序・凡例・目錄",
        "author": "何湛之・周家棟",
        "year": 1602,
        "url": "https://commons.wikimedia.org/wiki/File:Harvard_drs_15865144_%E6%B4%AA%E6%AD%A6%E6%AD%A3%E9%9F%BB%E5%BD%99%E7%B7%A8_v.1.pdf",
        "note": "明萬曆三十年（1602）刊本（哈佛燕京圖書館藏）。何湛之序云：「有《玉鍵》因形分韻，猝索稱便已，又有《彙編》分部釋文……」周家棟《凡例》云：「是編部本《玉鍵》，而直以其數匯之。」全書240部（含末尾雜部），分部及部內收字皆依筆畫數排列。",
    },
    {
        "id": "oi-2024",
        "title": "字彙の部首引き・検字法の“以前”と“周囲” (Before and Around Zihui's Radical/Character Indexing Methods)",
        "author": "大居司 (Tsukasa Oi)",
        "year": 2024,
        "url": "https://a4lg.com/downloads/archives/2025/0805/jsccc-jzml2024-paper-a5-for-web-20250805.pdf",
        "note": "日本漢字學會報 6 (2024): 1–17. Reviews Hongwu Zhengyun Yujian (1574 preface; non-stroke-ordered radical table beginning with 水部) and Hongwu Zhengyun Huibian (1602; 240 radicals including 雜部, ordered by stroke count), and notes that Huibian's dual stroke-count ordering precedes Zihui (1615) without proving direct transmission.",
    },
    {
        "id": "kangxi-fanli",
        "title": "《康熙字典》凡例",
        "author": "張玉書・陳廷敬等",
        "year": 1716,
        "url": "https://zh.wikisource.org/wiki/%E5%BA%B7%E7%86%99%E5%AD%97%E5%85%B8",
        "note": "Explicitly states compilation from 說文, 玉篇, 廣韻, 集韻, 韻會, 洪武正韻, 字彙, 正字通, and 字彙補.",
    },
    {
        "id": "hydzd-fanli",
        "title": "《漢語大字典》凡例・引用書目",
        "author": "漢語大字典編輯委員會",
        "year": 1990,
        "url": "https://zh.wikipedia.org/wiki/%E6%B1%89%E8%AF%AD%E5%A4%A7%E5%AD%97%E5%85%B8",
        "note": "Major historical dictionary systematically citing 說文解字, 玉篇, 廣韻, 集韻, 類篇, 龍龕手鑑, 四聲篇海, 字彙, 正字通, 字彙補, and 康熙字典.",
    },
    {
        "id": "ziguan-fanli",
        "title": "《字貫》凡例・書目考述",
        "author": "王錫侯",
        "year": 1775,
        "url": "https://zh.wikipedia.org/wiki/%E5%AD%97%E8%B4%AF",
        "note": "清乾隆四十年（1775）王錫侯編刊四十卷，感《康熙字典》收字繁富而難於貫通，依天文、地理、人事、物類四大類重編；乾隆四十二年（1777）以凡例直書廟諱興文字獄遭禁燬，日本翻刻本傳世。",
    },
    {
        "id": "jingji-zuangu-fanli",
        "title": "《經籍簒詁》序・凡例",
        "author": "阮元等",
        "year": 1798,
        "url": "https://zh.wikipedia.org/wiki/%E7%B6%93%E7%B1%8D%E7%B0%92%E8%A9%81",
        "note": "清嘉慶三年（1798）阮元督學浙江時主編、臧庸等總纂，一百零六卷依平水韻分部，專輯唐以前經傳子史及《爾雅》《方言》《說文》《釋名》《廣雅》《經典釋文》《一切經音義》諸書古訓。",
    },
    {
        "id": "shuowen-gulin-xu",
        "title": "《說文解字詁林》序・引用書目",
        "author": "丁福保",
        "year": 1928,
        "url": "https://zh.wikipedia.org/wiki/%E8%AA%AA%E6%96%87%E8%A7%A3%E5%AD%97%E8%A9%81%E6%9E%97",
        "note": "上海醫學書局民國十七年（1928）出版，丁福保彙集歷代《說文》校注一百八十二家，全文剪貼大徐本、小徐本與段玉裁、桂馥、朱駿聲、王筠等清代四大家注釋於每字之下。",
    },
    {
        "id": "ciyuan-cihai-bib",
        "title": "《辭源》・《辭海》編纂說明與書目考述",
        "author": "陸爾奎・舒新城等",
        "year": 1936,
        "url": "https://zh.wikipedia.org/wiki/%E8%BE%AD%E6%B5%B7",
        "note": "商務印書館民國四年（1915）陸爾奎等主編《辭源》以《康熙字典》部首收單字與古今語詞；中華書局民國二十五年（1936）舒新城等主編《辭海》，繼承《中華大字典》單字體例並參照《辭源》《康熙字典》綜收語詞與百科條目。",
    },
    {
        "id": "zhonghua-dazidian-bib",
        "title": "《中華大字典》凡例・書目考述",
        "author": "陸費逵・歐陽溥存等",
        "year": 1915,
        "url": "https://zh.wikipedia.org/wiki/%E4%B8%AD%E8%8F%AF%E5%A4%A7%E5%AD%97%E5%85%B8",
        "note": "上海中華書局民國四年（1915）初版，收單字約四萬八千餘字，沿用《康熙字典》二百一十四部首並訂正《康熙字典》訛誤二千餘條，音切兼取《集韻》反切與直音。",
    },
    {
        "id": "daikanwa-bib",
        "title": "《大漢和辞典》・《中文大辭典》書目考述",
        "author": "諸橋轍次・林尹・高明等",
        "year": 1955,
        "url": "https://ja.wikipedia.org/wiki/%E5%A4%A7%E6%BC%A2%E5%92%8C%E8%BE%9E%E5%85%B8",
        "note": "大修館書店（1955–1960）刊行諸橋轍次《大漢和辞典》，依《康熙字典》二百一十四部首收親字約五萬字並引《說文解字》等古今字書；臺北中國文化研究所（1962–1968）《中文大辭典》即參考《大漢和辞典》與《康熙字典》編纂。",
    },
    {
        "id": "joseon-lexica-bib",
        "title": "朝鮮王朝韻書與玉篇系書目考述（東國正韻・韻會玉篇・奎章全韻・全韻玉篇）",
        "author": "韓國民族文化大百科事典",
        "year": 1796,
        "url": "https://encykorea.aks.ac.kr/Article/E0016278",
        "note": "朝鮮世宗三十年（1448）申叔舟等奉命參照《洪武正韻》《古今韻會舉要》頒行《東國正韻》；中宗三十一年（1536）崔世珍據《古今韻會舉要》編《韻會玉篇》為部首檢字索引；正祖二十年（1796）奎章閣奉敕編刊《奎章全韻》及其二百一十四部首配套字典《全韻玉篇》。",
    },
    {
        "id": "jiaguwen-zidian-fanli",
        "title": "《甲骨文字典》序言・凡例",
        "author": "徐中舒",
        "year": 1989,
        "url": "https://zh.wikipedia.org/wiki/%E7%94%B2%E9%AA%A8%E6%96%87%E5%AD%97%E5%85%B8",
        "note": "四川辭書出版社（1989）徐中舒主編（常正光・伍仕謙副主編，四川大學歷史系自1979年10月起歷時八年三個月完稿）。凡例明言「各字均按《說文解字》分部別居，並冠《說文》篆文於每字之首」「所引《說文》內容……引書以大徐本為主，但段注本有顯著可取者則據段注本」，序言述借鑑孫海波《甲骨文編》與李孝定《甲骨文字集釋》並按五期斷代法分期著錄。",
    },
    {
        "id": "kokuji-jiten-bib",
        "title": "《國字の字典》凡例・參考文獻",
        "author": "菅原義三・飛田良文",
        "year": 1990,
        "url": "https://ja.wikipedia.org/wiki/%E5%9B%BD%E5%AD%97",
        "note": "東京堂出版（1990）菅原義三編、飛田良文監修，收錄日本製和字（國字）逾一千五百字，系統參引《大漢和辞典》《倭玉篇》等古今字書文獻。",
    },
    {
        "id": "goryeo-tripitaka-bib",
        "title": "《高麗大藏經異體字典》序文・凡例",
        "author": "李圭甲",
        "year": 2000,
        "url": "https://kabc.dongguk.edu/",
        "note": "韓國高麗大藏經研究所（2000）李圭甲編，據海印寺《高麗大藏經》經板（東國譯經院1976年影印本）輯錄正字7,486個、異體字29,478個。凡例（頁18–19）明言依《康熙字典》214部首排字並以《康熙字典》為正字第一標本，反切古音與漢語釋義據《漢語大字典》（1993）。",
    },
    {
        "id": "tu-dien-chu-nom-bib",
        "title": "Từ điển chữ Nôm（《喃字字典》）前言・凡例",
        "author": "Nguyễn Quang Hồng（阮光紅）",
        "year": 2006,
        "url": "https://vi.wikipedia.org/wiki/Ch%E1%BB%AF_N%C3%B4m",
        "note": "越南教育出版社（Nhà xuất bản Giáo dục，2006）阮光紅主編，收錄越南歷代喃字字形與讀音，依傳統康熙二百一十四部首檢索並對照漢越音義。",
    },
    {
        "id": "hanhan-daesajeon-bib",
        "title": "《韓漢大辭典》編纂說明與書目考述",
        "author": "檀國大學東洋學研究所",
        "year": 2008,
        "url": "https://ko.wikipedia.org/wiki/%ED%95%9C%ED%95%9C%EB%8C%80%EC%82%AC%EC%A0%84",
        "note": "韓國檀國大學校東洋學研究所（1999–2008）全十六卷，收漢字五萬五千餘字、詞彙四十五萬餘條，承繼《全韻玉篇》《康熙字典》部首傳統並參照《大漢和辞典》《中文大辭典》兼收韓國固有漢字與漢文文獻用例。",
    },
    {
        "id": "hydcd-fanli",
        "title": "《漢語大詞典》凡例・編纂說明",
        "author": "羅竹風等",
        "year": 1993,
        "url": "https://zh.wikipedia.org/wiki/%E6%B1%89%E8%AF%AD%E5%A4%A7%E8%AF%8D%E5%85%B8",
        "note": "漢語大詞典出版社（1986–1993）全十二卷，收單字約二萬三千、詞目三十七萬餘條，古今兼收、源流並重，承繼《康熙字典》《經籍簒詁》《辭源》《辭海》等歷代字書與辭書成果。",
    },
    {
        "id": "moe-variants-bib",
        "title": "《異體字字典》凡例・引用文獻",
        "author": "教育部國語推行委員會",
        "year": 2000,
        "url": "https://dict.variants.moe.edu.tw/",
        "note": "臺灣教育部國語推行委員會編纂（2000年正式一版，2017年六版），收錄十萬六千餘字形，逐字詳列《說文解字》《玉篇》《廣韻》《集韻》《龍龕手鑑》《字彙》《正字通》《康熙字典》《中華字海》等歷代文獻書證。",
    },
    {
        "id": "dunhuang-suzidian-bib",
        "title": "《敦煌俗字典》前言・凡例",
        "author": "黃征",
        "year": 2005,
        "url": "https://zh.wikipedia.org/wiki/%E6%95%A6%E7%85%8C%E4%BF%97%E5%AD%97%E5%85%B8",
        "note": "上海教育出版社（2005）黃征編著，系統輯錄敦煌遺書俗字，並與《干祿字書》《龍龕手鏡》等唐遼俗字字書互參比勘。",
    },
    {
        "id": "hanzihai-2018-bib",
        "title": "《漢字海》編纂說明",
        "author": "藍德康等",
        "year": 2018,
        "url": "https://zh.wikipedia.org/wiki/%E6%BC%A2%E5%AD%97%E6%B5%B7",
        "note": "華語教學出版社（2018）藍德康等主編，全四冊收錄漢字十萬餘字，彙整並擴編《中華字海》《漢語大字典》等現代大型字書收字。",
    },
    {
        "id": "zhzh-shuoming",
        "title": "《中華字海》編寫說明",
        "author": "冷玉龍・韋一心",
        "year": 1994,
        "url": "https://zh.wikipedia.org/wiki/%E4%B8%AD%E5%8D%8E%E5%AD%97%E6%B5%B7",
        "note": "Compendium (85,568 headwords) compiling character inventories from 說文解字, 玉篇, 廣韻, 集韻, 龍龕手鑑, 篇海, 字彙, 正字通, 康熙字典, and 漢語大字典.",
    },
    {
        "id": "zihai-2026-pub",
        "title": "《字海》（全六冊）出版說明",
        "author": "冷玉龍・韋一心等",
        "year": 2026,
        "url": "https://www.cishu.com.cn/",
        "note": "上海辭書出版社（2026）出版，冷玉龍、韋一心等主編，中日韓越學者歷時三十餘年合編，收錄漢字字形約三十三萬字；在《中華字海》基礎上擴編，涵蓋歷代字書、古壯字等少數民族衍生漢字與日韓越域外漢字。",
    },
    {
        "id": "zihai-2026-bib",
        "title": "《字海》主要參考引用資料（頁6028–6037）",
        "author": "冷玉龍・韋一心等",
        "year": 2026,
        "url": "https://www.cishu.com.cn/",
        "note": "上海辭書出版社（2026）《字海》卷末〈主要參考引用資料〉十頁書目，著錄本書重點參考引用之歷代字書、韻書、音義、明代海篇、清代小學、域外辭書與現代工具書版本。",
    },
    {
        "id": "wei-1953",
        "title": "廣西壯族的方塊文字",
        "author": "韋慶穩",
        "year": 1953,
        "url": "https://zh.wikipedia.org/wiki/%E6%96%B9%E5%9D%97%E5%A3%AE%E5%AD%97",
        "note": "《中國語文》1953年第1期。現代學界系統分析方塊壯字（古壯字）造字規律（借音、借義、形聲、會意等）之奠基論文。",
    },
    {
        "id": "gz-1989-pub",
        "title": "《古壯字字典（初稿）》(Sawndip Sawdenj)",
        "author": "廣西壯族自治區少數民族古籍整理出版規劃領導小組辦公室（蘇永勤・蔡培康等）",
        "year": 1989,
        "url": "https://www.unicode.org/reports/tr38/#kIRG_GSource",
        "note": "廣西民族出版社（1989，ISBN 7-5363-0614-8）。首部大型古壯字綜合字典，收流行古壯字約10,700形（立條常用字4,918個），按拼音壯文字母排序並附IPA、漢譯與例句；Unicode UAX #38 即以此版為 GZ 典據。",
    },
    {
        "id": "gz-2012-pub",
        "title": "《古壯字字典》",
        "author": "廣西壯族自治區少數民族古籍整理出版規劃領導小組辦公室（陸瑛・覃承勤・黃英振等）",
        "year": 2012,
        "url": "https://ndlsearch.ndl.go.jp/search?cs=bib&keyword=%E5%8F%A4%E5%A3%AE%E5%AD%97%E5%AD%97%E5%85%B8",
        "note": "廣西民族出版社（2012年11月，ISBN 978-7-5363-6389-2）。基於1989年《古壯字字典（初稿）》修訂再版。",
    },
    {
        "id": "holm-2013-pub",
        "title": "Mapping the Old Zhuang Character Script: A Vernacular Writing System from Southern China",
        "author": "David Holm（賀大衛）",
        "year": 2013,
        "url": "https://brill.com/display/title/21478",
        "note": "Brill (2013, Handbook of Oriental Studies, Section 4 China, Vol. 28). Surveys 45 traditional manuscript sites across Guangxi, Guizhou, southeastern Yunnan, and northern Vietnam with 133 distribution maps, cross-referencing Sawndip Sawdenj (1989), Buluotuo Mo scriptures, and northern Vietnamese Tày Nôm.",
    },
    {
        "id": "tay-nom-2003-pub",
        "title": "Từ điển chữ Nôm Tày",
        "author": "Hoàng Triều Ân (ed.), Dương Nhật Thanh, Hoàng Tuấn Nam",
        "year": 2003,
        "url": "https://nomfoundation.org/nom-tools/Tu-Dien-Chu-Nom-Tay?uiLang=en",
        "note": "Nhà Xuất Bản Khoa học Xã hội, Hà Nội (2003), for Viện Nghiên cứu Hán Nôm; 2,774 headwords documenting northern Vietnamese Tày Nôm, closely related to southern Guangxi Sawndip.",
    },
    {
        "id": "gz-2024-pub",
        "title": "《古壯字大字典》",
        "author": "蒙元耀・韋如柱（廣西壯族自治區少數民族古籍保護研究中心）",
        "year": 2024,
        "url": "https://zh.wikipedia.org/wiki/%E6%96%B9%E5%9D%97%E5%A3%AE%E5%AD%97",
        "note": "廣西民族出版社（2023年4月版權頁／2024年1月發行，ISBN 978-7-5363-7630-4，643頁）。以單字立目收錄16,500餘條，全配拼音壯文、IPA、詞性與帶文獻出處例句，並附部首與音節檢字表。",
    },
    {
        "id": "unihan-tr38",
        "title": "UAX #38: Unicode Han Database (Unihan) — kIRG_GSource",
        "author": "Unicode Consortium",
        "year": 2025,
        "url": "https://www.unicode.org/reports/tr38/#kIRG_GSource",
        "note": "Defines GZ- (1989 《古壯字字典》, ISBN 7-5363-0614-8), GLGYJ- (2008 《壯族嘹歌研究》), GPGLG- (2004–2006 《平果嘹歌》), and GZA-1/2/3/4/6/7 (1993–2015 Zhuang folksong, proverb, and myth corpora) entering CJK Unified Ideographs Extensions.",
    },
    {
        "id": "sawndip-tables",
        "title": "DracoLoong/sawndip-tables",
        "author": "DracoLoong",
        "year": 2026,
        "licence": "GPL-3.0",
        "url": "https://github.com/DracoLoong/sawndip-tables",
        "note": "Open Unicode Sawndip-to-Zhuang reading table (15,911 entries), explicitly compiled from 《古壯字字典（初稿）》(1989), 《古壯字大字典》(2024), and David Holm's Mapping the Old Zhuang Character Script (2013), migrating legacy PUA codes to assigned Unicode code points.",
    },
]

BOOKS = [
    # Early foundations (Qin–Han–Six Dynasties–Sui–Tang)
    {"id": "cangjiepian", "title": "蒼頡篇", "year": -220, "period": "Qin", "family": "early", "author": "李斯等"},
    {"id": "erya", "title": "爾雅", "year": -200, "period": "Han", "family": "early"},
    {"id": "fangyan", "title": "方言", "year": 10, "period": "Han", "family": "early", "author": "揚雄"},
    {"id": "zhengzhong-zhouguanjiegu", "title": "周官解詁（鄭眾）", "alt": ["周禮解詁", "司農音", "鄭司農音", "鄭眾音", "鄭司農"], "year": 80, "period": "Eastern Han", "family": "early", "author": "鄭眾"},
    {"id": "sancang", "title": "三蒼", "alt": ["三倉"], "year": 100, "period": "Eastern Han", "family": "early"},
    {"id": "shuowen", "title": "說文解字", "alt": ["說文"], "year": 100, "period": "Eastern Han", "family": "early", "author": "許慎"},
    {"id": "shiming", "title": "釋名", "year": 200, "period": "Eastern Han", "family": "early", "author": "劉熙"},
    {"id": "shenglei", "title": "聲類", "year": 230, "period": "Wei", "family": "early", "author": "李登"},
    {"id": "sunyan-eryayin", "title": "爾雅音（孫炎）", "alt": ["孫炎爾雅音", "爾雅音義（孫炎）"], "year": 230, "period": "Wei", "family": "early", "author": "孫炎"},
    {"id": "guangya", "title": "廣雅", "alt": ["博雅"], "year": 232, "period": "Wei", "family": "early", "author": "張揖"},
    {"id": "picang", "title": "埤蒼", "year": 232, "period": "Wei", "family": "early", "author": "張揖"},
    {"id": "zilin", "title": "字林", "year": 300, "period": "Jin", "family": "early", "author": "呂忱"},
    {"id": "yunji", "title": "韻集", "year": 300, "period": "Jin", "family": "early", "author": "呂靜"},
    {"id": "guopu-eryayin", "title": "爾雅音（郭璞）", "alt": ["郭璞爾雅音", "爾雅音圖贊"], "year": 310, "period": "Eastern Jin", "family": "early", "author": "郭璞"},
    {"id": "ligui-zhujingyin", "title": "諸經音（李軌）", "alt": ["李軌音", "李弘範音", "周易音", "尚書音", "春秋左氏傳音"], "year": 350, "period": "Eastern Jin", "family": "early", "author": "李軌"},
    {"id": "xumiao-wujingyin", "title": "五經音", "alt": ["徐邈五經音", "五經音訓", "徐仙民音", "徐邈音"], "year": 380, "period": "Eastern Jin", "family": "early", "author": "徐邈"},
    {"id": "liuchangzong-sanliyin", "title": "三禮音（劉昌宗）", "alt": ["禮音", "周禮音", "儀禮音", "禮記音", "劉昌宗音"], "year": 390, "period": "Eastern Jin", "family": "early", "author": "劉昌宗"},
    {"id": "zishu", "title": "字書（古字書）", "alt": ["字書"], "year": 400, "period": "Six Dynasties", "family": "early"},
    {"id": "yyp", "title": "原本玉篇", "alt": ["玉篇殘卷"], "year": 543, "period": "Liang", "family": "early", "author": "顧野王"},
    {"id": "yupian-tradition", "title": "玉篇（通稱）", "alt": ["玉篇"], "year": 543, "period": "Liang–Song", "family": "early", "author": "顧野王等"},
    {"id": "shenzhong-shiliyinyi", "title": "毛詩音義（沈重）", "alt": ["詩音義", "沈重詩音義", "周禮禮記音"], "year": 555, "period": "Liang–Northern Zhou", "family": "early", "author": "沈重"},
    {"id": "guyewang-eryayin", "title": "爾雅音（顧野王）", "alt": ["顧野王爾雅音", "顧野王音"], "year": 560, "period": "Chen", "family": "early", "author": "顧野王"},
    {"id": "jingdian-shiwen", "title": "經典釋文", "year": 583, "period": "Chen–Tang", "family": "early", "author": "陸德明"},
    {"id": "qieyun", "title": "切韻", "year": 601, "period": "Sui", "family": "early", "author": "陸法言"},
    {"id": "xuanying-yinyi", "title": "一切經音義（玄應）", "alt": ["玄應音義", "大唐眾經音義", "眾經音義"], "year": 650, "period": "Tang", "family": "early", "author": "釋玄應"},
    {"id": "sunqiang-yupian", "title": "孫強增字本玉篇", "alt": ["上元本玉篇", "孫強玉篇"], "year": 674, "period": "Tang", "family": "early", "author": "孫強"},
    {"id": "qie2", "title": "切韻殘卷（切二・S.2055）", "alt": ["切二", "S.2055", "長孫訥言箋注切韻"], "year": 677, "period": "Tang", "family": "early", "author": "長孫訥言箋注"},
    {"id": "qie3", "title": "切韻殘卷（切三・S.2071）", "alt": ["切三", "S.2071"], "year": 677, "period": "Tang", "family": "early"},
    {"id": "wang1", "title": "刊謬補缺切韻（王一・P.2011）", "alt": ["王一", "P.2011"], "year": 706, "period": "Tang", "family": "early", "author": "王仁昫"},
    {"id": "wang2", "title": "刊謬補缺切韻（王二）", "alt": ["王二", "裴務齊正字本切韻"], "year": 706, "period": "Tang", "family": "early", "author": "王仁昫"},
    {"id": "wang3", "title": "刊謬補缺切韻（王三）", "alt": ["王三切韻"], "year": 706, "period": "Tang", "family": "early", "author": "王仁昫"},
    {"id": "ganlu", "title": "干祿字書", "year": 720, "period": "Tang", "family": "early", "author": "顏元孫"},
    {"id": "tangyun", "title": "唐韻", "year": 751, "period": "Tang", "family": "early", "author": "孫愐"},
    {"id": "wujing-wenzi", "title": "五經文字", "year": 776, "period": "Tang", "family": "early", "author": "張參"},
    {"id": "huilin-yinyi", "title": "一切經音義（慧琳）", "alt": ["慧琳音義", "大藏音義"], "year": 807, "period": "Tang", "family": "early", "author": "釋慧琳"},
    {"id": "jiujing-ziyang", "title": "九經字樣", "alt": ["新加九經字樣"], "year": 837, "period": "Tang", "family": "early", "author": "唐玄度"},

    # Heian Japanese lexica
    {"id": "ktb", "title": "篆隷万象名義", "year": 830, "period": "Heian", "family": "japan", "author": "空海"},
    {"id": "tsj", "title": "新撰字鏡", "alt": ["天治本新撰字鏡"], "year": 900, "period": "Heian", "family": "japan", "author": "昌住"},
    {"id": "wamyo", "title": "和名類聚抄", "alt": ["倭名類聚抄"], "year": 934, "period": "Heian", "family": "japan", "author": "源順"},
    {"id": "krm", "title": "類聚名義抄（観智院本）", "year": 1100, "period": "Heian", "family": "japan"},
    {"id": "wagokuhen", "title": "倭玉篇", "alt": ["和玉篇", "新刊倭玉篇"], "year": 1489, "period": "Muromachi–Edo", "family": "japan"},

    # Liao–Song–Jin lexica & rhyme books
    {"id": "shuowen-xiaoxu", "title": "說文解字繫傳（小徐本）", "alt": ["說文繫傳", "說文系傳", "小徐本"], "year": 974, "period": "Southern Tang", "family": "song-liao-jin", "author": "徐鍇"},
    {"id": "hanjian", "title": "汗簡", "year": 977, "period": "Song", "family": "song-liao-jin", "author": "郭忠恕"},
    {"id": "shuowen-daxu", "title": "說文解字（大徐本）", "alt": ["大徐本說文", "大徐本"], "year": 986, "period": "Song", "family": "song-liao-jin", "author": "徐鉉等"},
    {"id": "xilin-yinyi", "title": "續一切經音義", "alt": ["希麟音義", "續音義"], "year": 987, "period": "Liao", "family": "song-liao-jin", "author": "釋希麟"},
    {"id": "longkan", "title": "龍龕手鏡", "alt": ["龍龕手鑑"], "year": 997, "period": "Liao", "family": "song-liao-jin", "author": "釋行均"},
    {"id": "guangyun", "title": "廣韻", "alt": ["大宋重修廣韻"], "year": 1008, "period": "Song", "family": "song-liao-jin", "author": "陳彭年等"},
    {"id": "syp", "title": "大廣益會玉篇（宋本玉篇）", "alt": ["宋本玉篇"], "year": 1013, "period": "Song", "family": "song-liao-jin", "author": "陳彭年等"},
    {"id": "libu-yunlue", "title": "禮部韻略", "year": 1037, "period": "Song", "family": "song-liao-jin", "author": "丁度等"},
    {"id": "qunjing-yinbian", "title": "羣經音辨", "alt": ["群經音辨"], "year": 1037, "period": "Song", "family": "song-liao-jin", "author": "賈昌朝"},
    {"id": "jiyun", "title": "集韻", "year": 1039, "period": "Song", "family": "song-liao-jin", "author": "丁度等"},
    {"id": "leipian", "title": "類篇", "year": 1066, "period": "Song", "family": "song-liao-jin", "author": "司馬光等"},
    {"id": "fugubian", "title": "復古編", "year": 1106, "period": "Song", "family": "song-liao-jin", "author": "張有"},
    {"id": "yunjing", "title": "韻鏡", "alt": ["指微韻鏡", "七音韻鑑"], "year": 1161, "period": "Song", "family": "song-liao-jin", "author": "張麟之刊"},
    {"id": "qiyinlue", "title": "七音略", "alt": ["通志七音略"], "year": 1161, "period": "Song", "family": "song-liao-jin", "author": "鄭樵"},
    {"id": "zengyun", "title": "增修互註禮部韻略", "alt": ["增韻", "毛晃增韻"], "year": 1162, "period": "Song", "family": "song-liao-jin", "author": "毛晃・毛居正"},
    {"id": "leiyu-pianhai", "title": "增廣類玉篇海", "alt": ["類玉篇海", "大定甲申重修類玉篇海"], "year": 1164, "period": "Jin", "family": "song-liao-jin", "author": "王太・祕祥等"},
    {"id": "xinxiu-yupian", "title": "新修玉篇（金刻本）", "alt": ["新修絫音引證羣籍玉篇"], "year": 1188, "period": "Jin", "family": "song-liao-jin", "author": "邢準"},
    {"id": "han-wuyin-pian", "title": "五音篇", "year": 1196, "period": "Jin", "family": "song-liao-jin", "author": "韓孝彥"},
    {"id": "sisheng-dengzi", "title": "四聲等子", "alt": ["四聲全形等子"], "year": 1200, "period": "Song–Jin", "family": "song-liao-jin", "author": "佚名"},
    {"id": "qieyun-zhizhangtu", "title": "切韻指掌圖", "year": 1203, "period": "Song", "family": "song-liao-jin", "author": "舊題司馬光"},
    {"id": "wuyin-pianhai", "title": "五音篇海", "alt": ["四聲篇海", "改併五音類聚四聲篇", "重編改併五音篇"], "year": 1208, "period": "Jin", "family": "song-liao-jin", "author": "韓道昭"},
    {"id": "wuyin-jixun", "title": "五音集韻", "year": 1212, "period": "Jin", "family": "song-liao-jin", "author": "韓道昭"},
    {"id": "yunhui", "title": "古今韻會舉要", "alt": ["韻會"], "year": 1297, "period": "Yuan", "family": "song-liao-jin", "author": "熊忠"},
    {"id": "qieyun-zhinan", "title": "經史正音切韻指南", "alt": ["切韻指南"], "year": 1336, "period": "Yuan", "family": "song-liao-jin", "author": "劉鑑"},

    # Ming–Qing lexicographical backbone
    {"id": "hongwu-zhengyun", "title": "洪武正韻", "year": 1375, "period": "Ming", "family": "ming-qing", "author": "樂韶鳳・宋濂等"},
    {"id": "yunlue-yitong", "title": "韻略易通", "alt": ["韻畧易通"], "year": 1442, "period": "Ming", "family": "ming-qing", "author": "蘭茂"},
    {"id": "dongguk-jeongun", "title": "東國正韻", "year": 1448, "period": "Joseon", "family": "ming-qing", "author": "申叔舟等"},
    {"id": "pianyunguazhu", "title": "篇韻貫珠集", "year": 1498, "period": "Ming", "family": "ming-qing", "author": "釋真空"},
    {"id": "unhoe-okpyeon", "title": "韻會玉篇", "year": 1536, "period": "Joseon", "family": "ming-qing", "author": "崔世珍"},
    {"id": "hongwu-yujian", "title": "洪武正韻玉鍵", "alt": ["正韻玉鍵", "玉鍵"], "year": 1574, "period": "Ming", "family": "ming-qing", "author": "張士佩"},
    {"id": "hongwu-huibian", "title": "洪武正韻彙編", "alt": ["正韻彙編"], "year": 1602, "period": "Ming", "family": "ming-qing", "author": "周家棟"},
    {"id": "zihui", "title": "字彙", "year": 1615, "period": "Ming", "family": "ming-qing", "author": "梅膺祚"},
    {"id": "zhengzitong", "title": "正字通", "year": 1627, "period": "Ming", "family": "ming-qing", "author": "張自烈"},
    {"id": "yunlue-huitong", "title": "韻略匯通", "alt": ["韻略彙通", "韻畧匯通"], "year": 1642, "period": "Ming", "family": "ming-qing", "author": "畢拱辰"},
    {"id": "zihuibu", "title": "字彙補", "year": 1666, "period": "Qing", "family": "ming-qing", "author": "吳任臣"},
    {"id": "kangxi", "title": "康熙字典", "year": 1716, "period": "Qing", "family": "ming-qing", "author": "張玉書・陳廷敬等"},
    {"id": "ziguan", "title": "字貫", "year": 1775, "period": "Qing", "family": "ming-qing", "author": "王錫侯"},
    {"id": "erya-zhengyi", "title": "爾雅正義", "year": 1788, "period": "Qing", "family": "ming-qing", "author": "邵晉涵"},
    {"id": "guangya-shuzheng", "title": "廣雅疏證", "year": 1796, "period": "Qing", "family": "ming-qing", "author": "王念孫"},
    {"id": "gyujang-jeonun", "title": "奎章全韻", "year": 1796, "period": "Joseon", "family": "ming-qing", "author": "李德懋等"},
    {"id": "jeonun-okpyeon", "title": "全韻玉篇", "year": 1796, "period": "Joseon", "family": "ming-qing", "author": "李德懋等"},
    {"id": "jingji-zuangu", "title": "經籍簒詁", "alt": ["經籍纂詁"], "year": 1798, "period": "Qing", "family": "ming-qing", "author": "阮元等"},
    {"id": "shuowen-yizheng", "title": "說文解字義證", "alt": ["說文義證"], "year": 1805, "period": "Qing", "family": "ming-qing", "author": "桂馥"},
    {"id": "shuowen-duanzhu", "title": "說文解字注", "alt": ["段注說文", "說文段注"], "year": 1815, "period": "Qing", "family": "ming-qing", "author": "段玉裁"},
    {"id": "erya-yishu", "title": "爾雅義疏", "year": 1822, "period": "Qing", "family": "ming-qing", "author": "郝懿行"},
    {"id": "shuowen-tongxun-dingsheng", "title": "說文通訓定聲", "year": 1833, "period": "Qing", "family": "ming-qing", "author": "朱駿聲"},
    {"id": "shuowen-judou", "title": "說文句讀", "alt": ["說文解字句讀"], "year": 1850, "period": "Qing", "family": "ming-qing", "author": "王筠"},

    # Ming Haipian lineage (Oiwamoto 2004: 4 families)
    {"id": "haipian-tradition", "title": "海篇（通稱）", "alt": ["海篇", "明代海篇"], "year": 1544, "period": "Ming", "family": "haipian"},
    # 1. 直音系
    {"id": "hp-xinjiao-zhiyin", "title": "新校經史海篇直音", "alt": ["海篇直音"], "year": 1544, "period": "Ming", "family": "haipian", "subfamily": "zhiyin"},
    {"id": "hp-chongjiao-zhiyin", "title": "重校經史海篇直音", "year": 1575, "period": "Ming", "family": "haipian", "subfamily": "zhiyin"},
    {"id": "hp-quanbu-zhiyin", "title": "重校全補海篇直音", "year": 1595, "period": "Ming", "family": "haipian", "subfamily": "zhiyin", "author": "李廷機・蔡彜"},
    # 2. 篇海系
    {"id": "hp-xiangjiao-pianhai", "title": "重刊詳校篇海", "alt": ["詳校篇海"], "year": 1608, "period": "Ming", "family": "haipian", "subfamily": "pianhai", "author": "趙欽湯・李登"},
    {"id": "hp-dingzheng-pianhai", "title": "重刊訂正篇海", "alt": ["訂正篇海"], "year": 1634, "period": "Ming", "family": "haipian", "subfamily": "pianhai", "author": "張忻"},
    {"id": "hp-pianhai-leibian", "title": "篇海類編", "year": 1633, "period": "Ming", "family": "haipian", "subfamily": "pianhai", "author": "題宋濂・屠隆"},
    # 3. 心鏡系
    {"id": "hp-aotou-xinjing", "title": "鰲頭海篇心鏡", "alt": ["翰林筆削字義韻律鰲頭海篇心鏡", "海篇心鏡"], "year": 1582, "period": "Ming", "family": "haipian", "subfamily": "xinjing", "author": "蕭良有・余應奎"},
    {"id": "hp-taigu-daquan", "title": "刻太古遺跡海篇集韻大全", "alt": ["海篇集韻大全"], "year": 1589, "period": "Ming", "family": "haipian", "subfamily": "xinjing", "author": "鄒德溥・夏從仁"},
    {"id": "hp-yunhai-quanshu", "title": "韻海全書", "alt": ["新鐫玉堂釐正龍頭字林備攷韻海全書"], "year": 1595, "period": "Ming", "family": "haipian", "subfamily": "xinjing", "author": "李廷機・林一新"},
    {"id": "hp-daban-xinjing", "title": "大板海篇心鏡", "alt": ["翰林重攷字義韻律大板海篇心鏡"], "year": 1596, "period": "Ming", "family": "haipian", "subfamily": "xinjing", "author": "劉孔當・彭應起"},
    {"id": "hp-daban-mingjing", "title": "海篇明鏡", "alt": ["翰林重攷字義韻律大板海篇"], "year": 1597, "period": "Ming", "family": "haipian", "subfamily": "xinjing", "author": "陳五昌"},
    {"id": "hp-zhengzong", "title": "三台海篇正宗", "alt": ["考古詳訂遵韻海篇正宗", "海篇正宗"], "year": 1598, "period": "Ming", "family": "haipian", "subfamily": "xinjing", "author": "余象斗・李廷機"},
    {"id": "hp-bianyi-zhengyun", "title": "辨疑正韻海篇", "alt": ["新鐫中書科刪訂字義辨疑正韻海篇"], "year": 1598, "period": "Ming", "family": "haipian", "subfamily": "xinjing", "author": "李喬嶽・劉日寧"},
    {"id": "hp-wuyin-daquan", "title": "五音類聚四聲切韻直音海篇大全", "year": 1602, "period": "Ming", "family": "haipian", "subfamily": "xinjing", "author": "題韓孝彦重校"},
    {"id": "hp-yutang-xinjing", "title": "玉堂釐正字義韻律海篇心鏡", "year": 1603, "period": "Ming", "family": "haipian", "subfamily": "xinjing", "author": "朱之蕃序"},
    {"id": "hp-dacheng", "title": "海篇大成", "alt": ["鼎刻臺閣攷正遵古韻律海篇大成"], "year": 1604, "period": "Ming", "family": "haipian", "subfamily": "xinjing", "author": "曾六德"},
    {"id": "hp-siming", "title": "四明海篇", "alt": ["鋟五車字義韻學事類四明海篇"], "year": 1609, "period": "Ming", "family": "haipian", "subfamily": "xinjing", "author": "吳亮"},
    {"id": "hp-yujian", "title": "海篇玉鑑", "alt": ["經書切字海篇玉鑑"], "year": 1610, "period": "Ming", "family": "haipian", "subfamily": "xinjing", "author": "武緯子・王衡"},
    {"id": "hp-yuheng", "title": "海篇玉衡", "alt": ["增補音切通用海篇心鏡"], "year": 1615, "period": "Ming", "family": "haipian", "subfamily": "xinjing", "author": "張侗初"},
    {"id": "hp-zhenghu", "title": "海篇正鵠", "year": 1615, "period": "Ming", "family": "haipian", "subfamily": "xinjing", "author": "唐文獻"},
    {"id": "hp-qihu", "title": "海篇棲鵠", "year": 1618, "period": "Ming", "family": "haipian", "subfamily": "xinjing", "author": "凌霄鳳"},
    {"id": "hp-tonghui", "title": "海篇統匯", "year": 1621, "period": "Ming", "family": "haipian", "subfamily": "xinjing", "author": "題湯顯祖"},
    {"id": "hp-ziyun-hebi", "title": "訂正字韻合璧", "year": 1628, "period": "Ming", "family": "haipian", "subfamily": "xinjing", "author": "朱孔陽"},
    {"id": "hp-chaozong", "title": "海篇朝宗", "year": 1630, "period": "Ming", "family": "haipian", "subfamily": "xinjing", "author": "陳仁錫・譚元春"},
    {"id": "hp-xingjing", "title": "海篇星鏡", "year": 1630, "period": "Ming", "family": "haipian", "subfamily": "xinjing", "author": "葉向高・朱鼎臣"},
    {"id": "hp-yujian-sun", "title": "增補音切玉鑑海篇", "alt": ["海篇全鏡"], "year": 1633, "period": "Ming", "family": "haipian", "subfamily": "xinjing", "author": "孫月峰"},
    {"id": "hp-shizhai", "title": "石齋海篇（海篇群玉）", "alt": ["海篇群玉"], "year": 1639, "period": "Ming", "family": "haipian", "subfamily": "xinjing", "author": "黃道周"},
    {"id": "hp-xizhao", "title": "海篇犀炤", "year": 1644, "period": "Ming", "family": "haipian", "subfamily": "xinjing", "author": "黃道周・鄭尚玄"},
    {"id": "hp-jinjing", "title": "海篇金鏡", "year": 1620, "period": "Ming", "family": "haipian", "subfamily": "xinjing"},
    {"id": "hp-tongwen-yuhai", "title": "同文玉海", "year": 1640, "period": "Ming", "family": "haipian", "subfamily": "xinjing", "author": "黃道周・陳子龍"},
    {"id": "hp-zihai-mingzhu", "title": "字海明珠", "year": 1625, "period": "Ming", "family": "haipian", "subfamily": "xinjing", "author": "翁正春"},
    # 4. 字海系
    {"id": "hp-wuhouqing-zihai", "title": "五侯鯖字海", "alt": ["精刻海若湯先生校訂音釋五侯鯖字海"], "year": 1620, "period": "Ming", "family": "haipian", "subfamily": "zihai", "author": "題湯顯祖"},
    {"id": "hp-yinyun-zihai", "title": "音韻字海", "year": 1625, "period": "Ming", "family": "haipian", "subfamily": "zihai"},

    # Modern compendia
    {"id": "zhonghua-dazidian", "title": "中華大字典", "year": 1915, "period": "Modern", "family": "modern", "author": "陸費逵・歐陽溥存等"},
    {"id": "ciyuan", "title": "辭源", "year": 1915, "period": "Modern", "family": "modern", "author": "陸爾奎等"},
    {"id": "shuowen-gulin", "title": "說文解字詁林", "alt": ["說文詁林"], "year": 1928, "period": "Modern", "family": "modern", "author": "丁福保"},
    {"id": "cihai", "title": "辭海", "year": 1936, "period": "Modern", "family": "modern", "author": "舒新城等"},
    {"id": "dai-kanwa", "title": "大漢和辞典", "alt": ["大漢和辭典", "諸橋大漢和"], "year": 1955, "period": "Modern", "family": "modern", "author": "諸橋轍次"},
    {"id": "zhongwen-dacidian", "title": "中文大辭典", "year": 1962, "period": "Modern", "family": "modern", "author": "林尹・高明等"},
    {"id": "jiaguwen-zidian", "title": "甲骨文字典", "year": 1989, "period": "Modern", "family": "modern", "author": "徐中舒等"},
    {"id": "hydzd", "title": "漢語大字典", "year": 1990, "period": "Modern", "family": "modern", "entries": 54678},
    {"id": "kokuji-jiten", "title": "國字の字典", "alt": ["国字の字典", "國字字典", "国字字典"], "year": 1990, "period": "Modern", "family": "japan", "author": "菅原義三"},
    {"id": "hydcd", "title": "漢語大詞典", "year": 1993, "period": "Modern", "family": "modern", "author": "羅竹風等"},
    {"id": "zhonghua-zihai", "title": "中華字海", "year": 1994, "period": "Modern", "family": "modern", "author": "冷玉龍・韋一心", "entries": 85568},
    {"id": "moe-variants", "title": "異體字字典", "alt": ["教育部異體字字典", "臺灣異體字字典"], "year": 2000, "period": "Modern", "family": "modern", "author": "教育部國語推行委員會"},
    {"id": "goryeo-tripitaka-variants", "title": "高麗大藏經異體字典", "alt": ["고려대장경 이체자전"], "year": 2000, "period": "Korea", "family": "modern", "author": "李圭甲", "entries": 29478},
    {"id": "dunhuang-suzidian", "title": "敦煌俗字典", "year": 2005, "period": "Modern", "family": "modern", "author": "黃征"},
    {"id": "tu-dien-chu-nom-2006", "title": "喃字字典", "alt": ["Từ điển chữ Nôm", "越南喃字字典"], "year": 2006, "period": "Vietnam", "family": "modern", "author": "阮光紅"},
    {"id": "hanhan-daesajeon", "title": "韓漢大辭典", "alt": ["한한대사전"], "year": 2008, "period": "Korea", "family": "modern", "author": "檀國大學東洋學研究所"},
    {"id": "hanzihai-2018", "title": "漢字海", "year": 2018, "period": "Modern", "family": "modern", "author": "藍德康等"},
    {"id": "zihai-2026", "title": "字海", "alt": ["字海（2026）", "字海（全六冊）"], "year": 2026, "period": "Modern", "family": "modern", "author": "冷玉龍・韋一心等"},

    # Sawndip (Old Zhuang) lexicographical lineage
    {"id": "wei-fangkuai-1953", "title": "廣西壯族的方塊文字", "year": 1953, "period": "Modern", "family": "sawndip", "author": "韋慶穩"},
    {"id": "gz-1989", "title": "古壯字字典（初稿）", "alt": ["古壯字字典", "Sawndip Sawdenj"], "year": 1989, "period": "Modern", "family": "sawndip", "author": "蘇永勤・蔡培康等", "entries": 10700},
    {"id": "gz-wenxian-1992", "title": "古壯字文獻選注", "year": 1992, "period": "Modern", "family": "sawndip", "author": "張元生・梁庭望・韋星朗"},
    {"id": "tay-nom-2003", "title": "Từ điển chữ Nôm Tày", "alt": ["岱族喃字詞典", "岱儂喃字字典"], "year": 2003, "period": "Modern", "family": "sawndip", "author": "Hoàng Triều Ân 等", "entries": 2774},
    {"id": "buluotuo-2004", "title": "壯族麽經布洛陀譯注", "alt": ["壯族麽經布洛陀影印譯注", "布洛陀影印譯注"], "year": 2004, "period": "Modern", "family": "sawndip", "author": "廣西少數民族古籍整理機構"},
    {"id": "gz-2012", "title": "古壯字字典（2012）", "alt": ["古壯字字典", "古壯字字典（2012修訂版）"], "year": 2012, "period": "Modern", "family": "sawndip", "author": "陸瑛・覃承勤・黃英振等"},
    {"id": "holm-2013", "title": "Mapping the Old Zhuang Character Script", "alt": ["古壯字地理分佈研究"], "year": 2013, "period": "Modern", "family": "sawndip", "author": "David Holm（賀大衛）"},
    {"id": "unihan-gz", "title": "Unihan GZ / GZA", "alt": ["Unihan kIRG_GSource GZ", "IRG GZ", "Unihan GZ / GZA 壯字編碼源"], "year": 2017, "period": "Modern", "family": "sawndip", "author": "ISO/IEC JTC1/SC2/WG2 IRG"},
    {"id": "gz-dazidian-2024", "title": "古壯字大字典", "year": 2024, "period": "Modern", "family": "sawndip", "author": "蒙元耀・韋如柱", "entries": 16500},
    {"id": "sawndip-tables-2026", "title": "Sawndip-table", "alt": ["sawndip-tables", "開源古壯字讀音表"], "year": 2026, "period": "Modern", "family": "sawndip", "author": "DracoLoong", "entries": 15911},
]

BIBLIOGRAPHIC_EDGES = [
    # Early foundations (Han–Wei–Jin–Sui)
    {"citing": "sancang", "cited": "cangjiepian", "kind": "base", "sourceId": "suishu-jingjizhi", "note": "《隋書·經籍志》：「《三蒼》三卷，郭璞注。秦相李斯作《蒼頡篇》，漢揚雄作《訓纂篇》，後漢郎中賈魴作《滂喜篇》，故曰《三蒼》。」Combines Qin Li Si's Cangjiepian with Yang Xiong's Xunzuanpian and Eastern Han Jia Fang's Pangxipian into the three-scroll Sancang (Suishu Jingjizhi)."},
    {"citing": "guangya", "cited": "erya", "kind": "derived", "sourceId": "guangya-biao", "note": "魏博士張揖《廣雅》表：「不在《爾雅》者，詳錄品覈，以著于篇，凡萬八千一百五十文，分為上中下。」Compiles lexical material absent from Erya across three parts totaling 18,150 characters (Zhang Yi's memorial; Siku Tiyao notes it follows Erya's topical headings)."},
    {"citing": "guangya", "cited": "sancang", "kind": "derived", "sourceId": "siku-guangya", "note": "《欽定四庫全書》〈廣雅〉提要：「博采諸儒箋註及《三蒼》《說文》諸書以增廣之。」Draws lexical entries from Sancang to expand Erya."},
    {"citing": "guangya", "cited": "shuowen", "kind": "derived", "sourceId": "siku-guangya", "note": "《欽定四庫全書》〈廣雅〉提要：「博采諸儒箋註及《三蒼》《說文》諸書以增廣之。」Draws lexical entries from Shuowen Jiezi to expand Erya."},
    {"citing": "guangya", "cited": "fangyan", "kind": "derived", "sourceId": "siku-guangya", "note": "《欽定四庫全書》〈廣雅〉提要：「於雄《方言》亦備載無遺。」Incorporates dialect vocabulary systematically from Yang Xiong's Fangyan."},
    {"citing": "zilin", "cited": "shuowen", "kind": "base", "sourceId": "fengshi-wenjianji", "note": "《封氏聞見記》卷二：「晉有呂忱，更按羣典搜求異字，復撰《字林》七卷，亦五百四十部，凡一萬二千八百二十四字，諸部皆依《說文》，《說文》所無者，是忱所益。」Follows Shuowen Jiezi's 540 radicals directly, expanding headwords to 12,824 (Fengshi Wenjianji)."},
    {"citing": "sunyan-eryayin", "cited": "erya", "kind": "base", "sourceId": "shiwen-xulu", "note": "《經典釋文·序錄》載曹魏孫炎撰《爾雅注》三卷、《音》一卷，〈條例〉稱「古人音書止為譬況之說，孫炎始為反語」（《隋書·經籍志》亦著錄梁有孫炎《爾雅音》）。Wei-dynasty Erya sound glosses credited in Lu Deming's 583 preface with introducing fanqie spelling to classical glossography."},
    {"citing": "guopu-eryayin", "cited": "erya", "kind": "base", "sourceId": "shiwen-xulu", "note": "《經典釋文·序錄》載東晉郭璞撰《爾雅注》三卷、《音》一卷、《圖贊》二卷（《隋書·經籍志》著錄梁有孫炎、郭璞《爾雅音》二卷）。Eastern Jin Erya commentary and sound glosses by Guo Pu (583 preface; Suishu Jingjizhi)."},
    {"citing": "guyewang-eryayin", "cited": "erya", "kind": "base", "sourceId": "shiwen-xulu", "note": "《經典釋文·序錄》載南朝陳舍人顧野王撰《爾雅音》，與施乾、謝嶠並列為近代爾雅音名家。Chen-dynasty Erya sound glosses compiled by Gu Yewang (583 preface)."},
    {"citing": "jingdian-shiwen", "cited": "sunyan-eryayin", "kind": "derived", "sourceId": "shiwen-xulu", "note": "《經典釋文·序錄》〈條例〉明言「孫炎始為反語，魏朝以降漸繁」，〈爾雅〉著錄孫炎《爾雅注》與《音》一卷並採錄其反切。Draws on Sun Yan's Erya Yin, the foundational fanqie gloss work named in the 583 preface."},
    {"citing": "jingdian-shiwen", "cited": "guopu-eryayin", "kind": "derived", "sourceId": "shiwen-xulu", "note": "〈條例〉舉「郭景純反餤為羽鹽……今亦存之音內」，〈爾雅序錄〉明言「今依郭本為正」，為《爾雅音義》核心音切來源。Takes Guo Pu's Erya text and sound glosses as the primary authority for Erya Yinyi (583 preface)."},
    {"citing": "jingdian-shiwen", "cited": "ligui-zhujingyin", "kind": "derived", "sourceId": "shiwen-xulu", "note": "〈序錄〉各經著錄東晉祠部郎中李軌（字弘範）撰《周易》《尚書》《毛詩》《周禮》《儀禮》《禮記》《左氏》《公羊》《莊子》諸音（《隋書·經籍志》亦多著錄），〈條例〉並稱「徐、李等音」。Synthesizes Eastern Jin scholar Li Gui's sound glosses across nine classics and Zhuangzi (583 preface; Suishu Jingjizhi)."},
    {"citing": "jingdian-shiwen", "cited": "xumiao-wujingyin", "kind": "derived", "sourceId": "shiwen-xulu", "note": "〈條例〉舉「徐仙民反易為神石……今亦存之音內」，〈序錄〉著錄東晉徐邈撰《易》《書》《詩》《周禮》《禮記》《左氏》《論語》《莊子》諸音（《隋書·經籍志》著錄《五經音》十卷），為全書徵引最頻之前代音義。Draws extensively on Eastern Jin scholar Xu Miao's Wujing Yin (10 juan in Suishu Jingjizhi), the most frequently cited earlier yinyi authority in Jingdian Shiwen."},
    {"citing": "jingdian-shiwen", "cited": "liuchangzong-sanliyin", "kind": "derived", "sourceId": "shiwen-xulu", "note": "〈條例〉舉「劉昌宗用承音乘……今亦存之音內」，〈三禮作音人〉著錄劉昌宗《周禮》《儀禮》音各一卷、《禮記音》五卷（《隋書·經籍志》著錄《禮音》三卷）。Incorporates Eastern Jin scholar Liu Changzong's Three Rites sound glosses (583 preface; Suishu Jingjizhi)."},
    {"citing": "jingdian-shiwen", "cited": "shenzhong-shiliyinyi", "kind": "derived", "sourceId": "shiwen-xulu", "note": "〈序錄〉載梁・北周吳興沈重撰《詩音義》及《周禮》《禮記》音，為陸德明所採近世南朝音義要籍。Incorporates Liang–Northern Zhou scholar Shen Zhong's Maoshi Yinyi and Rites sound glosses (583 preface)."},
    {"citing": "jingdian-shiwen", "cited": "guyewang-eryayin", "kind": "derived", "sourceId": "shiwen-xulu", "note": "〈爾雅序錄〉稱「陳博士施乾、國子祭酒謝嶠、舍人顧野王並撰音，既是名家，今亦采之，附於先儒之末」。Appends Chen-dynasty scholar Gu Yewang's Erya sound glosses alongside Shi Qian and Xie Qiao (583 preface)."},
    {"citing": "jingdian-shiwen", "cited": "erya", "kind": "derived", "sourceId": "shiwen-xulu", "note": "自序明言「撰集五典、孝經、論語及老莊、爾雅等音……校之《蒼》《雅》」，全書以《爾雅音義》殿末並以《爾雅》訓詁考校諸經。Includes Erya Yinyi as one of its 14 component classics and uses Erya throughout to verify classical glosses (583 preface)."},
    {"citing": "jingdian-shiwen", "cited": "sancang", "kind": "quotes", "sourceId": "shiwen-xulu", "note": "自序明言「搜訪異同，校之《蒼》《雅》」，書中多引《三蒼》考釋古字音義。Cites Sancang to verify archaic character forms and glosses (583 preface)."},
    {"citing": "jingdian-shiwen", "cited": "shuowen", "kind": "quotes", "sourceId": "shiwen-xulu", "note": "〈條例〉明言「許叔重讀皿為猛……今亦存之音內」並「兼采《說文》《字詁》以示同異者也」。Cites Xu Shen's Shuowen Jiezi for archaic readings and orthographic variants (583 preface)."},
    {"citing": "jingdian-shiwen", "cited": "guangya", "kind": "quotes", "sourceId": "shiwen-xulu", "note": "自序明言「搜訪異同，校之《蒼》《雅》」，全書廣泛徵引張揖《廣雅》訓釋諸經名物與詞義。Cites Zhang Yi's Guangya extensively alongside Erya and Sancang for lexical verification (583 preface)."},
    {"citing": "jingdian-shiwen", "cited": "zhengzhong-zhouguanjiegu", "kind": "quotes", "sourceId": "shiwen-zhouli", "note": "《經典釋文·序錄》雖未將鄭眾（鄭司農）列入三禮作音人（僅於〈周禮〉載鄭興父子「並作《周禮解詁》」），然卷八・九〈周禮音義〉正文多處與鄭音、徐音、劉音並列直引「司農音」，如〈春官·司尊彝〉「獻酌：素何反，司農音儀」（本鄭司農云「獻讀為儀」）、〈司几筵〉「紛純：劉之閏反，司農音均」。Although omitted from the 583 preface's Three Rites yinyi list, the Zhouli Yinyi main text explicitly cites 'Sinong yin' alongside Zheng Xuan, Xu Miao, and Liu Changzong (e.g. Chungan Sizunyi: '獻酌: 司農音儀')."},
    {"citing": "wujing-wenzi", "cited": "shuowen", "kind": "derived", "sourceId": "wujing-wenzi-xu", "note": "唐大歷十一年（776）張參《五經文字》序例述國子監書學立《說文》《石經》《字林》之學，參訂五經字體為一百六十部、三千二百三十五字。Draws on Shuowen Jiezi in standardizing 3,235 Five Classics orthographic forms across 160 radicals (776 preface)."},
    {"citing": "ganlu", "cited": "shuowen", "kind": "derived", "sourceId": "siku-zongmu-41", "note": "《四庫總目》卷四十一引顏元孫《干祿字書》：「自改篆行隸，漸失其真。若總據《說文》，便下筆多礙。當去泰去甚，使輕重各宜。」Balances Shuowen Jiezi seal orthography against regular-script usage across orthodox, common, and vulgar forms (Siku Zongmu 41)."},
    {"citing": "hanjian", "cited": "shuowen", "kind": "base", "sourceId": "siku-zongmu-41", "note": "《四庫總目》卷四十一記宋郭忠恕《汗簡》「其分部從《說文》之舊，所徵引古文凡七十一家」。Follows Shuowen Jiezi's radical arrangement to compile archaic script forms from 71 sources (Siku Zongmu 41)."},
    {"citing": "shuowen-xiaoxu", "cited": "shuowen", "kind": "base", "sourceId": "siku-zongmu-41", "note": "《四庫總目》卷四十一記南唐徐鍇撰《說文繫傳》四十卷（小徐本），以許慎《說文》十五篇析為《通釋》三十卷並加考證音切。Xu Kai's Southern Tang recension and 40-juan commentary on Shuowen Jiezi (Xiao-Xu recension; Siku Zongmu 41)."},
    {"citing": "shuowen-daxu", "cited": "shuowen", "kind": "base", "sourceId": "siku-zongmu-41", "note": "《四庫總目》卷四十一記宋雍熙三年（986）詔徐鉉等校定《說文解字》三十卷並增「新附字」，為後世通行之大徐本。Northern Song official 986 recension of Shuowen Jiezi by Xu Xuan et al. (Da-Xu recension) with newly appended characters (Siku Zongmu 41)."},
    {"citing": "shuowen-daxu", "cited": "tangyun", "kind": "derived", "sourceId": "siku-zongmu-41", "note": "《四庫總目》卷四十一明言徐鉉校定《說文》「音切則一以孫愐《唐韻》為定」。Supplies standard fanqie readings throughout the Da-Xu recension directly from Sun Mian's Tangyun (Siku Zongmu 41)."},
    {"citing": "fugubian", "cited": "shuowen", "kind": "base", "sourceId": "siku-zongmu-41", "note": "《四庫總目》卷四十一記宋張有《復古編》「根據《說文解字》以辨俗體之訛，以四聲分隸諸字，於正體用篆書」。Bases its orthodox seal-script standard directly on Shuowen Jiezi while arranging entries by four tones (Siku Zongmu 41)."},
    {"citing": "fugubian", "cited": "ganlu", "kind": "derived", "sourceId": "siku-zongmu-41", "note": "《四庫總目》卷四十一指其別體、俗體附載注中，「猶顏元孫《干祿字書》分正、俗、通三體之例」。Follows Yan Yuansun's Ganlu Zishu convention of distinguishing orthodox, accepted, and vulgar forms (Siku Zongmu 41)."},
    {"citing": "wujing-wenzi", "cited": "zilin", "kind": "derived", "sourceId": "wujing-wenzi-xu", "note": "張參《五經文字》序例並舉呂忱《字林》「集《說文》之所漏略」與國子監書學體系。Cites Lü Chen's Zilin alongside Shuowen Jiezi as part of the Directorate of Education orthographic standard (776 preface)."},
    {"citing": "wujing-wenzi", "cited": "jingdian-shiwen", "kind": "derived", "sourceId": "wujing-wenzi-xu", "note": "張參《五經文字》序例並舉陸德明《經典釋文》以考訂五經字體音義。Draws on Lu Deming's Jingdian Shiwen alongside Shuowen and Zilin in verifying Five Classics orthography (776 preface)."},
    {"citing": "jiujing-ziyang", "cited": "wujing-wenzi", "kind": "base", "sourceId": "tang-huiyao-77", "note": "《唐會要》卷七十七載開成二年（837）唐玄度狀：「令所詳覆，多依司業張參《五經字》為准」，補錄《五經文字》未載之九經疑闕字體為《新加九經字樣》一卷。Supplements Zhang Shen's Wujing Wenzi for the Kaicheng Stone Classics (837 memorial in Tang Huiyao 77)."},
    {"citing": "huilin-yinyi", "cited": "xuanying-yinyi", "kind": "base", "sourceId": "huilin-yinyi-xu", "note": "唐景審《一切經音義序》（大正藏 T54n2128）載慧琳撰百卷音義時「舊兩家音義合而次之，標名為異〔兩家謂玄應、慧苑等〕」，直接承收並擴編唐初玄應二十五卷《一切經音義》。Incorporates and expands Xuanying's 25-fascicle Yiqiejing Yinyi into a 100-fascicle compendium (Jing Shen's 807 preface, T54n2128)."},
    {"citing": "huilin-yinyi", "cited": "shuowen", "kind": "derived", "sourceId": "huilin-yinyi-xu", "note": "景審序明載慧琳以「玉篇、說文、字林、字統、古今正字、文字典說、開元文字音義」七家字書釋誼。Cites Shuowen Jiezi among its seven core lexical authorities for character glosses (Jing Shen's 807 preface)."},
    {"citing": "huilin-yinyi", "cited": "yupian-tradition", "kind": "derived", "sourceId": "huilin-yinyi-xu", "note": "景審序列《玉篇》為慧琳釋誼七家字書之首，《宋高僧傳》卷五亦記其引用《玉篇》。Names Yupian first among its seven core lexical authorities (Jing Shen's 807 preface; Song Gaosengzhuan 5)."},
    {"citing": "huilin-yinyi", "cited": "zilin", "kind": "derived", "sourceId": "huilin-yinyi-xu", "note": "景審序列《字林》為釋誼七家字書之一，《宋高僧傳》卷五亦記其引用《字林》。Cites Lü Chen's Zilin among its seven core lexical authorities (Jing Shen's 807 preface; Song Gaosengzhuan 5)."},
    {"citing": "huilin-yinyi", "cited": "qieyun", "kind": "derived", "sourceId": "song-gaosengzhuan-5", "note": "《宋高僧傳》卷五〈慧琳傳〉記其「引用《字林》、《字統》、《聲類》、《三蒼》、《切韻》、《玉篇》……撰成《大藏音義》一百卷」。Draws phonological glosses from the Qieyun tradition (Song Gaosengzhuan 5)."},
    {"citing": "huilin-yinyi", "cited": "sancang", "kind": "derived", "sourceId": "song-gaosengzhuan-5", "note": "《宋高僧傳》卷五〈慧琳傳〉記其引用《三蒼》，保存大量唐以前古字書佚文。Preserves early lexical glosses from Sancang (Song Gaosengzhuan 5)."},
    {"citing": "huilin-yinyi", "cited": "shenglei", "kind": "derived", "sourceId": "song-gaosengzhuan-5", "note": "《宋高僧傳》卷五〈慧琳傳〉記其引用李登《聲類》。Cites Li Deng's Shenglei for phonetic and lexical glosses (Song Gaosengzhuan 5)."},
    {"citing": "xilin-yinyi", "cited": "huilin-yinyi", "kind": "base", "sourceId": "xilin-yinyi-xu", "note": "遼希麟《續一切經音義》自序（大正藏 T54n2129）述慧琳百卷依《開元釋教錄》編成，「自開元錄後，相繼翻傳經論及拾遺律傳等……總二百六十六卷，二十五帙，前音未載，今續者是也」。Directly continues Huilin's 100-fascicle Yiqiejing Yinyi for 266 fascicles of post-Kaiyuan translations and supplements (Xilin's preface, T54n2129)."},
    {"citing": "yunji", "cited": "shenglei", "kind": "derived", "sourceId": "weishu-jiangshi", "note": "《魏書·江式傳》載延昌三年（514）論書表：「忱弟靜別放故左校令李登《聲類》之法，作《韻集》五卷，宮商角徵羽各為一篇。」Imitates Li Deng's five-note rhyme framework from Shenglei (Weishu, Jiang Shi's 514 memorial)."},
    {"citing": "qieyun", "cited": "yunji", "kind": "derived", "sourceId": "qieyun-xu", "note": "隋仁壽元年（601）陸法言《切韻》序首舉呂靜《韻集》等六家韻書「各有乖互」，遂博採「諸家音韻，古今字書」定為《切韻》五卷。Names Lü Jing's Yunji first among six earlier rhyme books whose discrepancies the 601 preface sets out to resolve when compiling Qieyun."},

    # Classical backbone
    {"citing": "ktb", "cited": "yyp", "kind": "base", "sourceId": "hdic", "note": "Kūkai's Heian abridgement of Gu Yewang's Original Yupian."},
    {"citing": "sunqiang-yupian", "cited": "yyp", "kind": "base", "sourceId": "syp-xu", "note": "唐上元元年歲次甲戌（674）孫強增字減注本，承梁大同九年（543）顧野王《原本玉篇》。Tang Shangyuan 1 (674) expanded and abridged redaction of Gu Yewang's Original Yupian (543)."},
    {"citing": "syp", "cited": "sunqiang-yupian", "kind": "base", "sourceId": "syp-xu", "note": "北宋大中祥符六年（1013）陳彭年等奉敕據唐孫強增字本重修為《大廣益會玉篇》。Northern Song official revision (1013) expanding Tang Sun Qiang's Shangyuan 1 (674) Yupian."},
    {"citing": "wagokuhen", "cited": "syp", "kind": "base", "sourceId": "nakada-kita-1966", "note": "室町至江戶時代漢和部首字書總稱（長享三年1489寫本至慶長・寬永《新刊倭玉篇》整版本），收字與部首體系主要依託宋《大廣益會玉篇》並附片假名音訓。Muromachi–Edo Japanese radical-dictionary tradition (1489 Chōkyō MS through Keichō and Kan'ei woodblock editions such as Shinkan Wagokuhen), basing its headwords and radical structure chiefly on Song Daguang Yihui Yupian with katakana on/kun readings."},
    {"citing": "wagokuhen", "cited": "tsj", "kind": "derived", "sourceId": "nakada-kita-1966", "note": "和訓與收字亦受平安古辭書《新撰字鏡》影響（中田祝夫・北恭昭 1966）。Incorporates Japanese kun-readings and headwords from Heian Shinsen Jikyō."},
    {"citing": "wagokuhen", "cited": "krm", "kind": "derived", "sourceId": "nakada-kita-1966", "note": "和訓與收字承襲平安古辭書《類聚名義抄》（中田祝夫・北恭昭 1966）。Draws Japanese kun-readings and headwords from Heian Ruiju Myōgishō."},
    {"citing": "wagokuhen", "cited": "longkan", "kind": "derived", "sourceId": "nakada-kita-1966", "note": "俗字異體與字音亦參取遼代《龍龕手鏡》（中田祝夫・北恭昭 1966）。Draws variant forms and readings from Liao Longkan Shoujing."},
    {"citing": "qie2", "cited": "qieyun", "kind": "base", "sourceId": "suzukish-qieyun", "note": "大英圖書館藏敦煌寫本S.2055（切二），存1,034字，載唐儀鳳二年（677）長孫訥言箋注序及陸法言《切韻》殘卷（切韻諸本輯覽）。Dunhuang manuscript S.2055 (Qie II, British Library; 1,034 entries in Suzuki's parallel edition), transmitting Lu Fayan's Qieyun with Changsun Nayan's 677 preface and glosses."},
    {"citing": "qie3", "cited": "qieyun", "kind": "base", "sourceId": "suzukish-qieyun", "note": "大英圖書館藏敦煌寫本S.2071（切三），存8,077字，為敦煌所出最完整之《切韻》箋注系寫本之一（切韻諸本輯覽）。Dunhuang manuscript S.2071 (Qie III, British Library; 8,077 entries in Suzuki's parallel edition), the most extensive surviving Dunhuang witness of the Qieyun recension."},
    {"citing": "wang1", "cited": "qieyun", "kind": "base", "sourceId": "suzukish-qieyun", "note": "法國國家圖書館藏敦煌寫本P.2011（王一），為王仁昫《刊謬補缺切韻》敦煌殘卷（切韻諸本輯覽）。Dunhuang manuscript P.2011 (Wang I, BnF Paris), a fragmentary witness of Wang Renxu's Kanmiu Buque Qieyun revising Lu Fayan's Qieyun."},
    {"citing": "wang2", "cited": "qieyun", "kind": "base", "sourceId": "suzukish-qieyun", "note": "北京故宮博物院藏《刊謬補缺切韻》殘卷（王二；學界亦多歸為裴務齊正字本系，切韻諸本輯覽並列對照）。Palace Museum manuscript Wang II, a Tang Qieyun revision traditionally grouped with Wang Renxu's Kanmiu Buque Qieyun (often linked to Pei Wuqi's Zhengziben recension)."},
    {"citing": "wang3", "cited": "qieyun", "kind": "base", "sourceId": "tshet-uinh", "note": "Tang revision and expansion of Lu Fayan's Qieyun (601)."},
    {"citing": "tangyun", "cited": "qieyun", "kind": "base", "sourceId": "tangyun-xu", "note": "唐天寶十載（751）孫愐補訂陸法言《切韻》成《唐韻》。Tang Tianbao 10 (751) expansion and revision of Lu Fayan's Qieyun (601)."},
    {"citing": "guangyun", "cited": "qieyun", "kind": "base", "sourceId": "tshet-uinh", "note": "Northern Song official redaction of the Qieyun / Tangyun rhyme-book tradition."},
    {"citing": "guangyun", "cited": "tangyun", "kind": "base", "sourceId": "tshet-uinh", "note": "Direct Song expansion of Sun Mian's Tangyun."},
    {"citing": "libu-yunlue", "cited": "guangyun", "kind": "derived", "sourceId": "siku-wuyin-jixun", "note": "《五音集韻》提要載：《廣韻》獨用同用之注「下迄宋景祐四年〔1037〕功令之所遵用……及《禮部韻略》頒行，始因賈昌朝請改併韻窄十有三處」。Promulgated in Jingyou 4 (1037) as the official examination rhyme standard succeeding Guangyun, revising adjacent-use (同用) groupings across 13 narrow rhymes on Jia Changchao's petition while keeping the 206 rhyme categories."},
    {"citing": "jiyun", "cited": "guangyun", "kind": "base", "sourceId": "hydzd-fanli", "note": "Expanded Northern Song rhyme dictionary revising Guangyun."},
    {"citing": "qunjing-yinbian", "cited": "jingdian-shiwen", "kind": "base", "sourceId": "qunjing-yinbian-xu", "note": "賈昌朝《羣經音辨序》明言「惟唐陸德明《經典釋文》備載諸家音訓……既《釋文》具載，今悉取焉」，分五門系統辨析經典異讀。Systematically classifies classical multiple-reading glosses drawn primarily from Lu Deming's Jingdian Shiwen (Jia Changchao's 1039 preface)."},
    {"citing": "qunjing-yinbian", "cited": "shuowen", "kind": "derived", "sourceId": "qunjing-yinbian-xu", "note": "賈昌朝《羣經音辨序》稱「凡字之首音雖顯而經傳不載者，則依《說文》」。Consults Shuowen Jiezi for primary readings not attested in classical commentaries (Jia Changchao's 1039 preface)."},
    {"citing": "jiyun", "cited": "qunjing-yinbian", "kind": "derived", "sourceId": "qunjing-yinbian-xu", "note": "宋寶元二年（1039）中書門下牒載：「翰林學士丁度等劄子奏：昨刊修《集韻》，曾奏取賈昌朝所撰《羣經音辨》七卷，參酌修入。」Incorporated into Jiyun on Ding Du's petition during the imperial compilation (1039 Secretariat-Chancellery edict)."},
    {"citing": "leipian", "cited": "jiyun", "kind": "base", "sourceId": "hydzd-fanli", "note": "Radical-ordered companion lexicon compiled from Jiyun."},
    {"citing": "leipian", "cited": "shuowen", "kind": "quotes", "sourceId": "hydzd-fanli"},
    {"citing": "zengyun", "cited": "libu-yunlue", "kind": "base", "sourceId": "siku-zengyun", "note": "《四庫提要》載：宋毛晃因丁度《禮部韻略》收字太狹而增注（〈禹貢指南〉提要記紹興三十二年〔1162〕表進），其子毛居正校勘續增一千四百二字，世稱《增韻》。Southern Song expansion of Ding Du's Libu Yunlue by Mao Huang (1162 presentation per Siku Yugong Zhinan Tiyao), later expanded by 1,402 characters by his son Mao Juzheng."},
    {"citing": "zengyun", "cited": "guangyun", "kind": "derived", "sourceId": "siku-zengyun", "note": "《四庫提要》指「每字別出重音用《廣韻》之例」。Follows Guangyun's convention for separating multiple readings per character."},
    {"citing": "zengyun", "cited": "jiyun", "kind": "derived", "sourceId": "siku-zengyun", "note": "《四庫提要》指「每字疊收重文用《集韻》之例」。Follows Jiyun's convention for grouping graphic variants under headwords."},
    {"citing": "leiyu-pianhai", "cited": "sunqiang-yupian", "kind": "base", "sourceId": "wei-2011", "page": "pp. 160–166", "note": "金初王太、祕祥等（甲辰歲 1124 初排，大定甲申 1164 重修）排廣唐孫強本《玉篇》並按筆畫分段為《增廣類玉篇海》（魏現軍 2011；韓道昇 1208 序作「秘詳」）。Reorganizes Tang Sun Qiang's Yupian (22,872 entries) by stroke-count divisions into Leiyu Pianhai (initial compilation 1124, Dading 4 revision 1164)."},
    {"citing": "xinxiu-yupian", "cited": "leiyu-pianhai", "kind": "base", "sourceId": "liang-2004", "page": "pp. 21–26", "note": "金大定二十八年（1188）邢準據王太・祕祥等《大定甲申重修增廣類玉篇海》增修成書，卷端仍存大定甲申序（梁春勝 2004；魏現軍 2011）。Jin Dading 28 (1188) revision expanding Leiyu Pianhai and preserving its 1164 preface and Sun Qiang Yupian base."},
    {"citing": "han-wuyin-pian", "cited": "leiyu-pianhai", "kind": "base", "sourceId": "liang-2004", "page": "pp. 21–26", "note": "金明昌丙辰（1196）韓孝彥承《玉篇》《類玉篇海》舊法，改以五音三十六字母統攝部首為《五音篇》（梁春勝 2004；韓道昇 1208 序）。Reorganizes the Yupian / Leiyu Pianhai radicals under the 36 initials (five-sound order) in Mingchang 7 (1196)."},
    {"citing": "wuyin-pianhai", "cited": "han-wuyin-pian", "kind": "base", "sourceId": "wuyin-pianhai-xu", "note": "金泰和八年（1208）韓道昭承其父韓孝彥《五音篇》舊本，併部為四百四十四部並增補俗字背篇及《搜真玉鏡》等一萬二千三百四十五言成《改併五音類聚四聲篇》（韓道昇 1208 序）。Expands Han Xiaoyan's Wuyin Pian (1196), consolidating radicals to 444 and adding 12,345 characters from popular-character appendices and Souzhen Yujing in Taihe 8 (1208)."},
    {"citing": "wuyin-pianhai", "cited": "leipian", "kind": "quotes", "sourceId": "hydzd-fanli"},
    {"citing": "wuyin-pianhai", "cited": "longkan", "kind": "quotes", "sourceId": "hydzd-fanli"},
    {"citing": "wuyin-jixun", "cited": "guangyun", "kind": "base", "sourceId": "siku-wuyin-jixun", "note": "《四庫提要》云「所收之字大抵以《廣韻》為藍本」，改二百六韻為一百六十韻並以三十六母四等排比。Uses Guangyun as its primary headword base, consolidating 206 rhymes to 160 and reordering entries by 36 initials and four divisions."},
    {"citing": "wuyin-jixun", "cited": "jiyun", "kind": "derived", "sourceId": "siku-wuyin-jixun", "note": "《四庫提要》云「增入之字則以《集韻》為藍本」（五萬三千五百二十五言與《集韻》幾相合）。Draws its 27,330 added headwords directly from Jiyun."},
    {"citing": "sisheng-dengzi", "cited": "guangyun", "kind": "derived", "sourceId": "siku-zongmu-42", "note": "《四庫總目》卷四十二載其統攝《廣韻》二百六韻為內外十六攝圖並立等韻門法。Organizes the Guangyun rhyme categories into 16 rime-group tables (she) with fanqie rules (Siku Zongmu 42)."},
    {"citing": "yunjing", "cited": "guangyun", "kind": "derived", "sourceId": "riben-fangshuzhi-4", "note": "南宋紹興辛巳（1161）張麟之序刊《指微韻鏡》（後傳日本享祿・永祿刻本並入《古逸叢書》），以四十三轉四聲四等表統攝《廣韻》音系（楊守敬《日本訪書志》卷四）。Tabularizes the Guangyun Middle Chinese syllable inventory into 43 rime tables (first prefaced by Zhang Linzhi in 1161; Riben Fangshuzhi 4)."},
    {"citing": "qiyinlue", "cited": "guangyun", "kind": "derived", "sourceId": "riben-fangshuzhi-4", "note": "南宋紹興三十一年（1161）鄭樵《通志・七音略》以四十三圖表系統歸納《廣韻》四聲四等音系。Zheng Qiao's 43-table phonological compendium in Tongzhi (1161) organizing the Guangyun syllable system."},
    {"citing": "qiyinlue", "cited": "yunjing", "kind": "aligned", "sourceId": "riben-fangshuzhi-4", "note": "楊守敬《日本訪書志》卷四指《韻鏡》「蓋即鄭夾漈《七音序略》所云《七音韻鑒》者也」，二書同源於宋代四十三轉等韻圖體系。Parallel 43-table rime-table witness sharing the same Song Qiyin Yunjian archetype as Yunjing (Riben Fangshuzhi 4)."},
    {"citing": "qieyun-zhizhangtu", "cited": "jiyun", "kind": "derived", "sourceId": "siku-zongmu-42", "note": "《四庫總目》卷四十二引原序稱「因《集韻》而成是圖」，以三十六字母科別清濁為二十圖。Arranges Jiyun syllables into 20 rime tables by the 36 initials and voiced/voiceless classes (Siku Zongmu 42)."},
    {"citing": "qieyun-zhizhangtu", "cited": "guangyun", "kind": "derived", "sourceId": "siku-zongmu-42", "note": "《四庫總目》卷四十二載元邵光祖《檢例》據《廣韻》音切補定二十圖與代字。Paired with Shao Guangzu's guide keying its 20 tables directly to Guangyun fanqie readings (Siku Zongmu 42)."},
    {"citing": "qieyun-zhinan", "cited": "sisheng-dengzi", "kind": "base", "sourceId": "siku-zongmu-42", "note": "《四庫總目》卷四十二引元後至元丙子（1336）熊澤民序，述劉鑑承《四聲等子》十六攝圖之制改編並附《門法玉鑰匙》為《經史正音切韻指南》。Revises the 16-she rime-table framework of Sisheng Dengzi in 1336 with expanded fanqie rule keys (Siku Zongmu 42)."},
    {"citing": "yunhui", "cited": "libu-yunlue", "kind": "base", "sourceId": "siku-yunhui", "note": "《四庫提要》云「此書以《禮部韻略》為主，而佐以毛晃、劉淵所增併」。Takes Libu Yunlue as its primary base, adopting Liu Yuan's merged rhyme groupings."},
    {"citing": "yunhui", "cited": "zengyun", "kind": "derived", "sourceId": "siku-yunhui", "note": "《四庫提要》云「佐以毛晃、劉淵所增併」。Incorporates Mao Huang's Zengyun expansions and annotations."},
    {"citing": "yunhui", "cited": "wuyin-jixun", "kind": "derived", "sourceId": "siku-yunhui", "note": "《四庫提要》云「字紐遵韓氏法」，沿用《五音集韻》七音四等三十六母排字體例。Adopts Han Daozhao's 36-initial and four-division ordering of homophone groups from Wuyin Jiyun."},
    {"citing": "hongwu-zhengyun", "cited": "zengyun", "kind": "base", "sourceId": "siku-hongwu-zhengyun", "note": "《四庫提要》云「其注釋一以毛晃《增韻》為藁本，而稍以他書損益之」。Takes Mao Huang's Zengyun as its primary gloss draft while consolidating rhymes into 76 groups."},
    {"citing": "dongguk-jeongun", "cited": "hongwu-zhengyun", "kind": "derived", "sourceId": "joseon-lexica-bib", "note": "朝鮮世宗三十年（1448）申叔舟等奉敕頒行，效法明代《洪武正韻》規範正音之體例以訓民正音標定朝鮮標準漢字音。Joseon royal standard rhyme dictionary (1448) modeled on the prescriptive framework of Ming Hongwu Zhengyun."},
    {"citing": "dongguk-jeongun", "cited": "yunhui", "kind": "derived", "sourceId": "joseon-lexica-bib", "note": "收字與音韻分析廣泛參據元代《古今韻會舉要》。Draws headwords and phonological structure from Yuan Gujin Yunhui Juyao."},
    {"citing": "unhoe-okpyeon", "cited": "yunhui", "kind": "base", "sourceId": "joseon-lexica-bib", "note": "朝鮮中宗三十一年（1536）崔世珍撰，為元《古今韻會舉要》編製之部首檢字索引（玉篇）。Choe Sejin's 1536 radical index enabling lookup of characters in Gujin Yunhui Juyao."},
    {"citing": "gyujang-jeonun", "cited": "hongwu-zhengyun", "kind": "derived", "sourceId": "joseon-lexica-bib", "note": "朝鮮正祖二十年（1796）奎章閣奉敕編刊，參校明《洪武正韻》與東國漢字音成官定韻書。Royal Joseon rhyme book (1796) reconciling Korean Sino-Korean readings with Ming Hongwu Zhengyun."},
    {"citing": "gyujang-jeonun", "cited": "yunhui", "kind": "derived", "sourceId": "joseon-lexica-bib", "note": "韻部與音切亦參據《古今韻會舉要》。Draws rhyme organization and readings from Gujin Yunhui Juyao."},
    {"citing": "jeonun-okpyeon", "cited": "gyujang-jeonun", "kind": "base", "sourceId": "joseon-lexica-bib", "note": "朝鮮正祖朝與《奎章全韻》配套編纂之部首字典，以便檢索《奎章全韻》所收漢字音義。Companion radical dictionary to Gyujang Jeonun, indexing its headwords and readings."},
    {"citing": "jeonun-okpyeon", "cited": "kangxi", "kind": "derived", "sourceId": "joseon-lexica-bib", "note": "採用《康熙字典》二百一十四部首編排字頭。Adopts the 214-radical system of the Kangxi Dictionary."},
    {"citing": "yunlue-yitong", "cited": "yupian-tradition", "kind": "derived", "sourceId": "yunlue-yitong-xu", "note": "正統七年（1442）蘭茂自序與凡例以《玉篇》《廣韻》簡帙浩繁為由，去繁就簡並以《早梅詩》二十字母重編《韻略易通》。Abridges and reorganizes headwords from the Yupian tradition under the 20 Zaomeishi initials (1442 preface and editorial notes)."},
    {"citing": "yunlue-yitong", "cited": "guangyun", "kind": "derived", "sourceId": "yunlue-yitong-xu", "note": "凡例明言「《廣韻》即字之聲而尋其文……數十萬言難於周覽」，簡併為二十韻部以切近明代官話音系。Condenses Guangyun's phonological inventory into 20 rhymes tailored to Ming Mandarin (1442 editorial notes)."},
    {"citing": "yunlue-huitong", "cited": "yunlue-yitong", "kind": "base", "sourceId": "lu-zhiwei-1947", "note": "明崇禎十五年（1642）畢拱辰以蘭茂《韻略易通》為底本增刪修訂，沿用《早梅詩》二十聲母並歸併二十韻為十六韻部（陸志韋 1947《燕京學報》第33期）。Revises Lan Mao's Yunlue Yitong in Chongzhen 15 (1642), retaining the 20 Zaomeishi initials while merging 20 rhymes into 16 (Lu Zhiwei 1947)."},
    {"citing": "guangya-shuzheng", "cited": "guangya", "kind": "base", "sourceId": "qingshigao-481", "note": "《清史稿》卷四百八十一載王念孫「撰《廣雅疏證》……就古音以求古義……蓋藉張揖之書以納諸說」，嘉慶元年（1796）成書。Philological commentary on Zhang Yi's Guangya using Old Chinese phonology to trace etymological families (Qingshigao 481)."},
    {"citing": "erya-zhengyi", "cited": "erya", "kind": "base", "sourceId": "qingshigao-481", "note": "《清史稿》卷四百八十一載邵晉涵以邢疏淺陋，「乃別為《正義》二十卷，以郭璞為宗，而兼採舍人、樊、劉、李、孫諸家」（乾隆五十三年 1788 刊成）。Shao Jinhan's 20-juan philological commentary on Erya (1788), grounding Guo Pu's glosses in pre-Tang exegetical fragments (Qingshigao 481)."},
    {"citing": "erya-yishu", "cited": "erya", "kind": "base", "sourceId": "qingshigao-482", "note": "《清史稿》卷四百八十二載郝懿行著《爾雅義疏》十九卷（道光二年 1822 卒前定稿），「於古訓同異、名物疑似，必詳加辨論，疏通證明」。Hao Yixing's 19-juan commentary on Erya (completed by 1822), combining phonological etymology with empirical botanical and zoological observation (Qingshigao 482)."},
    {"citing": "erya-yishu", "cited": "erya-zhengyi", "kind": "derived", "sourceId": "qingshigao-482", "note": "《清史稿》卷四百八十二引郝懿行語：「邵晉涵《爾雅正義》蒐輯較廣，然聲音訓詁之原，尚多壅閡……今余作《義疏》，於字借聲轉處，詞繁不殺，殆欲明其所以然。」Builds upon and critiques Shao Jinhan's Erya Zhengyi with phonological-etymological analysis (Qingshigao 482)."},
    {"citing": "guangya-shuzheng", "cited": "erya", "kind": "derived", "sourceId": "qingshigao-481", "note": "《清史稿》卷四百八十一稱其「引伸觸類，擴充於《爾雅》、《說文》，無所不達」。Systematically cross-references and extends lexical glosses from Erya (Qingshigao 481)."},
    {"citing": "guangya-shuzheng", "cited": "shuowen", "kind": "derived", "sourceId": "qingshigao-481", "note": "《清史稿》卷四百八十一稱其「引伸觸類，擴充於《爾雅》、《說文》，無所不達」。Systematically cross-references and extends lexical glosses from Shuowen Jiezi (Qingshigao 481)."},
    {"citing": "shuowen-duanzhu", "cited": "shuowen", "kind": "base", "sourceId": "qingshigao-481", "note": "《清史稿》卷四百八十一載段玉裁「積數十年精力，專說《說文》，著《說文解字注》三十卷」（嘉慶二十年 1815 刊成），以形統音義並辨本義與假借。Duan Yucai's 30-juan philological commentary on Shuowen Jiezi (printed 1815), uniting graphic structure, Old Chinese phonology, and primary vs. loan senses (Qingshigao 481)."},
    {"citing": "shuowen-tongxun-dingsheng", "cited": "shuowen", "kind": "base", "sourceId": "qingshigao-481", "note": "《清史稿》卷四百八十一載朱駿聲「受許氏《說文》……著《說文通訓定聲》」（道光十三年 1833 成書），改按古音十八部諧聲聲符重編《說文》並辨轉注假借。Reorganizes Shuowen Jiezi by 18 Old Chinese rhyme groups and phonetic series (completed 1833; Qingshigao 481)."},
    {"citing": "shuowen-yizheng", "cited": "shuowen", "kind": "base", "sourceId": "qingshigao-481", "note": "《清史稿》卷四百八十一載桂馥四十年間「日取許氏《說文》與諸經之義相疏證，為《說文義證》五十卷」（嘉慶十年 1805 卒前定稿，咸豐二年 1852 刊行），專臚古籍以佐許說。Gui Fu's 50-juan evidentiary commentary on Shuowen Jiezi (completed by 1805, printed 1852), amassing classical parallels to corroborate Xu Shen's glosses (Qingshigao 481)."},
    {"citing": "shuowen-judou", "cited": "shuowen", "kind": "base", "sourceId": "qingshigao-482", "note": "《清史稿》卷四百八十二載王筠著《說文句讀》三十卷（道光三十年 1850 刊成），折衷諸家以疏解許說。Wang Yun's 30-juan synthesis commentary on Shuowen Jiezi (1850; Qingshigao 482)."},
    {"citing": "shuowen-judou", "cited": "shuowen-duanzhu", "kind": "derived", "sourceId": "qingshigao-482", "note": "《清史稿》卷四百八十二載王筠評桂、段得失，「乃採桂、段諸家之說，著《說文句讀》三十卷」。Synthesizes and critiques Duan Yucai's Shuowen Jiezi Zhu (Qingshigao 482)."},
    {"citing": "shuowen-judou", "cited": "shuowen-yizheng", "kind": "derived", "sourceId": "qingshigao-482", "note": "《清史稿》卷四百八十二載王筠「採桂、段諸家之說，著《說文句讀》三十卷」，取資桂馥《說文義證》博證古籍之長。Draws on Gui Fu's Shuowen Jiezi Yizheng alongside Duan Yucai's commentary (Qingshigao 482)."},
    {"citing": "pianyunguazhu", "cited": "wuyin-pianhai", "kind": "derived", "sourceId": "oi-2024", "page": "p. 3", "note": "明弘治十一年（1498）序釋真空編，為《五音篇海》《五音集韻》之附錄；其〈第三・檢篇海捷法〉以歌訣依筆畫大序檢索四百四十四部（大居司 2024）。Compiled as an appendix to Wuyin Pianhai and Wuyin Jiyun (1498 preface); chapter 3 (檢篇海捷法) indexes Wuyin Pianhai's 444 radicals in rough stroke order in verse (Oi 2024, p. 3)."},
    {"citing": "pianyunguazhu", "cited": "wuyin-jixun", "kind": "derived", "sourceId": "oi-2024", "page": "p. 3", "note": "明弘治十一年（1498）序釋真空編，為《五音篇海》《五音集韻》配套之附錄（大居司 2024）。Compiled as a companion appendix to Wuyin Pianhai and Wuyin Jiyun (Oi 2024, p. 3)."},
    {"citing": "hongwu-yujian", "cited": "hongwu-zhengyun", "kind": "base", "sourceId": "oi-2024", "page": "p. 3", "note": "張士佩萬曆二年（1574）序《洪武正韻玉鍵》為《洪武正韻》部首檢字索引（起自水部，非依部首筆畫排序；何湛之序云「有《玉鍵》因形分韻，猝索稱便」）。Radical index to Hongwu Zhengyun compiled by Zhang Shipei (1574 preface; non-stroke-ordered radical table beginning with 水部)."},
    {"citing": "hongwu-huibian", "cited": "hongwu-zhengyun", "kind": "base", "sourceId": "hongwu-huibian-xu", "note": "以《洪武正韻》收字與音義為底本，改按部首與筆畫重編四卷。Reorganizes Hongwu Zhengyun's headwords, readings, and glosses into a four-juan radical-and-stroke dictionary."},
    {"citing": "hongwu-huibian", "cited": "hongwu-yujian", "kind": "derived", "sourceId": "hongwu-huibian-xu", "note": "周家棟《凡例》明言「是編部本《玉鍵》，而直以其數匯之」，借鑒其簡化部首理念並改為部首（全240部，含末尾雜部）與部內收字雙向依筆畫排列。Explicitly cites Yujian as the inspiration for reducing radical counts while reordering both radicals (240 including a trailing miscellaneous section) and entries by stroke count (Oi 2024, p. 3)."},
    {"citing": "zihui", "cited": "hongwu-zhengyun", "kind": "base", "sourceId": "zihui-fanli", "note": "凡例一：「字宗《正韻》，已得其概。」Adopts Hongwu Zhengyun as its primary headword base."},
    {"citing": "zihui", "cited": "shuowen", "kind": "derived", "sourceId": "zihui-fanli", "note": "凡例一：「而增以《說文》。」Supplements headwords and definitions from Shuowen Jiezi."},
    {"citing": "zihui", "cited": "yunhui", "kind": "derived", "sourceId": "zihui-fanli", "note": "凡例一：「參以《韻會》。」Cross-references Gujin Yunhui Juyao for headwords and readings."},
    {"citing": "zihui", "cited": "hp-xiangjiao-pianhai", "kind": "derived", "sourceId": "wu-zheng-2016", "page": "pp. 254–258", "note": "《字彙》非《洪武正韻》收字之音切主要取資《重刊詳校篇海》（吳萍・鄭賢章 2016），正文釋義亦見其影響（周艷紅 2016）。Supplies the bulk of Zihui's fanqie and direct-sound readings for characters absent from Hongwu Zhengyun (Wu & Zheng 2016), with textual influence also documented in Zhou (2016)."},
    {"citing": "zhengzitong", "cited": "zihui", "kind": "base", "sourceId": "kangxi-fanli", "note": "Revises and expands Mei Yingzuo's Zihui (214 radicals)."},
    {"citing": "zihuibu", "cited": "zihui", "kind": "base", "sourceId": "kangxi-fanli", "note": "Supplementing rare, variant, and archaic characters omitted from Zihui."},
    {"citing": "zihuibu", "cited": "hp-pianhai-leibian", "kind": "quotes", "sourceId": "kangxi-fanli"},

    # Kangxi Zidian (1716)
    {"citing": "kangxi", "cited": "shuowen", "kind": "quotes", "sourceId": "kangxi-fanli"},
    {"citing": "kangxi", "cited": "syp", "kind": "quotes", "sourceId": "kangxi-fanli"},
    {"citing": "kangxi", "cited": "guangyun", "kind": "quotes", "sourceId": "kangxi-fanli"},
    {"citing": "kangxi", "cited": "jiyun", "kind": "quotes", "sourceId": "kangxi-fanli"},
    {"citing": "kangxi", "cited": "yunhui", "kind": "quotes", "sourceId": "kangxi-fanli"},
    {"citing": "kangxi", "cited": "hongwu-zhengyun", "kind": "quotes", "sourceId": "kangxi-fanli"},
    {"citing": "kangxi", "cited": "zihui", "kind": "base", "sourceId": "kangxi-fanli", "note": "Adopts the 214-radical system of Zihui and Zhengzitong."},
    {"citing": "kangxi", "cited": "zhengzitong", "kind": "base", "sourceId": "kangxi-fanli"},
    {"citing": "kangxi", "cited": "zihuibu", "kind": "quotes", "sourceId": "kangxi-fanli", "note": "Sources its 補遺 and 備考 appendices heavily from Zihuibu."},

    # Qing–Republican lexicographical bridges (Ziguan 1775, Jingji Zuangu 1798, Ciyuan 1915, Shuowen Gulin 1928, Cihai 1936)
    {"citing": "ziguan", "cited": "kangxi", "kind": "base", "sourceId": "ziguan-fanli", "note": "清乾隆四十年（1775）王錫侯以《康熙字典》收字繁富而難檢，依天文、地理、人事、物類四大類重編四十卷。Reorganizes Kangxi Dictionary headwords into four thematic classes (Qianlong 40, 1775)."},
    {"citing": "jingji-zuangu", "cited": "erya", "kind": "quotes", "sourceId": "jingji-zuangu-fanli", "note": "專輯唐以前經傳與小學古訓，首重《爾雅》。Compiles pre-Tang classical glosses beginning with Erya."},
    {"citing": "jingji-zuangu", "cited": "fangyan", "kind": "quotes", "sourceId": "jingji-zuangu-fanli", "note": "系統輯錄《方言》訓詁。Systematically excerpts glosses from Fangyan."},
    {"citing": "jingji-zuangu", "cited": "shuowen", "kind": "quotes", "sourceId": "jingji-zuangu-fanli", "note": "系統輯錄《說文解字》說解。Systematically excerpts glosses from Shuowen Jiezi."},
    {"citing": "jingji-zuangu", "cited": "shiming", "kind": "quotes", "sourceId": "jingji-zuangu-fanli", "note": "系統輯錄《釋名》聲訓。Systematically excerpts paronomastic glosses from Shiming."},
    {"citing": "jingji-zuangu", "cited": "guangya", "kind": "quotes", "sourceId": "jingji-zuangu-fanli", "note": "系統輯錄《廣雅》訓詁。Systematically excerpts glosses from Guangya."},
    {"citing": "jingji-zuangu", "cited": "jingdian-shiwen", "kind": "quotes", "sourceId": "jingji-zuangu-fanli", "note": "系統輯錄陸德明《經典釋文》音義。Systematically excerpts phonetic and semantic glosses from Jingdian Shiwen."},
    {"citing": "jingji-zuangu", "cited": "xuanying-yinyi", "kind": "quotes", "sourceId": "jingji-zuangu-fanli", "note": "輯錄唐玄應《一切經音義》所存古訓。Excerpts early lexical glosses preserved in Xuanying's Yiqiejing Yinyi."},
    {"citing": "jingji-zuangu", "cited": "huilin-yinyi", "kind": "quotes", "sourceId": "jingji-zuangu-fanli", "note": "輯錄唐慧琳《一切經音義》所存古訓。Excerpts early lexical glosses preserved in Huilin's Yiqiejing Yinyi."},
    {"citing": "ciyuan", "cited": "kangxi", "kind": "derived", "sourceId": "ciyuan-cihai-bib", "note": "沿用《康熙字典》二百一十四部首，收單字與古今詞語（商務印書館1915）。Follows the 214-radical Kangxi arrangement while expanding into a modern encyclopedic word dictionary (Commercial Press, 1915)."},
    {"citing": "shuowen-gulin", "cited": "shuowen-daxu", "kind": "base", "sourceId": "shuowen-gulin-xu", "note": "以大徐本《說文解字》為底本，於每字下全文剪貼歷代百八十二家校注。Uses the Song Da-Xu recension as its base text and collates 182 commentaries under every headword."},
    {"citing": "shuowen-gulin", "cited": "shuowen-xiaoxu", "kind": "derived", "sourceId": "shuowen-gulin-xu", "note": "全文收錄南唐徐鍇《說文解字繫傳》（小徐本）。Reproduces Xu Kai's Shuowen Jiezi Xizhuan (Xiao-Xu recension) in full."},
    {"citing": "shuowen-gulin", "cited": "shuowen-duanzhu", "kind": "derived", "sourceId": "shuowen-gulin-xu", "note": "全文收錄段玉裁《說文解字注》。Reproduces Duan Yucai's Shuowen Jiezi Zhu in full."},
    {"citing": "shuowen-gulin", "cited": "shuowen-yizheng", "kind": "derived", "sourceId": "shuowen-gulin-xu", "note": "全文收錄桂馥《說文解字義證》。Reproduces Gui Fu's Shuowen Jiezi Yizheng in full."},
    {"citing": "shuowen-gulin", "cited": "shuowen-tongxun-dingsheng", "kind": "derived", "sourceId": "shuowen-gulin-xu", "note": "全文收錄朱駿聲《說文通訓定聲》。Reproduces Zhu Junsheng's Shuowen Tongxun Dingsheng in full."},
    {"citing": "shuowen-gulin", "cited": "shuowen-judou", "kind": "derived", "sourceId": "shuowen-gulin-xu", "note": "全文收錄王筠《說文句讀》。Reproduces Wang Jun's Shuowen Judou in full."},
    {"citing": "cihai", "cited": "zhonghua-dazidian", "kind": "derived", "sourceId": "ciyuan-cihai-bib", "note": "中華書局（1936）在《中華大字典》單字體例基礎上擴編為綜合性大型辭書。Builds on Zhonghua Shuju's Zhonghua Da Zidian character framework (1936)."},
    {"citing": "cihai", "cited": "ciyuan", "kind": "derived", "sourceId": "ciyuan-cihai-bib", "note": "參酌《辭源》體例並補強百科詞目與出處核證。Draws upon Ciyuan's modern word-dictionary format while expanding encyclopedic entries and source verification."},
    {"citing": "cihai", "cited": "kangxi", "kind": "derived", "sourceId": "ciyuan-cihai-bib", "note": "初版沿用《康熙字典》二百一十四部首排列單字。First edition (1936) retains the 214-radical Kangxi ordering."},

    # Jiaguwen Zidian (1989)
    {"citing": "jiaguwen-zidian", "cited": "shuowen", "kind": "derived", "sourceId": "jiaguwen-zidian-fanli", "page": "p. 1", "note": "凡例四：「各字均按《說文解字》分部別居，並冠《說文》篆文於每字之首，以資醒目。」Arranges oracle-bone entries by Shuowen Jiezi's 540 radicals and prefixes each entry with its Shuowen seal form (Editorial Notes, p. 1)."},
    {"citing": "jiaguwen-zidian", "cited": "shuowen-daxu", "kind": "quotes", "sourceId": "jiaguwen-zidian-fanli", "page": "p. 2", "note": "凡例十：「所引《說文》內容，或只摘引有關部分……引書以大徐本為主。」Uses Xu Xuan's Da-Xu recension as the primary text when citing Shuowen Jiezi (Editorial Notes, p. 2)."},
    {"citing": "jiaguwen-zidian", "cited": "shuowen-duanzhu", "kind": "quotes", "sourceId": "jiaguwen-zidian-fanli", "page": "p. 2", "note": "凡例十：「但段注本有顯著可取者則據段注本。」Adopts Duan Yucai's Shuowen Jiezi Zhu where its textual or exegetical readings are preferable (Editorial Notes, p. 2)."},

    # Hanyu Da Zidian (1986–1990)
    {"citing": "hydzd", "cited": "shuowen", "kind": "quotes", "sourceId": "hydzd-fanli"},
    {"citing": "hydzd", "cited": "syp", "kind": "quotes", "sourceId": "hydzd-fanli"},
    {"citing": "hydzd", "cited": "guangyun", "kind": "quotes", "sourceId": "hydzd-fanli"},
    {"citing": "hydzd", "cited": "jiyun", "kind": "quotes", "sourceId": "hydzd-fanli"},
    {"citing": "hydzd", "cited": "leipian", "kind": "quotes", "sourceId": "hydzd-fanli"},
    {"citing": "hydzd", "cited": "longkan", "kind": "quotes", "sourceId": "hydzd-fanli"},
    {"citing": "hydzd", "cited": "wuyin-pianhai", "kind": "quotes", "sourceId": "hydzd-fanli"},
    {"citing": "hydzd", "cited": "zihui", "kind": "quotes", "sourceId": "hydzd-fanli"},
    {"citing": "hydzd", "cited": "zhengzitong", "kind": "quotes", "sourceId": "hydzd-fanli"},
    {"citing": "hydzd", "cited": "zihuibu", "kind": "quotes", "sourceId": "hydzd-fanli"},
    {"citing": "hydzd", "cited": "kangxi", "kind": "quotes", "sourceId": "hydzd-fanli"},
    {"citing": "zhonghua-dazidian", "cited": "kangxi", "kind": "base", "sourceId": "zhonghua-dazidian-bib", "note": "民國四年（1915）中華書局刊行，沿用《康熙字典》二百一十四部首，訂正訛誤二千餘條並增補近代新字至四萬八千餘字。Revises and expands the Kangxi Dictionary (214 radicals) to ~48,000 headwords, correcting over 2,000 errors (Zhonghua Shuju, 1915)."},
    {"citing": "zhonghua-dazidian", "cited": "jiyun", "kind": "derived", "sourceId": "zhonghua-dazidian-bib", "note": "反切音讀兼採《集韻》舊切與直音。Draws traditional fanqie pronunciations from Jiyun alongside direct-sound glosses."},
    {"citing": "dai-kanwa", "cited": "kangxi", "kind": "base", "sourceId": "daikanwa-bib", "note": "諸橋轍次編、大修館書店刊（1955–1960），沿用《康熙字典》二百一十四部首體系，收親字約五萬字。Morohashi Tetsuji's monumental Sino-Japanese dictionary (Taishūkan Shoten, 1955–1960), organized by the 214 Kangxi radicals (~50,000 headwords)."},
    {"citing": "dai-kanwa", "cited": "shuowen", "kind": "derived", "sourceId": "daikanwa-bib", "note": "字形溯源與篆文解說系統徵引《說文解字》。Systematically cites Shuowen Jiezi for seal forms and structural analyses."},
    {"citing": "zhongwen-dacidian", "cited": "dai-kanwa", "kind": "base", "sourceId": "daikanwa-bib", "note": "臺北中國文化研究所（1962–1968）編纂，直接參酌諸橋轍次《大漢和辞典》體例與收字擴編而成。Taipei comprehensive dictionary (1962–1968, ~49,900 headwords) compiled directly upon Morohashi's Dai Kan-Wa Jiten."},
    {"citing": "zhongwen-dacidian", "cited": "kangxi", "kind": "derived", "sourceId": "daikanwa-bib", "note": "沿用《康熙字典》二百一十四部首與字頭體系。Retains the 214-radical Kangxi Dictionary organization and headword inventory."},

    # Zhonghua Zihai (1994)
    {"citing": "zhonghua-zihai", "cited": "shuowen", "kind": "quotes", "sourceId": "zhzh-shuoming"},
    {"citing": "zhonghua-zihai", "cited": "syp", "kind": "quotes", "sourceId": "zhzh-shuoming"},
    {"citing": "zhonghua-zihai", "cited": "guangyun", "kind": "quotes", "sourceId": "zhzh-shuoming"},
    {"citing": "zhonghua-zihai", "cited": "jiyun", "kind": "quotes", "sourceId": "zhzh-shuoming"},
    {"citing": "zhonghua-zihai", "cited": "longkan", "kind": "quotes", "sourceId": "zhzh-shuoming"},
    {"citing": "zhonghua-zihai", "cited": "wuyin-pianhai", "kind": "quotes", "sourceId": "zhzh-shuoming"},
    {"citing": "zhonghua-zihai", "cited": "hp-pianhai-leibian", "kind": "quotes", "sourceId": "zhzh-shuoming"},
    {"citing": "zhonghua-zihai", "cited": "zihui", "kind": "quotes", "sourceId": "zhzh-shuoming"},
    {"citing": "zhonghua-zihai", "cited": "zhengzitong", "kind": "quotes", "sourceId": "zhzh-shuoming"},
    {"citing": "zhonghua-zihai", "cited": "kangxi", "kind": "quotes", "sourceId": "zhzh-shuoming"},
    {"citing": "zhonghua-zihai", "cited": "hydzd", "kind": "quotes", "sourceId": "zhzh-shuoming"},

    # Modern comprehensive & variant compendia (Hanyu Da Cidian 1993, MOE Variants 2000, Dunhuang Suzidian 2005, Hanzihai 2018)
    {"citing": "hydcd", "cited": "kangxi", "kind": "derived", "sourceId": "hydcd-fanli", "note": "單字立目與部首檢索參照《康熙字典》傳統體系。Draws on the Kangxi Dictionary headword and radical framework."},
    {"citing": "hydcd", "cited": "jingji-zuangu", "kind": "quotes", "sourceId": "hydcd-fanli", "note": "古漢語釋義與古訓溯源系統徵引《經籍簒詁》。Systematically cites Jingji Zuangu for classical glosses."},
    {"citing": "hydcd", "cited": "ciyuan", "kind": "derived", "sourceId": "hydcd-fanli", "note": "承繼並大幅擴編《辭源》古今語詞釋義體系。Expands upon Ciyuan's historical Chinese word-dictionary architecture."},
    {"citing": "hydcd", "cited": "cihai", "kind": "derived", "sourceId": "hydcd-fanli", "note": "參酌《辭海》釋義體例並專力擴充歷代語詞書證。Builds on Cihai's lexicographical conventions with exhaustive historical citations."},
    {"citing": "moe-variants", "cited": "shuowen", "kind": "quotes", "sourceId": "moe-variants-bib", "note": "逐字標引《說文解字》小篆與字形說解。Cites Shuowen Jiezi for seal forms and structural analyses across headwords."},
    {"citing": "moe-variants", "cited": "syp", "kind": "quotes", "sourceId": "moe-variants-bib", "note": "系統徵引宋本《大廣益會玉篇》異體字證。Systematically cites Song Yupian variant attestations."},
    {"citing": "moe-variants", "cited": "guangyun", "kind": "quotes", "sourceId": "moe-variants-bib", "note": "系統徵引《廣韻》字頭與異體。Systematically cites Guangyun headwords and variants."},
    {"citing": "moe-variants", "cited": "jiyun", "kind": "quotes", "sourceId": "moe-variants-bib", "note": "系統徵引《集韻》所收大量異體字。Systematically cites Jiyun's extensive variant inventory."},
    {"citing": "moe-variants", "cited": "longkan", "kind": "quotes", "sourceId": "moe-variants-bib", "note": "系統徵引《龍龕手鑑》俗體與異形字證。Systematically cites Longkan Shoujian vernacular variants."},
    {"citing": "moe-variants", "cited": "zihui", "kind": "quotes", "sourceId": "moe-variants-bib", "note": "系統徵引明梅膺祚《字彙》異體字證。Systematically cites Zihui variant forms."},
    {"citing": "moe-variants", "cited": "zhengzitong", "kind": "quotes", "sourceId": "moe-variants-bib", "note": "系統徵引《正字通》異體字證。Systematically cites Zhengzitong variant forms."},
    {"citing": "moe-variants", "cited": "kangxi", "kind": "quotes", "sourceId": "moe-variants-bib", "note": "系統徵引《康熙字典》正俗字證。Systematically cites Kangxi Dictionary attestations."},
    {"citing": "moe-variants", "cited": "zhonghua-zihai", "kind": "quotes", "sourceId": "moe-variants-bib", "note": "系統收錄並對照《中華字海》所收罕用字與異體。Systematically cross-references rare and variant forms from Zhonghua Zihai."},
    {"citing": "dunhuang-suzidian", "cited": "ganlu", "kind": "quotes", "sourceId": "dunhuang-suzidian-bib", "note": "以唐顏元孫《干祿字書》正通俗三體比勘敦煌寫卷俗字。Compares Dunhuang manuscript vernacular forms against Ganlu Zishu."},
    {"citing": "dunhuang-suzidian", "cited": "longkan", "kind": "quotes", "sourceId": "dunhuang-suzidian-bib", "note": "與遼行均《龍龕手鏡》佛經俗字互參印證。Cross-references Buddhist vernacular graphs with Longkan Shoujing."},
    {"citing": "hanzihai-2018", "cited": "zhonghua-zihai", "kind": "derived", "sourceId": "hanzihai-2018-bib", "note": "彙整並擴編《中華字海》收字至十萬餘字。Consolidates and expands the Zhonghua Zihai headword inventory past 100,000 characters."},
    {"citing": "hanzihai-2018", "cited": "hydzd", "kind": "derived", "sourceId": "hanzihai-2018-bib", "note": "兼收《漢語大字典》字頭與釋義體系。Incorporates Hanyu Da Zidian headwords and glosses."},

    # Sinosphere modern lexica (Kokuji no Jiten 1990, Goryeo Tripitaka Variants 2000, Tu dien chu Nom 2006, Hanhan Daesajeon 2008)
    {"citing": "kokuji-jiten", "cited": "dai-kanwa", "kind": "quotes", "sourceId": "kokuji-jiten-bib", "note": "系統對照諸橋《大漢和辞典》所收國字條目與解說。Cross-references kokuji headwords and glosses from Dai Kan-Wa Jiten."},
    {"citing": "kokuji-jiten", "cited": "wagokuhen", "kind": "quotes", "sourceId": "kokuji-jiten-bib", "note": "追溯《倭玉篇》等室町・江戶字書之國字書證。Traces historical kokuji attestations to Wagokuhen and Edo lexica."},
    {"citing": "goryeo-tripitaka-variants", "cited": "kangxi", "kind": "derived", "sourceId": "goryeo-tripitaka-bib", "page": "p. 18", "note": "凡例三・四明言依《康熙字典》214部首歸部排列，並以《康熙字典》字形為判別正字之第一標本。Organizes headwords by the 214 Kangxi radicals and takes Kangxi Dictionary forms as the primary orthodox standard (Editorial Notes, p. 18)."},
    {"citing": "goryeo-tripitaka-variants", "cited": "hydzd", "kind": "quotes", "sourceId": "goryeo-tripitaka-bib", "page": "p. 19", "note": "凡例四明言為反映古音參考《漢語大字典》（1993）追加反切，並據《漢語大字典》編定漢語釋義與韓國語釋義來源之一。Draws fanqie readings and Chinese glosses directly from Hanyu Da Zidian (Editorial Notes, p. 19)."},
    {"citing": "tu-dien-chu-nom-2006", "cited": "kangxi", "kind": "derived", "sourceId": "tu-dien-chu-nom-bib", "note": "沿用《康熙字典》二百一十四部首檢索體系並對照漢越字形。Uses the 214-radical Kangxi lookup system alongside Sino-Vietnamese character forms."},
    {"citing": "hanhan-daesajeon", "cited": "kangxi", "kind": "derived", "sourceId": "hanhan-daesajeon-bib", "note": "沿用《康熙字典》二百一十四部首排列體系。Follows the 214-radical Kangxi ordering."},
    {"citing": "hanhan-daesajeon", "cited": "jeonun-okpyeon", "kind": "derived", "sourceId": "hanhan-daesajeon-bib", "note": "承繼朝鮮《全韻玉篇》韓國漢字音訓與玉篇編纂傳統。Continues the Joseon Jeonun Okpyeon tradition of Korean hanja lexicography."},
    {"citing": "hanhan-daesajeon", "cited": "dai-kanwa", "kind": "derived", "sourceId": "hanhan-daesajeon-bib", "note": "參照諸橋《大漢和辞典》大型漢文辭書體例並擴收韓國漢文文獻用例。Draws on Dai Kan-Wa Jiten's encyclopedic model while expanding Korean Literary Sinitic citations."},
    {"citing": "hanhan-daesajeon", "cited": "zhongwen-dacidian", "kind": "derived", "sourceId": "hanhan-daesajeon-bib", "note": "參酌《中文大辭典》語詞釋義體例。References Zhongwen Da Cidian's lexical structure."},

    {"citing": "zihai-2026", "cited": "zhonghua-zihai", "kind": "base", "sourceId": "zihai-2026-pub", "note": "上海辭書出版社（2026）全六冊，冷玉龍、韋一心等在1994年《中華字海》（85,568字）基礎上歷時三十餘年擴編至約三十三萬字形。Direct 6-volume successor (Shanghai Lexicographical Publishing House, 2026) expanding 1994 Zhonghua Zihai (85,568 headwords) to ~330,000 character forms."},
    {"citing": "zihai-2026", "cited": "zhonghua-dazidian", "kind": "derived", "sourceId": "zihai-2026-pub", "note": "〈主要參考引用資料〉著錄《中華大字典》（陸費逵等，中華書局1978年重印1935年本）。Listed in Zihai (2026) bibliography (Zhonghua Da Zidian, 1935/1978)."},
    {"citing": "zihai-2026", "cited": "hydzd", "kind": "derived", "sourceId": "zihai-2026-pub", "note": "〈主要參考引用資料〉著錄《漢語大字典》第一版（1995）、第二版（2010）。Listed in Zihai (2026) bibliography (Hanyu Da Zidian, 1st & 2nd eds.)."},
    {"citing": "zihai-2026", "cited": "dai-kanwa", "kind": "derived", "sourceId": "zihai-2026-pub", "note": "〈主要參考引用資料〉著錄《大漢和辞典》（諸橋轍次等，大修館書店1985年）。Listed in Zihai (2026) bibliography (Dai Kan-Wa Jiten, 1985)."},
    {"citing": "zihai-2026", "cited": "zhongwen-dacidian", "kind": "derived", "sourceId": "zihai-2026-pub", "note": "〈主要參考引用資料〉著錄《中文大辭典》（中國文化研究所1982年）。Listed in Zihai (2026) bibliography (Zhongwen Da Cidian, 1982)."},
    {"citing": "zihai-2026", "cited": "gz-1989", "kind": "derived", "sourceId": "zihai-2026-pub", "note": "〈主要參考引用資料〉著錄《古壯字字典》（廣西民族出版社1989年）。Listed in Zihai (2026) bibliography (Gu Zhuangzi Zidian, 1989)."},
    # 《字海》（2026）主要參考引用資料（頁6028–6037）— early, Tang–Song–Liao–Jin, Japan, Ming–Qing, and Haipian works in the graph
    {"citing": "zihai-2026", "cited": "cangjiepian", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《倉頡篇輯本》《倉頡篇補本》（清・孫星衍，光緒十六年刻本）。"},
    {"citing": "zihai-2026", "cited": "erya", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《爾雅》（上海古籍出版社1983年）。"},
    {"citing": "zihai-2026", "cited": "fangyan", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《方言》（漢・揚雄，四部叢刊本）。"},
    {"citing": "zihai-2026", "cited": "shuowen", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《說文解字》（漢・許慎，中華書局1981年、上海古籍出版社2007年）。"},
    {"citing": "zihai-2026", "cited": "shiming", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《釋名》（漢・劉熙，文淵閣四庫全書本）。"},
    {"citing": "zihai-2026", "cited": "guangya", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《廣雅》（三國魏・張揖，畿輔叢書本）。"},
    {"citing": "zihai-2026", "cited": "zilin", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《字林考逸》（清・任大椿，光緒十六年江蘇書局刻本）。"},
    {"citing": "zihai-2026", "cited": "yyp", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《原本玉篇殘卷》（南朝梁・顧野王，中華書局1985年）。"},
    {"citing": "zihai-2026", "cited": "qieyun", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《切韻殘卷》（隋・陸法言，中華書局《唐五代韻書集存》本）。"},
    {"citing": "zihai-2026", "cited": "xuanying-yinyi", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《一切經音義》（唐・釋玄應，《高麗大藏經》影印本）。"},
    {"citing": "zihai-2026", "cited": "wang1", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《刊謬補缺切韻》（劉復本，即P.2011王一，《唐五代韻書集存》本）。"},
    {"citing": "zihai-2026", "cited": "wang2", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《刊謬補缺切韻》（裴務齊正字本，《唐五代韻書集存》本）。"},
    {"citing": "zihai-2026", "cited": "wang3", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《刊謬補缺切韻》（故宮本，即王三，《唐五代韻書集存》本）。"},
    {"citing": "zihai-2026", "cited": "ganlu", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《干祿字書》（唐・顏元孫，小學彙函本）。"},
    {"citing": "zihai-2026", "cited": "tangyun", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《唐韻殘卷》（唐・孫愐，《唐五代韻書集存》本）。"},
    {"citing": "zihai-2026", "cited": "wujing-wenzi", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《五經文字》（唐・張參，小學彙函本）。"},
    {"citing": "zihai-2026", "cited": "huilin-yinyi", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《一切經音義》（唐・釋慧琳，《高麗大藏經》影印本）。"},
    {"citing": "zihai-2026", "cited": "ktb", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《篆隸萬象名義》（日本・釋空海，中華書局1995年影印崇文叢書本）。"},
    {"citing": "zihai-2026", "cited": "jiujing-ziyang", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《九經字樣》（唐・玄度，小學彙函本）。"},
    {"citing": "zihai-2026", "cited": "tsj", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《新撰字鏡》（日本・釋昌住，天治元年抄本）。"},
    {"citing": "zihai-2026", "cited": "shuowen-xiaoxu", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《說文解字繫傳》（南唐・徐鍇，中華書局1987年影印清刻本）。"},
    {"citing": "zihai-2026", "cited": "shuowen-daxu", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《說文解字》（大徐本，中華書局1981年影印陳昌治本）。"},
    {"citing": "zihai-2026", "cited": "xilin-yinyi", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《續一切經音義》（遼・釋希麟，《高麗大藏經》影印本）。"},
    {"citing": "zihai-2026", "cited": "longkan", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《龍龕手鏡》《龍龕手鑑》（遼・釋行均，高麗本、宋刊本、朝鮮本）。"},
    {"citing": "zihai-2026", "cited": "guangyun", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《廣韻》《鉅宋廣韻》《原本廣韻》（宋・陳彭年等）。"},
    {"citing": "zihai-2026", "cited": "syp", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《玉篇》《大廣益會玉篇》（宋・陳彭年等重修，澤存堂本、元刊本）。"},
    {"citing": "zihai-2026", "cited": "jiyun", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《集韻》（宋・丁度等，述古堂本、宋刻本、揚州使院本）。"},
    {"citing": "zihai-2026", "cited": "leipian", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《類篇》（宋・司馬光等，汲古閣本、姚刊三韻本）。"},
    {"citing": "zihai-2026", "cited": "krm", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《類聚名義抄》（日本鎌倉時代抄本）。"},
    {"citing": "zihai-2026", "cited": "fugubian", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《復古編》（宋・張有，文淵閣四庫全書本）。"},
    {"citing": "zihai-2026", "cited": "zengyun", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《增修互注禮部韻略》（宋・毛晃，文淵閣四庫全書本）。"},
    {"citing": "zihai-2026", "cited": "xinxiu-yupian", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《新修累音引證群籍玉篇》（金・邢準，續修四庫全書影印金刻本）。"},
    {"citing": "zihai-2026", "cited": "han-wuyin-pian", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《泰和五音新改併類聚四聲篇》《至元重刊五音篇》（金・韓道昭）。"},
    {"citing": "zihai-2026", "cited": "wuyin-pianhai", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《重刊改併五音類聚四聲篇海》（明・釋文儒1467年本、釋真空1515年本）。"},
    {"citing": "zihai-2026", "cited": "wuyin-jixun", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《五音集韻》（金・韓道昭，明正德十年重刊本、四庫本）。"},
    {"citing": "zihai-2026", "cited": "yunhui", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《古今韻會舉要》（元・黃公紹、熊忠）。"},
    {"citing": "zihai-2026", "cited": "hongwu-zhengyun", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《洪武正韻》（明・樂韶鳳、宋濂等，文淵閣四庫全書本）。"},
    {"citing": "zihai-2026", "cited": "yunlue-yitong", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《韻略易通》（明・蘭廷秀［蘭茂］，明嘉靖三十二年刻本）。"},
    {"citing": "zihai-2026", "cited": "pianyunguazhu", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《篇韻貫珠集》（明・釋真空，明弘治十一年刻本）。"},
    {"citing": "zihai-2026", "cited": "hp-xinjiao-zhiyin", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《海篇直音》（明嘉靖二十三年1544刻本）。"},
    {"citing": "zihai-2026", "cited": "hp-aotou-xinjing", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《海篇心鏡》（明・蕭良有，萬曆十年、二十二年刻本）。"},
    {"citing": "zihai-2026", "cited": "hp-taigu-daquan", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《篇韻大全》（明・鄒德溥，明萬曆十七年1589刻本）。"},
    {"citing": "zihai-2026", "cited": "hp-quanbu-zhiyin", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《全補海篇》（明・蔡爚，明萬曆二十三年1595刻本）。"},
    {"citing": "zihai-2026", "cited": "hp-yunhai-quanshu", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《韻海全書》（明・李廷機，明萬曆二十三年1595刻本）。"},
    {"citing": "zihai-2026", "cited": "hp-daban-xinjing", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《大板海篇心鏡》（明・劉孔當，明萬曆二十四年1596刻本）。"},
    {"citing": "zihai-2026", "cited": "hp-daban-mingjing", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《海篇明鏡》（明・陳五昌，日本內閣文庫藏明刻本）。"},
    {"citing": "zihai-2026", "cited": "hp-zhengzong", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《海篇正宗》（明・余象斗，明萬曆四十八年1620刻本）。"},
    {"citing": "zihai-2026", "cited": "hp-wuyin-daquan", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《海篇大全》（明萬曆三十年1602刻本）。"},
    {"citing": "zihai-2026", "cited": "hp-yutang-xinjing", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《韻律海篇心鏡》（明・朱之蕃，明萬曆三十一年1603刻本）。"},
    {"citing": "zihai-2026", "cited": "hp-dacheng", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《海篇大成》（明・曾六德，明萬曆三十二年1604刻本）。"},
    {"citing": "zihai-2026", "cited": "hp-xiangjiao-pianhai", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《詳校篇海》（明・李登，明萬曆三十六年1608刻本）。"},
    {"citing": "zihai-2026", "cited": "hp-siming", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《四明海篇》（明・吳亮，明萬曆三十七年1609刻本）。"},
    {"citing": "zihai-2026", "cited": "hp-yujian", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《海篇玉鑑》（明・武緯子，明萬曆年間刻本）。"},
    {"citing": "zihai-2026", "cited": "hp-zhenghu", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《海篇正鵠》（明・唐文獻，明萬曆年間刻本）。"},
    {"citing": "zihai-2026", "cited": "zihui", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《字彙》（明・梅膺祚，清康熙二十七年刻本）。"},
    {"citing": "zihai-2026", "cited": "hp-qihu", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《海篇棲鵠》（明・凌霄鳳編，日本內閣文庫藏明刻本）。"},
    {"citing": "zihai-2026", "cited": "hp-jinjing", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《海篇金鏡》（日本內閣文庫藏明刻本）。"},
    {"citing": "zihai-2026", "cited": "hp-wuhouqing-zihai", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《五侯鯖字海》（明・湯顯祖，明刻本）。"},
    {"citing": "zihai-2026", "cited": "hp-yinyun-zihai", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《音韻字海》（明・張溥，明天啟年間刻本）。"},
    {"citing": "zihai-2026", "cited": "hp-zihai-mingzhu", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《字海明珠》（明・翁正春，明萬曆年間刻本）。"},
    {"citing": "zihai-2026", "cited": "zhengzitong", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《正字通》（明・張自烈，清康熙九年弘文書院刻本）。"},
    {"citing": "zihai-2026", "cited": "hp-ziyun-hebi", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《字韻合璧》（明・朱孔陽，明崇禎元年1628刻本）。"},
    {"citing": "zihai-2026", "cited": "hp-chaozong", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《海篇朝宗》（明・陳仁錫，明天啟年間刻本）。"},
    {"citing": "zihai-2026", "cited": "hp-xingjing", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《海篇星鏡》（明・葉向高，日本內閣文庫藏明刻本）。"},
    {"citing": "zihai-2026", "cited": "hp-pianhai-leibian", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《篇海類編》（明・張嘉和輯、屠隆訂正，續修四庫全書本）。"},
    {"citing": "zihai-2026", "cited": "hp-shizhai", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《海篇群玉》（明・黃道周，明崇禎十二年1639刻本）。"},
    {"citing": "zihai-2026", "cited": "hp-tongwen-yuhai", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《同文玉海》（明・黃道周，明崇禎年間刻本）。"},
    {"citing": "zihai-2026", "cited": "hp-xizhao", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《海篇犀炤》（明・黃道周，明崇禎十七年1644刻本）。"},
    {"citing": "zihai-2026", "cited": "zihuibu", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《字彙補》（清・吳任臣，清康熙五年1666刻本）。"},
    {"citing": "zihai-2026", "cited": "kangxi", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《康熙字典》（清・張玉書等，中華書局影印同文書局本、標點整理本）。"},
    {"citing": "zihai-2026", "cited": "ziguan", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《字貫》（清・王錫侯，遼寧省圖書館藏清日本翻刻本）。"},
    {"citing": "zihai-2026", "cited": "jingji-zuangu", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《經籍纂詁》（清・阮元，清嘉慶年間刻本）。"},
    {"citing": "zihai-2026", "cited": "ciyuan", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《辭源》（商務印書館1988年修訂本）。"},
    {"citing": "zihai-2026", "cited": "shuowen-gulin", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《說文解字詁林》（丁福保，中華書局1988年）。"},
    {"citing": "zihai-2026", "cited": "cihai", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《辭海》（夏征農等，上海辭書出版社1989年）。"},
    {"citing": "zihai-2026", "cited": "hydcd", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《漢語大詞典》（羅竹風等，漢語大詞典出版社1993年）。"},
    {"citing": "zihai-2026", "cited": "moe-variants", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《異體字字典》（網絡版，2017年）。"},
    {"citing": "zihai-2026", "cited": "dunhuang-suzidian", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《敦煌俗字典》（黃征，上海教育出版社2005年）。"},
    {"citing": "zihai-2026", "cited": "hanzihai-2018", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《漢字海》（藍德康等，華語教學出版社2018年）。"},
    {"citing": "zihai-2026", "cited": "kokuji-jiten", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《國字字典》（日本・菅原義三編，東京堂1990年）。"},
    {"citing": "zihai-2026", "cited": "goryeo-tripitaka-variants", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《高麗大藏經異體字典》（韓國・李圭甲，韓國高麗大藏經研究所2000年）。"},
    {"citing": "zihai-2026", "cited": "tu-dien-chu-nom-2006", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《喃字字典》（越南・阮光紅，越南教育出版社2006年）。"},
    {"citing": "zihai-2026", "cited": "hanhan-daesajeon", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《韓漢大辭典》（檀國大學東洋學研究所，檀國大學出版部2008年）。"},
    {"citing": "zihai-2026", "cited": "guangya-shuzheng", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《廣雅疏證》（清・王念孫，中華書局1983年）。"},
    {"citing": "zihai-2026", "cited": "shuowen-yizheng", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《說文解字義證》（清・桂馥，道光三十年至咸豐二年本）。"},
    {"citing": "zihai-2026", "cited": "shuowen-duanzhu", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《說文解字注》（清・段玉裁，上海古籍出版社1981年）。"},
    {"citing": "zihai-2026", "cited": "erya-yishu", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《爾雅義疏》（清・郝懿行，上海古籍出版社1983年）。"},
    {"citing": "zihai-2026", "cited": "shuowen-tongxun-dingsheng", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《說文通訓定聲》（清・朱駿聲，武漢市古籍書店1983年）。"},
    {"citing": "zihai-2026", "cited": "shuowen-judou", "kind": "quotes", "sourceId": "zihai-2026-bib", "note": "《說文解字句讀》（清・王筠，中華書局1988年）。"},

    # Ming Haipian lineage — strictly attested in Oiwamoto (2004), pp. 102–134
    {"citing": "haipian-tradition", "cited": "wuyin-pianhai", "kind": "derived", "sourceId": "oiwamoto-2004", "page": "p. 102", "note": "Generic reference to Ming Haipian-family dictionaries descending from Wuyin Pianhai."},
    # 1. 直音系
    {"citing": "hp-xinjiao-zhiyin", "cited": "wuyin-pianhai", "kind": "base", "sourceId": "oiwamoto-2004", "page": "p. 102", "note": "Uses Wuyin Pianhai as base text, converting all fanqie into direct-sound (直音) glosses."},
    {"citing": "hp-chongjiao-zhiyin", "cited": "hp-xinjiao-zhiyin", "kind": "base", "sourceId": "oiwamoto-2004", "page": "pp. 105–106", "note": "Main body follows Xinjiao Jingshi Haipian Zhiyin."},
    {"citing": "hp-chongjiao-zhiyin", "cited": "wuyin-pianhai", "kind": "derived", "sourceId": "oiwamoto-2004", "page": "p. 106", "note": "Opening matter appears compiled directly from Wuyin Pianhai."},
    {"citing": "hp-quanbu-zhiyin", "cited": "hp-chongjiao-zhiyin", "kind": "base", "sourceId": "oiwamoto-2004", "page": "p. 106", "note": "Collation of the Huizhou edition (Chongjiao Jingshi Haipian Zhiyin)."},
    {"citing": "hp-quanbu-zhiyin", "cited": "hp-aotou-xinjing", "kind": "derived", "sourceId": "oiwamoto-2004", "page": "p. 106", "note": "Adds front-matter miscellanea (雑法) based on Haipian Xinjing."},
    {"citing": "hp-quanbu-zhiyin", "cited": "pianyunguazhu", "kind": "derived", "sourceId": "oiwamoto-2004", "page": "p. 106", "note": "Supplements front-matter phonological charts from Zhengde Wuyin Jiyun appendix Pianyun Guanzhuji."},
    {"citing": "hp-quanbu-zhiyin", "cited": "hongwu-zhengyun", "kind": "quotes", "sourceId": "oiwamoto-2004", "page": "p. 106"},
    {"citing": "hp-quanbu-zhiyin", "cited": "shuowen", "kind": "quotes", "sourceId": "oiwamoto-2004", "page": "p. 106"},

    # 2. 篇海系
    {"citing": "hp-xiangjiao-pianhai", "cited": "wuyin-pianhai", "kind": "base", "sourceId": "oiwamoto-2004", "page": "pp. 107–108", "note": "Retains Wuyin Pianhai 36-initial arrangement while trimming verbose glosses."},
    {"citing": "hp-xiangjiao-pianhai", "cited": "hp-xinjiao-zhiyin", "kind": "quotes", "sourceId": "oiwamoto-2004", "page": "p. 108", "note": "Adopts direct-sound (直音) readings from Haipian Zhiyin."},
    {"citing": "hp-xiangjiao-pianhai", "cited": "hongwu-zhengyun", "kind": "quotes", "sourceId": "oiwamoto-2004", "page": "p. 108"},
    {"citing": "hp-xiangjiao-pianhai", "cited": "yunhui", "kind": "quotes", "sourceId": "oiwamoto-2004", "page": "p. 108"},
    {"citing": "hp-xiangjiao-pianhai", "cited": "jiyun", "kind": "quotes", "sourceId": "oiwamoto-2004", "page": "p. 108"},
    {"citing": "hp-dingzheng-pianhai", "cited": "hp-xiangjiao-pianhai", "kind": "base", "sourceId": "oiwamoto-2004", "page": "p. 109", "note": "Nearly identical in content and editorial principles to Xiangjiao Pianhai."},
    {"citing": "hp-pianhai-leibian", "cited": "hp-xiangjiao-pianhai", "kind": "base", "sourceId": "oiwamoto-2004", "page": "p. 110", "note": "Dictionary glosses reproduce Xiangjiao Pianhai verbatim while regrouping radicals into 20 semantic categories."},
    {"citing": "hp-pianhai-leibian", "cited": "hp-wuhouqing-zihai", "kind": "derived", "sourceId": "oiwamoto-2004", "page": "p. 110", "note": "Appendix miscellanea appear excerpted from Wuhouqing Zihai."},

    # 3. 心鏡系
    {"citing": "hp-aotou-xinjing", "cited": "hp-xinjiao-zhiyin", "kind": "base", "sourceId": "oiwamoto-2004", "page": "pp. 112–113", "note": "Main dictionary body follows Haipian Zhiyin with topical radical grouping."},
    {"citing": "hp-aotou-xinjing", "cited": "hongwu-zhengyun", "kind": "derived", "sourceId": "oiwamoto-2004", "page": "p. 113", "note": "上層《韻律》節錄《洪武正韻》（76韻）義訓改附直音，與下層《海篇直音》正文分層並列。Upper-register Yunlü section abridges Hongwu Zhengyun (76 rhymes) with direct-sound glosses, independent of the lower-register Haipian Zhiyin body."},
    {"citing": "hp-taigu-daquan", "cited": "hp-aotou-xinjing", "kind": "derived", "sourceId": "oiwamoto-2004", "page": "pp. 116–117", "note": "Difficult-character glosses and topical structure follow Haipian Xinjing."},
    {"citing": "hp-yunhai-quanshu", "cited": "wuyin-pianhai", "kind": "derived", "sourceId": "oiwamoto-2004", "page": "pp. 117–118", "note": "Phonological hand-charts match Ming Wuyin Pianhai appendix directly."},
    {"citing": "hp-daban-xinjing", "cited": "hp-aotou-xinjing", "kind": "base", "sourceId": "oiwamoto-2004", "page": "p. 115", "note": "Expands Aotou Haipian Xinjing with an added introductory juan."},
    {"citing": "hp-daban-xinjing", "cited": "hp-quanbu-zhiyin", "kind": "derived", "sourceId": "oiwamoto-2004", "page": "p. 115", "note": "Added introductory miscellanea largely follow Chongjiao Quanbu Haipian Zhiyin."},
    {"citing": "hp-daban-mingjing", "cited": "hp-daban-xinjing", "kind": "base", "sourceId": "oiwamoto-2004", "page": "p. 116"},
    {"citing": "hp-zhengzong", "cited": "hp-yunhai-quanshu", "kind": "derived", "sourceId": "oiwamoto-2004", "page": "p. 119", "note": "Phonological tables and stroke-count layout drawn from Yunhai Quanshu."},
    {"citing": "hp-zhengzong", "cited": "hp-daban-xinjing", "kind": "derived", "sourceId": "oiwamoto-2004", "page": "p. 119", "note": "Remaining miscellanea largely borrowed from Daban Haipian Xinjing."},
    {"citing": "hp-zhengzong", "cited": "hp-taigu-daquan", "kind": "derived", "sourceId": "oiwamoto-2004", "page": "p. 119", "note": "Fanqie spelling characters match Taigu Yiji Haipian Jiyun Daquan."},
    {"citing": "hp-bianyi-zhengyun", "cited": "hp-yunhai-quanshu", "kind": "derived", "sourceId": "oiwamoto-2004", "page": "p. 127"},
    {"citing": "hp-wuyin-daquan", "cited": "wuyin-pianhai", "kind": "base", "sourceId": "oiwamoto-2004", "page": "pp. 128–129", "note": "Based on Zhengde/Wanli Wuyin Pianhai, pairing its fanqie with Haipian direct-sound glosses."},
    {"citing": "hp-yutang-xinjing", "cited": "hp-daban-xinjing", "kind": "base", "sourceId": "oiwamoto-2004", "page": "pp. 120–121", "note": "Direct tracing/copy of Daban Haipian Xinjing."},
    {"citing": "hp-dacheng", "cited": "hp-zhengzong", "kind": "base", "sourceId": "oiwamoto-2004", "page": "pp. 121–122", "note": "Main body and miscellanea follow Haipian Zhengzong."},
    {"citing": "hp-dacheng", "cited": "wuyin-jixun", "kind": "quotes", "sourceId": "oiwamoto-2004", "page": "p. 121", "note": "Supplements miscellanea from Zhengde Wuyin Jiyun appendices."},
    {"citing": "hp-siming", "cited": "hp-zhengzong", "kind": "quotes", "sourceId": "oiwamoto-2004", "page": "p. 126", "note": "Cites Haipian Zhengzong while correcting errors."},
    {"citing": "hp-siming", "cited": "yunlue-yitong", "kind": "quotes", "sourceId": "oiwamoto-2004", "page": "p. 126", "note": "Incorporates the Zaomeishi (早梅詩) fanqie method from Yunlüe Yitong."},
    {"citing": "hp-yujian", "cited": "hp-zhengzong", "kind": "derived", "sourceId": "oiwamoto-2004", "page": "pp. 122–123", "note": "Shares miscellanea and fanqie with Haipian Zhengzong."},
    {"citing": "hp-yujian", "cited": "hp-bianyi-zhengyun", "kind": "derived", "sourceId": "oiwamoto-2004", "page": "p. 122"},
    {"citing": "hp-yuheng", "cited": "hp-yujian", "kind": "base", "sourceId": "oiwamoto-2004", "page": "p. 123", "note": "Abridged from Haipian Yujian, matching its lead-character definitions."},
    {"citing": "hp-zhenghu", "cited": "hp-dacheng", "kind": "derived", "sourceId": "oiwamoto-2004", "page": "p. 129"},
    {"citing": "hp-zhenghu", "cited": "hp-zhengzong", "kind": "derived", "sourceId": "oiwamoto-2004", "page": "p. 129"},
    {"citing": "hp-zhenghu", "cited": "hp-daban-xinjing", "kind": "derived", "sourceId": "oiwamoto-2004", "page": "p. 129"},
    {"citing": "hp-qihu", "cited": "hp-siming", "kind": "derived", "sourceId": "oiwamoto-2004", "page": "pp. 127–128", "note": "Shares miscellanea categories with Siming Haipian in greater detail."},
    {"citing": "hp-xizhao", "cited": "hp-qihu", "kind": "base", "sourceId": "oiwamoto-2004", "page": "p. 128", "note": "Nearly identical to Haipian Qihu with minor omissions."},
    {"citing": "hp-tonghui", "cited": "hp-wuhouqing-zihai", "kind": "base", "sourceId": "oiwamoto-2004", "page": "p. 132", "note": "Nearly identical in content to Wuhouqing Zihai (noted in Siku Quanshu Zongmu)."},
    {"citing": "hp-ziyun-hebi", "cited": "hp-wuhouqing-zihai", "kind": "base", "sourceId": "oiwamoto-2004", "page": "pp. 132–133", "note": "Reorganizes Zihai-lineage entries into topical radical divisions."},
    {"citing": "hp-chaozong", "cited": "hp-zhengzong", "kind": "base", "sourceId": "oiwamoto-2004", "page": "pp. 123–124"},
    {"citing": "hp-xingjing", "cited": "hp-zhengzong", "kind": "base", "sourceId": "oiwamoto-2004", "page": "pp. 125–126"},
    {"citing": "hp-yujian-sun", "cited": "hp-zhengzong", "kind": "derived", "sourceId": "oiwamoto-2004", "page": "p. 131"},
    {"citing": "hp-shizhai", "cited": "hp-yujian", "kind": "base", "sourceId": "oiwamoto-2004", "page": "pp. 124–125", "note": "Haipian Qunyu section shares definitions with Haipian Yujian (abridged)."},
    {"citing": "hp-shizhai", "cited": "hp-taigu-daquan", "kind": "derived", "sourceId": "oiwamoto-2004", "page": "pp. 124–125", "note": "Dazang Zhiyin section and preface match Haipian Daquan."},
    {"citing": "hp-jinjing", "cited": "hp-aotou-xinjing", "kind": "derived", "sourceId": "oiwamoto-2004", "page": "p. 131"},
    {"citing": "hp-tongwen-yuhai", "cited": "hp-aotou-xinjing", "kind": "base", "sourceId": "oiwamoto-2004", "page": "pp. 131–132", "note": "Nearly identical to Ye Rulin edition of Aotou Haipian Xinjing."},
    {"citing": "hp-zihai-mingzhu", "cited": "hp-yutang-xinjing", "kind": "derived", "sourceId": "oiwamoto-2004", "page": "p. 130"},

    # 4. 字海系
    {"citing": "hp-wuhouqing-zihai", "cited": "hp-quanbu-zhiyin", "kind": "base", "sourceId": "oiwamoto-2004", "page": "p. 133", "note": "Dictionary main body matches Quanbu Haipian Zhiyin in 36-initial arrangement."},
    {"citing": "hp-wuhouqing-zihai", "cited": "hp-zhengzong", "kind": "derived", "sourceId": "oiwamoto-2004", "page": "p. 133", "note": "Miscellanea match Haipian Zhengzong item order."},
    {"citing": "hp-yinyun-zihai", "cited": "hp-wuhouqing-zihai", "kind": "base", "sourceId": "oiwamoto-2004", "page": "p. 134", "note": "Same woodblocks/content as Wuhouqing Zihai under a later title."},

    # Sawndip (Old Zhuang) lexicographical lineage
    {"citing": "gz-1989", "cited": "wei-fangkuai-1953", "kind": "derived", "sourceId": "wei-1953", "note": "承襲韋慶穩（1953）對古壯字六書式構字分類與語言學分析框架。Builds on Wei Qingwen's 1953 structural classification of Sawndip character formation."},
    {"citing": "gz-2012", "cited": "gz-1989", "kind": "base", "sourceId": "gz-2012-pub", "note": "在1989年《古壯字字典（初稿）》基礎上修訂規範再版（ISBN 978-7-5363-6389-2）。Revised formal edition of the 1989 draft Sawndip Sawdenj."},
    {"citing": "holm-2013", "cited": "gz-1989", "kind": "quotes", "sourceId": "holm-2013-pub", "note": "將45處田野手抄本調查字形與1989年《古壯字字典（初稿）》逐項互校。Cross-references 45 fieldwork manuscript sites against Sawndip Sawdenj (1989)."},
    {"citing": "holm-2013", "cited": "tay-nom-2003", "kind": "quotes", "sourceId": "holm-2013-pub", "note": "跨國界對照越南北部岱儂喃字辭書《Từ điển chữ Nôm Tày》（2003）與桂西南古壯字異體。Compares northern Vietnamese Tày Nôm entries with southern Guangxi Sawndip forms."},
    {"citing": "holm-2013", "cited": "buluotuo-2004", "kind": "quotes", "sourceId": "holm-2013-pub", "note": "引用壯族麽經《布洛陀》手抄本與影印譯注語料進行方言地理比對。Draws on Buluotuo Mo scripture manuscripts and facsimile editions in regional variant mapping."},
    {"citing": "unihan-gz", "cited": "gz-1989", "kind": "base", "sourceId": "unihan-tr38", "note": "Unicode UAX #38 明確將 kIRG_GSource 的 GZ- 前綴指向1989年版《古壯字字典》（ISBN 7-5363-0614-8），自 CJK 擴展 F 起陸續收編。UAX #38 defines the kIRG_GSource GZ- prefix directly from the 1989 Ancient Zhuang Character Dictionary (ISBN 7-5363-0614-8), encoded across CJK Extensions F–J."},
    {"citing": "gz-dazidian-2024", "cited": "gz-1989", "kind": "derived", "sourceId": "gz-2024-pub", "note": "從1989年初稿約10,700形（4,918字頭）大幅擴充至16,500餘單字字目。Expands the 1989 draft inventory (~10,700 forms / 4,918 headwords) to 16,500+ single-character entries."},
    {"citing": "gz-dazidian-2024", "cited": "gz-2012", "kind": "derived", "sourceId": "gz-2024-pub", "note": "承接2012年修訂版《古壯字字典》，同屬廣西少數民族古籍整理體系。Continues and supersedes the 2012 revised edition under the Guangxi minority classics program."},
    {"citing": "gz-dazidian-2024", "cited": "gz-wenxian-1992", "kind": "quotes", "sourceId": "gz-2024-pub", "note": "條目釋義附帶具名古壯字文獻與經書例句出處。Cites annotated Sawndip literary and ritual texts for attested examples."},
    {"citing": "gz-dazidian-2024", "cited": "buluotuo-2004", "kind": "quotes", "sourceId": "gz-2024-pub", "note": "吸收歷年搶救整理之麽經《布洛陀》與民間古籍影印譯注語料。Incorporates attested headwords and examples from Buluotuo Mo scripture facsimile editions."},
    {"citing": "sawndip-tables-2026", "cited": "gz-1989", "kind": "derived", "sourceId": "sawndip-tables", "note": "DracoLoong 明確註明收字與讀音取自《古壯字字典（初稿）》（1989）。Explicitly compiled from Gu Zhuangzi Zidian (Draft, 1989)."},
    {"citing": "sawndip-tables-2026", "cited": "holm-2013", "kind": "derived", "sourceId": "sawndip-tables", "note": "DracoLoong 明確註明吸收 David Holm《Mapping the Old Zhuang Character Script》（2013）之田野字形與讀音。Explicitly incorporates forms and readings from Holm (2013)."},
    {"citing": "sawndip-tables-2026", "cited": "gz-dazidian-2024", "kind": "derived", "sourceId": "sawndip-tables", "note": "DracoLoong 明確註明整合2024年《古壯字大字典》字目與讀音。Explicitly integrates entries and readings from Gu Zhuangzi Dazidian (2024)."},
    {"citing": "sawndip-tables-2026", "cited": "unihan-gz", "kind": "aligned", "sourceId": "sawndip-tables", "note": "將早期 PUA 碼位遷移至 Unicode 正式編碼字位（含 GZ- 擴展區），剔除未編碼字目。Aligns legacy PUA entries to assigned Unicode code points including GZ- extension blocks."},
]


def first_cjk_char(raw: str) -> str:
    for ch in raw.strip():
        cp = ord(ch)
        if (
            0x3400 <= cp <= 0x9FFF
            or 0xF900 <= cp <= 0xFAFF
            or 0x20000 <= cp <= 0x323AF
        ):
            return ch
    return ""


def snippet_around(text: str, needle: str, max_len: int = 84) -> str:
    clean = re.sub(r"\s+", " ", text).strip()
    if len(clean) <= max_len:
        return clean
    idx = clean.find(needle)
    if idx < 0:
        return clean[: max_len - 1] + "…"
    start = max(0, idx - 14)
    end = min(len(clean), start + max_len)
    prefix = "…" if start > 0 else ""
    suffix = "…" if end < len(clean) else ""
    return prefix + clean[start:end] + suffix


def skip_leading_comments(stream):
    """Yield lines starting from the first non-empty, non-# header line so multiline CSV fields stay intact."""
    for line in stream:
        if line.strip() and not line.startswith("#"):
            yield line
            yield from stream
            return


def _edges_from_counts(
    book_id: str,
    source_id: str,
    counts: Counter[str],
    samples: dict[str, list[dict]],
    min_count: int,
) -> list[dict]:
    edges: list[dict] = []
    for target, count in counts.most_common():
        if count < min_count:
            continue
        edge = {
            "citing": book_id,
            "cited": target,
            "kind": "quotes",
            "tier": "corpus",
            "count": count,
            "sourceId": source_id,
        }
        if samples[target]:
            edge["samples"] = samples[target]
        edges.append(edge)
    return edges


def extract_corpus(
    book_id: str,
    source_id: str,
    path: Path,
    delimiter: str,
    char_col: str,
    text_col: str,
    loc_col: str | None,
    bracketed: bool,
    align_col: str | None = None,
    align_target: str | None = None,
    min_count: int = 2,
    max_samples: int = 8,
    book_years: dict[str, int | None] | None = None,
    char_store: dict[str, dict[str, list[list[str]]]] | None = None,
) -> tuple[int, list[dict]]:
    counts: Counter[str] = Counter()
    samples: dict[str, list[dict]] = defaultdict(list)
    seen_chars: dict[str, set[str]] = defaultdict(set)
    rows = 0
    aligned = 0
    align_samples: list[dict] = []
    citing_year = book_years.get(book_id) if book_years else None

    with open(path, encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(skip_leading_comments(f), delimiter=delimiter)
        header = set(reader.fieldnames or [])
        required = [c for c in (char_col, text_col, loc_col, align_col if align_target else None) if c]
        missing = [c for c in required if c not in header]
        if missing:
            raise ValueError(f"{path}: missing expected column(s): {', '.join(missing)}")
        for row in reader:
            rows += 1
            char = first_cjk_char(row.get(char_col) or "")
            txt = (row.get(text_col) or "").strip()
            loc = (row.get(loc_col) or "").strip() if loc_col else ""

            align_meta = ""
            if align_col and align_target:
                aval = (row.get(align_col) or "").strip()
                if aval and aval not in ("△", "—", "-"):
                    aligned += 1
                    align_meta = f"{align_target}:{align_col} {aval}"
                    if char and len(align_samples) < max_samples and not any(s["char"] == char for s in align_samples):
                        entry = {"char": char, "quote": snippet_around(txt, "", 68)}
                        if loc:
                            entry["loc"] = f"{loc} → {aval}"
                        align_samples.append(entry)

            if not txt:
                continue
            if char_store is not None and char:
                display_txt = txt
                if book_id in ("guangyun", "wang3") and row.get("反切"):
                    fq = row["反切"].strip()
                    if fq and not display_txt.startswith(fq):
                        suffix = "" if fq.endswith(("反", "切")) else ("切" if book_id == "guangyun" else "反")
                        display_txt = f"{fq}{suffix}：{display_txt}"
                rec = [loc, display_txt, align_meta] if align_meta else [loc, display_txt]
                char_store[char][book_id].append(rec)
            if bracketed:
                matches = BOOK_BRACKET_RE.findall(txt) + EXPLICIT_UNPUNCT_RE.findall(txt)
            else:
                matches = UNPUNCT_RE.findall(txt)
            matched_ids: dict[str, str] = {}
            for raw_title in matches:
                target = CITED_TITLE_TO_ID.get(raw_title.strip())
                if not target or target == book_id:
                    continue
                if book_years and citing_year is not None:
                    cited_year = book_years.get(target)
                    if cited_year is not None and cited_year >= citing_year:
                        continue
                matched_ids.setdefault(target, raw_title.strip())
            for target, raw_title in matched_ids.items():
                counts[target] += 1
                if char and char not in seen_chars[target] and len(samples[target]) < max_samples:
                    seen_chars[target].add(char)
                    sample = {"char": char, "quote": snippet_around(txt, raw_title)}
                    if loc:
                        sample["loc"] = loc
                    samples[target].append(sample)

    edges = _edges_from_counts(book_id, source_id, counts, samples, min_count)

    if align_target and aligned > 0:
        edge = {
            "citing": book_id,
            "cited": align_target,
            "kind": "aligned",
            "tier": "corpus",
            "count": aligned,
            "sourceId": source_id,
            "note": f"Cross-dictionary entry alignment ({align_col}).",
        }
        if align_samples:
            edge["samples"] = align_samples
        edges.append(edge)

    return rows, edges


def extract_shuowen(
    path: Path,
    book_years: dict[str, int | None],
    min_count: int = 2,
    max_samples: int = 8,
    char_store: dict[str, dict[str, list[list[str]]]] | None = None,
) -> tuple[int, list[dict]]:
    """Parse qingque-data 说文解字.csv (100 CE) for early citations and per-character root entries."""
    counts: Counter[str] = Counter()
    samples: dict[str, list[dict]] = defaultdict(list)
    seen_chars: dict[str, set[str]] = defaultdict(set)
    citing_year = book_years.get("shuowen")
    rows = 0

    with open(path, encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(skip_leading_comments(f))
        header = set(reader.fieldnames or [])
        missing = [c for c in ("字头", "注文") if c not in header]
        if missing:
            raise ValueError(f"{path}: missing expected column(s): {', '.join(missing)}")
        for row in reader:
            rows += 1
            char = first_cjk_char(row.get("字头") or "")
            gloss = (row.get("注文") or "").strip()
            if not gloss:
                continue
            loc = f"卷{row.get('卷序', '')}{row.get('卷类', '')}・{row.get('部首', '')}部"
            if char_store is not None and char:
                parts = [gloss]
                if row.get("大徐反切"):
                    parts.append(f"〔大徐反切：{row['大徐反切'].strip()}〕")
                if row.get("大徐按语"):
                    parts.append(row["大徐按语"].strip())
                if row.get("小徐对校"):
                    parts.append(f"〔小徐對校：{row['小徐对校'].strip()}〕")
                char_store[char]["shuowen"].append([loc, " ".join(parts)])
            matched_ids: dict[str, str] = {}
            for raw_title in BOOK_BRACKET_RE.findall(gloss) + EXPLICIT_UNPUNCT_RE.findall(gloss):
                target = CITED_TITLE_TO_ID.get(raw_title.strip())
                if not target or target == "shuowen":
                    continue
                cited_year = book_years.get(target)
                if citing_year is not None and cited_year is not None and cited_year >= citing_year:
                    continue
                matched_ids.setdefault(target, raw_title.strip())
            for target, raw_title in matched_ids.items():
                counts[target] += 1
                if char and char not in seen_chars[target] and len(samples[target]) < max_samples:
                    seen_chars[target].add(char)
                    samples[target].append({"char": char, "quote": snippet_around(gloss, raw_title), "loc": loc})

    return rows, _edges_from_counts("shuowen", "qingque", counts, samples, min_count)


CJK_CHAR_CLASS = r"[\u3400-\u4dbf\u4e00-\u9fff\U00020000-\U0002ebef]"
KANRIPO_PAREN_RE = re.compile(rf"({CJK_CHAR_CLASS}(?:{CJK_CHAR_CLASS}|&KR\d+;)*)\(([^()]+)\)")
KANGXI_OPENER = (
    r"(?:唐韻|廣韻|集韻|韻[會㑹]|正韻|玉篇|說文|説文|字[彙彚]|正字通|五音|篇海|海篇|龍龕|"
    r"切韻|增韻|韻[補𥙷]|類篇|改併|爾雅|釋名|方言|博雅|廣雅|字林|直音|川篇|釋典|佛書|"
    r"搜真玉鏡|音|同|與|俗|古文|本作|亦作|或作|註詳)"
)
KANGXI_ENTRY_RE = re.compile(
    rf"(?:(?<![又按引見云曰])({CJK_CHAR_CLASS}|&KR\d+;)(?:古文(?:{CJK_CHAR_CLASS}|&KR\d+;|\s)*)?(?:\(|　)|[)　\n]\()(?={KANGXI_OPENER})"
)
KANGXI_NON_HEADWORDS = frozenset("又按註部卷增増補𥙷也非切同云曰見詳作从讀為之於以而其者或亦本俗")


def _kanripo_juan(text: str, fallback: str) -> str:
    for line in text.splitlines()[:15]:
        if line.startswith("#+PROPERTY: JUAN"):
            val = line.split("JUAN", 1)[1].strip()
            if val:
                return val
    return fallback


def _last_cjk_char(text: str) -> str:
    cleaned = re.sub(r"&KR\d+;", "", text)
    for ch in reversed(cleaned):
        cp = ord(ch)
        if 0x3400 <= cp <= 0x4DBF or 0x4E00 <= cp <= 0x9FFF or 0x20000 <= cp <= 0x2EBEF:
            return ch
    return ""


def _record_citation_matches(
    book_id: str,
    citing_year: int | None,
    book_years: dict[str, int | None],
    char: str,
    body: str,
    loc: str,
    counts: Counter[str],
    samples: dict[str, list[dict]],
    seen_chars: dict[str, set[str]],
    max_samples: int,
) -> None:
    matched_ids: dict[str, str] = {}
    for raw_title in UNPUNCT_RE.findall(body):
        target = CITED_TITLE_TO_ID.get(raw_title)
        if not target or target == book_id:
            continue
        if citing_year is not None:
            cited_year = book_years.get(target)
            if cited_year is not None and cited_year >= citing_year:
                continue
        matched_ids.setdefault(target, raw_title)
    for target, raw_title in matched_ids.items():
        counts[target] += 1
        if char and char not in seen_chars[target] and len(samples[target]) < max_samples:
            seen_chars[target].add(char)
            sample = {"char": char, "quote": re.sub(r"&KR\d+;", "□", snippet_around(body, raw_title))}
            if loc:
                sample["loc"] = loc
            samples[target].append(sample)


def extract_kanripo_paren(
    book_id: str,
    repo_dir: Path,
    repo_id: str,
    book_years: dict[str, int | None],
    min_count: int = 5,
    max_samples: int = 8,
    char_store: dict[str, dict[str, list[list[str]]]] | None = None,
) -> tuple[int, list[dict]]:
    """Parse Kanripo Siku Quanshu rhyme/radical lexica formatted as HEADWORD(commentary)."""
    files = sorted(p for p in repo_dir.glob(f"{repo_id}_*.txt") if not p.name.endswith("_000.txt"))
    if not files:
        raise FileNotFoundError(f"{repo_dir}: no {repo_id}_*.txt files found")
    counts: Counter[str] = Counter()
    samples: dict[str, list[dict]] = defaultdict(list)
    seen_chars: dict[str, set[str]] = defaultdict(set)
    citing_year = book_years.get(book_id)
    entries = 0

    for path in files:
        raw = path.read_text(encoding="utf-8")
        loc = _kanripo_juan(raw, path.stem)
        lines = []
        for line in raw.splitlines():
            if line.startswith("#") or line.startswith("<pb:"):
                continue
            cleaned = re.sub(r"<pb:[^>]+>", "", line).replace("¶", "").strip()
            if cleaned:
                lines.append(cleaned)
        joined = "".join(lines).replace(")(", "")
        for m in KANRIPO_PAREN_RE.finditer(joined):
            body = m.group(2).strip()
            if not body:
                continue
            # Skip rhyme-index notes ("獨用", "同用") and frontmatter editorial notes ("案...")
            if (len(body) <= 10 and any(x in body for x in ("獨用", "同用", "通"))) or body.startswith("案"):
                continue
            char = _last_cjk_char(m.group(1))
            entries += 1
            if char_store is not None and char:
                char_store[char][book_id].append([loc, re.sub(r"&KR\d+;", "□", body)])
            _record_citation_matches(
                book_id, citing_year, book_years, char, body, loc, counts, samples, seen_chars, max_samples,
            )

    return entries, _edges_from_counts(book_id, "kanripo", counts, samples, min_count)


def extract_kanripo_kangxi(
    repo_dir: Path,
    book_years: dict[str, int | None],
    min_count: int = 20,
    max_samples: int = 8,
    char_store: dict[str, dict[str, list[list[str]]]] | None = None,
) -> tuple[int, list[dict]]:
    """Parse Kanripo KR1j0048 (御定康熙字典): 卷一–三十六 (002–037), 補遺 (038), 備考 (040)."""
    indices = list(range(2, 39)) + [40]
    expected = [repo_dir / f"KR1j0048_{idx:03d}.txt" for idx in indices]
    missing = [p.name for p in expected if not p.exists()]
    if missing:
        raise FileNotFoundError(f"{repo_dir}: missing expected Kangxi volume(s): {', '.join(missing[:5])}")
    files = expected
    counts: Counter[str] = Counter()
    samples: dict[str, list[dict]] = defaultdict(list)
    seen_chars: dict[str, set[str]] = defaultdict(set)
    citing_year = book_years.get("kangxi")
    entries = 0

    for path in files:
        raw = path.read_text(encoding="utf-8")
        loc = _kanripo_juan(raw, path.stem)
        lines = []
        for line in raw.splitlines():
            if line.startswith("#") or line.startswith("<pb:"):
                continue
            cleaned = re.sub(r"<pb:[^>]+>", "", line).replace("¶", "")
            if cleaned.strip():
                lines.append(cleaned)
        text = "\n".join(lines)
        pos = text.find("欽定四庫全書")
        if pos != -1:
            pos2 = text.find("欽定四庫全書", pos + 6)
            if pos2 != -1:
                text = text[pos2:]
        text = re.sub(r"\)\s*\(", "", text)
        starts = [m for m in KANGXI_ENTRY_RE.finditer(text) if (m.group(1) or "") not in KANGXI_NON_HEADWORDS]
        for i, m in enumerate(starts):
            hw = m.group(1) or ""
            char = hw if (hw and not hw.startswith("&")) else ""
            seg_end = starts[i + 1].start() if i + 1 < len(starts) else len(text)
            body = re.sub(r"[\n()　]+", "", text[m.end():seg_end]).strip()
            if not body:
                continue
            entries += 1
            if char_store is not None and char:
                char_store[char]["kangxi"].append([loc, re.sub(r"&KR\d+;", "□", body)])
            _record_citation_matches(
                "kangxi", citing_year, book_years, char, body, loc, counts, samples, seen_chars, max_samples,
            )

    return entries, _edges_from_counts("kangxi", "kanripo", counts, samples, min_count)


# Verified published Glyph Atlas dictionary edition prefixes -> (book_id, short edition code, priority).
# Lower priority number is ordered earlier (generally oldest/canonical witness first per book).
GLYPH_ATLAS_EDITION_MAP: dict[str, tuple[str, str, int]] = {
    "qieyun-wangsan-gugong": ("wang3", "wang3-gugong", 0),
    "ganlu-zishu-ndl": ("ganlu", "ganlu-ndl", 0),
    "longkan-song": ("longkan", "lk-song", 0),
    "longkan-koten": ("longkan", "lk-koten", 1),
    "longkan-goryeo": ("longkan", "lk-goryeo", 2),
    "guangyun-song": ("guangyun", "gy-song", 0),
    "guangyun-jusong": ("guangyun", "gy-jusong", 1),
    "guangyun-naj": ("guangyun", "gy-naj", 2),
    "guangyun-ioc": ("guangyun", "gy-ioc", 3),
    "guangyun-photographs": ("guangyun", "gy-photo", 4),
    "yupian-yuan": ("syp", "yp-yuan", 0),
    "yupian-ming": ("syp", "yp-ming", 1),
    "jiyun-song": ("jiyun", "jy-song", 0),
    "jiyun-tianyige": ("jiyun", "jy-tyg", 1),
    "jiyun-qing": ("jiyun", "jy-qing", 2),
    "jiyun-wul": ("jiyun", "jy-wul", 3),
    "leipian-zhsy": ("leipian", "lp-zhsy", 0),
    "leipian-qing": ("leipian", "lp-qing", 1),
    "leipian-guangxu": ("leipian", "lp-gx", 2),
    "yupian-jin": ("xinxiu-yupian", "yp-jin", 0),
    "wuyin-jiyun-jin": ("wuyin-jixun", "wyjy-jin", 0),
    "wuyin-jiyun-yuan": ("wuyin-jixun", "wyjy-yuan", 1),
    "wuyin-jiyun-ming": ("wuyin-jixun", "wyjy-ming", 2),
    "yunhui-zhsy": ("yunhui", "yh-zhsy", 0),
    "yunhui-ncl": ("yunhui", "yh-ncl", 1),
    "hongwu-zhengyun-commons": ("hongwu-zhengyun", "hongwu-c", 0),
    "zihui-hyl": ("zihui", "zihui-hyl", 0),
    "zihui-naj": ("zihui", "zihui-naj", 1),
    "zihui-edo": ("zihui", "zihui-edo", 2),
    "zhengzitong-nlc": ("zhengzitong", "zzt-nlc", 0),
    "zhengzitong-hyl": ("zhengzitong", "zzt-hyl", 1),
    "zhengzitong-naj": ("zhengzitong", "zzt-naj", 2),
    "zihuibu-hyl": ("zihuibu", "zihuibu-hyl", 0),
    "kangxi-zidian-wul": ("kangxi", "kx-wul", 0),
    "kangxi-zidian-nlk": ("kangxi", "kx-nlk", 1),
    "kangxi-zidian-nlk2": ("kangxi", "kx-nlk2", 2),
}

MEDIA_SHA_RE = re.compile(r"^/atlas/media/([0-9a-f]{64})\.webp$")

HUMAN_REVIEW_STATES = frozenset({"human", "approved", "verified"})
REJECTED_UNIT_LABELS = frozenset({"backfilled headword candidate", "unaligned headword candidate"})
# Editions whose upper page margin carries a separate header register (e.g. Small Seal headwords in kangxi-zidian-nlk2).
TOP_MARGIN_MIN_Y_RATIO: dict[str, float] = {
    "kangxi-zidian-nlk2": 0.20,
}

PAGE_NUM_RE = re.compile(r":(\d+)$")
SEQ_PATTERNS = (
    (re.compile(r"^kx-(\d+)-(\d+)$"), lambda m: ("kx", (int(m.group(1)), int(m.group(2))))),
    (re.compile(r"^v(\d+)-(\d+)$"), lambda m: (f"v{m.group(1)}", int(m.group(2)))),
    (re.compile(r"^w(\d+)([ab])(\d+)$"), lambda m: ("w", (int(m.group(1)), 0 if m.group(2) == "a" else 1, int(m.group(3))))),
    (re.compile(r"^([a-z])(\d+)([ab])(\d+)$"), lambda m: (m.group(1), (int(m.group(2)), 0 if m.group(3) == "a" else 1, int(m.group(4))))),
    (re.compile(r"^(\d+)-(\d+)$"), lambda m: ("n", (int(m.group(1)), int(m.group(2))))),
)

DEFAULT_MIN_SIMILARITY = 0.50
DEFAULT_MIN_POSTERIOR = 0.50
DEFAULT_CLASSIFIER_SIM_CEILING = 0.50
DEFAULT_CLASSIFIER_CONTRADICTION_CEILING = 0.72
DEFAULT_MIN_CLASSIFIER_PROB = 0.05
DEFAULT_CONTRADICTION_MAX_PROB = 0.01
DEFAULT_CONTRADICTION_MIN_TOP_PROB = 0.95


@dataclass(frozen=True)
class UnitQuality:
    similarity: float | None
    posterior: float | None
    label: str
    active: bool
    human_verified: bool
    page_jump: bool = False
    header_register: bool = False


@dataclass(frozen=True)
class ClassifierScore:
    family_prob: float
    top_class: str
    top_prob: float
    top_in_family: bool
    family_in_classifier: bool = True


def detect_page_jumps(
    rows: list[tuple[str, str | None, bool]],
    window_radius: int = 15,
    min_volume_units: int = 20,
) -> set[str]:
    """Flag active units whose matched page number jumps far outside their local sequential neighborhood."""
    by_vol: dict[str, list[tuple[object, int, str]]] = defaultdict(list)
    for uid, pid, active in rows:
        if not active or not uid or not pid:
            continue
        m_pg = PAGE_NUM_RE.search(str(pid))
        if not m_pg:
            continue
        parts = str(uid).split(":")
        if len(parts) < 2:
            continue
        eid = parts[1]
        for pat, fn in SEQ_PATTERNS:
            mm = pat.match(eid)
            if mm:
                vk, ek = fn(mm)
                by_vol[vk].append((ek, int(m_pg.group(1)), uid))
                break

    flagged: set[str] = set()
    for items in by_vol.values():
        if len(items) < min_volume_units:
            continue
        items.sort(key=lambda t: t[0])
        pgs = [t[1] for t in items]
        sorted_pgs = sorted(pgs)
        n = len(pgs)
        # Use 5th-95th percentile span so isolated appendix outliers cannot inflate their own threshold.
        robust_span = sorted_pgs[int(0.95 * (n - 1))] - sorted_pgs[int(0.05 * (n - 1))]
        thresh = max(15, min(120, int(robust_span * 0.08)))
        for i, (_, pg, uid) in enumerate(items):
            left = pgs[max(0, i - window_radius):i]
            right = pgs[i + 1:min(n, i + window_radius + 1)]
            if left and right:
                lo_ref = min(statistics.median(left), statistics.median(right))
                hi_ref = max(statistics.median(left), statistics.median(right))
                if pg < lo_ref - thresh or pg > hi_ref + thresh:
                    flagged.add(uid)
            elif right:
                # Sequence start: compare against earliest right-hand neighbors so monotonic starts aren't flagged.
                ref = min(right[:min(3, len(right))])
                if abs(pg - ref) > thresh:
                    flagged.add(uid)
            elif left:
                ref = max(left[-min(3, len(left)):])
                if abs(pg - ref) > thresh:
                    flagged.add(uid)
    return flagged


def _coerce_finite_float(value: object) -> float | None:
    if isinstance(value, bool) or value is None:
        return None
    try:
        num = float(value)
    except (TypeError, ValueError):
        return None
    return num if math.isfinite(num) else None


def load_glyph_atlas_unit_quality(
    work_dir: Path,
) -> tuple[dict[tuple[str, str], UnitQuality], set[str], set[str]]:
    """Load per-unit alignment scores, page-order monotonicity, header masks, and review flags from units.parquet."""
    import pyarrow.parquet as pq

    quality_by_unit: dict[tuple[str, str], UnitQuality] = {}
    editions_with_parquet: set[str] = set()
    editions_with_similarity: set[str] = set()

    for ed_prefix in sorted(GLYPH_ATLAS_EDITION_MAP):
        pq_path = work_dir / ed_prefix / "units.parquet"
        if not pq_path.is_file():
            continue
        editions_with_parquet.add(ed_prefix)
        schema_names = set(pq.read_schema(pq_path).names)
        min_y_ratio = TOP_MARGIN_MIN_Y_RATIO.get(ed_prefix)
        page_heights: dict[str, float] = {}
        if min_y_ratio is not None:
            pages_path = work_dir / ed_prefix / "pages.parquet"
            if pages_path.is_file():
                pschema = set(pq.read_schema(pages_path).names)
                if "id" in pschema and "height" in pschema:
                    pt = pq.read_table(pages_path, columns=["id", "height"])
                    for pid, ph in zip(pt["id"].to_pylist(), pt["height"].to_pylist()):
                        h_val = _coerce_finite_float(ph)
                        if pid and h_val and h_val > 0:
                            page_heights[pid] = h_val

        wanted = [c for c in ("id", "page_id", "active", "review", "meta", "box") if c in schema_names]
        if "id" not in wanted:
            continue
        table = pq.read_table(pq_path, columns=wanted)
        ids = table["id"].to_pylist()
        page_ids = table["page_id"].to_pylist() if "page_id" in wanted else [None] * len(ids)
        actives = table["active"].to_pylist() if "active" in wanted else [True] * len(ids)
        reviews = table["review"].to_pylist() if "review" in wanted else [None] * len(ids)
        metas = table["meta"].to_pylist() if "meta" in wanted else [None] * len(ids)
        boxes = table["box"].to_pylist() if ("box" in wanted and min_y_ratio is not None) else [None] * len(ids)

        jump_uids = detect_page_jumps(
            [(uid, pid, True if active is None else bool(active)) for uid, pid, active in zip(ids, page_ids, actives)]
        )

        has_sim = False
        for uid, pid, active, review, raw_meta, box in zip(ids, page_ids, actives, reviews, metas, boxes):
            if not uid:
                continue
            meta: dict = {}
            if isinstance(raw_meta, str) and raw_meta:
                try:
                    parsed = json.loads(raw_meta)
                    if isinstance(parsed, dict):
                        meta = parsed
                except Exception:
                    meta = {}
            elif isinstance(raw_meta, dict):
                meta = raw_meta
            sim = _coerce_finite_float(meta.get("similarity"))
            post = _coerce_finite_float(meta.get("posterior"))
            if sim is not None:
                has_sim = True
            label = meta.get("label") if isinstance(meta.get("label"), str) else ""
            is_active = True if active is None else bool(active)
            is_human = isinstance(review, str) and review.strip().lower() in HUMAN_REVIEW_STATES
            in_header = False
            if min_y_ratio is not None and isinstance(box, dict) and pid in page_heights:
                by = _coerce_finite_float(box.get("y"))
                if by is not None and by / page_heights[pid] < min_y_ratio:
                    in_header = True
            quality_by_unit[(ed_prefix, uid)] = UnitQuality(
                similarity=sim,
                posterior=post,
                label=label,
                active=is_active,
                human_verified=is_human,
                page_jump=(uid in jump_uids),
                header_register=in_header,
            )
        if has_sim:
            editions_with_similarity.add(ed_prefix)

    return quality_by_unit, editions_with_parquet, editions_with_similarity


def should_keep_cut(
    *,
    human_verified: bool,
    quality: UnitQuality | None,
    edition_has_similarity: bool,
    clf_score: ClassifierScore | None,
    min_similarity: float = DEFAULT_MIN_SIMILARITY,
    min_posterior: float = DEFAULT_MIN_POSTERIOR,
    classifier_sim_ceiling: float = DEFAULT_CLASSIFIER_SIM_CEILING,
    min_classifier_prob: float = DEFAULT_MIN_CLASSIFIER_PROB,
    contradiction_max_prob: float = DEFAULT_CONTRADICTION_MAX_PROB,
    contradiction_min_top_prob: float = DEFAULT_CONTRADICTION_MIN_TOP_PROB,
) -> tuple[bool, str]:
    """Decide whether a Glyph Atlas headword cut should be indexed into per-character shards."""
    if human_verified or (quality is not None and quality.human_verified):
        return True, "human_verified"

    if quality is not None:
        if not quality.active or quality.label in REJECTED_UNIT_LABELS:
            return False, "inactive_or_backfill"
        if quality.header_register:
            return False, "header_register"
        if quality.page_jump:
            return False, "page_jump"

    # Unit absent from a similarity-scored edition's active units.parquet (pruned/stale pack row).
    if edition_has_similarity and quality is None:
        if clf_score is not None and clf_score.family_in_classifier:
            if clf_score.family_prob >= min_classifier_prob:
                return True, "classifier_rescued_pruned"
            return False, "classifier_rejected_pruned"
        return False, "pruned_unscored"

    sim = quality.similarity if quality is not None else None
    post = quality.posterior if quality is not None else None

    if sim is not None:
        effective_ceiling = max(classifier_sim_ceiling, min_similarity)
        if sim < effective_ceiling:
            if clf_score is not None and clf_score.family_in_classifier:
                if clf_score.family_prob >= min_classifier_prob:
                    return True, "classifier_rescued_low_sim"
                return False, "classifier_rejected_low_sim"
            if sim < min_similarity:
                return False, "low_similarity"
            if post is not None and post < min_posterior:
                return False, "low_posterior"
            return True, "threshold_similarity"

        if post is not None and post < min_posterior:
            return False, "low_posterior"
        if (
            clf_score is not None
            and clf_score.family_in_classifier
            and clf_score.family_prob < contradiction_max_prob
            and not clf_score.top_in_family
            and clf_score.top_class != "other"
            and clf_score.top_prob >= contradiction_min_top_prob
        ):
            return False, "classifier_contradicted"
        return True, "high_similarity"

    # No template similarity score (e.g. OCR-aligned editions or quality metadata unavailable).
    if (
        clf_score is not None
        and clf_score.family_in_classifier
        and clf_score.family_prob < contradiction_max_prob
        and not clf_score.top_in_family
        and clf_score.top_class != "other"
        and clf_score.top_prob >= contradiction_min_top_prob
    ):
        return False, "classifier_contradicted"
    return True, "kept_unscored"


def cut_candidate_sort_key(
    *,
    prio: int,
    human_verified: bool,
    quality: UnitQuality | None,
    clf_score: ClassifierScore | None,
    ctx_rank: int,
    ed_code: str,
    entry: list,
) -> tuple:
    """Rank candidates within a book: canonical edition first, then highest visual/alignment confidence."""
    is_human = human_verified or (quality is not None and quality.human_verified)
    sim_val = quality.similarity if (quality is not None and quality.similarity is not None) else -1.0
    clf_val = clf_score.family_prob if (clf_score is not None and clf_score.family_in_classifier) else -1.0
    post_val = quality.posterior if (quality is not None and quality.posterior is not None) else -1.0
    return (
        prio,
        0 if is_human else 1,
        -sim_val,
        -clf_val,
        -post_val,
        ctx_rank,
        ed_code,
        entry[0],
        entry[1],
    )


def _load_classifier_classes(model_path: Path) -> list[str]:
    for cand in (model_path.parent / "classes.json", model_path.parent.parent / "classes.json"):
        if cand.is_file():
            raw = json.loads(cand.read_text(encoding="utf-8"))
            if isinstance(raw, dict) and isinstance(raw.get("classes"), list):
                return list(raw["classes"])
            if isinstance(raw, list):
                return list(raw)
    raise FileNotFoundError(f"classes.json not found beside or above {model_path}")


def _score_crops_with_onnx(
    model_path: Path,
    classes: list[str],
    db_paths: list[Path],
    needed_shas: set[str],
    sha_to_expected_families: dict[str, list[frozenset[str]]],
    batch_size: int = 128,
) -> dict[tuple[str, frozenset[str]], ClassifierScore]:
    """Run batched ONNX glyph classification on local pack WebP crops (CUDA when available)."""
    if not needed_shas:
        return {}

    import numpy as np
    import onnxruntime as ort
    from PIL import Image

    class_to_idx = {c: i for i, c in enumerate(classes)}

    # Locate local media pack offsets for only the unique SHAs that need visual verification.
    media_locs: dict[str, tuple[Path, str, int, int]] = {}
    remaining = set(needed_shas)
    for db_path in db_paths:
        if not remaining:
            break
        bundle_root = db_path.parent.resolve()
        try:
            con = sqlite3.connect(f"file:{db_path}?mode=ro&immutable=1", uri=True)
        except sqlite3.Error:
            continue
        try:
            tables = {r[0] for r in con.execute("SELECT name FROM sqlite_master WHERE type='table'")}
            if "media" not in tables:
                continue
            pack_sizes: dict[str, int | None] = {}
            for key, obj, off, sz in con.execute("SELECT key, object, offset, size FROM media"):
                if not isinstance(key, str):
                    continue
                sha = key
                if key.startswith("/atlas/media/") and key.endswith(".webp"):
                    sha = key[len("/atlas/media/"):-len(".webp")]
                if sha not in remaining or not isinstance(obj, str) or not obj or os.path.isabs(obj):
                    continue
                if obj not in pack_sizes:
                    pack_path = (bundle_root / obj).resolve()
                    pack_sizes[obj] = (
                        pack_path.stat().st_size
                        if pack_path.is_relative_to(bundle_root) and pack_path.is_file()
                        else None
                    )
                psize = pack_sizes[obj]
                ioff, isz = int(off), int(sz)
                if psize is None or ioff < 0 or isz <= 0 or ioff + isz > psize:
                    continue
                media_locs[sha] = (bundle_root, obj, ioff, isz)
                remaining.remove(sha)
                if not remaining:
                    break
        except sqlite3.Error:
            continue
        finally:
            con.close()

    if not media_locs:
        return {}

    available = set(ort.get_available_providers())
    providers = ["CUDAExecutionProvider", "CPUExecutionProvider"] if "CUDAExecutionProvider" in available else ["CPUExecutionProvider"]
    preload = getattr(ort, "preload_dlls", None)
    if preload is not None and "CUDAExecutionProvider" in providers:
        try:
            preload()
        except (ImportError, OSError, RuntimeError):
            pass
    sess_opts = ort.SessionOptions()
    sess_opts.log_severity_level = 3
    sess_opts.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_ALL
    session = ort.InferenceSession(str(model_path), sess_options=sess_opts, providers=providers)
    inp = session.get_inputs()[0]
    inp_name = inp.name
    size = int(inp.shape[-1]) if len(inp.shape) >= 4 and isinstance(inp.shape[-1], int) and inp.shape[-1] > 0 else 96
    out_names = [o.name for o in session.get_outputs()]
    if "probs" in out_names:
        out_name = "probs"
        is_logits = False
    elif "logits" in out_names:
        out_name = "logits"
        is_logits = True
    else:
        out_name = out_names[0]
        is_logits = True

    mean = np.float32(0.449)
    std = np.float32(0.226)
    pad = 255

    def _preprocess_webp(raw: bytes) -> np.ndarray | None:
        try:
            im = Image.open(io.BytesIO(raw))
            im.load()
        except Exception:
            return None
        if im.width < 1 or im.height < 1:
            return None
        if im.mode in ("RGBA", "LA", "PA") or (im.mode == "P" and "transparency" in im.info):
            ground = Image.new("RGBA", im.size, (pad, pad, pad, 255))
            ground.alpha_composite(im.convert("RGBA"))
            im = ground
        grey = im.convert("L")
        side = max(grey.size)
        canvas = Image.new("L", (side, side), pad)
        canvas.paste(grey, ((side - grey.width) // 2, (side - grey.height) // 2))
        resized = canvas.resize((size, size), Image.Resampling.BILINEAR)
        arr = np.asarray(resized, dtype=np.float32) / np.float32(255.0)
        arr = (arr - mean) / std
        return np.repeat(arr[None], 3, axis=0)

    # Group media reads by pack file and read sequentially to avoid random seeks.
    by_pack: dict[tuple[Path, str], list[tuple[int, int, str]]] = defaultdict(list)
    for sha, (bundle_root, obj, off, sz) in media_locs.items():
        by_pack[(bundle_root, obj)].append((off, sz, sha))

    scores: dict[tuple[str, frozenset[str]], ClassifierScore] = {}
    batch_shas: list[str] = []
    batch_tensors: list[np.ndarray] = []

    def _flush() -> None:
        if not batch_shas:
            return
        x = np.ascontiguousarray(np.stack(batch_tensors, axis=0), dtype=np.float32)
        raw_out = session.run([out_name], {inp_name: x})[0]
        if is_logits:
            shifted = raw_out - np.max(raw_out, axis=1, keepdims=True)
            exp = np.exp(shifted)
            probs = exp / np.sum(exp, axis=1, keepdims=True)
        else:
            probs = raw_out
        top_indices = np.argmax(probs, axis=1)
        for row_idx, sha in enumerate(batch_shas):
            row = probs[row_idx]
            ti = int(top_indices[row_idx])
            top_cls = classes[ti] if ti < len(classes) else "other"
            top_p = float(row[ti])
            for fam in sha_to_expected_families[sha]:
                fam_prob = 0.0
                in_clf = False
                for cp in fam:
                    ci = class_to_idx.get(cp)
                    if ci is not None:
                        in_clf = True
                        fam_prob += float(row[ci])
                scores[(sha, fam)] = ClassifierScore(
                    family_prob=fam_prob,
                    top_class=top_cls,
                    top_prob=top_p,
                    top_in_family=(top_cls in fam),
                    family_in_classifier=in_clf,
                )
        batch_shas.clear()
        batch_tensors.clear()

    for (bundle_root, obj), items in sorted(by_pack.items(), key=lambda kv: (str(kv[0][0]), kv[0][1])):
        pack_path = (bundle_root / obj).resolve()
        if not pack_path.is_relative_to(bundle_root) or not pack_path.is_file():
            continue
        file_size = pack_path.stat().st_size
        items.sort(key=lambda t: t[0])
        with open(pack_path, "rb") as f:
            for off, sz, sha in items:
                if off < 0 or sz <= 0 or off + sz > file_size:
                    continue
                f.seek(off)
                tensor = _preprocess_webp(f.read(sz))
                if tensor is None:
                    continue
                batch_shas.append(sha)
                batch_tensors.append(tensor)
                if len(batch_shas) >= batch_size:
                    _flush()
    _flush()
    return scores


def extract_glyph_atlas_cuts(
    packs_roots: list[Path],
    max_single_edition: int = 2,
    work_dir: Path | None = None,
    classifier_onnx: Path | None = None,
    min_similarity: float = DEFAULT_MIN_SIMILARITY,
    min_posterior: float = DEFAULT_MIN_POSTERIOR,
    classifier_sim_ceiling: float = DEFAULT_CLASSIFIER_SIM_CEILING,
    classifier_contradiction_ceiling: float = DEFAULT_CLASSIFIER_CONTRADICTION_CEILING,
    min_classifier_prob: float = DEFAULT_MIN_CLASSIFIER_PROB,
    contradiction_max_prob: float = DEFAULT_CONTRADICTION_MAX_PROB,
    contradiction_min_top_prob: float = DEFAULT_CONTRADICTION_MIN_TOP_PROB,
) -> tuple[dict[str, dict[str, list[list]]], int]:
    """Read published Glyph Atlas pack SQLites and collect filtered headword + context scan hashes per (char, book)."""
    quality_by_unit: dict[tuple[str, str], UnitQuality] = {}
    editions_with_similarity: set[str] = set()
    if work_dir is not None:
        if not work_dir.is_dir():
            raise FileNotFoundError(f"Glyph Atlas work directory not found: {work_dir}")
        quality_by_unit, _, editions_with_similarity = load_glyph_atlas_unit_quality(work_dir)

    classifier_classes: list[str] = []
    classifier_class_set: set[str] = set()
    if classifier_onnx is not None:
        if not classifier_onnx.is_file():
            raise FileNotFoundError(f"Glyph Atlas ONNX classifier not found: {classifier_onnx}")
        classifier_classes = _load_classifier_classes(classifier_onnx)
        classifier_class_set = set(classifier_classes)

    db_candidates: list[Path] = []
    for root in packs_roots:
        if not root.exists():
            continue
        db_candidates.extend(root.glob("corpus.sqlite"))
        db_candidates.extend(root.glob("*/corpus.sqlite"))
        db_candidates.extend(root.glob("site-batches/*/corpus.sqlite"))
    seen_real: set[str] = set()
    db_paths: list[Path] = []
    for p in sorted(db_candidates):
        rp = os.path.realpath(p)
        if rp in seen_real:
            continue
        seen_real.add(rp)
        db_paths.append(p)

    # First pass: read candidate records and attach unit quality + expected variant family.
    # Each candidate tuple: (ch, book_id, ed_prefix, ed_code, prio, ctx_rank, human_verified, quality, expected_family, entry)
    candidates: list[tuple[str, str, str, str, int, int, bool, UnitQuality | None, frozenset[str], list]] = []
    needed_shas: set[str] = set()
    sha_to_families_set: dict[str, set[frozenset[str]]] = defaultdict(set)

    for db_path in db_paths:
        bundle_dir = db_path.parent
        if not (bundle_dir / "packs").is_dir():
            continue
        try:
            con = sqlite3.connect(f"file:{db_path}?mode=ro&immutable=1", uri=True)
        except sqlite3.Error:
            continue
        try:
            tables = {r[0] for r in con.execute("SELECT name FROM sqlite_master WHERE type='table'")}
            if "corpus_units" not in tables:
                continue
            cols = {r[1] for r in con.execute("PRAGMA table_info(corpus_units)")}
            has_id = "id" in cols
            has_family = "family" in cols
            select_cols = [
                "id" if has_id else "NULL",
                "character",
                "family" if has_family else "NULL",
                "document",
                "object",
                "offset",
                "size",
            ]
            rows = con.execute(
                f"SELECT {', '.join(select_cols)} FROM corpus_units "
                "WHERE character IS NOT NULL AND document IS NOT NULL AND object IS NOT NULL"
            ).fetchall()
        except sqlite3.Error:
            continue
        finally:
            con.close()

        # Group reads by pack file so each pack is opened once and read sequentially.
        by_pack: dict[str, list[tuple[int, int, str | None, str, str | None, str, str, str, int]]] = defaultdict(list)
        for uid, ch, fam_cp, doc, obj, off, sz in rows:
            if not ch or len(ch) != 1:
                continue
            pref = doc.split(":", 1)[0]
            mapped = GLYPH_ATLAS_EDITION_MAP.get(pref)
            if not mapped:
                continue
            book_id, ed_code, prio = mapped
            by_pack[obj].append((off, sz, uid, ch, fam_cp, pref, book_id, ed_code, prio))

        bundle_root = bundle_dir.resolve()
        for obj, items in by_pack.items():
            if not isinstance(obj, str) or not obj or os.path.isabs(obj):
                continue
            pack_path = (bundle_root / obj).resolve()
            if not pack_path.is_relative_to(bundle_root) or not pack_path.is_file():
                continue
            file_size = pack_path.stat().st_size
            items.sort(key=lambda t: t[0])
            with open(pack_path, "rb") as f:
                for off, sz, uid, ch, fam_cp, ed_prefix, book_id, ed_code, prio in items:
                    if not isinstance(off, int) or not isinstance(sz, int) or off < 0 or sz <= 0 or off + sz > file_size:
                        continue
                    f.seek(off)
                    try:
                        rec = json.loads(f.read(sz))
                    except Exception:
                        continue
                    if not isinstance(rec, dict):
                        continue
                    m_head = MEDIA_SHA_RE.match(rec.get("image") or "") if isinstance(rec.get("image"), str) else None
                    if not m_head:
                        continue
                    head_sha = m_head.group(1)
                    raw_ctx = rec.get("context_image")
                    m_ctx = MEDIA_SHA_RE.match(raw_ctx) if isinstance(raw_ctx, str) else None
                    ctx_sha = m_ctx.group(1) if m_ctx else ""
                    rel_box = None
                    cbox = rec.get("crop_box")
                    xbox = rec.get("context_box")
                    if ctx_sha and isinstance(cbox, dict) and isinstance(xbox, dict):
                        try:
                            cx = float(cbox.get("x", 0))
                            cy = float(cbox.get("y", 0))
                            cw = float(cbox.get("w", 0))
                            ch_h = float(cbox.get("h", 0))
                            xx = float(xbox.get("x", 0))
                            xy = float(xbox.get("y", 0))
                            xw = float(xbox.get("w") or 0)
                            xh = float(xbox.get("h") or 0)
                        except (TypeError, ValueError):
                            xw = xh = 0.0
                        if (
                            xw > 0 and xh > 0 and cw > 0 and ch_h > 0
                            and all(math.isfinite(v) for v in (cx, cy, cw, ch_h, xx, xy, xw, xh))
                        ):
                            ix1 = max(cx, xx)
                            iy1 = max(cy, xy)
                            ix2 = min(cx + cw, xx + xw)
                            iy2 = min(cy + ch_h, xy + xh)
                            if ix2 > ix1 and iy2 > iy1:
                                rx = round((ix1 - xx) / xw, 3)
                                ry = round((iy1 - xy) / xh, 3)
                                rw = round((ix2 - ix1) / xw, 3)
                                rh = round((iy2 - iy1) / xh, 3)
                                if rw > 0 and rh > 0:
                                    rel_box = [rx, ry, rw, rh]
                    entry = [head_sha, ctx_sha, ed_code, rel_box] if rel_box else [head_sha, ctx_sha, ed_code]
                    ctx_rank = 0 if (ctx_sha and rel_box) else (1 if ctx_sha else 2)

                    rec_uid = rec.get("unit_id") or rec.get("id") or uid
                    quality = quality_by_unit.get((ed_prefix, rec_uid)) if isinstance(rec_uid, str) else None
                    rec_review = rec.get("review")
                    human_verified = bool(rec.get("confirmed_by_human")) or (
                        isinstance(rec_review, str) and rec_review.strip().lower() in HUMAN_REVIEW_STATES
                    )

                    fam_cps: set[str] = {f"U+{ord(ch):04X}"}
                    if isinstance(fam_cp, str) and fam_cp:
                        fam_cps.add(fam_cp)
                    raw_members = rec.get("family_members")
                    if isinstance(raw_members, list):
                        for member in raw_members:
                            if isinstance(member, dict):
                                mcp = member.get("code_point")
                                if isinstance(mcp, str) and mcp:
                                    fam_cps.add(mcp)
                    expected_family = frozenset(fam_cps)

                    candidates.append(
                        (ch, book_id, ed_prefix, ed_code, prio, ctx_rank, human_verified, quality, expected_family, entry)
                    )

                    # Request classifier verification only for active, non-human, structurally valid cuts
                    # whose expected variant family intersects the classifier's trained classes.
                    if classifier_class_set and not (human_verified or (quality is not None and quality.human_verified)):
                        if quality is not None and (
                            not quality.active
                            or quality.page_jump
                            or quality.header_register
                            or quality.label in REJECTED_UNIT_LABELS
                        ):
                            continue
                        sim = quality.similarity if quality is not None else None
                        effective_contradiction_ceiling = max(classifier_contradiction_ceiling, min_similarity)
                        if (sim is None or sim < effective_contradiction_ceiling) and (expected_family & classifier_class_set):
                            needed_shas.add(head_sha)
                            sha_to_families_set[head_sha].add(expected_family)

    clf_scores: dict[tuple[str, frozenset[str]], ClassifierScore] = {}
    if classifier_onnx is not None and classifier_onnx.is_file() and needed_shas:
        sha_to_families = {sha: list(fams) for sha, fams in sha_to_families_set.items()}
        clf_scores = _score_crops_with_onnx(
            classifier_onnx,
            classifier_classes,
            db_paths,
            needed_shas,
            sha_to_families,
        )

    raw_by_char: dict[str, dict[str, list[tuple[tuple, str, list]]]] = defaultdict(lambda: defaultdict(list))
    reason_counts: Counter[str] = Counter()
    for ch, book_id, ed_prefix, ed_code, prio, ctx_rank, human_verified, quality, expected_family, entry in candidates:
        clf_score = clf_scores.get((entry[0], expected_family))
        keep, reason = should_keep_cut(
            human_verified=human_verified,
            quality=quality,
            edition_has_similarity=(ed_prefix in editions_with_similarity),
            clf_score=clf_score,
            min_similarity=min_similarity,
            min_posterior=min_posterior,
            classifier_sim_ceiling=classifier_sim_ceiling,
            min_classifier_prob=min_classifier_prob,
            contradiction_max_prob=contradiction_max_prob,
            contradiction_min_top_prob=contradiction_min_top_prob,
        )
        reason_counts[f"{'keep' if keep else 'drop'}:{reason}"] += 1
        if not keep:
            continue
        sort_key = cut_candidate_sort_key(
            prio=prio,
            human_verified=human_verified,
            quality=quality,
            clf_score=clf_score,
            ctx_rank=ctx_rank,
            ed_code=ed_code,
            entry=entry,
        )
        raw_by_char[ch][book_id].append((sort_key, ed_code, entry))

    total_extracted = 0
    cut_store: dict[str, dict[str, list[list]]] = defaultdict(dict)
    for ch in sorted(raw_by_char):
        by_book = raw_by_char[ch]
        for book_id in sorted(by_book):
            items = by_book[book_id]
            # Always keep one cut per distinct edition (canonical edition first, highest alignment/classifier score first).
            items.sort(key=lambda t: t[0])
            chosen: list[list] = []
            seen_editions: set[str] = set()
            seen_in_edition: set[tuple[str, str, str]] = set()
            for _, ed_code, entry in items:
                if ed_code in seen_editions:
                    continue
                seen_editions.add(ed_code)
                seen_in_edition.add((ed_code, entry[0], entry[1]))
                chosen.append(entry)
            # If only one edition exists for this book, allow up to max_single_edition distinct readings/occurrences.
            if len(seen_editions) == 1:
                for _, ed_code, entry in items:
                    if len(chosen) >= max_single_edition:
                        break
                    sig = (ed_code, entry[0], entry[1])
                    if sig in seen_in_edition:
                        continue
                    seen_in_edition.add(sig)
                    chosen.append(entry)
            if chosen:
                cut_store[ch][book_id] = chosen
                total_extracted += len(chosen)

    if work_dir is not None or classifier_onnx is not None:
        kept_total = sum(v for k, v in reason_counts.items() if k.startswith("keep:"))
        dropped_total = sum(v for k, v in reason_counts.items() if k.startswith("drop:"))
        breakdown = ", ".join(f"{k}={v}" for k, v in sorted(reason_counts.items()))
        print(f"Cut quality filter: kept {kept_total}, dropped {dropped_total} ({breakdown})")

    return cut_store, total_extracted


def load_char_store_from_shards(shards_dir: Path) -> dict[str, dict[str, list[list[str]]]]:
    """Load existing non-_ga textual quotation entries from gzipped dictionary-q shards."""
    char_store: dict[str, dict[str, list[list[str]]]] = {}
    for shard_path in sorted(shards_dir.glob("*.gz")):
        payload = json.loads(gzip.decompress(shard_path.read_bytes()).decode("utf-8"))
        if not isinstance(payload, dict):
            continue
        for ch, entry in payload.items():
            if not isinstance(entry, dict):
                continue
            text_books = {k: v for k, v in entry.items() if k != "_ga"}
            if text_books:
                char_store[ch] = text_books
    return char_store


def write_char_shards(
    char_store: dict[str, dict[str, list[list[str]]]],
    out_dir: Path,
    cut_store: dict[str, dict[str, list[list]]] | None = None,
) -> tuple[int, int, int]:
    """Write deterministic gzipped per-character quotation shards grouped by (codepoint >> 7)."""
    out_dir.mkdir(parents=True, exist_ok=True)
    for old in out_dir.glob("*.gz"):
        old.unlink()
    shards: dict[str, dict[str, dict]] = defaultdict(dict)
    all_chars = sorted(set(char_store.keys()) | (set(cut_store.keys()) if cut_store else set()))
    for ch in all_chars:
        shard_key = f"{ord(ch) >> 7:x}"
        entry: dict = {k: char_store[ch][k] for k in sorted(char_store[ch])} if ch in char_store else {}
        if cut_store and ch in cut_store:
            entry["_ga"] = {k: cut_store[ch][k] for k in sorted(cut_store[ch])}
        if entry:
            shards[shard_key][ch] = entry
    total_bytes = 0
    for shard_key in sorted(shards):
        payload = shards[shard_key]
        blob = gzip.compress(json.dumps(payload, ensure_ascii=False, separators=(",", ":")).encode("utf-8"), mtime=0)
        (out_dir / f"{shard_key}.gz").write_bytes(blob)
        total_bytes += len(blob)
    return len(all_chars), len(shards), total_bytes


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--hdic", type=Path, default=None)
    parser.add_argument("--krm", type=Path, default=None)
    parser.add_argument("--tshet-uinh", type=Path, default=None)
    parser.add_argument("--qingque", type=Path, default=None)
    parser.add_argument("--shuowen", type=Path, default=None, help="Optional path to qingque-data 说文解字.csv")
    parser.add_argument("--kanripo", type=Path, default=None, help="Optional directory containing KR1j* repos")
    parser.add_argument("--glyph-atlas-packs", type=Path, action="append", default=[], help="Optional directory containing Glyph Atlas pack bundles (repeatable)")
    parser.add_argument("--glyph-atlas-work", type=Path, default=None, help="Optional Glyph Atlas work/ directory containing <edition>/units.parquet for cut quality filtering")
    parser.add_argument("--glyph-atlas-classifier", type=Path, default=None, help="Optional Glyph Atlas ONNX classifier path for visual cut verification")
    parser.add_argument("--min-similarity", type=float, default=DEFAULT_MIN_SIMILARITY)
    parser.add_argument("--min-posterior", type=float, default=DEFAULT_MIN_POSTERIOR)
    parser.add_argument("--min-classifier-prob", type=float, default=DEFAULT_MIN_CLASSIFIER_PROB)
    parser.add_argument("--out", type=Path, default=None)
    parser.add_argument("--char-shards", type=Path, default=None, help="Optional output dir for gzipped per-char shards")
    parser.add_argument("--refresh-cuts-only", action="store_true", help="Preserve existing textual quotations from --source-shards and rebuild only _ga cuts into --char-shards")
    parser.add_argument("--source-shards", type=Path, default=None, help="Existing dictionary-q shard dir when using --refresh-cuts-only")
    args = parser.parse_args()

    if args.refresh_cuts_only:
        if not args.source_shards or not args.char_shards:
            parser.error("--refresh-cuts-only requires --source-shards and --char-shards")
        if not args.source_shards.is_dir() or not any(args.source_shards.glob("*.gz")):
            parser.error(f"--source-shards must be an existing directory containing *.gz shards: {args.source_shards}")
        if not args.glyph_atlas_packs:
            parser.error("--refresh-cuts-only requires at least one --glyph-atlas-packs directory")
        missing_packs = [str(p) for p in args.glyph_atlas_packs if not p.is_dir()]
        if missing_packs:
            parser.error(f"--glyph-atlas-packs directory not found: {', '.join(missing_packs)}")
        char_store = load_char_store_from_shards(args.source_shards)
        if not char_store:
            parser.error(f"--source-shards contained no textual dictionary entries: {args.source_shards}")
        cut_store, n_cuts = extract_glyph_atlas_cuts(
            args.glyph_atlas_packs,
            work_dir=args.glyph_atlas_work,
            classifier_onnx=args.glyph_atlas_classifier,
            min_similarity=args.min_similarity,
            min_posterior=args.min_posterior,
            min_classifier_prob=args.min_classifier_prob,
        )
        if n_cuts == 0:
            parser.error("extract_glyph_atlas_cuts returned 0 cuts; refusing to overwrite --char-shards")
        print(f"Indexed {n_cuts} Glyph Atlas scan cuts across {len(cut_store)} characters")
        n_chars, n_shards, n_bytes = write_char_shards(char_store, args.char_shards, cut_store=cut_store)
        print(f"Wrote {args.char_shards}: {n_chars} characters across {n_shards} gzipped shards ({n_bytes / 1024 / 1024:.2f} MB)")
        return

    for flag, val in (("--hdic", args.hdic), ("--krm", args.krm), ("--tshet-uinh", args.tshet_uinh), ("--qingque", args.qingque), ("--out", args.out)):
        if val is None:
            parser.error(f"{flag} is required unless --refresh-cuts-only is set")

    book_map = {b["id"]: dict(b) for b in BOOKS}
    book_years = {b["id"]: b.get("year") for b in BOOKS}
    char_store: dict[str, dict[str, list[list[str]]]] | None = (
        defaultdict(lambda: defaultdict(list)) if args.char_shards else None
    )
    corpus_jobs = [
        ("yyp", "hdic", args.hdic / "YYP.tsv", "\t", "Entry", "YY_def", "YYID", True, "SYID", "syp", 10),
        ("wang3", "tshet-uinh", args.tshet_uinh / "韻書" / "王三.csv", ",", "字頭", "釋義", "小韻號", False, None, None, 2),
        ("ktb", "hdic", args.hdic / "KTB.tsv", "\t", "Entry", "TB_def", "TBID", False, "YYID", "yyp", 2),
        ("tsj", "hdic", args.hdic / "TSJ_definitions.tsv", "\t", "Entry_word", "SJ_def", "TSJ2ID", False, None, None, 2),
        ("longkan", "qingque", args.qingque / "龙龛手镜.csv", ",", "字头", "注文", "部首", True, None, None, 2),
        ("guangyun", "tshet-uinh", args.tshet_uinh / "韻書" / "廣韻.csv", ",", "字頭", "釋義", "韻目原貌", False, None, None, 10),
        ("syp", "hdic", args.hdic / "SYP.tsv", "\t", "Entry", "SY_def", "SYID", True, None, None, 10),
        ("krm", "krm", args.krm / "krm_main.tsv", "\t", "hanzi_entry", "definition", "entry_id", False, None, None, 2),
        ("xinxiu-yupian", "qingque", args.qingque / "新修玉篇.csv", ",", "字头", "注文", "部首", True, None, None, 20),
    ]

    edges: list[dict] = []
    seen_keys: set[tuple[str, str, str]] = set()

    if args.shuowen and args.shuowen.exists():
        rows, found = extract_shuowen(args.shuowen, book_years, min_count=2, char_store=char_store)
        book_map["shuowen"]["entries"] = rows
        for edge in found:
            key = (edge["citing"], edge["cited"], edge["kind"])
            if key not in seen_keys:
                seen_keys.add(key)
                edges.append(edge)

    for book_id, source_id, path, delim, ccol, tcol, lcol, brk, acol, atarget, min_c in corpus_jobs:
        rows, found = extract_corpus(
            book_id, source_id, path, delim, ccol, tcol, lcol, brk, acol, atarget, min_c,
            book_years=book_years, char_store=char_store,
        )
        book_map[book_id]["entries"] = rows
        for edge in found:
            key = (edge["citing"], edge["cited"], edge["kind"])
            if key not in seen_keys:
                seen_keys.add(key)
                edges.append(edge)

    if args.kanripo:
        kanripo_jobs = [
            ("jiyun", "KR1j0057", 5),
            ("leipian", "KR1j0029", 5),
            ("wuyin-jixun", "KR1j0064", 10),
            ("yunhui", "KR1j0065", 10),
            ("hongwu-zhengyun", "KR1j0068", 5),
        ]
        for book_id, repo_id, min_c in kanripo_jobs:
            repo_dir = args.kanripo / repo_id
            if not repo_dir.exists():
                continue
            rows, found = extract_kanripo_paren(
                book_id, repo_dir, repo_id, book_years, min_count=min_c, char_store=char_store,
            )
            book_map[book_id]["entries"] = rows
            for edge in found:
                key = (edge["citing"], edge["cited"], edge["kind"])
                if key not in seen_keys:
                    seen_keys.add(key)
                    edges.append(edge)
        kangxi_dir = args.kanripo / "KR1j0048"
        if kangxi_dir.exists():
            rows, found = extract_kanripo_kangxi(kangxi_dir, book_years, min_count=20, char_store=char_store)
            book_map["kangxi"]["entries"] = rows
            for edge in found:
                key = (edge["citing"], edge["cited"], edge["kind"])
                if key not in seen_keys:
                    seen_keys.add(key)
                    edges.append(edge)

    # Fix direction for YYP -> SYP alignment and annotate nuanced corpus citations
    for edge in edges:
        if edge["citing"] == "yyp" and edge["cited"] == "syp" and edge["kind"] == "aligned":
            edge["citing"], edge["cited"] = "syp", "yyp"
            edge["note"] = "Surviving Original Yupian entries aligned to Songben Yupian (SYID)."
        elif edge["citing"] == "xinxiu-yupian" and edge["cited"] == "guangyun" and edge["kind"] == "quotes":
            edge["note"] = "Includes abbreviated 《韻》 citations of 《廣韻》 in the Jin edition."
        elif edge["citing"] == "kangxi" and edge["cited"] == "wuyin-pianhai" and edge["kind"] == "quotes":
            edge["note"] = "Citations marked 《篇海》 or 《五音篇海》 in Kangxi Dictionary."
        elif edge["citing"] == "kangxi" and edge["cited"] == "haipian-tradition" and edge["kind"] == "quotes":
            edge["note"] = "Citations marked 《海篇》 in Kangxi Dictionary (generic reference to Ming Haipian editions)."
        elif edge["citing"] == "kangxi" and edge["cited"] == "tangyun" and edge["kind"] == "quotes":
            edge["note"] = "Kangxi Dictionary routinely cites 《廣韻》 fanqie under the label 《唐韻》."

    for bib in BIBLIOGRAPHIC_EDGES:
        edge = {**bib, "tier": "bibliographic"}
        key = (edge["citing"], edge["cited"], edge["kind"])
        if key in seen_keys:
            continue
        # Don't duplicate a bibliographic quotes edge if a corpus-counted quotes edge already exists
        if edge["kind"] == "quotes" and any(e["citing"] == edge["citing"] and e["cited"] == edge["cited"] and e["tier"] == "corpus" for e in edges):
            continue
        seen_keys.add(key)
        edges.append(edge)

    # Validate every edge endpoint, source, and global acyclicity (DAG)
    source_ids = {s["id"] for s in SOURCES}
    adj: dict[str, list[str]] = defaultdict(list)
    for edge in edges:
        assert edge["citing"] in book_map, f"Unknown citing book: {edge['citing']}"
        assert edge["cited"] in book_map, f"Unknown cited book: {edge['cited']}"
        assert edge["citing"] != edge["cited"], f"Self-loop: {edge['citing']}"
        assert edge["sourceId"] in source_ids, f"Unknown source: {edge['sourceId']}"
        adj[edge["cited"]].append(edge["citing"])

    color: dict[str, int] = {}
    def dfs(u: str) -> None:
        color[u] = 1
        for v in adj.get(u, ()):
            if color.get(v) == 1:
                raise AssertionError(f"Cycle detected involving {u} -> {v}")
            if color.get(v, 0) == 0:
                dfs(v)
        color[u] = 2
    for node in list(adj):
        if color.get(node, 0) == 0:
            dfs(node)

    # Keep only books that participate in at least one edge
    used = {e["citing"] for e in edges} | {e["cited"] for e in edges}
    books_out = [b for b in book_map.values() if b["id"] in used]
    books_out.sort(key=lambda b: (b.get("year") if b.get("year") is not None else 9999, b["id"]))
    edges.sort(key=lambda e: (0 if e["tier"] == "corpus" else 1, -(e.get("count") or 0), e["citing"], e["cited"], e["kind"]))

    payload = {
        "sources": SOURCES,
        "books": books_out,
        "edges": edges,
    }
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    corpus_edges = sum(1 for e in edges if e["tier"] == "corpus")
    bib_edges = sum(1 for e in edges if e["tier"] == "bibliographic")
    total_samples = sum(len(e.get("samples", [])) for e in edges)
    print(f"Wrote {args.out}: {len(books_out)} books, {len(edges)} edges ({corpus_edges} corpus, {bib_edges} bibliographic), {total_samples} sample quotations")
    if args.char_shards and char_store is not None:
        cut_store = None
        if args.glyph_atlas_packs:
            cut_store, n_cuts = extract_glyph_atlas_cuts(
                args.glyph_atlas_packs,
                work_dir=args.glyph_atlas_work,
                classifier_onnx=args.glyph_atlas_classifier,
                min_similarity=args.min_similarity,
                min_posterior=args.min_posterior,
                min_classifier_prob=args.min_classifier_prob,
            )
            print(f"Indexed {n_cuts} Glyph Atlas scan cuts across {len(cut_store)} characters")
        n_chars, n_shards, n_bytes = write_char_shards(char_store, args.char_shards, cut_store=cut_store)
        print(f"Wrote {args.char_shards}: {n_chars} characters across {n_shards} gzipped shards ({n_bytes / 1024 / 1024:.2f} MB)")


if __name__ == "__main__":
    main()
