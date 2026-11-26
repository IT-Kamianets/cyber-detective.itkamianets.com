import { onCall, HttpsError, CallableRequest } from 'firebase-functions/v2/https';
import { setGlobalOptions } from 'firebase-functions/v2';
import * as admin from 'firebase-admin';
import { FieldValue } from 'firebase-admin/firestore';
import {
  isAnswerCorrect,
  calculateScore,
  validateAnswerType,
  evaluateGuestMigration,
  ScenarioType,
  MigrationScenarioData,
} from './scoring';

if (!admin.apps.length) {
  admin.initializeApp();
}

const db = admin.firestore();
const auth = admin.auth();

// European region per AGENTS.md requirements
setGlobalOptions({ region: 'europe-west1' });

const isEmulator =
  process.env.FUNCTIONS_EMULATOR === 'true' ||
  Boolean(process.env.FIRESTORE_EMULATOR_HOST);

/**
 * Validates that the request has an authenticated session and valid App Check token (in production).
 */
function assertAuthenticatedAndAppCheck(request: CallableRequest<unknown>): string {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Автентифікація обов\'язкова');
  }

  if (!isEmulator && !request.app) {
    throw new HttpsError('failed-precondition', 'App Check verification failed');
  }

  return request.auth.uid;
}

/**
 * Validates that the caller is verified (email_verified or Google sign-in).
 */
function assertVerified(request: CallableRequest<unknown>): string {
  const uid = assertAuthenticatedAndAppCheck(request);
  const token = request.auth!.token;
  const isGoogle = token.firebase?.sign_in_provider === 'google.com';
  const isEmailVerified = token.email_verified === true;

  if (!isGoogle && !isEmailVerified) {
    throw new HttpsError('permission-denied', 'Підтвердіть email для збереження прогресу');
  }

  return uid;
}

/**
 * Rate limit: max 30 requests per minute per uid
 */
async function enforceRateLimit(uid: string, limit = 30): Promise<void> {
  const now = Date.now();
  const windowStart = now - 60 * 1000;
  const rateLimitRef = db.collection('rateLimits').doc(uid);

  await db.runTransaction(async (transaction) => {
    const doc = await transaction.get(rateLimitRef);
    const existingTimestamps: number[] = (doc.data()?.timestamps || []).filter(
      (ts: number) => ts > windowStart
    );

    if (existingTimestamps.length >= limit) {
      throw new HttpsError(
        'resource-exhausted',
        'Перевищено ліміт запитів (максимум 30 на хвилину). Спробуйте пізніше.'
      );
    }

    existingTimestamps.push(now);
    transaction.set(
      rateLimitRef,
      {
        timestamps: existingTimestamps,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );
  });
}

/**
 * checkAnswer: For guests and registered users.
 * Checks answer against scenarioSecrets, returns { correct, explanation, references }.
 * Writes nothing. Does not expose correctAnswer.
 */
export const checkAnswer = onCall(
  { enforceAppCheck: !isEmulator },
  async (request) => {
    const uid = assertAuthenticatedAndAppCheck(request);
    await enforceRateLimit(uid);

    const { scenarioId, answer } = request.data ?? {};
    if (typeof scenarioId !== 'string' || !scenarioId.trim()) {
      throw new HttpsError('invalid-argument', 'scenarioId обов\'язковий');
    }

    // Log without user email and without user answer
    console.log(`[checkAnswer] User ${uid} checking scenario ${scenarioId}`);

    const [scenarioDoc, secretDoc] = await Promise.all([
      db.collection('scenarios').doc(scenarioId).get(),
      db.collection('scenarioSecrets').doc(scenarioId).get(),
    ]);

    if (!scenarioDoc.exists || !secretDoc.exists) {
      throw new HttpsError('not-found', 'Сценарій не знайдено');
    }

    const scenarioData = scenarioDoc.data()!;
    const secretData = secretDoc.data()!;
    const scenarioType = scenarioData.type as ScenarioType;

    if (!validateAnswerType(scenarioType, answer)) {
      throw new HttpsError('invalid-argument', 'Некоректний тип відповіді для типу сценарію');
    }

    const correct = isAnswerCorrect(scenarioType, answer, secretData.correctAnswer);

    return {
      correct,
      explanation: secretData.explanation,
      references: scenarioData.references || [],
    };
  }
);

/**
 * submitAnswer: Only for verified users.
 * Writes attempts/{uid_scenarioId}, updates progress/{uid}.
 * Points awarded once per scenario. firstTryBonus only on correct first try.
 */
export const submitAnswer = onCall(
  { enforceAppCheck: !isEmulator },
  async (request) => {
    const uid = assertVerified(request);
    await enforceRateLimit(uid);

    const { scenarioId, answer } = request.data ?? {};
    if (typeof scenarioId !== 'string' || !scenarioId.trim()) {
      throw new HttpsError('invalid-argument', 'scenarioId обов\'язковий');
    }

    // Log without user email and without user answer
    console.log(`[submitAnswer] Verified user ${uid} submitting scenario ${scenarioId}`);

    const [scenarioDoc, secretDoc] = await Promise.all([
      db.collection('scenarios').doc(scenarioId).get(),
      db.collection('scenarioSecrets').doc(scenarioId).get(),
    ]);

    if (!scenarioDoc.exists || !secretDoc.exists) {
      throw new HttpsError('not-found', 'Сценарій не знайдено');
    }

    const scenarioData = scenarioDoc.data()!;
    const secretData = secretDoc.data()!;
    const scenarioType = scenarioData.type as ScenarioType;

    if (!validateAnswerType(scenarioType, answer)) {
      throw new HttpsError('invalid-argument', 'Некоректний тип відповіді для типу сценарію');
    }

    const correct = isAnswerCorrect(scenarioType, answer, secretData.correctAnswer);

    const attemptId = `${uid}_${scenarioId}`;
    const attemptRef = db.collection('attempts').doc(attemptId);
    const progressRef = db.collection('progress').doc(uid);

    let pointsAwarded = 0;

    await db.runTransaction(async (transaction) => {
      const [attemptSnap, progressSnap] = await Promise.all([
        transaction.get(attemptRef),
        transaction.get(progressRef),
      ]);

      const isFirstTry = !attemptSnap.exists;
      const progressData = progressSnap.data() || {};
      const completedList: string[] = progressData.completed || [];
      const currentStreak: number = progressData.streak || 0;
      const currentPoints: number = progressData.points || 0;
      const isAlreadyCompleted = completedList.includes(scenarioId);

      pointsAwarded = calculateScore({
        isCorrect: correct,
        isFirstTry,
        isAlreadyCompleted,
        points: scenarioData.points ?? 10,
        firstTryBonus: scenarioData.firstTryBonus ?? 5,
      });

      const newStreak = correct ? currentStreak + 1 : 0;
      const updatedCompleted =
        correct && !isAlreadyCompleted
          ? [...completedList, scenarioId]
          : completedList;

      // Record attempt
      transaction.set(
        attemptRef,
        {
          uid,
          scenarioId,
          correct,
          pointsAwarded,
          updatedAt: FieldValue.serverTimestamp(),
          ...(isFirstTry ? { createdAt: FieldValue.serverTimestamp() } : {}),
        },
        { merge: true }
      );

      // Record progress
      transaction.set(
        progressRef,
        {
          uid,
          points: currentPoints + pointsAwarded,
          completed: updatedCompleted,
          streak: newStreak,
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
    });

    return {
      correct,
      pointsAwarded,
      explanation: secretData.explanation,
    };
  }
);

/**
 * migrateGuestProgress: Called after linkWithCredential or Google login.
 * Takes array of { scenarioId, answer, createdAt } from guest IndexedDB.
 * Server validates each answer against scenarioSecrets and calculates score.
 * Writes attempts and progress. Repeated scenarios are counted once.
 */
export const migrateGuestProgress = onCall(
  { enforceAppCheck: !isEmulator },
  async (request) => {
    const uid = assertVerified(request);
    await enforceRateLimit(uid);

    const { attempts } = request.data ?? {};
    if (!Array.isArray(attempts)) {
      throw new HttpsError('invalid-argument', 'attempts має бути масивом');
    }

    console.log(`[migrateGuestProgress] User ${uid} migrating ${attempts.length} attempts`);

    if (attempts.length === 0) {
      return { success: true, totalPointsAwarded: 0, migratedCount: 0 };
    }

    // Extract unique scenarioIds
    const scenarioIds = Array.from(
      new Set(
        attempts
          .map((a) => a?.scenarioId)
          .filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
      )
    );

    const scenarioDocs = await Promise.all(
      scenarioIds.map((id) => db.collection('scenarios').doc(id).get())
    );
    const secretDocs = await Promise.all(
      scenarioIds.map((id) => db.collection('scenarioSecrets').doc(id).get())
    );

    const scenarioMap = new Map<string, MigrationScenarioData>();
    for (let i = 0; i < scenarioIds.length; i++) {
      const sDoc = scenarioDocs[i];
      const secDoc = secretDocs[i];
      if (sDoc.exists && secDoc.exists) {
        const sData = sDoc.data()!;
        const secData = secDoc.data()!;
        scenarioMap.set(scenarioIds[i], {
          type: sData.type,
          points: sData.points ?? 10,
          firstTryBonus: sData.firstTryBonus ?? 5,
          correctAnswer: secData.correctAnswer,
        });
      }
    }

    const outcome = evaluateGuestMigration(attempts, scenarioMap);
    const progressRef = db.collection('progress').doc(uid);

    await db.runTransaction(async (transaction) => {
      const progressSnap = await transaction.get(progressRef);
      const progressData = progressSnap.data() || {};
      const completedList: string[] = progressData.completed || [];
      const currentPoints: number = progressData.points || 0;

      const newCompleted = Array.from(
        new Set([...completedList, ...outcome.completedScenarioIds])
      );

      transaction.set(
        progressRef,
        {
          uid,
          points: currentPoints + outcome.totalPointsAwarded,
          completed: newCompleted,
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );

      // Write attempts
      for (const item of outcome.processedAttempts) {
        const attemptRef = db.collection('attempts').doc(`${uid}_${item.scenarioId}`);
        transaction.set(
          attemptRef,
          {
            uid,
            scenarioId: item.scenarioId,
            correct: item.correct,
            pointsAwarded: item.pointsAwarded,
            migratedFromGuest: true,
            createdAt: FieldValue.serverTimestamp(),
          },
          { merge: true }
        );
      }
    });

    return {
      success: true,
      totalPointsAwarded: outcome.totalPointsAwarded,
      migratedCount: outcome.completedScenarioIds.length,
    };
  }
);

/**
 * setAdminRole: Only for admin.
 * Sets custom claim admin: true via Admin SDK, records in auditLogs.
 */
export const setAdminRole = onCall(
  { enforceAppCheck: !isEmulator },
  async (request) => {
    const callerUid = assertAuthenticatedAndAppCheck(request);
    await enforceRateLimit(callerUid);

    if (request.auth?.token.admin !== true) {
      throw new HttpsError('permission-denied', 'Потрібні права адміністратора');
    }

    const { uid: targetUid } = request.data ?? {};
    if (typeof targetUid !== 'string' || !targetUid.trim()) {
      throw new HttpsError('invalid-argument', 'uid обов\'язковий');
    }

    // Log without user email
    console.log(`[setAdminRole] Admin ${callerUid} granting admin role to ${targetUid}`);

    await auth.setCustomUserClaims(targetUid, { admin: true });

    await db.collection('auditLogs').add({
      action: 'setAdminRole',
      performedBy: callerUid,
      targetUid,
      timestamp: FieldValue.serverTimestamp(),
    });

    return { success: true };
  }
);

/**
 * deleteAccount: Deletes progress, attempts, users, rateLimits and the auth user.
 * Records action in auditLogs without email.
 */
export const deleteAccount = onCall(
  { enforceAppCheck: !isEmulator },
  async (request) => {
    const uid = assertAuthenticatedAndAppCheck(request);
    await enforceRateLimit(uid);

    // Log without user email
    console.log(`[deleteAccount] Deleting account data for user ${uid}`);

    // Delete progress/{uid}
    await db.collection('progress').doc(uid).delete();

    // Delete users/{uid}
    await db.collection('users').doc(uid).delete();

    // Delete rateLimits/{uid}
    await db.collection('rateLimits').doc(uid).delete();

    // Delete attempts for this user
    const attemptsSnap = await db.collection('attempts').where('uid', '==', uid).get();
    const batch = db.batch();
    for (const doc of attemptsSnap.docs) {
      batch.delete(doc.ref);
    }
    await batch.commit();

    // Write auditLog without user email
    await db.collection('auditLogs').add({
      action: 'deleteAccount',
      targetUid: uid,
      timestamp: FieldValue.serverTimestamp(),
    });

    // Delete user from Firebase Auth
    await auth.deleteUser(uid);

    return { success: true };
  }
);
