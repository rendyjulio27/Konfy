import type { PenggunaPublik } from './tipe';

/** Binding & rahasia Worker (lihat wrangler.jsonc dan .dev.vars). */
export interface Bindings {
  DB: D1Database;
  /** Rahasia penanda sesi. Lokal: .dev.vars. Produksi: `wrangler secret put SESSION_SECRET`. */
  SESSION_SECRET: string;
}

/** Nilai yang dipasang middleware login pada tiap permintaan. */
export interface Variabel {
  pengguna: PenggunaPublik;
}

/** Tipe lingkungan Hono untuk semua modul: `new Hono<AppEnv>()`. */
export interface AppEnv {
  Bindings: Bindings;
  Variables: Variabel;
}
