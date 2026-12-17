# Uji Integrasi ERP–SCM–CRM (Tugas 6)

PIC: Rafan Zahir Riza · Tanggal uji: 15 Desember 2026, diulang 16 Desember 2026 setelah website pelanggan ditambah · Hasil: **63 dari 63 pemeriksaan lolos**

Dokumen ini mencatat bukti bahwa ketiga modul sudah terhubung: staf cukup melakukan **satu aksi**
(bayar, ubah status, catat pembelian/produksi), dan modul lain ikut berubah sendiri tanpa input ganda
(syarat CLAUDE.md bagian 15, FigJam bagian 8).

## Apa yang disambungkan

| Kejadian (pemicu) | Yang otomatis terjadi | Kode |
|---|---|---|
| Pembayaran terverifikasi di CRM | ERP mencatat pendapatan bersih | `integrasi/pemicu.ts` → `catatPendapatan` |
| Pesanan masuk **Packing** | SCM memotong stok sesuai resep, lalu ERP mencatat HPP | `potongStokPesanan` → `catatHpp` |
| Klaim **cuci ulang** masuk Packing | SCM memotong stok lagi, ERP mencatat **biaya garansi** (tanpa pendapatan) | `potongStokPesanan` → `catatBiayaGaransi` |
| Pesanan **dibatalkan** (hanya sebelum Packing) | ERP membatalkan pendapatan (refund), stok tidak disentuh | `batalkanPendapatan` |
| **Tanggal 1 tiap bulan**, 08.00 WIB | Komisi teknisi, kurir & dropper bulan lalu masuk ERP sebagai biaya | `integrasi/komisi.ts` (Cron Trigger) |
| Pembelian bahan dicatat di SCM | Uang keluar di arus kas ERP, nilai persediaan naik (bukan biaya) | sudah tersambung di modul SCM/ERP |
| Produksi batch dicatat di SCM | Modal per ml dihitung dan dipakai HPP pesanan berikutnya | sudah tersambung di modul SCM |

Semua fungsi kontrak aman dipanggil ulang: stok, HPP, pendapatan, dan komisi tidak pernah tercatat dua kali.

## Hasil per skenario (CLAUDE.md bagian 15)

Data uji: database contoh (`db/seed.sql`). Angka resep dan harga adalah data contoh.

| No | Skenario | Langkah staf | Hasil yang diperiksa | Status |
|---|---|---|---|---|
| 1 | Pelanggan memesan layanan | Buat pesanan Deep Cleaning 2 pasang, bayar, majukan sampai Packing | Sebelum Packing stok utuh. Saat Packing: sabun −80 ml, parfum −6 ml, dust bag/silica/label −2 pcs, alat tidak dipotong. HPP Rp5.728 = nilai bahan keluar di kartu stok | Lolos |
| 2 | Stok menipis → pesan ke pemasok | (tidak ada, otomatis) | Silica gel sisa 6 (minimum 30) berstatus *Hampir Habis* dan muncul saran jumlah belanja | Lolos |
| 3 | Barang dari pemasok diterima | Catat nota pembelian silica gel 100 pcs × Rp420 | Stok +100, tercatat di kartu stok, uang keluar Rp42.000 di arus kas, nilai persediaan naik, biaya operasional **tidak** bertambah | Lolos |
| 4 | Pembayaran tercatat di keuangan | Tandai lunas (QRIS) | Pendapatan bersih = 120.000 − 10.000 (promo) − 3.000 (referral) + 1.000 (biaya layanan) = **Rp108.000**, masuk laporan laba-rugi | Lolos |
| 5 | Riwayat transaksi pelanggan diperbarui | Ubah status ke Selesai | Poin pelanggan bertambah, pesanan muncul di riwayat, laba pesanan (Rp108.000 − HPP) masuk laporan | Lolos |
| 6 | Pembatalan / retur | Batalkan pesanan di tahap Inspeksi; buat klaim cuci ulang dari pesanan Selesai | Batal: pembayaran jadi refund, pendapatan dibatalkan, stok tidak dipotong. Pesanan lewat Packing tidak bisa dibatalkan. Cuci ulang: bahan dipotong lagi, tercatat biaya garansi, tanpa pendapatan | Lolos |
| 7 | Produksi batch sabun | Catat produksi 1.000 ml dari aquadest 900 ml + surfaktan 100 ml | Bahan baku berkurang, sabun +1.000 ml, modal per ml = Rp15.000 / 1.000 ml = Rp15, HPP pesanan berikutnya memakai modal terbaru | Lolos |
| W | Pesan dari website pelanggan | Pelanggan memesan & membayar di `/layanan` (API publik `/api/toko`), staf memajukan ke Packing | Harga add-on dihitung server (nilai dari klien diabaikan), kode promo salah ditolak, kode pesanan `SC-YYYYMMDD-NNNN`, pelanggan dikenali dari nomor HP, pesanan tidak bisa dilihat/dibayar dengan nomor HP lain, bayar → lunas & pendapatan bersih Rp47.500 tercatat di ERP, bayar ulang ditolak, Packing → stok terpotong & HPP tercatat | Lolos |
| + | Komisi awal bulan | (tidak ada, jadwal otomatis) | Jadwal 1 Des 2026 mencatat komisi teknisi November Rp140.000 atas nama sistem; dijalankan ulang tidak dobel | Lolos |

Pemeriksaan penutup: stok setiap bahan sama dengan jumlah seluruh mutasinya di kartu stok, dan setiap
pesanan lunas yang sudah Packing punya pendapatan dan HPP.

## Cara menjalankan ulang

```bash
npm install
npx tsx src/server/integrasi/uji/uji-integrasi.mts
```

Butuh Node.js 22.5 atau lebih baru. Uji ini memakai database SQLite di memori yang dimuat dari
`db/schema.sql` dan `db/seed.sql`, jadi tidak mengubah database lokal siapa pun.

Untuk mencoba jadwal komisi di Worker lokal:

```bash
npx wrangler dev --test-scheduled
# lalu buka: http://localhost:8787/__scheduled?cron=0+1+1+*+*
```

## Catatan

- Data pesanan memakai modul pesanan sendiri dengan data contoh, karena akses ke website Konfy (API/ekspor)
  belum dikonfirmasi engineer Konfy. Ini rencana cadangan yang sudah tertulis di FigJam bagian 4 dan CLAUDE.md bagian 8.
- Stock opname tidak ada lagi di sistem (dihapus atas permintaan owner, CLAUDE.md bagian 7.2).
- Komisi bulanan otomatis memakai logika yang sama dengan tombol "Proses komisi" di menu Biaya ERP,
  sehingga hanya ada satu aturan pencatatan komisi.
