import type { Invoice, Student } from '../lib/store';

export function ReceiptModal({
  invoice,
  centreName,
  onClose
}: {
  invoice: Invoice;
  centreName: string;
  onClose: () => void;
}) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card printable-area" onClick={(e) => e.stopPropagation()}>
        <div className="receipt-header">
          <div>
            <div className="eyebrow">OFFICIAL TUITION RECEIPT</div>
            <h2>{centreName}</h2>
          </div>
          <div className="receipt-badge">{invoice.receiptNumber ?? 'PENDING'}</div>
        </div>
        <div className="receipt-grid">
          <div><small>STUDENT</small><b>{invoice.studentName}</b></div>
          <div><small>PARTICULARS</small><b>{invoice.label}</b></div>
          <div><small>AMOUNT</small><b>₹{invoice.amount.toLocaleString('en-IN')}</b></div>
          <div><small>STATUS</small><b className="ok-text">{invoice.status}</b></div>
          <div><small>METHOD</small><b>{invoice.paymentMethod ?? '—'}</b></div>
          <div><small>DATE</small><b>{invoice.paidAt ? new Date(invoice.paidAt).toLocaleDateString() : invoice.dueDate}</b></div>
        </div>
        <p className="muted" style={{ marginTop: 18 }}>
          Generated digitally by AbacusHub. No signature required for electronic verification.
        </p>
        <div className="hero-actions no-print" style={{ marginTop: 20 }}>
          <button className="btn primary" onClick={() => window.print()}>Print / Save PDF</button>
          <button className="btn ghost" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}

export function CertificateModal({
  studentName,
  title,
  centreName,
  rank,
  badge,
  score,
  durationSeconds,
  onClose
}: {
  studentName: string;
  title: string;
  centreName: string;
  rank: number;
  badge: string;
  score: string;
  durationSeconds: number;
  onClose: () => void;
}) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card cert-frame printable-area" onClick={(e) => e.stopPropagation()}>
        <div className="eyebrow">◈ ABACUSHUB OFFICIAL CHAMPIONSHIP CERTIFICATE</div>
        <h2 className="cert-title">{badge} Award</h2>
        <p className="muted">This proudly certifies that</p>
        <div className="cert-name">{studentName}</div>
        <p className="cert-body">
          achieved <b>Rank #{rank}</b> in <b>{title}</b> hosted by <b>{centreName}</b> with a verified score of{' '}
          <b>{score}</b> in <b>{durationSeconds}s</b>.
        </p>
        <div className="cert-meta">
          <span>Issued {new Date().toLocaleDateString()}</span>
          <span>Verified Digital Seal ◈</span>
        </div>
        <div className="hero-actions no-print" style={{ justifyContent: 'center', marginTop: 22 }}>
          <button className="btn primary" onClick={() => window.print()}>Print Certificate</button>
          <button className="btn ghost" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}

export function LoginPassModal({
  student,
  centreName,
  batchName,
  onClose
}: {
  student: Student;
  centreName: string;
  batchName: string;
  onClose: () => void;
}) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card pass-card printable-area" onClick={(e) => e.stopPropagation()}>
        <div className="eyebrow">STUDENT DOJO ACCESS PASS</div>
        <h2>{student.name}</h2>
        <p className="muted">{centreName} · {batchName}</p>
        <div className="receipt-grid" style={{ marginTop: 14 }}>
          <div><small>USERNAME</small><b className="mono-lg">{student.username}</b></div>
          <div><small>4-DIGIT PIN</small><b className="mono-lg">{student.pin}</b></div>
          <div><small>LEVEL</small><b>Level {student.currentLevel}</b></div>
          <div><small>PRACTICE URL</small><b>/play</b></div>
        </div>
        <div className="hero-actions no-print" style={{ marginTop: 20 }}>
          <button className="btn primary" onClick={() => window.print()}>Print Login Card</button>
          <button className="btn ghost" onClick={onClose}>Done</button>
        </div>
      </div>
    </div>
  );
}
