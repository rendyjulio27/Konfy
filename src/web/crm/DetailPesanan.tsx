import { useEffect, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api';
import { formatRupiah } from '@shared/uang';
import { LABEL_JENIS_PESANAN, LABEL_STATUS_PESANAN, LABEL_TINGKAT_KOTOR, type Pelanggan, type Pesanan, type StatusPesanan } from '@shared/tipe';
import { JudulHalaman, Kartu, KeadaanKosong, Lencana, LencanaPembayaran, LencanaStatusPesanan, Tabel, type Kolom } from '../components/Dasar';

interface ItemDetail {
  id: number;
  nama_layanan: string;
  kategori_barang: string;
  jumlah: number;
  jumlah_pasang: number;
  tingkat_kotor: 'mild' | 'regular' | 'hard';
  harga_satuan: number;
  add_on: string | null;
  harga_add_on: number;
  subtotal: number;
  catatan: string | null;
}
interface RujukanPromo {
  kode: string;
  nama: string;
}
interface ResponDetailPesanan {
  pesanan: Pesanan;
  pelanggan: Pelanggan;
  item: ItemDetail[];
  promo: RujukanPromo | null;
  voucher: RujukanPromo | null;
  referral: RujukanPromo | null;
  pesananAsal: { id: number; kode_pesanan: string } | null;
  klaimCuciUlang: { id: number; kode_pesanan: string; status: string }[];
}

function Baris({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-konfy-gading py-2 text-sm last:border-b-0">
      <span className="text-konfy-arang/70">{label}</span>
      <span className="text-right font-medium">{children}</span>
    </div>
  );
}

export function DetailPesanan() {
  const [params] = useSearchParams();
  const id = Number(params.get('id'));
  const [data, setData] = useState<ResponDetailPesanan | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [memuat, setMemuat] = useState(true);

  useEffect(() => {
    if (!Number.isInteger(id) || id <= 0) {
      setMemuat(false);
      return;
    }
    setMemuat(true);
    setGalat(null);
    api
      .get<ResponDetailPesanan>(`/crm/pesanan/${id}`)
      .then(setData)
      .catch((e) => setGalat(e instanceof Error ? e.message : 'Gagal memuat detail pesanan.'))
      .finally(() => setMemuat(false));
  }, [id]);

  const tautanKembali = (
    <Link to="/crm" className="text-sm font-semibold text-konfy-teal hover:underline">
      ← Kembali ke Daftar Pesanan
    </Link>
  );

  if (!Number.isInteger(id) || id <= 0) {
    return (
      <div className="space-y-4">
        <JudulHalaman judul="Detail Pesanan" />
        <KeadaanKosong pesan="Pilih pesanan dari Daftar Pesanan untuk melihat detailnya." />
        {tautanKembali}
      </div>
    );
  }
  if (memuat) return <p className="py-8 text-center text-sm text-konfy-arang/60">Memuat detail pesanan…</p>;
  if (galat || !data)
    return (
      <div className="space-y-4">
        <JudulHalaman judul="Detail Pesanan" />
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{galat ?? 'Data tidak tersedia.'}</div>
        {tautanKembali}
      </div>
    );

  const { pesanan: p, pelanggan, item, promo, voucher, referral, pesananAsal, klaimCuciUlang } = data;
  const totalDiskon = p.diskon_promo + p.diskon_voucher + p.diskon_referral;

  const kolomItem: Kolom<ItemDetail>[] = [
    {
      kunci: 'layanan',
      judul: 'Layanan',
      render: (i) => (
        <div>
          <p className="font-medium">{i.nama_layanan}</p>
          <p className="text-xs text-konfy-arang/60">{i.kategori_barang}</p>
        </div>
      ),
    },
    { kunci: 'pasang', judul: 'Pasang', rataKanan: true, render: (i) => i.jumlah_pasang },
    { kunci: 'kotor', judul: 'Tingkat Kotor', render: (i) => LABEL_TINGKAT_KOTOR[i.tingkat_kotor] },
    { kunci: 'harga', judul: 'Harga Satuan', rataKanan: true, render: (i) => formatRupiah(i.harga_satuan) },
    {
      kunci: 'addon',
      judul: 'Add-on',
      render: (i) => (i.add_on ? `${i.add_on} (${formatRupiah(i.harga_add_on)})` : <span className="text-konfy-arang/40">–</span>),
    },
    { kunci: 'subtotal', judul: 'Subtotal', rataKanan: true, render: (i) => <span className="font-semibold">{formatRupiah(i.subtotal)}</span> },
  ];

  const rujukan = (r: RujukanPromo | null, nominal: number) => (r ? `${r.nama} (${r.kode}) −${formatRupiah(nominal)}` : nominal > 0 ? `−${formatRupiah(nominal)}` : '–');

  return (
    <div className="space-y-5">
      {tautanKembali}
      <JudulHalaman
        judul={p.kode_pesanan}
        deskripsi={`Dipesan ${p.tanggal_pesan.slice(0, 10)} oleh ${pelanggan.nama}`}
        aksi={
          <div className="flex flex-wrap items-center gap-2">
            {p.jenis === 'cuci_ulang' && <Lencana warna="kuning">{LABEL_JENIS_PESANAN.cuci_ulang}</Lencana>}
            <LencanaPembayaran status={p.status_pembayaran} />
            <LencanaStatusPesanan status={p.status} />
          </div>
        }
      />

      {pesananAsal && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          Klaim garansi atas pesanan{' '}
          <Link to={`/crm/detail?id=${pesananAsal.id}`} className="font-semibold underline">
            {pesananAsal.kode_pesanan}
          </Link>
          . Tidak ada pendapatan baru; bahan tetap dipotong saat Packing.
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        <Kartu judul="Pelanggan">
          <Baris label="Nama">
            <Link to={`/crm/pelanggan?id=${pelanggan.id}`} className="text-konfy-teal hover:underline">
              {pelanggan.nama}
            </Link>
          </Baris>
          <Baris label="No. HP">{pelanggan.no_hp ?? '–'}</Baris>
          <Baris label="Email">{pelanggan.email ?? '–'}</Baris>
          <Baris label="Alamat">{pelanggan.alamat ?? '–'}</Baris>
          <Baris label="Member">{pelanggan.status_member === 'member' ? 'Member' : 'Reguler'}</Baris>
          <Baris label="Poin">{pelanggan.poin}</Baris>
        </Kartu>

        <Kartu judul="Proses & Pembayaran">
          <Baris label="Status">{LABEL_STATUS_PESANAN[p.status as StatusPesanan]}</Baris>
          <Baris label="Serah terima">{p.serah_terima === 'pickup' ? 'Pickup' : p.serah_terima === 'drop_point' ? `Drop point${p.drop_point ? ` · ${p.drop_point}` : ''}` : '–'}</Baris>
          <Baris label="Kurir">{p.kurir ?? '–'}</Baris>
          <Baris label="Teknisi">{p.teknisi ?? '–'}</Baris>
          <Baris label="Metode bayar">{p.metode_pembayaran ?? '–'}</Baris>
          <Baris label="Tanggal bayar">{p.tanggal_bayar ? p.tanggal_bayar.slice(0, 10) : '–'}</Baris>
          <Baris label="Packing">{p.tanggal_packing ? p.tanggal_packing.slice(0, 10) : '–'}</Baris>
          <Baris label="Selesai">{p.tanggal_selesai ? p.tanggal_selesai.slice(0, 10) : '–'}</Baris>
          {p.tanggal_batal && <Baris label="Dibatalkan">{p.tanggal_batal.slice(0, 10)}</Baris>}
        </Kartu>
      </div>

      <Kartu judul="Item Pesanan">
        <Tabel kolom={kolomItem} data={item} kunciBaris={(i) => i.id} kosong="Pesanan ini belum punya item." />
        {item.some((i) => i.catatan) && (
          <ul className="mt-3 list-disc space-y-1 pl-5 text-xs text-konfy-arang/80">
            {item.filter((i) => i.catatan).map((i) => (
              <li key={i.id}>
                {i.nama_layanan}: {i.catatan}
              </li>
            ))}
          </ul>
        )}
      </Kartu>

      <div className="grid gap-5 lg:grid-cols-2">
        <Kartu judul="Rincian Tagihan">
          <Baris label="Subtotal">{formatRupiah(p.subtotal)}</Baris>
          <Baris label="Diskon promo">{rujukan(promo, p.diskon_promo)}</Baris>
          <Baris label="Diskon voucher">{rujukan(voucher, p.diskon_voucher)}</Baris>
          <Baris label="Diskon referral">{rujukan(referral, p.diskon_referral)}</Baris>
          {totalDiskon > 0 && <Baris label="Total diskon">−{formatRupiah(totalDiskon)}</Baris>}
          <Baris label="Biaya layanan">{formatRupiah(p.biaya_layanan)}</Baris>
          <Baris label="Ongkir">{p.ongkir > 0 ? formatRupiah(p.ongkir) : 'Gratis'}</Baris>
          <Baris label="Total bayar">
            <span className="text-base font-bold text-konfy-teal">{formatRupiah(p.total_bayar)}</span>
          </Baris>
          <Baris label="Poin didapat">{p.poin_didapat}</Baris>
        </Kartu>

        <Kartu judul="Garansi & Catatan">
          <Baris label="Stok terpotong">{p.stok_terpotong_pada ? p.stok_terpotong_pada.slice(0, 10) : 'Belum'}</Baris>
          <Baris label="Klaim cuci ulang">
            {klaimCuciUlang.length === 0 ? (
              'Belum ada'
            ) : (
              <span className="space-x-2">
                {klaimCuciUlang.map((k) => (
                  <Link key={k.id} to={`/crm/detail?id=${k.id}`} className="text-konfy-teal hover:underline">
                    {k.kode_pesanan}
                  </Link>
                ))}
              </span>
            )}
          </Baris>
          <Baris label="Catatan">{p.catatan ?? '–'}</Baris>
        </Kartu>
      </div>
    </div>
  );
}
