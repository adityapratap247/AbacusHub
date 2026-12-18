import { describe, expect, it } from 'vitest';
import {
  CURRICULUM_LEVELS,
  generateQuestion,
  generateQuestionSet
} from './QuestionGenerator.js';

describe('QuestionGenerator (8-Level Curriculum)', () => {
  it('defines 8 progressive curriculum levels', () => {
    expect(CURRICULUM_LEVELS).toHaveLength(8);
    expect(CURRICULUM_LEVELS.map((l) => l.level)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it('is 100% deterministic for a given seed', () => {
    const a = generateQuestion({ level: 3, termsCount: 4, seed: 42, difficulty: 6 });
    const b = generateQuestion({ level: 3, termsCount: 4, seed: 42, difficulty: 6 });
    expect(a).toEqual(b);
  });

  it('keeps every Level 1 intermediate value strictly between 0 and 9', () => {
    for (let seed = 0; seed < 300; seed++) {
      const q = generateQuestion({ level: 1, termsCount: 4, seed });
      let running = q.terms[0];
      expect(running).toBeGreaterThanOrEqual(0);
      expect(running).toBeLessThanOrEqual(9);
      for (const term of q.terms.slice(1)) {
        running += term;
        expect(running).toBeGreaterThanOrEqual(0);
        expect(running).toBeLessThanOrEqual(9);
      }
      expect(running).toBe(q.answer);
    }
  });

  it('generates valid multiplication, exact division, decimals, and squares', () => {
    const mul = generateQuestion({ level: 4, termsCount: 4, seed: 10, targetFormula: 'MULTIPLY' });
    expect(mul.operation).toBe('MULTIPLICATION');
    expect(mul.terms[0] * mul.terms[1]).toBe(mul.answer);

    const div = generateQuestion({ level: 5, termsCount: 4, seed: 11, targetFormula: 'DIVIDE' });
    expect(div.operation).toBe('DIVISION');
    expect(div.terms[0] / div.terms[1]).toBe(div.answer);
    expect(Number.isInteger(div.answer)).toBe(true);

    const dec = generateQuestion({ level: 7, termsCount: 4, seed: 12 });
    expect(dec.operation).toBe('DECIMAL');
    const sum = Math.round(dec.terms.reduce((a, b) => a + b, 0) * 10) / 10;
    expect(sum).toBe(dec.answer);

    const sq = generateQuestion({ level: 8, termsCount: 4, seed: 13, targetFormula: 'SQUARE' });
    expect(sq.operation).toBe('SQUARE');
    expect(sq.terms[0] * sq.terms[0]).toBe(sq.answer);
  });

  it('produces reproducible question sets for seeded competitions', () => {
    const setA = generateQuestionSet(3, 10, 4, 202612, 6);
    const setB = generateQuestionSet(3, 10, 4, 202612, 6);
    expect(setA).toEqual(setB);
    expect(setA).toHaveLength(10);
  });

  it('rejects unsupported levels and term counts', () => {
    expect(() => generateQuestion({ level: 0, termsCount: 3 })).toThrow(RangeError);
    expect(() => generateQuestion({ level: 9, termsCount: 3 })).toThrow(RangeError);
    expect(() => generateQuestion({ level: 1, termsCount: 1 })).toThrow(RangeError);
  });
});
