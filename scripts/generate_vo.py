#!/usr/bin/env python3
"""Buat VO per scene dari scenes.json, ukur durasinya, lalu susun track VO sinkron.

Dijalankan di runner GitHub Actions (bukan homeserver).
Output:
  --config-out   scenes.json turunan: dur = durasi VO + padding, sub = teks VO
  --out-dir/vo_track.wav  track VO tunggal dengan adelay sesuai timestamp scene
  --out-dir/timeline.json  rincian durasi & timestamp untuk audit
"""
from __future__ import annotations

import argparse
import asyncio
import json
import shutil
import subprocess
from pathlib import Path


def probe_duration(path: Path) -> float:
    for entries in ("format=duration", "stream=duration"):
        proc = subprocess.run(
            ["ffprobe", "-v", "error", "-show_entries", entries,
             "-of", "default=noprint_wrappers=1:nokey=1", str(path)],
            text=True, capture_output=True,
        )
        if proc.returncode == 0:
            for line in proc.stdout.splitlines():
                value = line.strip()
                if value and value != "N/A":
                    try:
                        return float(value)
                    except ValueError:
                        continue
    raise RuntimeError(f"Tidak bisa mengukur durasi audio: {path}")


def synthesize(text: str, voice: str, out: Path) -> None:
    out.parent.mkdir(parents=True, exist_ok=True)
    err = "edge-tts tidak ada di PATH"
    if shutil.which("edge-tts"):
        proc = subprocess.run(
            ["edge-tts", "--voice", voice, "--text", text, "--write-media", str(out)],
            text=True, capture_output=True,
        )
        if proc.returncode == 0 and out.exists() and out.stat().st_size > 0:
            return
        err = proc.stderr.strip() or f"edge-tts exit {proc.returncode}"
    # Fallback ke API Python bila CLI berubah/err.
    try:
        import edge_tts
    except ImportError as exc:
        raise RuntimeError(f"Gagal membuat TTS ({err}); pip install edge-tts: {exc}") from exc
    asyncio.run(edge_tts.Communicate(text, voice).save(str(out)))
    if not out.exists() or out.stat().st_size == 0:
        raise RuntimeError("TTS menghasilkan file kosong")


def derive_highlight(scene: dict, vo_text: str) -> list[str]:
    tokens = vo_text.split()
    wanted = scene.get("hl") or []
    kept = [word for word in wanted if word in tokens]
    return kept or sorted(tokens, key=len, reverse=True)[:2]


def build_track(items: list[dict], total: float, out: Path) -> None:
    cmd = ["ffmpeg", "-y", "-hide_banner", "-loglevel", "error"]
    for item in items:
        cmd += ["-i", str(item["vo_file"])]
    parts = []
    for i, item in enumerate(items):
        delay_ms = int(round(item["vo_start"] * 1000))
        parts.append(
            f"[{i}:a]aformat=sample_rates=48000:channel_layouts=stereo,"
            f"adelay={delay_ms}|{delay_ms}[v{i}]"
        )
    merged = "".join(f"[v{i}]" for i in range(len(items)))
    parts.append(
        f"{merged}amix=inputs={len(items)}:duration=longest:normalize=0,"
        f"apad,atrim=duration={total:.3f},asetpts=PTS-STARTPTS[out]"
    )
    cmd += ["-filter_complex", ";".join(parts), "-map", "[out]", "-c:a", "pcm_s16le", str(out)]
    subprocess.run(cmd, check=True)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--scenes", required=True, help="scenes.json sumber")
    ap.add_argument("--config-out", required=True, help="scenes.json turunan untuk renderer")
    ap.add_argument("--out-dir", required=True, help="folder work/vo")
    ap.add_argument("--voice", default="id-ID-ArdiNeural")
    ap.add_argument("--pad", type=float, default=0.85, help="tambahan durasi scene setelah VO")
    ap.add_argument("--lead", type=float, default=0.35, help="jeda sebelum VO mulai (detik)")
    args = ap.parse_args()

    src = Path(args.scenes)
    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    scenes = json.loads(src.read_text(encoding="utf-8"))["scenes"]
    if not scenes:
        raise SystemExit("scenes.json tidak punya scene")

    new_scenes, items, cursor = [], [], 0.0
    for index, scene in enumerate(scenes):
        text = (scene.get("vo") or scene.get("sub") or "").strip()
        if not text:
            raise SystemExit(f"Scene {index + 1} tidak punya teks 'vo' atau 'sub'")
        words = len(text.split())
        if words > 8:
            print(f"PERINGATAN scene {index + 1}: {words} kata (disarankan 6-8)")

        vo_file = out_dir / f"vo_{index + 1:02d}.mp3"
        synthesize(text, args.voice, vo_file)
        vo_duration = probe_duration(vo_file)
        duration = round(max(float(scene["dur"]), vo_duration + args.pad), 3)

        updated = dict(scene)
        updated["dur"] = duration
        updated["sub"] = text
        updated["hl"] = derive_highlight(scene, text)
        new_scenes.append(updated)

        items.append({
            "index": index + 1,
            "start": round(cursor, 3),
            "dur": duration,
            "vo_start": round(cursor + args.lead, 3),
            "vo_duration": round(vo_duration, 3),
            "vo_file": vo_file,
            "text": text,
            "words": words,
        })
        print(f"VO {index + 1:02d}: {vo_duration:.2f}s | scene {duration:.2f}s | {text}")
        cursor += duration

    total = round(cursor, 3)
    config_out = Path(args.config_out)
    config_out.parent.mkdir(parents=True, exist_ok=True)
    config_out.write_text(
        json.dumps({"scenes": new_scenes}, ensure_ascii=False, indent=2), encoding="utf-8"
    )

    track = out_dir / "vo_track.wav"
    build_track(items, total, track)
    timeline = {
        "voice": args.voice,
        "pad": args.pad,
        "lead": args.lead,
        "total_duration": total,
        "scenes": [{k: v for k, v in item.items() if k != "vo_file"} for item in items],
    }
    (out_dir / "timeline.json").write_text(
        json.dumps(timeline, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    print(f"VO selesai: {len(items)} scene, total {total:.2f}s -> {track}")


if __name__ == "__main__":
    main()
