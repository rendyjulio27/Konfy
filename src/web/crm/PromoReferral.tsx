import { useEffect, useState } from 'react';
import { api } from '../api';
import { formatRupiah } from '@shared/uang';
import type { Promo } from '@shared/tipe';
import { Input, JudulHalaman, Kartu, KartuAngka, Lencana, Pilihan, Tabel, Tombol, type Kolom } from '../components/Dasar';

type StatusBerlaku = 'berlaku' | 'belum_mulai' | 'kedaluwarsa' | 'nonaktif';
interface BarisLaporanPromo extends Promo {
  status_berlaku: StatusBerlaku;
  jumlah_pemakaian: number;
  total_diskon: number;
  total_subtotal: number;
  total_bayar: number;
  pemakaian_terakhir: string | null;
}
interface ResponLaporanPromo {
  ringkasan: {
    pesananLunas: number;
    pesananDenganDiskon: number;
    subtotal: number;
    diskonPromo: number;
    diskonVoucher: number;
    diskonReferral: number;
    totalDiskon: number;
  };
  promo: BarisLaporanPromo[];
}

const LABEL_JENIS: Record<Promo['jenis'], string> = { promo: 'Kode promo', voucher: 'Voucher member', referral: 'Referral staf' };
const LABEL_STATUS: Record<StatusBerlaku, string> = { berlaku: 'Berlaku', belum_mulai: 'Belum mulai', kedaluwarsa: 'Kedaluwarsa', nonaktif: 'Nonaktif' };
const WARNA_STATUS: Record<StatusBerlaku, 'hijau' | 'biru' | 'abu' | 'merah'> = { berlaku: 'hijau', belum_mulai: 'biru', kedaluwarsa: 'abu', nonaktif: 'merah' };

const persenDari = (bagian: number, total: number) => (total > 0 ? `${((bagian / total) * 100).toFixed(1).replace('.', ',')}%` : '0%');

function nilaiDiskon(p: Promo): string {
  if (p.tipe_diskon === 'persen') return `${p.nilai}%${p.maks_diskon ? ` (maks. ${formatRupiah(p.maks_diskon)})` : ''}`;
  return formatRupiah(p.nilai);
}

/** /crm/promo : pemakaian kode promo, voucher member, dan referral staf, serta dampaknya ke pendapatan (diskon). */
export function HalamanPromoReferral() {
  const [dari, setDari] = useState('');
  const [sampai, setSampai] = useState('');
  const [jenis, setJenis] = useState<'semua' | Promo['jenis']>('semua');
  const [data, setData] = useState<ResponLaporanPromo | null>(null);
  const [memuat, setMemuat] = useState(true);
  const [galat, setGalat] = useState<string | null>(null);

  const muat = async () => {
    setMemuat(true);
    setGalat(null);
    const q = new URLSearchParams();
    if (dari) q.set('dari', dari);
    if (sampai) q.set('sampai', sampai);
    try {
      setData(await api.get<ResponLaporanPromo>(`/crm/promo-laporan${q.toString() ? `?${q}` : ''}`));
    } catch (e) {
      setGalat(e instanceof Error ? e.message : 'Gagal memuat laporan promo.');
    } finally {
      setMemuat(false);
    }
  };
  useEffect(() => {
    void muat();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const r = data?.ringkasan;
  const tampil = (data?.promo ?? []).filter((p) => jenis === 'semua' || p.jenis === jenis);

  const kolom: Kolom<BarisLaporanPromo>[] = [
    {
      kunci: 'kode',
      judul: 'Kode',
      render: (b) => (
        <div>
          <div className="whitespace-nowrap font-semibold">{b.kode}</div>
          <div className="text-xs text-konfy-arang/60">{b.nama}</div>
        </div>
      ),
    },
    { kunci: 'jenis', judul: 'Jenis', render: (b) => <span className="whitespace-nowrap">{LABEL_JENIS[b.jenis]}</span> },
    { kunci: 'nilai', judul: 'Nilai', render: (b) => <span className="whitespace-nowrap">{nilaiDiskon(b)}</span> },
    { kunci: 'staf', judul: 'Staf', render: (b) => b.staff_pemilik ?? '–' },
    {
      kunci: 'berlaku',
      judul: 'Status',
      render: (b) => (
        <div>
          <Lencana warna={WARNA_STATUS[b.status_berlaku]}>{LABEL_STATUS[b.status_berlaku]}</Lencana>
          <div className="mt-1 whitespace-nowrap text-xs text-konfy-arang/60">
            {b.berlaku_dari ?? '…'} s.d. {b.berlaku_sampai ?? '…'}
          </div>
        </div>
      ),
    },
    { kunci: 'pakai', judul: 'Dipakai', rataKanan: true, render: (b) => `${b.jumlah_pemakaian}×` },
    { kunci: 'diskon', judul: 'Total Diskon', rataKanan: true, render: (b) => formatRupiah(b.total_diskon) },
    { kunci: 'bayar', judul: 'Total Bayar Pesanan', rataKanan: true, render: (b) => formatRupiah(b.total_bayar) },
    {
      kunci: 'terakhir',
      judul: 'Terakhir Dipakai',
      render: (b) => <span className="whitespace-nowrap text-xs">{b.pemakaian_terakhir ? b.pemakaian_terakhir.slice(0, 10) : '–'}</span>,
    },
  ];

  return (
    <div className="space-y-4">
      <JudulHalaman
        judul="Promo, Voucher & Referral"
        deskripsi="Pemakaian kode promo, voucher member, dan kode referral staf. Diskon ini mengurangi pendapatan bersih yang dicatat ERP. Kode dikelola di website Konfy; halaman ini hanya membaca."
      />

      {galat && <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{galat}</div>}

      {r && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <KartuAngka label="Total diskon diberikan" nilai={formatRupiah(r.totalDiskon)} catatan={`${persenDari(r.totalDiskon, r.subtotal)} dari subtotal`} />
          <KartuAngka label="Pesanan memakai diskon" nilai={`${r.pesananDenganDiskon} / ${r.pesananLunas}`} catatan="dari pesanan lunas" />
          <KartuAngka label="Diskon promo" nilai={formatRupiah(r.diskonPromo)} />
          <KartuAngka label="Voucher + referral" nilai={formatRupiah(r.diskonVoucher + r.diskonReferral)} catatan={`Voucher ${formatRupiah(r.diskonVoucher)} · Referral ${formatRupiah(r.diskonReferral)}`} />
        </div>
      )}

      <Kartu judul="Filter">
        <form
          className="grid grid-cols-1 gap-3 sm:grid-cols-4"
          onSubmit={(e) => {
            e.preventDefault();
            void muat();
          }}
        >
          <div>
            <span className="mb-1 block text-sm font-medium">Dari tanggal bayar</span>
            <Input type="date" value={dari} onChange={(e) => setDari(e.target.value)} />
          </div>
          <div>
            <span className="mb-1 block text-sm font-medium">Sampai</span>
            <Input type="date" value={sampai} onChange={(e) => setSampai(e.target.value)} />
          </div>
          <div>
            <span className="mb-1 block text-sm font-medium">Jenis</span>
            <Pilihan value={jenis} onChange={(e) => setJenis(e.target.value as typeof jenis)}>
              <option value="semua">Semua jenis</option>
              <option value="promo">Kode promo</option>
              <option value="voucher">Voucher member</option>
              <option value="referral">Referral staf</option>
            </Pilihan>
          </div>
          <div className="flex items-end">
            <Tombol type="submit" className="w-full">
              Terapkan
            </Tombol>
          </div>
        </form>
      </Kartu>

      <Kartu judul="Pemakaian per Kode" aksi={data && <span className="text-xs text-konfy-arang/70">{tampil.length} kode</span>}>
        {memuat ? (
          <p className="py-8 text-center text-sm text-konfy-arang/60">Memuat laporan…</p>
        ) : (
          <Tabel kolom={kolom} data={tampil} kunciBaris={(b) => b.id} kosong="Belum ada kode promo." />
        )}
        <p className="mt-3 text-xs text-konfy-arang/60">
          Dihitung dari pesanan biasa yang sudah lunas dan tidak dibatalkan. Klaim cuci ulang (garansi) tidak dihitung.
        </p>
      </Kartu>
    </div>
  );
}
