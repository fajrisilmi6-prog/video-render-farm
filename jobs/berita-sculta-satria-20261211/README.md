# berita-sculta-satria-20261211 — video berita vertikal: Sculta → Three.js → Remotion

Berita: BRIN meluncurkan satelit cuaca **Nusantara-1** (9 Des 2026) — sensor awan,
suhu permukaan laut, dan titik panas karhutla real-time; data terintegrasi BMKG
untuk peringatan dini; prioritas Jabodetabek, Sumatra, Kalimantan.

- `model.sculta` — bus satelit + sensor + sayap panel surya (node `boom`) + dish
  (node `dish`), satuan mm. Di-build workflow menjadi `assets/satellite.glb`
  via `sculta eval --strict --scene`.
- `narration.json` — 4 segmen VO Bahasa Indonesia (hook/sensor/manfaat/cta).
  Kata "Nusantara-satu" ditulis terpisah satu agar dilafalkan edge-tts dengan benar.
- `Scene.tsx` — kontrak three_dynamic: memuat `job-assets/satellite.glb`
  (GLTFLoader + delayRender), panel membuka di segmen sensor, dish menyapu,
  kamera berganti per segmen, bumi low-poly di bawah satelit. Semua murni
  `useCurrentFrame()`.

Sumber berita: https://www.ekoin.co/ragam/teknologi/brin-luncurkan-satelit-cuaca-nusantara-1-perkuat-mitigasi-bencana-nasional/

Picu:

```bash
gh workflow run render.yml -f job_name=berita-sculta-satria-20261211 -f sculta_ref=v0.4.6
```
