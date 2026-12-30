"""Build data/shiwen-authors.json from ALL 30 volumes (卷01 敘錄 + 卷02–卷30, all 14 classics)
of 《經典釋文 (四庫全書本)》 on Chinese Wikisource, with Wei–Jin / Six Dynasties historical coastline
(adapted from Natural Earth 50m + Tan Qixiang's Historical Atlas of China, vols. 3–4).
"""
import os, re, json, math
from collections import defaultdict
import cartopy.io.shapereader as shpreader
from shapely.geometry import box, Polygon
from shapely.ops import unary_union

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE_DIR = "/tmp/shiwen-ws-cache"

LEAF_PAGES = [
    ("周易", "卷02", "經典釋文 (四庫全書本)/卷02/1"),
    ("周易", "卷02", "經典釋文 (四庫全書本)/卷02/2"),
    ("尚書", "卷03", "經典釋文 (四庫全書本)/卷03"),
    ("尚書", "卷04", "經典釋文 (四庫全書本)/卷04"),
    ("毛詩", "卷05", "經典釋文 (四庫全書本)/卷05/1"),
    ("毛詩", "卷05", "經典釋文 (四庫全書本)/卷05/2"),
    ("毛詩", "卷06", "經典釋文 (四庫全書本)/卷06/1"),
    ("毛詩", "卷06", "經典釋文 (四庫全書本)/卷06/2"),
    ("毛詩", "卷07", "經典釋文 (四庫全書本)/卷07/1"),
    ("毛詩", "卷07", "經典釋文 (四庫全書本)/卷07/2"),
    ("周禮", "卷08", "經典釋文 (四庫全書本)/卷08/1"),
    ("周禮", "卷08", "經典釋文 (四庫全書本)/卷08/2"),
    ("周禮", "卷09", "經典釋文 (四庫全書本)/卷09/1"),
    ("周禮", "卷09", "經典釋文 (四庫全書本)/卷09/2"),
    ("儀禮", "卷10", "經典釋文 (四庫全書本)/卷10/1"),
    ("儀禮", "卷10", "經典釋文 (四庫全書本)/卷10/2"),
    ("禮記", "卷11", "經典釋文 (四庫全書本)/卷11/1"),
    ("禮記", "卷11", "經典釋文 (四庫全書本)/卷11/2"),
    ("禮記", "卷12", "經典釋文 (四庫全書本)/卷12/1"),
    ("禮記", "卷12", "經典釋文 (四庫全書本)/卷12/2"),
    ("禮記", "卷13", "經典釋文 (四庫全書本)/卷13"),
    ("禮記", "卷14", "經典釋文 (四庫全書本)/卷14"),
    ("左傳", "卷15", "經典釋文 (四庫全書本)/卷15"),
    ("左傳", "卷16", "經典釋文 (四庫全書本)/卷16"),
    ("左傳", "卷17", "經典釋文 (四庫全書本)/卷17/1"),
    ("左傳", "卷17", "經典釋文 (四庫全書本)/卷17/2"),
    ("左傳", "卷18", "經典釋文 (四庫全書本)/卷18/1"),
    ("左傳", "卷18", "經典釋文 (四庫全書本)/卷18/2"),
    ("左傳", "卷19", "經典釋文 (四庫全書本)/卷19/1"),
    ("左傳", "卷19", "經典釋文 (四庫全書本)/卷19/2"),
    ("左傳", "卷20", "經典釋文 (四庫全書本)/卷20/1"),
    ("左傳", "卷20", "經典釋文 (四庫全書本)/卷20/2"),
    ("公羊", "卷21", "經典釋文 (四庫全書本)/卷21/1"),
    ("公羊", "卷21", "經典釋文 (四庫全書本)/卷21/2"),
    ("穀梁", "卷22", "經典釋文 (四庫全書本)/卷22/1"),
    ("穀梁", "卷22", "經典釋文 (四庫全書本)/卷22/2"),
    ("孝經", "卷23", "經典釋文 (四庫全書本)/卷23"),
    ("論語", "卷24", "經典釋文 (四庫全書本)/卷24"),
    ("老子", "卷25", "經典釋文 (四庫全書本)/卷25"),
    ("莊子", "卷26", "經典釋文 (四庫全書本)/卷26"),
    ("莊子", "卷27", "經典釋文 (四庫全書本)/卷27/1"),
    ("莊子", "卷27", "經典釋文 (四庫全書本)/卷27/2"),
    ("莊子", "卷28", "經典釋文 (四庫全書本)/卷28"),
    ("爾雅", "卷29", "經典釋文 (四庫全書本)/卷29/1"),
    ("爾雅", "卷29", "經典釋文 (四庫全書本)/卷29/2"),
    ("爾雅", "卷30", "經典釋文 (四庫全書本)/卷30/1"),
    ("爾雅", "卷30", "經典釋文 (四庫全書本)/卷30/2"),
]

# Complete verified roster across all 14 classics (strictly 北人 / 吳人 / 僑人 / 籍貫失載)
AUTHORS = [
    # --- 北人 (north) ---
    {"id": "maochang", "name": "毛萇", "cat": "north", "era": "西漢", "origin": "趙（河間博士）", "lon": 116.09, "lat": 38.44, "source": "《漢書》", "aliases": ["毛萇", "毛"], "classic_abbr": {"毛詩"}, "dx": 10, "dy": -10, "anc": "start"},
    {"id": "duzichun", "name": "杜子春", "cat": "north", "era": "東漢", "origin": "河南緱氏", "lon": 112.78, "lat": 34.62, "source": "《周禮》賈疏", "aliases": ["杜子春", "子春", "杜"], "classic_abbr": {"周禮"}, "dx": -12, "dy": -10, "anc": "end"},
    {"id": "zhengzhong", "name": "鄭眾（司農）", "cat": "north", "era": "東漢", "origin": "河南開封", "lon": 114.35, "lat": 34.80, "source": "《後漢書》", "aliases": ["鄭司農", "司農", "鄭眾", "鄭衆"], "dx": -10, "dy": -12, "anc": "end"},
    {"id": "jiakui", "name": "賈逵", "cat": "north", "era": "東漢", "origin": "扶風平陵", "lon": 108.58, "lat": 34.36, "source": "《後漢書》", "aliases": ["賈逵", "賈"], "classic_abbr": {"左傳", "周禮"}, "dx": -10, "dy": -8, "anc": "end"},
    {"id": "xushen", "name": "許慎（說文）", "cat": "north", "era": "東漢", "origin": "汝南召陵", "lon": 114.18, "lat": 33.58, "source": "《後漢書》", "aliases": ["許慎", "說文", "説文", "許"], "dx": -12, "dy": -4, "anc": "end"},
    {"id": "marong", "name": "馬融", "cat": "north", "era": "東漢", "origin": "扶風茂陵", "lon": 108.45, "lat": 34.33, "source": "《後漢書》", "aliases": ["馬融", "馬"], "classic_abbr": {"周易", "尚書", "毛詩", "周禮", "儀禮", "禮記", "左傳", "論語"}, "dx": -10, "dy": 14, "anc": "end"},
    {"id": "zhengxuan", "name": "鄭玄", "cat": "north", "era": "東漢", "origin": "北海高密", "lon": 119.75, "lat": 36.38, "source": "《後漢書》", "aliases": ["鄭玄", "鄭𤣥", "鄭康成", "康成", "鄭"], "dx": 12, "dy": -10, "anc": "start"},
    {"id": "fanguang", "name": "樊光", "cat": "north", "era": "東漢", "origin": "京兆", "lon": 108.95, "lat": 34.26, "source": "《釋文·敘錄》", "aliases": ["樊光", "樊"], "classic_abbr": {"爾雅", "毛詩"}, "groupWith": "duyu"},
    {"id": "fuqian", "name": "服虔", "cat": "north", "era": "東漢", "origin": "河南滎陽", "lon": 113.38, "lat": 34.79, "source": "《後漢書》", "aliases": ["服虔", "服"], "classic_abbr": {"左傳"}, "dx": -14, "dy": 14, "anc": "end"},
    {"id": "yingshao", "name": "應劭", "cat": "north", "era": "東漢", "origin": "汝南南頓", "lon": 114.89, "lat": 33.46, "source": "《後漢書》", "aliases": ["應劭", "應"], "dx": 12, "dy": 8, "anc": "start"},
    {"id": "hexiu", "name": "何休", "cat": "north", "era": "東漢", "origin": "任城樊", "lon": 116.78, "lat": 35.56, "source": "《後漢書》", "aliases": ["何休", "何"], "classic_abbr": {"公羊"}, "groupWith": "lvchen"},
    {"id": "sunyan", "name": "孫炎", "cat": "north", "era": "曹魏", "origin": "樂安", "lon": 118.42, "lat": 37.05, "source": "《三國志》", "aliases": ["孫炎", "孫叔然", "孫"], "dx": 12, "dy": -8, "anc": "start"},
    {"id": "wangsu", "name": "王肅", "cat": "north", "era": "曹魏", "origin": "東海郯", "lon": 118.35, "lat": 34.62, "source": "《三國志》", "aliases": ["王肅", "王"], "classic_abbr": {"周易", "尚書", "毛詩", "禮記", "左傳", "論語"}, "dx": 12, "dy": 4, "anc": "start"},
    {"id": "wangbi", "name": "王弼", "cat": "north", "era": "曹魏", "origin": "山陽高平", "lon": 116.90, "lat": 35.10, "source": "《三國志》", "aliases": ["王弼"], "dx": 12, "dy": -6, "anc": "start"},
    {"id": "dongyu", "name": "董遇", "cat": "north", "era": "曹魏", "origin": "弘農華陰", "lon": 110.08, "lat": 34.56, "source": "《三國志》注", "aliases": ["董遇", "董"], "classic_abbr": {"周易", "左傳"}, "dx": 10, "dy": 10, "anc": "start"},
    {"id": "ruchun", "name": "如淳", "cat": "north", "era": "曹魏", "origin": "馮翊", "lon": 109.94, "lat": 34.80, "source": "《漢書》注", "aliases": ["如淳"], "dx": 10, "dy": -10, "anc": "start"},
    {"id": "mengkang", "name": "孟康", "cat": "north", "era": "曹魏", "origin": "安平廣宗", "lon": 115.15, "lat": 37.07, "source": "《三國志》注", "aliases": ["孟康"], "groupWith": "cuizhuan"},
    {"id": "sulin", "name": "蘇林", "cat": "north", "era": "曹魏", "origin": "陳留外黃", "lon": 115.15, "lat": 34.60, "source": "《三國志》注", "aliases": ["蘇林"], "groupWith": "zhengzhong"},
    {"id": "zhangyi", "name": "張揖（廣雅）", "cat": "north", "era": "曹魏", "origin": "清河", "lon": 115.67, "lat": 37.07, "source": "《魏書·江式傳》", "aliases": ["張揖", "廣雅"], "groupWith": "cuizhuan"},
    {"id": "duyu", "name": "杜預", "cat": "north", "era": "西晉", "origin": "京兆杜陵", "lon": 108.95, "lat": 34.18, "source": "《晉書》", "aliases": ["杜預", "杜"], "classic_abbr": {"左傳"}, "dx": 10, "dy": 14, "anc": "start"},
    {"id": "xiangxiu", "name": "向秀", "cat": "north", "era": "西晉", "origin": "河內懷", "lon": 113.20, "lat": 35.02, "source": "《晉書》", "aliases": ["向秀", "向"], "dx": -4, "dy": -22, "anc": "middle"},
    {"id": "simabiao", "name": "司馬彪", "cat": "north", "era": "西晉", "origin": "河內溫", "lon": 113.08, "lat": 34.94, "source": "《晉書》", "aliases": ["司馬彪", "司馬"], "groupWith": "xiangxiu"},
    {"id": "cuizhuan", "name": "崔譔", "cat": "north", "era": "西晉", "origin": "清河", "lon": 115.67, "lat": 37.07, "source": "《釋文·敘錄》", "aliases": ["崔譔", "崔"], "classic_abbr": {"莊子"}, "dx": -12, "dy": -2, "anc": "end"},
    {"id": "lvchen", "name": "呂忱（字林）", "cat": "north", "era": "西晉", "origin": "任城", "lon": 116.59, "lat": 35.42, "source": "《魏書·江式傳》", "aliases": ["呂忱", "吕忱", "字林", "呂", "吕"], "dx": -12, "dy": -12, "anc": "end"},
    {"id": "xiongansheng", "name": "熊安生", "cat": "north", "era": "北齊・北周", "origin": "長樂阜城", "lon": 116.15, "lat": 37.87, "source": "《周書》《北史》", "aliases": ["熊安生", "熊"], "classic_abbr": {"禮記", "左傳"}, "dx": 12, "dy": -2, "anc": "start"},

    # --- 僑人 (qiao) ---
    {"id": "xumiao", "name": "徐邈", "cat": "qiao", "era": "東晉", "origin": "東莞姑幕", "lon": 119.20, "lat": 36.20, "qiao": "京口", "qlon": 119.45, "qlat": 32.20, "source": "《晉書》", "aliases": ["徐邈", "徐仙民", "徐"], "dx": 10, "dy": 14, "anc": "start"},
    {"id": "xuguang", "name": "徐廣", "cat": "qiao", "era": "東晉・宋", "origin": "東莞姑幕", "lon": 119.20, "lat": 36.20, "qiao": "京口", "qlon": 119.45, "qlat": 32.20, "source": "《宋書》", "aliases": ["徐廣"], "groupWith": "xumiao"},
    {"id": "guopu", "name": "郭璞", "cat": "qiao", "era": "東晉", "origin": "河東聞喜", "lon": 111.22, "lat": 35.36, "qiao": "宣城・建康", "qlon": 118.78, "qlat": 32.06, "source": "《晉書》", "aliases": ["郭璞", "郭"], "dx": -10, "dy": -10, "anc": "end"},
    {"id": "wangyi", "name": "王廙", "cat": "qiao", "era": "東晉", "origin": "琅邪臨沂", "lon": 118.35, "lat": 35.10, "qiao": "建康", "qlon": 118.78, "qlat": 32.06, "source": "《晉書》", "aliases": ["王廙"], "dx": 12, "dy": -4, "anc": "start"},
    {"id": "caimo", "name": "蔡謨", "cat": "qiao", "era": "東晉", "origin": "陳留考城", "lon": 115.05, "lat": 34.82, "qiao": "建康・吳郡", "qlon": 118.78, "qlat": 32.06, "source": "《晉書》", "aliases": ["蔡謨", "蔡"], "classic_abbr": {"禮記", "左傳"}, "dx": 8, "dy": -14, "anc": "start"},
    {"id": "fanxuan", "name": "范宣", "cat": "qiao", "era": "東晉", "origin": "陳留", "lon": 114.48, "lat": 34.72, "qiao": "豫章", "qlon": 115.89, "qlat": 28.68, "source": "《晉書》", "aliases": ["范宣", "范"], "classic_abbr": {"禮記", "周禮"}, "dx": -6, "dy": 24, "anc": "end"},
    {"id": "fanning", "name": "范寧", "cat": "qiao", "era": "東晉", "origin": "南陽順陽", "lon": 111.55, "lat": 32.85, "qiao": "豫章", "qlon": 115.89, "qlat": 28.68, "source": "《晉書》", "aliases": ["范寧", "范甯", "范"], "classic_abbr": {"穀梁"}, "dx": -10, "dy": 6, "anc": "end"},
    {"id": "ganbao", "name": "干寶", "cat": "qiao", "era": "東晉", "origin": "新蔡", "lon": 114.98, "lat": 32.75, "qiao": "建康", "qlon": 118.78, "qlat": 32.06, "source": "《晉書》", "aliases": ["干寶", "干寳", "干"], "dx": -10, "dy": 14, "anc": "end"},
    {"id": "zhouxuzhi", "name": "周續之", "cat": "qiao", "era": "東晉・宋", "origin": "雁門廣武", "lon": 112.96, "lat": 39.07, "qiao": "豫章建昌", "qlon": 115.80, "qlat": 29.04, "source": "《宋書》", "aliases": ["周續之"], "dx": 12, "dy": -4, "anc": "start"},
    {"id": "jianwen", "name": "簡文帝（司馬昱）", "cat": "qiao", "era": "東晉", "origin": "河內溫", "lon": 113.08, "lat": 34.94, "qiao": "建康", "qlon": 118.78, "qlat": 32.06, "source": "《晉書》", "aliases": ["簡文"], "groupWith": "guopu"},
    {"id": "heyin", "name": "何胤", "cat": "qiao", "era": "齊・梁", "origin": "廬江灊", "lon": 116.56, "lat": 30.63, "qiao": "吳郡・會稽", "qlon": 120.62, "qlat": 31.30, "source": "《梁書》", "aliases": ["何胤", "何"], "classic_abbr": {"毛詩", "禮記", "論語"}, "dx": 10, "dy": -12, "anc": "start"},
    {"id": "liangwu", "name": "梁武帝（蕭衍）", "cat": "qiao", "era": "南朝梁", "origin": "蘭陵", "lon": 118.06, "lat": 34.86, "qiao": "南蘭陵・建康", "qlon": 118.78, "qlat": 32.06, "source": "《梁書》", "aliases": ["梁武", "武帝"], "groupWith": "wangyi"},
    {"id": "cuilingen", "name": "崔靈恩", "cat": "qiao", "era": "北魏→梁", "origin": "清河東武城", "lon": 115.97, "lat": 37.35, "qiao": "建康", "qlon": 118.78, "qlat": 32.06, "source": "《梁書》", "aliases": ["崔靈恩"], "dx": 10, "dy": 14, "anc": "start"},
    {"id": "wangyuangui", "name": "王元規", "cat": "qiao", "era": "梁・陳", "origin": "太原晉陽", "lon": 112.55, "lat": 37.75, "qiao": "會稽・臨海", "qlon": 120.58, "qlat": 30.00, "source": "《陳書》", "aliases": ["王元規"], "dx": -10, "dy": -8, "anc": "end"},
    {"id": "sheci", "name": "射慈", "cat": "qiao", "era": "三國吳", "origin": "彭城", "lon": 117.18, "lat": 34.26, "qiao": "建業", "qlon": 118.78, "qlat": 32.06, "source": "《釋文·敘錄》", "aliases": ["射慈"], "dx": -12, "dy": 12, "anc": "end"},
    {"id": "ligui", "name": "李軌（軓）", "cat": "qiao", "era": "東晉", "origin": "江夏", "lon": 114.30, "lat": 30.55, "qiao": "江左", "qlon": 118.78, "qlat": 32.06, "source": "《釋文·敘錄》", "aliases": ["李軌", "李軓", "李"], "dx": -12, "dy": 14, "anc": "end"},

    # --- 吳人 (wu) ---
    {"id": "weizhao", "name": "韋昭", "cat": "wu", "era": "三國吳", "origin": "吳郡雲陽", "lon": 119.58, "lat": 32.00, "source": "《三國志》", "aliases": ["韋昭", "韋"]},
    {"id": "hechang", "name": "賀瑒", "cat": "wu", "era": "齊・梁", "origin": "會稽山陰", "lon": 120.58, "lat": 30.00, "source": "《梁書》", "aliases": ["賀瑒", "賀"]},
    {"id": "huangkan", "name": "皇侃", "cat": "wu", "era": "梁", "origin": "吳郡吳縣", "lon": 120.62, "lat": 31.30, "source": "《梁書》", "aliases": ["皇侃", "皇"]},
    {"id": "shenzhong", "name": "沈重", "cat": "wu", "era": "梁・北周", "origin": "吳興武康", "lon": 119.97, "lat": 30.54, "source": "《周書》", "aliases": ["沈重", "沈"]},
    {"id": "qigun", "name": "戚袞", "cat": "wu", "era": "梁・陳", "origin": "吳郡鹽官", "lon": 120.54, "lat": 30.40, "source": "《陳書》", "aliases": ["戚袞", "戚衮", "戚"]},
    {"id": "guyewang", "name": "顧野王", "cat": "wu", "era": "梁・陳", "origin": "吳郡吳縣", "lon": 120.62, "lat": 31.30, "source": "《陳書》", "aliases": ["顧野王", "顧", "玉篇"]},
    {"id": "ludeming", "name": "陸德明", "cat": "wu", "era": "陳・隋・唐", "origin": "蘇州吳縣", "lon": 120.62, "lat": 31.30, "source": "《舊唐書》", "aliases": []},

    # --- 籍貫失載 (unknown) ---
    {"id": "liuchangzong", "name": "劉昌宗", "cat": "unknown", "era": "東晉", "origin": "郡望失載（學界多考近北方／僑姓音系）", "source": "《釋文·敘錄》", "aliases": ["劉昌宗", "劉"]},
    {"id": "shiqian", "name": "施乾", "cat": "unknown", "era": "陳", "origin": "郡望失載（陳博士）", "source": "《釋文·敘錄》", "aliases": ["施乾", "施"]},
    {"id": "xieqiao", "name": "謝嶠", "cat": "unknown", "era": "陳", "origin": "郡望失載（陳國子祭酒，或出陳郡／會稽謝氏）", "source": "《釋文·敘錄》", "aliases": ["謝嶠", "謝"]},
]

CJK = r'[\u3400-\u9FFF\U00020000-\U0003FFFF]'
NON_OP = r'[\u3400-\u9FFF\U00020000-\U0003FFFF](?<!音)(?<!反)(?<!切)'
PAT_FANQIE = re.compile(rf'({CJK}{{0,2}}{NON_OP})(?:又|亦)?(?:音)?({CJK}{{2}}[反切])')
PAT_ZHIYIN = re.compile(rf'({CJK}{{0,2}}{NON_OP})(?:又|亦)?音({CJK})(?![反切]|{CJK}[反切])')
PAT_DU = re.compile(rf'({CJK}{{0,2}}{NON_OP})(?:又|亦)?讀(?:為|如)({CJK})')

# Build alias lookup supporting multiple candidates per single-char surname disambiguated by classic
ALIAS_MAP = defaultdict(list)
for a in AUTHORS:
    for al in a["aliases"]:
        ALIAS_MAP[al].append((a["id"], a.get("classic_abbr")))

def resolve_author(prefix, classic):
    for n in (3, 2, 1):
        if len(prefix) >= n:
            cand = prefix[-n:]
            if cand in ALIAS_MAP:
                if n == 1 and len(prefix) >= 2 and prefix[-2] in "音讀為":
                    continue
                # Prefer classic-matched entry, then unrestricted entry
                for aid, cabbr in ALIAS_MAP[cand]:
                    if cabbr and classic in cabbr:
                        return aid
                for aid, cabbr in ALIAS_MAP[cand]:
                    if not cabbr:
                        return aid
    return None

def extract_entries(raw_html):
    h = re.sub(r'<style[^>]*>.*?</style>|<link[^>]*>|<span class="pagenum[^"]*"[^>]*>.*?</span>', '', raw_html, flags=re.S)
    h = h.replace('<span class="wst-dl-bracket">〈</span>', '〈').replace('<span class="wst-dl-bracket">〉</span>', '〉')
    h = re.sub(r'<br\s*/?>', '\n', h)
    txt = re.sub(r'<[^>]+>|&#8203;|\u200b', '', h)
    return [(m.group(1).strip(), re.sub(r'\s+', '', m.group(2)))
            for m in re.finditer(rf'({CJK}{{1,5}})〈([^〈〉]{{2,280}})〉', txt)]

readings_by_author = defaultdict(list)
seen_keys = set()
total_entries = 0

for classic, vol, title in LEAF_PAGES:
    fn = os.path.join(CACHE_DIR, re.sub(r'[^\w]+', '_', title) + ".html")
    entries = extract_entries(open(fn, encoding="utf-8").read())
    total_entries += len(entries)
    lu_count = 0
    for hw, note in entries:
        if any(k in hw for k in ("音義", "釋文", "四庫", "全書", "陸德")):
            continue
        if lu_count < 18:
            m0 = re.match(rf'^({CJK}{{2}}[反切])', note)
            m1 = re.match(rf'^音({CJK})(?![反切])', note)
            if m0:
                key = ("ludeming", classic, hw, m0.group(1))
                if key not in seen_keys:
                    seen_keys.add(key)
                    readings_by_author["ludeming"].append({"c": classic, "v": vol, "h": hw, "r": m0.group(1), "k": "fq", "n": note[:64]})
                    lu_count += 1
            elif m1 and m1.group(1) not in "義反切云曰同":
                key = ("ludeming", classic, hw, "音" + m1.group(1))
                if key not in seen_keys:
                    seen_keys.add(key)
                    readings_by_author["ludeming"].append({"c": classic, "v": vol, "h": hw, "r": "音" + m1.group(1), "k": "zy", "n": note[:64]})
                    lu_count += 1

        for m in PAT_FANQIE.finditer(note):
            pref, fq = m.group(1), m.group(2)
            if fq in ("相反", "正反", "音反", "如反", "本反", "亦反", "又反", "一反", "或反"):
                continue
            aid = resolve_author(pref, classic)
            if not aid: continue
            key = (aid, classic, hw, fq)
            if key not in seen_keys:
                seen_keys.add(key)
                readings_by_author[aid].append({"c": classic, "v": vol, "h": hw, "r": fq, "k": "fq", "n": note[:70]})

        for m in PAT_ZHIYIN.finditer(note):
            pref, zy = m.group(1), m.group(2)
            if zy in "義反切云曰同如本亦又或一作之於以":
                continue
            aid = resolve_author(pref, classic)
            if not aid: continue
            key = (aid, classic, hw, "音" + zy)
            if key not in seen_keys:
                seen_keys.add(key)
                readings_by_author[aid].append({"c": classic, "v": vol, "h": hw, "r": "音" + zy, "k": "zy", "n": note[:70]})

        for m in PAT_DU.finditer(note):
            pref, du = m.group(1), m.group(2)
            if du in "之於以者也矣乎":
                continue
            aid = resolve_author(pref, classic)
            if not aid: continue
            key = (aid, classic, hw, "讀" + du)
            if key not in seen_keys:
                seen_keys.add(key)
                readings_by_author[aid].append({"c": classic, "v": vol, "h": hw, "r": "讀" + du, "k": "zy", "n": note[:70]})

total_r = sum(len(v) for v in readings_by_author.values())
print(f"Swept {total_entries} entries across all 14 classics -> {total_r} attributed readings across {sum(1 for v in readings_by_author.values() if v)}/{len(AUTHORS)} authors!")
for a in AUTHORS:
    lst = readings_by_author[a["id"]]
    if lst:
        print(f"  {a['name']:8s} ({a['cat']:7s}): {len(lst):4d} (反切 {sum(1 for x in lst if x['k']=='fq'):4d}, 直音/讀 {sum(1 for x in lst if x['k']=='zy'):3d})")

# --- Wei–Jin / Six Dynasties Historical Coastline & Eastern Han–Six Dynasties Yellow River ---
# Reference: Tan Qixiang 《中國歷史地圖集》 vols. 3–4 (3rd–6th c.):
# 1. Remove post-Tang alluvial accretion in Subei (east of 范公堤/岡身線), Chongming Island, Qidong/Haimen, and Pudong/Nanhui,
#    restoring the wide funnel-shaped Yangtze Estuary (廣陵—京口江口) and ancient Hangzhou Bay north shore.
POST_TANG_SEA = unary_union([
    # Subei coast east of 鹽城–海安–如皋–靖江 + Chongming + Pudong/Nanhui
    Polygon([
        (119.85, 34.45), (120.02, 33.75), (120.22, 33.15), (120.38, 32.58),
        (120.52, 32.18), (119.88, 32.12), (120.42, 31.92), (121.02, 31.52),
        (121.25, 31.18), (121.35, 30.72), (122.90, 30.72), (122.90, 34.50),
    ]),
    # Bohai Bay / Yellow River delta modern accretion (post-1855)
    Polygon([
        (118.45, 38.25), (118.85, 37.85), (118.95, 37.35), (119.45, 37.35),
        (119.45, 38.30),
    ]),
])

# Eastern Han – Six Dynasties Yellow River (王景河道, AD 69–1048): 孟津 → 滎陽 → 黎陽 → 濮陽 → 聊城 → 商河 → 樂安/千乘入渤海
HISTORICAL_YELLOW_RIVER = [
    (107.2, 34.50), (108.8, 34.58), (110.28, 34.62), (111.2, 34.80),
    (112.45, 34.85), (113.45, 34.92), (114.25, 35.18), (114.62, 35.62),
    (115.05, 35.85), (115.75, 36.25), (116.25, 36.68), (116.95, 37.12),
    (117.75, 37.45), (118.45, 37.72), (118.82, 37.85),
]

def make_proj(lon0, lon1, lat0, lat1, W, H):
    mid_lat = math.radians((lat0 + lat1) / 2)
    dx = (lon1 - lon0) * math.cos(mid_lat)
    dy = (lat1 - lat0)
    scale = min(W / dx, H / dy)
    ox = (W - dx * scale) / 2
    oy = (H - dy * scale) / 2
    def proj(lon, lat):
        return (round(ox + (lon - lon0) * math.cos(mid_lat) * scale, 1),
                round(oy + (lat1 - lat) * scale, 1))
    return proj

def geom_paths(shp_path, bbox_tuple, proj, tol, subtract_geom=None):
    clip_box = box(*bbox_tuple)
    paths = []
    for geom in shpreader.Reader(shp_path).geometries():
        if not geom.intersects(clip_box): continue
        cl = geom.intersection(clip_box)
        if subtract_geom is not None and not cl.is_empty:
            cl = cl.difference(subtract_geom)
        if cl.is_empty: continue
        if tol > 0: cl = cl.simplify(tol, preserve_topology=True)
        def add_poly(p):
            cs = list(p.exterior.coords)
            if len(cs) >= 3:
                paths.append("M" + "L".join(f"{proj(x,y)[0]},{proj(x,y)[1]}" for x, y in cs) + "Z")
        def add_line(l):
            cs = list(l.coords)
            if len(cs) >= 2:
                paths.append("M" + "L".join(f"{proj(x,y)[0]},{proj(x,y)[1]}" for x, y in cs))
        gt = cl.geom_type
        if gt == "Polygon": add_poly(cl)
        elif gt == "MultiPolygon":
            for g in cl.geoms: add_poly(g)
        elif gt == "LineString": add_line(cl)
        elif gt == "MultiLineString":
            for g in cl.geoms: add_line(g)
        elif gt == "GeometryCollection":
            for g in cl.geoms:
                if g.geom_type == "Polygon": add_poly(g)
                elif g.geom_type == "LineString": add_line(g)
    return paths

land_shp = shpreader.natural_earth(resolution='50m', category='physical', name='land')
river_shp = shpreader.natural_earth(resolution='50m', category='physical', name='rivers_lake_centerlines')
lake_shp = shpreader.natural_earth(resolution='50m', category='physical', name='lakes')

MW, MH = 960, 860
MBOX = (107.2, 26.8, 123.0, 40.3)
mproj = make_proj(MBOX[0], MBOX[2], MBOX[1], MBOX[3], MW, MH)

IW, IH = 520, 400
IBOX = (118.1, 29.4, 121.9, 32.7)
iproj = make_proj(IBOX[0], IBOX[2], IBOX[1], IBOX[3], IW, IH)

yellow_path = "M" + "L".join(f"{mproj(x,y)[0]},{mproj(x,y)[1]}" for x, y in HISTORICAL_YELLOW_RIVER)

out_authors = []
for a in AUTHORS:
    lst = readings_by_author[a["id"]]
    # Keep up to 350 readings round-robin across all classics so every classic is represented
    if len(lst) > 350:
        by_c = defaultdict(list)
        for x in lst: by_c[x["c"]].append(x)
        kept = []
        idx_c = 0
        keys_c = list(by_c.keys())
        while len(kept) < 350:
            progressed = False
            for c in keys_c:
                if idx_c < len(by_c[c]) and len(kept) < 350:
                    kept.append(by_c[c][idx_c])
                    progressed = True
            if not progressed: break
            idx_c += 1
        lst_out = kept
    else:
        lst_out = lst
    rec = {
        "id": a["id"],
        "name": a["name"],
        "cat": a["cat"],
        "era": a["era"],
        "origin": a["origin"],
        "source": a["source"],
        "totalReadings": len(lst),
        "fqCount": sum(1 for x in lst if x["k"] == "fq"),
        "zyCount": sum(1 for x in lst if x["k"] == "zy"),
        "readings": lst_out,
    }
    if "lon" in a:
        mx, my = mproj(a["lon"], a["lat"])
        rec["mx"] = mx; rec["my"] = my
        if "dx" in a: rec["dx"] = a["dx"]; rec["dy"] = a["dy"]; rec["anc"] = a["anc"]
        if IBOX[0] <= a["lon"] <= IBOX[2] and IBOX[1] <= a["lat"] <= IBOX[3]:
            ix, iy = iproj(a["lon"], a["lat"])
            rec["ix"] = ix; rec["iy"] = iy
    if "qiao" in a:
        rec["qiao"] = a["qiao"]
        qmx, qmy = mproj(a["qlon"], a["qlat"])
        rec["qmx"] = qmx; rec["qmy"] = qmy
        if IBOX[0] <= a["qlon"] <= IBOX[2] and IBOX[1] <= a["qlat"] <= IBOX[3]:
            qix, qiy = iproj(a["qlon"], a["qlat"])
            rec["qix"] = qix; rec["qiy"] = qiy
    if "groupWith" in a:
        rec["groupWith"] = a["groupWith"]
    out_authors.append(rec)

ix0, iy0 = mproj(IBOX[0], IBOX[3])
ix1, iy1 = mproj(IBOX[2], IBOX[1])

payload = {
    "edition": {
        "title": "經典釋文（文淵閣四庫全書本，卷02–卷30・14經）",
        "sourceUrl": "https://zh.wikisource.org/wiki/經典釋文_(四庫全書本)",
        "volumes": ["周易", "尚書", "毛詩", "周禮", "儀禮", "禮記", "左傳", "公羊", "穀梁", "孝經", "論語", "老子", "莊子", "爾雅"],
        "volumeCount": 29,
        "totalExtracted": total_r,
    },
    "map": {
        "main": {
            "w": MW, "h": MH,
            "insetBox": [ix0, iy0, round(ix1 - ix0, 1), round(iy1 - iy0, 1)],
            "land": geom_paths(land_shp, MBOX, mproj, 0.035, POST_TANG_SEA),
            "lakes": geom_paths(lake_shp, MBOX, mproj, 0.025, POST_TANG_SEA),
            "rivers": geom_paths(river_shp, MBOX, mproj, 0.035, POST_TANG_SEA) + [yellow_path],
        },
        "inset": {
            "w": IW, "h": IH,
            "land": geom_paths(land_shp, IBOX, iproj, 0.012, POST_TANG_SEA),
            "lakes": geom_paths(lake_shp, IBOX, iproj, 0.008, POST_TANG_SEA),
            "rivers": geom_paths(river_shp, IBOX, iproj, 0.012, POST_TANG_SEA),
        },
    },
    "authors": out_authors,
}

out_path = os.path.join(ROOT, "data", "shiwen-authors.json")
with open(out_path, "w", encoding="utf-8") as f:
    json.dump(payload, f, ensure_ascii=False, separators=(",", ":"))
print(f"Wrote {out_path} ({os.path.getsize(out_path)/1024:.1f} KB)")
