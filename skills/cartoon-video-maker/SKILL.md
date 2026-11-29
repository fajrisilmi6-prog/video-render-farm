---
name: cartoon-video-maker
description: Bikin video animasi kartun vertikal 9:16 (TikTok/Reels/Shorts) berkarakter maskot kotak, lengkap dengan judul membal, subtitle kata-per-kata, transisi, musik dan efek suara sintetis. Pakai saat user minta video kartun, video tips, atau video animasi pendek tanpa skill animasi.
version: 1.0.0
platforms: [macos, linux]
---

# Cartoon Video Maker

Membuat MP4 vertikal (576x1024, 30 fps) dari file config JSON. Semua digambar dengan kode (Pillow + numpy) lalu dirakit ffmpeg. Tidak butuh internet, GPU, atau API video.

## Kapan dipakai
User minta video kartun/animasi pendek (15–45 detik), misalnya tips, edukasi, promo, atau cerita singkat, dengan gaya motion graphic 2D yang hidup dan tidak kaku.

## Persiapan (sekali saja)
1. Cek `ffmpeg -version`. Jika tidak ada, pasang lewat package manager (apt/brew).
2. Cek `python3 -c "import PIL, numpy"`. Jika gagal: `pip install pillow numpy`.
3. Font: script mencari Poppins-Bold lalu DejaVu Sans Bold. Untuk font lain, set env `VIDEO_FONT=/path/font-bold.ttf`.
4. Smoke test: `python3 {skill_dir}/scripts/make_video.py test --sheet /tmp/sheet.jpg`. Harus membuat `sheet.jpg` tanpa error.

## Alur kerja
1. **Tulis naskah dulu.** Tentukan 4–7 adegan, masing-masing 3–4.5 detik, satu pesan per adegan. Subtitle pendek, bahasa santai sesuai bahasa user.
2. **Buat config** `scenes.json` di folder kerja. Format dan arti `kind` ada di `references/scene-schema.md`. Contoh lengkap: `examples/scenes_tips_ngantuk.json`.
   - Adegan 1 sebaiknya `sleepy` atau `stretch` sebagai hook, adegan terakhir `wave` untuk ajakan simpan/bagikan.
   - Pilih warna `bg` berbeda per adegan, tetap gelap supaya teks putih dan kuning terbaca.
3. **Cek tampilan dulu** (cepat, tanpa render penuh):
   `python3 {skill_dir}/scripts/make_video.py test --config scenes.json --sheet sheet.jpg`
   Lihat `sheet.jpg`. Perbaiki teks yang keluar layar, judul yang tabrakan, atau subtitle yang terlalu panjang.
4. **Render penuh:**
   `python3 {skill_dir}/scripts/make_video.py render --config scenes.json --out video.mp4`
   Kecepatan sekitar 4 frame/detik di 1 CPU, jadi video 23 detik butuh sekitar 3 menit. Jalankan sebagai proses background (misalnya `setsid nohup ... &`) dan pantau lognya, jangan blokir terminal.
5. **Verifikasi hasil:** `ffprobe` durasi dan resolusi, ambil beberapa frame dengan ffmpeg untuk dicek sekilas, lalu kirim `video.mp4` ke user.

## Hal yang perlu dijujurkan ke user
- Hasilnya animasi 2D bergaya motion graphic, bukan render 3D.
- Tidak ada voice over. Audio hanya musik dan efek suara sintetis. Kalau user punya rekaman suara, mix dengan ffmpeg: `ffmpeg -i video.mp4 -i suara.mp3 -filter_complex "[0:a]volume=0.35[m];[1:a]volume=1.2[v];[m][v]amix=inputs=2:duration=first" -c:v copy out.mp4`.

## Pitfall
- Teks terlalu panjang akan melebihi 576 px. Kecilkan ukuran di `lines` atau pecah baris.
- `hl` harus sama persis dengan kata di `sub`, termasuk koma dan titik.
- Render yang dijalankan di foreground bisa mati kalau terminal/timeout habis. Selalu pakai background.
- Jangan edit `scripts/make_video.py` kecuali menambah `kind` baru. Perubahan visual biasanya cukup lewat config.
