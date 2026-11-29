#!/usr/bin/env python3
"""Buat voice.mp3 + captions.json + video.json untuk template remotion-shorts-id.

Dijalankan di runner GitHub Actions, BUKAN di Homeserver.

Input : jobs/<job>/shorts_id.json
        - pendingannya: {"id": "nama-video", "tts": true, "voice": "id-ID-ArdiNeural",
                         "gap_seconds": 0.25, "video": { ...video spec... }}
        - atauLetakkan video spec langsung sebagai isi file, dengan "id" di dalamnya.
        - mode rekaman: {"id": "...", "tts": false}, dan sertakan voice.mp3
          (+ captions.json opsional) di folder job yang sama.

Output: skills/remotion-shorts-id/public/videos/<id>/video.json
        skills/remotion-shorts-id/public/videos/<id>/voice.mp3
        skills/remotion-shorts-id/public/videos/<id>/captions.json
        work/shorts-id/<id>/  (salinan untuk artifact debug)
"""

import argparse
import asyncio
import json
import re
import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PROJECT = ROOT / "skills" / "remotion-shorts-id"
WORK = ROOT / "work" / "shorts-id"
TICKS_PER_MS = 10_000
SAFE_ID = re.compile(r"^[a-z0-9][a-z0-9_-]{0,63}$")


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


async def synthesize_scene(index, scene, voice):
    import edge_tts

    text = (scene.get("speech") or scene.get("narration") or "").strip()
    if not text:
        raise ValueError(f"Scene {index + 1} tidak punya narration/speech")

    scene_path = WORK / f"scene_{index + 1:02d}.mp3"
    boundaries = []
    communicate = edge_tts.Communicate(text, voice, boundary="WordBoundary")

    with scene_path.open("wb") as audio_file:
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

    duration = probe_duration(scene_path)
    print(f"  scene {index + 1}: {duration:.3f}s · {len(boundaries)} kata · {text}")
    return scene_path, duration, boundaries


def combine_audio(paths, starts, out_path):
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
            str(out_path),
        ]
    )


def to_captions(words):
    """Ubah WordBoundary edge-tts jadi format @remotion/captions yang dipakai remotion-shorts-id."""
    captions = []
    for index, word in enumerate(words):
        text = word["text"]
        # Whisper di repo asal menyertakan spasi di depan kata setelah kata pertama.
        if index and text and not text[0].isspace():
            text = " " + text
        captions.append(
            {
                "text": text,
                "startMs": word["start_ms"],
                "endMs": word["end_ms"],
                "timestampMs": (word["start_ms"] + word["end_ms"]) // 2,
                "confidence": 0.99,
            }
        )
    return captions


def copy_recorded_audio(job_dir, target_dir, video_spec):
    source = None
    for name in ("voice.mp3", "audio.mp3", "voice.wav", "audio.wav"):
        candidate = job_dir / name
        if candidate.exists():
            source = candidate
            break
    if source is None:
        raise SystemExit(
            "tts=false tapi voice.mp3/audio.mp3 tidak ditemukan di folder job"
        )

    ext = source.suffix.lower()
    voice_target = target_dir / f"voice{ext}"
    shutil.copy2(source, voice_target)
    video_spec["voice"] = voice_target.name

    captions_src = job_dir / "captions.json"
    if captions_src.exists():
        shutil.copy2(captions_src, target_dir / "captions.json")

    duration = probe_duration(voice_target)
    print(f"Audio rekaman disalin: {voice_target.name} ({duration:.3f}s)")
    return voice_target, duration


async def generate(marker, job_dir, voice_override):
    video_id = str(marker.get("id") or job_dir.name).strip().lower()
    if not SAFE_ID.match(video_id):
        raise SystemExit(f"id tidak valid: {video_id!r} (pakai a-z0-9-_)")

    video = marker.get("video")
    if video is None:
        spec_path = job_dir / "video.json"
        if not spec_path.exists():
            raise SystemExit("shorts_id.json tidak punya 'video' dan video.json tidak ada")
        video = json.loads(spec_path.read_text(encoding="utf-8"))

    scenes = video.get("scenes") or []
    if not scenes:
        raise SystemExit("video spec tidak punya scenes")

    video["$schema"] = "../../../video.schema.json"
    video.setdefault("title", video_id.replace("-", " ").title())

    voice = voice_override or marker.get("voice") or "id-ID-ArdiNeural"
    gap = float(marker.get("gap_seconds", 0.25))
    use_tts = bool(marker.get("tts", True))

    target = PROJECT / "public" / "videos" / video_id
    debug = WORK / video_id
    target.mkdir(parents=True, exist_ok=True)
    debug.mkdir(parents=True, exist_ok=True)

    if use_tts:
        paths, starts, words = [], [], []
        cursor = 0.0
        for index, scene in enumerate(scenes):
            scene_path, duration, boundaries = await synthesize_scene(index, scene, voice)
            start = cursor
            for word in boundaries:
                words.append(
                    {
                        "text": word["text"],
                        "start_ms": round(start * 1000) + word["start_ms"],
                        "end_ms": round(start * 1000) + word["end_ms"],
                        "scene_index": index,
                    }
                )
            paths.append(scene_path)
            starts.append(start)
            cursor = start + duration + (gap if index < len(scenes) - 1 else 0.0)

        audio_path = target / "voice.mp3"
        combine_audio(paths, starts, audio_path)
        captions = to_captions(words)
        write_json(target / "captions.json", captions)
        write_json(debug / "word_timestamps.json", words)
        total_duration = probe_duration(audio_path)
        video["voice"] = audio_path.name
        print(f"TTS selesai: {len(words)} kata, voice.mp3 {total_duration:.3f}s, gap {gap:.2f}s")
    else:
        audio_path, total_duration = copy_recorded_audio(job_dir, target, video)
        words = []
        captions = []

    write_json(target / "video.json", video)
    for name in ("video.json", audio_path.name, "captions.json"):
        src = target / name
        if src.exists():
            shutil.copy2(src, debug / name)

    timeline = {
        "id": video_id,
        "voice": voice,
        "tts": use_tts,
        "audioDuration": round(total_duration, 6),
        "words": words,
        "scenes": len(scenes),
    }
    write_json(debug / "timeline.json", timeline)
    if use_tts:
        write_json(debug / "captions.json", captions)
    (debug / "id.txt").write_text(video_id + "\n", encoding="utf-8")
    print(f"Siap: {target} · id={video_id}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--job", required=True, help="Path ke shorts_id.json")
    parser.add_argument("--voice", help="Override voice edge-tts")
    args = parser.parse_args()

    job_path = Path(args.job)
    if not job_path.is_absolute():
        job_path = ROOT / job_path
    if not job_path.exists():
        raise SystemExit(f"File tidak ditemukan: {job_path}")

    marker = json.loads(job_path.read_text(encoding="utf-8"))
    print(f"Job: {job_path}")
    print(f"Voice: {args.voice or marker.get('voice') or 'id-ID-ArdiNeural'}")

    try:
        asyncio.run(generate(marker, job_path.parent, args.voice))
    except ImportError as exc:
        raise SystemExit("edge-tts belum terpasang. Jalankan: pip install edge-tts") from exc


if __name__ == "__main__":
    main()
