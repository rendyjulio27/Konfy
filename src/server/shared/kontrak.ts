/**
 * KONTRAK ANTAR MODUL (CLAUDE.md bagian 9). Hanya TIPE: tidak ada logika di sini.
 *
 * Setiap modul mengimplementasikan fungsinya di folder sendiri (src/server/<modul>/) dengan
 * tanda tangan di bawah, supaya Tugas 6 (integrasi) bisa menyambungkannya tanpa menebak.
 * Tugas 3, 4, dan 5 wajib mematuhinya. Jangan membuat versi sendiri.
 *
 * Perbedaan dari tabel di CLAUDE.md bagian 9:
 *   * Parameter pertama `k: Konteks` (berisi koneksi database) ditambahkan di semua fungsi,
 *     karena Cloudflare Workers tidak punya koneksi database global. PIC Tugas 6 boleh
 *     menyesuaikan, tetapi perubahan nama/tanda tangan WAJIB dicatat di CLAUDE.md bagian 9.
 *   * Fungsi `async`, karena akses D1 bersifat asinkron.
 */
import type { Konteks } from './db';
import type { StatusPesanan } from './tipe';

/** Satu bahan yang terpakai oleh sebuah pesanan. */
export interface BahanTerpakai {
  bahanId: number;
  kode: string;
  nama: string;
  jumlah: number; // dalam satuan bahan (ml / pcs), positif
  hargaPerSatuan: number; // tarif saat dipotong
  nilai: number; // ROUND(jumlah x hargaPerSatuan), rupiah utuh
}

export interface HasilPotongStok {
  pesananId: number;
  /** 'pemakaian_garansi' untuk pesanan berjenis cuci_ulang. */
  jenis: 'pemakaian_pesanan' | 'pemakaian_garansi';
  bahanTerpakai: BahanTerpakai[];
  totalNilai: number;
}

// ----------------------------------------------------------------------------- SCM (Tugas 4)
/**
 * Dipanggil saat pesanan masuk Packing atau klaim cuci ulang.
 * Memotong stok bahan cair & satuan sesuai resep x jumlah_pasang (alat tidak dipotong),
 * menulis mutasi_stok, dan mengisi pesanan.stok_terpotong_pada. HARUS idempoten:
 * jika pesanan sudah terpotong, jangan memotong lagi.
 */
export type PotongStokPesanan = (k: Konteks, idPesanan: number) => Promise<HasilPotongStok>;

/** Dipanggil pada pembatalan setelah stok terpotong (jika diperlukan). */
export type KembalikanStokPesanan = (k: Konteks, idPesanan: number) => Promise<void>;

// ----------------------------------------------------------------------------- ERP (Tugas 3)
/** Dipanggil saat pembayaran terverifikasi. Mengisi tabel pendapatan (pendapatan bersih). */
export type CatatPendapatan = (k: Konteks, idPesanan: number) => Promise<void>;

/** Dipanggil setelah SCM memotong stok. Mengisi hpp_pesanan (jenis 'hpp'). */
export type CatatHpp = (k: Konteks, idPesanan: number, bahanTerpakai: BahanTerpakai[]) => Promise<void>;

/** Dipanggil saat pesanan dibatalkan. Mengubah pendapatan menjadi 'dibatalkan' (refund). */
export type BatalkanPendapatan = (k: Konteks, idPesanan: number) => Promise<void>;

/** Dipanggil pada klaim cuci ulang. Mengisi hpp_pesanan (jenis 'garansi') dan biaya garansi, tanpa pendapatan. */
export type CatatBiayaGaransi = (k: Konteks, idPesanan: number, bahanTerpakai: BahanTerpakai[]) => Promise<void>;

// ----------------------------------------------------------------------------- CRM (Tugas 5)
/**
 * Dipanggil saat staf mengubah status pesanan. Memicu fungsi SCM & ERP di atas lewat
 * src/server/integrasi/ (Tugas 6). Jika dipanggil sebelum integrasi selesai, cukup ubah status.
 */
export type UbahStatusPesanan = (k: Konteks, idPesanan: number, statusBaru: StatusPesanan) => Promise<void>;
