import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { ScenariosService } from '../../core/services/scenarios.service';
import { LanguageService } from '../../core/services/language.service';
import { Scenario } from '../../core/models/models';

@Component({
  selector: 'app-practice',
  imports: [RouterLink, TranslatePipe],
  template: `
    <section class="page-container">
      <header class="page-header">
        <h1 class="page-title">{{ 'PAGES.PRACTICE.TITLE' | translate }}</h1>
        <p class="page-description">{{ 'PAGES.PRACTICE.DESCRIPTION' | translate }}</p>
      </header>

      <!-- Filter chips: Tier & Category -->
      @if (!loading() && !error() && scenarios().length > 0) {
        <section class="filters-container" aria-label="Фільтри сценаріїв">
          <div class="filter-group">
            <span class="filter-label">{{ 'PAGES.PRACTICE.FILTER_TIER' | translate }}:</span>
            <div class="chips-row">
              <button
                type="button"
                class="chip-btn"
                [class.active]="selectedTier() === null"
                (click)="selectedTier.set(null)"
              >
                {{ 'PAGES.PRACTICE.FILTER_ALL' | translate }}
              </button>
              <button
                type="button"
                class="chip-btn"
                [class.active]="selectedTier() === 1"
                (click)="selectedTier.set(1)"
              >
                {{ 'PAGES.PRACTICE.TIER' | translate }} 1
              </button>
              <button
                type="button"
                class="chip-btn"
                [class.active]="selectedTier() === 2"
                (click)="selectedTier.set(2)"
              >
                {{ 'PAGES.PRACTICE.TIER' | translate }} 2
              </button>
              <button
                type="button"
                class="chip-btn"
                [class.active]="selectedTier() === 3"
                (click)="selectedTier.set(3)"
              >
                {{ 'PAGES.PRACTICE.TIER' | translate }} 3
              </button>
            </div>
          </div>

          @if (categories().length > 0) {
            <div class="filter-group">
              <span class="filter-label">{{ 'PAGES.PRACTICE.CATEGORIES.ALL' | translate }}:</span>
              <div class="chips-row">
                <button
                  type="button"
                  class="chip-btn"
                  [class.active]="selectedCategory() === null"
                  (click)="selectedCategory.set(null)"
                >
                  {{ 'PAGES.PRACTICE.FILTER_ALL' | translate }}
                </button>
                @for (cat of categories(); track cat) {
                  <button
                    type="button"
                    class="chip-btn"
                    [class.active]="selectedCategory() === cat"
                    (click)="selectedCategory.set(cat)"
                  >
                    {{ getCategoryKey(cat) | translate }}
                  </button>
                }
              </div>
            </div>
          }
        </section>
      }

      <!-- States: Loading, Error, Empty, List -->
      @if (loading()) {
        <div class="state-card loading">
          <p>{{ 'PAGES.PRACTICE.LOADING' | translate }}</p>
        </div>
      } @else if (error()) {
        <div class="state-card error">
          <p>{{ 'PAGES.PRACTICE.ERROR' | translate }}</p>
        </div>
      } @else if (filteredScenarios().length === 0) {
        <div class="state-card empty">
          <p>{{ 'PAGES.PRACTICE.EMPTY' | translate }}</p>
        </div>
      } @else {
        <div class="scenarios-grid">
          @for (scenario of filteredScenarios(); track scenario.id) {
            <article
              class="scenario-card"
              [class.is-locked]="isLocked(scenario)"
              [attr.data-tier]="scenario.tier"
            >
              <div class="card-header">
                <div class="badges-row">
                  <span class="badge tier-badge">
                    {{ 'PAGES.PRACTICE.TIER' | translate }} {{ scenario.tier }}
                  </span>
                  <span class="badge category-badge">
                    {{ getCategoryKey(scenario.category) | translate }}
                  </span>
                </div>
                <div class="points-tag">
                  +{{ scenario.points + scenario.firstTryBonus }} {{ 'PAGES.PRACTICE.POINTS' | translate }}
                </div>
              </div>

              <h2 class="card-title">
                {{ langService.localize(scenario.title) }}
              </h2>

              <p class="card-description">
                {{ langService.localize(scenario.description) }}
              </p>

              <div class="card-footer">
                @if (isLocked(scenario)) {
                  <div class="locked-container">
                    <span class="lock-icon" aria-hidden="true">
                      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
                        <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
                      </svg>
                    </span>
                    <span class="lock-text">
                      {{ 'PAGES.PRACTICE.LOCKED_HINT' | translate }}
                    </span>
                  </div>
                } @else {
                  <a
                    [routerLink]="['/practice', scenario.id]"
                    class="btn btn-primary open-btn"
                  >
                    {{ 'PAGES.PRACTICE.OPEN' | translate }}
                  </a>
                }
              </div>
            </article>
          }
        </div>
      }
    </section>
  `,
  styles: [`
    .page-container {
      max-width: 1040px;
      margin: 0 auto;
      padding: 2rem 1rem 4rem;
    }
    .page-header {
      margin-bottom: 2rem;
    }
    .page-title {
      font-size: 2rem;
      font-weight: 800;
      color: var(--text-main);
      margin-bottom: 0.5rem;
      letter-spacing: -0.02em;
    }
    .page-description {
      font-size: 1.05rem;
      color: var(--text-muted);
      line-height: 1.5;
    }

    /* Filters */
    .filters-container {
      display: flex;
      flex-direction: column;
      gap: 1rem;
      background: var(--bg-surface);
      border: 1px solid var(--border-color);
      border-radius: 12px;
      padding: 1.25rem 1.5rem;
      margin-bottom: 2rem;
      box-shadow: var(--shadow);
    }
    .filter-group {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }
    @media (min-width: 640px) {
      .filter-group {
        flex-direction: row;
        align-items: center;
      }
    }
    .filter-label {
      font-size: 0.85rem;
      font-weight: 700;
      color: var(--text-muted);
      min-width: 90px;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
    .chips-row {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
    }
    .chip-btn {
      padding: 0.35rem 0.85rem;
      border-radius: 9999px;
      border: 1px solid var(--border-color);
      background: var(--bg-surface-elevated);
      color: var(--text-main);
      font-size: 0.85rem;
      font-weight: 500;
      cursor: pointer;
      transition: all 0.15s ease;
    }
    .chip-btn:hover {
      background: var(--bg-hover);
      border-color: var(--primary);
    }
    .chip-btn.active {
      background: var(--primary);
      color: var(--primary-contrast);
      border-color: var(--primary);
      font-weight: 600;
    }

    /* States */
    .state-card {
      background: var(--bg-surface);
      border: 1px solid var(--border-color);
      border-radius: 12px;
      padding: 3rem 1.5rem;
      text-align: center;
      color: var(--text-muted);
      font-size: 1.05rem;
      box-shadow: var(--shadow);
    }
    .state-card.error {
      color: #dc2626;
      border-color: #fca5a5;
      background: #fef2f2;
    }

    /* Scenarios Grid */
    .scenarios-grid {
      display: grid;
      grid-template-columns: 1fr;
      gap: 1.25rem;
    }
    @media (min-width: 640px) {
      .scenarios-grid {
        grid-template-columns: repeat(2, 1fr);
      }
    }
    @media (min-width: 1024px) {
      .scenarios-grid {
        grid-template-columns: repeat(3, 1fr);
      }
    }

    /* Scenario Card */
    .scenario-card {
      display: flex;
      flex-direction: column;
      background: var(--bg-surface);
      border: 1px solid var(--border-color);
      border-radius: 12px;
      padding: 1.5rem;
      box-shadow: var(--shadow);
      transition: transform 0.15s ease, box-shadow 0.15s ease;
    }
    .scenario-card:not(.is-locked):hover {
      transform: translateY(-2px);
      box-shadow: 0 6px 18px rgba(0, 0, 0, 0.08);
    }
    .scenario-card.is-locked {
      opacity: 0.82;
      background: var(--bg-surface-elevated);
      border-style: dashed;
    }

    .card-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 0.5rem;
      margin-bottom: 0.85rem;
    }
    .badges-row {
      display: flex;
      flex-wrap: wrap;
      gap: 0.4rem;
    }
    .badge {
      display: inline-flex;
      align-items: center;
      padding: 0.2rem 0.55rem;
      border-radius: 6px;
      font-size: 0.75rem;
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
    .points-tag {
      font-size: 0.8rem;
      font-weight: 700;
      color: #d97706;
      background: rgba(245, 158, 11, 0.12);
      padding: 0.2rem 0.55rem;
      border-radius: 6px;
      white-space: nowrap;
    }

    .card-title {
      font-size: 1.15rem;
      font-weight: 700;
      color: var(--text-main);
      margin-bottom: 0.5rem;
      line-height: 1.35;
    }
    .card-description {
      font-size: 0.9rem;
      color: var(--text-muted);
      line-height: 1.55;
      margin-bottom: 1.5rem;
      flex-grow: 1;
      display: -webkit-box;
      -webkit-line-clamp: 3;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }

    .card-footer {
      margin-top: auto;
      display: flex;
      justify-content: flex-end;
    }
    .open-btn {
      width: 100%;
      text-align: center;
    }
    .locked-container {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      width: 100%;
      padding: 0.6rem 0.85rem;
      border-radius: 8px;
      background: rgba(100, 116, 139, 0.08);
      color: var(--text-muted);
      font-size: 0.825rem;
      font-weight: 500;
      border: 1px solid var(--border-color);
    }
    .lock-icon {
      display: inline-flex;
      color: var(--text-muted);
      flex-shrink: 0;
    }

    .btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 0.6rem 1.25rem;
      border-radius: 8px;
      font-size: 0.9rem;
      font-weight: 600;
      cursor: pointer;
      text-decoration: none;
      transition: all 0.15s ease;
      border: none;
    }
    .btn-primary {
      background: var(--primary);
      color: var(--primary-contrast);
    }
    .btn-primary:hover {
      background: var(--primary-hover);
    }
  `],
})
export class PracticeComponent implements OnInit {
  private readonly scenariosService = inject(ScenariosService);
  readonly langService = inject(LanguageService);

  readonly scenarios = signal<Scenario[]>([]);
  readonly loading = signal<boolean>(true);
  readonly error = signal<boolean>(false);

  readonly selectedTier = signal<number | null>(null);
  readonly selectedCategory = signal<string | null>(null);

  readonly categories = computed(() => {
    const list = this.scenarios().map((s) => s.category);
    return Array.from(new Set(list));
  });

  readonly filteredScenarios = computed(() => {
    const tier = this.selectedTier();
    const cat = this.selectedCategory();
    return this.scenarios().filter((s) => {
      if (tier !== null && s.tier !== tier) return false;
      if (cat !== null && s.category !== cat) return false;
      return true;
    });
  });

  async ngOnInit(): Promise<void> {
    this.loading.set(true);
    this.error.set(false);
    try {
      const data = await this.scenariosService.getScenarios();
      this.scenarios.set(data);
    } catch (err) {
      console.error('Failed to load scenarios:', err);
      this.error.set(true);
    } finally {
      this.loading.set(false);
    }
  }

  isLocked(scenario: Scenario): boolean {
    // Stage 2.5: tier 2 and 3 are locked until progress status is implemented in stage 4
    return scenario.tier > 1;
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
}
