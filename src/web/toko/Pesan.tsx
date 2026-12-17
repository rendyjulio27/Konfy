import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { formatRupiah } from '@shared/uang';
import { LABEL_TINGKAT_KOTOR, TINGKAT_KOTOR, type TingkatKotor } from '@shared/tipe';
import { api, GalatApi } from '../api';
import { ADD_ON, INFO_LAYANAN, ambilLayanan, estimasi, namaLayanan, simpanPesananSaya, type LayananToko } from './data';

interface Pilihan {
  jumlah: number;
  tingkat: TingkatKotor;
}
interface Rincian {
  item: { layanan_id: number; jumlah: number; tingkat_kotor: TingkatKotor; add_on: string | null; harga_add_on: number; subtotal: number }[];
  subtotal: number;
  diskon_promo: number;
  diskon_referral: number;
  biaya_layanan: number;
  total_bayar: number;
}

const kelasInput = 'w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-konfy-teal focus:ring-2 focus:ring-konfy-teal/20';

/** Form pesan 2 langkah seperti website Konfy: Treatment & Delivery -> Informasi Customer -> Buat Pesanan. */
export function Pesan() {
  const [cari] = useSearchParams();
  const navigasi = useNavigate();
  const [layanan, setLayanan] = useState<LayananToko[]>([]);
  const [pilih, setPilih] = useState<Record<number, Pilihan>>({});
  const [addOn, setAddOn] = useState<string[]>([]);
  const [kode, setKode] = useState({ promo: '', staff: '' });
  const [kodeDipakai, setKodeDipakai] = useState({ promo: '', staff: '' });
  const [galatKode, setGalatKode] = useState({ promo: '', staff: '' });
  const [rincian, setRincian] = useState<Rincian | null>(null);
  const [langkah, setLangkah] = useState<1 | 2>(1);
  const [form, setForm] = useState({ nama: '', no_hp: '', alamat: '', detail_alamat: '' });
  const [konfirmasi, setKonfirmasi] = useState(false);
  const [mengirim, setMengirim] = useState(false);
  const [galat, setGalat] = useState('');

  useEffect(() => {
    ambilLayanan()
      .then((d) => {
        setLayanan(d);
        const awal = Number(cari.get('service'));
        if (d.some((l) => l.id === awal)) setPilih({ [awal]: { jumlah: 1, tingkat: 'mild' } });
      })
      .catch(() => setGalat('Daftar layanan gagal dimuat. Muat ulang halaman.'));
  }, [cari]);

  const item = useMemo(() => Object.entries(pilih).map(([id, p]) => ({ layanan_id: Number(id), jumlah: p.jumlah, tingkat_kotor: p.tingkat })), [pilih]);
  const badan = (kp = kodeDipakai) => ({ item, add_on: addOn, kode_promo: kp.promo || undefined, kode_referral: kp.staff || undefined });

  // Tagihan selalu dihitung server (harga, add-on, dan diskon dari database).
  useEffect(() => {
    if (item.length === 0) return setRincian(null);
    let batal = false;
    api.post<Rincian>('/toko/hitung', badan()).then((r) => !batal && setRincian(r)).catch(() => !batal && setRincian(null));
    return () => {
      batal = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item, addOn, kodeDipakai]);

  const byId = new Map(layanan.map((l) => [l.id, l]));
  const kodeTerpilih = new Set(item.map((i) => byId.get(i.layanan_id)?.kode));
  const estMaks = Math.max(0, ...item.map((i) => byId.get(i.layanan_id)?.durasi_jam ?? 0));
  const prioritas = addOn.includes('prioritas');

  function alihkan(id: number) {
    setPilih((p) => {
      const baru = { ...p };
      if (baru[id]) delete baru[id];
      else baru[id] = { jumlah: 1, tingkat: 'mild' };
      return baru;
    });
  }
  const ubah = (id: number, v: Partial<Pilihan>) => setPilih((p) => ({ ...p, [id]: { ...p[id], ...v } }));

  async function terapkanKode(jenis: 'promo' | 'staff') {
    const nilai = kode[jenis].trim().toUpperCase();
    const coba = { ...kodeDipakai, [jenis]: nilai };
    setGalatKode((g) => ({ ...g, [jenis]: '' }));
    if (nilai && item.length > 0) {
      try {
        await api.post('/toko/hitung', badan(coba));
      } catch (e) {
        setGalatKode((g) => ({ ...g, [jenis]: e instanceof GalatApi ? e.message : 'Kode gagal diperiksa.' }));
        return;
      }
    } else if (nilai) {
      setGalatKode((g) => ({ ...g, [jenis]: 'Pilih layanan terlebih dahulu.' }));
      return;
    }
    setKodeDipakai(coba);
  }

  async function kirim() {
    setMengirim(true);
    setGalat('');
    try {
      const r = await api.post<{ kode_pesanan: string; no_hp: string }>('/toko/pesanan', { ...badan(), ...form });
      simpanPesananSaya({ kode: r.kode_pesanan, hp: r.no_hp, tanggal: new Date().toISOString() });
      navigasi(`/pesanan/${r.kode_pesanan}`);
    } catch (e) {
      setGalat(e instanceof GalatApi ? e.message : 'Pesanan gagal dibuat. Coba lagi.');
      setKonfirmasi(false);
    } finally {
      setMengirim(false);
    }
  }

  function lanjut(e: FormEvent) {
    e.preventDefault();
    setKonfirmasi(true);
  }

  return (
    <div className="mx-auto grid max-w-6xl gap-6 px-4 py-8 sm:px-8 lg:grid-cols-[1fr_400px]">
      <form id="form-pesan" onSubmit={lanjut} className="min-w-0">
        {langkah === 1 ? (
          <>
            <h1 className="text-lg font-semibold">Treatment &amp; Delivery</h1>
            <p className="text-slate-600">Tentukan perawatan sepatu Anda dan bagaimana kami menjemput/menerimanya.</p>

            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <label className="relative flex gap-3 rounded-xl border-2 border-blue-500 p-4">
                <input type="radio" checked readOnly className="mt-1 accent-blue-600" />
                <span>
                  <span className="block font-medium">Pick-up Antar Jemput</span>
                  <span className="text-sm text-slate-600">Kurir menjemput langsung ke alamat Anda sesuai waktu yang dijadwalkan.</span>
                </span>
                <span className="absolute -top-2.5 right-3 rounded bg-blue-500 px-2 text-[10px] font-bold text-white">KURIR</span>
              </label>
              <div className="relative flex gap-3 rounded-xl border border-slate-200 p-4 opacity-70" aria-disabled="true">
                <input type="radio" disabled className="mt-1" aria-label="Drop ke Drop Point Terdekat (segera hadir)" />
                <span>
                  <span className="block font-medium">Drop ke Drop Point Terdekat</span>
                  <span className="text-sm text-slate-600">Bawa sendiri ke titik pengumpulan terdekat. (Bebas biaya ongkir)</span>
                </span>
                <span className="absolute -top-2.5 right-3 rounded bg-red-500 px-2 text-[10px] font-bold text-white">COMING SOON!</span>
              </div>
            </div>

            <div className="mt-6 space-y-3">
              {layanan.map((l) => {
                const p = pilih[l.id];
                const info = INFO_LAYANAN[l.kode];
                const est = estimasi(l.durasi_jam);
                return (
                  <div key={l.id} className={`relative rounded-xl border p-4 ${p ? 'border-2 border-blue-500' : 'border-slate-200'}`}>
                    {info?.rekomendasi && <span className="absolute -top-2.5 right-3 rounded bg-blue-600 px-2 text-[10px] font-bold text-white">REKOMENDASI</span>}
                    <label className="flex cursor-pointer gap-3">
                      <input type="checkbox" checked={!!p} onChange={() => alihkan(l.id)} className="mt-1 h-4 w-4 accent-blue-600" />
                      <span className="flex-1">
                        <span className="block font-medium">{namaLayanan(l)}</span>
                        <span className="block text-sm text-slate-600">{info?.deskripsi}</span>
                        {est && <span className="mt-1 block text-xs text-slate-600">🕒 Estimasi pengerjaan: {est}</span>}
                      </span>
                      <span className="font-semibold">{formatRupiah(l.harga)}</span>
                    </label>
                    {p && (
                      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
                        <div>
                          <p className="text-sm font-medium">Tingkat Kekotoran {l.kategori_barang === 'Tas' ? 'Tas' : 'Sepatu'}</p>
                          <div className="mt-1 inline-flex rounded-lg bg-slate-100 p-1" role="radiogroup" aria-label="Tingkat kekotoran">
                            {TINGKAT_KOTOR.map((t) => (
                              <button
                                key={t}
                                type="button"
                                role="radio"
                                aria-checked={p.tingkat === t}
                                onClick={() => ubah(l.id, { tingkat: t })}
                                className={`rounded-md px-3 py-1 text-xs font-semibold ${p.tingkat === t ? 'bg-blue-600 text-white' : 'text-slate-600'}`}
                              >
                                {LABEL_TINGKAT_KOTOR[t]}
                                <span className="block text-[10px] font-normal">Free</span>
                              </button>
                            ))}
                          </div>
                        </div>
                        <div className="flex items-center gap-3" aria-label="Jumlah">
                          <button type="button" onClick={() => ubah(l.id, { jumlah: Math.max(1, p.jumlah - 1) })} className="h-8 w-8 rounded-full bg-slate-900 text-white" aria-label="Kurangi">−</button>
                          <span className="w-6 text-center font-semibold">{p.jumlah}</span>
                          <button type="button" onClick={() => ubah(l.id, { jumlah: Math.min(20, p.jumlah + 1) })} className="h-8 w-8 rounded-full bg-slate-900 text-white" aria-label="Tambah">+</button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        ) : (
          <>
            <h1 className="text-lg font-semibold">Informasi Customer</h1>
            <p className="text-slate-600">Lengkapi detail pengiriman agar kurir kami dapat menjangkau Anda dengan tepat.</p>
            <div className="mt-5 space-y-4">
              <label className="block">
                <span className="text-sm font-medium">Nama Lengkap <span className="text-red-500">*</span></span>
                <input required minLength={2} maxLength={80} value={form.nama} onChange={(e) => setForm({ ...form, nama: e.target.value })} className={`mt-1 ${kelasInput}`} autoComplete="name" />
              </label>
              <label className="block">
                <span className="text-sm font-medium">Nomor Telepon <span className="text-red-500">*</span></span>
                <span className="mt-1 flex">
                  <span className="rounded-l-lg border border-r-0 border-slate-300 bg-slate-50 px-3 py-2.5 text-sm">+62</span>
                  <input required inputMode="tel" pattern="[0-9 \-]{8,16}" title="Contoh: 81234567890" value={form.no_hp} onChange={(e) => setForm({ ...form, no_hp: e.target.value })} className={`${kelasInput} rounded-l-none`} placeholder="81234567890" autoComplete="tel-national" />
                </span>
                <span className="mt-1 block text-xs text-slate-500">Nomor ini dipakai untuk melacak pesanan Anda.</span>
              </label>
              <label className="block">
                <span className="text-sm font-medium">Alamat Penjemputan <span className="text-red-500">*</span></span>
                <textarea required minLength={2} maxLength={200} rows={2} value={form.alamat} onChange={(e) => setForm({ ...form, alamat: e.target.value })} className={`mt-1 ${kelasInput}`} autoComplete="street-address" />
                <span className="mt-1 block text-xs text-slate-500">Mohon cantumkan detail lokasi agar kurir kami dapat menjangkau lokasi penjemputan dengan tepat.</span>
              </label>
              <label className="block">
                <span className="text-sm font-medium">Detail Alamat <span className="text-red-500">*</span></span>
                <input required minLength={2} maxLength={200} value={form.detail_alamat} onChange={(e) => setForm({ ...form, detail_alamat: e.target.value })} className={`mt-1 ${kelasInput}`} />
                <span className="mt-1 block text-xs text-slate-500">Tambahkan nomor rumah, patokan, atau ciri khas lain agar kurir mudah menemukan lokasi Anda.</span>
              </label>
            </div>
          </>
        )}

        {galat && <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700" role="alert">{galat}</p>}

        <div className="sticky bottom-0 mt-6 grid grid-cols-3 items-center gap-3 border-t border-slate-200 bg-white py-3">
          {langkah === 1 ? (
            <Link to="/" className="rounded-lg border border-slate-300 px-3 py-2.5 text-center text-sm font-medium">‹ Halaman utama</Link>
          ) : (
            <button type="button" onClick={() => setLangkah(1)} className="rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-medium">‹ Kembali</button>
          )}
          <span className="text-center text-xs text-slate-500">{langkah} / 2</span>
          {langkah === 1 ? (
            <button type="button" disabled={item.length === 0} onClick={() => setLangkah(2)} className="rounded-lg bg-slate-900 px-3 py-2.5 text-sm font-semibold text-white disabled:opacity-40">
              Selanjutnya
            </button>
          ) : (
            <button type="submit" disabled={!rincian} className="rounded-lg bg-slate-900 px-3 py-2.5 text-sm font-semibold text-white disabled:opacity-40">
              Buat Pesanan
            </button>
          )}
        </div>
      </form>

      {/* Order Summary */}
      <aside className="h-fit rounded-2xl border border-slate-200 bg-slate-50 p-4 lg:sticky lg:top-24">
        <h2 className="text-lg font-semibold">Order Summary</h2>
        <p className="text-sm text-slate-600">
          {item.length} Layanan terpilih{estMaks ? ` • Est. ${estimasi(prioritas ? 24 : estMaks)}` : ''}
        </p>
        <div className="mt-3 rounded-xl border border-slate-200 bg-white p-4">
          {rincian ? (
            <ul className="space-y-3">
              {rincian.item.map((i) => {
                const l = byId.get(i.layanan_id);
                return (
                  <li key={i.layanan_id} className="flex justify-between gap-3 text-sm">
                    <span>
                      <b>{i.jumlah}x {l ? namaLayanan(l) : ''}</b>
                      <span className="block text-xs text-slate-500">{l?.kategori_barang} • {LABEL_TINGKAT_KOTOR[i.tingkat_kotor]}{i.add_on ? ` • ${i.add_on}` : ''}</span>
                    </span>
                    <span className="font-medium">{formatRupiah(i.subtotal)}</span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="py-6 text-center text-sm text-slate-500">Belum Ada Layanan</p>
          )}

          <h3 className="mt-5 border-t border-slate-100 pt-4 font-medium">Add-on</h3>
          {ADD_ON.map((a) => {
            const berlaku = a.untuk === null || kodeTerpilih.has(a.untuk);
            return (
              <label key={a.kunci} className={`mt-3 flex gap-3 text-sm ${berlaku ? '' : 'opacity-50'}`}>
                <input
                  type="checkbox"
                  disabled={!berlaku}
                  checked={addOn.includes(a.kunci) && berlaku}
                  onChange={(e) => setAddOn((x) => (e.target.checked ? [...x, a.kunci] : x.filter((k) => k !== a.kunci)))}
                  className="mt-0.5 h-4 w-4 accent-konfy-teal"
                />
                <span className="flex-1">
                  <span className="block font-medium">{a.nama}</span>
                  <span className="block text-xs text-slate-500">{a.keterangan}</span>
                  <span className="block text-xs text-blue-600">Dihitung per pasang layanan yang dipilih (1 × Qty)</span>
                </span>
                <span className="text-right text-xs">
                  <s className="text-slate-400">{formatRupiah(a.hargaCoret)}</s>
                  <b className="block text-sm text-konfy-teal">{formatRupiah(a.harga)}</b>/ pasang
                </span>
              </label>
            );
          })}
        </div>

        <div className="mt-4 space-y-4 text-sm">
          <div>
            <p className="font-medium">Voucher</p>
            <p className="mt-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-slate-400">Khusus member</p>
            <p className="mt-1 text-xs text-slate-500">Daftar member untuk klaim voucher diskon pertamamu!</p>
          </div>
          {(['promo', 'staff'] as const).map((j) => (
            <div key={j}>
              <p className="font-medium">{j === 'promo' ? 'Kode Promo' : 'Kode Staff'}</p>
              <p className="text-xs text-slate-500">{j === 'promo' ? 'Masukkan kode promo untuk mendapatkan diskon khusus.' : 'Masukkan kode dari staff Konfyshoecare untuk mendapatkan diskon spesial.'}</p>
              <div className="mt-1 flex gap-2">
                <input
                  value={kode[j]}
                  onChange={(e) => setKode({ ...kode, [j]: e.target.value })}
                  placeholder="MASUKKAN KODE..."
                  aria-label={j === 'promo' ? 'Kode promo' : 'Kode staff'}
                  className={`${kelasInput} uppercase`}
                />
                <button type="button" onClick={() => terapkanKode(j)} className="rounded-lg border border-slate-300 bg-white px-4 font-medium">Apply</button>
              </div>
              {galatKode[j] && <p className="mt-1 text-xs text-red-600">{galatKode[j]}</p>}
              {!galatKode[j] && kodeDipakai[j] && <p className="mt-1 text-xs text-konfy-teal">Kode {kodeDipakai[j]} terpasang.</p>}
            </div>
          ))}
        </div>

        <dl className="mt-5 space-y-1.5 border-t border-slate-200 pt-4 text-sm">
          <div className="flex justify-between"><dt>Subtotal (Layanan)</dt><dd>{formatRupiah(rincian?.subtotal ?? 0)}</dd></div>
          {!!rincian?.diskon_promo && <div className="flex justify-between text-konfy-teal"><dt>Diskon Promo</dt><dd>-{formatRupiah(rincian.diskon_promo)}</dd></div>}
          {!!rincian?.diskon_referral && <div className="flex justify-between text-konfy-teal"><dt>Diskon Kode Staff</dt><dd>-{formatRupiah(rincian.diskon_referral)}</dd></div>}
          <div className="flex justify-between"><dt>Ongkir Pickup</dt><dd className="font-semibold">FREE</dd></div>
          {rincian && <div className="flex justify-between"><dt>Biaya Layanan</dt><dd>{formatRupiah(rincian.biaya_layanan)}</dd></div>}
          <div className="flex items-end justify-between pt-2">
            <dt>
              <b className="text-lg">Total</b>
              <span className="block text-xs text-slate-500">Sudah termasuk ongkir dan promo.</span>
            </dt>
            <dd className="text-2xl font-bold">{formatRupiah(rincian?.total_bayar ?? 0)}</dd>
          </div>
        </dl>
      </aside>

      {konfirmasi && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-labelledby="judul-konfirmasi">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
            <h2 id="judul-konfirmasi" className="text-lg font-semibold">Konfirmasi Pesanan</h2>
            <p className="mt-2 text-sm text-slate-600">
              Pastikan data sudah benar. Total tagihan <b>{formatRupiah(rincian?.total_bayar ?? 0)}</b> dibayar setelah pesanan dibuat.
            </p>
            <div className="mt-6 flex justify-end gap-2">
              <button type="button" onClick={() => setKonfirmasi(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">Cek Kembali</button>
              <button type="button" onClick={kirim} disabled={mengirim} className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
                {mengirim ? 'Memproses…' : 'Ya, Buat Pesanan'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
