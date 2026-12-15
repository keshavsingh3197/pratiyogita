import { describe, expect, it } from 'vitest';
import {
  baseLanguage,
  browserLanguage,
  buildLanguageCookie,
  parseLanguage,
  readCookie,
  resolveLanguage,
} from './language-preference';

describe('resolveLanguage (cookie > legacy key > navigator.languages > site default > en)', () => {
  it('uses the ks_lang cookie first', () => {
    expect(
      resolveLanguage({ cookie: 'hi', legacy: 'en', navigatorLanguages: ['en-US'], siteDefault: 'en' })
    ).toEqual({ code: 'hi', source: 'cookie' });
  });

  it('falls back to the legacy localStorage key when there is no cookie', () => {
    expect(resolveLanguage({ cookie: null, legacy: 'hi', navigatorLanguages: ['en-US'] })).toEqual({
      code: 'hi',
      source: 'legacy',
    });
  });

  it('uses the first supported navigator language when the visitor never chose', () => {
    expect(resolveLanguage({ navigatorLanguages: ['fr-FR', 'hi-IN', 'en-US'], siteDefault: 'en' })).toEqual({
      code: 'hi',
      source: 'browser',
    });
    expect(resolveLanguage({ navigatorLanguages: ['en-GB', 'hi'], siteDefault: 'hi' })).toEqual({
      code: 'en',
      source: 'browser',
    });
  });

  it('falls back to navigator.language when navigator.languages is empty', () => {
    expect(resolveLanguage({ navigatorLanguages: [], navigatorLanguage: 'hi-IN' }).code).toBe('hi');
  });

  it('does not let the site default override the browser language', () => {
    expect(resolveLanguage({ navigatorLanguages: ['en-IN'], siteDefault: 'hi' }).code).toBe('en');
  });

  it('uses the site default, then en, when nothing else matches', () => {
    expect(resolveLanguage({ navigatorLanguages: ['fr-FR'], siteDefault: 'hi' })).toEqual({
      code: 'hi',
      source: 'default',
    });
    expect(resolveLanguage({ navigatorLanguages: ['de'] })).toEqual({ code: 'en', source: 'default' });
  });

  it('ignores invalid cookie / legacy values', () => {
    expect(
      resolveLanguage({ cookie: 'fr', legacy: '<script>', navigatorLanguages: ['hi-IN'] })
    ).toEqual({ code: 'hi', source: 'browser' });
    expect(resolveLanguage({ cookie: 'hindi', legacy: 'english', navigatorLanguages: [] }).code).toBe('en');
  });

  it('forceLocale policy beats every visitor preference', () => {
    expect(
      resolveLanguage({ cookie: 'en', legacy: 'en', navigatorLanguages: ['en-US'], siteDefault: 'hi', forceLocale: true })
    ).toEqual({ code: 'hi', source: 'policy' });
  });
});

describe('language helpers', () => {
  it('parseLanguage accepts only hi/en', () => {
    expect(parseLanguage('HI')).toBe('hi');
    expect(parseLanguage(' en ')).toBe('en');
    expect(parseLanguage('hi-IN')).toBeNull();
    expect(parseLanguage(42)).toBeNull();
  });

  it('baseLanguage / browserLanguage use the tag before "-"', () => {
    expect(baseLanguage('hi-IN')).toBe('hi');
    expect(baseLanguage('english')).toBeNull();
    expect(browserLanguage(['ta-IN', 'mr-IN'])).toBeNull();
  });

  it('readCookie finds ks_lang among other cookies', () => {
    expect(readCookie('a=1; ks_lang=hi; b=2', 'ks_lang')).toBe('hi');
    expect(readCookie('xks_lang=hi', 'ks_lang')).toBeNull();
  });

  it('shares the cookie across keshavsingh.in only', () => {
    const prod = buildLanguageCookie('hi', 'pratiyogita.keshavsingh.in', 'https:');
    expect(prod).toContain('ks_lang=hi');
    expect(prod).toContain('path=/');
    expect(prod).toContain('max-age=31536000');
    expect(prod).toContain('SameSite=Lax');
    expect(prod).toContain('Domain=.keshavsingh.in');
    expect(prod).toContain('Secure');

    expect(buildLanguageCookie('en', 'keshavsingh.in', 'https:')).toContain('Domain=.keshavsingh.in');

    const local = buildLanguageCookie('en', 'localhost', 'http:');
    expect(local).not.toContain('Domain=');
    expect(local).not.toContain('Secure');
    expect(buildLanguageCookie('en', 'evilkeshavsingh.in', 'https:')).not.toContain('Domain=');
  });
});
