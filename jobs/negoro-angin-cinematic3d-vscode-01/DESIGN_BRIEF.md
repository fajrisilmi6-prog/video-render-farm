# WORKFLOW: CINEMATIC 3D VS CODE KINETIC LYRIC VIDEO

## Target
- Format: **1080x1920**, **30fps**
- Engine: **Remotion Three (three_dynamic)**
- Gaya: **Cinematic 3D + VS Code / TypeScript “code-as-lyrics”**
- CTA: **follow @mhfajri_silmi**

---

## 1) Code-as-Lyrics Script (TypeScript)
> Seluruh lirik dirubah jadi narasi berbasis kode. Tiap segmen VO (l0..l7) mengetik baris TypeScript-nya sendiri.

```ts
export async function* negoroAngin() {
  // {home / fajri / NegoroAngin} • tab: rindu.ts

  const angin = {
    status: 'melayang',
    note: 'rindu ditulis pelan, tapi terbang jauh',
  };

  await typeString<string>(`MABUR DHUWUR MELAYANG-LAYANG`);
  then(() => typeString<string>(`TERBANG DI ATAS AWAN`));

  await typeString<string>(`INGIN MELEPAS ` + underline('RINDU') + `, SAYANG`);
  then(() => typeString<string>(`KEPISAH BENUA NEGARA ANGIN`));

  await typeString<string>(
    `NGGAYUH TRESNAMU, ` + underline('RASANE') + ` WIS RA MUNGKIN`
  );
  then(() => typeString<string>(`WIS BEDA SEMENJAK JARAK TEKA`));

  await typeString<string>(`TIYANG SING MBIYEN TAK KENAL, DADI WONG LIYA`);
  then(() => typeString<string>(`TERNYATA LDR PAIT TENAN`));

  return comment(`Kalau kamu suka, simpan video ini dan follow @mhfajri_silmi.`);
}
```

### Micro-details puitis (editor)
- **Nama file tab:** `rindu.ts`
- **Breadcrumbs:** `home / fajri / NegoroAngin`
- **Emotional words (underline warning kuning / squiggly):**
  - `RINDU`
  - `RASANE`
- **Panel Terminal (3–4 baris log puitis):**
  - `[boot] editor membuka langit…`
  - `[hint] rindu disusupkan ke timeline, lalu terbang ringan`
  - `[warn] rasane kembali, tak mungkin kembali biasa`
  - `[ok] closed() — returned lines.intoString()`

---

## 2) Color Palette (Dark Neon Syntax)
- Background IDE: **#0A0B10**
- Keyword ungu: **#C678DD**
- Method / function biru/cyan: **#61AFEF**
- String kuning/amber: **#E5C07B**
- Variable hijau: **#98C379**
- Variable merah (opsional mood): **#E06C75**
- Warning underline kuning squiggly: **#FACC15**

---

## 3) Camera & Pacing Blueprint
- **Container 3D (VS Code editor dalam perspektif):**
  - Rotasi halus: `rotateX(6deg) rotateY(-4deg) rotateZ(-2deg)`
  - Perspektif: set via camera rig (fov 55) dan positioning di scene 3D
- **Zoom-in ketat mengikuti vokal aktif (saat huruf mulai mengetik):**
  - Saat VO aktif (WordBoundary berjalan):
    - kamera **spring smooth** menuju area tengah
    - scale target: **2.2 → 2.6**
- **Zoom-out halus (saat jeda antar bait/outro):**
  - Setelah VO selesai sampai akhir scene:
    - scale **turun ke 1.15**
    - kamera kembali relax mengikuti kursor
- **Typing Sync:**
  - `word_timestamps.json` jadi sumber kebenaran untuk menentukan **berapa karakter terlihat** pada frame tertentu.

---

## 4) Efek Visual Wajib
1. **Typing sync + glowing cursor**
   - Cursor vertikal `|` dengan neon glow
   - Warna neon mengikuti token terakhir yang sedang “hidup” (string/underline warning)
2. **Highlight baris aktif**
   - Background tipis: `rgba(255,255,255,0.06)`
3. **Mirror Reflection kaca**
   - Saat baris aktif sedang ditik & VO aktif:
     - duplikasi tepat di bawah baris
     - `opacity 0.28`, blur `1.5px`
     - mask fade gradien ke bawah
4. **Vignette & depth focus**
   - Vignette radial/vertical gelap (atas+bawah)
   - Baris tidak aktif: opacity `0.35` + blur `1px`
