import { Hono } from 'hono';
import type { AppEnv } from './shared/env';
import { ruteAuth } from './shared/rute-auth';
import { wajibLogin } from './shared/middleware';
import { crm } from './crm';
import { scm } from './scm';
import { erp } from './erp';
import { integrasi, jadwalBulanan } from './integrasi';
import { toko } from './toko';

/**
 * Pintu masuk API (Cloudflare Worker + Hono). Frontend disajikan sebagai static assets
 * (lihat wrangler.jsonc: hanya /api/* yang sampai ke Worker ini).
 *
 *   /api/kesehatan  publik  cek server & database hidup
 *   /api/auth/*     publik  login, keluar, siapa saya
 *   /api/toko/*     publik  website pelanggan: layanan, pesan, bayar simulasi, lacak (docs/rencana-website.md)
 *   /api/crm/*      LOGIN   modul CRM        (Tugas 5)
 *   /api/scm/*      LOGIN   modul SCM        (Tugas 4)
 *   /api/erp/*      LOGIN   modul ERP        (Tugas 3)
 *   /api/integrasi/* LOGIN  penghubung modul (Tugas 6)
 *
 * Urutan penting: rute publik didaftarkan SEBELUM middleware login.
 *
 * `scheduled`: jadwal Cron Trigger (wrangler.jsonc) untuk komisi bulanan otomatis (Tugas 6).
 */
const app = new Hono<AppEnv>();

app.get('/api/kesehatan', async (c) => {
  try {
    await c.env.DB.prepare('SELECT 1').first();
    return c.json({ status: 'ok', database: 'terhubung' });
  } catch (galat) {
    console.error(galat);
    return c.json({ status: 'galat', database: 'tidak terhubung' }, 503);
  }
});

app.route('/api/auth', ruteAuth);
app.route('/api/toko', toko);

// Semua yang di bawah ini WAJIB login.
app.use('/api/*', wajibLogin);

app.route('/api/crm', crm);
app.route('/api/scm', scm);
app.route('/api/erp', erp);
app.route('/api/integrasi', integrasi);

app.notFound((c) => c.json({ galat: 'Tidak ditemukan.' }, 404));

app.onError((galat, c) => {
  console.error(galat);
  return c.json({ galat: 'Terjadi kesalahan pada server.' }, 500);
});

export default {
  fetch: app.fetch,
  scheduled: jadwalBulanan,
} satisfies ExportedHandler<AppEnv['Bindings']>;
