/**
 * Klien API tipis untuk memanggil Worker (/api/...). Cookie sesi ikut otomatis.
 * Contoh:  const { data } = await api.get<{ data: Bahan[] }>('/scm/bahan');
 *          await api.post('/crm/pesanan', { ... });
 */
export class GalatApi extends Error {
  constructor(
    public status: number,
    pesan: string,
  ) {
    super(pesan);
  }
}

async function panggil<T>(metode: string, jalur: string, badan?: unknown): Promise<T> {
  const res = await fetch(`/api${jalur}`, {
    method: metode,
    headers: badan === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: badan === undefined ? undefined : JSON.stringify(badan),
    credentials: 'same-origin',
  });
  const isi = (await res.json().catch(() => null)) as { galat?: string } | null;
  if (!res.ok) throw new GalatApi(res.status, isi?.galat ?? `Permintaan gagal (${res.status}).`);
  return isi as T;
}

export const api = {
  get: <T,>(jalur: string) => panggil<T>('GET', jalur),
  post: <T,>(jalur: string, badan?: unknown) => panggil<T>('POST', jalur, badan ?? {}),
  put: <T,>(jalur: string, badan: unknown) => panggil<T>('PUT', jalur, badan),
  hapus: <T,>(jalur: string) => panggil<T>('DELETE', jalur),
};
