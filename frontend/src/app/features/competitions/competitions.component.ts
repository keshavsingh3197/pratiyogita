import { Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { finalize } from 'rxjs';
import { CompetitionsService } from '../../core/services/competitions.service';
import { LocaleService } from '../../core/services/locale.service';
import { Competition } from '../../core/models/domain.models';
import { LoadingStateComponent } from '../shared/loading/loading-state.component';

@Component({
  selector: 'app-competitions',
  imports: [DatePipe, LoadingStateComponent],
  template: `
    <header class="page-intro">
      <h1>{{ locale.t('pratiyogita.competitions.title', 'Competitions & Tournaments') }}</h1>
      <p>{{ locale.t('pratiyogita.competitions.subtitle', 'Academic exams/olympiads and sports tournaments, side by side.') }}</p>
    </header>

    @if (loading() && !competitions().length) {
      <app-loading-state variant="cards" [count]="3" label="Loading competitions…" />
    } @else if (error() && !competitions().length) {
      <app-loading-state [error]="error()" (retry)="loadCompetitions()" />
    } @else if (competitions().length) {
      <div class="grid grid-cards">
        @for (c of competitions(); track c.id) {
          <article class="card card-hover comp-card">
            <div class="row badges">
              <span class="badge" [class.badge-warn]="c.type === 'Sports'">{{ c.type }}</span>
              <span class="badge badge-ok">{{ c.status }}</span>
            </div>
            <h2 class="comp-name">{{ c.name }}</h2>
            <p class="category">{{ c.category }} &middot; {{ c.level }}</p>
            <p class="meta">
              <span aria-hidden="true">📅</span>
              Starts <time [attr.datetime]="c.startsAt">{{ c.startsAt | date: 'mediumDate' }}</time>
            </p>
          </article>
        }
      </div>
    } @else {
      <div class="empty-state">{{ locale.t('pratiyogita.competitions.empty', 'No competitions published yet — check back soon.') }}</div>
    }
  `,
  styles: `
    .comp-card { display: flex; flex-direction: column; }
    .comp-name { font-size: 1.05rem; font-weight: 700; }
    .category { margin-bottom: var(--space-1); font-weight: 500; color: var(--fg); }
    .meta { margin: auto 0 0; padding-top: var(--space-3); font-size: 0.85rem; border-top: 1px solid var(--border); }
    .badges { margin-bottom: var(--space-3); }
  `,
})
export class CompetitionsComponent {
  private competitionsApi = inject(CompetitionsService);
  protected readonly locale = inject(LocaleService);
  protected readonly competitions = signal<Competition[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  constructor() {
    this.loadCompetitions();
  }

  loadCompetitions(): void {
    this.loading.set(true);
    this.error.set(null);
    this.competitionsApi
      .getAll()
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (list) => this.competitions.set(list),
        error: () => this.error.set('Could not load competitions right now. Please try again.'),
      });
  }
}
