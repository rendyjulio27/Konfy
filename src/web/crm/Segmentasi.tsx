import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { formatRupiah } from '@shared/uang';
import { Input, JudulHalaman, Kartu, KartuAngka, Lencana, Pilihan, Tabel, Tombol, type Kolom } from '../components/Dasar';

type Segmen = 'aktif' | 'belum_kembali' | 'belum_pernah';
interface BarisSegmentasi {
  id: number;
  nama: string;
  status_member: 'reguler' | 'member';
  poin: number;
  jumlah_pesanan: number;
  total_belanja: number;
  pesanan_terakhir: string | null;
  hari_sejak_terakhir: number | null;
  layanan_favorit: string | null;
  segmen: Segmen;
}
interface ResponSegmentasi {
  acuanHari: number;
  ringkasan: { total: number; aktif: number; belumKembali: number; belumPernah: number; member: number };
  pelanggan: BarisSegmentasi[];
  layananFavorit: { nama: string; jumlah_unit: number; jumlah_pesanan: number }[];
}

const LABEL: Record<Segmen, string> = { aktif: 'Aktif', belum_kembali: 'Belum kembali', belum_pernah: 'Belum pernah pesan' };
const WARNA: Record<Segmen, 'hijau' | 'kuning' | 'abu'> = { aktif: 'hijau', belum_kembali: 'kuning', belum_pernah: 'abu' };

export function HalamanSegmentasi() {
  const [hari, setHari] = useState('60');
  const [filter, setFilter] = useState<'semua' | Segmen>('semua');
  const [data, setData] = useState<ResponSegmentasi | null>(null);
  const [memuat, setMemuat] = useState(true);
  const [galat, setGalat] = useState<string | null>(null);

  const muat = async (h = hari) => {
    setMemuat(true);
    setGalat(null);
    try {
      setData(await api.get<ResponSegmentasi>(`/crm/segmentasi?hari=${encodeURIComponent(h)}`));
    } catch (e) {
      setGalat(e instanceof Error ? e.message : 'Gagal memuat segmentasi.');
    } finally {
      setMemuat(false);
    }
  };
  useEffect(() => {
    void muat();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const tampil = (data?.pelanggan ?? []).filter((p) => filter === 'semua' || p.segmen === filter);
  const kolom: Kolom<BarisSegmentasi>[] = [
    {
      kunci: 'nama',
      judul: 'Pelanggan',
      render: (b) => (
        <Link to={`/crm/pelanggan?id=${b.id}`} className="whitespace-nowrap font-semibold text-konfy-teal hover:underline">
          {b.nama}
        </Link>
      ),
    },
    { kunci: 'segmen', judul: 'Segmen', render: (b) => <Lencana warna={WARNA[b.segmen]}>{LABEL[b.segmen]}</Lencana> },
    { kunci: 'member', judul: 'Status', render: (b) => (b.status_member === 'member' ? 'Member' : 'Reguler') },
    { kunci: 'pesanan', judul: 'Pesanan', rataKanan: true, render: (b) => b.jumlah_pesanan },
    { kunci: 'belanja', judul: 'Total Belanja', rataKanan: true, render: (b) => formatRupiah(b.total_belanja) },
    {
      kunci: 'terakhir',
      judul: 'Pesanan Terakhir',
      render: (b) =>
        b.pesanan_terakhir ? (
          <span className="whitespace-nowrap text-xs">
            {b.pesanan_terakhir.slice(0, 10)} ({b.hari_sejak_terakhir} hari lalu)
          </span>
        ) : (
          '–'
        ),
    },
    { kunci: 'favorit', judul: 'Layanan Favorit', render: (b) => b.layanan_favorit ?? '–' },
  ];

  return (
    <div className="space-y-5">
      <JudulHalaman
        judul="Segmentasi Pelanggan"
        deskripsi="Mengelompokkan pelanggan berdasarkan kapan terakhir memesan, untuk menentukan siapa yang perlu diajak kembali. Klaim garansi dan pesanan batal tidak dihitung."
      />

      {galat && <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{galat}</div>}

      {data && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <KartuAngka label="Aktif" nilai={String(data.ringkasan.aktif)} catatan={`Memesan dalam ${data.acuanHari} hari terakhir`} />
          <KartuAngka label="Belum Kembali" nilai={String(data.ringkasan.belumKembali)} catatan={`Terakhir memesan lebih dari ${data.acuanHari} hari lalu`} />
          <KartuAngka label="Belum Pernah Pesan" nilai={String(data.ringkasan.belumPernah)} />
          <KartuAngka label="Member" nilai={`${data.ringkasan.member} / ${data.ringkasan.total}`} catatan="Dari seluruh pelanggan" />
        </div>
      )}

      <Kartu>
        <form
          className="grid grid-cols-1 gap-3 sm:grid-cols-3"
          onSubmit={(e) => {
            e.preventDefault();
            void muat();
          }}
        >
          <div>
            <label className="mb-1 block text-xs font-medium">Batas "belum kembali" (hari)</label>
            <Input type="number" min={1} max={365} value={hari} onChange={(e) => setHari(e.target.value)} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Segmen</label>
            <Pilihan value={filter} onChange={(e) => setFilter(e.target.value as 'semua' | Segmen)}>
              <option value="semua">Semua</option>
              <option value="aktif">Aktif</option>
              <option value="belum_kembali">Belum kembali</option>
              <option value="belum_pernah">Belum pernah pesan</option>
            </Pilihan>
          </div>
          <div className="flex items-end">
            <Tombol type="submit" className="w-full">
              Terapkan
            </Tombol>
          </div>
        </form>
      </Kartu>

      {data && data.layananFavorit.length > 0 && (
        <Kartu judul="Layanan Paling Diminati">
          <ol className="space-y-1 text-sm">
            {data.layananFavorit.map((l, i) => (
              <li key={l.nama} className="flex justify-between gap-3 border-b border-konfy-gading py-1 last:border-b-0">
                <span>
                  {i + 1}. {l.nama}
                </span>
                <span className="text-konfy-arang/70">
                  {l.jumlah_unit} unit · {l.jumlah_pesanan} pesanan
                </span>
              </li>
            ))}
          </ol>
        </Kartu>
      )}

      <Kartu judul="Daftar Pelanggan" aksi={data && <span className="text-xs text-konfy-arang/70">{tampil.length} pelanggan</span>}>
        {memuat ? <p className="py-8 text-center text-sm text-konfy-arang/60">Memuat segmentasi…</p> : <Tabel kolom={kolom} data={tampil} kunciBaris={(b) => b.id} kosong="Tidak ada pelanggan pada segmen ini." />}
      </Kartu>
    </div>
  );
}
