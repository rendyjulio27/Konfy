import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { api } from '../api';
import { Lencana } from '../components/Dasar';

/** Helper tampilan bersama halaman SCM. */

/** 1250.5 -> "1.250,5" (maks 2 desimal). */
export function formatJumlah(n: number, maksDesimal = 2): string {
  return n.toLocaleString('id-ID', { maximumFractionDigits: maksDesimal });
}

/** Tarif per satuan bisa pecahan: Rp17,5 / ml. */
export function formatTarif(n: number, satuan?: string): string {
  return `Rp${n.toLocaleString('id-ID', { maximumFractionDigits: 2 })}${satuan ? ` / ${satuan}` : ''}`;
}

export function hariIni(): string {
  return new Date().toISOString().slice(0, 10);
}

export function LabelContoh({ status }: { status: 'contoh' | 'final' }) {
  return status === 'contoh' ? <Lencana warna="kuning">contoh</Lencana> : null;
}

export function KotakGalat({ pesan }: { pesan: string | null }) {
  if (!pesan) return null;
  return <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{pesan}</div>;
}

export function KotakInfo({ children, warna = 'teal' }: { children: ReactNode; warna?: 'teal' | 'kuning' }) {
  const kelas = warna === 'kuning' ? 'border-amber-200 bg-amber-50 text-amber-900' : 'border-konfy-teal/20 bg-konfy-teal/5 text-konfy-arang';
  return <div className={`rounded-lg border p-3 text-sm ${kelas}`}>{children}</div>;
}

/** Memuat data GET dan menyediakan fungsi muat ulang. */
export function useMuat<T>(jalur: string) {
  const [data, setData] = useState<T | null>(null);
  const [memuat, setMemuat] = useState(true);
  const [galat, setGalat] = useState<string | null>(null);
  const muat = useCallback(async () => {
    setMemuat(true);
    setGalat(null);
    try {
      setData(await api.get<T>(jalur));
    } catch (e) {
      setGalat(e instanceof Error ? e.message : 'Gagal memuat data.');
    } finally {
      setMemuat(false);
    }
  }, [jalur]);
  useEffect(() => {
    void muat();
  }, [muat]);
  return { data, memuat, galat, muat };
}

/** Pesan galat dari server, termasuk rincian per kolom bila ada. */
export function pesanGalat(e: unknown): string {
  return e instanceof Error ? e.message : 'Permintaan gagal.';
}
