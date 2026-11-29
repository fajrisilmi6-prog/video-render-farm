#!/usr/bin/env python3
"""Audio-first VO generator untuk job cartoon-3d-short.

Dijalankan DI RUNNER GitHub Actions (bukan Homeserver).

Input : jobs/<job>/cartoon_job.json
        {"voice":"id-ID-ArdiNeural","gap_seconds":0.25,
         "segments":[{"id":"hook","text":"...","character":"kid"}]}
Output: skills/cartoon-3d-short/public/voice.wav
        skills/cartoon-3d-short/public/words.json       (WordBoundary -> start_ms/end_ms)
        skills/cartoon-3d-short/public/scene_timings.json
        skills/cartoon-3d-short/public/cartoon_job.json
        skills/cartoon-3d-short/src/duration.json
        work/cartoon-vo/<job>/  (debug MP3 per segmen + timeline.json)
"""

import argparse
import asyncio
import json
import math
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "skills" / "cartoon-3d-short" / "public"
SRC = ROOT / "skills" / "cartoon-3d-short" / "src"
DEBUG = ROOT / "work" / "cartoon-vo"

FPS = 30
TICKS_PER_MS = 10_000
LEAD = 0.20
PAD = 0.30
TAIL = 0.50
VOICES = ("id-ID-ArdiNeural", "id-ID-GadisNeural")


def run(cmd, capture=False):
    return subprocess.run(
        cmd,
        check=True,
        stdout=subprocess.PIPE if capture else subprocess.DEVNULL,
        stderr=subprocess.PIPE,
    )


def probe_duration(path):
    result = run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration",
         "-of", "default=nw=1:nk=1", str(path)],
        capture=True,
    )
    return float(result.stdout.decode("utf-8").strip())


def write_json(path, payload):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


async def synthesize(text, voice, path):
    import edge_tts

    last_error = None
    for attempt in range(1, 5):
        words = []
        try:
            communicate = edge_tts.Communicate(text, voice, boundary="WordBoundary")
            with path.open("wb") as handle:
                async for chunk in communicate.stream():
                    if chunk["type"] == "audio":
                        handle.write(chunk["data"])
                    elif chunk["type"] == "WordBoundary":
                        start_ms = int(chunk["offset"]) // TICKS_PER_MS
                        duration_ms = int(chunk["duration"]) // TICKS_PER_MS
                        words.append({
                            "text": chunk["text"],
                            "start_ms": start_ms,
                            "end_ms": start_ms + duration_ms,
                        })
            return probe_duration(path), words
        except Exception as exc:
            last_error = exc
            print(f"  edge-tts attempt {attempt}/4 gagal ({exc.__class__.__name__}): {exc}")
            if attempt < 4:
                await asyncio.sleep(1.5 * attempt)
    raise last_error


def combine_audio(paths, starts, total_duration, wav_path):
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
    run([
        "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
        *inputs,
        "-filter_complex", ";".join(filters),
        "-map", "[vo]",
        "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le", str(wav_path),
    ])


async def generate(job_dir, voice_override):
    config_path = job_dir / "cartoon_job.json"
    if not config_path.exists():
        raise SystemExit(f"Tidak ditemukan: {config_path}")
    config = json.loads(config_path.read_text(encoding="utf-8"))
    segments = config.get("segments") or []
    if not segments:
        raise SystemExit("cartoon_job.json tidak punya segments")

    voice = voice_override or config.get("voice") or "id-ID-ArdiNeural"
    if voice not in VOICES:
        raise SystemExit(f"voice tidak didukung: {voice}")
    gap = float(config.get("gap_seconds", 0.25))

    debug_dir = DEBUG / job_dir.name
    debug_dir.mkdir(parents=True, exist_ok=True)
    PUBLIC.mkdir(parents=True, exist_ok=True)
    SRC.mkdir(parents=True, exist_ok=True)

    paths, starts, words, scene_rows, timeline = [], [], [], [], []
    cursor = 0.0

    for index, segment in enumerate(segments):
        segment_id = str(segment.get("id") or f"scene-{index + 1}")
        text = str(segment.get("text") or "").strip()
        if not text:
            raise SystemExit(f"Segment {index + 1} ({segment_id}) tidak punya text")

        mp3_path = debug_dir / f"vo_{index + 1:02d}.mp3"
        duration, local_words = await synthesize(text, voice, mp3_path)
        voice_start = cursor + LEAD
        tail = gap if index < len(segments) - 1 else TAIL
        seconds = round(duration + LEAD + PAD + tail, 3)
        scene_end = cursor + seconds

        paths.append(mp3_path)
        starts.append(voice_start)
        for word in local_words:
            words.append({
                "text": word["text"],
                "start_ms": round(voice_start * 1000) + word["start_ms"],
                "end_ms": round(voice_start * 1000) + word["end_ms"],
                "scene_id": segment_id,
            })
        scene_rows.append({
            "id": segment_id,
            "start_frame": round(cursor * FPS),
            "end_frame": round(scene_end * FPS),
            "duration_frames": round(seconds * FPS),
        })
        timeline.append({
            "id": segment_id, "text": text,
            "voice_duration": round(duration, 3),
            "voice_start": round(voice_start, 3),
            "scene_start": round(cursor, 3),
            "scene_end": round(scene_end, 3),
        })
        print(f"  {segment_id}: VO {duration:.3f}s · scene {seconds:.3f}s · {text}")
        cursor = scene_end

    total_duration = round(cursor, 3)
    voice_wav = PUBLIC / "voice.wav"
    combine_audio(paths, starts, total_duration, voice_wav)
    actual_duration = probe_duration(voice_wav)
    duration_frames = math.ceil((actual_duration + 0.5) * FPS)
    if scene_rows:
        scene_rows[-1]["end_frame"] = duration_frames
        scene_rows[-1]["duration_frames"] = max(1, duration_frames - scene_rows[-1]["start_frame"])

    write_json(PUBLIC / "words.json", words)
    write_json(PUBLIC / "word_timestamps.json", words)
    write_json(PUBLIC / "scene_timings.json", scene_rows)
    write_json(PUBLIC / "audio_duration.json", {"duration": round(actual_duration, 3)})
    write_json(PUBLIC / "cartoon_job.json", config)
    write_json(SRC / "duration.json", {"durationInFrames": duration_frames})
    write_json(debug_dir / "timeline.json", {
        "job": job_dir.name, "voice": voice, "gap_seconds": gap,
        "lead": LEAD, "pad": PAD, "tail": TAIL, "fps": FPS,
        "audioDuration": round(actual_duration, 3),
        "duration_frames": duration_frames,
        "segments": timeline,
    })
    print(f"OK: {voice_wav} · {len(words)} kata · {duration_frames} frame")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("job_dir", type=Path)
    parser.add_argument("--voice", default=None)
    args = parser.parse_args()
    asyncio.run(generate(args.job_dir.resolve(), args.voice))


if __name__ == "__main__":
    main()
