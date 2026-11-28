/**
 * Tipe data bersama. Bentuknya MENGIKUTI db/schema.sql (nama kolom sama persis).
 * Jika db/schema.sql berubah, file ini harus ikut diubah (lewat PIC Tugas 1).
 * Murni tipe & konstanta (tanpa API Worker/DOM), jadi aman dipakai server maupun web.
 */

// ----------------------------------------------------------------------------- nilai tetap
export const STATUS_PESANAN = [
  'pesanan_masuk',
  'tugaskan_kurir',
  'inspeksi_sepatu',
  'tugaskan_teknisi',
  'packing',
  'selesai',
  'dibatalkan',
] as const;
export type StatusPesanan = (typeof STATUS_PESANAN)[number];

/** Label tahapan sesuai sistem Konfy (CLAUDE.md bagian 6). */
export const LABEL_STATUS_PESANAN: Record<StatusPesanan, string> = {
  pesanan_masuk: 'Pesanan Masuk',
  tugaskan_kurir: 'Tugaskan Kurir',
  inspeksi_sepatu: 'Inspeksi Sepatu',
  tugaskan_teknisi: 'Tugaskan Technician',
  packing: 'Packing',
  selesai: 'Selesai',
  dibatalkan: 'Dibatalkan',
};

export const STATUS_PEMBAYARAN = ['menunggu', 'lunas', 'refund'] as const;
export type StatusPembayaran = (typeof STATUS_PEMBAYARAN)[number];
export const LABEL_STATUS_PEMBAYARAN: Record<StatusPembayaran, string> = {
  menunggu: 'Menunggu Pembayaran',
  lunas: 'Lunas',
  refund: 'Refund',
};

export const JENIS_PESANAN = ['baru', 'cuci_ulang'] as const;
export type JenisPesanan = (typeof JENIS_PESANAN)[number];
export const LABEL_JENIS_PESANAN: Record<JenisPesanan, string> = {
  baru: 'Pesanan Baru',
  cuci_ulang: 'Cuci Ulang (Garansi)',
};

export const TINGKAT_KOTOR = ['mild', 'regular', 'hard'] as const;
export type TingkatKotor = (typeof TINGKAT_KOTOR)[number];
export const LABEL_TINGKAT_KOTOR: Record<TingkatKotor, string> = {
  mild: 'Mild',
  regular: 'Regular',
  hard: 'Hard',
};

export const KATEGORI_BARANG = ['Sepatu', 'Tas', 'Topi', 'Helm', 'Paket'] as const;
export type KategoriBarang = (typeof KATEGORI_BARANG)[number];

export const JENIS_BAHAN = ['cair', 'satuan', 'alat'] as const;
export type JenisBahan = (typeof JENIS_BAHAN)[number];
export const LABEL_JENIS_BAHAN: Record<JenisBahan, string> = {
  cair: 'Cair',
  satuan: 'Satuan',
  alat: 'Alat',
};

export type AsalBahan = 'beli' | 'produksi';
export type StatusData = 'contoh' | 'final';

export const STATUS_STOK = ['aman', 'hampir_habis', 'habis'] as const;
export type StatusStok = (typeof STATUS_STOK)[number];
export const LABEL_STATUS_STOK: Record<StatusStok, string> = {
  aman: 'Aman',
  hampir_habis: 'Hampir Habis',
  habis: 'Habis',
};

export const JENIS_MUTASI = [
  'saldo_awal',
  'pembelian',
  'pemakaian_pesanan',
  'pemakaian_garansi',
  'produksi_masuk',
  'produksi_keluar',
  'opname',
  'pengembalian',
  'koreksi',
] as const;
export type JenisMutasi = (typeof JENIS_MUTASI)[number];
export const LABEL_JENIS_MUTASI: Record<JenisMutasi, string> = {
  saldo_awal: 'Saldo Awal',
  pembelian: 'Pembelian',
  pemakaian_pesanan: 'Pemakaian Pesanan',
  pemakaian_garansi: 'Pemakaian Garansi',
  produksi_masuk: 'Hasil Produksi',
  produksi_keluar: 'Bahan Baku Produksi',
  opname: 'Stock Opname',
  pengembalian: 'Pengembalian Stok',
  koreksi: 'Koreksi',
};

export type PeranPengguna = 'superadmin' | 'admin';
export type PeranKomisi = 'teknisi' | 'kurir' | 'dropper';
export type JenisPromo = 'promo' | 'voucher' | 'referral';
export type SumberBiaya = 'otomatis' | 'manual';

// ----------------------------------------------------------------------------- baris tabel
// Uang = rupiah utuh (integer). Tarif per satuan (harga_per_satuan dst.) boleh pecahan.

export interface Pengguna {
  id: number;
  username: string;
  nama: string;
  password_hash: string; // JANGAN pernah dikirim ke klien
  peran: PeranPengguna;
  aktif: 0 | 1;
  dibuat_pada: string;
  terakhir_login: string | null;
}

/** Pengguna yang aman dikirim ke klien. */
export type PenggunaPublik = Pick<Pengguna, 'id' | 'username' | 'nama' | 'peran'>;

export interface Pelanggan {
  id: number;
  nama: string;
  no_hp: string | null;
  email: string | null;
  alamat: string | null;
  status_member: 'reguler' | 'member';
  poin: number;
  dibuat_pada: string;
}

export interface Layanan {
  id: number;
  kode: string;
  nama: string;
  harga: number;
  durasi_jam: number | null;
  kategori_barang: KategoriBarang;
  pasang_per_unit: number;
  aktif: 0 | 1;
}

export interface Promo {
  id: number;
  kode: string;
  jenis: JenisPromo;
  nama: string;
  tipe_diskon: 'persen' | 'nominal';
  nilai: number;
  maks_diskon: number | null;
  staff_pemilik: string | null;
  berlaku_dari: string | null;
  berlaku_sampai: string | null;
  aktif: 0 | 1;
}

export interface Pesanan {
  id: number;
  kode_pesanan: string;
  jenis: JenisPesanan;
  pesanan_asal_id: number | null;
  pelanggan_id: number;
  tanggal_pesan: string;
  status: StatusPesanan;
  status_pembayaran: StatusPembayaran;
  metode_pembayaran: string | null;
  tanggal_bayar: string | null;
  serah_terima: 'pickup' | 'drop_point' | null;
  drop_point: string | null;
  kurir: string | null;
  teknisi: string | null;
  subtotal: number;
  diskon_promo: number;
  diskon_voucher: number;
  diskon_referral: number;
  promo_id: number | null;
  voucher_id: number | null;
  referral_id: number | null;
  biaya_layanan: number;
  ongkir: number;
  total_bayar: number;
  poin_didapat: number;
  tanggal_packing: string | null;
  tanggal_selesai: string | null;
  tanggal_batal: string | null;
  stok_terpotong_pada: string | null;
  catatan: string | null;
  dibuat_pada: string;
}

export interface ItemPesanan {
  id: number;
  pesanan_id: number;
  layanan_id: number;
  jumlah: number;
  jumlah_pasang: number;
  tingkat_kotor: TingkatKotor;
  harga_satuan: number;
  add_on: string | null;
  harga_add_on: number;
  subtotal: number;
  catatan: string | null;
}

export interface Bahan {
  id: number;
  kode: string;
  nama: string;
  jenis: JenisBahan;
  satuan: string;
  asal: AsalBahan;
  harga_per_satuan: number;
  stok: number;
  stok_minimum: number;
  aktif: 0 | 1;
  status_data: StatusData;
  keterangan: string | null;
}

export interface ResepLayanan {
  id: number;
  layanan_id: number;
  bahan_id: number;
  takaran: number; // per PASANG
  pengali_mild: number;
  pengali_regular: number;
  pengali_hard: number;
  status_data: StatusData;
  keterangan: string | null;
}

export interface Supplier {
  id: number;
  nama: string;
  jenis: 'toko_fisik' | 'marketplace' | 'lainnya';
  kontak: string | null;
  tautan: string | null;
  catatan: string | null;
  aktif: 0 | 1;
}

export interface Pembelian {
  id: number;
  nomor_nota: string;
  tanggal: string;
  supplier_id: number;
  bahan_id: number;
  jumlah: number;
  harga_satuan: number;
  subtotal: number;
  foto_nota: string | null;
  catatan: string | null;
  dibuat_oleh: number | null;
  dibuat_pada: string;
}

export interface ProduksiBatch {
  id: number;
  kode: string;
  tanggal: string;
  bahan_hasil_id: number;
  jumlah_hasil: number;
  total_biaya: number;
  modal_per_ml: number;
  catatan: string | null;
  dibuat_oleh: number | null;
  dibuat_pada: string;
}

export interface StockOpname {
  id: number;
  bahan_id: number;
  tanggal: string;
  stok_sistem: number;
  stok_fisik: number;
  selisih: number;
  sudah_dikoreksi: 0 | 1;
  catatan: string | null;
  dibuat_oleh: number | null;
  dibuat_pada: string;
}

export interface MutasiStok {
  id: number;
  bahan_id: number;
  tanggal: string;
  jenis: JenisMutasi;
  jumlah: number; // bertanda: + masuk, - keluar
  harga_per_satuan: number;
  nilai: number; // bertanda, rupiah utuh
  stok_setelah: number;
  pesanan_id: number | null;
  pembelian_id: number | null;
  produksi_batch_id: number | null;
  stock_opname_id: number | null;
  keterangan: string | null;
  dibuat_oleh: number | null;
  dibuat_pada: string;
}

export interface Pendapatan {
  id: number;
  pesanan_id: number;
  tanggal: string;
  subtotal: number;
  diskon: number;
  biaya_layanan: number;
  pendapatan_bersih: number;
  status: 'tercatat' | 'dibatalkan';
  tanggal_batal: string | null;
}

export interface HppPesanan {
  id: number;
  pesanan_id: number;
  bahan_id: number;
  jumlah: number;
  harga_per_satuan: number;
  nilai: number;
  jenis: 'hpp' | 'garansi';
  tanggal: string;
}

export interface KategoriBiaya {
  id: number;
  nama: string;
  tipe: SumberBiaya;
  keterangan: string | null;
}

export interface Biaya {
  id: number;
  tanggal: string;
  kategori_biaya_id: number;
  nominal: number;
  keterangan: string | null;
  sumber: SumberBiaya;
  foto_nota: string | null;
  periode: string | null;
  pesanan_id: number | null;
  pembelian_id: number | null;
  dibuat_oleh: number | null;
  dibuat_pada: string;
}

export interface TargetMargin {
  id: number;
  layanan_id: number;
  target_persen: number;
  status_data: StatusData;
  diperbarui_pada: string;
}

export interface KomisiStaff {
  id: number;
  nama_penerima: string;
  peran: PeranKomisi;
  periode: string; // 'YYYY-MM'
  jumlah: number;
  keterangan: string | null;
  status: 'draf' | 'dicatat_erp';
  biaya_id: number | null;
  dibuat_pada: string;
}

// ----------------------------------------------------------------------------- baris view
export interface BarisStatusStok {
  bahan_id: number;
  kode: string;
  nama: string;
  jenis: JenisBahan;
  satuan: string;
  stok: number;
  stok_minimum: number;
  status_stok: StatusStok;
}

export interface BarisArusKas {
  tanggal: string;
  arah: 'masuk' | 'keluar';
  kategori: string;
  nominal: number;
  rujukan: string;
}

export interface BarisLabaPesanan {
  pesanan_id: number;
  kode_pesanan: string;
  tanggal_pesan: string;
  pendapatan_bersih: number;
  hpp: number;
  laba_kotor: number;
}
