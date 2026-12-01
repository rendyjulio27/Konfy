import { Hono } from 'hono';
import type { AppEnv } from '../shared/env';
import { semua, satu } from '../shared/db';
import { bulatkanRupiah } from '../shared/uang';

export interface BarisPendapatanDetail {
  id: number;
  pesanan_id: number;
  tanggal: string;
  subtotal: number;
  diskon: number;
  biaya_layanan: number;
  pendapatan_bersih: number;
  status: 'tercatat' | 'dibatalkan';
  tanggal_batal: string | null;
  kode_pesanan: string;
  metode_pembayaran: string | null;
  diskon_promo: number;
  diskon_voucher: number;
  diskon_referral: number;
  nama_pelanggan: string;
}

export interface ResponPendapatan {
  kpi: {
    totalPendapatanBersih: number;
    totalDiskon: number;
    totalBiayaLayanan: number;
    totalTransaksi: number;
    rataRataTransaksi: number;
    totalRefund: number;
    totalBatal: number;
  };
  data: BarisPendapatanDetail[];
  total: number;
  filter: {
    dari: string;
    sampai: string;
    status: string;
    limit: number;
    offset: number;
  };
}

export const rutePendapatan = new Hono<AppEnv>();

rutePendapatan.get('/', async (c) => {
  const db = c.env.DB;

  const dari = c.req.query('dari') ?? '';
  const sampai = c.req.query('sampai') ?? '';
  const status = c.req.query('status') ?? 'semua';
  const limit = Math.min(Math.max(Number(c.req.query('limit')) || 50, 1), 200);
  const offset = Math.max(Number(c.req.query('offset')) || 0, 0);

  // 1. KPI untuk transaksi tercatat (sesuai syarat: hanya menghitung status 'tercatat')
  let sqlKpiTercatat = `
    SELECT
      COUNT(*) AS total_transaksi,
      COALESCE(SUM(pendapatan_bersih), 0) AS total_pendapatan_bersih,
      COALESCE(SUM(diskon), 0) AS total_diskon,
      COALESCE(SUM(biaya_layanan), 0) AS total_biaya_layanan
    FROM pendapatan
    WHERE status = 'tercatat'
  `;
  const paramKpiTercatat: (string | number)[] = [];
  if (dari) {
    sqlKpiTercatat += ' AND substr(tanggal, 1, 10) >= ?';
    paramKpiTercatat.push(dari);
  }
  if (sampai) {
    sqlKpiTercatat += ' AND substr(tanggal, 1, 10) <= ?';
    paramKpiTercatat.push(sampai);
  }

  const kpiTercatat = await satu<{
    total_transaksi: number;
    total_pendapatan_bersih: number;
    total_diskon: number;
    total_biaya_layanan: number;
  }>(db, sqlKpiTercatat, ...paramKpiTercatat);

  // 2. KPI untuk transaksi dibatalkan (refund terpisah)
  let sqlKpiBatal = `
    SELECT
      COUNT(*) AS total_batal,
      COALESCE(SUM(pendapatan_bersih), 0) AS total_refund
    FROM pendapatan
    WHERE status = 'dibatalkan'
  `;
  const paramKpiBatal: (string | number)[] = [];
  if (dari) {
    sqlKpiBatal += ' AND substr(COALESCE(tanggal_batal, tanggal), 1, 10) >= ?';
    paramKpiBatal.push(dari);
  }
  if (sampai) {
    sqlKpiBatal += ' AND substr(COALESCE(tanggal_batal, tanggal), 1, 10) <= ?';
    paramKpiBatal.push(sampai);
  }

  const kpiBatal = await satu<{
    total_batal: number;
    total_refund: number;
  }>(db, sqlKpiBatal, ...paramKpiBatal);

  const totalTransaksi = kpiTercatat?.total_transaksi ?? 0;
  const totalPendapatanBersih = kpiTercatat?.total_pendapatan_bersih ?? 0;
  const rataRataTransaksi = totalTransaksi > 0 ? bulatkanRupiah(totalPendapatanBersih / totalTransaksi) : 0;

  // 3. Query daftar baris transaksi dengan JOIN ke pesanan dan pelanggan
  let sqlData = `
    SELECT
      p.id,
      p.pesanan_id,
      p.tanggal,
      p.subtotal,
      p.diskon,
      p.biaya_layanan,
      p.pendapatan_bersih,
      p.status,
      p.tanggal_batal,
      ps.kode_pesanan,
      ps.metode_pembayaran,
      COALESCE(ps.diskon_promo, 0) AS diskon_promo,
      COALESCE(ps.diskon_voucher, 0) AS diskon_voucher,
      COALESCE(ps.diskon_referral, 0) AS diskon_referral,
      pl.nama AS nama_pelanggan
    FROM pendapatan p
    JOIN pesanan ps ON ps.id = p.pesanan_id
    JOIN pelanggan pl ON pl.id = ps.pelanggan_id
    WHERE 1=1
  `;
  const paramData: (string | number)[] = [];

  if (status !== 'semua') {
    sqlData += ' AND p.status = ?';
    paramData.push(status);
  }
  if (dari) {
    sqlData += ' AND substr(p.tanggal, 1, 10) >= ?';
    paramData.push(dari);
  }
  if (sampai) {
    sqlData += ' AND substr(p.tanggal, 1, 10) <= ?';
    paramData.push(sampai);
  }

  // Hitung total baris yang cocok untuk paginasi
  const sqlHitung = `SELECT COUNT(*) AS total FROM (${sqlData})`;
  const totalBaris = (await satu<{ total: number }>(db, sqlHitung, ...paramData))?.total ?? 0;

  sqlData += ' ORDER BY p.tanggal DESC, p.id DESC LIMIT ? OFFSET ?';
  paramData.push(limit, offset);

  const data = await semua<BarisPendapatanDetail>(db, sqlData, ...paramData);

  const hasil: ResponPendapatan = {
    kpi: {
      totalPendapatanBersih,
      totalDiskon: kpiTercatat?.total_diskon ?? 0,
      totalBiayaLayanan: kpiTercatat?.total_biaya_layanan ?? 0,
      totalTransaksi,
      rataRataTransaksi,
      totalRefund: kpiBatal?.total_refund ?? 0,
      totalBatal: kpiBatal?.total_batal ?? 0,
    },
    data,
    total: totalBaris,
    filter: {
      dari,
      sampai,
      status,
      limit,
      offset,
    },
  };

  return c.json(hasil);
});
