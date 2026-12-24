/* LAPISAN DATA (operasi & luar talian)
   Storan tempatan dalam pelayar dengan sokongan migrasi v1 -> v2 -> v3 -> v4, serta segerak awan melalui sync.js.
   Apabila dibuka buat kali pertama, aplikasi bermula kosong (sedia untuk operasi sebenar).
   Data contoh rekaan hanya dimuatkan jika petugas menekan "Muatkan contoh latihan". */
const Simpanan = (() => {
  'use strict';
  const R = ACD, KUNCI = 'eacd-v4', KUNCI_LAMA = ['eacd-prototaip-3', 'eacd-prototaip-2', 'eacd-prototaip-1'];
  const dua = n => String(n).padStart(2, '0');
  const tarikhSetempat = d => d.getFullYear() + '-' + dua(d.getMonth() + 1) + '-' + dua(d.getDate());
  const hariIni = () => tarikhSetempat(new Date());
  let bil = 0;
  const id = () => Date.now().toString(36) + (bil++).toString(36) + Math.random().toString(36).slice(2, 6);

  /* ---------- Rekod kosong ---------- */
  /* sampel: '' belum dijawab, 'YA' atau 'TIDAK', seperti dalam Lampiran 2 */
  const gejalaBaru = lagi => ({ ...Object.fromEntries(R.GEJALA.flatMap(([k]) => [[k, false], [k + 'Mula', '']])),
    suhu: '', sampel: '', sampelTarikh: '', sampelMasa: '', rujuk: '', ...lagi });
  const anakBaru = lagi => ({ id: id(), nama: '', mykid: '', lahir: '', dos: null, vaksin: '', sumber: '', status: '', gejala: gejalaBaru(), ...lagi });
  const dewasaBaru = lagi => ({ id: id(), nama: '', umur: '', dos: null, vaksin: '', sumber: '', gejala: gejalaBaru(), ...lagi });
  const rumahBaru = (jalan, no) => ({ id: jalan + '|' + no, jalan, no: String(no), status: null, ketua: '', tel: '',
    dewasa: null, orang: [], anak: [], adaGejala: null, catatan: '', sejarah: [], kemasKini: 0 });
  const jalanBaru = lagi => ({ id: id(), jalan: '', dari: null, hingga: null, pasukan: 1, ...lagi });
  /* Maklumat Lampiran 3 yang sama untuk semua surat satu kes */
  const suratBaru = lagi => ({ cprc: '', epid: '', pegawai: '', tel: '', ...lagi });
  const kesBaru = lagi => ({ id: id(), no: '', jenis: '', pkd: '', lokaliti: '', notifikasi: hariIni(), daftar: hariIni(), ruam: '',
    alamat: { no: '', jalan: '' }, definisi: { dari: '', hingga: '' }, klinik: '', surat: suratBaru(), kawasan: [],
    senarai: { arahan: false, risalah: false, termometer: false }, rumah: {}, padamRumah: {}, draf: {}, kemasKini: 1, ...lagi });

  function kosong() {
    return {
      v: 4,
      kes: [],
      padamKes: {},
      pegawai: { nama: '', jawatan: '', tempat: '' },
      ui: { kes: '', paparan: 'rumah', tapis: '', pasukan: '' },
      laci: null
    };
  }

  /* ---------- Data contoh latihan (rekaan semata-mata, kod tempat lahir MyKid 00 tidak wujud) ---------- */
  const PETUGAS = { JM: 'Petugas A', SN: 'Petugas B', PPKP: 'Petugas C', MA: 'Petugas D' };
  function contoh() {
    const h = hariIni(), semalam = R.tambahHari(h, -1);
    const lahir = bulan => R.tambahHari(R.tambahBulan(h, -bulan), -6);
    let nombor = 0;
    const a = (nama, bulan, dos, lagi) => {
      const l = lahir(bulan);
      return anakBaru({ nama, lahir: l, dos, sumber: 'buku', mykid: l.slice(2).replace(/-/g, '') + '-00-' + String(++nombor).padStart(4, '0'), ...lagi });
    };
    const d = (nama, umur, dos, lagi) => dewasaBaru({ nama, umur: String(umur), dos, sumber: 'sendiri', ...lagi });
    /* satu rekod rumah; masa bergerak 12 minit bagi setiap rumah */
    const buatRumah = (kes, mula) => {
      let minit = 0;
      return (jalan, no, status, ketua = '', dewasa = null, orang = [], lagi = {}, oleh = 'PPKP') => {
        const x = Object.assign(rumahBaru(jalan, no), { status, ketua, dewasa, anak: orang.filter(o => 'mykid' in o), orang: orang.filter(o => 'umur' in o),
          tel: ketua ? '012-555 0' + String(100 + Object.keys(kes.rumah).length) : '', adaGejala: status === 'BERJAYA' ? false : null, kemasKini: 1 }, lagi);
        const m = mula + minit; minit += 12;
        x.sejarah = [{ masa: semalam + 'T' + dua(Math.floor(m / 60)) + ':' + dua(m % 60), status, nama: PETUGAS[oleh], jawatan: oleh, tempat: 'Klinik Kesihatan Contoh' }];
        kes.rumah[x.id] = x;
      };
    };

    const hubungi = { cprc: 'Petugas C, 012-555 0190', epid: 'Petugas E, 012-555 0191', tel: '03-555 0100' };

    /* Kes 1: kanak-kanak, taman perumahan */
    const J = ['Jalan Contoh 1', 'Jalan Contoh 2', 'Jalan Contoh 3', 'Jalan Contoh 4'], [j1, j2, j3] = J;
    const k1 = kesBaru({ id: 'k1', contoh: true, no: 'CONTOH-01', jenis: 'KANAK', pkd: 'PKD Contoh', lokaliti: 'Taman Contoh',
      notifikasi: R.tambahHari(h, -2), daftar: semalam, ruam: R.tambahHari(h, -5), alamat: { no: '7', jalan: j1 }, klinik: 'Klinik Kesihatan Contoh', surat: suratBaru(hubungi),
      kawasan: J.map((jalan, i) => jalanBaru({ jalan, dari: 1, hingga: 14, pasukan: i < 2 ? 1 : 2 })), senarai: { arahan: true, risalah: true, termometer: false } });
    let r = buatRumah(k1, 600);
    const B = 'BERJAYA', gejala = (...s) => gejalaBaru({ ...Object.fromEntries(s.filter(z => typeof z === 'string').map(z => [z, true])), ...s.find(z => typeof z === 'object') });
    r(j1, 1, B, 'Rahman', 2, [a('Aiman', 50, 2)], {}, 'JM');
    r(j1, 2, B, 'Lim', 2, [a('Adam', 10, 1)]);
    r(j1, 3, B, 'Suraya', 4, [a('Hana', 14, 1)], {}, 'JM');
    r(j1, 4, 'BERKUNCI');
    r(j1, 5, B, 'Zainal', 3, [a('Irfan', 33, 2), a('Irdina', 5, 0)], {}, 'SN');
    r(j1, 6, B, 'Devi', 2);
    r(j1, 7, B, 'Kamal', 3, [a('Nurin', 16, 1, { vaksin: R.tambahHari(h, -205), gejala: gejala('demam', 'ruam', 'mata', { suhu: '38.4', demamMula: R.tambahHari(h, -3), ruamMula: semalam, mataMula: R.tambahHari(h, -2) }) })], { adaGejala: true });
    r(j1, 8, B, 'Tan', 2, [a('Wei Han', 61, 2)], {}, 'JM');
    r(j1, 9, B, 'Halimah', 5, [a('Iman', 88, 2)]);
    r(j1, 10, 'KOSONG');
    r(j1, 11, B, 'Ganesan', 2, [a('Kavin', 12, 1)], {}, 'JM');
    r(j1, 12, B, 'Roslan', 2);
    r(j1, 13, 'BERKUNCI');
    r(j1, 14, B, 'Norliza', 3, [a('Sofea', 70, 'x', { sumber: 'penjaga', mykid: '' })], {}, 'SN');
    r(j2, 1, B, 'Hafiz', 2, [a('Danish', 28, 2), a('Darwish', 9, 0)], {}, 'JM');
    r(j2, 2, B, 'Wong', 4, [a('Mei Xin', 45, 2)], {}, 'SN');
    r(j2, 3, 'ENGGAN', '', null, [], { catatan: 'Tidak mahu ditemu bual' });
    r(j2, 4, B, 'Salmah', 2, [a('Zara', 20, 0, { sumber: 'penjaga' })], {}, 'JM');
    r(j2, 5, B, 'Yusof', 3);
    r(j2, 6, B, 'Azman', 2, [a('Haziq', 55, 2), a('Huda', 26, 2)], {}, 'SN');
    r(j2, 7, B, 'Rekha', 2);
    r(j2, 8, 'BERKUNCI');
    r(j2, 9, B, 'Prakash', 3, [a('Arjun', 66, 2, { vaksin: R.tambahHari(R.tambahBulan(h, -54), 3), gejala: gejala('demam', 'ruam', { suhu: '37.9', demamMula: R.tambahHari(h, -4), ruamMula: R.tambahHari(h, -2), sampel: 'YA', sampelTarikh: semalam, sampelMasa: '15:20', rujuk: 'KK' }) })], { adaGejala: true }, 'MA');
    r(j2, 10, B, 'Fauzi', 2);
    r(j2, 11, B, 'Idris', 2, [a('Balqis', 30, 0, { status: 'ENGGAN' })], {}, 'JM');
    r(j2, 12, B, 'Maria', 4, [a('Yusuf', 7, 0)], {}, 'SN');
    r(j2, 13, 'KOSONG');
    r(j2, 14, B, 'Chong', 2, [a('Ryan', 40, 2)], {}, 'JM');
    r(j3, 1, B, 'Latif', 2, [a('Amni', 18, 2)], {}, 'JM');
    r(j3, 2, B, 'Noraini', 3, [a('Luqman', 75, 2)], {}, 'SN');
    r(j3, 3, B, 'Osman', 2);
    r(j3, 4, B, 'Ravi', 2, [a('Priya', 22, 2)], {}, 'JM');

    /* Kes 2: dewasa, pangsapuri */
    const k2 = kesBaru({ id: 'k2', contoh: true, no: 'CONTOH-02', jenis: 'DEWASA', pkd: 'PKD Contoh', lokaliti: 'Pangsapuri Contoh',
      notifikasi: semalam, daftar: semalam, ruam: R.tambahHari(h, -4), alamat: { no: '5', jalan: 'Blok A' }, klinik: 'Klinik Kesihatan Contoh', surat: suratBaru(hubungi),
      kawasan: ['Blok A', 'Blok B'].map(jalan => jalanBaru({ jalan, dari: 1, hingga: 12 })), senarai: { arahan: true, risalah: true, termometer: true } });
    r = buatRumah(k2, 870);
    r('Blok A', 1, B, 'Khalid', 3);
    r('Blok A', 2, 'BERKUNCI');
    r('Blok A', 3, B, 'Aishah', 2, [a('Aina', 26, 2)], {}, 'JM');
    r('Blok A', 4, B, 'Farid', 4, [d('Farid', 29, 'x')]);
    r('Blok A', 5, B, 'Mei Ling', 3, [d('Mei Ling', 31, 'x', { gejala: gejala('demam', 'ruam', 'batuk', { suhu: '38.7', demamMula: R.tambahHari(h, -4), ruamMula: semalam, batukMula: R.tambahHari(h, -4) }) }), d('Jia Hui', 9, 2, { sumber: 'buku' })], { adaGejala: true }, 'MA');
    r('Blok A', 6, B, 'Nadia', 2);
    r('Blok A', 7, B, 'Kumar', 5, [d('Kumar', 42, 'x', { gejala: gejala('demam', 'ruam', 'mata', { suhu: '38.1', demamMula: R.tambahHari(h, -5), ruamMula: R.tambahHari(h, -2), mataMula: R.tambahHari(h, -4), sampel: 'YA', sampelTarikh: semalam, sampelMasa: '15:45', rujuk: 'KK' }) })], { adaGejala: true }, 'MA');
    r('Blok A', 8, 'KOSONG');
    r('Blok A', 9, B, 'Linda', 1, [d('Linda', 24, 0)]);

    return { v: 4, kes: [k1, k2], padamKes: {}, pegawai: { nama: 'Petugas C', jawatan: 'PPKP', tempat: 'Klinik Kesihatan Contoh' },
      ui: { kes: 'k1', paparan: 'rumah', tapis: '', pasukan: '' }, laci: null };
  }

  /* ---------- Muat dan simpan (dengan migrasi v1 -> v2 -> v3 -> v4) ---------- */
  const penuh = (s, v) => !!s && s.v === v && Array.isArray(s.kes) && !!s.ui && !!s.pegawai;
  function dariV3(s) {
    const kemasRumah = z => Object.fromEntries(Object.entries(z || {}).map(([k, x]) => [k, { ...x, kemasKini: x.kemasKini || 1 }]));
    return {
      ...s,
      v: 4,
      padamKes: s.padamKes || {},
      kes: s.kes.map(k => kesBaru({ ...k, padamRumah: k.padamRumah || {}, kemasKini: k.kemasKini || 1, rumah: kemasRumah(k.rumah), draf: k.draf || {} }))
    };
  }
  /* Versi 2 ke 3: gejala mendapat tarikh masing-masing, dan umur 7 tahun berpindah dari kad dewasa ke kad kanak-kanak */
  function dariV2(s) {
    const gejala = g => gejalaBaru({ ...g, sampel: g.sampel ? 'YA' : '' });
    const tukar = x => {
      const kecil = x.orang.filter(R.bukanDewasa);
      return { ...x, dewasa: x.dewasa === null ? null : Math.max(0, x.dewasa - kecil.length),
        orang: x.orang.filter(o => !kecil.includes(o)).map(o => dewasaBaru({ ...o, gejala: gejala(o.gejala) })),
        anak: [...x.anak.map(a => anakBaru({ ...a, gejala: gejala(a.gejala) })),
          ...kecil.map(o => anakBaru({ id: o.id, nama: o.nama, dos: o.dos, sumber: o.sumber === 'sendiri' ? '' : o.sumber, gejala: gejala(o.gejala) }))],
        catatan: [x.catatan, ...kecil.map(o => `${o.nama || 'Kanak-kanak'}: umur ${o.umur} tahun`)].filter(Boolean).join('\n') };
    };
    const semua = z => Object.fromEntries(Object.entries(z).map(([k, x]) => [k, tukar(x)]));
    return dariV3({ ...s, v: 3, kes: s.kes.map(k => kesBaru({ ...k, rumah: semua(k.rumah), draf: semua(k.draf) })) });
  }
  const versi1 = s => !!s && s.v === 1 && !!s.op && !!s.rumah && !!s.draf;
  function dariV1(s) {
    const baru = contoh(), o = s.op, tarikh = String(o.notifikasi || '').slice(0, 10);
    const gejalaLama = g => gejalaBaru({ demam: !!g.demam, ruam: !!g.ruam, batuk: !!g.batuk, selesema: !!g.selesema, mata: !!g.mata, suhu: g.suhu || '',
      ruamMula: g.onset || '', sampel: g.rujukSpesimen ? 'YA' : '', rujuk: g.rujukSpesimen || g.rujukRawatan ? 'KK' : '' });
    const tukar = x => ({ ...rumahBaru(x.jalan, x.no), status: x.status, ketua: x.ketua, tel: x.tel, dewasa: x.dewasa, adaGejala: x.adaGejala, kemasKini: 1,
      anak: x.anak.filter(a => !a.kesIndeks).map(a => {
        const g = x.gejala.find(z => z.anakId === a.id);
        return anakBaru({ id: a.id, nama: a.nama, mykid: a.mykid, lahir: a.lahir, dos: a.dos, sumber: a.bukti === 'lisan' ? 'penjaga' : a.bukti || '',
          status: a.enggan ? 'ENGGAN' : '', ...(g && { gejala: gejalaLama(g) }) });
      }),
      orang: x.gejala.filter(g => !g.anakId).map(g => dewasaBaru({ id: g.id, nama: g.nama, gejala: gejalaLama(g) })),
      catatan: [x.sebab, x.catatan].filter(Boolean).join('. '),
      sejarah: x.sejarah.map(z => ({ masa: z.masa, status: z.status, nama: '', jawatan: z.oleh, tempat: '' })) });
    const semua = (z, siap) => Object.fromEntries(Object.entries(z).filter(([, x]) => x.status || !siap).map(([k, x]) => [k, tukar(x)]));
    const indeks = Object.values(s.rumah).find(x => x.indeks);
    delete baru.kes[0].contoh;
    baru.kes = [{ ...baru.kes[0], no: o.kes, lokaliti: o.lokaliti, ruam: o.onset, notifikasi: tarikh || baru.kes[0].notifikasi, daftar: tarikh || baru.kes[0].daftar,
      alamat: indeks ? { no: indeks.no, jalan: indeks.jalan } : baru.kes[0].alamat, kawasan: o.kawasan.map(k => jalanBaru(k)),
      senarai: { arahan: !!o.senarai.rujukan, risalah: !!o.senarai.risalah, termometer: !!o.senarai.termometer }, rumah: semua(s.rumah, true), draf: semua(s.draf) }];
    baru.pegawai = { nama: '', jawatan: s.ui?.peranan || '', tempat: '' };
    return baru;
  }
  const terima = s => penuh(s, 4) ? dariV3(s) : penuh(s, 3) ? dariV3(s) : penuh(s, 2) ? dariV2(s) : versi1(s) ? dariV1(s) : null;
  function muat(semasa) {
    const s = terima(semasa);
    if (s) return s;
    for (const kunci of [KUNCI, ...KUNCI_LAMA]) {
      try { const l = terima(JSON.parse(localStorage.getItem(kunci))); if (l) return l; }
      catch (e) { /* storan disekat atau rosak: cuba yang seterusnya */ }
    }
    return kosong();
  }
  function simpan(s) {
    try { localStorage.setItem(KUNCI, JSON.stringify(s)); return true; } catch (e) { return false; }
  }
  return { KUNCI, hariIni, tarikhSetempat, gejalaBaru, anakBaru, dewasaBaru, rumahBaru, jalanBaru, suratBaru, kesBaru, kosong, contoh, terima, muat, simpan };
})();
