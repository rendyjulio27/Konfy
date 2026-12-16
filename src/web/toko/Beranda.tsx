import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { formatRupiah } from '@shared/uang';
import { JudulSection } from './Layout';
import { FAQ, INFO_LAYANAN, ambilLayanan, estimasi, namaLayanan, type LayananToko } from './data';

const ANGKA = [
  ['SUPPORT', 'ALL PAYMENT'],
  ['90+', 'HAPPY CLIENTS'],
  ['245+', 'SHOES CLEANED'],
  ['5.0/5.0', 'AVG RATING'],
  ['98%', 'RETENTION RATE'],
  ['48h', 'AVG. DURATION'],
];

const KEUNGGULAN = [
  { judul: '100% Pesan Lewat Website!', isi: 'Ga perlu ribet lagi chat manual ke WhatsApp untuk order, tinggal klik-klik-klik, selesai!', poin: ['Checkout instan dalam hitungan detik', 'Sangat ramah & mudah digunakan'] },
  { judul: 'Real-Time Live Tracking!', isi: 'Pantau setiap tahap pembersihan sepatumu langsung dari website tanpa rasa cemas dan tanpa perlu tanya manual ke admin.', poin: ['Update progres pengerjaan transparan & akurat', 'Estimasi waktu siap jemput/kirim yang jelas'] },
  { judul: 'Formula Aman & Khusus Material!', isi: 'Menggunakan larutan pembersih khusus yang mengangkat noda tuntas tanpa merusak tekstur, lem, maupun warna sepatu.', poin: ['Treatment khusus tiap bahan (Canvas, Suede, Leather, Mesh, dll)', 'Anti-luntur & anti-kaku'] },
  { judul: '100 Persen Garansi Kepuasan!', isi: 'Kualitas dan kerapian adalah standar utama kami. Jika hasil cuci belum bersih maksimal, kami siap cuci ulang gratis satu kali.', poin: ['Quality control ketat di setiap pasang sepatu', 'Garansi cuci ulang gratis tanpa ribet'] },
  { judul: 'Kantong Ramah Lingkungan & Higienis!', isi: 'Sepatu terlindungi rapi di dalam kantong kain khusus yang dapat dipakai berulang kali demi mengurangi sampah plastik.', poin: ['Gratis kantong kain pakai ulang + penyerap lembap', 'Semprotan parfum antibacterial (wangi segar & basmi kuman penyebab bau)'] },
  { judul: 'Pembayaran Digital & Otomatis!', isi: 'Selesaikan transaksi dengan cepat dan aman tanpa perlu kirim bukti transfer manual lewat chat.', poin: ['Mendukung QRIS, GoPay, OVO, DANA, & Virtual Account', 'Konfirmasi instan dan riwayat order tercatat rapi'] },
];

const GALERI = [
  { src: '/toko/sepatu-suede.webp', judul: 'Premium Suede Treatment' },
  { src: '/toko/sepatu-runner.webp', judul: 'Deep Cleaning' },
  { src: '/toko/sepatu-biru.webp', judul: 'Deep Cleaning' },
  { src: '/toko/sepatu-putih.webp', judul: 'Fast Clean' },
];

function IkonCentang() {
  return (
    <svg viewBox="0 0 24 24" className="mt-0.5 h-4 w-4 shrink-0 text-konfy-teal" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

export function Beranda() {
  const [layanan, setLayanan] = useState<LayananToko[]>([]);
  useEffect(() => {
    ambilLayanan().then(setLayanan).catch(() => setLayanan([]));
  }, []);

  return (
    <>
      {/* Hero */}
      <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-12 sm:px-8 lg:grid-cols-2 lg:py-20">
        <div>
          <h1 className="font-judul text-5xl font-semibold leading-[1.05] sm:text-6xl">
            <span className="text-konfy-teal">Walk in Confidence:</span>
            <br />
            Tampil Ideal
            <br />
            <span className="text-konfy-teal">Setiap Saat.</span>
          </h1>
          <p className="mt-6 max-w-lg text-lg leading-relaxed text-slate-600">
            Hadir sebagai teman percaya diri Anda. Dengan <b className="text-slate-700">100% ORDER DI WEBSITE + PELACAKAN REALTIME</b> kini perawatan eksklusif
            untuk koleksi berharga ada di genggaman Anda!
          </p>
          <Link to="/layanan" className="mt-8 inline-flex items-center gap-3 rounded-full bg-slate-900 px-7 py-4 font-semibold text-white shadow-lg hover:bg-slate-700">
            Order Sekarang <span className="grid h-6 w-6 place-items-center rounded-full bg-konfy-teal text-xs">↗</span>
          </Link>
        </div>
        <div className="mx-auto w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-4 shadow-xl">
          <p className="mb-3 font-judul text-sm font-semibold">Layanan maksimal, hasil maksimal!</p>
          <img src="/toko/sepatu-suede.webp" alt="Sepatu suede setelah dirawat KONFY" className="aspect-square w-full rounded-2xl object-cover" />
        </div>
      </section>

      {/* Strip angka */}
      <section className="border-y border-slate-200">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-6 px-4 py-6 sm:px-8">
          <div>
            <p className="font-semibold"><span className="text-orange-500">★★★★★</span> 5.0/5.0</p>
            <p className="text-sm text-slate-600">Trusted by <b>90+</b> Customer</p>
          </div>
          {ANGKA.map(([a, b]) => (
            <div key={b} className="text-center">
              <p className="font-judul text-xl font-semibold">{a}</p>
              <p className="text-[11px] font-semibold tracking-[0.15em] text-slate-500">{b}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Layanan */}
      <section id="layanan" className="mx-auto max-w-6xl px-4 py-16 sm:px-8">
        <JudulSection label="Layanan Kami" baris1="Pilih Layanan Sesuai" baris2="Kebutuhan Anda" sub="Dari cuci rutin hingga perawatan lainnya, kami menggunakan bahan dan alat premium untuk setiap bahan sepatu." />
        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {layanan.map((l) => {
            const info = INFO_LAYANAN[l.kode];
            const est = estimasi(l.durasi_jam);
            return (
              <article key={l.id} className={`relative flex flex-col rounded-xl border bg-white p-4 ${info?.rekomendasi ? 'border-indigo-400 border-2' : 'border-slate-200'}`}>
                {info?.rekomendasi && <span className="absolute -top-3 left-4 rounded-full bg-indigo-500 px-2 py-0.5 text-[11px] font-semibold text-white">Rekomendasi</span>}
                <h3 className="font-judul text-lg font-semibold">{namaLayanan(l)}</h3>
                {est && <p className="mt-1 text-xs text-slate-600">🕒 Estimasi {est}</p>}
                <p className="mt-3 flex-1 text-sm leading-relaxed text-slate-500">{info?.deskripsi}</p>
                <div className="mt-4 border-t border-slate-100 pt-4">
                  <p className="font-semibold text-konfy-teal">{formatRupiah(l.harga)}</p>
                  <Link to={`/layanan?service=${l.id}`} className="mt-3 inline-block rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700">
                    Pesan →
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Keunggulan */}
      <section id="keunggulan" className="border-t border-slate-200 py-16">
        <JudulSection label="Keunggulan Kami" baris1="Mengapa Harus" baris2="Konfy ShoeCare?" sub="Kenyamanan dan keamanan sepatu Anda adalah prioritas utama kami." />
        <div className="mx-auto mt-12 grid max-w-6xl border-t border-slate-200 sm:grid-cols-2">
          {KEUNGGULAN.map((k) => (
            <div key={k.judul} className="border-b border-slate-200 p-8 sm:odd:border-r">
              <h3 className="font-judul text-xl font-semibold">{k.judul}</h3>
              <p className="mt-3 leading-relaxed text-slate-600">{k.isi}</p>
              <ul className="mt-4 space-y-2 text-sm">
                {k.poin.map((p) => (
                  <li key={p} className="flex gap-2"><IkonCentang />{p}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {/* Hasil nyata */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-8">
        <JudulSection label="Hasil Nyata" baris1="#Konfy" baris2="Touch" sub="Lihat sendiri bagaimana kami mengembalikan kilau dan kebersihan sepatu kesayangan Anda." />
        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {GALERI.map((g) => (
            <figure key={g.src} className="overflow-hidden rounded-2xl border border-slate-200">
              <img src={g.src} alt={`Hasil ${g.judul}`} loading="lazy" className="aspect-square w-full object-cover" />
              <figcaption className="p-4 font-judul font-semibold">{g.judul}</figcaption>
            </figure>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="border-t border-slate-200 px-4 py-16 sm:px-8">
        <JudulSection label="FAQ" baris1="Pertanyaan yang Sering" baris2="Diajukan" sub="Temukan jawaban untuk pertanyaan yang paling sering diajukan mengenai layanan kami." />
        <div className="mx-auto mt-12 max-w-3xl divide-y divide-slate-200">
          {FAQ.map((f, i) => (
            <details key={f.t} className="group py-5" open={i === 0}>
              <summary className="flex cursor-pointer list-none items-center gap-4 text-lg font-semibold">
                <span className="w-6 font-mono text-xs text-slate-300">0{i + 1}</span>
                <span className="flex-1">{f.t}</span>
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-slate-200 group-open:border-konfy-teal group-open:bg-konfy-teal group-open:text-white" aria-hidden="true">
                  <span className="group-open:hidden">+</span>
                  <span className="hidden group-open:inline">−</span>
                </span>
              </summary>
              <p className="ml-10 mt-3 leading-relaxed text-slate-600">{f.j}</p>
            </details>
          ))}
        </div>
      </section>
    </>
  );
}
