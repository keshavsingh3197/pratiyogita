import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LocaleService, LocalizationPolicy } from './locale.service';
import { environment } from '../../../environments/environment';
import { BUILTIN_EN, BUILTIN_HI } from './locale.strings';

function policy(overrides: Partial<LocalizationPolicy> = {}): LocalizationPolicy {
  return {
    siteKey: 'pratiyogita',
    defaultLocale: 'en',
    enabledLocales: ['en', 'hi'],
    allowVisitorLanguageSwitch: true,
    showLanguagePicker: true,
    forceLocale: false,
    controlledBy: 'admin',
    overrideCentralLocalization: false,
    ...overrides,
  };
}

function clearLanguageState(): void {
  document.cookie = 'ks_lang=; path=/; max-age=0';
  localStorage.clear();
}

describe('LocaleService', () => {
  let httpMock: HttpTestingController;

  function create(languages: string[]): LocaleService {
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(languages);
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    httpMock = TestBed.inject(HttpTestingController);
    const svc = TestBed.inject(LocaleService);
    TestBed.tick();
    return svc;
  }

  function answerBundle(requested: string, served: string, p: LocalizationPolicy, entries: Record<string, string> = {}) {
    httpMock
      .expectOne(`${environment.apiUrl}/i18n/bundle/${requested}`)
      .flush({ locale: served, version: '1', policy: p, entries, source: 'test' });
    TestBed.tick();
  }

  beforeEach(() => clearLanguageState());
  afterEach(() => {
    httpMock?.verify();
    vi.restoreAllMocks();
    TestBed.resetTestingModule();
    clearLanguageState();
  });

  it('uses the ks_lang cookie over the browser language', () => {
    document.cookie = 'ks_lang=hi; path=/';
    const svc = create(['en-US']);
    expect(svc.language()).toBe('hi');
    answerBundle('hi', 'hi', policy({ defaultLocale: 'en' }));
    expect(svc.language()).toBe('hi');
    expect(document.documentElement.lang).toBe('hi');
  });

  it('keeps the browser language even when the site default differs (no visitor choice yet)', () => {
    const svc = create(['hi-IN', 'en']);
    expect(svc.language()).toBe('hi');
    answerBundle('hi', 'hi', policy({ defaultLocale: 'en' }));
    expect(svc.language()).toBe('hi');
  });

  it('falls back to the site default when the browser has no supported language', () => {
    const svc = create(['fr-FR']);
    expect(svc.language()).toBe('en');
    answerBundle('en', 'en', policy({ defaultLocale: 'hi' }));
    expect(svc.language()).toBe('hi');
    answerBundle('hi', 'hi', policy({ defaultLocale: 'hi' }));
  });

  it('migrates the legacy localStorage choice to the shared cookie', () => {
    localStorage.setItem('pratiyogita.language', 'hi');
    const svc = create(['en-US']);
    expect(svc.language()).toBe('hi');
    expect(document.cookie).toContain('ks_lang=hi');
    answerBundle('hi', 'hi', policy());
  });

  it('ignores an invalid cookie value', () => {
    document.cookie = 'ks_lang=fr; path=/';
    const svc = create(['hi-IN']);
    expect(svc.language()).toBe('hi');
    answerBundle('hi', 'hi', policy());
  });

  it('forceLocale overrides the visitor cookie', () => {
    document.cookie = 'ks_lang=en; path=/';
    const svc = create(['en-US']);
    answerBundle('en', 'hi', policy({ defaultLocale: 'hi', forceLocale: true }), { 'pratiyogita.nav.news': 'समाचार' });
    expect(svc.language()).toBe('hi');
    expect(svc.canSwitch()).toBe(false);
  });

  it('picking a language writes ks_lang + localStorage and switches immediately', () => {
    const svc = create(['en-US']);
    answerBundle('en', 'en', policy());
    svc.set('hi');
    TestBed.tick();
    expect(svc.language()).toBe('hi');
    expect(document.cookie).toContain('ks_lang=hi');
    expect(localStorage.getItem('pratiyogita.language')).toBe('hi');
    expect(document.documentElement.lang).toBe('hi');
    expect(svc.t('pratiyogita.nav.news')).toBe(BUILTIN_HI['pratiyogita.nav.news']);
    answerBundle('hi', 'hi', policy());
  });

  it('never shows English catalogue values while Hindi is active', () => {
    document.cookie = 'ks_lang=hi; path=/';
    const svc = create(['en-US']);
    answerBundle('hi', 'hi', policy(), {
      'pratiyogita.nav.news': BUILTIN_EN['pratiyogita.nav.news'],
      'pratiyogita.nav.home': 'मुखपृष्ठ',
    });
    expect(svc.t('pratiyogita.nav.news')).toBe(BUILTIN_HI['pratiyogita.nav.news']);
    expect(svc.t('pratiyogita.nav.home')).toBe('मुखपृष्ठ');
  });

  it('formats dates, numbers and currency with the active locale', () => {
    const svc = create(['en-US']);
    answerBundle('en', 'en', policy());
    const date = '2026-03-05T00:00:00Z';
    const en = svc.formatDate(date);
    svc.set('hi');
    TestBed.tick();
    const hi = svc.formatDate(date);
    expect(hi).not.toBe(en);
    expect(svc.intlLocale()).toBe('hi-IN');
    expect(svc.formatCurrency(1500)).toContain('₹');
    answerBundle('hi', 'hi', policy());
  });

  it('fills {placeholders} via tf()', () => {
    const svc = create(['en-US']);
    answerBundle('en', 'en', policy());
    expect(svc.tf('pratiyogita.winners.entrants', { count: 3 })).toBe('3 verified entrants');
  });
});
