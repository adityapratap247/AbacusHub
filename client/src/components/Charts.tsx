import type { SessionRecord } from '../lib/analytics';

export function AccuracyTrendChart({ sessions }: { sessions: SessionRecord[] }) {
  const recent = [...sessions]
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .slice(-10);

  if (recent.length === 0) {
    return <p className="muted">Complete a practice session to see your accuracy trendline.</p>;
  }

  const W = 520;
  const H = 190;
  const padL = 38;
  const padR = 16;
  const padT = 18;
  const padB = 34;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;

  const pts = recent.map((s, i) => {
    const acc = s.totalQuestions > 0 ? Math.round((s.correctCount / s.totalQuestions) * 100) : 0;
    const x = recent.length === 1 ? padL + innerW / 2 : padL + (i / (recent.length - 1)) * innerW;
    const y = padT + (1 - acc / 100) * innerH;
    return { x, y, acc, label: `${s.createdAt.slice(5, 10)}`, name: s.studentName, mode: s.mode };
  });

  const linePath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const areaPath = `${linePath} L ${pts[pts.length - 1].x.toFixed(1)} ${(padT + innerH).toFixed(1)} L ${pts[0].x.toFixed(1)} ${(padT + innerH).toFixed(1)} Z`;

  return (
    <svg className="chart-svg" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Accuracy trendline chart">
      <defs>
        <linearGradient id="accAreaGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#10b981" stopOpacity="0.38" />
          <stop offset="100%" stopColor="#10b981" stopOpacity="0.02" />
        </linearGradient>
      </defs>
      {[0, 50, 80, 100].map((v) => {
        const y = padT + (1 - v / 100) * innerH;
        return (
          <g key={v}>
            <line
              x1={padL}
              y1={y}
              x2={W - padR}
              y2={y}
              stroke={v === 80 ? '#fbbf2466' : '#33415e'}
              strokeDasharray={v === 80 ? '4 4' : undefined}
              strokeWidth="1"
            />
            <text x={padL - 8} y={y + 3.5} textAnchor="end" fontSize="10" fill={v === 80 ? '#fbbf24' : '#7f8fae'}>
              {v}%
            </text>
          </g>
        );
      })}
      {pts.length > 1 && <path d={areaPath} fill="url(#accAreaGrad)" />}
      {pts.length > 1 && (
        <path d={linePath} fill="none" stroke="#10b981" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      )}
      {pts.map((p, i) => (
        <g key={i}>
          <circle cx={p.x} cy={p.y} r="5.5" fill="#0b1325" stroke={p.acc >= 80 ? '#10b981' : p.acc >= 60 ? '#fbbf24' : '#fb7185'} strokeWidth="2.5">
            <title>{`${p.name} (${p.mode}): ${p.acc}% on ${p.label}`}</title>
          </circle>
          <text x={p.x} y={H - 12} textAnchor="middle" fontSize="9.5" fill="#8fa0bf">
            {p.label}
          </text>
        </g>
      ))}
    </svg>
  );
}

export function SkillBarsChart({
  skills
}: {
  skills: { tag: string; label: string; accuracy: number; attempts: number; avgTimeSec: number }[];
}) {
  if (skills.length === 0) {
    return <p className="muted">No formula breakdown recorded yet.</p>;
  }
  return (
    <div className="skill-bars">
      {skills.map((s) => {
        const tone = s.accuracy >= 85 ? 'good' : s.accuracy >= 65 ? 'warn' : 'bad';
        return (
          <div className="skill-bar-row" key={s.tag}>
            <div className="skill-bar-head">
              <b>{s.label}</b>
              <span>
                {s.accuracy}% · {s.avgTimeSec}s/q ({s.attempts})
              </span>
            </div>
            <div className="bar-track">
              <div className={`bar-fill ${tone}`} style={{ width: `${Math.max(4, s.accuracy)}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function WeeklyActivityBars({ sessions }: { sessions: SessionRecord[] }) {
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(Date.now() - (6 - i) * 86_400_000);
    const iso = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString('en-US', { weekday: 'short' });
    const count = sessions.filter((s) => s.createdAt.slice(0, 10) === iso).length;
    return { iso, label, count };
  });
  const max = Math.max(1, ...days.map((d) => d.count));

  return (
    <div className="activity-bars" role="img" aria-label="7-day practice activity">
      {days.map((d) => (
        <div className="act-col" key={d.iso}>
          <div className="act-val">{d.count}</div>
          <div className="act-track">
            <div
              className="act-fill"
              style={{ height: `${Math.max(d.count > 0 ? 18 : 6, (d.count / max) * 100)}%` }}
            />
          </div>
          <div className="act-day">{d.label}</div>
        </div>
      ))}
    </div>
  );
}
