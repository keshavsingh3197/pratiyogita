import { Component, inject, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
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
  imports: [CurrencyPipe, FormsModule, LoadingStateComponent],
  template: `
    <header class="page-intro">
      <h1>{{ locale.t('pratiyogita.leaderboard.title', 'Top Performers') }}</h1>
      <p>{{ locale.t('pratiyogita.leaderboard.subtitle', 'Filter by city or category to see location/field-wise rankings.') }}</p>
    </header>

    <div class="card filter-bar" role="search" aria-label="Filter top performers">
      <div class="field">
        <label for="city">{{ locale.t('pratiyogita.leaderboard.city', 'City') }}</label>
        <select id="city" [(ngModel)]="city" (ngModelChange)="reload()">
          <option value="">{{ locale.t('pratiyogita.leaderboard.allCities', 'All cities') }}</option>
          @for (c of cities(); track c) {
            <option [value]="c">{{ c }}</option>
          }
        </select>
      </div>
      <div class="field">
        <label for="category">{{ locale.t('pratiyogita.leaderboard.category', 'Category') }}</label>
        <select id="category" [(ngModel)]="category" (ngModelChange)="reload()">
          <option value="">{{ locale.t('pratiyogita.leaderboard.allCategories', 'All categories') }}</option>
          @for (c of categories(); track c.id) {
            <option [value]="c.name">{{ c.name }}</option>
          }
        </select>
      </div>
      @if (city || category) {
        <button type="button" class="btn btn-outline clear-btn" (click)="clearFilters()">Clear filters</button>
      }
    </div>

    @if (loadingToppers()) {
      <app-loading-state variant="rows" [count]="5" label="Loading top performers…" />
    } @else if (toppersError()) {
      <app-loading-state [error]="toppersError()" (retry)="reload()" />
    } @else if (toppers().length) {
      <div class="table-wrap" role="region" aria-label="Top performers" tabindex="0">
        <table>
          <caption class="sr-only">{{ locale.t('pratiyogita.leaderboard.title', 'Top Performers') }}</caption>
          <thead>
            <tr>
              <th scope="col" class="num">Rank</th>
              <th scope="col">Student</th>
              <th scope="col">School</th>
              <th scope="col">City</th>
              <th scope="col">Competition</th>
              <th scope="col" class="num">Score</th>
            </tr>
          </thead>
          <tbody>
            @for (t of toppers(); track t.studentProfileId + t.competitionId) {
              <tr>
                <td class="num">
                  <span class="rank-chip" [attr.data-rank]="(t.rank ?? 99) <= 3 ? t.rank : null">{{ t.rank ?? '–' }}</span>
                </td>
                <th scope="row" class="student">{{ t.studentName }}</th>
                <td>{{ t.schoolName }}</td>
                <td>{{ t.city }}</td>
                <td>{{ t.competitionName }}</td>
                <td class="num score">{{ t.score }}</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    } @else {
      <div class="empty-state">No results published yet for these filters.</div>
    }

    <h2 class="contributors-heading">{{ locale.t('pratiyogita.leaderboard.topContributors', 'Top contributors') }}</h2>
    @if (loadingContributors()) {
      <app-loading-state variant="rows" [count]="3" label="Loading top contributors…" />
    } @else if (contributorsError()) {
      <app-loading-state [error]="contributorsError()" (retry)="loadContributors()" />
    } @else if (contributors().length) {
      <ol class="contributors-list">
        @for (c of contributors(); track c.name; let i = $index) {
          <li class="card row">
            <span class="rank">#{{ i + 1 }}</span>
            <span class="name">{{ c.name }}</span>
            <span class="amount">{{ c.total | currency: 'INR' : 'symbol' : '1.0-2' }}</span>
            <span class="badge">{{ c.contributionCount }} contribution(s)</span>
          </li>
        }
      </ol>
    } @else {
      <div class="empty-state">No verified contributions yet.</div>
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
        error: () => this.toppersError.set('Could not load rankings right now. Please try again.'),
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
        error: () => this.contributorsError.set('Could not load contributors right now. Please try again.'),
      });
  }

  clearFilters(): void {
    this.city = '';
    this.category = '';
    this.reload();
  }
}
