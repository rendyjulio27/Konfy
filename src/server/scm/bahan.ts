import { Hono } from 'hono';
import type { AppEnv } from '../shared/env';
import { kelompok, satu, semua } from '../shared/db';
import { JENIS_BAHAN, type AsalBahan, type Bahan, type JenisBahan, type StatusData, type StatusStok } from '../shared/tipe';
import { angka, bacaBadan, galatScm, GalatScm, hariIni, SQL_STATUS_STOK, teks, teksOpsional } from './util';

/**
 * Master Bahan (BRIEF-SCM 4.1, CLAUDE.md 7.2 & 8).
 *  - Stok TIDAK bisa diedit dari form. Stok awal bahan baru dicatat sebagai mutasi 'saldo_awal'.
 *  - Alat wajib berasal 'beli' dan tidak boleh ada di resep.
 *  - Bahan tidak dihapus (dipakai di riwayat); cukup dinonaktifkan.
 */
export interface BarisBahan extends Bahan {
  status_stok: StatusStok;
  jumlah_resep: number;
}

export const ruteBahan = new Hono<AppEnv>();

/** GET /api/scm/bahan?q=&jenis=&aktif=1|0|semua */
ruteBahan.get('/', async (c) => {
  const db = c.env.DB;
  const q = (c.req.query('q') ?? '').trim();
  const jenis = c.req.query('jenis');
  const aktif = c.req.query('aktif') ?? 'semua';

  const syarat: string[] = [];
  const param: (string | number)[] = [];
  if (q) {
    syarat.push('(b.nama LIKE ? OR b.kode LIKE ?)');
    param.push(`%${q}%`, `%${q}%`);
  }
  if (jenis && (JENIS_BAHAN as readonly string[]).includes(jenis)) {
    syarat.push('b.jenis = ?');
    param.push(jenis);
  }
  if (aktif === '1' || aktif === '0') {
    syarat.push('b.aktif = ?');
    param.push(Number(aktif));
  }

  const data = await semua<BarisBahan>(
    db,
    `SELECT b.*, ${SQL_STATUS_STOK} AS status_stok,
            (SELECT COUNT(*) FROM resep_layanan r WHERE r.bahan_id = b.id) AS jumlah_resep
     FROM bahan b
     ${syarat.length ? `WHERE ${syarat.join(' AND ')}` : ''}
     ORDER BY b.aktif DESC, CASE b.jenis WHEN 'cair' THEN 1 WHEN 'satuan' THEN 2 ELSE 3 END, b.nama`,
    ...param,
  );

  const ringkas = await satu<{ aktif: number; aman: number; hampir_habis: number; habis: number; contoh: number; nilai_persediaan: number }>(
    db,
    `SELECT COUNT(*) AS aktif,
            COALESCE(SUM(CASE WHEN ${SQL_STATUS_STOK} = 'aman' THEN 1 ELSE 0 END), 0) AS aman,
            COALESCE(SUM(CASE WHEN ${SQL_STATUS_STOK} = 'hampir_habis' THEN 1 ELSE 0 END), 0) AS hampir_habis,
            COALESCE(SUM(CASE WHEN ${SQL_STATUS_STOK} = 'habis' THEN 1 ELSE 0 END), 0) AS habis,
            COALESCE(SUM(CASE WHEN b.status_data = 'contoh' THEN 1 ELSE 0 END), 0) AS contoh,
            COALESCE(SUM(CASE WHEN b.jenis <> 'alat' AND b.stok > 0 THEN ROUND(b.stok * b.harga_per_satuan) ELSE 0 END), 0) AS nilai_persediaan
     FROM bahan b WHERE b.aktif = 1`,
  );

  return c.json({
    data,
    ringkasan: {
      aktif: ringkas?.aktif ?? 0,
      aman: ringkas?.aman ?? 0,
      hampirHabis: ringkas?.hampir_habis ?? 0,
      habis: ringkas?.habis ?? 0,
      dataContoh: ringkas?.contoh ?? 0,
      nilaiPersediaan: ringkas?.nilai_persediaan ?? 0,
    },
  });
});

interface IsianBahan {
  nama: string;
  jenis: JenisBahan;
  satuan: string;
  asal: AsalBahan;
  harga_per_satuan: number;
  stok_minimum: number;
  status_data: StatusData;
  keterangan: string | null;
  aktif: 0 | 1;
}

function bacaIsian(badan: Record<string, unknown>): IsianBahan {
  const rincian: Record<string, string> = {};
  const nama = teks(badan.nama, 80);
  if (!nama) rincian.nama = 'Nama wajib diisi (maks. 80 karakter).';
  const jenis = typeof badan.jenis === 'string' && (JENIS_BAHAN as readonly string[]).includes(badan.jenis) ? (badan.jenis as JenisBahan) : null;
  if (!jenis) rincian.jenis = 'Pilih jenis: cair, satuan, atau alat.';
  const satuan = teks(badan.satuan, 20);
  if (!satuan) rincian.satuan = 'Satuan wajib diisi (mis. ml, pcs, unit).';
  const asal: AsalBahan = badan.asal === 'produksi' ? 'produksi' : 'beli';
  if (jenis === 'alat' && asal === 'produksi') rincian.asal = 'Alat selalu berasal dari pembelian.';
  if (jenis === 'satuan' && asal === 'produksi') rincian.asal = 'Bahan satuan (kemasan) berasal dari pembelian.';
  const harga = angka(badan.harga_per_satuan, 0, 100_000_000);
  if (harga === null) rincian.harga_per_satuan = 'Harga/modal per satuan harus angka 0 atau lebih.';
  const minimum = angka(badan.stok_minimum, 0, 100_000_000);
  if (minimum === null) rincian.stok_minimum = 'Stok minimum harus angka 0 atau lebih.';
  if (Object.keys(rincian).length) throw new GalatScm('Periksa kembali isian bahan.', 400, rincian);
  return {
    nama: nama!,
    jenis: jenis!,
    satuan: satuan!,
    asal,
    harga_per_satuan: harga!,
    stok_minimum: minimum!,
    status_data: badan.status_data === 'final' ? 'final' : 'contoh',
    keterangan: teksOpsional(badan.keterangan, 300),
    aktif: badan.aktif === 0 || badan.aktif === false || badan.aktif === '0' ? 0 : 1,
  };
}

/** POST /api/scm/bahan  { kode, nama, jenis, satuan, asal, harga_per_satuan, stok_minimum, stok_awal?, status_data, keterangan } */
ruteBahan.post('/', async (c) => {
  const db = c.env.DB;
  const pengguna = c.get('pengguna');
  const badan = await bacaBadan(c.req);
  try {
    const isian = bacaIsian(badan);
    const kode = typeof badan.kode === 'string' ? badan.kode.trim().toUpperCase() : '';
    if (!/^[A-Z0-9_-]{2,20}$/.test(kode)) {
      throw new GalatScm('Periksa kembali isian bahan.', 400, { kode: 'Kode 2–20 karakter: huruf besar, angka, _ atau -.' });
    }
    const stokAwal = badan.stok_awal === undefined || badan.stok_awal === '' ? 0 : angka(badan.stok_awal, 0, 100_000_000);
    if (stokAwal === null) throw new GalatScm('Periksa kembali isian bahan.', 400, { stok_awal: 'Stok awal harus angka 0 atau lebih.' });
    if (await satu(db, 'SELECT id FROM bahan WHERE kode = ?', kode)) {
      throw new GalatScm('Periksa kembali isian bahan.', 409, { kode: `Kode ${kode} sudah dipakai bahan lain.` });
    }

    const perintah = [
      db
        .prepare(
          `INSERT INTO bahan (kode, nama, jenis, satuan, asal, harga_per_satuan, stok, stok_minimum, aktif, status_data, keterangan)
           VALUES (?, ?, ?, ?, ?, ?, 0, ?, 1, ?, ?)`,
        )
        .bind(kode, isian.nama, isian.jenis, isian.satuan, isian.asal, isian.harga_per_satuan, isian.stok_minimum, isian.status_data, isian.keterangan),
    ];
    if (stokAwal > 0) {
      // Bahan baru belum punya id; mutasi menunjuk lewat kode (unik) di batch yang sama.
      perintah.push(
        db
          .prepare(
            `INSERT INTO mutasi_stok (bahan_id, tanggal, jenis, jumlah, harga_per_satuan, nilai, stok_setelah, keterangan, dibuat_oleh)
             VALUES ((SELECT id FROM bahan WHERE kode = ?), ?, 'saldo_awal', ?, ?, ?, ?, 'Stok awal saat bahan didaftarkan', ?)`,
          )
          .bind(kode, hariIni(), stokAwal, isian.harga_per_satuan, Math.round(stokAwal * isian.harga_per_satuan), stokAwal, pengguna.id),
        db.prepare('UPDATE bahan SET stok = ? WHERE kode = ?').bind(stokAwal, kode),
      );
    }
    await kelompok(db, perintah);
    const baru = await satu<{ id: number }>(db, 'SELECT id FROM bahan WHERE kode = ?', kode);
    return c.json({ ok: true, id: baru?.id ?? null }, 201);
  } catch (e) {
    const g = galatScm(e);
    if (!g) throw e;
    return c.json(g.badan, g.status);
  }
});

/** PUT /api/scm/bahan/:id : ubah data bahan & status aktif. Kode dan stok tidak bisa diubah di sini. */
ruteBahan.put('/:id{[0-9]+}', async (c) => {
  const db = c.env.DB;
  const id = Number(c.req.param('id'));
  const badan = await bacaBadan(c.req);
  try {
    const lama = await satu<Bahan & { jumlah_resep: number }>(
      db,
      'SELECT b.*, (SELECT COUNT(*) FROM resep_layanan r WHERE r.bahan_id = b.id) AS jumlah_resep FROM bahan b WHERE b.id = ?',
      id,
    );
    if (!lama) throw new GalatScm('Bahan tidak ditemukan.', 404);
    const isian = bacaIsian(badan);
    if (isian.jenis === 'alat' && lama.jumlah_resep > 0) {
      throw new GalatScm('Periksa kembali isian bahan.', 409, {
        jenis: `Bahan ini dipakai di ${lama.jumlah_resep} resep. Alat tidak boleh ada di resep; hapus dulu dari resep.`,
      });
    }
    await db
      .prepare(
        `UPDATE bahan SET nama = ?, jenis = ?, satuan = ?, asal = ?, harga_per_satuan = ?, stok_minimum = ?,
                          aktif = ?, status_data = ?, keterangan = ?
         WHERE id = ?`,
      )
      .bind(isian.nama, isian.jenis, isian.satuan, isian.asal, isian.harga_per_satuan, isian.stok_minimum, isian.aktif, isian.status_data, isian.keterangan, id)
      .run();
    return c.json({ ok: true });
  } catch (e) {
    const g = galatScm(e);
    if (!g) throw e;
    return c.json(g.badan, g.status);
  }
});

