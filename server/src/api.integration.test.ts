import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Server } from 'node:http';
import jwt from 'jsonwebtoken';

// Provide safe test env before importing app
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'abacushub_integration_test_secret_key_min_32_chars';

import { createApp } from './app.js';

let server: Server;
let baseUrl = '';

function signTestToken(role: string, centreId = 'centre_1', sub = 'user_1') {
  return jwt.sign({ role, centreId }, process.env.JWT_SECRET!, { subject: sub, expiresIn: '1h' });
}

describe('AbacusHub API Integration Tests', () => {
  beforeAll(async () => {
    const app = createApp();
    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        if (addr && typeof addr === 'object') {
          baseUrl = `http://127.0.0.1:${addr.port}`;
        }
        resolve();
      });
    });
  });

  afterAll(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  });

  it('GET /health returns v1.0 service status and features', async () => {
    const res = await fetch(`${baseUrl}/health`);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.status).toBe('ok');
    expect(body.version).toBe('1.0.0');
    expect(body.features).toContain('soroban-formula-coach');
  });

  it('GET /api/v1/curriculum/levels returns 8 levels and 12 badges', async () => {
    const res = await fetch(`${baseUrl}/api/v1/curriculum/levels`);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.levels).toHaveLength(8);
    expect(body.badges).toHaveLength(12);
  });

  it('GET /api/v1/curriculum/preview-question returns deterministic seeded questions', async () => {
    const r1 = await fetch(`${baseUrl}/api/v1/curriculum/preview-question?level=2&termsCount=4&seed=77`);
    const r2 = await fetch(`${baseUrl}/api/v1/curriculum/preview-question?level=2&termsCount=4&seed=77`);
    expect(r1.status).toBe(200);
    expect(await r1.json()).toEqual(await r2.json());
  });

  it('GET /api/v1/soroban/explain explains Small Friend move and rejects invalid input', async () => {
    const ok = await fetch(`${baseUrl}/api/v1/soroban/explain?from=3&delta=4&rods=7`);
    expect(ok.status).toBe(200);
    const guide = await ok.json();
    expect(guide.formula).toBe('SMALL_FRIEND');
    expect(guide.toValue).toBe(7);

    const bad = await fetch(`${baseUrl}/api/v1/soroban/explain?from=abc&delta=4`);
    expect(bad.status).toBe(400);
  });

  it('protects authenticated routes with 401 when token missing', async () => {
    for (const path of ['/api/v1/batches', '/api/v1/students', '/api/v1/fees/invoices', '/api/v1/competitions']) {
      const res = await fetch(`${baseUrl}${path}`);
      expect(res.status).toBe(401);
    }
  });

  it('enforces RBAC (403) when student/parent calls owner-only routes', async () => {
    const studentToken = signTestToken('STUDENT');
    const res1 = await fetch(`${baseUrl}/api/v1/batches`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${studentToken}`
      },
      body: JSON.stringify({ name: 'Unauthorized Batch' })
    });
    expect(res1.status).toBe(403);

    const parentToken = signTestToken('PARENT');
    const res2 = await fetch(`${baseUrl}/api/v1/fees/plans`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${parentToken}`
      },
      body: JSON.stringify({ name: 'Free', amount: 0 })
    });
    expect(res2.status).toBe(403);
  });

  it('rejects tampered Razorpay webhook HMAC signatures with 400', async () => {
    const res = await fetch(`${baseUrl}/api/v1/fees/webhook/razorpay`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        orderId: 'order_test',
        paymentId: 'pay_test',
        signature: 'tampered_signature',
        invoiceId: '507f1f77bcf86cd799439011'
      })
    });
    expect(res.status).toBe(400);
  });

  it('returns Zod fieldErrors (400) for invalid register payload', async () => {
    const res = await fetch(`${baseUrl}/api/v1/auth/register-centre`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'A',
        ownerName: 'X',
        email: 'not-an-email',
        password: '123'
      })
    });
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.fieldErrors).toBeDefined();
    expect(body.fieldErrors.email).toBeTruthy();
    expect(body.fieldErrors.password).toBeTruthy();
  });
});
