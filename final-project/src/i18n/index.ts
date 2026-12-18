// Page texts live in en.json, ru.json and ky.json (same keys in each), so the admin panel can edit them.
// English is the reference: anything missing in Russian or Kyrgyz falls back to English,
// so a half-finished translation never breaks a page.
import en from './en.json';
import ruRaw from './ru.json';
import kyRaw from './ky.json';

export type Dict = typeof en;

const blank = (v: unknown): boolean =>
  typeof v === 'string' ? !v.trim() : Array.isArray(v) ? v.every(blank) : v && typeof v === 'object' ? Object.values(v).every(blank) : false;

function fill<T>(base: T, over: unknown): T {
  if (Array.isArray(base)) {
    if (!Array.isArray(over) || !over.length) return base;
    // list items left completely empty (say, a question added in the admin panel but not yet translated) are left out
    return over.map((o, i) => fill(base[i] ?? base[0], o)).filter((x) => !blank(x)) as T;
  }
  if (base && typeof base === 'object') {
    const src = over && typeof over === 'object' ? (over as Record<string, unknown>) : {};
    const out: Record<string, unknown> = {};
    for (const k of Object.keys(base as object)) out[k] = fill((base as Record<string, unknown>)[k], src[k]);
    return out as T;
  }
  // A text the language has (even an empty one, like the start of a title that begins with the emblem) is kept;
  // only a text it lacks altogether comes from English.
  if (typeof base === 'string') return (typeof over === 'string' ? over : base) as T;
  return (over ?? base) as T;
}

export const langs = ['ky', 'ru', 'en'] as const;
export type Lang = (typeof langs)[number];
export const defaultLang: Lang = 'ru';

const dicts: Record<Lang, Dict> = { en: fill(en, en), ru: fill(en, ruRaw), ky: fill(en, kyRaw) };
export const useT = (lang: Lang) => dicts[lang];

/** Pick the current language from a {en, ru, ky} object; an empty translation falls back to Russian, then English. */
export const loc = (v: Partial<Record<string, string>> | undefined, lang: Lang) =>
  v ? (v[lang] || '').trim() || (v.ru || '').trim() || (v.en || '').trim() || (v.ky || '').trim() : '';

export const htmlLang: Record<Lang, string> = { ky: 'ky', ru: 'ru', en: 'en' };
export const langCode: Record<Lang, string> = { ky: 'КР', ru: 'РУ', en: 'EN' };

/** Short labels for the languages a doctor speaks (the same everywhere on the site). */
export const spokenCode: Record<string, string> = { ky: 'KG', ru: 'RU', en: 'EN', de: 'DE', fr: 'FR', zh: '中文', tr: 'TR', ko: 'KO', es: 'ES', uz: 'UZ', kk: 'KZ', ar: 'AR' };
/** Each language's name in that language. */
export const spokenName: Record<string, string> = { ky: 'Кыргызча', ru: 'Русский', en: 'English', de: 'Deutsch', fr: 'Français', zh: '中文', tr: 'Türkçe', ko: '한국어', es: 'Español', uz: 'Oʻzbekcha', kk: 'Қазақша', ar: 'العربية' };
/** A hello in each language, for the greeting visuals. */
export const spokenHello: Record<string, string> = { ky: 'Саламатсызбы!', ru: 'Здравствуйте!', en: 'Hello!', de: 'Guten Tag!', fr: 'Bonjour !', zh: '你好！', tr: 'Merhaba!', ko: '안녕하세요!', es: '¡Hola!', uz: 'Assalomu alaykum!', kk: 'Сәлеметсіз бе!', ar: 'مرحبا' };

export const pages = ['', 'services', 'doctors', 'international', 'organisations', 'mobile-clinics', 'education', 'about', 'contact', 'book'] as const;
export type PageId = (typeof pages)[number];

/** Link to a page in a language, e.g. href('ru', 'services') -> /ru/services/ */
export const href = (lang: Lang, page: PageId | string = '') => `/${lang}/${page ? page + '/' : ''}`;

export const staticLangPaths = () => langs.map((lang) => ({ params: { lang } }));
