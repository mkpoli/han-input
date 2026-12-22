#!/usr/bin/env python3
"""
Extract verified archaic/seal (古文) glyph cuts from Waseda University Library's
《新集古文四聲韻》 (WUL ho04_00037, Public Domain) using the latest `glyph-cutter`
layout analyzer, RT-DETR detector, classifier, and square cropper, aligned to
Unicode 18.0 Small Seal code points.

Usage:
  PYTHONPATH=~/projects/Philology/glyph-cutter/src \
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
import onnxruntime as ort
import pymupdf
from PIL import Image, ImageDraw

ort.preload_dlls()

from glyph_cutter import classify, crop, detect, layout, models  # noqa: E402

DEFAULT_PDF_DIR = os.path.expanduser(
    "~/projects/Philology/glyph-atlas/cache/commons/guwen-sishengyun-wul"
)
DEFAULT_KANRIPO_DIR = os.path.expanduser(
    "~/projects/Philology/glyph-atlas/cache/kanripo/KR1j0028"
)
DEFAULT_META = "/mnt/l/AtlasData/sealie-parts/meta.pkl"
CELL = 160
GLOSS_STOP_CHARS = frozenset("第經古說文汗簡韻碑同上並道徳書詩易禮春秋論語孝子王存乂切")


def load_kanripo_headwords(kanripo_dir: str) -> set[str]:
    """Collect all attested headwords from Kanripo KR1j0028_001..005.txt."""
    heads: set[str] = set()
    for fn in sorted(glob.glob(os.path.join(kanripo_dir, "KR1j0028_00[1-5].txt"))):
        txt = Path(fn).read_text(encoding="utf-8")
        for m in re.finditer(r"○([\u3400-\u9fff\U00020000-\U0002ffff])", txt):
            heads.add(m.group(1))
        for m in re.finditer(r"\n([\u3400-\u9fff])\u3000", txt):
            heads.add(m.group(1))
    return heads


def find_column_circles(sub_gray: np.ndarray, col_x0: int, col_x1: int) -> list[tuple[int, int, int, int]]:
    """Find hollow `○` entry markers inside one column of a `glyph-cutter` inner area."""
    patch = sub_gray[:, col_x0:col_x1]
    if patch.size == 0:
        return []
    bw = cv2.adaptiveThreshold(
        patch, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, cv2.THRESH_BINARY_INV, 25, 10
    )
    bw = cv2.morphologyEx(bw, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
    contours, hierarchy = cv2.findContours(bw, cv2.RETR_TREE, cv2.CHAIN_APPROX_SIMPLE)
    if hierarchy is None:
        return []
    hier = hierarchy[0]
    found: list[tuple[int, int, int, int]] = []
    for i, cnt in enumerate(contours):
        x, y, w, h = cv2.boundingRect(cnt)
        if not (16 <= w <= 52 and 16 <= h <= 52):
            continue
        if not (0.72 <= w / max(h, 1) <= 1.38):
            continue
        child = hier[i][2]
        if child == -1:
            continue
        area = cv2.contourArea(cnt)
        perim = cv2.arcLength(cnt, True)
        if area < 120 or perim == 0:
            continue
        circ = 4.0 * np.pi * area / (perim * perim)
        carea = cv2.contourArea(contours[child])
        if circ >= 0.58 and carea >= 0.18 * area:
            found.append((col_x0 + x, y, w, h))
    found.sort(key=lambda b: b[1])
    dedup: list[tuple[int, int, int, int]] = []
    for b in found:
        if not dedup or b[1] - dedup[-1][1] > 36:
            dedup.append(b)
    return dedup


def has_side_by_side_peer(tb, col_boxes: list) -> bool:
    """Return True if another box shares the same vertical band beside `tb` (warichū gloss)."""
    ty0, ty1 = tb.y, tb.y + tb.h
    tcx = tb.x + tb.w / 2.0
    for ob in col_boxes:
        if ob is tb:
            continue
        oy0, oy1 = ob.y, ob.y + ob.h
        ov_y = min(ty1, oy1) - max(ty0, oy0)
        if ov_y <= 0:
            continue
        min_h = max(1.0, min(tb.h, ob.h))
        if ov_y / min_h < 0.35:
            continue
        ocx = ob.x + ob.w / 2.0
        if abs(tcx - ocx) >= 0.35 * max(tb.w, ob.w):
            return True
    return False


def crop_to_clean_mask(img: Image.Image, box) -> np.ndarray | None:
    """Use `glyph-cutter` square cropper and paper-normalized thresholding to build a 160x160 bool mask."""
    sq, _ = crop.crop_square(img, box, padding=0.05, size=CELL)
    gray = np.asarray(sq.convert("L"), dtype=np.float32)
    paper = float(np.percentile(gray, 90))
    ink_floor = float(np.percentile(gray, 3))
    if paper - ink_floor < 28.0:
        return None
    norm = np.clip((gray - ink_floor) / (paper - ink_floor) * 255.0, 0, 255).astype(np.uint8)
    # Otsu threshold on normalized square crop
    _, bw = cv2.threshold(norm, 0, 255, cv2.THRESH_BINARY_INV + cv2.THRESH_OTSU)
    # Remove tiny isolated dust specks (< 12 px area)
    num_labels, labels, stats, _ = cv2.connectedComponentsWithStats(bw, connectivity=8)
    clean = np.zeros_like(bw)
    for i in range(1, num_labels):
        if stats[i, cv2.CC_STAT_AREA] >= 12:
            clean[labels == i] = 255
    mask = clean > 0
    if mask.sum() < 80:
        return None
    return mask


def main() -> None:
    ap = argparse.ArgumentParser(
        description="Extract verified Guwen Sishengyun cuts using latest glyph-cutter."
    )
    ap.add_argument("--pdf-dir", default=DEFAULT_PDF_DIR)
    ap.add_argument("--kanripo-dir", default=DEFAULT_KANRIPO_DIR)
    ap.add_argument("--meta", default=DEFAULT_META)
    ap.add_argument("--out", default="/mnt/l/AtlasData/sealie-parts/guwen_wul.pkl")
    ap.add_argument("--contact-sheet", default="")
    ap.add_argument("--dpi", type=int, default=100)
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

    model_dir = models.ensure()
    detector = detect.Detector(model_dir / "detector.onnx", score=0.02)
    clf = classify.Classifier(model_dir / "classifier.onnx")
    print(f"Loaded glyph-cutter models from {model_dir} (detector={detector.providers()})", flush=True)

    candidates: list[dict] = []

    for vol in range(1, 5):
        pdf_path = os.path.join(args.pdf_dir, f"WUL-ho04_00037_新集古文四聲韻_{vol}.pdf")
        if not os.path.exists(pdf_path):
            raise FileNotFoundError(pdf_path)
        doc = pymupdf.open(pdf_path)
        start_page = 11 if vol == 1 else 2
        for p_idx in range(start_page, len(doc)):
            pix = doc[p_idx].get_pixmap(dpi=args.dpi)
            img = Image.frombytes("RGB", [pix.width, pix.height], pix.samples)

            page_layout = layout.analyze(img)
            # Process inner areas right-to-left (skip right half on vol 1 p.12 which is rhyme TOC)
            areas = sorted(page_layout.inner_areas, key=lambda b: -b.x)
            for a_i, area in enumerate(areas):
                if vol == 1 and p_idx == 11 and a_i == 0:
                    continue
                if area.w < 400 or area.h < 600:
                    continue
                sub = img.crop((int(area.x), int(area.y), int(area.x + area.w), int(area.y + area.h)))
                sub_gray = np.asarray(sub.convert("L"))
                found = detector.boxes_sized(sub)
                boxes = [b for b, _ in found]

                col_w = sub.width / 6.0
                cols: list[list] = [[] for _ in range(6)]
                for b in boxes:
                    cx = b.x + b.w / 2.0
                    c_idx = int((sub.width - cx) / col_w)
                    c_idx = max(0, min(5, c_idx))
                    cols[c_idx].append(b)

                for c_idx, col_boxes in enumerate(cols):
                    col_boxes.sort(key=lambda b: b.y)
                    cx1 = int(round(sub.width - c_idx * col_w))
                    cx0 = max(0, int(round(sub.width - (c_idx + 1) * col_w)))
                    marks = find_column_circles(sub_gray, cx0, cx1)
                    for m_i, (_, my, _, mh) in enumerate(marks):
                        y_after = my + mh
                        y_limit = marks[m_i + 1][1] if m_i + 1 < len(marks) else sub.height
                        large = [
                            b for b in col_boxes
                            if b.y >= y_after - 6
                            and (b.y + b.h) <= y_limit + 12
                            and b.w >= 0.36 * col_w
                            and b.h >= 0.38 * col_w
                            and not has_side_by_side_peer(b, col_boxes)
                        ]
                        if len(large) < 2:
                            continue
                        head_box = large[0]
                        if head_box.y - y_after > 0.75 * col_w:
                            continue
                        guwen_box = None
                        for cand_box in large[1:]:
                            gap = cand_box.y - (head_box.y + head_box.h)
                            if -4 <= gap <= 2.0 * col_w:
                                guwen_box = cand_box
                                break
                        if guwen_box is None:
                            continue
                        head_sq, _ = crop.crop_square(sub, head_box, padding=0.08, size=128)
                        guwen_sq, _ = crop.crop_square(sub, guwen_box, padding=0.05, size=CELL)
                        gmask = crop_to_clean_mask(sub, guwen_box)
                        if gmask is None:
                            continue
                        candidates.append({
                            "vol": vol,
                            "page": p_idx + 1,
                            "head_img": head_sq,
                            "guwen_img": guwen_sq,
                            "guwen_mask": gmask,
                        })
        print(f"Vol {vol}: cumulative candidates = {len(candidates)}", flush=True)

    print(f"Classifying {len(candidates)} Kaishu headword crops + checking Guwen crops...", flush=True)
    head_probs = clf.probabilities_many([c["head_img"] for c in candidates])
    guwen_probs = clf.probabilities_many([c["guwen_img"] for c in candidates])
    classes = clf.classes

    def decode_cls(idx: int) -> str:
        name = classes[idx]
        if not name:
            return ""
        if name.startswith("U+"):
            try:
                return chr(int(name[2:], 16))
            except ValueError:
                return ""
        return name if len(name) == 1 else ""

    best_by_han: dict[str, tuple[float, dict]] = {}
    for cand, hrow, grow in zip(candidates, head_probs, guwen_probs):
        h_idx = int(np.argmax(hrow))
        h_prob = float(hrow[h_idx])
        if h_prob < args.min_prob:
            continue
        ch = decode_cls(h_idx)
        if not ch or ch not in kr_heads:
            continue
        # Reject if the Guwen slot is recognized with high confidence as a Kaishu character
        # (e.g. an adjacent Kaishu headword or gloss stopword rather than an archaic Guwen form).
        g_idx = int(np.argmax(grow))
        g_prob = float(grow[g_idx])
        g_ch = decode_cls(g_idx)
        if g_prob >= 0.78 or (g_prob >= 0.60 and g_ch in GLOSS_STOP_CHARS):
            continue
        prev = best_by_han.get(ch)
        if prev is None or h_prob > prev[0]:
            best_by_han[ch] = (h_prob, cand)

    print(f"Verified unique KR1j0028 headwords (prob >= {args.min_prob}): {len(best_by_han)}", flush=True)

    out_by_cp: dict[str, np.ndarray] = {}
    matched_items: list[tuple[str, str, float, dict]] = []
    for han, (prob, cand) in sorted(best_by_han.items()):
        cps = han_to_cps.get(han)
        if not cps:
            continue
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
            gm = (
                Image.fromarray(255 - cand["guwen_mask"].astype(np.uint8) * 255, mode="L")
                .convert("RGB")
                .resize((150, 150))
            )
            sheet.paste(hc, (x0, y0))
            sheet.paste(gm, (x0 + 160, y0))
            draw.text((x0 + 4, y0 + 2), f"U+{ord(han):04X} {cp} {prob:.2f}", fill=(200, 0, 0))
        sheet.save(args.contact_sheet)
        print(f"Saved contact sheet {args.contact_sheet}", flush=True)


if __name__ == "__main__":
    main()
