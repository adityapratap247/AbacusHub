import type { AttendanceStatus, SessionRecord } from './analytics';
import { generateQuestionSet, type FormulaTag } from './curriculum';

export type Batch = {
  id: string;
  name: string;
  schedule: string;
  levelTarget: number;
  teacherName: string;
  createdAt: string;
};

export type Student = {
  id: string;
  name: string;
  username: string;
  pin: string;
  batchId: string;
  parentName: string;
  parentPhone: string;
  currentLevel: number;
  adaptiveDifficulty: number;
  points: number;
  status: 'ACTIVE' | 'LEFT';
  createdAt: string;
};

export type AttendanceRecord = { studentId: string; status: AttendanceStatus };

export type FeePlan = {
  id: string;
  name: string;
  amount: number;
  billingCycle: 'MONTHLY' | 'QUARTERLY' | 'TERM';
};

export type Invoice = {
  id: string;
  studentId: string;
  studentName: string;
  label: string;
  amount: number;
  dueDate: string;
  status: 'PAID' | 'PENDING' | 'OVERDUE';
  paidAt?: string;
  paymentMethod?: 'CASH' | 'UPI' | 'CARD' | 'RAZORPAY';
  receiptNumber?: string;
};

export type Announcement = {
  id: string;
  title: string;
  message: string;
  audience: 'ALL' | 'BATCH' | 'PARENTS';
  batchId?: string;
  createdAt: string;
};

export type CompetitionEntry = {
  studentId: string;
  studentName: string;
  score: number;
  totalQuestions: number;
  durationSeconds: number;
  submittedAt: string;
};

export type Competition = {
  id: string;
  title: string;
  level: number;
  questionCount: number;
  timeLimitSeconds: number;
  seed: number;
  status: 'OPEN' | 'CLOSED';
  createdAt: string;
  entries: CompetitionEntry[];
};

export type DemoData = {
  centreName: string;
  ownerName: string;
  currency: string;
  receiptSeq: number;
  sorobanTheme: 'walnut' | 'sakura' | 'neon' | 'jade';
  sorobanRods: number;
  batches: Batch[];
  students: Student[];
  sessions: SessionRecord[];
  attendance: Record<string, AttendanceRecord[]>;
  feePlans: FeePlan[];
  invoices: Invoice[];
  announcements: Announcement[];
  competitions: Competition[];
};

export const STORAGE_KEY = 'abacushub_v1_data';
export const ACTIVE_STUDENT_KEY = 'abacushub_active_student';
const LEGACY_KEY = 'abacushub_demo_v2';

export function makeId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function makeUsername(name: string): string {
  const base = name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '').slice(0, 10) || 'student';
  return `${base}${Math.floor(100 + Math.random() * 900)}`;
}

export function formatReceiptNumber(year: number, seq: number): string {
  return `REC-${year}-${String(Math.max(1, seq)).padStart(4, '0')}`;
}

export function buildWhatsAppUrl(phone: string, text: string): string {
  const clean = phone.replace(/[^\d]/g, '');
  const encoded = encodeURIComponent(text);
  return clean ? `https://wa.me/${clean}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

function isoDaysAgo(days: number, hour = 17): string {
  const d = new Date(Date.now() - days * 86_400_000);
  d.setHours(hour, 15 + (days * 7) % 40, 0, 0);
  return d.toISOString();
}

function dateDaysAgo(days: number): string {
  return new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
}

export function createSeededAcademy(): DemoData {
  const b1 = 'batch-junior';
  const b2 = 'batch-friends';
  const b3 = 'batch-olympiad';

  const batches: Batch[] = [
    { id: b1, name: 'Junior Champions', schedule: 'Mon / Wed · 4:00 PM', levelTarget: 1, teacherName: 'Ms. Priya Nair', createdAt: isoDaysAgo(45) },
    { id: b2, name: 'Small & Big Friends', schedule: 'Tue / Thu · 5:00 PM', levelTarget: 3, teacherName: 'Mr. Vikram Joshi', createdAt: isoDaysAgo(60) },
    { id: b3, name: 'Speed Olympiad Squad', schedule: 'Sat / Sun · 10:00 AM', levelTarget: 5, teacherName: 'Ms. Priya Nair', createdAt: isoDaysAgo(90) }
  ];

  const students: Student[] = [
    { id: 'stu-aarav', name: 'Aarav Sharma', username: 'aarav101', pin: '1234', batchId: b1, parentName: 'Meera Sharma', parentPhone: '919876543210', currentLevel: 1, adaptiveDifficulty: 6, points: 480, status: 'ACTIVE', createdAt: isoDaysAgo(40) },
    { id: 'stu-diya', name: 'Diya Patel', username: 'diya202', pin: '2222', batchId: b2, parentName: 'Rohan Patel', parentPhone: '919811223344', currentLevel: 2, adaptiveDifficulty: 7, points: 860, status: 'ACTIVE', createdAt: isoDaysAgo(58) },
    { id: 'stu-kabir', name: 'Kabir Verma', username: 'kabir303', pin: '3333', batchId: b2, parentName: 'Anjali Verma', parentPhone: '919822334455', currentLevel: 3, adaptiveDifficulty: 6, points: 720, status: 'ACTIVE', createdAt: isoDaysAgo(55) },
    { id: 'stu-ananya', name: 'Ananya Rao', username: 'ananya404', pin: '4444', batchId: b3, parentName: 'Suresh Rao', parentPhone: '919833445566', currentLevel: 5, adaptiveDifficulty: 8, points: 1420, status: 'ACTIVE', createdAt: isoDaysAgo(82) },
    { id: 'stu-vivaan', name: 'Vivaan Gupta', username: 'vivaan505', pin: '5555', batchId: b1, parentName: 'Meera Sharma', parentPhone: '919876543210', currentLevel: 1, adaptiveDifficulty: 4, points: 190, status: 'ACTIVE', createdAt: isoDaysAgo(25) },
    { id: 'stu-ira', name: 'Ira Menon', username: 'ira606', pin: '6666', batchId: b3, parentName: 'Kavita Menon', parentPhone: '919844556677', currentLevel: 4, adaptiveDifficulty: 7, points: 980, status: 'ACTIVE', createdAt: isoDaysAgo(65) }
  ];

  const makeAttempts = (level: number, total: number, correct: number, seed: number, forceTag?: FormulaTag) => {
    const qs = generateQuestionSet(level, total, 4, seed, 5, forceTag);
    return qs.map((q, idx) => {
      const ok = idx < correct;
      return {
        question: q.displayText,
        terms: q.terms,
        operation: q.operation,
        userAnswer: ok ? q.answer : q.answer + (idx % 2 === 0 ? 1 : -1),
        correctAnswer: q.answer,
        isCorrect: ok,
        timeMs: 3200 + ((idx * 537) % 3400),
        formulaTags: q.formulaTags
      };
    });
  };

  const sessions: SessionRecord[] = [
    // Aarav: ready for promotion or nearly there, rising streak
    { id: 's-1', studentId: 'stu-aarav', studentName: 'Aarav Sharma', levelId: 1, mode: 'DRILL', difficulty: 5, totalQuestions: 10, correctCount: 8, durationSeconds: 62, createdAt: isoDaysAgo(5), attempts: makeAttempts(1, 10, 8, 101) },
    { id: 's-2', studentId: 'stu-aarav', studentName: 'Aarav Sharma', levelId: 1, mode: 'FLASH', difficulty: 5, totalQuestions: 10, correctCount: 9, durationSeconds: 51, createdAt: isoDaysAgo(3), attempts: makeAttempts(1, 10, 9, 102) },
    { id: 's-3', studentId: 'stu-aarav', studentName: 'Aarav Sharma', levelId: 1, mode: 'DRILL', difficulty: 6, totalQuestions: 10, correctCount: 10, durationSeconds: 44, createdAt: isoDaysAgo(2), attempts: makeAttempts(1, 10, 10, 103) },
    { id: 's-4', studentId: 'stu-aarav', studentName: 'Aarav Sharma', levelId: 1, mode: 'AUDIO', difficulty: 6, totalQuestions: 10, correctCount: 9, durationSeconds: 55, createdAt: isoDaysAgo(1), attempts: makeAttempts(1, 10, 9, 104) },
    { id: 's-5', studentId: 'stu-aarav', studentName: 'Aarav Sharma', levelId: 1, mode: 'DRILL', difficulty: 6, totalQuestions: 10, correctCount: 10, durationSeconds: 39, createdAt: isoDaysAgo(0, 10), attempts: makeAttempts(1, 10, 10, 105) },
    // Diya: strong Level 2
    { id: 's-6', studentId: 'stu-diya', studentName: 'Diya Patel', levelId: 2, mode: 'DRILL', difficulty: 6, totalQuestions: 10, correctCount: 7, durationSeconds: 68, createdAt: isoDaysAgo(6), attempts: makeAttempts(2, 10, 7, 201, 'SMALL_FRIEND') },
    { id: 's-7', studentId: 'stu-diya', studentName: 'Diya Patel', levelId: 2, mode: 'DRILL', difficulty: 6, totalQuestions: 10, correctCount: 8, durationSeconds: 58, createdAt: isoDaysAgo(4), attempts: makeAttempts(2, 10, 8, 202, 'SMALL_FRIEND') },
    { id: 's-8', studentId: 'stu-diya', studentName: 'Diya Patel', levelId: 2, mode: 'FLASH', difficulty: 7, totalQuestions: 10, correctCount: 9, durationSeconds: 49, createdAt: isoDaysAgo(2), attempts: makeAttempts(2, 10, 9, 203, 'SMALL_FRIEND') },
    { id: 's-9', studentId: 'stu-diya', studentName: 'Diya Patel', levelId: 2, mode: 'CLINIC', difficulty: 7, totalQuestions: 10, correctCount: 9, durationSeconds: 46, createdAt: isoDaysAgo(0, 9), attempts: makeAttempts(2, 10, 9, 204, 'BIG_FRIEND') },
    // Kabir: watch/high churn demo (gap + accuracy dip)
    { id: 's-10', studentId: 'stu-kabir', studentName: 'Kabir Verma', levelId: 3, mode: 'DRILL', difficulty: 6, totalQuestions: 10, correctCount: 7, durationSeconds: 78, createdAt: isoDaysAgo(12), attempts: makeAttempts(3, 10, 7, 301, 'BIG_FRIEND') },
    { id: 's-11', studentId: 'stu-kabir', studentName: 'Kabir Verma', levelId: 3, mode: 'DRILL', difficulty: 5, totalQuestions: 10, correctCount: 5, durationSeconds: 92, createdAt: isoDaysAgo(8), attempts: makeAttempts(3, 10, 5, 302, 'BIG_FRIEND') },
    // Ananya: Olympiad star
    { id: 's-12', studentId: 'stu-ananya', studentName: 'Ananya Rao', levelId: 5, mode: 'SPRINT', difficulty: 8, totalQuestions: 10, correctCount: 10, durationSeconds: 36, createdAt: isoDaysAgo(3), attempts: makeAttempts(5, 10, 10, 401, 'MULTIPLY') },
    { id: 's-13', studentId: 'stu-ananya', studentName: 'Ananya Rao', levelId: 5, mode: 'FLASH', difficulty: 8, totalQuestions: 10, correctCount: 9, durationSeconds: 38, createdAt: isoDaysAgo(1), attempts: makeAttempts(5, 10, 9, 402, 'DIVIDE') },
    // Ira: steady climber
    { id: 's-14', studentId: 'stu-ira', studentName: 'Ira Menon', levelId: 4, mode: 'DRILL', difficulty: 7, totalQuestions: 10, correctCount: 8, durationSeconds: 59, createdAt: isoDaysAgo(4), attempts: makeAttempts(4, 10, 8, 501, 'MULTIPLY') },
    { id: 's-15', studentId: 'stu-ira', studentName: 'Ira Menon', levelId: 4, mode: 'AUDIO', difficulty: 7, totalQuestions: 10, correctCount: 8, durationSeconds: 61, createdAt: isoDaysAgo(1), attempts: makeAttempts(4, 10, 8, 502) },
    // Vivaan: new learner (sibling of Aarav!)
    { id: 's-16', studentId: 'stu-vivaan', studentName: 'Vivaan Gupta', levelId: 1, mode: 'DRILL', difficulty: 4, totalQuestions: 10, correctCount: 6, durationSeconds: 89, createdAt: isoDaysAgo(3), attempts: makeAttempts(1, 10, 6, 601) }
  ];

  const attendance: Record<string, AttendanceRecord[]> = {
    [`${b1}:${dateDaysAgo(2)}`]: [
      { studentId: 'stu-aarav', status: 'Present' },
      { studentId: 'stu-vivaan', status: 'Present' }
    ],
    [`${b1}:${dateDaysAgo(0)}`]: [
      { studentId: 'stu-aarav', status: 'Present' },
      { studentId: 'stu-vivaan', status: 'Late' }
    ],
    [`${b2}:${dateDaysAgo(7)}`]: [
      { studentId: 'stu-diya', status: 'Present' },
      { studentId: 'stu-kabir', status: 'Absent' }
    ],
    [`${b2}:${dateDaysAgo(1)}`]: [
      { studentId: 'stu-diya', status: 'Present' },
      { studentId: 'stu-kabir', status: 'Absent' }
    ],
    [`${b3}:${dateDaysAgo(1)}`]: [
      { studentId: 'stu-ananya', status: 'Present' },
      { studentId: 'stu-ira', status: 'Present' }
    ]
  };

  const feePlans: FeePlan[] = [
    { id: 'plan-std', name: 'Monthly Academy Plan', amount: 1800, billingCycle: 'MONTHLY' },
    { id: 'plan-pro', name: 'Olympiad Intensive', amount: 4800, billingCycle: 'QUARTERLY' }
  ];

  const yr = new Date().getFullYear();
  const invoices: Invoice[] = [
    { id: 'inv-1', studentId: 'stu-aarav', studentName: 'Aarav Sharma', label: 'Monthly Tuition · Current', amount: 1800, dueDate: dateDaysAgo(-5), status: 'PAID', paidAt: isoDaysAgo(6), paymentMethod: 'UPI', receiptNumber: formatReceiptNumber(yr, 1) },
    { id: 'inv-2', studentId: 'stu-diya', studentName: 'Diya Patel', label: 'Monthly Tuition · Current', amount: 1800, dueDate: dateDaysAgo(-5), status: 'PAID', paidAt: isoDaysAgo(4), paymentMethod: 'RAZORPAY', receiptNumber: formatReceiptNumber(yr, 2) },
    { id: 'inv-3', studentId: 'stu-kabir', studentName: 'Kabir Verma', label: 'Monthly Tuition · Overdue', amount: 1800, dueDate: dateDaysAgo(8), status: 'OVERDUE' },
    { id: 'inv-4', studentId: 'stu-ananya', studentName: 'Ananya Rao', label: 'Olympiad Term Pack', amount: 4800, dueDate: dateDaysAgo(-10), status: 'PENDING' },
    { id: 'inv-5', studentId: 'stu-ira', studentName: 'Ira Menon', label: 'Monthly Tuition · Current', amount: 1800, dueDate: dateDaysAgo(-2), status: 'PAID', paidAt: isoDaysAgo(1), paymentMethod: 'CASH', receiptNumber: formatReceiptNumber(yr, 3) }
  ];

  const announcements: Announcement[] = [
    {
      id: 'ann-1',
      title: 'Winter Speed Anzan Championship Open!',
      message: 'All batches can now attempt the 10-question seeded Sprint in the Arena. Top 3 earn printable championship certificates!',
      audience: 'ALL',
      createdAt: isoDaysAgo(1)
    },
    {
      id: 'ann-2',
      title: 'New Audio Dictation Practice Tip',
      message: 'Parents: try the Hands-Free Listening mode with eyes closed for 5 minutes daily — it builds true mental Soroban visualization.',
      audience: 'PARENTS',
      createdAt: isoDaysAgo(3)
    }
  ];

  const competitions: Competition[] = [
    {
      id: 'comp-winter',
      title: 'Winter Speed Soroban Cup',
      level: 2,
      questionCount: 10,
      timeLimitSeconds: 180,
      seed: 202612,
      status: 'OPEN',
      createdAt: isoDaysAgo(2),
      entries: [
        { studentId: 'stu-ananya', studentName: 'Ananya Rao', score: 10, totalQuestions: 10, durationSeconds: 34, submittedAt: isoDaysAgo(1, 14) },
        { studentId: 'stu-diya', studentName: 'Diya Patel', score: 9, totalQuestions: 10, durationSeconds: 47, submittedAt: isoDaysAgo(1, 15) },
        { studentId: 'stu-aarav', studentName: 'Aarav Sharma', score: 9, totalQuestions: 10, durationSeconds: 52, submittedAt: isoDaysAgo(1, 16) },
        { studentId: 'stu-ira', studentName: 'Ira Menon', score: 8, totalQuestions: 10, durationSeconds: 49, submittedAt: isoDaysAgo(0, 11) }
      ]
    }
  ];

  return {
    centreName: 'BrightBeads Abacus Academy',
    ownerName: 'Aditi Kulkarni',
    currency: 'INR',
    receiptSeq: 3,
    sorobanTheme: 'walnut',
    sorobanRods: 13,
    batches,
    students,
    sessions,
    attendance,
    feePlans,
    invoices,
    announcements,
    competitions
  };
}

export function createEmptyAcademy(): DemoData {
  return {
    centreName: 'My Abacus Centre',
    ownerName: 'Centre Owner',
    currency: 'INR',
    receiptSeq: 0,
    sorobanTheme: 'walnut',
    sorobanRods: 13,
    batches: [],
    students: [],
    sessions: [],
    attendance: {},
    feePlans: [{ id: 'plan-std', name: 'Monthly Tuition', amount: 1500, billingCycle: 'MONTHLY' }],
    invoices: [],
    announcements: [],
    competitions: []
  };
}

export function readData(): DemoData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<DemoData>;
      return { ...createSeededAcademy(), ...parsed };
    }
    const legacy = localStorage.getItem(LEGACY_KEY);
    if (legacy) {
      const old = JSON.parse(legacy);
      if (Array.isArray(old.students) && old.students.length > 0) {
        const seed = createSeededAcademy();
        return {
          ...seed,
          centreName: old.centreName ?? seed.centreName,
          batches: old.batches ?? seed.batches,
          students: old.students.map((s: any) => ({
            parentName: '',
            parentPhone: '',
            adaptiveDifficulty: 5,
            points: 0,
            status: 'ACTIVE',
            ...s
          }))
        };
      }
    }
    const seeded = createSeededAcademy();
    writeData(seeded);
    return seeded;
  } catch {
    return createSeededAcademy();
  }
}

export function writeData(data: DemoData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore quota errors
  }
}

export function parseCsvStudents(csvText: string): {
  valid: { name: string; batchName: string; parentName: string; parentPhone: string; level: number }[];
  errors: { row: number; reason: string }[];
} {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const valid: { name: string; batchName: string; parentName: string; parentPhone: string; level: number }[] = [];
  const errors: { row: number; reason: string }[] = [];

  lines.forEach((line, idx) => {
    const parts = line.split(',').map((p) => p.trim());
    // Skip header row if detected
    if (idx === 0 && parts[0].toLowerCase() === 'name') return;
    const [name = '', batchName = '', parentName = '', parentPhone = '', levelRaw = '1'] = parts;
    if (name.length < 2) {
      errors.push({ row: idx + 1, reason: 'Name must be at least 2 characters' });
      return;
    }
    const level = Number(levelRaw || 1);
    if (!Number.isInteger(level) || level < 1 || level > 8) {
      errors.push({ row: idx + 1, reason: `Level "${levelRaw}" must be 1–8` });
      return;
    }
    valid.push({ name, batchName, parentName, parentPhone, level });
  });
  return { valid, errors };
}

export function attendanceToCsv(data: DemoData, batchId: string): string {
  const students = data.students.filter((s) => s.batchId === batchId && s.status === 'ACTIVE');
  const keys = Object.keys(data.attendance)
    .filter((k) => k.startsWith(`${batchId}:`))
    .sort();
  const dates = keys.map((k) => k.split(':')[1]);
  const header = ['Student', 'Username', ...dates, 'Attendance %'].join(',');
  const rows = students.map((s) => {
    let attended = 0;
    const cells = dates.map((date) => {
      const rec = (data.attendance[`${batchId}:${date}`] ?? []).find((r) => r.studentId === s.id);
      if (rec?.status === 'Present' || rec?.status === 'Late') attended += 1;
      return rec?.status ?? '-';
    });
    const pct = dates.length > 0 ? `${Math.round((attended / dates.length) * 100)}%` : 'N/A';
    return [`"${s.name}"`, s.username, ...cells, pct].join(',');
  });
  return [header, ...rows].join('\n');
}

export function downloadTextFile(filename: string, content: string, mime = 'text/csv;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
