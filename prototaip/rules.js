/* LAPISAN PERATURAN
   Fungsi tulen sahaja: tiada paparan, tiada storan, tiada rangkaian.
   Fail yang sama boleh dijalankan pada telefon (luar talian) dan pada pelayan. */
(function (root, bina) {
  const api = bina();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ACD = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* Semua nombor yang boleh berubah duduk di sini sahaja. */
  const PERATURAN = Object.freeze({
    dos1Bulan: 9,         // Jadual Imunisasi Kebangsaan, Portal Rasmi Kerajaan Malaysia (dikemas kini 28/1/2026)
    dos2Bulan: 12,        // sumber yang sama
    tangguhHari: 30,      // "Cicir" hanya selepas 30 hari dari tarikh due, untuk dos 1 dan dos 2 (keputusan pasukan)
    hadUmurBulan: 96,     // umur 7 tahun masih kanak-kanak, 8 tahun ke atas lajur dewasa (keputusan pasukan)
    tempohSampelHari: 1,  // Lampiran 3: "dalam tempoh 24 jam"
    definisiSebelum: 21,  // ANDAIAN: borang tidak memberi formula julat tarikh kes definisi
    definisiSelepas: 42   // ANDAIAN yang sama
  });

  /* ---------- Tarikh. Rentetan 'YYYY-MM-DD', dikira pada UTC supaya zon masa tidak mengganggu ---------- */
  const SEHARI = 86400000;
  function baca(s) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '');
    if (!m) return null;
    const t = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    return t.getUTCFullYear() === +m[1] && t.getUTCMonth() === +m[2] - 1 && t.getUTCDate() === +m[3] ? t : null;
  }
  const dua = n => String(n).padStart(2, '0');
  const tulis = t => t.getUTCFullYear() + '-' + dua(t.getUTCMonth() + 1) + '-' + dua(t.getUTCDate());
  const sah = s => baca(s) !== null;
  const tambahHari = (s, n) => tulis(new Date(baca(s).getTime() + n * SEHARI));
  const bezaHari = (dari, ke) => Math.round((baca(ke) - baca(dari)) / SEHARI);
  function tambahBulan(s, n) {
    const t = baca(s), h = t.getUTCDate();
    const akhir = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + n + 1, 0));
    akhir.setUTCDate(Math.min(h, akhir.getUTCDate()));   // lahir 31 Jan, +1 bulan = 28/29 Feb
    return tulis(akhir);
  }
  function umurBulan(lahir, pada) {
    const a = baca(lahir), b = baca(pada);
    const n = (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + b.getUTCMonth() - a.getUTCMonth();
    return tambahBulan(lahir, n) > pada ? n - 1 : n;     // selari dengan tarikh layak di bawah
  }

  /* ---------- MyKid: 12 digit, YYMMDD-PB-###G ---------- */
  function bacaMyKid(teks, hariIni) {
    const d = String(teks || '').replace(/\D/g, '');
    if (!d) return { kosong: true, sah: false };
    if (d.length !== 12) return { sah: false, sebab: 'MyKid mesti 12 digit' };
    const lahir = '20' + d.slice(0, 2) + '-' + d.slice(2, 4) + '-' + d.slice(4, 6);
    if (!sah(lahir) || lahir > hariIni) return { sah: false, sebab: '6 digit pertama bukan tarikh lahir yang sah' };
    return { sah: true, lahir };
  }

  /* ---------- Status MMR kanak-kanak: tepat lima lajur dalam borang ----------
     Aplikasi mencadangkan status daripada tarikh lahir dan dos. Petugas boleh memilih status lain.
     Dewasa tidak diberi status ini: jadual kebangsaan hanya menetapkan umur kanak-kanak. Dos mereka ditulis dalam Catatan,
     dan dewasa tanpa rekod dos hanya direkod, tanpa arahan vaksin (keputusan pasukan). */
  const STATUS_MMR = Object.freeze({
    LENGKAP: 'Lengkap', BELUM_LAYAK: 'Belum layak', DUE2: 'Due dose ke 2', ENGGAN: 'Enggan', CICIR: 'Cicir'
  });
  /* DUE1 tiada lajur dalam borang, jadi ia ditulis dalam Catatan */
  const NAMA_STATUS = Object.freeze({ ...STATUS_MMR, DUE1: 'Due dose ke 1' });
  const tarikhLahirElok = (anak, pada) => sah(anak.lahir) && anak.lahir <= pada;
  /* Tanpa tarikh lahir, kad kanak-kanak kekal dikira kanak-kanak kerana petugas meletakkannya di situ */
  const kanak = (anak, pada) => !tarikhLahirElok(anak, pada) || umurBulan(anak.lahir, pada) < PERATURAN.hadUmurBulan;
  const bukanDewasa = orang => orang.umur !== '' && +orang.umur * 12 < PERATURAN.hadUmurBulan;

  function kiraMMR(anak, pada) {
    if (!tarikhLahirElok(anak, pada) || !kanak(anak, pada)) return null;
    const due = [PERATURAN.dos1Bulan, PERATURAN.dos2Bulan].map(n => tambahBulan(anak.lahir, n));
    if (pada < due[0]) return { kod: 'BELUM_LAYAK', ke: 1, layak: due[0] };  // dos awal tidak mengubah status ini
    if (anak.dos === 2) return { kod: 'LENGKAP' };
    if (anak.dos !== 0 && anak.dos !== 1) return null;                       // dos tidak pasti atau belum diisi
    const ke = anak.dos + 1, layak = due[anak.dos], akhir = tambahHari(layak, PERATURAN.tangguhHari);
    return { kod: pada > akhir ? 'CICIR' : 'DUE' + ke, ke, layak, akhir };
  }
  const statusMMR = (anak, pada) => anak.status || (kiraMMR(anak, pada) || {}).kod || '';
  function perluMMR(anak, pada) {
    if (!kanak(anak, pada)) return false;
    const kod = statusMMR(anak, pada);
    if (kod === 'DUE2') return !tarikhLahirElok(anak, pada) || pada >= tambahBulan(anak.lahir, PERATURAN.dos2Bulan);
    return kod === 'DUE1' || kod === 'CICIR' || kod === 'ENGGAN';
  }

  /* ---------- Kes definisi dalam fail borang ----------
     Demam DAN ruam makulopapular DAN (batuk ATAU selesema ATAU konjunktivitis), dalam julat tarikh.
     "Any person": sama untuk kanak-kanak dan dewasa.
     Enam gejala dan urutannya ikut Lampiran 2. Tarikh mula setiap gejala disimpan sebagai kunci + 'Mula'.
     Ruam makulovesikular direkod tetapi tidak memenuhi definisi. */
  const GEJALA = Object.freeze([['demam', 'Demam'], ['ruam', 'Ruam makulopapular'], ['vesikel', 'Ruam makulovesikular'],
    ['selesema', 'Selesema'], ['batuk', 'Batuk'], ['mata', 'Mata merah']]);
  const adaGejala = g => !!g && GEJALA.some(([k]) => g[k]);
  const klinikal = g => !!(g.demam && g.ruam && (g.batuk || g.selesema || g.mata));
  const mulaKurang = (g, pada) => GEJALA.some(([k]) => g[k] && !(sah(g[k + 'Mula']) && g[k + 'Mula'] <= pada));
  /* Lampiran 3 memberi 24 jam: tarikh esoknya, pada masa yang sama */
  const tamatSampel = g => g.sampel === 'YA' && sah(g.sampelTarikh) ? tambahHari(g.sampelTarikh, PERATURAN.tempohSampelHari) : '';
  function julatDefinisi(kes) {
    const { dari, hingga } = kes.definisi || {};
    if (sah(dari) && sah(hingga) && dari <= hingga) return [dari, hingga];
    return sah(kes.ruam) ? [tambahHari(kes.ruam, -PERATURAN.definisiSebelum), tambahHari(kes.ruam, PERATURAN.definisiSelepas)] : null;
  }
  function semakDefinisi(g, julat) {
    if (!klinikal(g)) return 'BELUM';
    if (!sah(g.ruamMula)) return 'TIADA_TARIKH';
    return !julat || (g.ruamMula >= julat[0] && g.ruamMula <= julat[1]) ? 'YA' : 'LUAR_JULAT';
  }

  /* ---------- Orang dalam satu rumah: dewasa (8 tahun ke atas) dan kanak-kanak ---------- */
  const semuaOrang = rumah => [...rumah.orang, ...rumah.anak];
  const bergejala = rumah => rumah.status === 'BERJAYA' && rumah.adaGejala ? semuaOrang(rumah).filter(o => adaGejala(o.gejala)) : [];
  const bilDewasa = rumah => rumah.dewasa === null && !rumah.orang.length ? null : Math.max(rumah.dewasa || 0, rumah.orang.length);

  /* ---------- Apa yang masih kosong dalam satu baris borang ---------- */
  function kurang(rumah, pada) {
    if (rumah.status !== 'BERJAYA') return [];
    const k = [];
    /* Yang diperlukan oleh Lampiran 2 untuk setiap orang bergejala */
    const lampiran = (o, nama) => {
      if (!rumah.adaGejala || !adaGejala(o.gejala)) return;
      const g = o.gejala;
      if (mulaKurang(g, pada)) k.push('tarikh mula gejala ' + nama);
      if (!g.sampel) k.push('arahan sampel ' + nama);
      else if (g.sampel === 'YA' && !(sah(g.sampelTarikh) && g.sampelTarikh <= pada)) k.push('tarikh arahan sampel ' + nama);
      if (o.dos > 0 && (o.sumber === 'buku' || o.sumber === 'klinik') && !sah(o.vaksin)) k.push('tarikh vaksinasi ' + nama);   // ada rekod, jadi tarikhnya boleh dibaca
    };
    if (rumah.adaGejala === null) k.push('ada bergejala atau tidak');
    if (!rumah.ketua) k.push('nama ketua keluarga');
    if (!rumah.tel) k.push('No HP');
    if (bilDewasa(rumah) === null) k.push('bilangan dewasa');
    rumah.orang.forEach((o, i) => {
      const nama = o.nama || 'dewasa ' + (i + 1);
      if (!o.nama) k.push('nama ' + nama);
      if (!o.umur) k.push('umur ' + nama);
      if (bukanDewasa(o)) k.push(nama + ' perlu dipindah ke bahagian kanak-kanak');
      lampiran(o, nama);
    });
    rumah.anak.forEach((a, i) => {
      const nama = a.nama || 'kanak-kanak ' + (i + 1);
      if (!a.nama) k.push('nama ' + nama);
      if (!a.mykid && !a.lahir) k.push('MyKid atau tarikh lahir ' + nama);      // bukan semua kanak-kanak ada MyKid
      if (!kanak(a, pada)) k.push(nama + ' perlu dipindah ke bahagian dewasa');
      else if (!statusMMR(a, pada)) k.push('status MMR ' + nama);
      else if (a.dos !== null && !a.sumber) k.push('sumber maklumat dos ' + nama);
      lampiran(a, nama);
    });
    return k;
  }

  /* ---------- Kes: ACD hanya dibuka untuk kes yang dinotifikasi dan didaftar ---------- */
  function semakKes(kes, pada) {
    const s = {};
    if (!kes.no.trim()) s.no = 'Isi no. kes daftar.';
    if (kes.jenis !== 'KANAK' && kes.jenis !== 'DEWASA') s.jenis = 'Pilih kanak-kanak atau dewasa.';
    if (!kes.lokaliti.trim()) s.lokaliti = 'Isi lokaliti.';
    if (!sah(kes.notifikasi)) s.notifikasi = 'Isi tarikh notifikasi.';
    else if (kes.notifikasi > pada) s.notifikasi = 'Tarikh ini belum berlaku.';
    if (!sah(kes.daftar)) s.daftar = 'Isi tarikh daftar.';
    else if (kes.daftar > pada) s.daftar = 'Tarikh ini belum berlaku.';
    else if (sah(kes.notifikasi) && kes.daftar < kes.notifikasi) s.daftar = 'Tarikh daftar lebih awal daripada notifikasi.';
    if (kes.ruam && !sah(kes.ruam)) s.ruam = 'Semak tarikh ini.';
    else if (kes.ruam > pada) s.ruam = 'Tarikh ini belum berlaku.';
    return s;
  }

  return { PERATURAN, STATUS_MMR, NAMA_STATUS, GEJALA, sah, tambahHari, tambahBulan, bezaHari, umurBulan, bacaMyKid, tarikhLahirElok, kanak, bukanDewasa,
    kiraMMR, statusMMR, perluMMR, adaGejala, klinikal, tamatSampel, julatDefinisi, semakDefinisi,
    semuaOrang, bergejala, bilDewasa, kurang, semakKes };
});
