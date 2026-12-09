import { useState } from 'react';
import { Link } from 'react-router-dom';
import { formatRupiah } from '@shared/uang';
import { LABEL_JENIS_BAHAN, type Bahan, type StatusStok } from '@shared/tipe';
import { JudulHalaman, Kartu, KartuAngka, LencanaStok, Pilihan, Tabel, type Kolom } from '../components/Dasar';
import { formatJumlah, KotakGalat, KotakInfo, useMuat } from './umum';

type Saran = 'beli' | 'produksi' | 'tidak_perlu' | 'alat';
interface Baris {
  id: number;
  kode: string;
  nama: string;
  jenis: Bahan['jenis'];
  asal: Bahan['asal'];
  satuan: string;
  stok: number;
  stok_minimum: number;
  harga_per_satuan: number;
  status_stok: StatusStok;
  pemakaian_per_bulan: number;
  bulan_tersisa: number | null;
  saran: Saran;
  saran_jumlah: number;
  perkiraan_biaya: number;
}
interface Respon {
  acuan: { hariPengamatan: number; bulanPersediaan: number };
  ringkasan: { habis: number; hampirHabis: number; perluBeli: number; perluProduksi: number; perkiraanBelanja: number };
  data: Baris[];
}

/** /scm/peringatan : status stok otomatis + saran jumlah belanja/produksi (BRIEF-SCM 4.7, CLAUDE.md 7.2). */
export function HalamanPeringatanStok() {
  const { data, memuat, galat } = useMuat<Respon>('/scm/peringatan');
  const [filter, setFilter] = useState<'perlu' | 'semua'>('perlu');
  const tampil = (data?.data ?? []).filter((d) => filter === 'semua' || d.status_stok !== 'aman' || (d.saran !== 'tidak_perlu' && d.saran !== 'alat' && d.saran_jumlah > 0));

  const teksSaran = (d: Baris) => {
    if (d.saran === 'alat') return <span className="text-xs text-konfy-arang/60">Alat: cek kondisi fisik</span>;
    if (d.saran === 'tidak_perlu') return <span className="text-xs text-konfy-arang/60">Belum perlu</span>;
    if (d.saran === 'produksi')
      return (
        <Link to="/scm/produksi" className="font-semibold text-konfy-teal hover:underline">
          Produksi ± {formatJumlah(d.saran_jumlah, 0)} {d.satuan}
        </Link>
      );
    return (
      <Link to="/scm/pembelian" className="font-semibold text-konfy-teal hover:underline">
        Beli ± {formatJumlah(d.saran_jumlah, 0)} {d.satuan}
      </Link>
    );
  };

  const kolom: Kolom<Baris>[] = [
    {
      kunci: 'bahan',
      judul: 'Bahan',
      render: (d) => (
        <div>
          <div className="font-semibold">{d.nama}</div>
          <div className="text-xs text-konfy-arang/60">
            {LABEL_JENIS_BAHAN[d.jenis]} · {d.asal === 'produksi' ? 'produksi sendiri' : 'dibeli'}
          </div>
        </div>
      ),
    },
    { kunci: 'status', judul: 'Status', render: (d) => <LencanaStok status={d.status_stok} /> },
    { kunci: 'stok', judul: 'Stok / Minimum', rataKanan: true, render: (d) => <span className="whitespace-nowrap">{`${formatJumlah(d.stok)} / ${formatJumlah(d.stok_minimum)} ${d.satuan}`}</span> },
    { kunci: 'pakai', judul: 'Pemakaian / bulan', rataKanan: true, render: (d) => (d.jenis === 'alat' ? '–' : `${formatJumlah(d.pemakaian_per_bulan)} ${d.satuan}`) },
    { kunci: 'sisa', judul: 'Cukup untuk', rataKanan: true, render: (d) => (d.bulan_tersisa === null ? '–' : `${formatJumlah(d.bulan_tersisa, 1)} bulan`) },
    { kunci: 'saran', judul: 'Saran', render: teksSaran },
    { kunci: 'biaya', judul: 'Perkiraan Biaya', rataKanan: true, render: (d) => (d.perkiraan_biaya > 0 ? formatRupiah(d.perkiraan_biaya) : '–') },
  ];

  const r = data?.ringkasan;
  return (
    <div className="space-y-4">
      <JudulHalaman judul="Peringatan Stok" deskripsi="Status stok dihitung otomatis. Saran belanja = rata-rata pemakaian per bulan × 2 bulan − sisa stok, sesuai pola belanja Konfy (2–3 bulan sekali)." />
      <KotakGalat pesan={galat} />
      {r && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <KartuAngka label="Habis" nilai={String(r.habis)} />
          <KartuAngka label="Hampir habis" nilai={String(r.hampirHabis)} />
          <KartuAngka label="Perlu dibeli / diproduksi" nilai={`${r.perluBeli} / ${r.perluProduksi}`} />
          <KartuAngka label="Perkiraan belanja" nilai={formatRupiah(r.perkiraanBelanja)} catatan="dari tarif rata-rata saat ini" />
        </div>
      )}
      {data && (
        <KotakInfo>
          Pemakaian per bulan dihitung dari {data.acuan.hariPengamatan} hari terakhir (pesanan, garansi, dan bahan baku produksi). Bahan tanpa riwayat pemakaian yang stoknya di bawah minimum disarankan sampai 2× stok minimum.
        </KotakInfo>
      )}
      <Kartu
        judul="Daftar Bahan"
        aksi={
          <Pilihan value={filter} onChange={(e) => setFilter(e.target.value as 'perlu' | 'semua')} className="w-auto">
            <option value="perlu">Yang perlu perhatian</option>
            <option value="semua">Semua bahan aktif</option>
          </Pilihan>
        }
      >
        {memuat && !data ? <p className="py-8 text-center text-sm text-konfy-arang/60">Memuat…</p> : <Tabel kolom={kolom} data={tampil} kunciBaris={(d) => d.id} kosong="Semua stok aman." />}
      </Kartu>
    </div>
  );
}
