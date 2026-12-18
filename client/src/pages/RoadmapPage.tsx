import { Link } from 'react-router-dom';
import { Compass, Cpu, Globe, TrendingUp } from 'lucide-react';
import Shell from '../components/Shell';

export default function RoadmapPage() {
  return (
    <Shell>
      <main className="workspace">
        <div className="workspace-head">
          <div>
            <div className="eyebrow">FUTURE PREDICTIONS & COMPETITIVE STRATEGY</div>
            <h1>Built to win 2027+.</h1>
            <p>
              How AbacusHub outpaces legacy apps, retains academies for years, and scales into the global operating system for mental arithmetic.
            </p>
          </div>
          <Link className="btn primary" to="/play">Try Dojo live</Link>
        </div>

        <div className="feature-grid">
          <div className="feat-card">
            <Cpu className="feat-icon" />
            <h3>1. On-Device AI & Hand-Tracking Soroban (2027)</h3>
            <p>MediaPipe webcam finger-tracking overlays a virtual Soroban in AR so kids practice authentic two-finger pinch techniques with zero extra hardware.</p>
          </div>
          <div className="feat-card">
            <TrendingUp className="feat-icon" />
            <h3>2. Predictive Retention Flywheel</h3>
            <p>Our churn model spots a 5-day practice gap and triggers a WhatsApp micro-drill before a student ever considers quitting — lifting annual retention from 62% toward 92%+.</p>
          </div>
          <div className="feat-card">
            <Globe className="feat-icon" />
            <h3>3. Global Cross-Academy Leagues</h3>
            <p>Weekend country-vs-country Flash Anzan & Audio Anzan leagues where deterministic question seeds guarantee 100% cheat-proof rankings across low-bandwidth connections.</p>
          </div>
          <div className="feat-card">
            <Compass className="feat-icon" />
            <h3>4. White-Label Franchise Marketplace</h3>
            <p>Regional trainer institutes license AbacusHub under their own brand while sharing standardized certification packs, fee automation, and digital certificates.</p>
          </div>
        </div>

        <section className="panel" style={{ marginTop: 24 }}>
          <div className="eyebrow">COMPETITIVE MOAT MATRIX</div>
          <h2>Why academies switch to AbacusHub</h2>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Capability</th>
                  <th>AbacusHub v1.0</th>
                  <th>MySoroban</th>
                  <th>AnzanPro</th>
                  <th>Smaart Buddy</th>
                </tr>
              </thead>
              <tbody>
                <tr><td>Configurable 5–17 Rod SVG Soroban</td><td className="ok-text"><b>Built-in (4 Skins)</b></td><td>Basic</td><td>No</td><td>Legacy</td></tr>
                <tr><td>Ghost Bead Formula Coach (Small/Big Friend)</td><td className="ok-text"><b>Built-in</b></td><td>No</td><td>No</td><td>No</td></tr>
                <tr><td>Hands-Free Audio Dictation (Web Speech)</td><td className="ok-text"><b>Built-in</b></td><td>No</td><td>Paid</td><td>No</td></tr>
                <tr><td>Smart Mistake Clinic Remediation</td><td className="ok-text"><b>Built-in</b></td><td>No</td><td>No</td><td>No</td></tr>
                <tr><td>Predictive Mastery ETA & Churn Radar</td><td className="ok-text"><b>Built-in</b></td><td>No</td><td>No</td><td>No</td></tr>
                <tr><td>Parent Zero-Abacus Formula Translator</td><td className="ok-text"><b>Built-in</b></td><td>No</td><td>No</td><td>No</td></tr>
                <tr><td>Seeded Arena + Printable Certificates</td><td className="ok-text"><b>Built-in</b></td><td>No</td><td>Partial</td><td>Manual</td></tr>
                <tr><td>Tuition Billing, Receipts & Razorpay HMAC</td><td className="ok-text"><b>Built-in</b></td><td>No</td><td>No</td><td>Yes</td></tr>
              </tbody>
            </table>
          </div>
        </section>

        <section className="panel" style={{ marginTop: 20 }}>
          <div className="eyebrow">3-YEAR BUSINESS & IMPACT FORECAST</div>
          <div className="stats-4" style={{ marginBottom: 0 }}>
            <div><small>YEAR 1</small><strong>$42K</strong><small>120 Centres · 4.8K kids</small></div>
            <div><small>YEAR 2</small><strong>$270K</strong><small>650 Centres · 35K kids</small></div>
            <div><small>YEAR 3</small><strong>$1.18M</strong><small>2,400 Centres · 160K kids</small></div>
            <div><small>GROSS MARGIN</small><strong className="ok-text">88%+</strong><small>Client-first compute</small></div>
          </div>
        </section>
      </main>
    </Shell>
  );
}
