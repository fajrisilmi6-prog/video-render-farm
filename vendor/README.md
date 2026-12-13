# vendor/ — kode upstream terkurasi (JANGAN edit di sini)

Folder ini berisi salinan **subset** dari repo upstream yang lisensinya mengizinkan
penggunaan komersial (MIT/Apache). Full clone upstream ada di `skills-import/`
(gitignored, hanya untuk referensi lokal). Jangan commit `skills-import/`.

## Isi & provenance

| Path | Upstream | Lisensi | Commit | Dipasang sebagai |
|---|---|---|---|---|
| `remocn-core/remocn/{stop-motion,scene-motion,glide,frame-rate,timeline}/` | [Remocn/remocn](https://github.com/Remocn/remocn) | MIT | `dcb684f` (2026-12-06) | komponen motion tanpa dependensi eksternal; konsumsi via salin folder ke engine (copy-by-value), BUKAN npm dependency |
| `ffmpeg-skill/scripts/` + `templates/` + `SKILL.md` | [kajisho5/ffmpeg-skill](https://github.com/kajisho5/ffmpeg-skill) | MIT | `041d3f3` (2026-12-12) | gerbang QC di runner: `check.py --platform shorts` (loudness/codec/pixfmt) |
| `remotion-ffmpeg-skill/scripts/` + `SKILL.md` | [kajisho5/remotion-ffmpeg-skill](https://github.com/kajisho5/remotion-ffmpeg-skill) | MIT | `104fdd1` (2026-11-30) | pola pengukuran dari sumber (probe-first) + verifikasi per-frame; scripts-nya butuh `ffmpeg-skill` di sebelahnya — di farm ini lookup-nya lewat `vendor/ffmpeg-skill` |
| `remotion-official-skills/skills/` | [remotion-dev/skills](https://github.com/remotion-dev/skills) | (tanpa file LICENSE di repo) | `95b307d` (2026-12-07) | **referensi saja** (best practices, captions, markup) — bukan runtime |

## Yang SENGAJA tidak di-vendor

- **video-talkcraft** (`Vincentwei1021/video-talkcraft`, PolyForm Noncommercial):
  runtime-nya tidak dicopy. Yang diadopsi hanya metode, ditulis ulang sebagai
  kode sendiri: gerbang anti-PPT (`scripts/freeze_gate.py`), matriks SHOTBOOK
  (§11 DESIGN.md), aturan tipografi ukuran-angka. Lihat `docs/RESEARCH_THREADS_2026-12-07.md`.
- **howseen-ai/claude-motion-design** (tanpa LICENSE): pola preview-first diadopsi
  sebagai `preview.yml` (stills + sheet), bukan kode HTML/Playwright-nya.
- Sisa komponen Remocn (935 item): mayoritas butuh `@remocn/*` atau `next` —
  tidak cocok dengan engine kita yang hanya `remotion`+`react`. Hanya 5 item
  murni (tanpa registryDependencies) yang di-vendor di atas.

## Update vendor

Clone ulang upstream ke `skills-import/<repo>/`, salin subset yang sama, perbarui
tabel ini (commit + tanggal). Jangan pernah edit file di `vendor/` langsung —
perubahan lokal harus masuk lewat `skills/<engine>/` atau `scripts/`.
