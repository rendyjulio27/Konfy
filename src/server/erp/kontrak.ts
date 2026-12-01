/**
 * Implementasi FUNGSI KONTRAK ERP (Tugas 3).
 * Sesuai kontrak resmi di src/server/shared/kontrak.ts dan aturan bisnis CLAUDE.md.
 *
 * Fungsi di sini diekspor untuk dipanggil oleh modul integrasi (Tugas 6).
 * Seluruh fungsi bersifat idempoten dan aman terhadap pemanggilan ganda.
 */
import type { Konteks } from '../shared/db';
import { satu } from '../shared/db';
import { bulatkanRupiah } from '../shared/uang';
import type {
  BahanTerpakai,
  CatatPendapatan,
  CatatHpp,
  BatalkanPendapatan,
  CatatBiayaGaransi,
} from '../shared/kontrak';
import type { Pesanan, Pendapatan, KategoriBiaya } from '../shared/tipe';

/** Helper untuk menormalkan tanggal menjadi format YYYY-MM-DD */
function normalisasiTanggal(tanggalTeks: string | null | undefined): string {
  if (!tanggalTeks) {
    return new Date().toISOString().substring(0, 10);
  }
  // Ambil 10 karakter pertama (YYYY-MM-DD), baik dari 'YYYY-MM-DD' maupun 'YYYY-MM-DD HH:MM:SS'
  return tanggalTeks.substring(0, 10);
}

/**
 * 1. catatPendapatan
 * Dipanggil saat pembayaran terverifikasi di CRM (status_pembayaran = 'lunas').
 * Aturan akuntansi:
 *   pendapatan_bersih = subtotal - (diskon_promo + diskon_voucher + diskon_referral) + biaya_layanan (Rp1.000)
 * Penjagaan: menolak pesanan berjenis 'cuci_ulang' (garansi tidak menghasilkan pendapatan)
 * dan menolak jika pesanan belum berstatus 'lunas'.
 * Idempoten: jika pendapatan untuk pesanan ini sudah ada, tidak akan menduplikasi.
 */
export const catatPendapatan: CatatPendapatan = async (k: Konteks, idPesanan: number): Promise<void> => {
  // Ambil data pesanan lebih dulu untuk memeriksa jenis pesanan.
  const pesanan = await satu<Pesanan>(
    k.db,
    `SELECT id, jenis, tanggal_bayar, tanggal_pesan, subtotal, diskon_promo, diskon_voucher,
            diskon_referral, biaya_layanan, total_bayar, status_pembayaran
     FROM pesanan WHERE id = ?`,
    idPesanan,
  );

  if (!pesanan) {
    throw new Error(`Pesanan dengan ID ${idPesanan} tidak ditemukan.`);
  }

  // Penjagaan jenis pesanan: garansi tidak menghasilkan pendapatan.
  if (pesanan.jenis === 'cuci_ulang') {
    throw new Error(
      `Tidak dapat mencatat pendapatan untuk pesanan ID ${idPesanan}: pesanan berjenis 'cuci_ulang' (garansi) tidak menghasilkan pendapatan. Gunakan catatBiayaGaransi untuk mencatat biaya garansi.`,
    );
  }

  // Cek apakah pendapatan sudah pernah dicatat (idempoten)
  const sudahAda = await satu<Pendapatan>(
    k.db,
    'SELECT id, status FROM pendapatan WHERE pesanan_id = ?',
    idPesanan,
  );
  if (sudahAda) {
    return;
  }

  // Penjagaan status pembayaran: hanya catat jika sudah lunas
  if (pesanan.status_pembayaran !== 'lunas') {
    throw new Error(
      `Tidak dapat mencatat pendapatan untuk pesanan ID ${idPesanan}: status pembayaran masih '${pesanan.status_pembayaran}'. Pendapatan hanya boleh dicatat setelah pembayaran berstatus 'lunas'.`,
    );
  }

  const diskon = (pesanan.diskon_promo ?? 0) + (pesanan.diskon_voucher ?? 0) + (pesanan.diskon_referral ?? 0);
  const biayaLayanan = pesanan.biaya_layanan ?? 1000;
  const pendapatanBersih = pesanan.subtotal - diskon + biayaLayanan;
  const tanggal = normalisasiTanggal(pesanan.tanggal_bayar || pesanan.tanggal_pesan);

  // Tulis ke tabel pendapatan secara standar (tanpa REPLACE)
  await k.db
    .prepare(
      `INSERT INTO pendapatan (pesanan_id, tanggal, subtotal, diskon, biaya_layanan, pendapatan_bersih, status)
       VALUES (?, ?, ?, ?, ?, ?, 'tercatat')`,
    )
    .bind(idPesanan, tanggal, pesanan.subtotal, diskon, biayaLayanan, pendapatanBersih)
    .run();
};

/**
 * 2. catatHpp
 * Dipanggil saat pesanan masuk tahap Packing setelah SCM memotong stok.
 * Mencatat rincian bahan terpakai ke tabel hpp_pesanan (jenis = 'hpp').
 * Menolak pesanan berjenis 'cuci_ulang'; biaya garansi harus lewat catatBiayaGaransi.
 * Idempoten: jika HPP pesanan ini sudah tercatat (jenis = 'hpp'), return tanpa duplikasi.
 * Nilai uang: setiap baris dibulatkan ke integer rupiah via bulatkanRupiah.
 * Menggunakan INSERT standar (tidak menimpa diam-diam).
 */
export const catatHpp: CatatHpp = async (
  k: Konteks,
  idPesanan: number,
  bahanTerpakai: BahanTerpakai[],
): Promise<void> => {
  // Ambil data pesanan lebih dulu untuk memeriksa jenis pesanan.
  const pesanan = await satu<Pesanan>(
    k.db,
    'SELECT id, jenis, tanggal_packing, tanggal_pesan FROM pesanan WHERE id = ?',
    idPesanan,
  );

  if (!pesanan) {
    throw new Error(`Pesanan dengan ID ${idPesanan} tidak ditemukan.`);
  }

  // Penjagaan jenis pesanan: HPP reguler tidak berlaku untuk garansi.
  if (pesanan.jenis === 'cuci_ulang') {
    throw new Error(
      `Tidak dapat mencatat HPP untuk pesanan ID ${idPesanan}: pesanan berjenis 'cuci_ulang' (garansi). Gunakan catatBiayaGaransi untuk mencatat biaya garansi.`,
    );
  }

  if (!bahanTerpakai || bahanTerpakai.length === 0) {
    return;
  }

  // Pengecekan idempotensi per (pesanan_id, jenis = 'hpp')
  const sudahAda = await satu<{ total: number }>(
    k.db,
    "SELECT COUNT(*) as total FROM hpp_pesanan WHERE pesanan_id = ? AND jenis = 'hpp'",
    idPesanan,
  );
  if (sudahAda && sudahAda.total > 0) {
    return;
  }

  const tanggal = normalisasiTanggal(pesanan.tanggal_packing || pesanan.tanggal_pesan);

  // Agregasi bahanTerpakai per bahanId jika ada item layanan ganda yang memakai bahan sama
  const agregasi = new Map<number, { jumlah: number; hargaPerSatuan: number; nilai: number }>();
  for (const b of bahanTerpakai) {
    const existing = agregasi.get(b.bahanId);
    if (existing) {
      existing.jumlah += b.jumlah;
      existing.nilai += b.nilai;
    } else {
      agregasi.set(b.bahanId, {
        jumlah: b.jumlah,
        hargaPerSatuan: b.hargaPerSatuan,
        nilai: b.nilai,
      });
    }
  }

  // Siapkan batch INSERT standar (tanpa REPLACE) dengan nilai dibulatkan ke integer rupiah
  const batchStatements = Array.from(agregasi.entries()).map(([bahanId, item]) => {
    // Pastikan nilai rupiah utuh (integer)
    const nilaiBulat = bulatkanRupiah(item.jumlah * item.hargaPerSatuan);
    return k.db
      .prepare(
        `INSERT INTO hpp_pesanan
         (pesanan_id, bahan_id, jumlah, harga_per_satuan, nilai, jenis, tanggal)
         VALUES (?, ?, ?, ?, ?, 'hpp', ?)`,
      )
      .bind(idPesanan, bahanId, item.jumlah, item.hargaPerSatuan, nilaiBulat, tanggal);
  });

  await k.db.batch(batchStatements);
};

/**
 * 3. batalkanPendapatan
 * Dipanggil saat pesanan dibatalkan sebelum Packing.
 * Mengubah status pendapatan menjadi 'dibatalkan' dan mengisi tanggal_batal.
 * Aman jika pesanan belum memiliki baris pendapatan (no-op tanpa error).
 * Idempoten: dipanggil berulang kali tidak menyebabkan galat.
 */
export const batalkanPendapatan: BatalkanPendapatan = async (
  k: Konteks,
  idPesanan: number,
): Promise<void> => {
  const row = await satu<Pendapatan>(
    k.db,
    'SELECT id, status FROM pendapatan WHERE pesanan_id = ?',
    idPesanan,
  );

  // Jika belum ada baris pendapatan (misal batal saat belum bayar), selesai dengan aman
  if (!row) {
    return;
  }

  // Jika sudah berstatus dibatalkan, idempoten
  if (row.status === 'dibatalkan') {
    return;
  }

  const pesanan = await satu<Pesanan>(
    k.db,
    'SELECT tanggal_batal FROM pesanan WHERE id = ?',
    idPesanan,
  );
  const tanggalBatal = normalisasiTanggal(pesanan?.tanggal_batal);

  await k.db
    .prepare("UPDATE pendapatan SET status = 'dibatalkan', tanggal_batal = ? WHERE pesanan_id = ?")
    .bind(tanggalBatal, idPesanan)
    .run();
};

/**
 * 4. catatBiayaGaransi
 * Dipanggil pada klaim cuci ulang (garansi).
 * Menulis rincian bahan ke hpp_pesanan (jenis = 'garansi') dan mencatat total biaya
 * ke tabel biaya (kategori = 'Biaya Garansi', sumber = 'otomatis') tanpa mencatat pendapatan.
 * Menolak pesanan berjenis 'baru'; HPP pesanan biasa harus lewat catatHpp.
 * Nilai uang: setiap baris dibulatkan ke integer rupiah, dan total biaya = SUM(nilai dibulatkan).
 * Menggunakan INSERT standar (tidak menimpa diam-diam).
 * Atomik: seluruh penulisan ke hpp_pesanan dan biaya dieksekusi dalam batch transaksi D1.
 * Idempoten: jika biaya garansi pesanan ini sudah tercatat, tidak menduplikasi.
 */
export const catatBiayaGaransi: CatatBiayaGaransi = async (
  k: Konteks,
  idPesanan: number,
  bahanTerpakai: BahanTerpakai[],
): Promise<void> => {
  // Ambil data pesanan lebih dulu untuk memeriksa jenis pesanan.
  const pesanan = await satu<Pesanan>(
    k.db,
    'SELECT id, jenis, pesanan_asal_id, tanggal_packing, tanggal_pesan FROM pesanan WHERE id = ?',
    idPesanan,
  );

  if (!pesanan) {
    throw new Error(`Pesanan dengan ID ${idPesanan} tidak ditemukan.`);
  }

  // Penjagaan jenis pesanan: biaya garansi hanya untuk pesanan cuci ulang.
  if (pesanan.jenis === 'baru') {
    throw new Error(
      `Tidak dapat mencatat biaya garansi untuk pesanan ID ${idPesanan}: pesanan berjenis 'baru'. Gunakan catatHpp untuk mencatat HPP pesanan biasa.`,
    );
  }

  if (!bahanTerpakai || bahanTerpakai.length === 0) {
    return;
  }

  // Cek id kategori Biaya Garansi
  const kategoriGaransi = await satu<KategoriBiaya>(
    k.db,
    "SELECT id FROM kategori_biaya WHERE nama = 'Biaya Garansi'",
  );
  const kategoriBiayaId = kategoriGaransi?.id ?? 4;

  // Pengecekan idempotensi per (pesanan_id, kategori_biaya_id) di tabel biaya
  const sudahAdaBiaya = await satu<{ id: number }>(
    k.db,
    'SELECT id FROM biaya WHERE pesanan_id = ? AND kategori_biaya_id = ?',
    idPesanan,
    kategoriBiayaId,
  );
  if (sudahAdaBiaya) {
    return;
  }

  const tanggal = normalisasiTanggal(pesanan.tanggal_packing || pesanan.tanggal_pesan);

  // Agregasi bahan
  const agregasi = new Map<number, { jumlah: number; hargaPerSatuan: number; nilai: number }>();
  for (const b of bahanTerpakai) {
    const existing = agregasi.get(b.bahanId);
    if (existing) {
      existing.jumlah += b.jumlah;
      existing.nilai += b.nilai;
    } else {
      agregasi.set(b.bahanId, {
        jumlah: b.jumlah,
        hargaPerSatuan: b.hargaPerSatuan,
        nilai: b.nilai,
      });
    }
  }

  const pesananAsalId = pesanan.pesanan_asal_id ?? idPesanan;
  const keterangan = `Bahan terpakai klaim cuci ulang pesanan ${pesananAsalId}`;

  // Siapkan batch atomik menggunakan INSERT standar
  const statements: D1PreparedStatement[] = [];
  let totalNominalBulat = 0;

  for (const [bahanId, item] of agregasi.entries()) {
    // Nilai dibulatkan ke rupiah utuh per baris
    const nilaiBulat = bulatkanRupiah(item.jumlah * item.hargaPerSatuan);
    totalNominalBulat += nilaiBulat;

    statements.push(
      k.db
        .prepare(
          `INSERT INTO hpp_pesanan
           (pesanan_id, bahan_id, jumlah, harga_per_satuan, nilai, jenis, tanggal)
           VALUES (?, ?, ?, ?, ?, 'garansi', ?)`,
        )
        .bind(idPesanan, bahanId, item.jumlah, item.hargaPerSatuan, nilaiBulat, tanggal),
    );
  }

  statements.push(
    k.db
      .prepare(
        `INSERT INTO biaya
         (tanggal, kategori_biaya_id, nominal, keterangan, sumber, pesanan_id)
         VALUES (?, ?, ?, ?, 'otomatis', ?)`,
      )
      .bind(tanggal, kategoriBiayaId, totalNominalBulat, keterangan, idPesanan),
  );

  await k.db.batch(statements);
};
