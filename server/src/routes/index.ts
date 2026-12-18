import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { z } from 'zod';
import { env } from '../config/env.js';
import {
  User,
  Centre,
  Student,
  Batch,
  Attendance,
  PracticeSession,
  FeePlan,
  Invoice,
  Announcement,
  Competition
} from '../models/index.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import {
  CURRICULUM_LEVELS,
  generateQuestion,
  generateQuestionSet
} from '../services/QuestionGenerator.js';
import {
  assessChurnRisk,
  BADGE_CATALOG,
  computeSkillBreakdown,
  computeStreak,
  evaluateBadges,
  evaluatePromotion,
  nextAdaptiveDifficulty,
  predictMastery
} from '../services/AnalyticsEngine.js';
import {
  calculateFeeSummary,
  formatReceiptNumber,
  verifyRazorpaySignature
} from '../services/FeeService.js';
import {
  buildCertificateData,
  generateCompetitionSet,
  rankParticipants
} from '../services/CompetitionService.js';
import { explainSorobanMove } from '../lib/abacusMath.js';

const router = Router();
const PIN_LOCKOUT_THRESHOLD = 5;
const PIN_LOCKOUT_MS = 15 * 60 * 1000;
const MIN_ANSWER_MS = 250; // anti-cheat bot guard

const tokenFor = (user: any) =>
  jwt.sign(
    { centreId: user.centreId, role: user.role },
    env.jwtSecret,
    { subject: String(user._id), expiresIn: '7d' }
  );

// Public curriculum & Soroban coach helper endpoints (stateless, zero DB required)
router.get('/curriculum/levels', (_req, res) => {
  res.json({ levels: CURRICULUM_LEVELS, badges: BADGE_CATALOG });
});

router.get('/curriculum/preview-question', (req, res) => {
  const level = Math.max(1, Math.min(8, Number(req.query.level ?? 1)));
  const termsCount = Math.max(2, Math.min(8, Number(req.query.termsCount ?? 4)));
  const difficulty = Math.max(1, Math.min(10, Number(req.query.difficulty ?? 5)));
  const seed = req.query.seed !== undefined ? Number(req.query.seed) : Date.now();
  const question = generateQuestion({ level, termsCount, seed, difficulty });
  res.json(question);
});

router.get('/soroban/explain', (req, res) => {
  const from = Number(req.query.from ?? 0);
  const delta = Number(req.query.delta ?? 0);
  const rods = Math.max(5, Math.min(17, Number(req.query.rods ?? 13)));
  if (!Number.isSafeInteger(from) || !Number.isSafeInteger(delta)) {
    return res.status(400).json({ message: 'from and delta must be integers' });
  }
  res.json(explainSorobanMove(from, delta, rods));
});

// Authentication
router.post('/auth/register-centre', async (req, res) => {
  const schema = z.object({
    name: z.string().min(2),
    ownerName: z.string().min(2),
    email: z.string().email(),
    password: z.string().min(8),
    phone: z.string().optional()
  });
  const input = schema.parse(req.body);
  const session = await mongoose.startSession();
  try {
    let response: any;
    await session.withTransaction(async () => {
      const existing = await User.findOne({ email: input.email }).session(session);
      if (existing) throw Object.assign(new Error('Email already registered'), { status: 409 });
      const [owner] = await User.create(
        [
          {
            name: input.ownerName,
            email: input.email,
            phone: input.phone,
            role: 'CENTRE_OWNER',
            passwordHash: await bcrypt.hash(input.password, 12)
          }
        ],
        { session }
      );
      const [centre] = await Centre.create(
        [{ name: input.name, ownerId: owner._id, email: input.email, phone: input.phone }],
        { session }
      );
      owner.centreId = centre._id;
      await owner.save({ session });
      response = {
        token: tokenFor(owner),
        user: { id: owner._id, name: owner.name, role: owner.role },
        centre
      };
    });
    res.status(201).json(response);
  } finally {
    await session.endSession();
  }
});

router.post('/auth/login', async (req, res) => {
  const { email, password } = z
    .object({ email: z.string().email(), password: z.string() })
    .parse(req.body);
  const user = await User.findOne({ email, isActive: true });
  if (!user?.passwordHash || !(await bcrypt.compare(password, user.passwordHash))) {
    return res.status(401).json({ message: 'Invalid credentials' });
  }
  res.json({
    token: tokenFor(user),
    user: { id: user._id, name: user.name, role: user.role, centreId: user.centreId }
  });
});

router.post('/auth/student-login', async (req, res) => {
  const { username, pin } = z
    .object({ username: z.string().min(2), pin: z.string().regex(/^\d{4}$/) })
    .parse(req.body);
  const user = await User.findOne({ username, role: 'STUDENT', isActive: true });
  if (!user?.pinHash) return res.status(401).json({ message: 'Invalid username or PIN' });

  if (user.pinLockedUntil && user.pinLockedUntil.getTime() > Date.now()) {
    const mins = Math.ceil((user.pinLockedUntil.getTime() - Date.now()) / 60000);
    return res.status(423).json({
      message: `Too many wrong PIN attempts. Try again in ${mins} minute(s).`
    });
  }

  const ok = await bcrypt.compare(pin, user.pinHash);
  if (!ok) {
    user.failedPinAttempts = (user.failedPinAttempts ?? 0) + 1;
    if (user.failedPinAttempts >= PIN_LOCKOUT_THRESHOLD) {
      user.pinLockedUntil = new Date(Date.now() + PIN_LOCKOUT_MS);
      user.failedPinAttempts = 0;
    }
    await user.save();
    return res.status(401).json({ message: 'Invalid username or PIN' });
  }

  user.failedPinAttempts = 0;
  user.pinLockedUntil = null;
  await user.save();
  res.json({
    token: tokenFor(user),
    user: { id: user._id, name: user.name, role: user.role, centreId: user.centreId }
  });
});

// Razorpay payment webhook (verified via HMAC-SHA256, idempotent)
router.post('/fees/webhook/razorpay', async (req, res) => {
  const secret = process.env.RAZORPAY_KEY_SECRET ?? 'abacushub_dev_webhook_secret';
  const { orderId, paymentId, signature, invoiceId } = z
    .object({
      orderId: z.string().min(1),
      paymentId: z.string().min(1),
      signature: z.string().min(1),
      invoiceId: z.string().min(1)
    })
    .parse(req.body);

  if (!verifyRazorpaySignature(orderId, paymentId, signature, secret)) {
    return res.status(400).json({ message: 'Invalid payment signature' });
  }

  const existing = await Invoice.findById(invoiceId);
  if (!existing) return res.status(404).json({ message: 'Invoice not found' });
  if (existing.status === 'PAID') return res.json({ invoice: existing, idempotent: true });

  const centre = await Centre.findByIdAndUpdate(
    existing.centreId,
    { $inc: { receiptSequence: 1 } },
    { new: true }
  );
  const receiptNumber = formatReceiptNumber(
    new Date().getFullYear(),
    centre?.receiptSequence ?? 1
  );

  const updated = await Invoice.findOneAndUpdate(
    { _id: invoiceId, status: { $ne: 'PAID' } },
    {
      status: 'PAID',
      paidAt: new Date(),
      paymentMethod: 'RAZORPAY',
      razorpayOrderId: orderId,
      razorpayPaymentId: paymentId,
      receiptNumber
    },
    { new: true }
  );

  res.json({ invoice: updated ?? existing, idempotent: !updated });
});

// Authenticated routes (strict tenant scoping via req.auth.centreId)
router.use(authenticate);

// Batches
router.get('/batches', async (req, res) =>
  res.json(await Batch.find({ centreId: req.auth!.centreId }).sort({ name: 1 }))
);

router.post('/batches', requireRole('CENTRE_OWNER', 'TEACHER'), async (req, res) => {
  const input = z
    .object({
      name: z.string().min(2),
      levelTarget: z.number().int().min(1).max(8).optional(),
      scheduleText: z.string().optional()
    })
    .parse(req.body);
  res
    .status(201)
    .json(await Batch.create({ ...input, centreId: req.auth!.centreId }));
});

router.patch('/batches/:id', requireRole('CENTRE_OWNER', 'TEACHER'), async (req, res) => {
  const update = z
    .object({
      name: z.string().min(2).optional(),
      levelTarget: z.number().int().min(1).max(8).optional(),
      scheduleText: z.string().optional()
    })
    .parse(req.body);
  const batch = await Batch.findOneAndUpdate(
    { _id: req.params.id, centreId: req.auth!.centreId },
    update,
    { new: true, runValidators: true }
  );
  if (!batch) return res.status(404).json({ message: 'Batch not found' });
  res.json(batch);
});

router.delete('/batches/:id', requireRole('CENTRE_OWNER'), async (req, res) => {
  const batch = await Batch.findOneAndDelete({
    _id: req.params.id,
    centreId: req.auth!.centreId
  });
  if (!batch) return res.status(404).json({ message: 'Batch not found' });
  res.status(204).send();
});

// Students
router.get('/students', requireRole('CENTRE_OWNER', 'TEACHER'), async (req, res) => {
  const students = await Student.find({ centreId: req.auth!.centreId })
    .populate('userId', 'name username')
    .sort({ createdAt: -1 });
  res.json(
    students.map((s) => ({
      ...s.toObject(),
      name: (s.userId as any)?.name,
      username: (s.userId as any)?.username
    }))
  );
});

router.post('/students', requireRole('CENTRE_OWNER', 'TEACHER'), async (req, res) => {
  const { name, batchId, parentName, parentPhone, currentLevel } = z
    .object({
      name: z.string().min(2),
      batchId: z.string().optional(),
      parentName: z.string().optional(),
      parentPhone: z.string().optional(),
      currentLevel: z.number().int().min(1).max(8).optional()
    })
    .parse(req.body);
  if (batchId && !(await Batch.exists({ _id: batchId, centreId: req.auth!.centreId }))) {
    return res.status(404).json({ message: 'Batch not found' });
  }
  const base = name.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12) || 'learner';
  let username = `${base}${Math.floor(100 + Math.random() * 900)}`;
  while (await User.exists({ centreId: req.auth!.centreId, username })) {
    username = `${base}${Math.floor(100 + Math.random() * 900)}`;
  }
  const pin = String(Math.floor(1000 + Math.random() * 9000));
  const user = await User.create({
    name,
    username,
    role: 'STUDENT',
    centreId: req.auth!.centreId,
    pinHash: await bcrypt.hash(pin, 10)
  });
  const student = await Student.create({
    userId: user._id,
    centreId: req.auth!.centreId,
    parentName,
    parentPhone,
    currentLevel: currentLevel ?? 1,
    batchIds: batchId ? [batchId] : []
  });
  if (batchId) {
    await Batch.updateOne(
      { _id: batchId, centreId: req.auth!.centreId },
      { $addToSet: { studentIds: student._id } }
    );
  }
  res.status(201).json({ student, credentials: { username, pin } });
});

// Soft-delete student (audit trail preserved)
router.delete('/students/:id', requireRole('CENTRE_OWNER'), async (req, res) => {
  const student = await Student.findOneAndUpdate(
    { _id: req.params.id, centreId: req.auth!.centreId },
    { status: 'LEFT' },
    { new: true }
  );
  if (!student) return res.status(404).json({ message: 'Student not found' });
  res.json(student);
});

// Parent portal scoped to linked children
router.get('/parent/children', requireRole('PARENT', 'CENTRE_OWNER', 'TEACHER'), async (req, res) => {
  const filter: any = { centreId: req.auth!.centreId, status: 'ACTIVE' };
  if (req.auth!.role === 'PARENT') {
    filter.parentIds = req.auth!.userId;
  }
  const children = await Student.find(filter).populate('userId', 'name username');
  res.json(children);
});

// Attendance
router.get('/attendance', async (req, res) => {
  const q = z
    .object({
      batchId: z.string(),
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
    })
    .parse(req.query);
  res.json(
    await Attendance.findOne({
      centreId: req.auth!.centreId,
      batchId: q.batchId,
      date: q.date
    })
  );
});

router.post('/attendance', requireRole('CENTRE_OWNER', 'TEACHER'), async (req, res) => {
  const input = z
    .object({
      batchId: z.string(),
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      records: z.array(
        z.object({
          studentId: z.string(),
          status: z.enum(['PRESENT', 'ABSENT', 'LATE', 'EXCUSED'])
        })
      )
    })
    .parse(req.body);
  const batch = await Batch.findOne({
    _id: input.batchId,
    centreId: req.auth!.centreId
  });
  if (!batch) return res.status(404).json({ message: 'Batch not found' });

  const existing = await Attendance.findOne({
    centreId: req.auth!.centreId,
    batchId: input.batchId,
    date: input.date
  });
  if (
    existing?.createdAt &&
    req.auth!.role === 'TEACHER' &&
    Date.now() - existing.createdAt.getTime() > 48 * 3600 * 1000
  ) {
    return res.status(403).json({
      message: 'Attendance edit window (48h) has expired. Contact the centre owner.'
    });
  }

  const validIds = new Set(batch.studentIds.map(String));
  if (input.records.some((r) => !validIds.has(r.studentId))) {
    return res
      .status(400)
      .json({ message: 'Attendance includes a student outside this batch' });
  }
  const attendance = await Attendance.findOneAndUpdate(
    { centreId: req.auth!.centreId, batchId: input.batchId, date: input.date },
    { ...input, centreId: req.auth!.centreId },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
  res.json(attendance);
});

// Practice & Analytics
router.get('/practice/next', async (req, res) => {
  const level = Math.max(1, Math.min(8, Number(req.query.level ?? 1)));
  const termsCount = Math.max(2, Math.min(8, Number(req.query.termsCount ?? 4)));
  const difficulty = Math.max(1, Math.min(10, Number(req.query.difficulty ?? 5)));
  const question = generateQuestion({
    level,
    termsCount,
    difficulty,
    seed: Math.floor(Math.random() * 1e9)
  });
  res.json(question);
});

router.get('/practice/set', async (req, res) => {
  const level = Math.max(1, Math.min(8, Number(req.query.level ?? 1)));
  const count = Math.max(1, Math.min(30, Number(req.query.count ?? 10)));
  const termsCount = Math.max(2, Math.min(8, Number(req.query.termsCount ?? 4)));
  const difficulty = Math.max(1, Math.min(10, Number(req.query.difficulty ?? 5)));
  res.json(generateQuestionSet(level, count, termsCount, Date.now(), difficulty));
});

router.post('/practice/sessions', requireRole('STUDENT'), async (req, res) => {
  const input = z
    .object({
      levelId: z.number().int().min(1).max(8),
      mode: z.enum(['DRILL', 'FLASH', 'AUDIO', 'SPRINT', 'CLINIC']).optional(),
      totalQuestions: z.number().int().min(1).max(100),
      correctCount: z.number().int().min(0),
      durationSeconds: z.number().int().min(0),
      attempts: z.array(
        z.object({
          question: z.string(),
          userAnswer: z.number(),
          correctAnswer: z.number(),
          timeMs: z.number().optional(),
          formulaTags: z.array(z.string()).optional()
        })
      )
    })
    .parse(req.body);

  // Anti-cheat: reject impossibly fast automated submissions
  const suspicious = input.attempts.filter(
    (a) => typeof a.timeMs === 'number' && a.timeMs > 0 && a.timeMs < MIN_ANSWER_MS
  );
  if (suspicious.length >= 3) {
    return res.status(400).json({ message: 'Submission flagged: answers arrived too fast.' });
  }

  const student = await Student.findOne({
    userId: req.auth!.userId,
    centreId: req.auth!.centreId
  });
  if (!student) return res.status(404).json({ message: 'Student profile not found' });

  const verifiedAttempts = input.attempts.map((a) => ({
    ...a,
    isCorrect: a.userAnswer === a.correctAnswer
  }));
  const correctCount = verifiedAttempts.filter((a) => a.isCorrect).length;
  const totalQuestions = input.totalQuestions;
  const session = await PracticeSession.create({
    centreId: req.auth!.centreId,
    studentId: student._id,
    levelId: input.levelId,
    mode: input.mode ?? 'DRILL',
    difficulty: student.adaptiveDifficulty,
    totalQuestions,
    correctCount,
    wrongCount: totalQuestions - correctCount,
    accuracy: Math.round((correctCount / totalQuestions) * 100),
    durationSeconds: input.durationSeconds,
    attempts: verifiedAttempts
  });

  student.points += correctCount * 10;
  student.adaptiveDifficulty = nextAdaptiveDifficulty(
    student.adaptiveDifficulty,
    verifiedAttempts
  );

  const allSessions = await PracticeSession.find({ studentId: student._id });
  const mapped = allSessions.map((s) => ({
    studentId: String(s.studentId),
    levelId: s.levelId,
    mode: s.mode,
    totalQuestions: s.totalQuestions ?? 0,
    correctCount: s.correctCount ?? 0,
    durationSeconds: s.durationSeconds ?? 0,
    createdAt: (s.completedAt ?? new Date()).toISOString()
  }));
  const streak = computeStreak(mapped.map((s) => s.createdAt));
  student.badges = evaluateBadges({
    sessions: mapped,
    currentLevel: student.currentLevel,
    currentStreak: streak.currentStreak
  });
  await student.save();

  res.status(201).json({ session, streak, adaptiveDifficulty: student.adaptiveDifficulty, badges: student.badges });
});

router.get('/practice/sessions', requireRole('CENTRE_OWNER', 'TEACHER'), async (req, res) => {
  const sessions = await PracticeSession.find({ centreId: req.auth!.centreId })
    .sort({ completedAt: -1 })
    .limit(100)
    .populate('studentId');
  res.json(sessions);
});

router.get('/analytics/student/:id', async (req, res) => {
  const student = await Student.findOne({
    _id: req.params.id,
    centreId: req.auth!.centreId
  });
  if (!student) return res.status(404).json({ message: 'Student not found' });

  const [sessions, attendanceDocs] = await Promise.all([
    PracticeSession.find({ centreId: req.auth!.centreId, studentId: student._id }).sort({
      completedAt: -1
    }),
    Attendance.find({
      centreId: req.auth!.centreId,
      'records.studentId': student._id
    })
  ]);

  const mappedSessions = sessions.map((s) => ({
    studentId: String(s.studentId),
    levelId: s.levelId,
    mode: s.mode,
    totalQuestions: s.totalQuestions ?? 0,
    correctCount: s.correctCount ?? 0,
    durationSeconds: s.durationSeconds ?? 0,
    createdAt: (s.completedAt ?? new Date()).toISOString(),
    attempts: (s.attempts ?? []).map((a: any) => ({
      question: a.question,
      userAnswer: a.userAnswer,
      correctAnswer: a.correctAnswer,
      isCorrect: a.isCorrect,
      timeMs: a.timeMs,
      formulaTags: a.formulaTags
    }))
  }));

  const mappedAttendance = attendanceDocs.flatMap((doc) =>
    doc.records
      .filter((r) => String(r.studentId) === String(student._id))
      .map((r) => ({ date: doc.date, studentId: String(r.studentId), status: r.status as any }))
  );

  res.json({
    promotion: evaluatePromotion(student.currentLevel, mappedSessions),
    prediction: predictMastery(mappedSessions, student.currentLevel),
    churnRisk: assessChurnRisk(mappedSessions, mappedAttendance),
    skills: computeSkillBreakdown(mappedSessions),
    streak: computeStreak(mappedSessions.map((s) => s.createdAt)),
    badges: student.badges
  });
});

// Fees & Invoices
router.get('/fees/plans', requireRole('CENTRE_OWNER', 'TEACHER'), async (req, res) => {
  res.json(await FeePlan.find({ centreId: req.auth!.centreId }));
});

router.post('/fees/plans', requireRole('CENTRE_OWNER'), async (req, res) => {
  const input = z
    .object({
      name: z.string().min(2),
      amount: z.number().min(0),
      billingCycle: z.enum(['MONTHLY', 'QUARTERLY', 'TERM']).default('MONTHLY')
    })
    .parse(req.body);
  res.status(201).json(await FeePlan.create({ ...input, centreId: req.auth!.centreId }));
});

router.get('/fees/invoices', requireRole('CENTRE_OWNER', 'TEACHER', 'PARENT'), async (req, res) => {
  const invoices = await Invoice.find({ centreId: req.auth!.centreId }).sort({ dueDate: -1 });
  res.json({
    invoices,
    summary: calculateFeeSummary(
      invoices.map((i) => ({ amount: i.amount, status: i.status as any, dueDate: i.dueDate }))
    )
  });
});

router.post('/fees/invoices', requireRole('CENTRE_OWNER'), async (req, res) => {
  const input = z
    .object({
      studentId: z.string(),
      label: z.string().min(2),
      amount: z.number().min(0),
      dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
    })
    .parse(req.body);
  const inv = await Invoice.create({ ...input, centreId: req.auth!.centreId, status: 'PENDING' });
  res.status(201).json(inv);
});

router.post('/fees/invoices/:id/mark-paid', requireRole('CENTRE_OWNER'), async (req, res) => {
  const { paymentMethod } = z
    .object({ paymentMethod: z.enum(['CASH', 'UPI', 'CARD', 'RAZORPAY']).default('UPI') })
    .parse(req.body);
  const centre = await Centre.findByIdAndUpdate(
    req.auth!.centreId,
    { $inc: { receiptSequence: 1 } },
    { new: true }
  );
  const receiptNumber = formatReceiptNumber(
    new Date().getFullYear(),
    centre?.receiptSequence ?? 1
  );
  const invoice = await Invoice.findOneAndUpdate(
    { _id: req.params.id, centreId: req.auth!.centreId, status: { $ne: 'PAID' } },
    { status: 'PAID', paidAt: new Date(), paymentMethod, receiptNumber },
    { new: true }
  );
  if (!invoice) return res.status(404).json({ message: 'Pending invoice not found' });
  res.json(invoice);
});

// Announcements
router.get('/announcements', async (req, res) => {
  res.json(
    await Announcement.find({ centreId: req.auth!.centreId })
      .sort({ createdAt: -1 })
      .limit(50)
  );
});

router.post('/announcements', requireRole('CENTRE_OWNER', 'TEACHER'), async (req, res) => {
  const input = z
    .object({
      title: z.string().min(2),
      message: z.string().min(2),
      audience: z.enum(['ALL', 'BATCH', 'PARENTS']).default('ALL'),
      batchId: z.string().optional()
    })
    .parse(req.body);
  res.status(201).json(
    await Announcement.create({
      ...input,
      centreId: req.auth!.centreId,
      authorId: req.auth!.userId
    })
  );
});

// Competitions
router.get('/competitions', async (req, res) => {
  const list = await Competition.find({ centreId: req.auth!.centreId }).sort({ createdAt: -1 });
  res.json(
    list.map((c) => ({
      ...c.toObject(),
      leaderboard: rankParticipants(
        (c.entries ?? []).map((e) => ({
          studentId: String(e.studentId),
          studentName: e.studentName ?? 'Learner',
          score: e.score ?? 0,
          totalQuestions: e.totalQuestions ?? c.questionCount,
          durationSeconds: e.durationSeconds ?? 0,
          submittedAt: (e.submittedAt ?? new Date()).toISOString()
        }))
      )
    }))
  );
});

router.post('/competitions', requireRole('CENTRE_OWNER', 'TEACHER'), async (req, res) => {
  const input = z
    .object({
      title: z.string().min(2),
      level: z.number().int().min(1).max(8),
      questionCount: z.number().int().min(5).max(30).default(10),
      timeLimitSeconds: z.number().int().min(30).max(900).default(180)
    })
    .parse(req.body);
  const seed = Math.floor(Math.random() * 1_000_000);
  const comp = await Competition.create({ ...input, seed, centreId: req.auth!.centreId });
  res.status(201).json({
    competition: comp,
    questions: generateCompetitionSet(input.level, input.questionCount, seed)
  });
});

router.post('/competitions/:id/submit', requireRole('STUDENT'), async (req, res) => {
  const input = z
    .object({
      score: z.number().int().min(0),
      durationSeconds: z.number().int().min(1)
    })
    .parse(req.body);
  const comp = await Competition.findOne({ _id: req.params.id, centreId: req.auth!.centreId });
  if (!comp) return res.status(404).json({ message: 'Competition not found' });
  const student = await Student.findOne({ userId: req.auth!.userId }).populate('userId', 'name');
  if (!student) return res.status(404).json({ message: 'Student not found' });

  const centre = await Centre.findById(req.auth!.centreId);
  comp.entries.push({
    studentId: student._id,
    studentName: (student.userId as any)?.name ?? 'Learner',
    score: Math.min(comp.questionCount, input.score),
    totalQuestions: comp.questionCount,
    durationSeconds: input.durationSeconds,
    submittedAt: new Date()
  });
  await comp.save();

  const ranked = rankParticipants(
    comp.entries.map((e) => ({
      studentId: String(e.studentId),
      studentName: e.studentName ?? 'Learner',
      score: e.score ?? 0,
      totalQuestions: e.totalQuestions ?? comp.questionCount,
      durationSeconds: e.durationSeconds ?? 0,
      submittedAt: (e.submittedAt ?? new Date()).toISOString()
    }))
  );
  const myEntry = ranked.find((r) => r.studentId === String(student._id));
  res.status(201).json({
    leaderboard: ranked,
    certificate: myEntry
      ? buildCertificateData(myEntry, comp.title, centre?.name ?? 'AbacusHub Centre')
      : null
  });
});

export default router;
