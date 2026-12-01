import { Hono } from 'hono';
import type { AppEnv } from '../shared/env';
import { semua, satu, jalankan } from '../shared/db';
import { persen, bulatkanRupiah } from '../shared/uang';

/**
 * Sub-menu ERP: Margin per Layanan (Tugas 3).
 *
 * Definisi yang dipakai (CLAUDE.md bagian 7.2, 7.3, 8):
 *
 *  - HPP standar per layanan = SUM(takaran bahan × modal per satuan) × pasang_per_unit.
 *    Hanya bahan jenis cair & satuan (alat tidak ada di resep). Paket Hemat (pasang_per_unit=4)
 *    × 4 otomatis dari kolom pasang_per_unit. Pengali tingkat kotor nonaktif (tidak dihitung).
 *    Layanan tanpa resep tampil "Resep belum diisi" (bukan margin 100%).
 *
 *  - HPP aktual = rata-rata HPP pesanan yang berisi TEPAT SATU layanan (sehingga HPP bisa
 *    dipastikan milik layanan itu). Dibagi item_pesanan.jumlah (jumlah unit layanan yang
 *    dipesan) agar SETARA PER UNIT dengan HPP standar. Untuk Paket Hemat 1 unit = 1 paket = 4
 *    pasang; untuk layanan biasa 1 unit = 1 pasang. Tampil "—" jika belum ada data.
 *
 *  - Target margin dari tabel target_margin. Status 'contoh' diberi lencana.
 *    "Belum diisi" jika tidak ada baris di target_margin untuk layanan itu.
 *
 *  - Status margin: 'di_atas' | 'di_bawah' | 'tepat' | 'belum_target' | 'resep_kosong'.
 *    Dibandingkan dari margin standar terhadap target.
 *
 *  - Simulasi: harga_baru WAJIB > 0 (margin tidak terdefinisi untuk harga 0).
 *    "Harga minimum" = CEIL(hpp_standar / (1 - target%)) supaya margin TEPAT mencapai target.
 *    Target 100% → harga_minimum_tidak_mungkin = true (tidak bisa dicapai dengan harga apapun).
 *
 *  - Ubah target: nilai 0–100, status_data menjadi 'final'.
 *    Tidak menerima nilai negatif, > 100, kosong, atau teks.
 */

export interface BahanResep {
  bahan_id: number;
  kode: string;
  nama: string;
  jenis: 'cair' | 'satuan';
  satuan: string;
  takaran: number;
  harga_per_satuan: number;
  /** takaran × harga_per_satuan, dibulatkan ke rupiah (nilai per pasang) */
  nilai: number;
  status_data: 'contoh' | 'final';
}

export interface BarisMargin {
  layanan_id: number;
  kode: string;
  nama: string;
  harga: number;
  pasang_per_unit: number;
  ada_resep: boolean;
  /** HPP standar per unit layanan (= per pasang × pasang_per_unit). null jika resep kosong. */
  hpp_standar: number | null;
  margin_standar_persen: number | null;
  /** HPP aktual rata-rata per unit layanan. null jika belum ada pesanan 1-layanan. */
  hpp_aktual: number | null;
  jumlah_pesanan_aktual: number;
  target_persen: number | null;
  target_status_data: 'contoh' | 'final' | null;
  status_margin: 'di_atas' | 'di_bawah' | 'tepat' | 'belum_target' | 'resep_kosong';
  /** CEIL(hpp_standar / (1 - target%)). null jika target/resep kosong atau target = 100. */
  harga_minimum: number | null;
  /** true jika target = 100% — harga minimum tidak mungkin dicapai. */
  harga_minimum_tidak_mungkin: boolean;
  ada_bahan_contoh: boolean;
  resep: BahanResep[];
}

export interface SimulasiMargin {
  layanan_id: number;
  harga_baru: number;
  hpp_standar: number;
  margin_baru_persen: number;
  /** null jika belum ada target atau target = 100. */
  harga_minimum: number | null;
  /** true jika target = 100% — harga minimum tidak mungkin dicapai. */
  harga_minimum_tidak_mungkin: boolean;
  target_persen: number | null;
}

/**
 * Harga minimum agar mencapai target: CEIL(hpp / (1 - target/100)).
 * Target = 100% → kembalikan { nilai: null, tidakMungkin: true }.
 */
function hitungHargaMinimum(
  hppStandar: number,
  targetPersen: number,
): { nilai: number | null; tidakMungkin: boolean } {
  if (targetPersen >= 100) return { nilai: null, tidakMungkin: true };
  const penyebut = 1 - targetPersen / 100;
  return { nilai: Math.ceil(hppStandar / penyebut), tidakMungkin: false };
}

function hitungStatusMargin(
  adaResep: boolean,
  marginStandar: number | null,
  targetPersen: number | null,
): BarisMargin['status_margin'] {
  if (!adaResep) return 'resep_kosong';
  if (targetPersen === null) return 'belum_target';
  if (marginStandar === null) return 'resep_kosong';
  const selisih = marginStandar - targetPersen;
  if (Math.abs(selisih) < 0.05) return 'tepat';
  return selisih > 0 ? 'di_atas' : 'di_bawah';
}

export const ruteMargin = new Hono<AppEnv>();

// ----------------------------------------------------------------------------- daftar margin per layanan
ruteMargin.get('/', async (c) => {
  const db = c.env.DB;

  // 1. Resep per layanan (hanya bahan cair & satuan, bukan alat)
  const resepSemua = await semua<BahanResep & { layanan_id: number }>(
    db,
    `SELECT
       r.layanan_id,
       r.bahan_id,
       b.kode,
       b.nama,
       b.jenis,
       b.satuan,
       r.takaran,
       b.harga_per_satuan,
       ROUND(r.takaran * b.harga_per_satuan, 0) AS nilai,
       b.status_data
     FROM resep_layanan r
     JOIN bahan b ON b.id = r.bahan_id AND b.jenis <> 'alat'
     WHERE b.aktif = 1
     ORDER BY r.layanan_id, b.nama`,
  );

  const petaResep = new Map<number, BahanResep[]>();
  for (const r of resepSemua) {
    const daftar = petaResep.get(r.layanan_id) ?? [];
    daftar.push({
      bahan_id: r.bahan_id,
      kode: r.kode,
      nama: r.nama,
      jenis: r.jenis as 'cair' | 'satuan',
      satuan: r.satuan,
      takaran: r.takaran,
      harga_per_satuan: r.harga_per_satuan,
      nilai: r.nilai,
      status_data: r.status_data,
    });
    petaResep.set(r.layanan_id, daftar);
  }

  // 2. Target margin
  const targetSemua = await semua<{
    layanan_id: number;
    target_persen: number;
    status_data: 'contoh' | 'final';
  }>(db, 'SELECT layanan_id, target_persen, status_data FROM target_margin');
  const petaTarget = new Map(targetSemua.map((t) => [t.layanan_id, t]));

  // 3. HPP aktual rata-rata per UNIT layanan.
  //    "Per unit" = hpp_aktual / ip.jumlah, bukan / ip.jumlah_pasang.
  //    Untuk Paket Hemat (jumlah=1, jumlah_pasang=4), ip.jumlah = 1 → hpp/1 = hpp per paket.
  //    Untuk layanan biasa (jumlah=1, jumlah_pasang=1), hasilnya sama.
  //    Ini membuat HPP aktual sebanding dengan HPP standar yang juga per unit layanan.
  const hppAktualSemua = await semua<{
    layanan_id: number;
    hpp_aktual: number;
    jumlah_pesanan: number;
  }>(
    db,
    `SELECT
       ip.layanan_id,
       ROUND(AVG(CAST(hpp_per_pesanan.hpp_aktual AS REAL) / ip.jumlah), 0) AS hpp_aktual,
       COUNT(*) AS jumlah_pesanan
     FROM item_pesanan ip
     JOIN (
       SELECT pesanan_id, SUM(nilai) AS hpp_aktual
       FROM hpp_pesanan
       WHERE jenis = 'hpp'
       GROUP BY pesanan_id
     ) hpp_per_pesanan ON hpp_per_pesanan.pesanan_id = ip.pesanan_id
     WHERE ip.pesanan_id IN (
       SELECT ip2.pesanan_id
       FROM item_pesanan ip2
       GROUP BY ip2.pesanan_id
       HAVING COUNT(DISTINCT ip2.layanan_id) = 1
     )
     GROUP BY ip.layanan_id`,
  );
  const petaHppAktual = new Map(hppAktualSemua.map((h) => [h.layanan_id, h]));

  // 4. Semua layanan aktif
  const layananSemua = await semua<{
    id: number;
    kode: string;
    nama: string;
    harga: number;
    pasang_per_unit: number;
  }>(db, 'SELECT id, kode, nama, harga, pasang_per_unit FROM layanan WHERE aktif = 1 ORDER BY id');

  // 5. Susun hasil
  const data: BarisMargin[] = layananSemua.map((l) => {
    const resep = petaResep.get(l.id) ?? [];
    const adaResep = resep.length > 0;
    const target = petaTarget.get(l.id) ?? null;
    const hppAktual = petaHppAktual.get(l.id) ?? null;

    // HPP standar per unit = SUM(takaran × harga_per_satuan) per pasang × pasang_per_unit
    let hppStandar: number | null = null;
    if (adaResep) {
      const totalPerPasang = resep.reduce(
        (total, b) => total + b.takaran * b.harga_per_satuan,
        0,
      );
      hppStandar = bulatkanRupiah(totalPerPasang * l.pasang_per_unit);
    }

    const marginStandar =
      hppStandar !== null && l.harga > 0
        ? persen(l.harga - hppStandar, l.harga)
        : null;

    const targetPersen = target?.target_persen ?? null;
    const statusMargin = hitungStatusMargin(adaResep, marginStandar, targetPersen);

    let hargaMinimum: number | null = null;
    let hargaMinimumTidakMungkin = false;
    if (hppStandar !== null && targetPersen !== null) {
      const hasil = hitungHargaMinimum(hppStandar, targetPersen);
      hargaMinimum = hasil.nilai;
      hargaMinimumTidakMungkin = hasil.tidakMungkin;
    }

    return {
      layanan_id: l.id,
      kode: l.kode,
      nama: l.nama,
      harga: l.harga,
      pasang_per_unit: l.pasang_per_unit,
      ada_resep: adaResep,
      hpp_standar: hppStandar,
      margin_standar_persen: marginStandar,
      hpp_aktual: hppAktual?.hpp_aktual ?? null,
      jumlah_pesanan_aktual: hppAktual?.jumlah_pesanan ?? 0,
      target_persen: targetPersen,
      target_status_data: target?.status_data ?? null,
      status_margin: statusMargin,
      harga_minimum: hargaMinimum,
      harga_minimum_tidak_mungkin: hargaMinimumTidakMungkin,
      ada_bahan_contoh: resep.some((b) => b.status_data === 'contoh'),
      resep,
    };
  });

  const diBawahTarget = data.filter((d) => d.status_margin === 'di_bawah').length;

  return c.json({ data, jumlahDiBawahTarget: diBawahTarget });
});

// ----------------------------------------------------------------------------- simulasi harga baru
ruteMargin.post('/:layananId/simulasi', async (c) => {
  const db = c.env.DB;
  const layananId = Number(c.req.param('layananId'));
  if (!Number.isInteger(layananId) || layananId <= 0) {
    return c.json({ galat: 'ID layanan tidak valid.' }, 400);
  }

  let badan: Record<string, unknown>;
  try {
    badan = (await c.req.json()) as Record<string, unknown>;
  } catch {
    return c.json({ galat: 'Data yang dikirim tidak valid.' }, 400);
  }

  const hargaBaru = Number(badan.harga_baru);
  // Harga 0 ditolak: margin tidak terdefinisi (pembagian dengan nol).
  if (!Number.isInteger(hargaBaru) || hargaBaru <= 0) {
    return c.json(
      {
        galat:
          hargaBaru === 0
            ? 'Harga baru tidak boleh 0 — margin tidak terdefinisi untuk harga nol.'
            : 'Harga baru harus bilangan bulat positif.',
      },
      400,
    );
  }

  const layanan = await satu<{ id: number; harga: number; pasang_per_unit: number }>(
    db,
    'SELECT id, harga, pasang_per_unit FROM layanan WHERE id = ? AND aktif = 1',
    layananId,
  );
  if (!layanan) {
    return c.json({ galat: 'Layanan tidak ditemukan.' }, 404);
  }

  const resepBaris = await semua<{ takaran: number; harga_per_satuan: number }>(
    db,
    `SELECT r.takaran, b.harga_per_satuan
     FROM resep_layanan r
     JOIN bahan b ON b.id = r.bahan_id AND b.jenis <> 'alat' AND b.aktif = 1
     WHERE r.layanan_id = ?`,
    layananId,
  );
  if (resepBaris.length === 0) {
    return c.json(
      { galat: 'Layanan ini belum memiliki resep; HPP standar tidak dapat dihitung.' },
      400,
    );
  }

  const hppStandar = bulatkanRupiah(
    resepBaris.reduce((t, b) => t + b.takaran * b.harga_per_satuan, 0) * layanan.pasang_per_unit,
  );

  const target = await satu<{ target_persen: number }>(
    db,
    'SELECT target_persen FROM target_margin WHERE layanan_id = ?',
    layananId,
  );
  const targetPersen = target?.target_persen ?? null;

  // hargaBaru > 0 sudah dijamin di atas
  const marginBaru = persen(hargaBaru - hppStandar, hargaBaru);

  let hargaMinimum: number | null = null;
  let hargaMinimumTidakMungkin = false;
  if (targetPersen !== null) {
    const hasil = hitungHargaMinimum(hppStandar, targetPersen);
    hargaMinimum = hasil.nilai;
    hargaMinimumTidakMungkin = hasil.tidakMungkin;
  }

  const hasil: SimulasiMargin = {
    layanan_id: layananId,
    harga_baru: hargaBaru,
    hpp_standar: hppStandar,
    margin_baru_persen: marginBaru,
    harga_minimum: hargaMinimum,
    harga_minimum_tidak_mungkin: hargaMinimumTidakMungkin,
    target_persen: targetPersen,
  };

  return c.json(hasil);
});

// ----------------------------------------------------------------------------- ubah target margin
ruteMargin.put('/:layananId/target', async (c) => {
  const db = c.env.DB;
  const layananId = Number(c.req.param('layananId'));
  if (!Number.isInteger(layananId) || layananId <= 0) {
    return c.json({ galat: 'ID layanan tidak valid.' }, 400);
  }

  let badan: Record<string, unknown>;
  try {
    badan = (await c.req.json()) as Record<string, unknown>;
  } catch {
    return c.json({ galat: 'Data yang dikirim tidak valid.' }, 400);
  }

  const targetMentah = badan.target_persen;
  // Tolak: undefined, null, string kosong, NaN, di luar 0–100
  const targetPersen =
    typeof targetMentah === 'number'
      ? targetMentah
      : typeof targetMentah === 'string' && targetMentah.trim() !== ''
        ? Number(targetMentah.trim())
        : Number.NaN;

  if (
    targetMentah === undefined ||
    targetMentah === null ||
    (typeof targetMentah === 'string' && targetMentah.trim() === '') ||
    Number.isNaN(targetPersen) ||
    targetPersen < 0 ||
    targetPersen > 100
  ) {
    return c.json(
      {
        galat:
          targetMentah === undefined ||
          targetMentah === null ||
          (typeof targetMentah === 'string' && targetMentah.trim() === '')
            ? 'Target margin wajib diisi (angka 0–100).'
            : 'Target margin harus angka antara 0 dan 100.',
      },
      400,
    );
  }

  const layanan = await satu<{ id: number }>(
    db,
    'SELECT id FROM layanan WHERE id = ? AND aktif = 1',
    layananId,
  );
  if (!layanan) {
    return c.json({ galat: 'Layanan tidak ditemukan.' }, 404);
  }

  const sudahAda = await satu<{ id: number }>(
    db,
    'SELECT id FROM target_margin WHERE layanan_id = ?',
    layananId,
  );

  const sekarang = new Date().toISOString().replace('T', ' ').substring(0, 19);

  if (sudahAda) {
    await jalankan(
      db,
      `UPDATE target_margin
       SET target_persen = ?, status_data = 'final', diperbarui_pada = ?
       WHERE layanan_id = ?`,
      targetPersen,
      sekarang,
      layananId,
    );
  } else {
    await jalankan(
      db,
      `INSERT INTO target_margin (layanan_id, target_persen, status_data, diperbarui_pada)
       VALUES (?, ?, 'final', ?)`,
      layananId,
      targetPersen,
      sekarang,
    );
  }

  return c.json({
    pesan: `Target margin layanan ID ${layananId} berhasil diperbarui menjadi ${targetPersen}%.`,
    layanan_id: layananId,
    target_persen: targetPersen,
    status_data: 'final',
  });
});
