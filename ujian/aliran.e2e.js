/* Ujian aliran dalam pelayar sebenar (Chromium melalui Playwright).
   Jalankan:  node ujian/aliran.e2e.js   (perlu pakej playwright)
   Pilihan:   AXE=/laluan/axe.min.js untuk semakan kebolehcapaian automatik, HANYA=perkataan untuk satu ujian,
              BAHAGIAN=1/3 untuk membahagikan ujian kepada beberapa proses */
const { chromium } = require('playwright');
const assert = require('node:assert/strict'), http = require('node:http'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const AKAR = path.join(__dirname, '..', 'prototaip'), JENIS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.json': 'application/json' };
const R_UJI = require(path.join(AKAR, 'rules.js')), G_UJI = require(path.join(AKAR, 'sync.js'));
const P_UJI = vm.runInNewContext(fs.readFileSync(path.join(AKAR, 'data.js'), 'utf8') + ';Simpanan', { ACD: R_UJI, localStorage: { getItem: () => null, setItem: () => {} }, Date, Math, JSON });
const BackendUji = vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'backend', 'Code.gs'), 'utf8') + ';({ gabungAwan_ })', { JSON, Math, Object, String, Array, Date });
const DATA_CONTOH = JSON.stringify({ ...P_UJI.contoh(), kes: P_UJI.contoh().kes.map(({ contoh, ...k }) => k) });

/* Pelayan ujian: menyajikan fail statik serta titik akhir /segerak yang menjalankan logik gabungan Code.gs */
const bilikAwan = new Map();
const pelayan = http.createServer((q, r) => {
  if (q.method === 'POST' && q.url.startsWith('/segerak')) {
    const bilik = new URL(q.url, 'http://127.0.0.1').searchParams.get('bilik') || 'utama';
    let badan = '';
    q.on('data', d => { badan += d; });
    q.on('end', () => {
      const m = JSON.parse(badan || '{}');
      const rekodBilik = bilikAwan.get(bilik) || { kod: '', negeri: { v: 4, kes: [], padamKes: {} }, terputus: false };
      if (rekodBilik.terputus) return r.writeHead(503).end();
      const kod = String(m.kod || '').trim();
      if (kod.length < 4 || (rekodBilik.kod && rekodBilik.kod !== kod)) {
        r.writeHead(200, { 'content-type': 'application/json; charset=utf-8' });
        return r.end(JSON.stringify({ ok: false, kod: 'AKSES', ralat: 'Kod akses pasukan tidak sah.' }));
      }
      rekodBilik.kod = kod;
      rekodBilik.negeri = BackendUji.gabungAwan_(rekodBilik.negeri, m.data || { v: 4, kes: [], padamKes: {} });
      bilikAwan.set(bilik, rekodBilik);
      r.writeHead(200, { 'content-type': 'application/json; charset=utf-8' });
      r.end(JSON.stringify({ ok: true, versi: 4, masa: new Date().toISOString(), data: rekodBilik.negeri }));
    });
    return;
  }
  const f = path.join(AKAR, q.url === '/' ? 'index.html' : path.basename(q.url.split('?')[0]));
  if (!fs.existsSync(f)) return r.writeHead(404).end();
  r.writeHead(200, { 'content-type': (JENIS[path.extname(f)] || 'application/octet-stream') + '; charset=utf-8' }); fs.createReadStream(f).pipe(r);
});
const KUNCI = 'eacd-v4', KUNCI2 = 'eacd-prototaip-2', KUNCI_LAMA = 'eacd-prototaip-1';
const ujian = [];
const uji = (nama, laku, lagi = {}) => ujian.push({ nama, laku, lagi });

/* ---------- alat ---------- */
const kes = async (p, id = 'k1') => { await p.click('#k-' + id); await p.waitForSelector('.rumah'); };
const buka = async (p, id, k) => { if (k) await kes(p, k); await p.click(`#isi .rumah[data-id="${id}"]`); };
const radio = (p, id) => p.click(`label:has(#${id})`);
const ke = async (p, h) => { await p.click(`.tab a[href="#${h}"]`); await p.waitForSelector(`.tab a[href="#${h}"][aria-current]`); };
const S = p => p.evaluate(k => JSON.parse(localStorage.getItem(k)), KUNCI);
const rekod = async (p, id, i = 0) => (await S(p)).kes[i].rumah[id];
const teks = (p, s) => p.locator(s).innerText();
const kira = async (p, k) => +(await teks(p, `#t-${k} b`));
const terbuka = p => p.locator('#laci').evaluate(d => d.open);
const fokus = p => p.evaluate(() => document.activeElement.id);
const batal = p => p.click('#toast button');
const isoLalu = n => { const d = new Date(); d.setDate(d.getDate() - n); return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-'); };
const papar = s => s.split('-').reverse().join('/');                             // tarikh seperti pada borang
const J1 = 'Jalan Contoh 1|', J2 = 'Jalan Contoh 2|', J3 = 'Jalan Contoh 3|';
/* Di bawah 900px, jumlah berada di "Lihat borang" dan nama kes berada di jalur atas */
const telefon = p => p.viewportSize().width < 900;
const jumlah = async (p, kump, label) => {
  const asal = await p.locator('.tukar [aria-pressed=true]').getAttribute('id'), alih = telefon(p) && asal !== 'v-borang';
  if (alih) await p.click('#v-borang');
  const n = +(await p.locator('.kump:visible', { has: p.locator(`th[colspan]:text-is("${kump}")`) }).locator('tr', { hasText: label }).locator('td').innerText());
  if (alih) await p.click('#' + asal);
  return n;
};
const semuaKes = async p => { await p.click(telefon(p) ? '.jenama' : '.kepala-kes a'); await p.waitForSelector('.kes'); };
const ubahKes = async p => { if (telefon(p)) await ke(p, 'checklist'); await p.click('#b-kes-ubah'); };
const kesBaharu = async p => {                                                   // satu jalan tanpa julat nombor, belum ada rumah direkod
  await p.click('#b-kes-baru'); await radio(p, 'f-jenis-KANAK'); await p.fill('#f-no', 'UJI-7'); await p.fill('#f-lokaliti', 'Lokaliti Uji'); await p.fill('#f-alamat-jalan', 'jalan 1'); await p.fill('#f-alamat-no', '12');
  await p.click('#simpan'); await ke(p, 'borang'); await p.waitForSelector('.peta');
};
const petunjuk = async p => (await p.locator('.petunjuk button').allInnerTexts()).map(t => t.trim().replace(/\s+/g, ' '));

/* ---------- 1. Kes dahulu, kemudian ACD ---------- */
uji('ACD hanya bermula selepas kes didaftar: daftar kes dewasa hingga borang siap', async p => {
  assert.equal(await p.locator('.tab').isVisible(), false);                    // tiada borang sebelum kes dipilih
  await p.click('#b-kes-baru'); await p.click('#simpan');
  assert.match(await teks(p, '#silap'), /3 medan perlu dibetulkan/); assert.equal(await fokus(p), 'f-no');
  await radio(p, 'f-jenis-DEWASA'); await p.fill('#f-no', 'UJI-9'); await p.fill('#f-lokaliti', 'Asrama Contoh');
  await p.fill('#f-notifikasi', isoLalu(1)); await p.fill('#f-daftar', isoLalu(2)); await p.click('#simpan');
  assert.match(await teks(p, '[data-s=daftar]'), /lebih awal daripada notifikasi/);
  await p.fill('#f-daftar', isoLalu(0)); await p.fill('#f-ruam', isoLalu(4)); await p.fill('#f-alamat-jalan', 'Blok C'); await p.fill('#f-alamat-no', '2'); await p.click('#simpan');
  assert.match(await teks(p, '.kepala-kes'), /Asrama Contoh\s+UJI-9, kes dewasa/); assert.match(await teks(p, '.sempit h2'), /3 daripada 6/);
  await p.click('#b-kawasan'); await p.fill('#f-kawasan-0-dari', '1'); await p.fill('#f-kawasan-0-hingga', '4'); await p.click('#simpan');
  await p.click('a.btn.utama'); await p.waitForSelector('.peta');
  assert.equal(await p.locator('.rumah').count(), 4); assert.equal(await p.locator('.rumah .indeks').count(), 1);
  /* dewasa bergejala */
  await buka(p, 'Blok C|3'); await radio(p, 'f-status-BERJAYA'); await radio(p, 'f-adaGejala-ya'); await p.click('#tambah-orang-g');
  assert.equal(await fokus(p), 'f-orang-0-nama');
  await p.fill('#f-orang-0-nama', 'Dewasa Contoh'); await p.fill('#f-orang-0-umur', '34'); await radio(p, 'f-orang-0-gejala-demam'); await radio(p, 'f-orang-0-gejala-ruam');
  assert.match(await teks(p, '[data-o="gejala-orang.0"]'), /Belum memenuhi kes definisi/);
  await radio(p, 'f-orang-0-gejala-batuk'); assert.match(await teks(p, '[data-o="gejala-orang.0"]'), /Gejala memenuhi kes definisi[\s\S]*Isi tarikh mula ruam/);
  await p.fill('#f-orang-0-gejala-ruamMula', isoLalu(60)); assert.match(await teks(p, '[data-o="gejala-orang.0"]'), /di luar julat/);
  await p.fill('#f-orang-0-gejala-ruamMula', isoLalu(1)); assert.match(await teks(p, '[data-o="gejala-orang.0"]'), /Memenuhi kes definisi\s*Beri arahan pengambilan sampel/);
  assert.match(await teks(p, '[data-o=kurang]'), /tarikh mula gejala Dewasa Contoh, arahan sampel Dewasa Contoh/);
  await p.fill('#f-orang-0-gejala-demamMula', isoLalu(3)); await p.fill('#f-orang-0-gejala-batukMula', isoLalu(2));
  await radio(p, 'f-orang-0-gejala-sampel-YA'); await radio(p, 'f-orang-0-gejala-rujuk-SWASTA'); await radio(p, 'f-orang-0-dos-x'); await radio(p, 'f-orang-0-sumber-sendiri');
  await p.fill('#f-ketua', 'Warden'); await p.fill('#f-tel', '012-555 0999'); await p.click('#tambah1'); await p.click('#tambah1');
  assert.equal(await teks(p, '[data-o=kurang]'), ''); await p.click('#simpan');
  await p.click('#t-GEJALA'); assert.match(await teks(p, '.tugas'), /1 orang bergejala[\s\S]*Dewasa Contoh, 34 tahun[\s\S]*Dos MMR: tidak pasti\s*Arahan sampel: Ya\. Perlu hadir sebelum [^.]+\.\d\d (pagi|petang|tengah hari|malam)\. Dirujuk ke klinik swasta/);
  assert.equal(await jumlah(p, 'Bergejala', 'Dewasa'), 1); assert.equal(await jumlah(p, 'Dos MMR dewasa yang ada kad', 'Tidak pasti'), 1);
  await p.click('#v-borang'); const sel = await p.locator('.borang tbody tr td').allInnerTexts();
  assert.deepEqual(sel.slice(1, 15).map(t => t.trim()), ['3', 'Blok C', 'Warden\n012-555 0999', '3', '0', '', '', '', '', '', '1', '1', '', '']);
  assert.match(sel[15], /Dewasa Contoh \(34 tahun\), bergejala, dirujuk ke klinik swasta, MMR tidak pasti, maklumat diri sendiri/);
  await p.click('#v-lampiran'); assert.deepEqual((await p.locator('.dua2 tbody tr td').allInnerTexts()).map(t => t.trim()),
    ['1', 'Dewasa Contoh', '3, Blok C, Asrama Contoh', '012-555 0999', '34 tahun', '/', papar(isoLalu(3)), '/', papar(isoLalu(1)), '', '', '', '', '/', papar(isoLalu(2)), '', '', 'Ya, ' + papar(isoLalu(0)), 'Tidak pasti']);
  await semuaKes(p); assert.match(await teks(p, '.kes li:first-child'), /Asrama Contoh[\s\S]*1 daripada 4 rumah direkod\. 1 bergejala/);
});
uji('daftar kes boleh dibatalkan, dan kes sedia ada boleh dikemas kini', async p => {
  await p.click('#b-kes-baru'); await radio(p, 'f-jenis-KANAK'); await p.fill('#f-no', 'UJI-1'); await p.fill('#f-lokaliti', 'X'); await p.click('#simpan');
  assert.equal((await S(p)).kes.length, 3); await batal(p); await p.waitForSelector('.kes'); assert.equal(await p.locator('.kes li').count(), 2);
  await kes(p); await ubahKes(p); await p.fill('#f-lokaliti', 'Taman Baharu'); await p.click('#simpan');
  assert.equal(await teks(p, '.kepala-kes h1'), 'Taman Baharu'); assert.match(await teks(p, '.jenama'), /Taman Baharu\s*CONTOH-01/); assert.equal(Object.keys((await S(p)).kes[0].rumah).length, 32);
});

/* ---------- 2. Borang rumah ---------- */
uji('rumah berkunci: tiga ketikan', async p => {
  await kes(p); const n = await kira(p, 'BERKUNCI'); await buka(p, J3 + '5'); await radio(p, 'f-status-BERKUNCI'); await p.click('#simpan');
  assert.equal(await terbuka(p), false); assert.equal(await kira(p, 'BERKUNCI'), n + 1);
  const x = await rekod(p, J3 + '5'); assert.equal(x.sejarah.length, 1); assert.deepEqual([x.sejarah[0].nama, x.sejarah[0].jawatan], ['Petugas C', 'PPKP']);
});
uji('rumah tanpa kanak-kanak dan tanpa gejala, kemudian terus ke rumah seterusnya', async p => {
  await buka(p, J3 + '5', 'k1'); await radio(p, 'f-status-BERJAYA'); await radio(p, 'f-adaGejala-tidak'); await p.click('#tambah1'); await p.click('#tambah1');
  assert.equal(await teks(p, '#lanjut'), 'Simpan, ke rumah 7'); await p.click('#lanjut'); assert.equal(await teks(p, '#laci-tajuk'), 'Rumah 7');
  const x = await rekod(p, J3 + '5'); assert.equal(x.dewasa, 2); assert.equal(x.adaGejala, false);
  await batal(p); assert.equal(await rekod(p, J3 + '5'), undefined);            // Batal masih berfungsi walaupun borang seterusnya terbuka
});
uji('kanak-kanak: MyKid mengisi tarikh lahir, dos memilih status, petugas boleh menukar', async p => {
  await buka(p, J3 + '6', 'k1'); await radio(p, 'f-status-BERJAYA'); await p.click('#tambah-anak');
  const lahir = isoLalu(500); await p.fill('#f-anak-0-nama', 'Contoh'); await p.fill('#f-anak-0-mykid', lahir.slice(2).replace(/-/g, '') + '-00-1235');
  assert.equal(await p.inputValue('#f-anak-0-lahir'), lahir); assert.match(await teks(p, '[data-o="mykid-0"]'), /^Lahir/);
  const pilihan = () => p.evaluate(() => document.querySelector('[data-m="anak.0.status"]:checked')?.value);
  assert.equal(await pilihan(), undefined);
  for (const [dos, kod] of [['1', 'CICIR'], ['2', 'LENGKAP'], ['0', 'CICIR'], ['x', undefined]]) { await radio(p, 'f-anak-0-dos-' + dos); assert.equal(await pilihan(), kod, dos); }
  await radio(p, 'f-anak-0-dos-0'); await radio(p, 'f-anak-0-status-ENGGAN'); assert.match(await teks(p, '[data-o="mmr-0"]'), /Anda pilih Enggan; kiraan aplikasi ialah Cicir/);
  await radio(p, 'f-anak-0-dos-1'); assert.equal(await pilihan(), 'ENGGAN');     // pilihan petugas kekal
  await radio(p, 'f-anak-0-status-CICIR'); await radio(p, 'f-anak-0-dos-2'); assert.equal(await pilihan(), 'LENGKAP');   // kembali ikut kiraan
  await p.click('#simpan'); assert.equal((await rekod(p, J3 + '6')).anak[0].status, '');
});
uji('soalan "Dari mana maklumat dos?": pilihan ialah Penjaga, bukan Kata penjaga', async p => {
  await buka(p, J1 + '3', 'k1'); const pilihan = n => p.locator(`label:has([name="${n}"])`).allInnerTexts();
  assert.deepEqual(await pilihan('f-anak-0-sumber'), ['Buku rekod', 'Rekod klinik', 'Penjaga']);
  await p.click('#tambah-orang'); assert.deepEqual(await pilihan('f-orang-0-sumber'), ['Buku rekod', 'Rekod klinik', 'Penjaga', 'Diri sendiri']);
  assert.doesNotMatch(await teks(p, '#laci'), /kata penjaga/i);
  await radio(p, 'f-anak-0-sumber-penjaga'); await p.click('#simpan'); await p.click('#v-borang'); assert.match(await teks(p, '.borang tbody tr:nth-child(3)'), /Hana, [\d-]+, maklumat penjaga/);
});
uji('umur 8 tahun dipindah ke bahagian dewasa bersama maklumatnya, umur 7 tahun kekal kanak-kanak', async p => {
  await buka(p, J3 + '6', 'k1'); await radio(p, 'f-status-BERJAYA'); await radio(p, 'f-adaGejala-ya'); await p.click('#tambah-anak');
  await p.fill('#f-anak-0-nama', 'Lapan'); await radio(p, 'f-anak-0-gejala-demam'); await radio(p, 'f-anak-0-dos-2'); await p.fill('#f-anak-0-lahir', isoLalu(7 * 366 + 5));
  assert.equal(await p.locator('#pindah-anak-0').count(), 0); assert.equal(await p.isChecked('#f-anak-0-status-LENGKAP'), true); assert.match(await teks(p, '[data-o="mmr-0"]'), /Umur 7 tahun\. Dua dos sudah diterima/);
  await p.fill('#f-anak-0-lahir', isoLalu(8 * 366 + 5)); assert.match(await teks(p, '[data-o=kurang]'), /Lapan perlu dipindah ke bahagian dewasa/);
  await p.click('#pindah-anak-0'); assert.equal(await p.locator('[id^=k-anak-]').count(), 0);
  assert.deepEqual([await p.inputValue('#f-orang-0-nama'), await p.inputValue('#f-orang-0-umur'), await p.isChecked('#f-orang-0-gejala-demam'), await p.isChecked('#f-orang-0-dos-2')], ['Lapan', '8', true, true]);
  assert.equal(await p.inputValue('#f-dewasa'), '1');
  await p.click('#tambah-anak'); await p.fill('#f-anak-0-lahir', isoLalu(-3)); assert.match(await teks(p, '[data-o="mmr-0"]'), /belum berlaku/);
});
uji('kad dewasa berumur 7 tahun dipindah ke bahagian kanak-kanak, tanpa amaran palsu semasa menaip 34', async p => {
  await buka(p, J3 + '6', 'k1'); await radio(p, 'f-status-BERJAYA'); await radio(p, 'f-adaGejala-ya'); await p.click('#tambah-orang'); await p.click('#tambah1');
  await p.focus('#f-orang-0-umur'); await p.keyboard.type('3'); assert.equal(await teks(p, '[data-o="umur-0"]'), ''); await p.keyboard.type('4'); await p.keyboard.press('Tab'); assert.equal(await p.locator('#pindah-orang-0').count(), 0);
  await p.fill('#f-orang-0-nama', 'Tujuh'); await radio(p, 'f-orang-0-gejala-batuk'); await radio(p, 'f-orang-0-dos-1'); await radio(p, 'f-orang-0-sumber-sendiri');
  await p.fill('#f-orang-0-umur', ''); await p.focus('#f-orang-0-umur'); await p.keyboard.type('7'); await p.keyboard.press('Tab'); assert.match(await teks(p, '[data-o="umur-0"]'), /Umur 7 tahun ke bawah masuk bahagian kanak-kanak/);
  assert.equal(await p.inputValue('#f-dewasa'), '2'); await p.click('#pindah-orang-0');
  assert.deepEqual([await p.locator('[id^=k-orang-]').count(), await p.inputValue('#f-dewasa'), await p.inputValue('#f-anak-0-nama'), await p.isChecked('#f-anak-0-gejala-batuk'), await p.isChecked('#f-anak-0-dos-1')], [0, '1', 'Tujuh', true, true]);
  assert.equal(await p.locator('[name="f-anak-0-sumber"]:checked').count(), 0); assert.match(await teks(p, '#toast'), /Bilangan dewasa kini 1/); assert.match(await teks(p, '[data-o=kurang]'), /MyKid atau tarikh lahir Tujuh/);
});
uji('tarikh due dan Cicir diterangkan: 30 hari, dan dos 1 yang tiada lajur masuk Catatan', async p => {
  const lahir = (bulan, hari) => p.evaluate(([b, h]) => ACD.tambahHari(ACD.tambahBulan(Simpanan.hariIni(), -b), -h), [bulan, hari]), pilihan = () => p.evaluate(() => document.querySelector('[data-m="anak.0.status"]:checked')?.value);
  await buka(p, J3 + '6', 'k1'); await radio(p, 'f-status-BERJAYA'); await radio(p, 'f-adaGejala-tidak'); await p.fill('#f-dewasa', '1'); await p.click('#tambah-anak'); await p.fill('#f-anak-0-nama', 'Bayi'); await radio(p, 'f-anak-0-dos-1');
  await p.fill('#f-anak-0-lahir', await lahir(12, 25)); assert.equal(await pilihan(), 'DUE2'); assert.match(await teks(p, '[data-o="mmr-0"]'), /Dos 2 sepatutnya pada .+\. Selepas .+ dikira Cicir\./);
  await p.fill('#f-anak-0-lahir', await lahir(12, 36)); assert.equal(await pilihan(), 'CICIR'); assert.match(await teks(p, '[data-o="mmr-0"]'), /sudah lebih 30 hari/);
  await p.fill('#f-anak-0-lahir', await lahir(9, 4)); await radio(p, 'f-anak-0-dos-0'); assert.equal(await pilihan(), undefined); assert.match(await teks(p, '[data-o="mmr-0"]'), /Dos 1 sepatutnya pada .+\. Borang tiada lajur untuk ini, jadi ia ditulis dalam Catatan\./);
  await radio(p, 'f-anak-0-sumber-buku'); await p.click('#simpan');
  assert.equal(await jumlah(p, 'Status MMR kanak-kanak', 'Due dose ke 1'), 2); assert.equal(await jumlah(p, 'Status MMR kanak-kanak', 'Belum pasti'), 1);
  await p.click('#v-borang'); assert.match(await teks(p, '.borang tbody tr:last-child .l-catatan'), /Bayi, due dose ke 1/);
});
uji('dewasa tanpa rekod dos: direkod dalam Catatan sahaja, dan tidak masuk senarai Perlu MMR', async p => {
  await kes(p); const asal = await kira(p, 'MMR'); await buka(p, J3 + '6'); await radio(p, 'f-status-BERJAYA'); await radio(p, 'f-adaGejala-tidak'); await p.click('#tambah-orang'); await p.fill('#f-orang-0-nama', 'Dewasa Uji'); await p.fill('#f-orang-0-umur', '29');
  for (const [dos, ada] of [['x', true], ['2', false], ['0', true]]) { await radio(p, 'f-orang-0-dos-' + dos); assert.equal(/Rekod sahaja\. Dos dewasa ditulis dalam Catatan/.test(await teks(p, '#k-orang-0')), ada, dos); }
  await p.click('#simpan'); assert.equal(await kira(p, 'MMR'), asal); await p.click('#v-borang'); assert.match(await teks(p, '.borang tbody tr:last-child .l-catatan'), /Dewasa Uji \(29 tahun\)/);
});
uji('gejala: setiap satu ada tarikh mula sendiri, dan tarikh hilang apabila tandanya dibuang', async p => {
  await buka(p, J1 + '7', 'k1'); const baris = () => p.locator('#k-anak-0 .gejala label').allInnerTexts();
  assert.deepEqual(await baris(), ['Demam', 'Ruam makulopapular', 'Ruam makulovesikular', 'Selesema', 'Batuk', 'Mata merah']); assert.equal(await p.locator('#k-anak-0 .gejala input[type=date]').count(), 3);
  await radio(p, 'f-anak-0-gejala-batuk'); assert.equal(await fokus(p), 'f-anak-0-gejala-batuk'); assert.match(await teks(p, '[data-o=kurang]'), /tarikh mula gejala Nurin/); await p.fill('#f-anak-0-gejala-batukMula', isoLalu(1)); assert.doesNotMatch(await teks(p, '[data-o=kurang]'), /tarikh mula/);
  await radio(p, 'f-anak-0-gejala-mata'); assert.equal(await p.locator('#f-anak-0-gejala-mataMula').count(), 0); await radio(p, 'f-anak-0-gejala-sampel-TIDAK'); await p.click('#simpan');
  await p.click('#v-lampiran'); assert.deepEqual((await p.locator('.dua2 tbody tr:first-child td').allInnerTexts()).slice(5).map(t => t.trim()), ['/', papar(isoLalu(3)), '/', papar(isoLalu(1)), '', '', '', '', '/', papar(isoLalu(1)), '', '', 'Tidak', papar(isoLalu(205)) + ' (1 dos)']);
});
uji('ruam makulovesikular sahaja tidak memenuhi definisi, dan sebabnya dinyatakan', async p => {
  await buka(p, J3 + '6', 'k1'); await radio(p, 'f-status-BERJAYA'); await radio(p, 'f-adaGejala-ya'); await p.click('#tambah-orang');
  for (const g of ['demam', 'vesikel', 'batuk']) await radio(p, 'f-orang-0-gejala-' + g); assert.match(await teks(p, '[data-o="gejala-orang.0"]'), /Belum memenuhi kes definisi[\s\S]*Ruam makulovesikular tidak dikira/);
  await radio(p, 'f-orang-0-gejala-ruam'); await p.fill('#f-orang-0-gejala-ruamMula', isoLalu(1)); assert.match(await teks(p, '[data-o="gejala-orang.0"]'), /^Memenuhi kes definisi/);
});
uji('jawapan "Ada" tanpa sesiapa ditanda tidak boleh disimpan, "Tiada" boleh', async p => {
  await buka(p, J3 + '6', 'k1'); await radio(p, 'f-status-BERJAYA'); await radio(p, 'f-adaGejala-ya'); await p.click('#simpan');
  assert.match(await teks(p, '#silap'), /sekurang-kurangnya seorang/); assert.equal(await rekod(p, J3 + '6'), undefined);
  await radio(p, 'f-adaGejala-tidak'); assert.equal(await teks(p, '#silap'), ''); await p.click('#simpan'); assert.equal((await rekod(p, J3 + '6')).adaGejala, false);
});
uji('bilangan dewasa ikut kad, dan tidak boleh kurang daripadanya', async p => {
  await buka(p, J3 + '6', 'k1'); await radio(p, 'f-status-BERJAYA'); await p.click('#tambah-orang'); await p.click('#tambah-orang'); assert.equal(await p.inputValue('#f-dewasa'), '2');
  await p.click('#kurang1'); assert.equal(await p.inputValue('#f-dewasa'), '2'); await p.fill('#f-dewasa', '1'); await p.keyboard.press('Tab'); assert.equal(await p.inputValue('#f-dewasa'), '2');
  await p.fill('#f-orang-0-umur', '3x5'); assert.equal(await p.inputValue('#f-orang-0-umur'), '35');
});
uji('simpan tanpa status: mesej jelas, tiada rekod', async p => {
  await buka(p, 'Jalan Contoh 4|2', 'k1'); await p.click('#simpan'); assert.match(await teks(p, '#silap'), /Pilih status ACD dahulu/); assert.equal(await rekod(p, 'Jalan Contoh 4|2'), undefined);
});
uji('draf kekal selepas ditutup dan dimuat semula, dan boleh dibuang', async p => {
  await buka(p, 'Jalan Contoh 4|1', 'k1'); await radio(p, 'f-status-BERJAYA'); await p.fill('#f-ketua', 'Draf Contoh'); await p.keyboard.press('Escape');
  assert.equal(await terbuka(p), false); assert.match(await teks(p, '.draf'), /Sambung draf: Jalan Contoh 4, rumah 1/);
  await p.reload(); await p.waitForSelector('.rumah'); assert.equal(await rekod(p, 'Jalan Contoh 4|1'), undefined);
  await p.click('.draf button'); assert.equal(await p.inputValue('#f-ketua'), 'Draf Contoh'); await batal(p); assert.equal(await p.locator('#f-ketua').count(), 0);
  await p.click('#tutup'); assert.equal(await p.locator('.draf').count(), 0);
});
uji('halaman dimuat semula semasa laci terbuka: laci yang sama dibuka semula', async p => {
  await buka(p, J3 + '7', 'k1'); await radio(p, 'f-status-BERJAYA'); await p.fill('#f-ketua', 'Muat Semula'); await p.reload(); await p.waitForSelector('#laci[open]'); assert.equal(await p.inputValue('#f-ketua'), 'Muat Semula');
});
uji('buka dan tutup tanpa ubah: tiada draf, tiada sejarah baharu', async p => {
  await buka(p, J1 + '1', 'k1'); await p.click('#tutup'); await buka(p, J1 + '1'); await p.click('#simpan');
  const k = (await S(p)).kes[0]; assert.deepEqual(k.draf, {}); assert.equal(k.rumah[J1 + '1'].sejarah.length, 1);
});
uji('buang kad boleh dibatalkan', async p => {
  await buka(p, J1 + '5', 'k1'); await p.click('#buang-anak-0'); assert.equal(await p.locator('[id^=k-anak-]').count(), 1); await batal(p); assert.equal(await p.inputValue('#f-anak-0-nama'), 'Irfan');
});
uji('berjaya ditukar kepada berkunci: maklumat lama kekal tetapi tidak dikira', async p => {
  await kes(p); const lama = await jumlah(p, 'Penghuni rumah', 'Kanak-kanak'); await buka(p, J1 + '1'); await radio(p, 'f-status-BERKUNCI'); assert.match(await teks(p, '.badan'), /tidak dikira selagi/);
  await p.click('#simpan'); const x = await rekod(p, J1 + '1'); assert.equal(x.anak.length, 1); assert.equal(x.sejarah.length, 2); assert.equal(await jumlah(p, 'Penghuni rumah', 'Kanak-kanak'), lama - 1);
});
uji('rumah di luar pelan, nombor berhuruf, alamat berulang dan alamat dibetulkan', async p => {
  await kes(p); await p.click('[aria-label="Tambah rumah di Jalan Contoh 2"]'); assert.equal(await fokus(p), 'f-no'); await p.fill('#f-no', '3'); await radio(p, 'f-status-KOSONG'); await p.click('#simpan');
  assert.match(await teks(p, '#silap'), /sudah direkod/); await p.fill('#f-no', '12a'); await p.click('#simpan');
  assert.equal(await p.locator(`.rumah[data-id="${J2}12A"]`).count(), 1); assert.equal((await rekod(p, J2 + '3')).status, 'ENGGAN');
  await buka(p, J2 + '12A'); await p.click('#b-alamat'); await p.fill('#f-no', '15'); await p.click('#simpan');
  assert.equal(await rekod(p, J2 + '12A'), undefined); assert.equal((await rekod(p, J2 + '15')).status, 'KOSONG'); await batal(p); assert.equal((await rekod(p, J2 + '12A')).status, 'KOSONG');
});
uji('kawasan tanpa nombor rumah (kampung atau tempat kerja): rumah ditambah semasa lawatan', async p => {
  await kes(p, 'k2'); await ke(p, 'checklist'); await p.click('#b-kawasan'); await p.click('#tambah-kawasan'); await p.fill('#f-kawasan-2-jalan', 'Kawasan Kilang'); await p.click('#simpan'); await ke(p, 'borang');
  await p.click('[aria-label="Tambah rumah di Kawasan Kilang"]'); await p.fill('#f-no', 'Kilang Contoh'); await radio(p, 'f-status-BERJAYA'); await radio(p, 'f-adaGejala-tidak'); await p.fill('#f-dewasa', '140');
  assert.equal(await teks(p, '#lanjut'), 'Simpan, tambah rumah'); await p.click('#lanjut'); assert.equal(await teks(p, '#laci-tajuk'), 'Rumah baharu'); await p.click('#tutup');
  assert.equal((await rekod(p, 'Kawasan Kilang|Kilang Contoh', 1)).dewasa, 140); assert.equal(await jumlah(p, 'Penghuni rumah', 'Dewasa'), 160);
});
uji('padam rekod boleh dibatalkan', async p => {
  await buka(p, J1 + '1', 'k1'); await p.click('#b-padam'); assert.equal(await rekod(p, J1 + '1'), undefined); await batal(p); assert.equal((await rekod(p, J1 + '1')).ketua, 'Rahman');
});

/* ---------- 3. Senarai, borang penuh dan eksport ---------- */
uji('senarai ikut keadaan membuka kad orang yang betul', async p => {
  await kes(p); await p.click('#t-MMR'); assert.match(await teks(p, '.tugas'), /6 kanak-kanak perlu MMR\s*Kembali ke peta\s*Termasuk 1 di rumah yang ada orang bergejala/);
  await p.click('.tugas li:has-text("Darwish") button'); assert.equal(await p.inputValue('#f-anak-1-nama'), 'Darwish'); assert.equal(await p.evaluate(() => { const b = document.querySelector('#k-anak-1').getBoundingClientRect(); return b.top > 0 && b.top < 300; }), true);
  await p.click('#tutup'); await p.click('#t-BELUM'); assert.match(await teks(p, '.tugas'), /Jalan Contoh 3, 10 rumah[\s\S]*Jalan Contoh 4, 14 rumah/);
  await p.click('#t-BELUM'); assert.equal(await p.locator('.peta').count(), 1);
});
uji('borang penuh: 16 lajur, JUMLAH sama dengan panel, nombor rumah membuka borang', async p => {
  await kes(p); const panel = await jumlah(p, 'Status MMR kanak-kanak', 'Lengkap'); await p.click('#v-borang');
  assert.equal(await p.locator('.borang tbody tr').count(), 32); assert.equal(await p.locator('.borang tbody tr:first-child td').count(), 16);
  assert.deepEqual((await p.locator('.borang tfoot td').allInnerTexts()).map(t => t.trim()), ['67', '23', '13', '2', '2', '1', '3', '2', '26', '4', '2', '']); assert.equal(panel, 13);
  assert.match(await teks(p, '.pasang'), /Petugas A \(JM\), Petugas C \(PPKP\)[\s\S]*Klinik Kesihatan Contoh/);
  await p.click('summary'); assert.match(await teks(p, 'details'), /2 rumah belum lengkap diisi\s+Jalan Contoh 1, rumah 7\s+Arahan sampel Nurin\s+Jalan Contoh 1, rumah 14\s+Status MMR Sofea/);
  assert.match((await p.locator('.borang thead').innerText()).replace(/\s+/g, ' '), /Dewasa & 8 tahun keatas Kanak-kanak \(7 tahun dan ke bawah\)/i);
  await p.click(`.borang [data-id="${J1}14"]`); assert.equal(await teks(p, '#laci-tajuk'), 'Rumah 14');
});
uji('pilih pasukan: peta, jumlah dan borang ikut pasukan itu sahaja', async p => {
  await kes(p); await p.selectOption('#pasukan', '2'); assert.equal(await p.locator('.peta section').count(), 2); assert.equal(await jumlah(p, 'Status ACD', 'Berjaya dimasuki'), 4);
  await p.click('#v-borang'); assert.equal(await p.locator('.borang tbody tr').count(), 4); assert.equal(await p.inputValue('#pasukan'), '2');
});
uji('muat turun Excel terus dari fail', async p => {
  await kes(p); await p.click('#v-borang'); const [d] = await Promise.all([p.waitForEvent('download'), p.click('#b-excel')]);
  assert.match(d.suggestedFilename(), /^Borang ACD CONTOH-01 \d{4}-\d\d-\d\d\.xlsx$/); const b = fs.readFileSync(await d.path()); assert.equal(b.subarray(0, 2).toString(), 'PK'); assert.ok(b.includes('SUM(E5:E36)'));
  if (process.env.KELUAR) fs.copyFileSync(await d.path(), path.join(process.env.KELUAR, 'dari-pelayar.xlsx'));
});

/* ---------- 3b. Lampiran 2 dan Lampiran 3 ---------- */
uji('Lampiran 2: 19 lajur seperti borang bercetak, nama membuka kad orang itu, ikut pasukan', async p => {
  await kes(p); await p.click('#v-lampiran'); assert.equal(await p.locator('.dua2 thead tr:first-child th').count(), 8); assert.equal(await p.locator('.dua2 thead tr:last-child th').count(), 12); assert.equal(await p.locator('.dua2 tbody tr:first-child td').count(), 19);
  assert.deepEqual(await p.locator('.dua2 thead tr:last-child th').evaluateAll(n => n.filter((_, i) => i % 2).map(t => t.getAttribute('aria-label'))), ['Tarikh demam', 'Tarikh ruam makulopapular', 'Tarikh ruam makulovesikular', 'Tarikh selesema', 'Tarikh batuk', 'Tarikh mata merah']);
  await p.click('#l2-2'); assert.equal(await teks(p, '#laci-tajuk'), 'Rumah 9'); assert.equal(await p.evaluate(() => { const b = document.querySelector('#k-anak-0').getBoundingClientRect(); return b.top > 0 && b.top < 300; }), true); await p.click('#tutup'); assert.equal(await fokus(p), 'l2-2');
  await p.selectOption('#pasukan', '2'); assert.match(await teks(p, '.dua2 tbody'), /Belum ada orang bergejala/); assert.equal(await p.locator('.surat').count(), 0);
});
uji('arahan sampel "Ya" membuka Lampiran 3 yang sudah terisi, dan kembali ke kad tanpa menghilangkan draf', async p => {
  await buka(p, J1 + '7', 'k1'); assert.equal(await p.locator('#surat-anak-0').count(), 0); await radio(p, 'f-anak-0-gejala-sampel-YA');
  assert.equal(await p.inputValue('#f-anak-0-gejala-sampelTarikh'), isoLalu(0)); assert.match(await p.inputValue('#f-anak-0-gejala-sampelMasa'), /^\d\d:\d\d$/);
  await p.fill('#f-anak-0-gejala-sampelTarikh', isoLalu(1)); await p.fill('#f-anak-0-gejala-sampelMasa', '14:05'); assert.match(await teks(p, '[data-o="sampel-anak.0"]'), /^Perlu hadir sebelum \d+ \S+, 2\.05 petang\.$/);
  await p.click('#surat-anak-0'); assert.equal(await teks(p, '#laci-tajuk'), 'Lampiran 3'); assert.match(await teks(p, '.kepala p'), /^Nurin, 16 bulan, Jalan Contoh 1, rumah 7$/);
  let s = (await teks(p, '.kertas')).replace(/\s+/g, ' '); for (const v of ['Draf belum disahkan', 'PESAKIT : Nurin, 16 bulan', 'Kamal 7, Jalan Contoh 1 Taman Contoh', 'NO TEL CPRC : Petugas C, 012-555 0190', `dari tarikh ${papar(isoLalu(1))} dan masa 2.05 petang.`, 'di bawah seksyen 23 di bawah akta yang sama']) assert.ok(s.includes(v), v + ' tiada dalam: ' + s);
  assert.match(await teks(p, '.hasil.GEJALA'), /Belum boleh dikeluarkan[\s\S]*seksyen 23[\s\S]*seksyen 24/);
  await p.fill('#f-surat-pegawai', 'Pegawai Contoh'); await p.fill('#f-klinik', 'Klinik Kesihatan Lain'); s = (await teks(p, '.kertas')).replace(/\s+/g, ' '); assert.match(s, /Saya Pegawai Contoh yang bertandatangan/); assert.match(s, /KLINIK KESIHATAN : Lain/);
  assert.equal((await S(p)).kes[0].surat.pegawai, 'Pegawai Contoh'); assert.equal((await rekod(p, J1 + '7')).anak[0].gejala.sampel, '');                 // rekod rumah belum disimpan
  await p.click('.kaki [data-a=tutup]'); assert.equal(await teks(p, '#laci-tajuk'), 'Rumah 7'); assert.equal(await fokus(p), 'surat-anak-0'); assert.equal(await p.locator('#surat-anak-0').evaluate(n => { const b = n.getBoundingClientRect(); return b.top > 60 && b.bottom < innerHeight - 70; }), true); assert.equal(await p.isChecked('#f-anak-0-gejala-sampel-YA'), true); assert.match(await teks(p, '[data-o="gejala-anak.0"]'), /Rujuk ke Klinik Kesihatan Lain/);
  await p.click('#simpan'); assert.deepEqual([(await rekod(p, J1 + '7')).anak[0].gejala.sampel, (await rekod(p, J1 + '7')).anak[0].gejala.sampelMasa], ['YA', '14:05']);
  await p.click('#v-lampiran'); assert.equal(await p.locator('.surat [data-a=surat]').count(), 2); await p.click('.surat li:has-text("Nurin") button'); assert.equal(await teks(p, '.kaki [data-a=tutup]'), 'Tutup'); await p.keyboard.press('Escape'); assert.equal(await terbuka(p), false); assert.match(await fokus(p), /^surat-/);
});
uji('Lampiran 3 dimuat turun sebagai PDF satu halaman, tanpa nama pesakit pada nama fail', async p => {
  await kes(p, 'k2'); await p.click('#t-GEJALA'); await p.click('.tugas li:has-text("Kumar") [data-a=surat]'); const [d] = await Promise.all([p.waitForEvent('download'), p.click('#b-pdf')]);
  assert.equal(d.suggestedFilename(), 'Lampiran 3 CONTOH-02 Blok A rumah 7.pdf'); const b = fs.readFileSync(await d.path()).toString('latin1'); assert.match(b, /^%PDF-1\.4\n/); assert.match(b, /\/Count 1\//); assert.match(b, /\(Kumar\)/); assert.match(b, /%%EOF\n$/); assert.match(await teks(p, '#toast'), /PDF sudah dijana/);
  if (process.env.KELUAR) fs.copyFileSync(await d.path(), path.join(process.env.KELUAR, 'dari-pelayar.pdf'));
});
uji('dua orang bergejala serumah: nama fail PDF berbeza, dan setiap surat menamakan orang yang betul', async p => {
  await kes(p, 'k2'); await p.evaluate(k => { const s = JSON.parse(localStorage.getItem(k)), x = s.kes[1].rumah['Blok A|7'], o = x.orang.find(v => v.gejala.sampel === 'YA'); x.orang.push({ ...JSON.parse(JSON.stringify(o)), id: 'uji-2', nama: 'Kedua' }); localStorage.setItem(k, JSON.stringify(s)); }, KUNCI);
  await p.reload(); await p.waitForSelector('#v-lampiran'); await p.click('#v-lampiran'); const nama = [];
  for (const n of ['Kumar', 'Kedua']) { await p.click(`.surat li:has-text("${n}") [data-a=surat]`); assert.match(await teks(p, '.kertas'), new RegExp('PESAKIT\\s*:\\s*' + n)); const [d] = await Promise.all([p.waitForEvent('download'), p.click('#b-pdf')]); assert.ok(fs.readFileSync(await d.path()).toString('latin1').includes(n)); nama.push(d.suggestedFilename()); await p.keyboard.press('Escape'); }
  assert.deepEqual(nama, ['Lampiran 3 CONTOH-02 Blok A rumah 7 orang 1.pdf', 'Lampiran 3 CONTOH-02 Blok A rumah 7 orang 2.pdf']);
});
uji('"Batal" tidak tersangkut di belakang laci, tetapi kekal selepas "Simpan, ke rumah seterusnya" ditutup', async p => {
  await buka(p, J1 + '7', 'k1'); await radio(p, 'f-anak-0-gejala-sampel-YA'); await p.click('#simpan'); assert.equal(await p.locator('#toast button').count(), 1); await p.click('#t-GEJALA'); await p.click('.tugas li:has-text("Nurin") [data-a=surat]'); assert.equal(await p.locator('#toast button').count(), 0);
  await p.click('#tutup'); await p.click('#t-GEJALA'); await buka(p, J3 + '5'); await radio(p, 'f-status-KOSONG'); await p.click('#lanjut'); await p.click('#tutup'); await batal(p); assert.equal(await rekod(p, J3 + '5'), undefined);
});
uji('maklumat Lampiran 3 dalam checklist: kekal terbuka, disimpan, dan disalin ke kes baharu tanpa penandatangan', async p => {
  await kes(p); await ke(p, 'checklist'); await p.click('summary'); await p.fill('#f-surat-pegawai', 'Pegawai Contoh'); await p.fill('#f-surat-cprc', 'Bilik CPRC, 012-555 0777'); await p.check('#s-termometer'); assert.equal(await p.locator('details').evaluate(d => d.open), true); assert.equal(await p.inputValue('#f-surat-pegawai'), 'Pegawai Contoh');
  await p.reload(); await p.waitForSelector('.semakan'); await p.click('summary'); assert.equal(await p.inputValue('#f-surat-cprc'), 'Bilik CPRC, 012-555 0777'); await semuaKes(p);
  await p.click('#b-kes-baru'); await radio(p, 'f-jenis-DEWASA'); await p.fill('#f-no', 'UJI-3'); await p.fill('#f-lokaliti', 'X'); await p.click('#simpan'); assert.deepEqual((await S(p)).kes[0].surat, { cprc: 'Bilik CPRC, 012-555 0777', epid: 'Petugas E, 012-555 0191', pegawai: '', tel: '03-555 0100' });
});
uji('nama bukan Rumi: amaran sebelum PDF dimuat turun', async p => {
  await buka(p, J1 + '7', 'k1'); await p.fill('#f-ketua', '陳先生'); await radio(p, 'f-anak-0-gejala-sampel-YA'); await p.click('#surat-anak-0'); assert.match(await teks(p, '[data-o=aksara]'), /aksara bukan Rumi/); assert.match(await teks(p, '.kertas'), /陳先生/);
  await p.click('.kaki [data-a=tutup]'); await p.fill('#f-ketua', 'Kamal'); await p.click('#surat-anak-0'); assert.equal(await p.locator('[data-o=aksara]').isVisible(), false);
});
uji('permulaan produksi bersih: mula kosong tanpa banner prototaip, contoh latihan boleh dimuat dan dikosongkan', async p => {
  assert.equal(await p.locator('.makluman').count(), 0);
  assert.match(await teks(p, '.kosong'), /Belum ada kes/);
  assert.match(await teks(p, '#pegawai'), /Isi nama pegawai/);
  await p.click('#b-contoh');
  assert.equal(await p.locator('.kes li').count(), 2);
  assert.match(await teks(p, '.latihan'), /Mod latihan/);
  await p.click('#b-kosongkan');
  assert.equal(await p.locator('.kes li').count(), 0);
}, { produksi: true });
uji('segerak awan dua telefon: pautan jemputan #sambung menyambung telefon kedua dan menggabungkan rumah serentak tanpa konflik', async (p, c) => {
  await c.grantPermissions(['clipboard-read', 'clipboard-write']);
  const urlAwan = new URL('/segerak?bilik=uji-dua-telefon', p.url()).href;
  /* Telefon A: tetapkan segerak & daftar kes operasi */
  await p.click('#pegawai'); await p.fill('#f-nama', 'Ketua Pasukan'); await radio(p, 'f-jawatan-PPKP'); await p.fill('#f-tempat', 'PKD Muallim'); await p.click('#simpan');
  await p.click('#segerak'); await p.fill('#f-url', urlAwan); await p.fill('#f-kod', 'RAHSIA-2026'); await p.click('#simpan');
  await p.waitForSelector('.awan:not(.tunggu):not(.ralat)');
  await p.click('#segerak'); await p.click('#b-salin-jemputan');
  const pautan = await p.evaluate(() => navigator.clipboard.readText());
  assert.match(pautan, /#sambung=[A-Za-z0-9_-]+$/);
  await p.click('#tutup');

  await p.click('#b-kes-baru'); await radio(p, 'f-jenis-KANAK'); await p.fill('#f-no', 'PKD-2026-09'); await p.fill('#f-lokaliti', 'Taman Harmoni');
  await p.fill('#f-alamat-jalan', 'Jalan Harmoni 1'); await p.fill('#f-alamat-no', '1'); await p.click('#simpan');
  await p.click('#b-kawasan'); await p.fill('#f-kawasan-0-dari', '1'); await p.fill('#f-kawasan-0-hingga', '6'); await p.click('#simpan');
  await ke(p, 'borang'); await p.waitForSelector('.awan:not(.tunggu):not(.ralat)');

  /* Telefon B: buka pautan jemputan WhatsApp dalam konteks pelayar berasingan */
  const c2 = await c.browser().newContext({ viewport: { width: 390, height: 844 } });
  await c2.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  const p2 = await c2.newPage();
  await p2.goto(pautan);
  await p2.waitForSelector('.kes li');
  assert.doesNotMatch(p2.url(), /#sambung=/);
  assert.match(await teks(p2, '.kes li:first-child'), /Taman Harmoni[\s\S]*PKD-2026-09/);

  /* Telefon A merekod Rumah 1, Telefon B merekod Rumah 2 secara serentak */
  await p2.click('.kes li:first-child .btn'); await ke(p2, 'borang'); await p2.waitForSelector('.rumah');
  await buka(p, 'Jalan Harmoni 1|1'); await radio(p, 'f-status-BERJAYA'); await radio(p, 'f-adaGejala-tidak'); await p.fill('#f-ketua', 'Encik Satu'); await p.fill('#f-dewasa', '2'); await p.click('#simpan');
  await buka(p2, 'Jalan Harmoni 1|2'); await radio(p2, 'f-status-BERKUNCI'); await p2.click('#simpan');

  await p.waitForSelector('.awan:not(.tunggu):not(.ralat)');
  await p2.waitForSelector('.awan:not(.tunggu):not(.ralat)');
  /* Segerak semula Telefon A supaya menerima Rumah 2 daripada Telefon B */
  await p.click('#segerak'); await p.click('#b-segerak-kini'); await p.click('#tutup');
  await p.waitForFunction(() => document.querySelector('.maju')?.innerText.includes('2/6'));
  assert.equal(await teks(p, '.maju'), '2/6 rumah direkod');
  assert.equal(await teks(p2, '.maju'), '2/6 rumah direkod');
  await c2.close();
}, { produksi: true });
uji('segerak awan: kod akses salah ditolak, dan rekod luar talian dihantar apabila pelayan pulih', async p => {
  const urlAwan = new URL('/segerak?bilik=uji-luar-talian', p.url()).href;
  bilikAwan.set('uji-luar-talian', { kod: 'BETUL-123', negeri: { v: 4, kes: [], padamKes: {} }, terputus: false });
  await p.click('#segerak'); await p.fill('#f-url', urlAwan); await p.fill('#f-kod', 'SALAH-999'); await p.click('#simpan');
  await p.waitForSelector('.awan.ralat');
  assert.match(await teks(p, '#toast'), /Kod akses pasukan tidak sah/);

  /* Sambung dengan kod betul, kemudian putuskan pelayan semasa merekod */
  await p.click('#segerak'); await p.fill('#f-kod', 'BETUL-123'); await p.click('#simpan');
  await p.waitForSelector('.awan:not(.tunggu):not(.ralat)');
  bilikAwan.get('uji-luar-talian').terputus = true;
  await kesBaharu(p);
  await buka(p, 'jalan 1|12'); await radio(p, 'f-status-KOSONG'); await p.click('#simpan');
  await p.waitForSelector('.awan.ralat');
  assert.equal(Object.keys(bilikAwan.get('uji-luar-talian').negeri.kes).length, 0);

  /* Pelayan kembali pulih */
  bilikAwan.get('uji-luar-talian').terputus = false;
  await p.click('#segerak'); await p.click('#b-segerak-kini');
  await p.waitForSelector('.awan:not(.tunggu):not(.ralat)');
  assert.equal(bilikAwan.get('uji-luar-talian').negeri.kes[0].rumah['jalan 1|12'].status, 'KOSONG');
}, { produksi: true });
uji('PWA luar talian: manifest, ikon dan pekerja perkhidmatan aktif', async p => {
  const info = await p.evaluate(async () => {
    const m = await fetch('manifest.webmanifest').then(r => r.json());
    const ik = await fetch('ikon.svg').then(r => r.text());
    const reg = await navigator.serviceWorker.ready;
    return { nama: m.name, paparan: m.display, adaSvg: ik.includes('<svg'), swAktif: !!reg.active };
  });
  assert.deepEqual(info, { nama: 'e-ACD Measles', paparan: 'standalone', adaSvg: true, swAktif: true });
}, { produksi: true });
uji('ramai petugas buka link biasa yang sama: hanya masuk Kod Akses Pasukan dan terus isi lokaliti yang sama serentak', async (p, c) => {
  const urlAwan = new URL('/segerak?bilik=uji-link-sama', p.url()).href;
  /* Telefon PKP sudah mendaftar Taman Indah Fasa 1 sebelum masukkan kod pasukan, dan URL pelayan sudah tertanam */
  await p.evaluate(u => localStorage.setItem('eacd-segerak-1', JSON.stringify({ url: u, kod: '', peranti: 'pkp-1' })), urlAwan);
  await p.reload();
  assert.equal(await p.locator('#kod-terus').count(), 1);
  await p.click('#b-kes-baru'); await radio(p, 'f-jenis-DEWASA'); await p.fill('#f-no', '12458168'); await p.fill('#f-lokaliti', 'Taman Indah Fasa 1');
  await p.fill('#f-alamat-jalan', 'Jalan Ketoyong'); await p.click('#simpan'); await p.waitForSelector('.semakan');
  /* Dalam halaman Checklist juga muncul kotak Kod Akses Pasukan: PKP terus masukkan kod */
  await p.fill('#kod-terus', 'MUALLIM-ACD'); await p.click('#b-masuk-pasukan');
  await p.waitForSelector('.awan:not(.tunggu):not(.ralat)');
  assert.equal(await p.locator('#kod-terus').count(), 0);

  /* Petugas kedua (Fateen JM) membuka link biasa yang SAMA (tanpa #sambung=) pada peranti lain */
  const c2 = await c.browser().newContext({ viewport: { width: 1280, height: 800 } });
  await c2.addInitScript(u => localStorage.setItem('eacd-segerak-1', JSON.stringify({ url: u, kod: '', peranti: 'jm-2' })), urlAwan);
  await c2.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  const p2 = await c2.newPage();
  await p2.goto(p.url().split('#')[0]);
  await p2.fill('#kod-terus', 'MUALLIM-ACD'); await p2.click('#b-masuk-pasukan');
  await p2.waitForSelector('.kes li');
  assert.match(await teks(p2, '.kes li:first-child'), /Taman Indah Fasa 1[\s\S]*12458168/);

  /* Kedua-dua petugas mengisi Jalan Ketoyong dalam Taman Indah Fasa 1 serentak */
  await ke(p, 'borang'); await p.click('#b-mula'); await p.fill('#f-no', '10'); await radio(p, 'f-status-BERJAYA'); await radio(p, 'f-adaGejala-tidak'); await p.fill('#f-dewasa', '2'); await p.click('#simpan');
  await p2.click('.kes li:first-child .btn'); await ke(p2, 'borang'); await p2.click('[aria-label="Tambah rumah di Jalan Ketoyong"]'); await p2.fill('#f-no', '12'); await radio(p2, 'f-status-BERKUNCI'); await p2.click('#simpan');

  await p.waitForSelector('.awan:not(.tunggu):not(.ralat)');
  await p2.waitForSelector('.awan:not(.tunggu):not(.ralat)');
  await p.click('#segerak'); await p.click('#b-segerak-kini'); await p.click('#tutup');
  await p.waitForFunction(() => document.querySelector('.maju')?.innerText.includes('2 rumah'));
  assert.equal(await teks(p, '.maju'), '2 rumah direkod');
  assert.equal(await teks(p2, '.maju'), '2 rumah direkod');
  await c2.close();
}, { produksi: true });
uji('Live Dashboard pada telefon: KPI tepat, tukar Semua sesi, pautan pantas & kemas kini langsung dari petugas lain', async (p, c) => {
  await kes(p); await ke(p, 'dashboard');
  assert.match(await teks(p, '.grid-kpi'), /RUMAH DILAWATI\s*32\/56[\s\S]*BERJAYA DIMASUKI\s*26[\s\S]*81%[\s\S]*PENDUDUK DISARING\s*90[\s\S]*INDIVIDU BERGEJALA\s*2[\s\S]*KANAK-KANAK PERLU MMR\s*6/);
  assert.equal(await p.locator('.senarai-jalan li').count(), 4);
  assert.equal(await p.locator('.senarai-petugas li').count(), 4);
  /* Tukar ke Semua sesi (2 lokaliti) */
  await p.click('#skop-semua');
  assert.match(await teks(p, '.grid-kpi'), /RUMAH DILAWATI\s*41\/80[\s\S]*INDIVIDU BERGEJALA\s*4/);
  await p.click('#skop-kes');
  /* Klik tindakan pantas Lihat linelist terus dari kad KPI */
  await p.click('[data-a="dash-tapis"][data-k="GEJALA"]');
  assert.match(await teks(p, '.tugas h2'), /Linelist: 2 orang bergejala/);
  /* Dari halaman utama, butang Live Dashboard terus membuka dashboard */
  await semuaKes(p); await p.click('#b-buka-dashboard');
  assert.equal(await p.locator('.dash').count(), 1);
  /* Klik item suapan terkini membuka kad rumah itu */
  await p.click('.suapan-btn >> nth=0');
  assert.equal(await terbuka(p), true);
  await p.click('#tutup');

  /* Ujian segerak langsung ke skrin Live Dashboard telefon penyelia */
  const urlAwan = new URL('/segerak?bilik=uji-dash-live', p.url()).href;
  await p.click('#segerak'); await p.fill('#f-url', urlAwan); await p.fill('#f-kod', 'DASH-2026'); await p.click('#simpan');
  await p.waitForSelector('.pil-live:not(.luar)');
  await p.click('#skop-kes');
  const c2 = await c.browser().newContext({ viewport: { width: 390, height: 844 } });
  await c2.addInitScript(u => localStorage.setItem('eacd-segerak-1', JSON.stringify({ url: u, kod: 'DASH-2026', peranti: 'staf-lapangan' })), urlAwan);
  await c2.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  const p2 = await c2.newPage();
  await p2.goto(p.url().split('#')[0]);
  await p2.waitForSelector('.kes li');
  await p2.click('#pegawai'); await p2.fill('#f-nama', 'Fateen'); await radio(p2, 'f-jawatan-JM'); await p2.click('#simpan');
  await kes(p2, 'k1'); await buka(p2, J3 + '5'); await radio(p2, 'f-status-BERJAYA'); await radio(p2, 'f-adaGejala-tidak'); await p2.fill('#f-dewasa', '4'); await p2.click('#simpan');
  await p2.waitForSelector('.awan:not(.tunggu):not(.ralat)');
  await p.click('#b-segar-dash');
  await p.waitForFunction(() => document.querySelector('.grid-kpi')?.innerText.includes('33/56'));
  assert.match(await teks(p, '.senarai-petugas'), /Fateen \(JM\)/);
  await c2.close();
});
uji('salin baris: sedia ditampal, dan arahan menyebut baris tambahan', async (p, c) => {
  await c.grantPermissions(['clipboard-read', 'clipboard-write']); await kes(p); await p.click('#v-borang'); assert.match(await teks(p, '#isi'), /sel A5 Google Sheet, selepas anda menyisip 22 baris/);
  await p.click('#b-salin-jadual'); await p.waitForSelector('#toast div'); const t = await p.evaluate(() => navigator.clipboard.readText()); assert.match(t, /^1\t1\tJalan Contoh 1\tRahman \/ 012-555 0100\t2\t1\t1\t/); assert.equal(t.replace(/"[^"]*"/g, '').split('\n').length, 32);
  await semuaKes(p); await kes(p, 'k2'); await p.click('#v-borang'); assert.doesNotMatch(await teks(p, '#isi'), /menyisip/);
});

/* ---------- 4. Checklist, kes definisi, kawasan, pegawai ---------- */
uji('checklist: enam perkara, tanda dan klinik disimpan', async p => {
  await kes(p); await ke(p, 'checklist'); assert.equal(await p.locator('.semakan > li').count(), 6); assert.match(await teks(p, '.sempit h2'), /5 daripada 6/);
  await p.check('#s-termometer'); assert.match(await teks(p, '.sempit h2'), /6 daripada 6/); await p.fill('#f-klinik', 'Klinik Ujian'); await p.keyboard.press('Tab');
  await p.reload(); await p.waitForSelector('.semakan'); assert.equal(await p.isChecked('#s-termometer'), true); assert.equal(await p.inputValue('#f-klinik'), 'Klinik Ujian');
  await p.click('#b-linelist'); await p.waitForSelector('.dua2'); assert.equal(await p.locator('.dua2 tbody tr').count(), 2); await p.click('#l2-1'); assert.match(await teks(p, '.hasil.GEJALA'), /rujuk ke Klinik Ujian/);
});
uji('kes definisi: ayat dijana sendiri, tarikh boleh ditukar, tarikh terbalik ditolak', async (p, c) => {
  await c.grantPermissions(['clipboard-read', 'clipboard-write']); await kes(p); await ke(p, 'definisi'); const lama = await teks(p, '#ayat'); assert.match(lama, /lokaliti kes, Taman Contoh, yang bergejala demam dan ruam makulopapular/); assert.match(await teks(p, '#nota-julat'), /21 hari sebelum hingga 42 hari selepas/);
  await p.fill('#d-hingga', isoLalu(-90)); await p.dispatchEvent('#d-hingga', 'change'); assert.notEqual(await teks(p, '#ayat'), lama); assert.match(await teks(p, '#nota-julat'), /anda pilih sendiri/);
  await p.click('#b-salin-definisi'); await p.waitForSelector('#toast div'); assert.equal(await p.evaluate(() => navigator.clipboard.readText()), await teks(p, '#ayat'));
  await p.fill('#d-hingga', isoLalu(400)); await p.dispatchEvent('#d-hingga', 'change'); assert.match(await teks(p, '#nota-julat'), /lebih awal/); assert.equal(await teks(p, '#ayat'), lama);
});
uji('kawasan: tukar nama jalan membawa rekod sekali, dua nama boleh bertukar tempat', async p => {
  await kes(p); await ke(p, 'checklist'); await p.click('#b-kawasan'); await p.fill('#f-kawasan-0-jalan', 'Jalan Contoh 2'); await p.click('#simpan'); assert.match(await teks(p, '#silap'), /dua kali/);
  await p.fill('#f-kawasan-1-jalan', 'Jalan Contoh 1'); await p.click('#simpan'); let k = (await S(p)).kes[0];
  assert.equal(k.rumah[J2 + '7'].ketua, 'Kamal'); assert.equal(k.rumah[J1 + '9'].ketua, 'Prakash'); assert.equal(k.rumah[J1 + '9'].id, J1 + '9'); assert.equal(k.alamat.jalan, 'Jalan Contoh 2'); assert.equal(Object.keys(k.rumah).length, 32);
  await batal(p); k = (await S(p)).kes[0]; assert.equal(k.rumah[J1 + '7'].ketua, 'Kamal');
});
uji('kawasan: julat separuh, julat terbalik dan jalan yang ada rekod dihalang', async p => {
  await kes(p); await ke(p, 'checklist'); await p.click('#b-kawasan'); await p.fill('#f-kawasan-3-hingga', ''); await p.click('#simpan'); assert.match(await teks(p, '#silap'), /kedua-dua nombor/); assert.equal(await fokus(p), 'f-kawasan-3-hingga');
  await p.fill('#f-kawasan-3-dari', '9'); await p.fill('#f-kawasan-3-hingga', '3'); await p.click('#simpan'); assert.match(await teks(p, '#silap'), /lebih kecil/); await p.fill('#f-kawasan-3-hingga', '12');
  await p.click('#buang-kawasan-0'); await p.click('#simpan'); assert.match(await teks(p, '#silap'), /Jalan Contoh 1 masih ada rumah/); await batal(p); await p.click('#simpan'); assert.equal(await terbuka(p), false); assert.equal((await S(p)).kes[0].kawasan[3].dari, 9);
});
uji('pegawai pemeriksa: nama dan jawatan dicop pada rumah seterusnya', async p => {
  await p.click('#pegawai'); assert.deepEqual(await p.locator('label:has([name="f-jawatan"])').allInnerTexts(), ['JM', 'SN', 'Sister', 'MA', 'PPKP', 'PKP']);
  await p.fill('#f-nama', ''); await p.click('#simpan'); assert.match(await teks(p, '#silap'), /Isi nama/); await p.fill('#f-nama', 'Pegawai Uji'); await radio(p, 'f-jawatan-PKP'); await p.fill('#f-tempat', 'PKD Uji'); await p.click('#simpan');
  await buka(p, J3 + '5', 'k1'); await radio(p, 'f-status-KOSONG'); await p.click('#simpan'); const h = (await rekod(p, J3 + '5')).sejarah[0]; assert.deepEqual([h.nama, h.jawatan, h.tempat], ['Pegawai Uji', 'PKP', 'PKD Uji']);
  await p.click('#v-borang'); assert.match(await teks(p, '.pasang'), /Pegawai Uji \(PKP\)[\s\S]*PKD Uji/);
});

/* ---------- 5. Data dan keselamatan ---------- */
const LAMA = { v: 1, op: { kes: 'LAMA-1', lokaliti: 'Lokaliti Lama', onset: isoLalu(8), notifikasi: isoLalu(6) + 'T09:00', senarai: { rujukan: true }, kawasan: [{ jalan: 'Jalan Lama', dari: 1, hingga: 4, pasukan: 1 }] },
  rumah: { 'Jalan Lama|1': { id: 'Jalan Lama|1', jalan: 'Jalan Lama', no: '1', indeks: true, status: 'BERJAYA', ketua: 'Ketua Lama', tel: '012', dewasa: 3, adaGejala: false, catatan: '', sebab: '', anak: [{ id: 'b', nama: 'Adik Lama', mykid: '', lahir: isoLalu(500), dos: 0, bukti: 'lisan' }], gejala: [], sejarah: [{ masa: isoLalu(5) + 'T10:00', status: 'BERJAYA', oleh: 'JM' }] } }, draf: {}, ui: { peranan: 'JM' } };
uji('rekod versi pertama dalam pelayar pengguna ditukar, bukan hilang', async p => {
  assert.match(await teks(p, '.kes li:first-child'), /Lokaliti Lama\s+LAMA-1[\s\S]*1 daripada 4 rumah/); await kes(p); await buka(p, 'Jalan Lama|1'); assert.equal(await p.inputValue('#f-anak-0-nama'), 'Adik Lama'); assert.equal(await p.isChecked('#f-anak-0-sumber-penjaga'), true);
}, { awal: `if (!localStorage.getItem('${KUNCI}')) localStorage.setItem('${KUNCI_LAMA}', ${JSON.stringify(JSON.stringify(LAMA))});` });
const G2 = lagi => ({ demam: false, ruam: false, batuk: false, selesema: false, mata: false, ruamMula: '', suhu: '', sampel: false, rujuk: '', ...lagi });
const V2 = { v: 2, pegawai: { nama: 'Pegawai Lama', jawatan: 'SN', tempat: 'KK' }, ui: { kes: 'z', paparan: 'rumah', tapis: '', pasukan: '' }, laci: { jenis: 'rumah', kunci: 'J|1' },
  kes: [{ id: 'z', no: 'V2-1', jenis: 'DEWASA', pkd: 'PKD Contoh', lokaliti: 'Lokaliti V2', notifikasi: isoLalu(3), daftar: isoLalu(2), ruam: isoLalu(5), alamat: { no: '1', jalan: 'J' }, definisi: { dari: '', hingga: '' }, klinik: 'KK Contoh', kawasan: [{ id: 'w', jalan: 'J', dari: 1, hingga: 4, pasukan: 1 }], senarai: { arahan: true, risalah: false, termometer: false }, draf: {},
    rumah: { 'J|1': { id: 'J|1', jalan: 'J', no: '1', status: 'BERJAYA', ketua: 'K', tel: '012', dewasa: 3, adaGejala: true, catatan: '', sejarah: [{ masa: isoLalu(1) + 'T10:00', status: 'BERJAYA', nama: 'P', jawatan: 'SN', tempat: 'KK' }], anak: [],
      orang: [{ id: 'o1', nama: 'Dewasa', umur: '34', dos: 'x', sumber: 'sendiri', gejala: G2({ demam: true, ruam: true, mata: true, ruamMula: isoLalu(2), sampel: true, rujuk: 'KK' }) }, { id: 'o2', nama: 'Tujuh', umur: '7', dos: 2, sumber: 'buku', gejala: G2() }] } } }] };
uji('rekod versi kedua, yang sudah ada dalam pelayar pengguna, dinaik taraf dan laci yang terbuka dibuka semula', async p => {
  await p.waitForSelector('#laci[open]'); assert.deepEqual([await p.inputValue('#f-orang-0-nama'), await p.inputValue('#f-anak-0-nama'), await p.inputValue('#f-dewasa'), await p.isChecked('#f-orang-0-gejala-sampel-YA'), await p.inputValue('#f-orang-0-gejala-ruamMula')], ['Dewasa', 'Tujuh', '2', true, isoLalu(2)]);
  assert.match(await p.inputValue('#f-catatan'), /Tujuh: umur 7 tahun/); await p.click('#surat-orang-0'); assert.match(await teks(p, '.kertas'), /PESAKIT : Dewasa, 34 tahun/); await p.click('.kaki [data-a=tutup]'); await p.click('#tutup'); assert.match(await teks(p, '.kes li:first-child'), /Lokaliti V2/);
}, { awal: `if (!localStorage.getItem('${KUNCI}')) localStorage.setItem('${KUNCI2}', ${JSON.stringify(JSON.stringify(V2))});` });
uji('teks berniat jahat dipaparkan sebagai teks di semua skrin', async p => {
  const x = '<img src=x onerror="window.__xss=1">"\'><script>window.__xss=1</script>';
  await p.click('#pegawai'); await p.fill('#f-nama', x); await p.fill('#f-tempat', x); await p.click('#simpan');
  await p.click('#b-kes-baru'); await radio(p, 'f-jenis-DEWASA'); for (const m of ['no', 'lokaliti', 'pkd', 'alamat-jalan', 'alamat-no']) await p.fill('#f-' + m, x); await p.fill('#f-ruam', isoLalu(3)); await p.click('#simpan');
  await p.fill('#f-klinik', x); await p.click('summary'); for (const m of ['pegawai', 'tel', 'cprc', 'epid']) await p.fill('#f-surat-' + m, x); await p.keyboard.press('Tab'); await p.click('a.btn.utama'); await p.click('.rumah'); await radio(p, 'f-status-BERJAYA'); await radio(p, 'f-adaGejala-ya');
  for (const m of ['ketua', 'tel', 'catatan']) await p.fill('#f-' + m, x);
  for (const m of ['orang', 'anak']) { await p.click('#tambah-' + m); await p.fill(`#f-${m}-0-nama`, x); for (const g of ['demam', 'ruam', 'batuk']) await radio(p, `f-${m}-0-gejala-${g}`); await p.fill(`#f-${m}-0-gejala-suhu`, '"><b'); await radio(p, `f-${m}-0-gejala-sampel-YA`); }
  await p.click('#surat-orang-0'); assert.equal(await p.locator('.kertas img, .kertas script').count(), 0); assert.match(await teks(p, '.kertas'), /<script>window/); await p.click('.kaki [data-a=tutup]');
  await p.fill('#f-anak-0-mykid', '"><img src=x>'); await radio(p, 'f-anak-0-status-CICIR'); await p.click('#simpan');
  for (const t of ['GEJALA', 'MMR']) { await p.click('#t-' + t); assert.equal(await p.locator('#isi img, #isi script').count(), 0); await p.click('#t-' + t); }
  await p.click('#v-lampiran'); assert.equal(await p.locator('#isi img, #isi script').count(), 0); await p.click('#v-borang'); await p.click('.borang tbody button'); await p.click('#tutup'); for (const h of ['checklist', 'definisi']) await ke(p, h); await semuaKes(p);
  await p.waitForTimeout(80); assert.equal(await p.evaluate(() => window.__xss), undefined); assert.equal(await p.locator('body img, #isi script, #laci script').count(), 0);
});
uji('storan pelayar disekat: aplikasi tetap berjalan dan memberi amaran', async p => {
  await p.click('#b-contoh'); await buka(p, J3 + '5', 'k1'); await radio(p, 'f-status-KOSONG'); await p.click('#simpan'); assert.match(await teks(p, '#toast'), /pelayar menyekat storan/); assert.equal(await kira(p, 'KOSONG'), 3);
}, { awal: () => { Storage.prototype.setItem = () => { throw new Error('disekat'); }; Storage.prototype.getItem = () => { throw new Error('disekat'); }; } });
uji('sandaran JSON luar talian: eksport dari satu peranti dan gabung ke peranti lain tanpa internet', async p => {
  await kes(p, 'k2'); await buka(p, 'Blok A|10'); await radio(p, 'f-status-BERJAYA'); await radio(p, 'f-adaGejala-tidak'); await p.fill('#f-ketua', 'Puan Sandaran'); await p.fill('#f-dewasa', '3'); await p.click('#simpan');
  await p.click('#segerak');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#b-eksport-json')]);
  const laluanFail = await dl.path();
  await p.click('#tutup'); await semuaKes(p); await p.click('#b-kosongkan');
  assert.equal(await p.locator('.kes li').count(), 0);
  await p.click('#segerak'); await p.setInputFiles('#fail-json', laluanFail);
  await p.waitForSelector('.kes li');
  assert.equal((await rekod(p, 'Blok A|10', 1)).ketua, 'Puan Sandaran');
});
uji('kosongkan semua: keadaan kosong masuk akal, dan boleh dibatalkan', async p => {
  await p.click('#b-kosongkan'); assert.match(await teks(p, '#isi'), /Belum ada kes/); await p.evaluate(() => { location.hash = 'borang'; }); await p.waitForTimeout(50); assert.match(await teks(p, '#isi'), /Belum ada kes/);
  await batal(p); assert.equal((await S(p)).kes.length, 2);
});
uji('kes tanpa alamat: borang meminta kawasan dahulu', async p => {
  await p.click('#b-kes-baru'); await radio(p, 'f-jenis-KANAK'); await p.fill('#f-no', 'UJI-2'); await p.fill('#f-lokaliti', 'Kampung Contoh'); await p.click('#simpan'); await ke(p, 'borang'); assert.match(await teks(p, '#isi'), /Bahagikan kawasan ACD dahulu/);
  await p.click('#b-kawasan'); await p.fill('#f-kawasan-0-jalan', 'Lorong 1'); await p.click('#simpan'); assert.match(await teks(p, '.jalan'), /Lorong 1/); await ke(p, 'definisi'); assert.match(await teks(p, '#nota-julat'), /Pilih kedua-dua tarikh/); await ke(p, 'borang'); await p.click('#v-borang'); assert.match(await teks(p, '.borang'), /Belum ada rumah direkod/); assert.equal(await p.locator('#b-salin-jadual').count(), 0);
});
uji('butang Kembali pelayar mengikut bahagian yang dilawati', async p => {
  await kes(p); await ke(p, 'definisi'); await p.goBack(); await p.waitForSelector('.peta'); await p.goBack(); await p.waitForSelector('.kes'); assert.equal(await p.locator('.tab').isVisible(), false);
});
uji('butang Kembali telefon menutup borang rumah tanpa menghilangkan draf', async p => {
  await kes(p); await ke(p, 'checklist'); await ke(p, 'borang'); await buka(p, J3 + '5'); await radio(p, 'f-status-BERJAYA'); await p.fill('#f-ketua', 'Belum Simpan');
  await p.goBack(); await p.waitForSelector('.semakan'); assert.equal(await terbuka(p), false); await ke(p, 'borang'); await p.click('.draf button'); assert.equal(await p.inputValue('#f-ketua'), 'Belum Simpan');
});
uji('nama klinik tidak hilang jika bertukar aplikasi semasa menaip', async p => {
  await kes(p); await ke(p, 'checklist'); await p.fill('#f-klinik', 'Klinik Separuh Taip'); await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); assert.equal(await p.inputValue('#f-klinik'), 'Klinik Separuh Taip');
});
uji('kes yang tersalah daftar boleh dipadam, dan dibatalkan', async p => {
  await kes(p, 'k2'); await ubahKes(p); await p.click('#b-padam-kes'); await p.waitForSelector('.kes'); assert.equal(await p.locator('.kes li').count(), 1); assert.match(await teks(p, '#toast'), /CONTOH-02 dipadam/);
  await batal(p); assert.equal(await p.locator('.kes li').count(), 2); assert.equal(Object.keys((await S(p)).kes[1].rumah).length, 9);
});
uji('papan kekunci sahaja: buka, isi, simpan, fokus kembali ke rumah tadi', async p => {
  await p.focus('#k-k1'); await p.keyboard.press('Enter'); await p.waitForSelector('.rumah'); await p.focus(`.rumah[data-id="Jalan Contoh 4|1"]`); await p.keyboard.press('Enter'); assert.equal(await fokus(p), 'laci-tajuk');
  await p.keyboard.press('Tab'); await p.keyboard.press('Tab'); await p.keyboard.press('Space'); await p.keyboard.press('ArrowRight'); assert.equal(await fokus(p), 'f-status-BERKUNCI');
  await p.focus('#simpan'); await p.keyboard.press('Enter'); assert.equal(await p.evaluate(() => document.activeElement.dataset.id), 'Jalan Contoh 4|1');
});

/* ---------- 6. Halaman rumah: pada telefon hanya perkara yang perlu untuk mengisi ---------- */
uji('telefon: kes baharu menunjukkan satu langkah dan rumahnya sahaja, tanpa sebarang sifar', async p => {
  await kesBaharu(p); assert.equal(await teks(p, '#b-mula'), 'Isi rumah 12, jalan 1'); assert.match(await teks(p, '.jenama'), /Lokaliti Uji\s*UJI-7/);
  assert.equal(await p.locator('.petunjuk, .jumlah, #b-jumlah').count(), 0); assert.doesNotMatch(await teks(p, '#isi'), /\b0\b/);
  const r = await p.evaluate(() => ({ mula: document.querySelector('#b-mula').getBoundingClientRect().bottom, nama: document.querySelector('.jalan').getBoundingClientRect().bottom, rumah: document.querySelector('.rumah').getBoundingClientRect().top, tatal: document.documentElement.scrollHeight - innerHeight }));
  assert.ok(r.mula < 280, `butang mula berakhir pada ${r.mula}px`); assert.ok(r.nama <= r.rumah, 'nama jalan mesti di atas rumahnya'); assert.equal(r.tatal, 0);
  await p.click('#b-mula'); assert.equal(await teks(p, '#laci-tajuk'), 'Rumah 12'); await radio(p, 'f-status-BERKUNCI'); await p.click('#simpan');
  assert.equal(await teks(p, '#b-mula'), 'Tambah rumah, jalan 1'); assert.equal(await teks(p, '.maju'), '1 rumah direkod'); assert.deepEqual(await petunjuk(p), ['Berkunci 1']);
  await p.click('#b-mula'); assert.equal(await fokus(p), 'f-no');
});
uji('telefon: jumlah borang tiada pada halaman mengisi, dan satu ketikan dari bawah peta', async p => {
  await kes(p); assert.equal(await p.locator('.jumlah:visible').count(), 0); await p.click('#b-jumlah');
  assert.equal(await p.getAttribute('#v-borang', 'aria-pressed'), 'true'); assert.equal(await fokus(p), 'v-borang'); assert.equal(await p.evaluate(() => scrollY), 0);
  assert.equal(await p.locator('.jumlah:visible').count(), 1); assert.ok(await p.evaluate(() => document.querySelector('.jumlah').getBoundingClientRect().top < 320));
  await p.click('#v-rumah'); await p.waitForSelector('.peta'); assert.equal(await p.locator('.jumlah:visible').count(), 0);
});
uji('komputer: jumlah kekal di sebelah peta, dan muncul selepas rumah pertama direkod', async p => {
  await kes(p); assert.equal(await p.locator('.jumlah:visible').count(), 1); assert.equal(await p.locator('#b-jumlah').isVisible(), false); assert.equal(await teks(p, '.jenama'), 'e-ACD Measles');
  await p.click('#v-borang'); assert.equal(await p.locator('.jumlah:visible').count(), 0); await semuaKes(p);
  await kesBaharu(p); assert.equal(await p.locator('.jumlah').count(), 0); await p.click('#b-mula'); await radio(p, 'f-status-KOSONG'); await p.click('#simpan'); assert.equal(await jumlah(p, 'Status ACD', 'Kosong / terbiar'), 1);
}, { lebar: 1280 });
uji('langkah seterusnya melangkau draf, ikut pasukan, dan menjadi borang apabila semua rumah direkod', async p => {
  await kes(p); assert.equal(await teks(p, '.maju'), '32/56 rumah direkod'); assert.equal(await teks(p, '#b-mula'), 'Isi rumah 5, Jalan Contoh 3');
  await p.click('#b-mula'); await radio(p, 'f-status-BERJAYA'); await p.click('#tutup'); assert.match(await teks(p, '.draf'), /Sambung draf: Jalan Contoh 3, rumah 5/); assert.equal(await teks(p, '#b-mula'), 'Isi rumah 7, Jalan Contoh 3');
  await p.selectOption('#pasukan', '1'); assert.equal(await teks(p, '.maju'), '28/28 rumah direkod'); assert.equal(await p.locator('#b-mula').count(), 0);   // draf masih menunggu
  await p.click('.draf [data-a=buang-draf]'); assert.equal(await p.locator('.draf').count(), 0); assert.equal(await fokus(p), 'b-mula'); assert.equal(await teks(p, '#b-mula'), 'Semua rumah direkod. Lihat borang');
  await batal(p); assert.equal(await p.locator('.draf').count(), 1); assert.equal((await S(p)).kes[0].draf[J3 + '5'].status, 'BERJAYA');
  await p.click('.draf [data-a=buang-draf]'); await p.click('#b-mula'); assert.equal(await p.getAttribute('#v-borang', 'aria-pressed'), 'true');
});
uji('beberapa draf dilipat menjadi satu baris, supaya langkah seterusnya tidak ditolak ke bawah', async p => {
  await kes(p); const y = () => p.evaluate(() => document.querySelector('#b-mula').getBoundingClientRect().top), asal = await y();
  for (const n of [5, 7, 9]) { await buka(p, J3 + n); await radio(p, 'f-status-BERJAYA'); await p.click('#tutup'); }
  assert.equal(await teks(p, '.draf summary'), '3 draf belum disimpan'); assert.ok(await y() - asal < 70); assert.equal(await p.locator('.draf p:visible').count(), 0);
  await p.click('.draf summary'); assert.equal(await p.locator('.draf p:visible').count(), 3); await p.click('.draf p:nth-of-type(2) [data-a=buang-draf]'); assert.equal(await p.locator('.draf p:visible').count(), 2);   // lipatan kekal terbuka
  await p.click('#v-borang'); assert.equal(await p.locator('details').evaluate(d => d.open), false);
});
uji('petunjuk: hanya keadaan yang ada, dan nombornya sama dengan senarai yang dibukanya', async p => {
  await kes(p, 'k2'); assert.deepEqual(await petunjuk(p), ['Bergejala 2', 'Berkunci 1', 'Belum dilawati 15', 'Selesai 5', 'Kosong 1']); await semuaKes(p);
  await kes(p); assert.equal(await kira(p, 'MMR'), 6); await p.click('#t-MMR'); assert.equal(await p.locator('.tugas li').count(), 6); assert.equal(await kira(p, 'GEJALA'), 2); await p.click('#t-GEJALA'); assert.equal(await p.locator('.tugas li').count(), 2); await semuaKes(p);
  /* satu-satunya kanak-kanak yang perlu MMR tinggal di rumah merah: ia tidak boleh hilang daripada petunjuk */
  await kesBaharu(p); await p.click('#b-mula'); await radio(p, 'f-status-BERJAYA'); await radio(p, 'f-adaGejala-ya'); await p.click('#tambah-anak'); await radio(p, 'f-anak-0-gejala-demam'); await p.fill('#f-anak-0-lahir', isoLalu(700)); await radio(p, 'f-anak-0-dos-0'); await p.click('#simpan');
  assert.deepEqual(await petunjuk(p), ['Bergejala 1', 'Perlu MMR 1']);
});

/* ---------- 7. Susun atur dan kebolehcapaian pada semua saiz dan tema ---------- */
/* Lawat setiap skrin dan setiap laci, dan jalankan satu semakan pada setiap satunya */
async function lawatSemua(p, periksa) {
  await periksa('kes'); await p.click('#b-kes-baru'); await p.click('#simpan'); await periksa('laci kes'); await p.click('#tutup');
  await p.click('#pegawai'); await periksa('laci pegawai'); await p.click('#tutup');
  await p.click('#segerak'); await periksa('laci segerak'); await p.click('#tutup');
  await kes(p); await periksa('peta'); await buka(p, J1 + '7'); for (const g of ['vesikel', 'selesema', 'batuk', 'sampel-YA']) await radio(p, 'f-anak-0-gejala-' + g); await periksa('laci kanak-kanak');
  await p.click('#surat-anak-0'); await periksa('laci surat'); await p.click('#tutup'); await p.click('#tutup');
  await p.click('#t-GEJALA'); await periksa('linelist'); await p.click('#t-MMR'); await periksa('perlu MMR'); await p.click('#t-MMR');
  await p.click('#v-borang'); await p.click('summary'); await periksa('borang penuh'); await p.click('#v-lampiran'); await periksa('lampiran'); await ke(p, 'dashboard'); await periksa('dashboard'); await ke(p, 'definisi'); await periksa('definisi'); await ke(p, 'checklist'); await p.click('summary'); await periksa('checklist');
  await p.click('#b-kawasan'); await periksa('laci kawasan'); await p.click('#tutup'); await semuaKes(p);
  await buka(p, 'Blok A|5', 'k2'); await p.fill('#f-orang-1-umur', '7'); await p.dispatchEvent('#f-orang-1-umur', 'change'); await periksa('laci dewasa'); await p.click('#tutup'); await semuaKes(p);
  await kesBaharu(p); await p.click('.jalan button'); await p.fill('#f-no', 'Kilang Contoh Lot 12A'); await p.click('#tutup'); await periksa('kes baharu dengan draf');
  await p.click('#pegawai'); await p.fill('#f-nama', 'Petugas Contoh Bernama Panjang'); await radio(p, 'f-jawatan-Sister'); await p.click('#simpan'); await p.click('#b-mula'); await radio(p, 'f-status-BERJAYA'); await p.click('#tutup'); await p.click('.draf summary'); await periksa('nama panjang dan dua draf');
}
for (const lebar of [320, 360, 390, 700, 768, 900, 1280]) uji(`lebar ${lebar}px: tiada skrol ke sisi, sasaran sentuh cukup besar`, async p => {
  await lawatSemua(p, async di => {
    const r = await p.evaluate(() => { const W = document.documentElement.clientWidth, akar = document.querySelector('dialog[open]') || document.body;
      const terkeluar = [...akar.querySelectorAll('*')].filter(n => { const b = n.getBoundingClientRect(); return b.width > 1 && (b.right > W + 1 || b.left < -1) && !n.closest('.petunjuk,svg,.skrol'); }).map(n => n.tagName + '.' + n.className).slice(0, 5);
      const kecil = [...akar.querySelectorAll('button,a,select,input:not([type=radio]):not([type=checkbox]),summary')].filter(n => { const b = n.getBoundingClientRect(); return b.width && (b.height < 43.5 || b.width < 30); }).map(n => (n.id || n.textContent.trim()) + ' ' + Math.round(n.getBoundingClientRect().width) + 'x' + Math.round(n.getBoundingClientRect().height)).slice(0, 5);
      const potong = [...akar.querySelectorAll('.btn,.seg label span,.tab a,.tukar button,.pegawai')].filter(n => n.offsetWidth && n.scrollWidth > n.clientWidth + 1).map(n => n.textContent.trim()).slice(0, 5);
      return { skrol: document.documentElement.scrollWidth - W, terkeluar, kecil, potong }; });
    assert.ok(r.skrol <= 0, `${di}: skrol sisi ${r.skrol}px`); assert.deepEqual(r.terkeluar, [], di); assert.deepEqual(r.kecil, [], di); assert.deepEqual(r.potong, [], di + ': teks terpotong');
  });
}, { lebar });
if (process.env.AXE) for (const tema of ['light', 'dark']) uji(`axe WCAG 2 A dan AA, tema ${tema}`, async p => {
  await p.addScriptTag({ path: process.env.AXE });
  await lawatSemua(p, async di => { const v = await p.evaluate(() => axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] }).then(r => r.violations.map(v => v.id + ': ' + v.nodes.slice(0, 3).map(n => n.target + ' ' + (n.any[0]?.message || n.failureSummary)).join(' | ')))); assert.deepEqual(v, [], di); });
}, { tema });

(async () => {
  await new Promise(r => pelayan.listen(0, '127.0.0.1', r));
  const asal = `http://127.0.0.1:${pelayan.address().port}/`, pelayar = await chromium.launch();
  const [ke1, daripada] = (process.env.BAHAGIAN || '1/1').split('/').map(Number);
  const pilih = ujian.filter((u, n) => u.nama.includes(process.env.HANYA || '') && n % daripada === ke1 - 1);
  let gagal = 0, i = 0;
  const pekerja = async () => { while (i < pilih.length) {
    const u = pilih[i++], ralat = [], t0 = Date.now();
    const c = await pelayar.newContext({ viewport: { width: u.lagi.lebar || 390, height: 844 }, colorScheme: u.lagi.tema || 'light', reducedMotion: 'reduce' });
    try {
      if (u.lagi.awal) await c.addInitScript(u.lagi.awal);
      else if (!u.lagi.produksi) await c.addInitScript(([k, d]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, d); }, [KUNCI, DATA_CONTOH]);
      await c.route(/fonts\.(googleapis|gstatic)\.com/, r => process.env.FON ? r.continue() : r.abort());
      const p = await c.newPage(); p.setDefaultTimeout(5000);
      p.on('pageerror', e => ralat.push(e.message));
      await p.goto(asal); await p.waitForSelector('.kes, .kosong');
      await u.laku(p, c); assert.deepEqual(ralat, []); u.hasil = 'lulus';
    } catch (e) { gagal++; u.hasil = 'GAGAL  ' + String(e.message).split('\n').slice(0, 12).join('\n         ') + (ralat.length ? '\n         ralat halaman: ' + ralat.join('; ') : '') + '\n         ' + (String(e.stack).match(/aliran\.e2e\.js:\d+/) || ''); }
    u.masa = Date.now() - t0;
    await c.close();
  } };
  await Promise.all(Array.from({ length: 6 }, pekerja));
  for (const u of pilih) console.log((u.hasil === 'lulus' ? 'ok     ' : 'gagal  ') + u.nama + ` (${(u.masa / 1000).toFixed(1)}s)` + (u.hasil === 'lulus' ? '' : '\n       ' + u.hasil));
  console.log(`\n${pilih.length - gagal}/${pilih.length} lulus`);
  await pelayar.close(); pelayan.close(); process.exit(gagal ? 1 : 0);
})();
