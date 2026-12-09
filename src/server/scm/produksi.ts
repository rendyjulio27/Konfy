import { Hono } from 'hono';
import type { AppEnv } from '../shared/env';
import { kelompok, satu, semua } from '../shared/db';
import { bulatkanRupiah } from '../shared/uang';
import type { Bahan, ProduksiBatch } from '../shared/tipe';
import { angka, bacaBadan, bulatPositif, galatScm, GalatScm, perintahMutasi, perintahTarifRataRata, rapikanJumlah, tanggalSah, teksOpsional } from './util';

/**
 * Produksi Batch (BRIEF-SCM 4.4, CLAUDE.md 7.2): bahan baku -> formula jadi (sabun/parfum).
 *  - Bahan baku: mutasi 'produksi_keluar' (negatif) pada tarifnya saat itu.
 *  - total_biaya = Σ nilai bahan baku; modal_per_ml = total_biaya / jumlah_hasil.
 *  - Hasil: mutasi 'produksi_masuk' dengan tarif modal_per_ml; tarif bahan hasil = rata-rata tertimbang.
 *  - Tidak menyentuh tabel biaya / arus kas (uangnya sudah keluar saat bahan baku dibeli).
 */
export interface BarisProduksi extends ProduksiBatch {
  kode_hasil: string;
  nama_hasil: string;
  satuan_hasil: string;
  bahan_baku: { bahan_id: number; kode: string; nama: string; satuan: string; jumlah: number; harga_per_satuan: number; nilai: number }[];
}

export const ruteProduksi = new Hono<AppEnv>();

/** GET /api/scm/produksi : riwayat batch + rincian bahan baku, serta pilihan bahan hasil & bahan baku. */
ruteProduksi.get('/', async (c) => {
  const db = c.env.DB;
  const batch = await semua<Omit<BarisProduksi, 'bahan_baku'>>(
    db,
    `SELECT p.*, b.kode AS kode_hasil, b.nama AS nama_hasil, b.satuan AS satuan_hasil
     FROM produksi_batch p JOIN bahan b ON b.id = p.bahan_hasil_id
     ORDER BY p.tanggal DESC, p.id DESC`,
  );
  const baku = await semua<{ produksi_batch_id: number; bahan_id: number; kode: string; nama: string; satuan: string; jumlah: number; harga_per_satuan: number; nilai: number }>(
    db,
    `SELECT m.produksi_batch_id, m.bahan_id, b.kode, b.nama, b.satuan, -m.jumlah AS jumlah, m.harga_per_satuan, -m.nilai AS nilai
     FROM mutasi_stok m JOIN bahan b ON b.id = m.bahan_id
     WHERE m.jenis = 'produksi_keluar' AND m.produksi_batch_id IS NOT NULL
     ORDER BY m.id`,
  );
  const data: BarisProduksi[] = batch.map((p) => ({
    ...p,
    bahan_baku: baku.filter((b) => b.produksi_batch_id === p.id).map(({ produksi_batch_id: _abaikan, ...sisa }) => sisa),
  }));
  const pilihanHasil = await semua<Pick<Bahan, 'id' | 'kode' | 'nama' | 'satuan' | 'stok' | 'harga_per_satuan'>>(
    db,
    `SELECT id, kode, nama, satuan, stok, harga_per_satuan FROM bahan WHERE aktif = 1 AND asal = 'produksi' ORDER BY nama`,
  );
  const pilihanBaku = await semua<Pick<Bahan, 'id' | 'kode' | 'nama' | 'jenis' | 'satuan' | 'stok' | 'harga_per_satuan'>>(
    db,
    `SELECT id, kode, nama, jenis, satuan, stok, harga_per_satuan FROM bahan WHERE aktif = 1 AND jenis <> 'alat' ORDER BY jenis, nama`,
  );
  return c.json({ data, pilihanHasil, pilihanBaku });
});

/**
 * POST /api/scm/produksi
 * { kode?, tanggal, bahan_hasil_id, jumlah_hasil, bahan_baku: [{ bahan_id, jumlah }], catatan? }
 */
ruteProduksi.post('/', async (c) => {
  const db = c.env.DB;
  const pengguna = c.get('pengguna');
  const badan = await bacaBadan(c.req);
  try {
    const rincian: Record<string, string> = {};
    if (!tanggalSah(badan.tanggal)) rincian.tanggal = 'Tanggal wajib diisi (YYYY-MM-DD).';
    const hasilId = bulatPositif(badan.bahan_hasil_id);
    if (hasilId === null) rincian.bahan_hasil_id = 'Pilih formula yang diproduksi.';
    const jumlahHasil = angka(badan.jumlah_hasil, 0.0001, 100_000_000);
    if (jumlahHasil === null) rincian.jumlah_hasil = 'Jumlah hasil harus lebih dari 0.';
    const mentah: unknown[] = Array.isArray(badan.bahan_baku) ? badan.bahan_baku : [];
    if (mentah.length < 1 || mentah.length > 20) rincian.bahan_baku = 'Isi 1 sampai 20 bahan baku.';
    let kode = typeof badan.kode === 'string' ? badan.kode.trim().toUpperCase() : '';
    if (kode && !/^[A-Z0-9_-]{3,30}$/.test(kode)) rincian.kode = 'Kode 3–30 karakter: huruf besar, angka, _ atau -.';
    if (Object.keys(rincian).length) throw new GalatScm('Periksa kembali isian produksi.', 400, rincian);
    const tanggal = badan.tanggal as string;

    const hasil = await satu<Bahan>(db, 'SELECT * FROM bahan WHERE id = ?', hasilId!);
    if (!hasil) throw new GalatScm('Bahan hasil tidak ditemukan.', 404);
    if (hasil.asal !== 'produksi') throw new GalatScm(`${hasil.nama} bukan bahan hasil produksi. Ubah asalnya di Master Bahan jika memang dibuat sendiri.`, 409);

    const baku: { bahan: Bahan; jumlah: number; nilai: number }[] = [];
    const sudah = new Set<number>();
    for (const [i, m] of mentah.entries()) {
      const o = (m !== null && typeof m === 'object' ? m : {}) as Record<string, unknown>;
      const bahanId = bulatPositif(o.bahan_id);
      const jumlah = angka(o.jumlah, 0.0001, 100_000_000);
      if (bahanId === null || jumlah === null) throw new GalatScm(`Bahan baku ke-${i + 1}: pilih bahan dan isi jumlah (> 0).`);
      if (bahanId === hasil.id) throw new GalatScm('Bahan hasil tidak bisa sekaligus menjadi bahan bakunya sendiri.');
      if (sudah.has(bahanId)) throw new GalatScm(`Bahan baku ke-${i + 1}: bahan yang sama muncul dua kali.`);
      sudah.add(bahanId);
      const bahan = await satu<Bahan>(db, 'SELECT * FROM bahan WHERE id = ?', bahanId);
      if (!bahan) throw new GalatScm(`Bahan baku ke-${i + 1} tidak ditemukan.`, 404);
      if (bahan.jenis === 'alat') throw new GalatScm(`${bahan.nama} adalah alat, bukan bahan baku.`);
      const j = rapikanJumlah(jumlah);
      baku.push({ bahan, jumlah: j, nilai: bulatkanRupiah(j * bahan.harga_per_satuan) });
    }

    if (!kode) {
      const urut = ((await satu<{ n: number }>(db, 'SELECT COUNT(*) AS n FROM produksi_batch WHERE tanggal = ?', tanggal))?.n ?? 0) + 1;
      kode = `PRD-${tanggal.replace(/-/g, '')}-${hasil.kode}-${urut}`;
    }
    if (await satu(db, 'SELECT id FROM produksi_batch WHERE kode = ?', kode)) {
      throw new GalatScm('Periksa kembali isian produksi.', 409, { kode: `Kode batch ${kode} sudah dipakai.` });
    }

    const jumlahHasilRapi = rapikanJumlah(jumlahHasil!);
    const totalBiaya = baku.reduce((t, b) => t + b.nilai, 0);
    const modalPerMl = Math.round((totalBiaya / jumlahHasilRapi) * 10_000) / 10_000;
    const idBatch = { sql: '(SELECT id FROM produksi_batch WHERE kode = ?)', param: [kode] };
    const ket = `Produksi ${kode}`;

    const perintah: D1PreparedStatement[] = [
      db
        .prepare(
          `INSERT INTO produksi_batch (kode, tanggal, bahan_hasil_id, jumlah_hasil, total_biaya, modal_per_ml, catatan, dibuat_oleh)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(kode, tanggal, hasil.id, jumlahHasilRapi, totalBiaya, modalPerMl, teksOpsional(badan.catatan, 300), pengguna.id),
    ];
    for (const b of baku) {
      perintah.push(
        ...perintahMutasi(db, { bahanId: b.bahan.id, tanggal, jenis: 'produksi_keluar', jumlah: -b.jumlah, tarif: b.bahan.harga_per_satuan, produksi: idBatch, keterangan: ket, dibuatOleh: pengguna.id }),
      );
    }
    perintah.push(perintahTarifRataRata(db, hasil.id, jumlahHasilRapi, modalPerMl));
    perintah.push(
      ...perintahMutasi(db, { bahanId: hasil.id, tanggal, jenis: 'produksi_masuk', jumlah: jumlahHasilRapi, tarif: modalPerMl, produksi: idBatch, keterangan: ket, dibuatOleh: pengguna.id }),
    );
    await kelompok(db, perintah);
    return c.json({ ok: true, kode, total_biaya: totalBiaya, modal_per_ml: modalPerMl }, 201);
  } catch (e) {
    const g = galatScm(e);
    if (!g) throw e;
    return c.json(g.badan, g.status);
  }
});
