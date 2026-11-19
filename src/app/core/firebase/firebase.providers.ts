import { InjectionToken, inject } from '@angular/core';
import { initializeApp, FirebaseApp } from 'firebase/app';
import { getAuth, Auth, connectAuthEmulator } from 'firebase/auth';
import { getFirestore, Firestore, connectFirestoreEmulator } from 'firebase/firestore';
import { firebaseConfig } from '../../../environments/firebase.config';
import { environment } from '../../../environments/environment';

/** Singleton Firebase App */
export const FIREBASE_APP = new InjectionToken<FirebaseApp>('FIREBASE_APP', {
  providedIn: 'root',
  factory: () => initializeApp(firebaseConfig),
});

/** Firebase Auth singleton with optional emulator connection */
let _authConnected = false;
export const FIREBASE_AUTH = new InjectionToken<Auth>('FIREBASE_AUTH', {
  providedIn: 'root',
  factory: () => {
    const app = inject(FIREBASE_APP);
    const auth = getAuth(app);
    if (environment.useEmulators && !_authConnected) {
      _authConnected = true;
      connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    }
    return auth;
  },
});

/** Firestore singleton with optional emulator connection */
let _firestoreConnected = false;
export const FIREBASE_FIRESTORE = new InjectionToken<Firestore>('FIREBASE_FIRESTORE', {
  providedIn: 'root',
  factory: () => {
    const app = inject(FIREBASE_APP);
    const db = getFirestore(app);
    if (environment.useEmulators && !_firestoreConnected) {
      _firestoreConnected = true;
      connectFirestoreEmulator(db, '127.0.0.1', 8080);
    }
    return db;
  },
});
