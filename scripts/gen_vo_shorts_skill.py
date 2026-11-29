#!/usr/bin/env python3
"""Buat voiceover bahasa Indonesia + durasi scene untuk shorts_skill.json.

Dijalankan di runner GitHub Actions, BUKAN di Homeserver.

Input : jobs/<job>/shorts_skill.json
        - opsional top-level "voice": id-ID-ArdiNeural / id-ID-GadisNeural
        - opsional top-level "gap_seconds"
        - opsional field "vo" per scene (naskah narasi bersih)

Output: work/shorts-skill/<job>/shorts_skill.vo.json  (job JSON + seconds per scene)
        work/shorts-skill/<job>/vo_XX.mp3              (VO per scene)
        work/shorts-skill/<job>/voice_track.wav        (track final untuk stitch.sh)
        work/shorts-skill/<job>/timeline.json
        work/shorts-skill/<job>/word_timestamps.json
"""

import argparse
import asyncio
import copy
import json
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WORK = ROOT / "work" / "shorts-skill"
TICKS_PER_MS = 10_000
LEAD = 0.25
PAD = 0.35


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
    path.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def scene_text(scene):
    """Ambil naskah VO. Field 'vo' selalu menang bila ada."""
    explicit = str(scene.get("vo") or "").strip()
    if explicit:
        return explicit

    kind = str(scene.get("type") or "").lower()
    if kind == "hook":
        parts = [scene.get("big"), scene.get("text")]
    elif kind == "text":
        parts = [scene.get("text")]
    elif kind == "stat":
        parts = [scene.get("prefix"), scene.get("value"), scene.get("suffix"), scene.get("label")]
    elif kind == "item":
        parts = [scene.get("title"), scene.get("text")]
    elif kind == "quote":
        parts = [scene.get("text"), scene.get("author")]
    elif kind == "end":
        parts = [scene.get("text"), scene.get("sub")]
    else:
        parts = [scene.get("text")]

    return " ".join(str(p).strip() for p in parts if p).strip()


async def synthesize(text, voice, path):
    import edge_tts

    boundaries = []
    communicate = edge_tts.Communicate(text, voice, boundary="WordBoundary")
    with path.open("wb") as audio_file:
        async for chunk in communicate.stream():
            if chunk["type"] == "audio":
                audio_file.write(chunk["data"])
            elif chunk["type"] == "WordBoundary":
                start_ms = int(chunk["offset"]) // TICKS_PER_MS
                duration_ms = int(chunk["duration"]) // TICKS_PER_MS
                boundaries.append(
                    {
                        "text": chunk["text"],
                        "start_ms": start_ms,
                        "end_ms": start_ms + duration_ms,
                    }
                )
    return probe_duration(path), boundaries


def combine_audio(paths, starts, total_duration, out_path):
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
        + f"amix=inputs={len(paths)}:duration=longest:normalize=0,"
        + f"apad,atrim=duration={total_duration:.3f},alimiter=limit=0.95[vo]"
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
            "-ar",
            "48000",
            "-ac",
            "2",
            "-c:a",
            "pcm_s16le",
            str(out_path),
        ]
    )


async def generate(job_path, voice_override):
    data = json.loads(job_path.read_text(encoding="utf-8"))
    job_name = job_path.parent.name
    scenes = data.get("scenes") or []
    if not scenes:
        raise SystemExit("shorts_skill.json tidak punya scenes")

    voice = voice_override or data.get("voice") or "id-ID-ArdiNeural"
    if voice not in ("id-ID-ArdiNeural", "id-ID-GadisNeural"):
        raise SystemExit(f"voice tidak didukung: {voice}")
    gap = float(data.get("gap_seconds", 0.15))

    out_dir = WORK / job_name
    out_dir.mkdir(parents=True, exist_ok=True)

    derived = copy.deepcopy(data)
    derived["voice"] = voice

    paths, starts, words, timeline_scenes = [], [], [], []
    cursor = 0.0

    for index, scene in enumerate(scenes):
        text = scene_text(scene)
        if not text:
            raise SystemExit(f"Scene {index + 1} tidak punya teks/vo untuk narasi")

        scene_path = out_dir / f"vo_{index + 1:02d}.mp3"
        duration, boundaries = await synthesize(text, voice, scene_path)
        voice_start = cursor + LEAD
        extra_gap = gap if index < len(scenes) - 1 else 0.0
        seconds = round(duration + LEAD + PAD + extra_gap, 3)
        seconds = max(seconds, 0.5)

        derived["scenes"][index]["vo"] = text
        derived["scenes"][index]["seconds"] = seconds

        paths.append(scene_path)
        starts.append(voice_start)
        for word in boundaries:
            words.append(
                {
                    "text": word["text"],
                    "start_ms": round(voice_start * 1000) + word["start_ms"],
                    "end_ms": round(voice_start * 1000) + word["end_ms"],
                    "scene_index": index,
                }
            )
        timeline_scenes.append(
            {
                "index": index,
                "text": text,
                "voice_duration": round(duration, 3),
                "scene_start": round(cursor, 3),
                "voice_start": round(voice_start, 3),
                "scene_seconds": seconds,
                "scene_end": round(cursor + seconds, 3),
            }
        )
        print(f"  scene {index + 1}: VO {duration:.3f}s · scene {seconds:.3f}s · {text}")
        cursor += seconds

    total_duration = round(cursor, 3)
    voice_track = out_dir / "voice_track.wav"
    combine_audio(paths, starts, total_duration, voice_track)
    actual_duration = probe_duration(voice_track)

    write_json(out_dir / "shorts_skill.vo.json", derived)
    write_json(
        out_dir / "timeline.json",
        {
            "job": job_name,
            "voice": voice,
            "gap_seconds": gap,
            "lead": LEAD,
            "pad": PAD,
            "audioDuration": actual_duration,
            "plannedDuration": total_duration,
            "scenes": timeline_scenes,
            "words": words,
        },
    )
    write_json(out_dir / "word_timestamps.json", words)

    print(
        f"VO selesai: {len(scenes)} scene · {len(words)} kata · "
        f"voice_track.wav {actual_duration:.3f}s · voice={voice}"
    )
    print(f"Props ternurnal: {out_dir / 'shorts_skill.vo.json'}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--job", required=True, help="Path ke shorts_skill.json")
    parser.add_argument("--voice", help="Override voice edge-tts")
    args = parser.parse_args()

    job_path = Path(args.job)
    if not job_path.is_absolute():
        job_path = ROOT / job_path
    if not job_path.exists():
        raise SystemExit(f"File tidak ditemukan: {job_path}")

    print(f"Job: {job_path}")
    try:
        asyncio.run(generate(job_path, args.voice))
    except ImportError as exc:
        raise SystemExit("edge-tts belum terpasang. Jalankan: pip install edge-tts") from exc


if __name__ == "__main__":
    main()
