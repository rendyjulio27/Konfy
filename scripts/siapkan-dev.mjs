// Dijalankan otomatis sebelum `npm run dev` (lihat "predev" di package.json).
// Wrangler menolak start jika folder static assets (dist/client) belum ada.
// Saat pengembangan, tampilan dilayani Vite (port 5173), jadi folder ini cukup dibuat kosong.
import { mkdirSync } from 'node:fs';

mkdirSync(new URL('../dist/client', import.meta.url), { recursive: true });
