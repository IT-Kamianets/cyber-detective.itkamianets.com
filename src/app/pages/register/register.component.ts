import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink, Router } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-register',
  imports: [FormsModule, RouterLink, TranslatePipe],
  template: `
    <section class="page-container auth-page">
      <div class="auth-card">
        <h1 class="auth-title">{{ 'AUTH.REGISTER' | translate }}</h1>

        @if (errorMsg()) {
          <p class="auth-error" role="alert">{{ errorMsg() }}</p>
        }

        @if (success()) {
          <div class="auth-success" role="status">
            {{ 'AUTH.VERIFY_EMAIL' | translate }}
          </div>
        } @else {
          <form (ngSubmit)="submit()" novalidate>
            <div class="field">
              <label for="email">{{ 'AUTH.EMAIL' | translate }}</label>
              <input
                id="email"
                type="email"
                name="email"
                [(ngModel)]="email"
                required
                autocomplete="email"
                [placeholder]="'AUTH.EMAIL_PLACEHOLDER' | translate"
              />
            </div>

            <div class="field">
              <label for="password">{{ 'AUTH.PASSWORD' | translate }}</label>
              <input
                id="password"
                type="password"
                name="password"
                [(ngModel)]="password"
                required
                minlength="8"
                autocomplete="new-password"
                [placeholder]="'AUTH.PASSWORD_MIN' | translate"
              />
              <span class="field-hint">{{ 'AUTH.PASSWORD_HINT' | translate }}</span>
            </div>

            <div class="field">
              <label for="age">{{ 'AUTH.AGE' | translate }}</label>
              <input
                id="age"
                type="number"
                name="age"
                [(ngModel)]="age"
                required
                min="1"
                max="120"
                [placeholder]="'AUTH.AGE_PLACEHOLDER' | translate"
              />
            </div>

            <div class="field field-checkbox">
              <input
                id="consent"
                type="checkbox"
                name="consent"
                [(ngModel)]="consent"
                required
              />
              <label for="consent">
                {{ 'AUTH.CONSENT_TEXT' | translate }}
                <a routerLink="/privacy" target="_blank">{{ 'AUTH.PRIVACY_POLICY' | translate }}</a>
              </label>
            </div>

            <button type="submit" class="btn btn-primary" [disabled]="loading()">
              @if (loading()) { {{ 'COMMON.LOADING' | translate }} }
              @else { {{ 'AUTH.REGISTER' | translate }} }
            </button>
          </form>

          <p class="auth-link">
            {{ 'AUTH.HAVE_ACCOUNT' | translate }}
            <a routerLink="/login">{{ 'AUTH.LOGIN' | translate }}</a>
          </p>
        }
      </div>
    </section>
  `,
  styles: [`
    .auth-page { display: flex; justify-content: center; align-items: flex-start; padding: 2rem 1rem; }
    .auth-card {
      width: 100%; max-width: 420px;
      background: var(--bg-surface); border: 1px solid var(--border-color);
      border-radius: 12px; padding: 2rem; box-shadow: var(--shadow);
    }
    .auth-title { font-size: 1.5rem; font-weight: 700; margin-bottom: 1.5rem; }
    .auth-error {
      background: #fef2f2; border: 1px solid #fca5a5;
      border-radius: 8px; padding: 0.75rem 1rem;
      color: #dc2626; font-size: 0.9rem; margin-bottom: 1rem;
    }
    .auth-success {
      background: #f0fdf4; border: 1px solid #86efac;
      border-radius: 8px; padding: 1rem; color: #16a34a; font-size: 0.9rem;
    }
    .field { display: flex; flex-direction: column; gap: 0.35rem; margin-bottom: 1rem; }
    .field label { font-size: 0.875rem; font-weight: 600; color: var(--text-main); }
    .field-hint { font-size: 0.775rem; color: var(--text-muted); }
    .field input[type="email"],
    .field input[type="password"],
    .field input[type="number"] {
      padding: 0.6rem 0.875rem; border: 1px solid var(--border-color);
      border-radius: 8px; background: var(--bg-surface-elevated);
      font-size: 0.95rem; color: var(--text-main);
    }
    .field input:focus { outline: 2px solid var(--primary); outline-offset: 1px; }
    .field-checkbox { flex-direction: row; align-items: flex-start; gap: 0.5rem; }
    .field-checkbox input[type="checkbox"] { margin-top: 0.2rem; flex-shrink: 0; }
    .field-checkbox label { font-size: 0.85rem; font-weight: 400; color: var(--text-muted); }
    .field-checkbox label a { color: var(--primary); }
    .btn { width: 100%; padding: 0.75rem; margin-top: 0.5rem; border-radius: 8px;
      font-size: 0.95rem; font-weight: 600; cursor: pointer; transition: all 0.15s; }
    .btn-primary { background: var(--primary); color: var(--primary-contrast); }
    .btn-primary:hover:not(:disabled) { background: var(--primary-hover); }
    .btn-primary:disabled { opacity: 0.6; cursor: not-allowed; }
    .auth-link { margin-top: 1rem; font-size: 0.875rem; color: var(--text-muted); }
    .auth-link a { color: var(--primary); font-weight: 600; }
  `],
})
export class RegisterComponent {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  email = '';
  password = '';
  age: number | null = null;
  consent = false;

  readonly loading = signal(false);
  readonly errorMsg = signal('');
  readonly success = signal(false);

  async submit(): Promise<void> {
    this.errorMsg.set('');
    this.loading.set(true);
    try {
      await this.authService.register(
        this.email.trim(),
        this.password,
        this.age ?? 0,
        this.consent
      );
      this.success.set(true);
      // After email verification user will log in
      setTimeout(() => this.router.navigate(['/login']), 4000);
    } catch (err: unknown) {
      this.errorMsg.set(err instanceof Error ? err.message : 'Сталася помилка.');
    } finally {
      this.loading.set(false);
    }
  }
}
