import { useState } from 'react';
import { api } from '../api';
import { formatRupiah } from '@shared/uang';
import { LABEL_JENIS_BAHAN, type Bahan, type JenisBahan, type StatusStok } from '@shared/tipe';
import { Field, Input, JudulHalaman, Kartu, KartuAngka, Lencana, LencanaStok, Modal, Pilihan, Tabel, Tombol, AreaTeks, type Kolom } from '../components/Dasar';
import { formatJumlah, formatTarif, KotakGalat, KotakInfo, LabelContoh, pesanGalat, useMuat } from './umum';

interface BarisBahan extends Bahan {
  status_stok: StatusStok;
  jumlah_resep: number;
}
interface Respon {
  data: BarisBahan[];
  ringkasan: { aktif: number; aman: number; hampirHabis: number; habis: number; dataContoh: number; nilaiPersediaan: number };
}

interface Form {
  id: number | null;
  kode: string;
  nama: string;
  jenis: JenisBahan;
  satuan: string;
  asal: 'beli' | 'produksi';
  harga_per_satuan: string;
  stok_minimum: string;
  stok_awal: string;
  status_data: 'contoh' | 'final';
  aktif: boolean;
  keterangan: string;
  stokSekarang: number;
}
const formKosong = (): Form => ({
  id: null, kode: '', nama: '', jenis: 'cair', satuan: 'ml', asal: 'beli', harga_per_satuan: '', stok_minimum: '0', stok_awal: '0',
  status_data: 'contoh', aktif: true, keterangan: '', stokSekarang: 0,
});

/** /scm : Master Bahan (BRIEF-SCM 4.1). Stok tidak bisa diedit di sini; perubahan stok lewat Pembelian, Produksi, Opname. */
export function HalamanMasterBahan() {
  const [q, setQ] = useState('');
  const [jenis, setJenis] = useState('');
  const [aktif, setAktif] = useState('1');
  const jalur = `/scm/bahan?aktif=${aktif}${jenis ? `&jenis=${jenis}` : ''}${q ? `&q=${encodeURIComponent(q)}` : ''}`;
  const { data, memuat, galat, muat } = useMuat<Respon>(jalur);
  const [form, setForm] = useState<Form | null>(null);
  const [sibuk, setSibuk] = useState(false);
  const [galatForm, setGalatForm] = useState<string | null>(null);
  const [galatAksi, setGalatAksi] = useState<string | null>(null);

  const ubah = (u: Partial<Form>) => setForm((f) => (f ? { ...f, ...u } : f));
  const buka = (b?: BarisBahan) => {
    setGalatForm(null);
    setForm(
      b
        ? { id: b.id, kode: b.kode, nama: b.nama, jenis: b.jenis, satuan: b.satuan, asal: b.asal, harga_per_satuan: String(b.harga_per_satuan),
            stok_minimum: String(b.stok_minimum), stok_awal: '0', status_data: b.status_data, aktif: b.aktif === 1, keterangan: b.keterangan ?? '', stokSekarang: b.stok }
        : formKosong(),
    );
  };
  const simpan = async () => {
    if (!form) return;
    setSibuk(true);
    setGalatForm(null);
    const badan = { ...form, aktif: form.aktif ? 1 : 0 };
    try {
      if (form.id) await api.put(`/scm/bahan/${form.id}`, badan);
      else await api.post('/scm/bahan', badan);
      setForm(null);
      await muat();
    } catch (e) {
      setGalatForm(pesanGalat(e));
    } finally {
      setSibuk(false);
    }
  };
  const ubahAktif = async (b: BarisBahan) => {
    setGalatAksi(null);
    try {
      await api.put(`/scm/bahan/${b.id}`, { ...b, aktif: b.aktif ? 0 : 1 });
      await muat();
    } catch (e) {
      setGalatAksi(pesanGalat(e));
    }
  };

  const r = data?.ringkasan;
  const kolom: Kolom<BarisBahan>[] = [
    {
      kunci: 'nama',
      judul: 'Bahan',
      render: (b) => (
        <div>
          <div className="flex flex-wrap items-center gap-1.5 font-semibold">
            {b.nama} <LabelContoh status={b.status_data} /> {b.aktif === 0 && <Lencana warna="merah">Nonaktif</Lencana>}
          </div>
          <div className="text-xs text-konfy-arang/60">
            {b.kode} · {b.asal === 'produksi' ? 'hasil produksi' : 'dibeli'}
          </div>
        </div>
      ),
    },
    { kunci: 'jenis', judul: 'Jenis', render: (b) => LABEL_JENIS_BAHAN[b.jenis] },
    { kunci: 'tarif', judul: 'Harga/Modal', rataKanan: true, render: (b) => <span className="whitespace-nowrap">{formatTarif(b.harga_per_satuan, b.satuan)}</span> },
    { kunci: 'stok', judul: 'Stok', rataKanan: true, render: (b) => <span className="whitespace-nowrap">{formatJumlah(b.stok)} {b.satuan}</span> },
    { kunci: 'min', judul: 'Minimum', rataKanan: true, render: (b) => <span className="whitespace-nowrap">{formatJumlah(b.stok_minimum)} {b.satuan}</span> },
    { kunci: 'status', judul: 'Status', render: (b) => <LencanaStok status={b.status_stok} /> },
    { kunci: 'resep', judul: 'Di Resep', rataKanan: true, render: (b) => (b.jenis === 'alat' ? '–' : `${b.jumlah_resep} layanan`) },
    {
      kunci: 'aksi',
      judul: '',
      render: (b) => (
        <div className="flex gap-1">
          <Tombol varian="teks" className="min-h-0 px-2 py-1" onClick={() => buka(b)}>
            Ubah
          </Tombol>
          <Tombol varian="teks" className="min-h-0 px-2 py-1" onClick={() => void ubahAktif(b)}>
            {b.aktif ? 'Nonaktifkan' : 'Aktifkan'}
          </Tombol>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <JudulHalaman
        judul="Master Bahan"
        deskripsi="Daftar bahan cair, satuan (kemasan), dan alat. Stok hanya berubah lewat Pembelian, Produksi Batch, Stock Opname, dan pemakaian pesanan, sehingga riwayatnya selalu tercatat di Kartu Stok."
        aksi={<Tombol onClick={() => buka()}>+ Tambah Bahan</Tombol>}
      />
      <KotakGalat pesan={galat ?? galatAksi} />
      {r && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <KartuAngka label="Bahan aktif" nilai={String(r.aktif)} catatan={`${r.aman} aman`} />
          <KartuAngka label="Hampir habis" nilai={String(r.hampirHabis)} />
          <KartuAngka label="Habis" nilai={String(r.habis)} />
          <KartuAngka label="Nilai persediaan" nilai={formatRupiah(r.nilaiPersediaan)} catatan="bahan cair & satuan (stok × tarif)" />
        </div>
      )}
      {r && r.dataContoh > 0 && (
        <KotakInfo warna="kuning">
          {r.dataContoh} bahan masih berlabel <strong>contoh</strong>: harga dan stok belum angka asli dari owner. Ubah status menjadi "final" setelah owner mengisi angkanya.
        </KotakInfo>
      )}
      <Kartu judul="Filter">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Field label="Cari">
            <Input value={q} placeholder="Nama atau kode" onChange={(e) => setQ(e.target.value)} />
          </Field>
          <Field label="Jenis">
            <Pilihan value={jenis} onChange={(e) => setJenis(e.target.value)}>
              <option value="">Semua jenis</option>
              <option value="cair">Cair</option>
              <option value="satuan">Satuan</option>
              <option value="alat">Alat</option>
            </Pilihan>
          </Field>
          <Field label="Status">
            <Pilihan value={aktif} onChange={(e) => setAktif(e.target.value)}>
              <option value="1">Aktif</option>
              <option value="0">Nonaktif</option>
              <option value="semua">Semua</option>
            </Pilihan>
          </Field>
        </div>
      </Kartu>
      <Kartu judul="Daftar Bahan" aksi={data && <span className="text-xs text-konfy-arang/70">{data.data.length} bahan</span>}>
        {memuat && !data ? <p className="py-8 text-center text-sm text-konfy-arang/60">Memuat…</p> : <Tabel kolom={kolom} data={data?.data ?? []} kunciBaris={(b) => b.id} kosong="Tidak ada bahan." />}
      </Kartu>

      {form && (
        <Modal judul={form.id ? `Ubah ${form.kode}` : 'Tambah Bahan'} tutup={() => setForm(null)}>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Kode" bantuan={form.id ? 'Kode tidak bisa diubah.' : 'Mis. SABUN, DUSTBAG'}>
                <Input value={form.kode} disabled={!!form.id} maxLength={20} onChange={(e) => ubah({ kode: e.target.value.toUpperCase() })} />
              </Field>
              <Field label="Nama">
                <Input value={form.nama} maxLength={80} onChange={(e) => ubah({ nama: e.target.value })} />
              </Field>
              <Field label="Jenis">
                <Pilihan
                  value={form.jenis}
                  onChange={(e) => {
                    const j = e.target.value as JenisBahan;
                    ubah({ jenis: j, asal: j === 'cair' ? form.asal : 'beli', satuan: j === 'cair' ? 'ml' : j === 'satuan' ? 'pcs' : form.satuan === 'ml' ? 'pcs' : form.satuan });
                  }}
                >
                  <option value="cair">Cair (dipotong per ml)</option>
                  <option value="satuan">Satuan (1 per pasang)</option>
                  <option value="alat">Alat (tidak dipotong)</option>
                </Pilihan>
              </Field>
              <Field label="Asal" bantuan={form.jenis !== 'cair' ? 'Satuan & alat selalu dibeli.' : undefined}>
                <Pilihan value={form.asal} disabled={form.jenis !== 'cair'} onChange={(e) => ubah({ asal: e.target.value as 'beli' | 'produksi' })}>
                  <option value="beli">Dibeli</option>
                  <option value="produksi">Produksi sendiri (batch)</option>
                </Pilihan>
              </Field>
              <Field label="Satuan">
                <Input value={form.satuan} maxLength={20} onChange={(e) => ubah({ satuan: e.target.value })} />
              </Field>
              <Field label={`Harga/modal per ${form.satuan || 'satuan'} (Rp)`} bantuan="Boleh pecahan, mis. 17,5">
                <Input inputMode="decimal" value={form.harga_per_satuan} onChange={(e) => ubah({ harga_per_satuan: e.target.value })} />
              </Field>
              <Field label="Stok minimum">
                <Input inputMode="decimal" value={form.stok_minimum} onChange={(e) => ubah({ stok_minimum: e.target.value })} />
              </Field>
              {form.id ? (
                <Field label="Stok saat ini" bantuan="Ubah lewat Pembelian, Produksi, atau Opname.">
                  <Input value={`${formatJumlah(form.stokSekarang)} ${form.satuan}`} disabled />
                </Field>
              ) : (
                <Field label="Stok awal" bantuan="Dicatat sebagai Saldo Awal di Kartu Stok.">
                  <Input inputMode="decimal" value={form.stok_awal} onChange={(e) => ubah({ stok_awal: e.target.value })} />
                </Field>
              )}
              <Field label="Status data">
                <Pilihan value={form.status_data} onChange={(e) => ubah({ status_data: e.target.value as 'contoh' | 'final' })}>
                  <option value="contoh">Contoh (belum angka asli)</option>
                  <option value="final">Final (dari owner)</option>
                </Pilihan>
              </Field>
              {form.id && (
                <Field label="Aktif">
                  <Pilihan value={form.aktif ? '1' : '0'} onChange={(e) => ubah({ aktif: e.target.value === '1' })}>
                    <option value="1">Aktif</option>
                    <option value="0">Nonaktif</option>
                  </Pilihan>
                </Field>
              )}
            </div>
            <Field label="Keterangan (opsional)">
              <AreaTeks value={form.keterangan} maxLength={300} onChange={(e) => ubah({ keterangan: e.target.value })} />
            </Field>
            {form.id && <p className="text-xs text-konfy-arang/60">Mengubah harga hanya memengaruhi HPP pesanan berikutnya. HPP pesanan yang sudah tercatat tidak berubah.</p>}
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
