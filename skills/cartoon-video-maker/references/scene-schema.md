# Skema config scenes.json

```json
{ "scenes": [ { ...scene... }, ... ] }
```

| Field | Tipe | Keterangan |
|---|---|---|
| `kind` | string | Jenis aksi karakter. Salah satu: `sleepy`, `drink`, `stretch`, `walk`, `nap`, `wave`, `ride`, `brake`, `helmet` |
| `dur` | number | Durasi adegan (detik). Disarankan 3–4.5 |
| `bg` | [hex, hex] | Warna latar gelap + warna sinar sunburst |
| `badge` | string/null | Label pil kuning di atas judul ("TIP 1", "BONUS"). `null` = tanpa badge |
| `lines` | [[teks, warna, ukuran]] | 1–2 baris judul. warna: `white` atau `yellow`. Ukuran 74–92; teks panjang pakai 47–60 |
| `ty` | [y1, y2] | Posisi vertikal tiap baris judul. Dengan badge: [222, 305]. Tanpa badge: [175, 285] |
| `sub` | string | Subtitle, muncul kata per kata |
| `hl` | [string] | Kata di `sub` yang diwarnai kuning (cocokkan persis, termasuk tanda baca) |

## Arti tiap `kind`

- `sleepy`  kepala terkulai, menguap, kaget bangun. Cocok untuk adegan hook / masalah.
- `drink`   minum segelas air lalu puas. Cocok untuk "minum / makan / isi ulang".
- `stretch` jongkok lalu lompat dan meregang. Cocok untuk "bergerak / semangat".
- `walk`    jalan di tempat dengan kota bergeser dan timer countdown 05:00.
- `nap`     tidur di kasur lalu alarm berbunyi (TRING!) dan kaget bangun. Cocok untuk "istirahat".
- `wave`    melambai, loncat, hati dan bookmark. Cocok untuk penutup / CTA.
- `ride`    duduk berkendara, jalan bergeser, roda, speed lines dan helm. Cocok untuk motor / mobil / balapan.
- `brake`   sentak rem, skid mark, debu dan teks "SKRII!". Cocok untuk pengereman / bahaya tikungan.
- `helmet`  tangan naik memasang helm, busa helm + visor, sparkle. Cocok untuk tips helm / perlengkapan.

Aturan praktis: adegan pertama `sleepy` atau `stretch` (hook), tengah bebas, terakhir `wave`.
Gaya visual dan aksi di kode (`pose`, `fx_layer`, `draw_bg`) bisa ditambah `kind` baru dengan pola yang sama.

## Batasan lebar teks (canvas 576 px)
- Judul: maksimal sekitar 14 karakter pada ukuran 80. Lebih panjang: kecilkan ukuran atau pecah jadi 2 baris.
- Subtitle: otomatis dibungkus, tetapi sebaiknya di bawah 70 karakter per adegan.
