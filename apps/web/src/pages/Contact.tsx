import { useI18n } from '../i18n';
import { COMPANY } from '../company';

export function Contact() {
  const { t } = useI18n();
  return (
    <section className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">{t.contact.title}</h1>
        <p className="text-muted">{t.contact.lead}</p>
      </div>
      <dl className="grid gap-4 rounded-xl border border-line bg-white p-5 sm:grid-cols-2">
        <div>
          <dt className="text-sm text-muted">{t.contact.email}</dt>
          <dd><a className="font-medium text-brand underline underline-offset-2" href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a></dd>
        </div>
        <div>
          <dt className="text-sm text-muted">{t.contact.phone}</dt>
          <dd className="space-y-0.5">{COMPANY.phones.map((p) => <div key={p}><a href={`tel:${p.replace(/\D/g, '')}`}>{p}</a></div>)}</dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="text-sm text-muted">{t.contact.offices}</dt>
          <dd className="mt-1 grid gap-3 sm:grid-cols-2">
            {COMPANY.offices.map((o) => <address key={o[0]} className="not-italic">{o[0]}<br />{o[1]}</address>)}
          </dd>
        </div>
      </dl>
    </section>
  );
}
