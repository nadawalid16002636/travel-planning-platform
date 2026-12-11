'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '@/components/app-shell';
import { StripeCheckout } from '@/components/p4/stripe-checkout';
import { api, errorMessage } from '@/lib/api';
import { bookingHref, formatMinor, type PaymentStart, type PaymentView } from '@/lib/p4';

/** PAY-01, PAY-03. Status of a payment, and a retry of the same PaymentIntent while the hold is open. */
export default function PaymentStatusPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const paymentId = params.id;
  const [payment, setPayment] = useState<PaymentView | null>(null);
  const [checkout, setCheckout] = useState<PaymentStart | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    if (!authLoading && !user) router.replace(`/login?next=${encodeURIComponent(`/payments/${paymentId}`)}`);
  }, [authLoading, user, router, paymentId]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    api<PaymentView>(`/payments/${encodeURIComponent(paymentId)}`)
      .then((result) => {
        if (active) setPayment(result);
      })
      .catch((cause: unknown) => {
        if (active) setError(errorMessage(cause));
      });
    return () => {
      active = false;
    };
  }, [user, paymentId, reload]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  async function retry() {
    setBusy(true);
    setError('');
    try {
      setCheckout(await api<PaymentStart>(`/payments/${encodeURIComponent(paymentId)}/retry`, { method: 'POST' }));
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  const open = payment && (payment.status === 'pending' || payment.status === 'failed');
  const holdOpen =
    open &&
    (!payment.expiresAt || now === null || new Date(payment.expiresAt).getTime() > now);

  return (
    <main className="page-width page-pad">
      <p className="eyebrow">Payment</p>
      <h1 className="page-heading">Payment status</h1>
      {error && <p className="form-note form-note-error" role="alert">{error}</p>}
      {!payment && !error && <p className="loading-state">Loading payment…</p>}
      {payment && (
        <section className="content-card payment-status-card">
          <div className="policy-line"><span>Status</span><strong className={`status-pill status-${payment.status}`}>{label(payment.status)}</strong></div>
          <div className="policy-line"><span>Amount</span><strong>{formatMinor(payment.amount, payment.currency)}</strong></div>
          <div className="policy-line"><span>Booking</span><Link href={bookingHref(payment.bookingType, payment.bookingId)}>{payment.bookingType} booking</Link></div>
          {payment.refund && (
            <div className="policy-line">
              <span>Refund</span>
              <Link href={`/refunds/${encodeURIComponent(payment.refund.id)}`}>{payment.refund.status}</Link>
            </div>
          )}
          {holdOpen && !checkout && (
            <button className="button button-dark" disabled={busy} onClick={retry}>
              {busy ? 'Preparing secure payment…' : 'Continue payment'}
            </button>
          )}
          {open && !holdOpen && <p className="form-note">The hold has expired, so this payment can no longer be retried.</p>}
          {checkout && (
            <StripeCheckout
              clientSecret={checkout.clientSecret}
              paymentId={checkout.paymentId}
              returnPath={`/payments/${paymentId}`}
              expiresAt={payment.expiresAt}
              onSucceeded={() => {
                setCheckout(null);
                setReload((value) => value + 1);
              }}
            />
          )}
        </section>
      )}
    </main>
  );
}

function label(status: string) {
  if (status === 'succeeded') return 'Paid';
  if (status === 'pending') return 'Awaiting payment';
  if (status === 'failed') return 'Failed';
  if (status === 'cancelled') return 'Cancelled';
  return status;
}
