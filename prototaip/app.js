/* LAPISAN PAPARAN (operasi lapangan, offline-first & segerak pasukan)
   Aliran: kes didaftar, checklist, borang ACD dari rumah ke rumah, borang siap bersama Lampiran 2 dan 3.
   Tiada peraturan klinikal di sini. Status dan julat dikira oleh rules.js, lajur dan jumlah oleh borang.js, perkataan surat oleh surat.js, segerak oleh sync.js. */
'use strict';
{
  const R = ACD, B = BorangACD, P = Simpanan, G = Segerak;
  const $ = (s, r = document) => r.querySelector(s);
  const e = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const klon = o => JSON.parse(JSON.stringify(o));
  const isi = $('#isi'), laci = $('#laci'), toast = $('#toast'), nav = $('.tab'), butangAwan = $('#segerak');
  let S, jamToast, laman, storanOK = true, tetapanAwan = G.muatTetapan(), sedangSegerak = false, perluSegerakLagi = false, pemasaSegerak = null;

  const MIME = {
    '.pdf': 'application/pdf',
    '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    '.json': 'application/json;charset=utf-8'
  };
  const simpanFail = (nama, data) => {
    const ext = Object.keys(MIME).find(k => nama.endsWith(k)) || '';
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([data], ext ? { type: MIME[ext] } : {}));
    a.download = nama;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };

  /* ---------- Kamus ---------- */
  const JAWATAN = ['JM', 'SN', 'Sister', 'MA', 'PPKP', 'PKP'];
  const STATUS_ACD = [['BERJAYA', 'Berjaya dimasuki', 'SIAP'], ['BERKUNCI', 'Berkunci', 'BERKUNCI'], ['ENGGAN', 'Enggan', 'ENGGAN'], ['KOSONG', 'Kosong / terbiar', 'KOSONG']];
  const KEADAAN = [['GEJALA', 'Bergejala'], ['MMR', 'Perlu MMR'], ['BERKUNCI', 'Berkunci'], ['ENGGAN', 'Enggan'], ['BELUM', 'Belum dilawati'], ['SIAP', 'Selesai'], ['KOSONG', 'Kosong']];   // yang perlu tindakan dahulu
  const GLIF = { GEJALA: 'M22 9v7M22 20.4v.1', MMR: 'M22 10v10M17 15h10', SIAP: 'm16.5 15 4 4 7.5-8', KURANG: 'M15.5 16h.1M22 16h.1M28.5 16h.1',
    BERKUNCI: 'M18.5 15.5v-2a3.5 3.5 0 0 1 7 0v2M17 15.5h10v5H17Z', ENGGAN: 'm18 12 8 8M26 12l-8 8' };
  const PILIH_DOS = Object.entries(B.DOS), PILIH_RUJUK = Object.entries(B.RUJUKAN), PILIH_SUMBER = Object.entries(B.SUMBER);
  const BULAN = ['Jan', 'Feb', 'Mac', 'Apr', 'Mei', 'Jun', 'Jul', 'Ogos', 'Sep', 'Okt', 'Nov', 'Dis'];
  const IKON_AWAN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 19h11a4.5 4.5 0 0 0 .9-8.9A6 6 0 0 0 6.6 8.6 4.5 4.5 0 0 0 6.5 19Z"/></svg>';

  /* ---------- Teks kecil ---------- */
  const hari = P.hariIni;
  const tarikh = (s, tahun) => R.sah(s) ? +s.slice(8) + ' ' + BULAN[+s.slice(5, 7) - 1] + (tahun ? ' ' + s.slice(0, 4) : '') : '';
  const tarikhRingkas = s => tarikh(s, String(s).slice(0, 4) !== hari().slice(0, 4));
  const waktu = d => B.waktu(d.getHours(), d.getMinutes());
  const masa = s => { const d = new Date(s); return tarikh(P.tarikhSetempat(d)) + ', ' + waktu(d); };
  const umur = a => R.tarikhLahirElok(a, hari()) ? B.umurTeks(R.umurBulan(a.lahir, hari())) : '';
  const bernombor = no => /^\d/.test(no);                              // "Rumah 7", tetapi "Kilang Contoh" kekal
  const namaRumah = no => !no ? 'Rumah baharu' : bernombor(no) ? 'Rumah ' + no : no;
  const namaKecil = no => bernombor(no) ? 'rumah ' + no : no;
  const alamat = x => x.jalan + ', ' + namaKecil(x.no);
  const besar = s => s.charAt(0).toUpperCase() + s.slice(1);

  /* ---------- Terbitan daripada rekod ---------- */
  const K = () => S.kes.find(k => k.id === S.ui.kes);
  const pecah = kunci => { const i = kunci.lastIndexOf('|'); return { jalan: kunci.slice(0, i), no: kunci.slice(i + 1) }; };
  const indeks = k => k.alamat.jalan + '|' + k.alamat.no;
  const berjulat = w => !!w.dari && !!w.hingga;
  const pasukanSemua = k => [...new Set(k.kawasan.map(w => w.pasukan))].sort((a, b) => a - b);
  const pasukanPilih = k => pasukanSemua(k).includes(+S.ui.pasukan) ? +S.ui.pasukan : '';
  const kawasan = k => k.kawasan.filter(w => !pasukanPilih(k) || w.pasukan === pasukanPilih(k));
  const direkod = k => { const j = new Set(kawasan(k).map(w => w.jalan)); return Object.values(k.rumah).filter(x => j.has(x.jalan)); };
  /* Nombor rumah di satu jalan: julat yang dirancang, rumah yang sudah direkod dan rumah kes itu sendiri */
  function nomborJalan(k, w) {
    const n = new Set(berjulat(w) ? Array.from({ length: Math.max(0, w.hingga - w.dari + 1) }, (_, i) => String(w.dari + i)) : []);
    for (const x of Object.values(k.rumah)) if (x.jalan === w.jalan) n.add(x.no);
    if (k.alamat.jalan === w.jalan && k.alamat.no) n.add(k.alamat.no);
    return [...n].sort((a, b) => a.localeCompare(b, 'ms', { numeric: true }));
  }
  const genap = no => parseInt(no) % 2 === 0;
  function keadaan(x) {
    if (!x) return 'BELUM';
    if (x.status !== 'BERJAYA') return x.status;
    if (R.bergejala(x).length) return 'GEJALA';
    return x.anak.some(a => R.perluMMR(a, hari())) ? 'MMR' : 'SIAP';
  }
  const bilSakit = rumah => rumah.reduce((n, x) => n + R.bergejala(x).length, 0);
  const bilMMR = rumah => rumah.filter(x => x.status === 'BERJAYA').flatMap(x => x.anak).filter(a => R.perluMMR(a, hari())).length;
  /* Susunan berjalan: naik sebelah nombor ganjil, balik sebelah nombor genap */
  const susunan = k => kawasan(k).flatMap(z => { const n = nomborJalan(k, z); return [...n.filter(no => !genap(no)), ...n.filter(genap).reverse()].map(no => z.jalan + '|' + no); });
  function seterusnya(kunci) {
    const k = K(), { jalan } = pecah(kunci), w = k.kawasan.find(z => z.jalan === jalan), p = susunan(k);
    const i = p.indexOf(kunci), lagi = [...p.slice(i + 1), ...p.slice(0, Math.max(i, 0))].find(z => z !== kunci && !k.rumah[z]);
    if (lagi && pecah(lagi).jalan === jalan) return lagi;
    return w && !berjulat(w) ? jalan + '|' : lagi || null;               // jalan tanpa julat nombor: terus tambah rumah
  }
  /* Dari peta: rumah pertama yang belum direkod dan tiada draf. Jika habis, rumah baharu di jalan tanpa julat nombor yang terakhir dilawati. */
  function mulaDi(k) {
    const j = kawasan(k).filter(w => !berjulat(w) && !k.draf[w.jalan + '|']).map(w => w.jalan), bila = x => x.sejarah.at(-1)?.masa || '';
    const akhir = direkod(k).filter(x => j.includes(x.jalan)).sort((a, b) => bila(a) < bila(b) ? 1 : -1)[0];
    return susunan(k).find(z => !k.rumah[z] && !k.draf[z]) || (j.length ? (akhir ? akhir.jalan : j[0]) + '|' : '');
  }
  function rekod() { storanOK = P.simpan(S); }

  /* ---------- Segerak awan pasukan ---------- */
  function kemasButangAwan() {
    if (!butangAwan) return;
    const adaUrl = !!tetapanAwan.url, perluKod = adaUrl && (!tetapanAwan.kod || tetapanAwan.kodRalat === 'AKSES');
    const sambung = adaUrl && !!tetapanAwan.kod;
    const ralat = adaUrl && (perluKod || !!tetapanAwan.ralat);
    const tunggu = sambung && (sedangSegerak || tetapanAwan.tunggu);
    butangAwan.className = 'awan' + (ralat ? ' ralat' : tunggu ? ' tunggu' : '');
    const teks = !adaUrl ? 'Segerak' : perluKod ? 'Kod pasukan' : sedangSegerak ? 'Menyegerak' : ralat ? 'Ralat' : tunggu ? 'Menunggu' : 'Awan';
    const nota = !adaUrl ? 'Segerak pasukan: belum disambung'
      : perluKod ? 'Segerak pasukan: masukkan kod akses pasukan'
      : sedangSegerak ? 'Segerak pasukan: sedang menyegerak'
      : ralat ? 'Segerak pasukan: ' + tetapanAwan.ralat
      : tunggu ? 'Segerak pasukan: menunggu rangkaian'
      : 'Segerak pasukan: disambung';
    butangAwan.setAttribute('aria-label', nota);
    butangAwan.innerHTML = `${IKON_AWAN}${adaUrl ? '<span class="titik" aria-hidden="true"></span>' : ''}<span class="label-awan">${e(teks)}</span>`;
  }

  function jadualSegerak(lewat = 250) {
    if (!tetapanAwan.url || !tetapanAwan.kod) return;
    tetapanAwan.tunggu = true;
    G.simpanTetapan(tetapanAwan);
    kemasButangAwan();
    clearTimeout(pemasaSegerak);
    pemasaSegerak = setTimeout(() => segerakSekarang(false), lewat);
  }

  async function segerakSekarang(maklum = false) {
    if (!tetapanAwan.url || !tetapanAwan.kod) return;
    if (sedangSegerak) { perluSegerakLagi = true; return; }
    sedangSegerak = true;
    kemasButangAwan();
    try {
      const jawapan = await G.hantar(tetapanAwan, S, S.pegawai);
      const laciSemasa = S.laci;
      S = G.gabungNegeri(S, jawapan.data);
      if (laci.open && laciSemasa) S.laci = laciSemasa;
      tetapanAwan = { ...tetapanAwan, akhir: new Date().toISOString(), tunggu: perluSegerakLagi, ralat: '', kodRalat: '' };
      G.simpanTetapan(tetapanAwan);
      rekod();
      if (!laci.open) lukis();
      else if (S.laci?.jenis === 'segerak') lukisLaci();
      if (maklum) beritahu('Data pasukan berjaya disegerakkan.');
    } catch (err) {
      tetapanAwan = { ...tetapanAwan, tunggu: true, ralat: err?.message || 'Segerak gagal', kodRalat: err?.kod || '' };
      G.simpanTetapan(tetapanAwan);
      if (!laci.open) lukis();
      else if (S.laci?.jenis === 'segerak') lukisLaci();
      if (maklum) beritahu(err?.kod === 'AKSES' ? 'Kod akses pasukan tidak sah.' : 'Disimpan dalam peranti. Segerak gagal: ' + (err?.message || 'tiada rangkaian'));
    } finally {
      sedangSegerak = false;
      kemasButangAwan();
      if (perluSegerakLagi) { perluSegerakLagi = false; jadualSegerak(400); }
    }
  }

  function pautanJemputan(url, kod) {
    const asas = location.href.split('#')[0];
    return asas + '#sambung=' + G.kodJemputan(url, kod);
  }

  function semakHashJemputan() {
    const q = new URLSearchParams(location.search).get('sambung');
    const h = location.hash.startsWith('#sambung=') ? location.hash.slice(9) : '';
    const token = h || q;
    if (!token) return false;
    const j = G.bacaJemputan(token);
    const urlBersih = new URL(location.href);
    urlBersih.searchParams.delete('sambung');
    history.replaceState(null, '', urlBersih.pathname + urlBersih.search + '#kes');
    if (!j) { beritahu('Pautan jemputan pasukan tidak sah.'); return false; }
    tetapanAwan = { ...tetapanAwan, url: j.url, kod: j.kod, ralat: '', tunggu: true };
    G.simpanTetapan(tetapanAwan);
    kemasButangAwan();
    beritahu('Menyambung ke pelayan pasukan…');
    segerakSekarang(true);
    return true;
  }

  function barAwanBelumSambung() {
    if (tetapanAwan.url && tetapanAwan.kod && !tetapanAwan.ralat) return '';
    if (tetapanAwan.url && (!tetapanAwan.kod || tetapanAwan.kodRalat === 'AKSES')) {
      return `<form class="hasil ${tetapanAwan.kodRalat === 'AKSES' ? 'GEJALA' : 'MMR'} masuk-pasukan" data-masuk-pasukan novalidate>
        <div><b>Masukkan Kod Akses Pasukan</b><span>Masukkan kod akses pasukan sekali sahaja pada peranti ini supaya semua petugas dapat melihat dan mengisi lokaliti yang sama serentak.</span>
        ${tetapanAwan.ralat ? `<small class="silap">${e(tetapanAwan.ralat)}</small>` : ''}</div>
        <div class="masuk-baris"><label class="sr" for="kod-terus">Kod akses pasukan</label>
          <input id="kod-terus" type="password" autocomplete="off" maxlength="120" placeholder="Kod akses pasukan" value="${e(tetapanAwan.kod)}">
          <button type="submit" class="btn utama kecil" id="b-masuk-pasukan">Sambung pasukan</button></div></form>`;
    }
    if (tetapanAwan.url && tetapanAwan.ralat) {
      return `<div class="hasil GEJALA amaran-awan"><div><b>Segerak pasukan terganggu</b><span>${e(tetapanAwan.ralat)}. Rekod kekal selamat pada peranti ini dan akan dihantar semula apabila talian pulih.</span></div>${butang('segerak-kini', 'Cuba lagi', 'btn kecil')}</div>`;
    }
    const adaOperasi = S.kes.some(k => !k.contoh);
    if (!adaOperasi) return '';
    return `<div class="hasil MMR amaran-awan"><div><b>Peranti ini belum disambung ke Awan Pasukan</b><span>Kes ini hanya ada pada peranti ini buat masa ini. Sambung ke Awan Pasukan supaya ramai petugas boleh mengisi lokaliti ini serentak.</span></div>${butang('segerak', 'Sambung pasukan', 'btn kecil')}</div>`;
  }

  /* ---------- Serpihan paparan ---------- */
  const noPendek = no => no.length < 6 ? no : /\d/.test(no) ? '…' + no.slice(-4) : no.slice(0, 4) + '…';   // unit dikenali dari hujung, premis dari awal
  const ikon = (kod, no = '', lagi = '', glif = kod) => `<svg class="r ${kod} ${lagi}" viewBox="0 0 44 44" aria-hidden="true"><path class="b" d="M22 4 40 19V40H4V19Z"/>${
    kod === 'BERKUNCI' ? '<path class="h" d="M22 4 40 19V40H4V19Z"/>' : ''}${GLIF[glif] ? `<path class="t" d="${GLIF[glif]}"/>` : ''}${
    no === '' ? '' : `<text x="22" y="36"${no.length > 2 ? ` class="${no.length > 4 ? 'xs' : 's'}"` : ''}>${e(noPendek(no))}</text>`}</svg>`;
  const ikonRumah = (k, kunci, lagi = '') => {
    const x = k.rumah[kunci], z = keadaan(x);
    return ikon(z, pecah(kunci).no, lagi + (kunci === indeks(k) ? ' indeks' : ''), z === 'SIAP' && R.kurang(x, hari()).length ? 'KURANG' : z);
  };
  const idM = m => 'f-' + m.replace(/\./g, '-');
  const input = (m, label, v, lagi = 'type="text" autocomplete="off" maxlength="120"', nota = '') =>
    `<div class="medan"><label class="lbl" for="${idM(m)}">${label}</label><input id="${idM(m)}" data-m="${m}" value="${e(v)}" ${lagi}>${nota && `<small>${nota}</small>`}<small class="silap" data-s="${m}"></small></div>`;
  const pilih = (m, label, v, pilihan, min, nota = '', kelas = '') =>
    `<fieldset class="seg ${kelas}"${min ? ` style="--m:${min}px"` : ''}><legend>${label}</legend>${nota && `<small class="muted">${nota}</small>`}<div class="p">${pilihan.map(([k, t]) =>
      `<label><input type="radio" id="${idM(m)}-${k}" name="${idM(m)}" data-m="${m}" value="${k}"${v !== null && String(v) === String(k) ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div><small class="silap" data-s="${m}"></small></fieldset>`;
  const PANGKAH = '<svg viewBox="0 0 22 22" aria-hidden="true"><path d="m4 4 14 14M18 4 4 18"/></svg>';
  const butang = (a, teks, kelas = 'btn', lagi = '') => `<button type="button" class="${kelas}" id="b-${a}" data-a="${a}" ${lagi}>${teks}</button>`;

  /* ================= KES: titik mula ================= */
  function kes() {
    const adaLatihan = S.kes.some(k => k.contoh);
    const kad = k => {
      const rumah = Object.values(k.rumah), nombor = k.kawasan.map(w => nomborJalan(k, w).map(no => w.jalan + '|' + no)), semua = nombor.flat().length;
      const sakit = bilSakit(rumah), mmr = bilMMR(rumah);
      return `<li><div><h2>${e(k.lokaliti)}</h2><p>${e(k.no)}, ${B.JENIS[k.jenis].toLowerCase()}${k.contoh ? ' (contoh latihan)' : ''}</p><p class="muted">Dinotifikasi ${tarikhRingkas(k.notifikasi)}, didaftar ${tarikhRingkas(k.daftar)}</p></div>
        <div>${rumah.length ? `${semua > 160 ? '' : `<div class="mini" aria-hidden="true">${nombor.map(j => `<span>${j.map(id => ikon(keadaan(k.rumah[id]))).join('')}</span>`).join('')}</div>`}
          <p><b>${rumah.length}${k.kawasan.every(berjulat) ? ' daripada ' + semua : ''} rumah</b> direkod. ${sakit ? `<b class="awas">${sakit} bergejala</b>` : 'Tiada yang bergejala'}${mmr ? `, ${mmr} kanak-kanak perlu MMR` : ''}.</p>` : '<p>ACD belum bermula.</p>'}</div>
        <button type="button" class="btn${rumah.length ? '' : ' utama'}" id="k-${e(k.id)}" data-a="buka-kes" data-id="${e(k.id)}">${rumah.length ? 'Buka ACD' : 'Mula ACD'}<span class="sr"> ${e(k.lokaliti)}</span></button></li>`;
    };
    return `${barAwanBelumSambung()}<div class="tajuk belah2"><div><h1>Kes measles didaftar</h1><p>ACD dibuka selepas kes dinotifikasi dan didaftar, untuk kes kanak-kanak dan dewasa.</p></div><div class="bawah kiri2">${S.kes.length ? butang('buka-dashboard', 'Live Dashboard', 'btn') : ''}${butang('kes-baru', 'Daftar kes', 'btn utama')}</div></div>
      ${adaLatihan ? `<div class="hasil MMR latihan"><b>Mod latihan (data contoh rekaan)</b><span>Data latihan ini tidak dihantar ke segerak awan pasukan. Kosongkan sebelum memulakan operasi sebenar.</span></div>` : ''}
      ${S.kes.length ? `<ul class="kes">${S.kes.map(kad).join('')}</ul>` : '<p class="kosong">Belum ada kes. Daftar kes pertama untuk membuka ACD, atau gunakan Segerak pasukan di bawah untuk memuatkan kes yang sedang berjalan.</p>'}
      <div class="bawah kiri2"><p class="muted">${tetapanAwan.url ? 'Segerak awan pasukan aktif — ramai petugas boleh mengisi lokaliti yang sama serentak.' : 'Simpanan luar talian aktif dalam pelayar ini.'}</p>${butang('segerak', tetapanAwan.url ? 'Tetapan / Pautan pasukan' : 'Segerak pasukan', 'teks')}${!S.kes.length || adaLatihan ? butang('contoh', 'Muatkan contoh latihan', 'teks') : ''}${S.kes.length ? butang('kosongkan', 'Kosongkan semua', 'teks') : ''}</div>`;
  }
  const kepalaKes = k => `<div class="kepala-kes"><div class="bawah"><a href="#kes">Semua kes</a>${butang('kes-ubah', 'Kemas kini kes', 'teks')}</div>
    <h1>${e(k.lokaliti)}</h1><p>${e(k.no)}, ${B.JENIS[k.jenis].toLowerCase()}, didaftar ${tarikhRingkas(k.daftar)}</p></div>`;

  /* ================= CHECKLIST: enam perkara dalam Sheet ================= */
  function checklist(k) {
    const n = k.kawasan.length, t = R.julatDefinisi(k), orang = B.linelist(Object.values(k.rumah), k, hari()).length;
    const auto = (siap, tajuk, nota, aksi, lagi = '') => `<li><span class="tik${siap ? ' siap' : ''}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 13 4 4L19 7"/></svg><span class="sr">${siap ? 'Sedia' : 'Belum sedia'}</span></span><div><h3>${tajuk}</h3><p>${nota}</p></div>${aksi}${lagi}</li>`;
    const manual = (kunci, tajuk, lagi = '') => `<li><input type="checkbox" id="s-${kunci}" data-senarai="${kunci}"${k.senarai[kunci] ? ' checked' : ''}><div><h3><label for="s-${kunci}">${tajuk}</label></h3>${lagi}</div></li>`;
    const jadual = n ? `<table><thead><tr><th scope="col">Jalan / lorong / blok</th><th scope="col">Rumah</th><th scope="col" class="n">Pasukan</th></tr></thead><tbody>${k.kawasan.map(w => `<tr><td>${e(w.jalan)}</td><td class="angka">${berjulat(w) ? w.dari + ' hingga ' + w.hingga : 'Ikut lawatan'}</td><td class="n">${w.pasukan}</td></tr>`).join('')}</tbody></table>` : '';
    return `${barAwanBelumSambung()}<div class="sempit"><h2>Checklist ACD: ${(n > 0) + !!t + 1 + Object.values(k.senarai).filter(Boolean).length} daripada 6 sedia</h2><ul class="semakan">
      ${auto(n > 0, 'Pembahagian kawasan ACD / spot map', n ? `${n} jalan atau blok, ${pasukanSemua(k).length} pasukan.` : 'Bahagikan jalan atau blok dan nyatakan nombor pasukan.', butang('kawasan', n ? 'Ubah' : 'Bahagi kawasan', n ? 'teks' : 'btn kecil'), jadual)}
      ${auto(!!t, 'Kes definisi wabak dan klasifikasi kes', t ? `Gejala bermula ${tarikh(t[0], true)} hingga ${tarikh(t[1], true)}.` : 'Isi julat tarikh kes definisi.', '<a class="teks" href="#definisi">Lihat</a>')}
      ${auto(true, 'Linelisting ACD (Lampiran 2)', (orang ? orang + ' orang bergejala. ' : '') + 'Terisi sendiri daripada borang rumah.', butang('linelist', 'Lihat', 'teks'))}
      ${manual('arahan', 'Arahan pengambilan sampel / rujukan ke klinik kesihatan dan swasta', `${input('klinik', 'Klinik untuk sampel dan rujukan', k.klinik)}<details class="lain"><summary>Maklumat untuk Lampiran 3</summary>${medanSurat(k)}</details>`)}
      ${manual('risalah', 'Risalah / flyers / poster pendidikan measles')}
      ${manual('termometer', 'Digital thermometer (jika ada)')}</ul>
      <a class="btn utama" href="#borang">Buka borang ACD</a></div>`;
  }

  /* ================= BORANG ACD ================= */
  function borang(k) {
    const ps = pasukanSemua(k), rumah = direkod(k), W = kawasan(k), penuh = W.every(berjulat);
    const suis = (kod, teks) => `<button type="button" id="v-${kod}" data-a="paparan" data-k="${kod}" aria-pressed="${S.ui.paparan === kod}">${teks}</button>`;
    return `<div class="alat"><div class="tukar" role="group" aria-label="Paparan">${suis('rumah', 'Ikut rumah')}${suis('borang', 'Lihat borang')}${suis('lampiran', 'Lampiran')}</div>
      ${ps.length > 1 ? `<label class="medan"><span class="sr">Pasukan</span><select id="pasukan" data-pasukan><option value="">Semua pasukan</option>${ps.map(n => `<option value="${n}"${n === pasukanPilih(k) ? ' selected' : ''}>Pasukan ${n}</option>`).join('')}</select></label>` : ''}
      ${W.length && S.ui.paparan === 'rumah' ? `<p class="maju angka">${rumah.length || penuh ? `<b>${rumah.length}${penuh ? '/' + W.flatMap(w => nomborJalan(k, w)).length : ''}</b> rumah direkod` : 'Belum ada rumah direkod'}</p>` : ''}</div>
      ${S.ui.paparan === 'borang' ? borangPenuh(k, rumah) : S.ui.paparan === 'lampiran' ? lampiran(k, rumah) : ikutRumah(k, rumah)}`;
  }

  function ikutRumah(k, rumah) {
    if (!k.kawasan.length) return `<div class="kosong"><p>Bahagikan kawasan ACD dahulu, supaya setiap rumah ada tempatnya.</p>${butang('kawasan', 'Bahagi kawasan', 'btn utama')}</div>`;
    const kira = {};
    for (const w of kawasan(k)) for (const no of nomborJalan(k, w)) { const z = keadaan(k.rumah[w.jalan + '|' + no]); kira[z] = (kira[z] || 0) + 1; }
    Object.assign(kira, { GEJALA: bilSakit(rumah), MMR: bilMMR(rumah) });   // dua ini mengira orang, sama seperti senarai yang dibukanya
    const D = Object.keys(k.draf);
    const tanda = KEADAAN.filter(([z]) => S.ui.tapis === z || (rumah.length && kira[z]));   // sifar tidak ditunjuk: petunjuk hanya perlu menerangkan apa yang ada pada peta
    return `<div class="lapangan"><div>
        ${D.length > 1 ? `<details class="draf"><summary>${D.length} draf belum disimpan</summary>${D.map(barisDraf).join('')}</details>` : D.length ? `<div class="draf">${barisDraf(D[0])}</div>` : ''}
        ${butangMula(k, rumah)}
        ${tanda.length ? `<div class="petunjuk" role="group" aria-label="Senarai ikut keadaan">${tanda.map(([z, t]) =>
          `<button type="button" id="t-${z}" data-a="tapis" data-k="${z}" aria-pressed="${S.ui.tapis === z}">${ikon(z)}<span>${t} <b class="angka">${kira[z] || 0}</b></span></button>`).join('')}</div>` : ''}
        ${S.ui.tapis ? senaraiTapis(k, S.ui.tapis, rumah) : peta(k)}
        ${rumah.length ? butang('jumlah', 'Lihat jumlah borang', 'teks telefon') : ''}</div>
      ${rumah.length ? `<section class="jumlah komputer"><h2>Jumlah borang</h2>${panelJumlah(rumah)}</section>` : ''}</div>`;
  }
  const barisDraf = id => {
    const { jalan, no } = pecah(id), di = e(no ? alamat({ jalan, no }) : jalan + ', rumah baharu');
    return `<p><button type="button" class="teks" data-a="rumah" data-id="${e(id)}">Sambung draf: ${di}</button><button type="button" class="tutup" data-a="buang-draf" data-id="${e(id)}" aria-label="Buang draf ${di}">${PANGKAH}</button></p>`;
  };
  /* Satu langkah seterusnya yang jelas. Semua rumah siap: langkah seterusnya ialah borang. */
  function butangMula(k, rumah) {
    const kunci = mulaDi(k), { jalan, no } = pecah(kunci);
    if (kunci) return butang('mula', `${no ? 'Isi ' + e(namaKecil(no)) : 'Tambah rumah'}, ${e(jalan)}`, 'btn utama', `data-id="${e(kunci)}"`);
    return rumah.length && !Object.keys(k.draf).length ? butang('mula', 'Semua rumah direkod. Lihat borang', 'btn utama') : '';
  }

  /* Satu jalan: namanya, nombor genap, jalan, nombor ganjil. Pasukan dan kiraan hanya disebut apabila ada lebih daripada satu. */
  function peta(k) {
    const jubin = kunci => {
      const x = k.rumah[kunci], z = keadaan(x), belum = z === 'SIAP' && R.kurang(x, hari()).length;
      return `<button type="button" class="rumah" id="r-${e(kunci)}" data-a="rumah" data-id="${e(kunci)}" aria-label="${e(namaRumah(pecah(kunci).no))}, ${KEADAAN.find(q => q[0] === z)[1]}${belum ? ', belum lengkap diisi' : ''}${kunci === indeks(k) ? ', rumah kes daftar' : ''}">${ikonRumah(k, kunci)}</button>`;
    };
    const W = kawasan(k), pasukan = pasukanSemua(k).length > 1 && !pasukanPilih(k);
    return `<div class="peta">${W.map(w => {
      const n = nomborJalan(k, w), siap = n.filter(no => k.rumah[w.jalan + '|' + no]).length, atas = n.filter(genap), bawah = n.filter(no => !genap(no));
      const sebelah = s => s.length ? `<div class="baris">${s.map(no => jubin(w.jalan + '|' + no)).join('')}</div>` : '';
      const butir = [pasukan && 'Pasukan ' + w.pasukan, W.length > 1 && (berjulat(w) ? siap + '/' + n.length : siap + ' rumah')].filter(Boolean).join(', ');
      return `<section><div class="jalan"><div><h2>${e(w.jalan)}</h2>${butir && `<span class="angka">${butir}</span>`}</div><button type="button" id="tr-${e(w.id)}" data-a="rumah" data-id="${e(w.jalan)}|" aria-label="Tambah rumah di ${e(w.jalan)}">+ Rumah</button></div>${sebelah(atas)}${atas.length && bawah.length ? '<div class="tar"></div>' : ''}${sebelah(bawah)}</section>`;
    }).join('')}</div>`;
  }

  /* Arahan sampel dalam satu ayat, dan pintu ke Lampiran 3 jika jawapannya Ya */
  const hadirSebelum = g => R.tamatSampel(g) ? 'Perlu hadir sebelum ' + [tarikh(R.tamatSampel(g)), B.masaTeks(g.sampelMasa)].filter(Boolean).join(', ') + '.' : 'Tarikh arahan belum diisi.';
  const teksArahan = g => g.sampel === 'YA' ? 'Arahan sampel: Ya. ' + hadirSebelum(g) : g.sampel === 'TIDAK' ? 'Arahan sampel: Tidak.' : 'Arahan sampel belum dijawab.';
  const butangSurat = (o, kelas = 'teks') => o.g.sampel === 'YA' ? `<button type="button" class="${kelas}" id="surat-${e(o.o.id)}" data-a="surat" data-id="${e(o.x.id)}" data-orang="${e(o.o.id)}" data-ke="${o.ke}">Buka Lampiran 3<span class="sr"> ${e(o.nama)}</span></button>` : '';

  /* Menekan satu keadaan menunjukkan senarainya. "Bergejala" ialah linelisting ACD. */
  function senaraiTapis(k, z, rumah) {
    const baris = (kunci, utama, butir, ke = '', akhir = '', bawah = '') => `<li><button type="button" data-a="rumah" data-id="${e(kunci)}" data-ke="${ke}">${ikonRumah(k, kunci, 'ikon')}<span><b>${utama}</b>${butir.filter(Boolean).map(t => `<span>${t}</span>`).join('')}${akhir}</span><svg class="anak-panah" viewBox="0 0 10 16" aria-hidden="true"><path d="m1 1 7 7-7 7"/></svg></button>${bawah}</li>`;
    const hubungi = x => e(alamat(x)) + (x.tel ? '. ' + e(x.tel) : '');
    let tajuk, L, nota = '';
    if (z === 'GEJALA') {
      const DEF = { YA: 'Memenuhi kes definisi', BELUM: 'Belum memenuhi kes definisi', TIADA_TARIKH: 'Tarikh ruam belum diisi', LUAR_JULAT: 'Tarikh ruam di luar julat kes definisi' };
      L = B.linelist(rumah, k, hari()).map(o => baris(o.x.id, e(o.nama) + (o.umur ? ', ' + e(o.umur) : ''), [hubungi(o.x),
        besar(R.GEJALA.filter(q => o.g[q[0]]).map(([z, t]) => t.toLowerCase() + (R.sah(o.g[z + 'Mula']) ? ' ' + tarikh(o.g[z + 'Mula']) : '')).join(', ')) + (o.g.suhu ? '. ' + e(o.g.suhu) + ' °C' : ''),
        DEF[o.definisi] + (o.mmr ? (o.anak ? '. Status MMR: ' : '. Dos MMR: ') + o.mmr.toLowerCase() : '')], o.ke,
        `<span class="${o.g.rujuk && o.g.sampel ? '' : 'awas'}">${teksArahan(o.g)} ${o.g.rujuk ? 'Dirujuk ke ' + B.RUJUKAN[o.g.rujuk].toLowerCase() : 'Belum dirujuk'}.</span>`, butangSurat(o)));
      tajuk = `Linelist: ${L.length} orang bergejala`;
    } else if (z === 'MMR') {
      L = rumah.filter(x => x.status === 'BERJAYA').flatMap(x => x.anak.map((a, i) => ({ x, a, i }))).filter(t => R.perluMMR(t.a, hari())).map(({ x, a, i }) => {
        const c = R.kiraMMR(a, hari());
        const kod = R.statusMMR(a, hari());
        return baris(x.id, e(a.nama || 'Kanak-kanak ' + (i + 1)) + (umur(a) ? ', ' + umur(a) : ''), [R.NAMA_STATUS[kod] + (c?.ke && !kod.startsWith('DUE') ? ', dos ' + c.ke : ''), hubungi(x)], 'anak-' + i);
      });
      tajuk = `${L.length} kanak-kanak perlu MMR`;
      const sakit = rumah.filter(x => keadaan(x) === 'GEJALA').flatMap(x => x.anak).filter(a => R.perluMMR(a, hari())).length;
      if (sakit) nota = `Termasuk ${sakit} di rumah yang ada orang bergejala, iaitu rumah merah pada peta.`;
    } else if (z === 'BELUM') {
      L = kawasan(k).map(w => ({ w, n: nomborJalan(k, w).filter(no => !k.rumah[w.jalan + '|' + no]) })).filter(t => t.n.length)
        .map(({ w, n }) => baris(w.jalan + '|' + n[0], `${e(w.jalan)}, ${n.length} rumah`, ['Mula dari ' + e(namaKecil(n[0]))]));
      tajuk = 'Belum dilawati';
    } else {
      L = B.susun(rumah.filter(x => keadaan(x) === z)).map(x => {
        const kali = x.sejarah.filter(h => h.status === x.status).length, belum = R.kurang(x, hari());
        return baris(x.id, e(besar(namaKecil(x.no))) + ', ' + e(x.jalan), [(belum.length ? 'Belum lengkap: ' + e(belum.join(', ')) : 'Dilawat ' + masa(x.sejarah.at(-1).masa)) + (z === 'BERKUNCI' && kali > 1 ? `, ${kali} kali` : ''), e(x.catatan)]);
      });
      tajuk = `${KEADAAN.find(q => q[0] === z)[1]}: ${L.length} rumah`;
    }
    return `<section class="tugas"><div class="bawah"><h2>${tajuk}</h2>${butang('tapis', 'Kembali ke peta', 'teks', `data-k="${z}"`)}</div>${nota && `<p class="muted">${nota}</p>`}${L.length ? `<ul>${L.join('')}</ul>` : '<p class="kosong">Tiada dalam senarai ini setakat ini.</p>'}</section>`;
  }

  function panelJumlah(rumah) {
    const J = B.jumlah(B.senarai(rumah, hari())), D = B.dosDewasa(rumah), sakitAnak = rumah.reduce((n, x) => n + R.bergejala(x).filter(o => x.anak.includes(o)).length, 0);
    const due1 = rumah.filter(x => x.status === 'BERJAYA').flatMap(x => x.anak).filter(a => R.statusMMR(a, hari()) === 'DUE1').length;
    const belumPasti = J.kanak - due1 - Object.keys(R.STATUS_MMR).reduce((n, z) => n + J[z], 0);
    const kump = (tajuk, b) => `<tbody class="kump"><tr><th colspan="2" scope="colgroup">${tajuk}</th></tr>${b.filter(Boolean).map(([t, n, awas]) => `<tr><th scope="row" class="anak">${t}</th><td class="n${awas && n ? ' awas' : ''}">${n}</td></tr>`).join('')}</tbody>`;
    return `<table>${kump('Status ACD', [['Berjaya dimasuki', J.berjaya], ['Berkunci / enggan', J.berkunci], ['Kosong / terbiar', J.kosong]])}
      ${kump('Penghuni rumah', [['Dewasa & 8 tahun ke atas', J.dewasa], ['Kanak-kanak 7 tahun ke bawah', J.kanak]])}
      ${kump('Bergejala', [['Dewasa & 8 tahun ke atas', J.gejala - sakitAnak, 1], ['Kanak-kanak 7 tahun ke bawah', sakitAnak, 1]])}
      ${kump('Status MMR kanak-kanak', [...Object.entries(R.STATUS_MMR).map(([z, t]) => [t, J[z]]), due1 > 0 && [R.NAMA_STATUS.DUE1 + ', dalam Catatan', due1], belumPasti > 0 && ['Belum pasti', belumPasti, 1]])}
      ${Object.values(D).some(Boolean) ? kump('Dos MMR dewasa yang ada kad', [2, 1, 0, 'x'].map(z => [B.DOS[z], D[z]])) : ''}</table>`;
  }

  /* Kedua-dua jadual dibina daripada takrif yang sama dengan fail Excel */
  const kepalaJadual = (takrif, barisan, lagi = () => '') => barisan.map(r => `<tr>${takrif.map(([j, t]) => { const [a, b] = j.split(':'); return { c: a.charCodeAt(0), r: +a.slice(1), cs: b.charCodeAt(0) - a.charCodeAt(0) + 1, rs: +b.slice(1) - +a.slice(1) + 1, t }; })
    .filter(z => z.r === r).sort((a, b) => a.c - b.c).map(z => `<th scope="${z.cs > 1 ? 'colgroup' : 'col'}"${z.cs > 1 ? ` colspan="${z.cs}"` : ''}${z.rs > 1 ? ` rowspan="${z.rs}"` : ''}${lagi(z)}><span>${e(z.t).replace(/\//g, '/<wbr>')}</span></th>`).join('')}</tr>`).join('');
  const KEPALA = kepalaJadual(B.KEPALA, [2, 3, 4]);
  /* Enam lajur bernama "TARIKH": pembaca skrin diberitahu tarikh gejala yang mana */
  const KEPALA2 = kepalaJadual(B.KEPALA2, [2, 3], z => {
    const l = B.LAJUR2[z.c - 65], mula = R.GEJALA.find(([q]) => q + 'Mula' === l);
    return (z.r === 3 && B.TEGAK.includes(l) ? ' class="tegak"' : '') + (mula ? ` aria-label="Tarikh ${mula[1].toLowerCase()}"` : '');
  });
  function borangPenuh(k, rumah) {
    const s = B.senarai(rumah, hari()), J = B.jumlah(s), kaki = B.kaki(rumah), belum = B.susun(rumah).filter(x => R.kurang(x, hari()).length);
    const lebih = s.length - 10;                                         // borang asal ada 10 baris sebelum JUMLAH
    const sel = (b, l) => l === 'no' ? `<button type="button" class="teks" id="j-${e(b.id)}" data-a="rumah" data-id="${e(b.id)}" aria-label="Buka ${e(alamat(b))}">${e(b.no)}</button>` : l === 'ketua' ? e(b[l]).replace(' / ', '<br>') : e(b[l]);
    return `<div class="bawah kiri2">${butang('excel', 'Muat turun Excel', 'btn utama')}${s.length ? butang('salin-jadual', 'Salin baris') : ''}</div>
      ${s.length ? `<section class="jumlah telefon"><h2>Jumlah borang</h2>${panelJumlah(rumah)}</section>` : ''}
      <p class="muted">Lajur dan urutan sama seperti borang asal.${s.length ? ` Baris yang disalin ditampal di sel A5 Google Sheet${lebih > 0 ? `, selepas anda menyisip ${lebih} baris di situ, kerana borang asal ada 10 baris sahaja` : ''}.` : ''}</p>
      ${belum.length ? `<details class="lain"><summary>${belum.length} rumah belum lengkap diisi</summary><ul class="garisan">${belum.map(x => `<li><button type="button" class="teks" data-a="rumah" data-id="${e(x.id)}">${e(alamat(x))}</button><small>${e(besar(R.kurang(x, hari()).join(', ')))}</small></li>`).join('')}</ul></details>` : ''}
      <div class="skrol" tabindex="0" role="region" aria-label="Borang ACD, boleh ditatal ke sisi"><table class="borang"><caption>Borang ACD Measles ${e(k.pkd)}</caption><thead>${KEPALA}</thead>
        <tbody>${s.map(b => `<tr>${B.LAJUR.map(l => `<td class="l-${l}">${sel(b, l)}</td>`).join('')}</tr>`).join('') || '<tr><td colspan="16">Belum ada rumah direkod.</td></tr>'}</tbody>
        <tfoot><tr><th scope="row" colspan="4">Jumlah</th>${B.NOMBOR.map(l => `<td>${J[l]}</td>`).join('')}<td></td></tr></tfoot></table></div>
      <dl class="pasang"><div><dt>Nama pegawai pemeriksa</dt><dd>${e(kaki.pegawai) || 'Belum diisi'}</dd></div><div><dt>Tempat bertugas</dt><dd>${e(kaki.tempat) || 'Belum diisi'}</dd></div><div><dt>Tarikh / masa</dt><dd class="angka">${kaki.masa || 'Belum ada'}</dd></div></dl>`;
  }

  /* ================= LAMPIRAN 2 DAN 3 ================= */
  function lampiran(k, rumah) {
    const L = B.linelist(rumah, k, hari()), s = B.lampiran2(rumah, k, hari());
    const sel = (b, l) => l === 'nama' ? `<button type="button" class="teks" id="l2-${b.bil}" data-a="rumah" data-id="${e(b.x.id)}" data-ke="${b.ke}" aria-label="Buka kad ${e(b.nama)}">${e(b.nama)}</button>` : e(b[l]);
    return `<div class="bawah kiri2">${butang('excel', 'Muat turun Excel', 'btn utama')}</div>
      <section class="jarak"><h2>Lampiran 2: senarai bergejala</h2><p class="muted">Terisi sendiri daripada borang rumah. Lajur dan urutan sama seperti borang bercetak.</p>
        <div class="skrol" tabindex="0" role="region" aria-label="Lampiran 2, boleh ditatal ke sisi"><table class="borang dua2"><caption class="sr">Lampiran 2, ${e(k.no)}</caption><thead>${KEPALA2}</thead>
          <tbody>${s.map(b => `<tr>${B.LAJUR2.map(l => `<td class="l-${l}">${sel(b, l)}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${B.LAJUR2.length}">Belum ada orang bergejala.</td></tr>`}</tbody></table></div></section>
      <section class="jarak"><h2>Lampiran 3: perintah pengambilan sampel</h2><p class="muted">Satu surat bagi setiap orang yang arahan sampelnya Ya.</p>
        ${L.length ? `<ul class="garisan surat">${L.map(o => `<li><div><b>${e(o.nama)}${o.umur ? ', ' + e(o.umur) : ''}</b><small${o.g.sampel ? '' : ' class="awas"'}>${teksArahan(o.g)}</small></div>${butangSurat(o, 'btn kecil')
          || `<button type="button" class="btn kecil" data-a="rumah" data-id="${e(o.x.id)}" data-ke="${o.ke}">Buka kad<span class="sr"> ${e(o.nama)}</span></button>`}</li>`).join('')}</ul>` : '<p class="kosong">Belum ada orang bergejala.</p>'}</section>`;
  }
  const medanSurat = k => `<div class="dua">${input('surat.pegawai', 'Pegawai yang menandatangani', k.surat.pegawai, undefined, 'Mesti pegawai diberi kuasa di bawah Akta 342. Boleh dibiarkan kosong dan ditulis tangan.')}${
    input('surat.tel', 'No. telefon pejabat', k.surat.tel)}${input('surat.cprc', 'No. tel CPRC', k.surat.cprc, undefined, 'Nama dan nombor.')}${input('surat.epid', 'Pegawai epid CDC', k.surat.epid, undefined, 'Nama dan nombor.')}</div>`;
  const orangSurat = () => { const l = S.laci, x = K().draf[l.kunci] || K().rumah[l.kunci]; return x && B.linelist([x], K(), hari()).find(z => z.o.id === l.orang && z.g.sampel === 'YA'); };
  function pratonton() {
    const s = Surat.surat(orangSurat(), K());
    const tulis = r => r.map(z => typeof z === 'string' ? e(z) : 'isi' in z ? z.isi ? `<u>${e(z.isi)}</u>` : '<span class="ruang"><span class="sr">belum diisi</span></span>' : `<b>${e(z.t)}</b>`).join('');
    return `<article class="kertas"><p class="tanda">${e(s.label)}</p><p class="kanan"><b>LAMPIRAN 3</b></p><h3>${s.tajuk.map(e).join('<br>')}</h3>
      <div class="petak">${s.kotak.map(b => `<p${b.no ? ' class="ke-dalam"' : ''}>${b.no} ${tulis(b.r)}</p>`).join('')}</div>
      <p>KEPADA:<br>${s.kepada.map(isi => tulis([{ isi }])).join('<br>')}<br><i>(Alamat &amp; Pemunya premis)</i></p>
      ${s.perenggan.map(b => `<p>${b.no} ${tulis(b.r)}</p>`).join('')}${s.penutup.map(t => `<p>${e(t)}</p>`).join('')}
      <p><span class="ruang"></span><br><i>${e(s.tandatangan)}</i></p><p>${tulis(s.tel)}</p><p><b>${e(s.terima[0])}</b><br><span class="ruang"></span><br><i>${e(s.terima[1])}</i></p></article>`;
  }
  const notaAksara = () => Pdf.bolehTulis(Surat.teksIsian(orangSurat(), K())) ? '' : 'Ada aksara bukan Rumi. Dalam PDF ia menjadi tanda soal.';
  const badanSurat = k => `<div class="hasil GEJALA"><b>Belum boleh dikeluarkan</b><span>Perenggan 3 memetik seksyen 23 untuk hukuman, sedangkan hukuman am dalam Akta 342 ialah seksyen 24. Perkataan borang asal dikekalkan sehingga penasihat undang-undang mengesahkannya.</span></div>
      <section><h3>Sama untuk semua surat kes ini</h3>${input('klinik', 'Klinik untuk sampel', k.klinik)}${medanSurat(k)}</section>
      <section><h3>Pratonton</h3><p class="awas" data-o="aksara">${notaAksara()}</p><div data-o="surat">${pratonton()}</div>
        <p class="muted">Baris PESAKIT ialah tambahan e-ACD, kerana borang asal tidak menyebut siapa yang perlu diambil sampel. Tandatangan, cop dan penerimaan notis masih dibuat pada kertas.</p></section>`;

  /* ================= LIVE DASHBOARD (telefon & komputer) ================= */
  const peratus = (a, b) => b > 0 ? Math.round((a / b) * 100) : 0;
  const lebarPeratus = (a, b) => b > 0 ? Math.max(a > 0 ? 2 : 0, +((a / b) * 100).toFixed(1)) : 0;

  function dashboard(k) {
    const kesOperasi = S.kes.filter(z => !z.contoh);
    const senaraiSkop = kesOperasi.length ? kesOperasi : S.kes;
    const bolehSemua = senaraiSkop.length > 1;
    const semuaMode = bolehSemua && S.ui.skopDash === 'semua';
    const kesSasaran = semuaMode ? senaraiSkop : [k];

    const ps = semuaMode ? [] : pasukanSemua(k);
    const rumah = kesSasaran.flatMap(z => semuaMode ? Object.values(z.rumah).filter(x => x.status) : direkod(z).filter(x => x.status));
    const kawasanSemua = kesSasaran.flatMap(z => (semuaMode ? z.kawasan : kawasan(z)).map(w => ({ k: z, w })));
    const penuhJulat = kawasanSemua.length > 0 && kawasanSemua.every(({ w }) => berjulat(w));
    const sasaranRumah = penuhJulat ? kawasanSemua.reduce((n, { k: z, w }) => n + nomborJalan(z, w).length, 0) : 0;

    const senaraiBaris = B.senarai(rumah, hari());
    const J = B.jumlah(senaraiBaris);
    const jumLawat = J.berjaya + J.berkunci + J.kosong;
    const bilBerkunci = rumah.filter(x => x.status === 'BERKUNCI').length;
    const bilEnggan = rumah.filter(x => x.status === 'ENGGAN').length;
    const bilBelum = penuhJulat ? Math.max(0, sasaranRumah - jumLawat) : 0;
    const penyebutBar = penuhJulat ? Math.max(sasaranRumah, jumLawat) : jumLawat;

    const linelistSemua = kesSasaran.flatMap(z => B.linelist(
      (semuaMode ? Object.values(z.rumah) : direkod(z)).filter(x => x.status), z, hari()
    ));
    const bilDefinisi = linelistSemua.filter(o => o.definisi === 'YA').length;
    const bilSampelYa = linelistSemua.filter(o => o.g.sampel === 'YA').length;
    const jumPerluMMR = bilMMR(rumah);
    const due1 = rumah.filter(x => x.status === 'BERJAYA').flatMap(x => x.anak).filter(a => R.statusMMR(a, hari()) === 'DUE1').length;
    const belumPastiMMR = Math.max(0, J.kanak - due1 - Object.keys(R.STATUS_MMR).reduce((n, z) => n + J[z], 0));

    /* Aktiviti petugas di lapangan daripada sejarah lawatan */
    const petaPetugas = new Map();
    const lawatanTerkini = [];
    const kiniMs = Date.now();
    for (const z of kesSasaran) {
      const rKes = semuaMode ? Object.values(z.rumah) : direkod(z);
      for (const x of rKes) {
        if (!x.status) continue;
        const akhir = x.sejarah?.at(-1);
        const namaP = akhir?.nama ? akhir.nama + (akhir.jawatan ? ' (' + akhir.jawatan + ')' : '') : (akhir?.jawatan || 'Petugas belum dinamakan');
        const masaAkhir = akhir?.masa || '';
        const sedia = petaPetugas.get(namaP) || { nama: namaP, rumah: 0, berjaya: 0, sakit: 0, akhir: '' };
        sedia.rumah++;
        if (x.status === 'BERJAYA') sedia.berjaya++;
        sedia.sakit += R.bergejala(x).length;
        if (masaAkhir > sedia.akhir) sedia.akhir = masaAkhir;
        petaPetugas.set(namaP, sedia);
        lawatanTerkini.push({ k: z, x, akhir: masaAkhir, pegawai: namaP });
      }
    }
    const senaraiPetugas = [...petaPetugas.values()].sort((a, b) => b.rumah - a.rumah || (b.akhir > a.akhir ? 1 : -1));
    lawatanTerkini.sort((a, b) => (b.akhir > a.akhir ? 1 : b.akhir < a.akhir ? -1 : 0));

    const awanAktif = !!(tetapanAwan.url && tetapanAwan.kod && !tetapanAwan.ralat);
    const labelLive = awanAktif
      ? `<span class="pil-live"><span class="denyut" aria-hidden="true"></span>LIVE AWAN${tetapanAwan.akhir ? ' • ' + waktu(new Date(tetapanAwan.akhir)) : ''}</span>`
      : `<span class="pil-live luar">SIMPANAN PERANTI</span>`;

    const barSegmen = (bil, jum, kelas, label) => bil > 0 ? `<span class="${kelas}" style="width:${lebarPeratus(bil, jum)}%" title="${e(label)}: ${bil}"></span>` : '';

    /* Pecahan jalan / lorong / blok */
    const barisJalan = kawasanSemua.map(({ k: z, w }) => {
      const nombor = nomborJalan(z, w);
      const rJalan = Object.values(z.rumah).filter(x => x.jalan === w.jalan && x.status);
      const bJ = rJalan.filter(x => x.status === 'BERJAYA').length;
      const kJ = rJalan.filter(x => x.status === 'BERKUNCI' || x.status === 'ENGGAN').length;
      const oJ = rJalan.filter(x => x.status === 'KOSONG').length;
      const belumJ = berjulat(w) ? Math.max(0, nombor.length - rJalan.length) : 0;
      const jumJ = berjulat(w) ? Math.max(nombor.length, rJalan.length) : rJalan.length;
      const orangJ = rJalan.filter(x => x.status === 'BERJAYA').reduce((n, x) => n + (R.bilDewasa(x) || 0) + x.anak.filter(a => R.kanak(a, hari())).length, 0);
      const sakitJ = bilSakit(rJalan), mmrJ = bilMMR(rJalan);
      return `<li>
        <div class="jalan-atas">
          <b>${e(semuaMode ? z.lokaliti + ' — ' + w.jalan : w.jalan)} <span class="muted" style="font-weight:400">(Pasukan ${w.pasukan})</span></b>
          <span class="angka"><b>${rJalan.length}${berjulat(w) ? '/' + nombor.length : ''}</b> rumah</span>
        </div>
        ${jumJ ? `<div class="bar-tindan kecil" aria-hidden="true">${barSegmen(bJ, jumJ, 'seg-berjaya', 'Berjaya')}${barSegmen(kJ, jumJ, 'seg-berkunci', 'Berkunci/Enggan')}${barSegmen(oJ, jumJ, 'seg-kosong', 'Kosong')}${barSegmen(belumJ, jumJ, 'seg-belum', 'Belum')}</div>` : ''}
        <div class="bawah kiri2 muted" style="font-size:13.5px">
          <span>Berjaya: <b class="angka">${bJ}</b> • Berkunci/Enggan: <b class="angka">${kJ}</b> • Disaring: <b class="angka">${orangJ}</b></span>
          ${sakitJ ? `<span class="lencana awas-pil">${sakitJ} bergejala</span>` : ''}${mmrJ ? `<span class="lencana mmr-pil">${mmrJ} perlu MMR</span>` : ''}
        </div>
      </li>`;
    }).join('');

    /* Bar imunisasi MMR kanak-kanak */
    const barisMMR = [
      ['Lengkap (2 dos)', J.LENGKAP, ''],
      ['Due dos ke-1 / ke-2', J.DUE2 + due1, 'kuning'],
      ['Cicir (>30 hari)', J.CICIR, 'merah'],
      ['Enggan vaksin', J.ENGGAN, 'merah'],
      ['Belum layak (<9 bln)', J.BELUM_LAYAK, ''],
      ['Belum pasti', belumPastiMMR, 'kuning']
    ].filter(([, bil], idx) => idx === 0 || bil > 0).map(([tajuk, bil, warna]) => `<div class="baris-bar">
      <div class="baris-bar-atas"><span>${tajuk}</span><b class="angka">${bil} (${peratus(bil, J.kanak)}%)</b></div>
      <div class="trek-bar" aria-hidden="true"><div class="isi-bar ${warna}" style="width:${lebarPeratus(bil, J.kanak)}%"></div></div>
    </div>`).join('');

    return `<div class="dash">
      <div class="dash-atas">
        <div class="dash-kiri">
          ${labelLive}
          ${bolehSemua ? `<div class="tukar" role="group" aria-label="Skop dashboard">
            <button type="button" id="skop-kes" data-a="skop-dash" data-k="kes" aria-pressed="${!semuaMode}">Lokaliti ini</button>
            <button type="button" id="skop-semua" data-a="skop-dash" data-k="semua" aria-pressed="${semuaMode}">Semua sesi (${senaraiSkop.length})</button>
          </div>` : ''}
          ${ps.length > 1 ? `<label class="medan"><span class="sr">Pasukan</span><select id="pasukan-dash" data-pasukan><option value="">Semua pasukan</option>${ps.map(n => `<option value="${n}"${n === pasukanPilih(k) ? ' selected' : ''}>Pasukan ${n}</option>`).join('')}</select></label>` : ''}
        </div>
        <div class="bawah kiri2">
          ${butang('segar-dash', 'Segar semula', 'btn kecil')}
          <a class="btn utama kecil" href="#borang">Isi Borang ACD</a>
        </div>
      </div>

      <section class="grid-kpi" aria-label="Petunjuk utama sesi ACD">
        <article class="kad-kpi">
          <span class="kpi-label">RUMAH DILAWATI</span>
          <b class="kpi-angka angka">${jumLawat}${penuhJulat ? '/' + sasaranRumah : ''}</b>
          <span class="kpi-sub">${penuhJulat ? peratus(jumLawat, sasaranRumah) + '% daripada sasaran rumah' : kawasanSemua.length + ' jalan / blok aktif'}</span>
        </article>
        <article class="kad-kpi hijau">
          <span class="kpi-label">BERJAYA DIMASUKI</span>
          <b class="kpi-angka angka">${J.berjaya}</b>
          <span class="kpi-sub">Kadar masuk: <b>${peratus(J.berjaya, jumLawat)}%</b></span>
        </article>
        <article class="kad-kpi">
          <span class="kpi-label">PENDUDUK DISARING</span>
          <b class="kpi-angka angka">${J.dewasa + J.kanak}</b>
          <span class="kpi-sub">Dewasa: ${J.dewasa} • Kanak-kanak: ${J.kanak}</span>
        </article>
        <article class="kad-kpi${J.gejala ? ' merah' : ''}">
          <span class="kpi-label">INDIVIDU BERGEJALA</span>
          <b class="kpi-angka angka">${J.gejala}</b>
          <span class="kpi-sub">Kes definisi: ${bilDefinisi} • Sampel Ya: ${bilSampelYa}</span>
          ${!semuaMode && J.gejala ? butang('dash-tapis', 'Lihat linelist', 'teks', 'data-k="GEJALA"') : ''}
        </article>
        <article class="kad-kpi${jumPerluMMR ? ' kuning' : ''}">
          <span class="kpi-label">KANAK-KANAK PERLU MMR</span>
          <b class="kpi-angka angka">${jumPerluMMR}</b>
          <span class="kpi-sub">Lengkap 2 dos: ${J.LENGKAP}/${J.kanak} (${peratus(J.LENGKAP, J.kanak)}%)</span>
          ${!semuaMode && jumPerluMMR ? butang('dash-tapis', 'Senarai perlu MMR', 'teks', 'data-k="MMR"') : ''}
        </article>
        <article class="kad-kpi${J.berkunci ? ' kuning' : ''}">
          <span class="kpi-label">ULANGAN / KOSONG</span>
          <b class="kpi-angka angka">${J.berkunci}</b>
          <span class="kpi-sub">Berkunci: ${bilBerkunci} • Enggan: ${bilEnggan} • Kosong: ${J.kosong}</span>
          ${!semuaMode && bilBerkunci ? butang('dash-tapis', 'Rumah berkunci', 'teks', 'data-k="BERKUNCI"') : ''}
        </article>
      </section>

      <div class="grid-dash dua-panel">
        <section class="panel-dash">
          <h2>Liputan status premis</h2>
          ${penyebutBar ? `<div class="bar-tindan" role="img" aria-label="Pecahan status lawatan premis">
            ${barSegmen(J.berjaya, penyebutBar, 'seg-berjaya', 'Berjaya dimasuki')}
            ${barSegmen(bilBerkunci, penyebutBar, 'seg-berkunci', 'Berkunci')}
            ${barSegmen(bilEnggan, penyebutBar, 'seg-enggan', 'Enggan')}
            ${barSegmen(J.kosong, penyebutBar, 'seg-kosong', 'Kosong')}
            ${barSegmen(bilBelum, penyebutBar, 'seg-belum', 'Belum dilawati')}
          </div>` : '<p class="muted">Belum ada rumah direkodkan dalam sesi ini.</p>'}
          <div class="petunjuk-bar">
            <span><i class="titik-bar seg-berjaya"></i>Berjaya <b class="angka">${J.berjaya}</b> (${peratus(J.berjaya, jumLawat)}%)</span>
            <span><i class="titik-bar seg-berkunci"></i>Berkunci <b class="angka">${bilBerkunci}</b></span>
            <span><i class="titik-bar seg-enggan"></i>Enggan <b class="angka">${bilEnggan}</b></span>
            <span><i class="titik-bar seg-kosong"></i>Kosong <b class="angka">${J.kosong}</b></span>
            ${penuhJulat ? `<span><i class="titik-bar seg-belum"></i>Belum <b class="angka">${bilBelum}</b></span>` : ''}
          </div>
        </section>

        <section class="panel-dash">
          <h2>Status MMR kanak-kanak (${J.kanak} disaring)</h2>
          ${J.kanak ? `<div class="senarai-bar">${barisMMR}</div>` : '<p class="muted">Belum ada kanak-kanak umur 7 tahun ke bawah direkodkan.</p>'}
        </section>
      </div>

      <div class="grid-dash dua-panel">
        <section class="panel-dash">
          <h2>Kemajuan jalan / lorong / blok</h2>
          ${kawasanSemua.length ? `<ul class="senarai-jalan">${barisJalan}</ul>` : '<p class="muted">Belum ada jalan atau blok dibahagikan.</p>'}
        </section>

        <section class="panel-dash">
          <h2>Petugas aktif di lapangan (${senaraiPetugas.length})</h2>
          ${senaraiPetugas.length ? `<ul class="senarai-petugas">${senaraiPetugas.map(p => {
            const baru = p.akhir && (kiniMs - new Date(p.akhir).getTime() < 30 * 60000);
            return `<li>
              <div class="petugas-atas">
                <b>${e(p.nama)} ${baru ? '<span class="lencana aktif">Aktif</span>' : ''}</b>
                <span class="angka"><b>${p.rumah}</b> rumah</span>
              </div>
              <div class="muted" style="font-size:13.5px">Berjaya masuk: <b class="angka">${p.berjaya}</b>${p.sakit ? ` • Bergejala dikesan: <b class="awas angka">${p.sakit}</b>` : ''}${p.akhir ? ' • Terakhir: ' + masa(p.akhir) : ''}</div>
            </li>`;
          }).join('')}</ul>` : '<p class="muted">Belum ada penghantaran petugas direkodkan.</p>'}
        </section>
      </div>

      <section class="panel-dash">
        <h2>Suapan langsung lawatan terkini</h2>
        ${lawatanTerkini.length ? `<ul class="suapan">${lawatanTerkini.slice(0, 8).map(({ k: z, x, akhir, pegawai }) => {
          const penghuni = x.status === 'BERJAYA' ? ((R.bilDewasa(x) || 0) + x.anak.filter(a => R.kanak(a, hari())).length) + ' penghuni' : '';
          const statusTeks = STATUS_ACD.find(s => s[0] === x.status)?.[1] || x.status;
          return `<li><button type="button" class="suapan-btn" data-a="buka-rumah-dash" data-kes="${e(z.id)}" data-id="${e(x.id)}">
            ${ikonRumah(z, x.id, 'ikon')}
            <span>
              <b>${e(besar(namaKecil(x.no)))}, ${e(x.jalan)}${semuaMode ? ' (' + e(z.lokaliti) + ')' : ''}</b>
              <small>${e(statusTeks)}${penghuni ? ' • ' + penghuni : ''}${R.bergejala(x).length ? ' • ' + R.bergejala(x).length + ' bergejala' : ''} — ${e(pegawai)}${akhir ? ', ' + masa(akhir) : ''}</small>
            </span>
          </button></li>`;
        }).join('')}</ul>` : '<p class="muted">Lawatan rumah akan muncul secara langsung di sini sebaik petugas menekan Simpan.</p>'}
      </section>
    </div>`;
  }

  /* ================= KES DEFINISI ================= */
  function ayatDefinisi(k) {
    const t = R.julatDefinisi(k);
    return `Mereka yang tinggal di lokaliti kes, ${k.lokaliti}, yang bergejala demam dan ruam makulopapular, serta batuk atau selesema atau konjunktivitis, bermula dari ${t ? tarikh(t[0], true) : '(tarikh mula)'} sehingga ${t ? tarikh(t[1], true) : '(tarikh akhir)'}.`;
  }
  function notaJulat(k) {
    const { dari, hingga } = k.definisi;
    if (R.sah(dari) && R.sah(hingga)) return dari <= hingga ? 'Julat ini anda pilih sendiri.' : 'Tarikh akhir lebih awal daripada tarikh mula, jadi cadangan aplikasi masih dipakai.';
    return k.ruam ? `Cadangan aplikasi: ${R.PERATURAN.definisiSebelum} hari sebelum hingga ${R.PERATURAN.definisiSelepas} hari selepas ruam kes. Fail asal tidak memberi formula, jadi tukar jika pejabat anda guna julat lain.` : 'Pilih kedua-dua tarikh, atau isi tarikh mula ruam dalam "Kemas kini kes".';
  }
  function definisi(k) {
    const t = R.julatDefinisi(k) || ['', ''];
    return `<div class="muka belah"><section><h2>Kes definisi ACD</h2><p class="besar" id="ayat">${e(ayatDefinisi(k))}</p>${butang('salin-definisi', 'Salin untuk pasukan', 'btn utama')}
        <div class="dua">${[['dari', 'Gejala bermula dari', t[0]], ['hingga', 'Sehingga', t[1]]].map(([m, l, v]) => `<div class="medan"><label class="lbl" for="d-${m}">${l}</label><input type="date" id="d-${m}" data-def="${m}" value="${v}"></div>`).join('')}</div>
        <p class="muted" id="nota-julat">${notaJulat(k)}</p></section>
      <section><h2>Definisi klinikal</h2><p>Sesiapa sahaja, kanak-kanak atau dewasa, yang ada:</p><ul class="garisan"><li>Demam, <b>dan</b></li><li>Ruam makulopapular (bukan vesikular), <b>dan</b></li><li>Batuk <b>atau</b> selesema (coryza) <b>atau</b> mata merah (konjunktivitis)</li></ul>
        <h2 class="jarak">Klasifikasi</h2><dl class="pasang satu"><div><dt>Suspected</dt><dd>Any person diagnosed as measles by a clinician.</dd></div><div><dt>Confirmed</dt><dd>A case that is laboratory confirmed or that meets the clinical case definition and is epidemiologically linked to a laboratory-confirmed case.</dd></div></dl>
        <h2 class="jarak">Kriteria makmal</h2><p>Antibodi IgM measles, <b>atau</b> virus measles dikesan melalui kultur, <b>atau</b> melalui kaedah molekul.</p></section></div>`;
  }

  /* ================= LACI: borang di tepi (komputer) atau skrin penuh (telefon) ================= */
  const rekodAsal = kunci => { const { jalan, no } = pecah(kunci); return K().rumah[kunci] || P.rumahBaru(jalan, no); };
  const lihat = () => S.laci.jenis === 'rumah' ? K().draf[S.laci.kunci] || klon(rekodAsal(S.laci.kunci)) : S.laci.jenis === 'surat' ? K() : S.laci.nilai;
  /* Draf rumah hanya wujud selepas sesuatu diubah */
  function draf() {
    if (S.laci.jenis === 'rumah') return K().draf[S.laci.kunci] ||= klon(rekodAsal(S.laci.kunci));
    if (S.laci.jenis === 'surat') return K();
    S.laci.ubah = true;
    return S.laci.nilai;
  }

  /* ---------- Borang rumah ---------- */
  const butangPindah = (dari, i, ke) => `<button type="button" class="btn kecil" id="pindah-${dari}-${i}" data-a="pindah" data-k="${dari}" data-i="${i}">Pindah ke bahagian ${ke}</button>`;
  const notaUmur = (o, i) => R.bukanDewasa(o) ? `Umur 7 tahun ke bawah masuk bahagian kanak-kanak. ${butangPindah('orang', i, 'kanak-kanak')}` : '';
  function notaMMR(a, i) {
    if (a.lahir && !R.tarikhLahirElok(a, hari())) return '<span class="awas">Semak tarikh lahir: tarikh ini belum berlaku.</span>';
    if (!R.kanak(a, hari())) return `Umur ${umur(a)}, jadi masuk bahagian dewasa dan umur 8 tahun ke atas. ${butangPindah('anak', i, 'dewasa')}`;
    const c = R.kiraMMR(a, hari()), u = umur(a) ? 'Umur ' + umur(a) + '. ' : '', bila = c?.layak ? tarikh(c.layak, true) : '';
    if (!c) return u + (a.status ? 'Status ini anda pilih sendiri.' : a.dos === 'x' ? 'Dos tidak pasti. Semak rekod, atau pilih status sendiri.' : 'Isi tarikh lahir dan dos, dan status akan dipilih.');
    const lepas = c.akhir ? ` Selepas ${tarikh(c.akhir, true)} dikira Cicir.` : '';
    const sebab = { LENGKAP: 'Dua dos sudah diterima.', BELUM_LAYAK: `Dos 1 pada ${bila}, umur ${R.PERATURAN.dos1Bulan} bulan.`,
      DUE1: `Dos 1 sepatutnya pada ${bila}. Borang tiada lajur untuk ini, jadi ia ditulis dalam Catatan.${lepas}`,
      DUE2: hari() < c.layak ? `Dos 2 pada ${bila}, umur ${R.PERATURAN.dos2Bulan} bulan.` : `Dos 2 sepatutnya pada ${bila}.${lepas}`,
      CICIR: `Dos ${c.ke} sepatutnya pada ${bila}, sudah lebih ${R.PERATURAN.tangguhHari} hari.` }[c.kod];
    return u + sebab + (a.status && a.status !== c.kod ? ` Anda pilih ${R.STATUS_MMR[a.status]}; kiraan aplikasi ialah ${R.NAMA_STATUS[c.kod]}.` : '');
  }
  function notaMyKid(a) {
    const m = R.bacaMyKid(a.mykid, hari());
    if (m.kosong) return 'Tarikh lahir diisi sendiri daripada MyKid.';
    if (!m.sah) return m.sebab === 'MyKid mesti 12 digit' ? 'MyKid ada 12 digit.' : m.sebab + '.';
    return m.lahir === a.lahir ? 'Lahir ' + tarikh(m.lahir, true) + '.' : 'Tidak sepadan: MyKid menunjukkan ' + tarikh(m.lahir, true) + '.';
  }
  function hasilGejala(g) {
    const k = K(), t = R.julatDefinisi(k), klinik = e(k.klinik.trim()) || 'klinik';
    const buat = [g.sampel !== 'YA' && 'beri arahan pengambilan sampel', !g.rujuk && 'rujuk ke ' + klinik].filter(Boolean).join(' dan ');
    const langkah = buat ? besar(buat) + '.' : 'Arahan sampel dan rujukan sudah direkod.';
    const [kelas, tajuk, teks] = {
      YA: ['GEJALA', 'Memenuhi kes definisi', langkah],
      TIADA_TARIKH: ['GEJALA', 'Gejala memenuhi kes definisi', 'Isi tarikh mula ruam. ' + langkah],
      LUAR_JULAT: ['', 'Tarikh ruam di luar julat kes definisi', t && `Julat kes ini ${tarikh(t[0], true)} hingga ${tarikh(t[1], true)}. Semak tarikh. Rujuk juga jika anda mengesyaki measles.`],
      BELUM: ['', 'Belum memenuhi kes definisi', `Perlu demam, ruam makulopapular dan salah satu daripada batuk, selesema atau mata merah.${g.vesikel && !g.ruam ? ' Ruam makulovesikular tidak dikira.' : ''} Rujuk juga jika anda mengesyaki measles.`]
    }[R.semakDefinisi(g, t)];
    return `<div class="hasil ${kelas}"><b>${tajuk}</b><span>${teks}</span></div>`;
  }
  /* Satu baris satu gejala, seperti Lampiran 2: tanda di kiri, tarikh mula di kanan sebaik ditanda */
  function medanGejala(o, m) {
    const g = o.gejala, G2 = m + '.gejala.', had = `type="date" max="${hari()}"`;
    return `<fieldset class="seg gejala"><legend>Gejala dan tarikh mula</legend><small class="muted">Makulopapular: ruam merah tanpa lepuh. Makulovesikular: ada lepuh berair.</small>${R.GEJALA.map(([k, t]) =>
        `<div><label><input type="checkbox" id="${idM(G2 + k)}" data-m="${G2 + k}"${g[k] ? ' checked' : ''}><span>${t}</span></label>${g[k] ? `<input id="${idM(G2 + k)}Mula" data-m="${G2 + k}Mula" value="${e(g[k + 'Mula'])}" ${had} aria-label="Tarikh mula ${t.toLowerCase()}">` : ''}</div>`).join('')}</fieldset>
      ${R.adaGejala(g) ? `${input(G2 + 'suhu', 'Suhu (°C), jika diukur', g.suhu, 'type="text" inputmode="decimal" autocomplete="off" maxlength="4" class="pendek"')}
      <div data-o="gejala-${m}">${hasilGejala(g)}</div>
      ${pilih(G2 + 'sampel', 'Arahan pengambilan sampel', g.sampel, [['YA', 'Ya'], ['TIDAK', 'Tidak']])}
      ${g.sampel === 'YA' ? `<div class="rapat"><div class="dua sebaris">${input(G2 + 'sampelTarikh', 'Tarikh arahan', g.sampelTarikh, had)}${input(G2 + 'sampelMasa', 'Masa', g.sampelMasa, 'type="time"')}</div>
        <p class="jejak" data-o="sampel-${m}">${hadirSebelum(g)}</p><button type="button" class="btn" id="surat-${m.replace('.', '-')}" data-a="surat" data-orang="${e(o.id)}" data-ke="${m.replace('.', '-')}">Buka Lampiran 3</button></div>` : ''}
      ${pilih(G2 + 'rujuk', 'Rujukan', g.rujuk, PILIH_RUJUK, 88)}` : ''}`;
  }
  /* Tarikh vaksinasi hanya diminta oleh Lampiran 2, iaitu untuk orang bergejala */
  const medanVaksin = (d, o, m) => d.adaGejala && R.adaGejala(o.gejala) && o.dos > 0 ? input(m + '.vaksin', 'Tarikh dos MMR terakhir', o.vaksin, `type="date" max="${hari()}"`) : '';
  const kepalaKad = (jenis, tajuk, i) => `<header><h4>${tajuk} ${i + 1}</h4><button type="button" class="teks" id="buang-${jenis}-${i}" data-a="buang" data-k="${jenis}" data-i="${i}">Buang</button></header>`;
  const kadAnak = d => (a, i) => `<article class="orang" id="k-anak-${i}">${kepalaKad('anak', 'Kanak-kanak', i)}
      ${input(`anak.${i}.nama`, 'Nama', a.nama)}${d.adaGejala ? medanGejala(a, 'anak.' + i) : ''}
      <div class="dua">${input(`anak.${i}.mykid`, 'MyKid', a.mykid, 'type="text" inputmode="numeric" autocomplete="off" maxlength="14"', `<span data-o="mykid-${i}">${notaMyKid(a)}</span>`)}${input(`anak.${i}.lahir`, 'Tarikh lahir', a.lahir, `type="date" max="${hari()}"`)}</div>
      ${pilih(`anak.${i}.dos`, 'Dos MMR yang sudah diterima', a.dos, PILIH_DOS, 62)}${medanVaksin(d, a, 'anak.' + i)}
      ${pilih(`anak.${i}.sumber`, 'Dari mana maklumat dos?', a.sumber, PILIH_SUMBER.slice(0, 3), 84)}
      <div class="rapat">${pilih(`anak.${i}.status`, 'Status MMR', R.statusMMR(a, hari()), Object.entries(R.STATUS_MMR), 96)}<p class="jejak" data-o="mmr-${i}">${notaMMR(a, i)}</p></div></article>`;
  const kadDewasa = d => (o, i) => `<article class="orang" id="k-orang-${i}">${kepalaKad('orang', 'Dewasa', i)}
      <div class="nama-umur">${input(`orang.${i}.nama`, 'Nama', o.nama)}${input(`orang.${i}.umur`, 'Umur (tahun)', o.umur, 'type="text" inputmode="numeric" autocomplete="off" maxlength="3"')}</div>
      <p class="jejak" data-o="umur-${i}">${notaUmur(o, i)}</p>
      ${d.adaGejala ? medanGejala(o, 'orang.' + i) : ''}
      <div class="rapat">${pilih(`orang.${i}.dos`, 'Dos MMR atau measles yang pernah diterima', o.dos, PILIH_DOS, 62)}${o.dos === 0 || o.dos === 'x' ? '<p class="jejak">Rekod sahaja. Dos dewasa ditulis dalam Catatan.</p>' : ''}</div>${medanVaksin(d, o, 'orang.' + i)}
      ${pilih(`orang.${i}.sumber`, 'Dari mana maklumat dos?', o.sumber, PILIH_SUMBER, 110)}</article>`;

  function badanRumah(d) {
    const k = K(), sediaAda = k.rumah[S.laci.kunci], ubahAlamat = S.laci.alamat || !pecah(S.laci.kunci).no, berjaya = d.status === 'BERJAYA';
    const tambah = (jenis, teks, id = '') => `<button type="button" class="btn" id="tambah-${jenis}${id}" data-a="tambah" data-k="${jenis}">${teks}</button>`;
    return `${ubahAlamat ? `<section class="nama-umur">${input('jalan', 'Jalan / lorong / blok', d.jalan, 'type="text" autocomplete="off" list="senarai-jalan"')}${input('no', 'No. rumah', d.no)}<datalist id="senarai-jalan">${k.kawasan.map(w => `<option value="${e(w.jalan)}">`).join('')}</datalist></section>` : ''}
      ${pilih('status', 'Status ACD', d.status, STATUS_ACD.map(([z, t, i]) => [z, ikon(i) + t]), 130, '', 'hasil-lawatan')}
      ${!berjaya && d.status && (d.anak.length || d.orang.length) ? '<p class="hasil">Maklumat penghuni dari lawatan lalu disimpan, tetapi tidak dikira selagi status bukan Berjaya dimasuki.</p>' : ''}
      ${berjaya ? `<section>${S.laci.kunci === indeks(k) ? '<p class="hasil">Rumah kes daftar. Rekod ahli rumah yang lain sahaja, kerana kes ini sudah didaftar.</p>' : ''}
          ${pilih('adaGejala', 'Ada sesiapa bergejala, dewasa atau kanak-kanak?', d.adaGejala === null ? null : d.adaGejala ? 'ya' : 'tidak', [['tidak', 'Tiada'], ['ya', 'Ada']], 0, 'Demam dan ruam, serta batuk, selesema atau mata merah.')}
          ${d.adaGejala ? `<p>Tandakan gejala pada kad orang itu. Belum ada kad? Tambah:</p><div class="dua sebaris">${tambah('orang', 'Dewasa', '-g')}${tambah('anak', 'Kanak-kanak', '-g')}</div>` : ''}</section>
        <section><h3>Ketua keluarga</h3><div class="dua">${input('ketua', 'Nama', d.ketua)}${input('tel', 'No HP', d.tel, 'type="tel" autocomplete="off" maxlength="16"')}</div></section>
        <section><h3>Dewasa dan umur 8 tahun ke atas</h3>
          <div class="medan"><label class="lbl" for="f-dewasa">Bilangan</label><div class="langkah"><button type="button" id="kurang1" data-a="langkah" data-n="-1" aria-label="Kurang seorang">−</button><input id="f-dewasa" data-m="dewasa" type="number" inputmode="numeric" min="0" max="999" value="${R.bilDewasa(d) ?? ''}"><button type="button" id="tambah1" data-a="langkah" data-n="1" aria-label="Tambah seorang">+</button></div></div>
          ${d.orang.map(kadDewasa(d)).join('')}${tambah('orang', 'Tambah kad dewasa')}<p class="muted">Kad untuk dewasa yang bergejala, atau yang dos MMR-nya perlu direkod.</p></section>
        <section><h3>Kanak-kanak umur 7 tahun ke bawah</h3>${d.anak.map(kadAnak(d)).join('')}${tambah('anak', 'Tambah kanak-kanak')}</section>` : ''}
      ${d.status ? `<section><div class="medan"><label class="lbl" for="f-catatan">Catatan</label><textarea id="f-catatan" data-m="catatan">${e(d.catatan)}</textarea>${berjaya ? '<small>Nama dan MyKid kanak-kanak masuk ke lajur Catatan borang dengan sendirinya.</small>' : ''}</div></section>` : ''}
      ${d.sejarah.length ? `<section class="jejak"><h3>Sejarah</h3><ul>${d.sejarah.slice().reverse().map(s => `<li>${masa(s.masa)}: ${s.kemas ? 'dikemas kini' : STATUS_ACD.find(z => z[0] === s.status)[1].toLowerCase()}${[s.nama, s.jawatan].filter(Boolean).map(t => ', ' + e(t)).join('')}</li>`).join('')}</ul></section>` : ''}
      <p class="jejak" data-o="kurang">${notaKurang(d)}</p>
      ${sediaAda ? `<div class="bawah kiri2">${S.laci.alamat ? '' : butang('alamat', 'Betulkan alamat', 'teks')}${butang('padam', 'Padam rekod rumah', 'teks')}</div>` : ''}`;
  }
  const notaKurang = d => { const k = R.kurang(d, hari()); return k.length ? 'Masih kosong: ' + e(k.join(', ')) + '. Anda tetap boleh simpan.' : ''; };
  function kakiRumah() {
    const l = seterusnya(S.laci.kunci), n = l && pecah(l), ke = n && (!n.no ? 'tambah rumah' : 'ke ' + (n.jalan === pecah(S.laci.kunci).jalan ? namaKecil(n.no) : n.jalan));
    return `<button type="button" class="btn${l ? '' : ' utama'}" id="simpan" data-a="simpan">Simpan</button>${l ? `<button type="button" class="btn utama" id="lanjut" data-a="simpan" data-lanjut="${e(l)}">Simpan, ${e(ke)}</button>` : ''}`;
  }

  /* ---------- Laci Segerak Pasukan ---------- */
  function badanSegerak(d) {
    const adaUrl = !!tetapanAwan.url, perluKod = adaUrl && (!tetapanAwan.kod || tetapanAwan.kodRalat === 'AKSES'), sambung = adaUrl && !!tetapanAwan.kod;
    const kelasStatus = !adaUrl ? '' : (perluKod || tetapanAwan.ralat) ? 'GEJALA' : tetapanAwan.tunggu ? 'MMR' : 'SIAP';
    const tajukStatus = !adaUrl ? 'Belum disambung ke awan'
      : perluKod ? 'Masukkan Kod Akses Pasukan'
      : sedangSegerak ? 'Sedang menyegerak…'
      : tetapanAwan.ralat ? 'Segerak tertangguh'
      : tetapanAwan.tunggu ? 'Menunggu penghantaran ke awan'
      : 'Disambung dan disegerak';
    const butirStatus = !adaUrl ? 'Semua rekod disimpan secara luar talian pada peranti ini. Masukkan URL Web App pasukan untuk berkongsi peta rumah secara langsung antara beberapa telefon.'
      : perluKod ? 'Pelayan pasukan sudah sedia. Masukkan Kod Akses Pasukan di bawah untuk mula berkongsi lokaliti bersama petugas lain.'
      : tetapanAwan.ralat ? e(tetapanAwan.ralat) + '. Rekod kekal selamat pada peranti ini.'
      : tetapanAwan.akhir ? 'Kali terakhir disegerak: ' + masa(tetapanAwan.akhir) + '.'
      : 'Sedia untuk menyegerak.';
    const medanUrl = input('url', 'URL Web App Google Apps Script', d.url, 'type="url" autocomplete="off" maxlength="400" placeholder="https://script.google.com/macros/s/.../exec"', 'URL /exec daripada deployment Google Apps Script PKD anda.');
    return `<div class="hasil ${kelasStatus}"><b>${tajukStatus}</b><span>${butirStatus}</span></div>
      ${sambung ? `<div class="bawah kiri2">${butang('segerak-kini', 'Segerak sekarang', 'btn kecil')}${butang('salin-jemputan', 'Salin pautan pasukan', 'btn kecil')}</div>` : ''}
      <section><h3>Akses pasukan</h3>
        ${input('kod', 'Kod akses pasukan', d.kod, 'type="password" autocomplete="off" maxlength="120"', 'Kata laluan kongsi pasukan supaya hanya petugas diberi kuasa boleh menyegerak.')}
        ${G.KONFIG_LALAI.url ? `<details class="lain"><summary>Tetapan URL pelayan (lanjutan)</summary>${medanUrl}</details>` : medanUrl}
        ${sambung && !G.KONFIG_LALAI.url ? `<div>${butang('putus-segerak', 'Putuskan sambungan awan pada peranti ini', 'teks')}</div>` : ''}</section>
      <section><h3>Sandaran fail (tanpa rangkaian)</h3>
        <p class="muted">Jika kawasan lapangan tiada liputan langsung, anda boleh memuat turun fail sandaran JSON atau menggabungkan fail daripada telefon rakan sepasukan.</p>
        <div class="bawah kiri2">${butang('eksport-json', 'Muat turun sandaran (.json)', 'btn kecil')}${butang('import-json', 'Gabung fail sandaran', 'btn kecil')}</div>
        <input type="file" id="fail-json" accept="application/json,.json" hidden></section>`;
  }

  /* ---------- Enam jenis laci ---------- */
  const kakiBiasa = teks => `<button type="button" class="btn" data-a="tutup">Tutup</button><button type="button" class="btn utama" id="simpan" data-a="simpan">${teks}</button>`;
  const LACI = {
    rumah: { kepala: d => [namaRumah(d.no), d.jalan + (S.laci.kunci === indeks(K()) ? ', rumah kes daftar' : '')], badan: badanRumah, kaki: kakiRumah, simpan: simpanRumah },
    /* Medan surat ialah medan kes, jadi ia disimpan terus semasa ditaip */
    surat: {
      kepala: () => { const z = orangSurat(); return ['Lampiran 3', [z.nama, z.umur, alamat(z.x)].filter(Boolean).join(', ')]; }, badan: badanSurat,
      kaki: () => `<button type="button" class="btn" data-a="tutup">${S.laci.balik ? 'Kembali ke kad' : 'Tutup'}</button>${butang('pdf', 'Muat turun PDF', 'btn utama')}`
    },
    kes: {
      kepala: d => [d.id ? 'Kemas kini kes' : 'Daftar kes', 'Kes yang sudah dinotifikasi dan didaftar'], kaki: d => kakiBiasa(d.id ? 'Simpan' : 'Daftar, buka ACD'), simpan: simpanKes,
      badan: d => `${pilih('jenis', 'Kes ini', d.jenis, [['KANAK', 'Kanak-kanak'], ['DEWASA', 'Dewasa']])}
        ${input('no', 'No. kes daftar', d.no, undefined, 'Nama pesakit tidak diperlukan di sini.')}
        <div class="dua">${input('notifikasi', 'Tarikh notifikasi', d.notifikasi, `type="date" max="${hari()}"`)}${input('daftar', 'Tarikh daftar', d.daftar, `type="date" max="${hari()}"`)}</div>
        ${input('lokaliti', 'Lokaliti', d.lokaliti, undefined, 'Taman, kampung, pangsapuri, asrama atau tempat kerja.')}
        <section class="rapat"><h3>Alamat kes</h3><div class="nama-umur">${input('alamat.jalan', 'Jalan / lorong / blok', d.alamat.jalan)}${input('alamat.no', 'No. rumah', d.alamat.no)}</div></section>
        ${input('ruam', 'Tarikh mula ruam', d.ruam, `type="date" max="${hari()}"`, 'Untuk julat tarikh kes definisi.')}${input('pkd', 'PKD', d.pkd, undefined, 'Masuk ke tajuk borang.')}
        ${d.id ? `<div>${butang('padam-kes', 'Padam kes ini', 'teks')}</div>` : ''}`
    },
    kawasan: {
      kepala: () => ['Kawasan ACD', 'Pembahagian jalan atau blok ikut pasukan'], kaki: () => kakiBiasa('Simpan'), simpan: simpanKawasan,
      badan: d => `${d.kawasan.map((w, i) => `<article class="orang" id="k-kawasan-${i}">${kepalaKad('kawasan', 'Kawasan', i)}${input(`kawasan.${i}.jalan`, 'Jalan / lorong / blok', w.jalan)}
          <div class="tiga">${[['dari', 'Rumah dari', 9999], ['hingga', 'hingga', 9999], ['pasukan', 'Pasukan', 99]].map(([m, l, had]) => input(`kawasan.${i}.${m}`, l, w[m], `type="number" inputmode="numeric" min="1" max="${had}"`)).join('')}</div></article>`).join('')}
        <button type="button" class="btn" id="tambah-kawasan" data-a="tambah" data-k="kawasan">Tambah jalan atau blok</button>
        <p class="muted">Biarkan nombor rumah kosong jika belum tahu, contohnya di kampung atau tempat kerja. Rumah atau premis boleh ditambah semasa lawatan.</p>`
    },
    pegawai: {
      kepala: () => ['Pegawai pemeriksa', 'Dicop pada setiap rumah yang anda simpan'], kaki: () => kakiBiasa('Simpan'), simpan: simpanPegawai,
      badan: d => `${input('nama', 'Nama pegawai pemeriksa', d.nama)}${pilih('jawatan', 'Jawatan', d.jawatan, JAWATAN.map(j => [j, j]), 0, '', 'enam')}${input('tempat', 'Tempat bertugas', d.tempat)}`
    },
    segerak: {
      kepala: () => ['Segerak pasukan', 'Kongsi kes dan peta rumah antara beberapa telefon'],
      kaki: () => kakiBiasa('Simpan & segerak'),
      badan: badanSegerak,
      simpan: simpanSegerak
    }
  };
  function lukisLaci(atas) {
    const L = LACI[S.laci.jenis], d = lihat(), [tajuk, sub] = L.kepala(d), kaki = L.kaki(d), fokus = document.activeElement?.id, skrol = $('.badan', laci)?.scrollTop || 0;
    $('#laci-isi').innerHTML = `<form method="dialog" novalidate><div class="kepala"><div><h2 id="laci-tajuk" tabindex="-1">${e(tajuk)}</h2><p>${e(sub)}</p></div>
      <button type="button" class="tutup" id="tutup" data-a="tutup" aria-label="Tutup">${PANGKAH}</button></div>
      <div class="badan">${L.badan(d)}</div><p id="silap" role="alert"></p><div class="kaki${kaki.split('<button').length < 3 ? ' satu' : ''}">${kaki}</div></form>`;
    $('.badan', laci).scrollTop = atas ? 0 : skrol;
    if (!atas && fokus) document.getElementById(fokus)?.focus({ preventScroll: true });
  }
  /* Kemas kini hasil kiraan sahaja, supaya medan yang sedang ditaip tidak terganggu */
  function segar(selesai) {
    const d = lihat(), letak = (kunci, html) => { const n = $(`[data-o="${kunci}"]`, laci); if (n && n.innerHTML !== html) n.innerHTML = html; };
    if (S.laci.jenis === 'surat') { letak('surat', pratonton()); letak('aksara', notaAksara()); }
    if (S.laci.jenis !== 'rumah') return;
    d.anak.forEach((a, i) => {
      letak('mmr-' + i, notaMMR(a, i)); letak('mykid-' + i, notaMyKid(a));
      for (const n of laci.querySelectorAll(`[data-m="anak.${i}.status"]`)) n.checked = n.value === R.statusMMR(a, hari());
    });
    d.orang.forEach((o, i) => letak('umur-' + i, selesai || document.activeElement?.id !== `f-orang-${i}-umur` ? notaUmur(o, i) : ''));   // "3" semasa menaip "34" bukan umur 3 tahun
    if (d.adaGejala) for (const m of ['anak', 'orang']) d[m].forEach((o, i) => { letak(`gejala-${m}.${i}`, hasilGejala(o.gejala)); letak(`sampel-${m}.${i}`, hadirSebelum(o.gejala)); });
    letak('kurang', notaKurang(d));
  }
  function bukaLaci(jenis, lagi = {}) {
    S.laci = { ...lagi, jenis };
    toast.innerHTML = '';                                                // "Batal" untuk langkah lama tidak boleh ditekan dari belakang laci
    if (!laci.open) laci.showModal();
    lukisLaci(true); rekod();
    const kad = lagi.ke && document.getElementById('k-' + lagi.ke);
    if (kad) kad.scrollIntoView({ block: 'start' });
    (jenis === 'rumah' && !pecah(lagi.kunci).no ? $('#f-no') : $('#laci-tajuk')).focus({ preventScroll: true });
  }
  function bukaRumah(kunci, ke) {
    bukaLaci('rumah', { kunci, ke });
    if (K().draf[kunci]) beritahu('Draf yang belum disimpan dibuka semula.', 'Buang draf', () => { delete K().draf[kunci]; rekod(); lukis(); if (S.laci?.kunci === kunci) lukisLaci(true); });
  }
  /* Lampiran 3 yang dibuka dari kad kembali ke kad itu */
  const undur = () => {
    const b = S.laci.balik;
    if (!b) return tutupLaci();
    bukaLaci('rumah', b);
    const n = document.getElementById('surat-' + b.ke);                  // sambung di tempat tadi, bukan di atas kad
    n?.focus({ preventScroll: true }); n?.scrollIntoView({ block: 'center' });
  };
  function tutupLaci(senyap) {
    const l = S.laci, d = l.jenis === 'rumah' && K().draf[l.kunci];
    S.laci = null; laci.close(); document.body.append(toast); rekod(); lukis();
    if (l.kunci) document.getElementById('r-' + l.kunci)?.focus({ preventScroll: true });
    if (senyap) return;
    if (d) beritahu('Draf disimpan.', 'Buang draf', () => { delete K().draf[l.kunci]; rekod(); lukis(); });
    else if (l.ubah) beritahu('Perubahan belum disimpan.', 'Sambung', () => bukaLaci(l.jenis, l));
  }
  /* Silap ditunjuk di atas butang simpan, kerana medan berkaitan mungkin di luar skrin */
  function silap(teks, medan, lagi = '') {
    $('#silap').innerHTML = `<span>${e(teks)}</span>${lagi}`;
    document.getElementById(medan)?.focus();
  }

  /* ---------- Simpan ---------- */
  const bersih = s => s.trim().replace(/\|/g, '/');                    // "|" dikhaskan sebagai pemisah jalan dan nombor
  function simpanRumah(lanjut) {
    const k = K(), asal = S.laci.kunci, berubah = !!k.draf[asal], d = k.draf[asal] || klon(rekodAsal(asal)), lama = k.rumah[asal], kawasanLama = k.kawasan, padamLama = klon(k.padamRumah || {});
    d.jalan = bersih(d.jalan); d.no = bersih(d.no);
    if (/^\S{1,6}$/.test(d.no)) d.no = d.no.toUpperCase();             // 7a menjadi 7A, nama premis kekal
    const id = d.jalan + '|' + d.no;
    if (!d.jalan) return silap('Isi jalan, lorong atau blok.', 'f-jalan');
    if (!d.no) return silap('Isi no. rumah, unit atau nama premis.', 'f-no');
    if (id !== asal && k.rumah[id]) return silap('Alamat ini sudah direkod.', 'f-no', `<button type="button" class="teks" data-a="rumah" data-id="${e(id)}">Buka rekod itu</button>`);
    if (!d.status) return silap('Pilih status ACD dahulu.', 'f-status-BERJAYA');
    if (d.status === 'BERJAYA' && d.adaGejala && !R.bergejala(d).length) return silap('Tandakan gejala pada kad sekurang-kurangnya seorang, atau pilih Tiada.', 'f-adaGejala-ya');
    if (berubah) {
      const t = G.capMasa();
      const jadi = { ...klon(d), id, kemasKini: t }, kemas = lama?.status === jadi.status && jadi.status !== 'BERKUNCI';
      jadi.sejarah.push({ masa: new Date().toISOString(), status: jadi.status, ...S.pegawai, ...(kemas && { kemas }) });
      k.padamRumah = k.padamRumah || {};
      if (asal !== id && lama) k.padamRumah[asal] = t;
      delete k.padamRumah[id];
      delete k.rumah[asal]; delete k.draf[asal];
      k.rumah[id] = jadi;
      if (!k.kawasan.some(w => w.jalan === d.jalan)) { k.kawasan = [...k.kawasan, P.jalanBaru({ jalan: d.jalan, pasukan: pasukanPilih(k) || 1 })]; k.kemasKini = t; }
    }
    if (lanjut) { rekod(); lukis(); bukaRumah(lanjut); } else { S.laci.kunci = id; tutupLaci(true); }
    if (berubah) {
      jadualSegerak();
      beritahu(storanOK ? `${namaRumah(d.no)} disimpan.` : `${namaRumah(d.no)} direkod, tetapi pelayar menyekat storan.`, 'Batal', () => {
        const tBatal = G.capMasa();
        delete k.rumah[id];
        k.padamRumah = { ...padamLama, [id]: tBatal };
        if (lama) { k.rumah[asal] = { ...lama, kemasKini: tBatal }; delete k.padamRumah[asal]; }
        k.kawasan = kawasanLama; k.kemasKini = tBatal;
        rekod(); jadualSegerak(); lukis(); if (S.laci) lukisLaci();
      });
    }
  }
  function simpanKes() {
    const d = S.laci.nilai, s = R.semakKes(d, hari()), medan = Object.keys(s);
    for (const n of laci.querySelectorAll('[data-s]')) n.textContent = s[n.dataset.s] || '';
    if (medan.length) return silap(medan.length === 1 ? 'Satu medan perlu dibetulkan.' : medan.length + ' medan perlu dibetulkan.', medan[0] === 'jenis' ? 'f-jenis-KANAK' : idM(medan[0]));
    const t = G.capMasa();
    const isian = { ...d, no: d.no.trim(), lokaliti: d.lokaliti.trim(), pkd: d.pkd.trim(), alamat: { no: bersih(d.alamat.no), jalan: bersih(d.alamat.jalan) }, kemasKini: t };
    const semua = S.kes, lama = S.kes.find(z => z.id === d.id), sebelum = lama && klon(lama);
    const k = lama || P.kesBaru({ surat: P.suratBaru({ ...semua[0]?.surat, pegawai: '' }) });   // nombor telefon ikut kes terakhir, tetapi penandatangan diisi semula
    Object.assign(k, isian, { id: k.id });
    delete k.contoh;
    S.padamKes = S.padamKes || {};
    delete S.padamKes[k.id];
    if (k.alamat.jalan && !k.kawasan.some(w => w.jalan === k.alamat.jalan)) k.kawasan = [...k.kawasan, P.jalanBaru({ jalan: k.alamat.jalan })];
    if (!lama) { S.kes = [k, ...semua]; Object.assign(S.ui, { kes: k.id, tapis: '', pasukan: '', paparan: 'rumah' }); location.hash = 'checklist'; }
    tutupLaci(true); scrollTo(0, 0); jadualSegerak();
    beritahu(lama ? 'Kes dikemas kini.' : 'Kes didaftar. Mulakan dengan checklist.', 'Batal', () => {
      const tBatal = G.capMasa();
      if (lama) Object.assign(k, sebelum, { kemasKini: tBatal });
      else { S.kes = semua; S.padamKes[k.id] = tBatal; S.ui.kes = ''; location.hash = 'kes'; }
      rekod(); jadualSegerak(); lukis();
    });
  }
  function simpanKawasan() {
    const k = K(), t = G.capMasa();
    const baru = S.laci.nilai.kawasan.map(w => ({ ...w, jalan: bersih(w.jalan), pasukan: w.pasukan || 1, kemasKini: t }));
    const sebelum = klon({ kawasan: k.kawasan, padamKawasan: k.padamKawasan || {}, rumah: k.rumah, padamRumah: k.padamRumah || {}, draf: k.draf, alamat: k.alamat, kemasKini: k.kemasKini });
    for (const [i, w] of baru.entries()) {
      if (!w.jalan) return silap('Isi nama jalan, lorong atau blok, atau buang kad itu.', `f-kawasan-${i}-jalan`);
      if (baru.findIndex(z => z.jalan === w.jalan) !== i) return silap(`${w.jalan} disenaraikan dua kali.`, `f-kawasan-${i}-jalan`);
      if (!w.dari !== !w.hingga) return silap('Isi kedua-dua nombor rumah, atau kosongkan kedua-duanya.', `f-kawasan-${i}-${w.dari ? 'hingga' : 'dari'}`);
      if (w.hingga < w.dari) return silap('Nombor akhir lebih kecil daripada nombor mula.', `f-kawasan-${i}-hingga`);
      if (w.hingga - w.dari > 399) return silap('Terlalu banyak rumah untuk satu jalan. Had ialah 400.', `f-kawasan-${i}-hingga`);
    }
    const hilang = k.kawasan.find(w => !baru.some(z => z.id === w.id) && Object.values(k.rumah).some(x => x.jalan === w.jalan));
    if (hilang) return silap(`${hilang.jalan} masih ada rumah yang direkod, jadi tidak boleh dibuang.`);
    /* Jalan bertukar nama atau dibuang: tandakan jalan lama dalam padamKawasan supaya segerak serentak tidak menghidupkan jalan yang dibuang, sambil membenarkan petugas lain menambah jalan baharu */
    const nama = Object.fromEntries(sebelum.kawasan.map(w => [w.jalan, baru.find(z => z.id === w.id)?.jalan || w.jalan]));
    const padamKawasan = { ...(k.padamKawasan || {}) };
    for (const w of sebelum.kawasan) {
      if (!baru.some(z => z.jalan === w.jalan)) padamKawasan[w.jalan] = t;
    }
    for (const w of baru) delete padamKawasan[w.jalan];
    const padamRumah = { ...(k.padamRumah || {}) };
    const alih = (o, rekodPadam) => Object.fromEntries(Object.entries(o).map(([kunci, x]) => {
      const jLama = pecah(kunci).jalan, no = pecah(kunci).no, j = nama[jLama] ?? jLama, kunciBaru = j + '|' + no;
      if (rekodPadam && kunciBaru !== kunci) padamRumah[kunci] = t;
      return [kunciBaru, { ...x, jalan: nama[x.jalan] ?? x.jalan, id: kunciBaru, ...(rekodPadam && kunciBaru !== kunci ? { kemasKini: t } : {}) }];
    }));
    const rumahBaru = alih(k.rumah, true);
    for (const id of Object.keys(rumahBaru)) delete padamRumah[id];
    Object.assign(k, { kawasan: baru, padamKawasan, rumah: rumahBaru, padamRumah, draf: alih(k.draf, false), alamat: { ...k.alamat, jalan: nama[k.alamat.jalan] ?? k.alamat.jalan }, kemasKini: t });
    tutupLaci(true); jadualSegerak();
    beritahu('Kawasan ACD disimpan.', 'Batal', () => {
      const tBatal = G.capMasa();
      for (const id of Object.keys(k.rumah)) if (!sebelum.rumah[id]) k.padamRumah[id] = tBatal;
      for (const w of k.kawasan) if (!sebelum.kawasan.some(z => z.jalan === w.jalan)) k.padamKawasan[w.jalan] = tBatal;
      const pulihRumah = Object.fromEntries(Object.entries(sebelum.rumah).map(([id, x]) => [id, { ...x, kemasKini: tBatal }]));
      const pulihKawasan = sebelum.kawasan.map(w => ({ ...w, kemasKini: tBatal }));
      Object.assign(k, sebelum, { kawasan: pulihKawasan, rumah: pulihRumah, kemasKini: tBatal });
      rekod(); jadualSegerak(); lukis();
    });
  }
  function simpanPegawai() {
    const { nama, jawatan, tempat } = S.laci.nilai, sebelum = S.pegawai;
    if (!nama.trim()) return silap('Isi nama pegawai pemeriksa.', 'f-nama');
    if (!jawatan) return silap('Pilih jawatan.', 'f-jawatan-JM');
    S.pegawai = { nama: nama.trim(), jawatan, tempat: tempat.trim() };
    tutupLaci(true);
    beritahu(`Rumah seterusnya disimpan atas nama ${S.pegawai.nama}.`, 'Batal', () => { S.pegawai = sebelum; rekod(); lukis(); });
  }
  function simpanSegerak() {
    const url = String(S.laci.nilai.url || '').trim(), kod = String(S.laci.nilai.kod || '').trim();
    if (!url) return silap('Masukkan URL Web App Google Apps Script.', 'f-url');
    if (!/^https?:\/\//i.test(url)) return silap('URL mesti bermula dengan https://', 'f-url');
    if (!kod || kod.length < 4) return silap('Masukkan kod akses pasukan (sekurang-kurangnya 4 aksara).', 'f-kod');
    tetapanAwan = { ...tetapanAwan, url, kod, ralat: '', tunggu: true };
    G.simpanTetapan(tetapanAwan);
    tutupLaci(true);
    kemasButangAwan();
    beritahu('Menyegerak dengan pelayan pasukan…');
    segerakSekarang(true);
  }

  function beritahu(teks, label, laku) {
    clearTimeout(jamToast);
    (laci.open ? laci : document.body).append(toast);
    toast.innerHTML = `<div><span></span>${label ? `<button type="button">${label}</button>` : ''}</div>`;
    $('span', toast).textContent = teks;
    if (label) $('button', toast).onclick = () => { toast.innerHTML = ''; laku(); };
    jamToast = setTimeout(() => toast.innerHTML = '', 7000);
  }

  /* ================= PENGHALAAN DAN PERISTIWA ================= */
  const HALAMAN = { kes, checklist, borang, dashboard, definisi };
  function lukis() {
    const k = K(), minta = location.hash.slice(1), h = HALAMAN[minta] && k ? minta : 'kes', fokus = document.activeElement?.id, sisi = $('.skrol')?.scrollLeft, ini = h + S.ui.paparan, terbuka = laman === ini && $('details', isi)?.open;
    isi.dataset.h = h; laman = ini;
    isi.innerHTML = h === 'kes' ? kes() : kepalaKes(k) + HALAMAN[h](k);
    nav.hidden = h === 'kes';
    $('.jenama').innerHTML = h === 'kes' ? 'e-ACD Measles' : `<span class="komputer">e-ACD Measles</span><span class="ini telefon"><span class="sr">Semua kes. Kes dibuka: </span><b>${e(k.lokaliti)}</b><small>${e(k.no)}</small></span>`;
    document.body.classList.toggle('ada-tab', h !== 'kes');
    for (const a of nav.children) a.hash === '#' + h ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
    $('#pegawai').innerHTML = `<span>${e(S.pegawai.nama || 'Isi nama pegawai')}</span>${S.pegawai.jawatan ? `<b>${e(S.pegawai.jawatan)}</b>` : ''}`;
    kemasButangAwan();
    if (sisi && $('.skrol')) $('.skrol').scrollLeft = sisi;
    if (terbuka && $('details', isi)) $('details', isi).open = true;
    if (fokus && !laci.open && document.activeElement?.id !== fokus) document.getElementById(fokus)?.focus({ preventScroll: true });
  }
  const pergi = h => { if (location.hash === '#' + h) lukis(); else location.hash = h; };
  function ganti(laku, teks) { const lama = klon(S); laku(); rekod(); lukis(); beritahu(teks, 'Batal', () => { S = lama; rekod(); lukis(); }); }
  async function muatTurun(nama, bina, siap, lain = '') {
    try { await simpanFail(nama.replace(/[\\/:*?"<>|]/g, '-'), bina()); beritahu(siap); }
    catch (r) { beritahu(r?.code === 'declined' ? 'Muat turun dibatalkan.' : r?.code === 'rate_limited' ? 'Cuba lagi sebentar.' : 'Muat turun tidak berfungsi di sini.' + lain); }
  }
  async function salin(teks, siap, pilihan) {
    try { await navigator.clipboard.writeText(teks); beritahu(siap); }
    catch (r) { if (pilihan) getSelection().selectAllChildren(pilihan); beritahu(pilihan ? 'Teks sudah dipilih. Tekan Salin pada telefon atau Ctrl+C.' : 'Pelayar tidak membenarkan salinan di sini.'); }
  }

  const LAKU = {
    'kes-baru': () => bukaLaci('kes', { nilai: { id: '', jenis: '', no: '', lokaliti: '', pkd: S.kes.find(z => !z.contoh)?.pkd || S.kes[0]?.pkd || '', notifikasi: hari(), daftar: hari(), ruam: '', alamat: { no: '', jalan: '' } } }),
    'kes-ubah': () => { const { id, jenis, no, lokaliti, pkd, notifikasi, daftar, ruam, alamat: a } = K(); bukaLaci('kes', { nilai: { id, jenis, no, lokaliti, pkd, notifikasi, daftar, ruam, alamat: { ...a } } }); },
    'buka-kes': n => { const k = S.kes.find(z => z.id === n.dataset.id); Object.assign(S.ui, { kes: k.id, tapis: '', pasukan: '', paparan: 'rumah', skopDash: 'kes' }); rekod(); pergi(Object.keys(k.rumah).length ? 'borang' : 'checklist'); },
    'buka-dashboard': () => {
      const sasaran = K() || S.kes.find(z => !z.contoh) || S.kes[0];
      if (!sasaran) return;
      const kesOp = S.kes.filter(z => !z.contoh);
      Object.assign(S.ui, { kes: sasaran.id, skopDash: (kesOp.length > 1 || (!kesOp.length && S.kes.length > 1)) ? 'semua' : 'kes' });
      rekod();
      if (location.hash !== '#dashboard') location.hash = 'dashboard';
      lukis();
    },
    'skop-dash': n => { S.ui.skopDash = n.dataset.k; rekod(); lukis(); },
    'segar-dash': () => tetapanAwan.url && tetapanAwan.kod ? segerakSekarang(true) : (lukis(), beritahu('Paparan dashboard dikemas kini.')),
    'dash-tapis': n => { Object.assign(S.ui, { paparan: 'rumah', tapis: n.dataset.k }); rekod(); pergi('borang'); },
    'buka-rumah-dash': n => {
      if (n.dataset.kes && S.ui.kes !== n.dataset.kes) { S.ui.kes = n.dataset.kes; rekod(); lukis(); }
      bukaRumah(n.dataset.id);
    },
    kawasan: () => { const k = K(); bukaLaci('kawasan', { nilai: { kawasan: k.kawasan.length ? klon(k.kawasan) : [P.jalanBaru({ jalan: k.alamat.jalan })] } }); },
    pegawai: () => bukaLaci('pegawai', { nilai: { ...S.pegawai } }),
    segerak: () => bukaLaci('segerak', { nilai: { url: tetapanAwan.url, kod: tetapanAwan.kod } }),
    'segerak-kini': () => segerakSekarang(true),
    'salin-jemputan': () => {
      const u = S.laci?.jenis === 'segerak' ? S.laci.nilai.url || tetapanAwan.url : tetapanAwan.url;
      const k = S.laci?.jenis === 'segerak' ? S.laci.nilai.kod || tetapanAwan.kod : tetapanAwan.kod;
      if (!u || !k) return beritahu('Simpan URL dan kod akses dahulu.');
      salin(pautanJemputan(u, k), 'Pautan jemputan pasukan disalin. Kongsikan melalui WhatsApp pasukan.');
    },
    'putus-segerak': () => {
      const lama = { ...tetapanAwan };
      tetapanAwan = { ...tetapanAwan, url: '', kod: '', ralat: '', tunggu: false };
      G.simpanTetapan(tetapanAwan);
      if (laci.open) tutupLaci(true); else lukis();
      beritahu('Sambungan segerak awan diputuskan pada peranti ini.', 'Batal', () => { tetapanAwan = lama; G.simpanTetapan(tetapanAwan); lukis(); });
    },
    'eksport-json': () => {
      const teks = JSON.stringify(G.untukAwan(S), null, 2);
      return muatTurun(`Sandaran e-ACD ${hari()}.json`, () => new TextEncoder().encode(teks), 'Fail sandaran JSON dimuat turun.');
    },
    'import-json': () => $('#fail-json', laci)?.click(),
    linelist: () => { S.ui.paparan = 'lampiran'; rekod(); pergi('borang'); },
    surat: n => { const l = S.laci, { id, orang, ke } = n.dataset; bukaLaci('surat', { kunci: l ? l.kunci : id, orang, balik: l && { kunci: l.kunci, alamat: l.alamat, ke } }); },
    paparan: n => { S.ui.paparan = n.dataset.k; rekod(); lukis(); },
    tapis: n => { S.ui.tapis = S.ui.tapis === n.dataset.k ? '' : n.dataset.k; rekod(); lukis(); },
    rumah: n => bukaRumah(n.dataset.id, n.dataset.ke),
    mula: n => n.dataset.id ? bukaRumah(n.dataset.id) : LAKU.jumlah(),
    jumlah: () => { S.ui.paparan = 'borang'; rekod(); lukis(); scrollTo(0, 0); $('#v-borang').focus({ preventScroll: true }); },
    'buang-draf': n => { const k = K(), id = n.dataset.id, d = k.draf[id]; delete k.draf[id]; rekod(); lukis(); ($('#b-mula') || isi).focus({ preventScroll: true }); beritahu('Draf dibuang.', 'Batal', () => { k.draf[id] = d; rekod(); lukis(); }); },
    alamat: () => { S.laci.alamat = true; lukisLaci(true); $('#f-no').focus(); },
    padam: () => {
      const k = K(), id = S.laci.kunci, x = k.rumah[id], t = G.capMasa();
      k.padamRumah = { ...(k.padamRumah || {}), [id]: t };
      delete k.rumah[id]; delete k.draf[id];
      tutupLaci(true); jadualSegerak();
      beritahu(`Rekod ${namaKecil(x.no)} dipadam.`, 'Batal', () => {
        const tBatal = G.capMasa();
        k.rumah[id] = { ...x, kemasKini: tBatal }; delete k.padamRumah[id];
        rekod(); jadualSegerak(); lukis();
      });
    },
    'padam-kes': () => {
      const semua = S.kes, k = K(), t = G.capMasa();
      S.kes = semua.filter(z => z !== k);
      if (!k.contoh) S.padamKes = { ...(S.padamKes || {}), [k.id]: t };
      tutupLaci(true); pergi('kes'); jadualSegerak();
      beritahu(`Kes ${k.no} dipadam.`, 'Batal', () => {
        const tBatal = G.capMasa();
        k.kemasKini = tBatal;
        if (S.padamKes) delete S.padamKes[k.id];
        S.kes = semua; rekod(); jadualSegerak(); lukis();
      });
    },
    tutup: undur,
    simpan: n => LACI[S.laci.jenis].simpan(n.dataset.lanjut),
    langkah: n => { const d = draf(); d.dewasa = Math.max(d.orang.length, Math.min(999, (R.bilDewasa(d) || 0) + +n.dataset.n)); $('#f-dewasa').value = d.dewasa; segar(); rekod(); },
    tambah: n => {
      const k = n.dataset.k, d = draf();
      d[k].push(k === 'anak' ? P.anakBaru() : k === 'orang' ? P.dewasaBaru() : P.jalanBaru());
      rekod(); lukisLaci();
      const kad = document.getElementById(`k-${k}-${d[k].length - 1}`);
      $('input', kad).focus({ preventScroll: true }); kad.scrollIntoView({ block: 'start' });
    },
    buang: n => {
      const { k, i } = n.dataset, d = draf(), [x] = d[k].splice(+i, 1), l = S.laci;
      rekod(); lukisLaci(); document.getElementById('tambah-' + k)?.focus({ preventScroll: true });
      beritahu(`${x.nama || x.jalan || 'Kad'} dibuang.`, 'Batal', () => { if (S.laci !== l) return; draf()[k].splice(+i, 0, x); rekod(); lukisLaci(); });
    },
    pindah: n => {                                                          // kad bertukar bahagian ikut umur: 7 tahun ke bawah kanak-kanak, 8 tahun ke atas dewasa
      const d = draf(), dari = n.dataset.k, [a] = d[dari].splice(+n.dataset.i, 1), sama = { id: a.id, nama: a.nama, dos: a.dos, vaksin: a.vaksin, gejala: a.gejala };
      if (dari === 'anak') { d.orang.push(P.dewasaBaru({ ...sama, sumber: a.sumber, umur: String(Math.floor(R.umurBulan(a.lahir, hari()) / 12)) })); d.dewasa = Math.max((d.dewasa || 0) + 1, d.orang.length); }
      else { d.anak.push(P.anakBaru({ ...sama, sumber: a.sumber === 'sendiri' ? '' : a.sumber })); if (d.dewasa) d.dewasa--; }
      const ke = dari === 'anak' ? 'orang' : 'anak';
      rekod(); lukisLaci(); document.getElementById(`k-${ke}-${d[ke].length - 1}`).scrollIntoView({ block: 'start' });
      beritahu(`Kad dipindah. Bilangan dewasa kini ${R.bilDewasa(d) || 0}.`);
    },
    excel: () => { const k = K(); return muatTurun(`Borang ACD ${k.no} ${hari()}.xlsx`, () => Excel.buat(B.buku(k, direkod(k), hari(), pasukanPilih(k))), 'Fail Excel sudah dijana.', S.ui.paparan === 'borang' ? ' Guna Salin baris.' : ''); },
    pdf: () => {
      const k = K(), z = orangSurat(), n = B.linelist([z.x], k, hari());  // dua orang serumah: nama fail mesti berbeza, tanpa nama pesakit
      return muatTurun(`Lampiran 3 ${k.no} ${z.x.jalan} rumah ${z.x.no}${n.length > 1 ? ' orang ' + (n.findIndex(v => v.o.id === z.o.id) + 1) : ''}.pdf`, () => Surat.pdf([z], k), 'PDF sudah dijana.');
    },
    'salin-jadual': () => { const r = direkod(K()); salin(B.teksTampal(r, hari()), `${r.length} baris disalin.`); },
    'salin-definisi': () => salin(ayatDefinisi(K()), 'Kes definisi disalin.', $('#ayat')),
    kosongkan: () => ganti(() => { S.kes = []; S.ui.kes = ''; }, 'Semua kes pada peranti ini dikosongkan.'),
    contoh: () => ganti(() => { const c = P.contoh(); S = { ...c, pegawai: S.pegawai.nama ? S.pegawai : c.pegawai }; }, 'Data contoh latihan dimuatkan.')
  };

  document.addEventListener('click', ev => { const n = ev.target.closest('[data-a]'); if (n) { ev.preventDefault(); LAKU[n.dataset.a](n); } });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && S) {
      if (!laci.open) lukis();
      if (tetapanAwan.url) segerakSekarang(false);
    }
  });
  addEventListener('online', () => { if (tetapanAwan.url) segerakSekarang(false); });
  addEventListener('hashchange', () => {
    if (semakHashJemputan()) { lukis(); return; }
    if (laci.open) { tutupLaci(); scrollTo(0, 0); isi.focus({ preventScroll: true }); return; }
    const minta = location.hash.slice(1), hBaru = HALAMAN[minta] && K() ? minta : 'kes';
    if (isi.dataset.h !== hBaru) lukis();
    scrollTo(0, 0); isi.focus({ preventScroll: true });
  });
  laci.addEventListener('cancel', ev => { ev.preventDefault(); undur(); });
  laci.addEventListener('submit', ev => ev.preventDefault());

  /* Medan dalam laci: ubah draf, kira semula hasil, simpan draf */
  const bulat = v => v === '' ? null : Math.max(0, Math.trunc(+v) || 0);
  const TUKAR = { dos: v => v === 'x' ? 'x' : +v, adaGejala: v => v === 'ya', dewasa: bulat, dari: bulat, hingga: bulat, pasukan: bulat, umur: v => v.replace(/\D/g, '') };
  laci.addEventListener('input', ev => {
    const n = ev.target, m = n.dataset.m;
    if (!m) return;
    const laluan = m.split('.'), kunci = laluan.pop(), sasaran = draf(), x = laluan.reduce((o, i) => o[i], sasaran), sebelum = x[kunci], v = n.type === 'checkbox' ? n.checked : n.value;
    x[kunci] = TUKAR[kunci] ? TUKAR[kunci](v) : v;
    if (S.laci.jenis === 'surat') { sasaran.kemasKini = G.capMasa(); jadualSegerak(1200); }
    if (kunci === 'umur') n.value = x.umur;
    if (kunci === 'mykid') {                                                // tarikh lahir ikut MyKid, kecuali jika sudah diisi berlainan dengan tangan
      const baru = R.bacaMyKid(v, hari()), lama = R.bacaMyKid(sebelum, hari());
      if (baru.sah && (!x.lahir || x.lahir === lama.lahir)) { x.lahir = baru.lahir; $('#' + idM(laluan.join('.') + '.lahir')).value = baru.lahir; }
    }
    if (kunci === 'sampel' && v === 'YA' && !x.sampelTarikh) Object.assign(x, { sampelTarikh: hari(), sampelMasa: new Date().toTimeString().slice(0, 5) });   // 24 jam bermula dari arahan
    if (laluan[0] === 'anak' && kunci === 'status' && v === R.kiraMMR(x, hari())?.kod) x.status = '';   // sama dengan kiraan: ikut kiraan
    if (S.laci.jenis === 'rumah' && (n.type === 'checkbox' || n.type === 'radio')) lukisLaci(); else segar();   // pilihan boleh membuka medan lain, menaip tidak
    $('#silap').textContent = '';
    rekod();
  });
  laci.addEventListener('change', async ev => {
    if (ev.target.id === 'f-dewasa') ev.target.value = R.bilDewasa(lihat()) ?? '';
    if (ev.target.dataset.m?.endsWith('.umur')) segar(true);
    if (ev.target.id === 'fail-json') {
      const fail = ev.target.files?.[0];
      if (!fail) return;
      try {
        const data = JSON.parse(await fail.text());
        if (!data || !Array.isArray(data.kes)) throw new Error('Format tidak sah');
        const lama = klon(S);
        S = G.gabungNegeri(S, data, { kekalLatihan: true });
        rekod(); jadualSegerak(); tutupLaci(true);
        beritahu('Fail sandaran berjaya digabungkan.', 'Batal', () => { S = lama; rekod(); lukis(); });
      } catch (err) {
        silap('Fail JSON tidak sah atau rosak.', 'b-import-json');
      }
      ev.target.value = '';
    }
  });

  /* Medan di halaman checklist, borang dan kes definisi */
  isi.addEventListener('change', ev => {
    const n = ev.target, D = n.dataset, k = K();
    if (D.senarai) { k.senarai[D.senarai] = n.checked; k.kemasKini = G.capMasa(); lukis(); jadualSegerak(); }
    else if ('pasukan' in D) { S.ui.pasukan = n.value; lukis(); }
    else if (D.def) {
      const t = R.julatDefinisi(k) || ['', ''];
      k.definisi = { dari: k.definisi.dari || t[0], hingga: k.definisi.hingga || t[1], [D.def]: n.value };
      k.kemasKini = G.capMasa();
      $('#ayat').textContent = ayatDefinisi(k); $('#nota-julat').textContent = notaJulat(k);
      jadualSegerak();
    } else return;
    rekod();
  });

  isi.addEventListener('input', ev => {                                      // klinik dan maklumat surat dalam checklist
    const m = ev.target.dataset.m?.split('.');
    if (m) {
      const k = K(), kunci = m.pop();
      m.reduce((o, i) => o[i], k)[kunci] = ev.target.value;
      k.kemasKini = G.capMasa();
      rekod();
      jadualSegerak(1200);
    }
  });

  isi.addEventListener('submit', ev => {
    const borangMasuk = ev.target.closest('[data-masuk-pasukan]');
    if (!borangMasuk) return;
    ev.preventDefault();
    const kod = String($('#kod-terus', borangMasuk)?.value || '').trim();
    if (kod.length < 4) {
      tetapanAwan = { ...tetapanAwan, kod, ralat: 'Kod akses pasukan sekurang-kurangnya 4 aksara.', kodRalat: 'AKSES' };
      lukis();
      $('#kod-terus')?.focus();
      return;
    }
    tetapanAwan = { ...tetapanAwan, kod, ralat: '', kodRalat: '', tunggu: true };
    G.simpanTetapan(tetapanAwan);
    kemasButangAwan();
    beritahu('Menyambung ke pelayan pasukan…');
    segerakSekarang(true);
  });

  /* ---------- Mula aplikasi & daftar pekerja perkhidmatan PWA ---------- */
  S = P.muat();
  semakHashJemputan();
  lukis();
  const l = S.laci, boleh = l && (l.jenis === 'pegawai' || l.jenis === 'kes' || l.jenis === 'segerak' || (K() && (l.jenis !== 'surat' || orangSurat())));
  if (boleh) bukaLaci(l.jenis, l); else S.laci = null;

  if (tetapanAwan.url && tetapanAwan.kod) segerakSekarang(false);
  setInterval(() => { if (!document.hidden && tetapanAwan.url && tetapanAwan.kod && navigator.onLine !== false) segerakSekarang(false); }, 6000);
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}
