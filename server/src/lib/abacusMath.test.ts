import { describe, expect, it } from 'vitest';
import {
  bigIntToRods,
  classifyDigitStep,
  explainSorobanMove,
  numberToRods,
  rodsToBigInt,
  rodsToNumber
} from './abacusMath.js';

describe('abacusMath', () => {
  it('round-trips boundary and sampled integers across 0..9,999,999,999', () => {
    const boundaries = [
      0, 1, 4, 5, 9, 10, 49, 50, 99, 100, 999, 1000, 12345, 999999, 123456789, 9_999_999_999
    ];
    for (const n of boundaries) {
      expect(rodsToNumber(numberToRods(n, 13))).toBe(n);
    }
    // Deterministic stride check across full range (fast, zero timeout)
    for (let i = 0; i < 5000; i++) {
      const val = Math.floor((i * 1999993) % 10_000_000_000);
      expect(rodsToNumber(numberToRods(val, 13))).toBe(val);
    }
  });

  it('supports 5..17 rods via BigInt bijection', () => {
    const big = 98_765_432_109_876_543n;
    const rods = bigIntToRods(big, 17);
    expect(rods).toHaveLength(17);
    expect(rodsToBigInt(rods)).toBe(big);
    expect(rodsToBigInt(bigIntToRods(0n, 5))).toBe(0n);
  });

  it('rejects out-of-range values and rod counts', () => {
    expect(() => numberToRods(-1)).toThrow(RangeError);
    expect(() => numberToRods(10_000_000_000)).toThrow(RangeError);
    expect(() => numberToRods(42, 0)).toThrow(RangeError);
    expect(() => numberToRods(42, 18)).toThrow(RangeError);
    expect(() => rodsToNumber([{ heaven: false, earth: 5 }])).toThrow(RangeError);
  });

  it('classifies Direct, Small Friend, Big Friend, and Combo moves accurately', () => {
    expect(classifyDigitStep(1, 2)).toBe('DIRECT');
    expect(classifyDigitStep(3, 4)).toBe('SMALL_FRIEND'); // +4 = +5 - 1
    expect(classifyDigitStep(6, -3)).toBe('SMALL_FRIEND'); // -3 = -5 + 2
    expect(classifyDigitStep(7, 8)).toBe('BIG_FRIEND'); // +8 = +10 - 2
    expect(classifyDigitStep(6, 6)).toBe('COMBO'); // +6 = +10 - 5 + 1
  });

  it('explains step-by-step Soroban moves for kids and parents', () => {
    const sf = explainSorobanMove(3, 4, 7);
    expect(sf.toValue).toBe(7);
    expect(sf.formula).toBe('SMALL_FRIEND');
    expect(sf.steps[0].tip).toContain('Small Friend');

    const bf = explainSorobanMove(7, 8, 7);
    expect(bf.toValue).toBe(15);
    expect(bf.formula).toBe('BIG_FRIEND');
    expect(bf.steps[0].tip).toContain('Big Friend');
  });
});
