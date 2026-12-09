import { useMemo, useState } from 'react';
import { api } from '../api';
import { formatRupiah } from '@shared/uang';
import { LABEL_JENIS_BAHAN, type Bahan, type JenisBahan, type Supplier } from '@shared/tipe';
import { AreaTeks, Field, Input, JudulHalaman, Kartu, KartuAngka, Lencana, Modal, Pilihan, Tabel, Tombol, type Kolom } from '../components/Dasar';
import { formatJumlah, formatTarif, hariIni, KotakGalat, KotakInfo, pesanGalat, useMuat } from './umum';

interface ItemNota {
  id: number;
  bahan_id: number;
  kode_bahan: string;
  nama_bahan: string;
  jenis_bahan: JenisBahan;
  satuan: string;
  jumlah: number;
  harga_satuan: number;
  subtotal: number;
}
interface Nota {
  nomor_nota: string;
  tanggal: string;
  supplier_id: number;
  nama_supplier: string;
  foto_nota: string | null;
  catatan: string | null;
  total: number;
  total_alat: number;
  item: ItemNota[];
}
interface ResponNota {
  data: Nota[];
  ringkasan: { jumlahNota: number; totalBelanja: number; totalPersediaan: number; totalAlat: number };
}
interface BarisSupplier extends Supplier {
  jumlah_nota: number;
  total_belanja: number;
  belanja_terakhir: string | null;
}
type PilihanBahan = Bahan & { status_stok: string };

const LABEL_JENIS_SUPPLIER: Record<Supplier['jenis'], string> = { toko_fisik: 'Toko fisik', marketplace: 'Marketplace', lainnya: 'Lainnya' };

interface BarisForm {
  bahan_id: string;
  jumlah: string;
  harga_satuan: string;
}
const barisKosong = (): BarisForm => ({ bahan_id: '', jumlah: '', harga_satuan: '' });
const angkaForm = (v: string) => (v.trim() === '' ? Number.NaN : Number(v.replace(',', '.')));

/** /scm/pembelian : catat belanja per nota (stok bertambah) + kelola supplier (BRIEF-SCM 4.3). */
export function HalamanPembelian() {
  const [tab, setTab] = useState<'nota' | 'supplier'>('nota');
  const [dari, setDari] = useState('');
  const [sampai, setSampai] = useState('');
  const [filterSupplier, setFilterSupplier] = useState('');
  const q = new URLSearchParams();
  if (dari) q.set('dari', dari);
  if (sampai) q.set('sampai', sampai);
  if (filterSupplier) q.set('supplier_id', filterSupplier);
  const nota = useMuat<ResponNota>(`/scm/pembelian${q.toString() ? `?${q}` : ''}`);
  const supplier = useMuat<{ data: BarisSupplier[] }>('/scm/supplier');
  const bahan = useMuat<{ data: PilihanBahan[] }>('/scm/bahan?aktif=1');

  const [buka, setBuka] = useState<string | null>(null);
  const [formNota, setFormNota] = useState<null | { nomor_nota: string; tanggal: string; supplier_id: string; foto_nota: string; catatan: string; item: BarisForm[] }>(null);
  const [formSupplier, setFormSupplier] = useState<null | { id: number | null; nama: string; jenis: Supplier['jenis']; kontak: string; tautan: string; catatan: string; aktif: boolean }>(null);
  const [sibuk, setSibuk] = useState(false);
  const [galatForm, setGalatForm] = useState<string | null>(null);

  const bahanBisaDibeli = (bahan.data?.data ?? []).filter((b) => b.asal === 'beli');
  const total = useMemo(
    () =>
      (formNota?.item ?? []).reduce((t, i) => {
        const j = angkaForm(i.jumlah);
        const h = angkaForm(i.harga_satuan);
        return Number.isFinite(j) && Number.isFinite(h) ? t + Math.round(j * h) : t;
      }, 0),
    [formNota],
  );

  const simpanNota = async () => {
    if (!formNota) return;
    setSibuk(true);
    setGalatForm(null);
    try {
      await api.post('/scm/pembelian', {
        ...formNota,
        item: formNota.item.filter((i) => i.bahan_id).map((i) => ({ bahan_id: Number(i.bahan_id), jumlah: i.jumlah, harga_satuan: i.harga_satuan })),
      });
      setFormNota(null);
      await Promise.all([nota.muat(), bahan.muat(), supplier.muat()]);
    } catch (e) {
      setGalatForm(pesanGalat(e));
    } finally {
      setSibuk(false);
    }
  };
  const simpanSupplier = async () => {
    if (!formSupplier) return;
    setSibuk(true);
    setGalatForm(null);
    try {
      const badan = { ...formSupplier, aktif: formSupplier.aktif ? 1 : 0 };
      if (formSupplier.id) await api.put(`/scm/supplier/${formSupplier.id}`, badan);
      else await api.post('/scm/supplier', badan);
      setFormSupplier(null);
      await supplier.muat();
    } catch (e) {
      setGalatForm(pesanGalat(e));
    } finally {
      setSibuk(false);
    }
  };

  const ubahItem = (n: number, u: Partial<BarisForm>) => setFormNota((f) => (f ? { ...f, item: f.item.map((i, k) => (k === n ? { ...i, ...u } : i)) } : f));

  const kolomNota: Kolom<Nota>[] = [
    { kunci: 'tanggal', judul: 'Tanggal', render: (n) => <span className="whitespace-nowrap text-xs">{n.tanggal}</span> },
    {
      kunci: 'nota',
      judul: 'Nota',
      render: (n) => (
        <button type="button" className="text-left font-semibold text-konfy-teal hover:underline" onClick={() => setBuka(buka === n.nomor_nota ? null : n.nomor_nota)}>
          {n.nomor_nota} {buka === n.nomor_nota ? '▴' : '▾'}
          {buka === n.nomor_nota && (
            <ul className="mt-2 space-y-1 text-xs font-normal text-konfy-arang">
              {n.item.map((i) => (
                <li key={i.id}>
                  {i.nama_bahan} — {formatJumlah(i.jumlah)} {i.satuan} × {formatTarif(i.harga_satuan)} = {formatRupiah(i.subtotal)}
                  {i.jenis_bahan === 'alat' && ' (alat → biaya)'}
                </li>
              ))}
              {n.catatan && <li className="italic">Catatan: {n.catatan}</li>}
            </ul>
          )}
        </button>
      ),
    },
    { kunci: 'supplier', judul: 'Supplier', render: (n) => n.nama_supplier },
    { kunci: 'item', judul: 'Item', rataKanan: true, render: (n) => n.item.length },
    { kunci: 'total', judul: 'Total', rataKanan: true, render: (n) => formatRupiah(n.total) },
    {
      kunci: 'foto',
      judul: 'Foto Nota',
      render: (n) =>
        n.foto_nota && /^https?:\/\//.test(n.foto_nota) ? (
          <a href={n.foto_nota} target="_blank" rel="noreferrer" className="text-konfy-teal hover:underline">
            Lihat
          </a>
        ) : (
          n.foto_nota ?? '–'
        ),
    },
  ];
  const kolomSupplier: Kolom<BarisSupplier>[] = [
    {
      kunci: 'nama',
      judul: 'Supplier',
      render: (s) => (
        <div>
          <div className="font-semibold">
            {s.nama} {s.aktif === 0 && <Lencana warna="merah">Nonaktif</Lencana>}
          </div>
          <div className="text-xs text-konfy-arang/60">{[s.kontak, s.tautan].filter(Boolean).join(' · ') || '–'}</div>
        </div>
      ),
    },
    { kunci: 'jenis', judul: 'Jenis', render: (s) => LABEL_JENIS_SUPPLIER[s.jenis] },
    { kunci: 'nota', judul: 'Nota', rataKanan: true, render: (s) => s.jumlah_nota },
    { kunci: 'total', judul: 'Total Belanja', rataKanan: true, render: (s) => formatRupiah(s.total_belanja) },
    { kunci: 'terakhir', judul: 'Terakhir', render: (s) => <span className="text-xs">{s.belanja_terakhir ?? '–'}</span> },
    {
      kunci: 'aksi',
      judul: '',
      render: (s) => (
        <Tombol
          varian="teks"
          className="min-h-0 px-2 py-1"
          onClick={() => {
            setGalatForm(null);
            setFormSupplier({ id: s.id, nama: s.nama, jenis: s.jenis, kontak: s.kontak ?? '', tautan: s.tautan ?? '', catatan: s.catatan ?? '', aktif: s.aktif === 1 });
          }}
        >
          Ubah
        </Tombol>
      ),
    },
  ];

  const r = nota.data?.ringkasan;
  return (
    <div className="space-y-4">
      <JudulHalaman
        judul="Pembelian & Supplier"
        deskripsi="Catat belanja per nota: stok langsung bertambah dan tercatat di Kartu Stok. Pembelian bahan masuk persediaan & arus kas (baru jadi HPP saat dipakai); pembelian alat langsung dicatat sebagai biaya."
        aksi={
          <Tombol
            onClick={() => {
              setGalatForm(null);
              if (tab === 'nota') setFormNota({ nomor_nota: '', tanggal: hariIni(), supplier_id: '', foto_nota: '', catatan: '', item: [barisKosong()] });
              else setFormSupplier({ id: null, nama: '', jenis: 'marketplace', kontak: '', tautan: '', catatan: '', aktif: true });
            }}
          >
            {tab === 'nota' ? '+ Catat Pembelian' : '+ Tambah Supplier'}
          </Tombol>
        }
      />
      <div className="flex gap-2">
        <Tombol varian={tab === 'nota' ? 'utama' : 'sekunder'} onClick={() => setTab('nota')}>
          Nota Pembelian
        </Tombol>
        <Tombol varian={tab === 'supplier' ? 'utama' : 'sekunder'} onClick={() => setTab('supplier')}>
          Supplier
        </Tombol>
      </div>
      <KotakGalat pesan={nota.galat ?? supplier.galat ?? bahan.galat} />

      {tab === 'nota' ? (
        <>
          {r && (
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <KartuAngka label="Jumlah nota" nilai={String(r.jumlahNota)} />
              <KartuAngka label="Total belanja" nilai={formatRupiah(r.totalBelanja)} catatan="uang keluar di arus kas" />
              <KartuAngka label="Masuk persediaan" nilai={formatRupiah(r.totalPersediaan)} catatan="bahan cair & satuan" />
              <KartuAngka label="Pembelian alat" nilai={formatRupiah(r.totalAlat)} catatan="dicatat sebagai biaya" />
            </div>
          )}
          <Kartu judul="Filter">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Field label="Dari tanggal">
                <Input type="date" value={dari} onChange={(e) => setDari(e.target.value)} />
              </Field>
              <Field label="Sampai">
                <Input type="date" value={sampai} onChange={(e) => setSampai(e.target.value)} />
              </Field>
              <Field label="Supplier">
                <Pilihan value={filterSupplier} onChange={(e) => setFilterSupplier(e.target.value)}>
                  <option value="">Semua supplier</option>
                  {(supplier.data?.data ?? []).map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nama}
                    </option>
                  ))}
                </Pilihan>
              </Field>
            </div>
          </Kartu>
          <Kartu judul="Riwayat Nota">
            {nota.memuat && !nota.data ? <p className="py-8 text-center text-sm text-konfy-arang/60">Memuat…</p> : <Tabel kolom={kolomNota} data={nota.data?.data ?? []} kunciBaris={(n) => n.nomor_nota} kosong="Belum ada pembelian." />}
          </Kartu>
        </>
      ) : (
        <Kartu judul="Daftar Supplier">
          <Tabel kolom={kolomSupplier} data={supplier.data?.data ?? []} kunciBaris={(s) => s.id} kosong="Belum ada supplier." />
        </Kartu>
      )}

      {formNota && (
        <Modal judul="Catat Pembelian" tutup={() => setFormNota(null)}>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Nomor nota">
                <Input value={formNota.nomor_nota} maxLength={40} placeholder="Mis. INV-2026-001" onChange={(e) => setFormNota({ ...formNota, nomor_nota: e.target.value })} />
              </Field>
              <Field label="Tanggal">
                <Input type="date" value={formNota.tanggal} onChange={(e) => setFormNota({ ...formNota, tanggal: e.target.value })} />
              </Field>
            </div>
            <Field label="Supplier" bantuan="Belum ada? Tambahkan dulu di tab Supplier.">
              <Pilihan value={formNota.supplier_id} onChange={(e) => setFormNota({ ...formNota, supplier_id: e.target.value })}>
                <option value="">Pilih supplier</option>
                {(supplier.data?.data ?? [])
                  .filter((s) => s.aktif === 1)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nama} ({LABEL_JENIS_SUPPLIER[s.jenis]})
                    </option>
                  ))}
              </Pilihan>
            </Field>
            <div className="space-y-2">
              <span className="block text-sm font-medium">Item</span>
              {formNota.item.map((i, n) => {
                const b = bahanBisaDibeli.find((x) => String(x.id) === i.bahan_id);
                return (
                  <div key={n} className="rounded-lg border border-konfy-gading p-2">
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-[2fr_1fr_1fr_auto]">
                      <Pilihan value={i.bahan_id} onChange={(e) => ubahItem(n, { bahan_id: e.target.value })}>
                        <option value="">Pilih bahan</option>
                        {bahanBisaDibeli.map((x) => (
                          <option key={x.id} value={x.id}>
                            {x.nama} ({LABEL_JENIS_BAHAN[x.jenis]}, {x.satuan})
                          </option>
                        ))}
                      </Pilihan>
                      <Input inputMode="decimal" placeholder={`Jumlah${b ? ` (${b.satuan})` : ''}`} value={i.jumlah} onChange={(e) => ubahItem(n, { jumlah: e.target.value })} />
                      <Input inputMode="decimal" placeholder={`Harga/${b?.satuan ?? 'satuan'}`} value={i.harga_satuan} onChange={(e) => ubahItem(n, { harga_satuan: e.target.value })} />
                      <Tombol varian="teks" disabled={formNota.item.length === 1} onClick={() => setFormNota({ ...formNota, item: formNota.item.filter((_, k) => k !== n) })}>
                        Hapus
                      </Tombol>
                    </div>
                    {b && (
                      <p className="mt-1 text-xs text-konfy-arang/60">
                        Stok sekarang {formatJumlah(b.stok)} {b.satuan} · tarif {formatTarif(b.harga_per_satuan, b.satuan)}
                        {b.jenis === 'alat' && ' · alat: dicatat sebagai biaya "Pembelian Alat"'}
                      </p>
                    )}
                  </div>
                );
              })}
              <Tombol varian="sekunder" onClick={() => setFormNota({ ...formNota, item: [...formNota.item, barisKosong()] })}>
                + Tambah item
              </Tombol>
            </div>
            <Field label="Foto nota (tautan, opsional)" bantuan="Untuk sekarang simpan tautan foto, mis. dari Google Drive.">
              <Input value={formNota.foto_nota} maxLength={500} onChange={(e) => setFormNota({ ...formNota, foto_nota: e.target.value })} />
            </Field>
            <Field label="Catatan (opsional)">
              <AreaTeks value={formNota.catatan} maxLength={300} onChange={(e) => setFormNota({ ...formNota, catatan: e.target.value })} />
            </Field>
            <KotakInfo>
              Perkiraan total: <strong>{formatRupiah(total)}</strong>. Harga bahan cair & satuan diperbarui otomatis dengan rata-rata tertimbang dari stok lama dan pembelian ini.
            </KotakInfo>
            <KotakGalat pesan={galatForm} />
            <div className="flex justify-end gap-2">
              <Tombol varian="sekunder" onClick={() => setFormNota(null)}>
                Batal
              </Tombol>
              <Tombol disabled={sibuk} onClick={() => void simpanNota()}>
                {sibuk ? 'Menyimpan…' : 'Simpan Pembelian'}
              </Tombol>
            </div>
          </div>
        </Modal>
      )}

      {formSupplier && (
        <Modal judul={formSupplier.id ? 'Ubah Supplier' : 'Tambah Supplier'} tutup={() => setFormSupplier(null)}>
          <div className="space-y-3">
            <Field label="Nama">
              <Input value={formSupplier.nama} maxLength={80} onChange={(e) => setFormSupplier({ ...formSupplier, nama: e.target.value })} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Jenis">
                <Pilihan value={formSupplier.jenis} onChange={(e) => setFormSupplier({ ...formSupplier, jenis: e.target.value as Supplier['jenis'] })}>
                  <option value="marketplace">Marketplace</option>
                  <option value="toko_fisik">Toko fisik</option>
                  <option value="lainnya">Lainnya</option>
                </Pilihan>
              </Field>
              <Field label="Kontak (opsional)">
                <Input value={formSupplier.kontak} maxLength={80} onChange={(e) => setFormSupplier({ ...formSupplier, kontak: e.target.value })} />
              </Field>
            </div>
            <Field label="Tautan toko (opsional)">
              <Input value={formSupplier.tautan} maxLength={300} placeholder="https://" onChange={(e) => setFormSupplier({ ...formSupplier, tautan: e.target.value })} />
            </Field>
            <Field label="Catatan (opsional)">
              <AreaTeks value={formSupplier.catatan} maxLength={300} onChange={(e) => setFormSupplier({ ...formSupplier, catatan: e.target.value })} />
            </Field>
            {formSupplier.id && (
              <Field label="Status">
                <Pilihan value={formSupplier.aktif ? '1' : '0'} onChange={(e) => setFormSupplier({ ...formSupplier, aktif: e.target.value === '1' })}>
                  <option value="1">Aktif</option>
                  <option value="0">Nonaktif</option>
                </Pilihan>
              </Field>
            )}
            <KotakGalat pesan={galatForm} />
            <div className="flex justify-end gap-2">
              <Tombol varian="sekunder" onClick={() => setFormSupplier(null)}>
                Batal
              </Tombol>
              <Tombol disabled={sibuk} onClick={() => void simpanSupplier()}>
                {sibuk ? 'Menyimpan…' : 'Simpan'}
              </Tombol>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
