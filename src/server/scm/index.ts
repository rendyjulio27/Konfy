import { Hono } from 'hono';
import type { AppEnv } from '../shared/env';
import { ruteBahan } from './bahan';
import { ruteResep } from './resep';
import { rutePembelian, ruteSupplier } from './pembelian';
import { ruteProduksi } from './produksi';
import { ruteOpname } from './opname';
import { ruteKartuStok, rutePeringatan } from './laporan';

/**
 * API modul SCM: Stok & Pengadaan Bahan (Tugas 4). Dipasang di /api/scm.
 * Folder ini hanya diubah oleh PIC Tugas 4.
 *
 * Sub-menu (CLAUDE.md bagian 8, BRIEF-SCM bagian 4):
 *   /bahan        Master Bahan          /resep        Resep per Layanan
 *   /pembelian    Pembelian (per nota)  /supplier     Supplier
 *   /produksi     Produksi Batch        /opname       Stock Opname
 *   /kartu-stok   Kartu Stok            /peringatan   Peringatan Stok
 * Fungsi kontrak (../shared/kontrak.ts): potongStokPesanan & kembalikanStokPesanan (kontrak.ts).
 * Tabel: bahan, resep_layanan, produksi_batch, supplier, pembelian, mutasi_stok, stock_opname.
 * Stok hanya berubah lewat mutasi_stok (lihat util.ts). Semua rute di sini sudah dilindungi login.
 */
export const scm = new Hono<AppEnv>();

// Ekspor fungsi kontrak SCM untuk modul integrasi (Tugas 6)
export { potongStokPesanan, kembalikanStokPesanan } from './kontrak';

scm.route('/bahan', ruteBahan);
scm.route('/resep', ruteResep);
scm.route('/pembelian', rutePembelian);
scm.route('/supplier', ruteSupplier);
scm.route('/produksi', ruteProduksi);
scm.route('/opname', ruteOpname);
scm.route('/kartu-stok', ruteKartuStok);
scm.route('/peringatan', rutePeringatan);

scm.get('/ping', (c) => c.json({ modul: 'scm', status: 'berjalan', pengguna: c.get('pengguna').username }));
