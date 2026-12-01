import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { formatRupiah } from '@shared/uang';
import {
  JENIS_PESANAN,
  LABEL_JENIS_PESANAN,
  LABEL_STATUS_PEMBAYARAN,
  LABEL_STATUS_PESANAN,
  STATUS_PEMBAYARAN,
  STATUS_PESANAN,
  type JenisPesanan,
  type StatusPembayaran,
  type StatusPesanan,
} from '@shared/tipe';
import { Input, JudulHalaman, Kartu, Lencana, LencanaPembayaran, LencanaStatusPesanan, Pilihan, Tabel, Tombol, type Kolom } from '../components/Dasar';

interface BarisPesanan {
  id: number;
  kode_pesanan: string;
  jenis: JenisPesanan;
  tanggal_pesan: string;
  status: StatusPesanan;
  status_pembayaran: StatusPembayaran;
  total_bayar: number;
  pelanggan_id: number;
  nama_pelanggan: string;
  jumlah_pasang: number;
}

interface ResponDaftarPesanan {
  data: BarisPesanan[];
  total: number;
  perStatus: Record<StatusPesanan, number>;
}

export function DaftarPesanan() {
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [bayar, setBayar] = useState('');
  const [jenis, setJenis] = useState('');
  const [memuat, setMemuat] = useState(true);
  const [galat, setGalat] = useState<string | null>(null);
  const [hasil, setHasil] = useState<ResponDaftarPesanan | null>(null);

  const muat = async (f = { q, status, bayar, jenis }) => {
    setMemuat(true);
    setGalat(null);
    try {
      const p = new URLSearchParams();
      if (f.q.trim()) p.set('q', f.q.trim());
      if (f.status) p.set('status', f.status);
      if (f.bayar) p.set('bayar', f.bayar);
      if (f.jenis) p.set('jenis', f.jenis);
      setHasil(await api.get<ResponDaftarPesanan>(`/crm/pesanan?${p.toString()}`));
    } catch (e) {
      setGalat(e instanceof Error ? e.message : 'Gagal memuat daftar pesanan.');
    } finally {
      setMemuat(false);
    }
  };

  useEffect(() => {
    void muat();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pilihStatus = (s: string) => {
    setStatus(s);
    void muat({ q, status: s, bayar, jenis });
  };

  const kolom: Kolom<BarisPesanan>[] = [
    {
      kunci: 'kode',
      judul: 'Kode Pesanan',
      render: (b) => (
        <div className="whitespace-nowrap">
          <Link to={`/crm/detail?id=${b.id}`} className="font-semibold text-konfy-teal hover:underline">
            {b.kode_pesanan}
          </Link>
          {b.jenis === 'cuci_ulang' && (
            <span className="ml-2">
              <Lencana warna="kuning">Cuci Ulang</Lencana>
            </span>
          )}
        </div>
      ),
    },
    { kunci: 'tanggal', judul: 'Tanggal', render: (b) => <span className="whitespace-nowrap text-xs">{b.tanggal_pesan.slice(0, 10)}</span> },
    { kunci: 'pelanggan', judul: 'Pelanggan', render: (b) => <span className="whitespace-nowrap">{b.nama_pelanggan}</span> },
    { kunci: 'pasang', judul: 'Pasang', rataKanan: true, render: (b) => b.jumlah_pasang },
    { kunci: 'total', judul: 'Total Bayar', rataKanan: true, render: (b) => formatRupiah(b.total_bayar) },
    { kunci: 'bayar', judul: 'Pembayaran', render: (b) => <LencanaPembayaran status={b.status_pembayaran} /> },
    { kunci: 'status', judul: 'Status', render: (b) => <LencanaStatusPesanan status={b.status} /> },
    {
      kunci: 'aksi',
      judul: '',
      render: (b) => (
        <Link to={`/crm/detail?id=${b.id}`} className="whitespace-nowrap text-xs font-semibold text-konfy-teal hover:underline">
          Lihat detail
        </Link>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <JudulHalaman
        judul="Daftar Pesanan"
        deskripsi="Semua pesanan beserta tahapannya: Pesanan Masuk → Tugaskan Kurir → Inspeksi Sepatu → Tugaskan Technician → Packing → Selesai / Dibatalkan."
      />

      {/* Ringkasan per tahap: klik untuk menyaring */}
      <div className="flex flex-wrap gap-2">
        <Tombol varian={status === '' ? 'utama' : 'sekunder'} className="min-h-[32px] px-3 py-1.5 text-xs" onClick={() => pilihStatus('')}>
          Semua{hasil && status === '' ? ` (${hasil.total})` : ''}
        </Tombol>
        {STATUS_PESANAN.map((s) => (
          <Tombol key={s} varian={status === s ? 'utama' : 'sekunder'} className="min-h-[32px] px-3 py-1.5 text-xs" onClick={() => pilihStatus(s)}>
            {LABEL_STATUS_PESANAN[s]}
            {hasil ? ` (${hasil.perStatus[s]})` : ''}
          </Tombol>
        ))}
      </div>

      <Kartu>
        <form
          className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
          onSubmit={(e) => {
            e.preventDefault();
            void muat();
          }}
        >
          <div className="sm:col-span-2 lg:col-span-1">
            <label className="mb-1 block text-xs font-medium">Cari</label>
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Kode pesanan atau nama pelanggan" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Pembayaran</label>
            <Pilihan value={bayar} onChange={(e) => setBayar(e.target.value)}>
              <option value="">Semua</option>
              {STATUS_PEMBAYARAN.map((s) => (
                <option key={s} value={s}>
                  {LABEL_STATUS_PEMBAYARAN[s]}
                </option>
              ))}
            </Pilihan>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Jenis pesanan</label>
            <Pilihan value={jenis} onChange={(e) => setJenis(e.target.value)}>
              <option value="">Semua</option>
              {JENIS_PESANAN.map((j) => (
                <option key={j} value={j}>
                  {LABEL_JENIS_PESANAN[j]}
                </option>
              ))}
            </Pilihan>
          </div>
          <div className="flex items-end">
            <Tombol type="submit" className="w-full">
              Terapkan
            </Tombol>
          </div>
        </form>
      </Kartu>

      <Kartu judul="Pesanan" aksi={hasil && <span className="text-xs text-konfy-arang/70">{hasil.total} pesanan</span>}>
        {galat && <div className="mb-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{galat}</div>}
        {memuat ? (
          <p className="py-8 text-center text-sm text-konfy-arang/60">Memuat pesanan…</p>
        ) : (
          <Tabel kolom={kolom} data={hasil?.data ?? []} kunciBaris={(b) => b.id} kosong="Tidak ada pesanan yang cocok dengan filter." />
        )}
      </Kartu>
    </div>
  );
}
