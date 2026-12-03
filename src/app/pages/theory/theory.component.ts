import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { TranslatePipe } from '@ngx-translate/core';
import { LanguageService } from '../../core/services/language.service';

export interface TheorySection {
  heading: { uk: string; en?: string };
  body: { uk: string; en?: string };
}

export interface TheoryTopic {
  id: string;
  title: { uk: string; en?: string };
  summary?: { uk: string; en?: string };
  sections?: TheorySection[];
}

@Component({
  selector: 'app-theory',
  imports: [TranslatePipe],
  template: `
    <section class="page-container">
      <div class="page-card">
        <h1 class="page-title">{{ 'PAGES.THEORY.TITLE' | translate }}</h1>
        <p class="page-description">{{ 'PAGES.THEORY.DESCRIPTION' | translate }}</p>

        <div class="topics-container">
          @if (loading()) {
            <div class="empty-state">
              <p class="empty-text">{{ 'PAGES.THEORY.LOADING' | translate }}</p>
            </div>
          } @else if (topics().length === 0) {
            <div class="empty-state">
              <span class="empty-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/>
                  <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>
                </svg>
              </span>
              <p class="empty-text">{{ 'PAGES.THEORY.EMPTY' | translate }}</p>
            </div>
          } @else {
            <div class="topics-toolbar">
              <button
                type="button"
                class="expand-all-btn"
                [attr.aria-expanded]="allExpanded()"
                (click)="toggleAll()"
              >
                {{ (allExpanded() ? 'PAGES.THEORY.COLLAPSE_ALL' : 'PAGES.THEORY.EXPAND_ALL') | translate }}
              </button>
            </div>

            <ul class="topics-list">
              @for (topic of topics(); track topic.id) {
                <li class="topic-item">
                  <button
                    type="button"
                    class="topic-toggle"
                    [attr.aria-expanded]="isTopicExpanded(topic.id)"
                    [attr.aria-controls]="'topic-panel-' + topic.id"
                    (click)="toggleTopic(topic.id)"
                  >
                    <span class="topic-header-text">
                      <span class="topic-title">{{ lang.localize(topic.title) }}</span>
                      @if (topic.summary) {
                        <span class="topic-desc">{{ lang.localize(topic.summary) }}</span>
                      }
                    </span>
                    <span class="chevron" [class.expanded]="isTopicExpanded(topic.id)" aria-hidden="true">
                      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <polyline points="6 9 12 15 18 9"/>
                      </svg>
                    </span>
                  </button>

                  @if (isTopicExpanded(topic.id) && topic.sections && topic.sections.length > 0) {
                    <div class="topic-sections" [id]="'topic-panel-' + topic.id">
                      @for (section of topic.sections; track $index) {
                        <div class="topic-section">
                          <button
                            type="button"
                            class="section-toggle"
                            [attr.aria-expanded]="isSectionExpanded(topic.id, $index)"
                            [attr.aria-controls]="'section-panel-' + topic.id + '-' + $index"
                            (click)="toggleSection(topic.id, $index)"
                          >
                            <span class="section-heading">{{ lang.localize(section.heading) }}</span>
                            <span class="chevron" [class.expanded]="isSectionExpanded(topic.id, $index)" aria-hidden="true">
                              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                <polyline points="6 9 12 15 18 9"/>
                              </svg>
                            </span>
                          </button>

                          @if (isSectionExpanded(topic.id, $index)) {
                            <div class="section-panel" [id]="'section-panel-' + topic.id + '-' + $index">
                              <p class="section-body">{{ lang.localize(section.body) }}</p>
                            </div>
                          }
                        </div>
                      }
                    </div>
                  }
                </li>
              }
            </ul>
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
    .topics-toolbar {
      display: flex;
      justify-content: flex-end;
      margin-bottom: 1rem;
    }
    .expand-all-btn {
      padding: 0.45rem 0.9rem;
      border-radius: 8px;
      border: 1px solid var(--border-color);
      background: var(--bg-surface-elevated);
      color: var(--text-main);
      font-size: 0.875rem;
      font-weight: 600;
      cursor: pointer;
      transition: border-color 0.15s ease, color 0.15s ease;
    }
    .expand-all-btn:hover {
      border-color: var(--primary);
      color: var(--primary);
    }
    .expand-all-btn:focus-visible,
    .topic-toggle:focus-visible,
    .section-toggle:focus-visible {
      outline: 2px solid var(--primary);
      outline-offset: 2px;
    }
    .topics-list {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }
    .topic-item {
      border: 1px solid var(--border-color);
      border-radius: 8px;
      background: var(--bg-surface-elevated);
      overflow: hidden;
    }
    .topic-toggle {
      width: 100%;
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 1rem;
      padding: 1rem 1.25rem;
      background: transparent;
      border: none;
      text-align: left;
      cursor: pointer;
      color: inherit;
    }
    .topic-header-text {
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
    }
    .topic-title {
      font-size: 1.1rem;
      font-weight: 600;
      color: var(--text-main);
    }
    .topic-desc {
      font-size: 0.9rem;
      color: var(--text-muted);
      line-height: 1.45;
    }
    .chevron {
      flex-shrink: 0;
      color: var(--text-muted);
      display: inline-flex;
      margin-top: 0.15rem;
      transition: transform 0.15s ease;
    }
    .chevron.expanded {
      transform: rotate(180deg);
      color: var(--primary);
    }
    .topic-sections {
      padding: 0 1.25rem 1rem;
      border-top: 1px solid var(--border-color);
      display: flex;
      flex-direction: column;
      gap: 0.65rem;
      padding-top: 0.85rem;
    }
    .topic-section {
      border: 1px solid var(--border-color);
      border-radius: 6px;
      background: var(--bg-surface);
    }
    .section-toggle {
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
      padding: 0.7rem 0.9rem;
      background: transparent;
      border: none;
      text-align: left;
      cursor: pointer;
      color: inherit;
    }
    .section-heading {
      font-size: 0.95rem;
      font-weight: 600;
      color: var(--primary);
    }
    .section-panel {
      padding: 0 0.9rem 0.85rem;
    }
    .section-body {
      font-size: 0.9rem;
      color: var(--text-main);
      line-height: 1.55;
      margin: 0;
    }
  `],
})
export class TheoryComponent implements OnInit {
  private readonly http = inject(HttpClient);
  readonly lang = inject(LanguageService);

  readonly topics = signal<TheoryTopic[]>([]);
  readonly loading = signal<boolean>(true);
  readonly expandedTopics = signal<Set<string>>(new Set());
  readonly expandedSections = signal<Set<string>>(new Set());

  readonly allExpanded = computed(() => {
    const list = this.topics();
    const openTopics = this.expandedTopics();
    return list.length > 0 && list.every((topic) => openTopics.has(topic.id));
  });

  async ngOnInit(): Promise<void> {
    try {
      const data = await firstValueFrom(
        this.http.get<TheoryTopic[]>('assets/content/theory.json')
      );
      this.topics.set(data ?? []);
    } catch {
      this.topics.set([]);
    } finally {
      this.loading.set(false);
    }
  }

  isTopicExpanded(topicId: string): boolean {
    return this.expandedTopics().has(topicId);
  }

  toggleTopic(topicId: string): void {
    const next = new Set(this.expandedTopics());
    if (next.has(topicId)) {
      next.delete(topicId);
    } else {
      next.add(topicId);
    }
    this.expandedTopics.set(next);
  }

  isSectionExpanded(topicId: string, index: number): boolean {
    return this.expandedSections().has(`${topicId}:${index}`);
  }

  toggleSection(topicId: string, index: number): void {
    const key = `${topicId}:${index}`;
    const next = new Set(this.expandedSections());
    if (next.has(key)) {
      next.delete(key);
    } else {
      next.add(key);
    }
    this.expandedSections.set(next);
  }

  toggleAll(): void {
    if (this.allExpanded()) {
      this.expandedTopics.set(new Set());
      this.expandedSections.set(new Set());
      return;
    }

    const topicIds = new Set<string>();
    const sectionKeys = new Set<string>();
    for (const topic of this.topics()) {
      topicIds.add(topic.id);
      if (topic.sections) {
        topic.sections.forEach((_, idx) => sectionKeys.add(`${topic.id}:${idx}`));
      }
    }
    this.expandedTopics.set(topicIds);
    this.expandedSections.set(sectionKeys);
  }
}
