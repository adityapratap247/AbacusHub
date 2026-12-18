import { useMemo, useState } from 'react';
import { Flame, MessageCircle, Printer, Sparkles, Trophy } from 'lucide-react';
import Shell from '../components/Shell';
import Soroban from '../components/Soroban';
import { AccuracyTrendChart, SkillBarsChart } from '../components/Charts';
import { ReceiptModal } from '../components/PrintableDoc';
import { explainSorobanMove } from '../lib/abacusMath';
import {
  BADGE_CATALOG,
  computeSkillBreakdown,
  computeStreak,
  evaluateBadges,
  evaluatePromotion,
  predictMastery
} from '../lib/analytics';
import { CURRICULUM_LEVELS } from '../lib/curriculum';
import { buildWhatsAppUrl, readData, type Invoice } from '../lib/store';

export default function ParentPortalPage() {
  const [data] = useState(() => readData());
  const activeStudents = data.students.filter((s) => s.status === 'ACTIVE');
  const [selectedId, setSelectedId] = useState(() => activeStudents[0]?.id ?? '');
  const [coachFrom, setCoachFrom] = useState(42);
  const [coachDelta, setCoachDelta] = useState(4);
  const [coachVal, setCoachVal] = useState(42);
  const [receipt, setReceipt] = useState<Invoice | null>(null);

  const student = activeStudents.find((s) => s.id === selectedId) ?? activeStudents[0];

  const sessions = useMemo(
    () => (student ? data.sessions.filter((s) => s.studentId === student.id) : []),
    [data.sessions, student]
  );

  const promo = useMemo(
    () => (student ? evaluatePromotion(student.currentLevel, sessions) : null),
    [student, sessions]
  );
  const mastery = useMemo(
    () => (student ? predictMastery(sessions, student.currentLevel) : null),
    [student, sessions]
  );
  const skills = useMemo(() => computeSkillBreakdown(sessions), [sessions]);
  const streak = useMemo(
    () => computeStreak(sessions.map((s) => s.createdAt)),
    [sessions]
  );
  const badges = useMemo(
    () =>
      student
        ? evaluateBadges({
            sessions,
            currentLevel: student.currentLevel,
            currentStreak: streak.currentStreak
          })
        : [],
    [student, sessions, streak.currentStreak]
  );

  const guide = useMemo(
    () => explainSorobanMove(coachFrom, coachDelta, 7),
    [coachFrom, coachDelta]
  );

  if (!student || !promo || !mastery) {
    return (
      <Shell>
        <main className="workspace">
          <h1>Parent Portal</h1>
          <p className="muted">Add a learner in the Centre Control Room to inspect their progress.</p>
        </main>
      </Shell>
    );
  }

  const levelMeta = CURRICULUM_LEVELS[student.currentLevel - 1];
  const invoices = data.invoices.filter((i) => i.studentId === student.id);
  const digestText = `🌟 Weekly AbacusHub Digest — ${student.name}\n• Level: ${levelMeta.title} (${levelMeta.belt})\n• Avg Accuracy: ${promo.avgAccuracy}% | Speed: ${promo.avgSpeedSec}s/q\n• Streak: ${streak.currentStreak} day(s) | Badges: ${badges.length}/12\n• Prediction: ${mastery.insight}`;

  return (
    <Shell>
      <main className="workspace">
        <div className="workspace-head">
          <div>
            <div className="eyebrow">PARENT PORTAL · SIBLING SWITCHER</div>
            <h1>{student.name}’s journey.</h1>
            <p>
              {levelMeta.title} · <b>{levelMeta.belt}</b> · {data.centreName}
            </p>
          </div>
          <div className="row-actions">
            <select
              aria-label="Switch child"
              className="child-select"
              value={student.id}
              onChange={(e) => setSelectedId(e.target.value)}
            >
              {activeStudents.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} (L{s.currentLevel})
                </option>
              ))}
            </select>
            <a
              className="btn primary"
              href={buildWhatsAppUrl(student.parentPhone, digestText)}
              target="_blank"
              rel="noreferrer"
            >
              <MessageCircle size={16} /> Share Digest
            </a>
          </div>
        </div>

        <div className="stats-4">
          <div><small>ACTIVE STREAK</small><strong><Flame size={22} style={{ verticalAlign: -3, color: '#fb923c' }} /> {streak.currentStreak}d</strong></div>
          <div><small>LEVEL ACCURACY</small><strong>{promo.avgAccuracy}%</strong></div>
          <div><small>AVG SPEED</small><strong>{promo.avgSpeedSec || '—'}s/q</strong></div>
          <div><small>PROMOTION READY</small><strong>{promo.progressPercent}%</strong></div>
        </div>

        <div className="two-col">
          <section className="panel">
            <div className="eyebrow">ACCURACY TRENDLINE</div>
            <h3>Recent session progression</h3>
            <AccuracyTrendChart sessions={sessions} />
            <div className="prediction-strip">
              <Sparkles size={15} />
              <span><b>Forecast:</b> {mastery.insight}</span>
            </div>
          </section>

          <section className="panel">
            <div className="eyebrow">FORMULA SKILL BREAKDOWN</div>
            <h3>Strengths & focus areas</h3>
            <SkillBarsChart skills={skills} />
            <div className="promo-bar-wrap">
              <div className="skill-bar-head">
                <b>Next Belt Readiness ({promo.nextLevel ? `Level ${promo.nextLevel}` : 'Max'})</b>
                <span>{promo.progressPercent}%</span>
              </div>
              <div className="bar-track">
                <div className="bar-fill good" style={{ width: `${promo.progressPercent}%` }} />
              </div>
              <small className="muted">{promo.summary}</small>
            </div>
          </section>
        </div>

        {/* Market-first feature: Parent Zero-Abacus Formula Translator */}
        <section className="panel">
          <div className="eyebrow">ZERO-ABACUS-KNOWLEDGE HOMEWORK COACH</div>
          <h2>Explain any Soroban formula in plain English</h2>
          <p className="muted">
            Not sure how <em>Small Friends (+5)</em> or <em>Big Friends (+10)</em> work? Type any starting number and step below — watch the pulsing blue outline show the exact bead move!
          </p>
          <div className="setup-row" style={{ marginTop: 14 }}>
            <label>
              <span>Starting value</span>
              <input
                type="number"
                min={0}
                max={999}
                value={coachFrom}
                onChange={(e) => {
                  const v = Math.max(0, Math.min(999, Number(e.target.value) || 0));
                  setCoachFrom(v);
                  setCoachVal(v);
                }}
              />
            </label>
            <label>
              <span>Add or subtract (e.g. +4, +8, −3)</span>
              <input
                type="number"
                min={-99}
                max={99}
                value={coachDelta}
                onChange={(e) => setCoachDelta(Number(e.target.value) || 0)}
              />
            </label>
            <div className="coach-btns-align">
              <button type="button" className="mini-btn" onClick={() => { setCoachFrom(3); setCoachVal(3); setCoachDelta(4); }}>+4 Small</button>
              <button type="button" className="mini-btn" onClick={() => { setCoachFrom(7); setCoachVal(7); setCoachDelta(8); }}>+8 Big</button>
              <button type="button" className="mini-btn accent" onClick={() => setCoachVal(guide.toValue)}>Animate result</button>
            </div>
          </div>

          <div className="coach-box">
            <b>{guide.headline} ({guide.fromValue} {guide.delta >= 0 ? `+ ${guide.delta}` : `− ${Math.abs(guide.delta)}`} = {guide.toValue})</b>
            <p>{guide.steps.map((st) => `${st.placeLabel}: ${st.tip}`).join('  |  ')}</p>
          </div>

          <Soroban
            value={coachVal}
            onChange={setCoachVal}
            rods={7}
            theme="walnut"
            ghostTargetValue={guide.toValue}
            highlightRodFromRight={guide.steps[0]?.rodIndex ?? null}
          />
        </section>

        <div className="two-col" style={{ marginTop: 18 }}>
          <section className="panel">
            <div className="eyebrow"><Trophy size={12} style={{ verticalAlign: -1, marginRight: 5 }} />BADGE CABINET ({badges.length} / {BADGE_CATALOG.length})</div>
            <h3>Earned achievements</h3>
            <div className="badge-grid">
              {BADGE_CATALOG.map((b) => {
                const earned = badges.includes(b.id);
                return (
                  <div className={`badge-tile ${earned ? 'earned' : 'locked'}`} key={b.id}>
                    <span className="b-icon">{b.icon}</span>
                    <b>{b.name}</b>
                    <small>{b.description}</small>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="panel">
            <div className="eyebrow">FEE RECEIPTS & HISTORY</div>
            <h3>Tuition status</h3>
            {invoices.length === 0 ? (
              <p className="muted">No tuition invoices assigned yet.</p>
            ) : (
              invoices.map((inv) => (
                <div className="list-row" key={inv.id}>
                  <div>
                    <b>{inv.label} · ₹{inv.amount.toLocaleString('en-IN')}</b>
                    <small className="block-sub">Due {inv.dueDate} {inv.receiptNumber ? `· ${inv.receiptNumber}` : ''}</small>
                  </div>
                  <div className="row-actions">
                    <span className={`risk-badge ${inv.status === 'PAID' ? 'low' : inv.status === 'OVERDUE' ? 'high' : 'watch'}`}>{inv.status}</span>
                    {inv.status === 'PAID' && (
                      <button type="button" className="mini-btn" onClick={() => setReceipt(inv)}>
                        <Printer size={12} /> Receipt
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </section>
        </div>
      </main>

      {receipt && (
        <ReceiptModal invoice={receipt} centreName={data.centreName} onClose={() => setReceipt(null)} />
      )}
    </Shell>
  );
}
