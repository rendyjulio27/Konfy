import type { KelompokMenu } from '../components/menu';

/**
 * Menu & halaman modul CRM: Pesanan & Pelanggan (Tugas 5). Folder ini hanya diubah oleh PIC Tugas 5.
 * Untuk mengerjakan sub-menu: buat komponen halamannya di folder ini, lalu isi `halaman`
 * pada butir menunya, mis.  halaman: <DaftarPesanan />
 * Sub-menu mengikuti CLAUDE.md bagian 8 (nama sub-menu CRM belum baku; sesuaikan bila perlu).
 */
export const menuCrm: KelompokMenu = {
  judul: 'CRM · Pesanan & Pelanggan',
  butir: [
    { label: 'Daftar Pesanan', jalur: '/crm', fungsi: 'Daftar pesanan, status sesuai tahapan, dan pengubahan status untuk simulasi alur.' },
    { label: 'Detail Pesanan', jalur: '/crm/detail', fungsi: 'Item, tingkat kotor, add-on, total bayar, diskon/voucher/referral.' },
    { label: 'Pelanggan', jalur: '/crm/pelanggan', fungsi: 'Data pelanggan dan riwayat pesanan.' },
  ],
};
export const picCrm = 'PIC Tugas 5 (CRM)';
