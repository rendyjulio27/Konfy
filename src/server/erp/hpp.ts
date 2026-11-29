import { Hono } from 'hono';
import type { AppEnv } from '../shared/env';
import { semua, satu } from '../shared/db';
import { persen } from '../shared/uang';
import type { StatusPembayaran, StatusPesanan, JenisBahan, StatusData } from '../shared/tipe';

/**
 * Sub-menu ERP: HPP per Pesanan (Tugas 3).
 *
 * Aturan yang dijaga di sini:
 *  - Laba kotor = pendapatan bersih - HPP, HANYA untuk pesanan yang sudah punya baris
 *    hpp_pesanan berjenis 'hpp'. Pesanan yang belum Packing tampil "Belum dihitung",
 *    bukan berlaba penuh. Karena itu view v_laba_pesanan TIDAK dipakai: COALESCE(hpp, 0)
 *    di view tersebut menyamakan "belum ada HPP" dengan "HPP nol".
 *  - HPP berjenis 'garansi' dipisah dan tidak dihitung sebagai HPP pesanan biasa.
 *  - Cuci ulang (pesanan berjenis 'cuci_ulang') tampil sebagai biaya garansi dengan
 *    rujukan ke pesanan asal, bukan sebagai laba negatif.
 *  - Pesanan dibatalkan tidak masuk KPI laba kotor; bila kebetulan sudah punya HPP
 *    (batal setelah Packing) nilainya dilaporkan terpisah sebagai hppBatal.
 *  - Semua query periode memakai normalisasi tanggal substr(..., 1, 10).
 */

export interface BahanHpp {
  bahan_id: number;
  kode: string;
  nama: string;
  satuan: string;
  jenis_bahan: JenisBahan;
  jumlah: number;
  harga_per_satuan: number;
  nilai: number;
  jenis: 'hpp' | 'garansi';
  status_data: StatusData;
}

export interface BarisHpp {
  pesanan_id: number;
  kode_pesanan: string;
  jenis_pesanan: 'baru' | 'cuci_ulang';
  pesanan_asal_id: number | null;
  kode_pesanan_asal: string | null;
  status: StatusPesanan;
  status_pembayaran: StatusPembayaran;
  tanggal: string;
  nama_pelanggan: string;
  pendapatan_bersih: number | null;
  status_pendapatan: 'tercatat' | 'dibatalkan' | null;
  hpp: number;
  jumlah_baris_hpp: number;
  garansi: number;
  jumlah_baris_garansi: number;
  sudah_dihitung: boolean;
  laba_kotor: number | null;
  margin_persen: number | null;
  ada_harga_contoh: boolean;
  rincian: BahanHpp[];
}

export interface KpiHpp {
  totalHpp: number;
  totalPendapatan: number;
  labaKotor: number;
  totalGaransi: number;
  jumlahDihitung: number;
  jumlahBelumDihitung: number;
  jumlahGaransi: number;
  jumlahBatal: number;
  hppBatal: number;
}

export interface ResponHpp {
  kpi: KpiHpp;
  data: BarisHpp[];
  total: number;
  filter: {
    dari: string;
    sampai: string;
    status: string;
    limit: number;
    offset: number;
  };
}

const FILTER_STATUS = ['semua', 'dihitung', 'belum', 'garansi', 'batal'] as const;
type FilterStatus = (typeof FILTER_STATUS)[number];

/**
 * Ringkasan per pesanan. Satu baris = satu pesanan, apa pun status Packing-nya.
 * SUM(CASE ...) dipakai supaya pesanan tanpa baris HPP tetap muncul (LEFT JOIN).
 */
const CTE_RINGKAS = `
  WITH ringkas AS (
    SELECT
      ps.id                AS pesanan_id,
      ps.kode_pesanan      AS kode_pesanan,
      ps.jenis             AS jenis_pesanan,
      ps.pesanan_asal_id   AS pesanan_asal_id,
      ps.status            AS status,
      ps.status_pembayaran AS status_pembayaran,
      ps.tanggal_pesan     AS tanggal_pesan,
      pl.nama              AS nama_pelanggan,
      pd.pendapatan_bersih AS pendapatan_bersih,
      pd.status            AS status_pendapatan,
      COALESCE(SUM(CASE WHEN h.jenis = 'hpp' THEN h.nilai END), 0)      AS hpp,
      COUNT(CASE WHEN h.jenis = 'hpp' THEN 1 END)                       AS jumlah_baris_hpp,
      COALESCE(SUM(CASE WHEN h.jenis = 'garansi' THEN h.nilai END), 0)  AS garansi,
      COUNT(CASE WHEN h.jenis = 'garansi' THEN 1 END)                   AS jumlah_baris_garansi,
      MIN(CASE WHEN h.jenis = 'hpp' THEN h.tanggal END)                 AS tanggal_hpp
    FROM pesanan ps
    JOIN pelanggan pl ON pl.id = ps.pelanggan_id
    LEFT JOIN pendapatan pd ON pd.pesanan_id = ps.id
    LEFT JOIN hpp_pesanan h ON h.pesanan_id = ps.id
    GROUP BY ps.id
  )
`;

interface BarisRingkas {
  pesanan_id: number;
  kode_pesanan: string;
  jenis_pesanan: 'baru' | 'cuci_ulang';
  pesanan_asal_id: number | null;
  status: StatusPesanan;
  status_pembayaran: StatusPembayaran;
  tanggal_pesan: string;
  nama_pelanggan: string;
  pendapatan_bersih: number | null;
  status_pendapatan: 'tercatat' | 'dibatalkan' | null;
  hpp: number;
  jumlah_baris_hpp: number;
  garansi: number;
  jumlah_baris_garansi: number;
  tanggal_hpp: string | null;
  kode_pesanan_asal: string | null;
}

interface BarisKpi {
  total_hpp: number;
  total_pendapatan: number;
  total_garansi: number;
  jumlah_dihitung: number;
  jumlah_belum: number;
  jumlah_garansi: number;
  jumlah_batal: number;
  hpp_batal: number;
}

export const ruteHpp = new Hono<AppEnv>();

ruteHpp.get('/', async (c) => {
  const db = c.env.DB;

  const dari = c.req.query('dari') ?? '';
  const sampai = c.req.query('sampai') ?? '';
  const statusDiminta = c.req.query('status') ?? 'semua';
  const status: FilterStatus = (FILTER_STATUS as readonly string[]).includes(statusDiminta)
    ? (statusDiminta as FilterStatus)
    : 'semua';
  const limit = Math.min(Math.max(Number(c.req.query('limit')) || 50, 1), 500);
  const offset = Math.max(Number(c.req.query('offset')) || 0, 0);

  // Normalisasi tanggal: tanggal HPP (saat Packing) bila ada, selain itu tanggal pesan.
  const ekspresiTanggal = 'substr(COALESCE(r.tanggal_hpp, r.tanggal_pesan), 1, 10)';

  const paramTanggal: string[] = [];
  let sqlTanggal = '';
  if (dari) {
    sqlTanggal += ` AND ${ekspresiTanggal} >= ?`;
    paramTanggal.push(dari);
  }
  if (sampai) {
    sqlTanggal += ` AND ${ekspresiTanggal} <= ?`;
    paramTanggal.push(sampai);
  }

  // 1. KPI: periode yang sama, seluruh status (filter status hanya memengaruhi tabel).
  const sqlKpi = `
    ${CTE_RINGKAS}
    SELECT
      COALESCE(SUM(CASE WHEN r.status <> 'dibatalkan' AND r.jenis_pesanan = 'baru'
                        THEN r.hpp ELSE 0 END), 0) AS total_hpp,
      COALESCE(SUM(CASE WHEN r.status <> 'dibatalkan' AND r.jumlah_baris_hpp > 0
                         AND r.status_pendapatan = 'tercatat'
                        THEN r.pendapatan_bersih ELSE 0 END), 0) AS total_pendapatan,
      COALESCE(SUM(r.garansi), 0) AS total_garansi,
      COALESCE(SUM(CASE WHEN r.status <> 'dibatalkan' AND r.jumlah_baris_hpp > 0
                        THEN 1 ELSE 0 END), 0) AS jumlah_dihitung,
      COALESCE(SUM(CASE WHEN r.status <> 'dibatalkan' AND r.jenis_pesanan = 'baru'
                         AND r.jumlah_baris_hpp = 0
                        THEN 1 ELSE 0 END), 0) AS jumlah_belum,
      COALESCE(SUM(CASE WHEN r.jenis_pesanan = 'cuci_ulang' THEN 1 ELSE 0 END), 0) AS jumlah_garansi,
      COALESCE(SUM(CASE WHEN r.status = 'dibatalkan' THEN 1 ELSE 0 END), 0) AS jumlah_batal,
      COALESCE(SUM(CASE WHEN r.status = 'dibatalkan' THEN r.hpp ELSE 0 END), 0) AS hpp_batal
    FROM ringkas r
    WHERE 1 = 1 ${sqlTanggal}
  `;

  const barisKpi = await satu<BarisKpi>(db, sqlKpi, ...paramTanggal);

  const totalHpp = barisKpi?.total_hpp ?? 0;
  const totalPendapatan = barisKpi?.total_pendapatan ?? 0;

  const kpi: KpiHpp = {
    totalHpp,
    totalPendapatan,
    labaKotor: totalPendapatan - totalHpp,
    totalGaransi: barisKpi?.total_garansi ?? 0,
    jumlahDihitung: barisKpi?.jumlah_dihitung ?? 0,
    jumlahBelumDihitung: barisKpi?.jumlah_belum ?? 0,
    jumlahGaransi: barisKpi?.jumlah_garansi ?? 0,
    jumlahBatal: barisKpi?.jumlah_batal ?? 0,
    hppBatal: barisKpi?.hpp_batal ?? 0,
  };

  // 2. Daftar pesanan (filter status + paginasi).
  let sqlData = `
    ${CTE_RINGKAS}
    SELECT
      r.pesanan_id,
      r.kode_pesanan,
      r.jenis_pesanan,
      r.pesanan_asal_id,
      r.status,
      r.status_pembayaran,
      r.tanggal_pesan,
      r.tanggal_hpp,
      r.nama_pelanggan,
      r.pendapatan_bersih,
      r.status_pendapatan,
      r.hpp,
      r.jumlah_baris_hpp,
      r.garansi,
      r.jumlah_baris_garansi,
      asal.kode_pesanan AS kode_pesanan_asal
    FROM ringkas r
    LEFT JOIN pesanan asal ON asal.id = r.pesanan_asal_id
    WHERE 1 = 1 ${sqlTanggal}
  `;
  const paramData: (string | number)[] = [...paramTanggal];

  if (status === 'dihitung') {
    sqlData += ' AND r.jumlah_baris_hpp > 0';
  } else if (status === 'belum') {
    sqlData += " AND r.jumlah_baris_hpp = 0 AND r.status <> 'dibatalkan' AND r.jenis_pesanan <> 'cuci_ulang'";
  } else if (status === 'garansi') {
    sqlData += " AND r.jenis_pesanan = 'cuci_ulang'";
  } else if (status === 'batal') {
    sqlData += " AND r.status = 'dibatalkan'";
  }

  const totalBaris =
    (await satu<{ total: number }>(db, `SELECT COUNT(*) AS total FROM (${sqlData})`, ...paramData))?.total ?? 0;

  sqlData += ` ORDER BY ${ekspresiTanggal} DESC, r.pesanan_id DESC LIMIT ? OFFSET ?`;
  paramData.push(limit, offset);

  const barisRingkas = await semua<BarisRingkas>(db, sqlData, ...paramData);

  // 3. Rincian bahan untuk pesanan pada halaman ini saja.
  const rincianPerPesanan = new Map<number, BahanHpp[]>();
  if (barisRingkas.length > 0) {
    const idPesanan = barisRingkas.map((b) => b.pesanan_id);
    const placeholder = idPesanan.map(() => '?').join(', ');
    const sqlRincian = `
      SELECT
        h.pesanan_id,
        h.bahan_id,
        b.kode,
        b.nama,
        b.satuan,
        b.jenis      AS jenis_bahan,
        h.jumlah,
        h.harga_per_satuan,
        h.nilai,
        h.jenis,
        b.status_data
      FROM hpp_pesanan h
      JOIN bahan b ON b.id = h.bahan_id
      WHERE h.pesanan_id IN (${placeholder})
      ORDER BY h.pesanan_id, CASE h.jenis WHEN 'hpp' THEN 0 ELSE 1 END, b.nama
    `;
    const rincian = await semua<BahanHpp & { pesanan_id: number }>(db, sqlRincian, ...idPesanan);
    for (const r of rincian) {
      const daftar = rincianPerPesanan.get(r.pesanan_id) ?? [];
      daftar.push({
        bahan_id: r.bahan_id,
        kode: r.kode,
        nama: r.nama,
        satuan: r.satuan,
        jenis_bahan: r.jenis_bahan,
        jumlah: r.jumlah,
        harga_per_satuan: r.harga_per_satuan,
        nilai: r.nilai,
        jenis: r.jenis,
        status_data: r.status_data,
      });
      rincianPerPesanan.set(r.pesanan_id, daftar);
    }
  }

  const data: BarisHpp[] = barisRingkas.map((b) => {
    const rincian = rincianPerPesanan.get(b.pesanan_id) ?? [];
    const sudahDihitung = b.jumlah_baris_hpp > 0;

    // Laba kotor hanya bermakna bila HPP sudah ada dan pendapatan tercatat.
    // Pesanan batal setelah Packing tetap menampilkan HPP-nya sebagai rugi.
    let labaKotor: number | null = null;
    if (sudahDihitung && b.status === 'dibatalkan') {
      labaKotor = -b.hpp;
    } else if (sudahDihitung && b.status_pendapatan === 'tercatat' && b.pendapatan_bersih !== null) {
      labaKotor = b.pendapatan_bersih - b.hpp;
    }

    const marginPersen =
      labaKotor !== null && b.pendapatan_bersih !== null && b.pendapatan_bersih > 0
        ? persen(labaKotor, b.pendapatan_bersih)
        : null;

    return {
      pesanan_id: b.pesanan_id,
      kode_pesanan: b.kode_pesanan,
      jenis_pesanan: b.jenis_pesanan,
      pesanan_asal_id: b.pesanan_asal_id,
      kode_pesanan_asal: b.kode_pesanan_asal,
      status: b.status,
      status_pembayaran: b.status_pembayaran,
      tanggal: (b.tanggal_hpp ?? b.tanggal_pesan).substring(0, 10),
      nama_pelanggan: b.nama_pelanggan,
      pendapatan_bersih: b.pendapatan_bersih,
      status_pendapatan: b.status_pendapatan,
      hpp: b.hpp,
      jumlah_baris_hpp: b.jumlah_baris_hpp,
      garansi: b.garansi,
      jumlah_baris_garansi: b.jumlah_baris_garansi,
      sudah_dihitung: sudahDihitung,
      laba_kotor: labaKotor,
      margin_persen: marginPersen,
      ada_harga_contoh: rincian.some((r) => r.status_data === 'contoh'),
      rincian,
    };
  });

  const hasil: ResponHpp = {
    kpi,
    data,
    total: totalBaris,
    filter: { dari, sampai, status, limit, offset },
  };

  return c.json(hasil);
});
