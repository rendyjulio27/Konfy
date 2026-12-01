import { Hono } from 'hono';
import type { AppEnv } from '../shared/env';
import { semua } from '../shared/db';
import { JENIS_PESANAN, STATUS_PEMBAYARAN, STATUS_PESANAN } from '../shared/tipe';
import type { JenisPesanan, StatusPembayaran, StatusPesanan } from '../shared/tipe';

/** Satu baris di Daftar Pesanan. */
export interface BarisPesanan {
  id: number;
  kode_pesanan: string;
  jenis: JenisPesanan;
  tanggal_pesan: string;
  status: StatusPesanan;
  status_pembayaran: StatusPembayaran;
  total_bayar: number;
  pelanggan_id: number;
  nama_pelanggan: string;
  jumlah_pasang: number;
}

export interface ResponDaftarPesanan {
  data: BarisPesanan[];
  total: number;
  /** Jumlah pesanan per status (tidak terpengaruh filter status, tapi ikut filter lain). */
  perStatus: Record<StatusPesanan, number>;
}

export const rutePesanan = new Hono<AppEnv>();

/**
 * GET /api/crm/pesanan
 * Query opsional: q (kode/nama pelanggan), status, bayar, jenis, limit (maks 200), offset.
 */
rutePesanan.get('/', async (c) => {
  const db = c.env.DB;
  const q = (c.req.query('q') ?? '').trim();
  const status = c.req.query('status') ?? '';
  const bayar = c.req.query('bayar') ?? '';
  const jenis = c.req.query('jenis') ?? '';
  const limit = Math.min(Math.max(Number(c.req.query('limit')) || 50, 1), 200);
  const offset = Math.max(Number(c.req.query('offset')) || 0, 0);

  if (status && !(STATUS_PESANAN as readonly string[]).includes(status)) return c.json({ galat: 'Status tidak dikenal.' }, 400);
  if (bayar && !(STATUS_PEMBAYARAN as readonly string[]).includes(bayar)) return c.json({ galat: 'Status pembayaran tidak dikenal.' }, 400);
  if (jenis && !(JENIS_PESANAN as readonly string[]).includes(jenis)) return c.json({ galat: 'Jenis pesanan tidak dikenal.' }, 400);

  // Filter selain status (dipakai juga untuk hitungan per status).
  let kondisi = ' WHERE 1=1';
  const param: (string | number)[] = [];
  if (q) {
    kondisi += ' AND (ps.kode_pesanan LIKE ? OR pl.nama LIKE ?)';
    param.push(`%${q}%`, `%${q}%`);
  }
  if (bayar) {
    kondisi += ' AND ps.status_pembayaran = ?';
    param.push(bayar);
  }
  if (jenis) {
    kondisi += ' AND ps.jenis = ?';
    param.push(jenis);
  }
  const dari = ' FROM pesanan ps JOIN pelanggan pl ON pl.id = ps.pelanggan_id';

  const hitungan = await semua<{ status: StatusPesanan; jumlah: number }>(
    db,
    `SELECT ps.status AS status, COUNT(*) AS jumlah${dari}${kondisi} GROUP BY ps.status`,
    ...param,
  );
  const perStatus = Object.fromEntries(STATUS_PESANAN.map((s) => [s, 0])) as Record<StatusPesanan, number>;
  for (const h of hitungan) perStatus[h.status] = h.jumlah;

  let kondisiData = kondisi;
  const paramData = [...param];
  if (status) {
    kondisiData += ' AND ps.status = ?';
    paramData.push(status);
  }
  const total = status ? perStatus[status as StatusPesanan] : STATUS_PESANAN.reduce((t, s) => t + perStatus[s], 0);

  const data = await semua<BarisPesanan>(
    db,
    `SELECT ps.id, ps.kode_pesanan, ps.jenis, ps.tanggal_pesan, ps.status, ps.status_pembayaran, ps.total_bayar,
            ps.pelanggan_id, pl.nama AS nama_pelanggan,
            COALESCE((SELECT SUM(ip.jumlah_pasang) FROM item_pesanan ip WHERE ip.pesanan_id = ps.id), 0) AS jumlah_pasang
     ${dari}${kondisiData}
     ORDER BY ps.tanggal_pesan DESC, ps.id DESC LIMIT ? OFFSET ?`,
    ...paramData,
    limit,
    offset,
  );

  const respon: ResponDaftarPesanan = { data, total, perStatus };
  return c.json(respon);
});
