import { ApplicationConfig, inject, isDevMode, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideHttpClient, withFetch } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { provideServiceWorker } from '@angular/service-worker';
import { provideTranslateService } from '@ngx-translate/core';
import { provideTranslateHttpLoader } from '@ngx-translate/http-loader';
import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import {
  getFirebaseAppConfig,
  setupAuthEmulator,
  setupFirestoreEmulator,
} from '../environments/firebase.runtime';
import { routes } from './app.routes';
import {
  FIREBASE_APP,
  provideAuth,
  provideFirebaseApp,
  provideFirestore,
} from './core/firebase/firebase.providers';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideHttpClient(withFetch()),
    provideRouter(routes),
    provideFirebaseApp(() => initializeApp(getFirebaseAppConfig())),
    provideAuth(() => {
      const auth = getAuth(inject(FIREBASE_APP));
      setupAuthEmulator(auth);
      return auth;
    }),
    provideFirestore(() => {
      const db = getFirestore(inject(FIREBASE_APP));
      setupFirestoreEmulator(db);
      return db;
    }),
    provideServiceWorker('ngsw-worker.js', {
      enabled: !isDevMode(),
      registrationStrategy: 'registerWhenStable:30000',
    }),
    provideTranslateService({
      lang: 'uk',
      fallbackLang: 'uk',
    }),
    provideTranslateHttpLoader({
      prefix: 'assets/i18n/',
      suffix: '.json',
    }),
  ],
};
