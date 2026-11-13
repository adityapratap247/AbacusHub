
import 'express-async-errors';
import express from 'express';
import cors from 'cors';
import { connectDatabase } from './config/db.js';
import { env } from './config/env.js';
import routes from './routes/index.js';

const app=express();
app.use(cors({origin:env.clientOrigin,credentials:true}));
app.use(express.json({limit:'1mb'}));
app.get('/health',(_req,res)=>res.json({status:'ok',service:'abacushub-api'}));
app.use('/api/v1',routes);
app.use((err:any,_req:express.Request,res:express.Response,_next:express.NextFunction)=>{
  // Keep detailed diagnostics on the server; send only safe, human-readable errors to clients.
  console.error('[api-error]', err);
  if(err?.name==='ZodError') {
    const fieldErrors:Record<string,string>={};
    for(const issue of err.issues ?? []) {
      const field=String(issue.path?.[0] ?? '');
      if(!field || fieldErrors[field]) continue;
      const messages:Record<string,string>={
        name:'Centre name must be at least 2 characters.',
        ownerName:'Please enter your name.',
        email:'Enter a valid email address.',
        password:'Password must be at least 8 characters.',
        phone:'Please check the phone number.'
      };
      fieldErrors[field]=messages[field] ?? 'Please check this field.';
    }
    return res.status(400).json({message:'Please check the highlighted fields and try again.',fieldErrors});
  }
  if(err?.code===11000) return res.status(409).json({message:'That email or username is already in use. Please try another.'});
  const status=Number.isInteger(err?.status) && err.status>=400 && err.status<500 ? err.status : 500;
  const safeMessage=status===500?'Something went wrong on our side. Please try again in a moment.':(typeof err?.publicMessage==='string'?err.publicMessage:(status===409?'This account already exists.':'We couldn’t complete that request. Please check your details and try again.'));
  return res.status(status).json({message:safeMessage});
});
connectDatabase().then(()=>app.listen(env.port,()=>console.log(`AbacusHub API listening on ${env.port}`))).catch(err=>{console.error('Database connection failed',err);process.exit(1);});
