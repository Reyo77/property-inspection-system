import { lazy, Suspense } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router';
import { Layout } from './components/Layout';
import { isApiOrigin } from './lib/api';
import { Contact } from './pages/Contact';
import { Home } from './pages/Home';
import { LegalPage } from './pages/LegalPage';
import { NotFound } from './pages/NotFound';
import { privacy, terms } from './pages/legal';
import { TenantForm } from './tenant/TenantForm';

const AdminApp = lazy(() => import('./admin/AdminApp').then((m) => ({ default: m.AdminApp })));
const ADMIN_HOME = 'https://property-inspection-system.onrender.com';

/** The admin area only works on the server's own address (sign-in cookies live there). */
function AdminEntry() {
  if (!isApiOrigin) { window.location.replace(ADMIN_HOME + window.location.pathname + window.location.search); return null; }
  return <Suspense fallback={null}><AdminApp /></Suspense>;
}

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="admin/*" element={<AdminEntry />} />
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="i/:token" element={<TenantForm />} />
          <Route path="privacy-policy" element={<LegalPage docs={privacy} />} />
          <Route path="terms" element={<LegalPage docs={terms} />} />
          <Route path="contact" element={<Contact />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
