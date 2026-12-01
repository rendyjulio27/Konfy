import { Hono } from 'hono';
import type { AppEnv } from '../shared/env';
import { satu, semua } from '../shared/db';
import type { ItemPesanan, Pelanggan, Pesanan } from '../shared/tipe';

export interface ItemDetail extends ItemPesanan {
  nama_layanan: string;
  kategori_barang: string;
}

export interface RujukanPromo {
  kode: string;
  nama: string;
}

export interface ResponDetailPesanan {
  pesanan: Pesanan;
  pelanggan: Pelanggan;
  item: ItemDetail[];
  promo: RujukanPromo | null;
  voucher: RujukanPromo | null;
  referral: RujukanPromo | null;
  /** Untuk pesanan cuci ulang: pesanan yang diklaim. */
  pesananAsal: { id: number; kode_pesanan: string } | null;
  /** Klaim cuci ulang yang sudah dibuat dari pesanan ini. */
  klaimCuciUlang: { id: number; kode_pesanan: string; status: string }[];
}

export const ruteDetailPesanan = new Hono<AppEnv>();

/** GET /api/crm/pesanan/:id : detail lengkap satu pesanan. */
ruteDetailPesanan.get('/:id{[0-9]+}', async (c) => {
  const db = c.env.DB;
  const id = Number(c.req.param('id'));

  const pesanan = await satu<Pesanan>(db, 'SELECT * FROM pesanan WHERE id = ?', id);
  if (!pesanan) return c.json({ galat: 'Pesanan tidak ditemukan.' }, 404);

  const pelanggan = await satu<Pelanggan>(db, 'SELECT * FROM pelanggan WHERE id = ?', pesanan.pelanggan_id);
  if (!pelanggan) return c.json({ galat: 'Data pelanggan pesanan ini tidak ditemukan.' }, 404);

  const item = await semua<ItemDetail>(
    db,
    `SELECT ip.*, l.nama AS nama_layanan, l.kategori_barang AS kategori_barang
     FROM item_pesanan ip JOIN layanan l ON l.id = ip.layanan_id
     WHERE ip.pesanan_id = ? ORDER BY ip.id`,
    id,
  );

  const cariPromo = (idPromo: number | null) =>
    idPromo === null ? Promise.resolve(null) : satu<RujukanPromo>(db, 'SELECT kode, nama FROM promo WHERE id = ?', idPromo);
  const [promo, voucher, referral] = await Promise.all([cariPromo(pesanan.promo_id), cariPromo(pesanan.voucher_id), cariPromo(pesanan.referral_id)]);

  const pesananAsal =
    pesanan.pesanan_asal_id === null
      ? null
      : await satu<{ id: number; kode_pesanan: string }>(db, 'SELECT id, kode_pesanan FROM pesanan WHERE id = ?', pesanan.pesanan_asal_id);

  const klaimCuciUlang = await semua<{ id: number; kode_pesanan: string; status: string }>(
    db,
    'SELECT id, kode_pesanan, status FROM pesanan WHERE pesanan_asal_id = ? ORDER BY id',
    id,
  );

  const respon: ResponDetailPesanan = { pesanan, pelanggan, item, promo, voucher, referral, pesananAsal, klaimCuciUlang };
  return c.json(respon);
});
