import { useEffect, useMemo, useState } from 'react';
import { api } from '../api';
import { formatRupiah } from '@shared/uang';
import { LABEL_TINGKAT_KOTOR, TINGKAT_KOTOR, type Layanan, type Pelanggan, type Promo, type TingkatKotor } from '@shared/tipe';
import { AreaTeks, Field, Input, Modal, Pilihan, Tombol } from '../components/Dasar';

interface BarisForm {
  layanan_id: string;
  jumlah: string;
  tingkat_kotor: TingkatKotor;
  add_on: string;
  harga_add_on: string;
}
const barisBaru = (): BarisForm => ({ layanan_id: '', jumlah: '1', tingkat_kotor: 'regular', add_on: '', harga_add_on: '' });

/** Form "Buat Pesanan (simulasi)". Harga dihitung ulang di server dari tabel layanan; angka di sini hanya perkiraan. */
export function BuatPesanan({ tutup, onBerhasil }: { tutup: () => void; onBerhasil: (id: number | null) => void }) {
  const [pelanggan, setPelanggan] = useState<Pelanggan[]>([]);
  const [layanan, setLayanan] = useState<Layanan[]>([]);
  const [promo, setPromo] = useState<Promo[]>([]);
  const [pelangganId, setPelangganId] = useState('');
  const [baris, setBaris] = useState<BarisForm[]>([barisBaru()]);
  const [serah, setSerah] = useState<'pickup' | 'drop_point'>('pickup');
  const [dropPoint, setDropPoint] = useState('');
  const [kodePromo, setKodePromo] = useState('');
  const [kodeVoucher, setKodeVoucher] = useState('');
  const [kodeReferral, setKodeReferral] = useState('');
  const [catatan, setCatatan] = useState('');
  const [galat, setGalat] = useState<string | null>(null);
  const [sibuk, setSibuk] = useState(false);

  useEffect(() => {
    Promise.all([
      api.get<{ data: Pelanggan[] }>('/crm/pelanggan?limit=200'),
      api.get<{ data: Layanan[] }>('/crm/layanan'),
      api.get<{ data: Promo[] }>('/crm/promo'),
    ])
      .then(([p, l, pr]) => {
        setPelanggan(p.data);
        setLayanan(l.data);
        setPromo(pr.data);
      })
      .catch((e) => setGalat(e instanceof Error ? e.message : 'Gagal memuat data form.'));
  }, []);

  const perkiraan = useMemo(
    () =>
      baris.reduce((t, b) => {
        const l = layanan.find((x) => String(x.id) === b.layanan_id);
        const jumlah = Number(b.jumlah);
        return l && Number.isInteger(jumlah) && jumlah > 0 ? t + jumlah * l.harga + (Number(b.harga_add_on) || 0) : t;
      }, 0),
    [baris, layanan],
  );

  const ubah = (i: number, ubahan: Partial<BarisForm>) => setBaris((s) => s.map((b, n) => (n === i ? { ...b, ...ubahan } : b)));
  const opsiPromo = (jenis: Promo['jenis']) => promo.filter((p) => p.jenis === jenis);
  // Voucher khusus member (aturan sama dengan server, buat.ts).
  const bukanMember = pelanggan.find((p) => String(p.id) === pelangganId)?.status_member !== 'member';
  useEffect(() => {
    if (bukanMember) setKodeVoucher('');
  }, [bukanMember]);

  const kirim = async () => {
    setSibuk(true);
    setGalat(null);
    try {
      const r = await api.post<{ id: number | null }>('/crm/pesanan', {
        pelanggan_id: Number(pelangganId),
        item: baris.map((b) => ({
          layanan_id: Number(b.layanan_id),
          jumlah: Number(b.jumlah),
          tingkat_kotor: b.tingkat_kotor,
          add_on: b.add_on.trim() || undefined,
          harga_add_on: b.harga_add_on.trim() ? Number(b.harga_add_on) : undefined,
        })),
        serah_terima: serah,
        drop_point: serah === 'drop_point' ? dropPoint.trim() || undefined : undefined,
        kode_promo: kodePromo || undefined,
        kode_voucher: kodeVoucher || undefined,
        kode_referral: kodeReferral || undefined,
        catatan: catatan.trim() || undefined,
      });
      onBerhasil(r.id);
    } catch (e) {
      setGalat(e instanceof Error ? e.message : 'Gagal membuat pesanan.');
    } finally {
      setSibuk(false);
    }
  };

  return (
    <Modal judul="Buat Pesanan (simulasi)" tutup={tutup}>
      <div className="space-y-3">
        <Field label="Pelanggan">
          <Pilihan value={pelangganId} onChange={(e) => setPelangganId(e.target.value)}>
            <option value="">Pilih pelanggan…</option>
            {pelanggan.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nama}
              </option>
            ))}
          </Pilihan>
        </Field>

        {baris.map((b, i) => (
          <div key={i} className="space-y-2 rounded-lg border border-konfy-gading p-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase text-konfy-kayu">Item {i + 1}</span>
              {baris.length > 1 && (
                <button type="button" className="text-xs text-red-600 hover:underline" onClick={() => setBaris((s) => s.filter((_, n) => n !== i))}>
                  Hapus
                </button>
              )}
            </div>
            <Pilihan value={b.layanan_id} onChange={(e) => ubah(i, { layanan_id: e.target.value })} aria-label="Layanan">
              <option value="">Pilih layanan…</option>
              {layanan.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.nama} · {formatRupiah(l.harga)}
                </option>
              ))}
            </Pilihan>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Jumlah">
                <Input type="number" min={1} max={20} value={b.jumlah} onChange={(e) => ubah(i, { jumlah: e.target.value })} />
              </Field>
              <Field label="Tingkat kotor">
                <Pilihan value={b.tingkat_kotor} onChange={(e) => ubah(i, { tingkat_kotor: e.target.value as TingkatKotor })}>
                  {TINGKAT_KOTOR.map((t) => (
                    <option key={t} value={t}>
                      {LABEL_TINGKAT_KOTOR[t]}
                    </option>
                  ))}
                </Pilihan>
              </Field>
              <Field label="Add-on (opsional)">
                <Input value={b.add_on} maxLength={80} onChange={(e) => ubah(i, { add_on: e.target.value })} />
              </Field>
              <Field label="Harga add-on (Rp)">
                <Input type="number" min={0} value={b.harga_add_on} onChange={(e) => ubah(i, { harga_add_on: e.target.value })} />
              </Field>
            </div>
          </div>
        ))}
        {baris.length < 10 && (
          <Tombol varian="teks" onClick={() => setBaris((s) => [...s, barisBaru()])}>
            + Tambah item
          </Tombol>
        )}

        <div className="grid grid-cols-2 gap-2">
          <Field label="Serah terima">
            <Pilihan value={serah} onChange={(e) => setSerah(e.target.value as 'pickup' | 'drop_point')}>
              <option value="pickup">Pickup</option>
              <option value="drop_point">Drop point</option>
            </Pilihan>
          </Field>
          {serah === 'drop_point' && (
            <Field label="Nama drop point">
              <Input value={dropPoint} maxLength={80} onChange={(e) => setDropPoint(e.target.value)} />
            </Field>
          )}
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {(
            [
              ['Promo', 'promo', kodePromo, setKodePromo],
              ['Voucher', 'voucher', kodeVoucher, setKodeVoucher],
              ['Referral', 'referral', kodeReferral, setKodeReferral],
            ] as const
          ).map(([label, jenis, nilai, setNilai]) => (
            <Field key={jenis} label={label} bantuan={jenis === 'voucher' && bukanMember ? 'Khusus pelanggan member.' : undefined}>
              <Pilihan value={nilai} disabled={jenis === 'voucher' && bukanMember} onChange={(e) => setNilai(e.target.value)}>
                <option value="">Tanpa {label.toLowerCase()}</option>
                {opsiPromo(jenis).map((p) => (
                  <option key={p.id} value={p.kode}>
                    {p.kode}
                  </option>
                ))}
              </Pilihan>
            </Field>
          ))}
        </div>

        <Field label="Catatan (opsional)">
          <AreaTeks value={catatan} maxLength={300} onChange={(e) => setCatatan(e.target.value)} />
        </Field>

        <p className="text-xs text-konfy-arang/70">
          Perkiraan subtotal {formatRupiah(perkiraan)}. Diskon, biaya layanan Rp1.000, dan total dihitung final oleh server. Pesanan dibuat berstatus Pesanan Masuk dengan pembayaran
          Menunggu.
        </p>
        {galat && <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{galat}</div>}

        <div className="flex justify-end gap-2">
          <Tombol varian="sekunder" onClick={tutup}>
            Batal
          </Tombol>
          <Tombol disabled={sibuk || !pelangganId || baris.some((b) => !b.layanan_id)} onClick={() => void kirim()}>
            Buat pesanan
          </Tombol>
        </div>
      </div>
    </Modal>
  );
}
