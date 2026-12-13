#!/usr/bin/env python3
"""Validasi pre-push job berita (lokal, TANPA render): skema + estimasi durasi VO.

Menangkap kelas bug yang selama ini baru ketahuan setelah render CI berkali-kali:
narasi kepanjangan, kata trigger kartu tidak ada di narasi, profile/CTA salah
handle. Estimasi durasi memakai laju edge-tts Indonesia ~2.6 kata/dtk + gap
antar-scene; ini estimasi, angka final tetap dari ffprobe di runner.

Aturan:
  ERROR (exit 1): skema rusak, estimasi > 40 dtk.
  WARN  (exit 0): estimasi > 33 dtk, handle/CTA meleset dari @mhfajri_silmi,
                  kartu tanpa triggerWord di scene multi-kartu.

Usage:
  python3 scripts/validate_news_job.py jobs/<nama-job>
  python3 scripts/validate_news_job.py jobs/<nama-job>/remotion_job.json
  python3 scripts/validate_news_job.py            # job remotion_job.json terbaru
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
EXPECTED_HANDLE = "@mhfajri_silmi"
WORDS_PER_SECOND = 2.6
WARN_SECONDS = 33.0
ERROR_SECONDS = 40.0


def normalize(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", text.lower()).strip()


def find_job(arg: str | None) -> Path:
    if arg:
        p = Path(arg)
        if p.is_dir():
            p = p / "remotion_job.json"
        return p if p.is_absolute() else ROOT / p
    candidates = list((ROOT / "jobs").glob("*/remotion_job.json"))
    if not candidates:
        raise SystemExit("Tidak ada jobs/*/remotion_job.json ditemukan.")
    return max(candidates, key=lambda x: x.stat().st_mtime)


def main() -> int:
    job_path = find_job(sys.argv[1] if len(sys.argv) > 1 else None)
    if not job_path.exists():
        print(f"ERROR: file tidak ada: {job_path}")
        return 1
    try:
        job = json.loads(job_path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as e:
        print(f"ERROR: JSON tidak valid di {job_path}: {e}")
        return 1

    errors: list[str] = []
    warns: list[str] = []

    scenes = job.get("scenes") or []
    if not scenes:
        errors.append("scenes kosong / tidak ada")
    if not (job.get("title") or "").strip():
        errors.append("title kosong")

    gap = float(job.get("gap_seconds", 0.25))
    total_words = 0
    template = (job.get("template") or "explainer").strip().lower()
    NOTEBOOK_STICKERS = {
        "speech_bubble", "progress_bar", "percent", "clock", "notification",
        "error_x", "checklist", "gear", "folder", "search", "play_button",
        "filmstrip", "code_terminal", "lightbulb", "question", "arrow",
        "star_burst", "thumbs_up", "hourglass", "server",
    }
    for i, scene in enumerate(scenes):
        narration = (scene.get("narration") or scene.get("voice") or scene.get("text") or "").strip()
        if not narration:
            errors.append(f"scene {i + 1}: narration kosong")
            continue
        total_words += len(narration.split())
        norm_narration = normalize(narration)
        cards = scene.get("cards") or []
        ids: set[str] = set()
        for card in cards:
            cid = card.get("id") or ""
            if not cid:
                errors.append(f"scene {i + 1}: kartu tanpa id")
            elif cid in ids:
                errors.append(f"scene {i + 1}: id kartu duplikat '{cid}'")
            ids.add(cid)
            if not (card.get("label") or "").strip():
                errors.append(f"scene {i + 1} kartu '{cid}': label kosong")
            trigger = card.get("triggerWord")
            if trigger:
                if normalize(trigger) not in norm_narration:
                    errors.append(
                        f"scene {i + 1} kartu '{cid}': triggerWord '{trigger}' "
                        "tidak muncul di narration scene ini"
                    )
            elif len(cards) > 1:
                warns.append(
                    f"scene {i + 1} kartu '{cid}': tanpa triggerWord "
                    "(kartu multi akan muncul dengan delay tetap, bukan saat kata diucapkan)"
                )
            hero = card.get("heroNumber")
            if hero is not None and len(str(hero)) > 8:
                warns.append(f"scene {i + 1} kartu '{cid}': heroNumber panjang ({hero})")

        # ---- Notebook: stiker wajib terikat kata di narasi scene-nya ----
        if template == "notebook":
            stickers = scene.get("stickers") or []
            sids: set[str] = set()
            for st in stickers:
                sid = st.get("id") or ""
                if not sid:
                    errors.append(f"scene {i + 1}: stiker tanpa id")
                elif sid in sids:
                    errors.append(f"scene {i + 1}: id stiker duplikat '{sid}'")
                sids.add(sid)
                kind = st.get("kind") or ""
                if kind not in NOTEBOOK_STICKERS:
                    errors.append(f"scene {i + 1} stiker '{sid}': kind '{kind}' bukan katalog notebook")
                trigger = (st.get("triggerWord") or "").strip()
                if not trigger:
                    errors.append(
                        f"scene {i + 1} stiker '{sid}': triggerWord wajib diisi "
                        "(stiker notebook hanya muncul saat kata itu diucapkan)"
                    )
                elif normalize(trigger) not in norm_narration:
                    errors.append(
                        f"scene {i + 1} stiker '{sid}': triggerWord '{trigger}' "
                        "tidak muncul di narration scene ini"
                    )
                hl = st.get("highlightWord")
                if hl and normalize(hl) not in norm_narration:
                    warns.append(
                        f"scene {i + 1} stiker '{sid}': highlightWord '{hl}' tidak ada di narasi "
                        "(bubble akan tampil tanpa sorotan)"
                    )
            if not stickers:
                warns.append(f"scene {i + 1}: scene notebook tanpa stiker (visual hanya figur + judul)")

    estimate = total_words / WORDS_PER_SECOND + gap * max(0, len(scenes) - 1) + 0.5
    if estimate > ERROR_SECONDS:
        errors.append(
            f"estimasi durasi {estimate:.1f} dtk > {ERROR_SECONDS:.0f} dtk "
            f"({total_words} kata, {len(scenes)} scene) — pangkas narasi"
        )
    elif estimate > WARN_SECONDS:
        warns.append(
            f"estimasi durasi {estimate:.1f} dtk > {WARN_SECONDS:.0f} dtk "
            f"({total_words} kata) — waspadai batas FYP 35 dtk"
        )

    handle = (job.get("profile") or {}).get("handle")
    if handle != EXPECTED_HANDLE:
        warns.append(f"profile.handle = {handle!r}, seharusnya {EXPECTED_HANDLE!r}")
    cta = job.get("cta") or ""
    if cta and EXPECTED_HANDLE not in cta:
        warns.append(f"cta tidak menyebut {EXPECTED_HANDLE}: {cta!r}")

    print(f"Job      : {job_path.relative_to(ROOT) if job_path.is_relative_to(ROOT) else job_path}")
    print(f"Scene    : {len(scenes)} · kata narasi: {total_words} · estimasi VO: {estimate:.1f} dtk")
    for w in warns:
        print(f"WARN     : {w}")
    for e in errors:
        print(f"ERROR    : {e}")
    print("Hasil    : " + ("GAGAL" if errors else "OK (dengan warning)" if warns else "OK bersih"))
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
