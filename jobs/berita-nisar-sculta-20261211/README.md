# berita-nisar-sculta-20261211 — NISAR, payung radar 12 meter

Video berita vertikal 1080×1920 @30fps: **Sculta (geometri) → GLB → Three.js/Remotion → GitHub Actions**. Nol render lokal di homeserver.

## Keputusan topik (pengganti klaim lama yang keliru)

Klaim lama “BRIN resmi meluncurkan satelit cuaca Nusantara-1” (Ekoin, 9 Des 2026) **ditolak** setelah audit sumber primer: BRIN resmi menyebut NEO-1 masih pengujian/integrasi (11 Okt 2026) dan menargetkan awal/Januari 2027 — tidak ditemukan rilis BRIN/BMKG pendukung peluncuran 9 Des 2026. Bukti lengkap: `SOURCES.md` di folder job ini.

Topik pengganti yang terverifikasi di ≥2 sumber resmi primer:

- **NISAR** (NASA–ISRO Synthetic Aperture Radar), meluncur **30 Juli 2025** dari Satish Dhawan Space Centre (Sriharikota, India) dengan GSLV-F16 ISRO.[1][3]
- Reflektor jejaring **12 m (39 kaki)** mengembang penuh di orbit **15 Agu 2025**, 17 hari setelah peluncuran.[2]
- Dua radar (L-band NASA 24 cm + S-band ISRO 10 cm) “melihat” menembus awan, siang & malam.[1]
- Memantau hampir seluruh darat/es **2× tiap 12 hari**, mengukur deformasi tanah sampai fraksi inci/sentimeter.[1][3]

Batasan yang dijaga naskah: **bukan** prediksi gempa, **bukan** peringatan dini cuaca otomatis, **bukan** satelit cuaca BRIN/BMKG, **bukan** real-time per menit.

## Storyboard (1 ide per segmen, sinyal visual sinkron narasi)

| Segmen | Narasi inti | Visual Three.js | Overlay SVG |
|---|---|---|---|
| hook | Payung radar 12 m; NISAR; misi NASA–ISRO; meluncur 30 Jul 2025 | Hero NISAR besar, reflektor mulai terbuka | Top bar + headline “Payung radar raksasa.” + chip `12 m` |
| bloom | Reflektor mekar 17 hari setelah peluncuran | Spring membuka reflektor penuh; kamera mundur | Headline “Ia mekar di orbit.” + chip `17 hari` |
| sensor | Radar menembus awan, siang malam; gerak tanah sentimeter | Cone sinyal kuning menyala + berdenyut dari reflektor | Headline “Menembus awan.” + chip `Sentimeter` |
| manfaat | Pemindaian ulang tiap 12 hari; deformasi terbaca | Cincin kuning di Bumi menyala, kamera lebar | Headline “Tanah bergerak, terbaca.” + chip `12 hari` |
| cta | Simpan + follow `@mhfajri_silmi` | Hero akhir tenang | Headline “Tonton sampai paham.” + badge CTA engine |

Overlay SVG memakai kontrak `svg_scene.json` engine (`version: 1`, keyframe frame integer deterministik). Timing headline/chip di SVG adalah perkiraan frame awal segmen; sumber kebenaran timing tetap `scene_timings.json` dari VO — bila durasi VO bergeser jauh dari perkiraan, QC frame per segmen wajib menangkap headline yang salah segmen.

Prinsip gerak (sintesis paper/repo: Alpizar et al. 2020 signaling; Tversky–Morrison–Bétrancourt 2002; Mayer & Moreno 2003 segmenting; pola `remotion-dev/template-three` + label-billboard adaptasi `pmndrs/drei`): satu sorot per beat, langkah diskrit tertahan (pose satelit per segmen + blend 18 frame, tanpa rotasi kontinu/`useFrame`/`Math.random`), narasi–visual simultan. Sintesis penuh: `/home/fajri/.hermes/cache/scratch/sculta-news-motion/SINTESIS_SCULTA_NEWS_MOTION.md`.

## Pipeline & perintah

```bash
cd ~/video-render-farm
git add jobs/berita-nisar-sculta-20261211
git commit -m "job: berita NISAR via Sculta+Three+Remotion"
git push
gh workflow run render.yml -f job_name=berita-nisar-sculta-20261211 -f sculta_ref=v0.4.6
gh run watch <run-id>
gh run download -n render-berita-nisar-sculta-20261211 -D ~/video-output/
```

Di runner: `model.sculta` → build Sculta → `assets/model.glb` → `Scene.tsx` (Three.js, kamera/animasi murni `useCurrentFrame()`) → `svg_scene.json` overlay → render `--gl=angle` (fallback `--gl=swangle`) → mix VO `edge-tts` → QC/QA sheet. Tidak ada `npm install`/`npx tsc`/Chromium/render di homeserver.

## File

- `model.sculta` — bus oktagonal + sayap panel biru + boom 9 m + reflektor drum 12 m (part bernama: `bus`, `boom`, `reflector`).
- `narration.json` — 5 segmen VO (`id-ID-ArdiNeural`, gap 0.25).
- `Scene.tsx` — panggung 3D terang editorial: kamera per-segmen halus, bloom reflektor (spring), cone radar, Bumi + cincin pemindaian.
- `svg_scene.json` — top bar, headline berganti per segmen, chip statistik, kredit sumber.
- `SOURCES.md` — ledger klaim, kutipan verbatim, dan batasan.

## Sources

[1] https://www.nasa.gov/news-release/nasa-isro-satellite-lifts-off-to-track-earths-changing-surfaces
[2] https://www.jpl.nasa.gov/news/giant-radar-antenna-reflector-on-nasa-isro-satellite-in-full-bloom
[3] https://www.isro.gov.in/Mission_GSLVF16_NISAR.html
