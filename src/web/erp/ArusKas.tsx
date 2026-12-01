import { useEffect, useState } from 'react';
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
  Field,
  KeadaanKosong,
  type Kolom,
} from '../components/Dasar';
import type { StatusData } from '@shared/tipe';

type ArahArus = 'masuk' | 'keluar';

interface BarisArus {
  tanggal: string;
  arah: ArahArus;
  kategori: string;
  nominal: number;
  keterangan: string;
  rujukan: string;
  status_data: StatusData | null;
  pesanan_id: number | null;
  biaya_id: number | null;
  pembelian_id: number | null;
}

interface RingkasKategori {
  arah: ArahArus;
  kategori: string;
  jumlah: number;
  total: number;
}

interface ResponArusKas {
  kpi: {
    totalMasuk: number;
    totalKeluar: number;
    bersih: number;
    jumlahBaris: number;
    jumlahMasuk: number;
    jumlahKeluar: number;
  };
  perKategori: RingkasKategori[];
  dikecualikan: { garansi: number; jumlah: number };
  adaDataContoh: boolean;
  data: BarisArus[];
  total: number;
}

function formatTgl(d: Date): string {
  const tahun = d.getFullYear();
  const bulan = String(d.getMonth() + 1).padStart(2, '0');
  const hari = String(d.getDate()).padStart(2, '0');
  return `${tahun}-${bulan}-${hari}`;
}

export function HalamanArusKas() {
  const [dari, setDari] = useState('');
  const [sampai, setSampai] = useState('');
  const [arah, setArah] = useState<'semua' | ArahArus>('semua');
  const [presetAktif, setPresetAktif] = useState('semua');

  const [memuat, setMemuat] = useState(true);
  const [galat, setGalat] = useState<string | null>(null);
  const [dataApi, setDataApi] = useState<ResponArusKas | null>(null);

  const muatData = async (filterDari = dari, filterSampai = sampai, filterArah = arah) => {
    setMemuat(true);
    setGalat(null);
    try {
      const q = new URLSearchParams();
      if (filterDari) q.set('dari', filterDari);
      if (filterSampai) q.set('sampai', filterSampai);
      if (filterArah !== 'semua') q.set('arah', filterArah);
      q.set('limit', '1000');
      const res = await api.get<ResponArusKas>(`/erp/arus-kas?${q.toString()}`);
      setDataApi(res);
    } catch (err) {
      setGalat(err instanceof Error ? err.message : 'Gagal memuat arus kas.');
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
    }
    setDari(d);
    setSampai(s);
    muatData(d, s, arah);
  };

  const tanganiFilter = (e: React.FormEvent) => {
    e.preventDefault();
    setPresetAktif('kustom');
    muatData(dari, sampai, arah);
  };

  const kolom: Kolom<BarisArus>[] = [
    {
      kunci: 'tanggal',
      judul: 'Tanggal',
      render: (b) => <span className="whitespace-nowrap font-mono text-xs">{b.tanggal}</span>,
    },
    {
      kunci: 'arah',
      judul: 'Arah',
      render: (b) =>
        b.arah === 'masuk' ? <Lencana warna="hijau">Masuk</Lencana> : <Lencana warna="merah">Keluar</Lencana>,
    },
    {
      kunci: 'kategori',
      judul: 'Kategori',
      render: (b) => (
        <div className="min-w-[140px]">
          <p className="font-medium">{b.kategori}</p>
          <p className="text-[10px] text-konfy-arang/60">{b.rujukan}</p>
        </div>
      ),
    },
    {
      kunci: 'keterangan',
      judul: 'Keterangan',
      render: (b) => (
        <p className="min-w-[180px] max-w-[340px] text-sm text-konfy-arang/90">{b.keterangan}</p>
      ),
    },
    {
      kunci: 'nominal',
      judul: 'Nominal',
      rataKanan: true,
      render: (b) => (
        <span
          className={`whitespace-nowrap font-semibold ${
            b.arah === 'masuk' ? 'text-emerald-700' : 'text-red-600'
          }`}
        >
          {b.arah === 'masuk' ? '+' : '−'}
          {formatRupiah(b.nominal)}
        </span>
      ),
    },
    {
      kunci: 'data',
      judul: 'Data',
      render: (b) =>
        b.status_data === 'contoh' ? (
          <Lencana warna="kuning">Contoh</Lencana>
        ) : b.status_data === 'final' ? (
          <Lencana warna="hijau">Final</Lencana>
        ) : (
          <span className="text-konfy-arang/40">—</span>
        ),
    },
  ];

  const kpi = dataApi?.kpi;
  const masuk = (dataApi?.perKategori ?? []).filter((k) => k.arah === 'masuk');
  const keluar = (dataApi?.perKategori ?? []).filter((k) => k.arah === 'keluar');

  return (
    <div className="space-y-6">
      <JudulHalaman
        judul="Arus Kas"
        deskripsi="Uang masuk dari pendapatan pesanan, uang keluar dari refund, pembelian bahan, komisi, dan biaya operasional. Pembelian bahan dihitung sebagai uang keluar (bukan biaya) dan tidak diulang sebagai HPP."
      />

      {/* Filter */}
      <Kartu className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <span className="mr-1 text-xs font-semibold uppercase text-konfy-kayu">Periode:</span>
            {[
              ['semua', 'Semua Waktu'],
              ['bulan_ini', 'Bulan Ini'],
              ['bulan_lalu', 'Bulan Lalu'],
              ['7_hari', '7 Hari Terakhir'],
            ].map(([kunci, label]) => (
              <Tombol
                key={kunci}
                varian={presetAktif === kunci ? 'utama' : 'sekunder'}
                className="min-h-[32px] px-3 py-1.5 text-xs"
                onClick={() => terapkanPreset(kunci)}
              >
                {label}
              </Tombol>
            ))}
          </div>
          <div className="text-xs text-konfy-arang/70">
            Total transaksi: <strong>{dataApi?.total ?? 0}</strong>
          </div>
        </div>

        <form
          onSubmit={tanganiFilter}
          className="grid grid-cols-1 gap-3 border-t border-konfy-gading pt-2 sm:grid-cols-2 lg:grid-cols-4"
        >
          <Field label="Dari Tanggal">
            <Input
              type="date"
              value={dari}
              onChange={(e) => {
                setDari(e.target.value);
                setPresetAktif('kustom');
              }}
            />
          </Field>
          <Field label="Sampai Tanggal">
            <Input
              type="date"
              value={sampai}
              onChange={(e) => {
                setSampai(e.target.value);
                setPresetAktif('kustom');
              }}
            />
          </Field>
          <Field label="Arah">
            <Pilihan
              value={arah}
              onChange={(e) => {
                const a = e.target.value as typeof arah;
                setArah(a);
                muatData(dari, sampai, a);
              }}
            >
              <option value="semua">Masuk & Keluar</option>
              <option value="masuk">Uang Masuk</option>
              <option value="keluar">Uang Keluar</option>
            </Pilihan>
          </Field>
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
            label="Uang Masuk"
            nilai={formatRupiah(kpi.totalMasuk)}
            catatan={`${kpi.jumlahMasuk} transaksi`}
          />
          <KartuAngka
            label="Uang Keluar"
            nilai={formatRupiah(kpi.totalKeluar)}
            catatan={`${kpi.jumlahKeluar} transaksi`}
          />
          <KartuAngka
            label="Arus Kas Bersih"
            nilai={formatRupiah(kpi.bersih)}
            catatan={kpi.bersih < 0 ? 'Defisit pada periode/filter ini' : 'Surplus pada periode/filter ini'}
          />
          <KartuAngka label="Total Transaksi" nilai={`${kpi.jumlahBaris}`} catatan="Baris masuk + keluar" />
        </div>
      )}

      {/* Catatan pengecualian biaya garansi */}
      {dataApi && dataApi.dikecualikan.garansi > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-sm text-amber-900">
          <p className="font-semibold">
            Biaya Garansi {formatRupiah(dataApi.dikecualikan.garansi)} tidak dihitung sebagai uang keluar.
          </p>
          <p className="mt-1 text-xs text-amber-800/90">
            Bahan untuk klaim cuci ulang sudah dibeli sebelumnya, jadi uangnya sudah keluar saat pembelian bahan.
            Menghitungnya lagi di sini akan membuat biaya bahan terhitung dua kali.
          </p>
        </div>
      )}

      {/* Catatan refund */}
      <div className="rounded-xl border border-konfy-gading bg-white p-4 text-xs text-konfy-arang/75">
        <p>
          Pendapatan pesanan yang dibatalkan tetap tercatat sebagai uang masuk pada tanggal bayar, lalu refund-nya
          tercatat sebagai uang keluar terpisah pada tanggal batal — sehingga efek bersihnya nol.
        </p>
      </div>

      {dataApi?.adaDataContoh && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3 text-xs text-amber-900">
          Sebagian harga pembelian bahan masih berstatus <strong>contoh</strong> (owner belum memberi angka asli).
        </div>
      )}

      {/* Rincian per kategori */}
      {dataApi && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Kartu judul="Rincian Uang Masuk">
            {masuk.length === 0 ? (
              <KeadaanKosong pesan="Tidak ada uang masuk pada filter ini." />
            ) : (
              <ul className="divide-y divide-konfy-gading">
                {masuk.map((k) => (
                  <li key={`${k.arah}-${k.kategori}`} className="flex items-center justify-between gap-3 py-2">
                    <div>
                      <p className="text-sm font-medium">{k.kategori}</p>
                      <p className="text-[10px] uppercase tracking-wide text-konfy-arang/60">{k.jumlah} transaksi</p>
                    </div>
                    <span className="whitespace-nowrap text-sm font-bold text-emerald-700">{formatRupiah(k.total)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Kartu>

          <Kartu judul="Rincian Uang Keluar">
            {keluar.length === 0 ? (
              <KeadaanKosong pesan="Tidak ada uang keluar pada filter ini." />
            ) : (
              <ul className="divide-y divide-konfy-gading">
                {keluar.map((k) => (
                  <li key={`${k.arah}-${k.kategori}`} className="flex items-center justify-between gap-3 py-2">
                    <div>
                      <p className="text-sm font-medium">{k.kategori}</p>
                      <p className="text-[10px] uppercase tracking-wide text-konfy-arang/60">{k.jumlah} transaksi</p>
                    </div>
                    <span className="whitespace-nowrap text-sm font-bold text-red-600">{formatRupiah(k.total)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Kartu>
        </div>
      )}

      {/* Daftar transaksi */}
      <Kartu judul="Transaksi Kronologis">
        <p className="mb-3 text-xs text-konfy-arang/60">Diurutkan dari tanggal paling lama ke paling baru.</p>
        {galat && <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">{galat}</div>}
        {memuat ? (
          <div className="py-12 text-center text-sm text-konfy-arang/60">
            <div className="mb-2 inline-block h-6 w-6 animate-spin rounded-full border-2 border-konfy-teal border-t-transparent"></div>
            <p>Memuat arus kas...</p>
          </div>
        ) : (
          <Tabel
            kolom={kolom}
            data={dataApi?.data ?? []}
            kunciBaris={(b) => `${b.rujukan}-${b.arah}`}
            kosong="Tidak ada transaksi pada rentang dan arah yang dipilih."
          />
        )}
      </Kartu>
    </div>
  );
}
