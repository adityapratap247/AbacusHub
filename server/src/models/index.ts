
import mongoose, { Schema } from 'mongoose';

const userSchema = new Schema({
  name: { type: String, required: true, trim: true },
  role: { type: String, enum: ['CENTRE_OWNER','TEACHER','PARENT','STUDENT'], required: true },
  email: { type: String, sparse: true, unique: true, lowercase: true, trim: true },
  phone: { type: String, sparse: true, unique: true },
  username: { type: String, trim: true },
  passwordHash: String, pinHash: String,
  centreId: { type: Schema.Types.ObjectId, ref: 'Centre', index: true },
  isActive: { type: Boolean, default: true }
}, { timestamps: true });
userSchema.index({ centreId: 1, username: 1 }, { unique: true, sparse: true });

const centreSchema = new Schema({
  name: { type: String, required: true }, ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  address: String, phone: String, email: String, timezone: { type: String, default: 'Asia/Kolkata' }, currency: { type: String, default: 'INR' }
}, { timestamps: true });
const studentSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  centreId: { type: Schema.Types.ObjectId, ref: 'Centre', required: true, index: true },
  dob: Date, grade: String, batchIds: [{ type: Schema.Types.ObjectId, ref: 'Batch' }],
  currentLevel: { type: Number, default: 1 }, points: { type: Number, default: 0 }
}, { timestamps: true });
const batchSchema = new Schema({
  centreId: { type: Schema.Types.ObjectId, ref: 'Centre', required: true, index: true },
  name: { type: String, required: true }, teacherId: { type: Schema.Types.ObjectId, ref: 'User' },
  schedule: [{ dayOfWeek: Number, startTime: String, endTime: String }],
  studentIds: [{ type: Schema.Types.ObjectId, ref: 'Student' }]
}, { timestamps: true });
const sessionSchema = new Schema({
  centreId: { type: Schema.Types.ObjectId, ref: 'Centre', required: true, index: true },
  studentId: { type: Schema.Types.ObjectId, ref: 'Student', required: true },
  levelId: { type: Number, required: true }, totalQuestions: Number, correctCount: Number, wrongCount: Number,
  accuracy: Number, durationSeconds: Number, attempts: [{ question: String, userAnswer: Number, correctAnswer: Number, isCorrect: Boolean, timeMs: Number }],
  completedAt: { type: Date, default: Date.now }
}, { timestamps: true });
const attendanceSchema = new Schema({
  centreId: { type: Schema.Types.ObjectId, ref: 'Centre', required: true, index: true },
  batchId: { type: Schema.Types.ObjectId, ref: 'Batch', required: true },
  date: { type: String, required: true }, records: [{ studentId: Schema.Types.ObjectId, status: { type: String, enum: ['PRESENT','ABSENT','LATE'] } }]
}, { timestamps: true });
attendanceSchema.index({ centreId: 1, batchId: 1, date: 1 }, { unique: true });

export const User = mongoose.model('User', userSchema);
export const Centre = mongoose.model('Centre', centreSchema);
export const Student = mongoose.model('Student', studentSchema);
export const Batch = mongoose.model('Batch', batchSchema);
export const PracticeSession = mongoose.model('PracticeSession', sessionSchema);
export const Attendance = mongoose.model('Attendance', attendanceSchema);
