#!/usr/bin/env python3
"""Prep job ui-lyric-motion: fetch metadata, cek sinkron audio, susun ui_plan.json.

Stdlib only. TIDAK merender video, tidak menjalankan npm/Chromium/Whisper lokal.
Transkrip (bila perlu) memakai skill 9router-stt lewat subprocess ringan.
"""

import argparse
import difflib
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

FPS = 30
SAFE_ZONE = {
    "x_min": 56, "x_max": 920, "y_min": 110, "y_max": 1520,
    "subtitle_band": [1260, 1520],
}
LRC_TIME = re.compile(r"\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]")
PATTERN = [
    "spotify_lyrics", "ig_dm", "notepad_highlight", "ios_settings", "desktop_windows",
]
COMPONENT_LAYOUT = {
    "spotify_lyrics": {"x": 56, "y": 620, "w": 864, "h": 880,
                       "cover": {"x": 380, "y": 150, "w": 320, "h": 320,
                                 "src": "assets/cover.jpg"}},
    "ig_dm": {"x": 56, "y": 200, "w": 864, "h": 1240,
              "avatar": {"x": 92, "y": 250, "w": 96, "h": 96,
                         "src": "assets/avatar.jpg"}},
    "notepad_highlight": {"x": 56, "y": 260, "w": 864, "h": 1200},
    "ios_settings": {"x": 56, "y": 150, "w": 864, "h": 1340,
                     "avatar": {"x": 92, "y": 210, "w": 120, "h": 120,
                                "src": "assets/avatar.jpg"}},
    "desktop_windows": {"x": 56, "y": 180, "w": 864, "h": 1300},
}
CTA = "@mhfajri_silmi"


def default_script(relative):
    return Path.home() / ".hermes" / "skills" / relative


def to_seconds(match):
    minute = int(match.group(1))
    second = int(match.group(2))
    fraction = float("0." + match.group(3)) if match.group(3) else 0.0
    return minute * 60 + second + fraction


def parse_lrc(path):
    meta, lines = {}, []
    pending_break = False
    for raw in path.read_text(encoding="utf-8", errors="replace").splitlines():
        stamps = list(LRC_TIME.finditer(raw))
        if stamps:
            text = LRC_TIME.sub("", raw).strip()
            if not text:
                pending_break = True
                continue
            for stamp in stamps:
                lines.append({"start": to_seconds(stamp), "text": text,
                              "break_before": pending_break, "source": "lrc"})
            pending_break = False
            continue
        tag = re.match(r"^\[([a-zA-Z]+):?([^\]]*)\]\s*$", raw.strip())
        if tag:
            # Tag metadata LRC ([ti:], [ar:], [offset:0], [by:], ...)
            # bukan baris lirik — jangan sampai masuk ke ui_plan.json.
            key = tag.group(1).lower()
            if key in ("ti", "ar", "al", "length", "offset", "by", "re", "ve", "tool"):
                meta[key] = tag.group(2).strip()
            continue
        if raw.strip():
            lines.append({"start": None, "text": raw.strip(),
                          "break_before": pending_break, "source": "untimed"})
            pending_break = False
        elif raw.strip() == "" and lines:
            pending_break = True
    return meta, lines


def parse_plain(path):
    lines = []
    pending_break = False
    for raw in path.read_text(encoding="utf-8", errors="replace").splitlines():
        text = raw.strip()
        if text:
            lines.append({"start": None, "text": text,
                          "break_before": pending_break, "source": "plain"})
            pending_break = False
        elif lines:
            pending_break = True
    return {}, lines


def load_lyrics(job):
    lrc = job / "lyrics.lrc"
    if lrc.is_file():
        meta, lines = parse_lrc(lrc)
        return meta, lines, True, "lyrics.lrc"
    plain = job / "official_lyrics.txt"
    if plain.is_file():
        meta, lines = parse_plain(plain)
        return meta, lines, False, "official_lyrics.txt"
    return {}, [], False, "none"


def probe_duration(path):
    if not path or not Path(path).is_file():
        return None
    try:
        result = subprocess.run(
            ["ffprobe", "-v", "error", "-show_entries", "format=duration",
             "-of", "default=nw=1:nk=1", str(path)],
            capture_output=True, text=True, timeout=30,
        )
        return float(result.stdout.strip()) if result.stdout.strip() else None
    except (OSError, ValueError, subprocess.TimeoutExpired):
        return None


def decide_sync(lines, has_synced, duration, force):
    reasons = []
    if force:
        reasons.append("--force-stt")
    if not lines:
        reasons.append("tidak_ada_lirik")
    if not has_synced:
        reasons.append("lirik_tanpa_timestamp")
    timed = [line["start"] for line in lines if line["start"] is not None]
    span = max(timed) if timed else 0.0
    if duration and span:
        if span > duration + 1.5:
            reasons.append("lrc_melewati_durasi_audio")
        elif duration < span * 0.85:
            reasons.append("audio_lebih_pendek_sped_up_atau_klip")
        elif duration > span * 1.35 and duration - span > 8:
            reasons.append("audio_jauh_lebih_panjang")
    return bool(reasons), reasons, span


def run_fetch(fetch_script, title, artist, job):
    command = [sys.executable, str(fetch_script), "--title", title,
               "--artist", artist, "--out", str(job)]
    result = subprocess.run(command, capture_output=True, text=True, timeout=180)
    for stream in (result.stdout, result.stderr):
        for line in stream.splitlines():
            if line.strip():
                print("  fetch | %s" % line.strip())
    if result.returncode != 0:
        raise RuntimeError("fetch_song_meta.py gagal (exit %s)" % result.returncode)


def run_stt(audio, stt_script, language, stt_json):
    model, segments = "", None
    if stt_json:
        raw = Path(stt_json).read_text(encoding="utf-8", errors="replace")
        try:
            payload = json.loads(raw)
            text = payload.get("text", "") if isinstance(payload, dict) else str(payload)
            model = payload.get("model", "") if isinstance(payload, dict) else ""
        except json.JSONDecodeError:
            text = raw
    else:
        if not audio:
            raise RuntimeError("Butuh --audio atau --stt-json untuk transkrip")
        if not Path(stt_script).is_file():
            raise RuntimeError("Skrip 9router-stt tidak ditemukan: %s" % stt_script)
        result = subprocess.run(
            [sys.executable, str(stt_script), str(audio), "--language", language],
            capture_output=True, text=True, timeout=600,
        )
        if result.returncode != 0:
            raise RuntimeError("9router-stt gagal: %s" % result.stderr.strip()[:400])
        payload = json.loads(result.stdout.strip())
        text = payload.get("text", "")
        model = payload.get("model", "")
    return (text or "").strip(), model, segments


def split_utterances(text):
    lines = [re.sub(r"^[\s\-–\"']+|[\s\-\"']+$", "", part).strip()
             for part in text.replace("\r", "\n").split("\n")]
    if len([part for part in lines if part]) <= 1:
        lines = re.split(r"(?<=[.!?])\s+", " ".join(lines))
    return [part for part in lines
            if len(re.sub(r"\W", "", part, flags=re.UNICODE)) >= 2][:200]


def token_key(text):
    return " ".join(re.sub(r"[^\w\s']", " ", (text or "").lower(),
                           flags=re.UNICODE).split())


def align_utterances(utterances, official):
    matches, cursor = [], 0
    for utt in utterances:
        key = token_key(utt)
        best_index, best_ratio = None, 0.0
        candidates = range(max(0, cursor - 2), min(len(official), cursor + 9))
        for index in candidates:
            ratio = difflib.SequenceMatcher(None, key, token_key(official[index])).ratio()
            if ratio > best_ratio:
                best_index, best_ratio = index, ratio
        if best_ratio < 0.3 and official:
            for index, text in enumerate(official):
                ratio = difflib.SequenceMatcher(None, key, token_key(text)).ratio()
                if ratio > best_ratio:
                    best_index, best_ratio = index, ratio
        if best_index is not None and best_ratio >= 0.3:
            cursor = best_index + 1
            matches.append({"u": len(matches), "j": best_index,
                            "ratio": round(best_ratio, 3),
                            "text": official[best_index], "spelling": "official"})
        else:
            matches.append({"u": len(matches), "j": None,
                            "ratio": round(best_ratio, 3),
                            "text": utt, "spelling": "stt"})
    return matches


def interpolate(starts, lead, end_limit):
    result = list(starts)
    for index, value in enumerate(result):
        if value is not None:
            continue
        before = next((result[i] for i in range(index - 1, -1, -1)
                       if result[i] is not None), None)
        after = next((result[i] for i in range(index + 1, len(result))
                      if result[i] is not None), None)
        if before is not None and after is not None:
            result[index] = (before + after) / 2
        elif before is not None:
            result[index] = min(before + 2.0, end_limit)
        elif after is not None:
            result[index] = lead
        else:
            result[index] = lead
    return result


def normalize_starts(starts, lead, end_limit):
    """Jaga timing tetap naik dan tidak melewati durasi audio."""
    if not starts:
        return []
    result = [max(lead, min(float(value), end_limit - 0.5)) for value in starts]
    for index in range(1, len(result)):
        result[index] = max(result[index], result[index - 1] + 0.4)
    overflow = result[-1] - (end_limit - 0.4)
    if overflow > 0:
        result = [max(lead, value - overflow) for value in result]
    return result


def assign_timing(matches, lines, duration, span, segments, used_stt):
    count = len(matches)
    lead = 0.6
    end_limit = duration - max(0.5, min(1.2, duration * 0.03)) if duration else (span or count * 3.0)
    end_limit = max(end_limit, lead + 0.5)

    if segments and len(segments) >= count:
        starts = [max(0.0, float(segments[i].get("start", 0))) for i in range(count)]
        strategy = "stt_segments"
    else:
        timed = [line["start"] for line in lines if line["start"] is not None]
        usable = [m for m in matches if m["j"] is not None and m["j"] < len(timed)]
        matched_times = [timed[m["j"]] for m in usable]
        # Rentang baris yang benar-benar terdengar di klip, bukan seluruh lagu:
        # klip dari reff tengah lagu tidak boleh dikompres dengan rasio durasi/full-song.
        matched_span = (max(matched_times) - min(matched_times)
                        if len(matched_times) >= 2 else 0.0)
        effective_span = matched_span or span
        if duration and effective_span and len(usable) >= max(2, int(count * 0.6)):
            scale = duration / effective_span
            raw = [timed[m["j"]] * scale if m["j"] is not None and m["j"] < len(timed)
                   else None for m in matches]
            first = next((value for value in raw if value is not None), None)
            offset = max(0.0, first - lead) if first is not None else 0.0
            starts = interpolate([None if value is None else value - offset for value in raw],
                                 lead, end_limit)
            strategy = "scale_lrc"
        else:
            weights = [max(1, len(token_key(m["text"]))) for m in matches]
            total = sum(weights)
            starts, acc = [], 0.0
            for weight in weights:
                starts.append(lead + (end_limit - lead) * acc / total)
                acc += weight
            strategy = "stt_proportional" if used_stt else "even_spacing"

    starts = normalize_starts(starts, lead, end_limit)

    synced = []
    for index, (match, start) in enumerate(zip(matches, starts)):
        following = starts[index + 1] if index + 1 < count else end_limit
        end = max(start + 0.4, following - 0.08)
        if duration:
            end = min(end, duration)
        synced.append({
            "start": round(start, 3), "end": round(end, 3), "text": match["text"],
            "spelling": match["spelling"], "match_ratio": match["ratio"],
            "break_before": bool(lines[match["j"]].get("break_before"))
            if match["j"] is not None and match["j"] < len(lines) else False,
        })
    return synced, strategy


def direct_timing(lines, duration, span):
    timed = [line["start"] for line in lines]
    if duration or not all(value is None for value in timed):
        end_limit = duration if duration else (span + 2.0)
        filled = interpolate(list(timed), 0.6, end_limit)
    else:
        # Lirik polos tanpa audio: beri jarak merata agar tetap bisa dipreview.
        filled = [0.6 + index * 3.0 for index in range(len(lines))]
        end_limit = filled[-1] + 2.5 if filled else 3.0
    filled = normalize_starts(filled, 0.6, end_limit)
    synced = []
    for index, (line, start) in enumerate(zip(lines, filled)):
        following = filled[index + 1] if index + 1 < len(filled) else end_limit
        end = max(start + 0.4, following - 0.08)
        if duration:
            end = min(end, duration)
        synced.append({
            "start": round(start, 3), "end": round(end, 3), "text": line["text"],
            "spelling": "official", "match_ratio": 1.0,
            "break_before": bool(line.get("break_before")),
        })
    return synced


def write_lrc(path, lines, title, artist):
    rows = ["[ti:%s]" % title, "[ar:%s]" % artist]
    for line in lines:
        start = line["start"]
        rows.append("[%02d:%05.2f]%s" % (int(start) // 60, start % 60, line["text"]))
    path.write_text("\n".join(rows) + "\n", encoding="utf-8")


def in_safe_zone(box):
    return (box["x"] >= SAFE_ZONE["x_min"] and box["y"] >= SAFE_ZONE["y_min"]
            and box["x"] + box["w"] <= SAFE_ZONE["x_max"]
            and box["y"] + box["h"] <= SAFE_ZONE["y_max"])


def build_plan(job, name, title, artist, meta, audio_file, duration,
               synced, strategy, needs_stt, stt_model, asset_status, audio_source):
    scenes, rotation, stanza = [], 0, 0
    for index, line in enumerate(synced):
        if line["break_before"]:
            stanza += 1
            rotation = (rotation + 2) % len(PATTERN)
        component = PATTERN[rotation % len(PATTERN)]
        if index and component == scenes[-1]["component"]:
            rotation += 1
            component = PATTERN[rotation % len(PATTERN)]
        rotation += 1
        layout = COMPONENT_LAYOUT[component]
        caption = line["text"].split()
        scenes.append({
            "id": "ln-%03d" % (index + 1),
            "component": component,
            "stanza": stanza,
            "start_ms": int(line["start"] * 1000),
            "end_ms": int(line["end"] * 1000),
            "start_frame": round(line["start"] * FPS),
            "end_frame": round(line["end"] * FPS),
            "text": line["text"],
            "caption_words": caption[-5:],
            "transition": "cut" if line["break_before"] else "soft",
            "layout": layout,
            "safe_zone": SAFE_ZONE,
            "karaoke": {"max_visible_words": 5, "active_color": "#FACC15"},
        })
        scenes[-1]["asset"] = next(
            (value["src"] for value in layout.values()
             if isinstance(value, dict) and value.get("src")
             and asset_status.get(Path(value["src"]).name, False)), None
        )

    last_end = synced[-1]["end"] if synced else 0.0
    cta_start = last_end + 0.25
    cta_end = cta_start + 2.5
    end_card = {
        "id": "cta-end", "component": "end_card",
        "start_ms": int(cta_start * 1000), "end_ms": int(cta_end * 1000),
        "start_frame": round(cta_start * FPS), "end_frame": round(cta_end * FPS),
        "text": "Follow %s" % CTA, "cta": CTA,
        "identity": "Muhammad Al-Fajri Silmi | AI Engineer",
        "site": "mhfajrisilmi.my.id",
        "layout": {"x": 56, "y": 520, "w": 864, "h": 760},
        "safe_zone": SAFE_ZONE,
    }
    return {
        "version": 1, "job": name, "mode": "ui-lyric-motion",
        "canvas": {"width": 1080, "height": 1920, "fps": FPS},
        "safe_zone": SAFE_ZONE,
        "branding": {"cta": CTA, "watermark_free": True,
                     "identity": "Muhammad Al-Fajri Silmi | AI Engineer",
                     "site": "mhfajrisilmi.my.id"},
        "track": {"title": title, "artist": artist,
                  "album": meta.get("album", ""), "lrclib_id": meta.get("lrclib_id")},
        "audio": {"file": audio_file, "duration_ms": int(duration * 1000) if duration else None,
                  "source": audio_source},
        "assets": {"cover": "assets/cover.jpg", "avatar": "assets/avatar.jpg",
                   "available": asset_status},
        "sync": {"strategy": strategy, "stt_used": needs_stt, "stt_model": stt_model,
                 "lyrics_source": meta.get("lyrics_file", "none")},
        "scenes": scenes, "end_card": end_card,
        "design_ref": "DESIGN.md",
        "render": {"runner": "github-actions", "width": 1080, "height": 1920,
                   "fps": FPS, "scale": 1, "gl": "angle",
                   "trigger": "gh workflow run render.yml -f job_name=%s" % name},
    }


def validate_plan(plan):
    errors = []
    if plan["canvas"]["width"] != 1080 or plan["canvas"]["height"] != 1920:
        errors.append("canvas bukan 1080x1920")
    if plan["canvas"]["fps"] != FPS:
        errors.append("fps bukan 30")
    for scene in plan["scenes"] + [plan["end_card"]]:
        if not in_safe_zone(scene["layout"]):
            errors.append("%s keluar safe zone: %s" % (scene["id"], scene["layout"]))
        if scene["start_ms"] > scene["end_ms"]:
            errors.append("%s timing mundur" % scene["id"])
        if len(scene.get("caption_words", [])) > 5:
            errors.append("%s lebih dari 5 kata" % scene["id"])
    if plan["branding"]["cta"] != CTA or CTA not in plan["end_card"]["text"]:
        errors.append("CTA end-card bukan %s" % CTA)
    return errors


def main(argv=None):
    parser = argparse.ArgumentParser(
        description="Prep job ui-lyric-motion (fetch + sinkron + ui_plan.json)")
    parser.add_argument("--job", help="Nama subfolder di jobs/")
    parser.add_argument("--job-dir", help="Path folder job langsung (alternatif)")
    parser.add_argument("--title", help="Judul lagu (dipakai fetch)")
    parser.add_argument("--artist", help="Penyanyi (dipakai fetch)")
    parser.add_argument("--audio", help="File .mp3/.wav milik user")
    parser.add_argument("--duration", type=float, help="Override durasi audio (detik)")
    parser.add_argument("--language", default="en", help="Bahasa untuk STT (default: en)")
    parser.add_argument("--fetch-script", default=str(default_script(
        "ui-lyric-motion/scripts/fetch_song_meta.py")))
    parser.add_argument("--stt-script", default=str(default_script(
        "9router-stt/scripts/transcribe.py")))
    parser.add_argument("--stt-json", help="Hasil transcribe.py sebelumnya (offline)")
    parser.add_argument("--stt-segments-json", help="Segmen verbose_json: [{start,end,text}]")
    parser.add_argument("--force-stt", action="store_true", help="Paksa transkripsi")
    parser.add_argument("--no-stt", action="store_true", help="Jangan panggil STT")
    parser.add_argument("--skip-fetch", action="store_true", help="Pakai file lirik yang ada")
    parser.add_argument("--validate-only", action="store_true",
                        help="Cek ui_plan.json tanpa mengubah file")
    args = parser.parse_args(argv)

    repo = Path(__file__).resolve().parent.parent
    if args.validate_only:
        if not args.job and not args.job_dir:
            parser.error("--validate-only butuh --job atau --job-dir")
        job = Path(args.job_dir).expanduser().resolve() if args.job_dir else repo / "jobs" / args.job
        plan_path = job / "ui_plan.json"
        if not plan_path.is_file():
            parser.error("ui_plan.json tidak ditemukan: %s" % plan_path)
        errors = validate_plan(json.loads(plan_path.read_text(encoding="utf-8")))
        print("VALID %s — %d error" % (plan_path, len(errors)))
        for error in errors:
            print("  ERROR: %s" % error)
        return 1 if errors else 0

    if not args.job and not args.job_dir:
        parser.error("butuh --job atau --job-dir")
    job = Path(args.job_dir).expanduser().resolve() if args.job_dir else repo / "jobs" / args.job
    job.mkdir(parents=True, exist_ok=True)
    name = job.name

    if not args.skip_fetch:
        if not args.title or not args.artist:
            parser.error("--title dan --artist wajib kecuali memakai --skip-fetch")
        print("[1/4] Fetch metadata lirik + artwork ...")
        run_fetch(args.fetch_script, args.title, args.artist, job)

    print("[2/4] Baca lirik & ukur durasi audio ...")
    meta, lines, has_synced, lyric_file = load_lyrics(job)
    title = args.title or meta.get("ti") or name
    artist = args.artist or meta.get("ar") or ""
    meta["lyrics_file"] = lyric_file
    meta_file = job / "song_meta.json"
    if meta_file.is_file():
        meta.update(json.loads(meta_file.read_text(encoding="utf-8", errors="replace")))
        meta["lyrics_file"] = lyric_file

    audio_source = Path(args.audio).expanduser().resolve() if args.audio else None
    if audio_source and not audio_source.is_file() and (job / args.audio).is_file():
        audio_source = (job / args.audio).resolve()
    duration = args.duration if args.duration else probe_duration(audio_source)
    if not duration and lines:
        timed = [line["start"] for line in lines if line["start"] is not None]
        duration = max(timed) + 2.0 if timed else len(lines) * 3.0
    duration = duration or 0.0

    audio_file = ""
    if audio_source and audio_source.is_file():
        target = job / ("audio" + audio_source.suffix.lower())
        if audio_source != target:
            shutil.copy2(audio_source, target)
        audio_file = target.name

    needs_stt, reasons, span = decide_sync(lines, has_synced, duration, args.force_stt)
    stt_model, transcript = "", ""
    segments = None
    official = [line["text"] for line in lines]
    strategy = "lrc_direct"

    print("[3/4] Sinkronisasi lirik ...")
    if needs_stt and not args.no_stt:
        try:
            transcript, stt_model, segments = run_stt(
                audio_source, args.stt_script, args.language, args.stt_json)
        except (RuntimeError, OSError, ValueError, json.JSONDecodeError) as exc:
            print("  WARN: STT gagal (%s); pakai fallback tanpa STT" % exc, file=sys.stderr)
            needs_stt = False
            reasons.append("stt_gagal_fallback")
    if needs_stt and transcript:
        utterances = split_utterances(transcript)
        if args.stt_segments_json:
            payload = json.loads(Path(args.stt_segments_json).read_text(encoding="utf-8"))
            segments = payload if isinstance(payload, list) else payload.get("segments")
        matches = align_utterances(utterances, official)
        synced, strategy = assign_timing(matches, lines, duration, span, segments, True)
        (job / "stt_transcript.txt").write_text(transcript + "\n", encoding="utf-8")
    elif needs_stt:
        matches = [{"u": i, "j": None, "ratio": 0.0, "text": text, "spelling": "official"}
                   for i, text in enumerate(official)]
        synced, strategy = assign_timing(matches, lines, duration, span, None, False)
        reasons.append("tanpa_transkrip")
    else:
        synced = direct_timing(lines, duration, span)
        strategy = "lrc_direct"

    (job / "lyrics.synced.lrc").write_text("", encoding="utf-8")
    write_lrc(job / "lyrics.synced.lrc", synced, title, artist)
    sync_report = {
        "title": title, "artist": artist,
        "duration_seconds": round(duration, 3), "lrc_span_seconds": round(span, 3),
        "strategy": strategy, "stt_used": bool(transcript),
        "stt_model": stt_model, "reasons": reasons,
        "lines": len(synced),
        "spelling_sources": sorted({line["spelling"] for line in synced}),
        "min_match_ratio": min((line["match_ratio"] for line in synced), default=None),
    }
    (job / "sync_report.json").write_text(
        json.dumps(sync_report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    print("[4/4] Susun ui_plan.json ...")
    asset_status = {name: (job / "assets" / name).is_file()
                    for name in ("cover.jpg", "avatar.jpg")}
    plan = build_plan(job, name, title, artist, meta, audio_file, duration,
                      synced, strategy, bool(transcript), stt_model, asset_status,
                      "user-mp3" if audio_file else "lrc-only")
    errors = validate_plan(plan)
    if errors:
        for error in errors:
            print("ERROR: %s" % error, file=sys.stderr)
        return 1
    (job / "ui_plan.json").write_text(
        json.dumps(plan, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    print("SELESAI job=%s baris=%d strategi=%s stt=%s" %
          (name, len(synced), strategy, bool(transcript)))
    print("  lyrics.synced.lrc  : %s" % (job / "lyrics.synced.lrc"))
    print("  sync_report.json   : %s" % (job / "sync_report.json"))
    print("  ui_plan.json       : %s" % (job / "ui_plan.json"))
    return 0


if __name__ == "__main__":
    sys.exit(main())
