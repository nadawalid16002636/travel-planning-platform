import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = { title: 'Not allowed', robots: { index: false } };

export default function NotAllowedPage() {
  return (
    <main className="not-allowed">
      <div>
        <p className="eyebrow">403</p>
        <h1 className="console-title">This page is not available for your account</h1>
        <p className="panel-lead">Your role does not have access to this area.</p>
        <Link className="button button-dark" href="/">
          Back to home
        </Link>
      </div>
    </main>
  );
}
