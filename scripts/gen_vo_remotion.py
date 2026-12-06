#!/usr/bin/env python3
"""Buat narasi + word-level timestamps untuk template Remotion ExplainerVideo.

Dijalankan di runner GitHub Actions, bukan di Homeserver.
Input : jobs/<job>/remotion_job.json
Output: skills/remotion-explainer/public/vo.mp3
        skills/remotion-explainer/public/word_timestamps.json
        skills/remotion-explainer/public/job_props.json
"""

import argparse
import asyncio
import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PUBLIC_DIR = ROOT / "skills" / "remotion-explainer" / "public"
WORK_DIR = ROOT / "work" / "remotion-vo"
TICKS_PER_MS = 10_000


def run(cmd, capture=False):
    return subprocess.run(
        cmd,
        check=True,
        stdout=subprocess.PIPE if capture else subprocess.DEVNULL,
        stderr=subprocess.PIPE,
    )


def probe_duration(path):
    result = run(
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
        capture=True,
    )
    return float(result.stdout.decode("utf-8").strip())


def write_json(path, payload):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(
        json.dumps(payload, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )


async def synthesize_scene(index, scene, voice, gap_seconds):
    import edge_tts

    text = (scene.get("narration") or scene.get("voice") or scene.get("text") or "").strip()
    if not text:
        raise ValueError(f"Scene {index + 1} tidak punya narasi (field 'narration')")

    scene_path = WORK_DIR / f"scene_{index + 1:02d}.mp3"
    boundary_chunks = []

    # Edge-TTS sesekali menutup koneksi sebelum audio (close 1006 / rate-limit).
    # Retry beberapa kali sebelum menyerah; gagal total tetap error agar run terlihat gagal.
    last_exc = None
    for attempt in range(4):
        boundary_chunks = []
        if scene_path.exists():
            scene_path.unlink()
        communicate = edge_tts.Communicate(text, voice, boundary="WordBoundary")
        try:
            with scene_path.open("wb") as audio_file:
                async for chunk in communicate.stream():
                    if chunk["type"] == "audio":
                        audio_file.write(chunk["data"])
                    elif chunk["type"] == "WordBoundary":
                        start_ms = int(chunk["offset"]) // TICKS_PER_MS
                        duration_ms = int(chunk["duration"]) // TICKS_PER_MS
                        boundary_chunks.append(
                            {
                                "text": chunk["text"],
                                "start_ms": start_ms,
                                "end_ms": start_ms + duration_ms,
                            }
                        )
            if scene_path.stat().st_size > 0 and boundary_chunks:
                break
            raise RuntimeError("Edge-TTS menghasilkan audio kosong")
        except Exception as exc:  # ponytail: retry transient TTS, jangan gagalkan job di percobaan pertama
            last_exc = exc
            print(f"  scene {index + 1} attempt {attempt + 1} gagal: {type(exc).__name__}: {exc}", file=sys.stderr)
            await asyncio.sleep(2 * (attempt + 1))
    else:
        raise RuntimeError(f"Edge-TTS scene {index + 1} gagal setelah retry: {last_exc}") from last_exc

    duration = probe_duration(scene_path)
    print(f"  scene {index + 1}: {duration:.3f}s · {len(boundary_chunks)} kata · {text}")
    return scene_path, duration, boundary_chunks


async def generate(config, voice):
    scenes_in = config.get("scenes") or []
    if not scenes_in:
        raise ValueError("remotion_job.json tidak punya scene")

    gap = float(config.get("gap_seconds", 0.25))
    PUBLIC_DIR.mkdir(parents=True, exist_ok=True)
    WORK_DIR.mkdir(parents=True, exist_ok=True)

    paths = []
    starts = []
    scenes_out = []
    words = []
    cursor = 0.0

    for index, scene in enumerate(scenes_in):
        scene_path, duration, boundaries = await synthesize_scene(index, scene, voice, gap)
        start = cursor
        end = start + duration
        start_ms = round(start * 1000)
        end_ms = round(end * 1000)

        scene_out = dict(scene)
        scene_out["startMs"] = start_ms
        scene_out["endMs"] = end_ms
        scenes_out.append(scene_out)

        for word in boundaries:
            words.append(
                {
                    "text": word["text"],
                    "start_ms": start_ms + word["start_ms"],
                    "end_ms": start_ms + word["end_ms"],
                    "scene_index": index,
                    "scene_start_ms": start_ms,
                    "scene_end_ms": end_ms,
                }
            )

        paths.append(scene_path)
        starts.append(start)
        cursor = end + (gap if index < len(scenes_in) - 1 else 0.0)

    vo_path = PUBLIC_DIR / "vo.mp3"
    inputs = []
    for path in paths:
        inputs.extend(["-i", str(path)])

    filters = []
    labels = []
    for index, (path, start) in enumerate(zip(paths, starts)):
        delay_ms = int(round(start * 1000))
        label = f"v{index}"
        filters.append(
            f"[{index}:a]aresample=48000,"
            f"aformat=sample_rates=48000:channel_layouts=stereo,"
            f"adelay={delay_ms}|{delay_ms}[{label}]"
        )
        labels.append(f"[{label}]")

    filters.append(
        "".join(labels)
        + f"amix=inputs={len(paths)}:duration=longest:normalize=0,alimiter=limit=0.95[vo]"
    )
    run(
        [
            "ffmpeg",
            "-y",
            *inputs,
            "-filter_complex",
            ";".join(filters),
            "-map",
            "[vo]",
            "-c:a",
            "libmp3lame",
            "-b:a",
            "192k",
            str(vo_path),
        ]
    )

    total_duration = probe_duration(vo_path)
    total_ms = round(total_duration * 1000)

    if scenes_out:
        last = scenes_out[-1]
        last["endMs"] = total_ms
    for word in words:
        if word["scene_index"] == len(scenes_out) - 1:
            word["scene_end_ms"] = total_ms

    props = {
        "title": config.get("title", "Video Explainer"),
        "voice": voice,
        "fps": 30,
        "width": 1080,
        "height": 1920,
        "audioDuration": round(total_duration, 6),
        "scenes": scenes_out,
        "wordTimestamps": words,
        "topBar": config.get("topBar"),
        # Template news_pulse/flat_vector memakai field berikut; aman diabaikan explainer.
        "template": config.get("template", "explainer"),
        "dateLabel": config.get("dateLabel"),
        "ticker": config.get("ticker"),
        "sources": config.get("sources") or [],
        # Flat vector: bab + profil di-salin utuh bila ada.
        "chapters": config.get("chapters") or [],
        "profile": config.get("profile"),
        "cta": config.get("cta"),
    }

    write_json(PUBLIC_DIR / "word_timestamps.json", words)
    write_json(PUBLIC_DIR / "job_props.json", props)
    write_json(WORK_DIR / "timeline.json", props)

    print(
        f"Selesai: {len(scenes_out)} scene, {len(words)} kata, "
        f"vo.mp3 {total_duration:.3f}s, gap {gap:.2f}s"
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--job", required=True, help="Path ke remotion_job.json")
    parser.add_argument("--voice", help="Override voice, mis. id-ID-GadisNeural")
    args = parser.parse_args()

    job_path = Path(args.job)
    if not job_path.is_absolute():
        job_path = ROOT / job_path
    if not job_path.exists():
        raise SystemExit(f"File tidak ditemukan: {job_path}")

    config = json.loads(job_path.read_text(encoding="utf-8"))
    voice = args.voice or config.get("voice") or "id-ID-ArdiNeural"
    print(f"Job: {job_path}")
    print(f"Voice: {voice}")

    try:
        asyncio.run(generate(config, voice))
    except ImportError as exc:
        raise SystemExit("edge-tts belum terpasang. Jalankan: pip install edge-tts") from exc


if __name__ == "__main__":
    main()
