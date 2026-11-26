import { InjectionToken, Provider } from '@angular/core';
import type { FirebaseApp } from 'firebase/app';
import type { Auth } from 'firebase/auth';
import type { Firestore } from 'firebase/firestore';

export const FIREBASE_APP = new InjectionToken<FirebaseApp>('FIREBASE_APP');
export const FIREBASE_AUTH = new InjectionToken<Auth>('FIREBASE_AUTH');
export const FIREBASE_FIRESTORE = new InjectionToken<Firestore>('FIREBASE_FIRESTORE');

export function provideFirebaseApp(factory: () => FirebaseApp): Provider {
	return { provide: FIREBASE_APP, useFactory: factory };
}

export function provideAuth(factory: () => Auth): Provider {
	return { provide: FIREBASE_AUTH, useFactory: factory };
}

export function provideFirestore(factory: () => Firestore): Provider {
	return { provide: FIREBASE_FIRESTORE, useFactory: factory };
}
