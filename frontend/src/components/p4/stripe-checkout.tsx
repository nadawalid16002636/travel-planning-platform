'use client';

import { Elements, PaymentElement, useElements, useStripe } from '@stripe/react-stripe-js';
import { loadStripe } from '@stripe/stripe-js';
import { useEffect, useState, type FormEvent } from 'react';
import { api, errorMessage } from '@/lib/api';
import type { PaymentView } from '@/lib/p4';

const publishableKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
const stripePromise = publishableKey?.startsWith('pk_') ? loadStripe(publishableKey) : null;

/**
 * PAY-01. Card data stays in Stripe Elements. The booking is confirmed only after
 * GET /payments/:id reports succeeded (the webhook updates that status).
 * P2 and P3 pass their own return path and success handler.
 */
export function StripeCheckout({
  clientSecret,
  paymentId,
  returnPath,
  expiresAt,
  holdLabel = 'Hold',
  onSucceeded,
}: {
  clientSecret: string;
  paymentId: string;
  returnPath: string;
  expiresAt?: string;
  holdLabel?: string;
  onSucceeded?: () => void | Promise<void>;
}) {
  if (!stripePromise) {
    return (
      <div className="error-state" role="alert">
        Stripe checkout is not configured. Add the test publishable key as{' '}
        <code>NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY</code> to <code>frontend/.env.local</code>, then restart the frontend.
      </div>
    );
  }

  return (
    <Elements
      key={clientSecret}
      stripe={stripePromise}
      options={{ clientSecret, appearance: { theme: 'stripe' } }}
    >
      <CheckoutForm
        paymentId={paymentId}
        returnPath={returnPath}
        expiresAt={expiresAt}
        holdLabel={holdLabel}
        onSucceeded={onSucceeded}
      />
    </Elements>
  );
}

function CheckoutForm({
  paymentId,
  returnPath,
  expiresAt,
  holdLabel,
  onSucceeded,
}: {
  paymentId: string;
  returnPath: string;
  expiresAt?: string;
  holdLabel: string;
  onSucceeded?: () => void | Promise<void>;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const [processing, setProcessing] = useState(false);
  const [message, setMessage] = useState('');
  const [failed, setFailed] = useState(false);
  const [now, setNow] = useState<number | null>(null);
  const expiresAtMs = expiresAt ? new Date(expiresAt).getTime() : null;
  const secondsRemaining =
    expiresAtMs === null || now === null ? null : Math.max(0, Math.floor((expiresAtMs - now) / 1000));
  const expired = secondsRemaining === 0;

  useEffect(() => {
    if (!expiresAt) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [expiresAt]);

  async function pay(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!stripe || !elements || expired) return;
    setProcessing(true);
    setMessage('');
    setFailed(false);
    try {
      const result = await stripe.confirmPayment({
        elements,
        confirmParams: { return_url: `${window.location.origin}${returnPath}` },
        redirect: 'if_required',
      });
      if (result.error) {
        setFailed(true);
        setMessage(result.error.message ?? 'Payment could not be completed. You can try again while the hold is active.');
        return;
      }
      setMessage('Payment submitted. Waiting for confirmation…');
      for (let attempt = 0; attempt < 30; attempt += 1) {
        const payment = await api<PaymentView>(`/payments/${encodeURIComponent(paymentId)}`);
        if (payment.status === 'failed' || payment.status === 'cancelled') {
          setFailed(true);
          setMessage('Payment was not completed. You can try again while the hold is active.');
          return;
        }
        if (payment.status === 'succeeded') {
          await onSucceeded?.();
          return;
        }
        await new Promise((resolve) => setTimeout(resolve, 1500));
      }
      setMessage('Payment is still processing. The status page will update after the bank confirms it.');
    } catch (cause) {
      setFailed(true);
      setMessage(errorMessage(cause));
    } finally {
      setProcessing(false);
    }
  }

  const countdown =
    secondsRemaining === null
      ? null
      : `${String(Math.floor(secondsRemaining / 60)).padStart(2, '0')}:${String(secondsRemaining % 60).padStart(2, '0')}`;

  return (
    <form className="payment-form" onSubmit={pay}>
      {countdown !== null && (
        <div className={`hold-countdown${expired ? ' hold-expired' : ''}`} role="timer">
          {expired ? `${holdLabel} expired` : `${holdLabel} expires in ${countdown}`}
        </div>
      )}
      <PaymentElement />
      {message && (
        <p className={failed ? 'form-note form-note-error' : 'payment-message'} role={failed ? 'alert' : 'status'}>
          {message}
        </p>
      )}
      <button
        className="button button-dark button-full"
        disabled={!stripe || !elements || processing || expired}
      >
        {processing ? 'Processing securely…' : failed ? 'Retry payment' : 'Pay now'}
      </button>
    </form>
  );
}
