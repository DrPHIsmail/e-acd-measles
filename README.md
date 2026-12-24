# e-ACD Measles

Aplikasi web lapangan (**PWA Offline-First** + **Segerak Awan Berbilang Telefon**) untuk **Pengesanan Kes Aktif (Active Case Detection — ACD) Measles** bagi kes kanak-kanak dan dewasa.

## Ciri Utama Operasi

- **Peta Jalan Rumah ke Rumah (`Ikut rumah`)**: Pembahagian jalan/blok mengikut pasukan, susunan berjalan ganjil-genap automatik, serta penapis pantas (`Bergejala`, `Perlu MMR`, `Berkunci`, `Enggan`, `Belum dilawati`).
- **Jadual Imunisasi Kebangsaan & Peraturan Klinikal (`rules.js`)**:
  - Kiraan status MMR automatik daripada MyKid / tarikh lahir (Dos 1: 9 bulan, Dos 2: 12 bulan, tempoh tangguh 30 hari sebelum `Cicir`, kanak-kanak ≤7 tahun vs dewasa ≥8 tahun).
  - Semakan automatik kes definisi klinikal measles (demam + ruam makulopapular + batuk/selesema/konjunktivitis dalam julat tarikh wabak).
- **Eksport Tanpa Pustaka Luar (100% di dalam telefon walaupun luar talian)**:
  - **Fail Excel (`.xlsx`)**: Helaian `BORANG ACD MEASLES` (16 lajur A–P lengkap formula `SUM`) dan `LAMPIRAN 2` (19 lajur senarai bergejala).
  - **Salin Baris**: Format sedia tampal ke sel `A5` Google Sheet rasmi (dilindungi daripada suntikan formula).
  - **Lampiran 3 (`.pdf`)**: Pratonton & penjanaan surat A4 perintah pengambilan sampel (*masih ditanda sebagai Draf sehingga semakan undang-undang Seksyen 23/24 Akta 342 disahkan*).
- **PWA Luar Talian (`sw.js` & `manifest.webmanifest`)**: Boleh dipasang ke skrin utama telefon (*Add to Home Screen*) dan terus berfungsi di kawasan tiada liputan internet.
- **Segerak Awan Pasukan (`sync.js` + `backend/Code.gs`)**:
  - Gabungan automatik tanpa konflik (*per-house & per-case conflict-free merge*) antara beberapa telefon petugas.
  - Pautan jemputan satu klik (`#sambung=...`) untuk dikongsi dalam kumpulan WhatsApp pasukan ACD tanpa menyimpan kod akses di dalam repositori awam.
  - Sokongan eksport/gabung fail sandaran `.json` secara luar talian sepenuhnya.

## Struktur Projek

- `prototaip/` — Aplikasi web statik produksi (dihoskan terus ke akar laman GitHub Pages melalui GitHub Actions).
- `backend/Code.gs` & `backend/appsscript.json` — Kod backend Google Apps Script untuk disambungkan kepada Google Sheet operasi PKD.
- `ujian/` — Ujian unit (`rules.test.js`, `borang.test.js`, `surat.test.js`, `sync.test.js`) dan ujian pelayar penuh Playwright (`aliran.e2e.js`).
- `.github/workflows/pages.yml` — Aliran kerja CI/CD GitHub Actions yang menjalankan semua ujian unit sebelum menerbitkan aplikasi ke GitHub Pages.

## Persediaan Segerak Awan (Google Sheet + Apps Script)

1. Buka Google Sheet operasi e-ACD Measles anda.
2. Klik **Extensions > Apps Script**, gantikan kandungan `Code.gs` dengan isi fail `backend/Code.gs`, dan klik **Save**.
3. Klik **Deploy > New deployment** → pilih jenis **Web app**:
   - **Execute as**: `Me`
   - **Who has access**: `Anyone`
4. Salin URL Web App (`https://script.google.com/macros/s/.../exec`).
5. Buka laman web **e-ACD Measles**, klik ikon awan (**Segerak pasukan**) di penjuru kanan atas, masukkan URL Web App tersebut serta **Kod Akses Pasukan** pilihan anda (minimum 4 aksara), dan tekan **Simpan & segerak**.
6. Klik **Salin pautan pasukan** dan kongsikan pautan tersebut kepada anggota pasukan melalui WhatsApp — telefon mereka akan bersambung secara automatik sebaik pautan dibuka.

## Menjalankan Ujian

```bash
# Ujian unit (Node.js terbina dalam, tiada pakej luar diperlukan)
npm test

# Ujian aliran penuh pelayar (memerlukan Playwright)
npm run test:e2e
```
