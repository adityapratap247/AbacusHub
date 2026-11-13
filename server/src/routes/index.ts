
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { z } from 'zod';
import { env } from '../config/env.js';
import { User, Centre, Student, Batch, Attendance, PracticeSession } from '../models/index.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { generateQuestion } from '../services/QuestionGenerator.js';

const router = Router();
const tokenFor = (user: any) => jwt.sign({ centreId: user.centreId, role: user.role }, env.jwtSecret, { subject: String(user._id), expiresIn: '7d' });

router.post('/auth/register-centre', async (req,res) => {
  const schema = z.object({ name:z.string().min(2), ownerName:z.string().min(2), email:z.string().email(), password:z.string().min(8), phone:z.string().optional() });
  const input = schema.parse(req.body);
  const session = await mongoose.startSession();
  try {
    let response: any;
    await session.withTransaction(async () => {
      const existing = await User.findOne({ email: input.email }).session(session);
      if (existing) throw Object.assign(new Error('Email already registered'), { status: 409 });
      const [owner] = await User.create([{ name:input.ownerName, email:input.email, phone:input.phone, role:'CENTRE_OWNER', passwordHash:await bcrypt.hash(input.password,12) }], { session });
      const [centre] = await Centre.create([{ name:input.name, ownerId:owner._id, email:input.email, phone:input.phone }], { session });
      owner.centreId = centre._id; await owner.save({ session });
      response = { token: tokenFor(owner), user: { id:owner._id, name:owner.name, role:owner.role }, centre };
    });
    res.status(201).json(response);
  } finally { await session.endSession(); }
});
router.post('/auth/login', async (req,res) => {
  const { email,password } = z.object({email:z.string().email(),password:z.string()}).parse(req.body);
  const user = await User.findOne({ email, isActive:true });
  if (!user?.passwordHash || !await bcrypt.compare(password,user.passwordHash)) return res.status(401).json({message:'Invalid credentials'});
  res.json({ token:tokenFor(user), user:{id:user._id,name:user.name,role:user.role} });
});
router.post('/auth/student-login', async (req,res) => {
  const { username,pin } = z.object({username:z.string().min(2),pin:z.string().regex(/^\d{4}$/)}).parse(req.body);
  const user = await User.findOne({ username, role:'STUDENT', isActive:true });
  if (!user?.pinHash || !await bcrypt.compare(pin,user.pinHash)) return res.status(401).json({message:'Invalid username or PIN'});
  res.json({ token:tokenFor(user), user:{id:user._id,name:user.name,role:user.role} });
});

router.use(authenticate);
router.get('/batches', async (req,res) => res.json(await Batch.find({centreId:req.auth!.centreId}).sort({name:1})));
router.post('/batches', requireRole('CENTRE_OWNER','TEACHER'), async (req,res) => {
  const {name}=z.object({name:z.string().min(2)}).parse(req.body);
  res.status(201).json(await Batch.create({name,centreId:req.auth!.centreId}));
});
router.patch('/batches/:id', requireRole('CENTRE_OWNER','TEACHER'), async (req,res) => {
  const batch=await Batch.findOneAndUpdate({_id:req.params.id,centreId:req.auth!.centreId},req.body,{new:true,runValidators:true});
  if(!batch)return res.status(404).json({message:'Batch not found'});res.json(batch);
});
router.delete('/batches/:id', requireRole('CENTRE_OWNER'), async (req,res) => {
  const batch=await Batch.findOneAndDelete({_id:req.params.id,centreId:req.auth!.centreId});
  if(!batch)return res.status(404).json({message:'Batch not found'});res.status(204).send();
});
router.get('/students', requireRole('CENTRE_OWNER','TEACHER'), async (req,res) => {
  const students=await Student.find({centreId:req.auth!.centreId}).populate('userId','name username').sort({createdAt:-1});
  res.json(students.map(s=>({ ...s.toObject(), name:(s.userId as any)?.name, username:(s.userId as any)?.username })));
});
router.post('/students', requireRole('CENTRE_OWNER','TEACHER'), async (req,res) => {
  const {name,batchId}=z.object({name:z.string().min(2),batchId:z.string().optional()}).parse(req.body);
  if(batchId && !await Batch.exists({_id:batchId,centreId:req.auth!.centreId}))return res.status(404).json({message:'Batch not found'});
  const base=name.toLowerCase().replace(/[^a-z0-9]/g,'').slice(0,12)||'learner';
  let username=`${base}${Math.floor(100+Math.random()*900)}`;
  while(await User.exists({centreId:req.auth!.centreId,username}))username=`${base}${Math.floor(100+Math.random()*900)}`;
  const pin=String(Math.floor(1000+Math.random()*9000));
  const user=await User.create({name,username,role:'STUDENT',centreId:req.auth!.centreId,pinHash:await bcrypt.hash(pin,10)});
  const student=await Student.create({userId:user._id,centreId:req.auth!.centreId,batchIds:batchId?[batchId]:[]});
  if(batchId)await Batch.updateOne({_id:batchId,centreId:req.auth!.centreId},{$addToSet:{studentIds:student._id}});
  res.status(201).json({student,credentials:{username,pin}});
});
router.get('/attendance', async(req,res)=>{
  const q=z.object({batchId:z.string(),date:z.string().regex(/^\d{4}-\d{2}-\d{2}$/)}).parse(req.query);
  res.json(await Attendance.findOne({centreId:req.auth!.centreId,batchId:q.batchId,date:q.date}));
});
router.post('/attendance', requireRole('CENTRE_OWNER','TEACHER'), async(req,res)=>{
  const input=z.object({batchId:z.string(),date:z.string().regex(/^\d{4}-\d{2}-\d{2}$/),records:z.array(z.object({studentId:z.string(),status:z.enum(['PRESENT','ABSENT','LATE'])}))}).parse(req.body);
  const batch=await Batch.findOne({_id:input.batchId,centreId:req.auth!.centreId});
  if(!batch)return res.status(404).json({message:'Batch not found'});
  const validIds=new Set(batch.studentIds.map(String));
  if(input.records.some(r=>!validIds.has(r.studentId)))return res.status(400).json({message:'Attendance includes a student outside this batch'});
  const attendance=await Attendance.findOneAndUpdate({centreId:req.auth!.centreId,batchId:input.batchId,date:input.date},{...input,centreId:req.auth!.centreId},{upsert:true,new:true,setDefaultsOnInsert:true});
  res.json(attendance);
});
router.get('/practice/next', async(req,res)=>{
  const level=Number(req.query.level??1); const question=generateQuestion({level,termsCount:3,seed:Math.floor(Math.random()*1e9)});
  res.json({terms:question.terms,answer:question.answer,operation:question.operation});
});
router.post('/practice/sessions', requireRole('STUDENT'), async(req,res)=>{
  const input=z.object({levelId:z.number().int().min(1).max(3),totalQuestions:z.number().int().min(1).max(100),correctCount:z.number().int().min(0),durationSeconds:z.number().int().min(0),attempts:z.array(z.object({question:z.string(),userAnswer:z.number(),correctAnswer:z.number(),timeMs:z.number().optional()}))}).parse(req.body);
  const student=await Student.findOne({userId:req.auth!.userId,centreId:req.auth!.centreId});
  if(!student)return res.status(404).json({message:'Student profile not found'});
  const verifiedAttempts=input.attempts.map(a=>({...a,isCorrect:a.userAnswer===a.correctAnswer}));
  const correctCount=verifiedAttempts.filter(a=>a.isCorrect).length;
  const totalQuestions=input.totalQuestions;
  const session=await PracticeSession.create({centreId:req.auth!.centreId,studentId:student._id,levelId:input.levelId,totalQuestions,correctCount,wrongCount:totalQuestions-correctCount,accuracy:Math.round(correctCount/totalQuestions*100),durationSeconds:input.durationSeconds,attempts:verifiedAttempts});
  student.points+=correctCount;await student.save();
  res.status(201).json(session);
});
router.get('/practice/sessions', requireRole('CENTRE_OWNER','TEACHER'), async(req,res)=>{
  const sessions=await PracticeSession.find({centreId:req.auth!.centreId}).sort({completedAt:-1}).limit(100).populate('studentId');
  res.json(sessions);
});
export default router;
