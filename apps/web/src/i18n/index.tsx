import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { en } from './en';
import { fr } from './fr';

export type Lang = 'en' | 'fr';
export type Dict = typeof en;
const dicts: Record<Lang, Dict> = { en, fr };
const KEY = 'pis_lang'; // only the language choice is stored, never personal data

function initial(): Lang {
  try {
    const q = new URLSearchParams(window.location.search).get('lang');
    if (q === 'en' || q === 'fr') return q;
    const s = window.localStorage.getItem(KEY);
    if (s === 'en' || s === 'fr') return s;
  } catch { /* storage blocked */ }
  return navigator.language?.toLowerCase().startsWith('fr') ? 'fr' : 'en';
}

const Ctx = createContext<{ lang: Lang; t: Dict; setLang: (l: Lang) => void } | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initial);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  const value = useMemo(() => ({
    lang,
    t: dicts[lang],
    setLang: (l: Lang) => { setLangState(l); try { window.localStorage.setItem(KEY, l); } catch { /* ignore */ } },
  }), [lang]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useI18n() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useI18n outside provider');
  return v;
}
