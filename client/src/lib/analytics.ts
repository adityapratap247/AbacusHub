import { CURRICULUM_LEVELS, type FormulaTag } from './curriculum';

export type AttemptRecord = {
  question: string;
  terms?: number[];
  operation?: string;
  userAnswer: number;
  correctAnswer: number;
  isCorrect: boolean;
  timeMs?: number;
  formulaTags?: FormulaTag[];
};

export type PracticeMode = 'DRILL' | 'FLASH' | 'AUDIO' | 'SPRINT' | 'CLINIC';

export type SessionRecord = {
  id: string;
  studentId: string;
  studentName: string;
  levelId: number;
  mode: PracticeMode;
  difficulty: number;
  totalQuestions: number;
  correctCount: number;
  durationSeconds: number;
  createdAt: string;
  attempts: AttemptRecord[];
};

export type AttendanceStatus = 'Present' | 'Absent' | 'Late' | 'Excused';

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
  { id: 'small_friend_hero', name: 'Small Friend Hero', icon: '🤝', description: 'Score 80%+ on Level 2 or higher.', color: '#facc15' },
  { id: 'big_friend_master', name: 'Big Friend Master', icon: '🧠', description: 'Score 80%+ on Level 3 or higher.', color: '#fb923c' },
  { id: 'flash_prodigy', name: 'Flash Prodigy', icon: '👁️', description: 'Finish a Flash Anzan session.', color: '#a78bfa' },
  { id: 'voice_ninja', name: 'Voice Ninja', icon: '🎧', description: 'Finish an Audio Dictation drill.', color: '#38bdf8' },
  { id: 'speed_demon', name: 'Speed Demon', icon: '🚀', description: 'Average under 4s per question.', color: '#fb7185' },
  { id: 'streak_3', name: '3-Day Spark', icon: '🔥', description: 'Practice 3 days in a row.', color: '#f97316' },
  { id: 'streak_7', name: '7-Day Flame', icon: '🌋', description: 'Maintain a 7-day streak.', color: '#ef4444' },
  { id: 'century_club', name: 'Century Club', icon: '💯', description: 'Solve 100 total questions.', color: '#34d399' },
  { id: 'level_climber', name: 'Level Climber', icon: '🥋', description: 'Reach Level 2 or above.', color: '#f59e0b' },
  { id: 'clinic_comeback', name: 'Comeback Kid', icon: '🛠️', description: 'Complete a Smart Mistake Clinic.', color: '#60a5fa' }
];

export const FORMULA_LABELS: Record<FormulaTag, string> = {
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
  const avgMs = slice.reduce((acc, r) => acc + (r.timeMs ?? 4500), 0) / slice.length;
  if (accuracy >= 0.9 && avgMs <= 5000) return Math.min(10, currentDifficulty + 1);
  if (accuracy < 0.6) return Math.max(1, currentDifficulty - 1);
  return currentDifficulty;
}

export function evaluatePromotion(currentLevel: number, sessions: SessionRecord[]) {
  const cfg = CURRICULUM_LEVELS.find((l) => l.level === currentLevel) ?? CURRICULUM_LEVELS[0];
  const nextLevel = currentLevel < 8 ? currentLevel + 1 : null;
  const levelSessions = sessions.filter((s) => s.levelId >= currentLevel);
  const sessionsCount = levelSessions.length;
  const totalQ = levelSessions.reduce((a, s) => a + s.totalQuestions, 0);
  const totalCorrect = levelSessions.reduce((a, s) => a + s.correctCount, 0);
  const totalDuration = levelSessions.reduce((a, s) => a + s.durationSeconds, 0);
  const avgAccuracy = totalQ > 0 ? Math.round((totalCorrect / totalQ) * 100) : 0;
  const avgSpeedSec = totalQ > 0 ? Math.round((totalDuration / totalQ) * 10) / 10 : 0;

  const progressPercent = Math.round(
    (Math.min(1, sessionsCount / cfg.minSessions) * 0.35 +
      Math.min(1, avgAccuracy / cfg.minAccuracy) * 0.4 +
      (avgSpeedSec > 0 ? Math.min(1, cfg.minSpeedSec / avgSpeedSec) : 0) * 0.25) *
      100
  );

  const eligible =
    nextLevel !== null &&
    sessionsCount >= cfg.minSessions &&
    avgAccuracy >= cfg.minAccuracy &&
    avgSpeedSec <= cfg.minSpeedSec;

  const summary =
    nextLevel === null
      ? 'Grandmaster tier reached — train Olympiad speed!'
      : eligible
        ? `Ready to promote to Level ${nextLevel}!`
        : sessionsCount < cfg.minSessions
          ? `Need ${cfg.minSessions - sessionsCount} more drill(s) at Level ${currentLevel}.`
          : avgAccuracy < cfg.minAccuracy
            ? `Boost accuracy from ${avgAccuracy}% to ${cfg.minAccuracy}%+.`
            : `Trim speed from ${avgSpeedSec}s/q to ≤${cfg.minSpeedSec}s/q.`;

  return { eligible, currentLevel, nextLevel, progressPercent, sessionsCount, requiredSessions: cfg.minSessions, avgAccuracy, requiredAccuracy: cfg.minAccuracy, avgSpeedSec, requiredSpeedSec: cfg.minSpeedSec, summary };
}

export function predictMastery(sessions: SessionRecord[], currentLevel: number, nowMs = Date.now()) {
  const sorted = [...sessions].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  if (sorted.length === 0) {
    return {
      estimatedDaysToPromotion: null as number | null,
      projectedAccuracyNext7Days: 0,
      trend: 'STEADY' as 'RISING' | 'STEADY' | 'DECLINING',
      confidence: 'LOW' as 'HIGH' | 'MEDIUM' | 'LOW',
      weeklySessionsRate: 0,
      slope: 0,
      insight: 'Complete 2+ drills to unlock mastery forecasting.'
    };
  }

  const accPoints = sorted.slice(-10).map((s) => (s.totalQuestions > 0 ? (s.correctCount / s.totalQuestions) * 100 : 0));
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
  const projectedAccuracyNext7Days = Math.max(0, Math.min(100, Math.round(latestAcc + slope * 2.5)));
  const trend: 'RISING' | 'STEADY' | 'DECLINING' = slope > 1.8 ? 'RISING' : slope < -1.8 ? 'DECLINING' : 'STEADY';
  const recent14Count = sorted.filter((s) => Date.parse(s.createdAt) >= nowMs - 14 * 86_400_000).length;
  const weeklySessionsRate = Math.round((recent14Count / 2) * 10) / 10;

  const promo = evaluatePromotion(currentLevel, sorted);
  let estimatedDaysToPromotion: number | null = null;
  if (promo.nextLevel === null || promo.eligible) estimatedDaysToPromotion = 0;
  else if (weeklySessionsRate > 0) {
    const sessDays = Math.ceil(Math.max(0, promo.requiredSessions - promo.sessionsCount) / (weeklySessionsRate / 7));
    const accGap = Math.max(0, promo.requiredAccuracy - promo.avgAccuracy);
    const accDays = accGap > 0 ? Math.ceil(accGap / Math.max(1.2, slope > 0 ? slope * 1.5 : 1.2)) : 0;
    estimatedDaysToPromotion = Math.max(1, Math.min(120, Math.max(sessDays, accDays)));
  }

  const confidence: 'HIGH' | 'MEDIUM' | 'LOW' = sorted.length >= 6 ? 'HIGH' : sorted.length >= 3 ? 'MEDIUM' : 'LOW';
  const insight = promo.eligible
    ? `Ready to promote to Level ${promo.nextLevel}!`
    : trend === 'RISING'
      ? `Momentum +${slope.toFixed(1)}%/drill → projected ${projectedAccuracyNext7Days}%`
      : trend === 'DECLINING'
        ? `Dipping ${slope.toFixed(1)}%/drill — assign Mistake Clinic`
        : estimatedDaysToPromotion !== null
          ? `~${estimatedDaysToPromotion} days to Level ${promo.nextLevel} at ${weeklySessionsRate}/wk`
          : 'Increase weekly drills for ETA.';

  return { estimatedDaysToPromotion, projectedAccuracyNext7Days, trend, confidence, weeklySessionsRate, slope, insight };
}

export function assessChurnRisk(
  sessions: SessionRecord[],
  attendanceStatuses: AttendanceStatus[],
  nowMs = Date.now()
) {
  const reasons: string[] = [];
  let score = 0;
  let daysSinceLastPractice: number | null = null;

  if (sessions.length === 0) {
    score += 40;
    reasons.push('No practice recorded yet');
  } else {
    const lastMs = Math.max(...sessions.map((s) => Date.parse(s.createdAt)));
    daysSinceLastPractice = Math.max(0, Math.floor((nowMs - lastMs) / 86_400_000));
    if (daysSinceLastPractice >= 10) { score += 45; reasons.push(`${daysSinceLastPractice}d inactive`); }
    else if (daysSinceLastPractice >= 5) { score += 25; reasons.push(`${daysSinceLastPractice}d gap`); }
  }

  if (sessions.length >= 2) {
    const sorted = [...sessions].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    const latest = sorted[sorted.length - 1];
    const acc = latest.totalQuestions > 0 ? (latest.correctCount / latest.totalQuestions) * 100 : 0;
    if (acc < 55) { score += 25; reasons.push(`Accuracy dip (${Math.round(acc)}%)`); }
  }

  let attendanceRate: number | null = null;
  if (attendanceStatuses.length > 0) {
    const present = attendanceStatuses.filter((s) => s === 'Present' || s === 'Late').length;
    attendanceRate = Math.round((present / attendanceStatuses.length) * 100);
    if (attendanceRate < 65) { score += 30; reasons.push(`Attendance ${attendanceRate}%`); }
    else if (attendanceRate < 80) { score += 12; reasons.push(`Attendance ${attendanceRate}%`); }
  }

  score = Math.min(100, score);
  const level: 'LOW' | 'WATCH' | 'HIGH' = score >= 60 ? 'HIGH' : score >= 30 ? 'WATCH' : 'LOW';
  const recommendedAction =
    level === 'HIGH'
      ? 'Send parent WhatsApp check-in & assign 5-min confidence drill.'
      : level === 'WATCH'
        ? 'Suggest a quick Flash Anzan warm-up before next class.'
        : 'Strong rhythm — celebrate their streak!';
  return { score, level, daysSinceLastPractice, attendanceRate, reasons, recommendedAction };
}

export function computeSkillBreakdown(sessions: SessionRecord[]) {
  const buckets = new Map<FormulaTag, { attempts: number; correct: number; timeMs: number }>();
  for (const session of sessions) {
    const avgMs = session.totalQuestions > 0 ? (session.durationSeconds * 1000) / session.totalQuestions : 0;
    for (const attempt of session.attempts ?? []) {
      const tags: FormulaTag[] =
        attempt.formulaTags && attempt.formulaTags.length > 0
          ? attempt.formulaTags
          : session.levelId === 1 ? ['DIRECT'] : session.levelId === 2 ? ['SMALL_FRIEND'] : session.levelId === 3 ? ['BIG_FRIEND'] : session.levelId === 4 ? ['MULTIPLY'] : session.levelId === 5 ? ['DIVIDE'] : session.levelId === 7 ? ['DECIMAL'] : ['COMBO'];
      for (const tag of tags) {
        const prev = buckets.get(tag) ?? { attempts: 0, correct: 0, timeMs: 0 };
        prev.attempts += 1;
        if (attempt.isCorrect) prev.correct += 1;
        prev.timeMs += attempt.timeMs ?? avgMs;
        buckets.set(tag, prev);
      }
    }
  }
  return Array.from(buckets.entries())
    .map(([tag, s]) => ({
      tag,
      label: FORMULA_LABELS[tag] ?? tag,
      attempts: s.attempts,
      correct: s.correct,
      accuracy: s.attempts > 0 ? Math.round((s.correct / s.attempts) * 100) : 0,
      avgTimeSec: s.attempts > 0 ? Math.round((s.timeMs / s.attempts / 1000) * 10) / 10 : 0
    }))
    .sort((a, b) => a.accuracy - b.accuracy);
}

export function computeStreak(
  isoTimestamps: string[],
  todayIso = new Date().toISOString().slice(0, 10),
  streakFreezeAvailable = true
) {
  if (isoTimestamps.length === 0) return { currentStreak: 0, longestStreak: 0, usedFreeze: false };
  const uniqueDays = Array.from(new Set(isoTimestamps.map((d) => d.slice(0, 10)))).sort();
  const toNum = (iso: string) => Math.floor(Date.parse(`${iso}T00:00:00Z`) / 86_400_000);
  const nums = uniqueDays.map(toNum);
  let longest = 1;
  let run = 1;
  for (let i = 1; i < nums.length; i++) {
    if (nums[i] === nums[i - 1] + 1) { run += 1; longest = Math.max(longest, run); }
    else if (nums[i] > nums[i - 1] + 1) run = 1;
  }
  const todayNum = toNum(todayIso);
  const set = new Set(nums);
  let cursor = todayNum;
  let usedFreeze = false;
  if (!set.has(cursor)) {
    if (set.has(cursor - 1)) cursor -= 1;
    else if (streakFreezeAvailable && set.has(cursor - 2)) { cursor -= 2; usedFreeze = true; }
    else return { currentStreak: 0, longestStreak: longest, usedFreeze: false };
  }
  let currentStreak = 0;
  while (set.has(cursor)) { currentStreak += 1; cursor -= 1; }
  return { currentStreak, longestStreak: Math.max(longest, currentStreak), usedFreeze };
}

export function evaluateBadges(params: { sessions: SessionRecord[]; currentLevel: number; currentStreak: number }): string[] {
  const { sessions, currentLevel, currentStreak } = params;
  const unlocked = new Set<string>();
  const totalQ = sessions.reduce((a, s) => a + s.totalQuestions, 0);
  if (sessions.length >= 1) unlocked.add('first_spark');
  if (sessions.some((s) => s.totalQuestions >= 5 && s.correctCount === s.totalQuestions)) unlocked.add('clean_sweep');
  if (sessions.some((s) => s.levelId >= 2 && s.correctCount / Math.max(1, s.totalQuestions) >= 0.8)) unlocked.add('small_friend_hero');
  if (sessions.some((s) => s.levelId >= 3 && s.correctCount / Math.max(1, s.totalQuestions) >= 0.8)) unlocked.add('big_friend_master');
  if (sessions.some((s) => s.mode === 'FLASH')) unlocked.add('flash_prodigy');
  if (sessions.some((s) => s.mode === 'AUDIO')) unlocked.add('voice_ninja');
  if (sessions.some((s) => s.mode === 'CLINIC')) unlocked.add('clinic_comeback');
  if (sessions.some((s) => s.totalQuestions >= 5 && s.durationSeconds / Math.max(1, s.totalQuestions) < 4)) unlocked.add('speed_demon');
  if (currentStreak >= 3) unlocked.add('streak_3');
  if (currentStreak >= 7) unlocked.add('streak_7');
  if (totalQ >= 100) unlocked.add('century_club');
  if (currentLevel >= 2) unlocked.add('level_climber');
  return Array.from(unlocked);
}

export function rankCompetitionEntries<T extends { score: number; totalQuestions: number; durationSeconds: number; submittedAt: string }>(entries: T[]) {
  return [...entries]
    .sort((a, b) => (b.score !== a.score ? b.score - a.score : a.durationSeconds !== b.durationSeconds ? a.durationSeconds - b.durationSeconds : a.submittedAt.localeCompare(b.submittedAt)))
    .map((e, i) => ({
      ...e,
      rank: i + 1,
      accuracy: e.totalQuestions > 0 ? Math.round((e.score / e.totalQuestions) * 100) : 0,
      avgSpeedSec: e.totalQuestions > 0 ? Math.round((e.durationSeconds / e.totalQuestions) * 10) / 10 : 0,
      badge: i === 0 ? 'Champion' : i === 1 ? 'Runner-Up' : i === 2 ? 'Finalist' : 'Merit'
    }));
}
