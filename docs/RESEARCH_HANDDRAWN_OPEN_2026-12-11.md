# Riset pola hand-drawn video — referensi internet, paper, GitHub org lain (2026-12-11)

Konteks: memperbaiki engine notebook (`skills/motion-director`) setelah bug label demo
"nunggu render" terbawa ke video berita pelantikan wapres, dan menaikkan kualitas garis
tangan dari spek terukur referensi frame_01/frame_09 (540×960, diskalakan 2×).

## Temuan kunci

### 1. Engine sejenis yang sudah bebas lisensi untuk dipelajari / ditiru polanya

| Repo | Lisensi | Pola yang relevan | Keputusan |
|------|---------|-------------------|-----------|
| `deenukhan/animation-styles` | MIT | 39 style Remotion; style `05 notepad-doodle` (blue+red ballpoint di kertas bergaris), `16 cel-line-boil` (jitter garis per beberapa frame), `22 stick-figure`; satu cerita tetap digambar ulang di semua style untuk perbandingan | Pelajari file `notepad-doodle` + `cel-line-boil`; jangan copy aset |
| `eccentricnode/rough-remotion` | MIT (via rough.js) | Remotion 4.0 + rough.js 4.6 seeded SVG; data array → MP4; Caveat | Pola data-driven diagram kita sudah sejalan; tambahkan seeded rough bila perlu |
| `alexgreensh/anidoodle` + `chanikul/remotion-doodle` | Apache-2.0 | Bridge DoodleFilm/DoodleText ke Remotion; text menarik dirinya stroke-by-stroke; JSON-driven hook 9:16 | Konfirmasi pola "plan JSON → komponen deterministik" adalah arsitektur benar |
| `undsky/doudou-remotion-whiteboard-skill` | CC BY-NC 4.0 | Skill whiteboard hand-drawn untuk agent | **Jangan** copy kode (non-komersial); baca konsep saja |
| `komplamoose/remotion-handdraw` | — | Animate raster line art; `@remotion/paths` `evolvePath()` untuk vector SVG | Pakai `evolvePath` untuk draw-on path SVG kita |
| `@remotion/rough-notation` | MIT, resmi Remotion | `<Highlight>`, `<Circle>`, `<Box>`, `<Underline>` berbasis Rough.js; props `progress` 0–1, `seed`, `roughness`, `color` | **Dipakai**: stabilo judul (default roughness 3), lingkaran biru kata terlingkari (1.5) |

### 2. Paper (prinsip, bukan kode)

- **Sketch2Diagram, ICLR 2025** (Saito et al., Tohoku/RIKEN): sketsa tangan → diagram vektor terstruktur (TikZ) via dataset SKETI*k*Z (3.231 pasangan). Pelajaran arsitektur: representasi antara yang terstruktur dan editable mengalahkan raster; semantic layout harus eksplisit, bukan hasil tebakan model.
- **Draw with Thought, MM '25** (Cui et al., arXiv:2504.09479): Coarse-to-Fine Planning — Perceptual Structuring → Semantic Layout Planning → Structured Code Generation, dengan validasi format. Pelajaran: pisahkan tahap layout semantik (plan kita: `illustration`) dari tahap generasi kode render; validasi di boundary.
- **SketchAgent, arXiv:2411.17673**: LLM menggambar stroke-by-stroke memakai bahasa sketsa sederhana + token berhenti; tiap stroke diberi anotasi makna semantik dan nilai waktu 0–1. Pelajaran: urutan goresan + makna per stroke adalah primitif yang benar untuk animasi menggambar; `reveal` cue berbasis timestamp kata kita adalah padanan waktu-nya.

### 3. Rough.js determinisme (acuan implementasi)

- `roughjs` npm package (MIT) / `@rough/roughjs` di JSR: `RoughGenerator` menghasilkan `Drawable` renderer-agnostik; opsi `seed` integer 1..2^31 mengunci offset pseudo-random sehingga bentuk identik di setiap render. Tanpa seed, wobble berubah tiap frame — dilarang di Remotion.
- `@remotion/rough-notation` v4.0.490+ mewariskan props Sequence, mendukung `premountFor` sejak v4.0.528. Engine kita di Remotion 4.0.547, jadi pakai `@remotion/rough-notation@4.0.547`.

## Keputusan implementasi untuk engine kita

1. Judul: ganti stabilo CSS datar dengan `<Highlight color="#FFE84A" progress={p} seed={7} />` dari `@remotion/rough-notation`. `progress` diturunkan dari `useCurrentFrame()` lokal — deterministik, tidak ada state antar-frame. Roughness default Highlight = 3 sesuai spesifikasi "tepi stabilo tidak rata" referensi.
2. Box circledWord: ganti `<ellipse>` SVG manual dengan `<Circle color="#3477C8" progress={p} seed={11} />`. Roughness default 1.5.
3. Bubble outline: tetap path tangan SVG (bentuk cloud ekor ganda tidak tersedia di rough primitives), tetapi draw-on memakai `evolvePath` dari `@remotion/paths` agar garisnya benar-benar "tergambar" mengikuti urutan stroke (prinsip SketchAgent).
4. Label ikon: data per-scene (`illustration.labels`), bukan hardcoded renderer — sudah diterapkan (fix `3fb788a`).
5. Semua seed/angka tetap; tidak ada `Math.random`, `Date.now`, atau animasi CSS di jalur notebook (aturan DESIGN.md).

## Yang sengaja tidak diambil

- Kode CC BY-NC dari doudou-remotion-whiteboard-skill (lisensi non-komersial).
- Model diffusion image-to-vector (SwiftSketch dkk): seperti referensi Ngatmay sendiri, jalur kita SVG deterministik di Remotion; model belajar menambah nondeterminisme dan beban runner tanpa manfaat untuk ikon vektor yang sudah kita definisikan.
- Three.js/CanvasTexture jalur lama (`Sketchbook.tsx`): renderer notebook 2D adalah jalur aktif; jalur lama tidak disentuh dalam perbaikan ini.

## Verifikasi

- `npx tsc --noEmit` dan render final tetap hanya di GitHub Actions (RAM rumah 1,8 GiB).
- QA visual per scene setelah render: stabilo judul harus menutup semua kata dengan tepi kasar, lingkaran biru harus melingkar penuh mengelilingi circledWord, tidak ada label demo tersisa di job berita.
