import { Injectable } from '@angular/core';
import { GuestAttempt } from '../models/models';

const DB_NAME = 'cyber-detective';
const STORE_NAME = 'guestProgress';
const DB_VERSION = 1;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'scenarioId' });
        store.createIndex('createdAt', 'createdAt', { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function withStore<T>(
  mode: IDBTransactionMode,
  callback: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, mode);
        const store = tx.objectStore(STORE_NAME);
        const req = callback(store);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
        tx.oncomplete = () => db.close();
      })
  );
}

@Injectable({ providedIn: 'root' })
export class GuestProgressService {
  /**
   * Save or update a guest attempt for a scenario.
   * Uses `put` so a re-attempt overwrites the previous one (IndexedDB keyPath = scenarioId).
   */
  async saveAttempt(attempt: GuestAttempt): Promise<void> {
    // Check if first try (no existing record)
    const existing = await this.getAttempt(attempt.scenarioId);
    const toSave: GuestAttempt = existing
      ? { ...attempt, firstTry: false }
      : { ...attempt, firstTry: true };
    await withStore('readwrite', (store) => store.put(toSave));
  }

  /** Get a single attempt by scenarioId. */
  getAttempt(scenarioId: string): Promise<GuestAttempt | undefined> {
    return withStore<GuestAttempt | undefined>('readonly', (store) => store.get(scenarioId));
  }

  /** Get all stored attempts. */
  getAllAttempts(): Promise<GuestAttempt[]> {
    return new Promise((resolve, reject) =>
      openDb().then((db) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.getAll();
        req.onsuccess = () => resolve(req.result as GuestAttempt[]);
        req.onerror = () => reject(req.error);
        tx.oncomplete = () => db.close();
      })
    );
  }

  /**
   * Compute local total points for display only.
   * Points come from each attempt's stored `points` field.
   */
  async getTotalPoints(): Promise<number> {
    const attempts = await this.getAllAttempts();
    return attempts.reduce((sum, a) => sum + (a.correct ? a.points : 0), 0);
  }

  /** Clear all guest progress after successful migration. */
  async clear(): Promise<void> {
    return new Promise((resolve, reject) =>
      openDb().then((db) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const req = store.clear();
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
        tx.oncomplete = () => db.close();
      })
    );
  }

  /** True if there are any attempts stored locally. */
  async hasAttempts(): Promise<boolean> {
    const all = await this.getAllAttempts();
    return all.length > 0;
  }
}
