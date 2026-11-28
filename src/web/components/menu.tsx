import type { ReactNode } from 'react';
import { JudulHalaman, KeadaanKosong } from './Dasar';

/** Satu butir menu sidebar sekaligus rutenya. */
export interface ButirMenu {
  label: string;
  /** Jalur lengkap, mis. '/scm/master-bahan'. */
  jalur: string;
  /** Halaman. Kosongkan untuk memakai halaman kerangka (placeholder). */
  halaman?: ReactNode;
  /** Penjelasan singkat fungsi (dipakai halaman kerangka). Salin dari CLAUDE.md bagian 8. */
  fungsi?: string;
}

export interface KelompokMenu {
  judul: string;
  butir: ButirMenu[];
}

/**
 * Halaman sementara untuk sub-menu yang belum dikerjakan.
 * PIC modul menggantinya dengan mengisi `halaman` pada butir menunya.
 */
export function HalamanKerangka({ judul, fungsi, pic }: { judul: string; fungsi?: string; pic: string }) {
  return (
    <>
      <JudulHalaman judul={judul} deskripsi={fungsi} />
      <KeadaanKosong pesan={`Halaman ini masih kerangka. Akan dikerjakan oleh ${pic}.`} />
    </>
  );
}
