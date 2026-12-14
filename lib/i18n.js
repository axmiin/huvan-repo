'use client';
import { createContext, useCallback, useContext } from 'react';
import { BN } from './bn';

// Interface language: 'en' (default) or 'bn'. Provided by Shell and remembered on the device only.
export const LANG_KEY = 'huvan-lang';
export const LangContext = createContext({ lang: 'en', setLang: () => {} });
export const useLang = () => useContext(LangContext);

// t('English text', { n: 3 }) -> the text in the chosen language, with {n}-style placeholders filled in.
export function useT() {
  const { lang } = useLang();
  return useCallback((s, vars) => {
    let out = lang === 'bn' ? (BN[s] ?? s) : s;
    if (vars) for (const k of Object.keys(vars)) out = out.split('{' + k + '}').join(String(vars[k]));
    return out;
  }, [lang]);
}
