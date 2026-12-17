// Dijalankan otomatis sebelum `npm run dev` (lihat "predev" di package.json).
// 1. Wrangler menolak start jika folder static assets (dist/client) belum ada.
//    Saat pengembangan, tampilan dilayani Vite (port 5173), jadi folder ini cukup dibuat kosong.
// 2. Jika .dev.vars belum ada, buat otomatis dengan SESSION_SECRET acak (hanya di komputer ini;
//    file ini ada di .gitignore, tidak pernah ikut ke GitHub). File yang sudah ada tidak diubah.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';

mkdirSync(new URL('../dist/client', import.meta.url), { recursive: true });

const devVars = new URL('../.dev.vars', import.meta.url);
const acak = () => `SESSION_SECRET=${randomBytes(32).toString('hex')}`;
if (!existsSync(devVars)) {
  writeFileSync(devVars, `# Dibuat otomatis oleh scripts/siapkan-dev.mjs. Jangan di-commit.\n${acak()}\n`);
  console.log('.dev.vars dibuat otomatis (SESSION_SECRET acak).');
} else {
  // Disalin dari .dev.vars.example tapi nilai contohnya belum diganti: ganti otomatis.
  const isi = readFileSync(devVars, 'utf8');
  if (/^SESSION_SECRET=ganti-dengan/m.test(isi)) {
    writeFileSync(devVars, isi.replace(/^SESSION_SECRET=ganti-dengan.*$/m, acak()));
    console.log('SESSION_SECRET contoh di .dev.vars diganti dengan nilai acak.');
  }
}
