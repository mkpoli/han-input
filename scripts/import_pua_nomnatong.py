# /// script
# requires-python = ">=3.12"
# dependencies = ["fonttools>=4.50", "pymupdf>=1.24"]
# ///
# The Nom Na Tong font's plane 15 private-use slots, named from what is published about them:
#   - Unicode characters: Unihan's kIRG_VSource (a VN- code is the font's code point), the Nôm
#     Foundation's 5.01 table, its release notes, and the road map it posted in issue 57;
#   - IDS: the release notes since 5.16, whose changes the font keeps, then the chart of IRG Working Set
#     2024, then the older notes; a variant the road map assigns to a
#     variation sequence, and that neither describes, is written 〾 and its base character.
# A slot none of them maps, whose outline in the font is the same as an encoded character's, is mapped to
# that character and listed under `derived`.
# Release 5.21 also places 20 slots at U+2FAB4–U+2FBFE, the components planned in IRG N2878R2. Unicode 18.0
# does not assign those codes, so `aliases` reads them as the slots and no slot is mapped to them.
#   uv run scripts/import_pua_nomnatong.py
import hashlib, html, json, os, re, subprocess, unicodedata, urllib.request
from collections import defaultdict
import pymupdf
from fontTools.pens.recordingPen import RecordingPen
from fontTools.ttLib import TTFont

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
CACHE = os.environ.get('HAN_INPUT_CACHE') or os.path.join(ROOT, 'cache')
REPO = 'https://github.com/nomfoundation/font'
with open(os.path.join(ROOT, 'scripts', 'sources', 'nomnatong.json'), encoding='utf-8') as file:
    PINNED = json.load(file)

PLANNED = {chr(point) for point in range(0x2FA20, 0x30000)}
ARITY = {**dict.fromkeys('⿰⿱⿴⿵⿶⿷⿸⿹⿺⿻⿼⿽㇯', 2), **dict.fromkeys('⿲⿳', 3), **dict.fromkeys('⿾⿿〾', 1)}


def fetch(name):
    entry = PINNED[name]
    path = os.path.join(CACHE, 'nomnatong', name)
    if not os.path.exists(path):
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with urllib.request.urlopen(entry['url']) as response, open(path + '.part', 'wb') as file:
            file.write(response.read())
        os.replace(path + '.part', path)
    with open(path, 'rb') as file:
        if hashlib.sha256(file.read()).hexdigest() != entry['sha256']:
            raise SystemExit(f'{name} differs from the pinned file')
    return path


def private(point):
    return 0xF0000 <= point <= 0xFFFFD or 0xE000 <= point <= 0xF8FF


def leading_ids(text):
    """The complete IDS a cell opens with, or ''. A PDF drops components its fonts cannot name, so a
    description that runs into a Latin reading or the end of the line is incomplete. A component may be one
    of the font's own slots; see spelled_out."""
    text = text.replace('&S2-01;', 'リ').strip()
    if not text or text[0] not in ARITY:
        return ''
    need, out = 1, ''
    for char in text:
        if char.isspace():
            continue
        if char not in ARITY and not (0x2460 <= ord(char) <= 0x2473 or char == '〢' or 0x2E80 <= ord(char) < 0xD800
                                      or 0x20000 <= ord(char) <= 0x3FFFF or 0xF900 <= ord(char) <= 0xFAFF
                                      or private(ord(char))):
            return ''
        need += ARITY.get(char, 0) - 1
        out += char
        if need == 0:
            return out
    return ''


def spelled_out(described, mappings, ids):
    """An IDS with each private-use component replaced by its character or IDS, or '' if one has neither."""
    out = ''
    for char in described:
        if private(ord(char)):
            char = mappings.get(ord(char)) or spelled_out(ids.get(ord(char), ''), mappings, ids)
            # A character with a reading mark is no component.
            if not char or char[-1] in '\U00016FF0\U00016FF1':
                return ''
        out += char
    return out


def placed_text(path):
    """The lines of a PDF, from the place of each character on the page."""
    out = []
    for page in pymupdf.open(path):
        rows = defaultdict(list)
        for block in page.get_text('rawdict')['blocks']:
            for line in block.get('lines', []):
                for span in line['spans']:
                    for char in span['chars']:
                        # The line that a page break cuts through is printed again on the next page.
                        if char['origin'][1] < page.rect.height:
                            rows[round(char['origin'][1])].append((char['origin'][0], char['c']))
        out += [''.join(char for _, char in sorted(rows[y], key=lambda place: place[0])) for y in sorted(rows)]
    return '\n'.join(out)


def notes_text(name):
    path = fetch(name)
    # pdftotext loses the place of many components in these notes.
    if name == 'NomNaTongNotes_5.21.pdf':
        return placed_text(path)
    if name.endswith('.pdf'):
        return subprocess.run(['pdftotext', '-layout', path, '-'], check=True, capture_output=True, text=True).stdout
    # The 5.12 notes are RTF: \uN is a signed UTF-16 unit, followed by a space.
    body = open(path, encoding='latin-1').read()
    body = re.sub(r"\\'[0-9a-f]{2}", '', body)
    body = re.sub(r'(?:\\u-?\d+ ?)+', lambda run: b''.join((int(unit) & 0xFFFF).to_bytes(2, 'little') for unit in re.findall(r'\\u(-?\d+)', run[0])).decode('utf-16-le'), body)
    # A row opens with a font switch and wraps after the glyph.
    return re.sub(r'\\[a-z]+\d* ?', '', body.replace('\\\n', '\0').replace('\n', '')).replace('\0', '\n')


def unihan():
    found = {}
    with open(os.path.join(CACHE, 'unihan', 'Unihan_IRGSources.txt'), encoding='utf-8') as file:
        for match in re.finditer(r'^U\+(\w+)\tkIRG_VSource\tVN-(F[0-9A-F]{4})$', file.read(), re.M):
            found[int(match[2], 16)] = chr(int(match[1], 16))
    return found


def conversion_table():
    with open(fetch('5.01ConversionTable.tsv'), encoding='utf-8') as file:
        return {int(a, 16): chr(int(b, 16)) for a, b in (line.split() for line in file if line.strip())}


CODE = r'(?:U\+|V-|VN-)?'


def release_notes():
    """The code moves and the IDS the release notes give, the newest note standing."""
    moves, ids, recent = {}, {}, {}
    for name in (name for name in PINNED if 'otes_' in name):
        for line in notes_text(name).splitlines():
            pairs = [
                # 5.15: the Extension J character, then its previous code; 5.07: the old code, then the new.
                *((m[2], m[1]) for m in re.finditer(r'^\S*\s+U\+([23]\w{4})\s+U\+(F\w{4})\s*$', line)),
                *((m[1], m[2]) for m in re.finditer(r'U\+(F[0-3]\w{3})\s+U\+([0-9A-E]\w{3}|[23]\w{4})\s+[⿰-⿿]', line)),
                *((m[1], m[2]) for m in re.finditer(rf'{CODE}(F[0-3]\w{{3}})\s+(?:>|to)\s+U\+([0-9A-E]\w{{3}}|[23]\w{{4}})\b', line)),
                # 5.06 and 5.09: "moved code: F0302 >" and "was U+F178C" beside the new code.
                *((m[2], m[1]) for m in re.finditer(r'(?:U\+)?\b([0-9A-E]\w{3}|[23]\w{4})\s+[⿰-⿿].*(?:moved code: |was U\+)(F[0-3]\w{3})\b', line)),
            ]
            for old, new in pairs:
                moves[int(old, 16)] = chr(int(new, 16))
            row = re.search(r'(?:^|\s)(?:U\+|VN-)?(F[0-3][0-9A-F]{3})\s+(⿰|⿱|⿲|⿳|⿴|⿵|⿶|⿷|⿸|⿹|⿺|⿻)(.*)$', line)
            if row:
                cell = row[2] + row[3]
                # "A > B" in the IDS column records the description a glyph was changed to.
                changed = re.match(r'^[^\sa-z]+\s+>\s+([⿰-⿿].*)$', cell)
                described = leading_ids(changed[1] if changed else cell)
                if described:
                    ids[int(row[1], 16)] = described
                    if tuple(map(int, re.search(r'(\d)\.(\d+)', name).groups())) >= (5, 16):
                        recent[int(row[1], 16)] = described
    # 5.17 sets this one out over two lines.
    moves[0xF007E] = '\U00020C99'
    # 5.21 prints an operator too many in the first two, and ⿰忄顔 for a slot drawn with 冫.
    recent |= {0xF2E72: '⿰扌⿰氵⿻⿻冖九丶', 0xF2ECF: '⿰扌⿰矢斗', 0xF2E1D: '⿰冫顔'}
    # 5.21 and 5.06 leave out an operator in the first two, and 5.09 writes the strokes of 犭 a second time
    # in the third; each is described as the font draws it.
    recent |= {0xF2819: '⿰亻⿰⿱㇒𰀁⿱㇒𰀁', 0xF2562: '⿰⿱口䒑⿱口肎', 0xF261A: '⿰犭主'}
    # 5.21 describes U+F2A88 as 口 beside U+F02C2, which no source describes; the font draws 手 and 毛.
    recent[0xF02C2] = '⿰手毛'
    return moves, ids, recent


def aliases():
    """The planned codes 5.21 gives to slots, each with its slot."""
    return {int(new, 16): chr(int(old, 16)) for old, new in re.findall(r'U\+(F\w{4})\s+U\+(2F\w{3})\b', notes_text('NomNaTongNotes_5.21.pdf'))}


def road_map():
    """The foundation's plan for the codes still in use: characters, reading-mark sequences, variants."""
    moves, variants = {}, {}
    section = ''
    with open(fetch('PUARoadMap.txt'), encoding='utf-8') as file:
        for line in file:
            cells = line.rstrip('\n').split('\t')
            if len(cells) < 2:
                section = cells[0].strip() or section
                continue
            point = int(cells[1][2:], 16)
            target = [int(code, 16) for code in re.findall(r'U\+(\w+)', cells[3])] if len(cells) > 3 else []
            if section in ('ca', 'nhay'):
                moves[point] = ''.join(map(chr, target))
            elif section.startswith(('IVS', 'Future IVS')):
                variants[point] = chr(target[0])
    # U+F0423 is drawn ⿰木篻 since 5.18, and the reply calls it unified with U+23813, drawn ⿱竹標.
    # The reply the file is attached to, 2026-11-16, and the one of 2026-11-20 with its correction. U+2FB44
    # and U+2FB45 are planned components, so their two slots stay unmapped.
    moves |= {0xF0423: '\U00023813', 0xF040A: '\u6ED7', 0xF094E: '\U00031F00', 0xF0195: '\U00031020', 0xF0CC3: '\U00027FD2',
              0xF07F5: '\u793C\U00016FF1', 0xF0EDB: '\u793C\U00016FF0'}
    return moves, variants


def working_set():
    """The IDS beside each VN- code in the chart of IRG Working Set 2024."""
    boxes = subprocess.run(['pdftotext', '-bbox', fetch('n2932-WS2024v5.pdf'), '-'], check=True, capture_output=True, text=True).stdout
    found = {}
    for page in boxes.split('<page ')[1:]:
        words = [(*map(float, m.groups()[:4]), html.unescape(m[5])) for m in
                 re.finditer(r'<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">([^<]*)</word>', page)]
        head = {word[4]: word for word in words if word[1] < 90}
        if 'V' not in head or 'Attributes' not in head:
            continue
        column = (head['V'][0] + head['V'][2]) / 2
        serials = sorted((word for word in words if re.fullmatch(r'\d{5}', word[4]) and word[0] < 80), key=lambda word: word[1])
        for word in words:
            code = re.fullmatch(r'VN-(F[0-9A-F]{4})', word[4])
            above = [serial for serial in serials if serial[1] < word[1]]
            if not code or not above or abs((word[0] + word[2]) / 2 - column) > 35:
                continue
            middle = (above[-1][1] + above[-1][3]) / 2
            cell = sorted(other for other in words if head['Attributes'][0] - 25 < other[0] < head['Attributes'][2] + 45
                          and abs((other[1] + other[3]) / 2 - middle) < 6)
            text = ''.join(other[4] for other in cell).replace('&S2-01;', 'リ')
            described = leading_ids(text)
            if described != text and text != 'リ':
                raise SystemExit(f'WS2024 {above[-1][4]}: cannot read {text}')
            found[int(code[1], 16)] = text
    return found


def font_slots():
    """The font's private-use slots, and the encoded characters drawn with the same outline as each."""
    font = TTFont(fetch('NomNaTong-Regular-5.21.ttf'), lazy=True)
    glyphs, shapes = font['glyf'], defaultdict(list)
    cmap = font.getBestCmap()
    for point, name in cmap.items():
        if glyphs[name].numberOfContours:
            pen = RecordingPen()
            glyphs[name].draw(pen, glyphs)
            shapes[repr(pen.value)].append(point)
    twins = {}
    for points in shapes.values():
        encoded = [point for point in points if not private(point)]
        # Two encoded characters of one shape leave the slot undecided, and a compatibility ideograph's
        # shape says nothing about a slot the notes keep apart from it.
        if len(encoded) == 1 and chr(encoded[0]) not in PLANNED and unicodedata.normalize('NFC', chr(encoded[0])) == chr(encoded[0]):
            twins |= {point: chr(encoded[0]) for point in points if private(point)}
    return {point for point in cmap if private(point)}, twins


if __name__ == '__main__':
    slots, twins = font_slots()
    moves, noted, recent = release_notes()
    planned, variants = road_map()
    irg, table = unihan(), conversion_table()
    chart = working_set()
    published = {}
    # Unihan's current source reference stands over an older note.
    for layer in (moves, table, planned, irg):
        for point, char in layer.items():
            if point in published and published[point] != char:
                print(f'U+{point:X}: {published[point]} replaced by {char}')
            published[point] = char
    derived = {point: char for point, char in twins.items() if point not in published}
    mappings = published | derived
    ids = {}
    for point in sorted((slots | noted.keys() | chart.keys() | variants.keys()) - mappings.keys()):
        ids[point] = recent.get(point) or chart.get(point) or noted.get(point) or ''
    for point, base in variants.items():
        if point in ids and not ids[point]:
            shape = base if not private(ord(base)) else mappings.get(ord(base)) or ids.get(ord(base), '')
            ids[point] = f'〾{shape}' if shape else ''
    ids = {point: spelled_out(described, mappings, ids) for point, described in ids.items()}
    source = {
        'name': 'Nom Na Tong (Hội Bảo tồn Di sản chữ Nôm, Vietnamese Nôm Preservation Foundation), plane 15 private-use slots',
        'url': REPO,
        'dataUrl': PINNED['PUARoadMap.txt']['page'],
        'retrieved': '2026-12-27',
        'sha256': PINNED['PUARoadMap.txt']['sha256'],
        'version': '5.21',
        'licence': 'MIT for the font and its release files; Unicode License v3 for Unihan. No separate terms are stated for the road map posted in issue 57 or the IRG chart; the mappings and IDS are treated as factual data.',
    }

    def ordered(record):
        return {chr(point): record[point] for point in sorted(record)}

    with open(os.path.join(ROOT, 'data', 'nomnatong-pua.json'), 'w', encoding='utf-8') as file:
        json.dump({'source': source, 'mappings': ordered(mappings), 'derived': [chr(point) for point in sorted(derived)], 'aliases': ordered(aliases())}, file, ensure_ascii=False, indent=2)
        file.write('\n')
    with open(os.path.join(ROOT, 'data', 'nomnatong-pua-codes.json'), 'w', encoding='utf-8') as file:
        json.dump({'ids': ordered(ids)}, file, ensure_ascii=False, separators=(',', ':'))
        file.write('\n')
    both = chart.keys() & noted.keys()
    print(f'{len(mappings) + len(ids)} slots: {len(published)} mapped by a published source, {len(derived)} by outline, '
          f'{sum(1 for value in ids.values() if value)} with an IDS, {sum(1 for value in ids.values() if not value)} undescribed')
    print('chart and notes differ:', [(f'{point:X}', chart[point], noted[point]) for point in sorted(both) if chart[point] != noted[point]])
    print('derived:', [f'{point:X} {char}' for point, char in sorted(derived.items())])
    print('published, not drawn alike:', [(f'{p:X}', c, twins[p]) for p, c in sorted(published.items()) if p in twins and len(c) == 1 and twins[p] != c])
