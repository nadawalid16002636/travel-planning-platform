import { describe, expect, it, vi } from 'vitest';
import { minorDigits, toMinorUnits } from './money.js';
import { PaymentsService } from './payments.service.js';

// PAY-01 / PAY-03: Stripe amounts are in the currency's minor unit
describe('money', () => {
  it('converts major units to Stripe minor units per currency', () => {
    expect(toMinorUnits(280, 'USD')).toBe(28000);
    expect(toMinorUnits(19.99, 'usd')).toBe(1999);
    expect(toMinorUnits(1500, 'JPY')).toBe(1500);
    expect(minorDigits('KWD')).toBe(3);
  });
});

describe('hotel payments use minor units', () => {
  function service(paymentAmount: number) {
    const payment = { bookingType: 'hotel', bookingId: 'b1', userId: 'u1', stripePaymentIntentId: 'pi_1', amount: paymentAmount, currency: 'USD', status: 'succeeded' };
    const payments = { findOne: vi.fn(() => ({ exec: async () => payment })) };
    const refunds = {
      findOne: vi.fn(() => ({ exec: async () => null })),
      findOneAndUpdate: vi.fn((_q: unknown, update: any) => ({ exec: async () => ({ ...update.$set, stripeRefundId: 're_1' }) })),
    };
    const stripe = { createRefund: vi.fn(async ({ amount }: { amount: number }) => ({ id: 're_1', amount, status: 'succeeded' })) };
    const notifications = { notify: vi.fn() };
    const svc = new PaymentsService({} as any, payments as any, refunds as any, {} as any, stripe as any, {} as any, notifications as any, {} as any);
    return { svc, stripe };
  }

  it('refunds a 280 USD stay with 50% as 14000 cents', async () => {
    const { svc, stripe } = service(28000);
    const result = await svc.refundFor('hotel', { _id: 'b1', totalAmount: 280, policySnapshot: { cancellationRefundPercent: 50 } });
    expect(stripe.createRefund).toHaveBeenCalledWith(expect.objectContaining({ amount: 14000 }));
    expect(result.amount).toBe(14000);
  });

  it('never refunds more than was charged', async () => {
    const { svc, stripe } = service(280); // an old payment recorded before the fix
    await svc.refundFor('hotel', { _id: 'b1', totalAmount: 280, policySnapshot: { cancellationRefundPercent: 100 } });
    expect(stripe.createRefund).toHaveBeenCalledWith(expect.objectContaining({ amount: 280 }));
  });
});
