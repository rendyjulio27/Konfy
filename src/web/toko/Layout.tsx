import { useEffect } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';

/** Kerangka website pelanggan: navbar & footer seperti website Konfy (docs/survei-website-konfy.md bagian 2). */
export function Logo({ className = 'h-7' }: { className?: string }) {
  return (
    <span className="inline-flex items-center gap-2">
      <img src="/toko/logo-black.png" alt="" className={className} />
      <img src="/toko/title-black.png" alt="KONFY Shoes Care" className={className} />
    </span>
  );
}

const MENU = [
  { ke: '/', label: 'Home' },
  { ke: '/layanan', label: 'Buat Pesanan' },
  { ke: '/lacak', label: 'Tracking Order' },
];

export function LayoutToko() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    document.title = 'KONFY ShoesCare - Jasa Cuci & Laundry Sepatu Terbaik Tembalang, Semarang';
    const tujuan = hash ? document.getElementById(hash.slice(1)) : null;
    if (tujuan) tujuan.scrollIntoView({ behavior: 'smooth' });
    else window.scrollTo(0, 0);
  }, [pathname, hash]);

  return (
    <div className="min-h-screen bg-white font-toko text-slate-900 lining-nums">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:h-20 sm:px-8">
          <Link to="/" aria-label="Beranda KONFY">
            <Logo />
          </Link>
          <nav className="hidden items-center gap-8 text-[15px] md:flex">
            {MENU.map((m) => (
              <NavLink key={m.ke} to={m.ke} end className={({ isActive }) => (isActive ? 'font-medium text-slate-900' : 'text-slate-500 hover:text-slate-900')}>
                {m.label}
              </NavLink>
            ))}
          </nav>
          <Link to="/lacak" className="rounded-full bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-700">
            Pesanan Saya
          </Link>
        </div>
        <nav className="flex justify-center gap-6 border-t border-slate-100 py-2 text-sm md:hidden">
          {MENU.map((m) => (
            <NavLink key={m.ke} to={m.ke} end className={({ isActive }) => (isActive ? 'font-semibold text-slate-900' : 'text-slate-500')}>
              {m.label}
            </NavLink>
          ))}
        </nav>
      </header>

      <main>
        <Outlet />
      </main>

      <footer className="border-t border-slate-200">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:grid-cols-2 sm:px-8 lg:grid-cols-4">
          <div>
            <Logo />
            <p className="mt-6 text-[15px] leading-relaxed text-slate-600">Layanan cuci sepatu profesional untuk Anda yang menghargai kualitas dan kebersihan.</p>
          </div>
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.2em]">Perusahaan</h3>
            <ul className="mt-5 space-y-3 text-[15px] text-slate-600">
              <li><Link to="/#keunggulan" className="hover:text-slate-900">Tentang Kami</Link></li>
              <li><Link to="/#faq" className="hover:text-slate-900">FAQ</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.2em]">Bantuan</h3>
            <ul className="mt-5 space-y-3 text-[15px] text-slate-600">
              <li><Link to="/lacak" className="hover:text-slate-900">Lacak Pesanan</Link></li>
              <li><Link to="/layanan" className="hover:text-slate-900">Buat Pesanan</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.2em]">Hubungi Kami</h3>
            <p className="mt-5 text-[15px] leading-relaxed text-slate-600">
              Jl. Timoho Timur IA, Kec. Tembalang, Kota Semarang, Jawa Tengah. <b>(Workshop bukan Outlet)</b>.
            </p>
          </div>
        </div>
        <div className="border-t border-slate-200 px-4 py-6 text-center text-sm text-slate-600">
          © 2026 KONFY ShoesCare Indonesia. All rights reserved.
          <a href="/admin" className="ml-3 text-slate-400 hover:text-slate-700">Masuk Staf</a>
        </div>
      </footer>
    </div>
  );
}

/** Judul section: label kecil kapital + judul serif dua baris (baris kedua teal). */
export function JudulSection({ label, baris1, baris2, sub }: { label: string; baris1: string; baris2: string; sub?: string }) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <p className="text-xs font-semibold uppercase tracking-[0.3em] text-konfy-teal">{label}</p>
      <h2 className="mt-3 font-judul text-4xl font-semibold leading-tight sm:text-5xl">
        {baris1}
        <br />
        <span className="text-konfy-teal">{baris2}</span>
      </h2>
      {sub && <p className="mt-4 text-slate-600">{sub}</p>}
    </div>
  );
}
