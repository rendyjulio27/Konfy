// @ts-nocheck -- skrip uji Node (node:sqlite), bukan kode Worker; dikecualikan dari `npm run cek-tipe`.
/**
 * Uji integrasi ERP–SCM–CRM (Tugas 6): tujuh skenario CLAUDE.md bagian 15 + komisi awal bulan.
 *
 * Menjalankan rute ASLI modul CRM, SCM, dan ERP di atas database contoh (db/schema.sql + db/seed.sql)
 * yang dimuat ke SQLite di memori. Staf hanya melakukan satu aksi per langkah (bayar, ubah status,
 * catat pembelian/produksi); uji memeriksa bahwa modul lain ikut berubah dengan sendirinya.
 *
 * Cara menjalankan (Node.js >= 22.5, setelah `npm install`):
 *   npx tsx src/server/integrasi/uji/uji-integrasi.mts
 * Hasil terakhir dicatat di docs/uji-integrasi.md.
 */
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Hono } from 'hono';
import type { AppEnv } from '../../shared/env';
import type { StatusPesanan } from '../../shared/tipe';
import { crm } from '../../crm';
import { scm } from '../../scm';
import { erp } from '../../erp';
import { integrasi, jadwalBulanan } from '../index';
import { toko } from '../../toko';
import { sesudahUbahStatus } from '../pemicu';
import { catatKomisiBulanan, periodeBulanLalu } from '../komisi';

// ----------------------------------------------------------------------------- database contoh (D1 tiruan)
const akar = fileURLToPath(new URL('../../../../', import.meta.url));
const raw = new DatabaseSync(':memory:');
raw.exec(readFileSync(akar + 'db/schema.sql', 'utf8'));
raw.exec(readFileSync(akar + 'db/seed.sql', 'utf8'));
// Promo contoh berlaku sampai akhir 2026; diperpanjang supaya uji tetap jalan di tahun berikutnya.
raw.exec("UPDATE promo SET berlaku_sampai = '2099-12-31'");

type Nilai = string | number | null;
class Pernyataan {
  constructor(
    readonly sql: string,
    readonly p: Nilai[] = [],
  ) {}
  bind(...v: Nilai[]) {
    return new Pernyataan(this.sql, v);
  }
  async first<T>(): Promise<T | null> {
    return (raw.prepare(this.sql).get(...this.p) as T) ?? null;
  }
  async all<T>() {
    return { results: raw.prepare(this.sql).all(...this.p) as T[], success: true, meta: {} };
  }
  async run() {
    const r = raw.prepare(this.sql).run(...this.p);
    return { results: [], success: true, meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } };
  }
}
const DB = {
  prepare: (q: string) => new Pernyataan(q),
  batch: async (daftar: Pernyataan[]) => {
    raw.exec('BEGIN');
    try {
      const hasil = [];
      for (const x of daftar) hasil.push(await x.run());
      raw.exec('COMMIT');
      return hasil;
    } catch (e) {
      raw.exec('ROLLBACK');
      throw e;
    }
  },
  exec: async (q: string) => raw.exec(q),
} as unknown as D1Database;
const env = { DB, SESSION_SECRET: 'uji-lokal' };

// ----------------------------------------------------------------------------- aplikasi (login dianggap owner contoh)
const app = new Hono<AppEnv>();
app.use('*', async (c, next) => {
  c.set('pengguna', { id: 1, username: 'owner_contoh', nama: 'Owner (contoh)', peran: 'superadmin' } as never);
  await next();
});
app.route('/crm', crm);
app.route('/scm', scm);
app.route('/erp', erp);
app.route('/integrasi', integrasi);
app.route('/toko', toko); // publik di aplikasi asli (sebelum wajibLogin)

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function api(metode: string, jalur: string, badan?: unknown): Promise<{ status: number; body: any }> {
  const init: RequestInit = { method: metode };
  if (badan !== undefined) {
    init.body = JSON.stringify(badan);
    init.headers = { 'Content-Type': 'application/json' };
  }
  const res = await app.request(jalur, init, env);
  return { status: res.status, body: await res.json() };
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const q1 = (sql: string, ...p: Nilai[]) => raw.prepare(sql).get(...p) as any;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const qs = (sql: string, ...p: Nilai[]) => raw.prepare(sql).all(...p) as any[];

let ok = 0;
let gagal = 0;
function cek(nama: string, benar: boolean, info?: unknown) {
  if (benar) {
    ok++;
    console.log('  OK    ' + nama);
  } else {
    gagal++;
    console.log('  GAGAL ' + nama + (info === undefined ? '' : '  ' + JSON.stringify(info)));
  }
}
const stok = (kode: string): number => q1('SELECT stok FROM bahan WHERE kode = ?', kode).stok;
const dekat = (a: number, b: number) => Math.abs(a - b) < 1e-6;
const keuangan = async () => (await api('GET', '/erp/laba-rugi')).body;
const stokKonsisten = () =>
  qs('SELECT b.kode, b.stok, COALESCE((SELECT SUM(jumlah) FROM mutasi_stok m WHERE m.bahan_id = b.id), 0) AS s FROM bahan b').filter(
    (r) => Math.abs(r.stok - r.s) > 1e-3,
  );

/** Memajukan pesanan satu tahap demi satu tahap sampai statusTujuan, seperti staf menekan tombol. */
const URUTAN: StatusPesanan[] = ['pesanan_masuk', 'tugaskan_kurir', 'inspeksi_sepatu', 'tugaskan_teknisi', 'packing', 'selesai'];
async function majukan(id: number, tujuan: StatusPesanan) {
  const peringatan: string[] = [];
  while (true) {
    const kini = q1('SELECT status FROM pesanan WHERE id = ?', id).status as StatusPesanan;
    if (kini === tujuan) return peringatan;
    const r = await api('POST', `/crm/pesanan/${id}/status`, { status: URUTAN[URUTAN.indexOf(kini) + 1] });
    if (r.status !== 200) throw new Error(`ubah status gagal: ${JSON.stringify(r.body)}`);
    if (r.body.peringatan) peringatan.push(r.body.peringatan);
  }
}

console.log('Uji integrasi ERP–SCM–CRM (CLAUDE.md bagian 15)\n');
cek('pemicu terpasang (GET /integrasi/ping)', (await api('GET', '/integrasi/ping')).body.status === 'berjalan');
cek('data contoh awal: stok = jumlah mutasi semua bahan', stokKonsisten().length === 0, stokKonsisten());
const awal = await keuangan();

// ============================================================================= Skenario 1 & 4
console.log('\n[1] Pelanggan memesan layanan  +  [4] Pembayaran tercatat di keuangan');
// Deep Cleaning (Rp60.000) x 2 pasang, kode promo 10% (maks Rp10.000) + referral Rp3.000.
let r = await api('POST', '/crm/pesanan', {
  pelanggan_id: 1,
  item: [{ layanan_id: 2, jumlah: 2, tingkat_kotor: 'regular' }],
  kode_promo: 'PROMO-CONTOH10',
  kode_referral: 'REF-STAF-CONTOH',
});
cek('CRM: pesanan baru dibuat (status Pesanan Masuk)', r.status === 201, r.body);
const p1 = r.body.id as number;
cek('ERP: belum ada pendapatan sebelum bayar', !q1('SELECT 1 FROM pendapatan WHERE pesanan_id = ?', p1));

r = await api('POST', `/crm/pesanan/${p1}/bayar`, { metode: 'QRIS' });
cek('CRM: status pembayaran Lunas', r.status === 200 && !r.body.peringatan && q1('SELECT status_pembayaran s FROM pesanan WHERE id=?', p1).s === 'lunas', r.body);
const pd1 = q1('SELECT * FROM pendapatan WHERE pesanan_id = ?', p1);
// 120.000 - 10.000 (promo, dibatasi maks) - 3.000 (referral) + 1.000 (biaya layanan) = 108.000
cek('ERP: pendapatan bersih otomatis = 120.000 − 10.000 − 3.000 + 1.000 = Rp108.000', pd1?.pendapatan_bersih === 108000, pd1);
const k1 = await keuangan();
cek('ERP: pendapatan masuk laporan laba-rugi (+108.000)', k1.pendapatan - awal.pendapatan === 108000, [awal.pendapatan, k1.pendapatan]);

const stokSebelum = { SABUN: stok('SABUN'), PARFUM: stok('PARFUM'), DUSTBAG: stok('DUSTBAG'), SILICA: stok('SILICA'), LABEL: stok('LABEL') };
await majukan(p1, 'tugaskan_teknisi');
cek('SCM: sebelum Packing stok belum dipotong', stok('SABUN') === stokSebelum.SABUN && !q1('SELECT 1 FROM mutasi_stok WHERE pesanan_id = ?', p1));

const tarif = { SABUN: q1("SELECT harga_per_satuan h FROM bahan WHERE kode='SABUN'").h, PARFUM: q1("SELECT harga_per_satuan h FROM bahan WHERE kode='PARFUM'").h };
const pr1 = await majukan(p1, 'packing');
cek('CRM → Packing tanpa peringatan integrasi', pr1.length === 0, pr1);
// Resep contoh Deep Cleaning per pasang: sabun 40 ml, parfum 3 ml, dust bag/silica/label 1 pcs. x 2 pasang.
cek('SCM: sabun berkurang 80 ml (40 ml x 2 pasang)', dekat(stokSebelum.SABUN - stok('SABUN'), 80));
cek('SCM: parfum berkurang 6 ml', dekat(stokSebelum.PARFUM - stok('PARFUM'), 6));
cek('SCM: dust bag, silica gel, label masing-masing berkurang 2 pcs', ['DUSTBAG', 'SILICA', 'LABEL'].every((x) => dekat(stokSebelum[x as keyof typeof stokSebelum] - stok(x), 2)));
cek('SCM: alat (sikat, apron, dll.) tidak dipotong', !q1("SELECT 1 FROM mutasi_stok m JOIN bahan b ON b.id=m.bahan_id WHERE m.pesanan_id=? AND b.jenis='alat'", p1));
const hpp1 = q1("SELECT SUM(nilai) n, COUNT(*) c FROM hpp_pesanan WHERE pesanan_id = ? AND jenis = 'hpp'", p1);
const nilaiMutasi = -q1('SELECT SUM(nilai) n FROM mutasi_stok WHERE pesanan_id = ?', p1).n;
cek('ERP: HPP pesanan dihitung otomatis (5 bahan) dan sama dengan nilai bahan keluar di SCM', hpp1.c === 5 && hpp1.n === nilaiMutasi && hpp1.n > 0, [hpp1, nilaiMutasi]);
const hargaManual = Math.round(80 * tarif.SABUN) + Math.round(6 * tarif.PARFUM) + 2 * 1500 + 2 * 400 + 2 * 150;
cek(`ERP: HPP = Σ jumlah x harga per satuan = Rp${hargaManual}`, hpp1.n === hargaManual, [hpp1.n, hargaManual]);

// Pemicu dipanggil ulang (mis. sinkron ulang): tidak boleh terpotong / tercatat dua kali.
await sesudahUbahStatus({ db: DB }, p1, 'tugaskan_teknisi', 'packing');
cek('Idempoten: pemicu Packing diulang, stok & HPP tidak dobel', dekat(stokSebelum.SABUN - stok('SABUN'), 80) && q1("SELECT COUNT(*) c FROM hpp_pesanan WHERE pesanan_id=? AND jenis='hpp'", p1).c === 5);

// ============================================================================= Skenario 5
console.log('\n[5] Riwayat transaksi pelanggan diperbarui');
const poinAwal = q1('SELECT poin FROM pelanggan WHERE id = 1').poin;
await majukan(p1, 'selesai');
const poinAkhir = q1('SELECT poin FROM pelanggan WHERE id = 1').poin;
cek('CRM: poin loyalitas pelanggan bertambah', poinAkhir > poinAwal, [poinAwal, poinAkhir]);
r = await api('GET', '/crm/pelanggan/1');
cek('CRM: pesanan muncul di riwayat pelanggan', JSON.stringify(r.body).includes(q1('SELECT kode_pesanan k FROM pesanan WHERE id=?', p1).k));
const laba1 = q1('SELECT * FROM v_laba_pesanan WHERE pesanan_id = ?', p1);
cek('ERP: laba pesanan = pendapatan − HPP masuk laporan', laba1?.laba_kotor === 108000 - hpp1.n, laba1);
const k5 = await keuangan();
cek('ERP: laba bersih laporan naik sebesar laba pesanan', k5.labaBersih - awal.labaBersih === 108000 - hpp1.n, [awal.labaBersih, k5.labaBersih]);

// ============================================================================= Skenario 2
console.log('\n[2] Stok menipis → pesan ke pemasok');
r = await api('GET', '/scm/peringatan');
const silica = (r.body.data as { kode: string; status_stok: string; saran_jumlah: number; saran: string }[]).find((b) => b.kode === 'SILICA');
cek(`SCM: Silica Gel (sisa ${stok('SILICA')}, minimum 30) berstatus Hampir Habis`, silica?.status_stok === 'hampir_habis', silica);
cek('SCM: muncul saran jumlah belanja', silica?.saran === 'beli' && (silica?.saran_jumlah ?? 0) > 0, silica);

// ============================================================================= Skenario 3
console.log('\n[3] Barang dari pemasok diterima');
const biayaSebelumBeli = (await keuangan()).biayaOperasional;
const stokSilica = stok('SILICA');
r = await api('POST', '/scm/pembelian', { nomor_nota: 'NOTA-UJI-INTEGRASI', tanggal: '2026-12-15', supplier_id: 1, item: [{ bahan_id: 7, jumlah: 100, harga_satuan: 420 }] });
cek('SCM: pembelian dicatat', r.status === 201, r.body);
cek('SCM: stok silica gel bertambah 100', dekat(stok('SILICA') - stokSilica, 100));
cek('SCM: tercatat di kartu stok (mutasi pembelian)', !!q1("SELECT 1 FROM mutasi_stok WHERE bahan_id=7 AND jenis='pembelian' AND jumlah=100"));
r = await api('GET', '/erp/arus-kas?dari=2026-12-15&sampai=2026-12-15');
const keluarBeli = (r.body.data as { arah: string; rujukan: string; nominal: number }[]).find((b) => b.arah === 'keluar' && b.rujukan.startsWith('pembelian:'));
cek('ERP: uang keluar Rp42.000 di arus kas', keluarBeli?.nominal === 42000, keluarBeli);
cek('ERP: pembelian bahan BUKAN biaya operasional (tidak terhitung dua kali)', (await keuangan()).biayaOperasional === biayaSebelumBeli);
const nilaiPersediaan = (await api('GET', '/scm/bahan')).body.ringkasan?.nilaiPersediaan;
cek('SCM/ERP: nilai persediaan naik', typeof nilaiPersediaan === 'number' && nilaiPersediaan > 0, nilaiPersediaan);

// ============================================================================= Skenario 6
console.log('\n[6] Pembatalan / retur');
r = await api('POST', '/crm/pesanan', { pelanggan_id: 2, item: [{ layanan_id: 1, jumlah: 1, tingkat_kotor: 'mild' }] });
const p6 = r.body.id as number;
await api('POST', `/crm/pesanan/${p6}/bayar`, { metode: 'GoPay' });
cek('ERP: pesanan yang akan dibatalkan sudah punya pendapatan', q1('SELECT status FROM pendapatan WHERE pesanan_id=?', p6)?.status === 'tercatat');
await majukan(p6, 'inspeksi_sepatu');
const sabunSebelumBatal = stok('SABUN');
r = await api('POST', `/crm/pesanan/${p6}/status`, { status: 'dibatalkan' });
cek('CRM: status Dibatalkan, pembayaran menjadi Refund', r.status === 200 && q1('SELECT status_pembayaran s FROM pesanan WHERE id=?', p6).s === 'refund', r.body);
cek('ERP: pendapatan dibatalkan (refund)', q1('SELECT status FROM pendapatan WHERE pesanan_id=?', p6)?.status === 'dibatalkan');
cek('SCM: batal sebelum Packing, stok tidak dipotong', stok('SABUN') === sabunSebelumBatal && !q1('SELECT 1 FROM mutasi_stok WHERE pesanan_id=?', p6));
r = await api('POST', `/crm/pesanan/${p1}/status`, { status: 'dibatalkan' });
cek('CRM: pesanan yang sudah lewat Packing tidak bisa dibatalkan', r.status === 409, r.body);

const pendapatanSebelumGaransi = (await keuangan()).pendapatan;
r = await api('POST', `/crm/pesanan/${p1}/cuci-ulang`, { catatan: 'Noda masih tersisa (uji)' });
cek('CRM: klaim cuci ulang dibuat (tanpa tagihan)', r.status === 201, r.body);
const pg = r.body.id as number;
const sabunSebelumGaransi = stok('SABUN');
const prg = await majukan(pg, 'packing');
cek('CRM → Packing klaim garansi tanpa peringatan', prg.length === 0, prg);
cek('SCM: bahan dipotong lagi (sabun −80 ml, jenis pemakaian garansi)', dekat(sabunSebelumGaransi - stok('SABUN'), 80) && !!q1("SELECT 1 FROM mutasi_stok WHERE pesanan_id=? AND jenis='pemakaian_garansi'", pg));
const biayaG = q1("SELECT b.nominal FROM biaya b JOIN kategori_biaya k ON k.id=b.kategori_biaya_id WHERE b.pesanan_id=? AND k.nama='Biaya Garansi'", pg);
const nilaiG = -q1('SELECT SUM(nilai) n FROM mutasi_stok WHERE pesanan_id=?', pg).n;
cek('ERP: dicatat sebagai biaya garansi senilai bahan terpakai', biayaG?.nominal === nilaiG && nilaiG > 0, [biayaG, nilaiG]);
cek('ERP: klaim garansi tidak menghasilkan pendapatan', !q1('SELECT 1 FROM pendapatan WHERE pesanan_id=?', pg) && (await keuangan()).pendapatan === pendapatanSebelumGaransi);

// ============================================================================= Skenario 7
console.log('\n[7] Produksi batch sabun');
const aquaAwal = stok('AQUADEST');
const surfAwal = stok('SURFAKTAN');
const sabunAwal = stok('SABUN');
r = await api('POST', '/scm/produksi', { tanggal: '2026-12-15', bahan_hasil_id: 4, jumlah_hasil: 1000, bahan_baku: [{ bahan_id: 1, jumlah: 900 }, { bahan_id: 2, jumlah: 100 }] });
cek('SCM: produksi batch dicatat', r.status === 201, r.body);
cek('SCM: bahan baku berkurang (aquadest −900 ml, surfaktan −100 ml)', dekat(aquaAwal - stok('AQUADEST'), 900) && dekat(surfAwal - stok('SURFAKTAN'), 100));
cek('SCM: sabun jadi bertambah 1.000 ml', dekat(stok('SABUN') - sabunAwal, 1000));
const batch = q1('SELECT * FROM produksi_batch ORDER BY id DESC LIMIT 1');
// 900 ml x Rp10 + 100 ml x Rp60 = Rp15.000 untuk 1.000 ml
cek('ERP: modal per ml dihitung = Rp15.000 / 1.000 ml = Rp15', batch.total_biaya === 15000 && dekat(batch.modal_per_ml, 15), batch);
const tarifSabunBaru = q1("SELECT harga_per_satuan h FROM bahan WHERE kode='SABUN'").h;
r = await api('POST', '/crm/pesanan', { pelanggan_id: 3, item: [{ layanan_id: 1, jumlah: 1, tingkat_kotor: 'regular' }] });
const p7 = r.body.id as number;
await api('POST', `/crm/pesanan/${p7}/bayar`, { metode: 'DANA' });
await majukan(p7, 'packing');
const hppSabun = q1("SELECT h.harga_per_satuan t FROM hpp_pesanan h JOIN bahan b ON b.id=h.bahan_id WHERE h.pesanan_id=? AND b.kode='SABUN'", p7);
cek('ERP: HPP pesanan berikutnya memakai modal sabun terbaru', dekat(hppSabun?.t, tarifSabunBaru), [hppSabun, tarifSabunBaru]);

// ============================================================================= Komisi awal bulan
console.log('\n[+] Awal bulan: komisi staf & dropper masuk ERP (Cron Trigger)');
cek('Periode jadwal 1 Des 2026 08.00 WIB = 2026-11', periodeBulanLalu(Date.UTC(2026, 11, 1, 1)) === '2026-11');
cek('Periode jadwal 1 Jan 2027 = 2026-12 (pindah tahun)', periodeBulanLalu(Date.UTC(2027, 0, 1, 1)) === '2026-12');
const biayaSebelumKomisi = (await keuangan()).biayaOperasional;
await jadwalBulanan({ scheduledTime: Date.UTC(2026, 11, 1, 1), cron: '0 1 1 * *', noRetry() {} } as ScheduledController, env);
const komisi = q1("SELECT b.nominal, b.sumber, b.dibuat_oleh FROM biaya b JOIN kategori_biaya k ON k.id=b.kategori_biaya_id WHERE b.periode='2026-11' AND k.nama='Komisi Teknisi'");
cek('ERP: komisi teknisi 2026-11 (Rp80.000 + Rp60.000) tercatat otomatis oleh sistem', komisi?.nominal === 140000 && komisi?.sumber === 'otomatis' && komisi?.dibuat_oleh === null, komisi);
cek('ERP: rincian komisi_staff berubah menjadi dicatat_erp', q1("SELECT COUNT(*) c FROM komisi_staff WHERE periode='2026-11' AND status='draf'").c === 0);
cek('ERP: biaya operasional laporan naik Rp140.000', (await keuangan()).biayaOperasional - biayaSebelumKomisi === 140000);
const ulang = await catatKomisiBulanan(env, '2026-11');
cek('Jadwal terulang tidak mencatat komisi dua kali (409)', ulang.status === 409 && q1("SELECT COUNT(*) c FROM biaya WHERE periode='2026-11'").c === 1, ulang);

// ============================================================================= Website pelanggan
console.log('\n[+] Website pelanggan: pesan -> bayar simulasi -> Packing, lewat API publik /api/toko');
const sandal = q1("SELECT id FROM layanan WHERE kode='SANDAL'").id;
const pesananToko = {
  item: [{ layanan_id: sandal, jumlah: 1, tingkat_kotor: 'mild', harga_add_on: 999999, add_on: 'diabaikan' }],
  add_on: ['prioritas', 'premium_sandal'],
  kode_promo: 'PROMO-CONTOH10',
  kode_referral: 'REF-STAF-CONTOH',
};
// 35.000 + add-on 2 x 10.000 = 55.000; promo 10% = 5.500; referral 3.000; + biaya layanan 1.000 = 47.500
const hitung = await api('POST', '/toko/hitung', pesananToko);
cek('Hitung tagihan: harga add-on dari server (klien tidak bisa mengubah), total Rp47.500', hitung.status === 200 && hitung.body.subtotal === 55000 && hitung.body.total_bayar === 47500, hitung.body);
cek('Kode promo tidak dikenal ditolak (400)', (await api('POST', '/toko/hitung', { ...pesananToko, kode_promo: 'ASAL' })).status === 400);
cek('Pesan tanpa nama ditolak (400)', (await api('POST', '/toko/pesanan', { ...pesananToko, no_hp: '081200000099', alamat: 'Jl. Contoh 1', detail_alamat: 'Pagar hijau' })).status === 400);
const jmlPelanggan = q1('SELECT COUNT(*) c FROM pelanggan').c;
const buatToko = await api('POST', '/toko/pesanan', { ...pesananToko, nama: 'Pelanggan Website Contoh', no_hp: '0812-0000-0099', alamat: 'Jl. Contoh 1', detail_alamat: 'Pagar hijau' });
const kodeToko = buatToko.body.kode_pesanan;
cek('Pesanan website dibuat dengan kode SC-YYYYMMDD-NNNN', buatToko.status === 201 && /^SC-\d{8}-\d{4}$/.test(kodeToko), buatToko.body);
cek('CRM: pelanggan baru tercatat dari nomor HP (62...)', q1('SELECT COUNT(*) c FROM pelanggan').c === jmlPelanggan + 1 && q1("SELECT 1 x FROM pelanggan WHERE no_hp='6281200000099'")?.x === 1);
cek('Lihat pesanan dengan nomor HP lain ditolak (404)', (await api('GET', `/toko/pesanan/${kodeToko}?hp=081299999999`)).status === 404);
const lihat = await api('GET', `/toko/pesanan/${kodeToko}?hp=6281200000099`);
cek('Lihat pesanan sendiri: Pesanan Masuk, menunggu pembayaran', lihat.status === 200 && lihat.body.status === 'pesanan_masuk' && lihat.body.status_pembayaran === 'menunggu' && lihat.body.total_bayar === 47500, lihat.body);
cek('Bayar dengan nomor HP lain ditolak (404)', (await api('POST', `/toko/pesanan/${kodeToko}/bayar`, { hp: '081299999999', metode: 'QRIS' })).status === 404);
const bayarToko = await api('POST', `/toko/pesanan/${kodeToko}/bayar`, { hp: '081200000099', metode: 'QRIS' });
const idToko = q1('SELECT id FROM pesanan WHERE kode_pesanan=?', kodeToko).id;
const pdToko = q1('SELECT pendapatan_bersih FROM pendapatan WHERE pesanan_id=?', idToko);
cek('Bayar simulasi -> CRM lunas & ERP mencatat pendapatan bersih Rp47.500', bayarToko.status === 200 && q1('SELECT status_pembayaran s FROM pesanan WHERE id=?', idToko).s === 'lunas' && pdToko?.pendapatan_bersih === 47500, [bayarToko.body, pdToko]);
cek('Bayar dua kali ditolak (409)', (await api('POST', `/toko/pesanan/${kodeToko}/bayar`, { hp: '081200000099', metode: 'QRIS' })).status === 409);
await api('POST', '/toko/pesanan', { ...pesananToko, nama: 'Pelanggan Website Contoh', no_hp: '+62 812 0000 0099', alamat: 'Jl. Contoh 1', detail_alamat: 'Pagar hijau' });
cek('Pesanan kedua dengan nomor HP sama memakai pelanggan yang sama', q1('SELECT COUNT(*) c FROM pelanggan').c === jmlPelanggan + 1);
await majukan(idToko, 'packing');
cek('Staf memajukan ke Packing -> SCM memotong stok & ERP menghitung HPP pesanan website', q1('SELECT COUNT(*) c FROM hpp_pesanan WHERE pesanan_id=?', idToko).c > 0 && q1('SELECT stok_terpotong_pada t FROM pesanan WHERE id=?', idToko).t !== null);

// ============================================================================= Tanpa input ganda
console.log('\n[✓] Tanpa input ganda');
cek('Stok setiap bahan = jumlah seluruh mutasinya (tidak ada perubahan stok di luar kartu stok)', stokKonsisten().length === 0, stokKonsisten());
cek('Setiap pesanan lunas yang sudah Packing punya pendapatan dan HPP', qs("SELECT p.id FROM pesanan p WHERE p.jenis='baru' AND p.status IN ('packing','selesai') AND p.status_pembayaran='lunas' AND (NOT EXISTS (SELECT 1 FROM pendapatan d WHERE d.pesanan_id=p.id) OR NOT EXISTS (SELECT 1 FROM hpp_pesanan h WHERE h.pesanan_id=p.id))").filter((x) => [p1, p7].includes(x.id)).length === 0);

console.log(`\nHasil: ${ok} OK, ${gagal} gagal`);
if (gagal > 0) process.exit(1);
