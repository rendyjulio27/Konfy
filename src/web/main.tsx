import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import './index.css';
import { App } from './App';
import { AuthProvider } from './auth';
import { AppToko } from './toko';

// /admin/* = panel admin (wajib login, jalur menu tetap /crm/..., /scm/..., /erp/...); selain itu = website pelanggan.
const admin = window.location.pathname === '/admin' || window.location.pathname.startsWith('/admin/');

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {admin ? (
      <BrowserRouter basename="/admin">
        <AuthProvider>
          <App />
        </AuthProvider>
      </BrowserRouter>
    ) : (
      <BrowserRouter>
        <AppToko />
      </BrowserRouter>
    )}
  </StrictMode>,
);
