#!/usr/bin/env python3
"""Mode /lirik & /vscode — rakit src/data/songConfig.json untuk template terkunci.

Dijalankan DI RUNNER GitHub Actions (bukan di Homeserver).

Template 3D `skills/remotion-three-engine/src/Cinematic3DVSCode.tsx` TIDAK boleh
diedit per lagu. Semua yang berubah ada di data:

  jobs/<job>/song_config.json   <- keluaran Gemini (desainer), opsional tapi
                                   disarankan: judul, tab, breadcrumb, palet,
                                   log terminal, timing per segmen/kata.
  jobs/<job>/narration.json     <- urutan segmen (id + text), sumber teks.

Script ini menggabungkan keduanya, mengisi timing yang belum ada secara
proporsional terhadap durasi audio asli, lalu menulis:

  skills/remotion-three-engine/src/data/songConfig.json
  skills/remotion-three-engine/public/vo.mp3
  skills/remotion-three-engine/public/scene_timings.json   (kompat verifikasi)
  skills/remotion-three-engine/public/word_timestamps.json (kompat verifikasi)
  skills/remotion-three-engine/public/audio_duration.json
  skills/remotion-three-engine/public/render_mode.json     (captions=false)

Durasi komposisi = durasi lagu tepat (tanpa ekor freeze): lihat Root.tsx.
"""

from __future__ import annotations

import argparse
import json
import math
import shutil
import subprocess
import sys
from pathlib import Path

FPS = 30
AUDIO_CANDIDATES = (
    "audio.mp3",
    "lagu.mp3",
    "song.mp3",
    "musik.mp3",
    "audio.wav",
    "lagu.wav",
    "audio.m4a",
)

DEFAULT_PALETTE = {
    "bg": "#0A0B10",
    "keyword": "#C678DD",
    "method": "#61AFEF",
    "string": "#E5C07B",
    "variable": "#98C379",
    "accent": "#FFD166",
    "pink": "#FF6B8B",
    "comment": "#5C6370",
    "cursor": "#61AFEF",
}

DEFAULT_TERMINAL = [
    {"label": "boot", "text": "editor membuka langit…", "at_ratio": 0.0},
    {"label": "hint", "text": "lirik disusupkan ke timeline, lalu terbang ringan", "at_ratio": 0.22},
    {"label": "warn", "text": "rasane kembali, tak mungkin kembali biasa", "at_ratio": 0.55},
    {"label": "ok", "text": "closed() — returned lines.intoString()", "at_ratio": 0.92},
]

STYLES = {"string", "keyword", "method", "variable", "accent", "pink", "comment"}


def die(msg: str) -> None:
    print(f"ERROR: {msg}", file=sys.stderr)
    raise SystemExit(1)


def probe_duration(path: Path) -> float:
    out = subprocess.run(
        [
            "ffprobe",
            "-v",
            "error",
            "-show_entries",
            "format=duration",
            "-of",
            "default=nw=1:nk=1",
            str(path),
        ],
        check=True,
        capture_output=True,
    )
    return float(out.stdout.decode("utf-8").strip())


def write_json(path: Path, payload) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(
        json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )


def load_json(path: Path):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        die(f"{path} bukan JSON valid: {exc}")


def is_audio(path: Path) -> bool:
    return path.is_file() and path.stat().st_size >= 1024


def pick_audio(job_dir: Path, public: Path, explicit: str | None) -> Path:
    if explicit:
        cand = Path(explicit)
        if not cand.is_absolute():
            cand = job_dir / cand
        if not is_audio(cand):
            die(f"Audio tidak valid: {cand}")
        return cand

    mode_file = job_dir / "no_tts.json"
    if mode_file.exists():
        mode = load_json(mode_file)
        for key in ("audio", "public_audio"):
            rel = str(mode.get(key) or "").strip()
            if not rel:
                continue
            for base in (job_dir, job_dir.parent.parent):
                cand = (base / rel) if not Path(rel).is_absolute() else Path(rel)
                if is_audio(cand):
                    return cand

    for name in AUDIO_CANDIDATES:
        cand = job_dir / name
        if is_audio(cand):
            return cand

    for cand in sorted(public.glob("audio/*")):
        if cand.suffix.lower() in {".mp3", ".wav", ".m4a", ".aac", ".flac", ".ogg"}:
            if is_audio(cand):
                return cand

    die(
        "Audio asli tidak ditemukan. Jalankan scripts/stage_audio.py lalu commit "
        f"({', '.join(AUDIO_CANDIDATES)})."
    )
    return Path()  # pragma: no cover


def normalise_segments(narration: Path, song_cfg: dict) -> list[dict]:
    """Gabungkan urutan dari narration.json dengan override song_config.json."""
    raw_narr = []
    if narration.exists():
        raw_narr = (load_json(narration) or {}).get("segments") or []

    overrides = song_cfg.get("segments") or []
    override_by_id = {}
    for row in overrides:
        if isinstance(row, dict) and row.get("id"):
            override_by_id[str(row["id"])] = row

    segments: list[dict] = []
    used: set[str] = set()

    for row in raw_narr:
        sid = str(row.get("id") or f"l{len(segments)}")
        ov = override_by_id.get(sid, {})
        text = str(ov.get("text") or row.get("text") or "").strip()
        item = {
            "id": sid,
            "text": text,
            "style": ov.get("style") if ov.get("style") in STYLES else "string",
            "start_ms": ov.get("start_ms"),
            "end_ms": ov.get("end_ms"),
            "words": ov.get("words"),
            "key": ov.get("key") or sid,
            "code": ov.get("code"),
        }
        segments.append(item)
        used.add(sid)

    # Segmen yang hanya ada di song_config.json (mis. narasi tanpa narration.json).
    for sid, ov in override_by_id.items():
        if sid in used:
            continue
        segments.append(
            {
                "id": sid,
                "text": str(ov.get("text") or "").strip(),
                "style": ov.get("style") if ov.get("style") in STYLES else "string",
                "start_ms": ov.get("start_ms"),
                "end_ms": ov.get("end_ms"),
                "words": ov.get("words"),
                "key": ov.get("key") or sid,
                "code": ov.get("code"),
            }
        )

    segments = [s for s in segments if s["text"]]
    if not segments:
        die("Tidak ada segmen lirik (narration.json kosong dan song_config.json tanpa segments)")
    return segments


def fill_timings(segments: list[dict], duration_ms: float) -> None:
    """Isi timing yang kosong secara proporsional; hormati timing eksplisit."""
    # 1) Pastikan urutan naik dan tidak saling tumpuk.
    cursor = 0.0
    for seg in segments:
        start = seg.get("start_ms")
        start = cursor if start is None else max(cursor, float(start))
        if duration_ms - start < 120:
            start = max(0.0, min(start, duration_ms - 120))
        seg["_start"] = start
        end = seg.get("end_ms")
        end = None if end is None else float(end)
        if end is not None and end > start + 80:
            seg["_end"] = min(duration_ms, end)
        else:
            seg["_end"] = None
        if seg["_end"] is not None:
            cursor = seg["_end"]
        else:
            # sementara: batas bawah, diisi pada langkah 2
            cursor = seg["_start"]

    # 2) Isi segmen tanpa end_ms: bagi sisa durasi proporsional ke panjang teks
    #    sampai segmen berikutnya yang punya end_ms (atau akhir audio).
    i = 0
    while i < len(segments):
        if segments[i]["_end"] is not None:
            i += 1
            continue
        block = [i]
        j = i + 1
        while j < len(segments) and segments[j]["_end"] is None:
            block.append(j)
            j += 1
        block_start = segments[i]["_start"]
        block_end = segments[j]["_start"] if j < len(segments) else duration_ms
        block_end = min(duration_ms, max(block_end, block_start + 200 * len(block)))
        weights = [max(8.0, float(len(segments[k]["text"]))) for k in block]
        total = sum(weights)
        pos = block_start
        for k, weight in zip(block, weights):
            span = (block_end - block_start) * weight / total
            segments[k]["_start"] = pos
            segments[k]["_end"] = min(block_end, pos + span)
            pos = segments[k]["_end"]
        i = j

    # 3) Rapikan: minimal 120 ms, tanpa tumpang tindih.
    prev_end = 0.0
    for seg in segments:
        start = max(prev_end, seg["_start"], 0.0)
        end = max(start + 120, seg["_end"] if seg["_end"] is not None else start + 120)
        seg["start_ms"] = int(round(start))
        seg["end_ms"] = int(round(min(end, max(start + 120, duration_ms))))
        prev_end = seg["end_ms"]


def word_spans(seg: dict) -> list[dict]:
    """Timing per kata: pakai eksplisit bila ada, sisanya proporsional."""
    provided = seg.get("words")
    start = float(seg["start_ms"])
    end = float(seg["end_ms"])
    tokens = seg["text"].split()
    if not tokens:
        return []

    if isinstance(provided, list) and len(provided) == len(tokens):
        out = []
        ok = True
        for tok, row in zip(tokens, provided):
            try:
                ws = float(row.get("start_ms"))
                we = float(row.get("end_ms"))
            except (AttributeError, TypeError, ValueError):
                ok = False
                break
            out.append(
                {
                    "text": tok,
                    "startMs": int(round(ws)),
                    "endMs": int(round(max(ws + 40, we))),
                }
            )
        if ok and out:
            return out

    span = max(1.0, end - start)
    weights = [max(1.0, float(len(tok)) + 1.0) for tok in tokens]
    total = sum(weights)
    cursor = start
    out = []
    for tok, weight in zip(tokens, weights):
        dur = span * weight / total
        out.append(
            {
                "text": tok,
                "startMs": int(round(cursor)),
                "endMs": int(round(cursor + dur)),
            }
        )
        cursor += dur
    return out


def build_terminal(song_cfg: dict, duration_ms: float) -> list[dict]:
    rows = song_cfg.get("terminal")
    if not isinstance(rows, list) or not rows:
        rows = DEFAULT_TERMINAL
    out = []
    for idx, row in enumerate(rows):
        if not isinstance(row, dict):
            continue
        label = str(row.get("label") or "log")
        text = str(row.get("text") or "").strip()
        if not text:
            continue
        at_ms = row.get("at_ms")
        if at_ms is None:
            ratio = row.get("at_ratio")
            ratio = 0.0 if ratio is None else float(ratio)
            at_ms = duration_ms * max(0.0, min(1.0, ratio))
        out.append(
            {
                "label": label,
                "text": text,
                "atMs": int(round(max(0.0, min(duration_ms, float(at_ms))))),
            }
        )
    out.sort(key=lambda r: r["atMs"])
    return out


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--job", required=True, help="jobs/<nama-job>")
    parser.add_argument("--audio", default=None, help="override nama file audio di job")
    parser.add_argument(
        "--public",
        default="skills/remotion-three-engine/public",
        help="folder public engine three",
    )
    parser.add_argument(
        "--out",
        default="skills/remotion-three-engine/src/data/songConfig.json",
        help="lokasi songConfig.json untuk template",
    )
    args = parser.parse_args()

    job_dir = Path(args.job)
    if not job_dir.is_dir():
        die(f"Folder job tidak ada: {job_dir}")
    public = Path(args.public)
    out_path = Path(args.out)

    song_cfg_path = job_dir / "song_config.json"
    song_cfg = load_json(song_cfg_path) if song_cfg_path.exists() else {}
    if song_cfg_path.exists():
        print(f"  desain: {song_cfg_path}")
    else:
        print("  desain: (tidak ada song_config.json — pakai default template)")

    audio = pick_audio(job_dir, public, args.audio)
    duration = probe_duration(audio)
    if duration <= 1.0:
        die(f"Durasi audio tidak masuk akal: {duration}s")
    duration_ms = duration * 1000.0
    print(f"  audio: {audio} ({duration:.3f}s)")

    segments = normalise_segments(job_dir / "narration.json", song_cfg)
    fill_timings(segments, duration_ms)

    too_long = [s for s in segments if len(s["text"]) > 44 and not s.get("wrap")]
    if too_long:
        for s in too_long:
            print(
                f"::warning::segmen {s['id']} panjang {len(s['text'])} karakter "
                "(>44) — bisa melewati lebar editor 3D."
            )

    lines = []
    words_flat = []
    scene_rows = []
    for seg in segments:
        words = word_spans(seg)
        if not words:
            continue
        start_ms = words[0]["startMs"]
        end_ms = words[-1]["endMs"]
        lines.append(
            {
                "id": seg["id"],
                "key": seg["key"],
                "text": seg["text"],
                "style": seg["style"],
                "startMs": start_ms,
                "endMs": end_ms,
                "words": words,
                **({"code": seg["code"]} if isinstance(seg.get("code"), dict) else {}),
            }
        )
        for w in words:
            words_flat.append({**w, "lineId": seg["id"]})
        scene_rows.append(
            {
                "id": seg["id"],
                "start_frame": int(round(start_ms / 1000.0 * FPS)),
                "end_frame": int(round(end_ms / 1000.0 * FPS)),
                "duration_frames": int(round((end_ms - start_ms) / 1000.0 * FPS)),
            }
        )

    if not lines:
        die("Tidak ada baris lirik valid setelah timing dihitung")

    cfg = {
        "title": str(song_cfg.get("title") or job_dir.name),
        "tab": str(song_cfg.get("tab") or "songConfig.ts"),
        "breadcrumb": str(song_cfg.get("breadcrumb") or "home / fajri / video-render-farm"),
        "audioFile": "vo.mp3",
        "durationSeconds": round(duration, 3),
        "fps": FPS,
        "palette": {**DEFAULT_PALETTE, **(song_cfg.get("palette") or {})},
        "terminal": build_terminal(song_cfg, duration_ms),
        "endCard": {
            "cta": str((song_cfg.get("end_card") or {}).get("cta") or "@mhfajri_silmi"),
            "note": str(
                (song_cfg.get("end_card") or {}).get("note")
                or "Follow untuk lirik & cerita berikutnya"
            ),
            "atMs": int(
                round(
                    float(
                        (song_cfg.get("end_card") or {}).get("at_ms")
                        or duration_ms * float((song_cfg.get("end_card") or {}).get("at_ratio") or 0.9)
                    )
                )
            ),
        },
        "lines": lines,
    }

    public.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(audio, public / "vo.mp3")
    write_json(out_path, cfg)
    write_json(public / "scene_timings.json", scene_rows)
    write_json(
        public / "word_timestamps.json",
        [
            {
                "text": w["text"],
                "start_ms": w["startMs"],
                "end_ms": w["endMs"],
                "scene_id": w["lineId"],
            }
            for w in words_flat
        ],
    )
    write_json(public / "audio_duration.json", {"duration": round(duration, 3)})
    write_json(
        public / "render_mode.json",
        {
            "mode": "no_tts",
            "captions": False,
            "audio": "vo.mp3",
            "template": "cinematic_3d_vscode",
        },
    )

    total_frames = math.ceil(duration * FPS)
    print(
        f"OK songConfig: {len(lines)} baris · {len(words_flat)} kata · "
        f"{total_frames} frame ({duration:.3f}s, tanpa ekor freeze)"
    )
    for line in lines:
        print(f"  {line['key']}: {line['startMs']}–{line['endMs']} ms · {line['text']}")
    print(f"  output: {out_path}")


if __name__ == "__main__":
    main()
