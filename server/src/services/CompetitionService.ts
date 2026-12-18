import { generateQuestionSet, type GeneratedQuestion } from './QuestionGenerator.js';

export type CompetitionEntry = {
  studentId: string;
  studentName: string;
  score: number;
  totalQuestions: number;
  durationSeconds: number;
  submittedAt: string;
};

export type RankedEntry = CompetitionEntry & {
  rank: number;
  accuracy: number;
  avgSpeedSec: number;
  badge: string;
};

export function generateCompetitionSet(
  level: number,
  count: number,
  seed: number,
  termsCount = 4
): GeneratedQuestion[] {
  return generateQuestionSet(level, count, termsCount, seed, 6);
}

export function rankParticipants(entries: CompetitionEntry[]): RankedEntry[] {
  const sorted = [...entries].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (a.durationSeconds !== b.durationSeconds) return a.durationSeconds - b.durationSeconds;
    return a.submittedAt.localeCompare(b.submittedAt);
  });

  return sorted.map((entry, idx) => {
    const rank = idx + 1;
    const accuracy =
      entry.totalQuestions > 0 ? Math.round((entry.score / entry.totalQuestions) * 100) : 0;
    const avgSpeedSec =
      entry.totalQuestions > 0
        ? Math.round((entry.durationSeconds / entry.totalQuestions) * 10) / 10
        : 0;
    const badge =
      rank === 1 ? 'Champion' : rank === 2 ? 'Runner-Up' : rank === 3 ? 'Finalist' : 'Merit';
    return { ...entry, rank, accuracy, avgSpeedSec, badge };
  });
}

export function buildCertificateData(
  entry: RankedEntry,
  competitionTitle: string,
  centreName: string,
  dateIso = new Date().toISOString().slice(0, 10)
) {
  return {
    certificateId: `CERT-${dateIso.replace(/-/g, '')}-${entry.rank}-${entry.studentName.replace(/[^a-zA-Z0-9]/g, '').slice(0, 6).toUpperCase()}`,
    studentName: entry.studentName,
    competitionTitle,
    centreName,
    rank: entry.rank,
    badge: entry.badge,
    score: `${entry.score}/${entry.totalQuestions}`,
    accuracy: `${entry.accuracy}%`,
    durationSeconds: entry.durationSeconds,
    issuedDate: dateIso
  };
}
