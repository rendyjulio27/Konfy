# Panduan Pengguna Sistem Konfy

Panduan singkat untuk **owner dan admin KONFY Shoescare**: cara memakai website pelanggan dan panel admin
(modul CRM, SCM, dan ERP) dalam kegiatan sehari-hari.

---

## 1. Dua bagian website

| Bagian | Alamat | Untuk siapa |
|---|---|---|
| Website pelanggan | halaman utama (`/`) | Pelanggan: lihat layanan, pesan, bayar, lacak pesanan |
| Panel admin | `/admin` | Owner (superadmin) dan admin. **Wajib login** |

---

## 2. Alur pesanan dari sisi pelanggan

1. **Pilih layanan** di menu *Layanan*: jenis layanan, jumlah pasang, dan tingkat kotor (Mild / Regular / Hard).
2. Isi data diri dan **kode promo / voucher / referral** jika ada, lalu buat pesanan.
3. Pelanggan mendapat **kode pesanan** (contoh: `SC-20261216-1234`) dan halaman invoice.
4. **Bayar** di halaman invoice dengan QRIS, GoPay, OVO, DANA, atau Virtual Account.
5. **Lacak pesanan** kapan saja di menu *Lacak* dengan kode pesanan dan nomor HP yang dipakai saat memesan.

Total tagihan = harga layanan − diskon (promo, voucher, referral) + biaya layanan Rp1.000.

---

## 3. Panel admin: tugas harian

### 3.1 Memproses pesanan (modul CRM)
Buka **Daftar Pesanan**, pilih pesanan, lalu ubah statusnya sesuai pekerjaan di lapangan:

**Pesanan Masuk → Tugaskan Kurir → Inspeksi Sepatu → Tugaskan Technician → Packing → Selesai**

Yang terjadi otomatis di belakang layar:

| Saat staf... | Sistem otomatis... |
|---|---|
| Pembayaran pelanggan terverifikasi | Mencatat **pendapatan** di modul Keuangan |
| Mengubah status ke **Packing** | **Memotong stok bahan** sesuai resep dan menghitung **HPP** (modal bahan) pesanan |
| Mengubah status ke **Selesai** | Menambah **poin** dan riwayat transaksi pelanggan |
| Membatalkan pesanan (hanya bisa sebelum Packing) | Membatalkan pendapatan (**refund**); stok tidak dipotong |
| Membuat **klaim cuci ulang** dari pesanan selesai | Saat klaim masuk Packing: bahan dipotong lagi dan dicatat sebagai **biaya garansi** |

Tidak perlu mencatat stok atau keuangan secara terpisah. Cukup ubah status pesanan.

### 3.2 Menu CRM lainnya
- **Pelanggan**: data pelanggan, poin, dan riwayat pesanan.
- **Ulasan & Garansi**: rating, ulasan, dan klaim cuci ulang.
- **Promo, Voucher & Referral**: membuat dan menonaktifkan kode diskon.
- **Segmentasi Pelanggan**: pelanggan aktif, pelanggan yang lama tidak kembali, dan layanan favorit.

---

## 4. Stok bahan (modul SCM)

| Menu | Kapan dipakai |
|---|---|
| **Master Bahan** | Menambah bahan baru, mengatur harga per satuan dan stok minimum |
| **Resep per Layanan** | Mengisi takaran bahan untuk tiap layanan (misalnya sabun 40 ml per pasang) |
| **Produksi Batch** | Setiap kali membuat sabun/parfum sendiri: bahan baku berkurang, formula jadi bertambah, modal per ml dihitung |
| **Pembelian & Supplier** | Setiap kali belanja bahan: isi nota, item, jumlah, dan harga. Stok otomatis bertambah |
| **Kartu Stok** | Melihat riwayat keluar-masuk tiap bahan |
| **Peringatan Stok** | Melihat bahan yang *Hampir Habis* atau *Habis*, beserta **saran jumlah belanja** |

Tiga jenis bahan:
- **Cair** (sabun, parfum): berkurang sesuai takaran resep.
- **Satuan** (dust bag, silica gel, label): berkurang 1 per pasang.
- **Alat** (sikat, apron, sarung tangan): tidak dipotong per pesanan; dicatat sebagai biaya saat dibeli.

Saran belanja = rata-rata pemakaian per bulan × 2 bulan − sisa stok.

---

## 5. Keuangan (modul ERP)

| Menu | Isi |
|---|---|
| **Ringkasan Keuangan** | Pendapatan, HPP, biaya, laba bersih, dan margin; bisa difilter per hari, bulan, atau kuartal |
| **Pendapatan** | Pemasukan per pesanan (otomatis dari pesanan) |
| **HPP per Pesanan** | Rincian bahan terpakai × harga per pesanan |
| **Biaya Operasional** | Biaya otomatis (komisi staf & dropper tiap awal bulan) dan biaya manual (alat, iklan, lain-lain + foto nota) |
| **Arus Kas** | Uang masuk dan keluar, termasuk belanja bahan |
| **Laporan Laba-Rugi** | Laporan per periode, bisa diunduh |
| **Margin per Layanan** | Harga, HPP rata-rata, dan margin tiap layanan; ada peringatan jika di bawah target |

Rumus utama:
- **Laba bersih** = Pendapatan − HPP − Biaya operasional.
- **Belanja bahan bukan biaya langsung.** Belanja menambah persediaan dan tercatat sebagai uang keluar.
  Biaya bahan baru dihitung saat bahan dipakai (HPP), supaya tidak terhitung dua kali.

---

## 6. Rutinitas yang disarankan

| Kapan | Yang dilakukan |
|---|---|
| Setiap pesanan bergerak | Ubah status pesanan di panel admin |
| Setiap belanja bahan | Catat di **Pembelian & Supplier** |
| Setiap produksi sabun/parfum | Catat di **Produksi Batch** |
| Seminggu sekali | Cek **Peringatan Stok** |
| Awal bulan | Cek **Biaya Operasional** (komisi bulan lalu masuk otomatis) dan **Laporan Laba-Rugi** |
| Saat menentukan harga | Cek **Margin per Layanan** |

---

*Disusun oleh Genico Ridho Sakti P., Kelompok 7 SIM.*
