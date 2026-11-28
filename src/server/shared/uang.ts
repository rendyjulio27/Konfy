/** Helper uang. Semua uang = rupiah utuh (integer), CLAUDE.md bagian 10. */

/** Membulatkan ke rupiah utuh (setengah dibulatkan menjauhi nol). Dipakai untuk jumlah x tarif. */
export function bulatkanRupiah(nilai: number): number {
  return nilai >= 0 ? Math.floor(nilai + 0.5) : -Math.floor(-nilai + 0.5);
}

/** 61000 -> "Rp61.000". Untuk tampilan saja; jangan dipakai untuk perhitungan. */
export function formatRupiah(nilai: number): string {
  const bulat = Math.round(nilai);
  const tanda = bulat < 0 ? '-' : '';
  return `${tanda}Rp${Math.abs(bulat).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;
}

/** Persen dari dua angka rupiah, 1 desimal; 0 jika pembagi 0. Mis. margin = laba / pendapatan. */
export function persen(bagian: number, total: number): number {
  if (total === 0) return 0;
  return Math.round((bagian / total) * 1000) / 10;
}
