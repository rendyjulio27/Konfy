import { Hono } from 'hono';
import type { AppEnv } from '../shared/env';
import { hitungKeuangan, tanggalSah } from './ringkasan';

/**
 * Sub-menu ERP: Laporan Laba-Rugi (Tugas 3).
 *
 * Sengaja memakai `hitungKeuangan` yang sama dengan halaman Ringkasan Keuangan
 * supaya kedua halaman selalu menampilkan angka identik. Definisi lengkap ada
 * di komentar `ringkasan.ts`. CSV dibuat di browser dengan pemisah titik koma,
 * BOM UTF-8, dan angka mentah tanpa pemisah ribuan (ramah Excel Indonesia).
 */

export const ruteLabaRugi = new Hono<AppEnv>();

ruteLabaRugi.get('/', async (c) => {
  const dari = c.req.query('dari') ?? '';
  const sampai = c.req.query('sampai') ?? '';

  if ((dari && !tanggalSah(dari)) || (sampai && !tanggalSah(sampai))) {
    return c.json({ galat: 'Format tanggal harus YYYY-MM-DD.' }, 400);
  }

  return c.json(await hitungKeuangan(c.env.DB, dari, sampai));
});
