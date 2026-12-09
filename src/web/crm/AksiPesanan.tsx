import { useEffect, useState } from 'react';
import { api } from '../api';
import { LABEL_STATUS_PESANAN, STATUS_PESANAN, type JenisPesanan, type StatusPembayaran, type StatusPesanan } from '@shared/tipe';
import { AreaTeks, Field, Kartu, Modal, Pilihan, Tombol } from '../components/Dasar';

const METODE_BAYAR = ['QRIS', 'GoPay', 'OVO', 'DANA', 'Virtual Account'];

interface Ringkas {
  pesanan: { id: number; kode_pesanan: string; status: StatusPesanan; status_pembayaran: StatusPembayaran; jenis: JenisPesanan };
  klaimCuciUlang: { id: number; kode_pesanan: string; status: string }[];
}

type Dialog = null | 'batal' | 'bayar' | 'klaim';

/** Tombol aksi untuk satu pesanan (ubah status, tandai lunas, klaim cuci ulang). */
export function AksiPesanan({ id, versi, onBerubah }: { id: number; versi: number; onBerubah: () => void }) {
  const [data, setData] = useState<Ringkas | null>(null);
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const [sukses, setSukses] = useState<string | null>(null);
  const [peringatan, setPeringatan] = useState<string | null>(null);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [metode, setMetode] = useState(METODE_BAYAR[0]);
  const [catatan, setCatatan] = useState('');

  useEffect(() => {
    api
      .get<Ringkas>(`/crm/pesanan/${id}`)
      .then(setData)
      .catch(() => setData(null));
  }, [id, versi]);

  if (!data) return null;
  const p = data.pesanan;
  const idx = STATUS_PESANAN.indexOf(p.status);
  const berikut: StatusPesanan | null = idx >= 0 && idx < STATUS_PESANAN.indexOf('selesai') ? STATUS_PESANAN[idx + 1] : null;
  const bisaBatal = idx >= 0 && idx < STATUS_PESANAN.indexOf('packing');
  const bisaBayar = p.jenis === 'baru' && p.status_pembayaran === 'menunggu' && p.status !== 'dibatalkan';
  const bisaKlaim = p.jenis === 'baru' && p.status === 'selesai' && !data.klaimCuciUlang.some((k) => k.status !== 'dibatalkan');
  const belumLunas = p.status_pembayaran === 'menunggu' && p.jenis === 'baru';

  const jalankan = async (pekerjaan: () => Promise<unknown>, pesanSukses: string) => {
    setSibuk(true);
    setGalat(null);
    setSukses(null);
    setPeringatan(null);
    try {
      const hasil = (await pekerjaan()) as { peringatan?: string } | null;
      if (hasil && typeof hasil.peringatan === 'string') setPeringatan(hasil.peringatan);
      setDialog(null);
      setCatatan('');
      setSukses(pesanSukses);
      onBerubah();
    } catch (e) {
      setGalat(e instanceof Error ? e.message : 'Aksi gagal.');
      setDialog(null);
    } finally {
      setSibuk(false);
    }
  };

  const ubahStatus = (tujuan: StatusPesanan) =>
    jalankan(() => api.post(`/crm/pesanan/${id}/status`, { status: tujuan }), `Status diubah menjadi ${LABEL_STATUS_PESANAN[tujuan]}.`);

  return (
    <Kartu judul="Aksi Pesanan">
      <div className="flex flex-wrap items-center gap-2">
        {berikut && (
          <Tombol disabled={sibuk || belumLunas} onClick={() => void ubahStatus(berikut)}>
            Maju ke {LABEL_STATUS_PESANAN[berikut]}
          </Tombol>
        )}
        {bisaBayar && (
          <Tombol varian="sekunder" disabled={sibuk} onClick={() => setDialog('bayar')}>
            Tandai Lunas
          </Tombol>
        )}
        {bisaBatal && (
          <Tombol varian="bahaya" disabled={sibuk} onClick={() => setDialog('batal')}>
            Batalkan Pesanan
          </Tombol>
        )}
        {bisaKlaim && (
          <Tombol varian="sekunder" disabled={sibuk} onClick={() => setDialog('klaim')}>
            Klaim Cuci Ulang (Garansi)
          </Tombol>
        )}
      </div>

      <div className="mt-3 space-y-1 text-xs text-konfy-arang/70">
        {belumLunas && <p>Pembayaran masih menunggu. Tandai lunas dulu sebelum pesanan bisa diproses.</p>}
        {berikut === 'packing' && <p>Tahap Packing memicu pemotongan stok (SCM) dan HPP (ERP) setelah modul integrasi tersambung.</p>}
        {berikut === 'selesai' && p.jenis === 'baru' && <p>Saat Selesai, poin pelanggan bertambah (aturan poin contoh: 1 poin per Rp1.000).</p>}
        {p.status === 'packing' && <p>Pesanan sudah di tahap Packing, jadi tidak bisa dibatalkan lagi.</p>}
        {(p.status === 'selesai' || p.status === 'dibatalkan') && !bisaKlaim && <p>Status final: pesanan ini tidak bisa diubah lagi.</p>}
        {p.status === 'selesai' && p.jenis === 'baru' && !bisaKlaim && <p>Jatah garansi cuci ulang (1x) untuk pesanan ini sudah dipakai.</p>}
      </div>

      {galat && <div className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{galat}</div>}
      {sukses && <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{sukses}</div>}
      {peringatan && <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">{peringatan}</div>}

      {dialog === 'batal' && (
        <Modal judul="Batalkan pesanan?" tutup={() => setDialog(null)}>
          <p className="text-sm">
            Pesanan <strong>{p.kode_pesanan}</strong> akan dibatalkan. Stok tidak dipotong
            {p.status_pembayaran === 'lunas' ? ' dan pembayaran berubah menjadi Refund' : ''}. Tindakan ini tidak bisa dibatalkan.
          </p>
          <div className="mt-4 flex justify-end gap-2">
            <Tombol varian="sekunder" onClick={() => setDialog(null)}>
              Kembali
            </Tombol>
            <Tombol varian="bahaya" disabled={sibuk} onClick={() => void ubahStatus('dibatalkan')}>
              Ya, batalkan
            </Tombol>
          </div>
        </Modal>
      )}

      {dialog === 'bayar' && (
        <Modal judul="Tandai pembayaran lunas" tutup={() => setDialog(null)}>
          <Field label="Metode pembayaran">
            <Pilihan value={metode} onChange={(e) => setMetode(e.target.value)}>
              {METODE_BAYAR.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </Pilihan>
          </Field>
          <p className="mt-2 text-xs text-konfy-arang/70">Ini simulasi verifikasi payment gateway. Setelah lunas, ERP dapat mencatat pendapatan.</p>
          <div className="mt-4 flex justify-end gap-2">
            <Tombol varian="sekunder" onClick={() => setDialog(null)}>
              Kembali
            </Tombol>
            <Tombol disabled={sibuk} onClick={() => void jalankan(() => api.post(`/crm/pesanan/${id}/bayar`, { metode }), 'Pembayaran ditandai lunas.')}>
              Tandai lunas
            </Tombol>
          </div>
        </Modal>
      )}

      {dialog === 'klaim' && (
        <Modal judul="Klaim cuci ulang (garansi)" tutup={() => setDialog(null)}>
          <p className="mb-3 text-sm">
            Membuat pesanan baru berjenis Cuci Ulang atas <strong>{p.kode_pesanan}</strong>. Jatah garansi: 1 kali per pesanan. Tanpa pendapatan baru; bahan
            dipotong saat Packing.
          </p>
          <Field label="Keluhan / catatan (opsional)">
            <AreaTeks value={catatan} maxLength={300} onChange={(e) => setCatatan(e.target.value)} placeholder="Mis. noda masih tersisa di midsole" />
          </Field>
          <div className="mt-4 flex justify-end gap-2">
            <Tombol varian="sekunder" onClick={() => setDialog(null)}>
              Kembali
            </Tombol>
            <Tombol disabled={sibuk} onClick={() => void jalankan(() => api.post(`/crm/pesanan/${id}/cuci-ulang`, { catatan }), 'Klaim cuci ulang dibuat.')}>
              Buat klaim
            </Tombol>
          </div>
        </Modal>
      )}
    </Kartu>
  );
}
