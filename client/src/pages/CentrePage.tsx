import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CreditCard,
  Download,
  Megaphone,
  MessageCircle,
  Printer,
  RefreshCw,
  Upload,
  UserPlus,
  Users
} from 'lucide-react';
import Shell from '../components/Shell';
import { AccuracyTrendChart, WeeklyActivityBars } from '../components/Charts';
import { LoginPassModal, ReceiptModal } from '../components/PrintableDoc';
import {
  assessChurnRisk,
  evaluatePromotion,
  predictMastery,
  type AttendanceStatus
} from '../lib/analytics';
import { CURRICULUM_LEVELS } from '../lib/curriculum';
import {
  attendanceToCsv,
  buildWhatsAppUrl,
  createEmptyAcademy,
  createSeededAcademy,
  downloadTextFile,
  formatReceiptNumber,
  makeId,
  makeUsername,
  parseCsvStudents,
  readData,
  writeData,
  type DemoData,
  type Invoice,
  type Student
} from '../lib/store';

type Tab = 'overview' | 'batches' | 'students' | 'attendance' | 'fees' | 'comms';

export default function CentrePage() {
  const [data, setData] = useState<DemoData>(() => readData());
  const [tab, setTab] = useState<Tab>('overview');
  const [notice, setNotice] = useState('');

  // Batch form
  const [batchName, setBatchName] = useState('');
  const [batchSchedule, setBatchSchedule] = useState('Mon / Wed · 5:00 PM');
  const [batchLevel, setBatchLevel] = useState(1);

  // Student form + search + CSV
  const [studentName, setStudentName] = useState('');
  const [parentName, setParentName] = useState('');
  const [parentPhone, setParentPhone] = useState('');
  const [studentBatch, setStudentBatch] = useState('');
  const [studentLevel, setStudentLevel] = useState(1);
  const [searchQuery, setSearchQuery] = useState('');
  const [csvDraft, setCsvDraft] = useState('');
  const [showCsv, setShowCsv] = useState(false);
  const [passStudent, setPassStudent] = useState<Student | null>(null);

  // Attendance
  const [attBatch, setAttBatch] = useState(() => data.batches[0]?.id ?? '');
  const [attDate, setAttDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [attMap, setAttMap] = useState<Record<string, AttendanceStatus>>({});

  // Fees
  const [invStudentId, setInvStudentId] = useState('');
  const [invLabel, setInvLabel] = useState('Monthly Tuition');
  const [invAmount, setInvAmount] = useState(1800);
  const [invDue, setInvDue] = useState(() => new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10));
  const [receiptInvoice, setReceiptInvoice] = useState<Invoice | null>(null);

  // Announcements
  const [annTitle, setAnnTitle] = useState('');
  const [annMsg, setAnnMsg] = useState('');
  const [annAudience, setAnnAudience] = useState<'ALL' | 'BATCH' | 'PARENTS'>('ALL');

  useEffect(() => {
    writeData(data);
  }, [data]);

  useEffect(() => {
    if (!attBatch) return;
    const saved = data.attendance[`${attBatch}:${attDate}`] ?? [];
    const next: Record<string, AttendanceStatus> = {};
    saved.forEach((r) => {
      next[r.studentId] = r.status;
    });
    setAttMap(next);
  }, [attBatch, attDate, data.attendance]);

  const activeStudents = useMemo(
    () => data.students.filter((s) => s.status === 'ACTIVE'),
    [data.students]
  );

  const feeSummary = useMemo(() => {
    let collected = 0;
    let pending = 0;
    let overdue = 0;
    data.invoices.forEach((inv) => {
      if (inv.status === 'PAID') collected += inv.amount;
      else if (inv.status === 'OVERDUE') overdue += inv.amount;
      else pending += inv.amount;
    });
    const total = collected + pending + overdue;
    return { collected, pending, overdue, rate: total > 0 ? Math.round((collected / total) * 100) : 100 };
  }, [data.invoices]);

  // Predictive churn & promotion radar
  const studentRadar = useMemo(() => {
    return activeStudents.map((s) => {
      const stuSessions = data.sessions.filter((x) => x.studentId === s.id);
      const stuAtt: AttendanceStatus[] = [];
      Object.values(data.attendance).forEach((list) => {
        const rec = list.find((r) => r.studentId === s.id);
        if (rec) stuAtt.push(rec.status);
      });
      const churn = assessChurnRisk(stuSessions, stuAtt);
      const promo = evaluatePromotion(s.currentLevel, stuSessions);
      const mastery = predictMastery(stuSessions, s.currentLevel);
      return { student: s, churn, promo, mastery, sessionCount: stuSessions.length };
    });
  }, [activeStudents, data.sessions, data.attendance]);

  const highRiskCount = studentRadar.filter((r) => r.churn.level === 'HIGH' || r.churn.level === 'WATCH').length;
  const avgAccuracy = useMemo(() => {
    const q = data.sessions.reduce((a, s) => a + s.totalQuestions, 0);
    const c = data.sessions.reduce((a, s) => a + s.correctCount, 0);
    return q > 0 ? Math.round((c / q) * 100) : 0;
  }, [data.sessions]);

  const projectedRetention = Math.max(
    65,
    Math.min(
      99,
      Math.round(
        100 -
          (studentRadar.filter((r) => r.churn.level === 'HIGH').length * 11 +
            studentRadar.filter((r) => r.churn.level === 'WATCH').length * 4) /
            Math.max(1, activeStudents.length / 4)
      )
    )
  );

  function addBatch(e: React.FormEvent) {
    e.preventDefault();
    const name = batchName.trim();
    if (name.length < 2) {
      setNotice('Batch name must be at least 2 characters.');
      return;
    }
    if (data.batches.some((b) => b.name.toLowerCase() === name.toLowerCase())) {
      setNotice('A batch with that name already exists.');
      return;
    }
    const id = makeId();
    setData((d) => ({
      ...d,
      batches: [
        ...d.batches,
        {
          id,
          name,
          schedule: batchSchedule || 'Flexible schedule',
          levelTarget: batchLevel,
          teacherName: d.ownerName,
          createdAt: new Date().toISOString()
        }
      ]
    }));
    if (!attBatch) setAttBatch(id);
    setBatchName('');
    setNotice(`Batch "${name}" created.`);
  }

  function deleteBatch(id: string) {
    if (!window.confirm('Remove this batch? Learners remain safely in your roster.')) return;
    setData((d) => ({
      ...d,
      batches: d.batches.filter((b) => b.id !== id),
      students: d.students.map((s) => (s.batchId === id ? { ...s, batchId: '' } : s))
    }));
    setNotice('Batch removed.');
  }

  function addStudent(e: React.FormEvent) {
    e.preventDefault();
    const name = studentName.trim();
    if (name.length < 2) {
      setNotice('Student name must be at least 2 characters.');
      return;
    }
    let username = makeUsername(name);
    while (data.students.some((s) => s.username === username)) username = makeUsername(name);
    const created: Student = {
      id: makeId(),
      name,
      username,
      pin: String(Math.floor(1000 + Math.random() * 9000)),
      batchId: studentBatch || data.batches[0]?.id || '',
      parentName: parentName.trim(),
      parentPhone: parentPhone.trim(),
      currentLevel: studentLevel,
      adaptiveDifficulty: 5,
      points: 0,
      status: 'ACTIVE',
      createdAt: new Date().toISOString()
    };
    setData((d) => ({ ...d, students: [created, ...d.students] }));
    setPassStudent(created);
    setStudentName('');
    setParentName('');
    setParentPhone('');
    setNotice(`Learner ${created.name} added! Save or print their login pass.`);
  }

  function importCsv() {
    const { valid, errors } = parseCsvStudents(csvDraft);
    if (valid.length === 0) {
      setNotice(errors.length ? `CSV error: ${errors[0].reason}` : 'Paste CSV lines first.');
      return;
    }
    const created: Student[] = valid.map((row) => {
      const matchedBatch = data.batches.find(
        (b) => b.name.toLowerCase() === row.batchName.toLowerCase()
      );
      return {
        id: makeId(),
        name: row.name,
        username: makeUsername(row.name),
        pin: String(Math.floor(1000 + Math.random() * 9000)),
        batchId: matchedBatch?.id ?? data.batches[0]?.id ?? '',
        parentName: row.parentName,
        parentPhone: row.parentPhone,
        currentLevel: row.level,
        adaptiveDifficulty: 5,
        points: 0,
        status: 'ACTIVE',
        createdAt: new Date().toISOString()
      };
    });
    setData((d) => ({ ...d, students: [...created, ...d.students] }));
    setCsvDraft('');
    setShowCsv(false);
    setNotice(
      `Imported ${created.length} learner(s)${errors.length ? ` (${errors.length} skipped)` : ''}.`
    );
  }

  function promoteStudent(id: string) {
    setData((d) => ({
      ...d,
      students: d.students.map((s) =>
        s.id === id && s.currentLevel < 8 ? { ...s, currentLevel: s.currentLevel + 1 } : s
      )
    }));
    setNotice('Learner promoted to the next belt level!');
  }

  function archiveStudent(id: string) {
    if (!window.confirm('Archive this learner? Their historical practice & receipts remain intact.')) return;
    setData((d) => ({
      ...d,
      students: d.students.map((s) => (s.id === id ? { ...s, status: 'LEFT' } : s))
    }));
    setNotice('Learner archived (status: LEFT).');
  }

  function saveAttendance() {
    if (!attBatch) return;
    const learners = activeStudents.filter((s) => s.batchId === attBatch);
    if (!learners.length) {
      setNotice('No active learners in this batch.');
      return;
    }
    const records = learners.map((s) => ({
      studentId: s.id,
      status: attMap[s.id] ?? 'Present'
    }));
    setData((d) => ({
      ...d,
      attendance: { ...d.attendance, [`${attBatch}:${attDate}`]: records }
    }));
    setNotice(`Attendance saved for ${records.length} learner(s) on ${attDate}.`);
  }

  function createInvoice(e: React.FormEvent) {
    e.preventDefault();
    const stu = activeStudents.find((s) => s.id === invStudentId) ?? activeStudents[0];
    if (!stu) return;
    const inv: Invoice = {
      id: makeId(),
      studentId: stu.id,
      studentName: stu.name,
      label: invLabel.trim() || 'Monthly Tuition',
      amount: Number(invAmount) || 0,
      dueDate: invDue,
      status: 'PENDING'
    };
    setData((d) => ({ ...d, invoices: [inv, ...d.invoices] }));
    setNotice(`Invoice created for ${stu.name}.`);
  }

  function markPaid(id: string, method: Invoice['paymentMethod']) {
    const nextSeq = data.receiptSeq + 1;
    const receiptNumber = formatReceiptNumber(new Date().getFullYear(), nextSeq);
    setData((d) => ({
      ...d,
      receiptSeq: nextSeq,
      invoices: d.invoices.map((inv) =>
        inv.id === id
          ? {
              ...inv,
              status: 'PAID',
              paidAt: new Date().toISOString(),
              paymentMethod: method,
              receiptNumber
            }
          : inv
      )
    }));
    setNotice(`Payment recorded · Receipt ${receiptNumber} issued.`);
  }

  function postAnnouncement(e: React.FormEvent) {
    e.preventDefault();
    if (annTitle.trim().length < 2 || annMsg.trim().length < 2) {
      setNotice('Enter both a title and message.');
      return;
    }
    setData((d) => ({
      ...d,
      announcements: [
        {
          id: makeId(),
          title: annTitle.trim(),
          message: annMsg.trim(),
          audience: annAudience,
          createdAt: new Date().toISOString()
        },
        ...d.announcements
      ]
    }));
    setAnnTitle('');
    setAnnMsg('');
    setNotice('Announcement published to centre feed.');
  }

  const filteredStudents = activeStudents.filter((s) =>
    `${s.name} ${s.username} ${s.parentName}`.toLowerCase().includes(searchQuery.trim().toLowerCase())
  );

  const attLearners = activeStudents.filter((s) => s.batchId === attBatch);

  return (
    <Shell>
      <main className="workspace">
        <div className="workspace-head">
          <div>
            <div className="eyebrow">CENTRE CONTROL ROOM · {data.centreName.toUpperCase()}</div>
            <h1>Roster & rhythm.</h1>
            <p>Manage batches, learners, attendance, tuition billing, and predictive retention radar.</p>
          </div>
          <div className="hero-actions" style={{ marginTop: 0 }}>
            <button
              type="button"
              className="mini-btn"
              onClick={() => downloadTextFile('abacushub-backup.json', JSON.stringify(data, null, 2), 'application/json')}
            >
              <Download size={14} /> Backup JSON
            </button>
            <button
              type="button"
              className="mini-btn"
              onClick={() => {
                setData(createSeededAcademy());
                setNotice('Sample BrightBeads academy reloaded.');
              }}
            >
              <RefreshCw size={14} /> Load sample
            </button>
            <button
              type="button"
              className="mini-btn danger"
              onClick={() => {
                if (!window.confirm('Clear all centre data on this browser?')) return;
                setData(createEmptyAcademy());
                setNotice('Started a fresh blank academy.');
              }}
            >
              Clear all
            </button>
          </div>
        </div>

        {notice && (
          <p className="feedback-bar" role="status">
            {notice}
          </p>
        )}

        <div className="stats-4">
          <div><small>ACTIVE LEARNERS</small><strong>{activeStudents.length}</strong></div>
          <div><small>AVG ACCURACY</small><strong>{avgAccuracy}%</strong></div>
          <div><small>COLLECTED FEES</small><strong>₹{feeSummary.collected.toLocaleString('en-IN')}</strong></div>
          <div><small>30D RETENTION FORECAST</small><strong className="ok-text">{projectedRetention}%</strong></div>
        </div>

        <div className="tab-bar" role="tablist">
          {[
            { id: 'overview', label: 'Overview & Radar' },
            { id: 'batches', label: 'Batches' },
            { id: 'students', label: 'Roster & CSV' },
            { id: 'attendance', label: 'Attendance' },
            { id: 'fees', label: 'Fees & Receipts' },
            { id: 'comms', label: 'Announcements' }
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              className={tab === t.id ? 'tab active' : 'tab'}
              onClick={() => setTab(t.id as Tab)}
            >
              {t.label}
              {t.id === 'overview' && highRiskCount > 0 && (
                <span className="tab-dot">{highRiskCount}</span>
              )}
            </button>
          ))}
        </div>

        {tab === 'overview' && (
          <div className="tab-content">
            <div className="two-col">
              <section className="panel">
                <div className="eyebrow">CENTRE ACCURACY TREND</div>
                <h3>Last 10 practice sessions</h3>
                <AccuracyTrendChart sessions={data.sessions} />
              </section>
              <section className="panel">
                <div className="eyebrow">DAILY PRACTICE VELOCITY</div>
                <h3>Sessions logged (past 7 days)</h3>
                <WeeklyActivityBars sessions={data.sessions} />
              </section>
            </div>

            <section className="panel">
              <div className="eyebrow">
                <AlertTriangle size={12} style={{ verticalAlign: -1, marginRight: 5 }} />
                PREDICTIVE MASTERY & CHURN RISK RADAR
              </div>
              <h2>Who needs a check-in or belt promotion?</h2>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Learner</th>
                      <th>Level</th>
                      <th>Mastery Forecast</th>
                      <th>Churn Risk</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {studentRadar.map(({ student, churn, promo, mastery }) => (
                      <tr key={student.id}>
                        <td>
                          <b>{student.name}</b>
                          <small className="block-sub">{student.username} · {data.batches.find((b) => b.id === student.batchId)?.name ?? 'Unassigned'}</small>
                        </td>
                        <td>
                          <span className="pill-tag">L{student.currentLevel}</span>
                          <small className="block-sub">{promo.progressPercent}% ready</small>
                        </td>
                        <td>
                          <span>{mastery.insight}</span>
                          <small className="block-sub">Trend: {mastery.trend} ({mastery.confidence})</small>
                        </td>
                        <td>
                          <span className={`risk-badge ${churn.level.toLowerCase()}`}>
                            {churn.level} ({churn.score})
                          </span>
                          {churn.reasons.length > 0 && (
                            <small className="block-sub">{churn.reasons[0]}</small>
                          )}
                        </td>
                        <td>
                          <div className="row-actions">
                            {promo.eligible && (
                              <button type="button" className="mini-btn accent" onClick={() => promoteStudent(student.id)}>
                                <Award size={12} /> Promote
                              </button>
                            )}
                            <a
                              className="mini-btn"
                              href={buildWhatsAppUrl(
                                student.parentPhone,
                                `Hi ${student.parentName || 'Parent'}! Quick update on ${student.name} at ${data.centreName}: Level ${student.currentLevel}, ${promo.avgAccuracy}% accuracy. ${churn.recommendedAction}`
                              )}
                              target="_blank"
                              rel="noreferrer"
                            >
                              <MessageCircle size={12} /> WhatsApp
                            </a>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {tab === 'batches' && (
          <div className="two-col tab-content">
            <section className="panel">
              <div className="eyebrow">CREATE BATCH</div>
              <h2>Schedule a class</h2>
              <form className="stack" onSubmit={addBatch}>
                <input placeholder="Batch name (e.g. Junior Champs)" value={batchName} onChange={(e) => setBatchName(e.target.value)} />
                <input placeholder="Schedule (e.g. Mon / Wed · 4:00 PM)" value={batchSchedule} onChange={(e) => setBatchSchedule(e.target.value)} />
                <select value={batchLevel} onChange={(e) => setBatchLevel(Number(e.target.value))}>
                  {CURRICULUM_LEVELS.map((l) => (
                    <option key={l.level} value={l.level}>{l.title}</option>
                  ))}
                </select>
                <button className="btn primary">Create batch</button>
              </form>
            </section>

            <section className="panel">
              <div className="eyebrow">ACTIVE BATCHES ({data.batches.length})</div>
              <h2>Batch board</h2>
              {data.batches.length === 0 ? (
                <p className="muted">No batches yet.</p>
              ) : (
                data.batches.map((b) => (
                  <div className="list-row" key={b.id}>
                    <div>
                      <b>{b.name}</b>
                      <small className="block-sub">{b.schedule} · Target L{b.levelTarget}</small>
                    </div>
                    <div className="row-actions">
                      <span className="pill-tag">
                        {activeStudents.filter((s) => s.batchId === b.id).length} learners
                      </span>
                      <button type="button" className="mini-btn danger" onClick={() => deleteBatch(b.id)}>
                        Remove
                      </button>
                    </div>
                  </div>
                ))
              )}
            </section>
          </div>
        )}

        {tab === 'students' && (
          <div className="tab-content">
            <div className="two-col">
              <section className="panel">
                <div className="eyebrow"><UserPlus size={12} style={{ verticalAlign: -1, marginRight: 5 }} />ENROLL LEARNER</div>
                <h2>Add a student</h2>
                <form className="stack" onSubmit={addStudent}>
                  <input placeholder="Student full name" value={studentName} onChange={(e) => setStudentName(e.target.value)} />
                  <div className="inline-form">
                    <select value={studentBatch} onChange={(e) => setStudentBatch(e.target.value)}>
                      <option value="">Assign batch…</option>
                      {data.batches.map((b) => (
                        <option key={b.id} value={b.id}>{b.name}</option>
                      ))}
                    </select>
                    <select value={studentLevel} onChange={(e) => setStudentLevel(Number(e.target.value))}>
                      {CURRICULUM_LEVELS.map((l) => (
                        <option key={l.level} value={l.level}>Level {l.level}</option>
                      ))}
                    </select>
                  </div>
                  <div className="inline-form">
                    <input placeholder="Parent name" value={parentName} onChange={(e) => setParentName(e.target.value)} />
                    <input placeholder="Parent WhatsApp (e.g. 9198...)" value={parentPhone} onChange={(e) => setParentPhone(e.target.value)} />
                  </div>
                  <div className="hero-actions" style={{ marginTop: 4 }}>
                    <button className="btn primary">Create & issue PIN</button>
                    <button type="button" className="btn ghost" onClick={() => setShowCsv((v) => !v)}>
                      <Upload size={15} /> Bulk CSV Import
                    </button>
                  </div>
                </form>

                {showCsv && (
                  <div className="csv-box">
                    <small className="muted">Format: <code>Name, BatchName, ParentName, ParentPhone, Level</code></small>
                    <textarea
                      rows={4}
                      placeholder={'Riya Jain, Junior Champions, Sunita Jain, 919876543200, 1\nArjun Nair, Small & Big Friends, Kiran Nair, 919811112222, 2'}
                      value={csvDraft}
                      onChange={(e) => setCsvDraft(e.target.value)}
                    />
                    <button type="button" className="btn primary" onClick={importCsv}>
                      Validate & Import Rows
                    </button>
                  </div>
                )}
              </section>

              <section className="panel">
                <div className="eyebrow"><Users size={12} style={{ verticalAlign: -1, marginRight: 5 }} />ROSTER ({filteredStudents.length})</div>
                <h2>Active students</h2>
                <input
                  className="search-input"
                  placeholder="Search by name, username or parent…"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
                <div className="roster-scroll">
                  {filteredStudents.map((s) => (
                    <div className="list-row" key={s.id}>
                      <div>
                        <b>{s.name}</b>
                        <small className="block-sub">
                          {s.username} · PIN {s.pin} · {data.batches.find((b) => b.id === s.batchId)?.name ?? 'No batch'}
                        </small>
                      </div>
                      <div className="row-actions">
                        <span className="pill-tag">L{s.currentLevel}</span>
                        <button type="button" className="mini-btn" onClick={() => setPassStudent(s)}>
                          <Printer size={12} /> Pass
                        </button>
                        <button type="button" className="mini-btn danger" onClick={() => archiveStudent(s.id)}>
                          Archive
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          </div>
        )}

        {tab === 'attendance' && (
          <section className="panel tab-content">
            <div className="sandbox-head">
              <div>
                <div className="eyebrow">3-SECOND ROLL CALL</div>
                <h2>Daily batch attendance</h2>
              </div>
              <button
                type="button"
                className="mini-btn"
                disabled={!attBatch}
                onClick={() => downloadTextFile(`attendance-${attDate}.csv`, attendanceToCsv(data, attBatch))}
              >
                <Download size={14} /> Export CSV
              </button>
            </div>

            <div className="setup-row">
              <label>
                <span>Batch</span>
                <select value={attBatch} onChange={(e) => setAttBatch(e.target.value)}>
                  <option value="">Choose batch</option>
                  {data.batches.map((b) => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
              </label>
              <label>
                <span>Date</span>
                <input type="date" value={attDate} onChange={(e) => setAttDate(e.target.value)} />
              </label>
            </div>

            {attLearners.length === 0 ? (
              <p className="muted">No active learners assigned to this batch yet.</p>
            ) : (
              attLearners.map((s) => {
                const status = attMap[s.id] ?? 'Present';
                return (
                  <div className="list-row" key={s.id}>
                    <div>
                      <b>{s.name}</b>
                      <small className="block-sub">{s.parentName || 'Parent'} · {s.parentPhone || 'No phone'}</small>
                    </div>
                    <div className="att-pills">
                      {(['Present', 'Absent', 'Late', 'Excused'] as AttendanceStatus[]).map((st) => (
                        <button
                          key={st}
                          type="button"
                          className={`att-pill ${status === st ? `active ${st.toLowerCase()}` : ''}`}
                          onClick={() => setAttMap((m) => ({ ...m, [s.id]: st }))}
                        >
                          {st}
                        </button>
                      ))}
                      {status === 'Absent' && (
                        <a
                          className="mini-btn"
                          href={buildWhatsAppUrl(
                            s.parentPhone,
                            `Hi ${s.parentName || 'Parent'}, ${s.name} was marked absent for ${data.centreName} on ${attDate}. Catch up with a 5-min Practice Dojo drill tonight!`
                          )}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <MessageCircle size={12} /> Alert
                        </a>
                      )}
                    </div>
                  </div>
                );
              })
            )}

            <button
              type="button"
              className="btn primary"
              style={{ marginTop: 18 }}
              disabled={!attBatch || !attLearners.length}
              onClick={saveAttendance}
            >
              Save roll call
            </button>
          </section>
        )}

        {tab === 'fees' && (
          <div className="tab-content">
            <div className="stats-4">
              <div><small>COLLECTED</small><strong className="ok-text">₹{feeSummary.collected.toLocaleString('en-IN')}</strong></div>
              <div><small>PENDING</small><strong>₹{feeSummary.pending.toLocaleString('en-IN')}</strong></div>
              <div><small>OVERDUE</small><strong className="bad-text">₹{feeSummary.overdue.toLocaleString('en-IN')}</strong></div>
              <div><small>COLLECTION RATE</small><strong>{feeSummary.rate}%</strong></div>
            </div>

            <div className="two-col">
              <section className="panel">
                <div className="eyebrow"><CreditCard size={12} style={{ verticalAlign: -1, marginRight: 5 }} />CREATE INVOICE</div>
                <h2>Bill tuition fee</h2>
                <form className="stack" onSubmit={createInvoice}>
                  <select value={invStudentId} onChange={(e) => setInvStudentId(e.target.value)}>
                    {activeStudents.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                  <input placeholder="Label (e.g. Jan Tuition)" value={invLabel} onChange={(e) => setInvLabel(e.target.value)} />
                  <div className="inline-form">
                    <input type="number" min={0} value={invAmount} onChange={(e) => setInvAmount(Number(e.target.value))} />
                    <input type="date" value={invDue} onChange={(e) => setInvDue(e.target.value)} />
                  </div>
                  <button className="btn primary">Issue invoice</button>
                </form>
              </section>

              <section className="panel">
                <div className="eyebrow">INVOICES & RECEIPTS ({data.invoices.length})</div>
                <h2>Payment ledger</h2>
                {data.invoices.map((inv) => (
                  <div className="list-row" key={inv.id}>
                    <div>
                      <b>{inv.studentName} · ₹{inv.amount.toLocaleString('en-IN')}</b>
                      <small className="block-sub">
                        {inv.label} · Due {inv.dueDate}
                        {inv.receiptNumber ? ` · ${inv.receiptNumber}` : ''}
                      </small>
                    </div>
                    <div className="row-actions">
                      <span className={`risk-badge ${inv.status === 'PAID' ? 'low' : inv.status === 'OVERDUE' ? 'high' : 'watch'}`}>
                        {inv.status}
                      </span>
                      {inv.status !== 'PAID' ? (
                        <button type="button" className="mini-btn accent" onClick={() => markPaid(inv.id, 'UPI')}>
                          Mark Paid
                        </button>
                      ) : (
                        <button type="button" className="mini-btn" onClick={() => setReceiptInvoice(inv)}>
                          <Printer size={12} /> Receipt
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </section>
            </div>
          </div>
        )}

        {tab === 'comms' && (
          <div className="two-col tab-content">
            <section className="panel">
              <div className="eyebrow"><Megaphone size={12} style={{ verticalAlign: -1, marginRight: 5 }} />BROADCAST</div>
              <h2>Post announcement</h2>
              <form className="stack" onSubmit={postAnnouncement}>
                <input placeholder="Headline" value={annTitle} onChange={(e) => setAnnTitle(e.target.value)} />
                <textarea rows={4} placeholder="Write announcement for parents and students…" value={annMsg} onChange={(e) => setAnnMsg(e.target.value)} />
                <select value={annAudience} onChange={(e) => setAnnAudience(e.target.value as any)}>
                  <option value="ALL">All Batches</option>
                  <option value="PARENTS">Parents Only</option>
                  <option value="BATCH">Selected Batch</option>
                </select>
                <button className="btn primary">Publish notice</button>
              </form>
            </section>
            <section className="panel">
              <div className="eyebrow">NOTICE BOARD ({data.announcements.length})</div>
              <h2>Recent updates</h2>
              {data.announcements.map((a) => (
                <div className="ann-card" key={a.id}>
                  <div className="ann-head">
                    <b>{a.title}</b>
                    <span className="pill-tag">{a.audience}</span>
                  </div>
                  <p>{a.message}</p>
                  <div className="row-actions">
                    <small className="muted">{new Date(a.createdAt).toLocaleDateString()}</small>
                    <a
                      className="mini-btn"
                      href={buildWhatsAppUrl('', `📢 *${data.centreName}*\n*${a.title}*\n${a.message}`)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <MessageCircle size={12} /> Share on WhatsApp
                    </a>
                  </div>
                </div>
              ))}
            </section>
          </div>
        )}
      </main>

      {receiptInvoice && (
        <ReceiptModal
          invoice={receiptInvoice}
          centreName={data.centreName}
          onClose={() => setReceiptInvoice(null)}
        />
      )}
      {passStudent && (
        <LoginPassModal
          student={passStudent}
          centreName={data.centreName}
          batchName={data.batches.find((b) => b.id === passStudent.batchId)?.name ?? 'General'}
          onClose={() => setPassStudent(null)}
        />
      )}
    </Shell>
  );
}
