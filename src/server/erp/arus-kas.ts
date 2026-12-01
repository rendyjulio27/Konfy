import { Hono } from 'hono';
import type { AppEnv } from '../shared/env';
import { semua, satu } from '../shared/db';
import type { StatusData } from '../shared/tipe';

/**
 * Sub-menu ERP: Arus Kas (Tugas 3).
 *
 * CATATAN PENTING — view `v_arus_kas` TIDAK dipakai apa adanya:
 *   View itu memasukkan SEMUA baris `biaya` sebagai uang keluar, termasuk kategori
 *   'Biaya Garansi'. Bahan garansi sudah keluar uangnya saat pembelian bahan, jadi
 *   memasukkannya lagi sebagai uang keluar menghitung biaya bahan dua kali. Garansi
 *   hanya pemakaian persediaan, bukan uang keluar. Query di sini menghitung sendiri
 *   dan MENGELUARKAN kategori 'Biaya Garansi'.
 *
 * Aturan lain:
 *  - Uang masuk: seluruh baris `pendapatan` pada tanggal bayar (termasuk yang kemudian
 *    dibatalkan — uangnya sempat masuk). Refund dicatat sebagai uang keluar terpisah
 *    pada tanggal_batal, sehingga efek bersihnya nol.
 *  - Pembelian bahan: uang keluar, kecuali bahan jenis 'alat'. Pembelian ALAT sudah
 *    menjadi baris `biaya` (kategori Pembelian Alat), jadi tidak dihitung dua kali.
 *  - Biaya lain (komisi, alat, manual): uang keluar pada tanggalnya.
 *  - Uang integer rupiah; tanggal dinormalisasi substr(..., 1, 10).
 */

export type ArahArus = 'masuk' | 'keluar';

export interface BarisArus {
  tanggal: string;
  arah: ArahArus;
  kategori: string;
  nominal: number;
  keterangan: string;
  rujukan: string;
  status_data: StatusData | null;
  pesanan_id: number | null;
  biaya_id: number | null;
  pembelian_id: number | null;
}

export interface RingkasArusKategori {
  arah: ArahArus;
  kategori: string;
  jumlah: number;
  total: number;
}

export interface ResponArusKas {
  kpi: {
    totalMasuk: number;
    totalKeluar: number;
    bersih: number;
    jumlahBaris: number;
    jumlahMasuk: number;
    jumlahKeluar: number;
  };
  perKategori: RingkasArusKategori[];
  dikecualikan: {
    garansi: number;
    jumlah: number;
  };
  adaDataContoh: boolean;
  data: BarisArus[];
  total: number;
  filter: {
    dari: string;
    sampai: string;
    arah: string;
    limit: number;
    offset: number;
  };
}

const ARAH_SAH = ['semua', 'masuk', 'keluar'] as const;

/**
 * Sumber transaksi arus kas. Sengaja ditulis ulang (bukan memakai v_arus_kas)
 * supaya kategori Biaya Garansi bisa dikecualikan.
 * `rujukan` dipakai untuk pengurutan yang stabil.
 */
const CTE_ARUS = `
  WITH arus AS (
    SELECT
      substr(p.tanggal, 1, 10)                 AS tanggal,
      'masuk'                                  AS arah,
      'Pendapatan pesanan'                     AS kategori,
      p.pendapatan_bersih                      AS nominal,
      'pesanan:' || p.pesanan_id               AS rujukan,
      'Pendapatan ' || ps.kode_pesanan         AS keterangan,
      NULL                                     AS status_data,
      p.pesanan_id                             AS pesanan_id,
      NULL                                     AS biaya_id,
      NULL                                     AS pembelian_id
    FROM pendapatan p
    JOIN pesanan ps ON ps.id = p.pesanan_id

    UNION ALL

    SELECT
      substr(COALESCE(p.tanggal_batal, p.tanggal), 1, 10),
      'keluar',
      'Refund pesanan',
      p.pendapatan_bersih,
      'pesanan:' || p.pesanan_id,
      'Refund ' || ps.kode_pesanan,
      NULL,
      p.pesanan_id,
      NULL,
      NULL
    FROM pendapatan p
    JOIN pesanan ps ON ps.id = p.pesanan_id
    WHERE p.status = 'dibatalkan'

    UNION ALL

    SELECT
      substr(pb.tanggal, 1, 10),
      'keluar',
      'Pembelian bahan',
      pb.subtotal,
      'pembelian:' || pb.id,
      'Beli ' || b.nama || ' · ' || pb.nomor_nota,
      b.status_data,
      NULL,
      NULL,
      pb.id
    FROM pembelian pb
    JOIN bahan b ON b.id = pb.bahan_id
    WHERE b.jenis <> 'alat'

    UNION ALL

    SELECT
      substr(bi.tanggal, 1, 10),
      'keluar',
      k.nama,
      bi.nominal,
      'biaya:' || bi.id,
      COALESCE(bi.keterangan, k.nama),
      NULL,
      bi.pesanan_id,
      bi.id,
      bi.pembelian_id
    FROM biaya bi
    JOIN kategori_biaya k ON k.id = bi.kategori_biaya_id
    WHERE k.nama <> 'Biaya Garansi'
  )
`;

export const ruteArusKas = new Hono<AppEnv>();

ruteArusKas.get('/', async (c) => {
  const db = c.env.DB;

  const dari = c.req.query('dari') ?? '';
  const sampai = c.req.query('sampai') ?? '';
  const arahDiminta = c.req.query('arah') ?? 'semua';
  const arah = (ARAH_SAH as readonly string[]).includes(arahDiminta) ? arahDiminta : 'semua';
  const limit = Math.min(Math.max(Number(c.req.query('limit')) || 500, 1), 2000);
  const offset = Math.max(Number(c.req.query('offset')) || 0, 0);

  const syarat: string[] = [];
  const param: (string | number)[] = [];
  if (dari) {
    syarat.push('tanggal >= ?');
    param.push(dari);
  }
  if (sampai) {
    syarat.push('tanggal <= ?');
    param.push(sampai);
  }
  if (arah !== 'semua') {
    syarat.push('arah = ?');
    param.push(arah);
  }
  const where = syarat.length > 0 ? ` WHERE ${syarat.join(' AND ')}` : '';

  // 1. KPI masuk/keluar/bersih.
  const kpiBaris = await satu<{
    total_masuk: number;
    total_keluar: number;
    jumlah_masuk: number;
    jumlah_keluar: number;
  }>(
    db,
    `${CTE_ARUS}
     SELECT
       COALESCE(SUM(CASE WHEN arah = 'masuk' THEN nominal ELSE 0 END), 0)  AS total_masuk,
       COALESCE(SUM(CASE WHEN arah = 'keluar' THEN nominal ELSE 0 END), 0) AS total_keluar,
       COUNT(CASE WHEN arah = 'masuk' THEN 1 END)                          AS jumlah_masuk,
       COUNT(CASE WHEN arah = 'keluar' THEN 1 END)                         AS jumlah_keluar
     FROM arus${where}`,
    ...param,
  );

  // 2. Rincian per kategori & arah.
  const perKategori = await semua<RingkasArusKategori>(
    db,
    `${CTE_ARUS}
     SELECT arah, kategori, COUNT(*) AS jumlah, COALESCE(SUM(nominal), 0) AS total
     FROM arus${where}
     GROUP BY arah, kategori
     ORDER BY arah DESC, total DESC, kategori`,
    ...param,
  );

  // 3. Total yang sengaja dikecualikan (Biaya Garansi) — untuk catatan di layar.
  const garansi = await satu<{ nominal: number; jumlah: number }>(
    db,
    `SELECT COALESCE(SUM(nominal), 0) AS nominal, COUNT(*) AS jumlah
     FROM biaya bi
     JOIN kategori_biaya k ON k.id = bi.kategori_biaya_id
     WHERE k.nama = 'Biaya Garansi'`,
  );

  // 4. Daftar transaksi, kronologis (lama -> baru).
  const totalBaris = (await satu<{ total: number }>(db, `SELECT COUNT(*) AS total FROM (${CTE_ARUS} SELECT * FROM arus${where})`, ...param))?.total ?? 0;

  const data = await semua<BarisArus>(
    db,
    `${CTE_ARUS}
     SELECT tanggal, arah, kategori, nominal, keterangan, rujukan,
            status_data, pesanan_id, biaya_id, pembelian_id
     FROM arus${where}
     ORDER BY tanggal ASC, arah DESC, rujukan ASC
     LIMIT ? OFFSET ?`,
    ...param,
    limit,
    offset,
  );

  const totalMasuk = kpiBaris?.total_masuk ?? 0;
  const totalKeluar = kpiBaris?.total_keluar ?? 0;
  const jumlahMasuk = kpiBaris?.jumlah_masuk ?? 0;
  const jumlahKeluar = kpiBaris?.jumlah_keluar ?? 0;

  const hasil: ResponArusKas = {
    kpi: {
      totalMasuk,
      totalKeluar,
      bersih: totalMasuk - totalKeluar,
      jumlahBaris: jumlahMasuk + jumlahKeluar,
      jumlahMasuk,
      jumlahKeluar,
    },
    perKategori,
    dikecualikan: { garansi: garansi?.nominal ?? 0, jumlah: garansi?.jumlah ?? 0 },
    adaDataContoh: data.some((b) => b.status_data === 'contoh'),
    data,
    total: totalBaris,
    filter: { dari, sampai, arah, limit, offset },
  };

  return c.json(hasil);
});
