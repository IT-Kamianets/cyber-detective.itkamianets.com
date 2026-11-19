/** Localized text dictionary: { uk: '...', en: '...' } */
export type LocalizedText = { uk: string; en?: string } | { uk?: string; en: string };

/** Scenario published in Firestore `scenarios/{id}` */
export interface Scenario {
  id: string;
  schemaVersion: number;
  category: string;
  tier: 1 | 2 | 3;
  type: 'binary' | 'quiz' | 'action';
  title: LocalizedText;
  theory?: LocalizedText;
  description: LocalizedText;
  image?: { storagePath: string; alt: LocalizedText };
  content?: Record<string, string>;
  points: number;
  firstTryBonus: number;
  references?: { title: string; url: string }[];
  published: boolean;
  createdAt: unknown; // Firestore Timestamp or string
}

/** Secret document in `scenarioSecrets/{id}` — never read by client */
export interface ScenarioSecret {
  correctAnswer: string | string[];
  explanation: LocalizedText;
}

/** User profile document in `users/{uid}` */
export interface UserProfile {
  uid: string;
  email: string;
  nickname?: string;
  language?: string;
  theme?: string;
  avatar?: string;
  createdAt?: unknown;
  role?: string;
  points?: number;
}

/** Progress document in `progress/{uid}` */
export interface Progress {
  uid: string;
  points: number;
  tier: number;
  streak: number;
  badges: string[];
  completedScenarios: string[];
}

/** Attempt document in `attempts/{id}` */
export interface Attempt {
  uid: string;
  scenarioId: string;
  answer: string | string[];
  isCorrect: boolean;
  isFirstTry: boolean;
  pointsAwarded: number;
  createdAt: unknown;
}

/** Guest attempt stored in IndexedDB */
export interface GuestAttempt {
  scenarioId: string;
  answer: string | string[];
  correct: boolean;
  firstTry: boolean;
  points: number; // local display only
  createdAt: number; // Date.now()
}
