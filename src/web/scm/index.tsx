import type { KelompokMenu } from '../components/menu';

/**
 * Menu & halaman modul SCM: Stok & Pengadaan Bahan (Tugas 4). Folder ini hanya diubah oleh PIC Tugas 4.
 * Untuk mengerjakan sub-menu: buat komponen halamannya di folder ini, lalu isi `halaman`
 * pada butir menunya, mis.  halaman: <MasterBahan />
 * Sub-menu mengikuti CLAUDE.md bagian 8.
 */
export const menuScm: KelompokMenu = {
  judul: 'SCM · Stok & Bahan',
  butir: [
    { label: 'Master Bahan', jalur: '/scm', fungsi: 'Nama, jenis (cair/satuan/alat), satuan, harga/modal per satuan, stok, stok minimum.' },
    { label: 'Resep per Layanan', jalur: '/scm/resep', fungsi: 'Takaran tiap bahan per layanan.' },
    { label: 'Produksi Batch', jalur: '/scm/produksi', fungsi: 'Bahan baku → formula jadi, modal per ml.' },
    { label: 'Pembelian & Supplier', jalur: '/scm/pembelian', fungsi: 'Supplier/marketplace, item, jumlah, harga, foto nota → stok bertambah.' },
    { label: 'Stock Opname', jalur: '/scm/opname', fungsi: 'Input sisa fisik, tampilkan selisih.' },
    { label: 'Kartu Stok', jalur: '/scm/kartu-stok', fungsi: 'Riwayat keluar-masuk per bahan.' },
    { label: 'Peringatan Stok', jalur: '/scm/peringatan', fungsi: 'Status otomatis + saran jumlah belanja.' },
  ],
};
export const picScm = 'PIC Tugas 4 (SCM)';
