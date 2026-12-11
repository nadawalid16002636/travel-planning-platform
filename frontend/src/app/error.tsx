'use client';

import Link from 'next/link';
import { useEffect } from 'react';

/**
 * Error state for every page without its own error.tsx: shown when a page fails to render,
 * for example when the API cannot be reached. The rest of the site keeps working.
 */
export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="not-allowed">
      <div className="error-state" role="alert">
        <p className="eyebrow">Something went wrong</p>
        <h1 className="console-title">We couldn’t load this page</h1>
        <p className="panel-lead">
          The travel service may be unavailable for a moment. Please try again.
          {error.digest ? ` (reference ${error.digest})` : ''}
        </p>
        <div className="actions-row" style={{ justifyContent: 'center' }}>
          <button className="button button-dark" onClick={reset}>
            Try again
          </button>
          <Link className="button button-outline" href="/">
            Back to home
          </Link>
        </div>
      </div>
    </main>
  );
}
