import mongoose, { Schema } from 'mongoose';

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    role: {
      type: String,
      enum: ['CENTRE_OWNER', 'TEACHER', 'PARENT', 'STUDENT'],
      required: true
    },
    email: { type: String, sparse: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, sparse: true, unique: true },
    username: { type: String, trim: true },
    passwordHash: String,
    pinHash: String,
    failedPinAttempts: { type: Number, default: 0 },
    pinLockedUntil: { type: Date, default: null },
    centreId: { type: Schema.Types.ObjectId, ref: 'Centre', index: true },
    isActive: { type: Boolean, default: true }
  },
  { timestamps: true }
);
userSchema.index({ centreId: 1, username: 1 }, { unique: true, sparse: true });

const centreSchema = new Schema(
  {
    name: { type: String, required: true },
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    address: String,
    phone: String,
    email: String,
    timezone: { type: String, default: 'Asia/Kolkata' },
    currency: { type: String, default: 'INR' },
    receiptSequence: { type: Number, default: 0 }
  },
  { timestamps: true }
);

const studentSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    centreId: { type: Schema.Types.ObjectId, ref: 'Centre', required: true, index: true },
    parentIds: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    parentPhone: String,
    parentName: String,
    dob: Date,
    grade: String,
    batchIds: [{ type: Schema.Types.ObjectId, ref: 'Batch' }],
    currentLevel: { type: Number, default: 1, min: 1, max: 8 },
    adaptiveDifficulty: { type: Number, default: 5, min: 1, max: 10 },
    points: { type: Number, default: 0 },
    badges: [{ type: String }],
    status: { type: String, enum: ['ACTIVE', 'LEFT'], default: 'ACTIVE' }
  },
  { timestamps: true }
);
studentSchema.index({ centreId: 1, status: 1 });

const batchSchema = new Schema(
  {
    centreId: { type: Schema.Types.ObjectId, ref: 'Centre', required: true, index: true },
    name: { type: String, required: true },
    levelTarget: { type: Number, default: 1, min: 1, max: 8 },
    teacherId: { type: Schema.Types.ObjectId, ref: 'User' },
    scheduleText: String,
    schedule: [{ dayOfWeek: Number, startTime: String, endTime: String }],
    studentIds: [{ type: Schema.Types.ObjectId, ref: 'Student' }]
  },
  { timestamps: true }
);

const sessionSchema = new Schema(
  {
    centreId: { type: Schema.Types.ObjectId, ref: 'Centre', required: true, index: true },
    studentId: { type: Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
    levelId: { type: Number, required: true, min: 1, max: 8 },
    mode: {
      type: String,
      enum: ['DRILL', 'FLASH', 'AUDIO', 'SPRINT', 'CLINIC'],
      default: 'DRILL'
    },
    difficulty: { type: Number, default: 5 },
    totalQuestions: Number,
    correctCount: Number,
    wrongCount: Number,
    accuracy: Number,
    durationSeconds: Number,
    attempts: [
      {
        question: String,
        userAnswer: Number,
        correctAnswer: Number,
        isCorrect: Boolean,
        timeMs: Number,
        formulaTags: [{ type: String }]
      }
    ],
    completedAt: { type: Date, default: Date.now }
  },
  { timestamps: true }
);
sessionSchema.index({ centreId: 1, completedAt: -1 });

const attendanceSchema = new Schema(
  {
    centreId: { type: Schema.Types.ObjectId, ref: 'Centre', required: true, index: true },
    batchId: { type: Schema.Types.ObjectId, ref: 'Batch', required: true },
    date: { type: String, required: true },
    lockedAt: { type: Date, default: null },
    records: [
      {
        studentId: Schema.Types.ObjectId,
        status: { type: String, enum: ['PRESENT', 'ABSENT', 'LATE', 'EXCUSED'] }
      }
    ]
  },
  { timestamps: true }
);
attendanceSchema.index({ centreId: 1, batchId: 1, date: 1 }, { unique: true });

const feePlanSchema = new Schema(
  {
    centreId: { type: Schema.Types.ObjectId, ref: 'Centre', required: true, index: true },
    name: { type: String, required: true },
    amount: { type: Number, required: true, min: 0 },
    billingCycle: { type: String, enum: ['MONTHLY', 'QUARTERLY', 'TERM'], default: 'MONTHLY' }
  },
  { timestamps: true }
);

const invoiceSchema = new Schema(
  {
    centreId: { type: Schema.Types.ObjectId, ref: 'Centre', required: true, index: true },
    studentId: { type: Schema.Types.ObjectId, ref: 'Student', required: true },
    feePlanId: { type: Schema.Types.ObjectId, ref: 'FeePlan' },
    label: { type: String, required: true },
    amount: { type: Number, required: true, min: 0 },
    dueDate: { type: String, required: true },
    status: { type: String, enum: ['PENDING', 'PAID', 'OVERDUE'], default: 'PENDING' },
    paidAt: Date,
    paymentMethod: { type: String, enum: ['CASH', 'UPI', 'CARD', 'RAZORPAY'] },
    razorpayOrderId: String,
    razorpayPaymentId: String,
    receiptNumber: { type: String, sparse: true, unique: true }
  },
  { timestamps: true }
);
invoiceSchema.index({ centreId: 1, status: 1, dueDate: 1 });

const announcementSchema = new Schema(
  {
    centreId: { type: Schema.Types.ObjectId, ref: 'Centre', required: true, index: true },
    title: { type: String, required: true },
    message: { type: String, required: true },
    audience: { type: String, enum: ['ALL', 'BATCH', 'PARENTS'], default: 'ALL' },
    batchId: { type: Schema.Types.ObjectId, ref: 'Batch' },
    authorId: { type: Schema.Types.ObjectId, ref: 'User' }
  },
  { timestamps: true }
);

const competitionSchema = new Schema(
  {
    centreId: { type: Schema.Types.ObjectId, ref: 'Centre', required: true, index: true },
    title: { type: String, required: true },
    level: { type: Number, required: true, min: 1, max: 8 },
    questionCount: { type: Number, default: 10 },
    seed: { type: Number, required: true },
    timeLimitSeconds: { type: Number, default: 180 },
    status: { type: String, enum: ['OPEN', 'CLOSED'], default: 'OPEN' },
    entries: [
      {
        studentId: Schema.Types.ObjectId,
        studentName: String,
        score: Number,
        totalQuestions: Number,
        durationSeconds: Number,
        submittedAt: Date
      }
    ]
  },
  { timestamps: true }
);

export const User = mongoose.model('User', userSchema);
export const Centre = mongoose.model('Centre', centreSchema);
export const Student = mongoose.model('Student', studentSchema);
export const Batch = mongoose.model('Batch', batchSchema);
export const PracticeSession = mongoose.model('PracticeSession', sessionSchema);
export const Attendance = mongoose.model('Attendance', attendanceSchema);
export const FeePlan = mongoose.model('FeePlan', feePlanSchema);
export const Invoice = mongoose.model('Invoice', invoiceSchema);
export const Announcement = mongoose.model('Announcement', announcementSchema);
export const Competition = mongoose.model('Competition', competitionSchema);
