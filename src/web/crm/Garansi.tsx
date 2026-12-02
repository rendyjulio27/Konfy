import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { AreaTeks, Field, JudulHalaman, Kartu, KartuAngka, LencanaStatusPesanan, Modal, Tabel, Tombol, type Kolom } from '../components/Dasar';
import type { StatusPesanan } from '@shared/tipe';

interface BarisKlaim {
  id: number;
  kode_pesanan: string;
  status: StatusPesanan;
  tanggal_pesan: string;
  catatan: string | null;
  asal_id: number;
  kode_asal: string;
  pelanggan_id: number;
  nama_pelanggan: string;
}
interface BarisBisaDiklaim {
  id: number;
  kode_pesanan: string;
  tanggal_selesai: string | null;
  pelanggan_id: number;
  nama_pelanggan: string;
}
interface ResponGaransi {
  klaim: BarisKlaim[];
  bisaDiklaim: BarisBisaDiklaim[];
}

/** /crm/garansi : klaim cuci ulang (jatah 1x per pesanan) dan, nanti, ulasan pelanggan. */
export function HalamanGaransi() {
  const [data, setData] = useState<ResponGaransi | null>(null);
  const [memuat, setMemuat] = useState(true);
  const [galat, setGalat] = useState<string | null>(null);
  const [sukses, setSukses] = useState<string | null>(null);
  const [target, setTarget] = useState<BarisBisaDiklaim | null>(null);
  const [catatan, setCatatan] = useState('');
  const [sibuk, setSibuk] = useState(false);

  const muat = async () => {
    setMemuat(true);
    try {
      setData(await api.get<ResponGaransi>('/crm/garansi'));
    } catch (e) {
      setGalat(e instanceof Error ? e.message : 'Gagal memuat data garansi.');
    } finally {
      setMemuat(false);
    }
  };
  useEffect(() => {
    void muat();
  }, []);

  const buatKlaim = async () => {
    if (!target) return;
    setSibuk(true);
    setGalat(null);
    setSukses(null);
    try {
      const r = await api.post<{ kode_pesanan: string }>(`/crm/pesanan/${target.id}/cuci-ulang`, { catatan });
      setSukses(`Klaim ${r.kode_pesanan} dibuat. Proses lewat Daftar Pesanan seperti pesanan biasa.`);
      setTarget(null);
      setCatatan('');
      await muat();
    } catch (e) {
      setGalat(e instanceof Error ? e.message : 'Gagal membuat klaim.');
      setTarget(null);
    } finally {
      setSibuk(false);
    }
  };

  const kolomKlaim: Kolom<BarisKlaim>[] = [
    {
      kunci: 'kode',
      judul: 'Kode Klaim',
      render: (b) => (
        <Link to={`/crm/detail?id=${b.id}`} className="whitespace-nowrap font-semibold text-konfy-teal hover:underline">
          {b.kode_pesanan}
        </Link>
      ),
    },
    {
      kunci: 'asal',
      judul: 'Pesanan Asal',
      render: (b) => (
        <Link to={`/crm/detail?id=${b.asal_id}`} className="whitespace-nowrap text-konfy-teal hover:underline">
          {b.kode_asal}
        </Link>
      ),
    },
    { kunci: 'pelanggan', judul: 'Pelanggan', render: (b) => <span className="whitespace-nowrap">{b.nama_pelanggan}</span> },
    { kunci: 'tanggal', judul: 'Tanggal Klaim', render: (b) => <span className="whitespace-nowrap text-xs">{b.tanggal_pesan.slice(0, 10)}</span> },
    { kunci: 'status', judul: 'Status', render: (b) => <LencanaStatusPesanan status={b.status} /> },
  ];

  const kolomBisa: Kolom<BarisBisaDiklaim>[] = [
    {
      kunci: 'kode',
      judul: 'Pesanan',
      render: (b) => (
        <Link to={`/crm/detail?id=${b.id}`} className="whitespace-nowrap font-semibold text-konfy-teal hover:underline">
          {b.kode_pesanan}
        </Link>
      ),
    },
    { kunci: 'pelanggan', judul: 'Pelanggan', render: (b) => <span className="whitespace-nowrap">{b.nama_pelanggan}</span> },
    { kunci: 'selesai', judul: 'Selesai Pada', render: (b) => <span className="whitespace-nowrap text-xs">{b.tanggal_selesai ? b.tanggal_selesai.slice(0, 10) : '–'}</span> },
    {
      kunci: 'aksi',
      judul: '',
      render: (b) => (
        <Tombol varian="sekunder" className="min-h-[32px] px-3 py-1 text-xs" onClick={() => setTarget(b)}>
          Klaim cuci ulang
        </Tombol>
      ),
    },
  ];

  const klaim = data?.klaim ?? [];
  const aktif = klaim.filter((k) => k.status !== 'dibatalkan' && k.status !== 'selesai').length;

  return (
    <div className="space-y-5">
      <JudulHalaman judul="Ulasan & Garansi" deskripsi="Garansi Konfy: gratis cuci ulang 1 kali per pesanan. Klaim dibuat sebagai pesanan baru berjenis Cuci Ulang yang menunjuk pesanan asalnya." />

      {galat && <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{galat}</div>}
      {sukses && <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{sukses}</div>}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <KartuAngka label="Total Klaim" nilai={String(klaim.length)} />
        <KartuAngka label="Sedang Diproses" nilai={String(aktif)} />
        <KartuAngka label="Bisa Diklaim" nilai={String(data?.bisaDiklaim.length ?? 0)} catatan="Pesanan selesai dengan jatah garansi tersisa" />
      </div>

      {memuat ? (
        <p className="py-8 text-center text-sm text-konfy-arang/60">Memuat data garansi…</p>
      ) : (
        <>
          <Kartu judul="Klaim Cuci Ulang">
            <Tabel kolom={kolomKlaim} data={klaim} kunciBaris={(b) => b.id} kosong="Belum ada klaim cuci ulang." />
          </Kartu>
          <Kartu judul="Pesanan yang Masih Punya Jatah Garansi">
            <Tabel kolom={kolomBisa} data={data?.bisaDiklaim ?? []} kunciBaris={(b) => b.id} kosong="Tidak ada pesanan selesai dengan jatah garansi tersisa." />
          </Kartu>
        </>
      )}

      <Kartu judul="Ulasan Pelanggan">
        <p className="text-sm text-konfy-arang/80">
          Belum tersedia. Skema database belum punya tabel <code>ulasan</code>. Bagian ini menunggu tabel tersebut dari PIC Tugas 1 (branch <code>fitur-db-ui</code>), karena skema
          dipakai semua modul dan tidak boleh diubah dari folder CRM.
        </p>
      </Kartu>

      {target && (
        <Modal judul="Klaim cuci ulang (garansi)" tutup={() => setTarget(null)}>
          <p className="mb-3 text-sm">
            Klaim atas pesanan <strong>{target.kode_pesanan}</strong> ({target.nama_pelanggan}). Jatah garansi: 1 kali per pesanan.
          </p>
          <Field label="Keluhan / catatan (opsional)">
            <AreaTeks value={catatan} maxLength={300} onChange={(e) => setCatatan(e.target.value)} />
          </Field>
          <div className="mt-4 flex justify-end gap-2">
            <Tombol varian="sekunder" onClick={() => setTarget(null)}>
              Kembali
            </Tombol>
            <Tombol disabled={sibuk} onClick={() => void buatKlaim()}>
              Buat klaim
            </Tombol>
          </div>
        </Modal>
      )}
    </div>
  );
}
