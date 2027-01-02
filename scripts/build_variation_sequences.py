# /// script
# requires-python = ">=3.11"
# dependencies = ["fonttools==4.63.0"]
# ///
"""Builds the table of variation sequences for Han characters from pinned sources.

Every sequence of the Ideographic Variation Database and every standardized sequence of an ideograph,
with its registrations, its description, the glyph GlyphWiki draws for it and the glyph a free font
maps it to. Writes to <cache>/variation-sequences, which scripts/deploy.mjs stages under /data:

  vs/index.json.gz     sources, collections, counts, and one row per base character
  vs/collections.json.gz the characters Adobe-Japan1 registers more forms of than Hanyo-Denshi and Moji_Joho
  vs/f/<block>.json.gz the sequences of 256 code points with their outlines

    uv run scripts/build_variation_sequences.py --glyphwiki <folder of the unpacked dump>

What makes two sequences of a character the same is kept apart by its ground:

  font         one font maps both to one glyph
  glyphwiki    GlyphWiki gives both one glyph, which is the judgement of its editors
  description  only the descriptions agree

`font` and `glyphwiki` give way where another witness draws the two apart, and where the pictures
shown for them differ: Jigmo is older than the dump, and GlyphWiki's editors change glyphs. IPAmj Mincho is read for
which glyph it maps a sequence to; none of its outlines are written.
"""
import argparse
import collections
import gzip
import hashlib
import json
import re
import subprocess
import urllib.request
import zipfile
from pathlib import Path

from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.ttLib import TTCollection, TTFont

ROOT = Path(__file__).resolve().parent.parent
DESCRIPTIONS = ROOT / "node_modules/ids-input/data/variant-descriptions.tsv.gz"
IVD_EDITION = "2026-08-03"
UCD = "18.0.0"
SOURCES = {
    "ivd": ("IVD_Sequences-2026-08-03.txt", f"https://www.unicode.org/ivd/data/{IVD_EDITION}/IVD_Sequences.txt",
            "2b466659c2bfde1c52e60bd9fc883ab14dfa5c583df024b80352420265d2cd87"),
    "standardized": ("StandardizedVariants-18.txt", f"https://www.unicode.org/Public/{UCD}/ucd/StandardizedVariants.txt",
                     "c7ae634a7e2bb0932258548a1e81df984fbb38e30cecf4269391d6a4f94581ac"),
    "ipamj": ("ipamjm00601.zip", "https://dforest.watch.impress.co.jp/library/i/ipamjfont/10750/ipamjm00601.zip",
              "35494e0f2896f38b3f7369a8421a895cea6440a42c0a66ac95eab47d6ed25b68"),
    "nomnatong": ("NomNaTong-Regular-5.21.ttf",
                  "https://github.com/nomfoundation/font/releases/download/v5.21/NomNaTong-Regular.ttf",
                  "8fbc5dea2750b49abbb40b68b83fc53c8050048feec09547e2dfffaa34c7606e"),
}
#: Fonts with variation sequences of their own, registered or not. Their numbering is theirs: a selector the database
#: registers can stand for another form here, so these never count as registered and never witness for one.
OWN = {"nomnatong": ("Nom Na Tong", "5.21")}
JIGMO_ZIP = "Jigmo-20250912.zip"
JIGMO_SHA256 = "5744c7386d129475d87607ca66d043c8793c65448adeaedc921b6931890e5d0b"
NOTO = Path("/usr/share/fonts/opentype/noto/NotoSerifCJK-Regular.ttc")
NOTO_SHA256 = "93069d8e9e45d515cc421c971a79e6a5777704b348e36a9ef86578bf58adef77"
DUMP_SHA256 = "5619d42567f3b75c15debe909d2ec50caeed34d50d9218710d4b1ad1622a8b9d"
#: The font that carries a collection's sequences, by the face it is drawn from.
REGISTERED = {"Adobe-Japan1": "noto-jp", "KRName": "noto-kr"}
WHOLE = re.compile(r"99:0:0:0:0:200:200:([^:$]+)(?::0:0:0)?")


def digest(path: Path) -> str:
    with path.open("rb") as file:
        return hashlib.file_digest(file, "sha256").hexdigest()


def pinned(path: Path, sha256: str) -> Path:
    if digest(path) != sha256:
        raise SystemExit(f"{path.name} does not match its pinned SHA-256.")
    return path


def source(cache: Path, name: str) -> Path:
    file, url, sha256 = SOURCES[name]
    # Inside the ignored folder: a new file elsewhere in the cache would call for a full data build.
    path = cache / "variation-sequences/sources" / file
    if not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True)
        request = urllib.request.Request(url, headers={"User-Agent": "han-input-build/1.0"})
        path.write_bytes(urllib.request.urlopen(request, timeout=300).read())
    return pinned(path, sha256)


class Face:
    """A font: the glyph it maps a character or a sequence to, and that glyph's outline."""

    def __init__(self, font: TTFont):
        self.font, self.cmap, self.glyphs = font, font.getBestCmap(), font.getGlyphSet()
        self.scale, self.top = 1000 / font["head"].unitsPerEm, font["OS/2"].sTypoAscender
        self.sequences = {(base, selector): glyph or self.cmap.get(base)
                          for table in font["cmap"].tables if table.format == 14
                          for selector, pairs in table.uvsDict.items() for base, glyph in pairs}

    def outline(self, glyph: str) -> str:
        """The glyph as an SVG path in a 1000 × 1000 box, y down from the em's top, in whole units."""
        pen = DecomposingRecordingPen(self.glyphs)
        self.glyphs[glyph].draw(pen)
        at = lambda p: f"{round(p[0] * self.scale)} {round((self.top - p[1]) * self.scale)}"
        out = []
        for op, points in pen.value:
            if op in ("closePath", "endPath"):
                out.append("Z")
            elif op == "moveTo":
                out.append("M" + at(points[0]))
            elif op == "lineTo":
                out.append("L" + at(points[0]))
            elif op == "curveTo":
                out.append("C" + " ".join(map(at, points)))
            else:
                *offs, end = points
                if end is None:
                    end = tuple((a + b) / 2 for a, b in zip(offs[-1], offs[0]))
                    out.append("M" + at(end))
                for k, off in enumerate(offs):
                    on = tuple((a + b) / 2 for a, b in zip(off, offs[k + 1])) if k + 1 < len(offs) else end
                    out.append(f"Q{at(off)} {at(on)}")
        return "".join(out)


def registry(cache: Path) -> dict[tuple[int, int], list[tuple[str, str]]]:
    """Each sequence with its registrations; a standardized one carries the compatibility ideograph it stands for."""
    rows = collections.defaultdict(list)
    for line in source(cache, "ivd").read_text(encoding="utf-8").splitlines():
        if line and not line.startswith("#"):
            sequence, collection, identifier = (cell.strip() for cell in line.split(";"))
            base, selector = (int(value, 16) for value in sequence.split())
            rows[base, selector].append((collection, identifier))
    for line in source(cache, "standardized").read_text(encoding="utf-8").splitlines():
        found = re.match(r"([0-9A-F]+) (FE0[0-9A-F]); CJK COMPATIBILITY IDEOGRAPH-([0-9A-F]+);", line)
        if found:
            rows[int(found[1], 16), int(found[2], 16)].append(("Standardized", f"U+{found[3]}"))
    return dict(sorted(rows.items()))


def glyphwiki(folder: Path) -> dict[str, str]:
    rows = {}
    with pinned(folder / "dump_newest_only.txt", DUMP_SHA256).open(encoding="utf-8") as file:
        for line in file:
            cells = line.split("|")
            if len(cells) == 3:
                rows[cells[0].strip()] = cells[2].strip()
    return rows


def resolve(name: str, dump: dict[str, str]) -> str | None:
    """The glyph a name ends at once the names that only repeat another glyph are followed."""
    seen = set()
    while name in dump and name not in seen:
        seen.add(name)
        whole = WHOLE.fullmatch(dump[name])
        if not whole:
            return name
        name = whole[1]
    return None


def drawn_by_kage(names: list[str], dump: dict[str, str]) -> dict[str, str]:
    """Outlines of glyphs Jigmo lacks, drawn from GlyphWiki's strokes."""
    needed, queue = {}, list(names)
    while queue:
        name = queue.pop()
        if name in needed:
            continue
        needed[name] = dump[name]
        queue += [part.split(":")[7].split("@")[0] for part in dump[name].split("$") if part.startswith("99:")]
    done = subprocess.run(["bun", str(ROOT / "scripts/draw_glyphwiki.mjs")], text=True, check=True, capture_output=True,
                          input=json.dumps({"names": names, "glyphs": needed}))
    paths = json.loads(done.stdout)
    if empty := [name for name in names if not paths.get(name)]:
        raise SystemExit(f"No outline for {', '.join(empty)}.")
    return paths


def groups(members: dict[tuple[int, int], object], apart) -> list[list[tuple[int, int]]]:
    """The sequences of one character that share a value, unless `apart` finds two of them drawn differently."""
    held = collections.defaultdict(list)
    for (base, selector), value in members.items():
        if value is not None:
            held[base, value].append((base, selector))
    return [group for group in held.values() if len(group) > 1 and not apart(group)]


#: The collections the topic page compares, in the order of its counts.
COMPARED = ("Adobe-Japan1", "Hanyo-Denshi", "Moji_Joho")


def compared(rows: dict, pictures: dict, wiki: dict) -> dict:
    """What the page on the three Japanese collections shows: how many characters each registers more sequences of, and
    the forms of those only Adobe-Japan1 tells apart. `all` are the characters every one of the three has."""
    held = collections.defaultdict(lambda: [0, 0, 0])
    for (base, _), entries in rows.items():
        for at in {COMPARED.index(kind) for kind, _ in entries if kind in COMPARED}:
            held[base][at] += 1
    in_all = {base: counts for base, counts in held.items() if all(counts)}
    outlines: dict[str, int] = {}

    def char(base: int) -> dict:
        return {"char": chr(base), "counts": held[base], "sequences": [
            {"vs": f"{key[1]:04X}", "in": [[COMPARED.index(kind), name] for kind, name in entries if kind in COMPARED],
             "glyph": wiki[key], "path": outlines.setdefault(pictures[key], len(outlines)) if key in pictures else None}
            for key, entries in rows.items() if key[0] == base and any(kind in COMPARED for kind, _ in entries)]}

    fewer = [char(base) for base, (a, h, m) in in_all.items() if a > h and a > m]
    partly = [char(base) for base, (a, h, m) in held.items() if a > max(h, m) and bool(h) != bool(m)]
    absent = [char(base) for base, (a, h, m) in held.items() if a > 1 and not h and not m]
    return {"ivd": IVD_EDITION, "collections": COMPARED, "counts": {
        "all": len(in_all), "aj1OverMj": sum(a > m for a, _, m in in_all.values()), "mjOverAj1": sum(m > a for a, _, m in in_all.values())},
        "fewer": fewer, "partly": partly, "absent": absent, "outlines": list(outlines)}


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--cache", type=Path, default=ROOT / "cache")
    parser.add_argument("--glyphwiki", type=Path, required=True)
    parser.add_argument("--noto", type=Path, default=NOTO)
    args = parser.parse_args()
    cache = args.cache

    rows = registry(cache)
    descriptions = {}
    with gzip.open(DESCRIPTIONS, "rt", encoding="utf-8") as file:
        for line in file:
            if not line.startswith("#"):
                text, description, how, _ = line.rstrip("\n").split("\t")
                descriptions[ord(text[0]), ord(text[1])] = (description, how)
    dump = glyphwiki(args.glyphwiki)

    collection = TTCollection(pinned(args.noto, NOTO_SHA256), lazy=True).fonts
    noto = {"noto-jp": Face(collection[0]), "noto-kr": Face(collection[1])}
    with zipfile.ZipFile(source(cache, "ipamj")) as archive:
        with archive.open("ipamjm.ttf") as file:
            ipamj = Face(TTFont(file))
    with zipfile.ZipFile(pinned(cache / JIGMO_ZIP, JIGMO_SHA256)) as archive:
        jigmo = [Face(TTFont(archive.open(name))) for name in sorted(archive.namelist()) if name.lower().endswith(".ttf")]

    def of_jigmo(point: int) -> tuple[Face, str] | None:
        return next(((face, face.cmap[point]) for face in jigmo if point in face.cmap), None)

    wiki = {key: resolve(f"u{key[0]:04x}-u{key[1]:04x}", dump) for key in rows}
    pictures: dict[tuple[int, int], str] = {}
    for key, entries in rows.items():
        # Jigmo draws a compatibility ideograph at its own code point, the canonical equal of its sequence.
        compatibility = next((int(name[2:], 16) for kind, name in entries if kind == "Standardized"), None)
        held = of_jigmo(compatibility) if compatibility else next(
            ((face, face.sequences[key]) for face in jigmo if face.sequences.get(key)), None)
        if held:
            pictures[key] = held[0].outline(held[1])
    late = sorted({wiki[key] for key in rows if key not in pictures and wiki[key]})
    kage = drawn_by_kage(late, dump) if late else {}
    from_dump = {key for key in rows if key not in pictures and wiki[key] in kage}
    for key in from_dump:
        pictures[key] = kage[wiki[key]]

    witnesses = {name: face.sequences for name, face in (*noto.items(), ("ipamj", ipamj))}

    def apart_in(names):
        return lambda group: any(len({witnesses[name][key] for key in group if key in witnesses[name]}) > 1 for name in names)

    def pictured_apart(group):
        return len({pictures.get(key) for key in group}) > 1 or len({wiki[key] for key in group}) > 1

    same = {"font": [], "glyphwiki": [], "description": []}
    for name, mapped in witnesses.items():
        others = apart_in([other for other in witnesses if other != name])
        for group in groups({key: mapped.get(key) for key in rows}, lambda g: others(g) or pictured_apart(g)):
            if not any(set(group) <= set(held) for held in same["font"]):
                same["font"] = [held for held in same["font"] if not set(held) <= set(group)] + [group]
    drawn_apart = apart_in(witnesses)
    same["glyphwiki"] = groups(wiki, lambda g: drawn_apart(g) or pictured_apart(g))
    # A drawn glyph has only its character's description, which says nothing of its own form.
    own = {key: descriptions[key][0] if key in descriptions and descriptions[key][1] != "drawn" else None for key in rows}
    same["description"] = [group for group in groups(own, lambda _: False)
                           if not any(set(group) <= set(held) for held in same["font"] + same["glyphwiki"])]
    # Every sequence but the first of its form, which the view of different forms leaves out.
    folded = {key for ground in ("font", "glyphwiki") for group in same[ground] for key in group[1:]}
    marks = collections.defaultdict(dict)
    for ground, held in same.items():
        number = collections.Counter()
        for group in held:
            number[group[0][0]] += 1
            for key in group:
                marks[key].setdefault(ground, []).append(number[group[0][0]])

    own_bases = {base for name in OWN for base, _ in Face(TTFont(source(cache, name))).sequences}
    alone = {base: held[0].outline(held[1]) for base in {base for base, _ in rows} | own_bases if (held := of_jigmo(base))}

    def plain(key: tuple[int, int]) -> list[str]:
        """The witnesses that draw the sequence with the glyph of the character alone; none where one that has the sequence does not."""
        base = key[0]
        found = {name: face.sequences[key] == face.cmap.get(base) for name, face in (*noto.items(), ("ipamj", ipamj))
                 if key in face.sequences}
        if wiki[key]:
            found["glyphwiki"] = wiki[key] == resolve(f"u{base:04x}", dump) and pictures.get(key) == alone.get(base)
        return list(found) if found and all(found.values()) else []

    collections_used = sorted({kind for entries in rows.values() for kind, _ in entries} - {"Standardized"}) + ["Standardized"]
    blocks: dict[int, dict] = collections.defaultdict(lambda: {"outlines": [], "chars": {}})
    held_at: dict[int, dict[str, int]] = collections.defaultdict(dict)

    def keep(block: int, path: str | None) -> int | None:
        if path is None:
            return None
        if path not in held_at[block]:
            held_at[block][path] = len(blocks[block]["outlines"])
            blocks[block]["outlines"].append(path)
        return held_at[block][path]

    index = collections.defaultdict(list)
    counted = collections.Counter()
    for key, entries in rows.items():
        base, selector = key
        block = base >> 8
        char = blocks[block]["chars"].setdefault(chr(base), {
            "plain": keep(block, alone.get(base)), "sequences": []})
        row = {"vs": f"{selector:04X}", "in": [[collections_used.index(kind), name] for kind, name in entries]}
        if key in pictures:
            row["wiki"] = keep(block, pictures[key])
            row["glyph"] = wiki[key]
            if key in from_dump:
                row["dump"] = 1
            counted["glyphwiki"] += 1
        else:
            counted["without"] += 1
        face = next((REGISTERED[kind] for kind, _ in entries if kind in REGISTERED), None)
        if face and key in noto[face].sequences:
            row["font"] = [face, keep(block, noto[face].outline(noto[face].sequences[key]))]
            counted["font"] += 1
        if key in descriptions:
            row["ids"], how = descriptions[key]
            if how == "drawn":
                row["loose"] = 1
        if marks[key]:
            row["same"] = marks[key]
        if found := plain(key):
            row["plain"] = found
        char["sequences"].append(row)
        index[base].append(({kind for kind, _ in entries}, key in folded))

    fonts = []
    for name, (title, version) in OWN.items():
        face = Face(TTFont(source(cache, name)))
        for (base, selector), glyph in sorted(face.sequences.items()):
            block = base >> 8
            char = blocks[block]["chars"].setdefault(chr(base), {"plain": keep(block, alone.get(base)), "sequences": []})
            row = {"vs": f"{selector:04X}", "font": [name, keep(block, face.outline(glyph))]}
            if (base, selector) in rows:
                row["registered"] = 1
            if glyph == face.cmap.get(base):
                row["plain"] = [name]
            char.setdefault("own", []).append(row)
        fonts.append({"id": name, "name": title, "version": version, "sequences": len(face.sequences),
                      "unregistered": sum(1 for key in face.sequences if key not in rows),
                      "chars": "".join(map(chr, sorted({base for base, _ in face.sequences})))})

    out = cache / "variation-sequences"
    (out / "f").mkdir(parents=True, exist_ok=True)
    for old in (out / "f").glob("*.gz"):
        old.unlink()
    write = lambda path, value: path.write_bytes(gzip.compress(
        json.dumps(value, ensure_ascii=False, separators=(",", ":")).encode(), 9, mtime=0))
    for block, value in blocks.items():
        write(out / "f" / f"{block:x}.json.gz", value)
    counts = {"sequences": len(rows), "characters": len(index), "registrations": sum(map(len, rows.values())),
              "forms": sum(1 for held in index.values() for _, repeated in held if not repeated),
              **{name: counted[name] for name in ("glyphwiki", "font", "without")},
              "shared": sum(1 for entries in rows.values() if len(entries) > 1),
              "same": {ground: [len({key for group in held for key in group}), len(held)] for ground, held in same.items()},
              "plain": sum(1 for key in rows if plain(key))}
    write(out / "index.json.gz", {
        "ivd": IVD_EDITION, "ucd": UCD, "collections": collections_used, "counts": counts, "fonts": fonts,
        # Character, how many sequences, how many forms, and how many sequences each collection registers.
        "chars": [[chr(base), len(held), sum(1 for _, repeated in held if not repeated),
                   [sum(1 for kinds, _ in held if name in kinds) for name in collections_used]] for base, held in index.items()]})
    write(out / "collections.json.gz", compared(rows, pictures, wiki))
    # scripts/deploy.mjs makes the same digest and stops at a table built from other descriptions or by another script.
    (out / "built-from.sha256").write_text(hashlib.sha256(DESCRIPTIONS.read_bytes() + Path(__file__).read_bytes()).hexdigest() + "\n")
    print(json.dumps(counts, indent=2))
    print(json.dumps(fonts))
    size = sum(path.stat().st_size for path in out.rglob("*.gz"))
    print(f"{len(blocks)} blocks, {size / 1e6:.1f} MB, {len(late)} glyphs drawn from the dump")


if __name__ == "__main__":
    main()
