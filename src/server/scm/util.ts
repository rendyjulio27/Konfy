/**
 * Helper bersama modul SCM (Tugas 4): validasi input, galat, dan perintah mutasi stok.
 *
 * Aturan penting (BRIEF-SCM bagian 2, CLAUDE.md bagian 7.2):
 *  - Stok HANYA berubah lewat mutasi_stok. Setiap perubahan bahan.stok disertai satu baris mutasi.
 *  - Uang (nilai, subtotal, total) = rupiah utuh lewat bulatkanRupiah(); tarif per satuan boleh pecahan.
 */
import { bulatkanRupiah } from '../shared/uang';
import type { JenisMutasi } from '../shared/tipe';

/** Galat bisnis SCM beserta kode HTTP dan rincian per kolom (untuk form). */
export class GalatScm extends Error {
  constructor(
    pesan: string,
    public readonly status: 400 | 404 | 409 = 400,
    public readonly rincian?: Record<string, string>,
  ) {
    super(pesan);
    this.name = 'GalatScm';
  }
}

/** Mengubah GalatScm menjadi badan + kode HTTP. Galat lain -> null (lempar ulang). */
export function galatScm(e: unknown): { badan: { galat: string; rincian?: Record<string, string> }; status: 400 | 404 | 409 } | null {
  if (!(e instanceof GalatScm)) return null;
  // Klien web hanya menampilkan `galat`, jadi rincian per kolom ikut digabung ke kalimatnya.
  if (!e.rincian) return { badan: { galat: e.message }, status: e.status };
  return { badan: { galat: `${e.message} ${Object.values(e.rincian).join(' ')}`, rincian: e.rincian }, status: e.status };
}

export async function bacaBadan(req: { json: () => Promise<unknown> }): Promise<Record<string, unknown>> {
  const badan: unknown = await req.json().catch(() => null);
  return badan !== null && typeof badan === 'object' && !Array.isArray(badan) ? (badan as Record<string, unknown>) : {};
}

/** Angka dari input form (number atau string). Mengembalikan null jika kosong/tidak valid/di luar batas. */
export function angka(v: unknown, min: number, maks: number): number | null {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v.replace(',', '.')) : Number.NaN;
  return Number.isFinite(n) && n >= min && n <= maks ? n : null;
}

export function bulatPositif(v: unknown): number | null {
  const n = angka(v, 1, 1_000_000_000);
  return n !== null && Number.isInteger(n) ? n : null;
}

export function teks(v: unknown, maks: number): string | null {
  if (typeof v !== 'string') return null;
  const t = v.trim();
  return t.length > 0 && t.length <= maks ? t : null;
}

export function teksOpsional(v: unknown, maks: number): string | null {
  if (typeof v !== 'string') return null;
  const t = v.trim();
  return t.length === 0 ? null : t.slice(0, maks);
}

/** 'YYYY-MM-DD' yang benar-benar ada di kalender. */
export function tanggalSah(v: unknown): v is string {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

export function hariIni(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Membulatkan jumlah bahan agar tidak muncul 0.30000000000000004 (maks 4 desimal). */
export function rapikanJumlah(n: number): number {
  return Math.round(n * 10_000) / 10_000;
}

/**
 * Dua perintah untuk satu mutasi stok, dalam urutan yang benar:
 *  1. INSERT mutasi_stok dengan stok_setelah = stok saat ini + jumlah (dibaca sebelum stok diubah)
 *  2. UPDATE bahan.stok
 * `bahanIdSql` boleh berupa '?' (bahanId diberikan) atau subkueri, mis. "(SELECT id FROM bahan WHERE kode = ?)".
 * Kolom rujukan (*_id) boleh berupa angka, null, atau { sql, param } untuk subkueri.
 */
export interface DataMutasi {
  bahanId: number;
  tanggal: string;
  jenis: JenisMutasi;
  jumlah: number; // bertanda
  tarif: number;
  keterangan?: string | null;
  dibuatOleh?: number | null;
  pesananId?: number | null;
  pembelian?: Rujukan;
  produksi?: Rujukan;
  opname?: Rujukan;
}
export type Rujukan = number | null | { sql: string; param: (string | number)[] };

function bagianRujukan(r: Rujukan | undefined): { sql: string; param: (string | number | null)[] } {
  if (r === undefined || r === null) return { sql: '?', param: [null] };
  if (typeof r === 'number') return { sql: '?', param: [r] };
  return { sql: r.sql, param: r.param };
}

export function perintahMutasi(db: D1Database, m: DataMutasi): D1PreparedStatement[] {
  const jumlah = rapikanJumlah(m.jumlah);
  const nilai = bulatkanRupiah(jumlah * m.tarif);
  const pb = bagianRujukan(m.pembelian);
  const pr = bagianRujukan(m.produksi);
  const op = bagianRujukan(m.opname);
  return [
    db
      .prepare(
        `INSERT INTO mutasi_stok
           (bahan_id, tanggal, jenis, jumlah, harga_per_satuan, nilai, stok_setelah,
            pesanan_id, pembelian_id, produksi_batch_id, stock_opname_id, keterangan, dibuat_oleh)
         VALUES (?, ?, ?, ?, ?, ?, (SELECT stok FROM bahan WHERE id = ?) + ?, ?, ${pb.sql}, ${pr.sql}, ${op.sql}, ?, ?)`,
      )
      .bind(
        m.bahanId,
        m.tanggal,
        m.jenis,
        jumlah,
        m.tarif,
        nilai,
        m.bahanId,
        jumlah,
        m.pesananId ?? null,
        ...pb.param,
        ...pr.param,
        ...op.param,
        m.keterangan ?? null,
        m.dibuatOleh ?? null,
      ),
    db.prepare('UPDATE bahan SET stok = ROUND(stok + ?, 4) WHERE id = ?').bind(jumlah, m.bahanId),
  ];
}

/**
 * Tarif rata-rata tertimbang (BRIEF-SCM 4.3 & 4.4). WAJIB dijalankan SEBELUM perintahMutasi yang menambah stok,
 * karena memakai stok lama:  tarif_baru = (stok_lama x tarif_lama + jumlah x harga) / (stok_lama + jumlah).
 * Jika stok_lama <= 0, tarif baru = harga masuk.
 */
export function perintahTarifRataRata(db: D1Database, bahanId: number, jumlahMasuk: number, hargaMasuk: number): D1PreparedStatement {
  return db
    .prepare(
      `UPDATE bahan
       SET harga_per_satuan = CASE
             WHEN stok <= 0 THEN ?
             ELSE ROUND((stok * harga_per_satuan + ? * ?) / (stok + ?), 4)
           END
       WHERE id = ?`,
    )
    .bind(hargaMasuk, jumlahMasuk, hargaMasuk, jumlahMasuk, bahanId);
}

/** Status stok, sama dengan view v_status_stok (CLAUDE.md 7.2). */
export const SQL_STATUS_STOK = `CASE WHEN b.stok <= 0 THEN 'habis' WHEN b.stok <= b.stok_minimum THEN 'hampir_habis' ELSE 'aman' END`;
