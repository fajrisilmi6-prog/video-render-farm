#!/usr/bin/env python3
"""Validasi director_plan.json untuk motion-director-engine.

Kontrak sengaja ketat: LLM mengisi data, bukan kode. Validator ini dipakai
sebelum TTS/render dan di GitHub Actions. Exit 0 = valid; exit 1 = daftar error.
"""

import argparse
import json
import sys
from pathlib import Path

KINDS = {
    "kinetic_hook",
    "stat_reveal",
    "bullet_list",
    "split_compare",
    "process_flow",
    "quote_card",
    "cta_follow",
}
THEMES = {"brand_lime", "midnight_lime", "candy_pop", "mono_editorial", "buku_sketcha"}
TRANSITIONS = {"fade", "slide", "whip", "zoom"}
NOTEBOOK_MOODS = {"neutral", "worried", "thinking", "surprised", "stressed"}
NOTEBOOK_ELEMENTS = {"alarm_clock", "laptop", "magnifier", "notification", "loading_ring", "filmstrip"}


def _normalize_phrase(value):
    return " ".join("".join(ch if ch.isalnum() else " " for ch in value.lower()).split())


def _illustration(scene, idx, v):
    ill = scene.get("illustration")
    if ill is None:
        return
    if not isinstance(ill, dict):
        v.err(f"scene[{idx}].illustration harus object")
        return
    if "page" in ill:
        page = ill["page"]
        if type(page) is not int or not 1 <= page <= 999:
            v.err(f"scene[{idx}].illustration.page harus integer 1..999")
    mood = ill.get("mood", "neutral")
    if mood not in NOTEBOOK_MOODS:
        v.err(f"scene[{idx}].illustration.mood tidak dikenal: {mood!r}")
    elements = ill.get("elements", [])
    if not isinstance(elements, list) or any(not isinstance(e, str) or e not in NOTEBOOK_ELEMENTS for e in elements):
        v.err(f"scene[{idx}].illustration.elements tidak dikenal: {elements!r}")
    if "labels" in ill:
        labels = ill["labels"]
        if not isinstance(labels, dict):
            v.err(f"scene[{idx}].illustration.labels harus object")
        else:
            for key, text in labels.items():
                if not isinstance(key, str) or key not in NOTEBOOK_ELEMENTS:
                    v.err(f"scene[{idx}].illustration.labels key tidak dikenal: {key!r}")
                elif not isinstance(text, str) or not text.strip() or len(text) > 40:
                    v.err(f"scene[{idx}].illustration.labels.{key} harus string tak kosong <=40 karakter")
    bubble = ill.get("bubble")
    bubble_icon = None
    if bubble is not None:
        if not isinstance(bubble, dict):
            v.err(f"scene[{idx}].illustration.bubble harus object")
        else:
            if bubble.get("type") not in ("speech", "thought"):
                v.err(f"scene[{idx}].illustration.bubble.type harus speech/thought")
            icon = bubble.get("icon")
            valid_icon = isinstance(icon, str) and icon in NOTEBOOK_ELEMENTS
            bubble_icon = icon if valid_icon else None
            if "icon" in bubble and not valid_icon:
                v.err(f"scene[{idx}].illustration.bubble.icon tidak dikenal: {icon!r}")
            lines = bubble.get("lines")
            min_lines = 0 if valid_icon else 1
            if not isinstance(lines, list) or not (min_lines <= len(lines) <= 4):
                v.err(f"scene[{idx}].illustration.bubble.lines harus {min_lines}..4 string")
            elif any(not isinstance(s, str) or not s.strip() or len(s) > 40 for s in lines):
                v.err(f"scene[{idx}].illustration.bubble.lines berisi string tidak valid")
    box = ill.get("box")
    if box is not None:
        if not isinstance(box, dict):
            v.err(f"scene[{idx}].illustration.box harus object")
        else:
            _text(box, "title", f"{idx}.illustration.box", v, max_len=60)
            if "desc" in box:
                _text(box, "desc", f"{idx}.illustration.box", v, required=False, max_len=90)
            if "circledWord" in box:
                _text(box, "circledWord", f"{idx}.illustration.box", v, required=False, max_len=40)
    if "reveal" in ill:
        reveal = ill["reveal"]
        if not isinstance(reveal, dict):
            v.err(f"scene[{idx}].illustration.reveal harus object")
        else:
            narration = scene.get("narration")
            normalized_narration = _normalize_phrase(narration) if isinstance(narration, str) else ""
            for key, cue in reveal.items():
                if not isinstance(key, str) or key not in NOTEBOOK_ELEMENTS | {"bubble", "box"}:
                    v.err(f"scene[{idx}].illustration.reveal key tidak dikenal: {key!r}")
                    continue
                if not isinstance(cue, str) or not cue.strip() or len(cue) > 60:
                    v.err(f"scene[{idx}].illustration.reveal.{key} harus string tak kosong <=60 karakter")
                    continue
                if key in {"bubble", "box"} and not isinstance(ill.get(key), dict):
                    v.err(f"scene[{idx}].illustration.reveal.{key} menunjuk object yang tidak ada")
                if key in NOTEBOOK_ELEMENTS and key != bubble_icon and (
                    not isinstance(elements, list) or key not in elements
                ):
                    v.err(f"scene[{idx}].illustration.reveal.{key} menunjuk elemen yang tidak ada")
                normalized_cue = _normalize_phrase(cue)
                if not normalized_cue or f" {normalized_cue} " not in f" {normalized_narration} ":
                    v.err(f"scene[{idx}].illustration.reveal.{key} cue tidak ditemukan dalam narration: {cue!r}")


class Validator:
    def __init__(self):
        self.errors = []
        self.warnings = []

    def err(self, msg):
        self.errors.append(msg)

    def warn(self, msg):
        self.warnings.append(msg)


def _text(scene, key, idx, v, required=True, min_len=1, max_len=500):
    value = scene.get(key)
    label = f"scene[{idx}].{key}"
    if value is None:
        if required:
            v.err(f"{label} wajib ada")
        return
    if not isinstance(value, str):
        v.err(f"{label} harus string")
        return
    stripped = value.strip()
    if required and not stripped:
        v.err(f"{label} tidak boleh kosong")
    if len(stripped) > max_len:
        v.err(f"{label} terlalu panjang ({len(stripped)} > {max_len})")
    if required and len(stripped) < min_len:
        v.err(f"{label} terlalu pendek")


def _items(scene, key, idx, v, min_items=1, max_items=5):
    items = scene.get(key)
    label = f"scene[{idx}].{key}"
    if not isinstance(items, list):
        v.err(f"{label} harus array")
        return
    if not (min_items <= len(items) <= max_items):
        v.err(f"{label} jumlah harus {min_items}..{max_items} (dapat {len(items)})")
    for j, item in enumerate(items):
        if not isinstance(item, dict):
            v.err(f"{label}[{j}] harus object")
            continue
        _text(item, "title", f"{idx}.{key}[{j}]", v, max_len=90)
        if "desc" in item:
            _text(item, "desc", f"{idx}.{key}[{j}]", v, required=False, max_len=140)


def validate_plan(plan):
    v = Validator()
    if not isinstance(plan, dict):
        return ["root harus object"], []

    if plan.get("version") != 1:
        v.err("version harus 1")
    _text(plan, "title", 0, v, max_len=120)
    theme = plan.get("theme_id")
    if theme not in THEMES:
        v.err(f"theme_id tidak dikenal: {theme!r} (pilihan: {sorted(THEMES)})")
    voice = plan.get("voice", "id-ID-ArdiNeural")
    if not isinstance(voice, str) or not voice:
        v.err("voice harus string")
    if not isinstance(plan.get("scenes"), list):
        v.err("scenes harus array")
        return v.errors, v.warnings
    scenes = plan["scenes"]
    if not (1 <= len(scenes) <= 16):
        v.err(f"jumlah scenes harus 1..16 (dapat {len(scenes)})")

    ids = set()
    kinds = []
    for idx, scene in enumerate(scenes):
        if not isinstance(scene, dict):
            v.err(f"scene[{idx}] harus object")
            continue
        sid = scene.get("id")
        if not isinstance(sid, str) or not sid.strip():
            v.err(f"scene[{idx}].id wajib string")
        elif sid in ids:
            v.err(f"scene[{idx}].id duplikat: {sid}")
        else:
            ids.add(sid)
        kind = scene.get("kind")
        if kind not in KINDS:
            v.err(f"scene[{idx}].kind tidak dikenal: {kind!r}")
            continue
        kinds.append(kind)
        transition = scene.get("transition", "slide")
        if transition not in TRANSITIONS:
            v.err(f"scene[{idx}].transition tidak dikenal: {transition!r}")
        _text(scene, "narration", idx, v, max_len=900)
        if "title" in scene:
            _text(scene, "title", idx, v, required=False, max_len=120)
        if "kicker" in scene:
            _text(scene, "kicker", idx, v, required=False, max_len=40)
        _illustration(scene, idx, v)

        if kind == "kinetic_hook":
            words = scene.get("words")
            if not isinstance(words, list) or not words:
                v.err(f"scene[{idx}].words wajib array")
            else:
                if len(words) > 9:
                    v.err(f"scene[{idx}].words maksimal 9")
                for w in words:
                    if not isinstance(w, str) or not w.strip():
                        v.err(f"scene[{idx}].words hanya string tak kosong")
                        break
                    if len(w) > 24:
                        v.err(f"scene[{idx}].words '{w}' terlalu panjang (>24)")
            if "sub" in scene:
                _text(scene, "sub", idx, v, required=False, max_len=180)
        elif kind == "stat_reveal":
            _text(scene, "value", idx, v, max_len=16)
            _text(scene, "label", idx, v, max_len=120)
            if "unit" in scene:
                _text(scene, "unit", idx, v, required=False, max_len=14)
            if "note" in scene:
                _text(scene, "note", idx, v, required=False, max_len=160)
        elif kind == "bullet_list":
            _text(scene, "title", idx, v, max_len=90)
            _items(scene, "items", idx, v, 2, 5)
        elif kind == "split_compare":
            for side in ("left", "right"):
                data = scene.get(side)
                if not isinstance(data, dict):
                    v.err(f"scene[{idx}].{side} wajib object")
                    continue
                _text(data, "label", f"{idx}.{side}", v, max_len=32)
                items = data.get("items")
                if not isinstance(items, list) or not (1 <= len(items) <= 4):
                    v.err(f"scene[{idx}].{side}.items harus 1..4 string")
                else:
                    for s in items:
                        if not isinstance(s, str) or not s.strip() or len(s) > 100:
                            v.err(f"scene[{idx}].{side}.items berisi string tidak valid")
            if scene.get("winner") not in (None, "left", "right"):
                v.err(f"scene[{idx}].winner harus left/right")
        elif kind == "process_flow":
            _text(scene, "title", idx, v, max_len=90)
            _items(scene, "steps", idx, v, 2, 5)
        elif kind == "quote_card":
            _text(scene, "quote", idx, v, max_len=360)
            _text(scene, "source", idx, v, max_len=90)
            if "context" in scene:
                _text(scene, "context", idx, v, required=False, max_len=120)
        elif kind == "cta_follow":
            _text(scene, "name", idx, v, max_len=70)
            _text(scene, "handle", idx, v, max_len=40)
            if "role" in scene:
                _text(scene, "role", idx, v, required=False, max_len=70)
            if "url" in scene:
                _text(scene, "url", idx, v, required=False, max_len=80)
            if "button" in scene:
                _text(scene, "button", idx, v, required=False, max_len=32)

    if kinds:
        if kinds[0] != "kinetic_hook":
            v.warn("scene pertama sebaiknya kinetic_hook agar hook langsung terbaca")
        if kinds[-1] != "cta_follow":
            v.warn("scene terakhir sebaiknya cta_follow")
        if kinds.count("cta_follow") > 1:
            v.warn("lebih dari satu cta_follow; normalnya hanya scene terakhir")
        if len(scenes) > 1 and len(set(kinds)) == 1:
            v.warn("semua scene memakai kind sama; variasi visual rendah")
    if "variation" in plan and not isinstance(plan["variation"], str):
        v.err("variation harus string")
    if "sources" in plan:
        if not isinstance(plan["sources"], list) or any(not isinstance(s, str) for s in plan["sources"]):
            v.err("sources harus array string")
    return v.errors, v.warnings


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--plan", required=True)
    ap.add_argument("--json", action="store_true", help="cetak hasil sebagai JSON")
    args = ap.parse_args()
    path = Path(args.plan)
    try:
        plan = json.loads(path.read_text(encoding="utf-8"))
    except Exception as exc:
        print(f"::error::JSON tidak valid: {exc}")
        return 1
    errors, warnings = validate_plan(plan)
    if args.json:
        print(json.dumps({"valid": not errors, "errors": errors, "warnings": warnings}, ensure_ascii=False, indent=2))
    else:
        for w in warnings:
            print(f"::warning::{w}")
        for e in errors:
            print(f"::error::{e}")
        print(f"Validator: {len(errors)} error, {len(warnings)} warning")
    return 1 if errors else 0


if __name__ == "__main__":
    raise SystemExit(main())
