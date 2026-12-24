/* Ujian borang ACD, fail Excel dan data tersimpan. Jalankan dari folder e-acd: node --test */
const test = require('node:test'), eq = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), zlib = require('node:zlib');
const AKAR = path.join(__dirname, '..', 'prototaip') + '/';
const R = require(AKAR + 'rules.js'), B = require(AKAR + 'borang.js'), Excel = require(AKAR + 'excel.js');
/* data.js ialah skrip pelayar: muatkan dengan storan tiruan */
function simpanan(storan = {}, sekat = false) {
  const localStorage = { getItem: k => { if (sekat) throw new Error('disekat'); return storan[k] ?? null; }, setItem: (k, v) => { if (sekat) throw new Error('disekat'); storan[k] = v; } };
  return vm.runInNewContext(fs.readFileSync(AKAR + 'data.js', 'utf8') + ';Simpanan', { ACD: R, localStorage, Date, Math, JSON });
}
const P = simpanan(), HARI = P.hariIni(), S = P.contoh(), [k1, k2] = S.kes, semua = k => Object.values(k.rumah);
const biasa = o => JSON.parse(JSON.stringify(o));                                // buang prototaip dari konteks vm
const masa = i => '2026-12-22T' + String(8 + Math.floor(i / 60)).padStart(2, '0') + ':' + String(i % 60).padStart(2, '0');
const rumah = (i, lagi = {}) => Object.assign(P.rumahBaru('J', i), { status: 'BERJAYA', dewasa: 2, adaGejala: false, sejarah: [{ masa: masa(i), status: 'BERJAYA', nama: 'P', jawatan: 'JM', tempat: 'T' }] }, lagi);
const lahir = bulan => R.tambahHari(R.tambahBulan(HARI, -bulan), -3);

test('kepala kedua-dua borang: setiap sel ditutup tepat sekali', () => {
  for (const [kepala, lajur, baris] of [[B.KEPALA, B.LAJUR, 3], [B.KEPALA2, B.LAJUR2, 2]]) {
    const kira = {};
    for (const [julat] of kepala) {
      const [a, b] = julat.split(':');
      for (let c = a.charCodeAt(0); c <= b.charCodeAt(0); c++) for (let r = +a[1]; r <= +b[1]; r++) kira[String.fromCharCode(c) + r] = (kira[String.fromCharCode(c) + r] || 0) + 1;
    }
    eq.equal(Object.keys(kira).length, lajur.length * baris);
    eq.ok(Object.values(kira).every(n => n === 1));
  }
  eq.deepEqual([B.LAJUR.length, B.LAJUR2.length], [16, 19]);
});

test('tajuk lajur: umur 7 tahun kini dalam lajur kanak-kanak, Lampiran 2 ikut borang bercetak', () => {
  const tajuk = Object.fromEntries(B.KEPALA);
  eq.deepEqual([tajuk['E3:E4'], tajuk['F3:F4']], ['Dewasa & 8 tahun keatas', 'Kanak-kanak (7 tahun dan ke bawah)']);
  eq.deepEqual(B.KEPALA2.map(z => z[1]), ['BIL', 'NAMA', 'ALAMAT', 'NO TEL', 'UMUR', 'GEJALA & TARIKH ONSET (TANDAKAN (/) DAN TARIKH GEJALA BERMULA)', 'DEMAM', 'TARIKH', 'RUAM MACULOPAPULAR', 'TARIKH',
    'RUAM MACULO-VESICULAR', 'TARIKH', 'SELSEMA', 'TARIKH', 'BATUK', 'TARIKH', 'CONJUNCTIVITIS', 'TARIKH', 'ARAHAN PENGAMBILAN SAMPEL YA/TIDAK, TARIKH', 'TARIKH VAKSINASI']);
});

test('kes 1 (kanak-kanak): JUMLAH sama dengan kiraan tangan', () => {
  const J = B.jumlah(B.senarai(semua(k1), HARI));
  eq.deepEqual(J, { dewasa: 67, kanak: 23, LENGKAP: 13, BELUM_LAYAK: 2, DUE2: 2, ENGGAN: 1, CICIR: 3, gejala: 2, berjaya: 26, berkunci: 4, kosong: 2 });
  /* 23 kanak-kanak, 21 dalam lajur status. Dua lagi ada dalam Catatan: Darwish (due dose ke 1) dan Sofea (belum pasti). */
  const catatan = B.senarai(semua(k1), HARI).map(b => b.catatan).join('\n');
  eq.match(catatan, /Darwish, [\d-]+, due dose ke 1/);
  eq.match(catatan, /Sofea, status MMR belum pasti, maklumat penjaga/);
});

test('kes 2 (dewasa): orang dewasa bergejala masuk borang dan linelist, tetapi bukan lajur status MMR', () => {
  const s = B.senarai(semua(k2), HARI), J = B.jumlah(s);
  eq.deepEqual([J.dewasa, J.kanak, J.gejala, J.LENGKAP], [20, 1, 2, 1]);
  eq.deepEqual([J.BELUM_LAYAK, J.DUE2, J.ENGGAN, J.CICIR], [0, 0, 0, 0]);
  const L = B.linelist(semua(k2), k2, HARI);
  eq.deepEqual(L.map(o => [o.nama, o.umur, o.anak, o.definisi]), [['Mei Ling', '31 tahun', false, 'YA'], ['Kumar', '42 tahun', false, 'YA']]);
  eq.match(s[4].catatan, /Mei Ling \(31 tahun\), bergejala, 38\.7 °C, MMR tidak pasti, maklumat diri sendiri\nJia Hui \(9 tahun\), MMR 2 dos/);
  eq.match(s[6].catatan, /Kumar \(42 tahun\), bergejala, 38\.1 °C, dirujuk ke klinik kesihatan, MMR tidak pasti, maklumat diri sendiri/);   // status dewasa dalam Catatan
  eq.deepEqual(biasa(B.dosDewasa(semua(k2))), { 0: 1, 1: 0, 2: 1, x: 3 });
});

test('Lampiran 2: tanda, tarikh, arahan sampel dan vaksinasi setiap orang bergejala', () => {
  const t = n => B.tarikhBorang(R.tambahHari(HARI, n)), kosong = Object.fromEntries(R.GEJALA.flatMap(([k]) => [[k, ''], [k + 'Mula', '']]));
  const papar = k => B.lampiran2(semua(k), k, HARI).map(({ x, ke, ...b }) => { eq.ok(x.id); return biasa({ ...b, ke }); });
  eq.deepEqual(papar(k1), [
    { ...kosong, bil: 1, nama: 'Nurin', alamat: '7, Jalan Contoh 1, Taman Contoh', tel: '012-555 0106', umur: '16 bulan', demam: '/', demamMula: t(-3), ruam: '/', ruamMula: t(-1), mata: '/', mataMula: t(-2), sampel: '', vaksin: t(-205) + ' (1 dos)', ke: 'anak-0' },
    { ...kosong, bil: 2, nama: 'Arjun', alamat: '9, Jalan Contoh 2, Taman Contoh', tel: '012-555 0122', umur: '5 tahun 6 bulan', demam: '/', demamMula: t(-4), ruam: '/', ruamMula: t(-2), sampel: 'Ya, ' + t(-1), vaksin: B.tarikhBorang(R.tambahHari(R.tambahBulan(HARI, -54), 3)) + ' (2 dos)', ke: 'anak-0' }]);
  eq.deepEqual(papar(k2).map(b => [b.nama, b.umur, b.batuk, b.batukMula, b.mata, b.mataMula, b.sampel, b.vaksin, b.ke]),
    [['Mei Ling', '31 tahun', '/', t(-4), '', '', '', 'Tidak pasti', 'orang-0'], ['Kumar', '42 tahun', '', '', '/', t(-4), 'Ya, ' + t(-1), 'Tidak pasti', 'orang-0']]);
  /* Tarikh gejala yang tandanya sudah dibuang tidak boleh terbawa ke borang */
  const satu = (g, lagi) => B.lampiran2([rumah(1, { adaGejala: true, orang: [P.dewasaBaru({ nama: 'D', umur: '30', gejala: P.gejalaBaru({ demam: true, ...g }), ...lagi })] })], k2, HARI)[0];
  eq.equal(satu({ batukMula: HARI }).batukMula, '');
  eq.deepEqual([satu({ sampel: 'TIDAK' }).sampel, satu({ sampel: 'YA' }).sampel], ['Tidak', 'Ya']);
  eq.deepEqual([null, 0, 1, 2].map(dos => satu({}, { dos }).vaksin), ['', 'Tiada dos', '1 dos, tarikh tiada', '2 dos, tarikh tiada']);
});

test('400 rumah rawak: jumlah borang sentiasa seimbang', () => {
  let benih = 7; const rawak = n => (benih = benih * 48271 % 2147483647) % n;
  const g = () => P.gejalaBaru({ demam: !rawak(3), ruam: !rawak(3), mata: !rawak(4) });
  const H = Array.from({ length: 400 }, (_, i) => rumah(i, {
    status: ['BERJAYA', 'BERJAYA', 'BERJAYA', 'BERKUNCI', 'ENGGAN', 'KOSONG'][rawak(6)], dewasa: rawak(5) ? rawak(9) : null, adaGejala: [true, false, null][rawak(3)],
    orang: Array.from({ length: rawak(3) }, () => P.dewasaBaru({ umur: String(8 + rawak(80)), dos: [0, 1, 2, 'x', null][rawak(5)], gejala: g() })),
    anak: Array.from({ length: rawak(4) }, () => P.anakBaru({ lahir: rawak(8) ? lahir(rawak(115)) : '', dos: [0, 1, 2, 'x', null][rawak(5)], status: rawak(6) ? '' : 'ENGGAN', gejala: g() })) }));
  const s = B.senarai(H, HARI), J = B.jumlah(s), masuk = H.filter(x => x.status === 'BERJAYA');
  eq.equal(s.length, 400);
  eq.equal(J.berjaya + J.berkunci + J.kosong, 400);
  eq.equal(J.berjaya, masuk.length);
  const kanak = masuk.flatMap(x => x.anak).filter(a => R.kanak(a, HARI)), kod = kanak.map(a => R.statusMMR(a, HARI));
  eq.ok(kod.includes('DUE1') && kod.includes('') && kanak.length < masuk.flatMap(x => x.anak).length);           // data rawak benar-benar menyentuh kes tepi
  eq.equal(J.kanak, kanak.length);
  eq.equal(J.LENGKAP + J.BELUM_LAYAK + J.DUE2 + J.ENGGAN + J.CICIR, kod.filter(z => z && z !== 'DUE1').length);
  const catatan = s.map(b => b.catatan).join('\n');
  eq.equal(catatan.split('due dose ke 1').length - 1, kod.filter(z => z === 'DUE1').length);                       // yang tiada lajur tidak hilang
  eq.equal(catatan.split('status MMR belum pasti').length - 1, kod.filter(z => !z).length);
  eq.equal(J.gejala, B.linelist(H, k1, HARI).length); eq.equal(J.gejala, B.lampiran2(H, k1, HARI).length);
  eq.equal(J.dewasa, masuk.reduce((n, x) => n + Math.max(x.dewasa || 0, x.orang.length), 0));
  for (const b of s) eq.equal([b.berjaya, b.berkunci, b.kosong].filter(Boolean).length, 1);
});

test('berkunci dan enggan berkongsi satu lajur, tetapi dibezakan dalam Catatan', () => {
  const [a, b] = B.senarai([rumah(1, { status: 'BERKUNCI' }), rumah(2, { status: 'ENGGAN', catatan: 'Datang petang' })], HARI);
  eq.deepEqual([a.berkunci, a.catatan, b.berkunci, b.catatan], [1, 'Berkunci', 1, 'Enggan\nDatang petang']);
  eq.deepEqual([a.dewasa, a.kanak, a.gejala], ['', '', '']);                      // rumah tidak dimasuki: kosong, bukan 0
});

test('sumber maklumat dos: "Penjaga" sahaja, tiada perkataan "kata"', () => {
  eq.deepEqual(Object.values(B.SUMBER), ['Buku rekod', 'Rekod klinik', 'Penjaga', 'Diri sendiri']);
  for (const f of fs.readdirSync(AKAR)) eq.doesNotMatch(fs.readFileSync(AKAR + f, 'utf8'), /kata penjaga/i, f);
  const [b] = B.senarai([rumah(1, { anak: [P.anakBaru({ nama: 'Contoh', mykid: '250417-00-0001', lahir: lahir(20), dos: 0, sumber: 'penjaga' })] })], HARI);
  eq.equal(b.catatan, 'Contoh, 250417-00-0001, maklumat penjaga');
});

test('kaki borang: pegawai, tempat dan masa daripada simpanan sebenar', () => {
  const k = B.kaki([rumah(5), rumah(1), rumah(3, { sejarah: [{ masa: masa(3), nama: 'Q', jawatan: 'MA', tempat: 'T' }] })]);
  eq.deepEqual(k, { pegawai: 'P (JM), Q (MA)', tempat: 'T', masa: '22/12/2026 08:01 hingga 22/12/2026 08:05' });
  eq.deepEqual(B.kaki([]), { pegawai: '', tempat: '', masa: '' });
});

test('salin baris: 16 lajur setiap baris, sel berbilang baris dipetik, tiada formula atau tarikh palsu', () => {
  const t = B.teksTampal([rumah(1, { no: '3-12', ketua: '=1+1', tel: '+60 12' }), rumah(2, { ketua: '', tel: '+60 12-555', catatan: 'kata "ya"\nbaris\tdua' })], HARI);
  const [a, ...b] = t.split('\n');
  eq.equal(a.split('\t').length, 16);
  eq.equal(a.split('\t')[1], "'3-12");
  eq.equal(a.split('\t')[3], "'=1+1 / +60 12");
  eq.equal(b.join('\n').split('\t')[3], "'+60 12-555");
  eq.equal(b.join('\n').split('\t')[15], '"kata ""ya""\nbaris dua"');
});

/* Pembaca ZIP kecil: semak direktori pusat dan CRC setiap fail */
function bukaZip(u) {
  const b = Buffer.from(u), akhir = b.length - 22, fail = {};
  eq.equal(b.readUInt32LE(akhir), 0x06054b50);
  let i = b.readUInt32LE(akhir + 16);
  for (let n = b.readUInt16LE(akhir + 10); n--;) {
    eq.equal(b.readUInt32LE(i), 0x02014b50);
    const crc = b.readUInt32LE(i + 16), saiz = b.readUInt32LE(i + 24), pn = b.readUInt16LE(i + 28), letak = b.readUInt32LE(i + 42), nama = b.toString('utf8', i + 46, i + 46 + pn);
    eq.equal(b.readUInt32LE(letak), 0x04034b50);
    const isi = b.subarray(letak + 30 + pn, letak + 30 + pn + saiz);
    if (zlib.crc32) eq.equal(zlib.crc32(isi), crc, nama);
    fail[nama] = isi.toString('utf8'); i += 46 + pn;
  }
  return fail;
}
test('Excel: ZIP sah, dua helaian, JUMLAH berformula, sel bercantum sama seperti Sheet', () => {
  const f = bukaZip(Excel.buat(B.buku(k1, semua(k1), HARI, '')));
  eq.deepEqual(Object.keys(f).sort(), ['[Content_Types].xml', '_rels/.rels', 'xl/_rels/workbook.xml.rels', 'xl/styles.xml', 'xl/workbook.xml', 'xl/worksheets/sheet1.xml', 'xl/worksheets/sheet2.xml'].sort());
  const h = f['xl/worksheets/sheet1.xml'];
  eq.match(h, /BORANG ACD MEASLES PKD CONTOH/);
  eq.match(h, /<c r="E37" s="5"><f>SUM\(E5:E36\)<\/f><v>67<\/v><\/c>/);
  for (const j of ['A1:P1', 'E2:K2', 'M2:O2', 'G3:K3', 'L2:L4', 'P2:P4']) eq.ok(h.includes(`<mergeCell ref="${j}"/>`), j);
  eq.match(h, /<c r="F3" s="2" t="inlineStr"><is><t xml:space="preserve">Kanak-kanak \(7 tahun dan ke bawah\)<\/t>/);
  eq.match(f['xl/workbook.xml'], /name="BORANG ACD MEASLES"[\s\S]*name="LAMPIRAN 2"/);
  const l = f['xl/worksheets/sheet2.xml'];
  for (const j of ['A1:S1', 'A2:A3', 'F2:Q2', 'R2:R3', 'S2:S3']) eq.ok(l.includes(`<mergeCell ref="${j}"/>`), j);
  eq.match(l, /<c r="F3" s="6" t="inlineStr"><is><t xml:space="preserve">DEMAM<\/t>/);                            // tajuk menegak
  eq.match(l, /<c r="B4" s="4" t="inlineStr"><is><t xml:space="preserve">Nurin<\/t>/); eq.match(l, /<c r="F4" s="3" t="inlineStr"><is><t xml:space="preserve">\/<\/t>/);
  eq.match(l, /<c r="A13" s="3"><v>10<\/v><\/c>/);                                                              // 10 baris seperti borang bercetak
  eq.match(l, /NAMA PEGAWAI PEMERIKSA/);
});
test('Excel: borang kosong tetap ada 10 baris bernombor, dan teks berniat jahat kekal teks', () => {
  const kosong = bukaZip(Excel.buat(B.buku(k1, [], HARI, 2)))['xl/worksheets/sheet1.xml'];
  eq.match(kosong, /<c r="A14" s="3"><v>10<\/v><\/c>/);
  eq.match(kosong, /SUM\(E5:E14\)/);
  const jahat = bukaZip(Excel.buat(B.buku(k1, [rumah(1, { ketua: '=HYPERLINK("http://x")<b>&\u0007', no: '12A' })], HARI, '')))['xl/worksheets/sheet1.xml'];
  eq.match(jahat, /<c r="D5" s="3" t="inlineStr"><is><t xml:space="preserve">=HYPERLINK\(&quot;http:\/\/x&quot;\)&lt;b&gt;&amp;<\/t>/);
  eq.match(jahat, /<c r="B5" s="3" t="inlineStr"><is><t xml:space="preserve">12A/);
});

test('data contoh: semuanya rekaan', () => {
  for (const k of S.kes) {
    eq.match(k.no + k.lokaliti + k.pkd + k.klinik, /CONTOH-0\d.*Contoh.*PKD Contoh.*Contoh/);
    eq.deepEqual(biasa(k.surat), { cprc: 'Petugas C, 012-555 0190', epid: 'Petugas E, 012-555 0191', pegawai: '', tel: '03-555 0100' });
    for (const x of semua(k)) { eq.ok(!x.tel || /^012-555 0\d{3}$/.test(x.tel), x.tel); for (const a of x.anak) eq.ok(!a.mykid || /-00-/.test(a.mykid), a.mykid); }
  }
  eq.deepEqual(biasa(S.kes.map(k => k.jenis)), ['KANAK', 'DEWASA']);
});

const LAMA = { v: 1, op: { kes: 'LAMA-1', lokaliti: 'Lokaliti Lama', onset: '2026-12-10', notifikasi: '2026-12-12T09:00', senarai: { rujukan: true, risalah: false, termometer: true }, kawasan: [{ jalan: 'J', dari: 1, hingga: 4, pasukan: 2 }] },
  rumah: { 'J|1': { id: 'J|1', jalan: 'J', no: '1', indeks: true, status: 'BERJAYA', ketua: 'K', tel: '012', dewasa: 3, adaGejala: true, catatan: 'c', sebab: '',
    anak: [{ id: 'a', nama: 'Kes', kesIndeks: true, lahir: '2023-01-01', dos: 1 }, { id: 'b', nama: 'Adik', mykid: '', lahir: '2025-01-01', dos: 0, bukti: 'lisan', enggan: true }],
    gejala: [{ id: 'g1', anakId: 'b', demam: true, ruam: true, onset: '2026-12-11', rujukSpesimen: true }, { id: 'g2', anakId: '', nama: 'Ibu', demam: true }], sejarah: [{ masa: '2026-12-12T10:00:00Z', status: 'BERJAYA', oleh: 'JM' }] } }, draf: {}, ui: { peranan: 'JM' } };
test('rekod prototaip pertama ditukar, bukan dibuang', () => {
  const s = simpanan({ 'eacd-prototaip-1': JSON.stringify(LAMA) }).muat(), k = s.kes[0], x = k.rumah['J|1'];
  eq.equal(s.v, 4); eq.equal(s.pegawai.jawatan, 'JM');
  eq.deepEqual([k.no, k.lokaliti, k.ruam, k.notifikasi, k.alamat.no], ['LAMA-1', 'Lokaliti Lama', '2026-12-10', '2026-12-12', '1']);
  eq.deepEqual(biasa(x.anak.map(a => [a.nama, a.sumber, a.status, a.gejala.ruamMula, a.gejala.sampel])), [['Adik', 'penjaga', 'ENGGAN', '2026-12-11', 'YA']]);
  eq.deepEqual(biasa(x.orang.map(o => [o.nama, o.gejala.demam])), [['Ibu', true]]);
  eq.equal(B.jumlah(B.senarai([x], HARI)).gejala, 2);
});
/* Rekod dalam bentuk versi kedua, iaitu versi yang sudah ada dalam pelayar pengguna */
const G2 = lagi => ({ demam: false, ruam: false, batuk: false, selesema: false, mata: false, ruamMula: '', suhu: '', sampel: false, rujuk: '', ...lagi });
const V2 = { v: 2, pegawai: { nama: 'Pegawai Lama', jawatan: 'SN', tempat: 'KK' }, ui: { kes: 'z', paparan: 'borang', tapis: '', pasukan: '' }, laci: null,
  kes: [{ id: 'z', no: 'V2-1', jenis: 'DEWASA', pkd: 'PKD Contoh', lokaliti: 'L', notifikasi: '2026-12-20', daftar: '2026-12-21', ruam: '2026-12-18', alamat: { no: '1', jalan: 'J' }, definisi: { dari: '', hingga: '' }, klinik: 'KK Contoh',
    kawasan: [{ id: 'w', jalan: 'J', dari: 1, hingga: 4, pasukan: 1 }], senarai: { arahan: true, risalah: false, termometer: false }, draf: {},
    rumah: { 'J|1': { id: 'J|1', jalan: 'J', no: '1', status: 'BERJAYA', ketua: 'K', tel: '012', dewasa: 3, adaGejala: true, catatan: 'c', sejarah: [{ masa: '2026-12-22T10:00:00Z', status: 'BERJAYA', nama: 'P', jawatan: 'SN', tempat: 'KK' }],
      orang: [{ id: 'o1', nama: 'Dewasa', umur: '34', dos: 'x', sumber: 'sendiri', gejala: G2({ demam: true, ruam: true, mata: true, ruamMula: '2026-12-20', suhu: '38.2', sampel: true, rujuk: 'KK' }) },
        { id: 'o2', nama: 'Tujuh', umur: '7', dos: 2, sumber: 'sendiri', gejala: G2({ demam: true }) }],
      anak: [{ id: 'a1', nama: 'Anak', mykid: '', lahir: '2024-01-01', dos: 1, sumber: 'buku', status: 'ENGGAN', gejala: G2() }] } } }] };
test('rekod versi kedua dinaik taraf: tiada yang hilang, umur 7 tahun berpindah ke bahagian kanak-kanak', () => {
  const s = simpanan({ 'eacd-prototaip-2': JSON.stringify(V2) }).muat(), k = s.kes[0], x = k.rumah['J|1'];
  eq.deepEqual([s.v, s.pegawai.nama, s.ui.paparan, k.no, k.klinik, k.senarai.arahan], [4, 'Pegawai Lama', 'borang', 'V2-1', 'KK Contoh', true]);
  eq.deepEqual(biasa(k.surat), { cprc: '', epid: '', pegawai: '', tel: '' });
  eq.deepEqual(biasa(x.orang.map(o => [o.nama, o.umur, o.dos, o.gejala.ruamMula, o.gejala.demamMula, o.gejala.suhu, o.gejala.sampel, o.gejala.rujuk])), [['Dewasa', '34', 'x', '2026-12-20', '', '38.2', 'YA', 'KK']]);
  eq.deepEqual(biasa(x.anak.map(a => [a.nama, a.lahir, a.dos, a.sumber, a.status, a.gejala.demam])), [['Anak', '2024-01-01', 1, 'buku', 'ENGGAN', false], ['Tujuh', '', 2, '', '', true]]);
  eq.deepEqual([x.dewasa, x.catatan], [2, 'c\nTujuh: umur 7 tahun']);              // 3 orang tadi termasuk Tujuh
  const J = B.jumlah(B.senarai([x], HARI)), lampiran = B.lampiran2([x], k, HARI);
  eq.deepEqual([J.dewasa, J.kanak, J.gejala], [2, 2, 2]);
  eq.deepEqual(lampiran.map(b => [b.nama, b.sampel]), [['Dewasa', 'Ya'], ['Tujuh', '']]);
  eq.deepEqual(R.kurang(x, HARI), ['tarikh mula gejala Dewasa', 'tarikh arahan sampel Dewasa', 'MyKid atau tarikh lahir Tujuh', 'status MMR Tujuh', 'tarikh mula gejala Tujuh', 'arahan sampel Tujuh']);   // yang belum ditanya dahulu, ditanya sekarang
});
test('storan baharu didahulukan daripada storan lama', () => {
  const kedai = { 'eacd-prototaip-2': JSON.stringify(V2) }, p = simpanan(kedai), s = p.muat(); s.kes[0].no = 'BAHARU'; p.simpan(s);
  eq.equal(simpanan(kedai).muat().kes[0].no, 'BAHARU');
  eq.equal(JSON.parse(kedai['eacd-prototaip-2']).kes[0].no, 'V2-1');                // rekod lama tidak disentuh
  eq.equal(simpanan({ 'eacd-v4': '{rosak', 'eacd-prototaip-2': JSON.stringify(V2) }).muat().kes[0].no, 'V2-1');
});
test('permulaan produksi & storan rosak atau disekat: mula kosong tanpa ralat', () => {
  eq.equal(simpanan({}).muat().kes.length, 0);
  for (const kunci of ['eacd-v4', 'eacd-prototaip-3', 'eacd-prototaip-2']) for (const isi of ['{', 'null', '{"v":2}', '{"v":3}', '{"v":4}', '[]']) eq.equal(simpanan({ [kunci]: isi }).muat().kes.length, 0, isi);
  const p = simpanan({}, true);
  eq.equal(p.muat().kes.length, 0); eq.equal(p.simpan({}), false);
});
test('rekod sendiri dimuat semula tanpa perubahan', () => {
  const kedai = {}, p = simpanan(kedai), s = p.contoh();
  s.kes[0].no = 'UBAH'; eq.equal(p.simpan(s), true);
  eq.deepEqual(biasa(simpanan(kedai).muat()), biasa(s));
});
