import { GalatPesanan } from './galat';

/** Membaca badan JSON permintaan; selalu mengembalikan objek (kosong bila tidak valid). */
export async function bacaBadan(req: { json: () => Promise<unknown> }): Promise<Record<string, unknown>> {
  const badan: unknown = await req.json().catch(() => null);
  return badan !== null && typeof badan === 'object' && !Array.isArray(badan) ? (badan as Record<string, unknown>) : {};
}

/**
 * Mengubah GalatPesanan menjadi badan + kode HTTP. Galat lain mengembalikan null (lempar ulang saja).
 * Pemakaian:  catch (e) { const g = galatPesanan(e); if (!g) throw e; return c.json(g.badan, g.status); }
 */
export function galatPesanan(e: unknown): { badan: { galat: string }; status: 400 | 404 | 409 } | null {
  return e instanceof GalatPesanan ? { badan: { galat: e.message }, status: e.status } : null;
}
