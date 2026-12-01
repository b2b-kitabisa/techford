/**
 * ImporBulan.gs — memasukkan Master Data bulan lain (September, Oktober, …)
 * ke database web app, dengan Agustus sebagai acuan.
 *
 * Tiap bulan datang dalam SPREADSHEET TERPISAH. Yang menyatukannya bukan nomor
 * urut pada formulir — nomor itu bisa bergeser antar bulan — melainkan rumah
 * yang sudah terdaftar sejak impor Agustus. Jadi satu baris bulan baru harus
 * MENEMUKAN rumahnya dulu; kalau tidak ketemu, baris itu dilaporkan, bukan
 * dikarang menjadi rumah baru.
 *
 * Kader pun diambil dari data rumah, bukan dari nama kader di file bulan itu.
 * Kalau nama kader ditulis berbeda di file September, entrinya tetap jatuh ke
 * orang yang benar.
 *
 * Fungsi ini TIDAK PERNAH menyentuh sheet Rumah, Kader, FotoIndex, maupun
 * entri periode lain. Yang ditulis hanya sheet "Entri <periode>" dan satu
 * baris di sheet Periode.
 */

/** Kolom Master Data sumber yang dipakai. Nama header dicari apa adanya. */
var IB_KOL = {
  rw: 'RW',
  kader: 'Nama Kader',
  bulan: 'Bulan',
  tahun: 'Tahun',
  urut: 'No Urut (asal form)',
  tanggal: 'Tanggal Pemantauan',
  nama: 'Nama Pemilik Rumah/Bangunan',
  alamat: 'Alamat (Jalan/Blok/No)',
  idAsal: 'ID',
  rt: 'RT',
  cDiperiksa: 'Jumlah Container Diperiksa',
  cPositif: 'Jumlah Container Positif (+)',
  jenisPositif: 'Jenis Container Positif (nama)',
  m4: 'Tindakan 3M/4M+ (0/1)',
  larva: 'Tindakan Larvasidasi (0/1)',
  sampah: 'Pengelolaan Sampah (0/1)',
  k3: 'Kerja Bakti (K3) (0/1)',
  statusFoto: 'Status Foto',
  linkFoto: 'Link Foto'
};

function pjbImporBulanLain() {
  var ui = SpreadsheetApp.getUi();

  var tPeriode = ui.prompt('Impor bulan lain — 1 dari 2',
    'Periode yang akan diimpor, ditulis seperti 2026-09:', ui.ButtonSet.OK_CANCEL);
  if (tPeriode.getSelectedButton() !== ui.Button.OK) return;
  var periode = pjbPeriodeTeks_(pjbTeks_(tPeriode.getResponseText()).trim());
  if (!/^\d{4}-\d{2}$/.test(periode)) {
    ui.alert('Periode harus ditulis seperti 2026-09. Tidak ada yang diimpor.');
    return;
  }

  var tSumber = ui.prompt('Impor bulan lain — 2 dari 2',
    'Tempel TAUTAN atau ID spreadsheet sumber bulan ' + pjbLabelPeriode_(periode) + ':',
    ui.ButtonSet.OK_CANCEL);
  if (tSumber.getSelectedButton() !== ui.Button.OK) return;
  var idSumber = pjbIdSpreadsheet_(pjbTeks_(tSumber.getResponseText()));
  if (!idSumber) { ui.alert('Tautan/ID tidak dikenali. Tidak ada yang diimpor.'); return; }

  var hasil;
  try {
    hasil = pjbSiapkanImporBulan_(idSumber, periode);
  } catch (err) {
    ui.alert('Gagal membaca sumber:\n\n' + (err && err.message ? err.message : err));
    return;
  }

  var ringkas = pjbLaporanImpor_(hasil, periode);

  if (!hasil.siap.length) {
    ui.alert('Tidak ada baris yang bisa diimpor.\n\n' + ringkas);
    return;
  }

  // Laporan kering dulu — menulis baru dilakukan setelah angkanya dilihat.
  var ya = ui.alert('Tulis ke database?', ringkas +
    '\n\nTekan YA untuk menulis ke sheet "' + dbEntriSheetName_(periode) + '".\n' +
    'Sheet Rumah, Kader, FotoIndex, dan entri bulan lain TIDAK disentuh.',
    ui.ButtonSet.YES_NO);
  if (ya !== ui.Button.YES) {
    ui.alert('Dibatalkan. Tidak ada yang ditulis.\n\n' +
             'Laporan di atas tetap bisa dipakai untuk memperbaiki data sumber dulu.');
    return;
  }

  var n = pjbTulisImporBulan_(hasil.siap, periode);
  pjbCatatDilewati_(periode, hasil.lewat);
  dbLog_(pjbEmailAdmin_() || 'admin', 'impor bulan', periode + ': ' + n + ' entri dari ' + idSumber);

  // Master Data sengaja TIDAK dibangun di sini. Menumpuk dua pekerjaan berat
  // dalam satu eksekusi adalah yang membuat impor pertama kehabisan waktu;
  // pemicu terjadwal sudah membangunnya tiap 15 menit.
  ui.alert('Selesai.\n\n' + ringkas +
    '\n\nDitulis ke "' + dbEntriSheetName_(periode) + '": ' + n + ' entri.' +
    '\nPeriode ' + pjbLabelPeriode_(periode) + ' ditandai TERKUNCI (kader tidak bisa mengubahnya).' +
    (hasil.lewat.length
      ? '\n\nYang dilewati ditulis lengkap ke sheet "' + SH_BELUM + '" (' +
        hasil.lewat.length + ' baris), bukan cuma 15 yang tampil di atas.'
      : '') +
    '\n\nMaster Data belum dibangun ulang. Pemicu terjadwal akan melakukannya ' +
    'dalam 15 menit, atau jalankan menu "Bangun Master Data" kalau ingin sekarang.');
}

/** Terima tautan penuh maupun ID polos. */
function pjbIdSpreadsheet_(teks) {
  var s = String(teks || '').trim();
  var m = s.match(/\/spreadsheets\/d\/([A-Za-z0-9_-]+)/);
  if (m) return m[1];
  return /^[A-Za-z0-9_-]{30,}$/.test(s) ? s : '';
}

/**
 * Baca sumber, cocokkan tiap baris ke rumah yang sudah ada, dan kembalikan
 * baris yang siap ditulis beserta daftar yang bermasalah. TIDAK menulis apa pun.
 */
function pjbSiapkanImporBulan_(idSumber, periode) {
  var src = SpreadsheetApp.openById(idSumber);   // melempar kalau tidak bisa dibuka
  var sh = src.getSheetByName(SH_MASTER);
  if (!sh) throw new Error('Tab "' + SH_MASTER + '" belum ada di spreadsheet itu. ' +
                           'Jalankan dulu menu Build Master Data di sana.');
  return pjbSiapkanDariSheet_(sh, periode);
}

function pjbSiapkanDariSheet_(sh, periode) {
  var vals = sh.getDataRange().getValues();
  if (vals.length < 2) throw new Error('Tab "' + SH_MASTER + '" di sumber masih kosong.');

  var idx = {};
  vals[0].forEach(function (h, i) { idx[String(h).trim()] = i; });
  function col(row, nama) {
    var i = idx[IB_KOL[nama]];
    return i === undefined ? '' : row[i];
  }
  if (idx[IB_KOL.nama] === undefined) {
    throw new Error('Kolom "' + IB_KOL.nama + '" tidak ditemukan. Susunan Master Data sumber berbeda.');
  }

  var peta = pjbPetaRumah_();
  var bulanDiharap = pjbNamaBulanPeriode_(periode);

  // Pembangun Master Data versi baru tidak lagi menulis kolom "ID", sedangkan
  // sheet Rumah menyimpan ID Asal dari versi lama. Kalau kolomnya memang tidak
  // ada, pencocokan hanya bisa lewat RW + nama — itu bukan kesalahan, tapi
  // harus dikatakan, karena penolong untuk nama yang salah ketik jadi hilang.
  var adaKolomId = idx[IB_KOL.idAsal] !== undefined;

  var hasil = {
    total: 0, siap: [], lewat: [],
    cocokIdAsal: 0, cocokNama: 0, adaKolomId: adaKolomId,
    bulanLain: 0, kaderBeda: []
  };
  var sudah = {};

  for (var r = 1; r < vals.length; r++) {
    var row = vals[r];
    var nama = pjbTeks_(col(row, 'nama'));
    var rw = pjbTeks_(col(row, 'rw'));
    if (!nama && !rw) continue;
    hasil.total++;

    // Baris dari bulan lain tidak boleh ikut terbawa diam-diam.
    var bulanBaris = pjbTeks_(col(row, 'bulan')).toUpperCase();
    if (bulanBaris && bulanDiharap && bulanBaris !== bulanDiharap) {
      hasil.bulanLain++;
      hasil.lewat.push({ baris: r + 1, rw: rw, nama: nama,
                         sebab: 'baris bertanda bulan ' + bulanBaris });
      continue;
    }

    var temu = pjbCariRumah_(peta, rw, nama, pjbTeks_(col(row, 'idAsal')),
                             pjbTeks_(col(row, 'urut')));
    if (!temu.rumah) {
      hasil.lewat.push({ baris: r + 1, rw: rw, nama: nama, sebab: temu.sebab });
      continue;
    }
    if (temu.lewatIdAsal) hasil.cocokIdAsal++; else hasil.cocokNama++;

    var idRumah = String(temu.rumah['ID Rumah']);
    if (sudah[idRumah]) {
      hasil.lewat.push({ baris: r + 1, rw: rw, nama: nama,
                         sebab: 'rumah yang sama sudah terpakai di baris ' + sudah[idRumah] });
      continue;
    }
    sudah[idRumah] = r + 1;

    // Nama kader yang berbeda dicatat sebagai bahan periksa, bukan diikuti:
    // acuannya tetap kader pemilik rumah sejak Agustus.
    var kaderSumber = pjbTeks_(col(row, 'kader'));
    var kaderAcuan = dbKaderById_(temu.rumah['Kader ID']);
    if (kaderSumber && kaderAcuan &&
        pjbRapi_(kaderSumber) !== pjbRapi_(kaderAcuan['Nama']) && hasil.kaderBeda.length < 20) {
      hasil.kaderBeda.push(rw + ' · ' + nama + ': sumber "' + kaderSumber +
                           '", acuan "' + kaderAcuan['Nama'] + '"');
    }

    hasil.siap.push(pjbBarisEntriImpor_(row, col, temu.rumah, periode));
  }

  pjbUsulkanNamaMirip_(peta, hasil.lewat);
  return hasil;
}

/**
 * Untuk baris yang tidak ketemu, tawarkan nama termirip di RW yang sama.
 * Ini hanya USULAN yang dicetak di laporan — tidak pernah dipakai mencocokkan
 * sendiri, karena menebak nama orang terlalu mahal kalau salah.
 *
 * Dihitung hanya untuk baris yang benar-benar ditampilkan, supaya file dengan
 * ratusan baris tak cocok tidak membuat menu ini menggantung.
 */
function pjbUsulkanNamaMirip_(peta, lewat) {
  var kunciSemua = Object.keys(peta.nama);
  lewat.slice(0, 15).forEach(function (x) {
    if (x.sebab.indexOf('tidak ada rumah dengan nama ini') === -1) return;
    var rwKunci = pjbRwRapi_(x.rw) + '|';
    var target = pjbRapi_(x.nama);
    var terbaik = '', skor = 0;
    kunciSemua.forEach(function (k) {
      if (k.indexOf(rwKunci) !== 0) return;
      var kandidat = k.substring(rwKunci.length);
      var s = pjbMiripnya_(target, kandidat);
      if (s > skor) { skor = s; terbaik = peta.nama[k]['Nama Pemilik']; }
    });
    if (skor >= 0.7) x.usul = terbaik;
  });
}

/** Kemiripan 0..1 dari jarak sunting sederhana. */
function pjbMiripnya_(a, b) {
  if (!a || !b) return 0;
  if (a === b) return 1;
  var panjang = Math.max(a.length, b.length);
  var d = pjbJarakSunting_(a, b);
  return (panjang - d) / panjang;
}

function pjbJarakSunting_(a, b) {
  var baris = [];
  for (var j = 0; j <= b.length; j++) baris[j] = j;
  for (var i = 1; i <= a.length; i++) {
    var sebelumnya = baris[0];
    baris[0] = i;
    for (var k = 1; k <= b.length; k++) {
      var simpan = baris[k];
      baris[k] = Math.min(
        baris[k] + 1,
        baris[k - 1] + 1,
        sebelumnya + (a.charAt(i - 1) === b.charAt(k - 1) ? 0 : 1)
      );
      sebelumnya = simpan;
    }
  }
  return baris[b.length];
}

/** Susun satu baris Entri dari baris Master Data sumber. */
function pjbBarisEntriImpor_(row, col, rumah, periode) {
  var idRumah = String(rumah['ID Rumah']);
  var cDip = pjbAngka_(col(row, 'cDiperiksa'));
  var cPos = pjbAngka_(col(row, 'cPositif'));
  var foto = pjbTeks_(col(row, 'linkFoto'));

  return [
    idRumah + '|' + periode, periode, idRumah, pjbTeks_(rumah['Kader ID']),
    pjbTanggalRapi_(col(row, 'tanggal'), periode), 'ya', '',
    cDip, cPos, Math.max(0, cDip - cPos),
    '', pjbTeks_(col(row, 'jenisPositif')), '',
    pjbAngka_(col(row, 'm4')), pjbAngka_(col(row, 'larva')),
    pjbAngka_(col(row, 'sampah')), pjbAngka_(col(row, 'k3')),
    foto, '', '', '',
    pjbSekarang_(), pjbSekarang_(), 'impor ' + periode, 1
  ];
}

/**
 * Rapikan tanggal menjadi yyyy-MM-dd.
 *
 * Baris yang disalin tangan dari formulir sering membawa bentuk mentahnya,
 * mis. "10-29-2026" (bulan-hari-tahun, kebiasaan formulir Cipondoh) atau
 * "29-10-2026". Dibiarkan apa adanya, tanggal itu lolos ke Master Data dan
 * dashboard tidak bisa membacanya — grafik hariannya diam-diam kehilangan
 * baris tersebut.
 *
 * Yang menentukan mana hari mana bulan adalah PERIODE barisnya, bukan tebakan:
 * angka yang cocok dengan bulan periode itulah bulannya.
 */
function pjbTanggalRapi_(nilai, periode) {
  if (nilai === null || nilai === undefined || nilai === '') return '';

  if (Object.prototype.toString.call(nilai) === '[object Date]') {
    return isNaN(nilai.getTime()) ? '' : Utilities.formatDate(nilai, PJB_TZ, 'yyyy-MM-dd');
  }

  var s = String(nilai).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;

  var bulanPeriode = parseInt(periode.split('-')[1], 10);
  var tahunPeriode = periode.split('-')[0];

  var m = s.match(/^(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})$/);
  if (m) {
    var a = parseInt(m[1], 10), b = parseInt(m[2], 10), th = m[3];
    var bln, hari;
    if (a === bulanPeriode && b <= 31) { bln = a; hari = b; }
    else if (b === bulanPeriode && a <= 31) { bln = b; hari = a; }
    else { bln = b; hari = a; }                 // tidak terbaca: anggap hari-bulan
    if (bln >= 1 && bln <= 12 && hari >= 1 && hari <= 31) {
      return th + '-' + ('0' + bln).slice(-2) + '-' + ('0' + hari).slice(-2);
    }
  }

  var d = new Date(s);
  if (!isNaN(d.getTime())) return Utilities.formatDate(d, PJB_TZ, 'yyyy-MM-dd');

  // Tidak terbaca sama sekali: jangan mengarang, pakai awal periodenya.
  return tahunPeriode + '-' + ('0' + bulanPeriode).slice(-2) + '-01';
}

/** Indeks rumah: lewat ID Asal, dan lewat RW + nama pemilik. */
function pjbPetaRumah_() {
  var peta = { id: {}, idAsal: {}, nama: {}, kembar: {} };
  dbRumah_().forEach(function (r) {
    if (String(r['Aktif']).toLowerCase() === 'tidak') return;
    peta.id[String(r['ID Rumah']).toUpperCase()] = r;
    var ia = pjbRapi_(r['ID Asal']);
    if (ia && !peta.idAsal[ia]) peta.idAsal[ia] = r;

    var kunci = pjbRwRapi_(r['RW']) + '|' + pjbRapi_(r['Nama Pemilik']);
    if (peta.nama[kunci]) peta.kembar[kunci] = true;   // nama kembar dalam satu RW
    else peta.nama[kunci] = r;
  });
  return peta;
}

function pjbCariRumah_(peta, rw, nama, idAsal, urut) {
  // Baris yang berasal dari sheet "Belum Masuk" membawa ID rumahnya sendiri di
  // kolom No Urut. Itu pasti, jadi didahulukan: nama boleh ditulis ulang
  // seperti apa pun tanpa membuat barisnya tersesat.
  var ur = pjbTeks_(urut).trim();
  if (/^R\d+$/i.test(ur) && peta.id[ur.toUpperCase()]) {
    return { rumah: peta.id[ur.toUpperCase()], lewatIdAsal: true };
  }

  var ia = pjbRapi_(idAsal);
  if (ia && peta.idAsal[ia]) return { rumah: peta.idAsal[ia], lewatIdAsal: true };

  var kunci = pjbRwRapi_(rw) + '|' + pjbRapi_(nama);
  if (peta.kembar[kunci]) {
    return { rumah: null, sebab: 'ada lebih dari satu rumah dengan nama ini di ' + rw +
                                 ' — tidak bisa dipastikan yang mana' };
  }
  if (peta.nama[kunci]) return { rumah: peta.nama[kunci], lewatIdAsal: false };
  return { rumah: null, sebab: 'tidak ada rumah dengan nama ini di ' + rw + ' (acuan Agustus)' };
}

function pjbRapi_(v) {
  return String(v === null || v === undefined ? '' : v).toLowerCase().replace(/\s+/g, ' ').trim();
}

/** "RW 1", "rw 01", "1" -> "rw 01" */
function pjbRwRapi_(v) {
  var s = pjbRapi_(v);
  var m = s.match(/(\d+)/);
  return m ? 'rw ' + ('0' + m[1]).slice(-2) : s;
}

function pjbNamaBulanPeriode_(periode) {
  var n = parseInt(periode.split('-')[1], 10);
  return (PJB_BULAN[n - 1] || '').toUpperCase();
}

/**
 * Penulisan sungguhan: hanya sheet Entri periode itu + satu baris Periode.
 *
 * Ditulis SEKALI JALAN, bukan baris demi baris. Versi pertama memakai
 * dbUpsert_ per baris — tiap baris mengambil kunci, membaca ulang kolom ID,
 * menulis satu baris, lalu menaikkan versi cache. Untuk 1.250 baris itu
 * ribuan panggilan ke layanan Spreadsheet, dan hasilnya selalu
 * "Service Spreadsheets timed out". Di sini seluruh isi sheet disusun di
 * memori dulu, lalu ditulis dalam satu setValues.
 */
function pjbTulisImporBulan_(baris, periode) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) throw new Error('Sistem sedang sibuk. Coba lagi sebentar.');
  try {
    // Periode sejarah: dikunci supaya kader tidak bisa mengubah data bulan lalu.
    pjbPastikanPeriode_(periode);
    pjbSetStatusPeriode_(periode, 'kunci');

    var sh = dbSheet_(dbEntriSheetName_(periode), PJB_HEAD_ENTRI);
    var lebar = PJB_HEAD_ENTRI.length;
    var last = sh.getLastRow();

    // Baris yang sudah ada dipertahankan: impor ulang MEMPERBARUI entri yang
    // sama (kunci: ID Rumah + periode), bukan menambah kembarannya.
    var isi = [];
    var posisi = {};
    if (last > 1) {
      sh.getRange(2, 1, last - 1, lebar).getValues().forEach(function (r) {
        var id = String(r[0] || '').trim();
        if (!id) return;
        posisi[id] = isi.length;
        isi.push(r);
      });
    }

    baris.forEach(function (row) {
      var id = String(row[0]);
      if (posisi[id] === undefined) { posisi[id] = isi.length; isi.push(row); }
      else isi[posisi[id]] = row;
    });

    if (isi.length) {
      sh.getRange(2, 1, isi.length, lebar).setValues(isi);
      if (last - 1 > isi.length) {
        sh.getRange(isi.length + 2, 1, last - 1 - isi.length, lebar).clearContent();
      }
    }
    dbNaikkanVersi_('entri_' + periode);
    return baris.length;
  } finally {
    lock.releaseLock();
  }
}

/** Ubah status satu periode tanpa menyentuh baris lain. */
function pjbSetStatusPeriode_(periode, status) {
  var sh = dbSheet_(SH_PERIODE, PJB_HEAD_PERIODE);
  var last = sh.getLastRow();
  if (last < 2) return;
  var vals = sh.getRange(2, 1, last - 1, PJB_HEAD_PERIODE.length).getValues();
  for (var i = 0; i < vals.length; i++) {
    if (pjbPeriodeTeks_(vals[i][0]) === periode) {
      sh.getRange(i + 2, 3, 1, 1).setValues([[status]]);
      dbNaikkanVersi_('periode');
      return;
    }
  }
}

function pjbLaporanImpor_(h, periode) {
  var baris = [
    'Sumber dibaca    : ' + h.total + ' baris',
    'Cocok & siap     : ' + h.siap.length,
    '  · lewat ID Asal: ' + h.cocokIdAsal,
    '  · lewat nama   : ' + h.cocokNama,
    'Dilewati         : ' + h.lewat.length
  ];
  if (h.bulanLain) baris.push('  · bertanda bulan lain: ' + h.bulanLain);
  if (!h.adaKolomId) {
    baris.push('');
    baris.push('Catatan: sumber ini tidak punya kolom "ID", jadi pencocokan hanya');
    baris.push('lewat RW + nama pemilik. Nama yang salah ketik tidak bisa ditolong.');
  }

  if (h.lewat.length) {
    baris.push('');
    baris.push('Yang dilewati (maksimal 15 ditampilkan):');
    h.lewat.slice(0, 15).forEach(function (x) {
      baris.push('  baris ' + x.baris + ' · ' + x.rw + ' · ' + x.nama + ' — ' + x.sebab +
                 (x.usul ? '\n      mungkin maksudnya: "' + x.usul + '"' : ''));
    });
    if (h.lewat.length > 15) baris.push('  … dan ' + (h.lewat.length - 15) + ' lagi.');
  }
  if (h.kaderBeda.length) {
    baris.push('');
    baris.push('Nama kader berbeda dari acuan Agustus (data tetap ikut acuan):');
    h.kaderBeda.forEach(function (x) { baris.push('  ' + x); });
  }
  return baris.join('\n');
}

/* ========================================================== yang belum masuk
 *
 * Laporan impor hanya memuat 15 baris pertama di kotak dialog — sisanya cuma
 * jadi angka. Untuk bisa ditindaklanjuti, daftarnya harus bisa dibuka,
 * disaring, dan dicetak. Jadi ditulis ke sheet.
 *
 * Sheet "Belum Masuk" memuat dua macam baris, dibedakan kolom Sebab:
 *   · rumah yang terdaftar tapi tidak punya entri di periode itu;
 *   · baris sumber yang tidak bisa dicocokkan saat impor.
 * Keduanya dibutuhkan: yang pertama menjawab "mana yang kurang", yang kedua
 * menjawab "kenapa".
 */

var SH_BELUM = 'Belum Masuk';

/**
 * Susunannya SAMA PERSIS dengan Master Data, lalu tiga kolom keterangan di
 * belakang. Ini disengaja: kolom A sampai AA sejajar dengan tab Master Data
 * di spreadsheet sumber, jadi satu baris bisa disalin-tempel apa adanya tanpa
 * menggeser-geser kolom. Keterangan ditaruh paling belakang supaya tidak
 * merusak kesejajaran itu.
 */
var PJB_HEAD_BELUM = PJB_HEAD_MASTER.concat(['Sebab', 'Nama di Sumber', 'Usulan Nama']);
var IB_KOL_SEBAB = PJB_HEAD_MASTER.length;        // indeks kolom "Sebab"

function pjbDaftarBelumMasuk() {
  var ui = SpreadsheetApp.getUi();
  var t = ui.prompt('Cek yang belum masuk',
    'Periode yang mau diperiksa, ditulis seperti 2026-09.\n' +
    'Kosongkan untuk memeriksa SEMUA periode sekaligus.', ui.ButtonSet.OK_CANCEL);
  if (t.getSelectedButton() !== ui.Button.OK) return;

  var isian = pjbTeks_(t.getResponseText()).trim();
  var daftarPeriode;
  if (!isian) {
    daftarPeriode = pjbDaftarPeriode_().map(function (p) { return p.periode; });
  } else {
    var p = pjbPeriodeTeks_(isian);
    if (!/^\d{4}-\d{2}$/.test(p)) { ui.alert('Periode harus ditulis seperti 2026-09.'); return; }
    daftarPeriode = [p];
  }

  var kaderMap = {};
  dbKader_().forEach(function (k) { kaderMap[String(k['ID'])] = k; });
  var rumah = dbRumah_().filter(function (r) {
    return String(r['Aktif']).toLowerCase() !== 'tidak';
  });

  var baris = [];
  var ringkas = [];
  daftarPeriode.forEach(function (periode) {
    var ada = {};
    dbEntri_(periode).forEach(function (e) { ada[String(e['ID Rumah'])] = true; });

    var kurang = rumah.filter(function (r) { return !ada[String(r['ID Rumah'])]; });
    kurang.forEach(function (r) {
      var k = kaderMap[String(r['Kader ID'])] || {};
      baris.push(pjbBarisBelum_(periode, {
        rw: r['RW'], kader: pjbTeks_(k['Nama']),
        urut: r['ID Rumah'],                       // dipakai lagi saat impor balik
        nama: r['Nama Pemilik'], alamat: r['Alamat'], rt: pjbTeks_(r['RT']),
        sebab: 'Belum ada entri untuk periode ini'
      }));
    });
    ringkas.push(pjbLabelPeriode_(periode) + ': ' + kurang.length + ' dari ' +
                 rumah.length + ' rumah belum ada entrinya');
  });

  // Baris "tidak cocok" hasil impor tetap dipertahankan — isinya penjelasan
  // yang tidak bisa dihitung ulang dari database.
  var simpan = pjbBacaBelumMasuk_().filter(function (r) {
    return String(r[IB_KOL_SEBAB]).indexOf('Belum ada entri') !== 0;
  });

  pjbTulisBelumMasuk_(simpan.concat(baris));
  ui.alert('Selesai.\n\n' + ringkas.join('\n') +
    '\n\nDaftar lengkapnya ada di sheet "' + SH_BELUM + '".' +
    '\nSaring kolom Periode atau RW untuk membagi pekerjaannya.');
}

/** Satu baris berbentuk Master Data: identitas terisi, isian pemeriksaan kosong. */
function pjbBarisBelum_(periode, o) {
  var sp = periode.split('-');
  var row = new Array(PJB_HEAD_BELUM.length);
  for (var i = 0; i < row.length; i++) row[i] = '';
  row[0] = PJB_KOTA;
  row[1] = PJB_KELURAHAN;
  row[2] = pjbTeks_(o.rw);
  row[3] = pjbTeks_(o.kader);
  row[4] = (PJB_BULAN[parseInt(sp[1], 10) - 1] || '').toUpperCase();
  row[5] = parseInt(sp[0], 10);
  row[6] = pjbTeks_(o.urut);
  row[9] = pjbTeks_(o.nama);
  row[10] = pjbTeks_(o.alamat);
  row[11] = pjbTeks_(o.rt);
  row[IB_KOL_SEBAB] = o.sebab;
  row[IB_KOL_SEBAB + 1] = pjbTeks_(o.namaSumber);
  row[IB_KOL_SEBAB + 2] = pjbTeks_(o.usul);
  return row;
}

function pjbBacaBelumMasuk_() {
  var sh = dbSheet_(SH_BELUM, PJB_HEAD_BELUM);
  var last = sh.getLastRow();
  if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, PJB_HEAD_BELUM.length).getValues()
    .filter(function (r) { return String(r[0] || '').trim() !== ''; });
}

/** Ditulis sekali jalan, seperti impornya. */
function pjbTulisBelumMasuk_(baris) {
  var sh = dbSheet_(SH_BELUM, PJB_HEAD_BELUM);
  var lebar = PJB_HEAD_BELUM.length;
  var last = sh.getLastRow();

  baris.sort(function (a, b) {
    var x = String(a[5]) + String(a[4]) + '|' + pjbRwRapi_(a[2]) + '|' + pjbRapi_(a[9]);
    var y = String(b[5]) + String(b[4]) + '|' + pjbRwRapi_(b[2]) + '|' + pjbRapi_(b[9]);
    return x < y ? -1 : (x > y ? 1 : 0);
  });

  if (baris.length) sh.getRange(2, 1, baris.length, lebar).setValues(baris);
  if (last - 1 > baris.length) {
    sh.getRange(baris.length + 2, 1, last - 1 - baris.length, lebar).clearContent();
  }
}

/** Dipanggil setelah impor: simpan baris sumber yang tidak bisa dicocokkan. */
function pjbCatatDilewati_(periode, lewat) {
  var bulan = pjbNamaBulanPeriode_(periode);
  var tahun = parseInt(periode.split('-')[0], 10);
  var lain = pjbBacaBelumMasuk_().filter(function (r) {
    // baris "tidak cocok" periode ini diganti; selebihnya dipertahankan
    var periodeSama = String(r[4]).toUpperCase() === bulan && pjbAngka_(r[5]) === tahun;
    return !(periodeSama && String(r[IB_KOL_SEBAB]).indexOf('Belum ada entri') !== 0);
  });
  var baru = lewat.map(function (x) {
    return pjbBarisBelum_(periode, { rw: x.rw, nama: x.nama, sebab: x.sebab,
                                     namaSumber: x.nama, usul: x.usul });
  });
  pjbTulisBelumMasuk_(lain.concat(baru));
}

/**
 * Impor balik dari sheet "Belum Masuk" setelah diisi tangan.
 *
 * Inilah sebabnya header sheet itu dibuat sama dengan Master Data: barisnya
 * bisa dibaca pakai pembaca yang sama persis, tanpa pemetaan kolom kedua yang
 * harus ikut dijaga.
 *
 * Hanya baris yang BENAR-BENAR DIISI yang diambil — selama kolom
 * "Jumlah Container Diperiksa" masih kosong, baris itu dianggap belum
 * dikerjakan dan dilewati tanpa bunyi.
 */
function pjbImporDariBelumMasuk() {
  var ui = SpreadsheetApp.getUi();
  var t = ui.prompt('Impor dari sheet "' + SH_BELUM + '"',
    'Periode yang mau dimasukkan, ditulis seperti 2026-09:', ui.ButtonSet.OK_CANCEL);
  if (t.getSelectedButton() !== ui.Button.OK) return;

  var periode = pjbPeriodeTeks_(pjbTeks_(t.getResponseText()).trim());
  if (!/^\d{4}-\d{2}$/.test(periode)) {
    ui.alert('Periode harus ditulis seperti 2026-09. Tidak ada yang diimpor.');
    return;
  }

  var sh = dbSS_().getSheetByName(SH_BELUM);
  if (!sh || sh.getLastRow() < 2) {
    ui.alert('Sheet "' + SH_BELUM + '" masih kosong.\n\n' +
             'Jalankan dulu menu "Cek yang belum masuk".');
    return;
  }

  var terisi = pjbSheetTerisiSaja_(sh);
  var belumDiisi = 'Belum ada baris yang terisi di sheet "' + SH_BELUM + '".\n\n' +
    'Isi dulu kolom "Jumlah Container Diperiksa" dan seterusnya, atau salin ' +
    'barisnya dari Master Data bulan itu — kolomnya sudah sejajar, jadi bisa ' +
    'ditempel apa adanya.';

  if (terisi.getDataRange().getValues().length < 2) { ui.alert(belumDiisi); return; }

  var hasil;
  try {
    hasil = pjbSiapkanDariSheet_(terisi, periode);
  } catch (err) {
    ui.alert('Gagal membaca sheet:\n\n' + (err && err.message ? err.message : err));
    return;
  }

  if (!hasil.siap.length) {
    ui.alert('Tidak ada baris ' + pjbLabelPeriode_(periode) + ' yang bisa dimasukkan.\n\n' +
      'Baris yang terisi semuanya bertanda bulan lain atau tidak bisa dicocokkan.\n\n' +
      pjbLaporanImpor_(hasil, periode));
    return;
  }

  var ringkas = pjbLaporanImpor_(hasil, periode);
  var ya = ui.alert('Tulis ke database?', ringkas +
    '\n\nTekan YA untuk menulis ke sheet "' + dbEntriSheetName_(periode) + '".',
    ui.ButtonSet.YES_NO);
  if (ya !== ui.Button.YES) { ui.alert('Dibatalkan. Tidak ada yang ditulis.'); return; }

  var n = pjbTulisImporBulan_(hasil.siap, periode);
  dbLog_(pjbEmailAdmin_() || 'admin', 'impor dari Belum Masuk', periode + ': ' + n + ' entri');

  ui.alert('Selesai.\n\n' + ringkas +
    '\n\nDitulis ke "' + dbEntriSheetName_(periode) + '": ' + n + ' entri.' +
    '\n\nJalankan "Cek yang belum masuk" lagi untuk memperbarui daftarnya, lalu ' +
    '"Bangun Master Data" supaya dashboard ikut terbarui.');
}

/**
 * Bungkus sheet "Belum Masuk" supaya hanya baris yang sudah diisi yang terlihat
 * oleh pembaca. Tanpa ini, 1.200 baris kosong akan dilaporkan sebagai "tidak
 * cocok" dan laporannya jadi tidak terbaca.
 */
function pjbSheetTerisiSaja_(sh) {
  var vals = sh.getDataRange().getValues();
  var kolomJml = PJB_HEAD_BELUM.indexOf('Jumlah Container Diperiksa');
  var keluar = [vals[0]];
  for (var i = 1; i < vals.length; i++) {
    if (String(vals[i][kolomJml] === null || vals[i][kolomJml] === undefined
               ? '' : vals[i][kolomJml]).trim() === '') continue;
    keluar.push(vals[i]);
  }
  return { getDataRange: function () { return { getValues: function () { return keluar; } }; } };
}
