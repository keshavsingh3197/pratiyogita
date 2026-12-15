import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { LocationsService } from '../../core/services/locations.service';
import { CategoriesService } from '../../core/services/categories.service';
import { SettingsService } from '../../core/services/settings.service';
import { AdMonetizationConfig, EcosystemConfigService } from '../../core/services/ecosystem-config.service';
import { LocaleService, SUPPORTED_LANGUAGES, SiteLocalizationConfigDto } from '../../core/services/locale.service';
import { CompetitionCategory, CompetitionType, Location, PaymentSettings } from '../../core/models/domain.models';
import { LoadingStateComponent } from '../shared/loading/loading-state.component';

@Component({
  selector: 'app-master-data',
  imports: [FormsModule, LoadingStateComponent],
  template: `
    <h1>{{ locale.t('pratiyogita.admin.title') }}</h1>
    <p>{{ locale.t('pratiyogita.admin.intro') }}</p>

    <div class="stack sections">
      <section class="card">
        <h2>{{ locale.t('pratiyogita.admin.branding.title') }}</h2>
        <p>{{ locale.t('pratiyogita.admin.branding.desc') }}</p>
        <div class="grid payment-grid">
          <div class="field">
            <label for="siteName">{{ locale.t('pratiyogita.admin.branding.siteName') }}</label>
            <input id="siteName" [(ngModel)]="siteName" name="siteName" />
          </div>
          <div class="field">
            <label for="heroBadge">{{ locale.t('pratiyogita.admin.branding.heroBadge') }}</label>
            <input id="heroBadge" [(ngModel)]="heroBadge" name="heroBadge" />
          </div>
          <div class="field full-span">
            <label for="heroTitle">{{ locale.t('pratiyogita.admin.branding.heroTitle') }}</label>
            <input id="heroTitle" [(ngModel)]="heroTitle" name="heroTitle" />
          </div>
          <div class="field full-span">
            <label for="heroSubtitle">{{ locale.t('pratiyogita.admin.branding.heroSubtitle') }}</label>
            <textarea id="heroSubtitle" rows="2" [(ngModel)]="heroSubtitle" name="heroSubtitle"></textarea>
          </div>
          <div class="field full-span">
            <label for="tagline">{{ locale.t('pratiyogita.admin.branding.tagline') }}</label>
            <input id="tagline" [(ngModel)]="tagline" name="tagline" />
          </div>
          <div class="field">
            <label for="centralUrl">{{ locale.t('pratiyogita.admin.branding.centralUrl') }}</label>
            <input id="centralUrl" [(ngModel)]="centralConfigUrl" name="centralUrl" />
          </div>
          <div class="field checkbox-row">
            <label>
              <input type="checkbox" [(ngModel)]="showEcosystemBar" name="showEcosystemBar" />
              {{ locale.t('pratiyogita.admin.branding.showEcosystemBar') }}
            </label>
          </div>
          <div class="field full-span">
            <hr />
            <strong>{{ locale.t('pratiyogita.admin.ads.title') }}</strong>
          </div>
          <div class="field checkbox-row full-span">
            <label>
              <input type="checkbox" [(ngModel)]="adsForm.adsEnabled" name="adsEnabled" />
              {{ locale.t('pratiyogita.admin.ads.enable') }}
            </label>
          </div>
          <div class="field">
            <span class="field-label">{{ locale.t('pratiyogita.admin.ads.publisherId') }}</span>
            <div class="central-status-box">
              @if (centralAdSenseClientId() || adsForm.adSenseClientId) {
                <span class="status-pill ok">✓ {{ centralAdSenseClientId() || adsForm.adSenseClientId }}</span>
              } @else {
                <span class="status-pill muted">{{ locale.t('pratiyogita.admin.ads.notConfigured') }}</span>
              }
              <a [href]="ecosystem.adminPortalUrl() + '/settings?tab=integrations'" target="_blank" rel="noopener" class="central-link">
                {{ locale.t('pratiyogita.admin.ads.editCentral') }}
              </a>
            </div>
          </div>
          <div class="field">
            <label for="adLabel">{{ locale.t('pratiyogita.admin.ads.label') }}</label>
            <input id="adLabel" [(ngModel)]="adsForm.adLabel" name="adLabel" [placeholder]="locale.t('pratiyogita.ads.label')" />
          </div>
          <div class="field">
            <label for="inFeedSlot">{{ locale.t('pratiyogita.admin.ads.inFeed') }}</label>
            <input id="inFeedSlot" [(ngModel)]="adsForm.inFeedAdSlotId" name="inFeedSlot" [placeholder]="locale.t('pratiyogita.admin.ads.slotPlaceholder')" />
          </div>
          <div class="field">
            <label for="footerSlot">{{ locale.t('pratiyogita.admin.ads.footer') }}</label>
            <input id="footerSlot" [(ngModel)]="adsForm.footerAdSlotId" name="footerSlot" [placeholder]="locale.t('pratiyogita.admin.ads.slotPlaceholder')" />
          </div>
          <div class="field checkbox-row full-span">
            <label>
              <input type="checkbox" [(ngModel)]="adsForm.sponsorBannerEnabled" name="sponsorEnabled" />
              {{ locale.t('pratiyogita.admin.ads.sponsorEnable') }}
            </label>
          </div>
          <div class="field">
            <label for="sponsorTitle">{{ locale.t('pratiyogita.admin.ads.sponsorTitle') }}</label>
            <input id="sponsorTitle" [(ngModel)]="adsForm.sponsorTitle" name="sponsorTitle" [placeholder]="locale.t('pratiyogita.admin.ads.sponsorTitlePlaceholder')" />
          </div>
          <div class="field">
            <label for="sponsorUrl">{{ locale.t('pratiyogita.admin.ads.sponsorUrl') }}</label>
            <input id="sponsorUrl" [(ngModel)]="adsForm.sponsorUrl" name="sponsorUrl" placeholder="https://..." />
          </div>
        </div>
        <div class="row action-row">
          <button type="button" class="btn btn-primary" (click)="saveBranding()" [disabled]="savingBranding()">
            @if (savingBranding()) { <span class="btn-spin" aria-hidden="true"></span>{{ locale.t('pratiyogita.admin.branding.saving') }} } @else { {{ locale.t('pratiyogita.admin.branding.save') }} }
          </button>
          <a [href]="ecosystem.adminPortalUrl() + '/website'" target="_blank" rel="noopener" class="btn btn-outline">
            {{ locale.t('pratiyogita.admin.branding.manageCentral') }}
          </a>
        </div>
        @if (brandingSaved()) {
          <p class="notice" role="status">{{ locale.t('pratiyogita.admin.branding.saved') }}</p>
        }
        @if (brandingError()) {
          <p class="error-text" role="alert">{{ locale.t('pratiyogita.common.saveError') }}</p>
        }
        <p class="meta-hint">
          {{ locale.tf('pratiyogita.admin.branding.synced', { apps: locale.formatNumber(ecosystem.websites().length), channels: locale.formatNumber(ecosystem.footerChannels().length) }) }}
        </p>
      </section>

      <section class="card">
        <h2>{{ locale.t('pratiyogita.admin.loc.title') }}</h2>
        <p>{{ locale.t('pratiyogita.admin.loc.descBefore') }}<code>websites.pratiyogita</code>{{ locale.t('pratiyogita.admin.loc.descAfter') }}</p>
        <p class="meta-hint">
          {{ locale.t('pratiyogita.admin.loc.effective') }}: <strong>{{ controlledByLabel() }}</strong> &middot;
          {{ locale.t('pratiyogita.admin.loc.default') }}: <strong>{{ languageName(locale.policy().defaultLocale) }}</strong> &middot;
          {{ locale.t('pratiyogita.admin.loc.enabled') }}: <strong>{{ enabledLanguageNames() }}</strong>
        </p>
        <div class="grid payment-grid">
          <div class="field checkbox-row full-span">
            <label>
              <input type="checkbox" [(ngModel)]="locForm.overrideCentralLocalization" name="overrideCentralLoc" />
              {{ locale.t('pratiyogita.admin.loc.override') }}
            </label>
          </div>
          <div class="field">
            <label for="locDefault">{{ locale.t('pratiyogita.admin.loc.defaultLanguage') }}</label>
            <select id="locDefault" [(ngModel)]="locForm.defaultLocale" name="locDefault" [disabled]="!locForm.overrideCentralLocalization">
              <option value="en" lang="en">English</option>
              <option value="hi" lang="hi">हिन्दी</option>
            </select>
          </div>
          <div class="field checkbox-row" style="gap: 1rem; flex-wrap: wrap;" role="group" [attr.aria-label]="locale.t('pratiyogita.admin.loc.enabledLanguages')">
            <label><input type="checkbox" [checked]="locHas('en')" (change)="toggleLocalLocale('en')" [disabled]="!locForm.overrideCentralLocalization" /> <span lang="en">English</span></label>
            <label><input type="checkbox" [checked]="locHas('hi')" (change)="toggleLocalLocale('hi')" [disabled]="!locForm.overrideCentralLocalization" /> <span lang="hi">हिन्दी</span></label>
          </div>
          <div class="field checkbox-row full-span" style="justify-content: flex-start; gap: 1.25rem; flex-wrap: wrap;">
            <label><input type="checkbox" [(ngModel)]="locForm.showLanguagePicker" name="locShowPicker" [disabled]="!locForm.overrideCentralLocalization" /> {{ locale.t('pratiyogita.admin.loc.showPicker') }}</label>
            <label><input type="checkbox" [(ngModel)]="locForm.allowVisitorLanguageSwitch" name="locAllowSwitch" [disabled]="!locForm.overrideCentralLocalization" /> {{ locale.t('pratiyogita.admin.loc.allowSwitch') }}</label>
            <label><input type="checkbox" [(ngModel)]="locForm.forceLocale" name="locForce" [disabled]="!locForm.overrideCentralLocalization" /> {{ locale.t('pratiyogita.admin.loc.force') }}</label>
          </div>
        </div>
        <div class="row action-row">
          <button type="button" class="btn btn-primary" (click)="saveLocalizationPolicy()" [disabled]="savingLocalization()">
            @if (savingLocalization()) { <span class="btn-spin" aria-hidden="true"></span>{{ locale.t('pratiyogita.admin.loc.saving') }} } @else { {{ locale.t('pratiyogita.admin.loc.save') }} }
          </button>
        </div>
        @if (localizationSaved()) {
          <p class="notice" role="status">{{ locale.t('pratiyogita.admin.loc.saved') }}</p>
        }
        @if (localizationError()) {
          <p class="error-text" role="alert">{{ locale.t('pratiyogita.common.saveError') }}</p>
        }
      </section>

      <section class="card">
        <h2>{{ locale.t('pratiyogita.admin.locations.title') }}</h2>
        <div class="row add-row">
          <input [(ngModel)]="newCity" name="newCity" [placeholder]="locale.t('pratiyogita.admin.locations.city')" [attr.aria-label]="locale.t('pratiyogita.admin.locations.city')" />
          <input [(ngModel)]="newState" name="newState" [placeholder]="locale.t('pratiyogita.admin.locations.state')" [attr.aria-label]="locale.t('pratiyogita.admin.locations.state')" />
          <input [(ngModel)]="newDistrict" name="newDistrict" [placeholder]="locale.t('pratiyogita.admin.locations.districtOptional')" [attr.aria-label]="locale.t('pratiyogita.admin.locations.districtOptional')" />
          <input [(ngModel)]="newVillage" name="newVillage" [placeholder]="locale.t('pratiyogita.admin.locations.villageOptional')" [attr.aria-label]="locale.t('pratiyogita.admin.locations.villageOptional')" />
          <button type="button" class="btn btn-primary" (click)="addLocation()" [disabled]="addingLocation()">
            @if (addingLocation()) { <span class="btn-spin" aria-hidden="true"></span>{{ locale.t('pratiyogita.common.adding') }} } @else { {{ locale.t('pratiyogita.common.add') }} }
          </button>
        </div>
        @if (locationError()) {
          <p class="error-text" role="alert">{{ locale.t(locationError()!) }}</p>
        }
        @if (loadingLocations()) {
          <app-loading-state variant="rows" [count]="3" [label]="locale.t('pratiyogita.admin.locations.loading')" />
        } @else {
          <div class="table-wrap" role="region" [attr.aria-label]="locale.t('pratiyogita.admin.locations.region')" tabindex="0">
          <table>
            <thead><tr><th scope="col">{{ locale.t('pratiyogita.admin.locations.city') }}</th><th scope="col">{{ locale.t('pratiyogita.admin.locations.district') }}</th><th scope="col">{{ locale.t('pratiyogita.admin.locations.state') }}</th><th scope="col">{{ locale.t('pratiyogita.admin.locations.country') }}</th></tr></thead>
            <tbody>
              @for (l of locations(); track l.id) {
                <tr>
                  <td>{{ l.city }}</td>
                  <td>{{ l.district }}</td>
                  <td>{{ l.state }}</td>
                  <td>{{ l.country }}</td>
                </tr>
              } @empty {
                <tr><td colspan="4" class="empty-cell">{{ locale.t('pratiyogita.admin.locations.empty') }}</td></tr>
              }
            </tbody>
          </table>
          </div>
        }
      </section>

      <section class="card">
        <h2>{{ locale.t('pratiyogita.admin.categories.title') }}</h2>
        <div class="row add-row">
          <input [(ngModel)]="newCategoryName" name="newCategoryName" [placeholder]="locale.t('pratiyogita.admin.categories.namePlaceholder')" [attr.aria-label]="locale.t('pratiyogita.admin.categories.name')" />
          <select [(ngModel)]="newCategoryType" name="newCategoryType" [attr.aria-label]="locale.t('pratiyogita.admin.categories.type')">
            <option value="Academic">{{ locale.t('pratiyogita.competitions.typeAcademic') }}</option>
            <option value="Sports">{{ locale.t('pratiyogita.competitions.typeSports') }}</option>
          </select>
          <button type="button" class="btn btn-primary" (click)="addCategory()" [disabled]="addingCategory()">
            @if (addingCategory()) { <span class="btn-spin" aria-hidden="true"></span>{{ locale.t('pratiyogita.common.adding') }} } @else { {{ locale.t('pratiyogita.common.add') }} }
          </button>
        </div>
        @if (categoryError()) {
          <p class="error-text" role="alert">{{ locale.t(categoryError()!) }}</p>
        }
        @if (loadingCategories()) {
          <app-loading-state variant="rows" [count]="3" [label]="locale.t('pratiyogita.admin.categories.loading')" />
        } @else {
          <div class="table-wrap" role="region" [attr.aria-label]="locale.t('pratiyogita.admin.categories.title')" tabindex="0">
          <table class="compact">
            <thead><tr><th scope="col">{{ locale.t('pratiyogita.common.name') }}</th><th scope="col">{{ locale.t('pratiyogita.common.type') }}</th><th scope="col"><span class="sr-only">{{ locale.t('pratiyogita.common.actions') }}</span></th></tr></thead>
            <tbody>
              @for (c of categories(); track c.id) {
                <tr>
                  <td>{{ c.name }}</td>
                  <td>{{ typeLabel(c.type) }}</td>
                  <td class="actions"><button type="button" class="btn btn-outline btn-danger" (click)="deleteCategory(c.id)" [attr.aria-label]="locale.tf('pratiyogita.admin.categories.delete', { name: c.name })">{{ locale.t('pratiyogita.common.delete') }}</button></td>
                </tr>
              } @empty {
                <tr><td colspan="3" class="empty-cell">{{ locale.t('pratiyogita.admin.categories.empty') }}</td></tr>
              }
            </tbody>
          </table>
          </div>
        }
      </section>

      <section class="card">
        <h2>{{ locale.t('pratiyogita.admin.payments.title') }}</h2>
        <p>{{ locale.t('pratiyogita.admin.payments.desc') }}</p>
        <div class="grid payment-grid">
          <div class="field">
            <label for="upiVpa">{{ locale.t('pratiyogita.contribute.upiVpa') }}</label>
            <input id="upiVpa" [(ngModel)]="upiVpa" name="upiVpa" [placeholder]="locale.t('pratiyogita.contribute.vpaPlaceholder')" />
          </div>
          <div class="field">
            <label for="payeeName">{{ locale.t('pratiyogita.contribute.payeeName') }}</label>
            <input id="payeeName" [(ngModel)]="payeeName" name="payeeName" />
          </div>
        </div>
        <button type="button" class="btn btn-primary" (click)="savePayments()" [disabled]="savingPayments()">
          @if (savingPayments()) { <span class="btn-spin" aria-hidden="true"></span>{{ locale.t('pratiyogita.common.saving') }} } @else { {{ locale.t('pratiyogita.common.save') }} }
        </button>
        @if (paymentsSaved()) {
          <p class="notice" role="status">{{ locale.t('pratiyogita.admin.payments.saved') }}</p>
        }
        @if (paymentsError()) {
          <p class="error-text" role="alert">{{ locale.t('pratiyogita.common.saveError') }}</p>
        }
      </section>
    </div>
  `,
  styles: `
    .sections { max-width: 820px; }
    .add-row { flex-wrap: wrap; margin-bottom: var(--space-4); }
    .add-row input, .add-row select { flex: 1; min-width: 140px; }
    .error-text { margin-bottom: var(--space-4); }
    .payment-grid { grid-template-columns: repeat(2, 1fr); gap: var(--space-4); margin-bottom: var(--space-4); }
    @media (max-width: 560px) { .payment-grid { grid-template-columns: 1fr; } }
    .table-wrap > table.compact { min-width: 360px; }
    .actions { text-align: right; }
    .empty-cell { text-align: center; color: var(--fg-muted); padding: var(--space-6); }
    .btn-danger:hover { border-color: var(--danger-500); color: var(--danger-500); }
    .full-span { grid-column: 1 / -1; }
    .checkbox-row { justify-content: flex-end; }
    .checkbox-row label { display: flex; align-items: center; gap: 0.45rem; font-weight: 600; }
    .action-row { flex-wrap: wrap; gap: var(--space-3); }
    .meta-hint { margin-top: var(--space-3); font-size: 0.85rem; color: var(--fg-muted); }
    .central-status-box { display: flex; flex-direction: column; gap: 0.25rem; padding: 0.5rem 0.65rem; border: 1px solid var(--border, #cbd5e1); border-radius: 6px; background: var(--surface-2, #f8fafc); font-size: 0.85rem; }
    .status-pill.ok { color: #059669; font-weight: 600; }
    .status-pill.muted { color: var(--fg-muted, #64748b); }
    .central-link { color: var(--primary-600, #2563eb); font-weight: 600; text-decoration: none; font-size: 0.82rem; }
    .central-link:hover { text-decoration: underline; }
    .field-label { font-weight: 600; font-size: 0.875rem; }
    @media (max-width: 560px) { .payment-grid { grid-template-columns: 1fr; } }
  `,
})
export class MasterDataComponent {
  private locationsApi = inject(LocationsService);
  private categoriesApi = inject(CategoriesService);
  private settingsApi = inject(SettingsService);
  protected readonly ecosystem = inject(EcosystemConfigService);
  protected readonly locale = inject(LocaleService);

  protected readonly locations = signal<Location[]>([]);
  protected readonly categories = signal<CompetitionCategory[]>([]);
  protected readonly loadingLocations = signal(true);
  protected readonly loadingCategories = signal(true);
  protected readonly savingBranding = signal(false);
  protected readonly savingLocalization = signal(false);
  protected readonly localizationSaved = signal(false);
  protected readonly addingLocation = signal(false);
  protected readonly addingCategory = signal(false);
  protected readonly savingPayments = signal(false);
  protected readonly locationError = signal<string | null>(null);
  protected readonly categoryError = signal<string | null>(null);
  protected readonly paymentsSaved = signal(false);
  protected readonly brandingSaved = signal(false);
  protected readonly centralAdSenseClientId = signal('');
  protected readonly brandingError = signal(false);
  protected readonly localizationError = signal(false);
  protected readonly paymentsError = signal(false);

  protected newCity = '';
  protected newState = '';
  protected newDistrict = '';
  protected newVillage = '';
  protected newCategoryName = '';
  protected newCategoryType: CompetitionType = 'Academic';
  protected upiVpa = '';
  protected payeeName = '';

  protected siteName = 'Pratiyogita';
  protected tagline = '';
  protected heroBadge = '';
  protected heroTitle = '';
  protected heroSubtitle = '';
  protected centralConfigUrl = '';
  protected showEcosystemBar = true;
  protected adsForm: AdMonetizationConfig = this.emptyAds();
  protected locForm: SiteLocalizationConfigDto = {
    overrideCentralLocalization: false,
    defaultLocale: 'en',
    enabledLocales: ['en', 'hi'],
    allowVisitorLanguageSwitch: true,
    showLanguagePicker: true,
    forceLocale: false,
  };

  constructor() {
    this.reloadLocations();
    this.reloadCategories();
    this.locale.getSiteLocalizationAdminState().subscribe({
      next: (state) => {
        const src = state.localSettings?.overrideCentralLocalization ? state.localSettings : state.centralAdminPolicy;
        this.locForm = {
          overrideCentralLocalization: state.localSettings?.overrideCentralLocalization ?? false,
          defaultLocale: (src.defaultLocale === 'hi' ? 'hi' : 'en'),
          enabledLocales: src.enabledLocales?.length ? [...src.enabledLocales] : ['en', 'hi'],
          allowVisitorLanguageSwitch: src.allowVisitorLanguageSwitch,
          showLanguagePicker: src.showLanguagePicker,
          forceLocale: src.forceLocale,
        };
      },
      error: () => {},
    });
    this.settingsApi.getPayments().subscribe((s: PaymentSettings) => {
      this.upiVpa = s.upiVpa ?? '';
      this.payeeName = s.payeeName;
    });
    this.settingsApi.getBranding().subscribe((b) => {
      this.siteName = b.siteName || 'Pratiyogita';
      this.tagline = b.tagline || '';
      this.heroBadge = b.heroBadge || '';
      this.heroTitle = b.heroTitle || '';
      this.heroSubtitle = b.heroSubtitle || '';
      this.centralConfigUrl = b.centralConfigUrl || '';
      this.showEcosystemBar = b.showEcosystemBar ?? true;
      this.centralAdSenseClientId.set(b.centralAdSenseClientId || '');
      this.adsForm = { ...this.emptyAds(), ...(b.ads || {}) };
    });
  }

  protected typeLabel(type: CompetitionType): string {
    return type === 'Sports'
      ? this.locale.t('pratiyogita.competitions.typeSports')
      : this.locale.t('pratiyogita.competitions.typeAcademic');
  }

  protected languageName(code: string): string {
    return SUPPORTED_LANGUAGES.find((l) => l.code === code)?.label ?? code;
  }

  protected enabledLanguageNames(): string {
    return this.locale.policy().enabledLocales.map((c) => this.languageName(c)).join(', ');
  }

  protected controlledByLabel(): string {
    const by = this.locale.policy().controlledBy;
    return this.locale.t(`pratiyogita.policy.controlledBy.${by}`, by);
  }

  locHas(code: string): boolean {
    return this.locForm.enabledLocales.includes(code);
  }

  toggleLocalLocale(code: string): void {
    const next = new Set(this.locForm.enabledLocales);
    if (next.has(code)) {
      if (code === this.locForm.defaultLocale || next.size <= 1) return;
      next.delete(code);
    } else {
      next.add(code);
    }
    this.locForm.enabledLocales = [...next];
  }

  saveLocalizationPolicy(): void {
    if (this.savingLocalization()) return;
    this.localizationSaved.set(false);
    this.localizationError.set(false);
    this.savingLocalization.set(true);
    this.locale.updateSiteLocalization({ ...this.locForm })
      .pipe(finalize(() => this.savingLocalization.set(false)))
      .subscribe({
        next: () => this.localizationSaved.set(true),
        error: () => this.localizationError.set(true),
      });
  }

  saveBranding(): void {
    if (this.savingBranding()) return;
    this.brandingSaved.set(false);
    this.brandingError.set(false);
    this.savingBranding.set(true);
    this.settingsApi
      .updateBranding({
        siteName: this.siteName || 'Pratiyogita',
        tagline: this.tagline,
        heroBadge: this.heroBadge,
        heroTitle: this.heroTitle,
        heroSubtitle: this.heroSubtitle,
        centralConfigUrl: this.centralConfigUrl,
        showEcosystemBar: this.showEcosystemBar,
        ads: { ...this.adsForm },
      })
      .pipe(finalize(() => this.savingBranding.set(false)))
      .subscribe({
        next: () => {
          this.ecosystem.refresh();
          this.brandingSaved.set(true);
        },
        error: () => this.brandingError.set(true),
      });
  }

  private emptyAds(): AdMonetizationConfig {
    return {
      adsEnabled: false,
      adSenseClientId: '',
      headerAdSlotId: '',
      inFeedAdSlotId: '',
      sidebarAdSlotId: '',
      footerAdSlotId: '',
      adLabel: 'Advertisement',
      sponsorBannerEnabled: false,
      sponsorBadge: 'Featured',
      sponsorTitle: '',
      sponsorDescription: '',
      sponsorCtaText: 'Learn More',
      sponsorUrl: ''
    };
  }

  addLocation(): void {
    this.locationError.set(null);
    if (!this.newCity || !this.newState || this.addingLocation()) return;
    this.addingLocation.set(true);
    this.locationsApi
      .create({
        city: this.newCity,
        state: this.newState,
        district: this.newDistrict || undefined,
        villageOrTown: this.newVillage || undefined,
      })
      .pipe(finalize(() => this.addingLocation.set(false)))
      .subscribe({
        next: () => {
          this.newCity = this.newState = this.newDistrict = this.newVillage = '';
          this.reloadLocations();
        },
        error: () => this.locationError.set('pratiyogita.admin.locations.addError'),
      });
  }

  addCategory(): void {
    this.categoryError.set(null);
    if (!this.newCategoryName || this.addingCategory()) return;
    this.addingCategory.set(true);
    this.categoriesApi.create({ name: this.newCategoryName, type: this.newCategoryType })
      .pipe(finalize(() => this.addingCategory.set(false)))
      .subscribe({
        next: () => {
          this.newCategoryName = '';
          this.reloadCategories();
        },
        error: () => this.categoryError.set('pratiyogita.admin.categories.addError'),
      });
  }

  deleteCategory(id: string): void {
    this.categoryError.set(null);
    this.categoriesApi.delete(id).subscribe({
      next: () => this.reloadCategories(),
      error: () => this.categoryError.set('pratiyogita.admin.categories.deleteError'),
    });
  }

  savePayments(): void {
    if (!this.upiVpa || this.savingPayments()) return;
    this.paymentsSaved.set(false);
    this.paymentsError.set(false);
    this.savingPayments.set(true);
    this.settingsApi
      .updatePayments({ upiVpa: this.upiVpa, payeeName: this.payeeName || this.siteName || 'Pratiyogita' })
      .pipe(finalize(() => this.savingPayments.set(false)))
      .subscribe({
        next: () => this.paymentsSaved.set(true),
        error: () => this.paymentsError.set(true),
      });
  }

  private reloadLocations(): void {
    this.loadingLocations.set(true);
    this.locationsApi.getAll()
      .pipe(finalize(() => this.loadingLocations.set(false)))
      .subscribe((list) => this.locations.set(list));
  }

  private reloadCategories(): void {
    this.loadingCategories.set(true);
    this.categoriesApi.getAll()
      .pipe(finalize(() => this.loadingCategories.set(false)))
      .subscribe((list) => this.categories.set(list));
  }
}
