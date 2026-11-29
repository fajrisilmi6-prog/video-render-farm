# Visual QA untuk video lirik frame-by-frame

Pakai referensi ini setelah render pendek berhasil. Exit code 0 hanya membuktikan pipeline encode jalan; semua bug di bawah pernah tetap tampil di video yang valid.

## Prosedur

1. Render tiap tema dengan `--duration 5` dan nama output berbeda, misalnya `tes_whatsapp.mp4`, `tes_terminal.mp4`, `tes_vscode.mp4`, `tes_notes.mp4`.
2. Periksa metadata dengan `ffprobe -v error -show_entries stream=codec_type,codec_name,width,height,r_frame_rate,nb_frames:format=duration -of json <mp4>`. Sertakan `codec_type` di `show_entries`, kalau tidak, stream audio ikut dan pemilihan stream video akan gagal.
3. Ekstrak satu frame saat lirik aktif sedang diketik: `ffmpeg -y -loglevel error -ss 2.2 -i <mp4> -frames:v 1 shot_<tema>.png`. Memilih waktu di tengah animasi lebih informatif daripada frame awal yang masih kosong.
4. Muat PNG dengan `vision_analyze` dan tanyakan checks spesifik per tema, bukan "apakah bagus". Ulangi render setelah perbaikan visual, lalu ulangi inspeksi frame yang sama.
5. Sampling RSS dari `/proc/<pid>/status` untuk proses renderer dan child ffmpeg selama render; catat puncak gabungan, bukan RSS salah satu proses saja.

## Aturan layout yang sering terlewat

- Gambar baris hasil bungkus teks dari atas ke bawah: row pertama di `y - (n-1) * line_height`. Menggambar row pertama di baseline dan row berikutnya ke atas membalik urutan baca, sehingga lanjutan kalimat muncul di atas awalnya.
- Nomori baris hasil bungkus dengan indeks baris datar, bukan indeks lirik. Memakai indeks lirik menghasilkan angka duplikat pada dua row dari satu lirik.
- Ratakan nomor baris ke kanan di gutter terpisah dari teks. Menggambar angka di koordinat awal teks membuat digit menimpa glyph pertama.
- Ukur lebar kotak sorotan dari `font.getlength()` baris terpanjang plus padding. Kotak selebar kolom penuh membuat teks keluar di kanan; kotak berbasis font reguler memotong baris aktif yang memakai font tebal lebih besar.
- Beri ekor hanya pada bubble terakhir dari pengirim yang sama. Ekor di semua bubble terlihat seperti stiker placeholder, bukan percakapan.
- Dalam Pillow, `arc(..., 0, 180, ...)` menggambar setengah lingkaran bawah; `180, 360` menggambar tutup atas. Untuk ikon mikrofon, tutup kapsul plus arc bawah; arc atas membuatnya tampak seperti ubur-ubur.
- Beri baterai status bar outline, isian level yang lebih pendek dari outline, dan tonjolan di kanan. Isian hampir sepanjang outline melebur menjadi balok putih padat setelah downscale.
- Samakan sumber waktu jam status bar dan timestamp chat. Jam sistem dengan timestamp dari detik LRC terlihat seperti data dummy yang belum selesai.
- Pakai ukuran font yang sama untuk riwayat dan baris aktif; bedakan hanya warnanya. Ukuran berbeda menggeser lebar tiap karakter monospace dan membuat teks bergetar horizontal saat baris aktif berpindah.
- Pastikan warna scanline cukup berbeda dari background. Delta sangat kecil hilang setelah video di-downscale untuk pratinjau.
- Tutup string pada tema editor dengan template literal backtick bila lirik dirender beberapa baris. Kutip ganda yang terbuka membuat syntax highlight berhenti di baris tengah.
