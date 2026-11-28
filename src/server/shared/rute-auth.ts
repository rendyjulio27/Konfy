import { Hono } from 'hono';
import { deleteCookie, setCookie } from 'hono/cookie';
import type { AppEnv } from './env';
import type { Pengguna, PenggunaPublik } from './tipe';
import { HASH_PALSU, MASA_SESI_DETIK, NAMA_COOKIE_SESI, buatToken, cekKataSandi } from './auth';
import { jalankan, satu } from './db';
import { rahasiaSesiValid, wajibLogin } from './middleware';

/** Rute login: POST /api/auth/login, POST /api/auth/keluar, GET /api/auth/saya. */
export const ruteAuth = new Hono<AppEnv>();

ruteAuth.post('/login', async (c) => {
  if (!rahasiaSesiValid(c.env.SESSION_SECRET)) {
    console.error('SESSION_SECRET belum diatur dengan benar (lihat .dev.vars.example).');
    return c.json({ galat: 'Server belum dikonfigurasi (SESSION_SECRET).' }, 500);
  }

  const badan = (await c.req.json().catch(() => null)) as { username?: unknown; password?: unknown } | null;
  const username = typeof badan?.username === 'string' ? badan.username.trim().toLowerCase() : '';
  const password = typeof badan?.password === 'string' ? badan.password : '';
  if (!username || !password || username.length > 64 || password.length > 200) {
    return c.json({ galat: 'Username dan kata sandi wajib diisi.' }, 400);
  }

  const pengguna = await satu<Pengguna>(c.env.DB, 'SELECT * FROM pengguna WHERE username = ? AND aktif = 1', username);
  // Selalu hitung hash (walau pengguna tidak ada) supaya waktu respons tidak membocorkan username.
  const sah = await cekKataSandi(password, pengguna?.password_hash ?? HASH_PALSU);
  if (!pengguna || !sah) return c.json({ galat: 'Username atau kata sandi salah.' }, 401);

  await jalankan(c.env.DB, "UPDATE pengguna SET terakhir_login = datetime('now') WHERE id = ?", pengguna.id);

  const publik: PenggunaPublik = { id: pengguna.id, username: pengguna.username, nama: pengguna.nama, peran: pengguna.peran };
  const token = await buatToken(publik, c.env.SESSION_SECRET);
  setCookie(c, NAMA_COOKIE_SESI, token, {
    httpOnly: true,
    sameSite: 'Lax',
    secure: new URL(c.req.url).protocol === 'https:',
    path: '/',
    maxAge: MASA_SESI_DETIK,
  });
  return c.json({ pengguna: publik });
});

ruteAuth.post('/keluar', (c) => {
  deleteCookie(c, NAMA_COOKIE_SESI, { path: '/' });
  return c.json({ ok: true });
});

ruteAuth.get('/saya', wajibLogin, (c) => c.json({ pengguna: c.get('pengguna') }));
