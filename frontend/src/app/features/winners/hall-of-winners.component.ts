import { DatePipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { EcosystemConfigService } from '../../core/services/ecosystem-config.service';
import { LocaleService } from '../../core/services/locale.service';
import {
  ActiveQuiz,
  QuizWinnerRecord,
  VerifiedYouTubeChannel,
  WinnersService,
} from '../../core/services/winners.service';
import { AdSlotComponent } from '../shared/ad-slot/ad-slot.component';
import { LoadingStateComponent } from '../shared/loading/loading-state.component';

const VERIFY_SESSION_KEY = 'pratiyogita.yt.verify.proof';

interface StoredProof {
  channel: VerifiedYouTubeChannel;
  verificationToken: string;
  expiresAtUtc: string;
}

@Component({
  selector: 'app-hall-of-winners',
  standalone: true,
  imports: [FormsModule, DatePipe, AdSlotComponent, LoadingStateComponent],
  template: `
    <header class="page-intro">
      <span class="badge"><span aria-hidden="true">🏆</span>&nbsp;{{ locale.t('pratiyogita.nav.winners', 'Quiz Winners') }}</span>
      <h1>{{ locale.t('pratiyogita.winners.title', 'Hall of Winners — Live Stream Quiz') }}</h1>
      <p>{{ locale.t('pratiyogita.winners.subtitle', 'Verified viewers who answered live stream questions correctly and won via random selection.') }}</p>
    </header>

    <!-- Zero-Log Privacy Guarantee Banner -->
    <aside class="card privacy-banner" aria-labelledby="privacy-title">
      <strong id="privacy-title"><span aria-hidden="true">🛡️</span> Zero-Log Verification</strong>
      <p>{{ locale.t('pratiyogita.winners.privacyNote', 'Channel Verification Privacy: YouTube Sign-In reads your public channel name only in memory and NEVER logs or stores OAuth tokens or private data.') }}</p>
    </aside>

    <!-- Always-present live regions so screen readers announce messages as they appear. -->
    <div class="msg-region" role="alert">
      @if (error(); as err) {
        <div class="error-text msg-row">
          <span>{{ err }}</span>
          <button type="button" class="btn btn-outline btn-sm" (click)="error.set(null)"
                  [attr.aria-label]="locale.t('pratiyogita.common.dismiss', 'Dismiss')">✕</button>
        </div>
      }
    </div>
    <div class="msg-region" role="status">
      @if (notice(); as msg) {
        <div class="notice msg-row">
          <span>{{ msg }}</span>
          <button type="button" class="btn btn-outline btn-sm" (click)="notice.set(null)"
                  [attr.aria-label]="locale.t('pratiyogita.common.dismiss', 'Dismiss')">✕</button>
        </div>
      }
    </div>

    <!-- Active Live Stream Quiz Card -->
    <section class="card active-quiz-card" aria-labelledby="active-quiz-title" [attr.aria-busy]="loadingActive()">
      <div class="quiz-top-row">
        <div>
          <h2 id="active-quiz-title"><span aria-hidden="true">📺</span> {{ locale.t('pratiyogita.winners.activeQuiz', 'Active Live Quiz') }}</h2>
          @if (activeQuiz(); as q) {
            <span class="muted">{{ q.streamTitle }} · {{ q.streamChannelHandle }}</span>
          }
        </div>
        <button type="button" class="btn btn-outline" (click)="loadActiveQuiz()" [disabled]="loadingActive()">
          <span aria-hidden="true">↻</span> {{ isHindi() ? 'रीफ़्रेश' : 'Refresh' }}
        </button>
      </div>

      @if (loadingActive()) {
        <app-loading-state variant="rows" [count]="2" [label]="isHindi() ? 'लाइव क्विज़ लोड हो रहा है...' : 'Checking live stream quiz…'" />
      } @else if (activeError()) {
        <app-loading-state [error]="activeError()" (retry)="loadActiveQuiz()" />
      } @else if (activeQuiz(); as q) {
        <div class="quiz-body">
          <div class="quiz-badges">
            <span class="pill" [class.pill-live]="q.status === 'Open'" [class.pill-drawn]="q.status === 'Drawn'">
              {{ q.status === 'Open' ? (isHindi() ? '🟢 लाइव — उत्तर खुले हैं' : '🟢 OPEN FOR ANSWERS') : (q.status === 'Drawn' ? (isHindi() ? '🏆 विजेता घोषित' : '🏆 WINNER DRAWN') : '⏳ CLOSED') }}
            </span>
            <span class="pill"><span aria-hidden="true">👥</span> {{ q.totalEntrants }} {{ isHindi() ? 'सत्यापित प्रतिभागी' : 'verified entrants' }}</span>
            <span class="pill"><span aria-hidden="true">🏅</span> {{ q.prizeTitle }}</span>
          </div>

          <h3 class="quiz-question" id="quiz-question">
            {{ isHindi() && q.questionHi ? q.questionHi : q.question }}
          </h3>
          @if (isHindi() && q.questionHi && q.question && q.questionHi !== q.question) {
            <p class="muted alt-lang">{{ q.question }}</p>
          } @else if (!isHindi() && q.questionHi) {
            <p class="muted alt-lang" lang="hi">{{ q.questionHi }}</p>
          }

          @if (q.winner; as w) {
            <div class="winner-spotlight">
              <div class="ws-head"><span aria-hidden="true">🎉</span> {{ isHindi() ? 'लाइव स्ट्रीम विजेता' : 'LIVE WINNER REVEAL' }}</div>
              <div class="ws-row">
                @if (w.winnerThumbnailUrl) {
                  <img [src]="w.winnerThumbnailUrl" alt="" class="winner-avatar" width="56" height="56" />
                } @else {
                  <div class="winner-avatar avatar-fallback" aria-hidden="true">{{ w.winnerChannelTitle.charAt(0).toUpperCase() }}</div>
                }
                <div>
                  <strong>{{ w.winnerChannelTitle }}</strong>
                  @if (w.winnerChannelHandle) { <div class="muted">{{ w.winnerChannelHandle }}</div> }
                  <div class="muted small">
                    {{ w.prizeTitle }} · {{ w.drawAlgorithm }} ·
                    <time [attr.datetime]="w.selectedAtUtc">{{ w.selectedAtUtc | date: 'medium' }}</time>
                  </div>
                </div>
              </div>
            </div>
          }

          <!-- Step 1: Zero-Log Verify -->
          <div class="verify-box">
            <span class="step-label">{{ locale.t('pratiyogita.winners.step1', 'Step 1 · Verify your channel') }}</span>
            @if (verifiedChannel(); as ch) {
              <div class="verified-channel">
                @if (ch.thumbnailUrl) {
                  <img [src]="ch.thumbnailUrl" alt="" class="mini-avatar" width="42" height="42" />
                }
                <div>
                  <strong><span aria-hidden="true">✅</span> {{ isHindi() ? 'सत्यापित चैनल:' : 'Verified Channel:' }} {{ ch.channelTitle }}</strong>
                  <div class="muted small">
                    {{ ch.channelHandle || ch.channelId }} · {{ isHindi() ? 'अस्थायी मेमोरी प्रमाण सक्रिय' : 'Temporary in-session proof active' }}
                  </div>
                </div>
                <button type="button" class="btn btn-outline push-end" (click)="clearVerified()">
                  {{ isHindi() ? 'चैनल बदलें' : 'Switch Channel' }}
                </button>
              </div>
            } @else {
              <div class="verify-cta">
                <span>{{ isHindi() ? 'उत्तर सबमिट करने के लिए अपना यूट्यूब चैनल सत्यापित करें (कोई टोकन सेव नहीं होता):' : 'Verify your public YouTube channel to enter the draw (zero tokens logged or stored):' }}</span>
                <button type="button" class="btn btn-primary" (click)="startYouTubeVerify()"
                        [disabled]="verifying() || !youTubeVerifyConfigured()"
                        [attr.aria-busy]="verifying()">
                  @if (verifying()) {
                    <span class="btn-spin" aria-hidden="true"></span>
                    {{ isHindi() ? 'सत्यापन जारी...' : 'Connecting…' }}
                  } @else {
                    <span aria-hidden="true">▶</span> {{ locale.t('pratiyogita.winners.signInYouTube', 'Verify with YouTube Channel (Zero-Log)') }}
                  }
                </button>
              </div>
              @if (!youTubeVerifyConfigured()) {
                <p class="muted small verify-note">
                  {{ isHindi() ? 'नोट: Google OAuth क्रेडेंशियल अभी कॉन्फ़िगर हो रहे हैं — आप अभी भी YouTube Live Chat में !ans A/B/C/D लिखकर भाग ले सकते हैं।' : 'Google OAuth web verification is not enabled on this server yet — viewers can reply in YouTube Live Chat with !ans A/B/C/D.' }}
                </p>
              }
            }
          </div>

          <!-- Step 2: Select Option & Submit -->
          <span class="step-label">{{ locale.t('pratiyogita.winners.step2', 'Step 2 · Choose your answer') }}</span>
          <div class="options-grid" role="radiogroup" aria-labelledby="quiz-question"
               [attr.aria-disabled]="q.status !== 'Open' ? true : null">
            @for (opt of q.options; track opt.key; let i = $index) {
              <button type="button"
                      class="option-btn"
                      role="radio"
                      [attr.aria-checked]="selectedOption() === opt.key"
                      [attr.tabindex]="isTabStop(q, opt.key, i) ? 0 : -1"
                      [class.selected]="selectedOption() === opt.key"
                      [class.correct]="q.revealedCorrectOptionKey === opt.key"
                      [disabled]="q.status !== 'Open'"
                      (click)="selectedOption.set(opt.key)"
                      (keydown)="onOptionKeydown($event, q, i)">
                <span class="opt-key" aria-hidden="true">{{ opt.key }}</span>
                <span class="opt-label">
                  <strong>{{ isHindi() && opt.textHi ? opt.textHi : opt.text }}</strong>
                  @if (isHindi() && opt.textHi && opt.text && opt.textHi !== opt.text) {
                    <small>{{ opt.text }}</small>
                  }
                </span>
                @if (q.revealedCorrectOptionKey === opt.key) {
                  <span class="correct-tag">
                    <span aria-hidden="true">✓</span>
                    {{ locale.t('pratiyogita.winners.correctAnswer', 'Correct answer') }}
                  </span>
                }
              </button>
            }
          </div>

          @if (q.status === 'Open') {
            <div class="submit-row">
              <span class="muted small submit-hint" aria-live="polite">{{ submitHint() }}</span>
              <button type="button" class="btn btn-primary"
                      (click)="submitAnswer()"
                      [attr.aria-busy]="submitting()"
                      [disabled]="submitting() || !verifiedChannel() || !selectedOption()">
                @if (submitting()) {
                  <span class="btn-spin" aria-hidden="true"></span>
                  {{ isHindi() ? 'सबमिट हो रहा है...' : 'Submitting…' }}
                } @else {
                  {{ locale.t('pratiyogita.winners.submitAnswer', 'Submit Answer') }}
                }
              </button>
            </div>
          }
        </div>
      } @else {
        <div class="empty-state">
          <span class="empty-icon" aria-hidden="true">📡</span><br />
          {{ isHindi() ? 'अभी कोई लाइव क्विज़ राउंड सक्रिय नहीं है। अगले लाइव स्ट्रीम के दौरान यहाँ जुड़ें!' : 'No live stream quiz round is open right now. Join during our next live broadcast!' }}
        </div>
      }
    </section>

    <app-ad-slot placement="infeed" />

    <!-- Past Winners Timeline -->
    <section class="timeline-section" aria-labelledby="history-title" [attr.aria-busy]="loadingHistory()">
      <div class="timeline-head">
        <h2 id="history-title"><span aria-hidden="true">📜</span> {{ locale.t('pratiyogita.winners.historyTitle', 'Past Winners Timeline') }}</h2>
        <form class="filters" role="search" (ngSubmit)="loadWinners()">
          <label class="sr-only" for="winner-channel">{{ locale.t('pratiyogita.winners.filterChannel', 'Filter by channel') }}</label>
          <select id="winner-channel" name="channel" [(ngModel)]="channelFilter" (ngModelChange)="loadWinners()">
            <option value="">{{ isHindi() ? 'सभी चैनल' : 'All Channels' }}</option>
            @for (ch of channelOptions(); track ch) {
              <option [value]="ch">{{ ch }}</option>
            }
          </select>
          <label class="sr-only" for="winner-search">{{ locale.t('pratiyogita.winners.searchLabel', 'Search winners') }}</label>
          <input id="winner-search" type="search" name="q" [(ngModel)]="searchQuery" maxlength="100"
                 [placeholder]="isHindi() ? 'विजेता या प्रश्न खोजें...' : 'Search winner, stream, or question…'" />
          <button type="submit" class="btn btn-outline">{{ isHindi() ? 'खोजें' : 'Search' }}</button>
          @if (hasFilters()) {
            <button type="button" class="btn btn-outline" (click)="clearFilters()">
              {{ locale.t('pratiyogita.common.clearFilters', 'Clear filters') }}
            </button>
          }
        </form>
      </div>

      <p class="sr-only" aria-live="polite">
        @if (!loadingHistory() && !historyError()) {
          {{ winners().length }} {{ locale.t('pratiyogita.winners.resultsCount', 'winners shown') }}
        }
      </p>

      @if (loadingHistory()) {
        <app-loading-state variant="rows" [count]="3" [label]="isHindi() ? 'विजेता इतिहास लोड हो रहा है...' : 'Loading past winners…'" />
      } @else if (historyError()) {
        <app-loading-state [error]="historyError()" (retry)="loadWinners()" />
      } @else if (winners().length) {
        <ul class="winners-grid" role="list">
          @for (w of winners(); track w.id) {
            <li class="card winner-card">
              <div class="wc-top">
                <div class="wc-identity">
                  @if (w.winnerThumbnailUrl) {
                    <img [src]="w.winnerThumbnailUrl" alt="" class="winner-avatar-sm" width="42" height="42" loading="lazy" />
                  } @else {
                    <div class="winner-avatar-sm avatar-fallback" aria-hidden="true">{{ w.winnerChannelTitle.charAt(0).toUpperCase() }}</div>
                  }
                  <div class="wc-name">
                    <strong>{{ w.winnerChannelTitle }}</strong>
                    <div class="muted small">{{ w.winnerChannelHandle || w.winnerChannelId }}</div>
                  </div>
                </div>
                <span class="pill">{{ w.streamChannelHandle }}</span>
              </div>

              <div class="wc-question">
                <strong>{{ isHindi() && w.questionHi ? w.questionHi : w.question }}</strong>
                <div class="muted small">
                  <span aria-hidden="true">✅</span>
                  <span class="sr-only">{{ locale.t('pratiyogita.winners.correctAnswer', 'Correct answer') }}:</span>
                  {{ w.correctOptionKey }}: {{ w.correctOptionText }}
                </div>
              </div>

              <div class="wc-meta muted">
                <span><span aria-hidden="true">📺</span> {{ w.streamTitle }}</span>
                <span><span aria-hidden="true">🏅</span> {{ w.prizeTitle }}</span>
                <span>
                  <span aria-hidden="true">📅</span>
                  <time [attr.datetime]="w.selectedAtUtc">{{ w.selectedAtUtc | date: 'medium' }}</time>
                  · {{ w.eligibleEntrants }}/{{ w.totalEntrants }}
                </span>
              </div>
            </li>
          }
        </ul>
      } @else {
        <div class="empty-state">
          @if (hasFilters()) {
            {{ locale.t('pratiyogita.winners.noMatches', 'No winners match these filters.') }}
            <div class="empty-action">
              <button type="button" class="btn btn-outline" (click)="clearFilters()">
                {{ locale.t('pratiyogita.common.clearFilters', 'Clear filters') }}
              </button>
            </div>
          } @else {
            {{ isHindi() ? 'अभी तक कोई विजेता दर्ज नहीं हुआ है — पहले लाइव क्विज़ में भाग लें!' : 'No past quiz winners recorded yet — join the first live broadcast!' }}
          }
        </div>
      }
    </section>
  `,
  styles: [`
    .privacy-banner {
      border-left: 4px solid var(--ok-500); background: color-mix(in srgb, var(--ok-100) 35%, var(--surface));
      margin-bottom: var(--space-4); padding: var(--space-4) var(--space-5);
    }
    .privacy-banner p { margin: 0.25rem 0 0; font-size: 0.92rem; }
    .active-quiz-card { margin-bottom: var(--space-6); display: grid; gap: var(--space-4); }
    .quiz-top-row { display: flex; justify-content: space-between; align-items: flex-start; gap: 1rem; flex-wrap: wrap; }
    .quiz-body { display: grid; gap: var(--space-4); }
    .quiz-badges { display: flex; gap: 0.5rem; flex-wrap: wrap; }
    .quiz-question { font-size: 1.25rem; margin: 0; }
    .alt-lang { margin: calc(-1 * var(--space-3)) 0 0; }
    .step-label { margin-bottom: calc(-1 * var(--space-2)); }
    .verify-box .step-label { margin-bottom: var(--space-2); }
    .winner-spotlight {
      padding: var(--space-4); border-radius: var(--radius);
      border: 2px solid var(--accent-500); background: color-mix(in srgb, var(--warn-100) 45%, var(--surface));
      display: grid; gap: 0.6rem;
    }
    .ws-head { font-weight: 800; font-size: 0.85rem; color: var(--warn-fg); }
    .ws-row, .verified-channel, .wc-identity { display: flex; align-items: center; gap: 0.75rem; flex-wrap: wrap; }
    .wc-identity { flex-wrap: nowrap; min-width: 0; }
    .wc-name { min-width: 0; }
    .push-end { margin-left: auto; }
    .winner-avatar { width: 56px; height: 56px; border-radius: 50%; object-fit: cover; border: 2px solid var(--accent-500); flex: none; }
    .winner-avatar-sm, .mini-avatar { width: 42px; height: 42px; border-radius: 50%; object-fit: cover; border: 1px solid var(--border); flex: none; }
    .verify-box { padding: var(--space-4); border-radius: var(--radius); border: 1px dashed var(--border); background: var(--bg); }
    .verify-cta { display: flex; justify-content: space-between; align-items: center; gap: 0.75rem; flex-wrap: wrap; }
    .verify-note { margin: var(--space-2) 0 0; }
    .options-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 0.65rem; }
    .option-btn {
      display: flex; align-items: center; gap: 0.65rem; text-align: left; padding: 0.75rem;
      border-radius: var(--radius); border: 1px solid var(--border); background: var(--surface);
      color: var(--fg); font: inherit; cursor: pointer; min-height: 3.25rem;
    }
    .option-btn:hover:not(:disabled) { border-color: var(--brand-500); }
    .option-btn:disabled { cursor: default; opacity: 0.85; }
    .option-btn.selected { border-color: var(--brand-600); border-width: 2px; padding: calc(0.75rem - 1px); background: color-mix(in srgb, var(--brand-100) 45%, var(--surface)); }
    .option-btn.correct { border-color: var(--ok-500); border-width: 2px; padding: calc(0.75rem - 1px); background: color-mix(in srgb, var(--ok-100) 45%, var(--surface)); opacity: 1; }
    .opt-key {
      width: 1.9rem; height: 1.9rem; border-radius: 8px; display: grid; place-items: center;
      font-weight: 800; background: var(--brand-600); color: var(--surface); flex-shrink: 0;
    }
    /* ok-fg on ok-100 meets AA in both themes; white on ok-500 was ~3.3:1. */
    .option-btn.correct .opt-key { background: var(--ok-fg); color: var(--ok-100); }
    .opt-label { display: grid; gap: 0.1rem; flex: 1; min-width: 0; }
    .opt-label small { color: var(--fg-muted); }
    .correct-tag {
      flex: none; font-size: 0.72rem; font-weight: 700; padding: 0.15rem 0.5rem; border-radius: 999px;
      background: var(--ok-100); color: var(--ok-fg);
    }
    .submit-row { display: flex; justify-content: flex-end; align-items: center; gap: var(--space-3); flex-wrap: wrap; }
    .submit-hint:empty { display: none; }
    .timeline-section { margin-top: var(--space-6); display: grid; gap: var(--space-4); }
    .timeline-head { display: flex; justify-content: space-between; align-items: center; gap: 1rem; flex-wrap: wrap; }
    .filters { display: flex; gap: 0.5rem; flex-wrap: wrap; align-items: center; }
    .winners-grid {
      display: grid; grid-template-columns: repeat(auto-fill, minmax(290px, 1fr)); gap: var(--space-4);
      list-style: none; margin: 0; padding: 0;
    }
    .winner-card { display: grid; gap: 0.75rem; align-content: start; padding: var(--space-5); }
    .wc-top { display: flex; justify-content: space-between; align-items: flex-start; gap: 0.5rem; }
    .wc-meta { display: grid; gap: 0.2rem; font-size: 0.82rem; padding-top: var(--space-3); border-top: 1px solid var(--border); }
    @media (max-width: 560px) {
      .verify-cta .btn, .submit-row .btn { width: 100%; }
      .submit-row { justify-content: stretch; }
      .filters { width: 100%; }
      .filters select, .filters input { flex: 1 1 100%; }
      .filters .btn { flex: 1 1 auto; }
      .winners-grid { grid-template-columns: 1fr; }
      .wc-top { flex-direction: column; }
    }
  `],
})
export class HallOfWinnersComponent implements OnInit {
  private readonly winnersService = inject(WinnersService);
  private readonly ecosystem = inject(EcosystemConfigService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  protected readonly locale = inject(LocaleService);

  readonly activeQuiz = signal<ActiveQuiz | null>(null);
  readonly youTubeVerifyConfigured = signal(false);
  readonly winners = signal<QuizWinnerRecord[]>([]);
  readonly verifiedChannel = signal<VerifiedYouTubeChannel | null>(null);
  readonly verificationToken = signal<string | null>(null);
  readonly selectedOption = signal<string>('');

  readonly loadingActive = signal(true);
  readonly loadingHistory = signal(true);
  readonly verifying = signal(false);
  readonly submitting = signal(false);
  readonly error = signal<string | null>(null);
  readonly notice = signal<string | null>(null);
  readonly activeError = signal<string | null>(null);
  readonly historyError = signal<string | null>(null);
  /** Filters that produced the current list, so "Clear filters" reflects what was actually applied. */
  private readonly appliedFilters = signal({ channel: '', q: '' });

  channelFilter = '';
  searchQuery = '';

  readonly channelOptions = computed(() => {
    const central = this.ecosystem.channels().map((c) => c.handle).filter((h) => !!h);
    const defaults = ['@keshavsinghworld', '@omkarshivbhakti', '@KESHAV-ANIM-FF', '@pratiyogitaindia'];
    return Array.from(new Set([...central, ...defaults]));
  });

  readonly hasFilters = computed(() => {
    const f = this.appliedFilters();
    return !!(f.channel || f.q);
  });

  /** Explains why "Submit Answer" is disabled, announced politely as the state changes. */
  readonly submitHint = computed(() => {
    if (this.submitting()) return '';
    if (!this.verifiedChannel()) {
      return this.locale.t('pratiyogita.winners.hintVerify', 'Verify your YouTube channel first.');
    }
    if (!this.selectedOption()) {
      return this.locale.t('pratiyogita.winners.hintChoose', 'Choose an answer to continue.');
    }
    return '';
  });

  isHindi(): boolean {
    return this.locale.language() === 'hi';
  }

  async ngOnInit(): Promise<void> {
    this.restoreProof();
    const qp = this.route.snapshot.queryParamMap;
    const code = qp.get('code');
    const state = qp.get('state');

    if (code && state) {
      // Strip transient OAuth query params from browser URL immediately.
      void this.router.navigate([], { replaceUrl: true, queryParams: {} });
      await this.finishYouTubeVerify(code, state);
    }

    await Promise.all([this.loadActiveQuiz(), this.loadWinners()]);
  }

  async loadActiveQuiz(): Promise<void> {
    this.loadingActive.set(true);
    this.activeError.set(null);
    try {
      const res = await firstValueFrom(this.winnersService.getActiveQuiz());
      this.youTubeVerifyConfigured.set(res.youTubeVerifyConfigured);
      this.activeQuiz.set(res.activeQuiz);
    } catch {
      this.activeQuiz.set(null);
      this.activeError.set(
        this.locale.t('pratiyogita.winners.activeLoadError', 'Could not check the live quiz right now. Please try again.')
      );
    } finally {
      this.loadingActive.set(false);
    }
  }

  async loadWinners(): Promise<void> {
    const filters = { channel: this.channelFilter.trim(), q: this.searchQuery.trim() };
    this.loadingHistory.set(true);
    this.historyError.set(null);
    try {
      const list = await firstValueFrom(this.winnersService.listWinners(filters.channel, filters.q));
      this.winners.set(list);
      this.appliedFilters.set(filters);
    } catch {
      this.winners.set([]);
      this.historyError.set(
        this.locale.t('pratiyogita.winners.historyLoadError', 'Could not load past winners right now. Please try again.')
      );
    } finally {
      this.loadingHistory.set(false);
    }
  }

  clearFilters(): void {
    this.channelFilter = '';
    this.searchQuery = '';
    void this.loadWinners();
  }

  /** Roving tab stop: the selected option, otherwise the first one. */
  isTabStop(q: ActiveQuiz, key: string, index: number): boolean {
    const selected = this.selectedOption();
    const hasSelected = !!selected && q.options.some((o) => o.key === selected);
    return hasSelected ? selected === key : index === 0;
  }

  /** WAI-ARIA radio group keyboard support: arrows move and select, Home/End jump. */
  onOptionKeydown(event: KeyboardEvent, q: ActiveQuiz, index: number): void {
    if (q.status !== 'Open' || !q.options.length) return;
    const last = q.options.length - 1;
    let next: number;
    switch (event.key) {
      case 'ArrowRight':
      case 'ArrowDown':
        next = index === last ? 0 : index + 1;
        break;
      case 'ArrowLeft':
      case 'ArrowUp':
        next = index === 0 ? last : index - 1;
        break;
      case 'Home':
        next = 0;
        break;
      case 'End':
        next = last;
        break;
      default:
        return;
    }
    event.preventDefault();
    this.selectedOption.set(q.options[next].key);
    const group = (event.currentTarget as HTMLElement | null)?.parentElement;
    const target = group?.querySelectorAll<HTMLButtonElement>('[role="radio"]')[next];
    target?.focus();
  }

  async startYouTubeVerify(): Promise<void> {
    this.verifying.set(true);
    this.error.set(null);
    try {
      const redirectUri = this.currentRedirectUri();
      const res = await firstValueFrom(this.winnersService.getYouTubeAuthUrl(redirectUri));
      window.location.href = res.authorizationUrl;
    } catch (err: unknown) {
      this.verifying.set(false);
      this.error.set(this.readError(err, 'Could not start zero-log YouTube verification.'));
    }
  }

  private async finishYouTubeVerify(code: string, state: string): Promise<void> {
    this.verifying.set(true);
    this.error.set(null);
    try {
      const res = await firstValueFrom(
        this.winnersService.completeYouTubeVerify(code, state, this.currentRedirectUri())
      );
      this.verifiedChannel.set(res.channel);
      this.verificationToken.set(res.verificationToken);
      this.saveProof({
        channel: res.channel,
        verificationToken: res.verificationToken,
        expiresAtUtc: res.expiresAtUtc,
      });
      this.notice.set(
        this.isHindi()
          ? `चैनल सत्यापित: ${res.channel.channelTitle} (कोई टोकन सेव नहीं किया गया)`
          : `Verified channel: ${res.channel.channelTitle} (zero tokens logged or stored)`
      );
    } catch (err: unknown) {
      this.error.set(this.readError(err, 'YouTube channel verification failed. Please try again.'));
    } finally {
      this.verifying.set(false);
    }
  }

  async submitAnswer(): Promise<void> {
    const q = this.activeQuiz();
    const token = this.verificationToken();
    const opt = this.selectedOption();
    if (!q || !token || !opt) return;

    this.submitting.set(true);
    this.error.set(null);
    this.notice.set(null);
    try {
      const res = await firstValueFrom(this.winnersService.submitAnswer(q.id, token, opt));
      this.notice.set(
        this.isHindi()
          ? `आपका उत्तर (${res.answerOption}) ${res.channelTitle} के लिए दर्ज हो गया!`
          : `Answer (${res.answerOption}) recorded for ${res.channelTitle}! Good luck in the random draw!`
      );
      await this.loadActiveQuiz();
    } catch (err: unknown) {
      this.error.set(this.readError(err, 'Could not submit answer.'));
    } finally {
      this.submitting.set(false);
    }
  }

  clearVerified(): void {
    this.verifiedChannel.set(null);
    this.verificationToken.set(null);
    try {
      sessionStorage.removeItem(VERIFY_SESSION_KEY);
    } catch {
      // ignore storage failure
    }
  }

  private currentRedirectUri(): string {
    return `${window.location.origin}/winners`;
  }

  private saveProof(proof: StoredProof): void {
    try {
      sessionStorage.setItem(VERIFY_SESSION_KEY, JSON.stringify(proof));
    } catch {
      // session-only convenience
    }
  }

  private restoreProof(): void {
    try {
      const raw = sessionStorage.getItem(VERIFY_SESSION_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as StoredProof;
      if (new Date(parsed.expiresAtUtc).getTime() <= Date.now()) {
        sessionStorage.removeItem(VERIFY_SESSION_KEY);
        return;
      }
      this.verifiedChannel.set(parsed.channel);
      this.verificationToken.set(parsed.verificationToken);
    } catch {
      // ignore corrupt session cache
    }
  }

  private readError(err: unknown, fallback: string): string {
    if (err && typeof err === 'object' && 'error' in err) {
      const e = (err as { error?: { message?: string } }).error;
      if (e?.message) return e.message;
    }
    return fallback;
  }
}
