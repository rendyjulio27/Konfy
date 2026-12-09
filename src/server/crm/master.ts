import { Hono } from 'hono';
import type { AppEnv } from '../shared/env';
import { semua } from '../shared/db';
import type { Layanan, Promo } from '../shared/tipe';

/** GET /api/crm/layanan : layanan aktif (untuk form Buat Pesanan). */
export const ruteLayanan = new Hono<AppEnv>();
ruteLayanan.get('/', async (c) => {
  const data = await semua<Layanan>(c.env.DB, 'SELECT * FROM layanan WHERE aktif = 1 ORDER BY harga, nama');
  return c.json({ data });
});

/** GET /api/crm/promo : promo/voucher/referral yang aktif dan masih berlaku hari ini. */
export const rutePromo = new Hono<AppEnv>();
rutePromo.get('/', async (c) => {
  const data = await semua<Promo>(
    c.env.DB,
    `SELECT * FROM promo
     WHERE aktif = 1
       AND (berlaku_dari IS NULL OR berlaku_dari <= date('now'))
       AND (berlaku_sampai IS NULL OR berlaku_sampai >= date('now'))
     ORDER BY jenis, kode`,
  );
  return c.json({ data });
});
