# video-render-farm

Render video di GitHub Actions, bukan di homeserver. Server lokal hanya menyiapkan
folder `jobs/<nama>/`, commit, push, lalu memicu workflow dan mengunduh artifact.

## Cara pakai

```bash
# 1. taruh input di jobs/<nama-job>/, commit, push
git add . && git commit -m "job: <nama-job>" && git push

# 2. picu render (VO Bahasa Indonesia otomatis dari field "vo")
gh workflow run render.yml -f job_name=<nama-job>
# opsi suara: -f voice=id-ID-GadisNeural

# 3. pantau
gh run watch

# 4. unduh hasil
gh run download -n render-<nama-job> -D ~/video-output/
```

Workflow menghasilkan `work/final.mp4` (artifact `render-<nama-job>`) plus artefak
`render-<nama-job>-segments` berisi segmen mentah untuk debug.

## Format input per job

Deteksi otomatis dari file yang ada di folder job. Boleh lebih dari satu jenis
segmen dalam satu job; urutannya: cartoon, kinetic-lyric, manim, ascii.

| File di `jobs/<nama>/` | Renderer | Entry point di runner | Input |
|---|---|---|---|
| `scenes.json` | cartoon + VO | `skills/cartoon-video-maker/scripts/make_video.py render --config ... --out ...` | `{"scenes":[{"kind","dur","vo","sub","hl","bg","badge","lines","ty"}]}` — lihat `jobs/contoh-job/scenes.json` dan `templates/scenes.json` |
| `vo` (di tiap scene) | edge-tts | `scripts/generate_vo.py --scenes ... --config-out work/scenes.vo.json --out-dir work/vo --voice id-ID-ArdiNeural` | Kalimat narasi 6–8 kata. Jika kosong, pakai `sub`. Durasi scene otomatis jadi `durasi VO + 0,85s` |
| `*.lrc` + `*.mp3`/`*.wav` | kinetic-lyric | `skills/kinetic-lyric-video/scripts/render_lyric.py --lrc ... --audio ... --output ... --theme ... --font-dir skills/fonts` | LRC bertimestamp; tema opsional lewat `theme.txt` (`whatsapp`, `imessage`, `terminal`, `vscode`, `notes`) |
| `script.py` (+ `scenes.txt`, `quality.txt`) | manim | `manim -ql script.py Scene1 Scene2` | Class `Scene` di `script.py`; `scenes.txt` berisi nama class satu per baris; `quality.txt` berisi `l`/`m`/`h` |
| `ascii.py` atau `render.py` | ascii | `python3 ascii.py --output ... [--audio ...] [--input ...]` | Skill ascii-video HANYA berisi referensi (tanpa skrip entrypoint), jadi job harus menyediakan skripnya sendiri dengan kontrak CLI di atas |
| `job.sh` (opsional) | override | `bash job.sh SEGMENTS_DIR` | Jika ada, dipakai menggantikan deteksi otomatis |
| `voice.mp3` / `audio.mp3` (opsional) | voiceover | dicampur `amix` oleh `scripts/stitch.sh` | File audio di root folder job |

Catatan: file audio bernama `voice.*` / `audio.*` tidak dipakai sebagai audio lyric,
khusus voiceover. `skills/fonts/` berisi TTF yang dipakai renderer; runner juga
memasang font via apt.

## Voiceover Bahasa Indonesia (cartoon)

Alur di runner GitHub Actions:

1. `edge-tts` membaca `vo` tiap scene dan membuat `work/vo/vo_01.mp3`, dst.
   Suara default `id-ID-ArdiNeural`, bisa diganti `id-ID-GadisNeural` lewat input `voice`.
2. `ffprobe` mengukur duration tiap MP3. `scripts/generate_vo.py` menulis
   `work/scenes.vo.json` dengan `dur = max(dur lama, durasi VO + 0,85s)`, `sub = vo`,
   dan `hl` yang cocok dengan token subtitle. Jadi subtitle tidak terpotong.
3. `vo_track.wav` disusun dengan `adelay` sesuai `start` scene (VO mulai 0,35s
   setelah scene mulai, berakhir 0,5s sebelum scene selesai).
4. `scripts/stitch.sh` menurunkan BGM bawaan ke `0.17` (`BGM_VOLUME` bisa diubah),
   menaikkan VO ke `1.35`, lalu `amix` + `alimiter` dan encode AAC 192k.

Artefak `render-<nama-job>-vo` berisi MP3 per scene, `vo_track.wav`, `timeline.json`,
dan `scenes.vo.json` untuk audit sinkronisasi.

## Struktur

```
.github/workflows/render.yml   workflow_dispatch + install + VO + render + upload
scripts/generate_vo.py         edge-tts per scene + ukur durasi + susun vo_track.wav
scripts/render_segments.sh     deteksi input & panggil renderer (pakai scenes.vo.json)
scripts/stitch.sh              normalisasi 1080x1920@30, concat, amix VO + BGM 0.17
skills/                        salinan 4 skill video + fonts/
jobs/contoh-job/               contoh job (cartoon + VO)
templates/scenes.json          template naskah 3 scene untuk job baru
```

## Batasan

Semua render terjadi di runner Ubuntu GitHub Actions. Jangan jalankan
`make_video.py`, `render_lyric.py`, `manim`, atau encoding ffmpeg berat di
homeserver Celeron N3050 / RAM 1,8 GiB.
