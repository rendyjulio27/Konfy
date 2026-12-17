import { Hono } from 'hono';
import type { AppEnv } from '../shared/env';
import type { Konteks } from '../shared/db';
import { kelompok, satu } from '../shared/db';
import { bulatkanRupiah } from '../shared/uang';
import { TINGKAT_KOTOR, type JenisPromo, type Layanan, type Pelanggan, type Promo, type TingkatKotor } from '../shared/tipe';
import { GalatPesanan } from './galat';
import { bacaBadan, galatPesanan } from './util';

/** Biaya layanan per pesanan (CLAUDE.md bagian 6). Ongkir pickup saat ini gratis. */
const BIAYA_LAYANAN = 1000;

function bulat(v: unknown, min: number, maks: number): number | null {
  return typeof v === 'number' && Number.isInteger(v) && v >= min && v <= maks ? v : null;
}

function teks(v: unknown, maks: number): string | null {
  if (typeof v !== 'string') return null;
  const t = v.trim();
  return t.length > 0 && t.length <= maks ? t : null;
}

function kosong(v: unknown): boolean {
  return v === undefined || v === null || v === '';
}

/** Mencari kode promo/voucher/referral yang aktif dan masih berlaku. Kode kosong -> null. */
async function cariPromo(k: Konteks, kode: unknown, jenis: JenisPromo): Promise<Promo | null> {
  if (kosong(kode)) return null;
  const bersih = teks(kode, 40);
  const promo = bersih
    ? await satu<Promo>(
        k.db,
        `SELECT * FROM promo
         WHERE kode = ? AND jenis = ? AND aktif = 1
           AND (berlaku_dari IS NULL OR berlaku_dari <= date('now'))
           AND (berlaku_sampai IS NULL OR berlaku_sampai >= date('now'))`,
        bersih,
        jenis,
      )
    : null;
  if (!promo) throw new GalatPesanan(`Kode ${jenis} "${String(kode)}" tidak valid atau sudah tidak berlaku.`, 400);
  return promo;
}

function hitungDiskon(promo: Promo | null, sisa: number): number {
  if (!promo) return 0;
  const mentah = promo.tipe_diskon === 'persen' ? bulatkanRupiah((sisa * promo.nilai) / 100) : promo.nilai;
  const batas = promo.maks_diskon ?? Number.POSITIVE_INFINITY;
  return Math.max(0, Math.min(mentah, batas, sisa));
}

type ItemPesanan = { layanan: Layanan; jumlah: number; tingkat: TingkatKotor; addOn: string | null; hargaAddOn: number; subtotal: number };

/** Rincian pesanan yang sudah divalidasi dan dihitung, belum disimpan. */
export interface RincianPesanan {
  item: ItemPesanan[];
  serah: 'pickup' | 'drop_point';
  dropPoint: string | null;
  catatanUser: string;
  promo: Promo | null;
  voucher: Promo | null;
  referral: Promo | null;
  subtotal: number;
  diskonPromo: number;
  diskonVoucher: number;
  diskonReferral: number;
  biayaLayanan: number;
  totalBayar: number;
}

/**
 * Memvalidasi badan pesanan dan menghitung tagihannya (dipakai admin CRM dan website pelanggan).
 * Harga diambil dari tabel layanan, bukan dari klien. Melempar GalatPesanan jika data tidak valid.
 */
export async function hitungPesanan(k: Konteks, badan: Record<string, unknown>, pelanggan: Pelanggan | null): Promise<RincianPesanan> {
  const mentah: unknown[] = Array.isArray(badan.item) ? badan.item : [];
  if (mentah.length < 1 || mentah.length > 10) throw new GalatPesanan('Pesanan harus punya 1 sampai 10 item.');

  const item: ItemPesanan[] = [];
  for (const m of mentah) {
    const o = (m !== null && typeof m === 'object' ? m : {}) as Record<string, unknown>;
    const layananId = bulat(o.layanan_id, 1, 1_000_000_000);
    const jumlah = bulat(o.jumlah, 1, 20);
    const tingkat = typeof o.tingkat_kotor === 'string' && (TINGKAT_KOTOR as readonly string[]).includes(o.tingkat_kotor) ? (o.tingkat_kotor as TingkatKotor) : null;
    const hargaAddOn = kosong(o.harga_add_on) ? 0 : bulat(o.harga_add_on, 0, 1_000_000);
    const addOn = kosong(o.add_on) ? null : teks(o.add_on, 80);
    if (layananId === null || jumlah === null || tingkat === null || hargaAddOn === null) throw new GalatPesanan('Data item tidak valid (layanan, jumlah 1-20, tingkat kotor, harga add-on).');
    if (!kosong(o.add_on) && addOn === null) throw new GalatPesanan('Nama add-on tidak valid (maksimal 80 karakter).');
    if (hargaAddOn > 0 && addOn === null) throw new GalatPesanan('Isi nama add-on jika harga add-on diisi.');

    const layanan = await satu<Layanan>(k.db, 'SELECT * FROM layanan WHERE id = ? AND aktif = 1', layananId);
    if (!layanan) throw new GalatPesanan('Layanan tidak ditemukan atau sudah nonaktif.');
    item.push({ layanan, jumlah, tingkat, addOn, hargaAddOn, subtotal: jumlah * layanan.harga + hargaAddOn });
  }

  const serah = badan.serah_terima === 'drop_point' ? 'drop_point' : 'pickup';
  const dropPoint = serah === 'drop_point' && !kosong(badan.drop_point) ? teks(badan.drop_point, 80) : null;
  const catatanUser = kosong(badan.catatan) ? '' : (teks(badan.catatan, 300) ?? '');

  const promo = await cariPromo(k, badan.kode_promo, 'promo');
  const voucher = await cariPromo(k, badan.kode_voucher, 'voucher');
  // Voucher adalah benefit member (login di website Konfy); pelanggan reguler hanya bisa memakai kode promo & referral.
  if (voucher && pelanggan?.status_member !== 'member') {
    throw new GalatPesanan('Voucher hanya bisa dipakai pelanggan berstatus member.', 400);
  }
  const referral = await cariPromo(k, badan.kode_referral, 'referral');

  const subtotal = item.reduce((t, i) => t + i.subtotal, 0);
  // Diskon dihitung berurutan dari sisa tagihan, supaya total diskon tidak pernah melebihi subtotal.
  let sisa = subtotal;
  const diskonPromo = hitungDiskon(promo, sisa);
  sisa -= diskonPromo;
  const diskonVoucher = hitungDiskon(voucher, sisa);
  sisa -= diskonVoucher;
  const diskonReferral = hitungDiskon(referral, sisa);
  sisa -= diskonReferral;

  return { item, serah, dropPoint, catatanUser, promo, voucher, referral, subtotal, diskonPromo, diskonVoucher, diskonReferral, biayaLayanan: BIAYA_LAYANAN, totalBayar: sisa + BIAYA_LAYANAN };
}

/** Menyimpan pesanan (status Pesanan Masuk, pembayaran Menunggu) beserta itemnya. Mengembalikan id pesanan. */
export async function simpanPesanan(k: Konteks, pelangganId: number, r: RincianPesanan, kode: string, catatan: string): Promise<number | null> {
  await kelompok(k.db, [
    k.db
      .prepare(
        `INSERT INTO pesanan (kode_pesanan, jenis, pelanggan_id, tanggal_pesan, status, status_pembayaran, serah_terima, drop_point,
                              subtotal, diskon_promo, diskon_voucher, diskon_referral, promo_id, voucher_id, referral_id,
                              biaya_layanan, ongkir, total_bayar, poin_didapat, catatan)
         VALUES (?, 'baru', ?, datetime('now'), 'pesanan_masuk', 'menunggu', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, 0, ?)`,
      )
      .bind(kode, pelangganId, r.serah, r.dropPoint, r.subtotal, r.diskonPromo, r.diskonVoucher, r.diskonReferral, r.promo?.id ?? null, r.voucher?.id ?? null, r.referral?.id ?? null, r.biayaLayanan, r.totalBayar, catatan),
    ...r.item.map((i) =>
      k.db
        .prepare(
          `INSERT INTO item_pesanan (pesanan_id, layanan_id, jumlah, jumlah_pasang, tingkat_kotor, harga_satuan, add_on, harga_add_on, subtotal)
           VALUES ((SELECT id FROM pesanan WHERE kode_pesanan = ?), ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(kode, i.layanan.id, i.jumlah, i.jumlah * i.layanan.pasang_per_unit, i.tingkat, i.layanan.harga, i.addOn, i.hargaAddOn, i.subtotal),
    ),
  ]);
  const baru = await satu<{ id: number }>(k.db, 'SELECT id FROM pesanan WHERE kode_pesanan = ?', kode);
  return baru?.id ?? null;
}

export const ruteBuatPesanan = new Hono<AppEnv>();

/**
 * POST /api/crm/pesanan : membuat pesanan baru (SIMULASI, untuk menguji alur tanpa website Konfy; CLAUDE.md bagian 8).
 * Body: { pelanggan_id, item: [{ layanan_id, jumlah, tingkat_kotor, add_on?, harga_add_on? }],
 *         serah_terima?, drop_point?, kode_promo?, kode_voucher?, kode_referral?, catatan? }
 * Pesanan dibuat berstatus Pesanan Masuk dan pembayaran Menunggu; harga diambil dari tabel layanan (bukan dari klien).
 */
ruteBuatPesanan.post('/', async (c) => {
  const k: Konteks = { db: c.env.DB };
  const badan = await bacaBadan(c.req);
  try {
    const pelangganId = bulat(badan.pelanggan_id, 1, 1_000_000_000);
    if (pelangganId === null) throw new GalatPesanan('Pilih pelanggan.');
    const pelanggan = await satu<Pelanggan>(k.db, 'SELECT * FROM pelanggan WHERE id = ?', pelangganId);
    if (!pelanggan) throw new GalatPesanan('Pelanggan tidak ditemukan.');

    const r = await hitungPesanan(k, badan, pelanggan);
    const kode = `KNF-SIM-${new Date().toISOString().replace(/\D/g, '').slice(0, 14)}-${Math.floor(100 + Math.random() * 900)}`;
    const catatan = `Pesanan simulasi.${r.catatanUser ? ` ${r.catatanUser}` : ''}`;
    const id = await simpanPesanan(k, pelangganId, r, kode, catatan);
    return c.json({ ok: true, id, kode_pesanan: kode, total_bayar: r.totalBayar }, 201);
  } catch (e) {
    const g = galatPesanan(e);
    if (!g) throw e;
    return c.json(g.badan, g.status);
  }
});
