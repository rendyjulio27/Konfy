import type { KelompokMenu } from '../components/menu';
import { DaftarLengkap } from './DaftarLengkap';
import { DetailLengkap } from './DetailLengkap';
import { HalamanGaransi } from './Garansi';
import { HalamanPelanggan } from './Pelanggan';
import { HalamanSegmentasi } from './Segmentasi';

/**
 * Menu & halaman modul CRM: Pesanan & Pelanggan (Tugas 5). Folder ini hanya diubah oleh PIC Tugas 5.
 * Sub-menu disepakati kelompok (5 butir). Butir tanpa `halaman` memakai halaman kerangka sampai dikerjakan.
 */
export const menuCrm: KelompokMenu = {
  judul: 'CRM · Pesanan & Pelanggan',
  butir: [
    {
      label: 'Daftar Pesanan',
      jalur: '/crm',
      fungsi: 'Daftar pesanan, status sesuai tahapan, dan pengubahan status untuk simulasi alur.',
      halaman: <DaftarLengkap />,
    },
    {
      label: 'Detail Pesanan',
      jalur: '/crm/detail',
      fungsi: 'Item, tingkat kotor, add-on, total bayar, diskon/voucher/referral.',
      halaman: <DetailLengkap />,
    },
    { label: 'Pelanggan', jalur: '/crm/pelanggan', fungsi: 'Data pelanggan dan riwayat pesanan.', halaman: <HalamanPelanggan /> },
    { label: 'Ulasan & Garansi', jalur: '/crm/garansi', fungsi: 'Klaim cuci ulang (jatah 1x per pesanan) dan ulasan pelanggan.', halaman: <HalamanGaransi /> },
    { label: 'Segmentasi Pelanggan', jalur: '/crm/segmentasi', fungsi: 'Pelanggan aktif, belum kembali >60 hari, dan layanan favorit.', halaman: <HalamanSegmentasi /> },
  ],
};
export const picCrm = 'PIC Tugas 5 (CRM)';
