# Motion Director Engine

Engine video generatif 1080x1920 30fps untuk `video-render-farm`.
Pola produksi meniru prinsip Ngatmay AI yang teramati pada riset 11 Des 2026:
**director plan dulu, kode engine permanen, validasi sebelum render, repair per scene**.
Bukan salinan source/engine Ngatmay; semua komponen dan generator di sini original.

## Alur

```text
jobs/<job>/director_request.json
  -> scripts/director_plan.py generate (LLM via 9Router)
  -> jobs/<job>/director_plan.json
  -> scripts/validate_director_plan.py
  -> repair scene yang salah (maks 2 putaran)
  -> scripts/gen_motion_vo.py
  -> skills/motion-director/public/{vo.mp3,word_timestamps.json,job_props.json}
  -> Remotion render + stitch audio + BGM/SFX
  -> work/final.mp4
```

Gerakan scene hanya fungsi `useCurrentFrame`/`spring`/`interpolate`; tidak ada
`Math.random`, timer, CSS animation, atau state lintas-frame.

## Jenis scene (registry)

| kind | isi |
|---|---|
| `kinetic_hook` | kata besar bertumpuk + subjudul |
| `stat_reveal` | angka besar, unit, label, bar progres |
| `bullet_list` | judul + kartu poin bernomor |
| `split_compare` | dua kolom perbandingan |
| `process_flow` | langkah terhubung |
| `quote_card` | kutipan + sumber |
| `cta_follow` | profil + tombol follow |

Tema: `brand_lime`, `midnight_lime`, `candy_pop`, `mono_editorial`.

## Kontrak job

`director_request.json` minimal:

```json
{
  "title": "...",
  "topic": "...",
  "language": "id",
  "voice": "id-ID-ArdiNeural",
  "theme_id": "brand_lime",
  "duration_target": 45,
  "requirements": ["..."]
}
```

Generator menulis `director_plan.json` berversi. Renderer tidak mengeksekusi
kode JavaScript dari LLM; LLM hanya mengisi JSON yang divalidasi.

## Menjalankan

1. Tulis `jobs/<job>/director_request.json`.
2. `python3 scripts/gen_director_plan.py --job jobs/<job>`
3. `python3 scripts/validate_director_plan.py --plan jobs/<job>/director_plan.json`
4. Commit + push, lalu `gh workflow run render.yml -f job_name=<job>`.

Jika LLM tidak tersedia, siapkan `director_plan.json` manual lalu jalankan
validator dan render yang sama. Untuk memaksa plan sebagai sumber VO tanpa
memanggil LLM: `python3 scripts/gen_director_plan.py --job jobs/<job> --skip-llm`.

## QA

Validator memeriksa struktur, daftar kind/theme/transisi, duplikasi id,
panjang/naknarasi, field wajib per scene, dan batas keamanan konten yang
relevan untuk layout. Render dan QA visual tetap wajib.
