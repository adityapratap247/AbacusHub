# AbacusHub v1.0 — Mental Math OS & Practice Dojo

AbacusHub transforms the original 40% Core MVP into a **market-ready, end-to-end mental arithmetic platform** connecting academy operations, tactile digital practice, parent transparency, predictive retention analytics, tuition billing, and fair seeded competitions.

It runs in **zero-setup browser mode out of the box** (with a pre-seeded sample academy so every chart, badge, receipt, and tournament works immediately) **and** ships with a hardened, multi-tenant **Express + MongoDB REST API** in `server/` ready for cloud deployment.

## Market-First Features (Not Found Together in Competing Apps)

1. **Ghost Bead Formula Coach** — Pulsing blue target outlines on the interactive SVG Soroban explain *Small Friends* (`+5 − f`) and *Big Friends* (`+10 − f`) step by step in plain English.
2. **Hands-Free Audio Dictation Anzan** — Uses the native Web Speech API so learners close their eyes and calculate spoken chains, mirroring national championship listening rounds.
3. **Predictive Mastery & Churn Risk Radar** — Deterministic weighted regression forecasts days-to-promotion, 7-day accuracy trend, and flags at-risk learners (`LOW` / `WATCH` / `HIGH`) with one-click WhatsApp outreach.
4. **Parent Zero-Abacus Formula Translator** — Inside `/parent`, guardians with zero Soroban training can type any step and replay the exact bead move with explanations.
5. **Smart Mistake Clinic** — Auto-detects each learner's weakest formula tag and builds targeted remediation drills instead of random worksheets.
6. **Fair Seeded Arena & Printable Credentials** — Deterministic competition seeds with speed tie-breakers, printable championship certificates, tuition receipts (`REC-YYYY-0001`), and student login pass cards.

## Routes

| Route | Experience |
| :--- | :--- |
| `/` | Landing page with **live interactive mini Soroban sandbox**, 4 skins, pricing & feature matrix |
| `/app` | **Centre Control Room** — Predictive Radar, Batches, Roster + Bulk CSV Import, 3s Roll Call Attendance (+ CSV export & WhatsApp alerts), Fees & Printable Receipts, Announcements |
| `/play` | Kid-safe **PIN Student Gate** with arcade keypad + quick demo profiles |
| `/play/drill` | **5-Mode Practice Dojo** — Guided Drill, Flash Anzan, Audio Anzan, 60s Sprint, Smart Mistake Clinic + 5–17 rod Soroban + 4 skins |
| `/parent` | **Parent Portal** — Sibling switcher, accuracy trendline, formula breakdown, Zero-Abacus Formula Translator, 12-badge cabinet, fee receipts, WhatsApp weekly digest |
| `/arena` | **Live Competition Arena** — Seeded speed tournaments, tie-breaker leaderboard & printable certificates |
| `/roadmap` | **Future Predictions & Strategic Moat** — 2027+ product roadmap, competitor matrix & 3-year projections |

## Scripts

```bash
npm install          # Install workspace dependencies
npm run dev          # Start frontend in browser mode (http://localhost:5173)
npm run dev:fullstack # Start Express API + Vite frontend (requires MongoDB & server/.env)
npm run build        # Build production frontend bundle
npm run build:fullstack # Type-check & build both server and client
npm test             # Run all 33 unit & HTTP integration tests
```

## Security & Production Hardening (`server/`)

- Strict `centreId` tenant isolation & role-based access control (`CENTRE_OWNER`, `TEACHER`, `PARENT`, `STUDENT`)
- `bcrypt` password & PIN hashing + **5-strike 15-minute PIN lockout**
- **Anti-cheat bot guard** rejecting impossibly fast answer submissions (`< 250ms`)
- **48-hour teacher attendance edit lock**
- **Idempotent Razorpay webhook** with constant-time HMAC-SHA256 verification (`crypto.timingSafeEqual`)
- Sequential, tamper-proof receipt numbering (`REC-{YYYY}-{0001}`)
- Zod v4 schema validation with field-level error reporting

See [FUTURE_PREDICTIONS_AND_ROADMAP.md](./FUTURE_PREDICTIONS_AND_ROADMAP.md) for competitive insights, growth loops, and 2027+ product predictions.
