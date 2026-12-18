import { useMemo } from 'react';
import { numberToRods, rodsToNumber, type RodState } from '../lib/abacusMath';
import { playBeadClack } from '../lib/soundEngine';

export type SorobanTheme = 'walnut' | 'sakura' | 'neon' | 'jade';

type Props = {
  value: number;
  onChange: (value: number) => void;
  rods?: number;
  theme?: SorobanTheme;
  interactive?: boolean;
  showReadout?: boolean;
  showControls?: boolean;
  highlightRodFromRight?: number | null;
  ghostTargetValue?: number | null;
  onUseValue?: (value: number) => void;
};

const THEMES: Record<
  SorobanTheme,
  {
    frameA: string;
    frameB: string;
    frameStroke: string;
    bg: string;
    rod: string;
    beam: string;
    beamStroke: string;
    beadA: string;
    beadB: string;
    beadC: string;
    beadStroke: string;
    dot: string;
    label: string;
  }
> = {
  walnut: {
    frameA: '#4e2716',
    frameB: '#9e592f',
    frameStroke: '#e6a15c',
    bg: '#141c2f',
    rod: '#d6a56f',
    beam: '#d49a5b',
    beamStroke: '#ffe0a8',
    beadA: '#ffd88a',
    beadB: '#d97724',
    beadC: '#8b3e16',
    beadStroke: '#ffcf87',
    dot: '#fbbf24',
    label: 'Walnut'
  },
  sakura: {
    frameA: '#6c2d3d',
    frameB: '#b95971',
    frameStroke: '#fbcfe8',
    bg: '#1f1629',
    rod: '#f3d1dc',
    beam: '#e598b0',
    beamStroke: '#ffe4ef',
    beadA: '#ffe4e6',
    beadB: '#fb7185',
    beadC: '#9f1239',
    beadStroke: '#fecdd3',
    dot: '#fde047',
    label: 'Sakura'
  },
  neon: {
    frameA: '#1e1b4b',
    frameB: '#3730a3',
    frameStroke: '#38bdf8',
    bg: '#0a0f24',
    rod: '#64748b',
    beam: '#38bdf8',
    beamStroke: '#bae6fd',
    beadA: '#a5f3fc',
    beadB: '#06b6d4',
    beadC: '#1e40af',
    beadStroke: '#67e8f9',
    dot: '#fbbf24',
    label: 'Neon Dojo'
  },
  jade: {
    frameA: '#133a2c',
    frameB: '#1f6a52',
    frameStroke: '#6ee7b7',
    bg: '#0c1f19',
    rod: '#a7f3d0',
    beam: '#d4af37',
    beamStroke: '#fef08a',
    beadA: '#bbf7d0',
    beadB: '#10b981',
    beadC: '#065f46',
    beadStroke: '#a7f3d0',
    dot: '#fbbf24',
    label: 'Jade Imperial'
  }
};

const X0 = 32;
const GAP = 42;
const BEAM_Y = 104;
const beadPoints = (x: number, y: number) => `${x},${y - 9} ${x + 14},${y} ${x},${y + 9} ${x - 14},${y}`;

export const SOROBAN_THEME_OPTIONS: { id: SorobanTheme; label: string }[] = [
  { id: 'walnut', label: 'Classic Walnut' },
  { id: 'sakura', label: 'Sakura Maple' },
  { id: 'neon', label: 'Neon Dojo' },
  { id: 'jade', label: 'Jade Imperial' }
];

export default function Soroban({
  value,
  onChange,
  rods = 13,
  theme = 'walnut',
  interactive = true,
  showReadout = true,
  showControls = true,
  highlightRodFromRight = null,
  ghostTargetValue = null,
  onUseValue
}: Props) {
  const safeRods = Math.max(5, Math.min(17, rods));
  const states = useMemo(() => numberToRods(Math.max(0, Math.min(9_999_999_999, value)), safeRods), [value, safeRods]);
  const ghostStates = useMemo(
    () =>
      ghostTargetValue !== null && ghostTargetValue >= 0 && ghostTargetValue <= 9_999_999_999
        ? numberToRods(ghostTargetValue, safeRods)
        : null,
    [ghostTargetValue, safeRods]
  );

  const palette = THEMES[theme] ?? THEMES.walnut;
  const gradFrameId = `soroban-wood-${theme}`;
  const gradBeadId = `soroban-bead-${theme}`;

  const update = (index: number, next: RodState) => {
    if (!interactive) return;
    const copy = states.map((s, i) => (i === index ? next : s));
    onChange(rodsToNumber(copy));
    playBeadClack();
  };

  const width = X0 * 2 + GAP * (safeRods - 1);

  return (
    <div className="soroban-wrap">
      {(showReadout || showControls) && (
        <div className="soroban-bar">
          {showReadout && (
            <div className="soroban-readout">
              BEAD VALUE <strong>{value.toLocaleString('en-IN')}</strong>
              {ghostTargetValue !== null && (
                <span className="ghost-target-pill">
                  TARGET <b>{ghostTargetValue.toLocaleString('en-IN')}</b>
                </span>
              )}
            </div>
          )}
          {showControls && interactive && (
            <div className="soroban-actions">
              {onUseValue && (
                <button
                  type="button"
                  className="mini-btn accent"
                  onClick={() => onUseValue(value)}
                >
                  Use bead value ↗
                </button>
              )}
              <button
                type="button"
                className="mini-btn"
                onClick={() => {
                  onChange(0);
                  playBeadClack();
                }}
              >
                Clear (0)
              </button>
            </div>
          )}
        </div>
      )}

      <div className="soroban-scroll">
        <svg
          className="soroban"
          viewBox={`0 0 ${width} 234`}
          role="img"
          aria-label={`${safeRods}-rod ${palette.label} soroban showing ${value}`}
        >
          <defs>
            <linearGradient id={gradFrameId} x1="0" x2="1" y1="0" y2="1">
              <stop stopColor={palette.frameA} />
              <stop offset=".5" stopColor={palette.frameB} />
              <stop offset="1" stopColor={palette.frameA} />
            </linearGradient>
            <linearGradient id={gradBeadId} x1="0" x2="1" y1="0" y2="1">
              <stop stopColor={palette.beadA} />
              <stop offset=".45" stopColor={palette.beadB} />
              <stop offset="1" stopColor={palette.beadC} />
            </linearGradient>
            <filter id="soroban-shadow" x="-40%" y="-40%" width="180%" height="180%">
              <feGaussianBlur stdDeviation="1.8" result="b" />
              <feOffset dy="1.8" />
              <feMerge>
                <feMergeNode />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          <rect
            x="5"
            y="5"
            width={width - 10}
            height="222"
            rx="15"
            fill={`url(#${gradFrameId})`}
            stroke={palette.frameStroke}
            strokeWidth="3"
          />
          <rect
            x="15"
            y="15"
            width={width - 30}
            height="202"
            rx="9"
            fill={palette.bg}
            stroke="#0b0f1c"
            strokeWidth="2.5"
          />

          {states.map((state, i) => {
            const x = X0 + i * GAP;
            const rodFromRight = safeRods - 1 - i;
            const isHighlighted = highlightRodFromRight === rodFromRight;
            const isUnitDot = rodFromRight % 3 === 0;
            const heavenY = state.heaven ? 78 : 42;
            const earthYs = Array.from({ length: 4 }, (_, j) =>
              state.earth > j ? 129 + j * 17 : 158 + j * 17
            );

            const ghostState = ghostStates ? ghostStates[i] : null;
            const heavenDiff = ghostState && ghostState.heaven !== state.heaven;
            const earthDiff = ghostState && ghostState.earth !== state.earth;

            return (
              <g key={i}>
                {isHighlighted && (
                  <rect
                    x={x - 18}
                    y="19"
                    width="36"
                    height="194"
                    rx="7"
                    fill="#fbbf241f"
                    stroke="#fbbf24"
                    strokeWidth="1.2"
                    strokeDasharray="4 3"
                  />
                )}
                <line x1={x} y1="18" x2={x} y2="212" stroke={palette.rod} strokeWidth="2.2" />

                {/* Ghost target indicators when Formula Coach is active */}
                {ghostState && heavenDiff && (
                  <polygon
                    points={beadPoints(x, ghostState.heaven ? 78 : 42)}
                    fill="none"
                    stroke="#38bdf8"
                    strokeWidth="2"
                    strokeDasharray="3 2"
                    className="ghost-bead"
                  />
                )}
                {ghostState &&
                  earthDiff &&
                  Array.from({ length: 4 }, (_, j) => {
                    const gy = ghostState.earth > j ? 129 + j * 17 : 158 + j * 17;
                    const activeChanged = (ghostState.earth > j) !== (state.earth > j);
                    if (!activeChanged) return null;
                    return (
                      <polygon
                        key={`g-${j}`}
                        points={beadPoints(x, gy)}
                        fill="none"
                        stroke="#38bdf8"
                        strokeWidth="2"
                        strokeDasharray="3 2"
                        className="ghost-bead"
                      />
                    );
                  })}

                {/* Active Heaven bead (5) */}
                <polygon
                  points={beadPoints(x, heavenY)}
                  fill={`url(#${gradBeadId})`}
                  stroke={heavenDiff ? '#38bdf8' : palette.beadStroke}
                  strokeWidth={heavenDiff ? 2.2 : 1.2}
                  filter="url(#soroban-shadow)"
                  onClick={() => update(i, { ...state, heaven: !state.heaven })}
                  className={interactive ? 'bead-hit' : ''}
                />

                {/* Active Earth beads (1 each) */}
                {earthYs.map((y, j) => (
                  <polygon
                    key={j}
                    points={beadPoints(x, y)}
                    fill={`url(#${gradBeadId})`}
                    stroke={earthDiff && (ghostState!.earth > j) !== (state.earth > j) ? '#38bdf8' : palette.beadStroke}
                    strokeWidth={earthDiff && (ghostState!.earth > j) !== (state.earth > j) ? 2.2 : 1.2}
                    filter="url(#soroban-shadow)"
                    onClick={() => update(i, { ...state, earth: state.earth > j ? j : j + 1 })}
                    className={interactive ? 'bead-hit' : ''}
                  />
                ))}

                <text
                  x={x}
                  y="224"
                  textAnchor="middle"
                  fontSize="8.5"
                  fill={rodFromRight === 0 ? '#fbbf24' : '#f6d7b1'}
                  fontWeight={rodFromRight === 0 ? '900' : '600'}
                >
                  {rodFromRight === 0 ? 'U' : isUnitDot ? `10^${rodFromRight}` : rodFromRight + 1}
                </text>
              </g>
            );
          })}

          {/* Reckoning beam rendered cleanly above beads */}
          <rect
            x="12"
            y={BEAM_Y - 5}
            width={width - 24}
            height="10"
            rx="4"
            fill={palette.beam}
            stroke={palette.beamStroke}
            strokeWidth="1.2"
          />
          {states.map((_, i) => {
            const x = X0 + i * GAP;
            const rodFromRight = safeRods - 1 - i;
            if (rodFromRight % 3 !== 0) return null;
            return (
              <circle
                key={`dot-${i}`}
                cx={x}
                cy={BEAM_Y}
                r={rodFromRight === 0 ? 3.5 : 2.6}
                fill={rodFromRight === 0 ? '#fffbeb' : palette.dot}
              />
            );
          })}
        </svg>
      </div>
      <div className="soroban-hint">
        Tap any bead to snap it toward or away from the reckoning beam · <b>U</b> = Units rod · Dots every 3 rods
      </div>
    </div>
  );
}
