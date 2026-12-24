/* Ujian lapisan segerak awan & kesepadanan dengan backend Code.gs. Jalankan: node --test */
const test = require('node:test'), eq = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const AKAR = path.join(__dirname, '..', 'prototaip') + '/';
const R = require(AKAR + 'rules.js'), G = require(AKAR + 'sync.js');
const P = vm.runInNewContext(fs.readFileSync(AKAR + 'data.js', 'utf8') + ';Simpanan', { ACD: R, localStorage: { getItem: () => null, setItem: () => {} }, Date, Math, JSON });

/* Muatkan fungsi gabungan daripada backend/Code.gs untuk mengesahkan pelayan & pelayar sepadan */
const Backend = vm.runInNewContext(
  fs.readFileSync(path.join(__dirname, '..', 'backend', 'Code.gs'), 'utf8') + ';({ gabungAwan_, selSelamat_ })',
  { JSON, Math, Object, String, Array, Date }
);

const buatKes = (id, no, kemasKini, lagi = {}) => P.kesBaru({
  id, no, jenis: 'KANAK', lokaliti: 'Taman Mawar', kemasKini,
  kawasan: [P.jalanBaru({ id: 'w1', jalan: 'Jalan 1', dari: 1, hingga: 10, pasukan: 1 }), P.jalanBaru({ id: 'w2', jalan: 'Jalan 2', dari: 1, hingga: 10, pasukan: 2 })],
  ...lagi
});
const buatRumah = (jalan, no, status, kemasKini, masa, oleh = 'JM') => Object.assign(P.rumahBaru(jalan, no), {
  status, kemasKini, ketua: status === 'BERJAYA' ? 'Ketua ' + no : '', dewasa: status === 'BERJAYA' ? 2 : null,
  adaGejala: status === 'BERJAYA' ? false : null,
  sejarah: [{ masa, status, nama: 'Petugas ' + oleh, jawatan: oleh, tempat: 'KK' }]
});

test('dua telefon merekod rumah berbeza secara serentak: kedua-duanya kekal tanpa kehilangan data', () => {
  const kA = buatKes('kes-1', 'PKD-01', 100, {
    rumah: { 'Jalan 1|1': buatRumah('Jalan 1', 1, 'BERJAYA', 110, '2026-12-24T09:00:00Z', 'JM') },
    draf: { 'Jalan 1|3': P.rumahBaru('Jalan 1', 3) }
  });
  const kB = buatKes('kes-1', 'PKD-01', 100, {
    rumah: { 'Jalan 2|2': buatRumah('Jalan 2', 2, 'BERKUNCI', 120, '2026-12-24T09:05:00Z', 'PPKP') }
  });
  const tA = { ...P.kosong(), kes: [kA] }, awan = G.untukAwan({ ...P.kosong(), kes: [kB] });
  const hasil = G.gabungNegeri(tA, awan);
  eq.deepEqual(Object.keys(hasil.kes[0].rumah).sort(), ['Jalan 1|1', 'Jalan 2|2']);
  eq.deepEqual(Object.keys(hasil.kes[0].draf), ['Jalan 1|3']); // draf tempatan tidak terpadam

  const hasilPelayan = Backend.gabungAwan_(G.untukAwan(tA), awan);
  eq.deepEqual(Object.keys(hasilPelayan.kes[0].rumah).sort(), ['Jalan 1|1', 'Jalan 2|2']);
});

test('rumah yang sama dilawat pagi (Berkunci) dan petang (Berjaya): data petang menang, sejarah kedua-dua lawatan kekal', () => {
  const pagi = buatRumah('Jalan 1', 4, 'BERKUNCI', 100, '2026-12-24T09:00:00Z', 'JM');
  const petang = buatRumah('Jalan 1', 4, 'BERJAYA', 200, '2026-12-24T15:00:00Z', 'SN');
  const g = G.gabungRumah({ 'Jalan 1|4': pagi }, {}, { 'Jalan 1|4': petang }, {});
  eq.equal(g.rumah['Jalan 1|4'].status, 'BERJAYA');
  eq.equal(g.rumah['Jalan 1|4'].sejarah.length, 2);
  eq.deepEqual(g.rumah['Jalan 1|4'].sejarah.map(s => s.status), ['BERKUNCI', 'BERJAYA']);
});

test('padam rumah dan rekod semula: tanda padam menang ke atas rekod lama, tetapi kalah kepada rekod baharu', () => {
  const lama = buatRumah('Jalan 1', 5, 'KOSONG', 100, '2026-12-24T09:00:00Z');
  const dipadam = G.gabungRumah({ 'Jalan 1|5': lama }, {}, {}, { 'Jalan 1|5': 150 });
  eq.equal(dipadam.rumah['Jalan 1|5'], undefined);
  eq.equal(dipadam.padamRumah['Jalan 1|5'], 150);

  const baru = buatRumah('Jalan 1', 5, 'BERJAYA', 220, '2026-12-24T11:00:00Z');
  const hidupSemula = G.gabungRumah(dipadam.rumah, dipadam.padamRumah, { 'Jalan 1|5': baru }, {});
  eq.equal(hidupSemula.rumah['Jalan 1|5'].status, 'BERJAYA');
  eq.equal(hidupSemula.padamRumah['Jalan 1|5'], undefined);
});

test('jalan tambahan daripada ramai petugas dikekalkan walaupun belum ada rumah direkod, dan jalan yang dipadam kekal terpadam', () => {
  const kA = buatKes('kes-2', 'PKD-02', 200, {
    kawasan: [P.jalanBaru({ id: 'a', jalan: 'Jalan Ketoyong 1', pasukan: 1, kemasKini: 200 })]
  });
  const kB = buatKes('kes-2', 'PKD-02', 190, {
    kawasan: [P.jalanBaru({ id: 'b', jalan: 'Jalan Ketoyong 2', pasukan: 2, kemasKini: 190 })]
  });
  const g = G.gabungSatuKes(kA, kB);
  eq.deepEqual(g.kawasan.map(w => w.jalan), ['Jalan Ketoyong 1', 'Jalan Ketoyong 2']);

  /* Jika petugas memadam Jalan Ketoyong 2 secara sengaja (padamKawasan lebih baharu) */
  const kPadam = { ...g, kawasan: [g.kawasan[0]], padamKawasan: { 'Jalan Ketoyong 2': 300 }, kemasKini: 300 };
  const g2 = G.gabungSatuKes(kPadam, kB);
  eq.deepEqual(g2.kawasan.map(w => w.jalan), ['Jalan Ketoyong 1']);
});

test('dua petugas mendaftar No. kes daftar yang sama pada dua telefon berbeza: disatukan menjadi satu lokaliti kongsi', () => {
  const kTelefonPKP = buatKes('z-telefon-pkp', '12458168', 300, {
    lokaliti: 'Taman Indah Fasa 1',
    kawasan: [P.jalanBaru({ id: 'j1', jalan: 'Jalan Ketoyong', kemasKini: 300 })],
    rumah: { 'Jalan Ketoyong|1': buatRumah('Jalan Ketoyong', 1, 'BERJAYA', 310, '2026-12-24T11:30:00Z', 'PKP') }
  });
  const kKomputerJM = buatKes('a-komputer-jm', '12458168', 280, {
    lokaliti: 'Taman Indah Fasa 1',
    kawasan: [P.jalanBaru({ id: 'j2', jalan: 'Lorong Indah 2', kemasKini: 280 })],
    rumah: { 'Lorong Indah 2|5': buatRumah('Lorong Indah 2', 5, 'BERKUNCI', 290, '2026-12-24T11:31:00Z', 'JM') }
  });
  const tPKP = { ...P.kosong(), kes: [kTelefonPKP], ui: { ...P.kosong().ui, kes: 'z-telefon-pkp' } };
  const awan = G.untukAwan({ ...P.kosong(), kes: [kKomputerJM] });

  const hasil = G.gabungNegeri(tPKP, awan);
  eq.equal(hasil.kes.length, 1);
  eq.equal(hasil.kes[0].id, 'a-komputer-jm');
  eq.equal(hasil.ui.kes, 'a-komputer-jm'); // UI telefon PKP terus menghala ke kes yang disatukan
  eq.deepEqual(hasil.kes[0].kawasan.map(w => w.jalan), ['Jalan Ketoyong', 'Lorong Indah 2']);
  eq.deepEqual(Object.keys(hasil.kes[0].rumah).sort(), ['Jalan Ketoyong|1', 'Lorong Indah 2|5']);

  const hasilPelayan = Backend.gabungAwan_(G.untukAwan(tPKP), awan);
  eq.equal(hasilPelayan.kes.length, 1);
  eq.deepEqual(Object.keys(hasilPelayan.kes[0].rumah).sort(), ['Jalan Ketoyong|1', 'Lorong Indah 2|5']);
});

test('kes latihan (contoh: true) tidak pernah dihantar ke awan dan dibersihkan apabila kes operasi tiba', () => {
  const latihan = P.contoh();
  eq.equal(G.untukAwan(latihan).kes.length, 0);
  const awanSebenar = { v: 4, kes: [buatKes('op-1', 'MEASLES-2026-01', 500)], padamKes: {} };
  const selepasSegerak = G.gabungNegeri(latihan, awanSebenar);
  eq.deepEqual(selepasSegerak.kes.map(k => k.no), ['MEASLES-2026-01']);
});

test('padam kes menghalang kes lama daripada muncul semula pada telefon rakan', () => {
  const tA = { ...P.kosong(), kes: [], padamKes: { 'kes-padam': 900 } };
  const awanLama = { v: 4, kes: [buatKes('kes-padam', 'LAMA', 400)], padamKes: {} };
  const hasil = G.gabungNegeri(tA, awanLama);
  eq.equal(hasil.kes.length, 0);
  eq.equal(hasil.padamKes['kes-padam'], 900);
  eq.equal(Backend.gabungAwan_(G.untukAwan(tA), awanLama).kes.length, 0);
});

test('pautan jemputan pasukan (#sambung=...) mengekod dan menyahkod URL serta kod akses dengan selamat', () => {
  const token = G.kodJemputan('https://script.google.com/macros/s/ABC_123/exec', 'PKD-Muallim#2026');
  eq.doesNotMatch(token, /[+/=]/);
  eq.deepEqual(G.bacaJemputan(token), { url: 'https://script.google.com/macros/s/ABC_123/exec', kod: 'PKD-Muallim#2026' });
  eq.equal(G.bacaJemputan('bukan-base64!'), null);
  eq.equal(G.bacaJemputan(G.kodJemputan('javascript:alert(1)', '1234')), null);
});

test('sanitasi sel Google Sheet dalam Code.gs menghalang suntikan formula', () => {
  eq.equal(Backend.selSelamat_('=IMPORTXML("http://x")'), "'=IMPORTXML(\"http://x\")");
  eq.equal(Backend.selSelamat_('+6012-5550100'), "'+6012-5550100");
  eq.equal(Backend.selSelamat_(42), 42);
  eq.equal(Backend.selSelamat_('Taman Contoh'), 'Taman Contoh');
});
