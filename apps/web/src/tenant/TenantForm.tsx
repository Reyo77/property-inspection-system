import { ALLOWED_EXT, CONDITION_KEYS, CONDITIONS, ITEMS, LIMITS, type Condition, type ItemKey } from '@pis/shared';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { useParams } from 'react-router';
import { COMPANY } from '../company';
import { SignaturePad, type SignatureHandle } from '../components/SignaturePad';
import { useI18n } from '../i18n';
import { API_BASE, ApiError, api, fmtBytes, fmtDur } from '../lib/api';
import { Recorder, canRecord } from './Recorder';
import { tenantStrings, type TenantDict } from './strings';
import { Uploader, probeDuration, type Up, type UpKind } from './uploader';

type Invite = {
  reference: string; status: string; lang: 'en' | 'fr'; name: string; email: string; address: string; submittedAt: string | null;
  draft: Partial<Draft> | null;
  uploads: { id: string; kind: UpKind; itemKey: string; name: string; size: number; durationS: number | null; mime: string }[];
  limits: { videoMb: number; recordingMb: number; attachmentMb: number; minVideoSeconds: number };
};
type ItemAns = { condition: Condition | ''; comment: string };
type Draft = { name: string; email: string; date: string; items: Record<string, ItemAns> };

const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Montreal' }).format(new Date());
const emailOk = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e.trim());
const blankItems = () => Object.fromEntries(ITEMS.map((i) => [i.key, { condition: '', comment: '' }])) as Record<string, ItemAns>;
const kindOf = (f: File) => {
  const ext = (f.name.split('.').pop() ?? '').toLowerCase();
  const m = f.type || ALLOWED_EXT[ext] || '';
  return m.startsWith('video/') ? 'video' : m.startsWith('image/') ? 'image' : null;
};

async function downloadPdf(token: string, ref: string) {
  const res = await fetch(`${API_BASE}/api/v1/public/pdf`, { headers: { 'X-Invite-Token': token }, credentials: 'omit' });
  if (!res.ok) throw new Error('download failed');
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement('a'); a.href = url; a.download = `Move-in inspection ${ref}.pdf`; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

export function TenantForm() {
  const { token = '' } = useParams();
  const { lang, setLang } = useI18n();
  const t = tenantStrings(lang);
  const [inv, setInv] = useState<Invite | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [slow, setSlow] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    setError(null); setSlow(false);
    const timer = setTimeout(() => setSlow(true), 4000);
    api<Invite>('/api/v1/public/invitation', { invite: token, retries: 4 })
      .then((d) => {
        if (!live) return;
        if (!new URLSearchParams(window.location.search).get('lang') && !safeGet('pis_lang')) setLang(d.lang);
        setInv(d);
      })
      .catch((e: ApiError) => { if (live) setError(e); })
      .finally(() => clearTimeout(timer));
    return () => { live = false; clearTimeout(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, attempt]);

  if (error) return <Problem t={t} error={error} onRetry={error.status === 0 || error.status >= 500 ? () => setAttempt((n) => n + 1) : undefined} />;
  if (!inv) return <div className="py-16 text-center text-muted" role="status"><Spinner /><p className="mt-4">{slow ? t.waking : t.loading}</p></div>;
  if (inv.status !== 'INVITED') return <Done t={t} token={token} name={inv.name} reference={inv.reference} signedAt={inv.submittedAt} />;
  return <Form t={t} token={token} inv={inv} />;
}

const safeGet = (k: string) => { try { return window.localStorage.getItem(k); } catch { return null; } };

function Spinner() { return <span className="inline-block size-8 animate-spin rounded-full border-4 border-line border-t-brand" aria-hidden />; }

function Problem({ t, error, onRetry }: { t: TenantDict; error: ApiError; onRetry?: () => void }) {
  return (
    <section className="space-y-4 rounded-xl border border-line bg-white p-6">
      <h1 className="text-xl font-semibold">{t.errorTitle}</h1>
      <p>{t.errors[error.code] ?? error.message}</p>
      {onRetry && <button type="button" className="btn-primary" onClick={onRetry}>{t.tryAgain}</button>}
      <p className="text-sm text-muted">{t.contact} <a className="text-brand underline" href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a> · {COMPANY.phones.join(' · ')}</p>
    </section>
  );
}

function Done({ t, token, name, reference, signedAt, email, fresh }: { t: TenantDict; token: string; name: string; reference: string; signedAt: string | null; email?: string; fresh?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(false);
  const { lang } = useI18n();
  const when = signedAt ? new Date(signedAt).toLocaleString(lang === 'fr' ? 'fr-CA' : 'en-CA', { dateStyle: 'long', timeStyle: 'short', timeZone: 'America/Montreal' }) : '';
  return (
    <section className="space-y-4 rounded-xl border border-line bg-white p-6 text-center" aria-live="polite">
      <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-brand text-3xl text-white" aria-hidden>✓</div>
      <h1 className="text-2xl font-semibold">{fresh ? t.doneTitle(name.split(' ')[0] ?? name) : t.already}</h1>
      {fresh ? <p>{t.doneBody}</p> : when && <p>{t.alreadyOn(when)}</p>}
      {fresh && email && <p className="text-muted">{t.doneEmail(email)}</p>}
      <p className="text-sm text-muted">{t.ref}: <b className="font-mono text-ink">{reference}</b></p>
      <button type="button" className="btn-primary" disabled={busy} onClick={() => { setBusy(true); setErr(false); downloadPdf(token, reference).catch(() => setErr(true)).finally(() => setBusy(false)); }}>{t.download}</button>
      {err && <p className="text-sm text-red-700">{t.tryAgain}</p>}
    </section>
  );
}

function useUploader(token: string) {
  const ver = useRef(0);
  const listeners = useRef(new Set<() => void>());
  const up = useMemo(() => new Uploader(token, () => { ver.current++; listeners.current.forEach((l) => l()); }), [token]);
  const subscribe = useCallback((l: () => void) => { listeners.current.add(l); return () => listeners.current.delete(l); }, []);
  useSyncExternalStore(subscribe, () => ver.current);
  return up;
}

function Form({ t, token, inv }: { t: TenantDict; token: string; inv: Invite }) {
  const { lang } = useI18n();
  const up = useUploader(token);
  const sig = useRef<SignatureHandle>(null);
  const restoredDraft = useRef(Boolean(inv.draft));
  const [f, setF] = useState<Draft>(() => ({
    name: inv.draft?.name ?? inv.name, email: inv.draft?.email ?? inv.email, date: inv.draft?.date ?? today(),
    items: { ...blankItems(), ...(inv.draft?.items ?? {}) },
  }));
  const [agree, setAgree] = useState(false);
  const [hasSig, setHasSig] = useState(false);
  const [notice, setNotice] = useState('');
  const [missing, setMissing] = useState<string[]>([]);
  const [tried, setTried] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [recording, setRecording] = useState(false);
  const [saved, setSaved] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [done, setDone] = useState<{ reference: string; submittedAt: string } | null>(null);

  useEffect(() => {
    up.restore(inv.uploads.map((m) => ({
      key: m.id, kind: m.kind, itemKey: m.itemKey, file: null, name: m.name, size: m.size, mime: m.mime, status: 'done', sent: m.size,
      error: '', serverId: m.id, durationS: m.durationS, recorded: false, startedAt: 0, previewUrl: '',
    } satisfies Up)));
  }, [up, inv.uploads]);

  // Save answers to the server a moment after each change, so nothing is lost if the phone closes the page.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    setSaved('saving');
    const h = setTimeout(() => {
      api('/api/v1/public/draft', { method: 'PUT', invite: token, body: { draft: f }, retries: 1 })
        .then(() => setSaved('saved')).catch(() => setSaved('idle'));
    }, 1500);
    return () => clearTimeout(h);
  }, [f, token]);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (up.busy || submitting) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [up, submitting]);

  const setItem = (k: string, p: Partial<ItemAns>) => setF((s) => ({ ...s, items: { ...s.items, [k]: { ...s.items[k]!, ...p } } }));
  const L = inv.limits;

  const addFiles = (list: FileList | File[], kind: UpKind, itemKey = '', meta: { durationS?: number; recorded?: boolean } = {}) => {
    setNotice('');
    for (const file of Array.from(list)) {
      const k = kindOf(file);
      if (!k) { setNotice(t.notMedia); continue; }
      if (kind === 'walkthrough' && k !== 'video') { setNotice(t.notVideo); continue; }
      const maxMb = k === 'video' ? (meta.recorded ? L.recordingMb : L.videoMb) : L.attachmentMb;
      if (file.size > maxMb * 1024 * 1024) { setNotice(t.tooBig(maxMb)); continue; }
      const ext = (file.name.split('.').pop() ?? '').toLowerCase();
      const mime = file.type || ALLOWED_EXT[ext] || '';
      const key = crypto.randomUUID();
      const previewUrl = URL.createObjectURL(file);
      up.add({ key, kind, itemKey, file, name: file.name || 'file.' + (k === 'video' ? 'mp4' : 'jpg'), size: file.size, mime, durationS: meta.durationS ?? null, recorded: !!meta.recorded, previewUrl });
      if (k === 'video' && meta.durationS === undefined) void probeDuration(previewUrl).then((d) => up.setDuration(key, d));
    }
  };

  const items = up.items;
  const walk = items.filter((u) => u.kind === 'walkthrough');
  const walkDone = walk.filter((u) => u.status === 'done');
  const walkKnown = walkDone.length > 0 && walkDone.every((u) => typeof u.durationS === 'number');
  const walkSecs = walkDone.reduce((s, u) => s + (u.durationS ?? 0), 0);
  const walkShort = walkKnown && walkSecs < L.minVideoSeconds;
  const signOpen = walkDone.length > 0;
  const itemLabel = (k: string) => ITEMS.find((i) => i.key === k)?.[lang] ?? k;
  const maintCount = ITEMS.filter((i) => f.items[i.key]?.condition === 'maint').length;

  const computeMissing = () => {
    const m: string[] = [];
    if (!f.name.trim()) m.push(t.mName);
    if (!emailOk(f.email)) m.push(t.mEmail);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f.date)) m.push(t.mDate);
    for (const i of ITEMS) {
      const a = f.items[i.key]!;
      if (!a.condition) m.push(t.mCond(i[lang]));
      else if (a.condition === 'maint' && !a.comment.trim()) m.push(t.mComment(i[lang]));
    }
    if (!walkDone.length && !walk.some((u) => u.status !== 'failed')) m.push(t.mVideo);
    if (walkShort) m.push(t.mShort);
    if (items.some((u) => u.status === 'failed')) m.push(t.mFailed);
    if (!agree) m.push(t.mAgree);
    if (!hasSig) m.push(t.mSig);
    return m;
  };

  const submit = async () => {
    setTried(true); setSubmitError('');
    const m = computeMissing();
    setMissing(m);
    if (m.length) { document.getElementById('missing')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    setSubmitting(true);
    try {
      while (up.busy) await new Promise((r) => setTimeout(r, 500)); // finish uploads first
      if (items.some((u) => u.status === 'failed') || up.items.some((u) => u.status === 'failed')) { setMissing([t.mFailed]); return; }
      const body = {
        name: f.name, email: f.email, address: inv.address, lang, inspectionDate: f.date, agree,
        items: Object.fromEntries(ITEMS.map((i) => [i.key, f.items[i.key]])), signature: sig.current?.toPng(),
      };
      const r = await api<{ reference: string; submittedAt: string }>('/api/v1/public/submit', { method: 'POST', invite: token, body, timeoutMs: 120_000, retries: 2 });
      setDone(r);
      window.scrollTo({ top: 0 });
    } catch (e) {
      const err = e as ApiError;
      if (err.fields?.length) {
        const map: Record<string, string> = { name: t.mName, email: t.mEmail, inspectionDate: t.mDate, agree: t.mAgree, signature: t.mSig, walkthrough: t.mVideo };
        setMissing(err.fields.map((x) => map[x] ?? (x.endsWith('.comment') ? t.mComment(itemLabel(x.split('.')[1]!)) : x.startsWith('items.') ? t.mCond(itemLabel(x.split('.')[1]!)) : x)));
      }
      setSubmitError(t.errors[err.code] ?? err.message);
    } finally { setSubmitting(false); }
  };

  useEffect(() => { if (tried) setMissing(computeMissing()); /* live update after first try */ // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [f, agree, hasSig, items, tried]);

  if (done) return <Done t={t} token={token} name={f.name} reference={done.reference} signedAt={done.submittedAt} email={f.email} fresh />;

  const sec = 'scroll-mt-20 space-y-4 rounded-xl border border-line bg-white p-5';
  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">{t.title}</h1>
        <p className="text-muted">{t.lead}</p>
        <p className="text-sm text-muted">{t.ref}: <span className="font-mono text-ink">{inv.reference}</span>{saved !== 'idle' && <span className="ml-3" aria-live="polite">{saved === 'saved' ? '✓ ' + t.saved : '…'}</span>}</p>
        {restoredDraft.current && <p className="rounded-lg bg-brand/10 px-3 py-2 text-sm">{t.restored}</p>}
      </div>

      <nav className="sticky top-0 z-10 -mx-4 flex gap-1 overflow-x-auto border-b border-line bg-paper/95 px-4 py-2 backdrop-blur" aria-label="Steps">
        {t.steps.map((s, i) => <a key={s} href={`#step${i + 1}`} className="whitespace-nowrap rounded-full border border-line bg-white px-3 py-1 text-sm">{i + 1}. {s}</a>)}
      </nav>

      <section id="step1" className={sec}>
        <h2 className="text-lg font-semibold">1. {t.s1}</h2>
        <Field label={t.name} hint={t.nameHint} invalid={tried && !f.name.trim()}>
          <input className="input" value={f.name} autoComplete="name" maxLength={LIMITS.maxNameChars} onChange={(e) => setF({ ...f, name: e.target.value })} />
        </Field>
        <Field label={t.email} hint={t.emailHint} invalid={tried && !emailOk(f.email)}>
          <input className="input" type="email" inputMode="email" autoComplete="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
        </Field>
        <Field label={t.address} hint={t.addressLocked}>
          <input className="input bg-paper" value={inv.address} readOnly />
        </Field>
        <Field label={t.date} invalid={tried && !f.date}>
          <input className="input" type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
        </Field>
      </section>

      <section id="step2" className={sec}>
        <h2 className="text-lg font-semibold">2. {t.s2}</h2>
        <p className="text-sm text-muted">{t.s2hint}</p>
        <ul className="divide-y divide-line">
          {ITEMS.map((it) => {
            const a = f.items[it.key]!;
            const bad = tried && (!a.condition || (a.condition === 'maint' && !a.comment.trim()));
            return (
              <li key={it.key} className="space-y-2 py-4" data-item={it.key}>
                <fieldset>
                  <legend className={`mb-2 font-medium ${bad ? 'text-red-700' : ''}`}>{it[lang]}</legend>
                  <div className="grid grid-cols-3 gap-2">
                    {CONDITION_KEYS.map((c) => (
                      <label key={c} className={`flex cursor-pointer items-center justify-center rounded-lg border px-2 py-2.5 text-center text-sm font-medium has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-brand ${a.condition === c ? (c === 'maint' ? 'border-amber-600 bg-amber-50 text-amber-900' : 'border-brand bg-brand text-white') : 'border-line bg-white'}`}>
                        <input type="radio" className="sr-only" name={'c_' + it.key} value={c} checked={a.condition === c} onChange={() => setItem(it.key, { condition: c })} />
                        {CONDITIONS[c][lang]}
                      </label>
                    ))}
                  </div>
                </fieldset>
                {a.condition && (
                  <label className="block">
                    <span className="sr-only">{it[lang]}: </span>
                    <textarea className={`input min-h-16 ${tried && a.condition === 'maint' && !a.comment.trim() ? 'border-red-600' : ''}`} rows={2} maxLength={LIMITS.maxCommentChars}
                      placeholder={a.condition === 'maint' ? t.commentReq : t.commentOpt} value={a.comment} onChange={(e) => setItem(it.key, { comment: e.target.value })} />
                  </label>
                )}
                <UploadList t={t} items={items.filter((u) => u.kind === 'item' && u.itemKey === it.key)} up={up} />
                <FilePick label={t.addMedia} accept="image/*,video/*" multiple onFiles={(fl) => addFiles(fl, 'item', it.key as ItemKey)} small />
              </li>
            );
          })}
        </ul>
      </section>

      <section id="step3" className={sec}>
        <h2 className="flex items-center gap-2 text-lg font-semibold">3. {t.s3} <span className="rounded bg-amber-100 px-1.5 py-0.5 text-xs font-medium text-amber-900">{t.required}</span></h2>
        <p className="text-sm">{t.s3hint}</p>
        <ul className="list-disc space-y-1 pl-5 text-sm text-muted">{t.tips.map((x) => <li key={x}>{x}</li>)}</ul>
        <UploadList t={t} items={walk} up={up} />
        {walkShort && <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">{t.tooShort(Math.round(walkSecs), L.minVideoSeconds)}</p>}
        <div className="flex flex-col gap-2 sm:flex-row">
          {canRecord() && (
            <button type="button" className="btn-primary flex-1" onClick={() => setRecording(true)}>
              {t.recBtn} <span className="ml-1 rounded bg-white/20 px-1.5 text-xs">{t.recFaster}</span>
            </button>
          )}
          <FilePick label={walk.length ? t.addClip : t.record} accept="video/*" onFiles={(fl) => addFiles(fl, 'walkthrough')} />
        </div>

        <div className="border-t border-line pt-4">
          <h3 className="font-medium">{t.other} <span className="text-sm font-normal text-muted">({t.optional})</span></h3>
          <p className="mb-2 text-sm text-muted">{t.otherHint}</p>
          <UploadList t={t} items={items.filter((u) => u.kind === 'other')} up={up} />
          <FilePick label={t.addOther} accept="image/*,video/*" multiple onFiles={(fl) => addFiles(fl, 'other')} small />
        </div>
        {notice && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">{notice}</p>}
        {up.busy && <p className="text-sm text-muted">{t.keepOpen}</p>}
      </section>

      <section id="step4" className={sec}>
        <h2 className="text-lg font-semibold">4. {t.s4}</h2>
        {!signOpen ? (
          <div className="space-y-3 rounded-lg bg-paper p-4 text-sm">
            <p>{t.locked}</p>
            <a href="#step3" className="font-medium text-brand underline">{t.goVideo}</a>
          </div>
        ) : (
          <>
            <p>{t.intro(f.name || '…', inv.address)}</p>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead><tr className="border-b border-line text-muted"><th className="py-1.5 pr-2 font-medium">{t.item}</th><th className="py-1.5 pr-2 font-medium">{t.condition}</th><th className="py-1.5 font-medium">{t.comments}</th></tr></thead>
                <tbody>
                  {ITEMS.map((it) => { const a = f.items[it.key]!; return (
                    <tr key={it.key} className="border-b border-line align-top"><td className="py-1.5 pr-2">{it[lang]}</td><td className={`py-1.5 pr-2 ${a.condition === 'maint' ? 'font-semibold text-amber-800' : ''}`}>{a.condition ? CONDITIONS[a.condition][lang] : '—'}</td><td className="py-1.5 break-words">{a.comment}</td></tr>
                  ); })}
                </tbody>
              </table>
            </div>
            <p className="text-sm font-medium">{maintCount ? t.summaryMaint(maintCount) : t.summaryOk}</p>
            <p className="text-sm">{t.confirm}</p>
            <label className={`flex items-start gap-3 rounded-lg border p-3 ${tried && !agree ? 'border-red-600' : 'border-line'}`}>
              <input type="checkbox" className="mt-1 size-5 accent-brand" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
              <span>{t.agree}</span>
            </label>
            <p className="text-sm text-muted">{t.esign}</p>
            <SignaturePad ref={sig} label={t.signHere} clearLabel={t.clear} onChange={setHasSig} invalid={tried && !hasSig} />
          </>
        )}
        {missing.length > 0 && (
          <div id="missing" className="rounded-lg border border-red-300 bg-red-50 p-4 text-sm text-red-900" role="alert">
            <p className="font-semibold">{t.missingTitle}</p>
            <ul className="mt-1 list-disc pl-5">{missing.map((m) => <li key={m}>{m}</li>)}</ul>
          </div>
        )}
        {submitError && !missing.length && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">{submitError}</p>}
        <button type="button" className="btn-primary w-full py-3.5 text-base" disabled={submitting} onClick={() => void submit()}>
          {submitting ? (up.busy ? t.waitUploads : t.submitting) : t.submit}
        </button>
      </section>

      {recording && (
        <Recorder t={t} maxMb={L.recordingMb} onClose={() => setRecording(false)}
          onDone={(file, secs) => { setRecording(false); addFiles([file], 'walkthrough', '', { durationS: Math.round(secs), recorded: true }); }} />
      )}
    </div>
  );
}

function Field({ label, hint, invalid, children }: { label: string; hint?: string; invalid?: boolean; children: React.ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className={`block text-sm font-medium ${invalid ? 'text-red-700' : ''}`}>{label}</span>
      {children}
      {hint && <span className="block text-xs text-muted">{hint}</span>}
    </label>
  );
}

function FilePick({ label, accept, multiple, onFiles, small }: { label: string; accept: string; multiple?: boolean; onFiles: (f: FileList) => void; small?: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <>
      <button type="button" className={small ? 'text-sm font-medium text-brand underline underline-offset-2' : 'btn-secondary flex-1'} onClick={() => ref.current?.click()}>{small ? '+ ' : ''}{label}</button>
      <input ref={ref} type="file" hidden accept={accept} multiple={multiple} onChange={(e) => { if (e.target.files?.length) onFiles(e.target.files); e.target.value = ''; }} />
    </>
  );
}

function UploadList({ t, items, up }: { t: TenantDict; items: Up[]; up: Uploader }) {
  if (!items.length) return null;
  return (
    <ul className="space-y-2">
      {items.map((u) => {
        const pct = u.size ? Math.min(100, Math.round((u.sent / u.size) * 100)) : 0;
        const el = (Date.now() - u.startedAt) / 1000;
        const rate = u.sent > 0 && el > 2 ? u.sent / el : 0;
        const mins = rate ? Math.ceil((u.size - u.sent) / rate / 60) : 0;
        const img = u.previewUrl && u.mime.startsWith('image/');
        return (
          <li key={u.key} className="flex items-center gap-3 rounded-lg border border-line p-2.5 text-sm">
            {img ? <img src={u.previewUrl} alt="" className="size-11 shrink-0 rounded object-cover" /> : <span className="flex size-11 shrink-0 items-center justify-center rounded bg-paper text-lg" aria-hidden>{u.mime.startsWith('video/') ? '🎬' : '🖼️'}</span>}
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{u.name}</p>
              <p className={`text-xs ${u.status === 'failed' ? 'text-red-700' : u.status === 'done' ? 'text-brand' : 'text-muted'}`}>
                {u.status === 'done' && <>✓ {t.uploaded} · {fmtBytes(u.size)}{u.durationS ? ' · ' + fmtDur(u.durationS) : ''}</>}
                {u.status === 'queued' && t.queued}
                {u.status === 'uploading' && <>{t.uploading} {pct}% · {fmtBytes(u.size)}{mins ? ' · ' + t.minLeft(mins) : ''}</>}
                {u.status === 'failed' && <>{t.failed}: {u.error}</>}
              </p>
              {u.status === 'uploading' && <div className="mt-1 h-1.5 overflow-hidden rounded bg-line" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><div className="h-full bg-brand transition-[width]" style={{ width: pct + '%' }} /></div>}
            </div>
            {u.status === 'failed' && u.file && <button type="button" className="font-medium text-brand underline" onClick={() => up.retry(u.key)}>{t.retry}</button>}
            <button type="button" className="text-muted underline" onClick={() => void up.remove(u.key)}>{t.remove}</button>
          </li>
        );
      })}
    </ul>
  );
}
