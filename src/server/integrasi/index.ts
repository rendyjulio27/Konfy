import { Hono } from 'hono';
import type { AppEnv } from '../shared/env';

/**
 * Penghubung ERP, SCM & CRM (Tugas 6). Dipasang di /api/integrasi.
 * Folder ini hanya diubah oleh PIC Tugas 6, dan baru dikerjakan setelah Tugas 3, 4, 5 selesai.
 *
 * Tugasnya memanggil fungsi kontrak (../shared/kontrak.ts) pada saat yang tepat
 * (CLAUDE.md bagian 7.1):
 *   pembayaran terverifikasi   -> ERP.CatatPendapatan
 *   pesanan masuk Packing      -> SCM.PotongStokPesanan lalu ERP.CatatHpp
 *   pesanan dibatalkan         -> ERP.BatalkanPendapatan (stok tidak dipotong bila belum Packing)
 *   klaim cuci ulang           -> SCM.PotongStokPesanan lalu ERP.CatatBiayaGaransi
 * Uji akhirnya: tujuh skenario di CLAUDE.md bagian 15.
 */
export const integrasi = new Hono<AppEnv>();

integrasi.get('/ping', (c) => c.json({ modul: 'integrasi', status: 'kerangka', pengguna: c.get('pengguna').username }));
