/**
 * Uji penggantian nama kader lewat menu.
 *
 * Yang diuji bukan cuma "namanya berubah", tapi dua jebakan yang membuat
 * mengetik langsung di spreadsheet tidak bisa diandalkan:
 *   · cache daftar kader (6 jam) harus ikut batal, kalau tidak HP kader masih
 *     memakai nama lama;
 *   · tab Master Data harus dibangun ulang, kalau tidak nama lama kembali
 *     muncul pada pembangunan terjadwal berikutnya.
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
const namaMaster = (S) => S.__sheets['Master Data'].rows.map((r) => r[3]);

console.log('--- ubah nama kader ---');
{
  const S = sandboxTerisi('admin@kitabisa.com', { jawabPrompt: ['Perawati', 'Perawati Ningsih'] });
  S.pjbBangunMasterData();
  ok('sebelum diubah, Master Data memakai nama lama', namaMaster(S).indexOf('Perawati') !== -1);

  // Nama lama sengaja dibaca dulu supaya cache-nya terisi. Inilah keadaan
  // nyata: halaman admin baru saja memuat daftar kader.
  eq('cache terisi nama lama', S.dbKaderById_('K0002')['Nama'], 'Perawati');

  S.pjbUbahNamaKader();

  eq('sheet Kader memakai nama baru', S.dbKaderById_('K0002')['Nama'], 'Perawati Ningsih');
  ok('bacaan berikutnya tidak lagi memakai cache lama',
     S.dbKader_().every((k) => k['Nama'] !== 'Perawati'),
     S.dbKader_().map((k) => k['Nama']).join(', '));
  ok('Master Data ikut dibangun ulang dengan nama baru',
     namaMaster(S).indexOf('Perawati Ningsih') !== -1 && namaMaster(S).indexOf('Perawati') === -1);

  eq('PIN tidak berubah', String(S.dbKaderById_('K0002')['PIN']).length, 4);
  eq('ID tidak berubah', S.dbKaderById_('K0002')['ID'], 'K0002');
  eq('RW tidak berubah', S.dbKaderById_('K0002')['RW'], 'RW 01');
  eq('rumah tetap menempel pada kader yang sama',
     S.dbRumah_().filter((r) => String(r['Kader ID']) === 'K0002').length, 2);
  eq('entri Agustus tetap utuh',
     S.dbEntri_('2026-08').filter((e) => String(e['Kader ID']) === 'K0002').length, 2);
  ok('perubahannya tercatat di Log',
     S.__sheets['Log'].rows.some((r) => String(r[2]) === 'ubah nama kader' &&
       String(r[3]).indexOf('Perawati -> Perawati Ningsih') !== -1),
     JSON.stringify(S.__sheets['Log'].rows.map((r) => r[2])));
}

console.log('\n--- yang harus ditolak ---');
{
  // Kader masuk dengan memilih NAMANYA, jadi dua nama kembar membuat mereka
  // tidak bisa membedakan akunnya sendiri.
  const S = sandboxTerisi('admin@kitabisa.com', { jawabPrompt: ['Perawati', 'Yanti Yulianti'] });
  S.pjbUbahNamaKader();
  eq('nama kembar ditolak', S.dbKaderById_('K0002')['Nama'], 'Perawati');
  ok('alasannya dijelaskan', S.__alerts.some((a) => a.indexOf('Sudah ada kader lain') !== -1),
     S.__alerts[S.__alerts.length - 1]);
}
{
  const S = sandboxTerisi('admin@kitabisa.com', { jawabPrompt: ['Perawati', '   '] });
  S.pjbUbahNamaKader();
  eq('nama kosong ditolak', S.dbKaderById_('K0002')['Nama'], 'Perawati');
}
{
  const S = sandboxTerisi('admin@kitabisa.com', { jawabPrompt: ['Tidak Ada Orangnya', 'X'] });
  S.pjbUbahNamaKader();
  ok('kader yang tidak ada diberi tahu', S.__alerts.some((a) => a.indexOf('tidak ditemukan') !== -1));
}
{
  // Salah ejaan sering terjadi; yang mirip ditawarkan supaya tidak perlu menebak.
  const S = sandboxTerisi('admin@kitabisa.com', { jawabPrompt: ['yanti', 'X'] });
  S.pjbUbahNamaKader();
  ok('ejaan yang kurang pas ditawari nama yang mirip',
     S.__alerts.some((a) => a.indexOf('Yang mirip') !== -1 && a.indexOf('K0001') !== -1));
}
{
  const S = sandboxTerisi('admin@kitabisa.com', { jawabPrompt: ['Perawati', 'Perawati Ningsih'], jawabAlert: 'NO' });
  S.pjbUbahNamaKader();
  eq('menjawab Tidak pada konfirmasi tidak mengubah apa pun',
     S.dbKaderById_('K0002')['Nama'], 'Perawati');
}
{
  const S = sandboxTerisi('admin@kitabisa.com', { jawabPrompt: ['Perawati', 'Perawati Ningsih'], batalPrompt: true });
  S.pjbUbahNamaKader();
  eq('menekan Batal tidak mengubah apa pun', S.dbKaderById_('K0002')['Nama'], 'Perawati');
}

console.log('\n--- dicari lewat ID, dan spasi berlebih ---');
{
  const S = sandboxTerisi('admin@kitabisa.com', { jawabPrompt: ['K0001', '  Yanti   Yuliana  '] });
  S.pjbUbahNamaKader();
  eq('bisa dicari lewat ID', S.dbKaderById_('K0001')['Nama'], 'Yanti Yuliana');
}

console.log('\n' + (gagal ? gagal + ' GAGAL, ' + lulus + ' lulus' : 'SEMUA LULUS (' + lulus + ')'));
process.exit(gagal ? 1 : 0);
