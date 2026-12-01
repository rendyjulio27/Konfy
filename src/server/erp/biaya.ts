import { Hono } from 'hono';
import type { AppEnv } from '../shared/env';
import { semua, satu, jalankan, kelompok } from '../shared/db';
import type { KategoriBiaya } from '../shared/tipe';

/**
 * Sub-menu ERP: Biaya Operasional (Tugas 3).
 *
 * Aturan yang dijaga:
 *  - Pembelian bahan BUKAN biaya (CLAUDE.md 7.3). Baris biaya yang ada di tabel `biaya`
 *    hanya: komisi bulanan, biaya garansi, pembelian ALAT, dan biaya manual.
 *  - Baris `sumber = 'otomatis'` hanya-baca di layar (komisi, garansi, pembelian alat).
 *    Form manual hanya menerima kategori bertipe 'manual'.
 *  - Komisi bulanan: satu baris `biaya` per (periode, kategori komisi), total periode,
 *    sumber 'otomatis', kolom `periode` terisi, tanggal = hari terakhir periode.
 *    `biaya_id` diisi dan status komisi menjadi 'dicatat_erp' dalam SATU batch atomik.
 *    Pengaman duplikat berbasis status baris: hanya baris 'draf' yang diproses;
 *    baris yang sudah 'dicatat_erp' tidak disentuh, dan periode ditolak hanya bila
 *    tidak ada draf tersisa (mis. komisi baru untuk periode lama tetap bisa masuk).
 *  - Semua uang rupiah utuh (integer). Nominal manual tidak boleh negatif.
 *  - Query periode memakai substr(tanggal, 1, 10).
 */

export interface BarisBiaya {
  id: number;
  tanggal: string;
  kategori_biaya_id: number;
  kategori_nama: string;
  kategori_tipe: 'otomatis' | 'manual';
  nominal: number;
  keterangan: string | null;
  sumber: 'otomatis' | 'manual';
  foto_nota: string | null;
  periode: string | null;
  pesanan_id: number | null;
  pembelian_id: number | null;
  dibuat_oleh: number | null;
  dibuat_oleh_nama: string | null;
  kode_pesanan: string | null;
  nomor_nota: string | null;
}

export interface RingkasKategori {
  id: number;
  nama: string;
  tipe: 'otomatis' | 'manual';
  jumlah: number;
  total: number;
}

export interface BarisKomisi {
  id: number;
  nama_penerima: string;
  peran: 'teknisi' | 'kurir' | 'dropper';
  jumlah: number;
  keterangan: string | null;
  status: 'draf' | 'dicatat_erp';
  biaya_id: number | null;
}

export interface GrupKomisi {
  periode: string;
  total: number;
  /** Total hanya dari baris yang masih draf (yang akan diproses). */
  total_draf: number;
  jumlah_baris: number;
  jumlah_draf: number;
  status: 'draf' | 'dicatat_erp' | 'campuran';
  baris: BarisKomisi[];
}

export interface ResponBiaya {
  kpi: {
    total: number;
    totalOtomatis: number;
    totalManual: number;
    jumlahBaris: number;
  };
  perKategori: RingkasKategori[];
  data: BarisBiaya[];
  total: number;
  kategori: KategoriBiaya[];
  komisi: GrupKomisi[];
  filter: {
    dari: string;
    sampai: string;
    kategori: number;
    sumber: string;
    limit: number;
    offset: number;
  };
}

type Param = string | number;

const SUMBER_SAH = ['semua', 'otomatis', 'manual'] as const;
const PERAN_SAH = ['teknisi', 'kurir', 'dropper'] as const;
const LABEL_PERAN: Record<(typeof PERAN_SAH)[number], string> = {
  teknisi: 'Teknisi',
  kurir: 'Kurir',
  dropper: 'Dropper',
};

/** Validasi tanggal kalender YYYY-MM-DD (menolak 2026-02-30). */
function tanggalSah(teks: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(teks)) return false;
  const d = new Date(`${teks}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().substring(0, 10) === teks;
}

/**
 * Hari terakhir sebuah periode 'YYYY-MM'. Memakai Date.UTC(tahun, bulan, 0) yang
 * menghasilkan hari terakhir bulan sebelumnya — otomatis benar untuk Februari
 * (28/29) dan bulan 31 hari. Contoh: 2026-02 -> 2026-02-28, 2024-02 -> 2024-02-29.
 */
export function akhirPeriode(periode: string): string | null {
  const cocok = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(periode);
  if (!cocok) return null;
  const tahun = Number(cocok[1]);
  const bulan = Number(cocok[2]);
  const hari = new Date(Date.UTC(tahun, bulan, 0)).getUTCDate();
  return `${periode}-${String(hari).padStart(2, '0')}`;
}

function teksOpsional(nilai: unknown, maks: number): string | null {
  if (nilai === undefined || nilai === null) return null;
  if (typeof nilai !== 'string') return null;
  const bersih = nilai.trim();
  if (bersih === '') return null;
  return bersih.slice(0, maks);
}

export const ruteBiaya = new Hono<AppEnv>();

// ----------------------------------------------------------------------------- daftar + ringkasan
ruteBiaya.get('/', async (c) => {
  const db = c.env.DB;

  const dari = c.req.query('dari') ?? '';
  const sampai = c.req.query('sampai') ?? '';
  const kategoriDiminta = Number(c.req.query('kategori')) || 0;
  const sumberDiminta = c.req.query('sumber') ?? 'semua';
  const sumber = (SUMBER_SAH as readonly string[]).includes(sumberDiminta) ? sumberDiminta : 'semua';
  const limit = Math.min(Math.max(Number(c.req.query('limit')) || 50, 1), 500);
  const offset = Math.max(Number(c.req.query('offset')) || 0, 0);

  const syarat: string[] = [];
  const param: Param[] = [];
  if (dari) {
    syarat.push('substr(b.tanggal, 1, 10) >= ?');
    param.push(dari);
  }
  if (sampai) {
    syarat.push('substr(b.tanggal, 1, 10) <= ?');
    param.push(sampai);
  }
  if (kategoriDiminta > 0) {
    syarat.push('b.kategori_biaya_id = ?');
    param.push(kategoriDiminta);
  }
  if (sumber !== 'semua') {
    syarat.push('b.sumber = ?');
    param.push(sumber);
  }
  const where = syarat.length > 0 ? ` WHERE ${syarat.join(' AND ')}` : '';

  // 1. KPI (mengikuti filter aktif supaya cocok dengan tabel).
  const kpiBaris = await satu<{
    total: number;
    total_otomatis: number;
    total_manual: number;
    jumlah: number;
  }>(
    db,
    `SELECT
       COALESCE(SUM(b.nominal), 0) AS total,
       COALESCE(SUM(CASE WHEN b.sumber = 'otomatis' THEN b.nominal ELSE 0 END), 0) AS total_otomatis,
       COALESCE(SUM(CASE WHEN b.sumber = 'manual' THEN b.nominal ELSE 0 END), 0) AS total_manual,
       COUNT(*) AS jumlah
     FROM biaya b${where}`,
    ...param,
  );

  // 2. Rincian per kategori_biaya.
  const perKategori = await semua<RingkasKategori>(
    db,
    `SELECT
       k.id,
       k.nama,
       k.tipe,
       COUNT(*) AS jumlah,
       COALESCE(SUM(b.nominal), 0) AS total
     FROM biaya b
     JOIN kategori_biaya k ON k.id = b.kategori_biaya_id${where}
     GROUP BY k.id
     ORDER BY total DESC, k.nama`,
    ...param,
  );

  // 3. Daftar baris biaya.
  const sqlData = `
    SELECT
      b.id,
      b.tanggal,
      b.kategori_biaya_id,
      k.nama  AS kategori_nama,
      k.tipe  AS kategori_tipe,
      b.nominal,
      b.keterangan,
      b.sumber,
      b.foto_nota,
      b.periode,
      b.pesanan_id,
      b.pembelian_id,
      b.dibuat_oleh,
      u.nama  AS dibuat_oleh_nama,
      ps.kode_pesanan,
      pb.nomor_nota
    FROM biaya b
    JOIN kategori_biaya k ON k.id = b.kategori_biaya_id
    LEFT JOIN pengguna u ON u.id = b.dibuat_oleh
    LEFT JOIN pesanan ps ON ps.id = b.pesanan_id
    LEFT JOIN pembelian pb ON pb.id = b.pembelian_id${where}
  `;

  const totalBaris =
    (await satu<{ total: number }>(db, `SELECT COUNT(*) AS total FROM (${sqlData})`, ...param))?.total ?? 0;

  const data = await semua<BarisBiaya>(
    db,
    `${sqlData} ORDER BY b.tanggal DESC, b.id DESC LIMIT ? OFFSET ?`,
    ...param,
    limit,
    offset,
  );

  // 4. Semua kategori (untuk filter dan form manual).
  const kategori = await semua<KategoriBiaya>(
    db,
    'SELECT id, nama, tipe, keterangan FROM kategori_biaya ORDER BY id',
  );

  // 5. Panel komisi: seluruh periode, tidak terikat filter tanggal.
  const barisKomisi = await semua<BarisKomisi & { periode: string }>(
    db,
    `SELECT id, nama_penerima, peran, periode, jumlah, keterangan, status, biaya_id
     FROM komisi_staff
     ORDER BY periode DESC,
              CASE peran WHEN 'teknisi' THEN 1 WHEN 'kurir' THEN 2 ELSE 3 END,
              nama_penerima`,
  );

  const petaPeriode = new Map<string, GrupKomisi>();
  for (const b of barisKomisi) {
    const grup =
      petaPeriode.get(b.periode) ??
      ({
        periode: b.periode,
        total: 0,
        total_draf: 0,
        jumlah_baris: 0,
        jumlah_draf: 0,
        status: 'draf',
        baris: [],
      } satisfies GrupKomisi);
    grup.baris.push({
      id: b.id,
      nama_penerima: b.nama_penerima,
      peran: b.peran,
      jumlah: b.jumlah,
      keterangan: b.keterangan,
      status: b.status,
      biaya_id: b.biaya_id,
    });
    grup.total += b.jumlah;
    grup.jumlah_baris += 1;
    if (b.status === 'draf') {
      grup.jumlah_draf += 1;
      grup.total_draf += b.jumlah;
    }
    petaPeriode.set(b.periode, grup);
  }
  const komisi = [...petaPeriode.values()].map((g) => {
    const draf = g.jumlah_draf;
    const dicatat = g.jumlah_baris - draf;
    const status: GrupKomisi['status'] = draf === 0 ? 'dicatat_erp' : dicatat === 0 ? 'draf' : 'campuran';
    return { ...g, status };
  });

  const hasil: ResponBiaya = {
    kpi: {
      total: kpiBaris?.total ?? 0,
      totalOtomatis: kpiBaris?.total_otomatis ?? 0,
      totalManual: kpiBaris?.total_manual ?? 0,
      jumlahBaris: kpiBaris?.jumlah ?? 0,
    },
    perKategori,
    data,
    total: totalBaris,
    kategori,
    komisi,
    filter: { dari, sampai, kategori: kategoriDiminta, sumber, limit, offset },
  };

  return c.json(hasil);
});

// ----------------------------------------------------------------------------- catat biaya manual
ruteBiaya.post('/', async (c) => {
  const db = c.env.DB;
  const pengguna = c.get('pengguna');

  let badan: Record<string, unknown>;
  try {
    badan = (await c.req.json()) as Record<string, unknown>;
  } catch {
    return c.json({ galat: 'Data yang dikirim tidak valid.' }, 400);
  }

  const galat: Record<string, string> = {};

  const tanggal = typeof badan.tanggal === 'string' ? badan.tanggal.trim() : '';
  if (!tanggal) galat.tanggal = 'Tanggal wajib diisi.';
  else if (!tanggalSah(tanggal)) galat.tanggal = 'Format tanggal harus YYYY-MM-DD dan tanggalnya harus ada.';

  const kategoriId = Number(badan.kategori_biaya_id);
  if (!Number.isInteger(kategoriId) || kategoriId <= 0) {
    galat.kategori_biaya_id = 'Kategori biaya wajib dipilih.';
  }

  const nominalMentah = badan.nominal;
  const nominal =
    typeof nominalMentah === 'number'
      ? nominalMentah
      : typeof nominalMentah === 'string' && nominalMentah.trim() !== ''
        ? Number(nominalMentah)
        : Number.NaN;
  if (!Number.isSafeInteger(nominal) || nominal < 0) {
    galat.nominal = 'Nominal harus bilangan bulat rupiah dan tidak boleh negatif.';
  }

  if (Object.keys(galat).length > 0) {
    return c.json({ galat: 'Periksa kembali isian biaya.', rincian: galat }, 400);
  }

  const kategori = await satu<{ id: number; nama: string; tipe: string }>(
    db,
    'SELECT id, nama, tipe FROM kategori_biaya WHERE id = ?',
    kategoriId,
  );
  if (!kategori) {
    return c.json({ galat: 'Kategori biaya tidak ditemukan.' }, 400);
  }
  if (kategori.tipe !== 'manual') {
    return c.json(
      {
        galat: `Kategori "${kategori.nama}" bertipe otomatis, jadi tidak bisa diisi lewat form manual.`,
      },
      400,
    );
  }

  const keterangan = teksOpsional(badan.keterangan, 500);
  const fotoNota = teksOpsional(badan.foto_nota, 500);

  const hasil = await jalankan(
    db,
    `INSERT INTO biaya
       (tanggal, kategori_biaya_id, nominal, keterangan, sumber, foto_nota, periode, dibuat_oleh)
     VALUES (?, ?, ?, ?, 'manual', ?, NULL, ?)`,
    tanggal,
    kategori.id,
    nominal,
    keterangan,
    fotoNota,
    pengguna.id,
  );

  return c.json(
    {
      pesan: 'Biaya manual berhasil dicatat.',
      id: hasil.meta.last_row_id,
    },
    201,
  );
});

// ----------------------------------------------------------------------------- proses komisi bulanan
ruteBiaya.post('/komisi', async (c) => {
  const db = c.env.DB;
  const pengguna = c.get('pengguna');

  let badan: Record<string, unknown>;
  try {
    badan = (await c.req.json()) as Record<string, unknown>;
  } catch {
    return c.json({ galat: 'Data yang dikirim tidak valid.' }, 400);
  }

  const periode = typeof badan.periode === 'string' ? badan.periode.trim() : '';
  const tanggal = akhirPeriode(periode);
  if (!tanggal) {
    return c.json({ galat: 'Periode harus berformat YYYY-MM (contoh 2026-11).' }, 400);
  }

  const baris = await semua<BarisKomisi>(
    db,
    `SELECT id, nama_penerima, peran, jumlah, keterangan, status, biaya_id
     FROM komisi_staff
     WHERE periode = ?
     ORDER BY CASE peran WHEN 'teknisi' THEN 1 WHEN 'kurir' THEN 2 ELSE 3 END, nama_penerima`,
    periode,
  );

  if (baris.length === 0) {
    return c.json({ galat: `Belum ada data komisi untuk periode ${periode}.` }, 400);
  }

  const draf = baris.filter((b) => b.status === 'draf');
  if (draf.length === 0) {
    const idBiaya = baris.map((b) => b.biaya_id).filter((id): id is number => id !== null);
    const rujukan = idBiaya.length > 0 ? ` (biaya #${[...new Set(idBiaya)].join(', #')})` : '';
    return c.json(
      {
        galat: `Komisi periode ${periode} sudah diproses ke ERP${rujukan}. Tidak ada baris draf yang tersisa untuk diproses.`,
      },
      409,
    );
  }

  // Pengaman duplikat berbasis STATUS BARIS, bukan "periode sudah punya biaya".
  // Baris yang sudah 'dicatat_erp' tidak pernah ikut diproses lagi; hanya draf
  // yang tersisa (mis. komisi kurir yang masuk belakangan) yang dicatat.

  // Kelompokkan draf per peran -> kategori biaya "Komisi <Peran>".
  const peranAda = [...new Set(draf.map((b) => b.peran))];
  const namaKategori = peranAda.map((p) => `Komisi ${LABEL_PERAN[p]}`);
  const kategori = await semua<{ id: number; nama: string }>(
    db,
    `SELECT id, nama FROM kategori_biaya WHERE nama IN (${namaKategori.map(() => '?').join(', ')})`,
    ...namaKategori,
  );
  const petaKategori = new Map(kategori.map((k) => [k.nama, k.id]));

  for (const p of peranAda) {
    if (!petaKategori.has(`Komisi ${LABEL_PERAN[p]}`)) {
      return c.json(
        { galat: `Kategori biaya "Komisi ${LABEL_PERAN[p]}" tidak ditemukan. Hubungi PIC database.` },
        500,
      );
    }
  }

  const perintah: D1PreparedStatement[] = [];
  const ringkasGrup: { peran: string; kategori: string; total: number; jumlah: number }[] = [];
  const urutanInsert: number[] = [];

  for (const p of peranAda) {
    const daftar = draf.filter((b) => b.peran === p);
    const kategoriId = petaKategori.get(`Komisi ${LABEL_PERAN[p]}`)!;
    const total = daftar.reduce((n, b) => n + b.jumlah, 0);
    const keterangan = `Komisi ${LABEL_PERAN[p].toLowerCase()} periode ${periode}`;

    urutanInsert.push(perintah.length);
    perintah.push(
      db
        .prepare(
          `INSERT INTO biaya
             (tanggal, kategori_biaya_id, nominal, keterangan, sumber, foto_nota, periode, dibuat_oleh)
           VALUES (?, ?, ?, ?, 'otomatis', NULL, ?, ?)`,
        )
        .bind(tanggal, kategoriId, total, keterangan, periode, pengguna.id),
    );

    const placeholder = daftar.map(() => '?').join(', ');
    perintah.push(
      db
        .prepare(
          `UPDATE komisi_staff
           SET status = 'dicatat_erp',
               biaya_id = (SELECT MAX(id) FROM biaya WHERE periode = ? AND kategori_biaya_id = ?)
           WHERE id IN (${placeholder}) AND status = 'draf'`,
        )
        .bind(periode, kategoriId, ...daftar.map((b) => b.id)),
    );

    ringkasGrup.push({
      peran: LABEL_PERAN[p],
      kategori: `Komisi ${LABEL_PERAN[p]}`,
      total,
      jumlah: daftar.length,
    });
  }

  const hasilBatch = await kelompok(db, perintah);

  const biayaBaru = ringkasGrup.map((g, i) => ({
    ...g,
    id: hasilBatch[urutanInsert[i]]?.meta?.last_row_id ?? null,
    tanggal,
  }));

  return c.json({
    pesan: `Komisi periode ${periode} berhasil dicatat ke ERP.`,
    periode,
    tanggal,
    total: ringkasGrup.reduce((n, g) => n + g.total, 0),
    jumlahBaris: draf.length,
    biaya: biayaBaru,
  });
});
