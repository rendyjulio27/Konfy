import { useEffect, useState } from 'react';
import { api } from '../api';
import { formatRupiah } from '@shared/uang';
import type { Bahan, JenisBahan, ResepLayanan as BarisResepDb } from '@shared/tipe';
import { AreaTeks, Field, Input, JudulHalaman, Kartu, KartuAngka, Lencana, Modal, Pilihan, Tabel, Tombol, type Kolom } from '../components/Dasar';
import { formatJumlah, formatTarif, KotakGalat, KotakInfo, LabelContoh, pesanGalat, useMuat } from './umum';

interface BarisLayanan {
  id: number;
  kode: string;
  nama: string;
  harga: number;
  kategori_barang: string;
  pasang_per_unit: number;
  aktif: 0 | 1;
  jumlah_bahan: number;
  jumlah_contoh: number;
  hpp_per_pasang: number;
  hpp_per_unit: number;
}
interface BarisResep extends BarisResepDb {
  kode_bahan: string;
  nama_bahan: string;
  jenis_bahan: JenisBahan;
  satuan: string;
  harga_per_satuan: number;
  bahan_aktif: 0 | 1;
  biaya_per_pasang: number;
}
interface Respon {
  layanan: BarisLayanan[];
  resep: BarisResep[];
  bahan: Pick<Bahan, 'id' | 'kode' | 'nama' | 'jenis' | 'satuan' | 'harga_per_satuan'>[];
  ringkasan: { layananAktif: number; tanpaResep: number; barisContoh: number };
}
interface Form {
  id: number | null;
  bahan_id: string;
  takaran: string;
  pengali_mild: string;
  pengali_regular: string;
  pengali_hard: string;
  status_data: 'contoh' | 'final';
  keterangan: string;
}

/** /scm/resep : takaran bahan PER PASANG tiap layanan + perkiraan HPP bahan (BRIEF-SCM 4.2). */
export function HalamanResepLayanan() {
  const { data, memuat, galat, muat } = useMuat<Respon>('/scm/resep');
  const [pilih, setPilih] = useState<number | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [sibuk, setSibuk] = useState(false);
  const [galatForm, setGalatForm] = useState<string | null>(null);

  useEffect(() => {
    if (data && (pilih === null || !data.layanan.some((l) => l.id === pilih))) setPilih(data.layanan[0]?.id ?? null);
  }, [data, pilih]);

  const layanan = data?.layanan.find((l) => l.id === pilih) ?? null;
  const resep = (data?.resep ?? []).filter((r) => r.layanan_id === pilih);
  const sudahDipakai = new Set(resep.map((r) => r.bahan_id));
  const ubah = (u: Partial<Form>) => setForm((f) => (f ? { ...f, ...u } : f));

  const buka = (r?: BarisResep) => {
    setGalatForm(null);
    setForm(
      r
        ? { id: r.id, bahan_id: String(r.bahan_id), takaran: String(r.takaran), pengali_mild: String(r.pengali_mild), pengali_regular: String(r.pengali_regular),
            pengali_hard: String(r.pengali_hard), status_data: r.status_data, keterangan: r.keterangan ?? '' }
        : { id: null, bahan_id: '', takaran: '', pengali_mild: '1', pengali_regular: '1', pengali_hard: '1', status_data: 'contoh', keterangan: '' },
    );
  };
  const simpan = async () => {
    if (!form || pilih === null) return;
    setSibuk(true);
    setGalatForm(null);
    try {
      if (form.id) await api.put(`/scm/resep/${form.id}`, form);
      else await api.post('/scm/resep', { ...form, layanan_id: pilih });
      setForm(null);
      await muat();
    } catch (e) {
      setGalatForm(pesanGalat(e));
    } finally {
      setSibuk(false);
    }
  };
  const hapus = async (r: BarisResep) => {
    if (!window.confirm(`Hapus ${r.nama_bahan} dari resep ${layanan?.nama}?`)) return;
    try {
      await api.hapus(`/scm/resep/${r.id}`);
      await muat();
    } catch (e) {
      setGalatForm(pesanGalat(e));
    }
  };

  const kolom: Kolom<BarisResep>[] = [
    {
      kunci: 'bahan',
      judul: 'Bahan',
      render: (r) => (
        <div>
          <div className="flex flex-wrap items-center gap-1.5 font-semibold">
            {r.nama_bahan} <LabelContoh status={r.status_data} /> {r.bahan_aktif === 0 && <Lencana warna="merah">Bahan nonaktif</Lencana>}
          </div>
          <div className="text-xs text-konfy-arang/60">
            {r.kode_bahan} · {formatTarif(r.harga_per_satuan, r.satuan)}
          </div>
        </div>
      ),
    },
    { kunci: 'takaran', judul: 'Takaran / pasang', rataKanan: true, render: (r) => <span className="whitespace-nowrap">{formatJumlah(r.takaran)} {r.satuan}</span> },
    {
      kunci: 'pengali',
      judul: 'Pengali M / R / H',
      render: (r) => (
        <span className="whitespace-nowrap text-xs">
          ×{formatJumlah(r.pengali_mild)} / ×{formatJumlah(r.pengali_regular)} / ×{formatJumlah(r.pengali_hard)}
        </span>
      ),
    },
    { kunci: 'biaya', judul: 'Biaya / pasang', rataKanan: true, render: (r) => formatTarif(r.biaya_per_pasang) },
    {
      kunci: 'aksi',
      judul: '',
      render: (r) => (
        <div className="flex gap-1">
          <Tombol varian="teks" className="min-h-0 px-2 py-1" onClick={() => buka(r)}>
            Ubah
          </Tombol>
          <Tombol varian="teks" className="min-h-0 px-2 py-1 text-red-700" onClick={() => void hapus(r)}>
            Hapus
          </Tombol>
        </div>
      ),
    },
  ];

  const pilihanBahan = (data?.bahan ?? []).filter((b) => form?.id || !sudahDipakai.has(b.id));
  const bahanForm = data?.bahan.find((b) => String(b.id) === form?.bahan_id) ?? resep.find((r) => r.id === form?.id);
  const satuanForm = bahanForm ? ('satuan' in bahanForm ? bahanForm.satuan : '') : '';

  return (
    <div className="space-y-4">
      <JudulHalaman
        judul="Resep per Layanan"
        deskripsi="Takaran tiap bahan untuk SATU PASANG. Saat pesanan masuk tahap Packing, stok dipotong otomatis: takaran × jumlah pasang × pengali tingkat kotor. Alat tidak masuk resep."
      />
      <KotakGalat pesan={galat} />
      {data && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          <KartuAngka label="Layanan aktif" nilai={String(data.ringkasan.layananAktif)} />
          <KartuAngka label="Belum punya resep" nilai={String(data.ringkasan.tanpaResep)} catatan="stok tidak terpotong untuk layanan ini" />
          <KartuAngka label="Takaran berlabel contoh" nilai={String(data.ringkasan.barisContoh)} catatan="menunggu angka final owner" />
        </div>
      )}
      {data && data.ringkasan.tanpaResep > 0 && (
        <KotakInfo warna="kuning">Ada {data.ringkasan.tanpaResep} layanan aktif tanpa resep. Pesanan untuk layanan itu tidak memotong stok, sehingga HPP-nya tercatat Rp0.</KotakInfo>
      )}
      <KotakInfo>
        Mengubah takaran hanya berlaku untuk pesanan yang dipotong <strong>setelah</strong> perubahan. HPP pesanan lama tidak berubah. Perkiraan HPP di bawah memakai pengali Regular.
      </KotakInfo>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Kartu judul="Layanan" className="lg:col-span-1">
          {memuat && !data ? (
            <p className="py-6 text-center text-sm text-konfy-arang/60">Memuat…</p>
          ) : (
            <ul className="space-y-1">
              {(data?.layanan ?? []).map((l) => (
                <li key={l.id}>
                  <button
                    type="button"
                    onClick={() => setPilih(l.id)}
                    className={`w-full rounded-lg border px-3 py-2 text-left text-sm ${l.id === pilih ? 'border-konfy-teal bg-konfy-teal/5' : 'border-konfy-gading hover:bg-konfy-krem/50'}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold">{l.nama}</span>
                      {l.aktif === 0 ? <Lencana>Nonaktif</Lencana> : l.jumlah_bahan === 0 ? <Lencana warna="kuning">Belum ada resep</Lencana> : <Lencana warna="hijau">{l.jumlah_bahan} bahan</Lencana>}
                    </div>
                    <div className="mt-0.5 text-xs text-konfy-arang/60">
                      HPP bahan ≈ {formatRupiah(l.hpp_per_pasang)}/pasang
                      {l.pasang_per_unit > 1 && ` · ${formatRupiah(l.hpp_per_unit)}/unit (${l.pasang_per_unit} pasang)`}
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Kartu>

        <Kartu
          judul={layanan ? `Resep: ${layanan.nama}` : 'Resep'}
          className="lg:col-span-2"
          aksi={layanan && <Tombol onClick={() => buka()}>+ Tambah Bahan</Tombol>}
        >
          {layanan && (
            <div className="mb-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <KartuAngka label="Harga layanan" nilai={formatRupiah(layanan.harga)} catatan={layanan.pasang_per_unit > 1 ? `per unit (${layanan.pasang_per_unit} pasang)` : 'per pasang'} />
              <KartuAngka label="HPP bahan / pasang" nilai={formatRupiah(layanan.hpp_per_pasang)} />
              <KartuAngka label="HPP bahan / unit" nilai={formatRupiah(layanan.hpp_per_unit)} />
              <KartuAngka
                label="Porsi bahan dari harga"
                nilai={layanan.harga > 0 ? `${((layanan.hpp_per_unit / layanan.harga) * 100).toFixed(1).replace('.', ',')}%` : '–'}
                catatan="belum termasuk komisi & biaya lain"
              />
            </div>
          )}
          <Tabel kolom={kolom} data={resep} kunciBaris={(r) => r.id} kosong="Layanan ini belum punya resep." />
          <KotakGalat pesan={form ? null : galatForm} />
        </Kartu>
      </div>

      {form && (
        <Modal judul={form.id ? 'Ubah takaran' : `Tambah bahan ke ${layanan?.nama ?? ''}`} tutup={() => setForm(null)}>
          <div className="space-y-3">
            <Field label="Bahan" bantuan={form.id ? 'Bahan tidak bisa diganti; hapus lalu tambah baru.' : 'Hanya bahan cair & satuan yang aktif.'}>
              <Pilihan value={form.bahan_id} disabled={!!form.id} onChange={(e) => ubah({ bahan_id: e.target.value })}>
                <option value="">Pilih bahan</option>
                {pilihanBahan.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.nama} ({b.kode}, {b.satuan})
                  </option>
                ))}
              </Pilihan>
            </Field>
            <Field label={`Takaran per pasang${satuanForm ? ` (${satuanForm})` : ''}`} bantuan="Patokan owner: sabun 1 L ≈ 20–40 pasang (25–50 ml/pasang). Kemasan biasanya 1 per pasang.">
              <Input inputMode="decimal" value={form.takaran} onChange={(e) => ubah({ takaran: e.target.value })} />
            </Field>
            <div className="grid grid-cols-3 gap-2">
              <Field label="Pengali Mild">
                <Input inputMode="decimal" value={form.pengali_mild} onChange={(e) => ubah({ pengali_mild: e.target.value })} />
              </Field>
              <Field label="Pengali Regular">
                <Input inputMode="decimal" value={form.pengali_regular} onChange={(e) => ubah({ pengali_regular: e.target.value })} />
              </Field>
              <Field label="Pengali Hard">
                <Input inputMode="decimal" value={form.pengali_hard} onChange={(e) => ubah({ pengali_hard: e.target.value })} />
              </Field>
            </div>
            <p className="text-xs text-konfy-arang/60">Pengali opsional; 1 = nonaktif. Contoh: Hard ×1,5 untuk sepatu sangat kotor.</p>
            <Field label="Status data">
              <Pilihan value={form.status_data} onChange={(e) => ubah({ status_data: e.target.value as 'contoh' | 'final' })}>
                <option value="contoh">Contoh (belum angka asli)</option>
                <option value="final">Final (dari owner)</option>
              </Pilihan>
            </Field>
            <Field label="Keterangan (opsional)">
              <AreaTeks value={form.keterangan} maxLength={300} onChange={(e) => ubah({ keterangan: e.target.value })} />
            </Field>
            <KotakGalat pesan={galatForm} />
            <div className="flex justify-end gap-2">
              <Tombol varian="sekunder" onClick={() => setForm(null)}>
                Batal
              </Tombol>
              <Tombol disabled={sibuk} onClick={() => void simpan()}>
                {sibuk ? 'Menyimpan…' : 'Simpan'}
              </Tombol>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
