import type { KelompokMenu } from '../components/menu';
import { DaftarLengkap } from './DaftarLengkap';
import { DetailLengkap } from './DetailLengkap';
import { HalamanGaransi } from './Garansi';
import { HalamanPelanggan } from './Pelanggan';
import { HalamanPromoReferral } from './PromoReferral';
import { HalamanSegmentasi } from './Segmentasi';

/**
 * Menu & halaman modul CRM: Pesanan & Pelanggan (Tugas 5). Folder ini hanya diubah oleh PIC Tugas 5.
 * Sub-menu mengikuti rancangan modul CRM (board FigJam bagian 7). Drop Point & Mitra Dropper di luar cakupan (CLAUDE.md bagian 13).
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
    {
      label: 'Promo, Voucher & Referral',
      jalur: '/crm/promo',
      fungsi: 'Pemakaian kode promo, voucher member & referral staf, serta total diskon yang mengurangi pendapatan.',
      halaman: <HalamanPromoReferral />,
    },
    { label: 'Segmentasi Pelanggan', jalur: '/crm/segmentasi', fungsi: 'Pelanggan aktif, belum kembali >60 hari, dan layanan favorit.', halaman: <HalamanSegmentasi /> },
  ],
};
export const picCrm = 'PIC Tugas 5 (CRM)';
