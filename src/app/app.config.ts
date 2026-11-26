import { ApplicationConfig, inject, isDevMode, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideHttpClient, withFetch } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { provideServiceWorker } from '@angular/service-worker';
import { provideTranslateService } from '@ngx-translate/core';
import { provideTranslateHttpLoader } from '@ngx-translate/http-loader';
import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth } from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore';
import { environment } from '../environments/environment';
import { firebaseConfig } from '../environments/firebase.config';
import { routes } from './app.routes';
import {
  FIREBASE_APP,
  provideAuth,
  provideFirebaseApp,
  provideFirestore,
} from './core/firebase/firebase.providers';

let authEmulatorConnected = false;
let firestoreEmulatorConnected = false;

const devFirebaseConfig = {
  ...firebaseConfig,
  projectId: 'demo-cyber-detective',
};

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideHttpClient(withFetch()),
    provideRouter(routes),
    provideFirebaseApp(() =>
      initializeApp(environment.useEmulators ? devFirebaseConfig : firebaseConfig)
    ),
    provideAuth(() => {
      const auth = getAuth(inject(FIREBASE_APP));
      if (environment.useEmulators && !authEmulatorConnected) {
        authEmulatorConnected = true;
        connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
      }
      return auth;
    }),
    provideFirestore(() => {
      const db = getFirestore(inject(FIREBASE_APP));
      if (environment.useEmulators && !firestoreEmulatorConnected) {
        firestoreEmulatorConnected = true;
        connectFirestoreEmulator(db, '127.0.0.1', 8080);
      }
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
