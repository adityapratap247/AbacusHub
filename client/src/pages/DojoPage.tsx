import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import confetti from 'canvas-confetti';
import {
  Flame,
  Headphones,
  Lightbulb,
  Play,
  RotateCcw,
  Sparkles,
  Timer,
  Wrench,
  Zap
} from 'lucide-react';
import Shell from '../components/Shell';
import Soroban, { SOROBAN_THEME_OPTIONS, type SorobanTheme } from '../components/Soroban';
import { explainSorobanMove } from '../lib/abacusMath';
import {
  BADGE_CATALOG,
  computeSkillBreakdown,
  computeStreak,
  evaluateBadges,
  nextAdaptiveDifficulty,
  type AttemptRecord,
  type PracticeMode,
  type SessionRecord
} from '../lib/analytics';
import { CURRICULUM_LEVELS, generateQuestion, type FormulaTag, type GeneratedQuestion } from '../lib/curriculum';
import {
  isSpeechSupported,
  playCorrectChime,
  playErrorBoop,
  playFlashTick,
  playKeypadTap,
  playStreakFanfare,
  speakText,
  stopSpeaking
} from '../lib/soundEngine';
import { ACTIVE_STUDENT_KEY, makeId, readData, writeData, type Student } from '../lib/store';

export function StudentLoginPage() {
  const nav = useNavigate();
  const [data] = useState(() => readData());
  const [username, setUsername] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');

  const activeStudents = data.students.filter((s) => s.status === 'ACTIVE');

  function login(userOverride?: string, pinOverride?: string) {
    const u = (userOverride ?? username).trim().toLowerCase();
    const p = pinOverride ?? pin;
    const student = activeStudents.find((s) => s.username.toLowerCase() === u && s.pin === p);
    if (!student) {
      setError(
        activeStudents.length
          ? 'That username and PIN do not match. Try one of the quick demo learners below or check Centre Roster.'
          : 'No learners yet. Create one in the Centre Control Room first.'
      );
      playErrorBoop();
      return;
    }
    playCorrectChime();
    localStorage.setItem(ACTIVE_STUDENT_KEY, student.id);
    nav('/play/drill');
  }

  return (
    <Shell>
      <section className="dojo-login">
        <div className="eyebrow">STUDENT GATE · KID-SAFE PIN ENTRY</div>
        <h1>Ready, player one?</h1>
        <p>Enter your username and 4-digit PIN — no email or phone needed.</p>

        <input
          placeholder="Username (e.g. aarav101)"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          aria-label="Username"
        />

        <div className="pin-display">
          {pin
            .padEnd(4, '•')
            .split('')
            .map((v, i) => (
              <span key={i}>{v !== '•' ? '●' : '•'}</span>
            ))}
        </div>

        <div className="keypad">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9, '⌫', 0, 'GO'].map((k) => (
            <button
              key={k}
              type="button"
              className={k === 'GO' ? 'key-go' : ''}
              onClick={() => {
                playKeypadTap();
                if (k === '⌫') setPin((p) => p.slice(0, -1));
                else if (k === 'GO') login();
                else if (pin.length < 4) setPin((p) => p + String(k));
              }}
            >
              {k}
            </button>
          ))}
        </div>

        {error && (
          <p className="error" role="alert" style={{ marginTop: 14 }}>
            {error}
          </p>
        )}

        {activeStudents.length > 0 && (
          <div className="quick-profiles">
            <div className="eyebrow" style={{ marginBottom: 10 }}>
              QUICK DEMO PROFILES (TAP TO ENTER)
            </div>
            <div className="chip-row">
              {activeStudents.slice(0, 4).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className="mini-btn"
                  onClick={() => login(s.username, s.pin)}
                >
                  {s.name.split(' ')[0]} · L{s.currentLevel} ({s.username})
                </button>
              ))}
            </div>
          </div>
        )}

        <p className="muted" style={{ marginTop: 18 }}>
          <Link to="/app">Manage learners in Centre Room ↗</Link>
        </p>
      </section>
    </Shell>
  );
}

const MODE_META: { id: PracticeMode; label: string; desc: string; icon: React.ReactNode }[] = [
  { id: 'DRILL', label: 'Guided Drill', desc: 'Soroban + Formula Coach', icon: <Sparkles size={16} /> },
  { id: 'FLASH', label: 'Flash Anzan', desc: 'Speed number flashes', icon: <Zap size={16} /> },
  { id: 'AUDIO', label: 'Audio Anzan', desc: 'Hands-free voice dictation', icon: <Headphones size={16} /> },
  { id: 'SPRINT', label: '60s Sprint', desc: 'Timed combo blitz', icon: <Timer size={16} /> },
  { id: 'CLINIC', label: 'Mistake Clinic', desc: 'Fixes weak formulas', icon: <Wrench size={16} /> }
];

export function PracticeDojoPage() {
  const nav = useNavigate();
  const [data, setData] = useState(() => readData());
  const [student, setStudent] = useState<Student | null>(null);
  const [mode, setMode] = useState<PracticeMode>('DRILL');
  const [level, setLevel] = useState(1);
  const [theme, setTheme] = useState<SorobanTheme>(() => data.sorobanTheme);
  const [rods, setRods] = useState<number>(() => data.sorobanRods);
  const [flashSpeedMs, setFlashSpeedMs] = useState(850);
  const [showSorobanInFlash, setShowSorobanInFlash] = useState(false);

  const [inSession, setInSession] = useState(false);
  const [question, setQuestion] = useState<GeneratedQuestion | null>(null);
  const [answer, setAnswer] = useState('');
  const [index, setIndex] = useState(0);
  const [totalQuestions, setTotalQuestions] = useState(10);
  const [correct, setCorrect] = useState(0);
  const [combo, setCombo] = useState(0);
  const [difficulty, setDifficulty] = useState(5);
  const [attempts, setAttempts] = useState<AttemptRecord[]>([]);
  const [abacusVal, setAbacusVal] = useState(0);
  const [feedback, setFeedback] = useState('');
  const [complete, setComplete] = useState(false);
  const [newBadges, setNewBadges] = useState<string[]>([]);
  const [coachOpen, setCoachOpen] = useState(false);
  const [coachStep, setCoachStep] = useState(0);

  // Flash Anzan / Audio / Sprint state
  const [flashDisplay, setFlashDisplay] = useState<string>('');
  const [flashBusy, setFlashBusy] = useState(false);
  const [sprintLeft, setSprintLeft] = useState(60);
  const [weakFormula, setWeakFormula] = useState<FormulaTag>('SMALL_FRIEND');

  const sessionStartRef = useRef(Date.now());
  const questionStartRef = useRef(Date.now());

  useEffect(() => {
    const id = localStorage.getItem(ACTIVE_STUDENT_KEY);
    const current = readData();
    const found = current.students.find((s) => s.id === id);
    if (!found) {
      nav('/play');
      return;
    }
    setData(current);
    setStudent(found);
    setLevel(found.currentLevel);
    setDifficulty(found.adaptiveDifficulty ?? 5);
    const stuSessions = current.sessions.filter((s) => s.studentId === found.id);
    const skills = computeSkillBreakdown(stuSessions);
    if (skills.length > 0) setWeakFormula(skills[0].tag);
  }, [nav]);

  useEffect(() => {
    if (!inSession || complete || mode !== 'SPRINT') return;
    if (sprintLeft <= 0) {
      finishSession(attempts);
      return;
    }
    const timer = window.setTimeout(() => setSprintLeft((s) => s - 1), 1000);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inSession, complete, mode, sprintLeft]);

  useEffect(() => {
    return () => stopSpeaking();
  }, []);

  const studentSessions = useMemo(
    () => (student ? data.sessions.filter((s) => s.studentId === student.id) : []),
    [data.sessions, student]
  );
  const streak = useMemo(
    () => computeStreak(studentSessions.map((s) => s.createdAt)),
    [studentSessions]
  );

  // Step-by-step Ghost Bead guide for active question
  const coachGuide = useMemo(() => {
    if (!question || !['ADDITION', 'ADDITION_SUBTRACTION'].includes(question.operation)) return null;
    if (coachStep === 0) {
      return explainSorobanMove(0, question.terms[0], rods);
    }
    const running = question.terms.slice(0, coachStep).reduce((a, b) => a + b, 0);
    const delta = question.terms[coachStep] ?? 0;
    return explainSorobanMove(running, delta, rods);
  }, [question, coachStep, rods]);

  const runFlashSequence = (q: GeneratedQuestion) => {
    setFlashBusy(true);
    setFlashDisplay('READY');
    let step = -1;
    const tick = () => {
      step += 1;
      if (step < q.terms.length) {
        const val = q.terms[step];
        setFlashDisplay(step === 0 ? String(val) : val < 0 ? `− ${Math.abs(val)}` : `+ ${val}`);
        playFlashTick();
        window.setTimeout(tick, flashSpeedMs);
      } else {
        setFlashDisplay('?');
        setFlashBusy(false);
        questionStartRef.current = Date.now();
      }
    };
    window.setTimeout(tick, 600);
  };

  const runAudioSequence = async (q: GeneratedQuestion) => {
    stopSpeaking();
    setFlashBusy(true);
    setFlashDisplay('🎧 LISTEN');
    if (q.operation === 'MULTIPLICATION') {
      await speakText(`${q.terms[0]} times ${q.terms[1]}`, 0.92);
    } else if (q.operation === 'DIVISION') {
      await speakText(`${q.terms[0]} divided by ${q.terms[1]}`, 0.92);
    } else {
      for (let i = 0; i < q.terms.length; i++) {
        const t = q.terms[i];
        const phrase =
          i === 0 ? String(t) : t < 0 ? `minus ${Math.abs(t)}` : `plus ${t}`;
        await speakText(phrase, Math.max(0.75, 1100 / Math.max(600, flashSpeedMs)));
        await new Promise((r) => setTimeout(r, 220));
      }
      await speakText('equals', 1);
    }
    setFlashDisplay('?');
    setFlashBusy(false);
    questionStartRef.current = Date.now();
  };

  const nextQuestionObj = (targetMode: PracticeMode, targetLvl: number, diff: number) => {
    const termsCount = targetMode === 'FLASH' || targetMode === 'AUDIO' ? 4 : CURRICULUM_LEVELS[targetLvl - 1].defaultTerms;
    return generateQuestion({
      level: targetLvl,
      termsCount,
      seed: Math.floor(Math.random() * 1_000_000_000),
      difficulty: diff,
      targetFormula: targetMode === 'CLINIC' ? weakFormula : undefined
    });
  };

  function startSession() {
    if (!student) return;
    const count = mode === 'SPRINT' ? 50 : mode === 'FLASH' || mode === 'AUDIO' ? 6 : 10;
    const q = nextQuestionObj(mode, level, difficulty);
    setTotalQuestions(count);
    setQuestion(q);
    setAttempts([]);
    setIndex(0);
    setCorrect(0);
    setCombo(0);
    setAnswer('');
    setAbacusVal(0);
    setFeedback('');
    setComplete(false);
    setNewBadges([]);
    setCoachStep(0);
    setSprintLeft(60);
    sessionStartRef.current = Date.now();
    questionStartRef.current = Date.now();
    setInSession(true);

    if (mode === 'FLASH') runFlashSequence(q);
    else if (mode === 'AUDIO') void runAudioSequence(q);
  }

  function finishSession(finalAttempts: AttemptRecord[]) {
    if (!student) return;
    stopSpeaking();
    const score = finalAttempts.filter((a) => a.isCorrect).length;
    const total = Math.max(1, finalAttempts.length);
    const duration = Math.max(1, Math.round((Date.now() - sessionStartRef.current) / 1000));

    const prevBadges = new Set(
      evaluateBadges({ sessions: studentSessions, currentLevel: student.currentLevel, currentStreak: streak.currentStreak })
    );

    const newSession: SessionRecord = {
      id: makeId(),
      studentId: student.id,
      studentName: student.name,
      levelId: level,
      mode,
      difficulty,
      totalQuestions: total,
      correctCount: score,
      durationSeconds: duration,
      createdAt: new Date().toISOString(),
      attempts: finalAttempts
    };

    const current = readData();
    const nextDiff = nextAdaptiveDifficulty(difficulty, finalAttempts);
    const updatedStudents = current.students.map((s) =>
      s.id === student.id
        ? { ...s, points: (s.points ?? 0) + score * 10 + (mode === 'SPRINT' ? 20 : 0), adaptiveDifficulty: nextDiff }
        : s
    );
    const updated: typeof current = {
      ...current,
      sorobanTheme: theme,
      sorobanRods: rods,
      students: updatedStudents,
      sessions: [...current.sessions, newSession]
    };
    writeData(updated);
    setData(updated);
    setDifficulty(nextDiff);

    const nextStuSessions = updated.sessions.filter((s) => s.studentId === student.id);
    const nextStreak = computeStreak(nextStuSessions.map((s) => s.createdAt));
    const afterBadges = evaluateBadges({
      sessions: nextStuSessions,
      currentLevel: student.currentLevel,
      currentStreak: nextStreak.currentStreak
    });
    setNewBadges(afterBadges.filter((b) => !prevBadges.has(b)));
    setCorrect(score);
    setTotalQuestions(total);
    setComplete(true);
    playStreakFanfare();
    confetti({ particleCount: 140, spread: 85, origin: { y: 0.62 } });
  }

  function submitAnswer() {
    if (!question || complete || !answer.trim() || flashBusy) return;
    const userVal = Number(answer);
    const isCorrect = Math.abs(userVal - question.answer) < 0.001;
    const timeMs = Date.now() - questionStartRef.current;

    const attempt: AttemptRecord = {
      question: question.displayText,
      terms: question.terms,
      operation: question.operation,
      userAnswer: userVal,
      correctAnswer: question.answer,
      isCorrect,
      timeMs,
      formulaTags: question.formulaTags
    };
    const updatedAttempts = [...attempts, attempt];
    setAttempts(updatedAttempts);

    if (isCorrect) {
      const nextCombo = combo + 1;
      setCombo(nextCombo);
      setCorrect((c) => c + 1);
      if (nextCombo >= 3 && nextCombo % 3 === 0) playStreakFanfare();
      else playCorrectChime();
      setFeedback(nextCombo >= 3 ? `🔥 ${nextCombo}x STREAK! Spot on!` : 'CLEAN HIT! +10 XP');
    } else {
      setCombo(0);
      playErrorBoop();
      setFeedback(`Good try — exact answer: ${question.answer}`);
    }

    const done = mode !== 'SPRINT' && updatedAttempts.length >= totalQuestions;
    window.setTimeout(() => {
      if (done) {
        finishSession(updatedAttempts);
      } else {
        const nextDiff = updatedAttempts.length % 5 === 0 ? nextAdaptiveDifficulty(difficulty, updatedAttempts) : difficulty;
        setDifficulty(nextDiff);
        const nextQ = nextQuestionObj(mode, level, nextDiff);
        setQuestion(nextQ);
        setIndex((i) => i + 1);
        setAnswer('');
        setAbacusVal(0);
        setCoachStep(0);
        setFeedback('');
        questionStartRef.current = Date.now();
        if (mode === 'FLASH') runFlashSequence(nextQ);
        else if (mode === 'AUDIO') void runAudioSequence(nextQ);
      }
    }, mode === 'SPRINT' ? 320 : 620);
  }

  if (!student) {
    return (
      <Shell>
        <section className="dojo-login">
          <p>Loading dojo…</p>
        </section>
      </Shell>
    );
  }

  const levelMeta = CURRICULUM_LEVELS[level - 1];

  return (
    <Shell>
      <main className="dojo">
        <div className="dojo-head">
          <div>
            <div className="eyebrow">
              PRACTICE DOJO · {levelMeta.belt.toUpperCase()} · DIFFICULTY {difficulty}/10
            </div>
            <h1>Number dojo.</h1>
            <p className="muted">
              Player: <b>{student.name}</b> · {student.points ?? 0} XP ·{' '}
              <span className="inline-badge">
                <Flame size={13} /> {streak.currentStreak}d streak
              </span>
            </p>
          </div>
          <div className="dojo-status">
            {inSession && !complete && (
              <div className="quest-count">
                {mode === 'SPRINT' ? 'TIME LEFT' : 'QUESTION'}
                <b>{mode === 'SPRINT' ? `${sprintLeft}s` : `${index + 1} / ${totalQuestions}`}</b>
              </div>
            )}
            <button
              type="button"
              className="mini-btn"
              onClick={() => {
                stopSpeaking();
                localStorage.removeItem(ACTIVE_STUDENT_KEY);
                nav('/play');
              }}
            >
              Switch learner
            </button>
          </div>
        </div>

        {!inSession && (
          <section className="panel setup-panel">
            <div className="eyebrow">1 · CHOOSE TRAINING MODE</div>
            <div className="mode-grid">
              {MODE_META.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className={`mode-card ${mode === m.id ? 'active' : ''}`}
                  onClick={() => setMode(m.id)}
                >
                  <div className="mode-icon">{m.icon}</div>
                  <b>{m.label}</b>
                  <span>{m.desc}</span>
                </button>
              ))}
            </div>

            {mode === 'CLINIC' && (
              <div className="clinic-banner">
                Smart Clinic detected your top focus area: <b>{weakFormula.replace('_', ' ')}</b>.
                Questions will target this exact formula!
              </div>
            )}

            <div className="setup-row">
              <label>
                <span>Curriculum Level (1–8)</span>
                <select value={level} onChange={(e) => setLevel(Number(e.target.value))}>
                  {CURRICULUM_LEVELS.map((l) => (
                    <option key={l.level} value={l.level}>
                      {l.title} ({l.belt})
                    </option>
                  ))}
                </select>
              </label>

              <label>
                <span>Soroban Rods</span>
                <select value={rods} onChange={(e) => setRods(Number(e.target.value))}>
                  {[5, 7, 9, 13, 17].map((r) => (
                    <option key={r} value={r}>{r} Rods</option>
                  ))}
                </select>
              </label>

              <label>
                <span>Bead Skin</span>
                <select value={theme} onChange={(e) => setTheme(e.target.value as SorobanTheme)}>
                  {SOROBAN_THEME_OPTIONS.map((t) => (
                    <option key={t.id} value={t.id}>{t.label}</option>
                  ))}
                </select>
              </label>
            </div>

            {(mode === 'FLASH' || mode === 'AUDIO') && (
              <div className="setup-row">
                <label>
                  <span>Cadence Speed: <b>{flashSpeedMs}ms</b> / number</span>
                  <input
                    type="range"
                    min={300}
                    max={1800}
                    step={50}
                    value={flashSpeedMs}
                    onChange={(e) => setFlashSpeedMs(Number(e.target.value))}
                  />
                </label>
                {mode === 'FLASH' && (
                  <label className="checkbox-line">
                    <input
                      type="checkbox"
                      checked={showSorobanInFlash}
                      onChange={(e) => setShowSorobanInFlash(e.target.checked)}
                    />
                    <span>Show Virtual Soroban during Flash Anzan</span>
                  </label>
                )}
                {mode === 'AUDIO' && !isSpeechSupported() && (
                  <p className="error">Browser speech synthesis unavailable — visual fallback active.</p>
                )}
              </div>
            )}

            <div className="hero-actions">
              <button type="button" className="btn primary" onClick={startSession}>
                <Play size={17} /> Start {MODE_META.find((m) => m.id === mode)?.label}
              </button>
              <Link className="btn ghost" to="/parent">
                View skill report
              </Link>
            </div>
          </section>
        )}

        {inSession && !complete && question && (
          <>
            <div className="question-card">
              <div className="eyebrow">
                {mode === 'FLASH'
                  ? 'FLASH ANZAN · VISUALIZE IN YOUR MIND'
                  : mode === 'AUDIO'
                    ? 'HANDS-FREE AUDIO DICTATION'
                    : mode === 'CLINIC'
                      ? `MISTAKE CLINIC · TARGETING ${weakFormula}`
                      : `SOLVE · ${question.formulaTags.join(' · ')}`}
              </div>

              {mode === 'FLASH' || mode === 'AUDIO' ? (
                <div className="flash-stage">
                  <span>{flashDisplay || '?'}</span>
                  {mode === 'AUDIO' && !flashBusy && (
                    <button
                      type="button"
                      className="mini-btn"
                      onClick={() => void runAudioSequence(question)}
                    >
                      <RotateCcw size={13} /> Replay Audio
                    </button>
                  )}
                </div>
              ) : (
                <div className="equation">{question.displayText}</div>
              )}

              <div className="answer-line">
                YOUR ANSWER <strong>{answer || '?'}</strong>
                {combo >= 2 && <span className="combo-pill">🔥 {combo}x</span>}
              </div>

              {['ADDITION', 'ADDITION_SUBTRACTION'].includes(question.operation) &&
                mode !== 'FLASH' &&
                mode !== 'AUDIO' && (
                  <div className="coach-bar">
                    <button
                      type="button"
                      className={`mini-btn ${coachOpen ? 'accent' : ''}`}
                      onClick={() => setCoachOpen((o) => !o)}
                    >
                      <Lightbulb size={13} /> {coachOpen ? 'Hide Bead Coach' : 'Show Ghost Bead Coach'}
                    </button>
                  </div>
                )}

              {coachOpen && coachGuide && (
                <div className="coach-box">
                  <div className="coach-head">
                    <b>
                      Step {coachStep + 1} / {question.terms.length}: {coachGuide.headline}
                    </b>
                    <div className="coach-chips">
                      <button
                        type="button"
                        className="mini-btn"
                        disabled={coachStep === 0}
                        onClick={() => setCoachStep((s) => Math.max(0, s - 1))}
                      >
                        ← Prev
                      </button>
                      <button
                        type="button"
                        className="mini-btn"
                        onClick={() => setAbacusVal(coachGuide.toValue)}
                      >
                        Move bead
                      </button>
                      <button
                        type="button"
                        className="mini-btn"
                        disabled={coachStep >= question.terms.length - 1}
                        onClick={() =>
                          setCoachStep((s) => Math.min(question.terms.length - 1, s + 1))
                        }
                      >
                        Next →
                      </button>
                    </div>
                  </div>
                  <p>
                    {coachGuide.steps.length
                      ? coachGuide.steps.map((st) => `${st.placeLabel}: ${st.tip}`).join('  |  ')
                      : 'Set the starting value on your Soroban.'}
                  </p>
                </div>
              )}
            </div>

            {(mode !== 'FLASH' || showSorobanInFlash) && (
              <Soroban
                value={abacusVal}
                onChange={setAbacusVal}
                rods={rods}
                theme={theme}
                ghostTargetValue={coachOpen && coachGuide ? coachGuide.toValue : null}
                highlightRodFromRight={coachOpen && coachGuide?.steps[0] ? coachGuide.steps[0].rodIndex : null}
                onUseValue={(v) => setAnswer(String(v))}
              />
            )}

            <div className="answer-pad">
              <div className="answer-entry">{answer || 'Tap answer or use bead value'}</div>
              <div className="number-grid">
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, '.', 0, '⌫'].map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => {
                      playKeypadTap();
                      if (k === '⌫') setAnswer((a) => a.slice(0, -1));
                      else if (k === '.' && answer.includes('.')) return;
                      else setAnswer((a) => a + String(k));
                    }}
                  >
                    {k}
                  </button>
                ))}
              </div>
              <div className="pad-actions">
                <button type="button" className="btn ghost" onClick={() => setAnswer('')}>
                  Clear
                </button>
                <button
                  type="button"
                  className="btn primary submit-answer"
                  onClick={submitAnswer}
                  disabled={!answer || flashBusy}
                >
                  Lock it in ↗
                </button>
              </div>
              {feedback && (
                <p className="feedback" role="status">
                  {feedback}
                </p>
              )}
            </div>
          </>
        )}

        {complete && (
          <section className="panel complete-card">
            <div className="eyebrow">SESSION SAVED · {mode} MODE</div>
            <h2>
              {correct} / {totalQuestions} correct (
              {Math.round((correct / Math.max(1, totalQuestions)) * 100)}%)
            </h2>
            <p className="muted">
              New adaptive difficulty: <b>{difficulty}/10</b> · Streak: <b>{streak.currentStreak} day(s)</b>
            </p>

            {newBadges.length > 0 && (
              <div className="badge-unlock-box">
                <div className="eyebrow">NEW BADGES UNLOCKED!</div>
                <div className="chip-row" style={{ justifyContent: 'center', marginTop: 10 }}>
                  {newBadges.map((id) => {
                    const b = BADGE_CATALOG.find((x) => x.id === id);
                    if (!b) return null;
                    return (
                      <span className="badge-pill" key={id}>
                        {b.icon} {b.name}
                      </span>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="hero-actions" style={{ justifyContent: 'center', marginTop: 22 }}>
              <button type="button" className="btn primary" onClick={() => setInSession(false)}>
                Play again
              </button>
              <Link className="btn ghost" to="/parent">
                View skill report
              </Link>
              <Link className="btn ghost" to="/app">
                Centre dashboard
              </Link>
            </div>
          </section>
        )}
      </main>
    </Shell>
  );
}
