#!/usr/bin/env python3
"""Generator director plan memakai LLM OpenAI-compatible (9Router).

Input : jobs/<job>/director_request.json
Output: jobs/<job>/director_plan.json
        jobs/<job>/director_plan.raw.json (respons mentah, audit)

Tidak mengeksekusi kode dari LLM. Hasil WAJIB lolos scripts/validate_director_plan.py.
"""

import argparse
import json
import os
import re
import sys
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
from validate_director_plan import validate_plan, KINDS, THEMES, TRANSITIONS  # noqa: E402

DEFAULT_API = os.environ.get("DIRECTOR_API_BASE", "http://127.0.0.1:20128/v1")
DEFAULT_MODEL = os.environ.get("DIRECTOR_MODEL", "AGY")
DEFAULT_KEY = os.environ.get("DIRECTOR_API_KEY", "")


def extract_json(text):
    text = text.strip()
    text = re.sub(r"^```(?:json)?\s*", "", text)
    text = re.sub(r"\s*```$", "", text)
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        pass
    # Ambil object terluar pertama jika model menambahkan prosa.
    depth = 0
    start = None
    for i, ch in enumerate(text):
        if ch == "{":
            if depth == 0:
                start = i
            depth += 1
        elif ch == "}":
            depth -= 1
            if depth == 0 and start is not None:
                return json.loads(text[start : i + 1])
    raise ValueError("Tidak ada JSON object valid dalam respons model")


def normalize_plan(plan, request):
    """Rapikan variasi kecil respons LLM tanpa mengubah isi kreatif."""
    out = dict(plan)
    out["version"] = 1
    out.setdefault("title", request.get("title") or "Video")
    out.setdefault("theme_id", request.get("theme_id") or "brand_lime")
    out.setdefault("voice", request.get("voice") or "id-ID-ArdiNeural")
    out.setdefault("gap_seconds", request.get("gap_seconds", 0.18))
    if "scenes" not in out and "plans" in out:
        out["scenes"] = out["plans"]
    scenes = []
    for idx, scene in enumerate(out.get("scenes", [])):
        if not isinstance(scene, dict):
            continue
        s = dict(scene)
        s.setdefault("id", f"scene_{idx + 1:02d}")
        s.setdefault("transition", ["fade", "slide", "whip", "zoom"][idx % 4])
        # LLM kadang memakai type/text, bukan kind/narration.
        if "kind" not in s:
            alias = {
                "hook": "kinetic_hook",
                "kinetic": "kinetic_hook",
                "stat": "stat_reveal",
                "list": "bullet_list",
                "comparison": "split_compare",
                "compare": "split_compare",
                "process": "process_flow",
                "steps": "process_flow",
                "quote": "quote_card",
                "cta": "cta_follow",
                "follow": "cta_follow",
            }
            s["kind"] = alias.get(str(s.get("type", "")).lower(), s.get("type"))
        if "narration" not in s:
            s["narration"] = s.get("text") or s.get("voice") or ""
        # Buang field tak dikenal yang bukan bagian kontrak scene.
        allowed = {
            "id", "kind", "narration", "title", "kicker", "transition", "accentWord",
            "words", "sub", "value", "unit", "label", "note", "items",
            "left", "right", "winner", "steps", "quote", "source", "context",
            "name", "handle", "role", "url", "button",
        }
        scenes.append({k: v for k, v in s.items() if k in allowed})
    out["scenes"] = scenes
    if out.get("theme_id") not in THEMES:
        out["theme_id"] = request.get("theme_id") or "brand_lime"
    return out


def call_llm(request, base, model, key, temperature=0.6):
    system = (
        "Kamu adalah director video pendek vertikal 1080x1920. Tulis rencana produksi sebagai SATU JSON valid. "
        "Jangan menulis kode JavaScript. Jangan memakai markdown. Semua field harus sesuai schema.\n\n"
        "Schema root: {version:1,title,theme_id,variation,voice,gap_seconds,sources,scenes:[...]}. "
        f"theme_id salah satu dari {sorted(THEMES)}. "
        f"kind salah satu dari {sorted(KINDS)}. "
        f"transition salah satu dari {sorted(TRANSITIONS)}.\n"
        "Setiap scene wajib: id unik, kind, narration (kalimat yang diucapkan, bahasa Indonesia natural), transition.\n"
        "Field per kind:\n"
        "- kinetic_hook: words[2..7 kata/frasa pendek untuk layar], sub opsional\n"
        "- stat_reveal: value, unit opsional, label, note opsional\n"
        "- bullet_list: title, items[{title,desc}] (2..4)\n"
        "- split_compare: left{label,items[1..4]}, right{label,items[1..4]}, winner left/right opsional\n"
        "- process_flow: title, steps[{title,desc}] (2..4)\n"
        "- quote_card: quote, source, context opsional (kutipan nyata atau parafrase yang tidak mengarang)\n"
        "- cta_follow: name, handle, role, url, button\n"
        "Hook scene pertama harus kinetic_hook. Scene terakhir cta_follow dengan handle @mhfajri_silmi. "
        "Variasikan kind, jangan gunakan lebih dari 2 bullet_list berturut-turut. "
        "Durasi target tercapai lewat panjang narration. Jangan clickbait." 
    )
    user = json.dumps(request, ensure_ascii=False, indent=2)
    payload = {
        "model": model,
        "messages": [
            {"role": "system", "content": system},
            {"role": "user", "content": user},
        ],
        "temperature": temperature,
        "max_tokens": 8000,
        "stream": False,
    }
    headers = {"Content-Type": "application/json"}
    if key:
        headers["Authorization"] = f"Bearer {key}"
    req = urllib.request.Request(
        base.rstrip("/") + "/chat/completions",
        data=json.dumps(payload).encode("utf-8"),
        headers=headers,
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=180) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    content = data["choices"][0]["message"]["content"]
    return content, data


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--job", required=True, help="Folder job atau path director_request.json")
    ap.add_argument("--api-base", default=DEFAULT_API)
    ap.add_argument("--model", default=DEFAULT_MODEL)
    ap.add_argument("--api-key", default=DEFAULT_KEY)
    ap.add_argument("--skip-llm", action="store_true", help="Jangan panggil LLM; validasi plan yang sudah ada")
    ap.add_argument("--max-repairs", type=int, default=2)
    args = ap.parse_args()

    job = Path(args.job)
    if not job.is_absolute():
        job = ROOT / job
    if job.is_dir():
        req_path = job / "director_request.json"
        plan_path = job / "director_plan.json"
        raw_path = job / "director_plan.raw.json"
    else:
        req_path = job
        plan_path = job.with_name("director_plan.json")
        raw_path = job.with_name("director_plan.raw.json")
    if not req_path.exists():
        raise SystemExit(f"Request tidak ditemukan: {req_path}")
    request = json.loads(req_path.read_text(encoding="utf-8"))

    plan = None
    if args.skip_llm or not args.api_key and "127.0.0.1" not in args.api_base:
        if plan_path.exists():
            print("Memakai director_plan.json yang sudah ada")
            plan = json.loads(plan_path.read_text(encoding="utf-8"))
        else:
            raise SystemExit("Tidak ada plan dan mode tanpa LLM; siapkan director_plan.json")

    if plan is None:
        if plan_path.exists():
            print("Plan lama ditemukan; memakai plan yang sudah ada (hapus untuk generate ulang)")
            plan = json.loads(plan_path.read_text(encoding="utf-8"))
        else:
            print(f"Generate director plan via {args.model} ...")
            content, raw = call_llm(request, args.api_base, args.model, args.api_key)
            plan = normalize_plan(extract_json(content), request)
            raw_path.write_text(json.dumps(raw, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
            plan_path.write_text(json.dumps(plan, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    # Repair loop terstruktur: panggil model dengan error validator + plan.
    for round_no in range(args.max_repairs + 1):
        errors, warnings = validate_plan(plan)
        for w in warnings:
            print(f"::warning::{w}")
        if not errors:
            print(f"Director plan valid: {len(plan['scenes'])} scene")
            break
        if round_no >= args.max_repairs or args.skip_llm or not args.api_key and "127.0.0.1" not in args.api_base:
            print("\n".join(f"::error::{e}" for e in errors))
            raise SystemExit("Director plan tidak valid dan tidak bisa diperbaiki")
        print(f"Repair round {round_no + 1}: {len(errors)} error")
        repair_request = dict(request)
        repair_request["previous_plan"] = plan
        repair_request["validator_errors"] = errors
        repair_request["instruction"] = "Perbaiki previous_plan agar semua validator_errors hilang. Pertahankan isi kreatif sebanyak mungkin."
        content, raw = call_llm(repair_request, args.api_base, args.model, args.api_key, temperature=0.2)
        plan = normalize_plan(extract_json(content), request)
        raw_path.write_text(json.dumps(raw, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        plan_path.write_text(json.dumps(plan, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    errors, warnings = validate_plan(plan)
    if errors:
        raise SystemExit("Director plan masih tidak valid: " + "; ".join(errors))
    plan_path.write_text(json.dumps(plan, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Tersimpan: {plan_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
