/** Data tampilan website pelanggan (teks dari website Konfy, survei 16 Des 2026: docs/survei-website-konfy.md). */
import { api } from '../api';

export interface LayananToko {
  id: number;
  kode: string;
  nama: string;
  harga: number;
  durasi_jam: number | null;
  kategori_barang: string;
  pasang_per_unit: number;
}

/** Nama pendek & deskripsi per kode layanan di db/seed.sql. Kode yang belum dikenal memakai nama dari database. */
export const INFO_LAYANAN: Record<string, { nama: string; deskripsi: string; rekomendasi?: boolean }> = {
  PAKET4: { nama: 'Paket Hemat', deskripsi: '4 Pasang Deep Clean Sepatu. Hemat hingga Rp42.000.', rekomendasi: true },
  DEEP: { nama: 'Deep Cleaning', deskripsi: 'Pembersihan menyeluruh luar dan dalam (outsole, midsole, upper, insole, tali) untuk kotoran berat.', rekomendasi: true },
  DEEP1D: { nama: '(1 DAY) Deep Cleaning', deskripsi: '1 Day Service Deep Cleaning (Max. 24 Jam).' },
  BAG: { nama: 'Bag', deskripsi: 'Deep Cleaning Tas: bagian luar, bagian dalam, serta kompartemen tas.' },
  SANDAL: { nama: 'Sandal Cleaning', deskripsi: 'Deep Cleaning Sandal (Kecuali bahan suede).' },
  SUEDE: { nama: 'Premium Suede Treatment', deskripsi: 'Treatment khusus untuk sepatu berbahan suede/nubuck.' },
  FAST: { nama: 'Fast Clean', deskripsi: 'Pembersihan cepat area luar (upper & midsole) untuk sepatu kotor ringan.' },
};

export const namaLayanan = (l: Pick<LayananToko, 'kode' | 'nama'>) => INFO_LAYANAN[l.kode]?.nama ?? l.nama;

/** Urutan tampil seperti website Konfy: rekomendasi dulu. */
export function urutkan(daftar: LayananToko[]): LayananToko[] {
  const urut = Object.keys(INFO_LAYANAN);
  const posisi = (k: string) => (urut.includes(k) ? urut.indexOf(k) : urut.length);
  return [...daftar].sort((a, b) => posisi(a.kode) - posisi(b.kode));
}

export function estimasi(jam: number | null): string | null {
  if (!jam) return null;
  return jam % 24 === 0 ? `${jam / 24} Hari (${jam} Jam)` : `${jam} Jam`;
}

/** Add-on website Konfy; harga asli dihitung server (src/server/toko). */
export const ADD_ON = [
  { kunci: 'premium_sandal', nama: 'Premium Sandal', keterangan: 'Add-on untuk Sandal Cleaning', hargaCoret: 15000, harga: 10000, untuk: 'SANDAL' },
  { kunci: 'prioritas', nama: 'PRIORITAS+', keterangan: 'Hilangkan antrean untuk pesananmu! (Max. 24 Jam)', hargaCoret: 20000, harga: 10000, untuk: null },
] as const;

export const METODE_BAYAR = ['QRIS', 'GoPay', 'OVO', 'DANA', 'Virtual Account'] as const;

export const FAQ = [
  {
    t: 'Bagaimana cara melacak pesanan saya?',
    j: 'Untuk melacak pesanan, anda dapat klik pada bagian Pesanan Saya atau Live Tracking/Tracking Order, pada halaman tersebut anda dapat melihat daftar pesanan, status order, dan riwayat pesanan.',
  },
  { t: 'Dapatkah saya membatalkan pesanan?', j: 'Untuk pesanan yang sudah dalam proses pengerjaan, pembatalan tidak dapat dilakukan.' },
  {
    t: 'Berapa lama pengerjaan cuci sepatu?',
    j: 'Layanan standar memakan waktu 2-4 hari kerja setelah barang diterima. Layanan Express selesai dalam 24 jam (Hanya untuk Layanan Cleaning). Waktu pengerjaan juga bergantung pada jenis layanan (Deep Cleaning, Fast Clean, dll) dan kondisi sepatu.',
  },
  { t: 'Apakah ada garansi?', j: 'Ya, kami memberikan garansi kepuasan 100%. Jika hasil tidak sesuai, masih kotor, kami akan mencuci sepatu gratis 1x tanpa dikenakan biaya.' },
];

// ----------------------------------------------------------------------------- Pesanan Saya (disimpan di perangkat)
export interface PesananSaya {
  kode: string;
  hp: string;
  tanggal: string;
}
const KUNCI = 'konfy-pesanan-saya';

export function bacaPesananSaya(): PesananSaya[] {
  try {
    const isi: unknown = JSON.parse(localStorage.getItem(KUNCI) ?? '[]');
    return Array.isArray(isi) ? (isi as PesananSaya[]) : [];
  } catch {
    return [];
  }
}

export function simpanPesananSaya(p: PesananSaya) {
  const lain = bacaPesananSaya().filter((x) => x.kode !== p.kode);
  localStorage.setItem(KUNCI, JSON.stringify([p, ...lain].slice(0, 20)));
}

export const ambilLayanan = () => api.get<{ data: LayananToko[] }>('/toko/layanan').then((r) => urutkan(r.data));

/** Tanggal dari database (UTC, "YYYY-MM-DD HH:MM:SS") ke waktu lokal pembaca. */
export const tanggalDb = (s: string) => new Date(s.replace(' ', 'T') + 'Z');
export const formatWaktu = (s: string) =>
  tanggalDb(s).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
