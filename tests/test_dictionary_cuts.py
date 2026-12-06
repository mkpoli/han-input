import gzip
import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
import build_dictionary_graph as bdg


class TestGlyphAtlasCutFilter(unittest.TestCase):
    def test_human_verified_always_kept(self) -> None:
        q = bdg.UnitQuality(similarity=0.05, posterior=0.10, label="backfilled headword candidate", active=False, human_verified=False)
        clf = bdg.ClassifierScore(family_prob=0.0, top_class="U+9999", top_prob=0.99, top_in_family=False)
        keep, reason = bdg.should_keep_cut(human_verified=True, quality=q, edition_has_similarity=True, clf_score=clf)
        self.assertTrue(keep)
        self.assertEqual(reason, "human_verified")

        q_human = bdg.UnitQuality(similarity=0.10, posterior=0.20, label="table headword", active=True, human_verified=True)
        keep2, reason2 = bdg.should_keep_cut(human_verified=False, quality=q_human, edition_has_similarity=True, clf_score=clf)
        self.assertTrue(keep2)
        self.assertEqual(reason2, "human_verified")

    def test_inactive_and_backfill_rejected(self) -> None:
        q_inactive = bdg.UnitQuality(similarity=0.90, posterior=0.98, label="table headword", active=False, human_verified=False)
        keep, reason = bdg.should_keep_cut(human_verified=False, quality=q_inactive, edition_has_similarity=True, clf_score=None)
        self.assertFalse(keep)
        self.assertEqual(reason, "inactive_or_backfill")

        q_backfill = bdg.UnitQuality(similarity=0.90, posterior=0.98, label="backfilled headword candidate", active=True, human_verified=False)
        keep2, reason2 = bdg.should_keep_cut(human_verified=False, quality=q_backfill, edition_has_similarity=True, clf_score=None)
        self.assertFalse(keep2)
        self.assertEqual(reason2, "inactive_or_backfill")

    def test_low_sim_classifier_rescues_jiang_and_rejects_contaminations(self) -> None:
        # Clean 江 (leipian-zhsy): low template similarity 0.34, high classifier P(江)=0.99
        q_jiang = bdg.UnitQuality(similarity=0.340, posterior=0.956, label="table headword", active=True, human_verified=False)
        clf_jiang = bdg.ClassifierScore(family_prob=0.990, top_class="U+6C5F", top_prob=0.990, top_in_family=True)
        keep, reason = bdg.should_keep_cut(human_verified=False, quality=q_jiang, edition_has_similarity=True, clf_score=clf_jiang)
        self.assertTrue(keep)
        self.assertEqual(reason, "classifier_rescued_low_sim")

        # Contaminated 江=滹 (wuyin-jiyun-yuan): sim=0.319, P(江)=0.0005
        q_hu = bdg.UnitQuality(similarity=0.319, posterior=0.80, label="table headword", active=True, human_verified=False)
        clf_hu = bdg.ClassifierScore(family_prob=0.0005, top_class="U+6EF9", top_prob=0.82, top_in_family=False)
        keep_hu, reason_hu = bdg.should_keep_cut(human_verified=False, quality=q_hu, edition_has_similarity=True, clf_score=clf_hu)
        self.assertFalse(keep_hu)
        self.assertEqual(reason_hu, "classifier_rejected_low_sim")

        # Contaminated 東=鯟 (jiyun-qing, sim=0.385, P=0.0015) and 東=菄 (jiyun-wul, sim=0.425, P=0.0144)
        for sim, prob in [(0.385, 0.0015), (0.425, 0.0144)]:
            q = bdg.UnitQuality(similarity=sim, posterior=0.70, label="table headword", active=True, human_verified=False)
            clf = bdg.ClassifierScore(family_prob=prob, top_class="other", top_prob=0.40, top_in_family=False)
            keep_d, reason_d = bdg.should_keep_cut(human_verified=False, quality=q, edition_has_similarity=True, clf_score=clf)
            self.assertFalse(keep_d)
            self.assertEqual(reason_d, "classifier_rejected_low_sim")

    def test_non_classifier_character_uses_similarity_and_posterior_gates(self) -> None:
        q_low_sim = bdg.UnitQuality(similarity=0.49, posterior=0.90, label="table headword", active=True, human_verified=False)
        keep, reason = bdg.should_keep_cut(human_verified=False, quality=q_low_sim, edition_has_similarity=True, clf_score=None)
        self.assertFalse(keep)
        self.assertEqual(reason, "low_similarity")

        q_low_post = bdg.UnitQuality(similarity=0.55, posterior=0.42, label="table headword", active=True, human_verified=False)
        keep2, reason2 = bdg.should_keep_cut(human_verified=False, quality=q_low_post, edition_has_similarity=True, clf_score=None)
        self.assertFalse(keep2)
        self.assertEqual(reason2, "low_posterior")

        q_good = bdg.UnitQuality(similarity=0.51, posterior=0.80, label="table headword", active=True, human_verified=False)
        keep3, reason3 = bdg.should_keep_cut(human_verified=False, quality=q_good, edition_has_similarity=True, clf_score=None)
        self.assertTrue(keep3)
        self.assertEqual(reason3, "high_similarity")

        # Raising min_similarity above classifier_sim_ceiling (0.50) must still be enforced.
        q_mid = bdg.UnitQuality(similarity=0.60, posterior=0.90, label="table headword", active=True, human_verified=False)
        keep4, reason4 = bdg.should_keep_cut(
            human_verified=False, quality=q_mid, edition_has_similarity=True, clf_score=None, min_similarity=0.80
        )
        self.assertFalse(keep4)
        self.assertEqual(reason4, "low_similarity")

    def test_explicit_missing_quality_paths_raise_instead_of_failing_open(self) -> None:
        with self.assertRaises(FileNotFoundError):
            bdg.extract_glyph_atlas_cuts([], work_dir=Path("/nonexistent/glyph-atlas/work"))
        with self.assertRaises(FileNotFoundError):
            bdg.extract_glyph_atlas_cuts([], classifier_onnx=Path("/nonexistent/classifier.onnx"))

    def test_refresh_cuts_only_refuses_missing_inputs_without_erasing_output(self) -> None:
        from unittest.mock import patch

        with tempfile.TemporaryDirectory() as tmp:
            out_dir = Path(tmp) / "out"
            out_dir.mkdir()
            sentinel = out_dir / "a7.gz"
            sentinel.write_bytes(b"keep-me")
            argv = [
                "build_dictionary_graph.py",
                "--refresh-cuts-only",
                "--source-shards",
                str(Path(tmp) / "missing-src"),
                "--char-shards",
                str(out_dir),
                "--glyph-atlas-packs",
                str(Path(tmp) / "missing-packs"),
            ]
            with patch.object(sys, "argv", argv):
                with self.assertRaises(SystemExit) as ctx:
                    bdg.main()
            self.assertNotEqual(ctx.exception.code, 0)
            self.assertTrue(sentinel.is_file())
            self.assertEqual(sentinel.read_bytes(), b"keep-me")

    def test_detect_page_jumps_flags_appendix_outliers_and_preserves_monotonic_order(self) -> None:
        rows = [(f"kxzd-wul:kx-{100 + i:04d}-01:0", f"kangxi-zidian-wul:{200 + i * 2}", True) for i in range(40)]
        # Inject one out-of-order jump onto appendix page 3562 (like 利 -> 木部 ⿰木刂)
        rows[20] = ("kxzd-wul:kx-0120-01:0", "kangxi-zidian-wul:3562", True)
        # Inactive jump should be ignored
        rows.append(("kxzd-wul:kx-0121-01:0", "kangxi-zidian-wul:3599", False))
        jumps = bdg.detect_page_jumps(rows)
        self.assertIn("kxzd-wul:kx-0120-01:0", jumps)
        self.assertNotIn("kxzd-wul:kx-0121-01:0", jumps)
        self.assertEqual(len(jumps), 1)

        # Strictly increasing sparse sequence must never flag valid endpoints.
        sparse = [(f"x:kx-{i:04d}-01:0", f"ed:{i * 5}", True) for i in range(40)]
        self.assertEqual(bdg.detect_page_jumps(sparse), set())

        # An extreme outlier (p. 3562) must not inflate the threshold and hide a smaller outlier (p. 250).
        flat = [(f"x:kx-{i:04d}-01:0", "ed:200", True) for i in range(40)]
        flat[20] = (flat[20][0], "ed:250", True)
        flat[30] = (flat[30][0], "ed:3562", True)
        self.assertEqual(bdg.detect_page_jumps(flat), {"x:kx-0020-01:0", "x:kx-0030-01:0"})

    def test_structural_guards_and_non_classifier_contradiction(self) -> None:
        # Page jump rejected unless human-verified
        q_jump = bdg.UnitQuality(similarity=0.637, posterior=0.637, label="table headword", active=True, human_verified=False, page_jump=True)
        keep_j, reason_j = bdg.should_keep_cut(human_verified=False, quality=q_jump, edition_has_similarity=True, clf_score=None)
        self.assertFalse(keep_j)
        self.assertEqual(reason_j, "page_jump")
        keep_jh, reason_jh = bdg.should_keep_cut(human_verified=True, quality=q_jump, edition_has_similarity=True, clf_score=None)
        self.assertTrue(keep_jh)
        self.assertEqual(reason_jh, "human_verified")

        # Top-register Small Seal header rejected
        q_hdr = bdg.UnitQuality(similarity=0.671, posterior=0.671, label="table headword", active=True, human_verified=False, header_register=True)
        keep_h, reason_h = bdg.should_keep_cut(human_verified=False, quality=q_hdr, edition_has_similarity=True, clf_score=None)
        self.assertFalse(keep_h)
        self.assertEqual(reason_h, "header_register")

        # Untrained rare char (family_in_classifier=False) must NOT be falsely rejected by closed-world classifier
        # hallucinating a phonetic/component neighbor (e.g. 磉->桑, 椐->居).
        q_rare = bdg.UnitQuality(similarity=0.626, posterior=0.80, label="table headword", active=True, human_verified=False)
        clf_neighbor = bdg.ClassifierScore(family_prob=0.0, top_class="U+6851", top_prob=0.97, top_in_family=False, family_in_classifier=False)
        keep_r, reason_r = bdg.should_keep_cut(human_verified=False, quality=q_rare, edition_has_similarity=True, clf_score=clf_neighbor)
        self.assertTrue(keep_r)
        self.assertEqual(reason_r, "high_similarity")

        # Untrained rare char below min_similarity is NOT rescued by clf_score
        q_low_rare = bdg.UnitQuality(similarity=0.45, posterior=0.80, label="table headword", active=True, human_verified=False)
        keep_lr, reason_lr = bdg.should_keep_cut(human_verified=False, quality=q_low_rare, edition_has_similarity=True, clf_score=clf_neighbor)
        self.assertFalse(keep_lr)
        self.assertEqual(reason_lr, "low_similarity")

    def test_variant_family_prevents_false_contradiction_and_catches_real_swap(self) -> None:
        # 龍 classified as shinjitai 竜 (same family -> top_in_family=True, family_prob=0.987)
        q_long = bdg.UnitQuality(similarity=0.68, posterior=0.95, label="table headword", active=True, human_verified=False)
        clf_long = bdg.ClassifierScore(family_prob=0.987, top_class="U+7ADC", top_prob=0.987, top_in_family=True)
        keep, reason = bdg.should_keep_cut(human_verified=False, quality=q_long, edition_has_similarity=True, clf_score=clf_long)
        self.assertTrue(keep)
        self.assertEqual(reason, "high_similarity")

        # Crisp lookalike swap at sim=0.56 where classifier is 96% sure it is a different character
        q_swap = bdg.UnitQuality(similarity=0.56, posterior=0.90, label="table headword", active=True, human_verified=False)
        clf_swap = bdg.ClassifierScore(family_prob=0.001, top_class="U+675F", top_prob=0.96, top_in_family=False)
        keep2, reason2 = bdg.should_keep_cut(human_verified=False, quality=q_swap, edition_has_similarity=True, clf_score=clf_swap)
        self.assertFalse(keep2)
        self.assertEqual(reason2, "classifier_contradicted")

        # Abstention ('other') must NOT trigger contradiction rejection
        clf_other = bdg.ClassifierScore(family_prob=0.001, top_class="other", top_prob=0.98, top_in_family=False)
        keep3, reason3 = bdg.should_keep_cut(human_verified=False, quality=q_swap, edition_has_similarity=True, clf_score=clf_other)
        self.assertTrue(keep3)
        self.assertEqual(reason3, "high_similarity")

    def test_pruned_unit_in_similarity_edition(self) -> None:
        clf_ok = bdg.ClassifierScore(family_prob=0.96, top_class="U+529F", top_prob=0.96, top_in_family=True)
        keep, reason = bdg.should_keep_cut(human_verified=False, quality=None, edition_has_similarity=True, clf_score=clf_ok)
        self.assertTrue(keep)
        self.assertEqual(reason, "classifier_rescued_pruned")

        clf_bad = bdg.ClassifierScore(family_prob=0.001, top_class="U+7A0B", top_prob=0.65, top_in_family=False)
        keep2, reason2 = bdg.should_keep_cut(human_verified=False, quality=None, edition_has_similarity=True, clf_score=clf_bad)
        self.assertFalse(keep2)
        self.assertEqual(reason2, "classifier_rejected_pruned")

        keep3, reason3 = bdg.should_keep_cut(human_verified=False, quality=None, edition_has_similarity=True, clf_score=None)
        self.assertFalse(keep3)
        self.assertEqual(reason3, "pruned_unscored")

    def test_candidate_ranking_prefers_quality_over_sha256(self) -> None:
        # Alphabetically earlier SHA ("0000...") with low similarity must lose to later SHA ("ffff...") with high similarity
        k_low = bdg.cut_candidate_sort_key(
            prio=0,
            human_verified=False,
            quality=bdg.UnitQuality(similarity=0.221, posterior=0.86, label="", active=True, human_verified=False),
            clf_score=bdg.ClassifierScore(family_prob=0.20, top_class="U+6771", top_prob=0.20, top_in_family=True),
            ctx_rank=0,
            ed_code="lp-zhsy",
            entry=["0000" * 16, "", "lp-zhsy"],
        )
        k_high = bdg.cut_candidate_sort_key(
            prio=0,
            human_verified=False,
            quality=bdg.UnitQuality(similarity=0.840, posterior=0.96, label="", active=True, human_verified=False),
            clf_score=None,
            ctx_rank=0,
            ed_code="lp-zhsy",
            entry=["ffff" * 16, "", "lp-zhsy"],
        )
        k_human = bdg.cut_candidate_sort_key(
            prio=0,
            human_verified=True,
            quality=bdg.UnitQuality(similarity=0.500, posterior=0.70, label="", active=True, human_verified=True),
            clf_score=None,
            ctx_rank=1,
            ed_code="lp-zhsy",
            entry=["eeee" * 16, "", "lp-zhsy"],
        )
        self.assertLess(k_human, k_high)
        self.assertLess(k_high, k_low)

    def test_shard_refresh_preserves_text_quotations_verbatim(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            src_dir = Path(tmp) / "src"
            dst_dir = Path(tmp) / "dst"
            original_text = {
                "東": {"shuowen": [["木部", "動也。從木。"]], "guangyun": [["東韻", "德紅切"]]},
                "江": {"shuowen": [["水部", "水。出蜀湔氐徼外崏山，入海。"]]},
            }
            old_cuts = {"東": {"jiyun": [["oldsha", "", "jy-qing"]]}}
            bdg.write_char_shards(original_text, src_dir, cut_store=old_cuts)

            loaded = bdg.load_char_store_from_shards(src_dir)
            self.assertEqual(loaded, original_text)

            new_cuts = {"江": {"leipian": [["newsha", "ctxsha", "lp-zhsy"]]}}
            bdg.write_char_shards(loaded, dst_dir, cut_store=new_cuts)

            east_shard = json.loads(gzip.decompress((dst_dir / f"{ord('東') >> 7:x}.gz").read_bytes()))
            jiang_shard = json.loads(gzip.decompress((dst_dir / f"{ord('江') >> 7:x}.gz").read_bytes()))
            self.assertEqual(east_shard["東"], original_text["東"])
            self.assertNotIn("_ga", east_shard["東"])
            self.assertEqual(jiang_shard["江"]["shuowen"], original_text["江"]["shuowen"])
            self.assertEqual(jiang_shard["江"]["_ga"], new_cuts["江"])


if __name__ == "__main__":
    unittest.main()
