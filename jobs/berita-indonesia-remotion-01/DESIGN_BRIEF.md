# DESIGN BRIEF — Berita Indonesia (`remotion-explainer`)

- **Job ID:** `berita-indonesia-remotion-01`
- **Engine Target:** `skills/remotion-explainer` (Mode 2 — `remotion-2d`)
- **Spesifikasi Video:** `1080x1920` (9:16), `30 fps`, H.264 `yuv420p`, `+faststart`
- **Audio & Subtitle:** Voiceover Bahasa Indonesia via `edge-tts` (`id-ID-ArdiNeural`, `boundary="WordBoundary"`), subtitle word-level dinamis (`word_timestamps.json`, maks 5 kata terlihat)
- **Topik:** Berita Indonesia (ringkasan isu dan tren utama secara kualitatif; **tanpa klaim angka spesifik**)
- **Target Durasi:** `27 detik` (`~810 frame` @30fps, berada di rentang wajib `24–30 detik`)
- **Identitas & CTA Wajib:** `Muhammad Al-Fajri Silmi` | `@mhfajri_silmi` | `mhfajrisilmi.my.id`

---

## Visual Identity

Pendekatan visual mengusung **Editorial Newsroom Modern**: kontras antara kertas hangat (*warm newsprint*) untuk konteks/hook dan arang gelap (*dark terminal/slate*) untuk ringkasan cepat serta penutup CTA, sehingga perubahan segmen terasa hidup tanpa mengorbankan keterbacaan di layar ponsel.

### 1. Palet Warna (HEX)

| Peran Warna | Mode Light | Mode Dark | Penggunaan |
|---|---|---|---|
| **Background** | `#FAF7F2` | `#18181B` | Latar kanvas utama (`AbsoluteFill`) |
| **Surface / Card** | `#FFFFFF` | `#232329` | Kartu konten (`checklist_card`, `cta_profile`) |
| **Code Card Surface** | `#101014` | `#101014` | Panel terminal berita (`code_card`) agar kontras tinggi |
| **Primary (Ink/FG)** | `#1F1B17` | `#FAF7F2` | Judul scene, isi poin utama, avatar border |
| **Accent** | `#E0632A` | `#E0632A` | Kicker badge, ikon centang aktif, baris pertama ticker, tombol CTA |
| **Text Secondary / Muted** | `#8A817A` | `#A9A2B0` | Label HUD, counter langkah, bio profil |
| **Subtitle Base Text** | `#FFFDF4` | `#FFFDF4` | Kata subtitle non-aktif (di atas backing gelap semi-transparan) |
| **Subtitle Active Word** | `#FACC15` | `#FACC15` | Kata aktif saat diucapkan VO (`tMs` di rentang `start_ms..end_ms`) |
| **Subtitle Container Pill** | `#18181B` (opacity `86%`) | `#27272A` (opacity `82%`) | Panel pelindung kontras subtitle agar `#FFFDF4` & `#FACC15` selalu terbaca di tema light maupun dark |
| **Semantic Status** | `#2E9E68` (Positif) | `#D64545` (Alert) | Indikator ekspresi maskot & status poin |

### 2. Font Pairing Kontras

1. **Display / Headline & Kata Aktif Subtitle — `Plus Jakarta Sans`**
   - Weights: `700`, `800`
   - Karakter: geometris tegas, lebar huruf modern, kuat untuk judul besar (`60–66px`, `lineHeight: 1.05`, `letterSpacing: -0.03em`) dan kata aktif subtitle (`48px`).
2. **Body / Kicker / HUD / Metadata — `Manrope`**
   - Weights: `400`, `600`
   - Karakter: netral dan bersih di ukuran kecil-menengah (`22–32px`); dipakai untuk label kicker uppercase (`letterSpacing: 0.12em`), indikator langkah HUD, dan bio profil.
3. **News Ticker / Terminal Ringkas — `JetBrains Mono` (fallback `monospace`)**
   - Weight: `500`, `600`
   - Karakter: kontras editorial-teknis khusus di `code_card` (`28px`, `lineHeight: 1.38`) untuk membedakan ringkasan poin cepat dari kartu narasi biasa.

### 3. Efek Background Wajib (Deterministik)

Seluruh latar belakang di setiap scene wajib memiliki tiga lapis efek atmosfer berikut (dihitung murni dari `useCurrentFrame()`, **tanpa `Math.random()`**):

1. **Grid Halus (Editorial Micro-Grid):**
   - Pola garis `48px × 48px`, ketebalan `1px`.
   - Warna: `rgba(31, 27, 23, 0.045)` pada tema `light`, `rgba(255, 255, 255, 0.04)` pada tema `dark`.
   - Gerak: drift diagonal kontinu `(frame * 0.35) % 48` px pada sumbu X dan `(frame * 0.25) % 48` px pada sumbu Y.
2. **Subtle Grain (Film/Paper Texture):**
   - Overlay `<svg>` dengan `<feTurbulence type="fractalNoise" baseFrequency="0.82" numOctaves="2" stitchTiles="stitch" />` pada `opacity: 0.035` (light) dan `0.045` (dark), `mixBlendMode: 'overlay'`.
   - Gerak: transform `translate` periodik halus berbasis fungsi deterministik modulo frame (`(frame % 6) * 2px`) sehingga tekstur terasa organik tanpa membebani CPU/GPU runner.
3. **Vignette Halus:**
   - Lapisan `radial-gradient(circle at 50% 42%, transparent 48%, rgba(24,24,27,0.11) 100%)` untuk tema `light`, dan `radial-gradient(circle at 50% 42%, transparent 44%, rgba(0,0,0,0.46) 100%)` untuk tema `dark`.
   - Berfungsi mengarahkan fokus mata ke tengah `SafeArea` dan menjaga tepi frame tetap tenang di bawah ikon UI media sosial.

---

## Safe Zone

Resolusi kanvas penuh: **`1080 × 1920 px`**. Untuk menjaga keterbacaan di Instagram Reels dan Facebook Reels sekaligus memenuhi aturan margin ketat brief & `DESIGN.md`:

### 1. Koordinat Safe Zone (`x_safe` & `y_safe`)

- **Margin Atas:** `180 px` (memenuhi syarat minimal `180 px`) -> **`y_safe_min = 180 px`**
- **Margin Bawah:** `400 px` (memenuhi syarat minimal `320 px` dan batas `DESIGN.md` `y <= 1520`) -> **`y_safe_max = 1520 px`**
- **Margin Kiri:** `56 px` -> **`x_safe_min = 56 px`**
- **Margin Kanan:** `160 px` (memenuhi syarat minimal `120 px` dan batas `DESIGN.md` `x <= 920`) -> **`x_safe_max = 920 px`**

Ringkasan kotak aman:
- **`x_safe`: `56 .. 920` px** (lebar efektif **`864 px`**)
- **`y_safe`: `180 .. 1520` px** (tinggi efektif **`1340 px`**)

> **Catatan kompatibilitas renderer (`src/theme.ts`):** Konstanta `SAFE` eksisting di `skills/remotion-explainer/src/theme.ts` adalah `{ left: 47, top: 114, right: 880, bottom: 1543 }`. Untuk job ini, konten HUD/judul wajib dimulai minimal pada `y = 180` (padding atas internal `66 px` di dalam `SafeArea` eksisting atau memperbarui `SAFE.top = 180` & `SAFE.bottom = 1520`) agar margin atas `>= 180 px` dan margin bawah `>= 320 px` terpenuhi 100%.

### 2. Aturan Posisi Elemen di Dalam Safe Zone

| Elemen | Koordinat `x` | Koordinat `y` | Aturan Penempatan |
|---|---|---|---|
| **HUD & Progress Bar** | `56 .. 920` | `180 .. 228` | Kicker judul topik di kiri + indikator segmen/progress bar tipis (`height: 6px`) di kanan dalam batas `x <= 920`. |
| **Judul Scene (`scene.title`)** | `56 .. 920` | `244 .. 364` | Maksimal 2 baris, rata kiri, font `Plus Jakarta Sans` `60–64px` bold `800`. |
| **Kartu Konten Utama (`SceneCard`)** | `56 .. 920` | `390 .. 1030` | Tinggi `640 px`, radius `36 px`, padding internal `40 px`. Tidak boleh turun melewati `y = 1040`. |
| **Maskot SVG (`Mascot`)** | `760 .. 900` | `940 .. 1100` | Jangkar kanan-bawah menumpang sudut kartu utama, tetap di dalam `x <= 920` dan selalu di atas kotak subtitle. |
| **Subtitle Word-Level** | `56 .. 920` | `1220 .. 1490` | Blok pill berkontras tinggi (`height: 270 px`), rata kiri-tengah, maksimal 5 kata per jendela, jarak aman `30 px` di atas batas bawah `y = 1520`. |
| **CTA End-Card (`cta_profile`)** | `56 .. 920` | `390 .. 1030` | Monogram, nama, handle `@mhfajri_silmi`, bio, dan tombol CTA berada di dalam kartu utama; dilarang menyentuh `y >= 1220` agar tidak bertabrakan dengan subtitle penutup. |

---

## Motion & Pacing Rules

1. **Kurva Organik Wajib (Anti-Linear):**
   - Masuk kartu & elemen list: `spring({ frame, fps, config: { damping: 15, stiffness: 165, mass: 0.9 } })` (cepat keluar, settle lembut dengan micro-overshoot ringan).
   - Pergeseran UI, bar progress, dan shimmer: `Easing.bezier(0.22, 1, 0.36, 1)` (ease-out editorial) atau `Easing.bezier(0.65, 0, 0.35, 1)` (smooth estafet).
   - **Dilarang keras** memakai `Easing.linear` atau `interpolate` mentah tanpa kurva easing untuk perpindahan posisi, skala, atau opasitas UI.
2. **Aturan Tanpa Frame Statis (> 2 Detik / > 60 Frame):**
   - Setiap scene **wajib** menjalankan minimal 3 lapisan *micro-motion* simultan yang deterministik dari `useCurrentFrame()`:
     1. **Background Drift:** grid bergerak diagonal (`0.35 px/f`, `0.25 px/f`) + vignette opacity bernapas halus (`±0.02` via `Math.sin(frame / 28)`).
     2. **Card & HUD Life:** HUD progress bar melaju halus seiring waktu scene; kartu utama memiliki *creeping scale* halus (`1.000 -> 1.014`) selama durasi scene agar tidak pernah membeku.
     3. **Content Stagger & Sync:** item `checklist_card` dan baris `code_card` masuk berurutan dengan stagger `6 frame` (`200 ms`), ikon centang/baris aktif membesar `1.04x` saat disentuh progres narasi, dan tombol CTA pada `cta_profile` memiliki *shimmer highlight* menyapu setiap `~1.8 detik`.
     4. **Mascot Motion:** maskot mengayun vertikal halus (`±8 px`) dan miring mikro (`±2.5°`), dengan transisi ekspresi mendarat `2 frame` sebelum kata kunci terkait.
3. **Transisi Antar-Scene (Tanpa Black Flash):**
   - Overlap transisi `8 frame` (`~267 ms`): scene keluar **tetap opaque penuh** selama proses blur-out/scale-down ringan (`1.0 -> 0.97`), sementara scene masuk melakukan slide-up `28 px` + fade/unblur di atasnya menggunakan `cubic-bezier(0.22, 1, 0.36, 1)`.
4. **Pacing Audio-First:**
   - Jeda antar scene `gap_seconds = 0.25` detik; tail `0.50` detik di akhir video.
   - Subtitle mengikuti `start_ms` dan `end_ms` dari `word_timestamps.json` (`edge-tts WordBoundary`), tanpa perkiraan manual.

---

## Scene Blueprint

Total durasi target: **27 detik** (`810 frame` @30fps), dibagi ke dalam 4 scene berurutan dengan alur `Hook -> Ringkasan -> Implikasi -> CTA`. Seluruh naskah bebas dari klaim angka spesifik.

### Ringkasan Alur Waktu

- `00:00 – 00:05` (5 dtk): **Scene 1 — `checklist_card`** (`light`, `HOOK`, `thinking`)
- `00:05 – 00:13` (8 dtk): **Scene 2 — `code_card`** (`dark`, `RINGKASAN`, `thinking`)
- `00:13 – 00:21` (8 dtk): **Scene 3 — `checklist_card`** (`light`, `DAMPAK`, `alert`)
- `00:21 – 00:27` (6 dtk): **Scene 4 — `cta_profile`** (`dark`, `IKUTI`, `happy`)

---

### Breakdown Per Detik

#### `00:00 – 00:02` | Hook Pembuka & Pemetaan Topik (`checklist_card` — Light)
- **Narasi VO:** *"Berita Indonesia hari ini diramaikan beberapa sorotan utama..."*
- **Teks Tampil di Layar:**
  - HUD: `BERITA INDONESIA` + progress bar segmen `1/4`
  - Judul: `Sorotan Utama Hari Ini`
  - Badge: `HOOK`
- **Transisi Masuk / Keluar:**
  - Masuk: `spring(damping: 14, stiffness: 170)` dari `translateY(+36px)` + scale `0.96 -> 1.0`, opacity `cubic-bezier(0.22, 1, 0.36, 1)` dalam `8 frame`.
  - Keluar: lanjut hidup di dalam scene (tanpa jeda).
- **Highlight Visual & Micro-Motion:**
  - Background grid krem `#FAF7F2` langsung bergerak diagonal; badge `#E0632A` melakukan pop overshoot ringan; maskot ekspresi `thinking` muncul di kanan bawah kartu dengan ayunan halus.

#### `00:02 – 00:05` | Tiga Pilar Isu Nasional (`checklist_card` — Light)
- **Narasi VO:** *"...mulai dari ekonomi digital, mobilitas publik, sampai talenta teknologi."*
- **Teks Tampil di Layar:**
  - Item 1 (`00:02.0`): `Ekonomi digital dan pelaku UMKM`
  - Item 2 (`00:03.0`): `Pembenahan layanan transportasi publik`
  - Item 3 (`00:04.0`): `Penguatan talenta dan adopsi teknologi`
- **Transisi Masuk / Keluar:**
  - Masuk tiap item: stagger `6 frame` + `spring()` slide-left `24 px`; lingkaran angka berubah menjadi centang `#E0632A` saat VO menyentuh masing-masing frasa.
  - Keluar (`00:04.7–00:05.0`): scene lama bertahan opaque sambil micro-scale `1.0 -> 0.97` + soft blur `4px`, tertimpa transisi masuk Scene 2.
- **Highlight Visual & Micro-Motion:**
  - Lingkaran centang `#E0632A` berdenyut halus (`scale 1.0 -> 1.08 -> 1.0`) tepat saat aktif; counter bawah kartu naik bertahap sesuai progres.

#### `00:05 – 00:08` | Pergeseran Mood ke Terminal Ringkas (`code_card` — Dark)
- **Narasi VO:** *"Di sektor ekonomi dan layanan publik, fokusnya mengarah ke percepatan digitalisasi..."*
- **Teks Tampil di Layar:**
  - HUD: `BERITA INDONESIA` + progress bar segmen `2/4`
  - Judul: `Arah Kebijakan & Ekonomi`
  - Badge: `RINGKASAN`
  - Baris 1 (warna aksen `#E0632A`): `> fokus: layanan publik makin digital`
- **Transisi Masuk / Keluar:**
  - Masuk: slide-up `cubic-bezier(0.22, 1, 0.36, 1)` (`10 frame`) dengan latar gelap `#18181B` + kartu terminal `#101014` menggeser frame terang sebelumnya.
  - Keluar: lanjut ke baris terminal berikutnya.
- **Highlight Visual & Micro-Motion:**
  - Kontras tinggi dark mode langsung menangkap perhatian; tiga dot window header muncul berurutan (`stagger 3 frame`); kursor blok tipis di akhir baris berkedip ritmis berbasis frame (`Math.floor(frame / 12) % 2`).

#### `00:08 – 00:13` | Poin Inti Kebijakan & Pasar (`code_card` — Dark)
- **Narasi VO:** *"...menjaga kelancaran distribusi pangan antardaerah, serta menopang daya beli masyarakat."*
- **Teks Tampil di Layar:**
  - Baris 2 (`00:08.5`): `> distribusi pangan dan logistik diperkuat`
  - Baris 3 (`00:10.5`): `> daya beli warga jadi prioritas`
  - Baris 4 (`00:12.0`): `> kolaborasi daerah dan ekosistem lokal`
- **Transisi Masuk / Keluar:**
  - Masuk tiap baris: reveal horizontal dengan `cubic-bezier(0.22, 1, 0.36, 1)` + highlight glow tipis `#E0632A` sesaat ketika baris baru muncul.
  - Keluar (`00:12.7–00:13.0`): card dark tetap opaque dengan scale-down halus `0.97` saat Scene 3 masuk di atasnya.
- **Highlight Visual & Micro-Motion:**
  - Baris yang sedang dibahas VO mendapat strip aksen vertikal kiri `3 px` warna `#E0632A`, sementara baris sebelumnya meredup tipis (`opacity: 0.78`) untuk memandu mata. Background grid gelap dan vignette bergerak pelan agar frame tidak mati.

#### `00:13 – 00:17` | Pergeseran ke Dampak Nyata (`checklist_card` — Light)
- **Narasi VO:** *"Dampaknya bagi kita cukup jelas: adaptasi keterampilan kerja makin mendesak..."*
- **Teks Tampil di Layar:**
  - HUD: `BERITA INDONESIA` + progress bar segmen `3/4`
  - Judul: `Yang Perlu Dipantau`
  - Badge: `DAMPAK`
  - Item 1 (`00:14.2`): `Kebutuhan skill digital terus naik`
- **Transisi Masuk / Keluar:**
  - Masuk: `spring()` dari kanan/bawah (`translateY(+32px)`) dengan latar kembali ke `#FAF7F2` sebagai penanda babak baru ("implikasi praktis").
  - Keluar: lanjut di dalam scene.
- **Highlight Visual & Micro-Motion:**
  - Maskot berganti ke ekspresi `alert` (`2 frame` sebelum kata *"mendesak"*), alis miring tegas dan pipi coral lembut aktif; item pertama langsung tercentang saat kata kunci terucap.

#### `00:17 – 00:21` | Checklist Kesiapan & Peluang (`checklist_card` — Light)
- **Narasi VO:** *"...proses logistik dan usaha lokal dituntut lebih efisien, dan layanan makin transparan."*
- **Teks Tampil di Layar:**
  - Item 2 (`00:17.5`): `Usaha lokal perlu adaptasi cepat`
  - Item 3 (`00:19.2`): `Layanan berbasis data makin terbuka`
- **Transisi Masuk / Keluar:**
  - Masuk item 2 & 3: stagger `spring()` + micro-bounce pada ikon centang.
  - Keluar (`00:20.7–00:21.0`): cross-blur exit (`opaque`, scale `0.97`) mengantar masuk Scene 4.
- **Highlight Visual & Micro-Motion:**
  - Kartu utama melakukan creeping scale sangat halus (`1.000 -> 1.012`), progress checklist terisi penuh `3/3`, dan pill subtitle di bawah menjaga fokus kata aktif kuning `#FACC15`.

#### `00:21 – 00:24` | Penutup & Identitas Kreator (`cta_profile` — Dark)
- **Narasi VO:** *"Biar tidak ketinggalan rangkuman isu penting berikutnya..."*
- **Teks Tampil di Layar:**
  - HUD: `BERITA INDONESIA` + progress bar segmen `4/4` (penuh `#E0632A`)
  - Judul: `Tetap Terupdate`
  - Badge: `IKUTI`
  - Profil: Monogram `M`, `Muhammad Al-Fajri Silmi`, `@mhfajri_silmi`, `AI Engineer · mhfajrisilmi.my.id`
- **Transisi Masuk / Keluar:**
  - Masuk: latar dark `#18181B` masuk mulus dengan `cubic-bezier(0.22, 1, 0.36, 1)`; avatar lingkaran `#E0632A` pop dengan `spring(damping: 12, stiffness: 180)`.
  - Keluar: lanjut ke beat tombol CTA.
- **Highlight Visual & Micro-Motion:**
  - Ring halo tipis di sekitar avatar monogram berdenyut lembut; maskot berganti ekspresi `happy` tepat sebelum kalimat ajakan.

#### `00:24 – 00:27` | Actionable CTA & Hold Hidup (`cta_profile` — Dark)
- **Narasi VO:** *"...simpan video ini dan follow @mhfajri_silmi."*
- **Teks Tampil di Layar:**
  - Tombol CTA pil: `Simpan & Follow @mhfajri_silmi`
- **Transisi Masuk / Keluar:**
  - Masuk tombol CTA (`00:24.0`): `spring()` scale `0.88 -> 1.0` saat kata *"simpan"* terucap.
  - Keluar (`00:26.5–00:27.0`): tail audio `0.50` detik, elemen tetap hidup dengan drift latar dan subtle glow tanpa hard cut mendadak.
- **Highlight Visual & Micro-Motion:**
  - Shimmer diagonal putih transparan (`rgba(255,255,255,0.22)`) menyapu permukaan tombol CTA `#E0632A` dengan kurva `cubic-bezier(0.22, 1, 0.36, 1)`, memberi dorongan visual jelas ke `@mhfajri_silmi`.

---

## Anti-Patterns

1. **Dilarang Transisi Linear & Frame Beku (> 2 Detik):**
   - Jangan pernah menggunakan `Easing.linear` untuk slide kartu, scale tombol, atau pergerakan HUD, dan jangan membiarkan kartu duduk diam tanpa micro-motion (`creeping scale`, drift grid, cursor blink, atau shimmer CTA).
2. **Dilarang Black Flash & Opacity Perkalian (`inP * (1 - outP)`):**
   - Saat berpindah scene, dilarang memudarkan scene lama ke background kosong sebelum scene baru masuk. Scene keluar harus tetap opaque sampai tertutup scene baru agar tidak muncul kedipan hitam/krem kosong.
3. **Dilarang Menabrak Safe Zone & Kontras Subtitle:**
   - Jangan menaruh HUD di `y < 180`, jangan menaruh kartu/CTA di `y > 1030` (berisiko bertabrakan dengan blok subtitle `y = 1220..1490`), dan jangan menaruh elemen penting di `x > 920` (tertutup tombol like/komentar/share IG & FB).
   - Jangan menampilkan teks subtitle `#FFFDF4` di atas latar light `#FAF7F2` tanpa container backing gelap berkontras tinggi.
4. **Dilarang Non-Deterministik & Render Lokal:**
   - Dilarang memakai `Math.random()`, `Date.now()`, CSS `@keyframes`, atau `useFrame()` di komponen Remotion. Dilarang menjalankan `npm install` atau `npx remotion render` di Homeserver (RAM 1,8 GiB) — semua render wajib lewat GitHub Actions.
5. **Dilarang Klaim Angka Spesifik & Watermark Eksternal:**
   - Jangan menyisipkan angka statistik, persentase, atau nominal yang tidak terverifikasi di narasi maupun teks kartu, dan jangan menaruh logo/watermark platform lain (TikTok/YouTube/CapCut).

---

## Mapping ke remotion-explainer

Bagian ini mengikat desain di atas ke struktur nyata `skills/remotion-explainer` dan `jobs/berita-indonesia-remotion-01/remotion_job.json`.

### 1. Pemetaan Scene ke `remotion_job.json`

Urutan scene memakai komponen yang sudah tersedia di `src/types.ts` (`SceneType`):

1. **Scene 1 (`checklist_card`)** -> `theme: "light"`, `badge: "HOOK"`, `expression: "thinking"`, `items` (3 poin ringkas tanpa angka).
2. **Scene 2 (`code_card`)** -> `theme: "dark"`, `badge: "RINGKASAN"`, `expression: "thinking"`, `lines` (4 baris ticker berita tanpa angka).
3. **Scene 3 (`checklist_card`)** -> `theme: "light"`, `badge: "DAMPAK"`, `expression: "alert"`, `items` (3 implikasi utama tanpa angka).
4. **Scene 4 (`cta_profile`)** -> `theme: "dark"`, `badge: "IKUTI"`, `expression: "happy"`, `profile` (`Muhammad Al-Fajri Silmi`, `@mhfajri_silmi`, `AI Engineer · mhfajrisilmi.my.id`), `cta: "Simpan & Follow"`.

Contoh payload `remotion_job.json` yang terikat penuh dengan brief ini:

```json
{
  "title": "Berita Indonesia",
  "voice": "id-ID-ArdiNeural",
  "gap_seconds": 0.25,
  "scenes": [
    {
      "type": "checklist_card",
      "theme": "light",
      "title": "Sorotan Utama Hari Ini",
      "narration": "Berita Indonesia hari ini diramaikan beberapa sorotan utama, mulai dari ekonomi digital, mobilitas publik, sampai talenta teknologi.",
      "badge": "HOOK",
      "expression": "thinking",
      "items": [
        "Ekonomi digital dan pelaku UMKM",
        "Pembenahan layanan transportasi publik",
        "Penguatan talenta dan adopsi teknologi"
      ]
    },
    {
      "type": "code_card",
      "theme": "dark",
      "title": "Arah Kebijakan & Ekonomi",
      "narration": "Di sektor ekonomi dan layanan publik, fokusnya mengarah ke percepatan digitalisasi, menjaga kelancaran distribusi pangan antardaerah, serta menopang daya beli masyarakat.",
      "badge": "RINGKASAN",
      "expression": "thinking",
      "lines": [
        "> fokus: layanan publik makin digital",
        "> distribusi pangan dan logistik diperkuat",
        "> daya beli warga jadi prioritas",
        "> kolaborasi daerah dan ekosistem lokal"
      ]
    },
    {
      "type": "checklist_card",
      "theme": "light",
      "title": "Yang Perlu Dipantau",
      "narration": "Dampaknya bagi kita cukup jelas: adaptasi keterampilan kerja makin mendesak, proses logistik dan usaha lokal dituntut lebih efisien, dan layanan makin transparan.",
      "badge": "DAMPAK",
      "expression": "alert",
      "items": [
        "Kebutuhan skill digital terus naik",
        "Usaha lokal perlu adaptasi cepat",
        "Layanan berbasis data makin terbuka"
      ]
    },
    {
      "type": "cta_profile",
      "theme": "dark",
      "title": "Tetap Terupdate",
      "narration": "Biar tidak ketinggalan rangkuman isu penting berikutnya, simpan video ini dan follow @mhfajri_silmi.",
      "badge": "IKUTI",
      "expression": "happy",
      "profile": {
        "name": "Muhammad Al-Fajri Silmi",
        "handle": "@mhfajri_silmi",
        "bio": "AI Engineer · mhfajrisilmi.my.id"
      },
      "cta": "Simpan & Follow"
    }
  ]
}
```

### 2. Pemetaan ke File Source `skills/remotion-explainer/src/`

| Kebutuhan Brief | File Target | Kondisi Eksisting & Implementasi Binding |
|---|---|---|
| **Palet HEX** | `src/theme.ts` | `COLORS` sudah cocok (`#FAF7F2`, `#18181B`, `#E0632A`, `#1F1B17`, `#8A817A`, `#232329`). Tambahkan warna subtitle backing gelap agar kontras di mode `light` tetap tinggi. |
| **Safe Zone (`180px` top, `320px+` bottom, `120px+` right)** | `src/theme.ts` (`SAFE`) & `src/ExplainerVideo.tsx` | Saat ini `SAFE` memakai `{ left: 47, top: 114, right: 880, bottom: 1543 }`. Untuk memenuhi margin atas `>= 180px` dan margin bawah `>= 320px` secara ketat, setel `SAFE.top = 180`, `SAFE.left = 56`, `SAFE.right = 920` (atau pertahankan `880` yang lebih aman), `SAFE.bottom = 1520`, dan sesuaikan posisi absolut kartu (`top: 210` relatif terhadap `SafeArea`) serta kotak subtitle (`top: 1040` relatif terhadap `SafeArea`, yaitu `y_absolut = 1220..1490`). |
| **Font Pairing** | `src/fonts.ts` & `src/components.tsx` | `Plus Jakarta Sans` (`jakarta`) dan `Manrope` (`manrope`) sudah terpasang di `src/fonts.ts`. Untuk `CodeCard`, muat `@remotion/google-fonts/JetBrainsMono` (atau pertahankan `'monospace'` jika tanpa tambah dependency) agar kontras terminal newsroom tajam. |
| **Background Effects (Grain + Vignette + Grid)** | `src/ExplainerVideo.tsx` | Belum ada di `ExplainerVideo.tsx` eksisting. Tambahkan komponen `<AtmosphericBackdrop frame={frame} theme={scene?.theme} />` di dalam `<AbsoluteFill>` sebelum `<SafeArea>`, berisi 3 layer deterministik: (1) SVG grid 48px ber-drift dari `frame`, (2) SVG `feTurbulence` grain opacity `0.035–0.045`, (3) `radial-gradient` vignette. |
| **Motion `spring()` & `cubic-bezier` + Micro-Motion** | `src/components.tsx` | Saat ini `ChecklistCard`, `CodeCard`, `CtaProfile`, dan `sceneOpacity` masih memakai reveal diskret/linear tanpa `spring()`. Upgrade dengan `spring({ frame: localFrame, fps, config: ... })` per item (`delay = i * 6`), `Easing.bezier(0.22, 1, 0.36, 1)` untuk transisi kartu, shimmer CTA, kursor berkedip di `CodeCard`, dan pertahankan scene lama opaque selama `8 frame` overlap agar bebas black flash. |
| **Kontrak Props & Metadata** | `src/types.ts` & `src/ExplainerVideo.tsx` | Pertahankan `export type ExplainerProps = { ... }` (bukan `interface`) agar `npx tsc --noEmit` lulus di runner Actions, serta `calculateMetadata` tetap menghitung `ceil((audioDuration + 0.5) * 30)`. |
