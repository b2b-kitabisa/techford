# PJB Jumantik — Master Data + Dashboard (satu project Apps Script)

Satu spreadsheet hanya bisa punya **satu** project Apps Script. Karena itu
pembangun Master Data dan Dashboard digabung di sini. Sebelumnya keduanya
terpisah (`pjb-master-data/` dan `pjb-dashboard/`) dan itu **penyebab menu tidak
muncul**: dua file sama-sama punya `onOpen()`, padahal semua file `.gs` berbagi
satu ruang nama global — yang satu menimpa yang lain, jadi hanya satu menu tampil.

Nama yang dulu bentrok (`onOpen`, `MASTER_SHEET_NAME`, `BULAN_ORDER`,
`normalizeRw_`, `pad2_`) sudah dibereskan: sekarang **nol bentrok**, dan
`onOpen()` hanya ada satu di `Menu.gs`.

Spreadsheet: `1BMrkteaPD-iSNLJ95872MJLJuimr4EjvZcjAd1OASuY`

**Dashboard di sini membaca TIGA sumber sekaligus**, semuanya tab
`Master Data`, dan daftarnya ada di `DD_EXTRA_SOURCES` pada baris awal
`DashboardData.gs`:

| Urutan | Sumber | Isinya |
|---|---|---|
| 1 | spreadsheet ini (`1BMrkteaPD…`) | Bekasi / Kaliabang Tengah |
| 2 | `1YoJZB3M…` — database web app kader | Cipondoh: riwayat Agustus hasil impor **dan** seluruh isian kader bulan berjalan |
| 3 | `1vmWrnQe…` — arsip resmi Tangerang | Cipondoh: riwayat Agustus 2026 (1.250 baris), sumber yang sama yang dibaca menu impor web app |

### Kenapa isian kader bisa masuk sendiri

Database web app (`1YoJZB3M…`) membangun ulang tab `Master Data`-nya **tiap 15
menit** lewat pemicu terjadwalnya sendiri, dan dashboard ini menyimpan hasil
bacaannya di cache **15 menit**. Jadi isian kader muncul di dashboard paling
lama sekitar setengah jam setelah disimpan — tanpa ada yang perlu menekan apa
pun. Mau langsung? Tekan **Muat ulang** di dashboard (melewati cache), dan kalau
perlu jalankan **Bangun Master Data** di spreadsheet web app.

### Baris kembar antar sumber

Riwayat Agustus Cipondoh ada di **dua** tempat sekaligus: di arsip Tangerang,
dan — karena diimpor saat web app disiapkan — di database web app. Kalau
keduanya dihitung, seluruh angka Agustus (termasuk ABJ) jadi dua kali lipat.

Karena arsipnya persis sumber yang diimpor, **hampir seluruh** barisnya memang
akan terbuang sebagai kembaran (sekitar 1.250 baris). Angka besar di keterangan
dashboard itu **normal**, bukan tanda ada yang salah. Arsipnya tetap
didaftarkan sebagai jaring pengaman: kalau database web app suatu saat kosong
atau gagal dibangun, riwayat Agustus tidak ikut hilang dari dashboard.

Karena itu satu rumah pada satu bulan hanya dihitung **sekali**, dan yang menang
adalah sumber yang dibaca **lebih dulu** — makanya urutan di tabel atas berarti.
Database web app ditaruh di atas arsip karena di situlah data hidup: koreksi
admin dan penggantian nama kader tercermin di sana.

Kuncinya **bukan** nomor urut (di arsip nomornya dari formulir kertas, di web
app berupa ID rumah seperti `R0001` — tidak akan pernah cocok), melainkan
identitas rumahnya: kelurahan + RW + bulan + tahun + nama pemilik + alamat,
dibandingkan tanpa mempedulikan huruf besar/kecil, spasi ganda, atau `RW 1`
versus `RW 01`.

Jumlah baris yang dibuang **ditampilkan**, bukan disembunyikan: arahkan kursor
ke baris keterangan di bawah judul dashboard. Kalau angkanya jauh dari dugaan,
itu petunjuk ada yang perlu diperiksa.

> **Catatan:** ada spreadsheet Tangerang lain, `1nJVy-m1…`, berjudul
> "Copy of (1) TANGERANG — RECAP…". Itu **salinan**, bukan yang resmi, dan isinya
> berbeda: ada blok `JUNI` yang tidak ada di spreadsheet resmi. Jangan
> didaftarkan sebagai sumber.

Script pembangun Master Data Tangerang ada di folder `pjb-apps-script-tangerang/`
dan dipasang di spreadsheet Tangerang, bukan di sini.

### Memperbarui dashboard yang sudah di-deploy

Dashboard disajikan lewat URL web app (`…/exec`), dan URL itu menyajikan
**versi yang di-deploy**, bukan kode yang baru disimpan. Jadi setelah menempel
berkas baru, **Simpan saja tidak cukup**:

**Deploy → Manage deployments → ikon pensil → Version: New version → Deploy.**

URL-nya tetap sama. Cara cepat memastikan versi mana yang sedang berjalan:
lihat baris kecil di samping judul dashboard. Kalau di situ tertulis rentang
bulan yang sudah usang (mis. `Jun–Agu 2026` padahal database sudah berisi
sampai November), berarti yang berjalan masih versi lama.

### Pengujian

```
node uji/uji-sumber.js
```

18 uji penggabungan sumber: isian kader bulan berjalan benar-benar sampai ke
dashboard, Agustus tidak berlipat, bulan/RW/kelurahan/alamat yang berbeda tidak
salah dianggap kembar, dan satu sumber yang mati tidak mematikan dashboard.

## Isi project — harus persis 4 file + manifest

| Nama file di Apps Script | Jenis | Isinya |
|---|---|---|
| `Menu.gs` | Script | Satu-satunya `onOpen()` + `doGet()` web app |
| `MasterData.gs` | Script | Pembangun tab "Master Data" dari 30 tab RW |
| `DashboardData.gs` | Script | Pembaca "Master Data" untuk dashboard |
| `Dashboard` | HTML | Tampilan dashboard |
| `appsscript.json` | Manifest | Zona waktu + konfigurasi web app |

---

## LANGKAH PEMASANGAN

### Langkah 1 — Buka editor Apps Script

Di spreadsheet: menu **Extensions** (Ekstensi) → **Apps Script**.
Akan terbuka tab baru berisi editor.

### Langkah 2 — Lihat dulu file apa saja yang sudah ada

Di panel kiri ada daftar **Files**. Kemungkinan besar sekarang ada `Code.gs`,
`DashboardData.gs`, dan `Dashboard.html` (sisa pemasangan dashboard sebelumnya).

### Langkah 3 — HAPUS `Code.gs` yang lama

Ini penting. `Code.gs` lama berisi `onOpen()` dan `doGet()` yang akan bentrok
dengan `Menu.gs`.

Arahkan kursor ke `Code.gs` → klik **⋮** (titik tiga di kanan namanya) → **Delete**.

> Kalau file lamanya bernama lain (mis. `MasterDataBuilder.gs`), hapus juga.
> Yang boleh tersisa hanya file yang ada di tabel di atas.

### Langkah 4 — Buat / timpa keempat file

**`Menu.gs`** — klik **+** di sebelah "Files" → **Script** → ketik nama `Menu`
(tanpa `.gs`) → Enter. Hapus isi bawaannya, tempel isi `Menu.gs`.

**`MasterData.gs`** — klik **+** → **Script** → ketik nama `MasterData` → Enter.
Hapus isi bawaannya, tempel isi `MasterData.gs`.

**`DashboardData.gs`** — kalau sudah ada, klik file itu, blok semua isinya
(Ctrl+A / Cmd+A), tempel isi baru menimpanya. Kalau belum ada, buat lewat
**+** → **Script** dengan nama `DashboardData`.

**`Dashboard`** (HTML) — kalau sudah ada, timpa isinya. Kalau belum:
klik **+** → **HTML** → ketik nama `Dashboard` (**tanpa** `.html`, Apps Script
menambahkannya sendiri) → Enter, lalu tempel isi `Dashboard.html`.

### Langkah 5 — Tampilkan dan timpa `appsscript.json`

Klik ikon **⚙ Project Settings** (gerigi, di panel kiri) → centang
**"Show 'appsscript.json' manifest file in editor"**.

Kembali ke **Editor** (ikon `<>`), sekarang ada file `appsscript.json`.
Klik, timpa isinya dengan isi `appsscript.json` di folder ini.

> **Wajib untuk versi gabungan.** Manifest sekarang menyebut `oauthScopes`
> secara eksplisit (`spreadsheets` + `script.container.ui`). Tanpa itu Apps
> Script bisa hanya memberi izin "spreadsheet ini saja", dan pembacaan
> spreadsheet Tangerang akan ditolak. Karena izinnya berubah, saat pertama kali
> menjalankan menu setelah pembaruan ini Google akan **meminta izin lagi** —
> itu normal, terima seperti biasa.

### Langkah 6 — Simpan

Klik ikon **💾 Save** (atau Ctrl+S / Cmd+S). Pastikan tidak ada tanda error merah.

### Langkah 7 — Muat ulang spreadsheet

Kembali ke tab spreadsheet, tekan **F5** (muat ulang halaman).

`onOpen()` hanya berjalan saat spreadsheet **dibuka**, jadi menu tidak akan
muncul sebelum halaman dimuat ulang.

Setelah itu, di baris menu (sejajar File / Edit / View / Insert) akan muncul:

**🦟 Jumantik PJB** dengan isi:
1. Build / Update Master Data
2. Cek Kelengkapan per RW
3. Buka Dashboard
- Bersihkan Cache Dashboard

---

## LANGKAH PENGGUNAAN

### 1. Bangun Master Data

**🦟 Jumantik PJB → 1. Build / Update Master Data**

Saat pertama kali, Google minta izin akses: klik **Continue** → pilih akun Anda →
klik **Advanced** → **Go to (nama project) (unsafe)** → **Allow**.
(Peringatan "unsafe" itu normal untuk script buatan sendiri yang belum diverifikasi Google.)

Prosesnya butuh beberapa puluh detik. Setelah selesai muncul kotak ringkasan:
total baris, jumlah tab yang diproses, waktu proses, dan catatan kualitas data.

**Yang harus Anda cek:** total baris seharusnya mendekati **4.189** (grand total
pada tab REKAPAN).

### 2. Pastikan semua RW terisi

**🦟 Jumantik PJB → 2. Cek Kelengkapan per RW**

Menampilkan jumlah baris per RW. Kalau ada RW bernilai 0, akan ditandai
`⚠ RW TANPA DATA`.

### 3. Buka dashboard

**🦟 Jumantik PJB → 3. Buka Dashboard** (tampil sebagai dialog).

Untuk dashboard sebagai halaman web sendiri:
**Deploy → New deployment → ⚙ → Web app**, *Execute as*: **Me**,
*Who has access*: sesuaikan → **Deploy**, lalu buka URL yang diberikan.

> Setelah menjalankan Build ulang, klik **Bersihkan Cache Dashboard** supaya
> dashboard membaca data terbaru (hasil baca sheet di-cache 15 menit).
> Ini juga berlaku kalau yang di-build ulang adalah Master Data **Tangerang**.

### 4. Kalau satu wilayah tidak terbaca

Dashboard tidak pernah gagal total gara-gara satu sumber. Kalau spreadsheet
wilayah lain tidak bisa dibuka atau tab `Master Data`-nya belum dibangun,
dashboard tetap tampil dengan data yang ada dan memunculkan **spanduk merah
"⚠ Data belum lengkap"** di bawah baris filter yang menyebut wilayah mana dan
sebabnya. Penyebab yang lazim:

- akun yang membuka dashboard belum punya akses baca ke spreadsheet wilayah itu;
- tab `Master Data` di spreadsheet itu belum pernah dibangun;
- izin script belum diperbarui — lihat catatan di Langkah 5.

---

## Kalau menu tetap tidak muncul

1. **Sudah muat ulang spreadsheet (F5)?** `onOpen()` hanya jalan saat dibuka.
2. **Sudah klik Save di editor?** Perubahan yang belum disimpan tidak berjalan.
3. **Masih ada file lain yang punya `onOpen()`?** Buka tiap file `.gs`, cari kata
   `onOpen`. Harus ketemu **hanya di `Menu.gs`**.
4. **Ada error merah di editor?** Satu error sintaks membuat seluruh project gagal
   dimuat, dan tidak ada menu yang muncul sama sekali.
5. Uji manual: di editor, pilih fungsi `onOpen` pada dropdown di atas, klik
   **Run**. Kalau ada error, pesannya akan tampil di panel bawah.

---

## Kolom Master Data (27)

Susunannya **wajib sama** dengan master wilayah lain supaya bisa dibaca satu
dashboard:

`Kota/Kabupaten · Kelurahan · RW · Nama Kader · Bulan · Tahun · No Urut (asal
form) · Tanggal Pemantauan · Tanggal Mentah (asli) · Nama Pemilik
Rumah/Bangunan · Alamat (Jalan/Blok/No) · RT · Jumlah Container Diperiksa ·
Jumlah Container Positif (+) · Jumlah Container Negatif (-) · Kode Jenis
Container Positif Jentik · Jenis Container Positif (nama) · Bangunan Negatif (-)
Jentik · Tindakan 3M/4M+ (0/1) · Tindakan Larvasidasi (0/1) · Pengelolaan Sampah
(0/1) · Kerja Bakti (K3) (0/1) · Status Foto · Link Foto · Sheet Asal · Baris
Sumber · Catatan Kualitas Data`

Tiga hal yang berubah demi penggabungan wilayah:

1. **`Kota/Kabupaten`** ditambahkan di depan (`Bekasi`), dan di dashboard nomor
   RW selalu dipasangkan dengannya — RW 01 Bekasi dan RW 01 Tangerang adalah dua
   RW berbeda dan tidak boleh dijumlahkan jadi satu.
2. **`Jenis Container Positif (nama)`** — kode container **berbeda arti antar
   wilayah** (`8` = "lain-lain dalam rumah" di Bekasi, tapi "ember/bak mandi" di
   Tangerang). Dashboard menjumlahkan kolom nama ini, bukan angka kodenya.
3. **`Pengelolaan Sampah` dan `Kerja Bakti (K3)`** hanya ada di formulir
   Tangerang, jadi untuk baris Bekasi kolom ini **dibiarkan kosong** — bukan 0 —
   supaya "tidak dikumpulkan" tidak terhitung sebagai "sudah dicek, hasilnya
   tidak". Kartu *Sampah & K3* di dashboard hanya memakai baris yang formulirnya
   memang menanyakan hal itu sebagai penyebut.

Nama kader dan kelurahan disamakan kapitalisasinya (`SITI ROHANI` → `Siti
Rohani`) supaya satu orang tidak terpecah jadi dua kategori dan tampilannya
seragam dengan data wilayah lain.

## Masalah data yang ditangani otomatis

Tab RW asli tidak pernah diubah; semua koreksi dilakukan di memori dan dilaporkan
di kolom `Catatan Kualitas Data`.

- **Foto tidak lagi diambil per sel.** Foto tersimpan sebagai *in-cell image*;
  `getContentUrl()` melempar error untuk gambar unggahan, dan memanggilnya ribuan
  kali menghabiskan batas eksekusi 6 menit — itulah sebabnya versi lama berhenti
  di RW 01 dengan 111 baris. Sekarang keberadaan foto dideteksi dari hasil
  `getValues()` yang sudah dibaca sekali per tab (nol panggilan API tambahan), dan
  kolom `Link Foto` berisi tautan langsung ke sel sumbernya.
- **Blok tanpa baris `JUMLAH`** (RW 16) tidak lagi membocorkan header blok
  berikutnya menjadi baris data.
- **Kolom dipetakan dari header tiap blok**, termasuk label kolom foto yang kosong
  (RW 21, RW 26) dan varian `FOTO-FOTO` (RW 26).
- **Tanggal**: `28 -6-2026` (spasi), `28-6-2026` (bulan 1 digit), `12-06-26`
  (tahun 2 digit), `12-062026` (tanda hubung hilang), `13/07/2026`, dan tahun
  salah ketik (`2038`, `2926`) — semuanya terbaca. Teks aslinya tetap disimpan.

Catatan: ke-30 tab RW ternyata **seragam 13 kolom**; RW 24 identik dengan RW 23
dan RW 25. Yang berbeda antar-tab adalah jumlah dan posisi baris, bukan kolom.

## Perlu diklarifikasi ke kader

`Jumlah Container Positif (+)` banyak bernilai 0 padahal kolom kode kontainer
terisi. Ini bukan kesalahan parser — memang begitu di formulirnya. Kalau kader
sebenarnya mencatat kontainer yang *diperiksa* (bukan yang *positif*), maka
**CI pada dashboard akan under-report** dan perlu dibetulkan di sumbernya sebelum
dipakai untuk pelaporan resmi.
