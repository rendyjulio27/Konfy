# KONTEKS PROYEK: Sistem Terintegrasi ERP–SCM–CRM untuk Konfy

> **Untuk AI yang membaca file ini:** baca seluruh file ini sebelum mengerjakan apa pun.
> Semua keputusan di sini sudah disepakati kelompok. Jangan mengubah teknologi, struktur folder,
> nama tabel, atau aturan bisnis tanpa persetujuan pengguna. Jika ada yang tidak jelas atau tidak
> tertulis di sini, **tanyakan dulu, jangan mengarang**.

---

## 1. Tentang proyek

- **Mata kuliah:** Sistem Informasi Manajemen (SIM), tugas akhir kelompok 7, mahasiswa Bisnis Digital.
- **Tujuan tugas:** membangun produk **SaaS berbasis website** yang **mengintegrasikan ERP, SCM, dan CRM**
  untuk menyelesaikan masalah nyata mitra bisnis. Satu transaksi harus otomatis memperbarui ketiga modul.
- **Mitra:** **KONFY Shoescare** (konfyshoecare.id), jasa perawatan premium sepatu, tas, dan helm
  berbasis website di Tembalang, Semarang. Slogan: *"Walk in Confidence"*.
- **Skala usaha:** rintisan (soft launch Juni 2026, grand launch Agustus 2026), 5 staf
  (1 superadmin/owner operasional, 1 kreatif & marketing, 3 teknisi yang merangkap kurir),
  rata-rata nilai transaksi ± Rp53.600.

## 2. Masalah & solusi (ringkasan analisis)

**Kondisi sekarang (as-is):** sisi pelanggan **sudah digital**. Pemesanan, pembayaran otomatis, live tracking,
data pelanggan, poin, promo, dan komisi staff sudah berjalan di website Konfy (dibuat engineer eksternal).
Yang **masih manual** adalah stok bahan dan keuangan:

| Masalah | Dampak |
|---|---|
| Stok dicatat di 3 tempat (Excel, buku, label wadah); menu Inventori di website diisi manual & tidak terhubung ke pesanan | Tidak ada angka stok yang pasti |
| Pemakaian bahan per pesanan tidak tercatat | HPP tidak diketahui |
| Belanja bahan berdasarkan perkiraan | Waktu & jumlah belanja tidak terukur |
| Nota belanja hanya difoto, tidak jadi catatan biaya | Biaya terpisah dari penjualan |
| Dashboard hanya menampilkan omzet, bukan laba | Owner menghitung laba manual tiap akhir bulan |
| HPP per layanan tidak dihitung | Harga pernah salah hitung, margin tergerus |

**Solusi:** bangun **modul SCM (stok & pengadaan)** dan **modul ERP (keuangan)** yang baru, lalu hubungkan
ke **CRM** (pesanan & pelanggan) sehingga setiap pesanan otomatis memotong stok dan menghitung HPP serta laba.

Rujukan visual lengkap ada di board FigJam kelompok (bagian 1–8):
https://www.figma.com/board/gdN5yFCXNPm8X7VI98m6Py

## 3. Teknologi (DIKUNCI)

> PIC Tugas 1 boleh menyempurnakan pilihan ini **satu kali** sebelum orang lain mulai.
> Setelah kerangka project ada di repo, pilihan ini **tidak boleh diubah**.

- **Hosting:** Cloudflare (paket gratis, sesuai permintaan owner: "kalau bisa pakai hostingan gratis").
- **Backend/API:** Cloudflare Workers + **Hono**.
- **Database:** **Cloudflare D1** (SQLite). Skema di `db/schema.sql`, data contoh di `db/seed.sql`.
- **Frontend:** **React + Vite + Tailwind CSS**, disajikan sebagai static assets dari Worker yang sama.
- **Bahasa:** TypeScript.
- **Repo:** GitHub `rendyjulio27/Konfy_Kelompok_7_SIM` (dulu `rendyjulio27/Konfy`).

## 4. Struktur folder

```
/
├── CLAUDE.md              ← file ini
├── db/
│   ├── schema.sql         ← skema database (Tugas 1)
│   └── seed.sql           ← data contoh (Tugas 1)
├── src/
│   ├── server/
│   │   ├── shared/        ← koneksi DB, tipe data bersama, helper (Tugas 1)
│   │   ├── crm/           ← API modul CRM (Tugas 5)
│   │   ├── scm/           ← API modul SCM (Tugas 4)
│   │   ├── erp/           ← API modul ERP (Tugas 3)
│   │   ├── integrasi/     ← penghubung antar modul (Tugas 6)
│   │   └── toko/          ← API publik website pelanggan, /api/toko (tahap website)
│   └── web/
│       ├── components/    ← komponen UI bersama + tema brand (Tugas 1)
│       ├── crm/           ← halaman modul CRM (Tugas 5)
│       ├── scm/           ← halaman modul SCM (Tugas 4)
│       ├── erp/           ← halaman modul ERP (Tugas 3)
│       └── toko/          ← website pelanggan di `/` (tahap website); panel admin di `/admin`
├── public/                ← robots.txt, _headers (noindex), aset brand website (public/toko/)
└── docs/                  ← catatan, rencana SaaS (Tugas 2), hasil uji integrasi (Tugas 6)
```

**Aturan:** setiap orang **hanya mengubah folder tugasnya sendiri**. Jika butuh perubahan di `shared/`,
`components/`, atau `db/schema.sql`, beri tahu PIC Tugas 1 dulu.

## 5. Pembagian tugas & urutan

| No | Tugas | PIC | Mulai setelah |
|---|---|---|---|
| 1 | Setup kerangka project + desain database & tampilan (UI) | _(isi nama)_ | Langsung |
| 2 | Rencana potensi SaaS | Rafan | Langsung |
| 3 | Bangun modul ERP | _(isi nama)_ | Tugas 1 selesai |
| 4 | Bangun modul SCM | _(isi nama)_ | Tugas 1 selesai |
| 5 | Bangun modul CRM | _(isi nama)_ | Tugas 1 selesai |
| 6 | Hubungkan ERP, SCM & CRM | Rafan | Tugas 3, 4, 5 selesai |

Anggota kelompok: Pandu, Rafan Zahir Riza, Timur Ahmad, Rendy Julio L Tobing, Genico Ridho Sakti P.

**Tahap akhir (setelah Tugas 6): website Konfy** (sisi pelanggan + tampilan admin, lalu deploy).
Keputusan dan urutan kerjanya ada di **`docs/rencana-website.md`**. Baca file itu sebelum mengerjakan bagian website.

**Git:** setiap tugas di branch sendiri (`fitur-db-ui`, `fitur-erp`, `fitur-scm`, `fitur-crm`, `fitur-integrasi`).
Selalu `pull` dari `main` sebelum mulai. Gabungkan ke `main` lewat Pull Request.

## 6. Data layanan Konfy (dari website & sistem internal)

| Layanan | Harga | Durasi | Kategori barang |
|---|---|---|---|
| Fast Clean (upper & midsole) | Rp35.000 | 48 jam | Sepatu |
| Deep Cleaning (luar & dalam, termasuk insole & tali) | Rp60.000 | 96 jam | Sepatu |
| (1 DAY) Deep Cleaning | Rp70.000 | 24 jam | Sepatu |
| Premium Suede Treatment | Rp70.000 | 96 jam | Sepatu |
| Sandal Cleaning | Rp35.000 | – | Sepatu |
| Bag (Deep Cleaning Tas) | Rp65.000 | – | Tas |
| Paket Hemat (4 pasang Deep Cleaning) | Rp198.000 | 96 jam | Paket |

- Biaya layanan per pesanan: **Rp1.000**. Ongkir pickup saat ini gratis.
- Tingkat kotor per pesanan: **Mild / Regular / Hard**.
- Kategori barang di sistem Konfy: Sepatu, Tas, Topi, Helm.
- Pembayaran: QRIS, GoPay, OVO, DANA, Virtual Account (payment gateway). Pembayaran dilakukan **di awal**.
- Diskon bisa berasal dari: kode promo, voucher member, kode referral staff.
- Tahapan pesanan di sistem Konfy:
  **Pesanan Masuk → Tugaskan Kurir → Inspeksi Sepatu → Tugaskan Technician → Packing → Selesai / Dibatalkan**
- Garansi: gratis cuci ulang 1 kali.

## 7. Aturan bisnis (WAJIB diikuti)

### 7.1 Pemicu integrasi
- **Pembayaran terverifikasi** → ERP mencatat **pendapatan bersih** (harga − diskon/voucher/referral + biaya layanan).
- **Pesanan masuk tahap Packing** → SCM **memotong stok** sesuai resep layanan, **dan** ERP **menghitung HPP** pesanan.
  (Dipilih tahap Packing karena treatment pasti sudah selesai dan tahap ini sudah ada di sistem Konfy.)
- **Pesanan dibatalkan sebelum Packing** → stok tidak dipotong; pendapatan dibatalkan (refund).
- **Klaim cuci ulang (garansi)** → bahan dipotong lagi; ERP mencatat sebagai **biaya garansi** (tanpa pendapatan).
- **Awal bulan** → komisi teknisi, kurir & dropper masuk ke ERP sebagai biaya operasional. Datanya dibaca dari tabel `komisi_staff` (lihat 10.1).

### 7.2 Tiga jenis bahan (SCM)
| Jenis | Contoh | Cara stok berkurang |
|---|---|---|
| **Cair** | Sabun formula Konfy, parfum antibakteri | Otomatis sesuai **takaran standar (ml)** di resep layanan |
| **Satuan** | Dust bag (tas kain), silica gel, label thermal | Otomatis **1 per pasang** |
| **Alat** | Sikat, apron, sarung tangan latex, printer thermal | **Tidak dipotong per pesanan**; dicatat sebagai biaya saat dibeli |

- Patokan owner: **1 liter sabun ≈ 20–40 pasang** tergantung layanan (≈ 25–50 ml per pasang).
  Takaran final **diisi owner** lewat menu Resep. Untuk data contoh, gunakan angka dalam rentang ini dan beri label "contoh".
- Pengali tingkat kotor (misalnya Hard ×1,5) bersifat **opsional**, default nonaktif.
- **Produksi batch:** sabun/parfum dibuat sendiri per batch (misalnya 1 L). Saat produksi dicatat, bahan baku
  (misalnya Aquadest) berkurang, formula jadi bertambah (ml), dan **modal per ml** dihitung.
- **Stock opname: DIHAPUS** atas permintaan owner (mitra). Tidak ada menu/fitur opname. Stok hanya berubah lewat
  saldo awal, pembelian, produksi batch, dan pemakaian pesanan/garansi (semua tercatat di `mutasi_stok`).
  Tabel `stock_opname` dan jenis mutasi `opname` tetap ada di skema tetapi **tidak dipakai**.
- **Status stok:** stok ≤ stok minimum → *Hampir Habis* + notifikasi; stok 0 → *Habis*.
- **Saran belanja** = rata-rata pemakaian per bulan × 2 bulan − sisa stok (owner belanja 2–3 bulan sekali).

### 7.3 Keuangan (ERP)
- **Pembelian bahan BUKAN biaya langsung.** Pembelian menambah **nilai persediaan** dan tercatat sebagai
  **uang keluar di arus kas**. Biaya bahan baru diakui sebagai **HPP saat bahan dipakai**. Ini mencegah
  biaya terhitung dua kali.
- HPP pesanan = Σ (jumlah bahan terpakai × harga/modal per satuan).
- Laba bersih = Pendapatan − HPP − Biaya operasional.
- Margin per layanan dibandingkan dengan **target margin dari owner**; beri peringatan jika di bawah target.

## 8. Rancangan modul

### Modul ERP: Keuangan (Tugas 3)
| Sub-menu | Fungsi |
|---|---|
| Ringkasan Keuangan | Pendapatan, HPP, biaya, laba bersih & margin; filter hari/bulan/kuartal |
| Pendapatan | Pemasukan per pesanan, otomatis dari CRM |
| HPP per Pesanan | Rincian bahan terpakai × harga → HPP & laba kotor tiap pesanan |
| Biaya Operasional | Otomatis: komisi staff & dropper. Manual: alat, iklan, lain-lain + foto nota |
| Arus Kas | Uang masuk vs keluar (termasuk pembelian bahan) |
| Laporan Laba-Rugi | Per periode, bisa diunduh (Excel/CSV) |
| Margin per Layanan | Harga, HPP rata-rata, margin %; peringatan & simulasi harga |

### Modul SCM: Stok & Pengadaan Bahan (Tugas 4)
| Sub-menu | Fungsi |
|---|---|
| Master Bahan | Nama, jenis (cair/satuan/alat), satuan, harga/modal per satuan, stok, stok minimum |
| Resep per Layanan | Takaran tiap bahan per layanan |
| Produksi Batch | Bahan baku → formula jadi, modal per ml |
| Pembelian & Supplier | Supplier/marketplace, item, jumlah, harga, foto nota → stok bertambah |
| Kartu Stok | Riwayat keluar-masuk per bahan |
| Peringatan Stok | Status otomatis + saran jumlah belanja |

### Modul CRM: Pesanan & Pelanggan (Tugas 5)
Sistem pesanan Konfy **sudah ada** di website mereka. Tugas modul CRM di proyek ini:
- Menyediakan data pesanan yang dipakai SCM & ERP: ID pesanan, tanggal, pelanggan, layanan, jumlah pasang,
  tingkat kotor, add-on, total bayar, diskon, voucher, kode referral, status.
- Menampilkan daftar pesanan, detail, status (sesuai tahapan di bagian 6), data pelanggan & riwayat.
- Bisa mengubah status pesanan (untuk simulasi alur, termasuk ke tahap Packing, Selesai, Dibatalkan, Cuci ulang).
- **Belum pasti:** apakah data dari website Konfy bisa diakses (API/ekspor). Sampai ada konfirmasi,
  **buat modul pesanan sendiri dengan data contoh**, dengan struktur data yang sama.

## 9. Kontrak antar modul (dikerjakan Tugas 6, harus dipatuhi Tugas 3–5)

Supaya modul bisa disambungkan, setiap modul menyediakan fungsi berikut di folder `src/server/<modul>/`:

| Modul | Fungsi yang disediakan | Dipanggil saat |
|---|---|---|
| SCM | `potongStokPesanan(idPesanan)` → mengembalikan daftar bahan terpakai & nilainya | Pesanan masuk Packing / cuci ulang |
| SCM | `kembalikanStokPesanan(idPesanan)` | Pembatalan setelah stok terpotong (jika diperlukan) |
| ERP | `catatPendapatan(idPesanan)` | Pembayaran terverifikasi |
| ERP | `catatHpp(idPesanan, bahanTerpakai)` | Setelah SCM memotong stok |
| ERP | `batalkanPendapatan(idPesanan)` | Pesanan dibatalkan |
| ERP | `catatBiayaGaransi(idPesanan, bahanTerpakai)` | Klaim cuci ulang |
| CRM | `ubahStatusPesanan(idPesanan, statusBaru)` → memicu fungsi di atas lewat `src/server/integrasi/` | Staff mengubah status |

Nama fungsi boleh disesuaikan PIC Tugas 6, tapi harus dicatat di sini.

**Tanda tangan resmi (tipe TypeScript) ada di `src/server/shared/kontrak.ts`.** Perbedaan dari tabel di atas:
semua fungsi bersifat `async` dan menerima `k: Konteks` (berisi koneksi database `db`) sebagai parameter pertama,
karena Cloudflare Workers tidak punya koneksi database global. Contoh: `potongStokPesanan(k, idPesanan)`.

**Implementasi penghubung (Tugas 6, sudah berjalan)** di `src/server/integrasi/`:
- `pemicu.ts` dipasang ke titik sambung CRM `pemicuCrm` (`src/server/crm/pemicu.ts`) saat Worker dimuat:
  `sesudahBayar` → `catatPendapatan`; `sesudahUbahStatus` ke Packing → `potongStokPesanan` lalu `catatHpp`
  (pesanan biasa) atau `catatBiayaGaransi` (cuci ulang); ke Dibatalkan → `batalkanPendapatan`.
  `kembalikanStokPesanan` tidak dipakai, karena CRM hanya mengizinkan pembatalan sebelum Packing.
- `komisi.ts`: komisi awal bulan lewat **Cron Trigger** Cloudflare (`wrangler.jsonc` → `triggers.crons`,
  tiap tanggal 1 pukul 08.00 WIB). Memanggil rute ERP `POST /api/erp/biaya/komisi` untuk periode bulan lalu,
  tercatat atas nama sistem (`dibuat_oleh` kosong). `src/server/index.ts` mengekspor `fetch` dan `scheduled`.
- Uji tujuh skenario bagian 15: `npx tsx src/server/integrasi/uji/uji-integrasi.mts`, hasil di `docs/uji-integrasi.md`.

## 10. Database

- Penamaan tabel & kolom: **bahasa Indonesia, snake_case** (contoh: `bahan`, `resep_layanan`, `mutasi_stok`).
- Entitas minimal (skema final dibuat Tugas 1 di `db/schema.sql`):
  - CRM: `pelanggan`, `layanan`, `pesanan`, `item_pesanan`, `promo`
  - SCM: `bahan`, `resep_layanan`, `produksi_batch`, `supplier`, `pembelian`, `mutasi_stok`, `stock_opname` (tidak dipakai, lihat 7.2)
  - ERP: `pendapatan`, `hpp_pesanan`, `biaya`, `kategori_biaya`, `target_margin`
  - Akses & staf (tambahan, lihat 10.1): `pengguna`, `komisi_staff`
- Semua uang disimpan dalam **rupiah utuh (integer)**, bukan desimal.

### 10.1 Tabel tambahan di luar daftar minimal

Daftar di atas bersifat minimal. Tugas 1 menambah dua tabel karena ada aturan di file ini yang belum punya tempat data:

| Tabel | Isi | Kenapa ada |
|---|---|---|
| `pengguna` | Akun login admin: username (unik), **hash** kata sandi, peran (`superadmin` / `admin`), status aktif, tanggal dibuat | Bagian 12 mewajibkan halaman admin dilindungi login, dan bagian 11 menyebut pengguna utamanya superadmin & admin. Tabel ini juga dipakai untuk mencatat siapa yang melakukan aksi (pembelian, produksi, ubah status pesanan). |
| `komisi_staff` | Komisi per orang per bulan: nama penerima, peran (`teknisi` / `kurir` / `dropper`), periode (bulan), jumlah (rupiah utuh), keterangan | Bagian 7.1 menyebut komisi teknisi, kurir & dropper masuk ERP sebagai biaya operasional tiap awal bulan. Tabel ini menyimpan rinciannya per orang. |

Aturan pemakaian:
- Kolom final ada di `db/schema.sql`. Penjelasan di sini hanya gambaran maksud tabel; jika berbeda, `db/schema.sql` yang berlaku.
- Kata sandi **tidak pernah** disimpan sebagai teks asli. Akun di `db/seed.sql` hanya akun contoh berlabel "contoh" dengan kata sandi bukan milik siapa pun.
- Dropper bukan pengguna login, jadi penerima komisi disimpan sebagai nama, bukan relasi ke `pengguna`.
- ERP membaca `komisi_staff` tiap awal bulan, lalu mencatat totalnya ke `biaya` (kategori komisi, sumber otomatis). `komisi_staff` menyimpan rinciannya, `biaya` menyimpan pencatatan keuangannya.
- Tabel tambahan lain di luar daftar ini harus dibicarakan dulu dengan PIC Tugas 1 dan kelompok, karena skema dipakai semua modul.

## 11. Tampilan (dari Brand Guidelines Konfy)

- **Warna utama:** `#127475` (teal), `#FFF1E8` (krem), `#AF9C87`, `#997C60`.
  **Warna sekunder:** `#237D7E`, `#EAE4D6`, `#2E302F`, `#EFEFEF`.
  (Catatan: label kode warna di dokumen brand sempat tertukar. Konfirmasi ke tim jika ragu.)
- **Font website:** Montserrat atau Inclusive Sans (fallback Helvetica). Playfair Display & TAN Songbird **tidak** untuk tampilan aplikasi.
  **Pengecualian:** website pelanggan (`src/web/toko/`) meniru website Konfy asli: isi **Inter**, judul **Playfair Display**
  (keduanya aset resmi di Drive kelompok; font judul asli, Recoleta, berlisensi berbayar). Panel admin tetap Montserrat.
- **Gaya bahasa:** profesional, jelas, ramah (persona "Expert Peer"). Bahasa Indonesia.
- Tampilan admin: bersih, mudah dibaca di laptop dan HP (responsif). Pengguna utama: superadmin & admin.

## 12. Keamanan (WAJIB)

- Repo berstatus **Public**. **Jangan pernah** commit API key, password, token, atau file `.env`.
  Pastikan `.env` dan `.dev.vars` ada di `.gitignore`. Rahasia di Cloudflare disimpan lewat *Secrets*.
- **Jangan memasukkan data pelanggan asli** (nama, nomor HP, alamat) ke repo. Gunakan data contoh.
- Halaman admin harus dilindungi login. Akun admin disimpan di tabel `pengguna`; kata sandi hanya dalam bentuk hash, tidak pernah teks asli (lihat 10.1).

## 13. Hal yang belum pasti (jangan dikarang)

- Akses data pesanan dari website Konfy (API/ekspor): menunggu konfirmasi engineer Konfy.
- Takaran bahan per layanan: diisi owner (pakai data contoh berlabel "contoh").
- Target margin per layanan: diisi owner.
- Harga & modal bahan asli: pakai data contoh sampai owner memberi angka.
- Sumber data komisi dari website Konfy (apakah bisa diakses): belum pasti. Sampai ada konfirmasi, `komisi_staff` diisi data contoh berlabel "contoh".
- Maksud "pembaruan sistem mitra dropper": belum dijelaskan owner, **di luar cakupan** untuk sekarang.

## 14. Cara kerja dengan AI

1. **Jelaskan rencana dulu** sebelum menulis kode, lalu tunggu persetujuan.
2. Kerjakan **satu sub-menu per langkah**, tunjukkan hasilnya, baru lanjut.
3. **Hanya ubah folder tugas sendiri** (lihat bagian 4).
4. Ikuti nama tabel di `db/schema.sql` dan kontrak di bagian 9. **Jangan membuat versi sendiri.**
5. Setelah selesai, jalankan & uji di lokal, lalu commit dengan pesan yang jelas dan push ke branch sendiri.
6. Jika aturan di file ini bertentangan dengan permintaan pengguna, **tanyakan dulu**.

## 15. Uji integrasi (acuan akhir, sesuai tracker)

| No | Skenario | CRM | SCM | ERP |
|---|---|---|---|---|
| 1 | Pelanggan memesan layanan | Pesanan baru, status berjalan | Saat Packing: bahan cair & kemasan berkurang | Pendapatan tercatat; saat Packing HPP dihitung |
| 2 | Stok menipis → pesan ke pemasok | – | Status Hampir Habis + saran belanja | – |
| 3 | Barang dari pemasok diterima | – | Stok bertambah, tercatat di kartu stok | Uang keluar di arus kas, persediaan naik |
| 4 | Pembayaran tercatat di keuangan | Status lunas | – | Pendapatan bersih masuk laporan |
| 5 | Riwayat transaksi pelanggan diperbarui | Riwayat & poin bertambah | – | Laba pesanan masuk laporan |
| 6 | Pembatalan / retur | Status Dibatalkan / Cuci ulang | Batal sebelum Packing: tidak dipotong; cuci ulang: dipotong lagi | Pendapatan dibatalkan / biaya garansi |
| 7 | Produksi batch sabun/parfum | – | Bahan baku berkurang, formula jadi bertambah | Modal per ml dihitung untuk HPP |

Sistem dianggap berhasil jika ketujuh skenario ini berjalan otomatis tanpa input ganda.

## 16. Riwayat perubahan file ini

| Tanggal | Perubahan | Alasan |
|---|---|---|
| 2026-11-28 | Menambah tabel `pengguna` dan `komisi_staff` (bagian 10, 10.1); menyesuaikan bagian 7.1, 12, dan 13 | Login admin dan komisi bulanan punya aturan di file ini tetapi belum punya tempat data. Disepakati kelompok (pilihan: tambah keduanya). |
| 2026-11-28 | Bagian 9: mencatat parameter `k: Konteks` dan sifat `async` pada fungsi kontrak (`src/server/shared/kontrak.ts`) | Worker tidak punya koneksi database global; dicatat sesuai aturan "nama fungsi boleh disesuaikan, harus dicatat di sini". |
| 2026-12-09 | Stock opname dihapus (bagian 7.2, 8, 10, 10.1); contoh opname dihapus dari `db/seed.sql` | Permintaan owner Konfy (mitra) disampaikan Rafan. Tabel di skema dibiarkan agar tidak mengubah struktur database. |
| 2026-12-15 | Bagian 9: mencatat implementasi penghubung Tugas 6 (pemicu, komisi awal bulan lewat Cron Trigger, uji integrasi); `wrangler.jsonc` dan `src/server/index.ts` ditambah jadwal | Tugas 6 selesai. Komisi awal bulan wajib menurut FigJam bagian 5 & 8 dan bagian 7.1; disetujui Rafan. |
| 2026-12-16 | Bagian 5: menunjuk `docs/rencana-website.md` untuk tahap website Konfy | Keputusan dosen & owner soal website (tampil sebagai Konfy, terpisah dari website asli) perlu tercatat sebelum dikerjakan di sesi lain. |
| 2026-12-16 | Bagian 4: folder `src/server/toko/`, `src/web/toko/`, `public/`; bagian 11: pengecualian font website pelanggan | Tahap website (docs/rencana-website.md). Folder `toko` dan font Inter + Playfair Display disetujui Rafan. |
