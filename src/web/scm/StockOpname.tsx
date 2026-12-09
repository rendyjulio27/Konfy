import { useEffect, useState } from 'react';
import { api } from '../api';
import type { Bahan, JenisBahan, StockOpname as OpnameDb } from '@shared/tipe';
import { AreaTeks, Field, Input, JudulHalaman, Kartu, Lencana, Pilihan, Tabel, Tombol, type Kolom } from '../components/Dasar';
import { formatJumlah, hariIni, KotakGalat, KotakInfo, pesanGalat, useMuat } from './umum';

interface BarisOpname extends OpnameDb {
  kode: string;
  nama: string;
  jenis: JenisBahan;
  satuan: string;
  nama_pengguna: string | null;
}
interface Respon {
  data: BarisOpname[];
  pilihan: Pick<Bahan, 'id' | 'kode' | 'nama' | 'jenis' | 'satuan' | 'stok'>[];
}
interface Analisis {
  stok_sistem: number;
  opname_terakhir: string | null;
  pemakaian_sistem: number;
  jumlah_resep: number;
}
interface HasilOpname extends Analisis {
  stok_fisik: number;
  selisih: number;
  dikoreksi: boolean;
  pemakaian_sebenarnya: number | null;
  persen_penyesuaian: number | null;
}

const angkaForm = (v: string) => (v.trim() === '' ? Number.NaN : Number(v.replace(',', '.')));
const persenTeks = (p: number) => `${p > 0 ? '+' : ''}${p.toLocaleString('id-ID', { maximumFractionDigits: 1 })}%`;

/**
 * /scm/opname : input sisa fisik, tampilkan selisih, dan saran takaran (BRIEF-SCM 4.5).
 * pemakaian sebenarnya = pemakaian menurut sistem − selisih (selisih = fisik − sistem).
 * Resep TIDAK diubah otomatis; owner yang memutuskan lewat halaman Resep.
 */
export function HalamanStockOpname() {
  const { data, memuat, galat, muat } = useMuat<Respon>('/scm/opname');
  const [bahanId, setBahanId] = useState('');
  const [tanggal, setTanggal] = useState(hariIni());
  const [fisik, setFisik] = useState('');
  const [koreksi, setKoreksi] = useState(true);
  const [catatan, setCatatan] = useState('');
  const [analisis, setAnalisis] = useState<Analisis | null>(null);
  const [hasil, setHasil] = useState<HasilOpname | null>(null);
  const [sibuk, setSibuk] = useState(false);
  const [galatForm, setGalatForm] = useState<string | null>(null);

  useEffect(() => {
    if (!bahanId && data?.pilihan[0]) setBahanId(String(data.pilihan[0].id));
  }, [data, bahanId]);
  useEffect(() => {
    setAnalisis(null);
    if (!bahanId) return;
    api
      .get<Analisis>(`/scm/opname/analisis/${bahanId}`)
      .then(setAnalisis)
      .catch(() => setAnalisis(null));
  }, [bahanId, data]);

  const bahan = data?.pilihan.find((b) => String(b.id) === bahanId);
  const nFisik = angkaForm(fisik);
  const selisih = analisis && Number.isFinite(nFisik) ? nFisik - analisis.stok_sistem : null;
  const sebenarnya = analisis && selisih !== null ? analisis.pemakaian_sistem - selisih : null;
  const persen = analisis && sebenarnya !== null && analisis.pemakaian_sistem > 0 ? ((sebenarnya - analisis.pemakaian_sistem) / analisis.pemakaian_sistem) * 100 : null;

  const simpan = async () => {
    setSibuk(true);
    setGalatForm(null);
    setHasil(null);
    try {
      const r = await api.post<HasilOpname>('/scm/opname', { bahan_id: Number(bahanId), tanggal, stok_fisik: fisik, koreksi, catatan });
      setHasil(r);
      setFisik('');
      setCatatan('');
      await muat();
    } catch (e) {
      setGalatForm(pesanGalat(e));
    } finally {
      setSibuk(false);
    }
  };

  const kolom: Kolom<BarisOpname>[] = [
    { kunci: 'tanggal', judul: 'Tanggal', render: (o) => <span className="whitespace-nowrap text-xs">{o.tanggal}</span> },
    { kunci: 'bahan', judul: 'Bahan', render: (o) => <span className="font-semibold">{o.nama}</span> },
    { kunci: 'sistem', judul: 'Sistem', rataKanan: true, render: (o) => `${formatJumlah(o.stok_sistem)} ${o.satuan}` },
    { kunci: 'fisik', judul: 'Fisik', rataKanan: true, render: (o) => `${formatJumlah(o.stok_fisik)} ${o.satuan}` },
    {
      kunci: 'selisih',
      judul: 'Selisih',
      rataKanan: true,
      render: (o) => <span className={o.selisih < 0 ? 'text-red-700' : o.selisih > 0 ? 'text-emerald-700' : ''}>{`${o.selisih > 0 ? '+' : ''}${formatJumlah(o.selisih)} ${o.satuan}`}</span>,
    },
    { kunci: 'koreksi', judul: 'Koreksi', render: (o) => (o.sudah_dikoreksi ? <Lencana warna="hijau">Stok disesuaikan</Lencana> : <Lencana>Hanya dicatat</Lencana>) },
    { kunci: 'oleh', judul: 'Oleh', render: (o) => <span className="text-xs">{o.nama_pengguna ?? '–'}</span> },
  ];

  return (
    <div className="space-y-4">
      <JudulHalaman judul="Stock Opname" deskripsi="Hitung sisa fisik bahan (saat wadah habis atau mingguan), bandingkan dengan catatan sistem, lalu sesuaikan stok. Selisih bahan cair dipakai untuk menilai apakah takaran resep sudah pas." />
      <KotakGalat pesan={galat} />

      <Kartu judul="Input Opname">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          <Field label="Bahan">
            <Pilihan value={bahanId} onChange={(e) => setBahanId(e.target.value)}>
              {(data?.pilihan ?? []).map((b) => (
                <option key={b.id} value={b.id}>
                  {b.nama} ({b.satuan})
                </option>
              ))}
            </Pilihan>
          </Field>
          <Field label="Tanggal">
            <Input type="date" value={tanggal} onChange={(e) => setTanggal(e.target.value)} />
          </Field>
          <Field label="Stok menurut sistem">
            <Input value={analisis ? `${formatJumlah(analisis.stok_sistem)} ${bahan?.satuan ?? ''}` : '…'} disabled />
          </Field>
          <Field label={`Stok fisik${bahan ? ` (${bahan.satuan})` : ''}`}>
            <Input inputMode="decimal" value={fisik} onChange={(e) => setFisik(e.target.value)} />
          </Field>
        </div>
        {selisih !== null && bahan && (
          <div className="mt-3 space-y-2">
            <KotakInfo warna={selisih === 0 ? 'teal' : 'kuning'}>
              Selisih: <strong>{`${selisih > 0 ? '+' : ''}${formatJumlah(selisih)} ${bahan.satuan}`}</strong>
              {selisih < 0 ? ' (fisik lebih sedikit dari catatan)' : selisih > 0 ? ' (fisik lebih banyak dari catatan)' : ' (cocok)'}
            </KotakInfo>
            {bahan.jenis === 'cair' && analisis && analisis.jumlah_resep > 0 && (
              <KotakInfo>
                Pemakaian menurut sistem sejak {analisis.opname_terakhir ? `opname ${analisis.opname_terakhir}` : 'awal pencatatan'}: <strong>{formatJumlah(analisis.pemakaian_sistem)} {bahan.satuan}</strong>.{' '}
                {sebenarnya !== null && (
                  <>
                    Pemakaian sebenarnya ≈ <strong>{formatJumlah(sebenarnya)} {bahan.satuan}</strong>
                    {persen !== null && Math.abs(persen) >= 0.05 && (
                      <>
                        {' '}
                        → takaran resep sebaiknya disesuaikan sekitar <strong>{persenTeks(persen)}</strong>.
                      </>
                    )}
                  </>
                )}{' '}
                Resep tidak diubah otomatis; ubah lewat halaman Resep per Layanan bila owner setuju.
              </KotakInfo>
            )}
          </div>
        )}
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Catatan (opsional)">
            <AreaTeks value={catatan} maxLength={300} onChange={(e) => setCatatan(e.target.value)} />
          </Field>
          <div className="space-y-3">
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-1" checked={koreksi} onChange={(e) => setKoreksi(e.target.checked)} />
              <span>
                <strong>Sesuaikan stok sistem</strong> menjadi stok fisik. Selisihnya dicatat di Kartu Stok sebagai "Stock Opname".
              </span>
            </label>
            <Tombol disabled={sibuk || !bahanId || !Number.isFinite(nFisik)} onClick={() => void simpan()} className="w-full">
              {sibuk ? 'Menyimpan…' : 'Simpan Opname'}
            </Tombol>
          </div>
        </div>
        <div className="mt-3">
          <KotakGalat pesan={galatForm} />
          {hasil && (
            <KotakInfo>
              Opname tersimpan. Selisih {formatJumlah(hasil.selisih)} {bahan?.satuan}
              {hasil.dikoreksi ? ', stok sudah disesuaikan.' : ', stok tidak diubah.'}
              {hasil.persen_penyesuaian !== null && Math.abs(hasil.persen_penyesuaian) >= 0.05 && ` Saran penyesuaian takaran: ${persenTeks(hasil.persen_penyesuaian)}.`}
            </KotakInfo>
          )}
        </div>
      </Kartu>

      <Kartu judul="Riwayat Opname">
        {memuat && !data ? <p className="py-8 text-center text-sm text-konfy-arang/60">Memuat…</p> : <Tabel kolom={kolom} data={data?.data ?? []} kunciBaris={(o) => o.id} kosong="Belum ada opname." />}
      </Kartu>
    </div>
  );
}
