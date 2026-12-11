---
name: sculta-video-maker
description: Produce deterministic vertical 3D cartoon story videos by combining Sculta-built environments and props, BoneDry-rigged animated characters, and the existing Remotion + Three.js video-render-farm pipeline. Use for scenes with recurring characters, dialogue, acting, camera changes, and cinematic 3D environments.
---

# Sculta Video Maker (Hermes)

Use this skill when a video should look like a stylized 3D cartoon/story rather than a flat explainer or an abstract 3D object animation.

## Read first

1. Read the repository `DESIGN.md` (the single source of truth).
2. Read `skills/remotion-three-engine/README.md` and inspect `templates/3d-cartoon-story/`.
3. For Sculta syntax, follow the upstream `wrong-nebula/sculta` `SKILL.md`.
4. For character rigging, animation and GLB export, follow the upstream `wrong-nebula/bonedry` `SKILL.md`.

## Engine responsibilities

- **Sculta**: build named static scene geometry—room, floor, walls, furniture, phone, laptop, signs, vehicles and props. Export a multi-part `model.glb` using `--scene`.
- **BoneDry**: create the humanoid rig, skin it, author named clips (for example `idle`, `talk`, `walk`) and export `character.glb`. The engine also supports procedural blinking, lip-sync, cloth/hair and action clips.
- **Remotion + Three.js**: load both GLBs, select acting clips per narration segment, animate cameras and props as pure functions of the frame, draw UI overlays/subtitles, and composite audio.
- **GitHub Actions**: do every heavy build/render. Never render on the homeserver.

## Job contract

A Sculta/BoneDry 3D cartoon story job lives in `jobs/<job-name>/` and contains:

- `narration.json` — required; Indonesian VO segments with stable IDs.
- `Scene.tsx` — required; imports `BoneDryCharacter` and/or `ScultaModel` from sibling engine modules and composes the 3D scene.
- `character.bd` — optional; BoneDry rig + animation script. When present, Actions builds `assets/character.glb` and `assets/character-preview.png`.
- `model.sculta` — optional; Sculta scene script. When present, Actions builds `assets/model.glb`.
- Other assets — optional; placed under `jobs/<job-name>/assets/`.

The workflow detects jobs as `three_dynamic` when they contain `narration.json` or `song_config.json`. It copies all files in `assets/` into the Three engine's `public/job-assets/` and writes an `asset_manifest.json` so scenes can conditionally load model and character files. The BoneDry input ref is pinned to an immutable commit SHA.

## Build and animation rules

1. Use stable named clips. Prefer `idle`, `talk`, `walk`, `gesture`, and `react`; set the requested clip explicitly in `Scene.tsx`.
2. Pass `clipStartFrame={scene.start_frame}` when changing clip at a narration scene boundary.
3. The bundled `BoneDryCharacter` uses `AnimationMixer.setTime(frame / fps)`, not delta time or R3F `useFrame`. Do not replace it with wall-clock, timers, or frame-order-dependent simulation.
4. Use `useCurrentFrame()` / `useVideoConfig()` for all camera and prop animation. Use clamped `interpolate()` / `spring()`.
5. Keep character identity stable across scenes by reusing the same `character.bd` and `character.glb`; change clips, lighting, camera and props, not the underlying rig.
6. Prefer fewer expressive actions with readable poses over continuous idle motion. Match gestures to the words being spoken.
7. Use Sculta multi-part named geometry for furniture/props. Do not boolean-merge parts just to make the GLB export.
8. Keep VO and subtitles in the existing pipeline. Do not add another audio mixer or bypass `scripts/stitch.sh`.
9. The template's `talk` clip uses BoneDry procedural `lip_sync()`; do not describe it as phoneme-synchronized to edge-tts.

## SVG overlays

When a 3D story needs editable titles, labels, diagrams, callouts, charts, or infographic panels, use the companion `skills/svg-motion-maker/SKILL.md` and add `svg_scene.json` to the job. Keep SVG as a 2D overlay; keep environments/props in Sculta and rigged acting in BoneDry.

## Output

Default to 1080 × 1920, 30 fps, H.264/AAC, Indonesian edge-tts VO, readable captions, safe-zone spacing, and final CTA `@mhfajri_silmi`. Use the normal Actions artifact flow.
