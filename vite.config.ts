import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

// Frontend (React + Vite + Tailwind) dibangun ke dist/client dan disajikan oleh Worker
// sebagai static assets (lihat wrangler.jsonc). Saat `npm run dev`, permintaan /api
// diteruskan ke Worker lokal (wrangler dev) di port 8787.
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@shared': fileURLToPath(new URL('./src/server/shared', import.meta.url)),
    },
  },
  build: {
    outDir: 'dist/client',
    emptyOutDir: true,
  },
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:8787',
    },
  },
});
