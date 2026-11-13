
import { describe,it,expect } from 'vitest';
import { generateQuestion } from './QuestionGenerator.js';
describe('generateQuestion',()=>{
 it('is deterministic for a seed',()=>{expect(generateQuestion({level:1,termsCount:4,seed:42})).toEqual(generateQuestion({level:1,termsCount:4,seed:42}));});
 it('keeps every level-one intermediate value between 0 and 9',()=>{
  for(let seed=0;seed<500;seed++){const q=generateQuestion({level:1,termsCount:4,seed});let n=q.terms[0];expect(n).toBeGreaterThanOrEqual(0);expect(n).toBeLessThanOrEqual(9);for(const t of q.terms.slice(1)){n+=t;expect(n).toBeGreaterThanOrEqual(0);expect(n).toBeLessThanOrEqual(9);}}
 });
 it('returns the calculated answer',()=>{const q=generateQuestion({level:3,termsCount:4,seed:7});expect(q.terms.reduce((a,b)=>a+b,0)).toBe(q.answer);});
});
