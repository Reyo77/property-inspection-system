import { BrowserRouter, Route, Routes } from 'react-router';
import { Layout } from './components/Layout';
import { Home } from './pages/Home';
import { Contact } from './pages/Contact';
import { LegalPage } from './pages/LegalPage';
import { NotFound } from './pages/NotFound';
import { privacy, terms } from './pages/legal';

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="privacy-policy" element={<LegalPage docs={privacy} />} />
          <Route path="terms" element={<LegalPage docs={terms} />} />
          <Route path="contact" element={<Contact />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
