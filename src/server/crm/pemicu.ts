import type { Konteks } from '../shared/db';
import type { StatusPesanan } from '../shared/tipe';

/**
 * Titik sambung untuk integrasi (Tugas 6). Folder CRM tidak boleh memanggil modul lain secara langsung,
 * jadi modul integrasi mendaftarkan fungsinya di sini (mis. saat Worker dijalankan):
 *
 *   import { pemicuCrm } from '../crm';
 *   pemicuCrm.sesudahUbahStatus = async (k, id, lama, baru) => { ... potongStokPesanan / catatHpp / batalkanPendapatan ... };
 *   pemicuCrm.sesudahBayar = async (k, id) => { await catatPendapatan(k, id); };
 *
 * Fungsi dipanggil SETELAH data CRM tersimpan. Karena itu fungsi kontrak harus idempoten (sudah dijamin kontrak),
 * supaya aman bila perubahan diulang. Selama belum didaftarkan, CRM hanya mengubah datanya sendiri.
 * Jika pemicu melempar galat, CRM membungkusnya menjadi GalatPemicu (galat.ts): perubahan CRM tetap tersimpan,
 * rute membalas 200 + `peringatan`, dan pesanan perlu disinkronkan ulang oleh integrasi.
 */
export interface PemicuCrm {
  sesudahUbahStatus?: (k: Konteks, idPesanan: number, statusLama: StatusPesanan, statusBaru: StatusPesanan) => Promise<void>;
  sesudahBayar?: (k: Konteks, idPesanan: number) => Promise<void>;
}

export const pemicuCrm: PemicuCrm = {};
