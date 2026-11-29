# so-am-i-hook — contoh job ui-lyric-motion

Klip hook "so am I" dari Ava Max — So Am I. Render 1080x1920 @30 fps di GitHub Actions.

## Sumber audio
- iTunes Search API (`entity=song`) mengembalikan preview resmi 30 detik untuk Ava Max — So Am I (album Heaven & Hell).
- Potongan 00:07.6–00:16.6 (9,024 detik) dari preview itu disimpan sebagai `audio.mp3`.
- Ini cuplikan pendek untuk uji render pribadi, bukan distribusi lagu penuh.

## Sinkronisasi
- Lirik diambil dari LRCLIB (`syncedLyrics`), ejaan resmi dipertahankan.
- `9router-stt` (`gemini/gemini-2.5-flash`) dipakai untuk memverifikasi urutan dan batas baris:
  - klip penuh: "... 'Cause, baby, so am I / So am I, so am I, so am I, so am I ..."
  - 0.39–3.70 dtk: "Oh, but it's all gonna get"
  - 3.70–5.60 dtk: "cause baby"
  - 5.60–9.02 dtk: "So I might / So I might / So I might"
- STT salah mendengar "so am I" sebagai "so I might", jadi teks final memakai lirik LRCLIB.
- `sync_report.json` mencatat `lrc_direct` karena LRC sudah di-rebase ke klip sebelum prep dijalankan; transkrip lengkap ada di `stt_transcript.json`.

## Scene
1. `ln-001` spotify_lyrics — "Oh, but it's okay to be different" (0,60–3,63 dtk)
2. `ln-002` ig_dm — "'Cause baby, so am I" (3,70–5,33 dtk)
3. `ln-003` notepad_highlight — "So am I, so am I" (5,40–7,13 dtk)
4. `ln-004` ios_settings — "So am I, so am I" (7,20–8,93 dtk)
5. `end_card` — CTA `@mhfajri_silmi` (9,20–11,70 dtk)

Hook dipecah dua baris supaya sorotan karaoke tidak melebihi 7 kata. Titik 7,20 detik
adalah pembelah visual, bukan klaim *word boundary* presisi.

## Render
```bash
gh workflow run render.yml -f job_name=so-am-i-hook
```
Output diunduh ke `~/video-output/so-am-i-hook/`. Tidak ada VO: audio klip langsung menjadi soundtrack video.
