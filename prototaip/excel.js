/* PENULIS EXCEL (.xlsx) KECIL
   Fail .xlsx ialah beberapa fail XML dalam satu ZIP. Di sini ZIP ditulis tanpa mampatan, jadi tiada pustaka luar diperlukan
   dan fail boleh dijana di telefon tanpa internet. */
(function (root, bina) {
  const api = bina();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Excel = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const ATAS = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  const NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const esc = s => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '')
    .replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const huruf = i => (i > 25 ? String.fromCharCode(64 + Math.floor(i / 26)) : '') + String.fromCharCode(65 + i % 26);

  /* Indeks gaya: 0 biasa, 1 tajuk, 2 kepala kelabu, 3 tengah, 4 kiri, 5 jumlah, 6 kepala kelabu menegak */
  const GAYA = ATAS + `<styleSheet xmlns="${NS}"><fonts count="4">${[[10], [16, 1], [12, 1], [10, 1]].map(([z, b]) =>
    `<font>${b ? '<b/>' : ''}<sz val="${z}"/><name val="Arial"/><family val="2"/></font>`).join('')}</fonts>
<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFD8D8D8"/><bgColor indexed="64"/></patternFill></fill></fills>
<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border>${['left', 'right', 'top', 'bottom'].map(s => `<${s} style="thin"><color auto="1"/></${s}>`).join('')}<diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="7">${[[0, 0, 0, 'left', 'center'], [1, 0, 0, 'center', 'center'], [2, 2, 1, 'center', 'center'], [0, 0, 1, 'center', 'center'], [0, 0, 1, 'left', 'center'], [3, 0, 1, 'center', 'center'], [3, 2, 1, 'center', 'center', 90]].map(([f, i, b, h, v, putar]) =>
    `<xf numFmtId="0" fontId="${f}" fillId="${i}" borderId="${b}" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="${h}" vertical="${v}"${putar ? ` textRotation="${putar}"` : ''} wrapText="1"/></xf>`).join('')}</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

  function sel(c, i, r) {
    const s = `<c r="${huruf(i)}${r}" s="${c.g || 0}"`;
    if (c.f) return `${s}><f>${esc(c.f)}</f><v>${+c.v || 0}</v></c>`;
    if (typeof c.v === 'number') return `${s}><v>${c.v}</v></c>`;
    return c.v ? `${s} t="inlineStr"><is><t xml:space="preserve">${esc(c.v)}</t></is></c>` : s + '/>';
  }
  /* Lebar dan tinggi diberi dalam piksel, seperti dalam Google Sheet */
  function helaian(h) {
    const beku = h.beku && /^([A-Z]+)(\d+)$/.exec(h.beku);
    const pane = beku ? `<pane xSplit="${beku[1].charCodeAt(0) - 65}" ySplit="${beku[2] - 1}" topLeftCell="${h.beku}" activePane="bottomRight" state="frozen"/>` : '';
    return ATAS + `<worksheet xmlns="${NS}"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView workbookViewId="0" showGridLines="0">${pane}</sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"/>
<cols>${h.lajur.map((px, i) => `<col min="${i + 1}" max="${i + 1}" width="${((px - 5) / 7).toFixed(2)}" customWidth="1"/>`).join('')}</cols>
<sheetData>${h.baris.map((b, r) => `<row r="${r + 1}" ht="${b.t * 0.75}" customHeight="1">${b.sel.map((c, i) => sel(c, i, r + 1)).join('')}</row>`).join('')}</sheetData>
${h.cantum.length ? `<mergeCells count="${h.cantum.length}">${h.cantum.map(c => `<mergeCell ref="${c}"/>`).join('')}</mergeCells>` : ''}
<printOptions horizontalCentered="1"/><pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>`;
  }

  /* ---------- ZIP tanpa mampatan ---------- */
  const JADUAL = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  function crc(b) { let c = 0xffffffff; for (const x of b) c = JADUAL[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
  function zip(fail) {
    const t = new TextEncoder(), bahagian = [], pusat = [];
    let letak = 0;
    const rekod = (tanda, medan) => {                                  // medan: [bait, nilai]
      const b = new Uint8Array(4 + medan.reduce((n, m) => n + m[0], 0)), d = new DataView(b.buffer);
      d.setUint32(0, tanda, true);
      let i = 4;
      for (const [z, v] of medan) { z === 2 ? d.setUint16(i, v, true) : d.setUint32(i, v, true); i += z; }
      return b;
    };
    for (const [nama, teks] of fail) {
      const n = t.encode(nama), isi = t.encode(teks), c = crc(isi);
      /* UTF-8, tanpa mampatan, tarikh tetap 1/1/2026: fail yang sama sentiasa menghasilkan bait yang sama */
      const sama = [[2, 20], [2, 0x800], [2, 0], [2, 0], [2, 0x5c21], [4, c], [4, isi.length], [4, isi.length], [2, n.length], [2, 0]];
      const kepala = rekod(0x04034b50, sama);
      pusat.push(rekod(0x02014b50, [[2, 20], ...sama, [2, 0], [2, 0], [2, 0], [4, 0], [4, letak]]), n);
      bahagian.push(kepala, n, isi);
      letak += kepala.length + n.length + isi.length;
    }
    const saiz = pusat.reduce((n, b) => n + b.length, 0);
    const semua = [...bahagian, ...pusat, rekod(0x06054b50, [[2, 0], [2, 0], [2, fail.length], [2, fail.length], [4, saiz], [4, letak], [2, 0]])];
    const keluar = new Uint8Array(semua.reduce((n, b) => n + b.length, 0));
    let i = 0;
    for (const b of semua) { keluar.set(b, i); i += b.length; }
    return keluar;
  }

  function buat(buku) {
    const jenis = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
    return zip([
      ['[Content_Types].xml', ATAS + `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${jenis}sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${jenis}styles+xml"/>${buku.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${jenis}worksheet+xml"/>`).join('')}</Types>`],
      ['_rels/.rels', ATAS + `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
      ['xl/workbook.xml', ATAS + `<workbook xmlns="${NS}" xmlns:r="${REL}"><sheets>${buku.map((h, i) => `<sheet name="${esc(h.nama)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets><definedNames>${buku.map((h, i) => `<definedName name="_xlnm.Print_Titles" localSheetId="${i}">'${esc(h.nama)}'!$1:$${h.ulang}</definedName>`).join('')}</definedNames></workbook>`],
      ['xl/_rels/workbook.xml.rels', ATAS + `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${buku.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${REL}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${buku.length + 1}" Type="${REL}/styles" Target="styles.xml"/></Relationships>`],
      ['xl/styles.xml', GAYA],
      ...buku.map((h, i) => [`xl/worksheets/sheet${i + 1}.xml`, helaian(h)])
    ]);
  }
  return { buat };
});
