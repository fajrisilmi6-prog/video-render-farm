---
name: kinetic-lyric-video
description: "Use when converting LRC + audio into 9:16 lyric videos."
version: 1.0.0
metadata:
  hermes:
    tags: [video, lyrics, ffmpeg, pillow, vertical]
---

# Kinetic Lyric Video

Membuat video lirik vertikal 1080x1920, 30 fps, MP4 dari file lirik LRC (`.lrc` / `.txt`) dan audio (`.mp3` / `.wav`). Lima tema: chat WhatsApp dark, iMessage iOS, terminal CRT Linux, editor VS Code, dan notes minimalis. Resep menambah tema ada di `references/theme-authoring.md`.

## Kapan dipakai

Saat pengguna meminta video lirik, video quote bergerak, "lyric video vertikal", atau mengubah file `.lrc` + audio menjadi `.mp4` untuk Reels/TikTok/Shorts.

## Pemetaan permintaan bahasa alami ke `--theme`

| Kalimat pengguna | Argumen |
|---|---|
| "gaya WA", "chat pacar", "bubble chat", "dark chat", "seperti screenshot WhatsApp" | `--theme whatsapp` |
| "gaya iMessage", "iOS", "iPhone", "bubble biru", "chat Apple" | `--theme imessage` |
| "gaya hacker", "linux", "terminal", "hijau hitam", "kode CRT" | `--theme terminal` |
| "gaya ngoding", "VS Code", "editor kode", "syntax highlight" | `--theme vscode` |
| "gaya estetik", "galau", "minimalis", "notes", "catatan kertas" | `--theme notes` |

Jika tidak ada petunjuk gaya, pakai `--theme whatsapp` (default). Jangan menanyakan tema jika pengguna sudah menyebut salah satu kata kunci di atas.

## Perintah

```bash
python3 scripts/render_lyric.py \
  --lrc /path/lagu.lrc \
  --audio /path/lagu.mp3 \
  --output /path/lagu.mp4 \
  --theme whatsapp
```

Argumen wajib: `--lrc`, `--audio`, `--output`. Argumen opsional: `--theme` (default `whatsapp`), `--duration DETIK` (memotong render, berguna untuk tes 5 detik), `--font-dir DIR` (direktori TTF, pisahkan beberapa dengan `:`), `--ffmpeg PATH`.

Contoh tes cepat lima detik:

```bash
python3 scripts/render_lyric.py --lrc contoh.lrc --audio contoh.mp3 --output tes.mp4 --theme notes --duration 5
```

## Dependensi

```bash
sudo apt-get install -y ffmpeg python3-pil fonts-dejavu-core fonts-liberation fonts-noto-color-emoji
```

Jika tidak ada akses sudo, unduh paket `.deb` dengan `apt-get download` lalu `dpkg-deb -x` ke direktori lokal, lalu berikan `--font-dir` dan `PYTHONPATH`/`LD_LIBRARY_PATH` ke direktori hasil ekstraksi.

## Aturan performa (wajib)

- DILARANG headless browser (Playwright/Puppeteer/Selenium). Tidak ada Chromium, tidak ada screenshot HTML.
- Render murni Python 3 + Pillow. Tiap frame dikirim sebagai buffer RGB24 mentah ke `ffmpeg` lewat `subprocess.Popen(stdin=PIPE)`.
- Tidak menulis file gambar per frame. Satu frame diubah ke `bytes` langsung di pipe.
- Parameter encode tetap: `-c:v libx264 -preset veryfast -crf 23 -pix_fmt yuv420p -threads 2 -c:a aac -b:a 192k -shortest`. Tambahan `-tune zerolatency -filter_threads 1 -filter_complex_threads 1` memotong antrean frame encoder/filter, `-x264-params ref=1:frame-threads=1:sliced-threads=1:threads=1` membatasi buffer lookahead x264, `-thread_queue_size 1` pada kedua input, serta `-probesize 32768 -analyzeduration 0` pada input video mencegah ffmpeg membangun antrean decode besar. Tanpa flag ini RSS gabungan melebihi 250 MB pada mesin uji.
- `stderr` ffmpeg diarahkan ke file log, bukan `PIPE`, agar tidak deadlock saat render panjang.
- Font dan background statis dibuat sekali lalu ditempel ke satu buffer frame yang dipakai ulang; setelah `stdin.write(...)` hapus `payload` dan `frame` tiap iterasi. Cache hasil bungkus teks untuk baris lengkap saat inisialisasi; hanya baris aktif yang sedang diketik yang perlu dibungkus ulang per frame.
- Target memori di bawah 250 MB pada Celeron N3050 / RAM 1,8 GB Debian 13 headless.

## Format LRC yang didukung

```lrc
[ti:Judul Lagu]
[ar:Nama Artis]
[00:00.50]Baris pertama
[00:03.20]Baris kedua
[00:05.00][00:10.00]Baris yang diulang
```

Beberapa timestamp per baris didukung. Baris tanpa timestamp dibagi 4 detik setiap baris. Metadata `ti` dipakai sebagai nama chat/judul dan inisial avatar, `ar` sebagai informasi artis.

## Cara kerja

1. `render_lyric.py` membaca metadata dan timestamp LRC, lalu menentukan durasi audio via `ffprobe` (kecuali `--duration` diberikan).
2. Modul di `scripts/themes/` bertugas menggambar satu frame. Tiap tema punya `class Theme` dengan `build_background()` dan `draw(frame, t, ctx)`.
3. `ctx` berisi indeks baris aktif, lamanya baris berjalan, status `typing`, dan jumlah karakter yang sudah muncul, sehingga animasi konsisten antar tema.
4. Frame RGB24 dialirkan ke ffmpeg, audio di-mux dari file asli.

## Verifikasi

Selalu jalankan render 3 sampai 5 detik untuk setiap tema sebelum mengirim hasil: periksa exit code, `ffprobe` (h264, 1080x1920, 30/1, jumlah frame), dan ambil satu frame pada ~2,2 detik untuk inspeksi visual. Untuk memantau RSS gabungan tanpa `/usr/bin/time`, sampling `/proc/<pid>/status` untuk PID renderer dan child ffmpeg (lihat `VmRSS`). Prosedur lengkap dan daftar kesalahan layout yang sering lolos dari render sukses ada di `references/visual-qa.md`.

## Struktur

```
kinetic-lyric-video/
├── SKILL.md
├── references/
│   └── visual-qa.md
└── scripts/
    ├── render_lyric.py
    └── themes/
        ├── __init__.py
        ├── base.py
        ├── whatsapp.py
        ├── imessage.py
        ├── terminal.py
        ├── vscode.py
        └── notes.py
```
