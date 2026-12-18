import { describe, expect, it } from 'vitest';
import {
  assessChurnRisk,
  BADGE_CATALOG,
  computeSkillBreakdown,
  computeStreak,
  evaluateBadges,
  evaluatePromotion,
  nextAdaptiveDifficulty,
  predictMastery
} from './AnalyticsEngine.js';
import {
  calculateFeeSummary,
  createRazorpaySignature,
  formatReceiptNumber,
  verifyRazorpaySignature
} from './FeeService.js';
import {
  buildCertificateData,
  generateCompetitionSet,
  rankParticipants
} from './CompetitionService.js';

describe('AnalyticsEngine', () => {
  const nowIso = '2026-12-18T12:00:00.000Z';
  const nowMs = Date.parse(nowIso);

  const strongSessions = [3, 2, 1, 0].map((daysAgo, i) => ({
    studentId: 's1',
    levelId: 1,
    mode: i === 1 ? 'FLASH' : i === 2 ? 'AUDIO' : 'DRILL',
    totalQuestions: 10,
    correctCount: i === 0 ? 8 : 10,
    durationSeconds: 35,
    createdAt: new Date(nowMs - daysAgo * 86_400_000).toISOString(),
    attempts: [
      { userAnswer: 5, correctAnswer: 5, isCorrect: true, timeMs: 3200, formulaTags: ['DIRECT' as const] },
      { userAnswer: 7, correctAnswer: 8, isCorrect: i !== 0, timeMs: 4100, formulaTags: ['SMALL_FRIEND' as const] }
    ]
  }));

  it('scales adaptive difficulty up on fast high accuracy and down on low accuracy', () => {
    const fastPerfect = Array.from({ length: 5 }, () => ({ isCorrect: true, timeMs: 2500 }));
    const struggling = Array.from({ length: 5 }, (_, i) => ({ isCorrect: i < 2, timeMs: 6000 }));
    expect(nextAdaptiveDifficulty(5, fastPerfect)).toBe(6);
    expect(nextAdaptiveDifficulty(5, struggling)).toBe(4);
    expect(nextAdaptiveDifficulty(10, fastPerfect)).toBe(10);
    expect(nextAdaptiveDifficulty(1, struggling)).toBe(1);
  });

  it('evaluates promotion readiness accurately', () => {
    const promo = evaluatePromotion(1, strongSessions);
    expect(promo.eligible).toBe(true);
    expect(promo.nextLevel).toBe(2);
    expect(promo.avgAccuracy).toBeGreaterThanOrEqual(80);
  });

  it('predicts rising mastery trend and promotion ETA', () => {
    const pred = predictMastery(strongSessions, 1, nowMs);
    expect(pred.trend).toBe('RISING');
    expect(pred.estimatedDaysToPromotion).toBe(0);
    expect(pred.projectedAccuracyNext7Days).toBeGreaterThanOrEqual(90);
  });

  it('detects high churn risk for inactive students with absences', () => {
    const oldSession = [
      {
        studentId: 's2',
        levelId: 2,
        totalQuestions: 10,
        correctCount: 4,
        durationSeconds: 90,
        createdAt: new Date(nowMs - 14 * 86_400_000).toISOString()
      }
    ];
    const att = [
      { date: '2026-12-01', studentId: 's2', status: 'ABSENT' as const },
      { date: '2026-12-05', studentId: 's2', status: 'ABSENT' as const }
    ];
    const risk = assessChurnRisk(oldSession, att, nowMs);
    expect(risk.level).toBe('HIGH');
    expect(risk.score).toBeGreaterThanOrEqual(60);
  });

  it('protects streak with 1-day Streak Freeze and awards badges', () => {
    const dates = ['2026-12-16', '2026-12-15', '2026-12-14'];
    const s = computeStreak(dates, '2026-12-18', true);
    expect(s.currentStreak).toBe(3);
    expect(s.usedFreeze).toBe(true);

    const badges = evaluateBadges({ sessions: strongSessions, currentLevel: 2, currentStreak: 3 });
    expect(BADGE_CATALOG).toHaveLength(12);
    expect(badges).toContain('first_spark');
    expect(badges).toContain('clean_sweep');
    expect(badges).toContain('flash_prodigy');
    expect(badges).toContain('voice_ninja');
    expect(badges).toContain('streak_3');
  });

  it('computes formula skill breakdown ordered weakest-first', () => {
    const skills = computeSkillBreakdown(strongSessions);
    expect(skills[0].tag).toBe('SMALL_FRIEND');
    expect(skills[0].accuracy).toBeLessThanOrEqual(skills[skills.length - 1].accuracy);
  });
});

describe('FeeService', () => {
  it('formats sequential receipt numbers', () => {
    expect(formatReceiptNumber(2026, 1)).toBe('REC-2026-0001');
    expect(formatReceiptNumber(2026, 42)).toBe('REC-2026-0042');
  });

  it('verifies valid Razorpay HMAC signatures and rejects tampered payloads', () => {
    const secret = 'test_webhook_secret_key';
    const sig = createRazorpaySignature('order_1', 'pay_1', secret);
    expect(verifyRazorpaySignature('order_1', 'pay_1', sig, secret)).toBe(true);
    expect(verifyRazorpaySignature('order_1', 'pay_2', sig, secret)).toBe(false);
    expect(verifyRazorpaySignature('order_1', 'pay_1', 'bad', secret)).toBe(false);
  });

  it('summarizes collected, pending, and overdue fee totals', () => {
    const summary = calculateFeeSummary([
      { amount: 1800, status: 'PAID', dueDate: '2026-12-01' },
      { amount: 1800, status: 'PENDING', dueDate: '2026-12-25' },
      { amount: 1200, status: 'OVERDUE', dueDate: '2026-11-30' }
    ]);
    expect(summary.totalBilled).toBe(4800);
    expect(summary.collected).toBe(1800);
    expect(summary.overdue).toBe(1200);
    expect(summary.overdueCount).toBe(1);
    expect(summary.collectionRate).toBe(38);
  });
});

describe('CompetitionService', () => {
  it('generates identical fair sets for a seed and breaks ties by speed', () => {
    const q1 = generateCompetitionSet(2, 10, 999);
    const q2 = generateCompetitionSet(2, 10, 999);
    expect(q1).toEqual(q2);

    const ranked = rankParticipants([
      { studentId: 'a', studentName: 'Aarav', score: 9, totalQuestions: 10, durationSeconds: 50, submittedAt: '2026-12-18T10:00:00Z' },
      { studentId: 'b', studentName: 'Diya', score: 9, totalQuestions: 10, durationSeconds: 38, submittedAt: '2026-12-18T10:05:00Z' },
      { studentId: 'c', studentName: 'Ananya', score: 10, totalQuestions: 10, durationSeconds: 42, submittedAt: '2026-12-18T10:02:00Z' }
    ]);
    expect(ranked.map((r) => r.studentName)).toEqual(['Ananya', 'Diya', 'Aarav']);
    expect(ranked[0].badge).toBe('Champion');

    const cert = buildCertificateData(ranked[0], 'Winter Cup', 'BrightBeads', '2026-12-18');
    expect(cert.certificateId).toContain('CERT-20261218-1-ANANYA');
    expect(cert.score).toBe('10/10');
  });
});
