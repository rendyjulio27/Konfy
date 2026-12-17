import { useEffect, useState, type MouseEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { formatRupiah } from '@shared/uang';
import { FAQ, INFO_LAYANAN, ambilLayanan, estimasi, namaLayanan, urutkan, type LayananToko } from './data';

/** Beranda, disamakan dengan konfyshoecare.id (survei 17 Des 2026). Judul: Playfair Display (pengganti Recoleta, CLAUDE.md bagian 11). */

const BANNER = ['/toko/banner-1.webp', '/toko/banner-2.webp', '/toko/banner-3.webp', '/toko/banner-4.webp'];

const ANGKA: [string, string, string?][] = [
  ['90+', 'Happy Clients'],
  ['245+', 'Shoes Cleaned'],
  ['5.0/5.0', 'Avg Rating'],
  ['98%', 'Retention Rate', 'text-emerald-600'],
  ['48h', 'Avg. Duration'],
  ['SUPPORT', 'ALL PAYMENT'],
];

const KEUNGGULAN: { judul: ReactNode; isi: ReactNode; poin: string[]; warna: string }[] = [
  { judul: <i>100% Pesan Lewat Website!</i>, isi: <><b>Ga perlu ribet lagi chat manual ke WhatsApp untuk order, </b>tinggal klik-klik-klik, selesai!</>, poin: ['Checkout instan dalam hitungan detik', 'Sangat ramah & mudah digunakan'], warna: 'text-blue-600' },
  { judul: 'Real-Time Live Tracking!', isi: 'Pantau setiap tahap pembersihan sepatumu langsung dari website tanpa rasa cemas dan tanpa perlu tanya manual ke admin.', poin: ['Update progres pengerjaan transparan & akurat', 'Estimasi waktu siap jemput/kirim yang jelas'], warna: 'text-emerald-600' },
  { judul: 'Formula Aman & Khusus Material!', isi: 'Menggunakan larutan pembersih khusus yang mengangkat noda tuntas tanpa merusak tekstur, lem, maupun warna sepatu.', poin: ['Treatment khusus tiap bahan (Canvas, Suede, Leather, Mesh, dll)', 'Anti-luntur & anti-kaku'], warna: 'text-amber-600' },
  { judul: '100 Persen Garansi Kepuasan!', isi: 'Kualitas dan kerapian adalah standar utama kami. Jika hasil cuci belum bersih maksimal, kami siap cuci ulang gratis satu kali.', poin: ['Quality control ketat di setiap pasang sepatu', 'Garansi cuci ulang gratis tanpa ribet'], warna: 'text-red-600' },
  { judul: 'Kantong Ramah Lingkungan & Higienis!', isi: 'Sepatu terlindungi rapi di dalam kantong kain khusus yang dapat dipakai berulang kali demi mengurangi sampah plastik, sekaligus menjaga sepatu tetap bersih dari kotoran.', poin: ['Gratis kantong kain pakai ulang + penyerap lembap', 'Semprotan parfum antibacterial (wangi segar & basmi kuman penyebab bau)'], warna: 'text-purple-600' },
  { judul: 'Pembayaran Digital & Otomatis!', isi: 'Selesaikan transaksi dengan cepat dan aman tanpa perlu kirim bukti transfer manual lewat chat.', poin: ['Mendukung QRIS, GoPay, OVO, DANA, & Virtual Account', 'Konfirmasi instan dan riwayat order tercatat rapi'], warna: 'text-cyan-600' },
];

// Nama & akun Instagram pelanggan asli diganti inisial: repo publik (CLAUDE.md bagian 12).
const TESTIMONI = [
  ['jujur ga expect hasilnya sebagus ini.. thanks konfy 😭😭', 'N. A.', 'Pelanggan Konfy'],
  ['penyelamat banget buat persiapan sidang skripsi! noda di midsole beneran ilang bersih, wanginya juga enak pol 🥺🤍', 'S. A.', 'Pelanggan Konfy'],
  ['Gak sempet nyuci sendiri gara2 tugas numpuk. Hasil deep cleaning konfy oke parah, langganan fix!', 'F. M.', 'Pelanggan Konfy'],
  ['sepatu tempur KKN yang tadinya penuh tanah merah balik mulus lagi. ga nyangka baunya juga ilang total, mantap bgt konfy! 😭🙌', 'A. P.', 'Pelanggan Konfy'],
  ['docmart andalan buat magang jadi kinclong dan wangi banget. pelayanannya juga cepet, bener-bener ngebantu banget konfy ini', 'B. W.', 'Pelanggan Konfy'],
  ['sebagai anak rantau yg mager nyuci, konfy bener-bener penyelamat aku. harganya pas banget di kantong mahasiswa dan hasilnya memuaskan!! ❤', 'N. S.', 'Pelanggan Konfy'],
];

const TOUCH = [
  { n: 1, label: 'PREMIUM SUEDE TREATMENT', judul: 'Premium Suede Treatment', isi: <>Treatment khusus untuk sepatu berbahan suede/nubuck</> },
  { n: 2, label: 'PREMIUM SUEDE TREATMENT', judul: 'Premium Suede Treatment', isi: <>Treatment khusus untuk sepatu berbahan suede/nubuck</> },
  { n: 3, label: 'deep cleaning', judul: 'Deep Cleaning', isi: <><b>Pembersihan menyeluruh luar dan dalam</b> (outsole, midsole, upper, insole, tali) untuk kotoran berat.</> },
];

/* Ikon lucide (sama dengan website Konfy). */
const Svg = ({ className, children }: { className?: string; children: ReactNode }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">{children}</svg>
);
const Panah = ({ className }: { className?: string }) => <Svg className={className}><path d="M5 12h14" /><path d="m12 5 7 7-7 7" /></Svg>;
const Jam = ({ className }: { className?: string }) => <Svg className={className}><circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" /></Svg>;
const Bintang = ({ className }: { className?: string }) => (
  <Svg className={className}><path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z" /></Svg>
);
const Centang = ({ className }: { className?: string }) => <Svg className={className}><path d="M21.801 10A10 10 0 1 1 17 3.335" /><path d="m9 11 3 3L22 4" /></Svg>;

/** Garis tepi kolom + belah ketupat di sudut, ciri khas website Konfy. */
function Bingkai({ atas, bawah }: { atas?: boolean; bawah?: boolean }) {
  const ketupat = 'absolute size-2 bg-white border border-slate-300 rotate-45 z-[150] shadow-[0_0_5px_rgba(0,0,0,0.02)]';
  return (
    <>
      <div className="pointer-events-none absolute inset-0"><div className="mx-auto h-full max-w-6xl border-x border-slate-200" /></div>
      <div className="pointer-events-none absolute inset-0 z-[110]">
        <div className="relative mx-auto h-full max-w-6xl">
          {atas && <><div className={`${ketupat} left-0 top-0 -translate-x-1/2 -translate-y-[calc(50%+0.5px)]`} /><div className={`${ketupat} right-0 top-0 translate-x-1/2 -translate-y-[calc(50%+0.5px)]`} /></>}
          {bawah && <><div className={`${ketupat} bottom-0 left-0 -translate-x-1/2 translate-y-[calc(50%+0.5px)]`} /><div className={`${ketupat} bottom-0 right-0 translate-x-1/2 translate-y-[calc(50%+0.5px)]`} /></>}
        </div>
      </div>
    </>
  );
}

/** Running text: isi diulang 4 kali lalu digeser terus; berhenti saat kursor di atasnya. */
function Marquee({ children, durasi, className = '' }: { children: ReactNode; durasi: string; className?: string }) {
  return (
    <div className={`group flex overflow-hidden p-2 ${className}`} style={{ ['--duration' as string]: durasi }}>
      {[0, 1, 2, 3].map((i) => (
        <div key={i} aria-hidden={i > 0} className="flex shrink-0 animate-marquee justify-around group-hover:[animation-play-state:paused]">{children}</div>
      ))}
    </div>
  );
}

function JudulSection({ label, baris1, baris2, sub, pisah = ' ' }: { label: string; baris1: string; baris2: string; sub: string; pisah?: ' ' | 'br' }) {
  return (
    <div className="relative z-[110] border-b border-slate-200">
      <Bingkai bawah />
      <div className="mx-auto max-w-6xl px-6 pb-12 text-center lg:px-8">
        <span className="mb-4 block text-xs font-bold uppercase tracking-[0.25em] text-konfy-teal sm:text-[13px]">{label}</span>
        <h2 className="font-judul text-3xl font-medium tracking-tight text-slate-900 sm:text-5xl sm:font-extrabold lg:text-[56px]">
          <span className="inline-block">{baris1}</span>{pisah === 'br' ? <br /> : ' '}<span className="inline-block text-konfy-teal">{baris2}</span>
        </h2>
        <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-slate-500 sm:text-[17px]">{sub}</p>
      </div>
    </div>
  );
}

/** Carousel banner bertumpuk: slide tengah penuh, kiri-kanan mengecil & redup, ganti otomatis tiap 3 detik. */
function CarouselBanner() {
  const [aktif, setAktif] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setAktif((a) => (a + 1) % BANNER.length), 3000);
    return () => clearInterval(t);
  }, [aktif]);
  const n = BANNER.length;
  return (
    <div className="mx-auto mt-3 w-full max-w-6xl px-4 md:mt-[40px] md:px-0">
      <div className="relative mx-auto aspect-[724/260] w-full max-w-[750px] md:h-[269px] md:max-w-none md:aspect-auto">
        {BANNER.map((src, i) => {
          let d = i - aktif;
          if (d > n / 2) d -= n;
          if (d < -n / 2) d += n;
          const skala = 0.85 ** Math.abs(d);
          return (
            <button
              key={src}
              type="button"
              onClick={() => setAktif(i)}
              aria-label={`Banner ${i + 1}`}
              className="absolute inset-y-0 left-1/2 w-full max-w-[750px] cursor-pointer transition-all duration-[450ms]"
              style={{ transform: `translateX(calc(-50% + ${d * 14}%)) scale(${skala})`, zIndex: 10 - Math.abs(d), opacity: Math.abs(d) > 1.5 ? 0 : 1 }}
            >
              <span className="relative block aspect-[724/260] w-full overflow-hidden rounded-xl md:rounded-2xl">
                <img src={src} alt="" draggable={false} className={`absolute inset-0 size-full object-cover transition-opacity duration-300 ${d === 0 ? '' : 'opacity-60'}`} />
              </span>
            </button>
          );
        })}
      </div>
      <div className="m-3 flex items-center justify-center md:m-4">
        {BANNER.map((src, i) => (
          <button key={src} type="button" onClick={() => setAktif(i)} aria-label={`Ke banner ${i + 1}`}
            className={`mx-[2px] h-[6px] rounded-full transition-all duration-300 ${i === aktif ? 'w-5 bg-konfy-teal md:w-10' : 'w-4 bg-slate-300 md:w-8'}`} />
        ))}
      </div>
    </div>
  );
}

export function Beranda() {
  const [layanan, setLayanan] = useState<LayananToko[]>([]);
  const [faqBuka, setFaqBuka] = useState<number | null>(0);
  useEffect(() => {
    ambilLayanan().then((d) => setLayanan(urutkan(d))).catch(() => setLayanan([]));
  }, []);

  return (
    <div className="relative z-0 overflow-x-clip">
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-slate-200 pb-0 lg:pb-10">
        <Bingkai bawah />
        <div className="relative z-10 mx-auto flex w-full max-w-6xl flex-col">
          <div className="flex w-full flex-col items-center gap-6 border-b border-slate-200 pb-2 pt-6 sm:pb-4">
            <CarouselBanner />
          </div>
          <div className="flex flex-col items-center gap-16 px-6 pt-8 lg:flex-row lg:gap-24 lg:px-8">
            <div className="flex w-full flex-col items-start lg:w-[55%]">
              <h1 className="mb-8 font-judul text-4xl font-medium leading-[1.1] tracking-tight text-slate-900 sm:text-6xl">
                <span className="inline-block text-konfy-teal">Walk in Confidence:</span> <br />
                <span className="inline-block">Tampil Ideal</span> <br />
                <span className="inline-block text-konfy-teal">Setiap Saat.</span>
              </h1>
              <p className="mb-10 max-w-xl text-[14px] leading-relaxed text-slate-500 sm:text-[16px]">
                Hadir sebagai teman percaya diri Anda. Dengan <b>100% ORDER DI WEBSITE + PELACAKAN REALTIME</b> kini perawatan eksklusif untuk koleksi berharga ada di genggaman Anda!
              </p>
              <Link to="/layanan" className="group hidden items-center gap-3 rounded-full bg-slate-900 px-5 py-3 text-sm font-bold text-white shadow-xl shadow-slate-200 transition-all hover:bg-slate-800 sm:px-10 sm:py-4 sm:text-base md:flex">
                Order Sekarang
                <span className="flex size-6 items-center justify-center rounded-full bg-konfy-teal transition-transform group-hover:translate-x-1"><Panah className="size-3.5 -rotate-45" /></span>
              </Link>
            </div>
            <div className="relative hidden w-full justify-center md:flex lg:w-[45%]">
              <div className="relative h-[360px] w-full max-w-[340px]">
                <div className="absolute left-0 right-0 top-0 mx-auto aspect-[4/5] w-[80%] -translate-y-2 translate-x-2 rotate-6 rounded-[24px] border border-slate-200 bg-slate-100 shadow-lg lg:left-auto lg:right-0 lg:mx-0" />
                <div className="absolute left-0 right-0 top-0 mx-auto aspect-[4/5] w-[80%] translate-x-2 -rotate-[4deg] rounded-[24px] border border-slate-200 bg-white shadow-xl lg:left-auto lg:right-6 lg:mx-0" />
                <div className="absolute left-0 right-0 top-2 mx-auto flex aspect-[4/5] w-[85%] scale-105 flex-col overflow-hidden rounded-[24px] border border-slate-200 bg-white p-2.5 shadow-2xl shadow-slate-200/50 lg:left-auto lg:right-2 lg:mx-0">
                  <div className="mb-3 flex items-center justify-between px-1.5">
                    <div className="flex items-center gap-4">
                      <div className="flex gap-1">{[0, 1, 2].map((i) => <div key={i} className="size-1.5 rounded-full bg-slate-200" />)}</div>
                      <span className="font-judul text-xs font-medium text-gray-900">Layanan maksimal, hasil maksimal!</span>
                    </div>
                    <div className="flex size-5 items-center justify-center rounded-full border border-slate-200 bg-slate-50">
                      <Svg className="size-2 text-slate-900/70"><path d="M20 7h-9" /><path d="M14 17H5" /><circle cx="17" cy="17" r="3" /><circle cx="7" cy="7" r="3" /></Svg>
                    </div>
                  </div>
                  <div className="group/upload relative flex-1 overflow-hidden rounded-[16px]">
                    <img src="/toko/hero-sepatu.webp" alt="Sepatu sebelum dan sesudah dirawat KONFY" className="size-full object-cover transition-transform duration-700 group-hover/upload:scale-105" />
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-900/60 to-transparent" />
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    {[['bg-orange-100', 'bg-orange-500'], ['bg-blue-100', 'bg-blue-500']].map(([w1, w2]) => (
                      <div key={w1} className="flex h-16 flex-col justify-center gap-0.5 rounded-lg border border-slate-200/50 bg-slate-50 p-2">
                        <div className={`mb-0.5 flex size-3.5 items-center justify-center rounded-full ${w1}`}><div className={`size-[5px] rounded-full ${w2}`} /></div>
                        <div className="h-1 w-10 rounded bg-slate-200" />
                        <div className="h-[3px] w-6 rounded bg-slate-100" />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Rating + running text angka */}
      <section className="relative border-b border-slate-200 py-8">
        <Bingkai atas bawah />
        <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col items-center gap-6 lg:flex-row lg:gap-20">
            <div className="flex flex-col items-center lg:items-start lg:border-r lg:border-slate-200 lg:pr-20">
              <div className="mb-0.5 flex items-center gap-1 text-orange-400">
                {[0, 1, 2, 3, 4].map((i) => <Bintang key={i} className="size-3.5 fill-current" />)}
                <span className="ml-2 font-bold text-slate-900">5.0/5.0</span>
              </div>
              <p className="text-[13px] font-medium text-slate-500">Trusted by <span className="font-bold text-slate-900">90+</span> Customer</p>
            </div>
            <div className="relative w-full min-w-0 flex-1 overflow-hidden">
              <Marquee durasi="30s">
                <div className="flex items-center gap-x-12 px-10 lg:gap-x-20">
                  {ANGKA.map(([a, b, warna]) => (
                    <div key={b} className="flex flex-col items-center">
                      <span className={`font-judul text-[20px] font-bold tracking-tight ${warna ?? 'text-slate-900'}`}>{a}</span>
                      <span className="whitespace-nowrap text-[10px] font-bold uppercase tracking-widest text-slate-900/70">{b}</span>
                    </div>
                  ))}
                </div>
              </Marquee>
            </div>
          </div>
        </div>
      </section>

      {/* Layanan */}
      <section id="layanan" className="relative border-t border-slate-200 py-12">
        <Bingkai />
        <div className="mb-16"><JudulSection label="Layanan Kami" baris1="Pilih Layanan Sesuai" baris2="Kebutuhan Anda" pisah="br" sub="Dari cuci rutin hingga perawatan lainnya, kami menggunakan bahan dan alat premium untuk setiap bahan sepatu." /></div>
        <div className="relative z-[110] mx-auto mt-8 max-w-6xl px-6 pb-12 lg:px-8">
          <div className="mb-6 flex justify-start gap-2 md:justify-center">
            <span className="rounded-lg border border-[#111111] bg-[#111111] px-6 py-2 text-xs font-medium text-white">Semua</span>
            <span className="rounded-lg border border-slate-200 bg-white px-6 py-2 text-xs font-medium text-slate-600">Cleaning</span>
          </div>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 xl:grid-cols-4">
            {layanan.map((l) => {
              const info = INFO_LAYANAN[l.kode];
              const est = estimasi(l.durasi_jam);
              return (
                <div key={l.id} className={`group relative flex flex-col gap-2 rounded-lg border bg-white p-4 transition-all duration-300 hover:shadow-lg hover:shadow-konfy-teal/5 md:gap-3 ${info?.rekomendasi ? 'border-indigo-500 ring-1 ring-indigo-500' : 'border-slate-200'}`}>
                  {info?.rekomendasi && <span className="absolute -top-2.5 left-4 z-10 rounded-full bg-indigo-500 px-2 py-0.5 text-[11px] font-bold text-white">Rekomendasi</span>}
                  <div>
                    <h3 className="font-judul text-base font-bold leading-tight text-slate-900 transition-colors group-hover:text-konfy-teal">{namaLayanan(l)}</h3>
                    {est && <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-slate-900/70 md:text-xs"><Jam className="size-3 shrink-0 md:size-3.5" />Estimasi {est}</p>}
                  </div>
                  <p className="line-clamp-3 flex-1 text-xs leading-relaxed text-slate-500 md:line-clamp-none md:text-[13px]">{info?.deskripsi}</p>
                  <div className="mt-auto flex flex-col gap-2.5 border-t border-slate-50 pt-2 md:gap-3">
                    <span className="text-[13px] font-medium text-konfy-teal md:text-sm">{formatRupiah(l.harga)}</span>
                    <Link to={`/layanan?service=${l.id}`} className="inline-flex w-fit items-center gap-1.5 rounded-lg bg-[#111111] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-black md:px-4 md:text-sm">
                      Pesan <Panah className="size-3 md:size-3.5" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Keunggulan */}
      <section id="keunggulan" className="relative border-t border-slate-200 pt-20 lg:pt-12">
        <Bingkai atas />
        <JudulSection label="Keunggulan Kami" baris1="Mengapa Harus" baris2="Konfy ShoeCare?" sub="Kenyamanan dan keamanan sepatu Anda adalah prioritas utama kami." />
        <div className="relative z-10 mx-auto max-w-6xl px-2 sm:px-6 lg:px-0">
          <div className="grid grid-cols-1 border-b border-slate-200 sm:grid-cols-2">
            {KEUNGGULAN.map((k, i) => (
              <div key={i} className={`flex flex-col items-start border-b border-slate-200 p-5 sm:p-6 lg:p-10 ${i % 2 === 0 ? 'sm:border-r' : ''} ${i < 4 ? '' : 'sm:border-b-0'}`}>
                <h3 className="mb-2 font-judul text-[14px] font-bold leading-snug tracking-tight text-slate-900 sm:mb-4 sm:text-xl">{k.judul}</h3>
                <p className="mb-4 max-w-sm text-[13px] leading-relaxed text-slate-600 sm:mb-6 sm:text-base">{k.isi}</p>
                <ul className="space-y-3">
                  {k.poin.map((p) => (
                    <li key={p} className="flex items-start gap-3 text-sm font-medium text-slate-700"><Centang className={`mt-0.5 size-4 shrink-0 ${k.warna}`} /><span className="pr-8">{p}</span></li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Testimoni */}
      <section id="testimoni" className="relative border-t border-slate-200 py-24 lg:py-12">
        <Bingkai atas />
        <div className="relative z-10 border-b border-slate-200">
          <Bingkai bawah />
          <div className="relative z-10 mx-auto flex max-w-6xl flex-col justify-between gap-8 px-6 pb-12 lg:flex-row lg:items-center lg:px-8">
            <h2 className="mb-2 text-center font-judul text-3xl font-medium tracking-tight text-slate-900 sm:text-left sm:text-4xl sm:font-extrabold lg:text-[44px]">
              <span className="inline-block">Telah Dipercayai</span> <br />
              <span className="inline-block text-konfy-teal">Oleh Para Konfylians!</span>
            </h2>
            <div className="grid grid-cols-3 lg:max-w-md">
              {[['90+', 'Happy Client'], ['245+', 'Shoes Cleaned'], ['5.0/5 🌟', 'Average Rating']].map(([a, b], i) => (
                <div key={b} className={`flex flex-col items-center ${i === 0 ? 'lg:pr-6' : i === 1 ? 'border-l border-slate-200 lg:px-6' : 'border-l border-slate-200 lg:pl-6'}`}>
                  <span className="mb-1 text-2xl font-bold text-slate-900">{a}</span>
                  <span className="text-[10px] font-medium uppercase tracking-wider text-slate-900/70 sm:font-bold">{b}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="relative z-[110] border-b border-slate-200">
          <Bingkai atas bawah />
          <div className="relative mx-auto max-w-6xl overflow-hidden py-4">
            <Marquee durasi="30s" className="pb-2">
              {TESTIMONI.map(([isi, nama, akun]) => (
                <div key={isi} className="mx-1 grid w-[85vw] max-w-[320px] grid-cols-1 gap-y-3 rounded-xl border border-slate-200 bg-white p-4 text-sm sm:w-[450px] sm:max-w-none sm:grid-cols-[1fr_auto] sm:gap-y-6 sm:p-6 md:mx-4">
                  <div className="order-2 text-[14px] leading-[1.6] text-slate-600 sm:order-1 sm:col-span-2 sm:text-[16px] sm:leading-[1.7]">
                    <span className="bg-konfy-teal/10 px-1 font-medium text-konfy-teal">"{isi}"</span>
                  </div>
                  <div className="order-1 flex items-center gap-3 sm:order-2">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs uppercase text-slate-500 ring-2 ring-konfy-teal/20">{nama.replace(/[^A-Z]/g, '')}</span>
                    <div className="flex flex-col gap-0.5">
                      <div className="text-sm font-bold capitalize leading-tight text-slate-900">{nama}</div>
                      <div className="text-xs font-medium text-slate-900/70">{akun}</div>
                    </div>
                  </div>
                  <div className="order-3 flex items-center gap-1 sm:justify-end">
                    {[0, 1, 2, 3, 4].map((i) => <Bintang key={i} className="size-5 fill-amber-500 stroke-amber-500" />)}
                  </div>
                </div>
              ))}
            </Marquee>
            <div className="pointer-events-none absolute inset-y-0 left-0 z-20 w-32 bg-gradient-to-r from-white" />
            <div className="pointer-events-none absolute inset-y-0 right-0 z-20 w-32 bg-gradient-to-l from-white" />
          </div>
        </div>
      </section>

      {/* #Konfy Touch */}
      <section id="transformation" className="relative border-y border-slate-200 pt-12">
        <Bingkai atas />
        <JudulSection label="Hasil Nyata" baris1="#Konfy" baris2="Touch" sub="Lihat sendiri bagaimana kami mengembalikan kilau dan kebersihan sepatu kesayangan Anda seperti baru keluar dari kotak." />
        <div className="relative z-10 mx-auto max-w-6xl px-6 py-16 lg:px-8 lg:py-24">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3 lg:gap-8">
            {TOUCH.map((t) => (
              <div key={t.n} className="group flex flex-col gap-4 rounded-[28px] border border-slate-200 bg-white p-3">
                <div className="grid grid-cols-2 gap-2">
                  {(['before', 'after'] as const).map((s) => (
                    <div key={s} className="relative h-[200px] overflow-hidden rounded-lg">
                      <div className={`pointer-events-none absolute top-3 z-30 rounded-sm px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest backdrop-blur-md ${s === 'before' ? 'left-3 bg-white/90 text-slate-600 shadow-sm' : 'right-3 bg-konfy-teal/95 text-white shadow-lg'}`}>{s}</div>
                      <KacaPembesar src={`/toko/touch-${t.n}-${s}.webp`} alt={`${t.judul} ${s === 'before' ? 'sebelum' : 'sesudah'}`} />
                    </div>
                  ))}
                </div>
                <div className="px-2 pb-2">
                  <div className="mb-3 flex items-center gap-2">
                    <span className="rounded-md bg-konfy-teal/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-konfy-teal">{t.label}</span>
                    <span className="flex items-center gap-1 text-[11px] font-medium text-slate-900/70"><Jam className="size-3" />2-4 Hari</span>
                  </div>
                  <h3 className="mb-2 font-judul text-base font-bold leading-tight text-slate-900">{t.judul}</h3>
                  <p className="text-[13px] leading-relaxed text-slate-500">{t.isi}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <div id="faq" className="relative z-[110] border-b border-slate-200 pt-12">
        <Bingkai />
        <JudulSection label="FAQ" baris1="Pertanyaan yang Sering" baris2="Diajukan" pisah="br" sub="Temukan jawaban untuk pertanyaan yang paling sering diajukan mengenai layanan kami." />
        <div className="relative z-10 mx-auto max-w-6xl px-6 lg:px-8">
          <div className="mx-auto mt-12 max-w-4xl pb-12 sm:px-6 lg:px-8">
            {FAQ.map((f, i) => {
              const buka = faqBuka === i;
              return (
                <div key={f.t} className={`relative transition-colors ${i < FAQ.length - 1 ? 'border-b border-slate-200' : ''} ${buka ? 'bg-slate-50/30' : 'hover:bg-slate-50/50'}`}>
                  <button type="button" aria-expanded={buka} onClick={() => setFaqBuka(buka ? null : i)} className="group flex w-full cursor-pointer items-center justify-between px-4 py-8 text-left outline-none sm:px-0">
                    <span className="flex items-start gap-6">
                      <span className="mt-1.5 shrink-0 font-mono text-sm text-slate-300">{String(i + 1).padStart(2, '0')}</span>
                      <span className="max-w-2xl text-sm font-bold leading-snug text-slate-900 transition-colors group-hover:text-konfy-teal sm:text-[18px] md:text-[20px]">{f.t}</span>
                    </span>
                    <span className={`flex size-10 shrink-0 items-center justify-center rounded-full border transition-all duration-300 ${buka ? 'rotate-180 border-konfy-teal bg-konfy-teal text-white' : 'border-slate-200 bg-white group-hover:border-konfy-teal group-hover:text-konfy-teal'}`}>
                      <Svg className="size-5"><path d="M5 12h14" />{!buka && <path d="M12 5v14" />}</Svg>
                    </span>
                  </button>
                  {buka && (
                    <div className="animate-[faq-masuk_200ms_ease-out] pb-10 pl-16 pr-4 sm:pr-12">
                      <p className="max-w-3xl text-sm leading-[1.7] text-slate-500 sm:text-[16px] md:text-[17px]">{f.j}</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Kaca pembesar ala website Konfy: lingkaran 120px mengikuti kursor, isi diperbesar 1,6x. */
function KacaPembesar({ src, alt }: { src: string; alt: string }) {
  const [pos, setPos] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [aktif, setAktif] = useState(false);
  const geser = (e: MouseEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setPos({ x: e.clientX - r.left, y: e.clientY - r.top, w: r.width, h: r.height });
  };
  const Z = 1.6;
  const L = 120;
  return (
    <div role="img" aria-label={alt} className="group relative size-full overflow-hidden border border-transparent" onMouseEnter={(e) => { geser(e); setAktif(true); }} onMouseMove={geser} onMouseLeave={() => setAktif(false)}>
      <img src={src} alt="" loading="lazy" className="size-full object-cover transition-transform duration-700 ease-out group-hover:scale-105" />
      {pos && (
        <div
          className="pointer-events-none absolute z-50 overflow-hidden rounded-full border-2 border-white/70 shadow-[0_0_30px_rgba(0,0,0,0.3),inset_0_0_20px_rgba(255,255,255,0.2)] backdrop-blur-[2px] transition-[opacity,transform] duration-200 ease-out"
          style={{ width: L, height: L, left: pos.x, top: pos.y, opacity: aktif ? 1 : 0, transform: `translate(-50%, -50%) scale(${aktif ? 1 : 0})` }}
        >
          <img src={src} alt="" className="absolute max-w-none object-cover" style={{ width: pos.w * Z, height: pos.h * Z, left: L / 2 - pos.x * Z, top: L / 2 - pos.y * Z }} />
        </div>
      )}
    </div>
  );
}
