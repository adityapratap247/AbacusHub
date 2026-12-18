import { useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { Award, Play, Plus, Trophy } from 'lucide-react';
import Shell from '../components/Shell';
import { CertificateModal } from '../components/PrintableDoc';
import { rankCompetitionEntries } from '../lib/analytics';
import { CURRICULUM_LEVELS, generateQuestionSet, type GeneratedQuestion } from '../lib/curriculum';
import { playCorrectChime, playErrorBoop, playStreakFanfare } from '../lib/soundEngine';
import { makeId, readData, writeData, type Competition, type DemoData } from '../lib/store';

export default function ArenaPage() {
  const [data, setData] = useState<DemoData>(() => readData());
  const [selectedId, setSelectedId] = useState(() => data.competitions[0]?.id ?? '');
  const [playerName, setPlayerName] = useState(() => data.students[0]?.name ?? 'Guest Challenger');

  // Create competition form
  const [newTitle, setNewTitle] = useState('');
  const [newLevel, setNewLevel] = useState(2);

  // Live run state
  const [running, setRunning] = useState(false);
  const [questions, setQuestions] = useState<GeneratedQuestion[]>([]);
  const [qIdx, setQIdx] = useState(0);
  const [answer, setAnswer] = useState('');
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(120);
  const startRef = useRef(0);

  // Certificate modal
  const [cert, setCert] = useState<{
    studentName: string;
    title: string;
    rank: number;
    badge: string;
    score: string;
    durationSeconds: number;
  } | null>(null);

  useEffect(() => {
    writeData(data);
  }, [data]);

  const activeComp: Competition | undefined =
    data.competitions.find((c) => c.id === selectedId) ?? data.competitions[0];

  const leaderboard = useMemo(
    () => (activeComp ? rankCompetitionEntries(activeComp.entries) : []),
    [activeComp]
  );

  useEffect(() => {
    if (!running) return;
    if (timeLeft <= 0) {
      finishRun(score);
      return;
    }
    const id = window.setTimeout(() => setTimeLeft((t) => t - 1), 1000);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, timeLeft]);

  function createComp(e: React.FormEvent) {
    e.preventDefault();
    if (newTitle.trim().length < 2) return;
    const comp: Competition = {
      id: makeId(),
      title: newTitle.trim(),
      level: newLevel,
      questionCount: 10,
      timeLimitSeconds: 180,
      seed: Math.floor(Math.random() * 1_000_000),
      status: 'OPEN',
      createdAt: new Date().toISOString(),
      entries: []
    };
    setData((d) => ({ ...d, competitions: [comp, ...d.competitions] }));
    setSelectedId(comp.id);
    setNewTitle('');
  }

  function startRun() {
    if (!activeComp) return;
    setQuestions(
      generateQuestionSet(activeComp.level, activeComp.questionCount, 4, activeComp.seed, 6)
    );
    setQIdx(0);
    setScore(0);
    setAnswer('');
    setTimeLeft(activeComp.timeLimitSeconds);
    startRef.current = Date.now();
    setRunning(true);
  }

  function finishRun(finalScore: number) {
    if (!activeComp) return;
    setRunning(false);
    const durationSeconds = Math.max(1, Math.round((Date.now() - startRef.current) / 1000));
    const entry = {
      studentId: makeId(),
      studentName: playerName.trim() || 'Challenger',
      score: finalScore,
      totalQuestions: activeComp.questionCount,
      durationSeconds,
      submittedAt: new Date().toISOString()
    };
    const nextComps = data.competitions.map((c) =>
      c.id === activeComp.id ? { ...c, entries: [...c.entries, entry] } : c
    );
    setData((d) => ({ ...d, competitions: nextComps }));
    playStreakFanfare();
    confetti({ particleCount: 140, spread: 80, origin: { y: 0.6 } });
  }

  function submitCurrent() {
    if (!running || !questions[qIdx] || !answer.trim()) return;
    const ok = Math.abs(Number(answer) - questions[qIdx].answer) < 0.001;
    const nextScore = ok ? score + 1 : score;
    if (ok) playCorrectChime();
    else playErrorBoop();
    setScore(nextScore);
    setAnswer('');
    if (qIdx + 1 >= questions.length) finishRun(nextScore);
    else setQIdx((i) => i + 1);
  }

  return (
    <Shell>
      <main className="workspace">
        <div className="workspace-head">
          <div>
            <div className="eyebrow">SEEDED SPEED TOURNAMENTS</div>
            <h1>Competition arena.</h1>
            <p>Every participant solves the exact same deterministic question seed — ranked by score, then speed.</p>
          </div>
        </div>

        <div className="two-col">
          <section className="panel">
            <div className="eyebrow">ACTIVE EVENT</div>
            {activeComp && !running && (
              <>
                <h2>{activeComp.title}</h2>
                <p className="muted">
                  Level {activeComp.level} · {activeComp.questionCount} questions · {activeComp.timeLimitSeconds}s limit · Seed <code>#{activeComp.seed}</code>
                </p>
                <div className="stack" style={{ marginTop: 16 }}>
                  <label>
                    <span>Contestant name</span>
                    <input value={playerName} onChange={(e) => setPlayerName(e.target.value)} />
                  </label>
                  <button type="button" className="btn primary" onClick={startRun}>
                    <Play size={16} /> Start Tournament Run
                  </button>
                </div>
              </>
            )}

            {activeComp && running && questions[qIdx] && (
              <div className="arena-live">
                <div className="sandbox-head">
                  <span className="pill-tag">Q {qIdx + 1} / {questions.length}</span>
                  <span className="pill-tag">⏱ {timeLeft}s</span>
                  <span className="pill-tag">Score: {score}</span>
                </div>
                <div className="equation" style={{ margin: '28px 0' }}>
                  {questions[qIdx].displayText}
                </div>
                <form
                  className="inline-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    submitCurrent();
                  }}
                >
                  <input
                    autoFocus
                    type="number"
                    step="any"
                    placeholder="Type answer & Enter"
                    value={answer}
                    onChange={(e) => setAnswer(e.target.value)}
                  />
                  <button className="btn primary">Submit</button>
                </form>
              </div>
            )}

            <hr className="soft-rule" />
            <div className="eyebrow"><Plus size={12} style={{ verticalAlign: -1, marginRight: 5 }} />HOST NEW EVENT</div>
            <form className="stack" onSubmit={createComp} style={{ marginTop: 10 }}>
              <input placeholder="Event title (e.g. Monthly Lightning Cup)" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} />
              <div className="inline-form">
                <select value={newLevel} onChange={(e) => setNewLevel(Number(e.target.value))}>
                  {CURRICULUM_LEVELS.map((l) => (
                    <option key={l.level} value={l.level}>Level {l.level}</option>
                  ))}
                </select>
                <button className="btn ghost">Create event</button>
              </div>
            </form>
          </section>

          <section className="panel">
            <div className="sandbox-head">
              <div>
                <div className="eyebrow"><Trophy size={12} style={{ verticalAlign: -1, marginRight: 5 }} />LIVE LEADERBOARD</div>
                <h2>Rankings</h2>
              </div>
              <select value={activeComp?.id ?? ''} onChange={(e) => setSelectedId(e.target.value)}>
                {data.competitions.map((c) => (
                  <option key={c.id} value={c.id}>{c.title}</option>
                ))}
              </select>
            </div>

            {leaderboard.length === 0 ? (
              <p className="muted">No entries yet. Start a run to claim Rank #1!</p>
            ) : (
              leaderboard.map((row) => (
                <div className="list-row" key={`${row.studentId}-${row.submittedAt}`}>
                  <div>
                    <b>#{row.rank} {row.studentName}</b>
                    <small className="block-sub">{row.score}/{row.totalQuestions} ({row.accuracy}%) · {row.durationSeconds}s</small>
                  </div>
                  <div className="row-actions">
                    <span className={`risk-badge ${row.rank === 1 ? 'low' : row.rank <= 3 ? 'watch' : ''}`}>
                      {row.badge}
                    </span>
                    <button
                      type="button"
                      className="mini-btn"
                      onClick={() =>
                        setCert({
                          studentName: row.studentName,
                          title: activeComp!.title,
                          rank: row.rank,
                          badge: row.badge,
                          score: `${row.score}/${row.totalQuestions}`,
                          durationSeconds: row.durationSeconds
                        })
                      }
                    >
                      <Award size={12} /> Certificate
                    </button>
                  </div>
                </div>
              ))
            )}
          </section>
        </div>
      </main>

      {cert && (
        <CertificateModal
          studentName={cert.studentName}
          title={cert.title}
          centreName={data.centreName}
          rank={cert.rank}
          badge={cert.badge}
          score={cert.score}
          durationSeconds={cert.durationSeconds}
          onClose={() => setCert(null)}
        />
      )}
    </Shell>
  );
}
