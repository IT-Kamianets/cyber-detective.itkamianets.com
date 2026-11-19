#!/usr/bin/env node
/**
 * Seed Firestore emulator with initial scenarios.
 * Run after emulators are started:
 *   node scripts/seed-emulator.mjs
 *
 * Requires FIRESTORE_EMULATOR_HOST env var or uses default 127.0.0.1:8080.
 */

import { initializeApp } from 'firebase/app';
import {
  getFirestore,
  connectFirestoreEmulator,
  doc,
  setDoc,
} from 'firebase/firestore';

process.env['FIRESTORE_EMULATOR_HOST'] =
  process.env['FIRESTORE_EMULATOR_HOST'] ?? '127.0.0.1:8080';

const app = initializeApp({
  apiKey: 'demo-key',
  projectId: 'demo-cyber-detective',
});

const db = getFirestore(app);
connectFirestoreEmulator(db, '127.0.0.1', 8080);

const scenarios = [
  // ── Tier 1 ───────────────────────────────────────────────────────────────
  {
    id: 'phishing-bank-01',
    schemaVersion: 1,
    category: 'phishing',
    tier: 1,
    type: 'binary',
    title: { uk: 'Лист від банку', en: 'Bank email' },
    theory: {
      uk: 'Фішинг — це спроба зловмисника отримати ваші особисті дані, видаючи себе за довірену організацію.',
      en: 'Phishing is an attempt by an attacker to obtain your personal data by impersonating a trusted organization.',
    },
    description: {
      uk: 'Ви отримали лист нібито від вашого банку з проханням терміново підтвердити дані картки за посиланням. Відправник: support@privat24-secure.com. Безпечно чи небезпечно?',
      en: 'You received an email supposedly from your bank asking you to urgently confirm your card details via a link. Sender: support@privat24-secure.com. Safe or dangerous?',
    },
    content: {
      sender: 'support@privat24-secure.com',
      subject: 'Терміново: підтвердіть дані картки',
      body: 'Шановний клієнте, ваш рахунок буде заблоковано. Перейдіть за посиланням і підтвердіть дані протягом 24 годин.',
      link: 'privat24-secure.com/confirm',
    },
    points: 10,
    firstTryBonus: 5,
    references: [
      {
        title: 'ENISA: Phishing awareness',
        url: 'https://www.enisa.europa.eu/topics/cybersecurity-education/awareness-raising',
      },
    ],
    published: true,
  },
  {
    id: 'password-strength-01',
    schemaVersion: 1,
    category: 'passwords',
    tier: 1,
    type: 'quiz',
    title: { uk: 'Надійний пароль', en: 'Strong password' },
    theory: {
      uk: 'Надійний пароль містить щонайменше 12 символів, малі та великі літери, цифри та спецсимволи.',
      en: 'A strong password contains at least 12 characters, uppercase and lowercase letters, numbers and special characters.',
    },
    description: {
      uk: 'Який із паролів є найбільш надійним?',
      en: 'Which of these passwords is the most secure?',
    },
    content: {
      options: JSON.stringify([
        'password123',
        'Tr0ub4dor&3!xKz',
        'qwerty2024',
        '12345678',
      ]),
    },
    points: 10,
    firstTryBonus: 5,
    references: [
      {
        title: 'CISA: Choosing and protecting passwords',
        url: 'https://www.cisa.gov/secure-our-world/use-strong-passwords',
      },
    ],
    published: true,
  },
  {
    id: 'public-wifi-01',
    schemaVersion: 1,
    category: 'network',
    tier: 1,
    type: 'action',
    title: { uk: 'Публічний Wi-Fi', en: 'Public Wi-Fi' },
    theory: {
      uk: 'Публічні Wi-Fi мережі часто не шифруються, що дозволяє зловмисникам перехоплювати трафік.',
      en: 'Public Wi-Fi networks are often unencrypted, allowing attackers to intercept traffic.',
    },
    description: {
      uk: 'Ви у кафе і підключилися до мережі "Free_CafeWiFi". Вам треба зайти в онлайн-банк. Яка ваша дія?',
      en: 'You are at a café and connected to "Free_CafeWiFi". You need to access your online banking. What do you do?',
    },
    content: {
      actions: JSON.stringify([
        { id: 'go-ahead', label: { uk: 'Зайти в банк одразу', en: 'Log in to bank directly' } },
        {
          id: 'use-vpn',
          label: { uk: 'Увімкнути VPN і потім зайти', en: 'Enable VPN first, then log in' },
        },
        {
          id: 'mobile-data',
          label: { uk: 'Перейти на мобільний інтернет', en: 'Switch to mobile data' },
        },
        {
          id: 'do-nothing',
          label: { uk: 'Не заходити в банк у публічній мережі', en: 'Avoid banking on public Wi-Fi' },
        },
      ]),
    },
    points: 10,
    firstTryBonus: 5,
    references: [
      {
        title: 'CISA: Public Wi-Fi safety',
        url: 'https://www.cisa.gov/news-events/news/using-public-wifi-safely',
      },
    ],
    published: true,
  },

  // ── Tier 2 ───────────────────────────────────────────────────────────────
  {
    id: 'social-engineering-01',
    schemaVersion: 1,
    category: 'social-engineering',
    tier: 2,
    type: 'binary',
    title: { uk: 'Дзвінок з "банку"', en: 'Call from "bank"' },
    theory: {
      uk: 'Соціальна інженерія — маніпулювання людьми для отримання конфіденційної інформації.',
      en: 'Social engineering involves manipulating people to obtain confidential information.',
    },
    description: {
      uk: 'Вам зателефонував "оператор банку" і попросив продиктувати CVV-код вашої картки для "підтвердження особи". Це безпечно?',
      en: 'A "bank operator" called you and asked you to dictate your card CVV code for "identity verification". Is this safe?',
    },
    content: { caller: 'Unknown +38099xxxxxxx', request: 'CVV-код, строк дії картки' },
    points: 15,
    firstTryBonus: 7,
    references: [
      {
        title: 'ENISA: Social engineering',
        url: 'https://www.enisa.europa.eu/topics/incident-response/glossary/social-engineering',
      },
    ],
    published: true,
  },
  {
    id: 'two-factor-auth-01',
    schemaVersion: 1,
    category: 'passwords',
    tier: 2,
    type: 'quiz',
    title: { uk: 'Двофакторна автентифікація', en: 'Two-factor authentication' },
    theory: {
      uk: '2FA (двофакторна автентифікація) додає другий рівень захисту навіть якщо ваш пароль скомпрометовано.',
      en: '2FA (two-factor authentication) adds a second layer of protection even if your password is compromised.',
    },
    description: {
      uk: 'Які варіанти 2FA є найбільш надійними? (оберіть усі правильні)',
      en: 'Which 2FA options are the most secure? (select all that apply)',
    },
    content: {
      options: JSON.stringify([
        { uk: 'SMS з кодом', en: 'SMS code' },
        { uk: 'Застосунок-автентифікатор (TOTP)', en: 'Authenticator app (TOTP)' },
        { uk: 'Email з кодом', en: 'Email code' },
        { uk: 'Апаратний ключ (FIDO2/WebAuthn)', en: 'Hardware key (FIDO2/WebAuthn)' },
      ]),
      multiple: 'true',
    },
    points: 15,
    firstTryBonus: 7,
    references: [
      {
        title: 'CISA: More than a password',
        url: 'https://www.cisa.gov/MFA',
      },
    ],
    published: true,
  },
  {
    id: 'qr-code-01',
    schemaVersion: 1,
    category: 'phishing',
    tier: 2,
    type: 'action',
    title: { uk: 'QR-код у кафе', en: 'QR code at a café' },
    theory: {
      uk: 'QR-коди можуть вести на шкідливі сайти або запускати дії на вашому пристрої. Завжди перевіряйте URL після сканування.',
      en: 'QR codes can lead to malicious sites or trigger actions on your device. Always check the URL after scanning.',
    },
    description: {
      uk: 'Ви відсканували QR-код у кафе для перегляду меню. Браузер відкрив: http://cafe-menu.site/order?ref=wifi_promo. Що робите?',
      en: 'You scanned a QR code at a café to view the menu. Your browser opened: http://cafe-menu.site/order?ref=wifi_promo. What do you do?',
    },
    content: {
      url: 'http://cafe-menu.site/order?ref=wifi_promo',
      actions: JSON.stringify([
        { id: 'proceed', label: { uk: 'Продовжую, виглядає нормально', en: 'Proceed, looks fine' } },
        {
          id: 'check-url',
          label: { uk: 'Перевіряю URL і закриваю, якщо підозрілий', en: 'Check URL and close if suspicious' },
        },
        {
          id: 'install-app',
          label: { uk: 'Встановлюю запропонований застосунок', en: 'Install the suggested app' },
        },
      ]),
    },
    points: 15,
    firstTryBonus: 7,
    references: [
      {
        title: 'ENISA: QR code threats',
        url: 'https://www.enisa.europa.eu/news/enisa-news/enisa-publishes-cybersecurity-tips-for-the-holiday-season',
      },
    ],
    published: true,
  },

  // ── Tier 3 ───────────────────────────────────────────────────────────────
  {
    id: 'data-breach-01',
    schemaVersion: 1,
    category: 'data-privacy',
    tier: 3,
    type: 'action',
    title: { uk: 'Витік даних', en: 'Data breach' },
    theory: {
      uk: 'Якщо ваші дані потрапили у витік, слід негайно змінити пароль у сервісі і в усіх інших місцях, де використовується той самий пароль, а також увімкнути 2FA.',
      en: 'If your data was exposed in a breach, immediately change the password at the service and everywhere else you used the same password, and enable 2FA.',
    },
    description: {
      uk: 'Ви отримали лист від сервісу: "Ми виявили несанкціонований доступ до нашої бази даних. Можливо, ваш пароль скомпрометовано." Яка послідовність дій?',
      en: 'You received an email from a service: "We detected unauthorized access to our database. Your password may be compromised." What is the correct sequence of actions?',
    },
    content: {
      actions: JSON.stringify([
        {
          id: 'change-only',
          label: { uk: 'Змінюю пароль лише у цьому сервісі', en: 'Change password only in this service' },
        },
        {
          id: 'change-all-enable-2fa',
          label: {
            uk: 'Змінюю пароль скрізь де він використовувався + вмикаю 2FA',
            en: 'Change password everywhere it was used + enable 2FA',
          },
        },
        {
          id: 'ignore',
          label: { uk: 'Ігнорую — це, мабуть, фішинг', en: 'Ignore — it is probably phishing' },
        },
        {
          id: 'check-hibp',
          label: { uk: 'Перевіряю на haveibeenpwned.com і далі за ситуацією', en: 'Check haveibeenpwned.com and act accordingly' },
        },
      ]),
    },
    points: 20,
    firstTryBonus: 10,
    references: [
      {
        title: 'Have I Been Pwned',
        url: 'https://haveibeenpwned.com',
      },
      {
        title: 'CISA: Data breach response',
        url: 'https://www.cisa.gov/resources-tools/resources/data-breach-response-guide-business',
      },
    ],
    published: true,
  },
  {
    id: 'ransomware-01',
    schemaVersion: 1,
    category: 'malware',
    tier: 3,
    type: 'quiz',
    title: { uk: 'Вимагач (Ransomware)', en: 'Ransomware' },
    theory: {
      uk: 'Ransomware шифрує ваші файли і вимагає викуп. Регулярне резервне копіювання — найкращий захист.',
      en: 'Ransomware encrypts your files and demands a ransom. Regular backups are the best protection.',
    },
    description: {
      uk: 'Ваш комп\'ютер заражено ransomware. Файли зашифровано. Яка найкраща стратегія відновлення без сплати викупу?',
      en: 'Your computer is infected with ransomware. Files are encrypted. What is the best recovery strategy without paying the ransom?',
    },
    content: {
      options: JSON.stringify([
        { uk: 'Заплатити викуп — це найшвидше', en: 'Pay the ransom — it is the fastest option' },
        { uk: 'Відновити файли з резервної копії', en: 'Restore files from a backup' },
        { uk: 'Переформатувати диск і перевстановити ОС', en: 'Reformat the drive and reinstall the OS' },
        { uk: 'Використати дешифратор з nomoreransom.org', en: 'Use a decryptor from nomoreransom.org' },
      ]),
      multiple: 'true',
    },
    points: 20,
    firstTryBonus: 10,
    references: [
      {
        title: 'No More Ransom',
        url: 'https://www.nomoreransom.org',
      },
      {
        title: 'ENISA: Ransomware',
        url: 'https://www.enisa.europa.eu/topics/incident-response/ransomware',
      },
    ],
    published: true,
  },
];

const secrets = [
  { id: 'phishing-bank-01', correctAnswer: 'dangerous', explanation: { uk: 'Справжній PrivatBank ніколи не просить дані картки через email. Домен відправника "privat24-secure.com" — не офіційний домен ПриватБанку (privatbank.ua).', en: 'The real PrivatBank never asks for card details by email. The sender domain "privat24-secure.com" is not PrivatBank\'s official domain (privatbank.ua).' } },
  { id: 'password-strength-01', correctAnswer: [1], explanation: { uk: '"Tr0ub4dor&3!xKz" — 16 символів з літерами, цифрами та спецсимволами. Найбільш надійний варіант.', en: '"Tr0ub4dor&3!xKz" — 16 characters with letters, numbers and special characters. The strongest option.' } },
  { id: 'public-wifi-01', correctAnswer: 'do-nothing', explanation: { uk: 'Найбезпечніший варіант — взагалі не заходити в онлайн-банк через публічний Wi-Fi. Мобільний інтернет — хороша альтернатива. VPN частково захищає, але не всі VPN надійні.', en: 'The safest option is to avoid online banking on public Wi-Fi altogether. Mobile data is a good alternative. VPN partially protects, but not all VPNs are trustworthy.' } },
  { id: 'social-engineering-01', correctAnswer: 'dangerous', explanation: { uk: 'Банк НІКОЛИ не запитує CVV-код по телефону. Це класична схема шахраїв. Завжди кладіть трубку і телефонуйте на офіційний номер банку.', en: 'A bank NEVER asks for your CVV over the phone. This is a classic fraud scheme. Always hang up and call the bank\'s official number.' } },
  { id: 'two-factor-auth-01', correctAnswer: [1, 3], explanation: { uk: 'Застосунки-автентифікатори (TOTP) і апаратні ключі (FIDO2) є найбільш надійними. SMS і email вразливі до SIM-swap атак і перехоплення.', en: 'Authenticator apps (TOTP) and hardware keys (FIDO2) are the most secure. SMS and email are vulnerable to SIM-swap attacks and interception.' } },
  { id: 'qr-code-01', correctAnswer: 'check-url', explanation: { uk: 'Завжди перевіряйте URL після сканування. HTTP (не HTTPS) — тривожний сигнал. Ніколи не встановлюйте застосунки з QR-кодів у публічних місцях.', en: 'Always check the URL after scanning. HTTP (not HTTPS) is a red flag. Never install apps from QR codes in public places.' } },
  { id: 'data-breach-01', correctAnswer: 'change-all-enable-2fa', explanation: { uk: 'Слід змінити пароль у сервісі та всюди, де ви використовували той самий пароль, і увімкнути 2FA. Перевірка на HIBP — корисний додатковий крок.', en: 'Change the password at the service and everywhere else you used the same password, and enable 2FA. Checking HIBP is a useful additional step.' } },
  { id: 'ransomware-01', correctAnswer: [1, 2, 3], explanation: { uk: 'Платити викуп — не рекомендується (не гарантує відновлення). Резервна копія, перевстановлення ОС і дешифратор з nomoreransom.org — правильні стратегії.', en: 'Paying the ransom is not recommended (no guarantee of recovery). Backup restoration, OS reinstall, and a decryptor from nomoreransom.org are the correct strategies.' } },
];

async function seed() {
  console.log('🌱 Seeding Firestore emulator...');
  for (const scenario of scenarios) {
    const { id, ...data } = scenario;
    await setDoc(doc(db, 'scenarios', id), { ...data, createdAt: new Date().toISOString() });
    console.log(`  ✅ scenarios/${id}`);
  }
  for (const secret of secrets) {
    const { id, ...data } = secret;
    await setDoc(doc(db, 'scenarioSecrets', id), data);
    console.log(`  🔒 scenarioSecrets/${id}`);
  }
  console.log('✅ Seeding complete.');
  process.exit(0);
}

seed().catch((err) => {
  console.error('❌ Seeding failed:', err);
  process.exit(1);
});
