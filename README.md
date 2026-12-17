# Konfy

Sistem terintegrasi **ERP–SCM–CRM** untuk KONFY Shoescare (tugas akhir SIM, kelompok 7).
Aturan proyek lengkap ada di [`CLAUDE.md`](./CLAUDE.md). **Baca dulu sebelum mengerjakan apa pun.**

Teknologi: Cloudflare Workers + Hono, Cloudflare D1 (SQLite), React + Vite + Tailwind, TypeScript.

---

## 1. Menjalankan di komputer sendiri

Butuh [Node.js](https://nodejs.org) versi 20 ke atas dan [Git](https://git-scm.com).

```bash
git clone https://github.com/rendyjulio27/Konfy.git
cd Konfy
npm install

# rahasia lokal (file ini TIDAK ikut ke GitHub)
cp .dev.vars.example .dev.vars
# lalu buka .dev.vars dan ganti SESSION_SECRET dengan teks acak minimal 32 karakter

# siapkan database lokal (skema + data contoh)
npm run db:setup

# jalankan (API di :8787, tampilan di :5173)
npm run dev
```

Buka <http://localhost:5173> (website pelanggan) dan <http://localhost:5173/admin> (panel admin). Akun contoh (hanya untuk lokal): `admin_contoh` atau `owner_contoh`,
kata sandi `KonfyContoh!2026`. **Jangan pernah menjalankan `db/seed.sql` di database produksi.**

Perintah lain: `npm run cek-tipe` (periksa TypeScript), `npm run build` (bangun frontend).

---

## 2. Cara kelompok bekerja lewat GitHub

Ide dasarnya: **`main` adalah versi yang rapi dan dipakai bersama.** Tiap orang bekerja di
**branch** miliknya sendiri, lalu menggabungkannya ke `main` lewat **Pull Request (PR)** setelah diperiksa.
Dengan begitu pekerjaan orang lain tidak tertimpa.

| Tugas | Branch | Folder yang boleh diubah |
|---|---|---|
| 1. Kerangka, database & UI | `fitur-db-ui` | `db/`, `src/server/shared/`, `src/web/components/`, konfigurasi root |
| 3. ERP | `fitur-erp` | `src/server/erp/`, `src/web/erp/` |
| 4. SCM | `fitur-scm` | `src/server/scm/`, `src/web/scm/` |
| 5. CRM | `fitur-crm` | `src/server/crm/`, `src/web/crm/` |
| 6. Integrasi | `fitur-integrasi` | `src/server/integrasi/` |
| 2. Rencana SaaS | (bebas) | `docs/` |

### Langkah harian

```bash
# 1. Ambil versi terbaru dari main (SELALU lakukan sebelum mulai)
git checkout main
git pull origin main

# 2. Pindah ke branch tugasmu (pertama kali: buat dulu)
git checkout -b fitur-scm          # sekali saja, ganti sesuai tugasmu
git checkout fitur-scm             # hari berikutnya
git merge main                     # bawa pembaruan terbaru dari main ke branch-mu

# 3. Kerjakan, lalu simpan perubahan
git status                         # lihat file apa yang berubah
git add src/server/scm src/web/scm # tambahkan folder tugasmu (hindari `git add .` buta)
git commit -m "SCM: tambah halaman Master Bahan"

# 4. Kirim ke GitHub
git push -u origin fitur-scm       # pertama kali
git push                           # selanjutnya
```

### Menggabungkan ke `main` (Pull Request)

1. Di GitHub, buka tab **Pull requests** → **New pull request**.
2. Pilih `base: main` dan `compare: <branch-mu>`.
3. Tulis ringkasan: apa yang dibuat dan cara mengujinya. Minta minimal satu anggota lain memeriksa.
4. Setelah disetujui, klik **Merge pull request**.
5. Semua orang menjalankan `git checkout main && git pull origin main` untuk mengambil hasilnya.

Kalau muncul **konflik** saat `git merge main`: biasanya karena dua orang mengubah file yang sama.
Itu tanda ada yang mengubah folder yang bukan miliknya. Hubungi PIC tugas yang bersangkutan, jangan menimpa asal.

### Aturan main

- **Hanya ubah folder tugasmu.** Butuh perubahan di `shared/`, `components/`, atau `db/schema.sql`?
  Minta ke PIC Tugas 1. Skema database dipakai semua modul.
- Pakai nama tabel di `db/schema.sql` dan fungsi kontrak di `src/server/shared/kontrak.ts`. Jangan membuat versi sendiri.
- Pesan commit jelas dan singkat, dalam Bahasa Indonesia (contoh: `ERP: hitung HPP per pesanan`).
- Jangan push langsung ke `main`; selalu lewat PR.

### Repo ini PUBLIK, jadi jangan pernah commit:

- API key, kata sandi, token, atau file `.env` / `.dev.vars` (sudah ada di `.gitignore`).
- Data pelanggan asli (nama, nomor HP, alamat). Pakai data contoh.
- Kalau sudah terlanjur ter-push: **segera beri tahu kelompok**. Rahasia yang pernah terunggah harus dianggap bocor dan diganti.

---

## 3. Struktur kerangka

```
db/schema.sql, seed.sql, reset.sql    skema, data contoh, reset lokal
src/server/index.ts                   pintu masuk API (Hono), login melindungi semua /api/*
src/server/shared/                    tipe data, helper DB & uang, login, tipe kontrak antar modul
src/server/{crm,scm,erp,integrasi}/   API tiap modul (mulai dari rute /ping)
src/web/components/                   komponen UI bersama + layout (sidebar responsif)
src/web/{crm,scm,erp}/index.tsx       daftar sub-menu tiap modul
```

Menambah halaman di modulmu: buat komponen di folder modulmu, lalu isi `halaman: <Komponenmu />` pada
butir menunya di `src/web/<modul>/index.tsx`. Rute dan sidebar terbentuk otomatis; `App.tsx` tidak perlu diubah.
Memanggil API dari halaman: `api.get('/scm/...')` dari `src/web/api.ts`.

## 4. Deploy (hanya PIC / owner)

```bash
npx wrangler login
npx wrangler d1 create konfy-db              # salin database_id ke wrangler.jsonc
npx wrangler d1 execute konfy-db --remote --file=db/schema.sql
npx wrangler secret put SESSION_SECRET
npm run deploy
```

Buat akun admin asli dengan kata sandi sendiri; **jangan** menjalankan `db/seed.sql` di `--remote`.

Deploy kelompok saat ini: **https://konfy.sim-kelompok7.workers.dev**, dibuat dengan `npm run deploy:bundel`
(file tampilan dibundel ke dalam Worker; alasannya di `docs/rencana-website.md` bagian 8). Dari laptop sendiri,
`npm run deploy` biasa juga boleh. Setelah `database_id` online dipakai, jalankan `npm run db:setup` sekali
supaya database lokal untuk ID itu terisi.
