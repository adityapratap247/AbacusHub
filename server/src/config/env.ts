
import 'dotenv/config';
export const env = {
  port: Number(process.env.PORT ?? 4000),
  mongoUri: process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/abacushub',
  jwtSecret: process.env.JWT_SECRET ?? '',
  clientOrigin: process.env.CLIENT_ORIGIN ?? 'http://localhost:5173'
};
if (env.jwtSecret.length < 32) throw new Error('JWT_SECRET must be at least 32 characters');
