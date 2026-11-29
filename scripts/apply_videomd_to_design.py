#!/usr/bin/env python3
"""Ambil ringkasan VIDEO.md (rea-video) dan patch aman blok REA-VIDEO-PATCH di DESIGN.md.

Hanya mengganti teks di antara:
  <!-- REA-VIDEO-PATCH:START -->
  <!-- REA-VIDEO-PATCH:END -->
Bagian DESIGN.md lain dibiarkan apa adanya. Dijalankan di runner GitHub Actions.
"""

import argparse
import json
import re
import statistics
from datetime import datetime, timezone
from pathlib import Path

START = "<!-- REA-VIDEO-PATCH:START -->"
END = "<!-- REA-VIDEO-PATCH:END -->"

DEFAULTS = {
    "source_video": "-",
    "source_sha256": "-",
    "analyzed_at": "-",
    "pacing_cut_per_min": 24,
    "avg_shot_seconds": 2.5,
    "shot_length_range_seconds": "1.4-4.0",
    "subtitle_style": "kata per kata, kata aktif kuning #ffd84d, maks 7 kata, font bold tanpa watermark",
    "color_scale": "day cerah: sky #8fc9f2, ground #93c96f, aksen #ffd84d; golden opsional #ffc47c/#8a6f8a",
    "hook_audio_pattern": "0-2s hook visual + VO langsung, jeda 0.25s antar scene, BGM -16 dB, SFX -20 dB",
}


def read(path):
    return path.read_text(encoding="utf-8", errors="replace") if path.exists() else ""


def clean(text, limit=220):
    text = re.sub(r"\s+", " ", (text or "").strip())
    text = text.replace("|", "/").replace("`", "")
    return text[:limit] + ("…" if len(text) > limit else "")


def quote(value):
    return json.dumps(str(value), ensure_ascii=False)


def first_lines(text, keywords, limit=3, width=200):
    picked = []
    for line in text.splitlines():
        low = line.lower()
        if any(k.lower() in low for k in keywords) and len(line.strip()) > 8:
            if line.strip().startswith("|"):
                continue
            picked.append(clean(line.lstrip("# -*"), width))
            if len(picked) >= limit:
                break
    return " · ".join(picked) if picked else "-"


def parse(out_dir):
    video_md = read(out_dir / "VIDEO.md")
    rhythm = read(out_dir / "video" / "rhythm.md")
    packaging = read(out_dir / "video" / "packaging.md")
    sound = read(out_dir / "video" / "sound.md")
    look = read(out_dir / "video" / "look.md")

    values = dict(DEFAULTS)
    values["evidence"] = {
        "pacing": "default internal — belum ada referensi",
        "subtitle": "default internal — belum ada referensi",
        "audio": "default internal — belum ada referensi",
        "color": "default internal — belum ada referensi",
    }
    sha = re.search(r"sha256[:：]?\s*`?([0-9a-f]{16,64})`?", video_md, re.I)
    if sha:
        values["source_sha256"] = sha.group(1)

    # Durasi shot: format rea-video lazim "1.38s" atau "00:01.375".
    durations = [float(x) for x in re.findall(r"(?<![\d.])(\d{1,3}\.\d{1,3})\s*s\b", rhythm)]
    timecodes = re.findall(r"\b(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?", rhythm)
    secs = [int(m) * 60 + int(s) + float("0." + (ms or "0")) for m, s, ms in timecodes]
    pair_durations = [round(b - a, 3) for a, b in zip(secs, secs[1:]) if 0.2 < b - a < 30]
    shots = durations if durations else pair_durations
    if shots:
        avg = round(statistics.median(shots), 2)
        values["avg_shot_seconds"] = f"{avg:.2f}"
        ordered = sorted(shots)
        lo, hi = ordered[max(0, int(len(ordered) * 0.1))], ordered[min(len(ordered) - 1, int(len(ordered) * 0.9))]
        values["shot_length_range_seconds"] = f"{lo:.2f}-{hi:.2f}"
        total = max(1.0, sum(shots))
        values["pacing_cut_per_min"] = round(60 * len(shots) / total)
        values["evidence"]["pacing"] = f"video/rhythm.md: {len(shots)} shot terdeteksi, median {avg:.2f}s"
    else:
        values["evidence"]["pacing"] = "tidak ada durasi terdetect di video/rhythm.md; pakai default"

    sub = first_lines(packaging, ["字幕", "subtitle", "caption", "花字", "高亮", "highlight", "描边"])
    if sub != "-":
        values["subtitle_style"] = sub
    values["evidence"]["subtitle"] = f"video/packaging.md: {sub}"

    colors = list(dict.fromkeys(re.findall(r"#[0-9a-fA-F]{6}\b", look + "\n" + video_md)))[:6]
    if colors:
        values["color_scale"] = "palet referensi: " + ", ".join(colors)
    values["evidence"]["color"] = f"video/look.md + VIDEO.md: {', '.join(colors) if colors else 'tidak ada hex, pakai default'}"

    audio = first_lines(sound, ["人声", "voice", "BGM", "音乐", "music", "音效", "sfx", "节拍", "bpm"])
    hook = first_lines(video_md, ["hook", "钩子", "开头", "highlight"])
    if audio != "-":
        values["hook_audio_pattern"] = (hook + " · " if hook != "-" else "") + audio
    values["evidence"]["audio"] = f"VIDEO.md/video/sound.md: {hook} | {audio}"

    values["source_video"] = clean(
        (re.search(r"source[^\n]*", video_md).group(0) if re.search(r"source[^\n]*", video_md) else "-"),
        160,
    )
    values["analyzed_at"] = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    return values


def render_block(v):
    evidence = "\n".join(f"  {k}: {quote(x)}" for k, x in v["evidence"].items())
    return "\n".join([
        START,
        "```yaml",
        f"source_video: {quote(v['source_video'])}",
        f"source_sha256: {quote(v['source_sha256'])}",
        f"analyzed_at: {quote(v['analyzed_at'])}",
        f"pacing_cut_per_min: {v['pacing_cut_per_min']}",
        f"avg_shot_seconds: {quote(v['avg_shot_seconds'])}",
        f"shot_length_range_seconds: {quote(v['shot_length_range_seconds'])}",
        f"subtitle_style: {quote(v['subtitle_style'])}",
        f"color_scale: {quote(v['color_scale'])}",
        f"hook_audio_pattern: {quote(v['hook_audio_pattern'])}",
        "evidence:",
        evidence,
        "```",
        END,
    ])


def apply_patch(design_path, values):
    text = read(design_path)
    if START not in text or END not in text:
        raise SystemExit(f"Penanda REA-VIDEO-PATCH tidak lengkap di {design_path}")
    head, rest = text.split(START, 1)
    _, tail = rest.split(END, 1)
    updated = head + render_block(values) + tail
    design_path.write_text(updated, encoding="utf-8")
    return updated


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", type=Path, default=Path("."), help="Folder hasil rea-video (berisi VIDEO.md)")
    parser.add_argument("--design", type=Path, default=Path("DESIGN.md"))
    parser.add_argument("--check", action="store_true", help="Hanya cek penanda, jangan menulis")
    args = parser.parse_args()

    if args.check:
        text = read(args.design)
        ok = START in text and END in text and text.index(START) < text.index(END)
        print("OK" if ok else "GAGAL: penanda tidak lengkap")
        raise SystemExit(0 if ok else 1)

    values = parse(args.out)
    updated = apply_patch(args.design, values)
    print(json.dumps({
        "design": str(args.design),
        "pacing_cut_per_min": values["pacing_cut_per_min"],
        "avg_shot_seconds": values["avg_shot_seconds"],
        "subtitle_style": values["subtitle_style"],
        "color_scale": values["color_scale"],
        "hook_audio_pattern": values["hook_audio_pattern"],
        "bytes": len(updated.encode("utf-8")),
    }, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
