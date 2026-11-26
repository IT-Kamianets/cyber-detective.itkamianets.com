import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { signal } from '@angular/core';
import { App } from './app';
import { routes } from './app.routes';
import { AuthService } from './core/services/auth.service';
import { adminGuard } from './core/guards/admin.guard';
import { HomeComponent } from './pages/home/home.component';
import { PracticeComponent } from './pages/practice/practice.component';
import { ScenariosService } from './core/services/scenarios.service';
import type { UserProfile, Scenario } from './core/models/models';

/** Minimal stub for AuthService that avoids Firebase initialization in unit tests */
class MockAuthService {
  readonly user = signal<UserProfile | null>(null);
  readonly isGuest = signal<boolean>(true);
  readonly isAdmin = signal<boolean>(false);
  readonly loading = signal<boolean>(false);
  readonly firebaseUser = signal<unknown>(null);
  readonly authReady = Promise.resolve();
  async login(_e: string, _p: string) {}
  async register(_e: string, _p: string, _a: number, _c: boolean) {}
  async logout() {}
  async checkAnswer(_s: string, _a: string | string[]) { return Promise.reject(); }
  async migrateGuestProgress(_a: unknown[]) { return Promise.reject(); }
}

/** Mock for ScenariosService returning tier 1 and tier 2 scenarios */
class MockScenariosService {
  async ensureAuthenticated(): Promise<void> {}

  async getScenarios(): Promise<Scenario[]> {
    return [
      {
        id: 'phishing-1',
        schemaVersion: 1,
        category: 'phishing',
        tier: 1,
        type: 'binary',
        title: { uk: 'Лист від банку', en: 'Bank email' },
        description: { uk: 'Опис 1', en: 'Desc 1' },
        points: 10,
        firstTryBonus: 5,
        published: true,
        createdAt: null,
      },
      {
        id: 'social-1',
        schemaVersion: 1,
        category: 'social-engineering',
        tier: 2,
        type: 'binary',
        title: { uk: 'Дзвінок від банку', en: 'Bank call' },
        description: { uk: 'Опис 2', en: 'Desc 2' },
        points: 15,
        firstTryBonus: 7,
        published: true,
        createdAt: null,
      },
    ];
  }

  async getScenario(_id: string): Promise<Scenario | null> {
    return null;
  }
}

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App, HomeComponent, PracticeComponent],
      providers: [
        provideRouter(routes),
        provideHttpClient(),
        provideTranslateService({
          lang: 'uk',
          fallbackLang: 'uk',
        }),
        { provide: AuthService, useClass: MockAuthService },
        { provide: ScenariosService, useClass: MockScenariosService },
      ],
    }).compileComponents();

    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('uk', {
      PAGES: {
        PRACTICE: {
          EMPTY: 'Сценаріїв не знайдено за вибраними фільтрами.',
          ERROR: 'Не вдалося завантажити сценарії. Перевірте з\'єднання або спробуйте пізніше.',
        },
      },
    }, true);
    translate.use('uk');
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('AdminGuard should redirect non-admin to / and allow admin', () => {
    const authService = TestBed.inject(AuthService);
    const router = TestBed.inject(Router);

    authService.isAdmin.set(false);
    const guardResultBlocked = TestBed.runInInjectionContext(() => adminGuard({} as any, {} as any));
    expect(guardResultBlocked).toEqual(router.createUrlTree(['/']));

    authService.isAdmin.set(true);
    const guardResultAllowed = TestBed.runInInjectionContext(() => adminGuard({} as any, {} as any));
    expect(guardResultAllowed).toBe(true);
  });

  it('HomeComponent should display guest info when user is null and progress when user is logged in', () => {
    const authService = TestBed.inject(AuthService);
    const fixture = TestBed.createComponent(HomeComponent);

    // 1. Guest state
    authService.user.set(null);
    fixture.detectChanges();
    let compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.guest-hero')).toBeTruthy();
    expect(compiled.querySelector('.progress-container')).toBeFalsy();

    // 2. Registered state
    authService.user.set({ uid: 'user-1', email: 'test@detective.com', nickname: 'Sherlock' });
    fixture.detectChanges();
    compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.guest-hero')).toBeFalsy();
    expect(compiled.querySelector('.progress-container')).toBeTruthy();
    expect(compiled.querySelector('.stat-value')?.textContent).toContain('0');
  });

  it('PracticeComponent should display scenarios from ScenariosService', async () => {
    const fixture = TestBed.createComponent(PracticeComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const cards = compiled.querySelectorAll('.scenario-card');
    expect(cards.length).toBe(2);
    expect(compiled.textContent).toContain('Лист від банку');
  });

  it('PracticeComponent should lock tier 2 scenarios and show lock container and icon', async () => {
    const fixture = TestBed.createComponent(PracticeComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const lockedCard = compiled.querySelector('.scenario-card[data-tier="2"]');
    expect(lockedCard).toBeTruthy();
    expect(lockedCard?.classList.contains('is-locked')).toBe(true);
    expect(lockedCard?.querySelector('.locked-container')).toBeTruthy();
    expect(lockedCard?.querySelector('.lock-icon')).toBeTruthy();
  });

  it('PracticeComponent should display error state when ScenariosService throws an access error', async () => {
    const scenariosService = TestBed.inject(ScenariosService);
    vi.spyOn(scenariosService, 'getScenarios').mockRejectedValue(new Error('Permission denied'));

    const fixture = TestBed.createComponent(PracticeComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.state-card.error')).toBeTruthy();
    expect(compiled.querySelector('.state-card.empty')).toBeFalsy();
    expect(compiled.textContent).toContain('Не вдалося завантажити сценарії');
    expect(compiled.textContent).not.toContain('Сценаріїв не знайдено');
  });

  it('PracticeComponent should display empty state when scenarios list is empty without error', async () => {
    const scenariosService = TestBed.inject(ScenariosService);
    vi.spyOn(scenariosService, 'getScenarios').mockResolvedValue([]);

    const fixture = TestBed.createComponent(PracticeComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.state-card.empty')).toBeTruthy();
    expect(compiled.querySelector('.state-card.error')).toBeFalsy();
    expect(compiled.textContent).toContain('Сценаріїв не знайдено');
  });
});
