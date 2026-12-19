---
name: templateviral-cloud-render
description: Render templateviral.web.id templates via cloud API.
---

Render template templateviral.web.id (engine `alight-motion` / `am`) lewat API cloud situs itu sendiri (`vast-render-prod`), dari host lokal. Tidak ada render lokal, tidak ada Playwright UI, tidak ada admin route.

## Tool

`scripts/tv_cloud_render.py` (salinan dari `~/video-render-farm/tools/tv_cloud_render.py`). Butuh Python 3 stdlib + `ffprobe` untuk info media (opsional).

```
python3 scripts/tv_cloud_render.py <templateId> --template-info
python3 scripts/tv_cloud_render.py <id> out.mp4 --fps 60 --size 1080x1920 --bitrate 4800000
python3 scripts/tv_cloud_render.py <id> out.mp4 --fps 60 \
  --slot data/templates/<id>/media/slot-1.jpg=foto1.png \
  --slot data/templates/<id>/media/slot-2.jpg=foto2.png \
  --slot data/templates/<id>/media/slot-3.jpg=foto3.png
```

Flag: `--fps N` (default 30), `--size WxH` (default `1080x1920`), `--bitrate B` (default skala CapCut: 5,3 Mbps @1080, cap 18 Mbps), `--slot KEY=PATH` (repeatable), `--text KEY=TEXT` (repeatable), `--template-info` (print slot/text + durasi lalu exit), `--poll-timeout` (default 420 s).

## Alur wajib

1. `--template-info <id>` → dapat `engine`, `meta` (width/height/fps/duration), daftar slot (`data/templates/<id>/media/slot-N.jpg` + start time µs), `texts`. Jangan asumsikan nama slot atau durasi — cek dulu; template 208 native 720×1280 dengan 3 slot di 0 / 4,0 / 9,8 s, template 111 1080×1920 di 0 / 4,5 / 8,3 s.
2. Petakan tiap foto user ke slot key persis dari `--template-info`. Foto > 8 MiB di-upload chunked (`PIECE = 8 << 20`).
3. Render. Waktu normal: queue 15–30 s, render 20–30 s, total ±35–45 s. Poll `GET /api/render/jobs/<id>` sampai `state=done`, lalu unduh `/result`.
4. Verifikasi isi: ekstrak frame di tengah tiap slot (`ffmpeg -ss <t> -frames:v 1 -vf scale=108:192`), korelasi grayscale vs foto sumber. Frame yang kena zoom/pan template bisa turun ke 0,5–0,85 — masih jauh di atas slot lain (<0,25). Kalau korelasi slot salah rendah, cek beberapa `t` dalam slot itu.
5. Laporkan ke user: job id, resolusi, fps, jumlah frame, durasi, codec, ukuran file, dan rentang waktu tiap slot.

## Endpoint (terverifikasi 2026-12-19)

- `GET /api/t/<id>/job` — definisi job/template (slot, texts, meta, engine).
- `POST /api/render/blobs/check` body `{"hashes":[sha256]}` → `{"missing":[...]}`.
- `GET /api/render/blobs/<sha>/part` → offset yang sudah ada (`have`).
- `PUT /api/render/blobs/<sha>?offset=<have>&total=<size>` body biner `application/octet-stream` → `{"ok":true,"have":...,"total":...,"done":true}`.
- `POST /api/render/jobs` body `{"templateId":"<id>","mode":"export","output":{"width":1080,"height":1920,"fps":60,"bitrate":12000000},"slots":{"<key>":{"sha":"...","kind":"photo","type":"image/jpeg","info":{"width":..,"height":..}}},"texts":{...}}`.
- `GET /api/render/jobs/<id>` — state, progress, meta hasil, error.
- `GET /api/render/jobs/<id>/result` — MP4 (`video/mp4`).

Header wajib: `user-agent` Chrome 131 X11 Linux, `origin: https://templateviral.web.id`, `referer: https://templateviral.web.id/`. Tanpa itu ditolak/404.

## Pitfalls

- **Limit lampiran Discord 20 MB** (bukan 10 MiB): file >20 MB gagal kirim dengan pesan `exceeds Discord's 20 MB upload limit`. Untuk video 1080×1920 60 fps ±15 s, `--bitrate 4800000` menghasilkan ±9,2 MB. Verifikasi dulu `stat -c %s` sebelum kirim.
- Blob di-cache by sha256 — render ulang dengan foto sama tidak upload ulang, langsung mulai job.
- `--fps` dan `--bitrate` request benar-benar dipakai (60 fps → 903 frame untuk 15,07 s), bukan cuma `meta.fps` template.
- `output.fps` request boleh beda dari `meta.fps` template; durasi mengikuti template (`duration_s`).
- Jangan render video template mentah (stok) lalu kirim ke user — itu keluhan "ini mah templatenya". Selalu isi slot dengan aset user dulu.
- API render publik tidak butuh auth; jangan menyimpan cookie/sesi situs di skill.
