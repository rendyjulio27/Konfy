import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { PenggunaPublik } from '@shared/tipe';
import { api } from './api';

interface NilaiAuth {
  pengguna: PenggunaPublik | null;
  memuat: boolean;
  masuk: (username: string, password: string) => Promise<void>;
  keluar: () => Promise<void>;
}

const KonteksAuth = createContext<NilaiAuth | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [pengguna, setPengguna] = useState<PenggunaPublik | null>(null);
  const [memuat, setMemuat] = useState(true);

  useEffect(() => {
    api
      .get<{ pengguna: PenggunaPublik }>('/auth/saya')
      .then((r) => setPengguna(r.pengguna))
      .catch(() => setPengguna(null))
      .finally(() => setMemuat(false));
  }, []);

  const masuk = useCallback(async (username: string, password: string) => {
    const r = await api.post<{ pengguna: PenggunaPublik }>('/auth/login', { username, password });
    setPengguna(r.pengguna);
  }, []);

  const keluar = useCallback(async () => {
    await api.post('/auth/keluar');
    setPengguna(null);
  }, []);

  return <KonteksAuth.Provider value={{ pengguna, memuat, masuk, keluar }}>{children}</KonteksAuth.Provider>;
}

export function useAuth(): NilaiAuth {
  const nilai = useContext(KonteksAuth);
  if (!nilai) throw new Error('useAuth harus dipakai di dalam AuthProvider');
  return nilai;
}
