import { describe, it, expect } from 'vitest';
import {
  calculateScore,
  isAnswerCorrect,
  validateAnswerType,
  evaluateGuestMigration,
  MigrationScenarioData,
} from '../src/scoring';

describe('Scoring & Validation Logic (scoring.ts)', () => {
  it('правильна перша відповідь: points + firstTryBonus', () => {
    const score = calculateScore({
      isCorrect: true,
      isFirstTry: true,
      isAlreadyCompleted: false,
      points: 10,
      firstTryBonus: 5,
    });
    expect(score).toBe(15);
  });

  it('правильна повторна: 0', () => {
    const score = calculateScore({
      isCorrect: true,
      isFirstTry: false,
      isAlreadyCompleted: true,
      points: 10,
      firstTryBonus: 5,
    });
    expect(score).toBe(0);
  });

  it('неправильна: 0', () => {
    const score = calculateScore({
      isCorrect: false,
      isFirstTry: true,
      isAlreadyCompleted: false,
      points: 10,
      firstTryBonus: 5,
    });
    expect(score).toBe(0);
  });

  describe('quiz без урахування порядку', () => {
    it('повинен вважати правильною відповідь quiz незалежно від порядку елементів', () => {
      expect(isAnswerCorrect('quiz', [1, 3], [3, 1])).toBe(true);
      expect(isAnswerCorrect('quiz', [0, 2, 4], [4, 0, 2])).toBe(true);
      expect(isAnswerCorrect('quiz', [1, 2], [1, 3])).toBe(false);
      expect(isAnswerCorrect('quiz', [1], [1, 2])).toBe(false);
    });
  });

  describe('неправильний тип відповіді відхиляється', () => {
    it('binary приймає лише "dangerous" або "safe"', () => {
      expect(validateAnswerType('binary', 'dangerous')).toBe(true);
      expect(validateAnswerType('binary', 'safe')).toBe(true);
      expect(validateAnswerType('binary', 'other')).toBe(false);
      expect(validateAnswerType('binary', 123)).toBe(false);
      expect(validateAnswerType('binary', ['safe'])).toBe(false);
      expect(() => isAnswerCorrect('binary', 'invalid', 'safe')).toThrow();
    });

    it('quiz приймає лише непорожній масив чисел', () => {
      expect(validateAnswerType('quiz', [0])).toBe(true);
      expect(validateAnswerType('quiz', [0, 1])).toBe(true);
      expect(validateAnswerType('quiz', [])).toBe(false);
      expect(validateAnswerType('quiz', '0')).toBe(false);
      expect(validateAnswerType('quiz', ['0'])).toBe(false);
      expect(() => isAnswerCorrect('quiz', '0', [0])).toThrow();
    });

    it('action приймає лише непорожній рядок', () => {
      expect(validateAnswerType('action', 'change-password')).toBe(true);
      expect(validateAnswerType('action', '')).toBe(false);
      expect(validateAnswerType('action', '   ')).toBe(false);
      expect(validateAnswerType('action', 123)).toBe(false);
      expect(validateAnswerType('action', ['act-1'])).toBe(false);
      expect(() => isAnswerCorrect('action', ['act-1'], 'act-1')).toThrow();
    });
  });

  describe('migrateGuestProgress: сценарій, зарахований двічі, рахується один раз', () => {
    it('зараховує бали за перший успішний виклик сценарію, а повторний дублікат дає 0', () => {
      const scenarioMap = new Map<string, MigrationScenarioData>([
        [
          'phishing-01',
          {
            type: 'binary',
            points: 10,
            firstTryBonus: 5,
            correctAnswer: 'dangerous',
          },
        ],
        [
          'quiz-01',
          {
            type: 'quiz',
            points: 15,
            firstTryBonus: 5,
            correctAnswer: [0, 2],
          },
        ],
      ]);

      const attempts = [
        { scenarioId: 'phishing-01', answer: 'dangerous' },
        { scenarioId: 'phishing-01', answer: 'dangerous' }, // Duplicate
        { scenarioId: 'quiz-01', answer: [2, 0] },
      ];

      const outcome = evaluateGuestMigration(attempts, scenarioMap);

      // phishing-01 should receive 10 + 5 = 15 once
      // duplicate phishing-01 should receive 0
      // quiz-01 should receive 15 + 5 = 20 once
      // total = 35
      expect(outcome.totalPointsAwarded).toBe(35);
      expect(outcome.completedScenarioIds).toEqual(['phishing-01', 'quiz-01']);
      expect(outcome.processedAttempts[0].pointsAwarded).toBe(15);
      expect(outcome.processedAttempts[1].pointsAwarded).toBe(0);
      expect(outcome.processedAttempts[2].pointsAwarded).toBe(20);
    });
  });
});
