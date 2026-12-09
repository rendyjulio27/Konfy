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
