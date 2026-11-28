import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth';
import { LayoutAdmin } from './components/LayoutAdmin';
import { HalamanKerangka, type KelompokMenu } from './components/menu';
import { Login } from './Login';
import { menuCrm, picCrm } from './crm';
import { menuScm, picScm } from './scm';
import { menuErp, picErp } from './erp';

/**
 * Router utama. Modul TIDAK mengubah file ini: tambah halaman lewat `menuXxx`
 * di src/web/<modul>/index.tsx (rute dibuat otomatis dari daftar menu).
 */
const MODUL: { menu: KelompokMenu; pic: string }[] = [
  { menu: menuCrm, pic: picCrm },
  { menu: menuScm, pic: picScm },
  { menu: menuErp, pic: picErp },
];

export function App() {
  const { pengguna, memuat } = useAuth();

  if (memuat) return <div className="p-8 text-center text-sm text-konfy-arang/70">Memuat…</div>;
  if (!pengguna) return <Login />;

  return (
    <Routes>
      <Route element={<LayoutAdmin menu={MODUL.map((m) => m.menu)} />}>
        <Route index element={<Navigate to={menuCrm.butir[0].jalur} replace />} />
        {MODUL.flatMap(({ menu, pic }) =>
          menu.butir.map((b) => (
            <Route key={b.jalur} path={b.jalur} element={b.halaman ?? <HalamanKerangka judul={b.label} fungsi={b.fungsi} pic={pic} />} />
          )),
        )}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
