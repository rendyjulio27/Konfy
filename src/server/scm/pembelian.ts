import { Hono } from 'hono';
import type { AppEnv } from '../shared/env';
import { kelompok, satu, semua } from '../shared/db';
import { bulatkanRupiah } from '../shared/uang';
import type { Bahan, Supplier } from '../shared/tipe';
import { angka, bacaBadan, bulatPositif, galatScm, GalatScm, perintahMutasi, perintahTarifRataRata, rapikanJumlah, tanggalSah, teks, teksOpsional } from './util';

/**
 * Pembelian & Supplier (BRIEF-SCM 4.3, CLAUDE.md 7.3).
 *  - Satu item = satu baris `pembelian`; item satu nota dikelompokkan lewat nomor_nota.
 *  - Bahan cair/satuan: stok + mutasi 'pembelian', tarif diperbarui rata-rata tertimbang. BUKAN biaya
 *    (masuk persediaan & arus kas; jadi HPP saat dipakai).
 *  - Alat: stok + mutasi, DAN satu baris `biaya` kategori "Pembelian Alat" (sumber otomatis).
 *    ERP menghitung uang keluar alat dari tabel biaya, bukan dari tabel pembelian (v_arus_kas).
 *  - Bahan hasil produksi (asal 'produksi') tidak dibeli: dicatat lewat Produksi Batch.
 */
const JENIS_SUPPLIER = ['toko_fisik', 'marketplace', 'lainnya'] as const;

// ----------------------------------------------------------------------------- supplier
export const ruteSupplier = new Hono<AppEnv>();

ruteSupplier.get('/', async (c) => {
  const data = await semua<Supplier & { jumlah_nota: number; total_belanja: number; belanja_terakhir: string | null }>(
    c.env.DB,
    `SELECT s.*, COUNT(DISTINCT p.nomor_nota) AS jumlah_nota, COALESCE(SUM(p.subtotal), 0) AS total_belanja, MAX(p.tanggal) AS belanja_terakhir
     FROM supplier s LEFT JOIN pembelian p ON p.supplier_id = s.id
     GROUP BY s.id ORDER BY s.aktif DESC, s.nama`,
  );
  return c.json({ data });
});

function bacaSupplier(badan: Record<string, unknown>) {
  const nama = teks(badan.nama, 80);
  if (!nama) throw new GalatScm('Periksa kembali isian supplier.', 400, { nama: 'Nama supplier wajib diisi.' });
  const jenis = typeof badan.jenis === 'string' && (JENIS_SUPPLIER as readonly string[]).includes(badan.jenis) ? badan.jenis : 'lainnya';
  const tautan = teksOpsional(badan.tautan, 300);
  if (tautan && !/^https?:\/\//i.test(tautan)) {
    throw new GalatScm('Periksa kembali isian supplier.', 400, { tautan: 'Tautan harus diawali http:// atau https://' });
  }
  return { nama, jenis, kontak: teksOpsional(badan.kontak, 80), tautan, catatan: teksOpsional(badan.catatan, 300), aktif: badan.aktif === 0 || badan.aktif === false ? 0 : 1 };
}

ruteSupplier.post('/', async (c) => {
  const badan = await bacaBadan(c.req);
  try {
    const s = bacaSupplier(badan);
    const hasil = await c.env.DB.prepare('INSERT INTO supplier (nama, jenis, kontak, tautan, catatan, aktif) VALUES (?, ?, ?, ?, ?, 1)')
      .bind(s.nama, s.jenis, s.kontak, s.tautan, s.catatan)
      .run();
    return c.json({ ok: true, id: hasil.meta.last_row_id }, 201);
  } catch (e) {
    const g = galatScm(e);
    if (!g) throw e;
    return c.json(g.badan, g.status);
  }
});

ruteSupplier.put('/:id{[0-9]+}', async (c) => {
  const badan = await bacaBadan(c.req);
  try {
    const s = bacaSupplier(badan);
    const hasil = await c.env.DB.prepare('UPDATE supplier SET nama = ?, jenis = ?, kontak = ?, tautan = ?, catatan = ?, aktif = ? WHERE id = ?')
      .bind(s.nama, s.jenis, s.kontak, s.tautan, s.catatan, s.aktif, Number(c.req.param('id')))
      .run();
    if (hasil.meta.changes === 0) throw new GalatScm('Supplier tidak ditemukan.', 404);
    return c.json({ ok: true });
  } catch (e) {
    const g = galatScm(e);
    if (!g) throw e;
    return c.json(g.badan, g.status);
  }
});

// ----------------------------------------------------------------------------- pembelian
interface BarisItemPembelian {
  id: number;
  nomor_nota: string;
  tanggal: string;
  supplier_id: number;
  nama_supplier: string;
  bahan_id: number;
  kode_bahan: string;
  nama_bahan: string;
  jenis_bahan: Bahan['jenis'];
  satuan: string;
  jumlah: number;
  harga_satuan: number;
  subtotal: number;
  foto_nota: string | null;
  catatan: string | null;
}

export interface NotaPembelian {
  nomor_nota: string;
  tanggal: string;
  supplier_id: number;
  nama_supplier: string;
  foto_nota: string | null;
  catatan: string | null;
  total: number;
  total_alat: number;
  item: BarisItemPembelian[];
}

export const rutePembelian = new Hono<AppEnv>();

/** GET /api/scm/pembelian?dari=&sampai=&supplier_id= : daftar nota (item dikelompokkan per nomor nota). */
rutePembelian.get('/', async (c) => {
  const syarat: string[] = [];
  const param: (string | number)[] = [];
  const dari = c.req.query('dari');
  const sampai = c.req.query('sampai');
  const supplierId = bulatPositif(c.req.query('supplier_id'));
  if (tanggalSah(dari)) {
    syarat.push('p.tanggal >= ?');
    param.push(dari);
  }
  if (tanggalSah(sampai)) {
    syarat.push('p.tanggal <= ?');
    param.push(sampai);
  }
  if (supplierId !== null) {
    syarat.push('p.supplier_id = ?');
    param.push(supplierId);
  }
  const baris = await semua<BarisItemPembelian>(
    c.env.DB,
    `SELECT p.id, p.nomor_nota, p.tanggal, p.supplier_id, s.nama AS nama_supplier, p.bahan_id, b.kode AS kode_bahan,
            b.nama AS nama_bahan, b.jenis AS jenis_bahan, b.satuan, p.jumlah, p.harga_satuan, p.subtotal, p.foto_nota, p.catatan
     FROM pembelian p JOIN supplier s ON s.id = p.supplier_id JOIN bahan b ON b.id = p.bahan_id
     ${syarat.length ? `WHERE ${syarat.join(' AND ')}` : ''}
     ORDER BY p.tanggal DESC, p.nomor_nota DESC, p.id`,
    ...param,
  );

  const nota: NotaPembelian[] = [];
  const peta = new Map<string, NotaPembelian>();
  for (const b of baris) {
    let n = peta.get(b.nomor_nota);
    if (!n) {
      n = { nomor_nota: b.nomor_nota, tanggal: b.tanggal, supplier_id: b.supplier_id, nama_supplier: b.nama_supplier, foto_nota: b.foto_nota, catatan: b.catatan, total: 0, total_alat: 0, item: [] };
      peta.set(b.nomor_nota, n);
      nota.push(n);
    }
    n.item.push(b);
    n.total += b.subtotal;
    if (b.jenis_bahan === 'alat') n.total_alat += b.subtotal;
  }
  return c.json({
    data: nota,
    ringkasan: {
      jumlahNota: nota.length,
      totalBelanja: nota.reduce((t, n) => t + n.total, 0),
      totalPersediaan: nota.reduce((t, n) => t + n.total - n.total_alat, 0),
      totalAlat: nota.reduce((t, n) => t + n.total_alat, 0),
    },
  });
});

/**
 * POST /api/scm/pembelian
 * { nomor_nota, tanggal, supplier_id, foto_nota?, catatan?, item: [{ bahan_id, jumlah, harga_satuan }] }
 * Semua item satu nota dicatat dalam SATU transaksi.
 */
rutePembelian.post('/', async (c) => {
  const db = c.env.DB;
  const pengguna = c.get('pengguna');
  const badan = await bacaBadan(c.req);
  try {
    const rincian: Record<string, string> = {};
    const nomorNota = teks(badan.nomor_nota, 40);
    if (!nomorNota) rincian.nomor_nota = 'Nomor nota wajib diisi.';
    if (!tanggalSah(badan.tanggal)) rincian.tanggal = 'Tanggal wajib diisi (YYYY-MM-DD).';
    const supplierId = bulatPositif(badan.supplier_id);
    if (supplierId === null) rincian.supplier_id = 'Pilih supplier.';
    const mentah: unknown[] = Array.isArray(badan.item) ? badan.item : [];
    if (mentah.length < 1 || mentah.length > 30) rincian.item = 'Nota harus berisi 1 sampai 30 item.';
    if (Object.keys(rincian).length) throw new GalatScm('Periksa kembali isian pembelian.', 400, rincian);
    const tanggal = badan.tanggal as string;

    if (await satu(db, 'SELECT id FROM pembelian WHERE nomor_nota = ? LIMIT 1', nomorNota!)) {
      throw new GalatScm(`Nota ${nomorNota} sudah pernah dicatat.`, 409, { nomor_nota: 'Nomor nota sudah dipakai.' });
    }
    const supplier = await satu<Supplier>(db, 'SELECT * FROM supplier WHERE id = ?', supplierId!);
    if (!supplier) throw new GalatScm('Supplier tidak ditemukan.', 404);

    const item: { bahan: Bahan; jumlah: number; harga: number; subtotal: number }[] = [];
    const sudah = new Set<number>();
    for (const [i, m] of mentah.entries()) {
      const o = (m !== null && typeof m === 'object' ? m : {}) as Record<string, unknown>;
      const bahanId = bulatPositif(o.bahan_id);
      const jumlah = angka(o.jumlah, 0.0001, 100_000_000);
      const harga = angka(o.harga_satuan, 0, 100_000_000);
      if (bahanId === null || jumlah === null || harga === null) throw new GalatScm(`Item ke-${i + 1}: pilih bahan, isi jumlah (> 0) dan harga satuan (≥ 0).`);
      if (sudah.has(bahanId)) throw new GalatScm(`Item ke-${i + 1}: bahan yang sama muncul dua kali. Gabungkan jumlahnya.`);
      sudah.add(bahanId);
      const bahan = await satu<Bahan>(db, 'SELECT * FROM bahan WHERE id = ?', bahanId);
      if (!bahan) throw new GalatScm(`Item ke-${i + 1}: bahan tidak ditemukan.`, 404);
      if (bahan.asal === 'produksi') throw new GalatScm(`${bahan.nama} adalah hasil produksi sendiri. Catat lewat Produksi Batch, bukan pembelian.`, 409);
      item.push({ bahan, jumlah: rapikanJumlah(jumlah), harga, subtotal: bulatkanRupiah(jumlah * harga) });
    }

    const adaAlat = item.some((i) => i.bahan.jenis === 'alat');
    const kategoriAlat = adaAlat ? await satu<{ id: number }>(db, "SELECT id FROM kategori_biaya WHERE nama = 'Pembelian Alat'") : null;
    if (adaAlat && !kategoriAlat) throw new GalatScm('Kategori biaya "Pembelian Alat" belum ada di database. Hubungi PIC Tugas 1.', 409);

    const fotoNota = teksOpsional(badan.foto_nota, 500);
    const catatan = teksOpsional(badan.catatan, 300);
    const perintah: D1PreparedStatement[] = [];
    for (const i of item) {
      const idPembelian = { sql: '(SELECT id FROM pembelian WHERE nomor_nota = ? AND bahan_id = ?)', param: [nomorNota!, i.bahan.id] };
      perintah.push(
        db
          .prepare(
            `INSERT INTO pembelian (nomor_nota, tanggal, supplier_id, bahan_id, jumlah, harga_satuan, subtotal, foto_nota, catatan, dibuat_oleh)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          )
          .bind(nomorNota!, tanggal, supplier.id, i.bahan.id, i.jumlah, i.harga, i.subtotal, fotoNota, catatan, pengguna.id),
      );
      if (i.bahan.jenis === 'alat') {
        // Alat: tarif cukup diperbarui ke harga terakhir, dan dicatat sebagai biaya saat dibeli.
        perintah.push(db.prepare('UPDATE bahan SET harga_per_satuan = ? WHERE id = ?').bind(i.harga, i.bahan.id));
        perintah.push(
          db
            .prepare(
              `INSERT INTO biaya (tanggal, kategori_biaya_id, nominal, keterangan, sumber, foto_nota, pembelian_id, dibuat_oleh)
               VALUES (?, ?, ?, ?, 'otomatis', ?, ${idPembelian.sql}, ?)`,
            )
            .bind(tanggal, kategoriAlat!.id, i.subtotal, `Pembelian alat: ${i.bahan.nama} (nota ${nomorNota})`, fotoNota, ...idPembelian.param, pengguna.id),
        );
      } else {
        perintah.push(perintahTarifRataRata(db, i.bahan.id, i.jumlah, i.harga));
      }
      perintah.push(
        ...perintahMutasi(db, {
          bahanId: i.bahan.id,
          tanggal,
          jenis: 'pembelian',
          jumlah: i.jumlah,
          tarif: i.harga,
          pembelian: idPembelian,
          keterangan: `Nota ${nomorNota} · ${supplier.nama}`,
          dibuatOleh: pengguna.id,
        }),
      );
    }
    await kelompok(db, perintah);
    return c.json({ ok: true, nomor_nota: nomorNota, total: item.reduce((t, i) => t + i.subtotal, 0) }, 201);
  } catch (e) {
    const g = galatScm(e);
    if (!g) throw e;
    return c.json(g.badan, g.status);
  }
});
