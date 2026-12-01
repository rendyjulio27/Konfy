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

// ---- Tipe dari server (mirror src/server/erp/margin.ts) -------------------------

interface BahanResep {
  bahan_id: number;
  kode: string;
  nama: string;
  jenis: 'cair' | 'satuan';
  satuan: string;
  takaran: number;
  harga_per_satuan: number;
  nilai: number;
  status_data: 'contoh' | 'final';
}

type StatusMargin = 'di_atas' | 'di_bawah' | 'tepat' | 'belum_target' | 'resep_kosong';

interface BarisMargin {
  layanan_id: number;
  kode: string;
  nama: string;
  harga: number;
  pasang_per_unit: number;
  ada_resep: boolean;
  hpp_standar: number | null;
  margin_standar_persen: number | null;
  hpp_aktual: number | null;
  jumlah_pesanan_aktual: number;
  target_persen: number | null;
  target_status_data: 'contoh' | 'final' | null;
  status_margin: StatusMargin;
  harga_minimum: number | null;
  harga_minimum_tidak_mungkin: boolean;
  ada_bahan_contoh: boolean;
  resep: BahanResep[];
}

interface ResponMargin {
  data: BarisMargin[];
  jumlahDiBawahTarget: number;
}

interface SimulasiMargin {
  layanan_id: number;
  harga_baru: number;
  hpp_standar: number;
  margin_baru_persen: number;
  harga_minimum: number | null;
  harga_minimum_tidak_mungkin: boolean;
  target_persen: number | null;
}

// ---- Helper tampilan -------------------------------------------------------

function formatPersen(nilai: number | null): string {
  if (nilai === null) return '—';
  return `${nilai.toFixed(1).replace('.', ',')}%`;
}

function labelStatusMargin(status: StatusMargin, target: number | null): string {
  if (status === 'resep_kosong') return 'Resep belum diisi';
  if (status === 'belum_target') return 'Target belum diisi';
  if (status === 'tepat') return `Tepat target ${formatPersen(target)}`;
  if (status === 'di_atas') return `Di atas target ${formatPersen(target)}`;
  return `Di bawah target ${formatPersen(target)}`;
}

function warnaStatusMargin(status: StatusMargin): 'hijau' | 'merah' | 'kuning' | 'abu' {
  if (status === 'di_atas' || status === 'tepat') return 'hijau';
  if (status === 'di_bawah') return 'merah';
  if (status === 'belum_target') return 'kuning';
  return 'abu';
}

// ---- Komponen panel per layanan -------------------------------------------

function PanelLayanan({
  baris,
  onTargetDisimpan,
}: {
  baris: BarisMargin;
  onTargetDisimpan: () => void;
}) {
  const [buka, setBuka] = useState(false);
  const [inputTarget, setInputTarget] = useState(
    baris.target_persen !== null ? String(baris.target_persen) : '',
  );
  const [inputHarga, setInputHarga] = useState('');
  const [simulasi, setSimulasi] = useState<SimulasiMargin | null>(null);
  const [memuatSim, setMemuatSim] = useState(false);
  const [memuatTarget, setMemuatTarget] = useState(false);
  const [galatTarget, setGalatTarget] = useState<string | null>(null);
  const [galatSim, setGalatSim] = useState<string | null>(null);
  const [suksesTarget, setSuksesTarget] = useState<string | null>(null);

  const simpanTarget = async () => {
    const teks = inputTarget.trim();
    if (teks === '') {
      setGalatTarget('Target wajib diisi.');
      return;
    }
    const nilai = Number(teks);
    if (isNaN(nilai) || nilai < 0 || nilai > 100) {
      setGalatTarget('Target harus angka 0–100.');
      return;
    }
    setMemuatTarget(true);
    setGalatTarget(null);
    setSuksesTarget(null);
    try {
      await api.put(`/erp/margin/${baris.layanan_id}/target`, { target_persen: nilai });
      setSuksesTarget(`Target ${nilai}% berhasil disimpan (status_data = final).`);
      onTargetDisimpan();
    } catch (err) {
      setGalatTarget(err instanceof Error ? err.message : 'Gagal menyimpan target.');
    } finally {
      setMemuatTarget(false);
    }
  };

  const jalankanSimulasi = async () => {
    const teks = inputHarga.trim();
    if (teks === '') {
      setGalatSim('Harga baru wajib diisi.');
      return;
    }
    const harga = Number(teks);
    if (!Number.isInteger(harga) || harga <= 0) {
      setGalatSim(
        harga === 0
          ? 'Harga 0 tidak valid — margin tidak terdefinisi untuk harga nol.'
          : 'Harga baru harus bilangan bulat positif.',
      );
      return;
    }
    setMemuatSim(true);
    setGalatSim(null);
    setSimulasi(null);
    try {
      const hasil = await api.post<SimulasiMargin>(
        `/erp/margin/${baris.layanan_id}/simulasi`,
        { harga_baru: harga },
      );
      setSimulasi(hasil);
    } catch (err) {
      setGalatSim(err instanceof Error ? err.message : 'Gagal menghitung simulasi.');
    } finally {
      setMemuatSim(false);
    }
  };

  return (
    <div className="rounded-xl border border-konfy-gading bg-white shadow-sm">
      {/* Header baris */}
      <button
        type="button"
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-konfy-krem/30"
        onClick={() => setBuka((b) => !b)}
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-konfy-teal">{baris.nama}</span>
          {baris.pasang_per_unit > 1 && (
            <Lencana warna="biru">{baris.pasang_per_unit} pasang/unit</Lencana>
          )}
          {baris.ada_bahan_contoh && (
            <Lencana warna="kuning">Data contoh</Lencana>
          )}
        </div>
        <div className="flex flex-shrink-0 items-center gap-3">
          <span className="hidden text-sm text-konfy-arang/70 sm:block">
            {formatRupiah(baris.harga)}
          </span>
          <Lencana warna={warnaStatusMargin(baris.status_margin)}>
            {labelStatusMargin(baris.status_margin, baris.target_persen)}
          </Lencana>
          <span className="text-konfy-arang/50">{buka ? '▲' : '▼'}</span>
        </div>
      </button>

      {buka && (
        <div className="border-t border-konfy-gading px-4 pb-4 pt-3 space-y-4">

          {/* Kartu angka utama */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-lg bg-konfy-krem/40 p-3">
              <p className="text-xs text-konfy-kayu font-medium uppercase tracking-wide">Harga Jual</p>
              <p className="mt-1 text-lg font-bold text-konfy-teal">{formatRupiah(baris.harga)}</p>
              <p className="text-xs text-konfy-arang/60">per unit layanan</p>
            </div>
            <div className="rounded-lg bg-konfy-krem/40 p-3">
              <p className="text-xs text-konfy-kayu font-medium uppercase tracking-wide">HPP Standar</p>
              <p className="mt-1 text-lg font-bold">
                {baris.hpp_standar !== null ? formatRupiah(baris.hpp_standar) : '—'}
              </p>
              <p className="text-xs text-konfy-arang/60">
                {baris.hpp_standar !== null
                  ? `dari resep${baris.pasang_per_unit > 1 ? ` × ${baris.pasang_per_unit} pasang` : ''}`
                  : 'Resep belum diisi'}
              </p>
            </div>
            <div className="rounded-lg bg-konfy-krem/40 p-3">
              <p className="text-xs text-konfy-kayu font-medium uppercase tracking-wide">Margin Standar</p>
              <p
                className={`mt-1 text-lg font-bold ${
                  baris.status_margin === 'di_bawah'
                    ? 'text-red-600'
                    : baris.status_margin === 'di_atas' || baris.status_margin === 'tepat'
                      ? 'text-emerald-600'
                      : ''
                }`}
              >
                {baris.ada_resep ? formatPersen(baris.margin_standar_persen) : 'Resep belum diisi'}
              </p>
              <p className="text-xs text-konfy-arang/60">
                target: {baris.target_persen !== null ? formatPersen(baris.target_persen) : 'belum diisi'}
                {baris.target_status_data === 'contoh' && ' ⚠ contoh'}
              </p>
            </div>
            <div className="rounded-lg bg-konfy-krem/40 p-3">
              <p className="text-xs text-konfy-kayu font-medium uppercase tracking-wide">HPP Aktual Rata-rata</p>
              <p className="mt-1 text-lg font-bold">
                {baris.hpp_aktual !== null ? formatRupiah(baris.hpp_aktual) : '—'}
              </p>
              <p className="text-xs text-konfy-arang/60">
                {baris.jumlah_pesanan_aktual > 0
                  ? `${baris.jumlah_pesanan_aktual} pesanan 1-layanan`
                  : 'Belum ada data pesanan'}
                {baris.pasang_per_unit > 1 ? ' · per paket' : ''}
              </p>
            </div>
          </div>

          {/* Info harga minimum */}
          {baris.hpp_standar !== null && baris.target_persen !== null && (
            <div className="rounded-lg border border-konfy-gading bg-konfy-krem/30 p-3 text-sm">
              <span className="font-medium text-konfy-arang">
                Harga minimum agar mencapai target {formatPersen(baris.target_persen)}:
              </span>{' '}
              {baris.harga_minimum_tidak_mungkin ? (
                <span className="font-bold text-red-600">
                  Tidak mungkin dicapai (target 100% tidak bisa dipenuhi dengan harga apapun)
                </span>
              ) : (
                <>
                  <span className="font-bold text-konfy-teal">
                    {baris.harga_minimum !== null ? formatRupiah(baris.harga_minimum) : '—'}
                  </span>
                  <span className="ml-2 text-xs text-konfy-arang/60">(= HPP ÷ (1 − target%))</span>
                </>
              )}
            </div>
          )}

          {/* Resep bahan */}
          {baris.resep.length > 0 ? (
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-konfy-kayu">
                Resep Bahan (per pasang)
              </p>
              <div className="overflow-x-auto rounded-lg border border-konfy-gading">
                <table className="min-w-full text-sm">
                  <thead className="bg-konfy-gading/60 text-xs uppercase tracking-wide text-konfy-arang">
                    <tr>
                      <th className="px-3 py-2 text-left font-semibold">Bahan</th>
                      <th className="px-3 py-2 text-right font-semibold">Takaran</th>
                      <th className="px-3 py-2 text-right font-semibold">Modal/Satuan</th>
                      <th className="px-3 py-2 text-right font-semibold">Nilai/Pasang</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-konfy-gading bg-white">
                    {baris.resep.map((b) => (
                      <tr key={b.bahan_id}>
                        <td className="px-3 py-2">
                          {b.nama}{' '}
                          {b.status_data === 'contoh' && (
                            <Lencana warna="kuning">contoh</Lencana>
                          )}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          {b.takaran} {b.satuan}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          {formatRupiah(b.harga_per_satuan)}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums font-medium">
                          {formatRupiah(b.nilai)}
                        </td>
                      </tr>
                    ))}
                    {baris.pasang_per_unit > 1 && (
                      <tr className="bg-konfy-krem/30">
                        <td colSpan={3} className="px-3 py-2 text-xs text-konfy-arang/70">
                          × {baris.pasang_per_unit} pasang → HPP per unit (paket)
                        </td>
                        <td className="px-3 py-2 text-right font-bold">
                          {baris.hpp_standar !== null ? formatRupiah(baris.hpp_standar) : '—'}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="rounded-lg border border-dashed border-konfy-pasir p-4 text-center text-sm text-konfy-arang/60">
              Resep bahan belum diisi. Isi lewat modul SCM → Resep per Layanan.
            </div>
          )}

          {/* Form ubah target */}
          <div className="rounded-lg border border-konfy-gading p-3">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-konfy-kayu">Ubah Target Margin</p>
            <div className="flex flex-wrap items-end gap-2">
              <Field label="Target (%)">
                <Input
                  type="number"
                  min={0}
                  max={100}
                  step={0.1}
                  value={inputTarget}
                  onChange={(e) => {
                    setInputTarget(e.target.value);
                    setGalatTarget(null);
                    setSuksesTarget(null);
                  }}
                  className="w-28"
                  placeholder="0–100"
                />
              </Field>
              <Tombol
                varian="utama"
                onClick={simpanTarget}
                disabled={memuatTarget}
                className="mb-0.5"
              >
                {memuatTarget ? 'Menyimpan…' : 'Simpan'}
              </Tombol>
            </div>
            {galatTarget && (
              <p className="mt-1 text-xs text-red-600">{galatTarget}</p>
            )}
            {suksesTarget && (
              <p className="mt-1 text-xs text-emerald-700">{suksesTarget}</p>
            )}
            <p className="mt-1 text-xs text-konfy-arang/60">
              Menyimpan akan mengubah status_data menjadi 'final'.
            </p>
          </div>

          {/* Simulasi harga baru — hanya tampil jika ada resep */}
          {baris.ada_resep && (
            <div className="rounded-lg border border-konfy-gading p-3">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-konfy-kayu">Simulasi Harga Baru</p>
              <div className="flex flex-wrap items-end gap-2">
                <Field label="Harga baru (Rp)" bantuan="Harus > 0">
                  <Input
                    type="number"
                    min={1}
                    step={1000}
                    value={inputHarga}
                    onChange={(e) => {
                      setInputHarga(e.target.value);
                      setGalatSim(null);
                    }}
                    className="w-36"
                    placeholder="mis. 40000"
                  />
                </Field>
                <Tombol
                  varian="sekunder"
                  onClick={jalankanSimulasi}
                  disabled={memuatSim}
                  className="mb-0.5"
                >
                  {memuatSim ? 'Menghitung…' : 'Hitung'}
                </Tombol>
              </div>
              {galatSim && (
                <p className="mt-1 text-xs text-red-600">{galatSim}</p>
              )}
              {simulasi && (
                <div className="mt-3 rounded-lg bg-konfy-teal/5 p-3 text-sm space-y-1">
                  <p>
                    HPP standar: <strong>{formatRupiah(simulasi.hpp_standar)}</strong>
                  </p>
                  <p>
                    Margin dengan harga {formatRupiah(simulasi.harga_baru)}:{' '}
                    <strong
                      className={
                        simulasi.target_persen !== null &&
                        simulasi.margin_baru_persen < simulasi.target_persen
                          ? 'text-red-600'
                          : 'text-emerald-700'
                      }
                    >
                      {formatPersen(simulasi.margin_baru_persen)}
                    </strong>
                    {simulasi.target_persen !== null && (
                      <span className="ml-2 text-xs text-konfy-arang/60">
                        (target {formatPersen(simulasi.target_persen)})
                      </span>
                    )}
                  </p>
                  {simulasi.harga_minimum_tidak_mungkin ? (
                    <p className="text-red-600 font-medium">
                      Harga minimum: Tidak mungkin dicapai — target 100% tidak bisa dipenuhi dengan harga apapun.
                    </p>
                  ) : simulasi.harga_minimum !== null ? (
                    <p>
                      Harga minimum agar mencapai target:{' '}
                      <strong className="text-konfy-teal">
                        {formatRupiah(simulasi.harga_minimum)}
                      </strong>
                    </p>
                  ) : null}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ---- Halaman utama --------------------------------------------------------

export function HalamanMargin() {
  const [memuat, setMemuat] = useState(true);
  const [galat, setGalat] = useState<string | null>(null);
  const [data, setData] = useState<BarisMargin[]>([]);
  const [jumlahDiBawahTarget, setJumlahDiBawahTarget] = useState(0);

  const muatData = async () => {
    setMemuat(true);
    setGalat(null);
    try {
      const res = await api.get<ResponMargin>('/erp/margin');
      setData(res.data);
      setJumlahDiBawahTarget(res.jumlahDiBawahTarget);
    } catch (err) {
      setGalat(err instanceof Error ? err.message : 'Gagal memuat data margin.');
    } finally {
      setMemuat(false);
    }
  };

  useEffect(() => {
    muatData();
  }, []);

  return (
    <div className="space-y-6">
      <JudulHalaman
        judul="Margin per Layanan"
        deskripsi="HPP standar dari resep, HPP aktual rata-rata, margin %, target margin owner, dan simulasi harga. Klik nama layanan untuk membuka detail."
      />

      {/* Banner peringatan di bawah target */}
      {!memuat && jumlahDiBawahTarget > 0 && (
        <div className="rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-900">
          <p className="font-semibold">
            ⚠ {jumlahDiBawahTarget} layanan di bawah target margin — periksa penetapan harga.
          </p>
          <p className="mt-1 text-xs text-red-800/80">
            Margin standar dihitung dari HPP resep bahan × pasang per unit dibandingkan harga jual.
            Gunakan simulasi di tiap layanan untuk mencoba harga baru atau lihat harga minimum otomatis.
          </p>
        </div>
      )}

      {galat && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {galat}
        </div>
      )}

      {memuat ? (
        <div className="py-12 text-center text-sm text-konfy-arang/60">
          <div className="mb-2 inline-block h-6 w-6 animate-spin rounded-full border-2 border-konfy-teal border-t-transparent" />
          <p>Memuat data margin…</p>
        </div>
      ) : data.length === 0 ? (
        <KeadaanKosong pesan="Belum ada layanan aktif." />
      ) : (
        <div className="space-y-3">
          {data.map((baris) => (
            <PanelLayanan
              key={baris.layanan_id}
              baris={baris}
              onTargetDisimpan={muatData}
            />
          ))}
        </div>
      )}

      {/* Catatan metodologi */}
      {!memuat && data.length > 0 && (
        <Kartu judul="Cara Angka Ini Dihitung">
          <ul className="list-disc space-y-1.5 pl-5 text-sm text-konfy-arang/85">
            <li>
              <strong>HPP standar</strong> = SUM(takaran bahan × modal per satuan) per pasang × pasang per unit.
              Hanya bahan cair &amp; satuan. Paket Hemat (4 pasang/unit) dikalikan 4 otomatis.
              Pengali tingkat kotor nonaktif.
            </li>
            <li>
              <strong>HPP aktual</strong> = rata-rata HPP pesanan yang berisi TEPAT SATU layanan,
              dibagi jumlah unit layanan. Untuk Paket Hemat: HPP pesanan ÷ 1 unit = HPP per paket,
              sebanding dengan HPP standar 11.456. Tampil "—" jika belum ada data.
            </li>
            <li>
              <strong>Margin standar</strong> = (harga − HPP standar) ÷ harga. Dibandingkan dengan target owner.
              Layanan tanpa resep tampil "Resep belum diisi" (bukan margin 100%).
            </li>
            <li>
              <strong>Harga minimum</strong> = CEIL(HPP standar ÷ (1 − target%)). Pembulatan ke atas agar margin
              tidak kurang dari target. Target 100% tidak mungkin dicapai dengan harga apapun (akan ditampilkan
              pesan "Tidak mungkin dicapai").
            </li>
            <li>
              <strong>Simulasi</strong>: masukkan harga baru (harus &gt; 0) untuk melihat margin yang dihasilkan.
              Harga 0 ditolak karena margin tidak terdefinisi.
            </li>
            <li>
              Lencana <strong>"Data contoh"</strong>: takaran atau modal bahan masih bersifat contoh.
              Angka akan berubah setelah owner mengisi data final lewat SCM → Resep.
            </li>
          </ul>
        </Kartu>
      )}
    </div>
  );
}
