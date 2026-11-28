/**
 * Komponen dasar tampilan KONFY. Dipakai bersama oleh semua modul (CLAUDE.md bagian 4 & 11).
 * Perubahan di file ini lewat PIC Tugas 1 supaya tampilan tetap seragam.
 */
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';
import {
  LABEL_STATUS_PEMBAYARAN,
  LABEL_STATUS_PESANAN,
  LABEL_STATUS_STOK,
  type StatusPembayaran,
  type StatusPesanan,
  type StatusStok,
} from '@shared/tipe';

const gabung = (...kelas: (string | false | undefined)[]) => kelas.filter(Boolean).join(' ');

// ----------------------------------------------------------------------------- Tombol
type VarianTombol = 'utama' | 'sekunder' | 'bahaya' | 'teks';
const kelasTombol: Record<VarianTombol, string> = {
  utama: 'bg-konfy-teal text-white hover:bg-konfy-teal2 disabled:bg-konfy-pasir',
  sekunder: 'bg-white text-konfy-teal border border-konfy-teal hover:bg-konfy-gading disabled:opacity-50',
  bahaya: 'bg-red-600 text-white hover:bg-red-700 disabled:opacity-50',
  teks: 'text-konfy-teal hover:bg-konfy-gading disabled:opacity-50',
};

export function Tombol({
  varian = 'utama',
  className,
  ...sisa
}: ButtonHTMLAttributes<HTMLButtonElement> & { varian?: VarianTombol }) {
  return (
    <button
      type="button"
      className={gabung(
        'inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors disabled:cursor-not-allowed',
        kelasTombol[varian],
        className,
      )}
      {...sisa}
    />
  );
}

// ----------------------------------------------------------------------------- Kartu
export function Kartu({ judul, aksi, children, className }: { judul?: string; aksi?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={gabung('rounded-xl border border-konfy-gading bg-white p-4 shadow-sm sm:p-5', className)}>
      {(judul || aksi) && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          {judul && <h2 className="text-base font-semibold">{judul}</h2>}
          {aksi}
        </div>
      )}
      {children}
    </section>
  );
}

/** Kartu angka ringkas untuk dasbor (mis. "Pendapatan Bersih"). */
export function KartuAngka({ label, nilai, catatan }: { label: string; nilai: string; catatan?: string }) {
  return (
    <div className="rounded-xl border border-konfy-gading bg-white p-4 shadow-sm">
      <p className="text-xs font-medium uppercase tracking-wide text-konfy-kayu">{label}</p>
      <p className="mt-1 text-2xl font-bold text-konfy-teal">{nilai}</p>
      {catatan && <p className="mt-1 text-xs text-konfy-arang/70">{catatan}</p>}
    </div>
  );
}

// ----------------------------------------------------------------------------- Judul halaman
export function JudulHalaman({ judul, deskripsi, aksi }: { judul: string; deskripsi?: string; aksi?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="text-xl font-bold text-konfy-teal sm:text-2xl">{judul}</h1>
        {deskripsi && <p className="mt-1 max-w-2xl text-sm text-konfy-arang/80">{deskripsi}</p>}
      </div>
      {aksi}
    </div>
  );
}

// ----------------------------------------------------------------------------- Tabel
export interface Kolom<T> {
  kunci: string;
  judul: string;
  render: (baris: T) => ReactNode;
  rataKanan?: boolean;
}

/** Tabel yang bisa digulir ke samping di layar kecil. */
export function Tabel<T>({
  kolom,
  data,
  kunciBaris,
  kosong = 'Belum ada data.',
}: {
  kolom: Kolom<T>[];
  data: T[];
  kunciBaris: (baris: T) => string | number;
  kosong?: string;
}) {
  if (data.length === 0) return <KeadaanKosong pesan={kosong} />;
  return (
    <div className="overflow-x-auto rounded-lg border border-konfy-gading">
      <table className="min-w-full text-sm">
        <thead className="bg-konfy-gading/60 text-left text-xs uppercase tracking-wide text-konfy-arang">
          <tr>
            {kolom.map((k) => (
              <th key={k.kunci} className={gabung('whitespace-nowrap px-3 py-2 font-semibold', k.rataKanan && 'text-right')}>
                {k.judul}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-konfy-gading bg-white">
          {data.map((baris) => (
            <tr key={kunciBaris(baris)} className="hover:bg-konfy-krem/50">
              {kolom.map((k) => (
                <td key={k.kunci} className={gabung('px-3 py-2', k.rataKanan && 'text-right tabular-nums')}>
                  {k.render(baris)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function KeadaanKosong({ pesan }: { pesan: string }) {
  return <div className="rounded-lg border border-dashed border-konfy-pasir p-8 text-center text-sm text-konfy-arang/70">{pesan}</div>;
}

// ----------------------------------------------------------------------------- Form
export function Field({ label, galat, bantuan, children }: { label: string; galat?: string; bantuan?: string; children: ReactNode }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block font-medium">{label}</span>
      {children}
      {bantuan && !galat && <span className="mt-1 block text-xs text-konfy-arang/60">{bantuan}</span>}
      {galat && <span className="mt-1 block text-xs text-red-600">{galat}</span>}
    </label>
  );
}

const kelasInput =
  'w-full rounded-lg border border-konfy-pasir bg-white px-3 py-2 text-sm placeholder:text-konfy-arang/40 focus:border-konfy-teal disabled:bg-konfy-abu';

export function Input({ className, ...sisa }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={gabung(kelasInput, className)} {...sisa} />;
}
export function Pilihan({ className, ...sisa }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={gabung(kelasInput, className)} {...sisa} />;
}
export function AreaTeks({ className, ...sisa }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea rows={3} className={gabung(kelasInput, className)} {...sisa} />;
}

// ----------------------------------------------------------------------------- Lencana status
const warna = {
  hijau: 'bg-emerald-100 text-emerald-800',
  kuning: 'bg-amber-100 text-amber-800',
  merah: 'bg-red-100 text-red-800',
  biru: 'bg-sky-100 text-sky-800',
  abu: 'bg-konfy-abu text-konfy-arang',
  teal: 'bg-konfy-teal/10 text-konfy-teal',
} as const;

export function Lencana({ warna: w = 'abu', children }: { warna?: keyof typeof warna; children: ReactNode }) {
  return <span className={gabung('inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold', warna[w])}>{children}</span>;
}

const warnaStatusPesanan: Record<StatusPesanan, keyof typeof warna> = {
  pesanan_masuk: 'abu',
  tugaskan_kurir: 'biru',
  inspeksi_sepatu: 'biru',
  tugaskan_teknisi: 'biru',
  packing: 'teal',
  selesai: 'hijau',
  dibatalkan: 'merah',
};
export function LencanaStatusPesanan({ status }: { status: StatusPesanan }) {
  return <Lencana warna={warnaStatusPesanan[status]}>{LABEL_STATUS_PESANAN[status]}</Lencana>;
}

const warnaPembayaran: Record<StatusPembayaran, keyof typeof warna> = { menunggu: 'kuning', lunas: 'hijau', refund: 'merah' };
export function LencanaPembayaran({ status }: { status: StatusPembayaran }) {
  return <Lencana warna={warnaPembayaran[status]}>{LABEL_STATUS_PEMBAYARAN[status]}</Lencana>;
}

const warnaStok: Record<StatusStok, keyof typeof warna> = { aman: 'hijau', hampir_habis: 'kuning', habis: 'merah' };
export function LencanaStok({ status }: { status: StatusStok }) {
  return <Lencana warna={warnaStok[status]}>{LABEL_STATUS_STOK[status]}</Lencana>;
}

// ----------------------------------------------------------------------------- Modal
export function Modal({ judul, tutup, children }: { judul: string; tutup: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-konfy-arang/50 p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={judul}>
      <div className="max-h-[90vh] w-full overflow-y-auto rounded-t-2xl bg-white p-5 shadow-xl sm:max-w-lg sm:rounded-2xl">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">{judul}</h2>
          <button type="button" onClick={tutup} aria-label="Tutup" className="rounded p-1 text-xl leading-none hover:bg-konfy-abu">
            ×
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
