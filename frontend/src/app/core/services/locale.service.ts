import { HttpClient } from '@angular/common/http';
import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { catchError, of, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  LanguageCode,
  LanguageSource,
  intlLocaleFor,
  parseLanguage,
  persistLanguageChoice,
  readBrowserLanguageInputs,
  resolveLanguage,
} from './language-preference';
import { BUILTIN_EN, BUILTIN_HI } from './locale.strings';

export type { LanguageCode } from './language-preference';

/** Language names are always shown in their own script so a visitor can find theirs. */
export const SUPPORTED_LANGUAGES: { code: LanguageCode; label: string; shortLabel: string }[] = [
  { code: 'en', label: 'English', shortLabel: 'EN' },
  { code: 'hi', label: 'हिन्दी', shortLabel: 'हिं' },
];

export interface LocalizationPolicy {
  siteKey: string;
  defaultLocale: LanguageCode;
  enabledLocales: string[];
  allowVisitorLanguageSwitch: boolean;
  showLanguagePicker: boolean;
  forceLocale: boolean;
  controlledBy: 'admin' | 'site-override' | string;
  overrideCentralLocalization: boolean;
}

export interface SiteLocalizationConfigDto {
  id?: string;
  overrideCentralLocalization: boolean;
  defaultLocale: LanguageCode;
  enabledLocales: string[];
  allowVisitorLanguageSwitch: boolean;
  showLanguagePicker: boolean;
  forceLocale: boolean;
  localOverrides?: Record<string, Record<string, string>>;
}

export interface SiteLocalizationAdminState {
  centralAdminPolicy: LocalizationPolicy;
  localSettings: SiteLocalizationConfigDto;
  effectivePolicy: LocalizationPolicy;
}

interface BundleResponse {
  locale: LanguageCode;
  version: string;
  policy: LocalizationPolicy;
  entries: Record<string, string>;
  source: string;
}

@Injectable({ providedIn: 'root' })
export class LocaleService {
  private http = inject(HttpClient);
  private loaded = false;
  private readonly inputs = readBrowserLanguageInputs();
  private readonly initial = resolveLanguage(this.inputs);
  /** Where the current language came from; only 'browser'/'default' may be replaced by the site default. */
  private source: LanguageSource = this.initial.source;
  private readonly inFlight = new Set<LanguageCode>();

  readonly language = signal<LanguageCode>(this.initial.code);
  /** Intl locale for dates, numbers and currency ('hi-IN' / 'en-IN'). */
  readonly intlLocale = computed(() => intlLocaleFor(this.language()));
  readonly policy = signal<LocalizationPolicy>({
    siteKey: 'pratiyogita',
    defaultLocale: 'en',
    enabledLocales: ['en', 'hi'],
    allowVisitorLanguageSwitch: true,
    showLanguagePicker: true,
    forceLocale: false,
    controlledBy: 'admin',
    overrideCentralLocalization: false,
  });
  /** Server bundles kept per locale, so switching never shows the previous language's entries. */
  private readonly bundles = signal<Partial<Record<LanguageCode, Record<string, string>>>>({});
  readonly entries = computed(() => this.bundles()[this.language()] ?? {});

  readonly showPicker = computed(() => {
    const p = this.policy();
    return p.showLanguagePicker && !p.forceLocale && p.enabledLocales.length > 1;
  });

  readonly canSwitch = computed(() => {
    const p = this.policy();
    return p.allowVisitorLanguageSwitch && !p.forceLocale;
  });

  readonly availableLanguages = computed(() => {
    const enabled = new Set(this.policy().enabledLocales.map((x) => x.toLowerCase()));
    return SUPPORTED_LANGUAGES.filter((l) => enabled.has(l.code));
  });

  constructor() {
    // A legacy localStorage choice is migrated to the shared cookie so other apps honour it too.
    if (this.initial.source === 'legacy') {
      persistLanguageChoice(this.initial.code);
    }
    effect(() => {
      const lang = this.language();
      if (typeof document !== 'undefined') {
        document.documentElement.lang = lang;
      }
    });
    this.init();
  }

  init(): void {
    if (this.loaded) return;
    this.loaded = true;
    this.fetchBundle(this.language());
  }

  /** Visitor picks a language: remembered in the shared ks_lang cookie + localStorage, applied instantly. */
  set(code: LanguageCode, visitorChoice = true): void {
    if (visitorChoice && !this.canSwitch()) return;
    const normalized = parseLanguage(code);
    if (!normalized) return;
    if (visitorChoice) {
      persistLanguageChoice(normalized);
      this.source = 'cookie';
    }
    this.language.set(normalized);
    if (!this.bundles()[normalized]) {
      this.fetchBundle(normalized);
    }
  }

  refresh(): void {
    this.fetchBundle(this.language());
  }

  /** Translates a key for the active language. Never falls back to the other language's text. */
  t(key: string, fallback?: string): string {
    const lang = this.language();
    const builtIn = lang === 'hi' ? BUILTIN_HI[key] : BUILTIN_EN[key];
    const server = this.entries()[key];
    // Older API builds overlaid English catalogue values on the Hindi bundle; never show those in Hindi.
    if (server && !(lang === 'hi' && builtIn && server === BUILTIN_EN[key])) return server;
    return builtIn || fallback || key;
  }

  /** Translates a key and fills {placeholders}. */
  tf(key: string, params: Record<string, string | number>, fallback?: string): string {
    return this.t(key, fallback).replace(/\{(\w+)\}/g, (m, name: string) =>
      Object.prototype.hasOwnProperty.call(params, name) ? String(params[name]) : m
    );
  }

  /** Locale-aware date formatting (Intl, active language). Returns '' for missing/invalid input. */
  formatDate(value: string | number | Date | null | undefined, style: 'mediumDate' | 'medium' = 'mediumDate'): string {
    if (value === null || value === undefined || value === '') return '';
    const d = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(d.getTime())) return '';
    const opts: Intl.DateTimeFormatOptions =
      style === 'medium'
        ? { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }
        : { day: 'numeric', month: 'short', year: 'numeric' };
    return new Intl.DateTimeFormat(this.intlLocale(), opts).format(d);
  }

  formatNumber(value: number | null | undefined): string {
    if (value === null || value === undefined || Number.isNaN(value)) return '';
    return new Intl.NumberFormat(this.intlLocale()).format(value);
  }

  formatCurrency(value: number | null | undefined, currency = 'INR'): string {
    if (value === null || value === undefined || Number.isNaN(value)) return '';
    return new Intl.NumberFormat(this.intlLocale(), {
      style: 'currency',
      currency,
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(value);
  }

  getSiteLocalizationAdminState() {
    return this.http.get<SiteLocalizationAdminState>(`${environment.apiUrl}/settings/localization`);
  }

  updateSiteLocalization(req: SiteLocalizationConfigDto) {
    return this.http
      .put<SiteLocalizationAdminState>(`${environment.apiUrl}/settings/localization`, req)
      .pipe(
        tap((state) => {
          this.bundles.set({});
          this.applyPolicy(state.effectivePolicy);
          this.fetchBundle(this.language());
        })
      );
  }

  private fetchBundle(code: LanguageCode): void {
    if (this.inFlight.has(code)) return;
    this.inFlight.add(code);
    this.http
      .get<BundleResponse>(`${environment.apiUrl}/i18n/bundle/${code}`)
      .pipe(catchError(() => of(null)))
      .subscribe((res) => {
        this.inFlight.delete(code);
        if (!res) return;
        const served = parseLanguage(res.locale) ?? code;
        this.bundles.update((b) => ({ ...b, [served]: res.entries || {} }));
        if (res.policy) this.applyPolicy(res.policy);
        // The server answers with another locale when the requested one is disabled or forced away.
        if (served !== this.language() && this.language() === code) {
          this.language.set(served);
        }
      });
  }

  /** Applies the admin policy: forceLocale wins; the site default only replaces an unknown preference. */
  private applyPolicy(policy: LocalizationPolicy): void {
    this.policy.set(policy);
    const siteDefault = parseLanguage(policy.defaultLocale) ?? 'en';
    let target: LanguageCode | null = null;
    if (policy.forceLocale) {
      target = siteDefault;
    } else if (this.source === 'default') {
      target = siteDefault;
    }
    const enabled = (policy.enabledLocales || []).map((x) => parseLanguage(x)).filter((x): x is LanguageCode => !!x);
    if (!target && enabled.length && !enabled.includes(this.language())) {
      target = enabled.includes(siteDefault) ? siteDefault : enabled[0];
    }
    if (target && target !== this.language()) {
      this.language.set(target);
      if (!this.bundles()[target]) this.fetchBundle(target);
    }
  }
}
