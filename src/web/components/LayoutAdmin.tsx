import { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../auth';
import { Tombol } from './Dasar';
import type { KelompokMenu } from './menu';

/** Kerangka halaman admin: sidebar (jadi laci di HP) + isi halaman. */
export function LayoutAdmin({ menu }: { menu: KelompokMenu[] }) {
  const { pengguna, keluar } = useAuth();
  const [terbuka, setTerbuka] = useState(false);

  const sidebar = (
    <nav className="flex h-full flex-col gap-5 overflow-y-auto p-4" aria-label="Menu utama">
      <div className="px-2 pt-1 text-2xl font-bold tracking-wide text-white">KONFY</div>
      {menu.map((k) => (
        <div key={k.judul}>
          <p className="mb-1 px-2 text-xs font-semibold uppercase tracking-wider text-konfy-gading/70">{k.judul}</p>
          <ul className="space-y-0.5">
            {k.butir.map((b) => (
              <li key={b.jalur}>
                <NavLink
                  to={b.jalur}
                  end={b.jalur.split('/').length <= 2}
                  onClick={() => setTerbuka(false)}
                  className={({ isActive }) =>
                    `block rounded-lg px-3 py-2 text-sm transition-colors ${
                      isActive ? 'bg-konfy-krem font-semibold text-konfy-teal' : 'text-white/90 hover:bg-white/10'
                    }`
                  }
                >
                  {b.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen lg:flex">
      {/* Sidebar desktop */}
      <aside className="hidden w-64 shrink-0 bg-konfy-teal lg:block">
        <div className="sticky top-0 h-screen">{sidebar}</div>
      </aside>

      {/* Laci HP */}
      {terbuka && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button type="button" aria-label="Tutup menu" className="absolute inset-0 bg-konfy-arang/50" onClick={() => setTerbuka(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 max-w-[85vw] bg-konfy-teal shadow-xl">{sidebar}</aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-konfy-gading bg-white px-4 py-3">
          <button
            type="button"
            onClick={() => setTerbuka(true)}
            aria-label="Buka menu"
            className="rounded-lg p-2 text-konfy-teal hover:bg-konfy-gading lg:hidden"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M3 6h18M3 12h18M3 18h18" />
            </svg>
          </button>
          <div className="ml-auto flex items-center gap-3 text-sm">
            <span className="hidden text-right sm:block">
              <span className="block font-semibold leading-tight">{pengguna?.nama}</span>
              <span className="block text-xs capitalize text-konfy-kayu">{pengguna?.peran}</span>
            </span>
            <Tombol varian="sekunder" onClick={() => void keluar()}>
              Keluar
            </Tombol>
          </div>
        </header>
        <main className="flex-1 p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
