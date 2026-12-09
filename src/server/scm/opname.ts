import { Hono } from 'hono';
import type { AppEnv } from '../shared/env';
import { kelompok, satu, semua } from '../shared/db';
import type { Bahan, StockOpname } from '../shared/tipe';
import { angka, bacaBadan, bulatPositif, galatScm, GalatScm, perintahMutasi, rapikanJumlah, tanggalSah, teksOpsional } from './util';

/**
 * Stock Opname (BRIEF-SCM 4.5, CLAUDE.md 7.2).
 *  - selisih = stok_fisik − stok_sistem (negatif = fisik kurang dari catatan).
 *  - "Koreksi stok": mutasi 'opname' sebesar selisih, sehingga stok = fisik.
 *  - Analisis takaran (bahan cair): pemakaian_sebenarnya = pemakaian_sistem − selisih
 *    (contoh: sistem 100 ml, selisih −20 → sebenarnya 120 ml → takaran 20% terlalu kecil).
 *    Persentase penyesuaian = (sebenarnya − sistem) / sistem. Resep TIDAK diubah otomatis.
 */
export interface AnalisisOpname {
  bahan_id: number;
  stok_sistem: number;
  opname_terakhir: string | null;
  pemakaian_sistem: number; // sejak opname terakhir (pesanan + garansi + bahan baku produksi)
  jumlah_resep: number; // saran takaran hanya relevan untuk bahan yang ada di resep
}

const JENIS_PEMAKAIAN = `('pemakaian_pesanan', 'pemakaian_garansi', 'produksi_keluar')`;

async function analisis(db: D1Database, bahan: Bahan): Promise<AnalisisOpname> {
  const terakhir = await satu<{ tanggal: string }>(db, 'SELECT tanggal FROM stock_opname WHERE bahan_id = ? ORDER BY tanggal DESC, id DESC LIMIT 1', bahan.id);
  const resep = await satu<{ n: number }>(db, 'SELECT COUNT(*) AS n FROM resep_layanan WHERE bahan_id = ?', bahan.id);
  const pakai = await satu<{ total: number }>(
    db,
    `SELECT COALESCE(SUM(-jumlah), 0) AS total FROM mutasi_stok
     WHERE bahan_id = ? AND jenis IN ${JENIS_PEMAKAIAN} AND jumlah < 0
       ${terakhir ? 'AND date(tanggal) > date(?)' : ''}`,
    ...(terakhir ? [bahan.id, terakhir.tanggal] : [bahan.id]),
  );
  return {
    bahan_id: bahan.id,
    stok_sistem: bahan.stok,
    opname_terakhir: terakhir?.tanggal ?? null,
    pemakaian_sistem: rapikanJumlah(pakai?.total ?? 0),
    jumlah_resep: resep?.n ?? 0,
  };
}

/** Hitung saran takaran dari selisih (null jika belum ada pemakaian untuk dibandingkan). */
export function saranTakaran(pemakaianSistem: number, selisih: number) {
  const sebenarnya = rapikanJumlah(pemakaianSistem - selisih);
  const persen = pemakaianSistem > 0 ? Math.round(((sebenarnya - pemakaianSistem) / pemakaianSistem) * 1000) / 10 : null;
  return { pemakaian_sebenarnya: sebenarnya, persen_penyesuaian: persen };
}

export const ruteOpname = new Hono<AppEnv>();

/** GET /api/scm/opname?bahan_id= : riwayat opname (+ nama bahan), terbaru di atas. */
ruteOpname.get('/', async (c) => {
  const bahanId = bulatPositif(c.req.query('bahan_id'));
  const data = await semua<StockOpname & { kode: string; nama: string; jenis: Bahan['jenis']; satuan: string; nama_pengguna: string | null }>(
    c.env.DB,
    `SELECT o.*, b.kode, b.nama, b.jenis, b.satuan, u.nama AS nama_pengguna
     FROM stock_opname o JOIN bahan b ON b.id = o.bahan_id LEFT JOIN pengguna u ON u.id = o.dibuat_oleh
     ${bahanId !== null ? 'WHERE o.bahan_id = ?' : ''}
     ORDER BY o.tanggal DESC, o.id DESC LIMIT 200`,
    ...(bahanId !== null ? [bahanId] : []),
  );
  const pilihan = await semua<Pick<Bahan, 'id' | 'kode' | 'nama' | 'jenis' | 'satuan' | 'stok'>>(
    c.env.DB,
    `SELECT id, kode, nama, jenis, satuan, stok FROM bahan WHERE aktif = 1 ORDER BY CASE jenis WHEN 'cair' THEN 1 WHEN 'satuan' THEN 2 ELSE 3 END, nama`,
  );
  return c.json({ data, pilihan });
});

/** GET /api/scm/opname/analisis/:bahanId : stok sistem & pemakaian sejak opname terakhir (untuk pratinjau form). */
ruteOpname.get('/analisis/:id{[0-9]+}', async (c) => {
  const bahan = await satu<Bahan>(c.env.DB, 'SELECT * FROM bahan WHERE id = ?', Number(c.req.param('id')));
  if (!bahan) return c.json({ galat: 'Bahan tidak ditemukan.' }, 404);
  return c.json(await analisis(c.env.DB, bahan));
});

/** POST /api/scm/opname  { bahan_id, tanggal, stok_fisik, koreksi: boolean, catatan? } */
ruteOpname.post('/', async (c) => {
  const db = c.env.DB;
  const pengguna = c.get('pengguna');
  const badan = await bacaBadan(c.req);
  try {
    const rincian: Record<string, string> = {};
    const bahanId = bulatPositif(badan.bahan_id);
    if (bahanId === null) rincian.bahan_id = 'Pilih bahan.';
    if (!tanggalSah(badan.tanggal)) rincian.tanggal = 'Tanggal wajib diisi (YYYY-MM-DD).';
    const fisik = angka(badan.stok_fisik, 0, 100_000_000);
    if (fisik === null) rincian.stok_fisik = 'Stok fisik harus angka 0 atau lebih.';
    if (Object.keys(rincian).length) throw new GalatScm('Periksa kembali isian opname.', 400, rincian);
    const tanggal = badan.tanggal as string;

    const bahan = await satu<Bahan>(db, 'SELECT * FROM bahan WHERE id = ?', bahanId!);
    if (!bahan) throw new GalatScm('Bahan tidak ditemukan.', 404);
    const a = await analisis(db, bahan);
    const stokFisik = rapikanJumlah(fisik!);
    const selisih = rapikanJumlah(stokFisik - bahan.stok);
    const koreksi = badan.koreksi === true && selisih !== 0;

    // Opname baru belum punya id; mutasi menunjuk ke baris opname terakhir bahan ini di batch yang sama.
    const idOpname = { sql: '(SELECT MAX(id) FROM stock_opname WHERE bahan_id = ?)', param: [bahan.id] };
    const perintah: D1PreparedStatement[] = [
      db
        .prepare(
          `INSERT INTO stock_opname (bahan_id, tanggal, stok_sistem, stok_fisik, selisih, sudah_dikoreksi, catatan, dibuat_oleh)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(bahan.id, tanggal, bahan.stok, stokFisik, selisih, koreksi ? 1 : 0, teksOpsional(badan.catatan, 300), pengguna.id),
    ];
    if (koreksi) {
      perintah.push(
        ...perintahMutasi(db, {
          bahanId: bahan.id,
          tanggal,
          jenis: 'opname',
          jumlah: selisih,
          tarif: bahan.harga_per_satuan,
          opname: idOpname,
          keterangan: `Koreksi stock opname (sistem ${bahan.stok}, fisik ${stokFisik})`,
          dibuatOleh: pengguna.id,
        }),
      );
    }
    await kelompok(db, perintah);
    return c.json(
      {
        ok: true,
        stok_sistem: bahan.stok,
        stok_fisik: stokFisik,
        selisih,
        dikoreksi: koreksi,
        opname_terakhir: a.opname_terakhir,
        pemakaian_sistem: a.pemakaian_sistem,
        jumlah_resep: a.jumlah_resep,
        // Saran takaran hanya untuk bahan cair yang dipotong lewat resep (bukan bahan baku produksi).
        ...(bahan.jenis === 'cair' && a.jumlah_resep > 0 ? saranTakaran(a.pemakaian_sistem, selisih) : { pemakaian_sebenarnya: null, persen_penyesuaian: null }),
      },
      201,
    );
  } catch (e) {
    const g = galatScm(e);
    if (!g) throw e;
    return c.json(g.badan, g.status);
  }
});
