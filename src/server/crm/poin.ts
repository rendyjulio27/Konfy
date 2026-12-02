/**
 * Aturan poin pelanggan. CONTOH, belum ditetapkan owner (CLAUDE.md bagian 13):
 * 1 poin untuk setiap Rp1.000 total bayar, dibulatkan ke bawah, diberikan saat pesanan SELESAI.
 * Data contoh di db/seed.sql memakai aturan yang sama (mis. Rp81.000 -> 81 poin).
 * Jika owner menetapkan aturan lain, cukup ubah file ini.
 */
export const RUPIAH_PER_POIN = 1000;

export function hitungPoin(totalBayar: number): number {
  return Math.max(0, Math.floor(totalBayar / RUPIAH_PER_POIN));
}
