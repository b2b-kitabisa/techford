/**
 * Uji penggabungan sumber dashboard.
 *
 * Yang dijaga di sini: isian kader dari web app benar-benar masuk ke
 * dashboard, dan riwayat Agustus Cipondoh — yang ada di DUA spreadsheet
 * sekaligus — hanya dihitung sekali.
 */
const fs = require('fs');
const vm = require('vm');
const path = require('path');

const HEAD = ['Kota/Kabupaten','Kelurahan','RW','Nama Kader','Bulan','Tahun','No Urut (asal form)',
  'Tanggal Pemantauan','Tanggal Mentah (asli)','Nama Pemilik Rumah/Bangunan','Alamat (Jalan/Blok/No)','RT',
  'Jumlah Container Diperiksa','Jumlah Container Positif (+)','Jumlah Container Negatif (-)',
  'Kode Jenis Container Positif Jentik','Jenis Container Positif (nama)','Bangunan Negatif (-) Jentik',
  'Tindakan 3M/4M+ (0/1)','Tindakan Larvasidasi (0/1)','Pengelolaan Sampah (0/1)','Kerja Bakti (K3) (0/1)',
  'Status Foto','Link Foto','Sheet Asal','Baris Sumber','Catatan Kualitas Data'];

/** satu baris Master Data; nomor urut sengaja dibuat beda antar sumber,
 *  seperti keadaan sungguhan (formulir kertas vs ID rumah web app). */
function baris(kelurahan, rw, kader, bulan, pemilik, alamat, urut, pos) {
  const r = new Array(HEAD.length).fill('');
  r[0] = kelurahan === 'Cipondoh' ? 'Tangerang' : 'Bekasi';
  r[1] = kelurahan; r[2] = rw; r[3] = kader; r[4] = bulan; r[5] = 2026;
  r[6] = urut; r[7] = '2026-08-03'; r[9] = pemilik; r[10] = alamat; r[11] = '1';
  r[12] = 2; r[13] = pos; r[14] = 2 - pos; r[17] = pos ? 0 : 1;
  r[18] = 1; r[19] = 0; r[22] = 'Ada foto';
  return r;
}

function sheetPalsu(rows) {
  // rows boleh berupa daftar baris biasa, atau {__head, __rows} kalau ujinya
  // perlu susunan kolom yang berbeda.
  const head = rows && rows.__head ? rows.__head : HEAD;
  const isi = rows && rows.__rows ? rows.__rows : rows;
  return { getDataRange: () => ({ getValues: () => [head].concat(isi) }) };
}
function ssPalsu(rows) {
  return { getSheetByName: (n) => (n === 'Master Data' ? sheetPalsu(rows) : null) };
}

function muat(bound, extra) {
  const sandbox = {
    console,
    SpreadsheetApp: {
      getActiveSpreadsheet: () => ssPalsu(bound),
      openById: (id) => {
        if (!extra[id]) throw new Error('no access');
        return ssPalsu(extra[id]);
      },
      getUi: () => ({ alert: () => {} }),
    },
    CacheService: { getUserCache: () => ({ get: () => null, put: () => {}, remove: () => {} }) },
    Utilities: {
      formatDate: () => '01 Jan 2026 00:00 WIB',
    },
  };
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'DashboardData.gs'), 'utf8'), sandbox);
  return sandbox;
}

let lulus = 0, gagal = 0;
function ok(label, cond, info) {
  console.log((cond ? 'PASS  ' : 'FAIL  ') + label + (info !== undefined ? '  -> ' + info : ''));
  cond ? lulus++ : gagal++;
}
function eq(label, dapat, harap) {
  ok(label, JSON.stringify(dapat) === JSON.stringify(harap),
     JSON.stringify(dapat) + (JSON.stringify(dapat) === JSON.stringify(harap)
       ? '' : ' (harap ' + JSON.stringify(harap) + ')'));
}

console.log('--- sumber dashboard ---');
{
  // Bekasi: spreadsheet tempat dashboard terpasang.
  const bekasi = [baris('Kaliabang Tengah', 'RW 01', 'Kader Bekasi', 'JUNI', 'Rumah B1', 'Jl B 1', '1', 0)];

  // Web app kader: Agustus hasil impor + November hasil isian kader.
  const webapp = [
    baris('Cipondoh', 'RW 01', 'Yanti Yulianti', 'AGUSTUS',  'Hasbiallah', 'Jl Mawar 1', 'R0001', 1),
    baris('Cipondoh', 'RW 01', 'Yanti Yulianti', 'AGUSTUS',  'Muhayar',    'Jl Mawar 2', 'R0002', 0),
    baris('Cipondoh', 'RW 01', 'Yanti Yulianti', 'NOVEMBER', 'Hasbiallah', 'Jl Mawar 1', 'R0001', 0),
    baris('Cipondoh', 'RW 01', 'Yanti Yulianti', 'NOVEMBER', 'Muhayar',    'Jl Mawar 2', 'R0002', 0),
  ];

  // Arsip Tangerang: Agustus yang SAMA (nomor urutnya berbeda) + Juni yang
  // tidak pernah masuk web app.
  const arsip = [
    baris('Cipondoh', 'RW 01', 'Yanti Yulianti', 'AGUSTUS', 'Hasbiallah', 'Jl Mawar 1', '12', 1),
    baris('Cipondoh', 'RW 01', 'Yanti Yulianti', 'AGUSTUS', 'Muhayar',    'Jl Mawar 2', '13', 0),
    baris('Cipondoh', 'RW 01', 'Yanti Yulianti', 'JUNI',    'Hasbiallah', 'Jl Mawar 1', '12', 1),
  ];

  const S = muat(bekasi, {
    '1YoJZB3M94k7Vkd5LSxG47LfJ9hPs8K4NPT8MMdRbMEg': webapp,
    '1vmWrnQe1Pfin0cfukN-JnJBqcCP7F_s_g3DLUWRYrUA': arsip,
  });
  const p = S.getDashboardPayload(true);

  eq('semua sumber terbaca', p.sources.map((s) => s.ok), [true, true, true]);
  eq('database web app dibaca lebih dulu daripada arsip',
     p.sources.map((s) => s.label), ['Spreadsheet ini', 'Cipondoh (web app kader)', 'Tangerang (arsip Agustus)']);

  // 1 Bekasi + 4 web app + 1 Juni arsip = 6. Dua Agustus di arsip terbuang.
  eq('baris kembar antar sumber dibuang', p.totalRows, 6);
  eq('yang terbuang dilaporkan', p.kembarDibuang, 2);
  eq('terbuangnya tercatat di sumber yang kalah',
     p.sources.map((s) => s.kembar || 0), [0, 0, 2]);

  const bulan = p.rows.map((r) => r[3]).sort((a, b) => a - b);
  eq('Juni, Agustus, dan November semuanya ada', bulan, [6, 6, 8, 8, 11, 11]);

  // Inti keluhannya: isian kader November harus muncul di dashboard.
  eq('isian kader bulan berjalan ikut terhitung',
     p.rows.filter((r) => r[3] === 11).length, 2);

  // Agustus harus 2 rumah, bukan 4. Kalau kembarannya lolos, seluruh hitungan
  // Agustus (termasuk ABJ) jadi dua kali lipat.
  eq('Agustus dihitung sekali', p.rows.filter((r) => r[3] === 8).length, 2);
  eq('bebas jentik Agustus tidak ikut berlipat',
     p.rows.filter((r) => r[3] === 8).reduce((n, r) => n + r[9], 0), 1);
}

console.log('\n--- yang TIDAK boleh dianggap kembar ---');
{
  const webapp = [
    baris('Cipondoh', 'RW 01', 'Kader A', 'AGUSTUS',  'Hasbiallah', 'Jl Mawar 1', 'R0001', 0),
    baris('Cipondoh', 'RW 01', 'Kader A', 'NOVEMBER', 'Hasbiallah', 'Jl Mawar 1', 'R0001', 0),
    baris('Cipondoh', 'RW 02', 'Kader B', 'AGUSTUS',  'Hasbiallah', 'Jl Mawar 1', 'R0050', 0),
    baris('Cipondoh', 'RW 01', 'Kader A', 'AGUSTUS',  'Hasbiallah', 'Jl Melati 9', 'R0002', 0),
  ];
  // Nama pemilik yang sama di kelurahan berbeda jelas orang yang berbeda.
  const lain = [baris('Kaliabang Tengah', 'RW 01', 'Kader C', 'AGUSTUS', 'Hasbiallah', 'Jl Mawar 1', '7', 0)];

  const S = muat([], {
    '1YoJZB3M94k7Vkd5LSxG47LfJ9hPs8K4NPT8MMdRbMEg': webapp,
    '1vmWrnQe1Pfin0cfukN-JnJBqcCP7F_s_g3DLUWRYrUA': lain,
  });
  const p = S.getDashboardPayload(true);
  eq('bulan beda, RW beda, alamat beda, kelurahan beda: semuanya tetap dihitung',
     p.totalRows, 5);
  eq('tidak ada yang dibuang', p.kembarDibuang, 0);
}

console.log('\n--- ejaan yang sedikit berbeda tetap dikenali kembar ---');
{
  const a = [baris('Cipondoh', 'RW 01', 'K', 'AGUSTUS', 'Hasbiallah', 'Jl Mawar 1', 'R0001', 0)];
  const b = [baris('cipondoh', 'RW 1', 'K', 'AGUSTUS', '  HASBIALLAH ', 'Jl  Mawar   1', '9', 0)];
  const S = muat([], {
    '1YoJZB3M94k7Vkd5LSxG47LfJ9hPs8K4NPT8MMdRbMEg': a,
    '1vmWrnQe1Pfin0cfukN-JnJBqcCP7F_s_g3DLUWRYrUA': b,
  });
  const p = S.getDashboardPayload(true);
  eq('beda huruf besar/kecil, spasi ganda, dan "RW 1" vs "RW 01" tetap satu baris',
     p.totalRows, 1);
}

console.log('\n--- Master Data web app (30 kolom) terbaca benar ---');
{
  // Master Data database web app punya 3 kolom tambahan di belakang. Salah
  // satunya "Jenis Container Diperiksa (nama)", yang mengandung frasa
  // "container diperiksa" persis seperti kolom "Jumlah Container Diperiksa".
  // Kalau pencocokan headernya salah ambil, jumlah container yang dilaporkan
  // dashboard jadi nama container — dan ABJ ikut keliru tanpa ada error.
  const HEAD30 = HEAD.concat(['Jenis Container Diperiksa (nama)', 'Bisa Diperiksa',
                              'Alasan Tidak Diperiksa']);
  const b = baris('Cipondoh', 'RW 01', 'Kader A', 'NOVEMBER', 'Rumah X', 'Jl X 1', 'R0001', 1)
    .concat(['Ember/bak mandi, Tampungan dispenser', 'ya', '']);

  const S = muat([], { '1YoJZB3M94k7Vkd5LSxG47LfJ9hPs8K4NPT8MMdRbMEg':
    { __head: HEAD30, __rows: [b] } });
  const p = S.getDashboardPayload(true);

  eq('barisnya terbaca', p.totalRows, 1);
  eq('jumlah container diambil dari kolom JUMLAH, bukan kolom JENIS',
     p.rows[0][6], 2);
  eq('jumlah positifnya benar', p.rows[0][7], 1);
  eq('bulannya benar', p.rows[0][3], 11);
}

console.log('\n--- satu sumber mati tidak mematikan dashboard ---');
{
  const S = muat([], { '1YoJZB3M94k7Vkd5LSxG47LfJ9hPs8K4NPT8MMdRbMEg':
    [baris('Cipondoh', 'RW 01', 'K', 'NOVEMBER', 'Hasbiallah', 'Jl Mawar 1', 'R0001', 0)] });
  const p = S.getDashboardPayload(true);
  eq('sumber yang gagal dibuka ditandai', p.sources.filter((s) => !s.ok).length, 1);
  eq('data dari sumber yang hidup tetap tampil', p.totalRows, 1);
}

console.log('\n' + (gagal ? gagal + ' GAGAL, ' + lulus + ' lulus' : 'SEMUA LULUS (' + lulus + ')'));
process.exit(gagal ? 1 : 0);
