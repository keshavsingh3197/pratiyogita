import { Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { finalize } from 'rxjs';
import { NewsService } from '../../core/services/news.service';
import { LocaleService } from '../../core/services/locale.service';
import { NewsPost } from '../../core/models/domain.models';
import { LoadingStateComponent } from '../shared/loading/loading-state.component';

@Component({
  selector: 'app-news',
  imports: [DatePipe, LoadingStateComponent],
  template: `
    <header class="page-intro">
      <h1>{{ locale.t('pratiyogita.news.title', 'News') }}</h1>
      <p>{{ locale.t('pratiyogita.news.subtitle', "What's next — results announcements, deadlines and upcoming events.") }}</p>
    </header>

    @if (loading() && !posts().length) {
      <app-loading-state variant="rows" [count]="4" label="Loading latest announcements…" />
    } @else if (error() && !posts().length) {
      <app-loading-state [error]="error()" (retry)="loadNews()" />
    } @else if (posts().length) {
      <ul class="stack news-list" role="list">
        @for (post of posts(); track post.id) {
          <li>
            <article class="card news-card" [attr.aria-labelledby]="'news-' + post.id">
              <div class="news-top">
                @if (post.publishedAt) {
                  <time class="meta" [attr.datetime]="post.publishedAt">{{ post.publishedAt | date: 'mediumDate' }}</time>
                }
                @if (isRecent(post)) {
                  <span class="badge badge-ok">{{ locale.t('pratiyogita.news.new', 'New') }}</span>
                }
              </div>
              <h2 class="news-title" [id]="'news-' + post.id">{{ post.title }}</h2>
              @if (post.summary) {
                <p>{{ post.summary }}</p>
              }
              @if (post.tags.length) {
                <ul class="tags" role="list" [attr.aria-label]="locale.t('pratiyogita.news.tags', 'Tags')">
                  @for (tag of post.tags; track tag) {
                    <li class="tag">#{{ tag }}</li>
                  }
                </ul>
              }
            </article>
          </li>
        }
      </ul>
    } @else {
      <div class="empty-state">{{ locale.t('pratiyogita.news.empty', 'No news yet — check back soon.') }}</div>
    }
  `,
  styles: `
    .news-list { max-width: 760px; list-style: none; margin: 0; padding: 0; }
    .news-card { border-left: 4px solid var(--brand-500); }
    .news-card p { margin-bottom: 0; overflow-wrap: anywhere; }
    .news-top { display: flex; align-items: center; gap: var(--space-2); flex-wrap: wrap; }
    .news-title { font-size: 1.1rem; margin-top: var(--space-1); overflow-wrap: anywhere; }
    .tags { display: flex; flex-wrap: wrap; gap: var(--space-2); list-style: none; margin: var(--space-3) 0 0; padding: 0; }
    .tag {
      font-size: 0.75rem; font-weight: 600; padding: 0.15rem 0.55rem; border-radius: 999px;
      background: var(--brand-50); color: var(--brand-700); border: 1px solid var(--border);
    }
    @media (max-width: 480px) {
      .news-card { padding: var(--space-4); }
    }
    .meta { color: var(--fg-muted); font-size: 0.78rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; }
  `,
})
export class NewsComponent {
  private newsApi = inject(NewsService);
  protected readonly locale = inject(LocaleService);
  protected readonly posts = signal<NewsPost[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  constructor() {
    this.loadNews();
  }

  /** Posts published in the last week get a "New" marker. */
  protected isRecent(post: NewsPost): boolean {
    if (!post.publishedAt) return false;
    const age = Date.now() - new Date(post.publishedAt).getTime();
    return age >= 0 && age < 7 * 24 * 60 * 60 * 1000;
  }

  loadNews(): void {
    this.loading.set(true);
    this.error.set(null);
    this.newsApi
      .getPublished()
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (list) => this.posts.set(list.map((p) => ({ ...p, tags: p.tags ?? [] }))),
        error: () => this.error.set('Could not load news right now. Please try again.'),
      });
  }
}
