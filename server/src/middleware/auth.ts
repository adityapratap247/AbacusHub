
import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
export function authenticate(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return res.status(401).json({ message: 'Authentication required' });
  try {
    const payload = jwt.verify(header.slice(7), env.jwtSecret) as jwt.JwtPayload;
    if (!payload.sub || !payload.centreId || !payload.role) return res.status(401).json({ message: 'Invalid token' });
    req.auth = { userId: String(payload.sub), centreId: String(payload.centreId), role: String(payload.role) };
    next();
  } catch { return res.status(401).json({ message: 'Invalid or expired token' }); }
}
export function requireRole(...roles: string[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.auth || !roles.includes(req.auth.role)) return res.status(403).json({ message: 'Insufficient permissions' });
    next();
  };
}
