export type RodState = { heaven: boolean; earth: number };

export type FormulaKind = 'DIRECT' | 'SMALL_FRIEND' | 'BIG_FRIEND' | 'COMBO' | 'RESET';

export type RodMoveInstruction = {
  rodIndex: number; // 0 = rightmost (units), 1 = tens, ...
  placeLabel: string;
  delta: number;
  formula: FormulaKind;
  heavenAction: 'DOWN' | 'UP' | 'NONE';
  earthDelta: number; // positive = push up toward beam, negative = pull down away
  tip: string;
};

export type SorobanMoveGuide = {
  fromValue: number;
  delta: number;
  toValue: number;
  formula: FormulaKind;
  headline: string;
  steps: RodMoveInstruction[];
  targetRods: RodState[];
};

const PLACE_NAMES = ['Ones', 'Tens', 'Hundreds', 'Thousands', 'Ten-Thousands', 'Lakhs', 'Millions'];

export function numberToRods(value: number, rods = 13): RodState[] {
  if (!Number.isSafeInteger(value) || value < 0 || value > 9_999_999_999) {
    throw new RangeError('Invalid soroban value: expected integer 0..9,999,999,999');
  }
  if (!Number.isInteger(rods) || rods < 1 || rods > 17) {
    throw new RangeError('Invalid rod count: expected 1..17');
  }
  return String(value)
    .padStart(rods, '0')
    .slice(-rods)
    .split('')
    .map(Number)
    .map((d) => ({ heaven: d >= 5, earth: d % 5 }));
}

export function rodsToNumber(states: RodState[]): number {
  if (states.length < 1 || states.length > 17) {
    throw new RangeError('Invalid rod count: expected 1..17');
  }
  return states.reduce((n, s) => {
    if (!Number.isInteger(s.earth) || s.earth < 0 || s.earth > 4) {
      throw new RangeError('Invalid earth bead count: expected 0..4');
    }
    return n * 10 + (s.heaven ? 5 : 0) + s.earth;
  }, 0);
}

export function bigIntToRods(value: bigint, rods = 13): RodState[] {
  if (value < 0n) throw new RangeError('Soroban value must be non-negative');
  if (!Number.isInteger(rods) || rods < 1 || rods > 17) {
    throw new RangeError('Invalid rod count: expected 1..17');
  }
  const max = 10n ** BigInt(rods) - 1n;
  if (value > max) throw new RangeError(`Value exceeds ${rods}-rod capacity`);
  return value
    .toString()
    .padStart(rods, '0')
    .split('')
    .map((ch) => {
      const d = Number(ch);
      return { heaven: d >= 5, earth: d % 5 };
    });
}

export function rodsToBigInt(states: RodState[]): bigint {
  if (states.length < 1 || states.length > 17) {
    throw new RangeError('Invalid rod count: expected 1..17');
  }
  let total = 0n;
  for (const s of states) {
    if (!Number.isInteger(s.earth) || s.earth < 0 || s.earth > 4) {
      throw new RangeError('Invalid earth bead count: expected 0..4');
    }
    total = total * 10n + BigInt((s.heaven ? 5 : 0) + s.earth);
  }
  return total;
}

export function classifyDigitStep(fromDigit: number, signedDelta: number): Exclude<FormulaKind, 'RESET'> {
  if (signedDelta === 0) return 'DIRECT';
  const next = fromDigit + signedDelta;
  const fromHeaven = fromDigit >= 5;
  const fromEarth = fromDigit % 5;

  if (next < 0 || next > 9) {
    const modNext = ((next % 10) + 10) % 10;
    const toHeaven = modNext >= 5;
    const toEarth = modNext % 5;
    const heavenChanged = toHeaven !== fromHeaven;
    const earthMovesOpposite =
      (signedDelta > 0 && toEarth > fromEarth) || (signedDelta < 0 && toEarth < fromEarth);
    if (heavenChanged && earthMovesOpposite) return 'COMBO';
    return 'BIG_FRIEND';
  }

  const toHeaven = next >= 5;
  const toEarth = next % 5;
  const heavenChanged = toHeaven !== fromHeaven;
  if (!heavenChanged) return 'DIRECT';

  const earthOpposite =
    (signedDelta > 0 && toEarth < fromEarth) || (signedDelta < 0 && toEarth > fromEarth);
  return earthOpposite ? 'SMALL_FRIEND' : 'DIRECT';
}

export function explainSorobanMove(
  fromValue: number,
  delta: number,
  rods = 13
): SorobanMoveGuide {
  const toValue = fromValue + delta;
  if (fromValue < 0 || toValue < 0 || toValue > 9_999_999_999) {
    return {
      fromValue,
      delta,
      toValue: Math.max(0, Math.min(9_999_999_999, toValue)),
      formula: 'RESET',
      headline: 'Adjust value within Soroban range.',
      steps: [],
      targetRods: numberToRods(Math.max(0, Math.min(9_999_999_999, toValue)), rods)
    };
  }

  const absDelta = Math.abs(delta);
  const sign = delta >= 0 ? 1 : -1;
  const digitCount = Math.max(String(fromValue).length, String(toValue).length, String(absDelta).length);
  const steps: RodMoveInstruction[] = [];
  let running = fromValue;
  let overallFormula: FormulaKind = 'DIRECT';

  // Process from highest place value to ones (authentic Soroban left-to-right mental flow)
  for (let p = digitCount - 1; p >= 0; p--) {
    const power = 10 ** p;
    const placeDigit = Math.floor(absDelta / power) % 10;
    if (placeDigit === 0) continue;

    const placeBefore = Math.floor(running / power) % 10;
    const signedStep = sign * placeDigit;
    const formula = classifyDigitStep(placeBefore, signedStep);

    if (formula === 'COMBO') overallFormula = 'COMBO';
    else if (formula === 'BIG_FRIEND' && overallFormula !== 'COMBO') overallFormula = 'BIG_FRIEND';
    else if (formula === 'SMALL_FRIEND' && overallFormula === 'DIRECT') overallFormula = 'SMALL_FRIEND';

    const beforeAfter = running + signedStep * power;
    const afterDigit = Math.floor(beforeAfter / power) % 10;
    const fromHeaven = placeBefore >= 5;
    const toHeaven = afterDigit >= 5;
    const fromEarth = placeBefore % 5;
    const toEarth = afterDigit % 5;
    const heavenAction: RodMoveInstruction['heavenAction'] =
      fromHeaven === toHeaven ? 'NONE' : toHeaven ? 'DOWN' : 'UP';
    const earthDelta = toEarth - fromEarth;
    const placeLabel = PLACE_NAMES[p] ?? `10^${p}`;

    let tip = '';
    if (formula === 'DIRECT') {
      if (heavenAction === 'DOWN' && earthDelta > 0) tip = `Pinch! Heaven bead down (+5) and push ${earthDelta} Earth bead${earthDelta > 1 ? 's' : ''} up.`;
      else if (heavenAction === 'UP' && earthDelta < 0) tip = `Release Heaven bead up (−5) and pull ${Math.abs(earthDelta)} Earth bead${Math.abs(earthDelta) > 1 ? 's' : ''} down.`;
      else if (heavenAction === 'DOWN') tip = `Slide Heaven bead down to touch the beam (+5).`;
      else if (heavenAction === 'UP') tip = `Slide Heaven bead up away from the beam (−5).`;
      else if (earthDelta > 0) tip = `Push ${earthDelta} Earth bead${earthDelta > 1 ? 's' : ''} up to the beam.`;
      else tip = `Pull ${Math.abs(earthDelta)} Earth bead${Math.abs(earthDelta) > 1 ? 's' : ''} down from the beam.`;
    } else if (formula === 'SMALL_FRIEND') {
      const friend = 5 - placeDigit;
      if (signedStep > 0) tip = `Small Friend (+${placeDigit} = +5 − ${friend}): Push Heaven down (+5) and pull ${friend} Earth bead${friend > 1 ? 's' : ''} down.`;
      else tip = `Small Friend (−${placeDigit} = −5 + ${friend}): Lift Heaven up (−5) and push ${friend} Earth bead${friend > 1 ? 's' : ''} up.`;
    } else if (formula === 'BIG_FRIEND') {
      const friend = 10 - placeDigit;
      if (signedStep > 0) tip = `Big Friend (+${placeDigit} = +10 − ${friend}): Add 1 to the rod on the left (+10), take away ${friend} here.`;
      else tip = `Big Friend (−${placeDigit} = −10 + ${friend}): Borrow 1 from the rod on the left (−10), add ${friend} here.`;
    } else {
      const friend = 10 - placeDigit;
      const smallPart = Math.abs(5 - friend);
      if (signedStep > 0) tip = `Combo (+${placeDigit}): +10 on left rod, then −${friend} (−5 + ${smallPart}) here.`;
      else tip = `Combo (−${placeDigit}): −10 on left rod, then +${friend} (+5 − ${smallPart}) here.`;
    }

    steps.push({
      rodIndex: p,
      placeLabel,
      delta: signedStep,
      formula,
      heavenAction,
      earthDelta,
      tip
    });

    running = beforeAfter;
  }

  const labelMap: Record<FormulaKind, string> = {
    DIRECT: 'Direct Move — no complement formula needed',
    SMALL_FRIEND: 'Small Friend Rule (Friend of 5)',
    BIG_FRIEND: 'Big Friend Rule (Friend of 10)',
    COMBO: 'Combination Rule (Friend of 10 + 5)',
    RESET: 'Reset'
  };

  return {
    fromValue,
    delta,
    toValue,
    formula: overallFormula,
    headline: labelMap[overallFormula],
    steps,
    targetRods: numberToRods(toValue, rods)
  };
}
