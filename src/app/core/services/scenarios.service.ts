import { Injectable, inject } from '@angular/core';
import {
  Firestore,
  collection,
  query,
  where,
  orderBy,
  getDocs,
  doc,
  getDoc,
} from 'firebase/firestore';
import { Auth, signInAnonymously } from 'firebase/auth';
import { FIREBASE_FIRESTORE, FIREBASE_AUTH } from '../firebase/firebase.providers';
import { AuthService } from './auth.service';
import { Scenario } from '../models/models';

@Injectable({ providedIn: 'root' })
export class ScenariosService {
  private readonly db: Firestore = inject(FIREBASE_FIRESTORE);
  private readonly auth: Auth = inject(FIREBASE_AUTH);
  private readonly authService = inject(AuthService);

  /**
   * Ensures the user has an active Firebase auth session (e.g. anonymous sign-in).
   * Firestore security rules require request.auth != null to read published scenarios.
   */
  async ensureAuthenticated(): Promise<void> {
    await this.authService.authReady;
    if (!this.auth.currentUser) {
      try {
        await signInAnonymously(this.auth);
        console.log('anonymous auth ok');
      } catch {
        // Will be rejected by Firestore rules if unauthenticated
      }
    }
  }

  /**
   * Reads all published scenarios ordered by tier.
   * Never accesses scenarioSecrets.
   */
  async getScenarios(): Promise<Scenario[]> {
    await this.ensureAuthenticated();
    try {
      const q = query(
        collection(this.db, 'scenarios'),
        where('published', '==', true),
        orderBy('tier')
      );
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Scenario, 'id'>),
      }));
    } catch (err: unknown) {
      const firebaseError = err as { code?: string; message?: string };
      if (firebaseError?.code === 'permission-denied') {
        const accessError = new Error('Permission denied');
        (accessError as unknown as { code: string; type: string }).code = 'permission-denied';
        (accessError as unknown as { code: string; type: string }).type = 'access';
        throw accessError;
      }
      throw err;
    }
  }

  /**
   * Reads a single scenario by id from `scenarios/{id}`.
   * Only public fields are retrieved.
   */
  async getScenario(id: string): Promise<Scenario | null> {
    await this.ensureAuthenticated();
    try {
      const docRef = doc(this.db, 'scenarios', id);
      const snap = await getDoc(docRef);
      if (!snap.exists()) return null;
      return {
        id: snap.id,
        ...(snap.data() as Omit<Scenario, 'id'>),
      };
    } catch (err: unknown) {
      const firebaseError = err as { code?: string; message?: string };
      if (firebaseError?.code === 'permission-denied') {
        const accessError = new Error('Permission denied');
        (accessError as unknown as { code: string; type: string }).code = 'permission-denied';
        (accessError as unknown as { code: string; type: string }).type = 'access';
        throw accessError;
      }
      throw err;
    }
  }
}
