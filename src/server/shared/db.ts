/**
 * Helper akses database D1. Sengaja tipis: tulis SQL biasa dengan parameter `?`
 * (jangan menyambung string dari input pengguna, supaya aman dari SQL injection).
 *
 * Contoh:
 *   const pesanan = await satu<Pesanan>(db, 'SELECT * FROM pesanan WHERE id = ?', id);
 *   const daftar  = await semua<Bahan>(db, 'SELECT * FROM bahan WHERE aktif = 1');
 *   await jalankan(db, 'UPDATE pesanan SET status = ? WHERE id = ?', 'packing', id);
 */

/** Konteks yang dibawa fungsi kontrak antar modul (CLAUDE.md bagian 9). */
export interface Konteks {
  db: D1Database;
}

type Param = string | number | null;

export async function semua<T>(db: D1Database, sql: string, ...param: Param[]): Promise<T[]> {
  const hasil = await db
    .prepare(sql)
    .bind(...param)
    .all<T>();
  return hasil.results ?? [];
}

export async function satu<T>(db: D1Database, sql: string, ...param: Param[]): Promise<T | null> {
  return db
    .prepare(sql)
    .bind(...param)
    .first<T>();
}

export async function jalankan(db: D1Database, sql: string, ...param: Param[]): Promise<D1Result> {
  return db
    .prepare(sql)
    .bind(...param)
    .run();
}

/**
 * Menjalankan beberapa perintah sebagai SATU kesatuan (atomik): semua berhasil atau semua batal.
 * Pakai ini untuk operasi yang mengubah banyak tabel sekaligus (mis. potong stok + catat HPP),
 * supaya data tidak setengah-setengah.
 */
export async function kelompok(db: D1Database, perintah: D1PreparedStatement[]): Promise<D1Result[]> {
  return db.batch(perintah);
}
