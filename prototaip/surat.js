/* LAPISAN BORANG: LAMPIRAN 3, perintah pengambilan sampel
   Perkataan disalin daripada borang bercetak, termasuk ejaan dan nombor seksyennya. Jangan ubah tanpa pengesahan penasihat undang-undang.
   Pratonton pada skrin dan fail PDF dibina daripada takrif yang sama. Kepala surat rasmi sengaja tidak disertakan. */
(function (root, bina) {
  const nod = typeof module === 'object' && module.exports;
  const api = nod ? bina(require('./borang.js'), require('./pdf.js')) : bina(root.BorangACD, root.Pdf);
  if (nod) module.exports = api; else root.Surat = api;
})(typeof self !== 'undefined' ? self : this, function (B, Pdf) {
  'use strict';
  const LABEL = 'Draf belum disahkan. Bukan perintah rasmi.';
  const TAJUK = ['PERINTAH PENGAMBILAN SAMPLE/ SPESIMEN KLINIKAL', 'DI BAWAH SEKSYEN 15 AKTA PENCEGAHAN DAN KAWALAN PENYAKIT BERJANGKIT 1988'];
  const isi = (v, l, utuh) => ({ isi: String(v || '').trim(), l, utuh });   // l = panjang garis kosong jika belum diisi, utuh = jangan pecah ke baris lain
  const tebal = t => ({ t, tebal: true });
  const buangAwalan = (s, pola) => String(s || '').trim().replace(pola, '');

  /* z = satu orang daripada linelist */
  function surat(z, kes) {
    const s = kes.surat;
    return {
      label: LABEL, tajuk: TAJUK,
      kepada: [z.x.ketua, [z.x.no, z.x.jalan].filter(Boolean).join(', '), kes.lokaliti].map(t => String(t || '').trim()),
      kotak: [
        ['UNTUK PERHATIAN KLINIK KESIHATAN : ', isi(buangAwalan(kes.klinik, /^(klinik kesihatan|KK)\s+/i), 72)],
        ['PESAKIT : ', isi([z.nama, z.umur].filter(Boolean).join(', '), 200)],   // tambahan e-ACD: borang asal tidak menyebut siapa yang perlu diambil sampel
        [tebal('2 SAMPEL PENGESAHAN MEASLES PERLU DIAMBIL :')],
        { no: '1.', r: [tebal('SERUM MEASLES')] },
        { no: '2.', r: [tebal('THROAT SWAB PCR MEASLES')] },
        [tebal('*pesakit hadir untuk pengambilan sampel measles, sila hubungi no tel berikut bagi sebarang pertanyaan :')],
        ['NO TEL CPRC : ', isi(s.cprc, 178)],
        ['PEGAWAI EPID CDC : ', isi(s.epid, 150)]
      ].map(b => Array.isArray(b) ? { no: '', r: b } : b),
      perenggan: [
        { no: '', r: ['Saya ', isi(s.pegawai, 220), ' yang bertandatangan di bawah dari Pejabat Kesihatan daerah ', isi(buangAwalan(kes.pkd, /^(PKD|pejabat kesihatan( daerah)?)\s+/i), 130),
          ' memerintah tuan/puan untuk memastikan bahawa mana-mana pekerja/ pelajar seperti di borang 9 untuk mengambil sample/ Specimen klinikal bagi tujuan siasatan.'] },
        { no: '2.', r: ['Tuan/puan diarahkan berjumpa dengan Pegawai Perubatan di Hospital/ Klinik/ Fasiliti Kesihatan/ Pasukan siasatan ', isi(kes.klinik, 190),
          ' dalam tempoh 24 jam dari tarikh ', isi(B.tarikhBorang(z.g.sampelTarikh), 110, true), ' dan masa ', isi(B.masaTeks(z.g.sampelMasa), 110, true), '.'] },
        { no: '3.', r: ['Kegagalan tuan/ puan atau individu/ mereka yang di bawah jagaan tuan/puan hadir untuk diambil sample/ specimen Klinikal boleh di tafsir sebagai enggan bekerjasama bagi membendung penyebaran penyakit berjangkit. Ini memungkinkan tuan/puan dikenakan Tindakan undang-undang di bawah Seksyen 22(b) ',
          tebal('Akta Pencegahan dan Kawalan Penyakit Berjangkit 1988'), ' dan boleh dikenakan ', tebal('hukuman penjara tidak lebih 2 tahun atau denda'), ' atau kedua-duanya di bawah seksyen 23 di bawah akta yang sama.'] }
      ],
      penutup: ['Sekian Terima kasih.', 'BERKHIDMAT UNTUK NEGARA', 'Saya yang menurut perintah.'],
      tandatangan: '(Nama, tandatangan & cop pegawai diberi kuasa)', tel: ['No. telefon pejabat : ', isi(s.tel, 100, true)],
      terima: ['Maklumat penerimaan notis.', '(tandatangan penerima)']
    };
  }
  /* Teks yang diisi, untuk semakan aksara yang fon PDF tidak ada */
  const teksIsian = (z, kes) => [...surat(z, kes).kepada, ...[...surat(z, kes).kotak, ...surat(z, kes).perenggan].flatMap(b => b.r.map(k => k.isi || ''))].join(' ');

  /* Tandatangan tidak boleh terkeluar dari halaman: jika nama atau alamat terlalu panjang, seluruh surat dikecilkan sehingga muat */
  function halaman(z, kes) {
    const s = surat(z, kes);
    let h;
    for (let peratus = 100; peratus >= 40 && !h?.muat; peratus -= 4) h = susun(s, peratus / 100);
    return h;
  }
  function susun(s, skala) {
    const h = Pdf.halaman(skala), KIRI = 64 / skala, KANAN = 531 / skala, TENGAH = (KIRI + KANAN) / 2, L = KANAN - KIRI;
    const guna = (r, f) => r.map(k => k.tebal ? { t: k.t, f } : k);
    h.teks(TENGAH + 30, 545 / skala, 'DRAF', { f: 'HB', saiz: 170, jajar: 0.5, kelabu: 0.93, putar: 52 });
    h.teks(KANAN, 44, 'LAMPIRAN 3', { f: 'HB', saiz: 10.5, jajar: 1 });
    h.kotak(KIRI, 56, L, 62, { putus: '3 3', kelabu: 0.6 });
    h.teks(TENGAH, 90, 'Ruang kepala surat rasmi', { f: 'H', saiz: 9, jajar: 0.5, kelabu: 0.4 });
    s.tajuk.forEach((t, i) => h.teks(TENGAH, 146 + i * 18, t, { f: 'TB', saiz: 10.4, jajar: 0.5 }));

    /* Kotak untuk klinik di kanan, penerima di kiri. Yang lebih panjang menentukan di mana surat bermula. */
    const kl = L * 0.576, kx = KANAN - kl, ky = 184, kiri = L * 0.394;
    let y = ky + 14;
    for (const b of s.kotak) {
      const inden = b.no ? 34 : 0;
      if (b.no) h.teks(kx + 24, y, b.no, { f: 'HB', saiz: 9 });
      y = h.perenggan(kx + 6 + inden, y, kl - 12 - inden, guna(b.r, 'HB'), { f: 'H', saiz: 9, baris: 12.5, rata: false }) + 1.5;
    }
    h.kotak(kx, ky, kl, y - ky - 6);
    let k = 232;
    h.teks(KIRI, k, 'KEPADA:');
    for (const t of s.kepada) { k = h.perenggan(KIRI, k + 16, kiri, [t], { baris: 13, rata: false }) - 13; h.garis(KIRI, k + 3, KIRI + kiri); }
    h.teks(KIRI, k + 14, '(Alamat & Pemunya premis)', { f: 'TI' });

    y = Math.max(y, k + 14) + 24;
    for (const b of s.perenggan) {
      if (b.no) h.teks(KIRI, y, b.no);
      y = h.perenggan(KIRI, y, L, guna(b.r, 'TB'), { inden: b.no ? 32 : 0 }) + 12;
    }
    y += 2;
    s.penutup.forEach((t, i) => { h.teks(KIRI, y, t); y += [28, 20, 0][i]; });
    const bawah = y;
    h.garis(KIRI, y + 52, KIRI + 178, { putus: '1.2 2.4', tebal: 0.9 });
    h.teks(KIRI, y + 65, s.tandatangan, { f: 'TI' });
    const akhir = h.perenggan(KIRI, y + 98, 250, s.tel, { rata: false });
    /* Kotak penerimaan: bahagian bawahnya terpotong dalam gambar borang asal, jadi hanya yang kelihatan disalin */
    const tx = KANAN - 100.5;
    h.kotak(KANAN - 201, bawah + 4, 201, 106);
    h.teks(tx, bawah + 22, s.terima[0], { f: 'HB', saiz: 10, jajar: 0.5 });
    h.garis(tx - 48.5, bawah + 76, tx + 48.5, { putus: '1.2 2.4', tebal: 0.9 });
    h.teks(tx, bawah + 89, s.terima[1], { f: 'TI', saiz: 10, jajar: 0.5 });
    h.teks(TENGAH, 812 / skala, s.label, { f: 'H', saiz: 8.5 / skala, jajar: 0.5, kelabu: 0.3 });
    h.muat = Math.max(akhir, bawah + 110) * skala <= 796;
    return h;
  }
  const pdf = (senarai, kes) => Pdf.buat(senarai.map(z => halaman(z, kes)), 'Lampiran 3, ' + kes.no);
  return { TAJUK, LABEL, surat, teksIsian, pdf };
});
