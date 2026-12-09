import type { Konteks } from '../shared/db';
import { kelompok, satu } from '../shared/db';
import type { UbahStatusPesanan } from '../shared/kontrak';
import { LABEL_STATUS_PESANAN, STATUS_PESANAN, type Pesanan, type StatusPesanan } from '../shared/tipe';
import { GalatPesanan, jalankanPemicu } from './galat';
import { hitungPoin } from './poin';
import { pemicuCrm } from './pemicu';

/** Tahap berikutnya pada alur normal; null jika sudah Selesai / Dibatalkan. */
export function statusBerikutnya(status: StatusPesanan): StatusPesanan | null {
  const i = STATUS_PESANAN.indexOf(status);
  return i >= 0 && i < STATUS_PESANAN.indexOf('selesai') ? STATUS_PESANAN[i + 1] : null;
}

/** Pembatalan hanya boleh SEBELUM Packing (CLAUDE.md bagian 7.1). */
export function bisaDibatalkan(status: StatusPesanan): boolean {
  const i = STATUS_PESANAN.indexOf(status);
  return i >= 0 && i < STATUS_PESANAN.indexOf('packing');
}

/**
 * Fungsi kontrak CRM (../shared/kontrak.ts): mengubah status pesanan.
 *
 * Aturan:
 *  - Hanya maju satu tahap: Pesanan Masuk -> Tugaskan Kurir -> Inspeksi Sepatu -> Tugaskan Technician -> Packing -> Selesai.
 *  - Maju ditolak bila pembayaran masih "menunggu" (pembayaran dilakukan di awal).
 *  - Dibatalkan hanya sebelum Packing. Pembayaran lunas berubah menjadi refund (pesanan biasa).
 *  - Selesai: poin pelanggan bertambah SEKALI (lihat poin.ts), bersama perubahan status dalam satu transaksi.
 *  - Selesai dan Dibatalkan bersifat final.
 * Pemicu ke SCM/ERP dipasang modul integrasi lewat pemicuCrm (pemicu.ts).
 */
export const ubahStatusPesanan: UbahStatusPesanan = async (k: Konteks, idPesanan: number, statusBaru: StatusPesanan): Promise<void> => {
  const db = k.db;
  const p = await satu<Pesanan>(db, 'SELECT * FROM pesanan WHERE id = ?', idPesanan);
  if (!p) throw new GalatPesanan('Pesanan tidak ditemukan.', 404);

  const lama = p.status;
  if (lama === statusBaru) throw new GalatPesanan(`Pesanan sudah berstatus ${LABEL_STATUS_PESANAN[lama]}.`, 409);
  if (lama === 'selesai' || lama === 'dibatalkan') {
    throw new GalatPesanan(`Pesanan yang sudah ${LABEL_STATUS_PESANAN[lama]} tidak bisa diubah lagi.`, 409);
  }

  if (statusBaru === 'dibatalkan') {
    if (!bisaDibatalkan(lama)) throw new GalatPesanan('Pesanan tidak bisa dibatalkan setelah tahap Packing.', 409);
  } else {
    const berikut = statusBerikutnya(lama);
    if (statusBaru !== berikut) {
      throw new GalatPesanan(`Dari ${LABEL_STATUS_PESANAN[lama]} pesanan hanya bisa maju ke ${berikut ? LABEL_STATUS_PESANAN[berikut] : '-'} atau dibatalkan.`, 400);
    }
    if (p.status_pembayaran === 'menunggu') {
      throw new GalatPesanan('Pembayaran belum lunas. Tandai lunas dulu sebelum pesanan diproses.', 409);
    }
  }

  let perintah: D1PreparedStatement[];
  if (statusBaru === 'dibatalkan') {
    perintah = [
      db
        .prepare(
          `UPDATE pesanan
           SET status = 'dibatalkan', tanggal_batal = datetime('now'),
               status_pembayaran = CASE WHEN status_pembayaran = 'lunas' AND jenis = 'baru' THEN 'refund' ELSE status_pembayaran END
           WHERE id = ? AND status = ?`,
        )
        .bind(idPesanan, lama),
    ];
  } else if (statusBaru === 'packing') {
    perintah = [db.prepare(`UPDATE pesanan SET status = 'packing', tanggal_packing = datetime('now') WHERE id = ? AND status = ?`).bind(idPesanan, lama)];
  } else if (statusBaru === 'selesai') {
    const poin = p.jenis === 'baru' ? hitungPoin(p.total_bayar) : 0;
    perintah = [
      // Poin ditambah lebih dulu dan hanya jika pesanan masih berstatus lama; mencegah poin ganda bila tombol ditekan dua kali.
      db
        .prepare(`UPDATE pelanggan SET poin = poin + ? WHERE id = ? AND EXISTS (SELECT 1 FROM pesanan WHERE id = ? AND status = ?)`)
        .bind(poin, p.pelanggan_id, idPesanan, lama),
      db
        .prepare(`UPDATE pesanan SET status = 'selesai', tanggal_selesai = datetime('now'), poin_didapat = ? WHERE id = ? AND status = ?`)
        .bind(poin, idPesanan, lama),
    ];
  } else {
    perintah = [db.prepare(`UPDATE pesanan SET status = ? WHERE id = ? AND status = ?`).bind(statusBaru, idPesanan, lama)];
  }

  const hasil = await kelompok(db, perintah);
  const terakhir = hasil[hasil.length - 1];
  if (terakhir.meta.changes === 0) {
    throw new GalatPesanan('Status pesanan baru saja berubah oleh pengguna lain. Muat ulang halaman.', 409);
  }

  // Status sudah tersimpan. Jika pemicu integrasi gagal, lempar GalatPemicu (bukan GalatPesanan):
  // rute membalas 200 + peringatan, dan pencatatan bisa diulang lewat sinkronisasi (Tugas 6).
  const pemicu = pemicuCrm.sesudahUbahStatus;
  if (pemicu) await jalankanPemicu('sesudahUbahStatus', () => pemicu(k, idPesanan, lama, statusBaru));
};
