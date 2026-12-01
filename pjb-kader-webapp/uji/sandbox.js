/**
 * Menjalankan berkas .gs sungguhan di Node dengan tiruan layanan Apps Script.
 *
 * Harness ini sengaja disimpan DI DALAM repo. Versi sebelumnya hidup di folder
 * sementara dan ikut terhapus saat folder itu dibersihkan — seluruh ujinya
 * hilang begitu saja.
 */
const fs = require('fs');
const vm = require('vm');
const path = require('path');

const DIR = path.join(__dirname, '..');
const BERKAS = ['Config.gs', 'Db.gs', 'Api.gs', 'Foto.gs', 'MasterData.gs', 'Setup.gs', 'Bersihkan.gs', 'ImporBulan.gs'];

/** Sheets diam-diam mengubah teks berbentuk tanggal/angka; itu ikut ditirukan
 *  supaya bug seperti periode "2026-11" -> tanggal ketahuan di sini. */
function paksaTipe(v, kolomTeks) {
  if (kolomTeks || typeof v !== 'string') return v;
  let m;
  if ((m = v.match(/^(\d{4})-(\d{1,2})$/))) return new Date(+m[1], +m[2] - 1, 1);
  if (/^\d+$/.test(v) && !/^0\d/.test(v) === false) return Number(v);
  return v;
}

function buatSheet(nama, headers) {
  const diri = {
    nama,
    headers: (headers || []).slice(),
    rows: [],
    kolomTeks: {},
    getName: () => diri.nama,
    getMaxRows: () => Math.max(1000, diri.rows.length + 1),
    getLastRow: () => {
      let n = 0;
      diri.rows.forEach((r, i) => { if (r && r.some((x) => x !== '' && x != null)) n = i + 2; });
      return diri.headers.length ? Math.max(1, n) : n;
    },
    getLastColumn: () => diri.headers.length,
    setFrozenRows: () => diri,
    clear: () => { diri.rows = []; return diri; },
    appendRow: (row) => { diri.rows.push(row.slice()); return diri; },
    deleteRow: (n) => { diri.rows.splice(n - 2, 1); return diri; },
    getDataRange: () => diri.getRange(1, 1, diri.getLastRow(), diri.headers.length),
    getRange(r, c, nr = 1, nc = 1) {
      return {
        setNumberFormat(f) {
          if (f === '@') for (let k = 0; k < nc; k++) diri.kolomTeks[c + k] = true;
          return this;
        },
        setFontWeight: () => this,
        getValues() {
          const out = [];
          for (let i = 0; i < nr; i++) {
            const idx = r + i;
            const src = idx === 1 ? diri.headers : (diri.rows[idx - 2] || []);
            const baris = [];
            for (let k = 0; k < nc; k++) baris.push(src[c - 1 + k] === undefined ? '' : src[c - 1 + k]);
            out.push(baris);
          }
          return out;
        },
        setValues(v) {
          if (r > 1) diri.__tulis = (diri.__tulis || 0) + 1;   // dihitung untuk uji borongan
          v.forEach((row, i) => {
            const idx = r + i;
            if (idx === 1) { diri.headers = row.slice(); return; }
            while (diri.rows.length < idx - 1) diri.rows.push([]);
            const tujuan = diri.rows[idx - 2] || [];
            row.forEach((val, k) => { tujuan[c - 1 + k] = paksaTipe(val, diri.kolomTeks[c + k]); });
            diri.rows[idx - 2] = tujuan;
          });
          return this;
        },
        clearContent() { for (let i = 0; i < nr; i++) diri.rows[r + i - 2] = []; return this; },
      };
    },
  };
  return diri;
}

function buatSandbox(opts = {}) {
  const sheets = {};
  const props = {};
  const cache = {};
  const alerts = [];
  const HEAD = {};

  const ss = {
    getId: () => 'DB',
    getSheetByName: (n) => sheets[n] || null,
    insertSheet: (n) => (sheets[n] = buatSheet(n, HEAD[n] || [])),
    getSheets: () => Object.keys(sheets).map((k) => sheets[k]),
    deleteSheet: (sh) => { delete sheets[sh.getName()]; },
  };

  const sandbox = {
    console,
    SpreadsheetApp: {
      getActiveSpreadsheet: () => ss,
      openById: (id) => (opts.sumber && opts.sumber[id]) ||
        (() => { throw new Error('no access'); })(),
      getUi: () => ({
        alert: (...a) => {
          alerts.push(a.length > 1 ? a.slice(0, -1).join('\n') : a[0]);
          return opts.jawabAlert || 'YES';
        },
        prompt: () => ({
          getSelectedButton: () => (opts.batalPrompt ? 'CANCEL' : 'OK'),
          // Beberapa fungsi bertanya lebih dari sekali, jadi jawabannya boleh
          // berupa daftar yang dipakai berurutan.
          getResponseText: () => (Array.isArray(opts.jawabPrompt)
            ? (opts.jawabPrompt.shift() || '') : (opts.jawabPrompt || '')),
        }),
        Button: { OK: 'OK', CANCEL: 'CANCEL', YES: 'YES', NO: 'NO' },
        ButtonSet: { OK_CANCEL: 1, YES_NO: 2 },
      }),
    },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (k) => (k in props ? props[k] : null),
        setProperty: (k, v) => { props[k] = v; },
        deleteProperty: (k) => { delete props[k]; },
        getProperties: () => Object.assign({}, props),
      }),
    },
    CacheService: {
      getScriptCache: () => ({
        get: (k) => (k in cache ? cache[k] : null),
        put: (k, v) => { cache[k] = v; },
      }),
    },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    Session: { getActiveUser: () => ({ getEmail: () => opts.email || '' }) },
    DriveApp: (() => {
      const berkas = {};
      function folder(n) {
        return {
          getId: () => n,
          getName: () => n,
          getFoldersByName: (nm) => {
            const anak = n + '/' + nm;
            let dipakai = false;
            return { hasNext: () => !dipakai, next: () => { dipakai = true; return folder(anak); } };
          },
          createFolder: (nm) => folder(n + '/' + nm),
          createFile: (b) => {
            const id = 'FILE' + (Object.keys(berkas).length + 1);
            berkas[id] = { nama: b._n || 'f', induk: n };
            return {
              getUrl: () => 'https://drive.google.com/file/d/' + id + '/view',
              setSharing() {},
            };
          },
        };
      }
      return {
        getRootFolder: () => folder('root'),
        getFolderById: (id) => folder(id),
        getFileById: (id) => ({
          getName: () => (berkas[id] || {}).nama || 'f',
          getThumbnail: () => ({ getBytes: () => [1, 2, 3], getContentType: () => 'image/png' }),
        }),
        Access: { DOMAIN_WITH_LINK: 'dom' }, Permission: { VIEW: 'view' },
      };
    })(),
    ScriptApp: { getProjectTriggers: () => [], getService: () => ({ getUrl: () => 'https://x' }) },
    Utilities: {
      formatDate: (d, tz, fmt) => {
        // Node berjalan di UTC; Apps Script memakai zona yang diminta.
        const OFFSET = { 'Asia/Jakarta': 7 };
        const jam = OFFSET[tz];
        const t = jam === undefined ? d : new Date(d.getTime() + jam * 3600000);
        const p = (n) => String(n).padStart(2, '0');
        const Y = jam === undefined ? t.getFullYear() : t.getUTCFullYear();
        const M = (jam === undefined ? t.getMonth() : t.getUTCMonth()) + 1;
        return fmt === 'yyyy-MM' ? `${Y}-${p(M)}`
          : `${Y}-${p(M)}-${p(jam === undefined ? t.getDate() : t.getUTCDate())}`;
      },
      base64Decode: (s) => Buffer.from(s, 'base64').toJSON().data,
      base64Encode: (b) => Buffer.from(b.map((x) => (x + 256) % 256)).toString('base64'),
      newBlob: (bytes, type, nama) => ({ getBytes: () => bytes, setName(n) { this._n = n; return this; },
                                         getName: () => nama }),
      computeDigest: (alg, bytes) => require('crypto').createHash('sha256')
        .update(Buffer.from(bytes)).digest().toJSON().data.map((b) => (b > 127 ? b - 256 : b)),
      DigestAlgorithm: { SHA_256: 'sha256' },
    },
  };

  vm.createContext(sandbox);
  BERKAS.forEach((f) => vm.runInContext(fs.readFileSync(path.join(DIR, f), 'utf8'), sandbox));

  HEAD[sandbox.SH_KADER] = sandbox.PJB_HEAD_KADER;
  HEAD[sandbox.SH_RUMAH] = sandbox.PJB_HEAD_RUMAH;
  HEAD[sandbox.SH_PERIODE] = sandbox.PJB_HEAD_PERIODE;
  HEAD[sandbox.SH_FOTO] = sandbox.PJB_HEAD_FOTO;
  HEAD[sandbox.SH_LOG] = sandbox.PJB_HEAD_LOG;

  sandbox.__sheets = sheets;
  sandbox.__alerts = alerts;
  sandbox.__props = props;
  return sandbox;
}

/** Database terisi hasil impor Agustus, seperti keadaan sungguhan. */
function sandboxTerisi(email, extra = {}) {
  const head = ['Kota/Kabupaten','Kelurahan','RW','Nama Kader','Bulan','Tahun','No Urut (asal form)',
    'Tanggal Pemantauan','Tanggal Mentah (asli)','Nama Pemilik Rumah/Bangunan','Alamat (Jalan/Blok/No)',
    'ID','Freq','RT','Jumlah Container Diperiksa','Jumlah Container Positif (+)',
    'Jumlah Container Negatif (-)','Kode Jenis Container Positif Jentik','Jenis Container Positif (nama)',
    'Bangunan Negatif (-) Jentik','Tindakan 3M/4M+ (0/1)','Tindakan Larvasidasi (0/1)',
    'Pengelolaan Sampah (0/1)','Kerja Bakti (K3) (0/1)','Status Foto','Link Foto','Sheet Asal'];
  const r = (rw, kader, nama, rt, dip, pos) =>
    ['Tangerang','Cipondoh',rw,kader,'AGUSTUS','2026','1','2026-08-03','03-08-2026',nama,'cipondoh',
     nama+' '+rw+'-1','1',rt,dip,pos,dip-pos,'',pos?'Ember/bak mandi':'',pos?0:1,1,0,0,0,'Ada foto','https://x','RW 1'];

  const baris = [head];
  ['Hasbiallah','Muhayar','Cecep','Ali Idrus','Wardah'].forEach((n, i) =>
    baris.push(r('RW 01','Yanti Yulianti', n, String((i % 3) + 1), 1 + (i % 4), i === 0 ? 1 : 0)));
  ['Hayati','Asih Sekar Arum'].forEach((n) => baris.push(r('RW 01','Perawati', n, '2', 2, 0)));
  baris.push(r('RW 10','Elisa Damayanti','Toharudin','5',1,0));
  baris.push(r('RW 13','Elisa Damayanti','Satria','3',2,0));

  const S = buatSandbox(Object.assign({
    email,
    sumber: { '1vmWrnQe1Pfin0cfukN-JnJBqcCP7F_s_g3DLUWRYrUA':
              { getSheetByName: () => ({ getDataRange: () => ({ getValues: () => baris }) }) } },
  }, extra));
  S.pjbSiapkanDatabase();
  S.pjbImporAgustus();
  return S;
}

module.exports = { buatSandbox, sandboxTerisi };
