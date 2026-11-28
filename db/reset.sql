-- =============================================================================
-- RESET DATABASE LOKAL: MENGHAPUS SEMUA TABEL DAN DATA.
-- Hanya untuk pengembangan lokal. JANGAN dijalankan pada database produksi.
--
-- Pakai: npx wrangler d1 execute konfy-db --local --file=db/reset.sql
-- Lalu muat ulang: db/schema.sql, kemudian db/seed.sql.
-- =============================================================================

DROP VIEW  IF EXISTS v_laba_pesanan;
DROP VIEW  IF EXISTS v_arus_kas;
DROP VIEW  IF EXISTS v_status_stok;

DROP TABLE IF EXISTS komisi_staff;
DROP TABLE IF EXISTS target_margin;
DROP TABLE IF EXISTS biaya;
DROP TABLE IF EXISTS kategori_biaya;
DROP TABLE IF EXISTS hpp_pesanan;
DROP TABLE IF EXISTS pendapatan;
DROP TABLE IF EXISTS mutasi_stok;
DROP TABLE IF EXISTS stock_opname;
DROP TABLE IF EXISTS produksi_batch;
DROP TABLE IF EXISTS pembelian;
DROP TABLE IF EXISTS supplier;
DROP TABLE IF EXISTS resep_layanan;
DROP TABLE IF EXISTS bahan;
DROP TABLE IF EXISTS item_pesanan;
DROP TABLE IF EXISTS pesanan;
DROP TABLE IF EXISTS promo;
DROP TABLE IF EXISTS layanan;
DROP TABLE IF EXISTS pelanggan;
DROP TABLE IF EXISTS pengguna;
