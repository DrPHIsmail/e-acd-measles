/* PENULIS PDF KECIL
   Cukup untuk surat A4: teks, garis, kotak dan perenggan, dengan fon yang sudah ada dalam setiap pembaca PDF.
   Tiada pustaka luar, jadi surat boleh dijana di telefon tanpa internet. */
(function (root, bina) {
  const api = bina();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Pdf = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const LEBAR = 595.28, TINGGI = 841.89;                               // A4 dalam unit pt

  /* Lebar aksara 32 hingga 126 bagi setiap fon (jadual piawai AFM). "500*10" bermaksud 500 diulang 10 kali. */
  const FON = {
    T: ['Times-Roman', '250 333 408 500 500 833 778 180 333 333 500 564 250 333 250 278 500*10 278 278 564*3 444 921 722 667 667 722 611 556 722 722 333 389 722 611 889 722 722 556 722 667 556 611 722 722 944 722 722 611 333 278 333 469 500 333 444 500 444 500 444 333 500 500 278 278 500 278 778 500*4 333 389 278 500 500 722 500 500 444 480 200 480 541'],
    TB: ['Times-Bold', '250 333 555 500 500 1000 833 278 333 333 500 570 250 333 250 278 500*10 333 333 570*3 500 930 722 667 722 722 667 611 778 778 389 500 778 667 944 722 778 611 778 722 556 667 722 722 1000 722 722 667 333 278 333 581 500 333 500 556 444 556 444 333 500 556 278 333 556 278 833 556 500 556 556 444 389 333 556 500 722 500 500 444 394 220 394 520'],
    TI: ['Times-Italic', '250 333 420 500 500 833 778 214 333 333 500 675 250 333 250 278 500*10 333 333 675*3 500 920 611 611 667 722 611 611 722 722 333 444 667 556 833 667 722 611 722 611 500 556 722 611 833 611 556 556 389 278 389 422 500 333 500 500 444 500 444 278 500 500 278 278 444 278 722 500*4 389 389 278 500 444 667 444 444 389 400 275 400 541'],
    H: ['Helvetica', '278 278 355 556 556 889 667 191 333 333 389 584 278 333 278 278 556*10 278 278 584*3 556 1015 667 667 722 722 667 611 778 722 278 500 667 556 833 722 778 667 778 722 667 611 722 667 944 667 667 611 278*3 469 556 333 556 556 500 556 556 278 556 556 222 222 500 222 833 556*4 333 500 278 556 500 722 500*3 334 260 334 584'],
    HB: ['Helvetica-Bold', '278 333 474 556 556 889 722 238 333 333 389 584 278 333 278 278 556*10 333 333 584*3 611 975 722*4 667 611 778 722 278 556 722 611 833 722 778 667 778 722 667 611 722 667 944 667 667 611 333 278 333 584 556 333 556 611 556 611 556 333 611 611 278 278 556 278 889 611*4 389 556 333 611 556 778 556 556 500 389 280 389 584']
  };
  const LUAS = Object.fromEntries(Object.entries(FON).map(([k, [, s]]) => [k, s.split(' ').flatMap(z => { const [n, b] = z.split('*'); return Array(+b || 1).fill(+n); })]));

  /* Fon ini hanya ada aksara Rumi. Tanda petik dan sengkang khas menjadi yang biasa, huruf bertanda menjadi huruf asasnya jika perlu, yang lain "?". */
  const kemas = s => String(s ?? '').normalize('NFC').replace(/[\u0300-\u036f]/g, '').replace(/[\u2018\u2019\u02bc\u2032]/g, "'").replace(/[\u201c\u201d\u2033]/g, '"')
    .replace(/[\u2010-\u2015\u2212]/g, '-').replace(/\u2026/g, '...').replace(/\s+/g, ' ');
  const asas = c => c.normalize('NFD').codePointAt(0);
  const cetak = k => k > 31 && k < 127;
  function kod(c) {
    const k = c.codePointAt(0);
    if (cetak(k) || (k > 160 && k < 256 && k !== 173)) return k;
    return cetak(asas(c)) ? asas(c) : 63;
  }
  const bolehTulis = s => [...kemas(s)].every(c => c === '?' || kod(c) !== 63);
  const lebarTeks = (s, f, saiz) => [...kemas(s)].reduce((n, c) => n + (LUAS[f][asas(String.fromCharCode(kod(c))) - 32] ?? 556), 0) * saiz / 1000;
  const petik = s => '(' + [...kemas(s)].map(kod).map(k => k === 40 || k === 41 || k === 92 ? '\\' + String.fromCharCode(k) : k < 127 ? String.fromCharCode(k) : '\\' + k.toString(8)).join('') + ')';
  const n2 = v => String(+v.toFixed(2));

  /* Satu halaman. Koordinat bermula di penjuru kiri atas, seperti pada skrin. Skala bawah 1 mengecilkan semua isinya. */
  function halaman(skala = 1) {
    const isi = skala === 1 ? [] : [`${n2(skala)} 0 0 ${n2(skala)} 0 ${n2(TINGGI * (1 - skala))} cm`];
    const lorek = ({ tebal = 0.6, putus = '', kelabu = 0 } = {}) => `${n2(kelabu)} G ${n2(tebal)} w [${putus}] 0 d`;
    const h = {
      isi,
      /* jajar: 0 kiri, 0.5 tengah, 1 kanan */
      teks(x, y, s, { f = 'T', saiz = 11, jajar = 0, kelabu = 0, putar = 0 } = {}) {
        const a = putar * Math.PI / 180, c = Math.cos(a), d = Math.sin(a), l = lebarTeks(s, f, saiz) * jajar;
        isi.push(`BT ${n2(kelabu)} g /${f} ${n2(saiz)} Tf ${[c, d, -d, c, x - l * c, TINGGI - y - l * d].map(n2).join(' ')} Tm ${petik(s)} Tj ET`);
      },
      garis(x1, y, x2, gaya) { isi.push(`${lorek(gaya)} ${n2(x1)} ${n2(TINGGI - y)} m ${n2(x2)} ${n2(TINGGI - y)} l S`); },
      kotak(x, y, lebar, tinggi, gaya) { isi.push(`${lorek(gaya)} ${n2(x)} ${n2(TINGGI - y - tinggi)} ${n2(lebar)} ${n2(tinggi)} re S`); },
      /* Kepingan: "teks", { t, f } untuk fon lain, atau { isi, l, utuh } untuk tempat kosong yang digaris. Memulangkan y baris seterusnya. */
      perenggan(x, y, lebar, kepingan, { f = 'T', saiz = 11, baris = saiz * 1.45, inden = 0, rata = true } = {}) {
        /* Satu perkataan = kepingan yang melekat tanpa ruang. Baris hanya dipecahkan di antara perkataan. */
        const kata = [];
        let baharu = true;
        const lekat = k => { if (baharu) kata.push([]); baharu = false; kata[kata.length - 1].push(k); };
        for (const r of kepingan) {
          const z = typeof r === 'string' ? { t: r } : r, fon = z.f || f, medan = 'isi' in z, t = kemas(medan ? z.isi : z.t);
          if (medan && !t.trim()) { lekat({ t: '', garis: true, l: z.l }); continue; }
          for (const s of z.utuh ? [t.trim()] : (medan ? t.trim() : t).split(/( )/)) {
            if (s === ' ') { baharu = true; continue; }
            let baki = s;
            while (baki) {                                             // perkataan yang lebih panjang daripada sebaris dipotong
              let p = baki.length;
              while (p > 1 && lebarTeks(baki.slice(0, p), fon, saiz) > lebar - inden) p--;
              lekat({ t: baki.slice(0, p), f: fon, garis: medan, l: lebarTeks(baki.slice(0, p), fon, saiz) });
              baki = baki.slice(p);
              if (baki) baharu = true;
            }
          }
        }
        const ruang = lebarTeks(' ', f, saiz), L = kata.map(k => k.reduce((n, s) => n + s.l, 0)), barisan = [[]];
        let guna = inden;
        kata.forEach((_, i) => {
          const b = barisan[barisan.length - 1];
          if (b.length && guna + ruang + L[i] > lebar + 0.01) { barisan.push([i]); guna = L[i]; }
          else { guna += (b.length ? ruang : 0) + L[i]; b.push(i); }
        });
        barisan.forEach((b, j) => {
          const mula = j ? 0 : inden, celah = b.length - 1, Y = y + j * baris;
          const jarak = rata && j < barisan.length - 1 && celah ? (lebar - mula - b.reduce((n, i) => n + L[i], 0)) / celah : ruang;
          let X = x + mula;
          b.forEach((i, m) => {
            const akhir = kata[i][kata[i].length - 1], depan = m < celah && kata[b[m + 1]][0], sambung = depan && akhir.t && akhir.garis && depan.t && depan.garis;
            for (const s of kata[i]) {
              if (s.t) h.teks(X, Y, s.t, { f: s.f, saiz });
              if (s.garis) h.garis(X, Y + 2.4, X + s.l + (s === akhir && sambung ? jarak : 0));   // garis bawah nama tidak terputus di antara perkataan
              X += s.l;
            }
            X += jarak;
          });
        });
        return y + barisan.length * baris;
      }
    };
    return h;
  }

  /* Objek: 1 katalog, 2 senarai halaman, kemudian fon, sepasang (halaman, isi) bagi setiap halaman, dan maklumat fail */
  function buat(semua, tajuk = '') {
    const fon = Object.entries(FON), mula = 3 + fon.length, info = mula + 2 * semua.length;
    const objek = [
      '<</Type/Catalog/Pages 2 0 R/Lang(ms)/ViewerPreferences<</DisplayDocTitle true>>>>',
      `<</Type/Pages/Kids[${semua.map((_, i) => mula + 2 * i + ' 0 R').join(' ')}]/Count ${semua.length}/MediaBox[0 0 ${LEBAR} ${TINGGI}]/Resources<</Font<<${fon.map(([k], i) => `/${k} ${3 + i} 0 R`).join('')}>>>>>>`,
      ...fon.map(([, [nama]]) => `<</Type/Font/Subtype/Type1/BaseFont/${nama}/Encoding/WinAnsiEncoding>>`),
      ...semua.flatMap((h, i) => { const s = h.isi.join('\n'); return [`<</Type/Page/Parent 2 0 R/Contents ${mula + 2 * i + 1} 0 R>>`, `<</Length ${s.length}>>stream\n${s}\nendstream`]; }),
      `<</Title${petik(tajuk)}>>`
    ];
    const letak = [];
    let s = '%PDF-1.4\n';
    objek.forEach((o, i) => { letak.push(s.length); s += `${i + 1} 0 obj\n${o}\nendobj\n`; });
    const xref = s.length;
    s += `xref\n0 ${objek.length + 1}\n0000000000 65535 f \n${letak.map(n => String(n).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<</Size ${objek.length + 1}/Root 1 0 R/Info ${info} 0 R>>\nstartxref\n${xref}\n%%EOF\n`;
    return Uint8Array.from(s, c => c.charCodeAt(0));                   // semua aksara ialah ASCII, jadi satu aksara satu bait
  }
  return { LEBAR, TINGGI, bolehTulis, lebarTeks, halaman, buat };
});
