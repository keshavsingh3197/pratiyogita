import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { ThemeService } from '../../core/services/theme.service';
import { LocaleService, SUPPORTED_LANGUAGES } from '../../core/services/locale.service';
import { StudentProfileService } from '../../core/services/student-profile.service';
import { SchoolsService } from '../../core/services/schools.service';
import { EcosystemConfigService } from '../../core/services/ecosystem-config.service';
import { School, StudentProfile } from '../../core/models/domain.models';

@Component({
  selector: 'app-settings',
  imports: [FormsModule, RouterLink],
  template: `
    <h1>{{ locale.t('pratiyogita.settings.title') }}</h1>

    <div class="stack settings-sections">
      <section class="card">
        <h2>{{ locale.t('pratiyogita.settings.myDetails') }}</h2>
        <p>
          {{ locale.t('pratiyogita.settings.accountNoteBefore') }}
          <a [href]="ecosystem.adminPortalUrl()" target="_blank" rel="noopener">{{ locale.t('pratiyogita.settings.ssoPortal') }}</a>{{ locale.t('pratiyogita.settings.accountNoteAfter') }}
        </p>
        @if (auth.user(); as u) {
          <dl class="details-grid">
            <dt>{{ locale.t('pratiyogita.common.name') }}</dt><dd>{{ u.displayName }}</dd>
            <dt>{{ locale.t('pratiyogita.common.email') }}</dt><dd>{{ u.email }}</dd>
            <dt>{{ locale.t('pratiyogita.settings.roles') }}</dt><dd>{{ roleLabels(u.roles) }}</dd>
          </dl>
        }

        <h3 class="profile-heading">{{ locale.t('pratiyogita.settings.studentProfile') }}</h3>
        <p>{{ locale.t('pratiyogita.settings.studentProfileDesc') }}</p>
        <div class="grid profile-grid">
          <div class="field">
            <label for="school">{{ locale.t('pratiyogita.settings.school') }}<span class="req" aria-hidden="true">*</span></label>
            <select id="school" [(ngModel)]="schoolId" name="school" required
                    [attr.aria-invalid]="attempted() && !schoolId">
              <option value="" disabled>{{ locale.t('pratiyogita.settings.selectSchool') }}</option>
              @for (s of schools(); track s.id) {
                <option [value]="s.id">{{ s.name }}</option>
              }
            </select>
            @if (attempted() && !schoolId) {
              <span class="field-error">{{ locale.t('pratiyogita.settings.schoolError') }}</span>
            }
            <small>{{ locale.t('pratiyogita.settings.noSchoolBefore') }} <a routerLink="/register-school">{{ locale.t('pratiyogita.settings.registerIt') }}</a> {{ locale.t('pratiyogita.settings.noSchoolAfter') }}</small>
          </div>
          <div class="field">
            <label for="firstName">{{ locale.t('pratiyogita.settings.firstName') }}<span class="req" aria-hidden="true">*</span></label>
            <input id="firstName" [(ngModel)]="firstName" name="firstName" required autocomplete="given-name"
                   [attr.aria-invalid]="attempted() && !firstName" />
            @if (attempted() && !firstName) {
              <span class="field-error">{{ locale.t('pratiyogita.settings.firstNameError') }}</span>
            }
          </div>
          <div class="field">
            <label for="lastName">{{ locale.t('pratiyogita.settings.lastName') }}</label>
            <input id="lastName" [(ngModel)]="lastName" name="lastName" autocomplete="family-name" />
          </div>
          <div class="field">
            <label for="classGrade">{{ locale.t('pratiyogita.settings.classGrade') }}</label>
            <input id="classGrade" [(ngModel)]="classGrade" name="classGrade" [placeholder]="locale.t('pratiyogita.settings.classPlaceholder')" inputmode="numeric" />
          </div>
          <div class="field">
            <label for="dob">{{ locale.t('pratiyogita.settings.dob') }}</label>
            <input id="dob" type="date" [(ngModel)]="dateOfBirth" name="dateOfBirth" />
          </div>
          <div class="field">
            <label for="phone">{{ locale.t('pratiyogita.settings.phone') }}</label>
            <input id="phone" type="tel" [(ngModel)]="phone" name="phone" autocomplete="tel" inputmode="tel" />
          </div>
        </div>
        <button type="button" class="btn btn-primary" (click)="saveProfile()" [disabled]="savingProfile()">
          @if (savingProfile()) { <span class="btn-spin" aria-hidden="true"></span>{{ locale.t('pratiyogita.common.saving') }} } @else { {{ locale.t('pratiyogita.settings.saveProfile') }} }
        </button>
        <div aria-live="polite">
          @if (saved()) {
            <p class="notice" role="status">{{ locale.t('pratiyogita.settings.saved') }}</p>
          }
          @if (saveError()) {
            <p class="error-text" role="alert">{{ locale.t(saveError()!) }}</p>
          }
        </div>
      </section>

      <section class="card">
        <h2>{{ locale.t('pratiyogita.settings.appearance') }}</h2>
        <div class="row" role="group" [attr.aria-label]="locale.t('pratiyogita.settings.appearance')">
          <button type="button" class="btn" [class.btn-primary]="theme.theme() === 'light'"
                  [class.btn-outline]="theme.theme() !== 'light'" [attr.aria-pressed]="theme.theme() === 'light'"
                  (click)="theme.set('light')">
            <span aria-hidden="true">☀️</span> {{ locale.t('pratiyogita.settings.themeLight') }}
          </button>
          <button type="button" class="btn" [class.btn-primary]="theme.theme() === 'dark'"
                  [class.btn-outline]="theme.theme() !== 'dark'" [attr.aria-pressed]="theme.theme() === 'dark'"
                  (click)="theme.set('dark')">
            <span aria-hidden="true">🌙</span> {{ locale.t('pratiyogita.settings.themeDark') }}
          </button>
        </div>
      </section>

      <section class="card">
        <h2>{{ locale.t('pratiyogita.settings.language') }}</h2>
        <div class="field lang-field">
          <label for="language" class="sr-only">{{ locale.t('pratiyogita.settings.language') }}</label>
          <select id="language" [ngModel]="locale.language()" name="language" (ngModelChange)="locale.set($event)"
                  [disabled]="!locale.canSwitch()">
            @for (l of locale.availableLanguages(); track l.code) {
              <option [value]="l.code" [attr.lang]="l.code">{{ l.label }}</option>
            }
          </select>
          @if (!locale.canSwitch()) {
            <small>{{ locale.tf('pratiyogita.settings.languageLocked', { by: controlledByLabel() }) }}</small>
          } @else {
            <small>{{ locale.t('pratiyogita.settings.languageHint') }}</small>
          }
        </div>
      </section>
    </div>
  `,
  styles: `
    .settings-sections { max-width: 640px; }
    .details-grid { display: grid; grid-template-columns: auto 1fr; gap: var(--space-2) var(--space-4); margin: 0 0 var(--space-4); }
    .details-grid dt { color: var(--fg-muted); font-weight: 600; }
    .details-grid dd { margin: 0; }
    .profile-heading { margin-top: var(--space-6); }
    .profile-grid { grid-template-columns: repeat(2, 1fr); gap: var(--space-4); margin-bottom: var(--space-4); }
    @media (max-width: 560px) { .profile-grid { grid-template-columns: 1fr; } }
    .lang-field select { max-width: 260px; }
    .error-text { margin-top: var(--space-4); margin-bottom: 0; }
    .details-grid dd { overflow-wrap: anywhere; }
  `,
})
export class SettingsComponent {
  protected readonly auth = inject(AuthService);
  protected readonly theme = inject(ThemeService);
  protected readonly locale = inject(LocaleService);
  protected readonly ecosystem = inject(EcosystemConfigService);
  private profileApi = inject(StudentProfileService);
  private schoolsApi = inject(SchoolsService);

  protected readonly languages = SUPPORTED_LANGUAGES;
  protected readonly schools = signal<School[]>([]);
  protected readonly saved = signal(false);
  protected readonly savingProfile = signal(false);
  protected readonly saveError = signal<string | null>(null);
  /** Set after the first save attempt so required-field hints only appear once they're useful. */
  protected readonly attempted = signal(false);
  protected selectedLanguage = this.locale.language();

  protected schoolId = '';
  protected firstName = '';
  protected lastName = '';
  protected classGrade = '';
  protected dateOfBirth = '';
  protected phone = '';

  constructor() {
    this.schoolsApi.getApproved().subscribe((list) => this.schools.set(list));
    this.profileApi.getMine().subscribe({
      next: (p: StudentProfile) => {
        this.schoolId = p.schoolId;
        this.firstName = p.firstName;
        this.lastName = p.lastName ?? '';
        this.classGrade = p.classGrade ?? '';
        this.dateOfBirth = p.dateOfBirth?.slice(0, 10) ?? '';
        this.phone = p.phone ?? '';
      },
      error: () => {}, // no profile yet — form just starts blank
    });
  }

  protected roleLabels(roles: string[]): string {
    if (!roles?.length) return this.locale.t('pratiyogita.settings.roleMember');
    return roles.map((r) => this.locale.t(`pratiyogita.roles.${r}`, r)).join(', ');
  }

  protected controlledByLabel(): string {
    const by = this.locale.policy().controlledBy;
    return this.locale.t(`pratiyogita.policy.controlledBy.${by}`, by);
  }

  saveProfile(): void {
    this.attempted.set(true);
    if (!this.schoolId || !this.firstName || this.savingProfile()) return;
    this.saved.set(false);
    this.saveError.set(null);
    this.savingProfile.set(true);
    this.profileApi
      .upsertMine({
        schoolId: this.schoolId,
        firstName: this.firstName,
        lastName: this.lastName || undefined,
        classGrade: this.classGrade || undefined,
        dateOfBirth: this.dateOfBirth || undefined,
        phone: this.phone || undefined,
      })
      .pipe(finalize(() => this.savingProfile.set(false)))
      .subscribe({
        next: () => this.saved.set(true),
        error: () => this.saveError.set('pratiyogita.settings.saveError'),
      });
  }
}
