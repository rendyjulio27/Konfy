import { Hono } from 'hono';
import type { AppEnv } from '../shared/env';

/**
 * API modul CRM: Pesanan & Pelanggan (Tugas 5). Dipasang di /api/crm.
 * Folder ini hanya diubah oleh PIC Tugas 5.
 *
 * Yang harus disediakan (CLAUDE.md bagian 8 & 9; tipe di ../shared/kontrak.ts):
 *   - daftar pesanan, detail, data pelanggan & riwayat
 *   - UbahStatusPesanan(k, idPesanan, statusBaru)
 * Tabel: pelanggan, layanan, pesanan, item_pesanan, promo (db/schema.sql).
 * Semua rute di sini sudah dilindungi login oleh src/server/index.ts.
 */
export const crm = new Hono<AppEnv>();

crm.get('/ping', (c) => c.json({ modul: 'crm', status: 'kerangka', pengguna: c.get('pengguna').username }));
