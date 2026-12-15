/**
 * Language-preference helpers shared by every keshavsingh.in app (same contract everywhere):
 *
 *   1. admin policy with forceLocale=true            → the policy's locale
 *   2. the visitor's explicit choice                 → `ks_lang` cookie, then the legacy localStorage key
 *   3. browser / OS language                          → first hi*|en* tag in navigator.languages
 *   4. the site's configured default locale, then 'en'
 *
 * Kept free of Angular so the resolution order can be unit-tested directly.
 */
export type LanguageCode = 'en' | 'hi';

export const SUPPORTED_CODES: readonly LanguageCode[] = ['en', 'hi'];

/** Shared cross-app cookie (Domain=.keshavsingh.in in production) holding 'hi' | 'en'. */
export const LANG_COOKIE = 'ks_lang';

/** This app's legacy localStorage key; still read (and migrated to the cookie) and still written. */
export const LEGACY_STORAGE_KEY = 'pratiyogita.language';

const ONE_YEAR_SECONDS = 31536000;

/** Strict validation: only the exact values 'hi' / 'en' (case-insensitive, trimmed) are accepted. */
export function parseLanguage(raw: unknown): LanguageCode | null {
  if (typeof raw !== 'string') return null;
  const v = raw.trim().toLowerCase();
  return v === 'hi' || v === 'en' ? v : null;
}

/** Maps a BCP-47 tag (e.g. 'hi-IN', 'en-GB', 'EN') to a supported base language, or null. */
export function baseLanguage(tag: unknown): LanguageCode | null {
  if (typeof tag !== 'string') return null;
  return parseLanguage(tag.split('-')[0]);
}

/** First supported language in the browser's preference list (which reflects the OS language). */
export function browserLanguage(languages: readonly string[] | null | undefined, language?: string | null): LanguageCode | null {
  const list = languages && languages.length ? languages : language ? [language] : [];
  for (const tag of list) {
    const code = baseLanguage(tag);
    if (code) return code;
  }
  return null;
}

export type LanguageSource = 'policy' | 'cookie' | 'legacy' | 'browser' | 'default';

export interface LanguageInputs {
  cookie?: string | null;
  legacy?: string | null;
  navigatorLanguages?: readonly string[] | null;
  navigatorLanguage?: string | null;
  /** Site default from the admin policy (may be unknown before the bundle loads). */
  siteDefault?: string | null;
  /** True only when the admin policy forces its default locale on every visitor. */
  forceLocale?: boolean;
}

export interface ResolvedLanguage {
  code: LanguageCode;
  source: LanguageSource;
}

export function resolveLanguage(inputs: LanguageInputs): ResolvedLanguage {
  const siteDefault = parseLanguage(inputs.siteDefault);
  if (inputs.forceLocale && siteDefault) return { code: siteDefault, source: 'policy' };

  const cookie = parseLanguage(inputs.cookie);
  if (cookie) return { code: cookie, source: 'cookie' };

  const legacy = parseLanguage(inputs.legacy);
  if (legacy) return { code: legacy, source: 'legacy' };

  const browser = browserLanguage(inputs.navigatorLanguages, inputs.navigatorLanguage);
  if (browser) return { code: browser, source: 'browser' };

  return { code: siteDefault ?? 'en', source: 'default' };
}

export function readCookie(cookieString: string, name: string): string | null {
  for (const part of (cookieString || '').split(';')) {
    const idx = part.indexOf('=');
    if (idx < 0) continue;
    if (part.slice(0, idx).trim() === name) {
      try {
        return decodeURIComponent(part.slice(idx + 1).trim());
      } catch {
        return null;
      }
    }
  }
  return null;
}

/** Builds the `ks_lang` Set-Cookie string; shared across *.keshavsingh.in, host-only elsewhere. */
export function buildLanguageCookie(code: LanguageCode, hostname: string, protocol: string): string {
  const host = (hostname || '').toLowerCase();
  const parts = [`${LANG_COOKIE}=${code}`, 'path=/', `max-age=${ONE_YEAR_SECONDS}`, 'SameSite=Lax'];
  if (host === 'keshavsingh.in' || host.endsWith('.keshavsingh.in')) parts.push('Domain=.keshavsingh.in');
  if (protocol === 'https:') parts.push('Secure');
  return parts.join('; ');
}

/** Reads the visitor's language inputs from the browser, tolerating blocked storage/cookies. */
export function readBrowserLanguageInputs(): Pick<LanguageInputs, 'cookie' | 'legacy' | 'navigatorLanguages' | 'navigatorLanguage'> {
  let cookie: string | null = null;
  let legacy: string | null = null;
  try {
    cookie = typeof document !== 'undefined' ? readCookie(document.cookie, LANG_COOKIE) : null;
  } catch {
    cookie = null;
  }
  try {
    legacy = typeof localStorage !== 'undefined' ? localStorage.getItem(LEGACY_STORAGE_KEY) : null;
  } catch {
    legacy = null;
  }
  const nav = typeof navigator !== 'undefined' ? navigator : undefined;
  return {
    cookie,
    legacy,
    navigatorLanguages: nav?.languages ?? null,
    navigatorLanguage: nav?.language ?? null,
  };
}

/** Persists an explicit visitor choice to the shared cookie and this app's localStorage key. */
export function persistLanguageChoice(code: LanguageCode): void {
  try {
    if (typeof document !== 'undefined' && typeof location !== 'undefined') {
      document.cookie = buildLanguageCookie(code, location.hostname, location.protocol);
    }
  } catch {
    // cookies blocked — localStorage below still remembers the choice on this site
  }
  try {
    localStorage.setItem(LEGACY_STORAGE_KEY, code);
  } catch {
    // storage blocked — nothing else to do
  }
}

/** Intl locale used for dates, numbers and currency. */
export function intlLocaleFor(code: LanguageCode): string {
  return code === 'hi' ? 'hi-IN' : 'en-IN';
}
