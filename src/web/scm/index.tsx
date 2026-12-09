import type { KelompokMenu } from '../components/menu';
import { HalamanMasterBahan } from './MasterBahan';
import { HalamanResepLayanan } from './ResepLayanan';
import { HalamanProduksiBatch } from './ProduksiBatch';
import { HalamanPembelian } from './Pembelian';
import { HalamanStockOpname } from './StockOpname';
import { HalamanKartuStok } from './KartuStok';
import { HalamanPeringatanStok } from './PeringatanStok';

/**
 * Menu & halaman modul SCM: Stok & Pengadaan Bahan (Tugas 4). Folder ini hanya diubah oleh PIC Tugas 4.
 * Sub-menu mengikuti CLAUDE.md bagian 8 dan BRIEF-SCM bagian 4.
 */
export const menuScm: KelompokMenu = {
  judul: 'SCM · Stok & Bahan',
  butir: [
    { label: 'Master Bahan', jalur: '/scm', fungsi: 'Nama, jenis (cair/satuan/alat), satuan, harga/modal per satuan, stok, stok minimum.', halaman: <HalamanMasterBahan /> },
    { label: 'Resep per Layanan', jalur: '/scm/resep', fungsi: 'Takaran tiap bahan per layanan.', halaman: <HalamanResepLayanan /> },
    { label: 'Produksi Batch', jalur: '/scm/produksi', fungsi: 'Bahan baku → formula jadi, modal per ml.', halaman: <HalamanProduksiBatch /> },
    { label: 'Pembelian & Supplier', jalur: '/scm/pembelian', fungsi: 'Supplier/marketplace, item, jumlah, harga, foto nota → stok bertambah.', halaman: <HalamanPembelian /> },
    { label: 'Stock Opname', jalur: '/scm/opname', fungsi: 'Input sisa fisik, tampilkan selisih.', halaman: <HalamanStockOpname /> },
    { label: 'Kartu Stok', jalur: '/scm/kartu-stok', fungsi: 'Riwayat keluar-masuk per bahan.', halaman: <HalamanKartuStok /> },
    { label: 'Peringatan Stok', jalur: '/scm/peringatan', fungsi: 'Status otomatis + saran jumlah belanja.', halaman: <HalamanPeringatanStok /> },
  ],
};
export const picScm = 'PIC Tugas 4 (SCM)';
