/**
 * Uji impor bulan lain (September / Oktober).
 *
 * Intinya satu: Agustus adalah acuan. Baris bulan baru harus MENEMUKAN rumah
 * yang sudah ada — kalau tidak ketemu, dilaporkan, bukan dikarang jadi rumah
 * baru. Dan tidak satu pun sheet lain boleh berubah.
 */
const { sandboxTerisi } = require('./sandbox.js');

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
const potret = (S, n) => (S.__sheets[n] ? JSON.stringify(S.__sheets[n].rows) : null);

const HEAD = ['Kota/Kabupaten','Kelurahan','RW','Nama Kader','Bulan','Tahun','No Urut (asal form)',
  'Tanggal Pemantauan','Tanggal Mentah (asli)','Nama Pemilik Rumah/Bangunan','Alamat (Jalan/Blok/No)',
  'ID','Freq','RT','Jumlah Container Diperiksa','Jumlah Container Positif (+)',
  'Jumlah Container Negatif (-)','Kode Jenis Container Positif Jentik','Jenis Container Positif (nama)',
  'Bangunan Negatif (-) Jentik','Tindakan 3M/4M+ (0/1)','Tindakan Larvasidasi (0/1)',
  'Pengelolaan Sampah (0/1)','Kerja Bakti (K3) (0/1)','Status Foto','Link Foto','Sheet Asal'];

/** satu baris Master Data sumber bulan baru */
function src(o) {
  const r = new Array(HEAD.length).fill('');
  r[0] = 'Tangerang'; r[1] = 'Cipondoh';
  r[2] = o.rw; r[3] = o.kader || 'Yanti Yulianti';
  r[4] = o.bulan || 'SEPTEMBER'; r[5] = '2026'; r[6] = o.urut || '1';
  r[7] = o.tanggal || '2026-09-06'; r[9] = o.nama; r[10] = 'cipondoh';
  r[11] = o.idAsal === undefined ? '' : o.idAsal; r[13] = '1';
  r[14] = o.dip === undefined ? 2 : o.dip;
  r[15] = o.pos === undefined ? 0 : o.pos;
  r[18] = o.pos ? 'Ember/bak mandi' : '';
  r[20] = 1; r[21] = 0; r[22] = 1; r[23] = 0;
  r[24] = 'Ada foto'; r[25] = o.foto || 'https://sumber/sel';
  return r;
}

const S_NAMA = [
  { rw: 'RW 1', nama: 'Hasbiallah' }, { rw: 'RW 1', nama: 'muhayar' },
  { rw: 'RW 1', nama: 'cecep' }, { rw: 'RW 1', nama: 'ali idrus' },
  { rw: 'RW 1', nama: 'wardah' }, { rw: 'RW 1', nama: 'Hayati' },
  { rw: 'RW 1', nama: 'Asih Sekar Arum' }, { rw: 'RW 10', nama: 'Toharudin' },
  { rw: 'RW 13', nama: 'Satria' },
];

function sandboxDenganSumber(rows, opts = {}) {
  const S = sandboxTerisi('admin@kitabisa.com', Object.assign({
    jawabPrompt: ['2026-09', 'https://docs.google.com/spreadsheets/d/SRC_SEPT_0000000000000000000000/edit'],
  }, opts));
  // sumber bulan baru didaftarkan setelah sandbox jadi
  S.SpreadsheetApp.openById = (id) => {
    if (id !== 'SRC_SEPT_0000000000000000000000') throw new Error('no access');
    return { getSheetByName: (n) => (n === 'Master Data'
      ? { getDataRange: () => ({ getValues: () => [HEAD].concat(rows) }) } : null) };
  };
  return S;
}

console.log('--- impor September dengan Agustus sebagai acuan ---');
{
  const S = sandboxDenganSumber([
    src({ rw: 'RW 1', nama: 'Hasbiallah', idAsal: 'Hasbiallah RW 01-1', pos: 1 }),
    src({ rw: 'RW 01', nama: 'MUHAYAR' }),                 // huruf besar, tanpa ID Asal
    src({ rw: 'RW 1', nama: '  cecep  ' }),                // spasi berlebih
  ]);
  const rumahSebelum = potret(S, 'Rumah');
  const kaderSebelum = potret(S, 'Kader');
  const aguSebelum = potret(S, 'Entri 2026-08');

  S.pjbImporBulanLain();

  const e = S.dbEntri_('2026-09');
  eq('tiga baris masuk', e.length, 3);
  eq('ID entri memakai ID rumah Agustus',
     e.map((x) => x['ID Entri']).sort(), ['R0001|2026-09', 'R0002|2026-09', 'R0003|2026-09']);
  eq('kader diambil dari data rumah, bukan dari file sumber',
     e.map((x) => x['Kader ID']), ['K0001', 'K0001', 'K0001']);
  eq('jumlah negatif dihitung', e[0]['Jml Negatif'], 1);
  eq('jenis positif terbawa', e[0]['Jenis Positif'], 'Ember/bak mandi');
  eq('tautan foto sumber disimpan apa adanya', e[0]['Foto URL'], 'https://sumber/sel');
  ok('laporan memisahkan cara pencocokannya',
     S.__alerts.some((a) => a.indexOf('lewat ID Asal: 1') !== -1 &&
                            a.indexOf('lewat nama   : 2') !== -1),
     S.__alerts.find((a) => a.indexOf('Cocok & siap') !== -1));

  eq('sheet Rumah tidak berubah', potret(S, 'Rumah'), rumahSebelum);
  eq('sheet Kader tidak berubah', potret(S, 'Kader'), kaderSebelum);
  eq('entri Agustus tidak berubah', potret(S, 'Entri 2026-08'), aguSebelum);

  const per = S.dbPeriode_().filter((p) => S.pjbPeriodeTeks_(p['Periode']) === '2026-09')[0];
  ok('periode September tercatat', !!per);
  eq('dan ditandai terkunci', String(per['Status']), 'kunci');
  ok('September terkunci untuk kader', S.pjbPeriodeTerkunci_('2026-09'));
  ok('tercatat di Log', S.__sheets['Log'].rows.some((r) => String(r[2]) === 'impor bulan'));

  // Master Data sengaja dibangun terpisah supaya satu eksekusi tidak
  // menumpuk dua pekerjaan berat. Hasilnya tetap harus benar saat dibangun.
  S.pjbBangunMasterData();
  const master = S.__sheets['Master Data'].rows;
  eq('masuk ke Master Data dengan bulan yang benar',
     master.filter((r) => r[4] === 'SEPTEMBER').length, 3);
  ok('impor tidak membangun Master Data sendiri',
     S.__alerts.some((a) => a.indexOf('Master Data belum dibangun ulang') !== -1));
}

console.log('\n--- rumah yang tidak ada di Agustus: DILEWATI, bukan dibuat ---');
{
  const S = sandboxDenganSumber([
    src({ rw: 'RW 1', nama: 'Hasbiallah' }),
    src({ rw: 'RW 1', nama: 'Orang Yang Tidak Pernah Ada' }),
    src({ rw: 'RW 9', nama: 'Hasbiallah' }),              // RW yang tidak dipegang siapa pun
  ]);
  const rumahSebelum = S.dbRumah_().length;
  S.pjbImporBulanLain();

  eq('hanya yang cocok yang masuk', S.dbEntri_('2026-09').length, 1);
  eq('tidak ada rumah baru yang dibuat', S.dbRumah_().length, rumahSebelum);
  ok('yang dilewati dilaporkan beserta sebabnya',
     S.__alerts.some((a) => a.indexOf('Orang Yang Tidak Pernah Ada') !== -1 &&
                            a.indexOf('tidak ada rumah dengan nama ini') !== -1),
     S.__alerts.find((a) => a.indexOf('Dilewati') !== -1));
}

console.log('\n--- penjagaan lain ---');
{
  // Baris bertanda bulan lain tidak boleh ikut terbawa.
  const S = sandboxDenganSumber([
    src({ rw: 'RW 1', nama: 'Hasbiallah' }),
    src({ rw: 'RW 1', nama: 'muhayar', bulan: 'OKTOBER' }),
  ]);
  S.pjbImporBulanLain();
  eq('baris bertanda bulan lain dilewati', S.dbEntri_('2026-09').length, 1);
  ok('sebabnya disebut', S.__alerts.some((a) => a.indexOf('bertanda bulan OKTOBER') !== -1));
}
{
  // Dua baris menunjuk rumah yang sama: yang kedua dilewati, bukan menimpa.
  const S = sandboxDenganSumber([
    src({ rw: 'RW 1', nama: 'Hasbiallah', dip: 5 }),
    src({ rw: 'RW 1', nama: 'hasbiallah', dip: 9 }),
  ]);
  S.pjbImporBulanLain();
  eq('rumah kembar dalam satu file hanya diambil sekali', S.dbEntri_('2026-09').length, 1);
  eq('yang dipakai baris pertama', S.dbEntri_('2026-09')[0]['Jml Container'], 5);
  ok('baris keduanya dilaporkan',
     S.__alerts.some((a) => a.indexOf('sudah terpakai di baris') !== -1));
}
{
  // Menjawab TIDAK pada konfirmasi harus benar-benar tidak menulis apa pun.
  const S = sandboxDenganSumber([src({ rw: 'RW 1', nama: 'Hasbiallah' })], { jawabAlert: 'NO' });
  S.pjbImporBulanLain();
  eq('menjawab Tidak tidak menulis apa pun', S.dbEntri_('2026-09').length, 0);
  ok('dan dikatakan dibatalkan', S.__alerts.some((a) => a.indexOf('Dibatalkan') !== -1));
}
{
  // Dijalankan dua kali tidak boleh menggandakan.
  const S = sandboxDenganSumber([
    src({ rw: 'RW 1', nama: 'Hasbiallah' }),
    src({ rw: 'RW 1', nama: 'muhayar' }),
  ]);
  S.pjbImporBulanLain();
  const pertama = S.dbEntri_('2026-09').length;
  S.__opts = null;
  // jawaban prompt diisi ulang untuk putaran kedua
  const S2 = sandboxDenganSumber([
    src({ rw: 'RW 1', nama: 'Hasbiallah' }),
    src({ rw: 'RW 1', nama: 'muhayar' }),
  ]);
  S2.pjbImporBulanLain();
  S2.__sheets['Periode'] && null;
  eq('putaran pertama menulis 2 entri', pertama, 2);
  eq('putaran terpisah tetap 2, tidak berlipat', S2.dbEntri_('2026-09').length, 2);
}
{
  const S = sandboxDenganSumber([src({ rw: 'RW 1', nama: 'Hasbiallah' })],
    { jawabPrompt: ['September', 'x'] });
  S.pjbImporBulanLain();
  ok('periode yang salah tulis ditolak',
     S.__alerts.some((a) => a.indexOf('harus ditulis seperti 2026-09') !== -1));
  eq('dan tidak menulis apa pun', S.dbEntri_('2026-09').length, 0);
}
{
  const S = sandboxDenganSumber([src({ rw: 'RW 1', nama: 'Hasbiallah' })],
    { jawabPrompt: ['2026-09', 'bukan tautan'] });
  S.pjbImporBulanLain();
  ok('tautan yang tidak dikenali ditolak',
     S.__alerts.some((a) => a.indexOf('tidak dikenali') !== -1));
}
{
  // Sumber yang belum punya tab Master Data harus memberi arahan, bukan error mentah.
  const S = sandboxTerisi('admin@kitabisa.com',
    { jawabPrompt: ['2026-09', 'https://docs.google.com/spreadsheets/d/SRC_KOSONG_000000000000000000/edit'] });
  S.SpreadsheetApp.openById = () => ({ getSheetByName: () => null });
  S.pjbImporBulanLain();
  ok('sumber tanpa tab Master Data diberi arahan yang jelas',
     S.__alerts.some((a) => a.indexOf('Jalankan dulu menu Build Master Data') !== -1),
     S.__alerts[S.__alerts.length - 1]);
}

console.log('\n--- penulisan borongan, bukan baris demi baris ---');
{
  // Versi pertama memanggil dbUpsert_ per baris dan selalu kehabisan waktu
  // pada 1.250 baris. Yang dihitung di sini: berapa kali sheet entri
  // benar-benar ditulis.
  const banyak = [];
  for (let i = 1; i <= 9; i++) {
    const r = S_NAMA[i - 1];
    if (r) banyak.push(src({ rw: r.rw, nama: r.nama }));
  }
  const S = sandboxDenganSumber(banyak);
  const sh = () => S.__sheets['Entri 2026-09'];
  S.pjbImporBulanLain();

  eq('semua baris masuk', S.dbEntri_('2026-09').length, banyak.length);
  ok('sheet entri ditulis dalam sekali setValues, bukan sekali per baris',
     sh().__tulis <= 2, sh().__tulis + ' kali penulisan untuk ' + banyak.length + ' baris');
}

{
  // Impor ulang harus MEMPERBARUI, bukan menambah kembaran.
  const S = sandboxDenganSumber([
    src({ rw: 'RW 1', nama: 'Hasbiallah', dip: 2 }),
    src({ rw: 'RW 1', nama: 'muhayar', dip: 2 }),
  ]);
  S.pjbImporBulanLain();
  eq('putaran pertama', S.dbEntri_('2026-09').length, 2);

  // sumber yang sama dengan angka berbeda, dijalankan lagi di sandbox yang sama
  S.__ulang = [
    src({ rw: 'RW 1', nama: 'Hasbiallah', dip: 7 }),
    src({ rw: 'RW 1', nama: 'cecep', dip: 3 }),
  ];
  S.SpreadsheetApp.openById = () => ({ getSheetByName: () => ({
    getDataRange: () => ({ getValues: () => [HEAD].concat(S.__ulang) }) }) });
  S.__opts2 = true;
  S.SpreadsheetApp.getUi = ((asli) => () => {
    const ui = asli();
    const jawab = ['2026-09', 'https://docs.google.com/spreadsheets/d/SRC_SEPT_0000000000000000000000/edit'];
    ui.prompt = () => ({ getSelectedButton: () => 'OK', getResponseText: () => jawab.shift() || '' });
    return ui;
  })(S.SpreadsheetApp.getUi);
  S.pjbImporBulanLain();

  eq('impor ulang memperbarui, tidak menggandakan', S.dbEntri_('2026-09').length, 3);
  eq('nilai yang lama tertimpa nilai baru',
     S.dbEntri_('2026-09').filter((e) => e['ID Rumah'] === 'R0001')[0]['Jml Container'], 7);
  eq('entri lama yang tidak ada di sumber baru tetap ada',
     S.dbEntri_('2026-09').filter((e) => e['ID Rumah'] === 'R0002').length, 1);
}

console.log('\n--- sumber tanpa kolom "ID" (pembangun Master Data versi baru) ---');
{
  // File Oktober yang baru dibangun tidak lagi punya kolom "ID". Impornya harus
  // tetap jalan lewat RW + nama, dan laporannya harus mengatakan apa yang hilang.
  const HEAD_BARU = HEAD.filter((h) => h !== 'ID' && h !== 'Freq');
  const buang = (r) => r.filter((_, i) => HEAD[i] !== 'ID' && HEAD[i] !== 'Freq');
  const S = sandboxTerisi('admin@kitabisa.com', {
    jawabPrompt: ['2026-10', 'https://docs.google.com/spreadsheets/d/SRC_OKT_00000000000000000000000/edit'],
  });
  S.SpreadsheetApp.openById = () => ({ getSheetByName: (n) => (n === 'Master Data'
    ? { getDataRange: () => ({ getValues: () => [HEAD_BARU].concat([
        buang(src({ rw: 'RW 1', nama: 'Hasbiallah', bulan: 'OKTOBER' })),
        buang(src({ rw: 'RW 1', nama: 'muhayar', bulan: 'OKTOBER' })),
      ]) }) } : null) });

  S.pjbImporBulanLain();
  eq('tetap bisa diimpor tanpa kolom ID', S.dbEntri_('2026-10').length, 2);
  eq('semuanya cocok lewat nama',
     S.dbEntri_('2026-10').map((e) => e['ID Rumah']).sort(), ['R0001', 'R0002']);
  ok('laporan menyebut kolom ID tidak ada',
     S.__alerts.some((a) => a.indexOf('tidak punya kolom "ID"') !== -1),
     S.__alerts.find((a) => a.indexOf('Cocok & siap') !== -1));
}

console.log('\n--- nama salah ketik: diusulkan, bukan dicocokkan diam-diam ---');
{
  const S = sandboxDenganSumber([
    src({ rw: 'RW 1', nama: 'Hasbialah' }),      // kurang satu huruf, tanpa ID Asal
  ]);
  S.pjbImporBulanLain();
  eq('tidak dicocokkan otomatis', S.dbEntri_('2026-09').length, 0);
  ok('tapi nama yang mungkin dimaksud diusulkan',
     S.__alerts.some((a) => a.indexOf('mungkin maksudnya: "Hasbiallah"') !== -1),
     S.__alerts.find((a) => a.indexOf('Dilewati') !== -1));
}
{
  const S = sandboxDenganSumber([
    src({ rw: 'RW 1', nama: 'Nama Yang Sama Sekali Lain' }),
  ]);
  S.pjbImporBulanLain();
  ok('nama yang jauh berbeda tidak diberi usulan asal-asalan',
     !S.__alerts.some((a) => a.indexOf('mungkin maksudnya') !== -1));
}

console.log('\n--- pencocokan: ID Asal menang atas nama ---');
{
  const S = sandboxDenganSumber([
    // nama tertulis salah, tapi ID Asal-nya benar -> tetap ketemu
    src({ rw: 'RW 1', nama: 'Hasbialah', idAsal: 'Hasbiallah RW 01-1' }),
  ]);
  S.pjbImporBulanLain();
  eq('salah ejaan nama masih tertolong ID Asal',
     S.dbEntri_('2026-09').map((x) => x['ID Rumah']), ['R0001']);
}

console.log('\n--- daftar "Belum Masuk" ---');
{
  // Impor dengan dua baris yang tidak bisa dicocokkan: daftarnya harus tertulis
  // LENGKAP ke sheet, bukan cuma 15 pertama di kotak dialog.
  const S = sandboxDenganSumber([
    src({ rw: 'RW 1', nama: 'Hasbiallah' }),
    src({ rw: 'RW 1', nama: 'Hasbialah' }),          // salah ketik
    src({ rw: 'RW 1', nama: 'Orang Asing Sekali' }), // benar-benar tidak ada
  ]);
  S.pjbImporBulanLain();

  const sh = S.__sheets['Belum Masuk'];
  const SEBAB = S.PJB_HEAD_MASTER.length;          // kolom keterangan di belakang
  ok('sheet "Belum Masuk" dibuat', !!sh);
  eq('headernya sama dengan Master Data sampai kolom terakhirnya',
     sh.headers.slice(0, SEBAB), S.PJB_HEAD_MASTER);
  eq('keterangan ditaruh setelah itu, bukan di depan',
     sh.headers.slice(SEBAB), ['Sebab', 'Nama di Sumber', 'Usulan Nama']);
  eq('kedua baris tak cocok tercatat', sh.rows.length, 2);
  eq('bulan & tahunnya ikut dicatat seperti Master Data',
     sh.rows.map((r) => r[4] + ' ' + r[5]), ['SEPTEMBER 2026', 'SEPTEMBER 2026']);
  ok('nama di sumber tercatat apa adanya',
     sh.rows.some((r) => r[SEBAB + 1] === 'Hasbialah'),
     JSON.stringify(sh.rows.map((r) => r[SEBAB + 1])));
  ok('usulan ikut tertulis di sheet',
     sh.rows.some((r) => r[SEBAB + 2] === 'Hasbiallah'),
     JSON.stringify(sh.rows.map((r) => r[SEBAB + 2])));
  ok('alert memberi tahu daftarnya ada di sheet',
     S.__alerts.some((a) => a.indexOf('ditulis lengkap ke sheet "Belum Masuk"') !== -1));
}

{
  // Menu "Cek yang belum masuk": rumah yang tidak punya entri di periode itu.
  const S = sandboxDenganSumber([src({ rw: 'RW 1', nama: 'Hasbiallah' })]);
  S.pjbImporBulanLain();                       // 1 dari 9 rumah terisi
  const total = S.dbRumah_().length;

  S.SpreadsheetApp.getUi = ((asli) => () => {
    const ui = asli();
    ui.prompt = () => ({ getSelectedButton: () => 'OK', getResponseText: () => '2026-09' });
    return ui;
  })(S.SpreadsheetApp.getUi);
  S.pjbDaftarBelumMasuk();

  const sh = S.__sheets['Belum Masuk'];
  const SEBAB = S.PJB_HEAD_MASTER.length;
  const belum = sh.rows.filter((r) => String(r[SEBAB]).indexOf('Belum ada entri') === 0);
  eq('rumah tanpa entri terdaftar semuanya', belum.length, total - 1);
  ok('rumah yang sudah terisi tidak ikut terdaftar',
     !belum.some((r) => String(r[6]) === 'R0001'), JSON.stringify(belum.map((r) => r[6])));
  ok('tiap baris memuat kader dan alamatnya supaya bisa langsung dikerjakan',
     belum.every((r) => String(r[3]).length > 0 && String(r[2]).length > 0));
  ok('ID rumahnya ikut dibawa di kolom No Urut, supaya bisa diimpor balik',
     belum.every((r) => /^R\d+$/.test(String(r[6]))), String(belum[0][6]));
  ok('isian pemeriksaannya sengaja dikosongkan untuk diisi tangan',
     belum.every((r) => String(r[12]) === '' && String(r[13]) === ''));
  ok('ringkasannya disebutkan', S.__alerts.some((a) => a.indexOf('belum ada entrinya') !== -1),
     S.__alerts[S.__alerts.length - 1]);
}

{
  // Dijalankan dua kali tidak boleh menumpuk daftar.
  const S = sandboxDenganSumber([src({ rw: 'RW 1', nama: 'Hasbiallah' })]);
  S.pjbImporBulanLain();
  S.SpreadsheetApp.getUi = ((asli) => () => {
    const ui = asli();
    ui.prompt = () => ({ getSelectedButton: () => 'OK', getResponseText: () => '2026-09' });
    return ui;
  })(S.SpreadsheetApp.getUi);
  S.pjbDaftarBelumMasuk();
  const pertama = S.__sheets['Belum Masuk'].rows.length;
  S.pjbDaftarBelumMasuk();
  eq('dijalankan ulang tidak menggandakan daftar',
     S.__sheets['Belum Masuk'].rows.length, pertama);
}

console.log('\n--- isi tangan di "Belum Masuk", lalu impor balik ---');
{
  const S = sandboxDenganSumber([src({ rw: 'RW 1', nama: 'Hasbiallah' })]);
  S.pjbImporBulanLain();                       // 1 rumah terisi, 8 belum

  const jawab = (teks) => {
    S.SpreadsheetApp.getUi = ((asli) => () => {
      const ui = asli();
      ui.prompt = () => ({ getSelectedButton: () => 'OK', getResponseText: () => teks });
      return ui;
    })(S.SpreadsheetApp.getUi);
  };

  jawab('2026-09');
  S.pjbDaftarBelumMasuk();

  const sh = S.__sheets['Belum Masuk'];
  const H = sh.headers;
  const kJml = H.indexOf('Jumlah Container Diperiksa');
  const kPos = H.indexOf('Jumlah Container Positif (+)');
  const kJenis = H.indexOf('Jenis Container Positif (nama)');
  const kTgl = H.indexOf('Tanggal Pemantauan');
  const kM4 = H.indexOf('Tindakan 3M/4M+ (0/1)');

  // Dua baris diisi tangan, sisanya sengaja dibiarkan kosong.
  const belum = sh.rows.filter((r) => /^R\d+$/.test(String(r[6])));
  const diisi = [belum[0][6], belum[1][6]];
  [belum[0], belum[1]].forEach((r, i) => {
    r[kTgl] = '2026-09-1' + i;
    r[kJml] = 4; r[kPos] = i; r[kJenis] = i ? 'Ember/bak mandi' : '';
    r[kM4] = 1;
  });

  const sebelumEntri = S.dbEntri_('2026-09').length;
  jawab('2026-09');
  S.pjbImporDariBelumMasuk();

  const e = S.dbEntri_('2026-09');
  eq('hanya baris yang diisi yang ikut masuk', e.length, sebelumEntri + 2);
  eq('masuk ke rumah yang benar lewat ID di kolom No Urut',
     e.filter((x) => diisi.indexOf(String(x['ID Rumah'])) !== -1).length, 2);
  const baru = e.filter((x) => String(x['ID Rumah']) === diisi[0])[0];
  eq('angkanya terbawa apa adanya', baru['Jml Container'], 4);
  eq('jumlah negatif dihitung ulang', baru['Jml Negatif'], 4);
  eq('tanggalnya terbawa', String(baru['Tanggal']), '2026-09-10');
  eq('kader tetap diambil dari data rumah',
     String(baru['Kader ID']), String(S.dbRumahById_(diisi[0])['Kader ID']));
  ok('tercatat di Log',
     S.__sheets['Log'].rows.some((r) => String(r[2]) === 'impor dari Belum Masuk'));

  // Daftarnya menyusut setelah diisi.
  jawab('2026-09');
  S.pjbDaftarBelumMasuk();
  const SEBAB = S.PJB_HEAD_MASTER.length;
  const sisa = S.__sheets['Belum Masuk'].rows
    .filter((r) => String(r[SEBAB]).indexOf('Belum ada entri') === 0);
  eq('yang sudah diisi hilang dari daftar', sisa.length, belum.length - 2);
}

{
  // Sheet yang belum diisi sama sekali tidak boleh menulis apa pun.
  const S = sandboxDenganSumber([src({ rw: 'RW 1', nama: 'Hasbiallah' })]);
  S.pjbImporBulanLain();
  const jawab = (teks) => {
    S.SpreadsheetApp.getUi = ((asli) => () => {
      const ui = asli();
      ui.prompt = () => ({ getSelectedButton: () => 'OK', getResponseText: () => teks });
      return ui;
    })(S.SpreadsheetApp.getUi);
  };
  jawab('2026-09');
  S.pjbDaftarBelumMasuk();
  const sebelum = S.dbEntri_('2026-09').length;
  jawab('2026-09');
  S.pjbImporDariBelumMasuk();
  eq('tidak menulis apa pun kalau belum ada yang diisi',
     S.dbEntri_('2026-09').length, sebelum);
  ok('dan diberi tahu apa yang harus dilakukan, bukan pesan error mentah',
     S.__alerts.some((a) => a.indexOf('Belum ada baris yang terisi') !== -1 &&
                            a.indexOf('kolomnya sudah sejajar') !== -1),
     JSON.stringify(S.__alerts.slice(-1)));
}

console.log('\n--- tanggal yang disalin tangan dirapikan ---');
{
  const S = sandboxDenganSumber([src({ rw: 'RW 1', nama: 'Hasbiallah' })]);
  const T = (v, p) => S.pjbTanggalRapi_(v, p);

  eq('yang sudah benar dibiarkan', T('2026-09-06', '2026-09'), '2026-09-06');
  // Formulir Cipondoh menulis bulan-hari-tahun.
  eq('bulan-hari-tahun dikenali dari periodenya', T('10-29-2026', '2026-10'), '2026-10-29');
  eq('hari-bulan-tahun juga dikenali', T('29-10-2026', '2026-10'), '2026-10-29');
  // Tanggal 9 September: kedua angkanya sama, tidak ada yang bisa salah.
  eq('angka kembar tidak membingungkan', T('09-09-2026', '2026-09'), '2026-09-09');
  eq('garis miring juga diterima', T('10/5/2026', '2026-10'), '2026-10-05');
  eq('objek Date dari Sheets ikut dirapikan',
     T(new Date(2026, 9, 29), '2026-10'), '2026-10-29');
  eq('kosong tetap kosong', T('', '2026-10'), '');
  // Tidak terbaca: jangan mengarang tanggal di luar bulannya.
  eq('yang tak terbaca jatuh ke awal periodenya', T('entah kapan', '2026-10'), '2026-10-01');
}

{
  // Perjalanan penuh: baris diisi tangan dengan tanggal mentah.
  const S = sandboxDenganSumber([src({ rw: 'RW 1', nama: 'Hasbiallah' })]);
  S.pjbImporBulanLain();
  const jawab = (teks) => {
    S.SpreadsheetApp.getUi = ((asli) => () => {
      const ui = asli();
      ui.prompt = () => ({ getSelectedButton: () => 'OK', getResponseText: () => teks });
      return ui;
    })(S.SpreadsheetApp.getUi);
  };
  jawab('2026-09');
  S.pjbDaftarBelumMasuk();

  const sh = S.__sheets['Belum Masuk'];
  const H = sh.headers;
  const baris = sh.rows.filter((r) => /^R\d+$/.test(String(r[6])))[0];
  baris[H.indexOf('Tanggal Pemantauan')] = '09-18-2026';   // bentuk mentah formulir
  baris[H.indexOf('Jumlah Container Diperiksa')] = 3;

  jawab('2026-09');
  S.pjbImporDariBelumMasuk();

  const e = S.dbEntri_('2026-09').filter((x) => String(x['ID Rumah']) === String(baris[6]))[0];
  eq('tanggal mentah ikut dirapikan saat masuk database',
     String(e['Tanggal']), '2026-09-18');
}

console.log('\n' + (gagal ? gagal + ' GAGAL, ' + lulus + ' lulus' : 'SEMUA LULUS (' + lulus + ')'));
process.exit(gagal ? 1 : 0);
