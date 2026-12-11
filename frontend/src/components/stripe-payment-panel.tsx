'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { StripeCheckout } from '@/components/p4/stripe-checkout';
import { api, errorMessage } from '@/lib/api';
import type { HotelBooking, PaymentStart } from '@/lib/hotel-types';

/** Hotel checkout uses the shared Stripe form, then waits for the reservation to confirm. */
export function StripePaymentPanel({
  payment,
  bookingId,
  expiresAt,
  onConfirmed,
}: {
  payment: PaymentStart;
  bookingId: string;
  expiresAt: string;
  onConfirmed?: (booking: HotelBooking) => void | Promise<void>;
}) {
  const router = useRouter();
  const [message, setMessage] = useState('');

  async function waitForBooking() {
    setMessage('Payment submitted. Waiting for the booking service to confirm it…');
    try {
      for (let attempt = 0; attempt < 20; attempt += 1) {
        const booking = await api<HotelBooking>(`/hotel-bookings/${encodeURIComponent(bookingId)}`);
        if (booking.status === 'confirmed' || booking.status === 'completed') {
          await onConfirmed?.(booking);
          router.replace(`/my-reservations/${bookingId}`);
          return;
        }
        await new Promise((resolve) => setTimeout(resolve, 1500));
      }
      setMessage('Payment is still processing. Check My reservations for the latest status.');
    } catch (cause) {
      setMessage(errorMessage(cause));
    }
  }

  return (
    <>
      <StripeCheckout
        clientSecret={payment.clientSecret}
        paymentId={payment.paymentId}
        returnPath={`/my-reservations/${bookingId}`}
        expiresAt={expiresAt}
        holdLabel="Room hold"
        onSucceeded={waitForBooking}
      />
      {message && <p className="payment-message" role="status">{message}</p>}
    </>
  );
}
