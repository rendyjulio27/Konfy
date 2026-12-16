import { Hono } from 'hono';
import type { AppEnv } from '../shared/env';
import { pemicuCrm } from '../crm';
import { pasangPemicu } from './pemicu';

/**
 * Penghubung ERP, SCM & CRM (Tugas 6, PIC Rafan). Dipasang di /api/integrasi.
 *
 *   pemicu.ts : reaksi SCM & ERP terhadap perubahan CRM (bayar, Packing, batal, cuci ulang)
 *   komisi.ts : komisi bulanan otomatis tiap awal bulan (Cron Trigger)
 *
 * Pemicu dipasang sekali saat Worker dimuat, karena src/server/index.ts mengimpor modul ini.
 * Uji akhirnya: tujuh skenario di CLAUDE.md bagian 15 (hasil: docs/uji-integrasi.md).
 */
pasangPemicu(pemicuCrm);

export { jadwalBulanan } from './komisi';

export const integrasi = new Hono<AppEnv>();

integrasi.get('/ping', (c) =>
  c.json({ modul: 'integrasi', status: 'berjalan', pemicu: ['sesudahBayar', 'sesudahUbahStatus'], pengguna: c.get('pengguna').username }),
);
