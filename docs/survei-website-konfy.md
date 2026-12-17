# Survei Website Konfy Asli

Disurvei: 16 Desember 2026 · Oleh: Rafan (dibantu AI) · Sumber: konfyshoecare.id (dibuka langsung, tanpa login, tanpa membuat pesanan)
dan rekaman layar panel admin dari owner (folder Drive kelompok, direkam 24 November 2026).

> Survei ini hanya mencatat. Tidak ada yang diubah di website asli. Nama staf, nomor HP, dan nama pelanggan yang terlihat
> di rekaman dan di testimoni **sengaja tidak dicatat** (CLAUDE.md bagian 12).

## 1. Teknologi website asli (untuk konteks saja)

- Next.js (React), gambar dari Cloudinary, peta dari OpenStreetMap (Leaflet), pembayaran lewat Midtrans, Google Analytics.
- Kita **tidak** meniru teknologinya. Stack kita tetap sesuai CLAUDE.md bagian 3.

## 2. Halaman sisi pelanggan

| Alamat | Isi |
|---|---|
| `/` Beranda | Navbar, hero, strip angka, daftar layanan, keunggulan, testimoni, before/after, FAQ, footer |
| `/layanan` Buat Pesanan | Form pesan 2 langkah + Order Summary di kanan |
| `/layanan?service=<id>` | Sama dengan `/layanan`, layanan tersebut langsung terpilih |
| `/layanan?tab=pesanan` | **Pesanan Saya**: tab Semua / Aktif / Selesai-Batal, tabel ID Pesanan, Tanggal, Total Pembayaran, Status |
| `/layanan/order/tracking/<id>?token=…` | **Invoice + tracking** pesanan (lihat bagian 3) |
| `/auth` | Login member: "Email / No. WhatsApp" + "Kata Sandi", link Daftar |

Navbar beranda: Tentang · Ulasan · Tracking Order · (di rekaman juga: Drop Point Terdekat, Workshop Terdekat) · tombol **Login**.
Navbar halaman pesan: Home · Buat Pesanan · Tracking Order · Login.

### 2.1 Beranda (urutan dari atas)

1. **Popup promo** saat dibuka: "Diskon 30% Khusus Member Di Transaksi Pertama!" (gambarnya memakai foto selebriti, **tidak ditiru**).
2. **Pita atas**: "Login untuk dapatkan benefit eksklusif! voucher dan poin reward tiap transaksi."
3. **Carousel banner** (bahan sepatu: Canvas, Suede, Leather, Mesh, Rubber; dll.).
4. **Hero**: "Walk in Confidence: Tampil Ideal Setiap Saat." + teks "Hadir sebagai teman percaya diri Anda. Dengan **100% ORDER DI WEBSITE + PELACAKAN REALTIME** kini perawatan eksklusif untuk koleksi berharga ada di genggaman Anda!" + tombol **Order Sekarang** + kartu foto sepatu "Layanan maksimal, hasil maksimal!".
5. **Strip angka** (berjalan): ★ 5.0/5.0 Trusted by 90+ Customer · SUPPORT ALL PAYMENT · 90+ HAPPY CLIENTS · 245+ SHOES CLEANED · 5.0/5.0 AVG RATING · 98% RETENTION RATE · 48h AVG. DURATION.
6. **LAYANAN KAMI** "Pilih Layanan Sesuai Kebutuhan Anda": filter Semua / Cleaning; kartu layanan (nama, estimasi, deskripsi, harga, tombol **Pesan →**); label "Rekomendasi" pada Paket Hemat & Deep Cleaning.
7. **KEUNGGULAN KAMI** "Mengapa Harus Konfy ShoeCare?": 6 kotak — 100% Pesan Lewat Website · Real-Time Live Tracking · Formula Aman & Khusus Material · 100 Persen Garansi Kepuasan · Kantong Ramah Lingkungan & Higienis · Pembayaran Digital & Otomatis (QRIS, GoPay, OVO, DANA, Virtual Account).
8. **Testimoni** "Telah Dipercayai Oleh Para Konfylians!" (nama & akun pelanggan asli: **tidak disalin**).
9. **HASIL NYATA #Konfy Touch**: kartu before/after per layanan.
10. **FAQ** (accordion bernomor 01–04):
    - Cara melacak pesanan → lewat Pesanan Saya atau Tracking Order.
    - Bisa membatalkan? → pesanan yang sudah dalam proses pengerjaan tidak dapat dibatalkan.
    - Berapa lama? → standar 2–4 hari kerja setelah barang diterima; express 24 jam (khusus Cleaning).
    - Garansi? → garansi kepuasan 100%, cuci ulang gratis 1x.
11. **Footer**: logo + "Layanan cuci sepatu profesional untuk Anda yang menghargai kualitas dan kebersihan." · PERUSAHAAN (Tentang Kami, Kebijakan Privasi, Syarat & Ketentuan) · BANTUAN (Lacak Pesanan, Cek Lokasi Workshop) · HUBUNGI KAMI (alamat workshop Tembalang, "Workshop bukan Outlet", tombol hijau "Konsultasikan Sepatumu Sekarang!" ke WhatsApp) · ikon Instagram · "© 2026 KONFY ShoesCare Indonesia. All rights reserved."

### 2.2 Layanan yang tampil sekarang (16 Desember 2026)

| Layanan | Harga | Estimasi |
|---|---|---|
| Paket Hemat (4 pasang Deep Clean, "Hemat hingga Rp42.000") | Rp198.000 | 4 hari (96 jam) |
| Deep Cleaning | Rp60.000 | 4 hari (96 jam) |
| Large Bag | Rp75.000 | 5 hari (120 jam) |
| Full Face Helmet | Rp60.000 | 4 hari (96 jam) |
| Small-Medium Bag | Rp65.000 | 5 hari (120 jam) |
| Sandal Cleaning (kecuali suede) | Rp35.000 | 2 hari (48 jam) |
| Half Face Helmet | Rp45.000 | 4 hari (96 jam) |
| Premium Suede Treatment | Rp70.000 | 4 hari (96 jam) |
| Fast Clean | Rp35.000 | 2 hari (48 jam) |

**Add-on** (per pasang): Premium Sandal ~~Rp15.000~~ Rp10.000 · PRIORITAS+ "Hilangkan antrean (Max. 24 Jam)" ~~Rp20.000~~ Rp10.000.

> **Beda dengan `db/seed.sql` / CLAUDE.md bagian 6:** website sekarang tidak lagi punya "(1 DAY) Deep Cleaning" (diganti add-on
> PRIORITAS+), "Bag" dipecah jadi Large Bag & Small-Medium Bag, dan ada 2 layanan helm. Rekaman admin 24 November masih menampilkan
> daftar lama (sama dengan seed kita). Seed **tidak diubah** tanpa keputusan Rafan, karena resep dan uji integrasi bergantung padanya.

## 3. Alur pesan (pelanggan)

1. **Langkah 1/2 — Treatment & Delivery**
   - Pilih cara serah: **Pick-up Antar Jemput** (label KURIR) atau **Drop ke Drop Point Terdekat** (label COMING SOON, nonaktif).
   - Pilih layanan (radio + kartu). Layanan terpilih menampilkan **Tingkat Kekotoran Sepatu: Mild / Regular / Hard** (semua "Free" saat ini) dan tombol jumlah − 1 +.
   - **Order Summary** (kanan): daftar item ("1x Fast Clean · Cleaning • Mild"), Add-on, Voucher ("Login untuk klaim voucher"), Kode Promo + Apply, Kode Staff + Apply, Subtotal, Ongkir Pickup FREE, Biaya Layanan Rp1.000, **Total** "Sudah termasuk ongkir dan promo."
   - Tombol bawah: "‹ Halaman utama" · 1/2 · **Selanjutnya**.
2. **Langkah 2/2 — Informasi Customer**: Nama Lengkap*, Nomor Telepon* (+62), Titik Lokasi* (peta + "Dapatkan Lokasi Saya"), Alamat Penjemputan*, Detail Alamat*. Tombol: Kembali · 2/2 · **Buat Pesanan** → dialog **Konfirmasi Pesanan** → "Ya, Buat Pesanan".
3. **Invoice** (halaman tracking): logo, "Order ID #SC-20261124-7832", hitung mundur **"Bayar dalam 23:59:40"**, judul Invoice + badge status, **Total Tagihan**, Kepada / Dari Konfyshoecare / Invoice ID, rincian item + add-on, Ongkos Kirim GRATIS, Jatuh Tempo, lalu tombol kuning **Lanjutkan Pembayaran** (membuka Midtrans).
4. Setelah bayar, pelanggan memantau status lewat **Tracking Order / Pesanan Saya**.

Format kode pesanan asli: `SC-YYYYMMDD-NNNN`.

## 4. Panel admin (dari rekaman owner)

Alamat terpisah (subdomain `internal.`), tampilan terang, sidebar kiri putih.

**Sidebar**
- Kepala: avatar "K" · **Superadmin** · "Full Access".
- **Manajemen**: Kasir (POS) · Proses Pesanan (badge angka) · Monitoring Order (badge angka).
- **Menu superadmin**: Dashboard · Layanan & Add-on (Kelola Layanan, Kelola Add-on) · Kode Promo · Drop Point · Workshop · Inventori · Edit Landing Page · Scan QR ID · Ulasan & Rating.
- Kaki: inisial + nama pengguna + nomor HP.

**Bar atas**: Overview · Data Staff Internal · Kode Referral Staff · Pendaftaran Staff · kotak Search (⌘K) · lonceng notifikasi · pengaturan.

**Halaman yang terlihat**
| Halaman | Isi utama |
|---|---|
| Dashboard | Kartu angka (pendapatan, pesanan, dll.), grafik batang hitam, performa kurir (jarak, pickup, delivery, total tugas), performa technician, performa QA/QC, performa layanan & referral staff, dialog "Riwayat Pengerjaan" |
| Proses Pesanan | Tab tahap: Pesanan Masuk › Tugaskan Kurir › Inspeksi Sepatu › Tugaskan Technician › Packing › Selesai/Dibatalkan. Tabel: Order ID & Waktu, Customer, Layanan & Lokasi, Add-ons, Tipe Order, Jarak, Kurir & Status, Aksi (mis. "Ganti Kurir" → dialog pilih kurir berstatus Tersedia) |
| Kelola Layanan | Dikelompokkan per kategori (Paket Layanan, Kategori Barang: Sepatu…). Kolom: Nama, Tipe (Paket/Single), Harga, Charge Kekotoran (Mild/Reg/Hard), Durasi (Jam), Kuantitas, Kategori, Status, Popularitas, Aksi. Panel kanan: Biaya Tambahan Tingkat Kekotoran, Deskripsi, Aktifkan Layanan, Direkomendasikan |
| Kelola Add-on | Nama Add-on, Harga, Nilai Diskon, Status, Popularitas, tombol "+ Tambah Add-on" |
| Kode Promo ("Promo & Voucher") | Tab Promo Reguler & Toko / Voucher 1x Pakai (Event/Campaign). Kolom: Kode, Nilai Diskon, Min. Order, Penggunaan (Used/Max), Kedaluwarsa, Spesial/Tag, Status, Aksi. Form: tipe diskon (persen/nominal), maks diskon, min order, batas penggunaan, tanggal kedaluwarsa, masa berlaku, promo pengguna baru, voucher Google Maps, bisa dibeli dengan poin, tidak bisa digabung |
| Drop Point | Dialog "Tambah Drop Point Baru": nama, penanggung jawab, alamat, titik di peta |
| Inventori | Tabel barang: Nama, Kategori, Stok, Satuan, Harga, Status ("Hampir Habis"), dialog Edit Barang, tombol Unduh Data |
| Edit Landing Page | Mengedit teks & banner beranda langsung di tampilan halaman |
| Scan QR ID | Memindai QR pesanan dengan kamera |

Toast sukses muncul di kanan bawah (mis. "Add-on updated successfully").
Bagian **Kasir (POS)** dan **Monitoring Order** tidak terekam jelas.

## 5. Elemen tampilan

| Elemen | Website asli |
|---|---|
| Latar | Putih, garis grid tipis abu-abu di kiri-kanan konten (container ±1150 px) |
| Warna aksen | Teal `#127475` (judul kedua, harga, progress bar, ikon) |
| Tombol utama | Hitam/navy gelap, sudut bulat penuh (pill) di hero; sudut kecil di kartu ("Pesan →") |
| Label | "REKOMENDASI" biru-ungu, "KURIR" biru, "COMING SOON!" merah |
| Font | Judul: serif **Recoleta** (dua baris, baris kedua teal). Isi: **Inter** |
| Ikon | Lucide (garis tipis) |
| Kartu | Putih, border abu-abu tipis, sudut ±12 px |
| Section | Label kecil huruf kapital berjarak lebar (mis. "LAYANAN KAMI") di atas judul besar |
| Mobile | Satu kolom, Order Summary pindah ke bawah |

**Aset resmi di Drive kelompok:** logo (Green, Cream, Black, White) dan wordmark "KONFY" (4 warna), font **Inter** dan **Playfair Display**,
±130 foto & video sepatu. Font Recoleta **tidak** tersedia (berlisensi berbayar).

## 6. Yang tidak akan ditiru

- Popup bergambar selebriti, testimoni dengan nama/akun pelanggan asli, nomor WhatsApp & akun Instagram asli (keputusan Rafan, rencana bagian 5).
- Payment gateway Midtrans: diganti pembayaran simulasi (rencana bagian 2.4).
- Nama staf/kurir dan nomor HP yang terlihat di rekaman admin.
