# video-render-farm

Render video di GitHub Actions, bukan di homeserver. Server lokal hanya menyiapkan
folder `jobs/<nama>/`, commit, push, lalu memicu workflow dan mengunduh artifact.

## Cara pakai

```bash
# 1. taruh input di jobs/<nama-job>/, commit, push
git add . && git commit -m "job: <nama-job>" && git push

# 2. picu render (VO Bahasa Indonesia otomatis dari field "vo")
gh workflow run render.yml -f job_name=<nama-job>
# opsi suara: -f voice=id-ID-GadisNeural
# job Remotion: voice default "auto" = pakai "voice" di remotion_job.json

# 3. pantau
gh run watch

# 4. unduh hasil
gh run download -n render-<nama-job> -D ~/video-output/
```

Workflow menghasilkan `work/final.mp4` (artifact `render-<nama-job>`) plus artefak
`render-<nama-job>-segments` berisi segmen mentah untuk debug.

## CTA default video

Identitas penulis untuk semua video: **Muhammad Al-Fajri Silmi** — AI Engineer,
Instagram `@mhfajri_silmi`, web `mhfajrisilmi.my.id`.

Setiap naskah atau end-card/ajakan follow WAJIB memakai `@mhfajri_silmi`, bukan
`@handle` generik. Penerapan per renderer:

- `remotion-explainer`: `cta_profile.profile = {"name": "Muhammad Al-Fajri Silmi", "handle": "@mhfajri_silmi", "bio": "AI Engineer · mhfajrisilmi.my.id"}` (juga jadi default komponen `CtaProfile` bila `profile` tidak diisi).
- `remotion-shorts-id`: scene `outro` / template `end-card` memakai `"cta": "Follow @mhfajri_silmi"` atau `"props": {"title": "Simpan template ini", "subtitle": "@mhfajri_silmi"}`.
- `remotion-shorts-skill`: top-level `"handle": "@mhfajri_silmi"` dan scene `end` terakhir memakai teks `Follow @mhfajri_silmi`.
- cartoon/legacy: VO CTA misalnya `"Simpan video ini, follow @mhfajri_silmi"`.

## Publish ke Instagram + Facebook

Skill Hermes `zernio-ig-fb-publish` (`~/.hermes/skills/zernio-ig-fb-publish/SKILL.md`)
menghubungkan artefak `render-<job>` ke Zernio. Targetnya HANYA
Instagram `@mhfajri_silmi` dan Facebook Page `Jurnal Harian Fajri`.

```bash
gh run download <run_id> -n render-<job> -D ~/video-output/<job>/
python3 /home/fajri/hermes-socmed-multi/zernio_multipost.py \
  ~/video-output/<job>/final.mp4 "<caption>" \
  --platforms instagram,facebook \
  --accounts 6a92980277555aae01c6fb38,6b0afeeef0491700bc1cf89a \
  --per-account --dry-run
```

Wajib tampilkan output dry-run dan minta konfirmasi sebelum menghapus
`--dry-run`. Hapus `rm -rf ~/video-output/<job>` HANYA bila
`zernio_multipost.py` keluar dengan exit code 0 dan `post_id` IG+FB muncul.
Jangan pernah mencetak atau mengirim `ZERNIO_API_KEY*`.

## VO WAJIB untuk semua render

Setiap job, baik `cartoon` maupun `remotion` (explainer / shorts-id /
shorts-skill / three-dynamic), wajib lewat tiga tahap ini di GitHub Actions:

1. `edge-tts` dengan `id-ID-ArdiNeural` atau `id-ID-GadisNeural` membuat VO.
2. Durasi scene disesuaikan dari hasil `ffprobe` VO (cartoon: `generate_vo.py`,
   explainer: `gen_vo_remotion.py` + `calculateMetadata`, shorts-id:
   `gen_vo_shorts_id.py`, shorts-skill: `gen_vo_shorts_skill.py`,
   three-dynamic: `gen_three_vo.py` → `scene_timings.json`).
3. `scripts/stitch.sh` mencampur VO ke `work/final.mp4`. Untuk Remotion, audio
   dari MP4 mentah dibuang dulu agar VO tidak dobel; `stitch.sh` akan menolak
   job tanpa VO.

Jadi keberadaan stream AAC di MP4 Remotion saja **tidak** berarti ada narasi —
sebelum perbaikan ini `shorts_skill` hanya punya AAC diam.

## Format input per job

Deteksi otomatis dari file yang ada di folder job. Boleh lebih dari satu jenis
segmen dalam satu job; urutannya: cartoon, kinetic-lyric, manim, ascii.

| File di `jobs/<nama>/` | Renderer | Entry point di runner | Input |
|---|---|---|---|
| `remotion_job.json` | Remotion explainer | `npx remotion render src/index.ts ExplainerVideo ../../work/raw/explainer.mp4 --props=public/job_props.json` (dari `skills/remotion-explainer`) | `{"title","voice","gap_seconds","scenes":[...]}` — lihat `jobs/test-remotion/remotion_job.json` |
| `shorts_id.json` | remotion-shorts-id (81 template) | `npm run render -- <id>` → `work/raw/shorts_id.mp4` (dari `skills/remotion-shorts-id`) | `{"id","tts","voice","gap_seconds","video":{...video spec...}}` — lihat `jobs/test-shorts-id/shorts_id.json` |
| `shorts_skill.json` | remotion-shorts-skill | `node render.mjs <shorts_skill.vo.json> --out ...` → `work/raw/shorts_skill.mp4` (dari template dir) | props `short.json` + `voice` + `vo` per scene; runner membuat `shorts_skill.vo.json` berisi `seconds` otomatis |
| `narration.json` + `Scene.tsx` | remotion-three-engine | `npx remotion render src/index.ts MainComposition ../../work/raw/three.mp4 --gl=angle` (fallback `--gl=swangle` di Actions) | `{"voice","gap_seconds","segments":[{"id","text"}]}` + komponen 3D per job — lihat `jobs/test-three-dynamic/` |
| `scenes.json` | cartoon + VO | `skills/cartoon-video-maker/scripts/make_video.py render --config ... --out ...` | `{"scenes":[{"kind","dur","vo","sub","hl","bg","badge","lines","ty"}]}` — lihat `jobs/contoh-job/scenes.json` dan `templates/scenes.json` |
| `vo` (di tiap scene) | edge-tts | `scripts/generate_vo.py --scenes ... --config-out work/scenes.vo.json --out-dir work/vo --voice id-ID-ArdiNeural` | Kalimat narasi 6–8 kata. Jika kosong, pakai `sub`. Durasi scene otomatis jadi `durasi VO + 0,85s` |
| `*.lrc` + `*.mp3`/`*.wav` | kinetic-lyric | `skills/kinetic-lyric-video/scripts/render_lyric.py --lrc ... --audio ... --output ... --theme ... --font-dir skills/fonts` | LRC bertimestamp; tema opsional lewat `theme.txt` (`whatsapp`, `imessage`, `terminal`, `vscode`, `notes`) |
| `script.py` (+ `scenes.txt`, `quality.txt`) | manim | `manim -ql script.py Scene1 Scene2` | Class `Scene` di `script.py`; `scenes.txt` berisi nama class satu per baris; `quality.txt` berisi `l`/`m`/`h` |
| `ascii.py` atau `render.py` | ascii | `python3 ascii.py --output ... [--audio ...] [--input ...]` | Skill ascii-video HANYA berisi referensi (tanpa skrip entrypoint), jadi job harus menyediakan skripnya sendiri dengan kontrak CLI di atas |
| `job.sh` (opsional) | override | `bash job.sh SEGMENTS_DIR` | Jika ada, dipakai menggantikan deteksi otomatis |
| `voice.mp3` / `audio.mp3` (opsional) | voiceover | dicampur `amix` oleh `scripts/stitch.sh` | File audio di root folder job |

Catatan: file audio bernama `voice.*` / `audio.*` tidak dipakai sebagai audio lyric,
khusus voiceover. `skills/fonts/` berisi TTF yang dipakai renderer; runner juga
memasang font via apt.

## Voiceover Bahasa Indonesia (cartoon)

Alur di runner GitHub Actions:

1. `edge-tts` membaca `vo` tiap scene dan membuat `work/vo/vo_01.mp3`, dst.
   Suara default `id-ID-ArdiNeural`, bisa diganti `id-ID-GadisNeural` lewat input `voice`.
2. `ffprobe` mengukur duration tiap MP3. `scripts/generate_vo.py` menulis
   `work/scenes.vo.json` dengan `dur = max(dur lama, durasi VO + 0,85s)`, `sub = vo`,
   dan `hl` yang cocok dengan token subtitle. Jadi subtitle tidak terpotong.
3. `vo_track.wav` disusun dengan `adelay` sesuai `start` scene (VO mulai 0,35s
   setelah scene mulai, berakhir 0,5s sebelum scene selesai).
4. `scripts/stitch.sh` menurunkan BGM bawaan ke `0.17` (`BGM_VOLUME` bisa diubah),
   menaikkan VO ke `1.35`, lalu `amix` + `alimiter` dan encode AAC 192k.

Artefak `render-<nama-job>-vo` berisi MP3 per scene, `vo_track.wav`, `timeline.json`,
dan `scenes.vo.json` untuk audit sinkronisasi.

## Explainer Remotion (audio-first)

Jika folder job punya `remotion_job.json`, workflow memakai jalur Remotion, bukan
renderer lama. Urutan narasi yang disarankan: `Hook → Tension → Solution → Result`.

Alur di runner:

1. `scripts/gen_vo_remotion.py` membaca `narration` tiap scene, memanggil
   `edge_tts.Communicate(..., boundary="WordBoundary")`, menyimpan MP3 per scene
   di `work/remotion-vo/`, lalu menggabungkannya jadi `public/vo.mp3` dengan jeda
   `gap_seconds` (default 0,25s) memakai `adelay` + `amix`.
2. Setiap event `WordBoundary` ditulis ke `public/word_timestamps.json` dengan
   `text`, `start_ms`, `end_ms`, `scene_index`. `ffprobe` mengukur durasi final
   dan hasilnya masuk `public/job_props.json` bersama scene + timestamp.
3. `calculateMetadata` di `ExplainerVideo.tsx` menjadikan
   `durationInFrames = ceil((audioDuration + 0,5) * 30)`.
4. Subtitle dirender kata demi kata mengikuti `start_ms`/`end_ms`; kartu ganti
   mengikuti `startMs`/`endMs` scene.

Jenis kartu: `checklist_card`, `phone_mockup`, `code_card`, `cta_profile`.
Ekspresi maskot: `idle`, `thinking`, `happy`, `alert`. Tema: `light` (krem
`#FAF7F2`) atau `dark` (`#18181B`), aksen `#E0632A`, font Plus Jakarta Sans +
Manrope dari `@remotion/google-fonts`.

Safe zone TikTok/Reels dipaksa lewat konstanta `SAFE` di `src/theme.ts`:
`left 47px`, `right 880px`, `top 114px`, `bottom 1543px`. Semua teks, kartu,
subtitle, dan maskot berada di dalam kotak itu.

Artefak `render-<nama-job>-vo` berisi `vo.mp3`, `word_timestamps.json`,
`job_props.json`, dan `timeline.json` untuk audit. Jika repo secret
`DISCORD_WEBHOOK_URL` diset, workflow otomatis mengirim `work/final.mp4` ke
Discord (file dilewati bila > 25 MB).

## remotion-shorts-id (81 template)

Jika ada `shorts_id.json`, workflow memakai proyek `skills/remotion-shorts-id`.
`scripts/gen_vo_shorts_id.py` membuat `voice.mp3` + `captions.json` dari
`WordBoundary` edge-tts bila `tts: true`, lalu menyalinnya ke
`public/videos/<id>/` bersama `video.json`. Runner menjalankan
`npm run validate -- <id>` lalu `npm run render -- <id>` dan menyalin
`out/<id>.mp4` ke `work/final.mp4`.

Katalog 81 template ada di `skills/remotion-shorts-id/docs/templates.md`;
daftar nama ada di `src/templates/names.ts`. Contoh populer: `stat-counter`,
`animated-list`, `progress-steps`, `logo-stroke-draw`, `ken-burns`,
`typewriter-subtitle`, `subscribe-reminder`, `end-card`. Tiap scene bertipe
`hook`, `code`, `points`, `outro`, atau `template` dengan `props`.

Narasi wajib ditulis di field `narration` (ejaan caption). Tambahkan `speech`
hanya bila pelafalan perlu berbeda, misalnya `narration: "N+1"` dan
`speech: "N plus one"`. Jika `tts: false`, sertakan `voice.mp3` di folder job.

Artefak `render-<nama-job>-vo` berisi `video.json`, audio, captions, dan
`timeline.json` untuk audit.

## remotion-shorts-skill (text-first, auto-timed)

Jika ada `shorts_skill.json`, isinya langsung props `short.json` (bukan
wrapper). Runner masuk ke
`skills/remotion-shorts-skill/skills/remotion-shorts-skill/template`,
menjalankan `npm ci`, lalu `node render.mjs <json> --out ...`.

Tipe scene: `hook`, `text`, `stat`, `item`, `quote`, `end`. Renderer sendiri
yang mengatur ukuran font, line break, durasi baca, dan kotak aman
(288px atas, 672px bawah, 96px kiri, 192px kanan). Tambahkan `"_force": true`
di root bila ingin tetap render walau ada warning durasi.

Artefak `render-<nama-job>-review` berisi `sheet.jpg`, `cuts.jpg`,
`cover.jpg`, dan `report.json` untuk mengecek safe zone sebelum publish.

## Struktur

```
.github/workflows/render.yml   workflow_dispatch + install + VO + render + upload + Discord
scripts/generate_vo.py         edge-tts per scene + ukur durasi + susun vo_track.wav
scripts/gen_vo_remotion.py     edge-tts + WordBoundary + vo.mp3 + job_props.json
scripts/gen_vo_shorts_id.py    edge-tts + WordBoundary → captions.json shorts-id
scripts/gen_vo_shorts_skill.py edge-tts + WordBoundary → voice_track.wav + seconds per scene
scripts/gen_three_vo.py       edge-tts + WordBoundary → vo.mp3 + word_timestamps + scene_timings
scripts/render_segments.sh     deteksi input & panggil renderer (pakai scenes.vo.json)
scripts/stitch.sh              normalisasi 1080x1920@30, concat, amix VO + BGM 0.17 (WAJIB untuk semua final.mp4)
skills/                        4 skill video + fonts/ + remotion-explainer/ + 2 repo template + remotion-three-engine/
jobs/contoh-job/               contoh job (cartoon + VO)
jobs/test-remotion/            contoh job Remotion explainer (4 scene)
jobs/test-shorts-id/           contoh job katalog 81 template + VO
jobs/test-shorts-skill/        contoh job text-first auto-timed
jobs/test-three-dynamic/       contoh engine Remotion + Three.js (narration.json + Scene.tsx)
templates/scenes.json          template naskah 3 scene untuk job baru
```

## Batasan

Semua render terjadi di runner Ubuntu GitHub Actions. Jangan jalankan
`make_video.py`, `render_lyric.py`, `manim`, `npm install` Remotion,
`npx remotion render`, Chromium, atau encoding ffmpeg berat di homeserver
Celeron N3050 / RAM 1,8 GiB.

## 3D Cartoon Story (Sculta + BoneDry)

Untuk video cerita kartun 3D dengan karakter yang berulang, dialog, acting, kamera sinematik dan properti:

- `model.sculta` (opsional) membuat set/properti bernama lewat Sculta → `assets/model.glb`.
- `character.bd` (opsional) membuat karakter humanoid rigged dan klip animasi lewat BoneDry → `assets/character.glb`.
- `Scene.tsx` mengatur scene Remotion + Three.js dan memilih nama klip berdasarkan segmen VO.
- `skills/remotion-three-engine/src/ScultaModel.tsx` memuat GLB set Sculta.
- `skills/remotion-three-engine/src/BoneDryCharacter.tsx` memuat GLB karakter BoneDry dan mengatur waktu animasi dengan `AnimationMixer.setTime()` berbasis frame.

Template lengkap: [`templates/3d-cartoon-story/`](templates/3d-cartoon-story/README.md). Skill untuk Hermes: [`skills/sculta-video-maker/SKILL.md`](skills/sculta-video-maker/SKILL.md).

Input workflow `bonedry_ref` dipin ke commit SHA agar build karakter reproducible. Gate BoneDry hanya aktif saat folder job memiliki `character.bd`; job yang tidak memakai karakter tidak membangun BoneDry. Build dan render tetap berjalan sepenuhnya di GitHub Actions.

**Batas saat ini:** klip `talk` memakai procedural lip-sync dari teks yang ditulis ke `character.bd`; belum ada konversi fonem WordBoundary edge-tts menjadi viseme akurat. Periksa bentuk karakter/gerak dan komposisi pada hasil render sebelum dipakai untuk publikasi.\n\n## SVG Motion Graphics (three_dynamic)\n\nUntuk menambahkan judul vektor, diagram, callout, chart, label, atau kinetic typography di atas scene 3D, tambahkan file opsional `svg_scene.json` ke `jobs/<nama-job>/`. Renderer akan menyalinnya otomatis dan mengomposisikannya di atas scene Three.js.\n\nContoh dan format: [templates/svg-motion/](templates/svg-motion/README.md). Skill Hermes: [skills/svg-motion-maker/SKILL.md](skills/svg-motion-maker/SKILL.md). Integrasi mengadopsi prinsip Qwen-SVG untuk SVG terstruktur dan timeline, tanpa memasang model inference Qwen-SVG atau menambah dependency runtime.\n