# /// script
# requires-python = ">=3.12"
# dependencies = ["fonttools[woff]>=4.50"]
# ///
# The Nôm reading marks U+16FF0 (cá) and U+16FF1 (nháy) combine with a character into one drawing. This
# cuts from Nom Na Tong 5.20 (MIT) the characters the nomnatong scheme writes with a mark, with their
# combined forms.
#   uv run scripts/build_nom_marks_font.py
import hashlib, json, os
from fontTools.subset import Options, Subsetter, load_font, save_font

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
CACHE = os.environ.get('HAN_INPUT_CACHE') or os.path.join(ROOT, 'cache')
NAME = 'NomNaTong-Regular-5.20.ttf'
with open(os.path.join(ROOT, 'scripts', 'sources', 'nomnatong.json'), encoding='utf-8') as file:
    pinned = json.load(file)[NAME]['sha256']
path = os.path.join(CACHE, 'nomnatong', NAME)
with open(path, 'rb') as file:
    if hashlib.sha256(file.read()).hexdigest() != pinned:
        raise SystemExit(f'{NAME} differs from the pinned file; run import_pua_nomnatong.py to fetch it')
with open(os.path.join(ROOT, 'data', 'nomnatong-pua.json'), encoding='utf-8') as file:
    sequences = [text for text in json.load(file)['mappings'].values() if len(text) > 1]

options = Options(flavor='woff2', layout_features=['ccmp'], notdef_outline=True, name_IDs=['*'])
font = load_font(path, options)
missing = [text for text in sequences if any(ord(char) not in font.getBestCmap() for char in text)]
subsetter = Subsetter(options)
subsetter.populate(text=''.join(sequences))
subsetter.subset(font)
out = os.path.join(ROOT, 'app', 'public', 'fonts', 'nom-marks.woff2')
save_font(font, out, options)
print(f'{len(sequences)} sequences, {font["maxp"].numGlyphs} glyphs, {os.path.getsize(out)} bytes; missing {missing}')
