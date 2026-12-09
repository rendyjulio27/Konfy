import { Hono } from 'hono';
import type { AppEnv } from '../shared/env';
import { satu, semua } from '../shared/db';
import type { Bahan, ResepLayanan } from '../shared/tipe';
import { angka, bacaBadan, bulatPositif, galatScm, GalatScm, teksOpsional } from './util';

/**
 * Resep per Layanan (BRIEF-SCM 4.2): takaran tiap bahan PER PASANG, plus pengali tingkat kotor (default 1 = nonaktif).
 *  - Hanya bahan cair & satuan; alat ditolak.
 *  - Perkiraan HPP bahan memakai pengali regular, per pasang dan per unit layanan (x pasang_per_unit; Paket Hemat = 4).
 *  - Mengubah takaran hanya berlaku untuk pesanan yang dipotong SETELAH perubahan; HPP pesanan lama tidak berubah.
 */
export interface BarisLayananResep {
  id: number;
  kode: string;
  nama: string;
  harga: number;
  kategori_barang: string;
  pasang_per_unit: number;
  aktif: 0 | 1;
  jumlah_bahan: number;
  jumlah_contoh: number;
  hpp_per_pasang: number;
  hpp_per_unit: number;
}

export interface BarisResep extends ResepLayanan {
  kode_bahan: string;
  nama_bahan: string;
  jenis_bahan: Bahan['jenis'];
  satuan: string;
  harga_per_satuan: number;
  bahan_aktif: 0 | 1;
  biaya_per_pasang: number;
}

export const ruteResep = new Hono<AppEnv>();

/** GET /api/scm/resep : semua layanan + ringkasan resep, semua baris resep, dan pilihan bahan. */
ruteResep.get('/', async (c) => {
  const db = c.env.DB;
  const layanan = await semua<Omit<BarisLayananResep, 'hpp_per_unit'>>(
    db,
    `SELECT l.id, l.kode, l.nama, l.harga, l.kategori_barang, l.pasang_per_unit, l.aktif,
            COUNT(r.id) AS jumlah_bahan,
            COALESCE(SUM(CASE WHEN r.status_data = 'contoh' THEN 1 ELSE 0 END), 0) AS jumlah_contoh,
            COALESCE(SUM(CASE WHEN b.aktif = 1 AND b.jenis IN ('cair','satuan') THEN r.takaran * r.pengali_regular * b.harga_per_satuan ELSE 0 END), 0) AS hpp_per_pasang
     FROM layanan l
     LEFT JOIN resep_layanan r ON r.layanan_id = l.id
     LEFT JOIN bahan b ON b.id = r.bahan_id
     GROUP BY l.id
     ORDER BY l.aktif DESC, l.harga, l.nama`,
  );
  const resep = await semua<Omit<BarisResep, 'biaya_per_pasang'>>(
    db,
    `SELECT r.*, b.kode AS kode_bahan, b.nama AS nama_bahan, b.jenis AS jenis_bahan, b.satuan, b.harga_per_satuan, b.aktif AS bahan_aktif
     FROM resep_layanan r JOIN bahan b ON b.id = r.bahan_id
     ORDER BY r.layanan_id, CASE b.jenis WHEN 'cair' THEN 1 ELSE 2 END, b.nama`,
  );
  const bahan = await semua<Pick<Bahan, 'id' | 'kode' | 'nama' | 'jenis' | 'satuan' | 'harga_per_satuan'>>(
    db,
    `SELECT id, kode, nama, jenis, satuan, harga_per_satuan FROM bahan WHERE aktif = 1 AND jenis IN ('cair','satuan') ORDER BY jenis, nama`,
  );

  const dataLayanan: BarisLayananResep[] = layanan.map((l) => ({
    ...l,
    hpp_per_pasang: Math.round(l.hpp_per_pasang),
    hpp_per_unit: Math.round(l.hpp_per_pasang * l.pasang_per_unit),
  }));
  const dataResep: BarisResep[] = resep.map((r) => ({ ...r, biaya_per_pasang: Math.round(r.takaran * r.pengali_regular * r.harga_per_satuan * 100) / 100 }));

  return c.json({
    layanan: dataLayanan,
    resep: dataResep,
    bahan,
    ringkasan: {
      layananAktif: dataLayanan.filter((l) => l.aktif === 1).length,
      tanpaResep: dataLayanan.filter((l) => l.aktif === 1 && l.jumlah_bahan === 0).length,
      barisContoh: dataResep.filter((r) => r.status_data === 'contoh').length,
    },
  });
});

function bacaTakaran(badan: Record<string, unknown>) {
  const rincian: Record<string, string> = {};
  const takaran = angka(badan.takaran, 0.0001, 100_000);
  if (takaran === null) rincian.takaran = 'Takaran per pasang harus lebih dari 0.';
  const pengali = (k: string) => {
    const v = badan[k] === undefined || badan[k] === '' ? 1 : angka(badan[k], 0.01, 10);
    if (v === null) rincian[k] = 'Pengali antara 0,01 dan 10 (1 = nonaktif).';
    return v ?? 1;
  };
  const mild = pengali('pengali_mild');
  const regular = pengali('pengali_regular');
  const hard = pengali('pengali_hard');
  if (Object.keys(rincian).length) throw new GalatScm('Periksa kembali isian resep.', 400, rincian);
  return {
    takaran: takaran!,
    mild,
    regular,
    hard,
    status: badan.status_data === 'final' ? 'final' : 'contoh',
    keterangan: teksOpsional(badan.keterangan, 300),
  };
}

/** POST /api/scm/resep  { layanan_id, bahan_id, takaran, pengali_mild?, pengali_regular?, pengali_hard?, status_data?, keterangan? } */
ruteResep.post('/', async (c) => {
  const db = c.env.DB;
  const badan = await bacaBadan(c.req);
  try {
    const layananId = bulatPositif(badan.layanan_id);
    const bahanId = bulatPositif(badan.bahan_id);
    if (layananId === null || bahanId === null) throw new GalatScm('Pilih layanan dan bahan.');
    const isi = bacaTakaran(badan);
    if (!(await satu(db, 'SELECT id FROM layanan WHERE id = ?', layananId))) throw new GalatScm('Layanan tidak ditemukan.', 404);
    const bahan = await satu<Bahan>(db, 'SELECT * FROM bahan WHERE id = ?', bahanId);
    if (!bahan) throw new GalatScm('Bahan tidak ditemukan.', 404);
    if (bahan.jenis === 'alat') throw new GalatScm('Alat tidak dipotong per pesanan, jadi tidak boleh masuk resep.', 400);
    if (!bahan.aktif) throw new GalatScm('Bahan ini nonaktif. Aktifkan dulu di Master Bahan.', 409);
    if (await satu(db, 'SELECT id FROM resep_layanan WHERE layanan_id = ? AND bahan_id = ?', layananId, bahanId)) {
      throw new GalatScm(`${bahan.nama} sudah ada di resep layanan ini. Ubah barisnya saja.`, 409);
    }
    const hasil = await db
      .prepare(
        `INSERT INTO resep_layanan (layanan_id, bahan_id, takaran, pengali_mild, pengali_regular, pengali_hard, status_data, keterangan)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(layananId, bahanId, isi.takaran, isi.mild, isi.regular, isi.hard, isi.status, isi.keterangan)
      .run();
    return c.json({ ok: true, id: hasil.meta.last_row_id }, 201);
  } catch (e) {
    const g = galatScm(e);
    if (!g) throw e;
    return c.json(g.badan, g.status);
  }
});

/** PUT /api/scm/resep/:id  { takaran, pengali_*, status_data, keterangan } (layanan & bahan tidak diubah) */
ruteResep.put('/:id{[0-9]+}', async (c) => {
  const db = c.env.DB;
  const id = Number(c.req.param('id'));
  const badan = await bacaBadan(c.req);
  try {
    if (!(await satu(db, 'SELECT id FROM resep_layanan WHERE id = ?', id))) throw new GalatScm('Baris resep tidak ditemukan.', 404);
    const isi = bacaTakaran(badan);
    await db
      .prepare(
        `UPDATE resep_layanan SET takaran = ?, pengali_mild = ?, pengali_regular = ?, pengali_hard = ?, status_data = ?, keterangan = ?
         WHERE id = ?`,
      )
      .bind(isi.takaran, isi.mild, isi.regular, isi.hard, isi.status, isi.keterangan, id)
      .run();
    return c.json({ ok: true });
  } catch (e) {
    const g = galatScm(e);
    if (!g) throw e;
    return c.json(g.badan, g.status);
  }
});

/** DELETE /api/scm/resep/:id : hapus satu bahan dari resep (riwayat mutasi lama tidak terpengaruh). */
ruteResep.delete('/:id{[0-9]+}', async (c) => {
  const hasil = await c.env.DB.prepare('DELETE FROM resep_layanan WHERE id = ?').bind(Number(c.req.param('id'))).run();
  if (hasil.meta.changes === 0) return c.json({ galat: 'Baris resep tidak ditemukan.' }, 404);
  return c.json({ ok: true });
});
