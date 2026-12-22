#!/usr/bin/env python3
"""
Build Small Seal edition cut sprite sheets and compact metadata index for Han Input.

Generates 10-column WebP sprite sheets (20 rows per sheet, 160x160 px per cell):
  0: THX      (Unicode 18.0 code chart — 藤花榭本)
  1: CCZ      (Unicode 18.0 code chart — 陳昌治本)
  2: QJZ      (Unicode 18.0 code chart — 祁雋藻本)
  3: DYC      (Unicode 18.0 code chart — 段玉裁本)
  4: TE00039  (CODH 篆書字体データセット — 說文解字 陳昌治本)
  5: Shinsen  (CODH 篆書字体データセット — 新撰篆書字典 TE00026/25/24)
  6: Renju    (CODH 篆書字体データセット — 聯珠篆文 TE00003)
  7: Tang     (Waseda ho04_00621_0002 — 唐寫本說文解字木部箋異)
  8: Hanjian  (CODH 篆書字体データセット — 汗簡 TE00005)
  9: Guwen    (Waseda ho04_00037 — 新集古文四聲韻)

Sealie and LXGW Seal are rendered directly as webfonts in the app, so sheets hold
only the 10 historical/reference print witnesses.

Usage:
  uv run --with numpy --with opencv-python-headless --with pillow \
    python3 scripts/build_seal_cuts.py \
      --spec /mnt/l/AtlasData/sealie-parts/spec160.pkl \
      --refs /mnt/l/AtlasData/sealie-parts/refs.pkl \
      --meta /mnt/l/AtlasData/sealie-parts/meta.pkl \
      --out app/public/data
"""

from __future__ import annotations

import argparse
import collections
import csv
import gzip
import json
import multiprocessing
import os
import pickle
import time
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

VARIANT_RELATIONS = frozenset({
    "equivalent",
    "overlap",
    "variant",
    "z",
    "simplified",
    "shinjitai",
    "regional",
    "shuowen",
    "compatibility",
    "semantic",
})

import cv2
import numpy as np
from PIL import Image

CELL = 160
ROWS_PER_SHEET = 20
COLS = 10

# Globals populated in parent process before fork
SP: dict = {}
REFS: dict = {}
TANG: dict = {}
HANJIAN: dict = {}
GUWEN: dict = {}
UNENCODED: dict = {}
SHEETS_DIR = ""


def render_mask(mask_bool: np.ndarray) -> np.ndarray | None:
    ys, xs = np.where(mask_bool)
    if ys.size == 0:
        return None
    crop = mask_bool[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    scale = (CELL - 16) / max(crop.shape)
    w = max(2, int(round(crop.shape[1] * scale)))
    h = max(2, int(round(crop.shape[0] * scale)))
    interp = cv2.INTER_AREA if scale < 1 else cv2.INTER_CUBIC
    img = cv2.resize(255 - crop.astype(np.uint8) * 255, (w, h), interpolation=interp)
    out = np.full((CELL, CELL), 255, dtype=np.uint8)
    y0 = (CELL - h) // 2
    x0 = (CELL - w) // 2
    out[y0:y0 + h, x0:x0 + w] = img
    return out


def unpack_spec(entry) -> np.ndarray:
    sh, bits = entry
    return np.unpackbits(bits)[:sh[0] * sh[1]].reshape(sh).astype(bool)


def render_sheet(args: tuple[int, list[str], bool]) -> tuple[int, int]:
    sheet_idx, items, is_unencoded = args
    canvas = np.full((CELL * len(items), CELL * COLS), 255, dtype=np.uint8)
    for row_i, key in enumerate(items):
        y = row_i * CELL
        if is_unencoded:
            cols_map = UNENCODED.get(key, {})
            for col_i, (packed, _) in cols_map.items():
                mask = np.unpackbits(packed)[:CELL * CELL].reshape(CELL, CELL).astype(bool)
                m = render_mask(mask)
                if m is not None:
                    canvas[y:y + CELL, col_i * CELL:(col_i + 1) * CELL] = m
            continue
        cp = key
        for ed_i in range(4):
            entry = SP.get((cp, ed_i))
            if entry is not None:
                m = render_mask(unpack_spec(entry))
                if m is not None:
                    x = ed_i * CELL
                    canvas[y:y + CELL, x:x + CELL] = m
        r39 = REFS.get((cp, "TE00039"))
        if r39:
            m = render_mask(r39[0])
            if m is not None:
                canvas[y:y + CELL, 4 * CELL:5 * CELL] = m
        for bk in ("TE00026", "TE00025", "TE00024"):
            rb = REFS.get((cp, bk))
            if rb:
                m = render_mask(rb[0])
                if m is not None:
                    canvas[y:y + CELL, 5 * CELL:6 * CELL] = m
                    break
        r03 = REFS.get((cp, "TE00003"))
        if r03:
            m = render_mask(r03[0])
            if m is not None:
                canvas[y:y + CELL, 6 * CELL:7 * CELL] = m
        rtang = TANG.get(cp)
        if rtang is not None:
            m = render_mask(rtang)
            if m is not None:
                canvas[y:y + CELL, 7 * CELL:8 * CELL] = m
        rhj = HANJIAN.get(cp)
        if rhj is not None:
            m = render_mask(rhj)
            if m is not None:
                canvas[y:y + CELL, 8 * CELL:9 * CELL] = m
        rgw = GUWEN.get(cp)
        if rgw is not None:
            m = render_mask(rgw)
            if m is not None:
                canvas[y:y + CELL, 9 * CELL:10 * CELL] = m

    out_path = os.path.join(SHEETS_DIR, f"sheet-{sheet_idx:03d}.webp")
    Image.fromarray(canvas, mode="L").save(out_path, format="WEBP", quality=80, method=4)
    return sheet_idx, os.path.getsize(out_path)


def load_variant_map(path: str, target_chars: set[str]) -> dict[str, str]:
    """Build query-char -> equivalent Small Seal modern-Han string from kanji-variants.tsv."""
    if not path or not os.path.exists(path):
        return {}
    adj: dict[str, set[str]] = collections.defaultdict(set)
    with open(path, encoding="utf-8") as f:
        lines = (line for line in f if not line.startswith("#"))
        for row in csv.DictReader(lines, delimiter="\t"):
            if row.get("relation") not in VARIANT_RELATIONS:
                continue
            a, b = row.get("a", ""), row.get("b", "")
            if a and b and a != b:
                adj[a].add(b)
                adj[b].add(a)
    out: dict[str, str] = {}
    for ch, peers in adj.items():
        hits = sorted(p for p in peers if p in target_chars and p != ch)
        if hits:
            out[ch] = "".join(hits)
    return out


def main() -> None:
    ap = argparse.ArgumentParser(description="Build Small Seal edition cut sheets and index.")
    ap.add_argument("--spec", default="/mnt/l/AtlasData/sealie-parts/spec160.pkl")
    ap.add_argument("--refs", default="/mnt/l/AtlasData/sealie-parts/refs.pkl")
    ap.add_argument("--meta", default="/mnt/l/AtlasData/sealie-parts/meta.pkl")
    ap.add_argument("--tang", default="/mnt/l/AtlasData/sealie-parts/tang_waseda.pkl")
    ap.add_argument("--hanjian", default="/mnt/l/AtlasData/sealie-parts/te00005_hanjian.pkl")
    ap.add_argument("--guwen", default="/mnt/l/AtlasData/sealie-parts/guwen_wul.pkl")
    ap.add_argument("--unencoded", default="/mnt/l/AtlasData/sealie-parts/unencoded_seal.pkl")
    ap.add_argument("--sheets-from", type=int, default=0, help="Only render WebP sheets with index >= N.")
    ap.add_argument(
        "--variants",
        default=os.path.expanduser("~/projects/Philology/glyph-atlas/data/vocab/kanji-variants.tsv"),
        help="Path to Glyph Atlas kanji-variants.tsv for 異體字/繁簡/隸定 search expansion.",
    )
    ap.add_argument("--out", default="app/public/data")
    ap.add_argument("--workers", type=int, default=4)
    ap.add_argument("--limit", type=int, default=0)
    ap.add_argument("--index-only", action="store_true", help="Only write seal-cuts.json.gz without re-rendering WebP sheets.")
    args = ap.parse_args()

    t0 = time.time()
    out_dir = Path(args.out)
    sheets_path = out_dir / "seal-sheets"
    sheets_path.mkdir(parents=True, exist_ok=True)

    global SHEETS_DIR
    SHEETS_DIR = str(sheets_path)

    print("Loading Small Seal specimen and CODH reference pickles...", flush=True)
    with open(args.spec, "rb") as f:
        SP.update(pickle.load(f))
    with open(args.refs, "rb") as f:
        REFS.update(pickle.load(f))
    with open(args.meta, "rb") as f:
        mc, rad = pickle.load(f)
    if args.tang and os.path.exists(args.tang):
        with open(args.tang, "rb") as f:
            TANG.update(pickle.load(f))
        print(f"Loaded Tang Shuowen wood-radical cuts: {len(TANG)}", flush=True)
    if args.hanjian and os.path.exists(args.hanjian):
        with open(args.hanjian, "rb") as f:
            HANJIAN.update(pickle.load(f))
        print(f"Loaded CODH TE00005 Hanjian cuts: {len(HANJIAN)}", flush=True)
    if args.guwen and os.path.exists(args.guwen):
        with open(args.guwen, "rb") as f:
            GUWEN.update(pickle.load(f))
        print(f"Loaded Waseda Guwen Sishengyun cuts: {len(GUWEN)}", flush=True)
    if args.unencoded and os.path.exists(args.unencoded):
        with open(args.unencoded, "rb") as f:
            UNENCODED.update(pickle.load(f))
        print(f"Loaded unencoded CODH seal rows: {len(UNENCODED)}", flush=True)

    all_cps = sorted(
        {c for c, _ in SP} | {c for c, _ in REFS} | set(mc.keys())
    )
    all_cps = [c for c in all_cps if 0x3D000 <= int(c, 16) <= 0x3FC3F]
    print(f"Total Small Seal code points: {len(all_cps)}", flush=True)

    rad_order = sorted(set(rad.values()), key=lambda x: (int(x.split(".")[0]), x))
    rad_list = []
    rad_to_idx: dict[str, int] = {}
    for idx, rkey in enumerate(rad_order):
        num, rcp = rkey.split(".", 1)
        rad_to_idx[rkey] = idx
        rad_list.append([int(num), rcp, mc.get(rcp, "")])

    rows = []
    batches = []
    for s_idx, start in enumerate(range(0, len(all_cps), ROWS_PER_SHEET)):
        chunk = all_cps[start:start + ROWS_PER_SHEET]
        batches.append((s_idx, chunk, False))
        for r_i, cp in enumerate(chunk):
            bits = 0
            for ed_i in range(4):
                if (cp, ed_i) in SP:
                    bits |= 1 << ed_i
            if (cp, "TE00039") in REFS:
                bits |= 1 << 4
            svol = ""
            for bk, lbl in (("TE00026", "TE00026 巻1"), ("TE00025", "TE00025 巻2"), ("TE00024", "TE00024 巻3")):
                if (cp, bk) in REFS:
                    bits |= 1 << 5
                    svol = lbl
                    break
            if (cp, "TE00003") in REFS:
                bits |= 1 << 6
            if cp in TANG:
                bits |= 1 << 7
            if cp in HANJIAN:
                bits |= 1 << 8
            if cp in GUWEN:
                bits |= 1 << 9
            ridx = rad_to_idx.get(rad.get(cp, ""), -1)
            rows.append([cp, mc.get(cp, ""), ridx, bits, svol, s_idx, r_i])

    # Append unencoded CODH seal rows at the end of the table, keyed by modern Hanzi
    unenc_hans = sorted(UNENCODED.keys(), key=ord)
    base_sheet = len(batches)
    for u_i, start in enumerate(range(0, len(unenc_hans), ROWS_PER_SHEET)):
        s_idx = base_sheet + u_i
        chunk = unenc_hans[start:start + ROWS_PER_SHEET]
        batches.append((s_idx, chunk, True))
        for r_i, han in enumerate(chunk):
            cols_map = UNENCODED[han]
            bits = 0
            svol = ""
            for col_i, (_, vol) in cols_map.items():
                bits |= 1 << col_i
                if col_i == 5 and vol:
                    svol = vol
            rows.append(["", han, -1, bits, svol, s_idx, r_i])

    total_sheets = len(batches)
    if args.sheets_from > 0:
        batches = [b for b in batches if b[0] >= args.sheets_from]
    if args.limit > 0:
        batches = batches[:args.limit]

    target_hans = {mc.get(cp, "") for cp in all_cps if mc.get(cp, "")} | set(unenc_hans)
    variants = load_variant_map(args.variants, target_hans)
    print(f"Loaded variant search map for {len(variants)} characters", flush=True)

    payload = {
        "cell": CELL,
        "rowsPerSheet": ROWS_PER_SHEET,
        "cols": COLS,
        "total": len(rows),
        "sheets": total_sheets,
        "radicals": rad_list,
        "variants": variants,
        "rows": rows,
    }
    gz_path = out_dir / "seal-cuts.json.gz"
    raw_bytes = json.dumps(payload, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    with gzip.open(gz_path, "wb", compresslevel=9) as f:
        f.write(raw_bytes)
    print(f"Wrote {gz_path} ({gz_path.stat().st_size // 1024} KB gzipped)", flush=True)

    if args.index_only:
        print(f"Done (index-only) in {time.time() - t0:.1f}s", flush=True)
        return

    t1 = time.time()
    total_bytes = 0
    done = 0
    with ProcessPoolExecutor(
        max_workers=args.workers,
        mp_context=multiprocessing.get_context("fork"),
    ) as ex:
        for _, sz in ex.map(render_sheet, batches, chunksize=4):
            total_bytes += sz
            done += 1
            if done % 100 == 0 or done == len(batches):
                elapsed = time.time() - t1
                rate = done / max(elapsed, 0.01)
                eta = (len(batches) - done) / max(rate, 0.01)
                print(
                    f"  sheets {done}/{len(batches)} ({total_bytes / 1048576:.1f} MB, {rate:.1f}/s, ETA {eta:.0f}s)",
                    flush=True,
                )

    print(f"Done in {time.time() - t0:.1f}s, total {total_bytes / 1048576:.1f} MB", flush=True)


if __name__ == "__main__":
    main()
