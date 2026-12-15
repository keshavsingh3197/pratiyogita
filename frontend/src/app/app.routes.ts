import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { adminGuard } from './core/guards/admin.guard';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./features/home/home.component').then((m) => m.HomeComponent),
  },
  {
    path: 'competitions',
    data: { titleKey: 'pratiyogita.nav.competitions' },
    loadComponent: () =>
      import('./features/competitions/competitions.component').then((m) => m.CompetitionsComponent),
  },
  {
    path: 'leaderboard',
    data: { titleKey: 'pratiyogita.nav.leaderboard' },
    loadComponent: () =>
      import('./features/leaderboard/leaderboard.component').then((m) => m.LeaderboardComponent),
  },
  {
    path: 'winners',
    data: { titleKey: 'pratiyogita.nav.winners' },
    loadComponent: () =>
      import('./features/winners/hall-of-winners.component').then((m) => m.HallOfWinnersComponent),
  },
  {
    path: 'news',
    data: { titleKey: 'pratiyogita.nav.news' },
    loadComponent: () => import('./features/news/news.component').then((m) => m.NewsComponent),
  },
  {
    path: 'contribute',
    data: { titleKey: 'pratiyogita.nav.contribute' },
    loadComponent: () =>
      import('./features/contribute/contribute.component').then((m) => m.ContributeComponent),
  },
  {
    path: 'register-school',
    data: { titleKey: 'pratiyogita.registerSchool.title' },
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/schools/register-school.component').then((m) => m.RegisterSchoolComponent),
  },
  {
    path: 'settings',
    data: { titleKey: 'pratiyogita.settings.title' },
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/settings/settings.component').then((m) => m.SettingsComponent),
  },
  {
    path: 'admin/data',
    data: { titleKey: 'pratiyogita.nav.manageData' },
    canActivate: [adminGuard],
    loadComponent: () =>
      import('./features/admin/master-data.component').then((m) => m.MasterDataComponent),
  },
  { path: '**', redirectTo: '' },
];
