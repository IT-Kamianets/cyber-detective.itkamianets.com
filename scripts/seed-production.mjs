#!/usr/bin/env node
/**
 * Seed production Firestore database with initial scenarios and secrets.
 *
 * Requires:
 *   GOOGLE_APPLICATION_CREDENTIALS=<path to service account JSON>
 *   CONFIRM_PRODUCTION_SEED=yes
 *   FIRESTORE_EMULATOR_HOST must NOT be set.
 */

import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';
import { scenarios, secrets } from './data/scenarios.mjs';

if (!process.env['GOOGLE_APPLICATION_CREDENTIALS']) {
  console.error('Error: GOOGLE_APPLICATION_CREDENTIALS environment variable is required.');
  process.exit(1);
}

if (process.env['CONFIRM_PRODUCTION_SEED'] !== 'yes') {
  console.error('Error: CONFIRM_PRODUCTION_SEED=yes must be set to seed production Firestore.');
  process.exit(1);
}

if (process.env['FIRESTORE_EMULATOR_HOST']) {
  console.error('Error: FIRESTORE_EMULATOR_HOST must NOT be set when running production seed.');
  process.exit(1);
}

const app = initializeApp({
  credential: applicationDefault(),
  projectId: 'cyber-detective-92a6d',
});

const db = getFirestore(app);

async function seedProduction() {
  for (const scenario of scenarios) {
    const { id, ...data } = scenario;
    await db.collection('scenarios').doc(id).set(
      { ...data, createdAt: Timestamp.now() },
      { merge: true }
    );
    console.log(`scenarios/${id}`);
  }

  for (const secret of secrets) {
    const { id, ...data } = secret;
    await db.collection('scenarioSecrets').doc(id).set(data, { merge: true });
    console.log(`scenarioSecrets/${id}`);
  }

  process.exit(0);
}

seedProduction().catch((err) => {
  console.error('Production seeding failed:', err?.message || err);
  process.exit(1);
});
