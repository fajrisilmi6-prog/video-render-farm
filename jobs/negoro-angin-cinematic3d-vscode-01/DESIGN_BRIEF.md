# WORKFLOW: CINEMATIC 3D VS CODE KINETIC LYRIC VIDEO

## Target
- Komposisi sumber: **1080x1920**, **30fps**
- Final render job ini: **1440x2560** (`--scale 1.3333333333333333`), H.264 CRF 16; `render_scale=1` tetap tersedia untuk preview 1080p
- Engine: **Remotion Three (three_dynamic)**
- Gaya: **Cinematic 3D + VS Code / TypeScript “code-as-lyrics”**
- CTA: **follow @mhfajri_silmi**

---

## 1) Code-as-Lyrics Script (TypeScript) — Konsep 1: Async Connection & Heartbreak
> Seluruh lirik dirubah jadi narasi berbasis kode dengan variasi semantik TypeScript, bukan `typeString` monoton.

```ts
import { sky, cloud, heart, jarak, state } from '@ldr/sky-protocol';
import { Distance, Unknown } from '@ldr/errors';

// 1. Ketinggian & Melayang
sky.fly('MABUR DHUWUR MELAYANG-LAYANG'); // terbang di atas awan

// 2. Navigasi Awan
await cloud.pass('TERBANG DI ATAS AWAN');

// 3. Emosi Memuncak
heart.send('INGIN MELEPAS RINDU, SAYANG'); // rintik rindu

// 4. Pembatasan Geografis (Network Partition)
jarak.isolate('KEPISAH BENUA NEGARA ANGIN'); // network partition

// 5. Keputusasaan
throw new Distance('NGGAYUH TRESNAMU, RASANE WIS RA MUNGKIN'); // unreachable

// 6. Mutasi State
state.mutate('WIS BEDA SEMENJAK JARAK TEKA'); // irreversible

// 7. Kehilangan Identitas
as Unknown<'TIYANG SING MBIYEN TAK KENAL, DADI WONG LIYA'>; // cast ke orang lain

// 8. Kenyataan Pahit
crash('TERNYATA LDR PAIT TENAN'); // fatal

// CTA
// simpan & follow @mhfajri_silmi
```

## 2) Kamera Anti-Jelek (Kamera Halus & Anti-Crop)
- **Soft-knee Stage Scale**: Skala panggung dibatasi maksimal ~1.06–1.08x sehingga tepi jendela editor tidak pernah terpotong di kiri/kanan.
- **Konsistensi Jarak Baca**: Whip antar-baris murni panning/rotasi lateral (`dist` tetap konsisten ~330), TANPA zoom pulang-pergi di tiap baris.
- **Lonjakan Skala Turun**: Dari 4.04% menjadi 1.97% antar-frame (sangat mulus di mata).
- **Outro Pull-back Ringan**: Berhenti di `dist 454` (bukan 750) agar teks CTA di detik akhir tetap jelas dan fokus.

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
