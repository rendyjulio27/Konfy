import { useEffect, useState } from 'react';
import { api } from '../api';
import { formatRupiah } from '@shared/uang';
import {
  JudulHalaman,
  Kartu,
  KartuAngka,
  Tabel,
  Input,
  Tombol,
  Lencana,
  Field,
  type Kolom,
} from '../components/Dasar';

interface KategoriBiayaTotal {
  id: number;
  nama: string;
  tipe: 'otomatis' | 'manual';
  jumlah: number;
  total: number;
}

interface HasilKeuangan {
  pendapatan: number;
  hpp: number;
  labaKotor: number;
  biayaOperasional: number;
  labaBersih: number;
  marginPersen: number | null;
  biayaPerKategori: KategoriBiayaTotal[];
  jumlahPendapatan: number;
  jumlahHpp: number;
  jumlahBiaya: number;
  peringatanPesananLunasBelumHpp: number;
  filter: { dari: string; sampai: string };
}

function formatTgl(d: Date): string {
  const tahun = d.getFullYear();
  const bulan = String(d.getMonth() + 1).padStart(2, '0');
  const hari = String(d.getDate()).padStart(2, '0');
  return `${tahun}-${bulan}-${hari}`;
}

/** Persen dengan koma desimal gaya Indonesia, mis. 41,6%. */
function formatPersen(nilai: number | null): string {
  if (nilai === null) return '—';
  return `${nilai.toFixed(1).replace('.', ',')}%`;
}

function labelPeriode(dari: string, sampai: string): string {
  if (!dari && !sampai) return 'Semua Waktu';
  if (dari && sampai) return `${dari} s/d ${sampai}`;
  if (dari) return `Sejak ${dari}`;
  return `Sampai ${sampai}`;
}

export function HalamanRingkasan() {
  const [dari, setDari] = useState('');
  const [sampai, setSampai] = useState('');
  const [presetAktif, setPresetAktif] = useState('semua');

  const [memuat, setMemuat] = useState(true);
  const [galat, setGalat] = useState<string | null>(null);
  const [hasil, setHasil] = useState<HasilKeuangan | null>(null);

  const muatData = async (filterDari = dari, filterSampai = sampai) => {
    if (filterDari && filterSampai && filterDari > filterSampai) {
      setGalat('Tanggal "dari" tidak boleh setelah tanggal "sampai".');
      return;
    }
    setMemuat(true);
    setGalat(null);
    try {
      const q = new URLSearchParams();
      if (filterDari) q.set('dari', filterDari);
      if (filterSampai) q.set('sampai', filterSampai);
      const res = await api.get<HasilKeuangan>(`/erp/ringkasan?${q.toString()}`);
      setHasil(res);
    } catch (err) {
      setGalat(err instanceof Error ? err.message : 'Gagal memuat ringkasan keuangan.');
    } finally {
      setMemuat(false);
    }
  };

  useEffect(() => {
    muatData('', '');
  }, []);

  const terapkanPreset = (nama: string) => {
    setPresetAktif(nama);
    const now = new Date();
    let d = '';
    let s = '';
    if (nama === 'hari_ini') {
      d = formatTgl(now);
      s = formatTgl(now);
    } else if (nama === 'bulan_ini') {
      d = formatTgl(new Date(now.getFullYear(), now.getMonth(), 1));
      s = formatTgl(new Date(now.getFullYear(), now.getMonth() + 1, 0));
    } else if (nama === 'kuartal_ini') {
      const bulanAwal = Math.floor(now.getMonth() / 3) * 3;
      d = formatTgl(new Date(now.getFullYear(), bulanAwal, 1));
      s = formatTgl(new Date(now.getFullYear(), bulanAwal + 3, 0));
    }
    setDari(d);
    setSampai(s);
    muatData(d, s);
  };

  const tanganiFilter = (e: React.FormEvent) => {
    e.preventDefault();
    setPresetAktif('kustom');
    muatData(dari, sampai);
  };

  const kolom: Kolom<KategoriBiayaTotal>[] = [
    {
      kunci: 'nama',
      judul: 'Kategori Biaya',
      render: (k) => <span className="font-medium">{k.nama}</span>,
    },
    {
      kunci: 'tipe',
      judul: 'Sumber',
      render: (k) => (k.tipe === 'otomatis' ? <Lencana warna="teal">Otomatis</Lencana> : <Lencana warna="abu">Manual</Lencana>),
    },
    {
      kunci: 'jumlah',
      judul: 'Baris',
      rataKanan: true,
      render: (k) => <span>{k.jumlah}</span>,
    },
    {
      kunci: 'porsi',
      judul: 'Porsi',
      rataKanan: true,
      render: (k) => (
        <span className="text-konfy-arang/70">
          {hasil && hasil.biayaOperasional > 0 ? formatPersen((k.total / hasil.biayaOperasional) * 100) : '—'}
        </span>
      ),
    },
    {
      kunci: 'total',
      judul: 'Total',
      rataKanan: true,
      render: (k) => <span className="font-semibold">{formatRupiah(k.total)}</span>,
    },
  ];

  return (
    <div className="space-y-6">
      <JudulHalaman
        judul="Ringkasan Keuangan"
        deskripsi="Pendapatan, HPP, laba kotor, biaya operasional, laba bersih, dan margin untuk periode yang dipilih. Angka di halaman ini dan Laporan Laba-Rugi dihitung oleh fungsi yang sama."
      />

      {/* Filter */}
      <Kartu className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <span className="mr-1 text-xs font-semibold uppercase text-konfy-kayu">Periode:</span>
            {[
              ['hari_ini', 'Hari Ini'],
              ['bulan_ini', 'Bulan Ini'],
              ['kuartal_ini', 'Kuartal Ini'],
              ['semua', 'Semua Waktu'],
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
            Periode aktif: <strong>{labelPeriode(dari, sampai)}</strong>
          </div>
        </div>

        <form
          onSubmit={tanganiFilter}
          className="grid grid-cols-1 gap-3 border-t border-konfy-gading pt-2 sm:grid-cols-3"
        >
          <Field label="Dari Tanggal (kustom)">
            <Input
              type="date"
              value={dari}
              onChange={(e) => {
                setDari(e.target.value);
                setPresetAktif('kustom');
              }}
            />
          </Field>
          <Field label="Sampai Tanggal (kustom)">
            <Input
              type="date"
              value={sampai}
              onChange={(e) => {
                setSampai(e.target.value);
                setPresetAktif('kustom');
              }}
            />
          </Field>
          <div className="flex items-end">
            <Tombol type="submit" varian="utama" className="w-full py-2 text-xs">
              Terapkan Filter
            </Tombol>
          </div>
        </form>
      </Kartu>

      {galat && <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">{galat}</div>}

      {memuat && (
        <div className="py-10 text-center text-sm text-konfy-arang/60">
          <div className="mb-2 inline-block h-6 w-6 animate-spin rounded-full border-2 border-konfy-teal border-t-transparent"></div>
          <p>Memuat ringkasan keuangan...</p>
        </div>
      )}

      {!memuat && hasil && (
        <>
          {/* Kartu angka */}
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
            <KartuAngka
              label="Pendapatan"
              nilai={formatRupiah(hasil.pendapatan)}
              catatan={`${hasil.jumlahPendapatan} pesanan lunas (status tercatat)`}
            />
            <KartuAngka
              label="HPP"
              nilai={formatRupiah(hasil.hpp)}
              catatan={`${hasil.jumlahHpp} baris bahan terpakai`}
            />
            <KartuAngka
              label="Laba Kotor"
              nilai={formatRupiah(hasil.labaKotor)}
              catatan="Pendapatan − HPP"
            />
            <KartuAngka
              label="Biaya Operasional"
              nilai={formatRupiah(hasil.biayaOperasional)}
              catatan={`${hasil.jumlahBiaya} baris biaya (termasuk garansi)`}
            />
            <KartuAngka
              label="Laba Bersih"
              nilai={formatRupiah(hasil.labaBersih)}
              catatan="Laba kotor − biaya operasional"
            />
            <KartuAngka
              label="Margin Bersih"
              nilai={formatPersen(hasil.marginPersen)}
              catatan="Laba bersih ÷ pendapatan"
            />
          </div>

          {/* Peringatan HPP belum masuk */}
          {hasil.peringatanPesananLunasBelumHpp > 0 && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
              <p className="font-semibold">
                HPP {hasil.peringatanPesananLunasBelumHpp} pesanan belum masuk — laba bisa lebih tinggi dari
                sebenarnya.
              </p>
              <p className="mt-1 text-xs text-amber-800/90">
                Pesanan tersebut sudah lunas (pendapatannya dihitung) tetapi belum masuk tahap Packing, sehingga
                pemakaian bahannya belum tercatat sebagai HPP. Setelah pesanan masuk Packing, HPP-nya otomatis
                masuk dan laba akan turun sesuai biaya bahan.
              </p>
            </div>
          )}

          {/* Rincian biaya per kategori */}
          <Kartu judul="Rincian Biaya Operasional per Kategori" aksi={<Lencana warna="teal">Total {formatRupiah(hasil.biayaOperasional)}</Lencana>}>
            <Tabel
              kolom={kolom}
              data={hasil.biayaPerKategori}
              kunciBaris={(k) => k.id}
              kosong="Belum ada biaya operasional pada periode ini."
            />
            <p className="mt-3 text-xs text-konfy-arang/60">
              Porsi dihitung terhadap total biaya operasional pada periode yang dipilih. Pembulatan hanya terjadi
              di tampilan; perhitungan memakai rupiah utuh.
            </p>
          </Kartu>

          {/* Catatan definisi */}
          <Kartu judul="Cara Angka Ini Dihitung">
            <ul className="list-disc space-y-1.5 pl-5 text-sm text-konfy-arang/85">
              <li>
                <strong>Pendapatan</strong> = pendapatan bersih pesanan berstatus <strong>tercatat</strong>, pada
                tanggal pembayaran.
              </li>
              <li>
                <strong>HPP</strong> = pemakaian bahan berjenis <strong>hpp</strong> pada tanggal Packing. Bahan
                untuk klaim garansi dicatat sebagai biaya garansi, bukan HPP lagi.
              </li>
              <li>
                <strong>Biaya operasional</strong> = seluruh baris biaya: komisi, pembelian alat, iklan, lain-lain,
                dan biaya garansi.
              </li>
              <li>
                <strong>Laba kotor</strong> = pendapatan − HPP. <strong>Laba bersih</strong> = laba kotor − biaya
                operasional. <strong>Margin</strong> = laba bersih ÷ pendapatan (ditampilkan “—” bila pendapatan
                0).
              </li>
              <li>
                <strong>Pembelian bahan bukan biaya.</strong> Uangnya keluar saat membeli (lihat Arus Kas), tetapi
                biayanya baru diakui sebagai HPP ketika bahan dipakai.
              </li>
              <li>
                <strong>Pesanan batal setelah Packing:</strong> HPP-nya tetap dihitung karena bahan sudah
                benar-benar terpakai. Sesuai aturan refund, pendapatannya dibatalkan. Kebijakan ini belum muncul
                di data contoh.
              </li>
            </ul>
          </Kartu>
        </>
      )}
    </div>
  );
}
