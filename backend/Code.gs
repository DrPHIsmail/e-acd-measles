/**
 * ============================================================================
 * BACKEND SEGERAK AWAN e-ACD MEASLES (Google Apps Script Web App)
 * ============================================================================
 *
 * Cara pemasangan (sekali sahaja, ~1 minit):
 * 1. Buka Google Sheet operasi e-ACD Measles anda.
 * 2. Klik Extensions > Apps Script, tampal keseluruhan fail Code.gs ini dan simpan.
 * 3. Klik Deploy > New deployment > pilih jenis "Web app":
 *      - Execute as: Me
 *      - Who has access: Anyone
 * 4. Salin URL Web App (.../exec) dan masukkan ke dalam laci "Segerak pasukan"
 *    pada aplikasi web e-ACD Measles bersama Kod Akses Pasukan pilihan anda
 *    (sekurang-kurangnya 4 aksara).
 * 5. Sambungan pertama akan mengunci Kod Akses Pasukan (disimpan sebagai cincangan
 *    SHA-256 dalam ScriptProperties). Untuk menukar kod akses kemudian, jalankan
 *    fungsi tetapkanSemulaKodPasukan() di dalam editor Apps Script ini.
 */

const TAB_DASHBOARD = 'Dashboard_ACD';
const TAB_SEGERAK = 'eACD_Segerak';
const TAB_RINGKASAN = 'Ringkasan_Kes';
const TAB_RUMAH = 'Rekod_Rumah';
const TAB_GEJALA = 'Senarai_Bergejala';
const TAB_AUDIT = 'Log_Segerak';
const SAIZ_KERATAN = 40000; // di bawah had 50,000 aksara setiap sel Google Sheets

function doGet() {
  return jawab_({
    ok: true,
    perkhidmatan: 'e-ACD Measles Cloud Sync',
    versi: 4,
    masa: new Date().toISOString()
  });
}

function doPost(e) {
  const kunci = LockService.getScriptLock();
  if (!kunci.tryLock(15000)) {
    return jawab_({ ok: false, kod: 'SIBUK', ralat: 'Pelayan sedang memproses kemas kini rakan sepasukan. Cuba sebentar lagi.' });
  }
  try {
    const teks = (e && e.postData && e.postData.contents) || '';
    if (!teks) return jawab_({ ok: false, kod: 'KOSONG', ralat: 'Tiada muatan diterima.' });
    const minta = JSON.parse(teks);
    if (!sahkanKod_(minta.kod)) {
      return jawab_({ ok: false, kod: 'AKSES', ralat: 'Kod akses pasukan tidak sah.' });
    }
    const ss = dapatkanSpreadsheet_();
    const semasa = bacaNegeri_(ss);
    const masuk = minta.data && typeof minta.data === 'object' ? minta.data : { v: 4, kes: [], padamKes: {} };
    const gabung = gabungAwan_(semasa, masuk);
    simpanNegeri_(ss, gabung);
    kemasJadualLaporan_(ss, gabung);
    tulisAudit_(ss, minta, gabung);
    return jawab_({ ok: true, versi: 4, masa: new Date().toISOString(), data: gabung });
  } catch (err) {
    return jawab_({ ok: false, kod: 'RALAT', ralat: String(err && err.message ? err.message : err) });
  } finally {
    kunci.releaseLock();
  }
}

/**
 * Jalankan fungsi ini dari editor Apps Script jika anda mahu menetapkan semula
 * Kod Akses Pasukan (sambungan seterusnya dari aplikasi akan mengunci kod baharu).
 */
function tetapkanSemulaKodPasukan() {
  PropertiesService.getScriptProperties().deleteProperty('KOD_HASH_SHA256');
}

function cincangKod_(kod) {
  const bait = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, 'eacd-measles:' + String(kod || '').trim(), Utilities.Charset.UTF_8);
  return bait.map(function (b) { return ('0' + (b & 0xff).toString(16)).slice(-2); }).join('');
}

function sahkanKod_(kodMasuk) {
  const kod = String(kodMasuk || '').trim();
  if (kod.length < 4) return false;
  const props = PropertiesService.getScriptProperties();
  const simpanan = props.getProperty('KOD_HASH_SHA256');
  const cincang = cincangKod_(kod);
  if (!simpanan) {
    props.setProperty('KOD_HASH_SHA256', cincang);
    return true;
  }
  if (simpanan.length !== cincang.length) return false;
  var beza = 0;
  for (var i = 0; i < simpanan.length; i++) beza |= simpanan.charCodeAt(i) ^ cincang.charCodeAt(i);
  return beza === 0;
}

function dapatkanSpreadsheet_() {
  const aktif = SpreadsheetApp.getActiveSpreadsheet();
  if (aktif) return aktif;
  const id = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  if (id) return SpreadsheetApp.openById(id);
  throw new Error('Skrip ini perlu dipasang di dalam Google Sheet (Extensions > Apps Script) atau tetapkan SPREADSHEET_ID dalam Script Properties.');
}

function pastikanTab_(ss, nama, kepala) {
  var sh = ss.getSheetByName(nama);
  if (!sh) sh = ss.insertSheet(nama);
  if (kepala && sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, kepala.length).setValues([kepala]).setFontWeight('bold').setBackground('#0c4350').setFontColor('#ffffff');
    sh.setFrozenRows(1);
  }
  return sh;
}

function bacaNegeri_(ss) {
  const sh = pastikanTab_(ss, TAB_SEGERAK, ['Keratan', 'Data_JSON']);
  const barisAkhir = sh.getLastRow();
  if (barisAkhir < 2) return { v: 4, kes: [], padamKes: {} };
  const nilai = sh.getRange(2, 2, barisAkhir - 1, 1).getValues();
  const json = nilai.map(function (r) { return String(r[0] || ''); }).join('');
  if (!json) return { v: 4, kes: [], padamKes: {} };
  try {
    const d = JSON.parse(json);
    return d && Array.isArray(d.kes) ? { v: 4, kes: d.kes, padamKes: d.padamKes || {} } : { v: 4, kes: [], padamKes: {} };
  } catch (e) {
    return { v: 4, kes: [], padamKes: {} };
  }
}

function simpanNegeri_(ss, negeri) {
  const sh = pastikanTab_(ss, TAB_SEGERAK, ['Keratan', 'Data_JSON']);
  const json = JSON.stringify({ v: 4, kes: negeri.kes || [], padamKes: negeri.padamKes || {} });
  const baris = [];
  for (var i = 0; i < json.length; i += SAIZ_KERATAN) {
    baris.push([baris.length + 1, json.slice(i, i + SAIZ_KERATAN)]);
  }
  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 2).clearContent();
  if (baris.length) sh.getRange(2, 1, baris.length, 2).setValues(baris);
}

/* ---------- Enjin Gabungan Tanpa Konflik (sepadan dengan sync.js) ---------- */
function gabungSejarah_(a, b) {
  const peta = {};
  const senarai = (a || []).concat(b || []);
  for (var i = 0; i < senarai.length; i++) {
    var h = senarai[i];
    if (!h || !h.masa) continue;
    var k = [h.masa, h.status || '', h.nama || '', h.jawatan || '', h.kemas ? '1' : '0'].join('|');
    if (!peta[k]) peta[k] = h;
  }
  return Object.keys(peta).map(function (k) { return peta[k]; }).sort(function (x, y) {
    return String(x.masa).localeCompare(String(y.masa));
  });
}

function gabungRumah_(rA, pA, rB, pB) {
  rA = rA || {}; pA = pA || {}; rB = rB || {}; pB = pB || {};
  const rumah = {}, padamRumah = {}, kunciSet = {};
  [rA, rB, pA, pB].forEach(function (o) { Object.keys(o).forEach(function (k) { kunciSet[k] = true; }); });
  Object.keys(kunciSet).forEach(function (k) {
    const a = rA[k], b = rB[k];
    const tA = a ? (a.kemasKini || 1) : 0;
    const tB = b ? (b.kemasKini || 1) : 0;
    const tPadam = Math.max(pA[k] || 0, pB[k] || 0);
    const tRumah = Math.max(tA, tB);
    if (tPadam >= tRumah && tPadam > 0) {
      padamRumah[k] = tPadam;
    } else {
      const menang = JSON.parse(JSON.stringify(tA >= tB ? a : b));
      menang.kemasKini = tRumah || 1;
      if (a && b) menang.sejarah = gabungSejarah_(a.sejarah, b.sejarah);
      rumah[k] = menang;
    }
  });
  return { rumah: rumah, padamRumah: padamRumah };
}

function masaAktifKes_(k) {
  if (!k) return 0;
  var m = k.kemasKini || 1;
  (k.kawasan || []).forEach(function (w) { if ((w.kemasKini || 0) > m) m = w.kemasKini; });
  Object.keys(k.padamKawasan || {}).forEach(function (j) { if ((k.padamKawasan[j] || 0) > m) m = k.padamKawasan[j]; });
  Object.keys(k.rumah || {}).forEach(function (id) {
    var t = k.rumah[id].kemasKini || 0;
    if (t > m) m = t;
  });
  Object.keys(k.padamRumah || {}).forEach(function (id) {
    var t = k.padamRumah[id] || 0;
    if (t > m) m = t;
  });
  return m;
}

function gabungKawasanPenuh_(kA, kB, rumah) {
  const tKesA = (kA && kA.kemasKini) || 1, tKesB = (kB && kB.kemasKini) || 1;
  const utama = tKesA >= tKesB ? ((kA && kA.kawasan) || []) : ((kB && kB.kawasan) || []);
  const kedua = tKesA >= tKesB ? ((kB && kB.kawasan) || []) : ((kA && kA.kawasan) || []);
  const pA = (kA && kA.padamKawasan) || {}, pB = (kB && kB.padamKawasan) || {};
  const petaA = {}, petaB = {}, jalanRumah = {}, dilihat = {}, urutan = [];
  ((kA && kA.kawasan) || []).forEach(function (w) { if (w && w.jalan) petaA[w.jalan] = w; });
  ((kB && kB.kawasan) || []).forEach(function (w) { if (w && w.jalan) petaB[w.jalan] = w; });
  Object.keys(rumah || {}).forEach(function (id) { if (rumah[id].jalan) jalanRumah[rumah[id].jalan] = true; });
  utama.concat(kedua).forEach(function (w) {
    if (w && w.jalan && !dilihat[w.jalan]) { dilihat[w.jalan] = true; urutan.push(w.jalan); }
  });
  Object.keys(pA).concat(Object.keys(pB)).forEach(function (j) {
    if (j && !dilihat[j]) { dilihat[j] = true; urutan.push(j); }
  });
  const kawasan = [], padamKawasan = {};
  urutan.forEach(function (jalan) {
    const wA = petaA[jalan], wB = petaB[jalan];
    const tA = wA ? (wA.kemasKini || tKesA) : 0;
    const tB = wB ? (wB.kemasKini || tKesB) : 0;
    const tW = Math.max(tA, tB);
    const tPadam = Math.max(pA[jalan] || 0, pB[jalan] || 0);
    if (tPadam >= tW && tPadam > 0 && !jalanRumah[jalan]) {
      padamKawasan[jalan] = tPadam;
    } else if (wA || wB) {
      const menang = JSON.parse(JSON.stringify(tA >= tB ? wA : wB));
      menang.kemasKini = tW || 1;
      kawasan.push(menang);
    }
  });
  return { kawasan: kawasan, padamKawasan: padamKawasan };
}

function gabungSatuKes_(a, b) {
  if (!a) return JSON.parse(JSON.stringify(b));
  if (!b) return JSON.parse(JSON.stringify(a));
  const tA = a.kemasKini || 1, tB = b.kemasKini || 1;
  const asas = JSON.parse(JSON.stringify(tA >= tB ? a : b));
  const idKanonik = a.id <= b.id ? a.id : b.id;
  const g = gabungRumah_(a.rumah, a.padamRumah, b.rumah, b.padamRumah);
  const kw = gabungKawasanPenuh_(a, b, g.rumah);
  asas.id = idKanonik;
  asas.kemasKini = Math.max(tA, tB) + (a.id !== b.id ? 1 : 0);
  asas.rumah = g.rumah;
  asas.padamRumah = g.padamRumah;
  asas.kawasan = kw.kawasan;
  asas.padamKawasan = kw.padamKawasan;
  asas.draf = {};
  delete asas.contoh;
  return asas;
}

function normalNo_(no) {
  return String(no || '').trim().toUpperCase().replace(/\s+/g, ' ');
}

function gabungAwan_(semasa, masuk) {
  const petaS = {}, petaM = {}, semuaId = {};
  (semasa.kes || []).filter(function (k) { return !k.contoh; }).forEach(function (k) { petaS[k.id] = k; semuaId[k.id] = true; });
  (masuk.kes || []).filter(function (k) { return !k.contoh; }).forEach(function (k) { petaM[k.id] = k; semuaId[k.id] = true; });
  Object.keys(semasa.padamKes || {}).forEach(function (id) { semuaId[id] = true; });
  Object.keys(masuk.padamKes || {}).forEach(function (id) { semuaId[id] = true; });

  const mentah = [], padamKes = {};
  Object.keys(semuaId).forEach(function (id) {
    const kS = petaS[id], kM = petaM[id];
    const tPadam = Math.max((semasa.padamKes && semasa.padamKes[id]) || 0, (masuk.padamKes && masuk.padamKes[id]) || 0);
    const tHidup = Math.max(masaAktifKes_(kS), masaAktifKes_(kM));
    if (tPadam >= tHidup && tPadam > 0) padamKes[id] = tPadam;
    else if (kS || kM) mentah.push(gabungSatuKes_(kS, kM));
  });

  const ikutNo = {}, kes = [];
  mentah.forEach(function (k) {
    const no = normalNo_(k.no);
    if (!no) { kes.push(k); return; }
    if (!ikutNo[no]) {
      ikutNo[no] = k;
    } else {
      const sedia = ikutNo[no];
      const digabung = gabungSatuKes_(sedia, k);
      const kalah = sedia.id === digabung.id ? k.id : sedia.id;
      if (kalah !== digabung.id) padamKes[kalah] = Math.max(padamKes[kalah] || 0, masaAktifKes_(digabung) + 1);
      ikutNo[no] = digabung;
    }
  });
  Object.keys(ikutNo).forEach(function (no) { kes.push(ikutNo[no]); });

  kes.sort(function (x, y) { return (y.kemasKini || 0) - (x.kemasKini || 0); });
  return { v: 4, kes: kes, padamKes: padamKes };
}

/* ---------- Sanitasi sel & Laporan Langsung Google Sheets ---------- */
function selSelamat_(v) {
  if (v === null || v === undefined) return '';
  if (typeof v === 'number') return v;
  const s = String(v);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function adaGejala_(g) {
  return !!(g && (g.demam || g.ruam || g.vesikel || g.selesema || g.batuk || g.mata));
}

function tulisJadual_(sh, kepala, baris) {
  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, kepala.length).clearContent();
  if (baris.length) {
    const selamat = baris.map(function (r) { return r.map(selSelamat_); });
    sh.getRange(2, 1, selamat.length, kepala.length).setValues(selamat);
  }
}

function kemasJadualLaporan_(ss, negeri) {
  const kRingkasan = ['No. Kes', 'Jenis', 'PKD', 'Lokaliti', 'Tarikh Notifikasi', 'Tarikh Daftar', 'Tarikh Ruam', 'Klinik Rujukan', 'Jumlah Rumah Direkod', 'Berjaya Dimasuki', 'Berkunci / Enggan', 'Kosong', 'Bil. Bergejala'];
  const kRumah = ['No. Kes', 'Lokaliti', 'Jalan / Blok', 'No. Rumah', 'Status ACD', 'Ketua Keluarga', 'No. HP', 'Bil. Dewasa', 'Bil. Kanak-kanak', 'Bil. Bergejala', 'Catatan', 'Pegawai Terakhir', 'Masa Lawatan'];
  const kGejala = ['No. Kes', 'Lokaliti', 'Nama', 'Kategori', 'Umur / Tarikh Lahir', 'Alamat', 'No. HP', 'Gejala', 'Suhu (°C)', 'Arahan Sampel', 'Tarikh Arahan', 'Rujukan', 'Dos MMR'];

  const shR = pastikanTab_(ss, TAB_RINGKASAN, kRingkasan);
  const shH = pastikanTab_(ss, TAB_RUMAH, kRumah);
  const shG = pastikanTab_(ss, TAB_GEJALA, kGejala);

  const bRingkasan = [], bRumah = [], bGejala = [];
  const SENARAI_G = [['demam', 'Demam'], ['ruam', 'Ruam makulopapular'], ['vesikel', 'Ruam makulovesikular'], ['selesema', 'Selesema'], ['batuk', 'Batuk'], ['mata', 'Mata merah']];

  (negeri.kes || []).forEach(function (k) {
    const senaraiRumah = Object.keys(k.rumah || {}).map(function (id) { return k.rumah[id]; }).filter(function (x) { return !!x.status; });
    var berjaya = 0, berkunci = 0, kosong = 0, jumSakit = 0;

    senaraiRumah.forEach(function (x) {
      if (x.status === 'BERJAYA') berjaya++;
      else if (x.status === 'KOSONG') kosong++;
      else berkunci++;

      const orangSemua = (x.orang || []).concat(x.anak || []);
      const sakitRumah = x.status === 'BERJAYA' && x.adaGejala ? orangSemua.filter(function (o) { return adaGejala_(o.gejala); }) : [];
      jumSakit += sakitRumah.length;
      const bilDewasa = x.status === 'BERJAYA' ? Math.max(x.dewasa || 0, (x.orang || []).length) : '';
      const bilKanak = x.status === 'BERJAYA' ? (x.anak || []).length : '';
      const akhir = (x.sejarah || [])[(x.sejarah || []).length - 1] || {};
      const pegawai = [akhir.nama, akhir.jawatan].filter(Boolean).join(' ');

      bRumah.push([k.no, k.lokaliti, x.jalan, x.no, x.status, x.ketua || '', x.tel || '', bilDewasa, bilKanak, x.status === 'BERJAYA' ? sakitRumah.length : '', x.catatan || '', pegawai, akhir.masa || '']);

      sakitRumah.forEach(function (o) {
        const ialahAnak = 'mykid' in o;
        const g = o.gejala || {};
        const teksG = SENARAI_G.filter(function (q) { return g[q[0]]; }).map(function (q) {
          return q[1] + (g[q[0] + 'Mula'] ? ' (' + g[q[0] + 'Mula'] + ')' : '');
        }).join(', ');
        bGejala.push([
          k.no, k.lokaliti, o.nama || 'Tanpa nama', ialahAnak ? 'Kanak-kanak' : 'Dewasa',
          ialahAnak ? (o.lahir || '') : (o.umur ? o.umur + ' tahun' : ''),
          [x.no, x.jalan, k.lokaliti].filter(Boolean).join(', '), x.tel || '',
          teksG, g.suhu || '', g.sampel || '', g.sampelTarikh || '', g.rujuk || '',
          o.dos === null || o.dos === undefined ? '' : String(o.dos)
        ]);
      });
    });

    bRingkasan.push([k.no, k.jenis, k.pkd || '', k.lokaliti, k.notifikasi, k.daftar, k.ruam || '', k.klinik || '', senaraiRumah.length, berjaya, berkunci, kosong, jumSakit]);
  });

  tulisJadual_(shR, kRingkasan, bRingkasan);
  tulisJadual_(shH, kRumah, bRumah);
  tulisJadual_(shG, kGejala, bGejala);
  pastikanDashboard_(ss);
}

/* Cipta tab Dashboard_ACD berformula secara automatik jika belum wujud pada Google Sheet baharu (tanpa menimpa format sedia ada) */
function pastikanDashboard_(ss) {
  if (ss.getSheetByName(TAB_DASHBOARD)) return;
  const sh = ss.insertSheet(TAB_DASHBOARD, 0);
  sh.setHiddenGridlines(true);
  sh.getRange('A1').setValue('DASHBOARD OPERASI LAPANGAN e-ACD MEASLES');
  sh.getRange('A2').setFormula('="SESI AKTIF: "&COUNTA(Ringkasan_Kes!A2:A)&" LOKALITI   |   PETUGAS AKTIF: "&COUNTUNIQUE(Rekod_Rumah!L2:L)&" ORANG"');
  sh.getRange('A4:L6').setValues([
    ['RUMAH DILAWATI', '', 'BERJAYA DIMASUKI', '', 'BERKUNCI / ENGGAN', '', 'KOSONG / TERBIAR', '', 'PENDUDUK DISARING', '', 'INDIVIDU BERGEJALA', ''],
    ['=SUM(Ringkasan_Kes!I2:I)', '', '=SUM(Ringkasan_Kes!J2:J)', '', '=SUM(Ringkasan_Kes!K2:K)', '', '=SUM(Ringkasan_Kes!L2:L)', '', '=SUM(Rekod_Rumah!H2:H)+SUM(Rekod_Rumah!I2:I)', '', '=SUM(Ringkasan_Kes!M2:M)', ''],
    ['=COUNTUNIQUE(Rekod_Rumah!C2:C)&" jalan / blok"', '', '="Kadar masuk: "&TEXT(IF(A5=0,0,C5/A5),"0.0%")', '', '="Berkunci: "&COUNTIF(Rekod_Rumah!E2:E,"BERKUNCI")&" | Enggan: "&COUNTIF(Rekod_Rumah!E2:E,"ENGGAN")', '', '=TEXT(IF(A5=0,0,G5/A5),"0.0%")&" daripada lawatan"', '', '="Dewasa: "&SUM(Rekod_Rumah!H2:H)&" | Kanak-kanak: "&SUM(Rekod_Rumah!I2:I)', '', '="Arahan sampel (Ya): "&COUNTIF(Senarai_Bergejala!J2:J,"YA")', '']
  ]);
}

function tulisAudit_(ss, minta, gabung) {
  const kAudit = ['Masa', 'Nama Pegawai', 'Jawatan', 'Tempat Bertugas', 'ID Peranti', 'Bil. Kes Aktif', 'Jumlah Rumah'];
  const sh = pastikanTab_(ss, TAB_AUDIT, kAudit);
  const p = minta.pegawai || {};
  const jumRumah = (gabung.kes || []).reduce(function (n, k) { return n + Object.keys(k.rumah || {}).length; }, 0);
  sh.appendRow([new Date().toISOString(), selSelamat_(p.nama || ''), selSelamat_(p.jawatan || ''), selSelamat_(p.tempat || ''), selSelamat_(minta.peranti || ''), (gabung.kes || []).length, jumRumah]);
}

function jawab_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
