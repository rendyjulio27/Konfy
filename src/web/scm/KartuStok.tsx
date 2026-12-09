import { useState } from 'react';
import { Link } from 'react-router-dom';
import { formatRupiah } from '@shared/uang';
import { JENIS_MUTASI, LABEL_JENIS_MUTASI, type Bahan, type JenisMutasi, type MutasiStok } from '@shared/tipe';
import { Field, Input, JudulHalaman, Kartu, KartuAngka, Lencana, Pilihan, Tabel, type Kolom } from '../components/Dasar';
import { formatJumlah, formatTarif, KotakGalat, useMuat } from './umum';

interface BarisKartu extends MutasiStok {
  kode_pesanan: string | null;
  nomor_nota: string | null;
  kode_produksi: string | null;
  nama_pengguna: string | null;
}
interface Respon {
  pilihan: Pick<Bahan, 'id' | 'kode' | 'nama' | 'jenis' | 'satuan' | 'aktif'>[];
  bahan: Bahan | null;
  data: BarisKartu[];
  ringkasan: { masuk: number; keluar: number; nilaiMasuk: number; nilaiKeluar: number; jumlahMutasi: number } | null;
}

const WARNA: Partial<Record<JenisMutasi, 'hijau' | 'merah' | 'biru' | 'kuning' | 'teal'>> = {
  pembelian: 'hijau',
  saldo_awal: 'hijau',
  produksi_masuk: 'teal',
  pemakaian_pesanan: 'merah',
  pemakaian_garansi: 'merah',
  produksi_keluar: 'biru',
  opname: 'kuning',
  pengembalian: 'hijau',
};

/** /scm/kartu-stok : riwayat keluar-masuk satu bahan, lengkap dengan sumbernya (BRIEF-SCM 4.6). */
export function HalamanKartuStok() {
  const [bahanId, setBahanId] = useState('');
  const [dari, setDari] = useState('');
  const [sampai, setSampai] = useState('');
  const [jenis, setJenis] = useState('');
  const q = new URLSearchParams();
  if (bahanId) q.set('bahan_id', bahanId);
  if (dari) q.set('dari', dari);
  if (sampai) q.set('sampai', sampai);
  if (jenis) q.set('jenis', jenis);
  const { data, memuat, galat } = useMuat<Respon>(`/scm/kartu-stok${q.toString() ? `?${q}` : ''}`);
  const b = data?.bahan;
  const satuan = b?.satuan ?? '';

  const sumber = (m: BarisKartu) => {
    if (m.kode_pesanan)
      return (
        <Link to={`/crm/detail?id=${m.pesanan_id}`} className="text-konfy-teal hover:underline">
          {m.kode_pesanan}
        </Link>
      );
    if (m.nomor_nota) return `Nota ${m.nomor_nota}`;
    if (m.kode_produksi) return `Batch ${m.kode_produksi}`;
    if (m.stock_opname_id) return `Opname #${m.stock_opname_id}`;
    return '–';
  };

  const kolom: Kolom<BarisKartu>[] = [
    { kunci: 'tanggal', judul: 'Tanggal', render: (m) => <span className="whitespace-nowrap text-xs">{m.tanggal.slice(0, 16)}</span> },
    { kunci: 'jenis', judul: 'Jenis', render: (m) => <Lencana warna={WARNA[m.jenis] ?? 'abu'}>{LABEL_JENIS_MUTASI[m.jenis]}</Lencana> },
    { kunci: 'sumber', judul: 'Sumber', render: (m) => <span className="whitespace-nowrap text-xs">{sumber(m)}</span> },
    {
      kunci: 'jumlah',
      judul: 'Masuk / Keluar',
      rataKanan: true,
      render: (m) => <span className={m.jumlah < 0 ? 'text-red-700' : 'text-emerald-700'}>{`${m.jumlah > 0 ? '+' : ''}${formatJumlah(m.jumlah)} ${satuan}`}</span>,
    },
    { kunci: 'tarif', judul: 'Tarif', rataKanan: true, render: (m) => <span className="whitespace-nowrap">{formatTarif(m.harga_per_satuan)}</span> },
    { kunci: 'nilai', judul: 'Nilai', rataKanan: true, render: (m) => formatRupiah(m.nilai) },
    { kunci: 'setelah', judul: 'Stok Setelah', rataKanan: true, render: (m) => <span className="whitespace-nowrap">{`${formatJumlah(m.stok_setelah)} ${satuan}`}</span> },
    { kunci: 'ket', judul: 'Keterangan', render: (m) => <span className="text-xs text-konfy-arang/70">{m.keterangan ?? ''}{m.nama_pengguna ? ` · ${m.nama_pengguna}` : ''}</span> },
  ];

  return (
    <div className="space-y-4">
      <JudulHalaman judul="Kartu Stok" deskripsi="Riwayat keluar-masuk setiap bahan: pembelian, pemakaian pesanan, garansi, produksi, dan opname. Setiap angka stok bisa ditelusuri asalnya." />
      <KotakGalat pesan={galat} />
      <Kartu judul="Filter">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          <Field label="Bahan">
            <Pilihan value={bahanId || String(b?.id ?? '')} onChange={(e) => setBahanId(e.target.value)}>
              {(data?.pilihan ?? []).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nama}
                  {p.aktif ? '' : ' (nonaktif)'}
                </option>
              ))}
            </Pilihan>
          </Field>
          <Field label="Dari tanggal">
            <Input type="date" value={dari} onChange={(e) => setDari(e.target.value)} />
          </Field>
          <Field label="Sampai">
            <Input type="date" value={sampai} onChange={(e) => setSampai(e.target.value)} />
          </Field>
          <Field label="Jenis mutasi">
            <Pilihan value={jenis} onChange={(e) => setJenis(e.target.value)}>
              <option value="">Semua jenis</option>
              {JENIS_MUTASI.map((j) => (
                <option key={j} value={j}>
                  {LABEL_JENIS_MUTASI[j]}
                </option>
              ))}
            </Pilihan>
          </Field>
        </div>
      </Kartu>
      {b && data?.ringkasan && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <KartuAngka label="Stok saat ini" nilai={`${formatJumlah(b.stok)} ${satuan}`} catatan={formatTarif(b.harga_per_satuan, satuan)} />
          <KartuAngka label="Total masuk" nilai={`${formatJumlah(data.ringkasan.masuk)} ${satuan}`} catatan={formatRupiah(data.ringkasan.nilaiMasuk)} />
          <KartuAngka label="Total keluar" nilai={`${formatJumlah(data.ringkasan.keluar)} ${satuan}`} catatan={formatRupiah(data.ringkasan.nilaiKeluar)} />
          <KartuAngka label="Jumlah mutasi" nilai={String(data.ringkasan.jumlahMutasi)} catatan="sesuai filter" />
        </div>
      )}
      <Kartu judul={b ? `Mutasi ${b.nama}` : 'Mutasi'}>
        {memuat && !data ? <p className="py-8 text-center text-sm text-konfy-arang/60">Memuat…</p> : <Tabel kolom={kolom} data={data?.data ?? []} kunciBaris={(m) => m.id} kosong="Belum ada mutasi untuk filter ini." />}
      </Kartu>
    </div>
  );
}
