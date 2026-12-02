import { Hono } from 'hono';
import type { AppEnv } from '../shared/env';
import { satu, semua } from '../shared/db';
import type { JenisPesanan, Pelanggan, StatusPembayaran, StatusPesanan } from '../shared/tipe';

/** Pesanan yang dihitung sebagai "belanja": pesanan biasa yang tidak dibatalkan (klaim garansi tidak dihitung). */
const HITUNG = `ps.jenis = 'baru' AND ps.status != 'dibatalkan'`;

export interface BarisPelanggan extends Pelanggan {
  jumlah_pesanan: number;
  total_belanja: number;
  pesanan_terakhir: string | null;
}

export interface RiwayatPesanan {
  id: number;
  kode_pesanan: string;
  jenis: JenisPesanan;
  tanggal_pesan: string;
  status: StatusPesanan;
  status_pembayaran: StatusPembayaran;
  total_bayar: number;
  poin_didapat: number;
  jumlah_pasang: number;
  layanan: string | null;
}

export const ruteDaftarPelanggan = new Hono<AppEnv>();

/** GET /api/crm/pelanggan?q=&limit=&offset= : daftar pelanggan beserta ringkasan belanja. */
ruteDaftarPelanggan.get('/', async (c) => {
  const db = c.env.DB;
  const q = (c.req.query('q') ?? '').trim();
  const limit = Math.min(Math.max(Number(c.req.query('limit')) || 50, 1), 200);
  const offset = Math.max(Number(c.req.query('offset')) || 0, 0);

  const param: (string | number)[] = [];
  let where = '';
  if (q) {
    where = 'WHERE (pl.nama LIKE ? OR pl.no_hp LIKE ?)';
    param.push(`%${q}%`, `%${q}%`);
  }

  const total = (await satu<{ jumlah: number }>(db, `SELECT COUNT(*) AS jumlah FROM pelanggan pl ${where}`, ...param))?.jumlah ?? 0;
  const data = await semua<BarisPelanggan>(
    db,
    `SELECT pl.*,
            COALESCE(SUM(CASE WHEN ${HITUNG} THEN 1 ELSE 0 END), 0) AS jumlah_pesanan,
            COALESCE(SUM(CASE WHEN ${HITUNG} THEN ps.total_bayar ELSE 0 END), 0) AS total_belanja,
            MAX(CASE WHEN ${HITUNG} THEN ps.tanggal_pesan END) AS pesanan_terakhir
     FROM pelanggan pl LEFT JOIN pesanan ps ON ps.pelanggan_id = pl.id
     ${where}
     GROUP BY pl.id
     ORDER BY pl.nama, pl.id
     LIMIT ? OFFSET ?`,
    ...param,
    limit,
    offset,
  );
  return c.json({ data, total });
});

/** GET /api/crm/pelanggan/:id : profil, ringkasan, dan riwayat pesanan (termasuk klaim garansi & batal). */
ruteDaftarPelanggan.get('/:id{[0-9]+}', async (c) => {
  const db = c.env.DB;
  const id = Number(c.req.param('id'));

  const pelanggan = await satu<Pelanggan>(db, 'SELECT * FROM pelanggan WHERE id = ?', id);
  if (!pelanggan) return c.json({ galat: 'Pelanggan tidak ditemukan.' }, 404);

  const riwayat = await semua<RiwayatPesanan>(
    db,
    `SELECT ps.id, ps.kode_pesanan, ps.jenis, ps.tanggal_pesan, ps.status, ps.status_pembayaran, ps.total_bayar, ps.poin_didapat,
            COALESCE((SELECT SUM(ip.jumlah_pasang) FROM item_pesanan ip WHERE ip.pesanan_id = ps.id), 0) AS jumlah_pasang,
            (SELECT GROUP_CONCAT(l.nama, ', ') FROM item_pesanan ip JOIN layanan l ON l.id = ip.layanan_id WHERE ip.pesanan_id = ps.id) AS layanan
     FROM pesanan ps WHERE ps.pelanggan_id = ?
     ORDER BY ps.tanggal_pesan DESC, ps.id DESC`,
    id,
  );

  const hitung = riwayat.filter((r) => r.jenis === 'baru' && r.status !== 'dibatalkan');
  const ringkasan = {
    jumlahPesanan: hitung.length,
    totalBelanja: hitung.reduce((t, r) => t + r.total_bayar, 0),
    pesananTerakhir: hitung.length > 0 ? hitung[0].tanggal_pesan : null,
    jumlahKlaimGaransi: riwayat.filter((r) => r.jenis === 'cuci_ulang' && r.status !== 'dibatalkan').length,
    jumlahBatal: riwayat.filter((r) => r.status === 'dibatalkan').length,
  };

  return c.json({ pelanggan, ringkasan, riwayat });
});
