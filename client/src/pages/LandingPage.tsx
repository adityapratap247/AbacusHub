import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Headphones,
  LineChart,
  ShieldCheck,
  Sparkles,
  Trophy,
  Users,
  Zap,
  ArrowUpRight
} from 'lucide-react';
import Shell from '../components/Shell';
import Soroban, { SOROBAN_THEME_OPTIONS, type SorobanTheme } from '../components/Soroban';
import { explainSorobanMove } from '../lib/abacusMath';

export default function LandingPage() {
  const [sandboxVal, setSandboxVal] = useState(42);
  const [theme, setTheme] = useState<SorobanTheme>('walnut');
  const [coachTip, setCoachTip] = useState(() => explainSorobanMove(42, 4, 7));

  const tryFormula = (delta: number) => {
    const base = sandboxVal > 80 || sandboxVal < 15 ? 42 : sandboxVal;
    const guide = explainSorobanMove(base, delta, 7);
    setSandboxVal(base);
    setCoachTip(guide);
  };

  return (
    <Shell>
      <main className="landing-wrap">
        <section className="hero-grid">
          <div className="hero-copy">
            <div className="eyebrow">ABACUSHUB v1.0 · COMPLETE MENTAL MATH OS</div>
            <h1>
              Small moves.<br />
              <span>Big brain energy.</span>
            </h1>
            <p>
              The unified operating system for abacus academies, parents, and young learners.
              Authentic 17-rod virtual Soroban, hands-free Audio Anzan, step-by-step Ghost Bead
              coaching, predictive churn radar, tuition billing, and live tournaments — right in the browser.
            </p>
            <div className="hero-actions">
              <Link className="btn primary" to="/app">
                Open Centre Room <ArrowUpRight size={17} />
              </Link>
              <Link className="btn ghost" to="/play">
                Enter Practice Dojo
              </Link>
              <Link className="btn ghost" to="/parent">
                Parent Portal
              </Link>
            </div>
            <div className="hero-metrics">
              <div><strong>8</strong><span>Curriculum Levels</span></div>
              <div><strong>5</strong><span>Practice Modes</span></div>
              <div><strong>12</strong><span>Earned Badges</span></div>
              <div><strong>0ms</strong><span>Audio Synthesis</span></div>
            </div>
          </div>

          <div className="hero-sandbox panel">
            <div className="sandbox-head">
              <div>
                <div className="eyebrow">LIVE SOROBAN SANDBOX</div>
                <h3>Try sliding real beads right now</h3>
              </div>
              <div className="skin-pills">
                {SOROBAN_THEME_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={theme === opt.id ? 'pill active' : 'pill'}
                    onClick={() => setTheme(opt.id)}
                  >
                    {opt.label.split(' ')[0]}
                  </button>
                ))}
              </div>
            </div>

            <Soroban
              value={sandboxVal}
              onChange={setSandboxVal}
              rods={7}
              theme={theme}
              ghostTargetValue={coachTip.toValue !== sandboxVal ? coachTip.toValue : null}
              showControls
            />

            <div className="coach-preview">
              <div className="coach-chips">
                <button type="button" className="mini-btn" onClick={() => tryFormula(4)}>Demo +4 Small Friend</button>
                <button type="button" className="mini-btn" onClick={() => tryFormula(8)}>Demo +8 Big Friend</button>
                <button type="button" className="mini-btn" onClick={() => tryFormula(-3)}>Demo −3</button>
                <button type="button" className="mini-btn accent" onClick={() => setSandboxVal(coachTip.toValue)}>Snap to target</button>
              </div>
              <div className="coach-note">
                <b>{coachTip.headline}:</b>{' '}
                {coachTip.steps[0]?.tip ?? 'Tap any bead to hear synthesized wooden clacks!'}
              </div>
            </div>
          </div>
        </section>

        <section className="section-block">
          <div className="eyebrow">WHY ABACUSHUB STANDS APART</div>
          <h2>Six market-first capabilities no legacy abacus app bundles together</h2>
          <div className="feature-grid">
            <div className="feat-card">
              <Sparkles className="feat-icon" />
              <h3>Ghost Bead Formula Coach</h3>
              <p>Explains <em>Small Friends</em> & <em>Big Friends</em> with pulsing target outlines on the Soroban so kids learn the real bead move instead of guessing.</p>
            </div>
            <div className="feat-card">
              <Headphones className="feat-icon" />
              <h3>Hands-Free Audio Anzan</h3>
              <p>Uses native Web Speech dictation so learners close their eyes and calculate spoken chains — matching real national championship listening rounds.</p>
            </div>
            <div className="feat-card">
              <LineChart className="feat-icon" />
              <h3>Predictive Mastery & Churn Radar</h3>
              <p>Forecasts days to next belt promotion, projected 7-day accuracy, and flags at-risk students before they drop out.</p>
            </div>
            <div className="feat-card">
              <Users className="feat-icon" />
              <h3>Parent Zero-Abacus Translator</h3>
              <p>Parents with zero Soroban training can replay their child’s missed questions step-by-step and send formatted Sunday digests on WhatsApp.</p>
            </div>
            <div className="feat-card">
              <Zap className="feat-icon" />
              <h3>Smart Mistake Clinic</h3>
              <p>Auto-builds targeted remediation drills around each child’s weakest formula pattern instead of mindless random worksheets.</p>
            </div>
            <div className="feat-card">
              <Trophy className="feat-icon" />
              <h3>Fair Seeded Arena & Certificates</h3>
              <p>Deterministic competition packs with speed tie-breakers and instant printable championship certificates for parent-driven viral growth.</p>
            </div>
          </div>
        </section>

        <section className="section-block">
          <div className="eyebrow">SIMPLE TRANSPARENT PRICING</div>
          <h2>Built to scale from a solo tutor to a 50-branch franchise</h2>
          <div className="pricing-grid">
            <div className="price-card">
              <small>STARTER DOJO</small>
              <div className="price">$0<span>/mo</span></div>
              <p>Up to 15 learners, 2 batches, full 17-rod Soroban, local browser mode.</p>
              <Link className="btn ghost" to="/app">Start free</Link>
            </div>
            <div className="price-card featured">
              <small>ACADEMY PRO</small>
              <div className="price">$29<span>/mo</span></div>
              <p>Up to 100 learners, cloud sync, Audio Anzan, Predictive Churn Radar & WhatsApp digests.</p>
              <Link className="btn primary" to="/app">Explore demo</Link>
            </div>
            <div className="price-card">
              <small>FRANCHISE</small>
              <div className="price">$99<span>/mo</span></div>
              <p>Multi-centre RBAC, automated tuition invoicing, Razorpay webhooks & live Arena hosting.</p>
              <Link className="btn ghost" to="/roadmap">See vision</Link>
            </div>
          </div>
        </section>

        <footer className="hero-stamp">
          <span>
            <ShieldCheck size={14} style={{ verticalAlign: -2, marginRight: 6 }} />
            DEMO SAVES LOCALLY · FULL EXPRESS + MONGODB API READY IN <code>server/</code>
          </span>
          <Link to="/roadmap" className="accent-link">READ FUTURE PREDICTIONS & ROADMAP ↗</Link>
        </footer>
      </main>
    </Shell>
  );
}
