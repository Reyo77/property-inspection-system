import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';

export type SignatureHandle = { toPng: () => string | null; clear: () => void };

/** Finger / mouse signature box. Exports a transparent PNG of the strokes only. */
export const SignaturePad = forwardRef<SignatureHandle, { label: string; clearLabel: string; onChange?: (hasInk: boolean) => void; invalid?: boolean }>(
  function SignaturePad({ label, clearLabel, onChange, invalid }, ref) {
    const canvas = useRef<HTMLCanvasElement>(null);
    const ink = useRef(0);
    const [has, setHas] = useState(false);

    useEffect(() => {
      const c = canvas.current!;
      const fit = () => {
        const r = c.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2.5);
        if (!r.width) return;
        const prev = ink.current ? c.toDataURL() : null;
        c.width = Math.round(r.width * dpr); c.height = Math.round(r.height * dpr);
        const g = c.getContext('2d')!;
        g.setTransform(dpr, 0, 0, dpr, 0, 0); g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = 2.4; g.strokeStyle = '#111';
        if (prev) { const img = new Image(); img.onload = () => g.drawImage(img, 0, 0, r.width, r.height); img.src = prev; }
      };
      fit();
      const ro = new ResizeObserver(fit); ro.observe(c);
      return () => ro.disconnect();
    }, []);

    useImperativeHandle(ref, () => ({
      toPng: () => (ink.current > 8 ? canvas.current!.toDataURL('image/png') : null),
      clear: () => { const c = canvas.current!; c.getContext('2d')!.clearRect(0, 0, c.width, c.height); ink.current = 0; setHas(false); onChange?.(false); },
    }));

    const last = useRef<{ x: number; y: number } | null>(null);
    const pos = (e: React.PointerEvent) => { const r = canvas.current!.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    return (
      <div>
        <div className={`relative rounded-lg border-2 border-dashed bg-white ${invalid ? 'border-red-600' : 'border-line'}`}>
          <canvas ref={canvas} aria-label={label} role="img" className="block h-44 w-full touch-none cursor-crosshair"
            onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); last.current = pos(e); }}
            onPointerMove={(e) => {
              if (!last.current) return;
              const p = pos(e), g = canvas.current!.getContext('2d')!;
              g.beginPath(); g.moveTo(last.current.x, last.current.y); g.lineTo(p.x, p.y); g.stroke();
              ink.current += Math.hypot(p.x - last.current.x, p.y - last.current.y); last.current = p;
              if (!has && ink.current > 8) { setHas(true); onChange?.(true); }
            }}
            onPointerUp={() => { last.current = null; }} onPointerCancel={() => { last.current = null; }} />
          {!has && <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-muted">{label}</span>}
        </div>
        <button type="button" className="mt-2 text-sm font-medium text-brand underline" onClick={() => { const c = canvas.current!; c.getContext('2d')!.clearRect(0, 0, c.width, c.height); ink.current = 0; setHas(false); onChange?.(false); }}>{clearLabel}</button>
      </div>
    );
  });
