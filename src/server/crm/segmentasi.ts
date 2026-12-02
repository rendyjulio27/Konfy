import { Hono } from 'hono';
import type { AppEnv } from '../shared/env';
import { semua } from '../shared/db';

/** Ambang "belum kembali" bawaan, dalam hari. Bisa diganti lewat ?hari= (1-365). */
export const AMBANG_HARI_BAWAAN = 60;

export type Segmen = 'aktif' | 'belum_kembali' | 'belum_pernah';

export interface BarisSegmentasi {
  id: number;
  nama: string;
  status_member: 'reguler' | 'member';
  poin: number;
  jumlah_pesanan: number;
  total_belanja: number;
  pesanan_terakhir: string | null;
  hari_sejak_terakhir: number | null;
  layanan_favorit: string | null;
  segmen: Segmen;
}

export interface ResponSegmentasi {
  acuanHari: number;
  ringkasan: { total: number; aktif: number; belumKembali: number; belumPernah: number; member: number };
  pelanggan: BarisSegmentasi[];
  layananFavorit: { nama: string; jumlah_unit: number; jumlah_pesanan: number }[];
}

export const ruteSegmentasi = new Hono<AppEnv>();

/**
 * GET /api/crm/segmentasi?hari=60
 *  - aktif: memesan dalam <= N hari terakhir
 *  - belum_kembali: pernah memesan, tetapi pesanan terakhirnya lebih dari N hari lalu
 *  - belum_pernah: terdaftar tetapi belum punya pesanan
 * Hanya pesanan biasa yang tidak dibatalkan yang dihitung (klaim garansi bukan "kembali memesan").
 */
ruteSegmentasi.get('/', async (c) => {
  const db = c.env.DB;
  const hariParam = Math.floor(Number(c.req.query('hari')));
  const acuanHari = Number.isFinite(hariParam) && hariParam >= 1 && hariParam <= 365 ? hariParam : AMBANG_HARI_BAWAAN;
  const HITUNG = `ps.jenis = 'baru' AND ps.status != 'dibatalkan'`;

  const baris = await semua<Omit<BarisSegmentasi, 'segmen'>>(
    db,
    `SELECT pl.id, pl.nama, pl.status_member, pl.poin,
            COALESCE(SUM(CASE WHEN ${HITUNG} THEN 1 ELSE 0 END), 0) AS jumlah_pesanan,
            COALESCE(SUM(CASE WHEN ${HITUNG} THEN ps.total_bayar ELSE 0 END), 0) AS total_belanja,
            MAX(CASE WHEN ${HITUNG} THEN ps.tanggal_pesan END) AS pesanan_terakhir,
            CAST(julianday('now') - julianday(MAX(CASE WHEN ${HITUNG} THEN ps.tanggal_pesan END)) AS INTEGER) AS hari_sejak_terakhir,
            (SELECT l.nama
             FROM item_pesanan ip
             JOIN pesanan p2 ON p2.id = ip.pesanan_id
             JOIN layanan l ON l.id = ip.layanan_id
             WHERE p2.pelanggan_id = pl.id AND p2.jenis = 'baru' AND p2.status != 'dibatalkan'
             GROUP BY l.id
             ORDER BY SUM(ip.jumlah) DESC, l.nama
             LIMIT 1) AS layanan_favorit
     FROM pelanggan pl LEFT JOIN pesanan ps ON ps.pelanggan_id = pl.id
     GROUP BY pl.id
     ORDER BY pl.nama, pl.id`,
  );

  const pelanggan: BarisSegmentasi[] = baris.map((b) => ({
    ...b,
    segmen: b.jumlah_pesanan === 0 || b.hari_sejak_terakhir === null ? 'belum_pernah' : b.hari_sejak_terakhir <= acuanHari ? 'aktif' : 'belum_kembali',
  }));

  const layananFavorit = await semua<{ nama: string; jumlah_unit: number; jumlah_pesanan: number }>(
    db,
    `SELECT l.nama AS nama, SUM(ip.jumlah) AS jumlah_unit, COUNT(DISTINCT ps.id) AS jumlah_pesanan
     FROM item_pesanan ip
     JOIN pesanan ps ON ps.id = ip.pesanan_id
     JOIN layanan l ON l.id = ip.layanan_id
     WHERE ps.jenis = 'baru' AND ps.status != 'dibatalkan'
     GROUP BY l.id
     ORDER BY jumlah_unit DESC, l.nama
     LIMIT 5`,
  );

  const respon: ResponSegmentasi = {
    acuanHari,
    ringkasan: {
      total: pelanggan.length,
      aktif: pelanggan.filter((p) => p.segmen === 'aktif').length,
      belumKembali: pelanggan.filter((p) => p.segmen === 'belum_kembali').length,
      belumPernah: pelanggan.filter((p) => p.segmen === 'belum_pernah').length,
      member: pelanggan.filter((p) => p.status_member === 'member').length,
    },
    pelanggan,
    layananFavorit,
  };
  return c.json(respon);
});
