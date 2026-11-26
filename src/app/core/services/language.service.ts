import { Injectable, inject, signal } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import type { LocalizedText } from '../models/models';

export type LanguageCode = 'uk' | 'en';

@Injectable({ providedIn: 'root' })
export class LanguageService {
  private readonly _translate = inject(TranslateService);
  private readonly STORAGE_KEY = 'cyber-detective-lang';

  readonly currentLang = signal<LanguageCode>(this.getInitialLang());

  constructor() {
    const lang = this.currentLang();
    this._translate.addLangs(['uk', 'en']);
    this._translate.setFallbackLang('uk');
    this._translate.use(lang);
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
    }
  }

  setLanguage(lang: LanguageCode): void {
    this.currentLang.set(lang);
    this._translate.use(lang);
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
    }
    try {
      localStorage.setItem(this.STORAGE_KEY, lang);
    } catch {}
  }

  toggleLanguage(): void {
    const next: LanguageCode = this.currentLang() === 'uk' ? 'en' : 'uk';
    this.setLanguage(next);
  }

  localize(text: LocalizedText | undefined | null): string {
    if (!text) return '';
    const lang = this.currentLang();
    if (lang === 'en' && 'en' in text && text.en) return text.en;
    if (lang === 'uk' && 'uk' in text && text.uk) return text.uk;
    return text.uk ?? text.en ?? '';
  }

  private getInitialLang(): LanguageCode {
    try {
      const saved = localStorage.getItem(this.STORAGE_KEY) as LanguageCode | null;
      if (saved === 'uk' || saved === 'en') {
        return saved;
      }
    } catch {}
    return 'uk';
  }
}
