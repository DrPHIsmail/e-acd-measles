/* Ujian lapisan peraturan. Jalankan dari folder e-acd: node --test */
const test = require('node:test'), eq = require('node:assert/strict');
const R = require('../prototaip/rules.js');
const HARI = '2026-12-23';
const gejala = (...s) => ({ ...Object.fromEntries(R.GEJALA.flatMap(([k]) => [[k, s.includes(k)], [k + 'Mula', '']])), suhu: '', sampel: '', sampelTarikh: '', sampelMasa: '', rujuk: '' });
const anak = (bulan, dos, lagi = {}) => ({ nama: 'A', mykid: '', lahir: bulan === null ? '' : R.tambahBulan(HARI, -bulan), dos, vaksin: '', sumber: 'buku', status: '', gejala: gejala(), ...lagi });
const dewasa = (umur, lagi = {}) => ({ nama: 'D', umur: String(umur), dos: null, vaksin: '', sumber: '', gejala: gejala(), ...lagi });
const rumah = lagi => ({ status: 'BERJAYA', ketua: 'K', tel: '012', dewasa: 2, orang: [], anak: [], adaGejala: false, catatan: '', sejarah: [], ...lagi });

test('tarikh: hujung bulan dan tahun lompat', () => {
  eq.equal(R.tambahBulan('2025-01-31', 1), '2025-02-28');
  eq.equal(R.tambahBulan('2024-01-31', 1), '2024-02-29');
  eq.equal(R.tambahBulan('2024-02-29', 12), '2025-02-28');
  eq.equal(R.umurBulan('2025-01-31', '2025-02-27'), 0);
  eq.equal(R.umurBulan('2025-01-31', '2025-02-28'), 1);
  eq.equal(R.umurBulan(HARI, HARI), 0);
  eq.equal(R.bezaHari('2026-02-28', '2026-03-01'), 1);
  eq.equal(R.sah('2026-02-30'), false);
  eq.equal(R.sah(''), false);
});

test('umur sentiasa selari dengan tarikh layak (semua tarikh lahir selama 4 tahun)', () => {
  for (let s = '2022-01-01'; s < '2026-01-01'; s = R.tambahHari(s, 1)) for (const n of [9, 12, 96]) {
    const layak = R.tambahBulan(s, n);
    eq.equal(R.umurBulan(s, layak), n, s + ' +' + n);
    eq.equal(R.umurBulan(s, R.tambahHari(layak, -1)), n - 1, s + ' sehari sebelum +' + n);
  }
});

test('jadual MMR: 9 dan 12 bulan, seperti di Portal Rasmi Kerajaan', () => {
  eq.equal(R.PERATURAN.dos1Bulan, 9);
  eq.equal(R.PERATURAN.dos2Bulan, 12);
});

test('status MMR: setiap sempadan jatuh ke lajur borang yang betul', () => {
  const lahir = '2025-03-23', status = (dos, pada) => R.statusMMR({ lahir, dos, status: '' }, pada), b = n => R.tambahBulan(lahir, n), kurang1 = s => R.tambahHari(s, -1);
  eq.equal(status(0, kurang1(b(9))), 'BELUM_LAYAK');
  eq.equal(status(1, kurang1(b(9))), 'BELUM_LAYAK');       // dos awal
  eq.equal(status(1, b(9)), 'DUE2');
  eq.equal(status(1, b(12)), 'DUE2');
  eq.equal(status(2, b(12)), 'LENGKAP');
  eq.equal(status(2, b(84)), 'LENGKAP');                   // umur 7 tahun masih kanak-kanak
  eq.equal(status(2, kurang1(b(96))), 'LENGKAP');
  eq.equal(status(2, b(96)), '');                          // umur 8 tahun: lajur dewasa
});

test('Cicir hanya selepas 30 hari dari tarikh due, untuk dos 1 dan dos 2 (semua tarikh lahir selama setahun)', () => {
  eq.equal(R.PERATURAN.tangguhHari, 30);
  for (let lahir = '2024-01-01'; lahir < '2025-01-01'; lahir = R.tambahHari(lahir, 1)) for (const [dos, bulan, due] of [[0, 9, 'DUE1'], [1, 12, 'DUE2']]) {
    const layak = R.tambahBulan(lahir, bulan), pada = n => R.kiraMMR({ lahir, dos }, R.tambahHari(layak, n));
    eq.equal(pada(0).kod, due, lahir); eq.equal(pada(30).kod, due, lahir);                      // hari ke-30 masih due
    eq.equal(pada(31).kod, 'CICIR', lahir);
    eq.deepEqual([pada(31).ke, pada(31).layak, pada(31).akhir], [dos + 1, layak, R.tambahHari(layak, 30)]);
  }
});

test('umur 7 tahun ialah kanak-kanak, 8 tahun ke atas masuk lajur dewasa', () => {
  const lahir = '2018-12-23', b = n => R.tambahBulan(lahir, n);
  eq.deepEqual([b(84), R.tambahHari(b(96), -1), b(96)].map(d => R.kanak({ lahir }, d)), [true, true, false]);
  eq.equal(R.kanak({ lahir: '' }, HARI), true);            // tanpa tarikh lahir, kad kekal di tempat petugas meletakkannya
  eq.deepEqual(['', '0', '7', '8', '42'].map(umur => R.bukanDewasa({ umur })), [false, true, true, false, false]);
});

test('status MMR: pilihan petugas mengatasi kiraan, data tidak cukup kekal kosong', () => {
  eq.equal(R.statusMMR(anak(24, 0, { status: 'ENGGAN' }), HARI), 'ENGGAN');
  eq.equal(R.statusMMR(anak(24, 'x'), HARI), '');
  eq.equal(R.statusMMR(anak(24, 'x', { status: 'LENGKAP' }), HARI), 'LENGKAP');
  eq.equal(R.statusMMR(anak(24, null), HARI), '');
  eq.equal(R.statusMMR(anak(null, 1), HARI), '');
  eq.equal(R.statusMMR({ lahir: '2027-01-01', dos: 0, status: '' }, HARI), '');
  eq.deepEqual(Object.values(R.STATUS_MMR), ['Lengkap', 'Belum layak', 'Due dose ke 2', 'Enggan', 'Cicir']);   // lajur borang tidak bertambah
  eq.equal(R.statusMMR(anak(9, 0), HARI), 'DUE1'); eq.equal(R.NAMA_STATUS.DUE1, 'Due dose ke 1');
});

test('perlu MMR: hanya yang sudah layak', () => {
  const perlu = (...a) => R.perluMMR(anak(...a), HARI);
  eq.deepEqual([perlu(5, 0), perlu(9, 0), perlu(10, 1), perlu(12, 1), perlu(14, 1), perlu(24, 2)], [false, true, false, true, true, false]);
  eq.equal(perlu(24, 0, { status: 'ENGGAN' }), true);
  eq.deepEqual([perlu(90, 0), perlu(96, 0)], [true, false]);
  eq.equal(perlu(24, 'x'), false);                         // tidak pasti disenaraikan sebagai belum lengkap, bukan perlu MMR
});

test('kes definisi: 64 kombinasi gejala, ruam makulovesikular tidak mengubah keputusan', () => {
  const nama = R.GEJALA.map(g => g[0]);
  eq.deepEqual(nama, ['demam', 'ruam', 'vesikel', 'selesema', 'batuk', 'mata']);           // urutan Lampiran 2
  let n = 0;
  for (let i = 0; i < 64; i++) {
    const g = gejala(...nama.filter((_, b) => i & 1 << b)), jangka = g.demam && g.ruam && (g.batuk || g.selesema || g.mata);
    eq.equal(R.klinikal(g), jangka); n += jangka;
    eq.equal(R.klinikal({ ...g, vesikel: !g.vesikel }), jangka);
    eq.equal(R.adaGejala(g), i > 0);
  }
  eq.equal(n, 14);                                         // 7 gabungan, dengan atau tanpa makulovesikular
  eq.equal(R.klinikal(gejala('demam', 'vesikel', 'batuk')), false);
});

test('arahan sampel: perlu hadir dalam 24 jam, hanya jika jawapannya Ya', () => {
  const g = lagi => ({ ...gejala('demam'), sampel: 'YA', sampelTarikh: '2026-12-31', ...lagi });
  eq.equal(R.tamatSampel(g()), '2027-01-01');
  eq.equal(R.tamatSampel(g({ sampel: 'TIDAK' })), '');
  eq.equal(R.tamatSampel(g({ sampelTarikh: '' })), '');
});

test('kes definisi: julat tarikh', () => {
  const kes = { ruam: '2026-12-18', definisi: { dari: '', hingga: '' } }, t = R.julatDefinisi(kes);
  eq.deepEqual(t, ['2026-11-27', '2027-01-29']);
  eq.deepEqual(R.julatDefinisi({ ...kes, definisi: { dari: '2026-12-01', hingga: '2027-01-25' } }), ['2026-12-01', '2027-01-25']);
  eq.deepEqual(R.julatDefinisi({ ...kes, definisi: { dari: '2026-12-01', hingga: '2026-11-01' } }), t);      // terbalik: guna cadangan
  eq.equal(R.julatDefinisi({ ruam: '', definisi: { dari: '', hingga: '' } }), null);
  const g = d => ({ ...gejala('demam', 'ruam', 'batuk'), ruamMula: d });
  eq.equal(R.semakDefinisi(g('2026-11-27'), t), 'YA');
  eq.equal(R.semakDefinisi(g('2027-01-29'), t), 'YA');
  eq.equal(R.semakDefinisi(g('2026-11-26'), t), 'LUAR_JULAT');
  eq.equal(R.semakDefinisi(g(''), t), 'TIADA_TARIKH');
  eq.equal(R.semakDefinisi(g('2026-11-26'), null), 'YA');
  eq.equal(R.semakDefinisi(gejala('demam', 'ruam'), t), 'BELUM');
});

test('orang bergejala: dewasa dan kanak-kanak dikira dengan peraturan yang sama', () => {
  const x = rumah({ adaGejala: true, orang: [dewasa(31, { gejala: gejala('demam') }), dewasa(60)], anak: [anak(20, 2, { gejala: gejala('ruam') }), anak(30, 2)] });
  eq.equal(R.bergejala(x).length, 2);
  eq.equal(R.bergejala({ ...x, adaGejala: false }).length, 0);     // jawapan "Tiada" mengatasi tanda lama
  eq.equal(R.bergejala({ ...x, status: 'BERKUNCI' }).length, 0);
});

test('bilangan dewasa tidak boleh kurang daripada bilangan kad', () => {
  eq.equal(R.bilDewasa(rumah({ dewasa: null })), null);
  eq.equal(R.bilDewasa(rumah({ dewasa: 0 })), 0);
  eq.equal(R.bilDewasa(rumah({ dewasa: 1, orang: [dewasa(30), dewasa(40)] })), 2);
  eq.equal(R.bilDewasa(rumah({ dewasa: 5, orang: [dewasa(30)] })), 5);
});

test('data yang masih kosong ditanda, rumah yang tidak dimasuki tidak', () => {
  eq.deepEqual(R.kurang(rumah({ status: 'BERKUNCI' }), HARI), []);
  eq.deepEqual(R.kurang(rumah({ anak: [anak(20, 2)] }), HARI), []);
  eq.deepEqual(R.kurang(rumah({ ketua: '', tel: '', dewasa: null, adaGejala: null }), HARI), ['ada bergejala atau tidak', 'nama ketua keluarga', 'No HP', 'bilangan dewasa']);
  eq.deepEqual(R.kurang(rumah({ anak: [anak(20, 'x')] }), HARI), ['status MMR A']);
  eq.deepEqual(R.kurang(rumah({ anak: [anak(20, 2, { sumber: '' })] }), HARI), ['sumber maklumat dos A']);
  eq.deepEqual(R.kurang(rumah({ anak: [anak(90, 2)] }), HARI), []);
  eq.deepEqual(R.kurang(rumah({ anak: [anak(96, 2)] }), HARI), ['A perlu dipindah ke bahagian dewasa']);
  eq.deepEqual(R.kurang(rumah({ orang: [dewasa(7)] }), HARI), ['D perlu dipindah ke bahagian kanak-kanak']);
  eq.deepEqual(R.kurang(rumah({ adaGejala: true, orang: [dewasa('', { nama: '', gejala: gejala('ruam') })] }), HARI), ['nama dewasa 1', 'umur dewasa 1', 'tarikh mula gejala dewasa 1', 'arahan sampel dewasa 1']);
});

test('Lampiran 2 yang belum lengkap ditanda: tarikh setiap gejala, arahan sampel dan tarikh vaksinasi', () => {
  const kurang = (g, lagi) => R.kurang(rumah({ adaGejala: true, orang: [dewasa(30, { gejala: { ...gejala('demam', 'batuk'), ...g }, ...lagi })] }), HARI);
  const penuh = { demamMula: HARI, batukMula: '2026-12-20', sampel: 'TIDAK' };
  eq.deepEqual(kurang(penuh), []);
  eq.deepEqual(kurang({ ...penuh, batukMula: '' }), ['tarikh mula gejala D']);
  eq.deepEqual(kurang({ ...penuh, batukMula: '2026-12-24' }), ['tarikh mula gejala D']);       // belum berlaku
  eq.deepEqual(kurang({ ...penuh, sampel: '' }), ['arahan sampel D']);
  eq.deepEqual(kurang({ ...penuh, sampel: 'YA' }), ['tarikh arahan sampel D']);
  eq.deepEqual(kurang({ ...penuh, sampel: 'YA', sampelTarikh: HARI }), []);
  eq.deepEqual(kurang(penuh, { dos: 1, sumber: 'buku' }), ['tarikh vaksinasi D']);
  eq.deepEqual(kurang(penuh, { dos: 1, sumber: 'buku', vaksin: '2020-01-01' }), []);
  eq.deepEqual(kurang(penuh, { dos: 1, sumber: 'sendiri' }), []);                              // tiada rekod, tarikh tidak boleh dituntut
  eq.deepEqual(R.kurang(rumah({ orang: [dewasa(30, { gejala: gejala('demam') })] }), HARI), []);   // "Tiada" bergejala: tidak dituntut
});

test('daftar kes: notifikasi dan pendaftaran wajib, kanak-kanak atau dewasa', () => {
  const kes = lagi => ({ no: 'X-1', jenis: 'DEWASA', lokaliti: 'L', notifikasi: '2026-12-22', daftar: HARI, ruam: '', ...lagi }), medan = lagi => Object.keys(R.semakKes(kes(lagi), HARI));
  eq.deepEqual(medan(), []);
  eq.deepEqual(medan({ jenis: 'KANAK' }), []);
  eq.deepEqual(medan({ no: ' ', jenis: '', lokaliti: '', notifikasi: '', daftar: '' }).sort(), ['daftar', 'jenis', 'lokaliti', 'no', 'notifikasi']);
  eq.deepEqual(medan({ daftar: '2026-12-21' }), ['daftar']);       // didaftar sebelum dinotifikasi
  eq.deepEqual(medan({ notifikasi: '2026-12-24' }), ['notifikasi', 'daftar']);
  eq.deepEqual(medan({ ruam: '2026-12-24' }), ['ruam']);
});

test('MyKid', () => {
  eq.deepEqual(R.bacaMyKid('230415-00-0001', HARI), { sah: true, lahir: '2023-04-15' });
  eq.equal(R.bacaMyKid('231315000002', HARI).sah, false);
  eq.equal(R.bacaMyKid('271201000002', HARI).sah, false);
  eq.equal(R.bacaMyKid('2304', HARI).sah, false);
  eq.equal(R.bacaMyKid('', HARI).kosong, true);
});
