import { Link, NavLink, Outlet } from 'react-router';
import { useI18n } from '../i18n';
import { COMPANY } from '../company';

export function Layout() {
  const { t, lang, setLang } = useI18n();
  const nav = 'rounded-md px-2.5 py-1.5 text-sm text-muted hover:text-ink';
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3">
          <Link to="/" className="flex items-center gap-3" aria-label={COMPANY.name}>
            <img src="/logo.png" alt="" className="h-9 w-auto" width={144} height={36} />
          </Link>
          <nav className="flex items-center gap-1" aria-label="Main">
            <NavLink to="/contact" className={nav}>{t.nav.contact}</NavLink>
            <button type="button" className="ml-1 rounded-md border border-line px-2.5 py-1.5 text-sm font-medium hover:border-brand"
              onClick={() => setLang(lang === 'en' ? 'fr' : 'en')} lang={lang === 'en' ? 'fr' : 'en'}>
              {t.nav.language}
            </button>
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
        <Outlet />
      </main>
      <footer className="border-t border-line bg-white">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-2 px-4 py-4 text-sm text-muted">
          <span>© {new Date().getFullYear()} {COMPANY.name}. {t.footer.rights}</span>
          <span className="flex gap-4">
            <Link to="/privacy-policy" className="hover:text-ink">{t.footer.privacy}</Link>
            <Link to="/terms" className="hover:text-ink">{t.footer.terms}</Link>
          </span>
        </div>
      </footer>
    </div>
  );
}
