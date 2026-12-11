import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="page-width itn-page">
      <div className="empty-state">
        <h1 className="console-title">Itinerary not found</h1>
        <p>It does not exist, or it belongs to someone else.</p>
        <Link className="button button-dark" href="/itineraries">
          Back to my itineraries
        </Link>
      </div>
    </main>
  );
}
