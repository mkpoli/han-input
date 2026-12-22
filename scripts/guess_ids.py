# /// script
# requires-python = ">=3.10"
# dependencies = ["cairosvg", "numpy", "pillow", "torch", "timm"]
# ///
"""Read a guessed IDS from every printed record that has a glyph image and no IDS.

Writes `guess` on the record: the sequence, han2ids' confidence, the model it came from and the
image variant that won. The catalogue keeps attested descriptions in `kind: "ids"`; a guess never
enters that field. The guesses use the zi.tools dialect of han2ids v0.14.

The reader lives in the sibling han2ids checkout (v0.14.0-zitools), whose checkpoint is a release asset:

    mkdir -p cache/han2ids
    curl -L -o cache/han2ids/han2ids-v0.14-zitools-soup.pt \\
      https://github.com/mkpoli/han2ids/releases/download/v0.14.0-zitools/han2ids-v0.14-zitools-soup.pt

Run it from the han2ids checkout so its package and venv are in reach:

    cd ../han2ids
    uv run --with cairosvg python ../han-input/scripts/guess_ids.py --batch 8 \\
      --checkpoint models/han2ids-v0.14-zitools-soup.pt

`--limit` stops after that many records, for a pilot. A record that already carries `guess` is
skipped, so an interrupted run resumes; `--refresh` recomputes every existing guess.
"""
from __future__ import annotations

import argparse
import hashlib
import io
import json
import math
import os
import re
import sys
import tempfile
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CHARSETS = ROOT / "app/public/charsets"
HAN2IDS = Path(__file__).resolve().parent.parent.parent / "han2ids"
if str(HAN2IDS / "src") not in sys.path:
    sys.path.insert(0, str(HAN2IDS / "src"))

import cairosvg
import torch
from PIL import Image

from han2ids.dialects import DIALECTS, convert_dialect
from han2ids.grammar import generate, valid_ids
from han2ids.infer import Han2IDS, tensor, variants

SIZE = 224
DEFAULT_CHECKPOINT = ROOT / "cache/han2ids/han2ids-v0.14-zitools-soup.pt"
# Release checkpoints are pinned by digest so a different file cannot silently change guesses.
RELEASE_CHECKPOINTS = {
    "v0.14-zitools-soup": "8fe443e54bb41828d3431cf4f31016109616dbf4af9f64407ac606fc235c5287",
}

# The sheets hold one <symbol> per ebag glyph; a record names the sheet and the symbol.
SHEETS: dict[str, dict[str, tuple[str, str]]] = {}


def sprite_image(sheet: str, symbol: str) -> Image.Image:
    if sheet not in SHEETS:
        text = (CHARSETS / "ebag-sprites" / f"{sheet}.svg").read_text()
        symbols = {}
        for match in re.finditer(r'<symbol id="([^"]+)" viewBox="([^"]+)">(.*?)</symbol>', text, re.S):
            symbols[match.group(1)] = (match.group(2), match.group(3))
        SHEETS[sheet] = symbols
    view, body = SHEETS[sheet][symbol]
    png = cairosvg.svg2png(
        bytestring=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{view}">{body}</svg>'.encode(),
        output_width=SIZE, output_height=SIZE, background_color="white",
    )
    return Image.open(io.BytesIO(png)).convert("L")


def image_of(record: dict) -> Image.Image | None:
    if record.get("sprite"):
        return sprite_image(record["sprite"]["sheet"], record["sprite"]["symbol"])
    if record.get("glyph"):
        return Image.open(CHARSETS / record["glyph"])
    return None


def checkpoint_metadata(path: Path) -> tuple[str, str, int]:
    """The model name, checkpoint digest and maximum decode length."""
    payload = torch.load(path, map_location="cpu", weights_only=False)
    args = payload.get("args") or {}
    version = str(args.get("version") or "").strip()
    stem = path.stem
    model = version if version.startswith("han2ids-") else f"han2ids-{version}" if version else (stem if stem.startswith("han2ids-") else f"han2ids-{stem}")
    digest = hashlib.sha256(path.read_bytes()).hexdigest()
    if version in RELEASE_CHECKPOINTS and RELEASE_CHECKPOINTS[version] != digest:
        raise SystemExit(f"{path} is not the released {version} checkpoint (sha256 {digest})")
    return model, digest, int(args.get("max_len") or 48)


def dialect_prefix(reader: Han2IDS, dialect: str) -> int | None:
    if dialect == "zitools" and "<zitools>" in reader.prefix_tokens:
        return reader.prefix_tokens["<zitools>"]
    return reader.prefix_tokens.get("<babel>")


@torch.no_grad()
def read_batch(reader: Han2IDS, pictures: list[Image.Image], dialect: str, max_len: int) -> list[tuple[str, float, str, bool]]:
    """Greedy decode every crop with one encoder pass, then pick each image's reading.

    Each image owns the set of crops returned by `variants`, which can vary in length; the groups
    are tracked per image so a short group cannot shift the next image's crops.
    """
    names: list[str] = []
    flat: list[torch.Tensor] = []
    groups: list[tuple[int, int]] = []
    for picture in pictures:
        start = len(flat)
        for name, variant in variants(picture):
            names.append(name)
            flat.append(tensor(variant))
        groups.append((start, len(flat)))
    images = torch.stack(flat).to(reader.device)
    tokens, confidence = generate(
        reader.model, images, reader.itos,
        max_len=max_len, prefix_token=dialect_prefix(reader, dialect),
    )
    tokens = tokens.cpu().tolist()
    confidence = confidence.cpu().tolist()
    picked = []
    for start, end in groups:
        block = []
        for index in range(start, end):
            raw = reader.vocab.decode(tokens[index])
            text = raw if dialect == "raw" else convert_dialect(raw, dialect)
            block.append((text, float(confidence[index]), names[index], valid_ids(text)))
        if not block[0][3]:
            valid = [i for i, item in enumerate(block) if item[3]]
            best = max(valid, key=lambda i: block[i][1]) if valid else 0
        else:
            best = 0
            alternatives = [i for i in range(1, len(block)) if block[i][3]]
            if alternatives:
                candidate = max(alternatives, key=lambda i: block[i][1])
                if block[candidate][1] > block[0][1] + 0.08:
                    best = candidate
        picked.append(block[best])
    return picked


def records_files() -> list[Path]:
    return sorted(CHARSETS.glob("*_records.json"))


def targets(files: list[Path], limit: int | None, refresh: bool) -> list[tuple[Path, dict, int]]:
    found = []
    for path in files:
        data = json.loads(path.read_text())
        for index, record in enumerate(data.get("records", [])):
            if record.get("kind") == "ids" or record.get("ids") or (record.get("guess") and not refresh):
                continue
            if not (record.get("glyph") or record.get("sprite")):
                continue
            found.append((path, data, index))
            if limit and len(found) >= limit:
                return found
    return found


def write_records(path: Path, data: dict) -> None:
    """Write the document in the file's own layout, replacing it only once it is complete."""
    original = path.read_text()
    if "\n" not in original.rstrip("\n"):
        text = json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n"
    else:
        text = json.dumps(data, ensure_ascii=False, indent=2) + "\n"
    mode = path.stat().st_mode
    handle = tempfile.NamedTemporaryFile("w", encoding="utf-8", dir=path.parent, prefix=f"{path.name}.", suffix=".tmp", delete=False)
    try:
        handle.write(text)
        handle.flush()
        os.fsync(handle.fileno())
        handle.close()
        os.chmod(handle.name, mode)
        os.replace(handle.name, path)
    finally:
        if not handle.closed:
            handle.close()
        if os.path.exists(handle.name):
            os.unlink(handle.name)


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--checkpoint", type=Path, default=DEFAULT_CHECKPOINT)
    parser.add_argument("--batch", type=int, default=8, help="images per encoder pass")
    parser.add_argument("--limit", type=int, default=None)
    parser.add_argument("--refresh", action="store_true", help="recompute records that already carry a guess")
    parser.add_argument("--dialect", choices=DIALECTS, default="zitools", help="IDS dialect to write")
    args = parser.parse_args()

    model, digest, max_len = checkpoint_metadata(args.checkpoint)
    found = targets(records_files(), args.limit, args.refresh)
    print(f"{len(found)} image records to read", flush=True)
    reader = Han2IDS(args.checkpoint)
    print(f"device {reader.device}, model {model}, dialect {args.dialect}", flush=True)
    print(f"checkpoint sha256 {digest}", flush=True)
    started = time.time()
    done = valid_count = invalid_count = 0
    dirty: dict[Path, dict] = {}
    for start in range(0, len(found), args.batch):
        chunk = found[start:start + args.batch]
        pictures = []
        kept = []
        for path, data, index in chunk:
            try:
                picture = image_of(data["records"][index])
            except Exception as error:  # a missing sheet or cut image stays unguessed
                print(f"skip {path.name}#{index}: {error}", flush=True)
                continue
            if picture is not None:
                pictures.append(picture)
                kept.append((path, data, index))
        if not pictures:
            continue
        readings = read_batch(reader, pictures, args.dialect, max_len)
        if len(readings) != len(kept):
            raise RuntimeError("crop groups did not produce one reading per image")
        for (path, data, index), (ids, confidence, variant, valid) in zip(kept, readings):
            if not valid:
                invalid_count += 1
                if args.refresh:
                    data["records"][index].pop("guess", None)
                    dirty[path] = data
                continue
            valid_count += 1
            record = data["records"][index]
            record["guess"] = {
                "ids": ids,
                "confidence": round(confidence, 3),
                "model": model,
                "variant": variant,
            }
            dirty[path] = data
        done += len(kept)
        if done % (args.batch * 20) == 0:
            elapsed = time.time() - started
            print(f"{done}/{len(found)} · {done / elapsed:.1f}/s · {elapsed:.0f}s", flush=True)
        if start % (args.batch * 100) == 0:
            for path, data in dirty.items():
                write_records(path, data)
            dirty.clear()
    for path, data in dirty.items():
        write_records(path, data)
    print(f"wrote {valid_count} guesses ({invalid_count} invalid) in {time.time() - started:.0f}s", flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
