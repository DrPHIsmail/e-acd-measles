/* LAPISAN BORANG
   Satu-satunya tempat yang tahu rupa "BORANG ACD MEASLES" (lajur A hingga P, JUMLAH) dan "LAMPIRAN 2" (lajur A hingga S).
   Jadual pada skrin dan fail Excel dibina daripada takrif yang sama, jadi kedua-duanya tidak boleh bercanggah. */
(function (root, bina) {
  const nod = typeof module === 'object' && module.exports;
  const api = bina(nod ? require('./rules.js') : root.ACD);
  if (nod) module.exports = api; else root.BorangACD = api;
})(typeof self !== 'undefined' ? self : this, function (R) {
  'use strict';

  /* Teks dan sel bercantum sama seperti tab "BORANG ACD MEASLES" dalam Google Sheet, kecuali sel F3.
     F3 asal ialah "Kanak-kanak (Bawah 7 tahun)", yang meninggalkan umur 7 tahun tanpa lajur. Pasukan memutuskan umur 7 tahun ialah kanak-kanak. */
  const KEPALA = [
    ['A2:A4', 'Bil'], ['B2:B4', 'No. Rumah'], ['C2:C4', 'Jalan/Lorong'], ['D2:D4', 'Nama ketua keluarga/No HP'],
    ['E2:K2', 'Bilangan ahli keluarga / penghuni rumah'],
    ['L2:L4', 'Bil. yang bergejala (* Sekiranya Ya, Rujuk Lampiran 2 & 3)'], ['M2:O2', 'Status ACD'], ['P2:P4', 'Catatan\n(Nama kanak-kanak dan Mykid)'],
    ['E3:E4', 'Dewasa & 8 tahun keatas'], ['F3:F4', 'Kanak-kanak (7 tahun dan ke bawah)'], ['G3:K3', 'Status MMR'],
    ['M3:M4', 'Berjaya dimasuki'], ['N3:N4', 'Berkunci/Enggan'], ['O3:O4', 'Kosong/ Terbiar'],
    ['G4:G4', 'Lengkap'], ['H4:H4', 'Belum layak'], ['I4:I4', 'Due Dose ke 2'], ['J4:J4', 'Enggan'], ['K4:K4', 'Cicir']
  ];
  const LAJUR = ['bil', 'no', 'jalan', 'ketua', 'dewasa', 'kanak', 'LENGKAP', 'BELUM_LAYAK', 'DUE2', 'ENGGAN', 'CICIR',
    'gejala', 'berjaya', 'berkunci', 'kosong', 'catatan'];
  const NOMBOR = LAJUR.slice(4, 15);                                   // lajur E hingga O dijumlahkan
  const LEBAR = [84, 168, 156, 141, 100, 100, 125, 125, 125, 125, 125, 161, 125, 125, 125, 263];

  /* Lampiran 2: 19 lajur, urutan dan perkataan ikut borang bercetak. Setiap gejala ada satu lajur tanda (/) dan satu lajur tarikh. */
  const GEJALA2 = { demam: 'DEMAM', ruam: 'RUAM MACULOPAPULAR', vesikel: 'RUAM MACULO-VESICULAR', selesema: 'SELSEMA', batuk: 'BATUK', mata: 'CONJUNCTIVITIS' };
  const huruf = i => String.fromCharCode(65 + i);
  const LAJUR2 = ['bil', 'nama', 'alamat', 'tel', 'umur', ...R.GEJALA.flatMap(([k]) => [k, k + 'Mula']), 'sampel', 'vaksin'];
  const LEBAR2 = [40, 170, 195, 110, 80, ...R.GEJALA.flatMap(() => [38, 82]), 125, 125];
  const TEGAK = LAJUR2.slice(5, 17);                                   // 12 tajuk ini ditulis menegak, seperti pada kertas
  const KEPALA2 = [
    ['A2:A3', 'BIL'], ['B2:B3', 'NAMA'], ['C2:C3', 'ALAMAT'], ['D2:D3', 'NO TEL'], ['E2:E3', 'UMUR'],
    ['F2:Q2', 'GEJALA & TARIKH ONSET (TANDAKAN (/) DAN TARIKH GEJALA BERMULA)'],
    ...R.GEJALA.flatMap(([k], i) => [[huruf(5 + 2 * i), GEJALA2[k]], [huruf(6 + 2 * i), 'TARIKH']]).map(([h, v]) => [`${h}3:${h}3`, v]),
    ['R2:R3', 'ARAHAN PENGAMBILAN SAMPEL YA/TIDAK, TARIKH'], ['S2:S3', 'TARIKH VAKSINASI']
  ];
  const RUJUKAN = { '': 'Belum', KK: 'Klinik kesihatan', SWASTA: 'Klinik swasta' };
  const SUMBER = { buku: 'Buku rekod', klinik: 'Rekod klinik', penjaga: 'Penjaga', sendiri: 'Diri sendiri' };
  const DOS = { 0: 'Tiada', 1: '1 dos', 2: '2 dos', x: 'Tidak pasti' };
  const JENIS = { KANAK: 'Kes kanak-kanak', DEWASA: 'Kes dewasa' };

  /* ---------- Teks kecil ---------- */
  const umurTeks = b => b < 24 ? b + ' bulan' : Math.floor(b / 12) + ' tahun' + (b % 12 ? ' ' + b % 12 + ' bulan' : '');
  const tarikhBorang = s => R.sah(s) ? s.split('-').reverse().join('/') : '';
  const dua = n => String(n).padStart(2, '0');
  const masaBorang = m => { const d = new Date(m); return dua(d.getDate()) + '/' + dua(d.getMonth() + 1) + '/' + d.getFullYear() + ' ' + dua(d.getHours()) + ':' + dua(d.getMinutes()); };
  const waktu = (j, m) => (j % 12 || 12) + '.' + dua(m) + (j < 12 ? ' pagi' : j < 14 ? ' tengah hari' : j < 19 ? ' petang' : ' malam');
  const masaTeks = s => /^([01]\d|2[0-3]):[0-5]\d$/.test(s) ? waktu(+s.slice(0, 2), +s.slice(3)) : '';
  const terakhir = x => x.sejarah[x.sejarah.length - 1];
  const unik = s => [...new Set(s.filter(Boolean))];

  /* Satu rumah satu baris, ikut urutan direkod seperti pada kertas */
  const susun = rumah => rumah.filter(x => x.status).sort((a, b) => new Date(a.sejarah[0].masa) - new Date(b.sejarah[0].masa));

  /* ---------- Satu rumah menjadi satu baris A hingga P ---------- */
  function baris(x, pada, bil) {
    const b = { id: x.id, bil, no: x.no, jalan: x.jalan, ketua: '', dewasa: '', kanak: '', LENGKAP: '', BELUM_LAYAK: '', DUE2: '', ENGGAN: '', CICIR: '',
      gejala: '', berjaya: '', berkunci: '', kosong: '', catatan: '' };
    const nota = [];
    if (x.status === 'BERJAYA') {
      const anak = x.anak.filter(a => R.kanak(a, pada)), sakit = R.bergejala(x);
      /* Suhu dan rujukan tiada lajur dalam mana-mana borang, jadi ia ditulis di sini supaya tidak hilang */
      const gejala = o => sakit.includes(o) ? ['bergejala', o.gejala.suhu && o.gejala.suhu + ' °C', o.gejala.rujuk && 'dirujuk ke ' + RUJUKAN[o.gejala.rujuk].toLowerCase()] : [];
      /* Dos yang hanya diberitahu, bukan dari rekod, ditanda supaya boleh disahkan kemudian */
      const lisan = o => (o.sumber === 'penjaga' || o.sumber === 'sendiri') && 'maklumat ' + SUMBER[o.sumber].toLowerCase();
      const tulis = (...z) => nota.push(z.filter(Boolean).join(', '));
      b.berjaya = 1;
      b.ketua = [x.ketua, x.tel].filter(Boolean).join(' / ');
      b.dewasa = R.bilDewasa(x) ?? '';
      b.kanak = anak.length;
      b.gejala = x.adaGejala === null ? '' : sakit.length;
      anak.forEach((a, i) => {
        const kod = R.statusMMR(a, pada);
        if (kod in R.STATUS_MMR) b[kod] = (b[kod] || 0) + 1;
        tulis(a.nama || 'Kanak-kanak ' + (i + 1), a.mykid, ...gejala(a), !kod ? 'status MMR belum pasti' : kod === 'DUE1' && R.NAMA_STATUS.DUE1.toLowerCase(), lisan(a));
      });
      x.orang.forEach((o, i) => tulis((o.nama || 'Dewasa ' + (i + 1)) + (o.umur ? ' (' + o.umur + ' tahun)' : ' (dewasa)'),
        ...gejala(o), o.dos !== null && 'MMR ' + DOS[o.dos].toLowerCase(), lisan(o)));
    } else {
      b[x.status === 'KOSONG' ? 'kosong' : 'berkunci'] = 1;
      if (x.status !== 'KOSONG') nota.push(x.status === 'ENGGAN' ? 'Enggan' : 'Berkunci');   // borang asal menggabungkan dua keadaan ini
    }
    b.catatan = [...nota, x.catatan].filter(Boolean).join('\n');
    return b;
  }
  const senarai = (rumah, pada) => susun(rumah).map((x, i) => baris(x, pada, i + 1));
  const jumlah = s => Object.fromEntries(NOMBOR.map(k => [k, s.reduce((n, b) => n + (b[k] || 0), 0)]));

  /* Baris kaki borang: pegawai, tempat dan masa diambil daripada setiap simpanan */
  function kaki(rumah) {
    const s = susun(rumah), akhir = s.map(terakhir), masa = akhir.map(h => h.masa).sort((a, b) => new Date(a) - new Date(b));
    return {
      pegawai: unik(akhir.map(h => h.nama && h.nama + (h.jawatan ? ' (' + h.jawatan + ')' : ''))).join(', '),
      tempat: unik(akhir.map(h => h.tempat)).join(', '),
      masa: !masa.length ? '' : masa.length === 1 ? masaBorang(masa[0]) : masaBorang(masa[0]) + ' hingga ' + masaBorang(masa[masa.length - 1])
    };
  }

  /* ---------- Linelisting ACD: semua orang bergejala, dewasa dan kanak-kanak, dikumpul sendiri daripada borang ---------- */
  const alamatPenuh = (x, kes) => unik([x.no, x.jalan, kes.lokaliti]).join(', ');
  function linelist(rumah, kes, pada) {
    const julat = R.julatDefinisi(kes);
    return susun(rumah).flatMap(x => R.bergejala(x).map(o => {
      const anak = x.anak.includes(o);
      return {
        x, o, g: o.gejala, anak, ke: anak ? 'anak-' + x.anak.indexOf(o) : 'orang-' + x.orang.indexOf(o), nama: o.nama || 'Tanpa nama', alamat: alamatPenuh(x, kes),
        umur: !anak ? (o.umur ? o.umur + ' tahun' : '') : R.tarikhLahirElok(o, pada) ? umurTeks(R.umurBulan(o.lahir, pada)) : '',
        mmr: !anak ? (o.dos === null ? '' : DOS[o.dos]) : R.NAMA_STATUS[R.statusMMR(o, pada)] || 'Belum pasti',
        definisi: R.semakDefinisi(o.gejala, julat)
      };
    }));
  }
  /* Lampiran 2: satu orang satu baris. Tarikh vaksinasi ialah dos terakhir, bersama bilangan dos. */
  const vaksinTeks = o => o.dos === null ? '' : o.dos === 0 ? 'Tiada dos' : o.dos === 'x' ? 'Tidak pasti'
    : R.sah(o.vaksin) ? tarikhBorang(o.vaksin) + ' (' + DOS[o.dos] + ')' : DOS[o.dos] + ', tarikh tiada';
  function baris2(z, bil) {
    const b = { bil, x: z.x, ke: z.ke, nama: z.nama, alamat: z.alamat, tel: z.x.tel, umur: z.umur,
      sampel: z.g.sampel === 'YA' ? ['Ya', tarikhBorang(z.g.sampelTarikh)].filter(Boolean).join(', ') : z.g.sampel === 'TIDAK' ? 'Tidak' : '', vaksin: vaksinTeks(z.o) };
    for (const [k] of R.GEJALA) { b[k] = z.g[k] ? '/' : ''; b[k + 'Mula'] = z.g[k] ? tarikhBorang(z.g[k + 'Mula']) : ''; }
    return b;
  }
  const lampiran2 = (rumah, kes, pada) => linelist(rumah, kes, pada).map((z, i) => baris2(z, i + 1));

  /* Dos MMR dewasa yang ada kad: direkod dan dijumlahkan sahaja, tidak dimasukkan dalam lajur status MMR kanak-kanak */
  function dosDewasa(rumah) {
    const j = { 2: 0, 1: 0, 0: 0, x: 0 };
    for (const x of rumah) if (x.status === 'BERJAYA') for (const o of x.orang) if (o.dos !== null) j[o.dos]++;
    return j;
  }

  /* ---------- Buku kerja Excel dengan rupa yang sama ---------- */
  const GAYA = { BIASA: 0, TAJUK: 1, KEPALA: 2, TENGAH: 3, KIRI: 4, JUMLAH: 5, TEGAK: 6 };
  const nomborJika = v => /^[1-9]\d{0,5}$/.test(v) ? +v : v;           // "7" kekal nombor, "12A" kekal teks
  const kepalaExcel = (takrif, lajur, barisan, gaya = () => GAYA.KEPALA) => barisan.map(r => lajur.map((l, i) => {
    const sel = takrif.find(([julat]) => julat.startsWith(huruf(i) + r + ':'));
    return { v: sel ? sel[1] : '', g: sel ? gaya(l, r) : GAYA.KEPALA };
  }));
  const cantumKepala = takrif => takrif.map(z => z[0]).filter(z => z.split(':')[0] !== z.split(':')[1]);
  /* Baris kaki yang sama di bawah kedua-dua helaian; mula = nombor baris pertama, h = lajur terakhir label */
  function kakiExcel(kes, rumah, pasukan, mula, h) {
    const k = kaki(rumah), isi = [['NAMA PEGAWAI PEMERIKSA', k.pegawai], ['TEMPAT BERTUGAS', k.tempat], ['TARIKH / MASA', k.masa],
      ['KES DAFTAR / LOKALITI', [kes.no, JENIS[kes.jenis], kes.lokaliti].filter(Boolean).join(', ')], ['PASUKAN ACD', pasukan ? String(pasukan) : 'Semua']];
    return { baris: isi.map(([a, b]) => ({ t: 21, sel: [{ v: a }, ...Array(h).fill({}), { v: b }] })),
      cantum: isi.flatMap((_, i) => [`A${mula + i}:${huruf(h)}${mula + i}`, `${huruf(h + 1)}${mula + i}:L${mula + i}`]) };
  }

  function helaianBorang(kes, rumah, pada, pasukan) {
    const s = senarai(rumah, pada), n = Math.max(10, s.length), akhir = 4 + n, J = jumlah(s), kepala = kepalaExcel(KEPALA, LAJUR, [2, 3, 4]);
    const isi = Array.from({ length: n }, (_, i) => {
      const b = s[i] || { bil: i + 1 };
      const garis = String(b.catatan || '').split('\n').reduce((t, g) => t + Math.max(1, Math.ceil(g.length / 38)), 0);
      return { t: Math.max(80, garis * 18 + 12), sel: LAJUR.map(l => ({ v: l === 'no' ? nomborJika(b[l] ?? '') : b[l] ?? '', g: l === 'catatan' ? GAYA.KIRI : GAYA.TENGAH })) };
    });
    const jum = LAJUR.map((l, i) => i === 0 ? { v: 'JUMLAH', g: GAYA.JUMLAH }
      : NOMBOR.includes(l) ? { v: J[l], f: `SUM(${huruf(i)}5:${huruf(i)}${akhir})`, g: GAYA.JUMLAH } : { v: '', g: GAYA.JUMLAH });
    const bawah = kakiExcel(kes, rumah, pasukan, akhir + 3, 1);        // JUMLAH, satu baris kosong, kemudian kaki
    return {
      nama: 'BORANG ACD MEASLES', lajur: LEBAR, ulang: 4, beku: 'C5',
      baris: [
        { t: 51, sel: [{ v: ('BORANG ACD MEASLES ' + (kes.pkd || '')).trim().toUpperCase(), g: GAYA.TAJUK }] },
        { t: 30, sel: kepala[0] }, { t: 116, sel: kepala[1] }, { t: 60, sel: kepala[2] },
        ...isi, { t: 40, sel: jum }, { t: 21, sel: [] }, ...bawah.baris
      ],
      cantum: ['A1:P1', ...cantumKepala(KEPALA), ...bawah.cantum]
    };
  }

  function helaianLampiran2(kes, rumah, pada, pasukan) {
    const s = lampiran2(rumah, kes, pada), n = Math.max(10, s.length);
    const kepala = kepalaExcel(KEPALA2, LAJUR2, [2, 3], (l, r) => r === 3 && TEGAK.includes(l) ? GAYA.TEGAK : GAYA.KEPALA);
    const bawah = kakiExcel(kes, rumah, pasukan, n + 5, 2);            // tajuk, dua baris kepala, isi, satu baris kosong
    return {
      nama: 'LAMPIRAN 2', lajur: LEBAR2, ulang: 3, beku: 'C4',
      baris: [
        { t: 40, sel: [{ v: 'LAMPIRAN 2', g: GAYA.TAJUK }] }, { t: 34, sel: kepala[0] }, { t: 150, sel: kepala[1] },
        ...Array.from({ length: n }, (_, i) => {
          const b = s[i] || { bil: i + 1 };
          return { t: 46, sel: LAJUR2.map(l => ({ v: b[l] ?? '', g: l === 'nama' || l === 'alamat' ? GAYA.KIRI : GAYA.TENGAH })) };
        }), { t: 21, sel: [] }, ...bawah.baris
      ],
      cantum: ['A1:S1', ...cantumKepala(KEPALA2), ...bawah.cantum]
    };
  }
  const buku = (kes, rumah, pada, pasukan) => [helaianBorang(kes, rumah, pada, pasukan), helaianLampiran2(kes, rumah, pada, pasukan)];

  /* Baris tanpa kepala, untuk ditampal di sel A5 borang asal. Sel berbilang baris dipetik supaya kekal satu sel.
     Tanda ' menghalang helaian daripada membaca unit "3-12" sebagai tarikh, atau "+60..." sebagai formula. */
  const teksTampal = (rumah, pada) => senarai(rumah, pada).map(b => LAJUR.map(l => {
    const v = String(b[l] ?? '').replace(/\t/g, ' ').replace(/^(?=[=+\-@]|\d+[-/]\d)/, "'");
    return /[\n"]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
  }).join('\t')).join('\n');

  return { KEPALA, LAJUR, NOMBOR, KEPALA2, LAJUR2, TEGAK, RUJUKAN, SUMBER, DOS, JENIS, umurTeks, tarikhBorang, waktu, masaTeks, susun, baris, senarai, jumlah, kaki, alamatPenuh, linelist, lampiran2, dosDewasa, buku, teksTampal };
});
