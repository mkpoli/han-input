#!/usr/bin/env python3
"""
Extract verified archaic/seal (古文) glyph cuts from Waseda University Library's
《新集古文四聲韻》 (WUL ho04_00037, Public Domain) aligned to Unicode 18.0 Small Seal
code points.

Each entry in WUL ho04_00037 begins with a hollow circle `○` followed by a bold
Kaishu headword and then one or more archaic (古文) forms with double-column source
notes. We detect `○` markers per column, verify the Kaishu headword below each `○`
with the Glyph Atlas character classifier AND the Kanripo KR1j0028 headword list,
and extract the immediately following Guwen glyph as a clean boolean ink mask.

Usage:
  ~/projects/Philology/glyph-atlas/.venv/bin/python scripts/extract_guwen_cuts.py \
    --out /mnt/l/AtlasData/sealie-parts/guwen_wul.pkl
"""

from __future__ import annotations

import argparse
import glob
import os
import pickle
import re
from pathlib import Path

import cv2
import numpy as np
import pymupdf
from PIL import Image, ImageDraw

from glyph_atlas import classify

DEFAULT_PDF_DIR = os.path.expanduser(
    "~/projects/Philology/glyph-atlas/cache/commons/guwen-sishengyun-wul"
)
DEFAULT_KANRIPO_DIR = os.path.expanduser(
    "~/projects/Philology/glyph-atlas/cache/kanripo/KR1j0028"
)
DEFAULT_MODEL = os.path.expanduser(
    "~/projects/Philology/glyph-atlas/models/classifier/artifacts/classifier.onnx"
)
DEFAULT_META = "/mnt/l/AtlasData/sealie-parts/meta.pkl"
CELL = 160


def load_kanripo_headwords(kanripo_dir: str) -> set[str]:
    """Collect all attested headwords from Kanripo KR1j0028_001..005.txt."""
    heads: set[str] = set()
    for fn in sorted(glob.glob(os.path.join(kanripo_dir, "KR1j0028_00[1-5].txt"))):
        txt = Path(fn).read_text(encoding="utf-8")
        # Entries follow ○ or start of rhyme group
        for m in re.finditer(r"○([\u3400-\u9fff\U00020000-\U0002ffff])", txt):
            heads.add(m.group(1))
        # Also include the first character of each rhyme group (e.g., 東 in 一東)
        for m in re.finditer(r"\n([\u3400-\u9fff])\u3000", txt):
            heads.add(m.group(1))
    return heads


def detect_column_bounds(bw: np.ndarray, x_start: int, x_end: int, y_top: int, y_bot: int) -> list[tuple[int, int]]:
    """Find the 6 vertical columns inside one half-page using vertical ink projection."""
    roi = bw[y_top:y_bot, x_start:x_end]
    h = roi.shape[0]
    if h < 100:
        return []
    col_sum = (roi > 0).sum(axis=0)
    # Vertical rules span at least 55% of the frame height
    is_rule = col_sum > (0.55 * h)
    # Cluster contiguous rule x positions
    rules: list[int] = []
    in_run = False
    run_start = 0
    for x, flag in enumerate(is_rule):
        if flag and not in_run:
            in_run = True
            run_start = x
        elif not flag and in_run:
            in_run = False
            rules.append(x_start + (run_start + x - 1) // 2)
    if in_run:
        rules.append(x_start + (run_start + len(is_rule) - 1) // 2)
    # Filter closely spaced double border lines
    merged: list[int] = []
    for rx in rules:
        if not merged or rx - merged[-1] > 45:
            merged.append(rx)
        else:
            merged[-1] = (merged[-1] + rx) // 2
    # Keep intervals of plausible column width (125..275 px at 100 dpi)
    cols: list[tuple[int, int]] = []
    for a, b in zip(merged, merged[1:]):
        if 125 <= (b - a) <= 275:
            cols.append((a + 14, b - 14))
    # Fallback: if the 6 vertical rules weren't cleanly detected, divide the half-page frame into 6 equal columns
    if len(cols) < 5:
        if len(merged) >= 2:
            f0, f1 = merged[0], merged[-1]
        else:
            f0, f1 = x_start + 30, x_end - 30
        if (f1 - f0) >= 850:
            step = (f1 - f0) / 6.0
            cols = [(int(f0 + i * step) + 14, int(f0 + (i + 1) * step) - 14) for i in range(6)]
    return cols


def detect_circles(bw: np.ndarray, col_x0: int, col_x1: int, y_top: int, y_bot: int) -> list[tuple[int, int, int, int]]:
    """Detect hollow `○` entry markers inside a single column."""
    sub = bw[y_top:y_bot, col_x0:col_x1]
    closed = cv2.morphologyEx(sub, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
    contours, hierarchy = cv2.findContours(closed, cv2.RETR_TREE, cv2.CHAIN_APPROX_SIMPLE)
    if hierarchy is None:
        return []
    hier = hierarchy[0]
    found: list[tuple[int, int, int, int]] = []
    for i, cnt in enumerate(contours):
        x, y, w, h = cv2.boundingRect(cnt)
        if not (20 <= w <= 48 and 20 <= h <= 48):
            continue
        if not (0.72 <= w / h <= 1.38):
            continue
        child = hier[i][2]
        if child == -1:
            continue
        area = cv2.contourArea(cnt)
        perim = cv2.arcLength(cnt, True)
        if perim == 0:
            continue
        circ = 4.0 * np.pi * area / (perim * perim)
        carea = cv2.contourArea(contours[child])
        if circ < 0.55 or carea < 0.18 * area:
            continue
        found.append((col_x0 + x, y_top + y, w, h))
    found.sort(key=lambda b: b[1])
    # Deduplicate overlapping detections
    dedup: list[tuple[int, int, int, int]] = []
    for b in found:
        if not dedup or b[1] - dedup[-1][1] > 40:
            dedup.append(b)
    return dedup


def extract_glyph_block(
    bw_col: np.ndarray,
    y_start: int,
    y_limit: int,
    min_h: int = 45,
    max_h: int = 145,
) -> tuple[int, int, np.ndarray] | None:
    """Find the first full-width glyph block in `bw_col[y_start:y_limit]`."""
    if y_limit - y_start < min_h:
        return None
    sub = bw_col[y_start:y_limit, :]
    row_ink = (sub > 0).sum(axis=1)
    # Find first ink row with >= 4 ink pixels
    ys = np.where(row_ink >= 4)[0]
    if ys.size == 0:
        return None
    top = int(ys[0])
    # Walk downward until a clear horizontal gap (>= 9 px of <= 2 ink pixels)
    # or max_h is reached.
    gap = 0
    bot = top
    for y in range(top, min(len(row_ink), top + max_h)):
        if row_ink[y] <= 2:
            gap += 1
            if gap >= 9 and (y - gap - top) >= min_h:
                bot = y - gap + 1
                break
        else:
            gap = 0
            bot = y + 1
    if bot - top < min_h:
        return None
    crop = sub[top:bot, :].copy()
    # Strip any residual frame border lines along edges
    ch, cw = crop.shape
    if ch > 20 and cw > 20:
        # Remove edge vertical border lines (spanning >= 65% of crop height within 14px of edge)
        col_sums = (crop > 0).sum(axis=0)
        for x in range(min(14, cw)):
            if col_sums[x] >= 0.65 * ch:
                crop[:, x] = 0
        for x in range(max(0, cw - 14), cw):
            if col_sums[x] >= 0.65 * ch:
                crop[:, x] = 0
        # Remove edge horizontal border lines (spanning >= 65% of crop width within 14px of top/bottom)
        row_sums = (crop > 0).sum(axis=1)
        for y in range(min(14, ch)):
            if row_sums[y] >= 0.65 * cw:
                crop[y, :] = 0
        for y in range(max(0, ch - 14), ch):
            if row_sums[y] >= 0.65 * cw:
                crop[y, :] = 0
    # Trim left/right empty margins
    col_ink = (crop > 0).sum(axis=0)
    xs = np.where(col_ink >= 2)[0]
    if xs.size == 0:
        return None
    x0, x1 = int(xs[0]), int(xs[-1]) + 1
    if (x1 - x0) < 28:
        return None
    return y_start + top, y_start + bot, crop[:, x0:x1]


def normalize_mask(crop_bin: np.ndarray) -> np.ndarray | None:
    """Center a binary ink crop (255=ink) into a 160x160 boolean mask."""
    mask = crop_bin > 0
    ys, xs = np.where(mask)
    if ys.size < 40:
        return None
    tight = mask[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    scale = (CELL - 16) / max(tight.shape)
    w = max(2, int(round(tight.shape[1] * scale)))
    h = max(2, int(round(tight.shape[0] * scale)))
    interp = cv2.INTER_AREA if scale < 1 else cv2.INTER_CUBIC
    resized = cv2.resize(tight.astype(np.uint8) * 255, (w, h), interpolation=interp)
    out = np.zeros((CELL, CELL), dtype=bool)
    y0 = (CELL - h) // 2
    x0 = (CELL - w) // 2
    out[y0:y0 + h, x0:x0 + w] = resized > 110
    return out


def is_likely_double_column_note(crop_bin: np.ndarray, col_w: int) -> bool:
    """Reject crops that look like double-column small gloss notes (e.g. 古孝經, 第二十三)."""
    h, w = crop_bin.shape
    if w < col_w * 0.42:
        return False
    # Double-column notes have a clear vertical white gutter down the middle
    mid0 = int(w * 0.36)
    mid1 = int(w * 0.64)
    mid_ink = (crop_bin[:, mid0:mid1] > 0).sum(axis=0)
    if mid_ink.size == 0 or mid_ink.min() > 1:
        return False
    split_x = mid0 + int(np.argmin(mid_ink))
    left = crop_bin[:, :split_x]
    right = crop_bin[:, split_x + 1:]
    if (left > 0).sum() < 80 or (right > 0).sum() < 80:
        return False
    # In double-column notes, at least one half contains >= 2 vertically separated small characters
    for half in (left, right):
        row_ink = (half > 0).sum(axis=1)
        ys = np.where(row_ink >= 2)[0]
        if ys.size < 10:
            continue
        # Count vertical runs separated by >= 5 blank rows
        runs = 1
        gap = 0
        for y in range(int(ys[0]), int(ys[-1]) + 1):
            if row_ink[y] <= 1:
                gap += 1
            else:
                if gap >= 5:
                    runs += 1
                gap = 0
        if runs >= 2:
            return True
    return False


def main() -> None:
    ap = argparse.ArgumentParser(description="Extract verified Guwen Sishengyun cuts from WUL ho04_00037.")
    ap.add_argument("--pdf-dir", default=DEFAULT_PDF_DIR)
    ap.add_argument("--kanripo-dir", default=DEFAULT_KANRIPO_DIR)
    ap.add_argument("--model", default=DEFAULT_MODEL)
    ap.add_argument("--meta", default=DEFAULT_META)
    ap.add_argument("--out", default="/mnt/l/AtlasData/sealie-parts/guwen_wul.pkl")
    ap.add_argument("--contact-sheet", default="")
    ap.add_argument("--min-prob", type=float, default=0.85)
    args = ap.parse_args()

    kr_heads = load_kanripo_headwords(args.kanripo_dir)
    print(f"Loaded {len(kr_heads)} Kanripo KR1j0028 headwords", flush=True)

    with open(args.meta, "rb") as f:
        mc, _ = pickle.load(f)
    han_to_cps: dict[str, list[str]] = {}
    for cp, han in mc.items():
        if han:
            han_to_cps.setdefault(han, []).append(cp)
    print(f"Loaded Small Seal meta mapping for {len(han_to_cps)} modern characters", flush=True)

    clf = classify.Classifier(args.model)
    print("Loaded Glyph Atlas classifier", flush=True)

    candidates: list[dict] = []

    for vol in range(1, 5):
        pdf_path = os.path.join(args.pdf_dir, f"WUL-ho04_00037_新集古文四聲韻_{vol}.pdf")
        if not os.path.exists(pdf_path):
            raise FileNotFoundError(pdf_path)
        doc = pymupdf.open(pdf_path)
        start_page = 11 if vol == 1 else 2  # skip preface/TOC on vol 1 and covers on vol 2-4
        for p_idx in range(start_page, len(doc)):
            pix = doc[p_idx].get_pixmap(dpi=100)
            arr = np.frombuffer(pix.samples, dtype=np.uint8).reshape(pix.height, pix.width, pix.n)
            gray = cv2.cvtColor(arr[:, :, :3], cv2.COLOR_RGB2GRAY) if pix.n >= 3 else arr[:, :, 0]
            H, W = gray.shape
            bw = cv2.adaptiveThreshold(
                gray, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, cv2.THRESH_BINARY_INV, 29, 12
            )
            y_top, y_bot = int(0.16 * H), int(0.91 * H)

            # Right half-page (columns right-to-left), then left half-page (columns right-to-left)
            # On vol 1 page 12 (p_idx == 11), the right half-page is the end of the rhyme TOC.
            right_cols = [] if (vol == 1 and p_idx == 11) else list(
                reversed(detect_column_bounds(bw, int(0.49 * W), int(0.90 * W), y_top, y_bot))
            )
            left_cols = list(reversed(detect_column_bounds(bw, int(0.09 * W), int(0.51 * W), y_top, y_bot)))
            all_cols = right_cols + left_cols

            for c_i, (cx0, cx1) in enumerate(all_cols):
                circles = detect_circles(bw, cx0, cx1, y_top, y_bot)
                bw_col = bw[:, cx0:cx1]
                col_w = cx1 - cx0
                for k, (_, cy, _, ch) in enumerate(circles):
                    next_y = circles[k + 1][1] - 8 if k + 1 < len(circles) else y_bot
                    # 1. Kaishu headword directly below ○
                    head = extract_glyph_block(bw_col, cy + ch + 4, min(next_y, cy + ch + 185), min_h=45, max_h=150)
                    if head is None:
                        continue
                    hy0, hy1, hcrop_bin = head
                    # Grayscale crop for classifier
                    hgray = gray[max(0, hy0 - 6):min(H, hy1 + 6), max(0, cx0 - 4):min(W, cx1 + 4)]
                    # 2. Guwen glyph directly below Kaishu headword (stay inside same column to avoid frame rules)
                    guwen = extract_glyph_block(bw_col, hy1 + 8, min(next_y, hy1 + 210), min_h=50, max_h=145)
                    if guwen is None:
                        continue
                    _, _, gcrop_bin = guwen
                    if is_likely_double_column_note(gcrop_bin, col_w):
                        continue
                    gmask = normalize_mask(gcrop_bin)
                    if gmask is None:
                        continue
                    candidates.append({
                        "vol": vol,
                        "page": p_idx + 1,
                        "head_img": Image.fromarray(hgray).convert("RGB"),
                        "guwen_mask": gmask,
                    })
        print(f"Vol {vol}: cumulative candidates = {len(candidates)}", flush=True)

    # Batch-classify all Kaishu headwords
    print(f"Classifying {len(candidates)} Kaishu headword crops...", flush=True)
    imgs = [c["head_img"] for c in candidates]
    probs = clf.probabilities_many(imgs)
    classes = clf.classes

    # Keep highest-confidence cut per Hanzi headword that is attested in KR1j0028
    best_by_han: dict[str, tuple[float, dict]] = {}
    for cand, row in zip(candidates, probs):
        top_idx = int(np.argmax(row))
        prob = float(row[top_idx])
        if prob < args.min_prob:
            continue
        cls_name = classes[top_idx]
        if not cls_name:
            continue
        if cls_name.startswith("U+"):
            try:
                ch = chr(int(cls_name[2:], 16))
            except ValueError:
                continue
        elif len(cls_name) == 1:
            ch = cls_name
        else:
            continue
        if ch not in kr_heads:
            continue
        prev = best_by_han.get(ch)
        if prev is None or prob > prev[0]:
            best_by_han[ch] = (prob, cand)

    print(f"Verified unique KR1j0028 headwords (prob >= {args.min_prob}): {len(best_by_han)}", flush=True)

    # Map to Small Seal code points (only unambiguous 1-to-1 or primary Small Seal mappings)
    out_by_cp: dict[str, np.ndarray] = {}
    matched_items: list[tuple[str, str, float, dict]] = []
    for han, (prob, cand) in sorted(best_by_han.items()):
        cps = han_to_cps.get(han)
        if not cps:
            continue
        # Assign to each Small Seal cp sharing this modern character (typically 1)
        for cp in cps:
            out_by_cp[cp] = cand["guwen_mask"]
        matched_items.append((han, cps[0], prob, cand))

    print(f"Matched to Small Seal code points: {len(out_by_cp)} ({len(matched_items)} unique Hanzi)", flush=True)

    Path(args.out).parent.mkdir(parents=True, exist_ok=True)
    with open(args.out, "wb") as f:
        pickle.dump(out_by_cp, f)
    print(f"Saved {args.out}", flush=True)

    if args.contact_sheet and matched_items:
        sample = matched_items[:40]
        cols_n = 5
        rows_n = (len(sample) + cols_n - 1) // cols_n
        sheet = Image.new("RGB", (cols_n * 330, rows_n * 170), (245, 245, 245))
        draw = ImageDraw.Draw(sheet)
        for i, (han, cp, prob, cand) in enumerate(sample):
            r, c = divmod(i, cols_n)
            x0, y0 = c * 330 + 5, r * 170 + 5
            hc = cand["head_img"].resize((150, 150))
            gm = Image.fromarray((255 - cand["guwen_mask"].astype(np.uint8) * 255), mode="L").convert("RGB").resize((150, 150))
            sheet.paste(hc, (x0, y0))
            sheet.paste(gm, (x0 + 160, y0))
            draw.text((x0 + 4, y0 + 2), f"U+{ord(han):04X} {cp} {prob:.2f}", fill=(200, 0, 0))
        sheet.save(args.contact_sheet)
        print(f"Saved contact sheet {args.contact_sheet}", flush=True)


if __name__ == "__main__":
    main()
