---
name: svg-motion-maker
description: Create deterministic SVG motion-graphics overlays for Remotion video jobs, including kinetic typography, diagrams, callouts, charts, labels, lower-thirds, and infographic scenes. Use alongside Sculta/BoneDry for 3D videos or as a vector overlay layer in three_dynamic jobs.
---

# SVG Motion Maker

## Read first

1. Read repository `DESIGN.md` as the production source of truth.
2. Read `templates/svg-motion/README.md` and `templates/svg-motion/example.svg_scene.json`.
3. Read the active video job's `narration.json`, `scene_timings.json`, and relevant design brief before authoring an overlay.

## When to use

Use SVG motion for visual explanations that benefit from crisp editable vector elements:
- headline and kinetic typography;
- arrows, labels, callouts, process diagrams and charts;
- UI panels, badges, icons, lower-thirds and transitions;
- visual emphasis over Sculta/BoneDry 3D scenes.

Do not use it as a replacement for realistic footage, complex 3D geometry, or a rigged speaking character.

## Job contract

For a `three_dynamic` job, create optional `jobs/<job-name>/svg_scene.json`. The render workflow copies it to the Remotion engine automatically. Do not edit the engine's shared public asset manually for a job.

Use `version: 1`, `viewBox: "0 0 1080 1920"`, and an `elements` array. Supported node types and attributes are documented in `templates/svg-motion/README.md`.

## Animation contract

- Animate only with explicit `keyframes` and integer Remotion frame positions.
- Supported motion channels: `x`, `y`, `scale`, `rotate`, `opacity`.
- Motion is linearly interpolated; missing channel values inherit the previous keyframe value.
- Static SVG attributes include geometry, fill/stroke, typography and text alignment.
- Keep important text inside the platform safe zone. Default output is 1080x1920 at 30fps.

## Determinism and security

- No SVG SMIL animation, CSS animation, JavaScript, event handlers, external script, remote assets, `foreignObject`, `Date.now()`, `Math.random()`, or timers.
- Use named, stable node IDs.
- Keep text editable with SVG `text` nodes; use `path` for custom illustrations.
- Use local font families available on the Actions runner.
- Do not add a runtime npm dependency. All rendering remains in GitHub Actions.

## Relationship to Qwen-SVG

Treat Qwen-SVG as a design/research reference, not an installed inference model. Adopt the structured shared representation of vector geometry, editable language/text, and explicit video timing. Do not claim Qwen-SVG audio decoding or model inference is available in this repository.
