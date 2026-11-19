import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';

@Component({
  selector: 'app-privacy',
  imports: [RouterLink, TranslatePipe],
  template: `
    <section class="page-container privacy-page">
      <h1>{{ 'PAGES.PRIVACY.TITLE' | translate }}</h1>
      <p class="lead">{{ 'PAGES.PRIVACY.LEAD' | translate }}</p>
      <p><a routerLink="/">{{ 'NAV.HOME' | translate }}</a></p>
    </section>
  `,
  styles: [`
    .privacy-page { max-width: 760px; margin: 0 auto; padding: 2rem 1rem; }
    h1 { font-size: 1.75rem; font-weight: 700; margin-bottom: 1rem; }
    .lead { color: var(--text-muted); line-height: 1.6; margin-bottom: 1.5rem; }
  `],
})
export class PrivacyComponent {}
