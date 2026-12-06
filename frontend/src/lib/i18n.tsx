import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { STRINGS, type Lang, type StringKey } from './strings';

/**
 * Language for the storefront chrome.
 *
 * Two decisions worth keeping:
 * 1. The choice lives in `localStorage`, not in the URL. The site is a single
 *    React app and the language is a preference, not a resource — a `?lang=km`
 *    would fork every link the cart, the router and the staff panel produce.
 * 2. `<html lang>` is kept in sync. It drives the font stack (Khmer falls
 *    through to Noto Sans Khmer, already imported in theme.css) and it is what a
 *    screen reader uses to pick a voice — the accessibility part matters more
 *    than the typography.
 */

const KEY = 'sushichef.lang';

type Ctx = {
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: (key: StringKey) => string;
};

const LanguageContext = createContext<Ctx | null>(null);

function storedLang(): Lang {
  try {
    return localStorage.getItem(KEY) === 'km' ? 'km' : 'en';
  } catch {
    // Private mode / storage disabled: fall back rather than throw on boot.
    return 'en';
  }
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(storedLang);

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      localStorage.setItem(KEY, lang);
    } catch {
      // Remembering the choice is a nicety; failing to store it must not break.
    }
  }, [lang]);

  const setLang = useCallback((next: Lang) => setLangState(next), []);
  // Falling back to English keeps a key that only exists in one dictionary from
  // rendering as blank or as `undefined` on screen.
  const t = useCallback(
    (key: StringKey) => STRINGS[lang][key] ?? STRINGS.en[key],
    [lang],
  );
  const value = useMemo(() => ({ lang, setLang, t }), [lang, setLang, t]);

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useI18n(): Ctx {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useI18n must be used inside <LanguageProvider>');
  return ctx;
}
