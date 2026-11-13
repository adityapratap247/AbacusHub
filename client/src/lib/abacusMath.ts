
export type RodState = { heaven: boolean; earth: number };

export function numberToRods(value: number, rods = 13): RodState[] {
  if (!Number.isSafeInteger(value) || value < 0 || value > 9_999_999_999) {
    throw new RangeError('Value must be an integer from 0 to 9,999,999,999');
  }
  if (!Number.isInteger(rods) || rods < 1 || rods > 13) throw new RangeError('rods must be 1..13');
  const digits = String(value).padStart(rods, '0').slice(-rods).split('').map(Number);
  return digits.map((digit) => ({ heaven: digit >= 5, earth: digit % 5 }));
}

export function rodsToNumber(states: RodState[]): number {
  if (states.length < 1 || states.length > 13) throw new RangeError('Expected 1..13 rods');
  return states.reduce((total, state) => {
    if (!Number.isInteger(state.earth) || state.earth < 0 || state.earth > 4) throw new RangeError('earth must be 0..4');
    const digit = (state.heaven ? 5 : 0) + state.earth;
    return total * 10 + digit;
  }, 0);
}
