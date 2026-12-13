# DESIGN.md — Acuan Induk video-render-farm

**Status:** Single Source of Truth (SSOT). Semua skill creator, penulis job, dan workflow video di repo ini wajib membaca dan mengikuti file ini sebelum menulis `jobs/<nama>/`, `SKILL.md`, atau memicu render. Kalau ada konflik dengan skill lain, file ini yang menang.

**Hierarki Mutlak (MASTER WORKFLOW):**
Jika terdapat aturan lama yang bertentangan dengan dokumen ini (soal intro gelap, posisi subtitle, sliding window, atau pemaksaan TTS), **aturan di bawah ini menang mutlak**.

Repo: `fajrisilmi6-prog/video-render-farm` · Branch utama: `main` · Renderer: GitHub Actions `ubuntu-latest` · Lokal: Homeserver RAM 1,8 GiB.

---

## 0. Aturan Keselamatan & Infrastruktur (Hard Rules)
1. **Zero Local Render:** Mini server hanya memiliki RAM 1.8 GiB. DILARANG keras menjalankan render Remotion/FFmpeg berat secara lokal (`npm install`, Chromium, `npx remotion render`). Semua encode MP4 1080x1920 30fps WAJIB dijalankan melalui GitHub Actions (`render.yml`). Tugas lokal hanya: menulis file, compile/typecheck ringan tanpa render, `git push`, memicu `gh workflow run`, lalu memantau hasil.
2. **Manajemen Aset Lokal:** Jika user memberikan path file lokal (misal `/home/fajri/Music/lagu.mp3` atau gambar referensi), WAJIB jalankan `python3 scripts/stage_audio.py --job <job> --from <path-lokal>` agar file disalin ke `public/` di dalam repo dan ikut di-commit/push. DILARANG hardcode path lokal `/home/fajri/...` di dalam kode Remotion / JSON.
3. **Layanan Sistem Inti:** Jangan matikan atau ubah `ssh`, `tailscaled`, `9router.service`, atau `hermes-gateway.service`.
4. **Determinisme Frame (Hard Rule):** Semua pose, kamera, partikel, dan audio visual di dalam komposisi wajib menjadi fungsi murni dari `useCurrentFrame()` / `useVideoConfig()`. DILARANG `useFrame`, `requestAnimationFrame`, animasi/transition CSS atau Tailwind `animate-*` yang berjalan sendiri, `Date.now()`, `Math.random()`, timer, dan state mutabel antar-frame di kode render. Keacakan hanya boleh berasal dari seed/detik frame yang eksplisit. `interpolate()`/`spring()` wajib memberi clamp atau rentang output yang disengaja. Workflow `render.yml` menjalankan gate grep atas pelanggaran ini pada source engine yang dirender.
5. **Versi Engine Terkunci per Kind:** Jangan mengganti versi Remotion/React/Three lintas engine dalam satu perubahan tanpa lockfile dan smoke render. Khusus cartoon, `@react-three/postprocessing` wajib persis `3.0.4`; workflow memverifikasi pin ini sebelum install/render.

---

## 1. Pembagian Peran Model (9Router)
1. **`Gemini` (`gemini4hydrogen`) — Art Director & Data Architect**
   - Merancang konsep visual, menyusun `DESIGN_BRIEF.md`, mengadaptasi lirik ke sintaks TypeScript, menghitung timestamp per-kata, dan men-generate `src/data/songConfig.json` (atau `jobs/<job>/song_config.json`).
   - Tidak menulis kode komponen React/CSS final.
2. **`AGY` (`gpt5.4`) — Lead Engineer & Executor**
   - Menerjemahkan spesifikasi desain menjadi kode Remotion deterministik, memperbarui data konfigurasi, memvalidasi build / typecheck, melakukan `git push`, dan memicu workflow GitHub Actions.
   - Jika workflow GitHub Actions gagal, `AGY` wajib membaca log error, memperbaiki kode secara otomatis, dan *re-trigger* hingga render sukses.

---

## 2. Slash Command Router (`/`)
Deteksi awalan `/` pada pesan user dan jalankan mode yang sesuai secara otomatis tanpa bertanya ulang:

| Perintah | Standar Visual | Audio | Subtitle / Overlay | Alur |
|---|---|---|---|---|
| `/berita [topik/naskah]`<br>`/editorial [topik/naskah]` | **Standar Visual A (Editorial Neobrutalism)** | `edge-tts` VO (`id-ID-ArdiNeural`) | Static Chunking 4–6 kata di **bawah** Main Card | Gemini (`DESIGN_BRIEF.md`) → AGY (kode Remotion) → Push & Actions |
| `/lirik [judul/lirik + audio]`<br>`/vscode [judul/lirik + audio]` | **Standar Visual B (Cinematic 3D VS Code)** | **Musik asli, MATIKAN `edge-tts`** | **HAPUS total subtitle overlay bawah** | Gemini (`songConfig.json`) → AGY (aset + data) → Push & Actions |
| `/desain [topik/instruksi]` | Sesuai mode perintah | — | — | **Tahap 1 saja:** buat brief/config, lalu **BERHENTI** untuk review user |
| `/eksekusi`<br>`/render` | Sesuai brief/config terakhir | Ikut mode | Ikut mode | **Tahap 2 saja:** tulis/update kode, push & trigger Actions |
| `/revisi [daftar perbaikan]` | Patch job terakhir | Ikut mode | Ikut mode | Langsung AGY patch spesifik, build, push ulang |

*Kombinasi perintah:* contoh `/lirik /desain ...` menerapkan Standar Visual B, lalu berhenti di Tahap 1 (`Gemini`) untuk review.

---

## 3. Standar Visual A: Editorial Neobrutalism (`/berita` & `/editorial`)
Engine: `skills/remotion-explainer/` (`kind: explainer`).

1. **Tema Terang Konsisten (Tanpa Dark Mode Intro):**
   - Background terang *off-white grid paper* (`#F6F4EF` dengan garis grid tipis `#E2DFD7` pitch 48px) secara **konsisten dari detik 00:00 sampai akhir video**. Dilarang mengubah layar menjadi gelap/hitam pada intro maupun *pattern interrupt*.
   - Palet warna: Teks & border tegas `#1A1A1A` (`2px solid #1A1A1A`), *hard offset shadow* tanpa blur (`4px 4px 0px #1A1A1A`), warna aksen highlight hijau lime (`#B8F266`).
2. **Struktur Layout & Safe Zone (1080x1920):**
   - Container utama wajib rata tengah (`margin: 0 auto`, `maxWidth: 880px`) dengan safe zone vertikal `paddingTop: 180px` dan `paddingBottom: 320px`.
   - Urutan vertikal dari atas ke bawah wajib:
     1. **Persistent macOS Top Bar:** 3 titik jendela (`● ● ●`), ikon folder + judul topik singkat di kiri, dan badge `@mhfajri_silmi` di kanan.
     2. **Main Card:** Tinggi fleksibel mengikuti isi (`height: auto`, `padding: 36px`), dilarang membiarkan area bawah card kosong melompong. Variasikan isi card tiap 10–15 detik (Checklist card, Chat bubble, Diagram/Ikon, Bold Statement card).
     3. **Kinetic Subtitle (Di Bawah Main Card):** Dilarang menaruh teks narasi di atas Main Card.
3. **Tipografi & Static Chunking Subtitle (Anti Sliding Window):**
   - Gunakan **Sentence case** (huruf normal, DILARANG ALL CAPS pada narasi). Ukuran font subtitle `42px–50px` dengan `word-wrap: break-word`.
   - Kelompokkan narasi menjadi potongan tetap (**chunk**) berisi **4–6 kata** per tampilan.
   - Selama 1 chunk sedang diucapkan oleh `edge-tts`, posisi seluruh kata dalam chunk tersebut **WAJIB DIAM STATIS** (dilarang menggeser kata 1 per 1 / *sliding window*); hanya kotak highlight `#B8F266` yang berpindah dari kata ke kata dengan padding seragam (tanpa *layout shift*).
4. **Avatar & Stabilitas Animasi (Anti Goyang):**
   - Avatar tidak boleh menggunakan `position: absolute` yang menimpa teks/label; berikan slot Flexbox/Grid terpisah dengan jarak aman minimal `24px`.
   - Dilarang animasi *wobble/shake* terus-menerus pada kartu atau teks utama. Setelah animasi masuk (`spring`), elemen utama harus diam stabil agar nyaman dibaca.

---

## 4. Standar Visual B: Cinematic 3D VS Code (`/lirik` & `/vscode`)
Engine: `skills/remotion-three-engine/` (`kind: three_dynamic`, template `Cinematic3DVSCode.tsx`).

1. **Arsitektur Data-Driven Template (Ganti Lagu Tanpa Merusak 3D):**
   - Komponen utama `Cinematic3DVSCode.tsx` adalah **template permanen yang terkunci** dan membaca data sepenuhnya dari `src/data/songConfig.json`.
   - Saat ganti lagu baru, `AGY` **DILARANG mengedit ulang logika CSS 3D, kamera gimbal, atau shader/reflection** di dalam template — cukup ganti file MP3 di `public/audio/<job>.mp3` dan perbarui `src/data/songConfig.json` (lewat `scripts/gen_song_config.py`).
2. **Audio & Durasi Presisi (Tanpa TTS & Tanpa Subtitle Bawah):**
   - **MATIKAN total step `edge-tts`** di pipeline/workflow untuk mode ini (`NO_TTS=true`).
   - **HAPUS** seluruh komponen subtitle overlay di bagian bawah layar (lirik hanya tampil sebagai kode di dalam editor).
   - Gunakan HANYA file audio musik asli (`<Audio src={staticFile(songConfig.audioFile)} />`).
   - Hitung durasi total komposisi Remotion persis mengikuti durasi lagu (`Math.ceil(songConfig.durationSeconds * fps)`), dilarang menyisakan layar *freeze* statis di akhir video.
3. **Koreografi Kamera dari Audio (`camera_plan.json`):**
   - Kamera **bukan** lagi sinus tetap. `scripts/gen_camera_plan.py` membaca BPM, fase beat, envelope vokal/bass, dan jeda napas dari `public/vo.mp3`, lalu menulis `src/data/camera_plan.json` (shots + impacts). Template membacanya lewat `src/camPlan.ts` (`camAt()`).
   - Kosakata kurva: `snapOut` (dive lalu macro), `whip` (jeda napas / pergantian act), `zolly` (dolly-zoom Hitchcock di puncak vokal, maks 4 per video), `float` (drift mayoritas). Rata-rata **>1 shot per 1.0–1.5 s** saat bold.
   - Guardrail keras (script menolak plan yang melanggar): `|yaw| <= 30°`, `pitch -13..+17°`, `|roll| <= 9°`, `fov 30..49°`, `dist 218..840`, tidak ada dua shot `< 0.32 s`, tidak ada impact `< 3.5 s`, maksimal 12 impact.
   - **DILARANG jedag-jedug:** tidak ada zoom per kick, tidak ada kamera diam `> 2.5 s`. Eksekusi "kamera lebih berani" = naikkan `camBold`, bukan menempel zoom di setiap beat.
   - Knob per lagu (opsional di `jobs/<job>/song_config.json`): `cam_mode` (`calm`/`bold`/`auto`) dan `cam_pull` (mis. `1.12` = sedikit menjauh).
   - QA otomatis sebelum render: `scripts/check_camera_plan.mjs` menyampel `camAt()` per frame 30 fps — gagal bila ada `NaN`, skala melompat `> 4.5%` per frame, kamera diam `> 2.5 s`, atau guardrail jebol.
   - `camera_plan.json` kosong (`shots: []`) = perilaku template lama, jadi job lirik lama tetap valid.
4. **True 3D Z-Space & Deterministic Frame Math:**
   - Wajib gunakan `useCurrentFrame()` dan `useVideoConfig()` (`const t = frame / fps`) disertai `spring()` / `interpolate()` murni. **DILARANG** menggunakan variabel state mutabel antar-frame agar aman saat paralel render di GitHub Actions.
   - Muat font `JetBrains Mono` secara eksplisit (`skills/remotion-three-engine/public/fonts/JetBrainsMono-*.ttf`) agar metrik lebar huruf dan posisi kursor presisi di Linux runner.
   - Susunan kedalaman 3D (`perspective: 780px`, `transform-style: preserve-3d`):
     - **Latar Belakang (`Z = -220px`):** Lantai wireframe grid 3D (`rotateX(68deg)`) + partikel debu bercahaya paralaks.
     - **Editor Window (`Z = 0px`):** Tema dark neon (`#0A0B10`), baris non-aktif redup (`opacity: 0.35`, `blur(0.8px)`), baris aktif terang penuh (`opacity: 1`).
     - **Baris Aktif (`Z = +42px`):** Melayang maju dengan pantulan kaca miring 3D (`rotateX(-58deg)`, `scaleY(-1)`, `opacity: 0.28`) tepat di bawahnya.
     - **Per-Word 3D Zoom-In (`Z = +78px`, `scale(1.24)`):** Setiap kata/token yang sedang aktif dinyanyikan meloncat maju dalam ruang 3D dengan neon *bloom* sesuai warna sintaks (ungu `#C678DD`, cyan `#61AFEF`, amber `#FFD166`, hijau `#98C379`, pink `#FF6B8B`), diikuti kursor neon volumetrik di `Z = +84px`.
     - **Auto 3D Zoom-Out (Jeda Instrumen):** Saat masuk jeda musik / vokal berhenti, kata-kata mereda kembali ke `Z = 0px` (`scale(0.94)`) dan kamera menarik diri (`scale` dari `camPlan` dikali `0.94`) dengan padding kiri aman agar kode tidak pernah terpotong keluar layar.
   - Panel **Terminal** di bawah menampilkan log puitis bertahap sesuai timestamp di `songConfig.json`.

---

## 5. Mode Lain yang Tetap Didukung
- **Mode 1 — Cartoon 3D Short (`cartoon_3d_short`):** template kloning bean/toon di `skills/cartoon-3d-short/` dengan voiceover `edge-tts` dan postprocessing dipin `@react-three/postprocessing@3.0.4`. Data preset ekspresi/kamera/acting ada di `skills/cartoon-3d-short/presets/`; ekspresi wajah memakai `Expr` pada `toon.ts` (runtime: `src/_bridge/toon.ts`, sumber template: `templates/bridge/toon.ts` — keduanya wajib sinkron).
- **Mode 2 — Explainer 2D Lain (`shorts_id`, `shorts_skill`):** generator VO terpisah untuk shorts edukasi singkat.
- **Mode 3 — UI Lyric Motion (`ui_lyric`):** engine UI lirik 9:16 (`skills/ui-lyric-engine/`) untuk mockup Spotify/iOS/Notepad tanpa VO.
- **Kandidat masa depan (belum kind produksi):** `hyperframes_html`, `motlab_canvas`, dan `anatomy_reveal` hanya boleh naik setelah spike terukur di `ubuntu-latest` CPU-only membuktikan biaya, determinisme, dan kontrak output `1080x1920 30fps`. Jangan menambahkan dependensi runtime baru atau mengganti engine hanya berdasarkan benchmark vendor. Detail keputusan: `docs/RESEARCH_THREADS_2026-12-07.md`.

---

<!-- REA-VIDEO-PATCH:START -->
```yaml
source_video: "audit TikTok trending ID + AI radar 9 Des 2026 (monid run 01M9DQF47DBZGP4PM64KQ8FSSH) — bukan satu video sumber"
source_sha256: "-"
analyzed_at: "2026-12-09"
pacing_cut_per_min: 24
avg_shot_seconds: "2.50"
shot_length_range_seconds: "1.40-4.00"
subtitle_style: "kata per kata, kata aktif kuning #FACC15, maks 5 kata, font bold tanpa watermark"
color_scale: "day cerah: sky #8fc9f2, ground #93c96f, aksen #FACC15; golden opsional #ffc47c/#8a6f8a"
hook_audio_pattern: "0-2s hook visual + VO langsung, jeda 0.25s antar scene, BGM -16 dB, SFX -20 dB"
evidence:
  pacing: "TikTok ID trending 9 Des 2026: median durasi 17,5 dtk; ≤15 dtk engagement median 14,32%; pacing internal 2,50 dtk/shot dipertahankan"
  subtitle: "default internal static chunk 4-6 kata (DESIGN.md §2); tren memakai kata-aktif — kandidat queue, belum diadopsi"
  audio: "BGM -16 dB + SFX -20 dB diterapkan di cartoon/three_dynamic/explainer sejak 2026-12-09 (scripts/gen_bgm_sfx.py untuk explainer); evidence pola: monid music chart 9 Des 2026"
  color: "audit render 9 Des 2026: visual flat_vector 6/10 vs tren; hook angka raksasa + maskot persona tetap fajri diterapkan"
```
<!-- REA-VIDEO-PATCH:END -->

---

## 6. Identitas & Branding Wajib
| Item | Nilai Wajib |
|---|---|
| Resolusi | `1080x1920` (vertikal 9:16) |
| FPS | `30 fps` |
| CTA / Follow | `@mhfajri_silmi` |
| Profil Pemilik | Muhammad Al-Fajri Silmi \| AI Engineer \| `mhfajrisilmi.my.id` |
| Saluran Sosial | Instagram (`@mhfajri_silmi`) & Facebook Page (`Jurnal Harian Fajri`) via Zernio |
| Watermark | Bersih dari watermark platform pihak ketiga (TikTok, CapCut, dsb.) |

---

## 7. Protokol Eksekusi & Pelaporan
1. Jalankan seluruh alur secara otomatis (*zero-interruption*) kecuali user menyertakan flag `/desain`.
2. Saat workflow GitHub Actions terpicu: pantau status atau berikan ID run yang jelas.
3. Laporkan hasil secara santai, padat, dan terstruktur:
   - **Command & mode** yang dijalankan
   - **File yang diperbarui** (job brief / config / kode)
   - **Status & Run ID GitHub Actions**

---

## 8. Arsitektur Riset Threads 2026-12-07

Keputusan adopsi dari 14 repo sumber didokumentasikan di `docs/RESEARCH_THREADS_2026-12-07.md`. Ringkasnya: Remotion yang ada tetap fondasi produksi; preset cartoon diadopsi sebagai data, helper VO dipusatkan di `scripts/_vo_common.py`, dan QA audio memakai subcommand `loudnorm`, `silence`, serta `loudness` di `scripts/qa_and_audio_tools.py`. Hyperframes, Motlab, Anatomy Reveal, three.quarks, dan Rapier tetap kandidat bersyarat/per-job sampai spike runner membuktikan kelayakannya. Hairline dan Tweakpane tidak menjadi dependensi runtime render. Library particle/physics bila dipakai per-job wajib memakai delta/step tetap dan seed eksplisit agar frame yang sama menghasilkan gambar yang sama.

## 9. Standar Visual C: 3D Cartoon Story (Sculta + BoneDry)

Engine: `skills/remotion-three-engine/` (kind `three_dynamic`) dengan template `templates/3d-cartoon-story/`.

1. **Pembagian engine:** Sculta hanya untuk geometri lingkungan/properti bernama dan statis (`model.sculta` → `model.glb`); BoneDry untuk rigging, skinning dan klip animasi karakter (`character.bd` → `character.glb`); Remotion + Three.js untuk scene, kamera, pemilihan klip, lighting, overlay dan komposisi video.
2. **Input job:** `narration.json` + `Scene.tsx` wajib; `model.sculta` dan `character.bd` opsional. Job dengan `character.bd` wajib terdeteksi sebagai `three_dynamic`. Jangan mengubah job three_dynamic lama yang tidak memakai BoneDry.
3. **Reproducible build:** pin `bonedry_ref` ke commit SHA (bukan branch bergerak). BoneDry build hanya jalan saat `character.bd` ada. Validasi output GLB harus memeriksa glTF header, `skins`, dan klip yang diminta scene (minimal `idle`, `talk`, `walk` untuk template).
4. **Frame determinism:** karakter memakai `THREE.AnimationMixer.setTime((frame - clipStartFrame) / fps)`; dilarang `mixer.update(delta)`, `useFrame`, timer atau wall clock. Kamera dan properti Remotion wajib fungsi murni dari `useCurrentFrame()` / `useVideoConfig()`.
5. **Asset manifest:** workflow menulis `public/job-assets/asset_manifest.json`; komponen scene hanya memuat GLB yang benar-benar dibuat oleh job. Tidak boleh mengasumsikan setiap job three_dynamic membawa model atau karakter.
6. **Identitas karakter:** gunakan kembali rig/asset karakter yang sama pada setiap segmen; ganti klip dan acting, bukan mesh/rig. Nama klip pada `Scene.tsx` harus cocok persis dengan nama animation dalam GLB.
7. **Lip-sync:** BoneDry `lip_sync()` pada template saat ini bersifat procedural dari teks script. Jangan klaim sinkron fonem-per-fonem dengan edge-tts sampai tersedia tahap WordBoundary-to-viseme yang tervalidasi.
8. **Audio dan render:** tetap gunakan `gen_three_vo.py`, WordBoundary, Remotion, dan tahap mux/stitch existing. Render berat tidak boleh dijalankan di homeserver.
9. **Review visual:** render pertama adalah hasil uji; cek karakter, orientasi sumbu, framing, klip, material, audio, subtitle dan safe-zone sebelum publish.

## 10. Standar Visual D: SVG Motion Graphics (Qwen-SVG-inspired)

Engine: `skills/remotion-three-engine/src/SvgMotionScene.tsx` dengan kontrak job opsional `jobs/<nama>/svg_scene.json`.

1. **Posisi arsitektur:** SVG adalah layer vektor 2D di atas Remotion + Three.js, bukan pengganti Sculta/BoneDry atau footage. Gunakan untuk kinetic typography, diagram, callout, chart, label, lower-third, ikon, dan panel UI.
2. **Representasi:** adopsi prinsip Qwen-SVG CodeImage (shape/path), CodeLanguage (teks SVG editable), dan CodeVideo (timeline eksplisit). Qwen-SVG tetap riset/referensi; tidak ada model inference atau CodeAudio Qwen-SVG yang dipasang di runtime farm.
3. **Kontrak input:** file `svg_scene.json` opsional di root job `three_dynamic`, format `version: 1`, `viewBox`, dan `elements`. Workflow menyalinnya ke `public/job-assets/svg_scene.json`; jika tidak ada, file default berisi elemen kosong sehingga job lama tidak berubah.
4. **Node yang didukung:** `g`, `rect`, `circle`, `ellipse`, `line`, `path`, `polygon`, `polyline`, `text`, `defs`, `linearGradient`, `radialGradient`, `stop`, dan `clipPath`. Pakai teks sebagai `text` dan ilustrasi khusus sebagai `path`.
5. **Determinisme:** semua gerak wajib memakai keyframe integer `frame` dan channel `x`, `y`, `scale`, `rotate`, `opacity`. Renderer menginterpolasi dari `useCurrentFrame()`; dilarang CSS animation, SMIL, timer, wall clock, dan random.
6. **Keamanan:** tidak boleh ada script, event handler, external resource, atau `foreignObject`. Renderer mengabaikan atribut event handler dan skema URL `javascript:`. Tidak menambah dependensi npm.
7. **Komposisi:** urutan layer three_dynamic adalah scene 3D → SVG overlay → CTA/caption existing. Template cinematic no-TTS tetap terkunci dan tidak disentuh oleh overlay ini.
8. **Validasi:** `npx tsc --noEmit` di workflow render memeriksa komponen SVG bersama engine; render visual pertama tetap wajib direview untuk safe zone, clipping, font, kontras, dan timing.

Skill Hermes: `skills/svg-motion-maker/SKILL.md`; contoh: `templates/svg-motion/example.svg_scene.json`.

## 11. Registry GitHub Actions (SSOT routing & gate)

Semua encode MP4 1080x1920 30fps WAJIB lahir dari GitHub Actions. Workflow yang sah hanya tiga; skill/workflow lain tidak boleh menjalankan encode sendiri di homeserver.

### 11.1 Workflow & kind

| Workflow | Trigger | Kind yang ditangani | Engine |
|---|---|---|---|
| `render.yml` | `workflow_dispatch` (`job_name` wajib) | semua kind di bawah | sesuai marker job |
| `preview.yml` | `workflow_dispatch` (`job_name` wajib, `frames` opsional) | explainer saja | `skills/remotion-explainer` (stills + `sheet.jpg`, tanpa encode MP4) |
| `analyze-ref.yml` | `workflow_dispatch` | analisis video referensi → patch blok `REA-VIDEO-PATCH` | `rea-video-cloud` |

Deteksi kind di `render.yml` dari marker file di `jobs/<job_name>/` (urutan prioritas):

1. `sing` (`song_config.json`) / `narration.json` → `three_dynamic` (`skills/remotion-three-engine`)
2. `motion_director` (`director_request.json`/`director_plan.json`) → `skills/motion-director`
3. `ui_lyric` (`ui_plan.json`) → `skills/ui-lyric-engine`
4. `cartoon_3d_short` (`cartoon_job.json`) → `skills/cartoon-3d-short`
5. `remotion_job.json` → `explainer` (`skills/remotion-explainer`, template `flat_vector`/`news_pulse`/`explainer`/`notebook`)
6. `shorts_id.json` → `skills/remotion-shorts-id`; `shorts_skill.json` → `skills/remotion-shorts-skill`; sisanya `legacy` (`scripts/`)

Skill Hermes `video-render-actions` adalah router masuknya; skill per-lane (`remotion-explainer`, `remotion-motion-craft`, `remotion-three-dynamic`, `ui-lyric-motion`, `rea-video-cloud`) hanya aturan lane, bukan jalur render alternatif.

### 11.2 Skill non-produksi (arsip, bukan jalur farm)

`cartoon-video-maker` (Pillow lokal) dan `kinetic-lyric-video` (Pillow+ffmpeg lokal) **bukan jalur produksi farm** — encode lokalnya melanggar §0 di homeserver 1,8 GiB. Keduanya boleh dibaca untuk referensi tema/mekanik, tetapi output produksi wajib lewat kind di §11.1. `ascii-video` dan `manim-video` hanya eksplorasi dokumentasi, tidak terdaftar sebagai kind mana pun.

### 11.3 Gate kualitas (blocking, di runner — jangan di-bypass)

1. **Validator pre-push lokal:** `python3 scripts/validate_news_job.py jobs/<nama>` — skema, `triggerWord` kartu multi, estimasi durasi dari jumlah kata (WARN >33 dtk, ERROR >40 dtk), handle `@mhfajri_silmi`. ERROR = jangan push.
2. **Gate anti-beku:** `scripts/freeze_gate.py` di `render.yml` sebelum upload `final.mp4` — jendela beku >=2,0 dtk atau share >25% membuat run gagal dan final tidak di-upload.
3. **QC platform:** `vendor/ffmpeg-skill/scripts/check.py --platform shorts` (loudness/codec/pixfmt) — blocking.
4. **QA sheet:** `scripts/qa_and_audio_tools.py sheet+metrics` selalu dibuat dan di-upload sebagai artefak `-qa`.
5. **Determinisme:** grep melarang `useFrame`, `requestAnimationFrame`, `Date.now`, `Math.random`, timer di kode render.

Loop kerja baku: tulis job → validator → (opsional) `preview.yml` → commit/push → `render.yml` → verifikasi artefak (`render-<job>`, `render-<job>-qa`, `freeze_report.txt`, `platform_check.json`) → unduh + `ffprobe`. Klaim selesai hanya dari angka terukur, bukan status run semata.

### 11.4 Safe zone tunggal

Satu definisi yang menang untuk semua engine explainer 1080x1920: `skills/remotion-explainer/src/theme.ts` → `SAFE_ZONE` (x 48..880, y 180..1600) + `SUBTITLE_TOP`/`TOP_PILL_*`. Angka safe zone di skill mana pun (termasuk `remotion-motion-craft` 96/192/288/672) diganti rujuk ke konstanta ini. Handle/CTA tidak boleh diletakkan di y>1600 (zona UI TikTok/Reels).

### 11.5 Mode notebook (template `notebook`, gaya Buku Sketsa)

Komposisi `NotebookVideo` di `skills/remotion-explainer/src/NotebookVideo.tsx`, dispatch template `notebook` → `NotebookVideo` di `render.yml` dan `preview.yml`. Kontraknya fleksibel per job, tetapi katalog visualnya bertema RENDER:

1. **Narasi bebas.** `remotion_job.json` dengan `"template": "notebook"`, scene berisi `narration`, `pose`, `tape`, `title`, dan `stickers[]`. Berita apa pun boleh; tidak ada teks wajib selain handle `@mhfajri_silmi`.
2. **Stiker wajib terikat kata.** Setiap stiker WAJIB punya `triggerWord` yang muncul persis di `narration` scene-nya (validator menolak stiker yatim). Stiker tampil samar 0.22 sebelum kata itu diucapkan, lalu penuh + pop spring saat kata lewat. Kind yang sah adalah katalog render di `NotebookStickerKind` (`speech_bubble`, `progress_bar`, `percent`, `clock`, `hourglass`, `gear`, `server`, `code_terminal`, `filmstrip`, `play_button`, `folder`, `search`, `checklist`, `notification`, `error_x`, `lightbulb`, `question`, `arrow`, `star_burst`, `thumbs_up`).
3. **Sistem visual terkunci.** Kertas krem bergaris + margin merah (`NOTEBOOK`/`NOTEBOOK_LAYOUT` di `theme.ts`), font Caveat 400/600/700 (hanya weight itu yang tersedia di sumbernya), stick figure 6 pose, subtitle karaoke pill putih highlighter kuning di `SUBTITLE_TOP`, nomor halaman `hal. N`, ghost hanya pada figur scene sebelumnya (ghost title dilarang — bertabrakan dengan title aktif).
4. **Pilot:** `jobs/berita-render-notebook-20261213` — berita tentang render di cloud, semua stikernya katalog render dan terikat kata. Preview terverifikasi run `49099282331`.
