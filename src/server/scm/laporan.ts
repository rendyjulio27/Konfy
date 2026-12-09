import { Hono } from 'hono';
import type { AppEnv } from '../shared/env';
import { satu, semua } from '../shared/db';
import { JENIS_MUTASI, type Bahan, type MutasiStok, type StatusStok } from '../shared/tipe';
import { bulatPositif, rapikanJumlah, SQL_STATUS_STOK, tanggalSah } from './util';

// ============================================================================= Kartu Stok (BRIEF-SCM 4.6)
export interface BarisKartuStok extends MutasiStok {
  kode_pesanan: string | null;
  nomor_nota: string | null;
  kode_produksi: string | null;
  nama_pengguna: string | null;
}

export const ruteKartuStok = new Hono<AppEnv>();

/** GET /api/scm/kartu-stok?bahan_id=&dari=&sampai=&jenis= : riwayat mutasi satu bahan (terbaru di atas). */
ruteKartuStok.get('/', async (c) => {
  const db = c.env.DB;
  const pilihan = await semua<Pick<Bahan, 'id' | 'kode' | 'nama' | 'jenis' | 'satuan' | 'aktif'>>(
    db,
    `SELECT id, kode, nama, jenis, satuan, aktif FROM bahan ORDER BY aktif DESC, CASE jenis WHEN 'cair' THEN 1 WHEN 'satuan' THEN 2 ELSE 3 END, nama`,
  );
  const bahanId = bulatPositif(c.req.query('bahan_id')) ?? pilihan[0]?.id ?? null;
  if (bahanId === null) return c.json({ pilihan, bahan: null, data: [], ringkasan: null });
  const bahan = await satu<Bahan>(db, 'SELECT * FROM bahan WHERE id = ?', bahanId);
  if (!bahan) return c.json({ galat: 'Bahan tidak ditemukan.' }, 404);

  const syarat = ['m.bahan_id = ?'];
  const param: (string | number)[] = [bahanId];
  const dari = c.req.query('dari');
  const sampai = c.req.query('sampai');
  const jenis = c.req.query('jenis');
  if (tanggalSah(dari)) {
    syarat.push('date(m.tanggal) >= ?');
    param.push(dari);
  }
  if (tanggalSah(sampai)) {
    syarat.push('date(m.tanggal) <= ?');
    param.push(sampai);
  }
  if (jenis && (JENIS_MUTASI as readonly string[]).includes(jenis)) {
    syarat.push('m.jenis = ?');
    param.push(jenis);
  }
  const where = syarat.join(' AND ');
  const data = await semua<BarisKartuStok>(
    db,
    `SELECT m.*, ps.kode_pesanan, pb.nomor_nota, pr.kode AS kode_produksi, u.nama AS nama_pengguna
     FROM mutasi_stok m
     LEFT JOIN pesanan ps ON ps.id = m.pesanan_id
     LEFT JOIN pembelian pb ON pb.id = m.pembelian_id
     LEFT JOIN produksi_batch pr ON pr.id = m.produksi_batch_id
     LEFT JOIN pengguna u ON u.id = m.dibuat_oleh
     WHERE ${where}
     ORDER BY m.tanggal DESC, m.id DESC LIMIT 500`,
    ...param,
  );
  const total = await satu<{ masuk: number; keluar: number; nilai_masuk: number; nilai_keluar: number }>(
    db,
    `SELECT COALESCE(SUM(CASE WHEN m.jumlah > 0 THEN m.jumlah ELSE 0 END), 0) AS masuk,
            COALESCE(SUM(CASE WHEN m.jumlah < 0 THEN -m.jumlah ELSE 0 END), 0) AS keluar,
            COALESCE(SUM(CASE WHEN m.nilai > 0 THEN m.nilai ELSE 0 END), 0) AS nilai_masuk,
            COALESCE(SUM(CASE WHEN m.nilai < 0 THEN -m.nilai ELSE 0 END), 0) AS nilai_keluar
     FROM mutasi_stok m WHERE ${where}`,
    ...param,
  );
  return c.json({
    pilihan,
    bahan,
    data,
    ringkasan: {
      masuk: rapikanJumlah(total?.masuk ?? 0),
      keluar: rapikanJumlah(total?.keluar ?? 0),
      nilaiMasuk: total?.nilai_masuk ?? 0,
      nilaiKeluar: total?.nilai_keluar ?? 0,
      jumlahMutasi: data.length,
    },
  });
});

// ============================================================================= Peringatan Stok (BRIEF-SCM 4.7)
/** Jendela pengamatan pemakaian (hari) dan lama stok yang disiapkan (bulan), CLAUDE.md 7.2. */
export const HARI_PENGAMATAN = 90;
export const BULAN_PERSEDIAAN = 2;

export type Saran = 'beli' | 'produksi' | 'tidak_perlu' | 'alat';

export interface BarisPeringatan {
  id: number;
  kode: string;
  nama: string;
  jenis: Bahan['jenis'];
  asal: Bahan['asal'];
  satuan: string;
  stok: number;
  stok_minimum: number;
  harga_per_satuan: number;
  status_stok: StatusStok;
  pemakaian_per_bulan: number;
  bulan_tersisa: number | null;
  saran: Saran;
  saran_jumlah: number;
  perkiraan_biaya: number;
}

export const rutePeringatan = new Hono<AppEnv>();

/** GET /api/scm/peringatan : status stok semua bahan aktif + saran jumlah belanja/produksi. */
rutePeringatan.get('/', async (c) => {
  const baris = await semua<Omit<BarisPeringatan, 'pemakaian_per_bulan' | 'bulan_tersisa' | 'saran' | 'saran_jumlah' | 'perkiraan_biaya'> & { pakai: number }>(
    c.env.DB,
    `SELECT b.id, b.kode, b.nama, b.jenis, b.asal, b.satuan, b.stok, b.stok_minimum, b.harga_per_satuan,
            ${SQL_STATUS_STOK} AS status_stok,
            COALESCE((SELECT SUM(-m.jumlah) FROM mutasi_stok m
                      WHERE m.bahan_id = b.id AND m.jumlah < 0
                        AND m.jenis IN ('pemakaian_pesanan', 'pemakaian_garansi', 'produksi_keluar')
                        AND date(m.tanggal) >= date('now', ?)), 0) AS pakai
     FROM bahan b WHERE b.aktif = 1`,
    `-${HARI_PENGAMATAN} day`,
  );

  const urutStatus: Record<StatusStok, number> = { habis: 0, hampir_habis: 1, aman: 2 };
  const data: BarisPeringatan[] = baris
    .map(({ pakai, ...b }) => {
      const perBulan = rapikanJumlah(pakai / (HARI_PENGAMATAN / 30));
      const kebutuhan = Math.max(0, perBulan * BULAN_PERSEDIAAN - b.stok);
      let saran: Saran;
      if (b.jenis === 'alat') saran = 'alat';
      else if (kebutuhan > 0 || b.status_stok !== 'aman') saran = b.asal === 'produksi' ? 'produksi' : 'beli';
      else saran = 'tidak_perlu';
      // Belum ada riwayat pemakaian tetapi stok di bawah minimum: sarankan sampai 2x stok minimum.
      const jumlah = saran === 'beli' || saran === 'produksi' ? rapikanJumlah(kebutuhan > 0 ? kebutuhan : Math.max(0, b.stok_minimum * 2 - b.stok)) : 0;
      return {
        ...b,
        pemakaian_per_bulan: perBulan,
        bulan_tersisa: perBulan > 0 ? Math.round((Math.max(b.stok, 0) / perBulan) * 10) / 10 : null,
        saran,
        saran_jumlah: jumlah,
        perkiraan_biaya: saran === 'beli' ? Math.round(jumlah * b.harga_per_satuan) : 0,
      };
    })
    .sort((a, b) => urutStatus[a.status_stok] - urutStatus[b.status_stok] || a.nama.localeCompare(b.nama));

  return c.json({
    acuan: { hariPengamatan: HARI_PENGAMATAN, bulanPersediaan: BULAN_PERSEDIAAN },
    ringkasan: {
      habis: data.filter((d) => d.status_stok === 'habis').length,
      hampirHabis: data.filter((d) => d.status_stok === 'hampir_habis').length,
      perluBeli: data.filter((d) => d.saran === 'beli' && d.saran_jumlah > 0).length,
      perluProduksi: data.filter((d) => d.saran === 'produksi' && d.saran_jumlah > 0).length,
      perkiraanBelanja: data.reduce((t, d) => t + d.perkiraan_biaya, 0),
    },
    data,
  });
});
