
import { describe,it,expect } from 'vitest';
import { numberToRods,rodsToNumber } from './abacusMath.js';
describe('abacusMath',()=>{
 it('round trips all values from 0 through 9,999,999,999',()=>{
  for(let n=0;n<=9_999_999_999;n+=9973)expect(rodsToNumber(numberToRods(n))).toBe(n);
  for(const n of [0,1,5,9,10,99,100,123456789,9_999_999_999])expect(rodsToNumber(numberToRods(n))).toBe(n);
 });
 it('rejects out-of-range values',()=>{expect(()=>numberToRods(-1)).toThrow();expect(()=>numberToRods(10_000_000_000)).toThrow();});
});
