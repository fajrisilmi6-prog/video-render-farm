#!/usr/bin/env python3
"""VO audio-first untuk motion-director-engine (GitHub Actions).

Input : jobs/<job>/director_plan.json
Output: skills/motion-director/public/vo.mp3
        skills/motion-director/public/word_timestamps.json
        skills/motion-director/public/job_props.json
        work/motion-director/timeline.json
"""

import argparse
import asyncio
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
from _vo_common import probe_duration, run, synthesize_words, write_json  # noqa: E402
from validate_director_plan import validate_plan  # noqa: E402

PUBLIC = ROOT / "skills" / "motion-director" / "public"
WORK = ROOT / "work" / "motion-director-vo"


async def synthesize_scene(index, scene, voice, rate):
    text = (scene.get("narration") or "").strip()
    if not text:
        raise ValueError(f"Scene {index + 1} tidak punya narration")
    path = WORK / f"scene_{index + 1:02d}.mp3"
    duration, words = await synthesize_words(
        text, voice, path, rate=rate, label=f"scene {index + 1}"
    )
    print(f"  scene {index + 1}: {duration:.3f}s · {len(words)} kata · {scene.get('kind')} · {text}")
    return path, duration, words


async def generate(plan, voice_override=None, rate_override=None):
    errors, warnings = validate_plan(plan)
    if errors:
        raise ValueError("Director plan invalid: " + "; ".join(errors))
    for warning in warnings:
        print(f"::warning::{warning}")
    scenes_in = plan["scenes"]
    voice = voice_override or plan.get("voice") or "id-ID-ArdiNeural"
    rate = rate_override or plan.get("rate")
    gap = float(plan.get("gap_seconds", 0.18))
    PUBLIC.mkdir(parents=True, exist_ok=True)
    WORK.mkdir(parents=True, exist_ok=True)

    paths = []
    starts = []
    scenes_out = []
    words = []
    cursor = 0.0
    for index, scene in enumerate(scenes_in):
        path, duration, boundaries = await synthesize_scene(index, scene, voice, rate)
        start = cursor
        end = start + duration
        start_ms = round(start * 1000)
        end_ms = round(end * 1000)
        out = dict(scene)
        out["startMs"] = start_ms
        out["endMs"] = end_ms
        scenes_out.append(out)
        for word in boundaries:
            words.append({
                "text": word["text"],
                "start_ms": start_ms + word["start_ms"],
                "end_ms": start_ms + word["end_ms"],
                "scene_index": index,
                "scene_start_ms": start_ms,
                "scene_end_ms": end_ms,
            })
        paths.append(path)
        starts.append(start)
        cursor = end + (gap if index < len(scenes_in) - 1 else 0)

    vo_path = PUBLIC / "vo.mp3"
    inputs = []
    for path in paths:
        inputs.extend(["-i", str(path)])
    filters = []
    labels = []
    for index, (_, start) in enumerate(zip(paths, starts)):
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
    run([
        "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
        *inputs,
        "-filter_complex", ";".join(filters),
        "-map", "[vo]",
        "-c:a", "libmp3lame", "-b:a", "192k", "-ar", "48000", "-ac", "2",
        str(vo_path),
    ])
    total_duration = probe_duration(vo_path)
    total_ms = round(total_duration * 1000)
    scenes_out[-1]["endMs"] = total_ms
    for word in words:
        if word["scene_index"] == len(scenes_out) - 1:
            word["scene_end_ms"] = total_ms

    props = {
        "title": plan.get("title", "Video"),
        "voice": voice,
        "fps": 30,
        "width": 1080,
        "height": 1920,
        "audioDuration": round(total_duration, 6),
        "themeId": plan.get("theme_id", "brand_lime"),
        "variation": plan.get("variation", ""),
        "scenes": scenes_out,
        "wordTimestamps": words,
        "sources": plan.get("sources") or [],
    }
    write_json(PUBLIC / "word_timestamps.json", words)
    write_json(PUBLIC / "job_props.json", props)
    write_json(WORK / "timeline.json", props)
    print(f"Selesai: {len(scenes_out)} scene, {len(words)} kata, {total_duration:.3f}s")
    return props


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--job", required=True, help="Folder job")
    ap.add_argument("--voice")
    ap.add_argument("--rate")
    args = ap.parse_args()
    job = Path(args.job)
    if not job.is_absolute():
        job = ROOT / job
    plan_path = job / "director_plan.json"
    if not plan_path.exists():
        raise SystemExit(f"Director plan tidak ditemukan: {plan_path}")
    plan = json.loads(plan_path.read_text(encoding="utf-8"))
    asyncio.run(generate(plan, args.voice, args.rate))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
