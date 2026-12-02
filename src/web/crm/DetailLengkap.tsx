import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AksiPesanan } from './AksiPesanan';
import { DetailPesanan } from './DetailPesanan';

/** Halaman /crm/detail: kartu aksi di atas, lalu rincian pesanan. Rincian dimuat ulang setiap ada aksi. */
export function DetailLengkap() {
  const [params] = useSearchParams();
  const id = Number(params.get('id'));
  const [versi, setVersi] = useState(0);
  const valid = Number.isInteger(id) && id > 0;

  return (
    <div className="space-y-5">
      {valid && <AksiPesanan id={id} versi={versi} onBerubah={() => setVersi((v) => v + 1)} />}
      <DetailPesanan key={`${id}-${versi}`} />
    </div>
  );
}
