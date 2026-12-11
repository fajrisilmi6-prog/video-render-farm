# Riset Ngatmay AI — 11 Desember 2026

Sumber: analisis publik `https://ngatmayai.com/`, `/tema`, `/playground`, `/galery`, `/api/pg/config`, `/api/gallery`, dan aset JavaScript yang memang dimuat browser. Tidak ada bypass login, panel admin, voucher, atau endpoint privat. `harness.js` (mesin inti) mengembalikan 404, jadi bagian engine tidak diaudit; kesimpulan engine berhenti pada arsitektur dan kontrak yang terlihat.

## Ringkasan

Ngatmay AI adalah generator video vertikal berbasis **director layer**: suara/video → transkrip bertimestamp → rencana adegan → kode scene per segmen → pemeriksaan/perbaikan otomatis → render. Keunggulan utamanya bukan sekadar template, melainkan orkestrasi agar output AI tetap bisa dirender dan diperbaiki.

Untuk `video-render-farm`, render Remotion + GitHub Actions tetap fondasi. Yang layak diambil adalah kontrak data, director layer, QA/repair per scene, dan pengukuran kualitas — bukan memindahkan render berat ke homeserver atau menyalin engine mereka.

## Bukti arsitektur yang terlihat

### 1. Pipeline web

Dari `playground.js`:

1. Audio di-resample ke 16 kHz mono untuk transkripsi dan 48 kHz untuk voice render.
2. `POST /api/pg/transcribe` memakai `whisper-1`, mengembalikan raw transcript, word timing, tiket suara, dan durasi server.
3. `POST /api/pg/timing` mengubah transcript menjadi `segments`; untuk lagu, lirik dapat menjadi hint agar timing vokal lebih tepat.
4. `POST /api/pg/script` mengirim `theme`, `segments`, `duration`, `keywords`, `ticket`, `giliran`, tokoh, produk, arahan, dan voucher. Response berisi `id`, `plans`, `segments`, `keywords`, `variation`, lalu di-polling sampai `scenes` selesai.
5. Setiap scene adalah JavaScript (`sceneN.js`) dengan `file`, `start`, `end`, `transition`, dan opsional `parts`.
6. Job ditulis ke Cache Storage dengan bentuk `job.json + scene*.js + voice.wav + aset`; service worker `/motion/pg-sw.js` hanya melayani `/motion/job/`.
7. Engine yang sama dengan aplikasi Android dimuat dalam iframe `/motion/engine/web.html`; `web_bridge.js` meniru bridge native dan mengirim report/MP4 lewat `postMessage` same-origin.
8. Fase `check` menjalankan seluruh scene dulu. Scene yang gagal diperbaiki maksimal dua putaran; setelah itu render atau refund.

Kontrak `job.json` yang terlihat mencakup `theme`, `voice`, `duration`, `fps`, `segments`, `keywords`, `giliran`, `variation`, `audio.sfx`, `audio.ambience`, dan `scenes`. Opsi tambahan mencakup subtitle, logo, video sumber, layout/mask video, produk, foto, dan tokoh.

### 2. Repair loop yang lebih matang daripada sekadar retry

- Server melakukan pemeriksaan statis dan mengembalikan `issues` per scene.
- Engine memeriksa apakah scene benar-benar bisa dibangun dan melaporkan `res`, `errors`, `misses`, serta `recoverable`.
- `misses` mencatat kata/aset yang diminta naskah tetapi belum tersedia di pustaka tema; ini menjadi backlog aset.
- Perbaikan dikirim lewat `/api/pg/fix` dengan kode scene dan error. Untuk scene bersegmen, hanya `part` yang rusak diganti.
- Jika jumlah scene rusak bertambah setelah perbaikan, kode dikembalikan ke versi sebelumnya.
- Jika seluruh kegagalan `recoverable`, video tetap dibuat dengan gerakan kecil yang dilewati. Jika tidak, menit voucher dikembalikan.

Pola penting: **generate → validate → targeted repair → regression guard → render**. Jangan regenerate seluruh video karena satu scene rusak.

### 3. Media understanding di perangkat

`playground_media.js` memperlihatkan beberapa teknik yang berguna untuk template edit-video:

- Salinan video dibuat H.264, sisi pendek maksimal 720 px, maksimal 30 fps, GOP 10, tanpa audio.
- Dekode utama memakai `mp4box.js` + WebCodecs `VideoDecoder`, membaca semua frame tanpa bergantung playback; fallback memakai playback + `requestVideoFrameCallback`.
- MediaPipe Selfie Segmenter membuat mask orang. Format `NGM1`: 10 fps, sisi panjang 256 px, kuantisasi 17 level, zlib per 20 frame.
- MediaPipe Face Detector dan PP-OCRv4 via ONNX Runtime memindai letak wajah dan teks. Hasilnya dipakai agar subtitle/overlay tidak menutupi wajah atau teks yang sudah ada.
- Subtitle otomatis dimatikan jika video sumber sudah memiliki subtitle.
- Encode memakai WebCodecs + `mp4-muxer`; warna BT.709 diisi bila `VideoFrame` dari canvas tidak membawa metadata warna.
- MP4 panjang dikirim sebagai potongan `ArrayBuffer` transferable berdasarkan posisi, bukan base64 utuh. Ini menghindari lonjakan memori tab.

### 4. Podcast dua pembicara

Server dapat memberi `raw.suara` berisi label pembicara per kata (`0`, `1`, atau ragu), jumlah suara, porsi bicara, dan estimasi gender/nada. Browser:

- memetakan transcript yang sudah disunting ke kata Whisper memakai alignment dynamic programming;
- memakai mayoritas >= 60% untuk menentukan pembicara per baris;
- menggabungkan run pendek (<2 kata) agar tidak salah potong di tengah kalimat;
- mengizinkan koreksi manual per baris dan tombol tukar A/B;
- meneruskan `giliran` ke director agar mulut dan kamera mengikuti pembicara.

Ini relevan untuk template dialog dua karakter, podcast, dan berita dua host.

### 5. Quality estimator yang bisa diuji terpisah

`pg_kualitas.js` memisahkan fungsi murni dari pengukuran browser. Deteksi perangkat memakai RAM, core, GPU renderer, benchmark WebGL singkat, dan dukungan encoder hardware 720p/1080p.

- Setelan awal: lemah = 480p/24, sedang = 720p/30, kuat = 1080p/30; 60 fps tidak direkomendasikan otomatis.
- Setelah fase check, engine mengukur `ms/frame` nyata pada video tersebut.
- Estimasi render memperhitungkan luas piksel, bagian waktu yang tidak bergantung resolusi, encoder software, durasi, dan fps.
- Batas tunggu = `max(120 detik, 3 x durasi video)`; kualitas diturunkan bila melewati batas.
- Hasil render nyata (`renderSec`, `msCek`, kualitas awal/akhir, encoder, ukuran) dilaporkan kembali untuk kalibrasi.

Untuk farm saat ini, konsep yang berguna adalah **telemetri render + estimasi biaya per job**, meskipun render tetap di GitHub Actions.

### 6. Produk, tema, dan model bisnis

`/api/pg/config` saat diakses memuat 24 tema, sedangkan halaman tema menyebut 22 dan beranda delapan gaya. Ini menunjukkan pemasaran bisa tertinggal dari config; untuk kita, config harus menjadi SSOT.

Kategori dan jumlah saat ini: 9 3D Motion, 7 Motion Graphic, 4 Edit Video, 2 Lirik Musik; config juga memuat dua tema musik (`music_beat`, `kode_lirik`) di luar hitungan kategori yang tampil di halaman tema.

Tema yang paling relevan untuk farm:

- **Kinetic Explainer (`mgtext`)** — tipografi, ikon, grafik, kartu poin.
- **Story Telling (`video_podcast`)** — video narasi diedit dengan kartu konteks dan cutaway motion.
- **Creator Kit (`creator_kit`)** — warna merek, font, judul, subtitle, dan grade berbeda per video.
- **Widget Morph (`widget_morph`)** — 62 widget UI yang berubah dengan transisi pegas.
- **Buku Sketsa (`buku_sketsa`)** — gambar tangan di buku tulis; dirilis 10 Des 2026.
- **Diorama Tekno (`diorama_tekno`)** — objek 3D muncul saat disebut narasi.
- **Chat Pop / Arsip Fakta / Kliping Zine** — format kontekstual untuk chat, fakta, dan kolase.

Harga config: 30 menit/Rp49.000/3 hari, 60 menit/Rp79.000/5 hari, 90 menit/Rp99.000/7 hari, 180 menit/Rp159.000/14 hari. Beranda hanya menampilkan tiga paket pertama. Voucher tanpa akun dan langganan; menit dikembalikan jika naskah gagal. Privasi: suara hanya dikirim sementara untuk transkripsi, video/foto/hasil tidak disimpan server.

Galeri memakai video penuh di bucket privat dengan signed URL, tetapi kartu awal memutar **potongan 15 detik, 540p, 30 fps, tanpa audio**. Video penuh baru dimuat saat diketuk; autoplay berhenti saat keluar viewport dan mode hemat data dihormati.

## Yang layak diadopsi ke video-render-farm

### Prioritas 1 — Director plan sebagai kontrak eksplisit

Tambahkan artefak job opsional `director_plan.json`:

```json
{
  "version": 1,
  "theme": "explainer",
  "duration": 62.4,
  "fps": 30,
  "segments": [{"start": 0, "end": 4.2, "text": "...", "words": []}],
  "scenes": [
    {
      "id": "s01",
      "type": "hook",
      "start": 0,
      "end": 2.5,
      "component": "HeroNumber",
      "assets": ["maskot_fajri"],
      "transition": "cut"
    }
  ],
  "variation": {"palette": "lime", "seed": 11},
  "audio": {"bgm_db": -16, "sfx_db": -20}
}
```

Generator mengisi plan; renderer hanya mengeksekusi plan. Plan dapat divalidasi tanpa render dan menjadi bahan review `/desain`.

### Prioritas 2 — QA dan repair per scene

- Validator statis: durasi, overlap scene, safe zone, aset hilang, font, audio, dan pelanggaran determinisme.
- Hasil validasi per scene disimpan sebagai JSON, bukan hanya log terminal.
- Saat gagal, AGY memperbaiki scene terkait saja; jangan regenerate semua scene.
- Simpan versi sebelumnya dan hitung jumlah error sebelum/sesudah; perbaikan yang memperburuk harus revert.
- Pisahkan `recoverable` dan fatal. Kegagalan kecil boleh fallback; kegagalan struktural menghentikan publish.
- Kumpulkan `misses` (objek/ikon/aksi yang diminta tapi tidak ada) ke backlog aset.

### Prioritas 3 — Transcript dan timing sebagai layanan bersama

Untuk job narasi, simpan satu hasil transkripsi berisi segmen dan word timing, lalu pakai ulang untuk subtitle, director plan, kamera, SFX, dan perbaikan transcript. Untuk lagu, sediakan hint lirik dan fallback estimasi waktu bila vokal sulit dikenali. Untuk dialog dua orang, tambahkan speaker label per kata dan mayoritas per baris.

Ini melengkapi `gen_camera_plan.py`, bukan menggantikannya.

### Prioritas 4 — Variant visual yang config-driven

Pisahkan `template` (komponen terkunci) dari `variant` (palet, font, gaya subtitle, seed, tipe kartu, CTA). Tambahkan metadata `rilis`, kategori, dan kompatibilitas bahan (`voice`, `video`, `music`) agar tema baru tidak mengotori template lama. Jangan mengubah hierarki master DESIGN.md; varian baru harus opt-in per job.

Kandidat varian eksperimental:

- subtitle kata-aktif kuning untuk template non-editorial;
- cutaway fullscreen untuk langkah/perbandingan;
- deteksi wajah/teks pada footage agar overlay tidak menutupinya;
- widget morph untuk tutorial aplikasi;
- SFX berdasarkan kejadian scene (`check`, `coin`, `error`, `transition`), bukan hanya timeline tetap.

### Prioritas 5 — Telemetri dan galeri internal

Catat per render: tema, durasi, fps, resolusi, ukuran output, waktu render, tahap gagal, dan jumlah perbaikan. Gunakan untuk memilih preset GitHub Actions dan mendeteksi regresi. Buat klip internal 15 detik/540p untuk review cepat; video final tetap penuh dan hanya diunggah saat publish.

## Yang tidak perlu ditiru

1. **Render di browser pengguna sebagai pengganti farm.** Untuk kebutuhan kita, GitHub Actions lebih terukur dan tidak membebani RAM 1,8 GiB.
2. **Voucher kedaluwarsa sebagai satu-satunya akses.** Tanpa akun memang sederhana, tetapi pemulihan dan histori lemah.
3. **Klaim angka pemasaran di banyak tempat.** Homepage, halaman tema, dan config tidak sinkron.
4. **Satu file JavaScript raksasa untuk semua logika.** `playground.js` sekitar 195 KB; bagus untuk dipelajari, tetapi farm harus menjaga modul/test terpisah.
5. **60 fps otomatis.** Biaya render naik tajam; 30 fps tetap default produksi.

## Usulan urutan implementasi

1. `director_plan.json` + validator + dokumentasi kontrak.
2. Telemetri render JSON dari workflow.
3. Repair per scene dengan regression guard dan `misses` log.
4. Transcript cache + word timing + speaker label untuk podcast/duo.
5. Varian visual opt-in berdasarkan bukti render, bukan mengganti standar master sekaligus.

Referensi publik utama: `https://ngatmayai.com/`, `https://ngatmayai.com/tema`, `https://ngatmayai.com/playground`, `https://ngatmayai.com/api/pg/config`, dan `https://ngatmayai.com/api/gallery`.