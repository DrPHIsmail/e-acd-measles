/* LAPISAN SEGERAK AWAN (offline-first, berbilang peranti)
   Gabungan dibuat pada peringkat setiap kes dan setiap rumah menggunakan cap masa monotonik serta tanda padam (tombstone),
   supaya dua pasukan yang merekod rumah berlainan (atau luar talian) tidak menimpa data satu sama lain.
   Kes latihan (contoh: true) kekal tempatan sahaja dan tidak pernah dihantar ke awan. */
(function (root, bina) {
  const api = bina();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Segerak = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const KUNCI_TETAPAN = 'eacd-segerak-1';
  let masaAkhir = 0;

  function capMasa(kini = Date.now()) {
    masaAkhir = Math.max(kini, masaAkhir + 1);
    return masaAkhir;
  }

  const klon = o => JSON.parse(JSON.stringify(o));

  function idPeranti() {
    return 'p-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  }

  /* Gabung sejarah lawatan rumah tanpa pendua supaya rekod pagi dari telefon A kekal walaupun telefon B mengemas kini pada petang */
  function gabungSejarah(a = [], b = []) {
    const peta = new Map();
    for (const h of [...a, ...b]) {
      if (!h || !h.masa) continue;
      const kunci = [h.masa, h.status || '', h.nama || '', h.jawatan || '', h.kemas ? '1' : '0'].join('|');
      if (!peta.has(kunci)) peta.set(kunci, klon(h));
    }
    return [...peta.values()].sort((x, y) => String(x.masa).localeCompare(String(y.masa)));
  }

  function gabungRumah(rA = {}, pA = {}, rB = {}, pB = {}) {
    const rumah = {}, padamRumah = {};
    const semuaKunci = new Set([...Object.keys(rA), ...Object.keys(rB), ...Object.keys(pA), ...Object.keys(pB)]);
    for (const kunci of semuaKunci) {
      const a = rA[kunci], b = rB[kunci];
      const tA = a ? (a.kemasKini || 1) : 0;
      const tB = b ? (b.kemasKini || 1) : 0;
      const tPadam = Math.max(pA[kunci] || 0, pB[kunci] || 0);
      const tRumah = Math.max(tA, tB);
      if (tPadam >= tRumah && tPadam > 0) {
        padamRumah[kunci] = tPadam;
      } else {
        const menang = klon(tA >= tB ? a : b);
        menang.kemasKini = tRumah || 1;
        if (a && b) menang.sejarah = gabungSejarah(a.sejarah, b.sejarah);
        rumah[kunci] = menang;
      }
    }
    return { rumah, padamRumah };
  }

  function masaAktifKes(k) {
    if (!k) return 0;
    let m = k.kemasKini || 1;
    for (const x of Object.values(k.rumah || {})) if ((x.kemasKini || 0) > m) m = x.kemasKini;
    for (const t of Object.values(k.padamRumah || {})) if (t > m) m = t;
    return m;
  }

  /* Pastikan setiap jalan yang mempunyai rumah aktif tidak hilang daripada senarai kawasan */
  function gabungKawasan(utama = [], kedua = [], rumah = {}) {
    const hasil = klon(utama);
    const ada = new Set(hasil.map(w => w.jalan));
    const jalanRumah = new Set(Object.values(rumah).map(x => x.jalan).filter(Boolean));
    for (const w of kedua) {
      if (w.jalan && !ada.has(w.jalan) && jalanRumah.has(w.jalan)) {
        hasil.push(klon(w));
        ada.add(w.jalan);
      }
    }
    return hasil;
  }

  function gabungSatuKes(a, b) {
    if (!a) return klon(b);
    if (!b) return klon(a);
    const tA = a.kemasKini || 1, tB = b.kemasKini || 1;
    const asas = klon(tA >= tB ? a : b), lain = tA >= tB ? b : a;
    const { rumah, padamRumah } = gabungRumah(a.rumah, a.padamRumah, b.rumah, b.padamRumah);
    asas.kemasKini = Math.max(tA, tB);
    asas.rumah = rumah;
    asas.padamRumah = padamRumah;
    asas.kawasan = gabungKawasan(asas.kawasan, lain.kawasan, rumah);
    /* Draf sentiasa kekal milik peranti tempatan (a) sahaja */
    asas.draf = klon(a.draf || {});
    delete asas.contoh;
    return asas;
  }

  /* Bersihkan kes untuk dihantar ke awan: buang draf peribadi dan kes contoh latihan */
  function untukAwan(negeri) {
    const kes = (negeri.kes || []).filter(k => !k.contoh).map(k => {
      const bersih = klon(k);
      bersih.draf = {};
      bersih.kemasKini = bersih.kemasKini || 1;
      bersih.padamRumah = bersih.padamRumah || {};
      for (const x of Object.values(bersih.rumah || {})) x.kemasKini = x.kemasKini || 1;
      return bersih;
    });
    return { v: 4, kes, padamKes: klon(negeri.padamKes || {}) };
  }

  /* Gabungkan keadaan tempatan (termasuk draf & UI tempatan) dengan muatan awan */
  function gabungNegeri(tempatan, awan, pilihan = {}) {
    const hasil = klon(tempatan);
    const latihan = (hasil.kes || []).filter(k => k.contoh);
    const tPeta = new Map((hasil.kes || []).filter(k => !k.contoh).map(k => [k.id, k]));
    const aPeta = new Map(((awan && awan.kes) || []).filter(k => !k.contoh).map(k => [k.id, k]));
    const padamKes = {};
    const semuaPadam = { ...(hasil.padamKes || {}), ...((awan && awan.padamKes) || {}) };

    const semuaId = new Set([...tPeta.keys(), ...aPeta.keys(), ...Object.keys(semuaPadam)]);
    const kesAktif = [];

    for (const id of semuaId) {
      const kT = tPeta.get(id), kA = aPeta.get(id);
      const tPadam = Math.max(hasil.padamKes?.[id] || 0, awan?.padamKes?.[id] || 0);
      const tHidup = Math.max(masaAktifKes(kT), masaAktifKes(kA));
      if (tPadam >= tHidup && tPadam > 0) {
        padamKes[id] = tPadam;
      } else if (kT || kA) {
        kesAktif.push(gabungSatuKes(kT, kA));
      }
    }

    /* Susun ikut kes terbaharu didaftar / dikemas kini, kekalkan urutan stabil */
    const urutanAsal = new Map((hasil.kes || []).map((k, i) => [k.id, i]));
    kesAktif.sort((x, y) => {
      const ix = urutanAsal.has(x.id) ? urutanAsal.get(x.id) : -1;
      const iy = urutanAsal.has(y.id) ? urutanAsal.get(y.id) : -1;
      if (ix === -1 && iy === -1) return (y.kemasKini || 0) - (x.kemasKini || 0);
      if (ix === -1) return -1;
      if (iy === -1) return 1;
      return ix - iy;
    });

    /* Jika awan sudah mempunyai kes operasi sebenar, buang kes latihan supaya tidak mengelirukan petugas */
    const kekalLatihan = pilihan.kekalLatihan || (!kesAktif.length && !(awan && (awan.kes || []).length));
    hasil.kes = kekalLatihan ? [...kesAktif, ...latihan] : kesAktif;
    hasil.padamKes = padamKes;
    if (hasil.ui?.kes && !hasil.kes.some(k => k.id === hasil.ui.kes)) hasil.ui.kes = '';
    return hasil;
  }

  /* Pautan jemputan pasukan (#sambung=...) menggunakan pengekodan Base64URL UTF-8 tanpa mendedahkan kod ke pelayan hosting */
  function kodJemputan(url, kod) {
    const json = JSON.stringify({ u: String(url || '').trim(), k: String(kod || '').trim() });
    const b64 = typeof Buffer === 'function'
      ? Buffer.from(json, 'utf8').toString('base64')
      : btoa(Array.from(new TextEncoder().encode(json), b => String.fromCharCode(b)).join(''));
    return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function bacaJemputan(s) {
    try {
      const b64 = String(s || '').trim().replace(/-/g, '+').replace(/_/g, '/');
      const pad = b64 + '==='.slice((b64.length + 3) % 4);
      const json = typeof Buffer === 'function'
        ? Buffer.from(pad, 'base64').toString('utf8')
        : new TextDecoder().decode(Uint8Array.from(atob(pad), c => c.charCodeAt(0)));
      const d = JSON.parse(json);
      if (!d || typeof d.u !== 'string' || !/^https?:\/\//i.test(d.u.trim())) return null;
      return { url: d.u.trim(), kod: String(d.k || '').trim() };
    } catch (e) {
      return null;
    }
  }

  function muatTetapan(storan = typeof localStorage !== 'undefined' ? localStorage : null) {
    const lalai = { url: '', kod: '', peranti: idPeranti(), akhir: '', tunggu: false, ralat: '' };
    if (!storan) return lalai;
    try {
      const s = JSON.parse(storan.getItem(KUNCI_TETAPAN));
      return s && typeof s === 'object' ? { ...lalai, ...s, peranti: s.peranti || lalai.peranti } : lalai;
    } catch (e) {
      return lalai;
    }
  }

  function simpanTetapan(t, storan = typeof localStorage !== 'undefined' ? localStorage : null) {
    if (!storan) return false;
    try { storan.setItem(KUNCI_TETAPAN, JSON.stringify(t)); return true; } catch (e) { return false; }
  }

  /* Hantar & terima ke Web App Google Apps Script (Content-Type text/plain mengelak CORS preflight OPTIONS) */
  async function hantar(tetapan, negeri, pegawai, fetchFn = typeof fetch !== 'undefined' ? fetch : null) {
    if (!tetapan?.url) throw new Error('URL segerak belum ditetapkan.');
    if (!fetchFn) throw new Error('Rangkaian tidak tersedia.');
    const muatan = {
      tindakan: 'segerak',
      kod: tetapan.kod || '',
      peranti: tetapan.peranti || '',
      pegawai: pegawai ? { nama: pegawai.nama || '', jawatan: pegawai.jawatan || '', tempat: pegawai.tempat || '' } : {},
      data: untukAwan(negeri)
    };
    const res = await fetchFn(tetapan.url, {
      method: 'POST',
      redirect: 'follow',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(muatan)
    });
    if (!res.ok) throw Object.assign(new Error('Pelayan memulangkan HTTP ' + res.status), { status: res.status });
    const jawapan = await res.json();
    if (!jawapan || jawapan.ok !== true) {
      throw Object.assign(new Error(jawapan?.ralat || 'Segerak ditolak oleh pelayan.'), { kod: jawapan?.kod || 'RALAT' });
    }
    return jawapan;
  }

  return {
    KUNCI_TETAPAN,
    capMasa,
    idPeranti,
    gabungSejarah,
    gabungRumah,
    gabungSatuKes,
    untukAwan,
    gabungNegeri,
    kodJemputan,
    bacaJemputan,
    muatTetapan,
    simpanTetapan,
    hantar
  };
});
