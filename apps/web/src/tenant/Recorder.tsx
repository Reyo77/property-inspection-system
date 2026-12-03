import { useEffect, useRef, useState } from 'react';
import { fmtBytes, fmtDur } from '../lib/api';
import type { TenantDict } from './strings';

export const canRecord = () =>
  typeof window !== 'undefined' && 'MediaRecorder' in window && !!navigator.mediaDevices?.getUserMedia && window.isSecureContext !== false;

function pickMime() {
  const list = ['video/mp4;codecs=avc1,mp4a', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
  for (const m of list) { try { if (MediaRecorder.isTypeSupported(m)) return m; } catch { /* ignore */ } }
  return '';
}

/** Full-screen camera recorder. Hands back a file plus its exact length. */
export function Recorder({ t, maxMb, onDone, onClose }: { t: TenantDict; maxMb: number; onDone: (f: File, seconds: number) => void; onClose: () => void }) {
  const live = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const rec = useRef<MediaRecorder | null>(null);
  const parts = useRef<Blob[]>([]);
  const started = useRef(0);
  const [facing, setFacing] = useState<'environment' | 'user'>('environment');
  const [state, setState] = useState<'opening' | 'ready' | 'recording' | 'review' | 'denied'>('opening');
  const [secs, setSecs] = useState(0);
  const [bytes, setBytes] = useState(0);
  const [result, setResult] = useState<{ file: File; url: string; secs: number } | null>(null);

  useEffect(() => {
    let cancelled = false;
    setState('opening');
    navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30, max: 30 } }, audio: true })
      .then((s) => {
        if (cancelled) { s.getTracks().forEach((x) => x.stop()); return; }
        stream.current = s;
        if (live.current) { live.current.srcObject = s; void live.current.play().catch(() => undefined); }
        setState('ready');
      })
      .catch(() => { if (!cancelled) setState('denied'); });
    return () => { cancelled = true; stream.current?.getTracks().forEach((x) => x.stop()); stream.current = null; };
  }, [facing]);

  useEffect(() => () => { if (result) URL.revokeObjectURL(result.url); }, [result]);

  useEffect(() => {
    if (state !== 'recording') return;
    const i = setInterval(() => setSecs((Date.now() - started.current) / 1000), 250);
    return () => clearInterval(i);
  }, [state]);

  const start = () => {
    if (!stream.current) return;
    const mime = pickMime();
    let r: MediaRecorder;
    try { r = new MediaRecorder(stream.current, { ...(mime ? { mimeType: mime } : {}), videoBitsPerSecond: 2_500_000, audioBitsPerSecond: 64_000 }); }
    catch { try { r = new MediaRecorder(stream.current); } catch { setState('denied'); return; } }
    parts.current = []; setBytes(0); setSecs(0);
    const limit = maxMb * 1024 * 1024 * 0.97;
    r.ondataavailable = (e) => {
      if (!e.data.size) return;
      parts.current.push(e.data);
      const total = parts.current.reduce((s, b) => s + b.size, 0);
      setBytes(total);
      if (total >= limit && r.state === 'recording') r.stop();
    };
    r.onstop = () => {
      const type = (r.mimeType || parts.current[0]?.type || 'video/webm').split(';')[0]!;
      const ext = type.includes('mp4') ? 'mp4' : 'webm';
      const blob = new Blob(parts.current, { type });
      const s = (Date.now() - started.current) / 1000;
      const file = new File([blob], `Walkthrough recording.${ext}`, { type });
      setResult({ file, url: URL.createObjectURL(blob), secs: s });
      setState('review');
    };
    rec.current = r;
    started.current = Date.now();
    r.start(1000);
    setState('recording');
  };
  const stop = () => { if (rec.current?.state === 'recording') rec.current.stop(); };
  const close = () => { if (rec.current?.state === 'recording') { rec.current.onstop = null; rec.current.stop(); } onClose(); };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black text-white" role="dialog" aria-modal="true" aria-label={t.recBtn}>
      <div className="flex items-center justify-between gap-2 p-3 text-sm">
        <button type="button" onClick={close} className="rounded-md bg-white/15 px-3 py-2">{t.recClose}</button>
        {state === 'recording' && <span className="font-mono" aria-live="polite"><span className="mr-2 inline-block size-2.5 animate-pulse rounded-full bg-red-500" />{fmtDur(secs)} · {fmtBytes(bytes)}</span>}
        {(state === 'ready') && <button type="button" onClick={() => setFacing(facing === 'environment' ? 'user' : 'environment')} className="rounded-md bg-white/15 px-3 py-2">{t.recFlip}</button>}
      </div>
      <div className="relative flex-1 overflow-hidden">
        <video ref={live} muted playsInline autoPlay className={state === 'review' ? 'hidden' : 'size-full object-contain'} />
        {state === 'review' && result && <video src={result.url} controls playsInline className="size-full object-contain" />}
        {state === 'opening' && <p className="absolute inset-0 flex items-center justify-center p-6 text-center">{t.recStarting}</p>}
        {state === 'denied' && <p className="absolute inset-0 flex items-center justify-center p-6 text-center">{t.recDenied}</p>}
      </div>
      <div className="p-4 text-center">
        {state === 'ready' && <p className="mb-3 text-sm text-white/80">{t.recHint} {t.recMax(maxMb)}</p>}
        {(state === 'ready' || state === 'recording') && (
          <button type="button" onClick={state === 'ready' ? start : stop} aria-label={state === 'ready' ? t.recStart : t.recStop}
            className="mx-auto flex size-18 items-center justify-center rounded-full border-4 border-white">
            <span className={state === 'recording' ? 'size-7 rounded-md bg-red-600' : 'size-13 rounded-full bg-red-600'} />
          </button>
        )}
        {state === 'review' && result && (
          <div className="flex justify-center gap-3">
            <button type="button" className="rounded-lg bg-white/15 px-4 py-3" onClick={() => { setResult(null); setState('ready'); }}>{t.recAgain}</button>
            <button type="button" className="rounded-lg bg-brand px-4 py-3 font-semibold" onClick={() => onDone(result.file, result.secs)}>{t.recUse} ({fmtDur(result.secs)})</button>
          </div>
        )}
      </div>
    </div>
  );
}
