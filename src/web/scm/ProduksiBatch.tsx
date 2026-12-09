import { useMemo, useState } from 'react';
import { api } from '../api';
import { formatRupiah } from '@shared/uang';
import type { Bahan, ProduksiBatch as ProduksiDb } from '@shared/tipe';
import { AreaTeks, Field, Input, JudulHalaman, Kartu, Modal, Pilihan, Tabel, Tombol, type Kolom } from '../components/Dasar';
import { formatJumlah, formatTarif, hariIni, KotakGalat, KotakInfo, pesanGalat, useMuat } from './umum';

interface BarisProduksi extends ProduksiDb {
  kode_hasil: string;
  nama_hasil: string;
  satuan_hasil: string;
  bahan_baku: { bahan_id: number; kode: string; nama: string; satuan: string; jumlah: number; harga_per_satuan: number; nilai: number }[];
}
interface Respon {
  data: BarisProduksi[];
  pilihanHasil: Pick<Bahan, 'id' | 'kode' | 'nama' | 'satuan' | 'stok' | 'harga_per_satuan'>[];
  pilihanBaku: Pick<Bahan, 'id' | 'kode' | 'nama' | 'jenis' | 'satuan' | 'stok' | 'harga_per_satuan'>[];
}
interface BarisBaku {
  bahan_id: string;
  jumlah: string;
}
const angkaForm = (v: string) => (v.trim() === '' ? Number.NaN : Number(v.replace(',', '.')));

/** /scm/produksi : catat pembuatan sabun/parfum per batch; modal per ml dihitung otomatis (BRIEF-SCM 4.4). */
export function HalamanProduksiBatch() {
  const { data, memuat, galat, muat } = useMuat<Respon>('/scm/produksi');
  const [form, setForm] = useState<null | { kode: string; tanggal: string; bahan_hasil_id: string; jumlah_hasil: string; catatan: string; bahan_baku: BarisBaku[] }>(null);
  const [sibuk, setSibuk] = useState(false);
  const [galatForm, setGalatForm] = useState<string | null>(null);
  const [hasil, setHasil] = useState<string | null>(null);

  const perkiraan = useMemo(() => {
    if (!form || !data) return null;
    const total = form.bahan_baku.reduce((t, b) => {
      const x = data.pilihanBaku.find((p) => String(p.id) === b.bahan_id);
      const j = angkaForm(b.jumlah);
      return x && Number.isFinite(j) ? t + Math.round(j * x.harga_per_satuan) : t;
    }, 0);
    const jh = angkaForm(form.jumlah_hasil);
    return { total, modal: Number.isFinite(jh) && jh > 0 ? total / jh : null };
  }, [form, data]);

  const simpan = async () => {
    if (!form) return;
    setSibuk(true);
    setGalatForm(null);
    try {
      const r = await api.post<{ kode: string; total_biaya: number; modal_per_ml: number }>('/scm/produksi', {
        ...form,
        bahan_baku: form.bahan_baku.filter((b) => b.bahan_id).map((b) => ({ bahan_id: Number(b.bahan_id), jumlah: b.jumlah })),
      });
      setForm(null);
      setHasil(`Batch ${r.kode} tercatat. Total biaya bahan baku ${formatRupiah(r.total_biaya)}, modal ${formatTarif(r.modal_per_ml)} per satuan hasil.`);
      await muat();
    } catch (e) {
      setGalatForm(pesanGalat(e));
    } finally {
      setSibuk(false);
    }
  };
  const ubahBaku = (n: number, u: Partial<BarisBaku>) => setForm((f) => (f ? { ...f, bahan_baku: f.bahan_baku.map((b, k) => (k === n ? { ...b, ...u } : b)) } : f));

  const kolom: Kolom<BarisProduksi>[] = [
    { kunci: 'tanggal', judul: 'Tanggal', render: (p) => <span className="whitespace-nowrap text-xs">{p.tanggal}</span> },
    { kunci: 'kode', judul: 'Batch', render: (p) => <span className="whitespace-nowrap font-semibold">{p.kode}</span> },
    { kunci: 'hasil', judul: 'Hasil', render: (p) => `${p.nama_hasil} · ${formatJumlah(p.jumlah_hasil)} ${p.satuan_hasil}` },
    {
      kunci: 'baku',
      judul: 'Bahan Baku',
      render: (p) => (
        <ul className="text-xs">
          {p.bahan_baku.map((b) => (
            <li key={b.bahan_id} className="whitespace-nowrap">
              {b.nama}: {formatJumlah(b.jumlah)} {b.satuan} ({formatRupiah(b.nilai)})
            </li>
          ))}
        </ul>
      ),
    },
    { kunci: 'biaya', judul: 'Total Biaya', rataKanan: true, render: (p) => formatRupiah(p.total_biaya) },
    { kunci: 'modal', judul: 'Modal / satuan', rataKanan: true, render: (p) => <span className="whitespace-nowrap">{formatTarif(p.modal_per_ml, p.satuan_hasil)}</span> },
  ];

  const hasilTerpilih = data?.pilihanHasil.find((h) => String(h.id) === form?.bahan_hasil_id);

  return (
    <div className="space-y-4">
      <JudulHalaman
        judul="Produksi Batch"
        deskripsi="Sabun dan parfum Konfy dibuat sendiri per batch. Saat dicatat, bahan baku berkurang, formula jadi bertambah, dan modal per ml dihitung, lalu dipakai untuk HPP pesanan."
        aksi={
          <Tombol
            disabled={!data || data.pilihanHasil.length === 0}
            onClick={() => {
              setGalatForm(null);
              setHasil(null);
              setForm({ kode: '', tanggal: hariIni(), bahan_hasil_id: String(data?.pilihanHasil[0]?.id ?? ''), jumlah_hasil: '1000', catatan: '', bahan_baku: [{ bahan_id: '', jumlah: '' }] });
            }}
          >
            + Catat Produksi
          </Tombol>
        }
      />
      <KotakGalat pesan={galat} />
      {hasil && <KotakInfo>{hasil}</KotakInfo>}
      {data && data.pilihanHasil.length === 0 && (
        <KotakInfo warna="kuning">Belum ada bahan berasal "produksi sendiri". Tandai sabun/parfum sebagai hasil produksi di Master Bahan.</KotakInfo>
      )}
      <KotakInfo>Produksi tidak dicatat sebagai biaya atau uang keluar: uangnya sudah keluar saat bahan baku dibeli. Nilainya pindah dari bahan baku ke formula jadi.</KotakInfo>
      <Kartu judul="Riwayat Produksi">
        {memuat && !data ? <p className="py-8 text-center text-sm text-konfy-arang/60">Memuat…</p> : <Tabel kolom={kolom} data={data?.data ?? []} kunciBaris={(p) => p.id} kosong="Belum ada produksi." />}
      </Kartu>

      {form && data && (
        <Modal judul="Catat Produksi Batch" tutup={() => setForm(null)}>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Formula yang dibuat">
                <Pilihan value={form.bahan_hasil_id} onChange={(e) => setForm({ ...form, bahan_hasil_id: e.target.value })}>
                  {data.pilihanHasil.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.nama}
                    </option>
                  ))}
                </Pilihan>
              </Field>
              <Field label={`Jumlah hasil${hasilTerpilih ? ` (${hasilTerpilih.satuan})` : ''}`}>
                <Input inputMode="decimal" value={form.jumlah_hasil} onChange={(e) => setForm({ ...form, jumlah_hasil: e.target.value })} />
              </Field>
              <Field label="Tanggal">
                <Input type="date" value={form.tanggal} onChange={(e) => setForm({ ...form, tanggal: e.target.value })} />
              </Field>
              <Field label="Kode batch (opsional)" bantuan="Kosongkan untuk dibuat otomatis.">
                <Input value={form.kode} maxLength={30} onChange={(e) => setForm({ ...form, kode: e.target.value.toUpperCase() })} />
              </Field>
            </div>
            <div className="space-y-2">
              <span className="block text-sm font-medium">Bahan baku terpakai</span>
              {form.bahan_baku.map((b, n) => {
                const x = data.pilihanBaku.find((p) => String(p.id) === b.bahan_id);
                return (
                  <div key={n} className="grid grid-cols-[2fr_1fr_auto] gap-2">
                    <Pilihan value={b.bahan_id} onChange={(e) => ubahBaku(n, { bahan_id: e.target.value })}>
                      <option value="">Pilih bahan baku</option>
                      {data.pilihanBaku
                        .filter((p) => String(p.id) !== form.bahan_hasil_id)
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.nama} (stok {formatJumlah(p.stok)} {p.satuan})
                          </option>
                        ))}
                    </Pilihan>
                    <Input inputMode="decimal" placeholder={`Jumlah${x ? ` (${x.satuan})` : ''}`} value={b.jumlah} onChange={(e) => ubahBaku(n, { jumlah: e.target.value })} />
                    <Tombol varian="teks" disabled={form.bahan_baku.length === 1} onClick={() => setForm({ ...form, bahan_baku: form.bahan_baku.filter((_, k) => k !== n) })}>
                      Hapus
                    </Tombol>
                  </div>
                );
              })}
              <Tombol varian="sekunder" onClick={() => setForm({ ...form, bahan_baku: [...form.bahan_baku, { bahan_id: '', jumlah: '' }] })}>
                + Tambah bahan baku
              </Tombol>
            </div>
            <Field label="Catatan (opsional)">
              <AreaTeks value={form.catatan} maxLength={300} onChange={(e) => setForm({ ...form, catatan: e.target.value })} />
            </Field>
            {perkiraan && (
              <KotakInfo>
                Perkiraan biaya bahan baku <strong>{formatRupiah(perkiraan.total)}</strong>
                {perkiraan.modal !== null && (
                  <>
                    {' '}
                    → modal ≈ <strong>{formatTarif(perkiraan.modal, hasilTerpilih?.satuan)}</strong>
                  </>
                )}
                .
              </KotakInfo>
            )}
            <KotakGalat pesan={galatForm} />
            <div className="flex justify-end gap-2">
              <Tombol varian="sekunder" onClick={() => setForm(null)}>
                Batal
              </Tombol>
              <Tombol disabled={sibuk} onClick={() => void simpan()}>
                {sibuk ? 'Menyimpan…' : 'Simpan Produksi'}
              </Tombol>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
