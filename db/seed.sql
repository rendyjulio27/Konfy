-- =============================================================================
-- KONFY: data contoh (seed)
--
-- SEMUA DATA DI SINI ADALAH CONTOH. Tidak ada data pelanggan, harga, atau takaran asli
-- (CLAUDE.md bagian 12 dan 13). Takaran bahan, harga/modal bahan, dan target margin menunggu
-- angka asli dari owner; sampai itu kolom status_data bernilai 'contoh'.
--
-- HANYA UNTUK PENGEMBANGAN LOKAL. JANGAN dijalankan pada database produksi:
-- akun contoh di bawah memakai kata sandi yang tertulis publik di README.
--   owner_contoh (superadmin)  |  admin_contoh (admin)  ->  KonfyContoh!2026
--
-- Isi (saling konsisten, dibangkitkan lalu diperiksa otomatis):
--   * 7 layanan Konfy (CLAUDE.md bagian 6), 12 bahan (cair, satuan, alat), resep per layanan.
--   * 17 pesanan yang mencakup semua tahapan, batal sebelum Packing (refund),
--     klaim cuci ulang (garansi), promo / voucher / referral, dan Paket Hemat.
--   * Pembelian, 2 produksi batch, 1 stock opname, mutasi stok (kartu stok).
--   * Pendapatan, HPP, biaya, komisi, target margin.
--   * Stok akhir sengaja memuat contoh status: Silica Gel = Hampir Habis, Label Thermal = Habis.
--
-- Muat setelah db/schema.sql:
--   npx wrangler d1 execute konfy-db --local --file=db/seed.sql
-- =============================================================================

INSERT INTO pengguna (id, username, nama, password_hash, peran, aktif, dibuat_pada) VALUES
  (1, 'owner_contoh', 'Owner (contoh)', 'pbkdf2_sha256$100000$6b6f6e66792d636f6e746f682d73616c$3795603d0429f5086e311eb808786dec0be00d47b8a87e352a04f5c6c881092e', 'superadmin', 1, '2026-09-01 08:00:00'),
  (2, 'admin_contoh', 'Admin (contoh)', 'pbkdf2_sha256$100000$6b6f6e66792d636f6e746f682d73616c$3795603d0429f5086e311eb808786dec0be00d47b8a87e352a04f5c6c881092e', 'admin', 1, '2026-09-01 08:00:00');

-- Pelanggan fiktif (bukan data asli)
INSERT INTO pelanggan (id, nama, no_hp, email, alamat, status_member, poin, dibuat_pada) VALUES
  (1, 'Pelanggan Contoh 01', '080000000001', 'pelanggan1@contoh.invalid', 'Alamat contoh, Tembalang, Semarang', 'member', 124, '2026-09-01 08:00:00'),
  (2, 'Pelanggan Contoh 02', '080000000002', 'pelanggan2@contoh.invalid', 'Alamat contoh, Tembalang, Semarang', 'member', 71, '2026-09-01 08:00:00'),
  (3, 'Pelanggan Contoh 03', '080000000003', 'pelanggan3@contoh.invalid', 'Alamat contoh, Tembalang, Semarang', 'member', 202, '2026-09-01 08:00:00'),
  (4, 'Pelanggan Contoh 04', '080000000004', 'pelanggan4@contoh.invalid', 'Alamat contoh, Tembalang, Semarang', 'member', 55, '2026-09-01 08:00:00'),
  (5, 'Pelanggan Contoh 05', '080000000005', 'pelanggan5@contoh.invalid', 'Alamat contoh, Tembalang, Semarang', 'member', 194, '2026-09-01 08:00:00'),
  (6, 'Pelanggan Contoh 06', '080000000006', 'pelanggan6@contoh.invalid', 'Alamat contoh, Tembalang, Semarang', 'reguler', 71, '2026-09-01 08:00:00'),
  (7, 'Pelanggan Contoh 07', '080000000007', 'pelanggan7@contoh.invalid', 'Alamat contoh, Tembalang, Semarang', 'reguler', 36, '2026-09-01 08:00:00'),
  (8, 'Pelanggan Contoh 08', '080000000008', 'pelanggan8@contoh.invalid', 'Alamat contoh, Tembalang, Semarang', 'reguler', 0, '2026-09-01 08:00:00'),
  (9, 'Pelanggan Contoh 09', '080000000009', 'pelanggan9@contoh.invalid', 'Alamat contoh, Tembalang, Semarang', 'reguler', 0, '2026-09-01 08:00:00'),
  (10, 'Pelanggan Contoh 10', '080000000010', 'pelanggan10@contoh.invalid', 'Alamat contoh, Tembalang, Semarang', 'reguler', 0, '2026-09-01 08:00:00');

-- Layanan & harga: CLAUDE.md bagian 6
INSERT INTO layanan (id, kode, nama, harga, durasi_jam, kategori_barang, pasang_per_unit, aktif) VALUES
  (1, 'FAST', 'Fast Clean (upper & midsole)', 35000, 48, 'Sepatu', 1, 1),
  (2, 'DEEP', 'Deep Cleaning (luar & dalam, termasuk insole & tali)', 60000, 96, 'Sepatu', 1, 1),
  (3, 'DEEP1D', '(1 DAY) Deep Cleaning', 70000, 24, 'Sepatu', 1, 1),
  (4, 'SUEDE', 'Premium Suede Treatment', 70000, 96, 'Sepatu', 1, 1),
  (5, 'SANDAL', 'Sandal Cleaning', 35000, NULL, 'Sepatu', 1, 1),
  (6, 'BAG', 'Bag (Deep Cleaning Tas)', 65000, NULL, 'Tas', 1, 1),
  (7, 'PAKET4', 'Paket Hemat (4 pasang Deep Cleaning)', 198000, 96, 'Paket', 4, 1);

-- Kode promo, voucher, dan referral (contoh)
INSERT INTO promo (id, kode, jenis, nama, tipe_diskon, nilai, maks_diskon, staff_pemilik, berlaku_dari, berlaku_sampai, aktif) VALUES
  (1, 'PROMO-CONTOH10', 'promo', 'Promo contoh 10%', 'persen', 10, 10000, NULL, '2026-09-01', '2026-12-31', 1),
  (2, 'VOUCHER-CONTOH', 'voucher', 'Voucher member contoh', 'nominal', 5000, NULL, NULL, '2026-09-01', '2026-12-31', 1),
  (3, 'REF-STAF-CONTOH', 'referral', 'Referral staf contoh', 'nominal', 3000, NULL, 'Staf Contoh A', '2026-09-01', '2026-12-31', 1);

-- Supplier (contoh)
INSERT INTO supplier (id, nama, jenis, kontak, tautan, catatan, aktif) VALUES
  (1, 'Toko Online Contoh A', 'marketplace', NULL, 'https://contoh.invalid/toko-a', 'Data contoh', 1),
  (2, 'Toko Kimia Contoh B', 'toko_fisik', NULL, NULL, 'Data contoh', 1),
  (3, 'Toko Alat Contoh C', 'toko_fisik', NULL, NULL, 'Data contoh', 1);

INSERT INTO kategori_biaya (id, nama, tipe, keterangan) VALUES
  (1, 'Komisi Teknisi', 'otomatis', 'Dari tabel komisi_staff, dicatat awal bulan'),
  (2, 'Komisi Kurir', 'otomatis', 'Dari tabel komisi_staff, dicatat awal bulan'),
  (3, 'Komisi Dropper', 'otomatis', 'Dari tabel komisi_staff, dicatat awal bulan'),
  (4, 'Biaya Garansi', 'otomatis', 'Bahan terpakai untuk klaim cuci ulang (tanpa pendapatan)'),
  (5, 'Pembelian Alat', 'manual', 'Alat dicatat sebagai biaya saat dibeli; bisa diinput manual atau otomatis dari Pembelian SCM'),
  (6, 'Iklan & Promosi', 'manual', NULL),
  (7, 'Lain-lain', 'manual', NULL);

-- Stok = hasil jumlah semua mutasi_stok di bawah
INSERT INTO bahan (id, kode, nama, jenis, satuan, asal, harga_per_satuan, stok, stok_minimum, aktif, status_data, keterangan) VALUES
  (1, 'AQUADEST', 'Aquadest', 'cair', 'ml', 'beli', 10.0, 13750.0, 2000.0, 1, 'contoh', 'Data contoh'),
  (2, 'SURFAKTAN', 'Surfaktan Ringan', 'cair', 'ml', 'beli', 60.0, 2850.0, 300.0, 1, 'contoh', 'Data contoh'),
  (3, 'BB_PARFUM', 'Bahan Baku Parfum', 'cair', 'ml', 'beli', 150.0, 700.0, 100.0, 1, 'contoh', 'Data contoh'),
  (4, 'SABUN', 'Sabun Formula Konfy', 'cair', 'ml', 'produksi', 17.5, 400.0, 300.0, 1, 'contoh', 'Formula jadi hasil produksi batch. Data contoh'),
  (5, 'PARFUM', 'Parfum Antibakteri', 'cair', 'ml', 'produksi', 38.0, 455.0, 100.0, 1, 'contoh', 'Formula jadi hasil produksi batch. Data contoh'),
  (6, 'DUSTBAG', 'Dust Bag (tas kain)', 'satuan', 'pcs', 'beli', 1500.0, 124.0, 30.0, 1, 'contoh', 'Data contoh'),
  (7, 'SILICA', 'Silica Gel', 'satuan', 'pcs', 'beli', 400.0, 8.0, 30.0, 1, 'contoh', 'Data contoh'),
  (8, 'LABEL', 'Label Thermal', 'satuan', 'pcs', 'beli', 150.0, 0.0, 30.0, 1, 'contoh', 'Data contoh'),
  (9, 'SIKAT', 'Sikat Sepatu', 'alat', 'pcs', 'beli', 15000.0, 8.0, 2.0, 1, 'contoh', 'Alat: tidak dipotong per pesanan. Data contoh'),
  (10, 'APRON', 'Apron', 'alat', 'pcs', 'beli', 45000.0, 2.0, 1.0, 1, 'contoh', 'Alat: tidak dipotong per pesanan. Data contoh'),
  (11, 'SARUNG', 'Sarung Tangan Latex', 'alat', 'pcs', 'beli', 2000.0, 20.0, 10.0, 1, 'contoh', 'Alat: tidak dipotong per pesanan. Data contoh'),
  (12, 'PRINTER', 'Printer Thermal', 'alat', 'unit', 'beli', 450000.0, 1.0, 1.0, 1, 'contoh', 'Alat: tidak dipotong per pesanan. Data contoh');

-- Resep per PASANG. Sabun 25-40 ml/pasang (patokan 1 L ~ 20-40 pasang), bahan satuan 1 per pasang
INSERT INTO resep_layanan (id, layanan_id, bahan_id, takaran, pengali_mild, pengali_regular, pengali_hard, status_data, keterangan) VALUES
  (1, 1, 4, 25.0, 1.0, 1.0, 1.0, 'contoh', 'Takaran contoh; owner mengisi takaran final lewat menu Resep'),
  (2, 1, 5, 2.0, 1.0, 1.0, 1.0, 'contoh', 'Takaran contoh; owner mengisi takaran final lewat menu Resep'),
  (3, 1, 6, 1.0, 1.0, 1.0, 1.0, 'contoh', 'Takaran contoh; owner mengisi takaran final lewat menu Resep'),
  (4, 1, 7, 1.0, 1.0, 1.0, 1.0, 'contoh', 'Takaran contoh; owner mengisi takaran final lewat menu Resep'),
  (5, 1, 8, 1.0, 1.0, 1.0, 1.0, 'contoh', 'Takaran contoh; owner mengisi takaran final lewat menu Resep'),
  (6, 2, 4, 40.0, 1.0, 1.0, 1.0, 'contoh', 'Takaran contoh; owner mengisi takaran final lewat menu Resep'),
  (7, 2, 5, 3.0, 1.0, 1.0, 1.0, 'contoh', 'Takaran contoh; owner mengisi takaran final lewat menu Resep'),
  (8, 2, 6, 1.0, 1.0, 1.0, 1.0, 'contoh', 'Takaran contoh; owner mengisi takaran final lewat menu Resep'),
  (9, 2, 7, 1.0, 1.0, 1.0, 1.0, 'contoh', 'Takaran contoh; owner mengisi takaran final lewat menu Resep'),
  (10, 2, 8, 1.0, 1.0, 1.0, 1.0, 'contoh', 'Takaran contoh; owner mengisi takaran final lewat menu Resep'),
  (11, 3, 4, 40.0, 1.0, 1.0, 1.0, 'contoh', 'Takaran contoh; owner mengisi takaran final lewat menu Resep'),
  (12, 3, 5, 3.0, 1.0, 1.0, 1.0, 'contoh', 'Takaran contoh; owner mengisi takaran final lewat menu Resep'),
  (13, 3, 6, 1.0, 1.0, 1.0, 1.0, 'contoh', 'Takaran contoh; owner mengisi takaran final lewat menu Resep'),
  (14, 3, 7, 1.0, 1.0, 1.0, 1.0, 'contoh', 'Takaran contoh; owner mengisi takaran final lewat menu Resep'),
  (15, 3, 8, 1.0, 1.0, 1.0, 1.0, 'contoh', 'Takaran contoh; owner mengisi takaran final lewat menu Resep'),
  (16, 4, 4, 30.0, 1.0, 1.0, 1.0, 'contoh', 'Takaran contoh; owner mengisi takaran final lewat menu Resep'),
  (17, 4, 5, 3.0, 1.0, 1.0, 1.0, 'contoh', 'Takaran contoh; owner mengisi takaran final lewat menu Resep'),
  (18, 4, 6, 1.0, 1.0, 1.0, 1.0, 'contoh', 'Takaran contoh; owner mengisi takaran final lewat menu Resep'),
  (19, 4, 7, 1.0, 1.0, 1.0, 1.0, 'contoh', 'Takaran contoh; owner mengisi takaran final lewat menu Resep'),
  (20, 4, 8, 1.0, 1.0, 1.0, 1.0, 'contoh', 'Takaran contoh; owner mengisi takaran final lewat menu Resep'),
  (21, 5, 4, 25.0, 1.0, 1.0, 1.0, 'contoh', 'Takaran contoh; owner mengisi takaran final lewat menu Resep'),
  (22, 5, 5, 2.0, 1.0, 1.0, 1.0, 'contoh', 'Takaran contoh; owner mengisi takaran final lewat menu Resep'),
  (23, 5, 6, 1.0, 1.0, 1.0, 1.0, 'contoh', 'Takaran contoh; owner mengisi takaran final lewat menu Resep'),
  (24, 5, 7, 1.0, 1.0, 1.0, 1.0, 'contoh', 'Takaran contoh; owner mengisi takaran final lewat menu Resep'),
  (25, 5, 8, 1.0, 1.0, 1.0, 1.0, 'contoh', 'Takaran contoh; owner mengisi takaran final lewat menu Resep'),
  (26, 6, 4, 35.0, 1.0, 1.0, 1.0, 'contoh', 'Takaran contoh; owner mengisi takaran final lewat menu Resep'),
  (27, 6, 5, 3.0, 1.0, 1.0, 1.0, 'contoh', 'Takaran contoh; owner mengisi takaran final lewat menu Resep'),
  (28, 6, 6, 1.0, 1.0, 1.0, 1.0, 'contoh', 'Takaran contoh; owner mengisi takaran final lewat menu Resep'),
  (29, 6, 7, 1.0, 1.0, 1.0, 1.0, 'contoh', 'Takaran contoh; owner mengisi takaran final lewat menu Resep'),
  (30, 6, 8, 1.0, 1.0, 1.0, 1.0, 'contoh', 'Takaran contoh; owner mengisi takaran final lewat menu Resep'),
  (31, 7, 4, 40.0, 1.0, 1.0, 1.0, 'contoh', 'Takaran contoh; owner mengisi takaran final lewat menu Resep'),
  (32, 7, 5, 3.0, 1.0, 1.0, 1.0, 'contoh', 'Takaran contoh; owner mengisi takaran final lewat menu Resep'),
  (33, 7, 6, 1.0, 1.0, 1.0, 1.0, 'contoh', 'Takaran contoh; owner mengisi takaran final lewat menu Resep'),
  (34, 7, 7, 1.0, 1.0, 1.0, 1.0, 'contoh', 'Takaran contoh; owner mengisi takaran final lewat menu Resep'),
  (35, 7, 8, 1.0, 1.0, 1.0, 1.0, 'contoh', 'Takaran contoh; owner mengisi takaran final lewat menu Resep');

-- Pesanan contoh (id 17 = klaim cuci ulang/garansi atas pesanan 1)
INSERT INTO pesanan (id, kode_pesanan, jenis, pesanan_asal_id, pelanggan_id, tanggal_pesan, status, status_pembayaran, metode_pembayaran, tanggal_bayar, serah_terima, drop_point, kurir, teknisi, subtotal, diskon_promo, diskon_voucher, diskon_referral, promo_id, voucher_id, referral_id, biaya_layanan, ongkir, total_bayar, poin_didapat, tanggal_packing, tanggal_selesai, tanggal_batal, stok_terpotong_pada, catatan) VALUES
  (1, 'KNF-CONTOH-0001', 'baru', NULL, 1, '2026-10-03 09:10:00', 'selesai', 'lunas', 'QRIS', '2026-10-03 09:15:00', 'pickup', NULL, 'Teknisi Contoh A', 'Teknisi Contoh B', 60000, 0, 0, 0, NULL, NULL, NULL, 1000, 0, 61000, 61, '2026-10-05 14:00:00', '2026-10-06 10:00:00', NULL, '2026-10-05 14:00:00', 'Data contoh'),
  (2, 'KNF-CONTOH-0002', 'baru', NULL, 2, '2026-10-08 11:20:00', 'selesai', 'lunas', 'GoPay', '2026-10-08 11:25:00', 'pickup', NULL, 'Teknisi Contoh A', 'Teknisi Contoh B', 70000, 0, 0, 0, NULL, NULL, NULL, 1000, 0, 71000, 71, '2026-10-10 13:00:00', '2026-10-11 09:30:00', NULL, '2026-10-10 13:00:00', 'Data contoh'),
  (3, 'KNF-CONTOH-0003', 'baru', NULL, 3, '2026-10-12 15:45:00', 'selesai', 'lunas', 'OVO', '2026-10-12 15:50:00', 'drop_point', 'Drop Point Contoh 1', 'Teknisi Contoh A', 'Teknisi Contoh B', 80000, 0, 0, 0, NULL, NULL, NULL, 1000, 0, 81000, 81, '2026-10-15 10:30:00', '2026-10-16 16:00:00', NULL, '2026-10-15 10:30:00', 'Data contoh'),
  (4, 'KNF-CONTOH-0004', 'baru', NULL, 4, '2026-10-15 08:30:00', 'selesai', 'lunas', 'DANA', '2026-10-15 08:35:00', 'pickup', NULL, 'Teknisi Contoh A', 'Teknisi Contoh B', 60000, 6000, 0, 0, 1, NULL, NULL, 1000, 0, 55000, 55, '2026-10-17 11:00:00', '2026-10-18 09:00:00', NULL, '2026-10-17 11:00:00', 'Data contoh'),
  (5, 'KNF-CONTOH-0005', 'baru', NULL, 5, '2026-10-18 10:05:00', 'selesai', 'lunas', 'Virtual Account', '2026-10-18 10:10:00', 'pickup', NULL, 'Teknisi Contoh A', 'Teknisi Contoh B', 198000, 0, 5000, 0, NULL, 2, NULL, 1000, 0, 194000, 194, '2026-10-22 15:00:00', '2026-10-23 10:00:00', NULL, '2026-10-22 15:00:00', 'Data contoh'),
  (6, 'KNF-CONTOH-0006', 'baru', NULL, 1, '2026-10-22 13:40:00', 'selesai', 'lunas', 'QRIS', '2026-10-22 13:45:00', 'pickup', NULL, 'Teknisi Contoh A', 'Teknisi Contoh B', 65000, 0, 0, 3000, NULL, NULL, 3, 1000, 0, 63000, 63, '2026-10-25 10:00:00', '2026-10-26 14:20:00', NULL, '2026-10-25 10:00:00', 'Data contoh'),
  (7, 'KNF-CONTOH-0007', 'baru', NULL, 6, '2026-10-28 09:15:00', 'selesai', 'lunas', 'GoPay', '2026-10-28 09:20:00', 'pickup', NULL, 'Teknisi Contoh A', 'Teknisi Contoh B', 70000, 0, 0, 0, NULL, NULL, NULL, 1000, 0, 71000, 71, '2026-10-29 12:00:00', '2026-10-30 09:45:00', NULL, '2026-10-29 12:00:00', 'Data contoh'),
  (8, 'KNF-CONTOH-0008', 'baru', NULL, 2, '2026-11-05 16:00:00', 'dibatalkan', 'refund', 'OVO', '2026-11-05 16:05:00', 'pickup', NULL, 'Teknisi Contoh A', NULL, 35000, 0, 0, 0, NULL, NULL, NULL, 1000, 0, 36000, 0, NULL, NULL, '2026-11-06 09:00:00', NULL, 'Data contoh'),
  (9, 'KNF-CONTOH-0009', 'baru', NULL, 7, '2026-11-10 10:10:00', 'selesai', 'lunas', 'DANA', '2026-11-10 10:15:00', 'drop_point', 'Drop Point Contoh 1', 'Teknisi Contoh A', 'Teknisi Contoh B', 35000, 0, 0, 0, NULL, NULL, NULL, 1000, 0, 36000, 36, '2026-11-12 11:30:00', '2026-11-13 10:00:00', NULL, '2026-11-12 11:30:00', 'Data contoh'),
  (10, 'KNF-CONTOH-0010', 'baru', NULL, 3, '2026-11-14 12:00:00', 'selesai', 'lunas', 'Virtual Account', '2026-11-14 12:05:00', 'pickup', NULL, 'Teknisi Contoh A', 'Teknisi Contoh B', 120000, 0, 0, 0, NULL, NULL, NULL, 1000, 0, 121000, 121, '2026-11-17 14:00:00', '2026-11-18 11:00:00', NULL, '2026-11-17 14:00:00', 'Data contoh'),
  (11, 'KNF-CONTOH-0011', 'baru', NULL, 8, '2026-11-20 09:00:00', 'packing', 'lunas', 'QRIS', '2026-11-20 09:05:00', 'pickup', NULL, 'Teknisi Contoh A', 'Teknisi Contoh B', 60000, 0, 0, 0, NULL, NULL, NULL, 1000, 0, 61000, 0, '2026-11-26 10:00:00', NULL, NULL, '2026-11-26 10:00:00', 'Data contoh'),
  (12, 'KNF-CONTOH-0012', 'baru', NULL, 4, '2026-11-23 14:00:00', 'inspeksi_sepatu', 'lunas', 'GoPay', '2026-11-23 14:05:00', 'pickup', NULL, 'Teknisi Contoh A', NULL, 70000, 0, 0, 0, NULL, NULL, NULL, 1000, 0, 71000, 0, NULL, NULL, NULL, NULL, 'Data contoh'),
  (13, 'KNF-CONTOH-0013', 'baru', NULL, 9, '2026-11-25 10:30:00', 'tugaskan_teknisi', 'lunas', 'OVO', '2026-11-25 10:35:00', 'pickup', NULL, 'Teknisi Contoh A', 'Teknisi Contoh B', 35000, 0, 0, 0, NULL, NULL, NULL, 1000, 0, 36000, 0, NULL, NULL, NULL, NULL, 'Data contoh'),
  (14, 'KNF-CONTOH-0014', 'baru', NULL, 5, '2026-11-26 08:45:00', 'tugaskan_kurir', 'lunas', 'DANA', '2026-11-26 08:50:00', 'pickup', NULL, 'Teknisi Contoh A', NULL, 60000, 0, 0, 0, NULL, NULL, NULL, 1000, 0, 61000, 0, NULL, NULL, NULL, NULL, 'Data contoh'),
  (15, 'KNF-CONTOH-0015', 'baru', NULL, 10, '2026-11-27 09:20:00', 'pesanan_masuk', 'lunas', 'Virtual Account', '2026-11-27 09:25:00', 'pickup', NULL, NULL, NULL, 35000, 0, 0, 0, NULL, NULL, NULL, 1000, 0, 36000, 0, NULL, NULL, NULL, NULL, 'Data contoh'),
  (16, 'KNF-CONTOH-0016', 'baru', NULL, 6, '2026-11-27 15:10:00', 'pesanan_masuk', 'menunggu', NULL, NULL, 'pickup', NULL, NULL, NULL, 60000, 0, 0, 0, NULL, NULL, NULL, 1000, 0, 61000, 0, NULL, NULL, NULL, NULL, 'Data contoh'),
  (17, 'KNF-CONTOH-0017-GR', 'cuci_ulang', 1, 1, '2026-10-12 10:00:00', 'selesai', 'lunas', NULL, NULL, 'pickup', NULL, 'Teknisi Contoh A', 'Teknisi Contoh B', 0, 0, 0, 0, NULL, NULL, NULL, 0, 0, 0, 0, '2026-10-14 11:00:00', '2026-10-15 10:00:00', NULL, '2026-10-14 11:00:00', 'Klaim garansi atas pesanan 1. Data contoh');

INSERT INTO item_pesanan (id, pesanan_id, layanan_id, jumlah, jumlah_pasang, tingkat_kotor, harga_satuan, add_on, harga_add_on, subtotal, catatan) VALUES
  (1, 1, 2, 1, 1, 'regular', 60000, NULL, 0, 60000, NULL),
  (2, 2, 1, 2, 2, 'mild', 35000, NULL, 0, 70000, NULL),
  (3, 3, 4, 1, 1, 'hard', 70000, 'Water repellent (contoh)', 10000, 80000, NULL),
  (4, 4, 2, 1, 1, 'regular', 60000, NULL, 0, 60000, NULL),
  (5, 5, 7, 1, 4, 'regular', 198000, NULL, 0, 198000, NULL),
  (6, 6, 6, 1, 1, 'regular', 65000, NULL, 0, 65000, NULL),
  (7, 7, 3, 1, 1, 'hard', 70000, NULL, 0, 70000, NULL),
  (8, 8, 5, 1, 1, 'regular', 35000, NULL, 0, 35000, NULL),
  (9, 9, 1, 1, 1, 'regular', 35000, NULL, 0, 35000, NULL),
  (10, 10, 2, 2, 2, 'mild', 60000, NULL, 0, 120000, NULL),
  (11, 11, 2, 1, 1, 'regular', 60000, NULL, 0, 60000, NULL),
  (12, 12, 4, 1, 1, 'regular', 70000, NULL, 0, 70000, NULL),
  (13, 13, 1, 1, 1, 'regular', 35000, NULL, 0, 35000, NULL),
  (14, 14, 2, 1, 1, 'regular', 60000, NULL, 0, 60000, NULL),
  (15, 15, 1, 1, 1, 'regular', 35000, NULL, 0, 35000, NULL),
  (16, 16, 2, 1, 1, 'regular', 60000, NULL, 0, 60000, NULL),
  (17, 17, 2, 1, 1, 'regular', 0, NULL, 0, 0, 'Klaim cuci ulang (garansi)');

-- Pembelian: satu baris = satu item; nomor_nota mengelompokkan item satu nota
INSERT INTO pembelian (id, nomor_nota, tanggal, supplier_id, bahan_id, jumlah, harga_satuan, subtotal, foto_nota, catatan, dibuat_oleh) VALUES
  (1, 'NOTA-CONTOH-001', '2026-09-10 10:00:00', 1, 6, 100.0, 1500.0, 150000, NULL, 'Data contoh (tanpa foto nota)', 1),
  (2, 'NOTA-CONTOH-002', '2026-10-05 10:00:00', 2, 1, 10000.0, 10.0, 100000, NULL, 'Data contoh (tanpa foto nota)', 1),
  (3, 'NOTA-CONTOH-002', '2026-10-05 10:00:00', 2, 2, 2000.0, 60.0, 120000, NULL, 'Data contoh (tanpa foto nota)', 1),
  (4, 'NOTA-CONTOH-002', '2026-10-05 10:00:00', 2, 3, 500.0, 150.0, 75000, NULL, 'Data contoh (tanpa foto nota)', 1),
  (5, 'NOTA-CONTOH-003', '2026-10-20 10:00:00', 3, 9, 5.0, 15000.0, 75000, NULL, 'Data contoh (tanpa foto nota)', 1);

-- Produksi batch (bahan baku tercatat di mutasi_stok berjenis produksi_keluar)
INSERT INTO produksi_batch (id, kode, tanggal, bahan_hasil_id, jumlah_hasil, total_biaya, modal_per_ml, catatan, dibuat_oleh) VALUES
  (1, 'BATCH-CONTOH-001', '2026-09-12 09:00:00', 4, 1000.0, 17500, 17.5, 'Data contoh', 1),
  (2, 'BATCH-CONTOH-002', '2026-09-12 10:00:00', 5, 500.0, 19000, 38.0, 'Data contoh', 1);

INSERT INTO stock_opname (id, bahan_id, tanggal, stok_sistem, stok_fisik, selisih, sudah_dikoreksi, catatan, dibuat_oleh) VALUES
  (1, 4, '2026-11-21 10:00:00', 460.0, 440.0, -20.0, 1, 'Contoh: sisa fisik kurang 20 ml', 2);

-- Kartu stok (urut waktu)
INSERT INTO mutasi_stok (id, bahan_id, tanggal, jenis, jumlah, harga_per_satuan, nilai, stok_setelah, pesanan_id, pembelian_id, produksi_batch_id, stock_opname_id, keterangan, dibuat_oleh) VALUES
  (1, 1, '2026-09-01 08:00:00', 'saldo_awal', 5000.0, 10.0, 50000, 5000.0, NULL, NULL, NULL, NULL, 'Saldo awal (contoh)', 1),
  (2, 2, '2026-09-01 08:00:00', 'saldo_awal', 1000.0, 60.0, 60000, 1000.0, NULL, NULL, NULL, NULL, 'Saldo awal (contoh)', 1),
  (3, 3, '2026-09-01 08:00:00', 'saldo_awal', 300.0, 150.0, 45000, 300.0, NULL, NULL, NULL, NULL, 'Saldo awal (contoh)', 1),
  (4, 6, '2026-09-01 08:00:00', 'saldo_awal', 40.0, 1500.0, 60000, 40.0, NULL, NULL, NULL, NULL, 'Saldo awal (contoh)', 1),
  (5, 7, '2026-09-01 08:00:00', 'saldo_awal', 24.0, 400.0, 9600, 24.0, NULL, NULL, NULL, NULL, 'Saldo awal (contoh)', 1),
  (6, 8, '2026-09-01 08:00:00', 'saldo_awal', 16.0, 150.0, 2400, 16.0, NULL, NULL, NULL, NULL, 'Saldo awal (contoh)', 1),
  (7, 9, '2026-09-01 08:00:00', 'saldo_awal', 3.0, 15000.0, 45000, 3.0, NULL, NULL, NULL, NULL, 'Saldo awal (contoh)', 1),
  (8, 10, '2026-09-01 08:00:00', 'saldo_awal', 2.0, 45000.0, 90000, 2.0, NULL, NULL, NULL, NULL, 'Saldo awal (contoh)', 1),
  (9, 11, '2026-09-01 08:00:00', 'saldo_awal', 20.0, 2000.0, 40000, 20.0, NULL, NULL, NULL, NULL, 'Saldo awal (contoh)', 1),
  (10, 12, '2026-09-01 08:00:00', 'saldo_awal', 1.0, 450000.0, 450000, 1.0, NULL, NULL, NULL, NULL, 'Saldo awal (contoh)', 1),
  (11, 6, '2026-09-10 10:00:00', 'pembelian', 100.0, 1500.0, 150000, 140.0, NULL, 1, NULL, NULL, 'Pembelian NOTA-CONTOH-001', 1),
  (12, 1, '2026-09-12 09:00:00', 'produksi_keluar', -850.0, 10.0, -8500, 4150.0, NULL, NULL, 1, NULL, 'Bahan baku BATCH-CONTOH-001', 1),
  (13, 2, '2026-09-12 09:00:00', 'produksi_keluar', -150.0, 60.0, -9000, 850.0, NULL, NULL, 1, NULL, 'Bahan baku BATCH-CONTOH-001', 1),
  (14, 4, '2026-09-12 09:00:00', 'produksi_masuk', 1000.0, 17.5, 17500, 1000.0, NULL, NULL, 1, NULL, 'Hasil BATCH-CONTOH-001', 1),
  (15, 3, '2026-09-12 10:00:00', 'produksi_keluar', -100.0, 150.0, -15000, 200.0, NULL, NULL, 2, NULL, 'Bahan baku BATCH-CONTOH-002', 1),
  (16, 1, '2026-09-12 10:00:00', 'produksi_keluar', -400.0, 10.0, -4000, 3750.0, NULL, NULL, 2, NULL, 'Bahan baku BATCH-CONTOH-002', 1),
  (17, 5, '2026-09-12 10:00:00', 'produksi_masuk', 500.0, 38.0, 19000, 500.0, NULL, NULL, 2, NULL, 'Hasil BATCH-CONTOH-002', 1),
  (18, 1, '2026-10-05 10:00:00', 'pembelian', 10000.0, 10.0, 100000, 13750.0, NULL, 2, NULL, NULL, 'Pembelian NOTA-CONTOH-002', 1),
  (19, 2, '2026-10-05 10:00:00', 'pembelian', 2000.0, 60.0, 120000, 2850.0, NULL, 3, NULL, NULL, 'Pembelian NOTA-CONTOH-002', 1),
  (20, 3, '2026-10-05 10:00:00', 'pembelian', 500.0, 150.0, 75000, 700.0, NULL, 4, NULL, NULL, 'Pembelian NOTA-CONTOH-002', 1),
  (21, 4, '2026-10-05 14:00:00', 'pemakaian_pesanan', -40.0, 17.5, -700, 960.0, 1, NULL, NULL, NULL, 'Dipotong saat Packing', 1),
  (22, 5, '2026-10-05 14:00:00', 'pemakaian_pesanan', -3.0, 38.0, -114, 497.0, 1, NULL, NULL, NULL, 'Dipotong saat Packing', 1),
  (23, 6, '2026-10-05 14:00:00', 'pemakaian_pesanan', -1.0, 1500.0, -1500, 139.0, 1, NULL, NULL, NULL, 'Dipotong saat Packing', 1),
  (24, 7, '2026-10-05 14:00:00', 'pemakaian_pesanan', -1.0, 400.0, -400, 23.0, 1, NULL, NULL, NULL, 'Dipotong saat Packing', 1),
  (25, 8, '2026-10-05 14:00:00', 'pemakaian_pesanan', -1.0, 150.0, -150, 15.0, 1, NULL, NULL, NULL, 'Dipotong saat Packing', 1),
  (26, 4, '2026-10-10 13:00:00', 'pemakaian_pesanan', -50.0, 17.5, -875, 910.0, 2, NULL, NULL, NULL, 'Dipotong saat Packing', 1),
  (27, 5, '2026-10-10 13:00:00', 'pemakaian_pesanan', -4.0, 38.0, -152, 493.0, 2, NULL, NULL, NULL, 'Dipotong saat Packing', 1),
  (28, 6, '2026-10-10 13:00:00', 'pemakaian_pesanan', -2.0, 1500.0, -3000, 137.0, 2, NULL, NULL, NULL, 'Dipotong saat Packing', 1),
  (29, 7, '2026-10-10 13:00:00', 'pemakaian_pesanan', -2.0, 400.0, -800, 21.0, 2, NULL, NULL, NULL, 'Dipotong saat Packing', 1),
  (30, 8, '2026-10-10 13:00:00', 'pemakaian_pesanan', -2.0, 150.0, -300, 13.0, 2, NULL, NULL, NULL, 'Dipotong saat Packing', 1),
  (31, 4, '2026-10-14 11:00:00', 'pemakaian_garansi', -40.0, 17.5, -700, 870.0, 17, NULL, NULL, NULL, 'Klaim cuci ulang (garansi)', 1),
  (32, 5, '2026-10-14 11:00:00', 'pemakaian_garansi', -3.0, 38.0, -114, 490.0, 17, NULL, NULL, NULL, 'Klaim cuci ulang (garansi)', 1),
  (33, 6, '2026-10-14 11:00:00', 'pemakaian_garansi', -1.0, 1500.0, -1500, 136.0, 17, NULL, NULL, NULL, 'Klaim cuci ulang (garansi)', 1),
  (34, 7, '2026-10-14 11:00:00', 'pemakaian_garansi', -1.0, 400.0, -400, 20.0, 17, NULL, NULL, NULL, 'Klaim cuci ulang (garansi)', 1),
  (35, 8, '2026-10-14 11:00:00', 'pemakaian_garansi', -1.0, 150.0, -150, 12.0, 17, NULL, NULL, NULL, 'Klaim cuci ulang (garansi)', 1),
  (36, 4, '2026-10-15 10:30:00', 'pemakaian_pesanan', -30.0, 17.5, -525, 840.0, 3, NULL, NULL, NULL, 'Dipotong saat Packing', 1),
  (37, 5, '2026-10-15 10:30:00', 'pemakaian_pesanan', -3.0, 38.0, -114, 487.0, 3, NULL, NULL, NULL, 'Dipotong saat Packing', 1),
  (38, 6, '2026-10-15 10:30:00', 'pemakaian_pesanan', -1.0, 1500.0, -1500, 135.0, 3, NULL, NULL, NULL, 'Dipotong saat Packing', 1),
  (39, 7, '2026-10-15 10:30:00', 'pemakaian_pesanan', -1.0, 400.0, -400, 19.0, 3, NULL, NULL, NULL, 'Dipotong saat Packing', 1),
  (40, 8, '2026-10-15 10:30:00', 'pemakaian_pesanan', -1.0, 150.0, -150, 11.0, 3, NULL, NULL, NULL, 'Dipotong saat Packing', 1),
  (41, 4, '2026-10-17 11:00:00', 'pemakaian_pesanan', -40.0, 17.5, -700, 800.0, 4, NULL, NULL, NULL, 'Dipotong saat Packing', 1),
  (42, 5, '2026-10-17 11:00:00', 'pemakaian_pesanan', -3.0, 38.0, -114, 484.0, 4, NULL, NULL, NULL, 'Dipotong saat Packing', 1),
  (43, 6, '2026-10-17 11:00:00', 'pemakaian_pesanan', -1.0, 1500.0, -1500, 134.0, 4, NULL, NULL, NULL, 'Dipotong saat Packing', 1),
  (44, 7, '2026-10-17 11:00:00', 'pemakaian_pesanan', -1.0, 400.0, -400, 18.0, 4, NULL, NULL, NULL, 'Dipotong saat Packing', 1),
  (45, 8, '2026-10-17 11:00:00', 'pemakaian_pesanan', -1.0, 150.0, -150, 10.0, 4, NULL, NULL, NULL, 'Dipotong saat Packing', 1),
  (46, 9, '2026-10-20 10:00:00', 'pembelian', 5.0, 15000.0, 75000, 8.0, NULL, 5, NULL, NULL, 'Pembelian NOTA-CONTOH-003', 1),
  (47, 4, '2026-10-22 15:00:00', 'pemakaian_pesanan', -160.0, 17.5, -2800, 640.0, 5, NULL, NULL, NULL, 'Dipotong saat Packing', 1),
  (48, 5, '2026-10-22 15:00:00', 'pemakaian_pesanan', -12.0, 38.0, -456, 472.0, 5, NULL, NULL, NULL, 'Dipotong saat Packing', 1),
  (49, 6, '2026-10-22 15:00:00', 'pemakaian_pesanan', -4.0, 1500.0, -6000, 130.0, 5, NULL, NULL, NULL, 'Dipotong saat Packing', 1),
  (50, 7, '2026-10-22 15:00:00', 'pemakaian_pesanan', -4.0, 400.0, -1600, 14.0, 5, NULL, NULL, NULL, 'Dipotong saat Packing', 1),
  (51, 8, '2026-10-22 15:00:00', 'pemakaian_pesanan', -4.0, 150.0, -600, 6.0, 5, NULL, NULL, NULL, 'Dipotong saat Packing', 1),
  (52, 4, '2026-10-25 10:00:00', 'pemakaian_pesanan', -35.0, 17.5, -613, 605.0, 6, NULL, NULL, NULL, 'Dipotong saat Packing', 1),
  (53, 5, '2026-10-25 10:00:00', 'pemakaian_pesanan', -3.0, 38.0, -114, 469.0, 6, NULL, NULL, NULL, 'Dipotong saat Packing', 1),
  (54, 6, '2026-10-25 10:00:00', 'pemakaian_pesanan', -1.0, 1500.0, -1500, 129.0, 6, NULL, NULL, NULL, 'Dipotong saat Packing', 1),
  (55, 7, '2026-10-25 10:00:00', 'pemakaian_pesanan', -1.0, 400.0, -400, 13.0, 6, NULL, NULL, NULL, 'Dipotong saat Packing', 1),
  (56, 8, '2026-10-25 10:00:00', 'pemakaian_pesanan', -1.0, 150.0, -150, 5.0, 6, NULL, NULL, NULL, 'Dipotong saat Packing', 1),
  (57, 4, '2026-10-29 12:00:00', 'pemakaian_pesanan', -40.0, 17.5, -700, 565.0, 7, NULL, NULL, NULL, 'Dipotong saat Packing', 1),
  (58, 5, '2026-10-29 12:00:00', 'pemakaian_pesanan', -3.0, 38.0, -114, 466.0, 7, NULL, NULL, NULL, 'Dipotong saat Packing', 1),
  (59, 6, '2026-10-29 12:00:00', 'pemakaian_pesanan', -1.0, 1500.0, -1500, 128.0, 7, NULL, NULL, NULL, 'Dipotong saat Packing', 1),
  (60, 7, '2026-10-29 12:00:00', 'pemakaian_pesanan', -1.0, 400.0, -400, 12.0, 7, NULL, NULL, NULL, 'Dipotong saat Packing', 1),
  (61, 8, '2026-10-29 12:00:00', 'pemakaian_pesanan', -1.0, 150.0, -150, 4.0, 7, NULL, NULL, NULL, 'Dipotong saat Packing', 1),
  (62, 4, '2026-11-12 11:30:00', 'pemakaian_pesanan', -25.0, 17.5, -438, 540.0, 9, NULL, NULL, NULL, 'Dipotong saat Packing', 1),
  (63, 5, '2026-11-12 11:30:00', 'pemakaian_pesanan', -2.0, 38.0, -76, 464.0, 9, NULL, NULL, NULL, 'Dipotong saat Packing', 1),
  (64, 6, '2026-11-12 11:30:00', 'pemakaian_pesanan', -1.0, 1500.0, -1500, 127.0, 9, NULL, NULL, NULL, 'Dipotong saat Packing', 1),
  (65, 7, '2026-11-12 11:30:00', 'pemakaian_pesanan', -1.0, 400.0, -400, 11.0, 9, NULL, NULL, NULL, 'Dipotong saat Packing', 1),
  (66, 8, '2026-11-12 11:30:00', 'pemakaian_pesanan', -1.0, 150.0, -150, 3.0, 9, NULL, NULL, NULL, 'Dipotong saat Packing', 1),
  (67, 4, '2026-11-17 14:00:00', 'pemakaian_pesanan', -80.0, 17.5, -1400, 460.0, 10, NULL, NULL, NULL, 'Dipotong saat Packing', 1),
  (68, 5, '2026-11-17 14:00:00', 'pemakaian_pesanan', -6.0, 38.0, -228, 458.0, 10, NULL, NULL, NULL, 'Dipotong saat Packing', 1),
  (69, 6, '2026-11-17 14:00:00', 'pemakaian_pesanan', -2.0, 1500.0, -3000, 125.0, 10, NULL, NULL, NULL, 'Dipotong saat Packing', 1),
  (70, 7, '2026-11-17 14:00:00', 'pemakaian_pesanan', -2.0, 400.0, -800, 9.0, 10, NULL, NULL, NULL, 'Dipotong saat Packing', 1),
  (71, 8, '2026-11-17 14:00:00', 'pemakaian_pesanan', -2.0, 150.0, -300, 1.0, 10, NULL, NULL, NULL, 'Dipotong saat Packing', 1),
  (72, 4, '2026-11-21 10:00:00', 'opname', -20.0, 17.5, -350, 440.0, NULL, NULL, NULL, 1, 'Koreksi hasil stock opname', 1),
  (73, 4, '2026-11-26 10:00:00', 'pemakaian_pesanan', -40.0, 17.5, -700, 400.0, 11, NULL, NULL, NULL, 'Dipotong saat Packing', 1),
  (74, 5, '2026-11-26 10:00:00', 'pemakaian_pesanan', -3.0, 38.0, -114, 455.0, 11, NULL, NULL, NULL, 'Dipotong saat Packing', 1),
  (75, 6, '2026-11-26 10:00:00', 'pemakaian_pesanan', -1.0, 1500.0, -1500, 124.0, 11, NULL, NULL, NULL, 'Dipotong saat Packing', 1),
  (76, 7, '2026-11-26 10:00:00', 'pemakaian_pesanan', -1.0, 400.0, -400, 8.0, 11, NULL, NULL, NULL, 'Dipotong saat Packing', 1),
  (77, 8, '2026-11-26 10:00:00', 'pemakaian_pesanan', -1.0, 150.0, -150, 0.0, 11, NULL, NULL, NULL, 'Dipotong saat Packing', 1);

-- Pendapatan bersih = subtotal - diskon + biaya layanan. Pesanan 8 dibatalkan (refund)
INSERT INTO pendapatan (id, pesanan_id, tanggal, subtotal, diskon, biaya_layanan, pendapatan_bersih, status, tanggal_batal) VALUES
  (1, 1, '2026-10-03', 60000, 0, 1000, 61000, 'tercatat', NULL),
  (2, 2, '2026-10-08', 70000, 0, 1000, 71000, 'tercatat', NULL),
  (3, 3, '2026-10-12', 80000, 0, 1000, 81000, 'tercatat', NULL),
  (4, 4, '2026-10-15', 60000, 6000, 1000, 55000, 'tercatat', NULL),
  (5, 5, '2026-10-18', 198000, 5000, 1000, 194000, 'tercatat', NULL),
  (6, 6, '2026-10-22', 65000, 3000, 1000, 63000, 'tercatat', NULL),
  (7, 7, '2026-10-28', 70000, 0, 1000, 71000, 'tercatat', NULL),
  (8, 8, '2026-11-05', 35000, 0, 1000, 36000, 'dibatalkan', '2026-11-06'),
  (9, 9, '2026-11-10', 35000, 0, 1000, 36000, 'tercatat', NULL),
  (10, 10, '2026-11-14', 120000, 0, 1000, 121000, 'tercatat', NULL),
  (11, 11, '2026-11-20', 60000, 0, 1000, 61000, 'tercatat', NULL),
  (12, 12, '2026-11-23', 70000, 0, 1000, 71000, 'tercatat', NULL),
  (13, 13, '2026-11-25', 35000, 0, 1000, 36000, 'tercatat', NULL),
  (14, 14, '2026-11-26', 60000, 0, 1000, 61000, 'tercatat', NULL),
  (15, 15, '2026-11-27', 35000, 0, 1000, 36000, 'tercatat', NULL);

-- HPP dihitung saat Packing; jenis 'garansi' untuk klaim cuci ulang
INSERT INTO hpp_pesanan (id, pesanan_id, bahan_id, jumlah, harga_per_satuan, nilai, jenis, tanggal) VALUES
  (1, 1, 4, 40.0, 17.5, 700, 'hpp', '2026-10-05'),
  (2, 1, 5, 3.0, 38.0, 114, 'hpp', '2026-10-05'),
  (3, 1, 6, 1.0, 1500.0, 1500, 'hpp', '2026-10-05'),
  (4, 1, 7, 1.0, 400.0, 400, 'hpp', '2026-10-05'),
  (5, 1, 8, 1.0, 150.0, 150, 'hpp', '2026-10-05'),
  (6, 2, 4, 50.0, 17.5, 875, 'hpp', '2026-10-10'),
  (7, 2, 5, 4.0, 38.0, 152, 'hpp', '2026-10-10'),
  (8, 2, 6, 2.0, 1500.0, 3000, 'hpp', '2026-10-10'),
  (9, 2, 7, 2.0, 400.0, 800, 'hpp', '2026-10-10'),
  (10, 2, 8, 2.0, 150.0, 300, 'hpp', '2026-10-10'),
  (11, 3, 4, 30.0, 17.5, 525, 'hpp', '2026-10-15'),
  (12, 3, 5, 3.0, 38.0, 114, 'hpp', '2026-10-15'),
  (13, 3, 6, 1.0, 1500.0, 1500, 'hpp', '2026-10-15'),
  (14, 3, 7, 1.0, 400.0, 400, 'hpp', '2026-10-15'),
  (15, 3, 8, 1.0, 150.0, 150, 'hpp', '2026-10-15'),
  (16, 4, 4, 40.0, 17.5, 700, 'hpp', '2026-10-17'),
  (17, 4, 5, 3.0, 38.0, 114, 'hpp', '2026-10-17'),
  (18, 4, 6, 1.0, 1500.0, 1500, 'hpp', '2026-10-17'),
  (19, 4, 7, 1.0, 400.0, 400, 'hpp', '2026-10-17'),
  (20, 4, 8, 1.0, 150.0, 150, 'hpp', '2026-10-17'),
  (21, 5, 4, 160.0, 17.5, 2800, 'hpp', '2026-10-22'),
  (22, 5, 5, 12.0, 38.0, 456, 'hpp', '2026-10-22'),
  (23, 5, 6, 4.0, 1500.0, 6000, 'hpp', '2026-10-22'),
  (24, 5, 7, 4.0, 400.0, 1600, 'hpp', '2026-10-22'),
  (25, 5, 8, 4.0, 150.0, 600, 'hpp', '2026-10-22'),
  (26, 6, 4, 35.0, 17.5, 613, 'hpp', '2026-10-25'),
  (27, 6, 5, 3.0, 38.0, 114, 'hpp', '2026-10-25'),
  (28, 6, 6, 1.0, 1500.0, 1500, 'hpp', '2026-10-25'),
  (29, 6, 7, 1.0, 400.0, 400, 'hpp', '2026-10-25'),
  (30, 6, 8, 1.0, 150.0, 150, 'hpp', '2026-10-25'),
  (31, 7, 4, 40.0, 17.5, 700, 'hpp', '2026-10-29'),
  (32, 7, 5, 3.0, 38.0, 114, 'hpp', '2026-10-29'),
  (33, 7, 6, 1.0, 1500.0, 1500, 'hpp', '2026-10-29'),
  (34, 7, 7, 1.0, 400.0, 400, 'hpp', '2026-10-29'),
  (35, 7, 8, 1.0, 150.0, 150, 'hpp', '2026-10-29'),
  (36, 9, 4, 25.0, 17.5, 438, 'hpp', '2026-11-12'),
  (37, 9, 5, 2.0, 38.0, 76, 'hpp', '2026-11-12'),
  (38, 9, 6, 1.0, 1500.0, 1500, 'hpp', '2026-11-12'),
  (39, 9, 7, 1.0, 400.0, 400, 'hpp', '2026-11-12'),
  (40, 9, 8, 1.0, 150.0, 150, 'hpp', '2026-11-12'),
  (41, 10, 4, 80.0, 17.5, 1400, 'hpp', '2026-11-17'),
  (42, 10, 5, 6.0, 38.0, 228, 'hpp', '2026-11-17'),
  (43, 10, 6, 2.0, 1500.0, 3000, 'hpp', '2026-11-17'),
  (44, 10, 7, 2.0, 400.0, 800, 'hpp', '2026-11-17'),
  (45, 10, 8, 2.0, 150.0, 300, 'hpp', '2026-11-17'),
  (46, 11, 4, 40.0, 17.5, 700, 'hpp', '2026-11-26'),
  (47, 11, 5, 3.0, 38.0, 114, 'hpp', '2026-11-26'),
  (48, 11, 6, 1.0, 1500.0, 1500, 'hpp', '2026-11-26'),
  (49, 11, 7, 1.0, 400.0, 400, 'hpp', '2026-11-26'),
  (50, 11, 8, 1.0, 150.0, 150, 'hpp', '2026-11-26'),
  (51, 17, 4, 40.0, 17.5, 700, 'garansi', '2026-10-14'),
  (52, 17, 5, 3.0, 38.0, 114, 'garansi', '2026-10-14'),
  (53, 17, 6, 1.0, 1500.0, 1500, 'garansi', '2026-10-14'),
  (54, 17, 7, 1.0, 400.0, 400, 'garansi', '2026-10-14'),
  (55, 17, 8, 1.0, 150.0, 150, 'garansi', '2026-10-14');

-- Biaya. Pembelian bahan BUKAN biaya; hanya alat yang menjadi biaya saat dibeli
INSERT INTO biaya (id, tanggal, kategori_biaya_id, nominal, keterangan, sumber, foto_nota, periode, pesanan_id, pembelian_id, dibuat_oleh) VALUES
  (1, '2026-11-01', 1, 210000, 'Komisi teknisi periode 2026-10 (contoh)', 'otomatis', NULL, '2026-10', NULL, NULL, NULL),
  (2, '2026-11-01', 2, 40000, 'Komisi kurir periode 2026-10 (contoh)', 'otomatis', NULL, '2026-10', NULL, NULL, NULL),
  (3, '2026-11-01', 3, 25000, 'Komisi dropper periode 2026-10 (contoh)', 'otomatis', NULL, '2026-10', NULL, NULL, NULL),
  (4, '2026-10-14', 4, 2864, 'Bahan terpakai klaim cuci ulang pesanan 1', 'otomatis', NULL, NULL, 17, NULL, NULL),
  (5, '2026-10-20', 5, 75000, 'Pembelian sikat sepatu (alat) NOTA-CONTOH-003', 'otomatis', NULL, NULL, NULL, 5, NULL),
  (6, '2026-10-10', 6, 150000, 'Iklan contoh', 'manual', NULL, NULL, NULL, NULL, 1),
  (7, '2026-11-12', 7, 50000, 'Biaya lain-lain contoh', 'manual', NULL, NULL, NULL, NULL, 1);

-- Komisi per orang. Periode 2026-10 sudah dicatat ke biaya; 2026-11 masih draf
INSERT INTO komisi_staff (id, nama_penerima, peran, periode, jumlah, keterangan, status, biaya_id) VALUES
  (1, 'Teknisi Contoh A', 'teknisi', '2026-10', 120000, 'Contoh', 'dicatat_erp', 1),
  (2, 'Teknisi Contoh B', 'teknisi', '2026-10', 90000, 'Contoh', 'dicatat_erp', 1),
  (3, 'Teknisi Contoh A', 'kurir', '2026-10', 40000, 'Contoh', 'dicatat_erp', 2),
  (4, 'Dropper Contoh', 'dropper', '2026-10', 25000, 'Contoh', 'dicatat_erp', 3),
  (5, 'Teknisi Contoh A', 'teknisi', '2026-11', 80000, 'Contoh; belum dicatat ERP (menunggu awal bulan)', 'draf', NULL),
  (6, 'Teknisi Contoh B', 'teknisi', '2026-11', 60000, 'Contoh; belum dicatat ERP (menunggu awal bulan)', 'draf', NULL);

-- Target margin contoh; owner mengisi angka asli
INSERT INTO target_margin (id, layanan_id, target_persen, status_data) VALUES
  (1, 1, 70.0, 'contoh'),
  (2, 2, 70.0, 'contoh'),
  (3, 3, 70.0, 'contoh'),
  (4, 4, 70.0, 'contoh'),
  (5, 5, 70.0, 'contoh'),
  (6, 6, 70.0, 'contoh'),
  (7, 7, 70.0, 'contoh');
