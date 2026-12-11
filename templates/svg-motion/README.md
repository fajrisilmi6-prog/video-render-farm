# SVG Motion Scene

Template untuk overlay SVG deterministik pada video Remotion. Pendekatan ini mengadaptasi gagasan Qwen-SVG: satu representasi terstruktur untuk geometri vektor, teks, dan gerakan.

## Job contract

Tambahkan `svg_scene.json` di folder job `three_dynamic`:

```text
jobs/<job-name>/
  narration.json
  Scene.tsx                 # opsional, mengikuti kontrak three_dynamic
  svg_scene.json            # opsional
```

Contoh lengkap ada di `example.svg_scene.json`. Workflow menyalin file ini ke `skills/remotion-three-engine/public/job-assets/svg_scene.json`. Overlay otomatis tampil di atas scene 3D, di bawah caption dan CTA.

## Format

- `version`: wajib `1`.
- `viewBox`: default `0 0 1080 1920`.
- `elements`: daftar node SVG: `g`, `rect`, `circle`, `ellipse`, `line`, `path`, `polygon`, `polyline`, `text`, `defs`, `linearGradient`, `radialGradient`, `stop`, atau `clipPath`.
- `attrs`: atribut SVG biasa seperti `d`, `x`, `y`, `fill`, `stroke`, `fontSize`, `fontFamily`, `textAnchor`, `rx`.
- `text`: isi node teks.
- `children`: node anak untuk group, defs, gradient, dan clipPath.
- `keyframes`: animasi berbasis frame dengan `x`, `y`, `scale`, `rotate`, dan `opacity`. Nilai diinterpolasi linear; nilai yang tidak ditulis mewarisi nilai keyframe sebelumnya.

Contoh keyframe:

```json
"keyframes": [
  {"frame": 0, "y": 36, "opacity": 0, "scale": 0.96},
  {"frame": 18, "y": 0, "opacity": 1, "scale": 1}
]
```

## Aturan produksi

1. Semua gerakan wajib memakai `keyframes` berbasis frame. Jangan memakai CSS animation, SMIL `<animate>`, timer, atau wall clock.
2. SVG dipakai untuk title, label, diagram, callout, chart, lower-third, ikon, dan elemen UI; bukan pengganti footage atau karakter 3D.
3. Pakai `path` untuk bentuk kompleks dan `text` untuk teks yang tetap bisa diedit.
4. Pertahankan safe zone 9:16; teks penting jangan masuk area UI platform.
5. Jangan memasukkan script, event handler, `foreignObject`, atau URL eksternal. Renderer mengabaikan atribut event handler dan memblokir skema `javascript:`.
6. Render tetap di GitHub Actions. Tidak ada dependensi npm tambahan.

## Hubungan dengan Qwen-SVG

Qwen-SVG adalah riset representasi bersama, bukan dependency/runtime yang dipasang ke farm. Implementasi ini mengadopsi prinsip CodeImage (SVG shapes/path), CodeLanguage (teks editable), dan CodeVideo (timeline gerak eksplisit), tetapi memakai interpolasi frame Remotion agar deterministik. Belum mengimplementasikan CodeAudio atau model inference Qwen-SVG.
