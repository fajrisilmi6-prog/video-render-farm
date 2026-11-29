# Contoh job: cartoon + VO Bahasa Indonesia

Input: `scenes.json` (3 adegan, durasi dihitung otomatis dari VO + 0,85 detik).

Renderer yang terdeteksi: `cartoon-video-maker` -> `make_video.py render`.
Sebelum render, runner membuat VO per scene lewat `edge-tts` (`id-ID-ArdiNeural`)
lalu menyesuaikan `dur` dan `sub` di `work/scenes.vo.json`.

Naskah (6–8 kata per scene):
1. Capek/masalah: "Mata udah 5 watt, kerjaan belum kelar"
2. Solusi: "Berdiri, regangin badan, otak langsung segar"
3. Ajakan simpan: "Simpan video ini, bagikan ke temanmu"

Untuk job lyric, tambahkan `contoh.lrc` dan `lagu.mp3` di folder yang sama.
Voiceover alternatif juga bisa dipakai lewat `voice.mp3` (tanpa `vo` di scenes.json).
