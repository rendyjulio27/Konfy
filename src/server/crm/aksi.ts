import { Hono } from 'hono';
import type { AppEnv } from '../shared/env';
import { jalankan, satu } from '../shared/db';
import { STATUS_PESANAN, type Pesanan, type StatusPesanan } from '../shared/tipe';
import { GalatPemicu, GalatPesanan, jalankanPemicu } from './galat';
import { pemicuCrm } from './pemicu';
import { ubahStatusPesanan } from './status';
import { bacaBadan, galatPesanan } from './util';

/** Metode pembayaran yang dipakai Konfy (CLAUDE.md bagian 6). */
export const METODE_BAYAR = ['QRIS', 'GoPay', 'OVO', 'DANA', 'Virtual Account'] as const;

export const ruteAksiPesanan = new Hono<AppEnv>();

/** POST /api/crm/pesanan/:id/status  { status } : maju satu tahap atau batal (aturan di status.ts). */
ruteAksiPesanan.post('/:id{[0-9]+}/status', async (c) => {
  const id = Number(c.req.param('id'));
  const badan = await bacaBadan(c.req);
  const status = badan.status;
  if (typeof status !== 'string' || !(STATUS_PESANAN as readonly string[]).includes(status)) {
    return c.json({ galat: 'Status tujuan tidak dikenal.' }, 400);
  }
  try {
    await ubahStatusPesanan({ db: c.env.DB }, id, status as StatusPesanan);
    return c.json({ ok: true });
  } catch (e) {
    // Perubahan CRM tersimpan, hanya pencatatan otomatis yang gagal: bukan galat bagi staf.
    if (e instanceof GalatPemicu) return c.json({ ok: true, peringatan: e.message });
    const g = galatPesanan(e);
    if (!g) throw e;
    return c.json(g.badan, g.status);
  }
});

/**
 * Menandai pembayaran pesanan terverifikasi (simulasi payment gateway), lalu memicu pencatatan pendapatan di ERP.
 * Dipakai admin CRM dan website pelanggan. Melempar GalatPesanan jika pesanan tidak bisa dibayar.
 * Mengembalikan peringatan jika pembayaran tersimpan tetapi pencatatan otomatis gagal.
 */
export async function bayarPesanan(db: D1Database, id: number, metode: unknown): Promise<{ peringatan?: string }> {
  if (typeof metode !== 'string' || !(METODE_BAYAR as readonly string[]).includes(metode)) {
    throw new GalatPesanan('Pilih metode pembayaran yang valid.');
  }
  const p = await satu<Pesanan>(db, 'SELECT * FROM pesanan WHERE id = ?', id);
  if (!p) throw new GalatPesanan('Pesanan tidak ditemukan.', 404);
  if (p.jenis === 'cuci_ulang') throw new GalatPesanan('Klaim cuci ulang (garansi) tidak perlu dibayar.', 409);
  if (p.status === 'dibatalkan') throw new GalatPesanan('Pesanan sudah dibatalkan.', 409);
  if (p.status_pembayaran !== 'menunggu') throw new GalatPesanan('Pesanan ini tidak sedang menunggu pembayaran.', 409);

  const hasil = await jalankan(
    db,
    `UPDATE pesanan SET status_pembayaran = 'lunas', metode_pembayaran = ?, tanggal_bayar = datetime('now')
     WHERE id = ? AND status_pembayaran = 'menunggu' AND status != 'dibatalkan'`,
    metode,
    id,
  );
  if (hasil.meta.changes === 0) throw new GalatPesanan('Status pembayaran baru saja berubah. Muat ulang halaman.', 409);

  try {
    const pemicu = pemicuCrm.sesudahBayar;
    if (pemicu) await jalankanPemicu('sesudahBayar', () => pemicu({ db }, id));
    return {};
  } catch (e) {
    // Perubahan CRM tersimpan, hanya pencatatan otomatis yang gagal: bukan galat bagi staf.
    if (e instanceof GalatPemicu) return { peringatan: e.message };
    throw e;
  }
}

/** POST /api/crm/pesanan/:id/bayar  { metode } : tandai pembayaran terverifikasi (simulasi payment gateway). */
ruteAksiPesanan.post('/:id{[0-9]+}/bayar', async (c) => {
  const badan = await bacaBadan(c.req);
  try {
    return c.json({ ok: true, ...(await bayarPesanan(c.env.DB, Number(c.req.param('id')), badan.metode)) });
  } catch (e) {
    const g = galatPesanan(e);
    if (!g) throw e;
    return c.json(g.badan, g.status);
  }
});
