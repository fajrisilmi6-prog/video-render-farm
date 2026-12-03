#!/usr/bin/env python3
"""Buat VO Bahasa Indonesia + timing untuk remotion-three-engine.

Dijalankan DI RUNNER GitHub Actions, bukan di Homeserver.

Input : jobs/<job>/narration.json
        {
          "voice": "id-ID-ArdiNeural",
          "gap_seconds": 0.25,
          "rate": "+20%",
          "segments": [
            {"id": "hook", "text": "Kalimat narasi pendek."},
            {"id": "shape", "text": "Kalimat berikutnya."}
          ]
        }

Output: skills/remotion-three-engine/public/vo.mp3
        skills/remotion-three-engine/public/word_timestamps.json
        skills/remotion-three-engine/public/scene_timings.json
        skills/remotion-three-engine/public/audio_duration.json
        work/three-vo/<job>/  (debug: MP3 per segmen + timeline)
"""

import argparse
import asyncio
import json
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "skills" / "remotion-three-engine" / "public"
DEBUG = ROOT / "work" / "three-vo"

FPS = 30
TICKS_PER_MS = 10_000
LEAD = 0.25
PAD = 0.35
ENGINE_TAIL = 0.5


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


async def synthesize(text, voice, path, rate=None):
    import edge_tts

    last_error = None
    for attempt in range(1, 5):
        words = []
        try:
            kwargs = {"boundary": "WordBoundary"}
            if rate:
                kwargs["rate"] = str(rate)
            communicate = edge_tts.Communicate(text, voice, **kwargs)
            with path.open("wb") as handle:
                async for chunk in communicate.stream():
                    if chunk["type"] == "audio":
                        handle.write(chunk["data"])
                    elif chunk["type"] == "WordBoundary":
                        start_ms = int(chunk["offset"]) // TICKS_PER_MS
                        duration_ms = int(chunk["duration"]) // TICKS_PER_MS
                        words.append(
                            {
                                "text": chunk["text"],
                                "start_ms": start_ms,
                                "end_ms": start_ms + duration_ms,
                            }
                        )
            return probe_duration(path), words
        except Exception as exc:  # edge-tts/network flakiness
            last_error = exc
            print(
                f"  edge-tts attempt {attempt}/4 gagal "
                f"({exc.__class__.__name__}): {exc}"
            )
            if attempt < 4:
                await asyncio.sleep(1.5 * attempt)

    raise last_error


def combine_audio(paths, starts, total_duration, wav_path, mp3_path):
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
            str(wav_path),
        ]
    )
    run(
        [
            "ffmpeg",
            "-y",
            "-hide_banner",
            "-loglevel",
            "error",
            "-i",
            str(wav_path),
            "-c:a",
            "libmp3lame",
            "-b:a",
            "192k",
            str(mp3_path),
        ]
    )


async def generate(job_dir, voice_override):
    config_path = job_dir / "narration.json"
    if not config_path.exists():
        raise SystemExit(f"Tidak ditemukan: {config_path}")
    config = json.loads(config_path.read_text(encoding="utf-8"))
    segments = config.get("segments") or []
    if not segments:
        raise SystemExit("narration.json tidak punya segments")

    voice = voice_override or config.get("voice") or "id-ID-ArdiNeural"
    if voice not in ("id-ID-ArdiNeural", "id-ID-GadisNeural"):
        raise SystemExit(f"voice tidak didukung: {voice}")
    gap = float(config.get("gap_seconds", 0.25))
    # Opsional: percepat/lambatkan VO (mis. "+20%") agar naskah 135-155 kata
    # tetap muat di 55-65 detik. Default None = perilaku lama (tidak berubah).
    rate = config.get("rate") or None
    if rate:
        rate = str(rate).strip()
        if not rate.endswith("%"):
            raise SystemExit(f"rate harus format persen, mis. +20% (dapat: {rate})")

    job_name = job_dir.name
    debug_dir = DEBUG / job_name
    debug_dir.mkdir(parents=True, exist_ok=True)
    PUBLIC.mkdir(parents=True, exist_ok=True)

    paths, starts, all_words, scene_rows, timeline = [], [], [], [], []
    cursor = 0.0

    for index, segment in enumerate(segments):
        segment_id = str(segment.get("id") or f"scene-{index + 1}")
        text = str(segment.get("text") or "").strip()
        if not text:
            raise SystemExit(f"Segment {index + 1} ({segment_id}) tidak punya text")

        mp3_path = debug_dir / f"vo_{index + 1:02d}.mp3"
        duration, local_words = await synthesize(text, voice, mp3_path, rate)

        voice_start = cursor + LEAD
        tail = gap if index < len(segments) - 1 else ENGINE_TAIL
        seconds = round(duration + LEAD + PAD + tail, 3)
        scene_end = cursor + seconds

        paths.append(mp3_path)
        starts.append(voice_start)
        for word in local_words:
            all_words.append(
                {
                    "text": word["text"],
                    "start_ms": round(voice_start * 1000) + word["start_ms"],
                    "end_ms": round(voice_start * 1000) + word["end_ms"],
                    "scene_id": segment_id,
                }
            )
        scene_rows.append(
            {
                "id": segment_id,
                "start_frame": round(cursor * FPS),
                "end_frame": round(scene_end * FPS),
                "duration_frames": round(seconds * FPS),
            }
        )
        timeline.append(
            {
                "id": segment_id,
                "text": text,
                "voice_duration": round(duration, 3),
                "voice_start": round(voice_start, 3),
                "scene_start": round(cursor, 3),
                "scene_end": round(scene_end, 3),
            }
        )
        print(f"  {segment_id}: VO {duration:.3f}s · scene {seconds:.3f}s · {text}")
        cursor = scene_end

    total_duration = round(cursor, 3)
    wav_path = debug_dir / "voice_track.wav"
    mp3_out = PUBLIC / "vo.mp3"

    combine_audio(paths, starts, total_duration, wav_path, mp3_out)

    # Optional: mix BGM dari job (mis. lagu.mp3 / audio.mp3).
    # Supaya output akhir punya musik, bukan cuma VO.
    bgm_candidates = ["audio.mp3", "lagu.mp3", "song.mp3", "musik.mp3"]
    bgm_path = None
    for cand in bgm_candidates:
        p = job_dir / cand
        try:
            if p.exists() and p.stat().st_size > 1024:
                bgm_path = p
                break
        except Exception:
            pass

    if bgm_path is not None:
        BGM_LEVEL = 0.12
        print(f"  mix BGM: {bgm_path.name} (level={BGM_LEVEL})")
        # VO dulu sebagai input pertama supaya 'duration=first'.
        run(
            [
                "ffmpeg",
                "-y",
                "-hide_banner",
                "-loglevel",
                "error",
                "-i",
                str(mp3_out),
                "-i",
                str(bgm_path),
                "-filter_complex",
                f"[1:a]volume={BGM_LEVEL}[bgm];[0:a]volume=1.0[vo];[bgm][vo]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.95[a]",
                "-map",
                "[a]",
                "-ar",
                "48000",
                "-ac",
                "2",
                "-c:a",
                "pcm_s16le",
                str(wav_path),
            ]
        )
        # re-encode ke mp3 final
        run(
            [
                "ffmpeg",
                "-y",
                "-hide_banner",
                "-loglevel",
                "error",
                "-i",
                str(wav_path),
                "-c:a",
                "libmp3lame",
                "-b:a",
                "192k",
                str(mp3_out),
            ]
        )

    actual_duration = probe_duration(mp3_out)

    # calculateMetadata menambah 0.5s padding; scene terakhir harus menutupnya.
    last_frame = math_ceil((actual_duration + ENGINE_TAIL) * FPS)
    if scene_rows:
        scene_rows[-1]["end_frame"] = last_frame
        scene_rows[-1]["duration_frames"] = max(
            1,
            last_frame - scene_rows[-1]["start_frame"],
        )

    write_json(PUBLIC / "word_timestamps.json", all_words)
    write_json(PUBLIC / "scene_timings.json", scene_rows)
    # Mode TTS selalu menyalakan caption; reset bila sebelumnya mode tanpa TTS.
    write_json(
        PUBLIC / "render_mode.json",
        {"mode": "tts", "captions": True, "audio": "vo.mp3"},
    )
    write_json(PUBLIC / "audio_duration.json", {"duration": round(actual_duration, 3)})
    write_json(
        debug_dir / "timeline.json",
        {
            "job": job_name,
            "voice": voice,
            "gap_seconds": gap,
            "rate": rate,
            "lead": LEAD,
            "pad": PAD,
            "engine_tail": ENGINE_TAIL,
            "fps": FPS,
            "audioDuration": actual_duration,
            "durationFrames": last_frame,
            "segments": timeline,
            "words": all_words,
        },
    )

    print(
        f"VO selesai: {len(segments)} segmen · {len(all_words)} kata · "
        f"vo.mp3 {actual_duration:.3f}s · {last_frame} frame · voice={voice}"
        f" · rate={rate or 'default'}"
    )


def math_ceil(value):
    import math

    return int(math.ceil(value))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("job_dir", help="Folder job, mis. jobs/test-three-dynamic")
    parser.add_argument("--voice", help="Override voice edge-tts")
    args = parser.parse_args()

    job_dir = Path(args.job_dir)
    if not job_dir.is_absolute():
        job_dir = ROOT / job_dir
    if not job_dir.exists():
        raise SystemExit(f"Folder job tidak ditemukan: {job_dir}")

    print(f"Job: {job_dir}")
    try:
        asyncio.run(generate(job_dir, args.voice))
    except ImportError as exc:
        raise SystemExit("edge-tts belum terpasang. Jalankan: pip install edge-tts") from exc


if __name__ == "__main__":
    main()
