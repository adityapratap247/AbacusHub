import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import Soroban from '../components/Soroban';
import { playCorrectChime, playErrorBoop } from '../lib/soundEngine';
import confetti from 'canvas-confetti';

type Batch = { id: string; name: string; createdAt: string };
type Student = { id: string; name: string; username: string; pin: string; batchId: string; currentLevel: number; createdAt: string };
type Attempt = { question: string; userAnswer: number; correctAnswer: number };
type Session = { id: string; studentId: string; studentName: string; levelId: number; totalQuestions: number; correctCount: number; durationSeconds: number; createdAt: string; attempts: Attempt[] };
type AttendanceRecord = { studentId: string; status: 'Present' | 'Absent' | 'Late' };
type DemoData = { centreName: string; batches: Batch[]; students: Student[]; sessions: Session[]; attendance: Record<string, AttendanceRecord[]> };
type Question = { terms: number[]; answer: number; operation: string };
const STORAGE_KEY = 'abacushub_demo_v2';
const ACTIVE_STUDENT_KEY = 'abacushub_demo_student';
const emptyData: DemoData = { centreName: 'AbacusHub Demo Centre', batches: [], students: [], sessions: [], attendance: {} };
function readData(): DemoData {
  try { const raw = localStorage.getItem(STORAGE_KEY); return raw ? { ...emptyData, ...JSON.parse(raw) } : emptyData; }
  catch { return emptyData; }
}
function writeData(data: DemoData) { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); }
function makeId() { return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`; }
function makeUsername(name: string) { const base = name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '').slice(0, 10) || 'student'; return `${base}${Math.floor(100 + Math.random() * 900)}`; }
function makeQuestion(): Question {
  const terms = Array.from({ length: 5 }, (_, i) => i === 0 ? Math.floor(Math.random() * 20) + 40 : (Math.random() > 0.5 ? 1 : -1) * (Math.floor(Math.random() * 9) + 1));
  return { terms, answer: terms.reduce((sum, n) => sum + n, 0), operation: 'mixed' };
}
function Shell({ children }: { children: React.ReactNode }) {
  return <div className="app-shell"><header className="topbar"><Link to="/" className="brand">◈ ABACUSHUB <small style={{ color: '#9ba8c4', fontSize: 9, letterSpacing: 1 }}>DEMO</small></Link><nav><Link to="/app">CENTRE</Link><Link to="/play">PRACTICE DOJO</Link></nav></header>{children}</div>;
}
function Landing() {
  return <Shell><main className="hero"><div className="eyebrow">ABACUSHUB / INTERACTIVE DEMO</div><h1>Small moves.<br/><span>Big brain energy.</span></h1><p>Explore a digital abacus centre. Create batches, add learners, mark attendance and try student practice — no account, database or server setup required.</p><div className="hero-actions"><Link className="btn primary" to="/app">Open demo centre ↗</Link><Link className="btn ghost" to="/play">Try student practice</Link></div><div className="hero-stamp"><span>YOUR DEMO DATA STAYS IN THIS BROWSER</span><b>NO DATABASE · NO LOGIN</b></div></main></Shell>;
}
function Centre() {
  const [data, setData] = useState<DemoData>(() => readData());
  const [batchName, setBatchName] = useState('');
  const [studentName, setStudentName] = useState('');
  const [selectedBatch, setSelectedBatch] = useState('');
  const [credentials, setCredentials] = useState<Student | null>(null);
  const [notice, setNotice] = useState('');
  const [attendanceBatch, setAttendanceBatch] = useState('');
  const [attendance, setAttendance] = useState<Record<string, AttendanceRecord['status']>>({});
  const [showCredentials, setShowCredentials] = useState(false);
  useEffect(() => { writeData(data); }, [data]);
  const latestSessions = useMemo(() => [...data.sessions].sort((a,b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 8), [data.sessions]);
  const learnersInAttendanceBatch = data.students.filter(s => s.batchId === attendanceBatch);
  function addBatch(e: React.FormEvent) {
    e.preventDefault(); const name = batchName.trim();
    if (name.length < 2) { setNotice('Please enter a batch name with at least 2 characters.'); return; }
    if (data.batches.some(b => b.name.toLowerCase() === name.toLowerCase())) { setNotice('A batch with that name already exists.'); return; }
    setData(d => ({ ...d, batches: [...d.batches, { id: makeId(), name, createdAt: new Date().toISOString() }] }));
    setBatchName(''); setNotice('Batch created successfully.');
  }
  function addStudent(e: React.FormEvent) {
    e.preventDefault(); const name = studentName.trim();
    if (name.length < 2) { setNotice('Student name must be at least 2 characters.'); return; }
    let username = makeUsername(name); while (data.students.some(s => s.username === username)) username = makeUsername(name);
    const student: Student = { id: makeId(), name, username, pin: String(Math.floor(1000 + Math.random() * 9000)), batchId: selectedBatch, currentLevel: 1, createdAt: new Date().toISOString() };
    setData(d => ({ ...d, students: [...d.students, student] })); setCredentials(student); setShowCredentials(true); setStudentName(''); setNotice('Learner added. Save their login details before closing this panel.');
  }
  function saveAttendance() {
    if (!attendanceBatch) { setNotice('Choose a batch first.'); return; }
    if (!learnersInAttendanceBatch.length) { setNotice('There are no learners in this batch yet. Add learners and assign them to this batch first.'); return; }
    if (learnersInAttendanceBatch.some(s => !attendance[s.id])) { setNotice('Mark every learner as present, absent or late before saving.'); return; }
    const key = `${attendanceBatch}:${new Date().toISOString().slice(0,10)}`;
    const records = learnersInAttendanceBatch.map(s => ({ studentId: s.id, status: attendance[s.id] } as AttendanceRecord));
    setData(d => ({ ...d, attendance: { ...d.attendance, [key]: records } })); setNotice('Attendance saved on this device.');
  }
  function resetDemo() {
    if (!window.confirm('Reset all demo batches, learners, attendance and practice results on this browser?')) return;
    localStorage.removeItem(STORAGE_KEY); localStorage.removeItem(ACTIVE_STUDENT_KEY); setData(emptyData); setCredentials(null); setAttendance({}); setNotice('Demo data has been reset.');
  }
  const todayKey = attendanceBatch ? `${attendanceBatch}:${new Date().toISOString().slice(0,10)}` : '';
  const savedToday = data.attendance[todayKey] ?? [];
  return <Shell><main className="workspace"><div className="workspace-head"><div><div className="eyebrow">CENTRE CONTROL ROOM · DEMO MODE</div><h1>Roster & rhythm.</h1><p>{data.centreName} · Your changes are saved in this browser only.</p></div><button className="btn ghost" onClick={resetDemo}>Reset demo data</button></div>
    {notice && <p className="feedback" role="status">{notice}</p>}
    <div className="stats"><div><small>ACTIVE BATCHES</small><strong>{data.batches.length}</strong></div><div><small>STUDENTS</small><strong>{data.students.length}</strong></div><div><small>PRACTICE SESSIONS</small><strong>{data.sessions.length}</strong></div></div>
    <div className="two-col"><section className="panel"><div className="eyebrow">01 / BATCHES</div><h2>Batch board</h2><form className="inline-form" onSubmit={addBatch}><input placeholder="e.g. Foundation A" value={batchName} onChange={e=>setBatchName(e.target.value)} aria-label="Batch name"/><button className="btn primary">Add batch</button></form>{data.batches.length===0?<p className="muted">No batches yet. Create your first batch above.</p>:data.batches.map(b=><div className="list-row" key={b.id}><b>{b.name}</b><span>{data.students.filter(s=>s.batchId===b.id).length} learners</span></div>)}</section>
    <section className="panel"><div className="eyebrow">02 / ROSTER</div><h2>Add a learner</h2><form className="stack" onSubmit={addStudent}><input placeholder="Student name" value={studentName} onChange={e=>setStudentName(e.target.value)} aria-label="Student name"/><select value={selectedBatch} onChange={e=>setSelectedBatch(e.target.value)} aria-label="Assign batch"><option value="">No batch yet</option>{data.batches.map(b=><option value={b.id} key={b.id}>{b.name}</option>)}</select><button className="btn primary">Create student</button></form>
    {showCredentials && credentials && <div className="credential"><b>Student login created</b><p>Name: <strong>{credentials.name}</strong></p><p>Username: <strong>{credentials.username}</strong></p><p>PIN: <strong>{credentials.pin}</strong></p><small>These demo credentials are stored in this browser. Share them only in your demo.</small><button className="btn ghost" style={{ marginTop: 10 }} onClick={()=>setShowCredentials(false)}>Hide details</button></div>}
    {data.students.length===0?<p className="muted">Learners you add will appear here.</p>:data.students.map(s=><div className="list-row" key={s.id}><span><b>{s.name}</b><small style={{display:'block',color:'#91a0bd'}}>{s.username} · {data.batches.find(b=>b.id===s.batchId)?.name ?? 'No batch'}</small></span><span>Level {s.currentLevel}</span></div>)}</section></div>
    <section className="panel"><div className="eyebrow">03 / ATTENDANCE</div><h2>Today's roll call</h2><div className="stack"><select value={attendanceBatch} onChange={e=>{setAttendanceBatch(e.target.value);setAttendance({});}}><option value="">Choose batch</option>{data.batches.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</select>{attendanceBatch && (learnersInAttendanceBatch.length ? learnersInAttendanceBatch.map(s=><div className="list-row" key={s.id}><b>{s.name}</b><select aria-label={`Attendance for ${s.name}`} value={attendance[s.id]??''} onChange={e=>setAttendance(a=>({...a,[s.id]:e.target.value as AttendanceRecord['status']}))}><option value="">Select status</option><option>Present</option><option>Absent</option><option>Late</option></select></div>) : <p className="muted">No learners assigned to this batch yet.</p>)}{savedToday.length>0&&<p className="muted">Attendance already saved for {savedToday.length} learners today.</p>}<button className="btn primary" disabled={!attendanceBatch || !learnersInAttendanceBatch.length} onClick={saveAttendance}>Save attendance</button></div></section>
    <section className="panel"><div className="eyebrow">04 / STUDENT PROGRESS</div><h2>Recent practice sessions</h2>{latestSessions.length===0?<p className="muted">No practice sessions yet. Use a learner's username and PIN on the Practice Dojo to try it.</p>:latestSessions.map(s=><div className="list-row" key={s.id}><span><b>{s.studentName}</b><small style={{display:'block',color:'#91a0bd'}}>{new Date(s.createdAt).toLocaleString()}</small></span><strong>{s.correctCount}/{s.totalQuestions} correct</strong></div>)}</section>
  </main></Shell>;
}
function StudentLogin() {
  const nav=useNavigate(); const [data] = useState(() => readData()); const [username,setUsername]=useState(''); const [pin,setPin]=useState(''); const [error,setError]=useState('');
  function login() { const student=data.students.find(s=>s.username.toLowerCase()===username.trim().toLowerCase()&&s.pin===pin); if(!student){setError(data.students.length?'That username and PIN do not match. Please check the details from the demo centre.':'No demo learners yet. Open the centre dashboard and create a learner first.');return;} localStorage.setItem(ACTIVE_STUDENT_KEY,student.id); nav('/play/drill'); }
  return <Shell><section className="dojo-login"><div className="eyebrow">STUDENT GATE / DEMO PIN ENTRY</div><h1>Ready, player one?</h1><p>Enter a learner username and four-digit PIN created in the demo centre.</p><input placeholder="Username" value={username} onChange={e=>setUsername(e.target.value)} aria-label="Username"/><div className="pin-display">{pin.padEnd(4,'•').split('').map((v,i)=><span key={i}>{v}</span>)}</div><div className="keypad">{[1,2,3,4,5,6,7,8,9,'⌫',0,'GO'].map(k=><button key={k} onClick={()=>{if(k==='⌫')setPin(p=>p.slice(0,-1));else if(k==='GO')login();else if(pin.length<4)setPin(p=>p+String(k));}}>{k}</button>)}</div>{error&&<p className="error" role="alert">{error}</p>}<p className="muted"><Link to="/app">Go to demo centre to create a learner ↗</Link></p></section></Shell>;
}
function Drill() {
  const nav=useNavigate(); const [student,setStudent]=useState<Student|null>(null); const [question,setQuestion]=useState<Question>(()=>makeQuestion()); const [answer,setAnswer]=useState(''); const [index,setIndex]=useState(0); const [correct,setCorrect]=useState(0); const [started]=useState(Date.now()); const [feedback,setFeedback]=useState(''); const [abacus,setAbacus]=useState(0); const [attempts,setAttempts]=useState<Attempt[]>([]); const [complete,setComplete]=useState(false);
  useEffect(()=>{const id=localStorage.getItem(ACTIVE_STUDENT_KEY);const found=readData().students.find(s=>s.id===id);if(found)setStudent(found);else nav('/play');},[nav]);
  function next() {
    if(!student||complete||!answer.trim())return; const value=Number(answer); const ok=value===question.answer; const attempt:Attempt={question:question.terms.map((t,i)=>i===0?String(t):`${t<0?'−':'+'} ${Math.abs(t)}`).join(' '),userAnswer:value,correctAnswer:question.answer}; const updated=[...attempts,attempt]; setAttempts(updated); if(ok){setCorrect(c=>c+1);playCorrectChime();setFeedback('CLEAN HIT! +1 POINT');}else{playErrorBoop();setFeedback(`GOOD TRY — answer: ${question.answer}`);}
    window.setTimeout(()=>{if(index===9){const score=updated.filter(a=>a.userAnswer===a.correctAnswer).length;const session:Session={id:makeId(),studentId:student.id,studentName:student.name,levelId:1,totalQuestions:10,correctCount:score,durationSeconds:Math.round((Date.now()-started)/1000),createdAt:new Date().toISOString(),attempts:updated};const current=readData();writeData({...current,sessions:[...current.sessions,session]});setCorrect(score);setComplete(true);confetti({particleCount:130,spread:80,origin:{y:.65}});setFeedback(`SESSION COMPLETE · ${score}/10`);}else{setQuestion(makeQuestion());setAnswer('');setIndex(i=>i+1);setFeedback('');setAbacus(0);}},650);
  }
  if(!student)return <Shell><section className="dojo-login"><p>Loading learner…</p></section></Shell>;
  return <Shell><main className="dojo"><div className="dojo-head"><div><div className="eyebrow">DAILY QUEST / LEVEL 01</div><h1>Number dojo.</h1><p className="muted">Player: {student.name}</p></div><div className="quest-count">QUESTION <b>{complete?'10 / 10':`${index+1} / 10`}</b></div></div>{!complete&&<><div className="question-card"><div className="eyebrow">SOLVE THE SEQUENCE</div><div className="equation">{question.terms.map((t,i)=><span key={i}>{i>0&&<em>{t<0?'−':'+'}</em>}{Math.abs(t)}</span>)}</div><div className="answer-line">YOUR ANSWER <strong>{answer||'?'}</strong></div></div><Soroban value={abacus} onChange={setAbacus}/><div className="answer-pad"><div className="answer-entry">{answer||'Enter answer'}</div><div className="number-grid">{[1,2,3,4,5,6,7,8,9,'CLEAR',0,'⌫'].map(k=><button key={k} onClick={()=>{if(k==='CLEAR')setAnswer('');else if(k==='⌫')setAnswer(a=>a.slice(0,-1));else setAnswer(a=>a+String(k));}}>{k}</button>)}</div><button className="btn primary submit-answer" onClick={next} disabled={!answer}>Lock it in ↗</button>{feedback&&<p className="feedback" role="status">{feedback}</p>}</div></>}{complete&&<section className="panel" style={{textAlign:'center',marginTop:24}}><div className="eyebrow">SESSION SAVED ON THIS DEVICE</div><h2>{correct} / 10 correct</h2><p>Your practice result is now visible in the centre dashboard in this browser.</p><div className="hero-actions" style={{justifyContent:'center'}}><Link className="btn primary" to="/app">View centre progress</Link><button className="btn ghost" onClick={()=>{localStorage.removeItem(ACTIVE_STUDENT_KEY);nav('/play');}}>Exit practice</button></div></section>}</main></Shell>;
}
function RegisterRedirect() { return <Navigate to="/app" replace/>; }
export default function App(){ return <Routes><Route path="/" element={<Landing/>}/><Route path="/register" element={<RegisterRedirect/>}/><Route path="/app" element={<Centre/>}/><Route path="/play" element={<StudentLogin/>}/><Route path="/play/drill" element={<Drill/>}/><Route path="*" element={<Navigate to="/"/>}/></Routes>; }
