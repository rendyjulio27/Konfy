import { Hono } from 'hono';
import type { AppEnv } from '../shared/env';
import { rutePesanan } from './pesanan';
import { ruteDetailPesanan } from './detail';
import { ruteAksiPesanan } from './aksi';
import { ruteDaftarPelanggan } from './pelanggan';
import { ruteGaransi, ruteKlaimPesanan } from './klaim';
import { ruteBuatPesanan } from './buat';
import { ruteSegmentasi } from './segmentasi';
import { ruteLayanan, rutePromo } from './master';
import { ruteLaporanPromo } from './promo';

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

// Ekspor untuk integrasi (Tugas 6): fungsi kontrak CRM + titik sambung pemicu (lihat pemicu.ts)
export { ubahStatusPesanan } from './status';
export { pemicuCrm } from './pemicu';

crm.route('/pesanan', rutePesanan);
crm.route('/pesanan', ruteDetailPesanan);
crm.route('/pesanan', ruteAksiPesanan);
crm.route('/pesanan', ruteKlaimPesanan);
crm.route('/pesanan', ruteBuatPesanan);
crm.route('/pelanggan', ruteDaftarPelanggan);
crm.route('/garansi', ruteGaransi);
crm.route('/segmentasi', ruteSegmentasi);
crm.route('/layanan', ruteLayanan);
crm.route('/promo', rutePromo);
crm.route('/promo-laporan', ruteLaporanPromo);

crm.get('/ping', (c) => c.json({ modul: 'crm', status: 'berjalan', pengguna: c.get('pengguna').username }));
