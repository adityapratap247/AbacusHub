import { CURRICULUM_LEVELS, type FormulaTag } from './QuestionGenerator.js';

export type SessionAttemptLike = {
  question?: string;
  userAnswer: number;
  correctAnswer: number;
  isCorrect?: boolean;
  timeMs?: number;
  formulaTags?: FormulaTag[];
  operation?: string;
};

export type SessionLike = {
  studentId: string;
  levelId: number;
  mode?: string;
  totalQuestions: number;
  correctCount: number;
  durationSeconds: number;
  createdAt: string;
  attempts?: SessionAttemptLike[];
};

export type AttendanceLike = {
  date: string; // YYYY-MM-DD
  studentId: string;
  status: 'Present' | 'Absent' | 'Late' | 'Excused' | 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED';
};

export type PromotionEvaluation = {
  eligible: boolean;
  currentLevel: number;
  nextLevel: number | null;
  progressPercent: number;
  sessionsCount: number;
  requiredSessions: number;
  avgAccuracy: number;
  requiredAccuracy: number;
  avgSpeedSec: number;
  requiredSpeedSec: number;
  summary: string;
};

export type MasteryPrediction = {
  estimatedDaysToPromotion: number | null;
  projectedAccuracyNext7Days: number;
  trend: 'RISING' | 'STEADY' | 'DECLINING';
  confidence: 'HIGH' | 'MEDIUM' | 'LOW';
  weeklySessionsRate: number;
  insight: string;
};

export type ChurnRiskAssessment = {
  score: number; // 0..100
  level: 'LOW' | 'WATCH' | 'HIGH';
  daysSinceLastPractice: number | null;
  attendanceRate: number | null;
  reasons: string[];
  recommendedAction: string;
};

export type SkillMetric = {
  tag: FormulaTag;
  label: string;
  attempts: number;
  correct: number;
  accuracy: number;
  avgTimeSec: number;
};

export type BadgeDef = {
  id: string;
  name: string;
  icon: string;
  description: string;
  color: string;
};

export const BADGE_CATALOG: BadgeDef[] = [
  { id: 'first_spark', name: 'First Spark', icon: '⚡', description: 'Complete your first practice session.', color: '#fbbf24' },
  { id: 'clean_sweep', name: 'Clean Sweep', icon: '🎯', description: 'Score 100% accuracy in a drill.', color: '#10b981' },
  { id: 'small_friend_hero', name: 'Small Friend Hero', icon: '🤝', description: 'Complete a Level 2+ session at 80%+.', color: '#facc15' },
  { id: 'big_friend_master', name: 'Big Friend Master', icon: '🧠', description: 'Complete a Level 3+ session at 80%+.', color: '#fb923c' },
  { id: 'flash_prodigy', name: 'Flash Prodigy', icon: '👁️', description: 'Finish a Flash Anzan session.', color: '#a78bfa' },
  { id: 'voice_ninja', name: 'Voice Ninja', icon: '🎧', description: 'Finish a Hands-Free Audio Dictation drill.', color: '#38bdf8' },
  { id: 'speed_demon', name: 'Speed Demon', icon: '🚀', description: 'Average under 4 seconds per question.', color: '#fb7185' },
  { id: 'streak_3', name: '3-Day Spark', icon: '🔥', description: 'Practice 3 consecutive days.', color: '#f97316' },
  { id: 'streak_7', name: '7-Day Flame', icon: '🌋', description: 'Keep a 7-day daily practice streak.', color: '#ef4444' },
  { id: 'century_club', name: 'Century Club', icon: '💯', description: 'Solve 100 total practice questions.', color: '#34d399' },
  { id: 'level_climber', name: 'Level Climber', icon: '🥋', description: 'Reach Level 2 or higher.', color: '#f59e0b' },
  { id: 'clinic_comeback', name: 'Comeback Kid', icon: '🛠️', description: 'Complete a Smart Mistake Clinic session.', color: '#60a5fa' }
];

const FORMULA_LABELS: Record<FormulaTag, string> = {
  DIRECT: 'Direct Beads',
  SMALL_FRIEND: 'Small Friends (5)',
  BIG_FRIEND: 'Big Friends (10)',
  COMBO: 'Combo Rules',
  MULTIPLY: 'Multiplication',
  DIVIDE: 'Division',
  DECIMAL: 'Decimals',
  SQUARE: 'Squares'
};

export function nextAdaptiveDifficulty(
  currentDifficulty: number,
  recentResults: { isCorrect: boolean; timeMs?: number }[]
): number {
  if (recentResults.length < 5) return currentDifficulty;
  const slice = recentResults.slice(-5);
  const accuracy = slice.filter((r) => r.isCorrect).length / slice.length;
  const avgMs =
    slice.reduce((acc, r) => acc + (r.timeMs ?? 4500), 0) / slice.length;

  if (accuracy >= 0.9 && avgMs <= 5000) return Math.min(10, currentDifficulty + 1);
  if (accuracy < 0.6) return Math.max(1, currentDifficulty - 1);
  return currentDifficulty;
}

export function evaluatePromotion(
  currentLevel: number,
  sessions: SessionLike[]
): PromotionEvaluation {
  const cfg =
    CURRICULUM_LEVELS.find((l) => l.level === currentLevel) ?? CURRICULUM_LEVELS[0];
  const nextLevel = currentLevel < 8 ? currentLevel + 1 : null;
  const levelSessions = sessions.filter((s) => s.levelId >= currentLevel);

  const sessionsCount = levelSessions.length;
  const totalQ = levelSessions.reduce((a, s) => a + s.totalQuestions, 0);
  const totalCorrect = levelSessions.reduce((a, s) => a + s.correctCount, 0);
  const totalDuration = levelSessions.reduce((a, s) => a + s.durationSeconds, 0);

  const avgAccuracy = totalQ > 0 ? Math.round((totalCorrect / totalQ) * 100) : 0;
  const avgSpeedSec = totalQ > 0 ? Math.round((totalDuration / totalQ) * 10) / 10 : 0;

  const sessionScore = Math.min(1, sessionsCount / cfg.minSessions);
  const accScore = cfg.minAccuracy > 0 ? Math.min(1, avgAccuracy / cfg.minAccuracy) : 1;
  const speedScore =
    avgSpeedSec > 0 ? Math.min(1, cfg.minSpeedSec / avgSpeedSec) : 0;
  const progressPercent = Math.round((sessionScore * 0.35 + accScore * 0.4 + speedScore * 0.25) * 100);

  const eligible =
    nextLevel !== null &&
    sessionsCount >= cfg.minSessions &&
    avgAccuracy >= cfg.minAccuracy &&
    avgSpeedSec <= cfg.minSpeedSec;

  let summary = '';
  if (nextLevel === null) {
    summary = 'Grandmaster tier reached — focus on Olympiad speed!';
  } else if (eligible) {
    summary = `Ready to promote to Level ${nextLevel}!`;
  } else if (sessionsCount < cfg.minSessions) {
    summary = `Complete ${cfg.minSessions - sessionsCount} more session(s) at Level ${currentLevel}.`;
  } else if (avgAccuracy < cfg.minAccuracy) {
    summary = `Raise accuracy from ${avgAccuracy}% to ${cfg.minAccuracy}%+.`;
  } else {
    summary = `Trim speed from ${avgSpeedSec}s/q to under ${cfg.minSpeedSec}s/q.`;
  }

  return {
    eligible,
    currentLevel,
    nextLevel,
    progressPercent,
    sessionsCount,
    requiredSessions: cfg.minSessions,
    avgAccuracy,
    requiredAccuracy: cfg.minAccuracy,
    avgSpeedSec,
    requiredSpeedSec: cfg.minSpeedSec,
    summary
  };
}

/** Deterministic weighted linear regression for accuracy & mastery ETA prediction */
export function predictMastery(
  sessions: SessionLike[],
  currentLevel: number,
  nowMs = Date.now()
): MasteryPrediction {
  const sorted = [...sessions].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  if (sorted.length === 0) {
    return {
      estimatedDaysToPromotion: null,
      projectedAccuracyNext7Days: 0,
      trend: 'STEADY',
      confidence: 'LOW',
      weeklySessionsRate: 0,
      insight: 'Complete 2+ drills to unlock predictive mastery forecasting.'
    };
  }

  const accPoints = sorted.slice(-10).map((s) =>
    s.totalQuestions > 0 ? (s.correctCount / s.totalQuestions) * 100 : 0
  );

  let slope = 0;
  if (accPoints.length >= 2) {
    const n = accPoints.length;
    const xMean = (n - 1) / 2;
    const yMean = accPoints.reduce((a, b) => a + b, 0) / n;
    let num = 0;
    let den = 0;
    for (let i = 0; i < n; i++) {
      num += (i - xMean) * (accPoints[i] - yMean);
      den += (i - xMean) * (i - xMean);
    }
    slope = den > 0 ? num / den : 0;
  }

  const latestAcc = accPoints[accPoints.length - 1];
  const projectedAccuracyNext7Days = Math.max(
    0,
    Math.min(100, Math.round(latestAcc + slope * 2.5))
  );

  const trend: MasteryPrediction['trend'] =
    slope > 1.8 ? 'RISING' : slope < -1.8 ? 'DECLINING' : 'STEADY';

  const recent14Cutoff = nowMs - 14 * 86_400_000;
  const recent14Count = sorted.filter((s) => Date.parse(s.createdAt) >= recent14Cutoff).length;
  const weeklySessionsRate = Math.round((recent14Count / 2) * 10) / 10;

  const promo = evaluatePromotion(currentLevel, sorted);
  let estimatedDaysToPromotion: number | null = null;
  if (promo.nextLevel === null) {
    estimatedDaysToPromotion = 0;
  } else if (promo.eligible) {
    estimatedDaysToPromotion = 0;
  } else if (weeklySessionsRate > 0) {
    const missingSessions = Math.max(0, promo.requiredSessions - promo.sessionsCount);
    const sessionsPerDay = weeklySessionsRate / 7;
    const accGap = Math.max(0, promo.requiredAccuracy - promo.avgAccuracy);
    const accDays = accGap > 0 ? Math.ceil(accGap / Math.max(1.2, slope > 0 ? slope * 1.5 : 1.2)) : 0;
    const sessDays = missingSessions > 0 ? Math.ceil(missingSessions / sessionsPerDay) : 0;
    estimatedDaysToPromotion = Math.max(1, Math.min(120, Math.max(sessDays, accDays)));
  }

  const confidence: MasteryPrediction['confidence'] =
    sorted.length >= 6 ? 'HIGH' : sorted.length >= 3 ? 'MEDIUM' : 'LOW';

  const insight =
    promo.eligible
      ? `Promote now! Learner exceeds all Level ${currentLevel} mastery gates.`
      : trend === 'RISING'
        ? `Strong momentum (+${slope.toFixed(1)}%/drill). Projected accuracy: ${projectedAccuracyNext7Days}%.`
        : trend === 'DECLINING'
          ? `Accuracy dipping (${slope.toFixed(1)}%/drill). Assign a Smart Mistake Clinic set.`
          : estimatedDaysToPromotion !== null
            ? `On pace for Level ${promo.nextLevel} in ~${estimatedDaysToPromotion} days at ${weeklySessionsRate} drills/week.`
            : 'Increase weekly practice cadence to generate a promotion ETA.';

  return {
    estimatedDaysToPromotion,
    projectedAccuracyNext7Days,
    trend,
    confidence,
    weeklySessionsRate,
    insight
  };
}

export function assessChurnRisk(
  sessions: SessionLike[],
  attendance: AttendanceLike[],
  nowMs = Date.now()
): ChurnRiskAssessment {
  const reasons: string[] = [];
  let score = 0;

  let daysSinceLastPractice: number | null = null;
  if (sessions.length === 0) {
    score += 40;
    reasons.push('No practice sessions recorded yet');
  } else {
    const lastMs = Math.max(...sessions.map((s) => Date.parse(s.createdAt)));
    daysSinceLastPractice = Math.max(0, Math.floor((nowMs - lastMs) / 86_400_000));
    if (daysSinceLastPractice >= 10) {
      score += 45;
      reasons.push(`No practice in ${daysSinceLastPractice} days`);
    } else if (daysSinceLastPractice >= 5) {
      score += 25;
      reasons.push(`Practice gap of ${daysSinceLastPractice} days`);
    }
  }

  if (sessions.length >= 2) {
    const sorted = [...sessions].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    const latest = sorted[sorted.length - 1];
    const latestAcc = latest.totalQuestions > 0 ? (latest.correctCount / latest.totalQuestions) * 100 : 0;
    if (latestAcc < 55) {
      score += 25;
      reasons.push(`Recent accuracy dropped to ${Math.round(latestAcc)}%`);
    }
  }

  let attendanceRate: number | null = null;
  if (attendance.length > 0) {
    const attended = attendance.filter((a) => {
      const s = a.status.toUpperCase();
      return s === 'PRESENT' || s === 'LATE';
    }).length;
    attendanceRate = Math.round((attended / attendance.length) * 100);
    if (attendanceRate < 65) {
      score += 30;
      reasons.push(`Attendance at ${attendanceRate}%`);
    } else if (attendanceRate < 80) {
      score += 12;
      reasons.push(`Attendance slipping (${attendanceRate}%)`);
    }
  }

  score = Math.min(100, score);
  const level: ChurnRiskAssessment['level'] =
    score >= 60 ? 'HIGH' : score >= 30 ? 'WATCH' : 'LOW';

  const recommendedAction =
    level === 'HIGH'
      ? 'Send a friendly WhatsApp check-in to parent + assign 5-min confidence drill.'
      : level === 'WATCH'
        ? 'Encourage a 3-minute Flash Anzan warm-up before next class.'
        : 'Healthy cadence — celebrate streak to reinforce habit.';

  return {
    score,
    level,
    daysSinceLastPractice,
    attendanceRate,
    reasons,
    recommendedAction
  };
}

export function computeSkillBreakdown(sessions: SessionLike[]): SkillMetric[] {
  const buckets = new Map<FormulaTag, { attempts: number; correct: number; timeMs: number }>();

  for (const session of sessions) {
    const avgMs =
      session.totalQuestions > 0
        ? (session.durationSeconds * 1000) / session.totalQuestions
        : 0;
    for (const attempt of session.attempts ?? []) {
      const ok =
        typeof attempt.isCorrect === 'boolean'
          ? attempt.isCorrect
          : attempt.userAnswer === attempt.correctAnswer;
      const tags: FormulaTag[] =
        attempt.formulaTags && attempt.formulaTags.length > 0
          ? attempt.formulaTags
          : session.levelId === 1
            ? ['DIRECT']
            : session.levelId === 2
              ? ['SMALL_FRIEND']
              : session.levelId === 3
                ? ['BIG_FRIEND']
                : session.levelId === 4
                  ? ['MULTIPLY']
                  : session.levelId === 5
                    ? ['DIVIDE']
                    : session.levelId === 7
                      ? ['DECIMAL']
                      : ['COMBO'];

      for (const tag of tags) {
        const prev = buckets.get(tag) ?? { attempts: 0, correct: 0, timeMs: 0 };
        prev.attempts += 1;
        if (ok) prev.correct += 1;
        prev.timeMs += attempt.timeMs ?? avgMs;
        buckets.set(tag, prev);
      }
    }
  }

  return Array.from(buckets.entries())
    .map(([tag, stat]) => ({
      tag,
      label: FORMULA_LABELS[tag] ?? tag,
      attempts: stat.attempts,
      correct: stat.correct,
      accuracy: stat.attempts > 0 ? Math.round((stat.correct / stat.attempts) * 100) : 0,
      avgTimeSec:
        stat.attempts > 0 ? Math.round((stat.timeMs / stat.attempts / 1000) * 10) / 10 : 0
    }))
    .sort((a, b) => a.accuracy - b.accuracy);
}

export function computeStreak(
  isoTimestamps: string[],
  todayIso = new Date().toISOString().slice(0, 10),
  streakFreezeAvailable = true
): { currentStreak: number; longestStreak: number; usedFreeze: boolean } {
  if (isoTimestamps.length === 0) {
    return { currentStreak: 0, longestStreak: 0, usedFreeze: false };
  }
  const uniqueDays = Array.from(new Set(isoTimestamps.map((d) => d.slice(0, 10)))).sort();
  const dayToNum = (iso: string) => Math.floor(Date.parse(`${iso}T00:00:00Z`) / 86_400_000);
  const nums = uniqueDays.map(dayToNum);

  let longest = 1;
  let run = 1;
  for (let i = 1; i < nums.length; i++) {
    if (nums[i] === nums[i - 1] + 1) {
      run += 1;
      longest = Math.max(longest, run);
    } else if (nums[i] > nums[i - 1] + 1) {
      run = 1;
    }
  }

  const todayNum = dayToNum(todayIso);
  const daySet = new Set(nums);
  let cursor = todayNum;
  let currentStreak = 0;
  let usedFreeze = false;

  if (!daySet.has(cursor)) {
    if (daySet.has(cursor - 1)) {
      cursor -= 1;
    } else if (streakFreezeAvailable && daySet.has(cursor - 2)) {
      cursor -= 2;
      usedFreeze = true;
    } else {
      return { currentStreak: 0, longestStreak: longest, usedFreeze: false };
    }
  }

  while (daySet.has(cursor)) {
    currentStreak += 1;
    cursor -= 1;
  }

  return { currentStreak, longestStreak: Math.max(longest, currentStreak), usedFreeze };
}

export function evaluateBadges(params: {
  sessions: SessionLike[];
  currentLevel: number;
  currentStreak: number;
}): string[] {
  const { sessions, currentLevel, currentStreak } = params;
  const unlocked = new Set<string>();
  const totalQ = sessions.reduce((a, s) => a + s.totalQuestions, 0);

  if (sessions.length >= 1) unlocked.add('first_spark');
  if (sessions.some((s) => s.totalQuestions >= 5 && s.correctCount === s.totalQuestions)) {
    unlocked.add('clean_sweep');
  }
  if (sessions.some((s) => s.levelId >= 2 && s.correctCount / Math.max(1, s.totalQuestions) >= 0.8)) {
    unlocked.add('small_friend_hero');
  }
  if (sessions.some((s) => s.levelId >= 3 && s.correctCount / Math.max(1, s.totalQuestions) >= 0.8)) {
    unlocked.add('big_friend_master');
  }
  if (sessions.some((s) => s.mode === 'FLASH')) unlocked.add('flash_prodigy');
  if (sessions.some((s) => s.mode === 'AUDIO')) unlocked.add('voice_ninja');
  if (sessions.some((s) => s.mode === 'CLINIC')) unlocked.add('clinic_comeback');
  if (
    sessions.some(
      (s) => s.totalQuestions >= 5 && s.durationSeconds / Math.max(1, s.totalQuestions) < 4
    )
  ) {
    unlocked.add('speed_demon');
  }
  if (currentStreak >= 3) unlocked.add('streak_3');
  if (currentStreak >= 7) unlocked.add('streak_7');
  if (totalQ >= 100) unlocked.add('century_club');
  if (currentLevel >= 2) unlocked.add('level_climber');

  return Array.from(unlocked);
}
