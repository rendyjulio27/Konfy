import { Hono } from 'hono';
import type { AppEnv } from '../shared/env';
import { semua, satu } from '../shared/db';
import { persen } from '../shared/uang';

/**
 * Sub-menu ERP: Ringkasan Keuangan (Tugas 3).
 *
 * `hitungKeuangan` adalah SATU-SATUNYA sumber angka untuk halaman Ringkasan
 * Keuangan dan Laporan Laba-Rugi, supaya kedua halaman tidak mungkin berbeda.
 *
 * Definisi yang dipakai (CLAUDE.md bagian 7.3 & 8):
 *  - Pendapatan = SUM(pendapatan_bersih) berstatus 'tercatat', pada tanggal bayar.
 *  - HPP        = SUM(hpp_pesanan.nilai) berjenis 'hpp', pada tanggal Packing.
 *                 Pesanan yang dibatalkan SETELAH Packing tetap dihitung: bahannya
 *                 benar-benar terpakai, jadi HPP-nya biaya nyata. (Di data contoh
 *                 tidak ada kasus ini.)
 *  - Biaya      = SEMUA baris `biaya` (komisi, alat, iklan, lain-lain, Biaya Garansi).
 *                 Garansi tidak boleh dihitung lagi sebagai HPP.
 *  - Laba kotor = Pendapatan - HPP.
 *  - Laba bersih= Laba kotor - Biaya operasional.
 *  - Margin     = Laba bersih / Pendapatan (null bila pendapatan 0).
 *  - Pembelian bahan BUKAN biaya; sudah menjadi HPP saat bahan dipakai.
 *  - Tanggal dinormalisasi substr(..., 1, 10); uang tetap integer rupiah.
 */

export interface KategoriBiayaTotal {
  id: number;
  nama: string;
  tipe: 'otomatis' | 'manual';
  jumlah: number;
  total: number;
}

export interface HasilKeuangan {
  pendapatan: number;
  hpp: number;
  labaKotor: number;
  biayaOperasional: number;
  labaBersih: number;
  marginPersen: number | null;
  biayaPerKategori: KategoriBiayaTotal[];
  jumlahPendapatan: number;
  jumlahHpp: number;
  jumlahBiaya: number;
  /**
   * Pesanan yang pendapatannya sudah tercatat tetapi belum punya baris HPP.
   * Laba bisa lebih tinggi dari sebenarnya karena HPP-nya belum masuk.
   */
  peringatanPesananLunasBelumHpp: number;
  filter: { dari: string; sampai: string };
}

/** Validasi tanggal kalender YYYY-MM-DD (menolak 2026-02-30). */
export function tanggalSah(teks: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(teks)) return false;
  const d = new Date(`${teks}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().substring(0, 10) === teks;
}

export async function hitungKeuangan(
  db: D1Database,
  dari: string,
  sampai: string,
): Promise<HasilKeuangan> {
  // --- Pendapatan (tanggal bayar) ---
  const paramPendapatan: string[] = [];
  let sqlPendapatan = `
    SELECT COALESCE(SUM(pendapatan_bersih), 0) AS total, COUNT(*) AS jumlah
    FROM pendapatan
    WHERE status = 'tercatat'
  `;
  if (dari) {
    sqlPendapatan += ' AND substr(tanggal, 1, 10) >= ?';
    paramPendapatan.push(dari);
  }
  if (sampai) {
    sqlPendapatan += ' AND substr(tanggal, 1, 10) <= ?';
    paramPendapatan.push(sampai);
  }

  // --- HPP (tanggal Packing) ---
  const paramHpp: string[] = [];
  let sqlHpp = `
    SELECT COALESCE(SUM(nilai), 0) AS total, COUNT(*) AS jumlah
    FROM hpp_pesanan
    WHERE jenis = 'hpp'
  `;
  if (dari) {
    sqlHpp += ' AND substr(tanggal, 1, 10) >= ?';
    paramHpp.push(dari);
  }
  if (sampai) {
    sqlHpp += ' AND substr(tanggal, 1, 10) <= ?';
    paramHpp.push(sampai);
  }

  // --- Biaya operasional (semua baris biaya, termasuk Biaya Garansi) ---
  const paramBiaya: string[] = [];
  let sqlBiaya = `
    SELECT COALESCE(SUM(nominal), 0) AS total, COUNT(*) AS jumlah
    FROM biaya
    WHERE 1 = 1
  `;
  if (dari) {
    sqlBiaya += ' AND substr(tanggal, 1, 10) >= ?';
    paramBiaya.push(dari);
  }
  if (sampai) {
    sqlBiaya += ' AND substr(tanggal, 1, 10) <= ?';
    paramBiaya.push(sampai);
  }

  // --- Biaya per kategori ---
  const paramKategori: string[] = [];
  let sqlKategori = `
    SELECT k.id, k.nama, k.tipe, COUNT(*) AS jumlah, COALESCE(SUM(b.nominal), 0) AS total
    FROM biaya b
    JOIN kategori_biaya k ON k.id = b.kategori_biaya_id
    WHERE 1 = 1
  `;
  if (dari) {
    sqlKategori += ' AND substr(b.tanggal, 1, 10) >= ?';
    paramKategori.push(dari);
  }
  if (sampai) {
    sqlKategori += ' AND substr(b.tanggal, 1, 10) <= ?';
    paramKategori.push(sampai);
  }
  sqlKategori += ' GROUP BY k.id ORDER BY total DESC, k.nama';

  // --- Peringatan: pendapatan tercatat tapi belum ada HPP ---
  const paramPeringatan: string[] = [];
  let sqlPeringatan = `
    SELECT COUNT(*) AS jumlah
    FROM pendapatan p
    WHERE p.status = 'tercatat'
      AND NOT EXISTS (
        SELECT 1 FROM hpp_pesanan h WHERE h.pesanan_id = p.pesanan_id AND h.jenis = 'hpp'
      )
  `;
  if (dari) {
    sqlPeringatan += ' AND substr(p.tanggal, 1, 10) >= ?';
    paramPeringatan.push(dari);
  }
  if (sampai) {
    sqlPeringatan += ' AND substr(p.tanggal, 1, 10) <= ?';
    paramPeringatan.push(sampai);
  }

  const [barisPendapatan, barisHpp, barisBiaya, biayaPerKategori, barisPeringatan] = await Promise.all([
    satu<{ total: number; jumlah: number }>(db, sqlPendapatan, ...paramPendapatan),
    satu<{ total: number; jumlah: number }>(db, sqlHpp, ...paramHpp),
    satu<{ total: number; jumlah: number }>(db, sqlBiaya, ...paramBiaya),
    semua<KategoriBiayaTotal>(db, sqlKategori, ...paramKategori),
    satu<{ jumlah: number }>(db, sqlPeringatan, ...paramPeringatan),
  ]);

  const pendapatan = barisPendapatan?.total ?? 0;
  const hpp = barisHpp?.total ?? 0;
  const biayaOperasional = barisBiaya?.total ?? 0;
  const labaKotor = pendapatan - hpp;
  const labaBersih = labaKotor - biayaOperasional;
  // Pendapatan nol: margin tidak terdefinisi, jangan bagi nol.
  const marginPersen = pendapatan > 0 ? persen(labaBersih, pendapatan) : null;

  return {
    pendapatan,
    hpp,
    labaKotor,
    biayaOperasional,
    labaBersih,
    marginPersen,
    biayaPerKategori,
    jumlahPendapatan: barisPendapatan?.jumlah ?? 0,
    jumlahHpp: barisHpp?.jumlah ?? 0,
    jumlahBiaya: barisBiaya?.jumlah ?? 0,
    peringatanPesananLunasBelumHpp: barisPeringatan?.jumlah ?? 0,
    filter: { dari, sampai },
  };
}

export const ruteRingkasan = new Hono<AppEnv>();

ruteRingkasan.get('/', async (c) => {
  const dari = c.req.query('dari') ?? '';
  const sampai = c.req.query('sampai') ?? '';

  if ((dari && !tanggalSah(dari)) || (sampai && !tanggalSah(sampai))) {
    return c.json({ galat: 'Format tanggal harus YYYY-MM-DD.' }, 400);
  }

  return c.json(await hitungKeuangan(c.env.DB, dari, sampai));
});
