/** Galat bisnis modul CRM (aturan status, jatah garansi, dsb.) beserta kode HTTP-nya. */
export class GalatPesanan extends Error {
  constructor(
    pesan: string,
    public readonly status: 400 | 404 | 409 = 400,
  ) {
    super(pesan);
    this.name = 'GalatPesanan';
  }
}

/**
 * Perubahan CRM SUDAH TERSIMPAN, tetapi pencatatan otomatis di modul lain (pemicu integrasi: SCM/ERP) gagal.
 * Bukan galat bagi pengguna CRM: rute membalas 200 + `peringatan`, supaya staf tahu pesanan perlu disinkronkan ulang.
 * Fungsi kontrak SCM/ERP idempoten, jadi pencatatan aman dijalankan ulang (Tugas 6: sinkronisasi ulang).
 */
export class GalatPemicu extends Error {
  constructor(
    public readonly tahap: 'sesudahBayar' | 'sesudahUbahStatus',
    public readonly penyebab: unknown,
  ) {
    super(
      `Perubahan tersimpan, tetapi pencatatan otomatis ke stok/keuangan gagal (${tahap}): ${penyebab instanceof Error ? penyebab.message : String(penyebab)}. ` +
        'Pesanan ini perlu disinkronkan ulang.',
    );
    this.name = 'GalatPemicu';
  }
}

/** Menjalankan pemicu integrasi; kegagalannya dibungkus menjadi GalatPemicu. */
export async function jalankanPemicu(tahap: GalatPemicu['tahap'], fn: () => Promise<void>): Promise<void> {
  try {
    await fn();
  } catch (e) {
    throw new GalatPemicu(tahap, e);
  }
}
