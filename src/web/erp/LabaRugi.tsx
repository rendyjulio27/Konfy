import { useEffect, useState } from 'react';
import { api } from '../api';
import { formatRupiah } from '@shared/uang';
import {
  JudulHalaman,
  Kartu,
  Input,
  Tombol,
  Field,
  Lencana,
  KeadaanKosong,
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

/** Satu sel CSV: bungkus bila mengandung pemisah/kutip/baris baru. */
function sel(nilai: string | number): string {
  const teks = String(nilai);
  if (/[;"\r\n]/.test(teks)) return `"${teks.replace(/"/g, '""')}"`;
  return teks;
}

/**
 * CSV ramah Excel Indonesia:
 *  - pemisah titik koma (;)
 *  - BOM UTF-8 di awal file agar aksen/karakter terbaca
 *  - angka mentah tanpa pemisah ribuan dan tanpa "Rp"
 */
function buatCsv(hasil: HasilKeuangan): string {
  const baris: (string | number)[][] = [
    ['Laporan Laba-Rugi Konfy'],
    ['Periode', labelPeriode(hasil.filter.dari, hasil.filter.sampai)],
    ['Digenerate', formatTgl(new Date())],
    [],
    ['Keterangan', 'Jumlah (rupiah)'],
    ['Pendapatan', hasil.pendapatan],
    ['HPP', hasil.hpp],
    ['Laba Kotor', hasil.labaKotor],
    [],
    ['Biaya Operasional', ''],
  ];
  for (const k of hasil.biayaPerKategori) {
    baris.push([k.nama, k.total]);
  }
  baris.push(
    ['Total Biaya Operasional', hasil.biayaOperasional],
    [],
    ['Laba Bersih', hasil.labaBersih],
    ['Margin (%)', hasil.marginPersen === null ? '' : hasil.marginPersen.toFixed(1).replace('.', ',')],
    [],
    ['Catatan', `pesanan lunas yang belum masuk HPP: ${hasil.peringatanPesananLunasBelumHpp}`],
    ['Catatan', 'pembelian bahan bukan biaya; biaya bahan diakui sebagai HPP saat dipakai'],
  );

  return '\uFEFF' + baris.map((r) => r.map(sel).join(';')).join('\r\n');
}

export function HalamanLabaRugi() {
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
      const res = await api.get<HasilKeuangan>(`/erp/laba-rugi?${q.toString()}`);
      setHasil(res);
    } catch (err) {
      setGalat(err instanceof Error ? err.message : 'Gagal memuat laporan laba-rugi.');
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

  const unduhCsv = () => {
    if (!hasil) return;
    const isi = buatCsv(hasil);
    const blob = new Blob([isi], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const tautan = document.createElement('a');
    const akhiran = hasil.filter.dari || hasil.filter.sampai
      ? `${hasil.filter.dari || 'awal'}_${hasil.filter.sampai || 'akhir'}`
      : 'semua-waktu';
    tautan.href = url;
    tautan.download = `laba-rugi_${akhiran}.csv`;
    document.body.appendChild(tautan);
    tautan.click();
    document.body.removeChild(tautan);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <JudulHalaman
        judul="Laporan Laba-Rugi"
        deskripsi="Pendapatan − HPP = Laba Kotor − Biaya Operasional = Laba Bersih. Angka memakai fungsi hitung yang sama dengan Ringkasan Keuangan, sehingga kedua halaman selalu sama."
        aksi={
          <Tombol varian="utama" onClick={unduhCsv} disabled={!hasil || memuat}>
            Unduh CSV
          </Tombol>
        }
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
            Periode laporan: <strong>{labelPeriode(dari, sampai)}</strong>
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

      {hasil?.peringatanPesananLunasBelumHpp ? (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-semibold">
            HPP {hasil.peringatanPesananLunasBelumHpp} pesanan belum masuk — laba bisa lebih tinggi dari sebenarnya.
          </p>
          <p className="mt-1 text-xs text-amber-800/90">
            Pesanan sudah lunas tetapi belum masuk tahap Packing, jadi pemakaian bahannya belum tercatat sebagai HPP.
          </p>
        </div>
      ) : null}

      <Kartu
        judul="Laporan Laba-Rugi"
        aksi={
          hasil ? (
            <Lencana warna="teal">{labelPeriode(hasil.filter.dari, hasil.filter.sampai)}</Lencana>
          ) : undefined
        }
      >
        {memuat ? (
          <div className="py-12 text-center text-sm text-konfy-arang/60">
            <div className="mb-2 inline-block h-6 w-6 animate-spin rounded-full border-2 border-konfy-teal border-t-transparent"></div>
            <p>Memuat laporan...</p>
          </div>
        ) : !hasil ? (
          <KeadaanKosong pesan="Laporan belum bisa ditampilkan." />
        ) : (
          <div className="space-y-4">
            <div className="overflow-x-auto rounded-lg border border-konfy-gading">
              <table className="min-w-full text-sm">
                <thead className="bg-konfy-gading/60 text-left text-xs uppercase tracking-wide text-konfy-arang">
                  <tr>
                    <th className="px-4 py-2 font-semibold">Keterangan</th>
                    <th className="px-4 py-2 text-right font-semibold">Jumlah</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-konfy-gading bg-white">
                  <tr>
                    <td className="px-4 py-2.5 font-medium">Pendapatan</td>
                    <td className="px-4 py-2.5 text-right font-semibold tabular-nums text-emerald-700">
                      {formatRupiah(hasil.pendapatan)}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 pl-8 text-konfy-arang/85">Dikurangi HPP</td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-red-600">−{formatRupiah(hasil.hpp)}</td>
                  </tr>
                  <tr className="bg-konfy-krem/40">
                    <td className="px-4 py-2.5 font-bold text-konfy-teal">Laba Kotor</td>
                    <td className="px-4 py-2.5 text-right font-bold tabular-nums text-konfy-teal">
                      {formatRupiah(hasil.labaKotor)}
                    </td>
                  </tr>

                  <tr>
                    <td colSpan={2} className="bg-konfy-gading/30 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-konfy-arang">
                      Biaya Operasional (termasuk Biaya Garansi)
                    </td>
                  </tr>
                  {hasil.biayaPerKategori.length === 0 ? (
                    <tr>
                      <td colSpan={2} className="px-4 py-3 text-center text-xs text-konfy-arang/60">
                        Tidak ada biaya operasional pada periode ini.
                      </td>
                    </tr>
                  ) : (
                    hasil.biayaPerKategori.map((k) => (
                      <tr key={k.id}>
                        <td className="px-4 py-2 pl-8 text-konfy-arang/85">
                          {k.nama}
                          <span className="ml-2 text-[10px] uppercase tracking-wide text-konfy-arang/50">
                            {k.tipe} · {k.jumlah} baris
                          </span>
                        </td>
                        <td className="px-4 py-2 text-right tabular-nums text-red-600">−{formatRupiah(k.total)}</td>
                      </tr>
                    ))
                  )}
                  <tr>
                    <td className="px-4 py-2 pl-8 font-medium">Total Biaya Operasional</td>
                    <td className="px-4 py-2 text-right font-semibold tabular-nums text-red-600">
                      −{formatRupiah(hasil.biayaOperasional)}
                    </td>
                  </tr>

                  <tr className="bg-konfy-teal/5">
                    <td className="px-4 py-3 font-bold text-konfy-teal">Laba Bersih</td>
                    <td
                      className={`px-4 py-3 text-right text-base font-bold tabular-nums ${
                        hasil.labaBersih < 0 ? 'text-red-600' : 'text-konfy-teal'
                      }`}
                    >
                      {formatRupiah(hasil.labaBersih)}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2 font-medium">Margin Bersih</td>
                    <td className="px-4 py-2 text-right font-semibold tabular-nums">
                      {formatPersen(hasil.marginPersen)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="rounded-lg border border-konfy-gading bg-konfy-krem/30 p-3 text-xs text-konfy-arang/75">
              <p>
                Pendapatan = pendapatan bersih pesanan <strong>tercatat</strong> (tanggal bayar). HPP = pemakaian
                bahan jenis <strong>hpp</strong> (tanggal Packing). Biaya operasional = seluruh baris biaya,
                termasuk komisi, alat, iklan, lain-lain, dan biaya garansi. Pembelian bahan bukan biaya. Bila
                pesanan batal setelah Packing, HPP-nya tetap dihitung karena bahan sudah terpakai.
              </p>
              <p className="mt-1">
                Margin = laba bersih ÷ pendapatan; ditampilkan “—” bila pendapatan nol. Angka di CSV memakai
                rupiah utuh, pemisah titik koma, dan BOM UTF-8 agar langsung rapi di Excel Indonesia.
              </p>
            </div>
          </div>
        )}
      </Kartu>
    </div>
  );
}
