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


def parse(out_dir, source_url=None):
    video_md = read(out_dir / "VIDEO.md")
    timeline = read(out_dir / "video" / "timeline.md")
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

    # Batas shot asli ada di video/timeline.md: "#01 0.0-3.0 | ...".
    # Jangan pakai angka di rhythm.md: di sana ada keyframe "change", bukan durasi shot.
    spans = re.findall(r"(?m)^#\d+\s+([\d.]+)-([\d.]+)\s*(?:\||$)", timeline)
    shots = [round(float(b) - float(a), 3) for a, b in spans if float(b) > float(a) >= 0]
    if shots:
        avg = round(sum(shots) / len(shots), 2)
        ordered = sorted(shots)
        lo = ordered[max(0, int(len(ordered) * 0.1))]
        hi = ordered[min(len(ordered) - 1, int(len(ordered) * 0.9))]
        total = max(1.0, sum(shots))
        values["avg_shot_seconds"] = f"{avg:.2f}"
        values["shot_length_range_seconds"] = f"{lo:.2f}-{hi:.2f}"
        values["pacing_cut_per_min"] = round(60 * len(shots) / total)
        values["evidence"]["pacing"] = (
            f"video/timeline.md: {len(shots)} shot, rata-rata {avg:.2f}s, "
            f"rentang {lo:.2f}-{hi:.2f}s"
        )
    else:
        count_m = re.search(r"(?m)^shots:\s*(\d+)", video_md)
        dur_m = re.search(r"(?m)^duration:\s*([\d.]+)", video_md)
        if count_m and dur_m:
            count, seconds = int(count_m.group(1)), float(dur_m.group(1))
            if count > 0 and seconds > 0:
                values["avg_shot_seconds"] = f"{seconds / count:.2f}"
                values["shot_length_range_seconds"] = "-"
                values["pacing_cut_per_min"] = round(60 * count / seconds)
                values["evidence"]["pacing"] = (
                    f"VIDEO.md: {count} shot / {seconds:.1f}s (perkiraan; timeline.md tidak ada)"
                )
            else:
                values["evidence"]["pacing"] = "metadata shot/durasi tidak valid; pakai default"
        else:
            values["evidence"]["pacing"] = "tidak ada timeline.md/VIDEO.md; pakai default"

    sub = first_lines(packaging, ["字幕", "subtitle", "caption", "花字", "高亮", "highlight", "描边"])
    if sub != "-":
        values["subtitle_style"] = sub
    values["evidence"]["subtitle"] = (
        f"video/packaging.md: {sub}" if packaging.strip()
        else "packaging.md tidak dihasilkan (mode tools-only); pakai default internal"
    )

    colors = list(dict.fromkeys(re.findall(r"#[0-9a-fA-F]{6}\b", look + "\n" + video_md)))[:6]
    if colors:
        values["color_scale"] = "palet referensi: " + ", ".join(colors)
    values["evidence"]["color"] = f"video/look.md + VIDEO.md: {', '.join(colors) if colors else 'tidak ada hex, pakai default'}"

    audio = first_lines(sound, ["人声", "voice", "BGM", "音乐", "music", "音效", "sfx", "节拍", "bpm"])
    hook = first_lines(video_md, ["hook", "钩子", "开头", "highlight"])
    if audio != "-":
        values["hook_audio_pattern"] = (hook + " · " if hook != "-" else "") + audio
    values["evidence"]["audio"] = f"VIDEO.md/video/sound.md: {hook} | {audio}"

    source = source_url or ""
    if not source:
        src_m = re.search(r"(?ms)^source:\s*\n\s*file:\s*(.+)", video_md)
        source = src_m.group(1).strip() if src_m else "-"
    values["source_video"] = clean(source, 300)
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
    parser.add_argument("--source-url", default=None, help="URL/path sumber video referensi (ditulis ke source_video)")
    args = parser.parse_args()

    if args.check:
        text = read(args.design)
        ok = START in text and END in text and text.index(START) < text.index(END)
        print("OK" if ok else "GAGAL: penanda tidak lengkap")
        raise SystemExit(0 if ok else 1)

    values = parse(args.out, args.source_url)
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
