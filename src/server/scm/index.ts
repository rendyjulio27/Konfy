import { Hono } from 'hono';
import type { AppEnv } from '../shared/env';

/**
 * API modul SCM: Stok & Pengadaan Bahan (Tugas 4). Dipasang di /api/scm.
 * Folder ini hanya diubah oleh PIC Tugas 4.
 *
 * Yang harus disediakan (CLAUDE.md bagian 8 & 9; tipe di ../shared/kontrak.ts):
 *   - master bahan, resep per layanan, produksi batch, pembelian & supplier,
 *     stock opname, kartu stok, peringatan stok
 *   - PotongStokPesanan(k, idPesanan) dan KembalikanStokPesanan(k, idPesanan)
 * Tabel: bahan, resep_layanan, produksi_batch, supplier, pembelian, mutasi_stok, stock_opname.
 * View bantu: v_status_stok. Semua rute di sini sudah dilindungi login.
 */
export const scm = new Hono<AppEnv>();

// Ekspor fungsi kontrak SCM untuk modul integrasi (Tugas 6)
export { potongStokPesanan, kembalikanStokPesanan } from './kontrak';

scm.get('/ping', (c) => c.json({ modul: 'scm', status: 'kerangka', pengguna: c.get('pengguna').username }));
