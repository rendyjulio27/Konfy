import { Hono } from 'hono';
import type { AppEnv } from '../shared/env';
import { rutePendapatan } from './pendapatan';
import { ruteHpp } from './hpp';
import { ruteBiaya } from './biaya';
import { ruteArusKas } from './arus-kas';
import { ruteRingkasan } from './ringkasan';
import { ruteLabaRugi } from './laba-rugi';
import { ruteMargin } from './margin';

/**
 * API modul ERP: Keuangan (Tugas 3). Dipasang di /api/erp.
 * Folder ini hanya diubah oleh PIC Tugas 3.
 *
 * Yang harus disediakan (CLAUDE.md bagian 8 & 9; tipe di ../shared/kontrak.ts):
 *   - ringkasan keuangan, pendapatan, HPP per pesanan, biaya operasional,
 *     arus kas, laporan laba-rugi, margin per layanan
 *   - CatatPendapatan, CatatHpp, BatalkanPendapatan, CatatBiayaGaransi
 * Tabel: pendapatan, hpp_pesanan, biaya, kategori_biaya, target_margin, komisi_staff.
 * View bantu: v_arus_kas, v_laba_pesanan. Semua rute di sini sudah dilindungi login.
 */
export const erp = new Hono<AppEnv>();

// Ekspor fungsi kontrak ERP untuk integrasi (Tugas 6)
export { catatPendapatan, catatHpp, batalkanPendapatan, catatBiayaGaransi } from './kontrak';

// Rute sub-menu ERP
erp.route('/pendapatan', rutePendapatan);
erp.route('/hpp', ruteHpp);
erp.route('/biaya', ruteBiaya);
erp.route('/arus-kas', ruteArusKas);
erp.route('/ringkasan', ruteRingkasan);
erp.route('/laba-rugi', ruteLabaRugi);
erp.route('/margin', ruteMargin);

erp.get('/ping', (c) => c.json({ modul: 'erp', status: 'kerangka', pengguna: c.get('pengguna').username }));
