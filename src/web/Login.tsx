import { useState, type FormEvent } from 'react';
import { useAuth } from './auth';
import { Field, Input, Tombol } from './components/Dasar';

export function Login() {
  const { masuk } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [galat, setGalat] = useState('');
  const [proses, setProses] = useState(false);

  async function kirim(e: FormEvent) {
    e.preventDefault();
    setGalat('');
    setProses(true);
    try {
      await masuk(username, password);
    } catch (err) {
      setGalat(err instanceof Error ? err.message : 'Gagal masuk.');
    } finally {
      setProses(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-konfy-teal p-4">
      <form onSubmit={kirim} className="w-full max-w-sm space-y-4 rounded-2xl bg-white p-6 shadow-xl sm:p-8">
        <div className="text-center">
          <p className="text-3xl font-bold tracking-wide text-konfy-teal">KONFY</p>
          <p className="mt-1 text-sm text-konfy-arang/70">Masuk ke sistem admin</p>
        </div>
        <Field label="Username">
          <Input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" autoFocus required />
        </Field>
        <Field label="Kata sandi">
          <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
        </Field>
        {galat && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {galat}
          </p>
        )}
        <Tombol type="submit" className="w-full" disabled={proses}>
          {proses ? 'Memproses…' : 'Masuk'}
        </Tombol>
      </form>
    </div>
  );
}
