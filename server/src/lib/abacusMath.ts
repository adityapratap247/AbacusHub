
export type RodState = { heaven: boolean; earth: number };
export function numberToRods(value:number, rods=13):RodState[]{
 if(!Number.isSafeInteger(value)||value<0||value>9_999_999_999)throw new RangeError('Invalid soroban value');
 if(!Number.isInteger(rods)||rods<1||rods>13)throw new RangeError('Invalid rod count');
 return String(value).padStart(rods,'0').slice(-rods).split('').map(Number).map(d=>({heaven:d>=5,earth:d%5}));
}
export function rodsToNumber(states:RodState[]):number{
 if(states.length<1||states.length>13)throw new RangeError('Invalid rod count');
 return states.reduce((n,s)=>{if(!Number.isInteger(s.earth)||s.earth<0||s.earth>4)throw new RangeError('Invalid earth bead count');return n*10+(s.heaven?5:0)+s.earth;},0);
}
