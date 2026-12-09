/**
 * Implementasi FUNGSI KONTRAK SCM (Tugas 4).
 * Sesuai kontrak resmi di src/server/shared/kontrak.ts dan aturan bisnis CLAUDE.md.
 *
 * Fungsi di sini diekspor lewat src/server/scm/index.ts untuk dipanggil oleh modul
 * integrasi (Tugas 6). Seluruh fungsi bersifat atomik (D1 batch) dan idempoten.
 */
import type { Konteks } from '../shared/db';
import { kelompok, satu, semua } from '../shared/db';
import { bulatkanRupiah } from '../shared/uang';
import type {
  BahanTerpakai,
  HasilPotongStok,
  KembalikanStokPesanan,
  PotongStokPesanan,
} from '../shared/kontrak';
import type { Pesanan, TingkatKotor } from '../shared/tipe';

interface BarisResepPesanan {
  jumlah_pasang: number;
  tingkat_kotor: TingkatKotor;
  bahan_id: number;
  kode: string;
  nama: string;
  harga_per_satuan: number;
  takaran: number;
  pengali_mild: number;
  pengali_regular: number;
  pengali_hard: number;
}

interface BarisMutasiPesanan {
  bahan_id: number;
  kode: string;
  nama: string;
  jenis: 'pemakaian_pesanan' | 'pemakaian_garansi';
  jumlah: number;
  harga_per_satuan: number;
  nilai: number;
}

function formatTanggalMutasi(tanggalTeks: string | null | undefined): string {
  if (tanggalTeks && tanggalTeks.trim().length > 0) {
    return tanggalTeks.trim();
  }
  return new Date().toISOString().slice(0, 19).replace('T', ' ');
}

function ambilPengali(baris: BarisResepPesanan): number {
  if (baris.tingkat_kotor === 'mild') return baris.pengali_mild;
  if (baris.tingkat_kotor === 'hard') return baris.pengali_hard;
  return baris.pengali_regular;
}

/**
 * Menyusun ulang HasilPotongStok dari mutasi_stok milik pesanan (hanya mutasi pemakaian
 * setelah pengembalian terakhir, bila pernah ada pengembalian).
 */
async function muatHasilDariMutasi(
  k: Konteks,
  idPesanan: number,
  jenisDefault: 'pemakaian_pesanan' | 'pemakaian_garansi',
): Promise<HasilPotongStok> {
  const rows = await semua<BarisMutasiPesanan>(
    k.db,
    `SELECT m.bahan_id, b.kode, b.nama, m.jenis, m.jumlah, m.harga_per_satuan, m.nilai
     FROM mutasi_stok m
     JOIN bahan b ON b.id = m.bahan_id
     WHERE m.pesanan_id = ?
       AND m.jenis IN ('pemakaian_pesanan', 'pemakaian_garansi')
       AND m.id > COALESCE(
         (SELECT MAX(id) FROM mutasi_stok WHERE pesanan_id = ? AND jenis = 'pengembalian'),
         0
       )
     ORDER BY m.id ASC`,
    idPesanan,
    idPesanan,
  );

  // Agregasi per bahan_id agar rapi jika terdapat beberapa baris untuk bahan sama
  const agregasi = new Map<number, BahanTerpakai>();
  for (const r of rows) {
    const jumlahPositif = Math.abs(r.jumlah);
    const nilaiPositif = Math.abs(r.nilai);
    const ada = agregasi.get(r.bahan_id);
    if (ada) {
      ada.jumlah += jumlahPositif;
      ada.nilai += nilaiPositif;
    } else {
      agregasi.set(r.bahan_id, {
        bahanId: r.bahan_id,
        kode: r.kode,
        nama: r.nama,
        jumlah: jumlahPositif,
        hargaPerSatuan: r.harga_per_satuan,
        nilai: nilaiPositif,
      });
    }
  }

  const bahanTerpakai = Array.from(agregasi.values());
  const totalNilai = bahanTerpakai.reduce((acc, item) => acc + item.nilai, 0);
  const jenis = rows[0]?.jenis ?? jenisDefault;

  return {
    pesananId: idPesanan,
    jenis,
    bahanTerpakai,
    totalNilai,
  };
}

/**
 * 1. potongStokPesanan
 * Dipanggil saat pesanan masuk tahap Packing atau klaim cuci ulang (garansi).
 * Memotong stok bahan cair & satuan aktif sesuai resep x jumlah_pasang x pengali tingkat kotor.
 * Alat tidak pernah dipotong. Stok 0 / tidak cukup tetap dipotong (boleh menjadi 0 atau negatif).
 * Idempoten dan aman terhadap panggilan bersamaan lewat satu kelompok() D1.
 */
export const potongStokPesanan: PotongStokPesanan = async (
  k: Konteks,
  idPesanan: number,
): Promise<HasilPotongStok> => {
  const pesanan = await satu<Pick<Pesanan, 'id' | 'jenis' | 'stok_terpotong_pada' | 'tanggal_packing'>>(
    k.db,
    'SELECT id, jenis, stok_terpotong_pada, tanggal_packing FROM pesanan WHERE id = ?',
    idPesanan,
  );

  if (!pesanan) {
    throw new Error(`Pesanan dengan ID ${idPesanan} tidak ditemukan.`);
  }

  const jenisMutasi: 'pemakaian_pesanan' | 'pemakaian_garansi' =
    pesanan.jenis === 'cuci_ulang' ? 'pemakaian_garansi' : 'pemakaian_pesanan';

  // Idempoten: jika stok sudah pernah dipotong, susun ulang hasil dari mutasi_stok tanpa memotong lagi
  if (pesanan.stok_terpotong_pada) {
    return muatHasilDariMutasi(k, idPesanan, jenisMutasi);
  }

  // Ambil item pesanan beserta resep untuk bahan cair & satuan yang aktif
  const barisResep = await semua<BarisResepPesanan>(
    k.db,
    `SELECT ip.jumlah_pasang, ip.tingkat_kotor,
            b.id AS bahan_id, b.kode, b.nama, b.harga_per_satuan,
            r.takaran, r.pengali_mild, r.pengali_regular, r.pengali_hard
     FROM item_pesanan ip
     JOIN resep_layanan r ON r.layanan_id = ip.layanan_id
     JOIN bahan b ON b.id = r.bahan_id
     WHERE ip.pesanan_id = ?
       AND b.jenis IN ('cair', 'satuan')
       AND b.aktif = 1
     ORDER BY b.id ASC, ip.id ASC`,
    idPesanan,
  );

  // Gabungkan pemakaian per bahan_id jika satu bahan muncul di beberapa item
  const agregasi = new Map<
    number,
    { bahanId: number; kode: string; nama: string; jumlah: number; hargaPerSatuan: number }
  >();

  for (const r of barisResep) {
    const pengali = ambilPengali(r);
    const jumlahPakai = r.takaran * r.jumlah_pasang * pengali;
    if (jumlahPakai <= 0) continue;

    const ada = agregasi.get(r.bahan_id);
    if (ada) {
      ada.jumlah += jumlahPakai;
    } else {
      agregasi.set(r.bahan_id, {
        bahanId: r.bahan_id,
        kode: r.kode,
        nama: r.nama,
        jumlah: jumlahPakai,
        hargaPerSatuan: r.harga_per_satuan,
      });
    }
  }

  const bahanTerpakai: BahanTerpakai[] = [];
  let totalNilai = 0;

  for (const item of agregasi.values()) {
    const nilai = bulatkanRupiah(item.jumlah * item.hargaPerSatuan);
    totalNilai += nilai;
    bahanTerpakai.push({
      bahanId: item.bahanId,
      kode: item.kode,
      nama: item.nama,
      jumlah: item.jumlah,
      hargaPerSatuan: item.hargaPerSatuan,
      nilai,
    });
  }

  const tanggalMutasi = formatTanggalMutasi(pesanan.tanggal_packing);
  const keterangan =
    jenisMutasi === 'pemakaian_garansi' ? 'Klaim cuci ulang (garansi)' : 'Dipotong saat Packing';

  // Siapkan satu batch atomik; seluruh mutasi & update bahan mensyaratkan stok_terpotong_pada IS NULL
  const perintah: D1PreparedStatement[] = [];

  for (const item of bahanTerpakai) {
    // Gunakan sub-query untuk stok_setelah agar akurat terhadap nilai stok saat transaksi dieksekusi
    perintah.push(
      k.db
        .prepare(
          `INSERT INTO mutasi_stok
             (bahan_id, tanggal, jenis, jumlah, harga_per_satuan, nilai, stok_setelah, pesanan_id, keterangan)
           SELECT ?, ?, ?, ?, ?, ?, (SELECT stok FROM bahan WHERE id = ?) - ?, ?, ?
           WHERE (SELECT stok_terpotong_pada FROM pesanan WHERE id = ?) IS NULL`,
        )
        .bind(
          item.bahanId,
          tanggalMutasi,
          jenisMutasi,
          -item.jumlah,
          item.hargaPerSatuan,
          -item.nilai,
          item.bahanId,
          item.jumlah,
          idPesanan,
          keterangan,
          idPesanan,
        ),
    );

    perintah.push(
      k.db
        .prepare(
          `UPDATE bahan
           SET stok = stok - ?
           WHERE id = ?
             AND (SELECT stok_terpotong_pada FROM pesanan WHERE id = ?) IS NULL`,
        )
        .bind(item.jumlah, item.bahanId, idPesanan),
    );
  }

  // Perintah terakhir menandai pesanan sudah terpotong agar panggilan ganda aman
  perintah.push(
    k.db
      .prepare(
        `UPDATE pesanan
         SET stok_terpotong_pada = datetime('now')
         WHERE id = ? AND stok_terpotong_pada IS NULL`,
      )
      .bind(idPesanan),
  );

  const hasilBatch = await kelompok(k.db, perintah);
  const hasilPenanda = hasilBatch[hasilBatch.length - 1];
  const perubahanPenanda = hasilPenanda?.meta?.changes;

  // Jika panggilan lain menang duluan secara bersamaan (changes === 0), kembalikan hasil yang tercatat di DB
  if (typeof perubahanPenanda === 'number' && perubahanPenanda === 0) {
    return muatHasilDariMutasi(k, idPesanan, jenisMutasi);
  }

  return {
    pesananId: idPesanan,
    jenis: jenisMutasi,
    bahanTerpakai,
    totalNilai,
  };
};

/**
 * 2. kembalikanStokPesanan
 * Mengembalikan stok yang pernah dipotong oleh potongStokPesanan (jika diperlukan).
 * Aman dan tidak error bila pesanan belum pernah dipotong (stok_terpotong_pada kosong).
 * Atomik dalam satu kelompok() D1.
 */
export const kembalikanStokPesanan: KembalikanStokPesanan = async (
  k: Konteks,
  idPesanan: number,
): Promise<void> => {
  const pesanan = await satu<Pick<Pesanan, 'id' | 'stok_terpotong_pada'>>(
    k.db,
    'SELECT id, stok_terpotong_pada FROM pesanan WHERE id = ?',
    idPesanan,
  );

  if (!pesanan) {
    throw new Error(`Pesanan dengan ID ${idPesanan} tidak ditemukan.`);
  }

  if (!pesanan.stok_terpotong_pada) {
    return;
  }

  const rows = await semua<BarisMutasiPesanan>(
    k.db,
    `SELECT m.bahan_id, b.kode, b.nama, m.jenis, m.jumlah, m.harga_per_satuan, m.nilai
     FROM mutasi_stok m
     JOIN bahan b ON b.id = m.bahan_id
     WHERE m.pesanan_id = ?
       AND m.jenis IN ('pemakaian_pesanan', 'pemakaian_garansi')
       AND m.id > COALESCE(
         (SELECT MAX(id) FROM mutasi_stok WHERE pesanan_id = ? AND jenis = 'pengembalian'),
         0
       )
     ORDER BY m.id ASC`,
    idPesanan,
    idPesanan,
  );

  const tanggalKembali = formatTanggalMutasi(null);
  const perintah: D1PreparedStatement[] = [];

  for (const r of rows) {
    const jumlahKembali = Math.abs(r.jumlah);
    const nilaiKembali = Math.abs(r.nilai);
    if (jumlahKembali <= 0) continue;

    perintah.push(
      k.db
        .prepare(
          `INSERT INTO mutasi_stok
             (bahan_id, tanggal, jenis, jumlah, harga_per_satuan, nilai, stok_setelah, pesanan_id, keterangan)
           SELECT ?, ?, 'pengembalian', ?, ?, ?, (SELECT stok FROM bahan WHERE id = ?) + ?, ?, 'Pengembalian stok pesanan'
           WHERE (SELECT stok_terpotong_pada FROM pesanan WHERE id = ?) IS NOT NULL`,
        )
        .bind(
          r.bahan_id,
          tanggalKembali,
          jumlahKembali,
          r.harga_per_satuan,
          nilaiKembali,
          r.bahan_id,
          jumlahKembali,
          idPesanan,
          idPesanan,
        ),
    );

    perintah.push(
      k.db
        .prepare(
          `UPDATE bahan
           SET stok = stok + ?
           WHERE id = ?
             AND (SELECT stok_terpotong_pada FROM pesanan WHERE id = ?) IS NOT NULL`,
        )
        .bind(jumlahKembali, r.bahan_id, idPesanan),
    );
  }

  perintah.push(
    k.db
      .prepare(
        `UPDATE pesanan
         SET stok_terpotong_pada = NULL
         WHERE id = ? AND stok_terpotong_pada IS NOT NULL`,
      )
      .bind(idPesanan),
  );

  await kelompok(k.db, perintah);
};
