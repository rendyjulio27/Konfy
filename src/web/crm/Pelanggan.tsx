import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api';
import { formatRupiah } from '@shared/uang';
import { LABEL_JENIS_PESANAN, type JenisPesanan, type Pelanggan as TipePelanggan, type StatusPembayaran, type StatusPesanan } from '@shared/tipe';
import { Input, JudulHalaman, Kartu, KartuAngka, Lencana, LencanaPembayaran, LencanaStatusPesanan, Tabel, Tombol, type Kolom } from '../components/Dasar';

interface BarisPelanggan extends TipePelanggan {
  jumlah_pesanan: number;
  total_belanja: number;
  pesanan_terakhir: string | null;
}
interface RiwayatPesanan {
  id: number;
  kode_pesanan: string;
  jenis: JenisPesanan;
  tanggal_pesan: string;
  status: StatusPesanan;
  status_pembayaran: StatusPembayaran;
  total_bayar: number;
  poin_didapat: number;
  jumlah_pasang: number;
  layanan: string | null;
}
interface DetailPelanggan {
  pelanggan: TipePelanggan;
  ringkasan: { jumlahPesanan: number; totalBelanja: number; pesananTerakhir: string | null; jumlahKlaimGaransi: number; jumlahBatal: number };
  riwayat: RiwayatPesanan[];
}

const LencanaMember = ({ status }: { status: 'reguler' | 'member' }) => <Lencana warna={status === 'member' ? 'teal' : 'abu'}>{status === 'member' ? 'Member' : 'Reguler'}</Lencana>;

/** /crm/pelanggan : daftar pelanggan. Dengan ?id=N : profil + riwayat pesanan pelanggan itu. */
export function HalamanPelanggan() {
  const [params] = useSearchParams();
  const id = Number(params.get('id'));
  return Number.isInteger(id) && id > 0 ? <ProfilPelanggan id={id} /> : <DaftarPelanggan />;
}

function DaftarPelanggan() {
  const [q, setQ] = useState('');
  const [data, setData] = useState<{ data: BarisPelanggan[]; total: number } | null>(null);
  const [memuat, setMemuat] = useState(true);
  const [galat, setGalat] = useState<string | null>(null);

  const muat = async (kata = q) => {
    setMemuat(true);
    setGalat(null);
    try {
      const p = new URLSearchParams();
      if (kata.trim()) p.set('q', kata.trim());
      setData(await api.get<{ data: BarisPelanggan[]; total: number }>(`/crm/pelanggan?${p.toString()}`));
    } catch (e) {
      setGalat(e instanceof Error ? e.message : 'Gagal memuat pelanggan.');
    } finally {
      setMemuat(false);
    }
  };
  useEffect(() => {
    void muat();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const kolom: Kolom<BarisPelanggan>[] = [
    {
      kunci: 'nama',
      judul: 'Pelanggan',
      render: (b) => (
        <div className="whitespace-nowrap">
          <Link to={`/crm/pelanggan?id=${b.id}`} className="font-semibold text-konfy-teal hover:underline">
            {b.nama}
          </Link>
          <p className="text-xs text-konfy-arang/60">{b.no_hp ?? '–'}</p>
        </div>
      ),
    },
    { kunci: 'member', judul: 'Status', render: (b) => <LencanaMember status={b.status_member} /> },
    { kunci: 'poin', judul: 'Poin', rataKanan: true, render: (b) => b.poin },
    { kunci: 'pesanan', judul: 'Pesanan', rataKanan: true, render: (b) => b.jumlah_pesanan },
    { kunci: 'belanja', judul: 'Total Belanja', rataKanan: true, render: (b) => formatRupiah(b.total_belanja) },
    { kunci: 'terakhir', judul: 'Pesanan Terakhir', render: (b) => <span className="whitespace-nowrap text-xs">{b.pesanan_terakhir ? b.pesanan_terakhir.slice(0, 10) : '–'}</span> },
  ];

  return (
    <div className="space-y-5">
      <JudulHalaman judul="Pelanggan" deskripsi="Data pelanggan, poin, dan ringkasan belanja. Total belanja menghitung pesanan biasa yang tidak dibatalkan (klaim garansi tidak dihitung)." />
      <Kartu>
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            void muat();
          }}
        >
          <div className="min-w-[220px] flex-1">
            <label className="mb-1 block text-xs font-medium">Cari</label>
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nama atau nomor HP" />
          </div>
          <Tombol type="submit">Cari</Tombol>
        </form>
      </Kartu>
      <Kartu judul="Daftar Pelanggan" aksi={data && <span className="text-xs text-konfy-arang/70">{data.total} pelanggan</span>}>
        {galat && <div className="mb-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{galat}</div>}
        {memuat ? <p className="py-8 text-center text-sm text-konfy-arang/60">Memuat pelanggan…</p> : <Tabel kolom={kolom} data={data?.data ?? []} kunciBaris={(b) => b.id} kosong="Tidak ada pelanggan yang cocok." />}
      </Kartu>
    </div>
  );
}

function ProfilPelanggan({ id }: { id: number }) {
  const [data, setData] = useState<DetailPelanggan | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [memuat, setMemuat] = useState(true);

  useEffect(() => {
    setMemuat(true);
    setGalat(null);
    api
      .get<DetailPelanggan>(`/crm/pelanggan/${id}`)
      .then(setData)
      .catch((e) => setGalat(e instanceof Error ? e.message : 'Gagal memuat pelanggan.'))
      .finally(() => setMemuat(false));
  }, [id]);

  const kembali = (
    <Link to="/crm/pelanggan" className="text-sm font-semibold text-konfy-teal hover:underline">
      ← Kembali ke Daftar Pelanggan
    </Link>
  );
  if (memuat) return <p className="py-8 text-center text-sm text-konfy-arang/60">Memuat pelanggan…</p>;
  if (galat || !data)
    return (
      <div className="space-y-4">
        {kembali}
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{galat ?? 'Data tidak tersedia.'}</div>
      </div>
    );

  const { pelanggan: p, ringkasan: r, riwayat } = data;
  const kolom: Kolom<RiwayatPesanan>[] = [
    {
      kunci: 'kode',
      judul: 'Kode Pesanan',
      render: (b) => (
        <div className="whitespace-nowrap">
          <Link to={`/crm/detail?id=${b.id}`} className="font-semibold text-konfy-teal hover:underline">
            {b.kode_pesanan}
          </Link>
          {b.jenis === 'cuci_ulang' && <p className="text-xs text-amber-700">{LABEL_JENIS_PESANAN.cuci_ulang}</p>}
        </div>
      ),
    },
    { kunci: 'tanggal', judul: 'Tanggal', render: (b) => <span className="whitespace-nowrap text-xs">{b.tanggal_pesan.slice(0, 10)}</span> },
    { kunci: 'layanan', judul: 'Layanan', render: (b) => b.layanan ?? '–' },
    { kunci: 'total', judul: 'Total Bayar', rataKanan: true, render: (b) => formatRupiah(b.total_bayar) },
    { kunci: 'poin', judul: 'Poin', rataKanan: true, render: (b) => b.poin_didapat },
    { kunci: 'bayar', judul: 'Pembayaran', render: (b) => <LencanaPembayaran status={b.status_pembayaran} /> },
    { kunci: 'status', judul: 'Status', render: (b) => <LencanaStatusPesanan status={b.status} /> },
  ];

  return (
    <div className="space-y-5">
      {kembali}
      <JudulHalaman judul={p.nama} deskripsi={`Pelanggan sejak ${p.dibuat_pada.slice(0, 10)}`} aksi={<LencanaMember status={p.status_member} />} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KartuAngka label="Poin" nilai={String(p.poin)} />
        <KartuAngka label="Pesanan" nilai={String(r.jumlahPesanan)} catatan={`${r.jumlahKlaimGaransi} klaim garansi · ${r.jumlahBatal} dibatalkan`} />
        <KartuAngka label="Total Belanja" nilai={formatRupiah(r.totalBelanja)} />
        <KartuAngka label="Pesanan Terakhir" nilai={r.pesananTerakhir ? r.pesananTerakhir.slice(0, 10) : '–'} />
      </div>

      <Kartu judul="Kontak">
        <dl className="grid gap-2 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-xs text-konfy-arang/60">No. HP</dt>
            <dd>{p.no_hp ?? '–'}</dd>
          </div>
          <div>
            <dt className="text-xs text-konfy-arang/60">Email</dt>
            <dd>{p.email ?? '–'}</dd>
          </div>
          <div>
            <dt className="text-xs text-konfy-arang/60">Alamat</dt>
            <dd>{p.alamat ?? '–'}</dd>
          </div>
        </dl>
      </Kartu>

      <Kartu judul="Riwayat Pesanan">
        <Tabel kolom={kolom} data={riwayat} kunciBaris={(b) => b.id} kosong="Pelanggan ini belum punya pesanan." />
      </Kartu>
    </div>
  );
}
