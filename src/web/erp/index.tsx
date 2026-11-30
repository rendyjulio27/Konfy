import type { KelompokMenu } from '../components/menu';
import { HalamanPendapatan } from './Pendapatan';
import { HalamanHpp } from './Hpp';
import { HalamanBiaya } from './Biaya';
import { HalamanArusKas } from './ArusKas';
import { HalamanRingkasan } from './Ringkasan';
import { HalamanLabaRugi } from './LabaRugi';
import { HalamanMargin } from './Margin';

/**
 * Menu & halaman modul ERP: Keuangan (Tugas 3). Folder ini hanya diubah oleh PIC Tugas 3.
 * Untuk mengerjakan sub-menu: buat komponen halamannya di folder ini, lalu isi `halaman`
 * pada butir menunya, mis.  halaman: <RingkasanKeuangan />
 * Sub-menu mengikuti CLAUDE.md bagian 8.
 */
export const menuErp: KelompokMenu = {
  judul: 'ERP · Keuangan',
  butir: [
    {
      label: 'Ringkasan Keuangan',
      jalur: '/erp',
      fungsi: 'Pendapatan, HPP, biaya, laba bersih & margin; filter hari/bulan/kuartal.',
      halaman: <HalamanRingkasan />,
    },
    {
      label: 'Pendapatan',
      jalur: '/erp/pendapatan',
      fungsi: 'Pemasukan per pesanan, otomatis dari CRM.',
      halaman: <HalamanPendapatan />,
    },
    { label: 'HPP per Pesanan', jalur: '/erp/hpp', fungsi: 'Rincian bahan terpakai × harga → HPP & laba kotor tiap pesanan.', halaman: <HalamanHpp /> },
    { label: 'Biaya Operasional', jalur: '/erp/biaya', fungsi: 'Otomatis: komisi staff & dropper. Manual: alat, iklan, lain-lain + foto nota.', halaman: <HalamanBiaya /> },
    { label: 'Arus Kas', jalur: '/erp/arus-kas', fungsi: 'Uang masuk vs keluar (termasuk pembelian bahan).', halaman: <HalamanArusKas /> },
    {
      label: 'Laporan Laba-Rugi',
      jalur: '/erp/laba-rugi',
      fungsi: 'Per periode, bisa diunduh (Excel/CSV).',
      halaman: <HalamanLabaRugi />,
    },
    { label: 'Margin per Layanan', jalur: '/erp/margin', fungsi: 'Harga, HPP rata-rata, margin %; peringatan & simulasi harga.', halaman: <HalamanMargin /> },
  ],
};
export const picErp = 'Rendy (ERP)';
