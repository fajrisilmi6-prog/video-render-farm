# DESIGN.md — Acuan Induk video-render-farm

**Status:** Single Source of Truth (SSOT). Semua skill creator, penulis job, dan workflow video di repo ini wajib membaca dan mengikuti file ini sebelum menulis `jobs/<nama>/`, `SKILL.md`, atau memicu render. Kalau ada konflik dengan skill lain, file ini yang menang.

**Hierarki (berlaku sejak 2026-12-03):** aturan **Slash Command Router** dari user (`/berita`, `/editorial`, `/lirik`, `/vscode`, `/desain`, `/eksekusi`, `/render`, `/revisi`) **MENANG** atas file ini. Bila router memerintahkan hal yang berbeda (mis. intro terang, tanpa TTS, tanpa subtitle, posisi subtitle lain), ikuti router lalu perbarui file ini pada commit yang sama.

Repo: `fajrisilmi6-prog/video-render-farm` · Branch utama: `main` · Renderer: GitHub Actions `ubuntu-latest` · Lokal: Homeserver RAM 1,8 GiB.

## 0. Prinsip keselamatan (tidak bisa dinegosiasi)

- Homeserver **DILARANG** menjalankan `npm install`, `pip install rea-video`, Chromium, `npx remotion render`, atau render video lokal. Semua eksekusi berat terjadi di runner GitHub Actions.
- Tugas lokal hanya: menulis/menyunting file, `git commit`, `git push`, memicu `gh workflow run`, lalu `gh run watch`/`gh run download`.
- Jangan ubah `9router.service`, `hermes-gateway.service`, `tailscaled`, atau `ssh`.
- Referensi visual dari repo pihak ketiga dipakai untuk **gaya**, bukan untuk menyalin naskah, karakter, footage, atau suara orang lain.
- Setiap video wajib punya voiceover Bahasa Indonesia asli buatan kita sendiri. Tidak ada video tanpa VO. **Pengecualian:** mode `/lirik` & `/vscode` (Mode 4) memakai audio musik asli tanpa TTS — lihat §0.1.

## 0.1 Otoritas Slash Command Router & mode audio

Router user di atas file ini. Ringkas:

| Perintah | Mode | Audio | Subtitle |
|---|---|---|---|
| `/berita`, `/editorial` | Editorial neobrutalism | edge-tts VO | static chunk 4–6 kata di bawah main card |
| `/lirik`, `/vscode` | Cinematic 3D VS Code (`three_dynamic`) | **audio musik asli, TANPA edge-tts** | **TIDAK ADA overlay** |
| `/desain` | Tahap 1 saja: tulis `DESIGN_BRIEF.md`, lalu berhenti | — | — |
| `/eksekusi`, `/render` | Tahap 2: kode Remotion + push + Actions | ikut job | ikut job |
| `/revisi` | Patch job terakhir, tanpa rombak konsep | ikut job | ikut job |

### Aturan audio di repo (wajib)

1. Audio asli untuk `/lirik` & `/vscode` diambil dari path lokal user (mis. `/home/fajri/Music/lagu.mp3`) **hanya sebagai sumber**. Jalankan `python3 scripts/stage_audio.py --job <job> --from <path-lokal>`; script menyalin file ke **dua** tempat:
   - `jobs/<job>/audio.<ext>` — sumber kanonik job;
   - `skills/remotion-three-engine/public/audio/<job>.<ext>` — salinan di `public/` yang **ikut di-commit & di-push** agar terbaca GitHub Actions.
   Keduanya wajib masuk commit yang sama. Runner menyalin audio `public/audio/` ke `public/vo.mp3` saat build.
2. **DILARANG** menulis path lokal (`/home/fajri/...`, `/Users/...`, `C:\Users\...`) di `Scene.tsx`, `narration.json`, `no_tts.json`, atau kode engine. Step `Guard audio repo & path lokal` di `render.yml` menggagalkan render bila menemukannya, dan `stage_audio.py` menolak menulis job yang bocor path lokal.
3. Mode tanpa TTS aktif lewat `jobs/<job>/no_tts.json` (`{"mode":"no_tts","audio":"audio.mp3","public_audio":"skills/remotion-three-engine/public/audio/<job>.mp3","captions":false}`) atau input `no_tts: true` pada `gh workflow run render.yml`. Hanya valid untuk `three_dynamic` dan `ui_lyric`.
4. `scripts/gen_no_tts_timing.py` membuat `scene_timings.json` + `word_timestamps.json` sintetis (agar animasi typing tetap jalan) dan menulis `public/render_mode.json` = `{"mode":"no_tts","captions":false}`. `MainComposition` membaca file itu dan **mematikan** overlay subtitle; `gen_three_vo.py` mengembalikan `captions: true` saat TTS dipakai lagi.
5. `render.yml` wajib men-skip `edge-tts` untuk mode ini: step `Generate VO 3D + edge-tts` hanya jalan bila `NO_TTS != 'true'`, lalu step `Verifikasi mode tanpa TTS` gagal bila `render_mode.captions != false`, `vo.mp3` tidak ada, atau ada jejak `edge_tts` di artefak. Untuk `ui_lyric`, step verifikasi terpisah memastikan audio asli ada dan tidak ada file `.srt`/`.ass` yang menempel.

## 1. Identitas & branding default

| Item | Nilai default |
|---|---|
| CTA / follow | `@mhfajri_silmi` |
| Identitas | `Muhammad Al-Fajri Silmi | AI Engineer` |
| Situs | `mhfajrisilmi.my.id` |
| Platform utama | Instagram Reels & Facebook Page (via Zernio) |
| Resolusi | `1080x1920` (vertikal 9:16) |
| Frame rate | `30 fps` |
| Bahasa | Bahasa Indonesia |
| Watermark | Bebas watermark platform lain. Tidak boleh ada logo TikTok/YouTube/CapCut di dalam frame. |

Teks CTA di end-card memakai `@mhfajri_silmi`, bukan handle generik. Setelah render, publikasi hanya lewat skill `zernio-ig-fb-publish` (dry-run dulu, konfirmasi user, baru posting).

## 2. Tata letak & safe zone

Koordinat dalam piksel pada frame `1080x1920`:

```text
x aman        : 56 .. 920        (lebar maks 864 px)
y aman        : 110 .. 1520      (tinggi maks 1410 px)
kolom kanan   : x > 920 dikosongkan dari teks/kartu penting (tombol like/komentar/share)
area bawah    : y > 1520 dikosongkan dari elemen penting (caption platform)
judul/HUD     : mulai y = 110, rata kiri x = 56
subtitle      : blok di sekitar y = 1260..1520, rata tengah dalam x = 56..920
CTA end-card  : di dalam x = 56..920, jangan menimpa subtitle aktif
```

Aturan:

1. Teks, label, callout, dan kartu UI **tidak boleh** keluar dari kotak aman.
2. Jangan menaruh elemen penting di `x > 920` atau `y > 1520`.
3. Subtitle maksimal 5 kata terakhir yang terlihat; kata aktif disorot kuning `#FACC15`.
4. Satu hero per frame: 60% dasar, 30% permukaan, 10% aksen. Glow/cahaya hanya untuk satu elemen hero.
5. Tipografi: hero 80–140px, weight 600–800, `letterSpacing: -0.03em`, `lineHeight: 1.05`; body 28–44px.
6. Semua animasi deterministik dari `useCurrentFrame()` / `spring()`. Dilarang `Math.random()`, CSS animation, `Date.now()`, dan `useFrame()` pada kode job.

## 3. Standar gaya visual (multi-mode)

Pilih satu mode per job dan cantumkan di `jobs/<nama>/plan.md` atau di field `mode` job JSON.

### Mode 1 — `cartoon-3d-story` (`cartoon-3d-short`)

Berasal dari kontrak `mromidev/claude-animated-shorts` (template disalin ke `skills/cartoon-3d-short/templates/`, laporan gaya di `references/`).

- Karakter: kartun 2D *billboard* ber-outline tinta plum (`#241726`) di dunia 3D *low-poly* berwarna cerah. Kepala bean, proporsi ±3,5 head-height, tanpa blush/catchlight.
- Gambar karakter memakai `Pen`, `bodyFront`, `townsfolk`, `KID` dari `src/_bridge/toon.ts` ke `CanvasTexture`, lalu dipasang sebagai sprite yang menghadap kamera.
- Dunia: geometri sederhana, `flatShading`, ≤3 light, tanpa tekstur besar; outline dunia memakai mesh backside hitam (bukan pass ink berat).
- Kamera: bergerak per segmen (wide → medium → close), *smootherstep* glide 18–40 frame, hard cut hanya pada lompatan tempat/waktu, roll ≤5°, tiap hold ada *creeping push-in*.
- Depth-of-field ringan aktif lewat `fog` deterministik (`#bcd8ec`, near 18, far 55) di `ActiveScene.tsx`, BUKAN `EffectComposer`/`DepthOfField`. `EffectComposer` dilarang oleh aturan engine 3D dan berisiko frame blank pada `--gl=angle`.
- **Wajib pin `@react-three/postprocessing` tepat `3.0.4`** di `package.json` skill sesuai kontrak upstream. Versi lain berisiko blank; pin tetap dipertahankan walaupun engine aktif tidak memakai pass-nya.
- **Dilarang `useFrame`, `Date.now()`, `Math.random()`** di `Scene.tsx`/`ActiveScene.tsx`. Semua motion, termasuk kamera, dihitung dari `useCurrentFrame()` + props timing.
- `ThreeCanvas` wajib memakai `width`/`height` dari `useVideoConfig()`, bukan angka hardcode. Urutan grade: fog → warna netral → subtitle. Film grain **off** (menggandakan ukuran file).

Kontrak `story.ts` (dipakai template asli sebagai acuan; file job tidak mengubah engine):

```ts
export const FPS = 30;
export const TOTAL = <jumlah frame dari audio>;
export const SHOTS: ShotDef[] = [{id, a, b, light, crowd, tau}]; // a/b = frame in/out
export const XFADE: Record<number, number> = {};                 // crossfade saat pindah tempat/waktu
export const FLASH_AT = <frame>;                                 // flash putih singkat setelah hook
export const CAMS: Record<number, Key[]> = {1: [{f, dur?, cut?, s: f => ({pos, look, fov, roll})}]};
export const KICKS: number[] = [];                               // impact shake 7 frame
export const DOF: Dof[] = [];                                    // cInf per beat
export const FOREGROUND: Fg[] = [];                              // prop dekat lensa
```

Kontrak engine repo ini (yang benar-benar dirender):

```text
jobs/<nama>/cartoon_job.json  -> {title?, voice, gap_seconds, segments:[{id,text,character?}]}
skills/cartoon-3d-short/public/voice.wav          <- generated by edge-tts
skills/cartoon-3d-short/public/words.json         <- [{text,start_ms,end_ms,scene_id}]
skills/cartoon-3d-short/public/word_timestamps.json <- alias words.json untuk engine
skills/cartoon-3d-short/public/scene_timings.json <- [{id,start_frame,end_frame,duration_frames}]
skills/cartoon-3d-short/src/duration.json         <- {durationInFrames}
```

Job boleh menyediakan `jobs/<nama>/Scene.tsx` untuk menimpa `src/ActiveScene.tsx` (runner yang menyalin). Wajib menerima props `{sceneTimings: SceneTiming[], segments: JobSegment[]}` dan mengekspor default komponen.

### Mode 2 — `explainer-isometric` & `remotion-2d`

Dipakai oleh `remotion-explainer`, `remotion-shorts-id`, `remotion-shorts-skill`, dan skill 2D lainnya.

- HUD langkah di atas (`x: 56..920`, `y: 110..260`): penanda langkah 1/2/3, progress tipis, tanpa logo platform.
- Callout label: garis tipis + kartu kecil, menempel ke objek yang dijelaskan, tidak menutup subtitle.
- Kartu UI bersih: radius konsisten, background solid/translusen, satu aksen warna per kartu, shadow lembut.
- Subtitle sorot kuning per kata: kata aktif `#FACC15`, kata lain `#fffdf4`, maks 5 kata, mengikuti `word_timestamps.json`/`words.json` (bukan perkiraan).
- Grid isometrik opsional memakai satu theme file; jangan menyebar angka warna/ukuran ke komponen.

### Mode 3 — `ui-lyric-motion` (UI lyric 9:16)

Dipakai untuk video lirik bergaya UI tanpa VO. Skill: `~/.hermes/skills/ui-lyric-motion`
(auto-fetch lirik LRCLIB + artwork iTunes, sinkron via `9router-stt` bila klip/remix/sped-up).

- Job wajib memuat `ui_plan.json` + `audio.mp3`; `cover.jpg`/`avatar.jpg` disalin workflow
  ke `public/assets/`. Audio klip dipetakan langsung, TANPA edge-tts/VO.
- `scenes[]` memuat `start_frame`/`end_frame`, `component` (`spotify_lyrics`, `ig_dm`,
  `notepad_highlight`, `ios_settings`, `desktop_windows`), `text`, dan `layout` di safe zone.
  `end_card` wajib berisi CTA `@mhfajri_silmi`.
- Sorot karaoke maks 5 kata, kata aktif `#FACC15`; rotasi komponen mengikuti baris/bait.
- Komponen dengan latar terang (`notepad_highlight`, `ios_settings`) WAJIB memakai teks gelap:
  kata aktif = teks gelap di atas highlight `#FACC15`, bukan teks kuning di atas kertas putih.
- End card memakai monogram, bukan cover/avatar artis, agar tidak tabrakan identitas.
- Tag metadata LRC (`[ti:]`, `[ar:]`, `[offset:0]`, ...) BUKAN baris lirik dan dilarang masuk `scenes[]`.
- Mux final memakai `apad` + `-t <durasi_video>` (BUKAN `-shortest`) agar CTA tidak terpotong
  saat audio klip lebih pendek dari video.
- Engine: `skills/ui-lyric-engine/` (JS biasa + `remotion`). Dilarang `Math.random()`,
  `Date.now()`, logo platform, dan elemen di luar safe zone. Render tetap di Actions.
- Engine memakai `src/lib/mograph_kit.js` (port CommonJS) untuk `evalCamChain`,
  `Trans`, dan `LiveWaveform`; `mograph_kit.tsx` disimpan di `src/lib/` sebagai acuan tipe.
- Runner wajib menimpa `skills/ui-lyric-engine/public/audio_wave.json` lewat
  `qa_and_audio_tools.py audio ... 30` sebelum render. File di repo hanya placeholder.

### Mode 4 — `cinematic-3d-vscode` (`/lirik`, `/vscode`)

Engine: `skills/remotion-three-engine/` (kind `three_dynamic`). Ciri wajib:

- Kode TypeScript di editor 3D adalah **satu-satunya** tempat lirik tampil; tidak ada caption overlay di bawah.
- Audio = musik asli dari job (volume 1.0, tanpa gain VO 1,35x, tanpa bed sintetis), mux `apad` + `-t <durasi_video>`.
- Kamera 3D perspective tracking, mirror reflection, glowing cursor, terminal log puitis.
- Durasi komposisi = durasi audio + 0,5 s (`durationInFrames = ceil((durasi + 0,5) * 30)`).
- `narration.json` tetap dipakai, tetapi hanya sebagai daftar segmen/lirik untuk urutan scene (bukan sumber TTS).

### Prinsip kinetic-mograph (berlaku semua mode, wajib)

Sumber: skill `~/.hermes/skills/kinetic-mograph-master` (`kinetic-mograph-master`). File itu SSOT untuk fisika gerak; ringkasannya mengikat di sini.

1. **Additive Keyframe Overlapping.** Dilarang merangkai keyframe kamera sekuensial dengan `interpolate(f, [0,30,60,90], ...)` yang berhenti total (`V = 0`) di tiap simpul. Gunakan `evalCamChain()` / `add()` dari `skills/ui-lyric-engine/src/lib/mograph_kit.js` (port CommonJS) atau `mograph_kit.tsx` untuk engine TypeScript. Posisi total adalah penjumlahan segmen: `P_total(t) = P0 + ΣΔP_i(t)`, sehingga `V_total = ΣV_i` tidak pernah nol dan belokan menjadi busur inersia organik.
2. **Overlap 65%–84%.** Gerak kamera berikutnya wajib mulai pada 65%–84% progres gerakan sebelumnya (target 77%, ≈7–15 frame @30 fps). `buildCamMoves()` memakai faktor 1,3× jarak anchor → overlap 76,9%. Kurva: `EZ.amTail` (ekor panjang), `EZ.amMid` (estafet), `EZ.amSym`/`EZ.amSmooth` (settle), `EZ.whip` (whip antar scene).
3. **Tidak ada jeda kamera mati.** Pengecualian hanya *freeze frame* dramatis yang memang mengikuti drop musik/vokal. Arah gerak yang berubah sudut wajib di-overlap agar tidak membentuk siku 90°.
4. **Dilarang black flash.** Pakai `Trans` dari `mograph_kit`: scene lama **tetap opaque** (`opacity = inP`, BUKAN `inP * (1 - outP)`), keluar dengan blur + sedikit `scale`, scene baru fade-in dari blur di atasnya. Wrapper scene baru yang slide-in harus `transparent` sampai kartunya menutupi layar. Jangan memakai `inset: -80` pada `<AbsoluteFill>` (menggeser pusat); pakai `scale(1.06+)` + `transformOrigin: '50% 50%'` untuk overscan.
5. **Tiga fase per elemen.** Masuk (blur-in/spring/draw) → hidup (drift/kamera/latar bergerak) → keluar (whip/blur-out/match-cut). Maksimal ±6 frame tanpa perubahan visual pada subjek utama. Scene tumpang tindih ±8 frame dengan blur-crossfade. Tiap scene membawa minimal satu elemen dari scene sebelumnya. Dilarang pola "fade-in lalu diam".
6. **Envelope audio sebelum render.** `scripts/qa_and_audio_tools.py audio <audio> <out.mp3> <out.json> 30` wajib dijalankan di runner sebelum render untuk menghasilkan envelope RMS 30 fps. `LiveWaveform` membaca JSON itu (bukan angka perkiraan). Hindari komponen `<Audio src={staticFile(...)}>` di sandbox: render video tanpa audio lalu mux dengan `ffmpeg -c:v copy -c:a aac -b:a 192k -shortest` (mode VO). Khusus Mode 3 ui-lyric, tetap pakai `apad` + `-t <durasi_video>` supaya CTA tidak terpotong. `LiveWaveform` ditempatkan di `bottom: 420` (garis dasar y ≈ 1500), masih di dalam safe zone bawah y ≤ 1520.
7. **QA jujur, di runner saja.** `python3 scripts/qa_and_audio_tools.py metrics <video> --fps 10 --center 0.5` setelah render, lalu tampilkan di log Actions. Dilarang membandingkan `near_static %` dari sampling FPS yang berbeda (10 fps vs 30 fps tidak setara). Selalu baca metrik **CENTER (50%x50%)**, bukan hanya full-frame: gradien latar yang bergeser atau waveform kecil di bawah bisa menyamarkan subjek utama yang diam. Target `near_static %` mendekati 0. Perbaiki temuan terukur, bukan perasaan.

Semua perintah pada butir 6–7 (ekstraksi audio, contact sheet, metrics, render) **wajib** di GitHub Actions. Homeserver hanya menyalin file, `py_compile`/`node --check`, commit, push, dan memicu workflow.

### Prinsip gerak tambahan — `antigravity-animation` (pelengkap kinetic-mograph)

Sumber: `~/.hermes/skills/antigravity-animation/` (`antigravity-cartoon-3d-short`, `antigravity-captions`,
`antigravity-minecraft-shorts`, `antigravity-minecraft-story`; upstream `enraidev/antigravity-animation-skills`).
Angka di bawah diukur dari studi 20 short + short yang sudah jadi, dan **melengkapi** — bukan menggantikan —
blok kinetic-mograph di atas. Bila keduanya bentrok, kinetic-mograph menang untuk kamera; angka di sini menang
untuk akting, spring, dan stagger.

Rujukan file (baca hanya yang perlu, di folder skill tersebut):
`antigravity-cartoon-3d-short/references/motion-camera.md` (kamera + akting),
`bible/characters.md` ("Rig layer" + "Acting Principles"), `bible/style.md` (kamera terukur),
`presets/camera_recipes.json` + `presets/acting_presets.json` (angka siap pakai),
`references/reports/motion.md` (tabel pengukuran), `antigravity-minecraft-story/RULES.md` (durasi & beat).

#### A. Spring rig — tiap bagian adalah spring teredam, bukan bounce kalengan

1. **Overlap dari delay per bagian**, bukan dari satu kurva global: pelvis 0 f → shoulders 1 → chest/lean 2 →
   hands 2 → head 4, dan **mata −3 f (mata bergerak lebih dulu)**. Wajah memimpin badan 4 f.
2. **Antisipasi otomatis:** setiap perubahan besar didahului gerakan kecil ke arah berlawanan selama 4 f.
3. **Kaki terplantar (IK):** pelvis bergeser (`hipX`) dan turun (`sink`), telapak tidak pernah meluncur,
   lutut yang menekuk. Satu langkah 9–12 f, bob badan 3–7% tinggi (terendah saat kontak), lean 1° saat
   passing dan 5–7° saat kontak.
4. **Life layer selalu hidup:** berat badan pindah kaki tiap ~3 s (contrapposto), napas di bahu + pelvis,
   kepala drift, mata melirik, blink menyertai lompatan mata. Dilarang ada figur beku — termasuk figuran.
5. **Tangan** adalah spring di ruang dunia: selalu tertinggal dari badan dan bergerak di busur (sumbu y
   lebih lambat dari x). Topi/rambut/curl menyeret sampai 6° di belakang, kartu meregang sampai 3,5%.
6. **Tuning:** `hz` = kecepatan, `z` = damping (makin kecil makin overshoot). Ubah di tabel `PART`, jangan
   menambah `Math.sin` manual per bagian.

#### B. Kurva akting — `hit()`, bukan `smooth()`

7. **`hit(n, d=4, os=0.28, s=8)`**: keluar cepat → **overshoot 28%** → tahan. Dilarang `smooth()` untuk
   perubahan pose; `smooth()` hanya untuk glide kamera.
8. **Antisipasi 3 f / 7%** sebelum tiap key. Tiga fase wajib: antisipasi (3–6 f berlawanan) → aksi →
   follow-through/settle (overshoot lalu diam).
9. **Kepadatan akting:** 2–3 key badan per detik pada lead; ~3,7 swap ekspresi per detik saat bicara.
   Lean-in ~28° dalam 4 f.
10. **Swap ekspresi:** pop 1,5% squash + 2% stretch + 3° roll (1 f, disembunyikan di bawah blink), atau
    morph 10–40 f untuk perubahan perasaan lambat (`exprMorph`, setengah jalan 2 f sebelum kata).
    Dorong ekspresi melewati rasa natural: brow +6..+10 untuk tegas/curiga/marah — wajah tipis hilang di layar HP.
11. **Aksi (pukul/lempar/ambil):** wind-up 3–4 f, tahan 6–7 f di puncak, **strike 1 frame tepat di kata**,
    burst/cincin 4–5 f, dan camera kick di frame yang sama.
12. **Blink:** 4 f (setengah, tutup, tutup, setengah), tiap 0,5–2,3 s, plus satu blink di setiap swap ekspresi.
    Hanya pandangan menatap yang boleh membekukan kelopak.

#### C. Kamera — angka terukur (Mode 1–3)

13. **Glide, bukan snap:** smootherstep simetris 18–40 f, puncak **≤25 px/f** (median referensi 14–16).
    `puncak = 1,875 × jarak / durasi`, jadi durasi ≥ 0,075 × jarak (px). Glide dimulai `dur/2` sebelum kata
    yang dilayaninya.
14. **Cut untuk reframe besar:** pergeseran > setengah lebar frame atau zoom >40% = hard cut, bukan glide.
15. **Tidak ada hold mati:** tiap hold merayap masuk — 0,15–0,35%/f subjek tunggal, **≤0,1%/f untuk group
    shot**, 0,6%/f selama ~35 f pada kata pukulan.
16. **Roll 4–8°** di-glide ≥18 f hanya di beat penekanan; key tenang tetap dalam ±0,035 rad.
17. **Impact kick 7 f**, offset ganti tanda tiap frame (~3 px × kekuatan, roll ±0,23°/unit), mulai di frame
    impact; push berhenti di titik hit. Dilarang hand-held float.
18. **Whip maksimal 1 per short**, 7–25 f, hanya dengan motion blur terarah.
19. **Kepadatan:** ~6 gerakan kamera per 10 s. Kerumunan berdiri diam, kamera yang menyuplai gerak.
20. **Snap zoom** (pengecualian sah, hanya Formula B/punchline): ≤3 per short, FOV berubah ≥40% dalam 5–7 f
    dengan ease-out. **Shake kontinu** hanya di beat "tidak nyaman", ≤1 s, amplitudo ~1,5 px.
21. **Recipe kamera** (`presets/camera_recipes.json`): tiap recipe **wajib berakhir dengan drift** (dist/orbit
    berubah) supaya frame tidak mati; pindah angle harus `cut: true` atau smoothing akan menyapu kamera
    menembus dinding; group wide pakai `fov ≤ 64` (75 terbaca jauh dan statis). Tambah drift handheld 1,5 cm
    hanya lewat renderer, bukan keyframe.

#### D. Framing & komposisi (9:16 sempit)

22. Subjek beat di sepertiga tengah; tidak ada orang/objek penting dalam **20%** dari tepi samping. Karakter
    utuh di frame (hanya bawah yang boleh terpotong di medium shot ke atas).
23. Maksimal **2 orang berdampingan** di medium shot. Tiga atau lebih: wide dengan semua di tengah,
    segitiga kedalaman (satu depan, dua belakang), atau lensa mengunjungi satu per satu (glide 18–24 f,
    mendarat 0–3 f sebelum kata orang itu).
24. **Stagger kerumunan:** figuran dekat lead menoleh ke pembicara dengan offset 1–3 f, tawa 10% lebar /
    periode 8 f / rock ±6°; barisan jauh tetap diam. Figur masuk frame tidak boleh pop di tengah —
    profile march ease-out 24 f, di-stagger 5 f.
25. **Tanpa clipping/z-fighting:** tidak ada karakter/prop/dinding menembus yang lain, kaki tepat di atas
    permukaan, dua bidang yang berimpit digeser 0,001–0,01 m (jangan menumpuk geometri duplikat).

#### E. Pemetaan ke engine repo ini

| Kebutuhan | Implementasi |
|---|---|
| Kamera (overlap, whip, settle) | `skills/ui-lyric-engine/src/lib/mograph_kit.js` — `evalCamChain`, `EZ.amTail/amMid/amSym/whip` (sudah sesuai butir 13–18) |
| Spring/hit untuk kartu 2D & UI | port `hit()` (fast-out, 28% overshoot, hold) + tabel delay per bagian ke helper scene; dilarang `Math.sin` per elemen |
| Antisipasi & follow-through | sisipkan 3–4 f key berlawanan sebelum key utama, lalu 1 key overshoot 28% sebelum settle |
| Timing terhadap kata | semua key aksi/ekspresi mendarat **0–3 f sebelum** `start_ms` kata di `words.json` (`LEAD = 2 / FPS`) |
| Stagger | offset deterministik per indeks (`i * 2` frame), **bukan** `Math.random()` |
| Frame check | `frame_check.mjs` (Mode 1) dan `qa_and_audio_tools.py metrics` (semua mode) — **hanya di runner** |

Semua angka di atas tetap tunduk pada aturan keras: **tidak ada `npm install`, Chromium, atau render lokal
di Homeserver**. `frame_check.mjs`, `render_draft.mjs`, dan `render_final.mjs` dari paket antigravity hanya
boleh dijalankan di GitHub Actions (`~/video-render-farm`), dan paket `@react-three/postprocessing` tetap
terpin `3.0.4`.

## 4. Audio & subtitle — `Audio-First`

Urutan wajib:

1. Tulis naskah satu ide per segmen (hook → konteks → eskalasi → poin → CTA).
2. Pilih voice: `id-ID-ArdiNeural` (default) atau `id-ID-GadisNeural`.
3. `edge-tts` menghasilkan `voice.wav` (48 kHz stereo) **lebih dulu**, dengan `boundary="WordBoundary"`.
4. Ekstrak `WordBoundary` menjadi `words.json` berisi `text`, `start_ms`, `end_ms`, `scene_id`. Perbaiki timing manual bila perlu; semua visual mengikuti timing ini.
5. Durasi scene = durasi VO + lead 0,20 s + pad 0,30 s + gap 0,25 s (tail 0,50 s di scene terakhir). `durationInFrames = ceil((durasi audio + 0,5) * 30)`.
6. Render video (tanpa audio penting), lalu mux final:

```bash
# BGM ringan bisa dibuat dulu di runner (contoh): dua pad + lowpass
ffmpeg -y -f lavfi -i "sine=frequency=196:sample_rate=48000" \
  -f lavfi -i "sine=frequency=294:sample_rate=48000" \
  -filter_complex "[0:a][1:a]amix=inputs=2:normalize=0,lowpass=f=700,volume=0.10[bed]" \
  -map "[bed]" -t <durasi_vo> -ar 48000 -ac 2 -c:a pcm_s16le work/bgm.wav

ffmpeg -y -i public/voice.wav -i work/bgm.wav \
  -filter_complex "[0:a]volume=1.0[vo];[1:a]volume=1.0[bed];[vo][bed]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.95[mix]" \
  -map "[mix]" -ar 48000 -ac 2 -c:a pcm_s16le work/final-audio.wav
ffmpeg -y -i work/raw/video.mp4 -i work/final-audio.wav \
  -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 192k -ar 48000 -ac 2 \
  -movflags +faststart work/final.mp4
```

Bila ada BGM/SFX dari `templates/audio/`, pakai level relatif: VO 0 dB, music ≈ -16 dB (volume 0,16), SFX ≈ -20 dB (volume 0,10), ducking 4–6 dB saat VO. Hindari clipping; cek `volumedetect`/`ebur128` di log runner.

**Mode tanpa TTS (`/lirik`, `/vscode`) — pengecualian sah:** langkah 2–4 di atas **dilewati**. `edge-tts` tidak dipanggil, tidak ada `words.json` dari WordBoundary, dan tidak ada caption overlay. Yang dipakai: `scripts/gen_no_tts_timing.py` (timing sintetis dari `narration.json` + durasi audio asli) dan audio musik dari job pada volume 1.0. Semua video lain tetap wajib VO `edge-tts`.

## 5. Kontrak cloud render GitHub Actions

Workflow: `.github/workflows/render.yml` (`workflow_dispatch` dengan `job_name`, `voice`). Runner `ubuntu-latest`, timeout 120 menit.

Aturan keras:

- Render wajib memakai `--scale 1 --gl=angle`. Fallback `--gl=swangle` hanya bila `angle` gagal di runner tanpa GPU; jangan hapus fallback.
- `npm install` hanya di runner. Lokal dilarang.
- Sebelum upload, bersihkan `/tmp/remotion-*` dan bundle sisa di runner agar tidak `ENOSPC`: `rm -rf /tmp/remotion-* "$RUNNER_TEMP"/remotion-webpack-bundle-* "$RUNNER_TEMP"/puppeteer_dev_chrome_profile-*`.
- Upload artifact: video final (`render-<job>`), VO/timing debug (`render-<job>-vo`), log saat gagal.
- Kirim Discord Webhook bila secret `DISCORD_WEBHOOK_URL` tersedia. **Kompres otomatis bila file > 9,8 MB** sebelum kirim: turunkan CRF/bitrate (`libx264 -crf 28 -preset veryfast -movflags +faststart`, audio `aac 96k`) sampai ≤ 9,8 MB atau maks 3 percobaan. Bila tetap besar, kirim hanya notifikasi + tautan artifact.
- Video final tetap `1080x1920`, 30 fps, H.264 `yuv420p`, `+faststart`.

Cara memicu:

```bash
cd ~/video-render-farm
git add jobs/<nama> && git commit -m "job: <nama>" && git push
gh workflow run render.yml -f job_name=<nama>
gh run watch <run-id>
gh run download <run-id> -n render-<nama>
```

## 6. Analisis referensi dengan `rea-video`

Workflow: `.github/workflows/analyze-ref.yml` (`workflow_dispatch`, input `video_url` atau `video_path`, opsi `commit`). Runner meng-clone `JuneYaooo/rea-video`, `pip install -e` mode ringan (**tanpa `[ocr,asr]` lokal berat**), `ffmpeg` dari apt, lalu:

```bash
rea-video decompose work/ref.mp4 -o work/ref --lang en --no-ocr --no-asr --no-survey --no-moments
rea-video videomd work/ref
python3 scripts/apply_videomd_to_design.py --out work/ref --design DESIGN.md
```

Keluaran `rea-video`: `VIDEO.md` (card + overview + map; format open VIDEO.md), `report.html` (manusia), `video/timeline.md` (satu baris per shot; key dengan `~` = inferensi), `video/rhythm.md` (cut/min, shot length, kurva perubahan, keyframe), `video/packaging.md` (subtitle/caption), `video/sound.md` (VO/BGM/SFX), `breakdown.json` (jangan dibaca agent langsung; terlalu besar).

Skrip `scripts/apply_videomd_to_design.py` hanya mengganti isi antara penanda `REA-VIDEO-PATCH:START/END`; bagian lain DESIGN.md tidak berubah. Hasil di-upload sebagai artifact `ref-analysis-<run_id>` (`VIDEO.md`, `report.html`, `DESIGN.md` ter-update). Bila input `commit=true`, workflow membuat branch `ref-update/<run_id>`.

Cara memicu:

```bash
gh workflow run analyze-ref.yml -f video_url=https://contoh/ref.mp4
# atau: gh workflow run analyze-ref.yml -f video_path=jobs/ref-video/ref.mp4 -f commit=true
```

## 7. Blok patch otomatis dari `rea-video`

Blok di bawah ini satu-satunya bagian DESIGN.md yang boleh ditulis ulang oleh `scripts/apply_videomd_to_design.py`. Agent/skrip boleh memperbarui field ini dari `VIDEO.md` + `video/rhythm.md` + `video/packaging.md` + `video/sound.md` tanpa menyentuh bagian lain.

<!-- REA-VIDEO-PATCH:START -->
```yaml
source_video: "https://www.tiktok.com/@dhotscliper/video/7707538134728199442?is_from_webapp=1&sender_device=pc"
source_sha256: "e7feb5002ecd1575df921fa4f413cf66e06f0696c406e881da7609949a543685"
analyzed_at: "2026-11-29T14:21:10Z"
pacing_cut_per_min: 12
avg_shot_seconds: "5.18"
shot_length_range_seconds: "2.70-9.40"
subtitle_style: "kata per kata, kata aktif kuning #FACC15, maks 5 kata, font bold tanpa watermark"
color_scale: "day cerah: sky #8fc9f2, ground #93c96f, aksen #FACC15; golden opsional #ffc47c/#8a6f8a"
hook_audio_pattern: "Voice** · Music** · Tempo: 191 BPM; A minor; ending: ends_with_video"
evidence:
  pacing: "video/timeline.md: 15 shot, rata-rata 5.18s, rentang 2.70-9.40s"
  subtitle: "packaging.md tidak dihasilkan (mode tools-only); pakai default internal"
  audio: "VIDEO.md/video/sound.md: - | Voice** · Music** · Tempo: 191 BPM; A minor; ending: ends_with_video"
  color: "video/look.md + VIDEO.md: tidak ada hex, pakai default"
```
<!-- REA-VIDEO-PATCH:END -->

Nilai default di atas dipakai sampai workflow `analyze-ref.yml` dijalankan dengan video referensi. Setiap pembaruan wajib mencantumkan `source_video`, `analyzed_at`, dan minimal satu baris `evidence`.

## 8. Checklist sebelum push / trigger

- [ ] Sudah baca DESIGN.md ini dan menentukan mode (1 atau 2).
- [ ] Job JSON valid; `segments[].id` unik; CTA memakai `@mhfajri_silmi`.
- [ ] Voice dan `gap_seconds` ditentukan lebih dulu; VO akan dibuat di runner.
- [ ] Semua teks/kartu berada dalam `x: 56..920`, `y: 110..1520`.
- [ ] Tidak ada `useFrame`, `Math.random()`, `Date.now()`, atau render lokal di Homeserver.
- [ ] Package cartoon mem-pin `@react-three/postprocessing@3.0.4`.
- [ ] Kamera memakai Additive Keyframe Overlapping (overlap 65%–84%), tanpa jeda `V = 0`.
- [ ] Transisi memakai `Trans` dengan scene lama tetap opaque (tidak ada black flash).
- [ ] Envelope audio 30 fps diekstrak sebelum render; `metrics --fps 10 --center 0.5`
      dijalankan di Actions dan nilai `near_static %` CENTER dibaca di log.
- [ ] Workflow memakai `--scale 1 --gl=angle`, cleanup `/tmp/remotion-*`, kompresi >9,8 MB, dan Discord webhook.
- [ ] Commit & push dulu, baru `gh workflow run ...`.
- [ ] Kalau memakai angka gerak `antigravity-animation`: tiap aksi/ekspresi mendarat **0–3 f sebelum** kata di
      `words.json`, overshoot 28% lalu hold, dan tidak ada figur beku (termasuk figuran).
- [ ] Tidak ada `smooth()` untuk perubahan pose; smootherstep hanya untuk glide kamera 18–40 f dengan puncak
      ≤25 px/f. Stagger deterministik per indeks, bukan `Math.random()`.
- [ ] Group shot memakai `fov ≤ 64` dan creep ≤0,1%/f; tiap recipe kamera berakhir dengan drift (tidak ada hold mati).

## 9. Peta file penting

```text
DESIGN.md                                  <- kamu sedang membaca
.github/workflows/render.yml               <- render semua mode
.github/workflows/analyze-ref.yml          <- analisis referensi -> VIDEO.md -> patch DESIGN.md
scripts/gen_cartoon_vo.py                  <- edge-tts -> voice.wav + words.json + scene timing
scripts/apply_videomd_to_design.py         <- patch aman blok REA-VIDEO-PATCH
scripts/prep_ui_lyric.py                   <- fetch + STT -> ui_plan.json (Mode 3)
scripts/qa_and_audio_tools.py               <- envelope RMS 30 fps + contact sheet + metrik QA
skills/ui-lyric-engine/                    <- engine Mode 3 (JS + Remotion)
skills/ui-lyric-engine/src/lib/mograph_kit.js   <- port JS: evalCamChain, Trans, LiveWaveform
skills/ui-lyric-engine/src/lib/mograph_kit.tsx  <- referensi TS asli dari kinetic-mograph-master
skills/cartoon-3d-short/                   <- template kloning + engine Mode 1
skills/remotion-explainer/                 <- Mode 2
skills/remotion-three-engine/              <- mode 3D dinamis lama (tanpa postprocessing)
~/.hermes/skills/antigravity-animation/    <- paket enraidev: bible/presets gerak, caption, Minecraft (materi saja)
jobs/<nama>/                               <- satu folder = satu job
```
