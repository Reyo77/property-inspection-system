import { Link } from 'react-router';
import { useI18n } from '../i18n';

export function Home() {
  const { t } = useI18n();
  return (
    <section className="space-y-6">
      <div className="space-y-3">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t.home.title}</h1>
        <p className="max-w-prose text-muted">{t.home.lead}</p>
      </div>
      <div className="rounded-xl border border-line bg-white p-5">
        <h2 className="mb-3 font-semibold">{t.home.how}</h2>
        <ol className="list-decimal space-y-2 pl-5">
          {t.home.steps.map((s) => <li key={s}>{s}</li>)}
        </ol>
      </div>
      <p className="text-sm text-muted">
        {t.home.noLink} <Link to="/contact" className="font-medium text-brand underline underline-offset-2">{t.nav.contact}</Link>
      </p>
    </section>
  );
}
