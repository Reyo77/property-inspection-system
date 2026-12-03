import { CONDITIONS, ITEMS, type Condition } from '@pis/shared';
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Link, Navigate, Outlet, Route, Routes, useLocation, useNavigate, useParams, useSearchParams } from 'react-router';
import { SignaturePad, type SignatureHandle } from '../components/SignaturePad';
import { API_BASE, ApiError, api, fmtBytes, fmtDur } from '../lib/api';

type Me = { email: string; name: string; csrf: string };
type Summary = {
  id: string; reference: string; status: string; lang: string; name: string; email: string; address: string; createdAt: string;
  openedAt: string | null; submittedAt: string | null; countersignedAt: string | null; inviteExpiresAt: string; videos: number; photos: number; bytes: number;
  emailStatus: string; archivedAt: string | null;
};
type Detail = Summary & {
  landlordName: string | null; folderUrl: string | null; hasPdf: boolean;
  media: { id: string; kind: string; itemKey: string; name: string; size: number; durationS: number | null; mime: string; driveUrl: string }[];
  answers: { inspectionDate: string; items: Record<string, { condition: string; comment: string }>; tenant: { name: string; email: string } } | null;
  emails: { id: string; kind: string; recipient: string; status: string; attempts: number; lastError: string; at: string }[];
};
type Overview = { total: number; invited: number; submitted: number; completed: number; archived: number; emailsPending: number; emailsFailed: number; storage: { limit: number | null; usage: number } | null };

const MeCtx = createContext<Me | null>(null);
const useMe = () => useContext(MeCtx)!;
const STATUS: Record<string, { label: string; cls: string }> = {
  INVITED: { label: 'Waiting for tenant', cls: 'bg-sky-100 text-sky-900' },
  SUBMITTED: { label: 'Needs your signature', cls: 'bg-amber-100 text-amber-900' },
  COMPLETED: { label: 'Signed by both', cls: 'bg-green-100 text-green-900' },
  ARCHIVED: { label: 'Archived', cls: 'bg-gray-200 text-gray-800' },
};
const when = (s: string | null) => (s ? new Date(s).toLocaleString('en-CA', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Montreal' }) : '—');
const Badge = ({ s }: { s: string }) => <span className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS[s]?.cls ?? ''}`}>{STATUS[s]?.label ?? s}</span>;

export function AdminApp() {
  return (
    <Routes>
      <Route path="login" element={<Login />} />
      <Route element={<Guard />}>
        <Route index element={<Dashboard />} />
        <Route path="inspections/:id" element={<InspectionPage />} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Route>
    </Routes>
  );
}

function Shell({ children, me }: { children: React.ReactNode; me?: Me | null }) {
  const nav = useNavigate();
  return (
    <div className="min-h-dvh">
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
          <Link to="/admin" className="flex items-center gap-3"><img src="/logo.png" alt="B. Chanda Realty Inc" className="h-8 w-auto" /><span className="hidden text-sm font-semibold text-muted sm:inline">Inspections</span></Link>
          {me && (
            <div className="flex items-center gap-3 text-sm">
              <span className="hidden text-muted sm:inline">{me.email}</span>
              <button type="button" className="rounded-md border border-line px-2.5 py-1.5" onClick={() => { void api('/api/v1/auth/logout', { method: 'POST', csrf: me.csrf }).finally(() => nav('/admin/login')); }}>Sign out</button>
            </div>
          )}
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-6">{children}</main>
    </div>
  );
}

function Guard() {
  const [me, setMe] = useState<Me | null | 'out'>(null);
  const loc = useLocation();
  useEffect(() => { api<Me>('/api/v1/auth/me').then(setMe).catch(() => setMe('out')); }, []);
  if (me === 'out') return <Navigate to={`/admin/login?next=${encodeURIComponent(loc.pathname)}`} replace />;
  if (!me) return <Shell><p className="py-16 text-center text-muted" role="status">Loading… (the server can take up to a minute to wake up)</p></Shell>;
  return <MeCtx.Provider value={me}><Shell me={me}><Outlet /></Shell></MeCtx.Provider>;
}

function Login() {
  const [q] = useSearchParams();
  const errors: Record<string, string> = {
    not_allowed: 'This Google account is not allowed. Sign in with saichandaconsult@gmail.com (or the owner account).',
    expired: 'The sign-in took too long or was interrupted. Please try again.', failed: 'Google sign-in failed. Please try again.',
    not_configured: 'Google sign-in is not set up on the server yet.',
  };
  const next = q.get('next') ?? '/admin';
  return (
    <Shell>
      <div className="mx-auto max-w-sm space-y-4 rounded-xl border border-line bg-white p-6 text-center">
        <h1 className="text-xl font-semibold">Admin sign-in</h1>
        <p className="text-sm text-muted">Move-in inspections for B. Chanda Realty Inc.</p>
        {q.get('error') && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">{errors[q.get('error')!] ?? errors.failed}</p>}
        <a className="btn-primary w-full" href={`${API_BASE}/api/v1/auth/google?next=${encodeURIComponent(next)}`}>Sign in with Google</a>
      </div>
    </Shell>
  );
}

function useLoad<T>(path: string) {
  const [data, setData] = useState<T | null>(null);
  const [err, setErr] = useState('');
  const load = useCallback(() => { setErr(''); api<T>(path).then(setData).catch((e: ApiError) => setErr(e.message)); }, [path]);
  useEffect(load, [load]);
  return { data, err, reload: load };
}

function Dashboard() {
  const ov = useLoad<Overview>('/api/v1/admin/overview');
  const list = useLoad<Summary[]>('/api/v1/admin/inspections');
  const [filter, setFilter] = useState('ACTIVE');
  const [q, setQ] = useState('');
  const rows = (list.data ?? []).filter((r) => (filter === 'ACTIVE' ? r.status !== 'ARCHIVED' : filter === 'ALL' ? true : r.status === filter))
    .filter((r) => !q.trim() || [r.reference, r.name, r.email, r.address].join(' ').toLowerCase().includes(q.trim().toLowerCase()));
  const o = ov.data;
  const used = o?.storage?.limit ? o.storage.usage / o.storage.limit : 0;
  return (
    <div className="space-y-6">
      <NewInvite onCreated={() => { list.reload(); ov.reload(); }} />
      {o && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label="Waiting for tenant" value={o.invited} />
          <Stat label="Needs your signature" value={o.submitted} strong={o.submitted > 0} />
          <Stat label="Signed by both" value={o.completed} />
          <div className="rounded-xl border border-line bg-white p-4">
            <p className="text-xs text-muted">Google storage</p>
            {o.storage?.limit ? <>
              <p className="mt-1 font-semibold">{fmtBytes(o.storage.usage)} / {fmtBytes(o.storage.limit)}</p>
              <div className="mt-2 h-1.5 overflow-hidden rounded bg-line"><div className={`h-full ${used > 0.85 ? 'bg-red-600' : 'bg-brand'}`} style={{ width: Math.min(100, used * 100) + '%' }} /></div>
            </> : <p className="mt-1 font-semibold">{o.storage ? fmtBytes(o.storage.usage) + ' used' : '—'}</p>}
          </div>
        </div>
      )}
      {o && o.emailsFailed > 0 && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{o.emailsFailed} email(s) could not be sent. Open the inspection to retry.</p>}
      <section className="rounded-xl border border-line bg-white">
        <div className="flex flex-wrap items-center gap-2 border-b border-line p-3">
          {[['ACTIVE', 'Active'], ['SUBMITTED', 'Needs signature'], ['INVITED', 'Waiting'], ['COMPLETED', 'Signed'], ['ARCHIVED', 'Archived'], ['ALL', 'All']].map(([k, l]) => (
            <button key={k} type="button" onClick={() => setFilter(k!)} className={`rounded-full px-3 py-1 text-sm ${filter === k ? 'bg-brand text-white' : 'border border-line'}`}>{l}</button>
          ))}
          <input className="input ml-auto max-w-56 py-1.5 text-sm" placeholder="Search name, address, reference" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" />
        </div>
        {list.err && <p className="p-4 text-sm text-red-700">{list.err} <button type="button" className="underline" onClick={list.reload}>Retry</button></p>}
        {!list.data && !list.err && <p className="p-4 text-sm text-muted">Loading…</p>}
        {list.data && !rows.length && <p className="p-6 text-center text-sm text-muted">No inspections here yet.</p>}
        <ul className="divide-y divide-line">
          {rows.map((r) => (
            <li key={r.id}>
              <Link to={`/admin/inspections/${r.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 hover:bg-paper">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{r.name} <span className="font-mono text-xs text-muted">{r.reference}</span></span>
                  <span className="block truncate text-sm text-muted">{r.address}</span>
                </span>
                <span className="text-xs text-muted">{r.submittedAt ? 'Submitted ' + when(r.submittedAt) : 'Sent ' + when(r.createdAt)}{r.status === 'INVITED' && r.openedAt ? ' · opened' : ''}</span>
                <Badge s={r.status} />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

const Stat = ({ label, value, strong }: { label: string; value: number; strong?: boolean }) => (
  <div className={`rounded-xl border bg-white p-4 ${strong ? 'border-amber-400' : 'border-line'}`}><p className="text-xs text-muted">{label}</p><p className="mt-1 text-2xl font-semibold">{value}</p></div>
);

function LinkBox({ link, name, lang }: { link: string; name: string; lang: string }) {
  const [copied, setCopied] = useState(false);
  const msg = lang === 'fr'
    ? `Bonjour ${name}, voici votre lien personnel pour l'inspection d'emménagement de B. Chanda Realty Inc : ${link}`
    : `Hi ${name}, here is your personal move-in inspection link from B. Chanda Realty Inc: ${link}`;
  return (
    <div className="space-y-2 rounded-lg bg-paper p-3">
      <input className="input font-mono text-xs" readOnly value={link} onFocus={(e) => e.target.select()} aria-label="Tenant link" />
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-secondary py-2 text-sm" onClick={() => { void navigator.clipboard.writeText(link).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); }); }}>{copied ? 'Copied ✓' : 'Copy link'}</button>
        <a className="btn-secondary py-2 text-sm" href={`https://wa.me/?text=${encodeURIComponent(msg)}`} target="_blank" rel="noopener noreferrer">Send on WhatsApp</a>
        <a className="btn-secondary py-2 text-sm" href={`sms:?&body=${encodeURIComponent(msg)}`}>Text message</a>
      </div>
    </div>
  );
}

function NewInvite({ onCreated }: { onCreated: () => void }) {
  const me = useMe();
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ name: '', email: '', address: '', lang: 'en', sendEmail: true });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [made, setMade] = useState<{ link: string; reference: string; emailed: boolean; name: string; lang: string; email: string } | null>(null);
  const create = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErr('');
    try {
      const r = await api<{ link: string; reference: string; emailed: boolean }>('/api/v1/admin/invitations', { method: 'POST', csrf: me.csrf, body: { ...f, sendEmail: f.sendEmail && !!f.email.trim() } });
      setMade({ ...r, name: f.name, lang: f.lang, email: f.email });
      setF({ name: '', email: '', address: '', lang: f.lang, sendEmail: true });
      onCreated();
    } catch (x) { setErr((x as ApiError).message); } finally { setBusy(false); }
  };
  if (!open && !made) return <button type="button" className="btn-primary" onClick={() => setOpen(true)}>+ New inspection link</button>;
  return (
    <section className="space-y-4 rounded-xl border border-line bg-white p-5">
      {made ? (
        <div className="space-y-3">
          <h2 className="text-lg font-semibold">Link ready for {made.name} <span className="font-mono text-sm text-muted">{made.reference}</span></h2>
          <p className="text-sm">{made.emailed ? `✓ Emailed to ${made.email}.` : made.email ? '⚠ The email could not be sent right now; it will retry automatically. You can also send the link yourself:' : 'Send this link to the tenant:'}</p>
          <LinkBox link={made.link} name={made.name} lang={made.lang} />
          <div className="flex gap-2"><button type="button" className="btn-primary py-2 text-sm" onClick={() => setMade(null)}>Create another</button><button type="button" className="py-2 text-sm underline" onClick={() => { setMade(null); setOpen(false); }}>Done</button></div>
        </div>
      ) : (
        <form className="space-y-3" onSubmit={(e) => void create(e)}>
          <h2 className="text-lg font-semibold">New inspection link</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1"><span className="text-sm font-medium">Tenant name *</span><input className="input" required maxLength={120} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
            <label className="space-y-1"><span className="text-sm font-medium">Tenant email</span><input className="input" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
            <label className="space-y-1 sm:col-span-2"><span className="text-sm font-medium">Apartment address (with unit) *</span><input className="input" required maxLength={300} value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} /></label>
            <label className="space-y-1"><span className="text-sm font-medium">Form language</span>
              <select className="input" value={f.lang} onChange={(e) => setF({ ...f, lang: e.target.value })}><option value="en">English</option><option value="fr">Français</option></select></label>
            <label className="flex items-center gap-2 self-end pb-2.5"><input type="checkbox" className="size-5 accent-brand" checked={f.sendEmail} onChange={(e) => setF({ ...f, sendEmail: e.target.checked })} /><span className="text-sm">Email the link to the tenant</span></label>
          </div>
          {err && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">{err}</p>}
          <div className="flex gap-2"><button className="btn-primary" disabled={busy}>{busy ? 'Creating…' : 'Create link'}</button><button type="button" className="px-3 underline" onClick={() => setOpen(false)}>Cancel</button></div>
        </form>
      )}
    </section>
  );
}

function InspectionPage() {
  const { id = '' } = useParams();
  const me = useMe();
  const d = useLoad<Detail>(`/api/v1/admin/inspections/${id}`);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState('');
  const [newLink, setNewLink] = useState<string | null>(null);
  const act = async (label: string, path: string, body?: unknown) => {
    setBusy(label); setMsg('');
    try { const r = await api<Record<string, unknown>>(path, { method: 'POST', csrf: me.csrf, body: body ?? {} }); d.reload(); return r; }
    catch (e) { setMsg((e as ApiError).message); return null; } finally { setBusy(''); }
  };
  if (d.err) return <p className="text-red-700">{d.err} <Link to="/admin" className="underline">Back</Link></p>;
  if (!d.data) return <p className="text-muted">Loading…</p>;
  const x = d.data;
  const byItem = (k: string) => x.media.filter((m) => m.kind === 'item' && m.itemKey === k);
  return (
    <div className="space-y-5">
      <Link to="/admin" className="text-sm text-brand underline">← All inspections</Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">{x.name}</h1>
          <p className="text-muted">{x.address}</p>
          <p className="mt-1 text-sm text-muted"><span className="font-mono">{x.reference}</span> · {x.email || 'no email'} · {x.lang === 'fr' ? 'Français' : 'English'}</p>
        </div>
        <Badge s={x.status} />
      </div>
      {msg && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">{msg}</p>}

      <section className="grid gap-3 rounded-xl border border-line bg-white p-5 text-sm sm:grid-cols-4">
        <div><p className="text-muted">Link sent</p><p>{when(x.createdAt)}</p></div>
        <div><p className="text-muted">Opened</p><p>{when(x.openedAt)}</p></div>
        <div><p className="text-muted">Tenant signed</p><p>{when(x.submittedAt)}</p></div>
        <div><p className="text-muted">You signed</p><p>{when(x.countersignedAt)}{x.landlordName ? ' · ' + x.landlordName : ''}</p></div>
      </section>

      <div className="flex flex-wrap gap-2">
        {x.hasPdf && <a className="btn-primary py-2 text-sm" href={`${API_BASE}/api/v1/admin/inspections/${x.id}/pdf`}>Download signed PDF</a>}
        {x.folderUrl && <a className="btn-secondary py-2 text-sm" href={x.folderUrl} target="_blank" rel="noopener noreferrer">Open Drive folder</a>}
        {x.status === 'INVITED' && <button type="button" className="btn-secondary py-2 text-sm" disabled={!!busy} onClick={() => { void act('renew', `/api/v1/admin/inspections/${x.id}/renew-invite`, { sendEmail: false }).then((r) => r && setNewLink(String(r.link))); }}>New link (old one stops working)</button>}
        {x.status !== 'ARCHIVED'
          ? <button type="button" className="py-2 text-sm text-muted underline" disabled={!!busy} onClick={() => void act('archive', `/api/v1/admin/inspections/${x.id}/archive`)}>Archive</button>
          : <button type="button" className="py-2 text-sm underline" disabled={!!busy} onClick={() => void act('restore', `/api/v1/admin/inspections/${x.id}/restore`)}>Restore</button>}
      </div>
      {newLink && <LinkBox link={newLink} name={x.name} lang={x.lang} />}

      {x.status === 'SUBMITTED' && <Countersign id={x.id} onDone={d.reload} />}

      {x.answers && (
        <section className="rounded-xl border border-line bg-white p-5">
          <h2 className="mb-3 text-lg font-semibold">Answers <span className="text-sm font-normal text-muted">· inspection date {x.answers.inspectionDate}</span></h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead><tr className="border-b border-line text-muted"><th className="py-2 pr-3 font-medium">Item</th><th className="py-2 pr-3 font-medium">Condition</th><th className="py-2 pr-3 font-medium">Comments</th><th className="py-2 font-medium">Files</th></tr></thead>
              <tbody>
                {ITEMS.map((it) => { const a = x.answers!.items[it.key]; return (
                  <tr key={it.key} className="border-b border-line align-top">
                    <td className="py-2 pr-3">{it.en}</td>
                    <td className={`py-2 pr-3 ${a?.condition === 'maint' ? 'font-semibold text-amber-800' : ''}`}>{a?.condition && a.condition in CONDITIONS ? CONDITIONS[a.condition as Condition].en : '—'}</td>
                    <td className="py-2 pr-3 break-words">{a?.comment}</td>
                    <td className="py-2">{byItem(it.key).map((m) => <a key={m.id} href={m.driveUrl} target="_blank" rel="noopener noreferrer" className="mr-2 text-brand underline">{m.name}</a>)}</td>
                  </tr>
                ); })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {x.media.length > 0 && (
        <section className="rounded-xl border border-line bg-white p-5">
          <h2 className="mb-3 text-lg font-semibold">Videos and photos ({x.media.length})</h2>
          <ul className="divide-y divide-line text-sm">
            {x.media.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center gap-x-3 py-2">
                <a href={m.driveUrl} target="_blank" rel="noopener noreferrer" className="font-medium text-brand underline">{m.name}</a>
                <span className="text-muted">{fmtBytes(m.size)}{m.durationS ? ' · ' + fmtDur(m.durationS) : ''}{m.kind === 'walkthrough' ? ' · walkthrough' : ''}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {x.emails.length > 0 && (
        <section className="rounded-xl border border-line bg-white p-5">
          <h2 className="mb-3 text-lg font-semibold">Emails</h2>
          <ul className="divide-y divide-line text-sm">
            {x.emails.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
                <span className="font-medium">{({ invite: 'Link to tenant', tenant_copy: 'Copy to tenant', admin_notice: 'Notice to office', tenant_final: 'Final copy to tenant' } as Record<string, string>)[e.kind] ?? e.kind}</span>
                <span className="text-muted">{e.recipient}</span>
                <span className={e.status === 'SENT' ? 'text-brand' : e.status === 'FAILED' || e.status === 'DELIVERY_UNKNOWN' ? 'text-red-700' : 'text-muted'}>{e.status === 'SENT' ? '✓ Sent' : e.status.replace('_', ' ').toLowerCase()}</span>
                {e.status !== 'SENT' && <button type="button" className="ml-auto underline" disabled={!!busy} onClick={() => void act('email', `/api/v1/admin/emails/${e.id}/retry`)}>Send again</button>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function Countersign({ id, onDone }: { id: string; onDone: () => void }) {
  const me = useMe();
  const sig = useRef<SignatureHandle>(null);
  const [name, setName] = useState(me.name);
  const [has, setHas] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const go = async () => {
    const png = sig.current?.toPng();
    if (!name.trim() || !png) { setErr('Please type your name and sign in the box.'); return; }
    setBusy(true); setErr('');
    try { await api(`/api/v1/admin/inspections/${id}/countersign`, { method: 'POST', csrf: me.csrf, body: { landlordName: name, signature: png }, timeoutMs: 120_000 }); onDone(); }
    catch (e) { setErr((e as ApiError).message); } finally { setBusy(false); }
  };
  return (
    <section className="space-y-3 rounded-xl border-2 border-amber-300 bg-white p-5">
      <h2 className="text-lg font-semibold">Sign as landlord</h2>
      <p className="text-sm text-muted">Your signature is added to the tenant's signed form. The tenant then receives the final copy by email.</p>
      <label className="block max-w-sm space-y-1"><span className="text-sm font-medium">Your name</span><input className="input" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} /></label>
      <SignaturePad ref={sig} label="Sign here" clearLabel="Clear" onChange={setHas} />
      {err && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">{err}</p>}
      <button type="button" className="btn-primary" disabled={busy || !has} onClick={() => void go()}>{busy ? 'Signing…' : 'Sign and send final copy'}</button>
    </section>
  );
}
