
import { useMemo } from 'react';
import { numberToRods, rodsToNumber, type RodState } from '../lib/abacusMath';
import { playBeadClack } from '../lib/soundEngine';

type Props = { value: number; onChange: (value: number) => void; interactive?: boolean; showReadout?: boolean };
const X0 = 30, GAP = 42, BEAM_Y = 104;
const beadPoints = (x: number, y: number) => `${x},${y-9} ${x+13},${y} ${x},${y+9} ${x-13},${y}`;

export default function Soroban({ value, onChange, interactive = true, showReadout = true }: Props) {
  const states = useMemo(() => numberToRods(value, 13), [value]);
  const update = (index: number, next: RodState) => {
    if (!interactive) return;
    const copy = states.map((s, i) => i === index ? next : s);
    onChange(rodsToNumber(copy)); playBeadClack();
  };
  const width = X0 * 2 + GAP * 12;
  return <div className="soroban-wrap">
    {showReadout && <div className="soroban-readout">BEAD VALUE <strong>{value.toLocaleString('en-IN')}</strong></div>}
    <svg className="soroban" viewBox={`0 0 ${width} 230`} role="img" aria-label={`13-rod soroban showing ${value}`}>
      <defs>
        <linearGradient id="wood" x1="0" x2="1"><stop stopColor="#542b1b"/><stop offset=".5" stopColor="#a65d32"/><stop offset="1" stopColor="#3d2118"/></linearGradient>
        <linearGradient id="bead" x1="0" x2="1"><stop stopColor="#ffd27b"/><stop offset=".45" stopColor="#d97724"/><stop offset="1" stopColor="#8b3e16"/></linearGradient>
        <filter id="shadow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2" result="b"/><feOffset dy="2"/><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter>
      </defs>
      <rect x="5" y="5" width={width-10} height="220" rx="15" fill="url(#wood)" stroke="#e6a15c" strokeWidth="3"/>
      <rect x="15" y="15" width={width-30} height="200" rx="8" fill="#172033" stroke="#6d4028" strokeWidth="4"/>
      {states.map((state, i) => {
        const x = X0 + i * GAP;
        const heavenY = state.heaven ? 78 : 43;
        const earthYs = Array.from({ length: 4 }, (_, j) => state.earth > j ? 128 + j*17 : 158 + j*17);
        return <g key={i}>
          <line x1={x} y1="18" x2={x} y2="210" stroke="#d6a56f" strokeWidth="2"/>
          {i % 3 === 0 && <circle cx={x} cy="115" r="3" fill="#fbbf24"/>}
          <polygon points={beadPoints(x, heavenY)} fill="url(#bead)" stroke="#ffcf87" strokeWidth="1.2" filter="url(#shadow)"
            onClick={() => update(i, { ...state, heaven: !state.heaven })} className={interactive ? 'bead-hit' : ''}/>
          {earthYs.map((y, j) => <polygon key={j} points={beadPoints(x, y)} fill="url(#bead)" stroke="#ffcf87" strokeWidth="1.2" filter="url(#shadow)"
            onClick={() => update(i, { ...state, earth: state.earth > j ? j : j+1 })} className={interactive ? 'bead-hit' : ''}/>)}
          <text x={x} y="222" textAnchor="middle" fontSize="8" fill="#f6d7b1">{i+1}</text>
        </g>;
      })}
      <rect x="12" y={BEAM_Y-5} width={width-24} height="10" rx="4" fill="#d49a5b" stroke="#ffe0a8"/>
    </svg>
    <div className="soroban-hint">Tap a bead to move it toward or away from the reckoning beam.</div>
  </div>;
}
