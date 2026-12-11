'use client';

import Link from 'next/link';

export default function ItineraryError({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <main className="page-width itn-page">
      <div className="error-state" role="alert">
        <h1 className="console-title">Something went wrong</h1>
        <p>{error.message || 'The itinerary could not be loaded.'}</p>
        <div className="actions-row itn-center">
          <button className="button button-dark" onClick={reset}>
            Try again
          </button>
          <Link className="button button-outline" href="/itineraries">
            Back to my itineraries
          </Link>
        </div>
      </div>
    </main>
  );
}
