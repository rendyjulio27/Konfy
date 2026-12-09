import { Hono } from 'hono';
import type { AppEnv } from '../shared/env';
import { semua } from '../shared/db';
import type { Promo } from '../shared/tipe';

/**
 * Laporan Promo, Voucher & Referral (CLAUDE.md bagian 6 & 8; board FigJam bagian 7).
 * Kode promo dikelola di website Konfy; di sini hanya DIBACA untuk melihat pemakaian dan dampaknya ke pendapatan.
 * Diskon inilah yang membuat pendapatan bersih di ERP lebih kecil dari subtotal, jadi angkanya harus bisa ditelusuri.
 *
 * Pesanan yang dihitung: pesanan biasa (bukan klaim garansi), sudah LUNAS, dan tidak dibatalkan.
 * (Pesanan yang dibatalkan setelah lunas berstatus pembayaran 'refund', jadi otomatis tidak terhitung.)
 */
export type StatusBerlaku = 'berlaku' | 'belum_mulai' | 'kedaluwarsa' | 'nonaktif';

export interface BarisLaporanPromo extends Promo {
  status_berlaku: StatusBerlaku;
  jumlah_pemakaian: number;
  total_diskon: number;
  total_subtotal: number;
  total_bayar: number;
  pemakaian_terakhir: string | null;
}

export interface ResponLaporanPromo {
  ringkasan: {
    pesananLunas: number;
    pesananDenganDiskon: number;
    subtotal: number;
    diskonPromo: number;
    diskonVoucher: number;
    diskonReferral: number;
    totalDiskon: number;
  };
  promo: BarisLaporanPromo[];
}

const DIHITUNG = `ps.jenis = 'baru' AND ps.status_pembayaran = 'lunas' AND ps.status != 'dibatalkan'`;

export const ruteLaporanPromo = new Hono<AppEnv>();

/** GET /api/crm/promo-laporan?dari=YYYY-MM-DD&sampai=YYYY-MM-DD : pemakaian & total diskon per kode. */
ruteLaporanPromo.get('/', async (c) => {
  const db = c.env.DB;
  const tgl = (v: string | undefined) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);
  const dari = tgl(c.req.query('dari'));
  const sampai = tgl(c.req.query('sampai'));
  // Tanggal acuan pemakaian = tanggal bayar (saat pendapatan diakui ERP), cadangan tanggal pesan.
  let filterTanggal = '';
  const paramTanggal: string[] = [];
  if (dari) {
    filterTanggal += ' AND date(COALESCE(ps.tanggal_bayar, ps.tanggal_pesan)) >= ?';
    paramTanggal.push(dari);
  }
  if (sampai) {
    filterTanggal += ' AND date(COALESCE(ps.tanggal_bayar, ps.tanggal_pesan)) <= ?';
    paramTanggal.push(sampai);
  }

  const promo = await semua<BarisLaporanPromo>(
    db,
    `SELECT pr.*,
            CASE
              WHEN pr.aktif = 0 THEN 'nonaktif'
              WHEN pr.berlaku_dari IS NOT NULL AND pr.berlaku_dari > date('now') THEN 'belum_mulai'
              WHEN pr.berlaku_sampai IS NOT NULL AND pr.berlaku_sampai < date('now') THEN 'kedaluwarsa'
              ELSE 'berlaku'
            END AS status_berlaku,
            COUNT(ps.id) AS jumlah_pemakaian,
            COALESCE(SUM(CASE pr.jenis WHEN 'promo' THEN ps.diskon_promo WHEN 'voucher' THEN ps.diskon_voucher ELSE ps.diskon_referral END), 0) AS total_diskon,
            COALESCE(SUM(ps.subtotal), 0) AS total_subtotal,
            COALESCE(SUM(ps.total_bayar), 0) AS total_bayar,
            MAX(COALESCE(ps.tanggal_bayar, ps.tanggal_pesan)) AS pemakaian_terakhir
     FROM promo pr
     LEFT JOIN pesanan ps
       ON ((pr.jenis = 'promo' AND ps.promo_id = pr.id)
        OR (pr.jenis = 'voucher' AND ps.voucher_id = pr.id)
        OR (pr.jenis = 'referral' AND ps.referral_id = pr.id))
       AND ${DIHITUNG}${filterTanggal}
     GROUP BY pr.id
     ORDER BY pr.jenis, total_diskon DESC, pr.kode`,
    ...paramTanggal,
  );

  const r = (
    await semua<{
      pesanan_lunas: number;
      dengan_diskon: number;
      subtotal: number;
      diskon_promo: number;
      diskon_voucher: number;
      diskon_referral: number;
    }>(
      db,
      `SELECT COUNT(*) AS pesanan_lunas,
              COALESCE(SUM(CASE WHEN ps.diskon_promo + ps.diskon_voucher + ps.diskon_referral > 0 THEN 1 ELSE 0 END), 0) AS dengan_diskon,
              COALESCE(SUM(ps.subtotal), 0) AS subtotal,
              COALESCE(SUM(ps.diskon_promo), 0) AS diskon_promo,
              COALESCE(SUM(ps.diskon_voucher), 0) AS diskon_voucher,
              COALESCE(SUM(ps.diskon_referral), 0) AS diskon_referral
       FROM pesanan ps WHERE ${DIHITUNG}${filterTanggal}`,
      ...paramTanggal,
    )
  )[0];

  const respon: ResponLaporanPromo = {
    ringkasan: {
      pesananLunas: r?.pesanan_lunas ?? 0,
      pesananDenganDiskon: r?.dengan_diskon ?? 0,
      subtotal: r?.subtotal ?? 0,
      diskonPromo: r?.diskon_promo ?? 0,
      diskonVoucher: r?.diskon_voucher ?? 0,
      diskonReferral: r?.diskon_referral ?? 0,
      totalDiskon: (r?.diskon_promo ?? 0) + (r?.diskon_voucher ?? 0) + (r?.diskon_referral ?? 0),
    },
    promo,
  };
  return c.json(respon);
});
