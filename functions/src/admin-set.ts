import * as admin from 'firebase-admin';

async function main(): Promise<void> {
  if (!process.env.FIREBASE_AUTH_EMULATOR_HOST) {
    console.error('Помилка: Цей скрипт дозволено запускати лише з увімкненим емулятором (FIREBASE_AUTH_EMULATOR_HOST).');
    process.exit(1);
  }

  const email = process.argv[2];
  if (!email) {
    console.error('Використання: npm run admin:set -- <email>');
    process.exit(1);
  }

  if (!admin.apps.length) {
    admin.initializeApp({ projectId: 'demo-cyber-detective' });
  }

  try {
    const user = await admin.auth().getUserByEmail(email);
    await admin.auth().setCustomUserClaims(user.uid, { admin: true });
    console.log(`✅ Права адміністратора (admin: true) успішно надано користувачу ${user.uid} (${email})`);
    process.exit(0);
  } catch (err: unknown) {
    const message = (err as Error)?.message || String(err);
    console.error(`❌ Не вдалося надати права адміністратора для ${email}:`, message);
    process.exit(1);
  }
}

main();
