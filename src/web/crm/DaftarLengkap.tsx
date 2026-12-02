import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BuatPesanan } from './BuatPesanan';
import { DaftarPesanan } from './DaftarPesanan';
import { Tombol } from '../components/Dasar';

/** Halaman /crm: tombol "Buat Pesanan (simulasi)" di atas Daftar Pesanan. */
export function DaftarLengkap() {
  const [buka, setBuka] = useState(false);
  const pindah = useNavigate();

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Tombol onClick={() => setBuka(true)}>+ Buat Pesanan (simulasi)</Tombol>
      </div>
      <DaftarPesanan />
      {buka && (
        <BuatPesanan
          tutup={() => setBuka(false)}
          onBerhasil={(id) => {
            setBuka(false);
            pindah(id ? `/crm/detail?id=${id}` : '/crm');
          }}
        />
      )}
    </div>
  );
}
