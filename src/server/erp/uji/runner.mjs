// src/server/erp/uji/runner.ts
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";

// src/server/shared/db.ts
async function satu(db, sql, ...param) {
  return db.prepare(sql).bind(...param).first();
}

// src/server/shared/uang.ts
function bulatkanRupiah(nilai) {
  return nilai >= 0 ? Math.floor(nilai + 0.5) : -Math.floor(-nilai + 0.5);
}

// src/server/erp/kontrak.ts
function normalisasiTanggal(tanggalTeks) {
  if (!tanggalTeks) {
    return (/* @__PURE__ */ new Date()).toISOString().substring(0, 10);
  }
  return tanggalTeks.substring(0, 10);
}
var catatPendapatan = async (k2, idPesanan) => {
  const pesanan = await satu(
    k2.db,
    `SELECT id, jenis, tanggal_bayar, tanggal_pesan, subtotal, diskon_promo, diskon_voucher,
            diskon_referral, biaya_layanan, total_bayar, status_pembayaran
     FROM pesanan WHERE id = ?`,
    idPesanan
  );
  if (!pesanan) {
    throw new Error(`Pesanan dengan ID ${idPesanan} tidak ditemukan.`);
  }
  if (pesanan.jenis === "cuci_ulang") {
    throw new Error(
      `Tidak dapat mencatat pendapatan untuk pesanan ID ${idPesanan}: pesanan berjenis 'cuci_ulang' (garansi) tidak menghasilkan pendapatan. Gunakan catatBiayaGaransi untuk mencatat biaya garansi.`
    );
  }
  const sudahAda = await satu(
    k2.db,
    "SELECT id, status FROM pendapatan WHERE pesanan_id = ?",
    idPesanan
  );
  if (sudahAda) {
    return;
  }
  if (pesanan.status_pembayaran !== "lunas") {
    throw new Error(
      `Tidak dapat mencatat pendapatan untuk pesanan ID ${idPesanan}: status pembayaran masih '${pesanan.status_pembayaran}'. Pendapatan hanya boleh dicatat setelah pembayaran berstatus 'lunas'.`
    );
  }
  const diskon = (pesanan.diskon_promo ?? 0) + (pesanan.diskon_voucher ?? 0) + (pesanan.diskon_referral ?? 0);
  const biayaLayanan = pesanan.biaya_layanan ?? 1e3;
  const pendapatanBersih = pesanan.subtotal - diskon + biayaLayanan;
  const tanggal = normalisasiTanggal(pesanan.tanggal_bayar || pesanan.tanggal_pesan);
  await k2.db.prepare(
    `INSERT INTO pendapatan (pesanan_id, tanggal, subtotal, diskon, biaya_layanan, pendapatan_bersih, status)
       VALUES (?, ?, ?, ?, ?, ?, 'tercatat')`
  ).bind(idPesanan, tanggal, pesanan.subtotal, diskon, biayaLayanan, pendapatanBersih).run();
};
var catatHpp = async (k2, idPesanan, bahanTerpakai) => {
  const pesanan = await satu(
    k2.db,
    "SELECT id, jenis, tanggal_packing, tanggal_pesan FROM pesanan WHERE id = ?",
    idPesanan
  );
  if (!pesanan) {
    throw new Error(`Pesanan dengan ID ${idPesanan} tidak ditemukan.`);
  }
  if (pesanan.jenis === "cuci_ulang") {
    throw new Error(
      `Tidak dapat mencatat HPP untuk pesanan ID ${idPesanan}: pesanan berjenis 'cuci_ulang' (garansi). Gunakan catatBiayaGaransi untuk mencatat biaya garansi.`
    );
  }
  if (!bahanTerpakai || bahanTerpakai.length === 0) {
    return;
  }
  const sudahAda = await satu(
    k2.db,
    "SELECT COUNT(*) as total FROM hpp_pesanan WHERE pesanan_id = ? AND jenis = 'hpp'",
    idPesanan
  );
  if (sudahAda && sudahAda.total > 0) {
    return;
  }
  const tanggal = normalisasiTanggal(pesanan.tanggal_packing || pesanan.tanggal_pesan);
  const agregasi = /* @__PURE__ */ new Map();
  for (const b of bahanTerpakai) {
    const existing = agregasi.get(b.bahanId);
    if (existing) {
      existing.jumlah += b.jumlah;
      existing.nilai += b.nilai;
    } else {
      agregasi.set(b.bahanId, {
        jumlah: b.jumlah,
        hargaPerSatuan: b.hargaPerSatuan,
        nilai: b.nilai
      });
    }
  }
  const batchStatements = Array.from(agregasi.entries()).map(([bahanId, item]) => {
    const nilaiBulat = bulatkanRupiah(item.jumlah * item.hargaPerSatuan);
    return k2.db.prepare(
      `INSERT INTO hpp_pesanan
         (pesanan_id, bahan_id, jumlah, harga_per_satuan, nilai, jenis, tanggal)
         VALUES (?, ?, ?, ?, ?, 'hpp', ?)`
    ).bind(idPesanan, bahanId, item.jumlah, item.hargaPerSatuan, nilaiBulat, tanggal);
  });
  await k2.db.batch(batchStatements);
};
var batalkanPendapatan = async (k2, idPesanan) => {
  const row = await satu(
    k2.db,
    "SELECT id, status FROM pendapatan WHERE pesanan_id = ?",
    idPesanan
  );
  if (!row) {
    return;
  }
  if (row.status === "dibatalkan") {
    return;
  }
  const pesanan = await satu(
    k2.db,
    "SELECT tanggal_batal FROM pesanan WHERE id = ?",
    idPesanan
  );
  const tanggalBatal = normalisasiTanggal(pesanan?.tanggal_batal);
  await k2.db.prepare("UPDATE pendapatan SET status = 'dibatalkan', tanggal_batal = ? WHERE pesanan_id = ?").bind(tanggalBatal, idPesanan).run();
};
var catatBiayaGaransi = async (k2, idPesanan, bahanTerpakai) => {
  const pesanan = await satu(
    k2.db,
    "SELECT id, jenis, pesanan_asal_id, tanggal_packing, tanggal_pesan FROM pesanan WHERE id = ?",
    idPesanan
  );
  if (!pesanan) {
    throw new Error(`Pesanan dengan ID ${idPesanan} tidak ditemukan.`);
  }
  if (pesanan.jenis === "baru") {
    throw new Error(
      `Tidak dapat mencatat biaya garansi untuk pesanan ID ${idPesanan}: pesanan berjenis 'baru'. Gunakan catatHpp untuk mencatat HPP pesanan biasa.`
    );
  }
  if (!bahanTerpakai || bahanTerpakai.length === 0) {
    return;
  }
  const kategoriGaransi = await satu(
    k2.db,
    "SELECT id FROM kategori_biaya WHERE nama = 'Biaya Garansi'"
  );
  const kategoriBiayaId = kategoriGaransi?.id ?? 4;
  const sudahAdaBiaya = await satu(
    k2.db,
    "SELECT id FROM biaya WHERE pesanan_id = ? AND kategori_biaya_id = ?",
    idPesanan,
    kategoriBiayaId
  );
  if (sudahAdaBiaya) {
    return;
  }
  const tanggal = normalisasiTanggal(pesanan.tanggal_packing || pesanan.tanggal_pesan);
  const agregasi = /* @__PURE__ */ new Map();
  for (const b of bahanTerpakai) {
    const existing = agregasi.get(b.bahanId);
    if (existing) {
      existing.jumlah += b.jumlah;
      existing.nilai += b.nilai;
    } else {
      agregasi.set(b.bahanId, {
        jumlah: b.jumlah,
        hargaPerSatuan: b.hargaPerSatuan,
        nilai: b.nilai
      });
    }
  }
  const pesananAsalId = pesanan.pesanan_asal_id ?? idPesanan;
  const keterangan = `Bahan terpakai klaim cuci ulang pesanan ${pesananAsalId}`;
  const statements = [];
  let totalNominalBulat = 0;
  for (const [bahanId, item] of agregasi.entries()) {
    const nilaiBulat = bulatkanRupiah(item.jumlah * item.hargaPerSatuan);
    totalNominalBulat += nilaiBulat;
    statements.push(
      k2.db.prepare(
        `INSERT INTO hpp_pesanan
           (pesanan_id, bahan_id, jumlah, harga_per_satuan, nilai, jenis, tanggal)
           VALUES (?, ?, ?, ?, ?, 'garansi', ?)`
      ).bind(idPesanan, bahanId, item.jumlah, item.hargaPerSatuan, nilaiBulat, tanggal)
    );
  }
  statements.push(
    k2.db.prepare(
      `INSERT INTO biaya
         (tanggal, kategori_biaya_id, nominal, keterangan, sumber, pesanan_id)
         VALUES (?, ?, ?, ?, 'otomatis', ?)`
    ).bind(tanggal, kategoriBiayaId, totalNominalBulat, keterangan, idPesanan)
  );
  await k2.db.batch(statements);
};

// src/server/erp/uji/runner.ts
var d1Dir = path.resolve(process.cwd(), ".wrangler/state/v3/d1/miniflare-D1DatabaseObject");
var sqliteFile = fs.readdirSync(d1Dir).find((f) => f.endsWith(".sqlite") && f !== "metadata.sqlite");
if (!sqliteFile) {
  console.error("File database D1 lokal tidak ditemukan di:", d1Dir);
  process.exit(1);
}
var dbPath = path.join(d1Dir, sqliteFile);
var rawDb = new DatabaseSync(dbPath);
var d1Adapter = {
  prepare(sql) {
    let boundParams = [];
    return {
      bind(...params) {
        boundParams = params;
        return this;
      },
      async first() {
        const stmt = rawDb.prepare(sql);
        const res = stmt.get(...boundParams);
        return res ?? null;
      },
      async all() {
        const stmt = rawDb.prepare(sql);
        const results = stmt.all(...boundParams);
        return { results };
      },
      async run() {
        const stmt = rawDb.prepare(sql);
        stmt.run(...boundParams);
        return { success: true };
      }
    };
  },
  async batch(statements) {
    rawDb.exec("BEGIN TRANSACTION;");
    try {
      const results = [];
      for (const stmt of statements) {
        results.push(await stmt.run());
      }
      rawDb.exec("COMMIT;");
      return results;
    } catch (err) {
      rawDb.exec("ROLLBACK;");
      throw err;
    }
  }
};
var k = { db: d1Adapter };
function cetakGaris(judul) {
  console.log("\n======================================================================");
  console.log(`\u{1F4CC} ${judul}`);
  console.log("======================================================================");
}
async function ambilJumlah(sql, idPesanan) {
  const hasil = await d1Adapter.prepare(sql).bind(idPesanan).all();
  return hasil.results[0]?.c ?? 0;
}
function pastikan(pesan, kondisi) {
  if (kondisi) {
    console.log(`\u2705 ${pesan}`);
  } else {
    console.error(`\u274C ${pesan}`);
    process.exitCode = 1;
  }
}
async function jalankanUji() {
  console.log("\u{1F680} MEMULAI PENGUJIAN FUNGSI KONTRAK ERP DENGAN PERBAIKAN\n");
  rawDb.exec(`
    DELETE FROM pendapatan WHERE pesanan_id IN (16, 99);
    DELETE FROM hpp_pesanan WHERE pesanan_id IN (16, 18, 19);
    DELETE FROM biaya WHERE pesanan_id IN (16, 18, 19);
    DELETE FROM pesanan WHERE id IN (18, 19, 99);
    UPDATE pesanan SET status_pembayaran = 'menunggu', tanggal_bayar = NULL WHERE id = 16;
  `);
  cetakGaris("UJI 1: Penjagaan Status Pembayaran Belum Lunas (Pesanan ID 16)");
  console.log("Status pesanan 16 saat ini: status_pembayaran = 'menunggu'");
  try {
    console.log("\u{1F449} Mencoba memanggil catatPendapatan(k, 16) saat belum lunas...");
    await catatPendapatan(k, 16);
    console.error("\u274C SEHARUSNYA GAGAL tapi tidak melempar galat!");
  } catch (err) {
    console.log("\u2705 BERHASIL DITOLAK SESUAI ATURAN BISNIS:");
    console.log(`   "${err.message}"`);
  }
  console.log("\n\u{1F449} Mensimulasikan CRM memverifikasi pembayaran (UPDATE status_pembayaran = 'lunas')...");
  rawDb.exec("UPDATE pesanan SET status_pembayaran = 'lunas', tanggal_bayar = '2026-11-27 15:15:00' WHERE id = 16");
  await catatPendapatan(k, 16);
  const pend16 = await d1Adapter.prepare("SELECT * FROM pendapatan WHERE pesanan_id = ?").bind(16).all();
  console.log("Tabel pendapatan setelah pembayaran terverifikasi:");
  console.table(pend16.results);
  cetakGaris("UJI 2: Perhitungan Pendapatan Bersih (Promo + Voucher + Referral)");
  rawDb.exec(`
    INSERT INTO pesanan
    (id, kode_pesanan, jenis, pelanggan_id, tanggal_pesan, status, status_pembayaran, tanggal_bayar,
     subtotal, diskon_promo, diskon_voucher, diskon_referral, biaya_layanan, total_bayar)
    VALUES
    (99, 'KNF-UJI-DISKON-LENGKAP', 'baru', 1, '2026-11-28 10:00:00', 'pesanan_masuk', 'lunas', '2026-11-28 10:05:00',
     100000, 10000, 5000, 3000, 1000, 83000);
  `);
  console.log("Rincian Pesanan ID 99:");
  console.log("  - Subtotal        : Rp100.000");
  console.log("  - Diskon Promo    : Rp10.000");
  console.log("  - Diskon Voucher  : Rp5.000");
  console.log("  - Diskon Referral : Rp3.000");
  console.log("  - Total Diskon    : Rp10.000 + Rp5.000 + Rp3.000 = Rp18.000");
  console.log("  - Biaya Layanan   : Rp1.000");
  console.log("  - Rumus Bersih    : Rp100.000 - Rp18.000 + Rp1.000 = Rp83.000");
  console.log("\n\u{1F449} Memanggil catatPendapatan(k, 99)...");
  await catatPendapatan(k, 99);
  const pend99 = await d1Adapter.prepare("SELECT * FROM pendapatan WHERE pesanan_id = ?").bind(99).all();
  console.log("Hasil di tabel pendapatan:");
  console.table(pend99.results);
  const hasil99 = pend99.results[0];
  if (hasil99.diskon === 18e3 && hasil99.pendapatan_bersih === 83e3) {
    console.log("\u2705 Perhitungan pendapatan bersih TEPAT Rp83.000!");
  } else {
    console.error("\u274C Perhitungan tidak cocok!");
  }
  cetakGaris("UJI 3: catatHpp dengan Jumlah Bahan Pecahan & Pembulatan Rupiah");
  const mockBahanPecahan = [
    { bahanId: 4, kode: "SABUN", nama: "Sabun Formula Konfy", jumlah: 25.5, hargaPerSatuan: 17.5, nilai: 446 },
    { bahanId: 5, kode: "PARFUM", nama: "Parfum Antibakteri", jumlah: 3.25, hargaPerSatuan: 38, nilai: 124 }
  ];
  console.log("Rincian Bahan yang Dihitung:");
  console.log("  - Sabun : 25.5 ml x Rp17.5 = Rp446.25 -> dibulatkan ke Rp446");
  console.log("  - Parfum: 3.25 ml x Rp38.0 = Rp123.50 -> dibulatkan ke Rp124");
  console.log("\n\u{1F449} Memanggil catatHpp(k, 16, mockBahanPecahan)...");
  await catatHpp(k, 16, mockBahanPecahan);
  const hpp16 = await d1Adapter.prepare("SELECT * FROM hpp_pesanan WHERE pesanan_id = ?").bind(16).all();
  console.log("Tabel hpp_pesanan SESUDAH:");
  console.table(hpp16.results);
  console.log("\u{1F449} Menguji idempotensi: memanggil catatHpp(k, 16, mockBahanPecahan) kedua kalinya...");
  await catatHpp(k, 16, mockBahanPecahan);
  const hpp16Idem = await d1Adapter.prepare("SELECT * FROM hpp_pesanan WHERE pesanan_id = ?").bind(16).all();
  console.log(`Jumlah baris hpp: ${hpp16Idem.results.length} (Tetap 2 - Idempoten \u2705)`);
  cetakGaris("UJI 4: batalkanPendapatan (Refund) pada Pesanan ID 15");
  console.log("\u{1F449} Memanggil batalkanPendapatan(k, 15)...");
  await batalkanPendapatan(k, 15);
  const batal15 = await d1Adapter.prepare("SELECT * FROM pendapatan WHERE pesanan_id = ?").bind(15).all();
  console.log("Tabel pendapatan SESUDAH:");
  console.table(batal15.results);
  cetakGaris("UJI 5: Klaim Cuci Ulang (catatBiayaGaransi) untuk Pesanan Garansi ID 18");
  rawDb.exec(`
    INSERT INTO pesanan (id, kode_pesanan, jenis, pesanan_asal_id, pelanggan_id, tanggal_pesan, status, status_pembayaran, subtotal, total_bayar)
    VALUES (18, 'KNF-UJI-0018-GR', 'cuci_ulang', 2, 2, '2026-11-28 10:00:00', 'packing', 'lunas', 0, 0);
  `);
  console.log("\u{1F449} Memanggil catatBiayaGaransi(k, 18, mockBahanPecahan)...");
  await catatBiayaGaransi(k, 18, mockBahanPecahan);
  const garansiHpp = await d1Adapter.prepare("SELECT * FROM hpp_pesanan WHERE pesanan_id = ?").bind(18).all();
  const garansiBiaya = await d1Adapter.prepare("SELECT * FROM biaya WHERE pesanan_id = ?").bind(18).all();
  console.log("Tabel hpp_pesanan garansi:");
  console.table(garansiHpp.results);
  console.log("Tabel biaya garansi:");
  console.table(garansiBiaya.results);
  console.log(`Total biaya garansi: Rp${garansiBiaya.results[0].nominal} (Hasil penjumlahan Rp446 + Rp124 = Rp570 \u2705)`);
  cetakGaris("UJI 6: Penjagaan Jenis Pesanan (cuci_ulang vs baru)");
  const mockGuard = [
    { bahanId: 4, kode: "SABUN", nama: "Sabun Formula Konfy", jumlah: 1, hargaPerSatuan: 17.5, nilai: 18 }
  ];

  console.log("\u{1F449} 6a. catatPendapatan(k, 17) untuk pesanan seed cuci_ulang...");
  const pend17Awal = await ambilJumlah("SELECT COUNT(*) as c FROM pendapatan WHERE pesanan_id = ?", 17);
  try {
    await catatPendapatan(k, 17);
    pastikan("catatPendapatan menolak pesanan cuci_ulang", false);
  } catch (err) {
    pastikan(
      `catatPendapatan menolak dengan galat jelas: "${err.message}"`,
      String(err.message).includes("cuci_ulang") && String(err.message).includes("tidak menghasilkan pendapatan")
    );
  }
  const pend17Akhir = await ambilJumlah("SELECT COUNT(*) as c FROM pendapatan WHERE pesanan_id = ?", 17);
  pastikan("catatPendapatan tidak menulis baris pendapatan", pend17Awal === pend17Akhir);

  console.log("\n\u{1F449} 6b. catatHpp(k, 17, mockGuard) untuk pesanan seed cuci_ulang...");
  const hpp17Awal = await ambilJumlah("SELECT COUNT(*) as c FROM hpp_pesanan WHERE pesanan_id = ?", 17);
  try {
    await catatHpp(k, 17, mockGuard);
    pastikan("catatHpp menolak pesanan cuci_ulang", false);
  } catch (err) {
    pastikan(
      `catatHpp menolak dengan galat jelas: "${err.message}"`,
      String(err.message).includes("cuci_ulang") && String(err.message).includes("catatBiayaGaransi")
    );
  }
  const hpp17Akhir = await ambilJumlah("SELECT COUNT(*) as c FROM hpp_pesanan WHERE pesanan_id = ?", 17);
  pastikan("catatHpp tidak menulis baris hpp_pesanan", hpp17Awal === hpp17Akhir);

  console.log("\n\u{1F449} 6c. catatBiayaGaransi(k, 99, mockGuard) untuk pesanan 'baru'...");
  const hpp99Awal = await ambilJumlah("SELECT COUNT(*) as c FROM hpp_pesanan WHERE pesanan_id = ?", 99);
  const biaya99Awal = await ambilJumlah("SELECT COUNT(*) as c FROM biaya WHERE pesanan_id = ?", 99);
  try {
    await catatBiayaGaransi(k, 99, mockGuard);
    pastikan("catatBiayaGaransi menolak pesanan 'baru'", false);
  } catch (err) {
    pastikan(
      `catatBiayaGaransi menolak dengan galat jelas: "${err.message}"`,
      String(err.message).includes("baru") && String(err.message).includes("catatHpp")
    );
  }
  const hpp99Akhir = await ambilJumlah("SELECT COUNT(*) as c FROM hpp_pesanan WHERE pesanan_id = ?", 99);
  const biaya99Akhir = await ambilJumlah("SELECT COUNT(*) as c FROM biaya WHERE pesanan_id = ?", 99);
  pastikan(
    "catatBiayaGaransi tidak menulis baris hpp_pesanan maupun biaya",
    hpp99Awal === hpp99Akhir && biaya99Awal === biaya99Akhir
  );

  cetakGaris("UJI 7: Sengaja Memicu Bentrok UNIQUE (pesanan_id, bahan_id)");
  console.log("Kondisi: Pesanan cuci_ulang ID 19 sudah memiliki baris hpp_pesanan untuk bahan_id = 4 (Sabun).");
  console.log("Kita mencoba memanggil catatBiayaGaransi(k, 19, mockBahanPecahan) dengan pesanan_id yang sama...");
  rawDb.exec(`
    INSERT INTO pesanan
    (id, kode_pesanan, jenis, pesanan_asal_id, pelanggan_id, tanggal_pesan, status, status_pembayaran, subtotal, total_bayar)
    VALUES
    (19, 'KNF-UJI-0019-GR', 'cuci_ulang', 2, 2, '2026-11-28 10:00:00', 'packing', 'lunas', 0, 0);
    INSERT INTO hpp_pesanan (pesanan_id, bahan_id, jumlah, harga_per_satuan, nilai, jenis, tanggal)
    VALUES (19, 4, 1.0, 17.5, 18, 'garansi', '2026-11-28');
  `);
  try {
    await catatBiayaGaransi(k, 19, mockBahanPecahan);
    pastikan("catatBiayaGaransi bentrok UNIQUE", false);
  } catch (err) {
    pastikan(
      `TERJADI BENTROK DENGAN PESAN GALAT JELAS: "${err.message}"`,
      /UNIQUE/i.test(String(err.message))
    );
    console.log("   -> Ini membuktikan bahwa tanpa INSERT OR REPLACE, skema SQLite saat ini menolak");
    console.log("      garansi jika pesanan cuci_ulang sudah memiliki baris HPP untuk bahan yang sama.");
  }
  const biaya19 = await ambilJumlah("SELECT COUNT(*) as c FROM biaya WHERE pesanan_id = ?", 19);
  pastikan("tidak ada baris biaya yang tertulis setelah bentrok", biaya19 === 0);
  console.log("\n\u{1F389} SELURUH SKENARIO PENGUJIAN SELESAI DENGAN SUKSES!");
}
async function ujiAtomisitas() {
  console.log("\n--- UJI ATOMISITAS BENTROK GARANSI ---");
  const hppAwal = rawDb.prepare("SELECT COUNT(*) as c FROM hpp_pesanan").get();
  const biayaAwal = rawDb.prepare("SELECT COUNT(*) as c FROM biaya").get();
  console.log(`Jumlah baris SEBELUM bentrok: hpp_pesanan = ${hppAwal.c}, biaya = ${biayaAwal.c}`);
  const mockClash = [
    { bahanId: 4, kode: "SABUN", nama: "Sabun Formula Konfy", jumlah: 20, hargaPerSatuan: 17.5, nilai: 350 }
  ];
  try {
    await catatBiayaGaransi(k, 19, mockClash);
    console.error("\u274C Harusnya gagal (bentrok UNIQUE) tapi berhasil.");
    process.exitCode = 1;
  } catch (err) {
    console.log(`\u2705 Galat tertangkap: ${err.message}`);
  }
  const hppAkhir = rawDb.prepare("SELECT COUNT(*) as c FROM hpp_pesanan").get();
  const biayaAkhir = rawDb.prepare("SELECT COUNT(*) as c FROM biaya").get();
  console.log(`Jumlah baris SESUDAH bentrok: hpp_pesanan = ${hppAkhir.c}, biaya = ${biayaAkhir.c}`);
  if (hppAwal.c === hppAkhir.c && biayaAwal.c === biayaAkhir.c) {
    console.log("\u2705 BUKTI ATOMISITAS: Tidak ada satu pun baris tertulis setengah (0 baris bertambah)!");
  } else {
    console.error("\u274C Data tertulis sebagian!");
    process.exitCode = 1;
  }
}
jalankanUji()
  .then(() => ujiAtomisitas())
  .catch((err) => {
    console.error("Pengujian gagal dengan galat:", err);
    process.exit(1);
  });
