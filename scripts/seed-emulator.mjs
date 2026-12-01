#!/usr/bin/env node
/**
 * Seed Firestore emulator with initial scenarios.
 * Run after emulators are started:
 *   node scripts/seed-emulator.mjs
 *
 * Requires FIRESTORE_EMULATOR_HOST env var.
 */

import { initializeApp } from 'firebase-admin/app';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';
import { scenarios, secrets } from './data/scenarios.mjs';

if (!process.env['FIRESTORE_EMULATOR_HOST']) {
  console.error('FIRESTORE_EMULATOR_HOST must be set before seeding.');
  process.exit(1);
}

const app = initializeApp({
  projectId: 'demo-cyber-detective',
});

const db = getFirestore(app);

async function seed() {
  console.log('🌱 Seeding Firestore emulator...');
  for (const scenario of scenarios) {
    const { id, ...data } = scenario;
    await db.collection('scenarios').doc(id).set({ ...data, createdAt: Timestamp.now() });
    console.log(`  ✅ scenarios/${id}`);
  }
  for (const secret of secrets) {
    const { id, ...data } = secret;
    await db.collection('scenarioSecrets').doc(id).set(data);
    console.log(`  🔒 scenarioSecrets/${id}`);
  }
  console.log('✅ Seeding complete.');
  process.exit(0);
}

seed().catch((err) => {
  console.error('❌ Seeding failed:', err);
  process.exit(1);
});
