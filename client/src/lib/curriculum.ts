import { classifyDigitStep } from './abacusMath';

export type FormulaTag =
  | 'DIRECT'
  | 'SMALL_FRIEND'
  | 'BIG_FRIEND'
  | 'COMBO'
  | 'MULTIPLY'
  | 'DIVIDE'
  | 'DECIMAL'
  | 'SQUARE';

export type OperationType =
  | 'ADDITION'
  | 'ADDITION_SUBTRACTION'
  | 'MULTIPLICATION'
  | 'DIVISION'
  | 'DECIMAL'
  | 'SQUARE';

export type GeneratedQuestion = {
  terms: number[];
  answer: number;
  operation: OperationType;
  displayText: string;
  formulaTags: FormulaTag[];
  level: number;
  difficulty: number;
  seed: number;
};

export type LevelConfig = {
  level: number;
  title: string;
  shortName: string;
  description: string;
  belt: string;
  beltColor: string;
  defaultTerms: number;
  minAccuracy: number;
  minSpeedSec: number;
  minSessions: number;
  recommendedRods: number;
};

export const CURRICULUM_LEVELS: LevelConfig[] = [
  { level: 1, title: 'Level 1 · Direct Beads', shortName: 'Direct', description: 'Single-digit add/sub (0–9) with zero carry or borrow.', belt: 'White Belt', beltColor: '#e2e8f0', defaultTerms: 4, minAccuracy: 80, minSpeedSec: 8, minSessions: 3, recommendedRods: 5 },
  { level: 2, title: 'Level 2 · Small Friends', shortName: 'Small Friends', description: 'Complements of 5 (+4 = +5 − 1) across 1–2 digit sums.', belt: 'Yellow Belt', beltColor: '#facc15', defaultTerms: 4, minAccuracy: 82, minSpeedSec: 7.5, minSessions: 4, recommendedRods: 7 },
  { level: 3, title: 'Level 3 · Big Friends', shortName: 'Big Friends', description: 'Complements of 10 (+8 = +10 − 2) & carries.', belt: 'Orange Belt', beltColor: '#fb923c', defaultTerms: 5, minAccuracy: 82, minSpeedSec: 7, minSessions: 5, recommendedRods: 9 },
  { level: 4, title: 'Level 4 · Mixed & 2×1 Multiply', shortName: 'Multiply I', description: 'Mixed friends plus rapid 2-digit × 1-digit multiplication.', belt: 'Green Belt', beltColor: '#34d399', defaultTerms: 4, minAccuracy: 84, minSpeedSec: 7, minSessions: 5, recommendedRods: 11 },
  { level: 5, title: 'Level 5 · Multiply & Division', shortName: 'Mul & Div', description: '3×1 / 2×2 multiplication and exact integer division.', belt: 'Blue Belt', beltColor: '#38bdf8', defaultTerms: 4, minAccuracy: 85, minSpeedSec: 8, minSessions: 6, recommendedRods: 13 },
  { level: 6, title: 'Level 6 · Speed Anzan Chains', shortName: 'Speed Anzan', description: 'High-speed 2–3 digit signed sequences for mental sight.', belt: 'Purple Belt', beltColor: '#a78bfa', defaultTerms: 5, minAccuracy: 85, minSpeedSec: 6.5, minSessions: 6, recommendedRods: 13 },
  { level: 7, title: 'Level 7 · Decimal Precision', shortName: 'Decimals', description: 'Exact tenths arithmetic with Soroban alignment.', belt: 'Red Belt', beltColor: '#fb7185', defaultTerms: 4, minAccuracy: 86, minSpeedSec: 8, minSessions: 6, recommendedRods: 13 },
  { level: 8, title: 'Level 8 · Grandmaster Olympiad', shortName: 'Olympiad', description: 'Championship squares, large chains & lightning division.', belt: 'Black Belt', beltColor: '#fbbf24', defaultTerms: 5, minAccuracy: 88, minSpeedSec: 7, minSessions: 8, recommendedRods: 17 }
];

export function createRng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function formatSignedChain(terms: number[]): string {
  return terms
    .map((t, i) => (i === 0 ? String(t) : `${t < 0 ? '−' : '+'} ${Math.abs(t)}`))
    .join(' ');
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

export function generateQuestion(options: {
  level: number;
  termsCount: number;
  seed?: number;
  difficulty?: number;
  targetFormula?: FormulaTag;
}): GeneratedQuestion {
  const { level, termsCount, seed = Date.now(), difficulty = 5, targetFormula } = options;
  if (!Number.isInteger(level) || level < 1 || level > 8) {
    throw new RangeError('Supported levels: 1..8');
  }
  const clampedDiff = Math.max(1, Math.min(10, Math.round(difficulty)));
  const random = createRng(seed);
  const pick = (max: number) => Math.floor(random() * max);

  if (targetFormula === 'SQUARE' || (level === 8 && random() < 0.25)) {
    const base = 11 + pick(15 + clampedDiff * 4);
    return { terms: [base, base], answer: base * base, operation: 'SQUARE', displayText: `${base}²`, formulaTags: ['SQUARE', 'MULTIPLY'], level, difficulty: clampedDiff, seed };
  }

  if (targetFormula === 'DIVIDE' || (level === 5 && random() < 0.45) || (level === 8 && random() < 0.25)) {
    const divisor = level >= 8 ? 11 + pick(18) : 2 + pick(7 + Math.floor(clampedDiff / 2));
    const quotient = level >= 8 ? 12 + pick(30 + clampedDiff * 3) : 6 + pick(18 + clampedDiff * 4);
    const dividend = divisor * quotient;
    return { terms: [dividend, divisor], answer: quotient, operation: 'DIVISION', displayText: `${dividend} ÷ ${divisor}`, formulaTags: ['DIVIDE'], level, difficulty: clampedDiff, seed };
  }

  if (targetFormula === 'MULTIPLY' || (level === 4 && random() < 0.55) || (level === 5 && random() < 0.75)) {
    if (level === 4) {
      const a = 12 + pick(40 + clampedDiff * 4);
      const b = 2 + pick(7);
      return { terms: [a, b], answer: a * b, operation: 'MULTIPLICATION', displayText: `${a} × ${b}`, formulaTags: ['MULTIPLY'], level, difficulty: clampedDiff, seed };
    }
    const a = 21 + pick(100 + clampedDiff * 25);
    const b = clampedDiff >= 6 ? 11 + pick(19) : 3 + pick(7);
    return { terms: [a, b], answer: a * b, operation: 'MULTIPLICATION', displayText: `${a} × ${b}`, formulaTags: ['MULTIPLY'], level, difficulty: clampedDiff, seed };
  }

  if (targetFormula === 'DECIMAL' || level === 7) {
    const count = Math.min(termsCount, 4);
    const tenths: number[] = [];
    let sumTenths = 15 + pick(90 + clampedDiff * 8);
    tenths.push(sumTenths);
    for (let i = 1; i < count; i++) {
      const mag = 4 + pick(45 + clampedDiff * 4);
      const sign = random() > 0.42 && sumTenths > mag ? -1 : 1;
      tenths.push(sign * mag);
      sumTenths += sign * mag;
    }
    const terms = tenths.map((t) => round1(t / 10));
    return { terms, answer: round1(sumTenths / 10), operation: 'DECIMAL', displayText: formatSignedChain(terms), formulaTags: ['DECIMAL'], level, difficulty: clampedDiff, seed };
  }

  const terms: number[] = [];
  const tags = new Set<FormulaTag>();
  let total =
    level === 1 ? pick(10) : level === 2 ? (clampedDiff >= 6 ? 10 + pick(40) : pick(20)) : level === 3 ? 10 + pick(40 + clampedDiff * 4) : 20 + pick(100 + clampedDiff * 12);
  terms.push(total);

  for (let i = 1; i < termsCount; i++) {
    let candidates: number[] = [];
    if (level === 1) {
      for (let n = -9; n <= 9; n++) if (n !== 0 && total + n >= 0 && total + n <= 9) candidates.push(n);
    } else if (level === 2) {
      candidates = [5, -5, 1, 2, 3, 4, -1, -2, -3, -4].filter((n) => total + n >= 0 && total + n <= 99);
      candidates = candidates.filter((n) => Math.abs(n) === 5 || ((total % 10) + n >= 0 && (total % 10) + n <= 9));
    } else if (level === 3) {
      candidates = [10, -10, 1, 2, 3, 4, 5, 6, 7, 8, 9, -1, -2, -3, -4, -5, -6, -7, -8, -9].filter((n) => total + n >= 0 && total + n <= 999);
    } else {
      const span = level === 6 ? 12 + clampedDiff * 8 : 25 + clampedDiff * 20;
      for (let tries = 0; tries < 24; tries++) {
        const mag = (level === 6 ? 5 : 10) + pick(span);
        const sign = random() > 0.44 ? 1 : -1;
        if (total + sign * mag >= 0 && total + sign * mag <= 99_999) candidates.push(sign * mag);
      }
      if (!candidates.length) candidates.push(1 + pick(9));
    }

    if (targetFormula && ['SMALL_FRIEND', 'BIG_FRIEND', 'COMBO', 'DIRECT'].includes(targetFormula)) {
      const matching = candidates.filter((n) => classifyDigitStep(total % 10, n) === targetFormula);
      if (matching.length) candidates = matching;
    } else if (level === 2) {
      const sf = candidates.filter((n) => classifyDigitStep(total % 10, n) === 'SMALL_FRIEND');
      if (sf.length && random() < 0.65) candidates = sf;
    } else if (level === 3) {
      const bf = candidates.filter((n) => classifyDigitStep(total % 10, n) === 'BIG_FRIEND');
      if (bf.length && random() < 0.65) candidates = bf;
    }

    if (!candidates.length) { terms.push(0); continue; }
    const delta = candidates[pick(candidates.length)];
    tags.add(classifyDigitStep(total % 10, delta));
    terms.push(delta);
    total += delta;
  }

  if (!tags.size) tags.add('DIRECT');
  return {
    terms,
    answer: total,
    operation: terms.slice(1).some((n) => n < 0) ? 'ADDITION_SUBTRACTION' : 'ADDITION',
    displayText: formatSignedChain(terms),
    formulaTags: Array.from(tags),
    level,
    difficulty: clampedDiff,
    seed
  };
}

export function generateQuestionSet(
  level: number,
  count: number,
  termsCount = 4,
  baseSeed = Date.now(),
  difficulty = 5,
  targetFormula?: FormulaTag
): GeneratedQuestion[] {
  return Array.from({ length: count }, (_, i) =>
    generateQuestion({ level, termsCount, seed: (baseSeed + i * 7919) >>> 0, difficulty, targetFormula })
  );
}
