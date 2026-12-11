import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = { title: 'Page not found', robots: { index: false } };

/** Shown for unknown URLs and whenever a page calls notFound(). */
export default function NotFound() {
  return (
    <main className="not-allowed">
      <div>
        <p className="eyebrow">404</p>
        <h1 className="console-title">We couldn’t find that page</h1>
        <p className="panel-lead">It may have moved, or the link may be wrong.</p>
        <div className="actions-row" style={{ justifyContent: 'center' }}>
          <Link className="button button-dark" href="/">
            Back to home
          </Link>
          <Link className="button button-outline" href="/hotels">
            Find a stay
          </Link>
        </div>
      </div>
    </main>
  );
}
