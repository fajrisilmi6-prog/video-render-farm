# Naskah video: Cek repo 9Router DeepAI Embed Patch

**Format:** berita teknologi editorial, vertikal 9:16
**Voiceover:** `id-ID-ArdiNeural`
**Sumber utama:** [Repo GitHub](https://github.com/fajrisilmi6-prog/9router-deepai-embed-patch), README dan `patch_deepai_embed.py`
**Verifikasi tambahan:** `python3 patch_deepai_embed.py --check-only`, dijalankan pada 5 Desember 2026. Hasil: ALL APPLIED.

**Design read:** Video berita teknologi untuk audiens umum teknis, memakai editorial neobrutalism terang dari `DESIGN.md`. Grid dipertahankan atas pilihan pengguna sebagai motif kertas editorial; aksen lime menandai fakta utama. Dials: ENERGY 2 / RHYTHM 2 / MOTION 2.

## Narasi

Sebuah repo publik bernama 9Router DeepAI Embed Patch memasang lane DeepAI Code ke dalam aplikasi 9Router sebagai mount internal di proses dan port yang sama. Ini ringkasan isi repo dan hasil pemeriksaan.

Patcher memasang bundle DeepAI ke folder paket 9Router, menambahkan mount /deepai/, menerapkan overlay auth lane-key, dan memberi link Get API Key di dashboard provider. Selama patch belum dipasang ulang, request ke /deepai/v1 dijawab 404.

Pemeriksaan check-only menunjukkan semua komponen terpasang: bundle ada, mount ada, UI link ada, akun dan node terdaftar dengan baseUrl internal. Data di luar folder paket tetap selamat setelah update npm.

Kesimpulannya, patcher bersifat idempotent dan dipasang ulang setelah update 9Router. Follow @mhfajri_silmi dan repo GitHub untuk linknya.
