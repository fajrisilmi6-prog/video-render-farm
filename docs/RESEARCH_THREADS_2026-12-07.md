# Riset Threads 2026-12-07 — skill/library video kartun 3D untuk video-render-farm

Sumber: tiga postingan Threads `@elbiilll` (dibuka & diverifikasi satu per satu):
1. `DgpuB2zDR_k` — skill + engine/render
2. `DgpuB1SDbEg` — aset visual, audio, editing
3. `DgpuB0pjfN4` — library/tool (npm/pip)

Semua repo di-clone lokal lalu dibedah maksimal (read-only). Laporan per klaster ada di scratch riset (tidak di-commit); dokumen ini versi permanen ringkasnya di repo.

## Vonis per repo

| Repo | Fungsi sebenarnya (bukti kode) | Putusan untuk farm |
|---|---|---|
| `fahniazz/claude-shorts-skills` (cartoon_3d_short) | Monorepo 4 skill; klaster kita `cartoon-3d-short` turunan langsungnya (32 file identik, 7 beda versi, 132 hanya di eksternal). Determinisme bersih (0× Math.random/useFrame akumulasi). | **ADOPSI SEBAGIAN**: `presets/` (12 expressions + camera_recipes + acting_presets + REVIEW_RUBRIC) + `gold/ref_cards/ink-painted.json` sebagai data di `skills/cartoon-3d-short/presets/`; patch kecil `aha`+`BROW_Y` di `templates/bridge/toon.ts`; doktrin kamera (glide 18–40f, creep hold, reaksi −2f sebelum kata) untuk `Scene.tsx` job. Tunda: final 2K, court/diorama PBR, ElevenLabs/Whisper, sandbox multi-agen. Lisensi MIT. |
| `heygen-com/hyperframes` (+CLI/registry satu monorepo) | Authoring HTML+GSAP tanpa build; kontrak deterministik tertulis; jalur SwiftShader resmi; registry lokal 213 blocks + 239 components; vertikal 1080×1920 resmi. Capture = screenshot per frame (berat di CPU-only). v0.10.20 pra-1.0, Apache-2.0. | **LAYAK kind baru `hyperframes_html`, bersyarat** — spike dulu: pin CLI exact, matikan telemetry skill, vendor CDN/font lokal, ukur biaya di `ubuntu-latest`. Belum diimplementasikan di perubahan ini. |
| `remotion-dev/skills` | 14 skill best-practice Remotion (v4.0.549). | **Sumber aturan improve** — 24 gap dipetakan; yang langsung masuk: hard-rule determinisme (larang useFrame/CSS-anim/rAF), `interpolate()` wajib clamp, disiplin versi tunggal, catatan lisensi. Transkripsi `whisper-webgpu`/matting GPU ditolak (butuh GPU). |
| `staryone/motlab` | Scene Canvas2D `renderAt(t)` murni-fungsi-t; encode WebCodecs in-page via Mediabunny (hindari biaya screenshot); Node ≥24; proyek muda 1.0.0. | **LAYAK kind baru `motlab_canvas`, pilot duluan** — spike `--encoder sw --parallel 1`. Belum diimplementasikan di perubahan ini. |
| `wheresryan22/anatomy` | Skill Claude: figur isometrik SVG/WebGL "objek = penjelasan", kit zero-dep, audit anti-tembus. MIT. | **Doktrin saja** (kit-nya sudah ada di dalam Anatomy Reveal). Repo penuh 40M tidak di-vendor. |
| `annnguyentt/anatomy-reveal-skill` | Skill + template: film MP4 exploded-view objek, default **1080×1920 30fps**, Chrome+ffmpeg(+ImageMagick 7), `npm run check` gate scan-apart. MIT. | **LAYAK kind baru `anatomy_reveal`** — spike ukur waktu render + cek `magick`/Chrome di runner sebelum produksi. Belum diimplementasikan di perubahan ini. |
| `lucasmarkes/hairline` | npm `@lucasmarkes/hairline@0.5.1`: 33 figur garis isometrik **interaktif pointer** (bukan generator rambut). MIT, zero-deps. | **Tunda**. Interaksi pointer anti-pola untuk render deterministik; simpan sebagai katalog ide + kandidat blok HTML kelak. Tidak jadi dep runtime. |
| `Alchemist0823/three.quarks` 0.18.0 | Particle system three.js; peer lolos persis (three 0.187). Tapi delta wall-clock + `Math.random` tanpa seed → tidak deterministik bawaan. | **OPSIONAL per-job** dengan harness fixed-delta + PRNG seeded + `restart()` saat seek mundur. Bukan dep default. Pin `quarks.core@0.18.0` eksplisit (dep aslinya `"*"`). |
| `pmndrs/react-three-rapier` 2.2.0 | Fisika Rapier WASM-compat; satu-satunya dengan **fixed-step resmi** (`paused` + `step(1/60)` manual). Wajib `interpolate={false}`, dilarang `timeStep="vary"`. | **OPSIONAL per-job, kandidat adopsi pertama** — smoke-test reproduksibilitas dua-run dulu. |
| `cocopon/tweakpane` 4.0.5 | Panel UI DOM interaktif; `appendChild` ke body + inject style. | **Tolak sebagai dep runtime**. Hanya untuk tooling preview terpisah, tidak pernah diimpor komposisi render. |
| `WyattBlue/auto-editor` | CLI Nim pemotong hening (Unlicense). Potongan tengah-track menggeser semua timestamp kata dan tidak mengeluarkan offset-map. | **Coba terbatas**: trim VO per-segmen *sebelum* timing dihitung, atau pakai `levels`+trimmer sendiri dengan `offset_map.json`. Dilarang post-render & mode `/lirik`. |
| `librosa/librosa` | Analisis audio (beat-track DP). HEAD wajib Python ≥3.13+numba/sklearn; workflow kita 3.11. | **Tunda**. Kamera kita sengaja berjangkar lirik/vokal (anti jedag-jedug), bukan grid beat. Eksperimen banding BPM saja bila terbukti meleset. |
| `WordPress/openverse` | API publik aset berlisensi terbuka (`/v1/images/`, `/v1/audio/`), respons membawa lisensi+atribusi siap salin. | **Tool penulis job**: cari gambar/SFX/musik bebas, bekukan URL + tabel atribusi di `jobs/<job>/ASSETS.md`. Anon kuota kecil; OAuth2 untuk produksi. |
| `FFmpeg/FFmpeg` | Filter yang belum dipakai: `loudnorm`, `silencedetect`/`silenceremove`, `sidechaincompress`, `ebur128`/`astats`, `atempo`. | **Adopsi bertahap gratis**: `loudnorm` 2-pass VO + gate `ebur128` + `silencedetect` QA (masuk di perubahan ini sebagai subcommand QA); `sidechaincompress` untuk jalur BGM terpisah. |

## Yang langsung masuk di perubahan ini
1. `scripts/_vo_common.py` — helper VO tunggal (retry seragam); kelima generator refactor memakainya.
2. `scripts/qa_and_audio_tools.py` — subcommand baru `loudnorm` (2-pass) + `silence` (silencedetect) + `loudness` (ebur128 summary).
3. `skills/cartoon-3d-short/presets/` — data preset eksternal + `gold/ink-painted.json`.
4. Patch `aha` + `BROW_Y/FACE_TOP` di `templates/bridge/toon.ts`.
5. `DESIGN.md` — blok `REA-VIDEO-PATCH` (perbaikan jalur `analyze-ref.yml`), hard-rule determinisme §4.5 (L-1/L-2), §5 mode calon, §8 arsitektur riset ini.
6. `render.yml` — gate determinisme (grep useFrame/rAF/Date.now/Math.random di src engine yang dirender), assert pin `@react-three/postprocessing@3.0.4` tunggal untuk cartoon, concurrency per-job (cancel-in-progress false = antre, bukan balapan).
7. `.gitignore` — artefak generate cartoon/three diabaikan konsisten dengan explainer.

## Yang sengaja TIDAK langsung masuk (butuh spike di runner)
Kind `hyperframes_html`, `motlab_canvas`, `anatomy_reveal`; dep opsional `three.quarks`/`@react-three/rapier` per-job; Auto-Editor; migrasi engine ke satu versi Remotion (perlu keputusan upgrade terkoordinasi + lockfile).
