import { Hono } from 'hono';
import type { AppEnv } from '../shared/env';
import type { Konteks } from '../shared/db';
import { jalankan, satu, semua } from '../shared/db';
import type { Layanan, Pelanggan, Pesanan } from '../shared/tipe';
import { hitungPesanan, simpanPesanan, type RincianPesanan } from '../crm/buat';
import { bayarPesanan } from '../crm/aksi';
import { GalatPesanan } from '../crm/galat';
import { bacaBadan, galatPesanan } from '../crm/util';

/**
 * API PUBLIK website pelanggan (tanpa login admin; docs/rencana-website.md bagian 4).
 * Hanya membuka yang perlu: lihat layanan, hitung tagihan, buat pesanan, bayar simulasi, lihat status pesanan sendiri.
 * Pesanan hanya bisa dilihat/dibayar dengan kode pesanan + nomor HP pemesannya.
 * Logika hitung, simpan, dan bayar memakai fungsi CRM yang sama dengan panel admin (integrasi tetap terpicu).
 *
 *   GET  /api/toko/layanan
 *   POST /api/toko/hitung                 { item, add_on?, kode_promo?, kode_referral? }
 *   POST /api/toko/pesanan                { nama, no_hp, alamat, detail_alamat, item, add_on?, kode_promo?, kode_referral? }
 *   GET  /api/toko/pesanan/:kode?hp=…
 *   POST /api/toko/pesanan/:kode/bayar    { hp, metode }
 */
export const toko = new Hono<AppEnv>();

/** Add-on website Konfy (survei 16 Des 2026), harga per pasang. Harga ditentukan server, bukan klien. */
const ADD_ON = {
  prioritas: { nama: 'PRIORITAS+', harga: 10000, untuk: null },
  premium_sandal: { nama: 'Premium Sandal', harga: 10000, untuk: 'SANDAL' },
} as const;
type KunciAddOn = keyof typeof ADD_ON;

/** Nomor HP Indonesia ke bentuk 62xxxxxxxxxx; null jika tidak valid. */
export function normalHp(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  let d = v.replace(/\D/g, '');
  if (d.startsWith('0')) d = `62${d.slice(1)}`;
  else if (d.startsWith('8')) d = `62${d}`;
  return /^628\d{7,11}$/.test(d) ? d : null;
}

function teks(v: unknown, maks: number, label: string): string {
  const t = typeof v === 'string' ? v.trim() : '';
  if (t.length < 2 || t.length > maks) throw new GalatPesanan(`${label} wajib diisi (maksimal ${maks} karakter).`);
  return t;
}

/** Item dari klien dibersihkan: hanya layanan, jumlah, tingkat kotor. Add-on dihitung server. */
async function susunBadan(k: Konteks, badan: Record<string, unknown>): Promise<Record<string, unknown>> {
  const pilihan = new Set((Array.isArray(badan.add_on) ? badan.add_on : []).filter((a): a is KunciAddOn => typeof a === 'string' && a in ADD_ON));
  const mentah: unknown[] = Array.isArray(badan.item) ? badan.item.slice(0, 11) : [];
  const layanan = new Map((await semua<Layanan>(k.db, 'SELECT * FROM layanan WHERE aktif = 1')).map((l) => [l.id, l]));
  const item = mentah.map((m) => {
    const o = (m !== null && typeof m === 'object' ? m : {}) as Record<string, unknown>;
    const l = layanan.get(o.layanan_id as number);
    const pasang = l && typeof o.jumlah === 'number' && Number.isInteger(o.jumlah) ? o.jumlah * l.pasang_per_unit : 0;
    const addOn = [...pilihan].map((a) => ADD_ON[a]).filter((a) => a.untuk === null || a.untuk === l?.kode);
    return {
      layanan_id: o.layanan_id,
      jumlah: o.jumlah,
      tingkat_kotor: o.tingkat_kotor,
      add_on: addOn.length ? addOn.map((a) => a.nama).join(', ') : null,
      harga_add_on: addOn.reduce((t, a) => t + a.harga * pasang, 0),
    };
  });
  return { item, kode_promo: badan.kode_promo, kode_referral: badan.kode_referral, serah_terima: 'pickup' };
}

function ringkas(r: RincianPesanan) {
  return {
    item: r.item.map((i) => ({ layanan_id: i.layanan.id, nama: i.layanan.nama, jumlah: i.jumlah, tingkat_kotor: i.tingkat, add_on: i.addOn, harga_add_on: i.hargaAddOn, subtotal: i.subtotal })),
    subtotal: r.subtotal,
    diskon_promo: r.diskonPromo,
    diskon_referral: r.diskonReferral,
    biaya_layanan: r.biayaLayanan,
    ongkir: 0,
    total_bayar: r.totalBayar,
  };
}

/** Kode pesanan berformat website Konfy: SC-YYYYMMDD-NNNN (tanggal WIB). */
async function kodeBaru(k: Konteks): Promise<string> {
  const tgl = new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10).replace(/-/g, '');
  for (let i = 0; i < 5; i++) {
    const kode = `SC-${tgl}-${Math.floor(1000 + Math.random() * 9000)}`;
    if (!(await satu(k.db, 'SELECT 1 FROM pesanan WHERE kode_pesanan = ?', kode))) return kode;
  }
  throw new Error('Gagal membuat kode pesanan unik.');
}

/** Pesanan + pelanggan berdasarkan kode, hanya jika nomor HP cocok (404 untuk keduanya agar kode tidak bisa ditebak). */
async function pesananMilik(k: Konteks, kode: string, hp: unknown): Promise<Pesanan & { nama_pelanggan: string }> {
  const p = await satu<Pesanan & { nama_pelanggan: string; no_hp: string | null }>(
    k.db,
    `SELECT p.*, pl.nama AS nama_pelanggan, pl.no_hp FROM pesanan p JOIN pelanggan pl ON pl.id = p.pelanggan_id
     WHERE p.kode_pesanan = ? AND p.jenis = 'baru'`,
    kode,
  );
  const cocok = p && normalHp(hp) !== null && normalHp(p.no_hp ?? '') === normalHp(hp);
  if (!p || !cocok) throw new GalatPesanan('Pesanan tidak ditemukan. Periksa kode pesanan dan nomor HP.', 404);
  return p;
}

function tangani(e: unknown, c: { json: (b: unknown, s: 400 | 404 | 409) => Response }): Response {
  const g = galatPesanan(e);
  if (!g) throw e;
  return c.json(g.badan, g.status);
}

toko.get('/layanan', async (c) => {
  const data = await semua<Layanan>(c.env.DB, 'SELECT id, kode, nama, harga, durasi_jam, kategori_barang, pasang_per_unit FROM layanan WHERE aktif = 1 ORDER BY id');
  return c.json({ data });
});

toko.post('/hitung', async (c) => {
  const k: Konteks = { db: c.env.DB };
  try {
    return c.json(ringkas(await hitungPesanan(k, await susunBadan(k, await bacaBadan(c.req)), null)));
  } catch (e) {
    return tangani(e, c);
  }
});

toko.post('/pesanan', async (c) => {
  const k: Konteks = { db: c.env.DB };
  const badan = await bacaBadan(c.req);
  try {
    const nama = teks(badan.nama, 80, 'Nama lengkap');
    const hp = normalHp(badan.no_hp);
    if (!hp) throw new GalatPesanan('Nomor telepon tidak valid (contoh: 81234567890).');
    const alamat = teks(badan.alamat, 200, 'Alamat penjemputan');
    const detail = teks(badan.detail_alamat, 200, 'Detail alamat');
    const r = await hitungPesanan(k, await susunBadan(k, badan), null);

    // Pelanggan dikenali dari nomor HP (tanpa akun member); pelanggan baru berstatus reguler.
    let pelanggan = await satu<Pelanggan>(k.db, 'SELECT * FROM pelanggan WHERE no_hp = ?', hp);
    if (!pelanggan) {
      await jalankan(k.db, 'INSERT INTO pelanggan (nama, no_hp, alamat) VALUES (?, ?, ?)', nama, hp, `${alamat} (${detail})`);
      pelanggan = await satu<Pelanggan>(k.db, 'SELECT * FROM pelanggan WHERE no_hp = ?', hp);
    }
    if (!pelanggan) throw new Error('Gagal menyimpan pelanggan.');

    const kode = await kodeBaru(k);
    await simpanPesanan(k, pelanggan.id, r, kode, `Pesanan dari website. Pick-up: ${alamat} (${detail}).`);
    return c.json({ ok: true, kode_pesanan: kode, no_hp: hp, total_bayar: r.totalBayar }, 201);
  } catch (e) {
    return tangani(e, c);
  }
});

toko.get('/pesanan/:kode', async (c) => {
  const k: Konteks = { db: c.env.DB };
  try {
    const p = await pesananMilik(k, c.req.param('kode'), c.req.query('hp'));
    const item = await semua(
      k.db,
      `SELECT l.nama, l.durasi_jam, i.jumlah, i.tingkat_kotor, i.add_on, i.harga_add_on, i.subtotal
       FROM item_pesanan i JOIN layanan l ON l.id = i.layanan_id WHERE i.pesanan_id = ? ORDER BY i.id`,
      p.id,
    );
    return c.json({
      kode_pesanan: p.kode_pesanan,
      nama_pelanggan: p.nama_pelanggan,
      tanggal_pesan: p.tanggal_pesan,
      status: p.status,
      status_pembayaran: p.status_pembayaran,
      metode_pembayaran: p.metode_pembayaran,
      tanggal_bayar: p.tanggal_bayar,
      tanggal_packing: p.tanggal_packing,
      tanggal_selesai: p.tanggal_selesai,
      tanggal_batal: p.tanggal_batal,
      subtotal: p.subtotal,
      diskon: p.diskon_promo + p.diskon_voucher + p.diskon_referral,
      biaya_layanan: p.biaya_layanan,
      ongkir: p.ongkir,
      total_bayar: p.total_bayar,
      item,
    });
  } catch (e) {
    return tangani(e, c);
  }
});

toko.post('/pesanan/:kode/bayar', async (c) => {
  const k: Konteks = { db: c.env.DB };
  const badan = await bacaBadan(c.req);
  try {
    const p = await pesananMilik(k, c.req.param('kode'), badan.hp);
    // Peringatan pemicu (pencatatan ERP gagal) hanya untuk staf; pelanggan cukup tahu pembayaran berhasil.
    const { peringatan } = await bayarPesanan(k.db, p.id, badan.metode);
    if (peringatan) console.warn(`Pemicu bayar ${p.kode_pesanan}: ${peringatan}`);
    return c.json({ ok: true });
  } catch (e) {
    return tangani(e, c);
  }
});
