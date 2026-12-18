import crypto from 'node:crypto';

export type InvoiceLike = {
  amount: number;
  status: 'PAID' | 'PENDING' | 'OVERDUE';
  dueDate: string;
};

export function formatReceiptNumber(year: number, sequence: number): string {
  return `REC-${year}-${String(Math.max(1, Math.trunc(sequence))).padStart(4, '0')}`;
}

export function createRazorpaySignature(
  orderId: string,
  paymentId: string,
  secret: string
): string {
  return crypto
    .createHmac('sha256', secret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');
}

export function verifyRazorpaySignature(
  orderId: string,
  paymentId: string,
  signature: string,
  secret: string
): boolean {
  if (!orderId || !paymentId || !signature || !secret) return false;
  const expected = createRazorpaySignature(orderId, paymentId, secret);
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(signature, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function calculateFeeSummary(invoices: InvoiceLike[]) {
  let totalBilled = 0;
  let collected = 0;
  let pending = 0;
  let overdue = 0;
  let overdueCount = 0;

  for (const inv of invoices) {
    totalBilled += inv.amount;
    if (inv.status === 'PAID') collected += inv.amount;
    else if (inv.status === 'OVERDUE') {
      overdue += inv.amount;
      overdueCount += 1;
    } else {
      pending += inv.amount;
    }
  }

  const collectionRate = totalBilled > 0 ? Math.round((collected / totalBilled) * 100) : 100;
  return { totalBilled, collected, pending, overdue, overdueCount, collectionRate };
}
