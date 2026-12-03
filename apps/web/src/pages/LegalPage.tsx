import { useI18n } from '../i18n';
import type { Doc } from './legal';

export function LegalPage({ docs }: { docs: Record<'en' | 'fr', Doc> }) {
  const { lang } = useI18n();
  const d = docs[lang];
  return (
    <article className="space-y-6">
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">{d.title}</h1>
        <p className="text-sm text-muted">{d.updated}</p>
        <p className="max-w-prose">{d.intro}</p>
      </header>
      {d.sections.map((s) => (
        <section key={s.h} className="space-y-2">
          <h2 className="font-semibold">{s.h}</h2>
          {s.p.length > 1
            ? <ul className="list-disc space-y-1 pl-5">{s.p.map((x) => <li key={x}>{x}</li>)}</ul>
            : <p className="max-w-prose">{s.p[0]}</p>}
        </section>
      ))}
    </article>
  );
}
