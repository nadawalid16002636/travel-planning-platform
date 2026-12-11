'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '@/components/app-shell';
import { api, errorMessage } from '@/lib/api';
import { bookingHref, formatMinor, type RefundView } from '@/lib/p4';

/** PAY-03. Refund status is exactly Pending, Refunded or Failed. */
export default function RefundStatusPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const refundId = params.id;
  const [refund, setRefund] = useState<RefundView | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!authLoading && !user) router.replace(`/login?next=${encodeURIComponent(`/refunds/${refundId}`)}`);
  }, [authLoading, user, router, refundId]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    api<RefundView>(`/refunds/${encodeURIComponent(refundId)}`)
      .then((result) => {
        if (active) setRefund(result);
      })
      .catch((cause: unknown) => {
        if (active) setError(errorMessage(cause));
      });
    return () => {
      active = false;
    };
  }, [user, refundId]);

  return (
    <main className="page-width page-pad">
      <p className="eyebrow">Refund</p>
      <h1 className="page-heading">Refund status</h1>
      {error && <p className="form-note form-note-error" role="alert">{error}</p>}
      {!refund && !error && <p className="loading-state">Loading refund…</p>}
      {refund && (
        <section className="content-card payment-status-card">
          <div className="policy-line"><span>Status</span><strong className={`status-pill status-${refund.status.toLowerCase()}`}>{refund.status}</strong></div>
          <div className="policy-line"><span>Amount</span><strong>{formatMinor(refund.amount, refund.currency)}</strong></div>
          <div className="policy-line">
            <span>Booking</span>
            <Link href={bookingHref(refund.bookingType, refund.bookingId)}>{refund.bookingType} booking</Link>
          </div>
          {refund.status === 'Pending' && <p className="form-note">The refund has been requested and is waiting for Stripe.</p>}
          {refund.status === 'Failed' && <p className="form-note">Stripe could not complete this refund. An admin can see it in the audit log.</p>}
        </section>
      )}
    </main>
  );
}
