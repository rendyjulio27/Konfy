import type { Konteks } from '../shared/db';
import type { StatusPesanan } from '../shared/tipe';
import type { PemicuCrm } from '../crm/pemicu';
import { potongStokPesanan } from '../scm';
import { catatPendapatan, catatHpp, batalkanPendapatan, catatBiayaGaransi } from '../erp';

/**
 * Reaksi SCM & ERP terhadap perubahan di CRM (CLAUDE.md bagian 7.1, FigJam bagian 7 & 8).
 *
 *   Pembayaran terverifikasi       -> ERP.catatPendapatan
 *   Pesanan masuk Packing          -> SCM.potongStokPesanan, lalu
 *                                       pesanan biasa : ERP.catatHpp
 *                                       cuci ulang    : ERP.catatBiayaGaransi (tanpa pendapatan)
 *   Pesanan dibatalkan             -> ERP.batalkanPendapatan (CRM hanya mengizinkan batal sebelum
 *                                     Packing, jadi stok belum pernah terpotong)
 *
 * Semua fungsi kontrak idempoten, jadi aman bila dipanggil ulang.
 */
export async function sesudahBayar(k: Konteks, idPesanan: number): Promise<void> {
  await catatPendapatan(k, idPesanan);
}

export async function sesudahUbahStatus(k: Konteks, idPesanan: number, _lama: StatusPesanan, baru: StatusPesanan): Promise<void> {
  if (baru === 'packing') {
    const hasil = await potongStokPesanan(k, idPesanan);
    if (hasil.jenis === 'pemakaian_garansi') await catatBiayaGaransi(k, idPesanan, hasil.bahanTerpakai);
    else await catatHpp(k, idPesanan, hasil.bahanTerpakai);
  } else if (baru === 'dibatalkan') {
    await batalkanPendapatan(k, idPesanan);
  }
}

/** Memasang reaksi di atas ke titik sambung CRM (src/server/crm/pemicu.ts). */
export function pasangPemicu(pemicu: PemicuCrm): void {
  pemicu.sesudahBayar = sesudahBayar;
  pemicu.sesudahUbahStatus = sesudahUbahStatus;
}
