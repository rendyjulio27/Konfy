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
  type Kolom,
} from '../components/Dasar';

interface BarisPendapatanDetail {
  id: number;
  pesanan_id: number;
  tanggal: string;
  subtotal: number;
  diskon: number;
  biaya_layanan: number;
  pendapatan_bersih: number;
  status: 'tercatat' | 'dibatalkan';
  tanggal_batal: string | null;
  kode_pesanan: string;
  metode_pembayaran: string | null;
  diskon_promo: number;
  diskon_voucher: number;
  diskon_referral: number;
  nama_pelanggan: string;
}

interface ResponPendapatan {
  kpi: {
    totalPendapatanBersih: number;
    totalDiskon: number;
    totalBiayaLayanan: number;
    totalTransaksi: number;
    rataRataTransaksi: number;
    totalRefund: number;
    totalBatal: number;
  };
  data: BarisPendapatanDetail[];
  total: number;
}

function formatTgl(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function HalamanPendapatan() {
  // Filter bawaan: Semua Waktu (dinamis, tidak dikunci ke bulan tertentu)
  const [dari, setDari] = useState('');
  const [sampai, setSampai] = useState('');
  const [status, setStatus] = useState<'semua' | 'tercatat' | 'dibatalkan'>('semua');
  const [presetAktif, setPresetAktif] = useState<string>('semua');

  const [memuat, setMemuat] = useState(true);
  const [galat, setGalat] = useState<string | null>(null);
  const [dataApi, setDataApi] = useState<ResponPendapatan | null>(null);
  const [, startTransition] = useTransition();

  const muatData = async (filterDari = dari, filterSampai = sampai, filterStatus = status) => {
    setMemuat(true);
    setGalat(null);
    try {
      const q = new URLSearchParams();
      if (filterDari) q.set('dari', filterDari);
      if (filterSampai) q.set('sampai', filterSampai);
      if (filterStatus) q.set('status', filterStatus);

      const res = await api.get<ResponPendapatan>(`/erp/pendapatan?${q.toString()}`);
      setDataApi(res);
    } catch (err: any) {
      setGalat(err.message || 'Gagal memuat data pendapatan.');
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
      const awal = new Date(now.getFullYear(), now.getMonth(), 1);
      const akhir = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      d = formatTgl(awal);
      s = formatTgl(akhir);
    } else if (nama === 'bulan_lalu') {
      const awal = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const akhir = new Date(now.getFullYear(), now.getMonth(), 0);
      d = formatTgl(awal);
      s = formatTgl(akhir);
    } else if (nama === '7_hari') {
      const awal = new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000);
      d = formatTgl(awal);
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

  const kolom: Kolom<BarisPendapatanDetail>[] = [
    {
      kunci: 'tanggal',
      judul: 'Tanggal',
      render: (b) => <span className="whitespace-nowrap font-mono text-xs text-konfy-arang">{b.tanggal}</span>,
    },
    {
      kunci: 'kode_pesanan',
      judul: 'Kode Pesanan',
      render: (b) => (
        <div className="whitespace-nowrap">
          <span className="font-semibold text-konfy-teal">{b.kode_pesanan}</span>
          <p className="text-xs text-konfy-arang/70">{b.nama_pelanggan}</p>
        </div>
      ),
    },
    {
      kunci: 'metode_pembayaran',
      judul: 'Pembayaran',
      render: (b) => (
        <span className="inline-block whitespace-nowrap rounded bg-konfy-gading px-2 py-0.5 text-xs font-medium text-konfy-arang">
          {b.metode_pembayaran || '–'}
        </span>
      ),
    },
    {
      kunci: 'subtotal',
      judul: 'Subtotal',
      rataKanan: true,
      render: (b) => formatRupiah(b.subtotal),
    },
    {
      kunci: 'diskon',
      judul: 'Diskon',
      rataKanan: true,
      render: (b) => (
        <div>
          <span className={b.diskon > 0 ? 'text-amber-700 font-medium' : 'text-konfy-arang/50'}>
            {b.diskon > 0 ? `-${formatRupiah(b.diskon)}` : 'Rp0'}
          </span>
          {b.diskon > 0 && (
            <div className="text-[10px] text-konfy-arang/60">
              {b.diskon_promo > 0 && <span>Promo: {formatRupiah(b.diskon_promo)} </span>}
              {b.diskon_voucher > 0 && <span>Voucher: {formatRupiah(b.diskon_voucher)} </span>}
              {b.diskon_referral > 0 && <span>Ref: {formatRupiah(b.diskon_referral)}</span>}
            </div>
          )}
        </div>
      ),
    },
    {
      kunci: 'biaya_layanan',
      judul: 'Biaya Layanan',
      rataKanan: true,
      render: (b) => <span className="text-xs text-konfy-arang/80">+{formatRupiah(b.biaya_layanan)}</span>,
    },
    {
      kunci: 'pendapatan_bersih',
      judul: 'Pendapatan Bersih',
      rataKanan: true,
      render: (b) => (
        <span className={`font-bold ${b.status === 'dibatalkan' ? 'line-through text-red-500' : 'text-konfy-teal'}`}>
          {formatRupiah(b.pendapatan_bersih)}
        </span>
      ),
    },
    {
      kunci: 'status',
      judul: 'Status',
      render: (b) =>
        b.status === 'tercatat' ? (
          <Lencana warna="teal">Tercatat</Lencana>
        ) : (
          <div>
            <Lencana warna="merah">Dibatalkan</Lencana>
            {b.tanggal_batal && <p className="text-[10px] text-red-600 mt-0.5">Batal: {b.tanggal_batal}</p>}
          </div>
        ),
    },
  ];

  const kpi = dataApi?.kpi;

  return (
    <div className="space-y-6">
      <JudulHalaman
        judul="Pendapatan"
        deskripsi="Pencatatan pendapatan bersih per pesanan secara otomatis saat pembayaran terverifikasi di CRM. Nilai bersih memperhitungkan subtotal dikurangi diskon ditambah biaya layanan Rp1.000."
      />

      {/* Filter Bar */}
      <Kartu className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Tombol Cepat Preset */}
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <span className="text-xs font-semibold uppercase text-konfy-kayu mr-1">Periode:</span>
            <Tombol
              varian={presetAktif === 'semua' ? 'utama' : 'sekunder'}
              className="text-xs py-1.5 px-3 min-h-[32px]"
              onClick={() => terapkanPreset('semua')}
            >
              Semua Waktu
            </Tombol>
            <Tombol
              varian={presetAktif === 'bulan_ini' ? 'utama' : 'sekunder'}
              className="text-xs py-1.5 px-3 min-h-[32px]"
              onClick={() => terapkanPreset('bulan_ini')}
            >
              Bulan Ini
            </Tombol>
            <Tombol
              varian={presetAktif === '7_hari' ? 'utama' : 'sekunder'}
              className="text-xs py-1.5 px-3 min-h-[32px]"
              onClick={() => terapkanPreset('7_hari')}
            >
              7 Hari Terakhir
            </Tombol>
            <Tombol
              varian={presetAktif === 'bulan_lalu' ? 'utama' : 'sekunder'}
              className="text-xs py-1.5 px-3 min-h-[32px]"
              onClick={() => terapkanPreset('bulan_lalu')}
            >
              Bulan Lalu
            </Tombol>
          </div>

          <div className="text-xs text-konfy-arang/70">
            Total baris: <strong>{dataApi?.total ?? 0}</strong> transaksi
          </div>
        </div>

        {/* Form Filter Kustom & Status */}
        <form onSubmit={tanganiFilterSubmit} className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 pt-2 border-t border-konfy-gading">
          <div>
            <label className="block text-xs font-medium text-konfy-arang/80 mb-1">Dari Tanggal</label>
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
            <label className="block text-xs font-medium text-konfy-arang/80 mb-1">Sampai Tanggal</label>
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
            <label className="block text-xs font-medium text-konfy-arang/80 mb-1">Status Transaksi</label>
            <Pilihan
              value={status}
              onChange={(e) => {
                const s = e.target.value as any;
                setStatus(s);
                startTransition(() => {
                  muatData(dari, sampai, s);
                });
              }}
            >
              <option value="semua">Semua Status</option>
              <option value="tercatat">Tercatat (Lunas)</option>
              <option value="dibatalkan">Dibatalkan (Refund)</option>
            </Pilihan>
          </div>
          <div className="flex items-end">
            <Tombol type="submit" varian="utama" className="w-full text-xs py-2">
              Terapkan Filter
            </Tombol>
          </div>
        </form>
      </Kartu>

      {/* Kartu Angka KPI */}
      {kpi && (
        <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <KartuAngka
            label="Total Pendapatan Bersih"
            nilai={formatRupiah(kpi.totalPendapatanBersih)}
            catatan={`Dari ${kpi.totalTransaksi} transaksi lunas`}
          />
          <KartuAngka
            label="Total Diskon"
            nilai={formatRupiah(kpi.totalDiskon)}
            catatan="Promo, voucher & referral"
          />
          <KartuAngka
            label="Biaya Layanan"
            nilai={formatRupiah(kpi.totalBiayaLayanan)}
            catatan="Rp1.000 per pesanan lunas"
          />
          <KartuAngka
            label="Rata-rata Transaksi"
            nilai={formatRupiah(kpi.rataRataTransaksi)}
            catatan="Nilai rata-rata pesanan bersih"
          />
        </div>
      )}

      {/* Kartu Informasi Refund jika ada pesanan batal pada periode ini */}
      {kpi && kpi.totalBatal > 0 && (
        <div className="rounded-xl border border-red-200 bg-red-50/60 p-4 flex flex-wrap items-center justify-between gap-3 text-sm text-red-900">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-red-100 text-red-700 font-bold">!</span>
            <div>
              <p className="font-semibold">Ada {kpi.totalBatal} Pesanan Dibatalkan (Refund) pada Periode Ini</p>
              <p className="text-xs text-red-700/80">
                Nilai refund sebesar {formatRupiah(kpi.totalRefund)} tidak dihitung sebagai pendapatan dan otomatis menjadi arus kas keluar.
              </p>
            </div>
          </div>
          <Tombol
            varian="sekunder"
            className="text-xs border-red-300 text-red-800 hover:bg-red-100"
            onClick={() => {
              setStatus('dibatalkan');
              muatData(dari, sampai, 'dibatalkan');
            }}
          >
            Lihat Pesanan Batal
          </Tombol>
        </div>
      )}

      {/* Tabel Data Pendapatan */}
      <Kartu judul="Daftar Transaksi Pendapatan">
        {galat && (
          <div className="rounded-lg bg-red-50 p-4 text-sm text-red-700 mb-4 border border-red-200">
            {galat}
          </div>
        )}

        {memuat ? (
          <div className="py-12 text-center text-sm text-konfy-arang/60">
            <div className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-konfy-teal border-t-transparent mb-2"></div>
            <p>Memuat data pendapatan...</p>
          </div>
        ) : (
          <Tabel
            kolom={kolom}
            data={dataApi?.data ?? []}
            kunciBaris={(b) => b.id}
            kosong="Tidak ada transaksi pendapatan pada rentang tanggal yang dipilih."
          />
        )}
      </Kartu>
    </div>
  );
}
