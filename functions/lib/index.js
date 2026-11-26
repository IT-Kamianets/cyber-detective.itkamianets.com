"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.deleteAccount = exports.setAdminRole = exports.migrateGuestProgress = exports.submitAnswer = exports.checkAnswer = void 0;
const https_1 = require("firebase-functions/v2/https");
const v2_1 = require("firebase-functions/v2");
const admin = __importStar(require("firebase-admin"));
const firestore_1 = require("firebase-admin/firestore");
const scoring_1 = require("./scoring");
if (!admin.apps.length) {
    admin.initializeApp();
}
const db = admin.firestore();
const auth = admin.auth();
// European region per AGENTS.md requirements
(0, v2_1.setGlobalOptions)({ region: 'europe-west1' });
const isEmulator = process.env.FUNCTIONS_EMULATOR === 'true' ||
    Boolean(process.env.FIRESTORE_EMULATOR_HOST);
/**
 * Validates that the request has an authenticated session and valid App Check token (in production).
 */
function assertAuthenticatedAndAppCheck(request) {
    if (!request.auth) {
        throw new https_1.HttpsError('unauthenticated', 'Автентифікація обов\'язкова');
    }
    if (!isEmulator && !request.app) {
        throw new https_1.HttpsError('failed-precondition', 'App Check verification failed');
    }
    return request.auth.uid;
}
/**
 * Validates that the caller is verified (email_verified or Google sign-in).
 */
function assertVerified(request) {
    const uid = assertAuthenticatedAndAppCheck(request);
    const token = request.auth.token;
    const isGoogle = token.firebase?.sign_in_provider === 'google.com';
    const isEmailVerified = token.email_verified === true;
    if (!isGoogle && !isEmailVerified) {
        throw new https_1.HttpsError('permission-denied', 'Підтвердіть email для збереження прогресу');
    }
    return uid;
}
/**
 * Rate limit: max 30 requests per minute per uid
 */
async function enforceRateLimit(uid, limit = 30) {
    const now = Date.now();
    const windowStart = now - 60 * 1000;
    const rateLimitRef = db.collection('rateLimits').doc(uid);
    await db.runTransaction(async (transaction) => {
        const doc = await transaction.get(rateLimitRef);
        const existingTimestamps = (doc.data()?.timestamps || []).filter((ts) => ts > windowStart);
        if (existingTimestamps.length >= limit) {
            throw new https_1.HttpsError('resource-exhausted', 'Перевищено ліміт запитів (максимум 30 на хвилину). Спробуйте пізніше.');
        }
        existingTimestamps.push(now);
        transaction.set(rateLimitRef, {
            timestamps: existingTimestamps,
            updatedAt: firestore_1.FieldValue.serverTimestamp(),
        }, { merge: true });
    });
}
/**
 * checkAnswer: For guests and registered users.
 * Checks answer against scenarioSecrets, returns { correct, explanation, references }.
 * Writes nothing. Does not expose correctAnswer.
 */
exports.checkAnswer = (0, https_1.onCall)({ enforceAppCheck: !isEmulator }, async (request) => {
    const uid = assertAuthenticatedAndAppCheck(request);
    await enforceRateLimit(uid);
    const { scenarioId, answer } = request.data ?? {};
    if (typeof scenarioId !== 'string' || !scenarioId.trim()) {
        throw new https_1.HttpsError('invalid-argument', 'scenarioId обов\'язковий');
    }
    // Log without user email and without user answer
    console.log(`[checkAnswer] User ${uid} checking scenario ${scenarioId}`);
    const [scenarioDoc, secretDoc] = await Promise.all([
        db.collection('scenarios').doc(scenarioId).get(),
        db.collection('scenarioSecrets').doc(scenarioId).get(),
    ]);
    if (!scenarioDoc.exists || !secretDoc.exists) {
        throw new https_1.HttpsError('not-found', 'Сценарій не знайдено');
    }
    const scenarioData = scenarioDoc.data();
    const secretData = secretDoc.data();
    const scenarioType = scenarioData.type;
    if (!(0, scoring_1.validateAnswerType)(scenarioType, answer)) {
        throw new https_1.HttpsError('invalid-argument', 'Некоректний тип відповіді для типу сценарію');
    }
    const correct = (0, scoring_1.isAnswerCorrect)(scenarioType, answer, secretData.correctAnswer);
    return {
        correct,
        explanation: secretData.explanation,
        references: scenarioData.references || [],
    };
});
/**
 * submitAnswer: Only for verified users.
 * Writes attempts/{uid_scenarioId}, updates progress/{uid}.
 * Points awarded once per scenario. firstTryBonus only on correct first try.
 */
exports.submitAnswer = (0, https_1.onCall)({ enforceAppCheck: !isEmulator }, async (request) => {
    const uid = assertVerified(request);
    await enforceRateLimit(uid);
    const { scenarioId, answer } = request.data ?? {};
    if (typeof scenarioId !== 'string' || !scenarioId.trim()) {
        throw new https_1.HttpsError('invalid-argument', 'scenarioId обов\'язковий');
    }
    // Log without user email and without user answer
    console.log(`[submitAnswer] Verified user ${uid} submitting scenario ${scenarioId}`);
    const [scenarioDoc, secretDoc] = await Promise.all([
        db.collection('scenarios').doc(scenarioId).get(),
        db.collection('scenarioSecrets').doc(scenarioId).get(),
    ]);
    if (!scenarioDoc.exists || !secretDoc.exists) {
        throw new https_1.HttpsError('not-found', 'Сценарій не знайдено');
    }
    const scenarioData = scenarioDoc.data();
    const secretData = secretDoc.data();
    const scenarioType = scenarioData.type;
    if (!(0, scoring_1.validateAnswerType)(scenarioType, answer)) {
        throw new https_1.HttpsError('invalid-argument', 'Некоректний тип відповіді для типу сценарію');
    }
    const correct = (0, scoring_1.isAnswerCorrect)(scenarioType, answer, secretData.correctAnswer);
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
        const completedList = progressData.completed || [];
        const currentStreak = progressData.streak || 0;
        const currentPoints = progressData.points || 0;
        const isAlreadyCompleted = completedList.includes(scenarioId);
        pointsAwarded = (0, scoring_1.calculateScore)({
            isCorrect: correct,
            isFirstTry,
            isAlreadyCompleted,
            points: scenarioData.points ?? 10,
            firstTryBonus: scenarioData.firstTryBonus ?? 5,
        });
        const newStreak = correct ? currentStreak + 1 : 0;
        const updatedCompleted = correct && !isAlreadyCompleted
            ? [...completedList, scenarioId]
            : completedList;
        // Record attempt
        transaction.set(attemptRef, {
            uid,
            scenarioId,
            correct,
            pointsAwarded,
            updatedAt: firestore_1.FieldValue.serverTimestamp(),
            ...(isFirstTry ? { createdAt: firestore_1.FieldValue.serverTimestamp() } : {}),
        }, { merge: true });
        // Record progress
        transaction.set(progressRef, {
            uid,
            points: currentPoints + pointsAwarded,
            completed: updatedCompleted,
            streak: newStreak,
            updatedAt: firestore_1.FieldValue.serverTimestamp(),
        }, { merge: true });
    });
    return {
        correct,
        pointsAwarded,
        explanation: secretData.explanation,
    };
});
/**
 * migrateGuestProgress: Called after linkWithCredential or Google login.
 * Takes array of { scenarioId, answer, createdAt } from guest IndexedDB.
 * Server validates each answer against scenarioSecrets and calculates score.
 * Writes attempts and progress. Repeated scenarios are counted once.
 */
exports.migrateGuestProgress = (0, https_1.onCall)({ enforceAppCheck: !isEmulator }, async (request) => {
    const uid = assertVerified(request);
    await enforceRateLimit(uid);
    const { attempts } = request.data ?? {};
    if (!Array.isArray(attempts)) {
        throw new https_1.HttpsError('invalid-argument', 'attempts має бути масивом');
    }
    console.log(`[migrateGuestProgress] User ${uid} migrating ${attempts.length} attempts`);
    if (attempts.length === 0) {
        return { success: true, totalPointsAwarded: 0, migratedCount: 0 };
    }
    // Extract unique scenarioIds
    const scenarioIds = Array.from(new Set(attempts
        .map((a) => a?.scenarioId)
        .filter((id) => typeof id === 'string' && id.trim().length > 0)));
    const scenarioDocs = await Promise.all(scenarioIds.map((id) => db.collection('scenarios').doc(id).get()));
    const secretDocs = await Promise.all(scenarioIds.map((id) => db.collection('scenarioSecrets').doc(id).get()));
    const scenarioMap = new Map();
    for (let i = 0; i < scenarioIds.length; i++) {
        const sDoc = scenarioDocs[i];
        const secDoc = secretDocs[i];
        if (sDoc.exists && secDoc.exists) {
            const sData = sDoc.data();
            const secData = secDoc.data();
            scenarioMap.set(scenarioIds[i], {
                type: sData.type,
                points: sData.points ?? 10,
                firstTryBonus: sData.firstTryBonus ?? 5,
                correctAnswer: secData.correctAnswer,
            });
        }
    }
    const outcome = (0, scoring_1.evaluateGuestMigration)(attempts, scenarioMap);
    const progressRef = db.collection('progress').doc(uid);
    await db.runTransaction(async (transaction) => {
        const progressSnap = await transaction.get(progressRef);
        const progressData = progressSnap.data() || {};
        const completedList = progressData.completed || [];
        const currentPoints = progressData.points || 0;
        const newCompleted = Array.from(new Set([...completedList, ...outcome.completedScenarioIds]));
        transaction.set(progressRef, {
            uid,
            points: currentPoints + outcome.totalPointsAwarded,
            completed: newCompleted,
            updatedAt: firestore_1.FieldValue.serverTimestamp(),
        }, { merge: true });
        // Write attempts
        for (const item of outcome.processedAttempts) {
            const attemptRef = db.collection('attempts').doc(`${uid}_${item.scenarioId}`);
            transaction.set(attemptRef, {
                uid,
                scenarioId: item.scenarioId,
                correct: item.correct,
                pointsAwarded: item.pointsAwarded,
                migratedFromGuest: true,
                createdAt: firestore_1.FieldValue.serverTimestamp(),
            }, { merge: true });
        }
    });
    return {
        success: true,
        totalPointsAwarded: outcome.totalPointsAwarded,
        migratedCount: outcome.completedScenarioIds.length,
    };
});
/**
 * setAdminRole: Only for admin.
 * Sets custom claim admin: true via Admin SDK, records in auditLogs.
 */
exports.setAdminRole = (0, https_1.onCall)({ enforceAppCheck: !isEmulator }, async (request) => {
    const callerUid = assertAuthenticatedAndAppCheck(request);
    await enforceRateLimit(callerUid);
    if (request.auth?.token.admin !== true) {
        throw new https_1.HttpsError('permission-denied', 'Потрібні права адміністратора');
    }
    const { uid: targetUid } = request.data ?? {};
    if (typeof targetUid !== 'string' || !targetUid.trim()) {
        throw new https_1.HttpsError('invalid-argument', 'uid обов\'язковий');
    }
    // Log without user email
    console.log(`[setAdminRole] Admin ${callerUid} granting admin role to ${targetUid}`);
    await auth.setCustomUserClaims(targetUid, { admin: true });
    await db.collection('auditLogs').add({
        action: 'setAdminRole',
        performedBy: callerUid,
        targetUid,
        timestamp: firestore_1.FieldValue.serverTimestamp(),
    });
    return { success: true };
});
/**
 * deleteAccount: Deletes progress, attempts, users, rateLimits and the auth user.
 * Records action in auditLogs without email.
 */
exports.deleteAccount = (0, https_1.onCall)({ enforceAppCheck: !isEmulator }, async (request) => {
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
        timestamp: firestore_1.FieldValue.serverTimestamp(),
    });
    // Delete user from Firebase Auth
    await auth.deleteUser(uid);
    return { success: true };
});
//# sourceMappingURL=index.js.map