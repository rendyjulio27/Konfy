import { Navigate, Route, Routes } from 'react-router-dom';
import { LayoutToko } from './Layout';
import { Beranda } from './Beranda';
import { Pesan } from './Pesan';
import { Invoice } from './Invoice';
import { Lacak } from './Lacak';

/** Website pelanggan KONFY (docs/rencana-website.md). Panel admin ada di /admin (lihat main.tsx). */
export function AppToko() {
  return (
    <Routes>
      <Route element={<LayoutToko />}>
        <Route index element={<Beranda />} />
        <Route path="layanan" element={<Pesan />} />
        <Route path="lacak" element={<Lacak />} />
        <Route path="pesanan/:kode" element={<Invoice />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
