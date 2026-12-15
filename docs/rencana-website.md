# Rencana Website Konfy (tahap akhir)

PIC: Rafan Zahir Riza · Ditulis: 16 Desember 2026 · Status: **disepakati, belum dikerjakan**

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
| **Website Konfy (sisi pelanggan + tampilan admin)** | **Tahap berikutnya, isi file ini** |
| Deploy ke Cloudflare | Setelah website selesai |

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

## 5. Belum diputuskan (tanyakan, jangan dikarang)

| Hal | Siapa yang memutuskan |
|---|---|
| Batas waktu demo / pengumpulan ke dosen | Rafan |
| Apakah owner bisa memberi screenshot atau rekaman panel admin website Konfy | Owner, lewat Rafan |
| Aset brand resmi (logo, foto layanan, foto produk) untuk dipakai di website | Owner, lewat Rafan |
| Apakah tombol kontak boleh diarahkan ke WhatsApp/Instagram asli Konfy | Owner |
| Siapa anggota kelompok yang mengerjakan bagian website (dibagi atau Rafan sendiri) | Kelompok |
| Label "contoh" dan nama seperti "Pelanggan Contoh 01" di tampilan admin: tetap, atau database versi online diisi data rekaan yang terlihat wajar (tetap fiktif) tanpa label "contoh" | Kelompok (mengubah aturan CLAUDE.md) |
| Nama folder halaman pelanggan (usulan `src/web/toko/`) | Kelompok + PIC Tugas 1 |

## 6. Rujukan

- `CLAUDE.md`: aturan proyek, data layanan, aturan bisnis, brand.
- `docs/uji-integrasi.md`: bukti integrasi berjalan (51/51).
- FigJam kelompok (bagian 1–8): https://www.figma.com/board/gdN5yFCXNPm8X7VI98m6Py
- Website Konfy asli (hanya untuk disurvei): https://konfyshoecare.id
