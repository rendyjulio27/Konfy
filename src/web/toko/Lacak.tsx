import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { bacaPesananSaya } from './data';

/** Tracking Order (cari dengan kode + nomor HP) dan Pesanan Saya (pesanan yang pernah dibuka di perangkat ini). */
export function Lacak() {
  const navigasi = useNavigate();
  const [kode, setKode] = useState('');
  const [hp, setHp] = useState('');
  const daftar = bacaPesananSaya();

  function cari(e: FormEvent) {
    e.preventDefault();
    navigasi(`/pesanan/${encodeURIComponent(kode.trim().toUpperCase().replace(/^#/, ''))}?hp=${encodeURIComponent(hp)}`);
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-8">
      <h1 className="font-judul text-3xl font-semibold">Tracking Order</h1>
      <p className="mt-1 text-slate-600">Masukkan kode pesanan dan nomor telepon yang dipakai saat memesan.</p>
      <form onSubmit={cari} className="mt-5 grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
        <input required value={kode} onChange={(e) => setKode(e.target.value)} placeholder="SC-20261216-1234" aria-label="Kode pesanan" className="rounded-lg border border-slate-300 px-3 py-2.5 text-sm uppercase" />
        <input required inputMode="tel" value={hp} onChange={(e) => setHp(e.target.value)} placeholder="Nomor telepon" aria-label="Nomor telepon" className="rounded-lg border border-slate-300 px-3 py-2.5 text-sm" />
        <button className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white">Lacak</button>
      </form>

      <h2 className="mt-12 text-lg font-semibold">Pesanan Saya</h2>
      <p className="text-sm text-slate-600">{daftar.length} pesanan di perangkat ini</p>
      {daftar.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-dashed border-slate-300 p-10 text-center">
          <p className="font-medium">Belum Ada Pesanan</p>
          <p className="text-sm text-slate-500">Belum ada pesanan yang dibuat.</p>
          <Link to="/layanan" className="mt-4 inline-block rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white">Buat Pesanan Sekarang</Link>
        </div>
      ) : (
        <ul className="mt-4 divide-y divide-slate-200 rounded-2xl border border-slate-200">
          {daftar.map((p) => (
            <li key={p.kode}>
              <Link to={`/pesanan/${p.kode}`} className="flex items-center justify-between px-4 py-3 hover:bg-slate-50">
                <span>
                  <b>#{p.kode}</b>
                  <span className="block text-xs text-slate-500">{new Date(p.tanggal).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}</span>
                </span>
                <span className="text-sm text-konfy-teal">Lihat →</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
