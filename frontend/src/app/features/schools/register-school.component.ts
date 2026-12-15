import { Component, inject, signal } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { finalize } from 'rxjs';
import { SchoolsService } from '../../core/services/schools.service';
import { LocaleService } from '../../core/services/locale.service';

@Component({
  selector: 'app-register-school',
  imports: [FormsModule],
  template: `
    <header class="page-intro">
      <h1>{{ locale.t('pratiyogita.registerSchool.title') }}</h1>
      <p>{{ locale.t('pratiyogita.registerSchool.subtitle') }}</p>
    </header>

    <form class="card form-card" #schoolForm="ngForm" novalidate (ngSubmit)="schoolForm.valid ? submit() : markAllTouched(schoolForm)">
      <p class="form-hint"><span class="req" aria-hidden="true">*</span> {{ locale.t('pratiyogita.common.requiredFields') }}</p>
      <div class="field">
        <label for="name">{{ locale.t('pratiyogita.registerSchool.schoolName') }}<span class="req" aria-hidden="true">*</span></label>
        <input id="name" [(ngModel)]="name" name="name" #nameCtl="ngModel" required maxlength="200"
               autocomplete="organization"
               [attr.aria-invalid]="nameCtl.invalid && nameCtl.touched"
               [attr.aria-describedby]="nameCtl.invalid && nameCtl.touched ? 'name-error' : null" />
        @if (nameCtl.invalid && nameCtl.touched) {
          <span id="name-error" class="field-error">{{ locale.t('pratiyogita.registerSchool.nameError') }}</span>
        }
      </div>
      <div class="field">
        <label for="contactEmail">{{ locale.t('pratiyogita.registerSchool.contactEmail') }}<span class="req" aria-hidden="true">*</span></label>
        <input id="contactEmail" type="email" [(ngModel)]="contactEmail" name="contactEmail" #emailCtl="ngModel"
               required email maxlength="254" autocomplete="email" inputmode="email"
               [attr.aria-invalid]="emailCtl.invalid && emailCtl.touched"
               [attr.aria-describedby]="emailCtl.invalid && emailCtl.touched ? 'email-error' : null" />
        @if (emailCtl.invalid && emailCtl.touched) {
          <span id="email-error" class="field-error">{{ locale.t('pratiyogita.registerSchool.emailError') }}</span>
        }
      </div>
      <div class="field">
        <label for="contactPhone">{{ locale.t('pratiyogita.registerSchool.contactPhone') }}</label>
        <input id="contactPhone" type="tel" [(ngModel)]="contactPhone" name="contactPhone" maxlength="20"
               autocomplete="tel" inputmode="tel" />
      </div>
      <div class="field">
        <label for="address">{{ locale.t('pratiyogita.registerSchool.address') }}</label>
        <input id="address" [(ngModel)]="address" name="address" maxlength="300" autocomplete="street-address" />
      </div>
      <button type="submit" class="btn btn-primary" [disabled]="submitting()">
        @if (submitting()) { <span class="btn-spin" aria-hidden="true"></span>{{ locale.t('pratiyogita.common.submitting') }} } @else { {{ locale.t('pratiyogita.registerSchool.submit') }} }
      </button>

      <div aria-live="polite">
        @if (submitted()) {
          <p class="notice" role="status">{{ locale.t('pratiyogita.registerSchool.thanks') }}</p>
        }
        @if (error()) {
          <p class="error-text" role="alert">{{ locale.t(error()!) }}</p>
        }
      </div>
    </form>
  `,
  styles: `
    .form-card { max-width: 520px; }
    .form-hint { font-size: 0.8rem; margin-bottom: var(--space-4); }
    .form-hint .req { color: var(--danger-500); }
    .error-text { margin-top: var(--space-3); margin-bottom: 0; }
  `,
})
export class RegisterSchoolComponent {
  private schoolsApi = inject(SchoolsService);
  protected readonly locale = inject(LocaleService);
  protected readonly submitted = signal(false);
  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);

  protected name = '';
  protected contactEmail = '';
  protected contactPhone = '';
  protected address = '';

  markAllTouched(form: NgForm): void {
    form.form.markAllAsTouched();
  }

  submit(): void {
    if (this.submitting()) return;
    this.error.set(null);
    this.submitted.set(false);
    this.submitting.set(true);
    this.schoolsApi
      .register({
        name: this.name,
        contactEmail: this.contactEmail,
        contactPhone: this.contactPhone || undefined,
        address: this.address || undefined,
      })
      .pipe(finalize(() => this.submitting.set(false)))
      .subscribe({
        next: () => this.submitted.set(true),
        error: () => this.error.set('pratiyogita.registerSchool.submitError'),
      });
  }
}
