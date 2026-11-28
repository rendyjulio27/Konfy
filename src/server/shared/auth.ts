/**
 * Kata sandi & token sesi (CLAUDE.md bagian 12).
 *  - Kata sandi: PBKDF2-SHA256, 100.000 iterasi (batas maksimum Cloudflare Workers).
 *    Format tersimpan: pbkdf2_sha256$<iterasi>$<salt hex>$<hash hex>
 *  - Sesi: token bertanda tangan HMAC-SHA256 (isi + masa berlaku), dikirim sebagai cookie HttpOnly.
 * Memakai Web Crypto, jadi jalan di Workers tanpa pustaka tambahan.
 */
import type { PenggunaPublik } from './tipe';

const ITERASI = 100_000;
const encoder = new TextEncoder();

export const NAMA_COOKIE_SESI = 'konfy_sesi';
export const MASA_SESI_DETIK = 60 * 60 * 12; // 12 jam

// ----------------------------------------------------------------------------- util byte
function keHex(data: ArrayBuffer | Uint8Array): string {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function dariHex(hex: string): Uint8Array<ArrayBuffer> {
  const keluar = new Uint8Array(hex.length / 2);
  for (let i = 0; i < keluar.length; i++) keluar[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return keluar;
}

function keBase64Url(data: ArrayBuffer | Uint8Array): string {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  let biner = '';
  for (const b of bytes) biner += String.fromCharCode(b);
  return btoa(biner).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function dariBase64Url(teks: string): Uint8Array<ArrayBuffer> {
  const b64 = teks.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (teks.length % 4)) % 4);
  const biner = atob(b64);
  return Uint8Array.from(biner, (c) => c.charCodeAt(0));
}

/** Perbandingan yang waktunya tidak bergantung pada letak perbedaan. */
function samaAman(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let selisih = 0;
  for (let i = 0; i < a.length; i++) selisih |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return selisih === 0;
}

// ----------------------------------------------------------------------------- kata sandi
async function turunkan(sandi: string, salt: Uint8Array<ArrayBuffer>, iterasi: number): Promise<string> {
  const kunci = await crypto.subtle.importKey('raw', encoder.encode(sandi), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iterasi }, kunci, 256);
  return keHex(bits);
}

/** Membuat hash baru dari kata sandi (salt acak). Simpan hasilnya di pengguna.password_hash. */
export async function hashKataSandi(sandi: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await turunkan(sandi, salt, ITERASI);
  return `pbkdf2_sha256$${ITERASI}$${keHex(salt)}$${hash}`;
}

/** Memeriksa kata sandi terhadap hash tersimpan. */
export async function cekKataSandi(sandi: string, tersimpan: string): Promise<boolean> {
  const bagian = tersimpan.split('$');
  if (bagian.length !== 4 || bagian[0] !== 'pbkdf2_sha256') return false;
  const iterasi = Number(bagian[1]);
  if (!Number.isInteger(iterasi) || iterasi < 1 || iterasi > ITERASI) return false;
  const hash = await turunkan(sandi, dariHex(bagian[2]), iterasi);
  return samaAman(hash, bagian[3]);
}

// Hash pembanding supaya waktu respons sama baik username ada maupun tidak.
export const HASH_PALSU = `pbkdf2_sha256$${ITERASI}$00000000000000000000000000000000$${'0'.repeat(64)}`;

// ----------------------------------------------------------------------------- token sesi
interface IsiToken extends PenggunaPublik {
  exp: number; // detik sejak epoch
}

async function kunciHmac(rahasia: string): Promise<CryptoKey> {
  return crypto.subtle.importKey('raw', encoder.encode(rahasia), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

export async function buatToken(pengguna: PenggunaPublik, rahasia: string): Promise<string> {
  const isi: IsiToken = { ...pengguna, exp: Math.floor(Date.now() / 1000) + MASA_SESI_DETIK };
  const badan = keBase64Url(encoder.encode(JSON.stringify(isi)));
  const tanda = await crypto.subtle.sign('HMAC', await kunciHmac(rahasia), encoder.encode(badan));
  return `${badan}.${keBase64Url(tanda)}`;
}

/** Mengembalikan pengguna jika token sah & belum kedaluwarsa, selain itu null. */
export async function bacaToken(token: string, rahasia: string): Promise<PenggunaPublik | null> {
  const [badan, tanda] = token.split('.');
  if (!badan || !tanda) return null;
  try {
    const sah = await crypto.subtle.verify('HMAC', await kunciHmac(rahasia), dariBase64Url(tanda), encoder.encode(badan));
    if (!sah) return null;
    const isi = JSON.parse(new TextDecoder().decode(dariBase64Url(badan))) as IsiToken;
    if (typeof isi.exp !== 'number' || isi.exp < Math.floor(Date.now() / 1000)) return null;
    return { id: isi.id, username: isi.username, nama: isi.nama, peran: isi.peran };
  } catch {
    return null;
  }
}
