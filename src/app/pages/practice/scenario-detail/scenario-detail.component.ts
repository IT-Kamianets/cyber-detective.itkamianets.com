import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { ScenariosService } from '../../../core/services/scenarios.service';
import { LanguageService } from '../../../core/services/language.service';
import { Scenario } from '../../../core/models/models';

@Component({
  selector: 'app-scenario-detail',
  imports: [RouterLink, TranslatePipe],
  template: `
    <section class="page-container">
      <div class="top-nav">
        <a routerLink="/practice" class="btn btn-secondary back-btn">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <line x1="19" y1="12" x2="5" y2="12"/>
            <polyline points="12 19 5 12 12 5"/>
          </svg>
          {{ 'PAGES.PRACTICE.BACK_TO_LIST' | translate }}
        </a>
      </div>

      @if (loading()) {
        <div class="state-box loading">
          <p>{{ 'PAGES.PRACTICE.LOADING' | translate }}</p>
        </div>
      } @else if (error() || !scenario()) {
        <div class="state-box error">
          <p>{{ 'PAGES.PRACTICE.NOT_FOUND' | translate }}</p>
          <a routerLink="/practice" class="btn btn-primary">
            {{ 'PAGES.PRACTICE.BACK_TO_LIST' | translate }}
          </a>
        </div>
      } @else {
        <article class="detail-card">
          <header class="detail-header">
            <div class="meta-row">
              <span class="badge tier-badge">
                {{ 'PAGES.PRACTICE.TIER' | translate }} {{ scenario()!.tier }}
              </span>
              <span class="badge category-badge">
                {{ getCategoryKey(scenario()!.category) | translate }}
              </span>
              <span class="badge type-badge">
                {{ getTypeKey(scenario()!.type) | translate }}
              </span>
              <span class="badge points-badge">
                +{{ scenario()!.points + scenario()!.firstTryBonus }} {{ 'PAGES.PRACTICE.POINTS' | translate }}
              </span>
            </div>

            <h1 class="scenario-title">
              {{ langService.localize(scenario()!.title) }}
            </h1>
          </header>

          @if (scenario()!.image) {
            <div class="scenario-image-wrapper">
              <img
                [src]="scenario()!.image!.storagePath"
                [alt]="langService.localize(scenario()!.image!.alt)"
                class="scenario-image"
              />
            </div>
          }

          <div class="scenario-description">
            <p>{{ langService.localize(scenario()!.description) }}</p>
          </div>

          @if (scenario()!.theory) {
            <section class="theory-box" aria-label="Теорія до сценарію">
              <div class="theory-title-bar">
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/>
                  <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>
                </svg>
                <h2 class="theory-heading">{{ 'PAGES.PRACTICE.THEORY_TITLE' | translate }}</h2>
              </div>
              <p class="theory-text">{{ langService.localize(scenario()!.theory) }}</p>
            </section>
          }

          <section class="answer-section">
            <button type="button" class="btn btn-primary answer-btn" (click)="onAnswer()">
              {{ 'PAGES.PRACTICE.ANSWER_BUTTON' | translate }}
            </button>
          </section>
        </article>
      }
    </section>
  `,
  styles: [`
    .page-container {
      max-width: 860px;
      margin: 0 auto;
      padding: 2rem 1rem 4rem;
    }
    .top-nav {
      margin-bottom: 1.5rem;
    }
    .back-btn {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      font-size: 0.9rem;
      padding: 0.5rem 1rem;
      border-radius: 8px;
    }
    .detail-card {
      background: var(--bg-surface);
      border: 1px solid var(--border-color);
      border-radius: 14px;
      padding: 2rem;
      box-shadow: var(--shadow);
    }
    .meta-row {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      margin-bottom: 1rem;
    }
    .badge {
      display: inline-flex;
      align-items: center;
      padding: 0.25rem 0.65rem;
      border-radius: 9999px;
      font-size: 0.8rem;
      font-weight: 600;
    }
    .tier-badge {
      background: var(--badge-bg);
      color: var(--primary);
    }
    .category-badge {
      background: var(--bg-surface-elevated);
      color: var(--text-muted);
      border: 1px solid var(--border-color);
    }
    .type-badge {
      background: rgba(16, 185, 129, 0.12);
      color: #059669;
    }
    .points-badge {
      background: rgba(245, 158, 11, 0.12);
      color: #d97706;
      font-weight: 700;
    }
    .scenario-title {
      font-size: 1.85rem;
      font-weight: 800;
      color: var(--text-main);
      margin-bottom: 1.5rem;
      line-height: 1.25;
      letter-spacing: -0.02em;
    }
    .scenario-image-wrapper {
      margin-bottom: 1.5rem;
      border-radius: 10px;
      overflow: hidden;
      border: 1px solid var(--border-color);
      max-height: 380px;
    }
    .scenario-image {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
    .scenario-description {
      font-size: 1.05rem;
      line-height: 1.65;
      color: var(--text-main);
      margin-bottom: 2rem;
    }
    .theory-box {
      background: var(--bg-surface-elevated);
      border: 1px solid var(--border-color);
      border-left: 4px solid var(--primary);
      border-radius: 8px;
      padding: 1.25rem 1.5rem;
      margin-bottom: 2rem;
    }
    .theory-title-bar {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      color: var(--primary);
      margin-bottom: 0.6rem;
    }
    .theory-heading {
      font-size: 1.1rem;
      font-weight: 700;
      margin: 0;
    }
    .theory-text {
      font-size: 0.95rem;
      line-height: 1.6;
      color: var(--text-muted);
      margin: 0;
    }
    .answer-section {
      display: flex;
      justify-content: flex-end;
      padding-top: 1.5rem;
      border-top: 1px solid var(--border-color);
    }
    .answer-btn {
      padding: 0.75rem 2rem;
      font-size: 1rem;
    }
    .state-box {
      background: var(--bg-surface);
      border: 1px solid var(--border-color);
      border-radius: 12px;
      padding: 3rem 1.5rem;
      text-align: center;
      color: var(--text-muted);
    }
    .btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      border-radius: 8px;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.15s ease;
      text-decoration: none;
    }
    .btn-primary {
      background: var(--primary);
      color: var(--primary-contrast);
      border: none;
    }
    .btn-primary:hover {
      background: var(--primary-hover);
    }
    .btn-secondary {
      background: var(--bg-surface);
      color: var(--text-main);
      border: 1px solid var(--border-color);
    }
    .btn-secondary:hover {
      background: var(--bg-hover);
    }
  `],
})
export class ScenarioDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly scenariosService = inject(ScenariosService);
  readonly langService = inject(LanguageService);

  readonly scenario = signal<Scenario | null>(null);
  readonly loading = signal<boolean>(true);
  readonly error = signal<boolean>(false);

  async ngOnInit(): Promise<void> {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      this.error.set(true);
      this.loading.set(false);
      return;
    }

    try {
      const data = await this.scenariosService.getScenario(id);
      if (!data) {
        this.error.set(true);
      } else {
        this.scenario.set(data);
      }
    } catch (err) {
      console.error('Failed to load scenario:', err);
      this.error.set(true);
    } finally {
      this.loading.set(false);
    }
  }

  onAnswer(): void {
    alert('Ще не реалізовано: submitAnswer');
  }

  getCategoryKey(category: string): string {
    const map: Record<string, string> = {
      phishing: 'PAGES.PRACTICE.CATEGORIES.PHISHING',
      passwords: 'PAGES.PRACTICE.CATEGORIES.PASSWORDS',
      network: 'PAGES.PRACTICE.CATEGORIES.NETWORK',
      'social-engineering': 'PAGES.PRACTICE.CATEGORIES.SOCIAL_ENGINEERING',
      'data-privacy': 'PAGES.PRACTICE.CATEGORIES.DATA_PRIVACY',
      malware: 'PAGES.PRACTICE.CATEGORIES.MALWARE',
    };
    return map[category] ?? category;
  }

  getTypeKey(type: string): string {
    const map: Record<string, string> = {
      binary: 'PAGES.PRACTICE.TYPES.BINARY',
      quiz: 'PAGES.PRACTICE.TYPES.QUIZ',
      action: 'PAGES.PRACTICE.TYPES.ACTION',
    };
    return map[type] ?? type;
  }
}
