import { Injectable, inject, signal } from '@angular/core';
import {
  Auth,
  onAuthStateChanged,
  signInAnonymously,
  signOut,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendEmailVerification,
  linkWithCredential,
  EmailAuthProvider,
  User,
  IdTokenResult,
} from 'firebase/auth';
import {
  Firestore,
  doc,
  setDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { FIREBASE_AUTH } from '../firebase/firebase.providers';
import { FIREBASE_FIRESTORE } from '../firebase/firebase.providers';
import { GuestProgressService } from './guest-progress.service';
import { UserProfile } from '../models/models';

/** Map Firebase error codes to Ukrainian user-friendly messages */
function mapAuthError(code: string): string {
  const messages: Record<string, string> = {
    'auth/email-already-in-use': 'Цей email вже використовується.',
    'auth/invalid-email': 'Невірний формат email.',
    'auth/weak-password': 'Пароль занадто слабкий. Мінімум 8 символів.',
    'auth/user-not-found': 'Користувача з таким email не знайдено.',
    'auth/wrong-password': 'Невірний пароль.',
    'auth/invalid-credential': 'Невірний email або пароль.',
    'auth/too-many-requests': 'Забагато спроб. Спробуйте пізніше.',
    'auth/network-request-failed': 'Помилка мережі. Перевірте з\'єднання.',
    'auth/credential-already-in-use': 'Цей email вже прив\'язаний до іншого акаунта.',
    'auth/email-not-verified': 'Підтвердіть email. Ми надіслали листа на вашу адресу.',
  };
  return messages[code] ?? 'Сталася помилка. Спробуйте ще раз.';
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly auth: Auth = inject(FIREBASE_AUTH);
  private readonly db: Firestore = inject(FIREBASE_FIRESTORE);
  private readonly guestProgress = inject(GuestProgressService);

  /** Current Firebase user (null only before onAuthStateChanged fires) */
  readonly firebaseUser = signal<User | null | undefined>(undefined);

  /** Simplified UserProfile for components */
  readonly user = signal<UserProfile | null>(null);

  /** True while Firebase determines initial auth state */
  readonly loading = signal<boolean>(true);

  /** True if the current user is anonymous (guest) */
  readonly isGuest = signal<boolean>(false);

  /** True if the current user has the admin custom claim */
  readonly isAdmin = signal<boolean>(false);

  private _authReadyResolve?: () => void;

  /** Resolves after the initial auth state is determined (including automatic anonymous sign-in) */
  readonly authReady: Promise<void> = new Promise<void>((resolve) => {
    this._authReadyResolve = resolve;
  });

  private _resolveAuthReady(): void {
    if (this._authReadyResolve) {
      this._authReadyResolve();
      this._authReadyResolve = undefined;
    }
  }

  constructor() {
    this._init();
  }

  private _init(): void {
    onAuthStateChanged(this.auth, async (firebaseUser) => {
      this.firebaseUser.set(firebaseUser);

      if (firebaseUser === null) {
        // Not signed in at all — sign in anonymously
        try {
          await signInAnonymously(this.auth);
          console.log('anonymous auth ok');
        } catch {
          // Emulator may not be ready; ignore
          this._resolveAuthReady();
        }
        return;
      }

      this.isGuest.set(firebaseUser.isAnonymous);

      if (firebaseUser.isAnonymous) {
        // Guest: no Firestore profile
        this.user.set(null);
        this.isAdmin.set(false);
        this.loading.set(false);
        this._resolveAuthReady();
        return;
      }

      // Registered user: check email verification
      if (!firebaseUser.emailVerified) {
        // Show as guest-like until email confirmed
        this.user.set(null);
        this.isAdmin.set(false);
        this.loading.set(false);
        this._resolveAuthReady();
        return;
      }

      // Build UserProfile from token
      let tokenResult: IdTokenResult | null = null;
      try {
        tokenResult = await firebaseUser.getIdTokenResult();
      } catch {
        // ignore
      }

      this.isAdmin.set(tokenResult?.claims?.['admin'] === true);

      this.user.set({
        uid: firebaseUser.uid,
        email: firebaseUser.email ?? '',
        nickname: firebaseUser.displayName ?? undefined,
      });

      this.loading.set(false);
      this._resolveAuthReady();
    });
  }

  /**
   * Register a new user.
   * - Validates age >= 15 and consent before calling Firebase.
   * - If the current session is anonymous, links via linkWithCredential to preserve uid.
   * - After linking/creating, sends email verification and creates users/{uid}.
   */
  async register(
    email: string,
    password: string,
    age: number,
    consent: boolean
  ): Promise<void> {
    if (age < 15) {
      throw new Error('Реєстрація доступна з 15 років.');
    }
    if (!consent) {
      throw new Error('Необхідна згода на обробку персональних даних.');
    }
    if (password.length < 8) {
      throw new Error('Пароль має містити щонайменше 8 символів.');
    }

    const currentUser = this.auth.currentUser;
    const credential = EmailAuthProvider.credential(email, password);

    try {
      let uid: string;

      if (currentUser?.isAnonymous) {
        // Link anonymous session → email/password, preserving uid
        const result = await linkWithCredential(currentUser, credential);
        uid = result.user.uid;
        await sendEmailVerification(result.user);
      } else {
        const result = await createUserWithEmailAndPassword(this.auth, email, password);
        uid = result.user.uid;
        await sendEmailVerification(result.user);
      }

      // Create Firestore profile (server-only fields added by rules/functions)
      const nickname = email.split('@')[0] ?? 'detective';
      await setDoc(doc(this.db, 'users', uid), {
        nickname,
        language: 'uk',
        theme: 'light',
        avatar: 'default',
        createdAt: serverTimestamp(),
        role: 'user',
      });
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code ?? '';
      throw new Error(mapAuthError(code));
    }
  }

  /**
   * Sign in with email/password.
   * Rejects unverified accounts.
   * After successful login, migrates guest progress if any.
   */
  async login(email: string, password: string): Promise<void> {
    try {
      const result = await signInWithEmailAndPassword(this.auth, email, password);
      if (!result.user.emailVerified) {
        await signOut(this.auth);
        throw new Error(mapAuthError('auth/email-not-verified'));
      }
      // Migrate guest progress after successful login
      await this._migrateIfNeeded();
    } catch (err: unknown) {
      if (err instanceof Error && !('code' in err)) {
        throw err; // already mapped
      }
      const code = (err as { code?: string })?.code ?? '';
      throw new Error(mapAuthError(code));
    }
  }

  /**
   * Sign out and immediately create a new anonymous session.
   */
  async logout(): Promise<void> {
    try {
      await signOut(this.auth);
      // onAuthStateChanged will fire with null → triggers signInAnonymously
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code ?? '';
      throw new Error(mapAuthError(code));
    }
  }

  // ----------------------------------------------------------------
  // Guest functions (stubs — implemented in stage 3)
  // ----------------------------------------------------------------

  /** Check a guest answer. Stub — implemented in stage 3. */
  checkAnswer(_scenarioId: string, _answer: string | string[]): Promise<never> {
    alert('Ще не реалізовано: checkAnswer');
    return Promise.reject(new Error('Not implemented'));
  }

  /** Migrate guest progress to Firebase. Stub — implemented in stage 3. */
  migrateGuestProgress(
    _attempts: Array<{ scenarioId: string; answer: string | string[]; timestamp: number }>
  ): Promise<never> {
    alert('Ще не реалізовано: migrateGuestProgress');
    return Promise.reject(new Error('Not implemented'));
  }

  // ----------------------------------------------------------------
  // Internal helpers
  // ----------------------------------------------------------------

  private async _migrateIfNeeded(): Promise<void> {
    const hasData = await this.guestProgress.hasAttempts();
    if (!hasData) return;

    const attempts = await this.guestProgress.getAllAttempts();
    const payload = attempts.map((a) => ({
      scenarioId: a.scenarioId,
      answer: a.answer,
      timestamp: a.createdAt,
    }));

    try {
      await this.migrateGuestProgress(payload);
    } catch {
      // Migration is a stub; ignore the rejection
    }
  }
}
