/**
 * Uji keamanan data: langkah pemeliharaan TIDAK BOLEH mengubah apa pun yang
 * sudah diisi kader.
 *
 * Kader sudah mengisi sebulan penuh. Jadi yang diuji di sini bukan "fungsinya
 * jalan", tapi yang sebaliknya: setelah dijalankan, seluruh isi sheet Entri,
 * Rumah, Kader, Periode, dan FotoIndex harus SAMA PERSIS seperti sebelumnya.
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

/** Potret seluruh isi sheet, apa adanya. */
function potret(S, nama) {
  const sh = S.__sheets[nama];
  if (!sh) return null;
  return JSON.stringify({ headers: sh.headers, rows: sh.rows });
}
// Periode diuji terpisah: "Perbaiki periode" memang MENGURUTKAN ULANG
// barisnya (terlama di atas). Isinya tidak berubah, hanya urutannya.
const SHEET_DATA = ['Kader', 'Rumah', 'FotoIndex', 'Entri 2026-08', 'Entri 2026-11'];
function potretSemua(S) {
  const out = {};
  SHEET_DATA.forEach((n) => { out[n] = potret(S, n); });
  return out;
}
function bandingkan(label, sebelum, sesudah) {
  SHEET_DATA.forEach((n) => {
    ok(label + ' — sheet "' + n + '" tidak berubah', sebelum[n] === sesudah[n],
       sebelum[n] === sesudah[n] ? undefined : 'BERUBAH');
  });
}

/** Isi sheet sama persis walau urutan barisnya boleh berbeda. */
function isiSama(S, nama, sebelum) {
  const urut = (p) => JSON.parse(p).rows.map((r) => JSON.stringify(r)).sort().join('\n');
  return urut(sebelum[nama]) === urut(potret(S, nama));
}

/** Database sehat berisi sebulan isian kader. */
function databaseTerisi() {
  const S = sandboxTerisi('admin@kitabisa.com',
    { jawabPrompt: ['Perawati', 'Perawati Ningsih'] });
  S.pjbPeriodeSekarang_ = () => '2026-11';
  const k = S.dbKader_().filter((x) => x.Nama === 'Yanti Yulianti')[0];
  const pin = String(k.PIN);

  S.dbRumah_().filter((r) => String(r['Kader ID']) === String(k.ID)).forEach((r, i) => {
    const foto = S.apiUnggahFoto({
      kaderId: k.ID, pin, idRumah: r['ID Rumah'], periode: '2026-11',
      dataUrl: 'data:image/jpeg;base64,' + Buffer.from('foto' + i).toString('base64'),
      nama: 'f' + i + '.jpg', ukuran: 1000, sidik: 'sidik-' + i,
    });
    S.apiSimpanEntri({
      kaderId: k.ID, pin, periode: '2026-11', idRumah: r['ID Rumah'],
      tanggal: '2026-11-0' + ((i % 9) + 1), bisa: true,
      jenis: ['Ember/bak mandi'], jenisPositif: i === 0 ? ['Ember/bak mandi'] : [],
      adaJentik: i === 0, lain: '', m4: 1, lv: 0, sampah: 1, k3: 0,
      fotoUrl: foto.url, fotoNama: 'f' + i + '.jpg', fotoSidik: foto.sidik, fotoWaktu: '',
    });
  });
  S.pjbBangunMasterData();
  return S;
}

console.log('--- keadaan awal ---');
{
  const S = databaseTerisi();
  ok('ada isian kader November', S.dbEntri_('2026-11').length === 5, S.dbEntri_('2026-11').length + ' entri');
  ok('riwayat Agustus utuh', S.dbEntri_('2026-08').length === 9, S.dbEntri_('2026-08').length + ' entri');
}

console.log('\n--- "Perbaiki periode & sheet entri" pada database yang sudah sehat ---');
{
  const S = databaseTerisi();
  const sebelum = potretSemua(S);
  const periodeSebelum = { Periode: potret(S, 'Periode') };
  S.pjbPerbaikiPeriode();
  bandingkan('perbaiki periode', sebelum, potretSemua(S));
  ok('perbaiki periode — isi sheet "Periode" utuh (hanya urutannya dirapikan)',
     isiSama(S, 'Periode', periodeSebelum), potret(S, 'Periode'));

  // dijalankan dua kali pun tetap tidak mengubah apa pun
  S.pjbPerbaikiPeriode();
  bandingkan('perbaiki periode (2x)', sebelum, potretSemua(S));
  ok('perbaiki periode (2x) — isi sheet "Periode" tetap utuh',
     isiSama(S, 'Periode', periodeSebelum));
}

console.log('\n--- "Bangun Master Data" ---');
{
  const S = databaseTerisi();
  const sebelum = potretSemua(S);
  S.pjbBangunMasterData();
  bandingkan('bangun master data', sebelum, potretSemua(S));
}

console.log('\n--- "Siapkan database" dijalankan ulang ---');
{
  // Menu nomor 1 hanya MEMBUAT sheet yang belum ada; yang sudah ada tidak
  // pernah disentuh. Tetap diuji, karena menu ini duduk persis di sebelah
  // menu impor yang berbahaya.
  const S = databaseTerisi();
  const sebelum = potretSemua(S);
  S.pjbSiapkanDatabase();
  bandingkan('siapkan database', sebelum, potretSemua(S));
}

console.log('\n--- "Ubah nama kader" tidak menyentuh isian kader ---');
{
  const S = databaseTerisi();
  const sebelum = potretSemua(S);
  delete sebelum['Kader'];                       // sheet inilah yang memang diubah
  const entriSebelum = S.dbEntri_('2026-11').length;

  S.pjbUbahNamaKader();   // jawaban prompt disiapkan di databaseTerisi()

  ['Rumah', 'FotoIndex', 'Entri 2026-08', 'Entri 2026-11'].forEach((n) => {
    ok('ubah nama — sheet "' + n + '" tidak berubah', sebelum[n] === potret(S, n));
  });
  ok('entri kader tetap sejumlah semula', S.dbEntri_('2026-11').length === entriSebelum,
     entriSebelum + ' entri');
}

console.log('\n--- membuka periode baru (Desember) ---');
{
  const S = databaseTerisi();
  S.pjbPeriodeSekarang_ = () => '2026-12';        // hari ini Desember
  const sebelum = potretSemua(S);
  const entriNov = S.dbEntri_('2026-11').length;

  const res = S.apiAdminBukaPeriodeBaru('2026-12');
  eq('periode dibuka', res.ok, true);

  ok('2026-12 masuk daftar periode',
     S.dbPeriode_().some((p) => S.pjbPeriodeTeks_(p['Periode']) === '2026-12'));
  ok('sheet "Entri 2026-12" ikut dibuat', !!S.__sheets['Entri 2026-12']);
  eq('dan masih kosong', S.dbEntri_('2026-12').length, 0);

  // Inti permintaannya: kader harus BISA mengisi Desember.
  eq('Desember terbuka untuk kader', S.pjbPeriodeTerkunci_('2026-12'), false);
  eq('Desember jadi bulan yang terbuka lebih dulu saat aplikasi dibuka',
     S.pjbPeriodeDefault_(), '2026-12');

  // November belum boleh ikut terkunci: kader masih punya waktu sampai 1 Januari.
  eq('November masih bisa diperbaiki', S.pjbPeriodeTerkunci_('2026-11'), false);
  eq('Agustus tetap terkunci', S.pjbPeriodeTerkunci_('2026-08'), true);

  bandingkan('buka periode', sebelum, potretSemua(S));
  eq('isian kader November tidak tersentuh', S.dbEntri_('2026-11').length, entriNov);

  // Ditekan dua kali tidak membuat baris kembar.
  S.apiAdminBukaPeriodeBaru('2026-12');
  eq('dibuka dua kali tetap satu baris',
     S.dbPeriode_().filter((p) => S.pjbPeriodeTeks_(p['Periode']) === '2026-12').length, 1);

  // Kader langsung melihatnya, tanpa menunggu cache 6 jam kedaluwarsa.
  const k = S.dbKader_().filter((x) => x.Nama === 'Yanti Yulianti')[0];
  const beranda = S.apiBeranda(k.ID, String(k.PIN), '2026-12');
  eq('beranda kader terbuka di Desember', beranda.periode, '2026-12');
  eq('dan tidak dalam keadaan terkunci', beranda.terkunci, false);
  eq('daftar rumahnya tetap lengkap', beranda.rumah.length,
     S.dbRumah_().filter((r) => String(r['Kader ID']) === String(k.ID)).length);
}

console.log('\n--- menu Impor: dibuktikan memang berbahaya ---');
{
  // Ini BUKAN anjuran menjalankannya. Dibuktikan justru supaya peringatannya
  // punya dasar, bukan sekadar kehati-hatian.
  const S = databaseTerisi();
  const k = S.dbKader_().filter((x) => x.Nama === 'Yanti Yulianti')[0];

  // rumah yang ditambahkan kader lewat tombol "Rumah baru" — rumah seperti
  // inilah yang paling dirugikan, karena tidak ada di spreadsheet sumber.
  const baru = S.apiTambahRumah({
    kaderId: k.ID, pin: String(k.PIN), rw: 'RW 01', nama: 'Rumah Tambahan',
    alamat: 'Jl Baru 1', rt: '1',
  });
  S.apiSimpanEntri({
    kaderId: k.ID, pin: String(k.PIN), periode: '2026-11', idRumah: baru.rumah.id,
    tanggal: '2026-11-20', bisa: false, alasan: 'Rumah kosong',
    jenis: [], jenisPositif: [], adaJentik: false, lain: '',
    m4: 0, lv: 0, sampah: 0, k3: 0, fotoUrl: '', fotoNama: '', fotoSidik: '', fotoWaktu: '',
  });
  const pinSebelum = S.dbKader_().map((x) => String(x.PIN)).join(',');
  S.pjbBangunMasterData();   // baseline dihitung SETELAH rumah tambahan masuk
  const masterSebelum = S.__sheets['Master Data'].rows.length;
  ok('rumah tambahan tercatat dan terisi', !!S.dbRumahById_(baru.rumah.id));

  S.pjbImporAgustus();

  ok('menu Impor MENGHAPUS rumah yang ditambahkan kader',
     !S.dbRumahById_(baru.rumah.id), 'rumah ' + baru.rumah.id + ' masih ada: ' +
     !!S.dbRumahById_(baru.rumah.id));
  ok('menu Impor MENGACAK ULANG seluruh PIN',
     S.dbKader_().map((x) => String(x.PIN)).join(',') !== pinSebelum);

  S.pjbBangunMasterData();
  ok('akibatnya isian rumah itu hilang dari Master Data',
     S.__sheets['Master Data'].rows.length < masterSebelum,
     masterSebelum + ' -> ' + S.__sheets['Master Data'].rows.length + ' baris');
}

console.log('\n' + (gagal ? gagal + ' GAGAL, ' + lulus + ' lulus' : 'SEMUA LULUS (' + lulus + ')'));
process.exit(gagal ? 1 : 0);
