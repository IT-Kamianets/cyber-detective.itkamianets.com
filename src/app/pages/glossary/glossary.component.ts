import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { TranslatePipe } from '@ngx-translate/core';
import { LanguageService } from '../../core/services/language.service';

export interface GlossaryTerm {
  id: string;
  term: { uk: string; en?: string };
  definition: { uk: string; en?: string };
}

export interface GlossaryGroup {
  letter: string;
  id: string;
  items: GlossaryTerm[];
}

@Component({
  selector: 'app-glossary',
  imports: [TranslatePipe],
  template: `
    <section class="page-container">
      <div class="page-card">
        <h1 class="page-title">{{ 'PAGES.GLOSSARY.TITLE' | translate }}</h1>
        <p class="page-description">{{ 'PAGES.GLOSSARY.DESCRIPTION' | translate }}</p>

        <div class="glossary-container">
          @if (loading()) {
            <div class="empty-state">
              <p class="empty-text">{{ 'PAGES.GLOSSARY.LOADING' | translate }}</p>
            </div>
          } @else if (terms().length === 0) {
            <div class="empty-state">
              <span class="empty-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1-2.5-2.5Z"/>
                  <path d="M8 7h8"/>
                  <path d="M8 11h8"/>
                  <path d="M8 15h5"/>
                </svg>
              </span>
              <p class="empty-text">{{ 'PAGES.GLOSSARY.EMPTY' | translate }}</p>
            </div>
          } @else {
            <div class="search-box">
              <input
                type="search"
                class="search-input"
                [value]="searchQuery()"
                (input)="onSearchInput($event)"
                [placeholder]="'PAGES.GLOSSARY.SEARCH_PLACEHOLDER' | translate"
                [attr.aria-label]="'PAGES.GLOSSARY.SEARCH_PLACEHOLDER' | translate"
              />
            </div>

            @if (groupedTerms().length === 0) {
              <div class="empty-state">
                <p class="empty-text">{{ 'PAGES.GLOSSARY.NO_RESULTS' | translate }}</p>
              </div>
            } @else {
              <div class="groups-wrapper">
                @for (group of groupedTerms(); track group.letter) {
                  <section class="glossary-group" [attr.aria-labelledby]="group.id">
                    <h2 class="group-heading" [id]="group.id">{{ group.letter }}</h2>
                    <dl class="terms-list">
                      @for (item of group.items; track item.id) {
                        <div class="term-card">
                          <dt class="term-title">{{ lang.localize(item.term) }}</dt>
                          <dd class="term-definition">{{ lang.localize(item.definition) }}</dd>
                        </div>
                      }
                    </dl>
                  </section>
                }
              </div>
            }
          }
        </div>
      </div>
    </section>
  `,
  styles: [`
    .page-container {
      max-width: 960px;
      margin: 0 auto;
      padding: 2rem 1rem;
    }
    .page-card {
      background: var(--bg-surface);
      border: 1px solid var(--border-color);
      border-radius: 12px;
      padding: 2rem;
      box-shadow: var(--shadow);
    }
    .page-title {
      font-size: 1.75rem;
      font-weight: 700;
      color: var(--text-main);
      margin-bottom: 0.75rem;
      letter-spacing: -0.02em;
    }
    .page-description {
      font-size: 1rem;
      color: var(--text-muted);
      line-height: 1.6;
      margin-bottom: 1.5rem;
    }
    .search-box {
      margin-bottom: 1.75rem;
    }
    .search-input {
      width: 100%;
      padding: 0.65rem 1rem;
      border: 1px solid var(--border-color);
      border-radius: 8px;
      background: var(--bg-surface-elevated);
      color: var(--text-main);
      font-size: 0.95rem;
      transition: border-color 0.15s ease;
    }
    .search-input:focus {
      outline: 2px solid var(--primary);
      outline-offset: 1px;
      border-color: var(--primary);
    }
    .empty-state {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 3rem 1.5rem;
      text-align: center;
      background: var(--bg-surface-elevated);
      border: 1px dashed var(--border-color);
      border-radius: 8px;
    }
    .empty-icon {
      color: var(--text-muted);
      margin-bottom: 1rem;
    }
    .empty-text {
      color: var(--text-muted);
      font-size: 0.95rem;
    }
    .groups-wrapper {
      display: flex;
      flex-direction: column;
      gap: 1.75rem;
    }
    .group-heading {
      font-size: 1.2rem;
      font-weight: 700;
      color: var(--primary);
      margin: 0 0 0.75rem;
      padding-bottom: 0.35rem;
      border-bottom: 1px solid var(--border-color);
    }
    .terms-list {
      margin: 0;
      display: flex;
      flex-direction: column;
      gap: 0.85rem;
    }
    .term-card {
      padding: 1rem 1.25rem;
      border: 1px solid var(--border-color);
      border-radius: 8px;
      background: var(--bg-surface-elevated);
    }
    .term-title {
      font-size: 1.1rem;
      font-weight: 700;
      color: var(--primary);
      margin-bottom: 0.35rem;
    }
    .term-definition {
      margin: 0;
      font-size: 0.925rem;
      color: var(--text-main);
      line-height: 1.5;
    }
  `],
})
export class GlossaryComponent implements OnInit {
  private readonly http = inject(HttpClient);
  readonly lang = inject(LanguageService);

  readonly terms = signal<GlossaryTerm[]>([]);
  readonly loading = signal<boolean>(true);
  readonly searchQuery = signal<string>('');

  readonly filteredTerms = computed(() => {
    const query = this.searchQuery().trim().toLowerCase();
    const list = this.terms();
    if (!query) return list;

    return list.filter((item) => {
      const term = this.lang.localize(item.term).toLowerCase();
      const def = this.lang.localize(item.definition).toLowerCase();
      return term.includes(query) || def.includes(query);
    });
  });

  readonly groupedTerms = computed<GlossaryGroup[]>(() => {
    const locale = this.lang.currentLang();
    const map = new Map<string, GlossaryTerm[]>();

    for (const item of this.filteredTerms()) {
      const text = this.lang.localize(item.term).trim();
      const firstChar = text.charAt(0).toUpperCase();
      const key = /^\p{L}$/u.test(firstChar) ? firstChar : '#';

      const bucket = map.get(key) ?? [];
      bucket.push(item);
      map.set(key, bucket);
    }

    const keys = Array.from(map.keys()).sort((a, b) => {
      if (a === '#') return 1;
      if (b === '#') return -1;
      return a.localeCompare(b, locale);
    });

    return keys.map((letter) => {
      const items = [...(map.get(letter) ?? [])].sort((a, b) =>
        this.lang.localize(a.term).localeCompare(this.lang.localize(b.term), locale)
      );
      return {
        letter,
        id: letter === '#' ? 'glossary-group-other' : `glossary-group-${letter}`,
        items,
      };
    });
  });

  async ngOnInit(): Promise<void> {
    try {
      const data = await firstValueFrom(
        this.http.get<GlossaryTerm[]>('assets/content/glossary.json')
      );
      this.terms.set(data ?? []);
    } catch {
      this.terms.set([]);
    } finally {
      this.loading.set(false);
    }
  }

  onSearchInput(event: Event): void {
    const input = event.target as HTMLInputElement | null;
    this.searchQuery.set(input?.value ?? '');
  }
}
