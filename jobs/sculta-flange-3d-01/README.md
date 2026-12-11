# sculta-flange-3d-01 — demo pipeline Sculta → Three.js/Remotion

1. `model.sculta` — sumber geometri (flange + baut titanium, satuan mm).
2. GitHub Actions (`render.yml`, tahap "Build Sculta & generate model"):
   build Sculta dari tag `sculta_ref` (default `v0.4.6`), lalu
   `sculta eval --strict --scene --out jobs/<job>/assets/flange-bolt.glb model.sculta`.
3. Tahap three_dynamic yang sudah ada menyalin `assets/` ke
   `skills/remotion-three-engine/public/job-assets/`.
4. `Scene.tsx` memuat `job-assets/flange-bolt.glb` (GLTFLoader + `delayRender`),
   baut (node bernama `bolt`) terangkat dari poros pada segmen `demo`.
5. VO Bahasa Indonesia dari `narration.json` (`edge-tts` di runner), subtitle
   karaoke + CTA `@mhfajri_silmi` dari engine. Render final di Actions saja.

Picu:

```bash
gh workflow run render.yml -f job_name=sculta-flange-3d-01
```
