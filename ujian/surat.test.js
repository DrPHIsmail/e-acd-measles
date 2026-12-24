/* Ujian Lampiran 3: perkataan surat dan fail PDF. Jalankan dari folder e-acd: node --test */
const test = require('node:test'), eq = require('node:assert/strict');
const AKAR = '../prototaip/', B = require(AKAR + 'borang.js'), Pdf = require(AKAR + 'pdf.js'), Surat = require(AKAR + 'surat.js');
const HARI = '2026-12-23';
const kes = lagi => ({ no: 'CONTOH-01', pkd: 'PKD Contoh', lokaliti: 'Taman Contoh', klinik: 'Klinik Kesihatan Contoh', ruam: '', definisi: {}, ...lagi, surat: { cprc: 'Petugas C, 012-555 0190', epid: 'Petugas E, 012-555 0191', pegawai: 'Pegawai Contoh', tel: '03-555 0100', ...lagi?.surat } });
const orang = (g, x) => { const o = { id: 'a', nama: 'Arjun', umur: '34', dos: 2, vaksin: '', sumber: 'buku', gejala: { demam: true, sampel: 'YA', sampelTarikh: '2026-12-22', sampelMasa: '15:20', ...g } };
  const rumah = { id: 'J|9', jalan: 'Jalan Contoh 2', no: '9', status: 'BERJAYA', adaGejala: true, ketua: 'Prakash', tel: '012', dewasa: 1, orang: [o], anak: [], sejarah: [{ masa: '2026-12-22T15:20' }], ...x };
  return k => B.linelist([rumah], k, HARI)[0]; };
const kosongkan = s => s.map(z => typeof z === 'string' ? z : 'isi' in z ? '____' : z.t).join('');
const isian = s => s.map(z => typeof z === 'string' ? z : 'isi' in z ? z.isi || '____' : z.t).join('');

test('perkataan rasmi sama dengan borang bercetak: ujian ini mesti gagal jika sesiapa menukarnya', () => {
  const s = Surat.surat(orang()(kes()), kes());
  eq.deepEqual(s.tajuk, ['PERINTAH PENGAMBILAN SAMPLE/ SPESIMEN KLINIKAL', 'DI BAWAH SEKSYEN 15 AKTA PENCEGAHAN DAN KAWALAN PENYAKIT BERJANGKIT 1988']);
  eq.deepEqual(s.kotak.map(b => (b.no && b.no + ' ') + kosongkan(b.r)), ['UNTUK PERHATIAN KLINIK KESIHATAN : ____', 'PESAKIT : ____', '2 SAMPEL PENGESAHAN MEASLES PERLU DIAMBIL :', '1. SERUM MEASLES', '2. THROAT SWAB PCR MEASLES',
    '*pesakit hadir untuk pengambilan sampel measles, sila hubungi no tel berikut bagi sebarang pertanyaan :', 'NO TEL CPRC : ____', 'PEGAWAI EPID CDC : ____']);
  eq.deepEqual(s.perenggan.map(b => (b.no && b.no + ' ') + kosongkan(b.r)), [
    'Saya ____ yang bertandatangan di bawah dari Pejabat Kesihatan daerah ____ memerintah tuan/puan untuk memastikan bahawa mana-mana pekerja/ pelajar seperti di borang 9 untuk mengambil sample/ Specimen klinikal bagi tujuan siasatan.',
    '2. Tuan/puan diarahkan berjumpa dengan Pegawai Perubatan di Hospital/ Klinik/ Fasiliti Kesihatan/ Pasukan siasatan ____ dalam tempoh 24 jam dari tarikh ____ dan masa ____.',
    '3. Kegagalan tuan/ puan atau individu/ mereka yang di bawah jagaan tuan/puan hadir untuk diambil sample/ specimen Klinikal boleh di tafsir sebagai enggan bekerjasama bagi membendung penyebaran penyakit berjangkit. Ini memungkinkan tuan/puan dikenakan Tindakan undang-undang di bawah Seksyen 22(b) Akta Pencegahan dan Kawalan Penyakit Berjangkit 1988 dan boleh dikenakan hukuman penjara tidak lebih 2 tahun atau denda atau kedua-duanya di bawah seksyen 23 di bawah akta yang sama.']);
  eq.deepEqual(s.penutup, ['Sekian Terima kasih.', 'BERKHIDMAT UNTUK NEGARA', 'Saya yang menurut perintah.']);
  eq.deepEqual([s.tandatangan, ...s.terima], ['(Nama, tandatangan & cop pegawai diberi kuasa)', 'Maklumat penerimaan notis.', '(tandatangan penerima)']);
  eq.match(s.label, /Draf belum disahkan\. Bukan perintah rasmi\./);
});

test('isian surat datang dari rekod: penerima, pesakit, klinik, tarikh dan masa', () => {
  const s = Surat.surat(orang()(kes()), kes());
  eq.deepEqual(s.kepada, ['Prakash', '9, Jalan Contoh 2', 'Taman Contoh']);
  eq.equal(isian(s.kotak[0].r), 'UNTUK PERHATIAN KLINIK KESIHATAN : Contoh');                 // "Klinik Kesihatan" tidak berulang
  eq.equal(isian(s.kotak[1].r), 'PESAKIT : Arjun, 34 tahun');
  eq.match(isian(s.perenggan[0].r), /^Saya Pegawai Contoh yang bertandatangan di bawah dari Pejabat Kesihatan daerah Contoh memerintah/);
  eq.match(isian(s.perenggan[1].r), /Pasukan siasatan Klinik Kesihatan Contoh dalam tempoh 24 jam dari tarikh 22\/12\/2026 dan masa 3\.20 petang\.$/);
  const pkd = v => isian(Surat.surat(orang()(kes()), kes({ pkd: v })).perenggan[0].r).match(/daerah (.*) memerintah/)[1];
  eq.deepEqual(['PKD Contoh', 'Pejabat Kesihatan Daerah Contoh', 'pejabat kesihatan contoh', 'Contoh', ''].map(pkd), ['Contoh', 'Contoh', 'contoh', 'Contoh', '____']);
});

test('yang belum diisi kekal sebagai garis kosong untuk ditulis tangan', () => {
  const k = kes({ pkd: '', klinik: '', surat: { cprc: '', epid: '', pegawai: '', tel: '' } }), s = Surat.surat(orang({ sampelTarikh: '', sampelMasa: '' }, { ketua: '' })(k), k);
  eq.equal(s.kepada[0], ''); eq.equal(isian(s.kotak[0].r), 'UNTUK PERHATIAN KLINIK KESIHATAN : ____'); eq.equal(isian(s.tel), 'No. telefon pejabat : ____');
  eq.match(isian(s.perenggan[1].r), /siasatan ____ dalam tempoh 24 jam dari tarikh ____ dan masa ____\.$/);
});

/* Baca semula PDF: jadual xref mesti menunjuk tepat ke setiap objek, dan panjang setiap strim mesti betul */
function baca(u) {
  const s = Buffer.from(u).toString('latin1'), mula = +s.match(/startxref\n(\d+)\n%%EOF\n$/)[1], [, n] = s.slice(mula).match(/^xref\n0 (\d+)\n/);
  const letak = [...s.slice(mula).matchAll(/(\d{10}) 00000 n \n/g)].map(m => +m[1]);
  eq.equal(letak.length, n - 1);
  letak.forEach((p, i) => eq.ok(s.startsWith(`${i + 1} 0 obj\n`, p), 'objek ' + (i + 1)));
  for (const m of s.matchAll(/<<\/Length (\d+)>>stream\n/g)) eq.equal(s.substr(m.index + m[0].length + +m[1], 10), '\nendstream');
  return { s, halaman: +s.match(/\/Count (\d+)/)[1], teks: [...s.matchAll(/ Tm \(((?:\\.|[^\\)])*)\) Tj/g)].map(m => m[1].replace(/\\(\d{3}|.)/g, (_, k) => k.length === 3 ? String.fromCharCode(parseInt(k, 8)) : k)) };
}
/* Kedudukan setiap teks pada kertas, selepas skala halaman */
const skala = s => +(s.match(/stream\n(\S+) 0 0 \S+ 0 \S+ cm/)?.[1] ?? 1);
const kedudukan = s => { const k = skala(s), naik = Pdf.TINGGI * (1 - k); return [...s.matchAll(/BT .*? Tf (\S+) (\S+) (\S+) (\S+) (\S+) (\S+) Tm/g)].map(m => [m[5] * k, m[6] * k + naik]); };

test('PDF: struktur sah, satu halaman setiap surat, semua isian ada', () => {
  const k = kes(), z = orang()(k), p = baca(Surat.pdf([z], k)), t = p.teks.join(' ');
  eq.equal(p.halaman, 1);
  for (const v of ['Prakash', '9, Jalan Contoh 2', 'Taman Contoh', '22/12/2026', '3.20 petang', 'DRAF', 'LAMPIRAN 3', Surat.LABEL]) eq.ok(p.teks.includes(v) || t.includes(v), v);
  eq.match(t, /di bawah seksyen 23 di bawah akta yang sama\./);
  eq.doesNotMatch(t, /KEMENTERIAN/);                                                          // kepala surat rasmi sengaja tiada
  eq.equal(baca(Surat.pdf([z, z, z], k)).halaman, 3);
});

test('PDF: isian panjang mengecilkan surat, bukan mengeluarkan tandatangan dari halaman', () => {
  const surat = (v, jalan = v) => { const k = kes({ klinik: 'Klinik Kesihatan ' + v, lokaliti: v, surat: { cprc: v, epid: v, pegawai: v, tel: '03-555 0100 samb. 1234' } }); return baca(Surat.pdf([orang({}, { ketua: v, jalan })(k)], k)); };
  const nama = n => 'Nama Contoh Yang Sangat Panjang Untuk Menguji Baris '.repeat(3).slice(0, n - 1) + 'Z';
  for (const [v, jalan] of [['Contoh'], [nama(40)], [nama(80)], [nama(120)], [nama(120), 'X'.repeat(120)], ['W'.repeat(120)]]) {
    const p = surat(v, jalan); eq.equal(p.halaman, 1);
    for (const [x, y] of kedudukan(p.s).slice(1)) eq.ok(x >= 60 && x <= 535 && y > 20 && y < 815, `${v.length}: ${x},${y}`);      // yang pertama ialah tera "DRAF"
    eq.ok(Math.min(...kedudukan(p.s).slice(1, -1).map(z => z[1])) > 40, v.length + ': bertindih dengan label di kaki halaman');
  }
  eq.deepEqual([skala(surat('Contoh').s), skala(surat(nama(40)).s)], [1, 1]);                   // surat biasa kekal pada saiz penuh
  eq.ok(skala(surat(nama(80)).s) >= 0.88);
});

test('PDF: kurungan, garis miring terbalik dan huruf bertanda selamat, aksara lain dikesan', () => {
  const k = kes(), nama = 'Zoë (A) \\ “B” – é', t = baca(Surat.pdf([orang({}, { ketua: nama })(k)], k)).teks;
  eq.ok(t.join(' ').includes('Zoë (A) \\ "B" - é'));
  eq.equal(Pdf.bolehTulis(nama + ' Şükrü'), true);
  eq.equal(Pdf.bolehTulis('陳美玲'), false); eq.equal(Pdf.bolehTulis('محمد'), false);
  eq.equal(Pdf.bolehTulis(Surat.teksIsian(orang({}, { ketua: '陳' })(k), k)), false);
});
