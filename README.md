# video-render-farm

Render video di GitHub Actions, bukan di homeserver. Server lokal hanya menyiapkan
folder `jobs/<nama>/`, commit, push, lalu memicu workflow dan mengunduh artifact.

## Cara pakai

```bash
# 1. taruh input di jobs/<nama-job>/, commit, push
git add . && git commit -m "job: <nama-job>" && git push

# 2. picu render
gh workflow run render.yml -f job_name=<nama-job>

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
| `scenes.json` | cartoon | `skills/cartoon-video-maker/scripts/make_video.py render --config ... --out ...` | `{"scenes":[{"kind","dur","bg","badge","lines","ty","sub","hl"}]}` — lihat `skills/cartoon-video-maker/references/scene-schema.md` |
| `*.lrc` + `*.mp3`/`*.wav` | kinetic-lyric | `skills/kinetic-lyric-video/scripts/render_lyric.py --lrc ... --audio ... --output ... --theme ... --font-dir skills/fonts` | LRC bertimestamp; tema opsional lewat `theme.txt` (`whatsapp`, `imessage`, `terminal`, `vscode`, `notes`) |
| `script.py` (+ `scenes.txt`, `quality.txt`) | manim | `manim -ql script.py Scene1 Scene2` | Class `Scene` di `script.py`; `scenes.txt` berisi nama class satu per baris; `quality.txt` berisi `l`/`m`/`h` |
| `ascii.py` atau `render.py` | ascii | `python3 ascii.py --output ... [--audio ...] [--input ...]` | Skill ascii-video HANYA berisi referensi (tanpa skrip entrypoint), jadi job harus menyediakan skripnya sendiri dengan kontrak CLI di atas |
| `job.sh` (opsional) | override | `bash job.sh SEGMENTS_DIR` | Jika ada, dipakai menggantikan deteksi otomatis |
| `voice.mp3` / `audio.mp3` (opsional) | voiceover | dicampur `amix` oleh `scripts/stitch.sh` | File audio di root folder job |

Catatan: file audio bernama `voice.*` / `audio.*` tidak dipakai sebagai audio lyric,
khusus voiceover. `skills/fonts/` berisi TTF yang dipakai renderer; runner juga
memasang font via apt.

## Struktur

```
.github/workflows/render.yml   workflow_dispatch + install + render + upload
scripts/render_segments.sh     deteksi input & panggil renderer
scripts/stitch.sh              normalisasi 1080x1920@30, concat, amix voiceover
skills/                        salinan 4 skill video + fonts/
jobs/contoh-job/               contoh job (cartoon)
```

## Batasan

Semua render terjadi di runner Ubuntu GitHub Actions. Jangan jalankan
`make_video.py`, `render_lyric.py`, `manim`, atau encoding ffmpeg berat di
homeserver Celeron N3050 / RAM 1,8 GiB.
