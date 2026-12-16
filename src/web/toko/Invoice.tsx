import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { formatRupiah } from '@shared/uang';
import { LABEL_STATUS_PESANAN, LABEL_TINGKAT_KOTOR, STATUS_PESANAN, type StatusPembayaran, type StatusPesanan, type TingkatKotor } from '@shared/tipe';
import { api, GalatApi } from '../api';
import { Logo } from './Layout';
import { METODE_BAYAR, bacaPesananSaya, formatWaktu, simpanPesananSaya, tanggalDb } from './data';

interface DetailPesanan {
  kode_pesanan: string;
  nama_pelanggan: string;
  tanggal_pesan: string;
  status: StatusPesanan;
  status_pembayaran: StatusPembayaran;
  metode_pembayaran: string | null;
  tanggal_bayar: string | null;
  tanggal_batal: string | null;
  subtotal: number;
  diskon: number;
  biaya_layanan: number;
  ongkir: number;
  total_bayar: number;
  item: { nama: string; jumlah: number; tingkat_kotor: TingkatKotor; add_on: string | null; harga_add_on: number; subtotal: number }[];
}

const TAHAP: readonly StatusPesanan[] = STATUS_PESANAN.filter((s) => s !== 'dibatalkan');
const BATAS_BAYAR_MS = 24 * 3600_000;

function Hitungmundur({ sampai }: { sampai: number }) {
  const [kini, setKini] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setKini(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const sisa = Math.max(0, sampai - kini);
  const dua = (n: number) => String(Math.floor(n)).padStart(2, '0');
  return (
    <span className="font-mono font-semibold tracking-widest text-amber-700">
      {dua(sisa / 3600_000)} : {dua((sisa / 60_000) % 60)} : {dua((sisa / 1000) % 60)}
    </span>
  );
}

/** Invoice + pembayaran + live tracking satu pesanan (seperti halaman tracking website Konfy). */
export function Invoice() {
  const { kode = '' } = useParams();
  const [cari] = useSearchParams();
  const [hp, setHp] = useState(() => cari.get('hp') ?? bacaPesananSaya().find((p) => p.kode === kode)?.hp ?? '');
  const [isianHp, setIsianHp] = useState('');
  const [data, setData] = useState<DetailPesanan | null>(null);
  const [galat, setGalat] = useState('');
  const [bukaBayar, setBukaBayar] = useState(false);
  const [metode, setMetode] = useState<string>('QRIS');
  const [membayar, setMembayar] = useState(false);

  const muat = useCallback(async () => {
    if (!hp) return;
    try {
      const d = await api.get<DetailPesanan>(`/toko/pesanan/${encodeURIComponent(kode)}?hp=${encodeURIComponent(hp)}`);
      setData(d);
      setGalat('');
      simpanPesananSaya({ kode, hp, tanggal: tanggalDb(d.tanggal_pesan).toISOString() });
    } catch (e) {
      if (e instanceof GalatApi && e.status === 404) setData(null); // gangguan jaringan sesaat: data lama tetap tampil
      setGalat(e instanceof GalatApi ? e.message : 'Pesanan gagal dimuat.');
    }
  }, [kode, hp]);

  // Live tracking: status diperbarui otomatis tiap 15 detik.
  useEffect(() => {
    muat();
    const t = setInterval(muat, 15_000);
    return () => clearInterval(t);
  }, [muat]);

  async function bayar() {
    setMembayar(true);
    try {
      await api.post(`/toko/pesanan/${encodeURIComponent(kode)}/bayar`, { hp, metode });
      setBukaBayar(false);
      await muat();
    } catch (e) {
      setGalat(e instanceof GalatApi ? e.message : 'Pembayaran gagal. Coba lagi.');
    } finally {
      setMembayar(false);
    }
  }

  function masukkanHp(e: FormEvent) {
    e.preventDefault();
    setHp(isianHp);
  }

  if (!hp || (!data && galat)) {
    return (
      <div className="mx-auto max-w-md px-4 py-16">
        <h1 className="text-xl font-semibold">Pesanan #{kode}</h1>
        <p className="mt-1 text-slate-600">Masukkan nomor telepon yang dipakai saat memesan.</p>
        {galat && <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700" role="alert">{galat}</p>}
        <form onSubmit={masukkanHp} className="mt-4 flex gap-2">
          <input required inputMode="tel" value={isianHp} onChange={(e) => setIsianHp(e.target.value)} placeholder="81234567890" aria-label="Nomor telepon" className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" />
          <button className="rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white">Lihat</button>
        </form>
      </div>
    );
  }
  if (!data) return <p className="py-20 text-center text-slate-500">Memuat pesanan…</p>;

  const menunggu = data.status_pembayaran === 'menunggu' && data.status !== 'dibatalkan';
  const jatuhTempo = tanggalDb(data.tanggal_pesan).getTime() + BATAS_BAYAR_MS;
  const posisi = TAHAP.indexOf(data.status);
  const lencana =
    data.status === 'dibatalkan'
      ? ['DIBATALKAN', 'bg-red-50 text-red-700']
      : data.status_pembayaran === 'lunas'
        ? ['LUNAS', 'bg-emerald-50 text-emerald-700']
        : data.status_pembayaran === 'refund'
          ? ['DIKEMBALIKAN', 'bg-slate-100 text-slate-700']
          : ['BELUM DIBAYAR', 'bg-amber-50 text-amber-700'];

  return (
    <div className="mx-auto max-w-xl px-4 py-8">
      <div className="flex items-center justify-between">
        <Logo className="h-6" />
        <p className="text-right text-xs text-slate-500">
          Order ID
          <b className="block text-base text-slate-900">#{data.kode_pesanan}</b>
        </p>
      </div>

      {menunggu && (
        <div className="mt-6 flex items-center justify-between rounded-xl bg-amber-50 px-4 py-3 text-sm">
          <span className="text-amber-800">Bayar dalam</span>
          <Hitungmundur sampai={jatuhTempo} />
        </div>
      )}

      <section className="mt-6 rounded-2xl border border-slate-200 p-5">
        <div className="flex items-center justify-between">
          <h1 className="font-judul text-2xl font-semibold">Invoice</h1>
          <span className={`rounded-full px-3 py-1 text-[11px] font-bold ${lencana[1]}`}>{lencana[0]}</span>
        </div>
        <p className="mt-4 text-sm text-slate-500">Total Tagihan</p>
        <p className="font-judul text-4xl font-semibold">{formatRupiah(data.total_bayar)}</p>

        <dl className="mt-6 space-y-2 text-sm">
          <div className="flex justify-between"><dt className="text-slate-500">Kepada</dt><dd className="font-medium">{data.nama_pelanggan}</dd></div>
          <div className="flex justify-between"><dt className="text-slate-500">Dari</dt><dd className="font-medium">Konfyshoecare</dd></div>
          <div className="flex justify-between"><dt className="text-slate-500">Tanggal Pesan</dt><dd>{formatWaktu(data.tanggal_pesan)}</dd></div>
          {data.metode_pembayaran && <div className="flex justify-between"><dt className="text-slate-500">Dibayar via</dt><dd>{data.metode_pembayaran}{data.tanggal_bayar ? `, ${formatWaktu(data.tanggal_bayar)}` : ''}</dd></div>}
        </dl>

        <ul className="mt-5 space-y-2 border-t border-slate-100 pt-4 text-sm">
          {data.item.map((i, n) => (
            <li key={n} className="flex justify-between gap-3">
              <span>
                {i.nama} ×{i.jumlah}
                <span className="block text-xs text-slate-500">{LABEL_TINGKAT_KOTOR[i.tingkat_kotor]}{i.add_on ? ` • ${i.add_on}` : ''}</span>
              </span>
              <span>{formatRupiah(i.subtotal)}</span>
            </li>
          ))}
          {data.diskon > 0 && <li className="flex justify-between text-konfy-teal"><span>Diskon</span><span>-{formatRupiah(data.diskon)}</span></li>}
          <li className="flex justify-between"><span>Ongkos Kirim</span><span className="font-semibold text-emerald-600">GRATIS</span></li>
          <li className="flex justify-between"><span>Biaya Layanan</span><span>{formatRupiah(data.biaya_layanan)}</span></li>
          {menunggu && <li className="flex justify-between"><span>Jatuh Tempo</span><span>{new Date(jatuhTempo).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span></li>}
        </ul>

        {menunggu && (
          <button onClick={() => setBukaBayar(true)} className="mt-6 w-full rounded-full bg-amber-400 py-3.5 font-semibold text-slate-900 hover:bg-amber-300">
            Lanjutkan Pembayaran →
          </button>
        )}
      </section>

      {galat && <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700" role="alert">{galat}</p>}

      {/* Live tracking */}
      <section className="mt-6 rounded-2xl border border-slate-200 p-5">
        <h2 className="font-semibold">Status Pesanan</h2>
        {data.status === 'dibatalkan' ? (
          <p className="mt-3 text-sm text-red-700">Pesanan dibatalkan{data.tanggal_batal ? ` pada ${formatWaktu(data.tanggal_batal)}` : ''}.</p>
        ) : (
          <ol className="mt-4 space-y-4">
            {TAHAP.map((t, i) => {
              const selesai = i < posisi || data.status === 'selesai';
              const aktif = i === posisi && data.status !== 'selesai';
              return (
                <li key={t} className="flex items-center gap-3 text-sm" aria-current={aktif ? 'step' : undefined}>
                  <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold ${selesai ? 'bg-konfy-teal text-white' : aktif ? 'bg-amber-400 text-slate-900' : 'bg-slate-100 text-slate-400'}`}>
                    {selesai ? '✓' : i + 1}
                  </span>
                  <span className={selesai || aktif ? 'font-medium' : 'text-slate-400'}>{LABEL_STATUS_PESANAN[t]}</span>
                  {aktif && <span className="ml-auto text-xs text-amber-700">Sedang berjalan</span>}
                </li>
              );
            })}
          </ol>
        )}
        <p className="mt-4 text-xs text-slate-500">Status diperbarui otomatis.</p>
      </section>

      <Link to="/lacak" className="mt-6 block text-center text-sm text-slate-600 underline">Lihat semua pesanan saya</Link>

      {bukaBayar && (
        <div className="fixed inset-0 z-50 grid place-items-end bg-black/40 sm:place-items-center" role="dialog" aria-modal="true" aria-labelledby="judul-bayar">
          <div className="w-full max-w-md rounded-t-2xl bg-white p-6 shadow-xl sm:rounded-2xl">
            <div className="flex items-start justify-between">
              <div>
                <h2 id="judul-bayar" className="text-lg font-semibold">Pilih Metode Pembayaran</h2>
                <p className="text-sm text-slate-500">#{data.kode_pesanan}</p>
              </div>
              <button onClick={() => setBukaBayar(false)} aria-label="Tutup" className="grid h-8 w-8 place-items-center rounded-full bg-slate-100">✕</button>
            </div>
            <div className="mt-5 space-y-2" role="radiogroup" aria-label="Metode pembayaran">
              {METODE_BAYAR.map((m) => (
                <label key={m} className={`flex cursor-pointer items-center justify-between rounded-xl border p-3 text-sm font-medium ${metode === m ? 'border-2 border-konfy-teal' : 'border-slate-200'}`}>
                  {m}
                  <input type="radio" name="metode" value={m} checked={metode === m} onChange={() => setMetode(m)} className="accent-konfy-teal" />
                </label>
              ))}
            </div>
            <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
              <span className="text-sm text-slate-500">Total</span>
              <b className="text-xl">{formatRupiah(data.total_bayar)}</b>
            </div>
            <button onClick={bayar} disabled={membayar} className="mt-4 w-full rounded-full bg-slate-900 py-3.5 font-semibold text-white disabled:opacity-50">
              {membayar ? 'Memproses…' : `Bayar dengan ${metode}`}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
