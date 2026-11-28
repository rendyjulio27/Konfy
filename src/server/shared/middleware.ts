import { createMiddleware } from 'hono/factory';
import { getCookie } from 'hono/cookie';
import type { AppEnv } from './env';
import type { PeranPengguna } from './tipe';
import { NAMA_COOKIE_SESI, bacaToken } from './auth';

/** Rahasia sesi harus diisi dan bukan teks contoh dari .dev.vars.example. */
export function rahasiaSesiValid(rahasia: string | undefined): rahasia is string {
  return !!rahasia && rahasia.length >= 32 && !rahasia.startsWith('ganti-dengan');
}

/**
 * Melindungi rute: hanya pengguna yang sudah login. Dipasang untuk SEMUA /api/*
 * (kecuali /api/kesehatan dan /api/auth/*) di src/server/index.ts, jadi modul tidak
 * perlu memasangnya lagi. Pengguna yang login tersedia lewat `c.get('pengguna')`.
 */
export const wajibLogin = createMiddleware<AppEnv>(async (c, next) => {
  if (!rahasiaSesiValid(c.env.SESSION_SECRET)) {
    console.error('SESSION_SECRET belum diatur dengan benar (lihat .dev.vars.example).');
    return c.json({ galat: 'Server belum dikonfigurasi (SESSION_SECRET).' }, 500);
  }
  const token = getCookie(c, NAMA_COOKIE_SESI);
  const pengguna = token ? await bacaToken(token, c.env.SESSION_SECRET) : null;
  if (!pengguna) return c.json({ galat: 'Belum masuk. Silakan login.' }, 401);
  c.set('pengguna', pengguna);
  await next();
});

/** Membatasi rute untuk peran tertentu. Pasang SETELAH login, mis. `modul.use('/pengaturan/*', wajibPeran('superadmin'))`. */
export function wajibPeran(...peran: PeranPengguna[]) {
  return createMiddleware<AppEnv>(async (c, next) => {
    if (!peran.includes(c.get('pengguna').peran)) {
      return c.json({ galat: 'Anda tidak punya izin untuk tindakan ini.' }, 403);
    }
    await next();
  });
}
