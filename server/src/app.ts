import 'express-async-errors';
import express from 'express';
import cors from 'cors';
import { env } from './config/env.js';
import routes from './routes/index.js';

export function createApp() {
  const app = express();
  app.use(cors({ origin: env.clientOrigin, credentials: true }));
  app.use(express.json({ limit: '1mb' }));

  app.get('/health', (_req, res) =>
    res.json({
      status: 'ok',
      service: 'abacushub-api',
      version: '1.0.0',
      features: [
        '8-level-curriculum',
        'soroban-formula-coach',
        'predictive-analytics',
        'fees-razorpay-hmac',
        'live-competitions',
        'pin-lockout-anti-cheat'
      ]
    })
  );

  app.use('/api/v1', routes);

  app.use(
    (
      err: any,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction
    ) => {
      if (process.env.NODE_ENV !== 'test') {
        console.error('[api-error]', err);
      }
      if (err?.name === 'ZodError') {
        const fieldErrors: Record<string, string> = {};
        for (const issue of err.issues ?? []) {
          const field = String(issue.path?.[0] ?? '');
          if (!field || fieldErrors[field]) continue;
          const messages: Record<string, string> = {
            name: 'Name must be at least 2 characters.',
            ownerName: 'Please enter your name.',
            email: 'Enter a valid email address.',
            password: 'Password must be at least 8 characters.',
            phone: 'Please check the phone number.'
          };
          fieldErrors[field] = messages[field] ?? 'Please check this field.';
        }
        return res.status(400).json({
          message: 'Please check the highlighted fields and try again.',
          fieldErrors
        });
      }
      if (err?.code === 11000) {
        return res.status(409).json({
          message: 'That email or username is already in use. Please try another.'
        });
      }
      const status =
        Number.isInteger(err?.status) && err.status >= 400 && err.status < 500
          ? err.status
          : 500;
      const safeMessage =
        status === 500
          ? 'Something went wrong on our side. Please try again in a moment.'
          : typeof err?.publicMessage === 'string'
            ? err.publicMessage
            : status === 409
              ? 'This account already exists.'
              : 'We couldn’t complete that request. Please check your details and try again.';
      return res.status(status).json({ message: safeMessage });
    }
  );

  return app;
}
