import { Hono } from 'hono';
import type { AppEnv } from '../shared/env';
import { kelompok, satu, semua } from '../shared/db';
import type { Pesanan, StatusPesanan } from '../shared/tipe';
import { GalatPesanan } from './galat';
import { bacaBadan, galatPesanan } from './util';

/** Sufiks kode klaim garansi (mengikuti data contoh: KNF-CONTOH-0017-GR). */
const SUFIKS_GARANSI = '-GR';

export interface BarisKlaim {
  id: number;
  kode_pesanan: string;
  status: StatusPesanan;
  tanggal_pesan: string;
  catatan: string | null;
  asal_id: number;
  kode_asal: string;
  pelanggan_id: number;
  nama_pelanggan: string;
}

export interface BarisBisaDiklaim {
  id: number;
  kode_pesanan: string;
  tanggal_selesai: string | null;
  pelanggan_id: number;
  nama_pelanggan: string;
}

export interface ResponGaransi {
  klaim: BarisKlaim[];
  bisaDiklaim: BarisBisaDiklaim[];
}

// ----------------------------------------------------------------------------- daftar garansi
export const ruteGaransi = new Hono<AppEnv>();

/** GET /api/crm/garansi : semua klaim cuci ulang + pesanan selesai yang masih punya jatah garansi. */
ruteGaransi.get('/', async (c) => {
  const db = c.env.DB;
  const klaim = await semua<BarisKlaim>(
    db,
    `SELECT k.id, k.kode_pesanan, k.status, k.tanggal_pesan, k.catatan,
            a.id AS asal_id, a.kode_pesanan AS kode_asal, pl.id AS pelanggan_id, pl.nama AS nama_pelanggan
     FROM pesanan k
     JOIN pesanan a ON a.id = k.pesanan_asal_id
     JOIN pelanggan pl ON pl.id = k.pelanggan_id
     WHERE k.jenis = 'cuci_ulang'
     ORDER BY k.tanggal_pesan DESC, k.id DESC`,
  );
  const bisaDiklaim = await semua<BarisBisaDiklaim>(
    db,
    `SELECT p.id, p.kode_pesanan, p.tanggal_selesai, pl.id AS pelanggan_id, pl.nama AS nama_pelanggan
     FROM pesanan p JOIN pelanggan pl ON pl.id = p.pelanggan_id
     WHERE p.jenis = 'baru' AND p.status = 'selesai'
       AND NOT EXISTS (SELECT 1 FROM pesanan k WHERE k.pesanan_asal_id = p.id AND k.status != 'dibatalkan')
     ORDER BY p.tanggal_selesai DESC, p.id DESC`,
  );
  const respon: ResponGaransi = { klaim, bisaDiklaim };
  return c.json(respon);
});

// ----------------------------------------------------------------------------- buat klaim
export const ruteKlaimPesanan = new Hono<AppEnv>();

/**
 * POST /api/crm/pesanan/:id/cuci-ulang  { catatan? }
 * Klaim cuci ulang = pesanan BARU berjenis 'cuci_ulang' yang menunjuk pesanan asal (db/schema.sql),
 * tanpa tagihan (total 0, tanpa biaya layanan), item disalin dari pesanan asal, lalu berjalan lewat tahap yang sama.
 * Bahan dipotong saat Packing dan dicatat sebagai biaya garansi oleh integrasi (Tugas 6).
 * Aturan: hanya untuk pesanan biasa yang SELESAI; jatah 1 kali (klaim yang dibatalkan tidak menghabiskan jatah).
 */
ruteKlaimPesanan.post('/:id{[0-9]+}/cuci-ulang', async (c) => {
  const db = c.env.DB;
  const id = Number(c.req.param('id'));
  const badan = await bacaBadan(c.req);
  const catatanUser = typeof badan.catatan === 'string' ? badan.catatan.trim().slice(0, 300) : '';

  try {
    const asal = await satu<Pesanan>(db, 'SELECT * FROM pesanan WHERE id = ?', id);
    if (!asal) throw new GalatPesanan('Pesanan tidak ditemukan.', 404);
    if (asal.jenis !== 'baru') throw new GalatPesanan('Klaim cuci ulang hanya bisa dibuat dari pesanan biasa, bukan dari klaim garansi.', 409);
    if (asal.status !== 'selesai') throw new GalatPesanan('Garansi hanya bisa diklaim setelah pesanan berstatus Selesai.', 409);

    const aktif = await satu<{ kode_pesanan: string }>(db, `SELECT kode_pesanan FROM pesanan WHERE pesanan_asal_id = ? AND status != 'dibatalkan' LIMIT 1`, id);
    if (aktif) throw new GalatPesanan(`Jatah garansi 1x untuk pesanan ini sudah dipakai (${aktif.kode_pesanan}).`, 409);

    const sebelumnya = (await satu<{ jumlah: number }>(db, 'SELECT COUNT(*) AS jumlah FROM pesanan WHERE pesanan_asal_id = ?', id))?.jumlah ?? 0;
    const kode = `${asal.kode_pesanan}${SUFIKS_GARANSI}${sebelumnya === 0 ? '' : sebelumnya + 1}`;
    const catatan = `Klaim garansi atas pesanan ${asal.kode_pesanan}.${catatanUser ? ` ${catatanUser}` : ''}`;

    try {
      await kelompok(db, [
        db
          .prepare(
            `INSERT INTO pesanan (kode_pesanan, jenis, pesanan_asal_id, pelanggan_id, tanggal_pesan, status, status_pembayaran,
                                  serah_terima, drop_point, subtotal, biaya_layanan, ongkir, total_bayar, poin_didapat, catatan)
             VALUES (?, 'cuci_ulang', ?, ?, datetime('now'), 'pesanan_masuk', 'lunas', ?, ?, 0, 0, 0, 0, 0, ?)`,
          )
          .bind(kode, asal.id, asal.pelanggan_id, asal.serah_terima, asal.drop_point, catatan),
        db
          .prepare(
            `INSERT INTO item_pesanan (pesanan_id, layanan_id, jumlah, jumlah_pasang, tingkat_kotor, harga_satuan, add_on, harga_add_on, subtotal, catatan)
             SELECT (SELECT id FROM pesanan WHERE kode_pesanan = ?), layanan_id, jumlah, jumlah_pasang, tingkat_kotor, 0, NULL, 0, 0, 'Klaim cuci ulang (garansi)'
             FROM item_pesanan WHERE pesanan_id = ?`,
          )
          .bind(kode, asal.id),
      ]);
    } catch (e) {
      // kode_pesanan UNIQUE: permintaan ganda (klik dua kali) menghasilkan kode yang sama.
      if (e instanceof Error && /UNIQUE/i.test(e.message)) throw new GalatPesanan('Klaim untuk pesanan ini baru saja dibuat. Muat ulang halaman.', 409);
      throw e;
    }

    const baru = await satu<{ id: number }>(db, 'SELECT id FROM pesanan WHERE kode_pesanan = ?', kode);
    return c.json({ ok: true, id: baru?.id ?? null, kode_pesanan: kode }, 201);
  } catch (e) {
    const g = galatPesanan(e);
    if (!g) throw e;
    return c.json(g.badan, g.status);
  }
});
