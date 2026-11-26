/**
 * Pure scoring and validation functions for Cyber Detective.
 * Independent of Firebase SDKs to allow fast and isolated unit testing.
 */

export type ScenarioType = 'binary' | 'quiz' | 'action';

export interface ScenarioDefinition {
  type: ScenarioType;
  points: number;
  firstTryBonus: number;
}

export interface ScenarioSecretDefinition {
  correctAnswer: unknown;
  explanation: unknown;
}

/**
 * Validates whether the answer matches the expected type for the scenario:
 * - binary: "dangerous" | "safe"
 * - quiz: array of numbers (option indices)
 * - action: non-empty string (action id)
 */
export function validateAnswerType(type: ScenarioType, answer: unknown): boolean {
  if (type === 'binary') {
    return answer === 'dangerous' || answer === 'safe';
  }
  if (type === 'quiz') {
    return (
      Array.isArray(answer) &&
      answer.length > 0 &&
      answer.every((item) => typeof item === 'number' && Number.isInteger(item) && item >= 0)
    );
  }
  if (type === 'action') {
    return typeof answer === 'string' && answer.trim().length > 0;
  }
  return false;
}

/**
 * Compares the user answer with correctAnswer.
 * - binary: string equality
 * - quiz: set comparison (order independent)
 * - action: string equality
 * Throws an Error if answer type is invalid for the scenario type.
 */
export function isAnswerCorrect(
  type: ScenarioType,
  answer: unknown,
  correctAnswer: unknown
): boolean {
  if (!validateAnswerType(type, answer)) {
    throw new Error('invalid-argument: Invalid answer type for scenario type ' + type);
  }

  if (type === 'binary' || type === 'action') {
    return answer === correctAnswer;
  }

  if (type === 'quiz') {
    if (!Array.isArray(correctAnswer) || !Array.isArray(answer)) {
      return false;
    }
    if (answer.length !== correctAnswer.length) {
      return false;
    }
    const sortedAnswer = [...answer].sort((a, b) => a - b);
    const sortedCorrect = [...correctAnswer].sort((a, b) => a - b);
    return sortedAnswer.every((val, idx) => val === sortedCorrect[idx]);
  }

  return false;
}

export interface ScoreCalculationInput {
  isCorrect: boolean;
  isFirstTry: boolean;
  isAlreadyCompleted: boolean;
  points: number;
  firstTryBonus: number;
}

/**
 * Calculates score awarded for an attempt:
 * - Incorrect: 0
 * - Already completed scenario (repeated): 0
 * - Correct first try: points + firstTryBonus
 * - Correct subsequent try (if not completed before): points
 */
export function calculateScore(input: ScoreCalculationInput): number {
  if (!input.isCorrect) {
    return 0;
  }
  if (input.isAlreadyCompleted) {
    return 0;
  }
  if (input.isFirstTry) {
    return input.points + input.firstTryBonus;
  }
  return input.points;
}

export interface GuestAttemptItem {
  scenarioId: string;
  answer: unknown;
  createdAt?: unknown;
}

export interface MigrationScenarioData {
  type: ScenarioType;
  points: number;
  firstTryBonus: number;
  correctAnswer: unknown;
}

export interface MigrationOutcome {
  totalPointsAwarded: number;
  completedScenarioIds: string[];
  processedAttempts: Array<{
    scenarioId: string;
    correct: boolean;
    pointsAwarded: number;
  }>;
}

/**
 * Pure evaluation for guest progress migration.
 * Ensures a scenario credited twice is counted only once.
 */
export function evaluateGuestMigration(
  attempts: GuestAttemptItem[],
  scenarioMap: Map<string, MigrationScenarioData>
): MigrationOutcome {
  let totalPointsAwarded = 0;
  const completedScenarioIds: string[] = [];
  const processedAttempts: MigrationOutcome['processedAttempts'] = [];
  const creditedScenarios = new Set<string>();

  for (const attempt of attempts) {
    const { scenarioId, answer } = attempt;
    const scenario = scenarioMap.get(scenarioId);

    if (!scenario) {
      continue;
    }

    const isAlreadyCompleted = creditedScenarios.has(scenarioId);
    let correct = false;

    try {
      correct = isAnswerCorrect(scenario.type, answer, scenario.correctAnswer);
    } catch {
      correct = false;
    }

    const pointsAwarded = calculateScore({
      isCorrect: correct,
      isFirstTry: !isAlreadyCompleted,
      isAlreadyCompleted,
      points: scenario.points,
      firstTryBonus: scenario.firstTryBonus,
    });

    if (correct && !isAlreadyCompleted) {
      creditedScenarios.add(scenarioId);
      completedScenarioIds.push(scenarioId);
      totalPointsAwarded += pointsAwarded;
    }

    processedAttempts.push({
      scenarioId,
      correct,
      pointsAwarded,
    });
  }

  return {
    totalPointsAwarded,
    completedScenarioIds,
    processedAttempts,
  };
}
