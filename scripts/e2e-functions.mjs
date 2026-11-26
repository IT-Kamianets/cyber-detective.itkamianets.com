#!/usr/bin/env node
/**
 * End-to-end integration test for Cloud Functions against Firebase emulators.
 *
 * Prerequisites (all in separate terminals):
 *   Terminal 1: firebase emulators:start --only auth,firestore,functions
 *   Terminal 2: FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 node scripts/seed-emulator.mjs
 *   Terminal 3: FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 FUNCTIONS_EMULATOR_HOST=127.0.0.1:5001 node scripts/e2e-functions.mjs
 */

// ─── Env validation ───────────────────────────────────────────────────────────
const FIRESTORE_HOST = process.env.FIRESTORE_EMULATOR_HOST;
const AUTH_HOST = process.env.FIREBASE_AUTH_EMULATOR_HOST;
const FUNCTIONS_HOST = process.env.FUNCTIONS_EMULATOR_HOST;

if (!FIRESTORE_HOST || !AUTH_HOST || !FUNCTIONS_HOST) {
  console.error('❌ Missing required env variables:');
  if (!FIRESTORE_HOST) console.error('  FIRESTORE_EMULATOR_HOST (e.g. 127.0.0.1:8080)');
  if (!AUTH_HOST) console.error('  FIREBASE_AUTH_EMULATOR_HOST (e.g. 127.0.0.1:9099)');
  if (!FUNCTIONS_HOST) console.error('  FUNCTIONS_EMULATOR_HOST (e.g. 127.0.0.1:5001)');
  process.exit(1);
}

const PROJECT_ID = 'demo-cyber-detective';
const REGION = 'europe-west1';
const FAKE_API_KEY = 'fake-api-key';

const AUTH_BASE = `http://${AUTH_HOST}`;
const FUNCTIONS_BASE = `http://${FUNCTIONS_HOST}/${PROJECT_ID}/${REGION}`;
const FIRESTORE_BASE = `http://${FIRESTORE_HOST}/v1/projects/${PROJECT_ID}/databases/(default)/documents`;

// ─── Helpers ─────────────────────────────────────────────────────────────────

let passed = 0;
let failed = 0;
const results = [];

function pass(label) {
  console.log(`  ✅ PASS: ${label}`);
  results.push({ label, status: 'PASS' });
  passed++;
}

function fail(label, reason) {
  console.error(`  ❌ FAIL: ${label}`);
  console.error(`     Reason: ${reason}`);
  results.push({ label, status: 'FAIL', reason });
  failed++;
}

/**
 * Sign up an anonymous user via Auth emulator REST API.
 * Returns { idToken, uid }
 */
async function signUpAnonymous() {
  const res = await fetch(
    `${AUTH_BASE}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=${FAKE_API_KEY}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ returnSecureToken: true }),
    }
  );
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`signUpAnonymous failed ${res.status}: ${body}`);
  }
  const data = await res.json();
  return { idToken: data.idToken, uid: data.localId };
}

/**
 * Create an email/password user with email_verified=true via Auth emulator REST API.
 * Returns { idToken, uid }
 */
async function signUpVerified(email, password) {
  // 1. Create account
  const createRes = await fetch(
    `${AUTH_BASE}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=${FAKE_API_KEY}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, returnSecureToken: true }),
    }
  );
  if (!createRes.ok) {
    const body = await createRes.text();
    throw new Error(`signUpVerified create failed ${createRes.status}: ${body}`);
  }
  const createData = await createRes.json();
  const uid = createData.localId;

  // 2. Force email verification via emulator admin REST API
  const updateRes = await fetch(
    `${AUTH_BASE}/identitytoolkit.googleapis.com/v1/accounts:update?key=${FAKE_API_KEY}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        idToken: createData.idToken,
        emailVerified: true,
        returnSecureToken: true,
      }),
    }
  );
  if (!updateRes.ok) {
    const body = await updateRes.text();
    throw new Error(`signUpVerified verify failed ${updateRes.status}: ${body}`);
  }
  const updateData = await updateRes.json();
  return { idToken: updateData.idToken, uid };
}

/**
 * Call a Firebase callable Cloud Function via HTTP.
 * Returns { data } on success, throws { code, message } on HttpsError.
 */
async function callFunction(functionName, data, idToken) {
  const url = `${FUNCTIONS_BASE}/${functionName}`;
  const headers = { 'Content-Type': 'application/json' };
  if (idToken) {
    headers['Authorization'] = `Bearer ${idToken}`;
  }

  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify({ data }),
  });

  const body = await res.json();

  if (!res.ok) {
    // Callable functions return { error: { status, message } } on failure
    const err = body?.error || {};
    const error = new Error(err.message || `HTTP ${res.status}`);
    error.code = (err.status || '').toLowerCase().replace(/_/g, '-');
    error.httpStatus = res.status;
    throw error;
  }

  return body; // { result: ... }
}

/**
 * Read a Firestore document via REST API (using Admin-level emulator access, no auth required from emulator).
 */
async function getFirestoreDoc(path) {
  const url = `${FIRESTORE_BASE}/${path}`;
  const res = await fetch(url);
  if (res.status === 404) return null;
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Firestore GET ${path} failed ${res.status}: ${body}`);
  }
  const doc = await res.json();
  if (!doc.fields) return null;

  // Flatten Firestore REST document fields
  function extractValue(v) {
    if ('stringValue' in v) return v.stringValue;
    if ('integerValue' in v) return Number(v.integerValue);
    if ('doubleValue' in v) return v.doubleValue;
    if ('booleanValue' in v) return v.booleanValue;
    if ('nullValue' in v) return null;
    if ('arrayValue' in v) return (v.arrayValue.values || []).map(extractValue);
    if ('mapValue' in v) {
      const obj = {};
      for (const [k, fv] of Object.entries(v.mapValue.fields || {})) {
        obj[k] = extractValue(fv);
      }
      return obj;
    }
    if ('timestampValue' in v) return v.timestampValue;
    return v;
  }

  const result = {};
  for (const [k, v] of Object.entries(doc.fields)) {
    result[k] = extractValue(v);
  }
  return result;
}

// ─── Tests ────────────────────────────────────────────────────────────────────

async function runTests() {
  console.log('\n══════════════════════════════════════════════════════');
  console.log('  Cyber Detective — Cloud Functions E2E Test');
  console.log('══════════════════════════════════════════════════════\n');

  // ── Setup: anonymous user ─────────────────────────────────────────────────
  console.log('▶ Setup: creating anonymous user...');
  let anonToken, anonUid;
  try {
    ({ idToken: anonToken, uid: anonUid } = await signUpAnonymous());
    console.log(`  Anonymous UID: ${anonUid}\n`);
  } catch (err) {
    console.error('  ❌ Fatal: could not create anonymous user:', err.message);
    process.exit(1);
  }

  // ── a. checkAnswer correct ────────────────────────────────────────────────
  console.log('▶ [a] checkAnswer("phishing-bank-01", "dangerous") — expect correct: true');
  try {
    const res = await callFunction('checkAnswer', { scenarioId: 'phishing-bank-01', answer: 'dangerous' }, anonToken);
    const result = res.result ?? res;
    if (result.correct !== true) {
      fail('a', `correct = ${result.correct}, expected true`);
    } else if ('correctAnswer' in result) {
      fail('a', 'Response unexpectedly contains "correctAnswer" field');
    } else {
      pass('a');
    }
  } catch (err) {
    fail('a', err.message);
  }

  // ── b. checkAnswer wrong answer ───────────────────────────────────────────
  console.log('\n▶ [b] checkAnswer("phishing-bank-01", "safe") — expect correct: false');
  try {
    const res = await callFunction('checkAnswer', { scenarioId: 'phishing-bank-01', answer: 'safe' }, anonToken);
    const result = res.result ?? res;
    if (result.correct !== false) {
      fail('b', `correct = ${result.correct}, expected false`);
    } else {
      pass('b');
    }
  } catch (err) {
    fail('b', err.message);
  }

  // ── c. checkAnswer wrong type ─────────────────────────────────────────────
  console.log('\n▶ [c] checkAnswer with quiz answer for binary scenario — expect invalid-argument');
  try {
    const res = await callFunction('checkAnswer', { scenarioId: 'phishing-bank-01', answer: [0, 1] }, anonToken);
    fail('c', `Expected error but got result: ${JSON.stringify(res)}`);
  } catch (err) {
    if (err.code === 'invalid-argument') {
      pass('c');
    } else {
      fail('c', `Wrong error code "${err.code}", expected "invalid-argument". Message: ${err.message}`);
    }
  }

  // ── d. submitAnswer as anonymous — expect permission-denied ───────────────
  console.log('\n▶ [d] submitAnswer as anonymous — expect permission-denied');
  try {
    const res = await callFunction('submitAnswer', { scenarioId: 'phishing-bank-01', answer: 'dangerous' }, anonToken);
    fail('d', `Expected error but got result: ${JSON.stringify(res)}`);
  } catch (err) {
    if (err.code === 'permission-denied') {
      pass('d');
    } else {
      fail('d', `Wrong error code "${err.code}", expected "permission-denied". Message: ${err.message}`);
    }
  }

  // ── Setup: verified user ──────────────────────────────────────────────────
  const ts = Date.now();
  const verifiedEmail = `testuser-${ts}@cyber-detective.test`;
  console.log(`\n▶ Setup: creating verified user (${verifiedEmail})...`);
  let verifiedToken, verifiedUid;
  try {
    ({ idToken: verifiedToken, uid: verifiedUid } = await signUpVerified(verifiedEmail, 'Password123!'));
    console.log(`  Verified UID: ${verifiedUid}\n`);
  } catch (err) {
    console.error('  ❌ Fatal: could not create verified user:', err.message);
    process.exit(1);
  }

  // ── e. submitAnswer as verified, first try ────────────────────────────────
  console.log('▶ [e] submitAnswer as verified user (first try) — expect pointsAwarded > 0');
  let firstPoints = 0;
  try {
    const res = await callFunction('submitAnswer', { scenarioId: 'phishing-bank-01', answer: 'dangerous' }, verifiedToken);
    const result = res.result ?? res;

    if (typeof result.pointsAwarded !== 'number' || result.pointsAwarded <= 0) {
      fail('e', `pointsAwarded = ${result.pointsAwarded}, expected > 0`);
    } else {
      firstPoints = result.pointsAwarded;

      // Verify Firestore documents
      await new Promise(r => setTimeout(r, 300)); // small wait for writes
      const progress = await getFirestoreDoc(`progress/${verifiedUid}`);
      const attempt = await getFirestoreDoc(`attempts/${verifiedUid}_phishing-bank-01`);

      if (!progress) {
        fail('e', 'progress document not found in Firestore');
      } else if (typeof progress.points !== 'number' || progress.points <= 0) {
        fail('e', `progress.points = ${progress.points}, expected > 0`);
      } else if (!attempt) {
        fail('e', 'attempt document not found in Firestore');
      } else {
        pass('e');
        console.log(`     pointsAwarded=${result.pointsAwarded}, progress.points=${progress.points}`);
      }
    }
  } catch (err) {
    fail('e', err.message);
  }

  // ── f. submitAnswer repeated ──────────────────────────────────────────────
  console.log('\n▶ [f] submitAnswer repeated for same scenario — expect pointsAwarded === 0');
  try {
    const progressBefore = await getFirestoreDoc(`progress/${verifiedUid}`);
    const pointsBefore = progressBefore?.points ?? 0;

    const res = await callFunction('submitAnswer', { scenarioId: 'phishing-bank-01', answer: 'dangerous' }, verifiedToken);
    const result = res.result ?? res;

    await new Promise(r => setTimeout(r, 300));
    const progressAfter = await getFirestoreDoc(`progress/${verifiedUid}`);
    const pointsAfter = progressAfter?.points ?? 0;

    if (result.pointsAwarded !== 0) {
      fail('f', `pointsAwarded = ${result.pointsAwarded}, expected 0`);
    } else if (pointsAfter !== pointsBefore) {
      fail('f', `progress.points changed from ${pointsBefore} to ${pointsAfter}, expected no change`);
    } else {
      pass('f');
      console.log(`     pointsAwarded=0, progress.points unchanged at ${pointsAfter}`);
    }
  } catch (err) {
    fail('f', err.message);
  }

  // ── Setup: second verified user for migrate tests ─────────────────────────
  const ts2 = Date.now();
  const migrateEmail = `migrate-${ts2}@cyber-detective.test`;
  console.log(`\n▶ Setup: creating second verified user for migration tests (${migrateEmail})...`);
  let migrateToken, migrateUid;
  try {
    ({ idToken: migrateToken, uid: migrateUid } = await signUpVerified(migrateEmail, 'Password123!'));
    console.log(`  Migrate UID: ${migrateUid}\n`);
  } catch (err) {
    console.error('  ❌ Fatal: could not create migration user:', err.message);
    process.exit(1);
  }

  // ── g. migrateGuestProgress correct scoring ───────────────────────────────
  console.log('▶ [g] migrateGuestProgress — points = scenario.points + firstTryBonus; client "points" field ignored');
  try {
    // First fetch scenario points from Firestore (via REST, no auth needed from emulator)
    const scenarioDoc = await getFirestoreDoc('scenarios/password-strength-01');
    if (!scenarioDoc) {
      fail('g', 'password-strength-01 not found in Firestore — run seed first');
    } else {
      const expectedPoints = scenarioDoc.points + scenarioDoc.firstTryBonus;

      const attempts = [
        {
          scenarioId: 'password-strength-01',
          answer: scenarioDoc.type === 'quiz' ? [1] : 'dangerous', // will be validated by server
          createdAt: Date.now(),
          points: 9999, // Client-supplied value — must be ignored
        },
      ];

      const res = await callFunction('migrateGuestProgress', { attempts }, migrateToken);
      const result = res.result ?? res;

      await new Promise(r => setTimeout(r, 300));
      const progress = await getFirestoreDoc(`progress/${migrateUid}`);
      const actualPoints = progress?.points ?? 0;

      if (actualPoints === 9999) {
        fail('g', 'Client-supplied points: 9999 was used — server must ignore client points');
      } else if (actualPoints !== expectedPoints) {
        // Could also be 0 if answer is wrong for this scenario
        // Provide informative message
        fail('g', `progress.points = ${actualPoints}, expected ${expectedPoints}. ` +
          `(scenario type=${scenarioDoc.type}, correct=${JSON.stringify(scenarioDoc.correctAnswer ?? '(in secrets)')})`);
      } else {
        pass('g');
        console.log(`     points = ${actualPoints} = ${scenarioDoc.points} + ${scenarioDoc.firstTryBonus} (bonus), 9999 ignored`);
      }
    }
  } catch (err) {
    fail('g', err.message);
  }

  // ── h. migrateGuestProgress duplicate ────────────────────────────────────
  console.log('\n▶ [h] migrateGuestProgress same scenario twice — counted once');
  try {
    // Setup: third verified user fresh for clean state
    const ts3 = Date.now();
    const dupeEmail = `dupe-${ts3}@cyber-detective.test`;
    const { idToken: dupeToken, uid: dupeUid } = await signUpVerified(dupeEmail, 'Password123!');

    const scenarioDoc = await getFirestoreDoc('scenarios/password-strength-01');
    const correctAnswerRes = await fetch(`${FIRESTORE_BASE}/scenarioSecrets/password-strength-01`);
    const secretBody = await correctAnswerRes.json();

    // Extract correctAnswer from Firestore REST response
    let correctAnswer;
    const caField = secretBody?.fields?.correctAnswer;
    if (caField) {
      if ('stringValue' in caField) correctAnswer = caField.stringValue;
      else if ('arrayValue' in caField) {
        correctAnswer = (caField.arrayValue.values || []).map(v => Number(v.integerValue ?? v.doubleValue));
      }
    }

    const answer = scenarioDoc?.type === 'quiz' ? correctAnswer : correctAnswer;
    const attempts = [
      { scenarioId: 'password-strength-01', answer, createdAt: Date.now() },
      { scenarioId: 'password-strength-01', answer, createdAt: Date.now() }, // duplicate
    ];

    const res = await callFunction('migrateGuestProgress', { attempts }, dupeToken);
    const result = res.result ?? res;

    await new Promise(r => setTimeout(r, 300));
    const progress = await getFirestoreDoc(`progress/${dupeUid}`);
    const actualPoints = progress?.points ?? 0;

    const expectedOnce = (scenarioDoc?.points ?? 10) + (scenarioDoc?.firstTryBonus ?? 5);

    // Points must equal exactly one award (not doubled)
    if (actualPoints === expectedOnce) {
      pass('h');
      console.log(`     points = ${actualPoints} (single award, duplicate ignored)`);
    } else if (actualPoints === expectedOnce * 2) {
      fail('h', `points = ${actualPoints}, expected ${expectedOnce} (counted twice instead of once)`);
    } else {
      fail('h', `points = ${actualPoints}, expected ${expectedOnce}`);
    }
  } catch (err) {
    fail('h', err.message);
  }

  // ─── Summary ──────────────────────────────────────────────────────────────
  console.log('\n══════════════════════════════════════════════════════');
  console.log('  Results Summary');
  console.log('══════════════════════════════════════════════════════');
  for (const r of results) {
    const icon = r.status === 'PASS' ? '✅' : '❌';
    console.log(`  ${icon} [${r.label.substring(0, 1)}] ${r.label}`);
    if (r.reason) console.log(`       └─ ${r.reason}`);
  }
  console.log(`\n  Total: ${passed} passed, ${failed} failed`);
  console.log('══════════════════════════════════════════════════════\n');

  process.exit(failed > 0 ? 1 : 0);
}

runTests().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
