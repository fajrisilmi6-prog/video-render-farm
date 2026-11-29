# Job: contoh-cartoon-3d

Mode: `cartoon-3d-story` (Mode 1). Acuan wajib: `../../DESIGN.md`.

- Audio-first: `scripts/gen_cartoon_vo.py` membuat `voice.wav` + `words.json` di runner.
- Engine: `skills/cartoon-3d-short`, `@react-three/postprocessing@3.0.4`, `--scale 1 --gl=angle`.
- CTA: `@mhfajri_silmi`. Tidak memakai Scene.tsx override; memakai ActiveScene default.
- Trigger: `gh workflow run render.yml -f job_name=contoh-cartoon-3d`
