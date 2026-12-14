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
    <h1>{{ locale.t('pratiyogita.settings.title', 'Settings') }}</h1>

    <div class="stack settings-sections">
      <section class="card">
        <h2>{{ locale.t('pratiyogita.settings.myDetails', 'My details') }}</h2>
        <p>
          Your account (name, email, sign-in) is managed centrally in your
          <a [href]="ecosystem.adminPortalUrl()" target="_blank" rel="noopener">SSO Identity Portal</a>.
        </p>
        @if (auth.user(); as u) {
          <dl class="details-grid">
            <dt>Name</dt><dd>{{ u.displayName }}</dd>
            <dt>Email</dt><dd>{{ u.email }}</dd>
            <dt>Roles</dt><dd>{{ u.roles.join(', ') || 'Member' }}</dd>
          </dl>
        }

        <h3 class="profile-heading">Student profile</h3>
        <p>School, class and contact details used for competition registrations and results.</p>
        <div class="grid profile-grid">
          <div class="field">
            <label for="school">School<span class="req" aria-hidden="true">*</span></label>
            <select id="school" [(ngModel)]="schoolId" name="school" required
                    [attr.aria-invalid]="attempted() && !schoolId">
              <option value="" disabled>Select your school</option>
              @for (s of schools(); track s.id) {
                <option [value]="s.id">{{ s.name }}</option>
              }
            </select>
            @if (attempted() && !schoolId) {
              <span class="field-error">Choose your school.</span>
            }
            <small>Don't see your school? <a routerLink="/register-school">Register it</a> for admin approval.</small>
          </div>
          <div class="field">
            <label for="firstName">First name<span class="req" aria-hidden="true">*</span></label>
            <input id="firstName" [(ngModel)]="firstName" name="firstName" required autocomplete="given-name"
                   [attr.aria-invalid]="attempted() && !firstName" />
            @if (attempted() && !firstName) {
              <span class="field-error">Enter your first name.</span>
            }
          </div>
          <div class="field">
            <label for="lastName">Last name</label>
            <input id="lastName" [(ngModel)]="lastName" name="lastName" autocomplete="family-name" />
          </div>
          <div class="field">
            <label for="classGrade">Class</label>
            <input id="classGrade" [(ngModel)]="classGrade" name="classGrade" placeholder="e.g. 10" inputmode="numeric" />
          </div>
          <div class="field">
            <label for="dob">Date of birth</label>
            <input id="dob" type="date" [(ngModel)]="dateOfBirth" name="dateOfBirth" />
          </div>
          <div class="field">
            <label for="phone">Phone</label>
            <input id="phone" type="tel" [(ngModel)]="phone" name="phone" autocomplete="tel" inputmode="tel" />
          </div>
        </div>
        <button type="button" class="btn btn-primary" (click)="saveProfile()" [disabled]="savingProfile()">
          @if (savingProfile()) { <span class="btn-spin" aria-hidden="true"></span>Saving… } @else { Save profile }
        </button>
        <div aria-live="polite">
          @if (saved()) {
            <p class="notice" role="status">Saved.</p>
          }
          @if (saveError()) {
            <p class="error-text" role="alert">{{ saveError() }}</p>
          }
        </div>
      </section>

      <section class="card">
        <h2>{{ locale.t('pratiyogita.settings.appearance', 'Appearance') }}</h2>
        <div class="row" role="group" [attr.aria-label]="locale.t('pratiyogita.settings.appearance', 'Appearance')">
          <button type="button" class="btn" [class.btn-primary]="theme.theme() === 'light'"
                  [class.btn-outline]="theme.theme() !== 'light'" [attr.aria-pressed]="theme.theme() === 'light'"
                  (click)="theme.set('light')">
            <span aria-hidden="true">☀️</span> Light
          </button>
          <button type="button" class="btn" [class.btn-primary]="theme.theme() === 'dark'"
                  [class.btn-outline]="theme.theme() !== 'dark'" [attr.aria-pressed]="theme.theme() === 'dark'"
                  (click)="theme.set('dark')">
            <span aria-hidden="true">🌙</span> Dark
          </button>
        </div>
      </section>

      <section class="card">
        <h2>{{ locale.t('pratiyogita.settings.language', 'Language') }}</h2>
        <div class="field lang-field">
          <label for="language" class="sr-only">{{ locale.t('pratiyogita.settings.language', 'Language') }}</label>
          <select id="language" [ngModel]="locale.language()" name="language" (ngModelChange)="locale.set($event)"
                  [disabled]="!locale.canSwitch()">
            @for (l of locale.availableLanguages(); track l.code) {
              <option [value]="l.code">{{ l.label }}</option>
            }
          </select>
          @if (!locale.canSwitch()) {
            <small>Language is locked by site/admin policy ({{ locale.policy().controlledBy }}).</small>
          } @else {
            <small>{{ locale.t('ecosystem.language.adminManaged', 'Controlled via Admin & Site Settings') }}</small>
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
        error: () => this.saveError.set('Could not save your profile right now — please try again.'),
      });
  }
}
