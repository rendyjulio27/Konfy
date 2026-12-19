# Rencana Website Konfy (tahap akhir)

PIC: Rafan Zahir Riza · Ditulis: 16 Desember 2026 · Status: **selesai, website online sejak 17 Desember 2026**

> **Untuk AI yang membaca file ini:** baca `CLAUDE.md` dulu, lalu file ini. Isi file ini adalah keputusan
> **terakhir yang masih berlaku**. Jika ada catatan lama (chat, brief) yang bertentangan, ikuti file ini.
> Hal di bagian "Belum diputuskan" jangan dikarang: tanyakan ke pengguna.

## 1. Posisi proyek saat ini

| Bagian | Status |
|---|---|
| Modul CRM (pesanan & pelanggan, data contoh) | Selesai, di `main` |
| Modul SCM (6 sub-menu; stock opname **dihapus** atas permintaan owner) | Selesai, di `main` (PR #9) |
| Modul ERP (keuangan) | Selesai, di `main` |
| Integrasi (pemicu bayar/Packing/batal/cuci ulang + komisi awal bulan) | Selesai, uji 51/51 di `docs/uji-integrasi.md` (PR #10) |
| **Website Konfy (sisi pelanggan + tampilan admin)** | Langkah 1 (survei) & 2 (sisi pelanggan) selesai, lihat bagian 7 |
| Deploy ke Cloudflare | Selesai, lihat bagian 8 |

## 2. Keputusan yang sudah disepakati

### 2.1 Bentuk website
- Kelompok membangun **website sendiri yang meniru tampilan dan cara kerja website Konfy asli**
  (konfyshoecare.id), lalu menambahkan modul ERP, SCM, CRM, dan integrasi kita di dalamnya.
- Alasan: **owner** belum mau sistem langsung disambungkan ke website aslinya, tetapi ingin melihat hasilnya bekerja utuh.

### 2.2 Nama dan tampilan (permintaan dosen + izin owner)
- Website tampil sebagai **website KONFY Shoescare**: nama, logo, warna, dan font brand Konfy (CLAUDE.md bagian 11).
- **Tidak boleh ada kata "demo", "dummy", atau "sementara"** di tampilan mana pun (permintaan dosen).
- Owner sudah mengizinkan nama dan brand Konfy dipakai. Syarat owner hanya satu: **terpisah dari website asli**.

### 2.3 Terpisah dari website asli (syarat owner)
- Kode, database (D1), dan alamat website **milik kelompok sendiri**, misalnya `….workers.dev`.
  Alamatnya tidak dibuat mirip domain asli.
- **Tidak tersambung** ke website, database, atau payment gateway asli Konfy.

### 2.4 Pengaman tanpa label di layar
Tujuannya agar pelanggan sungguhan tidak dirugikan jika tidak sengaja membuka website ini:
1. **Pembayaran hanya simulasi.** Pilihan QRIS, GoPay, OVO, DANA, dan Virtual Account tampil seperti aslinya,
   tetapi tidak ada uang yang berpindah dan tidak ada payment gateway sungguhan.
2. **Tidak diindeks mesin pencari:** `robots.txt` menolak semua, ditambah `<meta name="robots" content="noindex">`.
3. **Link hanya dibagikan** ke dosen, owner, dan kelompok.
4. **Tombol kontak** (WhatsApp, Instagram) diarahkan ke kontak asli Konfy, **jika owner setuju** (lihat bagian 5).
5. **Tidak ada data pelanggan asli** di repo maupun database website ini (CLAUDE.md bagian 12 tetap berlaku).

### 2.5 Data
- Repo **tetap** berisi data contoh (`db/seed.sql`) untuk uji. Repo publik, jadi data asli tidak pernah masuk repo.
- Saat nanti sistem dipakai sungguhan, data asli hanya ada di database online dan diisi lewat aplikasi
  (harga bahan, takaran resep, target margin oleh owner; pesanan dari website).
- Modul ERP, SCM, dan integrasi **tidak perlu diubah** untuk website ini: halaman pelanggan cukup memakai
  API pesanan CRM yang sudah ada (`POST /api/crm/pesanan`, `/bayar`, `/status`, `/cuci-ulang`, dll.).
- Jika suatu saat engineer Konfy memberi akses API, modul kita tinggal disambungkan ke website asli,
  karena semua modul hanya bergantung pada data pesanan.

## 3. Urutan kerja

Kerjakan satu langkah, tunjukkan hasilnya, lalu lanjut (CLAUDE.md bagian 14).

1. **Survei website Konfy asli** (hanya melihat dan mencatat, tidak mengubah apa pun):
   - daftar semua halaman sisi pelanggan beserta isinya (beranda, layanan & harga, cara pesan, form pesan,
     pembayaran, live tracking, akun member/poin, promo/referral, FAQ, kontak, footer);
   - alur pesan dari awal sampai bayar dan tracking;
   - elemen tampilan: warna, font, tata letak, komponen yang berulang;
   - hasilnya ditulis di `docs/survei-website-konfy.md`.
2. **Bangun sisi pelanggan** yang menyerupai aslinya dan tersambung ke CRM kita (pesan → bayar simulasi → tracking).
3. **Sesuaikan sisi admin** agar mirip panel admin Konfy, **jika screenshot panel admin dari owner tersedia**.
   Jika tidak, sisi admin tetap tampilan kita sendiri dengan brand Konfy (seperti sekarang).
4. **Deploy ke Cloudflare** (paket gratis) dengan pengaman di bagian 2.4. Lakukan setelah Rafan memberi perintah.

## 4. Catatan teknis untuk pengerjaan

- Halaman sisi pelanggan butuh **folder baru** di `src/web/` (usulan: `src/web/toko/`). Folder ini belum ada di
  CLAUDE.md bagian 4, jadi **sepakati dulu dengan kelompok dan PIC Tugas 1**, lalu catat di CLAUDE.md.
- Halaman pelanggan bersifat publik (tanpa login admin). Rute API untuk pelanggan perlu dipisah dari rute admin
  yang dilindungi login (CLAUDE.md bagian 12), dan hanya membuka yang perlu: lihat layanan, buat pesanan,
  bayar simulasi, lihat status pesanan sendiri.
- Ikuti stack yang dikunci di CLAUDE.md bagian 3 (Workers + Hono, D1, React + Vite + Tailwind, TypeScript).
- Uji integrasi tetap harus lolos setelah perubahan: `npx tsx src/server/integrasi/uji/uji-integrasi.mts`.
- Commit dan PR atas nama Rafan; Rafan yang menekan tombol merge di GitHub.

## 5. Keputusan tambahan (dijawab Rafan, 16 Desember 2026)

| Hal | Keputusan |
|---|---|
| Batas waktu demo / pengumpulan ke dosen | **18 Desember 2026, pukul 06.00** |
| Screenshot/rekaman panel admin website Konfy | **Ada**, rekaman layar di folder Drive kelompok (lihat `docs/survei-website-konfy.md`) |
| Aset brand resmi (logo, font, foto) | **Boleh dipakai**, ada di folder Drive yang sama |
| Tombol kontak ke WhatsApp/Instagram asli Konfy | **Tidak boleh**. Tombol kontak tidak diarahkan ke kontak asli. |
| Siapa yang mengerjakan bagian website | **Rafan sendiri** |
| Label "contoh" di tampilan admin | **Tetap** ("Pelanggan Contoh 01", dst.) |
| Nama folder halaman pelanggan | **`src/web/toko/`** disetujui |

## 6a. Keputusan langkah 2 (disetujui Rafan, 16 Desember 2026)

- PR #10 (integrasi) belum di-merge saat langkah 2 dikerjakan; branch website dibangun di atasnya. Rafan merge PR #10 dulu.
- Font website pelanggan: isi Inter, judul Playfair Display (CLAUDE.md bagian 11, pengecualian).
- Kode pesanan dari website: `SC-YYYYMMDD-NNNN` seperti website asli (admin tetap `KNF-SIM-…`).
- **Dilewati** karena tenggat: login/daftar member (voucher tampil "Khusus member"), peta titik lokasi, restyle panel admin (langkah 3).
- Commit tetap tercatat atas nama "Claude" sampai Rafan memberi nama & email yang boleh tampil di repo publik.

## 6. Rujukan

- `CLAUDE.md`: aturan proyek, data layanan, aturan bisnis, brand.
- `docs/uji-integrasi.md`: bukti integrasi berjalan (51/51).
- FigJam kelompok (bagian 1–8): https://www.figma.com/board/gdN5yFCXNPm8X7VI98m6Py
- Website Konfy asli (hanya untuk disurvei): https://konfyshoecare.id

## 7. Hasil langkah 2: sisi pelanggan

| Alamat | Isi |
|---|---|
| `/` | Beranda: hero, strip angka, layanan, keunggulan, galeri #Konfy Touch, FAQ, footer |
| `/layanan` | Buat Pesanan 2 langkah + Order Summary (add-on PRIORITAS+ & Premium Sandal, kode promo, kode staff) |
| `/pesanan/:kode` | Invoice, hitung mundur bayar 24 jam, bayar simulasi (QRIS/GoPay/OVO/DANA/VA), status pesanan diperbarui tiap 15 detik |
| `/lacak` | Tracking Order (kode + nomor HP) dan Pesanan Saya (tersimpan di perangkat) |
| `/admin` | Panel admin lama (login), jalur menu tetap sama di bawah `/admin` |

- API publik `/api/toko/*` (`src/server/toko/`) memakai fungsi CRM yang sama dengan admin: harga, add-on, dan diskon dihitung
  server; pembayaran memicu pencatatan pendapatan ERP; Packing tetap memotong stok & menghitung HPP.
- Pesanan hanya bisa dilihat/dibayar dengan kode pesanan + nomor HP pemesan. Pelanggan dikenali dari nomor HP (tanpa akun).
- Pengaman: `public/robots.txt` (Disallow semua), `<meta name="robots" content="noindex">`, header `X-Robots-Tag` lewat `public/_headers`.
  Tidak ada link ke WhatsApp/Instagram asli. Foto dust bag di Drive **tidak dipakai** karena labelnya memuat nama & nomor HP pelanggan asli.
- Uji: `npx tsx src/server/integrasi/uji/uji-integrasi.mts` → 63/63 OK (12 cek baru untuk alur website).

## 8. Hasil langkah 4: deploy (17 Desember 2026)

- Alamat: **https://konfy.sim-kelompok7.workers.dev** (website pelanggan di `/`, panel admin di `/admin`).
  Akun Cloudflare milik Rafan, paket gratis. Database D1 `konfy-db` (ID di `wrangler.jsonc`).
- Database online diisi `db/schema.sql` + salinan `db/seed.sql` yang **tidak** di-commit: kedua akun contoh
  (`owner_contoh`, `admin_contoh`) dinonaktifkan dan hash-nya diganti kata sandi acak, lalu dibuat satu superadmin
  `rafan` dengan kata sandi acak (diberikan ke Rafan langsung, tidak ada di repo). Data pesanan/bahan tetap data contoh.
- `SESSION_SECRET` dipasang sebagai Secret Cloudflare (nilai acak, tidak tersimpan di mana pun selain Cloudflare).
- **Cara deploy berbeda dari rencana:** unggahan static assets ditolak (401) dari lingkungan cloud yang dipakai,
  karena proxy jaringannya menimpa tanda izin unggah. Atas persetujuan Rafan, file tampilan dibundel ke dalam Worker:
  `npm run deploy:bundel` (`scripts/bundel-aset.mjs` + `wrangler.produksi.jsonc`). Tetap satu Worker yang menyajikan
  API dan tampilan; pengembangan lokal dan `npm run deploy` biasa tidak berubah dan bisa dipakai lagi dari laptop.
  Header `X-Robots-Tag: noindex, nofollow` dipasang langsung oleh Worker untuk semua halaman.
- Dicek di alamat online: `/`, `/layanan`, `/admin`, `/robots.txt`, gambar, `GET /api/toko/layanan` → 200;
  login `rafan` berhasil dan melihat 17 pesanan; login `owner_contoh` dengan kata sandi README → 401.
- 17 Des 2026: revisi Home dari tim kreatif & owner dipasang (nama pelanggan di testimoni diganti inisial). Kode promo
  **AFTERFEST14** (14%, tanpa batas rupiah, berlaku mulai 17 Des 2026) ditambahkan **hanya di database online**, sesuai
  banner ke-4. Promo berlaku untuk seluruh pesanan, bukan hanya Deep Cleaning, karena tabel `promo` belum punya kolom layanan.
  Uji online: pesan Deep Cleaning + AFTERFEST14 → Rp52.600 → bayar QRIS → Lunas → pendapatan ERP Rp52.600 → tampil di admin;
  pesanan uji lalu dihapus. Uji integrasi lokal 63/63 OK.
