# DESIGN BRIEF — Berita Indonesia (Editorial Neobrutalism)

- **Job ID:** `berita-indonesia-neobrutalism-01`
- **Spesifikasi Video:** `1080x1920` (vertikal 9:16), `30 fps`, H.264 `yuv420p`
- **Voiceover Engine:** `edge-tts` (`id-ID-ArdiNeural`), Bahasa Indonesia natural
- **Subtitle System:** Kinetic Editorial Typography (word-level synced, tanpa kotak subtitle bawah)
- **Gaya Desain:** Editorial Neobrutalism (Grid Paper, Bold 2px Stroke, Hard Offset Shadow, High-Contrast Typography)
- **Topik Narasi:** Berita Indonesia (ringkasan kualitatif tren mobilitas & transformasi digital, tanpa angka statistik)
- **Target Durasi:** `34 detik` (`1020 frame` @30fps)
- **Identitas & CTA:** `Muhammad Al-Fajri Silmi` | `@mhfajri_silmi` | `mhfajrisilmi.my.id`

---

## 1. Identitas Visual

Gaya visual mengadopsi **Editorial Neobrutalism**: perpaduan presisi tata letak majalah/koran kontemporer dengan estetika grafis web brutalism yang berani, lugas, dan terstruktur. Menghilangkan elemen dekoratif lembut yang lambat dibaca, digantikan oleh kontras tinggi dan garis arsitektural yang tegas.

### 1. Kanvas & Tekstur Latar
- **Background Utama:** Off-white / cream grid paper `#F6F4EF`. DILARANG menggunakan background polos tanpa tekstur.
- **Micro-Grid Pattern:** Pola grid bujur sangkar dengan pitch tepat `48px × 48px`, garis garis tipis `1.5px` warna `#E2DFD7`.
- **Background Drift:** Grid bergerak perlahan secara diagonal deterministik `(frame * 0.4) % 48` px pada sumbu X dan `(frame * 0.25) % 48` px pada sumbu Y untuk menjaga frame tetap hidup.
- **Grain Overlay:** Film/paper noise halus via SVG fractal noise `opacity: 0.03`, `mixBlendMode: 'multiply'` untuk memberikan sensasi cetak fisik.

### 2. Border & Shadow System (Hard Offset Rules)
- **Border / Stroke Wajib:** Tepat `2px solid #1A1A1A` pada setiap kontainer, kartu, button, badge, dan avatar. Tidak boleh memakai border tipis 1px abu-abu atau tanpa border.
- **Shadow Wajib:** Hard offset shadow tanpa blur: `4px 4px 0px #1A1A1A` untuk elemen standar/kartu/badge, dan `6px 6px 0px #1A1A1A` untuk elemen interaktif hero/tombol saat melayang.
- **DILARANG:** Segala bentuk soft drop shadow (`box-shadow: 0 10px 20px rgba(0,0,0,0.15)`), ambient blur, atau radial glow.

### 3. Palet Warna (HEX)
| Peran Warna | Kode HEX | Karakter & Penggunaan |
|---|---|---|
| **Text & Stroke Utama (Ink)** | `#1A1A1A` | Teks judul, teks body, garis batas 2px, dan bayangan hard offset |
| **Aksen Cerah Utama (Hero)** | `#B8F266` | **Electric Lime**: blok sorotan kata aktif, tombol CTA, badge aktif |
| **Canvas Base (Paper)** | `#F6F4EF` | Latar utama kanvas warm newsprint bernuansa kertas arsip |
| **Grid Lines** | `#E2DFD7` | Garis kisi grid pitch 48px untuk penataan geometris |
| **Surface Card** | `#FFFFFF` | Latar kartu konten standar (Checklist Card, Profile Box) |
| **Dark Impact Surface** | `#111111` | Obsidian black untuk scene selingan kontras tinggi (Pattern Interrupt) |
| **Supporting Tint: Lavender** | `#E9D5FF` | Latar tag kategori, kartu sekunder, dan badge konteks |
| **Supporting Tint: Coral** | `#FF8A65` | Indikator urgensi, badge "BREAKING / PENTING", dan titik window merah |
| **Supporting Tint: Sky Cyan** | `#7DD3FC` | Node visual diagram, bubble komentar pengguna |
| **Window Traffic Dots** | `#FF5F56`, `#FFBD2E`, `#27C93F` | Titik kontrol jendela macOS pada Persistent Window Top Bar |

### 4. Font Pairing Kontras
1. **Headline / Kata Kunci Highlight — `Plus Jakarta Sans`**
   - Weight: `800` (ExtraBold) & `900` (Black)
   - Ukuran: `56px` – `66px` (Line height: `1.08`, Letter spacing: `-0.035em`)
   - Karakter: Geometris brutal, masif, menancap kuat pada pandangan pertama penonton ponsel.
2. **Konteks Narasi & Subheadline — `Plus Jakarta Sans`**
   - Weight: `500` (Medium) & `600` (SemiBold)
   - Ukuran: `30px` – `34px` (Line height: `1.22`, Letter spacing: `-0.015em`, Warna: `#1A1A1A` opacity `85%`)
   - Karakter: Netral, nyaman dibaca cepat sebagai pengantar sebelum kata kunci utama.
3. **Card Body / Checklist / Chat Bubble — `Manrope`**
   - Weight: `600` (SemiBold) & `700` (Bold)
   - Ukuran: `24px` – `28px` (Line height: `1.35`, Letter spacing: `-0.01em`)
   - Karakter: Keterbacaan tinggi untuk informasi poin-poin dan percakapan.
4. **HUD / Metadata / Top Bar / Badge — `JetBrains Mono` (fallback `monospace`)**
   - Weight: `700` (Bold)
   - Ukuran: `16px` – `20px` (All-Caps, Letter spacing: `0.06em`)
   - Karakter: Teknis editorial, mempertegas identitas sistem dan timestamp berita.

---

## 2. Safe Zone & Grid

Resolusi kanvas: **`1080 × 1920 piksel`** (vertikal 9:16). Penataan mematuhi batas aman antarmuka Instagram Reels, TikTok, dan YouTube Shorts agar tidak tertutup tombol interaksi platform di sisi kanan dan teks deskripsi akun di sisi bawah.

### 1. Koordinat Safe Zone
- **Margin Atas:** `180 px` (memenuhi syarat `>= 180 px`) -> **`y_safe_min = 180 px`**
- **Margin Bawah:** `320 px` (memenuhi syarat `>= 320 px`) -> **`y_safe_max = 1600 px`**
- **Margin Kiri:** `56 px` -> **`x_safe_min = 56 px`**
- **Margin Kanan:** `160 px` (memenuhi syarat `>= 120 px` dan batas aman `x <= 920`) -> **`x_safe_max = 920 px`**

```text
Kanvas Penuh       : 1080 x 1920 px
Kotak Aman x       : 56 .. 920 px  (Lebar efektif: 864 px)
Kotak Aman y       : 180 .. 1600 px (Tinggi efektif: 1420 px)
Kolom Kanan Bebas  : x > 920 px (Area tombol like, komentar, share platform)
Area Bawah Bebas   : y > 1600 px (Area caption, username bawaan, audio ticker)
Area Atas Bebas    : y < 180 px (Area status bar, kamera punch hole ponsel)
```

### 2. Aturan Penempatan Elemen Vertikal
| Zona Vertikal | Koordinat `y` | Rentang `x` | Elemen yang Diizinkan |
|---|---|---|---|
| **Header HUD** | `180 .. 236 px` | `56 .. 920 px` | Persistent Window Top Bar (window dots, judul topik, badge kreator) |
| **Kinetic Headline** | `256 .. 440 px` | `56 .. 920 px` | Baris 1 teks konteks & Baris 2 kata kunci highlight (pengganti subtitle) |
| **Content Stage** | `460 .. 1360 px` | `56 .. 920 px` | Kartu UI, Fullscreen Dark Impact, Diagram Alir, Chat Bubble |
| **Micro-Action / CTA** | `1380 .. 1580 px` | `56 .. 920 px` | Tombol interaktif kursor, badge pill progres, avatar ekspresi |

---

## 3. Persistent Window Top Bar

Header permanen bergaya jendela aplikasi/browser yang tetap berada di posisinya sepanjang video berlangsung, memberikan meta-frame konsisten di atas kanvas.

### 1. Posisi & Geometri
- **Koordinat:** `x = 56 px`, `y = 180 px`
- **Dimensi:** Lebar `864 px`, Tinggi `56 px`
- **Border:** `2px solid #1A1A1A`
- **Shadow:** Hard offset `4px 4px 0px #1A1A1A`
- **Latar:** `#FFFFFF` (Scene Light) dan `#1A1A1A` bergaris `#333333` (Scene Dark Impact)
- **Border Radius:** `10px 10px 0px 0px` (sudut atas membulat khas jendela window)

### 2. Isi & Tata Letak Elemen
1. **Window Control Dots (Kiri, x: 76 .. 140):**
   - 3 lingkaran berdiameter `12 px`, border `1.5px solid #1A1A1A`, jarak antar titik `10 px`.
   - Warna: Merah `#FF5F56` (Close), Kuning `#FFBD2E` (Minimize), Hijau `#27C93F` (Expand / Live Status).
2. **Ikon Folder & Judul Topik (Tengah-Kiri, x: 160 .. 580):**
   - Ikon folder neobrutalis SVG `18 × 18 px`, stroke `2px #1A1A1A`, fill `#FFE45E`.
   - Teks Judul: `ID / WARTA KINI — BERITA INDONESIA` (Font `JetBrains Mono` Bold `18px`, warna `#1A1A1A`).
3. **Badge Identitas Kreator (Kanan, x: 680 .. 904):**
   - Container pill neobrutalis berukuran `224 × 36 px`, latar `#B8F266`, border `1.5px solid #1A1A1A`, shadow `2px 2px 0px #1A1A1A`.
   - Teks: `@mhfajri_silmi` (Font `JetBrains Mono` Bold `16px`, warna `#1A1A1A`, rata tengah).
4. **Integrated Micro Progress Bar (Bibir Bawah Bar):**
   - Garis strip setebal `3 px` tepat di garis batas bawah Top Bar (`y = 233 px`).
   - Fill warna `#B8F266` yang memanjang dari `width: 0%` pada frame 0 hingga `width: 100%` pada frame 1020 secara kontinu.

### 3. Perilaku Micro-Motion
- **Entrance (Frame 0–14):** Turun dari `y = 120 px` ke `y = 180 px` dengan spring overshoot `spring({ frame, fps: 30, config: { damping: 14, stiffness: 180 } })`.
- **Live Indicator Pulse:** Titik hijau `#27C93F` berdenyut lembut (scale `1.0 -> 1.25 -> 1.0`) setiap 60 frame (2 detik sekali) menandakan feed berita aktif.
- **Ambient Breathing:** Posisi bar mengalami pergeseran vertikal mikro sinusoidal `Math.sin(frame / 30) * 0.8 px` agar tidak membeku di mata penonton.

---

## 4. Kinetic Editorial Typography

Menggantikan sepenuhnya kotak subtitle statis abu-abu gelap di bawah layar dengan sistem tipografi kinetik terintegrasi di bagian atas kanvas (`y: 256 .. 440 px`), menyatukan judul dan transkrip audio ke dalam satu kesatuan editorial yang ekspresif.

### 1. Dilarang Keras
- **DILARANG:** Kotak kontainer subtitle semi-transparan abu-abu gelap/hitam yang diletakkan di bawah layar (`y: 1300..1600`).
- **DILARANG:** Teks subtitle kecil mengambang tanpa bobot hierarki visual.

### 2. Struktur 2 Baris Editorial
- **Baris 1 — Teks Konteks Narasi (y = 264 .. 304 px):**
  - Font: `Plus Jakarta Sans` `30px`, weight `600`, tracking `-0.015em`.
  - Warna: `#1A1A1A` dengan opacity `85%`.
  - Peran: Kalimat pengantar atau klausa konteks dari kalimat narasi yang sedang berjalan. Muncul stabil sejak detik pertama scene aktif.
- **Baris 2 — Kata Kunci Highlight Hero (y = 316 .. 420 px):**
  - Font: `Plus Jakarta Sans` `58px`, weight `900`, tracking `-0.035em`, uppercase.
  - Warna Teks: `#1A1A1A`.
  - Peran: Inti pesan dari segmen yang bersangkutan, dipertegas dengan **Accent Highlight Block**.

### 3. Mekanisme Sinkronisasi Kata per Kata (Word Timestamps)
1. **Sumber Data:** Mengambil array `word_timestamps.json` hasil ekstraksi `edge-tts` (`text`, `start_ms`, `end_ms`).
2. **Kalkulasi Waktu:** Runtime Remotion menghitung posisi milidetik aktif `currentTimeMs = (frame / 30) * 1000`.
3. **Sorotan Kata Aktif (Dynamic Accent Block):**
   - Ketika kata aktif diucapkan (`start_ms <= currentTimeMs <= end_ms`), di belakang kata tersebut dimunculkan kotak latar warna `#B8F266` dengan border `2px solid #1A1A1A` dan padding `4px 12px`.
   - Kemunculan kotak menggunakan animasi spring pop instan (scale `0.95 -> 1.04 -> 1.0` dalam 3 frame).
   - Kata-kata sebelum kata aktif tetap berbobot tebal (`#1A1A1A`), sedangkan kata yang belum diucapkan memiliki opasitas redup `35%`.
4. **Pembersihan Ruang Bawah:** Karena narasi dan subtitle telah terintegrasi di area `y: 256..440`, area kanvas bawah (`y: 460..1580`) 100% bebas untuk kartu interaktif, mockup grafis, dan animasi maskot tanpa khawatir tertutup subtitle.

---

## 5. Scene Blueprint (per detik)

Target total durasi: **`34 detik`** (`1020 frame` @30fps). Narasi Voiceover total: **`73 kata`** (memenuhi batas 65–80 kata), ditulis dalam Bahasa Indonesia natural dan bernuansa optimis-kualitatif tanpa satupun angka statistik.

| Segmen Waktu | Tipe Layout | Teks Konteks (Baris 1) | Kata Kunci Highlight (Baris 2) | Narasi Voiceover (edge-tts) | Transisi Masuk / Keluar | Micro-Motion & Interaksi | Mode Avatar |
|---|---|---|---|---|---|---|---|
| **00:00 – 00:06** (180 f) | **(b) Full-Screen Dark Impact** | SOROTAN PEKAN INI | **PERGERAKAN BESAR** | *"Indonesia pekan ini kembali diwarnai pergerakan besar di berbagai lini kehidupan masyarakat kita."* (14 kata) | **In:** Hard Inverted Flash (langsung gelap `#111111`)<br>**Out:** Staggered vertical wipe ke bawah | Teks raksasa bergetar mikro (impact jitter 3 frame), kursor panah neobrutalis mengklik badge "LIVE FEED" | **Mode Tengah Besar** (Avatar di tengah kanvas x:370 y:620 dengan gestur tangan antusias menyambut penonton) |
| **00:06 – 00:13** (210 f) | **(a) Checklist / UI Card** | SEKTOR TRANSPORTASI | **MODERN & TERPADU** | *"Pembangunan transportasi umum modern terus diperluas untuk mengurai kepadatan kota dan memperlancar mobilitas warga."* (14 kata) | **In:** Spring Drop-in dari atas (damping:14)<br>**Out:** Snappy slide horizontal ke kiri | 3 item checklist tercentang satu per satu bergantian (spring pop `#B8F266`), pill status "ACTIVE EXPANSION" berdenyut | **Mode Pojok** (Avatar kecil di kanan bawah x:740 y:1340 memegang papan checklist proyek) |
| **00:13 – 00:20** (210 f) | **(d) Visual Diagram / Mockup** | TRANSFORMASI SISTEM | **KECERDASAN BUATAN** | *"Layanan publik berbasis kecerdasan buatan mulai diadopsi guna memangkas birokrasi dan mempermudah akses informasi."* (14 kata) | **In:** 3D Unfold scale pop 0.8 -> 1.0<br>**Out:** Collapse scale ke tengah dengan rotasi -2° | Garis panah diagram mengalirkan titik dash animasi, ikon chip AI memancarkan radar neobrutalis konsentris | **Mode Pojok** (Avatar kecil di kiri bawah x:80 y:1340 memakai kacamata teknis menganalisis alur data) |
| **00:20 – 00:27** (210 f) | **(c) Chat / Comment Bubble** | SUARA MASYARAKAT | **RUANG DISKUSI** | *"Ruang diskusi warga pun makin ramai membicarakan transformasi digital yang kini merambah ke seluruh daerah."* (15 kata) | **In:** Staggered slide dari kanan (bubble 1 lalu bubble 2)<br>**Out:** Fast push up dengan opasitas fade | Counter reaction emoji love/thumb naik dinamis, indikator "typing..." animasi 3 titik melompat | **Mode Reaksi** (Avatar di samping kanan bubble x:710 y:760 dengan ekspresi tersenyum dan jempol ke atas) |
| **00:27 – 00:34** (210 f) | **(a) Profile / Action CTA Card** | KORIDOR MASA DEPAN | **IKUTI SEKARANG** | *"Simak ulasan mendalam tren teknologi dan masa depan Indonesia bersama saya, ikuti akun ini sekarang juga."* (16 kata) | **In:** Explosive Spring Pop (scale: 0.82 -> 1.0)<br>**Out:** Final hold hingga frame 1020 | Kursor animasi meluncur dari x:200 ke x:540, menekan tombol "FOLLOW", bayangan mengecil lalu memunculkan confetti bintang | **Mode Tengah Besar** (Avatar di tengah kanvas x:370 y:540 tersenyum ramah melambaikan tangan) |

---

## 6. Dinamika Avatar

Maskot visual mengusung karakter vektor 2D bergaris outline tegas `3px solid #1A1A1A` dengan gaya flat neobrutalis (pakaian minimalis modern bernuansa tech/engineer). Maskot bertindak sebagai pemandu visual aktif dengan 3 mode dinamis:

```text
+-----------------------+   +-----------------------+   +-----------------------+
|  MODE TENGAH BESAR    |   |      MODE POJOK       |   |      MODE REAKSI      |
|                       |   |  [ Kartu Konten / ]   |   |   +----------------+  |
|     +-----------+     |   |  [ Diagram Utama  ]   |   |   | Chat Bubble    |  |
|     |  AVATAR   |     |   |                       |   |   +----------------+  |
|     |  340 px   |     |   |         +-----------+ |   |         +-----------+ |
|     +-----------+     |   |         | AVATAR 180| |   |         | AVATAR 220| |
| (Hook 01 & CTA 05)    |   | (Checklist 02, Flow 03)|  | (Chat Discussion 04)  |
+-----------------------+   +-----------------------+   +-----------------------+
```

### 1. Mode Tengah Besar (Center Big Mode)
- **Dimensi:** `340 × 340 piksel`
- **Posisi:** Center kanvas horizontal (`x = 370 px`, `y = 540 .. 640 px`)
- **Penempatan Scene:**
  - **Scene 1 (Hook Awal):** Avatar muncul masif di tengah frame gelap `#111111`, mata fokus ke penonton, gestur tangan terbuka menunjuk headline untuk mengunci atensi detik 0–3.
  - **Scene 5 (Punchline & CTA):** Avatar tampil di atas tombol Follow, mengarahkan pandangan ke tombol interaktif dan tersenyum menyapa audiens.
- **Micro-Motion:** Spring scale pop `0.5 -> 1.06 -> 1.0` (damping 13, stiffness 160). Mata berkedip deterministik setiap kelipatan frame 75 (`frame % 75 < 4`).

### 2. Mode Pojok (Corner Mode)
- **Dimensi:** `180 × 180 piksel`
- **Posisi:** Sudut bawah kanvas agar tidak menutupi area konten utama:
  - **Scene 2 (Checklist Card):** Sudut kanan bawah (`x = 740 px`, `y = 1340 px`), memegang clipboard kecil.
  - **Scene 3 (Visual Diagram):** Sudut kiri bawah (`x = 80 px`, `y = 1340 px`), mengenakan kacamata kerja dan menunjuk ke arah node alir diagram.
- **Micro-Motion:** Idle floating halus vertikal `Math.sin(frame / 20) * 4 px`.

### 3. Mode Reaksi (Reaction Mode)
- **Dimensi:** `220 × 220 piksel`
- **Posisi:** Menempel langsung di samping kanan elemen chat bubble (`x = 710 px`, `y = 760 px`).
- **Penempatan Scene:** **Scene 4 (Chat / Comment Bubble)**.
- **Micro-Motion:** Merespons kemunculan bubble kedua dengan animasi spring rotasi `-6° -> +4° -> 0°` disertai balon reaksi mini (ikon jempol / hati) yang melompat dari atas kepala avatar.

---

## 7. Motion & Pacing Rules

Semua gerak visual diatur secara deterministik murni menggunakan `useCurrentFrame()`, `fps`, dan `spring()` dari Remotion. Dilarang keras memakai fungsi acak non-deterministik (`Math.random()`), CSS keyframe browser, atau `Date.now()`.

### 1. Kurva Gerak Wajib (Physics-Based)
1. **Spring Overshoot UI (Kartu, Badge, Avatar):**
   ```ts
   spring({
     frame: currentFrame,
     fps: 30,
     config: { damping: 14, stiffness: 175, mass: 0.85 }
   })
   ```
   Menghasilkan hentakan cepat yang tegas (*snappy snap*) dengan redaman lembut tanpa getaran berlebihan.
2. **Kursor Interaktif & Geseran Slider:**
   Menggunakan kurva organik exponential out: `Easing.bezier(0.16, 1, 0.3, 1)` untuk mensimulasikan gerak tangan manusia yang mengarahkan mouse dan mengklik target.
3. **Dilarang Keras:** `Easing.linear` atau transisi tanpa kurva pelambatan pada perpindahan posisi dan skala elemen.

### 2. Aturan Anti-Statis (Anti-Stagnancy Rule)
- **Batas Maksimal:** Dilarang ada frame yang membeku atau tidak memiliki pergerakan selama lebih dari **2 detik (60 frame)** berturut-turut.
- **3 Lapisan Gerak Simultan di Setiap Frame:**
  1. *Lapisan Latar:* Grid paper `#F6F4EF` terus meluncur diagonal kontinu `(frame * 0.4) % 48` px.
  2. *Lapisan Header:* Micro Progress Bar di Top Bar merayap mulus mengisi lebar jendela.
  3. *Lapisan Konten:* Kata aktif bersorot `#B8F266` berganti mengikuti linimasa narasi, sementara kartu aktif mengalami *creeping scale* halus (`1.000 -> 1.012`) sepanjang durasi scene.

### 3. Transisi Antar-Scene (Pattern Interrupt & Hard Cuts)
- **Durasi Transisi:** `8 – 12 frame` (`0.26 – 0.40 detik`). Cepat, tajam, dan tidak bertele-tele.
- **Tanpa Black Flash:** Dilarang menggunakan transisi fade-to-black kosong. Perpindahan visual langsung menyambungkan kanvas sebelumnya ke layout baru melalui *staggered wipe*, *directional slide*, atau *instant snap cut*.
- **Pola Kontras:** Pergantian drastis dari Scene 1 (Dark `#111111`) ke Scene 2 (Light `#F6F4EF`) memberikan efek kejut visual (*visual reset*) yang meningkatkan retensi di 6 detik pertama.

---

## 8. Anti-Patterns (minimal 5)

Standar ketat yang wajib dihindari dalam pembuatan template, komponen, dan rendering job ini:

1. **Kotak Subtitle Statis Bawah (Bottom Floating Subtitle Box):**
   - *Pelanggaran:* Menempatkan kontainer gelap persegi panjang di area bawah kanvas (`y: 1300..1550`) untuk menampung teks berjalan.
   - *Solusi Neobrutalis:* Seluruh transkripsi narasi disatukan ke dalam Kinetic Typography Baris 1 & 2 di bawah Top Bar (`y: 256..440`). Area bawah steril dari subtitle.

2. **Soft Blurred Drop Shadow & Ambient Glow:**
   - *Pelanggaran:* Memberikan `filter: drop-shadow(0px 8px 16px rgba(0,0,0,0.15))` atau bayangan kabur tipis pada kartu.
   - *Solusi Neobrutalis:* Wajib menggunakan hard offset shadow tanpa blur: `4px 4px 0px #1A1A1A` dengan border tegas `2px solid #1A1A1A`.

3. **Background Datar Polos Tanpa Kisi (Flat Plain Canvas):**
   - *Pelanggaran:* Mengisi latar hanya dengan satu warna solid hex (misalnya `#FFFFFF` atau `#F6F4EF` polos).
   - *Solusi Neobrutalis:* Wajib menampilkan grid garis geometris pitch `48px` warna `#E2DFD7` dengan pergerakan drift konstan.

4. **Gerak Linear Kaku (Linear Stiff Easing):**
   - *Pelanggaran:* Menggunakan `interpolate(frame, [0, 30], [0, 100])` tanpa kurva easing atau memakai `Easing.linear`.
   - *Solusi Neobrutalis:* Seluruh animasi masuk dan keluar wajib melalui fungsi `spring()` atau kurva bezier organik (`damping: 14, stiffness: 175`).

5. **Pengulangan Layout Berturut-turut (Monotonous Layout Repetition):**
   - *Pelanggaran:* Menggunakan tipe kartu UI Checklist dua kali berurutan dari satu scene ke scene berikutnya.
   - *Solusi Neobrutalis:* Wajib merotasi layout secara bergantian: Fullscreen Dark Impact -> Checklist Card -> Visual Diagram Flow -> Chat Bubble -> Action Profile CTA.

6. **Pelanggaran Batas Safe Zone (Social Media Interface Intrusion):**
   - *Pelanggaran:* Menempatkan teks penting atau tombol aksi pada `x > 920 px` atau `y > 1600 px`.
   - *Solusi Neobrutalis:* Mengunci seluruh teks dan titik fokus ke dalam batas `x: 56..920` dan `y: 180..1600` agar aman dari ikon platform media sosial.

7. **Fabrikasi Statistik Angka Sembarangan:**
   - *Pelanggaran:* Mencantumkan persentase spesifik atau data kuantitatif spekulatif pada teks berita.
   - *Solusi Neobrutalis:* Seluruh narasi dan display difokuskan pada rangkuman kualitatif berbasis fakta umum dan arah tren perkembangan nasional.

---

## 9. Kontrak Data JSON (skema job)

Berikut adalah kontrak data JSON lengkap untuk file konfigurasi `nb_job.json`. Skema ini memadukan 5 scene dengan 4 tipe layout berbeda, pengaturan tema kontras, teks kinetik dua baris, durasi jeda, dan konfigurasi avatar spesifik.

```json
{
  "title": "Rangkuman Berita Indonesia — Transformasi & Mobilitas",
  "voice": "id-ID-ArdiNeural",
  "gap_seconds": 0.25,
  "theme": {
    "fontHeadline": "Plus Jakarta Sans",
    "fontBody": "Manrope",
    "fontMono": "JetBrains Mono",
    "bgLight": "#F6F4EF",
    "bgDark": "#111111",
    "gridColor": "#E2DFD7",
    "inkColor": "#1A1A1A",
    "accentColor": "#B8F266",
    "borderStroke": "2px solid #1A1A1A",
    "hardShadow": "4px 4px 0px #1A1A1A"
  },
  "topBar": {
    "title": "ID / WARTA KINI",
    "badge": "@mhfajri_silmi",
    "liveDot": true
  },
  "scenes": [
    {
      "id": "scene_01_hook",
      "type": "dark_impact",
      "layout": "impact_fullscreen",
      "theme": "dark",
      "startSecond": 0,
      "endSecond": 6,
      "context": "SOROTAN PEKAN INI",
      "keyword": "PERGERAKAN BESAR",
      "narration": "Indonesia pekan ini kembali diwarnai pergerakan besar di berbagai lini kehidupan masyarakat kita.",
      "badge": "BREAKING NEWS",
      "avatarMode": "center_big",
      "heroWords": ["PERGERAKAN", "BESAR"],
      "accentWordIndex": 1,
      "microMotion": {
        "cursorClick": true,
        "impactShake": true,
        "targetElement": "badge"
      }
    },
    {
      "id": "scene_02_transport",
      "type": "checklist_card",
      "layout": "checklist_card",
      "theme": "light",
      "startSecond": 6,
      "endSecond": 13,
      "context": "SEKTOR TRANSPORTASI",
      "keyword": "MODERN & TERPADU",
      "narration": "Pembangunan transportasi umum modern terus diperluas untuk mengurai kepadatan kota dan memperlancar mobilitas warga.",
      "badge": "INFRASTRUKTUR",
      "avatarMode": "corner_bottom_right",
      "cardTitle": "TARGET TRANSPORTASI PUBLIK",
      "items": [
        { "label": "Perluasan koridor bus terintegrasi antarmoda", "checked": true, "tag": "SELESAI" },
        { "label": "Konektivitas rel komuter lintas kawasan perkotaan", "checked": true, "tag": "BERJALAN" },
        { "label": "Integrasi sistem tiket digital satu pintu", "checked": true, "tag": "TERPADU" }
      ],
      "microMotion": {
        "staggerChecklist": true,
        "stepIntervalFrames": 24
      }
    },
    {
      "id": "scene_03_layanan_ai",
      "type": "visual_diagram",
      "layout": "diagram_flow",
      "theme": "light",
      "startSecond": 13,
      "endSecond": 20,
      "context": "TRANSFORMASI SISTEM",
      "keyword": "KECERDASAN BUATAN",
      "narration": "Layanan publik berbasis kecerdasan buatan mulai diadopsi guna memangkas birokrasi dan mempermudah akses informasi.",
      "badge": "INOVASI SISTEM",
      "avatarMode": "corner_bottom_left",
      "diagram": {
        "title": "ALUR LAYANAN PUBLIK DIGITAL",
        "nodes": [
          { "id": "n1", "label": "Warga & Pemohon", "icon": "user", "color": "#FFFFFF" },
          { "id": "n2", "label": "Mesin Analisis AI", "icon": "cpu", "color": "#B8F266" },
          { "id": "n3", "label": "Verifikasi Instan", "icon": "check-circle", "color": "#7DD3FC" }
        ],
        "flowLabel": "PROSES OTOMATIS"
      },
      "microMotion": {
        "radarPulse": true,
        "flowSpeedPx": 2.5
      }
    },
    {
      "id": "scene_04_diskusi_publik",
      "type": "chat_bubble",
      "layout": "chat_thread",
      "theme": "light",
      "startSecond": 20,
      "endSecond": 27,
      "context": "SUARA MASYARAKAT",
      "keyword": "RUANG DISKUSI",
      "narration": "Ruang diskusi warga pun makin ramai membicarakan transformasi digital yang kini merambah ke seluruh daerah.",
      "badge": "OPINI PUBLIK",
      "avatarMode": "reaction",
      "chat": {
        "channel": "#forum-warga-indonesia",
        "messages": [
          {
            "sender": "Rian (Penglaju Kota)",
            "handle": "@rian_urban",
            "time": "Baru saja",
            "text": "Layanan publik sekarang jauh lebih cepat, semua terpantau langsung lewat ponsel!",
            "badgeColor": "#E9D5FF",
            "reaction": "❤️ 1.4k"
          },
          {
            "sender": "Dian (Pegiat Komunitas)",
            "handle": "@dian_digital",
            "time": "1m lalu",
            "text": "Transformasi digital makin terasa merata sampai ke daerah, patut diapresiasi.",
            "badgeColor": "#B8F266",
            "reaction": "🔥 2.1k"
          }
        ]
      },
      "microMotion": {
        "staggerBubbles": true,
        "reactionBounce": true
      }
    },
    {
      "id": "scene_05_cta_profile",
      "type": "profile_card",
      "layout": "profile_cta",
      "theme": "light",
      "startSecond": 27,
      "endSecond": 34,
      "context": "KORIDOR MASA DEPAN",
      "keyword": "IKUTI SEKARANG",
      "narration": "Simak ulasan mendalam tren teknologi dan masa depan Indonesia bersama saya, ikuti akun ini sekarang juga.",
      "badge": "JURNAL FAJRI",
      "avatarMode": "center_big",
      "profile": {
        "name": "Muhammad Al-Fajri Silmi",
        "title": "AI Engineer & Educator",
        "handle": "@mhfajri_silmi",
        "url": "mhfajrisilmi.my.id",
        "ctaButton": "FOLLOW @mhfajri_silmi",
        "ctaSubtext": "Update Harian Analisis Teknologi & Indonesia"
      },
      "cta": {
        "action": "follow",
        "target": "@mhfajri_silmi",
        "cursorAnimation": {
          "startPoint": { "x": 220, "y": 1400 },
          "endPoint": { "x": 540, "y": 1440 },
          "clickFrame": 930
        }
      },
      "microMotion": {
        "buttonPress": true,
        "confettiBurst": true
      }
    }
  ]
}
```
