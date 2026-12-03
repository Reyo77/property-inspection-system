import { Link } from 'react-router';
import { useI18n } from '../i18n';

export function NotFound() {
  const { t } = useI18n();
  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-semibold">{t.notFound.title}</h1>
      <Link to="/" className="font-medium text-brand underline underline-offset-2">{t.notFound.back}</Link>
    </section>
  );
}
