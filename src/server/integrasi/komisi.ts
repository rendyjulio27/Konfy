import { Hono } from 'hono';
import type { AppEnv, Bindings } from '../shared/env';
import type { PenggunaPublik } from '../shared/tipe';
import { erp } from '../erp';

/**
 * Komisi bulanan otomatis (CLAUDE.md 7.1 "Awal bulan", FigJam bagian 5 & 8).
 *
 * Dijalankan oleh Cron Trigger Cloudflare (wrangler.jsonc: "triggers.crons") tiap tanggal 1.
 * Tidak menulis ulang logika komisi: memanggil rute ERP yang sama dengan tombol "Proses komisi"
 * di menu Biaya (POST /api/erp/biaya/komisi), sehingga aturan & pengaman duplikatnya tetap satu.
 * Pencatatan oleh jadwal ditandai dibuat_oleh = NULL (sistem), bukan atas nama staf.
 */
const PENGGUNA_SISTEM = { id: null, username: 'jadwal-otomatis', nama: 'Jadwal otomatis', peran: 'superadmin' } as unknown as PenggunaPublik;

/** Periode (YYYY-MM) bulan sebelumnya menurut waktu Jakarta (UTC+7). */
export function periodeBulanLalu(waktuMs: number): string {
  const wib = new Date(waktuMs + 7 * 3600 * 1000);
  const lalu = new Date(Date.UTC(wib.getUTCFullYear(), wib.getUTCMonth() - 1, 1));
  return `${lalu.getUTCFullYear()}-${String(lalu.getUTCMonth() + 1).padStart(2, '0')}`;
}

export interface HasilKomisi {
  periode: string;
  status: number;
  pesan: string;
}

export async function catatKomisiBulanan(env: Bindings, periode: string): Promise<HasilKomisi> {
  const app = new Hono<AppEnv>();
  app.use('*', async (c, next) => {
    c.set('pengguna', PENGGUNA_SISTEM);
    await next();
  });
  app.route('/', erp);
  const res = await app.request(
    '/biaya/komisi',
    { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ periode }) },
    env,
  );
  const badan = (await res.json()) as { pesan?: string; galat?: string };
  return { periode, status: res.status, pesan: badan.pesan ?? badan.galat ?? '' };
}

/**
 * Penangan jadwal Worker. 200 = komisi dicatat; 409 (sudah diproses) dan 400 (belum ada data)
 * bukan kegagalan jadwal, cukup dicatat di log.
 */
export async function jadwalBulanan(controller: ScheduledController, env: Bindings): Promise<void> {
  const hasil = await catatKomisiBulanan(env, periodeBulanLalu(controller.scheduledTime));
  console.log(`[jadwal komisi] periode ${hasil.periode}: ${hasil.status} ${hasil.pesan}`);
  if (hasil.status >= 500) throw new Error(hasil.pesan);
}
