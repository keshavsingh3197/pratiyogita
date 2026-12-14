import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from './core/services/auth.service';
import { ThemeService } from './core/services/theme.service';
import { EcosystemConfigService } from './core/services/ecosystem-config.service';
import { LocaleService } from './core/services/locale.service';
import { AdSlotComponent } from './features/shared/ad-slot/ad-slot.component';
import { GlobalLoaderComponent } from './features/shared/loading/global-loader.component';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, AdSlotComponent, GlobalLoaderComponent],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  protected readonly auth = inject(AuthService);
  protected readonly ecosystem = inject(EcosystemConfigService);
  protected readonly locale = inject(LocaleService);
  // Instantiated here (not just used) so its constructor effect applies the stored theme on boot.
  private readonly theme = inject(ThemeService);
  protected readonly year = new Date().getFullYear();

  constructor() {
    this.ecosystem.load();
    // Silent SSO check on load so a nav bar signed-in state shows without forcing a login.
    this.auth.refresh().subscribe({ error: () => this.auth.forceClear() });
  }

  /** Moves focus to <main> so keyboard/screen-reader users bypass the header on every page. */
  skipToMain(event: Event): void {
    event.preventDefault();
    const main = document.getElementById('main-content');
    main?.focus();
    main?.scrollIntoView();
  }

  login(): void {
    this.auth.loginRedirect(location.origin);
  }

  logout(): void {
    this.auth.logout().subscribe({ next: () => this.auth.loginRedirect(location.origin) });
  }
}
