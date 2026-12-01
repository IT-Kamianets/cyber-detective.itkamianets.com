import { Auth } from 'firebase/auth';
import { Firestore } from 'firebase/firestore';
import { firebaseConfig } from './firebase.config';

export function getFirebaseAppConfig() {
  return firebaseConfig;
}

export function setupAuthEmulator(_auth: Auth): void {
  // No-op in production
}

export function setupFirestoreEmulator(_db: Firestore): void {
  // No-op in production
}
