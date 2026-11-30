import { useEffect, useState } from 'react';
import { api, GalatApi } from '../api';
import { formatRupiah } from '@shared/uang';
import { useAuth } from '../auth';
import {
  JudulHalaman,
  Kartu,
  KartuAngka,
  Tabel,
  Input,
  Pilihan,
  AreaTeks,
  Tombol,
  Lencana,
  Modal,
  Field,
  KeadaanKosong,
  type Kolom,
} from '../components/Dasar';
import type { KategoriBiaya } from '@shared/tipe';

interface BarisBiaya {
  id: number;
  tanggal: string;
  kategori_biaya_id: number;
  kategori_nama: string;
  kategori_tipe: 'otomatis' | 'manual';
  nominal: number;
  keterangan: string | null;
  sumber: 'otomatis' | 'manual';
  foto_nota: string | null;
  periode: string | null;
  pesanan_id: number | null;
  pembelian_id: number | null;
  dibuat_oleh: number | null;
  dibuat_oleh_nama: string | null;
  kode_pesanan: string | null;
  nomor_nota: string | null;
}

interface RingkasKategori {
  id: number;
  nama: string;
  tipe: 'otomatis' | 'manual';
  jumlah: number;
  total: number;
}

interface BarisKomisi {
  id: number;
  nama_penerima: string;
  peran: 'teknisi' | 'kurir' | 'dropper';
  jumlah: number;
  keterangan: string | null;
  status: 'draf' | 'dicatat_erp';
  biaya_id: number | null;
}

interface GrupKomisi {
  periode: string;
  total: number;
  total_draf: number;
  jumlah_baris: number;
  jumlah_draf: number;
  status: 'draf' | 'dicatat_erp' | 'campuran';
  baris: BarisKomisi[];
}

interface ResponBiaya {
  kpi: { total: number; totalOtomatis: number; totalManual: number; jumlahBaris: number };
  perKategori: RingkasKategori[];
  data: BarisBiaya[];
  total: number;
  kategori: KategoriBiaya[];
  komisi: GrupKomisi[];
}

const LABEL_PERAN: Record<BarisKomisi['peran'], string> = {
  teknisi: 'Teknisi',
  kurir: 'Kurir',
  dropper: 'Dropper',
};

function formatTgl(d: Date): string {
  const tahun = d.getFullYear();
  const bulan = String(d.getMonth() + 1).padStart(2, '0');
  const hari = String(d.getDate()).padStart(2, '0');
  return `${tahun}-${bulan}-${hari}`;
}

/** Hari terakhir periode YYYY-MM, untuk ditampilkan di konfirmasi komisi. */
function akhirPeriode(periode: string): string {
  const cocok = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(periode);
  if (!cocok) return periode;
  const hari = new Date(Date.UTC(Number(cocok[1]), Number(cocok[2]), 0)).getUTCDate();
  return `${periode}-${String(hari).padStart(2, '0')}`;
}

export function HalamanBiaya() {
  const { pengguna } = useAuth();

  const [dari, setDari] = useState('');
  const [sampai, setSampai] = useState('');
  const [kategoriFilter, setKategoriFilter] = useState('0');
  const [sumber, setSumber] = useState<'semua' | 'otomatis' | 'manual'>('semua');
  const [presetAktif, setPresetAktif] = useState('semua');

  const [memuat, setMemuat] = useState(true);
  const [galat, setGalat] = useState<string | null>(null);
  const [dataApi, setDataApi] = useState<ResponBiaya | null>(null);
  const [pesanSukses, setPesanSukses] = useState<string | null>(null);

  // Form biaya manual
  const [formTerbuka, setFormTerbuka] = useState(false);
  const [fTanggal, setFTanggal] = useState(formatTgl(new Date()));
  const [fKategori, setFKategori] = useState('');
  const [fNominal, setFNominal] = useState('');
  const [fKeterangan, setFKeterangan] = useState('');
  const [fFotoNota, setFFotoNota] = useState('');
  const [galatForm, setGalatForm] = useState<Record<string, string>>({});
  const [mengirim, setMengirim] = useState(false);

  // Proses komisi
  const [konfirmasiKomisi, setKonfirmasiKomisi] = useState<GrupKomisi | null>(null);
  const [memprosesKomisi, setMemprosesKomisi] = useState(false);
  const [galatKomisi, setGalatKomisi] = useState<string | null>(null);

  const muatData = async (
    filterDari = dari,
    filterSampai = sampai,
    filterKategori = kategoriFilter,
    filterSumber = sumber,
  ) => {
    setMemuat(true);
    setGalat(null);
    try {
      const q = new URLSearchParams();
      if (filterDari) q.set('dari', filterDari);
      if (filterSampai) q.set('sampai', filterSampai);
      if (filterKategori !== '0') q.set('kategori', filterKategori);
      if (filterSumber !== 'semua') q.set('sumber', filterSumber);
      q.set('limit', '200');
      const res = await api.get<ResponBiaya>(`/erp/biaya?${q.toString()}`);
      setDataApi(res);
    } catch (err) {
      setGalat(err instanceof Error ? err.message : 'Gagal memuat data biaya.');
    } finally {
      setMemuat(false);
    }
  };

  useEffect(() => {
    muatData('', '', '0', 'semua');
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
    muatData(d, s, kategoriFilter, sumber);
  };

  const tanganiFilter = (e: React.FormEvent) => {
    e.preventDefault();
    setPresetAktif('kustom');
    muatData(dari, sampai, kategoriFilter, sumber);
  };

  const bukaForm = () => {
    const manual = (dataApi?.kategori ?? []).filter((k) => k.tipe === 'manual');
    setFTanggal(formatTgl(new Date()));
    setFKategori(manual.length > 0 ? String(manual[0].id) : '');
    setFNominal('');
    setFKeterangan('');
    setFFotoNota('');
    setGalatForm({});
    setPesanSukses(null);
    setFormTerbuka(true);
  };

  const simpanManual = async (e: React.FormEvent) => {
    e.preventDefault();
    const salah: Record<string, string> = {};
    if (!fTanggal) salah.tanggal = 'Tanggal wajib diisi.';
    if (!fKategori) salah.kategori_biaya_id = 'Kategori wajib dipilih.';
    const nominal = Number(fNominal);
    if (fNominal.trim() === '' || !Number.isSafeInteger(nominal) || nominal < 0) {
      salah.nominal = 'Nominal harus bilangan bulat rupiah dan tidak boleh negatif.';
    }
    if (Object.keys(salah).length > 0) {
      setGalatForm(salah);
      return;
    }

    setMengirim(true);
    setGalatForm({});
    try {
      await api.post('/erp/biaya', {
        tanggal: fTanggal,
        kategori_biaya_id: Number(fKategori),
        nominal,
        keterangan: fKeterangan,
        foto_nota: fFotoNota,
      });
      setFormTerbuka(false);
      setPesanSukses('Biaya manual berhasil dicatat.');
      await muatData();
    } catch (err) {
      setGalatForm({ umum: err instanceof GalatApi ? err.message : 'Gagal menyimpan biaya.' });
    } finally {
      setMengirim(false);
    }
  };

  const prosesKomisi = async () => {
    if (!konfirmasiKomisi) return;
    setMemprosesKomisi(true);
    setGalatKomisi(null);
    try {
      const r = await api.post<{ pesan: string }>('/erp/biaya/komisi', { periode: konfirmasiKomisi.periode });
      setKonfirmasiKomisi(null);
      setPesanSukses(r.pesan);
      await muatData();
    } catch (err) {
      setGalatKomisi(err instanceof GalatApi ? err.message : 'Gagal memproses komisi.');
    } finally {
      setMemprosesKomisi(false);
    }
  };

  const kolom: Kolom<BarisBiaya>[] = [
    {
      kunci: 'tanggal',
      judul: 'Tanggal',
      render: (b) => <span className="whitespace-nowrap font-mono text-xs">{b.tanggal}</span>,
    },
    {
      kunci: 'kategori',
      judul: 'Kategori',
      render: (b) => (
        <div className="min-w-[150px]">
          <p className="font-medium">{b.kategori_nama}</p>
          {b.periode && <p className="text-[10px] text-konfy-arang/60">Periode {b.periode}</p>}
        </div>
      ),
    },
    {
      kunci: 'keterangan',
      judul: 'Keterangan',
      render: (b) => (
        <div className="min-w-[180px] max-w-[320px]">
          <p className="text-sm">{b.keterangan ?? <span className="text-konfy-arang/40">—</span>}</p>
          {b.kode_pesanan && <p className="text-[10px] text-konfy-arang/60">Pesanan: {b.kode_pesanan}</p>}
          {b.nomor_nota && <p className="text-[10px] text-konfy-arang/60">Nota: {b.nomor_nota}</p>}
        </div>
      ),
    },
    {
      kunci: 'sumber',
      judul: 'Sumber',
      render: (b) =>
        b.sumber === 'otomatis' ? <Lencana warna="biru">Otomatis</Lencana> : <Lencana warna="teal">Manual</Lencana>,
    },
    {
      kunci: 'nominal',
      judul: 'Nominal',
      rataKanan: true,
      render: (b) => <span className="whitespace-nowrap font-semibold">{formatRupiah(b.nominal)}</span>,
    },
    {
      kunci: 'nota',
      judul: 'Nota',
      render: (b) =>
        b.foto_nota ? (
          <span className="block max-w-[160px] truncate text-xs text-konfy-arang/70" title={b.foto_nota}>
            {b.foto_nota}
          </span>
        ) : (
          <span className="text-konfy-arang/40">—</span>
        ),
    },
    {
      kunci: 'dibuat_oleh',
      judul: 'Dicatat oleh',
      render: (b) => (
        <span className="whitespace-nowrap text-xs text-konfy-arang/70">
          {b.dibuat_oleh_nama ?? (b.sumber === 'otomatis' ? 'Sistem' : '—')}
        </span>
      ),
    },
  ];

  const kolomKomisi: Kolom<BarisKomisi>[] = [
    {
      kunci: 'nama',
      judul: 'Penerima',
      render: (b) => <span className="font-medium">{b.nama_penerima}</span>,
    },
    {
      kunci: 'peran',
      judul: 'Peran',
      render: (b) => <span className="text-xs">{LABEL_PERAN[b.peran]}</span>,
    },
    {
      kunci: 'jumlah',
      judul: 'Jumlah',
      rataKanan: true,
      render: (b) => <span className="whitespace-nowrap font-semibold">{formatRupiah(b.jumlah)}</span>,
    },
    {
      kunci: 'status',
      judul: 'Status',
      render: (b) =>
        b.status === 'draf' ? (
          <Lencana warna="kuning">Draf</Lencana>
        ) : (
          <div className="space-y-0.5">
            <Lencana warna="hijau">Dicatat ERP</Lencana>
            {b.biaya_id && <p className="text-[10px] text-konfy-arang/60">Biaya #{b.biaya_id}</p>}
          </div>
        ),
    },
  ];

  const kpi = dataApi?.kpi;
  const kategoriManual = (dataApi?.kategori ?? []).filter((k) => k.tipe === 'manual');

  return (
    <div className="space-y-6">
      <JudulHalaman
        judul="Biaya Operasional"
        deskripsi="Komisi, biaya garansi, dan pembelian alat tercatat otomatis. Iklan, lain-lain, dan pembelian alat bisa dicatat manual beserta keterangan nota. Pembelian bahan tidak masuk biaya — bahan menjadi HPP saat dipakai."
        aksi={
          <Tombol varian="utama" onClick={bukaForm}>
            Catat Biaya Manual
          </Tombol>
        }
      />

      {pesanSukses && (
        <div className="flex items-start justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
          <span>{pesanSukses}</span>
          <button
            type="button"
            onClick={() => setPesanSukses(null)}
            className="rounded px-1 text-lg leading-none text-emerald-700 hover:bg-emerald-100"
            aria-label="Tutup pesan"
          >
            ×
          </button>
        </div>
      )}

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
            Total baris: <strong>{dataApi?.total ?? 0}</strong> biaya
          </div>
        </div>

        <form
          onSubmit={tanganiFilter}
          className="grid grid-cols-1 gap-3 border-t border-konfy-gading pt-2 sm:grid-cols-2 lg:grid-cols-5"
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
          <Field label="Kategori">
            <Pilihan
              value={kategoriFilter}
              onChange={(e) => {
                setKategoriFilter(e.target.value);
                muatData(dari, sampai, e.target.value, sumber);
              }}
            >
              <option value="0">Semua Kategori</option>
              {(dataApi?.kategori ?? []).map((k) => (
                <option key={k.id} value={k.id}>
                  {k.nama}
                </option>
              ))}
            </Pilihan>
          </Field>
          <Field label="Sumber">
            <Pilihan
              value={sumber}
              onChange={(e) => {
                const s = e.target.value as typeof sumber;
                setSumber(s);
                muatData(dari, sampai, kategoriFilter, s);
              }}
            >
              <option value="semua">Semua Sumber</option>
              <option value="otomatis">Otomatis</option>
              <option value="manual">Manual</option>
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
          <KartuAngka label="Total Biaya" nilai={formatRupiah(kpi.total)} catatan={`${kpi.jumlahBaris} baris`} />
          <KartuAngka label="Otomatis" nilai={formatRupiah(kpi.totalOtomatis)} catatan="Komisi, garansi, alat" />
          <KartuAngka label="Manual" nilai={formatRupiah(kpi.totalManual)} catatan="Iklan, lain-lain, alat" />
          <KartuAngka
            label="Kategori Terpakai"
            nilai={`${dataApi?.perKategori.length ?? 0}`}
            catatan="Kategori dengan biaya"
          />
        </div>
      )}

      {/* Rincian per kategori */}
      {dataApi && dataApi.perKategori.length > 0 && (
        <Kartu judul="Rincian per Kategori">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {dataApi.perKategori.map((k) => (
              <div
                key={k.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-konfy-gading bg-konfy-krem/40 px-3 py-2"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{k.nama}</p>
                  <p className="text-[10px] uppercase tracking-wide text-konfy-arang/60">{k.jumlah} baris</p>
                </div>
                <span className="whitespace-nowrap text-sm font-bold text-konfy-teal">{formatRupiah(k.total)}</span>
              </div>
            ))}
          </div>
        </Kartu>
      )}

      {/* Panel komisi bulanan */}
      <Kartu judul="Komisi Bulanan">
        <p className="mb-3 text-xs text-konfy-arang/70">
          Setiap periode diproses menjadi satu baris biaya per kategori komisi, dengan tanggal = hari terakhir periode.
          Baris yang sudah tercatat tidak diproses ulang; draf yang masuk belakangan tetap bisa diproses.
        </p>

        {galatKomisi && (
          <div className="mb-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{galatKomisi}</div>
        )}

        {!dataApi || dataApi.komisi.length === 0 ? (
          <KeadaanKosong pesan="Belum ada data komisi staff." />
        ) : (
          <div className="space-y-3">
            {dataApi.komisi.map((g) => (
              <div key={g.periode} className="rounded-xl border border-konfy-gading">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-konfy-gading bg-konfy-krem/40 px-3 py-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-konfy-teal">{g.periode}</span>
                    {g.status === 'draf' && <Lencana warna="kuning">Draf</Lencana>}
                    {g.status === 'dicatat_erp' && <Lencana warna="hijau">Sudah dicatat ERP</Lencana>}
                    {g.status === 'campuran' && <Lencana warna="kuning">Draf sisa</Lencana>}
                    <span className="text-xs text-konfy-arang/70">
                      {g.jumlah_baris} baris · {formatRupiah(g.total)}
                    </span>
                    {g.status === 'campuran' && (
                      <span className="text-xs text-konfy-arang/60">
                        ({g.jumlah_draf} draf · {formatRupiah(g.total_draf)} belum dicatat)
                      </span>
                    )}
                  </div>
                  {g.jumlah_draf > 0 && (
                    <Tombol
                      varian="utama"
                      className="min-h-[32px] px-3 py-1.5 text-xs"
                      onClick={() => {
                        setGalatKomisi(null);
                        setKonfirmasiKomisi(g);
                      }}
                    >
                      Proses Komisi Bulanan
                    </Tombol>
                  )}
                  {g.jumlah_draf === 0 && (
                    <span className="text-xs text-konfy-arang/60">Terkunci — tidak ada draf tersisa</span>
                  )}
                </div>
                <div className="p-3">
                  <Tabel kolom={kolomKomisi} data={g.baris} kunciBaris={(b) => b.id} kosong="Tidak ada baris komisi." />
                </div>
              </div>
            ))}
          </div>
        )}
      </Kartu>

      {/* Daftar biaya */}
      <Kartu judul="Daftar Biaya">
        {galat && <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">{galat}</div>}
        {memuat ? (
          <div className="py-12 text-center text-sm text-konfy-arang/60">
            <div className="mb-2 inline-block h-6 w-6 animate-spin rounded-full border-2 border-konfy-teal border-t-transparent"></div>
            <p>Memuat data biaya...</p>
          </div>
        ) : (
          <Tabel
            kolom={kolom}
            data={dataApi?.data ?? []}
            kunciBaris={(b) => b.id}
            kosong="Tidak ada biaya pada rentang, kategori, dan sumber yang dipilih."
          />
        )}
      </Kartu>

      {/* Modal form manual */}
      {formTerbuka && (
        <Modal judul="Catat Biaya Manual" tutup={() => setFormTerbuka(false)}>
          <form onSubmit={simpanManual} className="space-y-3">
            {galatForm.umum && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{galatForm.umum}</div>
            )}

            <Field label="Tanggal" galat={galatForm.tanggal}>
              <Input type="date" value={fTanggal} onChange={(e) => setFTanggal(e.target.value)} required />
            </Field>

            <Field label="Kategori" galat={galatForm.kategori_biaya_id} bantuan="Hanya kategori bertipe manual.">
              <Pilihan value={fKategori} onChange={(e) => setFKategori(e.target.value)} required>
                {kategoriManual.length === 0 && <option value="">Tidak ada kategori manual</option>}
                {kategoriManual.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.nama}
                  </option>
                ))}
              </Pilihan>
            </Field>

            <Field label="Nominal (Rp)" galat={galatForm.nominal} bantuan="Bilangan bulat rupiah, tanpa titik/koma.">
              <Input
                type="number"
                min={0}
                step={1}
                inputMode="numeric"
                value={fNominal}
                onChange={(e) => setFNominal(e.target.value)}
                placeholder="0"
                required
              />
            </Field>

            <Field label="Keterangan" bantuan="Opsional, maksimal 500 karakter.">
              <AreaTeks value={fKeterangan} onChange={(e) => setFKeterangan(e.target.value)} maxLength={500} />
            </Field>

            <Field
              label="Foto Nota"
              bantuan="Opsional. Isi alamat/path foto nota sebagai teks — tidak ada unggah berkas di tahap ini."
            >
              <Input
                type="text"
                value={fFotoNota}
                onChange={(e) => setFFotoNota(e.target.value)}
                maxLength={500}
                placeholder="contoh: nota/2026-11/iklan-instagram.jpg"
              />
            </Field>

            <p className="text-xs text-konfy-arang/60">Dicatat oleh: {pengguna?.nama ?? '—'}</p>

            <div className="flex flex-wrap justify-end gap-2 border-t border-konfy-gading pt-3">
              <Tombol type="button" varian="sekunder" onClick={() => setFormTerbuka(false)} disabled={mengirim}>
                Batal
              </Tombol>
              <Tombol type="submit" varian="utama" disabled={mengirim}>
                {mengirim ? 'Menyimpan…' : 'Simpan Biaya'}
              </Tombol>
            </div>
          </form>
        </Modal>
      )}

      {/* Modal konfirmasi komisi */}
      {konfirmasiKomisi && (
        <Modal judul={`Proses Komisi ${konfirmasiKomisi.periode}`} tutup={() => setKonfirmasiKomisi(null)}>
          <div className="space-y-3 text-sm">
            <p>
              Akan dibuat <strong>biaya otomatis</strong> untuk periode{' '}
              <strong>{konfirmasiKomisi.periode}</strong> dengan tanggal{' '}
              <strong>{akhirPeriode(konfirmasiKomisi.periode)}</strong> (hari terakhir periode).
            </p>
            <div className="rounded-lg border border-konfy-gading bg-konfy-krem/40 p-3">
              <div className="flex items-center justify-between">
                <span>Baris draf yang diproses</span>
                <strong>{konfirmasiKomisi.jumlah_draf} baris</strong>
              </div>
              <div className="mt-1 flex items-center justify-between">
                <span>Total draf</span>
                <strong className="text-konfy-teal">{formatRupiah(konfirmasiKomisi.total_draf)}</strong>
              </div>
            </div>
            <p className="text-xs text-konfy-arang/70">
              Hanya baris berstatus <strong>draf</strong> yang diubah menjadi <strong>dicatat_erp</strong>. Baris
              yang sudah tercatat di ERP tidak disentuh.
              {konfirmasiKomisi.jumlah_draf === konfirmasiKomisi.jumlah_baris
                ? ' Setelah diproses tidak ada draf tersisa untuk periode ini.'
                : ` Masih ada ${konfirmasiKomisi.jumlah_baris - konfirmasiKomisi.jumlah_draf} baris yang sudah tercatat dan akan dibiarkan.`}
            </p>

            {galatKomisi && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{galatKomisi}</div>
            )}

            <div className="flex flex-wrap justify-end gap-2 border-t border-konfy-gading pt-3">
              <Tombol varian="sekunder" onClick={() => setKonfirmasiKomisi(null)} disabled={memprosesKomisi}>
                Batal
              </Tombol>
              <Tombol varian="utama" onClick={prosesKomisi} disabled={memprosesKomisi}>
                {memprosesKomisi ? 'Memproses…' : 'Proses Sekarang'}
              </Tombol>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
