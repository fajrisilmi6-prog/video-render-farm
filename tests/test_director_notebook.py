import json
import unittest
from pathlib import Path

from scripts.validate_director_plan import validate_plan


ROOT = Path(__file__).resolve().parents[1]
ELEMENTS = (
    "alarm_clock", "laptop", "magnifier", "notification", "loading_ring", "filmstrip",
)


def notebook_plan(illustration, narration="Buka laptop, cari aset, lalu tunggu render."):
    return {
        "version": 1,
        "title": "Notebook test",
        "theme_id": "buku_sketcha",
        "scenes": [{
            "id": "hook",
            "kind": "kinetic_hook",
            "words": ["Buka", "laptop"],
            "narration": narration,
            "illustration": illustration,
        }],
    }


class NotebookValidationTests(unittest.TestCase):
    def errors_for(self, plan):
        try:
            errors, warnings = validate_plan(plan)
        except TypeError as exc:
            self.fail(f"Validator melempar TypeError: {exc}")
        self.assertIsInstance(errors, list)
        self.assertIsInstance(warnings, list)
        self.assertTrue(all(isinstance(error, str) for error in errors))
        return errors

    def assert_valid(self, illustration, **kwargs):
        self.assertEqual(self.errors_for(notebook_plan(illustration, **kwargs)), [])

    def assert_invalid(self, illustration, field, **kwargs):
        errors = self.errors_for(notebook_plan(illustration, **kwargs))
        self.assertTrue(any(field in error for error in errors), errors)

    def test_existing_director_plans_remain_valid(self):
        for job in (
            "demo-motion-hp", "demo-ngatmay-style", "ngatmay-buku-sketcha-motion",
            "pelantikan-wapres-2026",
        ):
            with self.subTest(job=job):
                path = ROOT / "jobs" / job / "director_plan.json"
                plan = json.loads(path.read_text(encoding="utf-8"))
                self.assertEqual(self.errors_for(plan), [])

    def test_page_is_optional(self):
        self.assert_valid({})

    def test_page_accepts_integers_within_bounds(self):
        for page in (1, 2, 42, 999):
            with self.subTest(page=page):
                self.assert_valid({"page": page})

    def test_page_rejects_non_integers_or_out_of_range_values(self):
        for page in (True, False, 0, -1, 1000, 1.0, "1", None, [], {}):
            with self.subTest(page=page):
                self.assert_invalid({"page": page}, "illustration.page")

    def test_bubble_accepts_icon_without_text(self):
        for icon in ELEMENTS:
            with self.subTest(icon=icon):
                self.assert_valid({
                    "bubble": {"type": "thought", "icon": icon, "lines": []},
                })

    def test_bubble_accepts_icon_with_text(self):
        self.assert_valid({
            "bubble": {"type": "speech", "icon": "laptop", "lines": ["Buka laptop"]},
        })

    def test_bubble_without_icon_requires_text(self):
        for lines in ([], None, "teks", {}, ["x"] * 5, [""], [" "], ["x" * 41], [[]], [{}]):
            with self.subTest(lines=lines):
                self.assert_invalid({"bubble": {"type": "speech", "lines": lines}}, "bubble.lines")
        self.assert_valid({"bubble": {"type": "speech", "lines": ["x" * 40] * 4}})

    def test_bubble_rejects_unknown_or_malformed_icon(self):
        for icon in ("unknown", "bubble", "box", "", " laptop", None, True, 1, [], {}, ["laptop"]):
            with self.subTest(icon=icon):
                self.assert_invalid({
                    "bubble": {"type": "speech", "icon": icon, "lines": ["Teks tetap valid"]},
                }, "bubble.icon")

    def test_invalid_icon_does_not_allow_empty_lines(self):
        for icon in ("unknown", None, [], {}):
            with self.subTest(icon=icon):
                self.assert_invalid({
                    "bubble": {"type": "speech", "icon": icon, "lines": []},
                }, "bubble.lines")

    def test_icon_does_not_relax_other_line_constraints(self):
        for lines in (None, "teks", {}, ["x"] * 5, [""], [" "], ["x" * 41], [[]], [{}]):
            with self.subTest(lines=lines):
                self.assert_invalid({
                    "bubble": {"type": "thought", "icon": "filmstrip", "lines": lines},
                }, "bubble.lines")

    def test_reveal_accepts_empty_object(self):
        self.assert_valid({"reveal": {}})

    def test_reveal_rejects_non_object_values(self):
        for reveal in (None, [], [{"laptop": "Buka laptop"}], "Buka laptop", 1, True):
            with self.subTest(reveal=reveal):
                self.assert_invalid({"reveal": reveal}, "illustration.reveal")

    def test_reveal_accepts_all_known_keys(self):
        reveal = {key: "Buka laptop" for key in (*ELEMENTS, "bubble", "box")}
        self.assert_valid({
            "elements": list(ELEMENTS),
            "bubble": {"type": "speech", "lines": ["Halo"]},
            "box": {"title": "Aset"},
            "reveal": reveal,
        })

    def test_reveal_rejects_unknown_keys(self):
        for key in ("unknown", "mood", "page", "elements", "Laptop", 1, ("laptop",)):
            with self.subTest(key=key):
                self.assert_invalid({"reveal": {key: "Buka laptop"}}, "illustration.reveal")

    def test_reveal_accepts_cue_length_limit(self):
        cue = "é" * 60
        self.assert_valid({"elements": ["laptop"], "reveal": {"laptop": cue}}, narration=cue)

    def test_reveal_rejects_non_string_empty_or_long_cues(self):
        for cue in (None, True, 0, [], {}, ["Buka laptop"], "", "  \t\n", "é" * 61):
            with self.subTest(cue=cue):
                self.assert_invalid({
                    "elements": ["laptop"], "reveal": {"laptop": cue},
                }, "reveal.laptop")

    def test_reveal_matches_unicode_case_and_punctuation_normalization(self):
        for narration, cue in (
            ("Buka LAPTOP, cari aset.", "  buka...laptop!  "),
            ("ÉDITOR 東京 １２ siap", "éditor 東京 １２"),
            ("Buka_laptop\nsekarang", "BUKA-laptop"),
            ("Cek 9:16, lalu render.", "9 / 16"),
        ):
            with self.subTest(narration=narration, cue=cue):
                self.assert_valid({
                    "elements": ["laptop"], "reveal": {"laptop": cue},
                }, narration=narration)

    def test_reveal_rejects_cues_not_present_as_contiguous_whole_words(self):
        for narration, cue in (
            ("Buka laptop, cari aset, lalu tunggu render.", "Nanti muncul"),
            ("Buka laptop, cari aset.", "laptop buka"),
            ("Buka laptop, cari aset.", "Buka aset"),
            ("Putar kaset sekarang.", "aset"),
            ("Buka laptop!", "---!?"),
        ):
            with self.subTest(narration=narration, cue=cue):
                self.assert_invalid({
                    "elements": ["laptop"], "reveal": {"laptop": cue},
                }, "reveal.laptop", narration=narration)

    def test_elements_accepts_known_names(self):
        self.assert_valid({"elements": list(ELEMENTS)})
        self.assert_valid({"elements": []})

    def test_labels_accepts_known_elements(self):
        self.assert_valid({"elements": ["laptop"], "labels": {"laptop": "editor"}})
        self.assert_valid({"labels": {}})

    def test_labels_reject_unknown_keys_or_bad_text(self):
        for labels in (
            {"unknown": "x"}, {"": "x"}, {1: "x"}, {("laptop",): "x"},
            {"laptop": ""}, {"laptop": "  "}, {"laptop": "x" * 41},
            {"laptop": 1}, {"laptop": None}, {"laptop": []},
        ):
            with self.subTest(labels=labels):
                self.assert_invalid({"labels": labels}, "illustration.labels")
        for labels in (None, [], ["laptop"], "editor", 1, True):
            with self.subTest(labels=labels):
                self.assert_invalid({"labels": labels}, "illustration.labels")

    def test_malformed_elements_return_errors_without_type_error(self):
        for elements in (None, "laptop", True, {}, ["unknown"], [None], [1], [[]], [{}], [["laptop"]], ["laptop", {"icon": "filmstrip"}]):
            with self.subTest(elements=elements):
                self.assert_invalid({"elements": elements}, "illustration.elements")

    def test_reveal_requires_the_named_element(self):
        for element in ELEMENTS:
            with self.subTest(element=element):
                self.assert_invalid({
                    "elements": [], "reveal": {element: "Buka laptop"},
                }, f"reveal.{element}")
                self.assert_invalid({
                    "elements": [name for name in ELEMENTS if name != element],
                    "reveal": {element: "Buka laptop"},
                }, f"reveal.{element}")

    def test_reveal_accepts_target_in_bubble_icon(self):
        for icon in ELEMENTS:
            with self.subTest(icon=icon):
                self.assert_valid({
                    "elements": [],
                    "bubble": {"type": "thought", "icon": icon, "lines": []},
                    "reveal": {icon: "Buka laptop"},
                })

    def test_reveal_requires_bubble_and_box_objects(self):
        for key in ("bubble", "box"):
            for present in (False, True):
                with self.subTest(key=key, present=present):
                    illustration = {"reveal": {key: "Buka laptop"}}
                    if present:
                        illustration[key] = (
                            {"type": "speech", "lines": ["Halo"]}
                            if key == "bubble"
                            else {"title": "Aset"}
                        )
                    if present:
                        self.assert_valid(illustration)
                    else:
                        self.assert_invalid(illustration, f"reveal.{key}")

    def test_reveal_presence_is_checked_even_when_cue_is_malformed(self):
        self.assert_invalid({"reveal": {"laptop": []}}, "reveal.laptop")
        self.assert_invalid({"reveal": {"bubble": []}}, "reveal.bubble")

    def test_reveal_does_not_use_invalid_bubble_icon_as_target(self):
        errors = self.errors_for(notebook_plan({
            "bubble": {"type": "speech", "icon": ["laptop"], "lines": ["Halo"]},
            "reveal": {"laptop": "Buka laptop"},
        }))
        self.assertTrue(any("bubble.icon" in error for error in errors), errors)
        self.assertTrue(any("reveal.laptop" in error for error in errors), errors)

    def test_reveal_rejects_malformed_narration_without_type_error(self):
        for narration in (None, [], {}, 1, True):
            with self.subTest(narration=narration):
                self.assert_invalid({
                    "elements": ["laptop"], "reveal": {"laptop": "Buka laptop"},
                }, "reveal.laptop", narration=narration)

    def test_reveal_rejects_bad_scene_authority_under_its_own_field(self):
        self.assert_invalid({
            "elements": None, "reveal": {"laptop": "Buka laptop"},
        }, "reveal.laptop")
        self.assert_invalid({
            "elements": "laptop", "reveal": {"laptop": "Buka laptop"},
        }, "reveal.laptop")
        self.assert_invalid({
            "bubble": [], "reveal": {"bubble": "Buka laptop"},
        }, "reveal.bubble")
        self.assert_invalid({
            "box": [], "reveal": {"box": "Buka laptop"},
        }, "reveal.box")

    def test_invalid_objects_do_not_count_as_reveal_targets(self):
        for illustration in (
            {"bubble": [], "reveal": {"bubble": "Buka laptop"}},
            {"bubble": None, "reveal": {"bubble": "Buka laptop"}},
            {"box": None, "reveal": {"box": "Buka laptop"}},
            {"bubble": "teks", "reveal": {"bubble": "Buka laptop"}},
            {"box": "teks", "reveal": {"box": "Buka laptop"}},
        ):
            with self.subTest(illustration=illustration):
                self.assert_invalid(illustration, "reveal")

    def test_bubble_icon_covers_reveal_only_when_bubble_dict_is_valid_object(self):
        errors = self.errors_for(notebook_plan({
            "elements": [],
            "bubble": {"type": "speech", "icon": "laptop", "lines": []},
            "reveal": {"laptop": "Buka laptop"},
        }))
        self.assertEqual(errors, [])
        errors = self.errors_for(notebook_plan({
            "elements": [],
            "bubble": [],
            "reveal": {"laptop": "Buka laptop"},
        }))
        self.assertTrue(any("illustration.bubble harus object" in error for error in errors), errors)
        self.assertTrue(any("reveal.laptop" in error for error in errors), errors)


if __name__ == "__main__":
    unittest.main()
