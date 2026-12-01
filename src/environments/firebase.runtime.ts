import { Auth, connectAuthEmulator } from 'firebase/auth';
import { Firestore, connectFirestoreEmulator } from 'firebase/firestore';
import { environment } from './environment';
import { firebaseConfig } from './firebase.config';

let authEmulatorConnected = false;
let firestoreEmulatorConnected = false;

const devFirebaseConfig = {
  ...firebaseConfig,
  projectId: 'demo-cyber-detective',
};

export function getFirebaseAppConfig() {
  return environment.useEmulators ? devFirebaseConfig : firebaseConfig;
}

export function setupAuthEmulator(auth: Auth): void {
  if (environment.useEmulators && !authEmulatorConnected) {
    authEmulatorConnected = true;
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  }
}

export function setupFirestoreEmulator(db: Firestore): void {
  if (environment.useEmulators && !firestoreEmulatorConnected) {
    firestoreEmulatorConnected = true;
    connectFirestoreEmulator(db, '127.0.0.1', 8080);
  }
}
