#!/usr/bin/env python3
"""gen_camera_plan.py — koreografer kamera 3D dari audio (BPM + envelope).

Dijalankan DI RUNNER GitHub Actions, setelah scripts/gen_song_config.py.

Masukan:
  skills/remotion-three-engine/src/data/songConfig.json  (lirik + timing final)
  skills/remotion-three-engine/public/vo.mp3             (musik asli)
  jobs/<job>/song_config.json                            (opsional: cam_mode,
                                                          cam_pull, impacts,
                                                          sections)
Keluaran:
  skills/remotion-three-engine/src/data/camera_plan.json

Kenapa audio: jeda vokal, puncak energi, dan batas bar musik adalah dasar
grammar kamera. Kamera yang mengikuti frasa terdengar disengaja; kamera yang
mengikuti setiap kick terdengar seperti template diskon (jedag-jedug).

Kurva mengikuti After Effects Graph Editor:
  snapOut  dive tajam lalu diam macro        (hook / landing)
  whip     S-curve cepat antar baris/act     (transisi)
  zolly    dolly-zoom berlawanan (Hitchcock) (puncak emosi)
  float    drift Steadicam                   (bacaan santai)

Aturan yang DIPAKSA (bukan saran):
  - tidak ada dua shot < 0.32 s
  - |yaw| <= 30 deg, pitch -13..+17 deg, roll <= 9 deg, fov 30..49
  - dist: macro 218..260, baca 270..345, konteks 375..495, flyover 520..840
  - jeda diam > 2.5 s dilarang (drift kamera tetap hidup)
  - impact hanya di puncak vokal (maks 12, jarak >= 3.5 s), bukan per kick
"""

from __future__ import annotations

import argparse
import json
import math
import subprocess
import sys
from pathlib import Path

import numpy as np

FPS_ENV = 100  # frame envelope per detik (10 ms)
WIN = 1024
HOP = 160
SR = 16000

DIST_MACRO = (218.0, 260.0)
DIST_READ = (270.0, 345.0)
DIST_WIDE = (375.0, 495.0)
DIST_FLY = (520.0, 840.0)
MIN_SHOT_GAP = 0.32
# Pull-back outro butuh waktu tempuh: jarak baca->wide (~125 world) harus
# disebar minimal selama ini, kalau tidak zoom-out terakhir menyentak.
MIN_OUTRO_SPAN = 2.6
# Shot terakhir sebelum pull-back harus berjarak >= ini, supaya zoom-out
# terakhir punya ruang baca (bukan 2 shot menempel di 10 frame terakhir).
MIN_PRE_OUTRO_GAP = 1.5
# Posisi awal dive pembuka dalam rentang flyover (0..1). Lihat catatan di
# build_plan: nilai tinggi = travel zoom panjang = terasa menyentak.
OPEN_FLYOVER_FRAC = 0.30
MAX_YAW = 30.0
MAX_ROLL = 9.0
FOV_RANGE = (30.0, 49.0)

FORBIDDEN = [
    "NO beat-zoom pumping / jedag-jedug (zoom tiap kick)",
    "NO kamera diam > 2.5 s",
    "NO pindah shot < 0.3 s",
    "NO kotak subtitle generik di atas layar",
    "NO gradien neon di area void",
]


def die(msg: str) -> None:
    print(f"ERROR: {msg}", file=sys.stderr)
    raise SystemExit(1)


def load_json(path: Path, default=None):
    if not path.exists():
        return default
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        die(f"{path} bukan JSON valid: {exc}")


def write_json(path: Path, payload) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def decode_audio(path: Path) -> np.ndarray:
    proc = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", str(path), "-f", "f32le", "-ac", "1", "-ar", str(SR), "-"],
        capture_output=True,
        check=True,
    )
    samples = np.frombuffer(proc.stdout, dtype=np.float32)
    if samples.size < SR // 2:
        die(f"Audio terlalu pendek / gagal dibaca: {path}")
    return samples


def band_energy(samples: np.ndarray) -> dict[str, np.ndarray]:
    """RMS per 10 ms untuk low (kick), vocal, high, plus total."""
    if samples.size < WIN:
        pad = np.zeros(WIN, dtype=np.float32)
        pad[: samples.size] = samples
        samples = pad
    n = 1 + (samples.size - WIN) // HOP
    idx = np.arange(WIN)[None, :] + HOP * np.arange(n)[:, None]
    frames = samples[idx]
    frames = frames * np.hanning(WIN).astype(np.float32)
    spec = np.abs(np.fft.rfft(frames, axis=1)) ** 2
    freqs = np.fft.rfftfreq(WIN, d=1.0 / SR)

    def band(lo: float, hi: float) -> np.ndarray:
        m = (freqs >= lo) & (freqs < hi)
        if not m.any():
            return np.zeros(n)
        return np.sqrt(spec[:, m].mean(axis=1))

    total = np.sqrt(spec.mean(axis=1))
    return {
        "low": band(40, 180),
        "vocal": band(300, 3400),
        "high": band(4000, 9000),
        "total": total,
    }


def smooth(x: np.ndarray, win: int) -> np.ndarray:
    if win <= 1:
        return x
    k = np.ones(win) / win
    return np.convolve(x, k, mode="same")


def detect_bpm(flux: np.ndarray) -> tuple[float, float]:
    """BPM + fase beat (detik) dari spectral flux onset envelope."""
    fps = FPS_ENV
    y = flux - flux.mean()
    if not np.any(y):
        return 0.0, 0.0
    ac = np.correlate(y, y, mode="full")[y.size - 1 :]
    lo = int(fps * 60 / 180)  # 180 BPM
    hi = int(fps * 60 / 60)  # 60 BPM
    hi = min(hi, ac.size - 2)
    if hi <= lo + 2:
        return 0.0, 0.0
    lag = lo + int(np.argmax(ac[lo:hi]))
    bpm = 60.0 * fps / lag if lag else 0.0
    if bpm < 70:
        bpm *= 2
    elif bpm > 175:
        bpm /= 2
    # Fase: posisi onset kuat modulo periode beat.
    period = 60.0 / bpm if bpm else 0.0
    peaks = np.where((flux[1:-1] > flux[:-2]) & (flux[1:-1] >= flux[2:]) & (flux[1:-1] > np.percentile(flux, 88)))[0] + 1
    if period <= 0 or peaks.size == 0:
        return round(bpm, 1), 0.0
    times = peaks / fps
    fracs = np.mod(times, period)
    ang = np.angle(np.exp(1j * 2 * np.pi * fracs / period).mean())
    phase = float((ang / (2 * np.pi)) * period) % period
    return round(bpm, 1), round(phase, 3)


def clamp(v: float, lo: float, hi: float) -> float:
    return max(lo, min(hi, v))


def norm01(x: np.ndarray) -> np.ndarray:
    lo, hi = float(np.min(x)), float(np.max(x))
    if hi - lo < 1e-9:
        return np.zeros_like(x)
    return (x - lo) / (hi - lo)


def category_dist(role: str, energy: float, pull: float, frac: float | None = None) -> float:
    if role == "flyover":
        lo, hi = DIST_FLY
        d = lo + (hi - lo) * (0.72 if frac is None else frac)
    elif role == "wide":
        lo, hi = DIST_WIDE
        d = lo + (hi - lo) * 0.45
    elif role == "macro":
        lo, hi = DIST_MACRO
        d = lo + (hi - lo) * (0.85 - 0.3 * energy)
    else:
        lo, hi = DIST_READ
        d = lo + (hi - lo) * (0.75 - 0.45 * energy)
    return round(d * pull, 1)


def pick_curve(
    i: int,
    start: float,
    prev_shot_t: float,
    prev_vocal_end: float,
    e_vocal: float,
    section: str,
    prev_section: str | None,
    zolly_used: int,
    peak_t: float | None,
) -> tuple[str, str]:
    """Grammar kamera berbasis frasa musik, bukan tiap kick.

    zolly   : puncak vokal terpilih (maks 4/video) — Hitchcock dolly-zoom
    whip    : pergantian act / jeda napas vokal > 1.2 s — lateral, TANPA zoom
    snapOut : baris pertama — dive dari wide ke read
    float   : sisanya — drift, bukan cut

    Catatan penting: rol dist tidak pernah "wide" di tengah lagu. Perubahan
    jarak (zoom) hanya lewat snapOut pembuka, zolly puncak, dan pull-back outro.
    Whip hanya menggeser yaw, jadi tidak ada zoom pulang-pergi yang terbaca
    seperti jedag-jedug.
    """
    act_boundary = prev_section is not None and section != prev_section
    vocal_gap = start - prev_vocal_end
    hold = start - prev_shot_t
    if i == 0:
        return "snapOut", "read"
    if act_boundary or vocal_gap > 1.2 or hold > 2.6:
        return "whip", "read"
    if peak_t is not None and abs(start - peak_t) <= 1.2 and zolly_used < 4:
        return "zolly", "macro"
    return "float", "read"


def build_plan(cfg: dict, audio: Path, job_cfg: dict, mode: str, pull: float) -> tuple[dict, dict]:
    lines = cfg.get("lines") or []
    if not lines:
        die("songConfig.json tidak punya lines — jalankan gen_song_config.py dulu")
    duration = float(cfg.get("durationSeconds") or 0)
    if duration <= 1:
        die("durationSeconds tidak masuk akal")

    samples = decode_audio(audio)
    bands = band_energy(samples)
    vocal = smooth(bands["vocal"], 9)
    low = smooth(bands["low"], 5)
    flux = np.maximum(0.0, np.diff(smooth(bands["total"], 3), prepend=bands["total"][0]))
    bpm, phase = detect_bpm(flux)

    v_n = norm01(vocal)
    l_n = norm01(low)
    eps = 1e-9
    flat = 1.0 - np.abs(np.diff(v_n))  # 1.0 = audio stabil (bukan transient)
    flat_n = smooth(np.clip(flat, 0, 1), 11)
    fps = FPS_ENV

    def window(start_s: float, end_s: float) -> tuple[float, float, float]:
        a = max(0, int(start_s * fps))
        b = min(v_n.size, max(a + 1, int(end_s * fps)))
        return float(v_n[a:b].mean()), float(l_n[a:b].max()), float(flat_n[a:b].mean())

    shots: list[dict] = []
    n = len(lines)
    job_mode = str(job_cfg.get("cam_mode") or mode or "auto").lower()
    bold = job_mode != "calm"
    amp = 1.0 if bold else 0.62

    # Shot pembuka: reveal lebar monitor (act 1), lalu dive saat vokal masuk.
    # Dive pembuka sengaja TIDAK dari flyover penuh (0.72 x DIST_FLY = 750 world):
    # travel 750->333 dalam 2.8 s, walau sudah smootherstep, masih ~1.3%/frame
    # di 30 fps. 0.30 x DIST_FLY memberi travel ~320 world -> ~0.98%/frame,
    # di bawah ambang "menyentak" 1%/frame, dan editor tetap terbaca sejak awal.
    shots.append(
        {
            "t": 0.0,
            "curve": "snapOut",
            "dist": category_dist("flyover", 0.0, pull, frac=OPEN_FLYOVER_FRAC),
            "yaw": round(-9.0 * amp, 2),
            "pitch": round(-5.5 * amp, 2),
            "roll": round(-2.0 * amp, 2),
            "fov": 38.0,
            "trackX": 0.3,
            "section": "act1-hook",
            "hold": "reveal monitor",
        }
    )

    # Zona puncak: baris dengan energi vokal tertinggi, wajib terpisah
    # >= 12% durasi supaya tidak menumpuk jadi jedag-jedug.
    scored = []
    for j, ln in enumerate(lines):
        s0 = float(ln.get("startMs", 0)) / 1000.0
        s1 = float(ln.get("endMs", s0 + 0.5)) / 1000.0
        ev, el, _ = window(s0, s1)
        scored.append((ev * 0.8 + el * 0.2, s0, j))
    peak_times: list[float] = []
    for score, t0, _j in sorted(scored, reverse=True):
        if len(peak_times) >= 4:
            break
        if all(abs(t0 - q) >= duration * 0.12 for q in peak_times) and t0 > duration * 0.12:
            peak_times.append(t0)
    peak_times.sort()

    peaks: list[tuple[float, float]] = []
    zolly_used = 0
    prev_vocal_end = 0.0
    prev_section: str | None = "act1-hook"
    for i, line in enumerate(lines):
        start = float(line.get("startMs", 0)) / 1000.0
        end = float(line.get("endMs", start + 0.5)) / 1000.0
        e_vocal, e_low, e_flat = window(start, end)
        frac = (i + 1) / n
        section = (
            "act1-hook"
            if frac <= 0.22
            else "act2-flow"
            if frac <= 0.5
            else "act3-drop"
            if frac <= 0.78
            else "act4-outro"
        )

        # Kamera mendarat sedikit sebelum kata pertama baris ini.
        t = max(0.0, start - (0.12 + 0.1 * e_vocal))
        if t >= duration - 0.25:
            break
        create = (not shots) or (t - shots[-1]["t"] >= MIN_SHOT_GAP)

        if create:
            peak_t = next((q for q in peak_times if abs(start - q) <= 1.2), None)
            curve, role = pick_curve(
                i, start, shots[-1]["t"], prev_vocal_end, e_vocal, section,
                shots[-1].get("section"), zolly_used, peak_t
            )
            if curve == "zolly":
                zolly_used += 1
            elif curve == "snapOut" and i > 0:
                role = "macro" if e_vocal > 0.5 else "read"

            dist = category_dist(role, e_vocal, pull)
            sign = -1 if shots[-1]["yaw"] >= 0 else 1
            yaw = clamp(sign * (6.0 + 18.0 * e_vocal * amp) * amp, -MAX_YAW, MAX_YAW)
            pitch = clamp((-3.5 + 8.0 * e_low) * (amp if sign > 0 else -amp), -13.0, 17.0)
            roll = clamp(sign * (1.2 + 3.4 * e_vocal) * amp, -MAX_ROLL, MAX_ROLL)
            fov = 47.5 if curve == "zolly" else 37.0 + 4.0 * (1 - e_vocal)
            fov = clamp(fov, *FOV_RANGE)
            track = 0.92 if dist <= DIST_MACRO[1] else (0.62 if dist <= DIST_READ[1] else 0.33)

            shots.append(
                {
                    "t": round(t, 3),
                    "curve": curve,
                    "dist": dist,
                    "yaw": round(yaw, 2),
                    "pitch": round(pitch, 2),
                    "roll": round(roll, 2),
                    "fov": round(fov, 1),
                    "trackX": track,
                    "section": section,
                    "line": line.get("key") or line.get("id"),
                    "energy": round(e_vocal, 3),
                    "flatness": round(e_flat, 3),
                    "hold": (line.get("text") or "")[:34],
                }
            )

        # Baris panjang: satu sub-shot float dengan orbit berlawanan supaya
        # kamera tidak pernah diam > 2.5 s tanpa memakai whip.
        # Jangan taruh sub-shot ini menjelang outro: dulu jaraknya cuma 0.35 s
        # dari pull-back, sehingga zoom-out terakhir menempuh 332->455 world
        # dalam 10 frame (1.9%/frame) — terbaca menyentak di detik terakhir.
        line_len = end - start
        mid = start + line_len * 0.46
        outro_lead = max(MIN_OUTRO_SPAN, duration * 0.055)
        if (
            line_len > 3.0
            and mid - shots[-1]["t"] >= 1.4
            and mid < duration - outro_lead - MIN_PRE_OUTRO_GAP
        ):
            sign_m = -1 if shots[-1]["yaw"] >= 0 else 1
            shots.append(
                {
                    "t": round(mid, 3),
                    "curve": "float",
                    "dist": category_dist("read", e_vocal * 0.8, pull),
                    "yaw": round(clamp(sign_m * (8.0 + 13.0 * e_vocal) * amp, -MAX_YAW, MAX_YAW), 2),
                    "pitch": round(clamp((-3.0 + 7.0 * e_low) * amp, -13.0, 17.0), 2),
                    "roll": round(clamp(sign_m * 2.2 * amp, -MAX_ROLL, MAX_ROLL), 2),
                    "fov": round(clamp(37.0 + 4.0 * e_vocal, *FOV_RANGE), 1),
                    "trackX": 0.55,
                    "section": section,
                    "line": str(line.get("key") or line.get("id")) + "+mid",
                    "energy": round(e_vocal, 3),
                    "hold": "orbit balik (baris panjang)",
                }
            )

        prev_vocal_end = end
        prev_section = section
        if i > 0 and e_vocal > 0.66 and e_low > 0.55:
            peaks.append((start, 1.08 + 0.10 * e_vocal))

    # Outro: pull-back float ringan ke void OLED, bukan freeze dan bukan zoom-out
    # ekstrem. Berhenti di kategori wide (±430) supaya editor tetap terbaca,
    # tidak mengecil jadi 60% di detik-detik terakhir (CTA tetap fokus).
    outro_t = max(shots[-1]["t"] + MIN_SHOT_GAP, duration - max(MIN_OUTRO_SPAN, duration * 0.055))
    if outro_t < duration - 0.15:
        shots.append(
            {
                "t": round(outro_t, 3),
                "curve": "float",
                "dist": category_dist("wide", 0.0, pull),
                "yaw": 0.0,
                "pitch": 3.5,
                "roll": 0.0,
                "fov": 37.0,
                "trackX": 0.28,
                "section": "act4-outro",
                "hold": "pull-back ringan",
            }
        )

    # Impact: maks 12, jarak >= 3.5 s, hanya puncak vokal.
    impacts: list[dict] = []
    for t, s in sorted(peaks):
        if all(abs(t - q["t"]) >= 3.5 for q in impacts) and len(impacts) < 12:
            impacts.append({"t": round(t, 3), "s": round(min(1.35, s), 3)})

    plan = {
        "version": 1,
        "camBold": 1.7 if bold else 1.0,
        "source": {
            "bpm": bpm,
            "beatPhase": phase,
            "mode": "bold" if bold else "calm",
            "camPull": pull,
        },
        "shots": shots,
        "impacts": impacts,
        "forbidden": FORBIDDEN,
    }
    report = {
        "bpm": bpm,
        "phase": phase,
        "shots": len(shots),
        "impacts": len(impacts),
        "curves": {
            c: sum(1 for s in shots if s["curve"] == c)
            for c in ("snapOut", "whip", "zolly", "float")
        },
        "sections": sorted({s.get("section", "?") for s in shots}),
    }
    return plan, report


def validate(plan: dict) -> list[str]:
    """Pelanggaran DOKTRIN = fatal; pelanggaran selera = warning."""
    fatal: list[str] = []
    shots = plan.get("shots") or []
    if not shots:
        return ["camera_plan tanpa shots"]
    for i, s in enumerate(shots):
        if i and s["t"] - shots[i - 1]["t"] < MIN_SHOT_GAP - 1e-6:
            fatal.append(f"shot #{i} hanya {s['t'] - shots[i - 1]['t']:.2f}s setelah shot sebelumnya")
        if abs(s.get("yaw", 0)) > MAX_YAW + 1e-6:
            fatal.append(f"shot #{i} yaw {s['yaw']} > {MAX_YAW}")
        if not -13.0 <= s.get("pitch", 0) <= 17.0:
            fatal.append(f"shot #{i} pitch {s['pitch']} di luar -13..17")
        if abs(s.get("roll", 0)) > MAX_ROLL + 1e-6:
            fatal.append(f"shot #{i} roll {s['roll']} > {MAX_ROLL}")
        if not FOV_RANGE[0] <= s.get("fov", 40) <= FOV_RANGE[1]:
            fatal.append(f"shot #{i} fov {s['fov']} di luar {FOV_RANGE}")
        if not 218.0 <= s.get("dist", 0) <= 840.0:
            fatal.append(f"shot #{i} dist {s['dist']} di luar 218..840")
    impacts = plan.get("impacts") or []
    for a, b in zip(impacts, impacts[1:]):
        if b["t"] - a["t"] < 3.5 - 1e-6:
            fatal.append("impact berdekatan < 3.5s (efek jedag-jedug)")
    if len(impacts) > 12:
        fatal.append(f"{len(impacts)} impact > 12")
    return fatal


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--job", required=True, help="jobs/<nama-job>")
    ap.add_argument(
        "--song-config",
        default="skills/remotion-three-engine/src/data/songConfig.json",
    )
    ap.add_argument("--audio", default="skills/remotion-three-engine/public/vo.mp3")
    ap.add_argument(
        "--out", default="skills/remotion-three-engine/src/data/camera_plan.json"
    )
    ap.add_argument("--mode", default=None, help="calm | bold (default: ikut song_config.json / auto)")
    ap.add_argument("--pull", type=float, default=None, help="skala jarak kamera, mis. 1.12 = sedikit menjauh")
    ap.add_argument("--empty", action="store_true", help="tulis plan kosong (job non-lirik)")
    args = ap.parse_args()

    out = Path(args.out)
    if args.empty:
        write_json(out, {"version": 1, "camBold": 1, "shots": [], "impacts": [], "forbidden": FORBIDDEN})
        print(f"OK camera_plan kosong -> {out} (perilaku template lama)")
        return

    song_cfg = load_json(Path(args.song_config), {}) or {}
    job_cfg = load_json(Path(args.job) / "song_config.json", {}) or {}
    audio = Path(args.audio)
    if not audio.exists() or audio.stat().st_size < 1024:
        die(f"audio tidak ada: {audio}")

    mode = (args.mode or job_cfg.get("cam_mode") or "auto").lower()
    pull = float(args.pull or job_cfg.get("cam_pull") or (1.15 if mode == "calm" else 1.0))
    if pull < 0.8 or pull > 1.6:
        die(f"--pull {pull} di luar 0.8..1.6")

    plan, report = build_plan(song_cfg, audio, job_cfg, mode, pull)
    problems = validate(plan)
    if problems:
        for p in problems:
            print(f"::error::camera_plan: {p}")
        die("kamera melanggar doktrin anti-jedag-jedug / guardrail kamera")

    write_json(out, plan)
    print(
        f"OK camera_plan: {report['shots']} shot · {report['curves']} · "
        f"{report['impacts']} impact · BPM {report['bpm']} (fase {report['phase']}s) · "
        f"mode {report['sections']}"
    )
    for s in plan["shots"]:
        print(
            f"  {s['t']:6.2f}s  {s['curve']:<7} dist {s['dist']:5.1f} "
            f"yaw {s['yaw']:+5.1f} fov {s['fov']:4.1f}  {s.get('hold', '')}"
        )
    print(f"  output: {out}")


if __name__ == "__main__":
    main()