import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { LeaderboardService } from '../../core/services/leaderboard.service';
import { LocationsService } from '../../core/services/locations.service';
import { CategoriesService } from '../../core/services/categories.service';
import { LocaleService } from '../../core/services/locale.service';
import { CompetitionCategory, Location, TopContributor, TopperEntry } from '../../core/models/domain.models';
import { LoadingStateComponent } from '../shared/loading/loading-state.component';

@Component({
  selector: 'app-leaderboard',
  imports: [FormsModule, LoadingStateComponent],
  template: `
    <header class="page-intro">
      <h1>{{ locale.t('pratiyogita.leaderboard.title') }}</h1>
      <p>{{ locale.t('pratiyogita.leaderboard.subtitle') }}</p>
    </header>

    <div class="card filter-bar" role="search" [attr.aria-label]="locale.t('pratiyogita.leaderboard.filterLabel')">
      <div class="field">
        <label for="city">{{ locale.t('pratiyogita.leaderboard.city') }}</label>
        <select id="city" [(ngModel)]="city" (ngModelChange)="reload()">
          <option value="">{{ locale.t('pratiyogita.leaderboard.allCities') }}</option>
          @for (c of cities(); track c) {
            <option [value]="c">{{ c }}</option>
          }
        </select>
      </div>
      <div class="field">
        <label for="category">{{ locale.t('pratiyogita.leaderboard.category') }}</label>
        <select id="category" [(ngModel)]="category" (ngModelChange)="reload()">
          <option value="">{{ locale.t('pratiyogita.leaderboard.allCategories') }}</option>
          @for (c of categories(); track c.id) {
            <option [value]="c.name">{{ c.name }}</option>
          }
        </select>
      </div>
      @if (city || category) {
        <button type="button" class="btn btn-outline clear-btn" (click)="clearFilters()">{{ locale.t('pratiyogita.common.clearFilters') }}</button>
      }
    </div>

    @if (loadingToppers()) {
      <app-loading-state variant="rows" [count]="5" [label]="locale.t('pratiyogita.leaderboard.loading')" />
    } @else if (toppersError()) {
      <app-loading-state [error]="toppersError() ? locale.t(toppersError()!) : null" (retry)="reload()" />
    } @else if (toppers().length) {
      <div class="table-wrap" role="region" [attr.aria-label]="locale.t('pratiyogita.leaderboard.title')" tabindex="0">
        <table>
          <caption class="sr-only">{{ locale.t('pratiyogita.leaderboard.title') }}</caption>
          <thead>
            <tr>
              <th scope="col" class="num">{{ locale.t('pratiyogita.leaderboard.col.rank') }}</th>
              <th scope="col">{{ locale.t('pratiyogita.leaderboard.col.student') }}</th>
              <th scope="col">{{ locale.t('pratiyogita.leaderboard.col.school') }}</th>
              <th scope="col">{{ locale.t('pratiyogita.leaderboard.col.city') }}</th>
              <th scope="col">{{ locale.t('pratiyogita.leaderboard.col.competition') }}</th>
              <th scope="col" class="num">{{ locale.t('pratiyogita.leaderboard.col.score') }}</th>
            </tr>
          </thead>
          <tbody>
            @for (t of toppers(); track t.studentProfileId + t.competitionId) {
              <tr>
                <td class="num">
                  <span class="rank-chip" [attr.data-rank]="(t.rank ?? 99) <= 3 ? t.rank : null">{{ t.rank != null ? locale.formatNumber(t.rank) : '–' }}</span>
                </td>
                <th scope="row" class="student">{{ t.studentName }}</th>
                <td>{{ t.schoolName }}</td>
                <td>{{ t.city }}</td>
                <td>{{ t.competitionName }}</td>
                <td class="num score">{{ locale.formatNumber(t.score) }}</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    } @else {
      <div class="empty-state">{{ locale.t('pratiyogita.leaderboard.empty') }}</div>
    }

    <h2 class="contributors-heading">{{ locale.t('pratiyogita.leaderboard.topContributors') }}</h2>
    @if (loadingContributors()) {
      <app-loading-state variant="rows" [count]="3" [label]="locale.t('pratiyogita.leaderboard.loadingContributors')" />
    } @else if (contributorsError()) {
      <app-loading-state [error]="contributorsError() ? locale.t(contributorsError()!) : null" (retry)="loadContributors()" />
    } @else if (contributors().length) {
      <ol class="contributors-list">
        @for (c of contributors(); track c.name; let i = $index) {
          <li class="card row">
            <span class="rank">#{{ locale.formatNumber(i + 1) }}</span>
            <span class="name">{{ c.name }}</span>
            <span class="amount">{{ locale.formatCurrency(c.total) }}</span>
            <span class="badge">{{ contributionCount(c.contributionCount) }}</span>
          </li>
        }
      </ol>
    } @else {
      <div class="empty-state">{{ locale.t('pratiyogita.leaderboard.noContributors') }}</div>
    }
  `,
  styles: `
    .filter-bar { display: flex; gap: var(--space-4) var(--space-6); margin-bottom: var(--space-6); flex-wrap: wrap; align-items: flex-end; padding: var(--space-4) var(--space-6); }
    .filter-bar .field { margin-bottom: 0; min-width: 200px; flex: 1 1 200px; }
    .clear-btn { flex: none; }
    .student { font-weight: 600; color: var(--fg); background: transparent; text-transform: none; letter-spacing: 0; font-size: 0.9rem; }
    .score { font-weight: 700; }
    .rank-chip {
      display: inline-grid;
      place-items: center;
      min-width: 1.9rem;
      height: 1.9rem;
      padding: 0 0.35rem;
      border-radius: 999px;
      font-weight: 800;
      color: var(--fg-muted);
    }
    .rank-chip[data-rank='1'] { background: #fde68a; color: #78350f; }
    .rank-chip[data-rank='2'] { background: #e5e7eb; color: #374151; }
    .rank-chip[data-rank='3'] { background: #fed7aa; color: #7c2d12; }
    @media (max-width: 560px) {
      .filter-bar { padding: var(--space-4); }
      .contributors-list li { flex-wrap: wrap; }
    }
    .contributors-heading { margin-top: var(--space-8); }
    .contributors-list { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: var(--space-3); }
    .contributors-list li { justify-content: flex-start; }
    .rank { font-weight: 800; color: var(--brand-600); width: 2.5rem; }
    .name { flex: 1; font-weight: 600; }
    .amount { font-weight: 700; }
  `,
})
export class LeaderboardComponent {
  private leaderboardApi = inject(LeaderboardService);
  private locationsApi = inject(LocationsService);
  private categoriesApi = inject(CategoriesService);
  protected readonly locale = inject(LocaleService);

  protected readonly toppers = signal<TopperEntry[]>([]);
  protected readonly contributors = signal<TopContributor[]>([]);
  protected readonly loadingToppers = signal(true);
  protected readonly loadingContributors = signal(true);
  protected readonly toppersError = signal<string | null>(null);
  protected readonly contributorsError = signal<string | null>(null);
  protected readonly cities = signal<string[]>([]);
  protected readonly categories = signal<CompetitionCategory[]>([]);
  protected city = '';
  protected category = '';

  constructor() {
    this.reload();
    this.loadContributors();
    // City/category options are admin-managed master data, not free text — keeps filtering reliable.
    this.locationsApi
      .getAll()
      .subscribe((list: Location[]) => this.cities.set([...new Set(list.map((l) => l.city))].sort()));
    this.categoriesApi.getAll().subscribe((list) => this.categories.set(list));
  }

  reload(): void {
    this.loadingToppers.set(true);
    this.toppersError.set(null);
    this.leaderboardApi
      .getToppers({ city: this.city || undefined, category: this.category || undefined })
      .pipe(finalize(() => this.loadingToppers.set(false)))
      .subscribe({
        next: (list) => this.toppers.set(list),
        error: () => this.toppersError.set('pratiyogita.leaderboard.loadError'),
      });
  }

  loadContributors(): void {
    this.loadingContributors.set(true);
    this.contributorsError.set(null);
    this.leaderboardApi
      .getTopContributors()
      .pipe(finalize(() => this.loadingContributors.set(false)))
      .subscribe({
        next: (list) => this.contributors.set(list),
        error: () => this.contributorsError.set('pratiyogita.leaderboard.contributorsLoadError'),
      });
  }

  protected contributionCount(count: number): string {
    const form = new Intl.PluralRules(this.locale.intlLocale()).select(count) === 'one' ? 'one' : 'other';
    return this.locale.tf(`pratiyogita.leaderboard.contributionCount.${form}`, { count: this.locale.formatNumber(count) });
  }

  clearFilters(): void {
    this.city = '';
    this.category = '';
    this.reload();
  }
}
