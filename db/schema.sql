-- =============================================================================
-- KONFY: skema database (Cloudflare D1 / SQLite)
-- Dasar rancangan: CLAUDE.md bagian 7, 8, 9, 10 dan 10.1, serta board FigJam.
--
-- Aturan penamaan & tipe data (CLAUDE.md bagian 10):
--   * Nama tabel & kolom: bahasa Indonesia, snake_case.
--   * Semua JUMLAH UANG: INTEGER, rupiah utuh. Tidak ada desimal.
--   * Satu pengecualian yang disengaja: kolom TARIF per satuan (harga_per_satuan,
--     harga_satuan di pembelian, modal_per_ml) bertipe REAL, karena modal bahan cair
--     bisa pecahan (mis. Rp17,5 per ml). Hasil kali (nilai, total, hpp) tetap
--     dibulatkan ke rupiah utuh: ROUND(jumlah * tarif).
--   * Tanggal & waktu: TEXT format 'YYYY-MM-DD HH:MM:SS' (UTC, bawaan datetime('now')).
--     Kolom bertanda "tanggal" yang hanya butuh hari boleh berisi 'YYYY-MM-DD'.
--   * Jumlah bahan (ml / pcs): REAL, karena hasil opname bisa pecahan.
--
-- Cara memuat (lokal):
--   npx wrangler d1 execute konfy-db --local --file=db/schema.sql
--   npx wrangler d1 execute konfy-db --local --file=db/seed.sql
-- Cara mengulang dari awal (lokal saja, MENGHAPUS DATA): jalankan db/reset.sql dulu.
--
-- Perubahan pada file ini harus lewat PIC Tugas 1 (CLAUDE.md bagian 4).
-- =============================================================================


-- =============================================================================
-- AKSES & STAF (tabel tambahan, CLAUDE.md bagian 10.1)
-- =============================================================================

-- Akun login admin. Kata sandi HANYA disimpan sebagai hash, tidak pernah teks asli.
CREATE TABLE IF NOT EXISTS pengguna (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  username        TEXT    NOT NULL UNIQUE,
  nama            TEXT    NOT NULL,
  password_hash   TEXT    NOT NULL,
  peran           TEXT    NOT NULL CHECK (peran IN ('superadmin', 'admin')),
  aktif           INTEGER NOT NULL DEFAULT 1 CHECK (aktif IN (0, 1)),
  dibuat_pada     TEXT    NOT NULL DEFAULT (datetime('now')),
  terakhir_login  TEXT
);


-- =============================================================================
-- CRM: pesanan & pelanggan
-- =============================================================================

CREATE TABLE IF NOT EXISTS pelanggan (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  nama          TEXT    NOT NULL,
  no_hp         TEXT,
  email         TEXT,
  alamat        TEXT,
  status_member TEXT    NOT NULL DEFAULT 'reguler' CHECK (status_member IN ('reguler', 'member')),
  poin          INTEGER NOT NULL DEFAULT 0,
  dibuat_pada   TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- Katalog layanan (data dari CLAUDE.md bagian 6).
-- pasang_per_unit: 1 untuk layanan biasa; 4 untuk Paket Hemat (1 paket = 4 pasang).
CREATE TABLE IF NOT EXISTS layanan (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  kode             TEXT    NOT NULL UNIQUE,
  nama             TEXT    NOT NULL,
  harga            INTEGER NOT NULL CHECK (harga >= 0),
  durasi_jam       INTEGER,                       -- NULL = belum ditentukan
  kategori_barang  TEXT    NOT NULL CHECK (kategori_barang IN ('Sepatu', 'Tas', 'Topi', 'Helm', 'Paket')),
  pasang_per_unit  INTEGER NOT NULL DEFAULT 1 CHECK (pasang_per_unit >= 1),
  aktif            INTEGER NOT NULL DEFAULT 1 CHECK (aktif IN (0, 1))
);

-- Kode promo, voucher member, dan kode referral staff (CLAUDE.md bagian 6).
CREATE TABLE IF NOT EXISTS promo (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  kode           TEXT    NOT NULL UNIQUE,
  jenis          TEXT    NOT NULL CHECK (jenis IN ('promo', 'voucher', 'referral')),
  nama           TEXT    NOT NULL,
  tipe_diskon    TEXT    NOT NULL CHECK (tipe_diskon IN ('persen', 'nominal')),
  nilai          INTEGER NOT NULL CHECK (nilai >= 0),   -- persen (0-100) atau rupiah
  maks_diskon    INTEGER,                               -- batas rupiah untuk tipe persen
  staff_pemilik  TEXT,                                  -- diisi untuk jenis 'referral'
  berlaku_dari   TEXT,
  berlaku_sampai TEXT,
  aktif          INTEGER NOT NULL DEFAULT 1 CHECK (aktif IN (0, 1))
);

-- Tahapan (CLAUDE.md bagian 6):
--   pesanan_masuk -> tugaskan_kurir -> inspeksi_sepatu -> tugaskan_teknisi -> packing -> selesai | dibatalkan
-- Klaim cuci ulang (garansi) dicatat sebagai pesanan BARU berjenis 'cuci_ulang'
-- yang menunjuk pesanan asalnya (pesanan_asal_id), total_bayar 0, tanpa pendapatan.
-- ASUMSI rancangan Tugas 1: CLAUDE.md belum menjelaskan bentuk data klaim garansi.
-- stok_terpotong_pada: penanda agar stok tidak terpotong dua kali untuk pesanan yang sama.
-- Pendapatan bersih = subtotal - semua diskon + biaya_layanan (ongkir tidak masuk; saat ini gratis).
CREATE TABLE IF NOT EXISTS pesanan (
  id                   INTEGER PRIMARY KEY AUTOINCREMENT,
  kode_pesanan         TEXT    NOT NULL UNIQUE,
  jenis                TEXT    NOT NULL DEFAULT 'baru' CHECK (jenis IN ('baru', 'cuci_ulang')),
  pesanan_asal_id      INTEGER REFERENCES pesanan (id),
  pelanggan_id         INTEGER NOT NULL REFERENCES pelanggan (id),
  tanggal_pesan        TEXT    NOT NULL,
  status               TEXT    NOT NULL DEFAULT 'pesanan_masuk'
                         CHECK (status IN ('pesanan_masuk', 'tugaskan_kurir', 'inspeksi_sepatu',
                                           'tugaskan_teknisi', 'packing', 'selesai', 'dibatalkan')),
  status_pembayaran    TEXT    NOT NULL DEFAULT 'menunggu' CHECK (status_pembayaran IN ('menunggu', 'lunas', 'refund')),
  metode_pembayaran    TEXT,                                   -- QRIS, GoPay, OVO, DANA, Virtual Account
  tanggal_bayar        TEXT,
  serah_terima         TEXT    CHECK (serah_terima IN ('pickup', 'drop_point')),
  drop_point           TEXT,
  kurir                TEXT,
  teknisi              TEXT,
  subtotal             INTEGER NOT NULL DEFAULT 0,
  diskon_promo         INTEGER NOT NULL DEFAULT 0,
  diskon_voucher       INTEGER NOT NULL DEFAULT 0,
  diskon_referral      INTEGER NOT NULL DEFAULT 0,
  promo_id             INTEGER REFERENCES promo (id),
  voucher_id           INTEGER REFERENCES promo (id),
  referral_id          INTEGER REFERENCES promo (id),
  biaya_layanan        INTEGER NOT NULL DEFAULT 1000,
  ongkir               INTEGER NOT NULL DEFAULT 0,
  total_bayar          INTEGER NOT NULL DEFAULT 0,
  poin_didapat         INTEGER NOT NULL DEFAULT 0,
  tanggal_packing      TEXT,
  tanggal_selesai      TEXT,
  tanggal_batal        TEXT,
  stok_terpotong_pada  TEXT,
  catatan              TEXT,
  dibuat_pada          TEXT    NOT NULL DEFAULT (datetime('now')),
  CHECK ((jenis = 'baru' AND pesanan_asal_id IS NULL) OR (jenis = 'cuci_ulang' AND pesanan_asal_id IS NOT NULL))
);

-- jumlah        = jumlah unit layanan yang dipesan (untuk Paket Hemat: jumlah paket).
-- jumlah_pasang = pasang yang dikerjakan = jumlah x layanan.pasang_per_unit.
--                 Angka inilah pengali resep saat stok dipotong.
CREATE TABLE IF NOT EXISTS item_pesanan (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  pesanan_id      INTEGER NOT NULL REFERENCES pesanan (id) ON DELETE CASCADE,
  layanan_id      INTEGER NOT NULL REFERENCES layanan (id),
  jumlah          INTEGER NOT NULL DEFAULT 1 CHECK (jumlah >= 1),
  jumlah_pasang   INTEGER NOT NULL DEFAULT 1 CHECK (jumlah_pasang >= 1),
  tingkat_kotor   TEXT    NOT NULL DEFAULT 'regular' CHECK (tingkat_kotor IN ('mild', 'regular', 'hard')),
  harga_satuan    INTEGER NOT NULL CHECK (harga_satuan >= 0),
  add_on          TEXT,
  harga_add_on    INTEGER NOT NULL DEFAULT 0 CHECK (harga_add_on >= 0),
  subtotal        INTEGER NOT NULL CHECK (subtotal >= 0),   -- jumlah x harga_satuan + harga_add_on
  catatan         TEXT
);


-- =============================================================================
-- SCM: stok & pengadaan bahan
-- =============================================================================

-- jenis: cair (ml, dipotong sesuai takaran resep) | satuan (pcs, 1 per pasang)
--        | alat (tidak dipotong per pesanan; dicatat sebagai biaya saat dibeli).
-- asal : 'beli' atau 'produksi' (sabun/parfum formula Konfy dibuat per batch).
-- stok : angka berjalan. Sumber kebenarannya adalah mutasi_stok (jumlah semua mutasi).
-- Status stok (Aman / Hampir Habis / Habis) dihitung di view v_status_stok.
CREATE TABLE IF NOT EXISTS bahan (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  kode              TEXT    NOT NULL UNIQUE,
  nama              TEXT    NOT NULL,
  jenis             TEXT    NOT NULL CHECK (jenis IN ('cair', 'satuan', 'alat')),
  satuan            TEXT    NOT NULL,                    -- ml, pcs, unit, ...
  asal              TEXT    NOT NULL DEFAULT 'beli' CHECK (asal IN ('beli', 'produksi')),
  harga_per_satuan  REAL    NOT NULL DEFAULT 0 CHECK (harga_per_satuan >= 0),   -- tarif, lihat catatan di atas
  stok              REAL    NOT NULL DEFAULT 0,
  stok_minimum      REAL    NOT NULL DEFAULT 0,
  aktif             INTEGER NOT NULL DEFAULT 1 CHECK (aktif IN (0, 1)),
  status_data       TEXT    NOT NULL DEFAULT 'contoh' CHECK (status_data IN ('contoh', 'final')),
  keterangan        TEXT,
  CHECK (jenis <> 'alat' OR asal = 'beli')
);

-- Takaran bahan per PASANG untuk satu layanan. Hanya untuk bahan jenis cair & satuan
-- (alat tidak punya resep; aturan ini dijaga di aplikasi, bukan di database).
-- pengali_*: opsional per tingkat kotor. Nilai 1 = nonaktif (default, CLAUDE.md bagian 7.2).
-- status_data 'contoh' sampai owner mengisi takaran final.
CREATE TABLE IF NOT EXISTS resep_layanan (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  layanan_id       INTEGER NOT NULL REFERENCES layanan (id),
  bahan_id         INTEGER NOT NULL REFERENCES bahan (id),
  takaran          REAL    NOT NULL CHECK (takaran > 0),
  pengali_mild     REAL    NOT NULL DEFAULT 1 CHECK (pengali_mild > 0),
  pengali_regular  REAL    NOT NULL DEFAULT 1 CHECK (pengali_regular > 0),
  pengali_hard     REAL    NOT NULL DEFAULT 1 CHECK (pengali_hard > 0),
  status_data      TEXT    NOT NULL DEFAULT 'contoh' CHECK (status_data IN ('contoh', 'final')),
  keterangan       TEXT,
  UNIQUE (layanan_id, bahan_id)
);

CREATE TABLE IF NOT EXISTS supplier (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  nama      TEXT    NOT NULL,
  jenis     TEXT    NOT NULL DEFAULT 'lainnya' CHECK (jenis IN ('toko_fisik', 'marketplace', 'lainnya')),
  kontak    TEXT,
  tautan    TEXT,
  catatan   TEXT,
  aktif     INTEGER NOT NULL DEFAULT 1 CHECK (aktif IN (0, 1))
);

-- Satu BARIS = satu item belanja. Beberapa item dari satu nota dikelompokkan
-- lewat nomor_nota (supplier, tanggal & foto_nota sama).
-- Bahan bukan jenis alat: menambah stok & nilai persediaan, dan uang keluar di arus kas.
-- Bahan jenis alat: dicatat sebagai biaya saat dibeli (baris di tabel biaya).
CREATE TABLE IF NOT EXISTS pembelian (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  nomor_nota    TEXT    NOT NULL,
  tanggal       TEXT    NOT NULL,
  supplier_id   INTEGER NOT NULL REFERENCES supplier (id),
  bahan_id      INTEGER NOT NULL REFERENCES bahan (id),
  jumlah        REAL    NOT NULL CHECK (jumlah > 0),
  harga_satuan  REAL    NOT NULL CHECK (harga_satuan >= 0),       -- tarif
  subtotal      INTEGER NOT NULL CHECK (subtotal >= 0),           -- ROUND(jumlah x harga_satuan)
  foto_nota     TEXT,                                             -- alamat file / kunci penyimpanan
  catatan       TEXT,
  dibuat_oleh   INTEGER REFERENCES pengguna (id),
  dibuat_pada   TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- Satu produksi = satu formula jadi (mis. sabun 1 L). Bahan baku yang terpakai tidak
-- punya tabel sendiri: dicatat sebagai baris mutasi_stok berjenis 'produksi_keluar'
-- dengan produksi_batch_id yang sama. Hasil jadinya baris 'produksi_masuk'.
-- modal_per_ml = total_biaya / jumlah_hasil; dipakai sebagai harga_per_satuan bahan hasil.
CREATE TABLE IF NOT EXISTS produksi_batch (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  kode             TEXT    NOT NULL UNIQUE,
  tanggal          TEXT    NOT NULL,
  bahan_hasil_id   INTEGER NOT NULL REFERENCES bahan (id),
  jumlah_hasil     REAL    NOT NULL CHECK (jumlah_hasil > 0),     -- ml
  total_biaya      INTEGER NOT NULL CHECK (total_biaya >= 0),
  modal_per_ml     REAL    NOT NULL CHECK (modal_per_ml >= 0),
  catatan          TEXT,
  dibuat_oleh      INTEGER REFERENCES pengguna (id),
  dibuat_pada      TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- Input sisa fisik. selisih = stok_fisik - stok_sistem. Jika sudah_dikoreksi = 1,
-- ada baris mutasi_stok berjenis 'opname' yang menyesuaikan stok.
CREATE TABLE IF NOT EXISTS stock_opname (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  bahan_id        INTEGER NOT NULL REFERENCES bahan (id),
  tanggal         TEXT    NOT NULL,
  stok_sistem     REAL    NOT NULL,
  stok_fisik      REAL    NOT NULL CHECK (stok_fisik >= 0),
  selisih         REAL    NOT NULL,
  sudah_dikoreksi INTEGER NOT NULL DEFAULT 0 CHECK (sudah_dikoreksi IN (0, 1)),
  catatan         TEXT,
  dibuat_oleh     INTEGER REFERENCES pengguna (id),
  dibuat_pada     TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- Kartu stok: riwayat keluar-masuk tiap bahan.
-- jumlah: bertanda. Positif = masuk, negatif = keluar.
-- nilai : jumlah x harga_per_satuan saat mutasi, dibulatkan ke rupiah utuh (juga bertanda).
-- Kolom *_id di bawah menunjuk sumber mutasi (isi yang relevan saja, sisanya NULL).
CREATE TABLE IF NOT EXISTS mutasi_stok (
  id                 INTEGER PRIMARY KEY AUTOINCREMENT,
  bahan_id           INTEGER NOT NULL REFERENCES bahan (id),
  tanggal            TEXT    NOT NULL,
  jenis              TEXT    NOT NULL CHECK (jenis IN ('saldo_awal', 'pembelian', 'pemakaian_pesanan',
                                                       'pemakaian_garansi', 'produksi_masuk', 'produksi_keluar',
                                                       'opname', 'pengembalian', 'koreksi')),
  jumlah             REAL    NOT NULL,
  harga_per_satuan   REAL    NOT NULL DEFAULT 0,
  nilai              INTEGER NOT NULL DEFAULT 0,
  stok_setelah       REAL    NOT NULL,
  pesanan_id         INTEGER REFERENCES pesanan (id),
  pembelian_id       INTEGER REFERENCES pembelian (id),
  produksi_batch_id  INTEGER REFERENCES produksi_batch (id),
  stock_opname_id    INTEGER REFERENCES stock_opname (id),
  keterangan         TEXT,
  dibuat_oleh        INTEGER REFERENCES pengguna (id),
  dibuat_pada        TEXT    NOT NULL DEFAULT (datetime('now'))
);


-- =============================================================================
-- ERP: keuangan
-- =============================================================================

-- Pendapatan bersih per pesanan: subtotal - diskon + biaya_layanan.
-- Dicatat saat pembayaran terverifikasi. Pesanan dibatalkan -> status 'dibatalkan' (refund).
CREATE TABLE IF NOT EXISTS pendapatan (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  pesanan_id        INTEGER NOT NULL UNIQUE REFERENCES pesanan (id),
  tanggal           TEXT    NOT NULL,
  subtotal          INTEGER NOT NULL,
  diskon            INTEGER NOT NULL DEFAULT 0,
  biaya_layanan     INTEGER NOT NULL DEFAULT 0,
  pendapatan_bersih INTEGER NOT NULL,
  status            TEXT    NOT NULL DEFAULT 'tercatat' CHECK (status IN ('tercatat', 'dibatalkan')),
  tanggal_batal     TEXT,
  CHECK (pendapatan_bersih = subtotal - diskon + biaya_layanan)
);

-- HPP = jumlah bahan terpakai x harga per satuan, dicatat saat pesanan masuk Packing.
-- jenis 'garansi' untuk klaim cuci ulang (menjadi biaya garansi, bukan HPP biasa).
CREATE TABLE IF NOT EXISTS hpp_pesanan (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  pesanan_id        INTEGER NOT NULL REFERENCES pesanan (id),
  bahan_id          INTEGER NOT NULL REFERENCES bahan (id),
  jumlah            REAL    NOT NULL CHECK (jumlah > 0),
  harga_per_satuan  REAL    NOT NULL,
  nilai             INTEGER NOT NULL CHECK (nilai >= 0),
  jenis             TEXT    NOT NULL DEFAULT 'hpp' CHECK (jenis IN ('hpp', 'garansi')),
  tanggal           TEXT    NOT NULL,
  UNIQUE (pesanan_id, bahan_id)
);

CREATE TABLE IF NOT EXISTS kategori_biaya (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  nama        TEXT    NOT NULL UNIQUE,
  tipe        TEXT    NOT NULL CHECK (tipe IN ('otomatis', 'manual')),
  keterangan  TEXT
);

-- Biaya operasional. Otomatis: komisi (dari komisi_staff), biaya garansi, pembelian alat.
-- Manual: iklan, lain-lain (+ foto nota). periode 'YYYY-MM' diisi untuk komisi bulanan.
-- PEMBELIAN BAHAN BUKAN BIAYA (CLAUDE.md bagian 7.3): masuk persediaan & arus kas,
-- baru menjadi HPP saat dipakai.
CREATE TABLE IF NOT EXISTS biaya (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  tanggal             TEXT    NOT NULL,
  kategori_biaya_id   INTEGER NOT NULL REFERENCES kategori_biaya (id),
  nominal             INTEGER NOT NULL CHECK (nominal >= 0),
  keterangan          TEXT,
  sumber              TEXT    NOT NULL CHECK (sumber IN ('otomatis', 'manual')),
  foto_nota           TEXT,
  periode             TEXT,
  pesanan_id          INTEGER REFERENCES pesanan (id),
  pembelian_id        INTEGER REFERENCES pembelian (id),
  dibuat_oleh         INTEGER REFERENCES pengguna (id),
  dibuat_pada         TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- Target margin (%) per layanan, diisi owner. 'contoh' sampai owner memberi angka.
CREATE TABLE IF NOT EXISTS target_margin (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  layanan_id        INTEGER NOT NULL UNIQUE REFERENCES layanan (id),
  target_persen     REAL    NOT NULL CHECK (target_persen >= 0 AND target_persen <= 100),
  status_data       TEXT    NOT NULL DEFAULT 'contoh' CHECK (status_data IN ('contoh', 'final')),
  diperbarui_pada   TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- Komisi per orang per bulan (tabel tambahan, CLAUDE.md bagian 10.1).
-- Penerima disimpan sebagai nama karena dropper bukan pengguna login.
-- ERP membaca baris berstatus 'draf' tiap awal bulan, mencatat totalnya ke biaya,
-- lalu mengisi biaya_id dan mengubah status menjadi 'dicatat_erp'.
CREATE TABLE IF NOT EXISTS komisi_staff (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  nama_penerima   TEXT    NOT NULL,
  peran           TEXT    NOT NULL CHECK (peran IN ('teknisi', 'kurir', 'dropper')),
  periode         TEXT    NOT NULL CHECK (periode GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]'),
  jumlah          INTEGER NOT NULL CHECK (jumlah >= 0),
  keterangan      TEXT,
  status          TEXT    NOT NULL DEFAULT 'draf' CHECK (status IN ('draf', 'dicatat_erp')),
  biaya_id        INTEGER REFERENCES biaya (id),
  dibuat_pada     TEXT    NOT NULL DEFAULT (datetime('now')),
  UNIQUE (nama_penerima, peran, periode)
);


-- =============================================================================
-- INDEKS
-- =============================================================================
CREATE INDEX IF NOT EXISTS idx_pesanan_status        ON pesanan (status);
CREATE INDEX IF NOT EXISTS idx_pesanan_pelanggan     ON pesanan (pelanggan_id);
CREATE INDEX IF NOT EXISTS idx_pesanan_tanggal       ON pesanan (tanggal_pesan);
CREATE INDEX IF NOT EXISTS idx_item_pesanan_pesanan  ON item_pesanan (pesanan_id);
CREATE INDEX IF NOT EXISTS idx_resep_layanan         ON resep_layanan (layanan_id);
CREATE INDEX IF NOT EXISTS idx_pembelian_tanggal     ON pembelian (tanggal);
CREATE INDEX IF NOT EXISTS idx_pembelian_nota        ON pembelian (nomor_nota);
CREATE INDEX IF NOT EXISTS idx_mutasi_bahan_tanggal  ON mutasi_stok (bahan_id, tanggal);
CREATE INDEX IF NOT EXISTS idx_mutasi_pesanan        ON mutasi_stok (pesanan_id);
CREATE INDEX IF NOT EXISTS idx_hpp_pesanan           ON hpp_pesanan (pesanan_id);
CREATE INDEX IF NOT EXISTS idx_pendapatan_tanggal    ON pendapatan (tanggal);
CREATE INDEX IF NOT EXISTS idx_biaya_tanggal         ON biaya (tanggal);
CREATE INDEX IF NOT EXISTS idx_komisi_periode        ON komisi_staff (periode);


-- =============================================================================
-- VIEW (bantuan baca; bukan tabel baru)
-- =============================================================================

-- Status stok: stok <= stok_minimum -> hampir_habis; stok <= 0 -> habis (CLAUDE.md bagian 7.2).
CREATE VIEW IF NOT EXISTS v_status_stok AS
SELECT
  b.id AS bahan_id, b.kode, b.nama, b.jenis, b.satuan, b.stok, b.stok_minimum,
  CASE
    WHEN b.stok <= 0 THEN 'habis'
    WHEN b.stok <= b.stok_minimum THEN 'hampir_habis'
    ELSE 'aman'
  END AS status_stok
FROM bahan b
WHERE b.aktif = 1;

-- Arus kas: uang masuk vs keluar (CLAUDE.md bagian 8, sub-menu Arus Kas).
--   masuk : pendapatan bersih saat pesanan dibayar.
--   keluar: refund pesanan dibatalkan, pembelian bahan (selain alat), dan semua biaya.
-- Pembelian ALAT tidak dihitung dari tabel pembelian, karena sudah menjadi baris biaya
-- (supaya tidak terhitung dua kali).
CREATE VIEW IF NOT EXISTS v_arus_kas AS
SELECT p.tanggal AS tanggal, 'masuk' AS arah, 'Pendapatan pesanan' AS kategori,
       p.pendapatan_bersih AS nominal, 'pesanan:' || p.pesanan_id AS rujukan
FROM pendapatan p
UNION ALL
SELECT p.tanggal_batal, 'keluar', 'Refund pesanan', p.pendapatan_bersih, 'pesanan:' || p.pesanan_id
FROM pendapatan p
WHERE p.status = 'dibatalkan'
UNION ALL
SELECT pb.tanggal, 'keluar', 'Pembelian bahan', pb.subtotal, 'pembelian:' || pb.id
FROM pembelian pb
JOIN bahan b ON b.id = pb.bahan_id
WHERE b.jenis <> 'alat'
UNION ALL
SELECT bi.tanggal, 'keluar', k.nama, bi.nominal, 'biaya:' || bi.id
FROM biaya bi
JOIN kategori_biaya k ON k.id = bi.kategori_biaya_id;

-- Pendapatan, HPP, dan laba kotor per pesanan (yang pendapatannya tercatat).
CREATE VIEW IF NOT EXISTS v_laba_pesanan AS
SELECT
  ps.id AS pesanan_id, ps.kode_pesanan, ps.tanggal_pesan, pd.pendapatan_bersih,
  COALESCE(h.hpp, 0) AS hpp,
  pd.pendapatan_bersih - COALESCE(h.hpp, 0) AS laba_kotor
FROM pendapatan pd
JOIN pesanan ps ON ps.id = pd.pesanan_id
LEFT JOIN (
  SELECT pesanan_id, SUM(nilai) AS hpp FROM hpp_pesanan WHERE jenis = 'hpp' GROUP BY pesanan_id
) h ON h.pesanan_id = pd.pesanan_id
WHERE pd.status = 'tercatat';
