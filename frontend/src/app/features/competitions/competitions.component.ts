import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { finalize } from 'rxjs';
import { CompetitionsService } from '../../core/services/competitions.service';
import { LocaleService } from '../../core/services/locale.service';
import { Competition, CompetitionStatus, CompetitionType } from '../../core/models/domain.models';
import { LoadingStateComponent } from '../shared/loading/loading-state.component';

type TypeFilter = 'all' | CompetitionType;

const STATUS_BADGE: Record<CompetitionStatus, string> = {
  Draft: 'badge-muted',
  RegistrationOpen: 'badge-ok',
  Ongoing: '',
  Completed: 'badge-muted',
  Cancelled: 'badge-danger',
};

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
      <div class="toolbar">
        <div class="seg" role="group" [attr.aria-label]="locale.t('pratiyogita.competitions.filterType', 'Filter by type')">
          @for (f of typeFilters; track f) {
            <button type="button" class="seg-btn" [class.active]="typeFilter() === f"
                    [attr.aria-pressed]="typeFilter() === f" (click)="typeFilter.set(f)">
              {{ typeLabel(f) }}
              <span class="seg-count">{{ countFor(f) }}</span>
            </button>
          }
        </div>
        <span class="result-count" aria-live="polite">
          {{ visible().length }} {{ locale.t('pratiyogita.competitions.shown', 'shown') }}
        </span>
      </div>

      @if (visible().length) {
        <ul class="grid grid-cards comp-list" role="list">
          @for (c of visible(); track c.id) {
            <li class="card card-hover comp-card" [class.is-sports]="c.type === 'Sports'">
              <div class="row badges">
                <span class="badge" [class.badge-warn]="c.type === 'Sports'">
                  <span aria-hidden="true">{{ c.type === 'Sports' ? '🏅' : '📘' }}</span>&nbsp;{{ typeLabel(c.type) }}
                </span>
                <span class="badge" [class]="statusClass(c.status)">{{ statusLabel(c.status) }}</span>
              </div>
              <h2 class="comp-name">{{ c.name }}</h2>
              <p class="category">{{ c.category }} &middot; {{ c.level }}</p>
              @if (c.description) {
                <p class="desc">{{ c.description }}</p>
              }
              <dl class="meta">
                <div>
                  <dt>{{ locale.t('pratiyogita.competitions.starts', 'Starts') }}</dt>
                  <dd><time [attr.datetime]="c.startsAt">{{ c.startsAt | date: 'mediumDate' }}</time></dd>
                </div>
                @if (c.status === 'RegistrationOpen' && c.registrationClosesAt) {
                  <div>
                    <dt>{{ locale.t('pratiyogita.competitions.registerBy', 'Register by') }}</dt>
                    <dd><time [attr.datetime]="c.registrationClosesAt">{{ c.registrationClosesAt | date: 'mediumDate' }}</time></dd>
                  </div>
                }
                @if (c.venue) {
                  <div>
                    <dt>{{ locale.t('pratiyogita.competitions.venue', 'Venue') }}</dt>
                    <dd>{{ c.venue }}</dd>
                  </div>
                }
              </dl>
            </li>
          }
        </ul>
      } @else {
        <div class="empty-state">
          {{ locale.t('pratiyogita.competitions.noneOfType', 'No competitions of this type yet.') }}
          <div class="empty-action">
            <button type="button" class="btn btn-outline" (click)="typeFilter.set('all')">
              {{ locale.t('pratiyogita.competitions.showAll', 'Show all competitions') }}
            </button>
          </div>
        </div>
      }
    } @else {
      <div class="empty-state">{{ locale.t('pratiyogita.competitions.empty', 'No competitions published yet — check back soon.') }}</div>
    }
  `,
  styles: `
    .toolbar {
      display: flex; align-items: center; justify-content: space-between; gap: var(--space-3);
      flex-wrap: wrap; margin-bottom: var(--space-5);
    }
    .seg {
      display: inline-flex; padding: 3px; gap: 3px; border: 1px solid var(--border);
      border-radius: 999px; background: var(--surface); max-width: 100%; overflow-x: auto;
    }
    .seg-btn {
      font: inherit; font-size: 0.85rem; font-weight: 600; border: 0; border-radius: 999px;
      padding: 0.4rem 0.9rem; background: transparent; color: var(--fg-muted); cursor: pointer;
      display: inline-flex; align-items: center; gap: 0.4rem; white-space: nowrap; min-height: 2.25rem;
    }
    .seg-btn:hover { color: var(--fg); }
    .seg-btn.active { background: var(--brand-600); color: var(--surface); }
    .seg-count {
      font-size: 0.72rem; padding: 0 0.4rem; border-radius: 999px; min-width: 1.4rem; text-align: center;
      background: color-mix(in srgb, currentColor 15%, transparent);
    }
    .result-count { color: var(--fg-muted); font-size: 0.85rem; }
    .comp-list { list-style: none; margin: 0; padding: 0; }
    .comp-card { display: flex; flex-direction: column; border-top: 3px solid var(--brand-500); }
    .comp-card.is-sports { border-top-color: var(--accent-500); }
    .comp-name { font-size: 1.05rem; font-weight: 700; overflow-wrap: anywhere; }
    .category { margin-bottom: var(--space-2); font-weight: 500; color: var(--fg); }
    .desc {
      font-size: 0.88rem; margin-bottom: var(--space-3);
      display: -webkit-box; -webkit-line-clamp: 3; line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden;
    }
    .meta {
      margin: auto 0 0; padding-top: var(--space-3); border-top: 1px solid var(--border);
      display: grid; gap: var(--space-1); font-size: 0.85rem;
    }
    .meta div { display: flex; justify-content: space-between; gap: var(--space-3); }
    .meta dt { color: var(--fg-muted); }
    .meta dd { margin: 0; font-weight: 600; text-align: right; overflow-wrap: anywhere; }
    .badges { margin-bottom: var(--space-3); }
    @media (max-width: 480px) {
      .seg { width: 100%; }
      .seg-btn { flex: 1 1 0; justify-content: center; }
    }
  `,
})
export class CompetitionsComponent {
  private competitionsApi = inject(CompetitionsService);
  protected readonly locale = inject(LocaleService);
  protected readonly competitions = signal<Competition[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly typeFilter = signal<TypeFilter>('all');
  protected readonly typeFilters: TypeFilter[] = ['all', 'Academic', 'Sports'];

  protected readonly visible = computed(() => {
    const f = this.typeFilter();
    const list = this.competitions();
    return f === 'all' ? list : list.filter((c) => c.type === f);
  });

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

  protected countFor(f: TypeFilter): number {
    const list = this.competitions();
    return f === 'all' ? list.length : list.filter((c) => c.type === f).length;
  }

  protected typeLabel(f: TypeFilter): string {
    switch (f) {
      case 'Academic':
        return this.locale.t('pratiyogita.competitions.typeAcademic', 'Academic');
      case 'Sports':
        return this.locale.t('pratiyogita.competitions.typeSports', 'Sports');
      default:
        return this.locale.t('pratiyogita.competitions.typeAll', 'All');
    }
  }

  protected statusLabel(s: CompetitionStatus): string {
    const fallback: Record<CompetitionStatus, string> = {
      Draft: 'Draft',
      RegistrationOpen: 'Registration open',
      Ongoing: 'Ongoing',
      Completed: 'Completed',
      Cancelled: 'Cancelled',
    };
    return this.locale.t(`pratiyogita.competitions.status.${s}`, fallback[s] ?? s);
  }

  protected statusClass(s: CompetitionStatus): string {
    return `badge ${STATUS_BADGE[s] ?? ''}`.trim();
  }
}
