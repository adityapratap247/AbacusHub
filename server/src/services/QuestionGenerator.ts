
export type GeneratedQuestion = { terms: number[]; answer: number; operation: string };
export type GeneratorOptions = { level: number; termsCount: number; seed?: number };

function rng(seed: number) {
  let state = seed >>> 0;
  return () => { state = (state * 1664525 + 1013904223) >>> 0; return state / 4294967296; };
}
export function generateQuestion({ level, termsCount, seed = Date.now() }: GeneratorOptions): GeneratedQuestion {
  if (![1,2,3].includes(level)) throw new RangeError('Supported levels: 1, 2, 3');
  if (!Number.isInteger(termsCount) || termsCount < 2 || termsCount > 4) throw new RangeError('termsCount must be 2..4');
  const random = rng(seed);
  const pick = (max: number) => Math.floor(random() * max);
  const terms: number[] = [];
  let total = level === 1 ? pick(10) : pick(20);
  terms.push(total);
  for (let i = 1; i < termsCount; i++) {
    let candidates: number[] = [];
    if (level === 1) {
      for (let n=-9;n<=9;n++) if (n!==0 && total+n>=0 && total+n<=9) candidates.push(n);
    } else if (level === 2) {
      candidates = [5,-5, 1,2,3,4,-1,-2,-3,-4].filter(n => total+n>=0 && total+n<=99);
      candidates = candidates.filter(n => Math.abs(n)===5 || (Math.abs(n)<5 && ((total%10)+n>=0 && (total%10)+n<=9)));
    } else {
      candidates = [10,-10, 1,2,3,4,5,6,7,8,9,-1,-2,-3,-4,-5,-6,-7,-8,-9].filter(n => total+n>=0 && total+n<=99);
    }
    if (!candidates.length) { terms.push(0); continue; }
    const delta = candidates[pick(candidates.length)];
    terms.push(delta); total += delta;
  }
  return { terms, answer: total, operation: terms.slice(1).some(n=>n<0) ? 'ADDITION_SUBTRACTION' : 'ADDITION' };
}
