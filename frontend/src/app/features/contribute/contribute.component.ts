import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { ContributionsService } from '../../core/services/contributions.service';
import { SettingsService } from '../../core/services/settings.service';
import { AuthService } from '../../core/services/auth.service';
import { LocaleService } from '../../core/services/locale.service';
import { EcosystemConfigService } from '../../core/services/ecosystem-config.service';
import { LoadingStateComponent } from '../shared/loading/loading-state.component';

@Component({
  selector: 'app-contribute',
  imports: [FormsModule, RouterLink, LoadingStateComponent],
  template: `
    <header class="page-intro">
      <h1>{{ locale.t('pratiyogita.contribute.title') }}</h1>
      <p>
        {{ locale.t('pratiyogita.contribute.subtitle') }}
      </p>
    </header>

    <div class="grid contribute-grid">
      @if (!upiChecked()) {
        <app-loading-state variant="cards" [count]="1" [label]="locale.t('pratiyogita.contribute.checkingUpi')" />
      }
      @if (upiChecked()) {
        @if (upi(); as u) {
          <div class="card upi-card">
            <span class="badge">{{ locale.t('pratiyogita.contribute.payViaUpi') }}</span>
            <h3>{{ u.payeeName }}</h3>

            @if (qrDataUrl(); as qr) {
              <img [src]="qr" [alt]="locale.t('pratiyogita.contribute.qrAlt')" class="qr-image" />
            }

            <p class="vpa">{{ u.vpa }}</p>
            <a [href]="u.link" class="btn btn-accent">{{ locale.t('pratiyogita.contribute.openUpiApp') }}</a>

            <p class="security-note" role="note">
              <span aria-hidden="true">⚠️</span> {{ locale.t('pratiyogita.contribute.securityNoteBefore') }}
              <strong>{{ u.vpa }}</strong> {{ locale.t('pratiyogita.contribute.securityNoteAfter') }}
            </p>
          </div>
        } @else {
          <div class="card upi-card">
            <p>{{ locale.t('pratiyogita.contribute.notConfigured') }}</p>
            <p>{{ locale.t('pratiyogita.contribute.notConfiguredHint') }}</p>

            @if (auth.hasRole('Admin')) {
              @if (showConfigureForm()) {
                <div class="stack configure-form">
                  <div class="field">
                    <label for="cfgVpa">{{ locale.t('pratiyogita.contribute.upiVpa') }}</label>
                    <input id="cfgVpa" [(ngModel)]="configVpa" name="cfgVpa" [placeholder]="locale.t('pratiyogita.contribute.vpaPlaceholder')" />
                  </div>
                  <div class="field">
                    <label for="cfgPayee">{{ locale.t('pratiyogita.contribute.payeeName') }}</label>
                    <input id="cfgPayee" [(ngModel)]="configPayeeName" name="cfgPayee" [placeholder]="ecosystem.siteName()" />
                  </div>
                  <button type="button" class="btn btn-primary" (click)="saveConfig()" [disabled]="savingConfig()">
                    @if (savingConfig()) { <span class="btn-spin" aria-hidden="true"></span>{{ locale.t('pratiyogita.common.saving') }} } @else { {{ locale.t('pratiyogita.common.save') }} }
                  </button>
                </div>
              } @else {
                <button type="button" class="btn btn-outline" (click)="showConfigureForm.set(true)">
                  {{ locale.t('pratiyogita.contribute.configureNow') }}
                </button>
              }
              @if (configError()) {
                <p class="error-text" role="alert">{{ locale.t(configError()!) }}</p>
              }
              <p class="admin-hint">
                {{ locale.t('pratiyogita.contribute.adminHintBefore') }}
                <a routerLink="/admin/data">{{ locale.t('pratiyogita.nav.manageData') }}</a> {{ locale.t('pratiyogita.contribute.adminHintAfter') }}
              </p>
            }
          </div>
        }
      }

      <form class="card" novalidate (submit)="submit(); $event.preventDefault()">
        <h2 class="form-title">{{ locale.t('pratiyogita.contribute.formTitle') }}</h2>
        <div class="field">
          <label for="amount">{{ locale.t('pratiyogita.contribute.amount') }}<span class="req" aria-hidden="true">*</span></label>
          <input id="amount" type="number" [(ngModel)]="amount" name="amount" required min="1" inputmode="decimal"
                 [attr.aria-invalid]="attempted() && !amountValid()" />
          @if (attempted() && !amountValid()) {
            <span class="field-error">{{ locale.t('pratiyogita.contribute.amountError') }}</span>
          }
        </div>
        <div class="field">
          <label for="name">{{ locale.t('pratiyogita.common.name') }}</label>
          <input id="name" [(ngModel)]="name" name="name" [disabled]="anonymous" autocomplete="name" maxlength="120" />
        </div>
        <div class="field">
          <label for="email">{{ locale.t('pratiyogita.common.email') }}</label>
          <input id="email" type="email" [(ngModel)]="email" name="email" autocomplete="email" inputmode="email" maxlength="254" />
        </div>
        <div class="field">
          <label for="ref">{{ locale.t('pratiyogita.contribute.ref') }}<span class="req" aria-hidden="true">*</span></label>
          <input id="ref" [(ngModel)]="transactionRef" name="transactionRef" required maxlength="64" autocomplete="off"
                 aria-describedby="ref-hint" [attr.aria-invalid]="attempted() && !transactionRef.trim()" />
          <small id="ref-hint">{{ locale.t('pratiyogita.contribute.refHint') }}</small>
          @if (attempted() && !transactionRef.trim()) {
            <span class="field-error">{{ locale.t('pratiyogita.contribute.refError') }}</span>
          }
        </div>
        <label class="row anon-check">
          <input type="checkbox" [(ngModel)]="anonymous" name="anonymous" /> {{ locale.t('pratiyogita.contribute.anonymous') }}
        </label>
        <button type="submit" class="btn btn-primary" [disabled]="submitting()">
          @if (submitting()) { <span class="btn-spin" aria-hidden="true"></span>{{ locale.t('pratiyogita.common.submitting') }} } @else { {{ locale.t('pratiyogita.common.submit') }} }
        </button>

        <div aria-live="polite">
          @if (submitted()) {
            <p class="notice" role="status">{{ locale.t('pratiyogita.contribute.thanks') }}</p>
          }
          @if (submitError()) {
            <p class="error-text" role="alert">{{ locale.t(submitError()!) }}</p>
          }
        </div>
      </form>
    </div>
  `,
  styles: `
    .contribute-grid { grid-template-columns: 320px 1fr; align-items: start; }
    @media (max-width: 720px) { .contribute-grid { grid-template-columns: 1fr; } }
    .upi-card { text-align: center; }
    .qr-image { width: 180px; height: 180px; margin: var(--space-4) auto; display: block; border-radius: var(--radius-sm); }
    .vpa { font-weight: 700; font-size: 1.1rem; color: var(--fg); }
    .security-note { font-size: 0.78rem; text-align: left; margin-top: var(--space-4); margin-bottom: 0; }
    .configure-form { text-align: left; margin-top: var(--space-4); }
    .admin-hint { font-size: 0.8rem; margin-top: var(--space-4); margin-bottom: 0; }
    .anon-check { font-weight: 500; color: var(--fg-muted); margin-bottom: var(--space-4); }
    .anon-check input { width: auto; }
    .form-title { font-size: 1.1rem; margin-bottom: var(--space-4); }
    .error-text { margin-top: var(--space-4); margin-bottom: 0; }
  `,
})
export class ContributeComponent {
  private contributionsApi = inject(ContributionsService);
  private settingsApi = inject(SettingsService);
  protected readonly auth = inject(AuthService);
  protected readonly locale = inject(LocaleService);
  protected readonly ecosystem = inject(EcosystemConfigService);

  protected readonly upi = signal<{ link: string; vpa: string; payeeName: string } | null>(null);
  protected readonly upiChecked = signal(false);
  protected readonly qrDataUrl = signal<string | null>(null);
  protected readonly submitted = signal(false);
  protected readonly submitting = signal(false);
  protected readonly submitError = signal<string | null>(null);
  /** Set after the first submit so validation hints don't nag before the user has tried. */
  protected readonly attempted = signal(false);
  protected readonly savingConfig = signal(false);
  protected readonly showConfigureForm = signal(false);
  /** Translation keys (not text) so messages follow a later language switch. */
  protected readonly configError = signal<string | null>(null);

  protected amount: number | null = null;
  protected name = '';
  protected email = '';
  protected transactionRef = '';
  protected anonymous = false;
  protected configVpa = '';
  protected configPayeeName = '';

  constructor() {
    this.loadUpiLink();
  }

  private loadUpiLink(): void {
    this.contributionsApi.getUpiLink().subscribe({
      next: (res) => {
        this.upiChecked.set(true);
        this.upi.set(null);
        this.qrDataUrl.set(null);
        if (res.configured && res.link && res.vpa) {
          this.upi.set({ link: res.link, vpa: res.vpa, payeeName: res.payeeName });
          this.generateQr(res.link);
        }
      },
      error: () => this.upiChecked.set(true),
    });
  }

  /** Generated entirely client-side (no third-party QR API) so the UPI link/VPA never leaves the
   *  browser just to render a code — it only ever encodes what's already shown as plain text. */
  private generateQr(link: string): void {
    import('qrcode')
      .then((QRCode) => QRCode.toDataURL(link, { margin: 1, width: 200 }))
      .then((dataUrl) => this.qrDataUrl.set(dataUrl))
      .catch(() => this.qrDataUrl.set(null));
  }

  saveConfig(): void {
    if (!this.configVpa || this.savingConfig()) return;
    this.savingConfig.set(true);
    this.configError.set(null);
    this.settingsApi
      .updatePayments({ upiVpa: this.configVpa, payeeName: this.configPayeeName || 'Pratiyogita' })
      .pipe(finalize(() => this.savingConfig.set(false)))
      .subscribe({
        next: () => {
          this.showConfigureForm.set(false);
          this.loadUpiLink();
        },
        error: () => this.configError.set('pratiyogita.contribute.configSaveError'),
      });
  }

  protected amountValid(): boolean {
    return !!this.amount && this.amount >= 1;
  }

  submit(): void {
    this.attempted.set(true);
    const amount = this.amount;
    if (!amount || amount < 1 || !this.transactionRef.trim() || this.submitting()) return;
    this.submitted.set(false);
    this.submitError.set(null);
    this.submitting.set(true);
    this.contributionsApi
      .submit({
        contributorName: this.name || 'Anonymous',
        email: this.email || undefined,
        amount,
        method: 'Upi',
        transactionRef: this.transactionRef,
        isAnonymous: this.anonymous,
      })
      .pipe(finalize(() => this.submitting.set(false)))
      .subscribe({
        next: () => this.submitted.set(true),
        error: () => this.submitError.set('pratiyogita.contribute.submitError'),
      });
  }
}
