# Web App Input Kader Jumantik — Kelurahan Cipondoh

Web app Apps Script untuk kader PJB mengisi pemeriksaan jentik langsung dari HP,
dipakai mulai periode **November 2026**. Dua halaman dalam satu project:
halaman kader (masuk dengan nama + PIN) dan halaman admin (akun `@kitabisa.com`).

Rancangan dan alasan di balik keputusannya ada di
[`../pjb-kader-webapp/rancangan.html`](rancangan.html) — versi terbitnya bisa dibuka
di claude.ai sebagai artefak.

## Isi project

| Berkas | Isinya |
| --- | --- |
| `Config.gs` | Konstanta: ID spreadsheet sumber, nama sheet, legenda 20 container, domain admin |
| `Db.gs` | Akses sheet, cache, kunci tulis, aturan periode |
| `Setup.gs` | Menu spreadsheet, penyiapan database, impor data Agustus |
| `Api.gs` | Semua fungsi yang dipanggil dari HP dan halaman admin |
| `Foto.gs` | Unggah foto ke Drive + penjagaan foto ganda |
| `MasterData.gs` | Menyusun tab `Master Data` untuk dashboard |
| `Bersihkan.gs` | Menghapus data percobaan sebelum diserahkan ke kader |
| `Code.gs` | `doGet()` — memilih halaman kader atau admin |
| `Kader.html` | Tampilan kader |
| `Admin.html` | Tampilan admin |
| `appsscript.json` | Manifest: zona waktu, izin, pengaturan web app |

---

## Pemasangan

### Langkah 1 — Buat spreadsheet database

Buat spreadsheet **baru** (kosong), beri nama misalnya
`PJB Cipondoh — Database`. Spreadsheet inilah yang menampung seluruh data
November dan seterusnya. Spreadsheet Agustus tidak diubah sama sekali —
hanya dibaca satu kali saat impor.

### Langkah 2 — Tempel seluruh berkas

Di spreadsheet itu: **Ekstensi › Apps Script**. Hapus isi `Code.gs` bawaan,
lalu buat berkas berikut dan tempel isinya **utuh**:

- 8 berkas **Script** (`+` → Script): `Config`, `Db`, `Setup`, `Api`, `Foto`,
  `MasterData`, `Bersihkan`, `Code` — tanpa menulis `.gs`, Apps Script menambahkannya sendiri.
- 2 berkas **HTML** (`+` → HTML): `Kader`, `Admin` — tanpa menulis `.html`.

> Tempel satu berkas secara utuh. Satu berkas yang terpotong membuat **seluruh**
> project gagal dimuat dan menunya tidak muncul.

Lalu **⚙ Project Settings** → centang *"Show appsscript.json manifest file"* →
kembali ke Editor → timpa isi `appsscript.json` dengan berkas di folder ini.

Simpan (Ctrl/Cmd + S), lalu **muat ulang tab spreadsheet** (F5).

### Langkah 3 — Siapkan dan isi database

Menu **🦟 PJB Cipondoh** akan muncul:

1. **Siapkan database** — membuat sheet `Kader`, `Rumah`, `Periode`,
   `FotoIndex`, `Log`, dan `Entri 2026-11`.
2. **Impor rumah & riwayat Agustus** — membaca `Master Data` spreadsheet Agustus
   (`1vmWrnQe…`), lalu mengisi 25 akun kader, 1.250 rumah, dan riwayat Agustus.
   PIN awal diacak dan langsung terlihat di sheet `Kader`.
3. **Samakan target kader (50 rumah)** — hanya perlu dijalankan kalau database
   sudah pernah dibangun sebelumnya dengan target per RW.
4. **Pasang pemicu terjadwal** — `Master Data` dibangun ulang tiap 15 menit.

> **Target 50 rumah per KADER, bukan per RW.** Kader yang memegang dua RW tetap
> memeriksa 50 rumah, hanya tersebar di dua RW (mis. 40 di satu RW, 10 di RW lain),
> sehingga total kelurahan tetap 25 × 50 = **1.250 rumah**.

Saat pertama dijalankan Google meminta izin: **Advanced › Go to project (unsafe)
› Allow**. Normal untuk script buatan sendiri.

> **Izin Drive wajib disetujui sebelum foto bisa tersimpan.** Foto disimpan ke
> Google Drive, jadi manifest memuat scope `auth/drive`. Kalau script pernah
> diizinkan **sebelum** scope itu ada, izinnya belum lengkap dan unggah foto akan
> gagal. Cara memastikannya: di editor Apps Script, pilih fungsi
> `pjbSamakanTarget` pada dropdown di atas → **Run** → setujui permintaan izin
> yang muncul. Setelah berhasil, folder **Foto PJB Cipondoh** akan muncul di Drive
> begitu ada foto pertama yang diunggah.

### Langkah 4 — Deploy (CUKUP SATU deployment)

Deploy → **New deployment** → ikon ⚙ di kiri atas → **Web app** → isi:

| Isian | Nilai |
| --- | --- |
| Description | `Jumantik Cipondoh` |
| Execute as | **Me** (`b2b@kitabisa.com`) |
| Who has access | **Anyone** |

→ **Deploy** → **Authorize access** → pilih akun → Advanced → Go to project (unsafe) → Allow.

Salin **Web app URL** yang muncul. Itu saja yang dibutuhkan:

- **Kader** → tautan apa adanya
- **Admin** → tautan yang sama **ditambah** `?page=admin` di belakangnya

Contoh:

```
https://script.google.com/macros/s/AKfycb.../exec              ← kader
https://script.google.com/macros/s/AKfycb.../exec?page=admin   ← admin
```

> **Kenapa "Anyone", bukan "Anyone within Kitabisa"?**
> Kader tidak punya akun Google kerja, jadi halaman kader harus bisa dibuka siapa
> saja yang punya tautannya. Itu tetap aman untuk halaman admin: karena pemilik
> script dan para admin sama-sama di domain `kitabisa.com`, `Session.getActiveUser()`
> tetap mengembalikan email pengunjung yang sedang masuk dengan akun kitabisa.com.
> Pengunjung anonim atau dari luar domain mengembalikan string kosong, lalu ditolak
> oleh `pjbAdminBoleh_()`. Jadi `?page=admin` hanya terbuka untuk akun kitabisa.com
> yang sedang masuk di peramban itu.

**Kalau halaman admin menolak padahal sudah pakai akun kitabisa.com:** peramban itu
kemungkinan sedang aktif di profil/akun lain. Halaman penolakannya menyebut akun mana
yang sedang terbaca — buka tautannya di jendela yang sudah masuk akun kerja.

#### Setiap kali kode diperbarui

**Deploy → Manage deployments → pilih deployment yang ada → ikon ✏️ pensil →
Version: New version → Deploy.** Tautannya tetap sama, jadi kader tidak perlu
diberi tautan baru.

Jangan memakai "New deployment" untuk pembaruan — itu membuat deployment baru
dengan tautan baru.

#### Kalau sudah terlanjur punya dua deployment

Di **Manage deployments**, satu deployment yang terarsip bisa dibiarkan saja —
tidak mengganggu. Yang dipakai cukup yang **Active**. Kalau ingin merapikan,
arsipkan yang tidak terpakai lewat ikon ⋮ → **Archive**. Deployment yang terarsip
tautannya berhenti bekerja, jadi pastikan yang diarsipkan bukan yang sedang
dibagikan ke kader.

### Langkah 5 — Bagikan ke kader

Kirim Web app URL (tanpa `?page=admin`) lewat WhatsApp. Di HP: buka tautannya →
menu peramban → **Tambahkan ke layar utama**. Setelah itu terlihat dan terbuka
seperti aplikasi biasa.

### Langkah 6 — Sambungkan ke dashboard

Di project Apps Script dashboard (`pjb-apps-script/DashboardData.gs`), tambahkan
satu baris pada `DD_EXTRA_SOURCES` dengan ID spreadsheet database ini:

```js
var DD_EXTRA_SOURCES = [
  { id: '1nJVy-m1L1Iw5DrtAIVDK_k3yWGg5SE8mtIpr86pqFmk', label: 'Tangerang' },
  { id: '<ID spreadsheet database ini>',                 label: 'Tangerang (web app)' }
];
```

---

## Cara kerja

### Masuk

Kader memilih namanya dari daftar lalu memasukkan PIN 4 angka dan menekan
**Masuk**. Tombol itu baru hidup setelah empat angka terisi; tidak ada lagi
masuk otomatis begitu angka terakhir ditekan, yang dulu terasa seperti halaman
"menjeda sendiri". HP diingat lewat penyimpanan lokal, jadi PIN hanya ditanya
sekali.

Tombol **Lupa** bertingkat: sekali tekan memberi dua angka terakhir, tekan lagi
memperlihatkan PIN penuh.

> **Yang perlu disadari:** karena PIN bisa dimunculkan sendiri, PIN ini berfungsi
> sebagai pencegah salah akun, bukan kunci. Siapa pun yang punya tautannya bisa
> melihat PIN kader mana pun. Penyeimbangnya: setiap pemunculan PIN penuh dicatat
> di sheet `Log` dan jumlahnya terlihat di kolom **PIN dilihat** halaman admin;
> dan kewenangan mengubah data ada di halaman admin, yang mengenali pengunjung
> lewat akun Google-nya dan hanya menerima domain `kitabisa.com`.

### Urutan isian per rumah

1. Rumah bisa diperiksa? Kalau tidak — pilih alasan, selesai. Tidak dihitung
   sebagai bangunan diperiksa, tapi tetap tercatat dan terlihat admin.
2. Berapa container diperiksa (tombol − dan +).
3. Container apa saja — 20 jenis sesuai legenda formulir. Jenis yang sama boleh
   dipilih dua kali; penghitung "2 dari 2" memastikan jumlahnya cocok.
   Memilih **Lain-lain** memunculkan isian teks bebas.
4. Ada jentiknya? Kalau ada, yang muncul **hanya container yang tadi dipilih**.
   Jumlah container positif dihitung dari sana — kader tidak pernah mengetik angka.
5. 4M+, larvasidasi, pengelolaan sampah, kerja bakti — Ya / Tidak.
6. Foto: **ambil langsung dari kamera** atau **pilih dari galeri**. Setelah
   terunggah, foto dan nama berkasnya tampil supaya kader bisa memastikan
   tidak salah ambil.

Pada rumah yang **sudah diisi**, kartu fotonya menampilkan **dua gambar kecil
bersebelahan — "Bulan ini" dan periode tercatat sebelumnya** — supaya kader bisa
memastikan dalam sekali lihat: ini foto rumah yang benar, dan bukan foto yang
sama dengan bulan lalu. Di bawahnya ada tombol **🔍 Lihat foto** yang membuka
berkas aslinya di Drive pada tab baru untuk ukuran penuh; tiap gambar kecilnya
juga bisa ditekan untuk membuka fotonya sendiri.

Tautan **Lihat foto** sengaja dibuat berupa tautan, bukan tombol biasa, supaya
tetap bisa ditekan walau formulirnya masih terkunci (belum ditekan **Ubah**) atau
bulannya sudah dikunci. Lapisan peredup pada kartu yang terkunci diberi
`pointer-events:none` — tugasnya memang hanya meredupkan, sedangkan penguncian
isiannya dikerjakan atribut `disabled`. Tanpa itu lapisannya ikut menelan klik
ke tautan foto, yang terlihat hidup tapi tidak bereaksi saat ditekan. Tombol **Ganti foto** di sebelahnya tetap mengikuti
aturan kunci seperti isian lain.

### Dari mana gambar kecilnya datang

Foto di Drive dibagikan terbatas ke domain `kitabisa.com`, sedangkan HP kader
memakai akun pribadi — jadi berkasnya **tidak bisa** dipasang langsung sebagai
`<img>` di halaman; yang muncul akan kotak kosong. Yang mengambilkan gambarnya
adalah script (`apiPratinjauFoto`), yang berjalan sebagai pemilik spreadsheet.

Yang dikirim adalah **thumbnail bawaan Drive** (±220 piksel, belasan KB), bukan
foto penuhnya yang 150–350 KB. Tiga penjagaan supaya ini tidak membebani:

- diambil **setelah** formulir tampil, jadi kader tidak pernah menunggu jaringan
  hanya untuk membuka rumah;
- hasilnya **disimpan di cache 6 jam** per berkas — membuka rumah yang sama
  untuk kedua kalinya tidak menanyai Drive lagi;
- hanya dipanggil untuk rumah yang **sudah ada fotonya**.

"Bulan sebelumnya" berarti **periode yang tercatat** sebelum periode ini, bukan
bulan kalender. September dan Oktober belum dimasukkan, jadi pembanding November
yang benar adalah Agustus — bukan Oktober yang memang kosong.

Kalau thumbnail-nya belum jadi (berkas baru diunggah beberapa detik lalu) atau
tautannya bukan berkas Drive (sebagian data impor lama), kotaknya berisi
keterangan **"Gambar kecilnya belum siap. Tekan untuk membuka fotonya."** —
tetap bisa ditekan, tidak pernah ikon gambar rusak.

> **Batasnya:** thumbnail ±220 piksel cukup untuk mengenali rumah, **tidak cukup**
> untuk memeriksa jentiknya. Untuk itu pakai **Lihat foto**.

Tombol **Simpan** tidak pernah dimatikan selama periodenya terbuka. Kalau masih
ada yang kurang, tombolnya berwarna kuning dan menyebutkan jumlahnya; menekannya
akan menampilkan apa saja yang belum lengkap lalu membawa layar ke bagian itu.
Tombol yang mati tidak memberi reaksi apa pun saat disentuh di HP, dan itu mudah
disalahpahami sebagai aplikasi rusak.

Selama foto diproses, **seluruh formulir dikunci** dan tombol kamera/galeri
diganti indikator berjalan ("Menyiapkan foto…" lalu "Mengirim foto ke server…"),
sementara tombol Simpan berubah jadi "Menunggu foto selesai…". Begitu berhasil,
muncul penegasan di dua tempat: tanda hijau **✓ Foto sudah tersimpan** pada
kartu fotonya, dan pesan "Foto berhasil tersimpan." di atas formulir.

Jalur foto punya jalan mundur di tiap tahap: HP yang tidak punya
`File.arrayBuffer` memakai `FileReader`, dan foto bertipe gambar yang tidak bisa
digambar peramban (mis. HEIC dari iPhone di sebagian Android) dikirim apa adanya
selama ukurannya di bawah 6 MB. Berkas yang jelas bukan gambar ditolak dengan
pesan yang jelas. Apa pun yang gagal, kader selalu mendapat pesan — tidak pernah
berhenti diam.

Entri yang sudah tersimpan terkunci; harus menekan **✎ Ubah** dulu sebelum bisa
diperbaiki.

### Memilih bulan

Dropdown bulan di beranda. Bulan yang sudah terkunci diberi label dan hanya bisa
dilihat.

**Aturan kunci:** satu periode bisa diubah selama bulannya berjalan dan sepanjang
bulan berikutnya, lalu terkunci otomatis pada tanggal 1 dua bulan setelahnya.

| Periode | Bisa diubah sampai | Status saat November 2026 |
| --- | --- | --- |
| Agustus 2026 | 30 September 2026 | Terkunci |
| September 2026 | 31 Oktober 2026 | Terkunci |
| Oktober 2026 | 30 November 2026 | **Masih bisa diperbaiki** |
| November 2026 | 31 Desember 2026 | Periode berjalan |

Admin bisa membuka kunci periode mana pun; tercatat di `Log`.

### Mencegah foto dipakai ulang

Nama berkas saja mudah dilewati — tinggal diganti namanya. Yang dibandingkan di
sini adalah **isi** berkasnya, dua lapis:

- **Sidik** — SHA-256 bytes foto asli, dihitung di HP sebelum dikecilkan.
  Mengganti nama berkas tidak mengubahnya.
- **Sidik Kirim** — SHA-256 gambar yang diterima server, dihitung ulang di server.
  Karena pengecilan di HP memakai pengaturan yang sama, foto lama yang dipakai
  ulang dari HP yang sama menghasilkan bytes yang sama persis — jadi tetap
  tertangkap walau sidik dari HP dipalsukan.

Kalau bentrok, unggahan ditolak dan disebutkan foto itu sudah dipakai untuk rumah
mana. Mengganti foto rumah itu sendiri tetap boleh.

Waktu pengambilan foto (EXIF `DateTimeOriginal`) ikut disimpan. Foto yang waktunya
di luar periode, atau yang tidak punya data waktu, muncul di tab **Foto bermasalah**
sebagai bahan pemeriksaan — bukan penolakan otomatis, karena sebagian HP memang
menghapus EXIF.

> Batas jujurnya: cara ini menangkap pemakaian ulang berkas yang sama. Dua
> jepretan berbeda dari objek yang sama tidak bisa dibedakan sistem.

### Halaman admin

- **Progres** — kotak cari (nama kader atau RW), ringkasan per periode, dan tabel per kader (terisi, ada jentik,
  tidak bisa diperiksa, terakhir mengisi). Setiap baris bisa diklik atau ditekan
  tombol **Detail ›**.
- **Detail kader** — seluruh rumah kader itu beserta isian lengkapnya, dengan
  pilihan bulan sendiri. Koreksi data dilakukan langsung di spreadsheet.
- **Kader & PIN** — kotak cari (nama kader atau RW), PIN terlihat (termasuk
  kalau kader menggantinya sendiri), atur ulang PIN, aktif/nonaktif.
- **Foto bermasalah** — entri tanpa foto, foto tanpa EXIF, foto di luar periode.
- **Periode** — kunci/buka kunci, buka periode berikutnya, bangun ulang `Master Data`.

### Membuka bulan baru untuk kader

Halaman admin → tab **Periode** → **+ Buka periode berikutnya**. Bulannya
dihitung sendiri dari periode terakhir yang ada (mis. `2026-11` → `2026-12`),
jadi tidak ada yang perlu diketik dan tidak bisa salah ketik.

Yang terjadi: satu baris ditambahkan ke sheet `Periode` berstatus `otomatis`,
dan sheet `Entri <periode>` dibuat kosong. Tidak ada sheet lain yang disentuh —
ada ujinya, termasuk bahwa isian kader bulan berjalan tidak ikut berubah.
Ditekan dua kali pun tidak membuat baris kembar.

Begitu dibuka, bulan itu langsung jadi bulan yang terpilih lebih dulu saat
kader membuka aplikasinya. Bulan sebelumnya **tidak** ikut terkunci: aturan
umurnya tetap berlaku, yaitu terkunci sendiri pada tanggal 1 dua bulan setelah
periode itu. Jadi membuka Desember pada awal Desember tidak memutus kader yang
masih merapikan November.

---

## Menghapus data percobaan sebelum diserahkan ke kader

Menu **🦟 PJB Cipondoh → ⚠ Hapus data percobaan**. Ditanya dulu periodenya,
lalu ditampilkan angka apa saja yang akan dihapus sebelum meminta konfirmasi.

Menghapus baris langsung di spreadsheet **tidak cukup**, karena ada tiga jejak
yang tidak terlihat dari sana:

1. **Cache 6 jam.** Hasil baca disimpan di `CacheService` dengan kunci bernomor
   versi, dan nomor itu hanya naik kalau datanya diubah lewat aplikasi.
   Menghapus baris manual tidak menaikkannya, jadi aplikasi masih menampilkan
   data lama sampai 6 jam.
2. **ID folder Drive.** ID folder foto per RW per periode disimpan di
   `ScriptProperties` supaya unggahan tidak lambat. Kalau foldernya dibuang
   lewat Drive, ID-nya masih tersimpan dan foto berikutnya masuk ke folder yang
   ada di Sampah — hilang diam-diam.
3. **Rumah baru.** Rumah yang ditambahkan saat mencoba akan ikut muncul di
   daftar kader bulan-bulan berikutnya.

Yang dikerjakan menu itu, berurutan:

| # | Tindakan |
| --- | --- |
| 1 | Kosongkan sheet `Entri <periode>` (header tetap) |
| 2 | Hapus baris `FotoIndex` pada periode itu |
| 3 | Pindahkan folder foto periode itu ke **Sampah** Drive (bukan hapus permanen — masih bisa dibatalkan 30 hari) |
| 4 | Lupakan ID folder di `ScriptProperties` |
| 5 | Hapus rumah yang ditambahkan saat mencoba — dikenali dari kolom `ID Asal` yang kosong, karena rumah hasil impor Agustus selalu membawa ID asalnya |
| 6 | Acak ulang PIN semua kader dan nolkan hitungan `PIN dilihat` |
| 7 | Naikkan nomor versi cache, lalu bangun ulang `Master Data` |

**Yang TIDAK dihapus:** daftar rumah hasil impor Agustus, data kader, riwayat
periode lain, dan sheet `Log` — isinya kecil dan justru jadi bukti bahwa
pembersihan sudah dijalankan.

Setelah selesai muncul ringkasan beserta **daftar PIN baru semua kader** —
simpan atau cetak untuk koordinator.

> **Saat mencoba, pakai jendela penyamaran (incognito) di HP penguji.** Sesi,
> draf, dan antrean kiriman disimpan di `localStorage`. Kalau ada entri yang
> belum terkirim, entri itu ditahan di HP dan dikirim otomatis begitu sinyal
> kembali — bisa berhari-hari kemudian, setelah semuanya dibersihkan. Jendela
> penyamaran membuang semuanya begitu tab ditutup.

---

## Supaya tidak kena timeout Apps Script

Beban nyata kecil: 25 kader × 50 rumah = 1.250 simpanan sebulan. Walau menumpuk
di tiga hari terakhir, itu sekitar satu simpanan tiap dua menit — jauh di bawah
batas 30 eksekusi bersamaan. Yang membuat web app Apps Script kena timeout
biasanya bukan jumlah pengguna, tapi lamanya tiap panggilan. Sembilan aturan yang
dipegang kode ini:

1. **Satu aksi = satu panggilan pendek.** Buka daftar 1 panggilan, simpan 1,
   foto 1. Tidak ada panggilan beruntun yang saling menunggu.
2. **Tidak pernah membaca seluruh sheet tiap panggilan.** Hasil baca disimpan di
   `CacheService` dengan kunci bernomor versi; versinya naik hanya saat datanya
   berubah, jadi cache lama otomatis tidak terpakai tanpa perlu dihapus.
3. **Entri dipecah per periode** (`Entri 2026-11`), jadi satu sheet tidak pernah
   melebihi ~1.300 baris betapapun lamanya program berjalan.
4. **Menulis hanya menambah atau menimpa satu baris.** Pencarian barisnya hanya
   membaca kolom ID, bukan seluruh sheet.
5. **Sheet yang ditulis bebas rumus.** Tanpa `ARRAYFORMULA`, `IMPORTRANGE`,
   `NOW()` — rumus volatil menghitung ulang seluruh sheet tiap satu baris masuk.
6. **`LockService` hanya membungkus penulisan barisnya**, bukan unggah foto.
7. **Simpanan idempoten.** ID entri = ID rumah + periode, jadi pengiriman ulang
   setelah timeout menimpa baris yang sama alih-alih menggandakannya.
8. **Antrean di HP + coba lagi bertahap** (2, 4, 8 detik). Gagal sementara tidak
   terlihat kader dan isiannya tidak hilang.
9. **`Master Data` dibangun pemicu terjadwal**, bukan saat kader menekan Simpan.
   Halaman admin pun membaca hasil olahan, bukan sheet yang sedang ditulis kader.

Foto dikecilkan jadi maksimal 1280 piksel (±200 KB) di HP sebelum dikirim, dan
disimpan sebagai berkas Drive biasa — **bukan** gambar dalam sel, yang tidak bisa
dibaca balik oleh script.

---

## Susunan sheet

| Sheet | Isinya |
| --- | --- |
| `Kader` | ID, Nama, RW (bisa lebih dari satu), PIN, Target, Aktif, PIN Diubah, PIN Dilihat |
| `Rumah` | ID Rumah, RW, Kader ID, Nama Pemilik, Alamat, RT, Aktif, Dibuat, ID Asal |
| `Entri 2026-11` | Satu baris per rumah per periode, termasuk jenis container, foto, versi |
| `Periode` | Periode, Label, Status (`otomatis`/`buka`/`kunci`) |
| `FotoIndex` | Sidik, Sidik Kirim, ID Entri, ID Rumah, Periode, Nama Berkas, Waktu EXIF |
| `Log` | Waktu, Aktor, Aksi, Detail |
| `Master Data` | 30 kolom — 27 kolom yang sama dengan master wilayah lain, plus jenis container diperiksa, bisa diperiksa, dan alasannya |

---

## Pengujian

Ada di folder `uji/`, dijalankan di luar Google dengan tiruan layanan Apps
Script yang memuat berkas `.gs` yang sebenarnya:

```
node uji/uji-ubah-nama.js
```

- `uji/sandbox.js` — tiruan `SpreadsheetApp`, `PropertiesService`,
  `CacheService`, `LockService`, `Utilities`, `Session`, dan `DriveApp`.
  Tiruan sheet-nya ikut menirukan kebiasaan Sheets mengubah teks berbentuk
  tanggal menjadi tanggal, supaya bug seperti periode `2026-11` ketahuan di
  sini, bukan di lapangan.
- `uji/uji-ubah-nama.js` — 19 uji penggantian nama kader: pembatalan cache,
  pembangunan ulang `Master Data`, penolakan nama kembar dan nama kosong, serta
  data yang harus tetap utuh.
- `uji/uji-impor-bulan.js` — 79 uji impor bulan lain: pencocokan bertingkat,
  rumah tak dikenal yang harus dilewati (bukan dibuat), baris bertanda bulan
  lain, rumah kembar dalam satu file, pembatalan, sumber tanpa kolom `ID`,
  usulan nama untuk salah ketik, penulisan borongan (bukan baris demi baris),
  impor ulang yang memperbarui tanpa menggandakan, daftar `Belum Masuk`,
  perjalanan bolak-balik isi-tangan lalu impor kembali, perapian tanggal
  mentah, dan sheet lain yang tidak boleh berubah.
- `uji/uji-aman.js` — 51 uji keamanan data. Database diisi lebih dulu seperti
  keadaan sungguhan (entri + foto + rumah tambahan), lalu seluruh isi sheet
  dipotret sebelum dan sesudah tiap menu pemeliharaan dijalankan. Yang diuji
  bukan "fungsinya jalan", melainkan sebaliknya: **tidak ada yang berubah**.

### Menu mana yang aman dijalankan pada database yang sudah terisi

| Menu | Aman? | Catatan |
|---|---|---|
| `1. Siapkan database` | ✅ | Hanya membuat sheet yang **belum ada**; yang sudah ada tidak disentuh |
| `2. Impor rumah & riwayat Agustus` | ❌ **MERUSAK** | Menulis ulang `Kader` dan `Rumah` dari nol |
| `3. Samakan target kader` | ✅ | Hanya kolom Target |
| `Bangun Master Data` | ✅ | `Master Data` itu hasil olahan; sumbernya tidak disentuh |
| `Pasang pemicu terjadwal` | ✅ | Hanya pemicu, bukan data |
| `Ubah nama kader` | ✅ | Hanya kolom Nama pada satu baris |
| `Perbaiki periode & sheet entri` | ✅ | Pada database yang sudah sehat: isinya tidak berubah, hanya urutan baris `Periode` yang dirapikan |
| `Impor bulan lain` | ✅ | Hanya menulis sheet `Entri <periode>` baru + satu baris `Periode`; melapor dulu sebelum menulis |
| `Cek yang belum masuk` | ✅ | Hanya membaca; menulis sheet `Belum Masuk` saja |
| `Impor dari sheet "Belum Masuk"` | ✅ | Hanya menulis sheet `Entri <periode>`; melapor dulu sebelum menulis |
| `⚠ Hapus data percobaan` | ❌ **MERUSAK** | Memang tugasnya menghapus |

Dua yang merusak itu bukan dugaan — `uji-aman.js` membuktikannya: setelah
`2. Impor` dijalankan pada database terisi, rumah yang ditambahkan kader lewat
tombol **Rumah baru** hilang dari sheet `Rumah`, isiannya ikut lenyap dari
`Master Data`, dan **seluruh PIN berubah**.

> **Catatan:** rangkaian uji yang lebih besar (logika server lengkap dan uji
> ujung-ke-ujung Chromium untuk `Kader.html`/`Admin.html`) pernah ada tapi
> disimpan di folder sementara dan ikut terhapus saat folder itu dibersihkan.
> Yang ada di `uji/` sekarang sengaja ditaruh di dalam repo supaya tidak hilang
> lagi; sisanya perlu dibangun ulang.

---

## Memasukkan bulan lain (September, Oktober, …)

Tiap bulan datang dalam **spreadsheet terpisah**. Dua langkah:

**1. Bangun `Master Data` di spreadsheet bulan itu.** Tempel `Menu.gs` dan
`MasterData.gs` dari folder `pjb-apps-script-tangerang/` ke Apps Script
spreadsheet tersebut, lalu jalankan **🦟 Jumantik Tangerang → 1. Build / Update
Master Data**. Langkah ini juga yang merekonsiliasi tanggalnya: formulir
Cipondoh ditulis **bulan-hari-tahun** (`09-06-2026` = 6 September), dan
koreksinya berpatokan pada header `BULAN / TAHUN` tiap blok.

**2. Impor ke database.** Di spreadsheet database, menu **🦟 PJB Cipondoh →
Impor bulan lain (September/Oktober)**. Ditanya periodenya (`2026-09`) lalu
tautan spreadsheet sumbernya, kemudian ditampilkan **laporan dulu** — berapa
cocok, berapa dilewati, dan kenapa — sebelum meminta izin menulis.

### Agustus yang jadi acuan

Nomor urut pada formulir **tidak** dipakai sebagai penghubung; nomor itu bisa
bergeser antar bulan. Yang menyatukan adalah rumah yang sudah terdaftar sejak
impor Agustus, dicari bertingkat:

1. kolom `ID` sumber dicocokkan dengan `ID Asal` di sheet `Rumah`
   (mis. `Hasbiallah RW 01-1`) — ini yang paling kuat, dan masih menolong
   walau nama pemiliknya salah ketik di bulan itu;
2. kalau gagal: RW + nama pemilik, tanpa mempedulikan huruf besar/kecil
   maupun spasi ganda;
3. kalau masih gagal: **dilaporkan, tidak dikarang menjadi rumah baru** —
   lengkap dengan usulan nama termirip di RW itu ("mungkin maksudnya: …"),
   supaya salah ketik gampang ditemukan. Usulan itu **hanya dicetak**, tidak
   pernah dipakai mencocokkan sendiri: menebak nama orang terlalu mahal kalau
   salah.

> **Kolom `ID` tidak selalu ada.** Pembangun Master Data versi sekarang tidak
> lagi menulisnya, sedangkan sheet `Rumah` menyimpan `ID Asal` dari versi lama.
> Kalau sumbernya tidak punya kolom itu, impornya tetap jalan lewat RW + nama,
> dan laporannya mengatakan bahwa penolong untuk nama salah ketik sedang tidak
> tersedia. Tidak ada yang perlu diubah di kode.

**Kader diambil dari data rumah**, bukan dari kolom `Nama Kader` di file bulan
itu. Kalau namanya ditulis berbeda di sana, entrinya tetap jatuh ke orang yang
benar — dan perbedaannya ikut dilaporkan sebagai bahan periksa.

Periode yang diimpor otomatis ditandai **`kunci`**: itu data sejarah, kader
tidak boleh mengubahnya dari HP.

Yang ditulis hanya sheet `Entri <periode>` dan satu baris di `Periode`. Sheet
`Rumah`, `Kader`, `FotoIndex`, dan entri bulan lain tidak disentuh — ada
ujinya. Dijalankan dua kali pun tidak menggandakan, karena kuncinya tetap
`ID Rumah + periode`: baris yang sama diperbarui, baris lama yang tidak ada di
sumber baru tetap tinggal.

### Melihat yang belum masuk

Laporan impor hanya memuat 15 baris pertama di kotak dialog — sisanya cuma jadi
angka, dan angka tidak bisa ditindaklanjuti. Karena itu daftarnya ditulis ke
sheet **`Belum Masuk`**, yang memuat dua macam baris, dibedakan kolom **Sebab**:

| Sebab | Artinya | Kolom yang terisi |
|---|---|---|
| `Belum ada entri untuk periode ini` | rumah terdaftar, tapi tidak ada entrinya di bulan itu | ID Rumah, RW, Kader, Pemilik, Alamat, RT |
| selainnya (mis. "tidak ada rumah dengan nama ini…") | baris sumber yang tidak bisa dicocokkan saat impor | RW, Nama di Sumber, Usulan |

Yang pertama menjawab **"mana yang kurang"**, yang kedua menjawab **"kenapa"** —
dan keduanya saling melengkapi, karena satu rumah yang kurang biasanya berasal
dari satu baris sumber yang namanya berbeda.

Impor mengisi baris jenis kedua dengan sendirinya. Untuk jenis pertama, jalankan
menu **🦟 PJB Cipondoh → Cek yang belum masuk**; periodenya boleh dikosongkan
untuk memeriksa semua bulan sekaligus. Keduanya ditulis sekali jalan dan
dijalankan ulang tidak menggandakan daftarnya.

Sheet ini tinggal disaring per `RW` atau per `Bulan` untuk membagi pekerjaan.

### Susunannya sama dengan Master Data — dan itu disengaja

Kolom **A sampai AD** sheet `Belum Masuk` persis sama dengan `Master Data`
(kolom A–AA bahkan sejajar dengan tab `Master Data` di spreadsheet sumber), dan
ketiga kolom keterangan ditaruh **paling belakang** supaya kesejajaran itu tidak
rusak. Jadi satu baris bisa disalin-tempel dari file bulan itu apa adanya, tanpa
menggeser kolom.

Baris "belum ada entri" sudah terisi identitasnya — kota, kelurahan, RW, nama
kader, bulan, tahun, nama pemilik, alamat, RT — dan kolom **No Urut** diisi
**ID rumahnya** (`R0123`). Isian pemeriksaannya sengaja dikosongkan: itu yang
Anda isi.

### Memasukkan kembali yang sudah diisi

Menu **🦟 PJB Cipondoh → Impor dari sheet "Belum Masuk"**. Dibaca dengan
pembaca yang sama persis seperti impor dari spreadsheet bulan — itulah gunanya
header disamakan, jadi tidak ada pemetaan kolom kedua yang harus ikut dijaga.

- Hanya baris yang **benar-benar diisi** yang diambil; selama kolom
  `Jumlah Container Diperiksa` masih kosong, barisnya dilewati tanpa bunyi.
- Pencocokannya mendahulukan **ID rumah di kolom No Urut**, jadi nama boleh
  ditulis ulang seperti apa pun tanpa membuat barisnya tersesat.
- Laporan ditampilkan dulu, menulis baru setelah dikonfirmasi.

Setelah itu jalankan **Cek yang belum masuk** lagi untuk memperbarui daftarnya,
lalu **Bangun Master Data** supaya dashboard ikut terbarui.

> **Jangan menyalin baris langsung ke tab `Master Data`.** Tab itu hasil olahan
> dan dibangun ulang dari sheet `Entri` tiap 15 menit, jadi salinan tangan di
> sana akan hilang beberapa menit kemudian. Satu-satunya jalan masuk adalah
> menu di atas.

### Tanggal yang disalin tangan

Baris yang disalin dari formulir sering membawa bentuk mentahnya, mis.
`10-29-2026` (bulan-hari-tahun, kebiasaan formulir Cipondoh) atau `29-10-2026`.
Dibiarkan apa adanya, tanggal itu lolos ke `Master Data` dan dashboard tidak
bisa membacanya — grafik hariannya diam-diam kehilangan baris tersebut.

Impor merapikannya menjadi `yyyy-MM-dd`, dan yang menentukan mana hari mana
bulan adalah **periode barisnya**, bukan tebakan: angka yang cocok dengan bulan
periode itulah bulannya. Yang benar-benar tidak terbaca jatuh ke tanggal 1
periode itu, bukan dikarang ke bulan lain.

### Kenapa ditulis sekali jalan

Versi pertama menulis baris demi baris lewat `dbUpsert_`. Tiap baris mengambil
kunci, membaca ulang kolom ID, menulis satu baris, lalu menaikkan versi cache —
untuk 1.250 baris itu ribuan panggilan ke layanan Spreadsheet, dan hasilnya
selalu:

```
Exception: Service Spreadsheets timed out while accessing document with id …
```

Sekarang seluruh isi sheet disusun di memori dulu lalu ditulis dalam **satu**
`setValues`. Ada ujinya: 9 baris masuk dengan **1 kali** penulisan, bukan 9.

Karena alasan yang sama, impor **tidak lagi membangun `Master Data`** sendiri.
Menumpuk dua pekerjaan berat dalam satu eksekusi persis yang membuat impor
pertama kehabisan waktu. Pemicu terjadwal membangunnya tiap 15 menit, atau
jalankan menu **Bangun Master Data** kalau ingin segera.

> **Foto bulan impor:** di file sumber, kolom foto berisi tautan ke **sel
> spreadsheet asalnya**, bukan berkas Drive. Jadi tautannya disimpan apa adanya
> dan tercatat "Ada foto", tapi gambar kecilnya tidak bisa ditampilkan di web
> app seperti foto yang diunggah kader langsung.

---

## Mengubah nama kader

Pakai menu **🦟 PJB Cipondoh → Ubah nama kader**. Ditanya nama (atau ID) yang
sekarang, lalu nama barunya, dan ditampilkan konfirmasi sebelum apa pun berubah.

**Jangan mengetik di tab `Master Data`.** Tab itu bukan sumber data — isinya
dibangun ulang dari sheet `Kader` **setiap 15 menit** oleh pemicu terjadwal,
jadi ketikan apa pun di sana akan tertimpa beberapa menit kemudian.

Nama kader hanya tersimpan di satu tempat yang berarti: kolom **Nama** di sheet
`Kader`. Sheet `Rumah` dan `Entri` menyebut kadernya lewat **`Kader ID`**, jadi
mengganti nama tidak pernah memutus hubungan data — PIN, rumah, entri, dan foto
semuanya ikut dengan sendirinya.

Mengetik langsung di sheet `Kader` sebenarnya juga sah, tapi ada satu jebakan:
daftar kader disimpan di cache **6 jam**, dan ketikan manual tidak menaikkan
versi cache-nya. Akibatnya HP kader dan halaman admin masih memperlihatkan nama
lama sampai cache itu kedaluwarsa. Menu di atas menaikkan versi cache dan
membangun ulang `Master Data` sekaligus, jadi perubahannya langsung terlihat.

Dua hal yang ditolak menu ini: nama kosong, dan nama yang sudah dipakai kader
lain — kader masuk dengan **memilih namanya** dari daftar, jadi dua nama kembar
membuat mereka tidak bisa membedakan akunnya sendiri.

> **Jangan menjalankan ulang "2. Impor rumah & riwayat Agustus" hanya untuk
> menerapkan penggantian nama.** Menu itu menulis ulang sheet `Kader` dan
> `Rumah` dari nol: ID rumah dibuat ulang dan **seluruh PIN diacak ulang**.

Spreadsheet sumber Agustus (`1vmWrnQe…`) berdiri sendiri — tab `Master Data` di
sana berisi nilai tetap, bukan rumus, jadi suntingan di sana memang menetap,
tapi tidak berpengaruh apa pun pada web app kecuali impor dijalankan ulang.
Ubah di sana hanya supaya arsipnya konsisten.

---

## Periode yang berubah jadi tanggal

Google Sheets diam-diam mengubah teks yang **terlihat seperti** tanggal menjadi
tanggal sungguhan. `2026-11` jadi `1 November 2026`, dan begitu dibaca kembali
ia berubah menjadi `2026-10-31T17:00:00.000Z` — WIB +7 melemparkannya ke bulan
sebelumnya. Akibatnya entri kader tersimpan di sheet bernama
`Entri 2026-10-31T17:00:00.000Z`, sheet `Periode` terisi baris kembar, dan di
halaman admin data itu seolah hilang.

Penjagaannya dua lapis, sengaja tidak satu:

1. **Pencegahan** — kolom yang rawan (Periode, Label, PIN, RT, ID Asal, Tanggal,
   sidik foto) diberi format teks `@` sejak sheetnya dibuat, jadi Sheets tidak
   lagi menafsirkannya.
2. **Penyembuhan** — `pjbPeriodeTeks_()` mengembalikan bentuk apa pun (Date,
   ISO yang tergeser zona waktu, `November 2026`) ke `yyyy-MM` memakai zona
   `Asia/Jakarta`. Jadi walau suatu sel terlanjur berubah lagi, sistem tetap
   membacanya benar.

Untuk data yang **sudah terlanjur rusak**, jalankan menu
**🦟 PJB Cipondoh → Perbaiki periode & sheet entri**. Fungsi itu memasang
format teks, merapikan sheet `Periode` (baris kembar dibuang), memindahkan baris
dari sheet `Entri <tanggal>` ke `Entri yyyy-MM` yang benar sambil membetulkan
kolom ID Entri dan Periode, membuang sheet sisanya, menormalkan `FotoIndex`,
lalu membangun ulang `Master Data`. Aman dijalankan berulang kali.

---

## Yang belum dikerjakan

- Data September dan Oktober 2026 belum dimasukkan — menunggu perapian, sesuai
  rencana. Begitu masuk, keduanya langsung muncul di dropdown bulan kader.
- Ekspor ke format formulir resmi per RW (untuk dicetak) belum dibuat.
