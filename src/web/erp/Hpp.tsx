import { useEffect, useState, useTransition } from 'react';
import { api } from '../api';
import { formatRupiah } from '@shared/uang';
import {
  JudulHalaman,
  Kartu,
  KartuAngka,
  Tabel,
  Input,
  Pilihan,
  Tombol,
  Lencana,
  Modal,
  LencanaStatusPesanan,
  type Kolom,
} from '../components/Dasar';
import type { StatusPesanan, StatusPembayaran, JenisBahan, StatusData } from '@shared/tipe';

interface BahanHpp {
  bahan_id: number;
  kode: string;
  nama: string;
  satuan: string;
  jenis_bahan: JenisBahan;
  jumlah: number;
  harga_per_satuan: number;
  nilai: number;
  jenis: 'hpp' | 'garansi';
  status_data: StatusData;
}

interface BarisHpp {
  pesanan_id: number;
  kode_pesanan: string;
  jenis_pesanan: 'baru' | 'cuci_ulang';
  pesanan_asal_id: number | null;
  kode_pesanan_asal: string | null;
  status: StatusPesanan;
  status_pembayaran: StatusPembayaran;
  tanggal: string;
  nama_pelanggan: string;
  pendapatan_bersih: number | null;
  status_pendapatan: 'tercatat' | 'dibatalkan' | null;
  hpp: number;
  jumlah_baris_hpp: number;
  garansi: number;
  jumlah_baris_garansi: number;
  sudah_dihitung: boolean;
  laba_kotor: number | null;
  margin_persen: number | null;
  ada_harga_contoh: boolean;
  rincian: BahanHpp[];
}

interface ResponHpp {
  kpi: {
    totalHpp: number;
    totalPendapatan: number;
    labaKotor: number;
    totalGaransi: number;
    jumlahDihitung: number;
    jumlahBelumDihitung: number;
    jumlahGaransi: number;
    jumlahBatal: number;
    hppBatal: number;
  };
  data: BarisHpp[];
  total: number;
}

function formatTgl(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatAngka(nilai: number): string {
  return nilai.toLocaleString('id-ID', { maximumFractionDigits: 2 });
}

/** Tarif per satuan boleh pecahan (mis. Rp17,5/ml); jangan dibulatkan seperti total. */
function formatTarif(nilai: number): string {
  if (Number.isInteger(nilai)) return formatRupiah(nilai);
  return `Rp${nilai.toLocaleString('id-ID', { maximumFractionDigits: 2 })}`;
}

export function HalamanHpp() {
  const [dari, setDari] = useState('');
  const [sampai, setSampai] = useState('');
  const [status, setStatus] = useState<'semua' | 'dihitung' | 'belum' | 'garansi' | 'batal'>('semua');
  const [presetAktif, setPresetAktif] = useState<string>('semua');

  const [memuat, setMemuat] = useState(true);
  const [galat, setGalat] = useState<string | null>(null);
  const [dataApi, setDataApi] = useState<ResponHpp | null>(null);
  const [rincianTerbuka, setRincianTerbuka] = useState<BarisHpp | null>(null);
  const [, startTransition] = useTransition();

  const muatData = async (filterDari = dari, filterSampai = sampai, filterStatus = status) => {
    setMemuat(true);
    setGalat(null);
    try {
      const q = new URLSearchParams();
      if (filterDari) q.set('dari', filterDari);
      if (filterSampai) q.set('sampai', filterSampai);
      if (filterStatus) q.set('status', filterStatus);
      q.set('limit', '200');

      const res = await api.get<ResponHpp>(`/erp/hpp?${q.toString()}`);
      setDataApi(res);
    } catch (err: any) {
      setGalat(err.message || 'Gagal memuat data HPP.');
    } finally {
      setMemuat(false);
    }
  };

  useEffect(() => {
    muatData('', '', 'semua');
  }, []);

  const terapkanPreset = (nama: string) => {
    setPresetAktif(nama);
    const now = new Date();
    let d = '';
    let s = '';

    if (nama === 'bulan_ini') {
      d = formatTgl(new Date(now.getFullYear(), now.getMonth(), 1));
      s = formatTgl(new Date(now.getFullYear(), now.getMonth() + 1, 0));
    } else if (nama === 'bulan_lalu') {
      d = formatTgl(new Date(now.getFullYear(), now.getMonth() - 1, 1));
      s = formatTgl(new Date(now.getFullYear(), now.getMonth(), 0));
    } else if (nama === '7_hari') {
      d = formatTgl(new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000));
      s = formatTgl(now);
    } else if (nama === 'semua') {
      d = '';
      s = '';
    }

    setDari(d);
    setSampai(s);
    startTransition(() => {
      muatData(d, s, status);
    });
  };

  const tanganiFilterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPresetAktif('kustom');
    muatData(dari, sampai, status);
  };

  const kolom: Kolom<BarisHpp>[] = [
    {
      kunci: 'tanggal',
      judul: 'Tanggal',
      render: (b) => <span className="whitespace-nowrap font-mono text-xs text-konfy-arang">{b.tanggal}</span>,
    },
    {
      kunci: 'kode_pesanan',
      judul: 'Pesanan',
      render: (b) => (
        <div className="min-w-[180px]">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-semibold text-konfy-teal">{b.kode_pesanan}</span>
            {b.jenis_pesanan === 'cuci_ulang' && <Lencana warna="biru">Garansi</Lencana>}
          </div>
          <p className="text-xs text-konfy-arang/70">{b.nama_pelanggan}</p>
          {b.kode_pesanan_asal && (
            <p className="text-[10px] text-konfy-arang/60">Asal: {b.kode_pesanan_asal}</p>
          )}
        </div>
      ),
    },
    {
      kunci: 'status',
      judul: 'Status',
      render: (b) => (
        <div className="space-y-1">
          <LencanaStatusPesanan status={b.status} />
          {b.status === 'dibatalkan' && b.sudah_dihitung && (
            <p className="text-[10px] font-medium text-red-600">Rugi: HPP tetap tercatat</p>
          )}
        </div>
      ),
    },
    {
      kunci: 'pendapatan',
      judul: 'Pendapatan',
      rataKanan: true,
      render: (b) => {
        if (b.status_pendapatan === 'tercatat' && b.pendapatan_bersih !== null) {
          return <span className="font-medium text-konfy-teal">{formatRupiah(b.pendapatan_bersih)}</span>;
        }
        if (b.status_pendapatan === 'dibatalkan') {
          return <span className="text-xs font-medium text-red-500">Dibatalkan</span>;
        }
        return <span className="text-konfy-arang/40">—</span>;
      },
    },
    {
      kunci: 'hpp',
      judul: 'HPP',
      rataKanan: true,
      render: (b) => {
        if (b.sudah_dihitung) {
          return (
            <div>
              <span className="font-semibold text-konfy-arang">{formatRupiah(b.hpp)}</span>
              <p className="text-[10px] text-konfy-arang/60">{b.jumlah_baris_hpp} bahan</p>
            </div>
          );
        }
        // Cuci ulang tidak punya HPP pesanan; bahannya masuk kolom Biaya Garansi.
        if (b.jenis_pesanan === 'cuci_ulang') return <span className="text-konfy-arang/40">—</span>;
        if (b.status === 'dibatalkan') return <span className="text-konfy-arang/40">—</span>;
        return <Lencana warna="kuning">Belum dihitung</Lencana>;
      },
    },
    {
      kunci: 'garansi',
      judul: 'Biaya Garansi',
      rataKanan: true,
      render: (b) =>
        b.garansi > 0 ? (
          <div>
            <span className="font-semibold text-amber-700">{formatRupiah(b.garansi)}</span>
            <p className="text-[10px] text-konfy-arang/60">{b.jumlah_baris_garansi} bahan</p>
          </div>
        ) : (
          <span className="text-konfy-arang/40">—</span>
        ),
    },
    {
      kunci: 'laba_kotor',
      judul: 'Laba Kotor',
      rataKanan: true,
      render: (b) => {
        if (b.laba_kotor === null) return <span className="text-konfy-arang/40">—</span>;
        return (
          <span className={`font-bold ${b.laba_kotor < 0 ? 'text-red-600' : 'text-konfy-teal'}`}>
            {formatRupiah(b.laba_kotor)}
          </span>
        );
      },
    },
    {
      kunci: 'margin',
      judul: 'Margin',
      rataKanan: true,
      render: (b) =>
        b.margin_persen === null ? (
          <span className="text-konfy-arang/40">—</span>
        ) : (
          <span className="text-sm font-medium text-konfy-arang">{b.margin_persen}%</span>
        ),
    },
    {
      kunci: 'rincian',
      judul: 'Rincian',
      render: (b) =>
        b.rincian.length > 0 ? (
          <Tombol
            varian="sekunder"
            className="min-h-[32px] px-3 py-1 text-xs"
            onClick={() => setRincianTerbuka(b)}
          >
            Lihat bahan
          </Tombol>
        ) : (
          <span className="text-xs text-konfy-arang/40">—</span>
        ),
    },
  ];

  const kolomRincian: Kolom<BahanHpp>[] = [
    {
      kunci: 'nama',
      judul: 'Bahan',
      render: (b) => (
        <div>
          <span className="font-medium">{b.nama}</span>
          <p className="text-[10px] text-konfy-arang/60">
            {b.kode} · {b.jenis_bahan}
          </p>
        </div>
      ),
    },
    {
      kunci: 'jumlah',
      judul: 'Jumlah',
      rataKanan: true,
      render: (b) => (
        <span className="whitespace-nowrap text-xs">
          {formatAngka(b.jumlah)} {b.satuan}
        </span>
      ),
    },
    {
      kunci: 'harga',
      judul: 'Harga/satuan',
      rataKanan: true,
      render: (b) => <span className="whitespace-nowrap text-xs">{formatTarif(b.harga_per_satuan)}</span>,
    },
    {
      kunci: 'nilai',
      judul: 'Nilai',
      rataKanan: true,
      render: (b) => <span className="whitespace-nowrap font-semibold">{formatRupiah(b.nilai)}</span>,
    },
    {
      kunci: 'status_data',
      judul: 'Harga',
      render: (b) =>
        b.status_data === 'contoh' ? (
          <Lencana warna="kuning">Contoh</Lencana>
        ) : (
          <Lencana warna="hijau">Final</Lencana>
        ),
    },
  ];

  const kpi = dataApi?.kpi;
  const adaHargaContoh = (dataApi?.data ?? []).some((b) => b.ada_harga_contoh);

  return (
    <div className="space-y-6">
      <JudulHalaman
        judul="HPP per Pesanan"
        deskripsi="Rincian bahan terpakai × harga/modal per satuan. HPP dicatat otomatis saat pesanan masuk tahap Packing. Laba kotor = pendapatan bersih − HPP, hanya untuk pesanan yang sudah punya baris HPP."
      />

      {/* Filter */}
      <Kartu className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <span className="mr-1 text-xs font-semibold uppercase text-konfy-kayu">Periode:</span>
            <Tombol
              varian={presetAktif === 'semua' ? 'utama' : 'sekunder'}
              className="min-h-[32px] px-3 py-1.5 text-xs"
              onClick={() => terapkanPreset('semua')}
            >
              Semua Waktu
            </Tombol>
            <Tombol
              varian={presetAktif === 'bulan_ini' ? 'utama' : 'sekunder'}
              className="min-h-[32px] px-3 py-1.5 text-xs"
              onClick={() => terapkanPreset('bulan_ini')}
            >
              Bulan Ini
            </Tombol>
            <Tombol
              varian={presetAktif === '7_hari' ? 'utama' : 'sekunder'}
              className="min-h-[32px] px-3 py-1.5 text-xs"
              onClick={() => terapkanPreset('7_hari')}
            >
              7 Hari Terakhir
            </Tombol>
            <Tombol
              varian={presetAktif === 'bulan_lalu' ? 'utama' : 'sekunder'}
              className="min-h-[32px] px-3 py-1.5 text-xs"
              onClick={() => terapkanPreset('bulan_lalu')}
            >
              Bulan Lalu
            </Tombol>
          </div>

          <div className="text-xs text-konfy-arang/70">
            Total baris: <strong>{dataApi?.total ?? 0}</strong> pesanan
          </div>
        </div>

        <form
          onSubmit={tanganiFilterSubmit}
          className="grid grid-cols-1 gap-3 border-t border-konfy-gading pt-2 sm:grid-cols-2 md:grid-cols-4"
        >
          <div>
            <label className="mb-1 block text-xs font-medium text-konfy-arang/80">Dari Tanggal</label>
            <Input
              type="date"
              value={dari}
              onChange={(e) => {
                setDari(e.target.value);
                setPresetAktif('kustom');
              }}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-konfy-arang/80">Sampai Tanggal</label>
            <Input
              type="date"
              value={sampai}
              onChange={(e) => {
                setSampai(e.target.value);
                setPresetAktif('kustom');
              }}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-konfy-arang/80">Status HPP</label>
            <Pilihan
              value={status}
              onChange={(e) => {
                const s = e.target.value as typeof status;
                setStatus(s);
                startTransition(() => {
                  muatData(dari, sampai, s);
                });
              }}
            >
              <option value="semua">Semua Pesanan</option>
              <option value="dihitung">Sudah Dihitung</option>
              <option value="belum">Belum Dihitung</option>
              <option value="garansi">Cuci Ulang (Garansi)</option>
              <option value="batal">Dibatalkan</option>
            </Pilihan>
          </div>
          <div className="flex items-end">
            <Tombol type="submit" varian="utama" className="w-full py-2 text-xs">
              Terapkan Filter
            </Tombol>
          </div>
        </form>
      </Kartu>

      {/* KPI */}
      {kpi && (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <KartuAngka
            label="Total HPP"
            nilai={formatRupiah(kpi.totalHpp)}
            catatan={`Dari ${kpi.jumlahDihitung} pesanan sudah dihitung`}
          />
          <KartuAngka
            label="Laba Kotor"
            nilai={formatRupiah(kpi.labaKotor)}
            catatan={`Pendapatan ${formatRupiah(kpi.totalPendapatan)} − HPP`}
          />
          <KartuAngka
            label="Biaya Garansi"
            nilai={formatRupiah(kpi.totalGaransi)}
            catatan={`${kpi.jumlahGaransi} klaim cuci ulang`}
          />
          <KartuAngka
            label="Belum Dihitung"
            nilai={`${kpi.jumlahBelumDihitung} pesanan`}
            catatan="Menunggu tahap Packing"
          />
        </div>
      )}

      {/* Peringatan HPP pesanan batal */}
      {kpi && kpi.hppBatal > 0 && (
        <div className="rounded-xl border border-red-200 bg-red-50/60 p-4 text-sm text-red-900">
          <p className="font-semibold">
            Ada HPP Rp{formatRupiah(kpi.hppBatal).replace('Rp', '')} pada pesanan yang dibatalkan.
          </p>
          <p className="mt-1 text-xs text-red-700/80">
            Bahan sudah terpakai sehingga HPP tetap tercatat, tetapi tidak dihitung dalam laba kotor. Pesanan
            tersebut tampil sebagai rugi di tabel.
          </p>
        </div>
      )}

      {/* Catatan data contoh */}
      {adaHargaContoh && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3 text-xs text-amber-900">
          Sebagian harga bahan masih berstatus <strong>contoh</strong> (owner belum memberi angka asli). Angka HPP
          di bawah belum final.
        </div>
      )}

      {/* Tabel */}
      <Kartu judul="Daftar Pesanan & HPP">
        {galat && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">{galat}</div>
        )}

        {memuat ? (
          <div className="py-12 text-center text-sm text-konfy-arang/60">
            <div className="mb-2 inline-block h-6 w-6 animate-spin rounded-full border-2 border-konfy-teal border-t-transparent"></div>
            <p>Memuat data HPP...</p>
          </div>
        ) : (
          <Tabel
            kolom={kolom}
            data={dataApi?.data ?? []}
            kunciBaris={(b) => b.pesanan_id}
            kosong="Tidak ada pesanan pada rentang dan status yang dipilih."
          />
        )}
      </Kartu>

      {/* Modal rincian bahan */}
      {rincianTerbuka && (
        <Modal judul={`Rincian Bahan · ${rincianTerbuka.kode_pesanan}`} tutup={() => setRincianTerbuka(null)}>
          <div className="mb-3 space-y-1 text-xs text-konfy-arang/80">
            <p>
              Pelanggan: <strong>{rincianTerbuka.nama_pelanggan}</strong>
            </p>
            <p>
              Status: <strong>{rincianTerbuka.status}</strong>
              {rincianTerbuka.jenis_pesanan === 'cuci_ulang' && ' · Klaim garansi'}
            </p>
            {rincianTerbuka.kode_pesanan_asal && (
              <p>
                Pesanan asal: <strong>{rincianTerbuka.kode_pesanan_asal}</strong>
              </p>
            )}
          </div>

          <Tabel
            kolom={kolomRincian}
            data={rincianTerbuka.rincian}
            kunciBaris={(b) => `${b.jenis}-${b.bahan_id}`}
            kosong="Tidak ada bahan tercatat."
          />

          <div className="mt-4 flex items-center justify-between border-t border-konfy-gading pt-3 text-sm">
            <span className="font-medium text-konfy-arang/80">
              {rincianTerbuka.garansi > 0 ? 'Total biaya garansi' : 'Total HPP'}
            </span>
            <span className="text-lg font-bold text-konfy-teal">
              {formatRupiah(rincianTerbuka.garansi > 0 ? rincianTerbuka.garansi : rincianTerbuka.hpp)}
            </span>
          </div>

          <div className="mt-4 flex justify-end">
            <Tombol varian="sekunder" onClick={() => setRincianTerbuka(null)}>
              Tutup
            </Tombol>
          </div>
        </Modal>
      )}
    </div>
  );
}
