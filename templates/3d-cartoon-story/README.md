# 3D Cartoon Story Template

Template demonstrasi integrasi **Sculta + BoneDry + Three.js + Remotion**.

## Isi folder

- `narration.json`: empat segmen VO Bahasa Indonesia.
- `model.sculta`: set kantor low-poly; diekspor Sculta menjadi `assets/model.glb`.
- `character.bd`: satu karakter humanoid dengan klip `idle`, `talk`, dan `walk`; diekspor BoneDry menjadi `assets/character.glb`.
- `Scene.tsx`: kamera, lighting, latar dan pemilihan klip sesuai segmen.

Komponen reusable berada di `skills/remotion-three-engine/src/`:
- `ScultaModel.tsx` memuat GLB lingkungan/properti.
- `BoneDryCharacter.tsx` memuat skin dan klip animasi GLB BoneDry menggunakan `AnimationMixer.setTime()` dari frame Remotion.

## Menjalankan sebagai job

Salin isi direktori ini ke `jobs/<nama-job>/`, lalu commit dan push. Pastikan file berikut ada:

```
jobs/<nama-job>/
  narration.json
  model.sculta
  character.bd
  Scene.tsx
```

Picu Actions:

```bash
gh workflow run render.yml -f job_name=<nama-job> -f sculta_ref=v0.4.6
```

Input `bonedry_ref` memiliki default commit SHA yang dipin di workflow. Ubah hanya saat ingin menguji versi BoneDry yang lain.

## Catatan

- Template ini menggunakan satu karakter procedural. Untuk setiap job, Hermes bisa mengubah `character.bd` untuk pakaian, rambut, aksesori, ekspresi dan klip yang dibutuhkan.
- Nama animasi yang dipakai `Scene.tsx` wajib tersedia sebagai klip pada GLB BoneDry.
- Lip-sync contoh adalah animasi procedural dari teks di `character.bd`, belum otomatis disinkronkan fonem-per-fonem dengan hasil edge-tts.
- Sculta set bersifat aset statis; animasi gerak properti dan kamera tetap di `Scene.tsx` agar deterministik per frame.
- Render final tetap menggunakan pipeline VO/subtitle/mux existing.
