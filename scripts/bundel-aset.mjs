// Deploy cadangan (docs/rencana-website.md bagian 8): file tampilan hasil `npm run build` dibundel
// ke dalam Worker, karena unggah static assets ditolak di lingkungan deploy kelompok.
// Hasil: dist/worker-produksi.mjs (dipakai wrangler.produksi.jsonc). Pengembangan lokal tidak berubah.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, extname } from 'node:path';

const AKAR = 'dist/client';
const TIPE = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.txt': 'text/plain; charset=utf-8',
  '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon', '.json': 'application/json',
};
const semua = (d) =>
  readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? semua(join(d, e.name)) : [join(d, e.name)]));

const aset = {};
for (const f of semua(AKAR)) {
  const p = '/' + relative(AKAR, f).split('\\').join('/');
  if (p === '/_headers') continue; // isinya (noindex) dipasang langsung di bawah
  aset[p] = [TIPE[extname(f)] ?? 'application/octet-stream', readFileSync(f).toString('base64')];
}

writeFileSync('dist/worker-produksi.mjs', `// DIBUAT OTOMATIS oleh scripts/bundel-aset.mjs. Jangan diedit.
import worker from '../src/server/index.ts';
const ASET = ${JSON.stringify(aset)};
const isi = new Map();
const bytes = (p) => isi.get(p) ?? isi.set(p, Uint8Array.from(atob(ASET[p][1]), (c) => c.charCodeAt(0))).get(p);
export default {
  ...worker,
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (url.pathname.startsWith('/api/')) return worker.fetch(req, env, ctx);
    if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('Method Not Allowed', { status: 405 });
    const p = ASET[url.pathname] ? url.pathname : '/index.html'; // SPA: rute lain -> index.html
    return new Response(req.method === 'HEAD' ? null : bytes(p), {
      headers: {
        'content-type': ASET[p][0],
        'cache-control': p.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
        'x-robots-tag': 'noindex, nofollow',
      },
    });
  },
};
`);
console.log(`Bundel ${Object.keys(aset).length} file -> dist/worker-produksi.mjs`);
